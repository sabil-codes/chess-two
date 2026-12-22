-- Avatar tiers: what each player has already been shown, so a promotion is celebrated once, on whichever device they
-- open next. The tier itself is never stored: it is worked out from the games (server/tiers.js). When this migration ran
-- also marks the day the "three wins a day against the same player" rule starts; wins from before it all count.
CREATE TABLE IF NOT EXISTS avatar_ranks (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  seen_step INTEGER NOT NULL DEFAULT 0,
  seen_at INTEGER NOT NULL DEFAULT 0
);
