// Engine unit tests: node --test engine/   (also run by tools/check.mjs)
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

function game(over = {}, seed = 1){
  const g = E.createGame({params: Object.assign({}, E.DEFAULTS, over), seed});
  g.setup(); g.st.running = true;
  return g;
}
const run = (g, s) => { for (let i = 0; i < Math.round(s/E.TICK); i++) g.update(E.TICK); };
const idx = (g, type, side) => g.pieces.findIndex(p => p.alive && p.type === type && p.side === side);
// empty the board, then place pieces: [[type, side, x, y], ...]
function place(g, list){ g.pieces.length = 0; for (const [t, s, x, y] of list) g.add(t, s, x, y); }

test('a new game has the standard 32 pieces and white to move', () => {
  const g = game();
  assert.equal(g.pieces.length, 32);
  for (const s of ['w', 'b']) assert.equal(g.pieces.filter(p => p.side === s).map(p => p.type).sort().join(''), 'bbknnppppppppqrr');
  assert.equal(g.st.turn, 'w');
  assert.equal(g.clock.w, 300);
});

test('cleanParams keeps known keys, clamps ranges and drops junk', () => {
  const p = E.cleanParams({radius: 9, speed: 'fast', headOn: 'explode', timing: 'realtime', hack: 1, pierce: 2, wallBounces: 2});
  assert.equal(p.radius, 0.48);
  assert.equal(p.speed, E.DEFAULTS.speed);
  assert.equal(p.headOn, E.DEFAULTS.headOn);
  assert.equal(p.timing, 'realtime');
  assert.equal(p.wallBounces, 2);
  assert.ok(!('pierce' in p), 'piercing (several captures per launch) is gone from the rules');
  assert.ok(!('hack' in p));
});

test('DEFAULTS.radius is 0.45 (Large, the second-largest preset)', () => {
  assert.equal(E.DEFAULTS.radius, 0.45);
  assert.equal(E.PRESETS.standard?.radius, 0.34);
  assert.equal(E.PRESETS.large?.radius, 0.45);
  assert.equal(E.PRESETS.giant?.radius, 0.48);
});

test('a rook launch along an open file captures the first enemy it meets', () => {
  const g = game();
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 0.5, 4.5], ['n', 'b', 5.5, 4.5], ['b', 'b', 6.5, 4.5]]);
  const r = g.request('w', {k: 'l', i: 2, x: 7.5, y: 4.5});
  assert.deepEqual(r, {ok: true});
  run(g, 2);
  assert.equal(g.pieces[3].alive, false, 'knight captured');
  assert.equal(g.pieces[4].alive, true, 'bishop behind it untouched (one capture per launch)');
  assert.ok(Math.abs(g.pieces[2].x - 5.5) < 1e-6, 'rook takes the captured piece\'s spot');
  assert.deepEqual(g.captured.w, ['n']);
  assert.equal(g.st.turn, 'b');
});

test('capturing the king ends the game', () => {
  const g = game();
  place(g, [['k', 'w', 7.5, 7.5], ['k', 'b', 0.5, 0.5], ['r', 'w', 0.5, 6.5]]);
  assert.ok(g.request('w', {k: 'l', i: 2, x: 0.5, y: 0.2}).ok);
  run(g, 2);
  assert.equal(g.st.over, 'w');
  assert.match(g.st.reason, /king/);
  assert.equal(g.request('b', {k: 'l', i: 1, x: 1.5, y: 0.5}).ok, false, 'no moves after the end');
});

test('turn mode rejects moves out of turn and from the wrong side', () => {
  const g = game();
  const bp = idx(g, 'p', 'b'), wp = idx(g, 'p', 'w');
  assert.equal(g.request('b', {k: 'l', i: bp, x: g.pieces[bp].x, y: 3}).ok, false);
  assert.equal(g.request('b', {k: 'l', i: wp, x: g.pieces[wp].x, y: 4}).error, 'not your piece');
  assert.equal(g.request('w', {k: 'l', i: wp, x: g.pieces[wp].x, y: 4}).ok, true);
  assert.equal(g.request('w', {k: 'l', i: idx(g, 'n', 'w'), x: 2, y: 5.5}).ok, false, 'one launch per turn');
});

test('the clock runs only for the side to move and a flag ends the game', () => {
  const g = game({clockMin: 0.5});
  run(g, 10);
  assert.ok(Math.abs(g.clock.w - 20) < 0.05);
  assert.equal(g.clock.b, 30);
  run(g, 21);
  assert.equal(g.st.over, 'b');
  assert.match(g.st.reason, /ran out of time/);
});

test('real-time mode spends energy and refuses unaffordable launches', () => {
  const g = game({timing: 'realtime', energyStart: 5, energyRegen: 0});
  const q = idx(g, 'n', 'w');
  assert.ok(g.request('w', {k: 'l', i: q, x: g.pieces[q].x + 1, y: g.pieces[q].y - 2}).ok);
  assert.ok(g.energy.w < 5 && g.energy.w > 0);
  const p = idx(g, 'p', 'w');
  const p2 = g.pieces.findIndex((x, i) => i !== p && x.alive && x.type === 'p' && x.side === 'w');
  assert.ok(g.request('w', {k: 'l', i: p, x: g.pieces[p].x, y: 4}).ok, 'a pawn push still fits');
  assert.equal(g.request('w', {k: 'l', i: p2, x: g.pieces[p2].x, y: 4}).error, 'Not enough energy');
  assert.ok(g.request('b', {k: 'l', i: idx(g, 'p', 'b'), x: 0.5, y: 3}).ok, 'both sides move at once');
});

