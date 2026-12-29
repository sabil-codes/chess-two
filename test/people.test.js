// Who may reach whom (server/people.js): blocking, muting, privacy, reports, invite links, messages, and who is here.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const community = require('../server/community.js');
const { clean, HERE_MS } = require('../server/people.js');
const read = f => readFileSync(path.join(__dirname, '..', f), 'utf8');

async function start(t, opts = {}){
  const clock = { t: Date.now() }, a = createApp({ dbPath: ':memory:', now: () => clock.t, live: { speed: 12, countdown: 0.1, disconnectMs: 300 }, ...opts });
  const server = http.createServer(a.app); a.attach(server); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const socks = []; t.after(() => new Promise(r => { for (const w of socks) w.terminate(); server.close(r); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (cookie, method, url, body) => { const r = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) }); let json = null; try { json = await r.json(); } catch (e) {} return { status: r.status, json }; };
  // accounts straight in the database: sign-up has a limit per address
  const user = (name, more = {}) => {
    const id = Number(a.db.prepare("INSERT INTO users (username, pass_hash, created_at, country, avatar, is_admin) VALUES (?, '!none', ?, 'US', 'avatar-1', ?)").run(name, clock.t, more.admin ? 1 : 0).lastInsertRowid), tok = crypto.randomBytes(32).toString('hex'), cookie = 'c2s=' + tok;
    a.db.prepare('INSERT INTO sessions (token, user_id, expires_at, auth_at) VALUES (?, ?, ?, ?)').run('h:' + crypto.createHash('sha256').update(tok).digest('hex'), id, Date.now() + 864e5, Date.now());
    return { id, name, get: u => call(cookie, 'GET', u), post: (u, b) => call(cookie, 'POST', u, b || {}), del: u => call(cookie, 'DELETE', u),
      ws: () => new Promise((ok, bad) => { const w = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie } }); w.inbox = []; w.on('message', d => w.inbox.push(JSON.parse(d))); w.on('open', () => ok(w)); w.on('error', bad); socks.push(w); }) };
  };
  const friends = async (x, y) => { await x.post('/api/friends/' + y.name); assert.equal((await y.post('/api/friends/' + x.name)).json.status, 'friends'); };
  return { ...a, clock, base, user, friends, anon: { get: u => call('', 'GET', u), post: (u, b) => call('', 'POST', u, b || {}) } };
}
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;){ const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out'); await new Promise(r => setTimeout(r, 20)); } };

test('a block ends everything between two players, both ways, and is not announced', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'); await s.friends(ann, ben);
  const c = (await ben.post('/api/challenges', { to: 'ann', mode: 'turns' })).json;
  assert.deepEqual((await ann.post('/api/people/ben/block')).json, { blocked: true, muted: false });
  assert.equal(s.challenges.get(c.id).status, 'declined', 'an open challenge is over');
  assert.deepEqual((await ben.get('/api/friends')).json.friends, []);
  const no = await ben.post('/api/challenges', { to: 'ann', mode: 'turns' }); assert.equal(no.status, 403); assert.match(no.json.error, /isn\u2019t taking challenges/); assert.doesNotMatch(no.json.error, /block/i);
  assert.match((await ann.post('/api/challenges', { to: 'ben', mode: 'turns' })).json.error, /You blocked ben/);
  const ask = await ben.post('/api/friends/ann'); assert.equal(ask.status, 403); assert.doesNotMatch(ask.json.error, /block/i);
  assert.equal((await ben.post('/api/messages/ann', { text: 'hello?' })).status, 403);
  const finds = async (u, q) => (await u.get('/api/users?q=' + q)).json.some(x => x.username === q); assert.equal(await finds(ben, 'ann'), false); assert.equal(await finds(ann, 'ben'), true);
  const w = (await ben.get('/api/users/ann/with-me')).json; assert.equal(w.blocked, false); assert.equal(w.canChallenge, false); assert.equal(w.status, null);
  const code = (await ann.get('/api/me/invite')).json.code; assert.equal((await ben.post('/api/invites/' + code)).status, 404); assert.equal((await ben.get('/api/invites/' + code)).status, 404);
  await ann.post('/api/people/ben/unblock'); assert.equal((await ben.post('/api/challenges', { to: 'ann', mode: 'turns' })).status, 201);
  assert.equal((await ann.post('/api/people/ann/block')).status, 400); assert.equal((await ann.post('/api/people/nobody-here/block')).status, 404); assert.equal((await s.anon.post('/api/people/ann/block')).status, 401);
});

