const express = require("express");
const userController = require("../controllers/userController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth, requireRole("admin"));
router.get("/", userController.list);
router.get("/:id/permissions", userController.getPermissions);
router.put("/:id/permissions", userController.updatePermissions);
router.post("/", userController.create);
router.put("/:id", userController.update);
router.delete("/:id", userController.remove);

module.exports = router;
