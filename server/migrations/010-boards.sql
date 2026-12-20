-- The board theme a player has equipped (site/boards.js); '' is the free Midnight Felt board.
ALTER TABLE users ADD COLUMN equipped_board TEXT NOT NULL DEFAULT '';
