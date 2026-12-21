// The regular chess computer (engine/chess-ai.js): legal moves, simple tactics, and a ladder that goes the right way.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./chess.js'), AI = require('./chess-ai.js');
const { match, rngFrom } = require('../tools/chess-ladder.js');

test('finds mates and wins loose pieces', () => {
  const best = (fen, o) => AI.think(fen, [], Object.assign({ nodes: 60000, book: false }, o));
  assert.equal(best('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1').move, 'a1a8');
  const m3 = best('r5rk/5p1p/5R2/4B3/8/8/7P/7K w - - 0 1');
  assert.deepEqual([m3.move, m3.mate], ['f6a6', 3]);
  assert.equal(best('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1').move, 'c3d5');
  assert.equal(best('7k/8/8/8/8/8/5r2/6K1 w - - 0 1').move, 'g1f2');
  assert.equal(best('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').move, null, 'no move in a finished game');
});

test('avoids a repetition when it is winning', () => {
  const g = C.create('6k1/8/8/8/8/8/1Q6/K7 w - - 0 1');
  const rng = rngFrom(5);
  for (let i = 0; i < 60 && !g.status().over; i++){
    const r = AI.think('6k1/8/8/8/8/8/1Q6/K7 w - - 0 1', g.list.map(m => m.uci), { nodes: g.turn === 'w' ? 40000 : 3000, book: false, rng });
    assert.ok(g.move(r.move));
  }
  assert.equal(g.status().code, 'checkmate', 'queen and king mate a lone king');
});

test('every level and rating plays legal moves; the opening lines are legal', () => {
  AI.buildBook();
  const rng = rngFrom(1);
  for (const o of [...AI.LEVELS.slice(0, 7).map(l => ({ level: l.id })), AI.forRating(700), AI.forRating(1230), AI.forRating(2300)]){
    const g = C.create();
    for (let i = 0; i < 24 && !g.status().over; i++) assert.ok(g.move(AI.think(null, g.list.map(m => m.uci), Object.assign({ rng }, o)).move));
  }
  for (const l of AI.LEVELS) assert.ok(l.name && l.about.length > 20);
  assert.throws(() => AI.think(null, ['e2e5'], {}), /not a legal move/);
});

test('stronger levels beat weaker ones', () => {
  assert.ok(match(AI.level(3), AI.level(1), 3, 3).score > 0.8);
  assert.ok(match(AI.level(6), AI.level(3), 4, 4).score > 0.8);
});
