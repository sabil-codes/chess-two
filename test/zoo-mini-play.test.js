// The zoo's six animal games, played from start to end without a browser: the page's own files (zoo/mini*.js) with a page and a
// canvas that only pretend, a clock the test moves, and the real rules (zoo/sim.js) for the start and the end of a round. One finger
// goes where each game's aid() says. Whatever is different this time, and whoever plays, every game comes to its end by itself being
// played, and nobody can lose. A second finger that does everything wrong is no harm either.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo'), T0 = Date.parse('2027-03-01T15:00:00Z'), SIZE = { phone: [390, 844], small: [320, 568], wide: [844, 390], desk: [1280, 800] };
const FILES = ['puz-pics.js', 'mini-art.js', 'mini.js', ...Object.keys(Z.MINI.games).map(g => `mini-${g}.js`)], code = FILES.map(f => new vm.Script(fs.readFileSync(path.join(DIR, f), 'utf8'), { filename: f }));
const TWISTS = { bath: ['', 'race', 'big', 'spin'], dinner: ['', 'guest', 'wind', 'bubbles'], fetch: ['', 'race', 'leaves', 'puddles'], medicine: ['', 'friend', 'swap'], lullaby: ['', 'long', 'lights', 'snow'], hide: ['', 'two', 'dusk', 'creep'] };

