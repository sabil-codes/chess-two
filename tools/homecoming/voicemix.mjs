// tools/homecoming/voicemix.mjs: turns recorded lines into the voices of the homecoming scene, with plain Node.
// Finds where each line begins and ends, gives it a place in the film (a longer line eats the silence after it, a shorter one leaves
// more), puts it in the open air or, while he drifts off, further and further away, and works out the lips and when he turns his head.
// node voicemix.mjs <film.js> <clips.json: { id: 16-bit mono or stereo wav }> <out dir>   ->  <out>/voices.wav, <out>/film.js, <out>/timing.json
// Leaves with code 2 and one plain sentence when a line cannot fit.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [film, clips, out] = process.argv.slice(2), require = createRequire(import.meta.url), F = require(path.resolve(film)), files = JSON.parse(fs.readFileSync(clips, 'utf8')), SR = 44100;
const sorry = m => { console.error(m); process.exit(2); };
function rng(s){ return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ---- sound in, sound out
function wav(f){
  const b = fs.readFileSync(f); let p = 12, fmt, data; while (p + 8 <= b.length){ const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }; if (id === 'data') data = b.subarray(p + 8, Math.min(b.length, p + 8 + n)); p += 8 + n + (n & 1); }
  if (!fmt || !data || fmt.bits !== 16) sorry(path.basename(f) + ' is not a 16-bit wav.'); const n = Math.floor(data.length / 2 / fmt.ch), x = new Float64Array(n); for (let i = 0; i < n; i++){ let s = 0; for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2); x[i] = s / fmt.ch / 32768; }
  if (fmt.sr === SR) return x; const m = Math.floor(n * SR / fmt.sr), y = new Float64Array(m); for (let i = 0; i < m; i++){ const q = i * fmt.sr / SR, j = Math.floor(q), a = x[Math.max(0, j - 1)], b1 = x[j], c = x[Math.min(n - 1, j + 1)], d = x[Math.min(n - 1, j + 2)], k = q - j; y[i] = b1 + .5 * k * (c - a + k * (2 * a - 5 * b1 + 4 * c - d + k * (3 * (b1 - c) + d - a))); } return y;
}
function save(f, L, R){ const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++){ b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } fs.writeFileSync(f, b); }
// ---- tone: simple two-pole filters
function pole(x, f, hi){ const w = 2 * Math.PI * Math.min(f, SR * .49) / SR, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al, b0 = (hi ? (1 + c) : (1 - c)) / 2 / a0, b1 = (hi ? -(1 + c) : 1 - c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++){ const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
const lp = (x, f) => pole(x, f, false), hp = (x, f) => pole(x, f, true);
// ---- space: long rooms, by multiplying spectra
function fft(re, im){ const n = re.length; for (let i = 1, j = 0; i < n; i++){ let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= n; l <<= 1){ const h = l >> 1, cs = new Float64Array(h), sn = new Float64Array(h); for (let k = 0; k < h; k++){ cs[k] = Math.cos(-2 * Math.PI * k / l); sn[k] = Math.sin(-2 * Math.PI * k / l); } for (let i = 0; i < n; i += l) for (let k = 0; k < h; k++){ const a = i + k, b = a + h, r = re[b] * cs[k] - im[b] * sn[k], q = re[b] * sn[k] + im[b] * cs[k]; re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q; } } }
function room(sec, cut, seed){ const r = rng(seed), n = Math.floor(sec * SR), g = () => Math.sqrt(-2 * Math.log(1 - r() * .999999)) * Math.cos(2 * Math.PI * r()); return [0, 1].map(() => { let x = new Float64Array(n); for (let i = Math.floor(.018 * SR); i < n; i++) x[i] = g() * Math.exp(-6.9 * i / n); x = hp(lp(x, cut), 140); let e = 0; for (const v of x) e += v * v; e = Math.sqrt(e); return x.map(v => v / e); }); }
function ring(x, h){ let n = 1; while (n < x.length + h.length) n <<= 1; const a = new Float64Array(n), b = new Float64Array(n); a.set(x); b.set(h); fft(a, b); /* two real sounds in one transform */ const re = new Float64Array(n), im = new Float64Array(n); for (let k = 0; k < n; k++){ const j = (n - k) & (n - 1), xr = (a[k] + a[j]) / 2, xi = (b[k] - b[j]) / 2, hr = (b[k] + b[j]) / 2, hi = (a[j] - a[k]) / 2; re[k] = xr * hr - xi * hi; im[k] = -(xr * hi + xi * hr); } fft(re, im); const y = new Float64Array(x.length); for (let i = 0; i < y.length; i++) y[i] = re[i] / n; return y; }
// ---- each line: only the words, at one loudness
const L = F.LINES.map(l => ({ ...l })), by = {}; for (const l of L){
  by[l.id] = l; if (!files[l.id]) sorry('There is no recording of "' + l.text + '".'); let x = wav(files[l.id]), top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (top < .01) sorry('The recording of "' + l.text + '" is silent.'); x = x.map(v => v / top * .9);
  const B = 441, e = []; for (let i = 0; i + B <= x.length; i += B){ let s = 0; for (let j = 0; j < B; j++) s += x[i + j] * x[i + j]; e.push(Math.sqrt(s / B)); } const m = Math.max(...e), on = e.map((v, i) => v > .035 * m ? i : -1).filter(i => i >= 0); // a click alone is not a word: three loud moments in a row are
  const real = on.filter(i => e[i - 1] > .035 * m && e[i + 1] > .035 * m), a = Math.max(0, (real.length ? real[0] - 1 : on[0]) * B - Math.floor(.035 * SR)), z = Math.min(x.length, ((real.length ? real[real.length - 1] + 1 : on[on.length - 1]) + 1) * B + Math.floor(.14 * SR));
  x = x.slice(a, z); const ff = Math.min(400, x.length >> 2), fo = Math.min(3500, x.length >> 2); for (let i = 0; i < ff; i++) x[i] *= i / ff; for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= i / fo; l.x = x; l.d = Math.round(x.length / SR * 100) / 100;
}
// ---- when: every line keeps its second if it can. [lines, not before, over by, the least silence before each]
const HOME = JSON.parse(fs.readFileSync(new URL('lines.json', import.meta.url), 'utf8')), want = Object.fromEntries(L.map(l => [l.id, HOME[l.id].t])), end = l => l.t + l.d, r2 = v => Math.round(v * 100) / 100;
function fit(ids, lo, hi, gaps, tight){
  for (const g of [gaps, tight]){ ids.forEach((id, i) => { const l = by[id], p = i ? by[ids[i - 1]] : null; l.t = Math.max(want[id], p ? end(p) + g[i] : lo); }); let max = hi; for (let i = ids.length - 1; i >= 0; i--){ const l = by[ids[i]]; l.t = Math.min(l.t, max - l.d); max = l.t - g[i]; } if (by[ids[0]].t >= lo - 1e-6){ ids.forEach(id => { by[id].t = r2(by[id].t); }); return; } }
  const worst = ids.slice().sort((a, b) => by[b].d / HOME[b].d - by[a].d / HOME[a].d)[0]; sorry('"' + by[worst].text + '" is ' + by[worst].d.toFixed(1) + ' s long, too long for its place in the film [' + worst + '].');
}
fit(['g1'], 37.0, 42.3, [0], [0]); fit(['h1'], Math.max(42.4, end(by.g1) + .5), 46.3, [0], [0]);
fit(['g2', 'g3'], 86.9, 90.6, [0, .45], [0, .15]);
fit(['h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9'], 49.5, by.g2.t - .8, [0, 1.1, 1.1, 1.1, 1.1, .6, 1.1, 1.1], [0, .35, .35, .35, .35, .25, .35, .35]);
fit(['g4', 'h10', 'h11', 'g5', 'g6'], 97.0, 112.3, [0, .9, .3, 2.2, .45], [0, .4, .15, 2.12, .2]); const TURN = r2(Math.min(end(by.h11) + .14, by.g5.t - 1.95));
// ---- the voices as he hears them. near 1: beside him. near 0: he has stopped listening
const N = Math.round(F.DUR * SR), out2 = [new Float64Array(N), new Float64Array(N)], here = room(1.1, 2600, 9), away = room(4.2, 1100, 12), mouth = {};
for (const l of L){
  let x = l.x, s = 0, n = 0; for (const v of x) if (Math.abs(v) > .02){ s += v * v; n++; } const g = .108 / Math.sqrt(s / n); x = x.map(v => Math.tanh(v * g * 2.4) / 2.4);
  x = hp(x, 75); const him = l.who === 'him', hiss = lp(hp(x, him ? 2000 : 2600), him ? 4500 : 5200); x = lp(x, 9500).map((v, i) => v - .16 * hiss[i]); // a little less edge
  const k = l.near === undefined ? 1 : l.near; const lips = x; if (k < 1) x = lp(x, 520 * Math.pow(9500 / 520, Math.pow(k, 1.25))); const y = new Float64Array(x.length + Math.floor((k < 1 ? 4.4 : 1.3) * SR)); for (let i = 0; i < x.length; i++) y[i] = x[i] * (.42 + .58 * k);
  const a = Math.round(l.t * SR); [0, 1].forEach(c => { const side = (c === 0) === him ? 1.04 : .96, h = ring(y, here[c]), w = k < 1 ? ring(y, away[c]) : null, gw = .95 * Math.pow(1 - k, 1.1); for (let i = 0; i < y.length && a + i < N; i++) out2[c][a + i] += side * (y[i] * (.35 + .65 * k) + h[i] * .10 + (w ? w[i] * gw : 0)); });
  // the lips, twelve times a second: 0 shut, 1 a little, 2 open
  const sq = Float64Array.from(lips, v => v * v), run = new Float64Array(sq.length + 1); for (let i = 0; i < sq.length; i++) run[i + 1] = run[i] + sq[i]; const e = i => { const p = Math.max(0, i - 750), q = Math.min(sq.length, i + 750); return q > p ? Math.sqrt((run[q] - run[p]) / 1500) : 0; }; const all = []; for (let i = 0; i < sq.length; i += 300) all.push(e(i)); all.sort((p, q) => p - q); const top = all[Math.floor(all.length * .96)] || 1, m = Math.ceil(sq.length / SR * 12); let t = ''; for (let i = 0; i < m; i++){ const v = e(Math.floor((i + .5) * SR / 12)) / top; t += v > .62 ? '2' : v > .2 ? '1' : '0'; } mouth[l.id] = t.slice(0, -1) + '0';
}
// the wind over the hill: low and slow, nothing that whistles
{ const r = rng(8), g = Array.from({ length: 40 }, () => .45 + .55 * r()); [0, 1].forEach(c => { let w = new Float64Array(N + SR); for (let i = 0; i < w.length; i++) w[i] = r() + r() + r() - 1.5; w = hp(lp(lp(w, 300), 420), 45).slice(SR); let s = 0; for (const v of w) s += v * v; s = Math.sqrt(s / N); for (let i = 0; i < N; i++){ const t = i / SR, j = Math.floor(t / 4), k = t / 4 - j, q = g[j] * (1 - k) + g[j + 1] * k, deep = t < 90.8 ? Math.max(0, Math.min(1, (t - 54) / 20)) : 0; out2[c][i] += w[i] / s * .0085 * q * Math.min(1, t / 3) * Math.max(0, Math.min(1, (F.DUR - 1 - t) / 6)) * (1 - .55 * deep); } }); }
fs.mkdirSync(out, { recursive: true }); save(path.join(out, 'voices.wav'), out2[0], out2[1]);
// ---- the film with its new times
let src = fs.readFileSync(film, 'utf8'); const put = (re, to, what) => { if (!re.test(src)) sorry('film.js has changed and I could not find ' + what + ' in it.'); src = src.replace(re, to); };
for (const l of L) put(new RegExp("(\\{ id: '" + l.id + "', who: '\\w+', t: )[\\d.]+(, d: )[\\d.]+"), (_, a, b) => a + l.t + b + l.d, 'the line ' + l.id);
put(/var TURN = [\d.]+;/, 'var TURN = ' + TURN + ';', 'TURN'); put(/var MOUTH = \{[^}]*\};/, 'var MOUTH = { ' + ['g1', 'h1', 'g4', 'h10', 'h11', 'g5', 'g6'].map(k => k + ": '" + mouth[k] + "'").join(', ') + ' };', 'MOUTH');
fs.writeFileSync(path.join(out, 'film.js'), src); fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify({ turn: TURN, lines: L.map(l => ({ id: l.id, t: l.t, d: l.d, moved: r2(l.t - want[l.id]) })) }, null, 1));
