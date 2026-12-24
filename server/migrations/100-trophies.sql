-- Trophies (server/trophies.js): one row per trophy a player has earned. They are worked out from the games, puzzles,
-- story wins, ladder, tournaments and boss fights already stored, and once earned a trophy is kept.
-- seen_at: when the player was first shown it (null: still new). pinned: 1 to 3 for the ones shown first on their profile.
CREATE TABLE IF NOT EXISTS trophies (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trophy_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  seen_at INTEGER,
  pinned INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, trophy_id)
);
CREATE INDEX IF NOT EXISTS trophies_by_id ON trophies (trophy_id);
