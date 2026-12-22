#!/usr/bin/env node
// tools/music/fight-sounds.mjs: makes every sound of the boxing match (site/fight-sfx.js) from nothing: no samples, no
// recordings, nothing to credit. Soft and low on purpose: padded gloves, breath, feet and the floor, from filtered noise and
// decaying tones, with nothing sharp in them. There is no crowd, no bell and no squeaking shoe.
//   node tools/music/fight-sounds.mjs            writes site/sounds/fight.mp3 and the slice table in site/fight-sfx.js
//   node tools/music/fight-sounds.mjs --wav dir  also writes each sound as a .wav, to listen to one at a time
// Needs ffmpeg for the .mp3. Same dice every time, so the same sounds every time.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SR = 44100;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), TAU = Math.PI * 2;
let seed = 1; const dice = s => { seed = s; }, rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const N = s => Math.round(s * SR), blank = s => new Float32Array(N(s)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- small tools ----------
// a two-pole filter (RBJ): 'lp', 'hp' or 'bp'
function filter(x, type, f, q = .707) {
  const w = TAU * clamp(f, 10, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; let b0, b1, b2;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else { b0 = al; b1 = 0; b2 = -al; }
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const mix = (out, x, g = 1, at = 0) => { const o = N(at); for (let i = 0; i < x.length && i + o < out.length; i++) out[i + o] += x[i] * g; return out; };
const peak = x => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
const scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
const toPeak = (x, p) => scale(x, p / (peak(x) || 1));
function fades(x, a, b) { const n = N(a), m = N(b); for (let i = 0; i < n; i++) x[i] *= i / n; for (let i = 0; i < m; i++) x[x.length - 1 - i] *= i / m; return x; }
// noise that jumps up in `att` seconds and dies away with time constant `dec`
function burst(len, att, dec) { const x = blank(len); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = rnd(-1, 1) * Math.min(1, t / att) * Math.exp(-Math.max(0, t - att) / dec); } return x; }
// a drum-like thud: a sine that drops from f0 to f1
function thud(len, f0, f1, drop, dec, att = .0012) { const x = blank(len); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / drop)) / SR; x[i] = Math.sin(ph) * Math.min(1, t / att) * Math.exp(-t / dec); } return x; }
// a room: eight delay lines feeding each other, darker as it dies
function room(x, secs, wet, bright, tail = secs) {
  const L = [1031, 1327, 1523, 1871, 2053, 2311, 2539, 2803].map(n => Math.round(n * (secs > .7 ? 1.25 : .55))), B = L.map(n => new Float32Array(n)), P = L.map(() => 0), S = L.map(() => 0);
  const g = L.map(n => Math.pow(10, -3 * n / SR / secs)), out = new Float32Array(x.length + N(tail)), k = 1 - Math.exp(-TAU * bright / SR), v = new Float32Array(8);
  for (let i = 0; i < out.length; i++) {
    let sum = 0; for (let j = 0; j < 8; j++) { S[j] += (B[j][P[j]] - S[j]) * k; v[j] = S[j] * g[j]; sum += v[j]; }
    const inp = i < x.length ? x[i] : 0; let o = 0;
    for (let j = 0; j < 8; j++) { B[j][P[j]] = v[j] - sum / 4 + inp * (j & 1 ? -1 : 1); if (++P[j] >= L[j]) P[j] = 0; o += v[j] * (j & 2 ? -1 : 1); }
    out[i] = inp + o * wet * .5;
  }
  return out;
}

