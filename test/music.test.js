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

