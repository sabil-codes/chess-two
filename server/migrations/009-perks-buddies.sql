-- Perks bought with Coins (Board Buddy, emote packs, game-start intros, parody costumes; see site/perks.js),
-- each player's Board Buddy look (JSON, see site/characters.js) and the intro they have equipped.
-- users.perks mirrors owned_perks so a session can show them without another query; owned_perks is the record.
CREATE TABLE IF NOT EXISTS owned_perks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  perk_id TEXT NOT NULL,
  purchased_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, perk_id)
);
CREATE INDEX owned_perks_user ON owned_perks(user_id);
ALTER TABLE users ADD COLUMN perks TEXT NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN buddy TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN equipped_intro TEXT NOT NULL DEFAULT '';
