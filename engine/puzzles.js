// Squareless Chess puzzle runtime: sets up a puzzle position, plays launches through the real engine, runs the
// defending side, and judges a goal. Shared by the server (which owns the catalog and its solutions) and
// the puzzle page (which only ever sees positions, goals and the defender's replies).
//
// This file holds NO puzzle answers. The catalog with solutions lives in server/puzzle-catalog.js, which is
// never served to browsers.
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

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function material(g, side){
  let v = 0;
  for (const p of g.pieces) if (p.alive && p.side === side) v += VALUE[p.type];
  return v;
}
const balance = (g, side) => material(g, side) - material(g, side === 'w' ? 'b' : 'w');

// would action a by p, once it lands, attack the enemy king? (moves like that can mate, so the defender tries them)
function givesCheck(g, p, a, king){
  if (!king) return false;
  const ox = p.x, oy = p.y;
  try { p.x = a.ex; p.y = a.ey; return g.reaches(p, king.x, king.y, null, g.rad(king), true) || !!g.attackedBy(king.x, king.y, p.side, null, g.rad(king), true); }
  finally { p.x = ox; p.y = oy; }
}

// Every distinct launch side could make now, as plain requests. hot: the move might change the material or
// the result (a capture, a promotion or a check), so the defender simulates it.
function sideMoves(g, side){
  const out = [], seen = new Set();
  if (g.st.qte && g.st.qte.side === side) for (const q of g.st.qte.takers) if (q.alive) out.push({ k: 'e', i: g.pieces.indexOf(q), hot: true });
  g.pieces.forEach((p, i) => {
    if (!p.alive || p.side !== side || p.mv) return;
    const acts = [];
    for (const q of g.pieces){ // a shot straight at every enemy, so no capture is missed
      if (!q.alive || q.side === side) continue;
      const a = g.aimAt(p, q.x, q.y);
      if (a && a.valid && a.caps.includes(q)) acts.push([q.x, q.y, true]);
    }
    const king = g.pieces.find(q => q.alive && q.type === 'k' && q.side !== side);
    for (const a of g.candidates(p)){
      if (g.launchError(p, a)) continue;
      const promo = p.type === 'p' && (side === 'w' ? a.ey < .8 : a.ey > 7.2);
      acts.push([a.ex, a.ey, a.caps.length > 0 || promo || givesCheck(g, p, a, king)]);
    }
    for (const [x, y, hot] of acts){
      const m = { k: 'l', i, x: round3(x), y: round3(y), hot }, key = `${i}:${m.x}:${m.y}`;
      if (!seen.has(key)){ seen.add(key); out.push(m); }
    }
  });
  return out;
}

// The most side can gain by taking piece `target` right now (0 if that does not help): the recapture.
// Taking the enemy king, or a capture that mates, counts as 1000.
function bestCapture(E, g, side, target){
  if (g.st.over || g.st.phase !== 'aim' || g.st.turn !== side) return 0;
  const before = balance(g, side);
  let best = 0;
  g.pieces.forEach((p, i) => {
    if (!p.alive || p.side !== side) return;
    for (const q of g.pieces){
      if (!q.alive || q.side === side || g.pieces.indexOf(q) !== target) continue;
      const a = g.aimAt(p, q.x, q.y);
      if (!a || !a.valid || !a.caps.includes(q) || g.launchError(p, a)) continue;
      const c = cloneGame(E, g);
      if (!play(E, c, side, { i, x: q.x, y: q.y }).ok) continue;
      runToRest(E, c);
      const v = c.st.over === side ? 1000 : c.st.over ? -1000 : balance(c, side) - before;
      if (v > best) best = v;
    }
  });
  return best;
}

// The defending side's reply: the move that wins it the most material once the other side has taken back
// the piece that moved, if it can (taking the king or mating beats everything), with the puzzle's scripted replies preferred among
// equals. null when it is not its turn or it has no move. Only moves that can change the material or the result
// (captures, promotions, checks) and the scripted replies are simulated; any other move scores zero.
function defenderReply(E, g, side, prefer){
  if (g.st.over || g.st.phase !== 'aim' || g.st.turn !== side) return null;
  const other = side === 'w' ? 'b' : 'w';
  const pref = (prefer || []).map(cleanMove).filter(Boolean);
  const all = sideMoves(g, side);
  const before = balance(g, side);
  let best = null, bestScore = -Infinity;
  const consider = (m, bonus) => {
    const c = cloneGame(E, g);
    if (!play(E, c, side, m).ok) return;
    runToRest(E, c);
    let score;
    if (c.st.over === side) score = 1000;
    else if (c.st.over) score = -1000;
    else score = balance(c, side) - before - bestCapture(E, c, other, m.i);
    score += bonus;
    if (score > bestScore + 1e-9){ bestScore = score; best = { k: m.k, i: m.i, x: m.x, y: m.y }; }
  };
  pref.forEach((m, idx) => consider(m, .5 - idx * .01));
  for (const m of all) if (m.hot) consider(m, 0);
  if (best === null || bestScore < 0){
    const quiet = all.find(m => !m.hot);
    if (quiet) consider(quiet, 0);
  }
  if (best && best.k === 'e') return { k: 'e', i: best.i };
  return best;
}

