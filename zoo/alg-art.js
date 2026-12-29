// The country the zoo lies in: Algeria, as it is lived in. The hand for its tiles, painted friezes, woven rugs, jars and lanterns, and
// the drawings of places that are made of them. Loaded after world-places.js, whose lists (W.STAND, W.small, W.GROUND) it fills in.
// window.ZooAlg (also W.alg):
//   khatam(g, x, y, r, c)            the eight-pointed star of two squares
//   tile(g, x, y, s, k, p)           one wall tile, s units wide; k: 0 star, 1 flower, 2 diamonds, 3 quarter rings; p: {bg, a, b, c}
//   dado(g, x, y, w, h, s, p)        a wall of them
//   frieze(g, x, y, w, h, k, p)      a painted band of Kabyle triangles and lozenges; k: 0 to 2; p: {bg, a, b}
//   rug(g, x, y, w, h, p)            a flat-woven rug
//   arch(x, base, y, r)              a horseshoe arch as a path: foot at base, its round at y with radius r
//   jar, lantern, tea, sweets, palm  small things, their foot at 0, 0
// Sources and what a native speaker should look at: the notes of the job (zoo update 4.31). Nothing here is writing.
(function (root){
  'use strict';
  const W = root.ZooWorldArt, C = root.ZooCrisp, A = root.ZooArt, P = root.ZooPlacesArt; if (!W || !W.STAND) return;
  const T = 16, TAU = Math.PI * 2, { mix, dark, light, ell, lin, glow, shadow, stroke, solid, rr, box, poly, puffs, heart, flower, tuft, star, spark } = W.kit, rngOf = A.kit.rngOf;
  const K = {}, at = (g, x, y, f) => { g.save(); g.translate(x, y); f(g); g.restore(); };
  // the colours: lime wash, the blues and greens of the tiles, the clay, red and black of the pots, brass, indigo
  const INK = K.INK = { lime: '#fbf7ee', limeLo: '#dfe0ea', blue: '#2f6fb5', sea: '#4aa3cf', green: '#3f9d78', sun: '#f2b83f', clay: '#c96f4a', red: '#b8402f', black: '#43302f', cream: '#f6e7c9', brass: '#e3ad45', indigo: '#3b4a94', door: '#3f7fb8', sand: '#eccb92' };
  const ZEL = K.ZEL = { bg: '#fdfaf2', a: INK.blue, b: INK.green, c: INK.sun }, KAB = K.KAB = { bg: '#f6e7c9', a: INK.red, b: INK.black };

  K.khatam = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++){ const a = i * Math.PI / 8, q = i % 2 ? r * 0.765 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
  const quad = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.closePath(); g.fill(); };
  K.lozenge = quad;
  K.tile = function (g, x, y, s, k = 0, p = ZEL){
    const m = s / 2, X = x + m, Y = y + m; g.fillStyle = p.bg; g.fillRect(x, y, s + 0.05, s + 0.05); g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
    if (k === 0){ K.khatam(g, X, Y, m * 0.94, p.a); K.khatam(g, X, Y, m * 0.56, p.bg); ell(g, X, Y, m * 0.3, m * 0.3, p.c); for (const [a, b] of [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]) quad(g, a, b, m * 0.42, m * 0.42, p.b); }
    else if (k === 1){ for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) ell(g, X + a * m * 0.46, Y + b * m * 0.46, a ? m * 0.42 : m * 0.24, a ? m * 0.24 : m * 0.42, p.a); ell(g, X, Y, m * 0.26, m * 0.26, p.c); for (const [a, b] of [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]) ell(g, a, b, m * 0.44, m * 0.44, p.b); }
    else if (k === 2){ quad(g, X, Y, m * 0.98, m * 0.98, p.a); quad(g, X, Y, m * 0.62, m * 0.62, p.bg); quad(g, X, Y, m * 0.34, m * 0.34, p.b); }
    else { for (const [a, b] of [[x, y], [x + s, y + s]]){ ell(g, a, b, s * 0.82, s * 0.82, p.a); ell(g, a, b, s * 0.56, s * 0.56, p.bg); ell(g, a, b, s * 0.3, s * 0.3, p.b); } }
    g.restore();
  };
  K.dado = function (g, x, y, w, h, s = 6, p = ZEL, k = 0){ g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) K.tile(g, x + i * s, y + j * s, s, typeof k === 'function' ? k(i, j) : k, p); g.restore(); };
  K.frieze = function (g, x, y, w, h, k = 0, p = KAB){
    g.fillStyle = p.bg; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const u = h, n = Math.ceil(w / u) + 1, tri = (a, b, c, d, e, f, q) => { g.fillStyle = q; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fill(); };
    for (let i = 0; i < n; i++){ const X = x + i * u; if (k === 0){ tri(X, y + h, X + u / 2, y + h * 0.12, X + u, y + h, p.a); tri(X + u * 0.28, y + h, X + u / 2, y + h * 0.56, X + u * 0.72, y + h, p.bg); tri(X - u * 0.24, y, X, y + h * 0.42, X + u * 0.24, y, p.b); }
      else if (k === 1){ quad(g, X + u / 2, y + h / 2, u * 0.46, h * 0.46, i % 2 ? p.a : p.b); quad(g, X + u / 2, y + h / 2, u * 0.24, h * 0.24, p.bg); quad(g, X, y + h / 2, u * 0.1, h * 0.12, p.a); }
      else { tri(X, y, X + u, y, X + u / 2, y + h / 2, p.a); tri(X, y + h, X + u, y + h, X + u / 2, y + h / 2, p.b); } }
    g.restore(); g.fillStyle = p.b; g.fillRect(x, y, w, 0.5); g.fillRect(x, y + h - 0.5, w, 0.5);
  };
  // a flat-woven rug: bands of lozenges between plain stripes, a fringe at both ends
  K.rug = function (g, x, y, w, h, p = { bg: '#b8402f', a: '#f6e7c9', b: '#43302f', c: '#e3ad45', d: '#3f7f8f' }){
    stroke(g, '#e9d9b8', 0.6, () => { for (let k = y + 1; k < y + h; k += 1.6) for (const [a, d] of [[x, -2], [x + w, 2]]){ g.moveTo(a, k); g.lineTo(a + d, k); } });
    box(g, x, y, w, h, 0.4, p.bg, 0.5, () => { for (const X of [x + 2.4, x + w - 3.4]){ g.fillStyle = p.a; g.fillRect(X, y, 1, h); } for (const [X, c] of [[x + 4.6, p.d], [x + w - 7.6, p.d]]){ g.fillStyle = c; g.fillRect(X, y, 3, h); for (let j = y + 1.4; j < y + h; j += 3) quad(g, X + 1.5, j, 1, 1.1, p.a); }
      const m = x + 9, W0 = w - 18, r = Math.min(h * 0.36, W0 / 6), n = Math.max(1, Math.round(W0 / (r * 2.2))); for (let i = 0; i < n; i++){ const X = m + W0 * (i + 0.5) / n, Y = y + h / 2; quad(g, X, Y, r, h * 0.42, p.b); quad(g, X, Y, r * 0.74, h * 0.31, p.a); quad(g, X, Y, r * 0.48, h * 0.2, i % 2 ? p.c : p.d); quad(g, X, Y, r * 0.2, h * 0.09, p.b); } for (let i = 0; i <= n; i++) for (const [Y, s] of [[y, 1], [y + h, -1]]){ const X = m + W0 * i / n; g.fillStyle = p.c; g.beginPath(); g.moveTo(X - 2.6, Y); g.lineTo(X, Y + s * 3); g.lineTo(X + 2.6, Y); g.fill(); } });
  };
  K.arch = (x, base, y, r) => g => { const a = 0.6; g.moveTo(x - r * Math.cos(a), base); g.lineTo(x - r * Math.cos(a), y + r * Math.sin(a)); g.arc(x, y, r, Math.PI - a, a, false); g.lineTo(x + r * Math.cos(a), base); };

  // ---------- small things, their foot at 0, 0 ----------
  K.jar = function (g, s = 1, k = 0){ at(g, 0, 0, () => { g.scale(s, s); shadow(g, 0, 0, 6, 2); const c = k % 2 ? '#d98a5f' : '#efdcb6', body = () => { g.moveTo(-2.4, -13); g.quadraticCurveTo(-2, -11, -5.4, -8.4); g.quadraticCurveTo(-7.6, -4, -3, 0); g.lineTo(3, 0); g.quadraticCurveTo(7.6, -4, 5.4, -8.4); g.quadraticCurveTo(2, -11, 2.4, -13); };
    for (const q of [-1, 1]) stroke(g, dark(c, 0.4), 1.5, () => { g.moveTo(q * 2.4, -12); g.quadraticCurveTo(q * 7.4, -12.4, q * 5.4, -8); }); solid(g, body, c, dark(c, 0.5), 0.6, () => { K.frieze(g, -8, -8.2, 16, 3.2, k % 3, { bg: c, a: INK.red, b: INK.black }); g.fillStyle = INK.red; g.fillRect(-8, -3.8, 16, 0.8); g.fillStyle = 'rgba(255,255,240,0.35)'; g.fillRect(-4.6, -11, 1.4, 9); }); box(g, -3.2, -14, 6.4, 1.8, 0.8, c, 0.5); }); };
  // a brass lantern with coloured glass: hangs from 0, 0
  K.lantern = function (g, s = 1, c = '#ffcf6b'){ at(g, 0, 0, () => { g.scale(s, s); stroke(g, '#8a642c', 0.6, () => { g.moveTo(0, 0); g.lineTo(0, 2); }); solid(g, () => { g.moveTo(-2.4, 4.6); g.quadraticCurveTo(-1.6, 2.4, 0, 1.6); g.quadraticCurveTo(1.6, 2.4, 2.4, 4.6); }, INK.brass, '#8a642c', 0.4); solid(g, poly([[-2.6, 4.6], [2.6, 4.6], [3.4, 7], [2.2, 10.4], [-2.2, 10.4], [-3.4, 7]]), c, '#8a642c', 0.5, () => { ell(g, 0, 7.4, 1.5, 2, '#fff8d8'); g.fillStyle = '#8a642c'; g.fillRect(-1.4, 4, 0.4, 7); g.fillRect(1, 4, 0.4, 7); }); box(g, -2.6, 10.2, 5.2, 1.1, 0.4, INK.brass, 0.35); ell(g, 0, 12, 0.7, 0.8, INK.brass); }); };
  // a low round table with the tea on it
  K.tea = function (g){ shadow(g, 0, 0.6, 13, 4); for (const x of [-7, 7]) box(g, x - 1, -5, 2, 5, 0.6, '#a86a3e', 0.5); solid(g, () => g.ellipse(0, -5.6, 12, 4.8, 0, 0, TAU), '#a86a3e', '#5d3726', 0.7); ell(g, 0, -6.6, 11.4, 4.4, '#c98a55'); solid(g, () => g.ellipse(0, -7, 8.4, 3.2, 0, 0, TAU), '#f0c768', '#9a6c28', 0.5); stroke(g, '#c9953c', 0.4, () => g.ellipse(0, -7, 6, 2.1, 0, 0, TAU));
    at(g, -1.6, -7.4, () => { stroke(g, '#7d8496', 1.2, () => { g.moveTo(2.6, -3); g.quadraticCurveTo(5.4, -3.4, 5.6, -6.4); g.moveTo(-2.6, -5.4); g.quadraticCurveTo(-5.4, -4.6, -2.8, -1.6); }); solid(g, () => { g.moveTo(-3, 0); g.quadraticCurveTo(-3.8, -4, -1.6, -6); g.lineTo(1.6, -6); g.quadraticCurveTo(3.8, -4, 3, 0); }, lin(g, -3, 0, 3, 0, '#f3f6fb', '#c9d0de', '#98a1b5'), '#5d6478', 0.5); solid(g, () => { g.moveTo(-1.8, -6); g.quadraticCurveTo(0, -8.8, 1.8, -6); }, '#dfe5ee', '#5d6478', 0.4); ell(g, 0, -8.4, 0.7, 0.7, INK.brass); });
    for (const [x, y] of [[4.4, -6.4], [6.6, -7.4], [2.4, -5]]){ box(g, x - 1, y - 2.8, 2, 2.8, 0.4, '#d3f0e2', 0.35, () => { g.fillStyle = '#c98f3c'; g.fillRect(x - 1, y - 1.9, 2, 2); }); ell(g, x, y - 2.8, 0.7, 0.5, '#67b36a'); } };
  // a round tray of sweets: diamonds, crescents, squares
  K.sweets = function (g){ shadow(g, 0, 0.6, 9, 3); solid(g, () => g.ellipse(0, -1.6, 9, 3.8, 0, 0, TAU), '#f0c768', '#9a6c28', 0.6); ell(g, 0, -2, 7.6, 2.9, '#fbe3a4'); for (const [x, y, k] of [[-4.6, -2.4, 0], [-1.6, -1, 1], [1.8, -2.8, 0], [4.8, -1.8, 2], [-1.4, -3.8, 2], [2.4, -0.8, 1]]){ if (k === 0){ quad(g, x, y - 0.6, 2.2, 1.5, '#9a5a2c'); quad(g, x, y - 1, 1.9, 1.2, '#e0a052'); ell(g, x, y - 1, 0.5, 0.4, '#fff3d8'); } else if (k === 1) box(g, x - 1.5, y - 1.8, 3, 1.9, 0.4, '#c9813f', 0.4, () => { g.fillStyle = '#6b3a24'; g.fillRect(x - 1.5, y - 1.1, 3, 0.6); }); else { ell(g, x, y - 0.8, 1.9, 1.3, '#cdb9a0'); ell(g, x, y - 1, 1.6, 1.1, '#fffaf0'); ell(g, x + 0.2, y - 0.3, 0.9, 0.5, '#fbe3a4'); } } };
  // a date palm: a slim trunk with its old leaf feet, a wide crown, bunches of dates in season. h: how tall
  K.palm = function (g, h = 40, ripe = true, snow = false){
    const c = '#b98657', bend = y => Math.sin(y / h * 1.5) * 2.4; for (let y = 0; y < h; y += 2.6){ const w = 2.5 - y / h * 0.6; box(g, bend(y) - w, -y - 3, w * 2, 3.3, 0.9, (y / 2.6 | 0) % 2 ? c : light(c, 0.16), 0.55); }
    const X = bend(h), Y = -h - 2; const frond = (a, l, c0) => at(g, X, Y, () => { if (Math.cos(a) < 0){ g.scale(-1, 1); a = Math.PI - a; } g.rotate(a); solid(g, () => { g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -5.6, l, 4.4); for (let k = 6; k > 0; k--){ const u = k / 7; g.lineTo(l * (u + 0.03), 4.8 * u * u + 2.6 - 3.2 * (1 - u)); g.lineTo(l * (u - 0.05), -4.4 * Math.sin(u * 2.4) + 3 * u); } }, c0, '#2c6a4c', 0.55); stroke(g, '#a9dc92', 0.5, () => { g.moveTo(0, -0.4); g.quadraticCurveTo(l * 0.5, -4.6, l * 0.95, 3.6); }); });
    for (const a of [0.55, Math.PI - 0.55]) frond(a, 15, '#3f9362'); for (const a of [0.12, Math.PI - 0.12, -0.7, Math.PI + 0.7]) frond(a, 18, '#4fa86c'); if (ripe) for (const [x, y, q] of [[-3.6, 3, 1], [3.4, 3.4, 1], [0.4, 4.6, 0.9]]) at(g, X + x, Y + y, () => { stroke(g, '#e9a63c', 0.7, () => { g.moveTo(-x * 0.7, -y * 0.8); g.quadraticCurveTo(0, -2.6, 0, 0); }); for (const [a, b] of [[-1.3, 0.6], [1.3, 0.4], [0, 1.6], [-0.9, 2.9], [1, 2.8], [0, 4.2]]) { ell(g, a * q, b * q, 1.15, 1.35, '#7d4420'); ell(g, a * q - 0.1, b * q - 0.15, 0.9, 1.1, '#d98a35'); } }); for (const a of [-0.32, Math.PI + 0.32, -1.25, -1.85]) frond(a, 15, '#63bb78'); if (snow) ell(g, X, Y - 4, 6, 2, '#ffffff');
  };

  // ---------- trees ----------
  // Six kinds that grow there. In the yard: a bitter orange with a limewashed trunk, an olive, an almond. In the forest: Atlas cedars and cork oaks.
  const CROWN = { orange: '#4f9e5c', olive: '#a5c08e', cork: '#69a656' }, leaf = c => ({ line: dark(c, 0.5), dark: dark(c, 0.22), base: c, lit: light(c, 0.24), glow: light(c, 0.5) });
  const HEAD = [[[16, 4, 11.4], [7.4, 9.6, 8.4], [24.6, 9.6, 8.4], [16, 13.4, 9.6]], [[15, 6, 9.6], [6, 11, 7.6], [25, 9, 8.4], [11, 14.6, 6.6], [21, 14.8, 6.8], [22, 0.6, 6]], [[13, 3, 10], [22, 6, 9.6], [7, 11, 7.8], [16, 13, 9], [26, 13, 6.6]]];
  const trunk = (g, x, y, h, w, c, lime) => solid(g, () => { g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.8, y + h * 0.6, x - w * 1.8, y + h); g.quadraticCurveTo(x, y + h + 1.2, x + w * 1.8, y + h); g.quadraticCurveTo(x + w * 0.8, y + h * 0.6, x + w, y); }, lin(g, x - w, 0, x + w, 0, light(c, 0.2), c, dark(c, 0.25)), dark(c, 0.5), 0.7, () => { if (lime){ g.fillStyle = lime; g.fillRect(x - w * 2, y + h * 0.42, w * 4, h); g.fillStyle = 'rgba(90,100,140,0.16)'; g.fillRect(x + w * 0.4, y + h * 0.42, w * 2, h); } });
  const fruit = (g, L, n, seed, r, c) => { const R = rngOf(seed); for (let k = 0; k < n; k++){ const [x, y, q] = L[(k + 1) % L.length], a = 0.3 + R() * 2.6, X = x + Math.cos(a) * q * 0.6, Y = y + Math.sin(a) * q * 0.55; ell(g, X, Y, r + 0.3, r + 0.3, dark(c, 0.36)); ell(g, X - 0.1, Y - 0.15, r, r, c); ell(g, X - r * 0.35, Y - r * 0.4, r * 0.32, r * 0.28, '#fff8e8'); } };
  const bloom = (g, L, n, seed, c, eye) => { const R = rngOf(seed); for (let k = 0; k < n; k++){ const [x, y, q] = L[k % L.length], a = R() * TAU; flower(g, x + Math.cos(a) * q * 0.62, y + Math.sin(a) * q * 0.6, 1.5, c, eye); } };
  W.tree = (season, i = 0) => C.kept('tree:' + season + (i % 3), 40, 48, g => {
    const S = W.season(season), k = i % 3, L = HEAD[k]; g.translate(4, 14);
    if (k === 0){ trunk(g, 16, 16, 13.4, 2.2, '#a3724d', '#f4f1e8'); puffs(g, L, leaf(CROWN.orange), 0.9, S.snow); if (season === 'spring') bloom(g, L, 11, 11, '#fffdf4', '#ffd76a'); if (season !== 'summer') fruit(g, L, season === 'winter' ? 9 : 5, 21, 1.7, season === 'autumn' ? '#e6c25a' : '#ff9a3c'); }
    else if (k === 1){ const c = '#9b8672'; for (const [a, b, w] of [[13, 10.4, 1.9], [18.6, 21, 1.7]]) stroke(g, dark(c, 0.5), w * 2 + 1.2, () => { g.moveTo(16, 28); g.quadraticCurveTo(14 + (a > 15) * 3, 20, b, 12); }); trunk(g, 16, 19, 10.4, 2.6, c); for (const [a, b] of [[13, 10.4], [18.6, 21]]) stroke(g, c, 2.6, () => { g.moveTo(16, 27); g.quadraticCurveTo(14 + (a > 15) * 3, 20, b, 12); }); puffs(g, L, leaf(CROWN.olive), 0.9, S.snow); const R = rngOf(5); for (let n = 0; n < 22; n++){ const [x, y, q] = L[n % L.length], a = R() * TAU; ell(g, x + Math.cos(a) * q * 0.7, y + Math.sin(a) * q * 0.62, 1.5, 0.5, n % 2 ? '#d5dfc4' : '#7f9a76', a); } if (season === 'autumn' || season === 'winter') fruit(g, L, 9, 31, 0.95, season === 'autumn' ? '#7e9a48' : '#5a4568'); }
    else { trunk(g, 16, 16, 13.4, 2.4, '#8f6a55'); puffs(g, L, season === 'spring' ? leaf('#fbc3d6') : season === 'autumn' ? leaf('#eeb253') : season === 'winter' ? S.crowns[2] : leaf('#7fc06a'), 0.9, S.snow); if (season === 'spring') bloom(g, L, 13, 13, '#fff6fa', '#e86f98'); else if (season === 'summer') fruit(g, L, 6, 41, 1.1, '#c9d59a'); }
  });
  // an Atlas cedar: flat blue-green shelves with the trunk showing between them
  W.fir = (season, i = 0) => C.kept('fir:' + season + (i % 2), 40, 56, g => {
    const S = W.season(season), c = i % 2 ? '#4f9488' : '#5a9a80', p = leaf(c), s = i % 2 ? 0.92 : 1; g.translate(20, 52); g.scale(s, s); trunk(g, 0, -46, 46, 1.7, '#8c6850');
    for (const [y, w, h, o] of [[-9, 16.4, 6, 0], [-18, 13.4, 6, 1.6], [-26.4, 11.4, 5.6, -1.4], [-34, 8.6, 5.2, 1], [-41, 5.4, 5.4, 0]]){ const shelf = () => { g.moveTo(o - w, y + 1); g.quadraticCurveTo(o - w * 0.9, y - h * 0.5, o - w * 0.36, y - h * 0.72); g.quadraticCurveTo(o, y - h * 1.3, o + w * 0.36, y - h * 0.72); g.quadraticCurveTo(o + w * 0.9, y - h * 0.5, o + w, y + 1); for (let k = 0; k < 5; k++){ const x = o + w - (k + 1) * w * 0.4; g.quadraticCurveTo(x + w * 0.2, y + 3.4, x, y + 1); } };
      solid(g, shelf, p.base, p.line, 0.8, () => { ell(g, o - w * 0.3, y - h * 0.5, w * 0.6, h * 0.34, p.lit); ell(g, o - w * 0.42, y - h * 0.62, w * 0.26, h * 0.16, p.glow); g.fillStyle = 'rgba(30,50,90,0.18)'; g.fillRect(o - w, y, w * 2, 4); if (S.snow){ ell(g, o, y - h * 0.62, w * 0.86, h * 0.42, '#d8e6f4'); ell(g, o - 0.4, y - h * 0.72, w * 0.82, h * 0.38, '#ffffff'); } }); if (!S.snow && y > -30) for (const x of [-0.5, 0.42]) box(g, o + x * w - 0.8, y - h * 0.9, 1.6, 2.4, 0.7, '#c9a877', 0.35); }
  });
  // a cork oak: a wide dark crown, and a trunk that has given its bark, red below and grey above
  W.cork = (season, i = 0) => C.kept('cork:' + season + (i % 2), 40, 48, g => {
    const S = W.season(season), L = HEAD[i % 2 ? 2 : 0].map(([x, y, r]) => [x, y + 1.6, r]); g.translate(4, 14); trunk(g, 16, 14, 15.4, 3, '#8f867c'); solid(g, () => { g.moveTo(13, 19.4); g.quadraticCurveTo(13.4, 25, 10.8, 29.2); g.quadraticCurveTo(16, 30.6, 21.2, 29.2); g.quadraticCurveTo(18.6, 25, 19, 19.4); }, lin(g, 11, 0, 21, 0, '#d98a62', '#c4623f', '#9a4730'), null, 0, () => stroke(g, '#8f4029', 0.5, () => { g.moveTo(15, 20); g.lineTo(14, 29); g.moveTo(17.4, 21); g.lineTo(18, 28); })); g.fillStyle = '#6f6860'; g.fillRect(12.8, 18.8, 6.4, 1);
    puffs(g, L, leaf(CROWN.cork), 0.9, S.snow); if (season === 'autumn' || season === 'winter') fruit(g, L, 6, 51, 1, '#b9834a');
  });
  // bushes: oleander, rosemary, broom
  W.bush = (season, i = 0) => C.kept('bush:' + season + (i % 3), 24, 20, g => {
    const S = W.season(season), k = i % 3; g.translate(4, 2); puffs(g, [[8, 7.5, 6.4], [2.6, 10.4, 4.2], [13.4, 10.4, 4.2], [8, 12, 4.4]], leaf(['#5fa866', '#7fa68c', '#6fb05c'][k]), 0.8, S.snow); const c = ['#ff86a8', '#a99cec', '#ffd23f'][k];
    for (const [x, y] of [[4, 8], [9.5, 5], [13, 10], [7, 11.5]]) if (S.snow){ if (k === 1) ell(g, x, y + 2, 1, 1, c); else { ell(g, x, y + 2, 1.1, 1.1, '#e2576c'); ell(g, x - 0.3, y + 1.7, 0.3, 0.3, '#fff'); } } else if (k === 1) for (const d of [-1, 0, 1]) ell(g, x + d * 1.3, y - Math.abs(d) * 0.8, 0.7, 1.1, c); else flower(g, x, y, k ? 1.6 : 2, c, k ? '#fff0a8' : '#fff0f5');
  });

  root.ZooAlg = W.alg = K;
})(typeof self !== 'undefined' ? self : this);
