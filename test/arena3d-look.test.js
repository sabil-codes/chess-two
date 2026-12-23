// The boxing ring's look (site/arena3d.js) without a browser: the calls the page uses are all still there, each quality
// level gives up what it should, the dark spots under feet and hips follow the players, and moving the match on makes no
// new objects (a frame that allocates stutters on a phone once the garbage is collected).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = path.join(__dirname, '..', 'site');

function sandbox(){
  // a canvas stand-in good enough for the ring's textures, which are drawn once in code
  const ctx2d = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const el = () => { const L = {}; return { width: 1, height: 1, style: {}, getContext: ctx2d, addEventListener(t, f){ L[t] = f; }, removeEventListener(){}, set src(v){ setTimeout(() => L.error && L.error({}), 0); } }; };
  class Image { set src(v){ setTimeout(() => { this.height = 1; this.onload && this.onload(); }, 0); } }
  const ctx = { console: { log(){}, warn(){}, error(){} }, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Int8Array, Int16Array, Uint8ClampedArray, ArrayBuffer, DataView, TextDecoder, WebAssembly, Array, Object, JSON, Map, Set, WeakMap, Promise, Proxy, Reflect, AbortController, setTimeout, performance, document: { createElement: el, createElementNS: el }, Image, Blob: class {}, URL: { createObjectURL(){ return ''; }, revokeObjectURL(){} } };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'vendor/SkeletonUtils.js', 'vendor/meshopt_decoder.js', 'avatars.js', 'motion3d.js', 'fight3d.js', 'avatar3d.js', 'arena3d.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
  return ctx;
}
async function avatar(ctx, spec){
  const T = ctx.THREE, A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D, av = A3.build(T, A.sanitize(spec), A);
  const buf = fs.readFileSync(path.join(SITE, 'avatars3d', A3.modelFor(av.spec) + '.glb')), L = new T.GLTFLoader(); L.setMeshoptDecoder(ctx.MeshoptDecoder);
  const gltf = await new Promise((ok, bad) => L.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', ok, bad));
  A3.attach(T, av, gltf, av.spec, A, { mat: hex => new T.MeshStandardMaterial({ color: hex }), dispose(){} }, g => g);
  return av;
}
async function ring(quality){
  const ctx = sandbox(), T = ctx.THREE, b = fs.readFileSync(path.join(SITE, 'avatars3d', 'motion.bin'));
  const pack = ctx.ChessTwoMotion3D.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const renderer = { shadowMap: {}, toneMapping: 0, toneMappingExposure: 1 }; // step() never draws, so no WebGL is needed
  const A = ctx.ChessTwoArena3D.createArena(T, renderer, { fight: ctx.ChessTwoFight3D, motion: ctx.ChessTwoMotion3D, pack, quality });
  return { ctx, T, A, renderer, near: await avatar(ctx, { body: 'm', tier: 2 }), far: await avatar(ctx, { skin: 'checkcaru' }) };
}
const spots = A => A.scene.children.filter(m => m.isMesh && m.material && m.material.isMeshBasicMaterial && m.renderOrder === 1);

test('the ring keeps every call the page and the lab use', async () => {
  const { ctx, A } = await ring(3);
  for (const k of ['setSide', 'side', 'render', 'setQuality', 'step', 'dispose']) assert.equal(typeof A[k], 'function', k);
  assert.ok(A.scene.isScene && A.camera.isPerspectiveCamera && A.fight && typeof A.fight.event === 'function', 'scene, camera, fight');
  assert.equal(typeof ctx.ChessTwoArena3D.createArena, 'function'); assert.deepEqual(Object.keys(ctx.ChessTwoArena3D.CORNER).sort(), ['far', 'near']);
});

test('each quality level gives up its share: shadows, their size, the cloth lumps', async () => {
  const { A, renderer } = await ring(3), key = A.scene.children.find(o => o.isSpotLight), floor = A.scene.children[0].children[0];
  assert.ok(renderer.shadowMap.enabled, 'real shadows are on');
  const at = q => { A.setQuality(q); return { q: A.quality, cast: key.castShadow, size: key.shadow.mapSize.x, bump: !!floor.material.bumpMap }; };
  assert.deepEqual(at(3), { q: 3, cast: true, size: 2048, bump: true });
  assert.deepEqual(at(2), { q: 2, cast: true, size: 1024, bump: true });
  assert.deepEqual(at(1), { q: 1, cast: true, size: 1024, bump: false });
  assert.deepEqual(at(0), { q: 0, cast: false, size: 1024, bump: false });
  assert.equal(at(9).q, 3); assert.equal(at(-4).q, 0);
  assert.ok(floor.material.roughnessMap, 'the canvas has its worn, uneven shine at every level');
});

test('dark spots stay under the players, and moving the match on makes no new objects', async () => {
  const { T, A, near, far } = await ring(0);
  assert.ok(A.setSide('near', near) && A.setSide('far', far), 'both players step in');
  A.fight.event('start'); for (let i = 0; i < 180; i++) A.step(1 / 60);
  const on = spots(A).filter(m => m.visible); assert.ok(on.length >= 4, 'feet and hips have their spots: ' + on.length);
  for (const m of on){ assert.ok(m.material.opacity > 0 && m.material.opacity <= 1, 'opacity ' + m.material.opacity); assert.ok(Math.hypot(m.position.x, m.position.z) < 2.2 && Number.isFinite(m.position.x + m.position.z), 'inside the ring'); }
  // count what is built while the match goes on, a blow and a knockdown included (warm up first: the first blow sets things up)
  A.fight.event('capture', { by: 'near', power: 4 }); for (let i = 0; i < 240; i++) A.step(1 / 60);
  let made = 0; const was = {};
  for (const k of ['Vector2', 'Vector3', 'Vector4', 'Color', 'Matrix4', 'Quaternion', 'Euler', 'Mesh', 'BufferGeometry', 'MeshBasicMaterial', 'MeshStandardMaterial']){ was[k] = T[k]; T[k] = new Proxy(was[k], { construct(t, a){ made++; return Reflect.construct(t, a); } }); }
  try { A.fight.event('capture', { by: 'far', power: 2 }); for (let i = 0; i < 240; i++) A.step(1 / 60); } finally { Object.assign(T, was); }
  assert.equal(made, 0, 'objects made while stepping');
  A.setSide('near', null); A.step(1 / 60); assert.ok(spots(A).slice(0, 4).every(m => !m.visible), 'an empty corner leaves no spots'); assert.ok(spots(A).slice(4).some(m => m.visible), 'the other keeps its own');
});
