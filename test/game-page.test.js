// The game page's online play, run from the real chess-two/index.html in a small stand-in for a browser page (no drawing,
// no layout): a dropped connection, a game that ended meanwhile, a declined challenge, a rematch request, the keys.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../engine/engine.js');
const file = f => readFileSync(path.join(__dirname, '..', f), 'utf8');
const HTML = file('chess-two/index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(f, what){ for (let i = 0; i < 400; i++){ if (f()) return; await sleep(10); } assert.fail('never happened: ' + what); }

// anything a canvas or a sound is asked to do is fine and does nothing
const nothing = () => new Proxy(function(){}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k in t ? t[k] : (t[k] = nothing()), apply: () => nothing(), construct: () => nothing() });
class El {
  constructor(tag, id = ''){
    Object.assign(this, { tagName: tag.toUpperCase(), id, dataset: {}, value: '', textContent: '', children: [], on: {}, hidden: false, disabled: false, width: 600, height: 600, clientWidth: 600, clientHeight: 600, html: '', parts: {} });
    this.style = { setProperty(){}, removeProperty(){} };
    const c = this.cls = new Set(); this.classList = { add: (...k) => k.forEach(x => c.add(x)), remove: (...k) => k.forEach(x => c.delete(x)), contains: k => c.has(k), toggle: (k, v = !c.has(k)) => (v ? c.add(k) : c.delete(k), v) };
  }
  get innerHTML(){ return this.html; } set innerHTML(v){ this.html = String(v); this.textContent = this.html.replace(/<[^>]*>/g, ''); }
  addEventListener(t, f){ (this.on[t] = this.on[t] || []).push(f); } removeEventListener(){}
  fire(t, e = {}){ e = { type: t, target: this, preventDefault(){ e.stopped = true; }, stopPropagation(){}, detail: 1, ...e }; for (const f of this.on[t] || []) f(e); if (this['on' + t]) this['on' + t](e); return e; }
  querySelector(q){ return this.parts[q] = this.parts[q] || new El('div'); } querySelectorAll(){ return []; } closest(){ return this.up = this.up || new El('div'); } matches(){ return false; } contains(){ return false; }
  getBoundingClientRect(){ return { left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600 }; }
  getContext(k){ return k === '2d' ? this.c2d = this.c2d || nothing() : null; }
  appendChild(e){ this.children.push(e); return e; } insertAdjacentHTML(){} remove(){} focus(){} blur(){ this.blurred = true; } setAttribute(){} removeAttribute(){} getAttribute(){ return null; } setPointerCapture(){} scrollIntoView(){}
}
for (const k of ['append', 'prepend', 'before', 'after', 'insertBefore', 'insertAdjacentElement', 'replaceChildren', 'animate']) El.prototype[k] = function(){};

