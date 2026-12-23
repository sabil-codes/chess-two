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
async function page(t, search, api, first){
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
  if (first) first(g);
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
async function playing(t, api = {}, side = 'w'){
  const p = await page(t, '?ranked=turns', { '/api/session': { user: ALICE }, ...api });
  await until(() => p.sockets.length === 1, 'the page connects'); const ws = p.sockets[0]; ws.onopen();
  ws.get({ t: 'hello', game: null }); assert.deepEqual(ws.sent, [{ t: 'queue', mode: 'turns' }]);
  ws.get({ t: 'queued' }); ws.get({ t: 'start', game: side === 'w' ? GAME : { ...GAME, side, white: { ...ALICE, elo: 1200, id: 1 } } }); ws.get({ t: 'snap', s: snap() });
  assert.match(p.text('rk-status'), side === 'w' ? /game against bobby/ : /game against alice/); return p;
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
  for (const f of ['site/shop.html', 'site/shop.js', 'site/shop-preview.js']) assert.doesNotMatch(file(f), /Sign in to buy|data-guest="\/shop#/, f);
  assert.match(file('site/shop.js'), /if \(!mine && !user\) return Object\.assign\(o, \{ act: 'login', label: 'Log in to buy' \}\)/);
  assert.match(file('site/shop.js'), /login: .*'\/login\?next='/);
});

// ---------- the words on the board (site/calls.js), read off the real page: what is written, where on the screen, and which way up ----------
function writing(p){ // follows the canvas's transform, so every text comes with its place on the screen in squares and its angle
  const c = p.el('board').c2d, out = []; let m = [1, 0, 0, 1, 0, 0]; const keep = [];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  Object.assign(c, { save(){ keep.push(m); }, restore(){ m = keep.pop() || m; }, setTransform(...a){ m = a; }, translate(x, y){ m = mul(m, [1, 0, 0, 1, x, y]); }, scale(x, y){ m = mul(m, [x, 0, 0, y, 0, 0]); },
    rotate(a){ m = mul(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); }, measureText: t => ({ width: String(t).length * 14 }),
    fillText(t, x, y){ out.push({ t: String(t), x: (m[0] * x + m[2] * y + m[4]) / 75, y: (m[1] * x + m[3] * y + m[5]) / 75, up: m[3] > 0 && Math.abs(m[1]) < .2 }); } });
  return { out, async find(re, what){ await until(() => { const i = out.findLastIndex(o => re.test(o.t)); return i >= 0; }, what || String(re)); return out[out.findLastIndex(o => re.test(o.t))]; } };
}
const CALLS = require('../site/calls.js');
for (const side of ['w', 'b']) test(`online as ${side === 'w' ? 'White' : 'Black'}: every call is upright and in the half of the player it is about`, async t => {
  const p = await playing(t, {}, side); p.g.SquarelessCalls = CALLS;
  const w = writing(p), G = E.createGame({ params: E.cleanParams(params), seed: 1 }); G.setup(); G.st.running = true;
  const show = f => { w.out.length = 0; const s = G.snapshot(); if (f) f(s); p.sockets[0].get({ t: 'snap', s }); };
  const at = (o, about) => { assert.equal(o.up, true, o.t + ' is the right way up'); assert.ok(about === side ? o.y > 4 : o.y < 4, `${o.t}: about ${about}, seen at ${o.y.toFixed(1)} of 8`); };
  await until(() => p.g.ChessTwo.booted, 'the opening');
  const them = side === 'w' ? 'bobby' : 'alice', king = s => G.pieces.findIndex(q => q.type === 'k' && q.side === s), queen = s => G.pieces.findIndex(q => q.type === 'q' && q.side === s);
  for (const about of ['w', 'b']){
    show(s => { s.ck = about === 'w' ? [queen('b'), -1] : [-1, queen('w')]; });
    at(await w.find(/^CHECK$/), about); assert.equal((await w.find(/king is in check/)).t, about === side ? 'Your king is in check' : them + '\u2019s king is in check');
    await until(() => !p.el('ck-' + about).hidden && p.el('ck-' + (about === 'w' ? 'b' : 'w')).hidden, 'the mark by the name'); assert.equal(p.text('ck-' + about), 'Check');
  } // the second check answers the first one, and still gets its call
  show(); await until(() => p.el('ck-w').hidden && p.el('ck-b').hidden, 'the marks go');
  // a pawn becomes a queen at the far end; the call stays with its owner
  for (const about of ['w', 'b']){ const i = G.pieces.findIndex(q => q.type === 'p' && q.side === about); show(); await sleep(70); G.pieces[i].type = 'q'; show(); at(await w.find(/^PROMOTED$/), about); }
  // checkmate, in the loser's half, with the winner's name
  show(s => { s.ov = 'w'; s.rs = 'Checkmate: Black has no launch that saves the king.'; s.ck = [-1, queen('w')]; });
  at(await w.find(/^CHECKMATE$/), 'b'); assert.equal((await w.find(/ win/)).t, side === 'w' ? 'You win' : 'alice wins');
  await until(() => p.text('ck-b') === 'Checkmate' && !p.el('ck-b').hidden, 'checkmate by the name'); assert.equal(king('w') >= 0, true);
});

test('in real time the countdown to save a king is in that player\u2019s half, and only their page turns red', async t => {
  for (const side of ['w', 'b']){
    const p = await playing(t, {}, side); p.g.SquarelessCalls = CALLS; const w = writing(p); await until(() => p.g.ChessTwo.booted, 'the opening');
    const G = E.createGame({ params: Object.assign(E.cleanParams(params), { timing: 'realtime' }), seed: 1 }); G.setup(); G.st.running = true;
    for (const about of ['w', 'b']){
      w.out.length = 0; const s = G.snapshot(); s.cq = { s: about, t: 3.4, m: 5 }; s.ck = about === 'w' ? [20, -1] : [-1, 4]; p.sockets[0].get({ t: 'snap', s });
      const o = await w.find(about === side ? /^Save your king/ : / must escape/); assert.equal(o.up, true); assert.ok(about === side ? o.y > 4 : o.y < 4, `${o.t} at ${o.y}`);
      await sleep(60); assert.equal(p.el('slash').cls.has('on'), about === side);
    }
  }
});

test('two players on one screen: Black winning is a win, and names both sides by colour', async t => {
  const p = await page(t, '?vs=pvp', { '/api/session': { user: null } }); p.g.SquarelessCalls = CALLS; const w = writing(p), heard = []; p.g.SquarelessMusic = { jingle: x => heard.push(x), play(){}, duck(){}, on: () => true, volume: () => 1, pickFor: () => null };
  p.g.ChessTwo.startGame(); await until(() => p.st.running && p.g.ChessTwo.booted, 'the game'); await sleep(100); p.g.ChessTwo.G.resign('w');
  const o = await w.find(/^RESIGNED$/); assert.ok(o.y > 4, 'White resigned, at the bottom'); assert.equal((await w.find(/wins/)).t, 'Black wins');
  await until(() => heard.length, 'the jingle'); assert.deepEqual(heard, ['victory']); assert.match(p.text('ov-word'), /BLACK.*WINS/);
});

test('a challenge on the game page: the card hears about the game, and an accepted one opens its board here', async t => {
  let list = []; const p = await playing(t, { '/api/challenges': () => ({ incoming: list, outgoing: [], answered: [] }) }), feeds = []; let o = null;
  p.g.SquarelessChallenges = { create: x => { o = x; return { feed: d => feeds.push(d), told(){} }; }, words: { waitText: () => 'waiting', endText: () => 'ended' }, attention(){} };
  const c = { id: 'c7', mode: 'realtime', rated: false, status: 'pending', from: { username: 'carol' }, to: ALICE }; list = [c];
  p.sockets[0].get({ t: 'challenge', c }); await until(() => feeds.length, 'the news in the middle of a game');
  assert.equal(o.busy(), 'online'); assert.equal(o.place(), 'game'); assert.equal(o.waiting(), null); assert.equal(p.el('overlay').hidden, true, 'nothing comes over the board'); assert.equal(p.text('rk-invites'), '');
  p.sockets[0].get({ t: 'over', result: { winner: 'w', reason: 'Black resigned.' } }); assert.equal(o.busy(), 'local', 'until the last position is in'); p.g.SquarelessAfterGame = { asked(){}, clear(){}, over(){} };
  assert.equal(o.skip({ ...c, from: BOB, mode: 'turns', rated: true }), true, 'a rematch is on the result card'); assert.equal(o.skip(c), false);
  o.go(c); await until(() => p.sockets.length === 2, 'the challenge\u2019s own connection'); p.sockets[1].onopen(); p.sockets[1].get({ t: 'hello', game: null }); assert.deepEqual(p.sockets[1].sent, [{ t: 'join', challenge: 'c7' }]); assert.equal(o.waiting(), 'c7');
  p.sockets[1].get({ t: 'waiting', c: { ...c, status: 'accepted' } }); assert.equal(p.text('ov-text'), 'waiting');
});

test('low graphics and effects off keep the words: who is in check is never only decoration', async t => {
  const p = await page(t, '?vs=pvp', { '/api/session': { user: null } }, g => { g.C2LITE = true; }); p.g.SquarelessCalls = CALLS; const w = writing(p);
  p.g.ChessTwo.startGame(); await until(() => p.st.running && p.g.ChessTwo.booted, 'the game'); await sleep(100); p.g.ChessTwo.G.resign('b');
  assert.ok((await w.find(/^RESIGNED$/)).y < 4); assert.equal((await w.find(/wins/)).t, 'White wins');
});
