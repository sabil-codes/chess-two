// Shop: GET /api/shop/kits, POST /api/shop/buy, POST /api/shop/equip.
// Also verifies site/kits.js syntax and UMD export.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server/app.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, r));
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
  const kitsPath = path.join(__dirname, '..', 'site', 'kits.js');
  const code = readFileSync(kitsPath, 'utf8');
  // verify it's a syntax-valid script (simulates node --check)
  new vm.Script(code, { filename: 'site/kits.js' });
});

test('kits.js exports kits array with 6 items in CommonJS', () => {
  var K = require('../site/kits.js');
  assert.ok(Array.isArray(K.kits), 'exports a kits array');
  assert.equal(K.kits.length, 6, 'exactly 6 kits');
  var ids = K.kits.map(k => k.id);
  assert.deepEqual(ids, ['classic','neon_grid','stained_glass','clockwork','biolume','origami']);
  var prices = K.kits.map(k => k.price);
  assert.deepEqual(prices, [0, 100, 150, 200, 250, 300]);
  assert.equal(typeof K.drawKitPiece, 'function', 'exports drawKitPiece');
  assert.equal(typeof K.kitMap, 'object', 'exports kitMap');
});

test('classic kit is free and available without purchase', () => {
  var K = require('../site/kits.js');
  var classic = K.kitMap.classic;
  assert.equal(classic.price, 0);
  assert.equal(classic.name, 'Classic Brass');
  assert.equal(typeof classic.drawKitPiece, 'function');
});

// ---- API tests ----

test('GET /api/shop/kits returns catalog and user info', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'shopuser1', password: 'longenough' });
  var res = await c.get('/api/shop/kits');
  assert.equal(res.status, 200);
  assert.ok(res.json.kits, 'has kits array');
  assert.equal(res.json.kits.length, 6);
  assert.ok(res.json.user, 'has user object');
  assert.equal(typeof res.json.user.balance, 'number', 'user has balance');
  assert.ok(Array.isArray(res.json.user.owned), 'user has owned array');
  assert.ok(typeof res.json.user.equipped === 'string', 'user has equipped string');
  assert.ok(res.json.user.owned.includes('classic'), 'user starts with classic');
  assert.equal(res.json.user.equipped, 'classic', 'user starts with classic equipped');
  await t.stop();
});

test('buying with insufficient points returns 400', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'broke', password: 'longenough' });
  // buy neon_grid(100), stained_glass(150), clockwork(200) = 450 total
  // user has 500 - 450 = 50 left
  await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  await c.post('/api/shop/buy', { kitId: 'stained_glass' });
  await c.post('/api/shop/buy', { kitId: 'clockwork' });
  // now try biolume (250) - only 50 points left
  var res = await c.post('/api/shop/buy', { kitId: 'biolume' });
  assert.equal(res.status, 400);
  assert.ok(res.json.error, 'has error message');
  assert.match(res.json.error, /not enough points/i, 'error mentions points');
  // balance unchanged
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.balance, 50);
  assert.ok(!cat.json.user.owned.includes('biolume'), 'biolume not owned');
  await t.stop();
});

test('buying with sufficient points deducts and equips', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'richuser', password: 'longenough' });
  // user has 500 points, neon_grid costs 100
  var buyRes = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(buyRes.status, 200);
  assert.equal(buyRes.json.status, 'purchased');
  assert.equal(buyRes.json.kitId, 'neon_grid');
  assert.equal(buyRes.json.kit.price, 100);
  assert.equal(buyRes.json.remainingBalance, 400);
  // verify in catalog
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.balance, 400);
  assert.ok(cat.json.user.owned.includes('neon_grid'), 'neon_grid in owned');
  assert.equal(cat.json.user.equipped, 'neon_grid', 'neon_grid equipped after purchase');
  // user.points should also be 400 in publicUser view
  var me = await c.get('/api/me');
  assert.equal(me.json.points, 400);
  await t.stop();
});

