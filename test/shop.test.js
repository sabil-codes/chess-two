// Shop: kits are bought with Coins (not puzzle points). /api/shop/{catalog,wallet,kits,buy,equip,packs/:id/buy}.
// Also verifies site/kits.js syntax and UMD export.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server/app.js');
const { addCoins } = require('../server/shop.js');
const { tx } = require('../server/db.js');

// the test stand-in for `node tools/admin.js grant-coins <user> <n>`
function grant(t, username, n){
  const u = t.db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  return tx(t.db, () => addCoins(t.db, u.id, n, 'test-grant'));
}

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text, type: res.headers.get('content-type') || '' };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), get cookie(){ return cookie; } };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

// ---- UMD / syntax tests ----

test('kits.js passes node --check syntax', () => {
  const code = readFileSync(path.join(__dirname, '..', 'site', 'kits.js'), 'utf8');
  new vm.Script(code, { filename: 'site/kits.js' });
});

test('kits.js exports 15 kits priced in Coins (9 drawn by hand, 6 from the factory)', () => {
  var K = require('../site/kits.js');
  assert.ok(Array.isArray(K.kits));
  assert.deepEqual(K.kits.map(k => k.id), ['classic','neon_grid','stained_glass','clockwork','biolume','origami','dinosaurs','arctic','grove','cafe','candy','orchestra','pirates','space','weather']);
  assert.deepEqual(K.kits.map(k => k.price), [0, 300, 450, 600, 800, 1000, 500, 550, 500, 450, 450, 450, 500, 500, 450]);
  assert.equal(typeof K.drawKitPiece, 'function');
  assert.equal(typeof K.kitMap, 'object');
  assert.equal(K.kitMap.classic.name, 'Classic Brass');
});

// ---- API tests ----

test('new accounts start with 0 Coins and points stay separate', async () => {
  const t = await start(), c = t.client();
  const up = await c.post('/api/signup', { username: 'shopuser1', password: 'longenough' });
  assert.equal(up.json.coins, 0);
  assert.equal(up.json.points, 150);
  const w = await c.get('/api/shop/wallet');
  assert.equal(w.status, 200);
  assert.deepEqual({ coins: w.json.coins, points: w.json.points }, { coins: 0, points: 150 });
  const res = await c.get('/api/shop/kits');
  assert.equal(res.status, 200);
  assert.equal(res.json.kits.length, 15);
  assert.equal(res.json.user.coins, 0);
  assert.deepEqual(res.json.user.owned, ['classic']);
  assert.equal(res.json.user.equipped, 'classic');
  await t.stop();
});

test('puzzle points can no longer buy kits', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'pointsonly', password: 'longenough' });
  t.db.prepare("UPDATE users SET points = 99999 WHERE username = 'pointsonly'").run();
  const res = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(res.status, 400);
  assert.equal(res.json.code, 'insufficient_coins');
  assert.match(res.json.error, /not enough coins/i);
  assert.equal(res.json.need, 300);
  const me = await c.get('/api/me');
  assert.equal(me.json.points, 99999, 'points untouched');
  await t.stop();
});

test('buying with Coins deducts, records, equips; insufficient Coins is refused', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'richuser', password: 'longenough' });
  assert.equal(grant(t, 'richuser', 700), 700);
  const buy = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(buy.status, 200);
  assert.equal(buy.json.status, 'purchased');
  assert.equal(buy.json.kit.price, 300);
  assert.equal(buy.json.coins, 400);
  const cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.coins, 400);
  assert.ok(cat.json.user.owned.includes('neon_grid'));
  assert.equal(cat.json.user.equipped, 'neon_grid');
  // 400 left, clockwork costs 600
  const short = await c.post('/api/shop/buy', { kitId: 'clockwork' });
  assert.equal(short.status, 400);
  assert.equal(short.json.code, 'insufficient_coins');
  assert.equal(short.json.coins, 400);
  assert.equal(short.json.need, 200);
  const after = await c.get('/api/shop/kits');
  assert.equal(after.json.user.coins, 400);
  assert.ok(!after.json.user.owned.includes('clockwork'));
  const me = await c.get('/api/me');
  assert.equal(me.json.coins, 400);
  assert.equal(me.json.points, 150, 'points not spent');
  const ledger = t.db.prepare('SELECT delta, reason, balance_after FROM coin_ledger ORDER BY id').all().map(r => ({ ...r }));
  assert.deepEqual(ledger, [
    { delta: 700, reason: 'test-grant', balance_after: 700 },
    { delta: -300, reason: 'kit:neon_grid', balance_after: 400 },
  ]);
  await t.stop();
});

