// The private game as a whole: every action with junk in every field, zoos saved by older versions (test/fixtures/zoo-old-saves.json,
// played with the rules of the first version and of site version 4.19), a story that never waits for something that cannot happen,
// and every file of the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'zoo'), H = Z.HOUR, T0 = Date.parse('2026-12-24T15:00:00Z');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
const copy = v => JSON.parse(JSON.stringify(v));

// the first number that is none, or thing that JSON cannot keep; null when all is well
function broken(o, at = ''){
  if (typeof o === 'number' && !Number.isFinite(o) || typeof o === 'function') return at;
  if (o && typeof o === 'object') for (const k of Object.keys(o)){ const b = broken(o[k], at + '.' + k); if (b) return b; }
  return null;
}
const TYPES = ['feed', 'play', 'bathe', 'medicine', 'cuddle', 'name', 'move', 'adopt', 'pair', 'rehome', 'buy', 'place', 'shift', 'stow', 'wall', 'floor', 'gift', 'seen', 'story', 'skip', 'mini-start', 'mini-end', 'mini-finish', 'visit', 'outbuy', 'outplace', 'outshift', 'outstow',
  'things-clothes', 'things-dress', 'things-extra', 'things-wear', 'things-stock', 'things-learn', 'things-cook', 'things-serve', 'things-exam', 'things-cure', 'nap', 'favor', 'desk-give', 'desk-open', 'desk-photo', 'monkey', 'doc', 'mind', 'hall-start', 'hall-end', 'hall-quick', 'trains-go', 'trains-done', 'wild-go', 'wild-done', 'wild-leave', 'days-answer', 'days-find', 'days-plant', 'days-pick', 'days-round', 'days-swap', 'days-show', 'days-fire', 'share-borrow', 'share-return', 'share-keep', 'share-leave', 'share-take', 'nothing'];
const FIELDS = ['id', 'food', 'name', 'where', 'rescue', 'a', 'b', 'item', 'x', 'y', 'uid', 'do', 'spot', 'reply', 'hours', 'game', 'round', 'at', 'kind', 'n', 'note', 'scene', 'slot', 'cure', 'dish', 'gift', 'place', 'frame', 'caption', 'pets', 'picks', 'cut', 'stir', 'pour', 'me', 'stickers', 'dark', 'stars', 'c', 'log', 'run', 'level', 'sys', 'moves', 'seed', 'on', 'right', 'u', 'i', 'text'];
const JUNK = [undefined, null, NaN, Infinity, -1, 0, 1, 2, 3, 1.5, 1e300, '', 'constructor', '__proto__', 'hasOwnProperty', 'bed', 'otter', 'milk', [], {}, [1], true, '\u0000', 'a'.repeat(3000), 'yard', 'house', 'hearts', 'decor', 'outdoor', 'food', 'checkup', 'search', 'pond', 'clue', 'ask', 'start', 'end', 'give', 'pay', 'talk', 'slowe', 'trip', 'go', 'now', 'scoops', 'surf', 'keep', 'leave', 'all', 'drill', 'mix', 'stemi', 'body', [['tri', 1], ['get', 'exam:heart'], ['x'], null]];
// `n` random actions, with junk in about a third of their fields, on a zoo that must stay sound
function storm(s, seed, n, t){
  const r = Z.rng(seed), any = l => l[Math.floor(r() * l.length)];
  for (let i = 0; i < n; i++){
    t += Math.floor(r() * r() * 3 * H); const a = { type: any(TYPES) };
    for (const f of FIELDS) if (r() < 0.35) a[f] = any(JUNK);
    if (s.animals.length && r() < 0.6) a.id = any(s.animals).id;
    const res = Z.act(s, a, t, { admin: r() < 0.1, desk: r() < 0.7 });
    assert.equal(typeof res.ok, 'boolean', a.type); if (!res.ok) assert.equal(typeof res.error, 'string', a.type);
    if (i % 20 === 0 || a.type === 'buy' || a.type === 'place') assert.equal(broken(s), null, JSON.stringify(a).slice(0, 300));
    assert.ok(Number.isInteger(s.hearts) && s.hearts >= 0, a.type + ' leaves hearts at ' + s.hearts);
  }
  return t;
}

test('every action, with junk in every field: never an exception, never a broken number', () => {
  for (let k = 0; k < 8; k++){ const s = Z.newState(T0, 'H'); if (k % 2){ s.story.done = Z.ARCS.map(a => a.id); s.story.arc = k + 4; s.hearts = 5000; } storm(s, 'storm' + k, 700, T0); }
});

test('words that every object knows are not things in the shop', () => {
  const s = Z.newState(T0, 'H');
  for (const item of ['constructor', 'hasOwnProperty', '__proto__', 'toString']) for (const type of ['buy', 'place', 'outbuy', 'outplace']) assert.equal(Z.act(s, { type, item, x: 3, y: 4, at: 'yard' }, T0 + 1000).ok, false, type + ' ' + item);
  assert.equal(s.hearts, 40);
  s.hearts = null; Z.tick(s, T0 + 2000); assert.equal(s.hearts, 0, 'a save that was hurt that way works again');
});

