// The story films' camera, finishing pass and figurines, without a browser: the site's own Three.js (r188) runs in Node
// for the maths, and painted textures go to a canvas that draws nothing. Everything here is deterministic.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, ...f.split('/')), 'utf8');

// a window just big enough for the story's scripts
let reduce = false;
const ctx2d = new Proxy({}, { get: (t, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });
const sandbox = { console, Math, Date, JSON, Float32Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int32Array, Int8Array, Int16Array, Float64Array, ArrayBuffer, DataView, Map, Set, WeakMap, Promise, Symbol, Proxy, Reflect, Object, Array, Number, String, Boolean, Error, TypeError, RegExp, parseFloat, parseInt, isFinite, isNaN,
  setTimeout: () => 0, clearTimeout(){}, performance: { now: () => 0 }, matchMedia: q => ({ matches: /reduce/.test(q) ? reduce : false }), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
  document: { createElement: () => ({ width: 2, height: 2, style: {}, getContext: () => ctx2d }), createElementNS: () => ({ width: 2, height: 2, style: {}, getContext: () => ctx2d }) }, navigator: { userAgent: 'test' } };
sandbox.window = sandbox.globalThis = sandbox.self = sandbox;
vm.createContext(sandbox);
for (const f of ['site/vendor/three.min.js', 'site/content-pack.js', 'site/story.js', 'site/story/stage.js', 'site/story/kit.js', 'site/story/figures.js', 'site/story/film.js']) vm.runInContext(read(f), sandbox, { filename: f });
const T = sandbox.THREE, P = sandbox.SquarelessStory.pack();
const K = sandbox.SqKit.make(T, {}), figs = sandbox.SqFigures.make(K);
const dissolves = [];
const S = { look: {}, env: null, dissolve: s => dissolves.push(s), render(){}, renderer: { domElement: { clientWidth: 1280, clientHeight: 720 } } };
const film = sandbox.SqFilm.create({ T, S, K, figs, pcs: {}, sets: {}, ui: {} });
// a table with two figures, as film.js stages them
function stage(){ const A = {}; const put = (id, spec, x, z, ry, s, y) => { const f = figs.build(spec); f.root.position.set(x, y || 0, z); f.root.rotation.y = ry; if (s) f.root.scale.setScalar(s); f.root.updateMatrixWorld(true); f.home = { x, z, ry }; A[id] = f; };
  put('pada', P.figures.pada, -.36, .27, .5, .3, .42); put('mahout', P.figures.mahout, .86, -.04, -1.12); put('player', P.figures.player, -.92, -.1, 1.15); return { th: .42, A }; }
const NAMES = ['crane', 'reveal', 'wide', 'two', 'close', 'medium', 'ots', 'reverse', 'pada', 'padalow', 'board', 'boardlow', 'top', 'low', 'orbit', 'sky', 'back', 'pull'];

test('every camera the scenes or the director name exists and gives a finite shot', () => {
  const g = stage(), src = read('site/story/film.js');
  const named = new Set(NAMES); for (const id in P.scenes) for (const sc of P.scenes[id]) for (const l of sc.lines) if (l.cam) named.add(l.cam);
  for (const n of named){ assert.ok(src.includes(`case '${n}'`), 'camera ' + n);
    for (const who of ['mahout', 'pada', 'player']){ const q = film.shot(n, g, who, 1); assert.equal(q.length, 5, n);
      for (let i = 0; i < 4; i++) for (const k of ['x', 'y', 'z']) assert.ok(Number.isFinite(q[i][k]), `${n} ${who} ${i}${k}`); assert.ok(q[4] > 10 && q[4] < 60, n + ' lens'); } }
});

test('a close-up leaves room for a tall hat', () => {
  const g = stage(), f = g.A.mahout, e = f.eye(), q = film.shot('close', g, 'mahout', 1), top = new T.Box3().setFromObject(f.head).max.y;
  // the hat's top must fall inside the picture above the letterbox: angle above the aim less than about 80% of half the lens
  const cam = q[2], aim = q[3], d = aim.clone().sub(cam), up = Math.atan2(top - cam.y, Math.hypot(e.x - cam.x, e.z - cam.z)) - Math.atan2(d.y, Math.hypot(d.x, d.z));
  assert.ok(up < q[4] / 2 * Math.PI / 180 * .8, 'hat in frame: ' + up.toFixed(3));
});

test('the director never picks the same angle twice in a row by itself', () => {
  for (const id in P.scenes) for (const sc of P.scenes[id]){ let last, n = 0;
    sc.lines.forEach((l, li) => { const name = l.cam || film.autoCam(l, n, li, sc, last); if (!l.cam && li > 0) assert.notEqual(name, last, `${sc.id} line ${li}`); last = name; n++; }); }
});

test('shots glide instead of jump-cutting, dissolve on a change of scale, and hold still with reduced motion', () => {
  const g = stage(), c = { g, n: 1, camOn: true, aim: new T.Vector3(), shot: null };
  const set = sh => { c.shot = sh; film.cam.position.copy(sh.s[2]); c.aim.copy(sh.s[3]); };
  set(film.plan(c, 'close', 'mahout', 'mahout', 3)); dissolves.length = 0;
  const same = film.plan(c, 'close', 'mahout', 'mahout', 3); assert.equal(same.mode, 'glide', 'the same framing again moves there'); assert.equal(dissolves.length, 0);
  set(film.plan(c, 'close', 'mahout', 'mahout', 3)); const wide = film.plan(c, 'wide', 'mahout', 'narrator', 3); assert.equal(wide.mode, 'cut'); assert.ok(dissolves.pop() >= .5, 'close to wide dissolves');
  set(film.plan(c, 'close', 'mahout', 'mahout', 3)); const rev = film.plan(c, 'reverse', 'player', 'player', 3); assert.equal(rev.mode, 'cut'); assert.ok(dissolves.pop() < .3, 'face to face is a soft cut');
  reduce = true; try {
    set(film.plan(c, 'close', 'mahout', 'mahout', 3));
    for (const n of NAMES){ const sh = film.plan(c, n, 'mahout', 'mahout', 3); assert.notEqual(sh.mode, 'glide', n); assert.equal(sh.s[0].distanceTo(sh.s[2]), 0, n + ': no travel'); assert.equal(sh.s[1].distanceTo(sh.s[3]), 0, n + ': no pan'); }
  } finally { reduce = false; }
});

test('the finishing pass is WebGL 1 GLSL whose uniforms are all given', () => {
  const St = sandbox.SqStage, src = read('site/story/stage.js');
  for (const k of ['FIN', 'MIX', 'PRE', 'DVS', 'DFS']){ const g = St[k]; assert.equal(typeof g, 'string', k);
    assert.equal((g.match(/\{/g) || []).length, (g.match(/\}/g) || []).length, k + ' braces'); assert.equal((g.match(/\(/g) || []).length, (g.match(/\)/g) || []).length, k + ' brackets');
    assert.doesNotMatch(g, /\btexture\(|\bout vec4|\bin vec|#version/, k + ' stays GLSL ES 1'); assert.match(g, /void main\(\)/, k); }
  const names = St.FIN.match(/uniform [a-z0-9]+ ([^;]+);/g).flatMap(u => u.replace(/uniform [a-z0-9]+ /, '').replace(';', '').split(','));
  const fin = src.slice(src.indexOf('var fin = mk(FIN'), src.indexOf('var mix = mk(MIX'));
  for (const n of names) assert.match(fin, new RegExp('\\b' + n + ': \\{ value'), 'uniform ' + n + ' has a value');
  assert.match(St.FIN, /for\(int i=0;i<8;i\+\+\)/, 'loops have fixed bounds');
});

test('low graphics and weak devices skip the depth picture; a dissolve never runs there', () => {
  const src = read('site/story/stage.js');
  assert.match(src, /deep = opts\.deep !== undefined \? !!opts\.deep : opts\.low !== true && !weak/);
  assert.match(src, /if \(deep && root\.C2LITE\)\{ deep = S\.deep = false;/, 'low graphics coming on drops it at once');
  assert.match(src, /S\.dissolve = function\(sec\)\{ if \(!out/, 'no buffers to dissolve without full graphics');
  assert.match(src, /if \(deep\)\{ c4 = rt/, 'the extra pictures are made only for full graphics');
});

test('figurines blink at uneven times, look with their eyes first and shut their mouths on m and between lines', () => {
  const g = stage(), f = g.A.mahout, eye = f.head.children.find(c => c.userData.pupil); let t = 0; const dt = 1 / 30, shut = [];
  for (let i = 0; i < 30 * 40; i++){ t += dt; f.update(t, dt); if (eye.scale.y < .3 && (!shut.length || t - shut[shut.length - 1] > .3)) shut.push(t); }
  assert.ok(shut.length >= 6 && shut.length <= 30, 'blinks in 40 s: ' + shut.length);
  const gaps = shut.slice(1).map((v, i) => v - shut[i]); assert.ok(Math.max(...gaps) - Math.min(...gaps) > 1, 'not like a metronome');
  // a glance: the pupils turn before the head has finished turning
  f.lookAt(new T.Vector3(3, 1, 3)); f.update(t += dt, dt); f.update(t += dt, dt); const pu = eye.userData.pupil;
  assert.ok(Math.abs(pu.rotation.y) > .02, 'eyes lead: ' + pu.rotation.y.toFixed(3));
  for (let i = 0; i < 90; i++) f.update(t += dt, dt); assert.ok(Math.abs(pu.rotation.y) < .3, 'and settle once the head arrives');
  // talking: the letters of the line drive the mouth; it closes once the voice stops
  const mouth = f.head.children.filter(c => c.isMesh && c.scale.y < .3 && c.scale.z < .5).pop(); assert.ok(mouth, 'a mouth');
  f.talk(60000, 'mmmmmmmmmmmmmmmmmmmmmmmmmmmmmm'); for (let i = 0; i < 20; i++) f.update(t += dt, dt); const onM = mouth.scale.y;
  f.talk(60000, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'); for (let i = 0; i < 20; i++) f.update(t += dt, dt); const onA = mouth.scale.y;
  assert.ok(onA > onM + .3, `open on a (${onA.toFixed(2)}), shut on m (${onM.toFixed(2)})`);
  f.talk(0); for (let i = 0; i < 30; i++) f.update(t += dt, dt); assert.ok(mouth.scale.y < .25, 'closed after the line');
  // listening: a small nod comes within a few seconds
  const other = g.A.player, neck = other.head.parent, range = hear => { let lo = 9, hi = -9; if (hear) other.hear(5); for (let i = 0; i < 150; i++){ other.update(t += dt, dt); lo = Math.min(lo, neck.rotation.x); hi = Math.max(hi, neck.rotation.x); } return hi - lo; };
  other.lookAt(new T.Vector3(.86, 1, -.04)); range(false); const quiet = range(false), heard = range(true);
  assert.ok(heard > quiet + .03, `listeners nod: ${heard.toFixed(3)} against ${quiet.toFixed(3)}`);
});

test('strong computers draw up to twice the CSS pixels; others 1.75, low graphics 1.25, never more than the screen has', () => {
  const cap = sandbox.SqStage.cap;
  assert.equal(cap(3, false, true), 2); assert.equal(cap(2, false, true), 2); assert.equal(cap(3, false, false), 1.75); assert.equal(cap(3, true, true), 1.25);
  assert.equal(cap(1, false, true), 1); assert.equal(cap(undefined, false, false), 1);
  const src = read('site/story/stage.js');
  assert.match(src, /strong = !weak && \(navigator\.hardwareConcurrency \|\| 4\) >= 6 && \(!navigator\.deviceMemory \|\| navigator\.deviceMemory >= 8\)/, 'strong means many cores and plenty of memory');
  assert.match(src, /cap\(root\.devicePixelRatio \|\| 1, low, strong && !root\.C2LITE\) \* scale/, 'slow devices still drop below the cap; low graphics never take the sharp path');
  assert.match(read('site/story/page.js'), /requestAnimationFrame\(frame\); if \(document\.hidden/, 'the film draws on every frame the display offers');
});

test('the finishing pass grades like a print: a contrast curve and calmer saturation, faint grain, glow only from real lights', () => {
  const St = sandbox.SqStage; assert.match(St.FIN, /c\*c\*\(3\.-2\.\*c\),ct\)/, 'contrast curve'); assert.match(St.FIN, /\*sa\*\(1\.-\.32\*smoothstep/, 'the loudest colours are held back most');
  const src = read('site/story/stage.js'); assert.match(src, /smoothstep\(1\.9,4\.4,l\)/, 'only very bright things glow'); assert.match(src, /U\.bl\.value = L\.bloom \* \.42/);
  assert.match(read('site/story/film.js'), /grain: \.014,/, 'grain is faint');
});

test('materials carry a picture of what they are made of; lacquer shows its grain without stripes', () => {
  const plaster = K.mat('#c9ab7a', { bump: 'plaster' }), wood = K.wood('#5b3520'), lac = K.mat('#4a5a7a', { rough: .42, clear: .5, bump: 'wood', bs: .0009, detail: 'paint' }), own = K.mat('', { map: K.tex.planks('#5a3a26', '#4c301f') });
  assert.ok(plaster.map && plaster.map.image, 'plaster has a mottle'); assert.ok(wood.map, 'wood has grain'); assert.ok(lac.map, 'lacquer has faint grain');
  assert.equal(lac.roughnessMap, null, 'no striped sheen on lacquer'); assert.notEqual(plaster.map, wood.map);
  assert.ok(own.map.image, 'a given picture is kept'); assert.ok(K.mat('#888', { rough: .9 }).envMapIntensity < .3, 'matt surfaces barely reflect the room');
  const w = K.window(1, 2, 'pointed', K.mat('#333'), K.mat('#000', { glow: '#fff' })), uv = w.children[0].geometry.attributes.uv; let lo = 9, hi = -9; for (let i = 0; i < uv.count; i++){ lo = Math.min(lo, uv.getX(i), uv.getY(i)); hi = Math.max(hi, uv.getX(i), uv.getY(i)); }
  assert.ok(lo > -.01 && hi < 1.01, 'the glass picture spans the window once');
});

test('figurines have painted upper lids that close with the blink; a sheet of paper does not', () => {
  const lidsOf = f => { let n = 0; f.head.traverse(o => { if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.thetaStart === 0 && o.geometry.parameters.thetaLength < 1) n++; }); return n; };
  for (const id of ['mawardi', 'player', 'pada', 'checkcaru']) assert.equal(lidsOf(figs.build(P.figures[id])), 2, id);
  assert.equal(lidsOf(figs.build({ kind: 'papers' })), 0, 'papers');
  const f = figs.build(P.figures.mawardi), eye = f.head.children.find(c => c.userData.pupil); assert.ok(eye.children.some(c => c.geometry && c.geometry.type === 'SphereGeometry' && c.geometry.parameters.thetaLength < 1), 'the lid rides in the eye, so a blink closes it');
  const body = f.root.children[0].children[0].children.find(c => c.geometry && c.geometry.type === 'LatheGeometry'); assert.equal(body.geometry.type, 'LatheGeometry'); assert.ok(body.material.map && body.material.color.getHex() === 0xffffff, 'a robe is woven cloth: its colour comes from its picture');
});

for (const f of ['site/story/pieces.js', 'site/story/sets.js']) vm.runInContext(read(f), sandbox, { filename: f });
test('every set is lit like a film set, and a stage puts a soft shadow under each figure, the table and every piece', () => {
  const pcs = sandbox.SqPieces.make(K); K.figs = figs; K.pcs = pcs; const sets = sandbox.SqSets.make(K);
  const W = sandbox.SqFilm.create({ T, S, K, figs, pcs, sets, ui: {} });
  for (const id of ['baghdad', 'cafe', 'vault', 'einsiedeln', 'valencia', 'machine1914', 'arena', 'alpine', 'kannauj']){
    const st = sets.build(id, {}); assert.ok(st.poolLight && st.poolLight.isSpotLight && st.poolLight.castShadow, id + ': a lamp over the table throws shadows');
    assert.ok(st.keyLight && st.keyLight.penumbra === 1, id + ': a soft-edged key'); if (st.rimLight) assert.ok(st.rimLight.isSpotLight, id + ': the back light is aimed, not a wash');
    if (st.fill) assert.ok(st.fill.intensity < st.keyLight.intensity, id + ': the fill stays below the key'); }
  const g = W.stage({ set: 'baghdad', opponent: 'mawardi' }, { o: { cast: id => P.figures[id] } });
  for (const id in g.A) assert.ok(g.A[id].root.children.some(c => c.userData.blob), id + ' stands in a soft shadow');
  let pieces = 0, shaded = 0; g.bd.children.forEach(c => { if (c.userData && c.userData.t){ pieces++; if (c.children.some(k => k.userData.blob)) shaded++; } }); assert.equal(pieces, 32); assert.equal(shaded, 32, 'every piece');
  assert.ok(g.eyeL && g.eyeL.isPointLight && g.eyeL.distance > 0, 'a light beside the lens that fades within a few steps');
  const blob = g.A.pada.root.children.find(c => c.userData.blob); assert.ok(blob.material.transparent && !blob.material.depthWrite, 'kept out of the depth picture and the depth buffer');
});
