// The private side game's animal voices (zoo/voices.js): every kind has its own, at every age, for hello, happy and needing help;
// all soft, low, short and equally loud; and playing one is safe at any moment and never piles up.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..'), Z = require('../zoo/sim.js'), src = f => fs.readFileSync(path.join(ROOT, 'zoo', f), 'utf8');
// ZooSim is there on the page: names of mixes are read from it
function load(extra = {}){ const w = Object.assign({ ZooSim: Z }, extra); new Function('self', 'module', src('voices.js'))(w, undefined); return w; }
const V = load().ZooVoice, R = V.RATE, IDS = Z.SPECIES.map(s => s.id);

// how much of a sound lies above some notes, by a plain Fourier transform over windows of 1024
function share(x, cuts){
  const N = 1024, P = new Float64Array(N / 2);
  for (let o = 0; o + N <= x.length; o += N){
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++){ let j = 0; for (let b = 0; b < 10; b++) j |= (i >> b & 1) << 9 - b; re[j] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); }
    for (let s = 2; s <= N; s *= 2) for (let k = 0; k < N; k += s) for (let i = 0; i < s / 2; i++){ const a = -2 * Math.PI * i / s, c = Math.cos(a), d = Math.sin(a), p = k + i, q = p + s / 2, r = re[q] * c - im[q] * d, t = re[q] * d + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - t; re[p] += r; im[p] += t; }
    for (let i = 0; i < N / 2; i++) P[i] += re[i] ** 2 + im[i] ** 2;
  }
  const all = P.reduce((a, b) => a + b, 0); return cuts.map(c => P.reduce((a, p, i) => a + (i * R / N > c ? p : 0), 0) / all);
}
const loudest = x => { const w = Math.floor(0.3 * R); let s = 0, top = 0; for (let i = 0; i < x.length; i++){ s += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0); top = Math.max(top, s); } return Math.sqrt(top / w); };

test('every kind of animal has a voice of its own, and the file is sent to the page', () => {
  assert.deepEqual(Object.keys(V.SOUND).sort(), IDS.slice().sort());
  assert.equal(new Set(IDS.map(id => V.SOUND[id].says)).size, IDS.length);
  assert.match(fs.readFileSync(path.join(ROOT, 'server', 'zoo.js'), 'utf8'), /'voices\.js': JS/); assert.ok(src('index.html').includes('/zoo/voices.js'));
  for (const stage of [0, 1, 2]) for (const kind of V.KINDS){ const seen = new Map(); for (const id of IDS){ const k = Buffer.from(V.render(id, stage, kind).buffer).toString('base64').slice(0, 9000); assert.ok(!seen.has(k), `${id} and ${seen.get(k)} say the same ${kind}`); seen.set(k, id); } }
});

test('soft, low, short, no click at either end, and about equally loud', () => {
  for (const id of IDS) for (const stage of [0, 1, 2]) for (const kind of V.KINDS){
    const x = V.render(id, stage, kind), where = [id, stage, kind].join(' '), sec = x.length / R, [hi, top] = share(x, [2000, 3200]);
    assert.ok(sec > 0.2 && sec < 1.4, where + ' lasts ' + sec);
    let peak = 0, jump = 0; for (let i = 0; i < x.length; i++){ assert.ok(Number.isFinite(x[i])); peak = Math.max(peak, Math.abs(x[i])); if (i) jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); }
    assert.ok(peak <= 0.401 && peak > 0.05, where + ' peak ' + peak); assert.ok(jump < 0.3, where + ' jumps ' + jump);
    assert.ok(Math.abs(x[0]) < 1e-3 && Math.abs(x[x.length - 1]) < 1e-3, where + ' ends');
    assert.ok(hi < 0.09, `${where}: ${hi} above 2 kHz`); assert.ok(top < 0.002, `${where}: ${top} above 3.2 kHz`);
    const l = loudest(x); assert.ok(l > 0.05 && l < 0.15, where + ' loudness ' + l);
  }
});

test('the sound rule: no note above 900 Hz or sliding far up, need sounds end lower than they start', () => {
  for (const id of IDS){
    const s = V.SOUND[id];
    for (const v of [s, Object.assign({}, s, s.chick)]) for (const kind of V.KINDS) for (const e of v[kind]) if (typeof e[0] === 'number'){
      assert.ok(v.hi * 2 ** (Math.max(...e[2]) / 12) <= 960, id); for (let i = 1; i < e[2].length; i++) assert.ok(e[2][i] - e[2][i - 1] <= 5, id + ' ' + kind + ' slides up too far');
    }
    const notes = s.need.filter(e => typeof e[0] === 'number'); assert.ok(notes[notes.length - 1][2].at(-1) < notes[0][2][0], id + ' asks for help by falling');
    assert.ok(s.hi > s.lo, id + ': babies are higher');
  }
  assert.doesNotMatch(src('voices.js'), /createOscillator|'(square|sawtooth|triangle)'/);
});

test('the same sound every time it is asked for the same way, and three ways to say each thing', () => {
  for (const id of ['otter', 'hedgehog']){ assert.deepEqual(V.render(id, 0, 'hello', 1), V.render(id, 0, 'hello', 1)); assert.notDeepEqual(V.render(id, 0, 'hello', 1), V.render(id, 0, 'hello', 2)); }
});

