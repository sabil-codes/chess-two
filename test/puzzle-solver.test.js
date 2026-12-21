// The puzzle solver (server/puzzle-solver.js) is a second, faster copy of the default rules. It is only worth something
// if it agrees with the real engine, so this plays both side by side on random positions: attacks, the result of
// every kind of launch, legality, where pieces end up after the physics, check, and checkmate.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const S = require('../server/puzzle-solver.js');
const ROUNDS = +(process.env.SOLVER_ROUNDS || 60);

// heavy: a cornered black king and big white pieces, so checkmates come up often
function randomList(rng, heavy){
  const list = [], put = (t, s) => {
    for (let k = 0; k < 60; k++){
      let x = Math.floor(rng() * 8) + .5, y = Math.floor(rng() * 8) + .5;
      if (rng() < .6){ x += (rng() - .5) * .9; y += (rng() - .5) * .9; }
      x = Math.round(Math.min(7.55, Math.max(.45, x)) * 1000) / 1000; y = Math.round(Math.min(7.55, Math.max(.45, y)) * 1000) / 1000;
      if (t === 'p' && (y < 1 || y > 7)) continue;
      if (list.every(q => Math.hypot(q[2] - x, q[3] - y) >= .905)){ list.push([t, s, x, y]); return; }
    }
  };
  put('k', 'w');
  if (heavy){ do { list.length = 1; put('k', 'b'); } while (list[1][3] > 1.1); for (let n = 3; n--;) put('qrnq'[Math.floor(rng() * 4)], 'w'); for (let n = 1 + Math.floor(rng() * 4); n--;) put('ppnbr'[Math.floor(rng() * 5)], 'b'); return list; }
  put('k', 'b');
  for (const s of ['w', 'b']) for (let n = 2 + Math.floor(rng() * 5); n--;) put('ppnbrq'[Math.floor(rng() * 6)], s);
  return list;
}

test('the solver was written for the current default rules', () => S.checkRules(E.DEFAULTS));

