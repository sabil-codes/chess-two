-- Players who don't want their games watched (server/watch.js). No row means watching is allowed.
CREATE TABLE watch_prefs (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  allow INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
