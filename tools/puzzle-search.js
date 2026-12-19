#!/usr/bin/env node
// Puzzle search: looks for two-move puzzles in random positions, using the same engine and the same defender as
// the puzzle server. It prints drafts in the catalog format; check them with tools/puzzle-lab.js --sound before
// copying them into server/puzzle-data.js, and write a title, prompt and hint by hand.
//
//   node tools/puzzle-search.js material [seconds] [seed]   win the queen or a rook in two moves (forks, skewers)
//   node tools/puzzle-search.js mate [seconds] [seed]       checkmate in two
//
// A draft is kept only if: the position is legal and nobody is in check; no single move already reaches the goal;
// one or two first moves (among captures, checks and promotions) reach it against EVERY Black reply the defender
// could choose; and the other tempting first moves fail. The first of those is the solution.
'use strict';
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');

const [kind = 'material', secs = '60', seedArg] = process.argv.slice(2);
const rng = E.mulberry32(seedArg ? +seedArg : (Date.now() & 0xffffffff));
const r = n => Math.floor(rng() * n);
const deadline = Date.now() + +secs * 1000;

// a random position: pieces on square centres, some nudged off them, kings at their own ends
function randomPosition(){
  const used = [], pieces = [];
  const put = (type, side, ys) => {
    for (let k = 0; k < 40; k++){
      let x = r(8) + .5, y = ys[r(ys.length)] + .5;
      if (type !== 'k' && rng() < .35){ x += (rng() - .5) * .5; y += (rng() - .5) * .5; }
      x = Math.min(7.55, Math.max(.45, +x.toFixed(2))); y = Math.min(7.55, Math.max(.45, +y.toFixed(2)));
      if (used.some(([a, b]) => Math.hypot(a - x, b - y) < 1)) continue;
      used.push([x, y]); pieces.push([type, side, x, y]); return true;
    }
    return false;
  };
  const any = [0, 1, 2, 3, 4, 5, 6, 7];
  put('k', 'w', [6, 7]); put('k', 'b', [0, 1]);
  if (kind === 'mate'){
    const wh = [['q', 'r'], ['q', 'n'], ['r', 'r'], ['q', 'b'], ['r', 'n', 'b'], ['q']][r(6)];
    for (const t of wh) put(t, 'w', any);
    for (let k = r(3) + 1; k--;) put('p', 'w', [4, 5, 6]);
    for (let k = r(3) + 1; k--;) put('p', 'b', [1, 2]);
    for (const t of [['r'], ['b'], ['n'], ['r', 'b'], ['q'], ['n', 'r']][r(6)]) put(t, 'b', [0, 1, 2, 3]);
  } else {
    const wh = [['n'], ['n', 'r'], ['q'], ['r', 'b'], ['b', 'n'], ['r'], ['q', 'n']][r(7)];
    for (const t of wh) put(t, 'w', any);
    for (let k = r(3); k--;) put('p', 'w', [4, 5, 6]);
    put(rng() < .7 ? 'q' : 'r', 'b', any);
    for (let k = r(3) + 1; k--;) put(['p', 'p', 'n', 'b', 'r'][r(5)], 'b', [0, 1, 2, 3, 4]);
  }
  return pieces;
}

const after = (g, side, m) => { const c = P.cloneGame(E, g); if (!P.play(E, c, side, m).ok) return null; P.runToRest(E, c); return c; };

// The goal is reached on White's last move: the king falls or is mated, or (material) White is at least `min` up
// once Black has answered and White has taken back what Black moved.
function lastMoveWins(g, start, goal){
  for (const m of P.sideMoves(g, 'w')){
    if (!m.hot) continue;
    const c = after(g, 'w', m);
    if (!c) continue;
    if (c.st.over === 'w') return m;
    if (c.st.over || goal.type !== 'material') continue;
    const rep = P.defenderReply(E, c, 'b');
    let back = 0;
    if (rep){ P.play(E, c, 'b', rep); P.runToRest(E, c); if (c.st.over) continue; back = P.bestCapture(E, c, 'w', rep.i); }
    if (P.balance(c, 'w') - start + Math.min(back, 99) >= goal.min) return m;
  }
  return null;
}

// does first move m win against every Black reply? returns the replies (with White's answer) or null
function forces(g, m, start, goal){
  const c = after(g, 'w', m);
  if (!c || c.st.over) return null;
  const replies = P.sideMoves(c, 'b');
  if (!replies.length) return null; // stalemate or mate in one: not a two-mover
  const line = [];
  for (const rep of replies){
    const d = after(c, 'b', rep);
    if (!d) continue;
    if (d.st.over) return null;
    const win = lastMoveWins(d, start, goal);
    if (!win) return null;
    line.push({ rep, win });
  }
  return line.length ? line : null;
}

function examine(pieces){
  const goal = kind === 'mate' ? { type: 'mate' } : { type: 'material', min: 0 };
  const pz = { pieces, turn: 'w', goal, moves: 2 };
  const g = P.setupPuzzleGame(E, pz);
  if (P.overlapError(g) || g.st.check.w || g.st.check.b) return null;
  const start = P.balance(g, 'w');
  if (kind === 'material'){
    const target = g.pieces.find(p => p.side === 'b' && (p.type === 'q' || p.type === 'r'));
    goal.min = target.type === 'q' ? 9 : 5;
  }
  // nothing wins in one move
  if (lastMoveWins(g, start, kind === 'mate' ? goal : { type: 'material', min: Math.max(2, goal.min - 3) })) return null;
  const firsts = P.sideMoves(g, 'w').filter(m => m.hot);
  const wins = [];
  for (const m of firsts){
    const line = forces(g, m, start, goal);
    if (line) wins.push({ m, line });
    if (wins.length > 2) return null; // too many ways
  }
  if (!wins.length) return null;
  const sol = wins[0];
  const wrong = firsts.filter(m => !wins.some(w => w.m.i === m.i && w.m.x === m.x && w.m.y === m.y)).slice(0, 3)
    .map(m => ({ line: [{ i: m.i, x: m.x, y: m.y }], note: 'tempting first move' }));
  const first = { i: sol.m.i, x: sol.m.x, y: sol.m.y };
  // the reply the defender is most likely to choose, scripted, and White's answer to it
  const c = after(g, 'w', first), rep = P.defenderReply(E, c, 'b');
  const ans = sol.line.find(l => l.rep.i === rep.i && l.rep.x === rep.x && l.rep.y === rep.y) || sol.line[0];
  return {
    id: 'draft-' + Math.floor(rng() * 1e6).toString(36), tier: kind === 'mate' ? 4 : 3, moves: 2, goal, pieces,
    solution: [first, { i: ans.win.i, x: ans.win.x, y: ans.win.y }], replies: [[{ i: ans.rep.i, x: ans.rep.x, y: ans.rep.y }]],
    wrong, ways: wins.length, replyCount: sol.line.length,
  };
}

let tried = 0, found = 0;
while (Date.now() < deadline){
  tried++;
  let d = null;
  try { d = examine(randomPosition()); } catch (e) { d = null; }
  if (d){ found++; console.log(JSON.stringify(d)); }
}
console.error(`${kind}: ${tried} positions, ${found} drafts`);
