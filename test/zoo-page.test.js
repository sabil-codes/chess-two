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

// w and h: the size of the screen. act: the page's actions go through the real rules, and its timers run
function browser(state, clock, { w = 390, h = 844, act = false } = {}){
  let now = 1000, frames = [], drawn = 0, timers = []; const none = () => {}, bad = [];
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
  const win = { document, CanvasRenderingContext2D: Context, localStorage: keep, sessionStorage: keep, location: { hash: '', href: 'http://zoo/zoo', search: '', pathname: '/zoo', reload: none }, history: { replaceState: none, pushState: none }, navigator: { userAgent: 'test', language: 'en', maxTouchPoints: 1 }, screen: { width: 390, height: 844 }, innerWidth: w, innerHeight: h, devicePixelRatio: 2, performance: { now: () => now }, matchMedia: () => ({ matches: false, addEventListener: none, addListener: none }), getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame: f => frames.push(f), cancelAnimationFrame: none, requestIdleCallback: f => 0, setTimeout: (f, ms = 0) => act ? timers.push({ at: now + ms, f }) : 0, clearTimeout: i => { if (act && timers[i - 1]) timers[i - 1].at = Infinity; }, setInterval: () => 0, clearInterval: none, addEventListener: none, removeEventListener: none, dispatchEvent: none, queueMicrotask, structuredClone, console: { log: none, info: none, warn: none, error: (...a) => bad.push(a.join(' ')) }, Image: function (){ return element('img'); }, Path2D: function (){ return nothing; }, OffscreenCanvas: undefined, DOMMatrix: function (){ return nothing; }, Event: function (){}, CustomEvent: function (){}, MutationObserver: function (){ return { observe: none, disconnect: none }; }, ResizeObserver: function (){ return { observe: none, disconnect: none }; }, IntersectionObserver: function (){ return { observe: none, disconnect: none }; }, URL, Blob, TextEncoder, TextDecoder, AbortController, atob, btoa, fetch: async (u, o) => { const r = act && /zoo\/act/.test(u) ? Object.assign(answer(), Z.act(state, JSON.parse(o.body), clock + now)) : answer(); return { ok: true, status: 200, json: async () => r, text: async () => '' }; } };
  win.Date = class extends Date { constructor(...a){ super(...(a.length ? a : [clock + now])); } static now(){ return clock + now; } }; // the hour is the test's own: some things are only drawn at night
  win.window = win.self = win.globalThis = win; vm.createContext(win);
  for (const [f, s] of SCRIPTS){ if (f === 'game.js') win.ZooTitle.show = async () => {}; s.runInContext(win); }
  return { win, bad, count: () => drawn, settle: async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); }, step(n = 1, ms = 16){ for (let i = 0; i < n; i++){ now += ms; for (const q of timers) if (q.at <= now){ q.at = Infinity; q.f(); } const l = frames; frames = []; for (const f of l) f(now); } } };
}

