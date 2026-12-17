-- Bots (practice opponents) never change anyone's rating; unrated games are saved but leave ratings alone.
ALTER TABLE users ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0;
UPDATE users SET is_bot = 1 WHERE username IN ('practice-bot', 'practice-bot-rt');
ALTER TABLE games ADD COLUMN rated INTEGER NOT NULL DEFAULT 1;

-- Friend requests: requester -> addressee. accepted_at is set once the addressee accepts.
CREATE TABLE friends (
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  accepted_at INTEGER,
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id != addressee_id)
);
CREATE INDEX friends_addressee ON friends(addressee_id);
