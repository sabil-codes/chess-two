-- Country flags, avatar, points, kit management, and puzzle tracking.
ALTER TABLE users ADD COLUMN country TEXT NOT NULL DEFAULT 'US';
ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN points INTEGER NOT NULL DEFAULT 150;
ALTER TABLE users ADD COLUMN equipped_kit TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE users ADD COLUMN owned_kits TEXT NOT NULL DEFAULT '["classic"]';

CREATE TABLE puzzle_solves (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  solved_at INTEGER NOT NULL,
  points_awarded INTEGER NOT NULL,
  PRIMARY KEY (user_id, puzzle_id)
);
