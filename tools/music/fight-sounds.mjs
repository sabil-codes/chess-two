#!/usr/bin/env node
// tools/music/fight-sounds.mjs: makes every sound of the boxing match (site/fight-sfx.js) from nothing: no samples, no
// recordings, nothing to credit. Gloves, steps, falls and the bell are noise and decaying tones; the crowd is about a
// hundred made-up voices (a buzzing source through vowel filters), clapping hands and a hall.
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
const rms = x => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };
const scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
const toPeak = (x, p) => scale(x, p / (peak(x) || 1));
const drive = (x, k) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / Math.tanh(k); return x; };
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
  mix(out, filter(filter(burst(len, .0006, H ? .016 : .011), 'hp', 1300), 'lp', B ? 2600 : 6500), B ? .3 : H ? 1.25 : 1.15);          // the snap of leather
  mix(out, filter(burst(len, .001, H ? .05 : .034), 'bp', (B ? 380 : 780) * tune, 1.1), H ? 2.2 : 1.9);                                  // the slap under it
  mix(out, filter(burst(len, .002, .02), 'bp', 1900 * tune, 2), B ? .2 : .8, .004 + rnd(0, .004));                                       // the glove folding, a hair later
  mix(out, thud(len, (B ? 170 : H ? 210 : 240) * tune, (H ? 58 : B ? 66 : 88) * tune, .018, H ? .085 : B ? .06 : .04), H ? 1.25 : B ? 1.1 : .7); // weight
  return fades(filter(room(drive(toPeak(out, 1), H ? 2.4 : 1.6), .32, .3, 3000, .16), 'hp', 38), 0, .1);
}
function guard(i) { // glove on glove: soft, no snap
  dice(700 + i * 53); const out = blank(.2), t = 1 + (i - 1) * .12;
  mix(out, filter(burst(.2, .002, .028), 'bp', 470 * t, .9), 2.2); mix(out, filter(burst(.2, .001, .012), 'bp', 1500 * t, 1), .7); mix(out, thud(.2, 180 * t, 92 * t, .015, .034), .8);
  return fades(filter(room(drive(toPeak(out, 1), 1.3), .28, .25, 2200, .12), 'hp', 45), 0, .08);
}
function swish(i) { // a fist through air
  dice(900 + i * 71); const len = .2 + i * .02, x = blank(len), n = x.length, top = 1150 + i * 220; let l = 0, b = 0;
  for (let j = 0; j < n; j++) { const u = j / n, f = 380 + top * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2, k = 2 * Math.sin(Math.PI * f / SR), inp = rnd(-1, 1); l += k * b; const h = inp - l - b * .9; b += k * h; x[j] = b * Math.sin(Math.PI * u) ** 2; }
  return fades(filter(filter(x, 'lp', 2400), 'hp', 220), .004, .02);
}
function step(i) { // a boxing shoe on canvas
  dice(1300 + i * 91); const out = blank(.16), t = 1 + (i - 1.5) * .1;
  mix(out, thud(.16, 130 * t, 72 * t, .02, .026, .003), 1); mix(out, filter(burst(.16, .004, .02), 'bp', 620 * t, .8), .9); mix(out, filter(burst(.09, .02, .02), 'bp', 2600 * t, .9), .35, .02);
  return fades(filter(room(toPeak(out, 1), .2, .2, 1800, .06), 'lp', 2200), 0, .05);
}
function squeak(i) { // the sole turning
  dice(1700 + i * 17); const len = .1 + i * .03, x = blank(len); let ph = 0;
  for (let j = 0; j < x.length; j++) { const u = j / x.length, f = (1500 + i * 320) * (1 + .22 * u) + rnd(-140, 140); ph += TAU * f / SR; x[j] = (Math.sin(ph) + .5 * Math.sin(2 * ph) + .3 * Math.sin(3 * ph)) * Math.sin(Math.PI * u) ** .8 * (.7 + .3 * Math.sin(TAU * 95 * j / SR)); }
  return fades(room(filter(x, 'bp', 2200, .8), .25, .4, 4000, .12), .003, .06);
}
function fall(i) { // a body on the ring floor: boards, canvas, then an arm
  dice(2100 + i * 131); const out = blank(.85), t = 1 - i * .1;
  const drop = (at, g) => { mix(out, thud(.6, 120 * t, 47 * t, .03, .15), 1.3 * g, at); for (const [f, d, a] of [[94, .12, .5], [143, .09, .4], [211, .06, .3], [318, .04, .2]]) mix(out, thud(.4, f * t, f * t, .01, d), a * g, at); mix(out, filter(burst(.3, .002, .045), 'lp', 900), 1.1 * g, at); mix(out, filter(burst(.3, .001, .02), 'bp', 1700, .8), .5 * g, at); };
  drop(0, 1); drop(.13 + i * .03, .42); drop(.27 + i * .05, .16);
  return fades(filter(room(drive(toPeak(out, 1), 1.8), .6, .35, 1500, .3), 'hp', 34), 0, .25);
}
function bell() { // the round begins
  dice(3000); const out = blank(1.9), f = 790;
  for (const [r, a, d] of [[1, .8, .62], [1.003, .5, .55], [2.02, .55, .4], [2.74, .75, .32], [3.76, .4, .2], [5.42, .35, .12], [7.1, .2, .06], [.5, .25, .7]]) { const p = rnd(0, TAU); for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] += Math.sin(TAU * f * r * t + p) * a * Math.exp(-t / d) * Math.min(1, t / .001); } }
  mix(out, filter(burst(.05, .0005, .004), 'bp', 4200, .8), 1.5);
  return fades(room(out, .9, .3, 5000, .3), 0, .5);
}

