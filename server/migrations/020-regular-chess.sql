-- Regular chess (server/chess.js): its own rating and its own games, separate from Squareless Chess on purpose.
-- (Numbered 020 to leave room: migrations are tracked by file name, so gaps and later low numbers are fine.)
CREATE TABLE chess_ratings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  elo REAL NOT NULL DEFAULT 1200,
  games INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX chess_ratings_elo ON chess_ratings(elo);
-- moves is JSON: [["e2e4", ms left on the mover's clock], ...]. base_ms and inc_ms are the time control.
CREATE TABLE chess_games (
  id TEXT PRIMARY KEY,
  white_id INTEGER NOT NULL REFERENCES users(id),
  black_id INTEGER NOT NULL REFERENCES users(id),
  winner TEXT NOT NULL CHECK (winner IN ('w', 'b', 'draw')),
  reason TEXT NOT NULL,
  rated INTEGER NOT NULL,
  base_ms INTEGER NOT NULL,
  inc_ms INTEGER NOT NULL,
  moves TEXT NOT NULL,
  move_count INTEGER NOT NULL,
  white_elo_before REAL NOT NULL,
  black_elo_before REAL NOT NULL,
  white_elo_after REAL NOT NULL,
  black_elo_after REAL NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL
);
CREATE INDEX chess_games_white ON chess_games(white_id, ended_at);
CREATE INDEX chess_games_black ON chess_games(black_id, ended_at);
