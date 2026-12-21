const db = require("../config/db");

const userModel = {
  countUsers: async () => Number((await db.query("SELECT COUNT(*) AS count FROM app_users")).rows[0].count),
  findByUsername: async (username) => (await db.query("SELECT * FROM app_users WHERE LOWER(username)=LOWER($1)", [username])).rows[0],
  findById: async (id) => (await db.query("SELECT * FROM app_users WHERE id=$1", [id])).rows[0],
  listUsers: () => db.query("SELECT id, username, role, active, created_at FROM app_users ORDER BY id"),
  getPermissionScopes: async (userId) => {
    const { rows } = await db.query(
      "SELECT resource_type, resource_id FROM app_user_resource_scopes WHERE user_id=$1",
      [userId]
    );
    return {
      services: rows.filter((row) => row.resource_type === "service").map((row) => Number(row.resource_id)),
      stores: rows.filter((row) => row.resource_type === "store").map((row) => Number(row.resource_id)),
      items: rows.filter((row) => row.resource_type === "item").map((row) => Number(row.resource_id))
    };
  },
  replacePermissionScopes: async (userId, scopes) => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("DELETE FROM app_user_resource_scopes WHERE user_id=$1", [userId]);
      for (const [resourceType, resourceIds] of Object.entries({
        service: scopes.services,
        store: scopes.stores,
        item: scopes.items
      })) {
        await client.query(
          "INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id) SELECT $1, $2, scope.resource_id FROM UNNEST($3::INTEGER[]) AS scope(resource_id)",
          [userId, resourceType, resourceIds]
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
  createFirstAdmin: async (username, passwordHash) => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("LOCK TABLE app_users IN EXCLUSIVE MODE");
      const { rows } = await client.query("SELECT COUNT(*) AS count FROM app_users");
      if (Number(rows[0].count) > 0) {
        await client.query("ROLLBACK");
        return null;
      }
      const result = await client.query(
        "INSERT INTO app_users (username, password_hash, role) VALUES ($1,$2,'admin') RETURNING id, username, role, active",
        [username, passwordHash]
      );
      await client.query(
        "INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id) VALUES ($1,'service',0),($1,'store',0),($1,'item',0)",
        [result.rows[0].id]
      );
      await client.query("COMMIT");
      return result.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  createUser: async (username, passwordHash, role) => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "INSERT INTO app_users (username, password_hash, role) VALUES ($1,$2,$3) RETURNING id, username, role, active, created_at",
        [username, passwordHash, role]
      );
      await client.query(
        "INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id) VALUES ($1,'service',0),($1,'store',0),($1,'item',0)",
        [result.rows[0].id]
      );
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  updateUser: (id, username, role, active, passwordHash) =>
    db.query(
      "UPDATE app_users SET username=$1, role=$2, active=$3, password_hash=COALESCE($4,password_hash), updated_at=CURRENT_TIMESTAMP WHERE id=$5 RETURNING id, username, role, active, created_at",
      [username, role, active, passwordHash, id]
    ),

  deleteUser: (id) => db.query("DELETE FROM app_users WHERE id=$1 RETURNING id, username, role"),
  countActiveAdmins: async () => Number((await db.query("SELECT COUNT(*) AS count FROM app_users WHERE role='admin' AND active=TRUE")).rows[0].count),
  deleteUserSessions: (id) => db.query("DELETE FROM user_sessions WHERE user_id=$1", [id]),

  createSession: (userId, tokenHash, expiresAt) =>
    db.query("INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1,$2,$3)", [userId, tokenHash, expiresAt]),

  findBySessionToken: async (tokenHash) => {
    const user = (await db.query(
    `SELECT u.id, u.username, u.role
     FROM user_sessions s
     JOIN app_users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.expires_at>CURRENT_TIMESTAMP AND u.active=TRUE`,
    [tokenHash]
    )).rows[0];
    if (user) user.permissions = await userModel.getPermissionScopes(user.id);
    return user;
  },

  deleteSession: (tokenHash) => db.query("DELETE FROM user_sessions WHERE token_hash=$1", [tokenHash])
};

module.exports = userModel;
