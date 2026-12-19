const userModel = require("../models/userModel");
const { hashPassword, validCredentials } = require("./authController");

const validRole = (role) => role === "admin" || role === "stock_manager";

const userController = {
  list: async (_req, res, next) => {
    try { res.json((await userModel.listUsers()).rows); } catch (error) { next(error); }
  },

  create: async (req, res, next) => {
    const { username, password, role } = req.body;
    if (!validCredentials(username, password) || !validRole(role)) {
      return res.status(400).json({ error: "Provide a 3-80 character username, password of at least 8 characters, and a valid role" });
    }
    try {
      const result = await userModel.createUser(username.trim(), await hashPassword(password), role);
      res.status(201).json(result.rows[0]);
    } catch (error) {
      if (error.code === "23505") return res.status(409).json({ error: "That username is already in use" });
      next(error);
    }
  },

  update: async (req, res, next) => {
    const id = Number(req.params.id);
    const { username, role, active, password } = req.body;
    if (!Number.isInteger(id) || id < 1 || typeof username !== "string" || username.trim().length < 3 || username.trim().length > 80 || !validRole(role) || typeof active !== "boolean" || (password !== undefined && (typeof password !== "string" || password.length < 8 || password.length > 256))) {
      return res.status(400).json({ error: "Provide a valid username, role, active status, and optional password of at least 8 characters" });
    }
    try {
      const target = await userModel.findById(id);
      if (!target) return res.status(404).json({ error: "User not found" });
      if (target.id === req.user.id && (!active || role !== "admin")) {
        return res.status(400).json({ error: "You cannot disable or demote your own admin account" });
      }
      if (target.role === "admin" && target.active && (role !== "admin" || !active) && await userModel.countActiveAdmins() <= 1) {
        return res.status(409).json({ error: "At least one active admin account is required" });
      }
      const passwordHash = password ? await hashPassword(password) : null;
      const result = await userModel.updateUser(id, username.trim(), role, active, passwordHash);
      if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
      if (!active || role !== target.role || passwordHash) await userModel.deleteUserSessions(id);
      res.json(result.rows[0]);
    } catch (error) {
      if (error.code === "23505") return res.status(409).json({ error: "That username is already in use" });
      next(error);
    }
  },

  remove: async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid user ID" });
    try {
      const target = await userModel.findById(id);
      if (!target) return res.status(404).json({ error: "User not found" });
      if (target.id === req.user.id) return res.status(400).json({ error: "You cannot delete your own account" });
      if (target.role === "admin" && target.active && await userModel.countActiveAdmins() <= 1) {
        return res.status(409).json({ error: "At least one active admin account is required" });
      }
      await userModel.deleteUser(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
};

module.exports = userController;
