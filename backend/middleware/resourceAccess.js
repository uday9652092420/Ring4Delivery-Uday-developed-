const db = require("../config/db");
const serviceModel = require("../models/serviceModel");

const hasScope = async (userId, resourceType, resourceId) => {
  if (!Number.isInteger(resourceId) || resourceId < 0) return false;
  const { rows } = await db.query(
    "SELECT EXISTS (SELECT 1 FROM app_user_resource_scopes WHERE user_id=$1 AND resource_type=$2 AND resource_id IN (0,$3)) AS allowed",
    [userId, resourceType, resourceId]
  );
  return rows[0].allowed;
};

const hasGlobalScope = (userId, resourceType) => hasScope(userId, resourceType, 0);
const canAccessService = (userId, serviceId) => hasScope(userId, "service", serviceId);

const canAccessStore = async (userId, storeId) => {
  if (await hasScope(userId, "store", storeId)) return true;
  const serviceId = await serviceModel.findStoreServiceId(storeId);
  return serviceId !== undefined && canAccessService(userId, serviceId);
};

const canAccessItem = async (userId, itemId) => {
  if (await hasScope(userId, "item", itemId)) return true;
  const itemScope = await serviceModel.findItemScope(itemId);
  if (!itemScope) return false;
  return canAccessStore(userId, itemScope.vendor_id);
};

const requireResourceAccess = (resolveAccess) => async (req, res, next) => {
  try {
    if (!await resolveAccess(req.user.id, req.params)) {
      return res.status(403).json({ error: "You do not have permission to manage this service, store, or item" });
    }
    next();
  } catch (error) {
    next(error);
  }
};

const requireGlobalScope = (resourceType) => requireResourceAccess((userId) => hasGlobalScope(userId, resourceType));

module.exports = {
  hasGlobalScope,
  canAccessService,
  canAccessStore,
  canAccessItem,
  requireResourceAccess,
  requireGlobalScope
};
