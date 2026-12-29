// The weekly boss: the health bar's maths, whole weeks played by few and by many people, rewards paid once, games judged by
// the server only, and the bosses themselves (line-ups, lines, pictures, 3D heads, boards).
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const { openDb } = require('../server/db.js');
const { createApp } = require('../server/app.js');
const X = require('../server/boss.js');
const B = require('../site/bosses.js');
const BOARDS = require('../site/boards.js');
const PERKS = require('../site/perks.js');

const HOUR = 3600e3, DAY = 24 * HOUR;
function rng(s){ return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// a site with n people, a clock the test moves, and games that end the way the test says
function site(n, bots = 0){
  const db = openDb(':memory:'), t = { db, now: X.startsAt(X.FIRST) + HOUR, seq: 0 };
  t.boss = X.createBoss(db, { now: () => t.now });
  for (let i = 1; i <= n + bots; i++) db.prepare("INSERT INTO users (id, username, pass_hash, is_bot, created_at) VALUES (?, ?, 'x', ?, 0)").run(i, 'player' + i, i > n ? 1 : 0);
  t.rec = (uid, winner, o = {}) => { const g = t.boss.begin({ id: uid }), move = s => ({ s, r: { k: 'l' } });
    return { id: o.id || 'g' + ++t.seq, white: { id: uid }, black: { id: 'boss:x' }, winner, startedAt: t.now - 5 * 60e3, endedAt: t.now, moves: o.moves || [move('w'), move('b'), move('w'), move('b')], boss: { week: o.week || g.week, phase: g.phase, took: o.took || 0 } }; };
  t.play = (uid, winner, o) => t.boss.finish(t.rec(uid, winner, o));
  t.coins = uid => db.prepare('SELECT coins FROM users WHERE id = ?').get(uid).coins;
  t.owns = (uid, perk) => !!db.prepare('SELECT 1 FROM owned_perks WHERE user_id = ? AND perk_id = ?').get(uid, perk);
  t.stop = () => t.boss.close();
  return t;
}

// One week of n people who each play on a few days, a few games at a time, and win as often as their own skill says.
function playWeek(t, n, seed, k, wk = 0){
  const r = rng(seed), week = X.weekKey(wk), from = X.startsAt(week), games = [];
  for (let i = 1; i <= n; i++){
    const skill = k.lo + r() * (k.hi - k.lo); let any = false;
    for (let d = 0; d < 7; d++) if (r() < k.days / 7 || (d === 6 && !any)){
      any = true; let at = from + d * DAY + r() * 20 * HOUR;
      for (let g = 1 + Math.floor(r() * k.games); g > 0; g--) games.push([at += 10 * 60e3, i, r() < skill, Math.floor(r() * 24)]);
    }
  }
  games.sort((a, b) => a[0] - b[0]);
  let sum = 0, low = 1, phase = 0;
  for (const [at, uid, won, took] of games){
    t.now = at;
    const out = t.boss.finish(Object.assign(t.rec(uid, won ? 'w' : 'b', { took }), { startedAt: at - 9 * 60e3 }));
    sum += out.damage;
    const S = t.boss.state(week);
    assert.equal(S.done, sum, 'the bar shows exactly the health that real games took');
    assert.ok(S.left >= 0 && S.left <= S.max); assert.ok(S.w.phase >= phase, 'a round never goes back'); phase = S.w.phase;
    low = Math.min(low, S.left / S.max);
  }
  t.now = X.endsAt(week) - 1;
  const S = t.boss.state(week);
  return { week, max: S.max, left: S.left, low, fighters: S.fighters, games: games.length, day: S.w.beaten_at ? (S.w.beaten_at - from) / DAY : null };
}
const CASUAL = { lo: .15, hi: .6, days: 2, games: 3 }, KEEN = { lo: .3, hi: .75, days: 4, games: 4 }, NEW = { lo: 0, hi: .1, days: 2, games: 3 };

test('health: grows with the people fighting, and nobody can finish it alone in one day', () => {
  assert.equal(X.winsFor(1), X.MIN_WINS); assert.ok(X.MIN_WINS > X.WINS_A_DAY);
  let last = 0;
  for (let n = 1; n <= 5000; n++){
    const w = X.winsFor(n); assert.ok(w >= last); last = w;
    if (n > 1) assert.ok(w <= 2 * n && w >= n, n + ' people need between one and two wins each: ' + w);
  }
  assert.deepEqual([100, 67, 66, 34, 33, 0].map(l => X.phaseAt(l, 100)), [0, 0, 1, 1, 2, 2]);
  assert.equal(X.coinsFor(true, 50), 120); assert.equal(X.coinsFor(false, 50), 20);
});

test('the week: Monday to Monday on the site\u2019s own day, the bosses take turns', () => {
  const t0 = Date.UTC(2026, 11, 21, 5); // Monday 05:00 UTC
  assert.equal(X.startsAt(X.FIRST), t0); assert.equal(X.endsAt(X.FIRST), t0 + 7 * DAY);
  assert.equal(X.weekOf(t0), '2026-12-21'); assert.equal(X.weekOf(t0 + 7 * DAY - 1), '2026-12-21'); assert.equal(X.weekOf(t0 + 7 * DAY), '2026-12-28');
  const six = [0, 1, 2, 3, 4, 5].map(i => X.bossFor(X.weekKey(i)).id);
  assert.deepEqual(six, B.BOSSES.map(b => b.id)); assert.equal(X.bossFor(X.weekKey(6)).id, six[0]);
  assert.ok(X.bossFor(X.weekKey(-1)), 'a clock before the first week still has a boss');
});

test('simulated weeks, few players: one, two, three or eight people can beat it', () => {
  const beaten = (n, k) => { let c = 0; for (let s = 0; s < 12; s++){ const t = site(n), w = playWeek(t, n, s * 31 + n, k); if (w.day !== null) c++; t.stop(); } return c; };
  assert.ok(beaten(1, KEEN) >= 3, 'one keen player, alone on the site, often enough');
  assert.ok(beaten(2, KEEN) >= 8); assert.ok(beaten(3, KEEN) >= 10); assert.ok(beaten(8, KEEN) === 12);
  assert.ok(beaten(8, CASUAL) >= 5, 'eight casual players, about every other week or better');
  assert.ok(beaten(1, NEW) === 0 && beaten(3, NEW) === 0, 'and it is still a boss');
});

test('simulated weeks, many players: hundreds need days, not minutes, and still win', () => {
  for (const [n, seed] of [[100, 5], [400, 6]]){
    const t = site(n), first = playWeek(t, n, seed, CASUAL, 0), second = playWeek(t, n, seed + 1, CASUAL, 1);
    for (const w of [first, second]){
      assert.ok(w.day !== null, `${n} people beat it: ${w.left} of ${w.max} left`);
      assert.ok(w.day > 1.5, `${n} people: it lasted ${w.day.toFixed(2)} days`);
      assert.ok(w.fighters > n * .5); assert.ok(w.max <= X.hpFor(w.fighters));
    }
    assert.equal(t.db.prepare('SELECT floor FROM boss_weeks WHERE week = ?').get(second.week).floor, Math.ceil(first.fighters * .5), 'the second boss is measured for half of last week\u2019s fighters from the start');
    t.stop();
  }
  // even a site full of strong players gets more than the first few hours out of it once there is a week to measure
  const t = site(150); playWeek(t, 150, 9, KEEN, 0); const w = playWeek(t, 150, 10, KEEN, 1); assert.ok(w.day > .5, 'day ' + w.day); t.stop();
});

test('the first two people on a small site can\u2019t end it before the others have had a go', () => {
  const t = site(7); playWeek(t, 7, 4, CASUAL, 0); t.now = X.startsAt(X.weekKey(1)) + HOUR;
  for (let i = 0; i < 6; i++) t.play(i % 2 + 1, 'w');
  assert.ok(t.boss.state(X.weekKey(1)).left > 0); t.stop();
  const a = site(2); for (let i = 0; i < 4; i++) a.play(i % 2 + 1, 'w'); assert.ok(a.boss.state(X.FIRST).left > 0, 'nor in the very first week'); a.stop();
});

test('a week nobody can win: it escapes, everyone who hurt it gets a few Coins and no board', async () => {
  const n = 40, t = site(n), w = playWeek(t, n, 3, NEW), boss = X.bossFor(w.week);
  assert.equal(w.day, null); assert.ok(w.left > 0 && w.fighters > 5, 'losses that took pieces still hurt it');
  const fought = t.db.prepare('SELECT user_id AS id FROM boss_fighters WHERE week = ?').all(w.week).map(f => f.id);
  const before = fought.map(t.coins);
  t.now = X.endsAt(w.week) + 30 * 60e3; t.boss.settle(); await t.boss.paid;
  assert.deepEqual(fought.map(t.coins), before, 'not while a last game may still be going');
  t.now = X.endsAt(w.week) + HOUR; t.boss.settle(); await t.boss.paid; t.boss.settle(); await t.boss.paid;
  assert.deepEqual(fought.map(t.coins), before.map(c => c + X.COINS.escaped), 'paid once');
  assert.ok(fought.every(id => !t.owns(id, 'board-' + boss.board)));
  const v = t.boss.view(fought[0]); assert.equal(v.past[0].beaten, false); assert.equal(v.past[0].left, w.left); assert.equal(v.reward.beaten, false); assert.equal(v.hp.left, v.hp.max, 'the next one starts whole');
  t.stop();
});

test('hits: three a day count, scratches once a day, and quick or empty games never do', () => {
  const t = site(60); for (let i = 2; i <= 40; i++) t.play(i, 'b', { took: 9 }); // a bar long enough to measure on
  assert.deepEqual([1, 2, 3, 4].map(() => t.play(1, 'w').kind), ['hit', 'hit', 'hit', 'none']);
  assert.equal(t.boss.after(1).why, 'limit');
  assert.equal(t.play(1, 'b', { took: 9 }).damage, X.SCRATCH); assert.equal(t.play(1, 'draw', { took: 30 }).why, 'scratched');
  assert.equal(t.play(41, 'b', { took: X.SCRATCH_TOOK - 1 }).why, 'light');
  const w = { s: 'w', r: { k: 'l' } }, b = { s: 'b', r: { k: 'l' } };
  assert.equal(t.play(41, 'w', { moves: [w, b, { s: 'b', r: { k: 'resign' } }] }).why, 'short', 'one launch is not a game');
  t.now += DAY; assert.equal(t.play(1, 'w').kind, 'hit', 'the count starts again with the site\u2019s day');
  assert.equal(t.boss.view(1).me.damage, 4 * X.HIT + X.SCRATCH);
  t.stop();
});

test('people: losing never makes it harder, simulated players never count, one game is one game', () => {
  const t = site(30, 5), max = () => t.boss.state(X.FIRST).max, m0 = max();
  for (let i = 1; i <= 30; i++) t.play(i, 'b', { took: 3 });
  assert.equal(max(), m0); assert.equal(t.boss.view(1).games, 30, 'their games are still shown as games');
  for (let i = 31; i <= 35; i++) assert.equal(t.play(i, 'w'), null);
  assert.equal(t.boss.view(null).games, 30); assert.equal(t.boss.view(null).fighters, 0); assert.deepEqual(t.boss.view(null).top, []);
  assert.equal(t.play(1, 'w', { id: 'same' }).damage, X.HIT); assert.equal(t.play(1, 'w', { id: 'same' }), null);
  assert.equal(t.boss.state(X.FIRST).done, X.HIT);
  t.stop();
});

test('the last day: a newcomer only ever helps', () => {
  const t = site(20); for (let i = 1; i <= 8; i++) t.play(i, 'b', { took: 9 });
  const S0 = t.boss.state(X.FIRST); t.now = X.endsAt(X.FIRST) - DAY - 1; t.play(9, 'w'); const S1 = t.boss.state(X.FIRST);
  assert.ok(S1.max > S0.max); assert.equal(t.boss.view(null).growing, true);
  t.now += 2; for (let i = 10; i <= 15; i++) t.play(i, 'b', { took: 9 });
  const S2 = t.boss.state(X.FIRST); assert.equal(S2.max, S1.max); assert.ok(S2.left < S1.left); assert.equal(t.boss.view(null).growing, false);
  t.stop();
});

test('beaten: a board and Coins for everyone who hurt it, once, and for whoever beats it later that week', async () => {
  const t = site(6), wins = X.winsFor(3), board = 'board-' + X.bossFor(X.FIRST).board;
  const start = [1, 2, 3, 4, 5, 6].map(t.coins);
  t.play(3, 'b', { took: 9 }); let left = 1, k = 0, out;
  while (left){ out = t.play(k % 2 + 1, 'w'); left = t.boss.state(X.FIRST).left; if (++k % 4 === 0) t.now += DAY; assert.ok(k < 20); }
  assert.ok(out.beaten); assert.ok(k <= wins); assert.equal(t.boss.after((k - 1) % 2 + 1).finisher, true);
  await t.boss.paid; const paid = [1, 2, 3, 4, 5, 6].map((id, i) => t.coins(id) - start[i]);
  assert.ok(paid[0] >= 80 && paid[1] >= 80); assert.equal(paid[2], X.COINS.beaten, 'a scratch is enough'); assert.deepEqual(paid.slice(3), [0, 0, 0]);
  assert.deepEqual([1, 2, 3, 4].map(id => t.owns(id, board)), [true, true, true, false]);
  assert.equal(t.play(4, 'b', { took: 30 }).why, 'fallen'); assert.equal(t.play(4, 'w').kind, 'late'); assert.equal(t.play(4, 'w').why, 'fallen'); await t.boss.paid;
  assert.ok(t.owns(4, board)); assert.equal(t.coins(4) - start[3], X.COINS.beaten);
  assert.equal(t.boss.state(X.FIRST).done, t.boss.state(X.FIRST).max, 'a late win takes no health it did not have');
  const v = t.boss.view(1); assert.equal(v.reward.board, X.bossFor(X.FIRST).board); assert.equal(v.reward.coins, paid[0]); t.boss.settle(); t.boss.pay(X.FIRST, 1); await t.boss.paid;
  assert.equal(t.coins(1) - start[0], paid[0]);
  // a game begun before the week ended may finish within the hour, and one that comes later changes nothing
  t.now = X.endsAt(X.FIRST) + 30 * 60e3; assert.equal(t.play(5, 'w', { week: X.FIRST }).kind, 'late'); t.now += HOUR; assert.equal(t.play(6, 'w', { week: X.FIRST }).why, 'over');
  t.stop();
});

test('closing an account keeps the health the site took', () => {
  const t = site(5); t.play(1, 'w'); t.play(2, 'w'); const S = t.boss.state(X.FIRST);
  t.db.prepare('DELETE FROM users WHERE id = 1').run(); assert.equal(t.boss.state(X.FIRST).done, S.done); assert.equal(t.boss.view(2).wins, 2); t.stop();
});

// ---- the bosses ----
test('bosses: six of them, fair line-ups the rules accept, levels the computer already has', () => {
  assert.equal(B.BOSSES.length, 6); assert.equal(new Set(B.BOSSES.map(b => b.id)).size, 6);
  const POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  for (const b of B.BOSSES){
    assert.equal(b.phases.length, 3, b.id); assert.equal(b.lines.arrive.length, 3);
    let last = Infinity;
    b.phases.forEach((ph, i) => {
      const what = `${b.id} round ${i + 1}`; assert.ok(['easy', 'normal', 'hard'].includes(ph.level), what);
      const g = E.createGame({ params: E.cleanParams({ timing: b.mode }), seed: 7 }); B.place(g, b, i); g.st.running = true; g.st.count = 0;
      const plain = E.createGame({ params: E.cleanParams({ timing: b.mode }), seed: 7 }); if (plain.pieces.length === 0) plain.setup();
      const spot = p => [p.type, p.x, p.y].join(), white = q => q.pieces.filter(p => p.side === 'w').map(spot).sort();
      assert.deepEqual(white(g), white(plain), what + ': you always have the normal army');
      const foe = g.pieces.filter(p => p.side === 'b'); assert.equal(foe.filter(p => p.type === 'k').length, 1, what);
      for (const p of foe) assert.ok(p.x > .3 && p.x < 7.7 && p.y > .3 && p.y < 3, what + ' stays on its side of the board');
      for (const p of g.pieces) for (const q of g.pieces) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > .8, what + ': two pieces overlap');
      const pts = foe.reduce((n, p) => n + POINTS[p.type], 0); assert.ok(pts < last, what + ' is weaker than the round before'); last = pts;
      const opts = g.pieces.filter(p => p.side === 'w').flatMap(p => g.candidates(p).filter(a => !g.launchError(p, a)));
      assert.ok(opts.length > 10, what); assert.ok(!opts.some(a => (a.caps || []).some(c => (c.type || (c.p && c.p.type)) === 'k')), what + ': no king in danger at the start');
      if (b.mode === 'turns') assert.ok(AI.chooseBestTurnMove(E, g, 'w', 'easy', { recent: [] }).best, what + ' can be played');
    });
  }
});

