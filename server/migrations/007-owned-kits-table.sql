-- Shop: purchase history for piece kits.
-- owned_kits tracks individual kit purchases per user.
-- The users.equipped_kit and users.owned_kits columns are denormalized views
-- managed by the shop API endpoints.

CREATE TABLE IF NOT EXISTS owned_kits (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kit_id TEXT NOT NULL,
  purchased_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, kit_id)
);

CREATE INDEX owned_kits_user ON owned_kits(user_id);
