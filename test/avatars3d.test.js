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
  // a canvas stand-in for the face texture: records nothing, answers everything
  const fakeCtx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: fakeCtx, addEventListener(){} }) };
  const ctx = { console, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Uint8ClampedArray, Array, Object, JSON, Map, Set, WeakMap, document };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['vendor/three.min.js', 'avatars.js', 'avatar3d.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), ctx);
  assert.ok(ctx.THREE && ctx.ChessTwoAvatars && ctx.ChessTwoAvatar3D, 'the scripts load as globals');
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

test('every body, tier, skin and piece of gear builds a light 3D avatar', () => {
  const ctx = sandbox(), T = ctx.THREE, A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D;
  const specs = [];
  for (const b of A.BODIES) for (const t of A.TIERS) for (const hair of A.HAIR) specs.push({ body: b.id, tier: t.id, hair });
  for (const s of A.SKINS) specs.push({ body: 'f', tier: 2, skin: s.id });
  for (const g of A.GEAR) specs.push({ body: 'nb', tier: 1, gear: { [g.slot]: g.id } });
  specs.push({ body: 'm', tier: 5, skin: 'knight', gear: Object.fromEntries(A.SLOTS.map(sl => [sl, A.GEAR.find(g => g.slot === sl).id])) });
  let most = 0;
  for (const sp of specs){
    const av = A3.build(T, A.sanitize(sp), A);
    for (const p of A3.POSES) for (const t of [0, .4, 1.2, 2.3]){ av.pose(p, t, t * 3); assert.ok(finite(av.root), `${JSON.stringify(sp)} pose ${p} at ${t}s`); }
    most = Math.max(most, tris(av.root));
    av.dispose();
  }
  assert.ok(most < 10000, `the heaviest avatar has ${most} triangles (ink outlines included)`);
});

test('the Chud starts everyone off in three body types; tiers unlock by online wins', () => {
  assert.deepEqual(AV.BODIES.map(b => b.id), ['m', 'f', 'nb']);
  assert.equal(AV.TIERS[0].name, 'Chud');
  assert.equal(AV.tierFor(0), 0);
  assert.equal(AV.tierFor(1), 1, 'one online win makes you a Normie');
  for (let i = 1; i < AV.TIERS.length; i++) assert.ok(AV.TIERS[i].wins > AV.TIERS[i - 1].wins);
  assert.equal(AV.sanitize({ tier: 4 }, [], 1).tier, 1, 'no tier above what you have earned');
  assert.ok(AV.TONES.length >= 6 && AV.OPEN_TONES >= 1, 'skin tone is a setting, ready for more');
  // only the open tones can be picked for now; opening more is one number (OPEN_TONES in site/avatars.js)
  assert.equal(AV.sanitize({ tone: AV.TONES[AV.TONES.length - 1].id }).tone, AV.TONES[0].id);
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
