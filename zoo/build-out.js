// The house from outside, once she has changed it: every roof, wall, door, window, porch, chimney, path and sign of the paint box, drawn in code
// in the storybook style; and the screen to choose them on. What may be chosen is in zoo/build-rules.js (OUT). window.ZooBuildOut.
//   ZooBuild.outside(season) -> a kept picture of 104 x 92 units, .lw and .lh, for its place at (4 * 16 - 12, 2 * 16 - 22) in the yard; null: the usual house
// The walls stand at x 3 to 77 and the ground is at y 64, counted from (12, 22) in the picture. The door is in the middle, as in the yard's map.
(function (root){
  'use strict';
  const O = {}, B = root.ZooBuild, R = root.ZooRooms, X = root.ZooBuildArt, M = root.ZooMusic, PP = root.ZooPlacesPage, PA = root.ZooPlacesArt, A = root.ZooArt, K = root.ZooAlg, P = X.P, T = 16, TAU = Math.PI * 2, tone = X.tone;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const STONE = [30, 14, 78], LEAF = 'leaf', SNOW = '#ffffff';
  const inside = (g, f) => { g.save(); g.clip(); f(); g.restore(); };
  const shut = (g, t, w = 0.7) => { g.strokeStyle = t.line; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); };
  const flower = (g, x, y, r, c) => P.flower(g, x, y, r, tone(c).a, '#ffd45e', 5);

  // ---------- the roof ----------
  // its outline from the eaves up; e: height of the eaves, r: of the ridge
  const SHAPE = {
    gable(g, e, r){ g.moveTo(11, r); g.quadraticCurveTo(40, r - 2.6, 69, r); g.quadraticCurveTo(76, r + (e - r) * 0.48, 86, e - 3); g.quadraticCurveTo(86.6, e, 84, e + 0.4); g.quadraticCurveTo(40, e + 3, -4, e + 0.4); g.quadraticCurveTo(-6.6, e, -6, e - 3); g.quadraticCurveTo(4, r + (e - r) * 0.48, 11, r); },
    round(g, e, r){ g.moveTo(-6, e - 2); g.bezierCurveTo(-4, r + 4, 12, r - 5, 40, r - 5); g.bezierCurveTo(68, r - 5, 84, r + 4, 86, e - 2); g.quadraticCurveTo(86, e + 1, 83, e + 0.6); g.quadraticCurveTo(40, e + 3, -3, e + 0.6); g.quadraticCurveTo(-6, e + 1, -6, e - 2); },
    steep(g, e, r){ const t = Math.max(-19, r - 11); g.moveTo(40, t); g.quadraticCurveTo(43, t + 1, 46, t + 6); g.quadraticCurveTo(62, e - 13, 87, e - 2); g.quadraticCurveTo(87, e + 1, 84, e + 0.6); g.quadraticCurveTo(40, e + 3, -4, e + 0.6); g.quadraticCurveTo(-7, e + 1, -7, e - 2); g.quadraticCurveTo(18, e - 13, 34, t + 6); g.quadraticCurveTo(37, t + 1, 40, t); },
    thatch(g, e, r){ g.moveTo(-6, e - 1); g.quadraticCurveTo(-8, e - 8, 2, e - 15); g.quadraticCurveTo(8, r - 3, 22, r - 3); g.quadraticCurveTo(40, r - 5, 58, r - 3); g.quadraticCurveTo(72, r - 3, 78, e - 15); g.quadraticCurveTo(88, e - 8, 86, e - 1); g.quadraticCurveTo(84, e + 4, 76, e + 1.4); g.quadraticCurveTo(58, e + 4.4, 48, e + 1.6); g.quadraticCurveTo(40, e - 1.4, 32, e + 1.6); g.quadraticCurveTo(22, e + 4.4, 4, e + 1.4); g.quadraticCurveTo(-4, e + 4, -6, e - 1); },
  };
  SHAPE.terrace = (g, e, r) => { const t = e - 9; g.moveTo(1, t); g.lineTo(79, t); g.lineTo(79, e + 1); g.lineTo(1, e + 1); g.closePath(); }; // a flat roof to sit on, behind a low wall
  SHAPE.scallop = SHAPE.gable; SHAPE.garden = SHAPE.gable;
  function roof(g, o, e, r, snow){
    if (o.roof === 'terrace') return terrace(g, o, e, snow);
    const t = tone(o.roofc), top = o.roof === 'steep' ? Math.max(-19, r - 11) : r - 5, path = () => { g.beginPath(); (SHAPE[o.roof] || SHAPE.gable)(g, e, r); g.closePath(); };
    path(); g.fillStyle = t.a; g.fill(); inside(g, () => {
      if (o.roof === 'thatch'){ g.fillStyle = P.down(g, top, e + 4, t.hi, t.a, t.lo); g.fillRect(-10, top - 2, 100, e - top + 8); for (let i = 0; i < 170; i++){ const x = -8 + (i * 37 % 96), y = top + (i * 23 % 100) / 100 * (e - top + 4), l = 3.4 + i % 3; g.strokeStyle = i % 3 ? t.lo : t.hi; g.globalAlpha = 0.6; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 40) * 0.045, y + l); g.stroke(); } g.globalAlpha = 1; for (const y of [e - 9]) { g.strokeStyle = t.dk; g.lineWidth = 0.8; g.beginPath(); for (let x = -8; x < 90; x += 5){ g.moveTo(x, y); g.lineTo(x + 2.5, y + 2.4); g.lineTo(x + 5, y); } g.stroke(); } }
      else if (o.roof === 'garden'){ const l = tone(snow ? 'white' : LEAF); g.fillStyle = P.down(g, top, e, l.hi, l.a, l.lo); g.fillRect(-10, top - 3, 100, e - top + 8); for (let i = 0; i < 90; i++){ g.strokeStyle = i % 2 ? l.hi : l.lo; g.lineWidth = 0.6; const x = -6 + i * 29 % 92, y = top + 3 + i * 17 % (e - top); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 3 - 1) * 0.8, y - 2); g.stroke(); } if (!snow) for (let i = 0; i < 22; i++) flower(g, 2 + i * 31 % 78, top + 6 + i * 13 % Math.max(6, e - top - 8), 1.5, ['white', 'pink', 'butter', 'violet'][i % 4]); g.fillStyle = t.a; g.fillRect(-10, e - 4.4, 100, 8); g.fillStyle = t.hi; g.fillRect(-10, e - 4.4, 100, 0.9); }
      else { const fish = o.roof === 'scallop', w = fish ? 6 : 7, step = fish ? 3.6 : 4.4; for (let j = Math.ceil((e - top) / step) + 1; j >= 0; j--) for (let i = -3; i < 100 / w; i++){ const x = i * w + (j % 2 ? w / 2 : 0) - 4, y = top + j * step; g.fillStyle = t.dk; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x + w / 2, y + 0.8, w * 0.53, step, 0, 0, Math.PI); g.fill(); g.globalAlpha = 1; g.fillStyle = fish ? [t.a, t.hi, t.lo][((i - j) % 3 + 3) % 3] : [t.a, t.hi, t.a, t.a][((i + j * 2) % 4 + 4) % 4]; g.beginPath(); g.ellipse(x + w / 2, y, w / 2, step * 0.88, 0, 0, Math.PI); g.fill(); g.fillRect(x, y - step, w, step + 0.2); } g.fillStyle = P.down(g, top, e, 'rgba(255,245,225,0.32)', 'rgba(255,245,225,0)', 'rgba(70,30,80,0.14)'); g.fillRect(-10, top - 3, 100, e - top + 8); }
      if (snow){ const y = r + (e - r) * 0.42; g.beginPath(); g.moveTo(-12, top - 4); g.lineTo(92, top - 4); g.lineTo(92, y + 2); for (let k = 0; k < 11; k++){ const x = 92 - k * 9.6; g.quadraticCurveTo(x - 2, y + 7 + (k % 3) * 2, x - 4.8, y + 2 + (k % 2) * 2); g.quadraticCurveTo(x - 7, y - 1, x - 9.6, y + 1); } g.closePath(); g.fillStyle = '#d8e6f4'; g.fill(); g.translate(0, -1.3); g.fillStyle = SNOW; g.fill(); }
    }); path(); shut(g, o.roof === 'garden' ? tone([140, 30, 40]) : t, 1);
    if (o.roof === 'steep'){ const cy = e - 11; P.oval(g, 40, cy, 5, 5, 'cream', { lw: 0.7 }); P.oval(g, 40, cy, 3.6, 3.6, 'sky', { lw: 0.4 }); P.line(g, tone('cream').a, 0.8, [40, cy - 3.6], [40, cy + 3.6]); P.line(g, tone('cream').a, 0.8, [36.4, cy], [43.6, cy]); }
    if (o.roof === 'round' || o.roof === 'thatch'){ P.heart(g, 40, e - 11, 4.4, 'rgba(255,250,235,0.95)', t.line); P.heart(g, 40, e - 11, 2.2, tone('pink').a); }
  }

  function terrace(g, o, e, snow){
    const w = tone(o.wallc), t = tone(o.roofc), y = e - 9, two = o.floors === 'two'; // what stands up there, then the wall before it
    P.plate(g, 52, y - 11, 17, 13, 1, o.wallc, { lw: 0.8 }); g.save(); g.beginPath(); K.arch(60.5, y + 2, y - 4.4, 3)(g); g.fillStyle = tone(o.doorc).a; g.fill(); g.restore(); P.plate(g, 50.6, y - 12.6, 19.8, 2.6, 0.9, o.roofc, { lw: 0.6 });
    for (const [x, c] of [[8, 'coral'], [15.4, 'butter']]){ if (snow) P.oval(g, x, y - 2.6, 3, 2, 'white', { lw: 0.4 }); else for (const a of [-0.8, -0.3, 0.3, 0.8]) P.leaf(g, x, y - 1, 5.4, 1.3, a, LEAF); if (!snow) for (const q of [-1.8, 1.6]) flower(g, x + q, y - 4.4 + q * 0.4, 1.4, c); P.plate(g, x - 2.6, y - 2, 5.2, 4, 0.8, 'coral', { lw: 0.5 }); }
    if (!two && !snow){ P.line(g, tone('walnut').a, 0.9, [25, y], [25, y - 12]); P.line(g, tone('walnut').a, 0.9, [46, y], [46, y - 12]); P.poly(g, [[24, y - 12.4], [47, y - 12.4], [48.6, y - 8.8], [22.4, y - 8.8]], '#fffaf2', w.line); for (let i = 0; i < 4; i++) P.poly(g, [[25.6 + i * 5.6, y - 12.2], [28.4 + i * 5.6, y - 12.2], [28.4 + i * 6, y - 9], [25.2 + i * 6, y - 9]], t.a); }
    P.plate(g, 1, y, 78, 10.4, 1, o.wallc, { lw: 0.9 }); for (let i = 0; i < 11; i++){ g.beginPath(); K.arch(6 + i * 6.8, y + 7.4, y + 4.2, 1.7)(g); g.fillStyle = w.dk; g.fill(); } P.plate(g, -0.6, y - 1.4, 81.2, 2.6, 0.9, o.roofc, { lw: 0.6 }); P.plate(g, 0, e + 0.2, 80, 1.8, 0.6, o.roofc, { lw: 0.5 }); if (snow) P.oval(g, 40, y - 1.2, 40, 1.4, 'white', { noline: 1, flat: 1 });
  }

  // ---------- walls ----------
  function walls(g, o, y0){
    const c = o.wallc, t = tone(c), w = 74, x = 3, y1 = 64, body = () => P.rr(g, x, y0, w, y1 - y0, 2); body(); g.fillStyle = P.down(g, y0, y1, t.lo, t.a, t.a, t.hi); g.fill();
    inside(g, () => {
      g.lineWidth = 0.55; g.strokeStyle = t.lo; const foot = !['logs', 'stone', 'tiled'].includes(o.wall);
      if (o.wall === 'plaster') for (let i = 0; i < 16; i++){ g.globalAlpha = 0.55; g.beginPath(); g.moveTo(6 + i * 29 % 66, y0 + 6 + i * 17 % (y1 - y0 - 8)); g.quadraticCurveTo(9 + i * 29 % 66, y0 + 5 + i * 17 % (y1 - y0 - 8), 12 + i * 29 % 66, y0 + 6 + i * 17 % (y1 - y0 - 8)); g.stroke(); }
      if (o.wall === 'tiled'){ for (const [a, b] of [[8, 9], [30, 7], [54, 10], [70, 20], [24, 22]]) if (y0 + b < 50) P.line(g, t.lo, 0.5, [a, y0 + b], [a + 4, y0 + b]); const z = tone(o.doorc); K.dado(g, x, 53.6, w, 12, 6, { bg: '#fdfaf2', a: z.a, b: '#3f9d78', c: '#f2b83f' }, i => i % 2 ? 2 : 0); g.fillStyle = z.a; g.fillRect(x, 52.6, w, 1); }
      if (o.wall === 'boards') for (let y = y1; y > y0; y -= 4.4){ g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x, y - 4.4, w, 0.9); g.fillStyle = t.lo; g.fillRect(x, y - 0.6, w, 0.6); }
      if (o.wall === 'brick'){ g.fillStyle = tone([t.h, t.s * 0.35, Math.min(94, t.l + 14)]).a; g.fillRect(x, y0, w, y1 - y0); for (let j = 0; j * 3.4 < y1 - y0; j++) for (let i = -1; i < 13; i++){ g.fillStyle = [t.a, t.hi, t.lo, t.a][(i * 7 + j * 5 + 70) % 4]; P.rr(g, x + i * 6.4 + (j % 2) * 3.2 + 0.25, y1 - (j + 1) * 3.4 + 0.25, 5.9, 2.9, 0.5); g.fill(); } }
      if (o.wall === 'logs') for (let y = y1; y > y0; y -= 5.2){ P.rr(g, x - 3, y - 5.2, w + 6, 5.2, 2.4); g.fillStyle = P.down(g, y - 5.2, y, t.hi, t.a, t.lo); g.fill(); shut(g, t, 0.4); }
      if (o.wall === 'stone'){ g.fillStyle = t.lo; g.fillRect(x, y0, w, y1 - y0); for (let j = 0; j * 5 < y1 - y0 + 5; j++) for (let i = -1; i < 11; i++){ const q = (i * 5 + j * 3 + 50) % 4; P.rr(g, x + i * 8 + (j % 2) * 4 + (q - 1.5) * 0.3 + 0.3, y1 - (j + 1) * 5 + 0.3, 7.2 + (q % 2) * 0.5, 4.5, 2); g.fillStyle = [t.a, t.hi, tone([t.h, t.s, t.l - 4]).a, t.hi][q]; g.fill(); } }
      if (o.wall === 'timber'){ const b = tone('walnut'); for (const q of [3, 26, 52.4, 74]) { g.fillStyle = b.a; g.fillRect(q, y0, 2.6, y1 - y0); g.fillStyle = b.lo; g.fillRect(q + 2, y0, 0.6, y1 - y0); } for (const q of [y0 + 3, 31.4, 53]) if (q < y1 - 4 && q > y0){ g.fillStyle = b.a; g.fillRect(x, q, w, 2.4); g.fillStyle = b.lo; g.fillRect(x, q + 1.9, w, 0.5); } }
      if (foot){ const s = tone(STONE); g.fillStyle = s.dk; g.fillRect(x, 58.6, w, 6); for (let k = 0; k < 12; k++){ P.rr(g, x - 1 + k * 6.6 - k % 2, 59 + (k % 2) * 0.4, 6, 6, 1.8); g.fillStyle = [s.a, s.hi, s.lo][k % 3]; g.fill(); } }
      g.fillStyle = P.down(g, y0, y0 + 10, 'rgba(70,40,70,0.24)', 'rgba(70,40,70,0)'); g.fillRect(x, y0, w, 10);
    }); body(); shut(g, t, 0.9);
    if (y0 < 20){ P.plate(g, 1.6, 29.6, 76.8, 2.8, 1, o.wall === 'timber' ? 'walnut' : tone(c).l > 80 ? 'white' : 'cream', { lw: 0.5 }); } // between the floors
  }

  // ---------- windows ----------
  const pane = (g, style, x, y, w, h) => { g.beginPath(); if (style === 'lattice') style = 'arch'; if (style === 'round') g.ellipse(x, y, Math.min(w, h) / 2, Math.min(w, h) / 2, 0, 0, TAU); else if (style === 'arch'){ g.moveTo(x - w / 2, y + h / 2); g.lineTo(x - w / 2, y - h * 0.12); g.quadraticCurveTo(x - w / 2, y - h / 2, x, y - h / 2); g.quadraticCurveTo(x + w / 2, y - h / 2, x + w / 2, y - h * 0.12); g.lineTo(x + w / 2, y + h / 2); } else g.rect(x - w / 2, y - h / 2, w, h); g.closePath(); };
  // every window of the house: [x, y, w, h]
  const panes = o => (o.floors === 'two' ? [[15, 43, 11, 12], [65, 43, 11, 12], [15, 19, 10, 11], [40, 19, 10, 11], [65, 19, 10, 11]] : [[15, 42.6, 11, 12.4], [65, 42.6, 11, 12.4]]);
  function window_(g, o, [x, y, w, h], lit){
    const c = tone(o.winc), st = o.win; if (lit){ pane(g, st, x, y, w, h); g.fillStyle = P.down(g, y - h / 2, y + h / 2, '#fff2c0', '#ffd27a'); g.fill(); } else {
      if (st === 'shutters') for (const s of [-1, 1]){ P.plate(g, x + s * (w / 2 + 3.1) - 2.3, y - h / 2 - 0.6, 4.6, h + 1.4, 0.8, o.winc, { lw: 0.5 }); for (let k = 0; k < 4; k++) P.line(g, c.lo, 0.5, [x + s * (w / 2 + 3.1) - 1.3, y - h / 2 + 2 + k * h / 4.4], [x + s * (w / 2 + 3.1) + 1.3, y - h / 2 + 2 + k * h / 4.4]); }
      const f = st === 'shutters' ? 'white' : o.winc; pane(g, st, x, y, w + 2.6, h + 2.6); g.fillStyle = tone(f).a; g.fill(); shut(g, tone(f), 0.6); pane(g, st, x, y, w, h); g.fillStyle = P.down(g, y - h / 2, y + h / 2, '#a5daf2', '#dcf4fd'); g.fill(); inside(g, () => { g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(x - w * 0.42, y + h / 2); g.lineTo(x - w * 0.02, y - h / 2); g.lineTo(x + w * 0.16, y - h / 2); g.lineTo(x - w * 0.22, y + h / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.75)'; for (const s of [-1, 1]){ g.beginPath(); g.moveTo(x + s * w / 2, y - h / 2); g.quadraticCurveTo(x + s * w * 0.18, y - h * 0.1, x + s * w / 2, y + h * 0.3); g.fill(); } });
    }
    if (st === 'lattice'){ pane(g, st, x, y, w, h); inside(g, () => { g.strokeStyle = lit ? '#a98a6a' : c.a; g.lineWidth = 0.7; g.beginPath(); for (let k = -14; k < 16; k += 2.6){ g.moveTo(x + k, y - 8); g.lineTo(x + k + 16, y + 8); g.moveTo(x + k, y - 8); g.lineTo(x + k - 16, y + 8); } g.stroke(); }); return; }
    const f = lit ? '#a98a6a' : tone(st === 'shutters' ? 'white' : o.winc).a, r = st === 'round' ? Math.min(w, h) / 2 : 0; P.line(g, f, 1, [x, y - (r || h / 2)], [x, y + (r || h / 2)]); P.line(g, f, 1, [x - (r || w / 2), y], [x + (r || w / 2), y]);
  }
  function box(g, o, [x, y, w, h], snow){
    if (o.box === 'none') return; const b = y + h / 2 + 1.4; if (o.box === 'herbs') for (let i = 0; i < 7; i++) P.leaf(g, x - 6 + i * 2, b + 1, 3.6 + i % 2, 1.2, (i - 3) * 0.2, i % 2 ? LEAF : 'moss');
    if (o.box === 'flowers'){ for (let i = 0; i < 6; i++) P.oval(g, x - 6 + i * 2.4, b + 0.2, 1.7, 1.3, snow ? 'white' : LEAF, { noline: 1, flat: 1 }); if (!snow) for (let i = 0; i < 5; i++) flower(g, x - 5.4 + i * 2.7, b - 0.9 - (i % 2) * 0.8, 1.6, ['pink', 'white', 'butter'][i % 3]); }
    P.plate(g, x - 7.6, b, 15.2, 3.7, 0.9, o.boxc, { lw: 0.5 }); if (o.box === 'hearts') for (const q of [-4.4, 0, 4.4]) P.heart(g, x + q, b + 1.7, 1.1, '#fff'); if (snow) P.oval(g, x, b, 7.4, 1.1, 'white', { noline: 1, flat: 1 });
  }

  // ---------- the door, and what stands before it ----------
  const LEAFOF = { panel: g => P.rr(g, 33, 40, 14, 25, 1.4), heart: g => P.rr(g, 33, 40, 14, 25, 1.4), stable: g => P.rr(g, 33, 40, 14, 25, 1.4), arch(g){ g.beginPath(); g.moveTo(33, 65); g.lineTo(33, 46); g.quadraticCurveTo(33, 38, 40, 38); g.quadraticCurveTo(47, 38, 47, 46); g.lineTo(47, 65); g.closePath(); }, round(g){ g.beginPath(); g.ellipse(40, 52.4, 11, 12, 0, 0, TAU); }, studded(g){ g.beginPath(); K.arch(40, 65, 45, 8)(g); g.closePath(); } };
  function door(g, o, lit){
    const t = tone(o.doorc), leaf = LEAFOF[o.door] || LEAFOF.panel, k = tone('cream'); if (!lit){
      g.save(); g.beginPath(); g.rect(20, 30, 40, 34.4); g.clip(); leaf(g); g.lineWidth = 4; g.strokeStyle = k.line; g.stroke(); g.lineWidth = 3; g.strokeStyle = k.a; g.stroke(); leaf(g); const q = g.createLinearGradient(33, 0, 47, 0); q.addColorStop(0, t.hi); q.addColorStop(0.5, t.a); q.addColorStop(1, t.lo); g.fillStyle = q; g.fill();
      inside(g, () => { if (o.door === 'panel') for (const [x, y, h] of [[35, 42.4, 8], [40.8, 42.4, 8], [35, 53.4, 9], [40.8, 53.4, 9]]){ P.rr(g, x, y, 4.2, h, 0.7); g.fillStyle = t.lo; g.fill(); P.rr(g, x + 0.5, y + 0.6, 3.7, h - 0.6, 0.6); g.fillStyle = t.a; g.fill(); } else for (const x of [36.5, 40, 43.5]) P.line(g, t.lo, 0.6, [x, 36], [x, 65]); if (o.door === 'studded'){ P.line(g, t.dk, 0.9, [40, 36], [40, 65]); for (const x of [35, 37.6, 42.4, 45]) for (const y of [49, 52.6, 56.2, 59.8]) P.dot(g, x, y, 0.6, '#ffdf96'); } if (o.door === 'stable'){ P.line(g, t.dk, 0.8, [32, 52], [48, 52]); P.line(g, t.dk, 0.7, [33.6, 63], [46.4, 53.4]); } }); leaf(g); shut(g, t, 0.6); g.restore();
      if (o.door === 'stable') P.plate(g, 34, 51, 12, 1.8, 0.4, o.doorc, { lw: 0.4 }); if (o.door === 'round'){ P.dot(g, 40, 53, 1.3, '#a8742a'); P.dot(g, 39.7, 52.7, 0.9, '#ffd166'); } else { P.dot(g, 44.6, 54, 1.1, '#a8742a'); P.dot(g, 44.4, 53.8, 0.75, '#ffd166'); }
      P.plate(g, 29.6, 62.4, 20.8, 3.4, 1.3, STONE, { lw: 0.6 });
    }
    if (o.door === 'heart' || o.door === 'arch'){ P.heart(g, 40, 46.4, 3, t.dk); P.heart(g, 40, 46.4, 2.4, lit ? '#ffe39a' : '#cdeefb'); }
  }
  function porch(g, o, snow){
    const c = o.porchc, t = tone(c); if (o.porch === 'awning'){ for (const x of [28.4, 51.6]) P.line(g, tone('walnut').a, 1, [x, 39], [x, 33]); for (let i = 0; i < 7; i++){ const x0 = 28 + i * 24 / 7, x1 = x0 + 24 / 7, a = 25.6 + i * 28.8 / 7, b = a + 28.8 / 7; g.beginPath(); g.moveTo(x0, 31.6); g.lineTo(x1, 31.6); g.lineTo(b, 38.6); g.arc((a + b) / 2, 38.6, (b - a) / 2, 0, Math.PI); g.closePath(); g.fillStyle = i % 2 ? '#fffaf2' : t.a; g.fill(); shut(g, t, 0.45); } if (snow) P.oval(g, 40, 31.8, 12.4, 1.5, 'white', { noline: 1, flat: 1 }); }
    if (o.porch === 'posts'){ for (const x of [26.6, 51.4]) P.plate(g, x, 37, 2.2, 27.4, 0.8, 'cream', { lw: 0.5 }); P.poly(g, [[22.6, 38], [40, 28.6], [57.4, 38], [56.6, 40], [23.4, 40]], t.a, t.line); P.poly(g, [[28.6, 37.6], [40, 31.6], [51.4, 37.6]], tone('cream').a, tone('cream').line); P.heart(g, 40, 35.4, 1.5, t.a); if (snow) P.poly(g, [[23.4, 37.4], [40, 28.2], [56.6, 37.4], [50, 35.4], [40, 31], [30, 35.4]], SNOW); }
    if (o.porch === 'roses'){ for (const s of [-1, 1]){ g.strokeStyle = tone('moss').a; g.lineWidth = 1.7; g.beginPath(); g.moveTo(40 + s * 11.6, 64.4); g.lineTo(40 + s * 11.6, 42); g.quadraticCurveTo(40 + s * 11, 33.4, 40, 33); g.stroke(); } for (let i = 0; i < 30; i++){ const k = i / 29, a = Math.PI * (1 - k), x = k < 0.32 ? 28.4 : k > 0.68 ? 51.6 : 40 - Math.cos((k - 0.32) / 0.36 * Math.PI) * 11.4, y = k < 0.32 ? 64 - k / 0.32 * 22 : k > 0.68 ? 42 + (k - 0.68) / 0.32 * 22 : 42 - Math.sin((k - 0.32) / 0.36 * Math.PI) * 9; P.oval(g, x + (i % 3 - 1) * 0.8, y, 2.1, 1.7, i % 2 ? LEAF : 'moss', { lw: 0.25, rot: a }); if (i % 2 === 0) snow ? P.dot(g, x, y - 0.8, 1.1, SNOW) : P.flower(g, x + (i % 4 ? 0.9 : -0.9), y, 1.9, t.a, t.hi, 6); } }
    if (o.porch === 'steps'){ P.plate(g, 26.6, 63.4, 26.8, 3, 1, STONE, { lw: 0.5 }); for (const x of [26.4, 53.6]){ if (snow) P.oval(g, x, 53, 3.6, 4, 'white', { lw: 0.4 }); else { P.oval(g, x, 53.6, 4.2, 4.6, 'moss', { lw: 0.5 }); for (const [a, b] of [[-2, -1], [1.6, -2.4], [0, 1], [2.4, 1.2], [-0.8, -3.4]]) flower(g, x + a, 53.6 + b, 1.3, c); } P.plate(g, x - 3.1, 57, 6.2, 6.6, 1.4, 'coral', { lw: 0.5 }); P.plate(g, x - 3.6, 56.4, 7.2, 2, 0.8, 'coral', { lw: 0.5 }); } }
  }
  function chimney(g, o, r, snow){
    if (o.chimney === 'none') return; const t = tone(o.chimneyc), y = Math.max(-19, r - 11), h = r + (o.roof === 'terrace' ? 26 : 11) - y; P.rr(g, 61, y, 10, h, 1); g.fillStyle = t.a; g.fill(); inside(g, () => { if (o.chimney === 'stone') for (let j = 0; j < 6; j++) for (let i = -1; i < 3; i++) P.plate(g, 61 + i * 5 + (j % 2) * 2.5, y + j * 3.8, 4.8, 3.6, 1.6, [t.h, t.s, t.l + (i * 3 + j) % 3 * 3 - 3], { lw: 0.3 }); else { g.fillStyle = t.lo; for (let j = 0; j < 7; j++){ g.fillRect(60, y + j * 3.2, 12, 0.5); g.fillRect(64 + (j % 2) * 3.4, y + j * 3.2, 0.5, 3.2); } } g.fillStyle = 'rgba(70,40,70,0.14)'; g.fillRect(68, y, 4, h); }); P.rr(g, 61, y, 10, h, 1); shut(g, t, 0.7); P.plate(g, 59.6, y - 2.4, 12.8, 3.4, 1, o.chimneyc, { lw: 0.7 }); if (o.chimney === 'hearts') P.heart(g, 66, y + 6, 2, tone('pink').a, tone('pink').line); if (snow) P.oval(g, 66, y - 2.4, 6.4, 1.7, 'white', { noline: 1, flat: 1 });
  }
  // the name: on a board, a heart or a ribbon, over the door or, with a porch there, beside it
  function write(g, text, x, y, w, size, c){ if (!text) return P.heart(g, x, y, size * 0.5, c); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = size; do { g.font = '800 ' + s + 'px Geist, system-ui, sans-serif'; s -= 0.25; } while (s > 1.6 && g.measureText(text).width > w); g.fillText(text, x, y + 0.2); }
  function sign(g, o, e){
    if (o.sign === 'none') return; const t = tone(o.signc), ink = t.l > 60 ? '#5a3b46' : '#fffaf0', y = o.floors === 'two' ? 31 : e + 3.6;
    if (o.sign === 'board'){ P.line(g, '#8d7565', 0.4, [28, y - 3], [28, y - 1]); P.line(g, '#8d7565', 0.4, [52, y - 3], [52, y - 1]); P.plate(g, 22, y - 2.6, 36, 7, 1.4, o.signc, { lw: 0.6 }); write(g, o.text, 40, y + 1, 33, 5, ink); }
    if (o.sign === 'heart'){ P.heart(g, 40, y + 0.8, 9.2, t.a, t.line); write(g, o.text, 40, y - 0.6, 17, 5, ink); }
    if (o.sign === 'ribbon'){ for (const s of [-1, 1]) P.poly(g, [[40 + s * 17, y - 1], [40 + s * 25, y - 0.4], [40 + s * 22.4, y + 2.6], [40 + s * 25, y + 5.4], [40 + s * 17, y + 4.8]], t.lo, t.line); g.beginPath(); g.moveTo(20, y - 2.2); g.quadraticCurveTo(40, y - 5, 60, y - 2.2); g.lineTo(60, y + 4.4); g.quadraticCurveTo(40, y + 1.6, 20, y + 4.4); g.closePath(); g.fillStyle = P.down(g, y - 4, y + 4, t.hi, t.a); g.fill(); shut(g, t, 0.6); write(g, o.text, 40, y - 0.1, 36, 5, ink); }
  }
  function extra(g, o, e, r, snow){
    const c = ['pink', 'butter', 'mint', 'sky', 'violet'], dip = x => e + 2.6 + Math.sin(((x + 4) / 88 * 4 % 1) * Math.PI) * 4;
    if (o.extra === 'lights'){ g.strokeStyle = '#7a6460'; g.lineWidth = 0.45; g.beginPath(); for (let x = -4; x <= 84; x++) g[x > -4 ? 'lineTo' : 'moveTo'](x, dip(x)); g.stroke(); for (let i = 0; i < 17; i++){ const x = -2 + i * 5.25, y = dip(x) + 1.3, k = tone(c[i % 5]); g.fillStyle = X.hsl(k.h, k.s, k.l, 0.28); g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); P.oval(g, x, y, 1.2, 1.5, c[i % 5], { lw: 0.3 }); } }
    if (o.extra === 'bunting'){ g.strokeStyle = '#a98b74'; g.lineWidth = 0.5; g.beginPath(); for (let x = -4; x <= 84; x++) g[x > -4 ? 'lineTo' : 'moveTo'](x, dip(x)); g.stroke(); for (let i = 0; i < 15; i++){ const x = -3 + i * 5.9, k = tone(c[i % 5]); P.poly(g, [[x, dip(x)], [x + 4.6, dip(x + 4.6)], [x + 2.3, dip(x + 2.3) + 5]], k.a, k.line); } }
    if (o.extra === 'vane'){ const y = (o.roof === 'steep' ? Math.max(-19, r - 11) : r - 2.6); P.line(g, '#5b4a58', 0.9, [22, y + 9], [22, y - 6]); P.line(g, '#5b4a58', 0.7, [16, y - 4], [28, y - 4]); P.poly(g, [[28, y - 5.6], [31, y - 4], [28, y - 2.4]], '#5b4a58'); g.fillStyle = '#5b4a58'; g.beginPath(); g.ellipse(21, y - 8, 4.2, 2.6, 0, 0, TAU); g.fill(); P.dot(g, 25.6, y - 10.6, 2, '#5b4a58'); P.poly(g, [[24, y - 11.4], [24.4, y - 14], [25.8, y - 12]], '#5b4a58'); P.poly(g, [[25.6, y - 12], [27, y - 14], [27.4, y - 11.4]], '#5b4a58'); g.strokeStyle = '#5b4a58'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(17, y - 8); g.quadraticCurveTo(13, y - 9, 14, y - 13); g.stroke(); }
    if (o.extra === 'ivy'){ for (let i = 0; i < 56; i++){ const k = i / 56, y = 64 - k * (64 - e - 2), x = 5 + Math.sin(i * 2.4) * (4 - k * 1.4) + (k > 0.8 ? (k - 0.8) * 60 : 0); snow && i % 3 === 0 ? P.dot(g, x, y, 1.3, SNOW) : P.leaf(g, x, y + 1.6, 3.6, 1.6, Math.sin(i * 1.7) * 1.4, i % 3 ? LEAF : 'moss'); } }
    if (o.extra === 'laundry'){ const y = e + 8; P.line(g, '#a98b74', 0.5, [20, y - 3], [40, y - 1.4], [60, y - 3]); [['sky', 23], ['white', 28.4], ['coral', 47.4], ['butter', 53]].forEach(([k, x], i) => P.plate(g, x, y - 2.4, 4.4, 5 + i % 2 * 1.6, 0.6, k, { lw: 0.4 })); }
    if (o.extra === 'balloons'){ [[79, 34, 'pink'], [85, 28, 'butter'], [73.4, 27, 'sky'], [79.4, 21, 'violet']].forEach(([x, y, k]) => { P.line(g, '#b59aa4', 0.4, [x, y + 5], [78, 56]); P.oval(g, x, y, 4.4, 5.2, k, { lw: 0.5 }); P.shine(g, x - 1.5, y - 2, 0.9, 1.4); }); P.plate(g, 75.6, 55.6, 5, 8.6, 1, 'honey', { lw: 0.5 }); }
  }

  // ---------- the whole, kept ----------
  const kept = new Map();
  function keep(key, f){ let c = kept.get(key); if (!c){ if (kept.size > 90) kept.clear(); c = f(); kept.set(key, c); } return c; }
  O.house = function (out, season, lit){
    const o = Object.assign(R.usualOut(), out || {}), snow = season === 'winter'; return keep(JSON.stringify(o) + season + (lit ? 'lit' : ''), () => {
      return X.pixels(104, 92, g => { g.translate(12, 22); const two = o.floors === 'two', e = two ? 8 : 29, r = two ? -10 : 1;
      if (lit){ for (const w of panes(o)) window_(g, o, w, 1); door(g, o, 1); return; }
      g.fillStyle = 'rgba(38,44,74,0.18)'; g.beginPath(); g.ellipse(40, 64.6, 44, 4, 0, 0, TAU); g.fill();
      chimney(g, o, r, snow); walls(g, o, e - 4); for (const w of panes(o)){ window_(g, o, w); box(g, o, w, snow); } door(g, o); if (o.extra === 'ivy') extra(g, o, e, r, snow); roof(g, o, e, r, snow); if (o.extra !== 'ivy') extra(g, o, e, r, snow); porch(g, o, snow); sign(g, o, e); }, lit ? { bare: 1 } : { most: 26 });
    });
  };
  // the way to the door, over the sand: from under the door to the lane, 32 x 100 units from (6 * 16, 6 * 16 - 2)
  O.path = function (out, season){
    const o = Object.assign(R.usualOut(), out || {}), t = tone(o.pathc), snow = season === 'winter'; return keep('path' + o.path + o.pathc + season, () => {
      return X.pixels(40, 104, g => { g.translate(4, 2); if (o.path === 'sand' && o.pathc === 'honey') return;
      const way = grow => { g.beginPath(); g.moveTo(1 - grow, 0); g.lineTo(15 + grow, 0); g.lineTo(15 + grow, 6); g.quadraticCurveTo(16 + grow, 15 - grow, 24, 15 - grow); g.quadraticCurveTo(32 + grow, 15 - grow, 32 + grow, 23); g.lineTo(32 + grow, 97); g.lineTo(16 - grow, 97); g.lineTo(16 - grow, 32); g.quadraticCurveTo(1 - grow, 31, 1 - grow, 14); g.closePath(); };
      way(0.6); g.fillStyle = o.path === 'stones' ? tone(snow ? 'white' : 'moss').hi : o.path === 'petals' || o.path === 'sand' ? tone([t.h, t.s * 0.6, 86]).a : t.lo; g.fill(); inside(g, () => {
        if (o.path === 'stones') for (let j = 0; j < 14; j++) for (let i = 0; i < 5; i++) P.plate(g, i * 8 - (j % 2) * 4 + 0.6, j * 7.2 + 0.5, 6.8 + (i + j) % 2, 6, 2.6, [t.h, t.s, t.l + (i * 5 + j * 3) % 4 * 2 - 3], { lw: 0.4 });
        if (o.path === 'bricks') for (let j = 0; j < 25; j++) for (let i = -1; i < 6; i++){ g.fillStyle = [t.a, t.hi, t.lo, t.a][(i * 3 + j * 5 + 9) % 4]; P.rr(g, i * 7.6 + (j % 2) * 3.8 + 0.3, j * 4 + 0.3, 7, 3.4, 0.7); g.fill(); }
        if (o.path === 'boards') for (let j = 0; j < 20; j++) P.plate(g, -1, j * 5 + 0.3, 36, 4.4, 1, [t.h, t.s, t.l + (j * 5 % 3) * 2 - 2], { lw: 0.45 });
        if (o.path === 'petals' || o.path === 'sand'){ for (let i = 0; i < 60; i++) P.dot(g, i * 13 % 33, i * 29 % 97, 0.5, tone([t.h, t.s * 0.6, 78]).a); if (o.path === 'petals') for (let i = 0; i < 46; i++){ g.fillStyle = [t.a, t.hi, t.lo][i % 3]; g.beginPath(); g.ellipse(i * 17 % 33, i * 31 % 97, 1.7, 0.95, i, 0, TAU); g.fill(); } }
      }); if (o.path !== 'stones'){ way(0.6); g.strokeStyle = o.path === 'petals' || o.path === 'sand' ? tone([t.h, t.s * 0.5, 74]).a : t.line; g.lineWidth = 0.6; g.stroke(); } }, { bare: 1 });
    });
  };

  // ---------- in the yard ----------
  const own = () => { const s = B.get() && B.get().state(); return s && s.home && s.home.out || null; };
  B.outside = season => { const o = own(); return o ? O.house(o, season) : null; };
  const at = [4 * T - 12, 2 * T - 22], blit = (g, c, x, y) => { g.imageSmoothingEnabled = false; g.drawImage(c, x, y, c.lw, c.lh); }, wrap = (obj, name, f) => { const was = obj && obj[name]; if (was) obj[name] = f(was.bind(obj)); };
  wrap(PA, 'windows', was => (g, dark) => { const o = own(); if (!o) return was(g, dark); g.save(); g.globalAlpha = Math.min(1, dark); blit(g, O.house(o, PP.sky().season, 1), ...at); g.restore(); });
  if (PP){
    wrap(PP, 'groundKey', was => view => was(view) + (view === 'yard' && own() ? JSON.stringify(own()) : ''));
    wrap(PP, 'ground0', was => (g, view) => { was(g, view); const o = own(); if (view !== 'yard' || !o) return; const season = PP.sky().season;
      if (!root.ZooWorldArt){ const y = PA.ground('yard', season); for (let i = 0; i < 6; i++) g.drawImage(y, 5 * T, 13 * T, T, 2 * T, (3.5 + i) * T, 1.5 * T, T, 2 * T); for (let i = 0; i < 6; i++) g.drawImage(y, 6 * T, 13 * T, T, 2 * T, (3.5 + i) * T, 3.5 * T, T, 2 * T); for (let i = 0; i < 6; i++) g.drawImage(y, 5 * T, 13 * T, T, T, (3.5 + i) * T, 5.5 * T, T, T); } // the painted-in house goes under grass
      blit(g, O.path(o, season), 6 * T - 4, 6 * T - 4); });
    if (!root.ZooWorldArt) wrap(PP, 'draw', was => (g, view, t, things) => { was(g, view, t, things); if (view === 'yard' && own()) things.push({ y: 6 * T - 2, f: () => blit(g, B.outside(PP.sky().season), ...at) }); });
  }
  if (root.ZooWorldLife) wrap(root.ZooWorldLife, 'smoke', was => (g, t) => { const o = own(); if (!o || o.chimney !== 'none') was(g, t); });

  // ---------- the screen to choose on ----------
  let el = null, part = 'roof', cv = null;
  const C = () => B.get(), el_ = (tag, cls, html) => { const x = document.createElement(tag); if (tag === 'button') x.type = 'button'; if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; };
  const btn = (cls, html, f, label) => { const b = el_('button', cls, html); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', () => { M.unlock(); f(b); }); return b; };
  O.open = function (){
    if (el) return; el = el_('div', 'bp bo'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'The outside of the house'); const top = el_('div', 'bp-top'), un = btn('bd-ico', '&#8630;', undo, 'Take back the last change'); un.id = 'boUndo';
    top.append(el_('h2', '', 'The outside'), el_('span', 'bd-gap'), un, btn('btn primary', 'Done', O.close)); cv = el_('canvas'); cv.setAttribute('aria-label', 'Your house from outside'); const low = el_('div', 'bp-low'); low.id = 'boLow'; el.append(top, cv, low); document.body.appendChild(el); root.addEventListener('resize', size); root.addEventListener('keydown', key, true); tools(); size(); el.querySelector('.btn.primary').focus({ preventScroll: true });
  };
  const key = e => { if (e.key === 'Escape' && !C().open()){ e.stopPropagation(); O.close(); } };
  O.close = function (){ if (!el) return; el.remove(); el = null; root.removeEventListener('resize', size); root.removeEventListener('keydown', key, true); M.sfx('close'); if (B.editor()) B.tray(); };
  O.isOpen = () => !!el;
  function size(){ if (!el) return; const k = Math.min(3, root.devicePixelRatio || 1), b = cv.getBoundingClientRect(); cv.width = Math.max(1, Math.round((b.width || root.innerWidth) * k)); cv.height = Math.max(1, Math.round((b.height || root.innerHeight * 0.5) * k)); draw(); }
  const season = () => PP ? PP.sky().season : 'summer';
  function draw(){
    const g = cv.getContext('2d'), w = cv.width, h = cv.height, se = season(), o = own(), k = Math.max(2, Math.floor(Math.min(w / 106, h / 108) / 2) * 2), lawn = tone({ spring: [102, 42, 66], summer: [106, 38, 60], autumn: [62, 36, 60], winter: [206, 36, 94] }[se]), y = Math.round((h - 108 * k) / 1.0), x = Math.round((w - 104 * k) / 2); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = P.down(g, 0, y + 80 * k, '#bfe5f8', '#eef9f3'); g.fillRect(0, 0, w, h); const cl = X.own('cloud', 40, 18, q => { for (const [cx, cy, r] of [[11, 11, 6], [20, 8, 7.4], [29, 11, 6]]) P.dot(q, cx, cy, r, '#ffffff'); q.fillStyle = '#ffffff'; q.fillRect(9, 10, 22, 7); }, { bare: 1 }); for (const [a, b] of [[0.04, 0.08], [0.66, 0.04]]) g.drawImage(cl, Math.round(w * a), Math.round(h * b), 40 * k, 18 * k); 
    g.fillStyle = lawn.lo; g.beginPath(); g.moveTo(0, h); g.lineTo(0, y + 66 * k); g.quadraticCurveTo(w * 0.25, y + 52 * k, w * 0.5, y + 62 * k); g.quadraticCurveTo(w * 0.8, y + 70 * k, w, y + 56 * k); g.lineTo(w, h); g.fill(); for (let j = y + 74 * k; j < h; j += 32 * k) for (let i = 0; i < w; i += 32 * k) g.drawImage(B.lawn(se), i, j, 32 * k, 32 * k);
    const c = O.path(Object.assign({}, o || {}, !o || o.path === 'sand' && (o.pathc || 'honey') === 'honey' ? { path: 'sand', pathc: 'oak' } : {}), se); g.save(); g.beginPath(); g.rect(0, y + 85 * k, w, h); g.clip(); g.drawImage(c, x + (52 - 12) * k, y + 84 * k, c.lw * k, c.lh * k); g.restore();
    const img = O.house(o, se); g.drawImage(img, x, y, img.lw * k, img.lh * k);
    const fl = X.own('flowers', 16, 8, q => ['white', 'pink', 'butter'].forEach((z, i) => flower(q, 3 + i * 4.6, 4 + (i % 2) * 1.6, 2, z)), { bare: 1 }); if (se !== 'winter') for (const [q, v] of [[-4, 94], [92, 92], [14, 104], [84, 105]]) g.drawImage(fl, Math.round(x + q * k), Math.round(y + v * k), 16 * k, 8 * k);
  }
  async function set(o){ const r = await B.busy({ type: 'home-out', set: o }); if (r) M.sfx('place'); if (el){ tools(); draw(); } return r; }
  const undo = async () => { const r = await B.busy({ type: 'home-undo' }); if (r) M.sfx('close'); if (el){ tools(); draw(); } };
  let left = {};
  function tools(){
    const low = el.querySelector('#boLow'), o = Object.assign(R.usualOut(), own() || {}), d = R.OUT[part]; for (const q of low.querySelectorAll('[data-scroll]')) left[q.dataset.scroll] = q.scrollLeft; low.innerHTML = ''; el.querySelector('#boUndo').disabled = !R.homeOf(C().state()).past.length;
    const row = (name, ...kids) => { const r = el_('div', 'bd-row'); r.dataset.scroll = name; r.append(...kids); low.append(r); return r; };
    row('parts', ...Object.entries(R.OUT).map(([id, x]) => btn('chip' + (id === part ? ' fav' : ''), x.name, () => { part = id; M.sfx('tap'); left['of'] = 0; tools(); })));
    row('of', ...d.of.map(([id, name]) => { const b = btn('item' + (o[part] === id ? ' on' : ''), '', () => set({ [part]: id })), c = el_('canvas'), dpr = Math.min(3, root.devicePixelRatio || 1), W = 74, H = 60, g = (c.width = W * dpr, c.height = H * dpr, c.style.width = W + 'px', c.style.height = H + 'px', c.getContext('2d')), k = W * dpr / 104, q = Object.assign({}, o, { [part]: id }); g.imageSmoothingQuality = 'high'; if (part === 'path'){ const p = O.path(id === 'sand' && q.pathc === 'honey' ? { path: 'sand', pathc: 'oak' } : q, season()), s = H * dpr / 40; g.fillStyle = tone(LEAF).hi; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.drawImage(p, 0, 80, 80, 80, (W * dpr - 40 * s) / 2, 0, 40 * s, 40 * s); } else { const p = O.house(q, season()); g.drawImage(p, 0, H * dpr - 90 * k, 104 * k, 92 * k); } b.append(c, el_('span', '', name)); b.dataset.id = id; return b; }));
    if (d.color && o[part] !== 'none') low.append(B.colours(o[d.color], c => set({ [d.color]: c })));
    if (part === 'sign' && o.sign !== 'none'){ const f = el_('form', 'field'); f.innerHTML = `<input maxlength="16" aria-label="What the sign says" placeholder="What should it say?" value="${C().esc(o.text)}" autocomplete="off"><button class="btn primary">Paint it</button>`; f.onsubmit = e => { e.preventDefault(); set({ text: f.querySelector('input').value }); }; low.append(f); }
    const bar = el_('div', 'bd-bar'); bar.append(el_('span', 'bd-hint', own() ? 'Everything here is free. It shows in the yard at once.' : 'Pick anything. Everything here is free.')); if (own()) bar.append(el_('span', 'bd-gap'), btn('btn sm', 'The usual house', async () => { const r = await B.busy({ type: 'home-out', set: null }); if (r) M.sfx('close'); if (el){ tools(); draw(); } })); low.append(bar);
    for (const q of low.querySelectorAll('[data-scroll]')) if (left[q.dataset.scroll]) q.scrollLeft = left[q.dataset.scroll];
  }
  O.set = set; O.part = p => { part = p; if (el) tools(); };
  root.ZooBuildOut = O;
})(typeof self !== 'undefined' ? self : this);
