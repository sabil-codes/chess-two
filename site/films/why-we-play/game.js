// site/films/why-we-play/game.js: the three games inside "Why We Play" (v4.18), played on Chess Two's own rules (engine/engine.js) against
// its own computer player (engine/ai.js). The film's page made them with a stand-in copy of the rules; this is the real game.
// The positions are the film's, turned to the engine's board (White near, at the bottom). Drawn on a canvas over the scene's backdrop.
// window.SqWhyGame = { GAMES, create({ i, E, AI, images, onEnd(won) }) -> { draw(ctx, W, H, dt), down(x, y), move(x, y), up(x, y), over, won } }
;(function(root){
  'use strict';
  var POS = {"lesson": [["k", "w", 4.6, 7.4], ["q", "w", 3.3, 6.9], ["r", "w", 1.1, 7.1], ["p", "w", 1.35, 3.4], ["p", "w", 5.6, 5.9], ["p", "w", 6.7, 6.1], ["k", "b", 4.3, 0.6], ["b", "b", 7.6, 2.6], ["r", "b", 0.9, 0.7], ["p", "b", 2.6, 2.0], ["p", "b", 5.1, 1.8], ["n", "b", 7.3, 4.8]], "tournament": [["k", "w", 6.3, 7.3], ["p", "w", 6.0, 5.1], ["n", "w", 2.2, 5.7], ["p", "w", 1.2, 4.6], ["k", "b", 5.6, 0.7], ["q", "b", 2.6, 3.4], ["r", "b", 0.6, 7.25], ["r", "b", 7.5, 5.687], ["p", "b", 4.8, 1.6], ["p", "b", 6.6, 1.7], ["b", "b", 3.9, 2.2]], "hospital": [["k", "w", 5.2, 7.2], ["q", "w", 3.0, 5.8], ["r", "w", 1.487, 7.0], ["b", "w", 2.2, 7.1], ["n", "w", 4.9, 3.3], ["p", "w", 1.4, 5.4], ["p", "w", 4.3, 4.1], ["p", "w", 6.6, 6.2], ["k", "b", 4.4, 0.7], ["q", "b", 3.9, 2.1], ["r", "b", 7.3, 0.6], ["n", "b", 1.5, 1.4], ["p", "b", 3.4, 3.0], ["p", "b", 6.6, 2.5], ["p", "b", 0.9, 4.3]]};
  var GAMES = [
    { id: 'lesson', level: 'easy', title: 'Your first lesson. Dad is going easy on you.', hint: 'You play White. Press a piece, pull the way it moves, and let go.', win: 'You got him!', lose: 'Dad got you. He laughs.', clock: 0 },
    { id: 'tournament', level: 'hard', title: 'Round three. You are behind, and the clock is running.', hint: 'Your dad is watching from behind the rope.', win: 'You held on!', lose: 'Your king is taken.', clock: 75 },
    { id: 'hospital', level: 'normal', title: 'Finish the game with your dad.', hint: 'There is no hurry.', win: 'You win. He smiles.', lose: 'He wins. You both laugh.', clock: 0 }
  ];
  var GL = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' }, clamp = function(x, a, b){ return x < a ? a : x > b ? b : x; };
  function create(o){
    var def = GAMES[o.i], E = o.E, AI = o.AI, I = o.images || {}; if (!def || !E || !AI) return null;
    var params = E.cleanParams(Object.assign({}, E.DEFAULTS, { timing: 'turns', clockMin: 99, increment: 0, qteTime: 0 })), R = params.radius || .34;
    var g = E.createGame({ params: params }); g.setup(); g.pieces.length = 0;
    POS[def.id].forEach(function(p){ g.add(p[0], p[1], clamp(p[2], R + .02, 8 - R - .02), clamp(p[3], R + .02, 8 - R - .02)); }); // the film's pieces, kept fully on the board g.pieces.forEach(function(p){ p.moved = def.id !== 'lesson'; }); g.st.running = true;
    var G = { def: def, game: g, over: false, won: false, clock: def.clock, sel: null, aim: null, think: 1, mind: { recent: [], idle: 0 }, t: 0, box: null, back: null };
    // the scene behind the board and the board itself, drawn once for each size (the backdrop files are already softened)
    function layer(W, H, x0, y0, s, px){ var key = W + 'x' + H; if (G.back && G.back.key === key) return G.back.c; if (!root.document) return null;
      var c = root.document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'), im = I.backdrop;
      if (im && im.width){ var k = Math.max(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); } else { x.fillStyle = '#2a2a33'; x.fillRect(0, 0, W, H); }
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = px * 1.5; x.shadowOffsetY = px * .4; if (I.board && I.board.width) x.drawImage(I.board, x0, y0, s, s); else { x.fillStyle = '#d8bf93'; x.fillRect(x0, y0, s, s); } x.restore();
      G.back = { key: key, c: c }; return c; }
    function dad(dt){ if (G.over || g.st.turn !== 'b' || g.st.phase !== 'aim' || g.anyMoving()) return; G.think -= dt; if (G.think > 0) return; G.think = .8 + Math.random() * .5;
      var r = AI.chooseBestTurnMove(E, g, 'b', def.level, G.mind); if (r && r.best) g.launch(r.best.p, r.best); else g.afterLaunch(); }
    function end(won, text){ if (G.over) return; G.over = true; G.won = won; G.msg = text || (won ? def.win : def.lose); G.sel = G.aim = null; if (o.onEnd) o.onEnd(won); }
    G.draw = function(c, W, H, dt){
      dt = Math.min(dt || 0, .05); G.t += dt;
      if (!G.over){ g.update(dt); dad(dt); if (def.clock && g.st.turn === 'w' && !g.anyMoving()){ G.clock -= dt; if (G.clock <= 0){ G.clock = 0; end(false, 'Your time ran out.'); } } if (g.st.over) end(g.st.over === 'w'); }
      else g.update(dt);
      var px = Math.round(clamp(Math.min(W * .024, H * .034), 15, 30)), s = Math.floor(Math.min(W * .92, H - px * 7.5)), x0 = Math.round((W - s) / 2), y0 = Math.round(H > W * 1.2 ? (H - s) / 2 : px * 3.4), u = s / 8; G.box = { x: x0, y: y0, s: s };
      c.setTransform(1, 0, 0, 1, 0, 0); var L = layer(W, H, x0, y0, s, px);
      if (L) c.drawImage(L, 0, 0); else { c.fillStyle = '#2a2a33'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8bf93'; c.fillRect(x0, y0, s, s); }
      if (G.aim && G.aim.pts && G.sel){ c.save(); c.strokeStyle = 'rgba(40,50,100,.6)'; c.lineWidth = Math.max(1.5, s / 220); c.setLineDash([s / 90, s / 120]); c.beginPath(); G.aim.pts.forEach(function(v, i){ var X = x0 + v[0] * u, Y = y0 + v[1] * u; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(x0 + G.aim.ex * u, y0 + G.aim.ey * u, R * u, 0, 7); c.stroke(); (G.aim.caps || []).forEach(function(q){ c.strokeStyle = 'rgba(170,40,40,.85)'; c.lineWidth = s / 160; c.beginPath(); c.arc(x0 + q.x * u, y0 + q.y * u, R * u * 1.18, 0, 7); c.stroke(); }); c.restore(); }
      g.pieces.forEach(function(p){ if (!p.alive) return; var X = x0 + p.x * u, Y = y0 + p.y * u, lift = (p.h || 0) * .3, r = R * u * (1 + lift * .25), w = p.side === 'w';
        c.save(); c.fillStyle = 'rgba(20,15,30,.28)'; c.beginPath(); c.ellipse(X + r * .15, Y + r * .2, r * 1.05, r * 1.05, 0, 0, 7); c.fill(); Y -= lift * u * .3;
        var gr = c.createRadialGradient(X - r * .35, Y - r * .4, r * .1, X, Y, r); if (w){ gr.addColorStop(0, '#fffaf0'); gr.addColorStop(.7, '#eee3cc'); gr.addColorStop(1, '#b9a785'); } else { gr.addColorStop(0, '#4a5585'); gr.addColorStop(.7, '#283158'); gr.addColorStop(1, '#161b35'); }
        c.fillStyle = gr; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.fillStyle = w ? '#3a3448' : '#e8dfc8'; c.font = Math.round(r * 1.25) + 'px "DejaVu Sans","Segoe UI Symbol","Apple Symbols",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(GL[p.type] || '', X, Y + r * .06);
        if (G.sel === p){ c.strokeStyle = 'rgba(255,250,235,.95)'; c.lineWidth = s / 200; c.beginPath(); c.arc(X, Y, r * 1.12, 0, 7); c.stroke(); } c.restore(); });
      var ink = function(text, y, size, italic){ c.save(); c.font = (italic ? 'italic ' : '') + Math.round(size) + 'px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif'; c.textAlign = 'center'; c.fillStyle = '#fffaf0'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = size * .5; c.fillText(text, W / 2, y); c.restore(); };
      ink(def.title, y0 - px * 1.1, px * 1.05, true); ink(G.over ? 'Continue the film when you are ready.' : g.st.turn === 'b' ? 'Your opponent is thinking.' : def.hint, y0 + s + px * 1.6, Math.max(13, px * .8));
      if (def.clock){ var tx = Math.floor(G.clock / 60) + ':' + ('0' + Math.floor(G.clock % 60)).slice(-2), side = W - x0 - s > px * 5; // beside the board when there is room, else under the hint
        c.save(); c.font = '600 ' + Math.round(px * 1.3) + 'px Geist,system-ui,sans-serif'; c.textAlign = side ? 'left' : 'center'; c.fillStyle = G.clock < 15 ? '#ffd2c4' : '#fffaf0'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = px * .6;
        c.fillText(tx, side ? x0 + s + px * 1.2 : W / 2, side ? y0 + s - px * .4 : y0 + s + px * 3.2); c.restore(); }
      if (G.over){ c.save(); var bw = Math.min(W * .8, px * 16), bh = px * 2.6; c.fillStyle = 'rgba(246,240,228,.94)'; c.beginPath(); if (c.roundRect) c.roundRect(W / 2 - bw / 2, y0 + s / 2 - bh / 2, bw, bh, bh / 2); else c.rect(W / 2 - bw / 2, y0 + s / 2 - bh / 2, bw, bh); c.fill();
        c.font = 'italic ' + Math.round(px * 1.15) + 'px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1f2440'; c.fillText(G.msg, W / 2, y0 + s / 2); c.restore(); }
    };
    function at(x, y){ var b = G.box; return b ? [(x - b.x) / b.s * 8, (y - b.y) / b.s * 8] : null; }
    G.down = function(x, y){ if (G.over || g.st.turn !== 'w' || g.st.phase !== 'aim' || g.anyMoving()) return false; var b = at(x, y); if (!b) return false; var best = null, bd = R * 1.6;
      g.pieces.forEach(function(p){ if (!p.alive || p.side !== 'w') return; var d = Math.hypot(p.x - b[0], p.y - b[1]); if (d < bd){ bd = d; best = p; } }); G.sel = best; G.aim = null; return !!best; };
    G.move = function(x, y){ if (!G.sel) return; var b = at(x, y); if (!b) return; var a = g.aimAt(G.sel, clamp(b[0], 0, 8), clamp(b[1], 0, 8)); G.aim = a && a.valid !== false && !g.launchError(G.sel, a) ? a : null; };
    G.up = function(x, y){ if (!G.sel) return false; G.move(x, y); var p = G.sel, a = G.aim; G.sel = G.aim = null; if (!a) return false; g.launch(p, a); return true; };
    return G;
  }
  root.SqWhyGame = { GAMES: GAMES, POS: POS, create: create };
  if (typeof module === 'object' && module.exports) module.exports = root.SqWhyGame;
})(typeof window !== 'undefined' ? window : globalThis);
