// The puzzle catalog, with solutions. SERVER ONLY: this file is never served to browsers (server/ is not a
// static directory). Browsers get positions through GET /api/puzzles (see publicPuzzle in server/puzzles.js).
//
// Every entry is static data. tools/puzzle-lab.js checks each one against the engine, and the tests in
// test/puzzle-catalog.test.js verify that the intended line solves it, that the listed wrong tries fail, that
// a sweep of random launches mostly fails, and that the solution tolerates a slightly off aim.
//
// Entry fields:
//   id, tier (1-4), title, theme, prompt, hint
//   rules: optional label for a non-standard rule set; params: engine param overrides (default: the real game's)
//   pieces: [[type, side, x, y, moved?], ...]  (x right, y down; Black starts at the top, White moves up)
//   goal: {type: 'mate'} | {type: 'king'} | {type: 'material', min}   (material is judged after Black's best reply)
//   moves: how many solver moves (1 or 2)
//   solution: the solver's moves. {i, at} aims piece i at piece `at` (where it stands at that moment);
//             {i, x, y} aims piece i at a point.
//   replies: [[preferred Black reply after move 1, ...]] for two-move puzzles (Black otherwise plays greedily)
//   wrong: [{line: [moves], note}] tempting tries that must fail
'use strict';
const P = require('../engine/puzzles.js');

const TIER_POINTS = { 1: 10, 2: 20, 3: 35, 4: 60 };

const RAW = require('./puzzle-data.js');

function normalize(list){
  return list.map(p => Object.assign({ turn: 'w', moves: 1, params: {}, replies: [], wrong: [] }, p, {
    points: p.points || TIER_POINTS[p.tier],
  }));
}
const PUZZLES = normalize(RAW);
const BY_ID = new Map(PUZZLES.map(p => [p.id, p]));
const getPuzzle = id => BY_ID.get(id) || null;

// {i, at} -> {i, x, y} against the current game state
function resolveMove(g, m){
  if (m.at === undefined) return m;
  const q = g.pieces[m.at];
  return { i: m.i, x: q.x, y: q.y };
}
const secretOf = pz => ({ replies: pz.replies || [] });

// Plays a catalog line (which may aim at pieces by index) the way a player would: one move at a time,
// each aimed against the position the previous moves left.
function playLine(E, pz, line){
  const done = [];
  let r = null;
  for (let k = 0; k < line.length; k++){
    let g;
    if (k === 0) g = P.setupPuzzleGame(E, pz);
    else {
      g = r.game;
      if (r.status !== 'continue') return r;
    }
    done.push(P.cleanMove(resolveMove(g, line[k])) || line[k]);
    r = P.evaluateLine(E, pz, done.slice(), secretOf(pz));
  }
  return r;
}

module.exports = { PUZZLES, getPuzzle, normalize, resolveMove, secretOf, playLine, TIER_POINTS };
