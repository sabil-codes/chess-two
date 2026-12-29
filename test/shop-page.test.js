// The Shop as a place to find, buy, wear and earn (Dec 23): what the server says about earning, the Coin history, wearing gear
// from the Shop, and that the page holds to its rules (nothing made up, one way to buy, every item reachable).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const { addCoins } = require('../server/shop.js');
const PR = require('../server/progress.js');
const PACK = require('../site/content-pack.js');
const KITS = require('../site/kits.js'), PERKS = require('../site/perks.js');
const site = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8');

async function start(t){
  const a = createApp({ dbPath: ':memory:', community: false }), srv = http.createServer(a.app);
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); t.after(() => { srv.close(); srv.closeAllConnections(); });
  const base = 'http://127.0.0.1:' + srv.address().port;
  const client = () => { let cookie = ''; const ask = async (u, body) => { const r = await fetch(base + u, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]; return { status: r.status, json: await r.json().catch(() => null) }; };
    return { get: u => ask(u), post: (u, b) => ask(u, b || {}) }; };
  const player = async name => { const c = client(); assert.ok((await c.post('/api/signup', { username: name, password: 'longenough' })).status < 300); c.id = a.db.prepare('SELECT id FROM users WHERE username = ?').get(name).id; return c; };
  return { db: a.db, client, player };
}

test('the ways to earn Coins are the amounts the server really pays, for a visitor and for a player', async t => {
  const s = await start(t), v = (await s.client().get('/api/shop/earn')).json, way = (e, id) => e.ways.find(w => w.id === id);
  assert.equal(v.signedIn, false); assert.deepEqual(v.ways.map(w => w.id), ['story', 'quests', 'battlepass', 'boss', 'ladder']);
  const st = way(v, 'story'); assert.equal(st.count, PR.LADDER.length); assert.equal(st.total, PR.LADDER.reduce((n, x) => n + PR.coinsFor(x.o), 0));
  assert.equal(st.next.name, PR.LADDER.find(x => !x.ch.always).o.name, 'the road through history first, not the round that is always open');
  assert.equal(way(v, 'quests').to, require('../server/quests.js').BONUS_COINS); assert.equal(way(v, 'ladder').least, require('../server/ladder.js').REWARD_GAMES);
  const p = await s.player('earner'), x = PR.LADDER.find(y => !y.ch.always).o;
  s.db.prepare('INSERT INTO story_wins (user_id, opponent_id, won_at, coins) VALUES (?, ?, ?, ?)').run(p.id, x.id, Date.now(), PR.coinsFor(x)); PR.addXp(s.db, p.id, 'boost', 300);
  let e = (await p.get('/api/shop/earn')).json; assert.equal(e.signedIn, true); assert.equal(way(e, 'story').done, 1); assert.equal(way(e, 'story').left, st.total - PR.coinsFor(x)); assert.notEqual(way(e, 'story').next.name, x.name);
  const ready = way(e, 'battlepass').ready; assert.ok(ready > 0); const before = (await p.get('/api/shop/wallet')).json.coins;
  for (const tier of PACK.battlepass.s1.tiers.filter(q => q.xp <= 300 && q.free && q.free.type === 'coins')) assert.equal((await p.post('/api/battlepass/claim', { tier: tier.n, track: 'free' })).status, 200);
  assert.equal((await p.get('/api/shop/wallet')).json.coins - before, ready, 'what it said was ready is what the claims paid'); assert.equal(way((await p.get('/api/shop/earn')).json, 'battlepass').ready, 0);
});

test('the Coin history is only yours, in words, newest first', async t => {
  const s = await start(t), a = await s.player('anna'), b = await s.player('bert');
  assert.equal((await s.client().get('/api/shop/history')).status, 401);
  addCoins(s.db, a.id, 1000, 'test'); await a.post('/api/shop/buy', { kitId: 'neon_grid' }); await a.post('/api/shop/perks/buy', { perkId: 'gear-shades' }); addCoins(s.db, a.id, 62, 'story:' + PR.LADDER[3].o.id); addCoins(s.db, a.id, 5, 'constructor:x');
  const h = (await a.get('/api/shop/history')).json.items; assert.deepEqual(h.map(x => x.coins), [5, 62, -150, -300, 1000]); assert.equal(h[1].text, `Beat ${PR.LADDER[3].o.name} in Story mode`);
  assert.equal(h[2].text, PERKS.perkMap['gear-shades'].name); assert.match(h[3].text, /^Neon Grid/); assert.equal(h[0].text, 'Coins added'); assert.equal(h[0].balance, 617);
  assert.deepEqual((await b.get('/api/shop/history')).json.items, []);
});

