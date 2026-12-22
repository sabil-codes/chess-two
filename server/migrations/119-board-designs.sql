-- Boards that players design themselves (site/board-designer.html, server/board-designs.js). spec is the JSON that
-- site/board-design.js clean() returns. users.equipped_board holds 'design-<id>' while one is on.
CREATE TABLE board_designs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  spec TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX board_designs_user ON board_designs(user_id, id);
