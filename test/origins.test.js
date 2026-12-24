// The origins film (site/origins): the men move the way each game allows, every second draws, all the words of the story are there, its files exist
// and stay small, and nothing of it loads until somebody asks.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'site', 'origins'), F = require('../site/origins/film.js'), AT = require('../site/origins/places.js'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// a canvas that draws nothing but refuses numbers that are not numbers, the way a real one silently would not
function fakeCanvas(w, h, log){
  const grad = { addColorStop(k, c){ assert.ok(k >= 0 && k <= 1 && !/NaN|undefined/.test(c), 'gradient ' + k + ' ' + c); } };
  const ctx = new Proxy({ globalAlpha: 1 }, { get: (o, k) => k in o ? o[k] : /^create.*Gradient$/.test(String(k)) ? (...a) => { assert.ok(a.every(Number.isFinite), k + ' ' + a); return grad; } : k === 'createImageData' ? (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }) : (...a) => { log.n++; if (k === 'drawImage') assert.ok(a[0], 'draws a missing picture'); a.forEach(v => { if (typeof v === 'number') assert.ok(Number.isFinite(v), k + ' got ' + v); }); },
    set: (o, k, v) => { if (k === 'globalAlpha') assert.ok(v >= 0 && v <= 1.0001, 'alpha ' + v); o[k] = v; return true; } });
  return { width: w, height: h, getContext: () => ctx };
}
const pictures = Object.fromEntries(F.ART.concat('grain').map(n => [n, { width: 1920, height: 1080 }])), draw = (images, places, w, h, by) => { const log = { n: 0 }, canvas = (x, y) => fakeCanvas(x, y, log), film = F.create({ images, canvas, places }), c = canvas(w, h); for (let t = 0; t <= F.DUR; t += by) film.draw(c.getContext(), w, h, t); return log.n; };
for (const [name, w, h] of [['wide', 1280, 720], ['tall', 390, 844]]) test(`every second draws, ${name}, with all pictures and with none`, () => { assert.ok(draw(pictures, AT, w, h, 1) > 5000); draw({}, {}, w, h, 3); });

test('the shots follow each other without a gap, and none is missing its pictures', () => {
  const shots = F.create({ images: {}, canvas: (w, h) => fakeCanvas(w, h, { n: 0 }), places: AT }).shots; assert.equal(shots[0].a, 0); shots.forEach((s, i) => { if (i) assert.equal(s.a, shots[i - 1].b, s.id + ' starts when the one before it ends'); }); assert.ok(shots[shots.length - 1].b >= F.DUR);
  const have = fs.readdirSync(path.join(DIR, 'art')).filter(f => f !== 'grain.png').map(f => f.replace('.webp', '')).sort(); assert.deepEqual(have, F.ART.slice().sort(), 'every picture is there and none is left over');
  F.STILLS.forEach((s, i) => { assert.ok(s[1] >= s[0] && (!F.STILLS[i + 1] || s[1] < F.STILLS[i + 1][0]), 'still ' + s); });
  for (const s of shots) if (!/title|before2|fin/.test(s.id)) assert.ok(F.STILLS.some(x => x[1] >= s.a && x[1] < s.b), 'the still version leaves out ' + s.id);
});

test('two kinds of chess, shown truthfully: on one the men stand on squares, on the other they stop anywhere', () => {
  const src = read('tools/origins/shots.py'), num = '\\(([\\d.]+),([\\d.]+)\\)', court = [...src.matchAll(new RegExp(`\\(m\\['(\\w+)'\\],${num},${num}\\)`, 'g'))]; assert.equal(court.length, 3);
  for (const [, who, ...n] of court){ const [f, r, F2, R2] = n.map(Number); n.forEach(v => assert.ok(Number.isInteger(+v), who + ' stays on the squares')); const dx = Math.abs(F2 - f), dy = Math.abs(R2 - r); assert.ok({ r: !dx || !dy, n: dx * dy === 2, b: dx === dy }[who[0].toLowerCase()], who + ' moves as it should'); }
  const free = [...src.matchAll(new RegExp(`'(\\w{3})',${num},${num}\\)`, 'g'))]; assert.equal(free.length, 4);
  for (const [, who, ...n] of free){ const [f, r, F2, R2] = n.map(Number), dx = Math.abs(F2 - f), dy = Math.abs(R2 - r), line = Math.min(dx, dy) < .02 || Math.abs(dx - dy) < .02; assert.ok(line, who + ' still goes the way its kind goes'); assert.ok([F2, R2].some(v => Math.abs(v - Math.round(v)) > .15), who + ' does not stop on a square'); if (who[0].toLowerCase() === 'r') assert.ok(Math.min(dx, dy) < .02); if (who[0].toLowerCase() === 'b') assert.ok(Math.abs(dx - dy) < .02); }
});

