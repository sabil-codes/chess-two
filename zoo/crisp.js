// Crisp pictures. The world is measured in the yard's small units (16 to a tile); this file draws it at the screen's real
// resolution. window.ZooCrisp:
//   k                      dots to one unit on this screen now (set by zoo/game.js through scale(); art is made for it)
//   make(w, h, f, k)       a new canvas of w x h units, drawn by f(g) in units. It remembers its size in units: .lw, .lh
//   kept(key, w, h, f)     the same, made once for each key and k
//   smooth(canvas, k)      an old blocky picture with its steps rounded off, k times as large. Kept, so ask as often as you like
//   look(img)              the picture to use for img on this screen: itself, or its smoothed one when it is small and blocky
//   copy(img, k)           a plain canvas for a panel, at k dots a unit (its width / k is the size in units)
// A context from ZooLayers.night(g, dark) does all of this by itself: drawImage(picture, x, y) takes the size in units.
(function (root){
  'use strict';
  const C = { k: 4, rev: 0 }, made = new Map(); let smoothed = new WeakMap();
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  C.scale = function (k){ k = Math.max(1, Math.min(9, k)); if (Math.abs(k - C.k) < 0.01) return false; C.k = k; C.rev++; made.clear(); smoothed = new WeakMap(); return true; };
  C.make = function (w, h, f, k = C.k){
    const c = canvas(Math.ceil(w * k), Math.ceil(h * k)), g = c.getContext('2d'); c.lw = c.width / k; c.lh = c.height / k; c.dots = k;
    g.scale(k, k); g.lineCap = g.lineJoin = 'round'; f(g); return c;
  };
  C.kept = function (key, w, h, f){ let c = made.get(key); if (!c){ if (made.size > 900) made.clear(); c = C.make(w, h, f); made.set(key, c); } return c; };

  // ---------- smoothing ----------
  // Every dot of the large picture asks the small dots round it which colour it should have: near ones count most, dots of one
  // colour vote together, and the strongest colour wins almost outright. Staircases come out as curves, flat areas stay clean.
  const SIG = 0.62, POW = 4;
  C.smooth = function (src, k = C.k){
    k = Math.max(1, Math.min(9, Math.ceil(k - 0.01))); let by = smoothed.get(src); if (!by) smoothed.set(src, by = {}); if (by[k]) return by[k];
    const w = src.width, h = src.height, d = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer), W = w * k, H = h * k;
    const out = canvas(W, H), og = out.getContext('2d'), im = og.createImageData(W, H), o = im.data, o32 = new Uint32Array(o.buffer);
    const wt = []; for (let p = 0; p < k; p++){ const f = (p + 0.5) / k - 0.5, r = []; for (let i = -2; i <= 2; i++) r.push(Math.exp(-((i - f) ** 2) / (2 * SIG * SIG))); wt.push(r); }
    const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : (d[y * w + x] >>> 24) < 8 ? 0 : d[y * w + x];
    const cols = new Uint32Array(25), sum = new Float64Array(25), near = new Uint8Array(25);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      let n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++){ const c = at(x + i, y + j); let q = 0; while (q < n && cols[q] !== c) q++; if (q === n) cols[n++] = c; near[(j + 2) * 5 + i + 2] = q; }
      if (n === 1){ if (cols[0]) for (let b = 0; b < k; b++) o32.fill(cols[0], (y * k + b) * W + x * k, (y * k + b) * W + x * k + k); continue; }
      for (let b = 0; b < k; b++) for (let a = 0; a < k; a++){
        sum.fill(0, 0, n); for (let j = 0, q = 0; j < 5; j++) for (let i = 0; i < 5; i++, q++) sum[near[q]] += wt[b][j] * wt[a][i];
        let R = 0, G = 0, B = 0, A = 0, T = 0;
        for (let q = 0; q < n; q++){ const v = sum[q] ** POW, c = cols[q], al = (c >>> 24) * v; T += v; A += al; R += (c & 255) * al; G += (c >> 8 & 255) * al; B += (c >> 16 & 255) * al; }
        const p = ((y * k + b) * W + x * k + a) * 4; if (A > 0){ o[p] = R / A; o[p + 1] = G / A; o[p + 2] = B / A; o[p + 3] = A / T; }
      }
    }
    og.putImageData(im, 0, 0); out.lw = w; out.lh = h; out.dots = k; if (src.core) out.core = src.core;
    return by[k] = out;
  };
  // small and made of a few flat dots: an old picture
  C.look = img => img.lw || !img.getContext || img.fine || img.width > 120 || img.height > 120 || img.width < 2 ? img : C.smooth(img, C.k);
  C.copy = function (img, k){ const s = img.lw ? img : C.smooth(img, k), w = s.lw || s.width, h = s.lh || s.height, c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); c.lw = w; c.lh = h; return c; };
  // drawImage in units, for a real context
  C.put = function (g, img, a){
    if (a.length === 2) return img.lw ? g.drawImage(img, a[0], a[1], img.lw, img.lh) : g.drawImage(img, a[0], a[1]);
    if (a.length > 4 && img.lw){ const s = img.width / img.lw; return g.drawImage(img, a[0] * s, a[1] * s, a[2] * s, a[3] * s, a[4], a[5], a[6], a[7]); }
    return g.drawImage(img, ...a);
  };
  root.ZooCrisp = C;
})(typeof self !== 'undefined' ? self : this);
