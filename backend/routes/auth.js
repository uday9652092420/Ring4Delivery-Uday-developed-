const express = require("express");
const { authController } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/setup-status", authController.setupStatus);
router.post("/setup", authController.setupAdmin);
router.post("/login", authController.login);
router.get("/me", requireAuth, authController.me);
router.post("/logout", requireAuth, authController.logout);

module.exports = router;
