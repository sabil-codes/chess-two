// What keeps the zoo quick (AGENTS.md, "Quick on a phone"): the animals' pictures come in one at a time, places next door are painted ahead without
// getting in the way, what is painted is kept, and a page full of animals opens before they are all drawn. Runs the zoo's own files on a bare window.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DIR = path.join(__dirname, '..', 'zoo'), Z = require('../zoo/sim.js');

function page(files, more = {}){
  const w = { t: 0, waits: [], made: 0 }, none = () => {};
  class Context { constructor(cv){ this.canvas = cv; } getTransform(){ return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; } getImageData(x, y, W, H){ return { width: W, height: H, data: new Uint8ClampedArray(Math.max(4, W * H * 4)) }; } createImageData(W, H){ return this.getImageData(0, 0, W, H); } }
  for (const k of 'save restore translate rotate scale setTransform beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc arcTo ellipse rect fill stroke clip fillRect clearRect putImageData drawImage'.split(' ')) Context.prototype[k] = none;
  const canvas = () => { const c = { width: 300, height: 150, style: {}, getContext: () => c.g = c.g || new Context(c) }; return c; };
  const win = Object.assign({ document: { createElement: canvas }, Path2D: function (){ return new Proxy({}, { get: (t, k) => k in t ? t[k] : none }); }, performance: { now: () => w.t }, devicePixelRatio: 2, setTimeout: f => w.waits.push(f), console, ZooSim: Z, CanvasRenderingContext2D: Context }, more); win.self = win.window = win; vm.createContext(win);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), win, { filename: f }); return Object.assign(w, { win });
}
const HD = ['hd-pixel.js', 'hd-parts.js', 'hd-face.js', 'hd-wear.js', 'hd.js'], look = (o = {}) => Object.assign({ grid: 64, pose: 'front', mood: 'happy', plain: true }, o);

test('animals: a picture that is not there yet is made after the frame, one a frame, and the old one is shown meanwhile', () => {
  const { win } = page(HD), D = win.ZooHD, g = Z.speciesGenes('otter', 'a'), first = D.soon(g, 0, look()); assert.ok(first, 'the very first one is made at once');
  const n = () => D.stats().kept, had = n(); for (let i = 0; i < 6; i++) assert.equal(D.soon(g, 0, look({ pose: 'side', frame: i }), first), first); assert.equal(n(), had, 'none is made while the frame is drawn'); assert.equal(D.stats().wanted, 6);
  for (let i = 1; i <= 6; i++){ D.work(); assert.equal(n(), had + i, 'one a frame'); } D.work(); assert.equal(n(), had + 6); assert.equal(D.stats().wanted, 0); assert.notEqual(D.soon(g, 0, look({ pose: 'side', frame: 3 }), first), first);
  const later = D.soon(g, 0, look({ mood: 'sad' }), first, true); assert.notEqual(later, first, 'a photo waits for nothing');
  assert.equal(D.soon(g, 0, look({ grid: 76, pose: 'side' }), first).grid, 76, 'one of another size never stands in');
});
test('animals: on a slow device it rests three times as long as a picture takes', () => {
  const w = page(HD), D = w.win.ZooHD, g = Z.speciesGenes('duck', 'a'), first = D.soon(g, 0, look()); let calls = 0; w.win.performance.now = () => { calls++; return w.t += 10; }; // every look at the clock is 10 ms: each picture seems to take that long
  for (let i = 0; i < 8; i++) D.soon(g, 0, look({ pose: 'side', frame: i }), first); const n = () => D.stats().kept, had = n(); w.win.performance.now = () => w.t; let clock = [0, 0, 30, 30]; w.win.performance.now = () => w.t + (clock.length > 1 ? clock.shift() : clock[0]);
  D.work(); assert.equal(n(), had + 1); w.win.performance.now = () => w.t + 60; D.work(); assert.equal(n(), had + 1, 'it rests'); w.win.performance.now = () => w.t + 1000; D.work(); assert.equal(n(), had + 2);
});
test('animals: a blink and a passing mood use what is kept under the face', () => {
  const w = page(HD), D = w.win.ZooHD, H = w.win.ZooHDParts; let ears = 0; const was = H.ears; H.ears = function (...a){ ears++; return was.apply(H, a); };
  const g = Z.speciesGenes('fennec', 'a'); D.canvas(g, 1, 0, look()); assert.equal(ears, 1); D.canvas(g, 1, 0, look({ blink: true })); assert.equal(ears, 1, 'only the face is new'); D.canvas(g, 1, 0, look({ pose: 'side', frame: 2 })); assert.equal(ears, 2);
});
test('a page full of animals: the first are there at once, the rest follow in slices', () => {
  const w = page(HD), D = w.win.ZooHD; w.win.performance.now = () => w.t += 3; const l = []; for (let i = 0; i < 20; i++) l.push(D.pic(Z.speciesGenes('panda', 'p' + i), i % 3, 76, { plain: true }));
  assert.ok(l.every(c => c.width === D.dotsOf(76, {}) && c.style.width), 'each has its size already'); const now = D.stats().kept; assert.ok(now >= 1 && now < 12, 'made at once: ' + now); let turns = 0; while (w.waits.length && turns++ < 60) w.waits.shift()(); assert.ok(turns > 3); assert.equal(w.waits.length, 0); assert.ok(l.every(c => c.g), 'all are painted');
});
test('places next door are painted ahead, only while it is quiet, and a slow one is followed by a long rest', () => {
  const w = page(['crisp.js', 'layers.js']), Y = w.win.ZooLayers; let done = 0, asked = 0; const jobs = () => { asked++; return Array.from({ length: 4 }, () => () => { done++; w.t += 50; }); }, tick = (q, ms = 16) => { w.t += ms; Y.idle(q, 'summer', jobs); };
  w.t = 1000; tick(true); assert.equal(asked, 1); assert.equal(done, 0); tick(true, 200); assert.equal(done, 1); for (let i = 0; i < 50; i++) tick(true); assert.equal(done, 1, 'fifty frames of rest after 50 ms of work'); tick(true, 300); assert.equal(done, 2);
  tick(false, 2000); tick(true); assert.equal(done, 2, 'she has only just stopped walking'); tick(true, 800); tick(true, 2000); assert.equal(done, 4); for (let i = 0; i < 9; i++) tick(true, 2000); assert.equal(done, 4); assert.equal(asked, 1, 'once for each state of things');
  Y.idle(true, 'autumn', () => { asked++; return [() => { throw new Error('no'); }, () => done++]; }); w.t += 3000; assert.doesNotThrow(() => Y.idle(true, 'autumn', jobs)); assert.equal(asked, 2);
});
test('small pictures: when there are too many, those in use stay', () => {
  const { win } = page(['crisp.js']), C = win.ZooCrisp, make = C.make; let made = 0; C.make = () => { made++; return {}; };
  const often = C.kept('often', 4, 4, () => {}); for (let i = 0; i < 5000; i++){ C.kept('k' + i, 4, 4, () => {}); assert.equal(C.kept('often', 4, 4, () => {}), often); } assert.equal(made, 5001); C.make = make;
});
