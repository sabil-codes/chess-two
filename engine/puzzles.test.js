// The puzzle runtime (engine/puzzles.js): position setup, move cleaning, playing, and the mating net the page draws.
// The catalog and the judging are tested on the server side (test/puzzle-catalog.test.js).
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

test('goal texts', () => {
  assert.equal(P.goalText({ type: 'mate' }, 1), 'Checkmate in one');
  assert.equal(P.goalText({ type: 'mate' }, 3), 'Checkmate in 3');
  assert.equal(P.goalText({ type: 'hold' }, 1), 'Stop the mate');
});

test('netAround: after a mate, every step the king has is covered or blocked', () => {
  const g = P.setupPuzzleGame(E, mateIn1);
  assert.ok(P.netAround(g, 'b').some(s => !s.full && !s.by.length), 'before the mate there is a way out');
  assert.ok(P.play(E, g, 'w', { i: 1, x: 0.5, y: 0.5 }).ok); P.runToRest(E, g);
  assert.match(g.st.reason, /Checkmate/);
  const net = P.netAround(g, 'b');
  assert.equal(net.filter(s => s.here).length, 1);
  assert.ok(net.length >= 6 && net.every(s => s.full || s.by.length), JSON.stringify(net));
  assert.ok(net.filter(s => s.full).length >= 3, 'its own pawns are in the way');
});

test('a clone is independent and keeps piece numbers', () => {
  const g = P.setupPuzzleGame(E, mateIn1), c = P.cloneGame(E, g);
  P.play(E, c, 'w', { i: 0, x: 4.5, y: 6.5 }); P.runToRest(E, c);
  assert.equal(g.pieces[0].y, 7.5); assert.ok(c.pieces[0].y < 7); assert.equal(c.st.turn, 'b'); assert.equal(g.st.turn, 'w');
});