test('blocked players are never matched, and a muted player\u2019s chat stays with them', async t => {
  const s = await start(t, { community: false }), ann = s.user('ann'), ben = s.user('ben'), cat = s.user('cat'); await ann.post('/api/people/ben/block'); await cat.post('/api/people/ann/mute');
  const A = await ann.ws(), B = await ben.ws(); A.send('{"t":"queue","mode":"turns"}'); B.send('{"t":"queue","mode":"turns"}');
  await new Promise(r => setTimeout(r, 1200)); assert.equal(s.live.games.size, 0, 'the only two in the queue, and still no game');
  const C = await cat.ws(); C.send('{"t":"queue","mode":"turns"}'); await until(() => C.inbox.some(m => m.t === 'start') );
  const g = [...s.live.games.values()][0], one = g.white.id === cat.id ? g.black.id : g.white.id;
  if (one === ann.id){ A.send(JSON.stringify({ t: 'chat', text: 'hey' })); await until(() => A.inbox.some(m => m.t === 'chat')); await new Promise(r => setTimeout(r, 60)); assert.ok(!C.inbox.some(m => m.t === 'chat'), 'cat muted ann'); C.send(JSON.stringify({ t: 'chat', text: 'hi' })); await until(() => A.inbox.filter(m => m.t === 'chat').length === 2); }
  assert.ok(one === ann.id || one === ben.id);
});

test('privacy: who can challenge, ask, write, see you here, and see your friends', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'), cat = s.user('cat'); await s.friends(ann, ben); await ann.get('/api/challenges');
  const set = b => ann.post('/api/people/settings', b), sees = async u => (await u.get('/api/users/ann/with-me')).json.status;
  assert.deepEqual((await ann.get('/api/people/settings')).json, { challenges: 'everyone', requests: 'everyone', seen: 'friends', messages: 'friends', list: 'friends' });
  assert.equal((await set({ seen: 'maybe' })).status, 400); assert.equal((await set({ list: 'constructor' })).status, 400);
  assert.equal((await sees(ben)).state, 'online'); assert.equal(await sees(cat), null);
  await set({ seen: 'everyone' }); assert.equal((await sees(cat)).state, 'online'); await set({ seen: 'nobody' }); assert.equal(await sees(ben), null);
  await set({ challenges: 'friends' }); assert.equal((await cat.post('/api/challenges', { to: 'ann', mode: 'turns' })).status, 403); assert.equal((await ben.post('/api/challenges', { to: 'ann', mode: 'turns' })).status, 201);
  await set({ challenges: 'nobody' }); assert.equal((await ben.post('/api/challenges', { to: 'ann', mode: 'turns' })).status, 403);
  await set({ requests: 'nobody' }); assert.equal((await cat.post('/api/friends/ann')).status, 403);
  await set({ messages: 'nobody' }); assert.equal((await ben.post('/api/messages/ann', { text: 'hi' })).status, 403); assert.equal((await ann.post('/api/messages/ben', { text: 'hi' })).status, 403);
  // the list of friends: friends by default
  const list = async u => [(await u.get('/api/users/ann')).json.friends.length, (await u.get('/api/users/ann/card')).json.friendCount];
  assert.deepEqual(await list(ben), [1, 1]); assert.deepEqual(await list(cat), [0, 0]); assert.deepEqual(await list(s.anon), [0, 0]); assert.deepEqual(await list(ann), [1, 1]);
  await set({ list: 'everyone' }); assert.deepEqual(await list(s.anon), [1, 1]); await set({ list: 'nobody' }); assert.deepEqual(await list(ben), [0, 0]);
});

