// Home page demo: two computer players in a real-time game. Visual only.
(() => {
  'use strict';
  const cv = document.getElementById('demo'), E = window.ChessTwoEngine;
  if (!cv || !E || !window.C2Board) return;
  const board = C2Board(cv), RM = matchMedia('(prefers-reduced-motion: reduce)');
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
  let last = performance.now();
  function frame(t){
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (g.st.over){ endT += dt; if (endT > 2.5) fresh(); }
    else {
      g.update(dt);
      for (const s of ['w', 'b']){ next[s] -= dt; if (next[s] <= 0){ next[s] = .5 + Math.random() * 1.1; think(s); } }
    }
    for (const r of rings) r.t += dt * 1.6;
    rings = rings.filter(r => r.t < 1);
    board.draw(g, { rings });
    if (!RM.matches) requestAnimationFrame(frame); else on = false;
  }
  fresh();
  // low graphics can turn motion off and on while the page is open
  let on = !RM.matches; if (on) requestAnimationFrame(frame); else board.draw(g);
  addEventListener('c2lite', () => { if (!on && !RM.matches){ on = true; last = performance.now(); requestAnimationFrame(frame); } });
})();