// Plays a game where both sides pick seeded-random legal launches, recording each request with its tick.
function scripted(timing, seed, maxTicks){
  const g = game({timing}, seed), pick = E.mulberry32(seed*7+1), log = [];
  for (let t = 0; t < maxTicks && !g.st.over; t++){
    for (const side of ['w', 'b']){
      if (pick() > (timing === 'turns' ? 0.2 : 0.03)) continue;
      const opts = [];
      for (const p of g.pieces) if (p.alive && p.side === side && !p.mv) for (const a of g.candidates(p)) if (!g.launchError(p, a)) opts.push(a);
      if (!opts.length) continue;
      const a = opts[Math.floor(pick()*opts.length)];
      const req = {k: 'l', i: g.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: pick() < 0.2 ? 1.6 : 1};
      if (g.request(side, req).ok) log.push({t: g.st.tick, side, req});
    }
    g.update(E.TICK);
  }
  return {g, log};
}
function replay(timing, seed, log, ticks){
  const g = game({timing}, seed);
  let j = 0;
  for (let t = 0; t < ticks; t++){
    while (j < log.length && log[j].t === g.st.tick){ assert.ok(g.request(log[j].side, log[j].req).ok, 'replayed move is legal'); j++; }
    g.update(E.TICK);
  }
  return g;
}

for (const timing of ['turns', 'realtime']) {
  test(`${timing}: replaying the same inputs gives the identical game`, () => {
    const {g, log} = scripted(timing, 42, 60*240);
    assert.ok(log.length > 10, 'enough moves to mean something: ' + log.length);
    const again = replay(timing, 42, log, g.st.tick);
    assert.deepEqual(again.snapshot(), g.snapshot());
    assert.equal(again.st.over, g.st.over);
  });
}

test('influence: attack lines and cover lines from where a piece would stand', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) });
  g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (type, side, x, y) => { const p = g.pieces.find(q => !q.alive && q.type === type && q.side === side) || g.pieces.find(q => !q.alive); Object.assign(p, { type, side, x, y, alive: true, mv: null, air: false, h: 0, rest: 0, cd: 0 }); return p; };
  const rook = put('r', 'w', 0.5, 7.5), wk = put('k', 'w', 7.5, 7.5), bk = put('k', 'b', 7.5, 0.5);
  const target = put('n', 'b', 3.5, 3.5), guard = put('r', 'w', 0.5, 3.5);
  // standing at (3.5, 7.5) the rook looks straight up the file at the black knight; the rook on the 4th rank does not cover that square
  let inf = g.influence(rook, 3.5, 7.5);
  assert.ok(inf.attacks.includes(target), 'attacks the knight up the file');
  assert.ok(!inf.guards.includes(guard));
  // standing at (2.5, 3.5) it attacks the knight along the rank and the other rook covers it from behind
  inf = g.influence(rook, 2.5, 3.5);
  assert.ok(inf.attacks.includes(target));
  assert.ok(inf.guards.includes(guard));
  assert.equal(rook.x, 0.5); assert.equal(rook.y, 7.5); // the piece itself did not move
  assert.ok(!g.influence(rook).attacks.includes(target)); // from its real square nothing is in line
  void wk; void bk;
});

test('throw speed only counts in real-time', () => {
  const t = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); t.setup();
  const p = t.pieces.find(q => q.type === 'n' && q.side === 'w');
  const a = t.candidates(p)[0];
  assert.equal(t.applyBoost(Object.assign({}, a), 2).boost, undefined);
  const r = E.createGame({ params: E.cleanParams({ timing: 'realtime' }) }); r.setup();
  const pr = r.pieces.find(q => q.type === 'n' && q.side === 'w');
  const ar = r.candidates(pr)[0];
  assert.equal(r.applyBoost(Object.assign({}, ar), 2).boost, 2);
});

test('all pieces share the same default hitbox size while slimHitbox remains configurable', () => {
  const g = E.createGame({ params: E.cleanParams({}) }); g.setup();
  const q = g.pieces.find(p => p.type === 'q'), r = g.pieces.find(p => p.type === 'r'), b = g.pieces.find(p => p.type === 'b');
  assert.equal(g.rad(q), g.R);
  assert.equal(g.rad(b), g.R);
  assert.equal(g.rad(r), g.R);
  const slim = E.createGame({ params: E.cleanParams({ slimHitbox: .86 }) }); slim.setup();
  assert.ok(slim.rad(slim.pieces.find(p => p.type === 'q')) < slim.rad(slim.pieces.find(p => p.type === 'r')));
});

test('noSelfCheck: pinned rook sideways launch is refused', () => {
  const g = game({noSelfCheck: true});
  // King on file 4.5 between the rooks: sideways move exposes the king (rook blocks capture path)
  place(g, [['r', 'b', 4.5, 7.5], ['k', 'w', 4.5, 5.5], ['r', 'w', 4.5, 2.5]]);
  const wr = idx(g, 'r', 'w');
  // sideways launch off the file: king is on the file, so black rook would attack it once rook leaves
  const r1 = g.request('w', {k:'l', i: wr, x: 1.5, y: 2.5});
  assert.equal(r1.ok, false);
  assert.equal(r1.error, 'That leaves your king in danger');
});

test('noSelfCheck: along-file capture allowed when king off the pinning file', () => {
  // King off file 4.5, so along-file capture works (king doesn\'t block)
  const g = game({noSelfCheck: true});
  place(g, [['r', 'b', 4.5, 7.5], ['k', 'w', 7.5, 4.5], ['r', 'w', 4.5, 2.5]]);
  const wr = idx(g, 'r', 'w');
  // along the file: black rook gets captured, king (off file) is safe
  const r2 = g.request('w', {k:'l', i: wr, x: 4.5, y: 7.5});
  assert.ok(r2.ok, 'along-file capture of checking rook is allowed');
});

