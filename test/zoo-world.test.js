// The zoo's world (zoo/world.js): the wishing well and the day's small finds stay small, are decided by the server, and take
// nothing away; and the pixel grid that everything in the zoo is drawn on (zoo/crisp.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const PL = require('../zoo/places.js');
const W = require('../zoo/world.js');

const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), H = Z.HOUR, day = t => Z.dayOf(t);
const start = name => { const { at, state } = OLD[name]; return { at: at + 1000, s: Z.upgrade(JSON.parse(JSON.stringify(state)), at + 1000) }; };
const act = (q, a) => { const r = Z.act(q.s, a, q.at); if (r.state) q.s = r.state; return r; };

test('the well gives one small surprise a day, and only once it has woken up', () => {
  const young = start('4.21 first day, two met'); assert.ok(!act(young, { type: 'world-wish' }).ok); assert.equal(W.finds(young.s, day(young.at), Z.rng).length, 0);
  const q = start('4.21 well played'); let jar = 0, out = 0;
  for (let d = 0; d < 40; d++){
    const had = q.s.hearts, r = act(q, { type: 'world-wish' }); assert.ok(r.ok, r.error); assert.ok(r.hearts >= 4 && r.hearts <= 8);
    assert.ok(q.s.hearts - had <= 8 + 40, 'a wish is worth little'); if (r.kind) jar++; if (r.item){ out++; assert.ok(PL.BY_OUT[r.item]); }
    const again = q.s.hearts; assert.ok(!act(q, { type: 'world-wish' }).ok); assert.equal(q.s.hearts, again); q.at += 24 * H;
  }
  assert.ok(jar > 3 && out > 0);
});

test('three finds a day, where a keeper can walk, each found once; made-up ones are refused', () => {
  const q = start('4.19 all twelve chapters'); const kinds = new Set();
  for (let d = 0; d < 60; d++){
    const today = day(q.at), l = W.finds(q.s, today, Z.rng); assert.equal(l.length, 3); assert.equal(l[0].at, 'yard'); assert.deepEqual(l, W.finds(q.s, today, Z.rng));
    for (const f of l){ const m = PL.mapOf(f.at); assert.ok(!m.solid(f.x, f.y), f.at + f.x + ',' + f.y); assert.ok(f.dx > 0 && f.dx < 16 && f.dy > 0 && f.dy < 16); assert.ok(W.BY_KIND[f.kind]); kinds.add(f.kind); }
    if (d < 5){ for (const f of l){ const r = act(q, { type: 'world-find', i: f.i }); assert.ok(r.ok, r.error); assert.equal(r.hearts, 2); assert.ok(!act(q, { type: 'world-find', i: f.i }).ok); } assert.equal(W.left(q.s, today, Z.rng).length, 0); }
    q.at += 24 * H;
  }
  assert.equal(kinds.size, W.KINDS.length); const before = JSON.stringify(q.s.world);
  for (const i of [3, -1, 0.5, '0', null, undefined, {}, [], 1e9]) assert.ok(!act(q, { type: 'world-find', i }).ok); for (const type of ['world-', 'world-give', 'world-wish2']) assert.ok(!act(q, { type }).ok);
  assert.equal(JSON.stringify(q.s.world), before); assert.equal(Object.values(q.s.world.jar).reduce((a, b) => a + b, 0), 15);
});

test('an older zoo gets an empty jar, a full one is kept, and a broken one is mended', () => {
  for (const name of Object.keys(OLD)){ const { s } = start(name); assert.ok(s.world && s.world.jar, name); if (!OLD[name].state.world) assert.deepEqual(s.world, { wish: -1, day: -1, got: [], jar: {} }); else assert.deepEqual(s.world, OLD[name].state.world); }
  assert.ok(Object.values(OLD).some(o => o.state.world && Object.keys(o.state.world.jar).length));
  assert.deepEqual(W.upgrade({ world: { wish: 'x', got: 3, jar: null } }).world, { wish: -1, day: -1, got: [], jar: {} });
});

test('every world file is in the page and on the list of what the server sends, and the rules load before those who use them', () => {
  const html = fs.readFileSync(path.join(__dirname, '../zoo/index.html'), 'utf8'), server = fs.readFileSync(path.join(__dirname, '../server/zoo.js'), 'utf8'), pos = f => { const i = html.indexOf('/zoo/' + f + '"'); assert.ok(i > 0, f); return i; };
  for (const f of ['crisp.js', 'world.js', 'world-art.js', 'world-places.js', 'world-things.js', 'world-keeper.js', 'world-life.js']){ pos(f); assert.ok(server.includes("'" + f + "'"), f); }
  assert.ok(pos('world.js') < pos('sim.js')); assert.ok(pos('crisp.js') < pos('layers.js')); assert.ok(pos('places-art.js') < pos('world-art.js')); assert.ok(pos('world-art.js') < pos('world-places.js')); assert.ok(pos('world-things.js') < pos('world-life.js')); assert.ok(pos('world-life.js') < pos('game.js'));
});

test('pixels: no mixed colours, no half see-through edges, old pictures twice as fine with the same colours', () => {
  const canvas = () => ({ width: 1, height: 1, style: {}, getContext(){ const c = this; return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData(im){ c.data = im.data; }, getImageData: () => ({ data: c.data }) }; } });
  const root = {}; global.document = { createElement: canvas };
  try {
    new Function('self', fs.readFileSync(path.join(__dirname, '../zoo/crisp.js'), 'utf8'))(root); const C = root.ZooCrisp, paint = (w, h, f) => { const c = canvas(); c.width = w; c.height = h; c.data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.data.set(f(x, y), (y * w + x) * 4); return c; };
    const set = c => { const s = new Set(); for (let i = 0; i < c.data.length; i += 4) if (c.data[i + 3]) s.add([...c.data.slice(i, i + 4)].join()); return s; };
    // a red disc on nothing, its edge blurred as a browser draws it
    const disc = paint(64, 64, (x, y) => { const d = 26 - Math.hypot(x - 31.5, y - 31.5); return [220, 60, 60, Math.max(0, Math.min(255, d * 128 + 128))]; }), p = C.pixels(disc, 4); assert.equal(p.width, 16); assert.equal(p.height, 16); const cs = set(p); assert.ok(cs.size === 1, [...cs].join(' '));
    assert.ok([...cs][0].endsWith(',255')); assert.equal(p.data[3], 0); assert.equal(p.data[(8 * 16 + 8) * 4 + 3], 255);
    const old = paint(16, 16, (x, y) => x > y ? [10, 200, 30, 255] : x === y ? [90, 40, 20, 255] : [0, 0, 0, 0]), fine = C.smooth(old); assert.equal(fine.width, 32); assert.equal(fine.lw, 16); for (const c of set(fine)) assert.ok(set(old).has(c)); assert.equal(C.smooth(old), fine); assert.equal(C.look(old), fine); assert.equal(C.look(fine), fine);
  } finally { delete global.document; }
});