test('a friend request that was turned down can\u2019t be sent again and again', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben');
  await ben.post('/api/friends/ann'); await ann.del('/api/friends/ben'); assert.equal((await ben.post('/api/friends/ann')).status, 403);
  s.clock.t += 31 * 864e5; assert.equal((await ben.post('/api/friends/ann')).status, 201, 'a month later they may ask once more');
  await ben.del('/api/friends/ann'); assert.equal((await ben.post('/api/friends/ann')).status, 201, 'taking back your own is no refusal');
  assert.equal((await ann.post('/api/friends/ben')).json.status, 'friends');
});

test('who is here: from their own browser, a game, or the last time; nothing about a simulated player', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'); await s.friends(ann, ben); const f = async () => (await ann.get('/api/friends')).json.friends.find(x => x.username === 'ben');
  assert.equal((await f()).status, null, 'never here since this was added: nothing is said'); await ben.get('/api/challenges'); assert.deepEqual((await f()).status, { state: 'online' });
  s.clock.t += HERE_MS + 1; const st = (await f()).status; assert.equal(st.state, 'away'); assert.ok(st.at <= s.clock.t - HERE_MS);
  const c = (await ann.post('/api/challenges', { to: 'ben', mode: 'turns', rated: false })).json; await ben.post(`/api/challenges/${c.id}/accept`);
  const A = await ann.ws(), B = await ben.ws(); for (const w of [A, B]) w.send(JSON.stringify({ t: 'join', challenge: c.id })); await until(() => A.inbox.some(m => m.t === 'start'));
  assert.deepEqual((await f()).status, { state: 'playing', mode: 'turns', watch: false }, 'a private game: that they play, not against whom');
  const cat = s.user('cat'), map = (await cat.get('/api/presence')).json.games; assert.ok(!map.some(g => [g.a.username, g.b.username].includes('ann')), 'a game between friends is not on the map');
  assert.equal((await f()).is_bot, undefined);
  const sim = community.pool().find(p => /^[\w-]+$/.test(p.username)); await ann.post('/api/friends/' + sim.username); s.db.prepare('UPDATE friends SET accepted_at = 1 WHERE accepted_at IS NULL').run();
  const x = (await ann.get('/api/friends')).json.friends.find(u => u.username === sim.username); assert.equal(x.status, null); assert.equal(x.canWrite, false); assert.ok(!JSON.stringify(x).includes('is_bot'));
  assert.ok(!(await ann.get('/api/friends/board')).json.rows.some(r => r.username === sim.username), 'tables of friends are accounts only');
});

