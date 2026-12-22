// Watching live games: what watchers see and when, who may be watched, honest counts, and many watchers at once.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const { createWatch, view, diff, patch } = require('../server/watch.js');
const { openDb } = require('../server/db.js');
const E = require('../engine/engine.js');

const running = new Set();
test.afterEach(async () => { for (const stop of [...running]) await stop(); });
async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false, live: { speed: 6, countdown: 0.1, disconnectMs: 5000 }, watch: { delay: 300, keepMs: 1200, resultMs: 100, opens: 5000 }, limits: { accounts: 1000, signIns: 1000 } }, opts));
  const server = http.createServer(a.app); a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, all = new Set();
  const socket = (path, headers = {}) => new Promise((ok, bad) => {
    const ws = new WebSocket(base.replace('http', 'ws') + path, { headers }); all.add(ws);
    ws.inbox = []; ws.waiters = []; ws.ended = new Promise(r => ws.on('close', code => r(code)));
    ws.on('message', d => { const m = JSON.parse(d); ws.bytes = (ws.bytes || 0) + d.length; ws.inbox.push(m);
      if (m.t === 'full') ws.state = m.s; if (m.t === 'd') patch(ws.state, m); if (m.t === 'over') ws.result = m.result; if (m.t === 'n') ws.n = m.n;
      for (const w of [...ws.waiters]) if (w.f(m)){ ws.waiters.splice(ws.waiters.indexOf(w), 1); w.ok(m); } });
    ws.on('open', () => ok(ws)); ws.on('error', bad); ws.on('unexpected-response', (q, res) => bad(new Error('HTTP ' + res.statusCode)));
  });
  async function user(name){
    const res = await fetch(base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: 'longenough' }) });
    assert.equal(res.status, 201); const cookie = res.headers.get('set-cookie').split(';')[0], id = (await res.json()).id;
    const call = async (method, url, body) => { const r = await fetch(base + url, { method, headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); return { status: r.status, json: await r.json() }; };
    return { name, id, cookie, get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), ws: () => socket('/ws', { cookie }) };
  }
  const watch = (q, headers) => socket('/watch-ws?' + new URLSearchParams(q), headers);
  const stop = async () => { running.delete(stop); for (const ws of all) ws.terminate(); server.closeAllConnections(); await new Promise(r => server.close(r)); };
  running.add(stop);
  return { ...a, get live(){ return a.live; }, get watchers(){ return a.watch; }, base, user, watch, stop, list: async () => (await (await fetch(base + '/api/watch')).json()).games };
}
function next(ws, f, ms = 8000){
  const i = ws.inbox.findIndex(f); if (i >= 0) return Promise.resolve(ws.inbox.splice(i, 1)[0]);
  return new Promise((ok, bad) => { const timer = setTimeout(() => bad(new Error('timed out waiting for a message')), ms);
    ws.waiters.push({ f, ok: m => { clearTimeout(timer); ws.inbox.splice(ws.inbox.indexOf(m), 1); ok(m); } }); });
}
const is = t => m => m.t === t, send = (ws, m) => ws.send(JSON.stringify(m)), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { const t = Date.now(); while (!f()){ if (Date.now() - t > ms) throw new Error('timed out: ' + f); await wait(10); } };
// two people in a ranked game; A and B are {u, ws, side}
async function ranked(t, mode = 'turns', names = ['ann', 'cat']){
  const us = []; for (const n of names){ const u = await t.user(n); us.push({ u, ws: await u.ws() }); }
  for (const p of us) send(p.ws, { t: 'queue', mode });
  for (const p of us){ p.game = (await next(p.ws, is('start'))).game; p.side = p.game.side; }
  const id = us[0].game.id;
  return { id, A: us[0], B: us[1], g: () => t.live.games.get(id), by: s => us.find(p => p.side === s) };
}
async function friends(t, names = ['ann', 'cat']){
  const us = []; for (const n of names) us.push({ u: await t.user(n) });
  const c = await us[0].u.post('/api/challenges', { to: names[1], mode: 'turns', rated: false }); assert.equal(c.status, 201, JSON.stringify(c.json));
  const id0 = (c.json.challenge || c.json).id; assert.equal((await us[1].u.post(`/api/challenges/${id0}/accept`)).status, 200);
  for (const p of us){ p.ws = await p.u.ws(); send(p.ws, { t: 'join', challenge: id0 }); }
  for (const p of us) p.game = (await next(p.ws, is('start'))).game;
  return { id: us[0].game.id, A: us[0], B: us[1] };
}
const pawn = (g, side, file) => g.game.pieces.findIndex(p => p.alive && p.type === 'p' && p.side === side && Math.abs(p.x - file - .5) < .3);
async function push(k, side, file){ const g = k.g(); await until(() => g.game.st.turn === side && g.game.st.phase === 'aim' && g.game.st.count <= 0);
  const i = pawn(g, side, file), p = g.game.pieces[i]; send(k.by(side).ws, { t: 'req', k: 'l', i, x: p.x, y: p.y + (side === 'w' ? -1 : 1), b: 1 }); const n = g.moves.length; await until(() => g.moves.length > n); return i; }