// ---------- the crowd ----------
const VOWELS = { ah: [[780, 1], [1220, .6], [2600, .28]], oh: [[480, 1], [860, .62], [2500, .13]], oo: [[330, 1], [760, .4], [2300, .08]], eh: [[560, 1], [1750, .5], [2550, .3]], ey: [[430, 1], [2050, .5], [2700, .32]], uh: [[620, 1], [1180, .5], [2450, .18]] };
// one voice saying one thing. pitch(u) and loud(u) run over the length (u 0 to 1); say is a vowel, or two to glide between
function voice(len, f0, pitch, loud, say, size, breath) {
  const x = blank(len), n = x.length, A = VOWELS[say[0]], B = VOWELS[say[say.length - 1]]; let ph = rnd(), wob = 0, last = 0; const vr = rnd(4.5, 6.5), vp = rnd(0, TAU), st = [0, 1, 2].map(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const u = i / n; if (i % 64 === 0) wob = wob * .97 + rnd(-.006, .006);
    const f = f0 * pitch(u) * (1 + wob + .012 * Math.sin(TAU * vr * i / SR + vp)), dp = f / SR; ph += dp; if (ph >= 1) ph -= 1;
    let s = 2 * ph - 1; if (ph < dp) { const t = ph / dp; s -= t + t - t * t - 1; } else if (ph > 1 - dp) { const t = (ph - 1) / dp; s -= t * t + t + t + 1; } // a saw without the harsh edge
    last += (s - last) * .32; const src = (last + rnd(-1, 1) * breath) * loud(u); let o = 0;
    for (let k = 0; k < 3; k++) { const F = (A[k][0] + (B[k][0] - A[k][0]) * u) * size, g = 2 * Math.sin(Math.PI * F / SR), q = k ? .09 : .13, S = st[k]; S[0] += g * S[1]; S[1] += g * (src - S[0] - q * S[1]); o += S[1] * q * (A[k][1] + (B[k][1] - A[k][1]) * u); }
    x[i] = o;
  }
  return x;
}
const person = () => { const w = rnd() < .42; return { f: w ? rnd(200, 290) : rnd(105, 175), size: w ? rnd(1.08, 1.22) : rnd(.92, 1.06) }; };
const swell = (a, b) => u => Math.min(1, u / a) * Math.min(1, (1 - u) / b); // up over the first part a, down over the last part b
function claps(len, hands, from, to) { const out = blank(len + .1); for (let h = 0; h < hands; h++) { const f = rnd(850, 2400), q = rnd(.8, 1.8), rate = rnd(3.4, 5.2), g = rnd(.3, 1), a = from + rnd(0, .5), b = to - rnd(0, .9), one = [0, 1, 2].map(() => filter(burst(.06, .0008, rnd(.006, .013)), 'bp', f * rnd(.94, 1.06), q)); for (let t = a; t < b; t += rnd(.85, 1.15) / rate) mix(out, one[Math.floor(rnd(0, 2.999))], g * rnd(.6, 1) * Math.min(1, (b - t) / .8), t); } return out; }
function whistle(len) { const x = blank(len), f = rnd(2100, 2900); let ph = 0; for (let i = 0; i < x.length; i++) { const u = i / x.length; ph += TAU * f * (1 + .28 * Math.sin(Math.PI * Math.min(1, u * 1.3)) - .1 * u) / SR; x[i] = (Math.sin(ph) + rnd(-.12, .12)) * Math.sin(Math.PI * u) ** .6; } return x; }
const hall = (x, tail) => filter(filter(room(x, 1.35, .75, 2600, tail), 'hp', 130), 'lp', 5200);
function murmur() { // the room between blows: many people talking, nobody to be understood. Made to loop.
  dice(5000); const len = 8, over = 1.5, out = blank(len + over);
  for (let p = 0; p < 74; p++) { const P = person(), far = rnd(.25, 1); let t = rnd(0, 1.2); while (t < len + over) { const words = Math.floor(rnd(3, 9)); for (let w = 0; w < words && t < len + over; w++) { const d = rnd(.11, .27), a = rnd(.92, 1.16), b = rnd(.86, 1.05), k = Object.keys(VOWELS); mix(out, voice(d, P.f * .92, u => a + (b - a) * u, swell(.25, .4), [k[Math.floor(rnd(0, 5.999))], k[Math.floor(rnd(0, 5.999))]], P.size, .14), far * rnd(.5, 1), t); t += d * rnd(.95, 1.25); } t += rnd(.3, 2.2); } }
  const wet = filter(hall(out, .01), 'lp', 2600), L = N(len), O = N(over), r = new Float32Array(L);
  for (let i = 0; i < L; i++) r[i] = wet[i + O]; // skip the start, where the hall is still filling
  for (let i = 0; i < O; i++) { const k = i / O * Math.PI / 2; r[L - O + i] = r[L - O + i] * Math.cos(k) + wet[i] * Math.sin(k); } // the end turns into what comes before the start
  return r;
}
function shout(s, { len, people, says, rise, spread, hold, clap = 0, whistles = 0, breath = .2, up = 1.5, tail = .7 }) {
  dice(s); const out = blank(len);
  for (let p = 0; p < people; p++) { const P = person(), at = rnd(0, 1) ** 1.6 * spread, d = Math.min(len - at - .02, hold * rnd(.55, 1.15)), top = up * rnd(.85, 1.2), pk = rise * rnd(.7, 1.3), end = rnd(.72, .95); mix(out, voice(d, P.f, u => u < pk ? 1 + (top - 1) * (u / pk) : top + (top * end - top) * ((u - pk) / (1 - pk)), u => Math.min(1, u / .07) * (1 - u) ** .75, says[Math.floor(rnd(0, says.length - .001))], P.size, breath), rnd(.3, 1) ** 1.4, at); }
  if (clap) mix(out, claps(len, clap, .15, len), 1.6 * rms(out) / .02 * .02);
  for (let w = 0; w < whistles; w++) mix(out, whistle(rnd(.35, .7)), rms(out) * rnd(.35, .6), rnd(.2, len * .5));
  return fades(hall(out, tail), .005, tail * .9);
}
function applause() { dice(8100); const x = claps(3.2, 85, 0, 3.2); return fades(hall(x, .5), .15, .9); }

