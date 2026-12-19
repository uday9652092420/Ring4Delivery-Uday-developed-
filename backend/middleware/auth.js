const crypto = require("crypto");
const userModel = require("../models/userModel");

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const requireAuth = async (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer ([a-f0-9]{64})$/i);
  if (!match) return res.status(401).json({ error: "Authentication required" });

  try {
    const tokenHash = hashToken(match[1]);
    const user = await userModel.findBySessionToken(tokenHash);
    if (!user) return res.status(401).json({ error: "Session is invalid or expired" });
    req.user = user;
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    next(error);
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ error: "You do not have permission to perform this action" });
  }
  next();
};

module.exports = { hashToken, requireAuth, requireRole };