function page([W, H], s, calm){
  let now = 1000, raf = [], timers = [], clock = T0; const drawn = new Set(), listen = {}, els = new Map();
  const g = new Proxy({ measureText: t => ({ width: t.length * 5 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }), drawImage(c, ...n){ assert.ok(c && c.width > 0, 'a picture that is there'); for (const v of n) assert.ok(Number.isFinite(v), 'drawn at a place that is a number'); }, fillRect(...n){ for (const v of n) assert.ok(Number.isFinite(v), 'a dot at a place that is a number'); } }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true });
  const element = () => { const kids = new Map(), e = { style: {}, dataset: {}, classList: { add(){}, remove(){}, toggle(){} }, hidden: false, width: 96, height: 96, getContext: () => g, querySelector: q => { if (!kids.has(q)) kids.set(q, element()); return kids.get(q); }, querySelectorAll: () => [], appendChild(){}, setAttribute(){}, setPointerCapture(){}, addEventListener(t, f){ listen[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 96 }) }; return e; };
  const pic = { width: 64, height: 64, hd: true }, win = { ZooSim: Z, ZooMusic: { sfx(){}, stop(){}, play(){}, unlock(){}, note(){} }, ZooSettings: { calm: () => calm, big: () => 1.3 }, ZooArt: { look: () => pic, put(){}, icon: () => pic, keeper: () => pic, hsl: () => '#fff' }, ZooHD: { mask: () => new Uint8ClampedArray(4096).fill(255), pic: () => element() }, innerWidth: W, innerHeight: H, devicePixelRatio: 2, addEventListener(){},
    document: { createElement: element, getElementById: () => null, body: element() }, performance: { now: () => now }, requestAnimationFrame: f => raf.push(f), cancelAnimationFrame(){ raf = []; }, setTimeout: (f, ms) => timers.push([now + (ms || 0), f]) };
  win.self = win; vm.createContext(win); for (const c of code) c.runInContext(win);
  win.ZooMini.init({ state: () => s, act: async a => { const r = Z.act(s, a, clock); return r.ok ? r : null; }, busy: () => false, now: () => clock, close(){}, toast(){}, resume(){} });
  const step = async ms => { now += ms; clock += ms; const due = timers.filter(t => t[0] <= now); timers = timers.filter(t => t[0] > now); for (const t of due) t[1](); const l = raf; raf = []; for (const f of l) f(now); await null; await null; };
  return { Mi: win.ZooMini, step, touch: (t, x, y) => listen[t]({ clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', preventDefault(){} }), now: () => now };
}
function zoo(rounds, alone){ const s = Z.newState(T0, 'H'); for (const a of s.animals){ a.food = 90; } if (alone) s.animals = s.animals.slice(0, 1); for (const g of Object.keys(Z.MINI.games)) s.stats['mini:' + g] = rounds; return s; }
async function play(game, { size = 'phone', twist = '', rounds = 3, alone = false, calm = false, silly = false, seed = 0 } = {}){
  const s = zoo(rounds, alone); if (seed) s.created += seed; const p = page(SIZE[size], s, calm), pet = s.animals[seed % s.animals.length]; p.Mi.force = twist || undefined; const before = pet.xp; p.Mi.start(game, pet.id); for (let i = 0; i < 20 && !p.Mi.run(); i++) await p.step(33);
  const r = p.Mi.run(); assert.ok(r && r.game, game + ' starts'); const t0 = p.now(); let on = false, n = 0; const tag = [game, size, twist, seed].join(' ');
  while (!r.over && p.now() - t0 < 240000){
    if (silly && p.now() - t0 < 30000){ n++; const x = (n * 97) % SIZE[size][0], y = (n * 61) % SIZE[size][1]; p.touch(n % 3 ? 'pointermove' : on ? 'pointerup' : 'pointerdown', x, y); if (n % 3 === 0) on = !on; await p.step(33); continue; }
    const a = p.Mi.aid(); if (a){ assert.ok(a.every(Number.isFinite), tag); assert.ok(a[0] > -30 && a[0] < SIZE[size][0] + 30 && a[1] > -30 && a[1] < SIZE[size][1] + 30, tag + ': the next touch is on the screen, at ' + a); p.touch(on ? 'pointermove' : 'pointerdown', a[0] + (on ? Math.sin(n) * 12 : 0), a[1] + (on ? Math.cos(n * 1.3) * 8 : 0)); on = true; if (++n % 14 === 13 || r.game.taps && r.game.taps()){ p.touch('pointerup', ...a); on = false; } } else if (on){ p.touch('pointerup', 0, 0); on = false; }
    await p.step(33);
  }
  assert.ok(r.over, tag + ' comes to its end'); const secs = (p.now() - t0) / 1000; for (let i = 0; i < 700 && s.mini.open; i++) await p.step(33);
  assert.equal(s.mini.open, null, tag + ': the round is paid'); assert.equal(s.stats['mini:' + game], rounds + 1, tag); assert.ok(pet.xp >= before); return { secs, best: r.best };
}

for (const game of Object.keys(Z.MINI.games)){
  test(`${game}: played through whatever is different this time, on a phone`, async () => { for (const [i, twist] of TWISTS[game].entries()){ const { secs, best } = await play(game, { twist, seed: i + 1 }); assert.ok(secs > 5 && secs < 150, `${game} ${twist}: ${secs} s`); assert.ok(best >= 3, 'a streak'); } });
  test(`${game}: at every size, for a new player, for one animal alone, and with less movement`, async () => { await play(game, { size: 'small', rounds: 0 }); await play(game, { size: 'wide', rounds: 9, calm: true }); await play(game, { size: 'desk', rounds: 1, alone: true, seed: 5 }); });
  test(`${game}: half a minute of doing everything wrong is no harm`, async () => { await play(game, { silly: true, seed: 3 }); });
}

test('the first time nothing is different, and each new thing is seen as soon as it opens', () => {
  for (const g of Object.keys(TWISTS)){
    const src = fs.readFileSync(path.join(DIR, `mini-${g}.js`), 'utf8'), list = vm.runInNewContext(/api\.twist\((\[\[.*?\]\])/.exec(src)[1]);
    assert.deepEqual(['', ...[...list].map(q => q[0])], TWISTS[g]); assert.ok([...list].every((q, i, l) => q[1] > (i ? l[i - 1][1] : 0) && q[2].length < 24), g);
  }
});

test('every small picture is there and has something in it', () => {
  const A = require('../zoo/mini-art.js'), S = A.S, used = new Set(); for (const f of [...FILES, 'first-how.js']) for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/put\(g, '(\w+)'/g)) used.add(m[1]);
  for (const id of used) assert.ok(A.ART[id], id); for (const f of Z.FOODS) assert.ok(A.ART[f.id], f.name + ' has a picture');
  for (const [id, [n, list]] of Object.entries(A.ART)){ for (const q of list) assert.ok(S.HUES[q[1]], `${id}: no colour ${q[1]}`); const d = S.paintList(list, n); assert.equal(d.length, n * n); assert.ok(d.filter(Boolean).length > n * n * 0.08, id); }
});
