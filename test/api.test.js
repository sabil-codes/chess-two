// Website API: health, static files, accounts, official rules, Elo, and a ranked game end to end.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const { eloUpdate } = require('../server/ratings.js');
const { replay } = require('../server/live.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  // a tiny client that keeps its own cookie
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text, type: res.headers.get('content-type') || '' };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), get cookie(){ return cookie; } };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

test('health, the game, the engine and the site are served', async () => {
  const t = await start(), c = t.client();
  assert.deepEqual((await c.get('/api/health')).json, { ok: true });
  const eng = await c.get('/engine/engine.js');
  assert.equal(eng.status, 200); assert.match(eng.text, /createGame/);
  const game = await c.get('/chess-two/');
  assert.equal(game.status, 200); assert.match(game.text, /<title>Chess Two/);
  assert.equal((await c.get('/')).status, 200);
  assert.equal((await c.get('/api/nope')).status, 404);
  await t.stop();
});

test('sign up, log in, log out, and the rules for usernames and passwords', async () => {
  const t = await start(), c = t.client();
  assert.equal((await c.get('/api/me')).status, 401);
  assert.equal((await c.post('/api/signup', { username: 'ab', password: 'longenough' })).status, 400);
  assert.equal((await c.post('/api/signup', { username: 'alice', password: 'short' })).status, 400);
  const s = await c.post('/api/signup', { username: 'alice', password: 'longenough' });
  assert.equal(s.status, 201); assert.equal(s.json.username, 'alice'); assert.equal(s.json.elo_turns, 1200);
  assert.ok(!('pass_hash' in s.json));
  assert.equal((await c.get('/api/me')).json.username, 'alice');
  assert.equal((await t.client().post('/api/signup', { username: 'ALICE', password: 'longenough' })).status, 409);
  await c.post('/api/logout');
  assert.equal((await c.get('/api/me')).status, 401);
  assert.equal((await c.post('/api/login', { username: 'alice', password: 'wrongwrong' })).status, 401);
  assert.equal((await c.post('/api/login', { username: 'Alice', password: 'longenough' })).status, 200);
  assert.equal((await c.get('/api/me')).json.username, 'alice');
  await t.stop();
});

test('too many wrong passwords lock the username for a while', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'bob', password: 'longenough' });
  for (let i = 0; i < 10; i++) await c.post('/api/login', { username: 'bob', password: 'nopenope' });
  assert.equal((await c.post('/api/login', { username: 'bob', password: 'longenough' })).status, 429);
  await t.stop();
});

test('official rules: defaults for both modes, only the admin saves, versions go up, junk is cleaned', async () => {
  const t = await start({ adminUsername: 'yasseen' }), anon = t.client(), user = t.client(), admin = t.client();
  const o = (await anon.get('/api/rules/official')).json;
  assert.equal(o.turns.version, 1); assert.equal(o.turns.params.timing, 'turns');
  assert.equal(o.realtime.params.timing, 'realtime');
  assert.equal((await anon.post('/api/rules/official/turns', { params: {} })).status, 401);
  await user.post('/api/signup', { username: 'carol', password: 'longenough' });
  assert.equal((await user.post('/api/rules/official/turns', { params: {} })).status, 403);
  const a = await admin.post('/api/signup', { username: 'Yasseen', password: 'longenough' });
  assert.equal(a.json.is_admin, true);
  const saved = await admin.post('/api/rules/official/turns', { params: { radius: 0.4, timing: 'realtime', junk: 1, speed: 'x' } });
  assert.equal(saved.status, 201);
  assert.equal(saved.json.version, 2);
  assert.equal(saved.json.params.radius, 0.4);
  assert.equal(saved.json.params.timing, 'turns');
  assert.ok(!('junk' in saved.json.params));
  assert.equal((await anon.get('/api/rules/official')).json.turns.version, 2);
  await t.stop();
});

test('Elo: equal players swap 16 points, upsets pay more, K drops after 30 games', () => {
  const e = eloUpdate(1200, 1200, 1, 0, 0);
  assert.equal(Math.round(e.white), 1216); assert.equal(Math.round(e.black), 1184);
  const up = eloUpdate(1200, 1600, 1, 0, 0);
  assert.ok(up.white - 1200 > 29);
  const draw = eloUpdate(1300, 1300, 0.5, 40, 40);
  assert.equal(draw.white, 1300);
  assert.equal(Math.round(eloUpdate(1200, 1200, 1, 40, 40).white), 1208);
});

