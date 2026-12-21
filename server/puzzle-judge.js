// Judges a player's launches in a puzzle, and answers for Black.
//
// Every puzzle comes with a proof (server/puzzle-proof.js, made by tools/puzzle-prove.js): the one first launch that
// works, as a range of distances, and for every other launch the Black reply that refutes it. So the first launch is looked
// up, not guessed. Launches in between (mates in three) are checked live with the solver, and the last one is whatever the
// real engine says: checkmate or not. All moves are really played in engine/engine.js, so the page can replay them.
// SERVER ONLY.
'use strict';
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const S = require('./puzzle-solver.js');

const r3 = v => Math.round(v * 1000) / 1000;
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

function hashOf(pz){
  const s = JSON.stringify([pz.pieces, pz.goal.type, pz.moves || 1]); let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

// ---------- describing a launch: piece i, line l (see sweepPiece), captured piece c, distance d ----------
function classify(p, g, i, a){ // from the engine's own aim
  const c = a.caps.length ? g.pieces.indexOf(a.caps[0]) : -1, dx = a.ex - p.x[i], dy = a.ey - p.y[i], d = Math.hypot(dx, dy);
  let l;
  if (c >= 0) l = 8 + c;
  else if (a.mode === 'jump') l = 100 + S.KN.findIndex(o => o[0] === a.o[0] && o[1] === a.o[1]);
  else if (a.mode === 'push') l = 50;
  else {
    const ds = p.t[i] === S.CODE.k ? S.ALL8 : S.LANES[p.t[i]]; let best = -2;
    ds.forEach((q, k) => { const dot = (dx * q[0] + dy * q[1]) / d; if (dot > best){ best = dot; l = k; } });
    if (p.t[i] === S.CODE.k) l += 200;
  }
  return { i, l, c, d, x: a.ex, y: a.ey };
}
function gameOf(p){ return P.setupPuzzleGame(E, { pieces: Array.from({ length: p.n }, (_, k) => [S.NAME[p.t[k]], p.s[k] ? 'b' : 'w', p.x[k], p.y[k], !!p.m[k]]) }); }
// what aiming piece i at (x, y) does in solver position p (null: not a launch)
function launchOf(p, i, x, y){
  const g = gameOf(p); g.pieces.forEach((q, k) => { q.alive = !!p.a[k]; });
  const a = g.aimAt(g.pieces[i], x, y);
  return a && a.valid ? classify(p, g, i, a) : null;
}
// is launch m inside the range k describes?
const within = (m, k) => m.i === k.i && m.l === k.l && m.c === k.c && (!k.range || (m.d >= k.range[0] - 1e-6 && m.d <= k.range[1] + 1e-6));
// the launch like m that lands d away (for a capture, jump or king step: m itself), with a point to aim at
function atDistance(p, m, d){
  let best = null;
  const h = m.l < 8 || m.l === 50 ? .004 : 50;
  if (m.l < 8 || m.l === 50){
    const hit = S.launchAt(p, m.i, m.l, d);
    if (hit) best = hit;
  } else S.sweepPiece(p, m.i, h, (i, x, y, c, l, t, ax, ay) => { if (l === m.l && c === m.c){ best = { i, x, y, c, l, t, ax, ay }; return true; } return false; });
  if (!best) return null;
  return Object.assign(best, aimFor(p, best));
}
// A point that makes the engine do exactly launch m. Aiming straight along the line works unless a piece it could take lies
// under that point; then the point moves off to the side (only how far along the line it is counts).
function aimFor(p, m){
  const good = (x, y) => { const q = launchOf(p, m.i, x, y); return q && q.l === m.l && q.c === m.c && Math.hypot(q.x - m.x, q.y - m.y) < .02; };
  const ax = r3(m.ax), ay = r3(m.ay);
  if (m.l >= 8 && m.l !== 50 || good(ax, ay)) return { ax, ay };
  const L = Math.hypot(m.ax - p.x[m.i], m.ay - p.y[m.i]) || 1, ux = (m.ax - p.x[m.i]) / L, uy = (m.ay - p.y[m.i]) / L;
  for (const s of [.62, -.62, .8, -.8, 1, -1]){ const x = r3(m.ax - uy * s), y = r3(m.ay + ux * s); if (good(x, y)) return { ax: x, ay: y }; }
  return { ax, ay };
}

// ---------- judging ----------
const resolveMove = (g, m) => m.at === undefined ? m : { i: m.i, x: g.pieces[m.at].x, y: g.pieces[m.at].y };

// says what Black's reply did, in a sentence. right: White's launch was the right one, so nothing got away
function tell(before, g, reply, mine, right){
  const q = g.pieces[reply.i], name = NAMES[before[reply.i].type], took = before.findIndex((b, k) => b.alive && !g.pieces[k].alive);
  if (took === mine) return `Black’s ${name} takes the ${NAMES[before[took].type]} you just launched.`;
  if (took >= 0) return `Black’s ${name} takes your ${NAMES[before[took].type]}.`;
  if (q.type === 'k') return right ? 'Black’s king steps aside.' : 'Black’s king steps out of the net.';
  if (before[reply.i].type === 'p' && q.type === 'q') return 'Black’s pawn becomes a queen.';
  return before.check ? `Black’s ${name} drops into the line of check.` : right ? `Black’s ${name} moves.` : `Black’s ${name} moves, and the net has a hole.`;
}

// Plays the player's launches so far. proof: this puzzle's entry in puzzle-proof.js.
// Returns {status: solved | continue | failed | illegal, reason, error, steps, close}. steps lists every move played, both sides'.
function judge(pz, moves, proof){
  const need = pz.moves || 1, hold = pz.goal.type === 'hold', g = P.setupPuzzleGame(E, pz), steps = [];
  const out = (status, reason, extra) => Object.assign({ status, reason, steps, error: null, game: g }, extra || {});
  if (!Array.isArray(moves) || !moves.length || moves.length > need) return out('illegal', '', { error: `Send 1 to ${need} launches.` });
  const black = (m, mine, right) => { // plays Black's move; false if the engine refuses it
    if (!m) return null;
    const before = g.pieces.map(q => ({ type: q.type, alive: q.alive })); before.check = !!g.st.check.b;
    const mv = P.cleanMove(m);
    if (!mv || !P.play(E, g, 'b', mv).ok) return null;
    steps.push({ side: 'b', move: mv }); P.runToRest(E, g);
    return tell(before, g, mv, mine, right);
  };
  for (let k = 0; k < moves.length; k++){
    const mv = P.cleanMove(moves[k]), left = need - k - 1, p = S.fromGame(g), q = mv && g.pieces[mv.i];
    const a = q && q.alive && q.side === 'w' && mv.k === 'l' ? g.aimAt(q, mv.x, mv.y) : null, m = a && a.valid ? classify(p, g, mv.i, a) : null;
    const r = P.play(E, g, 'w', mv);
    if (!r.ok) return out(k === moves.length - 1 ? 'illegal' : 'failed', r.error, { error: r.error });
    steps.push({ side: 'w', move: mv }); P.runToRest(E, g);
    if (g.st.over === 'w') return hold || /Checkmate/.test(g.st.reason) ? out('solved', 'Checkmate.') : out('solved', 'The king falls.');
    if (g.st.over) return out('failed', g.st.reason);
    const o = S.fromGame(g), check = !!g.st.check.b;
    if (hold){
      const right = proof && m && within(m, proof.key);
      let by = null; if (!right) S.mates(o, 1, .0173, (i, x, y, c, l, t, ax, ay) => { by = { i, x, y, c, l, t, ax, ay }; return true; });
      if (right || !by && !proof) return out('solved', 'Black has no mate left.');
      if (!by) return out('failed', 'That leaves Black a mate.', { launch: m }); // proven, though this quick look did not find it
      Object.assign(by, aimFor(o, by));
      black({ i: by.i, x: by.ax, y: by.ay }, mv.i);
      return out('failed', `Black’s ${NAMES[S.NAME[o.t[by.i]]]} mates you at once.`, { launch: m });
    }
    // is this launch the right one?
    const right = left > 0 && m && (k === 0 && proof ? within(m, proof.key) : !S.refute(o, 1, left, left > 1 ? .19 : .0973));
    if (right){
      const want = (pz.replies || [])[k];
      let said = want && black(resolveMove(g, want), mv.i, true);
      if (!said){ // the written reply is not possible from here: the first legal one will do
        for (const b of S.replies(o, 1, .2)) if (!b.pass && (said = black(Object.assign({ i: b.i }, (({ ax, ay }) => ({ x: ax, y: ay }))(aimFor(o, b))), mv.i, true))) break;
      }
      if (g.st.over) return out(g.st.over === 'w' ? 'solved' : 'failed', g.st.reason);
      if (k === moves.length - 1) return out('continue', said || 'Black passes.', { check });
      continue;
    }
    // wrong: show why
    let said = null;
    if (k === 0 && proof && m){
      let best = null, bd = Infinity;
      for (const c of proof.cells) if (c[0] === m.i && c[1] === m.l && c[2] === m.c){ const d = m.d < c[3] ? c[3] - m.d : m.d > c[4] ? m.d - c[4] : 0; if (d < bd){ bd = d; best = c; } }
      if (best && best[5]) said = black({ i: best[5][0], x: best[5][1], y: best[5][2] }, mv.i);
    }
    if (!said){
      const first = left > 0 ? S.refute(o, 1, left, left > 1 ? .19 : .0973) : null, rs = S.replies(o, 1, .2, .02), king = o.k[1];
      const worth = b => b.c === mv.i ? 0 : b.i === king ? 1 : b.c >= 0 ? 2 : 3;
      rs.sort((a, b) => worth(a) - worth(b)); if (first) rs.unshift(first);
      for (const by of rs) if (!by.pass){ const w = aimFor(o, by); if ((said = black({ i: by.i, x: w.ax, y: w.ay }, mv.i))) break; }
    }
    const lead = left === 0 ? (check ? 'Check, but not mate. ' : 'That is not even check. ') : '';
    const close = k === 0 && proof && m && m.i === proof.key.i && m.l === proof.key.l && proof.key.range ? (m.d < proof.key.range[0] ? 'short' : 'long') : null;
    return out('failed', lead + (said || 'Black has time to breathe.'), { close, launch: m });
  }
  return out('continue', '');
}

// plays a catalog line ({i, at} or {i, x, y} per launch)
function playLine(pz, line, proof){
  const done = []; let r = null;
  for (let k = 0; k < line.length; k++){
    const g = k ? r.game : P.setupPuzzleGame(E, pz);
    if (k && r.status !== 'continue') return r;
    done.push(P.cleanMove(resolveMove(g, line[k])));
    r = judge(pz, done.slice(), proof);
  }
  return r;
}

module.exports = { judge, playLine, hashOf, launchOf, within, atDistance, aimFor, resolveMove, classify };
