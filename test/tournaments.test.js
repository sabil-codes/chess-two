// Timed tournaments (server/tournaments.js): points, pairing, the schedule, private links, first-move and drop-out rules, and a
// whole tournament played over real connections by many made-up players whose connections fail now and then.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');
const T = require('../server/tournaments.js');

const open = new Set();
test.after(() => { for (const s of open){ for (const ws of s.live.wss.clients) ws.terminate(); s.close(); s.closeAllConnections(); } });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(f, what, ms = 15000){ const t0 = Date.now(); for (;;){ const v = await f(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('timed out: ' + what); await sleep(15); } }

async function start(live = {}, opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', limits: { perPlayer: 1e6, perAddress: 1e6 }, live: Object.assign({ speed: 4, countdown: 0.05, disconnectMs: 250, noShowMs: 1500 }, live) }, opts));
  const server = http.createServer(a.app); server.live = a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  let n = 0;
  const t = { ...a, get live(){ return a.live; }, base, stop: () => new Promise(r => { open.delete(server); for (const ws of a.live.wss.clients) ws.terminate(); server.close(r); server.closeAllConnections(); }) };
  t.player = (name = 'p' + ++n, extra = {}) => {
    const id = Number(a.db.prepare("INSERT INTO users (username, pass_hash, created_at, country, elo_turns, elo_realtime, is_bot) VALUES (?, '!none', 1, 'US', ?, ?, ?)").run(name, extra.elo || 1200, extra.elo || 1200, extra.bot ? 1 : 0).lastInsertRowid);
    const token = require('node:crypto').randomBytes(32).toString('hex');
    a.db.prepare('INSERT INTO sessions (token, user_id, expires_at, auth_at) VALUES (?, ?, ?, 1)').run(token, id, Date.now() + 1e9);
    const cookie = 'c2s=' + token;
    const call = (method, url, body) => fetch(base + url, { method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const p = { id, name, get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), log: [] };
    p.connect = on => new Promise((ok, bad) => {
      const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: { cookie } });
      ws.on('message', d => { const m = JSON.parse(d); if (m.t !== 'snap') p.log.push(m); if (on) on(m, ws); });
      ws.on('open', () => ok(ws)); ws.on('error', bad);
    });
    p.enter = async (tid, back) => { const ws = await p.connect(); ws.send(JSON.stringify({ t: 'arena', id: tid, back })); return ws; };
    p.saw = (f, what) => until(() => p.log.find(f), `${name}: ${what}`);
    return p;
  };
  // a private tournament that is already on
  t.make = async (host, o = {}) => {
    const r = await host.post('/api/tournaments', Object.assign({ name: 'Test', mode: 'turns', minutes: 15, startsIn: 2, rated: false }, o)); assert.equal(r.status, 201, JSON.stringify(r.json));
    if (!o.wait) assert.equal((await host.post(`/api/tournaments/${r.json.id}/start`)).status, 200);
    return r.json.id;
  };
  return t;
}
// a legal launch for the side to move, from the server's own game
function launch(g, side){
  const G = g.game; if (G.st.over || G.st.count > 0 || (G.turns() && (G.st.turn !== side || G.st.phase !== 'aim'))) return null;
  for (const p of G.pieces) if (p.alive && p.side === side && !p.mv) for (const a of G.candidates(p)) if (!G.launchError(p, a)) return { t: 'req', k: 'l', i: G.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: 1 };
  return null;
}

test('points: 2 for a win, 1 for a draw, and wins pay double from the third in a row', () => {
  let streak = 0; const got = [1, 1, 1, 1, 0.5, 1, 1, 0, 1].map(r => { const p = T.pointsFor(r, streak); streak = p.streak; return p.points; });
  assert.deepEqual(got, [2, 2, 4, 4, 1, 2, 2, 0, 2]);
});

