// The zoo's music, sounds and beeps mixed into numbers without a browser, the way zoo/music.js plays them, to measure and to make samples.
//   node tools/zoo/hear.mjs            a table: every tune's loudness, peak, how much lies above 1 and 2 kHz, and how soon its melody comes back
//   node tools/zoo/hear.mjs sfx        the same for the effects        node tools/zoo/hear.mjs even    how loud each instrument is at the same number
//   node tools/zoo/hear.mjs level      measures every tune and writes how much each is turned up or down into zoo/music.js
//   node tools/zoo/hear.mjs wav out.wav monk-room 0 30                 seconds 0 to 30 of a tune
// test/zoo-music.test.js and test/zoo-sound.test.js use the functions.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'zoo'), require = createRequire(import.meta.url);
export const TUNES = ['music.js', 'music-places.js', 'music-minis.js', 'music-holidays.js', 'music-algeria.js', 'music-chapters.js', 'places-music.js', 'monkey-music.js', 'inventor-music.js', 'words-music.js', 'trains-music.js', 'wild-music.js'], RATE = 22050;

export function load(){
  const root = { ZooTones: require(join(DIR, 'tones.js')), ZooSounds: require(join(DIR, 'sounds.js')) };
  for (const f of TUNES) new Function('self', 'localStorage', readFileSync(join(DIR, f), 'utf8'))(root, { getItem: () => null, setItem(){} });
  return root;
}
// one-pole and two-pole filters as the browser has them
export function biquad(d, type, hz, q = 0.707, rate = RATE, gain = 0){
  const w = 2 * Math.PI * hz / rate, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = Math.pow(10, gain / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'low'){ b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else if (type === 'high'){ b0 = (1 + c) / 2; b1 = -1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else { const s = 2 * Math.sqrt(A) * a; b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s); a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s; } // high shelf
  const o = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  for (let i = 0; i < d.length; i++){ const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o;
}
const cache = new Map();
export function tune(root, name, { from = 0, to = Infinity, rounds = 1, only = null, first = 0 } = {}){
  const M = root.ZooMusic, T = root.ZooTones, piece = M.PIECES[name], p = M.plan(name), whole = p.length + p.gap, end = Math.min(to, whole * rounds), n = Math.ceil((end - from) * RATE), dry = new Float32Array(n), wet = new Float32Array(n);
  for (let k = 0; k < rounds; k++) for (const bar of M.plan(name, k + first).bars) for (const e of bar.ev){
    const t = e.t + k * whole - from; if (t < -4 || t > end - from || only && e.lane !== only) continue; const key = e.kind + e.f.toFixed(1) + '|' + e.dur.toFixed(2); let d = cache.get(key); if (!d) cache.set(key, d = T.make(e.kind, e.f, e.dur));
    const at = Math.round(t * RATE), v = e.vol * (M.EVEN[e.kind] || 1), send = v * M.PLACE[e.lane][1]; for (let i = Math.max(0, -at); i < d.length && at + i < n; i++){ dry[at + i] += d[i] * v; wet[at + i] += d[i] * send; }
  }
  const [late, loud] = piece.echo || [0.75, 0.16], w = Math.round(Math.min(1.9, late * 60 / piece.bpm) * RATE), k = 1 - Math.exp(-2 * Math.PI * 1100 / RATE), line = new Float32Array(n); let lp = 0;
  for (let i = 0; i < n; i++){ const x = i >= w ? line[i - w] : 0; lp += k * (x - lp); line[i] = wet[i] + lp * 0.34; dry[i] = (dry[i] + lp * loud) * 0.5 * 0.55; }
  return biquad(dry, 'low', 2200);
}
export const effect = (root, name, take = 0) => biquad(root.ZooSounds.make(name, take).map(x => x * 0.6 * 0.55), 'low', 2200);
const db = x => 10 * Math.log10(x + 1e-12), power = d => { let s = 0; for (const x of d) s += x * x; return s / (d.length || 1); };
// loudness as a broadcaster measures it (K-weighting, gated), the peak, and the shares above 1 and 2 kHz, all in dB
export function measure(d, short = false){
  const k = biquad(biquad(d, 'shelf', 1500, 0.707, RATE, 4), 'high', 38, 0.5), w = Math.floor((short ? 0.1 : 0.4) * RATE), hop = Math.floor(w / 4), l = [];
  for (let i = 0; i + (short ? hop : w) <= k.length; i += hop) l.push(power(k.subarray(i, Math.min(k.length, i + w)))); const on = l.filter(x => db(x) - 0.69 > -70), mean = on.reduce((a, b) => a + b, 0) / (on.length || 1), gate = on.filter(x => db(x) > db(mean) - 10);
  let peak = 0; for (const x of d) peak = Math.max(peak, Math.abs(x)); const all = power(d), over = hz => db(power(biquad(biquad(d, 'high', hz, 0.54), 'high', hz, 1.31))) - db(all);
  return { lufs: short ? db(Math.max(...l, 0)) - 0.69 : db(gate.reduce((a, b) => a + b, 0) / (gate.length || 1)) - 0.69, peak: 20 * Math.log10(peak + 1e-9), over1k: over(1000), over2k: over(2000), secs: d.length / RATE };
}
export function wav(channels, rate = RATE){
  const n = channels[0].length, c = channels.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let q = 0; q < c; q++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(channels[q][i] * 32767))), 44 + (i * c + q) * 2); return b;
}
// seconds until the melody first plays the same four bars again, counting the voices too (round after round)
export function comesBack(root, name){
  const M = root.ZooMusic, seen = new Map(), p0 = M.plan(name), whole = p0.length + p0.gap; let soon = Infinity;
  for (let k = 0; k < Math.max(2, M.rounds(name) + 1); k++){ const p = M.plan(name, k); for (let b = 0; b + 4 <= p.bars.length; b++){ const at = p.bars[b].t, four = p.bars.slice(b, b + 4), key = four.flatMap(q => q.ev.filter(e => e.lane === 'mel' || e.lane === 'duet').map(e => e.kind + e.f.toFixed(0) + '@' + (e.t - at).toFixed(1))).join(); if (key.length < 40) continue; const t = at + k * whole; if (seen.has(key)) soon = Math.min(soon, t - seen.get(key)); seen.set(key, t); } }
  return soon;
}
if (process.argv[1] === fileURLToPath(import.meta.url)){
  const [cmd, out, name, a, b] = process.argv.slice(2), root = load(), M = root.ZooMusic, f = x => x.toFixed(1).padStart(7);
  if (cmd === 'wav') writeFileSync(out, wav([tune(root, name, { from: +a || 0, to: +b || 30, rounds: 4 })]));
  else if (cmd === 'even') for (const k in root.ZooTones.KINDS){ const T = root.ZooTones, hz = /kick/.test(k) ? 74 : /tom/.test(k) ? 128 : /snap/.test(k) ? 345 : /tick/.test(k) ? 700 : /clack/.test(k) ? 590 : /bass|round/.test(k) ? 98 : /pad|choir/.test(k) ? 262 : 440, d = new Float32Array(RATE); d.set(T.make(k, hz, 0.5).subarray(0, RATE)); console.log(k.padEnd(8), measure(d, true).lufs.toFixed(1)); }
  else if (cmd === 'sfx') for (const n of root.ZooSounds.NAMES){ const m = measure(effect(root, n), true); console.log(n.padEnd(10), 'loud', f(m.lufs), 'peak', f(m.peak), '>1k', f(m.over1k), '>2k', f(m.over2k), m.secs.toFixed(2) + ' s'); }
  else if (cmd === 'level'){ // writes the table in zoo/music.js: -30 LUFS, the quiet ones a little less
    const QUIET = { night: 1.5, 'mini-lullaby': 1, 'monk-lamp': 1.5, puzzle: 2.5, farewell: 1, 'her-lab': 3, 'her-far': 2, 'her-alone': 1 }, file = join(DIR, 'music.js'), all = Object.keys(M.PIECES).map(n => [n, (M.LEVEL[n] || 1) * Math.pow(10, (-30 - (QUIET[n] || 0) - measure(tune(root, n)).lufs) / 20)]);
    writeFileSync(file, readFileSync(file, 'utf8').replace(/const LEVEL = M\.LEVEL = \{.*\};/, `const LEVEL = M.LEVEL = { ${all.map(([n, v]) => (/^\w+$/.test(n) ? n : `'${n}'`) + ': ' + v.toFixed(2)).join(', ')} };`));
  }
  else for (const n of Object.keys(M.PIECES)){ const p = M.plan(n), m = measure(tune(root, n, {})); console.log(n.padEnd(18), 'loud', f(m.lufs), 'peak', f(m.peak), '>1k', f(m.over1k), '>2k', f(m.over2k), (p.length + p.gap).toFixed(0).padStart(4) + ' s', 'rounds', M.rounds(n), 'back after', comesBack(root, n).toFixed(0)); }
}
