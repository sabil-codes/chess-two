// The places of the monkey's story, painted: soft shapes and light first, then set in clean dots with few colours and a woven step between
// them (never a blur), so that it is pixel art with weather in it. Each is painted once and kept; what moves is laid over it, whole dots only.
//   ZooMonkPaint.scene(key, f, how)      f(g) paints 480 x 270 with ordinary shapes; the picture comes back in dots
//   ZooMonkPaint.sprite(key, w, h, f)    the same with see-through parts
//   ZooMonkArt.home, street, meadow, alley, back   painted anew here; rain, mist, dust, steam, puddle   what moves
(function (root){
  'use strict';
  const X = root.ZooMonkArt, B = X.B, { W, H } = X, R = Math.round, F = Math.floor, TAU = Math.PI * 2, sc = X.sc, P = {}, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- from paint to dots ----------
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5), far = (r, g, b, p) => { const dr = r - p[0], dg = g - p[1], db = b - p[2]; return dr * dr * 0.9 + dg * dg * 1.5 + db * db * 0.6; };
  // src is n times too large. One dot for n x n; then the commonest colours, and where a shade falls between two of them they are woven
  P.dots = function (src, n, o = {}){
    const w = F(src.width / n), h = F(src.height / n), d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, sw = src.width, px = new Float32Array(w * h * 3), al = new Uint8Array(w * h), hits = new Map(), most = o.colours || 44, apart = (o.apart || 15) ** 2, weave = o.weave == null ? 11 : o.weave;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      let r = 0, g = 0, b = 0, a = 0, lo = 1e9, lr = 0, lg = 0, lb = 0, hi = -1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){ const p = ((y * n + j) * sw + x * n + i) * 4, q = d[p + 3]; if (q < 30) continue; a++; r += d[p]; g += d[p + 1]; b += d[p + 2]; const l = d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11; if (l < lo){ lo = l; lr = d[p]; lg = d[p + 1]; lb = d[p + 2]; } hi = Math.max(hi, l); }
      if (a * 2 < n * n) continue; const k = y * w + x; al[k] = 255; r /= a; g /= a; b /= a; if (hi - lo > 46){ r = r * 0.45 + lr * 0.55; g = g * 0.45 + lg * 0.55; b = b * 0.45 + lb * 0.55; } // an edge takes the side of the dark: no half colours along it
      px[k * 3] = r; px[k * 3 + 1] = g; px[k * 3 + 2] = b; const key = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3, e = hits.get(key); if (e){ e[0]++; e[1] += r; e[2] += g; e[3] += b; } else hits.set(key, [1, r, g, b]);
    }
    const list = [...hits.values()].map(e => [e[1] / e[0], e[2] / e[0], e[3] / e[0], e[0]]).sort((p, q) => q[3] - p[3]), pal = []; for (const e of list){ if (pal.length >= most) break; if (pal.every(p => far(e[0], e[1], e[2], p) > apart)) pal.push(e); } if (!pal.length) pal.push([0, 0, 0]);
    const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), t = im.data, memo = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const k = y * w + x; if (!al[k]) continue; const v = BAYER[(y & 3) * 4 + (x & 3)] * weave, r = px[k * 3] + v, G = px[k * 3 + 1] + v, b = px[k * 3 + 2] + v, key = (r + 32 >> 2) << 14 | (G + 32 >> 2) << 7 | (b + 32 >> 2); let p = memo.get(key); if (!p){ let m = 1e9; for (const q of pal){ const f = far(r, G, b, q); if (f < m){ m = f; p = q; } } memo.set(key, p); } const i = k * 4; t[i] = p[0]; t[i + 1] = p[1]; t[i + 2] = p[2]; t[i + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  };
  const kept = new Map(); P.sprite = function (key, w, h, f, o){ let c = kept.get(key); if (c){ kept.delete(key); kept.set(key, c); return c; } const n = o && o.n || (w * h > 60000 ? 2 : 4), s = canvas(w * n, h * n), g = s.getContext('2d', { willReadFrequently: true }); g.scale(n, n); g.lineCap = g.lineJoin = 'round'; f(g); c = P.dots(s, n, o); s.width = s.height = 1; kept.set(key, c); if (kept.size > 90) kept.delete(kept.keys().next().value); return c; };
  P.scene = (key, f, o) => P.sprite('s|' + key, W, H, f, Object.assign({ colours: 52, apart: 12 }, o));

  // ---------- brushes ----------
  // through the points, rounded; closed unless open is set
  const path = P.path = (g, p, open) => { const n = p.length, at = i => open ? p[clamp(i, 0, n - 1)] : p[((i % n) + n) % n]; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 0; i < (open ? n - 1 : n); i++){ const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), s = c[2] || b[2] ? 0 : 1 / 6; g.bezierCurveTo(b[0] + (c[0] - a[0]) * s, b[1] + (c[1] - a[1]) * s, c[0] - (d[0] - b[0]) * s, c[1] - (d[1] - b[1]) * s, c[0], c[1]); } if (!open) g.closePath(); };
  const blob = P.blob = (g, c, p) => { path(g, p); g.fillStyle = c; g.fill(); }, line = P.line = (g, c, w, p) => { path(g, p, 1); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, poly = P.poly = (g, c, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); }, rect = P.rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, disc = P.disc = (g, c, x, y, r, ry = r) => { g.beginPath(); if (g.ellipse) g.ellipse(x, y, Math.max(0.1, r), Math.max(0.1, ry), 0, 0, TAU); else g.arc(x, y, Math.max(0.1, r), 0, TAU); g.fillStyle = c; g.fill(); };
  const down = P.down = (g, y0, y1, ...cs) => { const l = g.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => l.addColorStop(i / (cs.length - 1), c)); return l; }, side = P.side = (g, x0, x1, ...cs) => { const l = g.createLinearGradient(x0, 0, x1, 0); cs.forEach((c, i) => l.addColorStop(i / (cs.length - 1), c)); return l; };
  const glow = P.glow = (g, c, x, y, r, a = 1, how = 'screen') => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(0.45, c.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.36).toFixed(3) + ')')); l.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.save(); g.globalAlpha = a; g.globalCompositeOperation = how; g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  const shade = P.shade = (g, c, a = 1, x = 0, y = 0, w = W, h = H) => { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.restore(); };
  const inside = P.inside = (g, p, f) => { g.save(); path(g, p); g.clip(); f(g); g.restore(); };
  const vig = P.vig = (g, a = 0.6, x = 240, y = 120) => { const l = g.createRadialGradient(x, y, 110, x, y, 330); l.addColorStop(0, 'rgba(10,8,24,0)'); l.addColorStop(1, 'rgba(10,8,24,' + a + ')'); g.fillStyle = l; g.fillRect(0, 0, W, H); };
  // leaves, hung where they fall
  const leaves = P.leaves = (g, cs, n, seed, x, y, w, h, z) => { for (let i = 0; i < n; i++){ const a = sc(i, seed) * TAU, X0 = x + sc(i, seed + 1) * w, Y0 = y + sc(i, seed + 2) * h, l = z * (0.6 + sc(i, seed + 3) * 0.8), u = Math.cos(a), v = Math.sin(a) * 0.7 + 0.3; g.beginPath(); g.moveTo(X0 - u * l, Y0 - v * l); g.quadraticCurveTo(X0 - v * l * 0.5, Y0 + u * l * 0.5, X0 + u * l, Y0 + v * l); g.quadraticCurveTo(X0 + v * l * 0.5, Y0 - u * l * 0.5, X0 - u * l, Y0 - v * l); g.fillStyle = cs[F(sc(i, seed + 4) * cs.length)]; g.fill(); } };
  const put = (g, c, x = 0, y = 0) => g.drawImage(c, R(x), R(y));
  P.put = put;

  // ---------- what moves ----------
  // rain: thin, slanted, near and far, with rings where it lands. o.up: 1 when it goes back the way it came
  X.rain = function (g, t, o = {}){ const s = calm() ? 1.3 : t, n = o.n || 90, up = o.up || 0, c = o.c || '#a9bbe0', y0 = o.floor || 214; g.save(); for (let i = 0; i < n; i++){ const z = i % 3, v = (170 + z * 70) * (1 - 2 * up) * (up ? 0.4 : 1), l = (o.l || 5) + z * 3, y = ((sc(i, 1) * 300 + s * v) % 300 + 300) % 300 - 20, x = ((sc(i, 2) * 520 - y * 0.12) % 500 + 500) % 500 - 10; if (y > (o.end || H)) continue; g.globalAlpha = 0.16 + z * 0.13; for (let k = 0; k < l; k += 2) B.box(g, c, x - k * 0.12, y + k, 1, 2); }
    if (o.rings !== false && !up) for (let i = 0; i < 16; i++){ const u = calm() ? 0.4 : (s * 1.5 + sc(i, 5)) % 1, k = F(s * 1.5 + sc(i, 5)) + i * 7, x = sc(k, 6) * W, y = y0 + sc(k, 7) * 40; g.globalAlpha = 0.4 * (1 - u); B.ring(g, c, x, y, 1 + u * 5, 0.6 + u * 1.6); } g.restore(); };
  // long banks of mist that pass each other
  X.mist = function (g, t, y, o = {}){ const s = calm() ? 0 : t; for (let k = 0; k < (o.n || 3); k++){ const c = P.sprite('mist' + (o.c || '') + k, 640, 60, q => { for (let i = 0; i < 26; i++) glow(q, o.c || 'rgba(226,230,238,.5)', 40 + sc(i, k) * 560, 30 + (sc(i, k + 3) - 0.5) * 16, 24 + sc(i, k + 5) * 22, 0.5, 'source-over'); }, { weave: 22, colours: 6 }), x = -(((s * (3 + k * 2.4) * (k % 2 ? 1 : -1)) % 640 + 640) % 640); g.save(); g.globalAlpha = (o.a || 0.5) * (1 - k * 0.12); put(g, c, x, y + k * (o.gap || 14)); put(g, c, x + 640, y + k * (o.gap || 14)); g.restore(); } };
  X.dust = function (g, t, x, y, w, h, n = 16, c = '#fff1c4'){ const s = calm() ? 2 : t; g.save(); for (let i = 0; i < n; i++){ const u = (s * 0.02 * (1 + sc(i, 3)) + sc(i, 1)) % 1; g.globalAlpha = 0.5 * Math.sin(u * Math.PI); B.box(g, c, x + sc(i, 2) * w + Math.sin(s * 0.5 + i) * 6, y + h * (1 - u)); } g.restore(); };
  X.steam = function (g, x, y, t, a = 0.5){ g.save(); for (let i = 0; i < 9; i++){ const u = calm() ? i / 9 : (t * 0.22 + i / 9) % 1; g.globalAlpha = a * Math.sin(u * Math.PI); B.disc(g, '#f4eee6', x + Math.sin(u * 5 + i) * (1 + u * 5), y - u * 26, 0.6 + u * 2); } g.restore(); };
  // breath in cold air, now and then
  X.breath = function (g, x, y, t, d = 1){ const u = calm() ? 0.4 : (t / 3.4) % 1; if (u > 0.5) return; g.save(); for (let i = 0; i < 5; i++){ g.globalAlpha = 0.3 * (1 - u * 2); B.disc(g, '#dfe6f4', x + d * (u * 26 + i * 3), y - u * 7 - i % 2 * 2, 1.4 + u * 6); } g.restore(); };
  // smoke that hangs under a lamp
  X.haze = function (g, t){ X.mist(g, t * 0.6, 58, { c: 'rgba(196,170,170,.4)', a: 0.26, n: 2, gap: 26 }); };
  // a sheet of water: what is above y, turned over and a little unsteady
  X.puddle = function (g, t, y, pts, a = 0.6){ const c = X.keep('puddle', W, H, () => {}), q = c.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); for (let j = 0; j < H - y; j += 1) q.drawImage(g.canvas, 0, y - j - 1, W, 1, calm() ? 0 : R(Math.sin(j / 3 + t * 1.6) * (0.6 + j / 26)), y + j, W, 1); g.save(); g.beginPath(); pts.forEach(([X0, Y0], i) => i ? g.lineTo(X0, Y0) : g.moveTo(X0, Y0)); g.closePath(); g.clip(); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore(); };

  // ---------- the keeper's kitchen, evening ----------
  const DUSK = ['#23284f', '#3d3a68', '#6d4d75'];
  X.home = function (g, t, o = {}){
    put(g, P.scene('home', q => {
      rect(q, down(q, 0, 190, '#5b4a66', '#7a5a68', '#8d6664'), 0, 0, W, 190); for (let i = 0; i < 20; i++) rect(q, 'rgba(255,220,190,.05)', i * 25, 0, 12, 176);
      rect(q, down(q, 128, 178, '#8f6d62', '#6b4c4c'), 0, 128, W, 48); for (let i = 0; i < 24; i++) rect(q, 'rgba(60,30,40,.28)', i * 21, 131, 1, 45); rect(q, '#b08a72', 0, 125, W, 4); rect(q, '#4c3338', 0, 174, W, 4);
      rect(q, down(q, 178, H, '#8a5a48', '#4d2f36'), 0, 178, W, H); for (let j = 0; j < 6; j++){ rect(q, 'rgba(50,22,30,.4)', 0, 184 + j * j * 3, W, 1); for (let i = 0; i < 9; i++) rect(q, 'rgba(50,22,30,.3)', ((i * 61 + j * 27) % 500), 184 + j * j * 3, 1, 8 + j * 5); }
      // the window, and the weather in it
      rect(q, '#3a2836', 52, 30, 112, 90); rect(q, down(q, 34, 116, ...DUSK), 57, 35, 102, 80); for (const [x, h, w] of [[62, 26, 18], [84, 38, 14], [102, 20, 24], [130, 32, 16], [148, 18, 11]]) rect(q, '#2a2748', x, 115 - h, w, h); for (let i = 0; i < 9; i++) rect(q, '#f2b86a', 65 + sc(i, 3) * 88, 90 + sc(i, 4) * 20, 2, 3); rect(q, '#5a4048', 106, 35, 3, 80); rect(q, '#5a4048', 57, 73, 102, 3); rect(q, '#a37f6c', 46, 118, 124, 5);
      for (const [x, d] of [[34, 1], [158, -1]]){ blob(q, side(q, x, x + 24, '#8f4456', '#b45f68', '#7a3a50'), [[x, 24, 1], [x + 24, 24, 1], [x + 12 + d * 6, 70], [x + 12 + d * 9, 122, 1], [x + 2, 124, 1]]); for (let i = 0; i < 3; i++) line(q, 'rgba(60,20,40,.4)', 1, [[x + 5 + i * 6, 28], [x + 7 + i * 5, 74], [x + 4 + i * 5, 120]]); }
      // a shelf with what is used every day
      rect(q, '#5a3a38', 206, 72, 98, 4); rect(q, 'rgba(40,20,30,.4)', 206, 76, 98, 5); for (const [x, c, h, w] of [[212, '#c96f58', 17, 12], [228, '#e2c79a', 13, 14], [246, '#6f8f8a', 21, 11], [262, '#d99a4e', 12, 13], [280, '#a7566a', 16, 15]]){ rect(q, c, x, 72 - h, w, h); rect(q, 'rgba(255,240,210,.35)', x + 1, 72 - h, 2, h); rect(q, 'rgba(40,20,30,.3)', x + w - 3, 72 - h, 3, h); }
      // the stove, the kettle on it
      rect(q, down(q, 118, 184, '#4b4a5c', '#2b2838'), 342, 118, 92, 68); rect(q, '#6d6c80', 338, 114, 100, 5); rect(q, '#1d1a28', 352, 136, 72, 34); rect(q, '#e08a4a', 356, 158, 64, 8); glow(q, 'rgba(255,150,70,.7)', 388, 160, 40); blob(q, '#a9b2bc', [[366, 113], [364, 98], [376, 90], [392, 92], [398, 104], [396, 113]]); line(q, '#7d8794', 3, [[396, 104], [406, 96], [410, 94]]); line(q, '#3a3442', 2, [[370, 92], [380, 80], [393, 91]]); blob(q, 'rgba(255,255,255,.6)', [[369, 108], [368, 98], [373, 95], [372, 107]]);
      // the lamp and what it does to the room
      rect(q, '#3b2a30', 318, 0, 1.4, 40); blob(q, '#e9a65c', [[300, 58], [309, 40], [328, 40], [337, 58]]); rect(q, '#fff0c0', 304, 57, 29, 3); glow(q, 'rgba(255,206,130,.75)', 318, 70, 190); poly(q, 'rgba(255,214,140,.10)', [[304, 60], [333, 60], [430, H], [196, H]]);
      blob(q, '#7d4452', [[96, 214], [150, 200], [240, 196], [340, 200], [396, 214], [340, 230], [240, 236], [140, 230]]); blob(q, '#a8615c', [[116, 214], [160, 204], [240, 201], [326, 204], [374, 214], [326, 225], [240, 230], [154, 225]]); blob(q, '#8f4f56', [[150, 214], [190, 208], [240, 207], [300, 208], [334, 214], [300, 220], [240, 223], [184, 220]]);
      rect(q, 'rgba(40,20,60,.18)', 0, 0, W, H); vig(q, 0.55, 300, 110);
    }), 0, 0);
    if (o.rain !== false){ g.save(); g.beginPath(); g.rect(57, 35, 102, 80); g.clip(); X.rain(g, t, { n: 46, rings: false, l: 4 }); const s = calm() ? 0 : t; for (let i = 0; i < 9; i++){ const y = 36 + (sc(i, 8) * 80 + s * (2 + i % 3 * 3)) % 80; B.box(g, '#8d95c4', 60 + sc(i, 9) * 96, y, 1, 3); } g.restore(); }
    X.steam(g, 410, 92, t, 0.4); X.dust(g, t, 250, 60, 130, 130, 14);
  };

  // ---------- the hill ----------
  X.meadow = function (g, t, o = {}){
    const D = o.dusk ? 1 : 0, wet = o.wet ? 1 : 0, s = calm() ? 0 : t;
    put(g, P.scene('hill' + D + wet, q => {
      rect(q, D ? down(q, 0, 170, '#2c2f5e', '#5a4a80', '#a8638a', '#e88f80', '#ffc98a') : wet ? down(q, 0, 170, '#9fb6c6', '#c4d2d4', '#e6e2d2', '#f7e8cc') : down(q, 0, 170, '#6fb4dc', '#a5d2e6', '#d8e8dc', '#ffeac0'), 0, 0, W, 180);
      if (D) glow(q, 'rgba(255,214,150,.95)', 128, 150, 120); else glow(q, 'rgba(255,250,220,.9)', 380, 34, 130);
      for (let i = 0; i < 6; i++){ const y = 24 + i * 19, x = sc(i, 2) * 420; for (let k = 0; k < 7; k++) disc(q, D ? ['rgba(255,170,140,.28)', 'rgba(130,80,130,.3)'][i % 2] : 'rgba(255,255,255,.34)', x + k * 14 + sc(k, i) * 8, y + sc(k, i + 9) * 4, 16 - Math.abs(k - 3) * 3, 3.2); }
      const hill = (y, a, p, c, z) => { q.beginPath(); q.moveTo(0, H); for (let x = 0; x <= W; x += 6) q.lineTo(x, y + Math.sin(x / 82 + p) * a + Math.sin(x / 31 + p * 2) * a * 0.22); q.lineTo(W, H); q.closePath(); q.fillStyle = c; q.fill(); if (z) for (let i = 0; i < z; i++){ const x = sc(i, p * 10) * W, Y = y + Math.sin(x / 82 + p) * a; disc(q, D ? 'rgba(44,44,80,.9)' : 'rgba(76,120,92,.9)', x, Y - 3, 5 + sc(i, 3) * 5, 6 + sc(i, 4) * 4); rect(q, D ? '#2c2c50' : '#4c785c', x - 0.7, Y, 1.5, 5); } };
      hill(136, 10, 0.4, D ? down(q, 126, 170, '#8d6590', '#6d5582') : down(q, 126, 170, '#a9ccb6', '#93bd9a'), 0); hill(152, 9, 2.1, D ? down(q, 142, 200, '#5c5480', '#454a70') : down(q, 142, 200, '#86b98a', '#6ea874'), 16); hill(176, 7, 4.2, D ? down(q, 168, H, '#4a5c66', '#2c3a50') : down(q, 168, H, '#7dbb68', '#4d8f58'), 0);
      for (let i = 0; i < 420; i++){ const y = 178 + sc(i, 1) ** 1.4 * 90, x = sc(i, 2) * W, l = 2 + (y - 170) * 0.06; line(q, D ? ['#5f7468', '#3b5058', '#7c7a72'][i % 3] : ['#9ad07c', '#5fa35c', '#c8de8c'][i % 3], 0.8, [[x, y], [x + 1, y - l * 0.6], [x + 2.4, y - l]]); } for (let i = 0; i < 46; i++){ const y = 188 + sc(i, 5) * 74, x = sc(i, 6) * W; disc(q, D ? ['#d99aa6', '#c9b48a', '#a694c8'][i % 3] : ['#fff6e0', '#ffd36a', '#f79fb0'][i % 3], x, y, 1.5, 1.2); }
      if (D) shade(q, 'rgba(120,90,160,1)', 0.18); vig(q, D ? 0.5 : 0.22);
    }), 0, 0);
    // the grass in front leans with the wind, all of it a little later than its neighbour
    for (let i = 0; i < 64; i++){ const x = i * 7.7 + sc(i, 1) * 5, h = 8 + sc(i, 2) * 12, w = Math.sin(s * 1.1 - x / 60) * 3 + 1; B.line(g, D ? ['#26364a', '#31465a'][i % 2] : ['#3f7f4c', '#569a58'][i % 2], x, H, x + w, H - h); if (wet && i % 6 === 0) B.box(g, '#ffffff', x + w, H - h - 1); }
    if (D) for (let i = 0; i < 7; i++){ const u = Math.sin(s * 0.8 + i * 2.2); if (u > 0) { g.save(); g.globalAlpha = u * 0.8; B.box(g, '#ffe9a0', 40 + sc(i, 7) * 400 + Math.sin(s * 0.4 + i) * 14, 170 + sc(i, 8) * 40 + Math.cos(s * 0.5 + i * 3) * 6, 2, 2); g.restore(); } }
  };

  // ---------- the street, from high up and from below ----------
  X.street = function (g, t, o = {}){
    const lit = o.lit == null ? 99 : o.lit;
    put(g, P.scene('street', q => {
      rect(q, down(q, 0, 210, '#10142e', '#1c2349', '#34375f', '#54496c'), 0, 0, W, 214); for (let i = 0; i < 90; i++){ q.globalAlpha = 0.3 + sc(i, 3) * 0.7; rect(q, '#cfd5f2', sc(i, 1) * W, sc(i, 2) ** 1.6 * 120, 1, 1); } q.globalAlpha = 1;
      for (let i = 0; i < 13; i++){ const x = i * 40 - 16, w = 34 + (i * 13) % 16, h = 70 + (i * 37) % 60; rect(q, down(q, 214 - h, 214, '#272a4e', '#343257'), x, 214 - h, w, h); if (i % 3 === 0){ poly(q, '#22254a', [[x - 2, 214 - h], [x + w / 2, 204 - h], [x + w + 2, 214 - h]]); rect(q, '#22254a', x + w - 9, 198 - h, 5, 12); } }
      for (let i = 0; i < 7; i++){ const x = i * 78 - 34, w = 68 + (i * 11) % 14, h = 112 + (i * 29) % 44; rect(q, down(q, 214 - h, 214, '#1b1d3c', '#26264a'), x, 214 - h, w, h); rect(q, '#30305a', x, 214 - h, w, 2); rect(q, 'rgba(255,255,255,.04)', x, 214 - h, 3, h); }
      rect(q, down(q, 204, H, '#2f3150', '#1a1b34'), 0, 206, W, 64); rect(q, '#4b4d72', 0, 206, W, 2); rect(q, '#15162c', 0, 220, W, 2); for (let i = 0; i < 40; i++) rect(q, 'rgba(180,190,230,.10)', sc(i, 5) * W, 224 + sc(i, 6) * 44, 8 + sc(i, 7) * 22, 1); vig(q, 0.5);
    }), 0, 0);
    // the windows are lit one by one here, so that they can go out one by one
    for (let i = 0, n = 0; i < 7; i++){ const x = i * 78 - 34, h = 112 + (i * 29) % 44; for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) if ((i * 5 + r * 3 + k * 7) % 5 < 2){ const X0 = x + 8 + k * 15, Y0 = 214 - h + 10 + r * 17; if (Y0 > 196) continue; const on = (n * 7) % 41 < lit; n++; B.box(g, '#10122a', X0 - 1, Y0 - 1, 9, 11); B.box(g, on ? ['#ffcf7a', '#f5b45e', '#ffe0a0'][n % 3] : '#1f2246', X0, Y0, 7, 9); if (on){ B.box(g, '#b8743c', X0 + 3, Y0, 1, 9); if (n % 4 === 0) B.disc(g, '#8a5230', X0 + 4, Y0 + 6, 2, 3); } } }
    const x = o.x == null ? 240 : o.x; if (o.lamp === false) return;
    const c = P.sprite('lamppost', 60, 150, q => { rect(q, side(q, 12, 17, '#0c0f22', '#3a4268', '#0c0f22'), 12, 14, 4.4, 134); rect(q, '#0c0f22', 8, 138, 13, 12); rect(q, '#2c3358', 9, 138, 2, 12); line(q, '#0c0f22', 3, [[14, 16], [18, 5], [30, 4], [38, 8]]); poly(q, '#0c0f22', [[29, 14], [47, 14], [43, 7], [33, 7]]); rect(q, '#fff3c0', 31, 14, 14, 2.6); }, { weave: 0 });
    g.save(); for (let i = 0; i < 5; i++){ g.globalAlpha = 0.055; B.poly(g, '#ffdf96', [[x + 14, 78], [x + 31, 78], [x + 54 + i * 15, 214], [x - 12 - i * 15, 214]]); } g.globalAlpha = 1; B.glow(g, '#ffe2a0', x + 24, 74, 34, 0.12, 4); g.restore(); B.disc(g, 'rgba(255,220,150,.16)', x + 20, 213, 70, 6); put(g, c, x - 14, 60);
    if (!calm()) for (let k = 0; k < 2; k++) B.box(g, '#fff3d0', x + 24 + Math.cos(t * (2.1 + k)) * 11, 74 + Math.sin(t * (3.1 + k)) * 6); // a moth or two
  };

  // ---------- behind the laundry ----------
  X.alley = function (g, t, o = {}){
    put(g, P.scene('alley', q => {
      rect(q, down(q, 0, 210, '#12132a', '#241d38', '#3a2838'), 0, 0, W, 214); const brick = (x, y, w, h, a, b) => { rect(q, a, x, y, w, h); for (let j = 0; j < h / 7; j++) for (let i = -1; i < w / 16; i++){ const X0 = x + i * 16 + (j % 2) * 8; if (X0 < x - 4 || X0 > x + w - 8) continue; rect(q, sc(i + j * 9, 4) > 0.5 ? b : 'rgba(255,190,170,.06)', X0, y + j * 7, 14.6, 5.8); } };
      brick(0, 0, 118, 210, '#241b30', 'rgba(90,58,74,.4)'); brick(118, 26, 362, 184, '#3a2430', 'rgba(134,76,78,.42)'); rect(q, 'rgba(12,10,26,.75)', 112, 0, 8, 210); rect(q, '#53343c', 118, 22, 362, 6);
      // the laundry's window, warm and full of drums
      rect(q, '#1b1628', 144, 88, 112, 74); rect(q, down(q, 92, 158, '#d9e8d8', '#8fb8b0'), 148, 92, 104, 66); for (let i = 0; i < 3; i++){ rect(q, '#eef4ee', 154 + i * 33, 110, 28, 48); disc(q, '#5f7f86', 168 + i * 33, 134, 10); disc(q, '#29424c', 168 + i * 33, 134, 7.6); rect(q, '#a7b8b4', 156 + i * 33, 113, 24, 5); } rect(q, 'rgba(30,40,50,.35)', 148, 92, 104, 8); glow(q, 'rgba(190,230,214,.42)', 200, 126, 96);
      // the back door, with a lamp over it
      rect(q, '#1a121c', 316, 90, 62, 122); rect(q, side(q, 320, 374, '#4c2f2c', '#6e4438', '#40262a'), 320, 94, 54, 118); for (let i = 1; i < 4; i++) rect(q, 'rgba(20,8,14,.45)', 320 + i * 13.5, 94, 1, 118); rect(q, '#120c14', 330, 116, 34, 10); rect(q, '#c9a45a', 366, 158, 3, 5); rect(q, '#6b5560', 312, 208, 70, 5); blob(q, '#2a2230', [[338, 84], [342, 76], [354, 76], [358, 84]]); rect(q, '#ffe2a4', 341, 84, 14, 2.4); glow(q, 'rgba(255,190,110,.62)', 348, 92, 92);
      rect(q, side(q, 408, 446, '#1f3336', '#35565a', '#1a2a30'), 408, 164, 38, 48); rect(q, '#48706e', 405, 160, 44, 5); line(q, '#1c1624', 3, [[286, 28], [286, 212]]); line(q, '#1c1624', 2, [[286, 60], [270, 66], [262, 86]]);
      rect(q, down(q, 210, H, '#2c2536', '#17141f'), 0, 210, W, 60); for (let i = 0; i < 90; i++) rect(q, ['rgba(255,200,130,.16)', 'rgba(180,220,214,.12)', 'rgba(150,150,200,.10)'][i % 3], (i % 3 === 0 ? 300 : i % 3 === 1 ? 150 : 0) + sc(i, 1) * (i % 3 === 2 ? 480 : 110), 213 + sc(i, 2) * 52, 6 + sc(i, 3) * 16, 1); vig(q, 0.6, 270, 130);
    }), 0, 0);
    const s = calm() ? 0 : t; for (let i = 0; i < 3; i++){ const a = s * (1.5 + i * 0.3); B.disc(g, ['#c96f6a', '#d9d2c0', '#7a9ac0'][i], 168 + i * 33 + Math.cos(a) * 3.4, 134 + Math.sin(a) * 3.4, 3); B.disc(g, '#8fa8a8', 168 + i * 33 - Math.cos(a) * 3, 134 - Math.sin(a) * 3, 2); }
    if (o.rain !== false) X.rain(g, t, { n: 110 });
  };

  // ---------- the back room ----------
  X.back = function (g, t, o = {}){
    put(g, P.scene('room', q => {
      rect(q, down(q, 0, 190, '#1c1220', '#3a1f2a', '#4a2a2c'), 0, 0, W, 190); for (let i = 0; i < 16; i++){ rect(q, 'rgba(120,62,54,.20)', i * 31 + 3, 0, 25, 118); rect(q, 'rgba(14,6,14,.5)', i * 31, 0, 1.5, 118); } rect(q, '#5b3630', 0, 118, W, 4); rect(q, down(q, 122, 186, '#39222a', '#251620'), 0, 122, W, 64); for (let i = 0; i < 12; i++) rect(q, 'rgba(110,64,58,.30)', i * 42 + 5, 128, 32, 48);
      line(q, '#2a1a24', 5, [[0, 16], [150, 16], [156, 0]]); line(q, '#5a4048', 1, [[0, 14], [150, 14]]);
      // hats on the wall, a clock, a mirror behind the bottles
      for (const [x, c] of [[34, '#2c2230'], [66, '#4c3a30']]){ rect(q, '#1a0f16', x + 9, 50, 1.5, 7); blob(q, c, [[x, 66], [x + 4, 60], [x + 5, 53], [x + 15, 52], [x + 17, 60], [x + 21, 66], [x + 10, 69]]); } disc(q, '#1a0f16', 122, 58, 13); disc(q, '#d9c49a', 122, 58, 11); line(q, '#2a1a20', 1.4, [[122, 58], [115, 58]]); line(q, '#2a1a20', 1.4, [[122, 58], [122, 50]]);
      rect(q, '#1a0f16', 332, 42, 98, 46); rect(q, down(q, 45, 85, '#6b4a48', '#3c2834'), 335, 45, 92, 40); rect(q, '#5b3630', 326, 86, 110, 5); for (let i = 0; i < 9; i++){ const c = ['#5f8a6a', '#b5703c', '#8f3f4a', '#6c86a4', '#c9a45a'][i % 5], x = 334 + i * 10.6, h = 18 + (i * 7) % 9; rect(q, c, x, 86 - h, 7, h); rect(q, c, x + 2, 80 - h, 3, 7); rect(q, 'rgba(255,240,210,.5)', x + 1, 88 - h, 1.2, h - 5); }
      rect(q, '#140b12', 440, 96, 40, 100); rect(q, side(q, 444, 480, '#4c2f2c', '#5c3934'), 444, 100, 36, 96); rect(q, '#0c070c', 452, 118, 24, 8);
      rect(q, down(q, 186, H, '#38222a', '#170d16'), 0, 186, W, 84); for (let i = 0; i < 12; i++) line(q, 'rgba(10,4,10,.5)', 1, [[240 + (i - 6) * 30, 186], [240 + (i - 6) * 74, H]]);
      glow(q, 'rgba(255,176,96,.55)', 240, 100, 200); vig(q, 0.78, 240, 120);
    }), 0, 0);
    // the lamp over the table: its light has an edge, and leaves the corners alone
    const s = calm() || o.still ? 0 : Math.sin(t * 0.7) * 3, x = 240 + s; B.line(g, '#0f0810', 240, 0, x, 26, 1); g.save(); for (let i = 0; i < 5; i++){ g.globalAlpha = 0.045; B.poly(g, '#ffcf8a', [[x - 20, 42], [x + 20, 42], [x + 104 + i * 14, 214], [x - 104 - i * 14, 214]]); } g.restore(); B.poly(g, '#1c3a30', [[x - 26, 42], [x + 26, 42], [x + 12, 27], [x - 12, 27]]); B.poly(g, '#2f5f4c', [[x - 22, 41], [x - 6, 41], [x - 4, 28], [x - 10, 28]]); B.box(g, '#fff0c0', x - 18, 42, 37, 2); X.dust(g, t, 170, 50, 140, 130, 12, '#ffd9a0');
  };
  // light without rings in it, and a soft dark round the edge of a picture (over the steps that monkey-art.js draws them with)
  const steps = X.B.glow; X.B.glow = function (g, c, x, y, r, a = 0.1, n = 4, sq = 1){ const m = /^#(..)(..)(..)$/.exec(c); if (!m || r < 1 || !g.createRadialGradient) return steps(g, c, x, y, r, a, n, sq); const rgb = m.slice(1).map(v => parseInt(v, 16)).join(), top = 1 - (1 - a) ** n; g.save(); g.translate(x, y); g.scale(1, sq); const l = g.createRadialGradient(0, 0, 0, 0, 0, r); for (let i = 0; i <= 5; i++) l.addColorStop(i / 5, 'rgba(' + rgb + ',' + (top * (1 - i / 5) ** 1.5).toFixed(3) + ')'); g.fillStyle = l; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };
  X.vignette = g => g.drawImage(X.keep('vig5', W, H, q => { const l = q.createRadialGradient(240, 118, 130, 240, 118, 330); l.addColorStop(0, 'rgba(10,5,20,0)'); l.addColorStop(0.5, 'rgba(10,5,20,.24)'); l.addColorStop(1, 'rgba(10,5,20,.66)'); q.fillStyle = l; q.fillRect(0, 0, W, H); }), 0, 0);
  root.ZooMonkPaint = P;
})(typeof self !== 'undefined' ? self : this);