// api: what the site answers, by path
async function page(t, search, api){
  const ids = {}, sockets = [], calls = [], el = id => ids[id] = ids[id] || new El('div', id), timers = new Set();
  for (const m of HTML.matchAll(/<(\w+)([^>]*?)\sid="([^"]+)"([^>]*)>/g)){ const e = ids[m[3]] = new El(m[1], m[3]); e.hidden = /\shidden\b/.test(m[2] + m[4]); }
  const document = Object.assign(new El('document'), { getElementById: el, createElement: x => new El(x), createElementNS: (n, x) => new El(x), createTextNode: () => new El('text'), documentElement: new El('html'), body: new El('body'), head: new El('head'), hidden: false, activeElement: null, fonts: { ready: Promise.resolve(), load: async () => [] }, readyState: 'complete', cookie: '' });
  const win = new El('window'), store = new Map();
  class WS { constructor(u){ this.url = u; this.sent = []; this.readyState = 1; sockets.push(this); } send(m){ this.sent.push(JSON.parse(m)); } close(){ this.readyState = 3; }
    get(m){ this.onmessage({ data: JSON.stringify(m) }); } drop(code){ this.readyState = 3; this.onclose({ code }); } }
  const later = (f, ms, ...a) => { const k = setTimeout(() => { timers.delete(k); f(...a); }, ms); timers.add(k); return k; };
  const every = (f, ms) => { const k = setInterval(f, ms); timers.add(k); return k; };
  const g = { document, console, performance, URLSearchParams, URL, Math, setTimeout: later, setInterval: every, clearTimeout, clearInterval, structuredClone, TextEncoder, crypto: globalThis.crypto,
    WebSocket: WS, location: { protocol: 'http:', host: 'test', hostname: 'test', origin: 'http://test', pathname: '/chess-two/', search, hash: '', href: 'http://test/chess-two/' + search }, history: { replaceState(){}, pushState(){} },
    navigator: { userAgent: 'test', maxTouchPoints: 0 }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    matchMedia: () => ({ matches: false, addEventListener(){}, addListener(){} }), requestAnimationFrame: f => later(() => f(performance.now()), 30), cancelAnimationFrame: clearTimeout, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    innerWidth: 1200, innerHeight: 900, devicePixelRatio: 1, Path2D: class { constructor(){ return nothing(); } }, Image: class extends El { constructor(){ super('img'); } }, Audio: class extends El { constructor(){ super('audio'); } play(){ return Promise.resolve(); } pause(){} },
    ResizeObserver: class { observe(){} disconnect(){} }, IntersectionObserver: class { observe(){} disconnect(){} }, AudioContext: class { constructor(){ return nothing(); } },
    fetch: async (u, o) => { calls.push([u, o]); const k = Object.keys(api).find(k => u.startsWith(k)), v = k && (typeof api[k] === 'function' ? api[k](u, o) : api[k]); return { ok: !!k, status: k ? 200 : 404, json: async () => v === undefined ? {} : v }; },
    addEventListener: win.addEventListener.bind(win), removeEventListener(){}, dispatchEvent(){}, scrollTo(){} };
  g.sessionStorage = g.localStorage; g.window = g.self = g.globalThis = g;
  t.after(() => { for (const k of timers) clearTimeout(k); g.requestAnimationFrame = g.setTimeout = () => 0; });
  vm.createContext(g);
  vm.runInContext(file('engine/engine.js'), g); vm.runInContext(file('engine/ai.js'), g);
  vm.runInContext([...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0], g, { filename: 'chess-two/index.html' });
  await until(() => g.ChessTwo, 'the page runs');
  return { g, el, sockets, calls, win, get st(){ return g.ChessTwo.G.st; }, text: id => el(id).textContent, key: (k, target, x) => win.fire('keydown', { key: k, target: target || document.body, ...x }) };
}
const ALICE = { username: 'alice', elo_turns: 1200, elo_realtime: 1200 }, BOB = { username: 'bobby', elo: 1210, id: 2 };
const params = Object.assign({}, E.DEFAULTS, { timing: 'turns' });
const GAME = { id: 'g1', mode: 'turns', rated: true, side: 'w', white: { username: 'alice', elo: 1200, id: 1 }, black: BOB, rules: { version: 1, params } };
const snap = () => { const G = E.createGame({ params: E.cleanParams(params), seed: 1 }); G.setup(); G.st.running = true; return G.snapshot(); };
async function playing(t, api = {}){
  const p = await page(t, '?ranked=turns', { '/api/session': { user: ALICE }, ...api });
  await until(() => p.sockets.length === 1, 'the page connects'); const ws = p.sockets[0]; ws.onopen();
  ws.get({ t: 'hello', game: null }); assert.deepEqual(ws.sent, [{ t: 'queue', mode: 'turns' }]);
  ws.get({ t: 'queued' }); ws.get({ t: 'start', game: GAME }); ws.get({ t: 'snap', s: snap() });
  assert.match(p.text('rk-status'), /game against bobby/); return p;
}

test('a dropped connection gets the same game back, also when the first tries fail', async t => {
  const p = await playing(t);
  p.sockets[0].drop(1006); assert.match(p.text('rk-status'), /Reconnecting/);
  await until(() => p.sockets.length === 2, 'a second try'); p.sockets[1].drop(1006); // refused: it never opened
  assert.match(p.text('rk-status'), /Reconnecting/); assert.equal(p.el('overlay').hidden, true, 'the board stays in view');
  await until(() => p.sockets.length === 3, 'a third try'); const ws = p.sockets[2]; ws.onopen();
  ws.get({ t: 'hello', game: GAME }); ws.get({ t: 'snap', s: snap() });
  assert.match(p.text('rk-status'), /game against bobby/); assert.deepEqual(ws.sent, [], 'it asks for no new game');
});

test('back after the game has ended: the page says how it went and looks for no other game', async t => {
  const p = await playing(t, { '/api/after-game': { result: 0, opponent: 'bobby' } });
  p.sockets[0].drop(1006); await until(() => p.sockets.length === 2, 'a second try');
  p.sockets[1].onopen(); p.sockets[1].get({ t: 'hello', game: null });
  await until(() => p.text('ov-title') === 'bobby wins', 'the result'); assert.equal(p.text('ov-text'), 'The game ended while you were away.');
  assert.deepEqual(p.sockets[1].sent, []); assert.equal(p.el('overlay').hidden, false);
});

