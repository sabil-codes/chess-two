// The words on the board (site/calls.js): check, checkmate and the rest sit in the half of the player they are about, the
// right way up, and say who is in check or who won. First the words and places alone, then the real game page.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../site/calls.js');

const ME_W = { me: 'w', names: { w: 'alice', b: 'bobby' } }, ME_B = { me: 'b', names: { w: 'alice', b: 'bobby' } }, NOBODY = { me: null, names: { w: 'White', b: 'Black' } };

test('the words say who is in check and who won, for either side and for someone who is neither', () => {
  assert.equal(L.check('w', ME_W).sub, 'Your king is in check'); assert.equal(L.check('w', ME_B).sub, 'alice\u2019s king is in check');
  assert.equal(L.check('b', NOBODY).sub, 'Black\u2019s king is in check'); assert.equal(L.check('b', { me: 'w', names: { b: 'Magnus' } }).sub, 'Magnus\u2019 king is in check');
  const mate = 'Checkmate: Black has no launch that saves the king.';
  assert.deepEqual(L.end('w', mate, ME_W), { kind: 'end', side: 'b', text: 'Checkmate', sub: 'You win' });
  assert.deepEqual(L.end('w', mate, ME_B), { kind: 'end', side: 'b', text: 'Checkmate', sub: 'alice wins' });
  assert.deepEqual(L.end('b', 'White ran out of time.', NOBODY), { kind: 'end', side: 'w', text: 'Out of time', sub: 'Black wins' });
  assert.equal(L.end('w', 'Black resigned.', ME_W).text, 'Resigned'); assert.equal(L.end('b', 'The king has been captured.', ME_W).text, 'King taken');
  assert.equal(L.end('b', 'White left the game.', ME_W).text, 'Left the game'); assert.equal(L.end('b', 'White didn\u2019t make a first move in time.', ME_W).text, 'No first move');
  assert.deepEqual(L.end('draw', 'Neither side has a legal launch.', ME_W), { kind: 'end', side: null, text: 'Draw', sub: '' });
  assert.equal(L.streak('w', 1, ME_W), null, 'a single capture needs no words'); assert.equal(L.streak('b', 3, ME_W).sub, 'bobby took 3 in a row'); assert.equal(L.streak('w', 9, ME_W).text, 'Rampage');
  assert.equal(L.promote('b', ME_W).side, 'b', 'a promotion is about the player whose pawn it was, though it happens at the other end');
  assert.match(L.race('b', 3.21, ME_B).sub, /Save your king {2}3\.2 s/); assert.match(L.race('b', 3.21, ME_W).sub, /bobby must escape/);
});

test('a call is in the half of the player it is about, and clear of their king', () => {
  for (const bottom of ['w', 'b']) for (const side of ['w', 'b']) for (let x = 0; x <= 8; x += .5) for (let y = 0; y <= 8; y += .5){
    const r = L.row(side, bottom, [{ x, y }]);
    assert.ok(side === bottom ? r > 4.5 : r < 3.5, `${side} with ${bottom} at the bottom: row ${r}`);
    if (Math.abs(x - 4) < 3) assert.ok(Math.abs(r - y) >= 1, 'the king at ' + x + ',' + y + ' stays in view');
  }
  assert.equal(L.row(null, 'w', []), 4);
});

test('the short notices go to the edge of the player they are about', () => {
  const at = { king: (x, y) => y > 4 ? 'w' : 'b', passant: 'b', escaped: 'w' }, n = (text, x, y, who, side) => L.notice({ text, x, y, side }, at, who || ME_W);
  assert.equal(n('Check', 4, 7), null, 'the call already says it');
  assert.deepEqual(n('Castled', 6.5, 7.5), { side: 'w', text: 'Castled' }); assert.equal(n('Castled', 6.5, .5).side, 'b');
  assert.deepEqual(n('En passant! Click your pawn', 3, 3), { side: 'b', text: 'bobby can take en passant' }); assert.equal(n('En passant! Click your pawn', 3, 3, ME_B).text, 'En passant! Click your pawn');
  assert.equal(n('Black has no launch and passes', 4, 4).side, 'b'); assert.equal(n('White has no launch and passes', 4, 4).text, 'You have no launch and pass');
  assert.equal(n('Escaped!', 4, 4).side, 'w'); assert.equal(n('Too slow: the king falls', 4, 1).side, 'b');
  assert.equal(n('That piece is resting', 4, 4, ME_B, 'b').side, 'b'); assert.equal(n('Your friend is back', 4, 4).side, null);
});

test('one call a side at a time, and the weightier one stays', () => {
  const b = L.create(); b.add(L.check('w', ME_W)); b.add(L.streak('w', 2, ME_W)); assert.deepEqual(b.list.map(c => c.kind), ['check']);
  b.add(L.streak('b', 2, ME_W)); assert.equal(b.list.length, 2); b.add(L.end('w', 'Black resigned.', ME_W)); assert.deepEqual(b.list.map(c => [c.side, c.text]), [['b', 'Resigned']]);
  b.add(L.check('b', ME_W)); assert.equal(b.list[0].kind, 'end'); b.step(3); assert.equal(b.list.length, 0);
  b.add(L.check('w', ME_W)); b.drop('w', 'promote'); assert.equal(b.list.length, 1); b.drop('w', 'check'); assert.equal(b.list.length, 0);
});