test('pairing: the longest wait goes first, new faces first, and few players still get games', () => {
  const met = {}, last = {}, ctx = (t, playing = 0) => ({ t, playing, met: (a, b) => met[[a, b].sort()] || 0, last: a => last[a] });
  const w = (uid, since, score = 0, games = 0) => ({ uid, since, score, games, elo: 1200 });
  const meet = (a, b) => { met[[a, b].sort()] = (met[[a, b].sort()] || 0) + 1; last[a] = b; last[b] = a; };
  assert.deepEqual(T.pairUp([w(1, 0)], ctx(0)), []);
  meet(1, 2);
  assert.deepEqual(T.pairUp([w(1, 100), w(2, 100), w(3, 0)], ctx(100)).length, 1);
  assert.equal(T.pairUp([w(1, 100), w(2, 100), w(3, 0)], ctx(100))[0][0], 3, 'who waited longest gets the first pick');
  // 1 and 2 just met: they wait while others are playing, then meet again
  assert.deepEqual(T.pairUp([w(1, 0), w(2, 0)], ctx(T.REMATCH_MS - 1, 1)), []);
  assert.equal(T.pairUp([w(1, 0), w(2, 0)], ctx(T.REMATCH_MS, 1)).length, 1);
  assert.equal(T.pairUp([w(1, 0), w(2, 0)], ctx(T.ALONE_MS, 0)).length, 1, 'alone, they meet again soon');
  // close in the standings
  const p = T.pairUp([w(5, 0, 10), w(6, 1, 0), w(7, 2, 9), w(8, 3, 1)], ctx(50)).map(x => x.slice().sort().join());
  assert.deepEqual(p.sort(), ['5,7', '6,8']);
  // nobody twice, everybody once
  const many = Array.from({ length: 41 }, (_, i) => w(100 + i, i, i % 7)), all = T.pairUp(many, ctx(1e6)).flat();
  assert.equal(all.length, 40); assert.equal(new Set(all).size, 40);
});

test('three players take turns to sit out', () => {
  const met = new Map(), last = new Map(), k = (a, b) => [a, b].sort().join(), games = { 1: 0, 2: 0, 3: 0 };
  let since = { 1: 0, 2: 0, 3: 0 };
  for (let t = 1; t <= 30; t++){
    const list = [1, 2, 3].map(uid => ({ uid, since: since[uid], score: 0, games: games[uid], elo: 1200 }));
    const pairs = T.pairUp(list, { t: t * 1000, playing: 0, met: (a, b) => met.get(k(a, b)) || 0, last: a => last.get(a) });
    assert.equal(pairs.length, 1);
    const [a, b] = pairs[0]; met.set(k(a, b), (met.get(k(a, b)) || 0) + 1); last.set(a, b); last.set(b, a); games[a]++; games[b]++; since[a] = since[b] = t * 1000;
  }
  assert.deepEqual(games, { 1: 20, 2: 20, 3: 20 });
});

test('the schedule: two a day at fixed times, both kinds of game at both times, a long one on Saturday', () => {
  const from = Date.parse('2026-12-21T00:00:00Z'), all = T.scheduleFrom(from, 14);
  assert.equal(new Set(all.map(x => x.id)).size, all.length);
  for (const x of all) assert.ok([1, 18].includes(new Date(x.starts).getUTCHours()));
  for (const h of [1, 18]) assert.equal(new Set(all.filter(x => new Date(x.starts).getUTCHours() === h).map(x => x.mode)).size, 2);
  assert.equal(all.filter(x => x.name === 'Saturday Showdown').length, 2);
  assert.ok(all.every((x, i) => !i || x.starts >= all[i - 1].ends), 'never two at once');
  assert.deepEqual(T.scheduleFrom(from, 2), T.scheduleFrom(from + 1, 2), 'the same answer whenever it is asked');
});

