// Pictures for the monkey's side story: a small stage of whole dots (480 x 270, laid down at twice the size under the films in scenes.js),
// brushes that never blur, the back room's regulars, Dr. Slowe, and the places. Animals are the zoo's own (zoo/hd.js), dressed for the part.
//   ZooMonkArt.stage(g, key, t, f)   f(q, t) paints the small stage; g is a film's 960 x 540
//   ZooMonkArt.actor(q, who, x, y, {n, mood, flip, up, lean, t, gun})   feet at x, y; n: its grid; up: upside down (then x, y is where the feet hang)
//   ZooMonkArt.cast(monkey)   says whose looks the hero has
(function (root){
  'use strict';
  const Z = root.ZooSim, W = 480, H = 270, R = Math.round, F = Math.floor, TAU = Math.PI * 2, X = { W, H };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sc = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - F(v); }; X.sc = sc; // scattered, the same each time
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm());

  // ---------- brushes: whole dots only ----------
  const B = X.B = {
    box(g, c, x, y, w = 1, h = 1){ g.fillStyle = c; g.fillRect(R(x), R(y), R(w), R(h)); },
    disc(g, c, x, y, rx, ry = rx){ g.fillStyle = c; x = R(x); y = R(y); for (let j = -F(ry); j <= ry; j++){ const w = R(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.4)) ** 2))); if (w > 0) g.fillRect(x - w, y + j, w * 2 + 1, 1); } },
    ring(g, c, x, y, rx, ry, th = 1){ const n = Math.ceil(TAU * Math.max(rx, ry)); g.fillStyle = c; for (let i = 0; i < n; i++){ const a = i / n * TAU; g.fillRect(R(x + Math.cos(a) * rx), R(y + Math.sin(a) * ry), th, th); } },
    line(g, c, x0, y0, x1, y1, th = 1){ const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(R(x0 + (x1 - x0) * i / n - (th - 1) / 2), R(y0 + (y1 - y0) * i / n - (th - 1) / 2), th, th); },
    // through the points, th thick (or th(u))
    curve(g, c, pts, th = 1, steps = 40){ const at = B.along(pts); for (let i = 0; i <= steps; i++){ const u = i / steps, [x, y] = at(u), q = typeof th === 'function' ? th(u) : th; if (q < 3) B.box(g, c, x - q / 2, y - q / 2, q, q); else B.disc(g, c, x, y, q / 2); } },
    along(p){ return u => { const n = p.length - 1, i = Math.min(n - 1, F(u * n)), t = u * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); return [f(0), f(1)]; }; },
    poly(g, c, pts){ g.fillStyle = c; let y0 = 1e9, y1 = -1e9; for (const p of pts){ y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = F(y0); y <= y1; y++){ const xs = []; for (let i = 0; i < pts.length; i++){ const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], m = y + 0.5; if (ay <= m !== by <= m) xs.push(ax + (m - ay) / (by - ay) * (bx - ax)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2){ const a = R(xs[i]), b = R(xs[i + 1]); if (b > a) g.fillRect(a, y, b - a, 1); } } },
    // soft light in steps: a few flat rings, each a little stronger
    glow(g, c, x, y, r, a = 0.1, n = 4, sq = 1){ g.save(); for (let i = 0; i < n; i++){ g.globalAlpha = a; B.disc(g, c, x, y, r * (1 - i / n), r * sq * (1 - i / n)); } g.restore(); },
    bands(g, cols, y0, y1, x0 = 0, x1 = W){ const h = (y1 - y0) / cols.length; cols.forEach((c, i) => { B.box(g, c, x0, y0 + i * h, x1 - x0, h + 1); if (i){ g.fillStyle = c; for (let x = x0 + (i % 2) * 2; x < x1; x += 4) g.fillRect(x, R(y0 + i * h) - 1, 2, 1); } }); },
  };
  // small letters, five dots high
  const FONT = {}; ('A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 ' +
    '025552 126227 261247 361216 455711 574616 634652 771222 825252 925316 !22202 ?61202 .00002 ,00024 \'22000 -00700 :02020 /11244 $36763 +02720 %51245').split(' ').forEach(s => { FONT[s[0]] = [...s.slice(1)].map(Number); });
  X.text = function (g, c, str, x, y, k = 1, mid = true){ str = String(str).toUpperCase(); const w = str.length * 4 * k - k; let px = R(mid ? x - w / 2 : x); g.fillStyle = c; for (const ch of str){ const f = FONT[ch]; if (f) f.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row & (4 >> i)) g.fillRect(px + i * k, R(y) + j * k, k, k); }); px += 4 * k; } return w; };

  // ---------- kept pictures ----------
  const kept = new Map(); X.keep = (key, w, h, f) => { let c = kept.get(key); if (!c){ c = canvas(w, h); f(c.getContext('2d')); kept.set(key, c); if (kept.size > 160) kept.delete(kept.keys().next().value); } return c; };
  const low = canvas(W, H), lg = low.getContext('2d'); let was = '';
  // frames that keep coming late: X.lite leaves the costly parts out
  let late = 16, seenAt = 0; const pace = X.pace = () => { const n = root.performance ? root.performance.now() : 0, d = n - seenAt; seenAt = n; if (d > 0 && d < 400) late = late * 0.95 + d * 0.05; if (late > 36) X.lite = true; else if (late < 20) X.lite = false; };
  X.stage = function (g, key, t, f){ const k = key + '|' + t; if (k !== was){ was = k; lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; lg.imageSmoothingEnabled = false; lg.clearRect(0, 0, W, H); f(lg, t); pace(); } const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, W * 2, H * 2); g.imageSmoothingEnabled = s; };

  // ---------- who is who ----------
  // The hero looks as she knows it. The others are nobody from the zoo.
  const G = (sp, o) => Object.assign(Z.speciesGenes(sp, 'backroom:' + sp), o);
  const LOOKS = { hero: G('monkey'), gus: G('narwhal'), duchess: G('tiger'), fingers: G('raccoon', { wear: { face: 'shades' } }), nana: G('hedgehog'), tiny: G('elephant'), tinyup: G('elephant', { snout: 'none' }), slowe: G('turtle', { wear: { face: 'specs' } }), doc: G('penguin', { wear: { face: 'specs' } }) };
  // the same monkey when it was very small, with nothing on yet, and somebody big that it looks like
  const family = () => { for (const k of ['kid', 'mum']) LOOKS[k] = Object.assign({}, LOOKS.hero, { wear: null }); }; family();
  X.LOOKS = LOOKS;
  X.cast = a => { if (a && a.genes) LOOKS.hero = a.genes; family(); };
  X.NAMES = { gus: 'Gus', duchess: 'The Duchess', fingers: 'Fingers', nana: 'Nana Spikes', tiny: 'Tiny', slowe: 'Dr. Slowe' };
  // a point on somebody's head: u, v from the middle of the face, 1 is its edge
  const spot = (c, u, v) => { const { h, k, dx } = c.rig, n = c.grid / 100; return [(50 + dx + (h.x + u * h.rx - 50) * k) * n, (93 + (h.y + v * h.ry - 93) * k) * n, h.rx * k * n]; };
  X.spot = spot;
  const DRESS = {
    gus(g, c){ const [x, y, r] = spot(c, 0.44, -0.06); B.line(g, '#1b1424', ...spot(c, -0.75, -0.72).slice(0, 2), x, y, 2); B.disc(g, '#1b1424', x, y, r * 0.25, r * 0.22); const [tx, ty] = spot(c, 0.3, 0.72); B.box(g, '#ffd35a', tx, ty, 3, 3); const [nx, ny, q] = spot(c, -0.2, 1.05); for (let i = -4; i <= 4; i++) B.box(g, i % 2 ? '#ffd35a' : '#d99a2b', nx + i * q * 0.13, ny + 4 - i * i * 0.35, 3, 3); },
    duchess(g, c){
      const [x, y, r] = spot(c, 0, -0.82); B.disc(g, '#1d1828', x, y + 1, r * 1.18, r * 0.2); B.poly(g, '#2c2540', [[x - r * 0.74, y], [x - r * 0.66, y - r * 0.62], [x - r * 0.1, y - r * 0.5], [x + r * 0.6, y - r * 0.66], [x + r * 0.76, y]]); B.box(g, '#b23a5e', x - r * 0.75, y - r * 0.16, r * 1.5, r * 0.14); B.box(g, '#3d3458', x - r * 0.6, y - r * 0.5, r * 0.3, 1);
      const [sx, sy] = spot(c, 0.42, -0.42); B.line(g, '#8d3a30', sx, sy, sx + r * 0.1, sy + r * 0.72, 1); for (const k of [0.15, 0.4, 0.6]) B.line(g, '#8d3a30', sx - 2, sy + r * k, sx + 3, sy + r * k, 1);
      cigar(g, c, 0.24, 0.6, 1);
    },
    fingers(g, c){ const [x, y, r] = spot(c, 0, -0.52); B.disc(g, '#2f8f5b', x, y, r * 1.02, r * 0.2); B.disc(g, '#56c987', x, y - 1, r * 0.9, r * 0.1); B.box(g, '#1d5f3d', x - r * 0.95, y - r * 0.2, r * 1.9, 2); },
    nana(g, c){ const n = c.grid / 100; for (const s of [-1, 1]){ const [x, y, r] = spot(c, s * 0.4, 0.14); B.ring(g, '#e8c15a', x, y, r * 0.27, r * 0.22); } const [ax, ay] = spot(c, -0.14, 0.12), [bx] = spot(c, 0.14, 0.12); B.line(g, '#e8c15a', ax, ay, bx, ay, 1);
      const x = 50 * n, y = 74 * n; B.poly(g, '#8c5fb0', [[x - 21 * n, y - 13 * n], [x, y - 6 * n], [x + 21 * n, y - 13 * n], [x + 17 * n, y + 3 * n], [x, y + 9 * n], [x - 17 * n, y + 3 * n]]); for (let i = -3; i <= 3; i++) B.box(g, '#b98bd6', x + i * 5 * n, y - 2 * n + (i % 2) * 2, 2, 2); },
    // her leaf, behind one ear
    mum(g, c){ const [x, y, r] = spot(c, 0.72, -0.6); for (let i = 0; i < 9; i++) B.disc(g, i % 4 === 2 ? '#8fd07a' : '#5fb35a', x - r * 0.2 + i * r * 0.07, y + r * 0.18 - i * r * 0.07, r * 0.13 * Math.sin((i + 1) / 10 * Math.PI) + 1); B.line(g, '#3f8a4a', x - r * 0.24, y + r * 0.22, x + r * 0.34, y - r * 0.36, 1); B.disc(g, '#ff9fc0', x - r * 0.18, y + r * 0.16, r * 0.1); },
    // a tag with a number on
    kid(g, c, o){ if (!o.tag) return; const n = c.grid / 100, k = Math.max(1, R(n * 1.9)), w = 3 * k + 4, x = R(50 * n), y = R(64 * n); B.box(g, '#5a6a80', x - 9 * n, y - 2, 18 * n, 2); B.box(g, '#2a3450', x - w / 2 - 1, y - 1, w + 2, 5 * k + 6); B.box(g, '#fff8ea', x - w / 2, y, w, 5 * k + 4); X.text(g, '#c0304a', '9', x, y + 2, k); },
    doc(g, c){ const n = c.grid / 100, [, cy] = spot(c, 0, 0.98); for (const s of [-1, 1]) B.poly(g, '#8fa0b4', [[(50 + s * 3) * n, cy], [(50 + s * 22) * n, cy + 5 * n], [(50 + s * 25) * n, 90 * n], [(50 + s * 5) * n, 90 * n]]), B.poly(g, '#ffffff', [[(50 + s * 4) * n, cy + n], [(50 + s * 21) * n, cy + 6 * n], [(50 + s * 23.5) * n, 89 * n], [(50 + s * 6.5) * n, 89 * n]]), B.line(g, '#c8d4e0', (50 + s * 5) * n, cy + 2 * n, (50 + s * 10) * n, cy + 12 * n, 1); },
    tiny(g, c){ bowler(g, c); }, tinyup(g, c){ bowler(g, c); },
    slowe(g, c){ const n = c.grid / 100, x = 34 * n, y = 53 * n; B.box(g, '#f4efe4', x - 5 * n, y, 10 * n, 6 * n); B.box(g, '#d8cdb8', x - 5 * n, y + 5 * n, 10 * n, n); B.ring(g, '#f4efe4', x + 6 * n, y + 3 * n, 2 * n, 2 * n); B.box(g, '#d9ccb4', x - 8 * n, y + 6 * n, 16 * n, Math.max(1, n)); B.box(g, '#8a5a34', x - 4 * n, y, 8 * n, Math.max(1, n)); },
    hero(g, c, o){
      if (o.tie){ const n = c.grid / 100, x = 50 * n, y = 58 * n; B.poly(g, '#c9405a', [[x - 3 * n, y], [x + 3 * n, y], [x + 1 * n, y + 4 * n], [x + 5 * n, y + 17 * n], [x + 1 * n, y + 21 * n], [x - 3 * n, y + 16 * n], [x - 1 * n, y + 4 * n]]); B.box(g, '#f08a9c', x, y + 9 * n, 2 * n, n); B.box(g, '#f08a9c', x, y + 14 * n, 2 * n, n); }
      if (o.smoke) cigar(g, c, 0.2, 0.62, 0);
      if (o.shades) for (const s of [-1, 1]){ const [x, y, r] = spot(c, s * 0.37, 0.02); B.disc(g, '#221b33', x, y, r * 0.32, r * 0.24); B.box(g, '#7d6fb0', x - r * 0.14, y - r * 0.12, r * 0.14, 1); B.line(g, '#221b33', x, y - 1, x - s * r * 0.4, y - 1, 1); }
      if (o.helmet){ const [x, y, r] = spot(c, 0, -0.42); for (let j = 0; j < r * 0.8; j++){ const w = r * 1.02 * Math.sqrt(1 - (j / (r * 0.85)) ** 2); B.box(g, j < 2 ? '#a83a4e' : j % 7 === 3 ? '#ffd35a' : '#e8566f', x - w, y - j, w * 2, 1); } B.box(g, '#ff9fb0', x - r * 0.5, y - r * 0.6, r * 0.24, 2); }
    },
  };
  function bowler(g, c){ const [x, y, r] = spot(c, 0, -0.84); B.disc(g, '#1b1826', x, y, r * 0.72, r * 0.12); B.disc(g, '#2b2638', x, y - r * 0.24, r * 0.46, r * 0.34); B.box(g, '#6d3550', x - r * 0.46, y - r * 0.14, r * 0.92, 2); const [bx, by] = spot(c, -0.3, 1.12); B.poly(g, '#d13b52', [[bx - 8, by - 4], [bx, by], [bx + 8, by - 4], [bx + 8, by + 5], [bx, by + 1], [bx - 8, by + 5]]); }
  function cigar(g, c, u, v, big){ const [x, y, r] = spot(c, u, v), l = r * (big ? 0.62 : 0.5); B.line(g, big ? '#7a4a2a' : '#f4efe4', x, y, x + l, y + l * 0.12, big ? 3 : 2); if (!big) B.line(g, '#e0a35a', x, y, x + l * 0.3, y + l * 0.04, 2); B.box(g, '#ff8a3c', x + l, y + l * 0.12 - 1, 2, big ? 3 : 2); }
  // where the smoke comes from, for the live puffs. The same sums as cigar()
  const ember = (c, who) => { const big = who === 'duchess', [x, y, r] = spot(c, big ? 0.24 : 0.2, big ? 0.6 : 0.62), l = r * (big ? 0.62 : 0.5); return [x + l + 1, y - 1]; };

  function picture(who, o){
    const genes = LOOKS[who] || LOOKS.hero, base = root.ZooHD.canvas(genes, o.stage == null ? 2 : o.stage, 0, { grid: o.n || 112, mood: o.mood || 'happy', blink: !!o.blink, breath: !!o.breath, plain: !!o.plain, pose: o.pose || 'front', frame: o.frame || 0 });
    if (o.pose === 'side' || o.bare || !DRESS[who] || who === 'hero' && !(o.tie || o.smoke || o.shades || o.helmet)) return base;
    const key = ['actor', who, genes.fur, genes.morph, genes.wear ? JSON.stringify(genes.wear) : '', o.n || 112, o.mood, o.blink ? 1 : 0, o.breath ? 1 : 0, o.plain ? 1 : 0, o.tie, o.smoke, o.shades, o.helmet, o.tag].join();
    const c = X.keep(key, base.width, base.height, g => { g.drawImage(base, 0, 0); DRESS[who](g, Object.assign(g.canvas, { rig: base.rig, grid: base.grid }), o); }); c.rig = base.rig; c.grid = base.grid; return c;
  }
  X.picture = picture;
  X.actor = function (g, who, x, y, o = {}){
    const t = o.t || 0, i = who.length, still = calm(), p = Object.assign({}, o); if (p.blink == null) p.blink = !still && (t + i * 0.7) % 3.7 < 0.13; if (p.breath == null) p.breath = !still && Math.sin(t * 2.1 + i) > 0.2;
    const c = picture(who, p), n = c.width; x = R(x); y = R(y);
    if (o.shadow !== false && !o.up){ g.save(); g.globalAlpha = 0.28; B.disc(g, '#120a1c', x, y, n * 0.27, n * 0.035); g.restore(); }
    const lean = still ? 0 : o.lean || 0, foot = R(n * 0.93);
    if (o.up){ // hanging by its feet: each row a little further over than the last
      for (let j = 0; j < n; j++){ const q = foot - j; if (q < 0) break; const dx = R(lean * j / n * n * 0.6 + (still ? 0 : (o.wave || 0) * Math.sin(j / 14 + t * 6))); g.save(); if (o.flip){ g.translate(x * 2, 0); g.scale(-1, 1); } g.drawImage(c, 0, q, n, 1, x - n / 2 + (o.flip ? -dx : dx), y + j, n, 1); g.restore(); }
      return c;
    }
    g.save(); if (o.flip){ g.translate(x * 2, 0); g.scale(-1, 1); }
    if (lean) for (let j = 0; j < n; j++){ const dx = R(lean * (foot - j) * 0.6); g.drawImage(c, 0, j, n, 1, x - n / 2 + dx, y - foot + j, n, 1); } else g.drawImage(c, x - n / 2, y - foot);
    g.restore();
    if (who === 'gus' && !o.dry) tub(g, x + R(n * 0.02), y, n);
    if (o.gun) armed(g, who, x, y, n, o.flip ? -1 : 1, o.gun, t);
    if ((who === 'duchess' && !o.bare) || o.smoke){ const [ex, ey] = ember(c, who); X.smoke(g, x + (o.flip ? -1 : 1) * (ex - n / 2), y - foot + ey, t + i, 0.7); }
    return c;
  };
  // Tiny's trunk, held up, with its tip at tx, ty
  X.trunk = function (g, c, x, y, tx, ty){
    const [hx, hy] = spot(c, 0.12, 0.42), n = c.width, x0 = R(x) - n / 2 + hx, y0 = R(y) - R(n * 0.93) + hy, p = [[x0, y0], [x0 + 34, y0 + 12], [tx - 52, y0 - 26], [tx - 50, ty + 34], [tx - 34, ty + 2], [tx - 6, ty + 2]];
    B.curve(g, '#4d5868', p, u => 19 - u * 8, 90); B.curve(g, '#98a6b2', p, u => 16 - u * 8, 90); B.curve(g, '#b6c2cb', p.map(([a, b]) => [a - 2, b - 2]), u => 8 - u * 5, 90); const at = B.along(p); for (let i = 1; i < 10; i++){ const [a, b] = at(i / 10); B.box(g, '#7f8d9b', a - 5, b, 9 - i * 0.5, 1); }
  };
  // Gus never leaves his tub
  function tub(g, x, y, n){ const w = n * 0.42, h = n * 0.17; B.disc(g, '#23304a', x, y - h, w + 2, h * 0.42); B.disc(g, '#6cbbe0', x, y - h, w * 0.94, h * 0.3); for (let j = 0; j < h; j++) B.box(g, j % 7 === 3 ? '#8d9db3' : '#b4c2d3', x - w + j * 0.35, y - h + j + 2, (w - j * 0.35) * 2, 1); B.box(g, '#dfe8f1', x - w, y - h, w * 2 + 1, 3); B.box(g, '#23304a', x - w + h * 0.35, y + 2, (w - h * 0.35) * 2, 1); for (const s of [-1, 1]) B.ring(g, '#7c8ba1', x + s * w * 0.86, y - h * 0.5, 3, 4); for (let i = 0; i < 7; i++) B.disc(g, '#ffffff', x - w * 0.8 + i * w * 0.27, y - h - 1, 3 + i % 3, 2 + i % 2); }
  // its end, round both ankles
  X.curl = function (g, x, y){ B.box(g, '#4d5868', x - 20, y - 4, 42, 13); B.box(g, '#98a6b2', x - 19, y - 3, 40, 11); B.box(g, '#b6c2cb', x - 19, y - 2, 38, 3); for (let i = -2; i <= 2; i++) B.box(g, '#7f8d9b', x + i * 8, y - 3, 1, 10); B.disc(g, '#e9a5b4', x + 21, y + 2, 2, 4); };
  X.smoke = function (g, x, y, t, a = 0.6){ g.save(); for (let i = 0; i < 7; i++){ const k = (t * 0.16 + i / 7) % 1; g.globalAlpha = a * 0.5 * (1 - k) * Math.min(1, k * 8); B.disc(g, '#cfc6dc', x + Math.sin(k * 7 + i) * (2 + k * 9), y - k * 62, 1 + k * 5, 1 + k * 4); } g.restore(); };

  // ---------- things ----------
  const CARD = (g, x, y, face, o = {}) => { const w = o.w || 18, h = o.h || 25; if (w < 2){ B.box(g, '#e9dfc8', x, y - h / 2, 1, h); return; } B.box(g, '#2a1c2e', x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); B.box(g, face ? '#fff8ea' : '#b8324e', x - w / 2, y - h / 2, w, h); if (!face){ for (let j = 2; j < h - 2; j += 3) for (let i = 2 + (j % 2); i < w - 2; i += 3) B.box(g, '#e8647c', x - w / 2 + i, y - h / 2 + j); return; } if (w < 12) return; if (face === 'coaster'){ B.disc(g, '#b98a56', x, y, w * 0.36, w * 0.36); B.ring(g, '#7a4f2c', x, y, w * 0.24, w * 0.24); return; } if (face === 'banana') banana(g, x, y, 0.5); else X.text(g, face === '?' ? '#7a5cc0' : '#c0304a', face, x, y - 3, o.k || 1); };
  X.card = CARD;
  // three cards, held up in a fan by somebody too small for them
  X.hand = function (g, x, y, t = 0, k = 1){ const s = calm() ? 0 : Math.round(Math.sin(t * 1.3)); for (let i = -1; i < 2; i++) CARD(g, R(x + i * 10 * k), R(y + Math.abs(i) * 3 * k + (i === 1 ? s : 0)), 0, { w: R(15 * k), h: R(21 * k) }); for (const d of [-1, 1]) B.disc(g, '#2a1c2e', R(x + d * 8 * k), R(y + 9 * k), 4 * k, 3 * k); };
  function banana(g, x, y, k = 1){ B.curve(g, '#8a5a1c', [[x - 9 * k, y - 6 * k], [x - 5 * k, y + 4 * k], [x + 4 * k, y + 6 * k], [x + 10 * k, y - 1 * k]], 6 * k, 26); B.curve(g, '#ffd23f', [[x - 8 * k, y - 5 * k], [x - 4 * k, y + 4 * k], [x + 4 * k, y + 5 * k], [x + 9 * k, y - 1 * k]], Math.max(1, 4 * k), 26); B.box(g, '#fff0a8', x - 3 * k, y + 2 * k, 5 * k, Math.max(1, k)); }
  X.banana = banana;
  // the back room's coin: a clump of crystals of our own, nobody's sign
  X.coin = function (g, x, y, r = 8, t = 0){ const w = r * (t ? 0.25 + 0.75 * Math.abs(Math.cos(t * 1.7)) : 1); B.disc(g, '#241d4a', x, y, w + Math.max(1, r * 0.1), r + Math.max(1, r * 0.1)); B.disc(g, '#5f63c8', x, y, w, r); B.disc(g, '#8a93f0', x - w * 0.08, y - r * 0.08, w * 0.84, r * 0.84); if (r < 4) return B.box(g, '#e6f4ff', x, y - 1, 1, 2);
    for (const [a, h, z, c, d] of [[-0.36, 0.5, 0.17, '#9fd8e8', '#6fb0d0'], [0.38, 0.62, 0.17, '#b4e4ee', '#7fbcd8'], [0, 0.98, 0.2, '#e6fbff', '#a4dcec']]){ const X0 = x + a * w, b = y + r * 0.46, top = b - r * h; B.poly(g, d, [[X0 - z * w, b], [X0 - z * w, top + r * 0.22], [X0, top], [X0 + z * w, top + r * 0.22], [X0 + z * w, b]]); B.poly(g, c, [[X0 - z * w, b], [X0 - z * w, top + r * 0.22], [X0, top], [X0, b]]); } B.box(g, '#fff', x - w * 0.6, y - r * 0.5, Math.max(1, r * 0.12), Math.max(1, r * 0.12)); };
  // what the gang carries. x, y: the grip; dir: which way it points; a: up (above 0) or down, per dot along
  const GUNS = {
    // [dx, dy, w, h, colour]
    duchess: [[-3, -2, 7, 5, '#241a2e'], [-4, 1, 6, 10, '#241a2e'], [-3, 2, 4, 8, '#fff3ea'], [-2, 4, 1, 4, '#ffb9cd'], [3, 2, 5, 4, '#241a2e'], [4, 2, 3, 2, '#4a3a58'], [-3, -7, 27, 7, '#241a2e'], [-2, -6, 25, 4, '#e8b84f'], [-2, -6, 25, 1, '#fff0b0'], [2, -7, 9, 8, '#241a2e'], [3, -6, 7, 6, '#c9902f'], [4, -5, 5, 1, '#ffe08a'], [4, -3, 5, 1, '#8a5a1c'], [21, -9, 2, 2, '#241a2e'], [-5, -9, 4, 4, '#241a2e'], [-4, -8, 2, 2, '#e8b84f']],
    fingers: [[-14, -5, 14, 8, '#241a2e'], [-13, -4, 11, 5, '#8a4a2a'], [-13, -4, 11, 1, '#b8743f'], [-3, 1, 6, 9, '#241a2e'], [-2, 1, 4, 7, '#8a4a2a'], [-3, -7, 24, 8, '#241a2e'], [-2, -6, 22, 5, '#4a5568'], [-2, -6, 22, 1, '#9aa8bc'], [20, -6, 16, 5, '#241a2e'], [20, -5, 15, 2, '#6a7688'], [18, -1, 6, 8, '#241a2e'], [19, 0, 4, 6, '#8a4a2a'], [33, -7, 4, 7, '#241a2e'], [7, 0, 12, 12, 'drum']],
    nana: [[-13, -3, 15, 8, '#241a2e'], [-12, -2, 13, 5, '#7a4a30'], [-12, -2, 13, 1, '#a86f48'], [1, 2, 5, 4, '#241a2e'], [0, -7, 36, 9, '#241a2e'], [1, -6, 34, 3, '#7c8ba1'], [1, -2, 34, 3, '#5a687e'], [33, -5, 3, 2, '#0c0814'], [33, -1, 3, 2, '#0c0814'], [6, -9, 22, 13, 'cosy']],
    gus: [[-12, -4, 14, 8, '#241a2e'], [-11, -3, 12, 5, '#3f6f8a'], [-3, 1, 5, 9, '#241a2e'], [-2, 1, 3, 7, '#3f6f8a'], [0, -7, 26, 8, '#241a2e'], [1, -6, 24, 5, '#d9a24a'], [1, -6, 24, 1, '#ffe0a0'], [24, -5, 16, 4, '#241a2e'], [24, -4, 15, 2, '#c9d3e8'], [38, -9, 3, 12, '#241a2e'], [39, -8, 4, 3, '#eaf0fa'], [39, -1, 4, 3, '#eaf0fa'], [41, -6, 6, 6, '#241a2e'], [41, -5, 5, 4, '#eaf0fa'], [8, 1, 10, 7, 'rope']],
    tiny: [[-1, 0, 3, 5, '#241a2e'], [0, 0, 1, 4, '#ff9fb5'], [-1, -3, 11, 4, '#241a2e'], [0, -2, 9, 2, '#ffb9cd']],
  };
  X.gun = function (g, who, x, y, k = 1, dir = 1, a = 0){
    const put = (dx, dy, w, h, c) => { for (let i = 0; i < w * k; i++){ const u = dx * k + i; B.box(g, c, x + dir * u, y + dy * k - u * a, 1, Math.max(1, h * k)); } };
    for (const [dx, dy, w, h, c] of GUNS[who] || GUNS.duchess){
      if (c === 'drum'){ const u = (dx + w / 2) * k; B.disc(g, '#241a2e', x + dir * u, y + (dy + h / 2 - 1) * k - u * a, 7.5 * k); B.disc(g, '#5a6678', x + dir * u, y + (dy + h / 2 - 1) * k - u * a, 6 * k); B.disc(g, '#8a98ac', x + dir * u, y + (dy + h / 2 - 1) * k - u * a, 3 * k); }
      else if (c === 'cosy'){ put(dx - 1, dy - 1, w + 2, h + 2, '#241a2e'); for (let i = 0; i < w; i += 2) put(dx + i, dy + (i / 2) % 2, 2, h - 1, ['#e8566f', '#fff3e0', '#6cc7a8'][Math.floor(i / 4) % 3]); const u = (dx + w / 2) * k; B.disc(g, '#241a2e', x + dir * u, y + (dy - 3) * k - u * a, 4 * k); B.disc(g, '#ffd35a', x + dir * u, y + (dy - 3) * k - u * a, 3 * k); }
      else if (c === 'rope') for (let i = 0; i < 3; i++) B.ring(g, '#e9d3a4', x + dir * (dx + 3 + i * 3) * k, y + (dy + 2) * k - (dx + 3 + i * 3) * k * a, 3 * k, 4 * k, 1);
      else put(dx, dy, w, h, c);
    }
  };
  // who holds theirs where: across and up from the feet, in parts of its size; the paw's colours
  const HOLD = { duchess: [0.12, 0.27, '#c8692c', '#f0954a'], fingers: [0.1, 0.27, '#4d5262', '#8a90a4'], nana: [0.02, 0.24, '#8a6248', '#e3b58c'], gus: [0.2, 0.225, '#4a7f9c', '#8cc4dc'], tiny: [0.2, 0.42, '#4d5868', '#98a6b2'] };
  function armed(g, who, x, y, n, dir, how, t){ const h = HOLD[who]; if (!h) return; const k = n / 100 * (n < 100 ? 0.95 : 1), a = how === 3 ? 1.5 : how === 2 ? -0.5 : calm() ? 0.04 : 0.04 + Math.sin(t * 1.7 + n) * 0.025, px = x + dir * h[0] * n, py = y - h[1] * n; X.gun(g, who, px, py, k, dir, a); B.disc(g, h[2], px, py + 3 * k, 6 * k, 5 * k); B.disc(g, h[3], px, py + 2 * k, 5 * k, 4 * k); B.box(g, h[2], px, py + 2 * k, 1, 3 * k); }
  // the contract, which unrolls, and the bill, which goes on
  X.contract = function (g, x, y, t, i){ const h = calm() || i ? 170 : Math.min(170, 30 + t * 150); B.box(g, '#120a1c', x - 53, y - 2, 106, h + 4); B.box(g, '#fff8ea', x - 51, y, 102, h); B.box(g, '#e9dfc8', x - 51, y + h - 5, 102, 5); const L = ['CONTRACT', '', 'THE MONKEY LIVES', 'AT THE ZOO', '', 'FIRST DOOR ON', 'THE LEFT', '', 'IT SLEEPS WELL', 'FOR NOW']; L.forEach((l, j) => { const yy = y + 8 + j * 11; if (yy < y + h - 14 && l) X.text(g, j === 9 ? '#c0304a' : '#4a3540', l, x, yy, j ? 1 : 1); }); if (h > 160){ B.line(g, '#4a3540', x - 34, y + 152, x + 36, y + 152); if (i){ B.disc(g, '#6b3f28', x + 6, y + 147, 4, 3); for (const d of [-5, -1, 3, 7]) B.disc(g, '#6b3f28', x + 5 + d, y + 141 - (Math.abs(d - 1) < 4 ? 1 : 0), 1, 2); } } };
  X.bill = function (g, x, t, i){ const L = [['LOST AT CARDS', '0.10'], ['INTEREST', '0.80'], ['ONE CHAIR', '0.35'], ['ONE OLIVE', '0.20'], ['GUN RENTAL', '0.60'], ['CLEAN TOWEL', '0.15'], ['MENACE', '0.50'], ['THIS PAPER', '0.30']], m = calm() ? 8 : Math.min(8, (i ? 4 : 0) + Math.floor(t * 2.4) + (i > 1 ? 4 : 0)), h = 44 + m * 17; B.box(g, '#120a1c', x - 63, 12, 126, h + 4); B.box(g, '#fffdf4', x - 61, 14, 122, h); for (let k = 0; k < 15; k++) B.poly(g, '#fffdf4', [[x - 61 + k * 8, 14 + h], [x - 57 + k * 8, 18 + h], [x - 53 + k * 8, 14 + h]]); X.text(g, '#4a3540', 'GUS AND SONS', x, 20, 2); L.slice(0, m).forEach(([a, b], j) => { X.text(g, '#4a3540', a, x - 56, 38 + j * 16, 1, false); X.text(g, '#c0304a', b, x + 40, 35 + j * 16, 2); }); if (m >= 8) X.text(g, '#c0304a', 'YOU OWE 3.00', x, 14 + h - 17, 2); };
  X.sack = function (g, x, y, k, label){ B.poly(g, '#5d3f22', [[x - 20 * k, y], [x - 24 * k, y - 18 * k], [x - 10 * k, y - 36 * k], [x + 10 * k, y - 36 * k], [x + 24 * k, y - 18 * k], [x + 20 * k, y]]); B.poly(g, '#c79a5e', [[x - 18 * k, y - 1], [x - 22 * k, y - 18 * k], [x - 9 * k, y - 35 * k], [x + 9 * k, y - 35 * k], [x + 21 * k, y - 18 * k], [x + 18 * k, y - 1]]); B.box(g, '#8a3d3d', x - 9 * k, y - 33 * k, 18 * k, 3 * k); if (label) X.text(g, '#5d3f22', label, x, y - 18 * k, Math.max(1, F(k * 2))); };
  X.bang = function (g, x, y, k = 1, c = '#ff4d5e'){ B.box(g, '#3a1626', x - 3 * k, y - 15 * k, 7 * k, 11 * k); B.box(g, '#3a1626', x - 3 * k, y - 4 * k, 7 * k, 6 * k); B.box(g, c, x - 2 * k, y - 14 * k, 5 * k, 9 * k); B.box(g, c, x - 1 * k, y - 6 * k, 3 * k, 2 * k); B.box(g, c, x - 2 * k, y - 3 * k, 5 * k, 4 * k); B.box(g, '#ffd0d6', x - 1 * k, y - 13 * k, k, 5 * k); };
  X.sweat = (g, x, y, t) => { for (let i = 0; i < 3; i++){ const k = (t * 1.4 + i / 3) % 1; g.save(); g.globalAlpha = 1 - k; B.box(g, '#8fd4fb', x + (i - 1) * (10 + k * 10), y - 4 + k * k * 12 - k * 8, 2, 3); g.restore(); } };

  // ---------- places ----------
  const bricks = (g, x0, y0, x1, y1, a, b, w = 22, h = 9) => { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); B.box(g, a, x0, y0, x1 - x0, y1 - y0); for (let y = y0, r = 0; y < y1; y += h, r++) for (let x = x0 - (r % 2) * w / 2; x < x1; x += w){ B.box(g, b, x, y, w - 1, h - 1); if ((x * 7 + y * 13) % 5 < 1.4) B.box(g, a, x + 3, y + 3, 5, 1); } g.restore(); };
  // the back room of a laundry that has never washed anything
  X.back = (g, t, o = {}) => {
    g.drawImage(X.keep('back', W, H, q => {
      bricks(q, 0, 0, W, 176, '#241a33', '#33254a'); for (let i = 0; i < 26; i++) B.box(q, '#3e2f58', sc(i, 1) * W, sc(i, 2) * 160, 14, 2);
      B.box(q, '#1a1226', 0, 172, W, 5); for (let x = 0; x < W; x += 28) B.box(q, (x / 28) % 2 ? '#3a2638' : '#432c40', x, 177, 28, 93); for (let y = 186; y < H; y += 13) B.box(q, '#2c1c2c', 0, y, W, 1);
      B.line(q, '#5a4a70', 0, 22, W, 22, 4); B.line(q, '#7c6a96', 0, 21, W, 21, 1); for (const x of [120, 366]){ B.box(q, '#5a4a70', x, 0, 5, 22); B.box(q, '#7c6a96', x - 2, 18, 9, 8); }
      B.box(q, '#120c1c', 92, 46, 58, 40); B.box(q, '#d8cba4', 94, 48, 54, 36); X.text(q, '#5a2f3c', 'WORKER OF', 121, 51); X.text(q, '#5a2f3c', 'THE MONTH', 121, 58); q.drawImage(picture('tiny', { n: 40, mood: 'happy', bare: 1 }), 0, 8, 40, 20, 101, 64, 40, 20);
      B.box(q, '#120c1c', 326, 50, 62, 26); B.box(q, '#c6413f', 328, 52, 58, 22); X.text(q, '#ffe9c9', 'PLEASE WIPE', 357, 55); X.text(q, '#ffe9c9', 'YOUR PAWS', 357, 64);
      B.box(q, '#16202e', 18, 96, 56, 78); B.box(q, '#2f4358', 20, 98, 52, 74); B.box(q, '#48637e', 20, 98, 52, 4); B.disc(q, '#16202e', 46, 134, 18); B.disc(q, '#7f98ac', 46, 134, 15); B.disc(q, '#1d2b3a', 46, 134, 12); X.text(q, '#c6413f', 'BROKEN', 46, 107); B.disc(q, '#fff3e6', 46, 97, 20, 4); for (let k = -3; k < 4; k++) B.disc(q, '#ffd0dc', 46 + k * 6, 99, 2, 2); B.box(q, '#7fb8d0', 42, 84, 8, 12); B.line(q, '#5f9b3f', 46, 84, 48, 74, 1); for (let k = 0; k < 5; k++) B.disc(q, '#fff8ea', 48 + Math.cos(k * 1.26) * 4, 72 + Math.sin(k * 1.26) * 4, 2); B.disc(q, '#ffd35a', 48, 72, 2); // somebody keeps it nice
      B.box(q, '#120c1c', 408, 92, 50, 82); B.box(q, '#6a4a30', 410, 94, 46, 80); B.box(q, '#80603e', 414, 98, 38, 34); B.box(q, '#80603e', 414, 136, 38, 34); B.box(q, '#17101f', 422, 108, 22, 7); B.box(q, '#ffd35a', 415, 134, 3, 3); // the door, with its slot
      B.box(q, '#2a1d2c', 176, 60, 118, 4); for (let i = 0; i < 9; i++){ const c = ['#7a9a5a', '#a85a5a', '#5a7a9a', '#c9a24a'][i % 4], x = 181 + i * 12.5; B.box(q, c, x, 46, 7, 14); B.box(q, c, x + 2, 41, 3, 6); B.box(q, '#e9dfc8', x + 1, 51, 5, 4); }
    }), 0, 0);
    const sw = calm() ? 0 : Math.sin(t * 0.9) * 5, lx = 240 + sw; B.line(g, '#120c1c', 240, 0, lx, 66, 1); B.poly(g, '#2b6b52', [[lx - 7, 64], [lx + 7, 64], [lx + 24, 78], [lx - 24, 78]]); B.box(g, '#5fb58d', lx - 6, 65, 10, 1); B.box(g, '#fff3b8', lx - 13, 78, 26, 3);
    g.save(); for (let i = 0; i < 4; i++){ g.globalAlpha = 0.07; const w = 40 + i * 26; B.poly(g, '#ffe9a0', [[lx - 16, 80], [lx + 16, 80], [240 + sw * 3 + w + 40, 214], [240 + sw * 3 - w - 40, 214]]); } g.restore();
    if (o.neon !== false){ const on = calm() || (t * 3.1) % 5 > 0.25; X.text(g, on ? '#ff7ac8' : '#6b2f58', 'LUCKY YOU', 240, 28, 2); if (on) B.glow(g, '#ff5ab8', 240, 33, 60, 0.05, 3, 0.3); }
  };
  // the round table; hands: how many cards lie face down
  X.table = (g, o = {}) => { const x = o.x || 240, y = o.y || 190; B.disc(g, '#140c18', x, y + 8, 118, 30); B.disc(g, '#6b3f28', x, y + 3, 116, 28); B.disc(g, '#8f5836', x, y, 116, 27); B.disc(g, '#1f6b4a', x, y, 106, 23); B.disc(g, '#2a8259', x, y - 2, 94, 18); B.disc(g, '#1f6b4a', x, y - 2, 60, 10); B.disc(g, '#2a8259', x, y - 2, 57, 9); };
  X.chips = (g, x, y, n, c = '#e8566f') => { for (let i = 0; i < n; i++){ B.disc(g, '#1c1022', x, y - i * 3 + 1, 7, 2.6); B.disc(g, c, x, y - i * 3, 6, 2); B.box(g, '#fff3e0', x - 1, y - i * 3 + 1, 3, 1); } };
  X.haze = (g, t) => { g.save(); for (let i = 0; i < 9; i++){ const x = ((i * 97 + t * (5 + i % 3 * 3)) % (W + 140)) - 70, y = 40 + (i * 53) % 90 + Math.sin(t * 0.4 + i) * 6; g.globalAlpha = 0.05; B.disc(g, '#cbbfe0', x, y, 46 + i % 4 * 10, 9 + i % 3 * 3); B.disc(g, '#cbbfe0', x + 12, y - 3, 28, 6); } g.restore(); };
  X.dim = (g, a, c = '#0a0512') => { g.save(); g.globalAlpha = a; B.box(g, c, 0, 0, W, H); g.restore(); };
  // dark corners, in steps
  X.vignette = g => g.drawImage(X.keep('vig', W, H, q => { const d = q.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){ const r = Math.hypot((x - 240) / 270, (y - 120) / 190), a = Math.max(0, F((r - 0.62) * 9 + ((x + y) % 2) * 0.5)) * 26; const i = (y * W + x) * 4; d.data[i] = 10; d.data[i + 1] = 4; d.data[i + 2] = 20; d.data[i + 3] = Math.min(215, a); } q.putImageData(d, 0, 0); }), 0, 0);
  // the street outside
  X.alley = (g, t) => {
    g.drawImage(X.keep('alley', W, H, q => {
      B.bands(q, ['#0e1230', '#161a3e', '#20224c', '#2b2a58'], 0, 200); for (let i = 0; i < 40; i++) B.box(q, '#c9c8ea', sc(i, 1) * W, sc(i, 2) * 80, 1, 1); B.disc(q, '#f6eccb', 396, 34, 15); B.disc(q, '#1b1f45', 390, 30, 12);
      bricks(q, 60, 40, 420, 206, '#2a1b2c', '#4a2c3a', 24, 10); B.box(q, '#170f1e', 60, 36, 360, 6); bricks(q, 0, 70, 58, 206, '#1a1428', '#292040', 20, 9); bricks(q, 422, 62, W, 206, '#1a1428', '#292040', 20, 9);
      B.box(q, '#120c18', 96, 108, 100, 72); B.box(q, '#26384a', 100, 112, 92, 64); for (const x of [112, 158]){ B.box(q, '#9fb3c4', x - 6, 128, 34, 48); B.disc(q, '#1d2b3a', x + 11, 152, 12); B.disc(q, '#4f6b84', x + 11, 152, 9); }
      B.box(q, '#120c18', 292, 104, 60, 102); B.box(q, '#57392a', 296, 108, 52, 98); B.box(q, '#6e4a36', 301, 113, 42, 40); B.box(q, '#6e4a36', 301, 158, 42, 42); B.box(q, '#0d0814', 306, 124, 32, 11); B.box(q, '#ffd35a', 300, 156, 4, 4);
      B.box(q, '#1b1626', 0, 204, W, 66); for (let i = 0; i < 40; i++) B.box(q, '#282136', sc(i, 1) * W, 210 + sc(i, 2) * 56, 20, 2); B.disc(q, '#3a3558', 210, 236, 64, 9); B.disc(q, '#4b4672', 206, 234, 46, 5);
      B.box(q, '#2f4a3a', 384, 166, 30, 42); B.box(q, '#3d604b', 386, 168, 26, 40); B.box(q, '#4f7a60', 382, 162, 34, 6);
    }), 0, 0);
    const on = calm() || (t * 2.3) % 4 > 0.2; X.text(g, on ? '#6fe0ff' : '#27506a', 'LAUNDRY', 146, 84, 3); if (on) B.glow(g, '#4fc8f0', 146, 90, 74, 0.05, 4, 0.4); X.text(g, on ? '#ff9ac0' : '#6a2f48', 'OPEN-ISH', 146, 98 + 4, 1);
  };
  // the zoo's own living room at night
  X.home = (g, t) => {
    g.drawImage(X.keep('home', W, H, q => {
      B.bands(q, ['#4a3a66', '#54416e', '#5e4874'], 0, 176); for (let x = 0; x < W; x += 24) B.box(q, '#66507e', x, 0, 10, 172); B.box(q, '#3a2a44', 0, 172, W, 5); for (let y = 177; y < H; y += 12){ B.box(q, (y / 12) % 2 > 1 ? '#7a5444' : '#6f4b3e', 0, y, W, 12); B.box(q, '#5a3b34', 0, y, W, 1); }
      B.box(q, '#38243a', 46, 40, 104, 88); B.box(q, '#141b3c', 51, 45, 94, 78); B.box(q, '#1f2954', 51, 84, 94, 39); for (let i = 0; i < 16; i++) B.box(q, '#fff8dc', 54 + sc(i, 1) * 88, 48 + sc(i, 2) * 52, 1, 1); B.disc(q, '#f6eccb', 122, 62, 9); B.box(q, '#38243a', 96, 45, 4, 78); B.box(q, '#38243a', 51, 82, 94, 4); for (const x of [36, 144]) B.poly(q, '#c95f7c', [[x, 34], [x + 20, 34], [x + 15, 80], [x + 20, 138], [x, 138]]);
      B.disc(q, '#8f4a62', 240, 216, 150, 30); B.disc(q, '#b8657a', 240, 215, 132, 25); B.disc(q, '#e09a8a', 240, 214, 96, 17); B.disc(q, '#b8657a', 240, 213, 60, 10);
      B.box(q, '#38243a', 352, 96, 74, 82); B.box(q, '#6b4433', 355, 99, 68, 79); for (let i = 0; i < 3; i++){ B.box(q, '#3d2620', 359, 104 + i * 25, 60, 20); for (let k = 0; k < 8; k++) B.box(q, ['#d8626e', '#5f9bc4', '#e8b84f', '#7ab06a', '#a47fc9'][(k + i * 3) % 5], 361 + k * 7, 108 + i * 25 + (k % 3), 5, 16 - (k % 3)); }
      B.box(q, '#caa15a', 198, 60, 84, 3); B.box(q, '#38243a', 204, 34, 30, 26); B.box(q, '#f2e4c4', 206, 36, 26, 22); B.disc(q, '#ff8fa8', 219, 46, 6, 5); B.box(q, '#38243a', 246, 38, 26, 22); B.box(q, '#bfe0c4', 248, 40, 22, 18); B.disc(q, '#c98a52', 259, 50, 5, 4);
    }), 0, 0);
    B.box(g, '#6b4a3a', 316, 112, 3, 64); B.disc(g, '#6b4a3a', 317, 176, 10, 2); B.poly(g, '#ffd98a', [[307, 92], [328, 92], [336, 114], [299, 114]]); B.glow(g, '#ffd98a', 317, 110, 120, 0.045, 5);
  };
  // a street at night, one lamp post, windows lit high up
  X.street = (g, t, o = {}) => {
    g.drawImage(X.keep('street', W, H, q => {
      B.bands(q, ['#0d1230', '#131a40', '#1b2450', '#27305f', '#353c6c'], 0, 214); for (let i = 0; i < 70; i++) B.box(q, i % 7 ? '#8d92c8' : '#fff8dc', sc(i, 1) * W, sc(i, 2) * 130, 1, 1);
      for (let i = 0; i < 9; i++){ const x = i * 58 - 22, w = 50 + (i * 17) % 14, h = 90 + (i * 41) % 74; B.box(q, i % 2 ? '#1a1f40' : '#20264c', x, 214 - h, w, h); for (let r = 0; r < h / 16 - 1; r++) for (let k = 0; k < 4; k++) if ((i * 5 + r * 3 + k * 7) % 5 < 2) B.box(q, '#ffce74', x + 6 + k * 11, 214 - h + 8 + r * 15, 5, 7); }
      B.box(q, '#2a2f4a', 0, 206, W, 64); B.box(q, '#3a4064', 0, 206, W, 3); for (let x = 0; x < W; x += 40) B.box(q, '#22263e', x, 209, 1, 14); B.box(q, '#22263e', 0, 222, W, 48);
    }), 0, 0);
    const x = o.x == null ? 240 : o.x; B.box(g, '#12152a', x - 2, 74, 5, 134); B.box(g, '#3c4468', x - 2, 74, 1, 134); B.box(g, '#12152a', x - 7, 202, 15, 6); B.box(g, '#12152a', x - 2, 70, 26, 4); B.poly(g, '#12152a', [[x + 12, 74], [x + 34, 74], [x + 30, 66], [x + 16, 66]]); B.box(g, '#fff3b8', x + 14, 74, 18, 3);
    g.save(); for (let i = 0; i < 4; i++){ g.globalAlpha = 0.06; B.poly(g, '#ffe9a0', [[x + 12, 78], [x + 34, 78], [x + 60 + i * 14, 208], [x - 14 - i * 14, 208]]); } g.restore();
  };
  // a soft bright meadow, for good endings
  X.meadow = (g, t, o = {}) => {
    const k = o.dusk ? 'meadowd' : 'meadow'; g.drawImage(X.keep(k, W, H, q => {
      const D = o.dusk; B.bands(q, D ? ['#3f3f7a', '#6a5590', '#a06d98', '#d98f92', '#f7bd8a'] : ['#8fd3f4', '#a9def5', '#c6eaf5', '#e4f4ee', '#fff4d8'], 0, 160); const hill = (y, c, a, p) => { for (let x = 0; x < W; x++) B.box(q, c, x, y + Math.sin(x / 70 + p) * a + Math.sin(x / 29 + p * 2) * a * 0.3, 1, H); };
      if (D) B.disc(q, '#ffe39a', 120, 140, 22); hill(140, D ? '#7d6f8c' : '#b5e0a0', 9, 0.7); hill(160, D ? '#5f7568' : '#8fd07c', 7, 2.2); hill(182, D ? '#4c6656' : '#79c267', 4, 4); for (let i = 0; i < 60; i++){ const x = sc(i, 1) * W, y = 194 + sc(i, 2) * 74; B.box(q, D ? '#5c7a62' : '#8ad077', x, y, 3, 1); if (i % 3 === 0){ B.box(q, ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][i % 4], x - 1, y - 3, 3, 1); B.box(q, ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][i % 4], x, y - 4, 1, 3); } }
    }), 0, 0);
  };

  // ---------- the inward journey ----------
  // Colour that goes round slowly: never a flash, so nobody is dazzled. h in turns
  const hue = (h, s = 70, l = 60) => `hsl(${R(((h % 1) + 1) % 1 * 36) * 10},${s}%,${l}%)`;
  X.hue = hue;
  // eight mirrored slices of moving petals
  X.kaleido = function (g, t, o = {}){
    if (X.lite) t = F(t * 12) / 12;
    const n = 244, c = X.keep('kal', n, n, () => {}), q = c.getContext('2d'); q.globalAlpha = 1; B.box(q, hue(t * 0.03 + 0.7, 55, o.dark ? 14 : 22), 0, 0, n, n);
    for (let r = 17; r >= 0; r--){ const d = (r * 17 + t * 9) % 306, a = 0.39 + Math.sin(t * 0.23 + r) * 0.34, x = Math.cos(a) * d, y = Math.sin(a) * d, z = 15 + Math.sin(t * 0.7 + r * 2) * 7 + d * 0.05, h = t * 0.03 + r * 0.11;
      B.disc(q, hue(h, 60, o.dark ? 18 : 34), x, y, z + 3); B.disc(q, hue(h, 68, o.dark ? 32 : 54), x, y, z); B.disc(q, hue(h + 0.08, 72, o.dark ? 40 : 64), x - z * 0.2, y - z * 0.2, z * 0.68); B.disc(q, hue(h + 0.45, 75, o.dark ? 46 : 70), x, y, z * 0.44); B.disc(q, hue(h + 0.5, 80, o.dark ? 26 : 44), x, y, z * 0.2);
      for (let i = 0; i < 6; i++){ const b = i * 1.047 + t * 0.3 * (r % 2 ? 1 : -1); B.disc(q, hue(h + 0.25, 80, o.dark ? 50 : 76), x + Math.cos(b) * z * 1.25, y + Math.sin(b) * z * 1.25, 2, 2); }
      const m = d + 9; for (let i = 0; i < 5; i++) B.box(q, hue(h + 0.6, 80, 80), Math.cos(i * 0.19) * m, Math.sin(i * 0.19) * m, 2, 2); }
    g.save(); g.translate(240, o.y || 118); const k = 1; g.imageSmoothingEnabled = false;
    // the slice is folded on its diagonal, then turned four ways and mirrored
    const f = X.keep('kalf', n, n, () => {}), z = f.getContext('2d'); z.clearRect(0, 0, n, n); z.drawImage(c, 0, 0); z.save(); z.beginPath(); z.moveTo(0, 0); z.lineTo(0, n); z.lineTo(n, n); z.closePath(); z.clip(); z.transform(0, 1, 1, 0, 0, 0); z.drawImage(c, 0, 0); z.restore();
    for (const sx of [1, -1]) for (const sy of [1, -1]){ g.save(); g.scale(sx * k, sy * k); g.drawImage(f, 0, 0); g.restore(); } g.restore();
  };
  // rings that come toward you, with little things riding on them
  X.tunnel = function (g, t){ for (let i = 13; i >= 0; i--){ const d = (i + (t * 0.55) % 1) / 13, r = 6 + d * d * 320, a = t * 0.16 + i * 0.35; B.disc(g, hue(t * 0.035 + (i + F(t * 0.55) * -1) * 0.085, 62, 30 + 34 * (1 - d)), 240 + Math.cos(a) * 26 * (1 - d), 118 + Math.sin(a * 1.3) * 16 * (1 - d), r, r * 0.72); } B.disc(g, '#fff8e0', 240 + Math.cos(t * 0.16) * 24, 118 + Math.sin(t * 0.21) * 15, 6, 5); };
  // what is there, breathing: every row slides a little, and never far
  X.breathe = function (g, t, amt = 4){ if (calm()) return; const c = X.keep('br', W, H, () => {}), q = c.getContext('2d'); q.clearRect(0, 0, W, H); q.drawImage(g.canvas, 0, 0); for (let y = 0; y < H; y += 2) g.drawImage(c, 0, y, W, 2, R(Math.sin(y / 22 + t * 1.3) * amt), y, W, 2); };
  X.stars = (g, t, n = 90, c = '#ffffff') => { for (let i = 0; i < n; i++){ const k = (Math.sin(t * 0.9 + i * 2.1) + 1) / 2; if (k > 0.25) B.box(g, c, sc(i, 1) * W, sc(i, 2) * 230, k > 0.9 ? 2 : 1, k > 0.9 ? 2 : 1); } };
  X.sparkle = (g, t, x, y, n, r, c = '#fff6c8') => { for (let i = 0; i < n; i++){ const a = i * 2.4 + t * 0.4, d = (i / n) * r, k = Math.sin(t * 3 + i * 1.3); if (k < 0) continue; const X0 = x + Math.cos(a) * d, Y0 = y + Math.sin(a) * d * 0.8; B.box(g, c, X0 - 1, Y0, 3, 1); B.box(g, c, X0, Y0 - 1, 1, 3); } };
  // the keeper: her painted portrait set in clean dots, one picture for each look
  X.keeper = function (g, x, y, expr, t, o = {}){
    const blink = !calm() && t % 4.1 < 0.14 ? 1 : 0, n = 200, on = root.ZooThingsArt && root.ZooThingsArt.worn ? JSON.stringify(root.ZooThingsArt.worn() || 0) : '';
    const c = X.keep('me' + expr + blink + on, n, n, q => { const s = canvas(n * 2, n * 2), z = s.getContext('2d'); root.ZooScenes.portrait(z, n, n * 0.98, 0.94, expr, blink ? 4.03 : 1); const im = root.ZooCrisp.pixels(s, 2, { colours: 40, apart: 16 }); q.drawImage(im, 0, 0); });
    g.save(); if (o.flip){ g.translate(R(x) * 2, 0); g.scale(-1, 1); } g.drawImage(c, R(x) - n / 2, R(y) - n / 2); g.restore();
  };
  // the small keeper that walks about
  X.me = (g, x, y, dir = 'down', step = 0, k = 1) => { const im = root.ZooArt.keeper(dir, step), z = root.ZooCrisp && !im.core ? root.ZooCrisp.look(im) : im; g.save(); g.globalAlpha = 0.28; B.disc(g, '#120a1c', x, y, 12 * k, 3 * k); g.restore(); if (z.core) root.ZooKeeper.put(g, z, R(x - 16 * k), R(y - 48 * k), 32 * k, 48 * k); else g.drawImage(z, R(x - 16 * k), R(y - 48 * k), 32 * k, 48 * k); };
  // anybody of the zoo's kinds, as a face in the crowd
  X.crowd = sp => { if (!LOOKS[sp]) LOOKS[sp] = G(sp); return sp; };
  // the same picture turned by k of 16 steps, dot by dot, so it stays crisp
  X.turned = function (who, o, k){ const n = o.n; k = ((k % 16) + 16) % 16; const p = picture(who, o); if (!k) return p; return X.keep(['turn', who, n, o.mood, o.helmet, o.tie, k, LOOKS[who].fur, LOOKS[who].morph].join(), n, n, q => {
    const src = canvas(n, n), z = src.getContext('2d'); z.drawImage(p, 0, 0); const a = z.getImageData(0, 0, n, n), b = q.createImageData(n, n), A = new Uint32Array(a.data.buffer), D = new Uint32Array(b.data.buffer), co = Math.cos(k / 16 * TAU), si = Math.sin(k / 16 * TAU), m = (n - 1) / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){ const u = R(m + (x - m) * co + (y - m) * si), v = R(m - (x - m) * si + (y - m) * co); if (u >= 0 && v >= 0 && u < n && v < n) D[y * n + x] = A[v * n + u]; } q.putImageData(b, 0, 0); }); };
  root.ZooMonkArt = X;
})(typeof self !== 'undefined' ? self : this);
