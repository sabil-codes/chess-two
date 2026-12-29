// The zoo on an iPhone or iPad (zoo/phone.js, phone.css): what can be known without one. The oldest Safari it is made for is iOS 15.4.
//  - no word of JavaScript or CSS that this Safari lacks, no height in vh alone, a direction for everything that scrolls
//  - how much picture memory every place takes on a small and a large screen
//  - the sound that stays away after a call, larger text in older Safaris, and the page loaded afresh after hours asleep, each on a pretend one
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const DIR = path.join(__dirname, '..', 'zoo'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8'), HTML = read('index.html');
const SCRIPTS = [...HTML.matchAll(/src="\/zoo\/([\w-]+\.js)"/g)].map(m => m[1]), STYLES = [...HTML.matchAll(/href="\/zoo\/([\w-]+\.css)"/g)].map(m => m[1]);

test('phone.js comes before every other script and phone.css after every other style', () => { assert.equal(SCRIPTS[0], 'phone.js'); assert.equal(STYLES[STYLES.length - 1], 'phone.css'); });

// name: what it is and the Safari it came with (MDN browser-compat-data, Dec 2026). A use that is looked for first (x && x.y, typeof) is fine: write it into OK.
const JS = { 'a look behind in a pattern, 16.4': /\(\?<[=!]/, 'the v flag, 17': /\/[a-z]*v[a-z]*\.(?:test|exec)\(/, 'a static block, 16.4': /\bstatic\s*\{/, 'toSorted and its like, 16': /\.(?:toSorted|toReversed|toSpliced)\(/, 'groupBy, 17.4': /\b(?:Object|Map)\.groupBy\(/, 'withResolvers, 17.4': /Promise\.withResolvers/, 'fromAsync, 16.4': /Array\.fromAsync/,
  'map and filter on an iterator, 18.4': /\.(?:values|keys|entries)\(\)\.(?:map|filter|some|every|find|reduce|flatMap|take|drop|toArray|forEach)\(/, 'OffscreenCanvas, 16.4': /new (?:root\.)?OffscreenCanvas/, 'requestIdleCallback, never': /requestIdleCallback\(/, 'AbortSignal.timeout, 16': /AbortSignal\.(?:timeout|any)/, 'isWellFormed, 16.4': /\.(?:isWellFormed|toWellFormed)\(/,
  'filter on a canvas, never': /\.filter = '(?!none)/, 'createConicGradient, 16.1': /createConicGradient/, 'letterSpacing on a canvas': /\b(?:g|ctx)\.letterSpacing/, 'popover, 17': /\.(?:showPopover|togglePopover|hidePopover)\(/, 'checkVisibility, 17.4': /\.checkVisibility\(/, 'vibrate, never': /navigator\.vibrate\(/, 'float math, 26.2': /Math\.sumPrecise/, 'setHTML': /\.setHTML\(/ };
const CSS = { 'a rule in a rule, 16.5': /[{;]\s*&/, 'color-mix, 16.2': /color-mix\(/, 'container queries, 16': /@container/, 'text-wrap, 17.4': /text-wrap/, 'light-dark, 17.5': /light-dark\(/, 'field-sizing, 26.2': /field-sizing/, 'anchors, 26': /anchor\(|position-area/, 'scope, 17.4': /@scope/, 'media by comparison, 16.4': /@media[^{]*\([a-z-]+\s*[<>]/, 'starting-style, 17.5': /@starting-style/, 'subgrid, 16': /subgrid/ };
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
test('nothing the oldest Safari we aim for does not know', () => {
  for (const f of SCRIPTS){ const s = read(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n'); for (const k in JS){ const m = JS[k].exec(s); assert.ok(!m, `${f}: ${k}: ${m && s.slice(m.index - 30, m.index + 40)}`); } }
  for (const f of STYLES){ const s = bare(read(f)); for (const k in CSS){ const m = CSS[k].exec(s); assert.ok(!m, `${f}: ${k}: ${m && s.slice(m.index - 30, m.index + 40)}`); } }
});

const rules = STYLES.flatMap(f => [...bare(read(f)).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ f, who: m[1].trim(), what: m[2] })));
test('a sheet is never taller than what is in view: more than half a screen in vh has dvh beside it', () => {
  for (const { f, who, what } of rules) for (const [, k, v] of what.matchAll(/(?:^|;)\s*(max-height|height|top|bottom)\s*:([^;]*)/g)){ const big = [...v.matchAll(/([\d.]+)vh\b/g)].some(m => +m[1] > 55); if (big) assert.ok(/dvh/.test(v) || new RegExp(k + ':[^;]*dvh').test(what), `${f} ${who}: ${k}:${v}`); }
});
test('a size taken from its own box (cqw, cqh, iOS 16) has one from the screen for an older phone', () => {
  const last = bare(read('phone.css')), older = last.slice(last.indexOf('@supports not (width: 1cqw)')); assert.ok(older.length < last.length);
  for (const { f, who, what } of rules) if (/\dcq[wh]/.test(what)) for (const one of who.split(',')) assert.ok([...older.matchAll(/([^{}]+)\{/g)].some(m => m[1].trim() === one.trim()), `${f} ${one}`);
});
test('whatever scrolls says which way: Safari lets a finger do anything there else, zoom too', () => {
  const said = who => who.split(',').map(x => x.trim()).every(one => rules.some(r => /touch-action/.test(r.what) && r.who.split(',').some(x => x.trim() === one)) );
  for (const { f, who, what } of rules) if (/overflow(?:-[xy])?\s*:\s*(?:auto|scroll)/.test(what) && !/touch-action/.test(what)) assert.ok(said(who), `${f} ${who}`);
});

// ---------- phone.js on a pretend browser ----------
function phone({ zoomOut = false, roundRect = false } = {}){
  const on = {}, listen = (t, w) => (n, f) => (on[w + n] = on[w + n] || []).push(f), later = [], body = new Set(); let time = 1e9, loads = 0, blank = false, online = true;
  const el = (tag, zoom = 1, up = null) => ({ tagName: tag, nodeType: 1, parentElement: up, zoom, style: {}, appendChild(){}, remove(){}, addEventListener(n, f, o){ this[n] = [f, o]; }, getBoundingClientRect: () => ({ left: 10, top: 20, right: 60, bottom: 40, width: 50, height: 20 }) });
  const documentElement = el('HTML'), sheet = { hidden: true }, world = el('CANVAS'); documentElement.appendChild = d => { d.getBoundingClientRect = () => ({ width: zoomOut ? 10 : 20 }); };
  class Path { constructor(){ this.d = []; } moveTo(...a){ this.d.push(a); } lineTo(...a){ this.d.push(a); } quadraticCurveTo(...a){ this.d.push(a); } closePath(){ this.d.push('z'); } } if (roundRect) Path.prototype.roundRect = 'its own';
  const doc = { hidden: false, activeElement: null, documentElement, body: { classList: { contains: c => body.has(c) } }, addEventListener: listen(on, 'd:'), getElementById: id => id === 'sheet' ? sheet : id === 'world' ? world : null,
    createElement: t => t === 'canvas' ? { getContext: () => ({ fillRect(){}, getImageData: () => ({ data: [0, 0, 0, blank ? 0 : 255] }) }) } : el(t) };
  const win = { document: doc, navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)' }, location: { hash: '', reload: () => loads++ }, innerWidth: 390, innerHeight: 664, scrollY: 0, addEventListener: listen(on, 'w:'), setTimeout: (f, ms) => later.push([time + ms, f]), dispatchEvent: e => fire('w:' + e.type, e), Event: class { constructor(t){ this.type = t; } },
    getComputedStyle: e => ({ zoom: String(e.zoom) }), scrollTo(){ win.scrollY = 0; }, fetch: async () => { if (!online) throw new TypeError('Load failed'); return { ok: true }; }, Path2D: Path, ZooGame: { state: () => ({}) }, Date: { now: () => time }, console };
  const fire = (n, e) => (on[n] || []).forEach(f => f(e || {})); win.window = win; vm.runInNewContext(read('phone.js'), win);
  return { win, P: win.ZooPhone, el, body, sheet, world, fire, loads: () => loads, online: v => { online = v; }, blank: v => { blank = v; }, pass: async ms => { const end = time + ms; for (;;){ later.sort((a, b) => a[0] - b[0]); if (!later.length || later[0][0] > end) break; const [t, f] = later.shift(); time = t; f(); for (let i = 0; i < 4; i++) await null; } time = end; },
    sleep: async ms => { doc.hidden = true; fire('d:visibilitychange'); time += ms; doc.hidden = false; fire('d:visibilitychange'); for (let i = 0; i < 4; i++) await null; } };
}
test('where an element is, under larger text: the same in a Safari that leaves zoom out and one that does not', () => {
  for (const zoomOut of [true, false]){ const p = phone({ zoomOut }), outer = p.el('DIV', 1.3), inner = p.el('CANVAS', 1, outer), r = p.P.box(inner), z = zoomOut ? 1.3 : 1; assert.ok(Math.abs(r.left - 10 * z) < 1e-9 && Math.abs(r.width - 50 * z) < 1e-9 && Math.abs(r.bottom - 40 * z) < 1e-9); assert.equal(p.P.box(p.el('DIV')).width, 50); }
});
test('rounded boxes for a Safari without them, and hands off where there are some', () => {
  const p = phone(), a = new p.win.Path2D(); a.roundRect(0, 0, 10, 6, 2); assert.equal(a.d.length, 10); assert.ok(a.d.slice(0, -1).every(q => q.every((v, i) => v >= 0 && v <= (i % 2 ? 6 : 10)))); const b = new p.win.Path2D(); b.roundRect(0, 0, 10, 6, 99); assert.deepEqual([...b.d[0]], [3, 0]);
  assert.equal(phone({ roundRect: true }).win.Path2D.prototype.roundRect, 'its own');
});
test('the zoo and its films keep a finger to themselves', () => { const { world } = phone(), [f, o] = world.touchstart; let no = 0; f({ cancelable: true, preventDefault: () => no++ }); f({ cancelable: false, preventDefault: () => no++ }); assert.equal(no, 1); assert.equal(o.passive, false); });
test('asleep for hours, or its pictures thrown away: loaded afresh, but never in the middle of something and never without a connection', async () => {
  let p = phone(); await p.sleep(60000); await p.pass(60000); assert.equal(p.loads(), 0, 'a minute away changes nothing');
  await p.sleep(p.P.AWAY + 1); assert.equal(p.loads(), 1); await p.pass(60000); assert.equal(p.loads(), 1, 'once');
  for (const busy of [q => q.body.add('mini-on'), q => { q.sheet.hidden = false; }, q => { q.win.ZooScenes = { active: () => true }; }, q => { q.win.document.activeElement = { tagName: 'INPUT' }; }]){ p = phone(); busy(p); await p.sleep(9e7); await p.pass(60000); assert.equal(p.loads(), 0); p.body.clear(); p.sheet.hidden = true; delete p.win.ZooScenes; p.win.document.activeElement = null; await p.pass(5000); assert.equal(p.loads(), 1); }
  p = phone(); p.online(false); await p.sleep(9e7); await p.pass(30000); assert.equal(p.loads(), 0); p.online(true); await p.pass(5000); assert.equal(p.loads(), 1);
  p = phone(); await p.sleep(1000); p.blank(true); await p.sleep(1000); assert.equal(p.loads(), 1, 'the pictures are gone');
  p = phone(); p.win.location.hash = '#play'; await p.sleep(9e7); assert.equal(p.loads(), 0);
});
test('turned round, and the page pushed up by the keyboard', async () => {
  const p = phone(); let told = 0; p.win.addEventListener('resize', () => told++); p.fire('w:orientationchange'); await p.pass(1000); assert.equal(told, 0); p.fire('w:orientationchange'); await p.pass(100); p.win.innerWidth = 844; p.win.innerHeight = 331; await p.pass(1000); assert.equal(told, 1, 'told once');
  p.win.scrollY = 120; p.fire('w:focusout', { target: { tagName: 'BUTTON' } }); await p.pass(300); assert.equal(p.win.scrollY, 120); p.fire('w:focusout', { target: { tagName: 'INPUT', type: 'text' } }); await p.pass(300); assert.equal(p.win.scrollY, 0);
});

// ---------- the sound ----------
function sound(){
  const made = [], later = []; let time = 1e9; const param = () => new Proxy({ value: 0 }, { get: (t, k) => k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const node = () => new Proxy({ connect(){}, disconnect(){}, start(){}, stop(){} }, { get: (t, k) => k in t ? t[k] : (t[k] = param()), set: (t, k, v) => { t[k] = v; return true; } });
  class AudioContext { constructor(){ this.state = 'running'; this.t = 0; this.stuck = false; this.deaf = 0; this.log = []; this.sampleRate = 48000; made.push(this); } get currentTime(){ return this.t; } get destination(){ return {}; } resume(){ this.log.push('resume'); if (this.deaf > 0) return Promise.reject(new Error('InvalidStateError')); this.state = 'running'; return Promise.resolve(); }
    suspend(){ this.log.push('suspend'); if (this.stuck === 'once') this.stuck = false; if (!this.deaf) this.state = 'suspended'; return Promise.resolve(); } close(){ this.log.push('close'); this.state = 'closed'; return Promise.resolve(); } createBuffer(c, n, r){ const d = new Float32Array(n); return { duration: n / r, getChannelData: () => d }; } }
  for (const k of ['Gain', 'BiquadFilter', 'BufferSource', 'Convolver', 'Delay', 'StereoPanner']) AudioContext.prototype['create' + k] = node;
  const win = { AudioContext, document: { hidden: false, documentElement: { dataset: {} } }, console, setTimeout: (f, ms, ...a) => later.push([time + ms, f, a]), clearTimeout: i => { if (later[i - 1]) later[i - 1][0] = Infinity; }, Date: { now: () => time } }; win.window = win; vm.createContext(win);
  for (const f of ['tones.js', 'sounds.js', 'beds.js', 'music.js']) vm.runInContext(read(f), win, { filename: f });
  const pass = async ms => { for (let q = 0; q < ms; q += 100){ time += 100; const c = made[made.length - 1]; if (c.state === 'running' && !c.stuck) c.t += 0.1; for (let i = 0; i < later.length; i++) if (later[i][0] <= time){ const [, f, a] = later[i]; later[i][0] = Infinity; f(...a); } await null; await null; } };
  return { win, M: win.ZooMusic, made, pass, last: () => made[made.length - 1] };
}
const TUNE = s => Object.keys(s.M.PIECES)[0];
test('sound: a tap does nothing while all is well', async () => { const s = sound(); s.M.unlock(); s.M.play(TUNE(s)); await s.pass(2000); const n = s.last().log.length; for (let i = 0; i < 5; i++){ s.M.wake(); await s.pass(700); } assert.equal(s.last().log.length, n); assert.equal(s.made.length, 1); });
test('sound: asked for on the way down of a finger, it starts as the finger is lifted', () => { const s = sound(); s.M.unlock(); s.last().state = 'suspended'; s.M.wake(); assert.equal(s.last().state, 'running'); });
test('sound: a clock that stands still after a locked screen is stopped and started by the next tap', async () => {
  const s = sound(); s.M.unlock(); s.M.play(TUNE(s)); await s.pass(1000); s.win.document.hidden = true; s.M.rest(true); s.last().stuck = true; await s.pass(1000); s.win.document.hidden = false; s.M.rest(false); await s.pass(1000); assert.equal(s.last().state, 'running');
  s.last().stuck = 'once'; s.M.wake(); assert.deepEqual(s.last().log.slice(-2), ['suspend', 'resume']); await s.pass(1000); const n = s.last().log.length; s.M.wake(); assert.equal(s.last().log.length, n, 'well again'); assert.equal(s.made.length, 1);
});
test('sound: one that never comes back is made anew, with its tune and its place, and not at every tap', async () => {
  const s = sound(), bed = Object.keys(s.win.ZooBeds.BEDS)[0], room = Object.keys(s.win.ZooBeds.ROOMS)[0], tune = TUNE(s); s.M.unlock(); s.M.play(tune); s.M.bed(bed); s.M.room(room); await s.pass(1000); Object.assign(s.last(), { deaf: 1, state: 'interrupted' });
  s.M.rest(false); await s.pass(1000); s.M.wake(); await s.pass(1000); assert.equal(s.made.length, 1); s.M.wake(); assert.equal(s.made.length, 2); assert.ok(s.made[0].log.includes('close')); assert.deepEqual([s.M.now(), s.M.bedNow(), s.M.roomNow()], [tune, bed, room]); await s.pass(3000); s.M.sfx('tap');
  Object.assign(s.last(), { deaf: 1, state: 'interrupted' }); for (let i = 0; i < 20; i++){ s.M.wake(); await s.pass(700); } assert.equal(s.made.length, 2); for (let i = 0; i < 30; i++){ s.M.wake(); await s.pass(700); } assert.equal(s.made.length, 3, 'half a minute apart');
});

// ---------- the memory for pictures ----------
// Safari until iOS 17: at most 16.7 million dots in one canvas and, on old phones, 224 MB in all. The page's own pretend browser (zoo-page.test.js) walks through every place.
test('pictures: every place on a phone and on a large iPad stays far below what Safari allows', { timeout: 120000 }, async () => {
  const F = path.join(__dirname, 'zoo-page.test.js'), src = fs.readFileSync(F, 'utf8'), end = src.indexOf('\nconst PLACES'); assert.ok(end > 0, 'the pretend browser stands at the top of zoo-page.test.js'); require('node:v8').setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc');
  const browser = new Function('require', '__dirname', src.slice(0, end) + '\nreturn browser;')(require, __dirname), Z = require('../zoo/sim.js'), OLD = require('./fixtures/zoo-old-saves.json');
  for (const [w, h, dpr] of [[440, 956, 3], [1032, 1376, 2]]){
    const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); if (s.first) s.first.on = false; const b = browser(s, new Date(2026, 11, 29, 21).getTime(), { w, h }), D = b.win.document, was = D.createElement, all = []; b.win.devicePixelRatio = dpr;
    D.createElement = t => { const e = was(t); if (t === 'canvas') all.push(new WeakRef(e)); return e; }; await b.settle(); b.step(3); await b.settle(); const skip = async () => { for (let i = 0; i < 60 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); } }; await skip();
    const G = b.win.ZooGame, screen = w * h * dpr * dpr; let most = 0, sum = 0; assert.ok(screen < 16e6); G.close();
    const PL = b.win.ZooPlaces.AREAS.map(a => a.id); for (const v of ['yard', 'house', ...PL]){
      G.go(v); s.animals.forEach(a => { a.where = v; }); for (let i = 0; i < 40; i++){ if (b.win.ZooScenes.active()) await skip(); b.step(2, 40); if (i % 5 === 0) await b.settle(); } assert.equal(G.view(), v);
      await new Promise(r => setTimeout(r, 2)); gc(); sum = 0; for (const r of all){ const c = r.deref(), n = c ? (+c.width || 0) * (+c.height || 0) : 0; most = Math.max(most, n); sum += n * 4; } assert.ok(sum + screen * 4 * 2 < 200e6, `${v} at ${w} by ${h}: ${Math.round(sum / 1e6)} MB`);
    }
    assert.ok(sum > 20e6, 'something was drawn'); assert.ok(most < 16e6, 'the largest picture'); assert.deepEqual(b.bad, []);
  }
});
