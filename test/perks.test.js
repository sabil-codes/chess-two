// Perks bought with Coins (site/perks.js): emote packs, game-start intros, boards, avatar skins and gear, bundles;
// the 3D avatar spec (site/avatars.js, /api/me/buddy), tiers earned by online wins, and emotes in live games.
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
const AV = require('../site/avatars.js');
const KITS = require('../site/kits.js');

async function start(){
  const a = createApp({ dbPath: ':memory:', community: false, live: { speed: 12, countdown: 0.1, disconnectMs: 300 } });
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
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

test('the perk, avatar and parody-line catalogs fit together', () => {
  const ids = PERKS.PERKS.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length, 'perk ids are unique');
  for (const p of PERKS.PERKS){
    assert.ok(p.pass || p.boss ? p.price === 0 : p.price > 0 && Number.isInteger(p.price), p.id + ' has a whole Coin price (battle pass gear and boss boards are never sold)');
    assert.ok(['emotes', 'intro', 'board', 'skin', 'gear', 'bundle'].includes(p.kind), p.id + ' kind');
    if (p.kind === 'skin') assert.ok(AV.skinMap[p.skin], p.id + ' is a real skin');
    if (p.kind === 'gear') assert.ok(AV.gearMap[p.gear] && AV.gearMap[p.gear].slot === p.slot, p.id + ' is real gear');
    if (p.kind === 'intro') assert.match(PERKS.introId(p.id), /^[a-z]+(-[a-z]+)*$/);
    if (p.kind === 'bundle'){
      const full = p.items.reduce((s, it) => s + (it.startsWith('kit:') ? KITS.kitMap[it.slice(4)].price : PERKS.perkMap[it].price), 0);
      assert.ok(p.price < full, `${p.id} costs less than its items (${p.price} < ${full})`);
      assert.ok(p.items.some(it => it.startsWith('kit:')) && p.items.some(it => it.startsWith('board-')), p.id + ' has a kit and a board');
    }
  }
  assert.ok(!PERKS.PERKS.some(p => /pierc|earring/i.test(p.id + p.name + p.blurb)), 'no piercings anywhere');
  assert.ok(!AV.GEAR.some(g => /pierc|earring/i.test(g.id + g.name + g.blurb)), 'no piercings in gear');
  for (const e of CH.EMOTES) assert.ok(e.perk === '' || e.perk === 'costume' || PERKS.perkMap[e.perk], e.id + ' unlocked by a real perk');
  for (const c of CH.COSTUMES){
    assert.ok(AV.skinMap[c.id] && AV.skinMap[c.id].parody, c.id + ' is a parody skin');
    for (const m of PL.MOMENTS) assert.ok(PL.LINES[c.id][m] && PL.LINES[c.id][m].length, `${c.id} has a ${m} line`);
  }
});

test('avatar specs are cleaned, tiers come from wins, and starting looks are Novices', () => {
  const s = AV.sanitize({ body: 'f', hair: 'long', tone: 'deep', skin: 'paleo', gear: { head: 'crown', face: 'explorer', pet: 'raptor' }, tier: 9, junk: 1 }, ['gear-raptor'], 2);
  assert.equal(s.body, 'f'); assert.equal(s.hair, 'long');
  assert.equal(s.tone, 'deep', 'every skin tone is open');
  assert.equal(s.skin, '', 'a skin you do not own is dropped');
  assert.deepEqual(s.gear, { head: '', face: '', back: '', hand: '', pet: 'raptor' }, 'gear you own, in its own slot only');
  assert.equal(s.tier, 2, 'never above the earned tier'); assert.equal(s.junk, undefined);
  assert.deepEqual([0, 1, 4, 5, 14, 15, 99, 100, 249, 250, 5000].map(AV.tierFor), [0, 1, 1, 2, 2, 3, 4, 5, 5, 6, 6]);
  assert.equal(AV.TIERS[0].name, 'Novice'); assert.equal(AV.TIERS[1].wins, 1, 'one online win unlocks the next tier');
  assert.deepEqual(AV.BODIES.map(b => b.id), ['m', 'f', 'nb']);
  assert.equal(AV.specFor('anyone').tier, 0); assert.deepEqual(AV.specFor('anyone'), AV.specFor('anyone'));
  assert.equal(AV.sanitize({ costume: 'magnum' }, ['costume-magnum']).skin, 'magnum', 'old costumes carry over as skins');
  assert.deepEqual(CH.allowedEmotes([], ''), ['wave', 'gg', 'think', 'cheer'], 'everyone has the four basic emotes');
  assert.ok(CH.allowedEmotes(['emotes-dance'], 'magnum').includes('groove') && CH.allowedEmotes([], 'magnum').includes('catchphrase'));
});

