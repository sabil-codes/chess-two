// The inventor, drawn: a tall thin man in a blue work jacket with too many pockets, black curls with a pencil lost in them, round glasses that
// slide, one odd sock. One drawing in the zoo's small units serves the yard, his face over the box and the films: only the size differs.
// window.ZooInventorArt:
//   LOOK             every colour of him, in one place, so that he is easy to change
//   MOODS, POSES     what his face and his arms can do
//   picture(k, o)    a kept picture of k dots to a unit: {mood, pose, dir: down | side, step: 0 to 7 or null, blink}. feet at (AX, AY) * k
//   draw(q, x, y, k, o)   on the small stage of the films (q), feet at x, y; o.flip, o.t: he breathes and blinks
//   yard(g, x, y, t, o)   outdoors, in the yard's units       face(mood, px)  a canvas of his head, for the box
//   leg, plan, shop, gate ... what stands in his films, and THINGS: the still pictures of what he gives away (world-things.js, build-art.js)
(function (root){
  'use strict';
  const I = {}, C = root.ZooCrisp, WA = root.ZooWorldArt; if (!C || !WA || !root.document){ root.ZooInventorArt = I; return; }
  const { ell, lin, stroke, solid, rr, box, poly, dark, light, shadow, flower } = WA.kit, TAU = Math.PI * 2, calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  const LOOK = I.LOOK = { skin: '#dba37a', skin2: '#c4875f', line: '#8a5638', hair: '#35262b', lit: '#6d4f4c', beard: '#46312f', jacket: '#4f76b5', jacket2: '#385a94', shirt: '#fff6e4', vest: '#e2a93f', vest2: '#bd8428', trousers: '#7a6a5c', shoe: '#8a4f34', sock: ['#e2574c', '#63b58a'], brass: '#e9b949', pencil: '#f2c14a' };
  const W = I.W = 52, Hh = I.H = 46, AX = I.AX = 26, AY = I.AY = 43;
  // brows: [height, tilt]; eye: open, wide, down, side, shut, glad (closed upward), half; mouth: see below; blush; head: how it leans
  const MOODS = I.MOODS = {
    calm: { b: [0, 0], e: 'open', m: 'line' }, smile: { b: [0.4, -0.1], e: 'open', m: 'smile' }, beam: { b: [0.9, -0.2], e: 'glad', m: 'grin' }, laugh: { b: [1.2, -0.2], e: 'glad', m: 'laugh', lean: -0.08 },
    idea: { b: [2.1, -0.1], e: 'wide', m: 'o', spark: 1 }, wow: { b: [1.9, 0.1], e: 'wide', m: 'bigo' }, lost: { b: [1.1, 0.35], e: 'side', m: 'wob', lean: 0.09 }, think: { b: [0.5, 0.3], e: 'up', m: 'side', lean: 0.07 },
    focus: { b: [-0.8, -0.35], e: 'down', m: 'tongue' }, worry: { b: [1, 0.55], e: 'open', m: 'wob' }, sad: { b: [0.6, 0.6], e: 'down', m: 'frown', lean: 0.05 }, shy: { b: [0.9, 0.25], e: 'down', m: 'smile', blush: 1, lean: 0.08 },
    sheepish: { b: [1.2, 0.4], e: 'side', m: 'grin', blush: 0.7, lean: -0.06 }, proud: { b: [0.8, -0.25], e: 'half', m: 'smile' }, tender: { b: [0.7, 0.2], e: 'half', m: 'smile', blush: 0.5 }, tired: { b: [0.2, 0.3], e: 'half', m: 'line', lean: 0.06 }, asleep: { b: [0.3, 0.15], e: 'shut', m: 'o', lean: 0.14 },
  };
  // where his hands are, in units from the feet: [left hand, right hand], as we see him from the front
  const POSES = I.POSES = { rest: [[-7, -7.6], [7, -7.6]], wave: [[-7, -7.6], [10.4, -21]], up: [[-9.6, -23.4], [9.6, -23.4]], hold: [[-3.6, -9.4], [3.6, -9.4]], hips: [[-6.2, -9], [6.2, -9]], scratch: [[-7, -7.6], [6.6, -27]], think: [[-2.4, -10], [3.4, -15.4]], open: [[-11.4, -10.6], [11.4, -10.6]], reach: [[-8.6, -6.6], [11.2, -5.4]], behind: [[-5, -8], [5, -8]], pockets: [[-5.4, -7.2], [5.4, -7.2]], write: [[-3.8, -10.4], [4.4, -9.6]], point: [[-7, -7.6], [12.4, -16.4]] };

  const limb = (g, c, w, pts, l) => { const go = () => { g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1], ...pts[2]); }; stroke(g, l, w + 1.1, go); stroke(g, c, w, go); };
  function arm(g, sx, sy, hx, hy, far){
    const L = LOOK, c = far ? L.jacket2 : L.jacket, d = Math.hypot(hx - sx, hy - sy) || 1, out = hx < 0 || sx < 0 && hx <= 0 ? -1 : 1, ex = (sx + hx) / 2 + out * Math.max(0, 8.4 - d) * 0.34, ey = (sy + hy) / 2 + Math.max(0, 8 - d) * 0.24, q = 0.78, bx = (1 - q) ** 2 * sx + 2 * (1 - q) * q * ex + q * q * hx, by = (1 - q) ** 2 * sy + 2 * (1 - q) * q * ey + q * q * hy;
    limb(g, far ? L.skin2 : L.skin, 1.9, [[sx, sy], [ex, ey], [hx, hy]], L.line); limb(g, c, 2.9, [[sx, sy], [(sx + ex) / 2, (sy + ey) / 2], [bx, by]], dark(L.jacket2, 0.35)); // sleeves rolled up
    ell(g, hx, hy, 1.7, 1.6, L.line); ell(g, hx, hy, 1.3, 1.2, far ? L.skin2 : L.skin);
  }
  function legs(g, side, step){
    const L = LOOK, l = dark(L.trousers, 0.45), a = step == null ? 0 : step / 8 * TAU, s = step == null ? 0 : Math.cos(a), one = (x, foot, up, i, far) => {
      const c = far ? dark(L.trousers, 0.14) : L.trousers; limb(g, c, 3, [[x, -8.4], [(x + foot) / 2 + (side ? 0.7 : 0), -5 - up * 0.4], [foot, -2.9 - up]], l); box(g, foot - 1.3, -2.9 - up, 2.6, 1.7, 0.5, L.sock[i], 0.4); const d = side ? 1 : i ? 0.3 : -0.3; solid(g, () => g.ellipse(foot + d * 0.9, -0.9 - up, 2.5, 1.25, 0, 0, TAU), L.shoe, dark(L.shoe, 0.45), 0.5); };
    if (side){ one(0.8, 0.8 - s * 3.6, Math.max(0, -Math.sin(a)) * 1.7, 1, 1); one(-0.6, 0.2 + s * 3.6, Math.max(0, Math.sin(a)) * 1.7, 0); } else { one(-2, -2.4, Math.max(0, Math.sin(a)) * 1.6, 0); one(2, 2.4, Math.max(0, -Math.sin(a)) * 1.6, 1); }
  }
  function body(g, side){
    const L = LOOK, jl = dark(L.jacket2, 0.35), w = side ? 4 : 4.8; // jacket, open, over a yellow vest that somebody knitted
    solid(g, () => { g.moveTo(-w + 1, -17.4); g.lineTo(w - 1, -17.4); g.quadraticCurveTo(w + 0.6, -16.4, w + 0.9, -7); g.lineTo(-w - 0.9, -7); g.quadraticCurveTo(-w - 0.6, -16.4, -w + 1, -17.4); }, lin(g, -w, 0, w, 0, light(L.jacket, 0.14), L.jacket, L.jacket2), jl, 0.55);
    const x = side ? 2 : 0, v = side ? 1.7 : 2.3; solid(g, () => { g.moveTo(x - v, -17); g.lineTo(x + v, -17); g.lineTo(x + v * 0.9, -7.4); g.lineTo(x - v * 0.9, -7.4); }, L.vest, L.vest2, 0.35, () => { for (let y = -15; y < -7; y += 1.9) stroke(g, L.vest2, 0.35, () => { g.moveTo(x - v, y); g.lineTo(x, y + 0.8); g.lineTo(x + v, y); }); });
    solid(g, () => { g.moveTo(x - v * 0.9, -17.8); g.lineTo(x + v * 0.9, -17.8); g.lineTo(x, -14.2); }, L.shirt, '#c9b890', 0.35);
    for (const s of side ? [-1] : [-1, 1]){ const px = s * (w - 1.5); box(g, px - 1.3, -11.6, 2.7, 2.8, 0.5, L.jacket, 0.4); if (s < 0){ stroke(g, L.brass, 0.7, () => { g.moveTo(px - 0.6, -11.6); g.lineTo(px - 0.6, -13.4); g.moveTo(px + 0.5, -11.6); g.lineTo(px + 0.7, -12.8); }); } else { stroke(g, '#5fa866', 0.55, () => { g.moveTo(px, -11.4); g.lineTo(px + 0.4, -13); }); for (const [u, v] of [[0.4, -13.6], [-0.6, -13], [1.3, -12.9]]) ell(g, px + u, v, 0.62, 0.62, '#ffffff'); } } // a small spanner, and a sprig of jasmine
    if (!side){ stroke(g, '#7a4a30', 0.9, () => { g.moveTo(-3.6, -17); g.quadraticCurveTo(1, -13, 5, -8.6); }); } // the strap of his bag
  }
  function bag(g, side){ const x = side ? -3.6 : 6.4; solid(g, rr(x - 2.6, -9.4, 5.2, 4.4, 1), '#b0713f', '#6d4022', 0.5, () => { g.fillStyle = '#c98a54'; g.fillRect(x - 2.6, -9.4, 5.2, 1.7); }); stroke(g, '#c9ced8', 0.55, () => { for (let i = 0; i < 4; i++) g.ellipse(x + 1.2, -10 - i * 0.75, 0.9, 0.4, 0, 0, TAU); }); }
  function curls(g, list, z){ const L = LOOK; for (const [x, y, r] of list) ell(g, x, y, r + 0.55, r + 0.55, dark(L.hair, 0.35)); for (const [x, y, r] of list) ell(g, x, y, r, r, L.hair); for (const [x, y, r] of list) stroke(g, L.lit, 0.55, () => { g.arc(x, y, r * 0.55, 3.5 + (z || 0), 5.4 + (z || 0)); }); }
  function head(g, side, M, blink){
    const L = LOOK, X = side ? 1.5 : 0; g.save(); g.translate(0, -17.4); if (M.lean) g.rotate(M.lean); // round the neck
    box(g, -1.6 + X * 0.3, -2.2, 3.2, 3, 0.8, L.skin2, 0.4);
    curls(g, side ? [[-6.4, -9.6, 2.4], [-6.8, -13, 2.6], [-5, -16.4, 2.6]] : [[-6.8, -9, 2], [6.8, -9, 2], [-7.2, -12.6, 2.4], [7.2, -12.6, 2.4]]);
    if (side) { ell(g, -1.4, -7.8, 1.5, 1.8, L.line); ell(g, -1.4, -7.8, 1.1, 1.4, L.skin2); } else for (const s of [-1, 1]){ ell(g, s * 6.9, -7.6, 1.5, 1.8, L.line); ell(g, s * 6.9, -7.6, 1.05, 1.35, L.skin); }
    solid(g, () => { g.moveTo(X - 6.8, -10); g.bezierCurveTo(X - 7, -4, X - 4.4, -0.7, X, -0.6); g.bezierCurveTo(X + 4.4, -0.7, X + 7, -4, X + 6.8, -10); g.bezierCurveTo(X + 6.6, -17, X - 6.6, -17, X - 6.8, -10); }, L.skin, L.line, 0.45, () => {
      const b = 0.25 + (M.blush || 0) * 0.55; g.globalAlpha = b; for (const s of [-1, 1]) ell(g, X + s * 4.7, -6.5, 1.7, 1, '#f0705c'); g.globalAlpha = 1; });
    goatee(g, X); mouth(g, X, M.m); // glasses, eyes, brows
    const E = side ? [[X - 2.1, 1], [X + 3.3, 0.84]] : [[-3.2, 1], [3.2, 1]];
    for (const [x, k] of E){ eye(g, x, -8.5, k, blink ? 'shut' : M.e, side); }
    ell(g, X + (side ? 1.4 : 0), -6.1, 1.25, 0.9, L.skin2); ell(g, X + (side ? 1.2 : -0.2), -6.5, 0.8, 0.5, light(L.skin, 0.25));
    for (const [x, k] of E){ stroke(g, 'rgba(255,255,255,0.8)', 0.4, () => { g.moveTo(x - 1.6 * k, -9.7); g.lineTo(x - 0.8 * k, -10.4); }); stroke(g, '#7a4a2c', 0.62, () => { g.ellipse(x, -8.2, 2.75 * k, 2.65, 0, 0, TAU); }); } stroke(g, '#7a4a2c', 0.6, () => { g.moveTo(E[0][0] + 2.7, -8.6); g.quadraticCurveTo((E[0][0] + E[1][0]) / 2, -9.4, E[1][0] - 2.7 * E[1][1], -8.6); });
    const [up, tilt] = M.b; stroke(g, L.hair, 1.15, () => { E.forEach(([x, k], i) => { const s = i ? 1 : -1, y = -11.7 - up * 0.62; g.moveTo(x - s * 1.7 * k, y - tilt * 1.8 + (tilt < 0 ? 0 : 0)); g.quadraticCurveTo(x, y - 0.7, x + s * 2 * k, y + tilt * 1.6); }); });
    curls(g, side ? [[-2.8, -17.6, 2.8], [1.2, -18, 2.9], [5, -16.6, 2.5], [7, -14.2, 1.7], [-0.4, -14.8, 1.9], [3.2, -14.6, 1.7]] : [[-5.8, -15.6, 2.7], [-2.4, -17.8, 2.9], [1.6, -18.2, 3], [5.2, -16.2, 2.7], [-4.2, -14, 1.7], [-1, -14.6, 1.8], [2.6, -14.2, 1.7], [7.4, -14.6, 1.6]], 0.2);
    g.save(); g.translate(side ? -3 : 5.4, -17.4); g.rotate(side ? -0.5 : 0.62); box(g, -0.62, -5.4, 1.25, 7.4, 0.3, L.pencil, 0.4); g.fillStyle = '#f7a9b0'; g.fillRect(-0.6, -5.6, 1.2, 1.2); g.restore(); // the pencil that he is looking for
    if (M.spark) for (const [x, y] of [[-10.4, -17], [10.8, -19], [0, -24.4]]) WA.twinkle ? WA.twinkle(g, x, y, 2, '#fff3b0') : 0;
    g.restore();
  }
  function eye(g, x, y, k, e, side){
    const lash = '#3a2630', d = side ? 0.35 : 0; if (e === 'shut') return stroke(g, lash, 0.75, () => { g.moveTo(x - 1.5 * k, y); g.quadraticCurveTo(x, y + 1.3, x + 1.5 * k, y); }); if (e === 'glad') return stroke(g, lash, 0.8, () => { g.moveTo(x - 1.6 * k, y + 0.7); g.quadraticCurveTo(x, y - 1.7, x + 1.6 * k, y + 0.7); });
    const big = e === 'wide' ? 1.12 : 1, h = e === 'half' ? 1.3 : e === 'down' ? 1.5 : 1.95 * big, X = x + (e === 'side' ? 0.9 : d), Y = y + (e === 'down' ? 0.6 : e === 'up' ? -0.6 : e === 'half' ? 0.35 : 0);
    ell(g, x, y + (e === 'half' || e === 'down' ? 0.4 : 0), 1.85 * k * big, h, '#ffffff'); g.save(); g.beginPath(); g.ellipse(x, y + (e === 'half' || e === 'down' ? 0.4 : 0), 1.85 * k * big, h, 0, 0, TAU); g.clip(); ell(g, X, Y, (e === 'wide' ? 1.15 : 1.4) * k, e === 'wide' ? 1.3 : 1.65, '#6a4022'); ell(g, X, Y + 0.7, 0.95 * k, 0.7, '#b0763c'); ell(g, X, Y, 0.72 * k, 0.85, '#2a1a1c'); ell(g, X - 0.5 * k, Y - 0.7, 0.55 * k, 0.55, '#ffffff'); g.restore();
    stroke(g, lash, 0.7, () => { const t = y - h + (e === 'half' || e === 'down' ? 0.5 : 0); g.moveTo(x - 1.8 * k, t + 0.9); g.quadraticCurveTo(x, t - 0.5, x + 1.8 * k, t + 0.9); });
  }
  // a goatee and nothing more: a thin moustache that comes down beside the mouth to a small round tuft on the chin. The cheeks and the jaw are bare.
  function goatee(g, x){
    const c = LOOK.beard; stroke(g, c, 0.95, () => { g.moveTo(x - 2.2, -1.9); g.quadraticCurveTo(x - 3.7, -3.6, x - 2.3, -4.7); g.quadraticCurveTo(x - 0.9, -5.4, x, -4.8); g.quadraticCurveTo(x + 0.9, -5.4, x + 2.3, -4.7); g.quadraticCurveTo(x + 3.7, -3.6, x + 2.2, -1.9); });
    solid(g, () => { g.moveTo(x - 2.5, -2.3); g.quadraticCurveTo(x, -1.3, x + 2.5, -2.3); g.quadraticCurveTo(x + 2.2, 0, x, 0.35); g.quadraticCurveTo(x - 2.2, 0, x - 2.5, -2.3); }, c, dark(c, 0.3), 0.35);
  }
  function mouth(g, x, m){
    const c = '#a5483f', y = -3.5, path = f => stroke(g, '#2f1f22', 0.75, f); ell(g, x, y + 0.1, 2.5, 1.1, LOOK.skin);
    if (m === 'line') path(() => { g.moveTo(x - 1.4, y); g.lineTo(x + 1.4, y); }); else if (m === 'smile') path(() => { g.moveTo(x - 1.9, y - 0.4); g.quadraticCurveTo(x, y + 1.3, x + 1.9, y - 0.4); }); else if (m === 'frown') path(() => { g.moveTo(x - 1.5, y + 0.6); g.quadraticCurveTo(x, y - 0.7, x + 1.5, y + 0.6); });
    else if (m === 'wob') path(() => { g.moveTo(x - 1.8, y + 0.1); g.quadraticCurveTo(x - 0.9, y - 0.8, x, y + 0.1); g.quadraticCurveTo(x + 0.9, y + 0.9, x + 1.8, y); }); else if (m === 'side') path(() => { g.moveTo(x - 0.4, y + 0.3); g.quadraticCurveTo(x + 1, y + 0.4, x + 1.9, y - 0.5); });
    else if (m === 'o' || m === 'bigo'){ const r = m === 'o' ? 0.85 : 1.3; ell(g, x, y + 0.1, r + 0.4, r + 0.4, '#2f1f22'); ell(g, x, y + 0.3, r * 0.8, r * 0.7, c); }
    else if (m === 'tongue'){ path(() => { g.moveTo(x - 1.5, y - 0.1); g.lineTo(x + 1.6, y - 0.3); }); ell(g, x + 1, y + 0.4, 0.7, 0.7, '#e2707a'); }
    else { const h = m === 'laugh' ? 2.1 : 1.3; solid(g, () => { g.moveTo(x - 2.2, y - 0.8); g.quadraticCurveTo(x, y - 0.3, x + 2.2, y - 0.8); g.quadraticCurveTo(x + 1.5, y - 0.8 + h, x, y - 0.6 + h); g.quadraticCurveTo(x - 1.5, y - 0.8 + h, x - 2.2, y - 0.8); }, c, '#2f1f22', 0.5, () => { g.fillStyle = '#ffffff'; g.fillRect(x - 2.4, y - 1, 4.8, 0.85); }); }
  }
  // the whole of him, feet at 0, 0
  const paint = I.paint = function (g, o){
    const M = MOODS[o.mood] || MOODS.calm, side = o.dir === 'side', P = POSES[o.pose] || POSES.rest, step = o.step == null ? null : o.step & 7, walk = step != null, sw = walk ? Math.cos(step / 8 * TAU) : 0, bob = walk ? Math.abs(Math.sin(step / 8 * TAU)) * 0.9 : 0, sit = o.pose2 === 'kneel';
    g.save(); if (sit){ const L = LOOK, l = dark(L.trousers, 0.45); limb(g, L.trousers, 3.1, [[-1.6, -5], [-4.6, -4], [-3.6, -1.6]], l); limb(g, L.trousers, 3.1, [[1.8, -5], [6, -6.4], [5.6, -1.4]], l); for (const [x, i] of [[-6.6, 0], [6.4, 1]]){ solid(g, () => g.ellipse(x, -0.9, 2.5, 1.2, 0, 0, TAU), L.shoe, dark(L.shoe, 0.45), 0.5); } g.translate(0, 4.2); }
    else legs(g, side, walk ? step : null);
    g.translate(0, -bob); const back = o.pose === 'behind', plain = !o.pose || o.pose === 'rest', hands = side && plain ? [[1.4 + sw * 4, -8.4], [-0.4 - sw * 4, -8.4]] : walk && plain ? [[-7, -7.6 - sw], [7, -7.6 + sw]] : P;
    if (side){ if (plain) arm(g, 1.2, -15.6, ...hands[0], 1); bag(g, side); body(g, side); head(g, side, M, o.blink); if (plain) arm(g, -0.6, -15.6, ...hands[1]); else { const h = P[1], q = P[0]; arm(g, 1.4, -15.6, Math.abs(q[0]) + 1.6, q[1], 1); arm(g, -0.4, -15.6, h[0] + 0.6, h[1]); } }
    else { if (back) for (const s of [-1, 1]) arm(g, s * 4.4, -15.6, s * 5, -8.4); if (!sit) bag(g, side); body(g, side); if (o.pose === 'pockets') for (const s of [-1, 1]) arm(g, s * 4.4, -15.6, s * 5.2, -9); const high = hands.some(h => h[1] < -17); if (!high && !back && o.pose !== 'pockets') arm(g, -4.4, -15.6, ...hands[0]); if (!high && !back && o.pose !== 'pockets' && o.pose !== 'think') arm(g, 4.4, -15.6, ...hands[1]); head(g, side, M, o.blink); if (high){ arm(g, -4.4, -15.6, ...hands[0]); arm(g, 4.4, -15.6, ...hands[1]); } if (o.pose === 'think') arm(g, 4.4, -15.6, ...hands[1]); }
    g.restore();
  };
  const KEEP = [LOOK.beard, '#f7a9b0', '#ffffff', '#6a4022', '#7a4a2c', '#e2574c', '#63b58a'], kept = new Map();
  I.picture = function (k, o = {}){
    const key = [k, o.mood || 'calm', o.pose || '', o.pose2 || '', o.dir || '', o.step == null ? '' : o.step & 7, o.blink ? 1 : 0].join('|'); let c = kept.get(key);
    if (!c){ c = C.make(W, Hh, g => { g.translate(AX, AY); paint(g, o); }, k, { colours: 38, apart: 15, keep: KEEP }); kept.set(key, c); if (kept.size > 220) kept.delete(kept.keys().next().value); } return c;
  };
  const blinks = t => !calm() && (t + 1.3) % 4.3 < 0.14;
  I.draw = function (q, x, y, k, o = {}){
    const t = o.t || 0, still = calm(), c = I.picture(k, Object.assign({}, o, { blink: o.blink != null ? o.blink : blinks(t), step: o.go && !still ? Math.floor(t * (o.go === true ? 9 : o.go)) & 7 : null })), low = !still && !o.go && Math.sin(t * 2.1) > 0.35 ? 1 : 0, X0 = Math.round(x), Y0 = Math.round(y), w = c.width, h = c.height, cut = Math.round((AY - 9) * k);
    if (o.shadow !== false){ q.save(); q.globalAlpha = 0.28; q.fillStyle = '#120a1c'; const r = 7.5 * k; for (let j = -k; j <= k; j++){ const s = Math.round(r * Math.sqrt(1 - (j / (k + 0.4)) ** 2)); q.fillRect(X0 - s, Y0 + j, s * 2, 1); } q.restore(); }
    q.save(); if (o.flip){ q.translate(X0 * 2, 0); q.scale(-1, 1); } q.imageSmoothingEnabled = false; const L = X0 - AX * k, U = Y0 - AY * k; q.drawImage(c, 0, cut, w, h - cut, L, U + cut, w, h - cut); q.drawImage(c, 0, 0, w, cut, L, U + low * Math.max(1, Math.round(k / 3)), w, cut); q.restore();
  };
  // outdoors, two dots to a unit. o: {mood, pose, dir, flip, go}
  I.yard = function (g, x, y, t, o = {}){
    const c = I.picture(2, { mood: o.mood || 'smile', pose: o.pose, dir: o.dir, step: o.go && !calm() ? Math.floor(t * 9) & 7 : null, blink: blinks(t) }); g.fillStyle = 'rgba(38,44,74,0.22)'; g.beginPath(); g.ellipse(x, y, 7, 2.4, 0, 0, 7); g.fill();
    g.save(); g.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2); if (o.flip) g.scale(-1, 1); g.drawImage(c, -AX, -AY); g.restore();
  };
  I.face = function (mood = 'calm', px = 92){
    const d = Math.min(3, root.devicePixelRatio || 1), k = Math.max(2, Math.round(px * d / 30)), p = C.make(30, 30, g => { g.translate(14.5, 41.5); paint(g, { mood }); }, k > 6 ? Math.round(k / 2) : k, { colours: 38, apart: 14, keep: KEEP }), n = k > 6 ? 2 : 1, c = root.document.createElement('canvas'); c.width = p.width * n; c.height = p.height * n; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(p, 0, 0, c.width, c.height); c.style.width = c.width / d + 'px'; c.style.height = c.height / d + 'px'; c.style.imageRendering = 'pixelated'; return c;
  };
  root.ZooInventorArt = I;
})(typeof self !== 'undefined' ? self : this);
