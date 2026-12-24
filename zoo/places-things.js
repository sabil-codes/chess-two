// The outdoor things, drawn in code: fences, flower beds, lamp posts, swings, and what each holiday brings. zoo/places.js says how
// big each is and where it may stand. A picture is its foot plus the rows it reaches above (tall); what moves is drawn on top.
(function (root){
  'use strict';
  const A = root.ZooArt, PL = root.ZooPlaces, { px } = A.kit, T = A.T;
  const O = {}, cache = new Map();
  const blob = (g, cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.5) px(g, c, cx + i, cy + j); };
  const oval = (g, cx, cy, rx, ry, c) => { for (let j = -ry; j <= ry; j++){ const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - j * j / (ry * ry + 0.6)))); px(g, c, cx - w, cy + j, w * 2 + 1, 1); } };
  const heart = (g, x, y, c, hi = '#ffffff') => { px(g, c, x, y, 2, 2); px(g, c, x + 3, y, 2, 2); px(g, c, x, y + 1, 5, 2); px(g, c, x + 1, y + 3, 3, 1); px(g, c, x + 2, y + 4, 1, 1); if (hi) px(g, hi, x, y, 1, 1); };
  const shade = (g, x, y, w) => { px(g, 'rgba(0,0,0,0.14)', x + 1, y, w - 2, 3); };
  const flower = (g, x, y, c, eye = '#ffe28a') => { px(g, c, x - 1, y, 3, 1); px(g, c, x, y - 1, 1, 3); px(g, eye, x, y, 1, 1); };
  const FLAGS = ['#ff8fa3', '#ffd166', '#8ecae6', '#b9fbc0', '#c3b8ff'];

  // each draws from the top left of its picture; y0 is where its foot begins (16 px for every tall row)
  const D = {
    stones(g){ for (const [x, y, r, q] of [[4, 4, 4, 3], [12, 6, 3, 2], [6, 12, 4, 2], [13, 13, 2, 2]]){ oval(g, x, y + 1, r, q, '#9b968c'); oval(g, x, y, r, q, '#cfc8bb'); px(g, '#e6e0d4', x - r + 2, y - q + 1, r, 1); } },
    brick(g){ px(g, '#b0604c', 0, 0, 16, 16); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++){ const x = i * 8 + (j % 2 ? 4 : 0), a = Math.max(0, x), b = Math.min(16, x + 7); if (b > a){ px(g, (i + j) % 3 ? '#d08468' : '#c97860', a, j * 4, b - a, 3); px(g, '#e09b80', a, j * 4, b - a, 1); } } },
    fence(g, y0, n){ // n: which neighbours are fences too, so a row joins up whichever way it runs
      const rail = (x, w) => { px(g, '#d9d2c6', x, 5, w, 3); px(g, '#ffffff', x, 5, w, 2); px(g, '#d9d2c6', x, 10, w, 3); px(g, '#ffffff', x, 10, w, 2); };
      if (n.w || !(n.n || n.s || n.e)) rail(0, 8); if (n.e || !(n.n || n.s || n.w)) rail(8, 8);
      if (n.n){ px(g, '#ffffff', 7, 0, 2, 6); } if (n.s){ px(g, '#ffffff', 7, 8, 2, 8); px(g, '#d9d2c6', 9, 8, 1, 8); }
      const post = x => { px(g, 'rgba(0,0,0,0.12)', x, 14, 5, 2); px(g, '#ffffff', x, 2, 4, 13); px(g, '#ffffff', x + 1, 1, 2, 1); px(g, '#d9d2c6', x + 3, 2, 1, 13); };
      if (n.n || n.s) post(6); else { post(2); post(10); } },
    hedge(g){ shade(g, 0, 13, 16); px(g, '#2f7d43', 1, 4, 14, 11); px(g, '#3f9a55', 1, 3, 14, 8); for (const [x, y] of [[3, 4], [7, 6], [11, 4], [5, 9], [12, 9], [9, 3]]) px(g, '#62c06d', x, y, 2, 1); for (const [x, y] of [[4, 11], [10, 12], [13, 7]]) px(g, '#256a37', x, y, 2, 1); },
    daisies(g){ for (const [x, y] of [[3, 4], [9, 3], [13, 7], [5, 9], [10, 11], [2, 13], [14, 14]]){ px(g, '#4f9a48', x, y + 1, 1, 2); flower(g, x, y, '#ffffff', '#ffc94d'); } },
    tulips(g){ px(g, '#7a5236', 0, 6, 32, 10); px(g, '#94673f', 1, 7, 30, 8); for (let i = 0; i < 9; i++){ const x = 2 + i * 3.4 | 0, y = 3 + (i % 2) * 3, c = ['#ff6f91', '#ffd166', '#ff9f6e', '#c78bff'][i % 4]; px(g, '#3d9c53', x + 1, y + 4, 1, 6); px(g, '#4db160', x, y + 7, 1, 3); px(g, c, x, y, 3, 4); px(g, '#fff3e0', x, y, 1, 1); px(g, c, x + 1, y - 1, 1, 1); } px(g, '#5d3d29', 0, 15, 32, 1); },
    roses(g){ px(g, '#7a5236', 0, 8, 32, 8); for (const x of [5, 12, 19, 26]){ blob(g, x, 9, 4, '#2f8a4a'); blob(g, x - 1, 8, 2, '#45a85a'); } for (const [x, y] of [[4, 6], [9, 10], [13, 6], [17, 9], [21, 6], [26, 9], [28, 5]]){ px(g, '#d1495b', x - 1, y - 1, 3, 3); px(g, '#ff7b9c', x, y - 1, 1, 1); px(g, '#ff9fb5', x - 1, y, 1, 1); } px(g, '#5d3d29', 0, 15, 32, 1); },
    lamppost(g){ shade(g, 3, 29, 10); px(g, '#3f4a5c', 7, 8, 2, 22); px(g, '#5b6880', 7, 8, 1, 22); px(g, '#3f4a5c', 5, 28, 6, 3); px(g, '#3f4a5c', 4, 1, 8, 1); px(g, '#3f4a5c', 6, 0, 4, 1); px(g, '#ffe8a3', 5, 2, 6, 6); px(g, '#fffbe0', 6, 3, 2, 3); px(g, '#3f4a5c', 4, 2, 1, 6); px(g, '#3f4a5c', 11, 2, 1, 6); px(g, '#3f4a5c', 5, 8, 6, 1); },
    bench(g){ shade(g, 1, 14, 30); px(g, '#8a5a40', 2, 3, 28, 3); px(g, '#a8734f', 2, 3, 28, 1); px(g, '#8a5a40', 2, 7, 28, 1); px(g, '#c08a5c', 1, 9, 30, 3); px(g, '#d9a878', 1, 9, 30, 1); for (const x of [3, 27]){ px(g, '#4a5263', x, 2, 2, 13); } },
    lovebench(g){ D.bench(g); px(g, '#ff9fb5', 1, 9, 30, 2); heart(g, 13, 2, '#ff5d8f'); px(g, '#ffd6e0', 5, 7, 5, 3); px(g, '#ffd6e0', 22, 7, 5, 3); },
    birdbath(g){ shade(g, 3, 13, 10); px(g, '#b5ad9e', 6, 7, 4, 7); px(g, '#cfc8bb', 6, 7, 2, 7); px(g, '#b5ad9e', 4, 13, 8, 2); oval(g, 8, 5, 6, 2, '#b5ad9e'); oval(g, 8, 4, 6, 2, '#e0dacd'); oval(g, 8, 4, 4, 1, '#7fcff2'); px(g, '#8a5a40', 11, 1, 3, 2); px(g, '#ff8f6b', 11, 2, 2, 1); px(g, '#ffd166', 14, 2, 1, 1); },
    sandbox(g){ px(g, '#8a5a40', 0, 0, 32, 32); px(g, '#c08a5c', 1, 1, 30, 30); px(g, '#8a5a40', 3, 3, 26, 26); px(g, '#f2dca6', 4, 4, 24, 24); for (const [x, y] of [[8, 10], [20, 8], [14, 20], [24, 24], [7, 24], [22, 15]]) px(g, '#dfc386', x, y, 2, 1); px(g, '#e4c98c', 7, 13, 9, 4); px(g, '#f8e8bd', 8, 10, 7, 4); px(g, '#e4c98c', 8, 9, 1, 2); px(g, '#e4c98c', 11, 9, 1, 2); px(g, '#e4c98c', 14, 9, 1, 2); px(g, '#ff6f91', 19, 18, 5, 5); px(g, '#ff9fb5', 19, 18, 5, 1); px(g, '#4f6d7a', 9, 22, 6, 1); px(g, '#ffd166', 14, 21, 3, 3); },
    archway(g){ for (const x of [2, 27]){ px(g, '#e8dccb', x, 8, 3, 23); px(g, '#c9b99f', x + 2, 8, 1, 23); } for (let a = 0; a <= 40; a++){ const k = a / 40 * Math.PI, x = 16 - Math.cos(k) * 13, y = 13 - Math.sin(k) * 10; blob(g, Math.round(x), Math.round(y), 2, a % 3 ? '#45a85a' : '#2f8a4a'); } for (let a = 0; a <= 9; a++){ const k = a / 9 * Math.PI; flower(g, Math.round(16 - Math.cos(k) * 13), Math.round(13 - Math.sin(k) * 10), ['#ffffff', '#ff9fb5', '#ffd166'][a % 3]); } for (const [x, y] of [[3, 18], [28, 21], [3, 26], [28, 15]]) blob(g, x, y, 1, '#45a85a'); },
    heartarch(g){ for (const x of [2, 27]){ px(g, '#ffffff', x, 9, 3, 22); px(g, '#f3c4d0', x + 2, 9, 1, 22); } for (let k = 0; k <= 80; k++){ const a = k / 80 * Math.PI * 2, x = 15.5 + 12.5 * Math.pow(Math.sin(a), 3), y = 9 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.66; px(g, k % 8 < 4 ? '#ff5d8f' : '#ff9fb5', Math.round(x) - 1, Math.round(y) - 1, 3, 3); } },
    balloons(g){ shade(g, 5, 29, 7); px(g, '#b88ad0', 6, 25, 4, 5); for (const [x, y] of [[2, 3], [9, 1], [6, 9]]) for (let k = 0; k < 14; k++) px(g, 'rgba(120,90,110,0.7)', Math.round(x + 3 + (8 - x - 3) * k / 14), y + 6 + Math.round((25 - y - 6) * k / 14), 1, 1 + (k % 2)); for (const [x, y, c] of [[1, 2, '#ff8fa3'], [9, 0, '#ff5d8f'], [5, 8, '#ffc2d1']]){ px(g, c, x, y, 3, 4); px(g, c, x + 3, y, 3, 4); px(g, c, x, y + 2, 6, 3); px(g, c, x + 1, y + 5, 4, 1); px(g, c, x + 2, y + 6, 2, 1); px(g, '#ffffff', x + 1, y + 1, 1, 1); } },
    bunting(g){ for (const x of [1, 45]){ px(g, '#c9b99f', x, 4, 2, 27); px(g, '#fff3e0', x, 4, 1, 27); px(g, '#ffd166', x, 2, 2, 2); } const at = x => 6 + Math.round(Math.sin((x - 2) / 43 * Math.PI) * 5); for (let x = 2; x < 46; x++) px(g, '#8a6f7c', x, at(x), 1, 1); for (let k = 0; k < 6; k++){ const x = 5 + k * 7; for (let r = 0; r < 6; r++) px(g, FLAGS[k % 5], x + Math.floor(r / 2), at(x + 2) + 1 + r, 6 - Math.floor(r / 2) * 2, 1); } },
    pram(g){ shade(g, 2, 14, 12); px(g, '#6fa8c9', 2, 6, 11, 5); px(g, '#8ecae6', 2, 6, 11, 2); for (let k = 0; k < 6; k++) px(g, k % 2 ? '#8ecae6' : '#b8e0f2', 2, 1 + k, 3 + k, 1); px(g, '#ffffff', 6, 5, 6, 2); px(g, '#8a6f7c', 13, 3, 1, 5); px(g, '#8a6f7c', 13, 3, 2, 1); for (const x of [3, 10]){ px(g, '#4a3540', x, 11, 3, 3); px(g, '#e6e0d4', x + 1, 12, 1, 1); } },
    blossomtree(g){ shade(g, 7, 29, 19); px(g, '#7a5236', 14, 18, 5, 12); px(g, '#5d3d29', 17, 18, 2, 12); blob(g, 16, 11, 11, '#d985a8'); blob(g, 8, 14, 7, '#d985a8'); blob(g, 24, 14, 7, '#d985a8'); blob(g, 14, 8, 8, '#f2a9c4'); blob(g, 21, 10, 6, '#e796b6'); blob(g, 7, 13, 4, '#f2a9c4'); blob(g, 11, 6, 4, '#fbd0e0'); for (const [x, y] of [[5, 15], [12, 13], [19, 6], [25, 13], [16, 17], [9, 9]]) flower(g, x, y, '#ffffff', '#ff8fb0'); for (const [x, y] of [[4, 28], [25, 30], [11, 30]]) px(g, '#fbd0e0', x, y, 2, 1); },
    sprinkler(g){ oval(g, 8, 13, 5, 1, '#5bb6e6'); px(g, '#4f6d7a', 6, 11, 4, 2); px(g, '#ffd166', 7, 7, 2, 4); px(g, '#ff8f6b', 5, 6, 6, 2); px(g, '#6cc7a8', 10, 12, 6, 1); },
    paddling(g){ oval(g, 16, 17, 15, 13, '#d1637c'); oval(g, 16, 15, 15, 13, '#ff8fa3'); for (let k = 0; k < 12; k++){ const a = k / 12 * 6.283; px(g, '#ffffff', Math.round(16 + Math.cos(a) * 13.5) - 1, Math.round(15 + Math.sin(a) * 11.5) - 1, 3, 2); } oval(g, 16, 15, 12, 10, '#5bb6e6'); oval(g, 15, 13, 9, 6, '#7fcff2'); },
    icecart(g){ shade(g, 2, 29, 28); px(g, '#ffffff', 3, 16, 26, 11); px(g, '#ff9fb5', 3, 16, 26, 3); px(g, '#f1d5de', 3, 25, 26, 2); for (let k = 0; k < 7; k++){ px(g, k % 2 ? '#ffffff' : '#ff8fa3', 2 + k * 4, 2, 4, 4); px(g, k % 2 ? '#ffffff' : '#ff8fa3', 3 + k * 4, 6, 2, 1); } px(g, '#c9b99f', 4, 6, 1, 10); px(g, '#c9b99f', 27, 6, 1, 10); for (const x of [6, 22]){ px(g, '#4a5263', x, 26, 5, 5); px(g, '#d9d2c6', x + 2, 28, 1, 1); } px(g, '#e0a868', 14, 21, 4, 3); px(g, '#e0a868', 15, 24, 2, 1); px(g, '#ffd6e0', 13, 18, 3, 3); px(g, '#b9fbc0', 16, 18, 3, 3); },
    pumpkin(g){ shade(g, 1, 13, 14); oval(g, 4, 9, 3, 5, '#d9691f'); oval(g, 12, 9, 3, 5, '#d9691f'); oval(g, 8, 9, 4, 5, '#f08a35'); px(g, '#ffb066', 6, 5, 1, 6); px(g, '#c25a18', 5, 6, 1, 7); px(g, '#c25a18', 11, 6, 1, 7); px(g, '#4f7a3a', 7, 1, 2, 4); px(g, '#6a9a4a', 9, 2, 3, 1); },
    haybales(g){ shade(g, 1, 14, 30); for (const [x, y, w] of [[1, 6, 15], [16, 6, 15], [9, 0, 14]]){ px(g, '#d9a93f', x, y, w, 9); px(g, '#f0cb67', x, y, w, 3); for (let k = 0; k < 4; k++) px(g, '#c08f2c', x + 1 + k * 4, y + 4 + (k % 2) * 2, 2, 1); px(g, '#a8683f', x + 3, y, 1, 9); px(g, '#a8683f', x + w - 4, y, 1, 9); } },
    scarecrow(g){ shade(g, 4, 29, 8); px(g, '#8a5a40', 7, 14, 2, 16); px(g, '#8a5a40', 1, 15, 14, 1); px(g, '#5f86b8', 4, 13, 8, 9); px(g, '#5f86b8', 1, 14, 14, 3); px(g, '#ff8fa3', 6, 17, 3, 3); px(g, '#ffd166', 0, 14, 2, 3); px(g, '#ffd166', 14, 14, 2, 3); px(g, '#f2d3a0', 4, 5, 8, 7); px(g, '#4a3540', 6, 8, 1, 1); px(g, '#4a3540', 9, 8, 1, 1); px(g, '#c0646a', 6, 10, 4, 1); px(g, '#ff9fb5', 5, 9, 1, 1); px(g, '#ff9fb5', 10, 9, 1, 1); px(g, '#b5793a', 2, 4, 12, 2); px(g, '#c98a4a', 5, 0, 6, 4); px(g, '#d1495b', 5, 3, 6, 1); px(g, '#ffd166', 5, 12, 6, 1); },
    lanternrow(g){ for (const x of [1, 45]){ px(g, '#5b4a3a', x, 3, 2, 28); px(g, '#7c6650', x, 3, 1, 28); } const at = x => 4 + Math.round(Math.sin((x - 2) / 43 * Math.PI) * 4); for (let x = 2; x < 46; x++) px(g, '#5b4a3a', x, at(x), 1, 1); for (let k = 0; k < 4; k++){ const x = 6 + k * 10, y = at(x + 2) + 1, c = ['#ff8f6b', '#ffd166', '#ff8fa3', '#9ad7e8'][k]; px(g, '#5b4a3a', x + 2, y, 2, 1); px(g, c, x, y + 1, 6, 6); px(g, '#fff6d6', x + 2, y + 3, 2, 2); px(g, '#5b4a3a', x + 1, y + 7, 4, 1); } },
    snowfriend(g){ shade(g, 2, 29, 12); blob(g, 8, 24, 6, '#dbe7f2'); blob(g, 7, 23, 5, '#ffffff'); blob(g, 8, 14, 4, '#dbe7f2'); blob(g, 7, 13, 4, '#ffffff'); px(g, '#4a3540', 6, 12, 1, 1); px(g, '#4a3540', 9, 12, 1, 1); px(g, '#ff9f43', 7, 14, 4, 1); px(g, '#6cc7a8', 4, 17, 9, 2); px(g, '#6cc7a8', 11, 18, 2, 5); px(g, '#4aa386', 5, 7, 7, 3); px(g, '#6cc7a8', 5, 6, 7, 2); px(g, '#ffffff', 7, 4, 3, 2); px(g, '#4a3540', 7, 21, 1, 1); px(g, '#4a3540', 7, 24, 1, 1); px(g, '#7a5236', 0, 18, 3, 1); px(g, '#7a5236', 13, 17, 3, 1); },
    lighttree(g){ shade(g, 5, 45, 22); px(g, '#7a5236', 14, 38, 4, 8); for (const [y, w] of [[6, 6], [14, 10], [23, 13], [32, 15]]) for (let r = 0; r < 10; r++){ const k = Math.round(2 + (w - 2) * r / 9); px(g, r > 7 ? '#256a4a' : '#2f8a5a', 16 - k, y + r - 2, k * 2, 1); px(g, '#4bab74', 16 - k + 1, y + r - 2, Math.max(1, k - 3), 1); } px(g, '#ffd166', 15, 0, 2, 5); px(g, '#ffd166', 13, 1, 6, 2); },
    swings(g){ shade(g, 2, 29, 28); for (const x of [1, 28]){ px(g, '#d1637c', x, 2, 3, 28); px(g, '#ff8fa3', x, 2, 2, 28); } px(g, '#d1637c', 1, 1, 30, 3); px(g, '#ff8fa3', 1, 1, 30, 2); },
    pondlet(g){ oval(g, 24, 17, 23, 13, '#8f897d'); oval(g, 24, 15, 23, 14, '#b5ad9e'); for (let k = 0; k < 18; k++){ const a = k / 18 * 6.283; px(g, k % 2 ? '#cfc8bb' : '#e0dacd', Math.round(24 + Math.cos(a) * 21) - 2, Math.round(15 + Math.sin(a) * 12.5) - 1, 4, 3); } oval(g, 24, 15, 19, 11, '#5bb6e6'); oval(g, 23, 13, 14, 7, '#6cc3ec'); oval(g, 33, 19, 3, 2, '#45a85a'); oval(g, 15, 20, 3, 1, '#45a85a'); flower(g, 33, 18, '#ffd6e0'); },
  };
  // what moves. (x, y): the top left of the picture; lit: 0 by day to 1 at night
  const twinkle = (g, t, list, x, y) => list.forEach(([a, b, c], i) => { if (Math.sin(t * 2.2 + i * 2.1) > -0.35){ px(g, c, x + a, y + b, 2, 2); px(g, '#ffffff', x + a, y + b, 1, 1); } });
  const L = {
    swings(g, x, y, t){ for (const [k, sx] of [[0, 5], [1, 18]]){ const a = Math.sin(t * 1.6 + k * 0.7) * 2.4; g.strokeStyle = '#8a6f7c'; g.lineWidth = 0.7; for (const d of [0, 7]){ g.beginPath(); g.moveTo(x + sx + d + 0.5, y + 4); g.lineTo(x + sx + d + a + 0.5, y + 22 - Math.abs(a) * 0.3); g.stroke(); } px(g, '#ffd166', Math.round(x + sx + a) - 1, Math.round(y + 21 - Math.abs(a) * 0.3), 10, 2); } },
    sprinkler(g, x, y, t){ for (let k = 0; k < 18; k++){ const p = (t * 0.9 + k * 0.137) % 1, a = Math.sin(t * 1.3 + (k % 3)) * 0.9 + (k % 3 - 1) * 0.7, d = p * 17; px(g, 'rgba(170,225,250,' + (0.95 - p * 0.6) + ')', Math.round(x + 8 + a * d), Math.round(y + 6 - Math.sin(p * Math.PI) * 13 + p * 5), 1, p < 0.5 ? 2 : 1); } },
    pondlet(g, x, y, t){ for (let k = 0; k < 4; k++){ const p = Math.floor(t * 2 + k * 1.7) % 6; px(g, '#a5dff7', x + 11 + k * 6 + p, y + 9 + (k * 5) % 11, 4, 1); } },
    paddling(g, x, y, t){ for (let k = 0; k < 3; k++){ const p = Math.floor(t * 2 + k * 1.7) % 5; px(g, '#c3ecfb', x + 8 + k * 5 + p, y + 9 + (k * 5) % 11, 4, 1); } const b = Math.sin(t * 1.7); px(g, '#ffd166', Math.round(x + 19 + b * 2), y + 15, 5, 3); px(g, '#ffd166', Math.round(x + 22 + b * 2), y + 12, 3, 3); px(g, '#ff8f43', Math.round(x + 25 + b * 2), y + 13, 1, 1); },
    lighttree(g, x, y, t){ twinkle(g, t, [[14, 9, '#ff8fa3'], [18, 13, '#ffd166'], [10, 18, '#8ecae6'], [17, 20, '#ff8f6b'], [21, 23, '#c3b8ff'], [8, 27, '#ffd166'], [15, 28, '#b9fbc0'], [23, 30, '#ff8fa3'], [5, 36, '#ff8f6b'], [12, 36, '#8ecae6'], [19, 37, '#ffd166'], [26, 38, '#c3b8ff']], x, y); },
    balloons(){},
  };
  // where a thing shines from, in pixels from its picture's top left, and how far
  const GLOW = { lamppost: [[8, 5, 46]], lanternrow: [[9, 9, 24], [19, 11, 24], [29, 11, 24], [39, 9, 24]], lighttree: [[16, 24, 50]] };

  O.topOf = d => (d.tall || 0) * T;
  // the still picture; n: the neighbours a fence joins up with
  O.picture = function (id, n){
    const d = PL.BY_OUT[id], key = id + (n ? '' + +!!n.n + +!!n.e + +!!n.s + +!!n.w : ''); let c = cache.get(key);
    if (!c){ c = document.createElement('canvas'); c.width = d.w * T; c.height = d.h * T + O.topOf(d); if (D[id]) D[id](c.getContext('2d'), O.topOf(d), n || {}); cache.set(key, c); }
    return c;
  };
  O.draw = function (g, p, t, placed){
    const d = PL.BY_OUT[p.item]; if (!d) return;
    let n; if (p.item === 'fence'){ const is = (x, y) => placed.some(q => q.item === 'fence' && q.x === x && q.y === y); n = { n: is(p.x, p.y - 1), s: is(p.x, p.y + 1), e: is(p.x + 1, p.y), w: is(p.x - 1, p.y) }; }
    const x = p.x * T, y = p.y * T - O.topOf(d), bob = p.item === 'balloons' ? Math.round(Math.sin(t * 1.4 + p.x)) : 0;
    g.drawImage(O.picture(p.item, n), x, y + bob); if (L[p.item]) L[p.item](g, x, y, t);
  };
  O.glows = p => { const d = PL.BY_OUT[p.item]; return (GLOW[p.item] || []).map(([x, y, r]) => [p.x * T + x, p.y * T - O.topOf(d) + y, r]); };
  O.has = id => !!D[id];
  O.kit = { blob, oval, heart, shade, flower, twinkle, FLAGS };
  root.ZooThings = O;
})(typeof self !== 'undefined' ? self : this);
