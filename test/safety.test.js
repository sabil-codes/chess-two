// What a public site has to survive: broken or hostile requests, floods, players who vanish, and people farming ratings.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');

// every server a test starts is stopped when it ends, also when the test fails
const running = new Set();
test.afterEach(async () => { for (const stop of [...running]) await stop(); });
async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false, live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, base = `http://127.0.0.1:${port}`;
  // a signed-in player; ip pretends to come through the tunnel from that address
  async function user(name, ip){
    let cookie = '';
    const call = async (method, url, body, headers) => {
      const res = await fetch(base + url, { method, body: body && JSON.stringify(body),
        headers: Object.assign({ 'content-type': 'application/json' }, ip ? { 'x-forwarded-for': ip } : {}, cookie ? { cookie } : {}, headers) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text };
    };
    const u = { name, get: (x, h) => call('GET', x, null, h), post: (x, b, h) => call('POST', x, b || {}, h), get cookie(){ return cookie; } };
    if (name) assert.equal((await u.post('/api/signup', { username: name, password: 'longenough' })).status, 201);
    u.ws = headers => new Promise((ok, bad) => {
      const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: Object.assign({ cookie }, headers) });
      ws.inbox = []; ws.waiters = [];
      ws.on('message', d => { const m = JSON.parse(d); ws.inbox.push(m); ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true))); });
      ws.on('open', () => ok(ws)); ws.on('error', bad);
      ws.closed = new Promise(r => ws.on('close', (code, why) => r({ code, why: String(why) })));
    });
    return u;
  }
  const alive = async () => assert.deepEqual(await (await fetch(base + '/api/health')).json(), { ok: true });
  const stop = () => { running.delete(stop); return new Promise(r => { server.close(r); server.closeAllConnections(); for (const ws of a.live.wss.clients) ws.terminate(); }); };
  running.add(stop);
  return { ...a, server, port, base, user, alive, stop };
}
function next(ws, f, ms = 10000){
  const have = ws.inbox.find(f);
  if (have){ ws.inbox.splice(ws.inbox.indexOf(have), 1); return Promise.resolve(have); }
  return new Promise((ok, bad) => {
    const timer = setTimeout(() => bad(new Error('timed out')), ms);
    ws.waiters.push({ f, ok: m => { clearTimeout(timer); ws.inbox.splice(ws.inbox.indexOf(m), 1); ok(m); } });
  });
}
const send = (ws, m) => ws.send(JSON.stringify(m));
const is = t => m => m.t === t;
const wait = ms => new Promise(r => setTimeout(r, ms));
// sends raw bytes and gives back what came; `after` gets the socket once they have been sent
const raw = (port, text, after) => new Promise(ok => {
  let out = '';
  const s = net.connect(port, '127.0.0.1', () => { s.write(text); if (after) setTimeout(() => after(s), 60); });
  s.on('data', d => out += d); s.on('error', () => {}); s.on('close', () => ok(out));
  setTimeout(() => s.destroy(), 1500).unref();
});
const upgrade = path => `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n`;

test('a broken upgrade request, from anyone, is refused and the server stays up', async () => {
  const t = await start();
  assert.match(await raw(t.port, upgrade('//')), /^HTTP\/1\.1 400/);
  assert.match(await raw(t.port, upgrade('/nope')), /^HTTP\/1\.1 404/);
  assert.match(await raw(t.port, upgrade('/ws')), /^HTTP\/1\.1 401/);
  for (const p of ['/nope', '/ws', '//']) await raw(t.port, upgrade(p), s => s.resetAndDestroy()); // hangs up rudely
  await t.alive(); await t.stop();
});

