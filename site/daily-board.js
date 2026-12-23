// A small puzzle board: draws a position, lets you drag and launch, and plays moves with the same stepping as the
// server (engine/puzzles.js). Used by the Daily page. The board knows nothing about answers.
//   const b = C2Board(canvas, {kit, onLaunch(move), onRefused(text)}); b.load(puzzle); await b.play(side, move)
(() => {
  'use strict';
  window.C2Board = (cv, opts) => {
    const E = window.ChessTwoEngine, P = window.ChessTwoPuzzles, ctx = cv.getContext('2d');
    const GL = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' }, r3 = v => Math.round(v * 1000) / 1000;
    let pz = null, g = null, sel = null, aim = null, at = null, last = null, open = false, finger = null; // finger: the pointer that holds the piece; a second one changes nothing
    const K = () => window.ChessTwoKits;
    const path = (pts, U) => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0] * U, q[1] * U) : ctx.moveTo(q[0] * U, q[1] * U)); ctx.stroke(); };
    addEventListener('c2-pieces', () => { if (cv.isConnected) draw(); }); // the rendered pieces arrived (site/kits.js)
    function draw(){
      const W = cv.width, U = W / 8;
      const bg = ctx.createRadialGradient(W * .45, W * .4, W * .1, W / 2, W / 2, W * .75);
      bg.addColorStop(0, '#3a5675'); bg.addColorStop(1, '#1d2b40'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
      ctx.fillStyle = 'rgba(240,236,220,.14)';
      for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++){ ctx.beginPath(); ctx.arc(i * U, j * U, U * .035, 0, 7); ctx.fill(); }
      if (!g) return;
      ctx.lineCap = 'round';
      if (last){ ctx.strokeStyle = 'rgba(241,201,106,.4)'; ctx.lineWidth = U * .05; ctx.setLineDash([U * .1, U * .12]); path(last, U); ctx.setLineDash([]); }
      const R = p => g.rad(p) * (E.PUCK_DRAW || 1) * U;
      if (sel && aim && aim.pts && aim.pts.length > 1){
        ctx.strokeStyle = g.launchError(sel, aim) ? 'rgba(224,83,61,.8)' : 'rgba(241,201,106,.9)'; ctx.lineWidth = Math.max(2, U * .055);
        ctx.setLineDash([U * .14, U * .1]); path(aim.pts, U); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(aim.ex * U, aim.ey * U, R(sel), 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(224,83,61,.9)';
        for (const q of aim.caps || []){ ctx.beginPath(); ctx.arc(q.x * U, q.y * U, R(q) * 1.25, 0, 7); ctx.stroke(); }
      }
      for (const p of g.pieces){
        if (!p.alive) continue;
        const r = R(p) * (1 + (p.h || 0) * .25), px = p.x * U, py = p.y * U;
        if (p.type === 'k' && g.st.check[p.side] && !g.st.over && g.st.phase !== 'moving'){ // in check
          ctx.fillStyle = 'rgba(224,83,61,.32)'; ctx.strokeStyle = 'rgba(224,83,61,.6)'; ctx.lineWidth = U * .04; ctx.beginPath(); ctx.arc(px, py, U * .5, 0, 7); ctx.fill(); ctx.stroke();
        }
        if (K() && K().drawKitPiece) K().drawKitPiece(ctx, p, px, py, r, opts.kit || 'classic', { highlight: p === sel });
        else {
          ctx.fillStyle = p.side === 'w' ? '#f2eee2' : '#2a2521'; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
          ctx.strokeStyle = p === sel ? '#f1c96a' : 'rgba(212,166,64,.6)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = p.side === 'w' ? '#2a2521' : '#f2eee2'; ctx.font = `${r * 1.25}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(GL[p.type], px, py + 1);
        }
      }
    }
    function resize(){
      const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); draw();
    }
    addEventListener('resize', resize);
    // one move, run to rest, drawn as it goes. Resolves {ok, error}
    function play(side, m){
      const p = g.pieces[m.i], from = p ? [p.x, p.y] : null, r = P.play(E, g, side, m);
      if (!r.ok) return Promise.resolve(r);
      const moving = () => !g.st.over && (g.st.phase === 'moving' || g.anyMoving());
      return new Promise(fin => {
        const step = () => {
          for (let n = 0; n < 2 && moving(); n++){ g.update(E.TICK); g.fadeMsg(E.TICK); }
          if (!moving() && from) last = [from, [p.x, p.y]];
          draw(); if (moving()) requestAnimationFrame(step); else fin(r);
        };
        requestAnimationFrame(step);
      });
    }
    const xy = ev => { const r = cv.getBoundingClientRect(); return [r3((ev.clientX - r.left) / r.width * 8), r3((ev.clientY - r.top) / r.height * 8)]; };
    cv.addEventListener('pointerdown', ev => {
      if (!g || !open || (sel && ev.pointerId !== finger)) return;
      const [x, y] = xy(ev); let best = null, bd = Infinity;
      for (const p of g.pieces){ if (!p.alive || p.side !== (pz.turn || 'w')) continue; const d = Math.hypot(p.x - x, p.y - y); if (d <= g.rad(p) + .2 && d < bd){ bd = d; best = p; } }
      if (!best) return;
      sel = best; finger = ev.pointerId; aim = null; at = null; cv.setPointerCapture?.(ev.pointerId); draw();
    });
    cv.addEventListener('pointermove', ev => {
      if (!sel || ev.pointerId !== finger) return;
      const [x, y] = xy(ev);
      if (Math.hypot(x - sel.x, y - sel.y) > g.rad(sel) * .6){ at = [x, y]; aim = g.aimAt(sel, x, y); } else { at = null; aim = null; }
      draw();
    });
    const release = ev => {
      if (!sel || ev.pointerId !== finger) return;
      const p = sel, a = aim, q = at; sel = null; aim = null; at = null; draw();
      if (!a || !q || ev.type === 'pointercancel') return;
      const err = g.launchError(p, a); if (err) return opts.onRefused && opts.onRefused(err.text);
      opts.onLaunch({ i: g.pieces.indexOf(p), x: q[0], y: q[1] });
    };
    cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
    return { load(p){ pz = p; g = P.setupPuzzleGame(E, pz); sel = aim = at = last = null; resize(); }, play, draw, resize,
      // plays moves with no animation, to put a line back after a reload
      skip(side, m){ P.play(E, g, side, m); P.runToRest(E, g); draw(); },
      set open(v){ open = v; cv.style.cursor = v ? 'crosshair' : 'default'; }, get open(){ return open; }, get game(){ return g; } };
  };
})();
