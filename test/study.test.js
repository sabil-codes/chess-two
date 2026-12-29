// Training on your own games, player statistics, choices for a game, and clocks for unrated challenges.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../engine/engine.js'), P = require('../engine/puzzles.js'), R = require('../site/record.js'), T = require('../site/train.js');
const { createApp } = require('../server/app.js'), { recordGame } = require('../server/ratings.js'), { build, kindOf, endingOf } = require('../server/stats.js'), { CLOCKS } = require('../server/social.js');

// a record with one launch: White moves the king and leaves the back-row mate alone
const MATE = 'w-K45007500k65000500p55001500_p65001500_p75001500_R05007500_', TAKE = 'w-K45007500k05000500q55004500R55007000';
function one(text, move){ const pos = R.parsePos(text), g = R.gameAt(E, P, pos); assert.equal(R.posError(E, P, pos), ''); const from = [g.pieces[move.i].x, g.pieces[move.i].y]; assert.ok(P.play(E, g, 'w', move).ok); P.runToRest(E, g);
  const q = g.pieces[move.i], ply = { side: 'w', i: move.i, type: q.type, from, to: [q.x, q.y], caps: [], clock: { w: 300, b: 300 } }; ply.san = R.sanOf(E, P, ply, pos, {});
  return { mode: 'turns', params: E.cleanParams({ timing: 'turns' }), reason: 'Black resigned', winner: 'w', plies: [ply], pos: [pos, R.grab(g.pieces, g.st.turn)], white: { name: 'Ann' }, black: { name: 'Ben' } }; }
const study = rec => { const it = R.study(E, P, rec); let r; do r = it.next(); while (!r.done); return r.value.moments; };

test('a passed-up mate and a passed-up capture become positions, and only the right launch solves them', () => {
  for (const [text, kind, wrong] of [[MATE, 'missed', { i: 0, x: 3.5, y: 7.5 }], [TAKE, 'chance', { i: 0, x: 3.5, y: 7.5 }]]){
    const rec = one(text, wrong), m = study(rec), about = { key: 's1', vs: 'Ben', date: 1 }, [d, ...more] = T.drillsOf(E, P, R, rec, m, 'w', about);
    assert.ok(d, kind + ': ' + JSON.stringify(m.map(q => q.kind))); assert.equal(more.length, 0); assert.equal(d.kind, kind); assert.equal(d.params, undefined, 'the usual rules are not stored');
    assert.deepEqual(T.drillsOf(E, P, R, rec, m, 'b', about), [], 'the other side is not asked about it');
    for (const [move, ok] of [[d.a, true], [wrong, false]]){ const g = R.gameAt(E, P, R.parsePos(d.pos)), was = P.cloneGame(E, g); assert.ok(P.play(E, g, 'w', move).ok); P.runToRest(E, g); assert.equal(T.judge(E, P, R, d, was, g, move.i).ok, ok, kind); }
  }
});

test('a solved position returns after 1, 3, 7 and 21 days and is then learned; a miss starts it over', () => {
  const DAY = 864e5, d = { level: 0, due: 0, kind: 'missed', size: 0 }; let now = 0;
  assert.equal(T.ready([d], now).length, 1);
  for (const wait of [1, 3, 7, 21]){ T.mark(d, true, now); assert.equal(d.due, now + wait * DAY); assert.equal(T.ready([d], d.due - 1).length, 0); now = d.due; assert.equal(T.ready([d], now).length, 1); }
  T.mark(d, true, now); assert.ok(d.done); assert.equal(T.ready([d], now + 999 * DAY).length, 0); JSON.parse(JSON.stringify(d));
  const e = { level: 3, due: 0 }; T.mark(e, false, 0); assert.equal(e.level, 0); assert.equal(e.due, DAY);
});

