// Regular chess online (server/chess.js): matchmaking, links, challenges, refereeing, clocks, draws, ratings, records.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const { simChess, ratingOf } = require('../server/chess.js');
const community = require('../server/community.js');

const open = []; // every server a test starts is stopped after it, also when it fails
test.afterEach(() => Promise.all(open.splice(0).map(f => f())));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function start(chess = {}, more = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false, chess }, more));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function guest(){
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      return { status: res.status, json: await res.json().catch(() => null) };
    };
    const u = { cookie: () => cookie, get: x => call('GET', x), post: (x, b) => call('POST', x, b || {}) };
    u.name = (await u.post('/api/guest')).json.username;
    u.ws = (where = '/chess-ws') => new Promise((ok, bad) => {
      const ws = new WebSocket(base.replace('http', 'ws') + where, { headers: { cookie } });
      ws.inbox = []; ws.waiters = [];
      ws.on('message', d => { ws.inbox.push(JSON.parse(d)); ws.waiters.splice(0).forEach(f => f()); });
      ws.say = m => ws.send(JSON.stringify(m));
      // the next unread message that fits, now or later
      ws.next = async (f, ms = 8000) => {
        const fit = typeof f === 'string' ? m => m.t === f : f, end = Date.now() + ms;
        for (;;){
          const i = ws.inbox.findIndex(fit);
          if (i >= 0) return ws.inbox.splice(i, 1)[0];
          if (Date.now() > end) throw new Error('timed out waiting for ' + f + '; have ' + JSON.stringify(ws.inbox).slice(0, 400));
          await Promise.race([new Promise(r => ws.waiters.push(r)), wait(200)]);
        }
      };
      ws.on('open', () => ok(ws)); ws.on('error', bad);
    });
    return u;
  }
  // two players in a game made by a friend link; W and B are their sockets by colour
  async function linked(o = {}){
    const a = await guest(), b = await guest(), A = await a.ws(), B = await b.ws();
    A.say(Object.assign({ t: 'invite', tc: '5+0', color: 'w' }, o));
    const { code } = await A.next('invited');
    B.say({ t: 'join', code });
    const ga = (await A.next('game')).game, gb = (await B.next('game')).game;
    return ga.side === 'w' ? { W: A, B, w: a, b, ga, gb } : { W: B, B: A, w: b, b: a, ga, gb };
  }
  const stop = () => new Promise(r => { if (!server.listening) return r(); a.chess.close(); a.live.close(); server.close(r); server.closeAllConnections(); });
  open.push(stop);
  return { ...a, base, guest, linked, stop };
}
// plays moves in turn, waiting for the server to pass each one on
async function play(p, moves, from = 0){
  let last;
  for (const [i, m] of moves.split(' ').entries()){
    const n = from + i, [me, them] = n % 2 ? [p.B, p.W] : [p.W, p.B];
    me.say({ t: 'move', m, ply: n });
    last = await them.next(x => x.t === 'move' && x.ply === n + 1); await me.next(x => x.t === 'move' && x.ply === n + 1);
    assert.equal(last.m, m);
  }
  return last;
}