const PLACES = ['yard', 'house'].concat(Z.Places ? Z.Places.AREAS.map(a => a.id) : ['beach', 'forest', 'nursery', 'greenhouse', 'meadow']), LOOKS = [{}, { food: 5 }, { joy: 5 }, { clean: 5 }, { sick: true, health: 70 }, { food: 0, joy: 0, clean: 0 }];
for (const name of ['v1 new', '4.21 well played', '4.23 the monkey half mended', '4.24 the doctor\u2019s office'.replace('\u2019', "'"), '4.31 the fennec and its leg']) test(`the page on "${name}": every place, every animal in every mood, every card and panel`, async () => { for (const hour of [12, 23]){
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD[name].state))); if (s.first) s.first.on = false; const b = browser(s, new Date(2026, 11, 29, hour).getTime()); await b.settle(); const G = b.win.ZooGame; assert.ok(G.state(), 'the zoo is open'); b.step(3); await b.settle();
  if (b.win.ZooScenes.active()){ for (let i = 0; i < 60 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); } } assert.ok(!b.win.ZooScenes.active(), 'the films are over');
  const S = G.state(); G.close();
  for (const [i, v] of PLACES.entries()){
    G.go(v); assert.equal(G.view(), v); for (const [k, a] of S.animals.entries()){ a.where = v; Object.assign(a, { sick: false, health: 100, food: 80, joy: 80, clean: 80 }, LOOKS[(k + i) % LOOKS.length]); }
    const was = b.count(); b.step(6); b.step(40, 50); assert.ok(b.count() > was, v + ' is drawn');
  }
  for (const a of S.animals){ b.win.ZooCard.show(a, 'about'); if (S.animals.length > 1) assert.equal(b.win.ZooCard.view(), 'about'); b.step(1); G.pet(a.id); b.step(1); G.close(); } for (const p of ['animals', 'rescue', 'shop', 'story', 'menu', 'map', 'book', 'settings', 'kinds', 'morning', 'patch', 'barrow', 'olive', 'cupboard', 'kitchen', 'shelf', 'inventor']){ G.open(p); b.step(1); G.close(); }
  // the first look (zoo/card.js) of each kind of day, the drawer in the yard (zoo/side.js), and somebody coming home
  const [x] = S.animals, card = b.win.ZooCard; for (const l of [...LOOKS, { name: '' }, { rest: 5 }, { nap: S.last + 9e9 }]){ const was = { ...x }; Object.assign(x, { sick: false, health: 100, food: 80, joy: 80, clean: 80 }, l); G.pet(x.id); assert.equal(card.view(), 'now'); assert.ok(card.state(x).word && card.main(x).do); b.step(2, 100); G.close(); Object.assign(x, was); }
  if (b.win.ZooSim.days.open(S)){ const Y = b.win.ZooDays, id = Object.keys(b.win.ZooSim.days.marks(S, new Date(2026, 11, 30, hour).getTime()))[0]; G.go('yard'); b.step(3); Y.tell([['w', 'Hello.'], ['n', 'It is quiet.']]); assert.ok(Y.active(), 'the box they speak in opens'); b.step(2); Y.close(); assert.ok(!Y.active()); if (id) Y.talk(+id); b.step(1); Y.close(); Y.fire(); b.step(6); b.win.document.body.children.find(c => c.id === 'fire')?.children[1]?.onclick?.(); b.step(1); }
  b.win.ZooSide.open(true); assert.ok(b.win.ZooSide.isOpen()); b.step(2); b.win.ZooSide.open(false);
  b.win.ZooHall.open(); assert.ok(b.win.ZooHall.active(), 'the mess hall opens'); const was = b.count(); b.step(6); assert.ok(b.count() > was, 'the mess hall is drawn'); b.win.ZooHall.close(); b.step(2);
  await b.settle(); assert.deepEqual(b.bad, []);
} });
test('somebody an older version had let go is welcomed home, and it is drawn', async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); s.first.on = false; s.events = [{ k: 'home', ids: s.animals.slice(0, 3).map(a => a.id) }]; const b = browser(s, new Date(2026, 11, 29, 12).getTime()), panel = b.win.document.querySelector('#panel'); await b.settle();
  for (let i = 0; i < 80 && !/Look who is here/.test(panel.innerHTML); i++){ if (b.win.ZooScenes.active()) b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  assert.match(panel.innerHTML, /Look who is here/); assert.match(panel.innerHTML, /liked it best here/); b.step(3, 100); assert.deepEqual(b.bad, []);
});

