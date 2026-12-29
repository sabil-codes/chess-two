// The first day (zoo/first.js, first-how.js, the block FIRST DAY in zoo/sim.js): a new player starts from nothing and meets the
// five one at a time; every account has a zoo of its own; zoos from before go on as they were.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo'), T0 = Date.parse('2026-12-25T15:00:00Z'), H = Z.HOUR;
const servers = new Set(); test.after(() => { for (const s of servers){ s.close(); s.closeAllConnections(); } });
async function start(){
  const clock = { t: T0 }, a = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); servers.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const player = async (name, admin) => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(name, admin ? 1 : 0, id);
    const call = async (m, u, b, h) => { const x = await fetch(base + u, { method: m, headers: Object.assign({ 'content-type': 'application/json', cookie, origin: base }, h), body: b && JSON.stringify(b) }), text = await x.text(); let j = {}; try { j = JSON.parse(text); } catch (e) {} return Object.assign({ status: x.status, text }, j); };
    return { id, name, get: (u, h) => call('GET', u, null, h), state: h => call('GET', '/api/zoo/state', null, h), act: (b, h) => call('POST', '/api/zoo/act', b, h), post: (u, b, h) => call('POST', u, b, h) };
  };
  const row = p => (a.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(p.id) || {}).state;
  const boss = await player('boss', true), her = await player('sunny'), other = await player('rainy');
  for (const p of [her, other]) assert.equal((await boss.post('/api/zoo/access', { username: p.name })).status, 200);
  return { ...a, clock, base, boss, her, other, row };
}
const DO = { otter: { type: 'name', name: 'Bis' }, hippo: { type: 'feed', food: 'greens' }, monkey: { type: 'medicine' }, duck: { type: 'bathe' }, bear: { type: 'cuddle' } };
const NEED = { hippo: 'hungry', monkey: 'sick', duck: 'dirty', bear: 'sad' };

test('two accounts: each starts from nothing and nothing one does shows in the other', async () => {
  const t = await start(), { boss, her, other } = t;
  // the admin has played for days
  await boss.act({ type: 'first', do: 'done' }); await boss.act({ type: 'gift' }); await boss.act({ type: 'buy', item: 'fern' });
  const b0 = await boss.state(); await boss.act({ type: 'name', id: b0.state.animals[0].id, name: 'Mine' }); await boss.act({ type: 'first', do: 'seen', what: 'how-bath' });
  t.clock.t += 30 * H; await boss.state(); const mine = t.row(boss);
  // she signs in for the first time: her zoo begins at that moment
  const s = await her.state(); assert.equal(s.status, 200);
  assert.equal(s.state.created, t.clock.t); assert.deepEqual(s.state.animals, []); assert.equal(s.state.hearts, 40); assert.deepEqual(s.state.stats, {}); assert.equal(s.state.gift, -1);
  assert.deepEqual(s.state.first, { on: true, met: [], seen: {} }); assert.deepEqual(s.state.story.seen, {}); assert.deepEqual(s.state.decor.placed, []); assert.doesNotMatch(s.text, /Mine/);
  for (const sp of Z.STARTERS.length ? ['otter', 'hippo'] : []){ const m = await her.act({ type: 'first', do: 'meet' }); assert.ok(m.ok, sp); assert.ok((await her.act({ id: m.id, ...DO[sp] })).ok); }
  assert.equal(t.row(boss), mine, 'the admin\u2019s zoo did not move'); const hers = t.row(her);
  await boss.act({ type: 'cuddle', id: b0.state.animals[1].id }); await boss.act({ type: 'first', do: 'done' });
  assert.equal(t.row(her), hers, 'nor did hers');
  const third = await other.state(); assert.deepEqual(third.state.animals, []); assert.equal(t.row(her), hers);
  // and it is all still there on the next visit
  t.clock.t += H; const again = await her.state(); assert.deepEqual(again.state.first.met, ['otter', 'hippo']); assert.equal(again.state.animals[0].name, 'Bis'); assert.equal(again.state.story.step, 2);
});