test('duplicate purchase is idempotent and free kit cannot be bought', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'idem', password: 'longenough' });
  grant(t, 'idem', 1000);
  const b1 = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(b1.json.status, 'purchased');
  const b2 = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(b2.status, 200);
  assert.equal(b2.json.status, 'owned');
  assert.equal(b2.json.coins, 700, 'not charged twice');
  const free = await c.post('/api/shop/buy', { kitId: 'classic' });
  assert.equal(free.status, 400);
  assert.match(free.json.error, /already/i);
  await t.stop();
});

test('buying invalid kit returns 400', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'inv', password: 'longenough' });
  assert.equal((await c.post('/api/shop/buy', { kitId: 'nonexistent' })).status, 400);
  assert.equal((await c.post('/api/shop/buy', { kitId: '' })).status, 400);
  assert.equal((await c.post('/api/shop/buy', {})).status, 400);
  await t.stop();
});

test('equip: owned kits only', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'equipme', password: 'longenough' });
  assert.equal((await c.post('/api/shop/equip', { kitId: 'biolume' })).status, 400);
  assert.equal((await c.post('/api/shop/equip', { kitId: 'fake' })).status, 400);
  grant(t, 'equipme', 800);
  await c.post('/api/shop/buy', { kitId: 'biolume' });
  assert.equal((await c.get('/api/shop/kits')).json.user.equipped, 'biolume');
  const eq = await c.post('/api/shop/equip', { kitId: 'classic' });
  assert.equal(eq.status, 200);
  assert.deepEqual(eq.json, { status: 'equipped', kitId: 'classic' });
  assert.equal((await c.get('/api/shop/kits')).json.user.equipped, 'classic');
  assert.equal((await c.post('/api/shop/equip', { kitId: 'biolume' })).status, 200);
  await t.stop();
});

test('catalog is public and lists Coin packs and the Battle Pass as coming soon', async () => {
  const t = await start(), c = t.client();
  const cat = await c.get('/api/shop/catalog');
  assert.equal(cat.status, 200);
  assert.equal(cat.json.currency.id, 'coins');
  assert.deepEqual(cat.json.kits.map(k => [k.id, k.price]), [['classic',0],['neon_grid',300],['stained_glass',450],['clockwork',600],['biolume',800],['origami',1000],['dinosaurs',500],['arctic',550],['grove',500],
    ['cafe',450],['candy',450],['orchestra',450],['pirates',500],['space',500],['weather',450]]); // the last six: the factory's kits (content/kits)
  assert.deepEqual(cat.json.packs.map(p => p.coins), [500, 1200, 2800, 6500]);
  for (const p of cat.json.packs){
    assert.equal(p.available, false);
    assert.equal(p.status, 'coming_soon');
    assert.match(p.priceLabel, /^\$\d+\.\d\d$/);
  }
  assert.equal(cat.json.battlePass.status, 'live');
  await t.stop();
});

test('buying a Coin pack says coming soon and grants nothing', async () => {
  const t = await start(), c = t.client();
  assert.equal((await c.post('/api/shop/packs/pouch/buy')).status, 401);
  await c.post('/api/signup', { username: 'packbuyer', password: 'longenough' });
  const res = await c.post('/api/shop/packs/vault/buy');
  assert.equal(res.status, 501);
  assert.equal(res.json.code, 'coming_soon');
  assert.match(res.json.error, /coming soon/i);
  assert.equal((await c.post('/api/shop/packs/nope/buy')).status, 404);
  assert.equal((await c.get('/api/shop/wallet')).json.coins, 0);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM coin_ledger').get().n, 0);
  await t.stop();
});