// a whole supper in the mess hall, cooked by the page's own aid with a finger on the pot, on four screens; then everybody in the zoo has eaten
for (const [w, h, n] of [[390, 844, 8], [320, 568, 26], [844, 390, 22], [1280, 800, 22]]) test(`a supper cooked on a screen of ${w} by ${h} for ${n}: every step, every animal at its table, and everybody fed`, async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))), kinds = Z.SPECIES.map(k => k.id), t0 = new Date(2026, 11, 29, 12).getTime(); if (s.first) s.first.on = false; s.last = t0;
  s.animals.length = Math.min(n, s.animals.length); while (s.animals.length < n) s.animals.push(Object.assign(JSON.parse(JSON.stringify(s.animals[0])), { id: s.nextId++, name: 'Pip' + s.nextId, genes: Z.speciesGenes(kinds[s.animals.length % kinds.length], 'r' + s.nextId), sp: kinds[s.animals.length % kinds.length] }));
  s.animals.forEach((a, i) => Object.assign(a, { alive: true, food: 10 + i * 2, joy: 60, health: 100, stage: i % 3, nature: Z.NATURES[i % 6].id, where: PLACES[i % PLACES.length], sick: i === 2, last: t0 }));
  const b = browser(s, t0, { w, h, act: true }); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const G = b.win.ZooGame, U = b.win.ZooHall; G.close(); U.open(); b.step(2); const el = b.win.document.body.children.find(c => c.id === 'hall'), panel = el.querySelector('.mini-sheet').querySelector('.panel'); assert.match(panel.innerHTML, /One pot feeds them all/); panel.querySelector('[data-cook]').onclick();
  const steps = []; let down = false; for (let i = 0; i < 4000; i++){
    const r = U.run(); assert.ok(r, 'still at it'); if (steps[steps.length - 1] !== r.step){ steps.push(r.step); down = false; } if (r.step === 'meal' && r.part.end()) break;
    const a = U.aid() && r.part.aid(); if (a){ const P = r.part; r.part.held = a[2] === true; if (!down) P.down(a[0], a[1], 1, 'touch'); else if (P.move) P.move(a[0], a[1], 1, 'touch'); down = a[2] === true; if (!down && P.up) P.up(a[0], a[1], 1, 'touch'); } else if (down && U.run().part.up){ r.part.up(0, 0, 1, 'touch'); r.part.held = down = false; }
    b.step(1, 33); if (i % 3 === 0) await b.settle();
  }
  assert.deepEqual(steps, ['pick', 'chop', 'stir', 'pour', 'bell', 'meal']); assert.match(panel.innerHTML, /Everybody has eaten/); assert.equal(s.animals.filter(a => a.food >= 82).length, n, 'every one of them'); assert.equal(s.hall.n, 1); assert.ok(Object.values(s.hall.soups)[0] >= 2, 'the aid cooks well');
  U.close(); b.step(3); assert.equal(U.active(), false); await b.settle(); assert.deepEqual(b.bad, []);
});

// the exchange and the neighbours' shelf (zoo/share-ui.js), pressed the way she would
test('borrow, return, leave and take, with the page\u2019s own buttons', async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))), t0 = new Date(2026, 11, 29, 12).getTime(); s.first.on = false; s.last = t0; s.share.back = 87; const b = browser(s, t0, { act: true }); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const G = b.win.ZooGame, U = b.win.ZooShareUI, panel = b.win.document.querySelector('#panel'), S = () => G.state(), all = (e, l = []) => { if (e && e.children) for (const c of e.children){ l.push(c); all(c, l); } return l; }, by = (e, re) => all(e).filter(x => x.onclick && re.test([x, ...all(x)].map(q => q.textContent || '').join(' ')) && !x.disabled).pop(), press = async x => { assert.ok(x, 'there is such a button'); x.onclick({ currentTarget: x, target: x }); for (let i = 0; i < 6; i++){ await b.settle(); b.step(2, 60); } };
  G.open('kitchen'); assert.match(panel.innerHTML, /The common pantry/); assert.match(panel.innerHTML, /87 hearts/); assert.doesNotMatch(panel.innerHTML, /Learn|data-buy/);
  G.open('shop'); assert.match(panel.innerHTML, /The exchange/); let again = 0; const id = 'teddy', had = S().decor.owned[id] || 0; await press(U.lend('decor', id, () => again++)); assert.equal(S().share.loans.length, 1); assert.equal(again, 1); assert.equal(S().decor.owned[id], had + 1); assert.equal(U.lend('decor', 'bed', () => {}), null);
  await press(by(U.strip(() => again++), /^Return/)); assert.equal(S().share.loans.length, 0); assert.equal(again, 2);
  panel.children = []; G.open('shelf'); await press(by(panel, /Take it/)); assert.ok(S().share.took > 0); panel.children = []; G.open('shelf'); assert.equal(by(panel, /Take it/), undefined, 'once a day'); const n = S().stats.share || 0, h = S().hearts; await press(by(panel, /basket from the garden/)); assert.equal(S().stats.share, n + 1); assert.equal(S().hearts, h + 1); G.close(); b.step(3); assert.deepEqual(b.bad, []);
});

