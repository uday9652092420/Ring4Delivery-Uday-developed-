const express = require("express");
const controller = require("../controllers/serviceController");
const router = express.Router();

router.get("/", controller.listServices);
router.post("/", controller.createService);
router.put("/:id", controller.updateService);
router.delete("/:id", controller.deleteService);
router.get("/:serviceId/vendors", controller.listVendors);
router.post("/:serviceId/vendors", controller.createVendor);
router.put("/vendors/:id", controller.updateVendor);
router.delete("/vendors/:id", controller.deleteVendor);
router.get("/vendors/:vendorId/items", controller.listItems);
router.post("/vendors/:vendorId/items", controller.createItem);
router.put("/items/:id", controller.updateItem);
router.delete("/items/:id", controller.deleteItem);

module.exports = router;
