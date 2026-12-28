// Where the monkey comes from: the pictures for the film 'origin' and for the bottom of the trip (both in zoo/monkey-films.js).
// A seat in the trees, on somebody big; a box with six holes; a very tidy room full of penguins in white coats; and a square that gave a
// monkey smoothie every time, and then only sometimes. Sad, but gentle: nobody is hurt in a picture, and what took it away is a net and a van.
// All of it is made up. Everybody in the film sees the past from low down, so things are tall.
//   ZooMonkArt.trees, sun, big, six, van, lab, button, cup, coat, laundry    each draws on the small stage of zoo/monkey-art.js
(function (root){
  'use strict';
  const X = root.ZooMonkArt, B = X.B, { W, H } = X, R = Math.round, F = Math.floor, sc = X.sc, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- the wild ----------
  const LEAF = (g, c, x, y, r, a) => { const dx = Math.cos(a), dy = Math.sin(a); for (let i = 0; i <= r; i++){ const w = Math.sin(i / r * Math.PI) * r * 0.3; B.disc(g, c, x + dx * i, y + dy * i, w * Math.abs(dy) + 1, w * Math.abs(dx) + 1); } };
  X.leaf = LEAF;
  // high up, warm. o.dusk: evening; o.near: how far the leaves in front have closed, 0 to 1; o.shake: they shake
  X.trees = function (g, t, o = {}){
    const s = calm() ? 1 : t, d = o.dusk;
    B.bands(g, d ? ['#f0a878', '#e08a78', '#a8688a', '#5f5488', '#38406e'] : ['#fff0b8', '#e6eaa0', '#b8dc90', '#84c486', '#4f9f7c', '#357f70'], 0, H);
    B.glow(g, d ? '#ffd0a0' : '#fffbe0', 360, 34, 130, 0.1, 6);
    for (let k = 0; k < 5; k++){ const x = 250 + k * 46 + Math.sin(s * 0.2 + k) * 5; g.save(); g.globalAlpha = 0.1; B.poly(g, '#fffbe0', [[x, 0], [x + 22, 0], [x - 74, H], [x - 122, H]]); g.restore(); } // light between the leaves
    const far = d ? ['#5a5a86', '#434a78'] : ['#7fb98a', '#5fa384']; for (let k = 0; k < 9; k++){ const x = k * 58 + sc(k, 4) * 20; B.box(g, far[k % 2], x, 0, 10 + k % 3 * 5, H); for (let j = 0; j < 4; j++) B.disc(g, far[k % 2], x + 6 + (sc(k, j) - 0.5) * 60, 10 + j * 13, 30, 13); }
    const bark = d ? ['#3a2f50', '#4c3d60', '#5e4c70'] : ['#5b3a2a', '#744c36', '#8f6345']; for (const [x, w] of [[36, 44], [418, 56]]){ B.box(g, bark[0], x - w / 2 - 2, 0, w + 4, H); B.box(g, bark[1], x - w / 2, 0, w, H); B.box(g, bark[2], x - w / 2 + 4, 0, 6, H); for (let j = 0; j < 9; j++) B.box(g, bark[0], x - w / 2 + 10 + sc(j, x) * (w - 22), j * 31 + 6, 10, 2); }
    B.curve(g, bark[0], [[20, 226], [130, 214], [250, 212], [360, 214], [430, 228]], 22, 160); B.curve(g, bark[1], [[20, 224], [130, 212], [250, 210], [360, 212], [430, 226]], 17, 160); B.curve(g, bark[2], [[20, 219], [130, 207], [250, 205], [360, 207], [430, 221]], 3, 200); // the branch: feet at y 208
    for (let k = 0; k < 5; k++){ const x = 84 + k * 74, l = 40 + sc(k, 7) * 58, w = Math.sin(s * 0.7 + k) * 6; B.curve(g, d ? '#3f5a6a' : '#3f8a5a', [[x, 0], [x + w * 0.4, l * 0.5], [x + w, l]], 2, 60); for (let j = 1; j < 5; j++) LEAF(g, d ? '#4c6f7a' : '#5fb06c', x + w * j / 5, l * j / 5, 9, j % 2 ? 0.7 : 2.4); }
    for (let k = 0; k < 4; k++){ const x = 122 + k * 78, y = 30 + sc(k, 9) * 22; for (let j = 0; j < 4; j++) B.disc(g, ['#ff9a4a', '#ffb84a', '#f07a5a', '#ffc86a'][(k + j) % 4], x + (j % 2) * 7, y + F(j / 2) * 7, 4); } // fruit
    if (!d) for (let k = 0; k < 12; k++){ const u = (s * 0.05 + sc(k, 2)) % 1; B.box(g, '#fffbe0', sc(k, 1) * W + Math.sin(s * 0.8 + k) * 12, 30 + u * 170, 1 + k % 2, 1 + k % 2); }
  };
  X.front = function (g, t, k = 0, o = {}){ const s = calm() ? 1 : t, sh = o.shake && !calm() ? Math.sin(t * 13) * 3 * o.shake : 0; for (let i = 0; i < 26; i++){ const side = i % 2 ? 1 : -1, r = 60 + sc(i, 1) * 60, y = sc(i, 2) * 230, x = W / 2 + side * (W / 2 + 26 - k * 235 * (0.6 + sc(i, 3) * 0.5)); LEAF(g, ['#1c4a40', '#245a48', '#2f6d50', '#18403c'][i % 4], x + sh * (i % 3 - 1) + Math.sin(s * 0.8 + i) * 3, y, r, (side > 0 ? Math.PI : 0) + (sc(i, 5) - 0.5) * 1.3); } };
  // somebody big, and the best seat there is: on her head. Gives back where that seat is
  X.big = function (A, g, x, y, n, t, o = {}){ const sway = calm() ? 0 : Math.sin(t * 0.9) * 4, c = A(g, 'mum', x + sway, y, Object.assign({ n, mood: 'calm', t }, o)), [a, b] = X.spot(c, 0, -0.8); return [x + sway - F(n / 2) + a, y - R(n * 0.93) + b, c]; };
  // her hum, as two rings that go out
  X.hum = function (g, x, y, t, a = 1){ g.save(); for (let k = 0; k < 3; k++){ const u = calm() ? 0.2 + k * 0.3 : (t * 0.28 + k / 3) % 1; g.globalAlpha = a * (1 - u) * 0.9; const px = x + u * 60, py = y - u * 34 - Math.sin(u * 7) * 5; B.disc(g, '#fff3c8', px, py, 3, 2); B.box(g, '#fff3c8', px + 2, py - 10, 2, 10); B.box(g, '#fff3c8', px + 2, py - 10, 5, 2); } g.restore(); };

  // ---------- on the way ----------
  // inside the box: dark, and six holes with whatever is going by. o.star: how clear the one with a star in it is; o.open: the holes grow until there is no box
  X.six = function (g, t, o = {}){
    const s = calm() ? 2 : t, k = o.open || 0; B.box(g, '#0d0a1a', 0, 0, W, H); if (k < 1) for (let x = 0; x < W; x += 48){ B.box(g, '#151025', x + 1, 0, 45, H); B.box(g, '#1c1630', x + 3, 0, 2, H); }
    for (let i = 0; i < 6; i++){ const x = 150 + (i % 3) * 90, y = 52 + F(i / 3) * 66, r = 15 + k * k * 330, st = i === 2; g.save(); g.beginPath(); if (g.arc) g.arc(x, y, r, 0, 7); else g.rect(x - r, y - r, r * 2, r * 2); g.clip(); B.bands(g, ['#1a2350', '#2a3670', '#3f4f8c'], 0, H); for (let j = 0; j < (k ? 60 : 24); j++){ const X0 = k ? sc(j, 1) * W : (sc(j, 1) * W - s * 26 + W * 40) % W; B.box(g, '#cfd8ff', X0, sc(j, 2) * H, 1, 1); } if (!k && !st) for (let j = 0; j < 3; j++){ const X0 = ((j * 190 - s * 120) % 570 + 570) % 570 - 40; B.box(g, '#10142e', X0, 0, 26, H); } g.restore();
      if (k < 0.4) B.ring(g, '#3a3050', x, y, r + 1, r + 1, 2);
      if (st){ const z = 1 + (o.star || 0) * 2 + k * 3; B.glow(g, '#fff3c0', x, y, 14 + z * 7, 0.08, 4); B.box(g, '#fff8dc', x - z * 2, y - z / 2, z * 4 + 1, z); B.box(g, '#fff8dc', x - z / 2, y - z * 2, z, z * 4 + 1); } }
    if (k){ const x = 330, y = 52, z = 4 + k * 4; B.glow(g, '#fff3c0', x, y, 24 + z * 7, 0.08, 5); B.box(g, '#fff8dc', x - z * 2, y - z / 4, z * 4 + 1, z / 2); B.box(g, '#fff8dc', x - z / 4, y - z * 2, z / 2, z * 4 + 1); }
    if (!k) for (let i = 0; i < 6; i++){ const x = 150 + (i % 3) * 90, y = 52 + F(i / 3) * 66; g.save(); g.globalAlpha = 0.07; B.poly(g, '#b8c4ff', [[x - 13, y], [x + 13, y], [x + 42, H], [x - 42, H]]); g.restore(); }
  };
  // a small van going away on a long road
  X.van = function (g, x, y, k, t){ const b = calm() ? 0 : Math.abs(Math.sin(t * 7)) * k; y -= b; B.box(g, '#1c1a2c', x - 17 * k, y - 23 * k, 34 * k, 21 * k); B.box(g, '#eef0f4', x - 16 * k, y - 22 * k, 32 * k, 19 * k); B.box(g, '#c4cad8', x - 1, y - 20 * k, Math.max(1, k), 16 * k); for (const s of [-1, 1]){ B.box(g, '#5b6480', x + s * 8 * k - 5 * k, y - 19 * k, 10 * k, 6 * k); B.box(g, '#e8566f', x + s * 13 * k - k, y - 7 * k, 2 * k, 3 * k); B.box(g, '#14121f', x + s * 11 * k - 3 * k, y - 3 * k + b, 6 * k, 5 * k); } };

  // ---------- the lab ----------
  // o.night: only what is lit; o.tall: how far the walls lean in, for the trip
  X.lab = function (g, t, o = {}){
    const n = o.night, w = n ? ['#1a2338', '#1e2940', '#141b2c'] : ['#dcecec', '#cfe2e4', '#a9c4c8']; B.box(g, w[0], 0, 0, W, 176); for (let y = 0; y < 176; y += 22) for (let x = (y / 22 % 2) * 22 - 22; x < W; x += 44) B.box(g, w[1], x + 1, y + 1, 42, 20); B.box(g, w[2], 0, 168, W, 8);
    B.box(g, n ? '#10172a' : '#b4ccd0', 0, 176, W, H - 176); for (let i = -8; i < 9; i++) B.line(g, n ? '#18213a' : '#c4d8da', 240 + i * 34, 176, 240 + i * 92, H, 1); for (let y = 186, d = 9; y < H; y += d, d *= 1.5) B.box(g, n ? '#18213a' : '#c4d8da', 0, y, W, 1);
    if (!n){ B.box(g, '#8fa8ae', 150, 0, 180, 7); B.box(g, '#ffffff', 154, 5, 172, 5); B.glow(g, '#ffffff', 240, 8, 150, 0.12, 5, 0.6); }
    // shelves of fruit in jars, with numbers on
    if (o.shelf !== false) for (const [x, y] of [[20, 62], [20, 112]]){ B.box(g, n ? '#0e1526' : '#8fa8ae', x - 4, y, 96, 5); for (let k = 0; k < 4; k++){ const q = x + k * 23; B.box(g, n ? '#26334e' : '#f4fbfb', q, y - 25, 18, 25); B.box(g, n ? '#2f3d5a' : ['#ffb84a', '#f07a5a', '#ffe04a', '#9fd06a'][(k + y) % 4], q + 2, y - 16, 14, 14); B.box(g, n ? '#1a2338' : '#7f98a0', q - 1, y - 28, 20, 4); X.text(g, n ? '#4a5a7a' : '#ffffff', String(k + 1 + (y > 100 ? 4 : 0)), q + 9, y - 12, 1); } }
    if (o.clock !== false){ const [x, y] = o.at || [420, 44]; B.disc(g, n ? '#0e1526' : '#7f98a0', x, y, 20); B.disc(g, n ? '#c8d4e8' : '#ffffff', x, y, 17); for (let i = 0; i < 12; i++) B.box(g, '#8a94a8', x + Math.sin(i / 12 * 6.283) * 14 - 1, y - Math.cos(i / 12 * 6.283) * 14 - 1, 2, 2); B.line(g, '#2a3450', x, y, x - 9, y, 3); B.line(g, '#2a3450', x, y, x, y - 13, 2); } // nine o'clock
    if (o.window){ B.box(g, n ? '#0e1526' : '#7f98a0', 372, 78, 92, 62); B.box(g, n ? '#2a3a68' : '#eaf6ff', 376, 82, 84, 54); for (let k = 0; k < 6; k++) B.box(g, n ? '#141d33' : '#c4d8da', 376, 84 + k * 9, 84, 4); }
  };
  // a cup of monkey smoothie: k, how full
  X.cup = function (g, x, y, k = 1, z = 1, c = '#ffb648'){ B.poly(g, '#2a3450', [[x - 9 * z, y - 24 * z], [x + 9 * z, y - 24 * z], [x + 7 * z, y + z], [x - 7 * z, y + z]]); B.poly(g, '#f4fbff', [[x - 8 * z, y - 23 * z], [x + 8 * z, y - 23 * z], [x + 6 * z, y], [x - 6 * z, y]]); if (k > 0){ const h = 20 * z * k; B.poly(g, c, [[x - 6 * z - z * k, y - h], [x + 6 * z + z * k, y - h], [x + 6 * z, y - z], [x - 6 * z, y - z]]); B.box(g, c === '#ffb648' ? '#ffd98a' : '#d89a5c', x - 6 * z, y - h, 12 * z, 2 * z); if (k > 0.9){ B.line(g, '#e8566f', x + 2 * z, y - 18 * z, x + 7 * z, y - 34 * z, 2 * z); B.disc(g, '#fff3df', x - 3 * z, y - 22 * z, 3 * z, 2 * z); B.disc(g, '#9fd06a', x - 3 * z, y - 25 * z, 2 * z, z); } } };
  // the square, and what grew round it. x: its middle, y: the floor. lv 0: a plain box with a square and a cup under a spout; 1: bulbs; 2: wheels as well; 3: a lever, and it hums a tune
  X.button = function (g, x, y, t, o = {}){
    const lv = o.lv || 0, z = o.z || 1, w = 84 * z, h = 118 * z, l = x - w / 2, top = y - h, on = o.on, lit = i => calm() ? i % 2 === 0 : Math.sin(t * 2.2 - i * 0.7) > 0; if (o.glow) B.glow(g, o.glow, x, top + 40 * z, 130 * z, 0.07, 6);
    B.box(g, '#3a4a5c', l - 2, top - 2, w + 4, h + 4); B.box(g, '#b8c8d0', l, top, w, h); B.box(g, '#dfe9ee', l, top, w, 4 * z); B.box(g, '#93a7b2', l + w - 5 * z, top, 5 * z, h);
    // the square
    const q = 26 * z, sx = x - 20 * z, sy = top + (lv > 1 ? 74 : 44) * z, p = on ? 3 * z : 0; B.box(g, '#3a4a5c', sx - q / 2 - 2, sy - q / 2 - 2, q + 4, q + 6 * z); B.box(g, '#a83a4e', sx - q / 2, sy - q / 2 + 4 * z, q, q); B.box(g, on ? '#ffb0bc' : '#e8566f', sx - q / 2, sy - q / 2 + p, q, q); B.box(g, '#ff9fb0', sx - q / 2, sy - q / 2 + p, q, 2 * z);
    // where the cup is
    const cx = x + 20 * z, cy = top + 104 * z; B.box(g, '#3a4a5c', cx - 15 * z, cy - 44 * z, 30 * z, 47 * z); B.box(g, '#22304a', cx - 13 * z, cy - 42 * z, 26 * z, 43 * z); B.box(g, '#8a9cab', cx - 5 * z, cy - 44 * z, 10 * z, 7 * z); if (o.fill > 0 && o.fill < 1) B.box(g, '#ffb648', cx - z, cy - 38 * z, 3 * z, 32 * z); if (o.cup !== false) X.cup(g, cx, cy, o.fill || 0, z * 1.05);
    if (lv > 0){ const m = F(w / (11 * z)); for (let i = 0; i <= m; i++){ B.disc(g, lit(i) ? '#ffe27a' : '#8a7a5a', l + i * w / m, top - 5 * z, 3.4 * z); if (i && i < 9) for (const s of [0, 1]) B.disc(g, lit(i + s * 4) ? '#ffe27a' : '#8a7a5a', l - 5 * z + s * (w + 10 * z), top + i * 13 * z - 6 * z, 3.4 * z); } }
    if (lv > 1){ const u = o.pos || [0, 0, 1]; for (let i = 0; i < 3; i++) X.reel(g, l + 9 * z + i * 23 * z, top + 12 * z, R(20 * z), R(28 * z), [['kid', 'lemon', 'bell'], ['kid', 'coin', 'lemon'], ['kid', 'lemon', 'fish']][i], u[i]); } else { B.box(g, '#22304a', l + 10 * z, top + 9 * z, w - 24 * z, 13 * z); { const k = Math.max(1, R(z * 1.4)); X.text(g, '#8ff0c0', o.sign || 'NINE', x - 2 * z, top + 15.5 * z - k * 2.5, k); } }
    if (lv > 2){ const a = o.arm || 0, ax = l + w + 15 * z, ay = top + (62 - 22 * (1 - a) + 20 * a) * z; B.box(g, '#3a4a5c', l + w, top + 60 * z, 14 * z, 6 * z); B.line(g, '#7c8ba1', ax, top + 63 * z, ax, ay, 3 * z); B.disc(g, '#7a1c30', ax, ay, 6 * z); B.disc(g, '#e8566f', ax, ay, 4.4 * z); }
    return [sx, sy, cx, cy];
  };
  // somebody in a white coat with a clipboard. Penguins, all of them, and they mean no harm. That is rather the trouble
  X.coat = function (A, g, x, y, n, t, o = {}){ const c = A(g, 'doc', x, y, Object.assign({ n, mood: 'calm', t }, o)), s = o.flip ? -1 : 1, k = n / 100, wr = calm() ? 0 : Math.sin(t * 9) * 1.5 * (o.write ? 1 : 0), px = x + s * 17 * k, py = y - 27 * k; B.poly(g, '#5a3a2a', [[px - 10 * k, py - 14 * k], [px + 10 * k, py - 12 * k], [px + 9 * k, py + 12 * k], [px - 11 * k, py + 10 * k]]); B.poly(g, '#fff8ea', [[px - 8 * k, py - 11 * k], [px + 8 * k, py - 9 * k], [px + 7 * k, py + 10 * k], [px - 9 * k, py + 8 * k]]); for (let i = 0; i < 4; i++) B.box(g, '#8fa0b8', px - 6 * k, py + (i * 4 - 6) * k, (11 - i % 2 * 4) * k, 1); B.box(g, '#c9ced8', px - 4 * k, py - 14 * k, 7 * k, 3 * k); B.line(g, '#e8566f', px + 5 * k + wr, py + 3 * k, px + 12 * k + wr, py - 8 * k, Math.max(1, 2 * k)); return c; };
  // the laundry basket: towels, and two ears
  X.basket = function (g, x, y, k = 1){ for (let i = 0; i < 7; i++) B.disc(g, ['#ffffff', '#dfeaf4', '#c8dcec'][i % 3], x - 34 * k + i * 11 * k, y - 36 * k - (i % 2) * 5 * k, 12 * k, 8 * k); B.poly(g, '#6b4a2e', [[x - 45 * k, y - 34 * k], [x + 45 * k, y - 34 * k], [x + 36 * k, y + 1], [x - 36 * k, y + 1]]); B.poly(g, '#c9975a', [[x - 43 * k, y - 32 * k], [x + 43 * k, y - 32 * k], [x + 34 * k, y - 1], [x - 34 * k, y - 1]]); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) if ((i + j) % 2) B.box(g, '#a87840', x - 36 * k + i * 8 * k, y - 28 * k + j * 7 * k, 7 * k, 5 * k); B.box(g, '#e0b478', x - 45 * k, y - 35 * k, 90 * k, 4 * k); };
})(typeof self !== 'undefined' ? self : this);
