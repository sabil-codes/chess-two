// Dr. Hanan's office: what a stethoscope hears, as numbers. Pure (the tests measure it). By the zoo's sound rule everything is stacked sines,
// round and low: a murmur or a breath is a crowd of sines close together that do not agree with each other. Real heart sounds lie too low for
// a phone's speaker, so they are set about an octave higher here; their timing is true.
//   ZooDocSound.make('heart-as', 78)   Float32Array at RATE, a piece that can be repeated     .turns(kind)  where the breaths begin: [[seconds, 'R' or 'L']]
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZooDocSound = make(); })(typeof self === 'undefined' ? this : self, function (){
  'use strict';
  const S = { RATE: 11025 }, TAU = Math.PI * 2, R = S.RATE, kept = new Map();
  const dice = s => { let a = s * 7919 + 13; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // a crowd: n sines between two notes, each wandering a little; env(t) from 0 to 1 over its length
  function crowd(out, at, len, lo, hi, n, vol, env, r){ const l = Array.from({ length: n }, () => [lo + (hi - lo) * r(), r() * TAU, 0.5 + r(), 2 + r() * 9, r() * TAU]), i0 = Math.round(at * R), m = Math.round(len * R), k = vol / Math.sqrt(n); for (let i = 0; i < m && i0 + i < out.length; i++){ const t = i / R, e = env(t / len); if (e <= 0) continue; let v = 0; for (const [f, p, a, w, q] of l) v += a * Math.sin(TAU * f * t + p + 0.9 * Math.sin(w * t + q)); out[i0 + i] += v * k * e; } }
  function thud(out, at, hz, vol, ring){ const i0 = Math.round(at * R), m = Math.round(ring * 7 * R); for (let i = 0; i < m && i0 + i < out.length; i++){ const t = i / R, e = Math.min(1, t / 0.006) * Math.exp(-t / ring); out[i0 + i] += vol * e * (Math.sin(TAU * hz * t) + 0.45 * Math.sin(TAU * hz * 1.73 * t + 0.6) + 0.25 * Math.sin(TAU * hz * 2.6 * t)); } }
  const bell = x => Math.sin(Math.PI * x), flat = x => Math.min(1, x * 12, (1 - x) * 12), rise = x => Math.min(1, x * 5, (1 - x) * 6);
  function heart(k, hr){
    const r = dice(5), gaps = []; let t = 0; if (k === 'fast') hr = Math.max(110, hr); const n = Math.max(6, Math.round(5.2 * hr / 60)), RR = 60 / hr; for (let i = 0; i < n; i++){ gaps.push(k === 'irreg' ? RR * [0.7, 1.35, 0.86, 1.1, 0.62, 1.42, 0.95, 0.78, 1.22][i % 9] : RR); t += gaps[i]; }
    const out = new Float32Array(Math.round(t * R)), far = k === 'far' ? 0.22 : 1; let at = 0; for (const g of gaps){ const sys = Math.min(0.32, 0.17 + 0.17 * Math.min(1, g)) * (g < 0.5 ? 0.85 : 1), a = at + 0.03; thud(out, a, 118, 0.62 * far, 0.028); thud(out, a + sys, 156, 0.5 * far, 0.019);
      if (k === 's3') thud(out, a + sys + 0.14, 92, 0.42, 0.03); if (k === 'as') crowd(out, a + 0.045, sys - 0.06, 170, 420, 26, 0.36, x => Math.pow(bell(x), 1.4), r); if (k === 'mr') crowd(out, a + 0.02, sys - 0.005, 240, 520, 26, 0.24, flat, r); if (k === 'ar') crowd(out, a + sys + 0.02, Math.min(0.36, g - sys - 0.1), 260, 560, 26, 0.3, x => Math.min(1, x * 20) * Math.pow(1 - x, 1.6), r);
      if (k === 'rub') for (const [b, l] of [[a + 0.06, 0.13], [a + sys + 0.06, 0.1], [a + g - 0.13, 0.08]]) if (b + l < at + g) crowd(out, b, l, 300, 760, 30, 0.34, x => bell(x) * (0.35 + 0.65 * Math.abs(Math.sin(x * 21))), r); at += g; }
    return out;
  }
  // two breaths on the right, two on the left
  const IN = 1.05, OUT = 0.75, REST = 0.35, ONE = IN + OUT + REST; S.turns = () => [[0, 'R'], [ONE, 'L'], [ONE * 2, 'R']];
  function lung(k){
    const r = dice(9), out = new Float32Array(Math.round(ONE * 4 * R)); for (let b = 0; b < 4; b++){ const at = b * ONE + 0.05, right = b % 2 === 0, dead = k === 'quiet' && right, loud = dead ? 0.012 : k === 'wheeze' ? 0.6 : 1;
      const bron = k === 'bron' && right; crowd(out, at, IN, bron ? 260 : 150, bron ? 780 : 520, 34, 0.17 * loud * (bron ? 1.35 : 1), rise, r); crowd(out, at + IN + (bron ? 0.12 : 0.02), bron ? IN : OUT, bron ? 260 : 130, bron ? 760 : 380, 30, (bron ? 0.23 : 0.07) * loud, rise, r);
      if (k === 'wheeze') for (const [f, v, d] of [[392, 0.17, 0], [523, 0.12, 0.08], [466, 0.1, 0.16]]) tone(out, at + IN + d, OUT + 0.2 - d, f * (right ? 1 : 1.05), v); if (k === 'stridor') tone(out, at + 0.05, IN - 0.1, 587, 0.24);
      if (k === 'crack' || bron) for (let i = 0; i < 17; i++){ const q = at + IN * (k === 'crack' ? 0.55 + 0.42 * r() : 0.25 + 0.7 * r()); pop(out, q, 430 + r() * 420, 0.2 + r() * 0.16); } if (k === 'rub') for (const [s, l] of [[at + 0.1, IN - 0.2], [at + IN + 0.06, OUT - 0.1]]) crowd(out, s, l, 210, 560, 24, 0.3, x => rise(x) * Math.pow(Math.abs(Math.sin(x * l * 40)), 3), r); } return out;
  }
  function tone(out, at, len, hz, vol){ const i0 = Math.round(at * R), m = Math.round(len * R); let p = 0; for (let i = 0; i < m && i0 + i < out.length; i++){ const t = i / R; p += TAU * hz * (1 + 0.006 * Math.sin(t * 23)) / R; out[i0 + i] += vol * rise(i / m) * (Math.sin(p) + 0.22 * Math.sin(p * 2)); } }
  function pop(out, at, hz, vol){ const i0 = Math.round(at * R), m = Math.round(0.022 * R); for (let i = 0; i < m && i0 + i < out.length; i++){ const t = i / R; out[i0 + i] += vol * Math.min(1, t / 0.0012) * Math.exp(-t / 0.0042) * Math.sin(TAU * hz * t); } }
  S.make = function (id, hr = 74){
    hr = Math.round(hr / 4) * 4; const [g, k] = [id.slice(0, id.indexOf('-')), id.slice(id.indexOf('-') + 1)], key = id + (g === 'heart' ? hr : ''); if (kept.has(key)) return kept.get(key); if (g !== 'heart' && g !== 'lung') return null; const d = g === 'heart' ? heart(k, hr) : lung(k); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); const want = k === 'far' ? 0.16 : 0.55; if (top) for (let i = 0; i < d.length; i++) d[i] *= want / top; const e = Math.round(0.01 * R); for (let i = 0; i < e; i++){ d[i] *= i / e; d[d.length - 1 - i] *= i / e; } if (kept.size > 12) kept.clear(); kept.set(key, d); return d;
  };
  return S;
});