test('bosses: their lines are short, say they are the computer, and name nobody real', () => {
  const REAL = /magnus|carlsen|hikaru|nakamura|niemann|kramnik|kasparov|fischer|chess\.com|lichess|fide|marvel|disney|nintendo|pokemon/i;
  for (const b of B.BOSSES){
    const all = [];
    for (const [k, v] of Object.entries(b.lines)) for (const l of [].concat(v)){
      all.push(l); assert.ok(l.length <= 110, `${b.id}.${k}: ${l}`); assert.doesNotMatch(l, /\u2014|\bhuman\b|real person/i, l);
      if (k === 'honest') assert.match(l, /I am the computer/);
    }
    assert.equal(new Set(all).size, all.length, b.id + ' repeats itself'); assert.doesNotMatch(JSON.stringify(b), REAL);
    for (const k of ['opening', 'capture', 'hurt', 'queen_loss', 'multi_capture', 'chat', 'win', 'lose']) assert.ok(b.lines[k].length, b.id + '.' + k);
  }
});

test('bosses: each has a picture for every round, a 3D head, and a board that is never sold', () => {
  const ART = require('../site/boss-art.js'), H = require('../site/boss3d.js');
  for (const b of B.BOSSES){
    const pics = [0, 1, 2, 3].map(ph => ART.svg(b.id, { phase: ph, label: b.name }));
    assert.equal(new Set(pics).size, 4, b.id + ' looks different in every round'); for (const s of pics) assert.doesNotMatch(s, /NaN|undefined/);
    assert.ok(H.ids.includes(b.id));
    const board = BOARDS.map[b.board], perk = PERKS.perkMap['board-' + b.board];
    assert.ok(board && board.boss === b.id && board.price === 0); assert.ok(perk && perk.boss === b.id && perk.price === 0);
  }
  for (const p of PERKS.PERKS) if (p.kind === 'bundle') assert.ok(!p.items.some(i => PERKS.perkMap[i] && PERKS.perkMap[i].boss), p.id);
});