test('an oversized or malformed game message closes that player\u2019s connection and nothing else', async () => {
  const t = await start(), a = await t.user('ann'), b = await t.user('ben');
  const B = await b.ws(), big = await a.ws(), junk = await a.ws();
  big.on('error', () => {}); junk.on('error', () => {});
  big.send('x'.repeat(5000));
  assert.equal((await big.closed).code, 1009);
  junk._socket.write(Buffer.from([0x81, 0x82, 0, 0, 0, 0, 0xff, 0xfe])); // a text frame that isn't text
  assert.equal((await junk.closed).code, 1007);
  for (const m of ['', 'null', '[]', '7', '{"t":{}}', '{"t":"req","k":"l","i":-1,"x":null,"y":"1e999"}', '{"t":"chat","text":{"toString":1}}', '{"t":"join","challenge":{}}']) B.send(m);
  send(B, { t: 'queue', mode: 'turns' });
  assert.equal((await next(B, is('queued'))).mode, 'turns', 'the other player is still connected');
  await t.alive(); await t.stop();
});

test('a fault inside one game ends that game and no other', async t0 => {
  t0.mock.method(console, 'error', () => {});
  const t = await start(), us = []; for (const n of ['ann', 'ben', 'cat', 'dov']) us.push(await t.user(n));
  const ws = []; for (const u of us) ws.push(await u.ws());
  for (const w of ws.slice(0, 2)) send(w, { t: 'queue', mode: 'turns' });
  const g1 = (await next(ws[0], is('start'))).game;
  for (const w of ws.slice(2)) send(w, { t: 'queue', mode: 'turns' });
  const g2 = (await next(ws[2], is('start'))).game;
  t.live.games.get(g1.id).game.update = () => { throw new Error('engine fault'); };
  assert.match((await next(ws[0], is('over'))).result.reason, /doesn\u2019t count/);
  await next(ws[1], is('over'));
  assert.equal(t.live.games.has(g1.id), false); assert.equal(t.live.games.has(g2.id), true, 'the other game goes on');
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM games').get().n, 0, 'nobody loses rating');
  send(ws[0], { t: 'queue', mode: 'realtime' }); await next(ws[0], is('queued')); // and they can play again
  await t.stop();
});

test('one player can\u2019t flood the game server: messages, connections and chat are capped per player', async () => {
  const t = await start(), a = await t.user('ann'), b = await t.user('ben');
  const A = await a.ws(), B = await b.ws();
  for (let i = 0; i < 600; i++) send(A, { t: 'cancel' });
  send(B, { t: 'cancel' }); await next(B, is('cancelled'));
  await wait(150);
  const answered = A.inbox.filter(is('cancelled')).length;
  assert.ok(answered >= 90 && answered < 130, 'answered ' + answered + ' of 600');
  const many = []; for (let i = 0; i < 12; i++) many.push(await a.ws());
  await A.closed;
  assert.equal([...t.live.wss.clients].filter(ws => ws.readyState === 1).length, 9, '8 for ann, 1 for ben');
  for (let i = 0; i < 1300; i++) send(many[11], { t: 'cancel' });
  assert.equal((await many[11].closed).code, 1008);
  await t.alive();
});

test('the chat limit holds across a player\u2019s tabs', async () => {
  const t = await start(), a = await t.user('ann'), b = await t.user('ben');
  const A = await a.ws(), A2 = await a.ws(), B = await b.ws();
  send(A, { t: 'queue', mode: 'turns' }); send(B, { t: 'queue', mode: 'turns' });
  await next(B, is('start'));
  send(A, { t: 'chat', text: 'hi' }); await next(B, is('chat'));
  send(A2, { t: 'chat', text: 'hi again' });
  assert.equal((await next(A2, is('rej'))).error, 'slow down chat');
});

test('a player whose connection dies silently loses it, and one who logs out is disconnected', async () => {
  const t = await start({ live: { speed: 12, countdown: 0.1, disconnectMs: 200, heartbeatMs: 100 } });
  const a = await t.user('ann'), b = await t.user('ben'), c = await t.user('cat');
  const A = await a.ws(), B = await b.ws(), C = await c.ws();
  send(A, { t: 'queue', mode: 'turns' }); send(B, { t: 'queue', mode: 'turns' });
  const g = (await next(B, is('start'))).game;
  A._socket.pause(); // still open, but nothing comes back
  await next(B, is('away'));
  assert.equal((await next(B, is('over'))).result.winner, g.side);
  assert.equal(C.readyState, 1, 'a quiet but healthy connection stays');
  await c.post('/api/logout');
  assert.equal((await C.closed).code, 4001);
});

