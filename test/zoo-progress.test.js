// Nobody loses their progress to an update of the site: a save is copied before new code touches it, one that cannot be read is
// left alone, and what a player has (animals, names, looks, hearts, things, rooms, story, photos) is the same after an update.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), H = Z.HOUR;
let guests = 0;
async function site(dbPath, clock){
  const a = createApp({ dbPath, community: false, now: () => clock.t }), server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const player = async (name, admin) => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.' + ++guests }, body: '{}' }), { id } = await r.json(); // each from an address of its own: ten an hour are the most from one
    a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(name, admin ? 1 : 0, id); return { id, cookie: r.headers.get('set-cookie').split(';')[0] };
  };
  const call = async (p, m, u, b) => { const x = await fetch(base + u, { method: m, headers: { 'content-type': 'application/json', cookie: p.cookie, origin: base }, body: b && JSON.stringify(b) }); return Object.assign({ status: x.status }, await x.json()); };
  return { ...a, player, call, stop: () => { server.close(); server.closeAllConnections(); a.db.close(); } };
}
// what a player would miss
const has = s => ({ keeper: s.keeper, created: s.created, animals: s.animals.map(a => [a.id, a.sp, a.name, a.stage, a.born, a.xp, a.alive, a.parents, a.genes]), decor: s.decor, outdoor: s.outdoor, story: s.story.arc, step: s.story.step, done: s.story.done,
  homes: s.homes, memorial: s.memorial, letters: s.letters, coats: s.coats, stats: s.stats, things: s.things && { ...s.things }, first: s.first });

test('an update: every saved zoo comes back the same, and a copy of it is kept from before the new code', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zoo-')), file = path.join(dir, 'a.db'), clock = { t: 0 };
  try {
    let t = await site(file, clock); const people = [];
    for (const [name, { at, state }] of Object.entries(OLD)){
      if (Z.untouched(state)) continue; const p = await t.player('p' + people.length, true); people.push({ p, name, at, text: JSON.stringify(state) });
      t.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(p.id, JSON.stringify(state), at);
    }
    assert.ok(people.length >= 8); t.stop(); t = await site(file, clock); // the site restarts with the new code, on the same database
    for (const { p, name, at, text } of people){
      clock.t = at + 1000; const r = await t.call(p, 'GET', '/api/zoo/state'), was = JSON.parse(text); assert.equal(r.status, 200, name);
      const a = has(was), b = JSON.parse(JSON.stringify(has(r.state))); for (const k of ['stats', 'things']) if (a[k]) for (const f of Object.keys(a[k])) assert.deepEqual(b[k][f], a[k][f], name + ' keeps ' + k + '.' + f);
      for (const k of ['keeper', 'created', 'animals', 'homes', 'memorial', 'story', 'step', 'done', 'coats', 'first']) if (a[k] !== undefined) assert.deepEqual(b[k], a[k], name + ' keeps ' + k);
      // time goes on, so a new letter may have come; every old one is there, unchanged and in its order
      if (a.letters) assert.deepEqual(b.letters.filter(l => a.letters.some(o => o.id === l.id)), a.letters, name + ' keeps its letters');
      for (const k of ['decor', 'outdoor']) if (a[k]) for (const f of Object.keys(a[k])) f === 'owned' ? Object.keys(a[k].owned).forEach(i => assert.ok(b[k].owned[i] >= a[k].owned[i], name + ' keeps ' + i)) : assert.deepEqual(b[k][f], a[k][f], name + ' keeps ' + k + '.' + f);
      assert.ok(r.state.hearts >= was.hearts, name);
      const kept = t.db.prepare('SELECT why, state FROM zoo_kept WHERE user_id = ?').all(p.id); assert.deepEqual(kept.map(k => [k.why, k.state]), [['start', text]], name + ': the copy is the old save to the letter');
      await t.call(p, 'GET', '/api/zoo/state'); assert.equal(t.db.prepare('SELECT COUNT(*) n FROM zoo_kept WHERE user_id = ?').get(p.id).n, 1, 'once, not on every visit');
    }
    const p = people[0].p; for (let d = 1; d <= 45; d++){ clock.t += 24 * H; await t.call(p, 'GET', '/api/zoo/state'); }
    assert.equal(t.db.prepare('SELECT COUNT(*) n FROM zoo_kept WHERE user_id = ?').get(p.id).n, 40); t.stop();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a save that cannot be read is never written over; starting fresh keeps a copy', async () => {
  const clock = { t: Date.parse('2026-12-27T15:00:00Z') }, t = await site(':memory:', clock), say = console.error; console.error = () => {};
  try {
    const boss = await t.player('boss', true), her = await t.player('sunny'); await t.call(boss, 'POST', '/api/zoo/access', { username: 'sunny' });
    const row = () => t.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(her.id).state;
    await t.call(her, 'POST', '/api/zoo/act', { type: 'first', do: 'meet' });
    for (const bad of ['{"v":1,"animals":[{"id":1', '{"v":2,"animals":[]}', 'null']){
      t.db.prepare('UPDATE zoo_saves SET state = ? WHERE user_id = ?').run(bad, her.id);
      for (const [m, u, b] of [['GET', '/api/zoo/state'], ['POST', '/api/zoo/act', { type: 'gift' }], ['POST', '/api/zoo/post/send', { to: boss.id, kind: 'hearts', n: 1, note: '' }]]){ const r = await t.call(her, m, u, b); assert.equal(r.status, u.endsWith('send') && r.status === 404 ? 404 : 503, u + ' ' + bad); assert.equal(row(), bad); }
    }
    const good = JSON.stringify(OLD['4.21 well played'].state); t.db.prepare('UPDATE zoo_saves SET state = ? WHERE user_id = ?').run(good, her.id);
    assert.equal((await t.call(her, 'GET', '/api/zoo/state')).status, 200); const last = row();
    assert.equal((await t.call(boss, 'POST', '/api/zoo/access/fresh', { user_id: her.id })).status, 200);
    assert.deepEqual({ ...t.db.prepare("SELECT why, state FROM zoo_kept WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(her.id) }, { why: 'fresh', state: last });
  } finally { console.error = say; t.stop(); }
});
