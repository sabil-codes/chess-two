// The puzzle page's board: draws a position, lets you aim, plays launches out smoothly, and shows what pieces cover.
// It knows nothing about answers or scores; site/puzzles.html does the talking.
//
//   const B = PuzzleBoard(canvas, {E, P, kits, kitId, sfx, onShot, onPick})
//   B.show(game)                       show a game made by ChessTwoPuzzles.setupPuzzleGame
//   B.sides = 'w' | 'b' | 'both' | ''  whose pieces may be aimed
//   B.shot                             the launch that is set and waiting: {i, x, y, a} or null; B.set(shot), B.clear()
//   B.nudge(+1 | -1)                   move the shot a hair along its line
//   B.play(side, move, {speed})        play a launch out; resolves when everything has come to rest
//   B.reach (bool)                     shade the spots the picked piece could hit a king on
//   B.under = (ctx, U) => {}           draws below the pieces (the analysis board's control map)
//   B.flip (bool)                      seen from Black's side; every position stays in board terms
//   B.net, B.light, B.trail            overlays: the mating net, a lit-up piece, the last launch
'use strict';
(function(root){
const TAU = Math.PI * 2, ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3);
const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

root.PuzzleBoard = function(cv, o){
  const { E, P } = o, ctx = cv.getContext('2d'), sfx = o.sfx || (() => {}), DRAW = E.PUCK_DRAW || 1;
  let g = null, U = 60, dirty = true, raf = 0, last = 0;
  let sel = -1, shot = null, drag = null, touch = false, run = null, mask = null, maskKey = '', ghosts = [], sparks = [], appear = 0;
  const B = { sides: 'w', reach: true, flip: false, net: null, light: -1, trail: null, get shot(){ return shot; }, get picked(){ return sel; }, get game(){ return g; }, get busy(){ return !!run; } };

  // ---------- sizes and the frame loop ----------
  function resize(){
    const r = cv.getBoundingClientRect(), d = Math.min(3, root.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d));
    if (cv.width !== w || cv.height !== w){ cv.width = cv.height = w; }
    U = w / 8; wake();
  }
  const wake = () => { dirty = true; if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('c2-pieces', wake); // the rendered pieces arrived (site/kits.js)
  function frame(now){
    raf = 0;
    const dt = Math.min(.05, last ? (now - last) / 1000 : 1 / 60); last = now;
    if (run) step(dt);
    for (const s of sparks){ s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .92; s.vy *= .92; }
    for (const s of ghosts) s.t += dt;
    sparks = sparks.filter(s => s.t < s.life); ghosts = ghosts.filter(s => s.t < .45);
    if (appear < 1) appear = Math.min(1, appear + dt * (calm() ? 99 : 1.9));
    draw(now / 1000);
    if (run || sparks.length || ghosts.length || appear < 1 || ((B.light >= 0 || B.net) && !calm())) wake(); else last = 0;
  }

  // ---------- playing a launch out ----------
  // The engine steps at 60 ticks a second whatever the screen does; between two ticks pieces are drawn part way.
  function play(side, m, opt){
    if (!g || run) return Promise.resolve({ ok: false, error: 'busy' });
    const p = g.pieces[m.i], from = p ? [p.x, p.y] : null, r = P.play(E, g, side, m);
    if (!r.ok) return Promise.resolve(r);
    clear(); B.net = null;
    sfx(p.type === 'n' ? 'whoosh' : 'move');
    return new Promise(fin => {
      run = { p, from, acc: 0, n: 0, speed: calm() ? 30 : (opt && opt.speed) || 1, was: snap(), now: snap(), fin: () => { B.trail = { pts: [from, [p.x, p.y]], jump: p.type === 'n', side }; fin(r); } };
      wake();
    });
  }
  const snap = () => g.pieces.map(q => ({ x: q.x, y: q.y, h: q.h || 0, alive: q.alive, type: q.type }));
  const moving = () => !g.st.over && (g.st.phase === 'moving' || g.anyMoving());
  function step(dt){
    run.acc += dt * run.speed;
    while (run.acc >= E.TICK && moving() && run.n < 1200){
      run.acc -= E.TICK; run.n++; run.was = run.now;
      g.update(E.TICK); g.fadeMsg(E.TICK); run.now = snap();
      run.now.forEach((q, i) => {
        if (run.was[i].alive && !q.alive){ // taken
          const v = g.pieces[i]; ghosts.push({ x: run.was[i].x, y: run.was[i].y, p: { type: run.was[i].type, side: v.side }, r: g.rad(v), t: 0 });
          burst(run.was[i].x, run.was[i].y, v.side === 'w' ? '#f2eee2' : '#d4a640', 18); sfx('capture');
        }
        if (run.was[i].type !== q.type){ burst(q.x, q.y, '#f1c96a', 26); sfx('powerup'); }
      });
    }
    if (!moving()){ const f = run.fin; run = null; if (g.st.over !== 'w' && g.st.over !== 'b') sfx('land'); findChecks(); wake(); f(); }
  }
  function burst(x, y, col, n){
    if (calm()) return;
    for (let k = 0; k < n; k++){ const a = Math.random() * TAU, v = 1 + Math.random() * 4; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .3 + Math.random() * .4, col }); }
  }

  // ---------- what a piece covers ----------
  // Asked from the engine itself, on a fine grid: could piece i, standing at (x, y), hit a king there?
  function reachMask(i, a){
    const p = g.pieces[i], key = `${i}:${p.x},${p.y}:${a ? a.ex.toFixed(3) + ',' + a.ey.toFixed(3) : ''}:${g.st.tick}`;
    if (key === maskKey) return mask;
    maskKey = key;
    const N = 88, c = mask || document.createElement('canvas'); c.width = c.height = N; mask = c;
    const x2 = c.getContext('2d'), im = x2.createImageData(N, N), ox = p.x, oy = p.y, R = g.R;
    const caps = a ? a.caps.filter(q => q.alive) : [];
    if (a){ p.x = a.ex; p.y = a.ey; for (const q of caps) q.alive = false; }
    const king = g.pieces.find(q => q.alive && q.type === 'k' && q.side !== p.side), ign = king ? new Set([king]) : null;
    try {
      for (let v = 0; v < N; v++) for (let u = 0; u < N; u++){
        const X = (u + .5) / N * 8, Y = (v + .5) / N * 8;
        if (X < R - .1 || X > 8.1 - R || Y < R - .1 || Y > 8.1 - R) continue;
        if (g.reaches(p, X, Y, ign, R, true)){ const k = (v * N + u) * 4; im.data[k] = p.side === 'w' ? 241 : 224; im.data[k + 1] = p.side === 'w' ? 201 : 100; im.data[k + 2] = p.side === 'w' ? 106 : 80; im.data[k + 3] = 74; }
      }
    } finally { p.x = ox; p.y = oy; for (const q of caps) q.alive = true; }
    x2.putImageData(im, 0, 0);
    return mask;
  }

  // ---------- drawing ----------
  const line = (pts, close) => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0] * U, q[1] * U) : ctx.moveTo(q[0] * U, q[1] * U)); if (close) ctx.closePath(); ctx.stroke(); };
  const ring = (x, y, r) => { ctx.beginPath(); ctx.arc(x * U, y * U, r * U, 0, TAU); ctx.stroke(); };
  function puck(p, x, y, r, alpha, hi, ready){
    ctx.globalAlpha = alpha;
    if (B.flip){ ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI); ctx.translate(-x, -y); } // pieces stay upright
    if (o.kits && o.kits.drawKitPiece) o.kits.drawKitPiece(ctx, p, x, y, r, o.kitId, { highlight: hi, ready });
    if (B.flip) ctx.restore();
    ctx.globalAlpha = 1;
  }
  function draw(t){
    dirty = false;
    if (!g) return;
    const W = cv.width;
    const bg = ctx.createRadialGradient(W * .42, W * .36, W * .08, W / 2, W / 2, W * .78);
    bg.addColorStop(0, '#3c5979'); bg.addColorStop(1, '#1a273b');
    ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    ctx.save(); if (B.flip){ ctx.translate(W, W); ctx.rotate(Math.PI); }
    ctx.fillStyle = 'rgba(240,236,220,.13)';
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++){ ctx.beginPath(); ctx.arc(i * U, j * U, U * .032, 0, TAU); ctx.fill(); }
    if (B.under) B.under(ctx, U);
    ctx.lineCap = ctx.lineJoin = 'round';

    if (B.trail && !run){
      ctx.strokeStyle = 'rgba(241,201,106,.34)'; ctx.lineWidth = U * .045; ctx.setLineDash([U * .09, U * .12]);
      const [a, b] = B.trail.pts; line([a, b]); ctx.setLineDash([]); ring(a[0], a[1], .16);
    }
    if (sel >= 0 && !run && B.reach && g.pieces[sel] && g.pieces[sel].alive){
      const m = reachMask(sel, shot && shot.i === sel ? shot.a : null);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(m, 0, 0, W, W);
    }
    if (B.net) drawNet(t); else if (!run) drawChecks();
    if (sel >= 0 && !run) drawShot();

    const k = run ? Math.min(1, run.acc / E.TICK) : 1, air = [];
    g.pieces.forEach((p, i) => {
      if (!p.alive) return;
      let x = p.x, y = p.y, h = p.h || 0;
      if (run && run.was[i] && Math.hypot(run.now[i].x - run.was[i].x, run.now[i].y - run.was[i].y) < 1){ x = run.was[i].x + (run.now[i].x - run.was[i].x) * k; y = run.was[i].y + (run.now[i].y - run.was[i].y) * k; h = run.was[i].h + (run.now[i].h - run.was[i].h) * k; }
      const q = { p, i, x, y, h }; if (h > .01) air.push(q); else one(q, t);
    });
    for (const q of air){ ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(q.x * U, q.y * U, U * .3, U * .24, 0, 0, TAU); ctx.fill(); one(q, t); }
    for (const s of ghosts){ const a = ease(s.t / .45); puck(s.p, s.x * U, s.y * U, s.r * DRAW * U * (1 + a * .9), (1 - a) * .7); }
    for (const s of sparks){ ctx.globalAlpha = 1 - s.t / s.life; ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(s.x * U, s.y * U, U * .05 * (1 - s.t / s.life * .5), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.restore();
    if (drag && touch && shot && shot.i === sel) loupe();
  }
  function one(q, t){
    const lag = appear < 1 ? ease((appear * 1.9 - q.i * .07)) : 1, r = g.rad(q.p) * DRAW * U * (1 + q.h * .3) * lag;
    if (lag <= 0) return;
    puck(q.p, q.x * U, (q.y - q.h * (B.flip ? -.35 : .35)) * U, r, lag, q.i === sel, mine(q.p) && !run);
    if (q.i === B.light){ ctx.strokeStyle = '#f1c96a'; ctx.lineWidth = U * .045; ring(q.x, q.y, .5 + Math.sin(t * 4) * .03); }
  }
  function drawShot(){
    const p = g.pieces[sel]; if (!p || !shot || shot.i !== sel || !shot.a) return;
    const a = shot.a, bad = shot.error, col = bad ? 'rgba(224,83,61,.9)' : 'rgba(241,201,106,.95)';
    const pts = a.pts && a.pts.length > 1 ? a.pts : [[p.x, p.y], [a.ex, a.ey]];
    if (a.mode !== 'jump'){ // the lane the puck will sweep
      ctx.strokeStyle = bad ? 'rgba(224,83,61,.12)' : 'rgba(241,201,106,.13)'; ctx.lineWidth = g.rad(p) * DRAW * 2 * U; ctx.lineCap = 'butt'; line([pts[0], [a.ex, a.ey]]); ctx.lineCap = 'round';
    }
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, U * .045); ctx.setLineDash([U * .13, U * .1]); line([pts[0], [a.ex, a.ey]]); ctx.setLineDash([]);
    puck(p, a.ex * U, a.ey * U, g.rad(p) * DRAW * U, bad ? .25 : .55);
    ring(a.ex, a.ey, g.rad(p));
    ctx.lineWidth = Math.max(1.5, U * .025); const c = .09; line([[a.ex - c, a.ey], [a.ex + c, a.ey]]); line([[a.ex, a.ey - c], [a.ex, a.ey + c]]);
    ctx.strokeStyle = 'rgba(224,83,61,.95)'; ctx.lineWidth = U * .05;
    for (const q of a.caps || []) ring(q.x, q.y, .52);
  }
  // a king that is in check, and who is giving it
  let checks = [];
  function findChecks(){
    checks = g.st.over ? [] : ['w', 'b'].filter(s => g.st.check[s]).map(s => {
      const k = g.pieces.find(q => q.alive && q.type === 'k' && q.side === s), here = k && P.netAround(g, s).find(q => q.here);
      return k && { k, by: here ? here.by.map(i => g.pieces[i]) : [] };
    }).filter(Boolean);
  }
  function drawChecks(){
    for (const { k, by } of checks){
      ctx.fillStyle = 'rgba(224,83,61,.32)'; ctx.beginPath(); ctx.arc(k.x * U, k.y * U, U * .5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(224,83,61,.55)'; ctx.lineWidth = U * .04; ctx.setLineDash([U * .06, U * .1]);
      for (const q of by) line([[q.x, q.y], [k.x, k.y]]);
      ctx.setLineDash([]); ring(k.x, k.y, .5);
    }
  }
  // the mating net: every step the king had, and who covers it
  function drawNet(t){
    const k = B.net.t0 === undefined ? (B.net.t0 = t, 0) : Math.min(1, (t - B.net.t0) / .9), done = calm() ? 1 : ease(k);
    for (const s of B.net.spots){
      if (s.full){ ctx.strokeStyle = 'rgba(232,236,241,.35)'; ctx.lineWidth = U * .03; ring(s.x, s.y, .2); continue; }
      ctx.lineWidth = U * .03; ctx.strokeStyle = 'rgba(224,83,61,.5)';
      for (const i of s.by.slice(0, 2)){ const q = g.pieces[i]; line([[q.x, q.y], [q.x + (s.x - q.x) * done, q.y + (s.y - q.y) * done]]); }
      ctx.fillStyle = s.here ? 'rgba(224,83,61,.45)' : 'rgba(224,83,61,.22)'; ctx.beginPath(); ctx.arc(s.x * U, s.y * U, U * (s.here ? .5 : .24) * done, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,157,140,.9)'; if (!s.here) ring(s.x, s.y, .24 * done);
    }
  }
  // a finger hides the landing spot, so show it enlarged in a corner
  function loupe(){
    const a = shot.a; if (!a) return;
    const see = v => B.flip ? 8 - v : v, dx = see(drag.x), dy = see(drag.y), W = cv.width, r = W * .17, z = 2.2, left = dx > 4, cx = left ? r + W * .02 : W - r - W * .02, cy = dy < 3.4 && (left ? dx < 5.6 : dx > 2.4) ? W - r - W * .02 : r + W * .02, s = r / z;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); ctx.fillStyle = '#1a273b'; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.drawImage(cv, see(a.ex) * U - s, see(a.ey) * U - s, 2 * s, 2 * s, cx - r, cy - r, 2 * r, 2 * r); ctx.restore();
    ctx.strokeStyle = 'rgba(241,201,106,.8)'; ctx.lineWidth = U * .04; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  }

  // ---------- aiming ----------
  let finger = null; // the pointer that is aiming
  const r3 = v => Math.round(v * 1000) / 1000;
  const xy = ev => { const r = cv.getBoundingClientRect(), f = v => r3(B.flip ? 8 - v : v); return [f((ev.clientX - r.left) / r.width * 8), f((ev.clientY - r.top) / r.height * 8)]; };
  const mine = p => B.sides === 'both' ? p.side === g.st.turn : p.side === B.sides && p.side === g.st.turn;
  function pieceAt(x, y){
    let best = -1, bd = Infinity;
    g.pieces.forEach((p, i) => { if (!p.alive) return; const d = Math.hypot(p.x - x, p.y - y); if (d <= g.rad(p) + .14 && d < bd){ bd = d; best = i; } });
    return best;
  }
  // sets a launch of piece i toward (x, y) and works out what it would do
  function set(m){
    if (!m){ shot = null; wake(); if (o.onShot) o.onShot(null); return; }
    const p = g.pieces[m.i], a = g.aimAt(p, m.x, m.y), err = a ? g.launchError(p, a) : null;
    sel = m.i; shot = a ? { i: m.i, x: r3(m.x), y: r3(m.y), a, error: err ? err.text : '' } : null;
    wake(); if (o.onShot) o.onShot(shot);
  }
  function clear(){ const had = shot || sel >= 0; sel = -1; shot = null; drag = null; if (had && o.onShot) o.onShot(null); wake(); }
  function nudge(dir, by = .03){
    if (!shot || !shot.a) return;
    const p = g.pieces[shot.i], a = shot.a, L = Math.hypot(a.ex - p.x, a.ey - p.y); if (L < .05) return;
    if (a.mode === 'jump' || p.type === 'k') return;
    const ux = (a.ex - p.x) / L, uy = (a.ey - p.y) / L;
    // a landing spot can stand still while the aim moves (pressed against a piece): keep going until it changes
    for (let k = 1; k <= 20; k++){ const d = L + dir * by * k; if (d < .1) return; const b = g.aimAt(p, p.x + ux * d, p.y + uy * d); if (b && Math.hypot(b.ex - a.ex, b.ey - a.ey) > .012) return set({ i: shot.i, x: p.x + ux * d, y: p.y + uy * d }); }
  }
  cv.addEventListener('pointerdown', ev => {
    if (!g || run || (drag && ev.pointerId !== finger)) return; // a second finger changes nothing
    finger = ev.pointerId;
    const [x, y] = xy(ev), hit = pieceAt(x, y); touch = ev.pointerType === 'touch';
    if (hit >= 0 && mine(g.pieces[hit]) && !(shot && shot.i === sel && hit !== sel && shot.a.caps.includes(g.pieces[hit]))){
      if (hit !== sel){ sel = hit; shot = null; if (o.onShot) o.onShot(null); sfx('select'); }
      drag = { x, y, from: [x, y], piece: hit };
    } else if (sel >= 0 && mine(g.pieces[sel])){ drag = { x, y, from: null }; set({ i: sel, x, y }); } // tap where it should go
    else { sel = hit >= 0 ? hit : -1; shot = null; if (o.onShot) o.onShot(null); } // any other piece: just look at what it covers
    if (drag && cv.setPointerCapture) try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    if (o.onPick) o.onPick(sel);
    wake();
  });
  cv.addEventListener('pointermove', ev => {
    if (!drag || run || sel < 0 || ev.pointerId !== finger) return;
    const [x, y] = xy(ev), p = g.pieces[sel]; drag.x = x; drag.y = y;
    if (drag.from && Math.hypot(x - drag.from[0], y - drag.from[1]) < .12) return; // a tap, not a drag
    drag.from = null;
    if (Math.hypot(x - p.x, y - p.y) < g.rad(p) * .55){ if (shot) set(null); return; } // back on the piece: take the aim off
    set({ i: sel, x, y });
  });
  const up = ev => { if (!drag || ev.pointerId !== finger) return; const aimed = !drag.from; drag = null; wake(); if (aimed && shot && ev.type === 'pointerup' && o.onRelease) o.onRelease(shot); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  root.addEventListener('resize', resize);
  if (root.ResizeObserver) new ResizeObserver(resize).observe(cv);

  function show(game, opt){ g = game; run = null; maskKey = ''; B.trail = null; B.net = null; B.light = -1; ghosts = []; sparks = []; sel = -1; shot = null; drag = null; appear = opt && opt.quiet ? 1 : 0; findChecks(); resize(); if (o.onShot) o.onShot(null); }
  function showNet(side){ B.net = { spots: P.netAround(g, side) }; wake(); }
  return Object.defineProperties(B, Object.getOwnPropertyDescriptors({ show, showNet, play, set, clear, nudge, wake, resize, pick(i){ sel = i; shot = null; wake(); } }));
};
})(window);
