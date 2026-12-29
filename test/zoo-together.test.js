// The private side game's postbox, visits and photos (server/zoo.js, zoo/sim.js): a parcel is taken from one zoo and
// arrives in the other exactly once, looking round changes nothing, photos hold only what is true, and nobody learns of anybody else.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const H = Z.HOUR, T0 = Date.parse('2027-03-01T15:00:00Z'), ROOT = path.join(__dirname, '..');
const open = new Set();
test.after(() => { for (const s of open){ s.close(); s.closeAllConnections(); } });

async function start(dbPath = ':memory:', clock = { t: T0 }){
  const a = createApp({ dbPath, community: false, now: () => clock.t });
  const server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const at = (cookie, root = base) => {
    const call = async (m, u, b) => { const x = await fetch(root + u, { method: m, redirect: 'manual', headers: Object.assign({ 'content-type': 'application/json', accept: 'application/json' }, cookie ? { cookie, origin: root } : {}), body: b === undefined ? undefined : JSON.stringify(b) }); const text = await x.text(); let j = {}; try { j = JSON.parse(text); } catch (e) {} return Object.assign({ status: x.status, text, type: x.headers.get('content-type') }, { j }); };
    return { cookie, get: u => call('GET', u), post: (u, b = {}) => call('POST', u, b) };
  };
  const player = async (name, opts = {}) => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    a.db.prepare('UPDATE users SET username = ?, is_guest = ?, is_admin = ? WHERE id = ?').run(name, opts.guest ? 1 : 0, opts.admin ? 1 : 0, id);
    return Object.assign({ id, name }, at(cookie));
  };
  const saved = p => JSON.parse(a.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(p.id).state);
  const raw = p => a.db.prepare('SELECT state, updated_at FROM zoo_saves WHERE user_id = ?').get(p.id);
  const edit = (p, f) => { const s = saved(p); f(s); a.db.prepare('UPDATE zoo_saves SET state = ? WHERE user_id = ?').run(JSON.stringify(s), p.id); };
  return { ...a, clock, base, at, player, saved, raw, edit };
}
// the admin and two accounts they let in, each with a zoo
async function three(t){
  const boss = await t.player('boss', { admin: true }), sun = await t.player('Sunflower'), rain = await t.player('Raincloud');
  await boss.post('/api/zoo/access', { username: 'Sunflower', name: 'Sunny' }); await boss.post('/api/zoo/access', { username: 'Raincloud', name: 'Rainy' });
  for (const p of [boss, sun, rain]) assert.equal((await p.get('/api/zoo/state')).status, 200);
  for (const p of [boss, sun, rain]) await p.post('/api/zoo/act', { type: 'first', do: 'done' }); // shown round already: all five are out
  return { boss, sun, rain };
}
const hearts = (n, note) => ({ kind: 'hearts', n, note });

test('every new address answers like one that does not exist, for everyone it was not made for', async () => {
  const t = await start(), { boss } = await three(t);
  await boss.post('/api/zoo/gate', { open: true });
  const plain = await t.player('someone'), guest = await t.player('Guest9', { guest: true });
  const list = [['GET', '/api/zoo/post'], ['POST', '/api/zoo/post/send', { to: boss.id, kind: 'hearts', n: 1 }], ['POST', '/api/zoo/post/open', { id: 'x' }], ['POST', '/api/zoo/gate', { open: true }],
    ['GET', '/api/zoo/visit/' + boss.id], ['GET', '/api/zoo/visit/%zz'], ['GET', '/api/zoo/photos'], ['POST', '/api/zoo/photos', { place: 'yard' }], ['POST', '/api/zoo/photos/remove', { id: 'x' }],
    ['GET', '/zoo/gifts.js'], ['GET', '/zoo/visit.js'], ['GET', '/zoo/photo.js'], ['GET', '/zoo/together.css'], ['GET', '/zoo/%zz'], ['GET', '/zoo/art/%zz']];
  for (const who of [t.at(''), plain, guest]) for (const [m, u, b] of list){
    const other = u.replace(/^\/api\/zoo/, '/api/nothing').replace(/^\/zoo/, '/nothing');
    const x = m === 'GET' ? await who.get(u) : await who.post(u, b), y = m === 'GET' ? await who.get(other) : await who.post(other, b);
    assert.equal(x.status, y.status, `${m} ${u}`); assert.equal(x.text.replaceAll('/zoo/', '/nothing/'), y.text, `${m} ${u}`); assert.equal(x.type, y.type);
  }
  // asking which methods an address takes, or naming one it does not take, gives nothing away either
  const ask = async (method, u) => { const x = await fetch(t.base + u, { method, headers: { cookie: plain.cookie, origin: t.base } }); return [x.status, x.headers.get('allow'), (await x.text()).replaceAll('/zoo', '/nothing')]; };
  for (const m of ['OPTIONS', 'HEAD', 'PUT', 'DELETE']) for (const u of ['/zoo', '/zoo/game.js', '/zoo/art/otter-0.webp', '/api/zoo/state', '/api/zoo/act', '/api/zoo/access', '/api/zoo/post', '/api/zoo/visit/1', '/api/zoo/photos'])
    assert.deepEqual(await ask(m, u), await ask(m, u.replace('/api/zoo', '/api/nothing').replace(/^\/zoo/, '/nothing')), m + ' ' + u);
});

