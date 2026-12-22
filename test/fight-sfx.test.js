// The sound of the boxing match (site/fight-sfx.js): every move is heard, the crowd takes the right side, the Sound button
// and a pause silence it, phones wait for a tap, voices come first, and the file is the one the tool made.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = path.join(__dirname, '..', 'site'), read = f => fs.readFileSync(path.join(SITE, f), 'utf8');

// a page with sfx.js and fight-sfx.js, a clock we turn by hand, and a note of every sound that starts
async function page(o = {}){
  const on = {}, going = [], played = [], made = [], fetched = [], said = o.opts;
  const store = o.store || {};
  let ctx;
  const param = v => ({ value: v, log: [], setValueAtTime(x, t){ this.value = x; this.log.push([x, t]); }, linearRampToValueAtTime(x, t){ this.log.push([x, t]); this.goal = x; }, exponentialRampToValueAtTime(){}, cancelScheduledValues(){} });
  class AudioContext { constructor(){ ctx = this; this.state = o.locked ? 'suspended' : 'running'; this.currentTime = 1; this.sampleRate = 8000; this.destination = { dest: true }; }
    createGain(){ const g = { gain: param(1), connect(t){ this.to = t; }, disconnect(){} }; made.push(g); return g; }
    createStereoPanner(){ return { pan: param(0), connect(t){ this.to = t; }, disconnect(){} }; }
    createBufferSource(){ const s = { playbackRate: param(1), connect(t){ this.to = t; }, start: (t, off, dur) => { const at = S.SHEET.at, n = Object.keys(at).find(k => dur !== undefined ? Math.abs(at[k][0] - off) < .001 : s.loop && k === 'murmur'); played.push({ name: n, t, vol: s.to.gain, s }); if (dur) going.push([t + dur + .1, s]); }, stop(t){ s.stopped = t === undefined ? -1 : t; } }; return s; }
    decodeAudioData(ab, ok){ const n = 50 * 8000, d = new Float32Array(n), a = S.SHEET.at.light0[0]; d[Math.round(a * 8000)] = .9; ok({ duration: 50, sampleRate: 8000, getChannelData: () => d }); }
    resume(){ this.state = 'running'; return Promise.resolve(); } }
  const w = { AudioContext, Promise, setTimeout, clearTimeout, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); },
    SquarelessSounds: {}, SquarelessFightOpts: said, fetch: u => { fetched.push(u); return Promise.resolve({ ok: !o.missing, status: o.missing ? 404 : 200, arrayBuffer: () => Promise.resolve({}) }); } };
  w.window = w; vm.createContext(w); vm.runInContext(read('sfx.js'), w); vm.runInContext(read('fight-sfx.js'), w);
  const S = w.SquarelessFightSfx, fire = (t, d) => (on[t] || []).forEach(f => f({ detail: d })), rest = () => new Promise(r => setTimeout(r, 5));
  const P = { w, S, played, fetched, fire, rest, made, get ctx(){ return ctx; }, tap(){ fire('pointerdown'); fire('click'); },
    ev(d){ fire('squareless-fight', d); }, names(){ return played.splice(0).map(p => p.name).filter(n => n !== 'murmur'); }, later(s){ ctx.currentTime += s; for (const g of going.splice(0)) if (g[0] < ctx.currentTime) g[1].onended(); else going.push(g); } };
  if (!o.raw){ P.tap(); P.ev({ type: 'step', x: 0, y: 0, z: 0, power: .3, by: 'near' }); await rest(); assert.ok(S.ready(), 'the file is open'); played.length = 0; P.later(1); }
  return P;
}
const hit = (by, power, y = .85) => ({ type: 'hit', by, power, kind: 'jab', x: .1, y, z: 0 });

test('the sound file is the one the tool made, and every sound is inside it', async () => {
  const { SHEET } = (await page()).S, f = fs.readFileSync(path.join(SITE, 'sounds', 'fight.mp3')), { LIST } = await import('../tools/music/fight-sounds.mjs');
  assert.equal(SHEET.file, 'fight.mp3?v=' + crypto.createHash('sha256').update(f).digest('hex').slice(0, 8), 'run node tools/music/fight-sounds.mjs again');
  assert.deepEqual(Object.keys(SHEET.at), LIST.map(l => l[0]));
  let end = 0; for (const [n, [at, len]] of Object.entries(SHEET.at)){ assert.ok(at > end, n + ' starts after the one before it'); assert.ok(len > .05 && len < 10); end = at + len; }
  assert.ok(f.length < 320e3, 'a small download: ' + f.length);
});

test('every move in the ring is heard', async () => {
  const P = await page(), one = (e, want) => { P.later(3); P.ev(e); const n = P.names(); assert.ok(n.some(x => want.test(x)), JSON.stringify(e) + ' played ' + n); return n; };
  one({ type: 'swing', by: 'near', power: .4, x: 0, y: .8 }, /^swish/); one({ type: 'block', by: 'far', power: .4, x: 0, y: .8 }, /^block/);
  one({ type: 'step', by: 'far', power: .3, x: 0, y: 0 }, /^step/); one(hit('near', 1), /^light/); one(hit('near', 2.1), /^heavy/); one(hit('near', 1, .5), /^body/);
  one({ type: 'fall', by: 'far', power: 1.5, x: 0, y: 0 }, /^fall/); one({ type: 'start' }, /^bell$/); one({ type: 'check', by: 'near' }, /^ooh/);
  one({ type: 'over', by: 'near' }, /^roar$/); P.later(3); P.ev({ type: 'start' }); P.names(); one({ type: 'over', by: 'far' }, /^aww$/); one({ type: 'over', by: null }, /^applause$/);
  P.ev({ type: 'something new' }); P.ev(null);
  const seen = new Set(); let last = ''; for (let i = 0; i < 40; i++){ P.later(3); P.ev({ type: 'block', by: 'near', power: .4, x: 0 }); const n = P.names()[0]; assert.notEqual(n, last, 'never the same take twice running'); seen.add(last = n); } assert.equal(seen.size, 3);
});