test('a page left open while somebody else signs in on the same device touches nothing', async () => {
  const t = await start(), { boss, her } = t, mine = (await boss.state()).who; assert.equal(mine, boss.id);
  // her sign-in, the admin's page: refused before anything is made or changed
  for (const r of [await her.state({ 'x-zoo-who': String(mine) }), await her.act({ type: 'gift' }, { 'x-zoo-who': String(mine) }), await her.post('/api/zoo/gate', { open: true }, { 'x-zoo-who': String(mine) })]){ assert.equal(r.status, 409); assert.equal(r.other, true); assert.equal(r.state, undefined); }
  assert.equal(t.row(her), undefined, 'her zoo has not even begun');
  assert.equal((await her.state({ 'x-zoo-who': String(her.id) })).status, 200);
  // a stranger gets the same nothing as ever, whatever they send
  const x = await fetch(t.base + '/api/zoo/state', { headers: { 'x-zoo-who': '1', 'x-zoo-try': 'new', accept: 'application/json' } }); assert.equal(x.status, 404);
  // what a device remembers (sound, text size) is kept per player: the page says whose it is, and whether they have been here before
  const page = (await her.get('/zoo', { accept: 'text/html' })).text; assert.match(page, new RegExp(`<html lang="en" data-who="${her.id}" data-back>`));
  assert.match((await t.other.get('/zoo', { accept: 'text/html' })).text, new RegExp(`<html lang="en" data-who="${t.other.id}">`));
});

test('settings on a shared device: a new player gets the usual ones, not the last player\u2019s', () => {
  const load = (who, back, store) => { const dataset = Object.assign({ who }, back ? { back: '' } : {}), w = { localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; } }, document: { documentElement: { dataset, classList: { toggle(){} } } } }; new Function('self', 'document', 'localStorage', fs.readFileSync(path.join(DIR, 'settings.js'), 'utf8'))(w, w.document, w.localStorage); return w.ZooSettings; };
  const store = { 'zoo-settings': '{"music":0,"sounds":2,"calm":true,"text":2}' };
  assert.equal(load('1', true, store).get('music'), 0, 'who has played before keeps what this device had');
  const her = load('2', false, store); assert.equal(her.get('music'), 7); assert.equal(her.get('text'), 0);
  her.set('music', 4); assert.equal(load('2', true, store).get('music'), 4); assert.equal(load('1', true, store).get('music'), 0);
});

test('the five come out one at a time, each with one thing wrong that the lesson puts right', () => {
  const s = Z.newState(T0, 'H', { first: true }); let t = T0; const go = a => Z.act(s, a, t += 1000);
  assert.equal(go({ type: 'cuddle', id: 1 }).ok, false);
  for (const [i, sp] of ['otter', 'hippo', 'monkey', 'duck', 'bear'].entries()){
    assert.equal(s.story.step, i, 'nothing goes on by itself'); assert.equal(Z.waiting(s), sp); assert.equal(s.animals.length, i);
    const m = go({ type: 'first', do: 'meet' }); assert.ok(m.ok); assert.equal(go({ type: 'first', do: 'meet' }).ok, false, 'one at a time');
    const a = s.animals.find(x => x.id === m.id); assert.equal(a.sp, sp); if (NEED[sp]) assert.equal(Z.mood(a), NEED[sp]);
    assert.ok(go({ id: a.id, ...DO[sp] }).ok); assert.ok(!NEED[sp] || Z.mood(a) !== NEED[sp], sp + ' is better');
  }
  assert.equal(new Set(s.animals.map(a => a.nature)).size, 5); assert.equal(s.story.step, 5);
  assert.ok(go({ type: 'place', item: 'bed', x: 5, y: 5 }).ok); assert.equal(s.story.arc, 1);
  // buttons and holidays wait for the lessons; then everything is as for anyone
  assert.ok(!s.fest, 'no holiday film in the middle of it'); assert.ok(go({ type: 'first', do: 'seen', what: 'daily' }).ok); go({ type: 'gift' }); assert.ok(s.fest, 'the winter lights');
  assert.ok(go({ type: 'first', do: 'done' }).ok); assert.equal(s.first.on, false); assert.equal(s.animals.length, 5);
});

test('closed half way: nobody in the basket goes hungry, nobody outside it is lost, and skipping brings everyone out', () => {
  const s = Z.newState(T0, 'H', { first: true }); Z.act(s, { type: 'first', do: 'meet' }, T0 + 1);
  Z.tick(s, T0 + 9 * Z.DAY); assert.equal(s.animals.length, 1); assert.equal(s.memorial.length, 0); assert.ok(s.animals[0].health >= 35, 'no wilting before anyone explained it');
  assert.ok(Z.act(s, { type: 'name', id: s.animals[0].id, name: 'A' }, T0 + 9 * Z.DAY).ok);
  Z.act(s, { type: 'first', do: 'meet' }, T0 + 9 * Z.DAY); assert.equal(Math.round(s.animals[1].food), 22, 'fresh out of the basket');
  assert.ok(Z.act(s, { type: 'first', do: 'done' }, T0 + 9 * Z.DAY).ok); assert.equal(s.animals.length, 5); assert.deepEqual(s.animals.map(a => a.sp).sort(), Z.STARTERS.slice().sort());
  assert.equal(Z.act(s, { type: 'first', do: 'meet' }, T0 + 9 * Z.DAY).ok, false); Z.act(s, { type: 'first', do: 'done' }, T0 + 9 * Z.DAY); assert.equal(s.animals.length, 5);
  for (const bad of [{}, { do: 'seen' }, { do: 'seen', what: 'constructor__' }, { do: 'seen', what: {} }, { do: ['meet'] }]) assert.equal(Z.act(s, { type: 'first', ...bad }, T0 + 9 * Z.DAY).ok, false);
});