test('a parcel is taken from the giver, waits, and arrives once', async () => {
  const t = await start(), { boss, sun, rain } = await three(t);
  t.edit(boss, s => { s.hearts = 90; s.decor.owned.fern = 2; s.decor.placed.push({ uid: 900, item: 'fern', x: 2, y: 4 }); });
  const r = await boss.post('/api/zoo/post/send', { to: sun.id, kind: 'decor', item: 'fern', note: 'For your <b>window</b>\n& you \u202E \u{1F331}' });
  assert.equal(r.status, 200, r.text); assert.equal(t.saved(boss).decor.owned.fern, 1);
  assert.equal((await boss.post('/api/zoo/post/send', { to: rain.id, kind: 'decor', item: 'fern' })).status, 400, 'the other fern is standing in the room');
  assert.equal(t.saved(boss).decor.owned.fern, 1);
  const st = await sun.get('/api/zoo/state'); assert.equal(st.j.post, 1, 'the box lights up'); assert.equal((await rain.get('/api/zoo/state')).j.post, 0);
  const box = (await sun.get('/api/zoo/post')).j;
  assert.deepEqual(box.inbox.map(g => [g.from, Object.keys(g).sort().join()]), [['boss', 'at,from,id']], 'closed: only who it is from');
  const id = box.inbox[0].id;
  for (const p of [boss, rain]) assert.equal((await p.post('/api/zoo/post/open', { id })).status, 404, 'only the one it was sent to');
  const o = await sun.post('/api/zoo/post/open', { id });
  assert.equal(o.status, 200); assert.equal(o.j.parcel.note, 'For your <b>window</b> & you \u{1F331}', 'kept as text, without the trick characters');
  assert.equal(o.j.state.decor.owned.fern, 1); assert.equal(o.j.post, 0);
  assert.equal((await sun.post('/api/zoo/post/open', { id })).status, 404, 'once'); assert.equal(t.saved(sun).decor.owned.fern, 1);
  assert.equal((await sun.get('/api/zoo/post')).j.opened[0].note, o.j.parcel.note, 'the note is kept');
  // hearts one way, a basket the other
  const mine = t.saved(sun).hearts; assert.equal((await sun.post('/api/zoo/post/send', { to: boss.id, ...hearts(10) })).status, 200); assert.equal(t.saved(sun).hearts, mine - 10);
  const had = t.saved(boss).hearts, g = (await boss.get('/api/zoo/post')).j.inbox[0]; assert.equal((await boss.post('/api/zoo/post/open', { id: g.id })).status, 200); assert.equal(t.saved(boss).hearts, had + 10);
  const f = await boss.post('/api/zoo/post/send', { to: rain.id, kind: 'food', item: 'berries' }); assert.equal(f.status, 200);
  const before = t.saved(rain).animals, op = await rain.post('/api/zoo/post/open', { id: (await rain.get('/api/zoo/post')).j.inbox[0].id });
  assert.equal(op.j.parcel.fed, 5); assert.ok(op.j.state.animals.every((a, i) => a.food > before[i].food));
});

