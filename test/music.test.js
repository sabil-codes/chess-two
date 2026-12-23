// The music and the sound effects (site/music.js, site/sfx.js, site/sound-panel.js): every theme has its pieces and every
// piece its file, one plays at a time with a good while of nothing after it, the next page carries on, a phone needs the
// end of a tap, a voice comes first, and music, sounds and voices each have their own switch and level.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = path.join(__dirname, '..', 'site'), read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const load = f => { const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read(f), ctx); return ctx; };
const onDisk = (dir, f) => { const [name, v] = f.split('?v='), b = fs.readFileSync(path.join(SITE, dir, name)); assert.equal(v, require('node:crypto').createHash('sha256').update(b).digest('hex').slice(0, 8), name + ' has a new address when it changes'); return b.length; };

test('every theme has its pieces, every piece its file, and nothing lies about unused', () => {
  const T = load('music/index.js').SquarelessMusicTracks, used = new Set(Object.values(T.themes).flat());
  for (const id of ['menu', 'story', 'battle-easy', 'battle-normal', 'battle-hard', 'battle-master', 'battle-ch1', 'battle-ch2', 'battle-ch3', 'battle-ch4', 'battle-ch5', 'boss-checkcaru', 'boss-magnum', 'victory', 'defeat', 'draw']) assert.ok(T.themes[id].length, id);
  for (const id of used){ const p = T.pieces[id], size = onDisk('music', p.file); assert.ok(size > 60e3 && size < 1.3e6, id + ' ' + size); assert.ok(p.secs > 8 && p.secs < 130); }
  assert.deepEqual(Object.keys(T.pieces).filter(p => !used.has(p)), []);
  assert.deepEqual(fs.readdirSync(path.join(SITE, 'music')).sort(), [...Object.values(T.pieces).map(p => p.file.split('?')[0]), 'index.js'].sort());
  assert.match(read('about.html'), /Salamander Grand Piano.*Alexander Holm/s, 'the piano is credited, as its licence asks');
});

test('every sound effect has its file and a stand-in, and the pages ask only for sounds that exist', () => {
  const rec = load('sounds/index.js').SquarelessSounds, sfx = load('sfx.js').SquarelessSfx;
  const takes = Object.keys(rec).filter(n => /-\d+$/.test(n));   // (Dec 23) move-2, move-3 ...: more takes of a sound (tools/scene-audio/foley.py)
  for (const n of takes) assert.ok(sfx.SOUNDS.includes(n.replace(/-\d+$/, '')), n + ' is a take of a known sound');
  assert.deepEqual(Object.keys(rec).filter(n => !takes.includes(n)).sort(), [...sfx.SOUNDS].filter(n => !sfx.OFF.includes(n)).sort());   // (Dec 23) the sounds taken off have no file
  for (const [n, ext] of Object.entries(rec)) onDisk('sounds', n + '.' + ext);
  const pages = [path.join(__dirname, '..', 'chess-two', 'index.html'), ...fs.readdirSync(SITE).filter(f => /\.(js|html)$/.test(f)).map(f => path.join(SITE, f)), ...fs.readdirSync(path.join(SITE, 'story')).filter(f => /\.js$/.test(f)).map(f => path.join(SITE, 'story', f))];
  let n = 0; for (const f of pages) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:\bSFX|\bsfx|SquarelessSfx\.play|\bsound)\('([a-z]+)'/g)){ if (f.endsWith('index.html') && m[0].startsWith('sfx(')) continue; n++; assert.ok(rec[m[1]] || sfx.OFF.includes(m[1]), path.basename(f) + ' plays ' + m[1]); }
  assert.ok(n > 25);
  const rule = fs.readFileSync(pages[0], 'utf8').match(/RULE_SOUND = \{(.*?)\};/)[1]; for (const m of rule.matchAll(/\['([a-z]+)'/g)) assert.ok(rec[m[1]] || sfx.OFF.includes(m[1]), m[1]);
});