test('a zoo from before: nothing locked, nothing reset; one that was only opened begins with the first day', async () => {
  const t = await start(), put = (p, s) => t.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state').run(p.id, JSON.stringify(s), T0);
  const old = Z.newState(T0, 'H'); assert.ok(Z.act(old, { type: 'name', id: old.animals[0].id, name: 'Pip' }, T0).ok); delete old.first; put(t.boss, old);
  const b = (await t.boss.state()).state; assert.equal(b.first.on, false); assert.equal(b.animals.length, 5); assert.equal(b.animals[0].name, 'Pip'); assert.equal(b.story.step, 1);
  const idle = Z.newState(T0 - 8 * H, 'H'); delete idle.first; idle.story.seen.opening = true; put(t.her, idle);
  const h = (await t.her.state()).state; assert.equal(h.first.on, true); assert.equal(h.animals.length, 0); assert.equal(h.created, T0 - 8 * H);
});

test('the admin can try the start without touching their own zoo, and give somebody a clean start', async () => {
  const t = await start(), { boss, her } = t, TRY = { 'x-zoo-try': 'on' };
  await boss.act({ type: 'first', do: 'done' }); const mine = t.row(boss);
  const p = await boss.state({ 'x-zoo-try': 'new' }); assert.equal(p.state.first.on, true); assert.equal(p.state.animals.length, 0);
  assert.ok((await boss.act({ type: 'first', do: 'meet' }, TRY)).ok); assert.equal((await boss.state(TRY)).state.animals.length, 1);
  assert.equal((await boss.post('/api/zoo/post/send', { to: her.id, kind: 'hearts', n: 5 }, TRY)).status, 400); assert.equal((await boss.post('/api/zoo/gate', { open: true }, TRY)).status, 400);
  assert.equal(t.row(boss), mine, 'not a letter of the real one changed'); assert.equal((await boss.state({ 'x-zoo-try': 'new' })).state.animals.length, 0, 'and it starts over');
  // for anybody else the header means nothing
  await her.act({ type: 'first', do: 'meet' }, TRY); assert.equal((await her.state()).state.animals.length, 1);
  let who = (await boss.get('/api/zoo/access')).people; who.sort((x, y) => y.chapter - x.chapter); assert.deepEqual(who.map(x => [x.username, x.chapter]), [['sunny', 1], ['rainy', 0]]); assert.equal(who[0].state, undefined);
  for (const [w, b, code] of [[her, { user_id: her.id }, 404], [boss, { user_id: boss.id }, 404], [boss, { user_id: 'x' }, 400], [boss, { user_id: 999 }, 404]]) assert.equal((await w.post('/api/zoo/access/fresh', b)).status, code);
  assert.ok(t.row(her)); assert.equal((await boss.post('/api/zoo/access/fresh', { user_id: her.id })).status, 200); assert.equal(t.row(her), undefined); assert.equal((await her.state()).state.animals.length, 0);
});

test('every minigame has a how-to-play, short, and what each button waits for can be reached', () => {
  const how = fs.readFileSync(path.join(DIR, 'first-how.js'), 'utf8'), page = fs.readFileSync(path.join(DIR, 'first.js'), 'utf8'), css = fs.readFileSync(path.join(DIR, 'first.css'), 'utf8');
  for (const id of Object.keys(Z.MINI.games)){ const m = new RegExp(`\\b${id}: \\{ dur: \\d+, lines: (\\[[^\\]]+\\])`).exec(how); assert.ok(m, id); const lines = new Function('return ' + m[1])(); assert.ok(lines.length >= 2 && lines.length <= 3 && lines.every(l => l.length < 62), id); }
  // whatever the styles hide until it is handed over is handed over somewhere
  for (const k of new Set([...css.matchAll(/:not\(\.fd-([a-z]+)\)/g)].map(m => m[1]))) assert.match(page, new RegExp(`'${k}'`), k);
  assert.doesNotMatch(page + how, /matchMedia/, 'movement is asked of the settings');
});