test('changes put together give the same position as the snapshots they came from', () => {
  const g = E.createGame({ params: E.cleanParams({ timing: 'realtime' }), seed: 5 }); g.setup(); g.st.running = true; g.st.count = 0;
  const last = view(g.snapshot()), copy = structuredClone(last); let sent = 0;
  for (let i = 0; i < 1500 && !g.st.over; i++){
    if (i % 25 === 0) for (const s of ['w', 'b']){ const p = g.pieces.filter(p => p.alive && p.side === s && !p.mv)[i / 25 % 7]; const c = p && g.candidates(p).find(c => !g.launchError(p, c)); if (c) g.request(s, { k: 'l', i: g.pieces.indexOf(p), x: c.ex, y: c.ey, b: 1 }); }
    g.update(E.TICK);
    if (i % 6 === 0){ const s = view(g.snapshot()), c = diff(last, s, true); if (c){ patch(last, c.d); patch(copy, JSON.parse(JSON.stringify(c.d))); sent += JSON.stringify(c.d).length; } assert.deepEqual(copy, JSON.parse(JSON.stringify(s))); }
  }
  assert.ok(sent < 250 * JSON.stringify(g.snapshot()).length / 4, 'far smaller than the snapshots: ' + sent);
});

test('nobody watching sees a turn that is still being thought about, however long it takes', async () => {
  const t = await start(), k = await ranked(t), W = await t.watch({ g: k.id });
  const info = (await next(W, is('game'))).game; assert.deepEqual(Object.keys(info.white).sort(), ['country', 'elo', 'username'], 'no ids or anything else about a player');
  const i = await push(k, 'w', 4), from = 6.5;
  await wait(900); // three times the delay: Black is thinking about this position
  assert.equal(k.g().game.pieces[i].y < from - .5, true, 'the pawn has moved');
  assert.equal(W.state.pc[i][3], from, 'and the watcher doesn\u2019t know it');
  await next(W, is('wait'));
  await push(k, 'b', 4);
  await until(() => W.state.pc[i][3] < from - .5);
  const j = pawn(k.g(), 'b', 4); assert.equal(W.state.pc[j][3], 1.5, 'Black\u2019s launch waits for White\u2019s answer');
  const late = await t.watch({ g: k.id }); await next(late, is('full')); assert.equal(late.state.pc[j][3], 1.5, 'someone who joins now sees no more than the others');
});

test('a real-time game is shown late, and ends for watchers only when they have seen it', async () => {
  const t = await start({ watch: { delay: 700, keepMs: 1000 } }), k = await ranked(t, 'realtime'), W = await t.watch({ g: k.id });
  const g = k.g(); await until(() => g.game.st.count <= 0); await until(() => g.game.energy.w >= 3);
  const i = pawn(g, 'w', 3), p = g.game.pieces[i]; let seen = 0; const t0 = Date.now();
  send(k.by('w').ws, { t: 'req', k: 'l', i, x: p.x, y: p.y - 1, b: 1 }); await until(() => p.y < 6.4);
  await until(() => W.state.pc[i][3] < 6.4); seen = Date.now() - t0; assert.ok(seen >= 650, 'seen after ' + seen);
  send(k.by('b').ws, { t: 'resign' }); await next(k.A.ws, is('over')); const t1 = Date.now();
  assert.equal((await t.list()).length, 1, 'still on the list: its end isn\u2019t given away');
  const over = await next(W, is('over')); assert.equal(over.result.winner, 'w'); assert.ok(Date.now() - t1 >= 600);
  assert.deepEqual(W.state.pc.map(p => p[4] & 1).length, 32); assert.equal(W.state.ov, 'w');
  await next(W, is('gone')); assert.equal(await W.ended, 1000); assert.equal(t.watchers.rooms.size, 0, 'nothing is kept');
});

