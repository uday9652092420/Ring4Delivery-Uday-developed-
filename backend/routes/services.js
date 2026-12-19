const express = require("express");
const controller = require("../controllers/serviceController");
const { requireAuth, requireRole } = require("../middleware/auth");
const router = express.Router();
const adminOnly = [requireAuth, requireRole("admin")];
const itemManagersOnly = [requireAuth, requireRole("admin", "stock_manager")];

router.get("/", controller.listServices);
router.get("/stats", ...adminOnly, controller.dashboardStats);
router.post("/", ...adminOnly, controller.createService);
router.put("/:id", ...adminOnly, controller.updateService);
router.delete("/:id", ...adminOnly, controller.deleteService);
router.get("/:serviceId/vendors", controller.listVendors);
router.post("/:serviceId/vendors", ...adminOnly, controller.createVendor);
router.put("/vendors/:id", ...adminOnly, controller.updateVendor);
router.delete("/vendors/:id", ...adminOnly, controller.deleteVendor);
router.get("/vendors/:vendorId/items", controller.listItems);
router.post("/vendors/:vendorId/items", ...itemManagersOnly, controller.createItem);
router.put("/items/:id", ...itemManagersOnly, controller.updateItem);
router.delete("/items/:id", ...itemManagersOnly, controller.deleteItem);

module.exports = router;