test('a mix sounds like both of its parents, whatever they are', () => {
  const g = (a, b, n = '') => Z.hybridGenes(Z.speciesGenes(a, 'a'), Z.speciesGenes(b, 'b'), 'egg' + n);
  for (let i = 0; i < IDS.length; i++) for (const j of [(i + 1) % IDS.length, (i + 17) % IDS.length]) for (const kind of V.KINDS){
    const m = g(IDS[i], IDS[j]), x = V.render(m, 0, kind); assert.ok(x.length / R > 0.12 && x.length / R < 1.6 && x.every(Number.isFinite), IDS[i] + ' ' + IDS[j]);
    assert.notDeepEqual(x, V.render(IDS[i], 0, kind)); assert.notDeepEqual(x, V.render(IDS[j], 0, kind));
  }
  const deep = Z.hybridGenes(g('otter', 'owl', 1), g('lion', 'frog', 2), 'deep'); assert.ok(V.render(deep, 2, 'happy').length > 2000);
  for (const odd of [{}, { sp: 'constructor', kind: ['constructor'] }, { sp: 'hybrid', kind: ['owl', 'nobody'] }]) assert.ok(V.render(odd, 1, 'need').length > 2000);
});

// a stand-in for the page's sound
function page(){
  const log = [], ctx = { currentTime: 0, createBuffer: (c, n) => ({ n, getChannelData: () => new Float32Array(n) }), createStereoPanner: () => ({ pan: {}, connect(){} }),
    createGain: () => ({ gain: { value: 1, cancelScheduledValues(){}, setTargetAtTime(v){ this.value = v; } }, connect(){}, disconnect(){} }), createBufferSource(){ const s = { playbackRate: {}, connect(g){ this.g = g; }, start(t){ this.t = t; log.push(this); }, stop(t){ this.end = t; } }; return s; } };
  let clock = 0, muted = false, open = true; const document = { hidden: false };
  const w = load({ document, performance: { now: () => clock * 1000 }, ZooMusic: { muted: () => muted, voices: () => open ? { ctx, out: {} } : null } }); w.performance = { now: () => clock * 1000 };
  new Function('self', 'module', 'performance', src('voices.js'))(w, undefined, w.performance);
  return { V: w.ZooVoice, log, document, at: t => { clock = ctx.currentTime = t; }, mute: v => { muted = v; }, open: v => { open = v; } };
}
const pet = (id, over) => Object.assign({ id, stage: 0, genes: Z.speciesGenes('otter', 'x'), sp: 'otter', food: 80, joy: 80, clean: 80, health: 100 }, over);

test('playing is safe at any moment: before a tap, muted, hidden, with nothing or nonsense', () => {
  const p = page(); p.open(false); assert.equal(p.V.play(pet(1)), false); p.open(true); p.mute(true); assert.equal(p.V.play(pet(1)), false); p.mute(false);
  p.document.hidden = true; assert.equal(p.V.play(pet(1)), false); p.document.hidden = false;
  for (const x of [null, undefined, 0]) assert.equal(p.V.play(x, 'hello'), false); assert.equal(p.V.play(pet(1), 'roar'), false); assert.equal(p.log.length, 0);
  assert.equal(p.V.play(pet(1), 'hello'), true); assert.equal(p.log.length, 1);
  assert.equal(load().ZooVoice.play(pet(1)), false, 'no music at all');
});

test('no pile-up: one voice at a time, one answer to a tap, an answer to every later tap', () => {
  const p = page(); p.at(1); assert.equal(p.V.tap(pet(1)), true); assert.equal(p.V.play(pet(1), 'hello'), false); assert.equal(p.V.greet(pet(1)), false);
  p.at(1.3); assert.equal(p.V.play(pet(2), 'happy'), true); assert.ok(p.log[0].end < 1.6, 'the first makes room');
  p.at(3); assert.equal(p.V.tap(pet(1)), true); for (let i = 0; i < 50; i++) p.V.play(pet(100 + i)); assert.equal(p.log.length, 3);
  p.at(5); assert.equal(p.V.tap(pet(3, { food: 5 })), true); assert.ok(p.V.needy(pet(3, { food: 5 })) && !p.V.needy(pet(4)));
});

test('now and then one calls by itself: rarely, whoever needs something first, never one that sleeps or is out of sight', () => {
  const p = page(), all = [pet(1), pet(2, { food: 5 }), pet(3)]; let asked = 0;
  for (let t = 1; t < 300; t += 0.05){ p.at(t); p.V.around(all, a => { asked++; return a.id === 3 ? null : 0.5; }); }
  assert.ok(p.log.length >= 9 && p.log.length <= 22, String(p.log.length)); assert.ok(asked < 100, 'cheap'); assert.ok(p.log.every(s => s.g.gain.value <= 0.6));
  const q = page(); for (let t = 1; t < 200; t += 0.1){ q.at(t); q.V.around(all, () => null); } assert.equal(q.log.length, 0);
});

test('what it says after being cared for, and a new arrival says hello', () => {
  const p = page(), S = { animals: [pet(1), pet(7)] }; p.at(1);
  assert.equal(p.V.after({ type: 'feed', id: 1 }, { said: 'yum', state: S }), true); p.at(3); assert.equal(p.V.after({ type: 'adopt', rescue: 0 }, { said: 'love', state: S }), true);
  p.at(5); assert.equal(p.V.after({ type: 'buy', item: 'rug' }, { state: S }), false); assert.equal(p.V.after({ type: 'name', id: 1 }, { state: S }), false); assert.equal(p.log.length, 2);
});