test('chapter one never waits for something already done, or for an animal that is gone', () => {
  const s = Z.newState(T0, 'H'), id = sp => s.animals.find(a => a.sp === sp).id; let t = T0;
  const act = a => { t += 60000; const r = Z.act(s, a, t); assert.ok(r.ok, a.type + ' ' + r.error); };
  act({ type: 'medicine', id: id('monkey') }); act({ type: 'bathe', id: id('duck') }); act({ type: 'cuddle', id: id('bear') }); // the needy ones first, as anybody would
  act({ type: 'feed', id: id('hippo'), food: 'milk' }); assert.equal(Z.storyView(s).step, 0);
  act({ type: 'name', id: id('otter'), name: 'Pip' }); assert.equal(Z.storyView(s).step, 5, 'all of that counted');
  const lost = Z.newState(T0, 'H'); lost.animals = lost.animals.filter(a => a.sp === 'bear'); assert.ok(Z.act(lost, { type: 'cuddle', id: lost.animals[0].id }, T0 + 1000).ok); assert.equal(Z.storyView(lost).step, 5);
});

test('zoos saved by the first version and by 4.19: nothing is lost, and everything goes on', () => {
  assert.ok(Object.keys(OLD).length >= 11); // only ever add to these
  for (const [name, { at, state }] of Object.entries(OLD)){
    const s = copy(state), day = Math.max(at, T0);
    assert.ok(Z.valid(s), name); Z.upgrade(s); const once = copy(s); Z.upgrade(s); assert.deepEqual(copy(s), once, name + ': twice is the same as once');
    for (const k of ['hearts', 'created', 'last', 'gift', 'streak', 'homes', 'memorial', 'stats', 'eggs']) assert.deepEqual(copy(s[k]), state[k], name + ' keeps ' + k);
    assert.deepEqual(s.animals.map(a => [a.id, a.name, a.stage, a.where, a.food, copy(a.genes)]), state.animals.map(a => [a.id, a.name, a.stage, a.where, a.food, a.genes]), name);
    assert.deepEqual(copy(s.decor.placed), state.decor.placed, name); assert.equal(s.story.arc, state.story.arc, name);
    if (state.outdoor) assert.deepEqual(copy(s.outdoor.placed), state.outdoor.placed, name + ' keeps the garden');
    Z.tick(s, at + H); assert.equal(broken(s), null, name);
    assert.ok(s.story.arc >= state.story.arc, name); assert.ok(Z.rescueBoard(s, at + H).length === 2); Z.visitView(s); Z.storyView(s);
    // an ordinary visit: every kind of care works on somebody
    const a = s.animals.find(x => x.alive); assert.ok(a, name); a.food = a.joy = a.clean = 30;
    for (const x of [{ type: 'feed', food: 'fruit' }, { type: 'play' }, { type: 'bathe' }, { type: 'cuddle' }, { type: 'move', where: 'house' }]) assert.ok(Z.act(s, Object.assign({ id: a.id }, x), at + 2 * H).ok, name + ' ' + x.type);
    storm(s, name, 500, day); assert.equal(broken(s), null, name);
  }
});

test('an old zoo opens through the server and is saved in the new shape', async () => {
  const clock = { t: T0 }, app = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(app.app);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    app.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = 1 WHERE id = ?').run('boss', id);
    for (const [name, { at, state }] of Object.entries(OLD)){
      clock.t = at + H; app.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state').run(id, JSON.stringify(state), at);
      const j = await (await fetch(base + '/api/zoo/state', { headers: { cookie } })).json();
      if (Z.untouched(state)){ assert.ok(j.state.first.on, name); assert.equal(j.state.animals.length, 0, name + ': nothing was done in it, so it begins with the first day'); continue; }
      assert.equal(j.state.animals.length, state.animals.length, name); assert.ok(j.state.hearts >= state.hearts, name); assert.ok(j.state.things && j.state.bonds, name);
    }
  } finally { server.close(); server.closeAllConnections(); }
});

test('every file: it parses, the page loads it, and the server sends it', () => {
  const page = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), server = fs.readFileSync(path.join(ROOT, 'server', 'zoo.js'), 'utf8');
  const files = fs.readdirSync(DIR).filter(f => /\.(js|css)$/.test(f)); assert.ok(files.length > 45);
  for (const f of files){
    if (f.endsWith('.js')) assert.doesNotThrow(() => new Function(fs.readFileSync(path.join(DIR, f), 'utf8')), f);
    if (f === 'home.js' || f === 'doc-all.js' || f === 'mind-all.js') continue; // the server's own
    if (/^doc-(cases-\w+|names|facts)\.js$/.test(f)){ assert.ok(!page.includes('/zoo/' + f), f + ' stays on the server: the page has doc-index.js and fetches one case at a time'); continue; }
    assert.equal(page.split('"/zoo/' + f + '"').length, 2, f + ' is on the page once'); assert.ok(server.includes("'" + f + "':"), f + ' is in FILES');
  }
  for (const m of page.matchAll(/"\/zoo\/([\w.-]+)"/g)) assert.ok(files.includes(m[1]), m[1] + ' exists');
});
