// End-to-end integration tests for /shop and /puzzles pages: puzzles earn points (a score), kits cost Coins.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const C = require('../server/puzzle-catalog.js');
// the moves a player sends for a catalog puzzle's solution
const solve = pz => ({ moves: C.playLine(pz, pz.solution).steps.filter(s => s.side === 'w').map(s => s.move) });
const { addCoins } = require('../server/shop.js');

async function start(){
  const a = createApp({ dbPath: ':memory:' });
  const server = http.createServer(a.app);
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
      return { status: res.status, json, text };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b) };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

test('GET /shop and GET /puzzles serve complete HTML wired to kits and continuous puzzles', async () => {
  const t = await start(), c = t.client();
  const shop = await c.get('/shop');
  assert.equal(shop.status, 200);
  assert.match(shop.text, /id="coin-bal"/);
  assert.match(shop.text, /id="get-coins"/);
  assert.match(shop.text, /Coming soon/);
  assert.match(shop.text, /\/kits\.js/);
  assert.match(shop.text, /\/site\.css/);

  const puzzles = await c.get('/puzzles');
  assert.equal(puzzles.status, 200);
  assert.match(puzzles.text, /\/engine\/engine\.js/);
  assert.match(puzzles.text, /\/engine\/puzzles\.js/);
  assert.match(puzzles.text, /\/kits\.js/);
  assert.match(puzzles.text, /\/puzzle-board\.js\?v=/);
  assert.match(puzzles.text, /0\.45/);
  await t.stop();
});

test('puzzle points do not buy kits; Coins do', async () => {
  const t = await start(), c = t.client();
  const up = await c.post('/api/signup', { username: 'shopper1', password: 'longenough' });
  assert.equal(up.status, 201);
  assert.equal(up.json.points, 150);
  assert.equal(up.json.coins, 0);

  // Solving a puzzle adds points, not Coins
  const hardPz = C.PUZZLES.find(p => p.points >= 60);
  const solved = await c.post(`/api/puzzles/${hardPz.id}/try`, solve(hardPz));
  assert.equal(solved.status, 200);
  assert.equal(solved.json.status, 'solved');
  assert.equal(solved.json.points, 150 + hardPz.points);
  assert.equal((await c.get('/api/shop/wallet')).json.coins, 0);

  // so the 600-Coin clockwork kit stays locked
  const tooSoon = await c.post('/api/shop/buy', { kitId: 'clockwork' });
  assert.equal(tooSoon.status, 400);
  assert.equal(tooSoon.json.code, 'insufficient_coins');

  // with Coins (granted here as the admin tool would) it unlocks
  addCoins(t.db, up.json.id, 700, 'test-grant');
  const bought = await c.post('/api/shop/buy', { kitId: 'clockwork' });
  assert.equal(bought.status, 200);
  assert.equal(bought.json.coins, 100);
  const kits = await c.get('/api/shop/kits');
  assert.equal(kits.json.user.equipped, 'clockwork');
  assert.equal(kits.json.user.points, 150 + hardPz.points, 'points untouched');

  const eq = await c.post('/api/shop/equip', { kitId: 'classic' });
  assert.equal(eq.status, 200);
  assert.equal((await c.get('/api/shop/kits')).json.user.equipped, 'classic');
  await t.stop();
});