test('noSelfCheck: king may not step onto a square attacked by an enemy rook', () => {
  const g = game({noSelfCheck: true});
  place(g, [['k', 'w', 3.5, 3.5], ['r', 'b', 7.5, 3.5]]);
  const wk = idx(g, 'k', 'w');
  // king trying to move along the same rank as the black rook: that square is attacked
  const r1 = g.request('w', {k:'l', i: wk, x: 5.5, y: 3.5});
  assert.equal(r1.ok, false);
  assert.equal(r1.error, 'That leaves your king in danger');
  // king moving off the attacked rank is fine
  const r2 = g.request('w', {k:'l', i: wk, x: 3.5, y: 1.5});
  assert.ok(r2.ok, 'moving off the attacked rank is allowed');
});

test('noSelfCheck: false lets a pinned rook move sideways', () => {
  const g = game({noSelfCheck: false});
  place(g, [['r', 'b', 4.5, 7.5], ['k', 'w', 4.5, 5.5], ['r', 'w', 4.5, 2.5]]);
  const wr = idx(g, 'r', 'w');
  // sideways launch: noSelfCheck is off, so this is allowed even though king is left in check
  const r = g.request('w', {k:'l', i: wr, x: 1.5, y: 2.5});
  assert.ok(r.ok, 'with noSelfCheck false, pinned rook can move sideways');
});

test('noSelfCheck: castle that leaves king in check is refused', () => {
  const g = game({noSelfCheck: true, captureLine: 1}); // the queen is half a square off the king's file: any touch counts here
  // White king (2.5, 7.5) and unmoved rook (7.5, 7.5). Black bishop on (5.5, 3.5) attacks e6 (5.5, 6.5) which is where king would land on queenside castle.
  // For kingside: king at (2.5, 7.5), rook at (7.5, 7.5). King would land at (4.5, 7.5), rook at (3.5, 7.5).
  // Put a black queen on (7.5, 4.5) attacking along the 8th rank - it attacks king's castling destination (4.5, 7.5)
  place(g, [['k', 'w', 2.5, 7.5], ['r', 'w', 7.5, 7.5], ['q', 'b', 3.5, 4.5]]);
  const wk = idx(g, 'k', 'w');
  // kingside castle: king tries to move to (4.5, 7.5) - queen on c4 attacks d7 (4.5, 7.5) along a diagonal
  const cr = g.request('w', {k: 'l', i: wk, x: 5.5, y: 7.5});
  assert.equal(cr.ok, false, 'queenside castle destination attacked by queen');
  assert.equal(cr.error, 'That leaves your king in danger');
});

test('noSelfCheck: legal castle is allowed when noSelfCheck is true', () => {
  const g = game({noSelfCheck: true});
  // White king on f8 (5.5, 7.5), rook on h8 (7.5, 7.5). Kingside castle moves king to (6.5, 7.5).
  // Black queen on d3 (4.5, 2.5) attacks d8 but not e8 (6.5, 7.5), so castle is safe.
  place(g, [['k', 'w', 5.5, 7.5], ['r', 'w', 7.5, 7.5], ['q', 'b', 4.5, 2.5]]);
  const wk = idx(g, 'k', 'w');
  // kingside castle: king moves right toward rook, lands at (6.5, 7.5)
  const cr = g.request('w', {k: 'l', i: wk, x: 6.5, y: 7.5});
  assert.ok(cr.ok, 'queenside castle along clear rank is allowed');
  run(g, 2);
  assert.ok(g.pieces[wk].x > 4.5, 'king moved to kingside past d8');
});

test('noSelfCheck: a side in check with no launch that saves the king loses (checkmate) instead of the game hanging', () => {
  const g = game({noSelfCheck: true, checkTime: 0, captureLine: 1}); // with glancing hits allowed, the king can't hide between the ranks
  // black king in the corner, a white rook guards the 2nd rank; the other rook mates along the top rank
  place(g, [['k', 'b', 0.5, 0.5], ['k', 'w', 7.5, 7.5], ['r', 'w', 7.5, 1.5], ['r', 'w', 6.5, 3.5]]);
  const r = g.pieces.findIndex(p => p.type === 'r' && p.y === 3.5);
  assert.ok(g.request('w', {k: 'l', i: r, x: 6.5, y: 0.5}).ok);
  for (let i = 0; i < 100 && !g.st.over; i++) run(g, .1);
  assert.equal(g.st.over, 'w');
  assert.match(g.st.reason, /Checkmate/);
});

