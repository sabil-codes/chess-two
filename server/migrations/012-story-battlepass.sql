-- Story mode: one row per opponent a player has beaten (the ladder opens in order).
CREATE TABLE IF NOT EXISTS story_wins (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opponent_id TEXT NOT NULL,
  won_at INTEGER NOT NULL,
  coins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, opponent_id)
);
-- Battle pass: XP per season, whether the premium track was bought, every XP grant (for daily caps) and each claim.
CREATE TABLE IF NOT EXISTS bp_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  premium INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, season)
);
CREATE TABLE IF NOT EXISTS bp_xp_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season TEXT NOT NULL,
  source TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bp_xp_log_user ON bp_xp_log (user_id, season, source, created_at);
CREATE TABLE IF NOT EXISTS bp_claims (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season TEXT NOT NULL,
  tier INTEGER NOT NULL,
  track TEXT NOT NULL,
  reward TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, season, tier, track)
);