// ---------- what is in the file: [name, how, level, loop]. Gloves and feet by peak, the crowd by loudness ----------
const P = .8, V = -21; // dBFS
export const LIST = [
  ...[0, 1, 2].map(i => ['light' + i, () => smack('light', i), P]), ...[0, 1, 2].map(i => ['heavy' + i, () => smack('heavy', i), P]), ...[0, 1].map(i => ['body' + i, () => smack('body', i), P]),
  ...[0, 1, 2].map(i => ['block' + i, () => guard(i), P]), ...[0, 1, 2].map(i => ['swish' + i, () => swish(i), P]), ...[0, 1, 2, 3].map(i => ['step' + i, () => step(i), P]), ...[0, 1].map(i => ['squeak' + i, () => squeak(i), P]),
  ...[0, 1].map(i => ['fall' + i, () => fall(i), P]), ['bell', bell, P],
  ['murmur', murmur, V, true],
  ['cheer0', () => shout(6100, { len: 1.5, people: 85, says: [['eh', 'ey'], ['ah'], ['ey'], ['oh', 'ah']], rise: .25, spread: .28, hold: 1, clap: 14 }), V],
  ['cheer1', () => shout(6200, { len: 1.7, people: 90, says: [['oh'], ['ah'], ['uh', 'ey'], ['eh', 'ah']], rise: .3, spread: .32, hold: 1.1, clap: 18, whistles: 1 }), V],
  ['ooh0', () => shout(6300, { len: 1.3, people: 95, says: [['oo', 'oh'], ['oh'], ['oh', 'oo']], rise: .22, spread: .16, hold: 1, up: 1.22, breath: .12 }), V],
  ['ooh1', () => shout(6400, { len: 1.45, people: 95, says: [['oh'], ['oh', 'oo'], ['uh', 'oh']], rise: .12, spread: .2, hold: 1.1, up: 1.12, breath: .16 }), V],
  ['roar', () => shout(6500, { len: 3.6, people: 170, says: [['ah'], ['eh', 'ah'], ['ey'], ['oh', 'ah'], ['ah', 'eh']], rise: .2, spread: 1.1, hold: 2.6, up: 1.75, clap: 40, whistles: 4, tail: .9 }), V],
  ['aww', () => shout(6600, { len: 2, people: 110, says: [['ah', 'oh'], ['oh'], ['uh', 'oh']], rise: .08, spread: .22, hold: 1.7, up: 1.1, breath: .14 }), V],
  ['applause', applause, V]
];

export function render(names) {
  const out = {};
  for (const [name, make, level, loop] of LIST) { if (names && !names.includes(name)) continue; const x = make(); if (level > 0) toPeak(x, level); else { scale(x, 10 ** (level / 20) / rms(x)); for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > .6) x[i] = Math.sign(x[i]) * (.6 + .3 * Math.tanh((Math.abs(x[i]) - .6) / .3)); } out[name] = { x, loop: !!loop }; }
  return out;
}
const r4 = v => Math.round(v * 1e4) / 1e4;
// one after another with silence between, since decoders may shift an .mp3 a little; a loop carries some of itself on both ends
export function sheet(sounds) {
  const GAP = .12, WRAP = .15, parts = [], table = {}; let at = GAP;
  for (const [n, { x, loop }] of Object.entries(sounds)) { const w = loop ? N(WRAP) : 0; if (w) parts.push([x.subarray(x.length - w), at], [x, at + WRAP], [x.subarray(0, w), at + WRAP + x.length / SR]); else parts.push([x, at]); table[n] = [r4(at + (loop ? WRAP : 0)), r4(x.length / SR)]; at += x.length / SR + 2 * w / SR + GAP; }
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