test('glancing touches stop a piece instead of capturing', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (i, type, side, x, y) => Object.assign(g.pieces[i], { type, side, x, y, alive: true, mv: null, air: false, h: 0, rest: 0, cd: 0, moved: true });
  const rook = put(0, 'r', 'w', 0.5, 7.5); put(1, 'k', 'w', 7.5, 7.5); put(2, 'k', 'b', 7.5, 0.5);
  const side = put(3, 'n', 'b', 0.5 + 0.6, 3.5);   // 0.6 of a square to the side: touched, but not in the rook's path
  let a = g.aimAt(rook, 0.5, 1);
  assert.equal(a.caps.length, 0, 'a glancing touch does not capture');
  assert.ok(a.ey < 1.1, 'the rook slides on past the knight it only brushes');
  Object.assign(side, { x: 0.5 + 0.5 });            // half a square over: in the rook's path, so it can't slide past
  a = g.aimAt(rook, 0.5, 1);
  assert.ok(a.ey > 3, 'half a square to the side is in the way');
  Object.assign(side, { x: 0.5 + 0.6 });
  const g0 = E.createGame({ params: E.cleanParams({ timing: 'turns', passBy: false }) }); g0.setup();
  for (const p of g0.pieces) p.alive = false;
  Object.assign(g0.pieces[0], { type: 'r', side: 'w', x: 0.5, y: 7.5, alive: true, moved: true });
  Object.assign(g0.pieces[1], { type: 'k', side: 'w', x: 7.5, y: 7.5, alive: true });
  Object.assign(g0.pieces[2], { type: 'k', side: 'b', x: 7.5, y: 0.5, alive: true });
  Object.assign(g0.pieces[3], { type: 'n', side: 'b', x: 1.1, y: 3.5, alive: true });
  assert.ok(g0.aimAt(g0.pieces[0], 0.5, 1).ey > 3.5, 'without passBy the rook stops at the knight');
  assert.ok(!g.influence(rook).attacks.includes(side), 'and it is not shown as attacked');
  Object.assign(side, { x: 0.5 + 0.15 });            // nearly in line: captured
  a = g.aimAt(rook, 0.5, 1);
  assert.deepEqual(a.caps, [side]);
  assert.ok(g.influence(rook).attacks.includes(side));
  const g1 = E.createGame({ params: E.cleanParams({ timing: 'turns', captureLine: 1 }) }); g1.setup();
  for (const p of g1.pieces) p.alive = false;
  Object.assign(g1.pieces[0], { type: 'r', side: 'w', x: 0.5, y: 7.5, alive: true, moved: true });
  Object.assign(g1.pieces[1], { type: 'k', side: 'w', x: 7.5, y: 7.5, alive: true });
  Object.assign(g1.pieces[2], { type: 'k', side: 'b', x: 7.5, y: 0.5, alive: true });
  Object.assign(g1.pieces[3], { type: 'n', side: 'b', x: 1.0, y: 3.5, alive: true });
  assert.equal(g1.aimAt(g1.pieces[0], 0.5, 1).caps.length, 1, 'with captureLine 1 any touch captures');
});

test('influence lists the enemies that could take a piece where it would stand', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (i, type, side, x, y) => Object.assign(g.pieces[i], { type, side, x, y, alive: true, mv: null, air: false, h: 0, rest: 0, cd: 0, moved: true });
  const n = put(0, 'n', 'w', 1.5, 7.5); put(1, 'k', 'w', 7.5, 7.5); put(2, 'k', 'b', 7.5, 0.5);
  const br = put(3, 'r', 'b', 4.5, 0.5);
  assert.ok(g.influence(n, 4.5, 5.5).threats.includes(br), 'the black rook could take the knight on its file');
  assert.ok(!g.influence(n, 2.5, 5.5).threats.includes(br));
});

module.exports = {game, run, place};

test('knights: no jumps off the board, and they take only the piece aimed at', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  const n = g.pieces.find(p => p.type === 'n' && p.side === 'w' && p.x < 2); // b1 (1.5, 7.5)
  assert.equal(g.aimAt(n, n.x - 2, n.y + 1).valid, false, 'a jump past the edge is refused');
  assert.equal(g.aimAt(n, n.x + 1, n.y - 2).valid, true);
  // two black pawns both touching the landing spot (2.5, 5.5): aim near the right one
  for (const p of g.pieces) if (p !== n && !(p.type === 'k')) p.alive = false;
  const a = g.pieces.find(p => !p.alive && p.side === 'b'), b = g.pieces.find(p => !p.alive && p.side === 'b' && p !== a);
  Object.assign(a, { type: 'p', alive: true, x: 2.2, y: 5.5, mv: null, air: false });
  Object.assign(b, { type: 'p', alive: true, x: 2.8, y: 5.5, mv: null, air: false });
  const shot = g.aimAt(n, 2.95, 5.5);
  assert.deepEqual(shot.caps, [b], 'only the pawn nearest the aim');
  assert.ok(g.request('w', { k: 'l', i: g.pieces.indexOf(n), x: 2.95, y: 5.5 }).ok);
  for (let i = 0; i < 300 && n.mv; i++) g.update(1 / 60);
  assert.equal(b.alive, false); assert.equal(a.alive, true, 'the other pawn survives');
  assert.ok(Math.hypot(a.x - n.x, a.y - n.y) >= g.rad(a) + g.rad(n) - 1e-6, 'and is pushed aside');
});

test('exposes: moving a piece that blocked a line shows the new attack on the piece behind it', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (i, type, side, x, y) => Object.assign(g.pieces[i], { type, side, x, y, alive: true, mv: null, air: false, h: 0, rest: 0, cd: 0, moved: true });
  put(0, 'k', 'w', 7.5, 7.5); put(1, 'k', 'b', 7.5, 0.5);
  const q = put(2, 'q', 'w', 3.5, 7.5), blocker = put(3, 'n', 'w', 3.5, 5.5), br = put(4, 'r', 'b', 3.5, 1.5);
  const out = g.exposes(blocker, g.aimAt(blocker, 4.5, 3.5));
  assert.ok(out.some(([e, m]) => e === br && m === q), 'the rook now attacks the queen');
});

// a random middlegame-ish position: kings plus up to 14 other pieces, no overlaps
function scatter(seed, n = 15){
  let z = seed; const r = () => (z = (z*1103515245+12345) % 2147483648)/2147483648;
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }), seed }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const live = [];
  const m = g.P.radius + 0.02;
  const span = 8 - 2 * m;
  for (const p of g.pieces){
    if (live.length > n && p.type !== 'k') continue;
    let ok = false, x, y;
    for (let k = 0; k < 60 && !ok; k++){ x = m+r()*span; y = m+r()*span; ok = live.every(q => Math.hypot(q.x-x,q.y-y) > g.rad(q)+g.rad(p)+.01); }
    if (!ok) continue;
    Object.assign(p, { x, y, alive: true, mv: null, air: false, moved: true, rest: 0, cd: 0, h: 0 }); live.push(p);
  }
  return { g, live, r };
}

