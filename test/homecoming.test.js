// The homecoming scene (site/homecoming): the smothered mate in the stars is a real one, every second of the film draws,
// the words are all there, its files exist and stay small, and nothing of it loads until somebody asks.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'site', 'homecoming'), F = require('../site/homecoming/film.js'), MEN = require('../site/homecoming/men.js'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('the mate in the sky is a real smothered mate', () => {
  const g = require('../engine/chess.js').create(F.MATE.fen), all = () => g.moves().map(m => m.uci);
  assert.ok(g.move(F.MATE.moves[0])); assert.deepEqual(all(), ['f8g8'], 'after the queen sacrifice Black has one move: take her with the rook');
  assert.ok(g.move(F.MATE.moves[1])); assert.ok(g.move(F.MATE.moves[2])); assert.deepEqual([g.status().winner, g.status().code], ['w', 'checkmate']);
});

// a canvas that draws nothing but refuses numbers that are not numbers, the way a real one silently would not
function fakeCanvas(w, h, log){
  const grad = { addColorStop(k, c){ assert.ok(k >= 0 && k <= 1 && !/NaN|undefined/.test(c), 'gradient ' + k + ' ' + c); } };
  const ctx = new Proxy({ globalAlpha: 1 }, { get: (o, k) => k in o ? o[k] : /^create.*Gradient$/.test(String(k)) ? (...a) => { assert.ok(a.every(Number.isFinite), k + ' ' + a); return grad; } : k === 'createPattern' ? () => ({}) : k === 'createImageData' ? (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }) : (...a) => { log.n++; if (k === 'drawImage') assert.ok(a[0], 'draws a missing picture'); a.forEach(v => { if (typeof v === 'number') assert.ok(Number.isFinite(v), k + ' got ' + v); }); },
    set: (o, k, v) => { if (k === 'globalAlpha') assert.ok(v >= 0 && v <= 1.0001, 'alpha ' + v); o[k] = v; return true; } });
  return { width: w, height: h, getContext: () => ctx };
}
test('every second draws, wide and tall, with all pictures and with none', () => {
  const log = { n: 0 }, canvas = (w, h) => fakeCanvas(w, h, log), all = Object.fromEntries(F.ART.concat('grain').map(n => [n, { width: 2048, height: 1152 }]));
  for (const [w, h] of [[1280, 720], [390, 844]]) for (const images of [all, {}]){ const film = F.create({ images, canvas, men: images === all ? MEN : undefined }), c = canvas(w, h); for (let t = 0; t <= F.DUR; t += images === all ? .5 : 2) film.draw(c.getContext(), w, h, t); }
  assert.ok(log.n > 1e4);
});

