// The pretend page that plays the monkey's games, shared by test/zoo-monkey-play.test.js, zoo-monkey-wins.test.js and zoo-monkey-drift.test.js.
// Three files, because node gives each FILE three minutes, and together they took all of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../../zoo/sim.js');
const T = Z.Tale, DIR = path.join(__dirname, '..', '..', 'zoo'), SIZE = { phone: [390, 844, 3], small: [320, 568, 2], wide: [844, 390, 3], desk: [1280, 800, 1] };
const code = ['monkey-art.js', 'monkey-films.js', 'monkey-talk.js', 'monkey-stage.js', 'monkey-games.js', 'monkey-thrills.js', 'monkey-trip.js', 'monkey-paint.js', 'monkey-people.js', 'monkey-origin.js'].map(f => new vm.Script(fs.readFileSync(path.join(DIR, f), 'utf8'), { filename: f }));

function page(size = 'phone', { calm = false, slips = 0, plays = 0, seed = 1, hard = false } = {}){
  const [W, H, dpr] = SIZE[size]; let now = 1000, raf = [], timers = []; const fin = l => { for (const v of l) if (typeof v === 'number' && !Number.isFinite(v)) assert.fail('drawn at a place that is not a number'); }, none = () => {};
  const g = { fillRect: (...a) => fin(a), drawImage(c, ...n){ assert.ok(c && c.width > 0, 'a picture that is there'); fin(n); }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }; for (const k of ['save', 'restore', 'translate', 'scale', 'transform', 'setTransform', 'beginPath', 'rect', 'moveTo', 'lineTo', 'closePath', 'clip', 'clearRect', 'putImageData', 'rotate', 'bezierCurveTo', 'quadraticCurveTo', 'arc', 'ellipse', 'fill', 'stroke', 'fillText', 'strokeRect']) g[k] = (...a) => fin(a); for (const k of ['createLinearGradient', 'createRadialGradient']) g[k] = (...a) => (fin(a), { addColorStop: v => fin([v]) });
  const element = tag => { const kids = new Map(), e = { tag, style: {}, dataset: {}, children: [], textContent: '', className: '', classList: { add(c){ e.className += ' ' + c; }, remove: none, toggle: none }, hidden: false, width: 96, height: 96, getContext: () => Object.assign(Object.create(g), { canvas: e }), L: {}, addEventListener(t, f){ e.L[t] = f; }, setAttribute: none, append(...l){ e.children.push(...l); }, appendChild(c){ e.children.push(c); return c; }, replaceChildren(...l){ e.children = l; }, setPointerCapture: none, querySelector: q => { if (!kids.has(q)) kids.set(q, Object.assign(element('div'), { q })); return kids.get(q); }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: e.q === '.mini-top' ? 72 : H }) }; return e; };
  const body = element('body'), rig = { h: { x: 50, y: 40, rx: 24, ry: 20 }, k: 1, dx: 0 }, win = { ZooSim: Z, ZooMusic: { sfx: none, stop: none, play: none, unlock: none, note: none, drum: none }, ZooSettings: { calm: () => calm, big: () => 1 }, ZooHD: { canvas: (q, st, f, o) => ({ width: o.grid, height: o.grid, rig, grid: o.grid, getContext: () => g }) }, ZooArt: { keeper: () => ({ width: 16, height: 24 }) }, ZooCrisp: { look: x => x, pixels: () => ({ width: 200, height: 200 }) }, ZooScenes: { active: () => false, portrait: none },
    innerWidth: W, innerHeight: H, devicePixelRatio: dpr, addEventListener: none, performance: { now: () => now }, document: { createElement: element, body }, requestAnimationFrame: f => raf.push(f), cancelAnimationFrame(){ raf = []; }, setTimeout: (f, ms) => timers.push([now + (ms || 0), f]), Uint8ClampedArray, Uint32Array };
  win.self = win; vm.createContext(win); for (const c of code) c.runInContext(win);
  const a = { id: 1, sp: 'monkey', stage: 2, alive: true, name: 'Mango', genes: Z.speciesGenes('monkey', 'x') }, s = { animals: [a], monkey: { id: 1, plays: {}, slips: {}, best: {}, open: null } }; let ended = null;
  const St = win.ZooMonkStage; St.init({ state: () => s, busy: () => false, toast: none, close: none, resume: none, done: none, act: async q => { if (q.do === 'start'){ s.monkey.plays[q.game] = plays; s.monkey.open = { round: 1 }; return { round: 1, seed, slips }; } ended = q; s.monkey.open = null; return { stars: q.stars, eth: 0 }; } });
  const el = body.children[0], cv = el.querySelector('#monkCv'), step = async ms => { now += ms; const due = timers.filter(t => t[0] <= now); timers = timers.filter(t => t[0] > now); for (const t of due) t[1](); const l = raf; raf = []; for (const f of l) f(now); await null; await null; await null; };
  return { win, St, step, W, H, ended: () => ended, touch: (t, x, y) => cv.L[t]({ clientX: x, clientY: y, pointerId: 1, preventDefault: none }) };
}
async function play(id, size, o = {}){
  const p = page(size, o), lag = id === 'scoops' ? 160 : 0, q = []; p.St.play(id, true, !!o.hard); for (let i = 0; i < 5; i++) await p.step(16); assert.ok(p.St.run() && p.St.run().game, id + ' starts'); let on = false, t = 0; const tag = [id, size, JSON.stringify(o)].join(' ');
  for (; !p.ended() && t < 260000; t += 16){
    const r = p.St.run(), a = o.lazy ? null : p.St.aid(); if (!o.lazy && r.game && r.game.solve && t > 1500 && !r.over) r.game.solve();
    if (a){ assert.ok(Number.isFinite(a[0]) && a[0] > -2 && a[0] < p.W + 2 && a[1] > -2 && a[1] < p.H + 2, tag + ': the touch is on the screen, at ' + a); q.push([t, a]); while (q.length > 1 && q[1][0] <= t - lag) q.shift(); if (q[0][0] <= t - lag){ const b = q[0][1]; p.touch(b[2] && !on ? 'pointerdown' : !b[2] && on ? 'pointerup' : 'pointermove', b[0], b[1]); on = b[2]; } }
    await p.step(16);
  }
  assert.ok(p.ended(), tag + ' comes to its end'); assert.ok(Number.isInteger(p.ended().score) && p.ended().score >= 0 && p.ended().score <= 99999, tag + ': points ' + p.ended().score); assert.ok(t > T.GAMES[id].min, tag + ' is not over too soon'); return { stars: p.ended().stars, secs: t / 1000 };
}
// one game at all four sizes: it is won
async function well(id){
  let best = 0; for (const [i, size] of Object.keys(SIZE).entries()){ const r = await play(id, size, { seed: i * 7 + 1, plays: i, calm: i === 2 }); assert.ok(r.stars >= 1, `${id} ${size}: ${r.stars}`); assert.ok(r.secs < 150); best = Math.max(best, r.stars); } assert.ok(best >= 2, id + ' ' + best);
}
module.exports = { Z, T, DIR, SIZE, code, page, play, well };
