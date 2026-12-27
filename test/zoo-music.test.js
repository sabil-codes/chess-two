// The private side game's music: every tune the game may ask for is there, written correctly, soft and low (sines, nothing up high, no sweeps),
// unlike the others, and played on time, round and round, with no gap or pile-up at the join.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..'), FILES = ['music.js', 'music-places.js', 'music-minis.js', 'music-holidays.js', 'music-chapters.js', 'monkey-music.js'];
const src = f => fs.readFileSync(path.join(ROOT, 'zoo', f), 'utf8');
const NEW = { places: ['beach', 'forest', 'night', 'snow'], minis: ['mini-bath', 'mini-dinner', 'mini-fetch', 'mini-medicine', 'mini-lullaby', 'mini-hide'],
  holidays: ['holiday-valentine', 'holiday-spring', 'holiday-summer', 'holiday-autumn', 'holiday-winter'], chapters: ['ch7', 'ch8', 'ch9', 'ch10', 'ch11', 'ch12'],
  monkey: ['monk-worry', 'monk-room', 'monk-heart', 'monk-trip', 'monk-job', 'monk-bongo'] };
const NAMES = Object.values(NEW).flat();

// a stand-in for the browser's sound: it keeps every tone asked for, and its clock moves when a test says so
function load(){
  const log = [], timers = []; let ctx;
  const param = () => ({ value: 1, sets: [], setValueAtTime(v, t){ this.sets.push(['set', v, t]); }, linearRampToValueAtTime(v, t){ this.sets.push(['lin', v, t]); }, exponentialRampToValueAtTime(v, t){ this.sets.push(['exp', v, t]); }, setTargetAtTime(v, t){ this.sets.push(['to', v, t]); } });
  class AudioContext {
    constructor(){ ctx = this; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    createGain(){ return { gain: param(), connect(){}, disconnect(){} }; }
    createBiquadFilter(){ return { frequency: param(), Q: param(), connect(){} }; }
    createOscillator(){ const o = { type: 'sine', frequency: param(), connect(g){ o.g = g; }, start(t){ o.t = t; log.push(o); }, stop(t){ o.end = t; } }; return o; }
  }
  const root = { AudioContext }, setTimeout = (fn, ms) => { const id = timers.length + 1; timers.push({ id, fn, at: (ctx ? ctx.currentTime : 0) + ms / 1000 }); return id; }, clearTimeout = id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers[i].fn = null; };
  for (const f of FILES) new Function('self', 'localStorage', 'setTimeout', 'clearTimeout', src(f))(root, { getItem: () => null, setItem(){} }, setTimeout, clearTimeout);
  const go = to => { for (;;){ const next = timers.filter(x => x.fn && x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!next) break; ctx.currentTime = Math.max(ctx.currentTime, next.at); const fn = next.fn; next.fn = null; fn(); } ctx.currentTime = to; };
  return { M: root.ZooMusic, log, go, jump: t => { ctx.currentTime = t; } };
}
const { M } = load();

test('every tune the game may ask for is there, and each file is sent to the page', () => {
  for (const n of NAMES) assert.ok(M.PIECES[n] && M.PIECES[n].loop && M.PIECES[n].title, n);
  for (const n of ['opening', 'yard', 'house', 'farewell', 'fanfare']) assert.ok(M.PIECES[n], n);
  assert.equal(new Set(NAMES.map(n => M.PIECES[n].title)).size, NAMES.length);
  const page = src('index.html'), server = fs.readFileSync(path.join(ROOT, 'server', 'zoo.js'), 'utf8');
  for (const f of FILES){ assert.match(server, new RegExp("'" + f.replace('.', '\\.') + "'")); assert.ok(page.includes('/zoo/' + f), f); }
  assert.ok(page.indexOf('/zoo/music.js') < page.indexOf('/zoo/music-places.js') && page.indexOf('/zoo/music-chapters.js') < page.indexOf('/zoo/game.js'), 'in order');
});