test('a ranked game end to end: two accounts, matchmaking, resign, Elo, leaderboard, profile and review data', async () => {
  const t = await start(), A = t.client(), B = t.client();
  await A.post('/api/signup', { username: 'dana', password: 'longenough' });
  await B.post('/api/signup', { username: 'eli', password: 'longenough' });
  const wsUrl = t.base.replace('http', 'ws') + '/ws';
  const open = c => new Promise((ok, bad) => { const ws = new WebSocket(wsUrl, { headers: { cookie: c.cookie } }); ws.on('open', () => ok(ws)); ws.on('error', bad); });
  const wait = (ws, type) => new Promise(ok => ws.on('message', d => { const m = JSON.parse(d); if (m.t === type) ok(m); }));
  const [wa, wb] = [await open(A), await open(B)];
  const sa = wait(wa, 'start'), sb = wait(wb, 'start');
  wa.send(JSON.stringify({ t: 'queue', mode: 'turns' })); wb.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  const ga = (await sa).game; await sb;
  assert.equal(ga.rules.version, 1);
  // white makes one move, then black resigns
  const [W, Bk] = ga.side === 'w' ? [wa, wb] : [wb, wa];
  await new Promise(r => setTimeout(r, 200));
  const g = t.live.games.get(ga.id).game;
  const p = g.pieces.findIndex(q => q.side === 'w' && q.type === 'p');
  W.send(JSON.stringify({ t: 'req', k: 'l', i: p, x: g.pieces[p].x, y: 4.4 }));
  await new Promise(r => setTimeout(r, 300));
  const over = wait(W, 'over');
  Bk.send(JSON.stringify({ t: 'resign' }));
  assert.equal((await over).result.winner, 'w');
  await new Promise(r => setTimeout(r, 100));
  const whiteName = ga.side === 'w' ? 'dana' : 'eli', blackName = whiteName === 'dana' ? 'eli' : 'dana';
  const lb = (await A.get('/api/leaderboard?mode=turns')).json;
  assert.deepEqual(lb.map(r => r.username), [whiteName, blackName]);
  assert.equal(lb[0].elo, 1216);
  assert.equal((await A.get('/api/leaderboard?mode=realtime')).json.length, 0, 'real-time ratings untouched');
  const prof = (await A.get('/api/users/' + whiteName)).json;
  assert.equal(prof.turns.games, 1); assert.equal(prof.games.length, 1);
  assert.equal(prof.games[0].move_count, 1);
  const rec = (await A.get('/api/games/' + ga.id)).json;
  assert.equal(rec.reviewable, true);
  assert.equal(rec.moves.length, 2, 'the launch and the resignation');
  const re = replay({ params: rec.params, seed: rec.seed, countdown: rec.countdown, ticks: rec.ticks, moves: rec.moves });
  assert.equal(re.st.over, 'w');
  assert.ok(re.pieces[p].y < 5.5, 'the replayed pawn moved');
  wa.close(); wb.close();
  await t.stop();
});

test('launch safety: no admin by default, sign-up limit per address, security headers', async () => {
  const t = await start();
  const y = await t.client().post('/api/signup', { username: 'yasseen', password: 'longenough' });
  assert.equal(y.json.is_admin, false, 'nobody becomes admin just by picking a name');
  for (let i = 0; i < 4; i++) assert.equal((await t.client().post('/api/signup', { username: 'user' + i, password: 'longenough' })).status, 201);
  const sixth = await t.client().post('/api/signup', { username: 'user9', password: 'longenough' });
  assert.equal(sixth.status, 429);
  const res = await fetch(t.base + '/');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  await t.stop();
});

test('log-in cookies are HTTPS-only when the request came through an HTTPS tunnel', async () => {
  const t = await start();
  const r = await fetch(t.base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.9' }, body: JSON.stringify({ username: 'tunnel', password: 'longenough' }) });
  assert.equal(r.status, 201);
  assert.match(r.headers.get('set-cookie'), /Secure/);
  const plain = await fetch(t.base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'local', password: 'longenough' }) });
  assert.doesNotMatch(plain.headers.get('set-cookie'), /Secure/);
  await t.stop();
});

test('guests: play without signing up, get ratings, can save the account later; limited per address', async () => {
  const t = await start();
  const g = t.client();
  const r = await g.post('/api/guest');
  assert.equal(r.status, 201); assert.match(r.json.username, /^guest-[a-z0-9]{5}$/); assert.equal(r.json.is_guest, true);
  assert.equal(r.json.elo_turns, 1200);
  assert.equal((await g.get('/api/me')).json.username, r.json.username);
  assert.equal((await g.post('/api/guest')).json.username, r.json.username, 'a guest already in stays the same guest');
  assert.equal((await t.client().post('/api/login', { username: r.json.username, password: '!guest' })).status, 401, 'nobody can log in as a guest');
  assert.equal((await t.client().post('/api/signup', { username: 'guest-zzzzz', password: 'longenough' })).status, 400);
  assert.equal((await g.post('/api/claim', { username: 'Keeper', password: 'short' })).status, 400);
  const c = await g.post('/api/claim', { username: 'Keeper', password: 'longenough' });
  assert.equal(c.status, 200); assert.equal(c.json.username, 'Keeper'); assert.equal(c.json.is_guest, false);
  assert.equal((await t.client().post('/api/login', { username: 'Keeper', password: 'longenough' })).status, 200);
  assert.equal((await g.post('/api/claim', { username: 'Other', password: 'longenough' })).status, 400, 'only once');
  for (let i = 0; i < 9; i++) assert.equal((await t.client().post('/api/guest')).status, 201);
  assert.equal((await t.client().post('/api/guest')).status, 429);
  await t.stop();
});

test('through the tunnel, http redirects to https', async () => {
  const t = await start();
  const r = await fetch(t.base + '/play', { redirect: 'manual', headers: { 'x-forwarded-proto': 'http', 'x-forwarded-for': '203.0.113.5' } });
  assert.equal(r.status, 301); assert.match(r.headers.get('location'), /^https:\/\/[^/]+\/play$/);
  assert.equal((await fetch(t.base + '/play', { redirect: 'manual' })).status, 200, 'local http stays as it is');
  await t.stop();
});

test('pages name scripts and styles by version, so no stale copies after an update', async () => {
  const t = await start(), c = t.client();
  const play = await c.get('/play');
  assert.match(play.text, /src="\/site\.js\?v=[0-9a-f]{10}"/); assert.match(play.text, /href="\/site\.css\?v=[0-9a-f]{10}"/);
  assert.match((await c.get('/chess-two/')).text, /src="\.\.\/engine\/engine\.js\?v=[0-9a-f]{10}"/);
  assert.equal((await fetch(t.base + '/%2e%2e/server/app.js')).status, 404);
  await t.stop();
});
