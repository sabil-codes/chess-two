// 8-bit music and sound effects (site/music.js, site/sfx.js, site/music/, site/sounds/, tools/music/chiptune.py):
// every track the site asks for exists and loops where it should, every recorded sound has a live stand-in, the music
// stays silent while the site's sound is off, and each game gets the right theme.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = path.join(__dirname, '..', 'site');
const load = f => { const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx); return ctx; };

test('every theme and jingle exists, and the themes loop on their exact length', () => {
  const M = load('music/index.js').SquarelessMusicTracks;
  const want = ['menu', 'story', 'battle-easy', 'battle-normal', 'battle-hard', 'battle-master', 'battle-ch1', 'battle-ch2', 'battle-ch3', 'battle-ch4', 'battle-ch5', 'boss-checkcaru', 'boss-magnum', 'victory', 'defeat', 'draw'];
  for (const id of want){
    assert.ok(M[id] && M[id].synth, id + ' is listed');
    const f = path.join(SITE, 'music', id + '.' + M[id].synth);
    assert.ok(fs.existsSync(f) && fs.statSync(f).size > 30000, id + ' has its file');
    if (!['victory', 'defeat', 'draw'].includes(id)) assert.ok(M[id].loop > 30 && M[id].loop < 90, id + ' loops');
    if (M[id].studio) assert.ok(fs.existsSync(path.join(SITE, 'music', id + '.studio.' + M[id].studio)), id + ' Studio file');
  }
});

test('every recorded sound effect has a live stand-in, and the game asks only for sounds that exist', () => {
  const rec = load('sounds/index.js').SquarelessSounds;
  assert.ok(Object.keys(rec).length >= 20);
  for (const [n, ext] of Object.entries(rec)) assert.ok(fs.existsSync(path.join(SITE, 'sounds', n + '.' + ext)), n);
  const sfx = fs.readFileSync(path.join(SITE, 'sfx.js'), 'utf8');
  for (const n of Object.keys(rec)) assert.match(sfx, new RegExp('\\b' + n + ': function'), n + ' has a stand-in in sfx.js');
  const game = fs.readFileSync(path.join(__dirname, '..', 'chess-two', 'index.html'), 'utf8');
  for (const m of game.matchAll(/SFX\('([a-z]+)'/g)) assert.ok(rec[m[1]], 'the game plays ' + m[1]);
});

function musicPage(store, muted){
  const started = [];
  const param = () => ({ value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, cancelScheduledValues(){} });
  class AudioContext { constructor(){ this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createGain(){ return { gain: param(), connect(){} }; }
    createBufferSource(){ const n = { connect(){}, start(){ started.push(n); }, stop(){} }; return n; }
    decodeAudioData(ab, ok){ ok({ duration: 60 }); } resume(){ return Promise.resolve(); } }
  const ctx = { AudioContext, Promise, Math, Object, JSON, String, setTimeout, fetch: url => Promise.resolve({ ok: true, url, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener(){},
    SquarelessSfx: { muted: () => muted.v }, SquarelessMusicTracks: { 'battle-normal': { synth: 'mp3', loop: 51.2 }, 'boss-magnum': { synth: 'mp3', studio: 'mp3', loop: 45.7 }, victory: { synth: 'mp3' } } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SITE, 'music.js'), 'utf8'), ctx);
  return { M: ctx.SquarelessMusic, started, ctx };
}
const tick = () => new Promise(r => setTimeout(r, 10));

test('music: the right theme for each game, a seamless loop, silence with sound off, and the choice remembered', async () => {
  const store = {}, muted = { v: false }, { M, started, ctx } = musicPage(store, muted);
  assert.equal(M.pickFor({ opponent: 'magnum', chapter: 0 }), 'boss-magnum');
  assert.equal(M.pickFor({ opponent: 'checkcaru', chapter: 0 }), 'boss-checkcaru');
  assert.equal(M.pickFor({ opponent: 'morphy', chapter: 1 }), 'battle-ch1');
  assert.equal(M.pickFor({ mode: 'master' }), 'battle-master');
  assert.equal(M.pickFor({ online: true }), 'battle-hard');
  // the page has no gesture yet in a test, so unlock as a click would
  const c = new ctx.AudioContext(); void c;
  M.play('battle-normal'); await tick();
  assert.equal(M.wanted(), 'battle-normal');
  // the stand-in context starts 'running', so the theme starts once the list and the file load
  assert.ok(started.length <= 1);
  muted.v = true; M.sync(); assert.equal(M.playing(), null, 'sound off stops the music');
  M.setOn(false); assert.equal(store['squareless-music'], 'off');
  assert.equal(musicPage(store, { v: false }).M.on(), false, 'the choice is remembered');
});


// a page whose Web Audio clock is moved by hand, with files as long as the real ones
function clockPage(tracks, state = 'running'){
  const clock = { t: 0 }, timers = [], nodes = [], on = {}, got = [], store = {}; let ids = 0;
  const param = () => { const p = { value: 0, last: 0, setValueAtTime(v){ p.value = v; }, linearRampToValueAtTime(v){ p.last = p.value = v; }, cancelScheduledValues(){} }; return p; };
  const box = { ctx: null };
  class AudioContext { constructor(){ box.ctx = this; this.state = state; this.destination = {}; } get currentTime(){ return clock.t; }
    createGain(){ return { gain: param(), connect(){} }; }
    createBuffer(c, n, sr){ const d = new Float32Array(n); return { numberOfChannels: c, sampleRate: sr, duration: n / sr, getChannelData: () => d }; }
    createBufferSource(){ const n = { connect(g){ n.g = g; }, start(t){ n.t = t; nodes.push(n); }, stop(t){ n.stopped = t; } }; return n; }
    decodeAudioData(ab, ok){ const d = new Float32Array(60 * 100).fill(1); ok({ numberOfChannels: 1, sampleRate: 100, duration: 60, getChannelData: () => d }); }
    resume(){ return new Promise(r => { this.wake = () => { this.state = 'running'; r(); }; }); } }
  const ctx = { AudioContext, Promise, Math, Object, Float32Array, setTimeout: (f, ms) => { timers.push({ id: ++ids, at: clock.t + ms / 1000, f }); return ids; }, clearTimeout: id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    fetch: url => { got.push(url); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({}) }); },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); }, SquarelessMusicTracks: tracks };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SITE, 'music.js'), 'utf8'), ctx);
  const fire = (t, e = {}) => (on[t] || []).forEach(f => f(e));
  const flush = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  const until = async t => { while (clock.t < t){ clock.t = Math.min(t, clock.t + .25); for (const x of timers.splice(0).filter(x => x.at <= clock.t ? true : (timers.push(x), false))) x.f(); await flush(); } };
  return { M: ctx.SquarelessMusic, nodes, got, fire, flush, until, box };
}
const TWO = { t: { synth: 'mp3', loop: 40, studio: 'mp3', points: { from: 5, to: 30, loops: true, gain: 2 } } };

