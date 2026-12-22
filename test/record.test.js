// The game record: notation, positions as text, and games rebuilt exactly as the server played them.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine/engine.js'), P = require('../engine/puzzles.js'), AI = require('../engine/ai.js'), R = require('../site/record.js'), { replay } = require('../server/live.js');

// two computers play on the real engine; what comes back is what the server would have stored
function played(mode, seed, most){
  const params = E.cleanParams({ timing: mode }), g = E.createGame({ params, seed }), moves = [], mem = { w: { recent: [] }, b: { recent: [] } }, next = { w: 0, b: 20 };
  g.setup(); g.st.running = true; g.st.count = 3;
  const log = (s, r) => { if (g.request(s, r).ok){ moves.push({ t: g.st.tick, s, r }); return true; } return false; };
  while (!g.st.over && g.st.tick < 60 * 300){
    if (g.st.count <= 0) for (const s of ['w', 'b']){
      if (moves.length >= most){ g.resign ? g.resign(s) : g.end(s === 'w' ? 'b' : 'w', 'resigned'); moves.push({ t: g.st.tick, s, r: { k: 'resign', reason: 'resigned' } }); break; }
      if (g.turns()){ if (g.st.turn !== s || g.st.phase !== 'aim') continue; const a = AI.chooseBestTurnMove(E, g, s, 'easy', mem[s]).best; if (a) log(s, { k: 'l', i: g.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: 1 }); }
      else if (g.st.tick >= next[s]){ next[s] = g.st.tick + 45; const a = AI.decideRealtime(E, g, s, 'normal', mem[s]); if (a) log(s, { k: 'l', i: g.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: +(a.boost || 1).toFixed(2) }); }
    }
    if (g.st.over) break; g.update(E.TICK); g.fadeMsg(E.TICK);
  }
  return { game: g, id: 'x' + seed, mode, white: { username: 'Ann' }, black: { username: 'Ben' }, winner: g.st.over, reason: g.st.reason, params, seed, countdown: 3, ticks: g.st.tick, moves, started_at: 1766000000000 };
}
const run = (pos, m) => { const g = R.gameAt(E, P, pos), r = P.play(E, g, pos.turn, m); assert.ok(r.ok, r.error); P.runToRest(E, g); return g; };

test('spots and positions as text, both ways', () => {
  assert.equal(R.spot(4.5, 4.5), 'e4'); assert.equal(R.spot(4.7, 4.7), 'e4.73'); assert.equal(R.spot(0.5, 7.5), 'a1');
  const at = R.parseSpot('e4.73'); assert.ok(Math.hypot(at[0] - 4.75, at[1] - 4.65) < .09, String(at));
  const start = R.startPos(); assert.equal(start.pieces.length, 32);
  assert.deepEqual(R.parsePos(R.posText(start)), start);
  assert.equal(R.posError(E, P, start), '');
  for (const bad of ['', 'x', 'w-', 'w-K45007500', '<script>', 'w-' + 'K45007500'.repeat(60)]) assert.equal(R.parsePos(bad) && R.posError(E, P, R.parsePos(bad)) === '', bad === '' ? null : R.parsePos(bad) ? false : null, bad.slice(0, 20));
});

for (const [mode, seed, most] of [['turns', 1, 24], ['realtime', 4, 24]]) test(`a ${mode} game is rebuilt launch for launch, and so is its file`, () => {
  const g = played(mode, seed, most), rec = R.fromServer(E, P, g), n = g.moves.filter(m => m.r.k === 'l').length;
  assert.ok(n >= 12); assert.equal(rec.plies.length + rec.unseen, n); assert.ok(rec.unseen <= 1, 'only a launch in the very last instant is left out'); assert.ok(rec.plies.every(q => q.san && q.to));
  const end = replay(g); // the server's own replay
  const last = rec.pos[rec.pos.length - 1].pieces, was = (end.game || end).pieces || g.game.pieces;
  was.forEach((p, i) => { assert.equal(!!last[i][4], p.alive, 'piece ' + i); if (p.alive && mode === 'turns') assert.ok(Math.hypot(last[i][2] - p.x, last[i][3] - p.y) < .01, 'piece ' + i); });
  const text = R.toText(rec, 'https://example.test'), back = R.parseText(E, P, text);
  assert.equal(R.movesText(back), R.movesText(rec)); assert.match(text, /Ann/);
  assert.throws(() => R.parseText(E, P, 'hello')); assert.throws(() => R.parseText(E, P, text.replace(/"i":\d+/, '"i":99')));
});

test('a checkmate in one is found and is one; a quiet start has none', () => {
  const pos = R.parsePos('w-K45007500k65000500p55001500_p65001500_p75001500_R05007500_'), all = it => { let r; do r = it.next(); while (!r.done); return r.value; };
  assert.equal(R.posError(E, P, pos), '');
  const m = all(R.mateSearch(E, P, pos, {})); assert.ok(m); assert.match(m.san, /#$/);
  const g = run(pos, m); assert.equal(g.st.over, 'w'); assert.match(g.st.reason, /^Checkmate/);
  assert.equal(all(R.mateSearch(E, P, R.startPos(), {})), null);
  assert.equal(R.winningTake(E, P, R.startPos(), {}), null);
});