function goalText(goal, moves){
  const n = moves || 1;
  if (goal.text) return goal.text;
  if (goal.type === 'mate') return n > 1 ? `Checkmate in ${n}` : 'Checkmate in one';
  if (goal.type === 'king') return n > 1 ? `Capture the king in ${n}` : 'Capture the king';
  const what = goal.min >= 9 ? 'Win the queen' : goal.min >= 5 ? 'Win a rook or more' : goal.min >= 3 ? 'Win a piece' : 'Win material';
  return n > 1 ? `${what} in ${n} moves` : what;
}

// Plays a line for a puzzle: the solver's moves, with the defender answering in between.
//   pz: {params, turn, pieces, goal, moves}
//   moves: the solver's moves so far (1 to pz.moves of them)
//   secret (server only): {replies: [[preferred defender moves after solver move 1], [... after move 2]]}
// Returns {status: 'solved' | 'failed' | 'continue' | 'illegal', reason, steps, error, game}.
// steps lists every move played, the solver's and the defender's, so the page can replay them exactly.
function evaluateLine(E, pz, moves, secret){
  const need = pz.moves || 1, me = pz.turn || 'w', them = me === 'w' ? 'b' : 'w';
  if (!Array.isArray(moves) || !moves.length || moves.length > need) return { status: 'illegal', error: `Send 1 to ${need} moves.`, reason: '', steps: [] };
  const g = setupPuzzleGame(E, pz);
  const ov = overlapError(g);
  if (ov) return { status: 'illegal', error: ov, reason: ov, steps: [] };
  const start = balance(g, me), steps = [];
  const replies = (secret && secret.replies) || [];
  const out = (status, reason, extra) => Object.assign({ status, reason, steps, game: g, error: null }, extra || {});
  const answer = k => {
    const reply = defenderReply(E, g, them, replies[k]);
    if (!reply) return false;
    play(E, g, them, reply); steps.push({ side: them, move: reply });
    runToRest(E, g);
    return true;
  };
  for (let k = 0; k < moves.length; k++){
    const mv = cleanMove(moves[k]);
    const r = play(E, g, me, mv);
    if (!r.ok) return out(k === moves.length - 1 ? 'illegal' : 'failed', r.error, { error: r.error });
    steps.push({ side: me, move: mv });
    runToRest(E, g);
    if (g.st.over === me){
      if (pz.goal.type === 'material') return out('solved', /Checkmate/.test(g.st.reason) ? 'Checkmate! Even better than material.' : 'The king falls!', { gain: 99 });
      return out('solved', /Checkmate/.test(g.st.reason) ? 'Checkmate!' : 'The king falls!');
    }
    if (g.st.over) return out('failed', g.st.reason);
    const last = k === need - 1;
    const replied = answer(k);
    if (g.st.over && g.st.over !== me) return out('failed', /Checkmate/.test(g.st.reason) ? 'Black answers with checkmate.' : 'Black takes your king.');
    if (last){
      if (pz.goal.type === 'material'){
        const lastReply = steps[steps.length - 1].side === them ? steps[steps.length - 1].move : null;
        const back = lastReply ? bestCapture(E, g, me, lastReply.i) : 0, gain = balance(g, me) - start + Math.min(back, 99);
        const how = back > 0 ? 'after Black\u2019s best reply and your recapture' : 'after Black\u2019s best reply';
        if (gain >= pz.goal.min) return out('solved', `Clean win: ${gain} point${gain === 1 ? '' : 's'} of material up ${how}.`, { gain });
        if (gain > 0) return out('failed', `Black\u2019s reply leaves you only ${gain} up. There is a bigger win.`, { gain });
        return out('failed', gain < 0 ? 'Black punishes it and comes out ahead.' : 'Black wins the material straight back.', { gain });
      }
      if (!replied) return out('failed', 'Stalemate: Black cannot move, but the king is not trapped.');
      return out('failed', pz.goal.type === 'mate' ? 'Not mate: the king gets away.' : 'The king survives.');
    }
    if (!replied) return out('failed', 'Stalemate: Black cannot move, but the king is not trapped.');
    if (k === moves.length - 1) return out('continue', 'Black replies. Your move.');
  }
  return out('continue', 'Your move.');
}

return { TIERS, VALUE, normPiece, puzzleParams, setupPuzzleGame, cloneGame, overlapError, runToRest, cleanMove, play,
  material, balance, sideMoves, bestCapture, defenderReply, goalText, evaluateLine };
});