test('public tournaments wait for people and show nobody who isn\u2019t there', async () => {
  const clock = { t: Date.parse('2026-12-22T12:00:00Z') }, t = await start({}, { now: () => clock.t });
  const a = t.player('ann'), list = async () => (await a.get('/api/tournaments')).json;
  let d = await list();
  assert.equal(d.live.length, 0); assert.ok(d.upcoming.length >= 3); assert.ok(d.upcoming.every(x => x.players === 0));
  const id = d.upcoming[0].id;
  assert.equal((await fetch(t.base + `/api/tournaments/${id}/join`, { method: 'POST' })).status, 401);
  await a.post(`/api/tournaments/${id}/join`); await a.post(`/api/tournaments/${id}/join`);
  assert.equal((await list()).upcoming[0].players, 1, 'joining twice counts once');
  assert.equal((await a.get('/api/tournaments/mine')).json.list[0].id, id);
  assert.equal((await t.player('robot', { bot: true }).post(`/api/tournaments/${id}/join`)).status, 403, 'no simulated players');
  clock.t = d.upcoming[0].starts + 1; assert.equal((await list()).live[0].id, id);
  clock.t = d.upcoming[0].ends + 1; d = await list();
  assert.equal(d.live.length, 0); assert.ok(!d.past.some(x => x.id === id), 'one nobody played isn\u2019t shown as a result');
  const one = (await a.get('/api/tournaments/' + id)).json; assert.equal(one.state, 'finished'); assert.deepEqual(one.standings, []);
  assert.equal((await a.post(`/api/tournaments/${id}/join`)).status, 409);
  await t.stop();
});

test('a private tournament: only by link, started and cancelled by its host, names kept clean', async () => {
  const t = await start(), h = t.player('host'), g = t.player('guest1');
  const id = await t.make(h, { name: '  <b>Fri\u202Eday</b>\n night ' + 'x'.repeat(60), wait: true });
  const d = (await g.get('/api/tournaments/' + id)).json;
  assert.ok(d.name.length <= 40 && !/[\u202E\n]/.test(d.name)); assert.equal(d.state, 'upcoming'); assert.equal(d.players, 1);
  const seen = JSON.stringify((await g.get('/api/tournaments')).json); assert.ok(!seen.includes(id), 'not listed for others');
  assert.ok((await h.get('/api/tournaments')).json.mine.some(x => x.id === id));
  assert.equal((await g.post(`/api/tournaments/${id}/start`)).status, 403);
  assert.equal((await g.post(`/api/tournaments/${id}/cancel`)).status, 403);
  await g.post(`/api/tournaments/${id}/join`); assert.equal((await h.get('/api/tournaments/' + id)).json.players, 2);
  await g.post(`/api/tournaments/${id}/leave`); assert.equal((await h.get('/api/tournaments/' + id)).json.players, 1);
  assert.equal((await h.post(`/api/tournaments/${id}/start`)).json.state, 'live');
  assert.equal((await h.post(`/api/tournaments/${id}/cancel`)).status, 409, 'too late to cancel');
  const other = await t.make(h, { wait: true }); await h.post(`/api/tournaments/${other}/cancel`);
  const ws = await g.enter(other); await g.saw(m => m.t === 'error' && /cancelled/.test(m.error), 'cancelled'); ws.close();
  for (const bad of [{ mode: 'chess' }, { minutes: 7 }, { minutes: '15' }, { startsIn: 0 }]) assert.equal((await h.post('/api/tournaments', Object.assign({ mode: 'turns', minutes: 15, startsIn: 2 }, bad))).status, 400);
  await t.make(h); await t.make(h); assert.equal((await h.post('/api/tournaments', { mode: 'turns', minutes: 15, startsIn: 2 })).status, 429);
  assert.equal((await h.get('/api/tournaments/nope')).status, 404);
  await t.stop();
});

