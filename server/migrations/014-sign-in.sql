-- Signing in without a password: which outside sign-ins (Google, a phone number) belong to which account.
-- subject is Google's own id for the person, or a keyed hash of the phone number. No email address and no full phone
-- number is ever stored; label is only the last two digits of a phone number, so people can tell which one it is.
CREATE TABLE identities (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (provider, subject),
  UNIQUE (user_id, provider)
);
-- When this session's person last proved who they are. Changing how an account signs in needs a recent proof.
ALTER TABLE sessions ADD COLUMN auth_at INTEGER NOT NULL DEFAULT 0;
-- Texts sent in the last day, so the daily limit (and the bill) holds across restarts. Rows are deleted after a day.
CREATE TABLE phone_texts (phone_hash TEXT NOT NULL, sent_at INTEGER NOT NULL);
CREATE INDEX phone_texts_time ON phone_texts(sent_at);
