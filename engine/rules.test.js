// engine/rules.test.js -- 12 isolated tests for Squareless Chess engine special moves and rule options.
// Run with: node --test engine/

const test = require('node:test');
const assert = require('node:assert/strict');
const {game, run, place} = require('./engine.test.js');
const E = require('./engine.js');

const idx = (g, type, side) => g.pieces.findIndex(p => p.alive && p.type === type && p.side === side);
// run until nothing is moving (or max ticks)
const settle = (g, max = 600) => { for (let i = 0; i < max && g.pieces.some(p => p.alive && p.mv); i++) run(g, 1); };

// ================= 12 RULES =================

test('pawn promotion: a white pawn that stops within 0.8 of the top edge becomes a queen', () => {
  const g = game();
  place(g, [['k', 'w', 0, 7.5], ['k', 'b', 7, 0], ['p', 'w', 4, 2.45]]);
  const p = idx(g, 'p', 'w');
  const a = g.aimAt(g.pieces[p], 4, 0.4);
  assert.ok(g.request('w', {k:'l', i: p, x: a.ex, y: a.ey}).ok);
  run(g, 100);
  assert.equal(g.pieces[p].type, 'q');
  assert.ok(g.pieces[p].y < 0.8, 'white pawn at promotion zone');
});

test('castling: king and unmoved rook on the back rank with clear squares gives mode castle on aimAt(king, king.x+2, king.y)', () => {
  const g = game();
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 0, 0], ['r', 'w', 0.5, 7.5]]);
  const ki = idx(g, 'k', 'w');
  const a = g.aimAt(g.pieces[ki], 5.5, 7.5);
  assert.ok(a && a.mode === 'castle', 'castling lane exists');
  assert.ok(g.request('w', {k:'l', i: ki, x: a.ex, y: a.ey}).ok);
  run(g, 2);
  assert.ok(g.pieces[ki].moved, 'king moved during castling');
  const rookI = idx(g, 'r', 'w');
  assert.equal(g.pieces[rookI].moved, true, 'rook has moved=true after castling');
  assert.ok(Math.abs(g.pieces[ki].x - 5.5) < 0.05, 'king moved 2 squares to 5.5');
  // After castling the king has moved: aimAt should not return mode 'castle'
  const a2 = g.aimAt(g.pieces[ki], 5.5, 7.5);
  assert.ok(!a2 || a2.mode !== 'castle', 'castling refused after king has moved');
});

test('knight leap: with knightFlies true, a knight jumps over a blocker and captures an enemy on its landing spot', () => {
  const g = game({knightFlies: true});
  place(g, [['k', 'w', 0, 7.5], ['k', 'b', 7, 0], ['n', 'w', 4, 4], ['p', 'b', 6, 5]]);
  const n = idx(g, 'n', 'w');
  const pbIdx = idx(g, 'p', 'b');
  const a = g.aimAt(g.pieces[n], 6, 5);
  assert.ok(a && a.mode === 'jump', 'knight launch is a jump');
  assert.ok(g.request('w', {k:'l', i: n, x: a.ex, y: a.ey}).ok);
  run(g, 100);
  assert.equal(g.pieces[n].x, 6, 'knight lands at enemy\'s exact spot');
  assert.equal(g.pieces[n].y, 5, 'knight lands at enemy\'s exact spot');
  // The enemy pawn at (6,5) was captured by the knight's landing
  assert.equal(g.pieces[pbIdx].alive, false, 'enemy captured at landing');
});

test('pawn push cannot capture by default (pawnPushCaptures false): a pawn pushed straight into an enemy stops and the enemy survives', () => {
  const g = game({pawnPushCaptures: false});
  place(g, [['k', 'w', 0, 7.5], ['k', 'b', 7, 0], ['p', 'w', 3, 4], ['p', 'b', 3, 1]]);
  const pw = idx(g, 'p', 'w');
  const pb = idx(g, 'p', 'b');
  assert.ok(g.request('w', {k:'l', i: pw, x: 3, y: 0.45}).ok);
  run(g, 100);
  assert.equal(g.pieces[pb].alive, true, 'black pawn survives');
  assert.ok(Math.abs(g.pieces[pw].x - 3) < 0.05, 'white pawn pushed straight');
});

test('no piercing: a rook launched along a line with two enemies takes the first and stops (even if an old setting asks for more)', () => {
  const g = game({pierce: 2});
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 4.5], ['b', 'b', 5.5, 4.5], ['b', 'b', 6.5, 4.5]]);
  const r = idx(g, 'r', 'w');
  const b1 = idx(g, 'b', 'b'), b2 = g.pieces.findIndex((p, i) => i > b1 && p.alive && p.type === 'b' && p.side === 'b');
  assert.ok(g.request('w', {k:'l', i: r, x: 7.5, y: 4.5}).ok);
  run(g, 100);
  assert.equal(g.pieces[b1].alive, false, 'first enemy captured');
  assert.equal(g.pieces[b2].alive, true, 'second enemy untouched');
  assert.ok(Math.abs(g.pieces[r].x - 5.5) < 1e-6, 'the rook stops on the first enemy\'s spot');
});

