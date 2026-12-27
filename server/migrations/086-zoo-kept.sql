-- The private side game (server/zoo.js): copies of each saved zoo, so an update can never cost anybody their progress.
-- One copy is made the first time a zoo is opened after the site starts (every update restarts it), once a day after that,
-- and before a zoo is started over. The newest 40 for each account are kept. state is the exact text that was saved.
CREATE TABLE zoo_kept (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  why TEXT NOT NULL CHECK (why IN ('start', 'day', 'fresh')),
  state TEXT NOT NULL,
  kept_at INTEGER NOT NULL
);
CREATE INDEX zoo_kept_of ON zoo_kept (user_id, kept_at);