test('buying perks and bundles: Coins, equips, bundle discounts for items you own', async () => {
  const t = await start(), c = await user(t, 'perkfan', 0);
  const cat = await t.client().get('/api/shop/catalog');
  assert.deepEqual(cat.json.perks.map(p => p.id), PERKS.PERKS.map(p => p.id));
  let r = await c.post('/api/shop/perks/buy', { perkId: 'emotes-hype' });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'insufficient_coins');
  grant(t, 'perkfan', 5000);
  r = await c.post('/api/shop/perks/buy', { perkId: 'emotes-hype' });
  assert.equal(r.status, 200); assert.equal(r.json.coins, 4750); assert.ok(r.json.user.emotes.includes('dance'));
  r = await c.post('/api/shop/perks/buy', { perkId: 'emotes-hype' });
  assert.equal(r.json.status, 'owned'); assert.equal(r.json.coins, 4750, 'buying twice costs nothing');
  r = await c.post('/api/shop/perks/buy', { perkId: 'intro-meteor' });
  assert.equal(r.json.user.equippedIntro, 'meteor', 'a new intro is equipped');
  assert.equal((await c.post('/api/shop/intro', { introId: 'curtain' })).status, 400, 'cannot equip an intro you do not own');
  assert.equal((await c.post('/api/shop/intro', { introId: '' })).json.introId, '');
  // boards: bought, equipped, switched back to the free one
  r = await c.post('/api/shop/perks/buy', { perkId: 'board-volcano' });
  assert.equal(r.json.user.equippedBoard, 'volcano');
  assert.equal((await c.post('/api/shop/board', { boardId: 'neon' })).status, 400, 'cannot equip a board you do not own');
  assert.equal((await c.post('/api/shop/board', { boardId: 'classic' })).json.boardId, '');
  // a bundle: owning one of its items lowers its price; it grants the kit, the board and the intro, and equips them
  await c.post('/api/shop/perks/buy', { perkId: 'intro-blizzard' });
  const before = (await c.get('/api/shop/perks')).json, quote = before.perks.find(p => p.id === 'bundle-arctic');
  assert.ok(quote.price < quote.fullPrice, 'the bundle costs less once you own a part of it');
  const coins = before.user.coins;
  r = await c.post('/api/shop/perks/buy', { perkId: 'bundle-arctic' });
  assert.equal(r.status, 200); assert.equal(r.json.coins, coins - quote.price);
  assert.ok(r.json.user.owned.includes('board-arctic') && r.json.user.kits.includes('arctic'));
  assert.equal(r.json.user.equippedBoard, 'arctic');
  const s = await c.get('/api/session');
  assert.equal(s.json.user.equipped_kit, 'arctic'); assert.equal(s.json.user.equipped_board, 'arctic');
  assert.equal((await c.post('/api/shop/perks/buy', { perkId: 'bundle-arctic' })).json.status, 'owned');
  assert.equal((await c.post('/api/shop/perks/buy', { perkId: 'nope' })).status, 400);
  await t.stop();
});