// everything the round of Algeria brought (zoo/alg-*.js), drawn by the page itself: outdoors, indoors, worn, and on each of its days
test('Algeria: every new thing outdoors and in, everything to wear, and the zoo on each of the new days and evenings', async () => {
  const OUT = 'zellige jars teatable sebil olivetree orangetree almondtree goalpost blueboat bigdish sweettray moonlamps flagrow olivebaskets'.split(' '), IN = Z.DECOR.filter(d => d.set === 'dar').map(d => d.id); assert.ok(IN.length >= 12);
  for (const [day, id, mood] of [['2027-01-12T18:00:00Z', 'yennayer', ''], ['2027-02-16T23:30:00Z', 'valentine', 'ramadan'], ['2027-02-24T23:30:00Z', null, 'ramadan'], ['2027-03-10T18:00:00Z', 'eid', 'eid'], ['2027-05-16T18:00:00Z', null, 'adha'], ['2027-07-05T18:00:00Z', 'summer', ''], ['2027-10-12T18:00:00Z', 'autumn', '']]){
    const t0 = Date.parse(day), f = Z.PL.festival(t0); assert.equal(f && f.id, id, day); assert.equal(Z.PL.mood(t0), mood, day);
    const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))); if (s.first) s.first.on = false; s.last = t0; Z.PL.AREAS.forEach(a => { s.places.seen[a.id] = true; });
    s.outdoor.placed = OUT.map((item, i) => ({ uid: 9000 + i, item, at: ['yard', 'beach', 'forest', 'meadow'][i % 4], x: 2 + i, y: 8 })); for (const p of s.outdoor.placed) s.outdoor.owned[p.item] = 1;
    const b = browser(s, t0); await b.settle(); b.step(3); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); } const G = b.win.ZooGame; G.close();
    for (const v of PLACES){ G.go(v); const was = b.count(); b.step(4); b.step(12, 50); assert.ok(b.count() > was, day + ' ' + v); } await b.settle(); assert.deepEqual(b.bad, [], day);
    if (id !== 'eid') continue; const w = b.win;
    for (const o of OUT) assert.ok(w.ZooThings.picture(o).width > 8, o); for (const o of IN) for (const f of [0, 1]) assert.ok(w.ZooBuildArt.thing(o, { f }).w > 4, o);
    const X = w.ZooThingsArt, K = w.ZooKeeper; for (const j of ['burnous', 'taqendurt', 'karakou', 'maillot']) for (const h of ['cheche', 'amendil', null]){ const outfit = X.outfit({ jacket: j, hat: h, shoes: 'belgha' }); assert.ok(outfit); for (const dir of ['down', 'up', 'left', 'right']) K.draw(w.document.createElement('canvas').getContext('2d'), 20, 40, { dir, outfit, t: 1 }); }
    for (const wear of [{ head: 'chechia' }, { neck: 'jasminechain' }, { neck: 'brooch' }, { neck: 'kerchief' }]) for (const k of ['fennec', 'otter', 'giraffe']) for (const stage of [0, 1, 2]){ const g = w.ZooSim.speciesGenes(k, 'q'); g.wear = wear; assert.ok(w.ZooHD.canvas(g, stage, 96, { mood: 'happy', pose: 'front', frame: 0 }).width > 0); assert.ok(w.ZooArt.animal(g, stage, 0, false).width > 0); }
  }
});

