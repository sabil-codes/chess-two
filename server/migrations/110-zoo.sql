-- A private side game (server/zoo.js). zoo_access: the accounts the admin let in, besides the admin, with the name the
-- game's title uses for them. zoo_saves: one saved zoo per account, as JSON that zoo/sim.js reads.
CREATE TABLE IF NOT EXISTS zoo_access (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  keeper_name TEXT NOT NULL DEFAULT '',
  granted_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS zoo_saves (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
