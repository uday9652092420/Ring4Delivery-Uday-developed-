require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const db = require("../config/db");
const userModel = require("../models/userModel");
const { hashPassword, validCredentials } = require("../controllers/authController");

const seed = async () => {
  await db.query(fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8"));

  const username = process.env.DEFAULT_ADMIN_USERNAME;
  const password = process.env.DEFAULT_ADMIN_PASSWORD;
  if (username || password) {
    if (!validCredentials(username, password)) {
      throw new Error("Set both DEFAULT_ADMIN_USERNAME and a valid DEFAULT_ADMIN_PASSWORD to seed an Admin account.");
    }

    const admin = await userModel.createFirstAdmin(username.trim(), await hashPassword(password));
    console.log(admin ? `Default Admin "${admin.username}" created.` : "Admin account already exists; no default account was created.");
  } else {
    console.log("No initial Admin credentials configured; create the first Admin through the app.");
  }

  console.log("Seed data applied.");
};

seed()
  .then(() => db.end())
  .catch(async (error) => {
    console.error("Seed failed:", error.message);
    await db.end();
    process.exitCode = 1;
  });