test('a friend game is private until a player shares it, and either player can stop it for good', async () => {
  const t = await start(), k = await friends(t);
  assert.equal((await next(k.A.ws, is('watch'))).state, 'private');
  await next(await t.watch({ g: k.id }), is('gone'));
  const fan = await t.watch({ player: 'ANN' }), fan2 = await t.watch({ player: 'cat' }); await next(fan, is('idle')); await next(fan2, is('idle'));
  send(k.A.ws, { t: 'watch', on: true });
  assert.equal((await next(k.B.ws, m => m.t === 'watch' && m.state === 'link')).id, k.id, 'the other player is told');
  const W = await t.watch({ g: k.id }); await next(W, is('full')); await next(fan, is('full'));
  await wait(100); assert.equal(fan2.state, undefined, 'only the player who shared it brings their followers');
  assert.deepEqual(await t.list(), [], 'and it is never listed');
  send(k.B.ws, { t: 'watch', on: false });
  await next(W, is('gone')); await next(fan, is('idle'));
  assert.equal((await next(k.B.ws, m => m.t === 'watch' && m.state === 'off')).mine, true);
  send(k.A.ws, { t: 'watch', on: true }); await wait(150); await next(await t.watch({ g: k.id }), is('gone'));
  const stranger = await t.user('eve'), S = await stranger.ws(); send(S, { t: 'watch', on: true }); await wait(100); await next(await t.watch({ g: k.id }), is('gone'));
});

test('a player who turned watching off can\u2019t be watched, also when they turn it off mid-game', async () => {
  const t = await start(), eve = await t.user('eve');
  assert.equal((await fetch(t.base + '/api/watch/settings')).status, 401);
  assert.deepEqual((await eve.get('/api/watch/settings')).json, { allow: true });
  assert.equal((await eve.post('/api/watch/settings', { allow: 'no' })).status, 400);
  const k = await ranked(t), W = await t.watch({ g: k.id }), F = await t.watch({ player: 'cat' }); await next(W, is('full')); await next(F, is('full'));
  assert.equal((await t.list()).length, 1);
  assert.deepEqual((await k.A.u.post('/api/watch/settings', { allow: false })).json, { allow: false });
  await next(W, is('gone')); await next(F, is('idle')); assert.deepEqual(await t.list(), []);
  send(k.B.ws, { t: 'resign' }); await next(k.A.ws, is('over')); await wait(100);
  for (const p of [k.A, k.B]) send(p.ws, { t: 'queue', mode: 'turns' });
  const id2 = (await next(k.A.ws, is('start'))).game.id; await next(await t.watch({ g: id2 }), is('gone')); assert.deepEqual(await t.list(), []);
  send(k.B.ws, { t: 'watch', on: true }); await wait(100); await next(await t.watch({ g: id2 }), is('gone'));
});

test('a follower goes from game to game, and sees how the last one ended first', async () => {
  const t = await start({ watch: { delay: 500, resultMs: 300, keepMs: 3000 } }), k = await ranked(t), F = await t.watch({ player: 'ann', stream: 1 });
  assert.equal((await next(F, is('game'))).game.id, k.id);
  send(k.B.ws, { t: 'resign' }); await next(k.A.ws, is('over')); await next(k.B.ws, is('over'));
  for (const p of [k.A, k.B]) send(p.ws, { t: 'queue', mode: 'turns' });
  const id2 = (await next(k.A.ws, is('start'))).game.id;
  assert.equal(F.inbox.some(is('game')), false, 'not pulled away before the end');
  await next(F, is('over')); assert.equal((await next(F, is('game'))).game.id, id2);
  await next(await t.watch({ player: 'nobody-here' }), is('idle'));
});

test('simulated games: the invented ones on the map can\u2019t be watched, and a game against a simulated player is never listed', async () => {
  const t = await start({ community: undefined, live: { speed: 6, countdown: 0.1, communityWait: [0, 0.01] } }), u = await t.user('ann'), ws = await u.ws();
  send(ws, { t: 'queue', mode: 'turns' }); const id = (await next(ws, is('start'))).game.id;
  assert.equal((await next(ws, is('watch'))).state, 'private'); assert.deepEqual(await t.list(), []);
  const map = (await (await fetch(t.base + '/api/presence')).json()).games; assert.ok(map.length > 20); assert.ok(map.every(g => !g.watch));
  await next(await t.watch({ g: map[0].id }), is('gone'));
  send(ws, { t: 'watch', on: true }); const W = await t.watch({ g: id }), m = await next(W, is('game'));
  assert.doesNotMatch(JSON.stringify(m), /is_bot|persona/); assert.deepEqual(await t.list(), []);
});

