// The private side game's music: every tune the game may ask for is there, written correctly, soft and low (sines, nothing up high, no sweeps),
// unlike the others, and played on time, round and round, with no gap or pile-up at the join.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..'), FILES = ['tones.js', 'sounds.js', 'music.js', 'music-places.js', 'music-minis.js', 'music-holidays.js', 'music-algeria.js', 'music-chapters.js', 'monkey-music.js', 'words-music.js', 'trains-music.js', 'wild-music.js'];
const src = f => fs.readFileSync(path.join(ROOT, 'zoo', f), 'utf8');
const NEW = { places: ['beach', 'forest', 'night', 'snow'], algeria: ['alg-yard', 'alg-beach', 'alg-forest', 'alg-night', 'alg-house', 'alg-evening', 'holiday-yennayer', 'holiday-eid'], minis: ['mini-bath', 'mini-dinner', 'mini-fetch', 'mini-medicine', 'mini-lullaby', 'mini-hide'],
  holidays: ['holiday-valentine', 'holiday-spring', 'holiday-summer', 'holiday-autumn', 'holiday-winter'], chapters: ['ch7', 'ch8', 'ch9', 'ch10', 'ch11', 'ch12'],
  monkey: ['monk-worry', 'monk-room', 'monk-heart', 'monk-trip', 'monk-job', 'monk-bongo', 'monk-coin', 'monk-gun', 'monk-lamp', 'monk-slow'], hers: ['her-song', 'her-far', 'her-lab', 'her-wheels', 'her-alone', 'her-home'],
  trains: ['trains-ride', 'trains-algiers', 'trains-constantine', 'trains-kabylia', 'trains-timimoun', 'trains-tassili', 'trains-home'], wild: ['wild-day', 'wild-work', 'wild-night', 'wild-ash', 'wild-free'] };
const NAMES = Object.values(NEW).flat();

// a stand-in for the browser's sound: it keeps every tone asked for, and its clock moves when a test says so
function load(){
  const log = [], timers = []; let ctx;
  const param = () => ({ value: 1, sets: [], setValueAtTime(v, t){ this.sets.push(['set', v, t]); }, linearRampToValueAtTime(v, t){ this.sets.push(['lin', v, t]); }, exponentialRampToValueAtTime(v, t){ this.sets.push(['exp', v, t]); }, setTargetAtTime(v, t){ this.sets.push(['to', v, t]); } });
  class AudioContext {
    constructor(){ ctx = this; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    createGain(){ return { gain: param(), connect(){}, disconnect(){} }; }
    createBiquadFilter(){ return { frequency: param(), Q: param(), connect(){} }; }
createBuffer(c, n){ return { length: n, getChannelData: () => new Float32Array(n) }; }
    createBufferSource(){ const o = { playbackRate: param(), connect(g){ o.g = g; }, start(t){ o.t = t; o.end = t + o.buffer.length / 22050; log.push(o); }, stop(){} }; return o; }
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
    for (const c of q.chords) assert.match(c, /^[A-G][#b]?(m|7|maj7|m7|sus|add9|6|7sus|9|m9|m6|7b9|m7b5|dim|aug)?(\/[A-G][#b]?)?$/, where);
    for (const [k, v] of [['bassPat', q.bassPat], ['arpPat', q.arpPat], ['tap', q.tap], ...Object.entries(q.drums || {})]) if (v) for (const bar of v.split('|')) assert.equal(bar.trim().split(/\s+/).length, per, where + ' ' + k);
  });
});

test('the sound rule: sines only, no hiss, nothing strong up high, all about equally loud, never close to clipping', async () => {
  for (const f of FILES){ const s = src(f); assert.doesNotMatch(s, /'(square|sawtooth|triangle|custom)'|createPeriodicWave|createOscillator|Math\.random/, f); }
  const { load: hear, tune, measure } = await import('../tools/zoo/hear.mjs'), root = hear();
  for (const name of Object.keys(root.ZooMusic.PIECES)){
    const m = measure(tune(root, name, { to: 45 })), all = name + ' ' + JSON.stringify(m);
    assert.ok(m.lufs > -36 && m.lufs < -27, all); assert.ok(m.peak < -6, all); assert.ok(m.over1k < -12, all); assert.ok(m.over2k < -28, all);
  }
});

test('a tune that goes round comes back changed, and its melody stays the same', () => {
  for (const name of NAMES.concat('yard', 'house', 'puzzle')){
    assert.ok(M.rounds(name) > 1, name); const a = M.plan(name, 0), b = M.plan(name, 1), sum = p => p.bars.flatMap(q => q.ev.map(e => e.lane + e.kind + e.f.toFixed(0))).join();
    assert.notEqual(sum(a), sum(b), name); assert.equal(a.length, b.length, name); assert.deepEqual(a.tune.map(n => n.note), b.tune.map(n => n.note), name);
    for (const e of a.bars.flatMap(q => q.ev)){ assert.ok(e.f > 40 && e.f < 1100 && e.vol > 0 && Number.isFinite(e.t), name + ' ' + e.kind + ' ' + e.f); assert.ok(M.PLACE[e.lane], e.lane); }
  }
});

test('no two tunes share a shape', () => {
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 };
  const pitch = n => NOTE[n.slice(0, -1)] + 12 * n.slice(-1);
  // (one mother's song in six shapes is meant to be the same song)
  // seven notes in a row, by the steps between them (so in any key and at any speed)
  const shapes = name => { const t = M.plan(name).tune, out = new Set(); for (let i = 0; i + 6 < t.length; i++){ let k = ''; for (let j = i; j < i + 6; j++) k += (pitch(t[j + 1].note) - pitch(t[j].note)) + ','; out.add(k); } return out; };
  const all = Object.keys(M.PIECES).map(n => [n, shapes(n)]);
  for (const [a, x] of all) for (const [b, y] of all) if (a < b && !(a.startsWith('her-') && b.startsWith('her-'))) for (const k of x) assert.ok(!y.has(k), `${a} and ${b} share ${k}`);
  const ways = new Set(NAMES.map(n => { const p = M.PIECES[n], q = p.parts[0]; return [p.bpm, q.meter || 4, q.step || 2, q.voice, q.chords[0]].join(); }));
  assert.equal(ways.size, NAMES.length);
});

test('a loop goes round on the beat, and a page that was asleep gets no pile of late notes', () => {
  for (const name of ['mini-bath', 'night', 'mini-lullaby']){
    const t = load(), p = t.M.plan(name), round = p.length + p.gap; t.M.play(name); t.go(round * 2.5);
    const near = at => t.log.filter(o => Math.abs(o.t - at) < 1e-6).length, first = near(0.1); assert.ok(first > 2, name);
    for (const k of [1, 2]) assert.ok(near(0.1 + k * round) >= first, name + ' round ' + k);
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

test('her song: every version is made of her two notes, only the last one says its last note, and the first machine climbs the same three', () => {
  const tune = n => M.plan(n).tune.map(q => q.note); for (const n of NEW.hers){ const l = tune(n); assert.ok(l.some((q, i) => q === 'G4' && l[i + 1] === 'E4') , n); if (n !== 'her-home') assert.notEqual(l[l.length - 1], 'C4', n + ' must not get home'); }
  const whole = tune('her-home'); assert.equal(whole[whole.length - 1], 'C4'); assert.equal(whole.filter(q => q === 'C4').length, 1, 'once, at the end'); assert.ok(!tune('her-song').includes('C4'));
  assert.match(src('sounds.js'), /presspour: \(\) => \[\.\.\.run\('toy', 'C4 E4 G4'/);
});
