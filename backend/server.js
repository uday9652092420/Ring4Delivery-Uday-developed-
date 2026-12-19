require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./config/db");
const authRoutes = require("./routes/auth");
const serviceRoutes = require("./routes/services");
const userRoutes = require("./routes/users");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "4mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/services", serviceRoutes);

app.get("/api/categories", async (_req, res, next) => {
  try { res.json((await db.query("SELECT * FROM categories ORDER BY id")).rows); } catch (error) { next(error); }
});

app.get("/api/products", async (_req, res, next) => {
  try { res.json((await db.query("SELECT * FROM products WHERE in_stock = TRUE ORDER BY id")).rows); } catch (error) { next(error); }
});

app.post("/api/orders", async (req, res, next) => {
  try {
    const { customerName, phone, address, total } = req.body;
    if (!customerName || !phone || !address || total === undefined) return res.status(400).json({ error: "customerName, phone, address and total are required" });
    const result = await db.query(
      "INSERT INTO orders (customer_name, phone, address, total) VALUES ($1,$2,$3,$4) RETURNING *",
      [customerName, phone, address, total]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.post("/api/contact", async (req, res, next) => {
  try {
    const { name, email, message } = req.body;
    if (!name || !email || !message) return res.status(400).json({ error: "name, email and message are required" });
    const result = await db.query("INSERT INTO contact_messages (name, email, message) VALUES ($1,$2,$3) RETURNING *", [name, email, message]);
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Database or server error" });
});

const startServer = async () => {
  try {
    await db.query("SELECT 1");
    console.log("Database connected successfully.");
    const server = app.listen(port, () => console.log(`Ring4Delivery API listening on http://localhost:${port}`));
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.log(`Port ${port} is already in use. Ring4Delivery backend is probably already running at http://localhost:${port}.`);
        return;
      }
      console.error("Server startup failed:", error.message);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exitCode = 1;
  }
};

startServer();