// ---------- gloves, feet, floor, bell ----------
function smack(kind, i) { // leather on a face ('light', 'heavy') or on the ribs ('body')
  dice(100 + i * 37 + kind.length * 1000);
  const H = kind === 'heavy', B = kind === 'body', len = H ? .34 : .24, out = blank(len), tune = 1 + (i - 1) * .09;
  mix(out, filter(filter(burst(len, .0006, H ? .016 : .011), 'hp', 300), 'lp', B ? 700 : 1000), B ? .2 : .45);                        // a little leather
  mix(out, filter(burst(len, .001, H ? .05 : .034), 'bp', (B ? 260 : 340) * tune, .9), H ? 1.6 : 1.4);                                  // the slap under it
  mix(out, thud(len, (B ? 170 : H ? 210 : 240) * tune, (H ? 58 : B ? 66 : 88) * tune, .018, H ? .085 : B ? .06 : .04), H ? 1.25 : B ? 1.1 : .7); // weight
  return fades(filter(filter(room(toPeak(out, 1), .32, .25, 900, .16), 'lp', 1100), 'hp', 38), .003, .12);
}
function guard(i) { // glove on glove: soft, no snap
  dice(700 + i * 53); const out = blank(.2), t = 1 + (i - 1) * .12;
  mix(out, filter(burst(.2, .002, .028), 'bp', 300 * t, .9), 2); mix(out, thud(.2, 180 * t, 92 * t, .015, .034), .8);
  return fades(filter(filter(room(toPeak(out, 1), .28, .2, 800, .12), 'lp', 900), 'hp', 45), .003, .08);
}
function swish(i) { // a fist through air
  dice(900 + i * 71); const len = .2 + i * .02, x = blank(len), n = x.length, top = 240 + i * 60; let l = 0, b = 0;
  for (let j = 0; j < n; j++) { const u = j / n, f = 200 + top * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2, k = 2 * Math.sin(Math.PI * f / SR), inp = rnd(-1, 1); l += k * b; const h = inp - l - b * .9; b += k * h; x[j] = b * Math.sin(Math.PI * u) ** 2; }
  return fades(filter(filter(x, 'lp', 600), 'hp', 90), .02, .04);
}
function step(i) { // a boxing shoe on canvas
  dice(1300 + i * 91); const out = blank(.16), t = 1 + (i - 1.5) * .1;
  mix(out, thud(.16, 130 * t, 72 * t, .02, .026, .003), 1); mix(out, filter(burst(.16, .004, .02), 'bp', 300 * t, .8), .7);
  return fades(filter(room(toPeak(out, 1), .2, .2, 700, .06), 'lp', 700), .003, .05);
}
function fall(i) { // a body on the ring floor: boards, canvas, then an arm
  dice(2100 + i * 131); const out = blank(.85), t = 1 - i * .1;
  const drop = (at, g) => { mix(out, thud(.6, 120 * t, 47 * t, .03, .15), 1.3 * g, at); for (const [f, d, a] of [[94, .12, .5], [143, .09, .4], [211, .06, .3], [318, .04, .2]]) mix(out, thud(.4, f * t, f * t, .01, d), a * g, at); mix(out, filter(burst(.3, .002, .045), 'lp', 500), 1.1 * g, at); };
  drop(0, 1); drop(.13 + i * .03, .42); drop(.27 + i * .05, .16);
  return fades(filter(room(toPeak(out, 1), .6, .3, 700, .3), 'hp', 34), .003, .25);
}

// ---------- what is in the file: [name, how, peak] ----------
const P = .8;
export const LIST = [
  ...[0, 1, 2].map(i => ['light' + i, () => smack('light', i), P]), ...[0, 1, 2].map(i => ['heavy' + i, () => smack('heavy', i), P]), ...[0, 1].map(i => ['body' + i, () => smack('body', i), P]),
  ...[0, 1, 2].map(i => ['block' + i, () => guard(i), P]), ...[0, 1, 2].map(i => ['swish' + i, () => swish(i), P]), ...[0, 1, 2, 3].map(i => ['step' + i, () => step(i), P]),
  ...[0, 1].map(i => ['fall' + i, () => fall(i), P])
];

export function render(names) {
  const out = {};
  for (const [name, make, level] of LIST) if (!names || names.includes(name)) out[name] = { x: toPeak(make(), level) };
  return out;
}
const r4 = v => Math.round(v * 1e4) / 1e4;
// one after another with silence between, since decoders may shift an .mp3 a little
export function sheet(sounds) {
  const GAP = .12, parts = [], table = {}; let at = GAP;
  for (const [n, { x }] of Object.entries(sounds)) { parts.push([x, at]); table[n] = [r4(at), r4(x.length / SR)]; at += x.length / SR + GAP; }
  const all = blank(at); for (const [x, t] of parts) mix(all, x, 1, t); return { all, table };
}
export function wav(file, x, ch = 1) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2 * ch, 28); b.writeUInt16LE(2 * ch, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(clamp(x[i], -1, 1) * 32767), 44 + i * 2); fs.writeFileSync(file, b); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sounds = render(), { all, table } = sheet(sounds), k = process.argv.indexOf('--wav');
  if (k > 0) { fs.mkdirSync(process.argv[k + 1], { recursive: true }); for (const [n, s] of Object.entries(sounds)) wav(path.join(process.argv[k + 1], n + '.wav'), s.x); }
  const mp3 = path.join(ROOT, 'site', 'sounds', 'fight.mp3'), tmp = mp3 + '.wav'; wav(tmp, all);
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '5', '-ac', '1', mp3]); } finally { fs.unlinkSync(tmp); }
  const js = path.join(ROOT, 'site', 'fight-sfx.js'), v = crypto.createHash('sha256').update(fs.readFileSync(mp3)).digest('hex').slice(0, 8);
  if (fs.existsSync(js)) { const s = fs.readFileSync(js, 'utf8'), line = '  var SHEET = ' + JSON.stringify({ file: 'fight.mp3?v=' + v, at: table }) + '; // GENERATED'; fs.writeFileSync(js, s.replace(/^  var SHEET = .*\/\/ GENERATED$/m, () => line)); }
  console.log(Object.keys(table).length + ' sounds, ' + (all.length / SR).toFixed(1) + ' s, ' + Math.round(fs.statSync(mp3).size / 1024) + ' KB');
}
