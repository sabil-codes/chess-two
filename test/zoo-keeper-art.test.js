// The private side game's keeper drawing (zoo/keeper.js), painted portraits (zoo/portraits.js, tools/zoo/manifest.js)
// and the address that serves them (server/zoo.js). The batch itself: node --test tools/zoo/standin.test.mjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const Z = require('../zoo/sim.js');
const K = require('../zoo/keeper.js');
const P = require('../zoo/portraits.js');
const M = require('../tools/zoo/manifest.js');

test('keeper: every drawing is a full rectangle of known colours, in every direction and step', () => {
  const check = (rows, what) => { for (const r of rows){ assert.equal(r.length, rows[0].length, what); for (const c of r) assert.ok(c === '.' || K.INK[c], `${what}: ${c}`); } };
  for (const [name, part] of Object.entries(K.parts)){
    if (name === 'SHUT'){ for (const [d, rows] of Object.entries(part)) for (const r of Object.values(rows)) assert.equal(r.length, K.parts.HEAD[d][0].length, 'closed eyes ' + d); continue; }
    if (Array.isArray(part)) check(part, name);
    else for (const [k, v] of Object.entries(part)) if (Array.isArray(v)) check(v, name + ' ' + k); else for (const [f, rows] of Object.entries(v)){ check(rows, `${name} ${k} ${f}`); assert.equal(rows.length, 6); }
  }
  for (const d of ['front', 'side']) for (const s of [0, 1, 2, 3, 'stand']) assert.ok(K.parts.LEGS[d][s], d + s);
});

test('keeper: walking goes through four steps in order; standing still breathes and blinks', () => {
  const steps = []; for (let s = 0; s < 6; s += 0.05){ const k = K.moment({ moving: true, step: s, t: s }).key; if (steps[steps.length - 1] !== k) steps.push(k); }
  assert.deepEqual(steps.slice(0, 5), [0, 1, 2, 3, 0]);
  const idle = []; for (let t = 0; t < 12; t += 0.05) idle.push(K.moment({ dir: 'down', t }));
  assert.ok(idle.some(m => m.blink) && idle.filter(m => m.blink).length < idle.length * 0.1);
  assert.deepEqual([...new Set(idle.map(m => m.key))].sort(), ['breath', 'stand']);
  assert.deepEqual([...new Set(idle.map(m => m.lean))].sort(), [-1, 0, 1], 'sways both ways');
});

test('portraits: one for every species and stage, babies first, under names the server serves', () => {
  const { items } = M.manifest();
  assert.equal(items.length, Z.SPECIES.length * 3);
  assert.equal(new Set(items.map(i => i.id)).size, items.length);
  for (const i of items){ assert.match(i.id, P.NAME); assert.doesNotMatch(i.prompt, /undefined|\ba [aeiou]|, ,|, \./i, i.id); assert.ok(Number.isInteger(i.seed)); }
  assert.ok(items.slice(0, Z.SPECIES.length).every(i => i.id.endsWith('-0')));
});

test('portraits: an ordinary rescue uses its species picture; a rare coat or a hybrid never wears the wrong one', () => {
  for (const s of Z.SPECIES) for (let k = 0; k < 40; k++) assert.equal(P.idOf(Z.speciesGenes(s.id, 'x' + k), 1), s.id + '-1');
  const otter = Z.speciesGenes('otter', 'a'), odd = { ...otter, fur: [200, 60, 80] };
  assert.match(P.idOf(odd, 0), /^mix-[0-9a-f]{8}-0$/); assert.match(P.idOf({ ...otter, mark: 'stars' }, 0), /^mix-/);
  const h = Z.hybridGenes(otter, Z.speciesGenes('fennec', 'b'), 'z');
  assert.equal(P.idOf(h, 2), P.idOf(JSON.parse(JSON.stringify(h)), 2), 'the same after saving');
  assert.deepEqual(M.hybrids(h).items.map(i => i.id).sort(), [0, 1, 2].map(s => P.idOf(h, s)));
  assert.match(M.genesPrompt(h, 0), /blend of an otter and a fennec fox/);
  assert.throws(() => M.hybrids({ body: 'round' }), /genes/);
});

test('portraits are served to those let in, and are a plain missing page to everyone else', async t => {
  const { createApp } = require('../server/app.js');
  const a = createApp({ dbPath: ':memory:', community: false }), server = http.createServer(a.app);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => { server.close(); server.closeAllConnections(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const player = async admin => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run('p' + admin, admin, id); return u => fetch(base + u, { headers: { cookie, accept: 'image/*' }, redirect: 'manual' }); };
  const boss = await player(1), other = await player(0), anon = u => fetch(base + u, { headers: { accept: 'image/*' }, redirect: 'manual' });
  const real = fs.readFileSync, pic = path.join('zoo', 'art', 'otter-0.webp');
  t.mock.method(fs, 'readFileSync', (f, ...x) => String(f).endsWith(pic) ? Buffer.from('a picture') : real(f, ...x));
  const ok = await boss('/zoo/art/otter-0.webp');
  assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/webp'); assert.equal(ok.headers.get('cache-control'), 'private, no-store'); assert.equal(await ok.text(), 'a picture');
  for (const bad of ['README', 'otter-0.png', 'otter-3.webp', '..%2Fsim.js', 'fennec-9.webp']) assert.equal((await boss('/zoo/art/' + bad)).status, 404, bad);
  for (const who of [other, anon]){ const x = await who('/zoo/art/otter-0.webp'), y = await who('/nothing/art/otter-0.webp'); assert.equal(x.status, 404); assert.equal((await x.text()).replace('/zoo/', '/nothing/'), await y.text()); assert.equal(x.headers.get('content-type'), y.headers.get('content-type')); }
  for (const f of ['keeper.js', 'portraits.js', 'art-list.js']) assert.equal((await boss('/zoo/' + f)).status, 200, f);
});

test('keeper: a picture with a core is put where the old 16 x 24 stood, whatever the hat sticks out', () => {
  const seen = [], g = { drawImage: (...a) => seen.push(a.slice(1)) };
  K.put(g, { width: K.W, height: K.H, core: { x: K.AX - 8, y: K.AY - 24, w: 16, h: 24 } }, 100, 200, 32, 48);
  assert.deepEqual(seen[0], [100 - (K.AX - 8) * 2, 200 - (K.AY - 24) * 2, K.W * 2, K.H * 2], 'twice the size, feet and face where they were');
  K.put(g, { width: 16, height: 24 }, 1, 2, 32, 48); assert.deepEqual(seen[1], [1, 2, 32, 48], 'a plain picture as before');
  // (title.js only does so where keeper.js is missing, and then the picture has no core)
  const bare = /drawImage\(\s*(?:root\.)?(?:Zoo)?A(?:rt)?\.keeper\(/;
  for (const f of fs.readdirSync(path.join(__dirname, '../zoo')).filter(f => f.endsWith('.js') && f !== 'title.js')) assert.ok(!bare.test(fs.readFileSync(path.join(__dirname, '../zoo', f), 'utf8')), f + ' cuts tall hats off');
});
