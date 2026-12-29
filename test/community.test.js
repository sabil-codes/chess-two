// Community opponents: someone alone in a ranked queue is paired with a community player after a few seconds, the
// server plays that side with the engine AI in both modes, the game is rated, and challenges to them are accepted.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const { createApp } = require('../server/app.js');
const community = require('../server/community.js');

async function start(live = {}){
  const a = createApp({ dbPath: ':memory:', live: Object.assign({ speed: 4, countdown: 0.1, disconnectMs: 3000 }, live) });
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function guest(){
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const cookie = r.headers.get('set-cookie').split(';')[0], me = await r.json();
    const api = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) });
      return { status: res.status, json: await res.json().catch(() => null) };
    };
    const ws = await new Promise((ok, bad) => {
      const w = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie } });
      w.inbox = []; w.waiters = [];
      w.on('message', d => { const m = JSON.parse(d); w.inbox.push(m); w.waiters = w.waiters.filter(x => !(x.f(m) && (x.ok(m), true))); });
      w.on('open', () => ok(w)); w.on('error', bad);
    });
    return { me, ws, api };
  }
  return { ...a, base, guest, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
function next(ws, f, ms = 15000){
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

// the person's side: random legal launches, like a casual player
function playRandom(t, ws, info, chance){
  ws.on('message', d => {
    const m = JSON.parse(d), g = t.live.games.get(info.id);
    if (m.t !== 'snap' || !g || Math.random() > chance) return;
    const G = g.game, st = G.st, side = info.side;
    if (st.over || st.count > 0 || (G.turns() && (st.turn !== side || st.phase !== 'aim'))) return;
    const opts = [];
    for (const p of G.pieces) if (p.alive && p.side === side && !p.mv) for (const a of G.candidates(p)) if (!G.launchError(p, a)) opts.push(a);
    if (!opts.length) return;
    const a = opts[Math.floor(Math.random() * opts.length)];
    send(ws, { t: 'req', k: 'l', i: G.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: 1 });
  });
}

for (const mode of ['turns', 'realtime']){
  test(`${mode}: a guest alone in the ranked queue gets a community opponent within 10 s, who plays real moves`, { timeout: 90000 }, async () => {
    const t = await start();
    const g = await t.guest();
    await next(g.ws, is('hello'));
    const t0 = Date.now();
    send(g.ws, { t: 'queue', mode });
    await next(g.ws, is('queued'));
    const st = await next(g.ws, is('start'), 10500);
    const waited = Date.now() - t0;
    assert.ok(waited >= 3500 && waited <= 10500, 'matched after ' + waited + ' ms');
    const info = st.game, opp = info.side === 'w' ? info.black : info.white, oppSide = info.side === 'w' ? 'b' : 'w';
    assert.equal(info.rated, true);
    assert.ok(community.find(opp.username), 'opponent is a community player');
    assert.ok(Math.abs(opp.elo - 1200) <= 160, 'near the guest rating: ' + opp.elo);
    assert.ok(opp.country && opp.avatar);
    assert.doesNotMatch(JSON.stringify(st), /bot/i);
    playRandom(t, g.ws, info, mode === 'turns' ? 1 : 0.1);
    const live = t.live.games.get(info.id);
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline && live.moves.filter(m => m.s === oppSide).length < 3 && !live.done) await wait(200);
    assert.ok(live.moves.filter(m => m.s === oppSide).length >= 3 || live.done, 'the community player moves');
    // chatting gets an answer (the fallback lines when no chat model is running)
    if (!live.done){
      send(g.ws, { t: 'chat', text: 'hey glhf' });
      await next(g.ws, m => m.t === 'chat' && m.from === g.me.username);
    }
    if (!live.done) send(g.ws, { t: 'resign' });
    await next(g.ws, is('over'), 30000);
    await wait(100);
    const prof = (await g.api('GET', '/api/users/' + g.me.username)).json;
    assert.equal(prof[mode].games, 1, 'the game counted for rating');
    assert.notEqual(prof[mode].elo, 1200);
    assert.equal(prof.games[0].rated, true);
    const oppProf = (await g.api('GET', '/api/users/' + encodeURIComponent(opp.username))).json;
    assert.equal(oppProf.games[0].id, prof.games[0].id, 'the game is in their history too');
    g.ws.close(); await t.stop();
  });
}

test('a challenge to a community player is accepted after a few seconds and played', { timeout: 30000 }, async () => {
  const t = await start();
  const g = await t.guest();
  await next(g.ws, is('hello'));
  const target = community.pool().find(p => p.elo_turns > 1100 && p.elo_turns < 1300);
  const c = await g.api('POST', '/api/challenges', { to: target.username, mode: 'turns', rated: true });
  assert.equal(c.status, 201);
  assert.equal(c.json.rated, true);
  send(g.ws, { t: 'join', challenge: c.json.id });
  await next(g.ws, is('waiting'));
  const t0 = Date.now();
  const acc = await next(g.ws, m => m.t === 'challenge' && m.c.status === 'accepted', 8000);
  assert.equal(acc.c.to.username, target.username);
  const st = await next(g.ws, is('start'), 3000);
  assert.ok(Date.now() - t0 >= 1000);
  assert.equal(st.game.rated, true);
  const opp = st.game.side === 'w' ? st.game.black : st.game.white;
  assert.equal(opp.username, target.username);
  assert.ok(Math.abs(opp.elo - target.elo_turns) <= 25, 'rating near their usual one');
  send(g.ws, { t: 'resign' });
  await next(g.ws, is('over'));
  g.ws.close(); await t.stop();
});

test('in a game, asking the other player "are you a bot?" gets an honest answer', { timeout: 30000 }, async () => {
  const t = await start({ communityWait: [0.2, 0.4] });
  const g = await t.guest();
  await next(g.ws, is('hello'));
  send(g.ws, { t: 'queue', mode: 'turns' });
  const st = await next(g.ws, is('start'), 5000);
  const opp = st.game.side === 'w' ? st.game.black : st.game.white;
  send(g.ws, { t: 'chat', text: 'honest question, are you a bot?' });
  const ans = await next(g.ws, m => m.t === 'chat' && m.from === opp.username && /simulated/.test(m.text), 8000);
  assert.match(ans.text, /not a (person|human)/);
  send(g.ws, { t: 'resign' });
  await next(g.ws, is('over'));
  g.ws.close(); await t.stop();
});

test('an AI failure only skips that move: the community player still moves and the server keeps running', { timeout: 40000 }, async () => {
  const orig = AI.chooseBestTurnMove;
  AI.chooseBestTurnMove = () => { throw new TypeError("Cannot read properties of undefined (reading '0')"); };
  const err = console.error; console.error = () => {};
  try {
    const t = await start({ communityWait: [0.2, 0.4] });
    const a = await t.guest();
    await next(a.ws, is('hello'));
    send(a.ws, { t: 'queue', mode: 'turns' });
    const st = await next(a.ws, is('start'), 5000);
    const info = st.game, oppSide = info.side === 'w' ? 'b' : 'w';
    playRandom(t, a.ws, info, 1);
    const live = t.live.games.get(info.id), deadline = Date.now() + 25000;
    while (Date.now() < deadline && live.moves.filter(m => m.s === oppSide).length < 2 && !live.done) await wait(200);
    assert.ok(live.moves.filter(m => m.s === oppSide).length >= 2 || live.done, 'falls back to a legal move');
    // and a second person can still be paired while that game goes on
    const b = await t.guest();
    await next(b.ws, is('hello'));
    send(b.ws, { t: 'queue', mode: 'realtime' });
    await next(b.ws, is('start'), 5000);
    for (const x of [a, b]){ send(x.ws, { t: 'resign' }); x.ws.close(); }
    await t.stop();
  } finally { AI.chooseBestTurnMove = orig; console.error = err; }
});

test('an account from the retired bot fleet answers a challenge like any other community player', { timeout: 30000 }, async () => {
  const t = await start();
  t.db.prepare(`INSERT INTO users (username, pass_hash, is_admin, is_bot, is_guest, created_at, elo_turns, elo_realtime, country, avatar, points, equipped_kit, owned_kits)
    VALUES ('milo_chen', 'x', 0, 1, 0, 0, 940, 930, 'US', 'geo:amber:hex', 150, 'classic', '["classic"]')`).run();
  const g = await t.guest();
  await next(g.ws, is('hello'));
  const c = await g.api('POST', '/api/challenges', { to: 'milo_chen', mode: 'turns', rated: true });
  assert.equal(c.status, 201);
  send(g.ws, { t: 'join', challenge: c.json.id });
  await next(g.ws, m => m.t === 'challenge' && m.c.status === 'accepted', 8000);
  const st = await next(g.ws, is('start'), 3000);
  assert.equal((st.game.side === 'w' ? st.game.black : st.game.white).username, 'milo_chen');
  send(g.ws, { t: 'resign' });
  await next(g.ws, is('over'));
  g.ws.close(); await t.stop();
});

test('two people in the queue still play each other', { timeout: 20000 }, async () => {
  const t = await start();
  const a = await t.guest(), b = await t.guest();
  await next(a.ws, is('hello')); await next(b.ws, is('hello'));
  send(a.ws, { t: 'queue', mode: 'turns' }); send(b.ws, { t: 'queue', mode: 'turns' });
  const st = await next(a.ws, is('start'), 3000);
  const opp = st.game.side === 'w' ? st.game.black : st.game.white;
  assert.equal(opp.username, b.me.username);
  a.ws.close(); b.ws.close(); await t.stop();
});

test('the realtime AI copes with movers seen only through a snapshot (no path details)', () => {
  const g = E.createGame({ params: Object.assign({}, E.DEFAULTS, { timing: 'realtime' }) });
  g.setup();
  const enemy = g.pieces.find(p => p.side === 'b' && p.type === 'r');
  enemy.mv = {}; // what tools/bot.js rebuilds from a snapshot
  for (let i = 0; i < 30; i++) assert.doesNotThrow(() => AI.decideRealtime(E, g, 'w', 'master', { recent: [], idle: 0 }));
});

test('a community player profile shows earlier games, the same each time, none reviewable', async () => {
  const t = await start();
  const p = community.pool()[7];
  const a = (await fetch(t.base + '/api/users/' + encodeURIComponent(p.username)).then(r => r.json()));
  const b = (await fetch(t.base + '/api/users/' + encodeURIComponent(p.username)).then(r => r.json()));
  assert.ok(a.games.length >= 5);
  assert.deepEqual(a.games, b.games);
  assert.ok(a.games.every(g => !g.reviewable && g.id === null && g.ended_at < Date.now() && g.ended_at > p.joined));
  assert.ok(a.games.every((g, i) => !i || a.games[i - 1].ended_at >= g.ended_at));
  assert.ok(a.games.every(g => [g.white.username, g.black.username].includes(p.username)));
  assert.doesNotMatch(JSON.stringify(a), /bot/i);
  await t.stop();
});

test('SIMULATED_PLAYERS=off turns the whole simulated community off: no matches, nobody online, no listings', async () => {
  const before = process.env.SIMULATED_PLAYERS;
  process.env.SIMULATED_PLAYERS = 'off';
  try {
    assert.equal(community.enabled(), false);
    assert.deepEqual(community.pool(), []);
    assert.equal(community.find('anyone'), null);
    assert.deepEqual(community.onlineSample(), []);
    assert.deepEqual(community.liveGames(), []);
    const t = await start();
    const lb = await fetch(t.base + '/api/leaderboard?mode=turns').then(r => r.json());
    assert.equal(JSON.stringify(lb).length < 200, true, 'the leaderboard has no simulated players');
    assert.equal((await fetch(t.base + '/api/users?q=a').then(r => r.json())).length, 0, 'search finds nobody simulated');
    const pres = await fetch(t.base + '/api/presence').then(r => r.json());
    assert.ok(!JSON.stringify(pres).includes('"username"'), 'nobody simulated shows as online');
    await t.stop();
  } finally {
    if (before === undefined) delete process.env.SIMULATED_PLAYERS; else process.env.SIMULATED_PLAYERS = before;
  }
  assert.equal(community.enabled(), true);
  assert.ok(community.pool().length > 100, 'back on when the setting is removed');
});
