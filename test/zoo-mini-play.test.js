// The zoo's six animal games, played from start to end without a browser: the page's own files (zoo/mini*.js) with a page and a
// canvas that only pretend, a clock the test moves, and the real rules (zoo/sim.js) for the start and the end of a round. Each game's
// aid() is a player of its own: here it plays every game at easy and hard levels and at every size. Rounds can be lost, which costs
// nothing; with Easy-going on they cannot. Courses, gardens and patients are checked to be possible.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo'), T0 = Date.parse('2027-03-01T15:00:00Z'), SIZE = { phone: [390, 844], small: [320, 568], wide: [844, 390], desk: [1280, 800] }, GAMES = Object.keys(Z.MINI.games);
const FILES = ['puz-pics.js', 'mini-art.js', 'mini.js', ...GAMES.map(g => `mini-${g}.js`)], TUNES = ['music.js', 'music-places.js', 'music-minis.js', 'music-holidays.js', 'music-algeria.js', 'music-chapters.js'], script = f => new vm.Script(fs.readFileSync(path.join(DIR, f), 'utf8'), { filename: f }), code = FILES.map(script), tunes = TUNES.map(script);

function page([W, H], s, { calm = false, music = true } = {}){
  let now = 1000, raf = [], timers = [], clock = T0, tune = null; const listen = {}, keys = {}, sounds = [];
  const g = new Proxy({ measureText: t => ({ width: t.length * 5 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }), drawImage(c, ...n){ assert.ok(c && c.width > 0, 'a picture that is there'); for (const v of n) assert.ok(Number.isFinite(v), 'drawn at a place that is a number'); }, fillRect(...n){ for (const v of n) assert.ok(Number.isFinite(v), 'a dot at a place that is a number'); }, fillText(t, x, y){ assert.ok(typeof t === 'string' && !/undefined|NaN|null/.test(t), 'words that mean something: ' + t); assert.ok(Number.isFinite(x) && Number.isFinite(y)); } }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true });
  const element = () => { const kids = new Map(), e = { style: {}, dataset: {}, classList: { add(){}, remove(){}, toggle(){} }, hidden: false, width: 96, height: 96, getContext: () => g, querySelector: q => { if (!kids.has(q)) kids.set(q, element()); return kids.get(q); }, querySelectorAll: () => [], appendChild(){}, setAttribute(){}, setPointerCapture(){}, addEventListener(t, f){ listen[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 72 }) }; return e; };
  const pic = { width: 64, height: 64, hd: true }, win = { ZooSim: Z, ZooSettings: { calm: () => calm, big: () => 1.3 }, ZooArt: { look: () => pic, put(){}, icon: () => pic, keeper: () => pic, hsl: () => '#fff' }, ZooHD: { mask: () => new Uint8ClampedArray(4096).fill(255), pic: () => element() }, innerWidth: W, innerHeight: H, devicePixelRatio: 2, addEventListener(t, f){ keys[t] = f; },
    document: { createElement: element, getElementById: () => null, body: element() }, performance: { now: () => now }, requestAnimationFrame: f => raf.push(f), cancelAnimationFrame(){ raf = []; }, setTimeout: (f, ms) => timers.push([now + (ms || 0), f]), clearTimeout(){} };
  win.self = win; vm.createContext(win); if (music) for (const c of tunes) c.runInContext(win); else win.ZooMusic = {}; const M = win.ZooMusic; Object.assign(M, { sfx: n => { assert.equal(typeof n, 'string'); sounds.push(n); }, stop(){ tune = null; }, play: n => { tune = { n, t: now }; }, unlock(){}, note(){}, clock: () => tune && music ? { name: tune.n, t: (now - tune.t) / 1000 - 0.1, round: 0 } : null });
  for (const c of code) c.runInContext(win); win.ZooMini.quiet = true; // quiet: the test's quick taps are not meant as a run
  win.ZooMini.init({ state: () => s, act: async a => { const r = Z.act(s, a, clock); return r.ok ? r : null; }, busy: () => false, now: () => clock, close(){}, toast(){}, resume(){} });
  const step = async ms => { now += ms; clock += ms; const due = timers.filter(t => t[0] <= now); timers = timers.filter(t => t[0] > now); for (const t of due) t[1](); const l = raf; raf = []; for (const f of l) f(now); await null; await null; };
  return { Mi: win.ZooMini, M, step, sounds, touch: (t, x, y) => listen[t]({ clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', preventDefault(){} }), key: (k, up) => keys[up ? 'keyup' : 'keydown']({ key: k, target: {}, preventDefault(){}, stopImmediatePropagation(){} }), now: () => now };
}
function zoo({ alone, gentle, level = 1 } = {}){ const s = Z.newState(T0, 'H'); for (const a of s.animals) a.food = 90; if (alone) s.animals = s.animals.slice(0, 1); s.play = { gentle: !!gentle, games: {} }; for (const g of GAMES) s.play.games[g] = { lv: Math.max(1, level), stars: [], best: [] }; return s; }
// how: 'well' plays the way the game's own player does, 'silly' touches everything anyhow for a while first, 'idle' only looks on
async function play(game, o = {}){
  const { size = 'phone', level = 1, seed = 0, how = 'well', max = 330 } = o, s = zoo(o); s.created += seed; const p = page(SIZE[size], s, o), pet = s.animals[seed % s.animals.length], before = pet.xp, [W, H] = SIZE[size], tag = `${game} ${size} level ${level} seed ${seed}`; p.Mi.start(game, pet.id, level); for (let i = 0; i < 20 && !p.Mi.run(); i++) await p.step(33);
  const r = p.Mi.run(); assert.ok(r && r.game, tag + ' starts'); assert.equal(r.level, level); const t0 = p.now(); let on = false, n = 0, last = [0, 0];
  while (!r.over && p.now() - t0 < max * 1000){
    const t = p.now() - t0; n++;
    if (how === 'silly' && t < 20000){ const x = (n * 97) % W, y = (n * 61) % H; p.touch(n % 3 ? 'pointermove' : on ? 'pointerup' : 'pointerdown', x, y); if (n % 3 === 0) on = !on; if (n % 7 === 0) p.key(['ArrowLeft', 'ArrowUp', 'Enter', 'x', 's', 'ArrowDown', 'ArrowRight', ' '][n % 8]); if (n % 11 === 0) p.key('s', true); }
    else if (how !== 'idle'){ const a = p.Mi.aid(); if (a){ assert.ok(Number.isFinite(a[0]) && Number.isFinite(a[1]), tag); assert.ok(a[0] > -30 && a[0] < W + 30 && a[1] > -30 && a[1] < H + 30, tag + ': the next touch is on the screen, at ' + a); p.touch(on ? 'pointermove' : 'pointerdown', a[0], a[1]); on = a[2]; last = a; if (!on) p.touch('pointerup', a[0], a[1]); } else if (on){ p.touch('pointerup', last[0], last[1]); on = false; } }
    await p.step(33);
  }
  const secs = (p.now() - t0) / 1000; if (o.open && !r.over) return { r, s, p, secs }; assert.ok(r.over, tag + ' comes to its end'); for (let i = 0; i < 700 && s.mini.open; i++) await p.step(33);
  assert.equal(s.mini.open, null, tag + ': the round is paid'); assert.equal(s.stats['mini:' + game], 1, tag); assert.ok(pet.xp >= before); const e = r.end; assert.ok(e.won ? e.stars >= 1 && e.stars <= 3 : e.stars === 0, tag); assert.ok(Number.isInteger(e.score) && e.score >= 0); assert.ok(e.line.length > 2 && e.line.length < 40, e.line); return { r, s, p, secs, end: e };
}

for (const game of GAMES){
  test(`${game}: the first levels are won by somebody who plays well, and the next level opens`, async () => { for (const level of [1, 2]){ const { end, s, secs } = await play(game, { level, seed: level }); assert.ok(end.won, `level ${level}: ${end.line}`); assert.equal(s.play.games[game].lv, level + 1); assert.equal(s.play.games[game].stars[level - 1], end.stars); assert.equal(s.play.games[game].best[level - 1], end.score); assert.ok(secs > 3 && secs < 240, secs + ' s'); } });
  test(`${game}: later levels, at every size, with less movement, and for one animal alone`, async () => { await play(game, { size: 'small', level: 9 }); await play(game, { size: 'wide', level: 16, calm: true, seed: 2 }); await play(game, { size: 'desk', level: 6, alone: true, seed: 5 }); });
  test(`${game}: the last level can be opened and played to an end`, async () => { await play(game, { level: 99, seed: 1 }); });
  test(`${game}: everything touched anyhow does no harm`, async () => { await play(game, { how: 'silly', level: 7, seed: 3 }); });
  test(`${game}: with Easy-going on nobody loses`, async () => { const { end } = await play(game, { gentle: true, how: 'silly', level: 8, seed: 4 }); assert.ok(end.won); assert.equal(end.stars, 1); });
}

test('a round can be lost: guests leave and babies wake when nobody does anything. It costs nothing, and the next try is kinder', async () => {
  for (const game of ['dinner', 'lullaby']){ const { end, s, p } = await play(game, { how: 'idle', level: 5 }); assert.equal(end.won, false); assert.equal(s.play.games[game].lv, 5); assert.ok(s.hearts > 40, 'it pays its hearts all the same'); assert.ok(end.tip.length > 10); await p.Mi.start(game, s.animals[0].id, 5); assert.ok(p.Mi.run() && !p.Mi.run().over); }
});

test('fetch golf: every hole can be done, par is one more than the best way found, and a level is the same each time', () => {
  const F = page(SIZE.phone, zoo()).Mi.fetchCourse; for (const level of [1, 3, 5, 8, 12, 17, 24, 40, 70, 99]){ const P = F.plan(level), lay = () => { const r = Z.rng(level); return Array.from({ length: P.holes }, (_, i) => F.hole(r, P, i)); }, a = lay(); assert.deepEqual(JSON.stringify(a), JSON.stringify(lay()));
    for (const C of a){ const s = F.solve(C, C.wind, C.start); assert.ok(s.n >= 1 && s.n <= 5, 'level ' + level); assert.equal(C.par, s.n + 1); for (const o of [...C.trees, ...C.moles]) assert.ok(Math.hypot(o.u - C.goal.u, o.v - C.goal.v) > 9 && Math.hypot(o.u - C.start.u, o.v - C.start.v) > 9, 'nothing on the ring or the start'); } }
});

test('hide and sneak: there is a way through every garden that nobody sees', () => {
  const F = page(SIZE.phone, zoo()).Mi.sneak; for (const level of [1, 2, 4, 7, 11, 16, 23, 35, 60, 99]){ const P = F.plan(level), r = Z.rng(level * 7); for (let i = 0; i < 2; i++){ const G = F.garden(r, P); assert.ok(G.way, 'level ' + level); assert.equal(G.berries.length, P.berries); assert.equal(G.seekers.length, P.seekers); let t = 1; for (const w of G.way.parts){ w.steps.forEach(([x, y], n) => { assert.notEqual(G.m[y][x], '#'); if (n) for (const s of G.seekers) assert.ok(!F.sees(G.m, F.onRound(s, t + n / 3.1), x, y, P), 'nobody looks there then'); }); t = w.t; } } }
});

test('the clinic: signs tell the complaints apart, and the best questions lead to the cure within the time', () => {
  const F = page(SIZE.phone, zoo()).Mi.clinic; for (let level = 1; level <= 40; level++) for (let seed = 0; seed < 4; seed++){ const D = F.shift(Z.rng(level * 100 + seed), level), K = D.looks.length, tag = 'level ' + level; assert.ok(D.budget > D.par && D.par > 0, tag); assert.equal(new Set(D.sign.map(s => s.join(''))).size, D.ills.length, tag + ': no two alike'); assert.equal(D.list.length, D.P.patients);
    for (const p of D.list){ const stuck = D.real < 0 ? [-1] : [D.real], facts = Array.from({ length: K }, (_, k) => [k, F.has(D.sign, p.ans, k) || k === D.real]), left = F.fits(D.sign, F.allOf(D.ills.length, p.two, []), facts, p.said, p.fib, stuck); assert.ok(left.some(q => q[0].join() === p.ans.join()), tag + ': the truth is never ruled out'); if (D.real < 0) assert.equal(F.names(left), 1, tag + ': one answer is left when everything has been looked at'); if (!p.fib) assert.ok(F.has(D.sign, p.ans, p.said), 'the first word is true'); } }
});

test('the lullaby: every level has a tune, stars in order, never two too close on one string, and more of them later', () => {
  const p = page(SIZE.phone, zoo()), { Mi, M } = p, n = {}; for (let level = 1; level <= 99; level++){ const [name] = Mi.lullabySong(level), r = Mi.lullabyStars(level, Z.rng(level), M.beats(name)), last = [-9, -9, -9]; assert.ok(M.PIECES[name], name); n[level] = r.stars.length; assert.ok(r.stars.length >= 24, `level ${level}: ${r.stars.length}`); let was = 0; for (const o of r.stars){ assert.ok(o.t >= was && o.lane >= 0 && o.lane < 3); was = o.t; assert.ok(o.t - last[o.lane] > 0.13, `level ${level}, two at once on string ${o.lane}`); last[o.lane] = o.t + o.long; } }
  assert.ok(n[21] > n[1] * 1.8 && n[41] > n[21], 'busier'); assert.ok(Mi.lullabyStars(3, Z.rng(1), null).stars.length > 20, 'without a tune too');
});

test('the lullaby can be played with the sound off, and the kitchen, the clinic and the tub with the keys', async () => {
  const { end } = await play('lullaby', { music: false }); assert.ok(end.won); for (const game of ['bath', 'dinner', 'medicine', 'fetch', 'hide']){ const { p, r } = await play(game, { how: 'idle', max: 3, open: true }); const was = JSON.stringify(r.game.look()); for (let i = 0; i < 90 && JSON.stringify(r.game.look()) === was; i++){ p.key(i % 3 === 2 ? 'Enter' : ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][(i >> 2) % 4]); for (let j = 0; j < 12; j++) await p.step(33); } if (game !== 'dinner') assert.notEqual(JSON.stringify(r.game.look()), was, game + ' answers the keys'); }
});

test('every small picture is there and has something in it', () => {
  const A = require('../zoo/mini-art.js'), S = A.S, used = new Set(); for (const f of [...FILES, 'first-how.js']) for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/put\(g, '(\w+)'/g)) used.add(m[1]);
  for (const id of used) assert.ok(A.ART[id], id); for (const f of Z.FOODS) assert.ok(A.ART[f.id], f.name + ' has a picture');
  for (const [id, [n, list]] of Object.entries(A.ART)){ for (const q of list) assert.ok(S.HUES[q[1]], `${id}: no colour ${q[1]}`); const d = S.paintList(list, n); assert.equal(d.length, n * n); assert.ok(d.filter(Boolean).length > n * n * 0.08, id); }
});
