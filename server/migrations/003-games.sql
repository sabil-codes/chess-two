-- Finished ranked games. moves holds every accepted request with its tick (JSON), enough to replay the
-- game exactly; it is only kept for turn-based games, which are the ones with a review.
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('turns', 'realtime')),
  white_id INTEGER NOT NULL REFERENCES users(id),
  black_id INTEGER NOT NULL REFERENCES users(id),
  winner TEXT NOT NULL CHECK (winner IN ('w', 'b', 'draw')),
  reason TEXT NOT NULL,
  rules_version INTEGER NOT NULL,
  params TEXT NOT NULL,
  seed INTEGER NOT NULL,
  countdown REAL NOT NULL,
  ticks INTEGER NOT NULL,
  moves TEXT,
  move_count INTEGER NOT NULL,
  white_elo_before REAL NOT NULL,
  black_elo_before REAL NOT NULL,
  white_elo_after REAL NOT NULL,
  black_elo_after REAL NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL
);
CREATE INDEX games_white ON games(white_id, ended_at);
CREATE INDEX games_black ON games(black_id, ended_at);
