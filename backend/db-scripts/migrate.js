const path = require("path");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const db = require("../config/db");
const { runMigrations } = require("./migrationRunner");

async function main() {
  const result = await runMigrations(db);
  for (const filename of result.applied) {
    console.log(`Applied ${filename}`);
  }
  for (const filename of result.skipped) {
    console.log(`Skipped already-applied ${filename}`);
  }
  if (result.applied.length === 0) {
    console.log("No pending migrations.");
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = main;
