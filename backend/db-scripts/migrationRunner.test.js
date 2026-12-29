const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  MIGRATIONS_DIRECTORY,
  baselineMigrations,
  loadMigrations,
  runMigrations
} = require("./migrationRunner");

async function withTemporaryMigrations(callback) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ring4delivery-migrations-"));
  fs.cpSync(MIGRATIONS_DIRECTORY, directory, { recursive: true });
  try {
    return await callback(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

class FakeDatabase {
  constructor() {
    this.historyTableExists = false;
    this.history = new Map();
    this.existingTables = new Set([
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
    ]);
    this.existingColumns = new Set([
      "orders.items",
      "orders.location",
      "orders.special_instructions",
      "vendor_items.image_url",
      "vendor_items.quantity_info",
      "vendor_items.in_stock",
      "vendor_items.category",
      "app_users.role"
    ]);
    this.supportsDeliveryBoy = true;
    this.executedSql = [];
    this.failOnSql = null;
    this.rollbackCount = 0;
  }
}

class FakePool {
  constructor(database) {
    this.database = database;
    this.endCalled = false;
    this.releaseCalled = false;
    this.unlockCalled = false;
    this.transactionSnapshot = null;
  }

  async connect() {
    return {
      query: (sql, parameters = []) => this.query(sql, parameters),
      release: () => {
        this.releaseCalled = true;
      }
    };
  }

  async query(sql, parameters = []) {
    const statement = sql.trim();
    const normalized = statement.toLowerCase();

    if (normalized.includes("pg_advisory_lock(")) {
      return { rows: [] };
    }
    if (normalized.includes("pg_advisory_unlock(")) {
      this.unlockCalled = true;
      return { rows: [{ pg_advisory_unlock: true }] };
    }
    if (normalized.startsWith("select to_regclass(")) {
      return { rows: [{ history_table_exists: this.database.historyTableExists }] };
    }
    if (normalized.startsWith("select exists (select 1 from public.schema_migrations)")) {
      return { rows: [{ has_migrations: this.database.history.size > 0 }] };
    }
    if (normalized.startsWith("select count(*)::integer")) {
      return { rows: [{ count: this.database.existingTables.size }] };
    }
    if (normalized.startsWith("select table_name") && normalized.includes("information_schema.tables")) {
      return { rows: [...this.database.existingTables].map((table_name) => ({ table_name })) };
    }
    if (normalized.startsWith("select table_name, column_name")) {
      return {
        rows: [...this.database.existingColumns].map((column) => {
          const [table_name, column_name] = column.split(".");
          return { table_name, column_name };
        })
      };
    }
    if (normalized.startsWith("select pg_get_constraintdef")) {
      return {
        rows: this.database.supportsDeliveryBoy
          ? [{ definition: "CHECK ((role)::text = ANY (ARRAY['admin', 'stock_manager', 'delivery_boy']))" }]
          : []
      };
    }
    if (normalized === "begin") {
      this.transactionSnapshot = new Map(this.database.history);
      return { rows: [] };
    }
    if (normalized === "commit") {
      this.transactionSnapshot = null;
      return { rows: [] };
    }
    if (normalized === "rollback") {
      this.database.history = this.transactionSnapshot || new Map();
      this.transactionSnapshot = null;
      this.database.rollbackCount += 1;
      return { rows: [] };
    }
    if (normalized.startsWith("create table if not exists public.schema_migrations")) {
      this.database.historyTableExists = true;
      return { rows: [] };
    }
    if (normalized.startsWith("select filename, checksum from public.schema_migrations")) {
      return {
        rows: [...this.database.history.entries()]
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([filename, checksum]) => ({ filename, checksum }))
      };
    }
    if (normalized.startsWith("insert into public.schema_migrations")) {
      const [filename, checksum] = parameters;
      if (!this.database.history.has(filename)) {
        this.database.history.set(filename, checksum);
      }
      return { rows: [] };
    }
    if (this.database.failOnSql && statement === this.database.failOnSql) {
      throw new Error("mock migration failure");
    }

    this.database.executedSql.push(statement);
    return { rows: [] };
  }

  async end() {
    this.endCalled = true;
  }
}

test("baseline registers legacy checksums without executing SQL and normal runner skips them", async () => {
  await withTemporaryMigrations(async (directory) => {
    const database = new FakeDatabase();
    const baselinePool = new FakePool(database);

    const result = await baselineMigrations(baselinePool, directory);

    assert.equal(result.registered.length, 10);
    assert.equal(database.history.size, 10);
    assert.deepEqual(database.executedSql, []);
    assert.equal(baselinePool.unlockCalled, true);
    assert.equal(baselinePool.releaseCalled, true);
    assert.equal(baselinePool.endCalled, true);

    const migrationPool = new FakePool(database);
    const migrationResult = await runMigrations(migrationPool, directory);
    assert.equal(migrationResult.applied.length, 0);
    assert.equal(migrationResult.skipped.length, 10);
    assert.deepEqual(database.executedSql, []);
  });
});

test("new migration is applied once and a checksum mismatch is rejected", async () => {
  await withTemporaryMigrations(async (directory) => {
    const database = new FakeDatabase();
    await baselineMigrations(new FakePool(database), directory);

    const addedSql = "CREATE TABLE migration_011_test (id INTEGER);";
    fs.writeFileSync(path.join(directory, "011_test_migration.sql"), addedSql);

    const firstPool = new FakePool(database);
    const firstRun = await runMigrations(firstPool, directory);
    assert.deepEqual(firstRun.applied, ["011_test_migration.sql"]);
    assert.equal(database.executedSql.filter((sql) => sql === addedSql).length, 1);

    const secondRun = await runMigrations(new FakePool(database), directory);
    assert.deepEqual(secondRun.applied, []);
    assert.equal(secondRun.skipped.includes("011_test_migration.sql"), true);
    assert.equal(database.executedSql.filter((sql) => sql === addedSql).length, 1);

    fs.appendFileSync(path.join(directory, "011_test_migration.sql"), "\n-- changed");
    await assert.rejects(
      runMigrations(new FakePool(database), directory),
      /Checksum mismatch for applied migration "011_test_migration.sql"/
    );
  });
});

test("failed migration rolls back and always releases the connection", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ring4delivery-failed-migration-"));
  try {
    const failingSql = "SELECT 'fail migration';";
    fs.writeFileSync(path.join(directory, "011_failing_migration.sql"), failingSql);

    const database = new FakeDatabase();
    database.existingTables.clear();
    database.failOnSql = failingSql;
    const pool = new FakePool(database);

    await assert.rejects(runMigrations(pool, directory), /mock migration failure/);
    assert.equal(database.rollbackCount, 1);
    assert.equal(database.history.has("011_failing_migration.sql"), false);
    assert.equal(pool.unlockCalled, true);
    assert.equal(pool.releaseCalled, true);
    assert.equal(pool.endCalled, true);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("baseline rejects a conflicting checksum without overwriting it", async () => {
  await withTemporaryMigrations(async (directory) => {
    const database = new FakeDatabase();
    const filename = "001_initial_schema.sql";
    database.historyTableExists = true;
    database.history.set(filename, "0".repeat(64));
    const pool = new FakePool(database);

    await assert.rejects(
      baselineMigrations(pool, directory),
      /Checksum mismatch for applied migration "001_initial_schema.sql"/
    );
    assert.equal(database.history.get(filename), "0".repeat(64));
    assert.equal(database.executedSql.length, 0);
  });
});

test("baseline rejects a schema without the delivery_boy role", async () => {
  await withTemporaryMigrations(async (directory) => {
    const database = new FakeDatabase();
    database.supportsDeliveryBoy = false;
    const pool = new FakePool(database);

    await assert.rejects(
      baselineMigrations(pool, directory),
      /no CHECK constraint supporting the delivery_boy role/
    );
    assert.equal(database.historyTableExists, false);
    assert.equal(pool.releaseCalled, true);
    assert.equal(pool.endCalled, true);
  });
});

test("baseline rejects missing required columns and migrate protects an untracked existing schema", async () => {
  await withTemporaryMigrations(async (directory) => {
    const database = new FakeDatabase();
    database.existingColumns.delete("orders.location");
    const baselinePool = new FakePool(database);

    await assert.rejects(
      baselineMigrations(baselinePool, directory),
      /required columns are missing: orders.location/
    );
    assert.equal(database.historyTableExists, false);

    const migrationPool = new FakePool(database);
    await assert.rejects(
      runMigrations(migrationPool, directory),
      /Existing application tables have no migration history/
    );
    assert.deepEqual(database.executedSql, []);
    assert.equal(migrationPool.releaseCalled, true);
    assert.equal(migrationPool.endCalled, true);
  });
});

test("migration checksums are SHA-256 of exact file contents", () => {
  const migrations = loadMigrations(MIGRATIONS_DIRECTORY);
  const initialSchema = migrations.find((migration) => migration.filename === "001_initial_schema.sql");
  const bytes = fs.readFileSync(path.join(MIGRATIONS_DIRECTORY, initialSchema.filename));
  const expected = crypto.createHash("sha256").update(bytes).digest("hex");

  assert.equal(initialSchema.checksum, expected);
});