test('buying with sufficient points for expensive kit', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'bigspend', password: 'longenough' });
  // buy clockwork (200) - user has 500
  var buyRes = await c.post('/api/shop/buy', { kitId: 'clockwork' });
  assert.equal(buyRes.status, 200);
  assert.equal(buyRes.json.status, 'purchased');
  assert.equal(buyRes.json.remainingBalance, 300);
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.balance, 300);
  assert.ok(cat.json.user.owned.includes('clockwork'));
  assert.equal(cat.json.user.equipped, 'clockwork');
  await t.stop();
});

test('buying unaffordable kit with insufficient remaining points', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'poor', password: 'longenough' });
  // buy stained_glass(150) and clockwork(200) = 350, leaves 150
  await c.post('/api/shop/buy', { kitId: 'stained_glass' });
  await c.post('/api/shop/buy', { kitId: 'clockwork' });
  // now try origami (300) - only 150 points left
  var res = await c.post('/api/shop/buy', { kitId: 'origami' });
  assert.equal(res.status, 400);
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.balance, 150);
  assert.ok(!cat.json.user.owned.includes('origami'));
  await t.stop();
});

test('duplicate purchase is idempotent', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'idem', password: 'longenough' });
  // neon_grid costs 100, user has 500
  var buy1 = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(buy1.status, 200);
  assert.equal(buy1.json.status, 'purchased');
  assert.equal(buy1.json.remainingBalance, 400);
  // buying again should be idempotent
  var buy2 = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(buy2.status, 200);
  assert.equal(buy2.json.status, 'owned');
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.balance, 400, 'points not deducted on second buy');
  assert.equal(cat.json.user.owned.filter(k => k === 'neon_grid').length, 1, 'only one entry');
  // classic is free (price 0), should return owned
  var freeBuy = await c.post('/api/shop/buy', { kitId: 'classic' });
  assert.equal(freeBuy.status, 400);
  assert.match(freeBuy.json.error, /already/i);
  await t.stop();
});

test('buying invalid kit returns 400', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'inv', password: 'longenough' });
  var res1 = await c.post('/api/shop/buy', { kitId: 'nonexistent' });
  assert.equal(res1.status, 400);
  var res2 = await c.post('/api/shop/buy', { kitId: '' });
  assert.equal(res2.status, 400);
  var res3 = await c.post('/api/shop/buy', {});
  assert.equal(res3.status, 400);
  await t.stop();
});

test('equipping owned kit succeeds', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'equipme', password: 'longenough' });
  // user starts with classic equipped
  var cat1 = await c.get('/api/shop/kits');
  assert.equal(cat1.json.user.equipped, 'classic');
  // buy neon_grid (100), auto-equips
  await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  var cat2 = await c.get('/api/shop/kits');
  assert.equal(cat2.json.user.equipped, 'neon_grid', 'purchase auto-equips');
  // switch to classic (owned)
  var eqRes = await c.post('/api/shop/equip', { kitId: 'classic' });
  assert.equal(eqRes.status, 200);
  assert.equal(eqRes.json.status, 'equipped');
  assert.equal(eqRes.json.kitId, 'classic');
  var cat3 = await c.get('/api/shop/kits');
  assert.equal(cat3.json.user.equipped, 'classic');
  await t.stop();
});

test('equipping unowned kit returns 400', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'unown', password: 'longenough' });
  // user only has classic, try equipping biolume
  var eqRes = await c.post('/api/shop/equip', { kitId: 'biolume' });
  assert.equal(eqRes.status, 400);
  assert.ok(eqRes.json.error, 'has error message');
  var cat = await c.get('/api/shop/kits');
  assert.equal(cat.json.user.equipped, 'classic', 'equipped unchanged');
  // invalid kitId
  var eqRes2 = await c.post('/api/shop/equip', { kitId: 'fake' });
  assert.equal(eqRes2.status, 400);
  await t.stop();
});

test('unauthenticated access to shop returns 401', async () => {
  const t = await start();
  var c = t.client();
  var res1 = await c.get('/api/shop/kits');
  assert.equal(res1.status, 401);
  var res2 = await c.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(res2.status, 401);
  var res3 = await c.post('/api/shop/equip', { kitId: 'classic' });
  assert.equal(res3.status, 401);
  await t.stop();
});

