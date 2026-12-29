// The zoo's own page (zoo/game.js with every script of zoo/index.html, in its order) run frame by frame on a pretend browser: every kind of
// place, animals of each age, hungry, sad, muddy, ill and asleep, then every animal's card and every panel, and a photo. Whatever throws
// while it draws fails here. (4.26 and 4.27 passed every other test and froze at the first animal: a name left over in drawPet.)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DIR = path.join(__dirname, '..', 'zoo'), Z = require('../zoo/sim.js');
const HTML = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const SCRIPTS = [...HTML.matchAll(/<script src="\/zoo\/([\w-]+\.js)"/g)].map(m => m[1]).map(f => [f, new vm.Script(fs.readFileSync(path.join(DIR, f), 'utf8'), { filename: f })]);
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));

function browser(state, clock){
  let now = 1000, frames = [], drawn = 0; const none = () => {}, bad = [];
  // whatever a page may ask of an element that this one does not have: it can be called, read and counted with, and does nothing
  const nothing = new Proxy(function (){}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* (){} : k === 'then' ? undefined : k === 'length' ? 0 : nothing, set: () => true, apply: () => nothing, construct: () => nothing, has: () => true });
  // a 2D context with a prototype like the real one, because zoo/layers.js reads its list of methods from there
  class Context { constructor(canvas){ this.cv = canvas; this.v = {}; } get canvas(){ return this.cv; } }
  for (const k of 'save restore translate rotate scale transform setTransform resetTransform beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc arcTo ellipse rect roundRect fill stroke clip fillRect strokeRect clearRect fillText strokeText putImageData setLineDash'.split(' ')) Context.prototype[k] = none;
  for (const k of 'globalAlpha fillStyle strokeStyle lineWidth lineCap lineJoin font textAlign textBaseline imageSmoothingEnabled globalCompositeOperation filter shadowBlur shadowColor lineDashOffset'.split(' ')) Object.defineProperty(Context.prototype, k, { configurable: true, enumerable: true, get(){ return this.v[k] ?? (k === 'globalAlpha' ? 1 : ''); }, set(v){ this.v[k] = v; } });
  const matrix = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse: matrix, multiply: matrix, translate: matrix, scale: matrix, rotate: matrix, transformPoint: q => q }), grid = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(4, w * h * 4)) });
  Object.assign(Context.prototype, { getTransform: matrix, measureText: s => ({ width: String(s).length * 6 }), getImageData: (x, y, w, h) => grid(w, h), createImageData: (w, h) => grid(w, h), drawImage(c){ if (!c || !(c.width >= 0)) throw new Error('drawImage of ' + c); drawn++; } });
  for (const k of ['createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern']) Context.prototype[k] = () => ({ addColorStop: none, setTransform: none });
  const context = canvas => new Context(canvas);
  const element = tag => { const by = new Map(), cls = new Set(); let ctx = null;
    const own = { tagName: tag.toUpperCase(), style: new Proxy({}, { get: (t, k) => k === 'setProperty' || k === 'removeProperty' ? none : t[k] ?? '', set: (t, k, v) => { t[k] = v; return true; } }), dataset: {}, children: [], childNodes: [], textContent: '', innerHTML: '', innerText: '', value: '', id: '', className: '', hidden: false, disabled: false, isConnected: true, width: 300, height: 150, clientWidth: 390, clientHeight: 844, offsetWidth: 390, offsetHeight: 844, scrollTop: 0, scrollHeight: 844,
      classList: { add: (...l) => l.forEach(c => cls.add(c)), remove: (...l) => l.forEach(c => cls.delete(c)), toggle: (c, on) => { const v = on === undefined ? !cls.has(c) : !!on; v ? cls.add(c) : cls.delete(c); return v; }, contains: c => cls.has(c), [Symbol.iterator]: () => cls.values() },
      getContext: () => ctx = ctx || context(own), getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 }), querySelector: q => { if (!by.has(q)) by.set(q, element(q === 'canvas' ? 'canvas' : 'div')); return by.get(q); }, querySelectorAll: () => [], closest: () => null, matches: () => false, contains: () => false, getAttribute: () => null, hasAttribute: () => false,
      append(...l){ own.children.push(...l); }, appendChild(c){ own.children.push(c); return c; }, prepend: none, before: none, after: none, remove: none, replaceWith: none, replaceChildren(...l){ own.children = l; }, insertAdjacentHTML: none, insertAdjacentElement: none, insertBefore: c => c, setAttribute: none, removeAttribute: none, addEventListener: none, removeEventListener: none, focus: none, blur: none, click: none, scrollIntoView: none, animate: () => ({ finished: Promise.resolve(), cancel: none }), toDataURL: () => 'data:,', toBlob: f => f(null) };
    return new Proxy(own, { get: (t, k) => k in t ? t[k] : typeof k === 'string' && !/^on/.test(k) ? nothing : null, set: (t, k, v) => { t[k] = v; return true; } }); };
  const root = element('html'), named = new Map(), document = { hidden: false, readyState: 'complete', body: element('body'), head: element('head'), documentElement: root, activeElement: null, createElement: element, createElementNS: (n, t) => element(t), createTextNode: t => ({ textContent: t }), createDocumentFragment: () => element('div'), getElementById: id => document.querySelector('#' + id), addEventListener: none, removeEventListener: none, fonts: { ready: Promise.resolve(), load: async () => [] , add: none },
    querySelector: q => { if (q[0] === '#'){ if (!named.has(q)) named.set(q, element(/^#(world|scene)$/.test(q) ? 'canvas' : 'div')); return named.get(q); } return null; }, querySelectorAll: () => [] };
  const store = {}, keep = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const answer = () => ({ ok: true, state, now: state.last, who: 'x', keeper: 'Hanan', admin: true, board: Z.rescueBoard(state, state.last), post: 0 });
  const win = { document, CanvasRenderingContext2D: Context, localStorage: keep, sessionStorage: keep, location: { hash: '', href: 'http://zoo/zoo', search: '', pathname: '/zoo', reload: none }, history: { replaceState: none, pushState: none }, navigator: { userAgent: 'test', language: 'en', maxTouchPoints: 1 }, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, performance: { now: () => now }, matchMedia: () => ({ matches: false, addEventListener: none, addListener: none }), getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame: f => frames.push(f), cancelAnimationFrame: none, requestIdleCallback: f => 0, setTimeout: () => 0, clearTimeout: none, setInterval: () => 0, clearInterval: none, addEventListener: none, removeEventListener: none, dispatchEvent: none, queueMicrotask, structuredClone, console: { log: none, info: none, warn: none, error: (...a) => bad.push(a.join(' ')) }, Image: function (){ return element('img'); }, Path2D: function (){ return nothing; }, OffscreenCanvas: undefined, DOMMatrix: function (){ return nothing; }, Event: function (){}, CustomEvent: function (){}, MutationObserver: function (){ return { observe: none, disconnect: none }; }, ResizeObserver: function (){ return { observe: none, disconnect: none }; }, IntersectionObserver: function (){ return { observe: none, disconnect: none }; }, URL, Blob, TextEncoder, TextDecoder, AbortController, atob, btoa, fetch: async () => ({ ok: true, status: 200, json: async () => answer(), text: async () => '' }) };
  win.Date = class extends Date { constructor(...a){ super(...(a.length ? a : [clock + now])); } static now(){ return clock + now; } }; // the hour is the test's own: some things are only drawn at night
  win.window = win.self = win.globalThis = win; vm.createContext(win);
  for (const [f, s] of SCRIPTS){ if (f === 'game.js') win.ZooTitle.show = async () => {}; s.runInContext(win); }
  return { win, bad, count: () => drawn, settle: async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); }, step(n = 1, ms = 16){ for (let i = 0; i < n; i++){ now += ms; const l = frames; frames = []; for (const f of l) f(now); } } };
}

const PLACES = ['yard', 'house'].concat(Z.Places ? Z.Places.AREAS.map(a => a.id) : ['beach', 'forest', 'nursery', 'greenhouse', 'meadow']), LOOKS = [{}, { food: 5 }, { joy: 5 }, { clean: 5 }, { sick: true, health: 70 }, { food: 0, joy: 0, clean: 0 }];
for (const name of ['v1 new', '4.21 well played', '4.23 the monkey half mended', '4.24 the doctor\u2019s office'.replace('\u2019', "'")]) test(`the page on "${name}": every place, every animal in every mood, every card and panel`, async () => { for (const hour of [12, 23]){
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD[name].state))); if (s.first) s.first.on = false; const b = browser(s, new Date(2026, 11, 29, hour).getTime()); await b.settle(); const G = b.win.ZooGame; assert.ok(G.state(), 'the zoo is open'); b.step(3); await b.settle();
  if (b.win.ZooScenes.active()){ for (let i = 0; i < 60 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); } } assert.ok(!b.win.ZooScenes.active(), 'the films are over');
  const S = G.state(); G.close();
  for (const [i, v] of PLACES.entries()){
    G.go(v); assert.equal(G.view(), v); for (const [k, a] of S.animals.entries()){ a.where = v; Object.assign(a, { sick: false, health: 100, food: 80, joy: 80, clean: 80 }, LOOKS[(k + i) % LOOKS.length]); }
    const was = b.count(); b.step(6); b.step(40, 50); assert.ok(b.count() > was, v + ' is drawn');
  }
  for (const a of S.animals){ b.win.ZooCard.show(a, 'about'); if (S.animals.length > 1) assert.equal(b.win.ZooCard.view(), 'about'); b.step(1); G.pet(a.id); b.step(1); G.close(); } for (const p of ['animals', 'rescue', 'shop', 'story', 'menu', 'map', 'book', 'settings', 'kinds']){ G.open(p); b.step(1); G.close(); }
  // the first look (zoo/card.js) of each kind of day, the drawer in the yard (zoo/side.js), and somebody coming home
  const [x] = S.animals, card = b.win.ZooCard; for (const l of [...LOOKS, { name: '' }, { rest: 5 }, { nap: S.last + 9e9 }]){ const was = { ...x }; Object.assign(x, { sick: false, health: 100, food: 80, joy: 80, clean: 80 }, l); G.pet(x.id); assert.equal(card.view(), 'now'); assert.ok(card.state(x).word && card.main(x).do); b.step(2, 100); G.close(); Object.assign(x, was); }
  b.win.ZooSide.open(true); assert.ok(b.win.ZooSide.isOpen()); b.step(2); b.win.ZooSide.open(false);
  await b.settle(); assert.deepEqual(b.bad, []);
} });
test('somebody an older version had let go is welcomed home, and it is drawn', async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); s.first.on = false; s.events = [{ k: 'home', ids: s.animals.slice(0, 3).map(a => a.id) }]; const b = browser(s, new Date(2026, 11, 29, 12).getTime()), panel = b.win.document.querySelector('#panel'); await b.settle();
  for (let i = 0; i < 80 && !/Look who is here/.test(panel.innerHTML); i++){ if (b.win.ZooScenes.active()) b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  assert.match(panel.innerHTML, /Look who is here/); assert.match(panel.innerHTML, /liked it best here/); b.step(3, 100); assert.deepEqual(b.bad, []);
});