test('no clouds and no lines in the sky: the pieces are stars, three thousand each', () => {
  const src = read('site/homecoming/film.js'), art = fs.readdirSync(path.join(DIR, 'art')); assert.ok(!art.some(f => /cloud/.test(f))); assert.doesNotMatch(src, /\.stroke\(|\.lineTo\(W \/|setLineDash/);
  assert.equal(Buffer.from(MEN.data, 'base64').length, MEN.n * 6 * 10); assert.deepEqual(fs.readdirSync(path.join(DIR, 'art')).filter(f => f !== 'grain.png').map(f => f.replace('.webp', '')).sort(), F.ART.slice().sort(), 'no picture is left over');
});

test('the words: in order, never on top of each other, spoken as written', () => {
  const said = F.LINES.map(l => l.text).join(' ');
  for (const s of ["Why'd you want me to take you to homecoming?", 'kind of spaced out', "a lot going on inside your head", "I don't really get you", 'if anyone really does', 'really interesting', 'have a fun time', "Why'd you want to go with me?", 'I like playing games with you.', 'teach me the smothered mate', 'I definitely can']) assert.ok(said.includes(s), s);
  F.LINES.forEach((l, i) => { const n = F.LINES[i + 1]; assert.ok(!n || l.t + l.d <= n.t, l.id + ' runs into the next line'); assert.equal(F.caption(l.t + .3).text, l.text); });
  const at = id => F.LINES.find(l => l.id === id); assert.ok(at('h1').t + at('h1').d <= 46.45, 'she is heard before he closes his eyes'); assert.ok(at('g3').t + at('g3').d <= 90.75, 'and he before he blinks again'); assert.ok(F.TURN >= at('h11').t + at('h11').d && F.TURN + 1.9 <= at('g5').t, 'he turns after her words and before his'); assert.ok(at('g6').t + at('g6').d <= 113);
  for (const id of ['g1', 'h1', 'g4', 'h10', 'h11', 'g5', 'g6']) assert.ok(Math.abs(F.MOUTH[id].length / 12 - at(id).d) < .2, id + ': the lips last as long as the words');
  assert.equal(F.caption(20), null, 'the opening is left alone'); assert.equal(F.caption(94), null, 'so is the quiet after he blinks');
  assert.ok(F.STILLS.every((s, i) => s[1] <= F.DUR && (!i || s[0] > F.STILLS[i - 1][0])));
});

test('its files are there, and small enough to send to a phone', () => {
  let kb = 0; for (const f of F.ART.map(n => 'art/' + n + '.webp').concat('art/grain.png', 'music.mp3', F.VOICES, 'men.js')) kb += fs.statSync(path.join(DIR, f)).size / 1024;
  assert.ok(kb < 6500, Math.round(kb) + ' KB');
});

test('the story page offers it and loads nothing of it by itself', () => {
  const html = read('site/story.html'), js = read('site/story/page.js'); assert.match(html, /data-homecoming="play"/); assert.match(js, /data-homecoming/); assert.doesNotMatch(html, /src="\/homecoming/);
  assert.match(read('server/assets.js'), /'\/homecoming\/'/, 'its scripts get versioned addresses');
});

// the player, in a page made of cardboard
function page(opts){
  const heard = {}, made = [], el = tag => ({ tag, tagName: tag.toUpperCase(), style: {}, attrs: {}, kids: [], className: '', clientWidth: opts.cw || 1000, clientHeight: opts.ch || 560, setAttribute(k, v){ this.attrs[k] = v; }, appendChild(e){ this.kids.push(e); return e; }, remove(){ this.gone = true; }, contains(){ return true; }, focus(){}, addEventListener(t, f){ (this.on || (this.on = {}))[t] = f; }, getContext: () => fakeCanvas(1, 1, { n: 0 }).getContext(),
    get classList(){ const e = this, has = c => e.className.split(' ').includes(c); return { contains: has, add(c){ if (!has(c)) e.className += ' ' + c; }, remove(c){ e.className = e.className.split(' ').filter(x => x !== c).join(' '); }, toggle(c){ has(c) ? this.remove(c) : this.add(c); } }; } });
  let clock = 0; const rafs = [], store = {}; class Audio { constructor(src){ this.src = src; this.paused = true; this.currentTime = 0; this.volume = 1; made.push(this); } play(){ this.paused = false; return Promise.resolve(); } pause(){ this.paused = true; } removeAttribute(){} load(){} }
  class Image { constructor(){ this.width = 2048; this.height = 1152; } set src(v){ this.url = v; queueMicrotask(() => this.onload()); } }
  const doc = { head: el('head'), body: el('body'), activeElement: null, hidden: false, createElement: el, getElementById: () => null, contains: () => false, addEventListener(){}, removeEventListener(){} };
  const sfx = { m: !!opts.muted, muted(){ return this.m; }, toggle(){ this.m = !this.m; } }, w = { document: doc, Audio, Image, devicePixelRatio: opts.dpr || 1, performance: { now: () => clock }, matchMedia: () => ({ matches: !!opts.reduce }), C2LITE: opts.lite, requestAnimationFrame: f => rafs.push(f), addEventListener(t, f){ heard[t] = f; }, removeEventListener(){}, SqHomecomingFilm: F, SquarelessSfx: sfx, RegularChess: opts.chess ? require('../engine/chess.js') : undefined, RegularChessAI: opts.chess ? require('../engine/chess-ai.js') : undefined, SquarelessMusic: { on: () => opts.music !== false, volume: () => .6, hush(h){ this.hushed = h; } } };
  w.window = w; vm.runInNewContext(fs.readFileSync(path.join(DIR, 'player.js'), 'utf8'), Object.assign(w, { localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, setTimeout: () => 0, clearTimeout(){}, Promise, console }));
  return { w, heard, made, doc, step(s, ms = 50){ for (let i = 0; i < s * 1000 / ms; i++){ clock += ms; rafs.splice(0).forEach(f => f()); } } };
}
const settle = () => new Promise(r => setTimeout(r, 20));
test('the player: plays through, can be skipped, and follows the sound switches', async () => {
  let p = page({}), end = null; p.w.SqHomecoming.play({ onDone: s => { end = s; } }); assert.ok(p.made.every(a => a.muted), 'silent until the first picture'); await settle(); p.step(1); assert.equal(p.w.SqHomecoming.mode, 'film'); assert.ok(p.made.every(a => !a.muted && !a.paused && a.volume > .4)); assert.equal(p.w.SquarelessMusic.hushed, true);
  p.heard.keydown({ key: ' ', stopPropagation(){}, preventDefault(){}, target: {} }); const at = p.w.SqHomecoming.second; p.step(3); assert.equal(p.w.SqHomecoming.second, at, 'space holds it'); assert.ok(p.made.every(a => a.paused)); p.heard.keydown({ key: ' ', stopPropagation(){}, preventDefault(){}, target: {} });
  p.step(F.DUR + 1); assert.equal(end, false, 'it ends by itself'); assert.equal(p.w.SquarelessMusic.hushed, false); assert.equal(p.w.SqHomecoming.playing(), false);
  p = page({ music: false }); p.w.SqHomecoming.play(); await settle(); p.step(1); assert.equal(p.made[0].volume, 0, 'music switched off stays off'); assert.ok(p.made[1].volume > 0);
  p = page({ muted: true }); end = null; p.w.SqHomecoming.play({ onDone: s => { end = s; } }); await settle(); p.step(1); assert.ok(p.made.every(a => a.muted)); p.heard.keydown({ key: 'Escape', stopPropagation(){}, preventDefault(){}, target: {} }); assert.equal(end, true);
});
test('low graphics, reduced motion and slow computers get the held pictures', async () => {
  for (const o of [{ lite: true }, { reduce: true }]){ const p = page(o); p.w.SqHomecoming.play(); await settle(); p.step(2); assert.equal(p.w.SqHomecoming.mode, 'still'); }
  const p = page({}); p.w.SqHomecoming.play(); await settle(); p.step(20); assert.equal(p.w.SqHomecoming.mode, 'film', 'twenty pictures a second is fine'); p.step(20, 125); assert.equal(p.w.SqHomecoming.mode, 'still', 'eight is not');
});
test('new recordings of any length find their place, and one that cannot fit is refused in words', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'hc-')), SR = 16000, HOME = JSON.parse(read('tools/homecoming/lines.json')), run = stretch => {
    const clips = {}; for (const l of F.LINES){ const n = Math.round((HOME[l.id].d * stretch(l.id) + .7) * SR), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
      for (let i = 0; i < n; i++){ const t = i / SR, on = t > .3 && t < n / SR - .4; b.writeInt16LE(on ? Math.round(9000 * Math.sin(t * 1100) * (.6 + .4 * Math.sin(t * 23))) : 0, 44 + i * 2); } clips[l.id] = path.join(dir, l.id + '.wav'); fs.writeFileSync(clips[l.id], b); }
    fs.writeFileSync(path.join(dir, 'clips.json'), JSON.stringify(clips)); return require('node:child_process').spawnSync(process.execPath, [path.join(ROOT, 'tools/homecoming/voicemix.mjs'), path.join(DIR, 'film.js'), path.join(dir, 'clips.json'), path.join(dir, 'out')], { encoding: 'utf8' }); };
  try {
    let r = run(id => id === 'h3' ? 1.7 : id === 'g3' ? 1.3 : id === 'g2' ? .7 : 1.15); assert.equal(r.status, 0, r.stderr); const G = require(path.join(dir, 'out', 'film.js')), at = id => G.LINES.find(l => l.id === id);
    G.LINES.forEach((l, i) => { const n = G.LINES[i + 1]; assert.equal(l.text, F.LINES[i].text); assert.ok(!n || l.t + l.d <= n.t, l.id + ' runs into the next line'); }); assert.ok(at('h1').t + at('h1').d <= 46.45 && at('g3').t + at('g3').d <= 90.75 && at('h9').t + at('h9').d < at('g2').t); assert.ok(G.TURN >= at('h11').t + at('h11').d && G.TURN + 1.9 <= at('g5').t); assert.ok(Math.abs(G.MOUTH.h11.length / 12 - at('h11').d) < .2);
    r = run(id => id === 'h11' ? 3 : 1); assert.equal(r.status, 2); assert.match(r.stderr, /smothered mate.*too long/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a big sharp screen on a quick computer gets the 1440p film, and gives it up again when it cannot keep up', async () => {
  const p = page({ cw: 1600, ch: 1000, dpr: 2 }); p.w.SqHomecoming.play(); await settle(); p.step(1);
  const cv = () => p.made.length >= 0 && p.doc.body.kids.find(k => k.tag === 'section').kids.find(k => k.tag === 'canvas');
  assert.ok(cv().width * cv().height > 3.0e6, 'more than 1080p: ' + cv().width + 'x' + cv().height);
  p.step(8, 40); assert.ok(cv().width * cv().height <= 2.4e6, 'twenty-five pictures a second: back to 1080p first'); assert.equal(p.w.SqHomecoming.mode, 'film');
  const q = page({}); q.w.SqHomecoming.play(); await settle(); q.step(1); const c2 = q.doc.body.kids.find(k => k.tag === 'section').kids.find(k => k.tag === 'canvas'); assert.ok(c2.width <= 1000, 'a small screen draws no more pixels than it has');
});

// the game in the sky: the film stops before the queen moves, the board is the player's, and the film goes on with the position it was left in
function box(p){ return p.doc.body.kids.find(k => k.tag === 'section'); }
function touch(p, f, r){ const E = F.create({ images: {}, canvas: (w, h) => fakeCanvas(w, h, { n: 0 }) }), at = E.where(1000, 560, f, r); box(p).on.pointerup({ clientX: at.x, clientY: at.y, target: {} }); }
test('the sky becomes a game: the smothered mate can be played, and the film goes on as she asks her question', async () => {
  const p = page({ chess: true }); p.w.SqHomecoming.play(); await settle(); p.step(F.PLAY.at + .3);
  assert.equal(p.w.SqHomecoming.second, F.PLAY.at, 'the film holds still while you play'); assert.ok(p.made.every(a => a.paused), 'and so does its sound');
  p.step(2); touch(p, 3, 4); touch(p, 7, 8); p.step(3);                     // 1. Qg8+ Rxg8, the only move Maya has
  touch(p, 8, 6); touch(p, 6, 7); p.step(4);                                // 2. Nf7#
  assert.ok(p.w.SqHomecoming.second >= F.PLAY.back, 'after the mate the film goes on, from just before her next line: ' + p.w.SqHomecoming.second);
  assert.ok(p.w.SqHomecoming.second < F.PLAY.back + 2); assert.ok(p.made.every(a => !a.paused), 'with its sound');
  p.step(F.DUR); assert.equal(p.w.SqHomecoming.playing(), false, 'and ends by itself');
});
test('the game: any legal move, Maya answers, and "Back to her" or doing nothing hands it back to the film', async () => {
  let p = page({ chess: true }); p.w.SqHomecoming.play(); await settle(); p.step(F.PLAY.at + 2.5); touch(p, 7, 2); touch(p, 7, 4); p.step(3);   // g4, not the mate
  touch(p, 8, 8); assert.equal(p.w.SqHomecoming.second, F.PLAY.at, 'Black\'s pieces are not yours to move: the film is still waiting');
  const back = box(p).kids.find(k => k.tag === 'div').kids.find(k => k.attrs['data-homecoming'] === 'back'); assert.equal(back.hidden, false); back.onclick(); p.step(1);
  assert.ok(p.w.SqHomecoming.second >= F.PLAY.back, 'Back to her'); assert.equal(back.hidden, true);
  p = page({ chess: true }); p.w.SqHomecoming.play(); await settle(); p.step(F.PLAY.at + 2 + F.PLAY.idle + 1);
  assert.ok(p.w.SqHomecoming.second > F.PLAY.at && p.w.SqHomecoming.second < F.PLAY.at + 3, 'left alone, the film plays its own mate: ' + p.w.SqHomecoming.second);
  p = page({}); p.w.SqHomecoming.play(); await settle(); p.step(F.PLAY.at + 2); assert.ok(p.w.SqHomecoming.second > F.PLAY.at + 1, 'without the rules of chess loaded, the film simply plays on');
});