test('messages: friends only, cleaned, limited, read, deleted by whoever wrote them', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'), cat = s.user('cat'); await s.friends(ann, ben);
  assert.equal((await cat.post('/api/messages/ann', { text: 'buy this' })).status, 403); assert.equal((await cat.get('/api/messages/ann')).status, 403); assert.equal((await s.anon.get('/api/messages/ann')).status, 401);
  for (const text of ['', '  \n ', '\u200b\u202e', null, 5, { a: 1 }]) assert.equal((await ben.post('/api/messages/ann', { text })).status, 400, JSON.stringify(text)); assert.equal((await ben.post('/api/messages/ann', { text: 'x'.repeat(501) })).status, 400);
  const m = await ben.post('/api/messages/ann', { text: ' <b>hi</b> \u202egnp.exe\n\n\n\nthere ' }); assert.equal(m.status, 201); assert.equal(m.json.text, '<b>hi</b> gnp.exe\n\nthere', 'kept as text; the page escapes it');
  const b = (await ann.get('/api/challenges')).json.social; assert.equal(b.unread, 1); assert.deepEqual(b.news.filter(n => n.kind === 'message').map(n => n.from.username), ['ben']);
  const got = (await ann.get('/api/messages/ben')).json; assert.equal(got.messages.length, 1); assert.equal(got.messages[0].mine, false); assert.equal((await ann.get('/api/messages/ben?after=' + m.json.id)).json.messages.length, 0);
  await ann.post('/api/messages/ben/read', { upto: m.json.id }); assert.equal((await ann.get('/api/challenges')).json.social.unread, 0);
  assert.equal((await ann.del('/api/messages/ben/' + m.json.id)).status, 404, 'not hers to delete'); assert.equal((await ben.del('/api/messages/ann/' + m.json.id)).status, 200); assert.equal((await ann.get('/api/messages/ben')).json.messages.length, 0);
  await ann.post('/api/people/ben/mute'); await ben.post('/api/messages/ann', { text: 'psst' }); const q = (await ann.get('/api/challenges')).json.social; assert.equal(q.unread, 0); assert.ok(!q.news.some(n => n.kind === 'message'), 'no notice from someone muted');
  let last = 0; for (let i = 0; i < 25; i++) last = (await ben.post('/api/messages/ann', { text: 'spam ' + i })).status; assert.equal(last, 429);
  s.clock.t += 61000; const n = s.db.prepare('INSERT INTO people_messages (from_id, to_id, text, created_at) VALUES (?, ?, ?, ?)'); for (let i = 0; i < 400; i++) n.run(ben.id, ann.id, 'old', s.clock.t);
  for (let i = 0; i < 20; i++) await ann.post('/api/messages/ben', { text: 'x' }); assert.ok(s.db.prepare('SELECT COUNT(*) AS n FROM people_messages').get().n <= 320, 'only the newest are kept');
  assert.equal(clean('a\u0000b\u2066c', 10), 'abc'); assert.equal(clean('\u{1F468}\u200d\u{1F469}', 10), '\u{1F468}\u200d\u{1F469}'); assert.equal(clean('x\u{1F600}', 2), 'x', 'never half an emoji');
});

test('an invite link makes friends in one press, can be replaced, and says nothing to strangers but the name', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'), code = (await ann.get('/api/me/invite')).json.code; assert.match(code, /^[a-z2-9]{10}$/); assert.equal((await ann.get('/api/me/invite')).json.code, code);
  const pub = (await s.anon.get('/api/invites/' + code)).json; assert.equal(pub.username, 'ann'); assert.deepEqual(Object.keys(pub).sort(), ['avatar', 'country', 'elo_realtime', 'elo_turns', 'friends', 'mine', 'username']);
  assert.equal((await s.anon.post('/api/invites/' + code)).status, 401); assert.equal((await ann.post('/api/invites/' + code)).status, 400);
  await ann.post('/api/people/settings', { requests: 'nobody' }); assert.equal((await ben.post('/api/invites/' + code)).status, 201); assert.deepEqual((await ann.get('/api/friends')).json.friends.map(f => f.username), ['ben']);
  assert.deepEqual((await ann.get('/api/challenges')).json.social.news.map(n => [n.kind, n.from.username]), [['friend', 'ben']]); await ann.post('/api/people/told'); assert.deepEqual((await ann.get('/api/challenges')).json.social.news, []);
  assert.equal((await ben.post('/api/invites/' + code)).json.status, 'friends', 'twice is fine'); assert.equal((await ann.get('/api/me/invite')).json.used, 1);
  const next = (await ann.post('/api/me/invite/reset')).json.code; assert.notEqual(next, code); assert.equal((await s.anon.get('/api/invites/' + code)).status, 404); for (const x of ['zzzzzzzzzz', 'x', "a'--------", '__proto__']) assert.equal((await s.anon.get('/api/invites/' + encodeURIComponent(x))).status, 404);
});

