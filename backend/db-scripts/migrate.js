require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const db = require("../config/db");

const migrations = [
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

const migrate = async () => {
  for (const file of migrations) {
    const sql = fs.readFileSync(path.join(__dirname, "migrations", file), "utf8");
    await db.query(sql);
    console.log(`Applied ${file}`);
  }
  await db.end();
};

migrate().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
});