test('signed out during a game: no more tries, and the way back in', async t => {
  let user = ALICE; const p = await playing(t, { '/api/session': () => ({ user }) });
  user = null; p.sockets[0].drop(4001); await until(() => /log in/.test(p.text('rk-status')), 'the log-in offer'); assert.equal(p.sockets.length, 1);
});

test('Cancel works on the search that follows a declined challenge', async t => {
  const c = { id: 'c1', mode: 'turns', rated: true, status: 'pending', from: ALICE, to: BOB };
  const p = await page(t, '?challenge=c1', { '/api/session': { user: ALICE } });
  await until(() => p.sockets.length === 1, 'the page connects'); const a = p.sockets[0]; a.onopen(); a.get({ t: 'hello', game: null }); a.get({ t: 'waiting', c });
  a.get({ t: 'challenge', c: { ...c, status: 'declined' } }); assert.match(p.text('ov-text'), /bobby declined/); assert.equal(p.el('ov-btn').dataset.close, '1');
  p.el('ov-btn').fire('click'); assert.equal(p.el('overlay').hidden, true);
  const b = await playing(t); b.el('ov-btn').dataset.close = '1'; // left behind by an earlier card
  b.sockets[0].get({ t: 'queued' }); assert.equal(b.el('ov-btn').dataset.close, undefined, 'the search card\u2019s button is its own');
});

test('after a game, the other player is told about a rematch, once', async t => {
  const c = { id: 'c2', mode: 'turns', rated: true, status: 'pending', from: BOB, to: ALICE }, asked = []; let list = [];
  const p = await playing(t, { '/api/challenges': () => ({ incoming: list, outgoing: [] }) });
  p.g.SquarelessAfterGame = { asked: x => asked.push(x && x.id), clear(){}, show(){} };
  p.sockets[0].get({ t: 'over', result: { winner: 'w', reason: 'Black resigned.' } }); list = [c];
  await until(() => asked.includes('c2'), 'the request reaches the result card'); assert.equal(p.calls.some(([u]) => u.startsWith('/api/challenges')), true);
});

test('keys: shortcuts stay the browser\u2019s, and Space presses the button that has the focus', async t => {
  const p = await page(t, '', { '/api/session': { user: null } }); p.g.ChessTwo.startGame(); p.st.paused = false;
  assert.ok(!p.key(' ', new El('button')).stopped); assert.equal(p.st.paused, false);
  const at = p.g.ChessTwo.view; p.key('v', null, { ctrlKey: true }); p.key('v', null, { metaKey: true }); assert.equal(p.g.ChessTwo.view, at);
  assert.ok(p.key(' ').stopped); assert.equal(p.st.paused, true);
  p.key(' ', null, { repeat: true }); assert.equal(p.st.paused, true, 'a held key acts once');
});

test('a second finger on the board does not launch the piece the first one is aiming', async t => {
  const p = await page(t, '', { '/api/session': { user: null } }), cv = p.el('board'), px = v => v / 8 * 600; p.g.ChessTwo.startGame();
  await until(() => p.st.running && !p.st.paused && p.g.ChessTwo.booted && p.st.phase === 'aim', 'the first turn');
  const q = p.g.ChessTwo.G.pieces.find(x => x.side === 'w' && x.type === 'p'), at = (id, x, y) => ({ pointerId: id, clientX: px(x), clientY: px(y), button: 0 });
  cv.fire('pointerdown', at(1, q.x, q.y)); assert.equal(p.st.sel, q, 'the pawn is held');
  cv.fire('pointermove', at(1, q.x, q.y - 1)); cv.fire('pointerdown', at(2, 1, 4)); cv.fire('pointermove', at(2, 1, 4)); cv.fire('pointerup', at(2, 1, 4));
  assert.equal(p.st.sel, q, 'still held'); assert.equal(p.g.ChessTwo.lastRequest, null);
  cv.fire('pointerup', at(1, q.x, q.y - 1)); assert.ok(p.g.ChessTwo.lastRequest, 'the first finger launches it');
});

test('the Shop sends a visitor who wants to buy to the log-in page, and makes no guest of them', () => {
  for (const f of ['site/shop.html', 'site/shop-preview.js']) assert.doesNotMatch(file(f), /Sign in to buy|data-guest="\/shop#perks"/, f);
  assert.match(file('site/shop.html'), /href="\/login\?next=\/shop">Log in to buy/);
});
