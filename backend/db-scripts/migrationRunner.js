const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const MIGRATIONS_DIRECTORY = path.join(__dirname, "migrations");
const HISTORY_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS public.schema_migrations (
    filename TEXT PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;
const ADVISORY_LOCK_KEY = 7182026;
const BASELINE_FILENAMES = [
  "001_initial_schema.sql",
  "002_service_management.sql",
  "003_item_images.sql",
  "004_user_accounts.sql",
  "005_item_quantity_info.sql",
  "006_item_availability.sql",
  "007_item_category.sql",
  "008_user_resource_scopes.sql",
  "009_order_details.sql",
  "010_delivery_boy_role.sql"
];
const REQUIRED_TABLES = [
  "categories",
  "products",
  "orders",
  "contact_messages",
  "services",
  "vendors",
  "vendor_items",
  "app_users",
  "user_sessions",
  "app_user_resource_scopes"
];
const REQUIRED_COLUMNS = {
  orders: ["items", "location", "special_instructions"],
  vendor_items: ["image_url", "quantity_info", "in_stock", "category"],
  app_users: ["role"]
};

function loadMigrations(directory = MIGRATIONS_DIRECTORY) {
  const migrations = fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort()
    .map((filename) => {
      const contents = fs.readFileSync(path.join(directory, filename));
      return {
        filename,
        checksum: crypto.createHash("sha256").update(contents).digest("hex"),
        sql: contents.toString("utf8")
      };
    });
  if (migrations.length === 0) {
    throw new Error(`No SQL migration files found in "${directory}".`);
  }
  return migrations;
}

function assertHistoryMatchesFiles(appliedRows, migrations) {
  const filesByName = new Map(migrations.map((migration) => [migration.filename, migration]));
  const applied = new Map();

  for (const row of appliedRows) {
    const migration = filesByName.get(row.filename);
    if (!migration) {
      throw new Error(`Applied migration "${row.filename}" is missing from the migrations directory.`);
    }
    if (row.checksum !== migration.checksum) {
      throw new Error(`Checksum mismatch for applied migration "${row.filename}". Restore the original file; do not edit an applied migration.`);
    }
    applied.set(row.filename, row.checksum);
  }

  return applied;
}

async function inTransaction(client, operation) {
  await client.query("BEGIN");
  try {
    const result = await operation();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], `Transaction failed and rollback also failed: ${error.message}`);
    }
    throw error;
  }
}

async function withMigrationSession(pool, operation) {
  let client;
  let lockAcquired = false;
  let result;
  let operationError;
  const cleanupErrors = [];

  try {
    client = await pool.connect();
    await client.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_KEY]);
    lockAcquired = true;
    result = await operation(client);
  } catch (error) {
    operationError = error;
  } finally {
    if (client && lockAcquired) {
      try {
        const result = await client.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]);
        if (result.rows[0].pg_advisory_unlock !== true) {
          throw new Error("Could not release the PostgreSQL migration advisory lock.");
        }
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    if (client) {
      try {
        client.release();
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    try {
      await pool.end();
    } catch (error) {
      cleanupErrors.push(error);
    }
  }

  if (operationError && cleanupErrors.length) {
    throw new AggregateError(
      [operationError, ...cleanupErrors],
      `Migration operation failed: ${operationError.message}; cleanup also failed.`
    );
  }
  if (operationError) {
    throw operationError;
  }
  if (cleanupErrors.length) {
    throw new AggregateError(cleanupErrors, "Migration session cleanup failed.");
  }
  return result;
}

async function ensureHistoryTable(client) {
  await inTransaction(client, () => client.query(HISTORY_TABLE_SQL));
}

async function getAppliedRows(client) {
  const result = await client.query(
    "SELECT filename, checksum FROM public.schema_migrations ORDER BY filename"
  );
  return result.rows;
}

async function verifyExistingSchema(client) {
  const tablesResult = await client.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_type = 'BASE TABLE'
       AND table_name = ANY($1::text[])`,
    [REQUIRED_TABLES]
  );
  const existingTables = new Set(tablesResult.rows.map((row) => row.table_name));
  const missingTables = REQUIRED_TABLES.filter((table) => !existingTables.has(table));
  if (missingTables.length) {
    throw new Error(`Cannot baseline: required tables are missing: ${missingTables.join(", ")}.`);
  }

  const columnsResult = await client.query(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = ANY($1::text[])`,
    [Object.keys(REQUIRED_COLUMNS)]
  );
  const existingColumns = new Map();
  for (const row of columnsResult.rows) {
    if (!existingColumns.has(row.table_name)) {
      existingColumns.set(row.table_name, new Set());
    }
    existingColumns.get(row.table_name).add(row.column_name);
  }
  const missingColumns = [];
  for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
    for (const column of columns) {
      if (!existingColumns.get(table)?.has(column)) {
        missingColumns.push(`${table}.${column}`);
      }
    }
  }
  if (missingColumns.length) {
    throw new Error(`Cannot baseline: required columns are missing: ${missingColumns.join(", ")}.`);
  }

  const constraintsResult = await client.query(
    `SELECT pg_get_constraintdef(constraint_row.oid) AS definition
     FROM pg_constraint AS constraint_row
     JOIN pg_class AS relation ON relation.oid = constraint_row.conrelid
     JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
     WHERE namespace.nspname = 'public'
       AND relation.relname = 'app_users'
       AND constraint_row.contype = 'c'`
  );
  const supportsDeliveryBoy = constraintsResult.rows.some(({ definition }) => {
    const normalized = definition.toLowerCase();
    return normalized.includes("role") && normalized.includes("delivery_boy");
  });
  if (!supportsDeliveryBoy) {
    throw new Error("Cannot baseline: app_users has no CHECK constraint supporting the delivery_boy role.");
  }
}

