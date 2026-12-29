// Friends, player search, challenges (rated and unrated), and everyone's games counting the same.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');

async function start(){
  const a = createApp({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } });
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function user(name){
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json };
    };
    const u = { get: x => call('GET', x), post: (x, b) => call('POST', x, b || {}), del: x => call('DELETE', x) };
    assert.equal((await u.post('/api/signup', { username: name, password: 'longenough' })).status, 201);
    u.ws = () => new Promise((ok, bad) => {
      const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie } });
      ws.inbox = []; ws.waiters = [];
      ws.on('message', d => { const m = JSON.parse(d); ws.inbox.push(m); ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true))); });
      ws.on('open', () => ok(ws)); ws.on('error', bad);
    });
    return u;
  }
  return { ...a, base, user, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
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

// challenge `to` from `from`, accept, both join, then `from` resigns. Returns the start message seen by `from`.
async function playChallenge(t, from, to, mode, rated){
  const c = (await from.post('/api/challenges', { to: to.name, mode, rated })).json;
  const A = await from.ws(), B = await to.ws();
  await next(A, is('hello')); await next(B, is('hello'));
  send(A, { t: 'join', challenge: c.id });
  await next(A, is('waiting'));
  const inc = (await to.get('/api/challenges')).json.incoming;
  assert.equal(inc.length, 1); assert.equal(inc[0].from.username, from.name);
  assert.equal((await to.post('/api/challenges/' + c.id + '/accept')).status, 200);
  send(B, { t: 'join', challenge: c.id });
  const [sa] = await Promise.all([next(A, is('start')), next(B, is('start'))]);
  send(A, { t: 'resign' });
  await next(A, is('over')); await next(B, is('over'));
  await wait(50);
  A.close(); B.close();
  return sa;
}

test('friends: request, accept, see each other, remove; player search', async () => {
  const t = await start();
  const a = await t.user('ann'), b = await t.user('ben');
  assert.equal((await a.post('/api/friends/ben')).json.status, 'sent');
  assert.equal((await a.get('/api/users/ben')).json.friend, 'sent');
  assert.equal((await b.get('/api/users/ann')).json.friend, 'received');
  assert.deepEqual((await b.get('/api/friends')).json.incoming.map(x => x.username), ['ann']);
  assert.equal((await b.post('/api/friends/ann')).json.status, 'friends');
  assert.deepEqual((await a.get('/api/friends')).json.friends.map(x => x.username), ['ben']);
  assert.deepEqual((await a.get('/api/users/ben')).json.friends, ['ann']);
  assert.equal((await a.get('/api/users/ann')).json.friend, 'self');
  assert.equal((await a.post('/api/friends/ann')).status, 400);
  assert.equal((await a.post('/api/friends/nobody')).status, 404);
  assert.deepEqual((await a.get('/api/users?q=b')).json.map(x => x.username), ['ben']);
  assert.deepEqual((await a.get('/api/users?q=%25')).json, []);
  await b.del('/api/friends/ann');
  assert.deepEqual((await a.get('/api/friends')).json.friends, []);
  await t.stop();
});

test('challenges: rated changes ratings, unrated does not, decline and cancel reach the challenger', async () => {
  const t = await start();
  const a = await t.user('ann'), b = await t.user('ben');
  a.name = 'ann'; b.name = 'ben';
  const s1 = await playChallenge(t, a, b, 'turns', false);
  assert.equal(s1.game.rated, false);
  let pa = (await a.get('/api/users/ann')).json;
  assert.equal(pa.turns.elo, 1200); assert.equal(pa.turns.games, 0);
  assert.equal(pa.games.length, 1); assert.equal(pa.games[0].rated, false);

  const s2 = await playChallenge(t, a, b, 'realtime', true);
  assert.equal(s2.game.rated, true); assert.equal(s2.game.mode, 'realtime');
  pa = (await a.get('/api/users/ann')).json;
  assert.ok(pa.realtime.elo < 1200, 'ann resigned a rated game and lost points'); assert.equal(pa.realtime.games, 1);

  // decline: the challenger waiting on the game page hears about it
  const c = (await a.post('/api/challenges', { to: 'ben', mode: 'turns' })).json;
  assert.equal(c.rated, true, 'rated unless asked otherwise');
  const A = await a.ws(); await next(A, is('hello'));
  send(A, { t: 'join', challenge: c.id }); await next(A, is('waiting'));
  assert.equal((await a.post('/api/challenges/' + c.id + '/accept')).status, 403, 'only ben can accept');
  await b.post('/api/challenges/' + c.id + '/decline');
  const m = await next(A, x => x.t === 'challenge' && x.c.status === 'declined');
  assert.equal(m.c.to.username, 'ben');
  send(A, { t: 'join', challenge: c.id });
  await next(A, x => x.t === 'error');
  A.close();
  const d = (await a.post('/api/challenges', { to: 'ben', mode: 'turns' })).json;
  await a.post('/api/challenges/' + d.id + '/cancel');
  assert.deepEqual((await b.get('/api/challenges')).json.incoming, []);
  await t.stop();
});

test('the practice opponent is a player like any other: rated games, nothing marking it out', async () => {
  const t = await start();
  const a = await t.user('ann'), bot = await t.user('practice-bot');
  a.name = 'ann'; bot.name = 'practice-bot';
  const me = (await bot.get('/api/me')).json;
  assert.equal(me.is_bot, undefined, 'is_bot is never sent');
  const s = await playChallenge(t, a, bot, 'turns', true);
  assert.equal(s.game.rated, true);
  const A = await a.ws(), B = await bot.ws();
  await next(A, is('hello')); await next(B, is('hello'));
  send(A, { t: 'queue', mode: 'turns' }); send(B, { t: 'queue', mode: 'turns' });
  const st = await next(A, is('start'));
  assert.equal(st.game.rated, true);
  send(B, { t: 'resign' }); await next(A, is('over')); await wait(50);
  A.close(); B.close();
  const pa = (await a.get('/api/users/ann')).json;
  assert.equal(pa.turns.games, 2); assert.equal(pa.games.length, 2);
  assert.ok(pa.games.every(g => g.rated));
  assert.equal(pa.is_bot, undefined);
  assert.equal((await a.get('/api/users/practice-bot')).json.is_bot, undefined);
  assert.ok((await a.get('/api/users?q=practice')).json.every(u => u.is_bot === undefined));
  await t.stop();
});

test('two guests play a rated game: real ratings', async () => {
  const t = await start();
  const mk = async () => {
    let cookie = '';
    const r = await fetch(t.base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    cookie = r.headers.get('set-cookie').split(';')[0];
    const me = await r.json();
    const ws = await new Promise((ok, bad) => {
      const w = new WebSocket(t.base.replace('http', 'ws') + '/ws', { headers: { cookie } });
      w.inbox = []; w.waiters = [];
      w.on('message', d => { const m = JSON.parse(d); w.inbox.push(m); w.waiters = w.waiters.filter(x => !(x.f(m) && (x.ok(m), true))); });
      w.on('open', () => ok(w)); w.on('error', bad);
    });
    return { me, ws };
  };
  const a = await mk(), b = await mk();
  await next(a.ws, is('hello')); await next(b.ws, is('hello'));
  send(a.ws, { t: 'queue', mode: 'turns' }); send(b.ws, { t: 'queue', mode: 'turns' });
  const st = await next(a.ws, is('start'));
  assert.equal(st.game.rated, true);
  send(a.ws, { t: 'resign' }); await next(a.ws, is('over')); await next(b.ws, is('over')); await wait(50);
  a.ws.close(); b.ws.close();
  // both are rated; the leaderboard is the top 100 of everyone, so check their profiles
  const pa = await (await fetch(t.base + '/api/users/' + a.me.username)).json(), pb = await (await fetch(t.base + '/api/users/' + b.me.username)).json();
  assert.equal(pa.turns.games, 1); assert.equal(pb.turns.games, 1);
  assert.ok(pb.turns.elo > pa.turns.elo);
  assert.equal((await (await fetch(t.base + '/api/leaderboard?mode=turns')).json()).length, 100);
  await t.stop();
});

test('an unrated turn-based challenge can pick a clock; a rated one always has the official clock', async () => {
  const t = await start(); const a = await t.user('ann'), b = await t.user('ben');
  for (const tc of ['7+7', 'constructor', 5]) assert.equal((await a.post('/api/challenges', { to: 'ben', mode: 'turns', rated: false, tc })).status, 400, String(tc));
  const r = (await a.post('/api/challenges', { to: 'ben', mode: 'turns', rated: true, tc: '1+1' })).json; assert.ok(!r.tc, 'rated: no clock of its own'); await a.post('/api/challenges/' + r.id + '/cancel');
  const c = (await a.post('/api/challenges', { to: 'ben', mode: 'turns', rated: false, tc: '10+5' })).json; assert.equal(c.tc, '10+5');
  assert.equal((await b.get('/api/challenges')).json.incoming[0].tc, '10+5', 'ben sees it before saying yes');
  const A = await a.ws(), B = await b.ws(); await next(A, is('hello')); await next(B, is('hello'));
  await b.post('/api/challenges/' + c.id + '/accept'); send(A, { t: 'join', challenge: c.id }); send(B, { t: 'join', challenge: c.id });
  const [s] = await Promise.all([next(A, is('start')), next(B, is('start'))]), g = [...t.live.games.values()][0].game;
  assert.equal(g.P.clockMin, 10); assert.equal(g.P.increment, 5); assert.equal(s.game.rated, false);
  A.close(); B.close(); await t.stop();
});
