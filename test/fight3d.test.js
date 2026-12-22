// The boxing match beside the board (site/motion3d.js, site/fight3d.js): the recorded moves load, every blow lands on
// its mark and on time, nobody turns to NaN, and the match can only watch the chess game, never touch it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = path.join(__dirname, '..', 'site');

function sandbox(){
  // a browser stand-in, enough for the glTF loader to parse the model files (no images are decoded)
  const fakeCtx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const img = () => { const L = {}; return { width: 1, height: 1, style: {}, getContext: fakeCtx, addEventListener(t, f){ L[t] = f; }, removeEventListener(){}, set src(v){ setTimeout(() => L.error && L.error({}), 0); } }; };
  const document = { createElement: img, createElementNS: img };
  class Image { set src(v){ setTimeout(() => { this.height = 1; this.onload && this.onload(); }, 0); } }
  const ctx = { console: { log(){}, warn(){}, error(){} }, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Int8Array, Int16Array, Uint8ClampedArray, ArrayBuffer, DataView, TextDecoder, WebAssembly, Array, Object, JSON, Map, Set, WeakMap, Promise, AbortController, setTimeout, document, Image, Blob: class {}, URL: { createObjectURL(){ return ''; }, revokeObjectURL(){} } };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'vendor/SkeletonUtils.js', 'vendor/meshopt_decoder.js', 'avatars.js', 'motion3d.js', 'fight3d.js', 'avatar3d.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), ctx);
  assert.ok(ctx.THREE && ctx.THREE.GLTFLoader && ctx.THREE.SkeletonUtils && ctx.ChessTwoAvatars && ctx.ChessTwoAvatar3D, 'the scripts load as globals');
  return ctx;
}
function parse(ctx, name, dir){
  const buf = fs.readFileSync(path.join(__dirname, '..', 'site', dir || 'avatars3d', name + '.glb'));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const L = new ctx.THREE.GLTFLoader(); L.setMeshoptDecoder(ctx.MeshoptDecoder);
  return new Promise((ok, bad) => L.parse(ab, '', ok, bad));
}
// an avatar for a look, with its model attached the way the page does it
async function avatar(ctx, spec){
  const T = ctx.THREE, A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D;
  const av = A3.build(T, A.sanitize(spec), A);
  const gltf = await parse(ctx, A3.modelFor(av.spec));
  A3.attach(T, av, gltf, av.spec, A, { mat: hex => new T.MeshStandardMaterial({ color: hex }), dispose(){} }, g => g);
  return av;
}
function pack(ctx){ const b = fs.readFileSync(path.join(SITE, 'avatars3d', 'motion.bin')); return ctx.ChessTwoMotion3D.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
// two players in a match, no pictures drawn; run(seconds) plays on and gathers what happened
async function match(a, b){
  const ctx = sandbox(), P = pack(ctx), M = ctx.ChessTwoMotion3D, F = ctx.ChessTwoFight3D.createFight(M), log = [], avs = {};
  for (const [k, spec] of [['near', a], ['far', b]]){ const av = avs[k] = await avatar(ctx, spec); F.set(k, M.createMotor(ctx.THREE, av, P)); }
  let now = 0; F.on(e => log.push(Object.assign({ at: now }, e)));
  const run = (s, each) => { for (let i = 0; i < s * 60; i++){ now += 1 / 60; F.update(1 / 60); if (each) each(); } };
  return { ctx, P, F, log, avs, run, now: () => now, event: (t, d) => F.event(t, d) };
}

test('the recorded moves load, and the pages load the scripts they need', () => {
  const P = pack(sandbox()), names = Object.keys(P.clips);
  for (const n of ['guard', 'bounce', 'jab', 'jab2', 'cross', 'hooks', 'uppercut', 'overhand', 'onetwo', 'body', 'block', 'duck', 'weave', 'point', 'beckon', 'flung', 'sitdown', 'ko', 'getup', 'winjump']) assert.ok(P.clips[n], 'move ' + n + ' (have ' + names.join(' ') + ')');
  for (const n of names){ const c = P.clips[n]; assert.ok(c.dur > .1 && c.dur < 20, n + ' lasts ' + c.dur); for (const h of c.hits || []) assert.ok(h[0] > 0 && h[0] < c.dur, n + ' hits inside the move'); }
  assert.ok(fs.statSync(path.join(SITE, 'avatars3d', 'motion.bin')).size < 500e3, 'the moves stay a small download');
});

test('a capture lands at once: a hit from the side that captured, within a quarter of a second', async () => {
  const m = await match({ body: 'm', tier: 1 }, { skin: 'danny', body: 'm' });
  m.event('start'); m.run(3);
  for (let i = 0; i < 24; i++){
    const by = i % 2 ? 'near' : 'far', t0 = m.now(); m.log.length = 0; m.event('capture', { by, power: 1 + i % 2, streak: 1 }); m.run(2.2);
    const hit = m.log.find(e => e.type === 'hit'); assert.ok(hit, 'capture ' + i + ' has a hit'); assert.equal(hit.by, by, 'thrown by the side that captured'); assert.ok(hit.at - t0 < .25, 'capture ' + i + ' landed after ' + (hit.at - t0).toFixed(2) + ' s');
  }
});

test('fists meet the face or the body they aim at, on every body', async () => {
  let worst = 0;
  for (const [a, b] of [[{ body: 'f', tier: 0 }, { skin: 'magnum' }], [{ skin: 'skin-knight' }, { body: 'nb', tier: 5 }], [{ body: 'm', tier: 3 }, { body: 'f', tier: 4 }]]){
    const m = await match(a, b), v = {}; m.event('start'); m.run(3);
    m.F.on(e => { if (e.type !== 'hit') return; const M = m.F[e.by].M; let d = 9; for (const h of ['hand_l', 'hand_r']){ M.point(h, v); d = Math.min(d, Math.hypot(v.x - e.x, v.y - e.y, v.z - e.z)); } worst = Math.max(worst, d); });
    for (let i = 0; i < 8; i++){ m.event('capture', { by: i % 2 ? 'near' : 'far', power: 1 + i % 4 }); m.run(3.5); }
  }
  assert.ok(worst < .19, 'the furthest fist was ' + worst.toFixed(3) + ' from its mark (a glove is about .09 across the knuckles)');
});

test('a long wild match stays finite, on the floor and apart', async () => {
  const m = await match({ body: 'nb', tier: 0 }, { skin: 'checkcaru' }); let low = 9, near = 9, far = 0;
  m.event('start'); let i = 0;
  const check = () => { const a = m.F.near.M, b = m.F.far.M, v = {}; for (const M of [a, b]) for (const n of ['pelvis', 'head', 'hand_l', 'foot_r']){ M.point(n, v); assert.ok(Number.isFinite(v.x + v.y + v.z), n + ' is a number'); low = Math.min(low, v.y); far = Math.max(far, Math.hypot(v.x, v.z)); } if (!['near', 'far'].some(k => ['fall', 'floor', 'getup'].includes(m.F[k].state))) near = Math.min(near, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); };
  for (; i < 60; i++){ m.event(['capture', 'launch', 'check', 'capture', 'emote'][i % 5], { by: i % 3 ? 'near' : 'far', power: 1 + i % 5, streak: 1 + i % 4, eta: i % 2 ? .5 : undefined, name: 'dance' }); m.run(.15 + (i * 7 % 11) / 6, check); }
  m.event('over', { winner: 'far' }); m.run(8, check); m.event('start'); m.run(3, check);
  assert.ok(low > -.12, 'nobody sinks through the floor: ' + low.toFixed(3)); assert.ok(near > .15, 'never inside each other: ' + near.toFixed(3)); assert.ok(far < 2.2, 'nobody leaves the ring: ' + far.toFixed(2));
});

test('a knockdown for a big capture, and the loser stays down when the game is over', async () => {
  const m = await match({ body: 'm', tier: 2 }, { body: 'f', tier: 2 }); m.event('start'); m.run(3);
  assert.ok(m.log.some(e => e.type === 'start'), 'the start is announced, for the bell'); m.event('check', { by: 'far' }); assert.ok(m.log.some(e => e.type === 'check' && e.by === 'far')); m.run(2);
  m.event('capture', { by: 'near', power: 4 }); m.run(4); assert.ok(m.log.some(e => e.type === 'fall' && e.by === 'far'), 'a queen falls hard'); m.run(3); assert.ok(!['floor', 'fall'].includes(m.F.far.state), 'and gets up again');
  m.event('over', { winner: 'far' }); assert.ok(m.log.some(e => e.type === 'over' && e.by === 'far'), 'and the end, for the crowd'); m.run(7); assert.equal(m.F.near.state, 'floor'); assert.equal(m.F.far.state, 'party');
});

test('the match only watches: no engine calls or writes to pieces from the game page hooks', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'chess-two', 'index.html'), 'utf8');
  const cut = html.slice(html.indexOf('function fightTick(){'), html.indexOf('// the avatars for the 3D board: the boxing ring')); assert.ok(cut.length > 500);
  assert.doesNotMatch(cut, /\b(st|G|P)\.[\w.]+\s*(=[^=]|\+\+|--|\+=|-=)/, 'nothing in the game state is assigned'); assert.doesNotMatch(cut, /\b[pq]\.\w+\s*(=[^=]|\+\+|--|\+=|-=)/, 'nor on a piece'); assert.doesNotMatch(cut, /G\.(launch|act|tick|step|setup|start)\w*\(/, 'no moves are made');
  for (const f of ['motion3d.js', 'fight3d.js', 'arena3d.js']) assert.doesNotMatch(fs.readFileSync(path.join(SITE, f), 'utf8'), /ChessTwoEngine|ChessTwo\.G\b/, f + ' does not know the engine');
});