test('addCoins never lets a balance go negative', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'neg', password: 'longenough' });
  grant(t, 'neg', 100);
  assert.equal(grant(t, 'neg', -101), null);
  assert.equal(grant(t, 'neg', -100), 0);
  await t.stop();
});

test('unauthenticated access to shop returns 401', async () => {
  const t = await start(), c = t.client();
  assert.equal((await c.get('/api/shop/kits')).status, 401);
  assert.equal((await c.get('/api/shop/wallet')).status, 401);
  assert.equal((await c.post('/api/shop/buy', { kitId: 'neon_grid' })).status, 401);
  assert.equal((await c.post('/api/shop/equip', { kitId: 'classic' })).status, 401);
  await t.stop();
});

test('two users have separate wallets', async () => {
  const t = await start();
  const A = t.client(), B = t.client();
  await A.post('/api/signup', { username: 'buyerA', password: 'longenough' });
  await B.post('/api/signup', { username: 'buyerB', password: 'longenough' });
  grant(t, 'buyerA', 500);
  assert.equal((await A.post('/api/shop/buy', { kitId: 'stained_glass' })).status, 200);
  assert.equal((await B.post('/api/shop/buy', { kitId: 'stained_glass' })).status, 400);
  assert.deepEqual((await A.get('/api/shop/kits')).json.user.owned, ['classic', 'stained_glass']);
  assert.deepEqual((await B.get('/api/shop/kits')).json.user.owned, ['classic']);
  assert.equal((await A.get('/api/shop/wallet')).json.coins, 50);
  await t.stop();
});

test('admin grant-coins command adds Coins to an account', async () => {
  const fs = require('node:fs'), os = require('node:os');
  const { execFileSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2-admin-'));
  const dbPath = path.join(dir, 't.db');
  const t = await start({ dbPath, botPassword: 'x' }), c = t.client();
  await c.post('/api/signup', { username: 'granted', password: 'longenough' });
  const run = (...args) => execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'admin.js'), ...args], { env: { ...process.env, DB_PATH: dbPath }, encoding: 'utf8', stdio: 'pipe' });
  assert.match(run('grant-coins', 'granted', '1200'), /Balance: 1200 Coins/);
  assert.equal((await c.get('/api/shop/wallet')).json.coins, 1200);
  assert.throws(() => run('grant-coins', 'granted', 'lots'), /whole number/);
  await t.stop();
  t.db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('kits.js drawKitPiece fallback for unknown kitId', () => {
  var K = require('../site/kits.js');
  // drawKitPiece should gracefully handle unknown kit IDs
  assert.equal(typeof K.drawKitPiece, 'function');
  // create a mock canvas context
  var ctx = {
    save: function(){}, restore: function(){},
    translate: function(){}, rotate: function(){},
    font: '', textAlign: '', textBaseline: '',
    fillText: function(){}, fill: function(){},
    beginPath: function(){}, arc: function(){},
    stroke: function(){},
    fillStyle: '', strokeStyle: '',
    lineWidth: 1, globalAlpha: 1,
    shadowColor: '', shadowBlur: 0,
    createRadialGradient: function(){ return { addColorStop: function(){} }; },
    createLinearGradient: function(){ return { addColorStop: function(){} }; },
    moveTo: function(){}, lineTo: function(){}, closePath: function(){},
    ellipse: function(){},
    setLineDash: function(){},
    strokeText: function(){}, rect: function(){},
  };
  var p = { type: 'k', side: 'w', x: 4, y: 7.5 };
  // should not throw even with unknown kitId
  K.drawKitPiece(ctx, p, 100, 100, 30, 'unknown_kit', {});
  // should use classic (drawGlyph fallback) when no kit defined
  K.drawKitPiece(ctx, p, 100, 100, 30, null, {});
});
