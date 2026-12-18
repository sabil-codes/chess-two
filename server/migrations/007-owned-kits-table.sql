-- owned_kits table for shop purchases.
CREATE TABLE IF NOT EXISTS owned_kits (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kit_id TEXT NOT NULL,
  purchased_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, kit_id)
);
