// The parts of the animals up close (zoo/hd.js puts them together): colours, shapes, ears, noses, faces and moods, in a box of
// 100 by 100 that hd-pixel.js lays on a grid of dots. One look for all of them: round forms in three flat shades, light from
// above, an outline in a deeper tone of the same coat (never black), big sparkling eyes set low, a blush. Loaded before hd.js.
(function (root){
  'use strict';
  const H = {}, PI = Math.PI, TAU = PI * 2;
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, k) => a + (b - a) * k;
  const hsl = (h, s, l, a) => `hsla(${((h % 360) + 360) % 360},${cl(s, 0, 100)}%,${cl(l, 0, 100)}%,${a == null ? 1 : a})`;
  H.cl = cl; H.mix = mix; H.hsl = hsl;

  // ---------- colour ----------
  const toward = (x, t, k) => { const d = ((t - x + 540) % 360) - 180; return x + d * k; };
  // very dark coats are lifted a little, so the shapes in them can be read, and very loud ones calmed
  function soft(c, wilt){ let [h, s, l] = c; if (l < 38) l = 38 - (38 - l) * 0.62; if (s > 78) s = 78 + (s - 78) * 0.4; if (l > 94) l = 94; if (wilt){ s *= 0.45; l = l * 0.9 + 5; } return [h, s, l]; }
  function tone(c, wilt){
    const [h, s, l] = soft(c, wilt), pale = l > 80;
    return { c: [h, s, l], hi: hsl(toward(h, 50, 0.2), s + 6, Math.min(98, l + 15)), lit: hsl(toward(h, 48, 0.12), s + 4, Math.min(97.5, l + 7)), base: hsl(h, s, l),
      dim: hsl(toward(h, 300, pale ? 0.1 : 0.06), s * (pale ? 0.8 : 1), l - (pale ? 7 : 6)), shade: hsl(toward(h, 285, pale ? 0.22 : 0.1), cl(s * (pale ? 0.9 : 1.02), pale ? 16 : 0, 90), l - (pale ? 13 : 11)),
      line: hsl(toward(h, 340, 0.1), cl(s * (l > 66 ? 0.55 : 0.8) + (pale ? 10 : 4), 12, 56), l > 60 ? l * 0.6 : l * 0.52) };
  }
  H.tone = tone;
  H.palette = function (g, wilt){
    const t = c => tone(c, wilt), hoof = [toward(g.dark[0], 22, 0.75), cl(g.dark[1], 12, 32), 36];
    return { fur: t(g.fur), belly: t(g.belly), dark: t(g.dark), fur2: g.fur2 ? t(g.fur2) : null, pink: t([350, 72, 82]), rose: t([345, 72, 72]), gill: t([338, 82, 68]), beak: t(g.beak || [34, 95, 60]), white: t([40, 34, 95]), ivory: t([42, 62, 86]),
      hoof: t(hoof), leaf: t([112, 48, 50]), slate: t([215, 24, 52]), bill: t([g.dark[0], cl(g.dark[1], 14, 40), 48]), nose: t([g.dark[0], cl(g.dark[1] * 0.7, 12, 40), cl(g.dark[2], 20, 26)]), patch: t([g.dark[0], g.dark[1], Math.max(24, g.dark[2])]), ink: wilt ? '#5b4a58' : '#33232f' };
  };

  // ---------- shapes ----------
  const LW = H.LW = 1.25;
  // speed: a shape says how far it reaches (path.box: x, y, x, y, never too little), so hd-pixel.js need only look there
  const reach = (p, l, o = 0) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of l){ if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; } p.box = [a - o, b - o, c + o, d + o]; return p; };
  H.oval = (cx, cy, rx, ry, rot = 0) => { const p = new Path2D(), x = Math.max(0.1, rx), y = Math.max(0.1, ry), m = Math.max(x, y); p.ellipse(cx, cy, x, y, rot, 0, TAU); p.box = rot ? [cx - m, cy - m, cx + m, cy + m] : [cx - x, cy - y, cx + x, cy + y]; return p; };
  // a round shape with cheeks, corners and tufts of fur. spikes: [{a, b, n, amp, lean}] from angle a to b (0 is right,
  // a quarter turn is down); each one is a soft tuft that leans the way the fur lies
  const TURN = {}; for (const n of [72, 260]){ TURN[n] = new Float64Array(n * 2); for (let i = 0; i < n; i++){ TURN[n][i * 2] = Math.cos(i / n * TAU); TURN[n][i * 2 + 1] = Math.sin(i / n * TAU); } }
  H.blob = function (cx, cy, rx, ry, o = {}){
    const p = new Path2D(), N = o.spikes ? 260 : 72, cheek = o.cheek || 0, sq = o.sq || 0, top = o.top || 0, turn = TURN[N]; let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    for (let i = 0; i < N; i++){
      const a = i / N * TAU, c = turn[i * 2], s = turn[i * 2 + 1]; let k = 1;
      if (sq) k *= 1 + sq * Math.pow(Math.sin(2 * a), 2);
      let wx = 1 + (s > 0 ? cheek * Math.sin(Math.min(PI, a)) * Math.abs(c) * 1.4 : top * s * -1 * Math.abs(c));
      if (o.spikes) for (const f of o.spikes){
        let d = (a - f.a) % TAU; if (d < 0) d += TAU; const len = ((f.b - f.a) % TAU + TAU) % TAU || TAU; if (d >= len) continue;
        const u = d / len * f.n, v = u - Math.floor(u), edge = f.even ? 1 : 0.55 + 0.45 * Math.sin((Math.floor(u) + 0.5) / f.n * PI), at = f.lean === 0 ? 0.5 : f.lean < 0 ? 0.28 : 0.72;
        const w = v < at ? v / at : (1 - v) / (1 - at); k += f.amp * edge * (1 - Math.cos(w * PI * 0.86)) * 0.53; // round tips: fur, not thorns
      }
      const x = cx + c * rx * k * wx, y = cy + s * ry * k; i ? p.lineTo(x, y) : p.moveTo(x, y); if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y;
    }
    p.closePath(); p.box = [ax, ay, bx, by]; return p;
  };
  // fills a shape in flat shades, light from above, and draws its edge, one dot wide (hd-pixel.js). at: {x, y, r} where it lies
  H.fill = (g, path, t, at, o) => g.part([path], t, at, o);
  H.ball = (g, cx, cy, rx, ry, t, o = {}) => g.part([H.oval(cx, cy, rx, ry, o.rot || 0)], t, { x: cx, y: cy, r: Math.max(rx, ry) }, o, o.rot ? null : g.disc(cx, cy, rx, ry));
  // a patch of colour with no edge
  H.glow = function (g, cx, cy, rx, ry, c, a = 1, hard = 0){ const k = hard ? 0.5 + hard * 0.5 : 0.66; const f = hsl(c[0], c[1], c[2], a), m = g.disc(cx, cy, rx * k, ry * k); if (m) g.flat(m, f); else { g.fillStyle = f; g.fill(H.oval(cx, cy, rx * k, ry * k)); } };
  // shapes that are one body (a trunk, its neck, its legs): one outline round all of them, one light over all of them
  H.union = (g, paths, t, at, o) => g.part(paths, t, at, o);
  // a limb as a shape: along pts (2 to 4 points of a curve), w0 wide at its beginning and w1 at its round end
  H.limb = function (pts, w0, w1){
    const n = pts.length, N = 14, at = u => { const v = 1 - u; return [0, 1].map(i => n === 2 ? mix(pts[0][i], pts[1][i], u) : n === 3 ? v * v * pts[0][i] + 2 * v * u * pts[1][i] + u * u * pts[2][i] : v * v * v * pts[0][i] + 3 * v * v * u * pts[1][i] + 3 * v * u * u * pts[2][i] + u * u * u * pts[3][i]); };
    const L = [], Q = []; let a = 0; for (let i = 0; i <= N; i++){ const u = i / N, c = at(u), d = at(Math.min(1, u + 0.02)), e = at(Math.max(0, u - 0.02)); a = Math.atan2(d[1] - e[1], d[0] - e[0]); const w = mix(w0, w1, u) / 2; L.push([c[0] + Math.sin(a) * w, c[1] - Math.cos(a) * w]); Q.push([c[0] - Math.sin(a) * w, c[1] + Math.cos(a) * w]); }
    const p = new Path2D(), e = pts[n - 1], b = pts[0], a0 = Math.atan2(at(0.03)[1] - b[1], at(0.03)[0] - b[0]); p.moveTo(...L[0]); for (const q of L) p.lineTo(...q); reach(p, L.concat(Q, [[e[0] - w1 / 2, e[1] - w1 / 2], [e[0] + w1 / 2, e[1] + w1 / 2], [b[0] - w0 / 2, b[1] - w0 / 2], [b[0] + w0 / 2, b[1] + w0 / 2]])); p.arc(e[0], e[1], w1 / 2, a - PI / 2, a + PI / 2); for (const q of Q.reverse()) p.lineTo(...q); p.arc(b[0], b[1], w0 / 2, a0 + PI / 2, a0 + PI * 1.5); p.closePath(); return p; };
  // a limb in front of the body: its outline begins a little way down, so it grows out of the coat
  H.arm = function (g, pts, w0, w1, t, at, melt = 5){ const p = H.limb(pts, w0, w1); g.part([p], t, at, { open: [pts[0][0], pts[0][1], w0 * 0.3 + melt * 0.9] }); return p; };
  // a limb, neck or tail: a line with round ends. fade: how much of its beginning melts into the body
  H.tube = function (g, pts, w, t, o = {}){
    const p = new Path2D(), n = pts.length; p.moveTo(pts[0][0], pts[0][1]);
    if (n === 2) p.lineTo(pts[1][0], pts[1][1]); else if (n === 3) p.quadraticCurveTo(...pts[1], ...pts[2]); else p.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]);
    reach(p, pts); const a = pts[0], b = pts[n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.tube(p, w + LW, t, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r: Math.max(w, l * 0.6) }, { line: o.line, open: o.fade ? [a[0], a[1], w * 0.6 + l * o.fade * 0.6] : null }); return p;
  };
  H.inside = (g, path, f) => g.inside(path, f);
  H.poly = function (pts, round){ const p = reach(new Path2D(), pts), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; // a smooth closed shape through the middles of its sides; a point with a third value is sharp
    if (!round){ pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; }
    let s = m(pts[n - 1], pts[0]); p.moveTo(...s); for (let i = 0; i < n; i++){ const e = m(pts[i], pts[(i + 1) % n]); if (pts[i][2]){ p.lineTo(pts[i][0], pts[i][1]); p.lineTo(...e); } else p.quadraticCurveTo(pts[i][0], pts[i][1], ...e); } p.closePath(); return p; };
  const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(g); g.stroke(); };
  H.line = line;
  H.heart = (x, y, r) => { const p = reach(new Path2D(), [[x, y]], Math.abs(r) * 1.6); p.moveTo(x, y + r * 0.95); p.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.85, y - r * 1.15, x, y - r * 0.4); p.bezierCurveTo(x + r * 0.85, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.95); p.closePath(); return p; };
  H.star = (x, y, r, k = 0.45, n = 5) => { const p = reach(new Path2D(), [[x, y]], Math.abs(r) * Math.max(1, k)); for (let i = 0; i < n * 2; i++){ const a = -PI / 2 + i * PI / n, q = i % 2 ? r * k : r; p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } p.closePath(); return p; };
  // a triangle with a round tip, for ears: base from a to b, tip t, how round
  const ear = (a, b, t, r = 0.22) => { const p = reach(new Path2D(), [a, b, t], 0.15 * Math.max(Math.hypot(t[0] - a[0], t[1] - a[1]), Math.hypot(t[0] - b[0], t[1] - b[1]))), k = (u, v, q) => [mix(u[0], v[0], q), mix(u[1], v[1], q)], bow = (u, v, o) => { const m = k(u, v, 0.5), dx = v[0] - u[0], dy = v[1] - u[1]; return [m[0] + dy * o, m[1] - dx * o]; }; const s = Math.sign((b[0] - a[0]) * (t[1] - a[1]) - (b[1] - a[1]) * (t[0] - a[0])) || 1, l = k(t, a, r), q = k(t, b, r); p.moveTo(a[0], a[1]); p.quadraticCurveTo(...bow(a, l, -0.12 * s * -1), l[0], l[1]); p.quadraticCurveTo(t[0], t[1], q[0], q[1]); p.quadraticCurveTo(...bow(q, b, -0.12 * s * -1), b[0], b[1]); p.closePath(); return p; };

  // ---------- ears ----------
  // h: the head {x, y, rx, ry, turn}; e: how big they are at this age; low: -1 to 1, drooping when sad, up when excited
  // low2: the other ear, when the two differ
  H.ears = function (g, kind, h, C, e, st, low, C2, low2 = low){
    const { x, y, rx, ry } = h, F = C.fur, tn = h.turn * rx * -0.1;
    const each = f => { for (const s of [-1, 1]){ dr = (s > 0 ? low2 : low) * 0.3; f(s, C2 && s > 0 ? C2 : F, x + tn, s * h.turn > 0 ? 0.88 : 1); } };
    const bend = (st === 1 ? 0.35 : 0); let dr = low * 0.3;
    const disc = (cx, cy, r, t, inner) => { H.ball(g, cx, cy, r, r * 0.98, t); if (inner) H.glow(g, cx, cy + r * 0.12, r * 0.66, r * 0.66, inner.c, 1, 0.72); };
    switch (kind){
      case 'round': each((s, t, x, k) => H.lowEars ? disc(x + s * rx * 1.0 * k, y - ry * (0.06 - dr * 0.4), rx * 0.31 * e, t, C.belly) : disc(x + s * rx * 0.72 * k, y - ry * (0.72 - dr * 0.5), rx * 0.31 * e, t, C.belly.c[2] > 40 ? C.belly : C.pink)); break;
      case 'dark': each((s, t, x, k) => disc(x + s * rx * 0.72 * k, y - ry * (0.74 - dr * 0.5), rx * 0.3 * e, C.dark)); break;
      case 'fluffy': each((s, t, x, k) => { const cx = x + s * rx * 0.94 * k, cy = y - ry * (0.52 - dr * 0.6), r = rx * 0.44 * e; H.fill(g, H.blob(cx, cy, r, r * 0.95, { spikes: s < 0 ? [{ a: PI * 0.55, b: PI * 1.5, n: 6, amp: 0.17, lean: 1 }] : [{ a: -PI * 0.5, b: PI * 0.45, n: 6, amp: 0.17, lean: -1 }] }), t, { x: cx, y: cy, r }); H.fill(g, H.blob(cx + s * r * 0.02, cy + r * 0.12, r * 0.62, r * 0.6, { spikes: [{ a: 0, b: TAU, n: 8, amp: 0.2, even: 1, lean: 1 }] }), C.belly, { x: cx, y: cy, r }, { line: false }); H.glow(g, cx, cy + r * 0.2, r * 0.42, r * 0.4, C.pink.c, 0.75); }); break;
      case 'point': case 'huge': case 'bat': { const big = kind === 'huge' ? 1 : 0, bt = kind === 'bat' ? 1 : 0; each((s, t, x, k) => {
        const w = big ? 0.98 : bt ? 0.78 : 0.62, up = (big ? 1.32 : bt ? 1.02 : 0.82) * e, out = big ? 0.98 : bt ? 0.62 : 0.72, lean = bend * (s > 0 ? 0.5 : 0) + dr;
        const a = [x + s * rx * 0.1 * k, y - ry * 0.8], b = [x + s * rx * 0.99 * k, y - ry * (big ? 0.12 : 0.22)], T = [x + s * rx * (out + lean * 0.9 + (big ? 0.28 : 0)) * k, y - ry * (0.62 + up * (1 - lean * 0.7))];
        H.fill(g, ear(a, b, T, big ? 0.16 : 0.2), t, { x: (a[0] + b[0]) / 2, y: (a[1] + T[1]) / 2, r: rx * w });
        const m = (p, q, z) => [mix(p[0], q[0], z), mix(p[1], q[1], z)], c = m(a, b, 0.5); H.fill(g, ear(m(a, c, 0.36), m(b, c, 0.32), m(T, c, 0.2), 0.2), kind === 'point' ? C.belly.c[2] > 40 ? C.belly : C.pink : C.pink, { x: c[0], y: (c[1] + T[1]) / 2, r: rx * 0.8 }, { line: false });
        if (!bt) for (let i = 0; i < 3; i++){ const o = m(a, c, 0.1 + i * 0.22); line(g, t.lit, rx * 0.075, q => { q.moveTo(o[0], o[1] + ry * 0.1); q.quadraticCurveTo(o[0] + s * rx * 0.02, o[1] - ry * 0.16, o[0] + s * rx * (0.12 + i * 0.03), o[1] - ry * (0.34 - i * 0.04)); }); }
      }); break; }
      case 'long': case 'spear': { const lg = kind === 'long'; each((s, t, x, k) => {
        const L = ry * (lg ? 1.02 : 0.74) * e, w = rx * (lg ? 0.24 : 0.2) * (0.6 + e * 0.4), a0 = s * ((lg ? 0.16 : 0.3) + dr * 1.6) , flop = st === 1 && s > 0;
        g.save(); g.translate(x + s * rx * (lg ? 0.42 : 0.52) * k, y - ry * 0.72); g.rotate(a0);
        if (flop){ // the one that will not stand up
          const p = H.poly([[-w, L * 0.1], [-w * 1.02, -L * 0.9], [w * 0.1, -L * 1.5], [w * 2.4, -L * 1.2], [w * 3.1, -L * 0.3], [w * 1.9, -L * 0.12], [w * 1.0, -L * 0.55], [w, L * 0.1]], true); H.fill(g, p, t, { x: 0, y: -L * 0.6, r: L * 0.9 }); const q = H.poly([[-w * 0.4, 0], [-w * 0.45, -L * 0.75], [w * 0.2, -L * 1.02], [w * 0.55, -L * 0.6], [w * 0.4, 0]], true); H.fill(g, q, C.pink, { x: 0, y: -L * 0.5, r: L * 0.6 }, { line: false });
        } else { const p = H.poly([[-w * 0.85, L * 0.15], [-w * 1.35, -L * 0.7], [-w * 0.55, -L * 1.62], [w * 0.55, -L * 1.62], [w * 1.35, -L * 0.7], [w * 0.85, L * 0.15]], true); H.fill(g, p, t, { x: 0, y: -L * 0.7, r: L }); const q = H.poly([[-w * 0.4, 0], [-w * 0.76, -L * 0.7], [-w * 0.3, -L * 1.34], [w * 0.3, -L * 1.34], [w * 0.76, -L * 0.7], [w * 0.4, 0]], true); H.fill(g, q, C.pink, { x: 0, y: -L * 0.7, r: L * 0.8 }, { line: false }); }
        g.restore(); }); break; }
      case 'flop': each((s, t, x, k) => { const lamb = F.c[2] > 88, u = lamb ? C.belly : C.dark, w = rx * 0.27 * e, L = ry * 0.5 * e; g.save(); g.translate(x + s * rx * 0.86 * k, y - ry * (lamb ? 0.36 : 0.62)); g.rotate(-s * (lamb ? 0.95 - dr : 0.42 - dr)); const p = H.poly([[-w * 0.6, -L * 0.2], [-w * 1.15, L * 0.8], [0, L * 1.7], [w * 1.15, L * 0.8], [w * 0.6, -L * 0.2]], true); H.fill(g, p, lamb ? u : C.fur, { x: 0, y: L * 0.5, r: L }); H.inside(g, p, () => H.glow(g, 0, L * 0.85, w * 0.75, L * 0.6, C.pink.c, 0.9, 0.2)); g.restore(); }); break;
      case 'tiny': each((s, t, x, k) => disc(x + s * rx * 0.76 * k, y - ry * (0.62 - dr * 0.4), rx * 0.19 * e, t, C.pink)); break;
      case 'nub': each((s, t, x, k) => { const cx = x + s * rx * 0.7 * k, cy = y - ry * (0.78 - dr * 0.4); H.ball(g, cx, cy, rx * 0.17 * e, ry * 0.21 * e, t, { rot: s * 0.4 }); H.glow(g, cx, cy, rx * 0.1 * e, ry * 0.13 * e, C.pink.c, 0.95, 0.4); }); break;
      case 'button': each((s, t, x, k) => disc(x + s * rx * 0.68 * k, y - ry * (0.8 - dr * 0.5), rx * 0.25 * e, t, C.pink)); break;
      case 'tufts': each((s, t, x, k) => { const p = H.poly([[x + s * rx * 0.2 * k, y - ry * 0.8], [x + s * rx * 0.55 * k, y - ry * 1.02], [x + s * rx * (0.98 + dr) * k, y - ry * (0.98 + 0.26 * e - dr), 1], [x + s * rx * 0.97 * k, y - ry * 0.62], [x + s * rx * 0.86 * k, y - ry * 0.2]], true); H.fill(g, p, t, { x: x + s * rx * 0.6, y: y - ry * 0.8, r: rx * 0.6 }); }); break;
      case 'leaf': case 'perk': { const lf = kind === 'leaf'; each((s, t, x, k) => { g.save(); g.translate(x + s * rx * (lf ? 0.86 : 0.6) * k, y - ry * (lf ? 0.42 : 0.72)); g.rotate(s * ((lf ? 1.25 : 0.32) + dr + (bend && s > 0 ? 0.5 : 0))); const w = rx * 0.23 * e, L = rx * (lf ? 0.8 : 0.72) * e; const p = H.poly([[-w * 0.5, 0], [-w * 1.3, -L * 0.45], [0, -L * 1.25, lf ? 0 : 0], [w * 1.3, -L * 0.45], [w * 0.5, 0]], true); H.fill(g, p, t, { x: 0, y: -L * 0.5, r: L * 0.8 }); H.glow(g, 0, -L * 0.46, w * 0.55, L * 0.42, C.pink.c, 0.95, 0.4); g.restore(); }); break; }
      case 'big': each((s, t, x, k) => { const cx = x + s * rx * (1.12 + 0.12 * e) * k, cy = y + ry * (0.0 + dr * 0.5), w = rx * 0.66 * e, l = ry * 0.86 * e; const p = H.poly([[cx - s * w * 0.95, cy - l * 0.85], [cx + s * w * 0.55, cy - l * 1.12], [cx + s * w * 1.2, cy - l * 0.1], [cx + s * w * 0.55, cy + l * 1.05], [cx - s * w * 0.5, cy + l * 0.8], [cx - s * w * 1.1, cy]], true); H.fill(g, p, t, { x: cx, y: cy, r: w * 1.2 }); H.inside(g, p, () => H.glow(g, cx + s * w * 0.05, cy, w * 0.78, l * 0.8, C.pink.c, 0.75, 0.35)); }); break;
      case 'gills': each((s, t, x, k) => { for (let i = 2; i >= 0; i--){ const a = (-0.62 + i * 0.52) + dr * 0.8, L = rx * (0.62 - Math.abs(i - 1) * 0.08) * e, x0 = x + s * rx * 0.86 * k, y0 = y + ry * (-0.32 + i * 0.3), x1 = x0 + s * Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; for (let j = 1; j <= 4; j++) for (const q of [-1, 1]){ const u = j / 4.4, px = mix(x0, x1, u), py = mix(y0, y1, u), b = a + q * 1.0, l = rx * 0.15 * (1.15 - u * 0.4); line(g, C.gill.base, rx * 0.062, z => { z.moveTo(px, py); z.lineTo(px + s * Math.cos(b) * l, py + Math.sin(b) * l); }); } H.tube(g, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - ry * 0.05], [x1, y1]], rx * 0.13, C.gill); } }); break;
      case 'casque': { const p = H.poly([[x - rx * 0.86, y - ry * 0.4], [x - rx * 0.62, y - ry * (0.95 + 0.3 * e)], [x - rx * 0.42, y - ry * (0.95 + 0.62 * e)], [x + rx * 0.5, y - ry * 1.05], [x + rx * 0.7, y - ry * 0.5]], true); H.fill(g, p, F, { x: x - rx * 0.2, y: y - ry * 0.9, r: rx * 0.8 }); H.inside(g, p, () => { for (let i = 0; i < 3; i++) line(g, C.belly.base, rx * 0.07, z => { z.moveTo(x - rx * (0.5 - i * 0.34), y - ry * 1.6); z.quadraticCurveTo(x - rx * (0.4 - i * 0.32), y - ry * 1, x - rx * (0.3 - i * 0.26), y - ry * 0.4); }); }); break; }
    }
  };

  // ---------- noses and muzzles. Each says where the mouth goes: {x, y, w} ----------
  H.snout = function (g, kind, h, C, st, genes, m = {}){
    const { x, y, rx, ry, turn } = h, X = u => x + (u + turn * 0.3) * rx, Y = v => y + v * ry, bb = st === 0 ? 0.88 : 1; // turn: the nose goes ahead of the face
    const nose = (cx, cy, w, l, t = C.nose) => H.nose(g, cx, cy, w, l, t);
    const pad = (cx, cy, w, l, t = genes.mark === 'mask' && C.belly.c[2] < 45 ? C.white : C.belly, o) => { const p = H.blob(cx, cy, w, l, { cheek: 0.12 }); H.fill(g, p, t, { x: cx, y: cy, r: w * 1.05 }, Object.assign({ line: false, flat: 1 }, o)); };
    const gape = H.gape && H.gape(m), jaw = (cx, y0, w, l, t) => { if (gape) H.jaw(g, cx, y0, w, l * gape, t); }; // an open beak: the lower half first
    switch (kind){
      case 'muzzle': pad(X(0), Y(0.4), rx * 0.4 * bb, ry * 0.32 * bb); nose(X(0), Y(0.23), rx * 0.125, ry * 0.095); return { x: X(0), y: Y(0.4), w: rx * 0.13 };
      case 'soft': pad(X(-0.15), Y(0.42), rx * 0.27 * bb, ry * 0.25 * bb); pad(X(0.15), Y(0.42), rx * 0.27 * bb, ry * 0.25 * bb); pad(X(0), Y(0.56), rx * 0.2, ry * 0.16); nose(X(0), Y(0.26), rx * 0.12, ry * 0.09, genes.mark === 'tiger' || genes.extra === 'mane' ? C.rose : C.nose); return { x: X(0), y: Y(0.4), w: rx * 0.14 };
      case 'point': pad(X(0), Y(0.42), rx * 0.31 * bb, ry * 0.28 * bb); nose(X(0), Y(0.27), rx * 0.105, ry * 0.095); return { x: X(0), y: Y(0.42), w: rx * 0.11 };
      case 'tiny': nose(X(0), Y(0.3), rx * 0.085, ry * 0.065, genes.ears === 'gills' ? C.gill : C.rose); return { x: X(0), y: Y(0.38), w: rx * 0.13 };
      case 'big': {
        if (genes.ears === 'fluffy'){ const w = rx * 0.2, l = ry * 0.32 * bb, p = H.poly([[X(0) - w * 0.9, Y(0.2) - l * 0.7], [X(0), Y(0.2) - l * 1.35], [X(0) + w * 0.9, Y(0.2) - l * 0.7], [X(0) + w * 1.15, Y(0.2) + l * 0.7], [X(0), Y(0.2) + l * 1.35], [X(0) - w * 1.15, Y(0.2) + l * 0.7]], true); H.fill(g, p, C.nose, { x: X(0), y: Y(0.2), r: l * 1.1 }, { line: false }); H.glow(g, X(-0.06), Y(0.06), w * 0.4, l * 0.42, [0, 0, 100], 0.6); return { x: X(0), y: Y(0.55), w: rx * 0.12 }; }
        if (genes.extra === 'nostrils'){ const w = rx * 0.78, l = ry * 0.46, m = H.blob(X(-0.04), Y(0.62), w, l, { sq: 0.06, cheek: 0.1 }); H.fill(g, m, C.fur, { x: X(0), y: Y(0.5), r: w * 1.1 }, { lw: 1.1 }); H.glow(g, X(0), Y(0.42), w * 0.7, l * 0.5, C.pink.c, 0.35); for (const s of [-1, 1]){ H.ball(g, X(0) + s * w * 0.34, Y(0.4), w * 0.15, l * 0.19, C.fur, { line: C.fur.dim, lw: 0.7 }); H.spot(g, X(0) + s * w * 0.34, Y(0.41), w * 0.08, l * 0.1, C.fur.line); } if (st) for (const s of [-1, 1]){ g.fillStyle = '#fffdf6'; const q = new Path2D(); q.roundRect(X(0) + s * w * 0.4 - 1.1, Y(0.82), 2.2, l * 0.26, 0.9); g.fill(q); line(g, C.fur.shade, 0.5, z => z.roundRect(X(0) + s * w * 0.4 - 1.1, Y(0.82), 2.2, l * 0.26, 0.9)); } return { x: X(0), y: Y(0.72), w: rx * 0.24 }; }
        const w = rx * 0.56, l = ry * 0.52; pad(X(0), Y(0.46), w, l, { ...C.belly, hi: C.belly.lit }); H.ball(g, X(0), Y(0.14), rx * 0.27, ry * 0.15, C.nose, { line: false }); for (const s of [-1, 1]){ H.spot(g, X(0) + s * rx * 0.12, Y(0.15), rx * 0.045, ry * 0.05, C.fur.line); } H.glow(g, X(-0.08), Y(0.07), rx * 0.12, ry * 0.05, [0, 0, 100], 0.5); return { x: X(0), y: Y(0.5), w: rx * 0.17 }; }
      case 'pig': { const w = rx * 0.29, l = ry * 0.22; H.ball(g, X(0), Y(0.34), w, l, C.rose, { line: C.rose.line, lw: 1 }); for (const s of [-1, 1]){ H.spot(g, X(0) + s * w * 0.36, Y(0.34), w * 0.15, l * 0.34, C.rose.line); } return { x: X(0), y: Y(0.6), w: rx * 0.13 }; }
      case 'beak': { const w = rx * 0.17 * (st === 1 ? 1.2 : 1), l = ry * 0.24 * (st === 1 ? 1.2 : 1), p = H.poly([[X(0) - w, Y(0.24)], [X(0) - w * 0.5, Y(0.24) - l * 0.55], [X(0) + w * 0.5, Y(0.24) - l * 0.55], [X(0) + w, Y(0.24)], [X(0), Y(0.24) + l * 1.35]], true); jaw(X(0), Y(0.3), w * 1.15, l * 2.6, C.beak); H.fill(g, p, C.beak, { x: X(0), y: Y(0.24), r: w * 1.5 }, { lw: 1 }); return { beak: 1, x: X(0), y: Y(0.27), w }; }
      case 'bill': { const w = rx * 0.42 * (st === 1 ? 1.15 : 1), l = ry * 0.17; const lower = H.poly([[X(0) - w * 0.6, Y(0.42)], [X(0), Y(0.42) + l * 2.1], [X(0) + w * 0.6, Y(0.42)]], true); if (gape) jaw(X(0), Y(0.46), w * 0.8, l * 3.6, C.beak); else H.fill(g, lower, C.beak, { x: X(0), y: Y(0.5), r: w }, { lw: 1 }); const p = H.poly([[X(0) - w * 1.12, Y(0.42) + l * 0.35], [X(0) - w * 0.6, Y(0.42) - l * 0.7], [X(0), Y(0.42) - l * 1.5], [X(0) + w * 0.6, Y(0.42) - l * 0.7], [X(0) + w * 1.12, Y(0.42) + l * 0.35], [X(0), Y(0.42) + l * 1.0]], true); H.fill(g, p, C.beak, { x: X(0), y: Y(0.38), r: w * 1.05 }, { lw: 1 }); for (const s of [-1, 1]){ H.spot(g, X(0) + s * w * 0.17, Y(0.42) - l * 0.42, 0.55, 0.42, C.beak.line); } return { beak: 1, x: X(0), y: Y(0.44), w: w * 1.02 }; }
      case 'flatbill': { const w = rx * 0.62, l = ry * 0.28, p = H.poly([[X(0) - w * 1.05, Y(0.5)], [X(0) - w * 0.62, Y(0.5) - l * 0.95], [X(0), Y(0.5) - l * 1.3], [X(0) + w * 0.62, Y(0.5) - l * 0.95], [X(0) + w * 1.05, Y(0.5)], [X(0) + w * 0.6, Y(0.5) + l * 0.9], [X(0) - w * 0.6, Y(0.5) + l * 0.9]], true); H.fill(g, p, C.bill, { x: X(0), y: Y(0.46), r: w }, { lw: 1 }); for (const s of [-1, 1]){ H.spot(g, X(0) + s * w * 0.2, Y(0.5) - l * 0.5, 0.8, 0.6, C.bill.line); } return { x: X(0), y: Y(0.54), w: w * 0.55, c: C.bill.line, wide: 1 }; }
      case 'hook': { const w = rx * 0.3, tp = gape ? 0.66 : 1, p = H.poly([[X(0) - w, Y(0.2)], [X(0) - w * 0.5, Y(-0.08)], [X(0) + w * 0.5, Y(-0.08)], [X(0) + w, Y(0.2)], [X(0) + w * 0.6, Y(0.62 * tp)], [X(0) + w * 0.05, Y(tp)], [X(0) - w * 0.6, Y(0.6 * tp)]], true); jaw(X(0), Y(0.4), w * 1.15, ry * 0.95, C.ivory); H.fill(g, p, C.ivory, { x: X(0), y: Y(0.3), r: w * 1.5 }, { lw: 1 }); H.inside(g, p, () => { H.spot(g, X(0), Y(1.02 * tp), w * 1.2, ry * 0.42 * tp, C.nose.base); if (!gape) H.glow(g, X(-0.08), Y(0.74), w * 0.3, ry * 0.08, [0, 0, 100], 0.5); }); return { beak: 1, x: X(0), y: Y(0.3), w }; }
      case 'clownbill': { const w = rx * 0.4 * (st === 0 ? 0.82 : 1), l = ry * 0.42 * (st === 0 ? 0.85 : 1), q = k => H.poly([[X(0) - w * k, Y(0.24) - l * 0.1 * k], [X(0) - w * 0.6 * k, Y(0.24) - l * 0.85 * k], [X(0) + w * 0.6 * k, Y(0.24) - l * 0.85 * k], [X(0) + w * k, Y(0.24) - l * 0.1 * k], [X(0) + w * 0.3 * k, Y(0.24) + l * 1.1], [X(0) - w * 0.3 * k, Y(0.24) + l * 1.1]], true); jaw(X(0), Y(0.36), w * 0.84, l * 1.55, C.beak); H.fill(g, q(1), C.slate, { x: X(0), y: Y(0.2), r: w * 1.2 }, { lw: 1 }); H.inside(g, q(1), () => { H.spot(g, X(0), Y(0.24) + l * 0.62, w * 1.15, l * 0.98, '#ffe08a'); H.spot(g, X(0), Y(0.24) + l * 0.86, w * 1.1, l * 0.98, C.beak.base); H.spot(g, X(0), Y(0.24) + l * 1.15, w * 0.95, l * 0.86, 'hsla(12,85%,56%,1)'); H.glow(g, X(-0.12), Y(0.06), w * 0.34, l * 0.3, [0, 0, 100], 0.5); }); return { beak: 1, x: X(0), y: Y(0.24), w }; }
      case 'lobes': { for (const s of [-1, 1]) H.ball(g, X(0) + s * rx * 0.23, Y(0.48), rx * 0.31, ry * 0.3, C.belly, { line: C.belly.dim, lw: 0.8 }); for (const s of [-1, 1]){ H.spot(g, X(0) + s * rx * 0.13, Y(0.3), 0.95, 0.75, C.nose.base); for (let i = 0; i < 3; i++){ H.spot(g, X(0) + s * rx * (0.26 + (i % 2) * 0.12), Y(0.44 + i * 0.09), 0.5, 0.5, C.belly.shade); } } return { x: X(0), y: Y(0.66), w: rx * 0.13 }; }
      case 'star': { pad(X(0), Y(0.36), rx * 0.36, ry * 0.3, C.fur, { flat: 1 }); const r = rx * 0.2; for (let i = 0; i < 9; i++){ const a = i / 9 * TAU - PI / 2; H.ball(g, X(0) + Math.cos(a) * r * 0.86, Y(0.3) + Math.sin(a) * r * 0.8, r * 0.36, r * 0.33, C.gill, { line: false }); } H.ball(g, X(0), Y(0.3), r * 0.72, r * 0.66, C.rose, { line: false }); H.glow(g, X(-0.05), Y(0.24), r * 0.3, r * 0.22, [0, 0, 100], 0.8); return { x: X(0), y: Y(0.6), w: rx * 0.12 }; }
      case 'grin': pad(X(0), Y(0.42), rx * 0.48, ry * 0.36); nose(X(0), Y(0.2), rx * 0.14, ry * 0.1); return { x: X(0), y: Y(0.4), w: rx * 0.24, grin: 1 };
      case 'wide': for (const s of [-1, 1]){ H.spot(g, X(0) + s * rx * 0.07, Y(0.2), 0.62, 0.5, C.fur.shade); } return { x: X(0), y: Y(0.4), w: rx * 0.36, wide: 1 };
      case 'none': return { x: X(0), y: Y(0.42), w: rx * 0.2, wide: 1 };
      case 'trunk': { const L = ry * [0.62, 1.15, 0.98][st], w = rx * [0.3, 0.27, 0.32][st], sw = turn ? 1 : -1, up = m.trunk > 0, p = up ? [[X(0), Y(0.2)], [X(0) + sw * w * 0.2, Y(0.2) + L * 0.62], [X(0) + sw * w * 1.9, Y(0.2) + L * 0.5], [X(0) + sw * w * 1.9, Y(0.2) - L * 0.12]] : m.trunk < 0 ? [[X(0), Y(0.2)], [X(0), Y(0.2) + L * 0.6], [X(0), Y(0.2) + L * 0.9], [X(0) - sw * w * 0.1, Y(0.2) + L * 1.12]] : [[X(0), Y(0.2)], [X(0), Y(0.2) + L * 0.8], [X(0) + sw * w * 0.3, Y(0.2) + L * 1.25], [X(0) + sw * w * 1.45, Y(0.2) + L * 1.02]]; H.tube(g, p, w, C.fur, { fade: 0.35 }); for (let i = 1; i < (up ? 3 : 4); i++) line(g, C.fur.shade, 0.7, q => { const yy = Y(0.24) + L * 0.2 * i; q.moveTo(X(0) - w * 0.32, yy); q.quadraticCurveTo(X(0), yy + 1.2, X(0) + w * 0.32, yy); }); H.ball(g, p[3][0], p[3][1], w * 0.36, w * 0.3, C.pink, { line: false }); return { x: X(-0.36 * sw), y: Y(0.52), w: rx * 0.1, side: 1 }; }
    }
    return { x: X(0), y: Y(0.42), w: rx * 0.14 };
  };

  // ---------- the face ----------
  const IRIS = H.IRIS = { owl: [38, 95, 52], puffin: [30, 40, 40], tiger: [70, 60, 45], lion: [36, 80, 45], frog: [46, 90, 52], chameleon: [30, 90, 52], narwhal: [210, 70, 58], bat: [290, 45, 52], redpanda: [22, 60, 38], fennec: [28, 70, 38], koala: [30, 55, 38], turtle: [95, 45, 42], penguin: [205, 60, 50], duck: [205, 55, 45], axolotl: [330, 55, 45], raccoon: [32, 70, 40], bunny: [345, 45, 48], zebra: [265, 35, 45], flamingo: [48, 85, 55], alpaca: [215, 60, 52], seal: [220, 35, 40] };
  // where the eyes are: {l, r: [x, y], er}
  H.eyeSpots = function (h, st, genes, C){
    const { x, y, rx, ry, turn } = h, b = genes.eyes === 'bulge', t = genes.eyes === 'turret', gap = b ? 0.56 : t ? 0.56 : [0.45, 0.42, 0.42][st], v = b ? -0.62 : t ? -0.12 : [0.1, -0.04, -0.02][st] - (genes.snout === 'big' && genes.ears !== 'fluffy' ? 0.16 : 0);
    let er = rx * [0.215, 0.19, 0.185][st]; if (genes.eyes === 'tiny') er *= 0.64; if (t) er *= 0.86; if (genes.snout === 'hook') er *= 0.9; if (genes.mark === 'tux' || genes.snout === 'beak') er *= 0.95;
    const off = turn * 0.2; return { l: [x + (-gap + off) * rx, y + v * ry], r: [x + (gap + off * (turn > 0 ? 0.6 : 1)) * rx, y + v * ry], er };
  };
  // what each mood does. eyes: open, shut, arc, half, low, star, wet; brow: tilt; ear: -1 up to 1 down. The faces themselves, the
  // moods added later and the marks round the head are in hd-face.js
  const M = H.MOODS = { happy: { eyes: 'open', mouth: 'smile', ear: 0 }, love: { eyes: 'arc', mouth: 'open', ear: -0.15, blush: 1.5, hearts: 1 }, excited: { eyes: 'star', mouth: 'open', ear: -0.35, blush: 1.15 }, sleepy: { eyes: 'half', mouth: 'o', ear: 0.35, brow: 0.12 },
    sad: { eyes: 'wet', mouth: 'frown', ear: 0.8, brow: 0.5, tear: 1, blush: 0.8 }, hungry: { eyes: 'wet', mouth: 'lick', ear: 0.25, brow: 0.32 }, sick: { eyes: 'half', mouth: 'wavy', ear: 0.8, brow: 0.42, blush: 1.7 }, shy: { eyes: 'low', mouth: 'tiny', ear: 0.35, brow: 0.22, blush: 1.9 }, asleep: { eyes: 'shut', mouth: 'tiny', ear: 0.25 }, sulky: { eyes: 'low', mouth: 'frown', ear: 0.3, brow: -0.3 }, giggle: { eyes: 'arc', mouth: 'open', ear: -0.2, blush: 1.3 },
    scared: { eyes: 'open', mouth: 'o', ear: 0.7, brow: 0.85, blush: 0.4 }, mean: { eyes: 'half', mouth: 'frown', ear: 0.15, brow: -0.75, blush: 0.1 }, smug: { eyes: 'half', mouth: 'smile', ear: 0, brow: -0.4, blush: 0.1 }, worried: { eyes: 'open', mouth: 'wavy', ear: 0.6, brow: 0.6, blush: 0.7 }, calm: { eyes: 'shut', mouth: 'smile', ear: 0.1, blush: 1.2 } }; // monkey: the back room, and what comes after
  // a nose, dot by dot: a soft triangle with a light on it. n: half its width
  H.nose = function (g, x, y, w, l, t){ const z = g.zoom(), [X, Y] = g.at(x, y), n = Math.max(1, Math.round(w * z)), d = Math.max(n > 1 ? 2 : 1, Math.round(l * 2 * z)), cx = Math.round(X), y0 = Math.round(Y - d / 2); for (let j = 0; j < d; j++){ const q = Math.max(1, n - Math.max(0, Math.round((j - d * 0.3) / (d * 0.7) * n * 0.8)) - (j === 0 && n > 2 ? 1 : 0)); g.box(cx - q, y0 + j, q * 2, 1, t.base); } g.box(cx - n + (n > 2 ? 2 : n > 1 ? 1 : 0), y0 + (d > 3 ? 1 : 0), n > 4 ? 2 : 1, 1, t.hi); };
  // a small round dark thing (a nostril, a button): at least one dot
  H.spot = function (g, x, y, rx, ry, c){ const z = g.zoom(), [X, Y] = g.at(x, y), w = Math.max(1, Math.round(rx * 2 * z)), l = Math.max(1, Math.round(ry * 2 * z)); g.round(Math.round(X - w / 2), Math.round(Y - l / 2), w, l, (yy, a, b) => g.box(a, yy, b - a + 1, 1, c)); };
  root.ZooHDParts = H;
})(typeof self !== 'undefined' ? self : this);