test('the count is people: one per browser, without broadcast views or the players themselves', async () => {
  const t = await start(), k = await ranked(t), q = { g: k.id };
  assert.equal((await (await fetch(t.base + '/api/presence')).json()).games.at(-1).watch, k.id, 'the map can link to it');
  const W = await t.watch({ ...q, v: 'one' }); await t.watch({ ...q, v: 'one' }); await t.watch({ ...q, v: 'two' });
  await t.watch({ ...q, v: 'obs', stream: 1 }); await t.watch({ ...q, v: 'me' }, { cookie: k.A.u.cookie });
  await until(() => W.n === 2); await wait(1100); assert.equal(W.n, 2); assert.equal((await t.list())[0].watching, 2);
  assert.equal((await next(k.A.ws, m => m.t === 'watch' && m.n === 2)).state, 'listed');
});

test('the crowd\u2019s reactions reach watchers, not players, and one person can\u2019t flood them', async () => {
  const t = await start(), k = await ranked(t), W = await t.watch({ g: k.id }), X = await t.watch({ g: k.id });
  for (let i = 0; i < 60; i++) send(X, { t: 'react', r: 'clap' });
  for (const junk of ['', 'null', '[]', '{"t":"react","r":"__proto__"}', '{"t":"react","r":{}}', '{"t":"chat","text":"rook to the queen"}']) X.send(junk);
  await wait(900); const sum = W.inbox.filter(is('crowd')).reduce((n, m) => n + (m.r.clap || 0), 0);
  assert.ok(sum >= 3 && sum <= 6, 'claps shown: ' + sum); assert.ok(W.inbox.filter(is('crowd')).every(m => Object.keys(m.r).join() === 'clap'));
  assert.ok(!k.A.ws.inbox.some(is('crowd'))); assert.ok(!W.inbox.some(m => /to the queen/.test(JSON.stringify(m))));
  send(k.A.ws, { t: 'chat', text: 'secret plan' }); await next(k.B.ws, is('chat')); await push(k, 'w', 0); await push(k, 'b', 0); await wait(700);
  assert.ok(!W.inbox.some(m => /secret/.test(JSON.stringify(m))), 'the players\u2019 chat stays between them');
  X.on('error', () => {}); X.send('x'.repeat(5000)); assert.equal(await X.ended, 1009);
});

test('limits: connections per address and in all, other sites, and broken requests', async () => {
  const t = await start({ watch: { delay: 300, maxAddress: 3, maxTotal: 5, opens: 5000 } }), k = await ranked(t), q = { g: k.id }, ip = a => ({ 'x-forwarded-for': a });
  const mine = []; for (let i = 0; i < 3; i++) mine.push(await t.watch(q, ip('9.9.9.9')));
  await assert.rejects(t.watch(q, ip('9.9.9.9')), /429/); await assert.rejects(t.watch(q, ip('1.2.3.4, 9.9.9.9')), /429/, 'a made-up first address doesn\u2019t help');
  await t.watch(q, ip('8.8.8.8')); await t.watch(q, ip('7.7.7.7')); await assert.rejects(t.watch(q, ip('6.6.6.6')), /429/);
  mine[0].close(); await mine[0].ended; await until(() => t.watchers.wss.clients.size < 5); await t.watch(q, ip('9.9.9.9'));
  await assert.rejects(t.watch(q, { origin: 'https://elsewhere.example' }), /403/);
  const u = await start({ watch: { opens: 2 } }); for (let i = 0; i < 2; i++) (await u.watch({ g: 'x' })).terminate(); await assert.rejects(u.watch({ g: 'x' }), /429/);
  assert.deepEqual(await (await fetch(t.base + '/api/health')).json(), { ok: true });
});

test('a fault in watching never touches the game', async t0 => {
  t0.mock.method(console, 'error', () => {});
  const t = await start(), k = await ranked(t), W = await t.watch({ g: k.id }); await next(W, is('full'));
  t.watchers.rooms.get(k.id).q = null; await next(W, is('gone')); t.watchers.frame = () => { throw new Error('broken'); };
  await push(k, 'w', 4); await push(k, 'b', 4); send(k.A.ws, { t: 'resign' }); await next(k.B.ws, is('over'));
});

