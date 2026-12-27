// Pixel pictures for the puzzles: one for each word game, and the hills behind the board. Everything is set dot by dot on a grid
// (84 x 72 for a game's picture), each shape with a dark line of its own colour, light from above, and no soft edges.
//   ZooPuzzleArt.pic(id, width)   a canvas, about that many CSS pixels wide: every dot is the same whole number of screen dots
//   ZooPuzzleArt.dots(id)         {w, h, at(x, y)}  the picture as colours, for tests
//   ZooPuzzleArt.hills(el, hue)   puts the hills behind the stage
(function (root){
  'use strict';
  const W = 84, H = 72;
  const FONT = { A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 11110 10001 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 11110 10000 10000 10000 11111', O: '01110 10001 10001 10001 10001 10001 01110',
    P: '11110 10001 10001 11110 10000 10000 10000', T: '11111 00100 00100 00100 00100 00100 00100', W: '10001 10001 10001 10101 10101 11011 10001', S: '01111 10000 01110 00001 00001 00001 11110', U: '10001 10001 10001 10001 10001 10001 01110', N: '10001 11001 10101 10011 10001 10001 10001' };
  const ell = (cx, cy, rx, ry = rx) => (x, y) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1;
  const box = (x0, y0, w, h, r = 0) => (x, y) => { if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false; const a = Math.min(x - x0, x0 + w - 1 - x), b = Math.min(y - y0, y0 + h - 1 - y); return a + b >= r; };
  const way = (pts, t) => (x, y) => { for (let i = 1; i < pts.length; i++){ const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / (dx * dx + dy * dy || 1))); if ((x + .5 - ax - k * dx) ** 2 + (y + .5 - ay - k * dy) ** 2 <= t * t) return true; } return false; };
  const any = (...f) => (x, y) => f.some(g => g(x, y)), not = (f, g) => (x, y) => f(x, y) && !g(x, y);
  function sheet(w, h){
    const d = new Array(w * h).fill(null), S = { w, h, at: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? null : d[y * w + x] };
    S.dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = c; };
    // a shape: [body, light, shade, line]. The line goes round it, light along its upper edge, shade along the lower one
    S.put = (f, [body, light, shade, line], thick = 1) => { const m = (x, y) => x >= 0 && y >= 0 && x < w && y < h && f(x, y);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
        if (f(x, y)) S.dot(x, y, light && !m(x, y - thick) ? light : shade && (!m(x, y + thick) || !m(x, y + thick + 1)) ? shade : body);
        else if (line && (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1))) S.dot(x, y, line);
      } return S; };
    S.on = (f, c) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x, y)) S.dot(x, y, c); return S; };
    S.text = (t, x0, y0, c) => { FONT[t].split(' ').forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') S.dot(x0 + x, y0 + y, c); })); return S; };
    // rows of letters, each letter a colour
    S.map = (x0, y0, rows, pal) => { rows.forEach((r, y) => [...r].forEach((k, x) => { if (pal[k]) S.dot(x0 + x, y0 + y, pal[k]); })); return S; };
    return S;
  }
  const PINK = ['#ff9dbb', '#ffc7d8', '#ec7a9f', '#a63c63'], CREAM = ['#fff1cf', '#fffaf0', '#f5d9a0', '#a8761a'], GOLD = ['#ffd25e', '#ffe99b', '#efb03c', '#9a6512'], GREEN = ['#7fcf8e', '#aee8b0', '#58ad72', '#2f7350'], WOOD = ['#dfa467', '#f3c992', '#bf7e44', '#7a4520'], WHITE = ['#ffffff', '#ffffff', '#e6eaf5', '#5670a3'],
    LILAC = ['#c3aef0', '#e0d3fb', '#a288dc', '#5a4396'], MINT = ['#8fdcc0', '#c0f2de', '#62bd9d', '#256f58'], SKY = ['#a5daf5', '#d3f0ff', '#79bbe0', '#33698f'], STONE = ['#eadfd2', '#fdf6ec', '#cbbba8', '#85735f'], INK = '#4a2c3c';
  const FACE = ['.ee.....ee.', 'ewee...ewee', 'eeee...eeee', 'eeew...eeew', '.ee.....ee.', 'bb..e.e..bb', 'bb...e...bb'], face = (S, x, y) => S.map(x, y, FACE, { e: INK, w: '#ffffff', b: '#ff9fae' });
  const leaf = (S, x, y, flip) => S.put(flip ? any(ell(x, y, 8, 4), ell(x - 4, y - 2, 4, 3)) : any(ell(x, y, 8, 4), ell(x + 4, y - 2, 4, 3)), GREEN);
  const PIC = {
    bloom(S){
      S.put(way([[42, 40], [42, 70]], 2), GREEN); leaf(S, 31, 63, true); leaf(S, 53, 60);
      for (const i of [0, 3, 1, 4, 2, 5]){ const a = (i * 60 - 90) * Math.PI / 180; S.put(ell(42 + Math.cos(a) * 16, 28 + Math.sin(a) * 15, 10.5, 10.5), PINK); }
      S.put(ell(42, 28, 13.5, 13), CREAM); face(S, 37, 24);
      for (const [x, y] of [[13, 14], [70, 12], [74, 44], [10, 44]]) S.map(x - 2, y - 2, ['..a..', '.aba.', 'ab.ba', '.aba.', '..a..'], { a: '#ffd25e', b: '#fff6d0' });
    },
    baskets(S){
      S.put(not(ell(42, 36, 29, 31), ell(42, 38, 25, 28)), WOOD);
      S.put(box(17, 18, 20, 24, 2), WHITE).text('A', 22, 24, '#a63c63'); S.put(box(47, 16, 20, 26, 2), SKY).text('C', 57, 22, '#24536f'); S.put(box(31, 12, 21, 28, 2), CREAM).text('B', 39, 18, '#8a5a10');
      S.put((x, y) => y >= 36 && y < 67 && x >= 9 + (y - 36) * .28 && x < 75 - (y - 36) * .28, WOOD);
      for (let y = 42; y < 64; y++) for (let x = 11; x < 74; x++){ const inx = x > 11 + (y - 36) * .28 && x < 72 - (y - 36) * .28; if (!inx) continue; const r = Math.floor((y - 42) / 5), k = (x + (r % 2 ? 5 : 0)) % 10; if ((y - 42) % 5 === 4) S.dot(x, y, '#a86a36'); else if (k === 0) S.dot(x, y, '#bf7e44'); else if ((y - 42) % 5 === 0 && k > 1 && k < 9) S.dot(x, y, '#f3c992'); }
      S.put(box(6, 34, 72, 7, 2), WOOD); for (let x = 9; x < 75; x += 6) S.dot(x + 1, 37, '#a86a36');
      S.put(any(ell(35, 38, 7, 5), ell(49, 38, 7, 5)), PINK).put(ell(42, 38, 3.4, 3.6), PINK);
    },
    stones(S){
      S.put(ell(42, 41, 40, 28), ['#9fdcee', '#d9f6ff', '#73bfd9', '#33809e'], 2);
      for (const [x, y] of [[12, 34], [60, 60], [31, 21], [66, 30], [36, 62]]) S.map(x, y, ['.www....', 'w...ww.w', '......w.'], { w: '#e4faff' });
      S.put(ell(63, 25, 8, 5), GREEN).on((x, y) => y > 21 && y < 26 && x > 64 && x < 73 && Math.abs(y - 23.5) <= (x - 64) * .35, '#9fdcee'); S.map(57, 19, ['.p.p.', 'ppypp', '.ppp.'], { p: '#ff9dbb', y: '#ffd25e' });
      S.put(ell(18, 52, 12, 7), STONE, 2).put(ell(42, 42, 12, 7), STONE, 2).put(ell(68, 46, 11, 6.5), STONE, 2);
      // a frog on its way over
      S.put(any(ell(33, 37, 3.5, 3), ell(51, 37, 3.5, 3), ell(42, 32, 10, 8.5)), GREEN).put(any(ell(36, 23.5, 4, 4), ell(48, 23.5, 4, 4)), GREEN).on(ell(42, 30, 10, 7), '#7fcf8e').on(ell(42, 37, 6, 3.4), '#d8f5cf');
      S.map(34, 21, ['.ee.........ee..', 'ewee.......ewee.', 'eeee.......eeee.', '.ee.........ee..'], { e: INK, w: '#ffffff' }); S.map(34, 28, ['bb...........bb', 'bb..e.....e..bb', '.....eeeee.....'], { e: '#2f7350', b: '#ffb0a8' });
    },
    wheel(S){
      S.put(way([[42, 34], [26, 70]], 2), LILAC).put(way([[42, 34], [58, 70]], 2), LILAC).put(box(18, 68, 48, 3), LILAC);
      S.put(not(ell(42, 33, 26, 26), ell(42, 33, 23, 23)), LILAC); const P = []; for (let i = 0; i < 6; i++){ const a = (i * 60 - 90) * Math.PI / 180; P.push([42 + Math.cos(a) * 25, 33 + Math.sin(a) * 25]); }
      for (const p of P) S.on(way([[42, 33], p], .8), '#a288dc');
      P.forEach(([x, y], i) => { S.put(ell(x, y, 7.2, 7.2), [PINK, CREAM, MINT, SKY, GOLD, PINK][i]); S.text('SEATON'[i], Math.round(x) - 2, Math.round(y) - 3, INK); });
      S.put(ell(42, 33, 9, 9), GOLD); S.map(38, 30, ['ee....ee', 'ee....ee', '........', 'b.e..e.b', '...ee...'], { e: INK, b: '#ff9f7a' });
    },
    ribbons(S){
      S.put(way([[12, 58], [12, 34], [30, 34], [44, 58], [72, 58], [72, 38]], 7.5), PINK, 2); S.put(way([[12, 13], [40, 13], [56, 36]], 7.5), MINT, 2);
      S.text('C', 9, 55, '#7b1f42').text('U', 9, 38, '#7b1f42').text('P', 27, 31, '#7b1f42').text('S', 44, 55, '#7b1f42').text('T', 11, 10, '#174f3e').text('E', 25, 10, '#174f3e').text('A', 39, 11, '#174f3e');
      S.put(any(ell(64, 21, 6, 6), ell(76, 21, 6, 6)), GOLD).put(ell(70, 22, 3.6, 4), GOLD); S.put(way([[68, 26], [64, 33]], 1.6), GOLD).put(way([[72, 26], [76, 33]], 1.6), GOLD);
    },
    crossing(S){
      const t = (x, y, c, p, ink) => { S.put(box(x, y, 19, 19, 3), p, 1); S.text(c, x + 7, y + 6, ink); };
      t(4, 26, 'C', WHITE, '#24406f'); t(44, 26, 'T', WHITE, '#24406f'); t(24, 6, 'P', SKY, '#24536f'); t(24, 46, 'W', SKY, '#24536f'); t(24, 26, 'A', GOLD, '#6b430a');
      S.put(box(64, 26, 17, 19, 3), ['#f4d3df', '#fbe6ed', '#e6b7c8', '#a86d84']); // still to be found
      S.map(69, 31, ['.qqq.', 'q...q', '....q', '..qq.', '..q..', '.....', '..q..'], { q: '#a63c63' });
      S.put(ell(62, 61, 6, 4.8), PINK).put(ell(54, 55, 2.4, 3), PINK).put(ell(59, 51.500, 2.4, 3), PINK).put(ell(65.500, 51.500, 2.4, 3), PINK).put(ell(70.500, 55, 2.4, 3), PINK);
    },
  };
  const made = {}, A = { W, H, ids: Object.keys(PIC) };
  A.dots = id => { if (!made[id]){ const S = sheet(W, H); PIC[id](S); made[id] = S; } return made[id]; };
  const big = () => { try { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1; } catch (e) { return 1; } };
  function paint(S, k){ const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = S.w * k; c.height = S.h * k; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++){ const v = S.at(x, y); if (!v) continue; let n = 1; while (S.at(x + n, y) === v) n++; g.fillStyle = v; g.fillRect(x * k, y * k, n * k, k); x += n - 1; } return c; }
  A.pic = function (id, width){
    const real = (root.devicePixelRatio || 1) * big(), k = Math.max(1, Math.round(width * real / W)), c = paint(A.dots(id), k); c.className = 'px'; c.style.width = c.width / real + 'px'; c.style.height = c.height / real + 'px'; return c;
  };
  // hills in two rows, the back one paler, with tufts of grass and small flowers. The strip repeats, so both ends meet
  A.hillDots = function (hue){
    const w = 192, h = 72, S = sheet(w, h), wave = (x, a, b, p) => Math.round(Math.sin(x / w * Math.PI * 2 + p) * a + Math.sin(x / w * Math.PI * 4 + p * 2) * b);
    const c = (dh, s, l) => `hsl(${(hue + dh + 360) % 360} ${s}% ${l}%)`;
    for (let x = 0; x < w; x++){ const a = 16 + wave(x, 8, 3, .6), b = 38 + wave(x, 6, 4, 2.4); for (let y = a; y < h; y++) S.dot(x, y, y < a + 2 ? c(0, 66, 92) : c(0, 60, 87)); for (let y = b; y < h; y++) S.dot(x, y, y < b + 2 ? c(-10, 62, 88) : y > b + 18 && (x + y) % 2 === 0 && y < b + 20 ? c(-10, 52, 79) : y >= b + 20 ? c(-10, 52, 79) : c(-10, 56, 83)); }
    for (let i = 0; i < 9; i++){ const x = 9 + i * 21, b = 38 + wave(x, 6, 4, 2.4) + 5 + i * 7 % 12; if (i % 3) S.map(x, b, ['g...g', '.g.g.', '..g..'], { g: c(-10, 44, 72) }); else S.map(x, b, ['.p.', 'pyp', '.p.', '.g.'], { p: '#ffffff', y: '#ffd25e', g: c(-10, 44, 72) }); }
    return S;
  };
  A.hills = function (el, hue){ try { const c = paint(A.hillDots(hue), 1); el.style.backgroundImage = `url(${c.toDataURL()})`; } catch (e) { console.warn(e); } };
  root.ZooPuzzleArt = A; if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof self !== 'undefined' ? self : globalThis);
