// The 3D avatars (site/avatar3d.js) and board themes (site/boards.js): every body, tier, skin, piece of gear and
// pose builds with the vendored Three.js in a sandbox (no WebGL needed), stays light, and every board draws.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const AV = require('../site/avatars.js');
const BOARDS = require('../site/boards.js');

function sandbox(){
  // a browser stand-in, enough for the glTF loader to parse the model files (no images are decoded)
  const fakeCtx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const img = () => { const L = {}; return { width: 1, height: 1, style: {}, getContext: fakeCtx, addEventListener(t, f){ L[t] = f; }, removeEventListener(){}, set src(v){ setTimeout(() => L.error && L.error({}), 0); } }; };
  const document = { createElement: img, createElementNS: img };
  class Image { set src(v){ setTimeout(() => { this.height = 1; this.onload && this.onload(); }, 0); } }
  const ctx = { console: { log(){}, warn(){}, error(){} }, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Int8Array, Int16Array, Uint8ClampedArray, ArrayBuffer, DataView, TextDecoder, WebAssembly, Array, Object, JSON, Map, Set, WeakMap, Promise, AbortController, setTimeout, document, Image, Blob: class {}, URL: { createObjectURL(){ return ''; }, revokeObjectURL(){} } };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'vendor/SkeletonUtils.js', 'vendor/meshopt_decoder.js', 'avatars.js', 'avatar3d.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), ctx);
  assert.ok(ctx.THREE && ctx.THREE.GLTFLoader && ctx.THREE.SkeletonUtils && ctx.ChessTwoAvatars && ctx.ChessTwoAvatar3D, 'the scripts load as globals');
  return ctx;
}
function tris(root){
  let n = 0;
  root.traverse(o => { if (o.isMesh && o.geometry){ const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return n;
}
function finite(root){
  let ok = true;
  root.updateMatrixWorld(true);
  root.traverse(o => { for (const v of o.matrixWorld.elements) if (!Number.isFinite(v)) ok = false; });
  return ok;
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
const wp = (av, bone) => { av.root.updateMatrixWorld(true); const v = new av.T.Vector3(); return v.setFromMatrixPosition(av.bones[bone].matrixWorld); };

test('every look has a light model file with the shared skeleton', async () => {
  const ctx = sandbox(), A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D;
  const looks = new Set();
  for (const b of A.BODIES) for (const t of A.TIERS) looks.add(A3.modelFor({ body: b.id, tier: t.id }));
  for (const s of A.SKINS) looks.add(A3.modelFor({ skin: s.id }));
  for (const m of looks) assert.ok(A3.MODELS.includes(m), m + ' is listed');
  for (const m of A3.MODELS){
    const file = path.join(__dirname, '..', 'site', 'avatars3d', m + '.glb');
    assert.ok(fs.existsSync(file), m + '.glb exists');
    assert.ok(fs.statSync(file).size < 2.2e6, m + '.glb is under 2.2 MB');
    const g = await parse(ctx, m), bones = new Set();
    g.scene.traverse(o => { if (o.isBone) bones.add(o.name); });
    for (const b of ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'head', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'])
      assert.ok(bones.has(b), m + ' has the bone ' + b);
    assert.ok(tris(g.scene) < 34000, `${m} has ${tris(g.scene)} triangles`);
  }
});

test('every look, tier, piece of gear and pose stands about one unit tall and stays finite', async () => {
  const ctx = sandbox(), A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D;
  const specs = [];
  for (const b of A.BODIES) for (const t of A.TIERS) specs.push({ body: b.id, tier: t.id });
  for (const s of A.SKINS) specs.push({ body: 'f', tier: 2, skin: s.id });
  for (const g of A.GEAR) specs.push({ body: 'nb', tier: 1, gear: { [g.slot]: g.id } });
  for (const sp of specs){
    const av = await avatar(ctx, sp);
    assert.ok(av.ready, JSON.stringify(sp) + ' is ready');
    const box = ctx.ChessTwoAvatar3D.skinnedBox(ctx.THREE, av.root), h = box.max.y - box.min.y;
    assert.ok(h > .85 && h < 1.4, `${JSON.stringify(sp)} is ${h.toFixed(2)} tall`);
    for (const p of A3.POSES) for (const t of [0, .4, 1.2, 2.3]){ av.pose(p, t, t * 3); assert.ok(finite(av.root), `${JSON.stringify(sp)} pose ${p} at ${t}s`); }
    av.dispose();
  }
});

test('the poses move the real skeleton the right way', async () => {
  const ctx = sandbox();
  const av = await avatar(ctx, { body: 'm', tier: 1 });
  av.baseYaw = 0;
  av.pose('idle', 0, 0);
  const head = wp(av, 'head').y, handIdle = wp(av, 'hand_l').y;
  assert.ok(handIdle < wp(av, 'pelvis').y + .1, 'idle: hands hang down by the hips');
  av.pose('cheer', 1.2, 1.2);
  assert.ok(wp(av, 'hand_l').y > head && wp(av, 'hand_r').y > head, 'cheer: both hands above the head');
  av.pose('wave', 1.2, 1.2);
  assert.ok(wp(av, 'hand_l').y > head - .05, 'wave: the waving hand is up by the head');
  av.pose('point', 1.2, 1.2);
  assert.ok(wp(av, 'hand_l').z > wp(av, 'spine_03').z + .2, 'point: the arm reaches forward (the model faces +z)');
  av.pose('run', 0, .3);
  const a = wp(av, 'foot_l').z; av.pose('run', 0, .3 + Math.PI / 13);
  assert.ok(Math.abs(wp(av, 'foot_l').z - a) > .05, 'run: the feet swing');
  const chud = await avatar(ctx, { body: 'f', tier: 0 });
  chud.baseYaw = 0; chud.pose('idle', 0, 0);
  const hl = wp(chud, 'hand_l'), sp = wp(chud, 'spine_03');
  assert.ok(Math.abs(hl.y - sp.y) < .2 && hl.z > sp.z, 'the Chud hugs itself: hands in front of the chest');
});

test('the Novice starts everyone off in three body types; tiers unlock by online wins', () => {
  assert.deepEqual(AV.BODIES.map(b => b.id), ['m', 'f', 'nb']);
  assert.equal(AV.TIERS[0].name, 'Novice');
  assert.equal(AV.tierFor(0), 0);
  assert.equal(AV.tierFor(1), 1, 'one online win makes you a Club Player');
  for (let i = 1; i < AV.TIERS.length; i++) assert.ok(AV.TIERS[i].wins > AV.TIERS[i - 1].wins);
  assert.equal(AV.sanitize({ tier: 4 }, [], 1).tier, 1, 'no tier above what you have earned');
  assert.ok(AV.TONES.length >= 6 && AV.OPEN_TONES >= 1, 'skin tone is a setting, ready for more');
  // every tone is open to everyone, free; an unknown one falls back to the first
  assert.equal(AV.OPEN_TONES, AV.TONES.length);
  assert.equal(AV.sanitize({ tone: AV.TONES[AV.TONES.length - 1].id }).tone, AV.TONES[AV.TONES.length - 1].id);
  assert.equal(AV.sanitize({ tone: 'plaid' }).tone, AV.TONES[0].id);
});

test('every board theme draws its decor and has 3D colours', () => {
  const calls = { n: 0 };
  const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => { calls.n++; }, set: (t, k, v) => { t[k] = v; return true; } });
  for (const b of BOARDS.BOARDS){
    assert.match(b.felt, /^#[0-9a-f]{6}$/i, b.id); assert.match(b.felt2, /^#[0-9a-f]{6}$/i, b.id);
    if (b.id !== 'classic') assert.ok(b.b3 && b.b3.em && b.b3.br, b.id + ' has 3D colours');
    const before = calls.n;
    if (b.decor) b.decor(ctx, 60, 8);
    if (b.id !== 'classic') assert.ok(calls.n > before, b.id + ' draws something of its own');
  }
});

test('every emote has a 3D pose', () => {
  const ctx = sandbox(), CH = require('../site/characters.js');
  for (const e of CH.EMOTES) assert.ok(ctx.ChessTwoAvatar3D.POSES.includes(e.pose), `emote ${e.id} uses the pose ${e.pose}`);
});

test('the page loads each model itself (XMLHttpRequest, so file:// pages work too) and reports a missing one', async () => {
  const ctx = sandbox(), T = ctx.THREE, A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D, asked = [];
  ctx.XMLHttpRequest = class {
    open(m, url){ this.url = url; asked.push(url); }
    send(){ setTimeout(() => {
      const f = path.join(__dirname, '..', 'site', this.url.replace(/^\//, ''));
      if (!fs.existsSync(f)){ this.status = 404; this.onload(); return; }
      const b = fs.readFileSync(f); this.status = 200; this.response = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); this.onload();
    }, 0); }
  };
  const PAR = { magnum: 1, checkcaru: 1, danny: 1, ray: 1 };
  for (const name of A3.MODELS){
    const [kind, body] = name.split('_');
    const spec = kind === 'chud' ? { body, tier: 0, color: 1 } : kind === 'normie' ? { body, tier: 1 } : PAR[name] ? { skin: name } : { skin: name.slice(5) };
    assert.equal(A3.modelFor(A.sanitize(spec)), name, name + ' is the model for its look');
    const av = A3.build(T, spec, A);
    await av.whenReady;
    assert.ok(av.ready && av.model && !av.failed, name + ' loaded through the page\u2019s own path: ' + (av.failed || ''));
    assert.equal(av.name, name);
    av.dispose();
  }
  assert.ok(asked.every(u => /^\/avatars3d\/([a-z_]+\.glb|motion\.bin)$/.test(u)), 'models (and the recorded motion, fetched beside its reader) come from /avatars3d/');
  // a model file that is missing leaves an empty placeholder that still poses, and says why
  const old = A3.build(T, { skin: 'nosuchskin' }, null); await old.whenReady; assert.ok(old.ready, 'a skin this copy of the site does not know is still a whole player');
  const c2 = sandbox(); c2.XMLHttpRequest = class { open(){} send(){ setTimeout(() => { this.status = 404; this.onload(); }, 0); } };
  const missing = c2.ChessTwoAvatar3D.build(c2.THREE, { body: 'm', tier: 1 }, null);
  await missing.whenReady;
  assert.ok(!missing.ready && !missing.model && /404/.test(missing.failed), 'a missing model is reported: ' + missing.failed);
  missing.pose('cheer', .5, 1);
});

test('phones get a lighter copy of every model, and both copies are compressed and parse', async () => {
  const ctx = sandbox(), A3 = ctx.ChessTwoAvatar3D;
  for (const m of A3.MODELS){
    const big = path.join(__dirname, '..', 'site', 'avatars3d', m + '.glb'), small = path.join(__dirname, '..', 'site', 'avatars3d', 'm', m + '.glb');
    assert.ok(fs.existsSync(small), m + ' has a phone copy');
    assert.ok(fs.statSync(small).size < 800e3, m + ' phone copy is under 800 KB: ' + fs.statSync(small).size);
    assert.ok(fs.statSync(small).size < fs.statSync(big).size, m + ' phone copy is smaller');
    for (const dir of ['avatars3d', 'avatars3d/m']){
      const g = await parse(ctx, m, dir); let bones = 0; g.scene.traverse(o => { if (o.isBone) bones++; });
      assert.ok(bones > 40, m + ' in ' + dir + ' keeps its skeleton');
    }
  }
});

test('(overnight) every model has a face: smile, frown, open and raised brows, driven by poses and by speech', async () => {
  const ctx = sandbox(), A3 = ctx.ChessTwoAvatar3D;
  for (const m of A3.MODELS){
    const g = await parse(ctx, m), names = new Set();
    g.scene.traverse(o => { if (o.morphTargetDictionary) Object.keys(o.morphTargetDictionary).forEach(n => names.add(n)); });
    for (const n of ['smile', 'frown', 'open', 'browsUp']) assert.ok(names.has(n), m + ' has the face key ' + n);
  }
  const av = await avatar(ctx, { skin: 'magnum', body: 'm' });
  assert.equal(av.voiceKey, 'magnum');
  const infl = () => { const o = av.morphs[0]; const d = o.morphTargetDictionary; return Object.fromEntries(Object.keys(d).map(k => [k, o.morphTargetInfluences[d[k]]])); };
  av.pose('cheer', 1, 1); assert.ok(infl().smile > .9, 'cheer smiles');
  av.pose('lose', 1, 9); assert.ok(infl().frown > .9 && infl().smile < .1, 'lose frowns');
  av.pose('idle', 0, 20); assert.ok(infl().smile > .2 && infl().smile < .4 && infl().open === 0, 'a friendly half smile at rest, mouth shut');
});