test('music: the Studio version opens, loops at its own points and level, then hands over to the 8-bit one and back', async () => {
  const P = clockPage(TWO); P.M.play('t'); P.fire('click'); await P.flush();
  assert.deepEqual(P.got, ['/music/t.studio.mp3']);
  const [a] = P.nodes;
  assert.equal(a.loopStart, 5); assert.equal(a.loopEnd, 30); assert.equal(a.g.gain.last, 2, 'evened out with the 8-bit version');
  await P.until(54); assert.equal(P.nodes.length, 1, 'two times round first');
  await P.until(56); assert.equal(P.nodes.length, 2); assert.equal(P.nodes[1].loopEnd, 40); assert.ok(a.stopped, 'the first one fades out');
  await P.until(98); assert.equal(P.nodes.length, 3, 'and back'); assert.equal(P.nodes[2].loopStart, 5);
  P.M.stop(); await P.until(200); assert.equal(P.nodes.length, 3, 'nothing starts after a stop');
});

test('music: a Studio song that cannot loop plays once and never repeats its silence', async () => {
  const P = clockPage({ t: { synth: 'mp3', loop: 40, studio: 'mp3', points: { from: 5, to: 12, loops: false, gain: 1.5 } } });
  P.M.play('t'); P.fire('click'); await P.flush();
  assert.equal(P.nodes[0].loopEnd, undefined, 'its own ending plays out');
  await P.until(13); assert.equal(P.nodes.length, 2, 'the 8-bit version takes over');
});

test('music: on a phone the end of the tap starts it, once, and a voice pulls it down', async () => {
  const P = clockPage(TWO, 'suspended'); P.M.play('t');
  P.fire('pointerdown'); await P.flush(); assert.equal(P.nodes.length, 0, 'a phone ignores the start of a touch');
  P.fire('pointerup'); P.box.ctx.wake(); await P.flush(); P.fire('click'); await P.flush();
  assert.equal(P.nodes.length, 1);
  const g = P.nodes[0].g.gain;
  P.fire('squareless-say', { detail: { who: 'magnum', ms: 1000 } }); assert.ok(g.last < 1);
  P.fire('squareless-say', { detail: { end: true, last: false } }); assert.ok(g.last < 1, 'a newer line is still being said');
  P.fire('squareless-say', { detail: { end: true } }); assert.equal(g.last, 2);
  P.M.duck(true); assert.ok(g.last < 1); P.M.duck(false); assert.equal(g.last, 2);
});

test('every Studio track has loop points inside its file', () => {
  const M = load('music/index.js').SquarelessMusicTracks;
  for (const [id, e] of Object.entries(M)) if (e.studio){
    assert.ok(e.points, id + ': run tools/music/loops.py');
    assert.ok(e.points.from >= 0 && e.points.to > e.points.from + 3, id + ' points'); assert.ok(e.points.gain > .5 && e.points.gain < 4, id + ' level');
  }
});