test('no page makes a buzz, a square wave or a high tone of its own', () => {
  for (const f of [path.join(__dirname, '..', 'chess-two', 'index.html'), path.join(__dirname, '..', 'jellybrawl', 'index.html'), path.join(SITE, 'sfx.js'), path.join(SITE, 'clip-video.js')]){
    const s = fs.readFileSync(f, 'utf8'); assert.doesNotMatch(s, /'(square|sawtooth|triangle)'/, path.basename(f));
    for (const m of s.matchAll(/\btone\((\d+),\s*(\d+)/g)) assert.ok(+m[1] <= 400 && +m[2] <= 400, m[0]);
  }
});

// a page whose clock is moved by hand: site/music.js with a stand-in Web Audio and pieces of known length
const LIST = { pieces: { a: { file: 'a.mp3', secs: 60 }, b: { file: 'b.mp3', secs: 60 }, end: { file: 'end.mp3', secs: 8 } }, themes: { t: ['a', 'b'], u: ['b'], victory: ['end'] } };
function page(o = {}){
  const clock = { t: 0 }, timers = [], nodes = [], on = {}, got = [], store = o.store || {}, session = o.session || {}, box = {}; let ids = 0;
  const param = () => { const p = { value: 1, goal: 1, setValueAtTime(v){ p.goal = p.value = v; }, linearRampToValueAtTime(v){ p.goal = p.value = v; }, cancelScheduledValues(){} }; return p; };
  class AudioContext { constructor(){ box.ctx = this; this.state = o.state || 'running'; this.destination = {}; this.gains = []; } get currentTime(){ return clock.t; }
    createGain(){ const g = { gain: param(), connect(){} }; this.gains.push(g); return g; }
    createBufferSource(){ const n = { connect(g){ n.g = g; }, start(t, at){ n.at = at; n.ends = t + n.buffer.secs - at; nodes.push(n); }, stop(t){ n.stopped = t; n.ends = Math.min(n.ends, t); } }; return n; }
    decodeAudioData(ab, ok){ ok({ secs: ab.secs }); } resume(){ return new Promise(r => { this.wake = () => { this.state = 'running'; r(); }; }); } }
  const ctx = { AudioContext, Promise, Date: { now: () => (o.now || 0) + clock.t * 1000 }, setTimeout: (f, ms) => { timers.push({ id: ++ids, at: clock.t + ms / 1000, f }); return ids; }, clearTimeout: id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    fetch: url => { got.push(url.replace('/music/', '').replace('.mp3', '')); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ secs: LIST.pieces[got[got.length - 1]].secs }) }); },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, sessionStorage: { getItem: k => session[k] ?? null, setItem: (k, v) => { session[k] = v; }, removeItem: k => { delete session[k]; } },
    addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); }, SquarelessMusicTracks: LIST };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('music.js'), ctx);
  const fire = (t, e = {}) => (on[t] || []).forEach(f => f(e)), flush = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  const until = async t => { while (clock.t < t){ clock.t = Math.min(t, clock.t + .5); for (const n of nodes) if (!n.done && n.ends <= clock.t){ n.done = true; if (n.onended) n.onended(); } for (const x of timers.splice(0)) if (x.at <= clock.t) x.f(); else timers.push(x); await flush(); } };
  return { M: ctx.SquarelessMusic, nodes, got, fire, flush, until, box, store, session, clock };
}
const begin = async (P, id = 't') => { P.M.play(id); P.fire('click'); await P.flush(); };

test('music: a piece plays to its end, then a good while of nothing, then the next one', async () => {
  const P = page(); await begin(P); assert.deepEqual(P.got, ['a']); assert.ok(!P.nodes[0].loop, 'never looped');
  await P.until(61); assert.equal(P.M.playing(), null); P.fire('click'); await P.flush(); assert.equal(P.nodes.length, 1, 'a click does not cut the quiet short');
  await P.until(74); assert.equal(P.nodes.length, 1); await P.until(92); assert.deepEqual(P.got, ['a', 'b']);
  P.M.play('t'); await P.flush(); assert.equal(P.nodes.length, 2, 'asking again changes nothing');
  P.M.play('u'); await P.flush(); assert.equal(P.nodes.length, 2, 'a theme that shares the piece lets it play on'); assert.equal(P.M.playing(), 'u');
  P.M.stop(); await P.until(300); assert.equal(P.nodes.length, 2, 'nothing starts after a stop');
});

