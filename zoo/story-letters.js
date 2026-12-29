// Letters from forever homes: the picture each family drew of the animal in its new home, as wax crayon on paper.
// Drawn in code from the letter alone (its animal's genes and where the family lives), so nothing but the letter is saved.
// window.ZooLetters: picture(letter) gives a 480 x 320 canvas, kept once made.
(function (root){
  'use strict';
  const A = root.ZooArt, Z = root.ZooSim, W = 480, H = 320, L = {};
  const kept = new Map();

  L.picture = function (l){
    const key = l.id + ':' + l.name + ':' + (l.who || l.fam) + ':' + l.n; if (kept.has(key)) return kept.get(key);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    draw(c.getContext('2d'), l); if (kept.size > 90) kept.clear(); kept.set(key, c); return c;
  };

  function draw(g, l){
    const r = Z.rng('drawing:' + l.id + ':' + l.name), j = n => (r() - 0.5) * n, place = Z.letterText(l).place;
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, H);
    // a crayon line: three passes that do not quite agree
    const stroke = (pts, col, w = 5, a = 0.75) => {
      g.strokeStyle = col; g.lineCap = g.lineJoin = 'round';
      for (let k = 0; k < 3; k++){ g.globalAlpha = a * (k ? 0.5 : 1); g.lineWidth = w * (0.7 + r() * 0.5); g.beginPath(); pts.forEach(([x, y], i) => { const X = x + j(3), Y = y + j(3); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }
      g.globalAlpha = 1;
    };
    // colouring in: slanted strokes clipped to a shape, mostly inside the lines
    const fill = (pts, col, a = 0.62, gap = 5) => {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      g.save(); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + j(4), y + j(4)) : g.moveTo(x + j(4), y + j(4))); g.closePath(); g.clip();
      g.strokeStyle = col; g.lineWidth = gap * 1.25; g.lineCap = 'round';
      for (let x = x0 - (y1 - y0) * 0.5; x < x1 + 8; x += gap){ g.globalAlpha = a * (0.7 + r() * 0.4); g.beginPath(); g.moveTo(x + j(3), y1 + 4); g.lineTo(x + (y1 - y0) * 0.5 + j(3), y0 - 4); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
    };
    const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
    const ring = (cx, cy, rx, ry, n = 18) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * 6.283) * rx, cy + Math.sin(i / n * 6.283) * ry]);
    const shape = (pts, col, line, w) => { fill(pts, col); stroke(pts, line || col, w || 4); };
    const heart = (x, y, s, col = '#ec4a6e') => shape([[x, y + s], [x - s, y], [x - s * 0.8, y - s * 0.7], [x - s * 0.3, y - s * 0.8], [x, y - s * 0.3], [x + s * 0.3, y - s * 0.8], [x + s * 0.8, y - s * 0.7], [x + s, y], [x, y + s]], col, col, 3);
    const flower = (x, y, col, h = 30) => { stroke([[x, y], [x + j(5), y - h]], '#4d9a55', 4); for (let i = 0; i < 5; i++) shape(ring(x + Math.cos(i * 1.257) * 7, y - h + Math.sin(i * 1.257) * 7, 5, 5, 7), col, col, 2); shape(ring(x, y - h, 4, 4, 7), '#f5b52c', '#e09a10', 2); };
    const sun = () => { shape(ring(424, 46, 25, 25), '#ffc933', '#f2a516'); for (let i = 0; i < 9; i++){ const a = i * 0.698; stroke([[424 + Math.cos(a) * 34, 46 + Math.sin(a) * 34], [424 + Math.cos(a) * 47, 46 + Math.sin(a) * 47]], '#f2a516', 4); } };
    const skyline = col => { g.save(); fill([[0, 0], [W, 0], [W, 44], [0, 58]], col || '#8fcdf0', 0.42, 9); g.restore(); };
    const ground = (y, col, line) => { fill([[0, y], [W, y - 6], [W, H], [0, H]], col, 0.6, 8); stroke([[0, y], [W * 0.3, y - 5], [W * 0.7, y + 3], [W, y - 6]], line, 5); };
    const window4 = (x, y, w, h) => { shape(box(x, y, w, h), '#ffe58a', '#7a5a44', 3); stroke([[x + w / 2, y], [x + w / 2, y + h]], '#7a5a44', 3); stroke([[x, y + h / 2], [x + w, y + h / 2]], '#7a5a44', 3); };
    // people, as people are drawn: a round head and a big smile
    const person = (x, y, s, coat, hair) => {
      stroke([[x - 6 * s, y], [x - 5 * s, y - 20 * s]], '#4a5573', 5); stroke([[x + 6 * s, y], [x + 5 * s, y - 20 * s]], '#4a5573', 5);
      shape([[x, y - 58 * s], [x + 15 * s, y - 18 * s], [x - 15 * s, y - 18 * s], [x, y - 58 * s]], coat, coat); stroke([[x - 6 * s, y - 44 * s], [x - 24 * s, y - 54 * s]], coat, 4); stroke([[x + 6 * s, y - 44 * s], [x + 24 * s, y - 54 * s]], coat, 4);
      const hy = y - 68 * s; fill(ring(x, hy, 13 * s, 13 * s, 12), ['#f3c9a2', '#b57b55', '#8d5a3c', '#e2b48c'][Math.floor(r() * 4)], 0.95, 3); stroke(ring(x, hy, 13 * s, 13 * s, 12), '#5b4038', 2.5);
      stroke([[x - 12 * s, hy - 5 * s], [x - 5 * s, hy - 14 * s], [x + 5 * s, hy - 14 * s], [x + 12 * s, hy - 5 * s]], hair, 7);
      g.fillStyle = '#33222a'; g.fillRect(x - 5 * s, hy - 2 * s, 3, 3); g.fillRect(x + 3 * s, hy - 2 * s, 3, 3); stroke([[x - 5 * s, hy + 4 * s], [x, hy + 7 * s], [x + 5 * s, hy + 4 * s]], '#c0404e', 2.5);
    };
    let ax = 240, ay = 288, as = 150; // where the animal stands, and how big

    if (place === 'lighthouse'){
      skyline(); sun(); fill([[0, 214], [W, 208], [W, H], [0, H]], '#4fa9d6', 0.55, 8); for (let i = 0; i < 6; i++) stroke([[20 + i * 84, 236 + (i % 2) * 26], [34 + i * 84, 230 + (i % 2) * 26], [48 + i * 84, 236 + (i % 2) * 26]], '#ffffff', 4);
      shape([[40, 292], [90, 240], [330, 246], [400, 300], [380, H], [30, H]], '#a9a39b', '#7e7870'); shape([[94, 242], [106, 92], [152, 92], [166, 242], [94, 242]], '#fdfaf4', '#6a5a5a'); for (const y of [116, 160, 204]) shape([[102, y], [156, y], [159, y + 20], [100, y + 20], [102, y]], '#e5504f', '#c93b3f', 3);
      shape(box(106, 62, 46, 30), '#ffd94a', '#6a5a5a'); shape([[98, 62], [129, 36], [160, 62], [98, 62]], '#e5504f', '#c93b3f'); fill([[156, 70], [330, 40], [330, 96], [156, 84]], '#fff0a0', 0.4, 7); ax = 270; ay = 276; person(366, 290, 0.85, '#3f7fb8', '#5a4030');
    } else if (place === 'bakery'){
      ground(262, '#d8c3a5', '#b39a78'); shape(box(36, 70, 300, 194), '#f6c98d', '#a8683f'); for (let i = 0; i < 6; i++) shape([[36 + i * 50, 70], [86 + i * 50, 70], [82 + i * 50, 108], [40 + i * 50, 108]], i % 2 ? '#ffffff' : '#ee6c7c', '#c94d60', 3);
      window4(56, 126, 120, 86); for (let i = 0; i < 3; i++) shape(ring(80 + i * 36, 196, 15, 9, 10), '#c98242', '#8f5524', 3); shape(box(216, 130, 62, 132), '#8cc7b0', '#4f8f78'); g.fillStyle = '#7a4a2c'; g.font = '700 25px Geist, system-ui, sans-serif'; g.fillText('BUNS', 148, 60);
      sun(); ax = 330; ay = 296; person(434, 292, 0.95, '#ffffff', '#d99a4a'); stroke([[420, 214], [448, 214]], '#ddd3c4', 14);
    } else if (place === 'farm'){
      skyline(); sun(); ground(206, '#8fce6e', '#5ba34a'); shape([[38, 214], [38, 122], [94, 74], [150, 122], [150, 214], [38, 214]], '#d9504a', '#9c322f'); shape(box(70, 152, 48, 62), '#fff4e0', '#9c322f'); stroke([[70, 152], [118, 214]], '#9c322f', 4); stroke([[118, 152], [70, 214]], '#9c322f', 4);
      for (let i = 0; i < 6; i++){ stroke([[178 + i * 46, 192], [178 + i * 46, 230]], '#b48a5e', 6); } stroke([[170, 202], [420, 200]], '#b48a5e', 5); stroke([[170, 218], [420, 216]], '#b48a5e', 5);
      for (const x of [54, 92, 128]){ shape(ring(x, 272, 13, 10, 10), '#ffffff', '#8a7a6a', 3); shape(ring(x + 11, 260, 6, 6, 8), '#ffffff', '#8a7a6a', 2.5); stroke([[x + 17, 261], [x + 23, 263]], '#f29a2e', 4); stroke([[x + 9, 253], [x + 14, 252]], '#e5504f', 4); }
      ax = 270; ay = 296; person(404, 292, 1, '#5f8fd0', '#c98a3a');
    } else if (place === 'treehouse'){
      skyline(); ground(272, '#8fce6e', '#5ba34a'); shape([[86, 282], [100, 150], [146, 150], [164, 282], [86, 282]], '#a3734c', '#74502f'); for (const [x, y, q] of [[60, 80, 48], [126, 52, 54], [192, 84, 46]]) shape(ring(x, y, q, q * 0.8), '#5cb35f', '#3b8a44');
      shape(box(62, 116, 132, 58), '#e0ac6c', '#8f5f34'); shape([[52, 118], [128, 72], [204, 118], [52, 118]], '#ee7a5c', '#b9503a'); window4(82, 130, 30, 28); shape(box(142, 128, 28, 46), '#8f5f34', '#5f3d20'); for (let i = 0; i < 5; i++) stroke([[208, 180 + i * 20], [232, 180 + i * 20]], '#8f5f34', 4); stroke([[208, 172], [208, 276]], '#8f5f34', 4); stroke([[232, 172], [232, 276]], '#8f5f34', 4);
      sun(); ax = 308; ay = 296; as = 140; person(400, 292, 0.72, '#f2b92f', '#33211c'); person(446, 292, 1, '#4f9e7a', '#7a4a2c');
    } else if (place === 'boat'){
      skyline(); sun(); fill([[0, 222], [W, 222], [W, H], [0, H]], '#4fa9d6', 0.55, 8); shape([[34, 196], [428, 196], [396, 264], [70, 264], [34, 196]], '#f08a33', '#b55d17'); shape(box(76, 132, 128, 64), '#fff1d6', '#8a5a40'); for (const x of [102, 148]) shape(ring(x + 8, 162, 14, 14, 12), '#9fd8f2', '#8a5a40', 4); shape(box(66, 120, 148, 13), '#4f9e91', '#2c5a53'); stroke([[180, 118], [180, 82]], '#8a5a40', 9); stroke([[182, 70], [194, 56], [188, 44]], '#b9b4ae', 7);
      for (let i = 0; i < 6; i++) stroke([[14 + i * 84, 286 + (i % 2) * 14], [30 + i * 84, 279 + (i % 2) * 14], [46 + i * 84, 286 + (i % 2) * 14]], '#ffffff', 4); ax = 290; ay = 206; as = 132; person(386, 204, 0.85, '#d9434b', '#4a4453');
    } else if (place === 'flat'){
      fill(box(0, 0, W, 232), '#f7d3da', 0.4, 9); fill(box(0, 232, W, 90), '#c99b6b', 0.6, 8); stroke([[0, 232], [W, 230]], '#94683f', 5); window4(40, 40, 92, 84); fill([[42, 100], [130, 100], [130, 122], [42, 122]], '#7cc3e8', 0.5); shape(box(24, 128, 126, 9), '#94683f', '#6e4a2a', 3); flower(58, 127, '#ee6c7c', 20); flower(112, 127, '#8f7be0', 20);
      shape([[296, 250], [296, 128], [330, 112], [410, 112], [440, 130], [440, 250], [296, 250]], '#6fae9a', '#3f7a68'); shape(ring(200, 282, 130, 22), '#ee9c5a', '#c76f2c'); ax = 214; ay = 290; person(376, 252, 1.05, '#8f6bb0', '#e8e4ee');
    } else if (place === 'library'){
      fill(box(0, 0, W, 240), '#fbe6b8', 0.5, 9); fill(box(0, 240, W, 80), '#a9d1a5', 0.6, 8); for (const y of [30, 98, 166]){ stroke([[20, y + 58], [308, y + 58]], '#8f5f34', 8); for (let i = 0; i < 15; i++){ const h = 34 + r() * 18; shape(box(26 + i * 18.5, y + 54 - h, 13, h), ['#e5504f', '#4f8fd0', '#f2b92f', '#5cb35f', '#8f7be0', '#ee8a4a'][Math.floor(r() * 6)], '#5f4636', 2); } }
      ax = 236; ay = 300; person(384, 292, 0.78, '#e5504f', '#33211c'); person(438, 294, 0.72, '#4f8fd0', '#c98a3a'); shape([[352, 226], [372, 220], [392, 226], [392, 246], [372, 240], [352, 246], [352, 226]], '#ffffff', '#8a5a40', 3);
    } else if (place === 'garden'){
      skyline(); sun(); ground(226, '#8fce6e', '#5ba34a'); for (let i = 0; i < 5; i++){ const x = 36 + i * 38, h = 128 + (i % 3) * 22; stroke([[x, 270], [x + 2, 270 - h]], '#4d9a55', 7); for (let k = 0; k < 9; k++) shape(ring(x + Math.cos(k * 0.698) * 16, 270 - h + Math.sin(k * 0.698) * 16, 7, 7, 7), '#ffc933', '#eda51a', 2); shape(ring(x + 1, 270 - h, 10, 10, 9), '#7a4a2c', '#553018', 2); }
      for (let i = 0; i < 4; i++){ flower(236 + i * 22 + 160 * (i > 1 ? 1 : 0), 312, ['#ee6c7c', '#8f7be0', '#ffffff', '#f29a2e'][i], 24); } ax = 290; ay = 292; person(406, 286, 1, '#7fa3d8', '#8a4526');
    } else if (place === 'terrace'){ // the roofs of the Casbah: white walls going down to the sea, washing, a pot of jasmine
      skyline(); sun(); fill([[0, 96], [W, 92], [W, 150], [0, 150]], '#4fa9d6', 0.6, 7); stroke([[60, 118], [84, 112], [106, 118]], '#ffffff', 4); stroke([[330, 126], [352, 120], [374, 126]], '#ffffff', 4); shape([[210, 112], [244, 112], [236, 122], [218, 122], [210, 112]], '#e5504f', '#9c322f', 3); stroke([[227, 112], [227, 92]], '#6a5a5a', 3);
      for (const [x, y, w, h] of [[0, 138, 92, 90], [84, 152, 76, 80], [300, 144, 84, 88], [376, 132, 108, 100]]){ shape(box(x, y, w, h), '#fdfaf4', '#a89a8c', 3); shape(box(x + w * 0.4, y + 24, 15, 20), '#4f8fd0', '#33608f', 2.5); }
      fill([[0, 222], [W, 216], [W, H], [0, H]], '#e9d2b4', 0.7, 7); stroke([[0, 222], [W, 216]], '#b8946c', 5); for (let i = 0; i < 6; i++) shape([[i * 80 + 24, 300], [i * 80 + 40, 290], [i * 80 + 56, 300], [i * 80 + 40, 310], [i * 80 + 24, 300]], i % 2 ? '#4fa9a0' : '#e08a4a', '#8a6a4a', 2);
      stroke([[18, 236], [18, 136]], '#8a5a40', 5); stroke([[196, 236], [196, 132]], '#8a5a40', 5); stroke([[18, 142], [104, 154], [196, 138]], '#6a5a5a', 2.5); for (const [x, y, w, h, c] of [[34, 146, 30, 42, '#ee6c7c'], [74, 151, 24, 34, '#f2b92f'], [108, 152, 34, 46, '#7cc3e8'], [152, 146, 12, 24, '#5cb35f']]) shape(box(x, y, w, h), c, c, 2);
      ax = 264; ay = 298; if (l.who) person(404, 296, 0.95, '#8f5bb0', '#e8e4ee'); else { person(392, 296, 0.95, '#d9653f', '#33211c'); person(444, 298, 0.7, '#4f9e91', '#33211c'); }
    } else if (place === 'palms'){ // a garden in the Touat: palms, and one stream of water that a comb of stone parts into three
      fill([[0, 0], [W, 0], [W, 130], [0, 130]], '#fbd9a0', 0.5, 9); sun(); fill([[0, 128], [130, 98], [280, 130], [W, 106], [W, 176], [0, 176]], '#e5a45c', 0.6, 7); ground(172, '#efcf98', '#c99a5c');
      const palm = (x, y, h) => { stroke([[x, y], [x + 5, y - h * 0.5], [x + 2, y - h]], '#94683f', 9); for (let k = 0; k < 7; k++){ const a = -0.3 - k * 0.42; stroke([[x + 2, y - h], [x + 2 + Math.cos(a) * 30, y - h + Math.sin(a) * 24], [x + 2 + Math.cos(a) * 52, y - h + Math.sin(a) * 16 + 14]], '#4d9a55', 6); } for (const d of [-7, 5]) shape(ring(x + d, y - h + 12, 5, 8, 8), '#b5652c', '#8a4a20', 2); };
      palm(52, 214, 122); palm(132, 204, 96); palm(446, 206, 110); shape(box(206, 196, 74, 12), '#cdb596', '#8f7a60', 3); for (const x of [222, 240, 258]) stroke([[x, 196], [x, 208]], '#8f7a60', 3); stroke([[243, 176], [243, 194]], '#4fa9d6', 11);
      stroke([[216, 210], [150, 236], [40, 252]], '#4fa9d6', 7); stroke([[243, 210], [240, 232], [214, 306]], '#4fa9d6', 7); stroke([[268, 210], [340, 226], [470, 240]], '#4fa9d6', 7); for (let i = 0; i < 5; i++) shape(ring(38 + i * 27, 282 + (i % 2) * 12, 10, 7, 8), '#5cb35f', '#3b8a44', 2.5); ax = 296; ay = 300; person(412, 298, 0.95, '#f4efe4', '#8a5a40');
    } else if (place === 'press'){ // Kabylia at the olive harvest: mountains with snow on them, old trees, a net on the ground
      skyline(); sun(); shape([[0, 176], [70, 84], [128, 136], [206, 56], [290, 142], [350, 96], [W, 178], [0, 176]], '#8fa5c9', '#66799c'); shape([[180, 84], [206, 56], [234, 86], [216, 82], [204, 94], [180, 84]], '#ffffff', '#c9d4e6', 3); ground(172, '#b4c980', '#7f9a50');
      const olive = (x, y, k) => { stroke([[x, y], [x - 5 * k, y - 26 * k], [x + 4 * k, y - 46 * k]], '#7a6248', 11 * k); for (const [dx, dy, r_] of [[-22, -58, 23], [4, -72, 26], [26, -56, 22]]) shape(ring(x + dx * k, y + dy * k, r_ * k, r_ * 0.8 * k), '#7f9f72', '#587550', 3); for (let i = 0; i < 7; i++) shape(ring(x + (-28 + i * 10) * k, y + (-52 - (i % 3) * 11) * k, 3.4, 4, 6), '#4a3a5c', '#332844', 2); };
      olive(70, 236, 1.25); olive(424, 224, 1); shape(box(196, 146, 80, 46), '#e6c79c', '#8a5a40', 3); shape([[186, 148], [236, 118], [286, 148], [186, 148]], '#d9653f', '#9c4428', 3); fill([[8, 262], [180, 250], [204, 300], [20, 312]], '#7cc3b0', 0.5, 6); for (let i = 0; i < 9; i++) shape(ring(34 + i * 18, 276 + (i % 3) * 10, 4, 4.6, 6), '#4a3a5c', '#332844', 2);
      ax = 286; ay = 300; if (l.who) person(404, 296, 0.95, '#8f5bb0', '#e8e4ee'); else person(400, 296, 0.95, '#e0a92f', '#4a3024');
    } else { // from a friend: the zoo itself
      skyline(); sun(); ground(230, '#8fce6e', '#5ba34a'); shape(box(46, 138, 128, 98), '#fbe7c6', '#8a5a40'); shape([[30, 140], [110, 72], [190, 140], [30, 140]], '#e36d6d', '#a83f48'); shape(box(94, 178, 32, 58), '#a8683f', '#6b4a3a'); window4(58, 158, 26, 26); window4(138, 158, 26, 26); heart(110, 118, 10);
      ax = 266; ay = 292; const who = l.who; person(392, 288, who === 'kid' ? 0.75 : 1, { vet: '#8a7a4f', post: '#3f6fa8', kid: '#f2b92f', zohra: '#8f5bb0' }[who] || '#4f9e91', { vet: '#e8e4dc', post: '#33211c', kid: '#a85a33', zohra: '#e8e4ee' }[who] || '#f3d47c');
    }
    // the guest of honour, as itself, with a waxy shadow under its feet
    fill(ring(ax, ay - 4, as * 0.33, 9, 14), '#6b5a4a', 0.35, 4);
    g.imageSmoothingEnabled = false; A.put(g, A.look(l.genes, 2, 0, false, as * 3, l.n > 1 ? 'love' : l.n ? 'joyful' : 'happy'), ax - as / 2, ay - as + as * 0.05, as);
    heart(ax + as * 0.42, ay - as * 0.92, 10); if (l.n > 0) heart(ax + as * 0.6, ay - as * 0.72, 7); if (l.n > 1) heart(ax - as * 0.44, ay - as * 0.9, 8);
    // paper: a soft edge and a grain that shows through the wax
    g.globalAlpha = 0.5; g.fillStyle = '#fffaf0'; for (let i = 0; i < 1500; i++) g.fillRect(r() * W, r() * H, 1.4, 1.4); g.globalAlpha = 1;
    g.strokeStyle = '#fffaf0'; g.lineWidth = 16; g.strokeRect(0, 0, W, H);
  }
  root.ZooLetters = L;
})(typeof self !== 'undefined' ? self : this);
