-- (v4.6) Yasseen's ask: a million Coins on the admin's own account (a private demo). Runs once, at the deploy.
INSERT INTO coin_ledger (user_id, delta, reason, balance_after, created_at)
  SELECT id, 1000000, 'admin grant (v4.6)', coins + 1000000, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users WHERE is_admin = 1;
UPDATE users SET coins = coins + 1000000 WHERE is_admin = 1;