test('saving an avatar: skins and gear need their perk, tiers need their wins', async () => {
  const t = await start(), c = await user(t, 'avatarmaker', 3000);
  let r = await c.get('/api/me/buddy');
  assert.equal(r.json.saved, false); assert.equal(r.json.tier, 0); assert.equal(r.json.buddy.tier, 0, 'everyone starts as a Novice');
  r = await c.post('/api/me/buddy', { buddy: { body: 'f', hair: 'ponytail', eyes: 'sharp' } });
  assert.equal(r.status, 200); assert.equal(r.json.buddy.body, 'f');
  assert.equal((await c.post('/api/me/buddy', { buddy: { skin: 'danny' } })).json.needs, 'skin-danny');
  assert.equal((await c.post('/api/me/buddy', { buddy: { gear: { pet: 'raptor' } } })).json.needs, 'gear-raptor');
  assert.equal((await c.post('/api/me/buddy', { buddy: { tier: 1 } })).json.code, 'tier_locked', 'Club Player needs an online win');
  await c.post('/api/shop/perks/buy', { perkId: 'skin-danny' });
  await c.post('/api/shop/perks/buy', { perkId: 'gear-raptor' });
  r = await c.post('/api/me/buddy', { buddy: { skin: 'danny', gear: { pet: 'raptor' } } });
  assert.equal(r.status, 200); assert.equal(r.json.buddy.skin, 'danny'); assert.equal(r.json.buddy.gear.pet, 'raptor');
  // one online win unlocks Club Player
  const id = t.db.prepare('SELECT id FROM users WHERE username = ?').get('avatarmaker').id;
  const other = await user(t, 'sparring', 0), oid = t.db.prepare('SELECT id FROM users WHERE username = ?').get('sparring').id;
  t.db.prepare(`INSERT INTO games (id, mode, white_id, black_id, winner, reason, rules_version, params, seed, countdown, ticks, moves, move_count,
    white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at, rated) VALUES ('g1', 'turns', ?, ?, 'w', 'checkmate', 1, '{}', 1, 3, 10, NULL, 0, 1200, 1200, 1210, 1190, 1, 2, 1)`).run(id, oid);
  assert.equal((await c.get('/api/me/buddy')).json.tier, 1);
  assert.equal((await c.post('/api/me/buddy', { buddy: { tier: 1 } })).json.buddy.tier, 1);
  assert.equal((await other.get('/api/me/buddy')).json.tier, 0, 'a loss unlocks nothing');
  assert.equal((await c.post('/api/me/buddy', { buddy: 'x' })).status, 400);
  assert.equal((await t.client().post('/api/me/buddy', { buddy: {} })).status, 401);
  await t.stop();
});

test('live games: avatars are sent at the start, emotes reach both players', async () => {
  const t = await start();
  const a = await user(t, 'emoterA', 3000), b = await user(t, 'emoterB', 0);
  await a.post('/api/shop/perks/buy', { perkId: 'skin-magnum' });
  await a.post('/api/me/buddy', { buddy: { skin: 'magnum' } });
  const A = await t.ws(a.cookie), B = await t.ws(b.cookie);
  A.send(JSON.stringify({ t: 'queue', mode: 'turns' })); B.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  const [sa, sb] = await Promise.all([next(A, is('start')), next(B, is('start'))]);
  const sideA = sa.game.side, sideB = sb.game.side;
  assert.equal(sa.game.buddies[sideA].skin, 'magnum');
  assert.equal(sb.game.buddies[sideB].tier, 0, 'a new player is a Novice');
  A.send(JSON.stringify({ t: 'emote', id: 'wave' }));
  const [ea, eb] = await Promise.all([next(A, is('emote')), next(B, is('emote'))]);
  assert.deepEqual([ea.side, ea.id, eb.side, eb.id], [sideA, 'wave', sideA, 'wave']);
  A.send(JSON.stringify({ t: 'emote', id: 'cheer' }));
  assert.match((await next(A, is('rej'))).error, /slow down/);
  B.send(JSON.stringify({ t: 'emote', id: 'dance' }));
  assert.match((await next(B, is('rej'))).error, /emote/, 'an emote pack you do not own');
  B.send(JSON.stringify({ t: 'emote', id: 'wave' }));
  const [wb] = await Promise.all([next(A, is('emote')), next(B, is('emote'))]);
  assert.equal(wb.side, sideB, 'everyone has the basic emotes');
  await new Promise(r => setTimeout(r, 2100));
  A.send(JSON.stringify({ t: 'emote', id: 'catchphrase' }));
  const cp = await next(B, is('emote'));
  assert.equal(cp.id, 'catchphrase'); assert.ok(PL.LINES.magnum.catchphrase.includes(cp.say));
  A.close(); B.close();
  await t.stop();
});
