// The faces of the animals (zoo/hd.js): what each feeling does to the eyes, brows, mouth or beak, ears, arms, wings, trunk and
// tail, and the small marks round the head. Everything here is set dot by dot. Loaded after hd-parts.js, before hd.js.
//   eyes    open shut arc half low star wet, and: wide (white all round) slit dull squeeze swirl wink uneven down
//   slant   above 0: the lids fall inward (anger); below 0: outward (sorrow). look: [across, down], -1 to 1. pin: a tiny pupil
//   brow    its tilt (up on the inside above 0), lift: how high, brow2: the other brow
//   mouth   smile open o tiny frown lick wavy, and: beam yell grit smirk flat skew pout tongue pant yawn tremble quiver
//   ear, ear2  1 hangs, -1 is up. dn: the head hangs (or is held high, below 0). arms: up cheeks cover chin hips droop hug belly clasp wave
//   tears   1 one, 2 brimming, 3 streams. sweat, bags, gloom, flush: [h, s, l], pale: [h, s, l] over the brow
//   mark    what floats beside the head (MARKS). It is left out for {plain: true}; ZooHD.mark draws it by itself, moving
(function (root){
  'use strict';
  const H = root.ZooHDParts, { cl, hsl } = H, M = H.MOODS, R = Math.round;
  const RED = [354, 88, 66], GREEN = [98, 46, 56], ICE = [208, 78, 74];
  // the first sixteen, with more in them than they had
  const more = { happy: {}, love: {}, excited: { arms: 'up', tail: 0.2, trunk: 1, mouth: 'beam' }, sleepy: { lift: 0.4, dn: 0.08, mark: 'zz' }, sad: { slant: -0.5, dn: 0.12, tail: -0.25, trunk: -1, brow: 0.8 }, hungry: { arms: 'belly', brow: 0.6 },
    sick: { slant: -0.3, flush: GREEN, blush: 1, arms: 'belly', dn: 0.1, tail: -0.25, trunk: -1 }, shy: { eyes: 'wide', slant: -0.45, arms: 'clasp', look: [-0.8, 0.8], brow: 0.7, dn: 0.1 }, sulky: { eyes: 'half', mouth: 'pout', brow: -0.6, brow2: -0.6, arms: 'hug', dn: 0.05 }, giggle: { arms: 'cover' },
    scared: { eyes: 'wide', pin: 1, mouth: 'quiver', brow: 1, lift: 0.7, ear: 0.9, arms: 'hug', dn: 0.12, tail: -0.35, trunk: -1, gloom: 1 }, mean: { slant: 0.75, brow: -1, arms: 'hips' }, smug: { mouth: 'smirk', brow: -0.5, brow2: 0.35, lift: 0.2, arms: 'hips', dn: -0.05 },
    worried: { brow: 1, lift: 0.5, sweat: 1, arms: 'clasp', slant: -0.3 }, calm: {} };
  for (const k in more) Object.assign(M[k], more[k]);
  const add = {
    // bright
    joyful: { eyes: 'arc', mouth: 'beam', ear: -0.4, blush: 1.4, arms: 'up', dn: -0.06, tail: 0.3, trunk: 1, mark: 'spark' },
    proud: { eyes: 'shut', mouth: 'smirk', ear: -0.25, blush: 1.2, brow: -0.15, lift: 0.7, arms: 'hips', dn: -0.12, tail: 0.3, trunk: 1, mark: 'shine' },
    playful: { eyes: 'wink', mouth: 'tongue', ear: -0.3, ear2: 0.35, blush: 1.2, arms: 'wave', tilt: 1, tail: 0.3, mark: 'note' },
    curious: { eyes: 'wide', look: [0.5, -0.5], mouth: 'tiny', ear: -0.35, ear2: 0.5, brow: 0.1, lift: 0.9, arms: 'chin', tilt: 1, fw: 0.05, mark: 'ask' },
    surprised: { eyes: 'wide', mouth: 'o', ear: -0.45, lift: 1.3, brow: 0.2, arms: 'cheeks', dn: -0.05, tail: 0.3, trunk: 1, mark: 'bang' },
    touched: { eyes: 'wet', mouth: 'tremble', up: 1, ear: 0.25, brow: 0.7, blush: 1.7, tears: 2, arms: 'clasp', mark: 'heart' },
    hopeful: { eyes: 'open', big: 1, mouth: 'smile', ear: -0.2, brow: 0.6, lift: 0.5, blush: 1.2, arms: 'clasp', dn: -0.05, mark: 'star' },
    relieved: { eyes: 'shut', mouth: 'open', ear: 0.25, brow: 0.7, lift: 0.3, blush: 1, sweat: 1, arms: 'droop', dn: 0.05, mark: 'puff' },
    determined: { eyes: 'open', slant: 0.55, mouth: 'smirk', ear: -0.1, brow: -1, blush: 0.5, arms: 'hips', dn: -0.04, tail: 0.25, mark: 'flame' },
    // dark
    lonely: { eyes: 'wet', slant: -0.4, look: [-0.7, 0.6], mouth: 'tiny', ear: 0.85, brow: 0.8, blush: 0.5, arms: 'hug', dn: 0.18, tail: -0.35, trunk: -1, mark: 'nobody' },
    crying: { eyes: 'shut', mouth: 'yell', ear: 0.9, brow: 1, lift: 0.2, blush: 1.5, tears: 3, arms: 'droop', dn: 0.02, tail: -0.35, trunk: -1 },
    jealous: { eyes: 'slit', look: [0.9, 0], mouth: 'pout', ear: 0.35, brow: -0.7, blush: 0.2, arms: 'hug', flush: [128, 42, 58], mark: 'greenheart' },
    angry: { eyes: 'open', slant: 0.85, mouth: 'grit', ear: 0.55, brow: -1.25, blush: 1, flush: RED, arms: 'hips', dn: 0.03, tail: 0.3, trunk: 1, mark: 'vein' },
    annoyed: { eyes: 'half', look: [0.8, -0.2], mouth: 'skew', ear: 0.3, brow: -0.5, brow2: 0.2, blush: 0.2, arms: 'hips', mark: 'huff' },
    disgusted: { eyes: 'slit', slant: 0.3, mouth: 'blegh', ear: 0.5, brow: -0.7, brow2: 0.5, blush: 0.3, flush: GREEN, dn: -0.03, fw: -0.12, mark: 'stink' },
    bored: { eyes: 'half', look: [0.4, -0.8], mouth: 'flat', ear: 0.45, blush: 0.3, arms: 'chin', dn: 0.08, tilt: 1, tail: -0.2, trunk: -1, mark: 'dots' },
    confused: { eyes: 'uneven', mouth: 'wavy', ear: -0.3, ear2: 0.6, brow: -0.4, brow2: 0.7, lift: 0.5, blush: 0.4, arms: 'chin', tilt: 1, mark: 'askask' },
    embarrassed: { eyes: 'wide', look: [-0.9, 0.5], mouth: 'quiver', ear: 0.6, brow: 0.8, lift: 0.2, blush: 1.9, flush: RED, arms: 'cover', dn: 0.08, tail: -0.2, mark: 'steam' },
    guilty: { eyes: 'wide', look: [0.9, 0.7], slant: -0.6, mouth: 'flat', ear: 0.9, brow: 1, blush: 0.5, sweat: 1, arms: 'clasp', dn: 0.16, tail: -0.35, trunk: -1 },
    anxious: { eyes: 'wide', look: [-0.8, -0.2], mouth: 'quiver', ear: 0.6, brow: 1.1, lift: 0.4, blush: 0.4, sweat: 1, arms: 'hug', dn: 0.06, tail: -0.25, trunk: -1, mark: 'tangle' },
    panic: { eyes: 'wide', pin: 1, mouth: 'yell', ear: 0.7, brow: 1.1, lift: 1, blush: 0.3, sweat: 2, gloom: 1, arms: 'cheeks', tail: 0.3, trunk: 1, mark: 'bangbang' },
    suspicious: { eyes: 'slit', look: [-0.9, 0], mouth: 'skew', ear: 0.2, ear2: -0.3, brow: -0.7, brow2: 0.5, lift: 0.2, blush: 0.1, arms: 'chin', fw: 0.06, mark: 'hm' },
    // for the clinic
    pain: { eyes: 'squeeze', mouth: 'grit', ear: 0.7, brow: 0.9, blush: 0.6, tears: 1, arms: 'belly', dn: 0.1, tail: -0.3, trunk: -1, mark: 'bolt' },
    fever: { eyes: 'half', slant: -0.45, mouth: 'pant', ear: 0.7, brow: 0.7, blush: 1.9, flush: RED, sweat: 2, arms: 'droop', dn: 0.12, tail: -0.3, trunk: -1, mark: 'thermo' },
    tired: { eyes: 'half', slant: -0.6, bags: 1, mouth: 'yawn', ear: 0.6, brow: 0.5, blush: 0.3, arms: 'droop', dn: 0.18, tail: -0.35, trunk: -1 },
    dizzy: { eyes: 'swirl', mouth: 'wavy', ear: 0.5, ear2: 0, blush: 0.8, arms: 'droop', tilt: 1, dn: 0.05, mark: 'orbit' },
    queasy: { eyes: 'slit', slant: -0.5, mouth: 'wavy', ear: 0.7, brow: 0.8, flush: GREEN, pale: [140, 34, 60], arms: 'cover', dn: 0.14, tail: -0.3, trunk: -1, mark: 'bubbles' },
    cold: { eyes: 'open', slant: -0.3, mouth: 'grit', ear: 0.8, brow: 0.8, flush: ICE, pale: ICE, arms: 'hug', dn: 0.14, tail: -0.35, trunk: -1, mark: 'flake' },
    hot: { eyes: 'half', mouth: 'pant', ear: 0.6, brow: 0.3, blush: 1.8, flush: [16, 90, 66], sweat: 2, arms: 'droop', dn: 0.08, tail: -0.2, trunk: -1, mark: 'heat' },
    low: { eyes: 'down', slant: -0.6, mouth: 'frown', ear: 1, brow: 0.7, blush: 0.2, gloom: 1, arms: 'droop', dn: 0.24, tail: -0.4, trunk: -1, mark: 'cloud' },
    numb: { eyes: 'dull', mouth: 'flat', ear: 0.4, blush: 0.1, pale: [230, 14, 62], arms: 'droop', dn: 0.08, tail: -0.3, trunk: -1 },
    restless: { eyes: 'wide', pin: 1, mouth: 'beam', ear: -0.35, ear2: 0.1, brow: -0.4, brow2: 0.6, lift: 1, blush: 1, arms: 'wave', tail: 0.3, trunk: 1, mark: 'zigzag' },
  };
  for (const k in add) if (!M[k]) M[k] = add[k];
  H.OPEN = { beam: 1, open: 0.85, yell: 1, o: 0.7, pant: 0.75, yawn: 1, tongue: 0.6, lick: 0.5, grit: 0.45, blegh: 0.8 };
  H.gape = m => H.OPEN[m.mouth] || 0;
  const DARK = '#7a2a42', PINK = '#ff8fa6', TEETH = '#fffdf8';

  // ---------- eyes: x0, y0 the corner, w and l in dots ----------
  const lash = (g, x, y, s, w, ink) => { g.dot(x, y, ink); g.dot(x + s, y - 1, ink); if (w > 9){ g.dot(x, y + 1, ink); g.dot(x, y - 1, ink); } };
  function eye(g, x0, y0, w, l, s, m, C, o){
    let k = m.eyes; const ink = C.ink, th = w > 9 ? 2 : 1, c = o.iris, mid = y0 + R(l * 0.56), wh = '#ffffff', look = m.look || [0, 0];
    if (k === 'wink') k = s < 0 ? 'open' : 'arc'; if (k === 'uneven') k = s < 0 ? 'wide' : 'slit';
    if (k === 'shut' || k === 'arc'){ const up = k === 'arc' ? -1 : 1, d = Math.max(2, R(w * 0.34)); for (let i = 0; i < w; i++){ const u = Math.abs((i + 0.5) / w * 2 - 1), y = mid + up * R(d * (1 - u * u) - d / 2); g.box(x0 + i, y, 1, th, ink); } if (o.lash && up > 0) g.dot(s < 0 ? x0 - 1 : x0 + w, mid + 1, ink); return; }
    if (k === 'squeeze'){ const h = Math.max(2, R(l * 0.36)), q = Math.max(3, w - 1); for (let j = -h; j <= h; j++){ const v = Math.abs(j) / h, x = s < 0 ? x0 + R((1 - v) * (q - 1)) : x0 + w - 1 - R((1 - v) * (q - 1)); g.box(s < 0 ? x : x - (w > 5 ? 1 : 0), mid + j, w > 5 ? 2 : 1, 1, ink); } return; }
    const rows = []; g.round(x0, y0, w, l, (y, a, b) => rows.push([y, a, b]), 2.3);
    if (k === 'swirl'){ for (const [y, a, b] of rows) g.box(a, y, b - a + 1, 1, wh); const X = x0 + w / 2 - 0.5, Y = y0 + l / 2 - 0.5, r = w / 2 - 0.3, turns = w > 9 ? 2.4 : w > 6 ? 1.75 : 1.25; for (let i = 0; i <= 90; i++){ const u = i / 90, a = u * turns * 6.283 * -s + 1.2, q = u * r; g.dot(R(X + Math.cos(a) * q), R(Y + Math.sin(a) * q * l / w), ink); } return; }
    if (o.ring) g.round(x0 - 1, y0 - 1, w + 2, l + 2, (y, a, b) => g.box(a, y, b - a + 1, 1, o.ring));
    const lo = hsl(c[0], c[1], c[2] * 0.86), hi = hsl(c[0], c[1], Math.min(84, c[2] + 16));
    if (k === 'wide' || k === 'slit' || (k === 'half' && m.look)){ // white all round, so it shows where they look
      for (const [y, a, b] of rows){ g.box(a, y, b - a + 1, 1, ink); if (y > y0 && y < y0 + l - 1 && b - a > 1) g.box(a + 1, y, b - a - 1, 1, wh); }
      const iw = w - 2, il = l - 2, p = Math.max(w > 5 ? 2 : 1, R(iw * (m.pin ? 0.34 : 0.62))), q = Math.max(p, R(il * (m.pin ? 0.3 : k === 'wide' ? 0.62 : 0.8))), px = x0 + 1 + cl(R((iw - p) / 2 + look[0] * (iw - p) / 2), 0, iw - p), py = y0 + 1 + cl(R((il - q) / 2 + look[1] * (il - q) / 2), 0, il - q);
      g.round(px, py, p, q, (y, a, b) => g.box(a, y, b - a + 1, 1, y >= py + q - (q > 4 ? 2 : 1) && q > 3 ? lo : ink), 2.6); if (p > 2 && k === 'wide') g.box(px, py, p > 4 ? 2 : 1, p > 4 ? 2 : 1, wh);
    } else if (k === 'dull'){ const grey = hsl(c[0], c[1] * 0.3, c[2] * 0.9 + 8); for (const [y, a, b] of rows){ g.box(a, y, b - a + 1, 1, ink); if (y > y0 + l * 0.42 && y < y0 + l - 1 && b - a > 2) g.box(a + 1, y, b - a - 1, 1, grey); } }
    else {
      for (const [y, a, b] of rows){ const v = (y - y0 + 0.5) / l; g.box(a, y, b - a + 1, 1, ink); if (v > 0.6 && y < y0 + l - 1 && b - a > 2) g.box(a + 1, y, b - a - 1, 1, y === y0 + l - 2 || l > 11 && y === y0 + l - 3 ? hi : lo); }
      if (w > 6) g.box(x0 + (w >> 1) - (w > 9 ? 2 : 1), y0 + R(l * 0.5), (w > 9 ? 4 : 2) + (w % 2), Math.max(1, R(l * 0.2)), ink); // the pupil reaches down into the light
      // sparks: a large one up on the left, a small one down on the right
      const q = w < 6 ? 1 : w < 9 ? 2 : w < 13 ? 3 : 4, mx = look[0] > 0.3 ? 1 : 0, a = x0 + (w > 10 ? 2 : 1) + mx, b = y0 + (l > 11 ? 2 : 1) + (look[1] > 0.3 ? 1 : 0);
      if (k === 'star' && w > 4){ const z = w < 9 ? 1 : 2, X = x0 + R(w * 0.4), Y = y0 + R(l * 0.38); g.box(X - z, Y, z * 2 + 1, 1, wh); g.box(X, Y - z, 1, z * 2 + 1, wh); if (z > 1) g.box(X - 1, Y - 1, 3, 3, wh); }
      else if (k !== 'down'){ if (q < 3) g.box(a, b, q, q + (l > 5 && q === 1 ? 1 : 0), wh); else { g.box(a, b, q, q, wh); g.box(a + 1, b, q - 2, q, wh); } if (k === 'wet') g.box(a + 1, y0 + l - 2 - (w > 9 ? 1 : 0), q, 1, wh); }
      if (w > 5 && k !== 'down') g.box(x0 + w - 2 - (w > 8 ? 1 : 0), y0 + R(l * 0.62), w > 10 ? 2 : 1, w > 10 ? 2 : 1, wh);
      if (k === 'down') g.box(x0 + (w > 6 ? 2 : 1), y0 + l - (l > 8 ? 3 : 2), Math.max(1, w >> 2), 1, wh);
    }
    // lids. at u (0 outside, 1 inside) the upper one reaches this far down
    const flat = { half: 0.42, low: 0.24, down: 0.56, slit: 0.36, dull: 0.2 }[k] || 0, sl = m.slant || 0, reach = u => sl ? Math.max(0, flat + (sl > 0 ? u : 1 - u) * Math.abs(sl) * (flat > 0.3 ? 0.3 : 0.56) - (flat ? 0.06 : 0.04)) : flat;
    if (flat || sl) for (let i = 0; i < w; i++){ const x = x0 + i, u = s < 0 ? (i + 0.5) / w : 1 - (i + 0.5) / w, d = R(l * reach(u)); if (d < 1) continue; for (const [y, a, b] of rows) if (x >= a && x <= b){ if (y < y0 + d) g.dot(x, y, o.lid.lit); else if (y < y0 + d + th) g.dot(x, y, ink); } }
    if (k === 'slit'){ const y1 = y0 + R(l * 0.78); for (const [y, a, b] of rows) if (y >= y1) g.box(a, y, b - a + 1, 1, y === y1 ? ink : o.lid.lit); }
    if (o.lash) lash(g, s < 0 ? x0 - 1 : x0 + w, y0 + (flat || sl ? R(l * reach(0)) : R(l * 0.2)), s, w, ink);
  }

  // ---------- the lower half of an open beak: dark inside, a tongue, a rim ----------
  H.jaw = function (g, x, y, w, l, t){
    const z = g.zoom(), [X, Y] = g.at(x, y), n = Math.max(2, R(w * z)), d = Math.max(3, R(l * z)), cx = R(X), y0 = R(Y), ln = t.line;
    for (let j = 0; j < d; j++){ const v = (j + 0.5) / d, q = Math.max(1, R(n * Math.sqrt(1 - v * v * 0.92))), rim = j >= d - (d > 6 ? 2 : 1); g.box(cx - q - 1, y0 + j, q * 2 + 2, 1, ln); g.box(cx - q, y0 + j, q * 2, 1, rim ? t.base : v > 0.45 && q > 2 ? DARK : DARK); if (!rim && v > 0.5 && q > 1) g.box(cx - q + 1, y0 + j, q * 2 - 2, 1, PINK); }
    const e = Math.max(1, R(n * 0.4)); g.box(cx - e, y0 + d, e * 2, 1, ln);
  };

  H.face = function (g, h, genes, C, st, mood, o = {}){
    const m = Object.assign({}, M[mood] || M.happy); if (o.blink && !/shut|arc|squeeze|swirl/.test(m.eyes)){ m.eyes = 'shut'; m.slant = 0; }
    const E = H.eyeSpots(h, st, genes, C), { rx, ry } = h, dark = C.fur.c[2] < 46, onDark = dark && !/face|tux|mask|panda|bandit|fleece/.test(genes.mark), kid = genes.kind && genes.kind.length > 1 ? genes.kind[0] : genes.sp, z = g.zoom();
    const iris = H.IRIS[kid] || [26, 58, 36], lid = /panda|bandit/.test(genes.mark) ? C.patch : genes.mark === 'mask' || genes.mark === 'face' || genes.eyes === 'turret' ? C.belly : C.fur;
    // everything on a face is set from its middle line, so that both sides are the same
    const [fx] = g.at(h.x + h.turn * 0.12 * rx, h.y), cx = R(fx), row = y => R(g.at(h.x, y)[1]), col = u => R(g.at(h.x + u * rx, h.y)[0]);
    let W = Math.max(3, R(E.er * 2.05 * z)), L = Math.max(W > 3 ? W + 1 : 4, R(E.er * 2.3 * z)); const small = genes.eyes === 'tiny';
    if (small && !/^(open|star|low|wet)$/.test(m.eyes)){ W = Math.max(W, R(rx * 0.3 * z)); L = Math.max(L, W); } if (m.big && !o.blink){ W++; L++; } // eyes this small open wider when they have something to say
    const even = h.turn === 0, el = g.at(...E.l), er = g.at(...E.r), tip = m.tilt ? Math.max(1, R(ry * 0.055 * z)) : 0, xl = R(el[0] - W / 2), yl = R(el[1] - L / 2), thin = h.turn > 0.5 && W > 5 ? 1 : 0, xr = even ? cx * 2 - xl - W : R(er[0] - (W - thin) / 2), yAt = s => yl + (s < 0 ? tip : -tip);
    // the colour that comes up in a face, or goes out of it
    const by = genes.eyes === 'bulge' ? row(h.y + ry * 0.14) : Math.max(yl + L, row(h.y + ry * 0.3));
    if (m.pale){ const top = row(h.y - ry * 1.2), end = row(h.y + ry * 0.02); g.onSkin(() => { for (let y = top; y < end; y++) g.box(col(-1.1), y, col(1.15) - col(-1.1), 1, hsl(...m.pale), dark ? 0.26 : y > end - 3 ? 0.2 : 0.34); }); }
    if (m.flush){ const c = hsl(m.flush[0], m.flush[1], m.flush[2] - (dark ? 6 : 0)), x = col(-0.98 + h.turn * 0.1), w = col(1.0) - x, l = Math.max(4, R(ry * 0.52 * z)); g.onSkin(() => g.round(x, by - R(l * 0.3), w, l, (y, a, b) => g.box(a, y, b - a + 1, 1, c, dark ? 0.42 : 0.4))); }
    if (m.gloom){ const c = hsl(236, 38, dark ? 70 : 46), n = Math.max(3, R(rx * 0.11 * z)), top = row(h.y - ry * 1.02); g.onSkin(() => { for (let i = 0; i < 4; i++) g.box(col(0.12) + i * n, top, n > 5 ? 2 : 1, R(ry * (0.62 - (i % 2) * 0.16) * z), c, 0.72); }); }
    // blush, under the eyes
    const bl = m.blush || 1, bw = Math.max(2, R(rx * (genes.mark === 'cheeks' ? 0.46 : 0.34) * z)), bh = Math.max(2, R(bw * 0.52)), red = m.flush && m.flush !== RED ? hsl(m.flush[0], m.flush[1], m.flush[2]) : hsl(350, 92, dark ? 62 : 72);
    const bx = R(g.at(h.x + (-0.68 + h.turn * 0.17) * rx, h.y)[0] - bw / 2); if (bl > 0.15) for (const x of [bx, even ? cx * 2 - bx - bw : R(g.at(h.x + (0.68 + h.turn * 0.12) * rx, h.y)[0] - bw / 2)]) g.onSkin(() => g.round(x, by, bw, bh, (y, a, b) => g.box(a, y, b - a + 1, 1, red, cl((dark ? 0.38 : 0.5) * bl, 0.34, 0.9))));
    const mo = H.snout(g, genes.snout, h, C, st, genes, m);
    // eyes
    const lashes = st === 2 && !/bulge|tiny|turret/.test(genes.eyes || ''), ring = onDark && !small ? hsl(C.fur.c[0], C.fur.c[1], C.fur.c[2] + 20) : null;
    for (const s of [-1, 1]) eye(g, s < 0 ? xl : xr, yAt(s), W - (s > 0 ? thin : 0), L, s, m, C, { iris, lash: lashes, ring, lid });
    if (m.bags) for (const s of [-1, 1]){ const x = s < 0 ? xl : xr, y = yAt(s) + L; g.onSkin(() => { g.box(x + 1, y + 1, W - 2, 1, hsl(276, 30, dark ? 62 : 48), 0.85); g.box(x + 1, y, W - 2, 1, hsl(276, 34, 60), 0.4); }); }
    // brows: small ones, mostly when they have something to say
    const br = m.brow || 0, lift = R((m.lift || 0) * L * 0.2), loud = Math.abs(br) > 0.5 || m.brow2 != null, bc = hsl(lid.c[0], lid.c[1], lid.c[2] > 60 ? lid.c[2] * (loud ? 0.44 : 0.6) : lid.c[2] < 46 ? loud && !dark ? 14 : lid.c[2] + 28 : lid.c[2] * (loud ? 0.42 : 0.6)), th = W > 9 ? 2 : loud && W > 6 ? 2 : 1, bulge = /bulge|turret/.test(genes.eyes || '');
    if ((br || lift || m.brow2 || st === 1) && !(m.eyes === 'arc' && !lift) && !bulge) for (const s of [-1, 1]){
      const b = s > 0 && m.brow2 != null ? m.brow2 : br, w = Math.max(3, R(W * (loud ? 0.96 : 0.7))), x = (s < 0 ? xl : xr) + R((W - w) / 2), up = !br && s > 0 ? 1 : 0, y0 = yAt(s) - 1 - th - up - (s > 0 && m.brow2 != null && b > 0 ? lift + R(L * 0.16) : lift);
      for (let i = 0; i < w; i++){ const u = (i + 0.5) / w * 2 - 1; g.box(x + i, y0 + R(s * u * b * W * 0.27) + (!b && Math.abs(u) > 0.7 ? 1 : 0), 1, th, bc); } }
    if (mo && mo.beak) beak(g, mo, m, C, cx, row, z);
    else if (mo) mouth(g, mo, m, { genes, C, st, h, z, cx, even, row, onDark, ry, tip });
    if (genes.extra === 'whiskers') for (const s of [-1, 1]) for (const q of [-1, 0, 1]){ const w = R(rx * 0.3 * z), x0 = g.at(h.x + (s * 0.62 + h.turn * 0.2) * rx, 0)[0], y0 = row(h.y + ry * (0.44 + q * 0.13)), dr = R((m.ear || 0) * 2); if (g.N < 90 && q === 0) continue; for (let i = 0; i < w; i++) g.dot(R(x0) + s * i, y0 + (i > w / 2 ? q + (Math.abs(dr) > 1 ? Math.sign(dr) : 0) : 0), hsl(C.fur.c[0], 15, dark ? 84 : 50), 0.7); }
    // tears and sweat
    const n = W > 7 ? 2 : 1, tear = m.tears || m.tear || 0;
    if (tear === 1 && !o.blink || tear === 1 && m.eyes === 'squeeze'){ const x = xl + (W > 6 ? 1 : 0), y = yAt(-1) + L; g.box(x, y, n, n, '#c9efff'); g.box(x - (n > 1 ? 1 : 0), y + n, n > 1 ? 4 : 2, n + 1, '#8fd4fb'); g.box(x, y + n * 2 + 1, n, 1, '#5fb2e0'); }
    if (tear === 2 && !o.blink) for (const s of [-1, 1]){ const x = s < 0 ? xl : xr, y = yAt(s) + L - 1; g.box(x + 1, y, W - 2 - (s > 0 ? thin : 0), 1, '#c9efff'); g.box(s < 0 ? x : x + W - 1 - n, y + 1, n, n + 1, '#8fd4fb'); }
    if (tear === 3) for (const s of [-1, 1]){ const x = (s < 0 ? xl : xr) + R(W * (s < 0 ? 0.18 : 0.5)), y = yAt(s) + R(L * 0.7), w = Math.max(2, R(W * 0.34)), end = row(h.y + ry * 0.86); for (let j = y; j < end; j++){ g.box(x, j, w, 1, '#8fd4fb'); g.dot(x + (w > 2 ? 1 : 0), j, '#e4f8ff'); if ((j - y) % 5 === 4) g.dot(x + (s < 0 ? -1 : w), j, '#8fd4fb'); } g.box(x - 1, end - 1, w + 2, 2, '#bfe9ff'); }
    for (let i = 0; i < (m.sweat || 0); i++){ const s = i ? -1 : 1, x = col(s * (genes.eyes === 'bulge' ? 1.02 : 0.8) + h.turn * 0.04), y = row(h.y - ry * (i ? 0.34 : 0.52)); drop(g, x, y, g.N > 100 ? 2 : 1); }
    return { E, mouth: mo };
  };
  const drop = (g, x, y, k) => { const c = '#8fd4fb', e = '#4a9ccc', q = '#e4f8ff'; if (k < 2){ g.box(x, y, 1, 2, c); g.box(x - 1, y + 2, 3, 2, c); g.dot(x - 1, y + 3, q); g.box(x, y + 4, 1, 1, e); g.dot(x + 1, y + 3, e); } else { g.box(x, y, 1, 2, c); g.box(x - 1, y + 2, 3, 2, c); g.box(x - 2, y + 4, 5, 3, c); g.box(x - 1, y + 4, 1, 2, q); g.box(x - 1, y + 7, 3, 1, e); g.box(x + 2, y + 4, 1, 3, e); } };

  // ---------- a beak that is shut can still smile, sulk or tremble: at its corners ----------
  function beak(g, mo, m, C, cx, row, z){
    const w = Math.max(2, R(mo.w * z)), y = row(mo.y), k = m.mouth, ink = C.ink, n = z > 1 ? 2 : 1, side = f => { for (const s of [-1, 1]) f(s, s < 0 ? cx - w - 1 : cx + w); };
    if (k === 'smile' || k === 'smirk' || k === 'lick' || k === 'open' || k === 'beam' || k === 'tongue') side((s, x) => { if (k === 'smirk' && s < 0) return g.dot(x, y, ink); g.dot(x, y, ink); g.box(s < 0 ? x - 1 : x + 1, y - n, 1, n, ink); });
    else if (/frown|pout|tremble|yell|grit|blegh|quiver/.test(k)) side((s, x) => { g.dot(x, y, ink); g.box(s < 0 ? x - 1 : x + 1, y + 1, 1, n, ink); if (k === 'tremble' || k === 'quiver') g.dot(x + s * 2, y + n, ink); });
    else if (/wavy|skew/.test(k)) side((s, x) => { g.dot(x, y, ink); g.dot(x + s, y + s * (k === 'skew' ? -1 : 1), ink); if (k === 'wavy') g.dot(x + s * 2, y, ink); });
    else if (/flat/.test(k)) side((s, x) => g.box(s < 0 ? x - 1 : x, y, 2, 1, ink));
  }

  // ---------- mouths: w to each side of the middle, in dots ----------
  function mouth(g, mo, m, { genes, C, st, h, z, cx, even, row, onDark, ry, tip }){
    const X = R(g.at(mo.x, h.y)[0]), mx = even && !mo.side ? cx : X, y = row(mo.y), k = m.mouth, w = Math.max(2, R(mo.w * z * 1.08)), t = w > 7 ? 2 : 1, c = mo.c || (onDark && !/muzzle|soft|big|point|grin|lobes/.test(genes.snout) ? hsl(C.fur.c[0], C.fur.c[1] * 0.6, C.fur.c[2] - 24) : C.ink), red2 = '#8e3048', pk = PINK;
    const v = Math.max(w, R(h.rx * (mo.side ? 0.17 : 0.2) * z)), low = row(h.y + ry * 0.97) - y, both = (i, yy, h2 = t, cc = c) => { g.box(mx + i, yy, 1, h2, cc); g.box(mx - 1 - i, yy, 1, h2, cc); }; // v: a mouth with more to say is wider
    const big = (ww, d) => { d = Math.min(d, low); for (let j = 0; j < d; j++){ const q = j > d * 0.6 ? Math.max(1, ww - (j - R(d * 0.6))) : ww, a = Math.max(1, q); for (let i = 0; i < a; i++) for (const X2 of [mx + i, mx - 1 - i]) g.dot(X2, y + 1 + j, j >= d * 0.5 && i < a - 1 ? pk : red2); } for (let i = 0; i <= ww; i++) both(i, y, 1); if (/grin/.test(genes.snout) || k === 'beam') for (let i = 0; i < ww - (k === 'beam' ? 0 : 1); i++) both(i, y + 1, ww > 6 ? 2 : 1, TEETH); if (k === 'beam') both(ww, y - 1, 1); };
    const waves = (n, up) => { for (let i = -n; i < n; i++) g.box(mx + i, y + 1 + ((i + n) >> 1) % 2 + (Math.abs(i + 0.5) > n - 1.6 ? up : 0), 1, t, c); };
    if (mo.grin && k === 'smile') big(w, Math.max(2, R(w * 0.7)));
    else if (mo.wide && (k === 'smile' || k === 'tiny')){ const q = k === 'tiny' ? Math.max(2, w >> 1) : w, d = genes.snout === 'flatbill' ? 1 : Math.max(1, R(q * 0.3)); for (let i = 0; i < q; i++) both(i, y + R(d * (1 - Math.pow((i + 0.5) / q, 2)))); if (k === 'smile') both(q, y - 1); }
    else if (k === 'smile' || k === 'lick'){
      if (mo.side || st === 1){ for (let i = -w + 1; i < w; i++) g.box(mx + i, y + 1, 1, t, c); g.box(mx + w, y, 1, t, c); }
      else if (w < 5){ for (let i = 0; i < w - 1; i++) both(i, y + 1); both(w - 1, y); } // a small smile
      else { const d = w > 6 ? 2 : 1; both(0, y); for (let i = 1; i < w; i++) both(i, y + (i === 1 || i === w - 1 ? Math.max(1, d - 1) : d)); both(w, y); if (d > 1) both(0, y + 1); }
      if (k === 'lick'){ const q = Math.max(2, R(w * 0.6)); g.box(mx + 1, y + 1 + t, q, q, pk); g.box(mx + 1, y + 1 + t + q, Math.max(1, q - 1), 1, '#e0607f'); g.box(mx - w, y + 2, 1, t + 1, '#bfe9ff'); } }
    else if (k === 'open') big(Math.max(2, R(w * 0.85)), Math.max(3, R(ry * 0.24 * z)));
    else if (k === 'beam') big(Math.max(3, R(v * 1.12)), Math.max(4, R(ry * 0.36 * z)));
    else if (k === 'o'){ const q = Math.max(1, R(v * 0.5)), d = Math.min(low, R(q * 2.3)); g.round(mx - q - 1, y, q * 2 + 2, d + 2, (yy, a, b) => g.box(a, yy, b - a + 1, 1, c)); g.round(mx - q, y + 1, q * 2, d, (yy, a, b) => g.box(a, yy, b - a + 1, 1, red2)); }
    else if (k === 'yawn'){ const q = Math.max(2, R(v * 0.72)), d = Math.min(low, Math.max(4, R(ry * 0.46 * z))); g.round(mx - q - 1, y - 1, q * 2 + 2, d + 2, (yy, a, b) => g.box(a, yy, b - a + 1, 1, c)); g.round(mx - q, y, q * 2, d, (yy, a, b) => g.box(a, yy, b - a + 1, 1, yy > y + d * 0.55 ? pk : red2)); }
    else if (k === 'yell'){ const q = Math.max(3, R(v * 1.08)), d = Math.min(low, Math.max(4, R(ry * 0.4 * z))); for (let j = 0; j < d; j++){ const a = Math.max(1, R(q * Math.min(1, 0.42 + j / d * 1.05)) - (j === d - 1 ? 1 : 0)); for (let i = 0; i < a; i++) both(i, y + j, 1, j > d * 0.55 && i < a - 1 ? pk : j === 1 && q > 4 && i < a - 1 ? TEETH : red2); both(a, y + j, 1); } for (let i = 0; i < R(q * 0.42) + 1; i++) both(i, y - 1, 1); }
    else if (k === 'grit'){ const q = Math.max(3, v), d = Math.min(low, q > 6 ? 5 : q > 4 ? 4 : 3); for (let i = 0; i <= q; i++) both(i, y - (i === q ? -1 : 0), i === q ? d - 1 : d + 1); for (let i = 0; i < q; i++) both(i, y + 1, d - 1, i % 3 === 2 && q > 3 ? c : TEETH); if (d > 3) for (let i = 0; i < q; i++) both(i, y + 1 + ((d - 1) >> 1), 1, '#b9aebb'); }
    else if (k === 'smirk'){ const q = Math.max(3, R(v * 0.9)); for (let i = -q + 1; i <= q; i++) g.box(mx + i, y + 1 - (i > q - 2 ? 1 : 0) - (i > q - 1 ? 1 : 0), 1, t, c); }
    else if (k === 'flat'){ const q = Math.max(2, R(v * 0.8)); for (let i = 0; i < q; i++) both(i, y + 1); }
    else if (k === 'skew'){ const q = Math.max(3, R(v * 0.85)); for (let i = -q; i < q; i++) g.box(mx + i, y + 1 + R(-i / q * (q > 5 ? 2 : 1)), 1, t, c); }
    else if (k === 'pout'){ const q = Math.max(2, R(v * 0.5)); for (let i = 0; i < q; i++) both(i, y + (i === q - 1 ? 1 : 0)); both(q, y + 2, 1); if (q > 2) for (let i = 0; i < q - 1; i++) both(i, y + 1 + t, 1, '#e58aa0'); }
    else if (k === 'tongue' || k === 'blegh'){ const q = Math.max(3, R(v * 0.95)), a = Math.max(1, R(q * 0.45)), d = Math.min(low - 2, Math.max(3, R(q * 0.95))), sm = k === 'tongue'; for (let i = 0; i < q; i++) both(i, y + 1 + (sm ? 0 : (i >> 1) % 2)); both(q, y + (sm ? 0 : 2)); const x = sm ? mx : mx - a; g.box(x - 1, y + 2, a * 2 + 2, d, '#c4506c'); g.box(x, y + 2, a * 2, d, pk); g.box(x, y + 2 + d, a * 2, 1, '#c4506c'); g.box(x + a - (sm ? 0 : 0), y + 2, 1, d - 1, '#e8708c'); }
    else if (k === 'pant'){ const q = Math.max(2, R(v * 0.72)), d = Math.min(low - 1, Math.max(4, R(ry * 0.36 * z))); for (let i = 0; i <= q; i++) both(i, y, 1); for (let i = 0; i < q; i++) both(i, y + 1, Math.max(2, d >> 1), red2); const a = Math.max(1, q - 1); g.box(mx - a, y + 2, a * 2, d, pk); g.box(mx - a, y + 2 + d, a * 2, 1, '#c4506c'); g.box(mx - (a > 1 ? 1 : 0), y + 2, 1, d - 1, '#e8708c'); }
    else if (k === 'tiny') for (let i = 0; i < Math.max(1, w >> 1); i++) both(i, y + 1);
    else if (k === 'frown'){ const q = Math.max(w, R(v * 0.85)); for (let i = 0; i < q; i++) both(i, y + 1 + (i >= q - 1 ? 1 : 0)); if (q > 3) both(q, y + 3, 1); }
    else if (k === 'wavy') waves(Math.max(w, R(v * 0.9)), 0);
    else if (k === 'tremble') waves(Math.max(3, R(v * 0.85)), -1);
    else if (k === 'quiver'){ const n = Math.max(3, R(v * 0.9)); for (let i = -n; i < n; i++) g.box(mx + i, y + 1 + [1, 0, 1, 2][(i + n) % 4], 1, t, c); }
    if (genes.extra === 'teeth' && /smile|lick|smirk|tiny|flat|skew/.test(k)){ const q = Math.max(1, R(w * 0.4)), d = Math.max(2, R(w * 0.7)); g.box(mx - q, y + 2, q * 2, d, '#fff'); g.box(mx - q, y + 2 + d, q * 2, 1, C.belly.shade); if (q > 1) g.box(mx - 1, y + 2, 1, d, '#dcd3dc'); }
    if (genes.extra === 'batwings' && /smile|open|smirk/.test(k)) for (const x of [mx - w + (w > 2 ? 1 : 0), mx + w - (w > 2 ? 2 : 1)]) g.box(x, y + 2, 1, w > 4 ? 2 : 1, '#fff');
  }

  // ---------- the marks beside the head. # its colour, + its light, - its shade ----------
  const MARKS = {
    zz: { c: ['#6f7fd0', '#aebbf5'], a: ['#####..', '...#...', '..#....', '.#..###', '#####.#', '.....#.', '....###'] },
    spark: { c: ['#f6b93b', '#fff0b8'], a: ['...#...', '...#...', '..#+#..', '##+++##', '..#+#..', '...#...', '...#...'] },
    shine: { c: ['#f2a93a', '#fff0b8'], a: ['#..#..#', '.#.#.#.', '.......', '##...##', '.......', '.#.#.#.', '#..#..#'] },
    note: { c: ['#b264d8', '#e3b8f5'], a: ['..#####', '..#####', '..#...#', '..#...#', '.##..##', '###.###', '##..##.'] },
    ask: { c: ['#3f8fd2', '#a9d8f7'], a: ['.###.', '##.##', '...##', '..##.', '..#..', '.....', '..#..'] },
    askask: { c: ['#8a5cc7', '#cdb0f0'], a: ['###...###', '..#.....#', '..#.....#', '.##....##', '.#.....#.', '.........', '.#.....#.'] },
    bang: { c: ['#ef5b4c', '#ffc0b5'], a: ['###', '###', '###', '.#.', '.#.', '...', '.#.'] },
    bangbang: { c: ['#e2412f', '#ffc0b5'], a: ['###.###', '###.###', '###.###', '.#...#.', '.#...#.', '.......', '.#...#.'] },
    heart: { c: ['#f0608c', '#ffd3e0'], a: ['.##.##.', '#+#####', '#######', '.#####.', '..###..', '...#...'] },
    greenheart: { c: ['#4f9d4a', '#a8dca0'], a: ['.##.##.', '#+#.###', '##.####', '.##.##.', '..#.#..', '...#...'] },
    star: { c: ['#f6c445', '#fff3c0'], a: ['...#...', '...#...', '#######', '.#+##..', '.#####.', '.##.##.', '#.....#'] },
    puff: { c: ['#8fa3b8', '#ffffff'], a: ['....##.', '..##++#', '.#++++#', '#++++#.', '.####..'] },
    huff: { c: ['#8fa3b8', '#ffffff'], a: ['.##....', '#++##..', '#++++#.', '.#+++#.', '..###..'] },
    flame: { c: ['#ee6a2c', '#ffd75e'], a: ['...#...', '..##...', '..###.#', '.######', '##++###', '#++++##', '.#++##.'] },
    nobody: { c: ['#7f8cab', '#ffffff'], a: ['.#######.', '#+++++++#', '#+-+++-+#', '#++-+-++#', '#+++-+++#', '#++-+-++#', '.#######.', '..#......', '#........'], d: '#c3cbdc' },
    vein: { c: ['#d92f36', '#ff9a94'], a: ['..#.#..', '..#.#..', '###.###', '.......', '###.###', '..#.#..', '..#.#..'] },
    stink: { c: ['#6d9a3c', '#c3df8c'], a: ['.#..#..#', '#..#..#.', '#..#..#.', '.#..#..#', '..#..#.#', '..#..#.#', '.#..#..#'] },
    dots: { c: ['#8a8fa3', '#ffffff'], a: ['##.##.##', '##.##.##'] },
    steam: { c: ['#e0566a', '#ffffff'], a: ['..##...##', '.#++#.#++', '..##...##', '.........', '#.......#', '.#.....#.'] },
    tangle: { c: ['#5f5876', '#a9a3bd'], a: ['..####..', '.#..#.#.', '#.##.#.#', '#.#.##.#', '.#.#..#.', '..###.#.', '.....#..'] },
    hm: { c: ['#7b6a58', '#cdbfae'], a: ['.###..', '##.##.', '...##.', '..##..', '......', '..#.#.'] },
    bolt: { c: ['#e8483f', '#ffd75e'], a: ['...###', '..##+.', '.##+..', '#####.', '..##..', '.##...', '#.....'] },
    thermo: { c: ['#c9ced9', '#ffffff'], a: ['.###.', '#+++#', '#+-+#', '#+-+#', '#+-+#', '#+-+#', '#---#', '#---#', '.###.'], d: '#e8483f' },
    orbit: { c: ['#f0b52f', '#fff3c0'], a: ['..#....', '.###..#', '..#..##', '......#', '...#...'] },
    bubbles: { c: ['#6fa544', '#d6ecb0'], a: ['.##.....', '#+.#....', '#..#.##.', '.##.#+.#', '....#..#', '.....##.'] },
    flake: { c: ['#4d9fdc', '#d8f1ff'], a: ['...#...', '#.###.#', '.##+##.', '..#+#..', '.##+##.', '#.###.#', '...#...'] },
    heat: { c: ['#f08a2c', '#ffd75e'], a: ['#..#..#', '...#...', '..###..', '##+++##', '..###..', '...#...', '#..#..#'] },
    cloud: { c: ['#6b7390', '#a4acc4'], a: ['...###...', '.##+++##.', '#+++++++#', '#+++++++#', '.#######.', '.-..-..-.', '-..-..-..'], d: '#5aa7e0' },
    zigzag: { c: ['#e39a1c', '#ffe07a'], a: ['#..#..#', '##.##.#', '#.##.##', '#..#..#'] },
  };
  H.MARKS = MARKS;
  // one mark as a small picture of its own, with a pale edge so that it can be read on anything
  const kept = {};
  H.markPicture = function (k){
    if (kept[k]) return kept[k]; const { c, a, d } = MARKS[k], w = Math.max(...a.map(r => r.length)) + 2, l = a.length + 2, e = document.createElement('canvas'), g = e.getContext('2d'); e.width = w; e.height = l;
    const on = (x, y) => a[y] && a[y][x] && a[y][x] !== '.'; for (let y = -1; y < l; y++) for (let x = -1; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))){ g.fillStyle = '#fffdf6'; g.fillRect(x + 1, y + 1, 1, 1); }
    a.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.'){ g.fillStyle = r[x] === '+' ? c[1] : r[x] === '-' ? d || c[0] : c[0]; g.fillRect(x + 1, y + 1, 1, 1); } });
    e.hd = true; return kept[k] = e; // hd: drawn as it is, never redrawn finer (zoo/crisp.js)
  };
  // the same, set into a still picture of an animal: on the free side of the head
  H.mark = function (g, k, h, genes){
    const { c, a, d } = MARKS[k] || {}; if (!a) return; const N = g.N, s = N >= 128 ? 2 : 1, w = Math.max(...a.map(r => r.length)) * s, l = a.length * s, tall = { long: 0.5, spear: 0.6, big: 0.2, huge: 0.5 }[genes.ears] || 0;
    let [x, y] = g.at(h.x + h.rx * (1.02 + (genes.ears === 'big' ? 0.5 : 0)), h.y - h.ry * (1.0 - tall)); if (h.turn && x + w > N - 2 || genes.extra === 'horn') [x] = g.at(h.x - h.rx * 1.05, h.y).map(v => v - w);
    x = cl(R(x), 1, N - w - 1); y = cl(R(y - l * 0.6), 1, N - l - 1); const on = (i, j) => a[j] && a[j][i] && a[j][i] !== '.';
    for (let j = -1; j <= a.length; j++) for (let i = -1; i <= w / s; i++){ const v = on(i, j) ? a[j][i] : ''; if (v) g.box(x + i * s, y + j * s, s, s, v === '+' ? c[1] : v === '-' ? d || c[0] : c[0]); else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) g.box(x + i * s, y + j * s, s, s, '#fffdf6'); }
  };
})(typeof self !== 'undefined' ? self : this);