test('reports: with what was said, once a day for one reason, and only the admin reads them', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'), boss = s.user('owner', { admin: true }); await s.friends(ann, ben); await ben.post('/api/messages/ann', { text: 'you are awful' }); s.people.heard(ben.id, ann.id, 'and slow');
  assert.equal((await ann.post('/api/reports', { name: 'ben', reason: 'toString' })).status, 400); assert.equal((await ann.post('/api/reports', { name: 'ann', reason: 'chat' })).status, 400);
  assert.equal((await ann.post('/api/reports', { name: 'ben', reason: 'chat', note: 'every game' })).status, 201); assert.equal((await ann.post('/api/reports', { name: 'ben', reason: 'chat' })).status, 200);
  assert.equal((await ann.get('/api/admin/reports')).status, 403); assert.equal((await s.anon.get('/api/admin/reports')).status, 401);
  const r = (await boss.get('/api/admin/reports')).json; assert.equal(r.open, 1); assert.equal(r.reports[0].about, 'ben'); assert.equal(r.reports[0].note, 'every game'); assert.deepEqual(r.reports[0].context.map(c => c.text).sort(), ['and slow', 'you are awful']);
  assert.equal((await ann.post('/api/admin/reports/' + r.reports[0].id, { done: true })).status, 403); await boss.post('/api/admin/reports/' + r.reports[0].id, { done: true }); assert.equal((await boss.get('/api/admin/reports')).json.open, 0);
  assert.ok(!JSON.stringify((await ben.get('/api/challenges')).json).includes('report'), 'they aren\u2019t told');
});

test('activity and suggestions come from saved games between accounts, and leave out whoever wants to be left out', async t => {
  const s = await start(t), ann = s.user('ann'), ben = s.user('ben'), cat = s.user('cat'), dan = s.user('dan'); await s.friends(ann, ben); await s.friends(ben, dan);
  const { recordGame } = require('../server/ratings.js'); let k = 0; const game = (w, b, win, ago) => recordGame(s.db, { id: 'g' + k++, mode: 'turns', rated: false, white: { id: w.id }, black: { id: b.id }, winner: win, reason: 'x', rulesVersion: 1, params: {}, seed: 1, countdown: 1, moves: [], ticks: 1, startedAt: s.clock.t - ago - 1e5, endedAt: s.clock.t - ago });
  game(ben, cat, 'w', 5e5); game(cat, ben, 'w', 9e5); game(ann, cat, 'w', 36e5); game(ben, dan, 'draw', 864e5);
  const m = (await ann.get('/api/friends/more')).json; assert.deepEqual(m.activity.map(a => [a.who.username, a.n, a.w, a.l, a.d, a.opponent]), [['ben', 2, 1, 1, 0, 'cat'], ['ben', 1, 0, 0, 1, 'dan']]);
  assert.deepEqual(m.suggestions.map(x => [x.username, x.why]), [['cat', 'played'], ['dan', 'shared']]); assert.ok(!JSON.stringify(m).includes('is_bot') && !JSON.stringify(m).includes('"id":' + ben.id));
  await cat.post('/api/people/settings', { requests: 'nobody' }); await ben.post('/api/people/settings', { list: 'nobody', seen: 'nobody' }); const q = (await ann.get('/api/friends/more')).json; assert.deepEqual(q, { activity: [], suggestions: [] });
});

test('pages: scripts parse, player text is always escaped, and the wording never pushes', () => {
  for (const f of ['site/friends.html', 'site/u.html', 'site/invite.html', 'site/reports.html', 'site/social.js']){
    const src = read(f), code = f.endsWith('.html') ? [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]) : [src]; for (const c of code) assert.doesNotThrow(() => new vm.Script(c, { filename: f }));
    assert.doesNotMatch(src, /\son(click|error|load)=/, f); assert.doesNotMatch(src, /hurry|miss(es)? you|don.t lose|only \d+ left/i, f); assert.doesNotMatch(src, /is_bot|simulated/i, f);
    for (const m of src.matchAll(/\$\{([^{}]*\b(?:username|\.text|\.note|\.name)\b[^{}]*)\}/g)) assert.match(m[1], /esc\(|encodeURIComponent|enc\(|prof\(|S\.|avatar|flag|\?|=>|\w+\(/, f + ': ' + m[1]);
  }
  for (const f of ['site/friends.html', 'site/u.html', 'site/leaderboard.html', 'site/ladder.html', 'site/invite.html']) assert.match(read(f), /\/social\.js/); assert.match(read('site/play.html'), /data-friends-now/); assert.match(read('site/site.js'), /C2Social\.feed/); assert.match(read('chess-two/index.html'), /chat-who/);
});
