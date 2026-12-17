// Home page demo: two computer players in a real-time game, drawn on a small canvas. Visual only.
(() => {
  'use strict';
  const cv = document.getElementById('demo'), E = window.ChessTwoEngine;
  if (!cv || !E) return;
  const ctx = cv.getContext('2d');
  const GL = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const FONT = '"Segoe UI Symbol","Apple Symbols","DejaVu Sans","Noto Sans Symbols 2",serif';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let g, rings = [], next = { w: 1, b: 1.6 }, endT = 0;
  function fresh(){
    g = E.createGame({ params: Object.assign({}, E.DEFAULTS, { timing: 'realtime', energyStart: 6, checkTime: 0, qteTime: 0 }),
      hooks: { burst: (x, y, c) => { if (c === 'hit') rings.push({ x, y, t: 0 }); } } });
    g.setup(); g.st.running = true; endT = 0;
  }
  function think(side){
    const opts = [];
    for (const p of g.pieces) if (p.alive && p.side === side && !p.mv && p.cd <= 0)
      for (const a of g.candidates(p)) if (!g.launchError(p, a)) opts.push(a);
    if (!opts.length) return;
    const caps = opts.filter(a => a.caps.length), pool = caps.length && Math.random() < .8 ? caps : opts;
    const a = pool[Math.floor(Math.random() * pool.length)];
    g.launch(a.p, a);
  }
  let U = 1, last = performance.now();
  function size(){ const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; U = cv.width / 8; }
  function draw(){
    const W = cv.width;
    const bg = ctx.createRadialGradient(W * .45, W * .4, W * .1, W / 2, W / 2, W * .75);
    bg.addColorStop(0, '#3a5675'); bg.addColorStop(1, '#1d2b40');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(240,236,220,.12)';
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++){ ctx.beginPath(); ctx.arc(i * U, j * U, U * .03, 0, 7); ctx.fill(); }
    for (const r of rings){ ctx.strokeStyle = `rgba(224,83,61,${1 - r.t})`; ctx.lineWidth = U * .05; ctx.beginPath(); ctx.arc(r.x * U, r.y * U, U * (.3 + r.t * 1.2), 0, 7); ctx.stroke(); }
    const R = g.R;
    for (const p of g.pieces){
      if (!p.alive) continue;
      for (let i = 0; i < p.trail.length; i++){
        const t = p.trail[i]; ctx.fillStyle = `rgba(241,201,106,${.12 * i / p.trail.length})`;
        ctx.beginPath(); ctx.arc(t[0] * U, t[1] * U, R * U * .9, 0, 7); ctx.fill();
      }
    }
    for (const p of g.pieces){
      if (!p.alive) continue;
      const x = p.x * U, y = (p.y - p.h * .25) * U, r = R * U * (1 + p.h * .15), w = p.side === 'w';
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(p.x * U, p.y * U + r * .25, r, r * .8, 0, 0, 7); ctx.fill();
      const gr = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      gr.addColorStop(0, w ? '#ffffff' : '#4a4038'); gr.addColorStop(1, w ? '#d9d1bb' : '#1c1814');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = p.mv ? '#f1c96a' : 'rgba(212,166,64,.55)'; ctx.lineWidth = U * .025; ctx.stroke();
      ctx.fillStyle = w ? '#2a2521' : '#f2eee2'; ctx.font = `${r * 1.25}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(GL[p.type] + '︎', x, y + r * .06);
    }
  }
  function frame(t){
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (g.st.over){ endT += dt; if (endT > 2.5) fresh(); }
    else {
      g.update(dt);
      for (const s of ['w', 'b']){ next[s] -= dt; if (next[s] <= 0){ next[s] = .5 + Math.random() * 1.1; think(s); } }
    }
    for (const r of rings) r.t += dt * 1.6;
    rings = rings.filter(r => r.t < 1);
    draw();
    if (!still) requestAnimationFrame(frame);
  }
  fresh(); size(); addEventListener('resize', size);
  if (still) draw(); else requestAnimationFrame(frame);
})();
