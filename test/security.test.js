// The second round of making the site safe (Dec 22): what it costs to answer someone, which scripts a page may run, sign-in
// guessing, and what reaches the disk. The first round is in safety.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const { csp } = require('../server/assets.js');
const ROOT = path.join(__dirname, '..');

const running = new Set();
test.afterEach(async () => { for (const stop of [...running]) await stop(); });
async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false }, opts)), server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stop = () => { running.delete(stop); return new Promise(r => { server.close(r); server.closeAllConnections(); for (const ws of a.live.wss.clients) ws.terminate(); }); };
  running.add(stop);
  // ip pretends to come through the tunnel from that address
  const call = async (method, url, body, o = {}) => {
    const res = await fetch(base + url, { method, redirect: 'manual', body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      headers: Object.assign({ 'content-type': 'application/json' }, o.ip && { 'x-forwarded-for': o.ip }, o.cookie && { cookie: o.cookie }, o.headers) });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: res.status, headers: res.headers, text, json, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
  };
  const user = async (name, ip) => { const r = await call('POST', '/api/signup', { username: name, password: 'longenough' }, { ip }); assert.equal(r.status, 201, r.text); return r.cookie; };
  const ws = cookie => new Promise((ok, no) => { const w = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie } }); w.got = [];
    w.on('message', d => w.got.push(JSON.parse(d))); w.on('open', () => ok(w)); w.on('error', no);
    w.next = async t => { for (let i = 0; i < 400; i++){ const k = w.got.findIndex(m => m.t === t); if (k >= 0) return w.got.splice(k, 1)[0]; await new Promise(r => setTimeout(r, 10)); } throw new Error('no ' + t); }; });
  return { ...a, base, call, user, ws, stop, get live(){ return a.live; } };
}
const play = (db, id, w, b, at) => db.prepare(`INSERT INTO games (id, mode, white_id, black_id, winner, reason, rules_version, params, seed, countdown, ticks, moves, move_count,
  white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at) VALUES (?, 'turns', ?, ?, 'w', 'Checkmate', 1, '{}', 1, 3, 9, '[]', 9, 1200, 1200, 1216, 1184, ?, ?)`).run(id, w, b, at - 1000, at);

test('a player\u2019s statistics are worked out once, and again after their next game', async () => {
  const t = await start(); await t.user('ann'); await t.user('ben');
  const id = n => t.db.prepare('SELECT id FROM users WHERE username = ?').get(n).id;
  play(t.db, 'g1', id('ann'), id('ben'), 1e12);
  assert.equal((await t.call('GET', '/api/stats/ann')).json.counted, 1);
  let reads = 0; const prepare = t.db.prepare.bind(t.db);
  t.db.prepare = sql => { if (/FROM games g JOIN/.test(sql)) reads++; return prepare(sql); };
  for (let i = 0; i < 5; i++) assert.equal((await t.call('GET', '/api/stats/ann')).json.counted, 1);
  assert.equal(reads, 0, 'the games were read again');
  play(t.db, 'g2', id('ben'), id('ann'), 1e12 + 5000);
  assert.equal((await t.call('GET', '/api/stats/ann')).json.counted, 2, 'a new game counts at once');
  assert.equal((await t.call('GET', '/api/stats/ben')).json.counted, 2);
});

test('pages and files have a limit per address, and the uptime check and the API are not part of it', async () => {
  const t = await start({ limits: { pages: 3, files: 4 } }), a = { ip: '203.0.113.5' }, get = (p, o) => t.call('GET', p, undefined, o).then(r => r.status);
  for (const p of ['/play', '/nowhere', '/privacy']) assert.notEqual(await get(p, a), 429);
  assert.equal(await get('/play', a), 429);
  assert.equal(await get('/play', { ip: '203.0.113.6' }), 200, 'someone else');
  for (let i = 0; i < 4; i++) assert.equal(await get('/site.css', a), 200);
  assert.equal(await get('/site.css', a), 429);
  assert.equal(await get('/api/health', a), 200);
});

