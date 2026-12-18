require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const db = require("../config/db");

db.query(fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8"))
  .then(() => { console.log("Seed data applied."); return db.end(); })
  .catch((error) => { console.error("Seed failed:", error.message); process.exitCode = 1; });
