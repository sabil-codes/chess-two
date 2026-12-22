// Story mode and the battle pass (server/progress.js), and the factory content bundle (site/content-pack.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createApp } = require('../server/app.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false, storyMinMs: 0, live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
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
      let json = null; try { json = await res.json(); } catch (e) {}
      return { status: res.status, json };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) };
  };
  return { ...a, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
const win = async (c, id) => { const s = await c.post(`/api/story/${id}/start`); assert.equal(s.status, 200, JSON.stringify(s.json)); return c.post(`/api/story/${id}/win`, { ticket: s.json.ticket }); };

test('site/content-pack.js matches content/ (run node tools/content-pack.mjs after changing content/)', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'content-pack.mjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the factory content reaches the kits, intros, perks and story', () => {
  const K = require('../site/kits.js'), I = require('../site/intros.js'), PK = require('../site/perks.js'), S = require('../site/story.js');
  for (const id of ['cafe', 'candy', 'orchestra', 'pirates', 'space', 'weather']){
    const k = K.kitMap[id]; assert.ok(k && k.factory, id);
    const calls = []; const ctx = new Proxy({}, { get: (o, p) => p in o ? o[p] : (...a) => (calls.push(p), ctx), set: (o, p, v) => (o[p] = v, true) });
    for (const t of 'pnbrqk') for (const side of 'wb') K.drawKitPiece(ctx, { type: t, side }, 50, 50, 20, id);
    assert.ok(calls.length > 100, id + ' draws');
  }
  for (const id of ['squint-off', 'time-machine', 'chalkboard', 'spotlight-duel', 'ink-splash', 'domino-run']){
    assert.ok(I.map[id], 'intro ' + id); assert.ok(PK.perkMap['intro-' + id], 'perk intro-' + id);
  }
  assert.equal(S.ladder().length, 58); // 56 stops in the history of chess and the Boss round's two parody rivals
  const boss = S.ladder().filter(x => x.ch.always).map(x => x.o.id);
  assert.deepEqual(boss, ['checkcaru', 'magnum']);
  for (const id of boss){ const o = S.find(id).o; assert.equal(S.register(o), id, id + ' keeps his own voice'); assert.equal(S.look(o).skin, id); assert.ok(o.lines.start.length); }
  for (const x of S.ladder()){
    assert.ok(['easy', 'normal', 'hard', 'master'].includes(S.mode(x.o.rating)));
    assert.match(S.voice(x.o).langs[0], /^[a-z]{2}-[A-Z]{2}$/, x.o.id + ' has a voice');
    const look = S.look(x.o); assert.ok(look.dye || look.skin, x.o.id + ' has a look');
  }
});

// marks opponents as beaten before the test starts, the way an older save has them
const beatenBefore = (t, name, ids) => { const u = t.db.prepare('SELECT id FROM users WHERE username = ?').get(name).id;
  for (const id of ids) t.db.prepare('INSERT INTO story_wins (user_id, opponent_id, won_at, coins) VALUES (?, ?, ?, 0)').run(u, id, 1); };
const upTo = chId => { const S = require('../site/story.js'), out = []; for (const x of S.ladder()){ if (x.ch.id === chId) return out; if (!x.ch.always) out.push(x.o.id); } return out; };

test('story mode: the road opens in order, a win pays once, a chapter gives its kit and intro', async () => {
  const t = await start(), c = t.client();
  const g = await c.get('/api/story');
  assert.deepEqual(g.json.beaten, []); assert.deepEqual(g.json.open, ['checkcaru', 'magnum', 'mahout']); // the Boss round is open from the start
  assert.equal((await c.post('/api/story/mahout/start')).status, 401); // sign in first
  await c.post('/api/signup', { username: 'storyfan', password: 'longenough' });
  assert.equal((await c.post('/api/story/kavi/start')).json.code, 'locked');
  assert.equal((await c.post('/api/story/mahout/win', { ticket: 'made-up' })).json.code, 'no_ticket');
  const s = await c.post('/api/story/mahout/start');
  const w = await c.post('/api/story/mahout/win', { ticket: s.json.ticket });
  assert.equal(w.status, 200); assert.equal(w.json.first, true); assert.equal(w.json.coins, 60); assert.equal(w.json.xp, 100);
  assert.equal(w.json.balance, 60);
  assert.equal((await c.post('/api/story/mahout/win', { ticket: s.json.ticket })).json.code, 'no_ticket'); // a ticket works once
  const again = await win(c, 'mahout');
  assert.equal(again.json.first, false); assert.equal(again.json.balance, 60); // a rematch pays nothing more
  const done = await win(c, 'kavi'); assert.equal(done.json.chapterDone, true); assert.ok(done.json.open.includes('envoy'), 'the next chapter opens');
  beatenBefore(t, 'storyfan', upTo('romantic-cafe').filter(id => !['mahout', 'kavi'].includes(id)));
  for (const id of ['staunton', 'anderssen', 'blackburne', 'zukertort', 'morphy']) assert.equal((await win(c, id)).json.first, true);
  const boss = await win(c, 'steinitz');
  assert.equal(boss.json.chapterDone, true); assert.equal(boss.json.kit.id, 'cafe'); assert.equal(boss.json.intro.id, 'squint-off');
  assert.ok(boss.json.open.includes('lasker')); assert.ok(boss.json.open.includes('tarrasch'), 'the road forks here');
  const kits = await c.get('/api/shop/kits'); assert.ok(kits.json.user.owned.includes('cafe'));
  const perks = await c.get('/api/shop/perks'); assert.ok(perks.json.user.owned.includes('intro-squint-off'));
  await t.stop();
});

test('story mode: nobody who played before the road grew loses their place', () => {
  const S = require('../site/story.js'), ORDER = ['romantic-cafe', 'hypermodern-salon', 'cold-war-clock', 'swindlers-hall', 'grand-tour'];
  const ids = ORDER.flatMap(c => S.pack().story.chapters.find(x => x.id === c).opponents.map(o => o.id));
  assert.equal(ids.length, 30);
  for (let n = 1; n <= ids.length; n++){ // whatever point of the old ladder they had reached, the next one is still open
    const beaten = ids.slice(0, n), open = S.openOf(beaten);
    for (const id of beaten) assert.ok(open.includes(id), id + ' can be played again');
    if (n < ids.length) assert.ok(open.includes(ids[n]), `after ${ids[n - 1]}, ${ids[n]} is open`);
  }
  assert.ok(S.openOf(['staunton']).includes('mahout'), 'and the new beginning is open too');
});

test('story mode: every stop can be reached, one win at a time, and the last one is the Vault', () => {
  const S = require('../site/story.js'), beaten = [], total = S.ladder().filter(x => !x.ch.always).length;
  for (let i = 0; i < total; i++){ const n = S.nextOf(beaten, beaten[beaten.length - 1]); assert.ok(n, 'stuck after ' + beaten.length); assert.ok(!beaten.includes(n.o.id)); beaten.push(n.o.id); }
  assert.equal(new Set(beaten).size, total); assert.equal(S.nextOf(beaten), null);
  const road = S.pack().story.chapters.filter(c => !c.always && !c.side); assert.equal(road[road.length - 1].id, 'the-vault');
});

test('story matches use only settings the engine already has, and start from a legal, quiet position', () => {
  const S = require('../site/story.js'), E = require('../engine/engine.js'); let special = 0;
  for (const x of S.ladder()){
    const m = S.match(x.o); assert.ok(x.o.place, x.o.id + ' is on the map');
    for (const k of Object.keys(m.params)) assert.ok(k in E.DEFAULTS, k);
    if (!m.pieces) continue; special++;
    const g = E.createGame({ params: E.cleanParams(m.params), seed: 1 }); g.setup(); g.pieces.length = 0;
    for (const [t, side, px, py] of m.pieces) g.add(t, side, px, py);
    for (const s of 'wb') assert.equal(g.pieces.filter(p => p.type === 'k' && p.side === s).length, 1, x.o.id);
    assert.ok(!g.kingThreat('w') && !g.kingThreat('b'), x.o.id + ' starts with no check');
    assert.ok(m.note, x.o.id + ' says what is different');
  }
  assert.ok(special >= 20);
});

test('story mode: a game shorter than the minimum does not count', async () => {
  const t = await start({ storyMinMs: 60000 }), c = t.client();
  await c.post('/api/signup', { username: 'speedy', password: 'longenough' });
  const s = await c.post('/api/story/mahout/start');
  assert.equal((await c.post('/api/story/mahout/win', { ticket: s.json.ticket })).json.code, 'too_short');
  await t.stop();
});

test('battle pass: XP from story wins, claims, the premium track and rewards still being made', async x => {
  // on some days a daily quest counts story wins too and adds its own XP and Coins (tested in return-features.test.js): off here
  const Q = require('../server/quests.js'), quests = Q.trackSafe; Q.trackSafe = () => []; x.after(() => { Q.trackSafe = quests; });
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'passfan', password: 'longenough' });
  let bp = await c.get('/api/battlepass');
  assert.equal(bp.json.season.id, 's1'); assert.equal(bp.json.xp, 0); assert.equal(bp.json.tiers.length, 30);
  assert.equal((await c.post('/api/battlepass/claim', { tier: 1, track: 'free' })).status, 400); // not reached
  beatenBefore(t, 'passfan', upTo('romantic-cafe'));
  for (const id of ['staunton', 'anderssen', 'blackburne', 'zukertort', 'morphy', 'steinitz']) await win(c, id);
  bp = await c.get('/api/battlepass');
  // on some days one of the day's quests is about story wins, and pays XP of its own on top
  const quests = t.db.prepare('SELECT COALESCE(SUM(xp), 0) AS n FROM quest_done').get().n;
  assert.equal(bp.json.xp, 600 + quests); assert.equal(bp.json.tier, 6);
  const free = await c.post('/api/battlepass/claim', { tier: 1, track: 'free' });
  assert.equal(free.json.status, 'claimed'); assert.equal(free.json.coins, 669 + 50);
  assert.equal((await c.post('/api/battlepass/claim', { tier: 1, track: 'free' })).json.status, 'claimed already');
  assert.equal((await c.post('/api/battlepass/claim', { tier: 1, track: 'premium' })).status, 400); // premium not bought
  const prem = await c.post('/api/battlepass/premium');
  assert.equal(prem.json.status, 'purchased'); assert.equal(prem.json.coins, 219);
  assert.equal((await c.post('/api/battlepass/claim', { tier: 1, track: 'premium' })).json.status, 'claimed');
  assert.equal((await c.post('/api/battlepass/claim', { tier: 3, track: 'premium' })).json.status, 'claimed'); // the top hat, made for the pass
  const notMade = await c.post('/api/battlepass/claim', { tier: 5, track: 'premium' });
  assert.equal(notMade.json.code, 'not_made');
  const perks = await c.get('/api/shop/perks');
  assert.ok(perks.json.user.owned.includes('gear-monocle')); assert.ok(perks.json.user.owned.includes('gear-s1-victorian-top-hat'));
  assert.equal((await c.post('/api/shop/perks/buy', { perkId: 'gear-s1-golden-pawn' })).json.code, 'battle_pass'); // never sold
  const saved = await c.post('/api/me/buddy', { buddy: { gear: { head: 's1-victorian-top-hat' } } });
  assert.equal(saved.json.buddy.gear.head, 's1-victorian-top-hat');
  await t.stop();
});

