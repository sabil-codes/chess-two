const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DIR = path.join(__dirname, '..', 'zoo'), Z = require('../zoo/sim.js');
// the pretend browser of test/zoo-page.test.js, read from there: its tests take their own time in their own file
const PAGE = fs.readFileSync(path.join(__dirname, 'zoo-page.test.js'), 'utf8'), { browser, PLACES, OLD } = new Function('require', '__dirname', 'fs', 'path', 'vm', 'DIR', 'Z', PAGE.slice(PAGE.indexOf('const HTML ='), PAGE.indexOf('\nfor (const name of [')).replace(/^const LOOKS.*$/m, '') + '\nreturn { browser, PLACES, OLD };')(require, __dirname, fs, path, vm, DIR, Z);

const PLACE = require('../zoo/places.js');
// the livelier zoo (zoo/world-play.js, zoo/living-play.js): everything the animals start by themselves and together, every corner touched, in every
// place, by day, by night and in the rain; and nothing of it is saved, stands in the way, or is left with less movement asked for
for (const [name, date] of [['winter noon', new Date(2026, 11, 29, 12)], ['a spring night', new Date(2026, 3, 3, 23)], ['summer', new Date(2026, 6, 4, 15)], ['rain', null]]) test(`life in the zoo, ${name}: every game, every corner, and the save stays as it was`, async () => {
  let t0 = +date; if (!date) for (t0 = new Date(2026, 5, 1, 12).getTime(); PLACE.weather(t0) !== 'rain' || new Date(t0).getHours() < 9 || new Date(t0).getHours() > 16; t0 += 3600e3);
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); if (s.first) s.first.on = false; s.last = t0; s.story.done = Z.ARCS.map(a => a.id); while (s.animals.length < 6) s.animals.push(Object.assign(JSON.parse(JSON.stringify(s.animals[0])), { id: s.nextId++ }));
  const b = browser(s, t0); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 90 && (i < 8 || b.win.ZooScenes.active()); i++){ if (b.win.ZooScenes.active()) b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const G = b.win.ZooGame, S = G.state(), Y = b.win.ZooPlay, V = b.win.ZooLivingView.live, L = V.play, done = new Set(), loud = []; G.close(); b.win.ZooMusic.note = (n, d, v) => { loud.push([n, v]); };
  for (const v of PLACES){
    for (const a of S.animals) Object.assign(a, { where: v, sick: false, health: 100, food: 80, joy: 80, clean: 80, nap: 0, rest: 90 }); G.go(v); for (let i = 0; i < 60 && (i < 6 || b.win.ZooScenes.active()); i++){ if (b.win.ZooScenes.active()) b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); } G.close(); const was = JSON.stringify(S), list = v === 'house' ? [] : Y.corners(v), m = v === 'house' ? null : PLACE.mapOf(v);
    for (const q of list) if (!['door', 'box'].includes(q.k)) for (let i = 0; i < q.w; i++) for (let j = 0; j < q.h; j++){ assert.ok(!m.solid(q.x + i, q.y + j), `${v}: ${q.k} stands on free ground`); assert.ok(!PLACE.outAt(S, v).some(p => { const d = PLACE.BY_OUT[p.item]; return q.x + i >= p.x && q.x + i < p.x + d.w && q.y + j >= p.y && q.y + j < p.y + d.h; }), `${v}: ${q.k} is not on something of hers`); }
    if (v !== 'house' && v !== 'nursery' && v !== 'greenhouse') assert.ok(list.length >= 3, v + ' has its corners');
    for (const a of S.animals) V.pet(a.id).up = 1e9; // nobody asleep
    for (const k of [...Object.keys(L.SOLO), 'ball', 'corner']) for (const a of S.animals.slice(0, 3)) if (L.start(a.id, k)) { done.add(k); b.step(30, 50); break; }
    for (const k of Object.keys(L.BAND)){ for (const a of S.animals){ const p = V.pet(a.id); p.act = p.path = null; p.up = 0; } for (let i = 0; i < 6; i++) if (L.BAND[k]((b.step(1, 50), b.win.performance.now() / 1000))){ done.add(k); b.step(150, 50); break; } }
    for (const q of v === 'house' ? [] : Y.ready(v)) { const a = S.animals[0], p = V.pet(a.id); for (const o of S.animals){ const r = V.pet(o.id); r.act = r.path = null; if (o !== a){ r.x = 8; r.y = 8; } } for (let i = 0; i < 4; i++) if (L.use(a, p, q, 90)) { done.add(q.k); b.step(120, 50); break; } else b.step(1); }
    for (const q of list) for (let i = 0; i < 3; i++){ G.me.path = []; b.win.setTimeout = f => { f(); return 0; }; Y.tap(q.k === 'shells' ? q.px - 26 + i * 26 : q.px, q.py - (q.k === 'clock' || q.k === 'mushroom' || q.k === 'deer' || q.k === 'sunflower' ? 12 : 4), v); b.win.setTimeout = () => 0; b.step(12, 50); }
    if (v === 'beach') Y.sea(); if (v === 'meadow') assert.ok(Y.tap(11 * 16, 9 * 16, v), 'a lantern on the pond'); b.step(40, 50); await b.settle(); assert.ok(JSON.stringify(S) === was, v + ': nothing of it is saved');
  }
  for (const k of ['zoom', 'gift', 'sniff', 'sing', 'peek', 'along', 'dance', 'parade', 'leapfrog', 'toss', 'build', 'nest', 'shells', 'mushroom', 'door', 'clock', 'sunflower', 'box', 'lamp']) assert.ok(done.has(k), k + ' was seen somewhere: ' + [...done]); if (name === 'summer') for (const k of ['kite', 'hunt', 'ball', 'heap', 'bubbles']) assert.ok(done.has(k), k); if (name === 'rain') assert.ok(done.has('puddle'));
  assert.ok(loud.length > 20); for (const [n, v] of loud){ assert.ok(v <= 0.1, n + ' is soft'); assert.ok(!/^([6-9]|B5)/.test(n.slice(-1) + '') && !/[67]$/.test(n), n + ' is not high'); }
  // less movement: they walk and sit, and nothing leaps about by itself
  b.win.ZooSettings.calm = () => true; G.go('yard'); b.step(400, 50); assert.equal(L.special() <= 3, true); for (const a of S.animals){ const x = V.pet(a.id).act; assert.ok(!x || !['zoom', 'dance', 'parade', 'leapfrog', 'kite', 'toss', 'build'].includes(x.k), x && x.k); }
  await b.settle(); assert.deepEqual(b.bad, []);
});
test('standing animals breathe, without a new picture, and rest with less movement', async () => {
  const t0 = new Date(2026, 6, 4, 12).getTime(), s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); if (s.first) s.first.on = false; s.last = t0;
  const b = browser(s, t0); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 90 && (i < 8 || b.win.ZooScenes.active()); i++){ if (b.win.ZooScenes.active()) b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const D = b.win.ZooHD, put = D.put, low = new Set(); D.put = (...a) => { low.add(a[6] || 0); return put(...a); }; b.win.ZooGame.close(); b.step(160, 50); assert.ok(low.has(0) && [...low].some(v => v > 0.5 && v < 1), 'in and out: ' + [...low]);
  b.win.ZooSettings.calm = () => true; b.step(2, 50); low.clear(); b.step(160, 50); assert.deepEqual([...low], [0]); assert.deepEqual(b.bad, []);
});
