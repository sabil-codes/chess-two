// The pixel paper the high definition animals are drawn on: hd.js gives shapes, this puts them on a true grid of N by N dots.
// Every shape becomes whole dots of flat colour in a few shades (light from above), with an outline one dot wide in its own
// dark tone; nothing is blurred or half filled. Eyes, noses and mouths are set dot by dot (hd-parts.js, H.face). It answers
// to the same names as a canvas context, as far as the animals need them. Loaded before hd-parts.js.
(function (root){
  'use strict';
  const pens = new Map(), colours = new Map(), KEYS = ['hi', 'lit', 'base', 'shade'];
  function pen(N){ let s = pens.get(N); if (!s || s.isContextLost && s.isContextLost()){ const c = document.createElement('canvas'); c.width = c.height = N; s = c.getContext('2d', { willReadFrequently: true }); if (pens.size > 12) pens.clear(); pens.set(N, s); } return s; }
  // '#rrggbb', 'hsl(...)', 'hsla(...)', 'rgba(...)' as [r, g, b, a].
  function rgba(c){
    let v = colours.get(c); if (v) return v; const n = (c.match(/-?[\d.]+/g) || []).map(Number);
    if (c[0] === '#'){ const x = c.length < 6 ? c.replace(/[0-9a-f]/gi, '$&$&') : c; v = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); v.push(1); }
    else if (c.startsWith('hsl')){ const h = ((n[0] % 360) + 360) % 360, q = n[1] / 100, l = n[2] / 100, a = q * Math.min(l, 1 - l), f = k => { const z = (k + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(z - 3, 9 - z, 1)))); }; v = [f(0), f(8), f(4), n[3] == null ? 1 : n[3]]; }
    else v = [n[0], n[1], n[2], n[3] == null ? 1 : n[3]];
    if (colours.size > 4000) colours.clear(); colours.set(c, v); return v;
  }
  const pack = (r, g, b) => (r << 16 | g << 8 | b) + 1; // 0 is an empty dot

  root.ZooHDPixel = function (N){
    const s = pen(N), NN = N * N, col = new Uint32Array(NN), kind = new Uint8Array(NN), tone = new Uint8Array(NN), level = new Uint8Array(NN), tones = [null], g = {}; // kind: 0 empty, 1 colour, 2 outline, 3 set by hand
    let clip = null, stack = [], path = null; s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, N, N); s.lineJoin = s.lineCap = 'round'; s.setTransform(N / 100, 0, 0, N / 100, 0, 0);
    // speed: a picture asks where it is a thousand times, so the place is reckoned here too: x' = A x + E1 y + X0, y' = B x + D y + Y0
    let A = N / 100, B = 0, E1 = 0, D = N / 100, X0 = 0, Y0 = 0; const boxes = new WeakMap(), whole = [0, 0, N - 1, N - 1], boxOf = m => boxes.get(m) || whole; // a shape -> [x, y, x, y] that holds all of it
    g.N = N; g.pixel = true; g.globalAlpha = 1; g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 1;
    // ----- like a context
    g.save = () => { s.save(); stack.push([clip, g.globalAlpha, A, B, E1, D, X0, Y0]); }; g.restore = () => { s.restore(); const z = stack.pop(); clip = z[0]; g.globalAlpha = z[1]; A = z[2]; B = z[3]; E1 = z[4]; D = z[5]; X0 = z[6]; Y0 = z[7]; };
    g.translate = (x, y) => { s.translate(x, y); X0 += A * x + E1 * y; Y0 += B * x + D * y; };
    g.scale = (x, y) => { s.scale(x, y); A *= x; B *= x; E1 *= y; D *= y; };
    g.rotate = t => { s.rotate(t); const c = Math.cos(t), i = Math.sin(t), a = A, b = B; A = a * c + E1 * i; B = b * c + D * i; E1 = E1 * c - a * i; D = D * c - b * i; };
    for (const k of ['createLinearGradient', 'createRadialGradient']) g[k] = (...a) => s[k](...a);
    g.beginPath = () => { path = new Path2D(); path.box = [1e9, 1e9, -1e9, -1e9]; };
    // a line's reach: every point it is given, bends included
    const POINTS = { moveTo: a => a, lineTo: a => a, quadraticCurveTo: a => a, bezierCurveTo: a => a, closePath: () => [], arc: a => [a[0] - a[2], a[1] - a[2], a[0] + a[2], a[1] + a[2]], ellipse: a => { const r = Math.max(a[2], a[3]); return [a[0] - r, a[1] - r, a[0] + r, a[1] + r]; }, rect: a => [a[0], a[1], a[0] + a[2], a[1] + a[3]], roundRect: a => [a[0], a[1], a[0] + a[2], a[1] + a[3]] };
    for (const k of ['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'ellipse', 'arc', 'rect', 'roundRect', 'closePath']){ const f = POINTS[k]; g[k] = (...a) => { path[k](...a); const b = path.box, l = f(a); for (let i = 0; i < l.length; i += 2){ if (l[i] < b[0]) b[0] = l[i]; if (l[i] > b[2]) b[2] = l[i]; if (l[i + 1] < b[1]) b[1] = l[i + 1]; if (l[i + 1] > b[3]) b[3] = l[i + 1]; } }; }
    const zoom = g.zoom = () => Math.sqrt(Math.abs(A * D - B * E1));
    g.at = (x, y) => [A * x + E1 * y + X0, B * x + D * y + Y0];
    let seen = null; const ALL = [0, 0, N, N]; // seen: the dots `read` saw last, with their colours, and where they lie [data, x, y, width]
    function read(f, cut, at){ // the dots at least half covered by what f paints. at: where to look [x, y, w, h]
      const m = new Uint8Array(NN); f(); const [ax, ay, w, h] = at; if (w <= 0 || h <= 0){ boxes.set(m, [0, 0, -1, -1]); seen = null; return m; }
      const d = s.getImageData(ax, ay, w, h).data, v = new Uint32Array(d.buffer); let x0 = N, y0 = N, x1 = -1, y1 = -1; seen = [d, ax, ay, w];
      for (let y = 0, i = 0; y < h; y++) for (let x = 0, o = (y + ay) * N + ax; x < w; x++, i++) if (v[i]){ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; if (d[i * 4 + 3] > cut) m[o + x] = 1; }
      if (x1 >= 0){ s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(ax + x0, ay + y0, x1 - x0 + 1, y1 - y0 + 1); s.setTransform(A, B, E1, D, X0, Y0); }
      boxes.set(m, [ax + x0, ay + y0, ax + x1, ay + y1]); return m;
    }
    // where on the paper these paths can leave a mark; o: how much wider than themselves
    function field(ps, o){
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (const p of ps){ const q = p.box; if (!q) return ALL; if (q[2] < q[0]) continue; for (let k = 0; k < 4; k++){ const x = k & 1 ? q[2] + o : q[0] - o, y = k & 2 ? q[3] + o : q[1] - o, X = A * x + E1 * y + X0, Y = B * x + D * y + Y0; if (X < a) a = X; if (X > c) c = X; if (Y < b) b = Y; if (Y > d) d = Y; } }
      if (c < a) return [0, 0, 0, 0]; if (!(c - a < 1e6 && d - b < 1e6)) return ALL; a = Math.max(0, Math.floor(a) - 1); b = Math.max(0, Math.floor(b) - 1); return [a, b, Math.min(N, Math.ceil(c) + 1) - a, Math.min(N, Math.ceil(d) + 1) - b];
    }
    const solid = (ps, cut = 116) => read(() => { s.fillStyle = '#000'; for (const p of ps) s.fill(p); }, cut, field(ps, 0));
    const wide = (p, w) => { const z = zoom(), px = w * z, l = Math.max(px, 1) / z; return read(() => { s.strokeStyle = '#000'; s.lineWidth = l; s.lineCap = g.lineCap || 'round'; s.lineJoin = 'round'; s.stroke(p); }, px < 1.6 ? 126 : 116, g.lineCap && g.lineCap !== 'round' ? ALL : field([p], l * 0.55)); };
    function lay(m, c){ // one flat colour, or a see-through one mixed into what is there
      const alpha = c[3] * g.globalAlpha; if (alpha < 0.3) return; const full = pack(c[0], c[1], c[2]), [x0, y0, x1, y1] = boxOf(m);
      for (let y = y0; y <= y1; y++) for (let i = y * N + x0, e = y * N + x1; i <= e; i++) if (m[i] && (!clip || clip[i])){ if (alpha > 0.88) col[i] = full; else if (col[i]){ const v = col[i] - 1; col[i] = pack(Math.round((v >> 16) * (1 - alpha) + c[0] * alpha), Math.round((v >> 8 & 255) * (1 - alpha) + c[1] * alpha), Math.round((v & 255) * (1 - alpha) + c[2] * alpha)); } else if (alpha < 0.5) continue; else col[i] = full; kind[i] = 1; tone[i] = 0; }
    }
    function shades(m){ if (!seen) return; const [d, ax, ay, w] = seen, [x0, y0, x1, y1] = boxOf(m); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y * N + x, j = ((y - ay) * w + x - ax) * 4; if (m[i] && (!clip || clip[i])) lay1(i, [d[j], d[j + 1], d[j + 2]], d[j + 3] / 255 * g.globalAlpha); } }
    function lay1(i, c, a){ if (a < 0.3) return; const v = col[i] - 1; if (!col[i]) a = 1; const q = x => Math.round(x / 12) * 12, w = (x, y) => Math.min(255, q(x * (1 - a) + y * a)); col[i] = col[i] ? pack(w(v >> 16, c[0]), w(v >> 8 & 255, c[1]), w(v & 255, c[2])) : pack(...c); kind[i] = 1; tone[i] = 0; }
    g.fill = p => { p = p || path; if (typeof g.fillStyle === 'string') lay(solid([p]), rgba(g.fillStyle)); else shades(read(() => { s.fillStyle = g.fillStyle; s.fill(p); }, 70, field([p], 0))); };
    g.fillRect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); g.fill(p); };
    g.stroke = p => { if (g.lineWidth * zoom() < 0.42) return; lay(wide(p || path, g.lineWidth), rgba(g.strokeStyle)); };
    // ----- what the animals are made of
    const edge = (m, i) => { const x = i % N; return x === 0 || x === N - 1 || i < N || i >= NN - N || !m[i - 1] || !m[i + 1] || !m[i - N] || !m[i + N]; };
    // paths: one body. t: its tones. at: {x, y, r}, where the light falls. o.line: false for no outline, or a colour; o.flat: a
    // marking, nearly one colour; o.open: [x, y, r], no outline that near to where it grows out of something else
    g.part = function (paths, t, at, o = {}, m){
      m = m || solid(paths); const [x0, y0, x1, y1] = boxOf(m), thin = () => { let a = 0, b = 0; for (let y = y0; y <= y1; y++) for (let i = y * N + x0, e = y * N + x1; i <= e; i++) if (m[i]){ a++; if (edge(m, i)) b++; } return b > a * 0.86; }; let id = tones.indexOf(t); if (id < 0){ id = tones.length; tones.push(t); }
      const det = A * D - B * E1 || 1e-9, Ta = D / det, Tb = -B / det, Tc = -E1 / det, Td = A / det, Te = (E1 * Y0 - D * X0) / det, Tf = (B * X0 - A * Y0) / det, r = at.r || 1, cy = at.y - r * 0.34, c = KEYS.map(k => pack(...rgba(t[k]))), ln = o.line === false ? 0 : pack(...rgba(o.line || (thin() ? t.shade : t.line))), a = o.flat ? 0.0 : 0.66, b = o.flat ? 1.3 : 1.13, op = o.open;
      const ax = at.x, aa = a * a * (a < 0 ? -1 : 1), bb = b * b, o0 = op ? op[0] : 0, o1 = op ? op[1] : 0, near = op ? op[2] * Math.abs(op[2]) : 0;
      for (let j = y0; j <= y1; j++) for (let k = x0, i = j * N + x0; k <= x1; k++, i++) if (m[i] && (!clip || clip[i])){
        const px = k + 0.5, py = j + 0.5, x = Ta * px + Tc * py + Te, y = Tb * px + Td * py + Tf, h = op ? (x - o0) * (x - o0) + (y - o1) * (y - o1) : 0;
        if (ln && edge(m, i) && !(op && h < near)){ col[i] = ln; kind[i] = 2; tone[i] = 0; continue; }
        if (op && h < near * 0.49 && kind[i] === 1) continue;
        const u = (x - ax) / r, v = (y - cy) / r, d = u * u + v * v, l = d < aa ? 1 : d < bb ? 2 : 3; col[i] = c[l]; kind[i] = 1; tone[i] = id; level[i] = l;
      }
      return m;
    };
    g.tube = (p, w, t, at, o) => g.part(null, t, at, o, wide(p, w));
    // a round shape laid on the grid as a pixel artist would: whole dots across, the same on the left as on the right.
    // Nothing when it lies at an angle or is large: then its true shape does better
    g.disc = function (x, y, rx, ry){
      if (Math.abs(B) > 0.001 || Math.abs(E1) > 0.001) return null; const w = Math.round(rx * 2 * Math.abs(A)), l = Math.round(ry * 2 * Math.abs(D)); if (w > N * 0.36 || w < 2 || l < 2) return null;
      const [X, Y9] = g.at(x, y), x0 = X > N / 2 ? N - Math.round(N - X - w / 2) - w : Math.round(X - w / 2), m = new Uint8Array(NN); g.round(x0, Math.round(Y9 - l / 2), w, l, (j, a, b) => { if (j >= 0 && j < N) for (let i = Math.max(0, a); i <= Math.min(N - 1, b); i++) m[j * N + i] = 1; }, 2.1); const Y = Math.round(Y9 - l / 2); boxes.set(m, [Math.max(0, x0), Math.max(0, Y), Math.min(N - 1, x0 + w - 1), Math.min(N - 1, Y + l - 1)]); return m;
    };
    g.flat = (m, c) => lay(m, rgba(c));
    // paints only inside a shape, and leaves its outline alone
    g.inside = function (p, f){ const m = solid([p]), was = clip, c = new Uint8Array(NN), [x0, y0, x1, y1] = boxOf(m); for (let y = y0; y <= y1; y++) for (let i = y * N + x0, e = y * N + x1; i <= e; i++) if (m[i] && kind[i] !== 2 && (!was || was[i])) c[i] = 1; g.save(); clip = c; f(); g.restore(); };
    g.clip = p => { const m = solid([p || path]); if (clip) for (let i = 0; i < NN; i++) m[i] &= clip[i]; clip = m; };
    // the shadow a shape throws on what is already there: one shade darker
    g.drop = function (p){ const m = solid([p]), [x0, y0, x1, y1] = boxOf(m); for (let y = y0; y <= y1; y++) for (let i = y * N + x0, e = y * N + x1; i <= e; i++) if (m[i] && kind[i] === 1 && tone[i] && level[i] < 3){ level[i]++; col[i] = pack(...rgba(tones[tone[i]][KEYS[level[i]]])); } };
    // ----- dot by dot, in dots of the grid. mix: how much of the colour
    g.dot = function (x, y, c, a = 1){ if (x < 0 || y < 0 || x >= N || y >= N) return; const i = y * N + x; c = rgba(c); if (clip && !clip[i]) return; if (a < 1 && col[i]){ const v = col[i] - 1; col[i] = pack(Math.round((v >> 16) * (1 - a) + c[0] * a), Math.round((v >> 8 & 255) * (1 - a) + c[1] * a), Math.round((v & 255) * (1 - a) + c[2] * a)); } else col[i] = pack(c[0], c[1], c[2]); kind[i] = 3; };
    // f paints only on the coat: never on an outline or beside the animal
    g.onSkin = f => { const was = clip, c = new Uint8Array(NN); for (let i = 0; i < NN; i++) c[i] = kind[i] === 1 && (!was || was[i]) ? 1 : 0; clip = c; f(); clip = was; };
    g.box = (x, y, w, h, c, a) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.dot(x + i, y + j, c, a); };
    // a round shape in a box of w by h dots; f(row, x0, x1) paints a row of it
    g.round = (x, y, w, h, f, e = 2.5) => { for (let j = 0; j < h; j++){ const v = Math.abs((j + 0.5 - h / 2) / (h / 2)), k = Math.round(w / 2 - w / 2 * Math.pow(1 - Math.pow(v, e), 1 / e)); if (w - 2 * k > 0) f(y + j, x + k, x + w - k - 1); } };
    // speed: the paper as it is now, and back to it (hd.js keeps an animal without its face, for its other faces and for a blink)
    g.keep = () => ({ col: col.slice(), kind: kind.slice(), tone: tone.slice(), level: level.slice(), tones: tones.slice() });
    g.back = k => { col.set(k.col); kind.set(k.kind); tone.set(k.tone); level.set(k.level); tones.length = 0; tones.push(...k.tones); };
    // ----- done: lone dots join their neighbours, and it becomes a picture
    g.done = function (){
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++){ const i = y * N + x; if (kind[i] !== 1 && kind[i] !== 2) continue; const c = col[i]; if (col[i - 1] === c || col[i + 1] === c || col[i - N] === c || col[i + N] === c) continue; const n = [col[i - 1], col[i + 1], col[i - N], col[i + N]];
         if (kind[i] === 2 && [col[i - N - 1], col[i - N + 1], col[i + N - 1], col[i + N + 1]].includes(c)) continue;
        let best = 0, most = 0; for (const v of n) if (v){ const q = n.filter(z => z === v).length; if (q > most){ most = q; best = v; } } if (best) col[i] = best; }
      const c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'), im = q.createImageData(N, N), d = im.data; for (let i = 0; i < NN; i++) if (col[i]){ const v = col[i] - 1; d[i * 4] = v >> 16; d[i * 4 + 1] = v >> 8 & 255; d[i * 4 + 2] = v & 255; d[i * 4 + 3] = 255; }
      q.putImageData(im, 0, 0); return c;
    };
    return g;
  };
})(typeof self !== 'undefined' ? self : this);
