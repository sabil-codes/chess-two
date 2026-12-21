// The 3D pieces (site/pieces3d.js): every figure of every kit (site/kits.js) becomes a solid of its own, the six types
// have clearly different outlines, the solids stay light, and the 3D board's plain fallback pieces still build.
// Uses the vendored Three.js in a sandbox (no WebGL needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const KITS = require('../site/kits.js');

function load3d(){
  const ctx = { console, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Array, Object, JSON, Map, Set, WeakMap };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  ctx.ChessTwoKits = KITS;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'vendor', 'three.min.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'pieces3d.js'), 'utf8'), ctx);
  const src = fs.readFileSync(path.join(__dirname, '..', 'site', 'board3d.js'), 'utf8')
    .replace('  // ================= the view =================', '  root.__test = { makeGeos, styleFor, STYLES };\n  // ================= the view =================');
  vm.runInContext(src, ctx);
  assert.ok(ctx.__test, 'board3d.js exposes its internals to this test');
  return ctx;
}

test('every kit gives the 3D board its colours', () => {
  const ctx = load3d(), { styleFor, STYLES } = ctx.__test;
  for (const k of KITS.kits){
    assert.ok(k.id === 'classic' || !!STYLES[k.id] || !!(k.palette3d && typeof k.palette3d === 'object'), `${k.id} has a style in board3d.js STYLES or a palette3d of its own`);
    const st = styleFor(k.id, k);
    assert.equal(st.id, k.id);
    for (const side of ['w', 'b']) assert.ok(Array.isArray(st[side]) && st[side].length === 3, `${k.id} has three ${side} colours`);
  }
});

test('every piece of every kit is a solid of its own, with finite geometry and a light triangle budget', () => {
  const ctx = load3d(), P = ctx.ChessTwoPieces3D;
  for (const k of KITS.kits){
    let tris = 0; const top = {};
    for (const t of 'pnbrqk'){
      const m = P.model(ctx.THREE, k.id, t), a = m.geo.attributes.position.array, n = m.geo.attributes.normal.array;
      assert.ok(a.length > 900 && a.every(Number.isFinite) && n.every(Number.isFinite), `${k.id} ${t}: finite vertices and normals`);
      for (let i = 0; i < a.length; i += 3) assert.ok(Math.abs(a[i]) < 0.72 && Math.abs(a[i + 2]) < 0.72 && a[i + 1] > -0.05, `${k.id} ${t}: stands on the board, about as wide as its hitbox`);
      top[t] = m.top; tris += a.length / 9;
      assert.notEqual(P.ink(k.id, t, 'w'), P.ink(k.id, t, 'b'), `${k.id} ${t}: the sides have different outlines`);
    }
    assert.ok(tris < 18000, `${k.id}: ${tris} triangles for one of each piece; keep 3D kits light for software rendering`);
    assert.ok(top.p < top.r && top.p < 0.85 * top.k && top.k >= top.b && top.k >= top.n, `${k.id}: the pawn is small and the king is tallest ${JSON.stringify(top)}`);
  }
});

test('the plain fallback pieces build, and holograms are kept for a few kits only', () => {
  const ctx = load3d(), { makeGeos, styleFor } = ctx.__test, G = makeGeos(ctx.THREE), st = styleFor('', null);
  for (const t of 'pnbrqk') assert.ok(G.get(t, st).body.attributes.position.array.every(Number.isFinite), t);
  const holo = KITS.kits.filter(k => !styleFor(k.id, k).solidMat).map(k => k.id);
  assert.ok(holo.length >= 1 && holo.length <= 3 && !holo.includes('classic'), 'holographic kits: ' + holo.join(', '));
});

test('the Dinosaurs kit has a dinosaur for every piece', () => {
  const d = KITS.kitMap.dinosaurs;
  assert.deepEqual(Object.keys(d.dinos).sort(), ['b', 'k', 'n', 'p', 'q', 'r']);
  assert.equal(d.dinos.k, 'Tyrannosaurus rex');
  assert.equal(typeof KITS.drawDino, 'function');
});