test('music: another page carries on where this one left off, and starts afresh much later', async () => {
  const store = {}, session = {}, P = page({ store, session }); await begin(P); await P.until(20); P.fire('pagehide');
  const Q = page({ store, session, now: 21000 }); await begin(Q); assert.deepEqual(Q.got, ['a']); assert.ok(Math.abs(Q.nodes[0].at - 20) < 1);
  const R = page({ store, session, now: 90000 }); await begin(R); assert.deepEqual(R.got, ['b'], 'the next piece'); assert.equal(R.nodes[0].at, 0);
});

test('music: the end of a game plays once, and nothing after it', async () => {
  const P = page(); await begin(P); P.M.jingle('victory'); await P.flush(); assert.ok(P.nodes[0].stopped); assert.equal(P.got[1], 'end'); await P.until(200); assert.equal(P.nodes.length, 2);
});

test('music: on a phone the end of the tap starts it, once; a voice and a pause pull it down', async () => {
  const P = page({ state: 'suspended' }); P.M.play('t');
  P.fire('pointerdown'); await P.flush(); assert.equal(P.nodes.length, 0, 'a phone ignores the start of a touch');
  P.fire('pointerup'); P.box.ctx.wake(); await P.flush(); P.fire('click'); await P.flush(); assert.equal(P.nodes.length, 1);
  const g = P.nodes[0].g.gain;
  P.fire('squareless-say', { detail: { who: 'x', ms: 1000 } }); assert.ok(g.goal < 1); P.fire('squareless-say', { detail: { end: true, last: false } }); assert.ok(g.goal < 1, 'a newer line is still being said');
  P.fire('squareless-say', { detail: { end: true } }); assert.equal(g.goal, 1); P.M.duck(true); assert.ok(g.goal < 1); P.M.duck(false); assert.equal(g.goal, 1);
});

test('music: its own switch and level, remembered; a muted film leaves the setting alone', async () => {
  const P = page(); await begin(P); P.M.setOn(false); assert.equal(P.store['squareless-music'], 'off'); assert.equal(P.M.playing(), null); assert.equal(page({ store: P.store }).M.on(), false);
  P.M.setOn(true); await P.flush(); assert.equal(P.M.playing(), 't', 'on again starts at once');
  P.M.setVolume(.2); assert.ok(P.box.ctx.gains[0].gain.goal < .1); assert.equal(page({ store: P.store }).M.volume(), .2); P.M.setVolume(0); assert.equal(P.M.playing(), null);
  P.M.setVolume(.6); await P.flush(); P.M.hush(true); assert.equal(P.M.playing(), null); assert.equal(P.M.on(), true); P.M.hush(false); await P.flush(); assert.equal(P.M.playing(), 't');
});

test('music: who had silenced the whole site before keeps the quiet, and only then', () => {
  assert.equal(page({ store: { 'squareless-sound': 'off' } }).M.on(), false); assert.equal(page().M.on(), true);
  const store = {}; page({ store }); store['squareless-sound'] = 'off'; assert.equal(page({ store }).M.on(), true, 'turning sounds off later leaves the music on');
});

test('music: the right theme for each game', () => {
  const M = page().M; assert.equal(M.pickFor({ opponent: 'magnum', chapter: 0 }), 'boss-magnum'); assert.equal(M.pickFor({ opponent: 'morphy', chapter: 1 }), 'battle-ch1'); assert.equal(M.pickFor({ opponent: 'x', chapter: 13 }), 'battle-ch3');
  assert.equal(M.pickFor({ mode: 'master' }), 'battle-master'); assert.equal(M.pickFor({ online: true }), 'battle-hard'); assert.equal(M.file('t'), 'music/a.mp3'); assert.equal(M.file('nope'), 'music/open-file.mp3');
});

test('the Sound menu is on every page with music, and on the game page', () => {
  const site = read('site.js'), game = fs.readFileSync(path.join(__dirname, '..', 'chess-two', 'index.html'), 'utf8');
  assert.match(site, /sound-panel\.js/); assert.match(game, /'sound-panel\.js'/); assert.match(game, /id="levels"/); assert.match(read('site.css'), /#music-toggle\.silent/);
  for (const n of ['Music', 'Sounds', 'Voices']) assert.match(read('sound-panel.js'), new RegExp("\\['" + n + "'"));
});