test('one parcel a day each way, by the site\u2019s day', async () => {
  const t = await start(), { boss, sun, rain } = await three(t);
  const send = (from, to) => from.post('/api/zoo/post/send', { to: to.id, ...hearts(1) });
  assert.equal((await send(boss, sun)).status, 200); assert.equal((await send(boss, sun)).status, 400);
  assert.equal((await send(boss, rain)).status, 200, 'each person has their own'); assert.equal((await send(sun, boss)).status, 200); assert.equal((await send(sun, boss)).status, 400);
  assert.deepEqual((await sun.get('/api/zoo/post')).j.people[0].sent, { kind: 'hearts', item: '', n: 1 });
  t.clock.t = (Z.dayOf(T0) + 1) * Z.DAY + 5 * H - 1000; assert.equal((await send(boss, sun)).status, 400, 'a second before the day turns');
  t.clock.t += 1000; assert.equal((await send(boss, sun)).status, 200);
  assert.equal((await sun.get('/api/zoo/state')).j.post, 2, 'unopened ones wait');
});

test('two requests at the same moment: one parcel leaves, one is paid for, one arrives, with two servers on one database', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-')), file = path.join(dir, 'x.db'), clock = { t: T0 };
  try {
    const t = await start(file, clock), { boss, sun } = await three(t), t2 = await start(file, clock);
    t.edit(boss, s => { s.hearts = 200; s.decor.owned.lamp = 1; });
    const both = p => [p, t.at(p.cookie, t2.base)];
    for (let round = 0; round < 6; round++){
      const paid = t.saved(boss).hearts;
      const s = await Promise.all([0, 1, 2, 3, 4, 5].map(i => both(boss)[i % 2].post('/api/zoo/post/send', { to: sun.id, ...hearts(7) })));
      assert.equal(s.filter(x => x.status === 200).length, 1, s.map(x => x.text.slice(0, 80)).join('\n')); assert.equal(t.saved(boss).hearts, paid - 7);
      const id = (await sun.get('/api/zoo/post')).j.inbox[0].id, had = t.saved(sun).hearts;
      const o = await Promise.all([0, 1, 2, 3, 4, 5].map(i => both(sun)[i % 2].post('/api/zoo/post/open', { id })));
      assert.equal(o.filter(x => x.status === 200).length, 1); assert.equal(t.saved(sun).hearts, had + 7);
      clock.t += Z.DAY / 2; await Promise.all([boss, sun].map(p => p.get('/api/zoo/state'))); clock.t += Z.DAY / 2;
    }
    // the same lamp cannot be given and put in the room at once
    const [g, pl] = await Promise.all([boss.post('/api/zoo/post/send', { to: sun.id, kind: 'decor', item: 'lamp' }), both(boss)[1].post('/api/zoo/act', { type: 'place', item: 'lamp', x: 5, y: 5 })]);
    assert.equal([g, pl].filter(x => x.status === 200).length, 1);
    const s = t.saved(boss); assert.ok(s.decor.placed.filter(p => p.item === 'lamp').length <= (s.decor.owned.lamp || 0));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('what cannot be sent: too much, too little, not theirs, not a number, too long, and nothing is lost by trying', async () => {
  const t = await start(), { boss, sun } = await three(t);
  t.edit(boss, s => { s.hearts = 30; });
  const was = t.saved(boss);
  const bad = [hearts(31), hearts(0), hearts(-5), hearts(1.5), hearts('5'), hearts(51), hearts(null), { kind: 'decor', item: 'sofa' }, { kind: 'decor', item: 'bed' }, { kind: 'decor', item: '__proto__' }, { kind: 'decor', item: 'constructor' }, { kind: 'decor' }, { kind: 'decor', item: ['fern'] },
    { kind: 'food', item: 'poison' }, { kind: 'food', item: { a: 1 } }, { kind: 'animal', item: 'otter' }, {}, hearts(1, 'x'.repeat(141)), hearts(1, 'x'.repeat(5000)), hearts(1, 7), hearts(1, { a: 1 }), hearts(1, ['x'])];
  for (const b of bad){ const r = await boss.post('/api/zoo/post/send', { to: sun.id, ...b }); assert.equal(r.status, 400, JSON.stringify(b).slice(0, 80)); assert.ok(r.j.error); }
  for (const to of [undefined, null, 'x', String(sun.id), 1.5, 999999, boss.id, { a: 1 }]) assert.equal((await boss.post('/api/zoo/post/send', { to, ...hearts(1) })).status, 404);
  for (const b of [[1], 'x', null]) assert.equal((await boss.post('/api/zoo/post/send', b)).status, 400);
  assert.equal(t.saved(boss).hearts, was.hearts); assert.deepEqual(t.saved(boss).decor, was.decor);
  assert.equal(t.db.prepare('SELECT COUNT(*) n FROM zoo_gifts').get().n, 0);
  // the page cannot reach the inside of it through the ordinary door
  for (const type of ['desk-give', 'desk-open', 'desk-photo', 'desk-x']){ const r = await boss.post('/api/zoo/act', { type, kind: 'hearts', n: 5, desk: true, gift: { kind: 'hearts', n: 5000 } }); assert.equal(r.status, 400); }
  assert.equal(t.saved(boss).hearts, was.hearts);
  assert.equal((await boss.post('/api/zoo/post/send', { to: sun.id, ...hearts(1, '\u{1F331}'.repeat(140)) })).status, 200, '140 of anything, counted as people count');
});

test('a basket waits when there is nobody to eat it; an unknown thing waits too', () => {
  const s = Z.newState(T0, 'x'), openIt = gift => Z.act(s, { type: 'desk-open', gift }, T0, { desk: true });
  for (const a of s.animals) a.stage = 1;
  assert.equal(openIt({ kind: 'food', item: 'milk', n: 1 }).ok, false); assert.equal(openIt({ kind: 'food', item: 'fish', n: 1 }).fed, 5);
  s.animals = []; assert.equal(openIt({ kind: 'food', item: 'fish', n: 1 }).ok, false); assert.equal(openIt({ kind: 'decor', item: 'from-the-future', n: 1 }).ok, false);
  assert.equal(Z.cleanText('a\u0301\u0301\u0301\u0301\u0301\u0301b', 20).normalize('NFD').length <= 6, true, 'no towers of accents');
});

test('somebody who was let in learns nothing about anybody else who was', async () => {
  const t = await start(), { boss, sun, rain } = await three(t);
  await rain.post('/api/zoo/gate', { open: true }); await rain.post('/api/zoo/post/send', { to: boss.id, ...hearts(3, 'secret') }); await boss.post('/api/zoo/post/send', { to: rain.id, ...hearts(3, 'secret') });
  const seen = [];
  for (const u of ['/api/zoo/post', '/api/zoo/state', '/api/zoo/photos']) seen.push((await sun.get(u)).text);
  for (const x of seen) assert.doesNotMatch(x, /\brain|secret/i);
  const box = (await sun.get('/api/zoo/post')).j; assert.deepEqual(box.people.map(p => p.name), ['boss']); assert.equal(box.inbox.length, 0);
  // the same words for somebody who plays and for nobody at all
  const nobody = await sun.get('/api/zoo/visit/999999'), there = await sun.get('/api/zoo/visit/' + rain.id);
  assert.equal(there.status, nobody.status); assert.equal(there.text, nobody.text); assert.equal(there.status, 404);
  const strip = r => { const { state, board, now, ...rest } = r.j; return [r.status, rest]; };
  assert.deepEqual(strip(await sun.post('/api/zoo/post/send', { to: rain.id, ...hearts(1) })), strip(await sun.post('/api/zoo/post/send', { to: 999999, ...hearts(1) })));
  assert.deepEqual((await boss.get('/api/zoo/post')).j.people.map(p => p.name), ['Sunflower', 'Raincloud'], 'the admin sees both, by username');
  // an admin who never opened it is not mentioned, and one whose access is gone is out at once
  const quiet = await t.player('second-admin', { admin: true }); assert.deepEqual((await sun.get('/api/zoo/post')).j.people.map(p => p.id), [boss.id]);
  assert.equal((await sun.get('/api/zoo/visit/' + quiet.id)).text, nobody.text);
  await boss.post('/api/zoo/access/remove', { user_id: rain.id });
  assert.equal((await boss.get('/api/zoo/visit/' + rain.id)).status, 404); assert.equal((await boss.post('/api/zoo/post/send', { to: rain.id, ...hearts(1) })).status, 404); assert.equal((await rain.get('/api/zoo/post')).status, 404);
});

test('visits: closed until opened, closed again at once, and looking changes nothing', async () => {
  const t = await start(), { boss, sun } = await three(t), door = '/api/zoo/visit/' + sun.id;
  assert.equal((await boss.get(door)).status, 403, 'off to begin with');
  for (const b of [{}, { open: 1 }, { open: 'true' }, [true]]) assert.equal((await sun.post('/api/zoo/gate', b)).status, 400);
  assert.equal((await sun.post('/api/zoo/gate', { open: true })).status, 200);
  assert.equal((await sun.get('/api/zoo/visit/' + boss.id)).status, 403, 'one gate does not open the other');
  t.edit(sun, s => { s.hearts = 77; s.animals[0].name = 'Pip'; s.memorial.push({ name: 'Old Tom', kind: 'Owl', genes: {}, at: 1 }); s.animals[0].secret = 'x'; s.diary = 'dear diary'; });
  const before = t.raw(sun); t.clock.t += 3 * Z.DAY;
  let v; for (let i = 0; i < 3; i++) v = await boss.get(door);
  assert.equal(v.status, 200); assert.deepEqual(t.raw(sun), before, 'not saved, not moved on');
  assert.equal(v.j.keeper, 'Sunflower'); assert.equal(v.j.state.animals.length, 5, 'as she left it, even three days later'); assert.equal(v.j.state.animals[0].name, 'Pip');
  assert.equal(v.j.state.hearts, 0); assert.doesNotMatch(v.text, /Old Tom|diary|secret/); assert.deepEqual(Object.keys(v.j).sort(), ['keeper', 'state']);
  assert.ok(Z.valid(v.j.state));
  await sun.post('/api/zoo/gate', { open: false }); assert.equal((await boss.get(door)).status, 403, 'off again at once');
  // an animal wandering through the visitor's own actions stays the visitor's
  await sun.post('/api/zoo/gate', { open: true }); t.db.prepare('DELETE FROM zoo_saves WHERE user_id = ?').run(sun.id);
  assert.equal((await boss.get(door)).status, 403); assert.equal(t.raw(sun), undefined, 'a visit never makes a zoo');
});

test('every field of a saved zoo has been thought about: shown to a visitor, kept in a photo, or private', () => {
  const s = Z.newState(T0, 'x'); Z.tick(s, T0 + H);
  for (const k of Object.keys(s)) assert.ok(Object.hasOwn(Z.SAVE_FIELDS, k), `state.${k}: add it to SAVE_FIELDS in zoo/sim.js`);
  for (const k of Object.keys(s.animals[0])) assert.ok(Object.hasOwn(Z.PET_FIELDS, k), `animal.${k}: add it to PET_FIELDS in zoo/sim.js`);
});

const shot = (s, more) => Object.assign({ place: 'yard', x: 100, y: 60, frame: 'white', caption: 'Hello', pets: s.animals.slice(0, 3).map((a, i) => ({ id: a.id, x: 150 + i * 20, y: 120, f: i ? 1 : -1 })), me: { x: 180, y: 130, dir: 'down' }, stickers: [{ k: 'heart', x: 20, y: 20, s: 2 }] }, more);

test('photos: the server copies who is in it, keeps it small and apart from the save, and it never changes', async () => {
  const t = await start(), { boss, sun } = await three(t);
  t.edit(boss, s => { s.animals[1].name = 'Pip'; });
  const s = t.saved(boss), r = await boss.post('/api/zoo/photos', shot(s, { caption: '<i>us</i>', pets: shot(s).pets.map(p => ({ ...p, name: 'Fake', genes: { sp: 'dragon' }, stage: 2 })), extra: 'x'.repeat(3000) }));
  assert.equal(r.status, 200, r.text); assert.doesNotMatch(JSON.stringify(t.saved(boss)), /<i>us/, 'not in the save');
  await boss.post('/api/zoo/act', { type: 'name', id: s.animals[1].id, name: 'Later' });
  const list = (await boss.get('/api/zoo/photos')).j; assert.equal(list.photos.length, 1);
  const p = list.photos[0].photo; assert.equal(p.pets[1].name, 'Pip'); assert.deepEqual(p.pets[1].genes, s.animals[1].genes); assert.equal(p.caption, '<i>us</i>'); assert.equal(p.extra, undefined);
  assert.ok(JSON.stringify(p).length < 3000); assert.equal(Z.photoState(p, T0).animals.length, 3); assert.ok(Z.photoState(p, T0).animals.every(a => Z.mood(a) === 'ok'));
  assert.equal((await sun.get('/api/zoo/photos')).j.photos.length, 0, 'nobody else has it'); assert.equal((await sun.post('/api/zoo/photos/remove', { id: list.photos[0].id })).status, 404);
  assert.equal((await boss.post('/api/zoo/photos/remove', { id: list.photos[0].id })).status, 200); assert.equal((await boss.get('/api/zoo/photos')).j.photos.length, 0);
  // the house keeps its room; somebody who has just left is left out
  t.edit(boss, x => { x.decor.owned.rug = 1; x.decor.placed.push({ uid: 50, item: 'rug', x: 2, y: 4 }); x.animals[0].where = 'house'; });
  const h = await boss.post('/api/zoo/photos', shot(s, { place: 'house', x: 0, y: 0, pets: [{ id: s.animals[0].id, x: 40, y: 90, f: 1 }, { id: s.animals[1].id, x: 60, y: 90, f: 1 }, { id: 4242, x: 60, y: 90, f: 1 }], me: null })); assert.equal(h.status, 200, h.text);
  const hp = (await boss.get('/api/zoo/photos')).j.photos[0].photo; assert.equal(hp.pets.length, 1); assert.deepEqual(hp.room.placed, [{ item: 'rug', x: 2, y: 4 }]);
});

test('the other places: outdoor things can be given, visited and photographed, in the light of the day', async () => {
  const t = await start(), { boss, sun } = await three(t);
  t.edit(sun, s => { s.story.done = ['home', 'rescue']; s.story.arc = 2; s.outdoor.owned = { bench: 2, lovebench: 1 }; s.outdoor.placed = [{ uid: 70, item: 'bench', at: 'yard', x: 11, y: 10 }]; s.animals[0].where = 'beach'; s.fest = null; });
  for (const item of ['lovebench', 'fence']) assert.equal((await sun.post('/api/zoo/post/send', { to: boss.id, kind: 'outdoor', item })).status, 400, item);
  assert.equal((await sun.post('/api/zoo/post/send', { to: boss.id, kind: 'decor', item: 'bench' })).status, 400, 'the kind and the thing must agree');
  assert.equal((await sun.post('/api/zoo/post/send', { to: boss.id, kind: 'outdoor', item: 'bench' })).status, 200); assert.equal(t.saved(sun).outdoor.owned.bench, 1);
  const o = await boss.post('/api/zoo/post/open', { id: (await boss.get('/api/zoo/post')).j.inbox[0].id }); assert.equal(o.j.state.outdoor.owned.bench, 1);
  await sun.post('/api/zoo/gate', { open: true }); const v = (await boss.get('/api/zoo/visit/' + sun.id)).j.state;
  assert.equal(v.outdoor.placed.length, 1); assert.equal(v.animals[0].where, 'beach'); assert.deepEqual(v.story.done, ['home', 'rescue']); assert.deepEqual([v.fest, v.fests], [null, []]);
  const s = t.saved(sun), at = (more) => ({ place: 'yard', x: 100, y: 90, frame: 'none', caption: '', pets: [], me: null, stickers: [], ...more });
  assert.equal((await sun.post('/api/zoo/photos', at({ place: 'forest' }))).status, 400, 'not open yet');
  for (const dark of [11, -1, 0.5, 'x']) assert.equal((await sun.post('/api/zoo/photos', at({ dark }))).status, 400);
  assert.equal((await sun.post('/api/zoo/photos', at({ dark: 7 }))).status, 200);
  assert.equal((await sun.post('/api/zoo/photos', at({ place: 'beach', pets: [{ id: s.animals[0].id, x: 150, y: 150, f: 1 }] }))).status, 200);
  const ph = (await sun.get('/api/zoo/photos')).j.photos.map(p => p.photo), yard = ph.find(p => p.place === 'yard'), beach = ph.find(p => p.place === 'beach');
  assert.deepEqual(yard.out, [{ item: 'bench', x: 11, y: 10 }]); assert.deepEqual([yard.sky.season, yard.sky.dark], ['spring', 0.7]); assert.equal(beach.pets.length, 1); assert.equal(beach.out, undefined);
  assert.deepEqual(Z.photoState(yard, T0).outdoor.placed, [{ uid: 1, at: 'yard', item: 'bench', x: 11, y: 10 }]);
});

test('photos: wrong shapes, too many, and a full scrapbook are turned away', async () => {
  const t = await start(), { boss } = await three(t), s = t.saved(boss), one = shot(s).pets[0], st = shot(s).stickers[0];
  const bad = [{ place: 'moon' }, { place: 7 }, { x: -1 }, { x: 1.5 }, { y: 1e9 }, { frame: 'gold' }, { frame: 'constructor' }, { caption: 'x'.repeat(61) }, { caption: {} }, { pets: null }, { pets: {} }, { pets: Array(13).fill(one) }, { pets: [null] }, { pets: [{ ...one, x: 9999 }] }, { pets: [{ ...one, id: 'a' }] },
    { me: 'x' }, { me: { x: 180, y: 130, dir: 'sideways' } }, { me: { x: 1e6, y: 130, dir: 'up' } }, { stickers: null }, { stickers: Array(13).fill(st) }, { stickers: [{ ...st, k: 'bomb' }] }, { stickers: [{ ...st, s: 50 }] }, { stickers: [{ ...st, x: 193 }] }, { stickers: [[]] }];
  for (const b of bad) assert.equal((await boss.post('/api/zoo/photos', shot(s, b))).status, 400, JSON.stringify(b).slice(0, 60));
  assert.equal((await boss.get('/api/zoo/photos')).j.photos.length, 0);
  // the largest a photo can be still fits: twelve rare animals in a crowded room
  t.edit(boss, x => { x.animals = Array.from({ length: 20 }, (_, i) => ({ ...x.animals[0], id: i + 1, where: 'house', name: 'W'.repeat(16), genes: { ...x.animals[0].genes, morph: 'pastel', plain: { fur: [1, 2, 3], belly: [1, 2, 3], dark: [1, 2, 3] }, kind: ['kangaroo', 'chameleon', 'platypus', 'flamingo', 'hedgehog', 'capybara'] } })); x.decor.placed = Array.from({ length: 80 }, (_, i) => ({ uid: 100 + i, item: 'fireplace', x: i % 12, y: 2 + i % 7 })); x.decor.owned.fireplace = 80; });
  const big = shot(s, { place: 'house', x: 0, y: 0, me: null, caption: 'W'.repeat(60), pets: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, x: 100, y: 100, f: -1 })), stickers: Array(12).fill({ k: 'rainbow', x: 100, y: 100, s: 3 }) });
  const r = await boss.post('/api/zoo/photos', big); assert.equal(r.status, 200, r.text);
  assert.ok(JSON.stringify((await boss.get('/api/zoo/photos')).j.photos[0].photo).length < Z.PHOTO.bytes * 0.8);
  for (let i = 1; i < Z.PHOTO.max; i++) t.db.prepare('INSERT INTO zoo_photos (id, user_id, data, taken_at) VALUES (?, ?, ?, ?)').run('p' + i, boss.id, '{}', T0);
  const full = await Promise.all([0, 1, 2].map(() => boss.post('/api/zoo/photos', big))); assert.ok(full.every(x => x.status === 400));
});

