// The private side game's effects and talking beeps: every sound the game asks for is there, soft and low; everybody who talks has a voice of
// their own; and the beeps follow the words, stop when they are skipped, and obey the switches.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const DIR = path.join(__dirname, '..', 'zoo'), src = f => fs.readFileSync(path.join(DIR, f), 'utf8'), make = root => { new Function('self', 'module', src('chatter.js'))(root); return root.ZooChat; };
const T = require('../zoo/tones.js'), S = require('../zoo/sounds.js');

test('every sound and tune that is asked for anywhere exists', async () => {
  const { load } = await import('../tools/zoo/hear.mjs'), P = load().ZooMusic.PIECES;
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js') && !/^(tones|sounds|chatter)\.js$/.test(f))){
    const s = src(f); for (const m of s.matchAll(/\bsfx\('([\w-]+)'/g)) assert.ok(S.has(m[1]), f + ' ' + m[1]); for (const m of s.matchAll(/\bsfx\([^()']*\? '([\w-]+)' : '([\w-]+)'\)/g)) assert.ok(S.has(m[1]) && S.has(m[2]), f + ' ' + m[0]);
    for (const m of s.matchAll(/\bsfx: '([\w-]+)'/g)) assert.ok(S.has(m[1]), f + ' ' + m[1]); for (const m of s.matchAll(/\b(?:music|tune): '([\w-]+)'/g)) assert.ok(P[m[1]], f + ' ' + m[1]);
  }
  const page = src('index.html'), server = fs.readFileSync(path.join(DIR, '..', 'server', 'zoo.js'), 'utf8'), pos = f => page.indexOf('/zoo/' + f + '"');
  for (const f of ['tones.js', 'sounds.js', 'chatter.js']){ assert.ok(pos(f) > 0 && server.includes(`'${f}'`), f); } assert.ok(pos('tones.js') < pos('sounds.js') && pos('sounds.js') < pos('music.js') && pos('chatter.js') < pos('scenes.js'));
});

test('the effects are soft, low and short, come in takes, and end in silence', async () => {
  const { load, effect, measure } = await import('../tools/zoo/hear.mjs'), root = load(), part = (a, b) => S.NAMES.slice(S.NAMES.indexOf(a), S.NAMES.indexOf(b) + 1), films = part('grass', 'click').concat(part('riffle', 'lullabyend'), part('loudspeaker', 'oldbus')); // a scene has time for a longer one
  for (const n of S.NAMES){
    for (let k = 0; k < S.TAKES; k++){ const d = effect(root, n, k), m = measure(d, true), all = n + ' ' + JSON.stringify(m); assert.ok(m.peak < -6 && m.lufs < -19 && m.lufs > -40, all); assert.ok(m.over1k < -9 && m.over2k < -26, all); assert.ok(m.secs < (films.includes(n) ? 3.6 : 2), all); assert.ok(Math.abs(d[d.length - 1]) < 0.004 && Math.abs(d[0]) < 0.02, n + ' has no click'); }
  }
  let same = 0; for (const n of S.NAMES){ const a = S.make(n, 0), b = S.make(n, 1); if (a.length === b.length && a.every((v, i) => v === b[i])) same++; } assert.ok(same < S.NAMES.length / 3, 'most have takes that differ: ' + same);
  for (const k in T.KINDS) for (const hz of [98, 262, 700]){ const d = T.make(k, hz, .3); assert.ok(d.every(Number.isFinite), k); assert.ok(Math.abs(d[d.length - 1]) < 0.01, k); }
  for (const f of ['tones.js', 'sounds.js']) assert.doesNotMatch(src(f), /Math\.random|createOscillator|fetch\(/);
});

function stage({ calm = false, beeps = true } = {}){
  let now = 0, raf = []; const log = [], el = () => { const e = { kids: [], style: {}, isConnected: true, L: {}, addEventListener(k, f){ e.L[k] = f; }, closest: () => null, replaceChildren(...k){ e.kids = k; e.own = null; }, get textContent(){ return e.own != null ? e.own : e.kids.map(k => k.textContent).join(''); }, set textContent(v){ e.own = v; e.kids = []; } }; return e; };
  const root = { performance: { now: () => now }, requestAnimationFrame: f => raf.push(f), setTimeout: f => f(), document: { hidden: false, createElement: el }, ZooSettings: { calm: () => calm, get: k => k === 'beeps' ? beeps : null }, ZooVoice: require('../zoo/voices.js') };
  root.ZooMusic = { blip(on, hz, dur, vol){ const q = { on, hz, dur, vol, at: now, cut: false }; log.push(q); return () => { q.cut = true; }; } };
  const C = make(root), go = ms => { for (const end = now + ms; now < end;){ now += 16; const l = raf; raf = []; for (const f of l) f(now); } }; return { C, root, log, el, go, set beeps(v){ beeps = v; } };
}
const CAST = ['tell', 'keeper', 'hero', 'gus', 'tiny', 'nana', 'duchess', 'fingers', 'slowe', 'door', 'small', 'flower', 'vet', 'post', 'kid'], LINE = 'I had a hat once, you know. Where is it now?';

test('everybody has a voice of their own, low and soft', async () => {
  const { biquad, measure } = await import('../tools/zoo/hear.mjs'), { C, root } = stage(), kinds = Object.keys(root.ZooVoice.SOUND), sung = new Map();
  for (const who of CAST.concat(kinds)){
    const { v, out } = C.notes(LINE, who); assert.ok(out.length >= 4, who); assert.ok(T.KINDS[v.on], who + ' ' + v.on); const key = v.on + out.map(q => q.hz.toFixed(0)).join(); assert.ok(!sung.has(key), who + ' sounds like ' + sung.get(key)); sung.set(key, who);
    const d = new Float32Array(Math.ceil(T.RATE * (C.time(LINE) + 1))); for (const q of out){ assert.ok(q.hz >= 60 && q.hz <= 720 && q.dur < .3, who + ' ' + q.hz); T.make(v.on, q.hz, q.dur).forEach((x, i) => { d[Math.round(q.i / 38 * T.RATE) + i] += x * q.vol * .6 * .55; }); }
    const m = measure(biquad(d, 'low', 2200), true), all = who + ' ' + JSON.stringify(m); assert.ok(m.lufs < -26 && m.lufs > -43, all); assert.ok(m.over1k < -9 && m.over2k < -26, all); assert.ok(m.peak < -12, all);
  }
  assert.equal(C.voiceOf('Gus'), C.CAST.gus); assert.equal(C.voiceOf('Dr. Slowe'), C.CAST.slowe); assert.equal(C.voiceOf(undefined), C.CAST.tell); C.keeper('Ada'); assert.equal(C.voiceOf('Ada'), C.CAST.keeper); assert.equal(C.voiceOf('Mr. Pim'), C.voiceOf('Mr. Pim'));
  assert.ok(C.voiceOf({ genes: { sp: 'lion' }, stage: 0 }).hz > C.voiceOf({ genes: { sp: 'lion' }, stage: 2 }).hz, 'babies are higher');
  assert.equal(new Set(C.notes(LINE, 'duchess').out.map(q => q.hz.toFixed(1))).size <= 2, true, 'one note, and a question');
});

test('the words come at a steady pace with a breath at the stops, and every letter comes', () => {
  const { C } = stage(); for (const t of ['Hello.', LINE, '...Please?', 'A', 'Three hundred. Okay, 3.5 of them; fine!']){
    let was = 0; for (let s = 0; s < C.time(t) + .1; s += .01){ const n = C.shown(t, s); assert.ok(n >= was && n <= t.length); was = n; } assert.equal(was, t.length); assert.equal(C.shown(t, 1e3), t.length); assert.equal(C.shown(t, 0), 0); }
  assert.ok(C.time('One. Two') > C.time('One, Two') && C.time('One, Two') > C.time('One  Two')); assert.ok(Math.abs(C.time('Hello') - 5 / 38) < 1e-6);
});

test('the beeps follow the words, a few a second, and stop when the line is skipped', () => {
  const a = stage(), box = a.el(); a.C.say(box, LINE, 'hero'); assert.equal(box.textContent, LINE, 'the whole text is there from the start'); a.go(600); const some = a.log.length; assert.ok(some >= 4 && some < 12, 'beeps ' + some); assert.ok(box.kids[0].textContent.length < LINE.length);
  for (let i = 1; i < a.log.length; i++) assert.ok(a.log[i].at - a.log[i - 1].at >= 48, 'not a rattle');
  box.L.click(); assert.equal(box.kids.length, 0); assert.equal(box.textContent, LINE); assert.ok(a.log.at(-1).cut); a.go(2000); assert.equal(a.log.length, some, 'silent after a skip');
  a.C.say(box, LINE, 'hero'); a.go(1000); assert.equal(a.log.length, some, 'the same words again are just there');
  const line = { who: 'Gus', text: LINE }; for (let s = 0; s < .5; s += .016) a.C.follow(line, a.C.shown(LINE, s)); const n = a.log.length; assert.ok(n > some && a.log.at(-1).on === 'brass'); a.C.follow(line, LINE.length); a.C.follow(line, LINE.length); assert.equal(a.log.length, n);
  a.C.mutter('nana', LINE); a.go(400); const m = a.log.length; assert.ok(m > n); a.C.hush(); a.go(2000); assert.equal(a.log.length, m);
});

test('with the switch off or the page hidden there is no beep; with less movement one small murmur', () => {
  const off = stage({ beeps: false }), b = off.el(); off.C.say(b, LINE, 'gus'); off.go(3000); assert.equal(off.log.length, 0); assert.equal(b.textContent, LINE); off.C.key(); assert.equal(off.log.length, 0);
  const hid = stage(); hid.root.document.hidden = true; hid.C.mutter('gus', LINE); hid.go(3000); assert.equal(hid.log.length, 0);
  const c = stage({ calm: true }), d = c.el(); c.C.say(d, LINE, 'gus'); assert.equal(d.textContent, LINE); assert.equal(d.kids.length, 0); assert.equal(c.log.length, 2); const line = { who: 'Tiny', text: LINE }; for (let i = 0; i < 9; i++) c.C.follow(line, LINE.length); assert.equal(c.log.length, 4);
  const M = src('music.js'); assert.match(M, /M\.blip = function[^]{0,120}muted \|\| !\(levels\[1\] > 0\)/, 'mute and the Sounds slider hold for beeps');
});
