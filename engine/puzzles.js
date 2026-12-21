// Squareless Chess puzzle runtime: sets up a puzzle position and plays launches through the real engine. Shared by the
// server (which owns the catalog, the answers and the judging) and the puzzle page (which only ever sees positions,
// goals and Black's replies).
//
// This file holds NO puzzle answers. They live in server/puzzle-catalog.js, and judging in server/puzzle-judge.js;
// neither is ever served to browsers.
//
// Browser: <script src="/engine/puzzles.js"></script> -> window.ChessTwoPuzzles
// Node:    const P = require('./engine/puzzles.js');
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChessTwoPuzzles = api;
})(typeof self !== 'undefined' ? self : this, function (){
"use strict";

const TIERS = [
  { id: 1, key: 'novice', name: 'Novice', points: 10 },
  { id: 2, key: 'club', name: 'Club', points: 20 },
  { id: 3, key: 'expert', name: 'Expert', points: 35 },
  { id: 4, key: 'master', name: 'Master', points: 60 },
];

// A puzzle position is {params, turn, pieces: [[type, side, x, y, moved?], ...]}.
// Pawns count as moved unless they stand on their home rank; kings and rooks count as moved (no castling)
// unless the spec says otherwise.
function normPiece(spec){
  const s = Array.isArray(spec) ? { type: spec[0], side: spec[1], x: spec[2], y: spec[3], moved: spec[4] } : Object.assign({}, spec);
  if (s.moved === undefined || s.moved === null){
    if (s.type === 'p') s.moved = !(Math.abs(s.y - (s.side === 'w' ? 6.5 : 1.5)) < .01);
    else s.moved = s.type === 'k' || s.type === 'r';
  }
  return s;
}

function puzzleParams(E, pz){
  return E.cleanParams(Object.assign({}, E.DEFAULTS, pz.params || {}, { timing: 'turns' }));
}

function initState(g, turn){
  g.st.running = true;
  g.st.count = 0;
  g.st.turn = turn;
  g.st.phase = 'aim';
  g.st.left = g.P.launchesPerTurn || 1;
  g.st.over = null;
  g.st.reason = '';
  g.st.qte = null; g.st.cq = null; g.st.msg = null;
  g.clock.w = g.clock.b = 3600;
  g.st.check = { w: g.kingThreat('w'), b: g.kingThreat('b') };
}

function setupPuzzleGame(E, pz, opts = {}){
  const g = E.createGame({ params: puzzleParams(E, pz), seed: 7, hooks: opts.hooks });
  g.setup();
  g.pieces.length = 0;
  for (const raw of pz.pieces){
    const s = normPiece(raw);
    g.add(s.type, s.side, s.x, s.y);
    g.pieces[g.pieces.length - 1].moved = !!s.moved;
  }
  initState(g, pz.turn || 'w');
  return g;
}

// An independent copy of game g (same piece order, so indices stay valid).
function cloneGame(E, g){
  const c = E.createGame({ params: Object.assign({}, g.P), seed: 7 });
  c.setup();
  c.pieces.length = 0;
  for (const p of g.pieces){
    c.add(p.type, p.side, p.x, p.y);
    Object.assign(c.pieces[c.pieces.length - 1], { moved: p.moved, alive: p.alive, rest: p.rest });
  }
  initState(c, g.st.turn);
  c.captured.w = g.captured.w.slice(); c.captured.b = g.captured.b.slice();
  if (g.st.qte){
    const Q = g.st.qte, ix = q => g.pieces.indexOf(q);
    c.st.qte = Object.assign({}, Q, { target: c.pieces[ix(Q.target)], takers: Q.takers.map(q => c.pieces[ix(q)]) });
  }
  return c;
}

function overlapError(g){
  const alive = g.pieces.filter(p => p.alive);
  for (let i = 0; i < alive.length; i++){
    const a = alive[i], ra = g.rad(a);
    if (a.x < ra - 1e-6 || a.x > 8 - ra + 1e-6 || a.y < ra - 1e-6 || a.y > 8 - ra + 1e-6) return `${a.side}${a.type} at (${a.x}, ${a.y}) is off the board`;
    for (let j = i + 1; j < alive.length; j++){
      const b = alive[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < ra + g.rad(b) - 1e-6) return `${a.side}${a.type} at (${a.x}, ${a.y}) and ${b.side}${b.type} at (${b.x}, ${b.y}) overlap`;
    }
  }
  return null;
}

// Steps the engine until everything has come to rest. The same stepping runs on the server and on the page,
// so both reach the same position. onTick(g, n) runs after every tick (the page uses it to animate).
function runToRest(E, g, onTick){
  let n = 0;
  while (n < 1200 && !g.st.over && (g.st.phase === 'moving' || g.anyMoving())){
    g.update(E.TICK); g.fadeMsg(E.TICK); n++;
    if (onTick) onTick(g, n);
  }
  return n;
}

const round3 = v => Math.round(v * 1000) / 1000;
// A move as the API accepts it: {i, x, y} launches piece i toward (x, y); {k: 'e', i} takes en passant.
function cleanMove(m){
  if (!m || typeof m !== 'object' || !Number.isInteger(m.i)) return null;
  if (m.k === 'e') return { k: 'e', i: m.i };
  const x = Number(m.x), y = Number(m.y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 20 || Math.abs(y) > 20) return null;
  return { k: 'l', i: m.i, x: round3(x), y: round3(y) };
}

// Plays one move for side on g (it still has to be run to rest). Returns {ok, error}.
function play(E, g, side, m){
  const mv = cleanMove(m);
  if (!mv) return { ok: false, error: 'That is not a launch.' };
  const p = g.pieces[mv.i];
  if (!p || !p.alive || p.side !== side) return { ok: false, error: 'Launch one of your own pieces.' };
  if (g.st.turn !== side || g.st.phase !== 'aim' || g.st.over) return { ok: false, error: 'Not your turn.' };
  if (mv.k === 'l'){
    const err = g.launchError(p, g.aimAt(p, mv.x, mv.y));
    if (err) return { ok: false, error: err.text };
  }
  const r = g.request(side, mv);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

function goalText(goal, moves){
  if (goal.text) return goal.text;
  if (goal.type === 'hold') return 'Stop the mate';
  return (moves || 1) > 1 ? `Checkmate in ${moves}` : 'Checkmate in one';
}

// Why the king standing on side `side` is mated, for the page to draw: every step it might take, as
// {x, y, by: [indices of the pieces that cover it], full: a piece of its own (or the edge) is in the way}.
function netAround(g, side){
  const king = g.pieces.find(q => q.alive && q.type === 'k' && q.side === side), en = side === 'w' ? 'b' : 'w', out = [];
  if (!king) return out;
  const R = g.R, hold = new Set([king]);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++){
    const x = Math.min(8 - R, Math.max(R, king.x + dx)), y = Math.min(8 - R, Math.max(R, king.y + dy));
    if ((dx || dy) && Math.hypot(x - king.x, y - king.y) < .55 * Math.hypot(dx, dy)) continue; // the edge
    if ((dx && Math.abs(x - king.x) < .3) || (dy && Math.abs(y - king.y) < .3)) continue;
    const own = g.pieces.some(q => q.alive && q !== king && q.side === side && Math.hypot(q.x - x, q.y - y) < .8);
    const by = [];
    if (!own) g.pieces.forEach((q, i) => { if (q.alive && q.side === en && !q.mv && g.reaches(q, x, y, hold, g.rad(king), true)) by.push(i); });
    out.push({ x, y, by, full: own, here: !dx && !dy });
  }
  return out;
}

return { TIERS, normPiece, puzzleParams, setupPuzzleGame, cloneGame, overlapError, runToRest, cleanMove, play, goalText, netAround };
});
