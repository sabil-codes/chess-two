// The puzzle catalog against the real engine and its own proof. The full proof is tools/puzzle-prove.js (about half a
// minute); here every puzzle is searched again a little more coarsely, so an edited position, a changed rule or a
// stale proof cannot slip through.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const S = require('../server/puzzle-solver.js');
const J = require('../server/puzzle-judge.js');
const C = require('../server/puzzle-catalog.js');
const PROOF = require('../server/puzzle-proof.js');
const { ideasOf } = require('../tools/puzzle-lib.js');

test('catalog: unique ids and titles, all four tiers, sane fields, a current proof for each', () => {
  const ids = new Set(), titles = new Set(), themes = new Set();
  for (const pz of C.PUZZLES){
    assert.ok(!ids.has(pz.id) && !titles.has(pz.title), 'duplicate ' + pz.id); ids.add(pz.id); titles.add(pz.title); themes.add(pz.theme);
    assert.ok([1, 2, 3, 4].includes(pz.tier), pz.id);
    assert.equal(pz.points, C.TIER_POINTS[pz.tier]);
    assert.ok(pz.title && pz.prompt && pz.why && pz.theme && pz.hints.length === 2, pz.id);
    assert.ok(['mate', 'hold'].includes(pz.goal.type) && (pz.goal.type === 'mate' || pz.moves === 1), pz.id);
    assert.equal(pz.solution.length, pz.moves, pz.id); assert.equal(pz.replies.length, pz.moves - 1, pz.id);
    assert.ok(pz.wrong.length && pz.wrong.every(w => w.title && w.note && w.line.length), pz.id);
    assert.ok(C.proofOf(pz), `${pz.id} has no current proof: run node tools/puzzle-prove.js ${pz.id}`);
  }
  assert.deepEqual(Object.keys(PROOF).sort(), [...ids].sort(), 'proofs match the catalog');
  for (const t of [1, 2, 3, 4]) assert.ok(C.PUZZLES.filter(p => p.tier === t).length >= 8, 'tier ' + t);
});

const mid = r => (r[0] + r[1]) / 2;
for (const pz of C.PUZZLES){
  test(`${pz.id}: one answer, tempting tries fail`, () => {
    const g = P.setupPuzzleGame(E, pz), p = S.fromList(pz.pieces), key = C.proofOf(pz).key, n = pz.moves;
    assert.equal(P.overlapError(g), null);
    assert.ok(!g.st.check.b, 'Black never starts in check');
    if (g.st.check.w) assert.match(pz.prompt, /in check/, 'a puzzle that starts with White in check says so');
    const sol = C.playLine(pz, pz.solution);
    assert.equal(sol.status, 'solved', sol.reason);

    // the whole range works, right up to its edges, and just outside it nothing does
    if (key.range){
      const first = d => { const m = J.atDistance(p, key, d); return m && { i: m.i, x: m.ax, y: m.ay }; };
      assert.ok(key.range[1] - key.range[0] >= .12, 'wide enough to aim at');
      for (const d of [key.range[0] + .004, mid(key.range), key.range[1] - .004]){
        const r = C.judge(pz, [first(d)]);
        assert.equal(r.status, n > 1 ? 'continue' : 'solved', 'at ' + d);
        if (n === 2){ // where the last launch has to stop depends a little on the first: find it again from here
          const q = S.fromGame(r.game); let win = null;
          S.mates(q, 0, .0487, (i, x, y, c, l, t, ax, ay) => { const m = { i, x, y, c, l, t, ax, ay }; win = C.judge(pz, [first(d), Object.assign({ i }, (w => ({ x: w.ax, y: w.ay }))(J.aimFor(q, m)))]); return win.status === 'solved'; });
          assert.equal(win && win.status, 'solved', 'finishes from ' + d);
        }
      }
      for (const d of [key.range[0] - .02, key.range[1] + .02]){ const m = first(d); if (m && Math.abs(J.launchOf(p, m.i, m.x, m.y).d - d) < .01) assert.notEqual(C.judge(pz, [m]).status, n > 1 ? 'continue' : 'solved', 'just outside, at ' + d); }
    }

    // searched again: one idea, the same one
    const keys = [], add = (i, x, y, c, l, t, ax, ay) => { keys.push({ i, x, y, c, l, t, ax, ay }); return false; }, h = .0973;
    if (pz.goal.type === 'hold') S.sweep(p, 0, h, (i, x, y, c, l, t) => S.exposesKing(p, i, x, y, c) || S.canMateNow(S.make(p, i, x, y, c, new S.Pos()), 1, .05) ? false : add(i, x, y, c, l, t));
    else if (n === 1) S.mates(p, 0, h, add);
    else if (n === 2){ assert.ok(!S.canMateNow(p, 0, h), 'no quicker mate'); S.forcing(p, 0, 2, h, 0, m => add(m.i, m.x, m.y, m.c, m.l, m.t)); }
    if (n < 3){
      assert.equal(ideasOf(keys, h).length, 1, 'answers: ' + JSON.stringify(ideasOf(keys, h).map(q => q[0])));
      assert.deepEqual([keys[0].i, keys[0].l, keys[0].c], [key.i, key.l, key.c]);
    }

    for (const w of pz.wrong){
      const r = C.playLine(pz, w.line);
      assert.equal(r.status, 'failed', w.title); assert.equal(r.steps.length, 2, `${w.title}: Black shows why`);
    }
  });
}

test('every wrong first launch in the proof has a reply that Black can really play', () => {
  for (const pz of C.PUZZLES.filter(p => p.goal.type === 'mate' && p.moves > 1)){
    const p = S.fromList(pz.pieces), cells = C.proofOf(pz).cells; let k = 0;
    for (const c of cells){
      if (!c[5] || k++ % 7) continue; // one in seven: enough to notice, quick enough to run
      const m = J.atDistance(p, { i: c[0], l: c[1], c: c[2] }, (c[3] + c[4]) / 2); if (!m) continue;
      const r = C.judge(pz, [{ i: m.i, x: m.ax, y: m.ay }]);
      assert.equal(r.status, 'failed', `${pz.id} ${JSON.stringify(c)}`); assert.equal(r.steps.length, 2, `${pz.id} ${JSON.stringify(c)}`);
    }
  }
});

test('judge: nonsense is refused, and a launch that never lands is not a try', () => {
  const pz = C.PUZZLES[0];
  assert.equal(C.judge(pz, []).status, 'illegal');
  assert.equal(C.judge(pz, [{ i: 0, x: 1, y: 1 }]).status, 'illegal', 'a black piece');
  assert.equal(C.judge(pz, [{ i: 99, x: 1, y: 1 }]).status, 'illegal');
  assert.equal(C.judge(pz, [pz.solution[0], pz.solution[0]]).status, 'illegal', 'too many launches');
});
