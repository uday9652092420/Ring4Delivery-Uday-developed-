const path = require("path");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const db = require("../config/db");
const { baselineMigrations } = require("./migrationRunner");

async function main() {
  const result = await baselineMigrations(db);
  console.log(`Baseline registered ${result.registered.length} migrations.`);
  if (result.alreadyRegistered > 0) {
    console.log(`${result.alreadyRegistered} matching baseline migrations were already recorded.`);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Migration baseline failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = main;
