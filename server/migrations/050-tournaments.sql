-- Timed tournaments ("arenas"): server/tournaments.js. kind 'public' ones come from the schedule, 'private' ones from a player
-- who shares the link. status says how it ended; whether an open one is upcoming or live follows from the clock.
CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('public', 'private')),
  mode TEXT NOT NULL CHECK (mode IN ('turns', 'realtime')),
  rated INTEGER NOT NULL DEFAULT 1,
  minutes INTEGER NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'finished', 'cancelled')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  played INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tournaments_when ON tournaments (status, starts_at);

-- One row per entrant. streak: wins in a row right now. scored_at: when the last points came, which breaks ties.
-- place is written once, when the tournament ends.
CREATE TABLE IF NOT EXISTS tournament_players (
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  games INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  scored_at INTEGER,
  place INTEGER,
  PRIMARY KEY (tournament_id, user_id)
);
CREATE INDEX IF NOT EXISTS tournament_players_user ON tournament_players (user_id, tournament_id);

CREATE TABLE IF NOT EXISTS tournament_games (
  game_id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  white_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  black_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  winner TEXT NOT NULL CHECK (winner IN ('w', 'b', 'draw')),
  white_points INTEGER NOT NULL,
  black_points INTEGER NOT NULL,
  ended_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tournament_games_of ON tournament_games (tournament_id, ended_at);