test('every frame and sticker the server takes has a drawing and a name', () => {
  const doc = { createElement: () => ({ getContext: () => ({}) }) }, w = { ZooSim: Z, ZooArt: { T: 16, hsl: () => '#000' } };
  new Function('window', 'document', fs.readFileSync(path.join(ROOT, 'zoo', 'photo.js'), 'utf8'))(w, doc);
  for (const f of Z.PHOTO.frames) assert.ok(w.ZooPhoto.FRAMES[f] && w.ZooPhoto.NAMES[f], f);
  for (const s of Z.PHOTO.kinds) assert.ok(w.ZooPhoto.ART[s], s);
});

test('a zoo saved before all this opens as before, and deleting an account takes its parcels and photos with it', async () => {
  const t = await start(), { boss, sun } = await three(t);
  const old = t.saved(sun); assert.equal(old.post, undefined);
  await sun.post('/api/zoo/post/send', { to: boss.id, ...hearts(2) }); await sun.post('/api/zoo/photos', shot(old)); await sun.post('/api/zoo/gate', { open: true });
  t.db.prepare('DELETE FROM users WHERE id = ?').run(sun.id);
  for (const n of ['zoo_gifts', 'zoo_photos', 'zoo_visits']) assert.equal(t.db.prepare(`SELECT COUNT(*) n FROM ${n}`).get().n, 0, n);
  assert.equal((await boss.get('/api/zoo/post')).j.inbox.length, 0);
});
