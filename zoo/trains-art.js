// The train journeys' small pictures: the people, the goods, what flies and stands about, the train from the side, and what comes home from each place.
// All of it on one grid of whole dots, the keeper's and the animals' own (2 dots to one of her units, an animal 56 to 72 dots across), painted with the
// brushes of zoo/monkey-art.js (X.B). A picture is made once and kept. window.ZooTrainArt:
//   A.sprite(key, w, h, ax, ay, f, o)   a kept picture with a one-dot outline; A.lay(g, picture, x, y, flip) puts its point ax, ay at x, y
//   A.person(g, who, x, y, {t, flip, talk, arm, sit})   A.pet(g, animal, x, y, {mood, side, flip, blink, t})   A.keeper(g, x, y, {dir, moving, step, t})
//   A.good(g, id, x, y)   A.thing(g, name, x, y, t)   A.begin()   once a frame: at most one new picture of an animal is made in it
(function (root){
  'use strict';
  const X = root.ZooMonkArt; if (!X) return; const B = X.B, A = {}, R = Math.round, TAU = Math.PI * 2, sc = X.sc;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const kept = new Map(), LINE = '#3b2438'; A.B = B; A.LINE = LINE;
  A.sprite = function (key, w, h, ax, ay, f, o = {}){
    let c = kept.get(key); if (c) return c; const s = canvas(w, h), q = s.getContext('2d'); q.save(); q.translate(ax, ay); f(q); q.restore();
    if (o.line !== null){ const im = q.getImageData(0, 0, w, h), d = im.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200, l = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) l.push(x, y); q.fillStyle = o.line || LINE; for (let i = 0; i < l.length; i += 2) q.fillRect(l[i], l[i + 1], 1, 1); }
    c = { cv: s, ax, ay, w, h }; if (kept.size > 420) kept.clear(); kept.set(key, c); return c;
  };
  A.lay = function (g, c, x, y, flip){ x = R(x); y = R(y); if (!flip) return g.drawImage(c.cv, x - c.ax, y - c.ay); g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(c.cv, -c.ax, y - c.ay); g.restore(); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); A.mix = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => R(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const mix = A.mix, dark = (c, k) => mix(c, '#2a1838', k), light = (c, k) => mix(c, '#fffaf0', k); A.dark = dark; A.light = light;
  const wave = (n, a, f) => Array.from({ length: n + 1 }, (_, i) => a + f(i / n));

  // ---------- people ----------
  // They are as tall as the keeper or a little less, with the same large heads. skin: plain, shade; head: what is on it; robe: how the clothes fall
  const SK = { a: ['#e8b48c', '#cf9470'], b: ['#cd9468', '#ae764e'], c: ['#a87048', '#8a5636'], d: ['#835234', '#683e28'] };
  const LOOK = A.LOOK = {
    rabah:   { skin: SK.b, hair: '#c9c4c4', head: 'cap', hc: '#3f5a86', robe: 'coat', c: '#4a6a9c', trim: '#ffd35a', stache: 1, belly: 1 },
    fatiha:  { skin: SK.a, head: 'scarf', hc: '#f4efe6', robe: 'dress', c: '#8a6aa8', trim: '#d9c4ec', old: 1 },
    lina:    { skin: SK.b, hair: '#3a2630', head: 'curls', robe: 'shirt', c: '#e0705a', trim: '#ffd8a8', legs: '#4a5a7c', glasses: 1 },
    idir:    { skin: SK.a, hair: '#4a3024', head: 'short', robe: 'shirt', c: '#5f8f6a', trim: '#f2e2b8', legs: '#6a5240' },
    nadia:   { skin: SK.c, head: 'scarf', hc: '#7cc0b8', robe: 'shirt', c: '#f6f2ea', trim: '#7cc0b8', legs: '#5c7a8c' },
    selma:   { skin: SK.b, hair: '#5a3428', head: 'bun', robe: 'shirt', c: '#d9a35c', trim: '#8a5a34', legs: '#7a6a54', glasses: 1 },
    omar:    { skin: SK.b, hair: '#e6e0dc', head: 'chechia', hc: '#b8394a', robe: 'apron', c: '#7a9cc0', trim: '#fbf6ea', stache: 1, belly: 1 },
    yamina:  { skin: SK.a, head: 'scarf', hc: '#f0a04c', robe: 'dress', c: '#d95f6a', trim: '#ffd9a0', old: 1 },
    seam:    { skin: SK.b, hair: '#3a2630', head: 'bun', robe: 'dress', c: '#6aa890', trim: '#ffe6b0' },
    sailor:  { skin: SK.b, hair: '#f0ece8', head: 'beret', hc: '#3a4a6c', robe: 'shirt', c: '#f4efe6', trim: '#3f5a86', legs: '#3a4a6c', beard: 1 },
    student: { skin: SK.a, hair: '#2f2430', head: 'curls', robe: 'shirt', c: '#7a6ac0', trim: '#ffe08a', legs: '#4a4a6a', glasses: 1 },
    tahar:   { skin: SK.a, hair: '#d6d0cc', head: 'chechia', hc: '#7c2f3c', robe: 'apron', c: '#5a6478', trim: '#8a5a34', beard: 1, glasses: 1, old: 1 },
    nadir:   { skin: SK.b, hair: '#3a2a2a', head: 'short', robe: 'shirt', c: '#f0e6d2', trim: '#c9603c', legs: '#4c4258', beard: 2 },
    wardia:  { skin: SK.a, head: 'kabyle', hc: '#e2553c', robe: 'kabyle', c: '#f7c84a', trim: '#d9402f', old: 1 },
    tiziri:  { skin: SK.a, hair: '#6a4028', head: 'plaits', robe: 'kabyle', c: '#fff2dc', trim: '#e2703c', small: 1 },
    salem:   { skin: SK.d, head: 'turban', hc: '#f7f2e6', robe: 'gandoura', c: '#f4ecd8', trim: '#c9b98c', beard: 1, old: 1 },
    mbarka:  { skin: SK.d, head: 'scarf', hc: '#e07a2c', robe: 'dress', c: '#3f8f8a', trim: '#ffc95c' },
    moussa:  { skin: SK.c, head: 'tagel', hc: '#3f4f9c', robe: 'gandoura', c: '#5a7ac8', trim: '#e8d9a0' },
    dassine: { skin: SK.c, head: 'veil', hc: '#2f3566', robe: 'dress', c: '#3a3f78', trim: '#d9dde8' },
    boy:     { skin: SK.b, hair: '#3a2a2a', head: 'short', robe: 'shirt', c: '#ffd35a', trim: '#ffffff', legs: '#5a78a8', small: 1 },
    singer:  { skin: SK.d, head: 'turban', hc: '#fbf6ea', robe: 'gandoura', c: '#fbf6ea', trim: '#d9cdb0' },
  };
  function body(g, w, o){
    const c = w.c, d = dark(c, 0.24), l = light(c, 0.28), t = w.trim, sit = o.sit, hip = w.belly ? 13 : 11;
    if (w.robe === 'shirt' || w.robe === 'apron' || w.robe === 'coat'){ const p = w.legs || (w.robe === 'coat' ? '#36486c' : '#5a5266'), pd = dark(p, 0.3);
      if (!sit){ B.box(g, p, -7, -15, 6, 13); B.box(g, p, 1, -15, 6, 13); B.box(g, pd, -2, -15, 1, 13); B.box(g, pd, 5, -15, 2, 13); B.box(g, '#4a3038', -9, -3, 8, 3); B.box(g, '#4a3038', 1, -3, 8, 3); B.box(g, '#6a4a50', -8, -3, 5, 1); B.box(g, '#6a4a50', 2, -3, 5, 1); }
      const y0 = w.robe === 'coat' ? -10 : -13; B.poly(g, c, [[-9, -33], [9, -33], [hip, -20], [hip, y0], [-hip, y0], [-hip, -20]]); B.poly(g, d, [[5, -32], [9, -33], [hip, -20], [hip, y0], [6, y0]]); B.poly(g, l, [[-9, -32], [-6, -32], [-8, -14], [-hip + 1, -14]]);
      if (w.robe === 'coat'){ B.box(g, t, 0, -31, 1, 20); for (let i = 0; i < 3; i++){ B.box(g, t, -4, -29 + i * 6, 2, 2); B.box(g, t, 3, -29 + i * 6, 2, 2); } } else if (w.robe === 'apron'){ B.poly(g, t, [[-6, -28], [6, -28], [8, -9], [-8, -9]]); B.poly(g, dark(t, 0.14), [[3, -27], [6, -28], [8, -9], [4, -9]]); B.box(g, dark(t, 0.3), -4, -19, 8, 1); }
      else { B.box(g, t, -9, -15, 18, 2); if (w === LOOK.sailor) for (let i = 0; i < 4; i++) B.box(g, t, -9 - i * 0.4, -30 + i * 4, 18 + i * 0.8, 1); }
    } else {
      const wide = w.robe === 'gandoura' ? 15 : 14; if (!sit) { B.box(g, dark(w.skin[1], 0.1), -7, -4, 5, 4); B.box(g, dark(w.skin[1], 0.1), 2, -4, 5, 4); B.box(g, '#7a4a34', -8, -1, 7, 1); B.box(g, '#7a4a34', 1, -1, 7, 1); }
      const b = sit ? -1 : -4; B.poly(g, c, [[-8, -33], [8, -33], [wide, b], [-wide, b]]); B.poly(g, d, [[4, -32], [8, -33], [wide, b], [7, b]]); B.poly(g, l, [[-8, -32], [-5, -32], [-8, b], [-wide + 2, b]]); for (const [x, y] of [[-3, -16], [2, -12]]) B.box(g, d, x, y, 1, b - y);
      if (w.robe === 'dress'){ B.box(g, t, -wide, b - 3, wide * 2, 1); B.box(g, t, -5, -32, 10, 2); }
      if (w.robe === 'gandoura'){ B.poly(g, t, [[-3, -33], [3, -33], [0, -24]]); B.box(g, t, 0, -26, 1, 6); }
      if (w.robe === 'kabyle'){ for (let i = -5; i <= 5; i++) B.box(g, t, i * 3, -30 + Math.abs(i % 2) * 2, 2, 2); for (const y of [b - 3, b - 9]) for (let x = -wide + 3; x < wide - 2; x += 4) B.box(g, x % 8 ? t : '#3f8f5a', x, y, 2, 2); B.poly(g, '#d9402f', [[-10, -19], [10, -19], [12, b - 1], [-12, b - 1]]); for (let x = -9; x < 11; x += 4){ B.box(g, '#f7c84a', x, -18, 1, b + 17); B.box(g, '#2f2430', x + 2, -18, 1, b + 17); } B.box(g, '#f4efe6', -10, -21, 20, 2); }
    }
    // arms: rest, up (waving), hold (something in front), play (a lute or the imzad)
    const s = w.robe === 'apron' || w.robe === 'coat' || w.robe === 'shirt' ? c : c, arm = (pts, sh) => { B.curve(g, sh ? d : s, pts, 6, 14); const p = pts[pts.length - 1]; B.disc(g, w.skin[sh ? 1 : 0], p[0], p[1], 3); };
    if (o.arm === 'up'){ arm([[-9, -29], [-13, -23], [-11, -17]]); arm([[9, -29], [16, -34], [17, -43]], 1); } else if (o.arm === 'hold'){ arm([[-9, -29], [-12, -22], [-4, -19]]); arm([[9, -29], [12, -22], [4, -19]], 1); }
    else if (o.arm === 'play'){ arm([[-9, -29], [-13, -22], [-8, -17]]); arm([[9, -29], [15, -25], [18, -26]], 1); } else { arm([[-9, -29], [-13, -22], [-12, -15]]); arm([[9, -29], [13, -22], [12, -15]], 1); }
  }
  function head(g, w, o){
    const [s, sh] = w.skin, y = -45, h = w.hc || w.hair, hd = h && dark(h, 0.25), hl = h && light(h, 0.25), hair = w.hair || h;
    // what lies behind the face
    if (w.head === 'curls') for (const [a, b, r] of [[-11, -4, 6], [11, -4, 6], [-12, 3, 5], [12, 3, 5], [-7, -10, 7], [7, -10, 7], [0, -12, 7]]) B.disc(g, a > 0 ? dark(hair, 0.2) : hair, a, y + b, r); if (w.head === 'plaits') for (const k of [-1, 1]) for (let i = 0; i < 5; i++) B.disc(g, i % 2 ? dark(hair, 0.2) : hair, k * (12 + i * 0.4), y + 5 + i * 4, 3); if (w.head === 'bun') B.disc(g, dark(hair, 0.15), 0, y - 14, 6, 5);
    if (w.head === 'scarf' || w.head === 'kabyle' || w.head === 'veil'){ B.disc(g, hd, 0, y - 1, 15, 14); B.poly(g, hd, [[-14, y], [14, y], [11, y + 17], [-11, y + 17]]); if (w.head === 'veil') B.poly(g, h, [[-15, y - 4], [15, y - 4], [15, y + 24], [-15, y + 24]]); }
    B.disc(g, s, 0, y, 12, 11); B.disc(g, sh, 0, y + 6, 9, 4); B.disc(g, s, -1, y + 3, 10, 6); B.disc(g, sh, 12, y + 1, 1, 2); B.disc(g, s, -12, y + 1, 1, 2);
    // the face
    const e = o.look ? 1 : 0; if (o.blink || o.shut) for (const x of [-5, 4]) B.box(g, '#4a2c34', x - 1, y + 1, 4, 1); else for (const x of [-5, 4]){ B.box(g, '#fffaf0', x - 1, y - 2, 4, 4); B.box(g, '#2f1c2c', x + e, y - 2, 2, 4); B.box(g, '#ffffff', x + e, y - 2, 1, 1); }
    B.box(g, hair && w.head !== 'scarf' ? dark(hair, 0.2) : '#5a3a34', -7, y - 5, 5, 1); B.box(g, hair && w.head !== 'scarf' ? dark(hair, 0.2) : '#5a3a34', 3, y - 5, 5, 1); B.box(g, sh, 0, y + 1, 2, 3); g.globalAlpha = 0.45; B.box(g, '#e8705a', -10, y + 3, 4, 2); B.box(g, '#e8705a', 7, y + 3, 4, 2); g.globalAlpha = 1;
    if (w.old){ B.box(g, sh, -9, y + 1, 1, 2); B.box(g, sh, 9, y + 1, 1, 2); } if (w.glasses) for (const x of [-7, 2]){ B.box(g, '#4a3a4a', x, y - 3, 6, 1); B.box(g, '#4a3a4a', x, y + 2, 6, 1); B.box(g, '#4a3a4a', x, y - 3, 1, 6); B.box(g, '#4a3a4a', x + 5, y - 3, 1, 6); }
    if (w.beard){ const b = w.hair || '#ece6e0'; for (const [x, z, r] of [[-7, 7, 4], [7, 7, 4], [0, 10, w.beard === 2 ? 4 : 6], [-4, 9, 5], [4, 9, 5]]) B.disc(g, x > 2 ? dark(b, 0.12) : b, x, y + z, r, r * 0.8); }
    if (w.stache){ B.disc(g, w.hair, -3, y + 5, 4, 1.4); B.disc(g, dark(w.hair, 0.1), 4, y + 5, 4, 1.4); }
    if (o.talk) { B.box(g, '#7a2c34', -2, y + 6, 5, 3); B.box(g, '#e88a7c', -1, y + 8, 3, 1); } else if (o.grave) B.box(g, '#8a4438', -2, y + 7, 5, 1); else { B.box(g, '#8a4438', -2, y + 7, 5, 1); B.box(g, '#8a4438', -3, y + 6, 1, 1); B.box(g, '#8a4438', 3, y + 6, 1, 1); }
    // what is on the head
    if (w.hat) w.hat(g, y); // wild: a helmet (zoo/wild-art.js)
    const cap = (r, top) => { for (let j = 0; j < top; j++){ const q = r * Math.sqrt(1 - (j / (top + 1)) ** 2); B.box(g, j > top - 3 ? hl : h, -q, y - 5 - j, q * 2 + 1, 1); B.box(g, hd, q * 0.45, y - 5 - j, q * 0.55, 1); } };
    if (w.head === 'short' || w.head === 'curls' || w.head === 'plaits' || w.head === 'bun'){ const top = 9; for (let j = 0; j < top; j++){ const q = 13 * Math.sqrt(1 - (j / (top + 1)) ** 2); B.box(g, j > 5 ? light(hair, 0.16) : hair, -q, y - 5 - j, q * 2 + 1, 1); } B.box(g, hair, -13, y - 5, 3, 6); B.box(g, dark(hair, 0.2), 11, y - 5, 3, 6); B.poly(g, hair, [[-12, y - 5], [4, y - 5], [-6, y - 1]]); if (w.head === 'curls') for (const a of [-9, -4, 1, 6, 10]) B.disc(g, a > 4 ? dark(hair, 0.18) : hair, a, y - 7 - (a % 3), 4); }
    if (w.head === 'cap'){ B.box(g, w.hair, -13, y - 3, 3, 5); B.box(g, w.hair, 11, y - 3, 3, 5); cap(14, 9); B.box(g, w.trim, -13, y - 6, 27, 2); B.disc(g, dark(h, 0.4), 0, y - 4, 11, 1.6); B.box(g, w.trim, -1, y - 11, 3, 3); }
    if (w.head === 'chechia'){ B.box(g, w.hair, -13, y - 4, 3, 6); B.box(g, w.hair, 11, y - 4, 3, 6); B.poly(g, h, [[-12, y - 5], [12, y - 5], [10, y - 15], [-10, y - 15]]); B.poly(g, hd, [[5, y - 5], [12, y - 5], [10, y - 15], [4, y - 15]]); B.disc(g, hl, 0, y - 15, 9, 1.6); }
    if (w.head === 'beret'){ B.box(g, w.hair, -13, y - 4, 3, 7); B.box(g, w.hair, 11, y - 4, 3, 7); B.disc(g, h, 1, y - 9, 15, 5); B.disc(g, hl, -3, y - 11, 8, 2); B.box(g, hd, -11, y - 6, 24, 2); }
    if (w.head === 'scarf' || w.head === 'veil'){ for (let j = 0; j < 11; j++){ const q = 14.5 * Math.sqrt(1 - (j / 12) ** 2); B.box(g, j > 7 ? hl : h, -q, y - 5 - j, q * 2 + 1, 1); B.box(g, hd, q * 0.5, y - 5 - j, q * 0.5, 1); } for (const k of [-1, 1]) B.poly(g, k < 0 ? h : hd, [[k * 14, y - 6], [k * 11, y - 6], [k * 10, y + 6], [k * 4, y + 13], [k * 11, y + 14], [k * 15, y + 2]]); if (w.head === 'scarf') B.poly(g, h, [[-5, y + 12], [5, y + 12], [2, y + 17], [-2, y + 17]]); else { B.box(g, w.trim, -9, y - 8, 19, 1); for (const a of [-6, 0, 6]) B.poly(g, w.trim, [[a - 2, y - 7], [a + 2, y - 7], [a, y - 3]]); } }
    if (w.head === 'kabyle'){ for (let j = 0; j < 11; j++){ const q = 14.5 * Math.sqrt(1 - (j / 12) ** 2); B.box(g, j % 5 === 1 ? '#f7c84a' : j % 5 === 3 ? '#2f2430' : h, -q, y - 5 - j, q * 2 + 1, 1); } for (const k of [-1, 1]) B.poly(g, k < 0 ? h : hd, [[k * 14, y - 6], [k * 11, y - 6], [k * 12, y + 8], [k * 15, y + 6]]); for (let x = -12; x < 13; x += 3) B.box(g, x % 2 ? '#f7c84a' : '#f4efe6', x, y - 4, 1, 3); B.box(g, w.hair || '#d6d0cc', -9, y - 6, 6, 1); }
    if (w.head === 'turban'){ for (const [j, q] of [[0, 14], [3, 15], [6, 15], [9, 13], [12, 9]]){ B.disc(g, j % 2 ? h : light(h, 0.3), 0, y - 6 - j, q, 2.6); B.curve(g, dark(h, 0.18), [[-q, y - 5 - j], [0, y - 4 - j + (j % 2)], [q, y - 7 - j]], 1, 24); } B.poly(g, dark(h, 0.1), [[10, y - 6], [14, y - 6], [15, y + 10], [11, y + 12]]); }
    if (w.head === 'tagel'){ for (const [j, q] of [[0, 14], [3, 16], [7, 16], [10, 14], [13, 9]]){ B.disc(g, j % 2 ? h : hl, 0, y - 6 - j, q, 3); B.curve(g, hd, [[-q, y - 5 - j], [0, y - 3 - j], [q, y - 7 - j]], 1, 24); } B.poly(g, h, [[-14, y + 4], [14, y + 4], [12, y + 15], [0, y + 19], [-12, y + 15]]); B.poly(g, hd, [[5, y + 5], [14, y + 4], [12, y + 15], [4, y + 18]]); for (const j of [6, 10]) B.curve(g, hd, [[-13, y + j], [0, y + j + 2], [13, y + j]], 1, 20); }
  }
  const EXTRA = { // what they hold or play
    lute(g){ B.disc(g, '#7a4a2a', -4, -15, 11, 8); B.disc(g, '#c98a4c', -5, -16, 9, 6); B.disc(g, '#4a2c24', -4, -16, 3, 2); B.line(g, '#5a3626', 6, -19, 24, -28, 3); B.line(g, '#f4e6c8', -8, -16, 22, -27, 1); B.box(g, '#5a3626', 22, -32, 4, 5); },
    imzad(g){ B.disc(g, '#8a5a34', -4, -10, 11, 6); B.disc(g, '#f2e2c4', -4, -12, 10, 4); B.box(g, '#8a5a34', -7, -12, 2, 1); B.box(g, '#8a5a34', -1, -12, 2, 1); B.line(g, '#6a4026', 4, -14, 23, -24, 2); B.line(g, '#fffaf0', -8, -13, 21, -24, 1); B.curve(g, '#6a4026', [[-3, -28], [5, -20], [4, -8]], 1, 20); },
    basket(g){ B.disc(g, '#b5803c', 0, -13, 10, 6); B.box(g, '#d9a45c', -10, -18, 21, 5); for (let x = -9; x < 11; x += 3) B.box(g, '#b5803c', x, -17, 1, 4); },
    hammer(g){ B.line(g, '#8a5a34', 12, -16, 18, -26, 2); B.box(g, '#6a7288', 14, -31, 9, 5); B.box(g, '#a4acc0', 14, -31, 9, 1); },
    comb(g){ B.line(g, '#a8743c', 13, -14, 17, -30, 2); B.box(g, '#d95f4a', 11, -36, 12, 3); for (let i = 0; i < 4; i++) B.box(g, '#d95f4a', 11 + i * 3, -42, 1, 6); },
    glass(g){ B.box(g, '#f2a83c', -2, -20, 5, 5); B.box(g, '#fff0c8', -2, -22, 5, 2); B.box(g, '#ffffff', -2, -22, 1, 7); },
  };
  A.person = function (g, who, x, y, o = {}){
    const w = LOOK[who]; if (!w) return; const t = o.t || 0, blink = !o.shut && (t + (who.length * 1.7)) % 3.7 < 0.13, talk = o.talk && Math.floor(t * 7) % 2 === 0, key = ['p', who, o.arm || '', o.hold || '', blink, talk, !!o.sit, !!o.shut, !!o.grave].join(), s = w.small ? 1 : 0;
    const c = A.sprite(key, 76, 84, 36, 80, q => { if (s){ q.save(); q.translate(0, 9); } body(q, w, o); if (s){ q.restore(); B.box(q, 'rgba(0,0,0,0)', 0, 0, 0, 0); } q.save(); if (s) q.translate(0, 9); if (o.hold && EXTRA[o.hold]) { EXTRA[o.hold](q); } head(q, w, { blink, talk, shut: o.shut, grave: o.grave }); q.restore(); if (s) q.clearRect(-36, 0, 76, 4); });
    const up = o.sit ? 0 : !o.still && Math.sin(t * 2.2 + who.length) > 0.4 ? 1 : 0; if (!o.noshade) A.shade(g, x, y, 14); A.lay(g, c, x, y + up * 0, o.flip); };
  A.shade = (g, x, y, r) => { g.save(); g.globalAlpha = 0.18; B.disc(g, '#2a1838', x, y, r, Math.max(1, r * 0.2)); g.restore(); };

  // ---------- the animals and the keeper ----------
  let fresh = 0; const last = new Map(); A.begin = () => { fresh = 0; };
  const GRID = [56, 64, 72];
  A.pet = function (g, a, x, y, o = {}){
    const HD = root.ZooHD, N = GRID[a.stage] || 64, side = o.side != null, opt = { grid: N, mood: o.mood || 'happy', pose: side ? 'side' : o.pose || 'front', frame: side ? Math.floor(o.side) % 8 : 0, blink: !!o.blink && !side, plain: true }, id = a.id + (side ? 's' : 'f'); let c = null;
    if (HD.has && !HD.has(a.genes, a.stage, 0, opt) && fresh && last.has(id)) c = last.get(id); else { if (HD.has && !HD.has(a.genes, a.stage, 0, opt)) fresh++; c = HD.canvas(a.genes, a.stage, 0, opt); last.set(id, c); if (last.size > 80) last.clear(); }
    if (!c) return; const foot = R(N * 0.93); if (!o.noshade) A.shade(g, x, y, N * 0.26); x = R(x); y = R(y) - R(o.hop || 0);
    g.save(); g.imageSmoothingEnabled = false; g.translate(x, y); if (o.flip) g.scale(-1, 1); g.drawImage(c, -N / 2, -foot, N, N); g.restore(); };
  A.keeper = function (g, x, y, o = {}){ if (!root.ZooKeeper) return; if (!o.noshade) A.shade(g, x, y, 13); g.save(); g.translate(R(x), R(y)); g.scale(2, 2); g.imageSmoothingEnabled = false; root.ZooKeeper.draw(g, 0, 0, Object.assign({ dir: 'down', moving: false, step: 0 }, o)); g.restore(); };

  // ---------- goods, on a table or in a basket: about 18 dots ----------
  const GOOD = {
    bread(g){ B.disc(g, '#b5723c', 0, 0, 9, 5); B.disc(g, '#e0a25c', 0, -1, 8, 4); for (const x of [-4, 0, 4]) B.line(g, '#f7d9a0', x - 1, -3, x + 1, 0, 1); },
    lemons(g){ for (const [x, y] of [[-4, 1], [4, 1], [0, -4]]){ B.disc(g, '#d9a41c', x, y, 4, 3); B.disc(g, '#ffdc4a', x - 1, y - 1, 3, 2); } B.box(g, '#5fa04a', 1, -8, 4, 2); },
    mint(g){ B.line(g, '#4a8a4a', 0, 6, 0, -4, 2); for (const [x, y] of [[-4, -1], [4, -1], [-5, -5], [5, -5], [0, -7], [-3, 3], [3, 3]]) B.disc(g, y < -3 ? '#8fd67a' : '#5fb45a', x, y, 3, 2); B.box(g, '#e0555f', -2, 4, 5, 2); },
    oil(g){ B.box(g, '#8a7a2a', -4, -5, 8, 12); B.box(g, '#d9c23c', -3, -4, 4, 10); B.box(g, '#f7ec94', -3, -4, 1, 8); B.box(g, '#8a5a34', -1, -9, 3, 4); },
    thread(g){ for (const [x, c] of [[-5, '#e0555f'], [3, '#4a8ac0']]){ B.box(g, '#d9b48a', x - 3, -6, 7, 2); B.box(g, '#d9b48a', x - 3, 4, 7, 2); B.box(g, c, x - 2, -4, 5, 8); B.box(g, light(c, 0.4), x - 2, -2, 5, 1); B.box(g, light(c, 0.4), x - 2, 1, 5, 1); } },
    letter(g){ B.box(g, '#fffaf0', -8, -5, 17, 11); B.line(g, '#c9b8a8', -8, -5, 0, 1, 1); B.line(g, '#c9b8a8', 8, -5, 0, 1, 1); B.disc(g, '#e0555f', 0, 1, 2, 2); },
    eggs(g){ for (const x of [-5, 0, 5]){ B.disc(g, '#e6cdb0', x, 0, 3, 4); B.disc(g, '#fff6e6', x - 1, -1, 2, 3); } B.box(g, '#b5803c', -9, 3, 19, 3); },
    coffee(g){ B.poly(g, '#c97a34', [[-3, -8], [3, -8], [7, 6], [-7, 6]]); B.poly(g, '#eaa85c', [[-2, -7], [0, -7], [-2, 5], [-6, 5]]); B.line(g, '#6a4030', 5, -5, 12, -8, 2); },
    kite(g){ B.poly(g, '#e0555f', [[0, -9], [7, -1], [0, 8], [-7, -1]]); B.poly(g, '#ffd35a', [[0, -9], [7, -1], [0, -1]]); B.poly(g, '#4aa0c0', [[0, 8], [-7, -1], [0, -1]]); B.box(g, '#fffaf0', 3, 1, 3, 3); },
    soup(g){ B.disc(g, '#a85a34', 0, 1, 9, 5); B.disc(g, '#f0a04c', 0, -2, 8, 2); B.box(g, '#8fd67a', -3, -3, 2, 1); B.box(g, '#8fd67a', 3, -2, 2, 1); B.box(g, '#f7e6c8', -5, 1, 10, 1); },
    jasmine(g){ for (const [x, y] of [[-5, 1], [5, 1], [0, -5], [0, 4]]){ B.disc(g, '#5fa04a', x, y + 2, 3, 2); B.disc(g, '#ffffff', x, y - 1, 3, 2); B.box(g, '#ffe08a', x, y - 1, 1, 1); } },
    socks(g){ for (const x of [-6, 2]){ B.box(g, '#e07a4c', x, -7, 5, 9); B.box(g, '#e07a4c', x, 1, 8, 4); B.box(g, '#fff0d8', x, -7, 5, 2); B.box(g, '#fff0d8', x, -2, 5, 1); } },
    dates(g){ for (const [x, y] of [[-5, 1], [0, 2], [5, 1], [-2, -3], [3, -3]]){ B.disc(g, '#7a3c20', x, y, 3, 2); B.box(g, '#c9743c', x - 1, y - 1, 2, 1); } },
    sfenj(g){ B.disc(g, '#b5642c', 0, 0, 9, 6); B.disc(g, '#eda654', 0, -1, 8, 5); B.disc(g, '#8a4a20', 0, 0, 3, 2); for (const [x, y] of [[-5, -3], [4, -4], [6, 0], [-6, 1]]) B.box(g, '#fffaf0', x, y, 1, 1); },
    djouzia(g){ B.poly(g, '#d9b48a', [[-8, 2], [0, 6], [9, 2], [9, -2], [0, 2], [-8, -2]]); B.poly(g, '#fff0d4', [[-8, -2], [0, 2], [9, -2], [0, -6]]); for (const [x, y] of [[-3, -2], [3, -2], [0, -4], [0, 0]]) B.box(g, '#9a6234', x, y, 2, 1); },
  };
  A.GOODS = Object.keys(GOOD); const TREAT = { Sfenj: 'sfenj', Djouzia: 'djouzia', 'Bread and new oil': 'bread', Dates: 'dates', Taguella: 'bread' }; A.treat = n => TREAT[n] || 'bread';
  A.good = (g, id, x, y) => { const c = A.sprite('g' + id, 26, 24, 13, 13, GOOD[id]); A.lay(g, c, x, y); };

  // ---------- what flies, stands and rolls ----------
  const THING = {
    gull: [26, 14, 13, 7, 3, (g, f) => { const u = [-4, 0, 3][f]; B.disc(g, '#fffdf6', 0, 0, 5, 2); B.poly(g, '#eef0f4', [[-2, 0], [2, 0], [-9, u], [-10, u + 1]]); B.poly(g, '#ffffff', [[-2, 0], [2, 0], [9, u], [10, u + 1]]); B.box(g, '#4a4a5a', -11, u, 2, 1); B.box(g, '#4a4a5a', 10, u, 2, 1); B.box(g, '#f0a040', 5, 0, 3, 1); }],
    stork: [40, 30, 20, 15, 3, (g, f) => { const u = [-10, -1, 7][f]; B.disc(g, '#fffdf6', 0, 0, 7, 3); B.poly(g, '#fffdf6', [[-4, 0], [4, 0], [1, u], [-8, u]]); B.poly(g, '#2f2838', [[1, u], [-8, u], [-9, u * 0.6], [-4, u * 0.5]]); B.line(g, '#fffdf6', 6, 0, 12, -2, 2); B.line(g, '#e2553c', 13, -2, 18, -1, 1); B.line(g, '#e2553c', -7, 1, -15, 3, 1); }],
    storkstand: [26, 44, 12, 42, 2, (g, f) => { B.line(g, '#e2553c', 0, 0, 0, -14, 1); if (!f) B.line(g, '#e2553c', 3, 0, 3, -14, 1); B.disc(g, '#fffdf6', 0, -19, 7, 5); B.poly(g, '#2f2838', [[-8, -20], [0, -17], [-9, -13]]); B.line(g, '#fffdf6', 5, -21, 6, -32, 3); B.disc(g, '#fffdf6', 6, -34, 3, 3); B.box(g, '#2f2838', 7, -35, 1, 1); B.line(g, '#e2553c', 9, -34, f ? 11 : 13, f ? -26 : -32, 1); }],
    cat: [32, 26, 14, 24, 3, (g, f) => { const c = '#e8974c', d = '#c9743c'; B.disc(g, c, 0, -6, 8, 6); B.disc(g, d, 3, -4, 5, 4); B.disc(g, c, -4, -14, 6, 5); B.poly(g, c, [[-10, -16], [-8, -21], [-5, -18]]); B.poly(g, c, [[-3, -18], [0, -21], [1, -16]]); if (f === 1){ B.box(g, '#4a2c34', -8, -14, 3, 1); B.box(g, '#4a2c34', -3, -14, 3, 1); } else { B.box(g, '#3a5a2a', -7, -15, 2, 2); B.box(g, '#3a5a2a', -2, -15, 2, 2); } B.box(g, '#e8705a', -5, -12, 2, 1); B.curve(g, d, [[7, -4], [13, -5], [14, f === 2 ? -14 : -9]], 3, 14); B.box(g, '#fff0dc', -7, -1, 4, 1); B.box(g, '#fff0dc', 0, -1, 4, 1); }],
    donkey: [62, 52, 28, 50, 2, (g, f) => { const c = '#9a8a86', d = '#7a6a6c'; for (const x of [-15, -9, 8, 14]) B.box(g, x % 2 ? d : c, x, -16, 4, 16); B.disc(g, c, 0, -23, 19, 9); B.disc(g, '#cfc2b8', 0, -17, 14, 4); B.poly(g, c, [[12, -28], [20, -40], [26, -38], [18, -20]]); B.disc(g, c, 24, -39, 7, 5); B.disc(g, '#e6dcd2', 28, -37, 4, 3); B.poly(g, d, [[19, -43], [f ? 13 : 17, -52], [22, -44]]); B.poly(g, c, [[22, -43], [24, -53], [26, -43]]); B.box(g, '#2a1c28', 25, -41, 2, 2); B.box(g, '#a85a34', -12, -34, 22, 7); B.box(g, '#d9a45c', -13, -30, 9, 12); B.box(g, '#d9a45c', 2, -30, 9, 12); B.box(g, '#b5803c', -13, -26, 9, 1); B.box(g, '#b5803c', 2, -26, 9, 1); B.line(g, d, -19, -24, -22, -13, 1); }],
    goat: [44, 40, 20, 38, 2, (g, f) => { for (const x of [-11, -6, 6, 10]) B.box(g, '#d8ccc0', x, -12, 3, 12); B.disc(g, '#f7f0e4', 0, -17, 14, 7); B.disc(g, '#5a4440', 5, -18, 6, 5); B.poly(g, '#f7f0e4', [[9, -20], [14, -29], [19, -28], [14, -14]]); B.disc(g, '#f7f0e4', 16, -27, 5, 4); B.box(g, '#2a1c28', 17, -29, 2, 1); B.line(g, '#8a7a6a', 13, -31, 9, -36, 2); B.box(g, '#d8ccc0', 18, -23, 1, 4); B.box(g, '#d8ccc0', 9, f ? -27 : -29, 4, 2); }],
    sheep: [24, 18, 12, 16, 2, (g, f) => { for (const x of [-6, 4]) B.box(g, '#4a3a40', x, -4, 2, 4); B.disc(g, '#f7f0e0', 0, -8, 8, 5); B.disc(g, '#ffffff', -2, -10, 5, 3); B.disc(g, '#4a3a40', 8, f ? -5 : -9, 3, 2); }],
    aoudad: [40, 40, 18, 38, 1, g => { for (const x of [-10, -5, 6, 10]) B.box(g, '#a87a4c', x, -13, 3, 13); B.disc(g, '#c9985f', 0, -18, 14, 7); B.poly(g, '#c9985f', [[8, -20], [12, -30], [18, -28], [14, -12]]); B.box(g, '#e6c48c', 11, -18, 3, 12); B.disc(g, '#c9985f', 16, -29, 5, 3); B.curve(g, '#7a5a3a', [[14, -31], [8, -38], [1, -34], [4, -28]], 3, 18); B.box(g, '#2a1c28', 17, -30, 1, 1); }],
    dove: [18, 14, 9, 12, 2, (g, f) => { B.disc(g, '#c9b0b8', 0, -5, 6, 3); B.poly(g, '#a88a98', [[-5, -6], [-11, -4], [-5, -3]]); B.disc(g, '#dcc6cc', 5, f ? -3 : -9, 3, 2); B.box(g, '#2a1c28', 6, f ? -3 : -10, 1, 1); B.box(g, '#e2703c', 0, -2, 1, 2); }],
    camel: [58, 52, 26, 50, 2, (g, f) => { const c = '#d9ac6c', d = '#b5884c'; for (const [i, x] of [-14, -8, 8, 13].entries()) B.box(g, i % 2 ? d : c, x + (f ? (i % 2 ? 1 : -1) : 0), -20, 3, 20); B.disc(g, c, 0, -25, 17, 7); B.poly(g, c, [[-9, -28], [-1, -40], [8, -28]]); B.curve(g, c, [[14, -26], [21, -24], [22, -40]], 5, 18); B.disc(g, c, 25, -41, 5, 3); B.box(g, '#2a1c28', 25, -43, 2, 1); B.line(g, d, -17, -26, -19, -16, 1); }],
    ship: [54, 26, 27, 22, 1, g => { B.poly(g, '#c9405a', [[-24, -5], [24, -5], [19, 2], [-20, 2]]); B.box(g, '#f4efe6', -14, -12, 22, 7); B.box(g, '#fffaf0', -10, -16, 13, 4); B.box(g, '#4a7ab0', -8, -10, 14, 2); B.box(g, '#ffd35a', 0, -21, 5, 5); }],
    boat: [20, 22, 10, 19, 1, g => { B.poly(g, '#4a8ac0', [[-8, -3], [8, -3], [5, 1], [-6, 1]]); B.poly(g, '#fffaf0', [[0, -17], [0, -4], [8, -4]]); B.box(g, '#8a5a34', -1, -17, 1, 14); }],
    // the train, facing right; the engine and its three open wagons
    engine: [104, 74, 40, 70, 2, (g, f) => { const c = '#f7809f', d = '#d9627f', l = '#ffb3c6'; B.box(g, '#5c6b98', -36, -16, 74, 8); B.box(g, '#7f8fc0', -36, -16, 74, 2); B.box(g, c, -8, -36, 40, 20); B.disc(g, c, 32, -26, 8, 10); B.box(g, l, -8, -34, 42, 4); B.box(g, d, -8, -21, 44, 5); for (const x of [2, 18]) B.box(g, '#ffd35a', x, -36, 2, 20); B.box(g, '#5c6b98', 22, -52, 9, 16); B.box(g, '#7f8fc0', 20, -54, 13, 4); B.disc(g, '#ffd35a', 8, -38, 5, 4); B.box(g, c, -34, -52, 26, 36); B.box(g, d, -14, -52, 6, 36); B.box(g, '#cfefff', -30, -47, 15, 14); B.box(g, '#5c6b98', -38, -57, 34, 6); B.box(g, '#7f8fc0', -38, -57, 34, 2); B.disc(g, '#fff6c8', 41, -29, 3, 4); for (const [x, r] of [[-24, 9], [0, 9], [24, 9]]){ B.disc(g, '#374468', x, -8, r, r); B.disc(g, '#7f8fc0', x, -8, r - 3, r - 3); B.disc(g, '#fff0d8', x, -8, 2, 2); const a = f ? 0.8 : 0; B.line(g, '#374468', x - Math.cos(a) * 6, -8 - Math.sin(a) * 6, x + Math.cos(a) * 6, -8 + Math.sin(a) * 6, 1); } B.box(g, '#d5dbea', -24, f ? -10 : -6, 50, 2); }],
    wagon: [90, 74, 45, 70, 2, (g, f) => { B.box(g, '#5c6b98', -42, -14, 84, 5); B.box(g, '#8fd0ee', -40, -36, 80, 22); B.box(g, '#bfe8f8', -40, -36, 80, 3); B.box(g, '#6ab0d0', -40, -18, 80, 4); for (const x of [-38, -13, 11, 36]) B.box(g, '#5c6b98', x, -58, 3, 24); B.box(g, '#5c6b98', -44, -63, 88, 6); B.box(g, '#7f8fc0', -44, -63, 88, 2); for (let i = 0; i < 11; i++) B.poly(g, i % 2 ? '#fffaf0' : '#f7809f', [[-44 + i * 8, -57], [-36 + i * 8, -57], [-40 + i * 8, -52]]); for (const x of [-26, 26]){ B.disc(g, '#374468', x, -8, 8, 8); B.disc(g, '#7f8fc0', x, -8, 5, 5); B.disc(g, '#fff0d8', x, -8, 2, 2); B.line(g, '#374468', x - (f ? 0 : 5), -8 - (f ? 5 : 0), x + (f ? 0 : 5), -8 + (f ? 5 : 0), 1); } }],
    sign: [34, 52, 17, 50, 1, g => { B.box(g, '#8a5a34', -2, -34, 4, 34); B.box(g, '#fffaf0', -15, -48, 30, 16); B.box(g, '#4a8ac0', -15, -48, 30, 2); B.box(g, '#4a8ac0', -15, -34, 30, 2); }],
    lamp: [20, 64, 10, 62, 1, g => { B.box(g, '#4a4458', -1, -44, 3, 44); B.box(g, '#4a4458', -4, -3, 9, 3); B.box(g, '#4a4458', -5, -58, 11, 2); B.box(g, '#ffe9a0', -4, -56, 9, 10); B.box(g, '#fffbe0', -2, -54, 3, 6); B.box(g, '#4a4458', -5, -46, 11, 2); }],
  };
  A.thing = function (g, name, x, y, t = 0, o = {}){ const [w, h, ax, ay, n, f] = THING[name], k = o.f != null ? o.f : n > 1 ? Math.floor(t * (o.rate || 6)) % n : 0; A.lay(g, A.sprite('t' + name + k, w, h, ax, ay, q => f(q, k)), x, y, o.flip); };
  A.THINGS = Object.keys(THING);
  // a small speech bubble or mark over somebody who has something to say
  A.mark = function (g, x, y, t){ const up = Math.sin(t * 3) > 0 ? 1 : 0; A.lay(g, A.sprite('mark', 20, 22, 10, 20, q => { B.disc(q, '#fffaf0', 0, -11, 7, 6); B.poly(q, '#fffaf0', [[-3, -6], [3, -6], [0, 0]]); for (const a of [-4, -1, 2]) B.box(q, '#d95f7a', a, -12, 2, 2); }), x, y - up); };
  A.smoke = function (g, x, y, t, n = 4){ for (let i = 0; i < n; i++){ const p = (t * 0.28 + i / n) % 1; g.globalAlpha = 0.42 * (1 - p); B.disc(g, '#fffaf4', x + Math.sin(p * 5 + i * 2) * 4 + p * 7, y - p * 34, 2 + p * 6); } g.globalAlpha = 1; };

  // ---------- what comes home: for the house (zoo/build-art.js) ----------
  // the marks of her tray, drawn in a circle of radius r; g is any context, unit: how large one dot of the drawing is
  A.trayMarks = function (put, marks, r){ for (const [tool, far, way] of marks || []) for (let k = 0; k < 8; k++) for (const s of way > 3 && way < 97 ? [1, -1] : [1]){ const a = (k + s * way / 200) * TAU / 8, d = far / 100 * r; put(tool, Math.cos(a) * d, Math.sin(a) * d, a, k); } };
  const PLAIN = [[0, 22, 0], [1, 48, 0], [2, 74, 50], [3, 88, 0], [0, 62, 24]];
  if (root.ZooBuildArt && root.ZooBuildArt.more) root.ZooBuildArt.more(({ D, WALL, P, tone, hsl, WOOD, LEAF }) => {
    const COP = [22, 62, 56], line = (g, c, w, ...p) => P.line(g, c, w, ...p);
    WALL['trains-basket'] = (g, w, h) => { P.dot(g, 8, 1.6, 1.2, '#6a4a3a'); line(g, '#b5803c', 0.7, [8, 1.6], [8, 17]); line(g, '#b5803c', 0.6, [8, 14], [3, 20]); line(g, '#b5803c', 0.6, [8, 14], [13, 20]); P.oval(g, 5, 19, 2.6, 2.2, [50, 90, 62]); P.oval(g, 9.6, 18.4, 2.6, 2.4, [50, 90, 62]); P.leaf(g, 12, 20, 5, 1.6, 0.5, LEAF); P.plate(g, 2, 19.4, 12, 8.6, 3, [34, 56, 58]); for (let i = 0; i < 4; i++) line(g, '#a8702c', 0.4, [2.6, 21.4 + i * 1.8], [13.4, 21.4 + i * 1.8]); for (let i = 0; i < 5; i++) line(g, '#a8702c', 0.35, [3.6 + i * 2.2, 20], [3.6 + i * 2.2, 27.6]); };
    WALL['trains-tray'] = (g, w, h) => { const t = tone(COP), marks = root.ZooTrains && root.ZooTrains.tray ? root.ZooTrains.tray() : null; P.oval(g, w / 2, h / 2, 14.2, 14.2, COP); g.strokeStyle = t.line; g.lineWidth = 0.4; for (const r of [12.4, 13.2]){ g.beginPath(); g.arc(w / 2, h / 2, r, 0, TAU); g.stroke(); }
      A.trayMarks((tool, x, y, a) => { g.save(); g.translate(w / 2 + x, h / 2 + y); g.rotate(a); g.fillStyle = t.line; g.beginPath(); if (tool === 0) g.arc(0, 0, 0.6, 0, TAU); else if (tool === 1) g.ellipse(0, 0, 1.5, 0.6, 0, 0, TAU); else if (tool === 2){ for (let i = 0; i < 10; i++){ const q = i % 2 ? 0.55 : 1.4; g.lineTo(Math.cos(i * TAU / 10) * q, Math.sin(i * TAU / 10) * q); } } else { g.arc(0, 0, 1.4, -1.3, 1.3); g.arc(-0.7, 0, 1.4, 1, -1, true); } g.fill(); g.restore(); }, marks || PLAIN, 11.4); P.shine(g, w / 2 - 5, h / 2 - 7, 4, 1.4, 0.5, -0.6); };
    WALL['trains-sketch'] = (g, w, h) => { P.plate(g, 1.4, 1.2, w - 2.8, h - 3, 0.6, [40, 46, 84]); g.strokeStyle = g.fillStyle = '#a8502c'; g.lineWidth = 0.8; g.lineCap = 'round'; const cow = (x, y, s) => { g.beginPath(); g.ellipse(x, y, 3.4 * s, 1.7 * s, 0, 0, TAU); g.fill(); for (const d of [-2.4, -1.4, 1.4, 2.4]) line(g, '#a8502c', 0.6, [x + d * s, y], [x + d * s, y + 3.6 * s]); P.dot(g, x + 4 * s, y - 1 * s, 1 * s, '#a8502c'); line(g, '#a8502c', 0.5, [x + 4 * s, y - 1.6 * s], [x + 3 * s, y - 4 * s]); line(g, '#a8502c', 0.5, [x + 4.4 * s, y - 1.6 * s], [x + 6 * s, y - 3.8 * s]); }; cow(8, 7.4, 1); cow(16, 9.4, 0.6); for (const x of [22, 26]){ P.dot(g, x, 4.2, 1, '#a8502c'); line(g, '#a8502c', 0.8, [x, 5], [x, 8.6]); line(g, '#a8502c', 0.6, [x, 8.4], [x - 1.4, 11.4]); line(g, '#a8502c', 0.6, [x, 8.4], [x + 1.6, 11.2]); line(g, '#a8502c', 0.6, [x - 2, 7.6], [x, 5.8], [x + 2, 4.6]); } P.dot(g, 3, 2.6, 0.6, '#c94a4a'); P.dot(g, w - 3, 2.6, 0.6, '#c94a4a'); };
    D['trains-jasmine'] = b => { b.post(8, 9.4, 0, 3.4, 6, [210, 58, 58], { r2: 4.4, topc: [24, 38, 34] }); b.pic(8, 9.4, 6, g => { for (const [x, y, r] of [[-3, -4, 4], [3, -4.4, 4], [0, -8, 4.6], [-2.6, -11, 3], [3, -11.4, 3]]) P.oval(g, x, y, r, r * 0.86, LEAF); for (const [x, y] of [[-4.4, -4], [3.8, -3.6], [0, -7], [-2.8, -10.4], [3, -11.4], [1, -13], [5, -7.2], [-5, -8]]) P.flower(g, x, y, 1.5, '#ffffff', '#ffe08a'); }); };
    D['trains-jar'] = b => { b.pic(8, 11.4, 0, g => { const c = [16, 62, 52], t = tone(c); for (const s of [-1, 1]){ g.strokeStyle = t.line; g.lineWidth = 1.7; g.beginPath(); g.arc(s * 4.6, -11, 2.6, 0, TAU); g.stroke(); g.strokeStyle = t.a; g.lineWidth = 0.9; g.stroke(); } P.oval(g, 0, -6, 6, 6, c); P.plate(g, -2.6, -15, 5.2, 5, 1, c); P.plate(g, -3.4, -16, 6.8, 1.6, 0.7, c); g.strokeStyle = '#3a2028'; g.lineWidth = 0.6; for (const y of [-8.6, -3.6]){ g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-5.2 + i * 1.3, y + (i % 2 ? -1.2 : 0.8)); g.stroke(); } line(g, '#fff0d8', 0.6, [-5.6, -6], [5.6, -6]); line(g, '#3a2028', 0.5, [-2.4, -12.4], [2.4, -12.4]); }); };
    D['trains-lamp'] = (b, c, o) => { b.pic(8, 10.6, 0, g => { const k = [14, 60, 50], t = tone(k); if (!o.off){ g.fillStyle = 'rgba(255,214,130,0.3)'; g.beginPath(); g.arc(0, -6, 8, 0, TAU); g.fill(); } P.poly(g, [[-5.4, 0], [-4.4, -9], [-3, -9], [-2.6, -12], [-1.4, -9.4], [0, -13.4], [1.4, -9.4], [2.6, -12], [3, -9], [4.4, -9], [5.4, 0]], t.a, t.line); g.fillStyle = o.off ? t.dk : '#ffe08a'; for (const [x, y] of [[0, -7], [-2.4, -4.6], [2.4, -4.6], [0, -2.4]]){ g.beginPath(); g.moveTo(x, y - 1.6); g.lineTo(x + 1.1, y); g.lineTo(x, y + 1.4); g.lineTo(x - 1.1, y); g.fill(); } }); };
    D['trains-stone'] = (b, c, o) => { b.pic(8, 11, 0, g => { if (!o.off){ g.fillStyle = 'rgba(255,190,110,0.28)'; g.beginPath(); g.ellipse(0, -3.4, 8.4, 6.4, 0, 0, TAU); g.fill(); } P.oval(g, 0, -3.6, 6, 4.4, o.off ? [22, 26, 58] : [28, 74, 64]); P.oval(g, 3.8, -1.4, 2.8, 2, o.off ? [22, 22, 50] : [22, 62, 58]); P.shine(g, -2, -5.4, 2.2, 1, 0.5); line(g, '#a8502c', 0.5, [-3, -3], [-1.4, -4], [0.4, -3], [2, -4]); }); };
  });
  root.ZooTrainArt = A;
})(typeof self !== 'undefined' ? self : this);