test('nobody moves: the game doesn\u2019t count; one side moves: the other loses unrated and has to say they are back', async () => {
  const t = await start({ noShowMs: 300 }), a = t.player('a1'), b = t.player('b1');
  const id = await t.make(a, { rated: true }), A = await a.enter(id), B = await b.enter(id);
  const s = await a.saw(m => m.t === 'start', 'a game');
  assert.equal(s.game.arena.id, id); assert.equal(s.game.rated, true);
  assert.ok(!JSON.stringify(await (await fetch(t.base + '/api/watch')).json()).includes(s.game.id), 'a game among friends isn\u2019t listed for watching'); assert.equal(s.game.arena.firstMoveMs, 300);
  // turn-based: White moves, Black never does
  const [w, wx, l] = s.game.side === 'w' ? [a, A, b] : [b, B, a], g = t.live.games.get(s.game.id);
  await until(() => { const m = launch(g, 'w'); if (m && !g.moves.length) wx.send(JSON.stringify(m)); return g.moves.length; }, 'White\u2019s move');
  const o = await w.saw(m => m.t === 'over', 'the end'); assert.equal(o.result.winner, 'w'); assert.match(o.result.reason, /first move/);
  const d = await until(async () => { const d = (await a.get('/api/tournaments/' + id)).json; return d.total && d; }, 'the result');
  assert.deepEqual(d.standings.map(x => [x.username, x.score, x.games]), [[w.name, 2, 1], [l.name, 0, 1]]);
  assert.equal(t.db.prepare('SELECT rated FROM games').get().rated, 0);
  l.log.length = 0;
  const L2 = await l.enter(id); await l.saw(m => m.t === 'arena' && m.state === 'paused', 'paused');
  assert.ok(!t.tournaments.ready.has(l.id));
  L2.send(JSON.stringify({ t: 'arena', id, back: true })); await l.saw(m => m.t === 'arena' && m.state === 'waiting', 'waiting again');
  for (const x of [A, B, L2]) x.close();
  // real-time: neither moves
  const id2 = await t.make(a, { mode: 'realtime' }); a.log.length = 0;
  const A2 = await a.enter(id2), B2 = await b.enter(id2);
  const e = await a.saw(m => m.t === 'over', 'the end'); assert.match(e.result.reason, /doesn.t count/);
  assert.equal((await a.get('/api/tournaments/' + id2)).json.total, 0);
  A2.close(); B2.close(); await t.stop();
});

test('two friends: every game counts here, and only the first five are rated', { timeout: 60000 }, async () => {
  const { ALONE_MS } = T, clock = { add: 0 }, t = await start({ noShowMs: 60000 }, { now: () => Date.now() + clock.add });
  const a = t.player('kim'), b = t.player('lee'), id = await t.make(a, { rated: true });
  const A = await a.enter(id), B = await b.enter(id), again = JSON.stringify({ t: 'arena', id });
  for (let n = 1; n <= 7; n++){
    const g = await until(() => { clock.add += ALONE_MS / 20; return [...t.live.games.values()][0]; }, 'game ' + n);
    assert.equal(g.rated, n <= 5, 'game ' + n);
    (g.white.id === a.id ? A : B).send(JSON.stringify({ t: 'resign' }));
    await until(async () => (await a.get('/api/tournaments/' + id)).json.total === n, 'result ' + n);
    A.send(again); B.send(again);
  }
  const w = t.db.prepare('SELECT white_id, COUNT(*) AS n FROM games GROUP BY white_id ORDER BY n').all().map(x => x.n);
  assert.deepEqual(w, [3, 4], 'they take turns with White');
  A.close(); B.close(); await t.stop();
});

test('a restart in the middle keeps the points, and people go on', async () => {
  const file = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'tour-')), 'x.db');
  let t = await start({}, { dbPath: file }); const a = t.player('uma'), b = t.player('vic'), id = await t.make(a);
  const A = await a.enter(id), B = await b.enter(id); await a.saw(m => m.t === 'start', 'a game'); A.send(JSON.stringify({ t: 'resign' }));
  await until(async () => (await a.get('/api/tournaments/' + id)).json.total === 1, 'a result');
  await t.stop(); t.db.close();
  t = await start({}, { dbPath: file });
  const d = await (await fetch(t.base + '/api/tournaments/' + id)).json();
  assert.equal(d.state, 'live'); assert.deepEqual(d.standings.map(x => [x.username, x.score]), [['vic', 2], ['uma', 0]]);
  t.db.prepare('UPDATE tournaments SET ends_at = ? WHERE id = ?').run(Date.now() - 1, id);
  assert.equal((await (await fetch(t.base + '/api/tournaments/' + id)).json()).winner, 'vic');
  await t.stop(); t.db.close();
});