// a whole journey by train, there and back, for every place: the ride, the talk, walking to somebody, the one thing to do there, and the way home
const JOURNEYS = [['algiers', 0, 390, 844], ['constantine', 0, 844, 390], ['kabylia', 1, 1280, 800], ['timimoun', 1, 320, 568], ['tassili', 0, 768, 1024]];
for (const [to, visit, w, h] of JOURNEYS) test(`a journey to ${to} on a screen of ${w} by ${h}: there, a hand with the work, and home with something for everybody`, async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))), t0 = new Date(2026, 11, 29, 12).getTime(), T = Z.Trains; if (s.first) s.first.on = false; s.last = t0; s.trains.been = visit ? { [to]: visit } : {}; s.animals.forEach(a => Object.assign(a, { food: 60, joy: 60, health: 100, sick: false, last: t0 })); const n = s.animals.length;
  const b = browser(s, t0, { w, h, act: true }); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const U = b.win.ZooTrains, C = U.hand; b.win.ZooGame.close(); U.open(); b.step(3); assert.equal(U.run().step, 'map'); C.choose(to); b.step(2); assert.equal(U.run().step, 'who'); await C.aboard(); b.step(2); assert.equal(U.run().step, 'ride');
  const steps = [], said = new Set(); let down = false, at = 0; for (let i = 0; i < 6000; i++){
    const r = U.run(); assert.ok(r, 'still on the way'); if (steps[steps.length - 1] !== r.step){ steps.push(r.step); down = false; at = i; } if (r.step === 'end') break; const q = C.talk(), moving = r.step === 'ride' || r.step === 'home', p = r.part;
    if (q){ said.add(q.words); if (i % 6 === 0){ if (q.ask) q.ask[0][1](); else U.onward(); } } else { const a = !b.win.document.x && p.aid && p.aid(); if (a){ if (!down) p.down(a[0], a[1], 'touch'); else if (p.move) p.move(a[0], a[1], 'mouse'); down = a[2] === true; if (!down && p.up) p.up(a[0], a[1], 'touch'); } else if (down){ down = false; if (p.up) p.up(0, 0, 'touch'); } if (moving && i - at > 40 && p.peek().talked && !p.peek().arrived) p.skip(); const g = C.buttons(); if (moving && p.peek().arrived && g.length || r.step === 'place' && r.trip.done && i - at > 30) g[0][1](); }
    b.step(1, 33); if (i % 3 === 0) await b.settle();
  }
  assert.deepEqual(steps, ['ride', 'place', 'play', 'place', 'home', 'end']); assert.ok(said.size > 10, 'they talk'); assert.equal(T.times(s, to), visit + 1); const [where, id] = T.BY[to].things[visit]; assert.equal(s[where].owned[id], 1); assert.equal(s.animals.length, n); if (to === 'constantine') assert.ok(s.trains.tray.length >= 5);
  U.close(); b.step(3); assert.equal(U.active(), false); await b.settle(); assert.deepEqual(b.bad, []);
});

