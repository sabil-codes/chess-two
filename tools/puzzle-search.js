#!/usr/bin/env node
// Puzzle search: throws together random positions and keeps the rare ones with exactly one winning first launch.
// Prints one JSON draft per line, with what is interesting about it ("tags"), so the good ones can be picked by hand.
//
//   node tools/puzzle-search.js <moves 1-3> [seconds] [seed] [recipe]
//
// recipe: white pieces / black pieces besides the kings, e.g. "rn/pprn"; default: a random small army each time.
// A draft is only a draft: write its texts, add it to server/puzzle-data.js, and prove it with tools/puzzle-prove.js.
'use strict';
const S = require('../server/puzzle-solver.js');
const E = require('../engine/engine.js');
const { sameIdea, ideasOf, tagsOf } = require('./puzzle-lib.js');

const [movesArg = '2', secs = '30', seedArg, recipe] = process.argv.slice(2);
const N = +movesArg, H = .0973;
const rng = E.mulberry32(seedArg ? +seedArg : (Date.now() & 0xffffffff));
const deadline = Date.now() + +secs * 1000;
const r = n => Math.floor(rng() * n), pickOf = a => a[r(a.length)];
const WHITE = ['r', 'n', 'q', 'rn', 'rb', 'bn', 'rr', 'nn', 'qn', 'qb', 'rp', 'np', 'bb', 'rnp', 'rbp', 'bnp', 'qp', 'nnp', 'rbn', 'bbn', 'rnn', 'npp', 'rpp', 'bpp', 'bnn'];
const BLACK = ['p', 'pp', 'ppp', 'n', 'b', 'r', 'pn', 'pb', 'pr', 'ppn', 'ppb', 'ppr', 'rb', 'rn', 'bn', 'prb', 'prn', 'pbn', 'pprb', 'pprn', 'ppbn', 'q', 'pq', 'ppq', 'rr', 'prr'];

function randomList(){
  const list = [];
  const put = (t, s, ys) => {
    for (let k = 0; k < 40; k++){
      let x = r(8) + .5, y = (ys ? pickOf(ys) : r(8)) + .5;
      const off = rng();
      if (off < .22){ x = Math.round((x + rng() - .5) * 20) / 20; y = Math.round((y + rng() - .5) * 20) / 20; }
      else if (off < .34) x += .5; else if (off < .46) y += .5;
      x = Math.min(7.5, Math.max(.5, x)); y = Math.min(7.5, Math.max(.5, y));
      if (t === 'p' && (y < 1.2 || y > 6.8)) continue;
      if (list.every(q => Math.hypot(q[2] - x, q[3] - y) >= .92)){ list.push([t, s, +x.toFixed(2), +y.toFixed(2)]); return true; }
    }
    return false;
  };
  const [w, b] = recipe ? recipe.split('/') : [pickOf(WHITE), pickOf(BLACK)];
  put('k', 'b', rng() < .75 ? [0] : [0, 1, 2]);
  const bk = list[0];
  put('k', 'w', rng() < .6 ? [Math.floor(bk[3]) + 2] : null);
  for (const t of w) put(t, 'w');
  for (const t of b) put(t, 'b', rng() < .7 ? [0, 1, 2, 3] : null);
  return list;
}

function examine(list){
  const p = S.fromList(list);
  if (S.inCheck(p, 1) || S.inCheck(p, 0)) return null;
  if (N > 1 && S.canMateNow(p, 0, H)) return null;
  if (N > 2 && S.canForce(p, 0, 2, .19)) return null;
  const wins = [];
  const add = m => { if (!wins.length || sameIdea(wins[wins.length - 1], m, H)) wins.push(m); else { wins.push(m); return true; } return false; };
  let many = false;
  if (N === 1) many = S.mates(p, 0, H, (i, x, y, c, l, t, ax, ay) => add({ i, x, y, c, l, t, ax, ay }));
  else many = S.forcing(p, 0, N, N > 2 ? .19 : H, 0, add);
  if (many || !wins.length) return null;
  if (wins[0].c < 0 && wins[0].l < 100 && wins.length < 2) return null; // too thin to aim
  const mid = wins[wins.length >> 1];
  return { pieces: list, n: N, key: mid, width: +(wins[wins.length - 1].t - wins[0].t).toFixed(2), tags: tagsOf(p, mid, N, H) };
}

let tried = 0, found = 0;
while (Date.now() < deadline){
  const list = randomList(); tried++;
  const d = examine(list);
  if (!d || !d.tags) continue;
  found++;
  console.log(JSON.stringify({ tags: d.tags, n: d.n, pieces: d.pieces, key: `${list[d.key.i][0]}${d.key.i}${d.key.c >= 0 ? 'x' + list[d.key.c][0] + d.key.c : ''}@${d.key.x.toFixed(2)},${d.key.y.toFixed(2)}`, width: d.width }));
}
console.error(`mate in ${N}: ${tried} positions, ${found} drafts`);
