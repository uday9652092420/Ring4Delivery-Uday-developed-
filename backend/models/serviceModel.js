const db = require("../config/db");

const serviceModel = {
  listServices: () => db.query("SELECT * FROM services ORDER BY id"),
  dashboardStats: () => db.query(`
    SELECT
      (SELECT COUNT(*) FROM services) AS services,
      (SELECT COUNT(*) FROM vendors) AS shops,
      (SELECT COUNT(*) FROM vendor_items) AS items
  `),
  createService: (name, imageUrl, active = true) =>
    db.query("INSERT INTO services (name, image_url, active) VALUES ($1,$2,$3) RETURNING *", [name, imageUrl, active]),
  updateService: (id, name, imageUrl, active) =>
    db.query("UPDATE services SET name=$1, image_url=$2, active=$3, updated_at=CURRENT_TIMESTAMP WHERE id=$4 RETURNING *", [name, imageUrl, active, id]),
  deleteService: (id) => db.query("DELETE FROM services WHERE id=$1 RETURNING *", [id]),

  listVendors: (serviceId) => db.query("SELECT * FROM vendors WHERE service_id=$1 ORDER BY id", [serviceId]),
  createVendor: (serviceId, name, address, imageUrl) =>
    db.query("INSERT INTO vendors (service_id,name,address,image_url) VALUES ($1,$2,$3,$4) RETURNING *", [serviceId, name, address, imageUrl]),
  updateVendor: (id, name, address, imageUrl) =>
    db.query("UPDATE vendors SET name=$1,address=$2,image_url=$3,updated_at=CURRENT_TIMESTAMP WHERE id=$4 RETURNING *", [name, address, imageUrl, id]),
  deleteVendor: (id) => db.query("DELETE FROM vendors WHERE id=$1 RETURNING *", [id]),

  listItems: (vendorId) => db.query("SELECT * FROM vendor_items WHERE vendor_id=$1 ORDER BY id", [vendorId]),
  createItem: (vendorId, name, price, stock, quantityInfo, imageUrl) =>
    db.query("INSERT INTO vendor_items (vendor_id,name,price,stock,quantity_info,image_url) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [vendorId, name, price, stock, quantityInfo, imageUrl]),
  updateItem: (id, name, price, stock, quantityInfo, imageUrl) =>
    db.query("UPDATE vendor_items SET name=$1,price=$2,stock=COALESCE($3,stock),quantity_info=COALESCE($4,quantity_info),image_url=$5,updated_at=CURRENT_TIMESTAMP WHERE id=$6 RETURNING *", [name, price, stock, quantityInfo, imageUrl, id]),
  deleteItem: (id) => db.query("DELETE FROM vendor_items WHERE id=$1 RETURNING *", [id])
};

module.exports = serviceModel;
