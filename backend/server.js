
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const db = require("./config/db");

const authRoutes = require("./routes/auth");
const serviceRoutes = require("./routes/services");
const userRoutes = require("./routes/users");
const orderRoutes = require("./routes/orders");

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "4mb" }));

// Root API endpoint
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Ring4Delivery API",
    status: "Running",
    healthCheck: "/api/health"
  });
});

// Health check with database connectivity
app.get("/api/health", async (_req, res) => {
  try {
    await db.query("SELECT 1");

    res.status(200).json({
      success: true,
      status: "Healthy",
      message: "Ring4Delivery API is running",
      database: "Connected",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Health check database error:", error.message);

    res.status(503).json({
      success: false,
      status: "Unhealthy",
      message: "API is running but database connection failed",
      database: "Disconnected"
    });
  }
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/orders", orderRoutes);

// Get all categories
app.get("/api/categories", async (_req, res, next) => {
  try {
    const result = await db.query(
      "SELECT * FROM categories ORDER BY id"
    );

    res.status(200).json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Get available products
app.get("/api/products", async (_req, res, next) => {
  try {
    const result = await db.query(
      "SELECT * FROM products WHERE in_stock = TRUE ORDER BY id"
    );

    res.status(200).json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Contact form
app.post("/api/contact", async (req, res, next) => {
  try {
    const { name, email, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        error: "Name, email and message are required"
      });
    }

    const result = await db.query(
      `INSERT INTO contact_messages (name, email, message)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, email, message]
    );

    res.status(201).json({
      success: true,
      message: "Contact message submitted successfully",
      data: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// Handle unknown API routes
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

// Global error handler
app.use((error, _req, res, _next) => {
  console.error("Server error:", error);

  res.status(500).json({
    success: false,
    error: "Database or server error"
  });
});

// Start server
const startServer = async () => {
  try {
    await db.query("SELECT 1");

    console.log("Database connected successfully.");

    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`Ring4Delivery API running on port ${port}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });

    server.on("error", (error) => {
      console.error("Server startup error:", error.message);
      process.exit(1);
    });

  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  }
};

startServer();
