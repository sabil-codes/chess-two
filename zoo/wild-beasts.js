// What only the wild ones of the mountain have (zoo/wild-kinds.js), drawn on the animals' own grid: zoo/hd.js calls these when genes.wild is set.
//   H.wild.CLASS   how each is built   up(genes, st)  room above the head   back()  behind the body   coat()  on it   face()  on the head   top()  over the head
// Everything is in the same box of 100 by 100 as the other animals, in the same flat tones, with the same faces on top.
(function (root){
  'use strict';
  const H = root.ZooHDParts; if (!H) return; const PI = Math.PI, TAU = PI * 2, { mix, line } = H, W = H.wild = {}, tone = H.tone;
  W.CLASS = { porcupine: 'teddy', wolf: 'cat', macaque: 'teddy', hyena: 'cat', partridge: 'bird', nuthatch: 'bird', eagle: 'bird', gazelle: 'hoof', cheetah: 'cat', genet: 'cat', boar: 'heavy', stag: 'hoof' };
  const BLACK = tone([250, 14, 20]), SNOW = tone([40, 24, 94]), RED = tone([8, 74, 52]), IVORY = tone([42, 56, 84]), GOLD = tone([38, 70, 58]), HORN = tone([26, 24, 34]), CREAM = tone([42, 60, 78]), CHEST = tone([14, 62, 34]);
  W.up = (g, st) => ({ stag: [0.35, 0.95, 1.7][st], gazelle: [0.3, 0.8, 1.15][st], porcupine: [0.3, 0.7, 0.85][st], hyena: [0.3, 0.5, 0.5][st], boar: 0.35 }[g.wild] || 0);
  const flat = (g, t, pts) => { g.fillStyle = t; g.fill(H.poly(pts, true)); }, oval = (g, t, x, y, a, b, r) => { g.fillStyle = t; g.fill(H.oval(x, y, a, b, r || 0)); };
  // a stroke that ends in a point
  const wedge = (g, t, x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; g.fillStyle = t; g.fill(H.poly([[x0 - nx * 1.2, y0 - ny * 1.2], [mix(x0, x1, 0.6) - nx * 1.2, mix(y0, y1, 0.6) - ny * 1.2], [x1, y1, 1], [mix(x0, x1, 0.6) + nx * 1.2, mix(y0, y1, 0.6) + ny * 1.2], [x0 + nx * 1.2, y0 + ny * 1.2]], true)); };
  const quill = (g, x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * l * u - s * v, y + s * l * u + c * v]; H.fill(g, H.poly([at(0, -w), at(0.7, -w * 0.9), at(1, 0).concat(1), at(0.7, w * 0.9), at(0, w)]), SNOW, { x, y, r: l }, { flat: 1 }); g.fillStyle = '#4a3a46'; for (const [u, v] of [[0.36, 0.54], [0.76, 0.9]]) g.fill(H.poly([at(u, -w), at(v, -w * 0.9), at(v, w * 0.9), at(u, w)])); };

  // ---------- behind the body: quills, crests ----------
  W.back = function (g, R, genes, C, st, turned){
    const { b, h } = R, id = genes.wild;
    if (id === 'porcupine'){ const n = [8, 9, 11][st], L = [15, 22, 28][st]; if (turned) for (let i = 0; i < n; i++){ const u = i / (n - 1), a = -PI * (0.62 + 0.36 * u); quill(g, b.x + b.rx * (0.5 - u * 1.3), b.y - b.ry * (0.55 - u * 0.4), a, L * ([1.12, 1.12, 0.84][st] + (i % 3) * 0.18), [1.9, 2, 2.3][st]); }
      else for (let i = 0; i < n; i++){ const u = i / (n - 1) * 2 - 1, a = -PI / 2 + u * 1.75; quill(g, b.x + u * b.rx * 0.7, b.y - b.ry * (0.5 - Math.abs(u) * 0.55), a, L * (0.95 + (i % 2) * 0.16), [1.9, 1.9, 2.2][st]); } }
    if ((id === 'hyena' || id === 'boar') && turned && st){ const n = 9, L = (id === 'hyena' ? [0, 7, 9] : [0, 5, 7])[st]; for (let i = 0; i < n; i++){ const u = i / (n - 1), x = b.x + b.rx * (0.85 - u * 1.5), y = b.y - b.ry * (0.62 + 0.4 * Math.sin(u * PI)); H.fill(g, H.poly([[x - 2.2, y + 4], [x - 1.8 - L * 0.4, y - L, 1], [x + 2.2, y + 4]], true), C.dark, { x, y, r: L }, { lw: 0.8 }); } }
  };

  // ---------- on the body ----------
  W.coat = function (g, b, genes, C, st, turned){
    const { x, y, rx, ry } = b, id = genes.wild, X = u => x + u * rx, Y = v => y + v * ry;
    const rows = (t, r, list) => { for (const [u, v, k] of list) oval(g, t, X(u), Y(v), r * (k || 1) * 1.1, r * (k || 1) * 0.86, u * 0.4); };
    const under = (v = 1.02, k = 0.62) => H.glow(g, X(0.1), Y(v), rx * 0.95, ry * k, C.belly.c, 1, 0.5), bib = (w = 0.6, l = 0.8) => H.fill(g, H.blob(x, Y(0.24), rx * w, ry * l), C.belly, { x, y, r: rx }, { line: false, flat: 1 });
    switch (id){
      case 'porcupine': if (!turned){ H.glow(g, x, Y(0.3), rx * 0.62, ry * 0.7, C.belly.c, 1, 0.5); for (let i = 0; i < 5; i++) line(g, C.fur.hi, 0.8, q => { const u = -0.6 + i * 0.3; q.moveTo(X(u), Y(-0.1)); q.lineTo(X(u * 1.1), Y(0.12)); }); } break;
      case 'wolf': if (turned) flat(g, C.dark.lit, [[X(-1.1), Y(-1.2)], [X(0.9), Y(-1.2)], [X(0.75), Y(-0.42)], [X(0.1), Y(-0.16)], [X(-0.8), Y(-0.3)]]); else for (const s of [-1, 1]) flat(g, C.dark.lit, [[X(s * 1.1), Y(-0.9)], [X(s * 0.74), Y(-0.6)], [X(s * 0.8), Y(0.05)], [X(s * 1.1), Y(0.2)]]); break;
      case 'macaque': if (!turned) bib(0.5, 0.62); break;
      case 'hyena': if (turned){ for (let i = -3; i <= 3; i++) wedge(g, C.dark.base, X(i * 0.28), Y(-0.86), X(i * 0.26 + 0.05), Y(i % 2 ? 0.5 : 0.8), st ? 2.8 : 2.4); } else for (const s of [-1, 1]) for (const v of [-0.4, -0.05, 0.3, 0.62]) wedge(g, C.dark.base, X(s * 1.08), Y(v - 0.1), X(s * 0.46), Y(v + 0.02), 2.7); break;
      case 'partridge': if (turned) under(1.02, 0.7); if (st){ for (const s of turned ? [1] : [-1, 1]) for (let i = 0; i < 4; i++){ const u = turned ? -0.5 + i * 0.26 : s * (0.94 - i * 0.02), v = turned ? 0.3 : -0.1 + i * 0.24; line(g, SNOW.base, 2.3, q => { q.moveTo(X(u), Y(v)); q.lineTo(X(u - s * 0.16), Y(v + 0.26)); }); line(g, CHEST.base, 1.3, q => { q.moveTo(X(u) + 1.6, Y(v)); q.lineTo(X(u - s * 0.16) + 1.6, Y(v + 0.26)); }); line(g, BLACK.base, 0.8, q => { q.moveTo(X(u) - 1.3, Y(v)); q.lineTo(X(u - s * 0.16) - 1.3, Y(v + 0.26)); }); }
          flat(g, CHEST.base, [[X(-0.86), Y(-0.92)], [X(0.86), Y(-0.92)], [X(0.62), Y(-0.56)], [X(0), Y(-0.36)], [X(-0.62), Y(-0.56)]]); for (const [u, v] of [[-0.56, -0.72], [-0.3, -0.58], [0, -0.54], [0.3, -0.58], [0.56, -0.72], [-0.14, -0.74], [0.16, -0.74]]) oval(g, SNOW.hi, X(u), Y(v), 1, 0.9); }
        else for (const s of [-1, 0, 1]) wedge(g, CHEST.lit, X(s * 0.6), Y(-1.05), X(s * 0.66), Y(0.1), 2.6); break;
      case 'nuthatch': if (turned) under(1.02, 0.8); else bib(0.72, 0.96); if (!turned) oval(g, SNOW.base, x, Y(-0.7), rx * 0.52, ry * 0.32); break;
      case 'eagle': if (!st) break; for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) line(g, r < 1 ? GOLD.base : C.fur.lit, 1.1, q => { const u = X((i + (r % 2) * 0.5) * 0.28), v = Y(-0.5 + r * 0.32); q.moveTo(u - 2, v); q.quadraticCurveTo(u, v + 3, u + 2, v); }); break;
      case 'gazelle': under(1.0, 0.72); if (turned) flat(g, C.dark.base, [[X(-0.9), Y(0.16)], [X(0), Y(0.36)], [X(0.92), Y(0.1)], [X(0.9), Y(0.42)], [X(0), Y(0.64)], [X(-0.88), Y(0.42)]]); break;
      case 'cheetah': under(1.04, 0.5); if (!turned) bib(0.5, 0.8); rows(C.dark.base, st === 0 ? 1.3 : 1.45, turned ? [[-0.8, -0.3], [-0.5, -0.66], [-0.2, -0.3], [0.1, -0.7], [0.4, -0.32], [0.7, -0.6], [-0.62, 0.1], [-0.02, 0.1], [0.3, 0.16], [0.76, 0.02], [-0.34, 0.4], [0.5, 0.46]] : [[-0.8, -0.2], [0.8, -0.2], [-0.72, 0.16], [0.72, 0.16], [-0.86, 0.46], [0.86, 0.46], [-0.62, 0.7], [0.62, 0.7], [-0.6, -0.5], [0.6, -0.5]]);
        if (st === 0 && turned) flat(g, SNOW.dim, [[X(-1.1), Y(-1.3)], [X(1), Y(-1.3)], [X(0.8), Y(-0.6)], [X(0), Y(-0.42)], [X(-0.9), Y(-0.5)]]); break;
      case 'genet': under(1.04, 0.44); if (!turned) bib(0.5, 0.8); if (turned){ flat(g, C.dark.base, [[X(-1), Y(-0.92)], [X(0.9), Y(-0.92)], [X(0.86), Y(-0.72)], [X(-0.96), Y(-0.7)]]); rows(C.dark.base, 1.75, [[-0.78, -0.34], [-0.42, -0.36], [-0.06, -0.36], [0.3, -0.36], [0.66, -0.32], [-0.6, 0.06, 0.9], [-0.22, 0.06, 0.9], [0.14, 0.06, 0.9], [0.5, 0.06, 0.9], [-0.4, 0.42, 0.7], [0.02, 0.44, 0.7], [0.42, 0.42, 0.7]]); } else rows(C.dark.base, 1.7, [[-0.8, -0.3], [0.8, -0.3], [-0.68, 0.02], [0.68, 0.02], [-0.82, 0.3], [0.82, 0.3], [-0.66, 0.6], [0.66, 0.6]]); break;
      case 'boar': if (!st){ for (const v of [-0.62, -0.2, 0.22]) line(g, C.belly.base, 2.5, q => { q.moveTo(X(-1), Y(v + 0.12)); q.quadraticCurveTo(x, Y(v - 0.1), X(1), Y(v + 0.1)); }); } else { for (let i = 0; i < 14; i++) line(g, i % 3 ? C.fur.hi : C.dark.base, 0.9, q => { const u = ((i * 5) % 14) / 7 - 1, v = ((i * 3) % 7) / 7 * 1.3 - 0.8; q.moveTo(X(u * 0.86), Y(v)); q.lineTo(X(u * 0.86) - 1.2, Y(v) + 3.4); }); } break;
      case 'stag': under(1.04, 0.6); rows(C.belly.lit, st === 0 ? 1.6 : 1.3, turned ? [[-0.7, -0.4], [-0.36, -0.62], [0, -0.44], [0.34, -0.62], [0.66, -0.36], [-0.5, 0], [-0.12, -0.04], [0.28, -0.02]] : [[-0.6, -0.3], [0.6, -0.3], [-0.7, 0.1], [0.7, 0.1]]); if (turned) flat(g, C.dark.base, [[X(-0.95), Y(-1.04)], [X(0.9), Y(-1.04)], [X(0.8), Y(-0.84)], [X(-0.9), Y(-0.82)]]); break;
    }
  };

  // ---------- on the head, under the face ----------
  W.face = function (g, h, genes, C, st){
    const { x, y, rx, ry, turn } = h, X = u => x + (u + turn * 0.2 * (1 - u * u * 0.6)) * rx, Y = v => y + v * ry, id = genes.wild, E = H.eyeSpots(h, st, genes, C), eyes = [[-1, E.l], [1, E.r]], er = E.er;
    const pad = (u, v, a, b, t) => H.fill(g, H.blob(X(u), Y(v), rx * a, ry * b), t, { x: X(u), y: Y(v), r: rx * a }, { line: false, flat: 1 });
    switch (id){
      case 'porcupine': for (let i = 0; i < 4; i++) line(g, C.fur.hi, 0.9, q => { q.moveTo(X(-0.3 + i * 0.2), Y(-0.95)); q.lineTo(X(-0.4 + i * 0.26), Y(-0.6)); }); break;
      case 'wolf': pad(0, 0.62, 0.56, 0.42, C.belly); for (const s of [-1, 1]){ pad(s * 0.42, -0.36, 0.18, 0.13, C.belly); flat(g, C.fur.shade, [[X(s * 1.06), Y(-0.2)], [X(s * 0.8), Y(0.02)], [X(s * 0.72), Y(0.4)], [X(s * 1.02), Y(0.36)]]); } flat(g, C.fur.shade, [[X(-0.14), Y(-1.1)], [X(0.14), Y(-1.1)], [X(0.07), Y(-0.2)], [X(-0.07), Y(-0.2)]]); break;
      case 'macaque': for (const s of [-1, 1]) flat(g, C.fur.shade, [[X(s * 1.06), Y(-0.1)], [X(s * 0.84), Y(0.0)], [X(s * 0.72), Y(0.7)], [X(s * 0.98), Y(0.6)]]); wedge(g, C.fur.shade, X(0), Y(-1.04), X(0), Y(-0.4), rx * 0.2); break;
      case 'hyena': pad(0, 0.5, 0.52, 0.44, C.belly); for (const s of [-1, 1]){ for (const v of [-0.06, 0.28]) wedge(g, C.dark.base, X(s * 1.06), Y(v - 0.08), X(s * 0.68), Y(v), rx * 0.13); wedge(g, C.dark.base, X(s * 0.3), Y(-1.04), X(s * 0.24), Y(-0.46), rx * 0.11); } break;
      case 'partridge': if (!st){ wedge(g, CHEST.lit, X(0), Y(-1.05), X(0), Y(-0.1), rx * 0.4); for (const s of [-1, 1]) wedge(g, CHEST.lit, X(s * 1.04), Y(-0.1), X(s * 0.5), Y(-0.04), rx * 0.14); break; }
        for (const s of [-1, 1]) pad(s * 0.42, 0.14, 0.46, 0.6, tone([214, 10, 72])); pad(0, 0.62, 0.44, 0.4, tone([214, 10, 76])); flat(g, CHEST.base, [[X(-0.36), Y(-1.1)], [X(0.36), Y(-1.1)], [X(0.26), Y(-0.46)], [X(0), Y(-0.1)], [X(-0.26), Y(-0.46)]]); for (const [, e] of eyes) oval(g, RED.lit, e[0], e[1], er * 1.42, er * 1.42); for (const s of [-1, 1]) wedge(g, CREAM.dim, X(s * 1.0), Y(0.02), X(s * 0.72), Y(0.36), rx * 0.16); break;
      case 'nuthatch': pad(0, 0.5, 0.92, 0.62, SNOW); for (const s of [-1, 1]) flat(g, SNOW.base, [[X(s * 0.05), Y(-0.36)], [X(s * 0.6), Y(-0.52)], [X(s * 1.1), Y(-0.36)], [X(s * 1.1), Y(-0.14)], [X(s * 0.5), Y(-0.24)]]); if (st) flat(g, C.dark.base, [[X(-0.62), Y(-1.1)], [X(0.62), Y(-1.1)], [X(0.54), Y(-0.58)], [X(0), Y(-0.38)], [X(-0.54), Y(-0.58)]]); for (const [s, e] of eyes) flat(g, st ? C.dark.base : C.fur.shade, [[e[0] - s * er * 1.7, e[1] - er * 0.2], [e[0], e[1] - er * 1.3], [e[0] + s * er * 1.2, e[1] - er * 0.9], [X(s * 1.12), e[1] - er * 0.6], [X(s * 1.12), e[1] + er * 0.9], [e[0], e[1] + er * 1.05]]); break;
      case 'eagle': if (!st){ for (const [, e] of eyes) H.glow(g, e[0], e[1], er * 1.9, er * 1.7, [30, 14, 74], 1, 0.6); break; } flat(g, GOLD.base, [[X(-1.1), Y(-0.6)], [X(-0.6), Y(-1.14)], [X(0.6), Y(-1.14)], [X(1.1), Y(-0.6)], [X(1.1), Y(0.7)], [X(0.7), Y(-0.24)], [X(0), Y(-0.62)], [X(-0.7), Y(-0.24)], [X(-1.1), Y(0.7)]]); for (const [s, e] of eyes) flat(g, C.fur.shade, [[e[0] - s * er * 1.9, e[1] - er * 0.6], [e[0] + s * er * 1.5, e[1] - er * 1.9], [e[0] + s * er * 1.9, e[1] - er * 0.9], [e[0] - s * er * 0.6, e[1] - er * 0.2]]); break;
      case 'gazelle': for (const s of [-1, 1]){ flat(g, C.belly.base, [[X(s * 0.18), Y(-0.7)], [X(s * 0.56), Y(-0.5)], [X(s * 0.4), Y(0.1)], [X(s * 0.24), Y(0.72)], [X(s * 0.14), Y(0.1)]]); const e = s < 0 ? E.l : E.r; flat(g, C.dark.base, [[e[0] - s * er * 0.5, e[1] + er * 0.7], [e[0] + s * er * 0.5, e[1] + er * 0.8], [X(s * 0.3), Y(0.72)], [X(s * 0.18), Y(0.62)]]); } pad(0, 0.72, 0.4, 0.34, C.belly); flat(g, C.dark.lit, [[X(-0.12), Y(-0.16)], [X(0.12), Y(-0.16)], [X(0.09), Y(0.2)], [X(-0.09), Y(0.2)]]); break;
      case 'cheetah': pad(0, 0.62, 0.56, 0.44, C.belly); for (const [s, e] of eyes) line(g, C.dark.base, rx * 0.085, q => { q.moveTo(e[0] - s * er * 0.9, e[1] + er * 0.5); q.quadraticCurveTo(X(s * 0.17), Y(0.36), X(s * 0.3), Y(0.76)); }); for (const [u, v] of [[-0.6, -0.62], [-0.3, -0.78], [0, -0.62], [0.3, -0.78], [0.6, -0.62], [-0.16, -0.94], [0.16, -0.94], [-0.86, 0.1], [0.86, 0.1], [-0.84, 0.38], [0.84, 0.38]]) oval(g, C.dark.base, X(u), Y(v), rx * 0.055, ry * 0.05); if (!st) flat(g, SNOW.dim, [[X(-0.5), Y(-1.14)], [X(0.5), Y(-1.14)], [X(0.3), Y(-0.86)], [X(-0.3), Y(-0.86)]]); break;
      case 'genet': for (const [s, e] of eyes){ flat(g, C.dark.lit, [[X(s * 0.12), Y(0.12)], [e[0] - s * er * 0.6, e[1] + er * 0.8], [X(s * 0.5), Y(0.52)], [X(s * 0.24), Y(0.66)]]); oval(g, SNOW.hi, e[0] + s * er * 0.3, e[1] + er * 1.7, er * 0.9, er * 0.42); oval(g, SNOW.hi, e[0] - s * er * 0.2, e[1] - er * 1.55, er * 0.7, er * 0.3); } wedge(g, C.dark.base, X(0), Y(-1.06), X(0), Y(-0.36), rx * 0.1); pad(0, 0.74, 0.3, 0.22, SNOW); break;
      case 'boar': if (!st){ for (const u of [-0.42, 0, 0.42]) wedge(g, C.belly.base, X(u), Y(-1.06), X(u * 0.8), Y(-0.44), rx * 0.13); } else { for (let i = 0; i < 6; i++) line(g, C.fur.hi, 0.9, q => { q.moveTo(X(-0.7 + i * 0.28), Y(-0.86 + (i % 2) * 0.2)); q.lineTo(X(-0.72 + i * 0.28), Y(-0.6 + (i % 2) * 0.2)); }); for (const s of [-1, 1]) flat(g, C.belly.dim, [[X(s * 1.05), Y(0.2)], [X(s * 0.66), Y(0.3)], [X(s * 0.6), Y(0.62)], [X(s * 0.9), Y(0.74)]]); } break;
      case 'stag': pad(0, 0.72, 0.46, 0.36, C.belly); for (const s of [-1, 1]) pad(s * 0.42, -0.02, 0.24, 0.28, C.belly); flat(g, C.fur.shade, [[X(-0.2), Y(-1.1)], [X(0.2), Y(-1.1)], [X(0.13), Y(0.1)], [X(-0.13), Y(0.1)]]); break;
    }
  };

  // ---------- over the head: antlers, horns, crest, tusks, the long bill ----------
  W.top = function (g, h, genes, C, st){
    const { x, y, rx, ry, turn } = h, id = genes.wild, cx = x + turn * rx * 0.06;
    if (id === 'stag'){
      if (st === 0) for (const s of [-1, 1]) H.ball(g, cx + s * rx * 0.3, y - ry * 0.94, rx * 0.08, ry * 0.1, C.dark);
      else if (st === 1) for (const s of [-1, 1]) H.tube(g, [[cx + s * rx * 0.32, y - ry * 0.86], [cx + s * rx * 0.4, y - ry * 1.4], [cx + s * rx * 0.52, y - ry * 1.72]], 2.6, HORN);
      else for (const s of [-1, 1]){ const P = (u, v) => [cx + s * rx * u, y - ry * v], tine = (a, b, w) => H.tube(g, [P(...a), P((a[0] + b[0]) / 2 + 0.05, (a[1] + b[1]) / 2 - 0.04), P(...b)], w, HORN); // five points a side
        H.tube(g, [P(0.3, 0.84), P(0.72, 1.12), P(1.02, 1.6), P(0.78, 2.34)], 3.3, HORN); tine([0.52, 1.02], [0.36, 1.5], 2.2); tine([0.76, 1.24], [0.66, 1.74], 2.2); tine([0.9, 1.6], [1.3, 1.78], 2.3); tine([0.9, 1.98], [1.22, 2.26], 2.2); H.ball(g, ...P(0.3, 0.86), rx * 0.12, ry * 0.1, HORN); }
    }
    if (id === 'gazelle'){
      if (st === 0) for (const s of [-1, 1]) H.ball(g, cx + s * rx * 0.24, y - ry * 0.94, rx * 0.07, ry * 0.12, HORN);
      else for (const s of [-1, 1]){ const L = st === 1 ? 1.5 : 2.0, pts = [[cx + s * rx * 0.24, y - ry * 0.84], [cx + s * rx * 0.42, y - ry * (0.84 + (L - 0.84) * 0.5)], [cx + s * rx * 0.26, y - ry * L]]; H.tube(g, pts, st === 1 ? 2.5 : 3.1, HORN); for (let i = 1; i < (st === 1 ? 4 : 6); i++){ const u = i / 7, v = 1 - u, px = v * v * pts[0][0] + 2 * v * u * pts[1][0] + u * u * pts[2][0], py = v * v * pts[0][1] + 2 * v * u * pts[1][1] + u * u * pts[2][1]; line(g, HORN.hi, 0.8, q => { q.moveTo(px - 1.3, py); q.lineTo(px + 1.3, py - 0.3); }); } }
    }
    if (id === 'porcupine'){ const n = [5, 7, 9][st], L = ry * [0.34, 0.7, 0.86][st]; for (let i = 0; i < n; i++){ const u = i / (n - 1) * 2 - 1, X = cx + u * rx * 0.42, Y = y - ry * (0.98 - Math.abs(u) * 0.12), a = -PI / 2 + u * 0.66; H.tube(g, [[X, Y + 2], [X + Math.cos(a) * L * 0.5, Y + Math.sin(a) * L * 0.6], [X + Math.cos(a) * L + (st ? 1.6 : 0), Y + Math.sin(a) * L]], 1.5, i % 2 ? SNOW : C.fur.c[2] > 40 ? C.fur : tone([30, 14, 66])); } }
    if (id === 'hyena' && st){ for (let i = 0; i < 5; i++){ const u = (i - 2) / 2, X = cx + u * rx * 0.34; H.fill(g, H.poly([[X - 2.1, y - ry * 0.84], [X - 0.6 + u * 2, y - ry * (1.44 - Math.abs(u) * 0.14), 1], [X + 2.1, y - ry * 0.84]], true), C.dark, { x: X, y: y - ry, r: 6 }, { lw: 0.8 }); } }
    if (id === 'boar' && st){ for (let i = 0; i < 6; i++){ const u = (i - 2.5) / 2.5, X = cx + u * rx * 0.4; H.fill(g, H.poly([[X - 1.9, y - ry * 0.86], [X - 0.4 + u, y - ry * (1.24 - Math.abs(u) * 0.1), 1], [X + 1.9, y - ry * 0.86]], true), C.dark, { x: X, y: y - ry, r: 5 }, { lw: 0.8 }); } }
  };
  // the tusks and the crossed bill lie over the nose: zoo/hd.js calls this after the face
  W.last = function (g, h, genes, C, st){
    const { x, y, rx, ry, turn } = h, X = u => x + (u + turn * 0.3) * rx, Y = v => y + v * ry;
    if (genes.wild === 'boar' && st === 2) for (const s of [-1, 1]) H.fill(g, H.poly([[X(s * 0.24), Y(0.66)], [X(s * 0.4), Y(0.66)], [X(s * 0.47), Y(0.3), 1], [X(s * 0.31), Y(0.52)]], true), IVORY, { x: X(s * 0.36), y: Y(0.5), r: 4 }, { lw: 0.8 });
    if (genes.wild === 'eagle' && st){ g.fillStyle = BLACK.lit; g.fill(H.poly([[X(-0.08), Y(0.42)], [X(0.08), Y(0.42)], [X(0), Y(0.64), 1]])); }
  };
})(typeof self !== 'undefined' ? self : this);
