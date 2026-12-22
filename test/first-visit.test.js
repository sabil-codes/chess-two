// the first visit: the try board's two throws, the tips of a first game, and who gets them (site/coach.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const E = require('../engine/engine.js'), AI = require('../engine/ai.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function el(){ const kids = new Map(); return { style: {}, classList: { add(){} }, append(){}, before(){}, remove(){ this.gone = true; }, textContent: '', set innerHTML(v){}, on: {}, addEventListener(t, f){ this.on[t] = f; }, querySelector(q){ if (!kids.has(q)) kids.set(q, el()); return kids.get(q); } }; }
function coach(store = {}){
  const w = { matchMedia: () => ({ matches: false }), performance, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; } }, document: { createElement: el, getElementById: () => null, head: el() }, Math };
  w.window = w; vm.runInNewContext(read('site/coach.js'), w); return { C: w.SquarelessCoach, store };
}

test('only someone who has never played counts as new', () => {
  assert.equal(coach().C.isNew(), true);
  assert.equal(coach({ 'chess-two-games-started': '1' }).C.isNew(), false);
  const { C, store } = coach(); C.done(); assert.equal(C.isNew(), false); assert.equal(store['squareless-coach'], 'done');
});

test('the lesson works by the real rules: one throw takes the pawn, the next takes the king', () => {
  const src = read('site/coach.js'), num = re => re.exec(src).slice(1).map(Number);
  const [rx, , ry] = num(/put\('r', 'w', ([\d.]+), step \? ([\d.]+) : ([\d.]+)\)/), [kx, ky] = num(/put\('k', 'b', ([\d.]+), ([\d.]+)\)/), [px, py] = num(/put\('p', 'b', ([\d.]+), ([\d.]+)\)/);
  const g = E.createGame({ params: { ...E.DEFAULTS, timing: 'realtime', energyStart: 10, energyMax: 10, cooldown: 0, checkTime: 0, qteTime: 0 }, hooks: {} }); g.setup();
  for (const p of g.pieces) p.alive = false;
  const put = (t, s, x, y) => Object.assign(g.pieces.find(p => !p.alive && p.type === t && p.side === s), { alive: true, x, y });
  const rook = put('r', 'w', rx, ry), king = put('k', 'b', kx, ky), pawn = put('p', 'b', px, py); put('k', 'w', 7.6, 7.6); g.st.running = true;
  const go = q => { const a = g.aimAt(rook, q.x, q.y); assert.equal(g.launchError(rook, a), null); g.launch(rook, a); for (let i = 0; i < 180; i++) g.update(1 / 60); };
  go(pawn); assert.equal(pawn.alive, false); assert.equal(king.alive, true); assert.ok(Math.hypot(rook.x - px, rook.y - py) < .01);
  go(king); assert.equal(king.alive, false);
});

test('the tips follow a real game, never touch it, and stop', () => {
  const { C, store } = coach(), told = [], g = E.createGame({ params: { ...E.DEFAULTS, timing: 'turns' }, seed: 5, hooks: {} }); g.setup(); g.st.running = true; g.st.count = 0;
  const c = C.game({ G: g, st: g.st, bar: el(), tell: on => told.push(on), best: () => AI.chooseBestTurnMove(E, g, 'w', 'normal', { recent: [], idle: 0 }).best });
  const snap = JSON.stringify(g.snapshot()); c.tick(.016); assert.equal(JSON.stringify(g.snapshot()), snap, 'a tip changes nothing on the board');
  assert.match(c.text, /Press this pawn/); assert.equal(c.move.p.type, 'p'); assert.equal(g.launchError(c.move.p, c.move), null);
  const play = a => { g.launch(a.p, a); for (let i = 0; i < 600 && !(g.st.phase === 'aim' && !g.pieces.some(p => p.mv)); i++){ g.update(1 / 60); c.tick(1 / 60); } };
  play(c.move); const b = g.pieces.find(p => p.alive && p.side === 'b' && p.type === 'p' && p.x < 1); play(g.aimAt(b, .5, 2.5)); c.tick(.016);
  assert.equal(c.turn, 2); assert.equal(c.move.p.type, 'n'); assert.match(c.text, /Knights jump/); assert.equal(g.launchError(c.move.p, c.move), null);
  g.resign('b'); c.tick(.016); assert.equal(c.on, false); assert.deepEqual(told, [true, false]); assert.equal(store['squareless-coach'], 'done');
});

test('the pages lead a newcomer into that game', () => {
  const home = read('site/index.html'), play = read('site/play.html'), game = read('chess-two/index.html');
  for (const [n, h] of [['home', home], ['play', play], ['rules', read('site/rules.html')], ['welcome', read('site/welcome.js')]]) assert.ok(h.includes('/chess-two/?first=1'), n);
  assert.ok(home.indexOf('/welcome.js') < home.indexOf('/vendor/three.min.js'), 'the welcome never waits for the 3D scripts');
  assert.match(play, /id="first-card"[^>]* hidden/); assert.match(game, /q\.get\('first'\) === '1'/);
});
