// The other places, the seasons and the weather, drawn in code: the ground of each area from its map in zoo/places.js, the trees,
// huts and cribs that stand there, the yard in four seasons, night with its lamps, rain, petals, leaves and snow.
(function (root){
  'use strict';
  const A = root.ZooArt, PL = root.ZooPlaces, TH = root.ZooThings, { px, rngOf } = A.kit, { blob, oval, heart, shade, flower, twinkle, FLAGS } = TH.kit, T = A.T;
  const P = {}, cache = new Map();
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const kept = (key, f) => { let c = cache.get(key); if (!c){ c = f(); cache.set(key, c); } return c; };

  // ---------- seasons ----------
  // The yard's own colours are swapped one for one, so nothing in it moves: only its paint changes. Summer is the yard as it always was.
  const LEAVES = ['#2f8a4a', '#45a85a', '#3d9c53', '#62c06d', '#256a4a'], GRASS = ['#7cc36a', '#79bf66', '#5fa556'], BUSH = ['#3b9a50', '#4db160'], PATH = ['#e8cf9a', '#d9bb80'];
  const swap = (from, to) => from.map((c, i) => [c, to[i]]);
  const PAINT = {
    spring: [...swap(LEAVES, ['#d985a8', '#f2a9c4', '#e796b6', '#fbd0e0', '#c06f93']), ...swap(GRASS, ['#8ccf74', '#88cb70', '#6bb35c'])],
    summer: [],
    autumn: [...swap(LEAVES, ['#b5532e', '#d9793a', '#c9652f', '#f0a848', '#96421f']), ...swap(GRASS, ['#b0b85c', '#abb358', '#8f9a46']), ...swap(BUSH, ['#9a6238', '#c0843f'])],
    winter: [...swap(LEAVES, ['#5a8a86', '#d3e6ee', '#a4c6cd', '#ffffff', '#467470']), ...swap(GRASS, ['#eef4fa', '#e8f0f7', '#cfdce9']), ...swap(BUSH, ['#6b9792', '#dfecf2']), ...swap(PATH, ['#ddd2c0', '#c9bca6']), ['#ff9fb5', '#e8f0f7'], ['#c9a7ff', '#eef4fa'], ['#ffe28a', '#dbe6f0']],
  };
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  P.PAINT = PAINT;
  // a copy of a picture in the season's colours. The soft shadows under trees are the same colours a little darker, so they are swapped too.
  P.repaint = function (canvas, season){
    const list = PAINT[season]; if (!list || !list.length) return canvas;
    const c = make(canvas.width, canvas.height), g = c.getContext('2d'); g.drawImage(canvas, 0, 0);
    const map = new Map();
    for (const dark of [0.14, 0.12, 0.1, 0]) for (const [a, b] of list){ const f = rgb(a).map(v => Math.round(v * (1 - dark))), to = rgb(b).map(v => Math.round(v * (1 - dark))); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++){ if (!dark && (i || j || k)) continue; map.set((f[0] + i) << 16 | (f[1] + j) << 8 | f[2] + k, to); } }
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4){ const to = map.get(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); if (to && d[i + 3]){ d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; } }
    g.putImageData(im, 0, 0); return c;
  };
  // the yard as the season has it, with snow lying on the roof and the fence in winter
  P.yard = season => kept('yard:' + season, () => {
    const c = P.repaint(A.yard().canvas, season); if (season !== 'winter') return c;
    const g = c.getContext('2d'), x = 4 * T, y = 2 * T, W = 5 * T;
    for (let r = 0; r < 13; r++){ const inset = Math.max(0, 26 - r) * 0.55, wave = r > 8 ? Math.round(Math.sin(r * 2) * 2) : 0; px(g, r % 5 ? '#ffffff' : '#e3edf6', Math.round(x + inset - 5 - wave), y + r - 1, Math.round(W - inset * 2 + 10 + wave * 2), 1); }
    for (let k = 0; k < 11; k++) px(g, '#ffffff', x - 2 + k * 8, y + 11, 5, 2 + (k * 3) % 4);
    px(g, '#ffffff', x + W - 18, y - 5, 12, 3); px(g, '#ffffff', x - 4, y + 25, W + 8, 2); for (let k = 0; k < 9; k++) px(g, '#dff0fa', x + 1 + k * 10, y + 27, 1, 2 + (k * 5) % 4);
    for (let i = 0; i < 30; i++) if (i !== 15){ px(g, '#ffffff', i * T, 19 * T + 5, T, 2); px(g, '#ffffff', i * T + 2, 19 * T + 2, 3, 2); px(g, '#ffffff', i * T + 10, 19 * T + 2, 3, 2); }
    px(g, '#ffffff', 8 * T + 1, 9 * T + 1, 14, 2);
    return c;
  });

  // ---------- the ground of each area ----------
  const SAND = ['#f3dfae', '#f0dba8', '#dcc188'];
  const grassy = (g, m, R) => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++){ px(g, GRASS[(x + y) % 2], x * T, y * T, T, T); for (let k = 0; k < 3; k++){ const a = x * T + Math.floor(R() * 14), b = y * T + Math.floor(R() * 14); px(g, GRASS[2], a, b, 1, 2); px(g, GRASS[2], a + 2, b + 1); } } };
  // a path with soft, uneven edges instead of square tiles
  const trail = (g, m, R, cols) => m.rows.forEach((row, y) => row.forEach((c, x) => {
    if (!',>='.includes(c)) return;
    const on = (i, j) => i < 0 || j < 0 || i >= m.w || j >= m.h || ',>='.includes(m.rows[j][i]); px(g, cols[0], x * T, y * T, T, T);
    for (let k = 0; k < 4; k++) px(g, cols[1], x * T + Math.floor(R() * 14), y * T + Math.floor(R() * 15), 2, 1);
    for (let k = 0; k < T; k += 2){ if (!on(x - 1, y)) px(g, GRASS[2], x * T, y * T + k, 1 + Math.floor(R() * 3), 2); if (!on(x + 1, y)){ const w = 1 + Math.floor(R() * 3); px(g, GRASS[2], x * T + T - w, y * T + k, w, 2); } if (!on(x, y - 1)) px(g, GRASS[2], x * T + k, y * T, 2, 1 + Math.floor(R() * 2)); if (!on(x, y + 1)) px(g, GRASS[2], x * T + k, y * T + 14, 2, 2); }
  }));
  const small = { // what lies about, a tile each
    s(g, x, y, k){ if (k % 3 === 0){ px(g, '#ff9f8a', x + 7, y + 4, 2, 8); px(g, '#ff9f8a', x + 4, y + 7, 8, 2); px(g, '#ff9f8a', x + 5, y + 10, 2, 2); px(g, '#ff9f8a', x + 9, y + 10, 2, 2); px(g, '#ffc9b8', x + 7, y + 7, 1, 1); } else { const c = k % 3 === 1 ? ['#ffd6e0', '#e8a0b4'] : ['#ffffff', '#c9b99f']; px(g, c[0], x + 5, y + 6, 6, 3); px(g, c[0], x + 6, y + 5, 4, 5); px(g, c[1], x + 6, y + 7, 1, 2); px(g, c[1], x + 9, y + 7, 1, 2); px(g, c[1], x + 7, y + 9, 2, 1); } },
    r(g, x, y){ px(g, 'rgba(0,0,0,0.12)', x + 1, y + 13, 14, 2); oval(g, x + 8, y + 9, 6, 5, '#8f8a99'); oval(g, x + 7, y + 7, 5, 3, '#b3aebd'); px(g, '#cfcad8', x + 4, y + 5, 3, 1); px(g, '#6cae7a', x + 10, y + 11, 3, 1); },
    R(g, x, y){ px(g, 'rgba(0,0,0,0.12)', x + 2, y + 13, 12, 2); px(g, '#7f86a8', x + 4, y + 3, 8, 11); px(g, '#a3aacb', x + 4, y + 3, 5, 9); px(g, '#c5cbe6', x + 5, y + 2, 5, 2); px(g, '#bfe9ff', x + 6, y + 6, 2, 3); px(g, '#bfe9ff', x + 5, y + 7, 4, 1); },
    t(g, x, y){ px(g, '#ffffff', x + 3, y, 10, 16); for (let k = 0; k < 4; k++) px(g, k % 2 ? '#ffd166' : '#ff8fa3', x + 3, y + k * 4, 10, 2); },
    o(g, x, y){ for (const [a, b, d] of [[8, 13, -1], [8, 13, 1], [8, 12, 0]]) for (let k = 0; k < 8; k++){ const i = x + a + Math.round(d * k * 0.8), j = y + b - k + (d ? Math.floor(k * k / 14) : 0); px(g, k % 2 ? '#4db160' : '#3b9a50', i - 1, j, 3, 1); } },
    m(g, x, y, k){ for (const [a, b, s] of [[4, 7, 1], [9, 5, 0]]){ px(g, '#fff3e0', x + a + 1, y + b + 3, 2, 4 - s); px(g, k % 2 ? '#e36d6d' : '#d99a5a', x + a - 1, y + b, 6, 3); px(g, k % 2 ? '#e36d6d' : '#d99a5a', x + a, y + b - 1, 4, 1); px(g, '#ffffff', x + a, y + b, 1, 1); px(g, '#ffffff', x + a + 3, y + b + 1, 1, 1); } },
    w(g, x, y, k){ const c = ['#ffffff', '#c9a7ff', '#ff9fb5', '#9ad7e8'][k % 4]; flower(g, x + 5, y + 6, c); flower(g, x + 11, y + 11, c); px(g, GRASS[2], x + 5, y + 8, 1, 2); px(g, GRASS[2], x + 11, y + 13, 1, 2); },
    g(g, x, y){ for (const [a, b] of [[4, 6], [10, 9]]){ px(g, '#dff7ff', x + a + 1, y + b + 3, 1, 3); px(g, '#7fe0d0', x + a - 1, y + b, 5, 3); px(g, '#c8fff2', x + a, y + b, 2, 1); } },
    c(g, x, y, k){ px(g, 'rgba(0,0,0,0.12)', x + 2, y + 14, 12, 2); px(g, '#c0703f', x + 4, y + 9, 8, 6); px(g, '#d98a5a', x + 3, y + 8, 10, 2); if (k % 2){ blob(g, x + 8, y + 5, 4, '#3b9a50'); blob(g, x + 7, y + 4, 2, '#62c06d'); px(g, '#ff8fa3', x + 5, y + 4, 2, 2); px(g, '#ffd166', x + 10, y + 5, 2, 2); } else for (const [a, h] of [[5, 6], [8, 8], [10, 5]]) px(g, '#45a85a', x + a, y + 8 - h, 2, h); },
    y(g, x, y, k){ if (k % 3 === 0) blob(g, x + 8, y + 9, 4, '#ff8fa3'), px(g, '#ffffff', x + 6, y + 7, 2, 1); else for (const [a, b, c] of [[2, 8, '#8ecae6'], [8, 8, '#ffd166'], [5, 3, '#b9fbc0']]){ px(g, c, x + a, y + b, 6, 5); px(g, '#ffffff', x + a, y + b, 6, 1); px(g, 'rgba(74,53,64,0.35)', x + a + 2, y + b + 2, 2, 2); } },
  };
  function scatter(g, m, only){ m.rows.forEach((row, y) => row.forEach((c, x) => { if (small[c] && (!only || only.includes(c))) small[c](g, x * T, y * T, x * 7 + y * 3); })); }
  const GROUND = {
    beach(g, m, R){
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++){ px(g, SAND[(x + y) % 2], x * T, y * T, T, T); for (let k = 0; k < 3; k++) px(g, SAND[2], x * T + Math.floor(R() * 15), y * T + Math.floor(R() * 15), 1 + Math.floor(R() * 2), 1); }
      m.rows.forEach((row, y) => row.forEach((c, x) => { // wet sand by the water, and boards
        if (c === '~') for (const [i, j] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (m.rows[y + j] && m.rows[y + j][x + i] && m.rows[y + j][x + i] !== '~' && m.rows[y + j][x + i] !== ',') px(g, '#d9bd86', (x + i) * T + (i < 0 ? 10 : 0), (y + j) * T + (j < 0 ? 10 : 0), i ? 6 : T, j ? 6 : T);
      }));
      m.rows.forEach((row, y) => row.forEach((c, x) => { if (!',>'.includes(c)) return; const across = y === 19 && (x < 10 || x > 11); px(g, '#c99b6b', x * T, y * T, T, T); for (let k = 0; k < 4; k++) if (across){ px(g, '#ddb183', x * T + k * 4, y * T, 3, T); } else px(g, '#ddb183', x * T, y * T + k * 4, T, 3); px(g, '#a47447', x * T + 3, y * T + 1, 1, 1); px(g, '#a47447', x * T + 12, y * T + 9, 1, 1); }));
      scatter(g, m);
    },
    forest(g, m, R){ grassy(g, m, R); for (let k = 0; k < 160; k++) px(g, k % 2 ? '#6bb05b' : '#5fa556', Math.floor(R() * m.w * T), Math.floor(R() * m.h * T), 3, 1); trail(g, m, R, PATH);
      m.rows.forEach((row, y) => row.forEach((c, x) => { if (c !== '=') return; px(g, '#8a5a40', x * T, y * T, T, T); for (let k = 0; k < 4; k++) px(g, '#c08a5c', x * T, y * T + k * 4, T, 3); if (m.rows[y][x - 1] !== '=') px(g, '#6b4430', x * T, y * T, 2, T); if (m.rows[y][x + 1] !== '=') px(g, '#6b4430', x * T + 14, y * T, 2, T); }));
      scatter(g, m); },
    meadow(g, m, R){ grassy(g, m, R); trail(g, m, R, ['#cfc3a8', '#b8ab8e']); scatter(g, m); },
    greenhouse(g, m, R){
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (y > 1){ px(g, (x + y) % 2 ? '#d9cbb2' : '#d3c4a9', x * T, y * T, T, T); px(g, '#c2b293', x * T, y * T + 15, T, 1); px(g, '#c2b293', x * T + 15, y * T, 1, T); if (R() < 0.25) px(g, '#8fb87a', x * T + Math.floor(R() * 10), y * T + 14, 4, 2); }
      m.rows.forEach((row, y) => row.forEach((c, x) => { if (',>'.includes(c)){ px(g, '#efe6d2', x * T, y * T, T, T); px(g, '#dccfb4', x * T, y * T + 7, T, 1); px(g, '#dccfb4', x * T + (y % 2 ? 5 : 11), y * T, 1, 7); } }));
      px(g, '#b9dfe6', 0, 0, m.w * T, 2 * T); for (let x = 0; x < m.w; x++){ px(g, '#d5eff2', x * T + 3, 2, 5, 26); px(g, '#ffffff', x * T + 4, 4, 2, 12); } // glass
      for (let x = 0; x <= m.w; x++) px(g, '#f4f1ea', x * T - 1, 0, 3, 2 * T); px(g, '#f4f1ea', 0, 13, m.w * T, 2); px(g, '#cfc8bb', 0, 2 * T - 3, m.w * T, 3); px(g, '#f4f1ea', 0, 0, m.w * T, 3);
      for (let k = 0; k < 14; k++){ const x = 4 + k * 14, h = 6 + (k * 7) % 13; for (let j = 0; j < h; j++) px(g, j % 3 ? '#45a85a' : '#2f8a4a', x + (j % 4 < 2 ? 0 : 1), 2 + j, 2 + (j % 3 === 0), 1); if (k % 3 === 0) flower(g, x + 1, 2 + h, '#ffb3c6'); } // hanging vines
      scatter(g, m);
    },
    nursery(g, m){
      for (let y = 2; y < m.h; y++) for (let x = 0; x < m.w; x++){ px(g, '#ecd2b0', x * T, y * T, T, T); px(g, '#dcbd96', x * T, y * T + 7, T, 1); px(g, '#dcbd96', x * T, y * T + 15, T, 1); px(g, '#dcbd96', x * T + ((x + y) % 2 ? 4 : 11), y * T, 1, 7); }
      px(g, '#cfe0f7', 0, 0, m.w * T, 2 * T); for (let k = 0; k < 24; k++){ const x = 5 + (k * 37) % 186, y = 3 + (k * 11) % 22; px(g, '#ffffff', x, y, 1, 3); px(g, '#ffffff', x - 1, y + 1, 3, 1); }
      px(g, '#ffffff', 0, 2 * T - 4, m.w * T, 4); px(g, '#b9cbe6', 0, 2 * T - 5, m.w * T, 1);
      px(g, '#ffffff', 77, 2, 38, 25); px(g, '#31406e', 80, 5, 32, 19); px(g, '#ffffff', 95, 5, 2, 19); blob(g, 103, 12, 4, '#fff3c4'); blob(g, 105, 11, 3, '#31406e'); for (const [x, y] of [[84, 9], [89, 16], [109, 19], [86, 20]]) px(g, '#ffffff', x, y, 1, 1); px(g, '#ffc8dd', 74, 1, 7, 26); px(g, '#ffc8dd', 111, 1, 7, 26); px(g, '#f4a3c4', 74, 20, 7, 1); px(g, '#f4a3c4', 111, 20, 7, 1);
      heart(g, 24, 10, '#ff9fb5'); heart(g, 160, 10, '#ffd166'); px(g, '#c99b6b', 136, 6, 14, 12); px(g, '#fff3e0', 138, 8, 10, 8); blob(g, 143, 12, 2, '#d99a5a');
      oval(g, 6 * T, 6.5 * T, 31, 23, '#b8a1e0'); oval(g, 6 * T, 6.5 * T, 28, 20, '#e9ddff'); oval(g, 6 * T, 6.5 * T, 20, 14, '#ffd6e0'); oval(g, 6 * T, 6.5 * T, 10, 7, '#fff1d6');
      for (const x of [5, 6]){ px(g, '#d9a878', x * T, 10 * T, T, T); for (let k = 0; k < 3; k++) px(g, '#c08a5c', x * T, 10 * T + 4 + k * 5, T, 1); }
      scatter(g, m);
    },
  };
  // what stands there and hides what walks behind it. Each picture starts at the thing's top left tile
  const STAND = {
    P(g){ shade(g, 8, 44, 16); for (let k = 0; k < 28; k++) px(g, k % 5 ? '#b5834f' : '#8f6238', 14 + Math.round(Math.sin(k / 12) * 3), 18 + k, 5, 1); for (const [dx, dy] of [[-14, 4], [-11, -7], [0, -11], [11, -7], [14, 4], [-7, 9], [8, 9]]) for (let k = 0; k <= 14; k++){ const q = k / 14, x = 16 + dx * q, y = 17 + dy * q + q * q * 7; px(g, k % 3 ? '#4fae62' : '#2f8a4a', Math.round(x) - 1, Math.round(y) - 1, 3, 3 - (k > 10)); } px(g, '#8a5a40', 13, 18, 3, 3); px(g, '#8a5a40', 18, 19, 3, 3); },
    h(g){ shade(g, 1, 45, 46); px(g, '#8ecae6', 4, 18, 40, 28); for (let k = 0; k < 10; k++) px(g, k % 2 ? '#ffffff' : '#8ecae6', 4 + k * 4, 18, 4, 28); for (let r = 0; r < 18; r++) px(g, r % 4 < 2 ? '#ff8f6b' : '#f07a57', 24 - 6 - r, 2 + r, 12 + r * 2, 1); px(g, '#b54e33', 0, 20, 48, 2); px(g, '#a8683f', 18, 28, 12, 18); px(g, '#c27e4e', 20, 30, 8, 14); px(g, '#ffd166', 26, 38, 2, 2); heart(g, 22, 10, '#ffffff', null); px(g, '#ffffff', 33, 28, 8, 8); px(g, '#bfe7ff', 34, 29, 6, 6); },
    U(g){ shade(g, 4, 29, 24); px(g, '#e6e0d4', 15, 10, 2, 20); for (let r = 0; r < 13; r++){ const w = Math.round(Math.sqrt(1 - Math.pow(1 - r / 13, 2)) * 16); for (let x = -w; x < w; x++) px(g, Math.floor((x / Math.max(1, w) + 1) * 3) % 2 ? '#ffffff' : '#ff8fa3', 16 + x, 1 + r); } px(g, '#d1637c', 0, 14, 32, 1); px(g, '#ffd166', 15, 0, 2, 2); },
    K(g){ shade(g, 2, 29, 28); px(g, '#dcc188', 3, 18, 26, 12); px(g, '#ecd59c', 3, 18, 20, 10); for (const x of [2, 12, 23]){ px(g, '#e4c98c', x, 10, 7, 14); px(g, '#f3dfae', x, 10, 4, 12); for (const k of [0, 3]) px(g, '#e4c98c', x + k * 1.5, 7, 2, 3); } px(g, '#8a6a45', 13, 23, 5, 7); px(g, '#6b4a3a', 15, 0, 1, 8); px(g, '#ff6f91', 16, 0, 5, 3); },
    T(g){ shade(g, 7, 44, 18); px(g, '#7a5236', 13, 36, 6, 11); px(g, '#5d3d29', 17, 36, 2, 11); for (const [y, w, n] of [[1, 7, 13], [10, 11, 13], [19, 14, 14], [28, 16, 12]]) for (let r = 0; r < n; r++){ const k = Math.max(1, Math.round(w * (r + 1) / n) - (r % 3 === 2 ? 1 : 0)); px(g, r > n - 3 ? '#256a4a' : '#2f8a4a', 16 - k, y + r, k * 2, 1); if (k > 2) px(g, '#45a85a', 16 - k + 1, y + r, Math.max(1, k - 2), 1); if (r % 4 === 1 && k > 3) px(g, '#62c06d', 16 - k + 2, y + r, 2, 1); } },
    q(g){ shade(g, 1, 13, 30); px(g, '#7a5236', 1, 5, 28, 9); px(g, '#94673f', 1, 5, 28, 4); for (let k = 0; k < 6; k++) px(g, '#5d3d29', 4 + k * 4, 10 + (k % 2), 3, 1); oval(g, 28, 9, 3, 4, '#d9a878'); oval(g, 28, 9, 1, 2, '#b5834f'); px(g, '#62c06d', 6, 4, 6, 2); px(g, '#e36d6d', 15, 2, 5, 2); px(g, '#fff3e0', 17, 4, 1, 1); },
    O(g){ shade(g, 4, 44, 42); px(g, '#6b4430', 13, 20, 22, 26); px(g, '#85583a', 13, 20, 12, 26); px(g, '#6b4430', 8, 42, 32, 4); oval(g, 24, 34, 6, 8, '#2b1e1a'); px(g, '#ffd166', 21, 32, 2, 2); px(g, '#ffd166', 26, 32, 2, 2); blob(g, 24, 12, 13, '#2f8a4a'); blob(g, 10, 16, 9, '#2f8a4a'); blob(g, 38, 16, 9, '#2f8a4a'); blob(g, 20, 8, 9, '#45a85a'); blob(g, 35, 13, 7, '#3d9c53'); blob(g, 9, 13, 5, '#45a85a'); blob(g, 17, 5, 4, '#62c06d'); },
    M(g){ shade(g, 14, 60, 36); px(g, '#8d93b8', 27, 34, 10, 28); px(g, '#b9bfe0', 27, 34, 5, 28); px(g, '#8d93b8', 22, 58, 20, 4); for (const [x, y, r, c] of [[32, 18, 17, '#7fa0c9'], [15, 24, 12, '#7fa0c9'], [49, 24, 12, '#7fa0c9'], [28, 14, 13, '#a9c8e6'], [46, 21, 9, '#97b7da'], [13, 21, 7, '#a9c8e6'], [23, 9, 6, '#dcefff']]) blob(g, x, y, r, c); for (const [x, y] of [[12, 28], [22, 20], [34, 26], [44, 14], [52, 27], [30, 6], [40, 22]]) px(g, '#ffffff', x, y, 2, 2); },
    F(g){ shade(g, 2, 28, 28); oval(g, 16, 20, 15, 10, '#a39c90'); oval(g, 16, 18, 15, 10, '#d6cfc2'); oval(g, 16, 18, 12, 7, '#5bb6e6'); px(g, '#c2bbae', 13, 6, 6, 13); px(g, '#e6e0d4', 13, 6, 3, 13); oval(g, 16, 7, 8, 3, '#d6cfc2'); oval(g, 16, 6, 6, 2, '#7fcff2'); },
    V(g){ shade(g, 4, 29, 24); px(g, '#e6e1d8', 10, 22, 12, 8); px(g, '#cfc8bb', 10, 28, 12, 2); for (const [dx, dy] of [[-13, -8], [-9, -17], [0, -20], [9, -17], [13, -8], [-6, -6], [7, -5]]) for (let k = 0; k <= 10; k++){ const q = k / 10; const w = Math.round(Math.sin(q * Math.PI) * 3) + 1; px(g, k % 3 ? '#3b9a50' : '#62c06d', Math.round(16 + dx * q) - w + 1, Math.round(23 + dy * q), w * 2 - 1, 2); } },
    G(g){ shade(g, 0, 14, 32); px(g, '#8a5a40', 0, 6, 32, 9); px(g, '#a8734f', 0, 6, 32, 2); px(g, '#5d3d29', 2, 5, 28, 3); for (let k = 0; k < 7; k++){ const x = 3 + k * 4; px(g, '#45a85a', x, 1, 1, 5); px(g, '#62c06d', x - 1, 3, 3, 1); px(g, ['#ff6b6b', '#ffd166', '#ff9f43', '#c78bff'][k % 4], x - 1, (k % 2), 3, 2); } },
    C(g){ shade(g, 1, 14, 30); px(g, '#ffffff', 1, 1, 30, 13); px(g, '#fff3e0', 3, 3, 26, 8); px(g, ['#8ecae6'][0], 14, 5, 14, 7); px(g, '#b8e0f2', 14, 5, 14, 2); px(g, '#ffd6e0', 4, 4, 8, 5); px(g, '#ffffff', 5, 4, 5, 2); for (let k = 0; k < 8; k++) px(g, '#e6d8e0', 2 + k * 4, 9, 1, 6); px(g, '#ffffff', 1, 8, 30, 1); },
    D(g){ shade(g, 1, 14, 30); px(g, '#d9a878', 1, 0, 30, 15); px(g, '#e9c096', 1, 0, 30, 3); px(g, '#b5834f', 2, 8, 28, 1); for (const x of [8, 22]) for (const y of [5, 11]) px(g, '#ffd166', x, y, 2, 1); px(g, '#ff9fb5', 5, 0, 5, 2); px(g, '#8ecae6', 21, 0, 6, 2); },
    x(g){ shade(g, 1, 13, 14); px(g, '#ffd166', 1, 5, 14, 9); px(g, '#ffe28a', 1, 5, 14, 2); heart(g, 5, 8, '#ff6f91'); px(g, '#8ecae6', 3, 2, 4, 3); px(g, '#ff8fa3', 9, 1, 4, 4); },
    H(g){ px(g, '#c08a5c', 2, 13, 28, 2); px(g, '#c08a5c', 1, 12, 3, 1); px(g, '#c08a5c', 28, 12, 3, 1); px(g, '#fff3e0', 8, 4, 14, 5); px(g, '#fff3e0', 20, 0, 5, 6); px(g, '#fff3e0', 24, 2, 4, 3); px(g, '#d99a5a', 19, 0, 2, 6); px(g, '#d99a5a', 6, 4, 2, 5); for (const x of [9, 19]) px(g, '#e6d3b8', x, 9, 2, 4); px(g, '#ff8fa3', 11, 3, 6, 3); px(g, '#4a3540', 24, 2, 1, 1); },
    L(g){ shade(g, 1, 14, 30); px(g, '#a8734f', 1, 0, 30, 15); px(g, '#8a5a40', 2, 7, 28, 1); for (let k = 0; k < 9; k++) px(g, ['#ff8fa3', '#ffd166', '#8ecae6', '#b9fbc0', '#c3b8ff'][k % 5], 3 + k * 3, 2, 2, 5); blob(g, 8, 11, 2, '#d99a5a'); px(g, '#b9fbc0', 15, 9, 5, 5); px(g, '#ffd166', 23, 10, 5, 4); },
  };
  // firs stay green until it snows
  const stand = (k, w, h, season) => kept('stand:' + k + ':' + season, () => { const c = make(w * T, h * T + 2); STAND[k](c.getContext('2d')); return k === 'T' && season !== 'winter' ? c : 'TOq'.includes(k) ? P.repaint(c, season) : c; });
  P.stands = k => !!STAND[k];
  // the ground of a place in a season
  P.ground = function (id, season){
    if (id === 'yard') return P.yard(season);
    if (id === 'greenhouse' || id === 'nursery') season = 'summer';
    return kept('ground:' + id + ':' + season, () => { const m = PL.mapOf(id), c = make(m.w * T, m.h * T); GROUND[id](c.getContext('2d'), m, rngOf(31 + id.length)); const out = P.repaint(c, season); if (id === 'beach' && season === 'winter') frost(out, m); return out; });
  };
  function frost(c, m){ const g = c.getContext('2d'), R = rngOf(5); for (let k = 0; k < 70; k++){ const x = Math.floor(R() * m.w), y = 11 + Math.floor(R() * (m.h - 11)); if (m.rows[y][x] === '.') oval(g, x * T + 8, y * T + 8, 5 + Math.floor(R() * 5), 3 + Math.floor(R() * 3), k % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(236,244,250,0.8)'); } }
  // the colour beyond the edge of the map
  P.beyond = (id, season) => id === 'house' ? '#3b2a3a' : id === 'nursery' ? '#4a4468' : id === 'greenhouse' ? '#4f7a5e' : id === 'beach' ? '#e9d29b' : { spring: '#6fb560', summer: '#5f9e52', autumn: '#8f9a46', winter: '#d9e5ef' }[season];

  // The ground with its water: round corners, the shade under the bank, and in the yard what a holiday hangs up that does not
  // twinkle. One still picture for each place, season and holiday; what moves on it is P.draw's.
  const wetIn = m => (x, y) => m.rows[y] ? m.rows[y][x] === undefined || m.rows[y][x] === '~' || m.rows[y][x] === '=' : true;
  P.base = (id, season, fest) => kept('base:' + id + ':' + season + ':' + (id === 'yard' && fest || ''), () => {
    const m = PL.mapOf(id), ground = P.ground(id, season), c = make(ground.width, ground.height), g = c.getContext('2d'); g.drawImage(ground, 0, 0);
    for (const [x, y] of m.water) px(g, '#5bb6e6', x * T, y * T, T, T);
    if (id === 'yard'){ dressStill(g, fest); return c; }
    const wet = wetIn(m);
    for (const [x, y] of m.water){
      const N = wet(x, y - 1), S = wet(x, y + 1), W = wet(x - 1, y), E = wet(x + 1, y), X = x * T, Y = y * T;
      const cut = (right, down) => { for (let r = 0; r < 5; r++){ const n = [5, 3, 2, 1, 1][r], a = X + (right ? T - n : 0), b = Y + (down ? T - 1 - r : r); g.drawImage(ground, a, b, n, 1, a, b, n, 1); } };
      if (!N && !W) cut(false, false); if (!N && !E) cut(true, false); if (!S && !W) cut(false, true); if (!S && !E) cut(true, true);
      if (!S && id !== 'beach') px(g, 'rgba(255,255,255,0.35)', X + (W ? 0 : 5), Y + T - 2, T - (W ? 0 : 5) - (E ? 0 : 5), 1);
      if (!N) px(g, 'rgba(30,60,110,0.22)', X + (W ? 0 : 5), Y, T - (W ? 0 : 5) - (E ? 0 : 5), 2);
    }
    return c;
  });
  // what moves in a place, drawn over its base, and the standing things handed over to be sorted with the animals
  P.draw = function (g, id, season, t, things){
    const m = PL.mapOf(id); A.shimmer(g, m.water, t);
    if (id === 'beach'){ const wet = wetIn(m); g.fillStyle = 'rgba(255,255,255,0.85)'; for (const [x, y] of m.water) if (!wet(x, y + 1)){ const W = wet(x - 1, y) ? 0 : 5, E = wet(x + 1, y) ? 0 : 5; g.fillRect(x * T + W, y * T + T - 1 - Math.round((Math.sin(t * 1.1 + x * 0.5) + 1) * 2), T - W - E, 2); } } // foam
    if (id === 'meadow'){ g.fillStyle = 'rgba(255,250,214,0.9)'; for (let j = -9; j <= 9; j++){ const w = Math.sqrt(81 - j * j), s = Math.sin(t * 1.6 + j * 0.9) * (1 + Math.abs(j) / 6); if (j % 3 !== 2) g.fillRect(Math.round(11 * T - w + s), 10 * T + j, Math.round(w * 2), 1); } } // the moon in the water
    if (id === 'greenhouse') for (let k = 0; k < 14; k++){ const p = (t * 0.8 + k / 14) % 1, s = k % 2 ? 1 : -1; px(g, 'rgba(255,255,255,0.8)', Math.round(6 * T + s * (4 + p * 9)), Math.round(5 * T + 4 + p * p * 15), 1, 2); }
    for (const q of m.things) if (STAND[q.k]) things.push({ y: (q.y + q.h) * T - 2, f: () => { g.drawImage(stand(q.k, q.w, q.h, season), q.x * T, q.y * T); if (q.k === 'F') fountain(g, q.x * T, q.y * T, t); if (q.k === 'C') mobile(g, q.x * T, q.y * T, t); } });
  };
  function fountain(g, x, y, t){ for (let k = 0; k < 16; k++){ const p = (t * 0.7 + k / 16) % 1, s = (k % 4 - 1.5) * 5; px(g, 'rgba(225,245,255,0.9)', Math.round(x + 16 + s * p), Math.round(y + 5 - Math.sin(p * Math.PI) * 7 + p * 12), 1, 2); } }
  function mobile(g, x, y, t){ const a = Math.sin(t * 0.8 + x) * 3; px(g, '#b9cbe6', x + 15, y - 12, 1, 5); px(g, '#b9cbe6', x + 9, y - 7, 14, 1); px(g, '#ffd166', Math.round(x + 9 + a * 0.4), y - 5, 3, 3); px(g, '#ffb3c6', Math.round(x + 15 + a * 0.6), y - 4, 3, 3); px(g, '#ffffff', Math.round(x + 21 + a * 0.4), y - 5, 3, 3); }

  // ---------- a holiday in the yard: only on the house and the fence, so nothing of the keeper's is covered ----------
  // The string it hangs on, and all that keeps still, is painted into the yard's base; the winter lights twinkle on top of it.
  const HANG = { x0: 4 * T - 2, w: 5 * T + 4, at: k => 2 * T + 30 + Math.round(Math.sin(k * Math.PI * 3 % Math.PI) * 4) };
  function dressStill(g, fest){
    if (!fest) return;
    const { x0, w, at } = HANG;
    for (let i = 0; i < w; i++) px(g, 'rgba(90,70,80,0.75)', x0 + i, at(i / w));
    if (fest === 'winter') return;
    for (let k = 0; k < 9; k++){
      const i = 4 + k * 9, x = x0 + i, y = at(i / w) + 1;
      if (fest === 'valentine') heart(g, x - 2, y, k % 2 ? '#ff5d8f' : '#ff9fb5');
      else if (fest === 'autumn'){ px(g, ['#d9793a', '#f0a848', '#b5532e'][k % 3], x - 1, y, 4, 3); px(g, '#7a5236', x, y + 3, 1, 1); }
      else for (let r = 0; r < 4; r++) px(g, FLAGS[(k + (fest === 'summer' ? 2 : 0)) % 5], x - 2 + (r >> 1), y + r, 4 - (r >> 1) * 2 + 1, 1);
    }
    for (let i = 0; i < 30; i += 3){ if (i === 15) continue; const x = i * T + 6, y = 19 * T + 1;
      if (fest === 'valentine') heart(g, x, y + 5, '#ff7aa2'); else if (fest === 'spring') flower(g, x + 2, y + 6, FLAGS[i % 5]); else if (fest === 'summer') blob(g, x + 2, y + 6, 2, FLAGS[i % 5]); else { oval(g, x + 2, y + 13, 3, 2, '#f08a35'); px(g, '#4f7a3a', x + 2, y + 10, 1, 1); } }
  }
  P.dress = function (g, fest, t){
    if (fest !== 'winter') return;
    for (let k = 0; k < 9; k++){ const i = 4 + k * 9; twinkle(g, t + k, [[0, 0, ['#ffd166', '#ff8fa3', '#8ecae6', '#b9fbc0'][k % 4]]], HANG.x0 + i, HANG.at(i / HANG.w) + 1); }
    for (let i = 0; i < 30; i++) if (i !== 15) twinkle(g, t * 0.8 + i, [[0, 6, FLAGS[i % 5]], [7, 8, FLAGS[(i + 2) % 5]]], i * T + 3, 19 * T + 1);
  };

  // ---------- light and weather, over everything ----------
  // v: the part of the world on screen {x, y, w, h}. dark: 0 by day to 1 at night. lights: [[x, y, how far]]
  P.lights = function (g, v, dark, lights, t){
    if (dark <= 0) return;
    g.save(); g.globalCompositeOperation = 'screen';
    for (const [x, y, r] of lights){ if (x < v.x - r || y < v.y - r || x > v.x + v.w + r || y > v.y + v.h + r) continue; const q = r * (1 + Math.sin(t * 2 + x) * 0.03), l = g.createRadialGradient(x, y, 1, x, y, q); l.addColorStop(0, 'rgba(255,214,130,0.85)'); l.addColorStop(0.35, 'rgba(255,190,100,0.35)'); l.addColorStop(1, 'rgba(255,180,90,0)'); g.globalAlpha = dark; g.fillStyle = l; g.fillRect(x - q, y - q, q * 2, q * 2); }
    g.restore();
  };
  // soft dots that drift about and blink: the meadow, and summer nights
  P.fireflies = function (g, v, t, n, dark){ for (let i = 0; i < n; i++){ const x = v.x + ((i * 97.3 + Math.sin(t * 0.3 + i * 1.7) * 22 - v.x * 0.999) % v.w + v.w) % v.w, y = v.y + ((i * 61.7 + Math.cos(t * 0.26 + i * 2.3) * 18 - v.y * 0.999) % v.h + v.h) % v.h, a = Math.max(0, Math.sin(t * 1.1 + i * 2.6)) * dark; if (a < 0.05) continue; g.fillStyle = 'rgba(255,244,150,' + (a * 0.22).toFixed(3) + ')'; g.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 5); g.fillRect(Math.round(x) - 2, Math.round(y) - 1, 5, 3); px(g, 'rgba(255,250,190,' + a.toFixed(3) + ')', x, y, 1, 1); } };
  // kind: rain, petals, leaves or snow. amount 0 to 1 lets it come and go gently. calm: fewer and slower, for those who asked for less movement
  P.weather = function (g, v, kind, t, amount = 1, calm = false){
    if (!kind || kind === 'clear' || amount <= 0) return;
    const n = Math.round(Math.min(220, v.w * v.h / (kind === 'rain' ? 520 : kind === 'snow' ? 620 : 2100)) * amount * (calm ? 0.4 : 1)), s = calm ? 0.5 : 1;
    const wrap = (a, from, size) => from + ((a - from) % size + size) % size;
    if (kind === 'rain'){ g.fillStyle = 'rgba(70,90,130,' + 0.13 * amount + ')'; g.fillRect(v.x, v.y, v.w, v.h); }
    for (let i = 0; i < n; i++){
      const h = i * 137.51 + (i % 11) * 31.7, k = i * 79.19;
      if (kind === 'rain'){
        const x = wrap(h - t * 26 * s, v.x, v.w), y = wrap(k * 3.1 + t * 190 * s, v.y, v.h);
        if (i % 6 === 0){ const p = (t * 1.6 + i * 0.37) % 1, a = wrap(h * 1.7, v.x, v.w), b = wrap(k * 2.3 + Math.floor(t * 1.6 + i * 0.37) * 53, v.y, v.h), w = Math.round(1 + p * 3); px(g, 'rgba(225,240,255,' + (0.55 * (1 - p)).toFixed(3) + ')', a - w, b, w * 2 + 1, 1); }
        else px(g, 'rgba(205,226,250,0.62)', x, y, 1, 4), px(g, 'rgba(205,226,250,0.3)', x + 1, y - 3, 1, 3);
      } else if (kind === 'snow'){
        const z = i % 3, x = wrap(h + Math.sin(t * 0.7 * s + i) * 7 + t * 3 * s, v.x, v.w), y = wrap(k * 2.7 + t * (9 + z * 6) * s, v.y, v.h);
        px(g, 'rgba(110,142,182,0.6)', x, y + 1 + (z > 1), 1 + (z > 0), 1); px(g, z ? '#ffffff' : 'rgba(255,255,255,0.8)', x, y, 1 + (z > 0), 1 + (z > 1));
      } else {
        const x = wrap(h + Math.sin(t * 0.9 * s + i * 1.3) * 12 + t * 7 * s, v.x, v.w), y = wrap(k * 2.9 + t * (11 + (i % 4) * 3) * s, v.y, v.h), turn = Math.sin(t * 2.4 * s + i) > 0;
        const c = kind === 'petals' ? ['#ffd6e4', '#ffb7cf', '#ffffff'][i % 3] : ['#e0823c', '#c9562c', '#f2b04a'][i % 3];
        px(g, 'rgba(0,0,0,0.08)', x + 1, y + 7, 2, 1); if (kind === 'petals') px(g, c, x, y, turn ? 2 : 1, turn ? 1 : 2); else { px(g, c, x, y, turn ? 4 : 2, turn ? 2 : 4); px(g, '#8a4a28', x + (turn ? 4 : 1), y + (turn ? 1 : 4), 1, 1); }
      }
    }
  };
  // a plain colour as P.night would leave it
  P.dim = (c, dark) => { const a = rgb(c), b = rgb('#6872b8'); return 'rgb(' + a.map((v, i) => Math.round(v * (1 - dark) + v * b[i] / 255 * dark)).join() + ')'; };
  // the yard's two windows, lit in the evening
  P.windows = (g, dark) => { for (const x of [72, 122]){ px(g, 'rgba(255,222,140,' + (0.7 * dark).toFixed(3) + ')', x, 68, 6, 12); px(g, 'rgba(255,222,140,' + (0.7 * dark).toFixed(3) + ')', x + 7, 68, 7, 12); } };
  root.ZooPlacesArt = P;
})(typeof self !== 'undefined' ? self : this);
