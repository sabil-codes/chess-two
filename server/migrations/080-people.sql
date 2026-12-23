-- Friends, second part (server/people.js): who may reach a player, blocking, muting, reports, invite links and messages.
-- No row in people_settings means the defaults in server/people.js.
CREATE TABLE people_settings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  challenges TEXT NOT NULL CHECK (challenges IN ('everyone', 'friends', 'nobody')),
  requests TEXT NOT NULL CHECK (requests IN ('everyone', 'nobody')),
  seen TEXT NOT NULL CHECK (seen IN ('everyone', 'friends', 'nobody')),
  messages TEXT NOT NULL CHECK (messages IN ('friends', 'nobody')),
  list TEXT NOT NULL CHECK (list IN ('everyone', 'friends', 'nobody')),
  updated_at INTEGER NOT NULL
);
CREATE TABLE people_blocks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
);
CREATE INDEX people_blocks_of ON people_blocks (blocked_id);
CREATE TABLE people_mutes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, muted_id)
);
-- a friend request somebody turned down: the same player can't ask again for a while (server/people.js ASK_AGAIN)
CREATE TABLE people_declines (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, from_id)
);
-- context: what was said, copied when the report was made (JSON), because chat in a game is not kept anywhere else.
CREATE TABLE people_reports (
  id INTEGER PRIMARY KEY,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reported_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  context TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  done_at INTEGER
);
CREATE INDEX people_reports_open ON people_reports (done_at, created_at);
CREATE INDEX people_reports_by ON people_reports (reporter_id, created_at);
-- one link per player; a new one replaces it, and the old one stops working
CREATE TABLE people_invites (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE people_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX people_messages_pair ON people_messages (from_id, to_id, id);
CREATE INDEX people_messages_new ON people_messages (to_id, id) WHERE read_at IS NULL;
-- when a player was last here, to a few minutes
CREATE TABLE people_seen (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL
);
-- 0 until the player who asked has been told that they were accepted (or that someone used their link)
ALTER TABLE friends ADD COLUMN told INTEGER NOT NULL DEFAULT 1;