test('statistics count what was played', async () => {
  assert.deepEqual(['Checkmate: x', 'White resigned', 'Black ran out of time'].map(endingOf), ['mate', 'resign', 'time']);
  const g0 = E.createGame({ params: E.cleanParams({}), seed: 1 }); g0.setup(); g0.pieces.forEach((p, i) => assert.equal(kindOf(i), p.type, 'piece ' + i));
  const a = createApp({ dbPath: ':memory:' }), srv = http.createServer(a.app); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const ids = {}; for (const n of ['ann', 'ben']){ const r = await fetch(base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: n, password: 'longenough' }) }); assert.equal(r.status, 201); ids[n] = a.db.prepare('SELECT id FROM users WHERE username = ?').get(n).id; }
  const knight = g0.pieces.findIndex(p => p.type === 'n' && p.side === 'w' && p.x > 4), pawn = g0.pieces.findIndex(p => p.type === 'p' && p.side === 'b');
  const save = (n, w, b, winner, reason, rated = true) => recordGame(a.db, { id: 'g' + n, mode: 'turns', rated, white: { id: ids[w], username: w }, black: { id: ids[b], username: b }, winner, reason, rulesVersion: 1, params: g0.P, seed: 1, countdown: 3, ticks: 100,
    moves: [{ t: 1, s: 'w', r: { k: 'l', i: knight, x: 5.5, y: 5.5, b: 1 } }, { t: 9, s: 'b', r: { k: 'l', i: pawn, x: g0.pieces[pawn].x, y: 3.5, b: 1 } }, { t: 20, s: 'w', r: { k: 'resign' } }], startedAt: n * 1e6, endedAt: n * 1e6 + 120000 });
  save(1, 'ann', 'ben', 'w', 'Checkmate: x'); save(2, 'ann', 'ben', 'w', 'Black resigned'); save(3, 'ben', 'ann', 'w', 'Black ran out of time'); save(4, 'ann', 'ben', 'draw', 'Draw', false);
  const r = await fetch(base + '/api/stats/ANN'), d = await r.json(); assert.equal(r.status, 200);
  assert.deepEqual(d.total, { w: 2, d: 1, l: 1 }); assert.deepEqual(d.white, { w: 2, d: 1, l: 0 }); assert.deepEqual(d.won, { mate: 1, resign: 1 }); assert.deepEqual(d.lost, { time: 1 });
  assert.equal(d.streak, 2); assert.equal(d.series.length, 3, 'the unrated game is not on the rating graph'); assert.equal(d.performance, null, 'too few games to say'); assert.equal(Math.round(d.minutes), 2);
  assert.deepEqual(d.pieces, { n: 3, p: 1 }); assert.equal(d.first[0].name, 'Nf3'); assert.equal(d.first[0].n, 3); assert.equal(d.opponents[0].name, 'ben');
  assert.doesNotMatch(JSON.stringify(d), /is_bot|pass_hash/);
  assert.equal((await (await fetch(base + '/api/stats/ann?mode=realtime')).json()).counted, 0);
  assert.equal((await fetch(base + '/api/stats/nobody-here')).status, 404);
  assert.equal(build([], 1, 'turns').launches, 0);
  srv.close(); srv.closeAllConnections();
});

test('choices for a game: only known ones count, and a shuffled row is a legal one', () => {
  const load = search => { const window = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../site/game-setup.js'), 'utf8'), { window, location: { search }, URLSearchParams, document: { getElementById: () => null } }); return window.SquarelessGameSetup; };
  const S = load('?clock=10%2B5&side=b&start=give-q'); assert.ok(S.any); assert.deepEqual({ ...S.rules() }, { clockMin: 10, increment: 5 }); assert.equal(S.side(true), 'b'); assert.equal(S.side(false), 'w');
  const N = load('?clock=constructor&side=x&start=__proto__'); assert.ok(!N.any); assert.deepEqual({ ...N.rules() }, {}); assert.equal(N.side(true), 'w');
  for (let k = 0; k < 200; k++){ const row = [...S.row()], b = row.flatMap((t, i) => t === 'b' ? [i] : []), r = row.flatMap((t, i) => t === 'r' ? [i] : []), king = row.indexOf('k'); assert.equal([...row].sort().join(''), 'bbknnqrr'); assert.equal((b[0] + b[1]) % 2, 1); assert.ok(r[0] < king && king < r[1]); }
  for (const c of Object.keys(CLOCKS)) assert.ok(Object.hasOwn(S.CLOCKS, c), 'the same clocks online: ' + c);
});