test('the last game counts even when its result is slow to be saved', async () => {
  let t = null;
  t = await start({ onGameEnd: async rec => { await sleep(1500); require('../server/ratings.js').recordGame(t.db, rec); t.tournaments.onGame(rec); } });
  const a = t.player('ida'), b = t.player('jan'), id = await t.make(a), A = await a.enter(id), B = await b.enter(id);
  await a.saw(m => m.t === 'start', 'a game');
  t.db.prepare('UPDATE tournaments SET ends_at = ? WHERE id = ?').run(Date.now() - 1, id);
  assert.equal((await a.get('/api/tournaments/' + id)).json.state, 'finishing');
  A.send(JSON.stringify({ t: 'resign' })); await a.saw(m => m.t === 'over', 'the end');
  await sleep(1200); assert.equal((await a.get('/api/tournaments/' + id)).json.state, 'finishing', 'it waits for the result');
  const d = await until(async () => { const d = (await a.get('/api/tournaments/' + id)).json; return d.state === 'finished' && d; }, 'finished');
  assert.deepEqual([d.winner, d.total, d.standings[0].score], ['jan', 1, 2]);
  A.close(); B.close(); await t.stop();
});

// 24 players for a few seconds. Everyone plays, resigns, drops, comes back or leaves by their own dice.
for (const mode of ['turns', 'realtime']) test(`a full ${mode} tournament with 24 players and failing connections adds up`, { timeout: 90000 }, async () => {
  const t = await start(), P = Array.from({ length: 24 }, (_, i) => t.player('x' + i, { elo: 900 + i * 40 })), outsider = t.player('outsider');
  const id = await t.make(P[0], { mode, rated: true }), LENGTH = 6000, end = Date.now() + LENGTH;
  t.db.prepare("UPDATE tournaments SET kind = 'public', ends_at = ? WHERE id = ?").run(end, id);
  const startsAfterEnd = [], pairsNow = new Map(); let drops = 0, most = 0;
  async function life(p, i){
    await sleep(i < 16 ? Math.random() * 100 : Math.random() * 2500); // a third come late
    while (Date.now() < end + 200){
      let done, over = new Promise(r => { done = r; }), moved = false;
      const ws = await p.connect((m, ws) => {
        if (m.t === 'hello' && !m.game) ws.send(JSON.stringify({ t: 'arena', id, back: true }));
        const g = m.t === 'start' ? m.game : m.t === 'hello' ? m.game : null;
        if (g){
          if (m.t === 'start'){ if (Date.now() > end + 600) startsAfterEnd.push(g.id); pairsNow.set(g.id, [g.white.username, g.black.username]); }
          const dice = Math.random(), side = g.side;
          setTimeout(() => { if (dice < 0.12){ drops++; ws.terminate(); done(dice < 0.06 ? 'back' : 'gone'); } else if (dice < 0.75) try { ws.send(JSON.stringify({ t: 'resign' })); } catch (e) {} }, 150 + Math.random() * 500);
          const go = setInterval(() => { const x = t.live.games.get(g.id); if (!x || ws.readyState !== 1) return clearInterval(go); const mv = launch(x, side); if (mv && (!moved || Math.random() < 0.2)){ moved = true; ws.send(JSON.stringify(mv)); } }, 40);
        }
        if (m.t === 'over' || m.t === 'error') done('over');
        if (m.t === 'arena' && m.state === 'over') done('end');
      });
      most = Math.max(most, t.live.games.size);
      const how = await over; ws.close();
      if (how === 'end') return;
      if (how === 'gone') await sleep(500); // longer than disconnectMs: that game is lost
      else await sleep(20 + Math.random() * 120);
    }
  }
  const idle = await outsider.connect();
  // whoever still sits at a board a while after the end gives up
  const late = setInterval(() => { if (Date.now() > end + 900) for (const g of t.live.games.values()) if (g.arena && !g.game.st.over) g.game.resign('w'); }, 100);
  try { await Promise.all(P.map(life)); } finally { clearInterval(late); }
  const d = await until(async () => { const d = (await P[0].get('/api/tournaments/' + id)).json; return d.state === 'finished' && d; }, 'the end');

  const rows = t.db.prepare('SELECT * FROM tournament_games WHERE tournament_id = ? ORDER BY ended_at, rowid').all(id), games = t.db.prepare('SELECT * FROM games').all();
  assert.ok(rows.length >= 40, rows.length + ' games'); assert.ok(drops >= 3, drops + ' drops'); assert.ok(most >= 6, most + ' games at once');
  assert.equal(rows.length, games.length, 'every game played is in the tournament once');
  assert.deepEqual(startsAfterEnd, [], 'no new game after the end');
  // the standings are what the games say
  const sum = new Map(P.map(p => [p.id, { score: 0, games: 0, wins: 0, streak: 0 }]));
  for (const g of rows) for (const [uid, s, pts] of [[g.white_id, 'w', g.white_points], [g.black_id, 'b', g.black_points]]){
    const x = sum.get(uid), r = g.winner === 'draw' ? 0.5 : g.winner === s ? 1 : 0, e = T.pointsFor(r, x.streak);
    assert.equal(pts, e.points); x.score += pts; x.games++; if (r === 1) x.wins++; x.streak = e.streak;
  }
  for (const r of t.db.prepare('SELECT * FROM tournament_players WHERE tournament_id = ?').all(id)){ const { streak, ...x } = sum.get(r.user_id); assert.deepEqual({ score: r.score, games: r.games, wins: r.wins }, x); assert.equal(r.streak, streak); }
  assert.ok(d.standings.every((x, i) => x.place === i + 1 && (!i || d.standings[i - 1].score >= x.score)));
  assert.equal(new Set(d.standings.map(x => x.username)).size, d.standings.length);
  assert.ok(!d.standings.some(x => x.username === 'outsider') && !outsider.log.some(m => m.t === 'start'), 'nobody is pulled in who didn\u2019t enter');
  // nobody at two boards at once
  for (const p of P){ const mine = games.filter(g => g.white_id === p.id || g.black_id === p.id).sort((a, b) => a.started_at - b.started_at); for (let i = 1; i < mine.length; i++) assert.ok(mine[i].started_at >= mine[i - 1].ended_at); }
  assert.equal(t.tournaments.ready.size, 0);
  // rarely the same two twice running, with this many people about
  const lastOf = new Map(); let again = 0;
  for (const g of games.slice().sort((a, b) => a.started_at - b.started_at)){ if (lastOf.get(g.white_id) === g.black_id && lastOf.get(g.black_id) === g.white_id) again++; lastOf.set(g.white_id, g.black_id); lastOf.set(g.black_id, g.white_id); }
  assert.equal(again, 0, 'rematches in a row');
  // medals for the first three
  const medal = (await P[0].get('/api/tournaments/player/' + d.standings[0].username)).json; assert.equal(medal.gold, 1);
  assert.equal((await P[0].get('/api/tournaments')).json.past[0].winner, d.standings[0].username);
  console.log(`# ${mode}: ${rows.length} games, ${drops} dropped connections, up to ${most} at once`);
  idle.close(); await t.stop();
});

test('the tournament pages are served and the board page knows about them', async () => {
  const t = await start(), page = async p => { const r = await fetch(t.base + p); assert.equal(r.status, 200, p); return r.text(); };
  for (const p of ['/tournaments', '/tournament']){ const h = await page(p); for (const f of ['site.css', 'site.js', 'tournaments.css', 'tournaments.js']) assert.ok(h.includes(f), p + ' ' + f); }
  assert.match(await page('/chess-two/'), /tournament-play\.js/); assert.match(await page('/play'), /href="\/tournaments"/);
  await t.stop();
});
