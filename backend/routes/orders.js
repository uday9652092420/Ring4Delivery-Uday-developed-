const express = require("express");
const orderController = require("../controllers/orderController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.post("/", orderController.create);
router.get("/", requireAuth, requireRole("admin"), orderController.list);

module.exports = router;
