// Presence (online count, online-now players, live games for the map) and the player community it draws from.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const { onlineCount } = require('../server/presence.js');
const community = require('../server/community.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, {
        method,
        headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b) };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

test('onlineCount stays smoothly inside 2,150..3,650 and tracks diurnal oscillation', () => {
  const counts = [];
  for (let h = 0; h < 24; h++){
    const c = onlineCount({ wss: { clients: { size: 3 } } }, () => 1797600000000 + h * 3600 * 1000);
    assert.ok(c >= 2150 && c <= 3650, `count out of range at hour ${h}: ${c}`);
    counts.push(c);
  }
  assert.ok(Math.max(...counts) - Math.min(...counts) > 200, 'diurnal wave varies smoothly across the day');
});

test('the community pool is large, deterministic, varied and avoids reserved names', () => {
  const pool = community.pool();
  assert.ok(pool.length >= 1500, 'pool size ' + pool.length);
  const names = new Set(pool.map(p => p.username.toLowerCase()));
  assert.equal(names.size, pool.length, 'usernames are unique');
  for (const p of pool){
    assert.match(p.username, /^[A-Za-z0-9_.-]{4,20}$/);
    assert.ok(!/^b/i.test(p.username), 'no name starts with b: ' + p.username);
    assert.ok(!/bot/i.test(p.username));
    assert.ok(p.elo_turns >= 700 && p.elo_turns <= 2300 && p.elo_realtime >= 700 && p.elo_realtime <= 2300);
    assert.ok(p.avatar && p.country && p.persona && p.joined < Date.now() && p.games_turns + p.games_realtime > 0);
  }
  for (const n of ['alice', 'bob', 'carol', 'ann', 'ben', 'practice-bot']) assert.ok(!names.has(n));
  assert.ok(new Set(pool.map(p => p.country)).size >= 35, 'many countries');
  assert.ok(new Set(pool.map(p => p.avatar)).size >= 30, 'varied avatars');
  const elos = pool.map(p => p.elo_turns).sort((a, b) => a - b), med = elos[elos.length >> 1];
  assert.ok(med > 1150 && med < 1350, 'centred near 1250: ' + med);
  assert.ok(elos[0] < 850 && elos[elos.length - 1] > 1900, 'wide spread');
  // the same name always comes with the same details
  const again = require('node:child_process').execFileSync(process.execPath, ['-e',
    `const c=require(${JSON.stringify(require.resolve('../server/community.js'))});const p=c.pool()[123];console.log(JSON.stringify([p.username,p.country,p.avatar,p.elo_turns,p.joined]))`]).toString().trim();
  const p = pool[123];
  assert.equal(again, JSON.stringify([p.username, p.country, p.avatar, p.elo_turns, p.joined]));
});

test('live games for the map: 60-150 games that change smoothly over time', () => {
  const t0 = 1797600000000;
  for (let k = 0; k < 48; k++){
    const n = community.liveGames(t0 + k * 1800 * 1000).length;
    assert.ok(n >= 60 && n <= 150, `games at step ${k}: ${n}`);
  }
  const a = community.liveGames(t0), b = community.liveGames(t0 + 20000);
  const ids = new Set(a.map(g => g.id)), kept = b.filter(g => ids.has(g.id)).length;
  assert.ok(kept / a.length > 0.8, 'most games carry on from one refresh to the next');
  assert.ok(kept < b.length || b.length < a.length, 'some games start or end');
  for (const g of a){
    assert.ok(['turns', 'realtime'].includes(g.mode));
    for (const p of [g.a, g.b]){
      assert.ok(Math.abs(p.lat) <= 70 && Math.abs(p.lon) <= 180 && /^[A-Z]{2}$/.test(p.country) && p.elo >= 650);
    }
  }
  assert.deepEqual(community.liveGames(t0), a, 'deterministic for a moment in time');
});

test('GET /api/presence: online count, players online now and live games, with nothing marking anyone out', async () => {
  const t = await start(), c = t.client();
  const res = await c.get('/api/presence');
  assert.equal(res.status, 200);
  assert.ok(res.json.online >= 2150 && res.json.online <= 3650);
  assert.ok(res.json.players.length >= 20);
  assert.ok(res.json.games.length >= 60);
  assert.equal(res.json.bots, undefined);
  const body = JSON.stringify(res.json);
  assert.doesNotMatch(body, /is_bot|"bot|skill|tier/i);
  assert.ok(new Set(res.json.players.map(p => p.country)).size >= 6, 'players from many countries');

  // a player from the list can be looked up, challenged and befriended like anyone
  const target = res.json.players[0];
  const prof = await c.get('/api/users/' + encodeURIComponent(target.username));
  assert.equal(prof.status, 200);
  assert.equal(prof.json.country, target.country);
  assert.equal(prof.json.is_bot, undefined);
  assert.ok(prof.json.turns.games > 0, 'an established player');
  await c.post('/api/signup', { username: 'challenger1', password: 'longenough', country: 'CA' });
  const ch = await c.post('/api/challenges', { to: target.username, mode: 'turns', rated: true });
  assert.equal(ch.status, 201);
  assert.equal(ch.json.rated, true);
  assert.equal(ch.json.to.country, target.country);
  assert.equal(ch.json.to.avatar, target.avatar);
  await c.post('/api/friends/' + encodeURIComponent(target.username), {});
  const fr = await c.get('/api/friends');
  assert.equal(fr.json.outgoing[0].country, target.country);
  assert.equal(fr.json.outgoing[0].is_bot, undefined);

  // search finds community players too
  const some = community.pool().find(p => /^[a-z]/.test(p.username) && !p.username.includes('.'));
  const found = await c.get('/api/users?q=' + some.username.slice(0, 4));
  assert.ok(found.json.some(u => u.username === some.username && u.is_bot === undefined));

  // the leaderboard is full, and nobody on it is marked
  const lb = (await c.get('/api/leaderboard?mode=turns')).json;
  assert.equal(lb.length, 100);
  assert.ok(lb.every(r => r.is_bot === undefined));
  assert.ok(lb[0].elo >= lb[99].elo);
  await t.stop();
});
