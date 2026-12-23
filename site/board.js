// Draws a Squareless Chess position on a canvas, in the site's style. Used by the home page demo and the review page.
//   const b = C2Board(canvas);  b.draw(game, {rings, highlight});  (game = an engine instance)
// under(ctx, U) and over(ctx, U) draw below and above the pieces; U is one square in pixels.
// rings: [{x, y, t}] capture flashes, t from 0 to 1. highlight: {pts: [[x, y], ...]} a path to draw (the last move).
window.C2Board = canvas => {
  'use strict';
  const ctx = canvas.getContext('2d');
  const GL = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const FONT = '"Segoe UI Symbol","Apple Symbols","DejaVu Sans","Noto Sans Symbols 2",serif';
  let U = 1, again = null;
  // the pieces are the figures of site/kits.js; a page that did not load it gets it here (plain discs until then)
  if (!window.ChessTwoKits && !document.querySelector('script[src*="kits.js"]')){
    const sc = document.createElement('script'); sc.src = window.C2V ? window.C2V('/kits.js') : '/kits.js'; sc.onload = () => { if (again) again(); }; document.head.appendChild(sc);
  }
  addEventListener('c2-pieces', () => { if (again) again(); });
  function size(){
    const r = canvas.getBoundingClientRect(), d = Math.min(window.C2LITE ? 1.5 : 2, devicePixelRatio || 1);
    canvas.width = Math.max(1, r.width * d); canvas.height = Math.max(1, r.height * d); U = canvas.width / 8;
  }
  size(); addEventListener('resize', size);
  function draw(g, o = {}){
    again = () => draw(g, o);
    const W = canvas.width, R = g.R;
    const bg = ctx.createRadialGradient(W * .45, W * .4, W * .1, W / 2, W / 2, W * .75);
    bg.addColorStop(0, '#3a5675'); bg.addColorStop(1, '#1d2b40');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(240,236,220,.12)';
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++){ ctx.beginPath(); ctx.arc(i * U, j * U, U * .03, 0, 7); ctx.fill(); }
    if (o.under) o.under(ctx, U);
    if (o.highlight && o.highlight.pts){
      ctx.strokeStyle = 'rgba(241,201,106,.55)'; ctx.lineWidth = U * .06; ctx.lineCap = 'round'; ctx.setLineDash([U * .12, U * .12]);
      ctx.beginPath(); o.highlight.pts.forEach((p, i) => i ? ctx.lineTo(p[0] * U, p[1] * U) : ctx.moveTo(p[0] * U, p[1] * U)); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const r of o.rings || []){ ctx.strokeStyle = `rgba(224,83,61,${1 - r.t})`; ctx.lineWidth = U * .05; ctx.beginPath(); ctx.arc(r.x * U, r.y * U, U * (.3 + r.t * 1.2), 0, 7); ctx.stroke(); }
    for (const p of g.pieces){
      if (!p.alive) continue;
      for (let i = 0; i < p.trail.length; i++){
        const t = p.trail[i]; ctx.fillStyle = `rgba(241,201,106,${.12 * i / p.trail.length})`;
        ctx.beginPath(); ctx.arc(t[0] * U, t[1] * U, R * U * .9, 0, 7); ctx.fill();
      }
    }
    for (const p of g.pieces){
      if (!p.alive) continue;
      const x = p.x * U, y = (p.y - p.h * .25) * U, r = (g.rad ? g.rad(p) : R) * ((window.ChessTwoEngine && window.ChessTwoEngine.PUCK_DRAW) || 1) * U * (1 + p.h * .15), w = p.side === 'w';
      if (window.ChessTwoKits){ window.ChessTwoKits.drawKitPiece(ctx, p, x, y, r, 'classic', { ready: !!p.mv }); continue; }
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(p.x * U, p.y * U + r * .25, r, r * .8, 0, 0, 7); ctx.fill();
      const gr = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      gr.addColorStop(0, w ? '#ffffff' : '#4a4038'); gr.addColorStop(1, w ? '#d9d1bb' : '#1c1814');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = p.mv ? '#f1c96a' : 'rgba(212,166,64,.55)'; ctx.lineWidth = U * .025; ctx.stroke();
      ctx.fillStyle = w ? '#2a2521' : '#f2eee2'; ctx.font = `${r * 1.25}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(GL[p.type] + '︎', x, y + r * .06);
    }
    if (o.over) o.over(ctx, U);
  }
  return { draw, resize: size };
};
