// Check and checkmate: standard chess mates must be mates in Squareless Chess, and the game must end at once.
// Run with: node --test engine/
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const C = require('./mate-corpus.js');
// [fen, 1 if chess says checkmate], random positions in check from random chess games (checked with python-chess)
const FIXTURES = require('./mate-fixtures.json');

function game(over = {}){
  const g = E.createGame({params: E.cleanParams(Object.assign({timing: 'turns'}, over)), seed: 1});
  g.setup(); g.st.running = true; g.st.count = 0;
  return g;
}
const run = (g, s) => { for (let i = 0; i < Math.round(s/E.TICK); i++) g.update(E.TICK); };
function place(g, list){ g.pieces.length = 0; for (const [t, s, x, y] of list){ g.add(t, s, x, y); g.pieces[g.pieces.length-1].moved = true; } }

for (const m of C.MATES){
  test(`${m.name} is checkmate, and the game ends at once`, () => {
    const g = game();
    const side = C.load(g, m.fen);
    assert.ok(g.kingThreat(side), 'the king is in check');
    assert.equal(g.canMove(side), false, 'no launch saves the king');
    g.beginTurn(side, false);
    assert.equal(g.st.over, E.other(side));
    assert.match(g.st.reason, /^Checkmate/);
  });
}

test('every mate in the corpus is also mate in real time, ending straight away (no countdown)', () => {
  for (const m of C.MATES){
    const g = game({timing: 'realtime', checkTime: 5});
    const side = C.load(g, m.fen);
    g.st.chkT = 0; run(g, .3);
    assert.equal(g.st.over, E.other(side), m.name);
    assert.match(g.st.reason, /^Checkmate/, m.name);
    assert.ok(g.st.elapsed < 1, m.name+': ended before any countdown could run');
  }
});

test('Squareless Chess agrees with chess on 400 random positions in check (66 mates, 334 with a way out)', () => {
  const wrong = [];
  for (const [fen, mate] of FIXTURES){
    const g = game();
    const side = C.load(g, fen);
    if (!g.kingThreat(side)){ wrong.push('no check: '+fen); continue; }
    if (g.canMove(side) === !!mate) wrong.push((mate ? 'missed mate: ' : 'false mate: ')+fen);
  }
  assert.deepEqual(wrong, []);
});

test('the old rules miss many of these mates (why the rules changed)', () => {
  const old = {kingStep: false, kingTouch: false, centreReach: false};
  const missed = C.MATES.filter(m => { const g = game(old); const s = C.load(g, m.fen); return g.canMove(s); });
  assert.ok(missed.length >= 6, missed.length+' corpus mates are not mate under the old rules');
});