test('attacks, launches, landings, checks and mates match the engine', () => {
  const rng = E.mulberry32(+(process.env.SOLVER_SEED || 20261221));
  let launches = 0, played = 0, mates = 0, early = 0, positions = 0;
  for (let r = 0; r < ROUNDS; r++){
    const list = randomList(rng, r % 2), pz = { pieces: list };
    const g = P.setupPuzzleGame(E, pz), p = S.fromList(list);
    positions++;
    const where = () => JSON.stringify(list);
    // who attacks what
    for (let a = 0; a < g.pieces.length; a++) for (let b = 0; b < g.pieces.length; b++){
      if (a === b || g.pieces[a].side === g.pieces[b].side) continue;
      const q = g.pieces[b], king = q.type === 'k';
      assert.equal(S.reaches(p, a, q.x, q.y, -1, king), g.reaches(g.pieces[a], q.x, q.y, null, .45, king), `reaches ${a}->${b} ${where()}`);
    }
    // every launch the solver lists lands where the engine's aim says, and is legal exactly when the engine allows it
    for (const side of [0, 1]){
      g.st.turn = side ? 'b' : 'w';
      S.sweep(p, side, .23, (i, x, y, c, l, t, ax, ay) => {
        const q = g.pieces[i], act = l >= 8 && l < 100 || l >= 100 ? g.aimAt(q, ax, ay) : g.resolveLine(q, l === 50 ? 'push' : 'line', l === 50 ? [0, side ? 1 : -1] : S.LANES[S.CODE[q.type]][l], t, undefined, l === 50 ? (q.moved ? 1.05 : 2.05) : 12);
        launches++;
        const msg = `${q.type}${i} line ${l} t ${t} (${ax}, ${ay}) ${where()}`;
        assert.ok(act && act.valid, 'valid ' + msg);
        assert.ok(Math.hypot(act.ex - x, act.ey - y) < 1e-6, `lands ${act.ex},${act.ey} not ${x},${y} ${msg}`);
        assert.equal(act.caps.length ? g.pieces.indexOf(act.caps[0]) : -1, c, 'takes ' + msg);
        assert.equal(!g.launchError(q, act), !S.exposesKing(p, i, x, y, c), 'legal ' + msg);
        return false;
      });
      // and the other way: whatever a pointer anywhere on the board does, the solver's list has it
      const all = S.launches(p, side, .0173); // not a multiple of the engine's own .01 stepping, which would keep missing the same thin gaps
      for (let k = 0; k < 400; k++){
        const i = Math.floor(rng() * g.pieces.length), q = g.pieces[i];
        if (q.side !== g.st.turn) continue;
        const act = g.aimAt(q, rng() * 8, rng() * 8);
        if (!act || g.launchError(q, act)) continue;
        const c = act.caps.length ? g.pieces.indexOf(act.caps[0]) : -1;
        assert.ok(all.some(m => m.i === i && m.c === c && Math.hypot(m.x - act.ex, m.y - act.ey) < .035), `missing launch ${q.type}${i} -> ${act.ex},${act.ey} takes ${c} ${where()}`);
      }
    }
    // play some launches for real: same landing spots, same check, same mate
    g.st.turn = 'w';
    if (S.inCheck(p, 1)) continue;
    const L = S.launches(p, 0, .2937), win = []; S.mates(p, 0, .2937,  (i, x, y, c, l, t, ax, ay) => { win.push({ i, x, y, c, l, t, ax, ay }); return win.length > 3; });
    for (let n = 0; n < 12 && L.length; n++){
      const m = win.length ? win.pop() : L.splice(Math.floor(rng() * L.length), 1)[0], c = P.cloneGame(E, g);
      c.st.turn = 'w'; c.st.phase = 'aim';
      const a = c.aimAt(c.pieces[m.i], m.ax, m.ay);
      if (!a || Math.hypot(a.ex - m.x, a.ey - m.y) > 1e-6) continue; // the aim point lies on a piece: covered above
      c.launch(c.pieces[m.i], a); P.runToRest(E, c); played++;
      const o = S.make(p, m.i, m.x, m.y, m.c, new S.Pos());
      if (c.st.over && !/Checkmate/.test(c.st.reason)) continue;
      c.pieces.forEach((q, i) => {
        assert.equal(q.alive, !!o.a[i], `alive ${i} after ${JSON.stringify(m)} ${where()}`);
        if (q.alive) assert.ok(Math.hypot(q.x - o.x[i], q.y - o.y[i]) < .03, `piece ${i} at ${q.x},${q.y} not ${o.x[i]},${o.y[i]} after ${JSON.stringify(m)} ${where()}`);
      });
      // judged from where the pieces really came to rest: a thousandth of a square can decide a line's very edge
      const mate = /Checkmate/.test(c.st.reason);
      o.copy(S.fromGame(c));
      if (S.isMate(o, 1)){ mates++; assert.ok(mate, `the engine should call mate after ${JSON.stringify(m)} ${where()}`); }
      else if (mate){
        // The engine looks for a saving launch in steps of a quarter square and never tries aiming past one piece at
        // another, so once in a while it calls mate too early. The solver must then show a launch the engine itself allows.
        let ok = false;
        const d = P.cloneGame(E, c); d.st.over = null; d.st.turn = 'b'; d.st.phase = 'aim';
        S.savesKing(S.fromGame(d), 1, .05, (i, x, y, cc, l, t, ax, ay) => { const act = d.aimAt(d.pieces[i], ax, ay); return ok = !!act && !d.launchError(d.pieces[i], act); });
        assert.ok(ok, `the solver missed a mate after ${JSON.stringify(m)} ${where()}`); early++;
      }
    }
  }
  assert.ok(launches > ROUNDS * 50 && played > ROUNDS * 3);
  if (process.env.SOLVER_ROUNDS) console.log({ positions, launches, played, mates, early });
});