// the mountain from the first page to the last: all twelve parts played with a finger, the three films, the bill, the ledger, something left to eat, and an
// evening in the zoo's own forest with whoever comes down. On three screens, a third of the way on each and the rest skipped to
for (const [w, h, from, to] of [[390, 844, 0, 4], [844, 390, 4, 8], [1280, 800, 8, 12]]) test(`the mountain, pages ${from + 1} to ${to}, on a screen of ${w} by ${h}`, async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))), t0 = new Date(2026, 11, 29, 21, 30).getTime(), Y = Z.Wild; if (s.first) s.first.on = false; s.last = t0; s.wild.n = from; Y.upgrade(s); s.animals.forEach(a => Object.assign(a, { last: t0 })); const had = JSON.stringify(s.animals.map(a => [a.id, a.name, a.stage])), hearts = s.hearts;
  const b = browser(s, t0, { w, h, act: true }); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const U = b.win.ZooWild, C = U.hand, films = [], make = b.win.ZooWildFilms.make, Sc = b.win.ZooScenes; b.win.ZooWildFilms.make = (id, o) => { films.push(id); return make(id, o); }; b.win.ZooGame.close(); U.open(); b.step(2); assert.ok(U.active()); assert.equal(U.run().step, 'place');
  const said = new Set(), names = new Set(), steps = new Set(); let down = false, i = 0; for (; i < 60000 && s.wild.n < to; i++){
    if (Sc.active()){ b.step(12, 50); if (i % 2 === 0) Sc.skip(); await b.settle(); continue; }
    const r = U.run(); assert.ok(r, 'still up there'); steps.add(r.step + (r.part.aid ? '' : '-')); const q = C.talk(), sh = C.sheet();
    if (q){ said.add(q.words); if (q.name) names.add(q.name); if (i % 5 === 0){ if (q.ask) q.ask[0][1](); else U.onward(); } }
    else if (sh){ if (r.step === 'play' && C.bill){ for (const x of [0, 3, 5, 9]) C.bill.flip(x); C.bill.stamp(); C.bill = null; } else C.place({}); }
    else { const p = r.part, a = U.aid(); if (a){ const [x, y] = [a[0] / r.k, a[1] / r.k]; if (!down) p.down(x, y, 'touch'); else if (p.move) p.move(x, y, 'mouse'); if (a[2] !== undefined){ if (a[2] === true) down = true; else { down = false; if (p.up) p.up(x, y, 'touch'); } } else { down = false; if (p.up) p.up(x, y, 'touch'); } } else if (down){ down = false; if (r.part.up) r.part.up(0, 0, 'touch'); } }
    b.step(1, 33); if (i % 3 === 0) await b.settle();
  }
  assert.equal(s.wild.n, to, 'got as far as ' + s.wild.n); assert.ok(said.size > 30, 'they talk'); assert.ok(names.has('Na Tasadit')); assert.deepEqual(films, from === 0 ? [] : from === 4 ? ['zone'] : ['izem']);
  for (let j = 0; j < 4000 && (C.talk() || Sc.active() || !C.sheet()); j++){ if (Sc.active()){ b.step(12, 50); Sc.skip(); await b.settle(); continue; } if (C.talk() && j % 5 === 0){ if (C.talk().ask) C.talk().ask[0][1](); else U.onward(); } b.step(1, 33); if (j % 3 === 0) await b.settle(); }
  assert.ok(/You wrote it down/.test(C.sheet().innerHTML)); if (to === 12) assert.deepEqual(films, ['izem', 'other']); assert.equal(Y.over(s), to === 12);
  C.place({ stay: true }); b.step(6, 50); U.ledger(); assert.ok(/The other side/.test(C.sheet().innerHTML)); U.ledger('kin'); b.step(20, 50); U.ledger('pages', from); b.step(2); C.place({ stay: true }); b.step(4, 50); const who = U.run().part.peek().beasts[0]; assert.ok(who); assert.ok(U.run().part.visit(who.kind)); b.step(2); for (let j = 0; j < 40 && C.talk() && !C.talk().ask; j++){ U.onward(); b.step(1, 33); } assert.ok(C.talk().ask, 'something can be left'); C.talk().ask[0][1](); await b.settle(); b.step(4); await b.settle(); assert.equal(s.wild.near[who.kind], 1);
  U.close(); b.step(3); assert.equal(U.active(), false); assert.equal(JSON.stringify(s.animals.map(a => [a.id, a.name, a.stage])), had); assert.equal(s.hearts, hearts, 'no price and no wage');
  for (const k of Y.K.KINDS) if (Y.met(s, k.id)) s.wild.near[k.id] = 5; const l = [], G = b.win.ZooGame; assert.ok(Y.down(s, 21, 1).length || from === 0); G.go('forest'); b.step(6, 50); U.things(l, b.win.document.createElement('canvas').getContext('2d'), 'forest', 1); assert.ok(l.length >= 1); l.forEach(x => x.f()); for (const x of ['wild-quill', 'wild-ledger', 'wild-bill', 'wild-lantern']) for (const f of [0, 1]) assert.ok(b.win.ZooBuildArt.thing(x, { f }).w > 4, x); for (const x of ['wild-oak', 'wild-bird', 'wild-pot']) assert.ok(b.win.ZooThings.picture(x).width > 8, x);
  await b.settle(); assert.deepEqual(b.bad, []);
});