test('scholar\u2019s mate played out: the queen takes on f7 and the game ends with checkmate', () => {
  const g = game();
  C.load(g, 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w');
  const q = g.pieces.findIndex(p => p.type === 'q' && p.side === 'w');
  assert.ok(g.request('w', {k: 'l', i: q, x: 5.5, y: 1.5}).ok, 'Qxf7 is allowed');
  for (let i = 0; i < 300 && !g.st.over; i++) g.update(E.TICK);
  assert.equal(g.st.over, 'w');
  assert.match(g.st.reason, /^Checkmate/);
});

test('king steps: exactly one square in eight directions, never a sliver', () => {
  const g = game();
  place(g, [['k', 'w', 4.5, 4.5], ['k', 'b', 0.5, 0.5]]);
  const k = g.pieces[0];
  for (const [mx, my, ex, ey] of [[4.6, 4.5, 5.5, 4.5], [7, 4.5, 5.5, 4.5], [4.5, 3.3, 4.5, 3.5], [6, 6, 5.5, 5.5], [3.2, 3.1, 3.5, 3.5]]){
    const a = g.aimAt(k, mx, my);
    assert.ok(a && a.valid, `aim at ${mx},${my}`);
    assert.ok(Math.abs(a.ex-ex) < 1e-6 && Math.abs(a.ey-ey) < 1e-6, `aim at ${mx},${my} steps to ${ex},${ey}, not ${a.ex},${a.ey}`);
  }
  // against the edge: a step that can't cover most of a square is refused
  place(g, [['k', 'w', 4.5, 7.5], ['k', 'b', 0.5, 0.5]]);
  assert.ok(!g.aimAt(g.pieces[0], 4.5, 8).valid);
  // onto a friendly piece: refused
  place(g, [['k', 'w', 4.5, 7.5], ['p', 'w', 4.5, 6.5], ['k', 'b', 0.5, 0.5]]);
  assert.ok(!g.aimAt(g.pieces[0], 4.5, 6.4).valid);
  // with the rule off, the king slides any distance up to its range
  const g2 = game({kingStep: false});
  place(g2, [['k', 'w', 4.5, 4.5], ['k', 'b', 0.5, 0.5]]);
  assert.ok(Math.abs(g2.aimAt(g2.pieces[0], 4.8, 4.5).ex-4.8) < 1e-6);
});

test('reach: a king takes what is next to it (any angle) but not something two squares away', () => {
  const g = game();
  place(g, [['k', 'w', 4.5, 4.5], ['r', 'b', 4.5, 2.5], ['n', 'b', 5.6, 5.3], ['k', 'b', 0.5, 0.5]]);
  const k = g.pieces[0], r = g.pieces[1], n = g.pieces[2];
  assert.ok(!g.reaches(k, r.x, r.y, null, g.rad(r)), 'a rook two squares off is out of reach');
  const a = g.aimAt(k, r.x, r.y);
  assert.ok(!a.caps.includes(r), 'aiming at it does not take it');
  const b = g.aimAt(k, n.x, n.y);
  assert.ok(b.valid && b.caps.includes(n), 'a knight off at an odd angle, 1.4 squares away, is taken');
  const g2 = game({centreReach: false});
  place(g2, [['k', 'w', 4.5, 4.5], ['r', 'b', 4.5, 2.5], ['k', 'b', 0.5, 0.5]]);
  assert.ok(g2.aimAt(g2.pieces[0], 4.5, 2.5).caps.length === 1, 'with the rule off, the old two-square reach is back');
});

test('kings can\u2019t hide between attack lines, but the square next to a line stays safe', () => {
  const g = game();
  // two rooks on ranks 8 and 7 (y 0.5 and 1.5): a king between them (y 1.0) is hit by both
  place(g, [['k', 'w', 7.5, 7.5], ['r', 'w', 0.5, 0.5], ['r', 'w', 0.5, 1.5], ['k', 'b', 5.5, 1.0]]);
  assert.ok(g.kingThreat('b'), 'the gap between two lines is covered');
  // a king a full square off a rank, or 0.71 off a diagonal, is not in check
  place(g, [['k', 'w', 7.5, 7.5], ['r', 'w', 0.5, 1.5], ['k', 'b', 5.5, 2.5]]);
  assert.equal(g.kingThreat('b'), null);
  place(g, [['k', 'w', 7.5, 7.5], ['b', 'w', 0.5, 7.5], ['k', 'b', 5.5, 3.5]]); // d-file one off the a1-h8 line
  assert.equal(g.kingThreat('b'), null);
  // a rook 0.55 off the king's rank: its path would hit the king, so it is check, and the rook can take it
  place(g, [['k', 'w', 7.5, 7.5], ['r', 'w', 0.5, 1.05], ['k', 'b', 5.5, 0.5]]);
  assert.ok(g.kingThreat('b'));
  g.st.turn = 'w';
  const a = g.aimAt(g.pieces[1], 5.5, 0.5);
  assert.ok(a.valid && a.caps.some(c => c.type === 'k'), 'the threat is real');
});

test('a knight only takes a king that sits on its landing spot (others are pushed aside)', () => {
  const g = game();
  // landing spot (4.5, 2.5); the king's centre 0.75 away: touched, but not on the spot
  place(g, [['k', 'w', 7.5, 7.5], ['n', 'w', 3.5, 4.5], ['k', 'b', 5.25, 2.5]]);
  assert.equal(g.kingThreat('b'), null);
  place(g, [['k', 'w', 7.5, 7.5], ['n', 'w', 3.5, 4.5], ['k', 'b', 4.6, 2.5]]);
  assert.ok(g.kingThreat('b'));
});

test('real time: a check with a way out keeps the countdown, and mate is judged only once pieces stop', () => {
  const g = game({timing: 'realtime', checkTime: 5});
  place(g, [['k', 'w', 7.5, 7.5], ['r', 'w', 0.5, 0.5], ['k', 'b', 4.5, 0.5]]); // the king can step down
  g.st.chkT = 0; run(g, .5);
  assert.equal(g.st.over, null);
  assert.ok(g.st.cq && g.st.cq.side === 'b', 'the check countdown runs');
  // instantMate off: a real mate waits for the countdown, as before
  const g2 = game({timing: 'realtime', checkTime: 2, instantMate: false});
  C.load(g2, 'R5k1/5ppp/8/8/8/8/5PPP/6K1 b');
  g2.st.chkT = 0; run(g2, .5);
  assert.equal(g2.st.over, null);
  run(g2, 3);
  assert.equal(g2.st.over, 'w');
  assert.doesNotMatch(g2.st.reason, /^Checkmate/);
});

test('old game records replay under the rules they were played with', () => {
  const p = E.cleanParams({});
  for (const k of ['kingStep', 'kingTouch', 'centreReach', 'instantMate']) assert.equal(p[k], true, k+' is on by default');
  const g = E.replay({params: {timing: 'turns', clockMin: 1}, seed: 3, countdown: 0, ticks: 2, moves: []});
  for (const k of ['kingStep', 'kingTouch', 'centreReach', 'instantMate']) assert.equal(g.P[k], false, k+' is off in a replay of a record that predates it');
});