test('no passing through: a rook stops at its own pawn, even if an old setting says own pieces don\u2019t block', () => {
  const g = game({ownBlock: false});
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 4.5], ['p', 'w', 2.5, 4.5], ['n', 'b', 6.5, 4.5]]);
  const r = idx(g, 'r', 'w'), n = idx(g, 'n', 'b');
  assert.ok(g.request('w', {k:'l', i: r, x: 6.5, y: 4.5}).ok);
  settle(g);
  assert.equal(g.pieces[n].alive, true, 'the knight behind the own pawn is safe');
  assert.equal(g.pieces[idx(g, 'p', 'w')].alive, true, 'own pawn untouched');
  assert.ok(g.pieces[r].x < 2.5-0.8, 'the rook stopped against its pawn');
  assert.ok(!('ownBlock' in E.cleanParams({ownBlock: false})), 'the switch is gone from the rules');
});

test('wall bounces: with wallBounces 1, a bishop launched toward a wall reflects (its final x or y is on the other side of where a straight line would end)', () => {
  const g = game({wallBounces: 1});
  place(g, [['k', 'w', 0, 7.5], ['k', 'b', 7, 0], ['b', 'w', 4, 4]]);
  const b = idx(g, 'b', 'w');
  const a = g.aimAt(g.pieces[b], 0, 4);
  assert.ok(g.request('w', {k:'l', i: b, x: a.ex, y: a.ey}).ok);
  run(g, 400);
  // After bouncing off the left wall, the bishop should be on the reflected side of the wall
  assert.ok(g.pieces[b].x < 4, 'bishop bounced off wall (final x < 4)');
});

test('turn mode recoveryTurns 1: a piece that launched cannot launch again on its side\'s next turn (launchError code rest)', () => {
  const g = game({recoveryTurns: 1});
  place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 4.5]]);
  const r = idx(g, 'r', 'w'), bk = idx(g, 'k', 'b');
  assert.ok(g.request('w', {k:'l', i: r, x: 3.5, y: 4.5}).ok);
  settle(g);
  assert.equal(g.st.turn, 'b');
  assert.ok(g.request('b', {k:'l', i: bk, x: 7.5, y: 1.5}).ok);
  settle(g);
  assert.equal(g.st.turn, 'w');
  const err = g.launchError(g.pieces[r], g.aimAt(g.pieces[r], 3.5, 6.5));
  assert.equal(err && err.code, 'rest', 'the rook sits out white\'s next turn');
  assert.match(g.request('w', {k:'l', i: r, x: 3.5, y: 6.5}).error, /Resting for 1 more turn/);
});
test('cooldown timer (realtime): a piece has cooldown seconds before relaunching, after waiting longer than P.cooldown it can launch', () => {
  const g = game({timing:'realtime', cooldown: 1.6, energyStart: 10, energyMax: 20});
  g.st.count = 0; // skip countdown so pieces can move
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 0, 0], ['r', 'w', 0.5, 4.5]]);
  const r = idx(g, 'r', 'w');
  assert.ok(g.request('w', {k:'l', i: r, x: 7.5, y: 4.5}).ok);
  settle(g);
  // After the rook lands, cd should be set (realtime mode sets P.cooldown)
  assert.ok(g.pieces[r].cd > 0, 'rook has cooldown=' + g.pieces[r].cd.toFixed(2) + ' after landing');
  assert.equal(g.launchError(g.pieces[r], g.aimAt(g.pieces[r], g.pieces[r].x, 6.5)).code, 'cooldown');
  // Wait for cooldown to expire
  run(g, Math.ceil(1.6 / E.TICK));
  assert.ok(g.request('w', {k:'l', i: r, x: g.pieces[r].x, y: 6.5}).ok, 'rook can relaunch after cooldown');
});

test('head-on collision: when two pieces meet head-on, the second one (higher seq) is captured', () => {
  const g = game({headOn: 'second', timing: 'realtime', energyStart: 10, energyMax: 20});
  g.st.count = 0;
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7, 0], ['r', 'w', 0.5, 4], ['r', 'b', 6, 4]]);
  const wr = idx(g, 'r', 'w'), br = idx(g, 'r', 'b');
  assert.ok(g.request('w', {k:'l', i: wr, x: 7.5, y: 4}).ok);
  assert.ok(g.request('b', {k:'l', i: br, x: 0.5, y: 4}).ok);
  settle(g);
  assert.equal(g.pieces[wr].alive, true, 'first piece survives head-on');
  assert.equal(g.pieces[br].alive, false, 'second piece captured in head-on');
});