test('shop /api/404 after shop routes', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'notfound', password: 'longenough' });
  var res = await c.get('/api/nope');
  assert.equal(res.status, 404);
  assert.equal(res.json.error, 'Not found.');
  await t.stop();
});

test('buy all six kits across two users', async () => {
  const t = await start();
  var A = t.client(), B = t.client();
  await A.post('/api/signup', { username: 'buyerA', password: 'longenough' });
  await B.post('/api/signup', { username: 'buyerB', password: 'longenough' });
  // A buys neon_grid(100), stained_glass(150), clockwork(200) = 450
  var a1 = await A.post('/api/shop/buy', { kitId: 'neon_grid' });
  assert.equal(a1.status, 200); assert.equal(a1.json.status, 'purchased');
  var a2 = await A.post('/api/shop/buy', { kitId: 'stained_glass' });
  assert.equal(a2.status, 200); assert.equal(a2.json.status, 'purchased');
  var a3 = await A.post('/api/shop/buy', { kitId: 'clockwork' });
  assert.equal(a3.status, 200); assert.equal(a3.json.status, 'purchased');
  // A has 500-450=50 left, can't buy biolume(250) or origami(300)
  var a4 = await A.post('/api/shop/buy', { kitId: 'biolume' });
  assert.equal(a4.status, 400);
  // B buys biolume(250), origami(300) = 550... 500-250=250, 250<300 so origami fails
  var b1 = await B.post('/api/shop/buy', { kitId: 'biolume' });
  assert.equal(b1.status, 200); assert.equal(b1.json.status, 'purchased');
  var b2 = await B.post('/api/shop/buy', { kitId: 'origami' });
  assert.equal(b2.status, 400);
  var aCat = await A.get('/api/shop/kits');
  var bCat = await B.get('/api/shop/kits');
  assert.deepEqual(aCat.json.user.owned.sort(), ['classic','neon_grid','stained_glass','clockwork'].sort());
  assert.deepEqual(bCat.json.user.owned.sort(), ['classic','biolume'].sort());
  assert.equal(aCat.json.user.equipped, 'clockwork');
  assert.equal(bCat.json.user.equipped, 'biolume');
  // equip from owned
  var eqA = await A.post('/api/shop/equip', { kitId: 'neon_grid' });
  assert.equal(eqA.status, 200);
  var aCat2 = await A.get('/api/shop/kits');
  assert.equal(aCat2.json.user.equipped, 'neon_grid');
  await t.stop();
});

test('kit catalog items have correct structure', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'catchk', password: 'longenough' });
  var res = await c.get('/api/shop/kits');
  assert.equal(res.status, 200);
  var expected = [
    { id: 'classic', name: 'Classic Brass', price: 0 },
    { id: 'neon_grid', name: 'Neon Grid', price: 100 },
    { id: 'stained_glass', name: 'Stained Glass', price: 150 },
    { id: 'clockwork', name: 'Clockwork', price: 200 },
    { id: 'biolume', name: 'Biolume', price: 250 },
    { id: 'origami', name: 'Origami', price: 300 },
  ];
  assert.equal(res.json.kits.length, 6);
  for (var i = 0; i < expected.length; i++){
    assert.equal(res.json.kits[i].id, expected[i].id);
    assert.equal(res.json.kits[i].name, expected[i].name);
    assert.equal(res.json.kits[i].price, expected[i].price);
    assert.equal(typeof res.json.kits[i].owned, 'boolean');
  }
  await t.stop();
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
  };
  var p = { type: 'k', side: 'w', x: 4, y: 7.5 };
  // should not throw even with unknown kitId
  K.drawKitPiece(ctx, p, 100, 100, 30, 'unknown_kit', {});
  // should use classic (drawGlyph fallback) when no kit defined
  K.drawKitPiece(ctx, p, 100, 100, 30, null, {});
});
