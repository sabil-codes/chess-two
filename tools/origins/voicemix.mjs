// tools/origins/voicemix.mjs: turns recorded lines into the voices of the origins film, with plain Node.
// Finds where each line begins and ends, gives it a place in the film (the pictures and the music do not move, so a line may only shift a little), and puts it
// in its room: the storyteller close by, the king and Anant in the hall, the diggers in the pit, the brothers in the open air.
// node voicemix.mjs <film.js> <clips.json: { id: 16-bit wav }> <out dir>   ->  <out>/voices.wav, <out>/film.js, <out>/timing.json
// Leaves with code 2 and one plain sentence, ending in [the line], when a line cannot fit.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [film, clips, out] = process.argv.slice(2), require = createRequire(import.meta.url), F = require(path.resolve(film)), files = JSON.parse(fs.readFileSync(clips, 'utf8')), HOME = JSON.parse(fs.readFileSync(new URL('lines.json', import.meta.url), 'utf8')), SR = 44100;
const sorry = m => { console.error(m); process.exit(2); }, r2 = v => Math.round(v * 100) / 100;
function rng(s){ return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function wav(f){
  const b = fs.readFileSync(f); let p = 12, fmt, data; while (p + 8 <= b.length){ const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }; if (id === 'data') data = b.subarray(p + 8, Math.min(b.length, p + 8 + n)); p += 8 + n + (n & 1); }
  if (!fmt || !data || fmt.bits !== 16) sorry(path.basename(f) + ' is not a 16-bit wav.'); const n = Math.floor(data.length / 2 / fmt.ch), x = new Float64Array(n); for (let i = 0; i < n; i++){ let s = 0; for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2); x[i] = s / fmt.ch / 32768; }
  if (fmt.sr === SR) return x; const m = Math.floor(n * SR / fmt.sr), y = new Float64Array(m); for (let i = 0; i < m; i++){ const q = i * fmt.sr / SR, j = Math.floor(q), a = x[Math.max(0, j - 1)], b1 = x[j], c = x[Math.min(n - 1, j + 1)], d = x[Math.min(n - 1, j + 2)], k = q - j; y[i] = b1 + .5 * k * (c - a + k * (2 * a - 5 * b1 + 4 * c - d + k * (3 * (b1 - c) + d - a))); } return y;
}
function save(f, L, R){ const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++){ b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } fs.writeFileSync(f, b); }
function pole(x, f, hi){ const w = 2 * Math.PI * Math.min(f, SR * .49) / SR, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al, b0 = (hi ? (1 + c) : (1 - c)) / 2 / a0, b1 = (hi ? -(1 + c) : 1 - c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++){ const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
const lp = (x, f) => pole(x, f, false), hp = (x, f) => pole(x, f, true);
// a room: the walls first, then what is left of the sound. A few hundred quiet echoes are enough, and quick to add up
function room(sec, first, n, cut, seed){ const r = rng(seed), E = []; for (let i = 0; i < n; i++){ const t = first + sec * Math.pow((i + r()) / n, 1.35); E.push([Math.round(t * SR), Math.exp(-5.2 * t / sec) * (r() < .5 ? -1 : 1) / Math.sqrt(n) * 1.9, r()]); } return { E, cut, len: Math.ceil((sec + first) * SR) }; }
const near = room(.45, .012, 90, 2600, 3), hall = room(2.3, .034, 420, 1900, 5), pit = room(1.1, .018, 220, 2000, 7), open = room(.8, .05, 60, 1700, 9);
const PLACE = { n: [near, .16], k: [hall, .62], a: [hall, .55], v: [open, .22], p: [near, .30], q: [near, .30], d: [pit, .42], e: [pit, .42] }, SIDE = { p: -.22, q: .22, a: .08, d: -.18, e: .16, v: -.14 };
// ---- each line: only the words, at one loudness
const L = F.LINES.map(l => ({ ...l })); for (const l of L){
  if (!files[l.id]) sorry('There is no recording of "' + l.text.replace('|', ' ') + '" [' + l.id + ']'); let x = wav(files[l.id]), top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (top < .01) sorry('The recording of "' + l.text.replace('|', ' ') + '" is silent [' + l.id + ']'); x = x.map(v => v / top * .9);
  const B = 441, e = []; for (let i = 0; i + B <= x.length; i += B){ let s = 0; for (let j = 0; j < B; j++) s += x[i + j] * x[i + j]; e.push(Math.sqrt(s / B)); } const m = Math.max(...e), on = e.map((v, i) => v > .035 * m ? i : -1).filter(i => i >= 0), real = on.filter(i => e[i - 1] > .035 * m && e[i + 1] > .035 * m), a = Math.max(0, (real.length ? real[0] - 1 : on[0]) * B - Math.floor(.035 * SR)), z = Math.min(x.length, ((real.length ? real[real.length - 1] + 1 : on[on.length - 1]) + 1) * B + Math.floor(.12 * SR));
  x = x.slice(a, z); const ff = Math.min(400, x.length >> 2), fo = Math.min(3000, x.length >> 2); for (let i = 0; i < ff; i++) x[i] *= i / ff; for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= i / fo; l.x = x; l.d = r2(x.length / SR);
}
// ---- when: every line keeps its second if it can; a long one pushes its neighbours, but never further than the picture allows
const GO = 1.0, STAY = 1.1, GAP = .22, end = l => l.t + l.d; L.forEach((l, i) => { l.t = Math.max(HOME[l.id].t, i ? end(L[i - 1]) + GAP : 0); }); let max = F.DUR - 7.2; for (let i = L.length - 1; i >= 0; i--){ L[i].t = r2(Math.min(L[i].t, max - L[i].d)); max = L[i].t - GAP; }
for (const l of L){ const off = l.t - HOME[l.id].t; if (off < -GO || off > STAY){ const i = L.indexOf(l), w = L.slice(Math.max(0, i - 2), i + 3).sort((a, b) => (b.d - HOME[b.id].d) - (a.d - HOME[a.id].d))[0]; sorry('"' + w.text.replace('|', ' ') + '" is ' + w.d.toFixed(1) + ' s long, too long for its place in the film [' + w.id + ']'); } }
// ---- the voices in their rooms
const N = Math.round(F.DUR * SR), mix = [new Float64Array(N), new Float64Array(N)];
for (const l of L){
  let x = l.x, s = 0, n = 0; for (const v of x) if (Math.abs(v) > .02){ s += v * v; n++; } const g = .135 / Math.sqrt(s / n); x = x.map(v => Math.tanh(v * g * 2.4) / 2.4); x = hp(x, 78); const hiss = lp(hp(x, 2300), 5000); x = lp(x, 9000).map((v, i) => v - .16 * hiss[i]);
  const [r, w] = PLACE[l.who], a = Math.round(l.t * SR), p = SIDE[l.who] || 0, soft = lp(hp(x, 180), r.cut), gain = [1 - Math.max(0, p), 1 + Math.min(0, p)];
  for (const c of [0, 1]){ const o = mix[c]; for (let i = 0; i < x.length && a + i < N; i++) o[a + i] += x[i] * gain[c]; for (const [d, v, q] of r.E){ const k = v * w * (c ? .55 + .9 * q : 1.45 - .9 * q), b = a + d + (c ? 37 : 0); for (let i = 0; i < soft.length && b + i < N; i++) o[b + i] += soft[i] * k; } }
}
fs.mkdirSync(out, { recursive: true }); save(path.join(out, 'voices.wav'), mix[0], mix[1]);
let src = fs.readFileSync(film, 'utf8'); for (const l of L){ const re = new RegExp("(\\{ id: '" + l.id + "', who: '\\w', t: )[\\d.]+(, d: )[\\d.]+"); if (!re.test(src)) sorry('film.js has changed and I could not find the line in it [' + l.id + ']'); src = src.replace(re, (_, a, b) => a + l.t + b + l.d); }
fs.writeFileSync(path.join(out, 'film.js'), src); fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify({ lines: L.map(l => ({ id: l.id, t: l.t, d: l.d, moved: r2(l.t - HOME[l.id].t) })) }, null, 1));