test('400 people on one game: all see the same, a stuck one is caught up, and players keep their pace', async () => {
  const t = await start({ live: { speed: 1, countdown: 0.1, disconnectMs: 60000 }, watch: { delay: 200, maxAddress: 1000, opens: 5000 } }), k = await ranked(t, 'realtime'), N = 400;
  // they arrive 40 at a time: macOS queues at most 128 new connections and resets the rest of a bigger burst
  const all = []; while (all.length < N) all.push(...await Promise.all(Array.from({ length: 40 }, (_, i) => t.watch({ g: k.id, v: 'p' + (all.length + i) }))));
  await Promise.all(all.map(W => until(() => W.state))); await until(() => all[0].n === N);
  const room = t.watchers.rooms.get(k.id), stuck = [...room.ws][7]; Object.defineProperty(stuck, 'bufferedAmount', { configurable: true, get: () => 100 * 1024 });
  const g = k.g(), t0 = Date.now(), tick0 = g.game.st.tick, snaps0 = k.A.ws.inbox.filter(is('snap')).length, bytes0 = all[0].bytes, cpu0 = process.cpuUsage(); let n = 0;
  while (Date.now() - t0 < 4000){
    for (const side of ['w', 'b']){ const ps = g.game.pieces.filter(p => p.alive && p.side === side && !p.mv && p.type !== 'k'), p = ps[n++ % ps.length], c = p && g.game.candidates(p).find(c => !g.game.launchError(p, c));
      if (c) send(k.by(side).ws, { t: 'req', k: 'l', i: g.game.pieces.indexOf(p), x: c.ex, y: c.ey, b: 1 }); }
    await wait(120); if (g.game.st.over) break;
  }
  const secs = (Date.now() - t0) / 1000, cpu = process.cpuUsage(cpu0);
  assert.ok((g.game.st.tick - tick0) / secs > 50 || g.game.st.over, 'the game runs at full speed: ' + (g.game.st.tick - tick0) / secs);
  assert.ok((k.A.ws.inbox.filter(is('snap')).length - snaps0) / secs > 15 || g.game.st.over, 'players still get their snapshots');
  assert.equal(stuck.behind, true); delete stuck.bufferedAmount;
  if (!g.game.st.over) send(k.A.ws, { t: 'resign' });
  await Promise.all(all.map(W => until(() => W.result)));
  const end = JSON.stringify(room.shown); for (const W of all) assert.equal(JSON.stringify(W.state), end);
  assert.equal(all.filter(W => W.inbox.filter(is('full')).length === 2).length, 1, 'only the stuck one needed the whole position again');
  t0 && console.log(`  watch load: ${N} people, ${((all[0].bytes - bytes0) / secs / 125).toFixed(0)} kbit/s each, ${(100 * (cpu.user + cpu.system) / 1e6 / secs).toFixed(0)}% of a core with all the test's clients in it`);
});

test('the pages: their scripts parse, are served, and keep the counted number the only one', async () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), site = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), t = await start();
  for (const f of ['watch-view.js', 'watch-share.js', 'worldmap.js']) new vm.Script(site(f), { filename: f });
  for (const f of ['watch.html', 'stream.html']){ for (const m of site(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1], { filename: f }); assert.match(site(f), /src="\/watch-view\.js"/); assert.equal((await fetch(t.base + '/' + f.replace('.html', ''))).status, 200); }
  assert.match(site('watch.html'), /#online-pill\{display:none/); assert.match(site('stream.html'), /simulated players/); assert.doesNotMatch(site('stream.html'), /src="\/site\.js"/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'chess-two', 'index.html'), 'utf8'), /'watch-share\.js'/);
});

test('the box on the game page says who can watch, shares the link and stops it', () => {
  const el = () => ({ style: {}, hidden: false, textContent: '', q: {}, append(){}, querySelector(s){ return this.q[s] || (this.q[s] = el()); }, set innerHTML(v){} });
  const live = el(); let box = null; live.append = b => { box = b; }; const sent = [], copied = [];
  const ctx = { document: { getElementById: () => live, createElement: el }, location: { origin: 'https://x.test' }, navigator: { clipboard: { writeText: async u => { copied.push(u); } } } }; ctx.window = ctx;
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'site', 'watch-share.js'), 'utf8'), ctx);
  const say = m => ctx.SquarelessWatchShare.msg(m, x => sent.push(x)), q = s => box.querySelector(s), share = '[data-w=share]', stop = '[data-w=stop]';
  say({ t: 'watch', id: 'g1', state: 'private', n: 0, canShare: true }); assert.match(q('p').textContent, /Nobody can watch/); assert.equal(q(share).textContent, 'Let people watch'); assert.equal(q(stop).hidden, true);
  q(share).onclick(); assert.equal(sent[0].on, true); assert.deepEqual(copied, ['https://x.test/watch?g=g1']);
  say({ t: 'watch', id: 'g1', state: 'link', n: 1, canShare: true }); assert.match(q('p').textContent, /^1 person is watching/); q(stop).onclick(); assert.equal(sent[1].on, false);
  say({ t: 'watch', id: 'g1', state: 'off', n: 0, mine: false, canShare: true }); assert.equal(q(share).hidden, true, 'the other player stopped it');
  say({ t: 'over' }); assert.equal(box.hidden, true);
});