test('a page on another site can\u2019t act as a signed-in player', async () => {
  const t = await start(), a = await t.user('ann');
  const evil = { origin: 'https://evil.example' }, own = { origin: t.base };
  await assert.rejects(a.ws(evil), /403/);
  await assert.rejects(a.ws({ origin: 'null' }), /403/);
  (await a.ws(own)).close();
  assert.equal((await a.post('/api/account/profile', { country: 'FR' }, evil)).status, 403);
  assert.equal((await a.get('/api/me')).json.country, 'US');
  assert.equal((await a.post('/api/account/profile', { country: 'FR' }, own)).status, 200);
  const res = await fetch(t.base + '/');
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'self'/);
});

test('bad requests get a short answer, never an error page with this machine\u2019s file paths', async t0 => {
  t0.mock.method(console, 'error', () => {});
  const t = await start(), a = await t.user('ann');
  const post = (url, body) => fetch(t.base + url, { method: 'POST', headers: { 'content-type': 'application/json', cookie: a.cookie }, body });
  const bad = await post('/api/shop/buy', '{oops');
  assert.equal(bad.status, 400); assert.deepEqual(await bad.json(), { error: 'That request could not be read.' });
  assert.equal((await post('/api/shop/buy', JSON.stringify({ kitId: 'x'.repeat(70000) }))).status, 413);
  for (const url of ['/api/users/%E0%A4%A', '/%E0%A4%A', '/chess-two/%00']){
    const r = await fetch(t.base + url), text = await r.text();
    assert.ok(r.status >= 400 && r.status < 500, url + ' ' + r.status); assert.doesNotMatch(text, /node_modules|\/server\/|\bat \S+ \(/);
  }
  for (const id of ['constructor', '__proto__', 'toString']){
    assert.equal((await a.post('/api/shop/buy', { kitId: id })).status, 400);
    assert.equal((await a.post('/api/shop/perks/buy', { perkId: id })).status, 400);
    assert.equal((await a.post('/api/story/' + id + '/start')).status, 404);
  }
});

test('request limits: per player, per address (an IPv6 home counts as one), and tighter for sign-ins', async () => {
  const { ipKey, createLimiter } = require('../server/limits.js');
  assert.equal(ipKey('::ffff:203.0.113.9'), '203.0.113.9');
  assert.equal(ipKey('2001:db8:1:2:aaaa::1'), ipKey('2001:db8:1:2:bbbb:cccc:dddd:eeee'));
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'));
  assert.equal(ipKey('::1'), '0:0:0:0::/64');
  let t1 = 0; const lim = createLimiter({ max: 2, windowMs: 1000, now: () => t1, maxKeys: 50 });
  assert.deepEqual([lim.hit('a'), lim.hit('a'), lim.hit('a')], [true, true, false]);
  t1 = 1001; assert.equal(lim.hit('a'), true, 'a new window');
  for (let i = 0; i < 500; i++) lim.hit('k' + i);
  assert.ok(lim.size <= 50, 'it never grows past maxKeys');

  const t = await start({ limits: { perPlayer: 20, perAddress: 40, signIns: 5, accounts: 3 } });
  const a = await t.user('ann', '198.51.100.7'), anon = await t.user(null, '198.51.100.8');
  const codes = async (n, f) => { const out = []; for (let i = 0; i < n; i++) out.push((await f(i)).status); return out; };
  const mine = await codes(25, () => a.get('/api/me'));
  assert.equal(mine.filter(s => s === 200).length, 20); assert.equal(mine.at(-1), 429);
  assert.equal((await anon.get('/api/session')).status, 200, 'someone else is not slowed down');
  // the client can add its own X-Forwarded-For, but the tunnel adds the real address after it
  const faked = await codes(45, i => fetch(t.base + '/api/session', { headers: { 'x-forwarded-for': `10.0.0.${i}, 198.51.100.9` } }));
  assert.equal(faked.at(-1), 429);
  const tries = await codes(7, i => anon.post('/api/login', { username: 'nobody' + i, password: 'wrongwrong' }));
  assert.deepEqual(tries.slice(-2), [429, 429]);
  const guests = await codes(5, async i => (await t.user(null, `2001:db8:5:5::${i + 1}`)).post('/api/guest'));
  assert.deepEqual(guests, [201, 201, 201, 429, 429], 'new addresses from one IPv6 home don\u2019t help');
  assert.equal((await fetch(t.base + '/api/health')).status, 200);
});

test('two accounts can\u2019t trade wins for rating, points and XP: only a few games a day between them count', async () => {
  const t = await start({ live: { speed: 12, countdown: 0, disconnectMs: 300 } }), a = await t.user('ann'), b = await t.user('ben');
  const A = await a.ws(), B = await b.ws();
  async function game(launches){
    const c = (await a.post('/api/challenges', { to: 'ben', mode: 'realtime', rated: true })).json;
    await b.post('/api/challenges/' + c.id + '/accept');
    send(A, { t: 'join', challenge: c.id }); send(B, { t: 'join', challenge: c.id });
    const g = (await next(A, is('start'))).game; await next(B, is('start'));
    const G = t.live.games.get(g.id);
    if (launches) for (const s of ['w', 'b']) G.moves.push({ t: 0, s, r: { k: 'l' } }, { t: 0, s, r: { k: 'l' } }); // two real launches each
    send(B, { t: 'resign' });
    await next(A, is('over')); await next(B, is('over')); await wait(20);
    return g.rated;
  }
  const xp = async () => t.db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM bp_xp_log WHERE user_id = (SELECT id FROM users WHERE username = 'ann') AND source IN ('onlineWin', 'onlineGame')").get().n; // the game's own XP; quests pay theirs on top
  assert.equal(await game(false), true);
  assert.equal(await xp(), 0, 'quitting before playing earns no XP');
  assert.equal(await game(true), true);
  assert.equal(await xp(), 50, 'a played game does');
  const rated = []; for (let i = 0; i < 6; i++) rated.push(await game(true));
  assert.deepEqual(rated, [true, true, true, false, false, false], 'the first 5 of the day are rated');
  const me = (await a.get('/api/me')).json;
  assert.equal(me.games_realtime, 5); assert.equal(me.points, 150 + 5 * 25);
  assert.equal(await xp(), 200);
  t.db.prepare('UPDATE games SET ended_at = ended_at - 86400001').run(); // a day later
  assert.equal(await game(true), true);
});

test('two programs on one database: buying waits for the other writer instead of failing or double spending', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2-')), dbPath = path.join(dir, 'x.db');
  const t = await start({ dbPath }), t2 = await start({ dbPath });
  const a = await t.user('ann'); const { cookie } = a;
  const kit = require('../site/kits.js').kits.find(k => k.price > 0);
  t.db.prepare('UPDATE users SET coins = ? WHERE username = ?').run(kit.price, 'ann');
  const buy = base => fetch(base + '/api/shop/buy', { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ kitId: kit.id }) }).then(r => r.json());
  const out = await Promise.all([buy(t.base), buy(t2.base), buy(t.base), buy(t2.base)]);
  assert.deepEqual(out.map(x => x.status).sort(), ['owned', 'owned', 'owned', 'purchased']);
  assert.equal(t.db.prepare('SELECT coins FROM users WHERE username = ?').get('ann').coins, 0);
  const { tx } = require('../server/db.js');
  tx(t.db, () => assert.throws(() => { t2.db.exec('PRAGMA busy_timeout = 50'); tx(t2.db, () => {}); }, /locked/), 'the lock is taken before reading');
  await t.stop(); await t2.stop(); t.db.close(); t2.db.close(); fs.rmSync(dir, { recursive: true, force: true });
});

