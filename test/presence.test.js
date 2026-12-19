// Live bustling presence, seeded international bot roster, and social/challenge metadata tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const { BOT_SPECS, onlineCount, seedBustlingBots } = require('../server/presence.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, r));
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

test('seedBustlingBots is idempotent and seeds 12+ bots across all 4 skill tiers and countries', () => {
  const a = createApp({ dbPath: ':memory:' });
  const first = seedBustlingBots(a.db);
  const second = seedBustlingBots(a.db);
  assert.ok(BOT_SPECS.length >= 12);
  assert.equal(first.length, BOT_SPECS.length);
  assert.equal(second.length, BOT_SPECS.length);

  const count = a.db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_bot = 1').get().n;
  assert.equal(count, BOT_SPECS.length);
});

test('GET /api/presence returns online counter, varied bots, and social challenge metadata works cleanly', async () => {
  const t = await start(), c = t.client();
  const res = await c.get('/api/presence');
  assert.equal(res.status, 200);
  assert.ok(res.json.online >= 2150 && res.json.online <= 3650);
  assert.ok(res.json.bots.length >= 12);

  const tiers = new Set(res.json.bots.map(b => b.skill));
  for (const tier of ['easy', 'normal', 'hard', 'master']) assert.ok(tiers.has(tier), `missing ${tier} bot tier`);
  const countries = new Set(res.json.bots.map(b => b.country));
  assert.ok(countries.size >= 8, 'bots represent diverse countries');
  assert.ok(res.json.bots.every(b => b.avatar && b.avatar.startsWith('geo:') && b.is_bot === true));

  await c.post('/api/signup', { username: 'challenger1', password: 'longenough', country: 'CA' });
  const botTarget = res.json.bots[0];
  const ch = await c.post('/api/challenges', { to: botTarget.username, mode: botTarget.mode, rated: true });
  assert.equal(ch.status, 201);
  assert.equal(ch.json.rated, false, 'challenges to seeded bots are always unrated');
  assert.equal(ch.json.to.country, botTarget.country);
  assert.equal(ch.json.to.avatar, botTarget.avatar);

  const found = await c.get('/api/users?q=milo');
  assert.equal(found.status, 200);
  assert.ok(found.json.some(u => u.username === 'milo_chen' && u.country === 'US' && u.is_bot === true));

  await c.post('/api/friends/' + botTarget.username, {});
  const fr = await c.get('/api/friends');
  assert.equal(fr.json.outgoing[0].country, botTarget.country);
  assert.equal(fr.json.outgoing[0].avatar, botTarget.avatar);

  await t.stop();
});
