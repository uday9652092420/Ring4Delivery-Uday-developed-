const db = require("../config/db");

const orderModel = {
  create: ({ customerName, phone, address, total, items, location, specialInstructions }) =>
    db.query(
      `INSERT INTO orders (customer_name, phone, address, total, items, location, special_instructions)
       VALUES ($1,$2,$3,$4,$5::JSONB,$6::JSONB,$7)
       RETURNING id, customer_name, phone, address, status, total, items, location, special_instructions, created_at`,
      [customerName, phone, address, total, JSON.stringify(items), location ? JSON.stringify(location) : null, specialInstructions]
    ),
  list: () => db.query(
    `SELECT id, customer_name, phone, address, status, total, items, location, special_instructions, created_at
     FROM orders ORDER BY created_at DESC, id DESC`
  )
};

module.exports = orderModel;
