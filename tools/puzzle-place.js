#!/usr/bin/env node
// Position tuner for the puzzle catalog: moves one piece of a draft puzzle over a grid and reports the spots
// where the intended solution works and few other first launches do.
//
//   node tools/puzzle-place.js <id> <piece index> [x0 x1 y0 y1 step]
//
// For every spot it checks the position is legal (no overlaps, the side to move is not already in check unless
// the draft is), that the catalog solution solves, and counts the distinct first launches that also solve.
// The best spots (fewest other solutions) are printed. Copy the one you like into server/puzzle-data.js.
'use strict';
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const C = require('../server/puzzle-catalog.js');

const [id, idxS, ...rng] = process.argv.slice(2);
const base = C.getPuzzle(id);
if (!base){ console.error('no puzzle ' + id); process.exit(1); }
const idx = +idxS;
const [x0, x1, y0, y1, step] = rng.length ? rng.map(Number) : [.45, 7.55, .45, 7.55, .25];

function distinct(g, side){
  const out = [], seen = new Set();
  g.pieces.forEach((p, i) => {
    if (!p.alive || p.side !== side) return;
    for (let x = .05; x < 8; x += .2) for (let y = .05; y < 8; y += .2){
      const a = g.aimAt(p, x, y);
      if (!a || g.launchError(p, a)) continue;
      const key = `${i}:${a.mode}:${a.ex.toFixed(1)}:${a.ey.toFixed(1)}:${a.caps.map(q => g.pieces.indexOf(q)).join('.')}`;
      if (!seen.has(key)){ seen.add(key); out.push({ i, x, y }); }
    }
  });
  return out;
}

const res = [];
for (let x = x0; x <= x1 + 1e-9; x += step) for (let y = y0; y <= y1 + 1e-9; y += step){
  const pieces = base.pieces.map(p => p.slice());
  pieces[idx][2] = +x.toFixed(3); pieces[idx][3] = +y.toFixed(3);
  const pz = Object.assign({}, base, { pieces });
  const g = P.setupPuzzleGame(E, pz);
  if (P.overlapError(g) || g.st.check.w) continue;
  if (C.playLine(E, pz, pz.solution).status !== 'solved') continue;
  if (pz.wrong.some(w => C.playLine(E, pz, w.line).status === 'solved')) continue;
  let n = 0, tot = 0;
  for (const m of distinct(g, 'w')){ tot++; if (C.playLine(E, pz, [m].concat(pz.solution.slice(1))).status === 'solved') n++; }
  res.push({ x: +x.toFixed(3), y: +y.toFixed(3), n, tot });
}
res.sort((a, b) => a.n - b.n);
for (const r of res.slice(0, 25)) console.log(`(${r.x}, ${r.y})  ${r.n}/${r.tot} first launches solve`);
console.log(`${res.length} workable spots`);
