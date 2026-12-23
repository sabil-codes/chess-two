// Teaching the throw. Three things, all of them only for someone who has never played:
//   SquarelessCoach.tryBoard(host, {hit, win})  a tiny board with two throws on it (How to play)
//   SquarelessCoach.game(o)                     tips beside the board in a player's first game (chess-two/index.html)
//   SquarelessCoach.hand(ctx, x, y, s, down)    the hand that shows a drag
// It teaches by showing: a hand drags, the player copies it. The rules are engine/engine.js; nothing here changes them.
// "New" means this browser has no game started ('chess-two-games-started') and never skipped the tips ('squareless-coach').
(() => {
  'use strict';
  const A = window.SquarelessCoach = {};
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  A.isNew = () => !(+read('chess-two-games-started') > 0) && !read('squareless-coach');
  A.done = () => { try { localStorage.setItem('squareless-coach', 'done'); } catch (e) {} };

  // ---------- the hand: a pointing finger, three folded ones, a thumb and the palm, as rounded boxes [x, y, w, h, r] from the fingertip ----------
  const HAND = [[-1.5, 0, 3, 10, 1.5], [1.3, 5.2, 2.7, 6, 1.3], [3.8, 5.8, 2.6, 6, 1.3], [6.2, 6.6, 2.3, 5, 1.1], [-3.6, 7.6, 3, 4.6, 1.5], [-2.6, 8.2, 11.1, 6.6, 3.2]];
  // (x, y) is the fingertip; s sets the size; down: pressed, so the hand sits a little lower and smaller
  A.hand = (ctx, x, y, s, down) => {
    const k = down ? s * .92 : s, box = grow => { ctx.beginPath(); for (const [a, b, w, h, r] of HAND){
      const X = x + (a - grow) * k, Y = y + (down ? 0 : s * 1.2) + (b - grow) * k, W = (w + grow * 2) * k, H = (h + grow * 2) * k, R = (r + grow) * k;
      ctx.moveTo(X + R, Y); ctx.arcTo(X + W, Y, X + W, Y + H, R); ctx.arcTo(X + W, Y + H, X, Y + H, R); ctx.arcTo(X, Y + H, X, Y, R); ctx.arcTo(X, Y, X + W, Y, R); ctx.closePath(); } ctx.fill(); };
    ctx.fillStyle = 'rgba(8,12,18,.85)'; box(.55); ctx.fillStyle = '#ffffff'; box(0);
    ctx.strokeStyle = 'rgba(8,12,18,.28)'; ctx.lineWidth = k * .35; ctx.lineCap = 'round';
    for (const q of [1.4, 3.9, 6.3]){ ctx.beginPath(); ctx.moveTo(x + q * k, y + (down ? 0 : s * 1.2) + 7.4 * k); ctx.lineTo(x + q * k, y + (down ? 0 : s * 1.2) + 10 * k); ctx.stroke(); }
  };
  // one loop of the demonstration, from a to b in pixels; t in seconds. Returns nothing; draws a dashed line and the hand
  const LOOP = 2.4;
  A.demo = (ctx, a, b, t, U) => {
    const s = Math.max(1.6, U * .062), k = still() ? .7 : (t % LOOP) / LOOP, m = Math.max(0, Math.min(1, (k - .22) / .45)), e = m * m * (3 - 2 * m);
    const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e, down = k > .14 && k < .74;
    ctx.save();
    ctx.globalAlpha = k > .88 ? Math.max(0, (1 - k) / .12) : 1;
    ctx.strokeStyle = '#f1c96a'; ctx.lineWidth = Math.max(2, U * .06); ctx.setLineDash([U * .14, U * .12]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = Math.max(2, U * .05); ctx.beginPath(); ctx.arc(a[0], a[1], U * (.46 + (down ? 0 : .06)), 0, 7); ctx.stroke();
    A.hand(ctx, x, y, s, down);
    ctx.restore();
  };

  // ---------- two throws: take the pawn, then the king ----------
  A.tryBoard = (host, o = {}) => {
    const E = window.ChessTwoEngine; if (!E || !window.C2Board || !host) return null;
    const cv = document.createElement('canvas'); cv.className = 'try-board'; cv.tabIndex = 0;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Practice board: a white rook below a black pawn, and a black king to the side. Drag the rook, or press the arrow keys.');
    cv.style.cssText = 'display:block;width:100%;aspect-ratio:1;border-radius:12px;touch-action:none;cursor:grab';
    const tip = document.createElement('p'); tip.className = 'try-tip'; tip.setAttribute('aria-live', 'polite');
    host.append(cv, tip);
    // the board is drawn whole on a hidden canvas and the part with the pieces shown large: small screens, big thumbs
    const V = { x: 1.4, y: 1.5, n: 5.4 }, sheet = document.createElement('canvas'), ctx = cv.getContext('2d');
    sheet.getBoundingClientRect = () => { const r = cv.getBoundingClientRect(); return { width: r.width * 8 / V.n, height: r.width * 8 / V.n }; };
    const board = window.C2Board(sheet), fit = () => { const w = Math.max(1, Math.round(sheet.width * V.n / 8)); if (cv.width !== w || cv.height !== w) cv.width = cv.height = w; };
    let g, rook, pawn, king, goal, aim = null, drag = null, rings = [], bits = [], t = 0, idle = 0, won = 0, alive = true, last = performance.now(), first = true;
    const TIP = ['Press the rook, drag it up, and let go.', 'Taken. Now throw the rook at the king.', 'You took the king. That\u2019s how you win.', 'Missed. Try that one again.', 'Too short. Drag all the way onto it.'];
    const say = s => { if (tip.textContent !== s) tip.textContent = s; };
    function fresh(step){
      g = E.createGame({ params: Object.assign({}, E.DEFAULTS, { timing: 'realtime', energyStart: 10, energyMax: 10, cooldown: 0, checkTime: 0, qteTime: 0 }), hooks: { burst: (x, y, c) => { if (c === 'hit') rings.push({ x, y, t: 0 }); } } });
      g.setup();
      for (const p of g.pieces) p.alive = false; // only the pieces of the lesson stay
      const put = (type, side, x, y) => { const p = g.pieces.find(q => !q.alive && q.type === type && q.side === side); Object.assign(p, { alive: true, x, y, moved: true, trail: [] }); return p; };
      rook = put('r', 'w', 2.2, step ? 2.4 : 6); king = put('k', 'b', 6, 2.4); put('k', 'w', 7.6, 7.6); // White needs a king too: it waits out of view
      pawn = step ? null : put('p', 'b', 2.2, 2.4);
      goal = step ? king : pawn; aim = drag = null; idle = 0; g.st.running = true;
    }
    const at = e => { const r = cv.getBoundingClientRect(); return { x: V.x + (e.clientX - r.left) / r.width * V.n, y: V.y + (e.clientY - r.top) / r.height * V.n }; };
    const free = () => !won && !rook.mv;
    function shoot(a){ g.energy.w = 10; /* practice throws are free */ if (a && !g.launchError(rook, a)){ first = false; g.launch(rook, a); if (window.SquarelessSfx) window.SquarelessSfx.play('whoosh'); } aim = null; }
    cv.addEventListener('pointerdown', e => {
      if (won){ again(); return; }
      if (!free()) return;
      const m = at(e); idle = 0;
      if (Math.hypot(m.x - rook.x, m.y - rook.y) > 1.6){ shoot(g.aimAt(rook, m.x, m.y)); return; } // a tap where it should go works too, as in the game
      drag = m; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cv.addEventListener('pointermove', e => { if (!drag || !free()) return; const m = at(e); idle = 0; aim = Math.hypot(m.x - drag.x, m.y - drag.y) > .4 ? g.aimAt(rook, rook.x + m.x - drag.x, rook.y + m.y - drag.y) : null; });
    const up = () => { if (!drag) return; drag = null; cv.style.cursor = 'grab'; if (free()) shoot(aim); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; aim = null; });
    cv.addEventListener('keydown', e => { const d = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[e.key]; if (!d) return; e.preventDefault(); if (free()) shoot(g.aimAt(rook, rook.x + d[0], rook.y + d[1])); });
    function again(){ won = 0; bits = []; fresh(0); say(TIP[0]); }
    function settle(){ // the throw is over: what did it hit?
      if (goal.alive && Math.abs(goal === king ? rook.y - king.y : rook.x - pawn.x) < .1){ idle = 0; say(TIP[4]); return; } // how far you drag is how far it flies: go on from there
      if (goal.alive){ const step = goal === king ? 1 : 0; fresh(step); say(TIP[3]); return; }
      if (goal === pawn){ goal = king; idle = 0; say(TIP[1]); if (o.hit) o.hit(); return; }
      won = 1; say(TIP[2]); if (window.SquarelessSfx) window.SquarelessSfx.play('ding');
      if (!still()) bits = Array.from({ length: 36 }, (_, i) => ({ x: king.x, y: king.y, vx: Math.cos(i) * (1 + i % 5), vy: -2 - i % 4, c: ['#f1c96a', '#5aa9ff', '#e8404a', '#5ef0c8', '#fff4d2'][i % 5] }));
      if (o.win) o.win();
    }
    let was = false;
    function frame(now){
      if (!alive) return;
      if (!cv.isConnected){ if (!first || t > 5) { alive = false; return; } }
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; idle += dt;
      if (!won || rook.mv) g.update(dt);
      const mv = !!rook.mv; if (!won && (!king.alive || (was && !mv))) settle(); was = mv; // the engine stops everything the moment a king is taken
      for (const r of rings) r.t += dt * 1.6; rings = rings.filter(r => r.t < 1);
      board.draw(g, { rings, highlight: aim ? { pts: aim.pts } : null });
      fit(); const U = sheet.width / 8; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sheet, -V.x * U, -V.y * U); ctx.setTransform(1, 0, 0, 1, -V.x * U, -V.y * U);
      const px = p => [p.x * U, p.y * U];
      if (aim){ ctx.strokeStyle = aim.caps && aim.caps.length ? '#e0533d' : '#f1c96a'; ctx.lineWidth = U * .07; ctx.beginPath(); ctx.arc(aim.ex * U, aim.ey * U, U * .45, 0, 7); ctx.stroke(); }
      if (!drag && free() && idle > (first ? .3 : 1.2)) A.demo(ctx, px(rook), px(goal), t, U);
      if (won){
        for (const b of bits){ b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 9 * dt; ctx.fillStyle = b.c; ctx.fillRect(b.x * U, b.y * U, U * .14, U * .14); }
        const mx = (V.x + V.n / 2) * U, my = (V.y + V.n * .62) * U; ctx.font = `900 ${U * .95}px "Geist",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#7a5a12'; ctx.fillText('YOU WIN', mx, my + U * .08); ctx.fillStyle = '#f1c96a'; ctx.fillText('YOU WIN', mx, my);
      }
      requestAnimationFrame(frame);
    }
    addEventListener('resize', () => { if (alive) board.resize(); });
    fresh(0); say(TIP[0]); board.resize(); requestAnimationFrame(frame);
    return { el: cv, get won(){ return !!won; }, get game(){ return g; }, stop(){ alive = false; } };
  };

  // ---------- tips in the first game ----------
  // o: {G, st, best(): the move to suggest, bar: where the tips go (before this element), tell(on): the page's own layout}
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const HOW = { p: 'Pawns go forward and take sideways.', n: 'Knights jump over everything, in an L.', b: 'Bishops fly along the diagonals.', r: 'Rooks fly straight.', q: 'The queen flies straight or diagonally.', k: 'Your king takes one small step.' };
  const CSS = '.coach{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 8px 8px 12px;border:1px solid rgba(241,201,106,.38);border-radius:12px;background:#171c26;color:#e8ecf1;font-size:15px;font-weight:550;line-height:1.3}' +
    '.coach b.tag{font-size:13px;font-weight:700;line-height:1;color:#1b1408;background:#f1c96a;padding:7px 9px;border-radius:7px;flex:none}' +
    '.coach span{flex:1;min-width:0}.coach button{flex:none;min-height:40px;padding:6px 12px;font-size:13px;background:transparent;color:#9ba6b4;border-color:rgba(224,230,236,.16);box-shadow:none}' +
    '@media (max-width:860px){.coach{font-size:14px;gap:9px;padding:6px 6px 6px 10px}}';
  A.game = o => {
    const { G, st } = o, box = document.createElement('div'); box.className = 'coach'; box.id = 'coach';
    if (!document.getElementById('coach-css')){ const s = document.createElement('style'); s.id = 'coach-css'; s.textContent = CSS; document.head.append(s); }
    box.innerHTML = '<b class="tag" aria-hidden="true">Tip</b><span role="status" aria-live="polite">Your pieces are at the bottom. You move first.</span><button type="button">Skip tips</button>';
    o.bar.before(box); o.tell(true);
    const text = box.querySelector('span'), say = s => { if (text.textContent !== s) text.textContent = s; };
    let turn = 0, throws = 0, idle = 0, t = 0, move = null, planned = false, was = false, ate = 0, on = true, lines = false;
    box.querySelector('button').addEventListener('click', () => { A.done(); stop(); });
    function stop(){ if (!on) return; on = false; box.remove(); o.tell(false); }
    // what to say as White's turn starts, and which move the hand shows
    function plan(){
      planned = true; turn++; idle = 0; move = null;
      const king = G.pieces.find(p => p.alive && p.type === 'k' && p.side === 'w');
      if (turn === 1){ const p = G.pieces.find(q => q.alive && q.type === 'p' && q.side === 'w' && Math.abs(q.x - 4.5) < .1); move = p && G.aimAt(p, 4.5, 4.5); say('Press this pawn, drag it forward, and let go.'); return; }
      const danger = king && G.attackedBy(king.x, king.y, 'b', null, G.rad(king), true);
      if (turn <= 5 || danger) try { move = o.best(); } catch (e) {}
      if (move && Math.hypot(move.ex - move.p.x, move.ey - move.p.y) < .9) move = null; // too small a step to show
      const take = move && move.caps && move.caps[0];
      if (turn === 2 && !take && !danger){ // the piece that surprises chess players: show the knight, if its spot is safe
        const n = G.pieces.find(q => q.alive && q.type === 'n' && q.side === 'w' && q.x > 5), a = n && G.aimAt(n, 5.5, 5.5);
        if (a && !G.launchError(n, a) && !G.attackedBy(a.ex, a.ey, 'b', null, G.rad(n), true)) move = a;
      }
      if (danger) say('Your king is in danger. Get it out of the way, or block the line.');
      else if (take) say(`Your ${NAME[move.p.type]} can take a ${NAME[take.type]}. Throw it right at it.`);
      else if (turn === 2) say(`Your turn. ${move ? HOW[move.p.type] : 'Every piece flies along its chess lines.'} Try it.`);
      else if (turn === 3 || !lines){ lines = true; say('As you aim, red lines show what you could take. Amber lines show what could take you.'); }
      else { say('You\u2019ve got it. Take the king to win.'); A.done(); }
    }
    function tick(dt){
      if (!on) return;
      if (st.over){ A.done(); stop(); return; }
      if (!st.running || st.paused || st.count > 0) return;
      t += dt; idle = st.sel || st.drag ? 0 : idle + dt;
      const mine = st.phase === 'aim' && st.turn === 'w', moving = G.pieces.some(p => p.mv && p.side === 'w');
      if (moving && !was){ throws++; ate = G.captured.w.length; }
      if (was && !moving && turn < 6) say(G.captured.w.length > ate ? 'Taken. The first thing you hit is gone.' : throws === 1 ? 'Nice throw. Now Black throws one.' : 'Black\u2019s turn.');
      was = moving;
      if (!mine) planned = false; else if (!planned) plan();
      if (mine && turn === 1) say(st.sel ? 'Keep dragging. The line shows where it will land. Let go to throw.' : 'Press this pawn, drag it forward, and let go.');
    }
    // the hand waits longer each turn, so it helps someone who is stuck and leaves everyone else alone
    function draw(ctx, U){ if (on && move && planned && !st.sel && st.running && !st.over && !(st.count > 0) && idle > (turn === 1 ? .2 : turn === 2 ? 1.5 : 6)) A.demo(ctx, [move.p.x * U, move.p.y * U], [move.ex * U, move.ey * U], t, U); }
    return { tick, draw, stop, get on(){ return on; }, get turn(){ return turn; }, get move(){ return move; }, get text(){ return text.textContent; } };
  };
})();
