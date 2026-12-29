// The storybook look of the world, part one: the brushes everything outdoors is drawn with, the colours of the seasons, the
// ground of a place from its map, and the yard (house, trees, fence, the hills behind it). All in units of the yard, at the
// screen's real resolution (zoo/crisp.js). Soft round shapes in three or four tones with a darker line of the same colour.
//   window.ZooWorldArt: kit (the brushes), season(s) (colours), base(id, season, fest) (a place's whole ground),
//   house({roof, wall, door, trim, shutter, season, lit}) (the house from outside), tree, bush, stand(k, ...), yardThings
(function (root){
  'use strict';
  const C = root.ZooCrisp, PL = root.ZooPlaces, A = root.ZooArt, T = A.T, TAU = Math.PI * 2, rngOf = A.kit.rngOf;
  const W = { TOP: 72, BOT: 92 }; // units of country drawn above and below every outdoor map

  // ---------- brushes ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
  const dark = (c, k = 0.3) => mix(c, '#3a2a55', k), light = (c, k = 0.35) => mix(c, '#fffdf0', k); // shade leans violet, light leans warm
  const ell = (g, x, y, rx, ry, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); g.fill(); };
  const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  const glow = (g, x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r), v = rgb(c).join(); q.addColorStop(0, `rgba(${v},${a})`); q.addColorStop(0.45, `rgba(${v},${a * 0.45})`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const shadow = (g, x, y, rx, ry = rx * 0.32, a = 0.24) => { ell(g, x, y, rx * 0.88, ry * 0.88, 'rgba(38,44,74,0.28)'); };
  const stroke = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(g); g.stroke(); };
  // a shape: its line behind it, its fill, and `inside` painted within its edge
  function solid(g, path, fill, line, lw = 0.8, inside){
    if (line){ g.strokeStyle = line; g.lineWidth = lw * 2; g.lineJoin = g.lineCap = 'round'; g.beginPath(); path(g); g.closePath(); g.stroke(); }
    g.fillStyle = fill; g.beginPath(); path(g); g.closePath(); g.fill();
    if (inside){ g.save(); g.beginPath(); path(g); g.closePath(); g.clip(); inside(g); g.restore(); }
  }
  const rr = (x, y, w, h, r) => g => { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); };
  const box = (g, x, y, w, h, r, c, lw = 0.7, inside) => solid(g, rr(x, y, w, h, r), c, dark(c, 0.42), lw, inside);
  const poly = pts => g => pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  // leaves, wool, clouds: round puffs with one line round them all. p: {line, dark, base, lit, glow}
  function puffs(g, list, p, lw = 0.9, snow){
    lw *= 0.85; const all = r => { g.beginPath(); for (const [x, y, q] of list){ g.moveTo(x + q + r, y); g.arc(x, y, q + r, 0, TAU); } };
    g.fillStyle = p.line; all(lw); g.fill(); g.fillStyle = p.dark; all(0); g.fill(); g.save(); all(0); g.clip();
    for (const [x, y, r] of list) ell(g, x - r * 0.1, y - r * 0.2, r * 0.94, r * 0.88, p.base);
    for (const [x, y, r] of list) ell(g, x - r * 0.24, y - r * 0.36, r * 0.64, r * 0.56, p.lit);
    for (const [x, y, r] of list) ell(g, x - r * 0.36, y - r * 0.5, r * 0.3, r * 0.22, p.glow, -0.5);
    if (snow) for (const [x, y, r] of list){ ell(g, x, y - r * 0.52, r * 1.02, r * 0.62, '#cfe0f0'); ell(g, x - r * 0.05, y - r * 0.62, r, r * 0.6, '#ffffff'); }
    g.restore();
  }
  const heart = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.5, y, x - s * 0.9, y - s * 1.05, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.9, y - s * 1.05, x + s * 1.5, y, x, y + s); g.fill(); };
  const flower = (g, x, y, r, c, eye = '#ffd76a', n = 5) => { for (let i = 0; i < n; i++){ const a = i / n * TAU - 1.57; ell(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.46, c, a); } ell(g, x, y, r * 0.36, r * 0.36, eye); };
  const tuft = (g, x, y, s, c) => stroke(g, c, 0.55 * s, () => { for (const [a, h] of [[-1.5, 2], [-0.3, 3.1], [1.3, 2.3]]){ g.moveTo(x + a * 0.4 * s, y); g.quadraticCurveTo(x + a * 0.5 * s, y - h * 0.6 * s, x + a * s, y - h * s); } });
  const star = (g, x, y, r, c, n = 5, in_ = 0.45) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++){ const a = i / n * Math.PI - 1.57, q = i % 2 ? r * in_ : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
  const spark = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
  W.kit = { mix, dark, light, ell, lin, glow, shadow, stroke, solid, rr, box, poly, puffs, heart, flower, tuft, star, spark, rgb, TAU };

  // things that move, each a few pictures on the pixel grid: a sparkle, a ring on the water, a jet of water (i: 0 to 9)
  W.twinkle = (g, x, y, r, c) => { const q = Math.round(r * 2); if (q > 0) C.stamp(g, 'tw' + q + c, x, y, q + 3, q + 3, (q + 3) / 2, (q + 3) / 2, h => spark(h, 0.25, 0.25, q / 2 + 0.3, c)); };
  W.ring = (g, x, y, p) => { const q = Math.max(0, Math.min(8, Math.round(p * 8))); C.stamp(g, 'ring' + q, x, y, 24, 12, 12, 6, h => stroke(h, '#ffffff', 0.5, () => h.ellipse(0, 0, 1 + q * 1.3, 0.6 + q * 0.6, 0, 0, TAU))); };
  W.spray = (g, x, y, k, i, wide = 9.5, drop = 8) => C.stamp(g, ['spray', k, i, wide, drop].join('|'), x, y, 44, 48, 22, 32, h => { h.globalAlpha = 0.8; stroke(h, '#d6f4ff', 0.6, () => { for (const s of [-1, -0.5, 0.5, 1]){ h.moveTo(0, -4); h.quadraticCurveTo(s * wide * 0.66 * k, -4 - 11 * k, s * wide * k, drop); } }); h.globalAlpha = 1; h.fillStyle = '#ffffff'; for (let n = 0; n < 12; n++){ const p = (n / 12 + i / 10) % 1, s = [-1, -0.5, 0.5, 1][n % 4], q = 1 - p, bx = 2 * q * p * s * wide * 0.66 * k + p * p * s * wide * k, by = q * q * -4 + 2 * q * p * (-4 - 11 * k) + p * p * drop; h.fillRect(Math.round(bx * 2) / 2 - 0.5, Math.round(by * 2) / 2 - 0.5, 1, 1); } });

  // ---------- the colours of a season ----------
  const leaf = (base, line) => ({ line: line || dark(base, 0.5), dark: dark(base, 0.22), base, lit: light(base, 0.24), glow: light(base, 0.55) });
  const YEAR = {
    spring: { grass: '#9bdc86', hi: '#bdee9f', lo: '#80c976', blade: '#5fae62', bloom: ['#ffffff', '#ffb3cf', '#ffe07a', '#c9b3ff'], many: 1.5, crowns: ['#f7a8c6', '#fbbcd2', '#8fd47c'].map(c => leaf(c)), bush: leaf('#7ccb70'), fir: leaf('#4fa877'), path: ['#f3dfb4', '#fff0cf', '#cfae78'], dots: '#ffffff', far: ['#a9dfb0', '#8fd19c'] },
    summer: { grass: '#8bd077', hi: '#a9e08c', lo: '#70bd68', blade: '#4c9f57', bloom: ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'], many: 1, crowns: ['#58b765', '#6cc56a', '#4aaa66'].map(c => leaf(c)), bush: leaf('#57b565'), fir: leaf('#3f9b6c'), path: ['#f0d8a6', '#fdebc4', '#caa56c'], dots: '#ff6f86', far: ['#8fd3a0', '#79c48d'] },
    autumn: { grass: '#cdc974', hi: '#e2dc90', lo: '#b3b05f', blade: '#94934a', bloom: ['#fff1c9', '#f2a65a', '#e58a6b', '#ffffff'], many: 0.6, crowns: ['#ef9a4a', '#f4bd55', '#de7450'].map(c => leaf(c)), bush: leaf('#d49a52'), fir: leaf('#5d9a68'), path: ['#ecd3a2', '#f8e4bd', '#c09b64'], dots: '#c8483e', far: ['#e0c98a', '#d6b174'] },
    winter: { grass: '#eaf3fb', hi: '#ffffff', lo: '#d3e2f1', blade: '#b9cfe4', bloom: ['#ffffff', '#dcebf8', '#cfe2f5', '#ffffff'], many: 0.5, crowns: ['#7fb3ad', '#8abdb4', '#74a7ab'].map(c => leaf(c)), bush: leaf('#82b5a9'), fir: leaf('#5f9f94'), path: ['#e6dccd', '#f4ede2', '#c4b5a2'], dots: '#e2576c', far: ['#dfeaf5', '#cfdeed'], snow: 1 },
  };
  W.season = s => YEAR[s] || YEAR.summer;

  // ---------- soft ground from square tiles ----------
  // The border of all tiles for which on(x, y) holds, as closed lines through the middles of the tiles' sides: corners come out
  // round and a little uneven. grow moves the line outwards (units). It goes on past the edge of the map as the edge has it.
  W.edge = function (m, on, grow = 0, wob = 1.1, seed = 3, soft = 0){
    const P = 6, is = (x, y) => on(Math.max(0, Math.min(m.w - 1, x)), Math.max(0, Math.min(m.h - 1, y))) && x >= -P && y >= -P && x < m.w + P && y < m.h + P, from = new Map(), R = rngOf(seed);
    const add = (x0, y0, x1, y1, nx, ny) => { const k = x0 + ',' + y0; if (!from.has(k)) from.set(k, []); from.get(k).push({ x0, y0, x1, y1, nx, ny }); };
    for (let y = -P; y < m.h + P; y++) for (let x = -P; x < m.w + P; x++) if (is(x, y)){ if (!is(x, y - 1)) add(x, y, x + 1, y, 0, -1); if (!is(x + 1, y)) add(x + 1, y, x + 1, y + 1, 1, 0); if (!is(x, y + 1)) add(x + 1, y + 1, x, y + 1, 0, 1); if (!is(x - 1, y)) add(x, y + 1, x, y, -1, 0); }
    const loops = [];
    for (const list of from.values()) while (list.length){
      const first = list.pop(), loop = [first]; let e = first;
      for (;;){ const next = from.get(e.x1 + ',' + e.y1); if (!next || !next.length) break; let i = next.findIndex(q => q.nx === e.ny * 0 + e.nx && q.ny === e.ny); if (i < 0 || next.length === 1) i = 0; else if (next.length > 1) i = next.findIndex(q => (q.x1 - q.x0) !== -(e.x1 - e.x0) || (q.y1 - q.y0) !== -(e.y1 - e.y0)); e = next.splice(Math.max(0, i), 1)[0]; loop.push(e); }
      let pts = loop.map(q => { const a = grow + (R() - 0.5) * 2 * wob; return [((q.x0 + q.x1) / 2) * T + q.nx * a, ((q.y0 + q.y1) / 2) * T + q.ny * a]; });
      for (let k = 0; k < soft; k++) pts = pts.map((q, i) => { const a = pts[(i || pts.length) - 1], b = pts[(i + 1) % pts.length]; return [0.5 * q[0] + 0.25 * (a[0] + b[0]), 0.5 * q[1] + 0.25 * (a[1] + b[1])]; });
      loops.push(pts);
    }
    return g => { for (const l of loops){ const mid = i => { const a = l[i], b = l[(i + 1) % l.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }; g.moveTo(...mid(l.length - 1)); for (let i = 0; i < l.length; i++) g.quadraticCurveTo(l[i][0], l[i][1], ...mid(i)); g.closePath(); } };
  };
  const fillEdge = (g, path, c) => { g.fillStyle = c; g.beginPath(); path(g); g.fill(); };
  // a patch of another shade: a few flat ovals that run into one another
  const patch = W.patch = (g, x, y, r, c, R) => { for (let i = 0; i < 5; i++) ell(g, x + (R() - 0.5) * r * 1.7, y + (R() - 0.5) * r * 0.6, r * (0.45 + R() * 0.4), r * (0.2 + R() * 0.16), c); };
  // grass: one colour, large soft patches of light and shade, blades, small flowers where `free` says there is room
  W.grass = function (g, m, S, R, free, many = 1){
    const w = m.w * T, h = m.h * T + W.TOP + W.BOT, y0 = -W.TOP; g.fillStyle = S.grass; g.fillRect(-2, y0 - 2, w + 4, h + 4);
    for (let i = 0; i < w * h / 2600; i++) { const x = R() * w, y = y0 + R() * h, r = 9 + R() * 17; patch(g, x, y, r, mix(S.grass, i % 2 ? S.hi : S.lo, 0.42), R); }
    const ok = (x, y) => { const i = Math.floor(x / T), j = Math.floor(y / T); return y < 0 || y >= m.h * T ? true : free(i, j); };
    for (let i = 0; i < w * h / 190; i++){ const x = R() * w, y = y0 + R() * h; if (ok(x, y) && ok(x, y + 4) && ok(x - 4, y) && ok(x + 4, y)) tuft(g, x, y, 0.8 + R() * 0.55, i % 3 ? S.blade : S.lo); }
    for (let i = 0; i < w * h / 700; i++){ const x = R() * w, y = y0 + R() * h; if (ok(x, y)) ell(g, x, y, 0.5 + R() * 0.5, 0.4, S.hi); }
    for (let i = 0; i < w * h / 3300 * S.many * many; i++){ // flowers grow in little families
      const x = R() * w, y = y0 + R() * h, c = S.bloom[Math.floor(R() * S.bloom.length)], n = 2 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++){ const a = x + (R() - 0.5) * 15, b = y + (R() - 0.5) * 10; if (!ok(a, b) || !ok(a, b + 3)) continue; if (!S.snow) stroke(g, S.blade, 0.5, () => { g.moveTo(a, b + 2.6); g.lineTo(a, b); }); flower(g, a, b, 1.5 + R() * 0.7, c, S.snow ? '#eef5fc' : c === '#ffd166' || c === '#ffe07a' ? '#ff9f43' : '#ffd76a'); }
    }
  };
  // a path: a soft rim, sand, pebbles
  W.path = function (g, m, on, col, S, R, grow = -1){
    fillEdge(g, W.edge(m, on, grow + 1.5, 1.2, 5), S.lo); fillEdge(g, W.edge(m, on, grow + 0.6, 1.2, 5), col[2]); fillEdge(g, W.edge(m, on, grow - 0.4, 1.2, 5), col[0]);
    g.save(); g.beginPath(); W.edge(m, on, grow - 0.4, 1.2, 5)(g); g.clip();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (on(x, y)) for (let k = 0; k < 4; k++){ const a = (x + R()) * T, b = (y + R()) * T; if (k < 2) ell(g, a, b, 1.4 + R() * 3.4, 0.7 + R(), col[1]); else { ell(g, a, b + 0.35, 0.9 + R() * 0.5, 0.7, col[2]); ell(g, a, b, 0.8 + R() * 0.5, 0.6, col[1]); } }
    g.restore();
  };
  // water with a bank round it. c: [deep, plain, light, bank]
  W.water = function (g, m, on, c, bank){
    if (bank){ fillEdge(g, W.edge(m, on, 3.4, 0.8, 9, 2), bank[1]); fillEdge(g, W.edge(m, on, 2.2, 0.8, 9, 2), bank[0]); }
    fillEdge(g, W.edge(m, on, 0.6, 0.8, 9, 2), dark(c[0], 0.18)); g.save(); g.beginPath(); W.edge(m, on, 0.6, 0.8, 9, 2)(g); g.clip();
    g.translate(0, 1.7); fillEdge(g, W.edge(m, on, 0.6, 0.8, 9, 2), c[1]); g.translate(0, 1.2); fillEdge(g, W.edge(m, on, -3.5, 0.8, 9, 3), c[0]); fillEdge(g, W.edge(m, on, -9, 1, 9, 4), mix(c[0], dark(c[0], 0.3), 0.45)); g.restore();
  };
  W.WATER = ['#63bfe8', '#8ed8f2', '#d9f5ff'];

  // ---------- trees and small growing things ----------
  const crown = [[[16, 3, 12], [6.5, 10, 8.4], [25.5, 10, 8.4], [16, 13, 9.5]], [[16, 5, 11], [8, 8, 8], [24, 8, 8], [11, 14.5, 7], [21, 14.5, 7], [16, -2, 8]], [[13, 3, 10], [22, 6, 9.6], [7, 11, 7.8], [16, 13, 9], [26, 13, 6.6]]];
  const trunk = (g, x, y, h, w = 2.6, c = '#a3724d') => solid(g, () => { g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.8, y + h * 0.6, x - w * 1.9, y + h); g.quadraticCurveTo(x, y + h + 1.2, x + w * 1.9, y + h); g.quadraticCurveTo(x + w * 0.8, y + h * 0.6, x + w, y); }, lin(g, x - w, 0, x + w, 0, light(c, 0.2), c, dark(c, 0.25)), dark(c, 0.5), 0.7, () => stroke(g, dark(c, 0.28), 0.5, () => { g.moveTo(x - 0.4, y + h * 0.3); g.lineTo(x - 0.8, y + h * 0.75); g.moveTo(x + 1, y + h * 0.45); g.lineTo(x + 1.3, y + h * 0.8); }));
  // the foot is at (16, 30) of a 40 x 50 picture that starts at (-4, -14)
  W.tree = (season, i = 0) => C.kept('tree:' + season + (i % 3), 40, 48, g => {
    const S = W.season(season), k = i % 3, L = crown[k]; g.translate(4, 14); trunk(g, 16, 16, 13.4); puffs(g, L, S.crowns[k], 0.9, S.snow);
    const R = rngOf(11 + k);
    if (season === 'spring') for (let n = 0; n < 11; n++){ const [x, y, r] = L[n % L.length], a = R() * TAU; flower(g, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, 1.4, k === 2 ? '#ffd3e2' : '#fff4f8', '#ff9dbb'); }
    else for (let n = 0; n < (S.snow ? 5 : 6); n++){ const [x, y, r] = L[(n + 1) % L.length], a = 0.4 + R() * 2.4, X = x + Math.cos(a) * r * 0.55, Y = y + Math.sin(a) * r * 0.55; ell(g, X, Y, 1.5, 1.5, dark(S.dots, 0.35)); ell(g, X - 0.1, Y - 0.15, 1.25, 1.25, S.dots); ell(g, X - 0.5, Y - 0.6, 0.42, 0.36, '#ffffff'); }
  });
  W.fir = (season, i = 0) => C.kept('fir:' + season + (i % 2), 40, 56, g => {
    const S = W.season(season), p = S.fir, s = i % 2 ? 0.92 : 1; g.translate(20, 52); g.scale(s, s); trunk(g, 0, -9, 8, 2.2);
    for (const [y, w, h] of [[-8, 15, 17], [-18, 12.4, 16], [-28, 9.4, 16], [-37, 6, 12]]){
      const tier = () => { g.moveTo(0, y - h); g.quadraticCurveTo(w * 0.35, y - h * 0.42, w, y - 1); g.quadraticCurveTo(w * 0.86, y + 2.2, w * 0.62, y + 0.6); g.quadraticCurveTo(w * 0.36, y + 3.6, 0, y + 1.6); g.quadraticCurveTo(-w * 0.36, y + 3.6, -w * 0.62, y + 0.6); g.quadraticCurveTo(-w * 0.86, y + 2.2, -w, y - 1); g.quadraticCurveTo(-w * 0.35, y - h * 0.42, 0, y - h); };
      solid(g, tier, lin(g, -w, 0, w, 0, p.lit, p.base, p.dark), p.line, 0.8, () => { ell(g, -w * 0.4, y - h * 0.3, w * 0.3, h * 0.22, p.glow, -0.8); if (S.snow){ g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, y - h - 1); g.quadraticCurveTo(w * 0.32, y - h * 0.45, w * 0.8, y - 3); g.quadraticCurveTo(w * 0.5, y - 5.5, w * 0.24, y - 3.6); g.quadraticCurveTo(0, y - 6.5, -w * 0.3, y - 3.4); g.quadraticCurveTo(-w * 0.55, y - 5.4, -w * 0.84, y - 2.8); g.quadraticCurveTo(-w * 0.32, y - h * 0.45, 0, y - h - 1); g.fill(); } });
    }
  });
  W.bush = (season, i = 0) => C.kept('bush:' + season + (i % 3), 24, 20, g => { // starts at (-4, -2)
    const S = W.season(season), k = i % 3; g.translate(4, 2); puffs(g, [[8, 7.5, 6.4], [2.6, 10.4, 4.2], [13.4, 10.4, 4.2], [8, 12, 4.4]], S.bush, 0.8, S.snow);
    const c = S.snow ? '#e2576c' : [S.bloom[1], S.bloom[0], S.bloom[2]][k]; for (const [x, y] of [[4, 8], [9.5, 5], [13, 10], [7, 11.5]]) if (S.snow){ ell(g, x, y + 2, 1.1, 1.1, c); ell(g, x - 0.3, y + 1.7, 0.3, 0.3, '#fff'); } else flower(g, x, y, 1.9, c);
  });

  // ---------- the yard ----------
  const TREES = [[0, 0], [2, 0], [10, 0], [13, 1], [27, 0], [28, 3], [0, 8], [1, 15], [0, 18], [27, 16], [26, 9], [12, 16], [21, 15], [10, 7]], BUSHES = [[17, 9], [23, 10], [3, 13], [18, 18], [24, 13], [12, 4]];
  W.TREES = TREES; W.BUSHES = BUSHES; W.WELL = [9, 15]; // the wishing well stands where a bush was: nothing may be put there, and it blocks the same tile
  const yardPath = (x, y) => x === 7 && y >= 7 && y < 12 || y === 12 && x >= 3 && x < 27 || x === 15 && y >= 12 && y < 20;
  // the house from outside, 104 x 92, its walls' left top corner of old (tile 4, 2) at (12, 22); the door's middle is x = 52, its foot y = 86
  // o: {roof, wall, door, trim, shutter: colours; season; lit: 0 to 1, windows only, for the evening}
  W.house = function (o = {}){
    const c = Object.assign({ roof: '#ee7d84', wall: '#fff0d2', door: '#c98455', trim: '#ffffff', shutter: '#8ccfc0', season: 'summer' }, o), S = W.season(c.season), key = 'house:' + [c.roof, c.wall, c.door, c.trim, c.shutter, c.season].join();
    return C.kept(key, 104, 92, g => {
      const line = dark(c.roof, 0.5), wl = dark(c.wall, 0.42); g.translate(12, 22);
      // chimney
      box(g, 61, -11, 10, 20, 1.2, '#c98a78', 0.8, () => { stroke(g, dark('#c98a78', 0.22), 0.5, () => { for (let k = 0; k < 5; k++){ g.moveTo(60, -7 + k * 3.6); g.lineTo(72, -7 + k * 3.6); g.moveTo(k % 2 ? 64 : 67, -7 + k * 3.6); g.lineTo(k % 2 ? 64 : 67, -10.6 + k * 3.6); } }); }); box(g, 59.5, -13.5, 13, 3.6, 1.2, '#e0a48f', 0.8);
      // walls, with a stone foot
      solid(g, rr(3, 22, 74, 42, 2), lin(g, 0, 26, 0, 64, dark(c.wall, 0.2), c.wall, c.wall, light(c.wall, 0.3)), wl, 0.9, () => {
        stroke(g, dark(c.wall, 0.1), 0.6, () => { for (let k = 0; k < 6; k++){ g.moveTo(2, 33 + k * 5); g.lineTo(78, 33 + k * 5); } });
        g.fillStyle = '#c9bdb2'; g.fillRect(2, 58, 76, 8); for (let k = 0; k < 11; k++) box(g, 3 + k * 7 - (k % 2), 58.4 + (k % 2) * 0.5, 6.2, 6.6, 2, ['#ddd3c8', '#cfc3b8', '#e6ddd2'][k % 3], 0.4);
        g.fillStyle = 'rgba(60,40,80,0.16)'; g.fillRect(2, 22, 76, 8);
      });
      // windows: shutters, a round top, a box of flowers
      for (const x of [15, 65]){
        for (const s of [-1, 1]) box(g, x + s * 9.6 - 2.3, 35.4, 4.6, 14, 0.9, c.shutter, 0.55, () => stroke(g, dark(c.shutter, 0.18), 0.5, () => { for (let k = 0; k < 4; k++){ g.moveTo(x + s * 9.6 - 1.4, 38 + k * 3); g.lineTo(x + s * 9.6 + 1.4, 38 + k * 3); } }));
        solid(g, () => { g.moveTo(x - 6.5, 49.5); g.lineTo(x - 6.5, 39); g.quadraticCurveTo(x - 6.5, 33.6, x, 33.6); g.quadraticCurveTo(x + 6.5, 33.6, x + 6.5, 39); g.lineTo(x + 6.5, 49.5); }, c.trim, wl, 0.7);
        solid(g, () => { g.moveTo(x - 5, 48.4); g.lineTo(x - 5, 39.4); g.quadraticCurveTo(x - 5, 35, x, 35); g.quadraticCurveTo(x + 5, 35, x + 5, 39.4); g.lineTo(x + 5, 48.4); }, lin(g, 0, 35, 0, 49, '#a7dcf2', '#d8f3fd'), null, 0, () => { g.fillStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.moveTo(x - 4, 48); g.lineTo(x, 35); g.lineTo(x + 2, 35); g.lineTo(x - 2, 48); g.fill(); });
        stroke(g, c.trim, 1, () => { g.moveTo(x, 35); g.lineTo(x, 48.4); g.moveTo(x - 5, 42); g.lineTo(x + 5, 42); });
        box(g, x - 8, 49.6, 16, 4, 1, '#b57f55', 0.6); for (let k = 0; k < 6; k++){ ell(g, x - 6.6 + k * 2.65, 49.8, 1.6, 1.3, S.snow ? '#ffffff' : S.bush.base); } for (let k = 0; k < 5; k++) S.snow ? 0 : flower(g, x - 6 + k * 3, 48.6 + (k % 2) * 0.8, 1.6, ['#ff8fb0', '#ffffff', '#ffd166'][k % 3], '#ffb03a');
      }
      // the door, with a heart window and a step
      box(g, 30, 62.4, 20, 3.4, 1.4, '#d9cfc4', 0.6);
      solid(g, () => { g.moveTo(32, 63); g.lineTo(32, 45); g.quadraticCurveTo(32, 37, 40, 37); g.quadraticCurveTo(48, 37, 48, 45); g.lineTo(48, 63); }, c.trim, wl, 0.7);
      solid(g, () => { g.moveTo(33.7, 63); g.lineTo(33.7, 45.4); g.quadraticCurveTo(33.7, 38.6, 40, 38.6); g.quadraticCurveTo(46.3, 38.6, 46.3, 45.4); g.lineTo(46.3, 63); }, lin(g, 33, 0, 47, 0, light(c.door, 0.18), c.door, dark(c.door, 0.12)), dark(c.door, 0.45), 0.5, () => stroke(g, dark(c.door, 0.22), 0.6, () => { for (const x of [36.8, 40, 43.2]){ g.moveTo(x, 38); g.lineTo(x, 63); } }));
      heart(g, 40, 46, 2.9, dark(c.door, 0.4)); heart(g, 40, 46, 2.3, '#ffe9b0'); ell(g, 44.2, 54, 1, 1, '#a8742a'); ell(g, 44, 53.8, 0.8, 0.8, '#ffd166');
      // a rose that climbs beside the door
      if (!S.snow){ stroke(g, S.bush.dark, 0.9, () => { g.moveTo(51.4, 63); g.bezierCurveTo(49.5, 54, 53, 48, 50.6, 40); g.quadraticCurveTo(49, 34, 43, 32.5); }); for (const [x, y] of [[51, 60], [50.6, 55], [51.8, 50], [51.6, 45], [50.4, 40], [48, 35.4], [44, 33]]) ell(g, x, y, 1.9, 1.5, S.bush.base, x); for (const [x, y] of [[52, 57.6], [50.4, 52], [52.4, 47], [49.6, 37.6], [45.6, 33.4]]) flower(g, x, y, 1.7, '#ff9fbe', '#ffe3a0', 6); }
      // the roof: rows of round tiles, thicker at the eaves
      const roof = () => { g.moveTo(11, 0.5); g.quadraticCurveTo(40, -2.5, 69, 0.5); g.quadraticCurveTo(76, 14, 86, 25.4); g.quadraticCurveTo(86.6, 28.6, 84, 28.8); g.quadraticCurveTo(40, 31.4, -4, 28.8); g.quadraticCurveTo(-6.6, 28.6, -6, 25.4); g.quadraticCurveTo(4, 14, 11, 0.5); };
      solid(g, roof, c.roof, line, 1, () => {
        for (let r = 6; r >= 0; r--){ const y = 2.4 + r * 4.4; for (let k = -2; k < 15; k++){ const x = k * 7 + (r % 2 ? 3.5 : 0) - 2; g.fillStyle = dark(c.roof, 0.2); g.beginPath(); g.ellipse(x + 3.5, y + 0.8, 3.7, 4.2, 0, 0, Math.PI); g.fill(); g.fillStyle = [c.roof, light(c.roof, 0.1), dark(c.roof, 0.05)][(k + r * 2 + 6) % 3]; g.beginPath(); g.ellipse(x + 3.5, y, 3.5, 3.9, 0, 0, Math.PI); g.fill(); g.fillRect(x, y - 4.6, 7, 4.7); } }
        g.fillStyle = lin(g, 0, 0, 0, 30, 'rgba(255,245,225,0.34)', 'rgba(255,245,225,0)', 'rgba(70,30,80,0.12)'); g.fillRect(-10, -4, 100, 36);
        if (S.snow){ g.fillStyle = '#d8e6f4'; g.beginPath(); g.moveTo(-10, -6); g.lineTo(90, -6); g.lineTo(90, 14); for (let k = 0; k < 10; k++){ const x = 86 - k * 10; g.quadraticCurveTo(x - 2, 20 + (k % 3) * 2.6, x - 5, 15 + (k % 2) * 2); g.quadraticCurveTo(x - 7, 12, x - 10, 14); } g.fill(); g.translate(0, -1.4); g.fillStyle = '#ffffff'; g.fill(); }
      });
      stroke(g, light(c.roof, 0.3), 1.8, () => { g.moveTo(12, 0.6); g.quadraticCurveTo(40, -2, 68, 0.6); });
      if (S.snow){ ell(g, 66, -14, 7, 2.2, '#ffffff'); stroke(g, '#e8f3fc', 1.1, () => { for (let k = 0; k < 11; k++){ const x = -1 + k * 8.2; g.moveTo(x, 29.6); g.lineTo(x, 31.4 + (k * 5) % 4); } }); }
      // a small sign with a heart over the door
      heart(g, 40, 17.4, 5, dark(c.roof, 0.35)); heart(g, 40, 17, 4.3, '#fff4e2'); heart(g, 40, 17.2, 2.4, '#ff8aa8');
    });
  };
  // the light in the windows, drawn over the night
  W.lit = () => C.kept('lit', 104, 92, q => { q.translate(12, 22); for (const x of [15, 65]){ q.fillStyle = lin(q, 0, 35, 0, 49, '#fff0b8', '#ffd27a'); q.beginPath(); q.moveTo(x - 5, 48.4); q.lineTo(x - 5, 39.4); q.quadraticCurveTo(x - 5, 35, x, 35); q.quadraticCurveTo(x + 5, 35, x + 5, 39.4); q.lineTo(x + 5, 48.4); q.fill(); stroke(q, '#a98a6a', 1, () => { q.moveTo(x, 35.5); q.lineTo(x, 48.4); q.moveTo(x - 5, 42); q.lineTo(x + 5, 42); }); } heart(q, 40, 46, 2.3, '#ffe9a6'); });
  W.windows = function (g, k){ g.save(); g.globalAlpha = 0.9 * k; g.drawImage(W.lit(), 4 * T - 12, 2 * T - 22); g.restore(); };
  W.fence = season => C.kept('fence:' + season, 496, 24, g => { // along the bottom, open at the gate (tile 15). Starts at (-8, 298)
    const S = W.season(season), c = '#e3b98c'; g.translate(8, 6);
    for (const [a, b] of [[-8, 239], [257, 488]]) for (const y of [6, 11.6]) box(g, a, y, b - a, 2.6, 1.2, c, 0.6, () => { g.fillStyle = 'rgba(255,250,230,0.4)'; g.fillRect(a, y, b - a, 0.9); });
    for (let i = 0; i < 61; i++){ const x = i * 8 - 1; if (x > 240 && x < 254) continue; const end = Math.abs(x - 239) < 3 || Math.abs(x - 255) < 3, h = end ? 4 : 0; solid(g, () => { g.moveTo(x, 16.6); g.lineTo(x, 3 - h); g.quadraticCurveTo(x + 2, 0.2 - h, x + 4, 3 - h); g.lineTo(x + 4, 16.6); }, lin(g, x, 0, x + 4, 0, light(c, 0.25), c, dark(c, 0.12)), dark(c, 0.42), 0.6); if (end) heart(g, x + 2, 4.4, 1.3, '#ff8aa8'); if (S.snow){ ell(g, x + 2, 2 - h, 2.6, 1.5, '#ffffff'); } }
  });
  const sign = season => C.kept('sign:' + season, 20, 22, g => { g.translate(2, 3); box(g, 6.6, 8, 2.8, 9, 0.8, '#a3724d', 0.6); box(g, 0.4, 0.6, 15.2, 9.4, 1.8, '#f0cf9a', 0.7, () => stroke(g, '#dcb67c', 0.5, () => { g.moveTo(0, 4); g.lineTo(16, 4); g.moveTo(0, 7.2); g.lineTo(16, 7.2); })); heart(g, 8, 5, 2.9, '#ff7f9f'); if (W.season(season).snow) ell(g, 8, 0.4, 8, 1.7, '#ffffff'); });
  // what stands in the yard, each with the line it is sorted by, its place and (tap) what it is for zoo/world-life.js
  W.yardThings = season => [
    { k: 'house', y: 6 * T - 2, x: 4 * T - 12, top: 2 * T - 22 },
    ...TREES.map(([x, y], i) => ({ k: 'tree', i, y: (y + 2) * T - 3, x: x * T - 4, top: y * T - 14, img: () => W.tree(season, i), cx: x * T + 16, cy: (y + 2) * T - 2, r: 13 })),
    ...BUSHES.map(([x, y], i) => ({ k: 'bush', i, y: (y + 1) * T - 3, x: x * T - 4, top: y * T - 2, img: () => W.bush(season, i), cx: x * T + 8, cy: y * T + 14, r: 8 })),
    { k: 'sign', y: 10 * T - 1, x: 8 * T - 2, top: 9 * T - 3, img: () => sign(season), cx: 8 * T + 8, cy: 10 * T - 1, r: 6 },
    { k: 'fence', y: 19 * T + 15, x: -8, top: 298, img: () => W.fence(season) },
  ];

  // ---------- the ground of a place, once, with the country round it ----------
  const GROUND = W.GROUND = {
    yard(g, m, S, R, season){
      W.grass(g, m, S, R, (x, y) => !yardPath(x, y) && !m.wetAt(x, y));
      // hills far behind, and a hedge of trees along the top
      const mist = mix(S.far[0], '#eef8ff', 0.55); g.fillStyle = lin(g, 0, -W.TOP, 0, -40, mist, S.far[0]); g.fillRect(-2, -W.TOP - 2, m.w * T + 4, W.TOP - 36);
      for (const [x, y, rx, ry, c] of [[150, -40, 150, 24, 0], [390, -40, 150, 26, 0], [40, -40, 130, 17, 1], [270, -40, 130, 15, 1], [470, -40, 100, 17, 1]]) ell(g, x, y, rx, ry, lin(g, 0, y - ry, 0, y, light(S.far[c], 0.3), S.far[1]));
      g.fillStyle = lin(g, 0, -42, 0, -4, S.far[1], S.grass); g.fillRect(-2, -42, m.w * T + 4, 40);
      for (let i = 0; i < 38; i++){ const x = i * 13 + R() * 6, y = -14 - R() * 14; if (Math.abs(x - 344) < 26) continue; shadow(g, x, y + 7, 9, 3); puffs(g, [[x, y, 7 + R() * 3], [x - 6, y + 3, 5], [x + 6, y + 3, 5]], i % 4 === 3 ? S.fir : S.crowns[(i * 5) % 3], 0.8, S.snow); }
      W.path(g, m, yardPath, S.path, S, R);
      W.water(g, m, m.wetAt, W.WATER, S.snow ? ['#ffffff', '#c6d9ea'] : [mix(S.path[0], S.grass, 0.35), S.lo]);
      lilies(g, [[318, 62, 5], [392, 98, 6], [404, 70, 4], [328, 100, 4.4]], S); reeds(g, [[306, 82], [309, 86], [412, 90], [408, 94], [384, 52]], S);
      // the far side of the fence: a railway (the train is in world-life.js) and tall flowers
      const y = 340; for (const [h, c] of [[7.4, S.lo], [6, '#cfc3b6'], [5, '#ddd3c8']]){ g.fillStyle = c; g.fillRect(-2, y - h, 484, h * 2); } for (let i = 0; i < 500; i++) ell(g, R() * 480, y - 5 + R() * 10, 0.7, 0.5, i % 2 ? '#b9ab9d' : '#efe7dd');
      for (let i = 0; i < 61; i++) box(g, i * 8 + 1, y - 4.6, 3, 9.2, 0.8, '#b08560', 0.4); for (const q of [-2.8, 2.8]){ g.fillStyle = '#7d8398'; g.fillRect(-2, y + q - 0.1, 484, 1.3); g.fillStyle = '#d5dbea'; g.fillRect(-2, y + q - 0.7, 484, 0.8); }
      for (let i = 0; i < 46; i++){ const x = R() * 480, b = 358 + R() * 40; puffsSmall(g, x, b, S, i); }
      for (const t of TREES) shadow(g, t[0] * T + 17, (t[1] + 2) * T - 2, 15, 5); for (const b of BUSHES) shadow(g, b[0] * T + 8, b[1] * T + 14, 9, 3); shadow(g, 9 * T + 9, 15 * T + 14, 13, 5); shadow(g, 8 * T + 8, 10 * T - 0.6, 7, 2.2); shadow(g, 9 * T + 8, 7 * T - 0.5, 7, 2.2);
      g.save(); g.filter = 'none'; for (let k = 0; k < 4; k++){ g.fillStyle = 'rgba(38,44,74,0.055)'; g.beginPath(); rr(4 * T - 2 - k, 6 * T - 8, 84 + k * 2.4, 9 + k * 1.4, 4)(g); g.fill(); } g.restore();
    },
  };
  const puffsSmall = (g, x, y, S, i) => { if (i % 3 === 0) puffs(g, [[x, y, 6], [x - 5, y + 2, 4], [x + 5, y + 2, 4]], S.bush, 0.7, S.snow); else for (let k = 0; k < 4; k++){ stroke(g, S.blade, 0.7, () => { g.moveTo(x + k * 3, y + 4); g.lineTo(x + k * 3, y - 3 - (k % 2) * 2); }); if (!S.snow) flower(g, x + k * 3, y - 4 - (k % 2) * 2, 2.2, S.bloom[(i + k) % 4]); } };
  const lilies = W.lilies = (g, list, S) => list.forEach(([x, y, r], i) => { if (S.snow) return; for (const [a, b, q] of [[0, 0, r], [r * 1.3, r * 0.5, r * 0.6]]){ ell(g, x + a, y + b + 0.8, q, q * 0.55, 'rgba(30,70,110,0.25)'); g.fillStyle = dark('#6cc47a', 0.35); g.beginPath(); g.ellipse(x + a, y + b, q + 0.5, q * 0.55 + 0.5, 0, 0.5, TAU + 0.1); g.lineTo(x + a, y + b); g.fill(); g.fillStyle = i % 2 ? '#6cc47a' : '#7fd088'; g.beginPath(); g.ellipse(x + a, y + b, q, q * 0.55, 0, 0.5, TAU + 0.1); g.lineTo(x + a, y + b); g.fill(); ell(g, x + a - q * 0.3, y + b - q * 0.15, q * 0.35, q * 0.14, 'rgba(255,255,230,0.45)'); } if (i % 2 === 0){ flower(g, x, y - 1.4, 2.8, '#ffd3e2', '#ffd76a', 7); flower(g, x, y - 1.7, 1.8, '#ffffff', '#ffd76a', 6); } });
  const reeds = W.reeds = (g, list, S) => list.forEach(([x, y], i) => { stroke(g, S.snow ? '#b7c8b4' : S.bush.dark, 0.9, () => { for (const [d, h] of [[-2.4, 8], [0, 12], [2.2, 9]]){ g.moveTo(x + d * 0.3, y); g.quadraticCurveTo(x + d * 0.4, y - h * 0.6, x + d, y - h); } }); for (const [d, h] of [[0, 12], [2.2, 9]]) ell(g, x + d, y - h - 1.4, 0.95, 2.2, '#9c6b47'); });
  // round a room, where a tall screen sees past its walls: the garden round the greenhouse, stars round the attic nursery, paws and hearts round the house
  W.around = function (id, season){ return C.kept('around:' + id + (id === 'greenhouse' ? season : ''), 128, 128, g => {
    const S = W.season(season), R = rngOf(8);
    if (id === 'greenhouse'){ g.fillStyle = S.grass; g.fillRect(-1, -1, 130, 130); const spots = [[18, 30], [92, 22], [58, 74], [108, 98], [24, 106]]; for (let i = 0; i < 60; i++) tuft(g, 5 + R() * 118, 8 + R() * 116, 0.8 + R() * 0.5, i % 3 ? S.blade : S.lo); for (const [i, [x, y]] of spots.entries()) if (i % 2){ shadow(g, x, y + 7, 12, 4); puffs(g, [[x, y, 7], [x - 7, y + 3, 5], [x + 7, y + 3, 5]], S.bush, 0.7, S.snow); } else for (let k = 0; k < 4; k++) flower(g, x + R() * 16 - 8, y + R() * 10 - 5, 2.2, S.bloom[k]); return; }
    const n = id === 'nursery'; g.fillStyle = n ? '#565080' : '#5a4058'; g.fillRect(-1, -1, 130, 130);
    for (const [i, [x, y]] of [[16, 18], [80, 14], [48, 46], [112, 52], [18, 78], [80, 84], [48, 112], [112, 116]].entries()){ g.globalAlpha = 0.5; const c = n ? '#7a73ab' : '#765571'; if (n) i % 2 ? spark(g, x, y, 5, c) : star(g, x, y, 4.6, c); else if (i % 2) heart(g, x, y, 4, c); else { ell(g, x, y + 1.6, 3.4, 2.8, c); for (const [a, b] of [[-3.6, -1.4], [-1.3, -3.4], [1.3, -3.4], [3.6, -1.4]]) ell(g, x + a, y + b, 1.2, 1.5, c); } }
  }); };
  // The whole of it. The last six are kept (up to 4 MB each), so that going back to a place is quick (speed).
  const bases = new Map();
  const mapFor = id => { const m = PL.mapOf(id); if (!m.wetAt){ const w = new Set(m.water.map(String)); m.wetAt = (x, y) => w.has(x + ',' + y); } return m; };
  W.map = mapFor;
  const room = id => !!(PL.BY_AREA[id] && PL.BY_AREA[id].room);
  function paint(id, season, fest, k){
    const m = mapFor(id), top = room(id) ? 0 : W.TOP, bot = room(id) ? 0 : W.BOT, w = m.w * T, h = m.h * T + top + bot, S = W.season(room(id) ? 'summer' : season);
    k = Math.min(k, Math.sqrt(9.5e6 / (w * h)));
    const c = C.make(w, h, g => { g.translate(0, top); GROUND[id](g, m, S, rngOf(31 + id.length), season); if (id === 'yard' && fest && W.dressGround) W.dressGround(g, fest); }, k, { colours: 52, apart: 17, n: 1 });
    c.opaque = true; c.top = top; return c;
  }
  W.base = function (id, season, fest, k){ if (k) return paint(id, season, fest, k); const key = [id, season, id === 'yard' && fest || '', C.k].join('|'); let c = bases.get(key); if (c) bases.delete(key); else c = paint(id, season, fest, C.k); bases.set(key, c); if (bases.size > 6) bases.delete(bases.keys().next().value); return c; };
  root.ZooWorldArt = W;
})(typeof self !== 'undefined' ? self : this);
