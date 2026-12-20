// Every 2D piece kit has a matching 3D look in the 3D board view (site/board3d.js), and the 3D pieces stay light.
// Builds the real piece geometry with the vendored Three.js in a sandbox (no WebGL needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const KITS = require('../site/kits.js');

function load3d(){
  const ctx = { console, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Array, Object, JSON, Map, Set, WeakMap };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'vendor', 'three.min.js'), 'utf8'), ctx);
  const src = fs.readFileSync(path.join(__dirname, '..', 'site', 'board3d.js'), 'utf8')
    .replace('  // ================= the view =================', '  root.__test = { makeGeos, styleFor, STYLES };\n  // ================= the view =================');
  vm.runInContext(src, ctx);
  assert.ok(ctx.__test, 'board3d.js exposes its internals to this test');
  return ctx;
}

test('every 2D kit has its own 3D look', () => {
  const ctx = load3d(), { styleFor, STYLES } = ctx.__test;
  for (const k of KITS.kits){
    const own = k.id === 'classic' || !!STYLES[k.id] || !!(k.palette3d && typeof k.palette3d === 'object');
    assert.ok(own, `${k.id} has a hand-made 3D style in board3d.js STYLES or a palette3d of its own`);
    const st = styleFor(k.id, k);
    assert.equal(st.id, k.id);
    for (const side of ['w', 'b']) assert.ok(Array.isArray(st[side]) && st[side].length === 3, `${k.id} has three ${side} colours`);
  }
});

test('the 3D pieces of every kit build, with finite geometry and a light triangle budget', () => {
  const ctx = load3d(), { makeGeos, styleFor } = ctx.__test;
  for (const k of KITS.kits){
    const G = makeGeos(ctx.THREE), st = styleFor(k.id, k);
    let tris = 0;
    for (const t of 'pnbrqk'){
      const g = G.get(t, st), a = g.body.attributes.position.array;
      assert.ok(a.length > 0 && a.every(Number.isFinite), `${k.id} ${t}: finite vertices`);
      let top = 0; for (let i = 1; i < a.length; i += 3) top = Math.max(top, a[i]);
      assert.ok(top > 0.4 && top < 2.1, `${k.id} ${t}: a sensible height (${top.toFixed(2)})`);
      tris += a.length / 9;
    }
    assert.ok(tris < 15000, `${k.id}: ${tris} triangles for one of each piece; keep 3D kits light for software rendering`);
  }
});

test('the Dinosaurs kit: dinosaur shapes, a solid look, and a dinosaur for every piece', () => {
  const ctx = load3d(), d = KITS.kitMap.dinosaurs, st = ctx.__test.styleFor('dinosaurs', d);
  assert.equal(st.shape, 'dino'); assert.equal(st.solidMat, true);
  assert.deepEqual(Object.keys(d.dinos).sort(), ['b', 'k', 'n', 'p', 'q', 'r']);
  assert.equal(d.dinos.k, 'Tyrannosaurus rex');
  assert.equal(typeof KITS.drawDino, 'function');
});

test('holograms are kept for a few kits only; the rest are solid pieces', () => {
  const ctx = load3d(), { styleFor } = ctx.__test;
  const holo = KITS.kits.filter(k => !styleFor(k.id, k).solidMat).map(k => k.id);
  assert.ok(holo.length >= 1 && holo.length <= 3, 'holographic kits: ' + holo.join(', '));
  assert.ok(!holo.includes('classic'), 'the default kit is solid');
});
