// The animals up close: crisp 8-bit pictures with more dots than the old ones, drawn from the same genes, so hybrids, rare
// coats, grown-up builds and what they wear all work. Three clearly different ages: a round baby with a big head, a gangly
// teen, a lovely grown-up. This file says where every shape goes, in a square of 100 by 100; hd-pixel.js turns shapes into
// whole dots, hd-parts.js holds ears, noses and the faces (set dot by dot), hd-wear.js the clothes.
//   ZooHD.canvas(genes, stage, sizeInCssPx, {mood, pose, frame, wilt, blink, layer})  a kept square canvas. Never paint on it
//     (size becomes a grid of about 64, 88 or 112 dots at a whole-number scale; {grid: 64} gives one with a dot to a dot)
//   ZooHD.draw(g, genes, stage, x, y, size, opts)      paints it with the middle of the feet at x, y (sizes as in g)
//   ZooHD.sprite(genes, stage, frame, wilt, px)        stands in for ZooArt.animal: the same frames, the same square
//   ZooHD.portrait(genes, stage, size, opts)           an element that breathes, blinks and reacts to a tap (hd-live.js)
// mood: any of ZooHDParts.MOODS (hd-parts.js, hd-face.js): happy, sad, angry, curious, scared, tired and forty more. pose: front, side (walking, faces right;
// frame 0 to 7 is one step), curl (asleep on the ground). The square is 100 by 100: feet at y 93, the middle at x 50.
(function (root){
  'use strict';
  const H = root.ZooHDParts, PI = Math.PI, TAU = PI * 2, { cl, mix, hsl, line, LW } = H;
  const D = { GROUND: 93 };

  // ---------- how each one is built ----------
  const CLASS = { lamb: 'hoof', fawn: 'hoof', giraffe: 'hoof', zebra: 'hoof', alpaca: 'hoof', piglet: 'heavy', hippo: 'heavy', capybara: 'heavy', elephant: 'heavy', fennec: 'cat', bunny: 'cat', lion: 'cat', tiger: 'cat', skunk: 'cat', raccoon: 'cat',
    turtle: 'low', chameleon: 'low', axolotl: 'low', platypus: 'low', narwhal: 'whale', manatee: 'whale', seal: 'seal', frog: 'frog', flamingo: 'bird' };
  const BODY = { bird: 'bird', wader: 'bird', low: 'low', whale: 'whale', squat: 'frog' };
  // a hybrid is built like the parent whose body it has
  function classOf(g){
    if (g.wild && H.wild) return H.wild.CLASS[g.wild]; // the wild ones of the mountain (zoo/wild-beasts.js)
    if (BODY[g.body]) return BODY[g.body];
    if (g.body === 'round' && g.tail === 'flipper') return 'seal';
    if (g.sp !== 'hybrid') return CLASS[g.sp] || 'teddy';
    const Z = root.ZooSim, from = (g.kind || []).find(k => Z && Z.BY_SP[k] && Z.BY_SP[k].g.body === g.body);
    const c = CLASS[from] || 'teddy'; return c === 'low' && !/gills|none/.test(g.ears) ? 'teddy' : c === 'seal' ? 'teddy' : c;
  }
  D.classOf = classOf;

  // the rig: h the head {x, y, rx, ry, turn}, b the body {x, y, rx, ry}, and what the class needs. All in the 100 box
  function rigOf(genes, st, pose){
    const c = classOf(genes), long = genes.neck === 'long' && c !== 'low' && c !== 'whale' && c !== 'seal' && c !== 'frog', R = { c, st, pose, long, leg: 0, legW: 6 };
    const S = (h, b, o) => { R.h = { x: h[0], y: h[1], rx: h[2], ry: h[3], turn: 0 }; R.b = { x: b[0], y: b[1], rx: b[2], ry: b[3] }; Object.assign(R, o); };
    const side = pose === 'side', round = genes.body === 'round', stout = genes.mark === 'panda' || genes.extra === 'quills' || genes.extra === 'diggers' || genes.snout === 'grin';
    let plan = c;
    if (c === 'teddy' || c === 'cat') plan = side ? 'quad' : c === 'cat' && st ? 'cat' : 'teddy';
    if (c === 'hoof' || c === 'heavy') plan = 'quad';
    if (plan === 'teddy'){
      if (st === 0) S([50, 47.5, 26, 22.5], [50, 78, 17.5, 14.5], { feet: [11.5, 89, 6.8, 4.6], arm: [7.4, 12], leg: 2 });
      else if (st === 1) S([50, 33, 18.4, 16.4], [50, 62, 11.8, 15.5], { feet: [8.6, 90, 7.4, 3.9], arm: [5, 23], leg: 15, legW: 6 });
      else S([50, 37, 21.5, 19], [50, 70.5, 19.5, 21], { feet: [12.5, 88.6, 8.4, 5.4], arm: [8.6, 18], leg: 2 });
      if (stout || round){ R.b.rx *= st === 1 ? 1.12 : 1.14; if (st !== 1){ R.b.y += 1; R.b.ry *= 0.97; R.feet[0] += 2; } }
    } else if (plan === 'cat'){
      if (st === 1) S([50, 32, 18, 16], [50, 63, 10.6, 18], { front: [4.8, 60, 4.7, 6], haunch: [9.6, 82, 8, 9] });
      else S([50, 36, 21, 18.6], [50, 67, 15.6, 21.5], { front: [6.2, 66, 6.8, 6.6], haunch: [13.4, 80.5, 10.4, 11.4] });
      if (round) R.b.rx *= 1.12;
    } else if (plan === 'quad'){
      const heavy = c === 'heavy' || (round && !stout) ? 1 : 0;
      if (st === 0) S([60, 49, 23.5, 20.6], [42, 73, 19.5 + heavy * 2, 14 + heavy], { leg: 13, legW: 7.4 + heavy * 1.6 });
      else if (st === 1) S([64, 30, 16.6, 14.8], [41, 58, 18.5 + heavy, 10.4 + heavy * 1.5], { leg: 27, legW: 5 + heavy * 1.6, neck: 7.5 });
      else S([64, 36, 19.4, 17.2], [40, 64, 24 + heavy * 2.6, 15.2 + heavy * 2.6], { leg: 21, legW: 7 + heavy * 3.4, neck: 12 });
      if (heavy){ R.h.y += [1, 4, 5][st]; R.h.rx *= 1.04; }
      if (stout) R.b.ry *= 1.08;
      R.h.turn = 1; R.hoof = c === 'hoof' || (c === 'heavy' && genes.snout === 'pig');
      if (long){ const L = [[62, 35, 18.5, 16.6], [66, 21.5, 13.6, 12.2], [66, 24, 15.2, 13.6]][st]; R.h = { x: L[0], y: L[1], rx: L[2], ry: L[3], turn: 1 }; R.b = { x: 40, y: [73, 62, 64][st], rx: [17.5, 16.5, 21][st], ry: [12, 9.6, 13.6][st] }; R.neck = [11, 7, 10.5][st]; R.legW = [6.4, 4.4, 5.8][st]; }
    } else if (plan === 'bird'){
      if (st === 0) S([50, 49, 24, 21.5], [50, 75, 20.5, 16.5], { leg: 4, wing: [9, 11] });
      else if (st === 1) S([50, 33, 16.8, 15.4], [50, 62, 13.4, 17], { leg: 16, wing: [6, 16] });
      else S([50, 37, 19.4, 17.6], [50, 67, 19, 22.5], { leg: 6, wing: [8, 19] });
      if (genes.body === 'wader' || long){ const L = [[50, 43, 20, 17.6], [57, 19, 11.6, 10.4], [58, 20.5, 12.6, 11.2]][st]; R.h = { x: L[0], y: L[1], rx: L[2], ry: L[3], turn: st ? 0.8 : 0 }; R.b = { x: [50, 45, 44][st], y: [70, 55, 55.5][st], rx: [15, 13.5, 18.5][st], ry: [12, 10, 13][st] }; R.leg = [13, 29, 27][st]; R.neck = [7, 4.8, 6.4][st]; R.wader = true; R.wing = [[8, 9], [9, 9], [13, 11]][st]; }
      if (side) R.h.turn = 1;
    } else if (plan === 'low'){
      if (st === 0) S([63, 63, 22, 19], [38, 77, 21, 12.5], { leg: 6, legW: 7.5, neck: 9 });
      else if (st === 1) S([68, 50, 15.4, 13.4], [37, 69, 19.5, 9.4], { leg: 14, legW: 5, neck: 7 });
      else S([67, 55, 18.4, 16], [36, 72.5, 26, 14.6], { leg: 7, legW: 8.6, neck: 11 });
      R.h.turn = 1; if (genes.ears === 'gills' || genes.snout === 'flatbill'){ R.b.ry *= 0.84; R.b.y += 2; R.sleek = true; }
    } else if (plan === 'whale'){
      if (st === 0) S([57, 66, 26, 22.5], [44, 71, 30, 19]); else if (st === 1) S([64, 66, 18.5, 16], [42, 72, 35, 13]); else S([62, 63, 24, 21], [43, 69, 38, 21]);
      R.h.turn = 0.85;
    } else if (plan === 'seal'){
      if (st === 0) S([59, 60, 22.5, 19.6], [42, 78, 29, 14]); else if (st === 1) S([64, 43, 15.4, 13.6], [43, 74, 26, 11]); else S([63, 45, 18.6, 16.6], [42, 74, 30, 16]);
      R.h.turn = 0.8; R.neck = [16, 13, 20][st];
    } else if (plan === 'frog'){
      if (st === 0) S([50, 60, 26, 18.5], [50, 78, 21, 13]); else if (st === 1) S([50, 40, 18, 12.8], [50, 61, 11.4, 14]); else S([50, 52, 25, 17.4], [50, 74, 24, 17]);
      if (side) R.h.turn = 0.8;
    }
    R.plan = plan;
    // the way it was raised (zoo/living.js)
    const bu = st === 2 ? genes.build : null; R.build = bu;
    if (bu === 'sporty'){ R.b.rx *= 0.88; R.h.rx *= 0.96; R.h.ry *= 0.96; R.b.ry *= 0.96; if (plan === 'quad'){ R.b.y -= 3; R.h.y -= 2; } }
    if (bu === 'chonky'){ R.b.rx *= plan === 'whale' ? 1.04 : 1.18; R.b.ry *= 1.06; R.h.rx *= 1.06; if (R.feet) R.feet[0] += 2; if (R.haunch) R.haunch[0] += 2.6; }
    if (bu === 'fluffy') R.fluff = 1;
    // room for tall ears, horns and hats: the whole animal is drawn a little smaller, its feet where they were
    const up = { huge: 1.3, long: 1.75, spear: 1.35, bat: 0.95, point: 0.72, tufts: 0.35, perk: 0.8, casque: 0.55, big: 0.12, fluffy: 0.1, leaf: 0.3 }[genes.ears] || 0.05;
    const hat = genes.wear && genes.wear.head ? { party: 1.0, tophat: 0.95, gold: 0.72, straw: 0.7, cap: 0.8, bow: 0.4, bluebow: 0.4, flowers: 0.35 }[genes.wear.head] || 0 : 0;
    let ex = Math.max(up, { horn: [0.62, 0.8, 1.1][st], horns: 0.62, quills: 0.42, mane: st === 2 ? 0.5 : 0.25, mohawk: 0.4 }[genes.extra] || 0, hat, genes.eyes === 'bulge' ? 0.35 : 0, st === 1 ? 0.45 : 0.12);
    if (genes.wild && H.wild) ex = Math.max(ex, H.wild.up(genes, st)); R.up = ex; const topY = R.h.y - R.h.ry * (1 + ex) - 2; R.k = Math.min(1, (D.GROUND + 3) / (D.GROUND + 3 - topY + 0.01) * ((D.GROUND + 3 - 1) / (D.GROUND + 3))); if (topY >= 1) R.k = 1; R.dx = 0;
    // and sideways, for wide ears, wings and tails: the whole of it stays in the square
    const w = Math.max(R.h.rx * ({ big: 1.9, gills: 1.55, fluffy: 1.42, huge: 1.36, leaf: 1.8, flop: 1.3 }[genes.ears] || 1.08), genes.extra === 'mane' ? R.h.rx * (st === 2 ? 1.62 : 1.3) : 0), W = genes.extra === 'batwings' ? R.b.rx * 0.55 + [21, 27, 31][st] : 0, tk = [0.72, 0.78, 1][st];
    const T = plan === 'whale' ? R.b.rx + 15 : plan === 'seal' ? R.b.rx + 12 : plan === 'frog' ? 0 : R.b.rx * (plan === 'quad' || plan === 'low' ? 0.86 : 0.72) + ({ curl: 21, long: genes.ears === 'gills' ? 32 : 26, feather: 14, ringed: 26, bushy: 26, tabby: 23, fluff: 28, puff: 9, tuft: 17, plume: 25, prop: 28, thin: 18, paddle: 31, spiral: 24, stub: 6 }[genes.tail] || 2) * tk;
    const lo = Math.min(R.h.x - w, R.b.x - Math.max(T, W, R.b.rx)), hi = Math.max(R.h.x + w, R.b.x + Math.max(R.b.rx, W)), k = R.k = Math.min(R.k, 97 / (hi - lo)), l2 = 50 + (lo - 50) * k, h2 = 50 + (hi - 50) * k; if (l2 < 1.5) R.dx = 1.5 - l2; else if (h2 > 98.5) R.dx = 98.5 - h2;
    return R;
  }
  D.rig = rigOf;

  // ---------- coats ----------
  const spots = (g, list, t, r) => { g.fillStyle = t; for (const [x, y, k] of list) g.fill(H.oval(x, y, r * (k || 1), r * (k || 1) * 0.86, x * 0.3)); };
  const wedge = (g, t, x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; g.fillStyle = t; g.fill(H.poly([[x0 - nx * 1.2, y0 - ny * 1.2], [mix(x0, x1, 0.6) - nx * 1.3, mix(y0, y1, 0.6) - ny * 1.3], [x1, y1, 1], [mix(x0, x1, 0.6) + nx * 1.3, mix(y0, y1, 0.6) + ny * 1.3], [x0 + nx * 1.2, y0 + ny * 1.2]], true)); };
  function coatOnHead(g, path, h, genes, C, st){
    const { x, y, rx, ry, turn } = h, X = u => x + (u + turn * 0.2 * (1 - u * u * 0.6)) * rx, Y = v => y + v * ry, P = (cx, cy, w, l, t, o = {}) => H.fill(g, H.blob(cx, cy, w, l, o), t, { x: cx, y: cy, r: Math.max(w, l) * 1.05 }, { line: false, flat: 1 });
    H.inside(g, path, () => {
      if (genes.morph === 'twotone' && C.fur2){ g.save(); g.beginPath(); g.rect(X(0), y - ry * 2, rx * 3, ry * 4); g.clip(); H.fill(g, path, C.fur2, { x, y, r: rx }, { line: false }); g.restore(); }
      switch (genes.mark){
        case 'face': if (genes.snout === 'beak'){ for (const s of [-1, 1]) P(X(s * 0.4), Y(0.06), rx * 0.5, ry * 0.62, C.belly); P(X(0), Y(0.45), rx * 0.5, ry * 0.42, C.belly); } // an owl's two discs
          else { for (const s of [-1, 1]) P(X(s * 0.36), Y(-0.02), rx * 0.42, ry * 0.42, C.belly); P(X(0), Y(0.42), rx * 0.66, ry * 0.5, C.belly); } break;
        case 'tux': for (const s of [-1, 1]) P(X(s * 0.4), Y(0.12), rx * 0.47, ry * 0.56, C.belly); P(X(0), Y(0.6), rx * 0.62, ry * 0.5, C.belly); if (genes.snout === 'clownbill') for (const s of [-1, 1]) wedge(g, C.fur.base, X(s * 0.62), Y(0.02), X(s * 0.98), Y(0.2), 1.6); break;
        case 'mask': if (genes.ears === 'none'){ P(X(0), Y(0.2), rx * 0.78, ry * 0.62, C.belly); const E = H.eyeSpots(h, st, genes, C); for (const s of [-1, 1]){ const e = s < 0 ? E.l : E.r; g.fillStyle = C.dark.base; g.fill(H.poly([[e[0] - s * E.er * 1.1, e[1] - E.er * 1.2], [e[0] + s * E.er * 1.5, e[1] - E.er * 0.4], [e[0] + s * E.er * 3.4, e[1] + E.er * 1.9], [e[0] + s * E.er * 1.6, e[1] + E.er * 1.9], [e[0] - s * E.er * 0.7, e[1] + E.er * 1.3]], true)); } } // a sloth
          else { for (const s of [-1, 1]){ P(X(s * 0.44), Y(-0.42), rx * 0.2, ry * 0.15, C.white); P(X(s * 0.68), Y(0.36), rx * 0.34, ry * 0.36, C.white, { spikes: [{ a: s > 0 ? -0.6 : PI - 1.2, b: s > 0 ? 1.2 : PI + 0.6, n: 4, amp: 0.2, lean: s }] }); wedge(g, C.dark.c[2] > 30 ? C.fur.shade : C.fur.shade, X(s * 0.4), Y(0.25), X(s * 0.5), Y(0.95), rx * 0.2); } P(X(0), Y(0.46), rx * 0.42, ry * 0.36, C.white); } break;
        case 'tiger': P(X(0), Y(0.62), rx * 0.72, ry * 0.46, C.belly); for (const s of [-1, 1]) P(X(s * 0.42), Y(-0.3), rx * 0.24, ry * 0.2, C.belly);
          wedge(g, C.dark.base, X(0), Y(-1.05), X(0), Y(-0.42), rx * 0.13); for (const s of [-1, 1]){ wedge(g, C.dark.base, X(s * 0.27), Y(-1.0), X(s * 0.2), Y(-0.5), rx * 0.12); for (const [v, l] of [[-0.02, 0.3], [0.26, 0.36], [0.54, 0.28]]) wedge(g, C.dark.base, x + s * rx * 1.04, Y(v - 0.06), x + s * rx * (1.0 - l) , Y(v), rx * 0.13); } break;
        case 'zebra': for (const i of [-1, 0, 1]) wedge(g, C.dark.base, X(i * 0.3), Y(-1.08), X(i * 0.16), Y(i ? -0.42 : -0.26), rx * 0.13); for (const s of [-1, 1]) for (const [v, l] of [[-0.42, 0.34], [-0.08, 0.26], [0.24, 0.32]]) wedge(g, C.dark.base, x + s * rx * 1.04, Y(v - 0.1), x + s * rx * (1 - l), Y(v), rx * 0.14); P(X(0), Y(0.72), rx * 0.52, ry * 0.42, C.belly); break;
        case 'patches': spots(g, [[X(-0.7), Y(-0.5), 1.1], [X(0.66), Y(-0.62), 1.2], [X(0.05), Y(-0.86), 1], [X(-0.88), Y(0.12), 0.9], [X(0.94), Y(0.02), 0.9]], C.dark.lit, rx * 0.15); break;
        case 'panda': { const E = H.eyeSpots(h, st, genes, C); for (const s of [-1, 1]){ const e = s < 0 ? E.l : E.r; g.save(); g.translate(e[0] + s * E.er * 0.22, e[1] + E.er * 0.24); g.rotate(s * 0.55); H.ball(g, 0, 0, E.er * 1.5, E.er * 1.95, C.dark, { line: false }); g.restore(); } break; }
        case 'bandit': { P(X(0), Y(0.55), rx * 0.62, ry * 0.46, C.belly); for (const s of [-1, 1]) P(X(s * 0.5), Y(-0.36), rx * 0.36, ry * 0.2, C.belly, {}); const E = H.eyeSpots(h, st, genes, C); for (const s of [-1, 1]){ const e = s < 0 ? E.l : E.r; g.fillStyle = C.patch.base; g.fill(H.poly([[e[0] - s * E.er * 1.75, e[1] - E.er * 0.2], [e[0], e[1] - E.er * 1.5], [e[0] + s * E.er * 1.7, e[1] - E.er * 0.7], [e[0] + s * E.er * 2.7, e[1] + E.er * 1.6], [e[0] + s * E.er * 0.6, e[1] + E.er * 1.7]], true)); } wedge(g, C.patch.base, X(0), Y(-1.05), X(0), Y(0.12), rx * 0.17); break; }
        case 'skunk': H.fill(g, H.poly([[X(-0.26), Y(-1.2)], [X(0.26), Y(-1.2)], [X(0.13), Y(-0.4)], [X(0.0), Y(0.14), 1], [X(-0.13), Y(-0.4)]], true), C.white, { x: X(0), y: Y(-0.6), r: rx * 0.8 }, { line: false }); break;
        case 'fleece': P(X(0), Y(0.24), rx * 0.68, ry * 0.62, C.belly); break;
        case 'bands': for (const s of [-1, 1]) for (const v of [0.02, 0.42]) wedge(g, C.belly.base, x + s * rx * 1.05, Y(v), x + s * rx * 0.66, Y(v + 0.08), rx * 0.14); break;
        case 'speckle': H.glow(g, X(0), Y(0.9), rx * 0.95, ry * 0.7, C.belly.c, 1, 0.6); spots(g, [[X(-0.6), Y(-0.6), 1], [X(-0.2), Y(-0.86), 0.7], [X(0.34), Y(-0.78), 1], [X(0.74), Y(-0.44), 0.7], [X(-0.86), Y(-0.2), 0.7], [X(0.02), Y(-0.56), 0.6]], C.dark.lit, rx * 0.075); break;
        case 'throat': H.glow(g, X(0), Y(0.86), rx * 0.95, ry * 0.72, C.belly.c, 1, 0.62); break;
        case 'belly': if (genes.ears === 'gills') break; P(X(0), Y(0.7), rx * 0.6, ry * 0.44, C.belly); break;
        case 'cheeks': break;
        case 'none': if (genes.extra === 'shell') spots(g, [[X(-0.6), Y(-0.55), 1.1], [X(0.1), Y(-0.8), 1.2], [X(0.6), Y(-0.6), 0.8]], C.fur.shade, rx * 0.09); if (genes.tail === 'flipper') P(X(0), Y(0.6), rx * 0.66, ry * 0.5, C.belly); if (genes.body === 'whale') H.glow(g, X(0), Y(0.9), rx * 0.9, ry * 0.6, C.belly.c, 0.9, 0.4); break;
        case 'spots': case 'stars': case 'hearts': case 'stripes': pattern(g, genes.mark, x, y - ry * 0.5, rx * 0.9, ry * 0.4, C, 0.7); break;
      }
      if (genes.wild && H.wild) H.wild.face(g, h, genes, C, st);
      if (genes.morph === 'starry') night(g, x, y, rx, ry, 9);
      if (genes.morph === 'golden') sheen(g, x, y, rx, ry);
      if (genes.build === 'glossy' && st === 2) shine(g, x, y, rx, ry);
      mud(g, x, y - ry * 0.2, rx, ry * 0.9, 1); mud(g, x, y, rx * 1.05, ry, 4);
    });
  }
  function pattern(g, k, x, y, rx, ry, C, q = 1){
    const at = [[-0.62, -0.3], [-0.2, -0.62], [0.24, -0.5], [0.64, -0.16], [-0.3, 0.14], [0.16, 0.06], [0.5, 0.42], [-0.68, 0.4]];
    if (k === 'stripes'){ for (let i = -2; i <= 2; i++) wedge(g, C.dark.lit, x + i * rx * 0.36, y - ry * 1.5, x + i * rx * 0.4, y + ry * 0.5, 3.4 * q); return; }
    g.fillStyle = k === 'spots' ? C.belly.lit : k === 'hearts' ? C.rose.base : 'hsla(47,95%,74%,1)';
    at.forEach(([u, v], i) => { const r = (1.7 + (i % 3) * 0.35) * q, X = x + u * rx, Y = y + v * ry; g.fill(k === 'stars' ? H.star(X, Y, r * 1.5) : k === 'hearts' ? H.heart(X, Y, r * 1.1) : H.oval(X, Y, r, r * 0.85)); });
  }
  const night = (g, x, y, rx, ry, n) => { for (let i = 0; i < n; i++){ const a = i * 2.4, r = Math.sqrt((i + 0.5) / n) * 0.92, X = x + Math.cos(a) * r * rx, Y = y + Math.sin(a) * r * ry; g.fillStyle = i % 3 ? 'rgba(226,232,255,0.95)' : 'rgba(255,232,160,1)'; g.fill(i % 3 ? H.oval(X, Y, 0.62, 0.62) : H.star(X, Y, 1.9, 0.34, 4)); } H.glow(g, x + rx * 0.2, y, rx * 0.8, ry * 0.7, [290, 70, 70], 0.22); };
  const sheen = (g, x, y, rx, ry) => { g.save(); g.globalAlpha = 0.5; const q = g.createLinearGradient(x - rx, y - ry, x + rx, y + ry); q.addColorStop(0.2, 'rgba(255,255,235,0)'); q.addColorStop(0.36, 'rgba(255,255,235,0.95)'); q.addColorStop(0.46, 'rgba(255,255,235,0)'); q.addColorStop(0.56, 'rgba(255,255,235,0.6)'); q.addColorStop(0.62, 'rgba(255,255,235,0)'); g.fillStyle = q; g.fillRect(x - rx * 1.6, y - ry * 1.6, rx * 3.2, ry * 3.2); g.restore(); };
  const shine = (g, x, y, rx, ry) => { line(g, 'rgba(255,255,255,0.72)', rx * 0.13, q => { q.ellipse(x, y, rx * 0.76, ry * 0.76, 0, PI * 1.1, PI * 1.38); }); line(g, 'rgba(255,255,255,0.72)', rx * 0.13, q => { q.ellipse(x, y, rx * 0.76, ry * 0.76, 0, PI * 1.46, PI * 1.49); }); };
  // splashes of mud, for one that needs a bath
  let muddy = false;
  const MUD = [[-0.55, -0.35, 0.2], [0.5, 0.2, 0.23], [-0.1, 0.55, 0.17], [0.68, -0.4, 0.13], [-0.72, 0.3, 0.13]];
  function mud(g, x, y, rx, ry, n){ if (!muddy) return; const m = Math.min(rx, ry); MUD.slice(0, n).forEach(([u, v, r], i) => { const X = x + u * rx, Y = y + v * ry, q = r * m * 1.35, p = H.poly([0, 1, 2, 3, 4, 5, 6].map(k => [X + Math.cos(k * 0.9 + i) * q * (k % 2 ? 1.25 : 0.85), Y + Math.sin(k * 0.9 + i) * q * (k % 3 ? 0.9 : 1.2)]), true); g.fillStyle = 'rgba(122,82,54,0.92)'; g.fill(p); H.glow(g, X - q * 0.3, Y - q * 0.35, q * 0.6, q * 0.4, [28, 45, 62], 0.7); g.fillStyle = 'rgba(122,82,54,0.92)'; g.fill(H.oval(X + q * 1.6, Y + q * 0.5, q * 0.22, q * 0.2)); }); }
  // turned: the body is seen from the side
  function coatOnBody(g, path, b, genes, C, st, turned){
    const { x, y, rx, ry } = b, P = (cx, cy, w, l, t, o = {}) => H.fill(g, H.blob(cx, cy, w, l, o), t, { x: cx, y: cy, r: Math.max(w, l) * 1.05 }, { line: false, flat: 1 });
    H.inside(g, path, () => {
      if (genes.morph === 'twotone' && C.fur2){ g.save(); g.beginPath(); g.rect(turned ? x - 60 : x, y - 60, turned ? 60 : 60, 120); g.clip(); H.fill(g, path, C.fur2, { x, y, r: rx }, { line: false }); g.restore(); }
      const pale = /belly|tux|face|snout|cheeks|mask|bandit|tiger|panda|throat|skunk|speckle/.test(genes.mark) || genes.tail === 'flipper' || genes.extra === 'shell';
      if (turned){ if (pale && genes.mark !== 'panda') H.glow(g, x + rx * 0.1, y + ry * 1.02, rx * 0.95, ry * 0.62, C.belly.c, 1, 0.5); }
      else if (genes.mark === 'tux') P(x, y + ry * 0.16, rx * 0.74, ry * 0.95, C.belly); else if (pale || genes.body === 'bird' || genes.body === 'squat') P(x, y + ry * 0.2, rx * (genes.mark === 'skunk' ? 0.44 : 0.64), ry * 0.74, C.belly);
      switch (genes.mark){
        case 'tiger': if (turned) for (let i = -2; i <= 2; i++) wedge(g, C.dark.base, x + i * rx * 0.34 - 1, y - ry * 1.05, x + i * rx * 0.34 + 1, y + ry * (i % 2 ? 0.1 : 0.34), 3); else for (const s of [-1, 1]) for (const k of [-0.42, -0.02, 0.4]) wedge(g, C.dark.base, x + s * rx * 1.05, y + ry * (k - 0.08), x + s * rx * 0.55, y + ry * k, 2.7); break;
        case 'zebra': for (let i = -3; i <= 3; i++) wedge(g, C.dark.base, x + i * rx * 0.27 - 0.5, y - ry * 1.08, x + i * rx * 0.25 + 1.6, y + ry * (i % 2 ? 0.45 : 0.75), 2.9); break;
        case 'patches': { const n = [[-0.7, -0.3], [-0.32, -0.62], [0.06, -0.24], [0.44, -0.6], [0.74, -0.1], [-0.42, 0.18], [0.3, 0.3], [-0.86, 0.28], [0.66, 0.5]]; n.forEach(([u, v], i) => { const X = x + u * rx, Y = y + v * ry, r = 3.5 + (i % 3) * 0.7; g.fillStyle = C.dark.lit; g.fill(H.poly([0, 1, 2, 3, 4, 5].map(k => [X + Math.cos(k * 1.047 + i) * r * (k % 2 ? 1.1 : 0.92), Y + Math.sin(k * 1.047 + i) * r * 0.9]), true)); }); break; }
        case 'panda': if (turned){ g.fillStyle = C.dark.base; g.fill(H.oval(x + rx * 0.62, y, rx * 0.4, ry * 1.3, 0.15)); } else { H.fill(g, H.blob(x, y - ry * 0.75, rx * 1.3, ry * 0.52), C.dark, { x, y: y - ry * 0.7, r: rx }, { line: false }); } break;
        case 'skunk': if (turned) H.fill(g, H.poly([[x - rx * 1.2, y - ry * 1.3], [x + rx, y - ry * 1.3], [x + rx * 0.9, y - ry * 0.5], [x, y - ry * 0.36], [x - rx * 1.1, y - ry * 0.1]], true), C.white, { x, y: y - ry, r: rx }, { line: false }); break;
        case 'bands': for (let i = -3; i <= 3; i++) wedge(g, i % 2 ? C.belly.base : C.dark.lit, x + i * rx * 0.28, y - ry * 1.1, x + i * rx * 0.3 + 1.5, y + ry * 0.6, 3); break;
        case 'speckle': spots(g, [[x - rx * 0.6, y - ry * 0.2, 1.2], [x - rx * 0.34, y - ry * 0.54, 0.8], [x - rx * 0.1, y - ry * 0.26, 1], [x - rx * 0.82, y - ry * 0.02, 0.7], [x - rx * 0.42, y - ry * 0.06, 0.6], [x + rx * 0.1, y - ry * 0.7, 0.8]], C.dark.lit, 1.7); break;
        case 'spots': case 'stars': case 'hearts': case 'stripes': pattern(g, genes.mark, x, y - (turned ? ry * 0.15 : 0), rx * 0.95, ry * 0.8, C); break;
      }
      if (genes.wild && H.wild) H.wild.coat(g, b, genes, C, st, turned);
      if (genes.morph === 'starry') night(g, x, y, rx, ry, 11);
      if (genes.morph === 'golden') sheen(g, x, y, rx, ry);
      if (genes.build === 'glossy' && st === 2) shine(g, x, y, rx, ry);
      mud(g, x, y, rx, ry, 5);
    });
  }

  // ---------- tails. (x, y): where it begins; it goes to the left. k: size, wag: how far it swings ----------
  function tail(g, kind, x, y, k, C, st, wag, genes){
    const F = genes.morph === 'twotone' && C.fur2 ? C.fur2 : C.fur, L = (...a) => a.map(([u, v]) => [x - u * k, y + v * k + wag * u * 0.12]);
    const bush = (pts, t, sp) => { const p = H.poly(pts, true); H.fill(g, p, t, { x: pts[2][0], y: pts[2][1], r: 14 * k }); return p; };
    switch (kind){
      case 'curl': if (genes.snout === 'pig'){ line(g, F.line, 3.6 * k, q => { q.moveTo(x + 2, y); q.bezierCurveTo(x - 9 * k, y + 3 * k, x - 9 * k, y - 8 * k, x - 4.5 * k, y - 5 * k); q.bezierCurveTo(x - 2 * k, y - 2 * k, x - 9 * k, y + 1 * k, x - 11 * k, y - 4 * k); }); line(g, F.base, 1.9 * k, q => { q.moveTo(x + 2, y); q.bezierCurveTo(x - 9 * k, y + 3 * k, x - 9 * k, y - 8 * k, x - 4.5 * k, y - 5 * k); q.bezierCurveTo(x - 2 * k, y - 2 * k, x - 9 * k, y + 1 * k, x - 11 * k, y - 4 * k); }); break; }
        for (const [c, w] of [[F.line, 5.2 * k], [F.base, 3 * k]]) line(g, c, w, q => { q.moveTo(x + 3, y + 3); q.bezierCurveTo(x - 14 * k, y + 8 * k, x - 22 * k, y - 10 * k, x - 15 * k, y - 22 * k); q.bezierCurveTo(x - 10 * k, y - 29 * k, x - 2 * k, y - 22 * k, x - 7 * k, y - 18 * k); q.bezierCurveTo(x - 10 * k, y - 16 * k, x - 12 * k, y - 20 * k, x - 9.5 * k, y - 21 * k); }); break;
      case 'long': if (genes.ears === 'gills'){ const p = bush(L([-4, -4], [12, -8], [24, -10], [32, -5, 1], [24, 4], [10, 5], [-4, 4]), F); H.inside(g, p, () => H.glow(g, x - 18 * k, y - 8 * k, 16 * k, 5 * k, C.gill.c, 0.4)); } else bush(L([-4, -5], [10, -1], [20, -3], [27, -1], [21, 5], [8, 7], [-4, 6]), F); break;
      case 'stub': H.ball(g, x - 1.5 * k, y, 4.6 * k, 4 * k, F); break;
      case 'feather': for (const [a, l] of [[0.55, 12], [0.1, 14], [-0.35, 12]]){ g.save(); g.translate(x + 3 * k, y); g.rotate(a + wag * 0.03); H.fill(g, H.oval(-l * k * 0.62, 0, l * k * 0.62, 3.4 * k), F, { x: -l * k * 0.6, y: 0, r: 8 * k }); g.restore(); } break;
      case 'ringed': case 'bushy': case 'tabby': { const w = { ringed: 12.5, bushy: 11.5, tabby: 7 }[kind] * k * (st === 1 ? 0.72 : 1), up = kind === 'tabby' ? 24 : 25, pts = [[x + 3, y + 3], [x - 17 * k - wag, y + 7 * k], [x - 23 * k - wag * 2, y - 8 * k], [x - 13 * k - wag * 2.4, y - up * k]]; const p = H.tube(g, pts, w, F), bez = u => { const v = 1 - u; return [0, 1].map(i => v * v * v * pts[0][i] + 3 * v * v * u * pts[1][i] + 3 * v * u * u * pts[2][i] + u * u * u * pts[3][i]); };
        const ring = kind === 'ringed' ? C.belly.c[2] < 40 ? C.belly : C.dark : kind === 'bushy' ? C.patch : C.dark; for (const u of kind === 'tabby' ? [0.3, 0.52, 0.74] : [0.28, 0.52, 0.76]){ const a = bez(u - 0.055), b = bez(u + 0.055); g.lineCap = 'butt'; g.strokeStyle = ring.base; g.lineWidth = w - LW; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } const t = pts[3]; H.ball(g, t[0], t[1], w * 0.46, w * 0.46, ring, { line: false }); break; }
      case 'fluff': { const p = bush(L([-4, -2], [8, -3], [18, -16], [25, -24, 1], [27, -8], [19, 7], [4, 8], [-4, 5]), F); H.inside(g, p, () => { H.fill(g, H.poly(L([13, -15], [18, -19], [28, -30], [32, -8], [25, -7], [22, -11, 1], [19, -8]), true), C.dark.c[2] > 26 ? C.white : C.dark, { x: x - 23 * k, y: y - 16 * k, r: 10 * k }, { line: false }); }); break; }
      case 'puff': { const w = genes.mark === 'wool' || genes.mark === 'fleece' ? F : C.white; H.fill(g, H.blob(x - 3 * k, y - 1, 6.2 * k, 5.8 * k, { spikes: [{ a: 0, b: TAU, n: 11, amp: 0.16, even: 1, lean: 1 }] }), w, { x: x - 3 * k, y, r: 6 * k }); break; }
      case 'tuft': H.tube(g, [[x + 2, y], [x - 11 * k - wag, y + 1 * k], [x - 13 * k - wag * 2, y + 15 * k]], 3 * k, F); H.fill(g, H.poly([[x - 16 * k - wag * 2, y + 13 * k], [x - 13 * k - wag * 2, y + 10 * k], [x - 10 * k - wag * 2, y + 13 * k], [x - 10.5 * k - wag * 2, y + 19 * k], [x - 14 * k - wag * 2.2, y + 24 * k, 1], [x - 17 * k - wag * 2, y + 19 * k]], true), C.dark, { x: x - 13 * k, y: y + 15 * k, r: 6 * k }); break;
      case 'plume': { const p = bush(L([-4, 0], [6, 7], [18, 4], [25, -12], [22, -30], [10, -36], [6, -29, 1], [13, -22], [10, -8], [2, -4]), F); H.inside(g, p, () => H.fill(g, H.poly(L([6, 2], [14, -2], [19, -14], [16, -28], [7, -33], [12, -20], [12, -8]), true), C.white, { x: x - 14 * k, y: y - 20 * k, r: 12 * k }, { line: false })); break; }
      case 'prop': H.tube(g, [[x + 5, y - 2], [x - 6 * k, y + 13 * k], [x - 25 * k, y + 9 * k]], 6.4 * k, F); break;
      case 'thin': H.tube(g, [[x + 3, y + 2], [x - 10 * k, y + 8 * k], [x - 17 * k, y - 3 * k - wag]], 3.4 * k, F); break;
      case 'paddle': { const p = bush(L([-5, -4], [8, -8], [24, -8], [31, 0], [24, 7], [8, 6], [-5, 4]), C.bill); H.inside(g, p, () => { for (let i = -2; i < 8; i++) for (const s of [-1, 1]) line(g, C.bill.dim, 0.7, q => { q.moveTo(x - (i * 4) * k, y - 9 * k * s); q.lineTo(x - (i * 4 + 9) * k, y + 9 * k * s); }); }); break; }
      case 'fluke': case 'spoon': break; // part of the body
      case 'spiral': { const cx = x - 13 * k, cy = y - 4 * k; for (const [c, w] of [[F.line, 6.4 * k], [F.base, 4 * k]]) line(g, c, w, q => { q.moveTo(x + 5, y + 2); q.quadraticCurveTo(x - 6 * k, y + 9 * k, cx, cy + 9 * k); for (let i = 0; i <= 40; i++){ const a = PI / 2 + i / 40 * TAU * 1.35, r = (9 - i / 40 * 7) * k; q.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } }); break; }
      case 'flipper': break;
    }
  }

  // ---------- feet and paws ----------
  function foot(g, x, y, rx, ry, C, genes, o = {}){ // a foot seen from the front, with toes
    const t = o.t || C.fur; if (o.web){ H.fill(g, H.poly([[x - rx * 1.05, y + ry * 0.9], [x - rx * 0.6, y - ry * 0.7], [x + rx * 0.6, y - ry * 0.7], [x + rx * 1.05, y + ry * 0.9], [x + rx * 0.35, y + ry * 0.55], [x, y + ry * 1.05], [x - rx * 0.35, y + ry * 0.55]], true), C.beak, { x, y, r: rx }); return; }
    H.ball(g, x, y, rx, ry, t); if (o.pad){ H.glow(g, x, y + ry * 0.18, rx * 0.42, ry * 0.42, C.pink.c, 0.95, 0.75); for (const k of [-1, 0, 1]) H.glow(g, x + k * rx * 0.44, y - ry * 0.44, rx * 0.16, ry * 0.2, C.pink.c, 0.95, 0.7); } else for (const k of [-0.33, 0.33]) line(g, t.line, 0.75, q => { q.moveTo(x + k * rx, y + ry * 0.36); q.lineTo(x + k * rx * 1.08, y + ry * 0.82); });
  }
  // a leg from the side: its shape first (joined to the body by whoever draws it), then what is on it
  const legPath = q => H.limb([[q.x0, q.y0], [(q.x0 + q.x1) / 2 + q.bend, (q.y0 + q.y1) / 2], [q.x1, q.y1 - q.w * 0.42]], q.w * 1.16, q.w);
  function legEnd(g, q, C, R, far){
    const { x1, y1, w, x0, y0 } = q, t = far ? { ...R.limb, lit: R.limb.dim, hi: R.limb.base, base: R.limb.dim } : R.limb;
    if (R.striped) for (const u of [0.5, 0.7]) line(g, C.dark.base, w * 0.24, z => { const X = mix(x0, x1, u) + q.bend * 0.7, Y = mix(y0, y1, u); z.moveTo(X - w * 0.34, Y); z.lineTo(X + w * 0.34, Y + 0.6); });
    if (R.st === 1 && R.leg > 16 && !far){ const X = (x0 + x1) / 2 + q.bend * 0.5, Y = mix(y0, y1, 0.6); line(g, t.shade, 0.8, z => { z.moveTo(X - w * 0.34, Y); z.quadraticCurveTo(X, Y + 1.5, X + w * 0.34, Y); }); } // knobbly knees
    if (R.hoof){ const p = H.poly([[x1 - w * 0.58, y1 - w * 0.62], [x1 + w * 0.58, y1 - w * 0.62], [x1 + w * 0.76, y1 + 1.4], [x1 - w * 0.66, y1 + 1.4]]); H.fill(g, p, C.hoof, { x: x1, y: y1 - w * 0.2, r: w }); }
    else if (R.c === 'heavy')g.onSkin(() => { for (const k of [-0.3, 0.05, 0.4]) H.ball(g, x1 + k * w, y1 - 0.6, w * 0.15, 1.6, C.ivory, { line: false }); });
    else { const f = R.footTone || t, a = R.st === 1 ? 1.25 : 1; H.ball(g, x1 + w * 0.2, y1 - 0.4, w * 0.76 * a, w * 0.46, f); for (const k of [0.25, 0.62]) line(g, f.line, 0.65, z => { z.moveTo(x1 + w * k * a, y1 + w * 0.02); z.lineTo(x1 + w * (k + 0.05) * a, y1 + w * 0.26); }); }
  }

  // a leg somebody built (zoo/inventor.js): genes.leg is 'three' for one who was born with three, or the paint of the made one it wears. It
  // is the right one in front: a soft cup, two thin rods, a round joint with a bolt, a painted shin and a rubber foot. pts: shoulder, elbow, ground
  const PAINT = D.PAINT = { brass: [41, 78, 56], sea: [184, 58, 48], poppy: [356, 78, 60] }, METAL = [214, 18, 64], RUBBER = [262, 16, 34], made = leg => !!leg && Object.prototype.hasOwnProperty.call(PAINT, leg);
  function madeLeg(g, leg, pts, w, step = 1){
    { const [a, b, c] = pts, long = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]); w *= Math.max(0.74, Math.min(1, long / (w * 3))); } // a baby's is short, so everything on it is smaller
    const c = H.tone(PAINT[leg]), m = H.tone(METAL), r = H.tone(RUBBER), [[x0, y0], [x1, y1], [x2, y2]] = pts, l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l, ny = (x2 - x1) / l;
    H.tube(g, [[x0, y0], [mix(x0, x1, 0.5), mix(y0, y1, 0.5)], [x1, y1]], w * 0.62, m); H.tube(g, [[x1, y1], [mix(x1, x2, 0.5), mix(y1, y2, 0.5)], [x2, y2 - w * 0.3]], w * 0.86, c);
    line(g, c.hi, w * 0.16, q => { q.moveTo(mix(x1, x2, 0.25) + nx * w * 0.16, mix(y1, y2, 0.25) + ny * w * 0.16); q.lineTo(mix(x1, x2, 0.7) + nx * w * 0.16, mix(y1, y2, 0.7) + ny * w * 0.16); });
    H.ball(g, x0, y0, w * 0.78, w * 0.62, c); H.ball(g, x1, y1, w * 0.52, w * 0.52, m); H.ball(g, x1, y1, w * 0.18, w * 0.18, r, { line: false }); H.ball(g, x2 + w * 0.14 * step, y2, w * 0.78, w * 0.44, r);
  }

  // speed: most new pictures differ from an older one only in the face (a blink, a passing mood). What lies under the face is
  // kept for the last few hundred, by everything that shapes it; a mood that also moves the arms, ears, tail or head has its own.
  const faceless = new Map(); let faceRoom = 0; const FACES = 10e6; // bytes
  function under(key){ const k = faceless.get(key); if (k){ faceless.delete(key); faceless.set(key, k); } return k; }
  function keepUnder(key, g, R){ const k = g.keep(); k.R = Object.assign({}, R, { h: Object.assign({}, R.h), b: Object.assign({}, R.b) }); k.size = g.N * g.N * 7; faceless.set(key, k); faceRoom += k.size; for (const [q, v] of faceless){ if (faceRoom <= FACES) break; faceless.delete(q); faceRoom -= v.size; } }

  // ---------- the animal, in three layers from back to front ----------
  function paint(g, genes, st, o){
    muddy = !!o.mud; const C = H.palette(genes, o.wilt), R = rigOf(genes, st, o.pose), { h, b, plan } = R, layer = o.layer || 'all', G = D.GROUND, mood = o.wilt ? 'sick' : o.mood || 'happy', m = H.MOODS[mood] || H.MOODS.happy, arms0 = o.pose === 'curl' ? '' : m.arms || '';
    const ph = (o.frame || 0) / 8 * TAU, walk = o.pose === 'side', swing = walk ? Math.sin(ph) : 0, hop3 = genes.leg === 'three' && walk, bob = hop3 ? Math.max(0, Math.cos(ph + PI)) * [3, 4.4, 4][st] : walk ? Math.abs(Math.sin(ph)) * (st === 1 ? 1.8 : 1.2) : 0; // on three legs it goes in little bounds, over the one in front
    const mark = genes.mark, ex = genes.extra, twin = genes.morph === 'twotone' ? C.fur2 : null;
    R.limb = mark === 'panda' ? C.dark : C.fur; R.footTone = /panda|bandit/.test(mark) ? C.dark : mark === 'mask' && genes.ears !== 'none' ? C.belly : genes.ears === 'none' && genes.snout === 'flatbill' ? C.bill : null; R.striped = mark === 'zebra';
    if (mark === 'wool'){ R.limb = C.belly; }
    if (genes.sp === 'redpanda') R.limb = C.belly;
    const big = o.big !== false; g.save(); g.lineJoin = 'round';
    g.translate(50 + R.dx, G); g.scale(R.k, R.k); g.translate(-50, -G);
    if (walk){ h.y -= bob; b.y -= bob * 0.7; } if (o.wilt){ h.y += 3; } if (m.dn && plan !== 'whale' && !o.still) h.y += h.ry * m.dn * (R.long || R.wader ? 2.2 : plan === 'teddy' || plan === 'cat' || plan === 'bird' ? 1 : 1.25); if (m.fw && h.turn) h.x += h.rx * m.fw; // feelings: the head hangs, or is held high if (o.breath) h.y += 100 / g.N / R.k; // breathing in: the head goes down by one dot
    const wool = mark === 'wool' || mark === 'fleece', fl = R.fluff ? 1 : 0;
    const bodySpikes = wool ? [{ a: 0, b: TAU, n: Math.round((b.rx + b.ry) * 0.42), amp: 0 }] : fl ? [{ a: 0, b: TAU, n: 24, amp: 0.13, even: 1, lean: 1 }] : null;
    const cloud = (cx, cy, rx, ry, n) => { const p = new Path2D(), q = []; for (let i = 0; i <= n; i++){ const a = i / n * TAU - PI / 2; q.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } p.moveTo(...q[0]); for (let i = 0; i < n; i++){ const a = q[i], c = q[i + 1], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, d = Math.hypot(c[0] - a[0], c[1] - a[1]) * 0.62, l = Math.hypot(mx - cx, my - cy) || 1; p.bezierCurveTo(a[0] + (a[0] - cx) / l * d * 0.8, a[1] + (a[1] - cy) / l * d * 0.8, c[0] + (c[0] - cx) / l * d * 0.8, c[1] + (c[1] - cy) / l * d * 0.8, c[0], c[1]); } p.closePath(); return p; };
    const bodyPath = (bb, extra = {}) => wool ? cloud(bb.x, bb.y, bb.rx * 0.98, bb.ry * 0.96, st === 0 ? 11 : 13) : H.blob(bb.x, bb.y, bb.rx, bb.ry, Object.assign({ cheek: plan === 'teddy' || plan === 'cat' || plan === 'bird' ? 0.12 : 0 }, bodySpikes ? { spikes: bodySpikes } : {}, extra));

    const same = layer === 'all' && o.pose !== 'curl' ? [lookOf(genes), st === 2 ? genes.build || '' : '', st, g.N, o.pose, walk ? (o.frame || 0) % 8 : 0, o.wilt ? 1 : 0, muddy ? 1 : 0, o.still ? 1 : 0, arms0, mood === 'love' ? 1 : 0, m.tail || 0, m.dn || 0, m.fw || 0, m.ear || 0, m.ear2 == null ? '' : m.ear2].join('~') : null, had = same && under(same);
    if (had){ g.back(had); const { h: h2, b: b2, ...rest } = had.R; Object.assign(R, rest); Object.assign(h, h2); Object.assign(b, b2); }
    // ----- behind: tail, wings, shell, quills
    if (had); else if (layer === 'all' || layer === 'back'){
      const k = [0.72, 0.78, 1][st] * (genes.tail === 'plume' && st === 0 ? 1.1 : 1), turned = plan === 'quad' || plan === 'low', tx = turned ? b.x - b.rx * 0.86 : b.x - b.rx * 0.72, ty = turned ? b.y - b.ry * 0.3 : Math.min(b.y + b.ry * 0.52, 84);
      if (m.tail){ g.save(); g.translate(tx, ty); g.rotate(m.tail * (/curl|plume|fluff|ringed|bushy|tabby/.test(genes.tail) ? 0.6 : 1)); g.translate(-tx, -ty); }
      if (plan !== 'whale' && plan !== 'seal' && !(plan === 'frog')) tail(g, genes.tail, tx, /tuft/.test(genes.tail) && !turned ? ty - 8 : genes.tail === 'prop' && !turned ? 82 : genes.tail === 'puff' && !turned ? 82 : genes.tail === 'stub' && !turned ? 80 : ty, k, C, st, walk ? swing * 1.6 : 0, genes);
      if (m.tail) g.restore();
      if (genes.wild && H.wild) H.wild.back(g, R, genes, C, st, turned);
      if (ex === 'batwings') wings(g, b, C, st, turned, walk ? swing : arms0 === 'up' ? 1.1 : /hug|cover|cheeks|belly|droop/.test(arms0) ? -1.1 : 0);
      if (ex === 'quills' && !turned){ H.fill(g, H.blob(b.x, b.y - 1, b.rx * 1.2, b.ry * 1.06, { spikes: [{ a: PI * 0.85, b: PI * 2.15, n: 13, amp: 0.2, even: 1, lean: 1 }] }), C.dark, { x: b.x, y: b.y, r: b.rx * 1.3 }); }
      if (ex === 'shell' && !turned && plan !== 'whale') H.ball(g, b.x, b.y, b.rx * 1.35, b.ry * 1.1, C.dark);
    }
    // ----- body
    if (had); else if (layer === 'all' || layer === 'body'){
      if (plan === 'teddy') teddy(); else if (plan === 'cat') cat(); else if (plan === 'quad' || plan === 'low') quad(); else if (plan === 'bird') bird(); else if (plan === 'whale') whale(); else if (plan === 'seal') seal(); else frog();
      if (root.ZooHDWear && genes.wear) root.ZooHDWear.neck(g, genes, R, C);
      if (plan !== 'whale') g.drop(H.oval(h.x - h.turn, h.y + 2.4, h.rx * 0.98, h.ry * 0.99)); // the shade under the chin
    }
    // ----- head
    if (layer === 'all' || layer === 'head'){
      if (layer === 'head') g.save();
      head(); if (layer === 'head') g.restore();
    }
    g.restore();
    return R;

    function leaf(x, y, r){ const p = H.poly([[x - r * 0.5, y + r * 0.6], [x - r * 0.75, y - r * 0.3], [x, y - r * 1.5, 1], [x + r * 0.75, y - r * 0.3], [x + r * 0.5, y + r * 0.6]], true); H.fill(g, p, C.leaf, { x, y, r }); line(g, C.leaf.line, 0.6, q => { q.moveTo(x, y + r * 0.9); q.lineTo(x, y - r * 0.9); }); }
function pouch(x, y, w){ const p = H.poly([[x - w * 1.1, y], [x + w * 1.1, y], [x + w * 0.95, y + w * 1.15], [x - w * 0.95, y + w * 1.15]], true); H.fill(g, p, C.belly, { x, y: y + w * 0.2, r: w * 1.3 }, { line: C.belly.shade }); }
    function chest(x, y, w){ // a soft bib
      if (st === 0 || wool || /tux/.test(mark)) return; const t = /belly|tiger|bandit|mask|face|cheeks/.test(mark) && C.belly.c[2] > 40 ? C.belly : C.fur; const p = H.poly([[x - w, y - w * 0.55], [x - w * 0.95, y + w * 0.35], [x - w * 0.5, y + w * 0.62, 1], [x - w * 0.42, y + w * 0.6], [x, y + w * 1.15, 1], [x + w * 0.42, y + w * 0.6], [x + w * 0.5, y + w * 0.62, 1], [x + w * 0.95, y + w * 0.35], [x + w, y - w * 0.55]], true); H.fill(g, p, t, { x, y, r: w * 1.2 }, { line: false, flat: 1 }); line(g, t.shade, 0.6, q => { q.moveTo(x - w * 0.45, y + w * 0.6); q.quadraticCurveTo(x - w * 0.2, y + w * 0.95, x, y + w * 1.05); q.quadraticCurveTo(x + w * 0.2, y + w * 0.95, x + w * 0.45, y + w * 0.6); });
    }
    function teddy(){
      const [fx, fy, frx, fry] = R.feet, [aw, al] = R.arm, L = R.limb, ft = R.footTone || L, at = st === 1 ? { x: b.x, y: b.y + 6, r: 32 } : { x: b.x, y: b.y, r: Math.max(b.rx, b.ry) }, pose = arms0 || (mood === 'love' && st !== 1 ? 'up' : ''), up = pose === 'up';
      const y0 = b.y - b.ry * (st === 1 ? 0.5 : 0.4), long = ex === 'claws' || genes.tail === 'curl' ? 1.18 : 1, p = bodyPath(b), holds = ex === 'leaf' && !/up|cheeks|cover|hips|chin|wave|belly/.test(pose), wide = s => pose === 'wave' ? s > 0 : /up|cheeks|droop/.test(pose);
      const outAt = s => wide(s) || st === 1 && !/hug|belly|clasp|cover|chin|hips/.test(pose) || st === 1 && pose === 'chin' && s < 0;
      // where each arm goes: thrown up, hanging (a teen's, much too long), or resting on the tummy
      const armOf = s => { const out = outAt(s), x0 = b.x + s * b.rx * (out ? 0.6 : 0.62), L0 = [x0, y0]; switch (pose === 'chin' && s < 0 || pose === 'wave' && s < 0 ? '' : pose){
        case 'cheeks': return [[x0, y0 + 2], [b.x + s * (b.rx + 8), y0 + 1], [h.x + s * h.rx * 0.8, h.y + h.ry * 0.6]];
        case 'cover': return [L0, [b.x + s * b.rx * 1.1, y0 + 2], [h.x + s * h.rx * 0.2, h.y + h.ry * 0.7]];
        case 'chin': return [L0, [b.x + s * b.rx * 1.05, y0 + 4], [h.x + s * h.rx * 0.34, h.y + h.ry * 0.94]];
        case 'hips': return [L0, [b.x + s * (b.rx + 13), y0 + al * 0.42], [b.x + s * b.rx * 0.7, y0 + Math.min(al, 15) * 0.95]];
        case 'droop': return [L0, [b.x + s * (b.rx + 1.5), y0 + al * 0.5], [b.x + s * (b.rx * 0.96), y0 + al * (st === 1 ? 1.05 : 1.14)]];
        case 'hug': return [L0, [b.x + s * b.rx * 1.02, y0 + Math.min(al, 15) * 0.55], [b.x - s * b.rx * 0.22, y0 + Math.min(al, 15) * (s > 0 ? 0.5 : 0.66)]];
        case 'belly': return [L0, [b.x + s * b.rx * 1.05, y0 + Math.min(al, 16) * 0.75], [b.x + s * b.rx * 0.2, y0 + Math.min(al, 16) * 0.98]];
        case 'clasp': return [L0, [b.x + s * b.rx * 0.95, y0 + 6], [b.x + s * 2.4, y0 + 3.5]];
        case 'up': case 'wave': return [[x0, y0 + 2], [x0 + s * 8, y0 + 3], [b.x + s * (b.rx + 7), y0 - al * 0.5]]; }
        return st === 1 ? [[x0, y0], [b.x + s * (b.rx + 3.5), y0 + al * 0.35], [b.x + s * (b.rx + 3.6), y0 + al * long]] : [[x0, y0], [b.x + s * b.rx * 0.84, y0 + al * 0.72], [b.x + s * b.rx * (ex === 'diggers' ? 0.6 : 0.42), y0 + al * (long > 1 ? 1.06 : 1)]]; };
      const built = genes.leg && !holds, arms = ex === 'batwings' || holds ? [] : built ? [1] : [-1, 1], same = L === C.fur, legs = st === 1 ? [-1, 1].map(s => H.limb([[b.x + s * b.rx * 0.46, b.y + b.ry * 0.5], [b.x + s * fx * 1.05, b.y + b.ry + 5], [b.x + s * fx * 0.92, fy - 2]], R.legW * 1.2, R.legW)) : [];
      const outer = [...legs, ...arms.filter(outAt).map(s => H.limb(armOf(s), aw * 1.12, aw * 1.04))];
      if (same) H.union(g, [...outer, p], C.fur, at); else { if (outer.length) H.union(g, outer, L, at); H.fill(g, p, C.fur, at); }
      coatOnBody(g, p, b, genes, C, st, false);
      if (genes.sp === 'redpanda' || (mark === 'mask' && genes.ears !== 'none')) H.inside(g, p, () => H.fill(g, H.blob(b.x, b.y + 1, b.rx * 0.8, b.ry * 0.95), C.belly, at, { line: false }));
      if (ex === 'pouch' && st) pouch(b.x, b.y + b.ry * (st === 2 ? 0.2 : 0.02), b.rx * 0.5);
      for (const s of [-1, 1]) foot(g, b.x + s * fx * (st === 1 ? 1.12 : 1), fy, frx * (ex === 'pouch' ? 1.25 : 1), fry, C, genes, { t: ft, pad: st !== 1 && mark !== 'wool' && ex !== 'claws' && ex !== 'diggers' });
      if (holds){ for (const s of [-1, 1]) H.arm(g, [[b.x + s * b.rx * 0.66, y0], [b.x + s * b.rx * 0.86, y0 + al * 0.6], [b.x + s * 4.4, y0 + al * 0.62]], aw * 1.1, aw * 0.95, L, at); leaf(b.x, y0 + al * 0.45, 5.4); for (const s of [-1, 1]) H.ball(g, b.x + s * 3.6, y0 + al * 0.66, aw * 0.5, aw * 0.46, L); return; }
      for (const s of arms){
        const pts = armOf(s), [px, py] = pts[2]; if (!outAt(s)) H.arm(g, pts, aw * 1.12, aw, L, at);
        if (ex === 'diggers'){ H.fill(g, H.blob(px + s * 0.8, py + 0.5, aw * 0.8, aw * 0.68), C.pink, { x: px, y: py, r: aw }, { lw: 1 }); for (const q of [-0.45, 0, 0.45]) line(g, '#fffaf4', 1.5, z => { z.moveTo(px + s * 0.8 + q * aw, py + aw * 0.45); z.lineTo(px + s * 0.8 + q * aw * 1.25, py + aw * 0.86); }); }
        else if (ex === 'claws') for (const q of [-0.26, 0.04, 0.34]) for (const [c, w] of [[C.ivory.line, 1.9], [C.ivory.lit, 1.1]]) line(g, c, w, z => { z.moveTo(px + q * aw, py + aw * 0.3); z.quadraticCurveTo(px + q * aw - s * 0.3, py + aw * 0.62, px + q * aw - s * 1.1, py + aw * 0.76); });
        else if (!pose) for (const q of [-0.2, 0.16]) line(g, L.line, 0.65, z => { z.moveTo(px + q * aw, py + aw * 0.16); z.lineTo(px + q * aw, py + aw * 0.4); });
      }
      if (built && made(genes.leg)) madeLeg(g, genes.leg, armOf(-1), aw * 0.86, -1);
    }
    function cat(){
      const [fx, fy0, fw, paw] = R.front, [hx, hy, hrx, hry] = R.haunch, L = R.limb, ft = R.footTone || L, rabbit = genes.ears === 'long';
      for (const s of [-1, 1]){ H.ball(g, b.x + s * hx, hy, hrx, hry, L); H.ball(g, b.x + s * (hx + 2.4), 90, hrx * (rabbit ? 0.92 : 0.7), 3.6, ft); }
      const p = bodyPath(b, { cheek: 0.05 }); H.fill(g, p, C.fur, { x: b.x, y: b.y, r: b.ry }); coatOnBody(g, p, b, genes, C, st, false);
      if (ex === 'pouch') pouch(b.x, b.y + b.ry * 0.3, b.rx * 0.5);
      for (const side of genes.leg ? [1] : [-1, 1]){ const s = genes.leg === 'three' ? side * 0.3 : side, kn = st === 1 ? s * -1.2 : s * 0.8; H.arm(g, [[b.x + s * fx * 1.05, fy0 - 3], [b.x + s * fx + kn, (fy0 + 90) / 2], [b.x + s * fx * (st === 1 ? 1.25 : 1), 88.5]], fw * 1.15, fw, L, { x: b.x, y: b.y + 14, r: 46 }, 6); if (mark === 'tiger') for (const q of [0.55, 0.72]) line(g, C.dark.base, 1.3, z => { const Y = mix(fy0, 90, q); z.moveTo(b.x + s * (fx + fw * 0.42), Y - 0.6); z.lineTo(b.x + s * (fx - fw * 0.05), Y); }); foot(g, b.x + s * fx * (st === 1 ? 1.3 : 1.05), 90, paw * (st === 1 ? 0.92 : 0.94), 3.7, C, genes, { t: ft }); }
      if (made(genes.leg)) madeLeg(g, genes.leg, [[b.x - fx * 1.1, fy0 + 4], [b.x - fx - (st === 1 ? 0.6 : 1.4), (fy0 + 94) / 2], [b.x - fx * (st === 1 ? 1.3 : 1.1), 90.6]], fw * 1.02, -1);
      if (!rabbit || st === 2) chest(b.x, h.y + h.ry * 0.95, b.rx * (st === 1 ? 0.62 : 0.72));
    }
    function quad(){
      const L = R.limb, low = plan === 'low', stride = walk ? [3.4, 7, 5.5][st] * (low ? 0.8 : 1) * (R.c === 'heavy' ? 0.7 : 1) : 0, lift = walk ? [2, 4, 3][st] : 0, y0 = b.y + b.ry * (low ? 0.1 : 0.15), splay = low ? 2 : 0, at = { x: b.x + 2, y: b.y + (st === 1 ? 4 : 2), r: Math.max(b.rx * 1.12, st === 1 ? 33 : 0) };
      const legs = [[-0.62, 0, 1], [0.66, PI, 1], [-0.42, PI, 0], [0.42, 0, 0]].map(([u, a, far]) => { const s = Math.sin(ph + a), c2 = Math.cos(ph + a), x0 = b.x + u * b.rx * (far ? 1 : 1.3) + (far ? 3 : 0); return { far, x0, y0, w: R.legW * (far ? 0.94 : 1), x1: x0 + (u < 0 ? -splay : splay) + (walk ? s * stride : st === 1 ? (u < 0 ? -1.6 : 1.4) : 0), y1: 90.4 - (far ? 1.6 : 0) - (walk ? Math.max(0, c2) * lift : 0), bend: walk ? Math.max(0, c2) * (u < 0 ? -1 : 1) * 1.6 : st === 1 ? (u < 0 ? -1.8 : 1.2) : 0 }; });
      const mine = genes.leg ? legs.pop() : null; if (genes.leg === 'three'){ const q = legs[1]; q.x0 -= b.rx * 0.14; q.x1 -= b.rx * 0.2; }
      const farT = { ...L, hi: L.base, lit: L.dim, base: L.dim, dim: L.shade };
      for (const q of legs) if (q.far){ H.union(g, [legPath(q)], farT, { x: q.x0, y: q.y0, r: 30 }); legEnd(g, q, C, R, true); }
      // the neck, the trunk and the near legs are one shape
      const nx = b.x + b.rx * (low ? 0.6 : 0.62), ny = b.y - b.ry * 0.1, nw = R.neck || 0, necks = []; let np = null;
      if (R.long) np = [[nx - 1, ny + 2], [nx + 2, mix(ny, h.y, 0.55)], [h.x - 1.5, h.y + 2]]; else if (nw && (st || low)) np = [[nx - 1, ny + 2], [mix(nx, h.x, 0.5) + 1, mix(ny, h.y, 0.4)], [h.x - h.rx * 0.12, h.y + h.ry * 0.2]];
      if (np){ if (ex === 'mohawk') crest(np, nw * 0.72 + (R.long ? -1 : 1.5)); if (mark === 'patches' && R.long) for (let i = 0; i < 8; i++){ const u = i / 7; H.ball(g, mix(np[0][0], np[2][0], u) - nw * (0.62 - 0.16 * Math.sin(u * PI)), mix(np[0][1], np[2][1], u), nw * 0.3, nw * 0.34, C.dark, { lw: 0.9 }); }
        if (wool){ const n = R.long ? 5 : 3; for (let i = 1; i <= n; i++){ const u = i / (n + 0.4), v = 1 - u; necks.push(cloud(v * v * np[0][0] + 2 * v * u * np[1][0] + u * u * np[2][0], v * v * np[0][1] + 2 * v * u * np[1][1] + u * u * np[2][1], nw * (R.long ? 0.62 : 0.8), nw * (R.long ? 0.58 : 0.7), 8)); } }
        else necks.push(H.limb(np, nw * (R.long ? 1.5 : 1.7), nw * (R.long ? 0.92 : 1.3))); }
      const p = bodyPath(b), same = L === C.fur, near = legs.filter(q => !q.far);
      if (!same) { const f = near.filter(q => mark !== 'panda' || q.x0 < b.x); if (mark !== 'panda') H.union(g, f.map(legPath), L, { x: b.x, y: b.y + 6, r: b.rx }); }
      H.union(g, [...necks, ...(same ? near.map(legPath) : []), p], C.fur, at);
      if (same && !wool) for (const q of near) for (const s of [-1, 1]) line(g, C.fur.dim, 0.9, z => { const X = q.x0 + s * q.w * 0.55; z.moveTo(X, b.y + b.ry * 0.62); z.quadraticCurveTo(X, b.y + b.ry * 0.86, X, b.y + b.ry * 1.02); }); // where a leg begins
      coatOnBody(g, p, b, genes, C, st, true);
      if (ex === 'quills'){ const qx = b.x - b.rx * 0.06, qy = b.y - b.ry * 0.1, Q = H.blob(qx, qy, b.rx * 1.06, b.ry * 1.14, { spikes: [{ a: PI * 0.92, b: PI * 1.98, n: 13, amp: 0.2, even: 1, lean: -1 }] }), low2 = new Path2D(); low2.rect(0, 0, 100, b.y + b.ry * 0.42); g.save(); g.clip(low2); H.fill(g, Q, C.dark, { x: qx, y: qy, r: b.rx * 1.1 }); H.inside(g, Q, () => { for (let i = 0; i < 18; i++) line(g, C.dark.hi, 0.8, q => { const X = qx + (((i * 7) % 18) / 9 - 1) * b.rx * 0.9, Y = qy + ((i * 5) % 7 / 7 - 0.7) * b.ry; q.moveTo(X, Y); q.lineTo(X - 2, Y - 3.2); }); }); g.restore(); }
      if (ex === 'shell') shell(b);
      if (ex === 'wings' || ex === 'flippers') H.ball(g, b.x - b.rx * 0.1, b.y, b.rx * 0.5, b.ry * 0.5, C.fur, { rot: 0.3 });
      if (ex === 'pouch') pouch(b.x + b.rx * 0.2, b.y + b.ry * 0.5, b.rx * 0.32);
      if (mark === 'panda') for (const q of near){ const P = H.limb([[q.x0, b.y + b.ry * 0.2], [(q.x0 + q.x1) / 2, q.y1 - 8], [q.x1, q.y1 - q.w * 0.42]], q.w * 1.5, q.w); H.union(g, [P], C.dark, at); }
      for (const q of near) legEnd(g, q, C, R, false);
      if (mine && made(genes.leg)) madeLeg(g, genes.leg, [[mine.x0, b.y + b.ry * 0.62], [(mine.x0 + mine.x1) / 2 + mine.bend + 0.8, mix(b.y + b.ry * 0.62, mine.y1, 0.48)], [mine.x1, mine.y1 - 0.4]], mine.w * 0.92);
      if (ex === 'diggers') for (const q of near) if (q.x0 > b.x) H.ball(g, q.x1 + 1, q.y1 - 1.5, q.w * 0.95, q.w * 0.6, C.pink, { lw: 1 });
      if (np && !wool){ const N = necks[0], U = u => { const v = 1 - u; return [v * v * np[0][0] + 2 * v * u * np[1][0] + u * u * np[2][0], v * v * np[0][1] + 2 * v * u * np[1][1] + u * u * np[2][1]]; }; H.inside(g, N, () => {
        if (mark === 'patches') for (const [u, d, r] of [[0.2, 0.3, 3], [0.34, -0.3, 3], [0.5, 0.24, 2.6], [0.64, -0.26, 2.5], [0.8, 0.2, 2.2]]){ const [X, Y] = U(u); g.fillStyle = C.dark.lit; g.fill(H.oval(X + d * nw, Y, r * [0.95, 0.75, 1][st], r * 0.92 * [0.95, 0.8, 1][st], 0.4)); }
        if (mark === 'zebra' || mark === 'tiger') for (const u of [0.36, 0.54, 0.72]){ const [X, Y] = U(u); wedge(g, C.dark.base, X - nw, Y - 2, X + nw * 0.35, Y + 1.6, 2.6); }
        if (genes.morph === 'starry') night(g, ...U(0.6), nw, nw, 4); }); }
      if (ex === 'leaf' && !walk) leaf(h.x + h.rx * 0.5, h.y + h.ry * 1.2, 4.5);
    }
    function crest(pts, off){ const q = []; for (let i = 0; i <= 8; i++){ const u = i / 8, v = 1 - u; q.push(H.oval(v * v * pts[0][0] + 2 * v * u * pts[1][0] + u * u * pts[2][0] - off, v * v * (pts[0][1] - 4) + 2 * v * u * pts[1][1] + u * u * (pts[2][1] - 6), 2.8, 3.2, -0.6)); } H.union(g, q, C.dark, { x: pts[1][0], y: pts[1][1], r: 24 }); }
    function shell(b){
      const x = b.x - b.rx * 0.03, y = b.y - b.ry * 0.08, rx = b.rx * 1.06, top = b.ry * (st === 1 ? 1.55 : 1.62), p = new Path2D(); p.moveTo(x - rx, y + 2); p.bezierCurveTo(x - rx * 0.98, y - top, x + rx * 0.98, y - top, x + rx, y + 2); p.quadraticCurveTo(x, y + b.ry * 0.62, x - rx, y + 2); p.closePath();
      H.fill(g, p, C.dark, { x, y: y - top * 0.35, r: rx }); H.inside(g, p, () => { const cells = [[0, -0.52, 0.34], [-0.5, -0.3, 0.28], [0.5, -0.3, 0.28], [-0.2, 0.02, 0.24], [0.24, 0.02, 0.24], [-0.82, 0.02, 0.2], [0.84, 0.02, 0.2]]; for (const [u, v, r] of cells){ const X = x + u * rx, Y = y + v * top, q = H.poly([0, 1, 2, 3, 4, 5].map(k => [X + Math.cos(k * PI / 3) * r * rx, Y + Math.sin(k * PI / 3) * r * top * 0.92]), true); g.fillStyle = C.dark.lit; g.fill(q); H.glow(g, X - r * rx * 0.25, Y - r * top * 0.3, r * rx * 0.6, r * top * 0.5, [48, 90, 88], 0.4); } });
      const rim = new Path2D(); rim.moveTo(x - rx * 1.05, y + 1.6); rim.quadraticCurveTo(x, y + b.ry * 0.74, x + rx * 1.05, y + 1.6); g.lineCap = 'round'; g.strokeStyle = C.dark.line; g.lineWidth = 4.6; g.stroke(rim); g.strokeStyle = C.belly.base; g.lineWidth = 2.9; g.stroke(rim);
    }
    function bird(){
      const legs = [-1, 1].map(s => { const a = walk ? Math.sin(ph + (s > 0 ? PI : 0)) : 0, u = walk ? Math.max(0, Math.cos(ph + (s > 0 ? PI : 0))) : 0; return { s, x: b.x + s * b.rx * (R.wader ? 0.2 : 0.42) + a * [2, 4, 3][st], y: 90.5 - u * [1.5, 3.4, 2.4][st] }; }), col = R.wader ? { ...C.gill } : C.beak;
      for (const q of legs){ const tuck = R.wader && st === 2 && q.s > 0 && !walk, x0 = b.x + q.s * b.rx * (R.wader ? 0.16 : 0.42), y0 = b.y + b.ry * 0.7; if (tuck){ H.tube(g, [[x0, y0], [x0 + 6, y0 + 9], [x0 - 4, y0 + 12]], 2.4, col); continue; } H.tube(g, [[x0, y0], [(x0 + q.x) / 2 + (R.wader ? -1 : 0), (y0 + q.y) / 2], [q.x, q.y - 1]], R.wader ? 2.6 : [4, 3.2, 4.2][st], col); if (R.wader) H.ball(g, (x0 + q.x) / 2 - 0.5, (y0 + q.y) / 2, 1.9, 1.9, col, { line: false }); const f = [6.4, 6.6, 7.4][st] * (R.wader ? 0.66 : 1); foot(g, q.x + (walk ? 1.4 : q.s * 0.8), q.y + 0.6, f, 2.9, { ...C, beak: col }, genes, { web: 1 }); }
      if (R.wader || R.neck){ // a tucked round body on one leg
        const p = H.poly([[b.x - b.rx * 1.25, b.y - b.ry * 0.1, st === 2 ? 1 : 0], [b.x - b.rx * 0.6, b.y - b.ry * 0.95], [b.x + b.rx * 0.4, b.y - b.ry * 1.05], [b.x + b.rx * 1.1, b.y - b.ry * 0.1], [b.x + b.rx * 0.5, b.y + b.ry * 1.05], [b.x - b.rx * 0.6, b.y + b.ry * 0.9]], true); H.fill(g, p, C.fur, { x: b.x, y: b.y, r: b.rx }); coatOnBody(g, p, b, genes, C, st, true);
        const raised = /up|cheeks|hips|wave/.test(arms0); if (raised){ const X = b.x + b.rx * 0.25, Y = b.y - b.ry * 0.2, k = arms0 === 'hips' ? 0.62 : 1; for (let i = 0; i < 3; i++) H.fill(g, H.poly([[X, Y + 3], [X - b.rx * (0.5 + i * 0.26), Y - b.ry * (2.1 - i * 0.55) * k, 1], [X - b.rx * (0.95 + i * 0.12), Y - b.ry * (1.5 - i * 0.5) * k], [X - b.rx * 0.7, Y + b.ry * 0.45]], true), i === 2 ? C.gill : C.fur, { x: X - b.rx * 0.5, y: Y - b.ry * 0.6, r: b.rx }, { lw: 0.9, line: C.fur.shade }); } // a wing thrown up
        for (let i = raised ? 2 : 0; i < 3; i++){ const y = b.y - b.ry * 0.25 + i * b.ry * 0.3; H.fill(g, H.poly([[b.x + b.rx * (0.4 - i * 0.1), y - b.ry * 0.25], [b.x + b.rx * 0.3, y + b.ry * 0.3], [b.x - b.rx * (0.7 - i * 0.08), y + b.ry * 0.36], [b.x - b.rx * (1.0 - i * 0.16), y + b.ry * 0.1], [b.x - b.rx * 0.3, y - b.ry * 0.34]], true), i === 2 ? C.gill : C.fur, { x: b.x, y, r: b.rx * 0.9 }, { lw: 0.9, line: C.fur.shade }); }
        const nx = b.x + b.rx * 0.74, ny = b.y - b.ry * 0.2, w = R.neck; if (st) H.tube(g, [[nx - 2, ny + 3], [nx + 13, ny - 6], [nx - 11, mix(ny, h.y, 0.62)], [h.x - 1, h.y + 2]], w, C.fur, { fade: 0.3 }); return;
      }
      const p = bodyPath(b, { cheek: 0.14 }); H.fill(g, p, C.fur, { x: b.x, y: b.y, r: b.ry }); coatOnBody(g, p, b, genes, C, st, false);
      if (mark === 'face') H.inside(g, p, () => { for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) line(g, C.fur.lit, 1, q => { const X = b.x + (i + (r % 2) * 0.5) * b.rx * 0.26, Y = b.y - b.ry * 0.18 + r * b.ry * 0.24; q.moveTo(X - 1.7, Y); q.quadraticCurveTo(X, Y + 2.4, X + 1.7, Y); }); });
      const [ww, wl] = R.wing, wp = arms0 || (mood === 'love' ? 'up' : ''), up = wp === 'up' ? 1 : 0, set = { up: 1.9, cheeks: 2.62, hips: 0.95, hug: -0.42, belly: -0.55, clasp: -0.5, cover: -0.3, droop: 0.04 }[wp];
      for (const s of [-1, 1]){ if (walk && s > 0) continue; const flap = wp === 'wave' || wp === 'chin' ? (s > 0 ? 1.9 : 0.12) : set != null ? set : st === 1 ? 0.34 : 0.12; g.save(); g.translate(b.x + s * b.rx * (walk ? 0.1 : 0.88), b.y - b.ry * 0.48); g.rotate(-s * (flap + (walk ? Math.abs(swing) * 0.22 : 0))); const q = ex === 'flippers' ? H.poly([[-ww * 0.5, -1], [ww * 0.5, -1], [ww * 0.72, wl * 0.5], [0, wl * 1.25], [-ww * 0.72, wl * 0.5]], true) : H.poly([[-ww * 0.6, -2], [ww * 0.6, -2], [ww * 0.85, wl * 0.45], [ww * 0.45, wl * 0.86], [ww * 0.3, wl * 0.9, 1], [ww * 0.1, wl * 1.0], [-ww * 0.1, wl * 1.12, 1], [-ww * 0.35, wl * 0.8], [-ww * 0.85, wl * 0.45]], true); H.fill(g, q, C.fur, { x: 0, y: wl * 0.4, r: wl * 0.8 }); if (ex !== 'flippers') for (const k of [0.45, 0.68]) line(g, C.fur.shade, 0.8, z => { z.moveTo(-ww * 0.4, wl * k); z.quadraticCurveTo(0, wl * (k + 0.16), ww * 0.4, wl * k); }); g.restore(); }
    }
    function whale(){
      const B = b, sway = walk ? swing * 2.4 : 0, tx = B.x - B.rx * 1.0, ty = B.y - B.ry * (st === 1 ? 1.35 : 1.15) + sway;
      const spoon = genes.tail === 'spoon'; // tail first: two lobes, or one round paddle
      if (spoon) H.fill(g, H.poly([[tx + 9, ty + 9], [tx - 3, ty + 9], [tx - 9, ty - 2], [tx - 1, ty - 10], [tx + 10, ty - 6], [tx + 12, ty + 3]], true), C.fur, { x: tx, y: ty, r: 12 });
      else H.fill(g, H.poly([[tx + 7, ty + 8], [tx + 2, ty - 1], [tx - 12, ty - 2], [tx - 14, ty - 9, 1], [tx - 2, ty - 10], [tx + 3, ty - 5, 1], [tx + 8, ty - 12], [tx + 20, ty - 11, 1], [tx + 16, ty - 2], [tx + 10, ty + 2]], true), C.fur, { x: tx + 2, y: ty - 4, r: 14 });
      const p = new Path2D(), xr = h.x + h.rx * 0.9; p.moveTo(tx + 1, ty + 4); p.bezierCurveTo(tx + 4, ty + 26, B.x - B.rx * 0.5, G - 1.5, B.x, G - 1); p.lineTo(h.x, G - 1); p.bezierCurveTo(xr + 6, G - 2, xr + 6, h.y - h.ry * 0.9, h.x, h.y - h.ry); p.bezierCurveTo(h.x - h.rx * 1.1, h.y - h.ry * 1.0, B.x - B.rx * 0.42, B.y - B.ry * (st === 1 ? 0.7 : 0.55), tx + 12, ty + 4); p.closePath();
      H.fill(g, p, C.fur, { x: B.x + 8, y: B.y - 4, r: B.rx * 0.95 }); H.inside(g, p, () => { H.glow(g, B.x + 8, G + 1, B.rx * 1.1, B.ry * 0.62, C.belly.c, 1, 0.5); }); coatOnBody(g, p, { x: B.x - 6, y: B.y, rx: B.rx * 0.9, ry: B.ry }, Object.assign({}, genes, { mark: mark === 'speckle' || /spots|stars|hearts|stripes/.test(mark) ? mark : 'plain' }), C, st, true);
      for (const [x, a, k] of [[h.x - h.rx * 0.95, 0.5, 1], [h.x + h.rx * 0.72, -0.5, 0.72]]){ g.save(); g.translate(x, G - 7); g.rotate(a + (walk ? swing * 0.25 : 0)); H.fill(g, H.poly([[-3.4 * k, -4], [4 * k, -4], [5.4 * k, 4], [1, 10 * k], [-4.6 * k, 6]], true), C.fur, { x: 0, y: 2, r: 8 }); g.restore(); }
    }
    function seal(){
      const B = b, sway = walk ? swing * 1.6 : 0, tx = B.x - B.rx * 1.02, ty = 82 + sway, p = new Path2D();
      for (const a of [-0.5, 0.25]){ g.save(); g.translate(tx + 4, ty); g.rotate(a); H.fill(g, H.poly([[3, -3], [-9, -5.4], [-14, 0], [-8, 4], [3, 3]], true), C.fur, { x: -5, y: 0, r: 9 }); g.restore(); }
      p.moveTo(tx + 1, ty); p.bezierCurveTo(tx + 6, B.y - B.ry * 0.7, B.x, B.y - B.ry * 1.1, h.x - R.neck * 0.9, h.y + h.ry * 0.5); p.lineTo(h.x + R.neck * 0.75, h.y + h.ry * 0.5); p.bezierCurveTo(h.x + R.neck * 1.35, 80, h.x + R.neck * 0.9, G - 1, h.x - 4, G - 1); p.bezierCurveTo(B.x, G, tx + 14, G + 1, tx + 1, ty); p.closePath();
      H.fill(g, p, C.fur, { x: B.x + 6, y: B.y - 6, r: B.rx }); H.inside(g, p, () => H.glow(g, h.x + 3, G - 8, R.neck * 1.1, 20, C.belly.c, 0.95, 0.4)); coatOnBody(g, p, { x: B.x, y: B.y, rx: B.rx, ry: B.ry }, Object.assign({}, genes, { mark: /spots|stars|hearts|stripes/.test(mark) ? mark : 'plain', tail: 'x' }), C, st, true);
      for (const [x, a] of [[h.x - R.neck * 0.7, 0.55], [h.x + R.neck * 0.85, -0.55]]){ g.save(); g.translate(x, G - 9); g.rotate(a + (walk ? swing * 0.3 : 0)); H.fill(g, H.poly([[-3.6, -5], [4, -5], [5.4, 5], [0.6, 11], [-5.2, 6]], true), C.fur, { x: 0, y: 2, r: 9 }); g.restore(); }
    }
    function frog(){
      const hop = walk ? Math.max(0, Math.sin(ph)) : 0; g.translate(0, -hop * 7); if (hop) { h.y -= hop; }
      if (st === 1){ for (const s of [-1, 1]){ H.tube(g, [[b.x + s * 6, b.y + 9], [b.x + s * 17, b.y + 13], [b.x + s * 9, 89]], 5, C.fur); toes(b.x + s * 12, 90.4, 1.1, s); H.tube(g, [[b.x + s * 9, b.y - 8], [b.x + s * 17, b.y + 2], [b.x + s * 15, b.y + 13]], 3.8, C.fur); } }
      else for (const s of [-1, 1]){ H.ball(g, b.x + s * b.rx * 0.86, b.y + b.ry * 0.22, b.rx * 0.42, b.ry * 0.68, C.fur, { rot: s * 0.35 }); toes(b.x + s * b.rx * 0.98, 90.6, st ? 1.35 : 1.1, s); }
      const p = bodyPath(b); H.fill(g, p, C.fur, { x: b.x, y: b.y, r: b.rx }); coatOnBody(g, p, b, genes, C, st, false);
      if (st !== 1) for (const s of [-1, 1]){ H.tube(g, [[b.x + s * b.rx * 0.5, b.y - 1], [b.x + s * b.rx * 0.5, b.y + 6], [b.x + s * b.rx * 0.36, 88]], st ? 6 : 5.2, C.fur, { fade: 0.4 }); toes(b.x + s * b.rx * 0.36, 90.8, st ? 1 : 0.85, s); }
    }
    function toes(x, y, k, s){ for (const q of [-1, 0, 1]) H.ball(g, x + q * 3.4 * k, y - Math.abs(q) * -0.3, 2.2 * k, 1.9 * k, C.fur, { lw: 0.9 }); H.ball(g, x, y - 1.8 * k, 3.8 * k, 2 * k, C.fur, { line: false }); }

    function head(){
      const { x, y, rx, ry } = h, e = [1, 1.3, 1.06][st] * (genes.ears === 'huge' && st === 1 ? 0.92 : 1), low = o.wilt ? 1 : m.ear || 0;
      if (!had){
      // wide heads for the wide-faced, longer ones for the long-faced
      const boxy = genes.snout === 'big' && genes.ears !== 'fluffy' ? 0.05 : genes.snout === 'lobes' ? 0.04 : 0;
      if (ex === 'quills') H.fill(g, H.blob(x, y - ry * 0.12, rx * 1.12, ry * 1.12, { spikes: [{ a: PI * 0.86, b: PI * 2.14, n: 15, amp: st === 1 ? 0.3 : 0.24, even: 1, lean: 1 }] }), C.dark, { x, y, r: rx * 1.2 });
      if (ex === 'mane') mane(x, y, rx, ry);
      H.lowEars = genes.ears === 'round' && mark === 'face'; H.ears(g, genes.ears === 'point' && ex === 'nubs' ? 'leaf' : genes.ears, h, C, e * (ex === 'nubs' ? 1.12 : 1), st, low, twin, m.ear2 != null && !o.wilt ? m.ear2 : low);
      if (ex === 'horns') for (const s of [-1, 1]){ const X = x + s * rx * 0.34 + h.turn * rx * 0.05, Y = y - ry * 0.86; H.tube(g, [[X, Y], [X + s * 0.6, Y - ry * 0.4]], 3, C.fur); H.ball(g, X + s * 0.6, Y - ry * 0.48, 2.5, 2.3, C.dark); }
      const sp = []; // soft fur: a tuft on each cheek, a curl on top
      const furry = !/gills|casque|none/.test(genes.ears) || genes.body === 'bird' || genes.extra === 'claws', sleek = /bulge|turret/.test(genes.eyes || '') || R.sleek && genes.snout !== 'flatbill' || /whale|low/.test(genes.body) || genes.body === 'round' && /hippo|elephant|piglet|seal/.test(genes.sp);
      if (furry && !sleek && !wool){ const a = st === 1 ? 0.15 : 0.12, n = 3; sp.push({ a: 0.12, b: 0.98, n, amp: a, lean: -1 }, { a: PI - 0.98, b: PI - 0.12, n, amp: a, lean: 1 }); if (fl) sp.push({ a: PI * 1.05, b: PI * 1.95, n: 9, amp: 0.12, lean: 1, even: 1 }); }
      const p = mark === 'wool' ? H.blob(x, y, rx, ry, { cheek: 0.08 }) : mark === 'fleece' ? cloud(x, y, rx * 0.96, ry * 0.96, 11) : H.blob(x, y, rx, ry, { cheek: st === 0 ? 0.13 : 0.07, sq: boxy, top: genes.eyes === 'bulge' ? -0.12 : 0, spikes: sp.length ? sp : null });
      if (st === 1 && !sleek && ex !== 'mohawk' && !/bulge/.test(genes.eyes || '') && !wool) tuft(x + h.turn * rx * 0.1, y - ry * 0.95, rx * 0.27); // the hair that will not lie down
      else if (st === 0 && genes.body === 'bird') tuft(x, y - ry * 0.96, rx * 0.2, 1); else if (st === 0 && furry && !sleek && !wool && ex !== 'quills' && ex !== 'mohawk' && mark !== 'skunk') tuft(x, y - ry * 0.97, rx * 0.16, 1);
      H.fill(g, p, C.fur, { x, y, r: rx * 1.02 });
      if (genes.eyes === 'bulge') for (const s of [-1, 1]){ const E = H.eyeSpots(h, st, genes, C), q = s < 0 ? E.l : E.r; H.ball(g, q[0], q[1] + ry * 0.03, E.er * 1.5, E.er * 1.5, C.fur); H.inside(g, p, () => H.glow(g, q[0], q[1] + E.er * 1.5, E.er * 1.5, E.er * 0.9, C.fur.c, 1, 0.5)); }
      coatOnHead(g, p, h, genes, C, st);
      if (genes.eyes === 'turret') for (const s of [-1, 1]){ const E = H.eyeSpots(h, st, genes, C), q = s < 0 ? E.l : E.r; H.ball(g, q[0], q[1], E.er * 1.62, E.er * 1.58, C.belly, { lw: 1 }); line(g, C.belly.dim, 0.8, z => z.ellipse(q[0], q[1], E.er * 1.3, E.er * 1.28, 0, 0, TAU)); }
      if (mark === 'wool'){ const n = 6; for (let i = 0; i < n; i++){ const a = PI * 1.06 + i / (n - 1) * PI * 0.88; H.ball(g, x + Math.cos(a) * rx * 0.72, y - ry * 0.12 + Math.sin(a) * ry * 0.78, rx * 0.27, ry * 0.28, C.fur, { line: false }); } for (const i of [0, 1, 2]) H.ball(g, x + (i - 1) * rx * 0.36, y - ry * (i === 1 ? 0.66 : 0.56), rx * 0.3, ry * 0.28, C.fur, { line: false }); }
      if (mark === 'fleece'){ for (const [u, v, r] of [[-0.4, -0.72, 0.34], [0.4, -0.72, 0.34], [0, -0.86, 0.42], [-0.06, -0.5, 0.3]]) H.fill(g, cloud(x + (u + h.turn * 0.1) * rx, y + v * ry, r * rx * (st === 1 ? 1.2 : 1), r * ry * (st === 1 ? 1.15 : 0.95), 7), C.fur, { x: x + u * rx, y: y + v * ry, r: r * rx }, { lw: 0.9, line: C.fur.shade }); }
      if (ex === 'mohawk') for (let i = 0; i < 6; i++){ const u = i / 5; H.fill(g, H.poly([[x - rx * (0.34 - u * 0.62) - 2.2, y - ry * (0.88 + Math.sin(u * PI) * 0.06)], [x - rx * (0.42 - u * 0.62), y - ry * (1.28 + (st === 1 && i % 2 ? 0.2 : 0))], [x - rx * (0.3 - u * 0.62) + 2.2, y - ry * 0.86]], true), C.dark, { x: x - rx * (0.34 - u * 0.6), y: y - ry * 1.1, r: 5 }, { line: false }); }
      if (ex === 'nubs') for (const s of [-1, 1]) if (st === 2){ for (const [c, w] of [[C.dark.line, 3.4], [C.dark.hi, 2.1]]) line(g, c, w, q => { const X = x + s * rx * 0.32, Y = y - ry * 0.86; q.moveTo(X, Y); q.quadraticCurveTo(X + s * 2, Y - ry * 0.35, X + s * rx * 0.3, Y - ry * 0.52); q.moveTo(X + s * 1.6, Y - ry * 0.26); q.lineTo(X + s * 0.6, Y - ry * 0.52); }); } else H.ball(g, x + s * rx * 0.3, y - ry * 0.93, rx * 0.085, ry * (st ? 0.2 : 0.12), C.dark);
      if (ex === 'horn'){ const L = ry * [0.62, 0.8, 1.12][st], X = x + rx * 0.3, Y = y - ry * 0.84, tx = X + L * 0.44, ty = Y - L, w = rx * 0.125, q = H.poly([[X - w, Y + 1.5], [tx, ty], [X + w, Y + 2.6]]); H.fill(g, q, C.ivory, { x: X, y: Y - L * 0.3, r: L * 0.6 }); H.inside(g, q, () => { for (let i = 0; i < 6; i++) line(g, C.ivory.shade, 0.85, z => { const u = i / 6; z.moveTo(mix(X - w * 1.3, tx, u), mix(Y + 1, ty, u)); z.lineTo(mix(X + w * 1.3, tx, u), mix(Y - 1.6, ty, u)); }); }); }
      if (genes.wild && H.wild) H.wild.top(g, h, genes, C, st);
      if (same) keepUnder(same, g, R); }
      const F = H.face(g, h, genes, C, st, mood, { blink: o.blink });
      if (genes.wild && H.wild) H.wild.last(g, h, genes, C, st);
      if (plan === 'teddy' && ex !== 'batwings' && /cheeks|cover|chin/.test(arms0)) for (const s of arms0 === 'chin' ? [1] : [-1, 1]){ const L = R.limb, w = R.arm[0], at = arms0 === 'cheeks' ? [0.8, 0.6] : arms0 === 'cover' ? [0.2, 0.7] : [0.34, 0.94]; H.ball(g, h.x + s * h.rx * at[0], h.y + h.ry * at[1], w * 0.62, w * 0.56, L); } // paws over the face
      if (root.ZooHDWear && genes.wear) root.ZooHDWear.head(g, genes, R, C, F, st);
      if (genes.morph && !o.wilt) sparkle(genes.morph, (o.frame || 0) % 2);
      if (m.mark && !o.plain) H.mark(g, m.mark, h, genes); if (m.hearts && !o.plain) for (const [u, v, r, a] of [[-1.12, -0.86, 3.3, -0.3], [1.16, -1.0, 2.4, 0.3]]){ g.save(); g.translate(cl(x + u * rx, 6, 94), Math.max(6, y + v * ry)); g.rotate(a); H.fill(g, H.heart(0, 0, r), H.tone([345, 90, 68]), { x: 0, y: 0, r: r * 1.4 }, { line: false }); g.restore(); }
    }
    function tuft(x, y, r, baby){ // strands that all fall to one side
      const lock = (x0, l, tip, w) => H.poly([[x0 - w, y + r], [x0 - w * 0.9, y - l * 0.5], [x0 + tip * 0.35, y - l * 1.02], [x0 + tip, y - l * 0.98, 1], [x0 + tip * 0.62, y - l * 0.52], [x0 + w * 1.1, y + r]], true);
      H.union(g, baby ? [lock(x - r * 0.2, r * 1.5, r * 1.5, r * 0.42), lock(x + r * 0.2, r * 0.9, r * 1.6, r * 0.42)] : [lock(x - r * 0.55, r * 1.25, r * 1.7, r * 0.42), lock(x, r * 1.0, r * 2.0, r * 0.42), lock(x - r * 0.75, r * 0.85, -r * 0.95, r * 0.32)], C.fur, { x, y: y + h.ry * 0.7, r: h.rx * 1.2 });
    }
    function mane(x, y, rx, ry){
      const n = [12, 10, 15][st], k = [1.12, 1.2, 1.46][st], a = [0.1, 0.18, 0.13][st], q = k * ry / rx * 1.04; H.fill(g, H.blob(x, y + ry * (st === 2 ? 0.1 : 0), rx * k, rx * q, { spikes: [{ a: 0, b: TAU, n, amp: a, even: 1, lean: st === 1 ? 1 : 0 }] }), { ...C.dark, shade: C.dark.dim, dim: C.dark.base, base: C.dark.lit }, { x, y, r: rx * k });
      if (st === 2) H.fill(g, H.blob(x, y + ry * 0.06, rx * 1.26, ry * 1.28, { spikes: [{ a: 0.2, b: TAU + 0.2, n: 13, amp: 0.12, even: 1, lean: 0 }] }), { ...C.dark, lit: C.dark.hi, base: C.dark.hi, dim: C.dark.lit, shade: C.dark.lit }, { x, y, r: rx * 1.3 }, { line: false });
    }
    function sparkle(kind, f){ const c = { golden: '#fff6c8', starry: '#dfe6ff', pastel: '#ffffff', twotone: '#fff0f7' }[kind] || '#fff', at = f ? [[14, 30, 3.6], [84, 52, 2.6], [70, 12, 2]] : [[82, 26, 3.6], [16, 54, 2.6], [30, 12, 2]]; for (const [x, y, r] of at){ const [X, Y] = g.at(x, y).map(Math.round), k = Math.max(1, Math.round(r * g.zoom() * 0.7)); for (let i = -k; i <= k; i++){ g.dot(X + i, Y, c); g.dot(X, Y + i, c); } if (k > 2) g.box(X - 1, Y - 1, 3, 3, c); } }
  }
  function wings(g, b, C, st, turned, sw){ // skin between long fingers, scalloped underneath
    const w = [19, 25, 29][st], hh = [15, 20, 23][st];
    for (const s of turned ? [-1] : [-1, 1]){ const x = b.x + s * b.rx * (turned ? 0.1 : 0.55), y = b.y - b.ry * (turned ? 0.7 : 0.5), p = new Path2D(), L = [[x, y], [x + s * w * 0.6, y - hh * (0.62 + sw * 0.3)], [x + s * w * 1.05, y - hh * (0.12 + sw * 0.3)], [x + s * w * 0.98, y + hh * 0.7], [x + s * w * 0.62, y + hh * 0.86], [x + s * w * 0.26, y + hh * 0.96], [x, y + hh * 0.7]];
      p.moveTo(...L[0]); p.quadraticCurveTo(x + s * w * 0.25, y - hh * 0.75, ...L[1]); p.quadraticCurveTo(x + s * w * 1.0, y - hh * 0.5, ...L[2]); p.lineTo(...L[3]); p.quadraticCurveTo(x + s * w * 0.8, y + hh * 0.42, ...L[4]); p.quadraticCurveTo(x + s * w * 0.44, y + hh * 0.5, ...L[5]); p.quadraticCurveTo(x + s * w * 0.12, y + hh * 0.56, ...L[6]); p.closePath();
      H.fill(g, p, C.dark, { x: x + s * w * 0.4, y, r: w }); for (const i of [3, 4, 5]) line(g, C.fur.lit, 1.1, q => { q.moveTo(L[1][0], L[1][1]); q.quadraticCurveTo(mix(L[1][0], L[i][0], 0.6) + s * 1.5, mix(L[1][1], L[i][1], 0.4), L[i][0], L[i][1] - 1); }); line(g, C.fur.base, 2.2, q => { q.moveTo(...L[0]); q.quadraticCurveTo(x + s * w * 0.25, y - hh * 0.72, L[1][0], L[1][1] + 0.6); }); H.ball(g, L[1][0], L[1][1], 1.5, 1.5, C.fur, { lw: 0.8 }); }
  }

  // curled up asleep: head on the ground in front, the tail round it
  function curl(g, genes, st, o){
    const C = H.palette(genes, o.wilt), c = classOf(genes);
    if (/bird|whale|seal|frog|low/.test(c)) return paint(g, genes, st, Object.assign({}, o, { pose: 'front', mood: 'asleep' }));
    const k = [0.92, 0.94, 1.08][st], R = rigOf(genes, st, 'front'), maned = genes.extra === 'mane' && st === 2, rx = maned ? 15 : [20, 16.5, 19][st], ry = rx * 0.86, b = { x: 42, y: 78, rx: 28 * k, ry: 14.5 * k }, h = { x: maned ? 68 : 65, y: 93 - ry * (maned ? 1.42 : 0.98), rx, ry, turn: 0 };
    const wool = /wool|fleece/.test(genes.mark), p = H.blob(b.x, b.y, b.rx, b.ry, wool ? { spikes: [{ a: 0, b: TAU, n: 15, amp: 0.1, even: 1, lean: 1 }] } : {});
    g.save(); g.translate(50, 93); const tall = { huge: 0.8, long: 0.8, spear: 0.9, big: 0.86 }[genes.ears] || 1; g.scale(tall, tall); g.translate(-50, -93);
    H.fill(g, p, C.fur, { x: b.x, y: b.y - 2, r: b.rx }); coatOnBody(g, p, b, genes, C, st, true);
    if (genes.extra === 'quills') H.fill(g, H.blob(b.x - 1, b.y - 2, b.rx * 1.02, b.ry * 1.06, { spikes: [{ a: PI * 0.95, b: PI * 2, n: 15, amp: 0.16, even: 1, lean: -1 }] }), C.dark, { x: b.x, y: b.y - 4, r: b.rx });
    H.ball(g, 27, 89, 8 * k, 4.4, genes.mark === 'panda' ? C.dark : C.fur);
    if (!/none|stub|nub|puff|prop/.test(genes.tail)){ const w = /plume|fluff|bushy|ringed/.test(genes.tail) ? 9 : 4; const t = /plume/.test(genes.tail) ? C.white : /ringed/.test(genes.tail) ? C.dark : C.fur; H.tube(g, [[15, 80], [14, 95], [44, 90]], w, C.fur); H.ball(g, 44, 90, w * 0.62, w * 0.5, t); }
    if (made(genes.leg)) madeLeg(g, genes.leg, [[31, 84], [40, 87], [49, 91.6]], 5.6 * k); // its foot sticks out from under the tail
    g.restore();
    // the head comes from the usual drawing, laid down
    const q = Object.assign({}, R, { h, b }); g.save(); g.translate(50, 93); g.scale(tall, tall); g.translate(-50, -93); headOnly(g, genes, st, q, o); g.restore();
    return q;
  }
  function headOnly(g, genes, st, q, o){ const R = rigOf(genes, st, 'front'), k = q.h.rx / R.h.rx; g.translate(q.h.x, q.h.y); g.scale(k, k * 0.95); g.rotate(0.1); g.translate(-(50 + R.dx) - (R.h.x - 50) * R.k, -(D.GROUND + (R.h.y - D.GROUND) * R.k)); g.scale(1, 1); paint(g, Object.assign({}, genes), st, Object.assign({}, o, { pose: 'front', mood: 'asleep', layer: 'head' })); }

  // ---------- kept pictures ----------
  const clock = () => root.performance.now();
  const dpr = () => Math.min(3, Math.max(1, root.devicePixelRatio || 1));
  const kept = new Map(), ids = new WeakMap(); let held = 0; const MOST = 22e6; // dots kept: about 88 MB
  const lookOf = g => { let s = ids.get(g), w = g.wear ? [g.wear.head, g.wear.neck, g.wear.face, g.wear.patch ? 1 : 0].join() : ''; if (g.leg) w += '/' + g.leg; const sig = w + (g.build || ''); if (s && s.sig === sig) return s.id; const id = [g.sp, (g.kind || []).join('+'), g.body, g.ears, g.snout, g.tail, g.mark, g.extra, g.neck || '', g.eyes || '', g.fur, g.belly, g.dark, g.fur2 || '', g.morph || ''].join('|') + '|' + w; ids.set(g, { sig, id }); return id; };
  // N dots across, each k by k dots of the screen
  function render(genes, st, N, k, o){
    const g = root.ZooHDPixel(N), R = o.pose === 'curl' ? curl(g, genes, st, o) : paint(g, genes, st, o); let c = g.done();
    if (k > 1){ const b = document.createElement('canvas'), q = b.getContext('2d'); b.width = b.height = N * k; q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, N * k, N * k); c = b; }
    c.rig = R; c.grid = N; return c;
  }
  // the grid for a picture of so many screen dots: about 64 for a small one, up to 112 for a large one, always whole dots
  D.gridOf = function (px, size){ const css = size || px / dpr(), want = css < 110 ? 64 : css < 200 ? 88 : 112, k = Math.max(1, Math.round(px / want)); return [Math.max(16, Math.floor(px / k / 2) * 2), k]; };
  const stageOf = s => s === 1 || s === 2 ? s : 0, sizeOf = (size, o) => o.grid ? [cl(Math.round(o.grid), 12, 160), 1] : D.gridOf(cl(Math.round(Math.abs(o.px) || size * dpr()), 16, 1200), o.px ? 0 : size), poseOf = o => o.pose === 'portrait' || !o.pose ? 'front' : o.pose;
  function keyOf(genes, stage, o, size = 0){ const st = stageOf(stage), pose = poseOf(o); return [lookOf(genes), st === 2 ? genes.build || '' : '', st, sizeOf(size, o).join('x'), o.mood || 'happy', pose, pose === 'side' || genes.morph ? (o.frame || 0) % 8 : 0, o.wilt ? 1 : 0, o.blink ? 1 : 0, o.layer || '', o.plain ? 1 : 0, o.mud ? 1 : 0].join('~'); }
  D.canvas = function (genes, stage, size, o = {}){
    const st = stageOf(stage), [N, k] = sizeOf(size, o), px = N * k, pose = poseOf(o), key = keyOf(genes, stage, o, size);
    let c = kept.get(key);
    if (c){ kept.delete(key); kept.set(key, c); return c; }
    c = render(genes, st, N, k, Object.assign({}, o, { pose })); c.hd = true; c.again = q => D.canvas(genes, stage, 0, Object.assign({}, o, { grid: 0, px: q })); kept.set(key, c); held += px * px;
    for (const [k, v] of kept){ if (held <= MOST || kept.size < 24) break; kept.delete(k); held -= v.width * v.width; }
    return c;
  };
  D.draw = function (g, genes, stage, x, y, size, o){ const c = D.canvas(genes, stage, size, o); D.put(g, c, x - size / 2, y - size * 0.93, size); return c; };
  // the pixel sprite's frames: 0 standing, 1 breathing, 2 blinking, 3 stepping, 4 asleep, 5 sitting
  D.sprite = (genes, stage, frame = 0, wilt = false, px = 256, mood) => { const k = genes.morph && frame === 1 ? 1 : 0; return D.canvas(genes, stage, 0, { px, wilt, mood, blink: frame === 2, breath: frame === 1, pose: frame === 4 ? 'curl' : 'front', frame: k }); };
  // paints a kept picture without blurring it, whatever the context is set to, and in the colours of the night if it is a night one (zoo/layers.js)
  // low: breathing out. The rows above that share of the picture are laid one dot lower, over the row below them: whole dots, and no new picture
  D.put = function (g, img, x, y, w, h = w, low = 0){
    const n = g.n && g.n.pictures && g.n.m ? g.n : null, was = g.imageSmoothingEnabled, m = g.getTransform(), to = Math.abs(m.a) * w; let straight = Math.abs(m.b) + Math.abs(m.c) < 0.001 && w === h && Math.abs(Math.abs(m.a) - Math.abs(m.d)) < 0.001;
    const by = () => Math.max(1, Math.round(to / img.width)), fits = () => Math.abs(to / img.width / by() - 1) <= 0.05;
    if (straight && !fits() && img.again){ if (img.asked === to) img = img.again(to); else img.asked = to; } // it stays this large: then one made for this size
    if (n && !n.pictures.get(img)){ // mixed in by the graphics chip: reading the dots of a large picture would make the evening stutter
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const q = c.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = 'rgb(' + n.m.map(v => Math.round(v * 255)).join() + ')'; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(img, 0, 0); n.pictures.set(img, c); }
    if (was) g.imageSmoothingEnabled = false;
    // whole dots on the dots of the screen, its feet where they were asked for
    if (straight && fits()){ const W = img.width * by(), k = 1 / Math.abs(m.a), X = m.a * (x + w / 2) + m.e, Y = m.d * (y + h * 0.93) + m.f, dx = (Math.round(X - W / 2) + W / 2 - X) / m.a, dy = (Math.round(Y - W * 0.93) + W * 0.93 - Y) / m.d, s = W * k, L = x + w / 2 + dx - s / 2, U = y + h * 0.93 + dy - s * 0.93; if (low){ const r = Math.round(img.height * low), q = s / img.height; g.drawImage(img, 0, r, img.width, img.height - r, L, U + r * q, s, (img.height - r) * q); g.drawImage(img, 0, 0, img.width, r, L, U + q, s, r * q); } else g.drawImage(img, L, U, s, s); }
    else g.drawImage(img, x, y, w, h);
    if (was) g.imageSmoothingEnabled = true;
  };
  // the mood on its face, from its state in the zoo: {mood, mud}
  D.moodOf = function (a, asleep){ const m = root.ZooSim.mood(a); return { mud: m === 'dirty' || a.clean < 25, mood: asleep ? 'asleep' : root.ZooFeel ? root.ZooFeel.face(a) : { hungry: 'hungry', sad: 'sad', sulky: 'sulky', sick: 'sick', dirty: 'shy' }[m] || 'happy' }; };
  // a picture for a panel: an element of its own, `size` CSS px across.
  // Speed: a page full of them opens at once and is filled in a few at a time (the first ones straight away), as the house's shelves are.
  const slices = []; let slicing = 0, spent = 0, since = -1e9;
  function slice(){ const t = clock(); while (slices.length && clock() - t < 9) try { slices.shift()(); } catch (e) { console.warn(e); } slicing = slices.length ? root.setTimeout(slice, 8) : 0; }
  D.later = function (ready, f){ const t = clock(); if (t - since > 60){ since = t; spent = 0; } if (ready || !slices.length && spent < 14 || !root.setTimeout){ f(); spent += clock() - t; return; } slices.push(f); if (!slicing) slicing = root.setTimeout(slice, 0); };
  D.dotsOf = (size, o = {}) => { const [N, k] = sizeOf(size, o); return N * k; }; D.has = (genes, stage, size, o = {}) => kept.has(keyOf(genes, stage, o, size));
  D.pic = function (genes, stage, size, o = {}){
    const px = D.dotsOf(size, o), c = document.createElement('canvas'); c.width = c.height = px; c.className = 'hdpic'; c.style.imageRendering = 'pixelated'; c.style.width = c.style.height = px / dpr() + 'px';
    D.later(D.has(genes, stage, size, o), () => c.getContext('2d').drawImage(D.canvas(genes, stage, size, o), 0, 0)); return c;
  };
  // For the places where the animals live: the picture if there is one, else the one it had a moment ago (was), and the wanted one
  // is made soon after by work(). null when it never had one and this frame has no time left. now: make it whatever it costs (a photo)
  const wanted = new Map(), latest = new WeakMap(); let first = 0, rests = 0, cost = 0;
  function timed(genes, stage, o){ const t = clock(), c = D.canvas(genes, stage, 0, o), ms = clock() - t; cost = cost ? cost * 0.8 + ms * 0.2 : ms; latest.set(genes, c); return c; }
  D.soon = function (genes, stage, o, was, now){
    const key = keyOf(genes, stage, o), c = kept.get(key);
    if (c){ kept.delete(key); kept.set(key, c); latest.set(genes, c); return c; }
    if (now) return D.canvas(genes, stage, 0, o);
    was = was || latest.get(genes); if (was && was.grid !== o.grid) was = null; // another age, or another screen
    if (!was && first < 24) { const t = clock(); was = timed(genes, stage, o); first += Math.max(1, clock() - t); return was; }
    wanted.delete(key); wanted.set(key, [genes, stage, o]); if (wanted.size > 80) wanted.delete(wanted.keys().next().value);
    return was || null;
  };
  // once a frame, when the place is drawn: one of the wanted pictures, the newest first and blinks last. On a slow device it
  // rests three times as long as a picture took, so that the zoo keeps moving while the pictures come in.
  D.work = function (){
    first = 0; const t = clock(); if (!wanted.size || t < rests) return;
    let key = null; for (const [k, w] of wanted) if (!w[2].blink || key == null || wanted.get(key)[2].blink) key = k;
    const w = wanted.get(key); wanted.delete(key); timed(...w); rests = cost > 1.5 ? clock() + cost * 3 : 0;
  };
  // which dots of a 32 by 32 picture are animal: for mud, water lines and the like
  const masks = new Map();
D.mask = function (genes, stage){ const k = lookOf(genes) + stage; let m = masks.get(k); if (!m){ m = D.canvas(genes, stage, 0, { grid: 32 }).getContext('2d').getImageData(0, 0, 32, 32).data; if (masks.size > 60) masks.clear(); masks.set(k, m); } return m; };
  D.stats = () => ({ kept: kept.size, dots: held, wanted: wanted.size, cost }); D.forget = () => { kept.clear(); held = 0; faceless.clear(); faceRoom = 0; wanted.clear(); };
  root.ZooHD = D;
})(typeof self !== 'undefined' ? self : this);
