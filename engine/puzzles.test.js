// The puzzle runtime (engine/puzzles.js): position setup, move cleaning, the defender, and line judging.
// The catalog itself is tested on the server side (test/puzzle-catalog.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const P = require('./puzzles.js');

const mateIn1 = { turn: 'w', moves: 1, goal: { type: 'mate' }, pieces: [
  ['k', 'w', 4.5, 7.5], ['r', 'w', 0.5, 1.6], ['r', 'w', 1.5, 2.6],
  ['k', 'b', 6.5, 0.5], ['p', 'b', 5.5, 1.5], ['p', 'b', 6.5, 1.5], ['p', 'b', 7.5, 1.5] ] };

test('setup places exactly the listed pieces and gives White the move', () => {
  const g = P.setupPuzzleGame(E, mateIn1);
  assert.equal(g.pieces.length, 7);
  assert.equal(g.st.turn, 'w'); assert.equal(g.st.phase, 'aim');
  assert.equal(P.overlapError(g), null);
  assert.ok(!g.st.check.w && !g.st.check.b);
  const bad = Object.assign({}, mateIn1, { pieces: mateIn1.pieces.concat([['n', 'b', 6.6, 0.6]]) });
  assert.match(P.overlapError(P.setupPuzzleGame(E, bad)), /overlap/);
});

test('cleanMove and play refuse junk and the wrong side', () => {
  assert.equal(P.cleanMove({ i: 'a', x: 1, y: 1 }), null);
  assert.equal(P.cleanMove({ i: 1, x: NaN, y: 1 }), null);
  assert.equal(P.cleanMove({ i: 1, x: 99, y: 1 }), null);
  assert.deepEqual(P.cleanMove({ i: 1, x: 1.23456, y: 2 }), { k: 'l', i: 1, x: 1.235, y: 2 });
  const g = P.setupPuzzleGame(E, mateIn1);
  assert.equal(P.play(E, g, 'w', { i: 3, x: 6.5, y: 3 }).ok, false, 'a black piece');
  assert.equal(P.play(E, g, 'w', { i: 42, x: 1, y: 1 }).ok, false);
});

test('evaluateLine: a back-rank mate solves, a quiet move fails, too many moves are illegal', () => {
  const r = P.evaluateLine(E, mateIn1, [{ i: 1, x: 0.5, y: 0.5 }]);
  assert.equal(r.status, 'solved', r.reason);
  assert.match(r.reason, /Checkmate/);
  assert.equal(P.evaluateLine(E, mateIn1, [{ i: 0, x: 4.5, y: 6.5 }]).status, 'failed');
  assert.equal(P.evaluateLine(E, mateIn1, [{ i: 1, x: 0.5, y: 0.5 }, { i: 1, x: 0.5, y: 0.5 }]).status, 'illegal');
  assert.equal(P.evaluateLine(E, mateIn1, []).status, 'illegal');
});

test('the defender takes a free piece and is deterministic', () => {
  const pz = { turn: 'w', moves: 1, goal: { type: 'material', min: 3 }, pieces: [
    ['k', 'w', 0.5, 7.5], ['n', 'w', 3.5, 4.5], ['k', 'b', 7.5, 0.5], ['r', 'b', 3.5, 0.5] ] };
  const g = P.setupPuzzleGame(E, pz);
  assert.ok(P.play(E, g, 'w', { i: 0, x: 0.5, y: 6.5 }).ok); P.runToRest(E, g);
  const a = P.defenderReply(E, g, 'b'), b = P.defenderReply(E, g, 'b');
  assert.deepEqual(a, b);
  P.play(E, g, 'b', a); P.runToRest(E, g);
  assert.equal(g.pieces[1].alive, false, 'the rook took the knight');
});