test('a launched piece ends exactly where its preview said, taking exactly what it said', () => {
  let n = 0;
  for (let seed = 1; seed < 1400; seed++){
    const { g, live, r } = scatter(seed);
    const movers = live.filter(p => p.type !== 'n');
    const p = movers[Math.floor(r()*movers.length)];
    const a = g.aimAt(p, r()*8, r()*8);
    if (!a || !a.valid || a.mode === 'castle') continue;
    n++;
    const caps = a.caps.slice(), ex = a.ex, ey = a.ey;
    g.launch(p, a);
    for (let i = 0; i < 2000 && g.pieces.some(q => q.alive && q.mv); i++) g.physics(1/60);
    const real = live.filter(q => q !== p && !q.alive);
    assert.deepEqual(real.map(q => g.pieces.indexOf(q)).sort(), caps.map(q => g.pieces.indexOf(q)).sort(), 'seed '+seed+': captures');
    if (p.type !== 'p' || p.y > .8 && p.y < 7.2) assert.ok(Math.hypot(p.x-ex,p.y-ey) < .03, 'seed '+seed+': lands where shown');
  }
  assert.ok(n > 300);
});

test('captures between two bishops, rooks or queens work both ways', () => {
  let pairs = 0;
  const canTake = (g, a, b) => g.reaches(a, b.x, b.y, null, g.rad(b));
  for (let seed = 1; seed < 500; seed++){
    const { g, live } = scatter(seed);
    for (const t of ['b','r','q']){
      const same = live.filter(p => p.type === t);
      const ws = same.filter(p => p.side === 'w'), bs = same.filter(p => p.side === 'b');
      for (const a of ws) for (const b of bs){
        pairs++;
        assert.equal(canTake(g,a,b), canTake(g,b,a), 'seed '+seed+' '+t);
        if (canTake(g,a,b)){ const s = g.aimAt(a,b.x,b.y); assert.ok(s && s.valid && s.caps.includes(b), 'seed '+seed+': aiming at it takes it'); }
      }
    }
  }
  assert.ok(pairs > 50);
});

test('turn-based: moving pieces do not use the clock, and there is no check timer or en passant window', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  g.st.count = 0; g.st.running = true;
  const pawn = g.pieces.find(p => p.type === 'p' && p.side === 'w' && Math.abs(p.x-4.5) < .1);
  g.update(1/60);
  const before = g.clock.w, a = g.aimAt(pawn, pawn.x, pawn.y-2);
  assert.ok(a && a.valid);
  g.launch(pawn, a);
  let ticks = 0;
  while (g.st.turn === 'w' && ticks++ < 600) g.update(1/60);
  assert.ok(ticks > 5, 'the move takes some frames to animate');
  assert.ok(Math.abs(g.clock.w-(before+g.P.increment)) < 1e-9, 'white’s clock did not run while the pawn moved');
  assert.equal(g.P.turnsEvents, false);
  // check: no countdown in turn-based games
  for (const p of g.pieces) if (p.type !== 'k') p.alive = false;
  const bk = g.pieces.find(p => p.type === 'k' && p.side === 'b');
  const wq = g.pieces.find(p => p.type === 'q' && p.side === 'w');
  Object.assign(wq, { alive: true, x: bk.x, y: bk.y+3, mv: null, rest: 0 });
  g.scanCheck();
  assert.ok(g.st.check.b, 'black is in check');
  assert.equal(g.st.cq, null, 'but there is no check timer');
});

test('bishop vs bishop capture and glancing stops are symmetric in both directions', () => {
  const off = (perp, r) => perp / Math.SQRT2;
  for (const dir of [1, -1]) {
    const g = game({ timing: 'turns' });
    const perp = 0.65 * (2 * g.P.radius); // strictly glancing with default captureLine 0.55
    const bishopOff = off(perp, g.P.radius);
    place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['b', 'w', 3.5, 4.5], ['b', 'b', 5.5 + bishopOff, 2.5 + bishopOff]]);
    const wb = g.pieces.find(p => p.type === 'b' && p.side === 'w');
    const bb = g.pieces.find(p => p.type === 'b' && p.side === 'b');
    assert.equal(g.reaches(wb, bb.x, bb.y, null, g.rad(bb)), false);
    assert.equal(g.reaches(bb, wb.x, wb.y, null, g.rad(wb)), false);
    const mover = dir > 0 ? wb : bb, victim = dir > 0 ? bb : wb;
    if (dir < 0) g.beginTurn('b');
    const mv = g.aimAt(mover, victim.x, victim.y);
    assert.equal(mv.caps.length, 0);
    g.request(mover.side, { k: 'l', i: g.pieces.indexOf(mover), x: victim.x, y: victim.y });
    run(g, 4);
    assert.equal(victim.alive, true, 'glancing shot must not capture on rounding in dir=' + dir);
  }
  // Just inside captureLine: both reach symmetrically and capture cleanly
  for (const dir of [1, -1]) {
    const g = game({ timing: 'turns' });
    const okOff = (0.45 * (2 * g.P.radius)) / Math.SQRT2;
    place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['b', 'w', 3.5, 4.5], ['b', 'b', 5.5 + okOff, 2.5 + okOff]]);
    const wb = g.pieces.find(p => p.type === 'b' && p.side === 'w');
    const bb = g.pieces.find(p => p.type === 'b' && p.side === 'b');
    assert.equal(g.reaches(wb, bb.x, bb.y, null, g.rad(bb)), true);
    assert.equal(g.reaches(bb, wb.x, wb.y, null, g.rad(wb)), true);
    const mover = dir > 0 ? wb : bb, victim = dir > 0 ? bb : wb;
    if (dir < 0) g.beginTurn('b');
    g.request(mover.side, { k: 'l', i: g.pieces.indexOf(mover), x: victim.x, y: victim.y });
    run(g, 4);
    assert.equal(victim.alive, false, 'direct shot must capture in dir=' + dir);
  }
});

