// The puzzle catalog, checked against the real engine: every position is legal, every intended line solves (also
// with a slightly off aim), every listed wrong try fails, and one-move puzzles have few other answers.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const C = require('../server/puzzle-catalog.js');

test('catalog: unique ids, all four tiers, sane fields', () => {
  const ids = new Set();
  for (const pz of C.PUZZLES){
    assert.ok(!ids.has(pz.id), 'duplicate ' + pz.id); ids.add(pz.id);
    assert.ok([1, 2, 3, 4].includes(pz.tier), pz.id);
    assert.equal(pz.points, C.TIER_POINTS[pz.tier]);
    assert.ok(pz.title && pz.prompt && pz.hint, pz.id);
    assert.equal(pz.solution.length, pz.moves, pz.id);
    assert.ok(['mate', 'king', 'material'].includes(pz.goal.type), pz.id);
  }
  for (const t of [1, 2, 3, 4]) assert.ok(C.PUZZLES.filter(p => p.tier === t).length >= 8, 'tier ' + t);
});

for (const pz of C.PUZZLES){
  test(`${pz.id}: legal, solves, tolerates a small aim error, wrong tries fail`, () => {
    const g = P.setupPuzzleGame(E, pz);
    assert.equal(P.overlapError(g), null);
    if (g.st.check.b){ // White must not be able to just take the king
      const k = g.pieces.find(q => q.alive && q.type === 'k' && q.side === 'b');
      const r = P.evaluateLine(E, pz, [{ i: g.pieces.indexOf(g.st.check.b), x: k.x, y: k.y }], C.secretOf(pz));
      assert.notEqual(r.status, 'solved', 'the king can simply be taken');
    }
    const sol = C.playLine(E, pz, pz.solution);
    assert.equal(sol.status, 'solved', sol.reason);
    // nudge each move by 0.05 in four directions: still solved
    for (let k = 0; k < pz.solution.length; k++) for (let a = 0; a < 4; a++){
      const line = pz.solution.map((m, j) => j !== k || m.k === 'e' ? m : Object.assign({}, C.resolveMove(P.setupPuzzleGame(E, pz), m)));
      const r0 = C.playLine(E, pz, line.map((m, j) => j !== k ? m : (m.at === undefined ? Object.assign({}, m, { x: m.x + .05 * Math.cos(a * Math.PI / 2 + .4), y: m.y + .05 * Math.sin(a * Math.PI / 2 + .4) }) : m)));
      assert.equal(r0.status, 'solved', `move ${k + 1} nudged ${a}: ${r0.reason}`);
    }
    for (const w of pz.wrong) assert.notEqual(C.playLine(E, pz, w.line).status, 'solved', 'wrong try solves: ' + w.note);
  });
}

test('one-move puzzles: few of the possible first launches solve', () => {
  for (const pz of C.PUZZLES.filter(p => p.moves === 1)){
    const g = P.setupPuzzleGame(E, pz), seen = new Set();
    let n = 0, ok = 0;
    g.pieces.forEach((p, i) => {
      if (!p.alive || p.side !== 'w') return;
      for (let x = .1; x < 8; x += .3) for (let y = .1; y < 8; y += .3){
        const a = g.aimAt(p, x, y);
        if (!a || g.launchError(p, a)) continue;
        const key = `${i}:${a.ex.toFixed(1)}:${a.ey.toFixed(1)}:${a.caps.map(q => g.pieces.indexOf(q)).join('.')}`;
        if (seen.has(key)) continue;
        seen.add(key); n++;
        if (P.evaluateLine(E, pz, [{ i, x: +x.toFixed(3), y: +y.toFixed(3) }], C.secretOf(pz)).status === 'solved') ok++;
      }
    });
    // kings step one square now, so a position in check can have only a handful of launches: one answer is fine
    assert.ok(ok <= 1 || ok / n < 0.05, `${pz.id}: ${ok}/${n} launches solve`);
  }
});
