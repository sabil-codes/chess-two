// Avatar tiers and titles (server/tiers.js, site/avatars.js): earned by online wins, never lost, never sold, hard to
// farm; the promotion shown once; and everything a player can put on a saved avatar.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const AV = require('../site/avatars.js');
const PERKS = require('../site/perks.js');
const { winsOf, FARM_CAP } = require('../server/tiers.js');

async function start(){
  const a = createApp({ dbPath: ':memory:', community: false });
  const server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => { let cookie = ''; const call = async (method, url, body) => {
    const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
    const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    let json = null; try { json = JSON.parse(await res.text()); } catch (e) {} return { status: res.status, json }; };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) }; };
  let n = 0; const ids = {};
  const user = async name => { const c = client(); assert.equal((await c.post('/api/signup', { username: name, password: 'longenough' })).status, 201); ids[name] = a.db.prepare('SELECT id FROM users WHERE username = ?').get(name).id; return c; };
  const game = (w, b, winner, o = {}) => a.db.prepare(`INSERT INTO games (id, mode, white_id, black_id, winner, reason, rules_version, params, seed, countdown, ticks, moves, move_count,
    white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at, rated) VALUES (?, ?, ?, ?, ?, 'king', 1, '{}', 1, 3, 10, NULL, 5, ?, ?, 1200, 1200, ?, ?, ?)`)
    .run('g' + (++n), o.mode || 'turns', ids[w], ids[b], winner, o.we || 1200, o.be || 1200, o.at || n, o.at || n, o.rated === undefined ? 1 : o.rated);
  return { ...a, base, client, user, game, ids, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

test('the ladder: Novice, Club Player, Challenger, Master, then further titles, three divisions each, always climbing', () => {
  assert.deepEqual(AV.TIERS.map(t => t.name), ['Novice', 'Club Player', 'Challenger', 'Master', 'Grandmaster', 'Legend', 'Immortal']);
  assert.equal(AV.STEPS.length, 1 + 6 * 3);
  for (let i = 1; i < AV.STEPS.length; i++) assert.ok(AV.STEPS[i].wins > AV.STEPS[i - 1].wins, AV.STEPS[i].label);
  let last = -1; for (let w = 0; w < 1200; w++){ const k = AV.rankOf(w); assert.ok(k.step >= last); last = k.step; assert.equal(k.tier, AV.tierFor(w)); if (k.next) assert.ok(k.next.wins > w); }
  assert.equal(AV.rankOf(0).label, 'Novice'); assert.equal(AV.rankOf(1).label, 'Club Player III'); assert.equal(AV.rankOf(5000).next, null);
});

test('every tier has its own clothes, colours and stance', () => {
  for (const t of AV.TIERS){
    const sets = AV.COLORS[t.id]; assert.ok(sets.length === (t.id ? 3 : 2), t.name + ' has a set for each division');
    for (const s of sets) for (const k in s) if (k !== 'name') for (const c of [].concat(s[k])) assert.match(c, /^#[0-9a-f]{6}$/, `${t.name} ${s.name} ${k}`);
    assert.ok(AV.IDLES.some(i => i.tier === t.id), t.name + ' stands in its own way');
    const w = AV.wearOf({ tier: t.id }); assert.equal(w.top, t.id); assert.equal(w.legs, t.id); assert.equal(w.feet, t.id);
  }
  assert.deepEqual([AV.colorsOpen(2, 4), AV.colorsOpen(2, 5), AV.colorsOpen(2, 8), AV.colorsOpen(2, 12), AV.colorsOpen(2, 15)], [0, 1, 2, 3, 3]);
});

test('a look is cleaned: pieces, colours and stances stop at the tier earned', () => {
  const s = AV.sanitize({ tier: 6, color: 2, idle: 'float', mix: { top: 6, legs: 1, hat: 3, back: -1, socks: 2 }, hair: 'mohawk', hairColor: '#7d4fd6', iris: 'violet', beard: 'full', build: 'mighty', face: { jaw: 9, nose: -1, tail: 2, chin: 'x' }, title: 'nope', rank: 99 }, [], 2, 6);
  assert.equal(s.tier, 2); assert.equal(s.color, 0, 'the second set comes with Challenger II'); assert.equal(s.idle, '');
  assert.deepEqual(s.mix, { legs: 1, back: -1 }); assert.deepEqual(s.face, { nose: -1, jaw: 2 });
  assert.equal(s.hair, 'mohawk'); assert.equal(s.build, 'mighty'); assert.equal(s.title, ''); assert.equal(s.rank, 0);
  assert.deepEqual(AV.sanitize(s, [], 2, 6), s, 'cleaning twice changes nothing');
  for (const f of AV.FACES) assert.deepEqual(AV.sanitize({ face: f.face }).face, f.face, f.name);
  assert.ok(!PERKS.PERKS.some(p => /tier|title|rank/i.test(p.kind)), 'the Shop sells no tier and no title');
});

test('wins move you up, losses never down; trading wins with a friend stops counting', async () => {
  const t = await start(), c = await t.user('climber'); await t.user('buddy1'); await t.user('buddy2');
  assert.equal((await c.get('/api/me/rank')).json.label, 'Novice');
  const now = Date.now() + 1000;
  for (let i = 0; i < 10; i++) t.game('climber', 'buddy1', 'w', { at: now + i });
  assert.equal(winsOf(t.db, { id: t.ids.climber }), FARM_CAP, 'only so many a day against one player');
  t.game('buddy2', 'climber', 'b', { at: now + 20 }); assert.equal(winsOf(t.db, { id: t.ids.climber }), FARM_CAP + 1);
  t.game('climber', 'buddy1', 'w', { at: now + 24 * 3600e3 }); assert.equal(winsOf(t.db, { id: t.ids.climber }), FARM_CAP + 2, 'a new day counts again');
  for (let i = 0; i < 20; i++) t.game('climber', 'buddy2', 'b', { at: now + 50 + i });
  const r = (await c.get('/api/me/rank')).json; assert.equal(r.label, 'Challenger III'); assert.equal(r.next.label, 'Challenger II');
  // wins from before the rule all count, so nobody loses a tier they had
  for (let i = 0; i < 12; i++) t.game('climber', 'buddy1', 'w', { at: 1000 + i });
  assert.equal(winsOf(t.db, { id: t.ids.climber }), FARM_CAP + 14);
  await t.stop();
});

test('a promotion waits until it has been shown, and new clothes go on by themselves', async () => {
  const t = await start(), c = await t.user('riser'); await t.user('foe');
  assert.equal((await c.get('/api/me/rank')).json.promo, null);
  for (let i = 0; i < 5; i++) t.game('riser', 'foe', 'w');
  let r = (await c.get('/api/me/rank')).json; assert.deepEqual(r.promo, { from: 0, to: 4 });
  assert.equal((await c.get('/api/me/buddy')).json.buddy.tier, 2, 'never saved a look: wears the newest outfit');
  assert.equal((await c.post('/api/me/rank/seen')).json.seen, 4);
  assert.equal((await c.get('/api/me/rank')).json.promo, null, 'shown once');
  // a saved look keeps the outfit that was picked, unless it follows the tier
  r = await c.post('/api/me/buddy', { buddy: { tier: 1, hair: 'long', tone: 'brown' } });
  assert.equal(r.json.buddy.tier, 1); assert.equal(r.json.buddy.hair, 'long'); assert.equal(r.json.buddy.rank, 4);
  for (let i = 0; i < 10; i++) t.game('riser', 'foe', 'w');
  assert.equal((await c.get('/api/me/buddy')).json.buddy.tier, 1);
  await c.post('/api/me/buddy', { buddy: { tier: 3, follow: true } });
  for (let i = 0; i < 25; i++) t.game('riser', 'foe', 'w');
  assert.equal((await c.get('/api/me/buddy')).json.buddy.tier, 4);
  assert.equal((await t.client().get('/api/me/rank')).status, 401);
  await t.stop();
});

test('looks saved before this version keep the tier, skin and gear they had, and the face people know', async () => {
  const t = await start(), c = await t.user('oldtimer'); await t.user('foe2');
  for (let i = 0; i < 16; i++) t.game('oldtimer', 'foe2', 'w');
  t.db.prepare('INSERT INTO owned_perks (user_id, perk_id, purchased_at) VALUES (?, ?, 1), (?, ?, 1)').run(t.ids.oldtimer, 'gear-crown', t.ids.oldtimer, 'skin-astro');
  t.db.prepare('UPDATE users SET buddy = ? WHERE id = ?').run(JSON.stringify({ body: 'f', tone: 'porcelain', hair: 'spiky', hairColor: '#3f6fd6', eyes: 'round', tier: 3, skin: 'astro', gear: { head: 'crown', face: '', back: '', hand: '', pet: '' } }), t.ids.oldtimer);
  const b = (await c.get('/api/me/buddy')).json.buddy;
  assert.equal(b.body, 'f'); assert.equal(b.tier, 3); assert.equal(b.skin, 'astro'); assert.equal(b.gear.head, 'crown');
  assert.equal(b.hair, 'natural', 'the old hair setting never showed, so the hair they have been seeing stays');
  await t.stop();
});

test('titles are won by feats and only then worn', async () => {
  const t = await start(), c = await t.user('titled'); await t.user('giant');
  assert.equal((await c.get('/api/titles')).json.titles.length, AV.TITLES.length);
  let r = await c.post('/api/me/buddy', { buddy: { title: 'giant-slayer' } });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'title_locked');
  t.game('titled', 'giant', 'w', { we: 1200, be: 1390 });
  assert.equal((await c.get('/api/me/rank')).json.titles['giant-slayer'].won, false, '190 above is not enough');
  t.game('titled', 'giant', 'w', { we: 1200, be: 1400, rated: 0 });
  assert.equal((await c.get('/api/me/rank')).json.titles['giant-slayer'].won, false, 'unrated games do not count');
  t.game('giant', 'titled', 'b', { we: 1400, be: 1200 });
  const ti = (await c.get('/api/me/rank')).json.titles; assert.equal(ti['giant-slayer'].won, true); assert.equal(ti['first-blood'].won, true); assert.deepEqual([ti['hot-streak'].n, ti['hot-streak'].need], [3, 5]);
  r = await c.post('/api/me/buddy', { buddy: { title: 'giant-slayer' } }); assert.equal(r.json.buddy.title, 'giant-slayer');
  await t.stop();
});

test('a profile shows what a player wears, and says nothing about people who are not there', async () => {
  const t = await start(), c = await t.user('shown'); await t.user('foe'); await t.user('foe2');
  for (let i = 0; i < 3; i++) t.game('shown', 'foe', 'w'); for (let i = 0; i < 3; i++) t.game('shown', 'foe2', 'w');
  assert.equal((await c.post('/api/me/buddy', { buddy: { body: 'f', tier: 2, title: 'first-blood', follow: true } })).status, 200);
  const r = await t.client().get('/api/users/shown/look');
  assert.equal(r.status, 200); assert.equal(r.json.label, 'Challenger III'); assert.equal(r.json.look.body, 'f'); assert.equal(r.json.look.tier, 2);
  assert.equal(r.json.title, AV.titleMap['first-blood'].name); assert.equal(AV.STEPS[r.json.look.rank].label, 'Challenger III');
  assert.equal((await t.client().get('/api/users/nobody/look')).status, 404);
  await t.stop();
});

test('the pages, the promotion screen, the looks and the hair files are all served', async () => {
  const t = await start(), get = u => fetch(t.base + u);
  const page = await (await get('/character')).text();
  for (const f of ['/avatars.js', '/avatar3d.js', '/rankup.js']) assert.ok(page.includes(`src="${f}?v=`), f + ' has a version on the creator page');
  for (const id of ['stage', 'save', 'undo', 'redo', 'panel', 'climb']) assert.ok(page.includes(`id="${id}"`), id);
  for (const f of ['/avatar-looks.js', '/rankup.js']) assert.equal((await get(f)).status, 200, f);
  for (const h of ['messy', 'short', 'crop', 'swept', 'spiky', 'curly', 'ponytail']) for (const e of ['.bin', '.webp']) assert.equal((await get('/avatars3d/hair/' + h + e)).status, 200, h + e);
  // a still picture for every tier, for browsers without 3D and for the lists
  for (const b of ['m', 'f', 'nb']) for (const n of ['chud_', 'normie_', 't2_', 't3_', 't4_', 't5_', 't6_']) for (const v of ['front', 'back']) assert.equal((await get(`/avatars3d/pics/${n}${b}-${v}.webp`)).status, 200, n + b + v);
  const game = await (await get('/chess-two/')).text(); assert.ok(game.includes("ASSET('rankup.js')")); assert.ok(game.includes('id="rank-w"'));
  await t.stop();
});

test('the clothes cover every part of every tier', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../site/avatar-looks.js'), 'utf8');
  for (const i of AV.IDLES) assert.ok(new RegExp('\\b' + i.id + '\\b').test(src), 'stance ' + i.id);
  for (let t = 0; t < AV.TIERS.length; t++) assert.ok(AV.idleOf(t), 'tier ' + t + ' has a stance');
});
