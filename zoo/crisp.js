// Crisp pixels. The world is measured in the yard's small units (16 to a tile), and every picture in it is pixel art with TWO
// pixels to a unit: the ground, the keeper, the trees and the animals (64 pixels across) all lie on that one grid. zoo/game.js
// paints a small picture of the screen at that size and lays it down at a whole number of screen dots to a pixel, so nothing is
// ever blurred or half a pixel. window.ZooCrisp:
//   k                      2: pixels to a unit
//   make(w, h, f, k, how)  a new canvas of w x h units, drawn by f(g) in units with ordinary shapes, then set in clean pixels: each
//                          takes the colour most of it has (never a mix), few colours, hard edges. how: {raw: 1} leaves it alone,
//                          {colours: 24, apart: 30} how many and how different, {keep: ['#...']} some that must stay, {fine: 1} soft light in more steps. It knows its size in units: .lw, .lh
//   kept(key, w, h, f, how)  the same, made once for each key
//   stamp(g, key, x, y, w, h, ax, ay, f, how)  paints a kept one with its point ax, ay at x, y: for things that move, a key for each frame
//   smooth(canvas)         an old picture (one pixel to a unit) brought to two, its steps halved along the edges and nothing blurred
//   look(img)              the picture to use for img: itself, or its finer one when it is an old one
//   copy(img, k)           a canvas for a panel, about k dots a unit, enlarged a whole number of times. .lw, .lh: units
//   fit(img, max)          the same for a place of at most max CSS pixels, its CSS size set
// A context from ZooLayers.night(g, dark) does all of this by itself: drawImage(picture, x, y) takes the size in units.
(function (root){
  'use strict';
  const C = { k: 2, rev: 0 }; let made = new Map(), older = new Map(); const finer = new WeakMap();
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  C.scale = () => false; // the grid is the same on every screen

  // ---------- shapes into pixels ----------
  // src was drawn n times too large; out gets one pixel for every n x n of its dots
  const LEVEL = [0, 72, 128, 190, 255], far = (a, b) => { const r = (a & 255) - (b & 255), g = (a >> 8 & 255) - (b >> 8 & 255), l = (a >> 16 & 255) - (b >> 16 & 255); return r * r * 0.9 + g * g * 1.5 + l * l * 0.6; };
  // the same for a whole place, which has no see-through part and is drawn at its own size: one look at each dot, so it takes a tenth of a blink
  function ground(d, W, H, how){
    const v = new Uint32Array(d.buffer, d.byteOffset, W * H), N = 32768, hits = new Uint32Array(N), one = new Uint32Array(N), at = c => (c & 0xf8) >> 3 | (c & 0xf800) >> 6 | (c & 0xf80000) >> 9;
    for (let i = 0; i < v.length; i++){ const k = at(v[i]); if (!hits[k]++) one[k] = v[i]; }
    const list = []; for (let k = 0; k < N; k++) if (hits[k]) list.push(k); list.sort((a, b) => hits[b] - hits[a]); const pal = [], apart = (how.apart || 26) ** 2, most = how.colours || 28, to = new Uint32Array(N);
    for (const k of list){ if (pal.length >= most) break; if (pal.every(p => far(p, one[k]) > apart)) pal.push(one[k]); }
    for (const k of list){ let m = 1e9; for (const p of pal){ const f = far(p, one[k]); if (f < m){ m = f; to[k] = p; } } }
    const c = canvas(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), o = new Uint32Array(im.data.buffer); for (let i = 0; i < v.length; i++) o[i] = to[at(v[i])] | 0xff000000; g.putImageData(im, 0, 0); return c;
  }
  C.pixels = function (src, n, how = {}){
    const W = Math.floor(src.width / n), H = Math.floor(src.height / n), d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, sw = src.width, N = n * n;
    if (n === 1 && W * H > 60000 && !how.fine) return ground(d, W, H, how);
    const px = new Uint32Array(W * H), key = new Int32Array(N), votes = new Float32Array(N), R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), hits = new Map(), v32 = new Uint32Array(d.buffer, d.byteOffset, src.width * src.height), flat = new Map(); // speed: most cells are one colour (or empty); what one colour comes to is worked out once
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const p0 = y * n * sw + x * n, one = v32[p0]; let same = true; for (let j = 0; same && j < n; j++) for (let i = 0, p = p0 + j * sw; i < n; i++, p++) if (v32[p] !== one){ same = false; break; }
      if (same){ if (!one) continue; const had = flat.get(one); if (had !== undefined){ if (had){ px[y * W + x] = had; const s = had & 0xfcfcfc; hits.set(s, (hits.get(s) || 0) + 1); } continue; } flat.set(one, 0); }
      let q = 0, clear = 0, sumA = 0;
      for (let j = 0; j < n; j++) for (let i = 0, p = ((y * n + j) * sw + x * n) * 4; i < n; i++, p += 4){
        const a = d[p + 3]; sumA += a; if (a < 20){ clear++; continue; }
        const r = d[p], g = d[p + 1], b = d[p + 2], k = (r >> 4) << 11 | (g >> 4) << 6 | (b >> 4) << 1 | (a > 150 ? 1 : 0); let u = 0; while (u < q && key[u] !== k) u++;
        if (u === q){ key[q] = k; votes[q] = R[q] = G[q] = B[q] = 0; q++; }
        const v = 1.35 - (r * 0.3 + g * 0.59 + b * 0.11) / 255 * 0.45; votes[u] += v; R[u] += r * v; G[u] += g * v; B[u] += b * v; // dark lines are thin, so they count a little more
      }
      if (clear * 2 > N || !q) continue;
      let u = 0; for (let i = 1; i < q; i++) if (votes[i] > votes[u]) u = i;
      let a = sumA / (N - clear); let full = key[u] & 1; for (let i = 0; i < q; i++) if (key[i] === (key[u] | 1)) full = 1; if (!how.fine && full) a = 255; else if (how.fine) a = Math.round(a / 20) * 20; else { let f = 0; for (let i = 1; i < 5; i++) if (Math.abs(LEVEL[i] - a) < Math.abs(LEVEL[f] - a)) f = i; a = LEVEL[f]; } if (a < 1) continue;
      const v = votes[u], c = (Math.min(255, a) << 24 | Math.round(B[u] / v) << 16 | Math.round(G[u] / v) << 8 | Math.round(R[u] / v)) >>> 0; px[y * W + x] = c; if (same) flat.set(one, c); const s = c & 0xfcfcfc; hits.set(s, (hits.get(s) || 0) + 1);
    }
    // few colours: the commonest, each clearly different from the others, and every pixel takes the nearest of them
    const most = how.colours || 28, apart = how.apart || 26, pal = [];
    for (const c of how.keep || []) pal.push(parseInt(c.slice(5, 7) + c.slice(3, 5) + c.slice(1, 3), 16));
    const list = [...hits].sort((a, b) => b[1] - a[1]); for (const [c] of list){ if (pal.length >= most) break; if (pal.every(p => far(p, c) > apart * apart)) pal.push(c); }
    const to = new Map(); for (const [c] of list){ let best = pal[0], m = 1e9; for (const p of pal){ const f = far(p, c); if (f < m){ m = f; best = p; } } to.set(c, best); }

    const o = new Uint32Array(W * H); for (let i = 0; i < px.length; i++) if (px[i]) o[i] = (px[i] & 0xff000000 | to.get(px[i] & 0xfcfcfc)) >>> 0;
    const c = canvas(W, H), g = c.getContext('2d'), im = g.createImageData(W, H); new Uint32Array(im.data.buffer).set(o); g.putImageData(im, 0, 0); return c;
  };
  C.make = function (w, h, f, k = C.k, how = {}){
    const W = Math.ceil(w * k), H = Math.ceil(h * k), n = how.raw ? 1 : how.n || (W * H > 160000 ? 2 : 4), s = canvas(W * n, H * n), g = s.getContext('2d', how.raw ? undefined : { willReadFrequently: true });
    g.scale(k * n, k * n); g.lineCap = g.lineJoin = 'round'; f(g); const c = how.raw ? s : C.pixels(s, n, how); if (c !== s) s.width = s.height = 1; c.lw = W / k; c.lh = H / k; c.dots = k; return c;
  };
  // speed: when there are many, only those that nothing has asked for in a long while go (once all of them went, and all came back in one slow frame)
  C.kept = function (key, w, h, f, how){ let c = made.get(key); if (!c){ if (made.size > 700){ older = made; made = new Map(); } c = older.get(key) || C.make(w, h, f, C.k, how); made.set(key, c); } return c; };
  C.stamp = function (g, key, x, y, w, h, ax, ay, f, how){ const c = C.kept(key, w, h, q => { q.translate(ax, ay); f(q); }, how); g.drawImage(c, x - ax, y - ay); };

  // ---------- old pictures ----------
  // Two for one, and where an edge runs aslant the corner between takes the colour of the side it belongs to: finer steps, no new colours
  C.smooth = function (src){
    let out = finer.get(src); if (out) return out;
    const w = src.width, h = src.height, d = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x];
    out = canvas(w * 2, h * 2); const g = out.getContext('2d'), im = g.createImageData(w * 2, h * 2), o = new Uint32Array(im.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      const e = at(x, y), b = at(x, y - 1), l = at(x - 1, y), r = at(x + 1, y), t = at(x, y + 1), p = (y * w * 2 + x) * 2, on = b !== t && l !== r;
      o[p] = on && l === b ? l : e; o[p + 1] = on && b === r ? r : e; o[p + w * 2] = on && l === t ? l : e; o[p + w * 2 + 1] = on && t === r ? r : e;
    }
    g.putImageData(im, 0, 0); out.lw = w; out.lh = h; out.dots = 2; if (src.core) out.core = src.core; finer.set(src, out); return out;
  };
  // small and made of a few flat dots: an old picture
  C.look = img => img.lw || img.hd || !img.getContext || img.fine || img.width > 120 || img.height > 120 || img.width < 2 ? img : C.smooth(img);
  C.copy = function (img, k){ const s = img.lw ? img : C.smooth(img), n = Math.max(1, Math.round(k * s.lw / s.width)), c = canvas(s.width * n, s.height * n), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height); c.lw = s.lw; c.lh = s.lh; c.style.imageRendering = 'pixelated'; return c; };
  // a canvas for a panel, at most `max` CSS pixels large, every pixel a whole number of the screen's dots
  C.fit = function (img, max){ const s = img.lw ? img : C.smooth(img), d = Math.min(3, root.devicePixelRatio || 1), n = Math.max(1, Math.floor(max * d / Math.max(s.width, s.height))), c = C.copy(s, n * s.width / s.lw); c.style.width = c.width / d + 'px'; c.style.height = c.height / d + 'px'; return c; };
  // drawImage in units, for a real context, always onto whole pixels
  C.put = function (g, img, a){
    if (a.length === 2 || a.length === 4 && img.lw && a[2] === img.lw && a[3] === img.lh){
      let x = a[0], y = a[1]; const m = g.getTransform && g.getTransform(); if (m && !m.b && !m.c && m.a && m.d){ x = (Math.round(m.e + x * m.a) - m.e) / m.a; y = (Math.round(m.f + y * m.d) - m.f) / m.d; }
      return img.lw ? g.drawImage(img, x, y, img.lw, img.lh) : g.drawImage(img, x, y);
    }
    if (a.length > 4 && img.lw){ const s = img.width / img.lw; return g.drawImage(img, a[0] * s, a[1] * s, a[2] * s, a[3] * s, a[4], a[5], a[6], a[7]); }
    return g.drawImage(img, ...a);
  };
  root.ZooCrisp = C;
})(typeof self !== 'undefined' ? self : this);
