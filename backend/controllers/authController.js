const crypto = require("crypto");
const userModel = require("../models/userModel");
const { hashToken } = require("../middleware/auth");

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => error ? reject(error) : resolve(derivedKey));
  });
  return `${salt}:${key.toString("hex")}`;
};

const verifyPassword = async (password, storedHash) => {
  const [salt, storedKey] = String(storedHash || "").split(":");
  if (!salt || !storedKey) return false;
  const key = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => error ? reject(error) : resolve(derivedKey));
  });
  const expected = Buffer.from(storedKey, "hex");
  return expected.length === key.length && crypto.timingSafeEqual(expected, key);
};

const issueSession = async (user) => {
  const token = crypto.randomBytes(32).toString("hex");
  await userModel.createSession(user.id, hashToken(token), new Date(Date.now() + 8 * 60 * 60 * 1000));
  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      permissions: await userModel.getPermissionScopes(user.id)
    }
  };
};

const validCredentials = (username, password) =>
  typeof username === "string" && username.trim().length >= 3 && username.trim().length <= 80 &&
  typeof password === "string" && password.length >= 8 && password.length <= 256;

const authController = {
  setupStatus: async (_req, res, next) => {
    try { res.json({ setupRequired: (await userModel.countUsers()) === 0 }); } catch (error) { next(error); }
  },

  setupAdmin: async (req, res, next) => {
    const { username, password } = req.body;
    if (!validCredentials(username, password)) {
      return res.status(400).json({ error: "Username must be 3-80 characters and password must be at least 8 characters" });
    }
    try {
      const user = await userModel.createFirstAdmin(username.trim(), await hashPassword(password));
      if (!user) return res.status(409).json({ error: "Admin setup has already been completed" });
      res.status(201).json(await issueSession(user));
    } catch (error) {
      next(error);
    }
  },

  login: async (req, res, next) => {
    const { username, password, role } = req.body;
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Username and password are required" });
    }
    try {
      const user = await userModel.findByUsername(username.trim());
      const passwordMatches = user ? await verifyPassword(password, user.password_hash) : false;
      if (!user || !user.active || !passwordMatches || (role && role !== user.role)) {
        return res.status(401).json({ error: "Invalid username, password, or account type" });
      }
      res.json(await issueSession(user));
    } catch (error) {
      next(error);
    }
  },

  me: (req, res) => res.json({ user: req.user }),

  logout: async (req, res, next) => {
    try {
      await userModel.deleteSession(req.sessionTokenHash);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
};

module.exports = { authController, hashPassword, validCredentials };
