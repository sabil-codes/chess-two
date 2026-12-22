-- Reasons to come back: the shared daily puzzle, the ranked ladder with seasons, daily quests and streaks.
-- A "day" everywhere here is the site's day (server/quests.js siteDay), written YYYY-MM-DD.

-- The puzzle picked for each day. Written once, so a day keeps its puzzle when the catalog changes.
CREATE TABLE IF NOT EXISTS daily_puzzles (
  day TEXT PRIMARY KEY,
  puzzle_id TEXT NOT NULL,
  picked_at INTEGER NOT NULL
);
-- One row per player per day. marks has one letter per try: r (another piece), y (right piece, wrong shot, or a later
-- move missed), g (solved). line is the unfinished line of a try in progress (JSON), so leaving it still uses the try.
CREATE TABLE IF NOT EXISTS daily_results (
  day TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  marks TEXT NOT NULL DEFAULT '',
  line TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'solved', 'missed')),
  ended_at INTEGER,
  time_ms INTEGER,
  PRIMARY KEY (day, user_id)
);
CREATE INDEX IF NOT EXISTS daily_results_user ON daily_results (user_id, day);

-- What a player did on a day (kind: daily, dailyFast, puzzle, game, turns, realtime, win, friend, story). ref keeps the
-- same puzzle or game from counting twice in a day. Quests count these rows; streaks read which days have any.
CREATE TABLE IF NOT EXISTS play_events (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, day, kind, ref)
);
CREATE TABLE IF NOT EXISTS quest_done (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  quest_id TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, day, quest_id)
);
-- the one quest a player swapped that day
CREATE TABLE IF NOT EXISTS quest_swaps (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  slot INTEGER NOT NULL,
  quest_id TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);

-- The ranked ladder: one row per player, mode and season, made by the first rated game of the season.
-- run counts wins in a row (positive) or losses in a row (negative).
CREATE TABLE IF NOT EXISTS ladder (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  season INTEGER NOT NULL,
  lp INTEGER NOT NULL DEFAULT 0,
  peak INTEGER NOT NULL DEFAULT 0,
  games INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  run INTEGER NOT NULL DEFAULT 0,
  paid INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, mode, season)
);
CREATE INDEX IF NOT EXISTS ladder_standings ON ladder (mode, season, lp DESC);
-- What the card after a game shows, one row per account that played it (JSON).
CREATE TABLE IF NOT EXISTS game_notes (
  game_id TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (game_id, user_id)
);
CREATE INDEX IF NOT EXISTS game_notes_user ON game_notes (user_id, created_at);
