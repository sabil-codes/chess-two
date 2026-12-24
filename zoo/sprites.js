// Every picture in the zoo, drawn in code as pixel art: the animals at each stage (and any hybrid) from their genes,
// the keeper, the yard's tiles and the house's things. Nothing is loaded from outside.
// Animals are 32x32 pixels: shapes are filled into a buffer with a light and a shaded tone, an outline is traced around
// them, then the face goes on top. Each picture is made once and kept.
(function (root){
  'use strict';
  const S = {};

  // ---------- colour ----------
  function hsl(h, s, l){
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return 'rgb(' + Math.round(f(0) * 255) + ',' + Math.round(f(8) * 255) + ',' + Math.round(f(4) * 255) + ')';
  }
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // three tones of one colour: lit, plain, shaded (shadows lean blue-purple, as pixel artists do)
  function tones(c, wilt){
    let [h, s, l] = c; if (wilt){ s *= 0.35; l = l * 0.85 + 4; }
    const toward = (x, t, k) => { const d = ((t - x + 540) % 360) - 180; return (x + d * k + 360) % 360; };
    return [hsl(toward(h, 50, 0.15), cl(s + 4, 0, 100), cl(l + 11, 0, 97)), hsl(h, s, l), hsl(toward(h, 255, 0.18), cl(s + 8, 0, 100), cl(l - 13, 3, 90))];
  }
  function outlineOf(c, wilt){ const [h, s, l] = c; return hsl((h + 350) % 360, cl((wilt ? s * 0.4 : s) + 10, 0, 70), cl(l * 0.32, 5, 24)); }
  S.hsl = hsl;

  // ---------- a pixel buffer ----------
  function Buf(w, h){ this.w = w; this.h = h; this.k = new Array(w * h).fill(null); this.t = new Uint8Array(w * h); }
  Buf.prototype.set = function (x, y, key, tone){ x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.k[y * this.w + x] = key; this.t[y * this.w + x] = tone == null ? 1 : tone; };
  Buf.prototype.get = function (x, y){ return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.k[y * this.w + x]; };
  // a filled ellipse, lit from the top left
  Buf.prototype.oval = function (cx, cy, rx, ry, key, flat){
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++){
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const lit = dx * 0.7 + dy * 0.8;
      this.set(x, y, key, flat ? 1 : lit < -0.75 ? 0 : lit > 0.55 ? 2 : 1);
    }
  };
  Buf.prototype.rect = function (x0, y0, w, h, key, tone){ for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, key, tone); };
  // a filled triangle (ears, beaks)
  Buf.prototype.tri = function (ax, ay, bx, by, cx, cy, key, tone){
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx)), minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const e = (x0, y0, x1, y1, x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++){
      const px = x + 0.5, py = y + 0.5, a = e(ax, ay, bx, by, px, py), b = e(bx, by, cx, cy, px, py), c = e(cx, cy, ax, ay, px, py);
      if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) this.set(x, y, key, tone == null ? (py < (minY + maxY) / 2 ? 0 : 1) : tone);
    }
  };
  // paints the buffer: o (the outline colour) goes around every filled shape
  function paint(buf, pal, outline, scale = 1){
    const c = document.createElement('canvas'); c.width = buf.w * scale; c.height = buf.h * scale;
    const g = c.getContext('2d');
    for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++){
      const k = buf.get(x, y);
      if (k == null){
        if (outline && (buf.get(x - 1, y) || buf.get(x + 1, y) || buf.get(x, y - 1) || buf.get(x, y + 1))){ g.fillStyle = outline; g.fillRect(x * scale, y * scale, scale, scale); }
        continue;
      }
      const p = pal[k]; if (!p) continue;
      g.fillStyle = Array.isArray(p) ? p[buf.t[y * buf.w + x]] : p;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
    return c;
  }
  S.paint = paint; S.Buf = Buf;

  // ---------- animals ----------
  // Proportions per stage: babies are mostly head; teens are all legs, ears and attitude; grown-ups are in between.
  const STAGE = [
    { hy: 14, hr: 8.6, by: 24, brx: 6.2, bry: 5, leg: 2, ear: 1, eye: 3 },
    { hy: 9.5, hr: 6.4, by: 19, brx: 4.6, bry: 6.4, leg: 6, ear: 1.45, eye: 2 },
    { hy: 10.5, hr: 7.4, by: 21, brx: 7, bry: 6.6, leg: 3, ear: 1.15, eye: 2 },
  ];
  // frame: 0 standing, 1 squashed (breathing), 2 blinking, 3 stepping
  function animal(genes, stage, frame, wilt){
    const b = new Buf(32, 32), P = Object.assign({}, STAGE[stage] || STAGE[0]), cx = 16;
    const body = genes.body;
    if (body === 'round'){ P.brx += 3; P.bry += 0.5; P.hy += 2; P.leg = Math.max(1, P.leg - 2); }
    if (body === 'long'){ P.brx += 3.5; P.bry -= 1.2; P.hy += 1; P.leg = Math.max(1, P.leg - 1); }
    if (body === 'bird'){ P.bry += 1; P.brx += 0.6; P.hy += 0.5; }
    const squash = frame === 1 ? 0.6 : 0;
    const feetY = 30, by = feetY - P.leg - P.bry + 1 + squash, hy = by - P.bry - P.hr * 0.55 + (stage === 0 ? 3 : 1.5) + squash;
    const E = P.ear;
    // behind the body: tails, wings, big ears
    tail(b, genes.tail, cx, by, P, stage);
    if (genes.ears === 'big') for (const s of [-1, 1]) b.oval(cx + s * (P.hr + 2.5 * E), hy + 1, 4 * E, 5 * E, 'fur');
    if (genes.extra === 'quills') for (let i = -4; i <= 4; i++) b.tri(cx + i * 1.8 - 1.5, hy - 2, cx + i * 1.8 + 1.5, hy - 2, cx + i * 2.4, hy - P.hr - 3.5 - (i % 2 ? 0 : 1.5), 'dark');
    // legs and feet
    const step = frame === 3 ? 1 : 0;
    for (const s of [-1, 1]){
      const fx = cx + s * (P.brx * 0.5), up = (s > 0 ? step : 0);
      if (P.leg > 2) b.rect(Math.round(fx - 1), Math.round(by + P.bry - 2), 2, P.leg + 1 - up, 'fur', 2);
      if (body === 'bird') b.oval(fx, feetY - 0.5 - up, 2.2, 1.2, 'beak', true);
      else b.oval(fx, feetY - 0.8 - up, 2.2 + (stage === 1 ? 0.6 : 0), 1.5, 'fur');
    }
    // body
    b.oval(cx, by, P.brx, P.bry - squash, 'fur');
    if (genes.mark === 'belly' || genes.mark === 'tux' || genes.mark === 'face' || genes.mark === 'snout' || genes.mark === 'cheeks' || genes.mark === 'mask') b.oval(cx, by + 1, P.brx * (genes.mark === 'tux' ? 0.75 : 0.6), P.bry * 0.68, 'belly');
    if (genes.mark === 'wool') for (let a = 0; a < 10; a++){ const t = a / 10 * Math.PI * 2; b.oval(cx + Math.cos(t) * P.brx * 0.85, by + Math.sin(t) * P.bry * 0.8, 2.2, 2.2, 'fur'); }
    if (genes.mark === 'spots' || genes.mark === 'stars' || genes.mark === 'hearts') for (const [dx, dy] of [[-3, -1], [2, -2], [-1, 2], [3, 1]]) b.set(cx + dx, by + dy, 'belly', 0);
    if (genes.mark === 'stripes') for (let i = -2; i <= 2; i++) b.rect(cx + i * 2.5 - 0.5, by - P.bry + 1, 1, 3, 'dark', 1);
    // arms or wings or flippers
    if (genes.extra === 'wings' || genes.extra === 'flippers') for (const s of [-1, 1]) b.oval(cx + s * (P.brx + 0.4), by - 0.5, 2, P.bry * 0.75, genes.extra === 'flippers' ? 'fur' : 'fur');
    else if (body !== 'round') for (const s of [-1, 1]) b.oval(cx + s * (P.brx - 0.3), by - 0.5 + (stage === 1 ? 1 : 0), 1.8, 2.6 + (stage === 1 ? 1.3 : 0), 'fur');
    if (genes.extra === 'claws') for (const s of [-1, 1]) b.rect(Math.round(cx + s * (P.brx - 0.3)) - 1, Math.round(by + 2), 3, 1, 'belly', 0);
    // ears
    ears(b, genes.ears, cx, hy, P, E, stage);
    // head
    b.oval(cx, hy, P.hr + (body === 'round' ? 0.6 : 0), P.hr * (stage === 1 ? 0.95 : 0.9), 'fur');
    if (genes.mark === 'face') b.oval(cx, hy + 1.5, P.hr * 0.72, P.hr * 0.6, 'belly');
    if (genes.mark === 'mask') for (const s of [-1, 1]) b.oval(cx + s * P.hr * 0.42, hy + 0.3, P.hr * 0.36, P.hr * 0.3, 'belly');
    if (genes.mark === 'tux') b.oval(cx, hy + 1.8, P.hr * 0.66, P.hr * 0.55, 'belly');
    if (genes.mark === 'wool') for (let a = 0; a < 7; a++){ const t = Math.PI + a / 6 * Math.PI; b.oval(cx + Math.cos(t) * P.hr * 0.8, hy + Math.sin(t) * P.hr * 0.75, 2.4, 2.2, 'fur'); }
    // a teen's tuft: the hair that will not lie down
    if (stage === 1) b.tri(cx - 1, hy - P.hr + 1, cx + 2, hy - P.hr + 1, cx + 3, hy - P.hr - 3.5, 'fur', 1);
    if (genes.extra === 'nubs') for (const s of [-1, 1]) b.oval(cx + s * 2.6, hy - P.hr + 0.5, 1.1, 1.6, 'dark');
    snout(b, genes.snout, cx, hy, P, stage);
    const can = paint(b, palette(genes, wilt), outlineOf(genes.fur, wilt));
    face(can.getContext('2d'), genes, cx, hy, P, stage, frame, wilt);
    return can;
  }
  function palette(g, wilt){
    return { fur: tones(g.fur, wilt), belly: tones(g.belly, wilt), dark: tones(g.dark, wilt), beak: tones([32, 95, 58], wilt), pink: tones([350, 75, 82], wilt), gill: tones([340, 80, 66], wilt), white: tones([40, 30, 96], wilt) };
  }
  function ears(b, kind, cx, hy, P, E, stage){
    const r = P.hr, up = hy - r * 0.7;
    const each = f => { for (const s of [-1, 1]) f(s); };
    switch (kind){
      case 'round': each(s => { b.oval(cx + s * r * 0.72, up, 2.6 * E, 2.6 * E, 'fur'); b.oval(cx + s * r * 0.72, up + 0.3, 1.3 * E, 1.3 * E, 'belly', true); }); break;
      case 'fluffy': each(s => { b.oval(cx + s * r * 0.95, up + 1, 3.6 * E, 3.4 * E, 'fur'); b.oval(cx + s * r * 0.95, up + 1.3, 2 * E, 2 * E, 'belly', true); }); break;
      case 'point': each(s => { b.tri(cx + s * r * 0.25, up + 1, cx + s * r * 0.95, up + 2, cx + s * r * 0.8, up - 4.5 * E, 'fur'); b.tri(cx + s * r * 0.45, up + 1.2, cx + s * r * 0.8, up + 1.6, cx + s * r * 0.72, up - 2.5 * E, 'belly', 1); }); break;
      case 'huge': each(s => { b.tri(cx + s * r * 0.15, up + 2, cx + s * (r + 1.5), up + 3, cx + s * (r + 2.5 * E), up - 7.5 * E, 'fur'); b.tri(cx + s * r * 0.45, up + 2, cx + s * (r + 0.5), up + 2.5, cx + s * (r + 1.6 * E), up - 5 * E, 'pink', 1); }); break;
      case 'long': each(s => { const tilt = stage === 1 && s > 0 ? 2.5 : 0; b.oval(cx + s * r * 0.4 + tilt, up - 4 * E + tilt * 0.6, 1.9 * E, 5.2 * E, 'fur'); b.oval(cx + s * r * 0.4 + tilt, up - 3.6 * E + tilt * 0.6, 0.9 * E, 3.6 * E, 'pink', true); }); break;
      case 'flop': each(s => b.oval(cx + s * (r * 0.9), hy - r * 0.1, 2 * E, 3.6 * E, 'dark')); break;
      case 'tiny': each(s => b.oval(cx + s * r * 0.7, up + 0.8, 1.5 * E, 1.4 * E, 'fur')); break;
      case 'nub': each(s => b.oval(cx + s * r * 0.6, up + 0.3, 1.4 * E, 1.2 * E, 'dark')); break;
      case 'tufts': each(s => b.tri(cx + s * r * 0.3, up + 1.5, cx + s * r * 0.95, up + 1.5, cx + s * r * 0.95, up - 3.5 * E, 'fur')); break;
      case 'gills': each(s => { for (let i = 0; i < 3; i++) b.oval(cx + s * (r + 1.2), hy - 3 + i * 2.6, 2.3 * E, 0.9, 'gill'); }); break;
    }
  }
  function snout(b, kind, cx, hy, P, stage){
    const r = P.hr, my = hy + r * 0.42;
    switch (kind){
      case 'muzzle': b.oval(cx, my, r * 0.42, r * 0.3, 'belly'); b.rect(cx - 1, Math.round(my - r * 0.22), 2, 1, 'dark', 2); break;
      case 'big': b.oval(cx, my + 0.4, r * 0.62, r * 0.38, 'belly'); break;
      case 'point': b.oval(cx, my, r * 0.3, r * 0.24, 'belly'); b.rect(cx - 1, Math.round(my - 1), 2, 1, 'dark', 2); break;
      case 'tiny': b.rect(cx - 1, Math.round(my - 1), 2, 1, 'pink', 2); break;
      case 'pig': b.oval(cx, my, r * 0.36, r * 0.25, 'pink'); b.set(cx - 1, my, 'dark', 2); b.set(cx + 1, my, 'dark', 2); break;
      case 'bill': b.oval(cx, my + 0.3, r * 0.52, r * 0.22, 'beak'); break;
      case 'beak': b.tri(cx - 1.6, my - 1.5, cx + 1.6, my - 1.5, cx, my + 1.5, 'beak'); break;
      case 'trunk': b.oval(cx, my + 0.5, r * 0.3, r * 0.3, 'fur'); b.rect(cx - 1, Math.round(my + 1), 2, stage === 1 ? 5 : 3, 'fur', 2); b.rect(cx - 1, Math.round(my + (stage === 1 ? 6 : 4)), 2, 1, 'fur', 1); break;
    }
  }
  function tail(b, kind, cx, by, P, stage){
    const x = cx + P.brx * 0.75, y = by - 1;
    switch (kind){
      case 'curl': b.oval(x + 3, y - 3, 2.6, 2.6, 'fur'); b.oval(x + 3, y - 3, 1.1, 1.1, 'belly', true); break;
      case 'long': b.oval(x + 3.5, y + 2, 4.5, 1.6, 'fur'); break;
      case 'stub': b.oval(x + 0.8, y + 1, 1.6, 1.4, 'fur'); break;
      case 'feather': b.tri(x - 1, y, x - 1, y + 4, x + 4, y - 1, 'fur'); break;
      case 'ringed': b.oval(x + 3, y - 1, 3, 5, 'fur'); for (let i = -1; i <= 2; i += 2) b.rect(Math.round(x + 1), Math.round(y + i * 1.6 - 1), 4, 1, 'belly', 1); break;
      case 'fluff': b.oval(x + 3, y - 1, 3.6, 4.6, 'fur'); b.oval(x + 4.2, y - 4, 1.6, 1.6, 'white'); break;
      case 'puff': b.oval(x + 1.2, y + 1, 2.2, 2.2, 'white'); break;
      case 'flipper': b.tri(x - 1, y + 2, x + 4, y + 1, x + 4, y + 5, 'fur'); break;
    }
  }
  // the face, on top of the outlined body: eyes that shine, blush, whiskers, a mouth
  function face(g, genes, cx, hy, P, stage, frame, wilt){
    const dot = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const ink = '#241a2a', shine = '#ffffff', ey = Math.round(hy - (stage === 0 ? 0.5 : 1)), gap = stage === 0 ? 3.5 : 2.8;
    const lx = Math.round(cx - gap - 1), rx = Math.round(cx + gap - 1);
    const blink = frame === 2;
    if (wilt){ // tired, droopy eyes
      for (const x of [lx, rx]){ dot(x - 0.5, ey + 1, ink, 3, 1); dot(x + 1.5, ey + 2, ink); }
    } else if (blink){
      for (const x of [lx, rx]) dot(x, ey + 1, ink, 2, 1);
    } else if (stage === 0){
      for (const x of [lx, rx]){ dot(x, ey - 1, ink, 2, 3); dot(x - 0.5, ey, ink, 3, 1); dot(x, ey - 1, shine); dot(x + 1, ey + 1, '#9fd7ff'); }
    } else if (stage === 1){
      // one eye half shut, the other wide: unimpressed
      dot(lx, ey, ink, 2, 2); dot(lx, ey, shine); dot(lx - 1, ey - 1, ink, 3, 1);
      dot(rx, ey, ink, 2, 2); dot(rx + 1, ey, shine);
    } else {
      for (const x of [lx, rx]){ dot(x, ey - 1, ink, 2, 2); dot(x, ey - 1, shine); dot(x, ey + 1, ink, 2, 1); }
    }
    if (!wilt && genes.mark !== 'mask'){ g.globalAlpha = 0.55; dot(lx - 1, ey + 2, '#ff8fa3', 2, 1); dot(rx + 1, ey + 2, '#ff8fa3', 2, 1); g.globalAlpha = 1; }
    if (genes.mark === 'cheeks'){ g.globalAlpha = 0.7; dot(lx - 2, ey + 2, '#ff8fa3', 3, 2); dot(rx + 1, ey + 2, '#ff8fa3', 3, 2); g.globalAlpha = 1; }
    const my = Math.round(hy + P.hr * 0.42 + (genes.snout === 'big' || genes.snout === 'bill' ? 1.5 : 0.8));
    if (genes.snout !== 'beak' && genes.snout !== 'trunk'){
      if (wilt) dot(cx - 1, my + 1, ink, 2, 1);
      else if (stage === 1){ dot(cx - 2, my, ink, 3, 1); dot(cx + 1, my - 1, ink); } // a lopsided smirk
      else if (stage === 0){ dot(cx - 2, my, ink); dot(cx - 1, my + 1, ink); dot(cx, my, ink); dot(cx + 1, my + 1, ink); } // a little w
      else { dot(cx - 1, my, ink); dot(cx, my + 1, ink); dot(cx + 1, my, ink); } // a small smile
    }
    if (genes.extra === 'teeth' && !wilt){ dot(cx - 1, my + 1, shine, 2, 2); }
    if (genes.extra === 'nostrils'){ dot(cx - 2, my - 2, ink); dot(cx + 1, my - 2, ink); }
    if (genes.extra === 'whiskers'){ g.globalAlpha = 0.6; for (const s of [-1, 1]) for (const k of [0, 2]) dot(s < 0 ? cx - P.hr - 1 : cx + P.hr - 1, my - 2 + k, ink, 3, 1); g.globalAlpha = 1; }
    if (stage === 1 && !wilt){ g.globalAlpha = 0.6; dot(cx + 3, hy - 2, '#e0606e'); dot(cx - 4, hy + 2, '#e0606e'); g.globalAlpha = 1; } // a spot or two
  }

  const cache = new Map();
  // the kept picture of an animal: key from its genes, stage, frame and whether it is wilting
  S.animal = function (genes, stage, frame = 0, wilt = false){
    const key = JSON.stringify([genes.body, genes.ears, genes.snout, genes.tail, genes.mark, genes.extra, genes.fur, genes.belly, genes.dark]) + stage + ':' + frame + ':' + (wilt ? 1 : 0);
    let c = cache.get(key);
    if (!c){ c = animal(genes, stage, frame, wilt); if (cache.size > 900) cache.clear(); cache.set(key, c); }
    return c;
  };

  // ---------- the keeper ----------
  // 16 x 24, drawn by hand. Blonde, blue-green eyes, high cheekbones; a teal shell jacket with a hood and trail shoes.
  const KP = { o: '#2b2233', h: '#f3d47c', H: '#fcecb2', y: '#c9a050', s: '#edc49d', S: '#cf9d79', e: '#2f9e95', w: '#ffffff', b: '#f2a59a', m: '#c0646a',
    j: '#4f9e91', J: '#3a7a70', k: '#86cdbd', z: '#2c5a53', l: '#3c4157', L: '#2b2f40', t: '#a7afb8', T: '#ff7f6b', u: '#efe8dc' };
  const FRONT = [
    '......oooo......',
    '....oohhhhoo....',
    '...ohHHhhhhho...',
    '..ohHhhhhhhhho..',
    '..ohhhhhhhhhyo..',
    '.ohhhssssshhhyo.',
    '.ohhsssssssshyo.',
    '.ohyswessweshyo.',
    '.ohysbssssbshyo.',
    '.ohyySssmmsSyyo.',
    '..ohySsssssSyo..',
    '..ohyyoSSoyyho..',
    '..oyjkjjzjjkjyo.',
    '.ojkjjjjzjjjjkjo',
    '.ojjjjjjzjjjjjjo',
    '.oJjjjjjzjjjjjJo',
    '.osJjjjjzjjjjJso',
    '..oJJJJJJJJJJo..',
  ];
  const BACK = [
    '......oooo......',
    '....oohhhhoo....',
    '...ohHHhhhhho...',
    '..ohHhhhhhhhho..',
    '..ohhhhhHhhhyo..',
    '.ohhhhhhhhhhhyo.',
    '.ohhhhhhHhhhhyo.',
    '.ohyhhhhhhhhhyo.',
    '.ohyhhhhhhhhyyo.',
    '.ohyyhhhhhhhyyo.',
    '..ohyyhhhhhyyo..',
    '..ohyyyyyyyyho..',
    '..oykjjjjjjjkyo.',
    '.ojkjjjjjjjjjkjo',
    '.ojjjjjJJjjjjjjo',
    '.oJjjjjjjjjjjjJo',
    '.osJjjjjjjjjjJso',
    '..oJJJJJJJJJJo..',
  ];
  const LEGS = [[
    '...ollllllllo...',
    '...olllLLlllo...',
    '...ollloolllo...',
    '...ollloolllo...',
    '..otTttoottTto..',
    '..ouuuuoouuuuo..',
  ], [
    '...ollllllllo...',
    '...olllLLlllo...',
    '...ollloolllo...',
    '..otTttoolllo...',
    '..ouuuuoottTto..',
    '.........ouuuuo.',
  ], [
    '...ollllllllo...',
    '...olllLLlllo...',
    '...ollloolllo...',
    '...ollloottTto..',
    '..otTttoouuuuo..',
    '..ouuuuo........',
  ]];
  function keeper(dir, step){
    const rows = (dir === 'up' ? BACK : FRONT).concat(LEGS[step]);
    const c = document.createElement('canvas'); c.width = 16; c.height = 24;
    const g = c.getContext('2d');
    rows.forEach((row, y) => { for (let x = 0; x < 16; x++){ const ch = row[x]; if (ch !== '.' && KP[ch]){ g.fillStyle = KP[ch]; g.fillRect(x, y, 1, 1); } } });
    if (dir !== 'left') return c;
    const m = document.createElement('canvas'); m.width = 16; m.height = 24;
    const mg = m.getContext('2d'); mg.translate(16, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0); return m;
  }
  S.keeper = function (dir = 'down', step = 0){
    const key = 'k:' + dir + step; let c = cache.get(key);
    if (!c){ c = keeper(dir, step); cache.set(key, c); }
    return c;
  };
  S.KEEPER = KP;

  // ---------- the yard ----------
  // The outdoor map, painted once: 30 x 20 tiles of 16 px. Returns {canvas, walk(x, y)} (walkable tiles).
  const T = 16;
  S.T = T;
  S.YARD = { w: 30, h: 20, door: { x: 6, y: 6 } };
  S.yard = function (){
    if (cache.has('yard')) return cache.get('yard');
    const W = S.YARD.w, H = S.YARD.h, c = document.createElement('canvas'); c.width = W * T; c.height = H * T;
    const g = c.getContext('2d'), R = rngOf(7);
    const block = new Uint8Array(W * H), water = [];
    const solid = (x, y, w = 1, h = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) block[j * W + i] = 1; };
    // grass
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      g.fillStyle = (x + y) % 2 ? '#7cc36a' : '#79bf66'; g.fillRect(x * T, y * T, T, T);
      for (let k = 0; k < 3; k++){ const px = x * T + Math.floor(R() * 14), py = y * T + Math.floor(R() * 14); g.fillStyle = '#5fa556'; g.fillRect(px, py, 1, 2); g.fillRect(px + 2, py + 1, 1, 1); }
      if (R() < 0.08){ const px = x * T + 3 + Math.floor(R() * 9), py = y * T + 3 + Math.floor(R() * 9), col = ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][Math.floor(R() * 4)]; g.fillStyle = col; g.fillRect(px - 1, py, 3, 1); g.fillRect(px, py - 1, 1, 3); g.fillStyle = '#ffe28a'; g.fillRect(px, py, 1, 1); }
    }
    // path from the door down and across
    const path = (x, y) => { g.fillStyle = '#e8cf9a'; g.fillRect(x * T, y * T, T, T); g.fillStyle = '#d9bb80'; for (let k = 0; k < 4; k++) g.fillRect(x * T + Math.floor(R() * 15), y * T + Math.floor(R() * 15), 2, 1); };
    for (let y = 7; y < 12; y++) path(7, y);
    for (let x = 3; x < 27; x++) path(x, 12);
    for (let y = 12; y < 18; y++) path(15, y);
    // the pond
    const pond = [[19, 3, 7, 5]];
    for (const [px, py, pw, ph] of pond){
      for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++){
        const dx = (x + 0.5 - (px + pw / 2)) / (pw / 2), dy = (y + 0.5 - (py + ph / 2)) / (ph / 2);
        if (dx * dx + dy * dy <= 1.05){ water.push([x, y]); solid(x, y); }
      }
    }
    // the house: 5 x 4 tiles, door at the bottom middle
    const hx = 4, hy = 2;
    drawHouse(g, hx * T, hy * T);
    solid(hx, hy, 5, 4); block[(hy + 3) * W + hx + 2] = 0;
    S.YARD.door = { x: hx + 2, y: hy + 4 };
    // trees and bushes round the edge, a few inside
    const trees = [[0, 0], [2, 0], [10, 0], [13, 1], [27, 0], [28, 3], [0, 8], [1, 15], [0, 18], [27, 16], [26, 9], [12, 16], [21, 15], [10, 7]];
    for (const [tx, ty] of trees){ drawTree(g, tx * T, ty * T); solid(tx, ty + 1, 2, 1); }
    const bushes = [[17, 9], [23, 10], [3, 13], [9, 15], [18, 18], [24, 13], [12, 4]];
    for (const [bx, by] of bushes){ drawBush(g, bx * T, by * T); solid(bx, by); }
    // a fence along the bottom
    for (let x = 0; x < W; x++){ if (x === 15) continue; drawFence(g, x * T, (H - 1) * T); solid(x, H - 1); }
    // a sign by the path
    drawSign(g, 8 * T, 9 * T); solid(8, 9);
    for (let x = 0; x < W; x++) solid(x, 0);
    const out = { canvas: c, water, walk: (x, y) => x >= 0 && y >= 0 && x < W && y < H && !block[y * W + x], block, W, H };
    cache.set('yard', out); return out;
  };
  function rngOf(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function px(g, c, x, y, w = 1, h = 1){ g.fillStyle = c; g.fillRect(x, y, w, h); }
  function drawHouse(g, x, y){
    const W = 5 * T;
    // roof
    for (let r = 0; r < 26; r++){ const inset = Math.max(0, 26 - r) * 0.55; px(g, r % 4 < 2 ? '#e36d6d' : '#cf5b60', x + inset - 4, y + r, W - inset * 2 + 8, 1); }
    px(g, '#9c3f4f', x - 4, y + 26, W + 8, 3);
    // walls
    px(g, '#fbe7c6', x + 2, y + 29, W - 4, 35); px(g, '#ead2a8', x + 2, y + 58, W - 4, 6);
    for (let k = 0; k < 6; k++) px(g, '#f3dbb4', x + 2, y + 33 + k * 5, W - 4, 1);
    // windows with flower boxes
    for (const wx of [x + 8, x + W - 22]){ px(g, '#6b4a3a', wx - 1, y + 35, 16, 14); px(g, '#bfe7ff', wx, y + 36, 14, 12); px(g, '#ffffff', wx + 1, y + 37, 3, 2); px(g, '#6b4a3a', wx + 6, y + 36, 1, 12); px(g, '#8a5a40', wx - 1, y + 49, 16, 3); for (let k = 0; k < 5; k++) px(g, ['#ff7aa8', '#ffd166', '#ffffff'][k % 3], wx + k * 3, y + 47, 2, 2); }
    // door
    const dx = x + 2 * T + 2; px(g, '#6b4a3a', dx - 1, y + 40, 14, 24); px(g, '#a8683f', dx, y + 41, 12, 23); px(g, '#c27e4e', dx + 2, y + 43, 8, 8); px(g, '#ffd166', dx + 9, y + 53, 2, 2);
    // a heart over the door
    px(g, '#ff6f91', dx + 4, y + 31, 2, 2); px(g, '#ff6f91', dx + 7, y + 31, 2, 2); px(g, '#ff6f91', dx + 4, y + 33, 5, 2); px(g, '#ff6f91', dx + 5, y + 35, 3, 1);
    // chimney
    px(g, '#9c6b5a', x + W - 16, y - 2, 8, 12); px(g, '#7c5048', x + W - 17, y - 3, 10, 2);
  }
  function drawTree(g, x, y){
    px(g, 'rgba(0,0,0,0.12)', x + 6, y + 26, 22, 5);
    px(g, '#7a5236', x + 13, y + 18, 6, 12); px(g, '#5d3d29', x + 17, y + 18, 2, 12);
    const blob = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) px(g, c, cx + i, cy + j); };
    blob(x + 16, y + 11, 12, '#2f8a4a'); blob(x + 9, y + 14, 8, '#2f8a4a'); blob(x + 23, y + 14, 8, '#2f8a4a');
    blob(x + 14, y + 8, 8, '#45a85a'); blob(x + 21, y + 10, 6, '#3d9c53'); blob(x + 11, y + 6, 4, '#62c06d');
    for (const [a, b] of [[8, 12], [20, 6], [24, 15], [13, 16]]) px(g, '#ff6f91', x + a, y + b, 2, 2); // fruit
  }
  function drawBush(g, x, y){
    const blob = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) px(g, c, cx + i, cy + j); };
    px(g, 'rgba(0,0,0,0.1)', x + 2, y + 12, 13, 3);
    blob(x + 8, y + 9, 6, '#3b9a50'); blob(x + 5, y + 8, 4, '#4db160'); blob(x + 10, y + 6, 3, '#62c06d');
    px(g, '#ffffff', x + 4, y + 7, 1, 1); px(g, '#ffd166', x + 11, y + 9, 1, 1);
  }
  function drawFence(g, x, y){ px(g, '#c99b6b', x, y + 6, T, 2); px(g, '#c99b6b', x, y + 11, T, 2); px(g, '#e0b585', x + 2, y + 3, 3, 12); px(g, '#e0b585', x + 10, y + 3, 3, 12); px(g, '#a47447', x + 4, y + 3, 1, 12); px(g, '#a47447', x + 12, y + 3, 1, 12); }
  function drawSign(g, x, y){ px(g, '#8a5a40', x + 7, y + 8, 2, 8); px(g, '#e8c48e', x + 1, y + 2, 14, 8); px(g, '#8a5a40', x + 1, y + 9, 14, 1); px(g, '#ff6f91', x + 6, y + 4, 2, 2); px(g, '#ff6f91', x + 9, y + 4, 2, 2); px(g, '#ff6f91', x + 6, y + 5, 5, 2); px(g, '#ff6f91', x + 7, y + 7, 3, 1); }
  // water shimmers: drawn every frame over the pond tiles
  S.water = function (g, tiles, t, ox, oy){
    for (const [x, y] of tiles){
      g.fillStyle = '#5bb6e6'; g.fillRect(x * T - ox, y * T - oy, T, T);
      g.fillStyle = '#7fcff2';
      const ph = Math.floor(t * 2 + x * 1.7 + y * 2.3) % 4;
      g.fillRect(x * T - ox + 2 + ph * 2, y * T - oy + 4 + (ph % 2) * 5, 5, 1);
      g.fillRect(x * T - ox + 9 - ph, y * T - oy + 11 - (ph % 2) * 4, 4, 1);
    }
  };

  // ---------- the house's things ----------
  // Each is drawn into its own footprint (w x h tiles); wall things hang on the wall.
  const D = {
    bed(g){ px(g, '#7d5a8a', 1, 6, 14, 8); px(g, '#b88ad0', 2, 5, 12, 7); px(g, '#e9d4ff', 4, 7, 8, 4); px(g, '#ffffff', 5, 7, 3, 1); },
    basket(g){ px(g, '#a36b3f', 1, 7, 14, 7); for (let i = 0; i < 7; i++) px(g, '#c98a52', 2 + i * 2, 8, 1, 5); px(g, '#ffb3c6', 3, 5, 10, 3); px(g, '#ffffff', 4, 5, 3, 1); },
    rug(g){ for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++){ const d = Math.hypot(i - 15.5, j - 15.5); if (d < 15) px(g, d < 5 ? '#ffd6a5' : d < 10 ? '#ffadad' : d < 13 ? '#ffd6a5' : '#e5989b', i, j); } },
    heartrug(g){ for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++){ const x = (i - 16) / 13, y = -(j - 14) / 13, f = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y; if (f < 0) px(g, f > -0.05 ? '#d1495b' : '#ff7b9c', i, j); } },
    blanket(g){ px(g, '#8ecae6', 1, 4, 30, 11); for (let i = 0; i < 30; i += 4) px(g, '#ffffff', 1 + i, 4, 2, 11); px(g, '#219ebc', 1, 14, 30, 1); },
    beanbag(g){ for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const d = Math.hypot((i - 8) / 7, (j - 10) / 6); if (d < 1) px(g, d < 0.5 ? '#ffc8dd' : '#f4a3c4', i, j); } px(g, '#ffffff', 5, 6, 2, 1); },
    sofa(g){ px(g, '#4f6d7a', 1, 2, 30, 8); px(g, '#6c8ea0', 2, 3, 28, 6); px(g, '#4f6d7a', 0, 6, 4, 9); px(g, '#4f6d7a', 28, 6, 4, 9); px(g, '#7fa3b5', 4, 9, 24, 5); px(g, '#ffd166', 6, 6, 5, 4); px(g, '#ff8fa3', 21, 6, 5, 4); },
    lamp(g){ px(g, '#6b4a3a', 7, 6, 2, 9); px(g, '#6b4a3a', 4, 14, 8, 1); px(g, '#ffe8a3', 3, 0, 10, 6); px(g, '#ffd166', 4, 5, 8, 1); },
    lantern(g){ px(g, '#ff8c69', 3, 3, 10, 10); px(g, '#ffb38a', 4, 4, 8, 8); for (let k = 0; k < 3; k++) px(g, '#e0704f', 3, 5 + k * 3, 10, 1); px(g, '#6b4a3a', 7, 0, 2, 3); px(g, '#6b4a3a', 6, 13, 4, 2); },
    fern(g){ px(g, '#c0703f', 4, 10, 8, 5); px(g, '#a35a30', 4, 10, 8, 1); for (const [a, b, c] of [[2, 3, 6], [8, 1, 8], [13, 3, 6], [5, 2, 7], [11, 2, 7]]) for (let k = 0; k < c; k++) px(g, k % 2 ? '#3d9c53' : '#4db160', a + (k * (a < 8 ? 0.4 : -0.4)), b + k, 2, 1); },
    monstera(g){ px(g, '#e6e1d8', 3, 10, 10, 5); px(g, '#cfc8bb', 3, 14, 10, 1); for (const [cx, cy, r] of [[5, 5, 4], [11, 4, 4], [8, 1, 3]]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) px(g, (i + j) % 3 ? '#2f8a4a' : '#45a85a', cx + i, cy + j); },
    cactus(g){ px(g, '#d9a05b', 5, 11, 6, 4); px(g, '#5cae6a', 6, 3, 4, 8); px(g, '#5cae6a', 3, 6, 3, 2); px(g, '#5cae6a', 3, 4, 2, 3); px(g, '#ff8fa3', 7, 2, 2, 2); },
    ball(g){ for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const d = Math.hypot(i - 8, j - 9); if (d < 5) px(g, (i + j) % 5 < 2 ? '#ffffff' : '#ff6b6b', i, j); } },
    yarn(g){ for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const d = Math.hypot(i - 8, j - 9); if (d < 5) px(g, (i - j + 20) % 3 ? '#9d8df1' : '#c3b8ff', i, j); } px(g, '#9d8df1', 12, 13, 3, 1); },
    slide(g){ px(g, '#ffd166', 2, 2, 4, 13); px(g, '#ef476f', 6, 4, 2, 1); for (let k = 0; k < 22; k++) px(g, '#06d6a0', 6 + k, 3 + Math.floor(k * 0.5), 3, 2); },
    tub(g){ px(g, '#d9d9e3', 1, 6, 30, 9); px(g, '#8ecae6', 2, 6, 28, 3); px(g, '#ffffff', 6, 5, 3, 2); px(g, '#ffffff', 20, 4, 4, 2); px(g, '#b8b8c8', 1, 14, 30, 1); },
    tank(g){ px(g, '#6b4a3a', 1, 11, 30, 4); px(g, '#a8dcf0', 2, 1, 28, 10); px(g, '#7cc4e0', 2, 8, 28, 3); px(g, '#ff9f43', 8, 4, 4, 2); px(g, '#ff9f43', 12, 4, 1, 1); px(g, '#ffd166', 20, 6, 3, 2); px(g, '#3d9c53', 25, 4, 1, 6); px(g, '#ffffff', 5, 2, 1, 1); },
    shelf(g){ px(g, '#8a5a40', 1, 0, 30, 15); px(g, '#a8734f', 2, 1, 28, 13); px(g, '#8a5a40', 2, 7, 28, 1); for (let k = 0; k < 9; k++) px(g, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9d8df1'][k % 5], 3 + k * 3, 2, 2, 5); for (let k = 0; k < 5; k++) px(g, ['#ffd166', '#118ab2', '#ef476f'][k % 3], 5 + k * 4, 9, 3, 4); },
    fireplace(g){ px(g, '#b8a99a', 1, 0, 30, 15); px(g, '#d6c8b8', 2, 1, 28, 2); px(g, '#2b2233', 8, 5, 16, 10); px(g, '#ff9f43', 11, 10, 10, 5); px(g, '#ffd166', 13, 8, 6, 5); px(g, '#ffffff', 15, 11, 2, 2); },
    fort(g){ for (let j = 0; j < 32; j++){ const w = Math.max(0, 30 - Math.abs(j - 2) * 0.1 - (32 - j) * 0.6); px(g, j % 6 < 3 ? '#ffadad' : '#ffd6a5', 16 - w / 2, j, w, 1); } px(g, '#2b2233', 12, 18, 8, 14); px(g, '#ffd166', 9, 2, 2, 2); px(g, '#ffd166', 22, 4, 2, 2); },
    nest(g){ px(g, '#a36b3f', 1, 7, 30, 8); for (let k = 0; k < 15; k++) px(g, '#c98a52', 1 + k * 2, 7 + (k % 2), 2, 6); px(g, '#ffe5ec', 4, 5, 24, 4); for (const x of [10, 19]){ px(g, '#ff6f91', x, 1, 2, 2); px(g, '#ff6f91', x + 3, 1, 2, 2); px(g, '#ff6f91', x, 3, 5, 2); px(g, '#ff6f91', x + 1, 5, 3, 1); } },
    window(g){ px(g, '#8a5a40', 1, 1, 30, 14); px(g, '#bfe7ff', 3, 3, 26, 10); px(g, '#8a5a40', 15, 3, 2, 10); px(g, '#ffffff', 5, 4, 4, 2); px(g, '#ffc8dd', 1, 1, 5, 14); px(g, '#ffc8dd', 26, 1, 5, 14); },
    lights(g){ for (let i = 0; i < 48; i++) px(g, '#5b4a3a', i, 4 + Math.round(Math.sin(i / 47 * Math.PI) * 4), 1, 1); for (let k = 0; k < 8; k++){ const i = 3 + k * 6; px(g, ['#ffd166', '#ff8fa3', '#8ecae6', '#b9fbc0'][k % 4], i, 6 + Math.round(Math.sin(i / 47 * Math.PI) * 4), 3, 3); } },
    frame(g){ px(g, '#c99b6b', 2, 2, 12, 11); px(g, '#fff3e0', 3, 3, 10, 9); px(g, '#ff8fa3', 5, 6, 2, 2); px(g, '#ff8fa3', 8, 6, 2, 2); px(g, '#ff8fa3', 5, 8, 5, 1); px(g, '#79bf66', 3, 10, 10, 2); },
    clock(g){ for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const d = Math.hypot(i - 8, j - 8); if (d < 6) px(g, d > 5 ? '#8a5a40' : '#fff8e7', i, j); } px(g, '#2b2233', 8, 4, 1, 4); px(g, '#2b2233', 8, 8, 3, 1); },
    garland(g){ for (let i = 0; i < 32; i++) px(g, '#5b8c51', i, 3 + Math.round(Math.sin(i / 31 * Math.PI) * 3), 1, 1); for (let k = 0; k < 7; k++){ const i = 2 + k * 4.5; px(g, k % 2 ? '#62c06d' : '#3d9c53', i, 5 + Math.round(Math.sin(i / 31 * Math.PI) * 3), 3, 3); } },
  };
  S.decor = function (item, w = 1, h = 1){
    const key = 'd:' + item; let c = cache.get(key);
    if (!c){ c = document.createElement('canvas'); c.width = w * T; c.height = h * T; const f = D[item]; if (f) f(c.getContext('2d')); cache.set(key, c); }
    return c;
  };
  // wallpaper and floor tiles for the house
  S.wallTile = function (id){
    const key = 'w:' + id; let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = T; c.height = T; const g = c.getContext('2d');
    const base = { cream: '#fff1d6', mint: '#d8f3dc', peach: '#ffe5d9', sky: '#d7ecff', lilac: '#e9ddff', wood: '#c48f65' }[id] || '#fff1d6';
    px(g, base, 0, 0, T, T);
    if (id === 'cream'){ px(g, '#f7e2bb', 0, 0, 3, T); px(g, '#f7e2bb', 8, 0, 3, T); }
    if (id === 'mint'){ px(g, '#95d5b2', 3, 3, 2, 2); px(g, '#95d5b2', 11, 11, 2, 2); }
    if (id === 'peach'){ for (const [x, y] of [[3, 3], [11, 11]]){ px(g, '#ff8fa3', x, y, 2, 1); px(g, '#ff8fa3', x + 3, y, 2, 1); px(g, '#ff8fa3', x, y + 1, 5, 1); px(g, '#ff8fa3', x + 1, y + 2, 3, 1); px(g, '#ff8fa3', x + 2, y + 3, 1, 1); } }
    if (id === 'sky'){ px(g, '#ffffff', 2, 5, 6, 2); px(g, '#ffffff', 3, 4, 3, 1); px(g, '#ffffff', 9, 12, 5, 2); }
    if (id === 'lilac'){ for (const [x, y] of [[4, 4], [12, 11]]){ px(g, '#b8a1ff', x, y - 1, 1, 3); px(g, '#b8a1ff', x - 1, y, 3, 1); } }
    if (id === 'wood'){ px(g, '#a8734f', 0, 7, T, 1); px(g, '#a8734f', 0, 15, T, 1); px(g, '#d8a57a', 3, 2, 4, 1); px(g, '#d8a57a', 9, 10, 4, 1); }
    cache.set(key, c); return c;
  };
  S.floorTile = function (id, x, y){
    const key = 'f:' + id + ((x + y) % 2); let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = T; c.height = T; const g = c.getContext('2d'), odd = (x + y) % 2;
    if (id === 'checker') px(g, odd ? '#f4f1ea' : '#d9c7b0', 0, 0, T, T);
    else if (id === 'moss'){ px(g, '#a7c957', 0, 0, T, T); px(g, '#8fb34a', 3, 4, 2, 1); px(g, '#8fb34a', 10, 11, 2, 1); }
    else if (id === 'rose'){ px(g, '#f8c8d4', 0, 0, T, T); px(g, '#f0aec0', 4, 4, 1, 1); px(g, '#f0aec0', 12, 10, 1, 1); }
    else if (id === 'stone'){ px(g, '#cfc8bb', 0, 0, T, T); px(g, '#b5ad9e', 0, 0, T, 1); px(g, '#b5ad9e', 0, 0, 1, T); px(g, '#e0dacd', 3, 3, 4, 2); }
    else { px(g, '#d9a46c', 0, 0, T, T); px(g, '#c48f58', 0, 7, T, 1); px(g, '#c48f58', 0, 15, T, 1); px(g, '#c48f58', odd ? 4 : 11, 0, 1, 7); px(g, '#c48f58', odd ? 11 : 4, 8, 1, 7); }
    cache.set(key, c); return c;
  };
  // the egg in the nest
  S.egg = function (genes){
    const key = 'egg:' + JSON.stringify(genes.fur) + JSON.stringify(genes.belly); let c = cache.get(key); if (c) return c;
    const b = new Buf(16, 16); b.oval(8, 9, 5, 6, 'shell');
    for (const [x, y] of [[6, 7], [10, 9], [7, 12]]) b.oval(x, y, 1.2, 1.2, 'spot', true);
    c = paint(b, { shell: tones([40, 40, 92]), spot: tones(genes.fur) }, '#5b4a3a'); cache.set(key, c); return c;
  };
  // icons for the speech bubbles over animals
  S.icon = function (kind){
    const key = 'i:' + kind; let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = 9; c.height = 9; const g = c.getContext('2d');
    const heart = col => { px(g, col, 1, 2, 3, 2); px(g, col, 5, 2, 3, 2); px(g, col, 1, 4, 7, 1); px(g, col, 2, 5, 5, 1); px(g, col, 3, 6, 3, 1); px(g, col, 4, 7, 1, 1); px(g, '#ffffff', 2, 2, 1, 1); };
    if (kind === 'happy') heart('#ff5d8f');
    else if (kind === 'hungry'){ px(g, '#ff6b6b', 3, 1, 3, 6); px(g, '#ffd6d6', 4, 2, 1, 2); px(g, '#3d9c53', 4, 0, 2, 1); }
    else if (kind === 'dirty'){ px(g, '#8a5a40', 1, 3, 7, 4); px(g, '#a8734f', 2, 2, 4, 2); px(g, '#6b4a3a', 5, 5, 2, 1); }
    else if (kind === 'sick'){ px(g, '#ffffff', 3, 0, 3, 8); px(g, '#ff6b6b', 4, 4, 1, 3); px(g, '#ff6b6b', 3, 7, 3, 2); px(g, '#c8c8d0', 3, 0, 1, 7); }
    else if (kind === 'wilting'){ px(g, '#7a7a8a', 1, 1, 7, 3); px(g, '#5bb6e6', 2, 5, 1, 2); px(g, '#5bb6e6', 5, 6, 1, 2); }
    else if (kind === 'sad' || kind === 'sulky'){ px(g, '#5bb6e6', 3, 2, 3, 4); px(g, '#5bb6e6', 4, 1, 1, 1); px(g, '#bfe7ff', 3, 3, 1, 1); }
    else if (kind === 'zzz'){ px(g, '#9d8df1', 1, 1, 4, 1); px(g, '#9d8df1', 3, 2, 1, 1); px(g, '#9d8df1', 2, 3, 1, 1); px(g, '#9d8df1', 1, 4, 4, 1); }
    cache.set(key, c); return c;
  };

  root.ZooArt = S;
})(typeof self !== 'undefined' ? self : this);