test('challenges, story tickets and the chat model can\u2019t be piled up', async () => {
  const t = await start(), a = await t.user('ann'); await t.user('ben');
  const codes = []; for (let i = 0; i < 12; i++) codes.push((await a.post('/api/challenges', { to: 'ben', mode: 'turns' })).status);
  assert.deepEqual([codes.filter(s => s === 201).length, codes.at(-1)], [10, 429]);

  const first = (await a.post('/api/story/staunton/start')).json.ticket;
  for (let i = 0; i < 5; i++) await a.post('/api/story/staunton/start');
  assert.equal((await a.post('/api/story/staunton/win', { ticket: first })).json.code, 'no_ticket', 'only the newest 5 stay');

  const { querySmallChatModel } = require('../server/botChat.js');
  let running = 0, most = 0;
  const slow = async () => { most = Math.max(most, ++running); await wait(30); running--; return { ok: true, json: async () => ({ choices: [{ message: { content: 'nice shot' } }] }) }; };
  const ask = () => querySmallChatModel({ systemPrompt: '', userPrompt: '', fetchFn: slow });
  const out = await Promise.all(Array.from({ length: 10 }, ask));
  assert.equal(most, 3); assert.equal(out.filter(Boolean).length, 3);
  assert.equal(await ask(), 'nice shot', 'and it answers again afterwards');
});

