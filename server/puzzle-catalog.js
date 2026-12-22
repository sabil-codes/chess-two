// The puzzle catalog, with answers. SERVER ONLY: this file is never served to browsers (server/ is not a
// static directory). Browsers get positions through GET /api/puzzles (see publicPuzzle in server/puzzles.js).
//
// Entry fields (server/puzzle-data.js):
//   id, tier (1-4), title, theme, prompt
//   hints: two nudges, the second one sharper; why: what the answer teaches, shown once it is solved or given up
//   pieces: [[type, side, x, y, moved?], ...]  (x right, y down; Black starts at the top, White moves up and moves first)
//   goal: {type: 'mate'}: checkmate in exactly `moves` launches, against any defence
//         {type: 'hold'}: Black threatens mate; find the one launch that stops it (moves: 1)
//   solution: White's launches, as aim points {i, x, y} for piece i
//   replies: Black's answer to each launch but the last
//   wrong: [{line: [launches], title, note}] tempting tries and why they fail; the page plays them out
//
// "One answer" is proven, not hoped for: tools/puzzle-prove.js tries every launch there is and writes what it finds to
// server/puzzle-proof.js. How a player's launches are judged against that is in server/puzzle-judge.js.
'use strict';
const P = require('../engine/puzzles.js');
const J = require('./puzzle-judge.js');
const PROOF = require('./puzzle-proof.js');

const TIER_POINTS = { 1: 10, 2: 20, 3: 35, 4: 60 };

const normalize = list => list.map(p => Object.assign({ moves: 1, params: {}, replies: [], wrong: [], hints: [] }, p, { points: p.points || TIER_POINTS[p.tier] }));
const PUZZLES = normalize(require('./puzzle-data.js'));
const BY_ID = new Map(PUZZLES.map(p => [p.id, p]));
const getPuzzle = id => BY_ID.get(id) || null;
// the proof counts only for the position it was made for
const proofOf = pz => { const f = PROOF[pz.id]; return f && f.h === J.hashOf(pz) ? f : null; };

// {status, reason, steps, ...} for a player's launches, or for a catalog line
const judge = (pz, moves) => J.judge(pz, moves, proofOf(pz));
const playLine = (pz, line) => J.playLine(pz, line, proofOf(pz));

module.exports = { PUZZLES, getPuzzle, proofOf, judge, playLine, TIER_POINTS, goalText: P.goalText };
