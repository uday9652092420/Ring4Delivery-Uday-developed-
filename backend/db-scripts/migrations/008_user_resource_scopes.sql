CREATE TABLE IF NOT EXISTS app_user_resource_scopes (
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  resource_type VARCHAR(20) NOT NULL CHECK (resource_type IN ('service', 'store', 'item')),
  resource_id INTEGER NOT NULL CHECK (resource_id >= 0),
  PRIMARY KEY (user_id, resource_type, resource_id)
);

INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id)
SELECT id, 'service', 0 FROM app_users
ON CONFLICT DO NOTHING;

INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id)
SELECT id, 'store', 0 FROM app_users
ON CONFLICT DO NOTHING;

INSERT INTO app_user_resource_scopes (user_id, resource_type, resource_id)
SELECT id, 'item', 0 FROM app_users
ON CONFLICT DO NOTHING;
