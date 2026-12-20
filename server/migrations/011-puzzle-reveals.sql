-- Puzzles a player asked to see the solution of: solving one of these afterwards earns no points.
CREATE TABLE IF NOT EXISTS puzzle_reveals (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  revealed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, puzzle_id)
);