test('gear and skins go on and come off from the Shop, only your own, and the rest of the avatar stays', async t => {
  const s = await start(t), p = await s.player('wearer'), look = async () => (await p.get('/api/me/buddy')).json.buddy;
  assert.equal((await s.client().post('/api/shop/wear', { perkId: 'gear-crown' })).status, 401);
  assert.equal((await p.post('/api/shop/wear', { perkId: 'gear-crown' })).status, 400, 'not bought');
  for (const id of ['board-grove', 'nope', 'constructor', '', 7, null]) assert.equal((await p.post('/api/shop/wear', { perkId: id })).status, 400, String(id));
  addCoins(s.db, p.id, 5000, 'test'); for (const id of ['gear-crown', 'gear-explorer', 'gear-shades', 'skin-knight']) await p.post('/api/shop/perks/buy', { perkId: id });
  const was = await look(); assert.equal(was.follow, true);
  const r = await p.post('/api/shop/wear', { perkId: 'gear-crown', on: true }); assert.equal(r.status, 200); assert.equal(r.json.user.buddy.gear.head, 'crown');
  await p.post('/api/shop/wear', { perkId: 'gear-shades' }); await p.post('/api/shop/wear', { perkId: 'gear-explorer' }); await p.post('/api/shop/wear', { perkId: 'skin-knight' });
  let l = await look(); assert.deepEqual([l.gear.head, l.gear.face, l.skin], ['explorer', 'shades', 'knight'], 'one thing on the head');
  await p.post('/api/shop/wear', { perkId: 'gear-crown', on: false }); assert.equal((await look()).gear.head, 'explorer', 'taking off what is not on changes nothing');
  await p.post('/api/shop/wear', { perkId: 'gear-explorer', on: false }); await p.post('/api/shop/wear', { perkId: 'gear-shades', on: false }); await p.post('/api/shop/wear', { perkId: 'skin-knight', on: false });
  assert.deepEqual(await look(), was, 'the look you had, and still following each promotion');
});

test('one answer fills the Shop, with what can also be earned', async t => {
  const s = await start(t), p = await s.player('buyer'), r = (await p.get('/api/shop/perks')).json, cat = (await s.client().get('/api/shop/catalog')).json;
  assert.equal(r.pieces.length, KITS.kits.length); assert.equal(r.user.equippedKit, 'classic');
  const also = Object.fromEntries(cat.kits.map(k => ['kit:' + k.id, k.also]).concat(cat.perks.map(x => [x.id, x.also])));
  for (const [ch, w] of Object.entries(PACK.site.chapterRewards)){ const title = PACK.story.chapters.find(c => c.id === ch).title; for (const id of [w.kit && 'kit:' + w.kit, w.intro && 'intro-' + w.intro].filter(Boolean)) { assert.equal(also[id].free, true, id); assert.ok(also[id].text.includes(title), id); } }
  assert.equal(also['board-volcano'].free, true); assert.equal(also['gear-crown'], null); assert.equal(also['gear-cape'].free, false);
  // prices are what they were
  const price = Object.fromEntries(cat.kits.concat(cat.perks).map(x => [x.id, x.price])); assert.deepEqual([price.neon_grid, price.origami, price['gear-crown'], price['skin-astro'], price['board-neon'], price['bundle-jurassic'], price['emotes-dance']], [300, 1000, 900, 700, 450, 1300, 350]);
});

test('a bundle always costs less than its parts, whatever you already have', async t => {
  const s = await start(t); let n = 0;
  const cost = id => id.startsWith('kit:') ? KITS.kitMap[id.slice(4)].price : PERKS.perkMap[id].price;
  for (const b of PERKS.PERKS.filter(p => p.kind === 'bundle')) for (const skip of [b.items[0]]){ // (sign-ups are limited)
    const p = await s.player('bundler' + n++); addCoins(s.db, p.id, 9000, 'test');
    if (skip.startsWith('kit:')) await p.post('/api/shop/buy', { kitId: skip.slice(4) }); else await p.post('/api/shop/perks/buy', { perkId: skip });
    const q = (await p.get('/api/shop/perks')).json.perks.find(x => x.id === b.id), loose = b.items.filter(x => x !== skip).reduce((a, x) => a + cost(x), 0);
    assert.ok(q.price > 0 && q.price < loose, `${b.id} without ${skip}: ${q.price} of ${loose}`);
  }
});

test('the page keeps its rules: no made-up rarity, scarcity or countdown, one place to buy, old addresses still open', () => {
  const js = site('shop.js'), html = site('shop.html'), sheet = site('shop-preview.js'), all = js + html + sheet + site('battlepass.html');
  assert.doesNotMatch(all, /legendary|\bepic\b|\brare\b|only \d+ left|hurry|limited time|last chance|best value|popular/i);
  assert.equal((js.match(/act = 'buy'/g) || []).length, 1, 'a card never buys: the sheet does, with what is left afterwards');
  for (const old of ['kits-h', 'perks', 'get-coins', 'p-bundle', 'p-board', 'p-skin', 'p-gear', 'p-emotes', 'p-intro']) assert.match(js, new RegExp(`'?${old}'?: '`), old);
  for (const k of new Set(PERKS.PERKS.map(p => p.kind))) assert.match(js, new RegExp(`\\n    ${k}: \\{ tab: '`), k + ' has a tab');
  assert.match(html, /<link rel="stylesheet" href="\/shop\.css">/); assert.match(html, /src="\/shop\.js" defer/);
});