test('an accepted challenge nobody turned up for expires and is forgotten', () => {
  const { createChallenges } = require('../server/social.js');
  let now = 1000; const seen = [], ch = createChallenges(() => now);
  ch.onChange(c => seen.push(c.status));
  const c = ch.create({ id: 1, username: 'a' }, { id: 2, username: 'b' }, 'turns', true).challenge;
  ch.set(c, 'accepted'); now += 10 * 60 * 1000 + 1;
  assert.equal(ch.get(c.id), null); assert.deepEqual(seen, ['pending', 'accepted', 'expired']);
});

test('after signing in, ?next= only leads to pages of this site', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'site', 'site.js'), 'utf8');
  assert.doesNotMatch(src, /location\.href = [^;]*(?<!safeNext\()new URLSearchParams/, 'every use goes through safeNext');
  const body = src.match(/C2\.safeNext = (v => \{[\s\S]*?\n  \});/)[1];
  const safeNext = new Function('location', 'return ' + body)({ origin: 'https://play.example' });
  assert.equal(safeNext('/chess-two/?challenge=a-b#x'), '/chess-two/?challenge=a-b#x');
  assert.equal(safeNext('/a/..//evil.example'), '/evil.example', 'a page here, not another site');
  for (const v of ['javascript:alert(1)', 'https://evil.example/', '//evil.example', '/\\evil.example', '/\t/evil.example', 'data:text/html,x', '', null]) assert.equal(safeNext(v), '', String(v));
});

test('stopping the server tells players, saves, and exits by itself', async () => {
  const { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2-')), dbPath = path.join(dir, 'x.db');
  const probe = net.createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port; await new Promise(r => probe.close(r));
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'index.js')], { env: { ...process.env, PORT: String(port), DB_PATH: dbPath, SIMULATED_PLAYERS: 'off' } });
  try {
    const exited = new Promise(r => srv.on('exit', (code, sig) => r({ code, sig })));
    await new Promise((ok, bad) => { srv.stdout.on('data', d => /running/.test(d) && ok()); srv.on('exit', () => bad(new Error('did not start'))); });
    const join = async () => {
      const cookie = (await fetch(`http://127.0.0.1:${port}/api/guest`, { method: 'POST' })).headers.get('set-cookie').split(';')[0];
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { cookie } }); ws.inbox = []; ws.waiters = [];
      ws.on('message', d => { const m = JSON.parse(d); ws.inbox.push(m); ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true))); });
      ws.closed = new Promise(r => ws.on('close', code => r(code)));
      await new Promise(r => ws.on('open', r)); send(ws, { t: 'queue', mode: 'turns' }); return ws;
    };
    const A = await join(), B = await join();
    await next(A, is('start')); await next(B, is('start'));
    const t0 = Date.now(); srv.kill('SIGTERM');
    assert.match((await next(A, is('over'))).result.reason, /restarting/);
    assert.equal(await B.closed, 1012);
    assert.deepEqual(await exited, { code: 0, sig: null });
    assert.ok(Date.now() - t0 < 2500, 'quickly');
    assert.equal(fs.existsSync(dbPath + '-wal'), false, 'everything is in the database file');
  } finally { srv.kill('SIGKILL'); fs.rmSync(dir, { recursive: true, force: true }); }
});