test('in a game your player, seen from behind, faces the opponent, turned a little to the right', () => {
  const A3 = require('../site/avatar3d.js');
  // a model faces +z at yaw 0: yaw θ faces (sin θ, cos θ); the camera looks down -z, so +x is the right of the screen
  for (const [name, L] of [['battle column', A3.BATTLE], ['phone strip', A3.BATTLE_WIDE]]){
    const f = { x: Math.sin(L.near.yaw), z: Math.cos(L.near.yaw) }, d = { x: L.far.x - L.near.x, z: L.far.z - L.near.z };
    const cos = (f.x * d.x + f.z * d.z) / Math.hypot(d.x, d.z);
    assert.ok(f.z < -0.6, name + ': you stand with your back to the camera');
    assert.ok(f.x > 0, name + ': you turn to the right, not the left');
    assert.ok(cos > Math.cos(25 * Math.PI / 180), name + ': you face your opponent (within 25 degrees)');
    const g = { x: Math.sin(L.far.yaw), z: Math.cos(L.far.yaw) };
    assert.ok(g.x * -d.x + g.z * -d.z > 0, name + ': your opponent faces you');
  }
  assert.ok(Math.sin(A3.BACK_YAW) > 0 && Math.cos(A3.BACK_YAW) < -0.6, 'on its own, your player is seen from behind turned right');
});