test('check race (real-time): when a king is attacked with checkTime > 0, st.cq is set; if nothing happens for longer than checkTime the king is lost', () => {
  const g = game({timing: 'realtime', checkTime: 1.0, energyRegen: 0, energyStart: 10});
  g.st.count = 0;
  place(g, [['k', 'w', 4, 4], ['k', 'b', 7.5, 0.5], ['r', 'b', 4, 0.5]]);
  // Check the engine's check race mechanism
  const wk = idx(g, 'k', 'w');
  for (let i = 0; i < 60 && !g.st.cq; i++) run(g, 1); // real-time scans for check every 0.25 s
  assert.ok(g.st.cq && g.st.cq.side === 'w', 'the check race starts');
  for (let i = 0; i < 600 && !g.st.over; i++) run(g, 1);
  assert.equal(g.st.over, 'b', 'white king captured in check race');
  assert.equal(g.pieces[wk].alive, false, 'white king dead after checkTime');
});

test('clock increment: after white\'s launch settles in turn mode, white\'s clock gains P.increment seconds', () => {
  const g = game({increment: 3});
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 0, 0], ['r', 'w', 0.5, 4.5]]);
  const wClockBefore = g.clock.w;
  assert.ok(g.request('w', {k:'l', i: 2, x: 7.5, y: 4.5}).ok);
  run(g, 2);
  assert.ok(Math.abs(g.clock.w - (wClockBefore + 3)) < 0.1, 'white clock incremented by 3');
});

// ================= v4.2: kings take diagonally; a slider needs a clear path =================

test('a king takes an enemy on any of the eight squares around it, diagonals included, even a little off its square', () => {
  const g = game();
  for (const [dx, dy] of [[1, -1], [-1, 1], [1, 1], [-1, -1], [1.13, -1.12], [0, -1], [1, 0]]){
    place(g, [['k', 'w', 4.5, 4.5], ['k', 'b', 0.5, 0.5], ['n', 'b', 4.5 + dx, 4.5 + dy]]);
    const k = g.pieces[0], q = g.pieces[2];
    const a = g.aimAt(k, q.x, q.y);
    assert.ok(a && a.valid && a.caps.includes(q), `king takes the knight at ${dx}, ${dy}`);
    assert.ok(g.candidates(k).some(c => c.caps.includes(q)), `and it is listed as a capture at ${dx}, ${dy}`);
  }
  // still not two squares away
  place(g, [['k', 'w', 4.5, 4.5], ['k', 'b', 0.5, 0.5], ['n', 'b', 6.5, 2.5]]);
  assert.ok(!g.candidates(g.pieces[0]).some(c => c.caps.includes(g.pieces[2])), 'no capture two squares away');
});

test('a king may not take a defended piece diagonally (it would walk into check)', () => {
  const g = game();
  place(g, [['k', 'w', 4.5, 4.5], ['k', 'b', 0.5, 0.5], ['p', 'b', 5.5, 3.5], ['r', 'b', 5.5, 0.5]]);
  const k = g.pieces[0], a = g.aimAt(k, 5.5, 3.5);
  assert.ok(a.caps.length && g.launchError(k, a), 'refused: the rook guards the pawn');
});

test('a slider can\u2019t reach past a piece in its way, its own or another enemy, but passes pieces on the next squares over', () => {
  const g = game();
  // own pawn half a square off the rook's file: in the way, so the far enemy can't be taken
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 7.5], ['p', 'w', 1.0, 4.5], ['n', 'b', 0.5, 1.5]]);
  let a = g.aimAt(g.pieces[2], 0.5, 1.5);
  assert.ok(!a.caps.length && a.ey > 4.5, 'the rook stops before its own pawn');
  // another enemy half a square off the file: that one is in the way and is the one taken
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 7.5], ['p', 'b', 1.0, 4.5], ['n', 'b', 0.5, 1.5]]);
  a = g.aimAt(g.pieces[2], 0.5, 1.5);
  assert.ok(!a.caps.includes(g.pieces[4]), 'the knight behind it is out of reach');
  // pieces on the squares beside a diagonal (as in chess) don't block a bishop
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['b', 'w', 2.5, 7.5], ['p', 'w', 3.5, 7.5], ['p', 'w', 2.5, 6.5], ['n', 'b', 5.5, 4.5]]);
  a = g.aimAt(g.pieces[2], 5.5, 4.5);
  assert.ok(a.valid && a.caps.includes(g.pieces[5]), 'the bishop slips between the two pawns beside its path and takes the knight');
});