test('every bar is full and every note and chord can be read', () => {
  for (const [name, p] of Object.entries(M.PIECES)) p.parts.forEach((q, i) => {
    const per = (q.step || 2) * (q.meter || 4), where = name + ' part ' + (i + 1);
    for (const mel of [q.mel, ...(q.and || []).map(x => x.mel)]){
      const bars = mel.split('|').map(b => b.trim().split(/\s+/));
      assert.equal(bars.length, q.chords.length, where + ' bars');
      bars.forEach((b, k) => { assert.equal(b.length, per, where + ' bar ' + (k + 1)); for (const x of b) assert.match(x, /^(-|_|[A-G][#b]?[2-5])$/, where); });
    }
    for (const c of q.chords) assert.match(c, /^[A-G][#b]?(m|7|maj7|m7|sus|add9|6|7sus)?(\/[A-G][#b]?)?$/, where);
    for (const k of ['bassPat', 'arpPat', 'tap']) if (q[k]) assert.equal(q[k].split(' ').length, per, where + ' ' + k);
  });
});

test('the sound rule: sines only, level tones, nothing strong up high, never loud', () => {
  for (const f of FILES){ const s = src(f); assert.doesNotMatch(s, /'(square|sawtooth|triangle|custom)'|createPeriodicWave|createBufferSource|frequency\.(linear|exponential|setTarget|setValueCurve)/, f); }
  for (const name of NAMES){
    const t = load(); t.M.play(name); t.go(M.plan(name).length);
    assert.ok(t.log.length > 100, name);
    for (const o of t.log){
      assert.equal(o.type, 'sine'); assert.equal(o.frequency.sets.length, 0, name + ': no sweep');
      const peak = Math.max(...o.g.gain.sets.map(s => s[1])), hz = o.frequency.value;
      assert.ok(hz < 1400, name + ' ' + hz); if (hz > 800) assert.ok(peak < 0.025, `${name}: ${hz} Hz at ${peak}`);
      assert.ok(hz > 30 && peak <= 0.2 && o.end > o.t, name);
    }
    const edges = t.log.flatMap(o => [[o.t, Math.max(...o.g.gain.sets.map(s => s[1]))], [o.end, -Math.max(...o.g.gain.sets.map(s => s[1]))]]).sort((a, b) => a[0] - b[0]);
    let now = 0, top = 0; for (const [, v] of edges) top = Math.max(top, now += v);
    assert.ok(top < 1.5, name + ' cannot clip after the master level (0.55): ' + top);
  }
});

test('no two tunes share a shape', () => {
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 };
  const pitch = n => NOTE[n.slice(0, -1)] + 12 * n.slice(-1);
  // seven notes in a row, by the steps between them (so in any key and at any speed)
  const shapes = name => { const t = M.plan(name).tune, out = new Set(); for (let i = 0; i + 6 < t.length; i++){ let k = ''; for (let j = i; j < i + 6; j++) k += (pitch(t[j + 1].note) - pitch(t[j].note)) + ','; out.add(k); } return out; };
  const all = Object.keys(M.PIECES).map(n => [n, shapes(n)]);
  for (const [a, x] of all) for (const [b, y] of all) if (a < b) for (const k of x) assert.ok(!y.has(k), `${a} and ${b} share ${k}`);
  const ways = new Set(NAMES.map(n => { const p = M.PIECES[n], q = p.parts[0]; return [p.bpm, q.meter || 4, q.step || 2, q.voice, q.chords[0]].join(); }));
  assert.equal(ways.size, NAMES.length);
});

test('a loop goes round on the beat, and a page that was asleep gets no pile of late notes', () => {
  for (const name of ['mini-bath', 'night', 'mini-lullaby']){
    const t = load(), p = t.M.plan(name), round = p.length + p.gap; t.M.play(name); t.go(round * 2.5);
    const n = p.bars[0].ev[0].f, first = t.log.filter(o => o.t >= 0.09 && o.t < 0.11 && Math.abs(o.frequency.value - n) < 0.01).length;
    for (const k of [1, 2]) assert.equal(t.log.filter(o => Math.abs(o.t - 0.1 - k * round) < 1e-6 && Math.abs(o.frequency.value - n) < 0.01).length, first, name + ' round ' + k);
    for (const o of t.log) assert.ok(o.t >= 0.09);
  }
  const t = load(); t.M.play('beach'); t.go(10); const had = t.log.length; t.jump(400); t.go(401);
  const late = t.log.slice(had); assert.ok(late.length > 5 && late.length < 60, 'a few bars, not six minutes of them: ' + late.length);
  for (const o of late) assert.ok(o.t >= 400);
});

test('playing: a new tune ends the old, a missing name is silent, a tune played once stops', () => {
  const t = load(); t.M.play('yard'); assert.equal(t.M.now(), 'yard'); t.go(5);
  t.M.play('beach'); assert.equal(t.M.now(), 'beach'); assert.ok(t.M.clock().t <= 0);
  t.M.play('no-such-tune'); assert.equal(t.M.now(), null); assert.equal(t.M.clock(), null);
  const n = t.log.length; t.go(30); assert.equal(t.log.length, n);
  t.M.play('fanfare'); t.go(60); const m = t.log.length; t.go(120); assert.equal(t.log.length, m);
  t.M.stop(); assert.equal(t.M.now(), null);
});

test('the lullaby can be tapped along to: every note is on a beat, and the clock says where it is', () => {
  const b = M.beats('mini-lullaby');
  assert.ok(b.tune.length >= 30); assert.equal(b.gap, 0);
  for (const n of b.tune){ assert.ok(n.beat); assert.ok(Math.abs(n.t / b.beat - Math.round(n.t / b.beat)) < 1e-6); assert.ok(n.t < b.length); }
  for (let i = 1; i < b.tune.length; i++) assert.ok(b.tune[i].t - b.tune[i - 1].t > 0.9, 'slow enough for a small hand');
  b.tune[0].t = 99; assert.equal(M.beats('mini-lullaby').tune[0].t, 0, 'a copy');
  const t = load(); t.M.play('mini-lullaby'); t.go(5.1);
  assert.equal(t.M.clock().name, 'mini-lullaby'); assert.ok(Math.abs(t.M.clock().t - 5) < 1e-6); assert.equal(t.M.clock().round, 0);
  t.go(b.length - 1 + 0.1); assert.ok(Math.abs(t.M.clock().t - (b.length - 1)) < 1e-6, 'still this round, though the next is lined up'); assert.equal(t.M.clock().round, 0);
  t.go(b.length + 2.1); assert.ok(Math.abs(t.M.clock().t - 2) < 1e-6); assert.equal(t.M.clock().round, 1);
  assert.equal(M.beats('no-such-tune'), null);
});
