// Perks: Board Buddy, emote packs, game-start intros and parody costumes bought with Coins (site/perks.js),
// the Board Buddy look (site/characters.js, /api/me/buddy) and emotes in live games.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { WebSocket } = require('ws');
const { createApp } = require('../server/app.js');
const { addCoins } = require('../server/shop.js');
const { tx } = require('../server/db.js');
const PERKS = require('../site/perks.js');
const CH = require('../site/characters.js');
const PL = require('../site/parody-lines.js');

async function start(){
  const a = createApp({ dbPath: ':memory:', community: false, live: { speed: 12, countdown: 0.1, disconnectMs: 300 } });
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port, base = `http://127.0.0.1:${port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      let json = null; try { json = JSON.parse(await res.text()); } catch (e) {}
      return { status: res.status, json };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), get cookie(){ return cookie; } };
  };
  const ws = cookie => new Promise((ok, bad) => {
    const w = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { cookie } });
    w.inbox = []; w.waiters = [];
    w.on('message', d => { const m = JSON.parse(d); w.inbox.push(m); w.waiters = w.waiters.filter(x => !(x.f(m) && (x.ok(m), true))); });
    w.on('open', () => ok(w)); w.on('error', bad);
  });
  return { ...a, client, ws, stop: () => new Promise(r => { a.live && a.live.close(); server.close(r); server.closeAllConnections(); }) };
}
function grant(t, username, n){
  const u = t.db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  return tx(t.db, () => addCoins(t.db, u.id, n, 'test-grant'));
}
function next(w, f, ms = 8000){
  const have = w.inbox.find(f);
  if (have){ w.inbox.splice(w.inbox.indexOf(have), 1); return Promise.resolve(have); }
  return new Promise((ok, bad) => {
    const timer = setTimeout(() => bad(new Error('timed out waiting for a message')), ms);
    w.waiters.push({ f, ok: m => { clearTimeout(timer); w.inbox.splice(w.inbox.indexOf(m), 1); ok(m); } });
  });
}
const is = t => m => m.t === t;
async function user(t, name, coins){
  const c = t.client();
  const r = await c.post('/api/signup', { username: name, password: 'longenough' });
  assert.equal(r.status, 201);
  if (coins) grant(t, name, coins);
  return c;
}

test('the perk, character and parody-line catalogs fit together', () => {
  const ids = PERKS.PERKS.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length, 'perk ids are unique');
  for (const p of PERKS.PERKS){
    assert.ok(p.price > 0 && Number.isInteger(p.price), p.id + ' has a whole Coin price');
    assert.ok(['buddy', 'emotes', 'intro', 'costume'].includes(p.kind), p.id + ' kind');
    if (p.needs) assert.ok(PERKS.perkMap[p.needs], p.id + ' needs a real perk');
    if (p.kind === 'costume') assert.ok(CH.costumeMap[p.costume] && CH.costumeMap[p.costume].perk === p.id, p.id + ' maps to its costume');
    if (p.kind === 'intro') assert.match(PERKS.introId(p.id), /^[a-z]+$/);
  }
  for (const e of CH.EMOTES) assert.ok(e.perk === '' || e.perk === 'costume' || PERKS.perkMap[e.perk], e.id + ' unlocked by a real perk');
  for (const c of CH.COSTUMES){
    assert.ok(PL.LINES[c.id], c.id + ' has lines');
    for (const m of PL.MOMENTS) assert.ok(PL.LINES[c.id][m] && PL.LINES[c.id][m].length, `${c.id} has a ${m} line`);
  }
});

test('character specs are cleaned, and simulated looks are stable', () => {
  const s = CH.sanitize({ hair: 'spiky', hat: '<script>', skin: '#123456', costume: 'nobody', extra: 1 });
  assert.equal(s.hair, 'spiky'); assert.equal(s.hat, 'none'); assert.equal(s.skin, CH.DEFAULT.skin); assert.equal(s.costume, ''); assert.equal(s.extra, undefined);
  assert.deepEqual(CH.specFor('alice'), CH.specFor('alice'));
  assert.notDeepEqual(CH.specFor('alice'), CH.specFor('bob'));
  assert.equal(CH.resolve({ costume: 'magnum' }).legs, 'shorts', 'Magnum wears shorts');
  assert.equal(CH.resolve({ costume: 'danny' }).acc, 'fakestache', 'Danny\u2019s mustache is fake');
  assert.deepEqual(CH.allowedEmotes([], ''), [], 'no Board Buddy, no emotes');
  assert.deepEqual(CH.allowedEmotes(['buddy'], ''), ['wave', 'gg', 'think', 'cheer']);
  assert.ok(CH.allowedEmotes(['buddy', 'emotes-hype'], 'magnum').includes('catchphrase'));
});

test('buying perks: Coins, Board Buddy first, intros equip, session shows them', async () => {
  const t = await start(), c = await user(t, 'perkfan', 0);
  const cat = await t.client().get('/api/shop/catalog');
  assert.deepEqual(cat.json.perks.map(p => p.id), PERKS.PERKS.map(p => p.id));
  let r = await c.post('/api/shop/perks/buy', { perkId: 'buddy' });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'insufficient_coins');
  grant(t, 'perkfan', 3000);
  r = await c.post('/api/shop/perks/buy', { perkId: 'emotes-hype' });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'needs_perk'); assert.match(r.json.error, /Board Buddy/);
  r = await c.post('/api/shop/perks/buy', { perkId: 'buddy' });
  assert.equal(r.status, 200); assert.equal(r.json.coins, 2600);
  assert.deepEqual(r.json.user.emotes, ['wave', 'gg', 'think', 'cheer']);
  r = await c.post('/api/shop/perks/buy', { perkId: 'buddy' });
  assert.equal(r.json.status, 'owned'); assert.equal(r.json.coins, 2600, 'buying twice costs nothing');
  r = await c.post('/api/shop/perks/buy', { perkId: 'emotes-hype' });
  assert.equal(r.json.coins, 2350); assert.ok(r.json.user.emotes.includes('dance'));
  r = await c.post('/api/shop/perks/buy', { perkId: 'intro-meteor' });
  assert.equal(r.json.user.equippedIntro, 'meteor', 'a new intro is equipped');
  assert.equal((await c.post('/api/shop/intro', { introId: 'curtain' })).status, 400, 'cannot equip an intro you do not own');
  assert.equal((await c.post('/api/shop/intro', { introId: '' })).json.introId, '');
  assert.equal((await c.post('/api/shop/intro', { introId: 'meteor' })).json.introId, 'meteor');
  assert.equal((await c.post('/api/shop/perks/buy', { perkId: 'nope' })).status, 400);
  const s = await c.get('/api/session');
  assert.deepEqual(s.json.user.perks, ['buddy', 'emotes-hype', 'intro-meteor']);
  assert.equal(s.json.user.equipped_intro, 'meteor');
  const ledger = t.db.prepare("SELECT reason FROM coin_ledger WHERE reason LIKE 'perk:%' ORDER BY id").all().map(r => r.reason);
  assert.deepEqual(ledger, ['perk:buddy', 'perk:emotes-hype', 'perk:intro-meteor']);
  await t.stop();
});

test('saving a Board Buddy: cleaned, and costumes need their perk', async () => {
  const t = await start(), c = await user(t, 'buddymaker', 2000);
  let r = await c.get('/api/me/buddy');
  assert.equal(r.json.saved, false); assert.deepEqual(r.json.buddy, CH.sanitize(CH.specFor('buddymaker')));
  r = await c.post('/api/me/buddy', { buddy: { hair: 'mohawk', hat: 'crown', outfitColor: '#3a6ed6' } });
  assert.equal(r.status, 200); assert.equal(r.json.shown, false, 'saved, but not shown until Board Buddy is bought');
  assert.equal((await c.get('/api/me/buddy')).json.buddy.hair, 'mohawk');
  r = await c.post('/api/me/buddy', { buddy: { costume: 'danny' } });
  assert.equal(r.status, 400); assert.equal(r.json.needs, 'costume-danny');
  await c.post('/api/shop/perks/buy', { perkId: 'buddy' });
  await c.post('/api/shop/perks/buy', { perkId: 'costume-danny' });
  r = await c.post('/api/me/buddy', { buddy: { costume: 'danny' } });
  assert.equal(r.status, 200); assert.equal(r.json.buddy.costume, 'danny'); assert.equal(r.json.shown, true);
  assert.equal((await c.post('/api/me/buddy', { buddy: 'x' })).status, 400);
  assert.equal((await t.client().post('/api/me/buddy', { buddy: {} })).status, 401);
  await t.stop();
});

test('live games: Board Buddies are sent at the start, emotes reach both players', async () => {
  const t = await start();
  const a = await user(t, 'emoterA', 3000), b = await user(t, 'emoterB', 0);
  await a.post('/api/shop/perks/buy', { perkId: 'buddy' });
  await a.post('/api/shop/perks/buy', { perkId: 'costume-magnum' });
  await a.post('/api/me/buddy', { buddy: { costume: 'magnum' } });
  const A = await t.ws(a.cookie), B = await t.ws(b.cookie);
  A.send(JSON.stringify({ t: 'queue', mode: 'turns' })); B.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  const [sa, sb] = await Promise.all([next(A, is('start')), next(B, is('start'))]);
  const sideA = sa.game.side, sideB = sb.game.side;
  assert.equal(sa.game.buddies[sideA].costume, 'magnum');
  assert.equal(sb.game.buddies[sideB], null, 'no Board Buddy, nothing beside the board');
  A.send(JSON.stringify({ t: 'emote', id: 'wave' }));
  const [ea, eb] = await Promise.all([next(A, is('emote')), next(B, is('emote'))]);
  assert.deepEqual([ea.side, ea.id, eb.side, eb.id], [sideA, 'wave', sideA, 'wave']);
  A.send(JSON.stringify({ t: 'emote', id: 'cheer' }));
  assert.match((await next(A, is('rej'))).error, /slow down/);
  B.send(JSON.stringify({ t: 'emote', id: 'wave' }));
  assert.match((await next(B, is('rej'))).error, /emote/, 'no Board Buddy, no emotes');
  await new Promise(r => setTimeout(r, 2100));
  A.send(JSON.stringify({ t: 'emote', id: 'dance' }));
  assert.match((await next(A, is('rej'))).error, /emote/, 'an emote pack you do not own');
  await new Promise(r => setTimeout(r, 50));
  A.send(JSON.stringify({ t: 'emote', id: 'catchphrase' }));
  const cp = await next(B, is('emote'));
  assert.equal(cp.id, 'catchphrase'); assert.ok(PL.LINES.magnum.catchphrase.includes(cp.say));
  A.close(); B.close();
  await t.stop();
});
