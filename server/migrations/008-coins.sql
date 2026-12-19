-- Coins: the in-game currency that buys piece kits. Separate from puzzle/game points, which are only a score now.
-- Coins come from Coin packs (real money, not set up yet), the Battle Pass (not set up yet), or an admin grant for testing.
ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT 0;

-- Every change to a balance, so purchases and grants can be audited later.
CREATE TABLE coin_ledger (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  balance_after INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX coin_ledger_user ON coin_ledger(user_id, created_at);