// the inventor's whole story, pressed through on the page: every visit, one answer after another, the seven films of the leg, his page and the fennec's card
test('the inventor: every visit from the first knock on, his films to the end, the leg on and off, and his page in between', async () => {
  const s = Z.upgrade(JSON.parse(JSON.stringify(OLD['4.21 well played'].state))), t0 = new Date(2026, 11, 29, 12).getTime(), I = Z.Inventor; if (s.first) s.first.on = false; s.last = t0; const had = s.animals.map(a => a.id + a.name), hearts = s.hearts;
  const b = browser(s, t0, { act: true }); await b.settle(); b.step(3); await b.settle(); for (let i = 0; i < 80 && b.win.ZooScenes.active(); i++){ b.win.ZooScenes.skip(); b.step(2, 50); await b.settle(); }
  const G = b.win.ZooGame, U = b.win.ZooInventorUI, S = () => G.state(), box = () => b.win.document.body.children.find(c => c.id === 'inv'), films = [], F = b.win.ZooInventorFilms, make = F.make; F.make = (n, ...a) => { films.push(n); return make(n, ...a); }; let visits = 0, turn = 0;
  for (let day = 0; day < 90 && !films.includes('evening'); day++){
    b.step(1, 864e5); await b.settle(); G.close(); G.go('yard'); b.step(4); if (!I.now(S(), b.win.Date.now())) { if (day % 9 === 0){ G.open('inventor'); b.step(2); G.close(); } continue; }
    const n = S().inventor.n; U.begin(); visits++; await b.settle(); let i = 0;
    for (; i < 900 && (U.active() || b.win.ZooScenes.active()); i++){ if (b.win.ZooScenes.active()){ b.step(3, 120); if (i % 4 === 3) b.win.ZooScenes.next(); } else { const asks = box().querySelector('.dy-asks').children; if (asks.length) asks[turn++ % asks.length].onclick(); else U.onward(); b.step(2, 60); } await b.settle(); }
    assert.ok(i < 900, 'visit ' + n + ' comes to an end'); G.close(); await b.settle();
  }
  assert.deepEqual([...new Set(films)].filter(f => f !== 'refit').sort(), ['evening', 'fox', 'hello', 'lantern', 'measure', 'run', 'steps', 'tries', 'twiza']); assert.ok(visits >= 15, visits + ' visits');
  const f = S().animals.find(a => a.id === S().inventor.fox); assert.ok(f && f.alive && I.wears(S())); G.pet(f.id); b.step(4, 60); G.close(); G.open('inventor'); b.step(3); G.close();
  for (const id of had) assert.ok(S().animals.some(a => a.id + a.name === id), id); assert.ok(S().hearts >= hearts); for (const v of PLACES){ G.go(v); b.step(5, 60); } assert.deepEqual(b.bad, []);
});
