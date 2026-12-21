const orderModel = require("../models/orderModel");

const orderController = {
  create: async (req, res, next) => {
    const {
      customerName,
      phone,
      address,
      total,
      items = [],
      location = null,
      specialInstructions = ""
    } = req.body;
    const orderTotal = Number(total);
    if (
      typeof customerName !== "string" || !customerName.trim() || customerName.trim().length > 150 ||
      typeof phone !== "string" || !phone.trim() || phone.trim().length > 30 ||
      typeof address !== "string" || !address.trim() ||
      !Number.isFinite(orderTotal) || orderTotal < 0 ||
      !Array.isArray(items) || items.length > 100 ||
      items.some((item) => !item || typeof item !== "object" || Array.isArray(item)) ||
      (location !== null && (!Number.isFinite(location.latitude) || !Number.isFinite(location.longitude))) ||
      typeof specialInstructions !== "string"
    ) {
      return res.status(400).json({ error: "Provide valid customer, order, and location details" });
    }

    try {
      const { rows } = await orderModel.create({
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        total: orderTotal,
        items,
        location,
        specialInstructions: specialInstructions.trim()
      });
      res.status(201).json(rows[0]);
    } catch (error) {
      next(error);
    }
  },

  list: async (_req, res, next) => {
    try {
      res.json((await orderModel.list()).rows);
    } catch (error) {
      next(error);
    }
  }
};

module.exports = orderController;