test('the crowd is on your side, and takes none with two players on one screen', async () => {
  let P = await page(); P.ev(hit('near', 1)); assert.ok(P.names().some(n => /^cheer/.test(n))); P.later(4); P.ev(hit('far', 1)); assert.ok(P.names().some(n => /^ooh/.test(n)));
  P.later(4); P.ev(hit('near', 2.2)); assert.ok(P.names().includes('roar')); P.later(4); P.ev({ type: 'fall', by: 'near', power: 1, x: 0 }); assert.ok(P.names().some(n => /^ooh/.test(n)), 'you went down');
  P = await page({ opts: { home: () => false } }); P.ev(hit('far', 1)); assert.ok(P.names().some(n => /^cheer/.test(n)));
  P.later(.5); P.ev(hit('far', 1)); assert.ok(!P.names().some(n => /^cheer|^ooh/.test(n)), 'one reaction at a time');
  P.ev(hit('far', 2.2)); assert.ok(P.names().includes('roar'), 'but a big blow takes over');
});

test('Sound off means silence, nothing fetched, and what was playing stops', async () => {
  const off = await page({ raw: true, store: { 'squareless-sound': 'off' } }); off.tap(); off.ev(hit('near', 1)); await off.rest(); assert.equal(off.fetched.length, 0); assert.equal(off.played.length, 0);
  const P = await page(); P.ev(hit('near', 2)); const going = P.played.slice(); assert.ok(going.length > 1);
  P.w.SquarelessSfx.setMuted(true); assert.equal(P.made[0].gain.value, 0, 'the shared level is down at once'); P.played.length = 0; P.ev(hit('near', 2)); assert.equal(P.played.length, 0); assert.ok(going.every(p => p.s.stopped !== undefined));
  P.w.SquarelessSfx.setMuted(false); assert.equal(P.made[0].gain.value, .5); P.ev(hit('near', 2)); assert.ok(P.played.length > 1);
});

test('silent while paused or before a game', async () => {
  let live = true; const P = await page({ opts: { live: () => live } }); P.ev(hit('near', 1)); const going = P.played.splice(0); assert.ok(going.some(p => p.name === 'murmur'));
  live = false; P.ev(hit('near', 1)); assert.equal(P.played.length, 0); assert.ok(going.every(p => p.s.stopped < P.ctx.currentTime + .5), 'and the crowd fades');
  const html = fs.readFileSync(path.join(__dirname, '..', 'chess-two', 'index.html'), 'utf8'); assert.match(html, /'sfx\.js','fight-sfx\.js'/); assert.match(html, /SquarelessFightOpts = \{live:\(\) => !st\.paused/);
});

test('on a phone nothing plays until a tap, then it does, and the file is fetched once', async () => {
  const P = await page({ raw: true, locked: true }), S = P.w.SquarelessSfx;
  assert.equal(S.audio(), null); P.ev(hit('near', 1)); await P.rest(); assert.equal(P.played.length, 0); assert.ok(!P.S.ready());
  P.tap(); await P.rest(); P.ev({ type: 'start' }); await P.rest(); P.later(.1); P.ev({ type: 'step', by: 'near', x: 0 }); assert.ok(P.S.ready()); assert.ok(P.played.some(p => p.name === 'bell'), 'the bell of a match that began while the file was opening');
  P.ev(hit('near', 1)); assert.ok(P.played.some(p => /^light/.test(p.name))); assert.equal(P.fetched.length, 1); assert.match(P.fetched[0], /^\/sounds\/fight\.mp3\?v=[0-9a-f]{8}$/);
});

test('a missing file is tried three times and never throws', async () => {
  const P = await page({ raw: true, missing: true }); P.tap(); for (let i = 0; i < 8; i++){ P.ev(hit('near', 1)); await P.rest(); } assert.equal(P.fetched.length, 3); assert.equal(P.played.length, 0);
});

test('the match stays under the pieces, never piles up, and drops under a voice', async () => {
  const P = await page(), L = P.S.LEVEL; for (const k of ['light', 'heavy', 'body', 'block', 'swish', 'step', 'bell']) assert.ok(L[k] * 1.15 < .9, k + ' is quieter than a capture on the board');
  for (let i = 0; i < 60; i++){ P.ev({ type: 'step', by: 'near', x: 0 }); P.ev({ type: 'swing', by: 'near', power: 1, x: 0 }); P.ev(hit('near', .5)); } assert.ok(P.played.filter(p => /^step|^swish/.test(p.name)).length < 20, 'a storm of moves is thinned out');
  const crowd = P.made.filter(g => g.to === P.made[0]); assert.equal(crowd.length, 2); // the ring's level and the crowd's, both into the site's effects level
  P.fire('squareless-say', { who: 'magnum', ms: 900 }); assert.ok(crowd[1].gain.goal <= .3 && crowd[0].gain.goal < 1); P.fire('squareless-say', { end: true, last: false }); assert.ok(crowd[1].gain.goal <= .3, 'a newer line is still being said'); P.fire('squareless-say', { end: true, last: true }); assert.equal(crowd[1].gain.goal, 1);
});