// ---- on a running server ----
async function start(){
  const a = createApp({ dbPath: ':memory:', community: false, live: { speed: 30, countdown: 0, disconnectMs: 300 } }), server = http.createServer(a.app); a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
  const guest = async () => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], me = await r.json();
    const call = async (method, url, body) => { const q = await fetch(base + url, { method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }); return { status: q.status, json: await q.json().catch(() => null) }; };
    return { cookie, me, get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) }; };
  const socket = g => new Promise((ok, bad) => { const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie: g.cookie } }); ws.inbox = [];
    ws.on('message', d => ws.inbox.push(JSON.parse(d))); ws.on('open', () => ok(ws)); ws.on('error', bad); });
  return { ...a, base, guest, socket, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
const until = async (f, ms = 20000) => { const t0 = Date.now(); for (;;){ const x = await f(); if (x) return x; if (Date.now() - t0 > ms) throw new Error('timed out'); await new Promise(r => setTimeout(r, 15)); } };

test('a real boss game: the server plays it, chats honestly, judges it, and a page can\u2019t claim a win', async () => {
  const t = await start(), g = await t.guest(), ws = await t.socket(g), got = k => ws.inbox.find(m => m.t === k), say = m => ws.send(JSON.stringify(m));
  try {
    const before = (await g.get('/api/boss')).json; assert.equal(before.hp.left, before.hp.max); assert.equal(before.games, 0);
    // nothing a page can post makes a win
    for (const [u, b] of [['/api/boss', { win: true }], ['/api/boss/win', {}], ['/api/boss/after', { result: 'win' }], ['/api/boss/finish', { winner: 'w' }]]) assert.equal((await g.post(u, b)).status, 404, u);
    say({ t: 'boss' }); const info = (await until(() => got('start'))).game, G = t.live.games.get(info.id), B1 = B.map[before.boss];
    assert.equal(info.side, 'w'); assert.equal(info.rated, false); assert.equal(info.black.username, B1.name); assert.equal(info.black.elo, null); assert.deepEqual(info.boss, { id: B1.id, phase: 0, week: before.week }); assert.equal(info.buddies.b.boss, B1.id);
    assert.ok(!(await g.get('/api/presence')).json.games.some(x => x.b.username === B1.name || x.a.username === B1.name), 'the boss is not shown as a person playing');
    say({ t: 'over', result: { winner: 'w' } }); say({ t: 'win' }); say({ t: 'boss' });
    await until(() => ws.inbox.some(m => m.t === 'error' && /already have a game/.test(m.error))); assert.equal(G.done, false);
    say({ t: 'chat', text: 'are you a bot?' }); await until(() => ws.inbox.some(m => m.t === 'chat' && m.side === 'b' && m.text === B1.lines.honest[0]));
    // play it: your side gets the strong computer's launches here, the boss keeps only its king and pawns
    const foe = G.game.pieces.filter(p => p.side === 'b' && p.type !== 'k' && p.type !== 'p'); foe.forEach(p => { p.alive = false; });
    const mind = { recent: [] }; let sent = -1;
    await until(() => { if (got('over')) return true; const x = G.game;
      if (x.st.turn === 'w' && x.st.phase === 'aim' && !x.st.over && sent !== G.moves.length){ sent = G.moves.length; const v = AI.chooseBestTurnMove(E, x, 'w', 'normal', mind).best; if (v) say({ t: 'req', k: 'l', i: x.pieces.indexOf(v.p), x: v.ex, y: v.ey, b: 1 }); } return false; }, 60000);
    assert.equal(got('over').result.winner, 'w', JSON.stringify(got('over').result));
    const a = await until(async () => { const r = await g.get('/api/boss/after?id=' + info.id); return r.status === 200 && r.json; });
    assert.equal(a.kind, 'hit'); assert.equal(a.damage, X.HIT); assert.equal(a.me.today, 1);
    const v = (await g.get('/api/boss')).json; assert.equal(v.hp.left, v.hp.max - X.HIT); assert.equal(v.top[0].username, g.me.username); assert.equal(v.feed.length, 1);
    const u = t.db.prepare('SELECT * FROM users WHERE id = ?').get(g.me.id); assert.equal(u.elo_turns, 1200); assert.equal(u.games_turns, 0, 'no rating, no ladder');
    const other = await t.guest(); assert.equal((await other.get('/api/boss/after?id=' + info.id)).status, 404, 'yours only');
  } finally { ws.close(); await t.stop(); }
});

test('resigning or leaving a boss game ends it as a loss; visitors see the boss without an account', async () => {
  const t = await start(), g = await t.guest(), ws = await t.socket(g);
  try {
    ws.send('{"t":"boss"}'); const m = await until(() => ws.inbox.find(x => x.t === 'start')); ws.send('{"t":"resign"}');
    const a = await until(async () => { const r = await g.get('/api/boss/after?id=' + m.game.id); return r.status === 200 && r.json; }); assert.equal(a.damage, 0); assert.equal(a.result, 'loss');
    const r = await fetch(t.base + '/api/boss'); assert.equal(r.status, 200); const v = await r.json(); assert.equal(v.signedIn, false); assert.equal(v.me, null);
    assert.equal((await fetch(t.base + '/api/boss/after')).status, 401);
    ws.close(); const ws2 = await t.socket(g); ws2.send('{"t":"boss"}'); const m2 = await until(() => ws2.inbox.find(x => x.t === 'start')); ws2.close();
    const b = await until(async () => { const q = await g.get('/api/boss/after?id=' + m2.game.id); return q.status === 200 && q.json; }); assert.equal(b.result, 'loss');
  } finally { ws.close(); await t.stop(); }
});

test('the page, the strip on Play, the links; a boss\u2019s board can\u2019t be bought', async () => {
  const t = await start(), g = await t.guest(), page = async p => { const r = await fetch(t.base + p); assert.equal(r.status, 200, p); return r.text(); };
  try {
    const html = await page('/boss'); assert.match(html, /\/site\.css/); assert.match(html, /\/bosses\.js/); assert.match(html, /\/boss-art\.js/);
    assert.match(await page('/play'), /data-boss/); assert.match(await page('/site.js'), /\/boss\b/); assert.match(await page('/chess-two/'), /bossBegin/);
    t.db.prepare('UPDATE users SET coins = 99999 WHERE id = ?').run(g.me.id);
    for (const b of B.BOSSES){ const r = await g.post('/api/shop/perks/buy', { perkId: 'board-' + b.board }); assert.equal(r.status, 400); assert.equal(r.json.code, 'boss_reward'); }
    assert.equal(t.db.prepare('SELECT coins FROM users WHERE id = ?').get(g.me.id).coins, 99999);
    const dir = path.join(__dirname, '..', 'site'); for (const f of ['boss.html', 'boss-strip.js', 'bosses.js']) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /\bbots?\b(?!\?)/i, f);
  } finally { await t.stop(); }
});