test('ranked: two players are paired, checkmate ends it, and only the regular chess rating changes', async () => {
  const t = await start();
  const a = await t.guest(), b = await t.guest(), A = await a.ws(), B = await b.ws();
  A.say({ t: 'queue', tc: '30+0' }); assert.match((await A.next('error')).error, /ranked/);
  A.say({ t: 'queue', tc: '5+0' }); await A.next('queued');
  B.say({ t: 'queue', tc: '10+0' }); await B.next('queued');
  await wait(300); assert.equal(t.chess.games.size, 0, 'different clocks are not paired');
  B.say({ t: 'queue', tc: '5+0' });
  const ga = (await A.next('game')).game, gb = (await B.next('game')).game;
  assert.equal(ga.id, gb.id); assert.notEqual(ga.side, gb.side); assert.equal(ga.rated, true);
  assert.deepEqual(ga.clock, { w: 300000, b: 300000 }); assert.equal(ga.running, false);
  const p = ga.side === 'w' ? { W: A, B } : { W: B, B: A };
  await play(p, 'f2f3 e7e5 g2g4 d8h4');
  const o = await A.next('over');
  assert.deepEqual([o.result.winner, o.result.code], ['b', 'checkmate']);
  assert.deepEqual([o.elo.w.after, o.elo.b.after], [1184, 1216]);
  const black = ga.side === 'b' ? a : b, me = (await black.get('/api/chess/me')).json;
  assert.deepEqual([me.elo, me.games, me.recent.length], [1216, 1, 1]);
  // a real game on a day keeps the streak, and pays nothing: no quest counts regular chess
  const day = (await black.get('/api/today')).json;
  assert.equal(day.streak.days, 1); assert.ok(day.quests.every(q => !q.have && !q.done));
  const old = (await black.get('/api/me')).json;
  assert.deepEqual([old.elo_turns, old.elo_realtime, old.games_turns, old.coins], [1200, 1200, 0, old.coins]);
  const g = (await a.get('/api/chess/games/' + ga.id)).json;
  assert.deepEqual(g.moves.map(m => m[0]), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.equal(g.tc, '5+0'); assert.equal(g.reason, 'Checkmate');
  assert.equal((await a.get('/api/chess/users/' + black.name)).json.elo, 1216);
  assert.ok((await a.get('/api/chess/leaderboard')).json.length > 50);
  assert.equal((await a.get('/api/chess/games/nope')).status, 404);
  // rematch: both ask, colours swap
  A.say({ t: 'rematch' }); await B.next('rematch'); B.say({ t: 'rematch' });
  assert.notEqual((await A.next('game')).game.side, ga.side);
  await t.stop();
});

test('the server refuses bad moves, wrong turns and repeats, and puts the page right', async () => {
  const t = await start(), p = await t.linked();
  assert.equal(p.ga.rated, false); assert.equal(p.ga.side, 'w', 'the maker asked for white');
  for (const m of [{ m: 'e2e5', ply: 0 }, { m: 'e7e5', ply: 0 }, { m: 'e2e4', ply: 1 }, { m: {}, ply: 0 }, { m: 'O-O', ply: 0 }, {}]){
    p.W.say(Object.assign({ t: 'move' }, m)); await p.W.next('rej');
    assert.deepEqual((await p.W.next('game')).game.moves, []);
  }
  p.B.say({ t: 'move', m: 'e7e5', ply: 0 }); await p.B.next('rej');
  await play(p, 'e2e4 e7e5');
  p.B.say({ t: 'move', m: 'd7d5', ply: 1 }); await p.B.next('rej');
  p.W.send('not json'); assert.equal((await p.W.next('error')).error, 'bad json');
  p.W.send('null'); await p.W.next('error');
  p.W.say({ t: 'queue', tc: '5+0' }); assert.match((await p.W.next('error')).error, /in progress/);
  p.W.say({ t: 'resign' });
  const o = await p.B.next('over'); assert.equal(o.result.winner, 'b'); assert.equal(o.elo, null, 'unrated');
  assert.equal(ratingOf(t.db, t.db.prepare('SELECT id FROM users WHERE username = ?').get(p.w.name).id).elo, 1200);
  await t.stop();
});

test('friend links: details, expiry, and a maker who has left', async () => {
  const t = await start(), a = await t.guest(), b = await t.guest(), A = await a.ws(), B = await b.ws();
  A.say({ t: 'invite', tc: '3+2', rated: true, color: 'b' });
  const i = await A.next('invited');
  const d = (await b.get('/api/chess/invites/' + i.code)).json;
  assert.deepEqual([d.from.username, d.tc, d.rated, d.color, d.here, d.mine], [a.name, '3+2', true, 'w', true, false]);
  A.say({ t: 'join', code: i.code }); assert.equal((await A.next('invited')).code, i.code, 'your own link just waits');
  A.close(); await wait(100);
  B.say({ t: 'join', code: i.code }); assert.match((await B.next('error')).error, /left the page/);
  const A2 = await a.ws(); await A2.next('hello');
  B.say({ t: 'join', code: i.code });
  assert.equal((await B.next('game')).game.side, 'w'); await A2.next('game');
  assert.equal((await b.get('/api/chess/invites/' + i.code)).status, 404, 'a link works once');
  B.say({ t: 'abort' }); assert.equal((await A2.next('over')).result.winner, null);
  assert.equal((await b.get('/api/chess/me')).json.recent.length, 0, 'called off: not saved');
  B.say({ t: 'join', code: '__proto__' }); await B.next('error');
  await t.stop();
});

test('clocks: they start after both first moves, add the increment, and a flag loses', async () => {
  let t0 = 1e12, skew = 0; const real = Date.now();
  const t = await start({ now: () => t0 + (Date.now() - real) + skew }), p = await t.linked({ tc: '3+2' });
  await play(p, 'e2e4'); skew += 20000;
  const m = await play(p, 'e7e5', 1);
  assert.deepEqual(m.clock, { w: 180000, b: 180000 }); assert.equal(m.running, true);
  skew += 10000;
  const c = (await play(p, 'g1f3', 2)).clock;
  assert.ok(Math.abs(c.w - 172000) < 1500, 'ten seconds used, two added: ' + c.w); assert.equal(c.b, 180000);
  skew += 180000;
  const o = await p.W.next('over');
  assert.deepEqual([o.result.winner, o.result.code, o.clock.b], ['w', 'time', 0]);
  // nobody moves: called off
  const q = await t.linked(); skew += 31000;
  assert.equal((await q.W.next('over')).result.winner, null);
  await t.stop();
});

test('draws: offer, decline, no nagging, agree', async () => {
  const t = await start(), p = await t.linked();
  p.W.say({ t: 'draw', a: 'offer' }); await p.W.next('rej');
  await play(p, 'e2e4 e7e5');
  p.B.say({ t: 'draw', a: 'accept' }); // nothing to accept
  p.W.say({ t: 'draw', a: 'offer' }); await p.B.next(m => m.t === 'draw' && m.a === 'offer');
  p.B.say({ t: 'draw', a: 'decline' }); await p.W.next(m => m.t === 'draw' && m.a === 'decline');
  p.W.say({ t: 'draw', a: 'offer' }); assert.match((await p.W.next('rej')).error, /few more moves/);
  p.B.say({ t: 'draw', a: 'offer' }); await p.W.next(m => m.t === 'draw' && m.a === 'offer');
  p.W.say({ t: 'draw', a: 'accept' });
  assert.deepEqual((await p.B.next('over')).result, { winner: 'draw', code: 'agreed', reason: 'Draw agreed' });
  await t.stop();
});

test('leaving: come back and carry on, or stay away and lose', async () => {
  const t = await start({ disconnectMs: 500 }), p = await t.linked();
  await play(p, 'e2e4 e7e5');
  p.B.close(); await p.W.next('away');
  const B2 = await p.b.ws(), h = await B2.next('hello');
  assert.deepEqual([h.game.side, h.game.moves.length], ['b', 2]); await p.W.next('back');
  B2.close();
  const o = await p.W.next('over'); assert.deepEqual([o.result.winner, o.result.code], ['w', 'left']);
  await t.stop();
});

test('challenges from the Friends page work for regular chess and stay out of the other game', async () => {
  const t = await start(), a = await t.guest(), b = await t.guest();
  assert.equal((await a.post('/api/challenges', { to: b.name, mode: 'chess' })).status, 400, 'needs a time control');
  assert.equal((await a.post('/api/challenges', { to: b.name, mode: 'chess', tc: 'constructor' })).status, 400);
  const c = (await a.post('/api/challenges', { to: b.name, mode: 'chess', tc: '10+0', rated: false })).json;
  assert.deepEqual([c.mode, c.tc, c.rated], ['chess', '10+0', false]);
  const A = await a.ws(), B = await b.ws(), X = await b.ws('/ws');
  A.say({ t: 'challenge', id: c.id }); await A.next('waiting');
  X.say({ t: 'join', challenge: c.id }); assert.match((await X.next('error')).error, /no longer open/);
  await b.post('/api/challenges/' + c.id + '/accept');
  B.say({ t: 'challenge', id: c.id });
  const g = (await A.next('game')).game; assert.deepEqual([g.tc, g.rated], ['10+0', false]);
  assert.equal(t.live.games.size, 0);
  assert.equal((await b.get('/api/challenges')).json.incoming.length, 0);
  await t.stop();
});

test('a simulated player sits down when nobody is waiting, plays legal moves, and is never marked in the data', async () => {
  const t = await start({ simWait: [0, 0.1], simAccept: [0, 0.1], simSpeed: 200 }, { community: undefined });
  const a = await t.guest(), A = await a.ws();
  A.say({ t: 'queue', tc: '3+2' });
  const g = (await A.next('game')).game, me = g.side, opp = me === 'w' ? g.black : g.white;
  assert.ok(community.find(opp.username)); assert.ok(Math.abs(opp.elo - 1200) <= 150);
  // names are left out: julesimorel is one of the simulated players, and has "sim" in it
  assert.ok(!/is_bot|sim/i.test(JSON.stringify(g).replaceAll(opp.username, '')), JSON.stringify(g));
  const C = require('../engine/chess.js'), game = C.create();
  while (game.list.length < 12 && !game.status().over){
    const ply = game.list.length;
    if (game.turn === me) A.say({ t: 'move', m: game.moves()[0].uci, ply });
    const m = await A.next(x => x.t === 'move' && x.ply === ply + 1);
    assert.ok(game.move(m.m), m.m);
  }
  if (!game.status().over){ A.say({ t: 'resign' }); await A.next('over'); }
  assert.equal((await a.get('/api/chess/me')).json.recent.length, 1);
  // a challenge is answered too
  const free = community.pool().find(p => p.username !== opp.username);
  const c = (await a.post('/api/challenges', { to: free.username, mode: 'chess', tc: '5+0', rated: false })).json;
  A.say({ t: 'challenge', id: c.id });
  assert.equal((await A.next('game')).game.rated, false);
  assert.ok(simChess(free).elo >= 700);
  await t.stop();
});

test('without simulated players a lone player just waits', async () => {
  const t = await start({ simWait: [0, 0.1] }), a = await t.guest(), A = await a.ws();
  A.say({ t: 'queue', tc: '3+2' }); await A.next('queued'); await wait(900);
  assert.equal(t.chess.games.size, 0);
  const res = await new Promise(ok => { const ws = new WebSocket(t.base.replace('http', 'ws') + '/chess-ws'); ws.on('error', e => ok(e.message)); ws.on('open', () => ok('open')); });
  assert.match(res, /401/, 'logged-out visitors are refused');
  await t.stop();
});

test('the socket: other sites, floods, too many tabs, dead connections, signing out, and a restart', async () => {
  const t = await start({ heartbeatMs: 150, disconnectMs: 60000 }), a = await t.guest();
  const from = origin => new Promise(ok => {
    const ws = new WebSocket(t.base.replace('http', 'ws') + '/chess-ws', { headers: Object.assign({ cookie: a.cookie() }, origin && { origin }) });
    ws.on('open', () => { ok('open'); ws.close(); }); ws.on('error', e => ok(e.message));
  });
  assert.match(await from('https://evil.example'), /403/); assert.equal(await from(t.base), 'open'); assert.equal(await from(), 'open');
  // a flood is ignored, then cut off, and the server carries on
  const F = await a.ws(), gone = new Promise(r => F.on('close', r));
  for (let i = 0; i < 1300; i++) F.say({ t: 'nonsense' });
  assert.equal(await gone, 1008); assert.ok(F.inbox.length < 200);
  F.on('error', () => {});
  const big = await a.ws(), bye = new Promise(r => big.on('close', r)); big.send('x'.repeat(5000)); await bye;
  const tabs = []; for (let i = 0; i < 10; i++) tabs.push(await a.ws());
  await wait(50); assert.equal(tabs.filter(w => w.readyState === 1).length, 8);
  tabs.forEach(w => w.terminate());
  // one side goes silent without closing: noticed, and the other side is told
  const p = await t.linked(); await play(p, 'e2e4 e7e5');
  p.B.pong = () => {}; p.B._receiver.removeAllListeners('ping');
  assert.equal((await p.W.next('away')).side, 'b');
  // signed out: disconnected
  const out = new Promise(r => p.W.on('close', r)); await p.w.post('/api/logout'); assert.equal(await out, 4001);
  // a restart calls games off
  const q = await t.linked(); await play(q, 'e2e4 e7e5'); const id = q.ga.id;
  t.chess.shutdown(); const o = await q.W.next('over'); assert.equal(o.result.winner, null); assert.match(o.result.reason, /restarting/);
  assert.equal((await q.w.get('/api/chess/games/' + id)).status, 404);
  await t.stop();
});

test('the same two players can only move their ratings five times a day', async () => {
  const t = await start(), a = await t.guest(), b = await t.guest(), A = await a.ws(), B = await b.ws();
  for (let i = 0; i < 6; i++){
    A.say({ t: 'invite', tc: '5+0', rated: true, color: 'w' }); B.say({ t: 'join', code: (await A.next('invited')).code });
    const g = (await A.next('game')).game; await B.next('game'); assert.equal(g.rated, i < 5, 'game ' + (i + 1));
    await play({ W: A, B }, 'e2e4 e7e5'); B.say({ t: 'resign' }); await A.next('over'); await B.next('over');
  }
  assert.equal((await a.get('/api/chess/me')).json.games, 5);
  await t.stop();
});
