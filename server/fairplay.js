// Keeps ratings and rewards honest. Two accounts that belong to one person could challenge each other and resign over
// and over, so the same two players can only move their ratings, points and battle pass XP a few times a day, and a game
// only gives XP once both sides have really played. They can still play each other as often as they like.
'use strict';
const DAY = 24 * 3600 * 1000;
const PAIR_PER_DAY = 5;  // games between the same two players that count, in any 24 hours
const MIN_LAUNCHES = 2;  // launches each side needs before a game gives XP

function pairGames(db, a, b, ratedOnly, now = Date.now()){
  return db.prepare(`SELECT COUNT(*) AS n FROM games WHERE ((white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?))
    AND ended_at > ?${ratedOnly ? ' AND rated = 1' : ''}`).get(a, b, b, a, now - DAY).n;
}
// asked when a game starts, so both players see "Unrated" from the first move
const mayRate = (db, a, b) => pairGames(db, a, b, true) < PAIR_PER_DAY;
// asked before the finished game is saved
const earnsPoints = (db, rec) => pairGames(db, rec.white.id, rec.black.id, false) < PAIR_PER_DAY;
// asked after the finished game is saved, so it counts itself
function earnsXp(db, rec){
  const launches = side => rec.moves.filter(m => m.s === side && m.r.k !== 'resign').length;
  return launches('w') >= MIN_LAUNCHES && launches('b') >= MIN_LAUNCHES
    && pairGames(db, rec.white.id, rec.black.id, false) <= PAIR_PER_DAY;
}
module.exports = { mayRate, earnsPoints, earnsXp, PAIR_PER_DAY, MIN_LAUNCHES };
