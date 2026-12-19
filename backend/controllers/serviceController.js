const model = require("../models/serviceModel");

const rows = (result) => result.rows;

const serviceController = {
  listServices: async (_req, res, next) => { try { res.json(rows(await model.listServices())); } catch (error) { next(error); } },
  dashboardStats: async (_req, res, next) => {
    try {
      const [stats] = rows(await model.dashboardStats());
      res.json({
        services: Number(stats.services),
        shops: Number(stats.shops),
        items: Number(stats.items)
      });
    } catch (error) { next(error); }
  },
  createService: async (req, res, next) => { try { const { name, imageUrl, active } = req.body; if (!name) return res.status(400).json({ error: "name is required" }); res.status(201).json(rows(await model.createService(name, imageUrl || null, active !== false))[0]); } catch (error) { next(error); } },
  updateService: async (req, res, next) => { try { const { name, imageUrl, active } = req.body; if (!name) return res.status(400).json({ error: "name is required" }); const result = rows(await model.updateService(req.params.id, name, imageUrl || null, active !== false)); if (!result[0]) return res.status(404).json({ error: "Service not found" }); res.json(result[0]); } catch (error) { next(error); } },
  deleteService: async (req, res, next) => { try { const result = rows(await model.deleteService(req.params.id)); if (!result[0]) return res.status(404).json({ error: "Service not found" }); res.status(204).send(); } catch (error) { next(error); } },

  listVendors: async (req, res, next) => { try { res.json(rows(await model.listVendors(req.params.serviceId))); } catch (error) { next(error); } },
  createVendor: async (req, res, next) => { try { const { name, address, imageUrl } = req.body; if (!name) return res.status(400).json({ error: "name is required" }); res.status(201).json(rows(await model.createVendor(req.params.serviceId, name, address || "", imageUrl || null))[0]); } catch (error) { next(error); } },
  updateVendor: async (req, res, next) => { try { const { name, address, imageUrl } = req.body; const result = rows(await model.updateVendor(req.params.id, name, address || "", imageUrl || null)); if (!result[0]) return res.status(404).json({ error: "Vendor not found" }); res.json(result[0]); } catch (error) { next(error); } },
  deleteVendor: async (req, res, next) => { try { const result = rows(await model.deleteVendor(req.params.id)); if (!result[0]) return res.status(404).json({ error: "Vendor not found" }); res.status(204).send(); } catch (error) { next(error); } },

  listItems: async (req, res, next) => { try { res.json(rows(await model.listItems(req.params.vendorId))); } catch (error) { next(error); } },
  createItem: async (req, res, next) => { try { const { name, price, stock, quantityInfo, imageUrl } = req.body; if (!name) return res.status(400).json({ error: "name is required" }); res.status(201).json(rows(await model.createItem(req.params.vendorId, name, price ?? 0, stock ?? 0, quantityInfo || "", imageUrl || null))[0]); } catch (error) { next(error); } },
  updateItem: async (req, res, next) => { try { const { name, price, stock, quantityInfo, imageUrl } = req.body; const result = rows(await model.updateItem(req.params.id, name, price ?? 0, stock ?? null, quantityInfo ?? null, imageUrl || null)); if (!result[0]) return res.status(404).json({ error: "Item not found" }); res.json(result[0]); } catch (error) { next(error); } },
  deleteItem: async (req, res, next) => { try { const result = rows(await model.deleteItem(req.params.id)); if (!result[0]) return res.status(404).json({ error: "Item not found" }); res.status(204).send(); } catch (error) { next(error); } }
};

module.exports = serviceController;