const hashOf = s => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
test('every page may run only the scripts it was sent with', async () => {
  const t = await start();
  const pages = fs.readdirSync(path.join(ROOT, 'site')).filter(f => f.endsWith('.html')).map(f => '/' + f.replace('.html', '')).concat('/', '/chess-two/', '/jellybrawl/', '/nowhere', '/play?lite=1');
  for (const p of pages){
    const r = await t.call('GET', p), rules = r.headers.get('content-security-policy'), list = /script-src ([^;]*)/.exec(rules)[1];
    assert.doesNotMatch(list, /'unsafe-(?:inline|eval)'|https?:|\*|data:/, p);
    for (const [, tag, body] of r.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
      if (/\ssrc=/.test(tag)) assert.match(tag, /\ssrc="(?:\.\.)?\/(?!\/)/, p + ' loads a script from another site'); else if (body) assert.ok(list.includes(hashOf(body)), p + ' has a script its own rules refuse');
    }
    assert.match(rules, /object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'/);
  }
  // whatever isn't a page gets the strictest rules
  for (const p of ['/icons/favicon.svg', '/api/session', '/site.js']) assert.equal((await t.call('GET', p)).headers.get('content-security-policy'), csp(), p);
  assert.ok(!csp('<img onerror="x(${name})">').includes('unsafe-hashes'), 'a handler with something filled in is never allowed');
});

test('no script file writes a handler or an inline script into a page: browsers would refuse it', () => {
  const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'vendor' ? [] : walk(d + '/' + e.name)) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
  for (const f of walk('site')){
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.doesNotMatch(text, /<\w[^<>\n]*\son(?:error|load|click|submit|input|change|key\w+|mouse\w+|pointer\w+)\s*=\s*\\?["']/, f + ': use addEventListener');
    assert.doesNotMatch(text, /\beval\(|new Function\(/, f);
  }
  for (const f of ['chess-two/index.html', 'site/index.html', 'site/shop.html', 'site/battlepass.html', 'site/story.html', 'site/watch.html'])
    for (const [m] of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\son(?:error|load|click|submit|input|change)="[^"]*"/g)) assert.doesNotMatch(m, /[$&<>]/, f + ': a handler can\u2019t have anything filled in');
});

test('security headers: https is remembered, and answers about a player are never kept by anything in between', async () => {
  const t = await start(), far = { headers: { 'x-forwarded-proto': 'https' } };
  const r = await t.call('GET', '/api/session', undefined, far);
  assert.match(r.headers.get('strict-transport-security'), /max-age=\d{7,}/); assert.match(r.headers.get('cache-control'), /private/);
  assert.equal((await t.call('GET', '/play')).headers.get('strict-transport-security'), null, 'plain http on the owner\u2019s own machine');
  assert.match(r.headers.get('permissions-policy'), /camera=\(\)/);
});

test('the step up to https can\u2019t be pointed at another site', async () => {
  const t = await start(), r = await t.call('GET', '/play', undefined, { headers: { 'x-forwarded-proto': 'http', 'x-forwarded-host': 'evil.example' } });
  assert.equal(r.status, 301); assert.ok(r.headers.get('location').startsWith('https://127.0.0.1'), r.headers.get('location'));
});

test('a request can\u2019t carry names that every object has', async t0 => {
  t0.mock.method(console, 'error', () => {});
  const t = await start(), cookie = await t.user('ann');
  for (const [url, body] of [['/api/story/x/win', '{"ticket":{"toString":1}}'], ['/api/today/swap', '{"slot":{"valueOf":1,"toString":1}}'], ['/api/me/buddy', '{"buddy":{"title":{"toString":1},"__proto__":{"tier":9}}}'], ['/api/battlepass/claim', '{"tier":{"toString":1}}']])
    assert.ok((await t.call('POST', url, body, { cookie })).status < 500, url);
});

test('rematches count towards the limit on challenges', async () => {
  const t = await start(), cookie = await t.user('ann'); await t.user('ben');
  const id = n => t.db.prepare('SELECT id FROM users WHERE username = ?').get(n).id;
  play(t.db, 'g1', id('ann'), id('ben'), Date.now() - 5000);
  const got = []; for (let i = 0; i < 14; i++) got.push((await t.call('POST', '/api/rematch', { to: 'ben', mode: 'turns' }, { cookie })).status);
  assert.deepEqual([got.filter(s => s === 201).length, got.at(-1)], [10, 429]);
});

test('trying one password on many names is stopped, and the right one still works from elsewhere', async () => {
  const t = await start({ limits: { signIns: 1000 } }), ip = '203.0.113.9'; await t.user('ann', '198.51.100.1');
  t.db.prepare("UPDATE users SET pass_hash = '!none' WHERE username = 'nobody'").run();
  let last; for (let i = 0; i < 101; i++) last = await t.call('POST', '/api/login', { username: 'name' + i, password: 'longenough' }, { ip });
  assert.equal(last.status, 429);
  assert.equal((await t.call('POST', '/api/login', { username: 'ann', password: 'longenough' }, { ip })).status, 429);
  assert.equal((await t.call('POST', '/api/login', { username: 'ann', password: 'longenough' }, { ip: '198.51.100.1' })).status, 200);
});

test('right passwords never use up the tries of an address', async () => {
  const t = await start({ limits: { signIns: 1000 } }); await t.user('ann');
  t.db.prepare('SELECT 1').get();
  for (let i = 0; i < 12; i++) assert.equal((await t.call('POST', '/api/login', { username: 'ann', password: 'longenough' })).status, 200);
});

test('the passwords people guess first are refused for new accounts, and nobody who has one is locked out', async () => {
  const t = await start(), make = (username, password) => t.call('POST', '/api/signup', { username, password });
  for (const [n, p] of [['ann', 'password1'], ['ann', 'Password123'], ['ann', 'aaaaaaaaa'], ['longname1', 'LongName1']]) assert.equal((await make(n, p)).status, 400, p);
  await t.user('ben');
  t.db.prepare("UPDATE users SET pass_hash = ? WHERE username = 'ben'").run(require('bcryptjs').hashSync('password1', 4));
  const r = await t.call('POST', '/api/login', { username: 'ben', password: 'password1' }); assert.equal(r.status, 200);
  assert.equal((await t.call('POST', '/api/password', { current: 'password1', next: 'qwerty123' }, { cookie: r.cookie })).status, 400);
  assert.equal((await t.call('POST', '/api/password', { current: 'password1', next: 'four quiet otters' }, { cookie: r.cookie })).status, 200);
});

test('a player can log out every other browser', async () => {
  const t = await start(), here = await t.user('ann'), login = () => t.call('POST', '/api/login', { username: 'ann', password: 'longenough' }).then(r => r.cookie);
  const phone = await login(), school = await login(), other = await t.user('ben');
  assert.equal((await t.call('GET', '/api/account/sign-in', undefined, { cookie: here })).json.others, 2);
  assert.equal((await t.call('POST', '/api/account/logout-others', {}, { cookie: here, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await t.call('POST', '/api/account/logout-others', {}, { cookie: here })).status, 200);
  const name = async cookie => ((await t.call('GET', '/api/session', undefined, { cookie })).json.user || {}).username;
  assert.deepEqual([await name(here), await name(phone), await name(school), await name(other)], ['ann', undefined, undefined, 'ben']);
});

test('a real-time game nobody plays any more is called off, and one that is being played is not', async () => {
  let clock = 1e12; const now = () => clock;
  const t = await start({ live: { countdown: 0.05, now, idleMs: 60000 } }), A = await t.ws(await t.user('ann')), B = await t.ws(await t.user('ben'));
  for (const w of [A, B]) w.send(JSON.stringify({ t: 'queue', mode: 'realtime' }));
  await A.next('start'); const g = [...t.live.games.values()][0];
  clock += 50000; g.moves.push({ t: 1, s: 'w', r: { k: 'l' } }); g.checkT = 599; await new Promise(r => setTimeout(r, 60));
  clock += 50000; g.checkT = 599; await new Promise(r => setTimeout(r, 60));
  assert.equal(g.done, false, 'a launch 50 seconds ago');
  clock += 20000; g.checkT = 599;
  const over = await A.next('over'); assert.match(over.result.reason, /doesn\u2019t count/); assert.equal(over.result.winner, 'draw');
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM games').get().n, 0);
});

test('chat can\u2019t carry characters that hide or turn text around, and emoji stay whole', async () => {
  const t = await start({ live: { countdown: 0.05 } }), A = await t.ws(await t.user('ann')), B = await t.ws(await t.user('ben'));
  for (const w of [A, B]) w.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  await B.next('start');
  A.send(JSON.stringify({ t: 'chat', text: 'gg\u202e\u0007 well\u200b\n played \u{1F468}\u200d\u{1F373}' }));
  assert.equal((await B.next('chat')).text, 'gg well played \u{1F468}\u200d\u{1F373}');
});

test('the nightly copy of the database is whole, private, one a day, and only the old nightly ones go', () => {
  const { backup, KEEP } = require('../server/backup.js'), { openDb } = require('../server/db.js'), { DatabaseSync } = require('node:sqlite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2-backup-')), to = path.join(dir, 'backups'), db = openDb(path.join(dir, 'a.db'));
  try {
    db.prepare("INSERT INTO users (username, pass_hash, created_at) VALUES ('ann', '!', 1)").run();
    fs.mkdirSync(to); fs.writeFileSync(path.join(to, 'chess-two-20260101-000000.db'), 'from a deploy');
    const day = 864e5, t0 = Date.UTC(2026, 11, 1, 12), first = backup(db, to, t0);
    assert.equal(backup(db, to, t0 + 36e5), null, 'one a day');
    const copy = new DatabaseSync(first, { readOnly: true }); assert.equal(copy.prepare('SELECT username FROM users').get().username, 'ann'); copy.close();
    if (process.platform !== 'win32') assert.equal(fs.statSync(first).mode & 0o077, 0, 'nobody else may read it');
    for (let i = 1; i < KEEP + 3; i++) assert.ok(backup(db, to, t0 + i * day));
    const names = fs.readdirSync(to); assert.equal(names.filter(n => n.startsWith('nightly-')).length, KEEP);
    assert.ok(names.includes('chess-two-20260101-000000.db')); assert.ok(!names.some(n => n.endsWith('.part')));
  } finally { db.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
