-- The private side game (server/zoo.js), what goes between two saved zoos and what is kept beside one.
-- zoo_gifts: parcels between the admin and an account they let in, one a site day each way. opened_at is null until it is
-- opened. The ids are random, so they tell nobody how many there are.
CREATE TABLE zoo_gifts (
  id TEXT PRIMARY KEY,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('hearts', 'food', 'decor', 'outdoor')),
  item TEXT NOT NULL,
  n INTEGER NOT NULL CHECK (n > 0),
  note TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  opened_at INTEGER,
  UNIQUE (from_id, to_id, day)
);
CREATE INDEX zoo_gifts_to ON zoo_gifts (to_id, opened_at, sent_at);
-- who lets the other one look round. No row means no.
CREATE TABLE zoo_visits (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  open INTEGER NOT NULL CHECK (open IN (0, 1))
);
-- the scrapbook: each photo is a small JSON description that the page draws again (zoo/sim.js snap). Apart from the saved
-- zoo, because that whole save goes back and forth with every tap.
CREATE TABLE zoo_photos (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  taken_at INTEGER NOT NULL
);
CREATE INDEX zoo_photos_of ON zoo_photos (user_id, taken_at);
