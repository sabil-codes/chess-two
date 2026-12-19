// Continuous puzzles tests: verifies every puzzle at default radius 0.45.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const P = require('./puzzles.js');

test('PUZZLES contains 10 handcrafted puzzles all configured at radius 0.45', () => {
  assert.equal(P.PUZZLES.length, 10);
  const ids = new Set();
  for (const pz of P.PUZZLES){
    assert.ok(!ids.has(pz.id), `duplicate puzzle id ${pz.id}`);
    ids.add(pz.id);
    assert.equal(pz.params.radius, 0.45, `${pz.id} must use radius 0.45`);
    assert.equal(E.DEFAULTS.radius, 0.45, 'E.DEFAULTS.radius must be 0.45');
    assert.ok(pz.points > 0, `${pz.id} awards positive points`);
    assert.ok(pz.solution && Number.isInteger(pz.solution.i), `${pz.id} defines solution`);
    assert.ok(Array.isArray(pz.decoys) && pz.decoys.length >= 1, `${pz.id} defines decoys`);
  }
});

test('every puzzle sets up cleanly with zero overlaps and solves ONLY on valid winning lines', () => {
  for (const pz of P.PUZZLES){
    const g = P.setupPuzzleGame(E, pz);
    const overlap = P.findInitialOverlap(g);
    assert.equal(overlap, null, `${pz.id}: initial board overlap -> ${overlap}`);

    const sol = P.evaluatePuzzleLaunch(E, pz, pz.solution);
    assert.equal(sol.launchError, null, `${pz.id}: reference solution must be legal, got: ${sol.launchError}`);
    assert.equal(sol.solved, true, `${pz.id}: reference solution failed (${sol.reason})`);

    for (const [idx, decoy] of pz.decoys.entries()){
      const bad = P.evaluatePuzzleLaunch(E, pz, decoy);
      assert.equal(bad.solved, false, `${pz.id} decoy #${idx} unexpectedly solved the puzzle`);
    }
  }
});

test('evaluatePuzzleLaunch handles malformed payloads and non-owned pieces cleanly', () => {
  const pz = P.getPuzzle('grazing-corridor');
  assert.ok(pz);
  const badPayload = P.evaluatePuzzleLaunch(E, pz, { k: 'l', i: 99, x: 3, y: 3 });
  assert.equal(badPayload.solved, false);
  assert.ok(badPayload.launchError);
  const wrongSide = P.evaluatePuzzleLaunch(E, pz, { k: 'l', i: 3, x: 3.5, y: 2.0 });
  assert.equal(wrongSide.solved, false);
  assert.ok(wrongSide.launchError);
});
