// Live game server: matchmaking, server-run games in both modes, refusals, resign, disconnects, replay.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const E = require('../engine/engine.js');
const { createLive, replay } = require('../server/live.js');

const USERS = {
  alice: { id: 1, username: 'alice', elo_turns: 1200, elo_realtime: 1500 },
  bob: { id: 2, username: 'bob', elo_turns: 1250, elo_realtime: 1450 },
  carol: { id: 3, username: 'carol', elo_turns: 1900, elo_realtime: 1200 },
};

async function setup(extra = {}){
  const server = http.createServer();
  const ended = [];
  const live = createLive(Object.assign({
    server,
    authenticate: req => USERS[(req.headers.cookie || '').replace('user=', '')] || null,
    getRules: mode => ({ version: 7, params: Object.assign({}, E.DEFAULTS, { clockMin: 0.5, timing: mode, noSelfCheck: false }) }),
    onGameEnd: r => ended.push(r),
    speed: 12, countdown: 0.2, disconnectMs: 300,
  }, extra));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${server.address().port}/ws`;
  const t = {
    live, ended,
    connect: name => new Promise((ok, bad) => {
      const ws = new WebSocket(url, { headers: { cookie: 'user=' + name } });
      ws.inbox = [];
      ws.waiters = [];
      ws.on('message', d => {
        const m = JSON.parse(d); ws.inbox.push(m);
        ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true)));
      });
      ws.on('open', () => ok(ws));
      ws.on('unexpected-response', (req, res) => bad(new Error('HTTP ' + res.statusCode)));
      ws.on('error', bad);
    }),
    close: () => { live.close(); server.close(); },
  };
  return t;
}
// resolves with the first message (already received or future) matching f
function next(ws, f, ms = 15000){
  const have = ws.inbox.find(f);
  if (have){ ws.inbox.splice(ws.inbox.indexOf(have), 1); return Promise.resolve(have); }
  return new Promise((ok, bad) => {
    const timer = setTimeout(() => bad(new Error('timed out waiting for a message')), ms);
    ws.waiters.push({ f, ok: m => { clearTimeout(timer); ws.inbox.splice(ws.inbox.indexOf(m), 1); ok(m); } });
  });
}
const send = (ws, m) => ws.send(JSON.stringify(m));
const is = t => m => m.t === t;

async function pair(t, a, b, mode){
  const A = await t.connect(a), B = await t.connect(b);
  send(A, { t: 'queue', mode }); send(B, { t: 'queue', mode });
  const [sa, sb] = await Promise.all([next(A, is('start')), next(B, is('start'))]);
  return { A, B, sa: sa.game, sb: sb.game };
}

// A player bot: picks a random legal launch for its side (captures first) from the server's game.
function bot(t, ws, info, chance){
  const g = () => t.live.games.get(info.id);
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.t !== 'snap' || !g() || Math.random() > chance) return;
    const G = g().game, st = G.st, side = info.side;
    if (st.over || st.count > 0 || (G.turns() && (st.turn !== side || st.phase !== 'aim'))) return;
    const opts = [];
    for (const p of G.pieces) if (p.alive && p.side === side && !p.mv) for (const a of G.candidates(p)) if (!G.launchError(p, a)) opts.push(a);
    if (!opts.length) return;
    const caps = opts.filter(a => a.caps.length), pool = caps.length ? caps : opts;
    const a = pool[Math.floor(Math.random() * pool.length)];
    send(ws, { t: 'req', k: 'l', i: G.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: Math.random() < 0.2 ? 1.5 : 1 });
  });
}

test('a WebSocket without a login is refused', async () => {
  const t = await setup();
  await assert.rejects(t.connect('mallory'), /401/);
  t.close();
});

test('two queued players get one game, opposite colours, the official rules', async () => {
  const t = await setup();
  const { A, B, sa, sb } = await pair(t, 'alice', 'bob', 'turns');
  assert.equal(sa.id, sb.id);
  assert.deepEqual([sa.side, sb.side].sort(), ['b', 'w']);
  assert.equal(sa.rules.version, 7);
  assert.equal(sa.rules.params.timing, 'turns');
  assert.equal(sa.white.elo + sa.black.elo, 2450);
  A.close(); B.close(); t.close();
});

test('players far apart in rating are not paired straight away', async () => {
  const t = await setup();
  const A = await t.connect('alice'), C = await t.connect('carol');
  send(A, { t: 'queue', mode: 'turns' }); send(C, { t: 'queue', mode: 'turns' });
  await next(A, is('queued')); await next(C, is('queued'));
  await new Promise(r => setTimeout(r, 300));
  assert.equal(t.live.games.size, 0);
  assert.equal(t.live.queues.turns.length, 2);
  A.close(); C.close(); t.close();
});

for (const mode of ['turns', 'realtime']) {
  test(`${mode}: a full game is refereed by the server, recorded, and replays to the same end`, { timeout: 120000 }, async () => {
    const t = await setup();
    const { A, B, sa, sb } = await pair(t, 'alice', 'bob', mode);
    bot(t, A, sa, mode === 'turns' ? 1 : 0.15);
    bot(t, B, sb, mode === 'turns' ? 1 : 0.15);
    const [oa, ob] = await Promise.all([next(A, is('over'), 100000), next(B, is('over'), 100000)]);
    assert.deepEqual(oa.result, ob.result);
    assert.ok(['w', 'b', 'draw'].includes(oa.result.winner));
    await new Promise(r => setTimeout(r, 50));
    assert.equal(t.ended.length, 1);
    const rec = t.ended[0];
    assert.equal(rec.mode, mode);
    assert.equal(rec.winner, oa.result.winner);
    assert.ok(rec.moves.length >= 2, 'moves recorded: ' + rec.moves.length);
    const g = replay(JSON.parse(JSON.stringify(rec)));
    assert.equal(g.st.over, rec.winner);
    assert.equal(g.st.reason, rec.reason);
    assert.equal(g.st.tick, rec.ticks);
    const lastSnap = A.inbox.filter(is('snap')).pop().s;
    assert.deepEqual(g.snapshot().pc, lastSnap.pc, 'replayed pieces match the final position exactly');
    A.close(); B.close(); t.close();
  });
}

test('the server refuses moves that are not yours, out of turn, or illegal', async () => {
  const t = await setup({ countdown: 0 });
  const { A, B, sa } = await pair(t, 'alice', 'bob', 'turns');
  const [W, Bk] = sa.side === 'w' ? [A, B] : [B, A];
  const G = t.live.games.get(sa.id).game;
  const bp = G.pieces.findIndex(p => p.side === 'b' && p.type === 'p');
  const wp = G.pieces.findIndex(p => p.side === 'w' && p.type === 'p');
  send(W, { t: 'req', k: 'l', i: bp, x: G.pieces[bp].x, y: 3 });
  assert.equal((await next(W, is('rej'))).error, 'not your piece');
  send(Bk, { t: 'req', k: 'l', i: bp, x: G.pieces[bp].x, y: 3 });
  assert.equal((await next(Bk, is('rej'))).error, 'Not your turn');
  send(W, { t: 'req', k: 'l', i: wp, x: G.pieces[wp].x + 3, y: G.pieces[wp].y });
  assert.match((await next(W, is('rej'))).error, /go there|strike/);
  send(W, { t: 'req', k: 'l', i: wp, x: G.pieces[wp].x, y: 4 });
  await new Promise(r => setTimeout(r, 100));
  assert.equal(t.live.games.get(sa.id).moves.length, 1);
  A.close(); B.close(); t.close();
});

test('resigning ends the game for the other side and is recorded', async () => {
  const t = await setup();
  const { A, B, sa } = await pair(t, 'alice', 'bob', 'realtime');
  send(A, { t: 'resign' });
  const o = await next(B, is('over'));
  assert.equal(o.result.winner, sa.side === 'w' ? 'b' : 'w');
  await new Promise(r => setTimeout(r, 50));
  assert.equal(replay(t.ended[0]).st.over, o.result.winner);
  A.close(); B.close(); t.close();
});

test('a player who comes back in time keeps playing; one who stays away loses', async () => {
  const t = await setup();
  const { A, B, sa } = await pair(t, 'alice', 'bob', 'turns');
  A.close();
  await next(B, is('away'));
  const A2 = await t.connect('alice');
  const hello = await next(A2, is('hello'));
  assert.equal(hello.game.id, sa.id, 'reconnecting player gets their game back');
  await next(B, is('back'));
  A2.close();
  const o = await next(B, is('over'));
  assert.equal(o.result.winner, sa.side === 'w' ? 'b' : 'w');
  assert.match(o.result.reason, /left the game/);
  B.close(); t.close();
});

test('you cannot queue while you have a game in progress', async () => {
  const t = await setup();
  const { A, B } = await pair(t, 'alice', 'bob', 'turns');
  send(A, { t: 'queue', mode: 'realtime' });
  assert.match((await next(A, is('error'))).error, /in progress/);
  A.close(); B.close(); t.close();
});