test('cover shown on a piece is preserved for recapture after an enemy captures it', () => {
  const g = game({ timing: 'turns' });
  place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['r', 'w', 2.5, 4.5], ['p', 'w', 5.5, 4.5], ['b', 'b', 3.5, 2.5]]);
  const wr = g.pieces.find(p => p.type === 'r' && p.side === 'w');
  const wp = g.pieces.find(p => p.type === 'p' && p.side === 'w');
  const bb = g.pieces.find(p => p.type === 'b' && p.side === 'b');
  const inf = g.influence(wp);
  assert.ok(inf.guards.includes(wr), 'white rook covers white pawn');
  g.beginTurn('b');
  assert.equal(g.request('b', { k: 'l', i: g.pieces.indexOf(bb), x: wp.x, y: wp.y }).ok, true);
  run(g, 4);
  assert.equal(wp.alive, false);
  assert.equal(g.reaches(wr, bb.x, bb.y, null, g.rad(bb)), true, 'rook can recapture bishop at exact captured spot');
  assert.equal(g.request('w', { k: 'l', i: g.pieces.indexOf(wr), x: bb.x, y: bb.y }).ok, true);
  run(g, 4);
  assert.equal(bb.alive, false);
});

test('influence reports defended allies and hides pieces captured by the previewed action', () => {
  const g = game({ timing: 'turns' });
  place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['q', 'w', 2.5, 6.5], ['n', 'w', 5.5, 4.5], ['p', 'b', 2.5, 4.5], ['r', 'b', 2.5, 1.5]]);
  const wq = g.pieces.find(p => p.type === 'q' && p.side === 'w');
  const wn = g.pieces.find(p => p.type === 'n' && p.side === 'w');
  const br = g.pieces.find(p => p.type === 'r' && p.side === 'b');
  const act = g.aimAt(wq, 2.5, 4.5); // captures bp at (2.5, 4.5)
  assert.equal(act.caps.length, 1);
  const inf = g.influence(wq, act.ex, act.ey, act);
  assert.ok(inf.defends.includes(wn), 'landing defends friendly knight along rank 4.5');
  assert.ok(inf.attacks.includes(br), 'landing sees black rook behind captured pawn');
  assert.ok(inf.threats.includes(br), 'captured pawn no longer blocks enemy rook threat');
});