async function rejectUntrackedExistingSchema(client) {
  const historyResult = await client.query(
    "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS history_table_exists"
  );
  if (historyResult.rows[0].history_table_exists) {
    const appliedResult = await client.query(
      "SELECT EXISTS (SELECT 1 FROM public.schema_migrations) AS has_migrations"
    );
    if (appliedResult.rows[0].has_migrations) {
      return;
    }
  }

  const tablesResult = await client.query(
    `SELECT COUNT(*)::INTEGER AS count
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_type = 'BASE TABLE'
       AND table_name = ANY($1::text[])`,
    [REQUIRED_TABLES]
  );
  if (tablesResult.rows[0].count > 0) {
    throw new Error(
      "Existing application tables have no migration history. Verify the schema and run migrate:baseline before migrate."
    );
  }
}

async function runMigrations(pool, directory = MIGRATIONS_DIRECTORY) {
  return withMigrationSession(pool, async (client) => {
    const migrations = loadMigrations(directory);

    await rejectUntrackedExistingSchema(client);
    await ensureHistoryTable(client);
    const appliedRows = await getAppliedRows(client);
    const applied = assertHistoryMatchesFiles(appliedRows, migrations);
    const newlyApplied = [];
    const skipped = [];

    for (const migration of migrations) {
      if (applied.has(migration.filename)) {
        skipped.push(migration.filename);
        continue;
      }

      await inTransaction(client, async () => {
        await client.query(migration.sql);
        await client.query(
          `INSERT INTO public.schema_migrations (filename, checksum)
           VALUES ($1, $2)`,
          [migration.filename, migration.checksum]
        );
      });
      applied.set(migration.filename, migration.checksum);
      newlyApplied.push(migration.filename);
    }

    return { applied: newlyApplied, skipped };
  });
}

async function baselineMigrations(pool, directory = MIGRATIONS_DIRECTORY) {
  return withMigrationSession(pool, async (client) => {
    const migrations = loadMigrations(directory);
    const byName = new Map(migrations.map((migration) => [migration.filename, migration]));
    const missingBaselineFiles = BASELINE_FILENAMES.filter((filename) => !byName.has(filename));
    if (missingBaselineFiles.length) {
      throw new Error(`Cannot baseline: required migration files are missing: ${missingBaselineFiles.join(", ")}.`);
    }

    await verifyExistingSchema(client);

    return inTransaction(client, async () => {
      await client.query(HISTORY_TABLE_SQL);
      const appliedRows = await getAppliedRows(client);
      const applied = assertHistoryMatchesFiles(appliedRows, migrations);
      const inserted = [];

      for (const filename of BASELINE_FILENAMES) {
        if (applied.has(filename)) {
          continue;
        }

        const migration = byName.get(filename);
        await client.query(
          `INSERT INTO public.schema_migrations (filename, checksum)
           VALUES ($1, $2)
           ON CONFLICT (filename) DO NOTHING`,
          [filename, migration.checksum]
        );
        inserted.push(filename);
      }

      const finalRows = await getAppliedRows(client);
      assertHistoryMatchesFiles(finalRows, migrations);
      return { registered: inserted, alreadyRegistered: BASELINE_FILENAMES.length - inserted.length };
    });
  });
}

module.exports = {
  BASELINE_FILENAMES,
  MIGRATIONS_DIRECTORY,
  baselineMigrations,
  loadMigrations,
  runMigrations
};