test('the piece that leaves the squares is a rook, going straight, there and in the last game', () => {
  const src = read('tools/origins/shots.py'), out = [...src.matchAll(/\[\(k,\(([\d.]+),([\d.]+)\),\(([\d.]+),([\d.]+)\)\)\]/g)].map(m => m.slice(1).map(Number)); assert.equal(out.length, 3);
  for (const [f, r, F2, R2] of out){ assert.equal(r, R2); assert.ok(F2 > f); } assert.ok(out[0][2] > 8, 'the first one ends off the board'); assert.equal((src.match(/k=man\('r'/g) || []).length, 2); assert.match(src, /lay\('Pa2 Pb3 Kb1 Nb6','sq'\)/, 'both kings are on the last board');
});

test('the words: the whole story, in order, never on top of each other', () => {
  const said = F.LINES.map(l => l.text.replace('|', ' ')).join(' ');
  for (const s of ['When the Mughals took a new town', 'He asked for a game', "The town's best craftsman", 'every province played it by different rules', 'They turned into arguments', 'They were brothers', 'rivals all their lives', 'Vidhan', 'Anant', 'I will keep the better one, and the man who made it', 'The other would die', 'sixty-four squares', 'Anant drew nothing at all', 'It is too complicated', 'left his door open', 'For fifty years, he played it in secret', 'the freest man in India', 'Hundreds of years later', 'There are no squares', 'The most secret societies in the world', 'out of sight of every throne', 'Outside the box', 'Outside the square', 'it belongs to everyone', 'May the brothers live in peace once more']) assert.ok(said.includes(s), s);
  F.LINES.forEach((l, i) => { const n = F.LINES[i + 1]; assert.ok(!n || l.t + l.d <= n.t, l.id + ' runs into the next line'); assert.ok(l.t + l.d < F.DUR); assert.equal(F.caption(l.t + .3).text, l.text.split('|')[0]); for (const p of l.text.split('|')) assert.ok(p.length < 76, 'too long to read: ' + p); assert.doesNotMatch(l.text, /[\u2013\u2014]/); });
  const says = JSON.parse(read('tools/origins/lines.json')), who = JSON.parse(read('tools/voices/studio-voices.json')).voices; for (const l of F.LINES){ assert.ok(says[l.id] && says[l.id].how, l.id + ' has no direction'); assert.ok(who['origins-' + l.who], 'nobody to say ' + l.id); }
  assert.match(read('site/origins/film.js'), /A legend, made up for Squareless Chess/);
});

test('its files are there and light, and only the story page knows about it, on a press', () => {
  let sum = 0; for (const f of fs.readdirSync(path.join(DIR, 'art'))) sum += fs.statSync(path.join(DIR, 'art', f)).size; assert.ok(sum < 9e6, 'pictures: ' + sum); for (const f of ['music.mp3', F.VOICES]) assert.ok(fs.statSync(path.join(DIR, f)).size < 4.2e6, f);
  const html = read('site/story.html'), page = read('site/story/page.js'); assert.match(html, /data-origins="play"/); assert.doesNotMatch(html, /<script[^>]+origins/); assert.match(page, /closest\('\[data-origins=play\]'\)/); assert.match(page, /hash === 'origins'/);
  for (const f of fs.readdirSync(path.join(ROOT, 'site')).filter(f => /\.(html|js)$/.test(f) && f !== 'story.html' && !/^films\./.test(f))) assert.doesNotMatch(read('site/' + f), /SqOrigins|data-origins/, f);
  assert.doesNotMatch(read('site/films.html'), /<script[^>]+origins/); // the Films page (v4.17) fetches the film on a press too (site/films.js)
});

// ---- the player, in a page made of nothing
function page(o){
  let clock = 0; const rafs = [], heard = {}, made = []; const node = tag => { const e = { tagName: tag.toUpperCase(), style: {}, children: [], attrs: {}, classes: new Set(), listeners: {}, clientWidth: 1280, clientHeight: 720, setAttribute(k, v){ this.attrs[k] = v; }, appendChild(c){ this.children.push(c); c.parent = this; return c; }, remove(){ if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }, addEventListener(k, f){ this.listeners[k] = f; }, contains(){ return true; }, focus(){}, getContext: () => fakeCanvas(1, 1, { n: 0 }).getContext() }; e.classList = { add: c => e.classes.add(c), remove: c => e.classes.delete(c), contains: c => e.classes.has(c), toggle: c => e.classes.has(c) ? e.classes.delete(c) : e.classes.add(c) }; return e; };
  const doc = { hidden: false, head: node('head'), body: node('body'), activeElement: null, createElement: node, getElementById: () => null, addEventListener(){}, removeEventListener(){}, contains: () => true };
  const w = { document: doc, performance: { now: () => clock }, requestAnimationFrame: f => rafs.push(f), addEventListener(k, f){ heard[k] = f; }, removeEventListener(k){ delete heard[k]; }, matchMedia: () => ({ matches: !!o.reduce }), C2LITE: o.lite,
    screen: o.screen || { width: 1280 }, navigator: o.nav || {}, innerWidth: (o.screen || {}).width || 1280, devicePixelRatio: o.dpr || 1,
    Image: class { set src(v){ (o.srcs || []).push(v); this.width = 1920; this.height = 1080; setImmediate(() => o.missing && o.missing.test(v) ? this.onerror() : this.onload()); } }, Audio: class { constructor(s){ this.src = s; this.paused = true; this.volume = 1; this.currentTime = 0; made.push(this); } play(){ this.paused = false; return Promise.resolve(); } pause(){ this.paused = true; } removeAttribute(){} load(){} },
    SquarelessSfx: { muted: () => !!o.muted, toggle(){ o.muted = !o.muted; } }, SquarelessMusic: { on: () => o.music !== false, volume: () => .6, hush(v){ this.hushed = v; } }, SquarelessVoices: { on: () => true, volume: () => .7, stop(){} }, SqOriginsPlaces: AT, setTimeout: () => 0, clearTimeout(){}, localStorage: { getItem: () => null, setItem(){} }, Promise, Math, String, Object, Array, console };
  w.window = w; vm.createContext(w); vm.runInContext(read('site/origins/film.js'), w); vm.runInContext(read('site/origins/player.js'), w); return { w, heard, made, doc, step(s, ms = 50){ for (let i = 0; i < s * 1000 / ms; i++){ clock += ms; rafs.splice(0).forEach(f => f()); } } };
}
const settle = () => new Promise(r => setTimeout(r, 40)), key = (k, p) => p.heard.keydown({ key: k, stopPropagation(){}, preventDefault(){}, target: {} });
test('the player: starts silent, can be held and skipped, and ends by itself', async () => {
  let p = page({}), end = null; p.w.SqOrigins.play({ onDone: s => { end = s; } }); assert.ok(p.made.every(a => a.muted), 'silent until the first picture'); await settle(); p.step(1); assert.equal(p.w.SqOrigins.mode, 'film'); assert.ok(p.made.every(a => !a.muted && !a.paused && a.volume > .4)); assert.equal(p.w.SquarelessMusic.hushed, true);
  key(' ', p); const at = p.w.SqOrigins.second; p.step(2); assert.equal(p.w.SqOrigins.second, at, 'space holds it'); key(' ', p); key('Escape', p); assert.equal(end, true); assert.equal(p.w.SquarelessMusic.hushed, false); assert.equal(p.w.SqOrigins.playing(), false);
  p = page({ lite: true }); end = null; p.w.SqOrigins.play({ onDone: s => { end = s; } }); await settle(); p.step(F.DUR + 2, 500); assert.equal(end, false, 'it ends by itself');
});
test('low graphics, reduced motion and slow computers get the held pictures', async () => {
  for (const o of [{ lite: true }, { reduce: true }]){ const p = page(o); p.w.SqOrigins.play(); await settle(); p.step(1); assert.equal(p.w.SqOrigins.mode, 'still'); }
  const p = page({}); p.w.SqOrigins.play(); await settle(); p.step(6); assert.equal(p.w.SqOrigins.mode, 'film'); p.step(20, 125); assert.equal(p.w.SqOrigins.mode, 'still', 'eight pictures a second is too few');
});

test('new recordings of any length find their place, and one that cannot fit is refused in words', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'og-')), SR = 16000, HOME = JSON.parse(read('tools/origins/lines.json')), run = stretch => {
    const clips = {}; for (const l of F.LINES){ const n = Math.round((HOME[l.id].d * stretch(l.id) + .5) * SR), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
      for (let i = 0; i < n; i++){ const t = i / SR, on = t > .3 && t < n / SR - .3; b.writeInt16LE(on ? Math.round(9000 * Math.sin(t * 1100) * (.6 + .4 * Math.sin(t * 23))) : 0, 44 + i * 2); } clips[l.id] = path.join(dir, l.id + '.wav'); fs.writeFileSync(clips[l.id], b); }
    fs.writeFileSync(path.join(dir, 'clips.json'), JSON.stringify(clips)); return require('node:child_process').spawnSync(process.execPath, [path.join(ROOT, 'tools/origins/voicemix.mjs'), path.join(DIR, 'film.js'), path.join(dir, 'clips.json'), path.join(dir, 'out')], { encoding: 'utf8' }); };
  try {
    let r = run(id => /^n/.test(id) ? 1.05 : 1.12); assert.equal(r.status, 0, r.stderr); const G = require(path.join(dir, 'out', 'film.js')); G.LINES.forEach((l, i) => { const n = G.LINES[i + 1]; assert.equal(l.text, F.LINES[i].text); assert.ok(!n || l.t + l.d <= n.t, l.id + ' runs into the next line'); assert.ok(Math.abs(l.t - HOME[l.id].t) <= 1.2); });
    r = run(id => id === 'k1' ? 2.4 : 1); assert.equal(r.status, 2); assert.match(r.stderr, /better one.*too long.*\[k1\]/s);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a shot in two layers: the near things outrun the far wall while the camera moves, and line up with it halfway', () => {
  const deep = Object.keys(Object.fromEntries([...read('tools/origins/shots.py').matchAll(/DEEP=dict\(([^)]*)\)/g)][0][1].split(',').map(e => e.split('='))));
  assert.ok(deep.length >= 4, 'shots in two layers: ' + deep);
  for (const n of deep){ assert.ok(F.ART.includes(n + '_bg') && F.ART.includes(n + '_near'), n + ' has both layers'); assert.ok(!F.ART.includes(n), n + ' is not also there whole'); }
  // record where each layer is drawn, at the start, the middle and the end of a shot
  const rec = (images, s, k) => { const calls = [], ctx = new Proxy({ globalAlpha: 1 }, { get: (o, key) => key in o ? o[key] : /Gradient$/.test(String(key)) ? () => ({ addColorStop(){} }) : key === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : (...a) => { if (key === 'drawImage') calls.push(a); }, set: (o, key, v) => { o[key] = v; return true; } }), mk = () => ({ getContext: () => ctx }), film = F.create({ images, canvas: mk, places: AT }); film.draw(ctx, 1280, 720, s.a + (s.b - s.a) * k); return calls; };
  const shots = F.create({ images: {}, canvas: () => fakeCanvas(1, 1, { n: 0 }), places: AT }).shots;
  for (const id of ['throne', 'workshop']){ const s = shots.find(x => x.id === id), bg = { width: 1920, height: 1080, id: 'bg' }, near = { width: 1920, height: 1080, id: 'near' }, images = { [id + '_bg']: bg, [id + '_near']: near };
    const size = k => { const c = rec(images, s, k), b = c.find(a => a[0] === bg), n = c.find(a => a[0] === near); assert.ok(b && n, id + ' draws both layers'); return n[3] / b[3]; };
    const a = size(.02), m = size(.5), z = size(.98), out = s.par === undefined || s.par > 0; assert.ok(Math.abs(m - 1) < .02, id + ' lines up halfway: ' + m); assert.ok(out ? z > m && m > a : z < m && m < a, id + ' near layer ' + [a, m, z]); }
});

