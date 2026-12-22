-- The weekly boss (server/boss.js). Everything the page shows is worked out from these rows: there is no stored counter
-- that could drift from the games really played.
-- week is the Monday it starts, as a site day (YYYY-MM-DD). floor is the smallest number of fighters its health is
-- measured for, set once from how many real people played the week before. phase only ever goes up.
CREATE TABLE IF NOT EXISTS boss_weeks (
  week TEXT PRIMARY KEY,
  boss_id TEXT NOT NULL,
  floor INTEGER NOT NULL,
  phase INTEGER NOT NULL DEFAULT 0,
  max_hp INTEGER NOT NULL,
  opened_at INTEGER NOT NULL,
  beaten_at INTEGER,
  last_hit INTEGER REFERENCES users(id) ON DELETE SET NULL
);
-- One row per finished boss game. damage is the health it really took (0 for a loss, a win past the day's limit, or a
-- game after the boss fell); why says which of those it was. user_id empties when an account is removed, so the site's progress stays.
CREATE TABLE IF NOT EXISTS boss_games (
  id TEXT PRIMARY KEY,
  week TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  phase INTEGER NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('win', 'loss', 'draw')),
  kind TEXT NOT NULL CHECK (kind IN ('hit', 'scratch', 'late', 'none')),
  why TEXT NOT NULL DEFAULT '',
  took INTEGER NOT NULL,
  damage INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS boss_games_week ON boss_games (week, ended_at);
CREATE INDEX IF NOT EXISTS boss_games_user ON boss_games (user_id, week);
-- Everyone who has hurt the boss that week, and what they were paid when it ended (each at most once).
CREATE TABLE IF NOT EXISTS boss_fighters (
  week TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  damage INTEGER NOT NULL DEFAULT 0,
  hits INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL,
  paid_at INTEGER,
  coins INTEGER NOT NULL DEFAULT 0,
  board TEXT NOT NULL DEFAULT '',
  seen INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (week, user_id)
);
CREATE INDEX IF NOT EXISTS boss_fighters_user ON boss_fighters (user_id, week);