test('turns mode: no check QTE, no en-passant QTE, clock pauses during move, continuous block avoids false checkmate', () => {
  const g = game({ timing: 'turns', noSelfCheck: true });
  // White king at (6.77, 7.5) in check by Black queen at (6.77, 2.5); sparse candidate fractions of wr at (0.5, 5.5)
  // stop at x=2.29, 4.08, 5.87, 7.66 (every one misses the check beam [6.09..7.45]!). Only continuous block near 6.77 saves the king.
  place(g, [
    ['k', 'w', 6.77, 7.5], ['r', 'w', 0.5, 5.5],
    ['k', 'b', 0.5, 0.5], ['q', 'b', 6.77, 2.5], ['r', 'b', 5.67, 6.22], ['r', 'b', 7.66, 6.22]
  ]);
  g.beginTurn('w');
  assert.equal(g.st.over, null, 'continuous rook block at x=6.77 prevents false checkmate');
  assert.equal(g.st.cq, null, 'turn-based check never starts a check QTE');

  // Verify clock freezes during move animation and advances cleanly
  const startClk = g.clock.w;
  const wr = g.pieces.find(p => p.type === 'r' && p.side === 'w');
  assert.equal(g.request('w', { k: 'l', i: g.pieces.indexOf(wr), x: 6.77, y: 5.5 }).ok, true);
  assert.equal(g.st.phase, 'moving');
  g.update(0.1);
  assert.equal(g.clock.w, startClk, 'clock does not drain during move animation');
  run(g, 3);
  assert.equal(g.st.turn, 'b');

  // Pawn double push past enemy pawn must not trigger QTE in turns mode
  const gq = game({ timing: 'turns' });
  place(gq, [['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5], ['p', 'w', 3.5, 6.5], ['p', 'b', 4.5, 4.5]]);
  const wp = gq.pieces.find(p => p.type === 'p' && p.side === 'w');
  gq.beginTurn('w');
  gq.request('w', { k: 'l', i: gq.pieces.indexOf(wp), x: 3.5, y: 4.45 });
  run(gq, 2);
  assert.equal(gq.st.qte, null, 'no QTE popup in turn-based mode');
});

test('edge captures: outer-rim clicks on corner/edge pieces and wall-sliding kings succeed', () => {
  // 0.34 radius variant: Queen aiming at the upper-right rim of a corner enemy queen must capture it
  const g34 = game({ timing: 'turns', radius: 0.34 });
  place(g34, [['k', 'w', 0.5, 7.5], ['k', 'b', 4.5, 4.5], ['q', 'w', 6.886, 0.535], ['q', 'b', 7.66, 0.34]]);
  const wq34 = g34.pieces[2], bq34 = g34.pieces[3];
  const aCorner = g34.aimAt(wq34, 7.91, 0.09);
  assert.ok(aCorner && aCorner.valid && aCorner.caps.includes(bq34), '0.34 corner queen captured when clicking its outer edge');

  // 0.45 radius variant: same geometry adapted for radius 0.45 (8 - 0.45 = 7.55, edge position ~7.55)
  const g45 = game({ timing: 'turns', radius: 0.45 });
  place(g45, [['k', 'w', 0.5, 7.5], ['k', 'b', 4.5, 4.5], ['q', 'w', 6.786, 0.535], ['q', 'b', 7.55, 0.45]]);
  const wq45 = g45.pieces[2], bq45 = g45.pieces[3];
  const aCorner45 = g45.aimAt(wq45, 7.81, 0.19);
  assert.ok(aCorner45 && aCorner45.valid && aCorner45.caps.includes(bq45), '0.45 corner queen captured when clicking its outer edge');

  // 0.34: King on the right wall aiming slightly outside the cushion slides along the edge and captures cleanly
  place(g34, [['k', 'w', 7.66, 4.5], ['k', 'b', 0.5, 0.5], ['p', 'b', 7.66, 3.3]]);
  const wk34 = g34.pieces[0], bp34 = g34.pieces[2];
  const aWalk34 = g34.aimAt(wk34, 7.68, 3.8);
  assert.ok(aWalk34 && aWalk34.valid && aWalk34.ey < 4.2, '0.34 king on edge slides along wall when pointer nudges outward');
  const aCap34 = g34.aimAt(wk34, 7.91, 3.3);
  assert.ok(aCap34 && aCap34.valid && aCap34.caps.includes(bp34), '0.34 king captures enemy against wall when clicking outer disc');

  // 0.45: King on the right wall with 0.45 radius
  place(g45, [['k', 'w', 7.55, 4.5], ['k', 'b', 0.5, 0.5], ['p', 'b', 7.55, 3.3]]);
  const wk45 = g45.pieces[0], bp45 = g45.pieces[2];
  const aWalk45 = g45.aimAt(wk45, 7.57, 3.8);
  assert.ok(aWalk45 && aWalk45.valid && aWalk45.ey < 4.2, '0.45 king on edge slides along wall when pointer nudges outward');
  const aCap45 = g45.aimAt(wk45, 7.81, 3.3);
  assert.ok(aCap45 && aCap45.valid && aCap45.caps.includes(bp45), '0.45 king captures enemy against wall when clicking outer disc');

  // With aimSpread > 0 (loose aim), a rook near an edge slides along the edge and captures edge pieces (0.34)
  const gl = game({ timing: 'turns', radius: 0.34, aimSpread: 18 });
  place(gl, [['k', 'w', 0.5, 0.5], ['k', 'b', 4.5, 4.5], ['r', 'w', 2.473, 7.66], ['p', 'b', 4.863, 7.66]]);
  const wr = gl.pieces[2], bp2 = gl.pieces[3];
  const aLoose = gl.aimAt(wr, 4.863, 7.91);
  assert.ok(aLoose && aLoose.valid && aLoose.caps.includes(bp2), '0.34 loose-aim rook captures edge pawn when clicking outer rim');

  // With aimSpread > 0 (loose aim), a rook near an edge slides along the edge and captures edge pieces (0.45)
  const gl45 = game({ timing: 'turns', radius: 0.45, aimSpread: 18 });
  place(gl45, [['k', 'w', 0.5, 0.5], ['k', 'b', 4.5, 4.5], ['r', 'w', 2.473, 7.55], ['p', 'b', 4.863, 7.55]]);
  const wr45 = gl45.pieces[2], bp45_2 = gl45.pieces[3];
  const aLoose45 = gl45.aimAt(wr45, 4.863, 7.81);
  assert.ok(aLoose45 && aLoose45.valid && aLoose45.caps.includes(bp45_2), '0.45 loose-aim rook captures edge pawn when clicking outer rim');
});

test('edge captures: knight captures on edge files/ranks even from slightly offset continuous positions', () => {
  const g = game({ timing: 'turns', knightStaysOn: true });
  place(g, [['k', 'w', 0.5, 7.5], ['k', 'b', 0.5, 0.5], ['n', 'w', 5.84, 3.60], ['r', 'b', 7.66, 4.80]]);
  const wn = g.pieces[2], br = g.pieces[3];
  assert.equal(g.reaches(wn, br.x, br.y, null, g.rad(br)), true, 'knight reaches edge rook when jump center stays in [0, 8]');
  const a = g.aimAt(wn, 7.88, 4.80);
  assert.ok(a && a.valid && a.caps.includes(br), 'knight captures edge rook on click');
  assert.equal(g.request('w', { k: 'l', i: 2, x: 7.88, y: 4.80 }).ok, true);
  run(g, 3);
  assert.equal(br.alive, false, 'edge rook captured by knight leap');
});

test('reaches and aimAt agree on edge-of-range pawn strikes and blocked slider paths stay valid up to blocker', () => {
  // 0.34 radius variant (preserves regression values)
  const g = game({ timing: 'turns', radius: 0.34 });
  place(g, [['k', 'w', 4.5, 7.5], ['k', 'b', 4.5, 0.5], ['p', 'w', 1.736, 5.6], ['n', 'b', 0.34, 4.0]]);
  const wp = g.pieces[2], bn = g.pieces[3];
  if (g.reaches(wp, bn.x, bn.y, null, g.rad(bn))) {
    const a = g.aimAt(wp, bn.x, bn.y);
    assert.ok(a && a.valid && a.caps.includes(bn), '0.34 pawn strike succeeds whenever reaches() says true');
  }
  place(g, [['k', 'w', 7.66, 4.5], ['k', 'b', 0.5, 0.5], ['q', 'w', 7.66, 6.5]]);
  const aBlocked = g.aimAt(g.pieces[2], 7.66, 3.3);
  assert.ok(aBlocked && aBlocked.valid && aBlocked.ey < 5.3, '0.34 slider moving along edge up to a friendly blocker stays valid');

  // 0.45 radius variant: edge-of-range adjusted (8 - 0.45 = 7.55)
  const g45 = game({ timing: 'turns', radius: 0.45 });
  place(g45, [['k', 'w', 4.5, 7.5], ['k', 'b', 4.5, 0.5], ['p', 'w', 1.736, 5.6], ['n', 'b', 0.45, 4.0]]);
  const wp45 = g45.pieces[2], bn45 = g45.pieces[3];
  if (g45.reaches(wp45, bn45.x, bn45.y, null, g45.rad(bn45))) {
    const a45 = g45.aimAt(wp45, bn45.x, bn45.y);
    assert.ok(a45 && a45.valid && a45.caps.includes(bn45), '0.45 pawn strike succeeds whenever reaches() says true');
  }
  place(g45, [['k', 'w', 7.56, 4.3], ['k', 'b', 0.5, 0.5], ['q', 'w', 7.56, 6.5]]);
  const aBlocked45 = g45.aimAt(g45.pieces[2], 7.56, 3.3);
  assert.ok(aBlocked45 && aBlocked45.valid && aBlocked45.ey < 5.3, '0.45 slider moving along edge up to a friendly blocker stays valid');
});

test('large and giant piece presets start without overlaps and allow legal tight-clearance requests', () => {
  assert.equal(E.PRESETS.large.radius, 0.45);
  assert.equal(E.PRESETS.giant.radius, 0.48);
  for (const name of ['large', 'giant']) {
    const g = game(E.PRESETS[name]);
    for (let i = 0; i < g.pieces.length; i++) {
      for (let j = i + 1; j < g.pieces.length; j++) {
        const a = g.pieces[i], b = g.pieces[j];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > g.rad(a) + g.rad(b), `${name}: starting pieces must not overlap`);
      }
    }
    let legal = 0;
    for (const p of g.pieces) if (p.side === 'w') {
      for (const a of g.candidates(p)) if (!g.launchError(p, a)) {
        legal++;
        const checkAim = g.aimAt(p, a.ex, a.ey);
        assert.ok(checkAim && checkAim.valid, `${name}: candidate endpoint remains valid via aimAt`);
      }
    }
    assert.ok(legal >= 12, `${name} allows opening launches (${legal})`);
  }
});

// (v4.6) sliders take a piece only by landing on it; aimed short they stop pressed against it; there are no dead spots
function slider(type, list){
  const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }) }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (i, t, side, x, y) => Object.assign(g.pieces[i], { type: t, side, x, y, alive: true, mv: null, air: false, h: 0, rest: 0, cd: 0, moved: true });
  const m = put(0, type, 'w', 0.5, 7.5); put(1, 'k', 'w', 7.5, 7.5); put(2, 'k', 'b', 7.5, 0.5);
  list.forEach(([t, side, x, y], i) => put(3 + i, t, side, x, y));
  const go = a => { g.launch(m, a); for (let i = 0; i < 2000 && g.pieces.some(q => q.alive && q.mv); i++) g.physics(1/60); };
  return { g, m, go, other: g.pieces[3] };
}
test('a rook aimed just short of a piece in its way stops pressed against it and takes nothing', () => {
  const { g, m, go, other } = slider('r', [['n', 'b', 0.5, 3.5]]);
  const a = g.aimAt(m, 0.5, 4.2);
  assert.ok(a.valid);
  assert.equal(a.caps.length, 0, 'close is not a capture');
  assert.ok(Math.abs(a.ey - (3.5 + 2 * g.rad(other))) < .05, 'it stops pressed right against the knight');
  go(a);
  assert.ok(other.alive, 'the knight is still there');
  assert.ok(Math.abs(m.y - a.ey) < .03, 'and the rook ends where the preview showed');
});
test('a rook takes a piece only by landing on it (or aiming through it), and never slides past it', () => {
  let s = slider('r', [['n', 'b', 0.5, 3.5]]);
  let a = s.g.aimAt(s.m, 0.5, 3.6);
  assert.deepEqual(a.caps, [s.other], 'landing on the knight takes it');
  a = s.g.aimAt(s.m, 0.5, 1);
  assert.deepEqual(a.caps, [s.other], 'aimed past it, the rook stops on it and takes it');
  assert.ok(Math.abs(a.ey - 3.5) < .03, 'and goes no further');
  s.go(a); assert.ok(!s.other.alive);
  s = slider('r', [['n', 'w', 0.5, 3.5]]);
  a = s.g.aimAt(s.m, 0.5, 1);
  assert.equal(a.caps.length, 0);
  assert.ok(a.ey > 4.3, 'its own piece blocks it: no slipping past');
  for (const t of ['b', 'q']){
    s = slider(t, [['n', 'b', 3.5, 4.5]]);
    a = s.g.aimAt(s.m, 3.0, 5.0);
    assert.equal(a.caps.length, 0, t + ': aimed short on a diagonal, no capture');
    a = s.g.aimAt(s.m, 3.5, 4.5);
    assert.deepEqual(a.caps, [s.other], t + ': landing on it takes it');
  }
});
test('no dead spots: a rook aimed anywhere beside a piece it only brushes lands at the nearest open spot', () => {
  const { g, m, other } = slider('r', [['n', 'b', 1.1, 3.5]]);
  for (let ty = 6.9; ty >= 1; ty -= .05){
    const a = g.aimAt(m, 0.5, ty);
    assert.ok(a && a.valid, 'aim ' + ty.toFixed(2) + ' is allowed');
    assert.equal(a.caps.length, 0, 'a brush never captures');
    assert.ok(Math.hypot(a.ex - other.x, a.ey - other.y) >= 2 * g.rad(other) - 1e-6, 'it never rests on top of the knight');
    assert.ok(Math.abs(a.ey - ty) < .7, 'aim ' + ty.toFixed(2) + ' lands near the aim, not back at the start');
  }
});