test('big sharp screens get the 2560 by 1440 pictures, and fall back to the 1920 ones for any that are missing; phones and low graphics never ask for them', async () => {
  let o = { screen: { width: 1440 }, dpr: 2, nav: { deviceMemory: 8 }, srcs: [], missing: /art-hd\/dawn\./ }, p = page(o); p.w.SqOrigins.play(); await settle(); await settle();
  assert.ok(o.srcs.some(s => s.startsWith('/origins/art-hd/throne')), 'asks for the big pictures'); assert.ok(o.srcs.includes('/origins/art/dawn.webp'), 'falls back when one is missing'); assert.ok(o.srcs.includes('/origins/art/grain.png'));
  for (const q of [{ screen: { width: 390 }, dpr: 3 }, { screen: { width: 1440 }, dpr: 2, nav: { deviceMemory: 4 } }, { screen: { width: 2560 }, lite: true }, { screen: { width: 2560 }, nav: { connection: { saveData: true } } }]){ q.srcs = []; const pp = page(q); pp.w.SqOrigins.play(); await settle(); assert.ok(q.srcs.length && q.srcs.every(s => !s.includes("art-hd")), JSON.stringify(q) + " " + q.srcs.length + " " + q.srcs.find(s => s.includes("art-hd"))); }
  const hd = path.join(DIR, 'art-hd'); if (fs.existsSync(hd)){ let sum = 0; for (const f of fs.readdirSync(hd)){ assert.ok(fs.existsSync(path.join(DIR, 'art', f)), 'every big picture has a small one: ' + f); sum += fs.statSync(path.join(hd, f)).size; } assert.ok(sum < 16e6, 'big pictures: ' + sum); }
});
