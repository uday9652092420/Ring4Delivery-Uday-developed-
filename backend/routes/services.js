const express = require("express");
const controller = require("../controllers/serviceController");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  hasGlobalScope,
  canAccessService,
  canAccessStore,
  canAccessItem,
  requireResourceAccess,
  requireGlobalScope
} = require("../middleware/resourceAccess");
const router = express.Router();
const adminOnly = [requireAuth, requireRole("admin")];
const itemManagersOnly = [requireAuth, requireRole("admin", "stock_manager")];

router.get("/", controller.listServices);
router.get("/stats", ...adminOnly, controller.dashboardStats);
router.post("/", ...adminOnly, requireGlobalScope("service"), controller.createService);
router.put("/:id", ...adminOnly, requireResourceAccess((userId, params) => canAccessService(userId, Number(params.id))), controller.updateService);
router.delete("/:id", ...adminOnly, requireResourceAccess((userId, params) => canAccessService(userId, Number(params.id))), controller.deleteService);
router.get("/:serviceId/vendors", controller.listVendors);
router.post("/:serviceId/vendors", ...adminOnly, requireResourceAccess(async (userId, params) =>
  await canAccessService(userId, Number(params.serviceId)) || await hasGlobalScope(userId, "store")
), controller.createVendor);
router.put("/vendors/:id", ...adminOnly, requireResourceAccess((userId, params) => canAccessStore(userId, Number(params.id))), controller.updateVendor);
router.delete("/vendors/:id", ...adminOnly, requireResourceAccess((userId, params) => canAccessStore(userId, Number(params.id))), controller.deleteVendor);
router.get("/vendors/:vendorId/items", controller.listItems);
router.post("/vendors/:vendorId/items", ...itemManagersOnly, requireResourceAccess(async (userId, params) =>
  await canAccessStore(userId, Number(params.vendorId)) || await hasGlobalScope(userId, "item")
), controller.createItem);
router.put("/items/:id", ...itemManagersOnly, requireResourceAccess((userId, params) => canAccessItem(userId, Number(params.id))), controller.updateItem);
router.delete("/items/:id", ...itemManagersOnly, requireResourceAccess((userId, params) => canAccessItem(userId, Number(params.id))), controller.deleteItem);

module.exports = router;
