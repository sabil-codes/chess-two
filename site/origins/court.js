// site/origins/court.js: the moment in "Without End" when you are the king. Anant has just said "Wherever you stop", and the film
// stops on his board in the court: you play his game, the real Squareless rules (engine/engine.js, untouched) against Anant
// (engine/ai.js). Halfway through, the king loses his temper and sweeps the men off the table, and the film goes on with
// "It is too complicated." Drawn with the film's own tools on its own pictures: court2_empty (the board without its men) and
// one picture of every man (courtmen_kw ... courtmen_pb), put wherever the game has them, in the perspective of the picture.
// window.SqOriginsCourt = { AT: second of the film it starts at, create({ film, images, places, E, AI, onEnd }) -> game }
// game: { draw(ctx, W, H, dt), down(x, y), move(x, y), up(x, y), skip(), state, moves }  (x, y in canvas pixels)
;(function(root){
  'use strict';
  var AT = 98.6, MOVES = 3, IDLE = 30, NAMES = { k: 'king', q: 'counsellor', r: 'chariot', b: 'elephant', n: 'horse', p: 'foot soldier' };
  var clamp = function(x, a, b){ return x < a ? a : x > b ? b : x; }, S = function(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  // the board on the picture: a square seen in perspective. c: corners [x, y, z] as parts of the picture, far left, far right, near right, near left
  function plane(c){
    var x0 = c[0][0], y0 = c[0][1], x1 = c[1][0], y1 = c[1][1], x2 = c[2][0], y2 = c[2][1], x3 = c[3][0], y3 = c[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
    var g = den ? (dx3 * dy2 - dx2 * dy3) / den : 0, h = den ? (dx1 * dy3 - dx3 * dy1) / den : 0;
    var m = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
    // the inverse, for a finger on the picture
    var A = m, det = A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]);
    var iv = [A[4] * A[8] - A[5] * A[7], A[2] * A[7] - A[1] * A[8], A[1] * A[5] - A[2] * A[4], A[5] * A[6] - A[3] * A[8], A[0] * A[8] - A[2] * A[6], A[2] * A[3] - A[0] * A[5], A[3] * A[7] - A[4] * A[6], A[1] * A[6] - A[0] * A[7], A[0] * A[4] - A[1] * A[3]].map(function(v){ return v / det; });
    return {
      // engine x, y (0-8; Black far, White near) -> [x, y on the picture, how far from the camera]
      to: function(x, y){ var u = x / 8, v = y / 8, w = m[6] * u + m[7] * v + 1; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w, c[0][2] * w]; },
      from: function(px, py){ var w = iv[6] * px + iv[7] * py + iv[8]; return [8 * (iv[0] * px + iv[1] * py + iv[2]) / w, 8 * (iv[3] * px + iv[4] * py + iv[5]) / w]; }
    };
  }
  function create(o){
    var F = o.film, I = o.images, P = o.places || {}, E = o.E, AI = o.AI, B = P.court2 && P.court2.board, MEN = P.courtmen && P.courtmen.men;
    if (!F || !E || !AI || !B || !MEN || !I.court2_empty) return null;
    var pl = plane(B), g = E.createGame({ params: E.cleanParams(Object.assign({}, E.DEFAULTS, { timing: 'turns', clockMin: 30, increment: 0, qteTime: 0 })) });
    g.setup(); g.st.running = true;
    var G = { state: 'in', moves: 0, t: 0, idle: 0, sel: null, aim: null, think: 1.4, mind: { recent: [], idle: 0 }, fly: [], q: null };
    function view(W, H){ return F.place('court2_empty', W, H, { x: .5, y: .535, z: W < H ? 1.25 : 1.85, see: .34 }); }
    // one man, standing where the game has him: the picture of him in the middle of the board, moved and scaled to his place
    function man(c, q, p, x, y, lift, a, tilt){
      var im = I['courtmen_' + p.type + p.side]; if (!im || a <= .003) return; var s = pl.to(x, y), k = MEN.at[2] / s[2], b = MEN.box, X = q.x + s[0] * q.w, Y = q.y + s[1] * q.h - (lift || 0) * q.h;
      c.save(); c.globalAlpha = clamp(a, 0, 1); c.translate(X, Y); if (tilt) c.rotate(tilt); c.drawImage(im, (b[0] - MEN.at[0]) * k * q.w, (b[1] - MEN.at[1]) * k * q.h, (b[2] - b[0]) * k * q.w, (b[3] - b[1]) * k * q.h); c.restore();
    }
    function onBoard(c, q, x, y){ var s = pl.to(x, y); return [q.x + s[0] * q.w, q.y + s[1] * q.h, s[2]]; }
    function words(c, W, H, text, a){ if (a <= .01) return; var px = Math.round(clamp(Math.min(W * .021, H * .034), 15, 30)); c.save(); c.globalAlpha = a; c.font = 'italic ' + px + 'px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif'; c.textAlign = 'center'; c.fillStyle = '#f1ead9'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = px; c.fillText(text, W / 2, Math.max(px * 2.2, H * .09)); c.restore(); }
    function anant(dt){
      if (g.st.turn !== 'b' || g.st.phase !== 'aim' || g.anyMoving()) return; G.think -= dt; if (G.think > 0) return; G.think = 1.1 + Math.random() * .6;
      var r = AI.chooseBestTurnMove(E, g, 'b', 'easy', G.mind); if (r && r.best) g.launch(r.best.p, r.best); else g.afterLaunch();
    }
    // the king has had enough: every man leaves the table at once
    function crash(){
      if (G.state === 'crash' || G.state === 'out') return; G.state = 'crash'; G.t = 0; G.sel = G.aim = null;
      g.pieces.forEach(function(p, i){ if (!p.alive) return; var dx = p.x - 4 + (Math.sin(i * 12.9) * .3), dy = p.y - 4.6 + (Math.cos(i * 7.7) * .3), L = Math.hypot(dx, dy) || 1, v = 4 + 3 * Math.abs(Math.sin(i * 3.1)); G.fly.push({ p: p, x: p.x, y: p.y, vx: dx / L * v + (p.x - 4) * .6, vy: dy / L * v - 1.5, h: 0, vh: .10 + .06 * Math.abs(Math.cos(i * 5.3)), r: 0, vr: (Math.sin(i * 9.1) > 0 ? 1 : -1) * (3 + 4 * Math.abs(Math.sin(i))), d: .04 * (i % 7) }); });
    }
    function step(dt){
      G.t += dt;
      if (G.state === 'in'){ if (G.t > 1.2){ G.state = 'play'; G.t = 0; } return; }
      if (G.state === 'play'){
        g.update(Math.min(dt, .05)); anant(dt); G.idle += dt;
        var back = g.st.turn === 'w' && g.st.phase === 'aim' && !g.anyMoving();
        if (g.st.over || G.idle > IDLE || G.moves >= MOVES && back) crash();
        return;
      }
      if (G.state === 'crash'){
        G.fly.forEach(function(f){ var u = G.t - f.d; if (u <= 0) return; f.x += f.vx * dt; f.y += f.vy * dt; f.vh -= .5 * dt; f.h = Math.max(-.4, f.h + f.vh * dt); f.r += f.vr * dt; });
        if (G.t > 2.6){ G.state = 'out'; if (o.onEnd) o.onEnd(); }
      }
    }
    G.draw = function(c, W, H, dt){
      step(dt || 0); var q = G.q = view(W, H), sh = G.state === 'crash' ? (1 - S(0, .9, G.t)) * Math.min(W, H) * .012 : 0;
      c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); if (sh) c.translate(Math.sin(G.t * 61) * sh, Math.cos(G.t * 47) * sh * .6);
      F.pic(c, 'court2_empty', q);
      var list = G.state === 'crash' ? G.fly.map(function(f){ return [f.p, f.x, f.y, f.h, 1 - S(1.0, 2.2, G.t - f.d), f.r]; }) : g.pieces.filter(function(p){ return p.alive; }).map(function(p){ return [p, p.x, p.y, (p.h || 0) * .02, 1, 0]; });
      list.sort(function(a, b){ return a[2] - b[2]; });
      if (G.sel && G.state === 'play'){ var s0 = onBoard(c, q, G.sel.x, G.sel.y); F.glow(c, s0[0], s0[1], q.w * .03, '255,200,120', .45, .45); }
      if (G.aim && G.aim.pts && G.state === 'play'){ c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,214,160,.62)'; c.lineWidth = Math.max(1.5, q.w * .0026); c.setLineDash([q.w * .006, q.w * .006]); c.beginPath(); G.aim.pts.forEach(function(v, i){ var s = onBoard(c, q, v[0], v[1]); if (i) c.lineTo(s[0], s[1]); else c.moveTo(s[0], s[1]); }); c.stroke(); c.restore(); }
      list.forEach(function(e){ man(c, q, e[0], e[1], e[2], e[3], e[4], e[5]); });
      F.motes(c, W, H, G.t + 9, 18, '255,220,170', .25); F.edges(c, W, H, q); c.restore();
      if (!G.moves && G.state !== 'crash') words(c, W, H, 'You are the king. Drag one of your men and let go to throw it.', G.state === 'in' ? S(0, 1.2, G.t) : 1);
      F.vignette(c, W, H, .46); if (G.state === 'in') F.wash(c, W, H, '0,0,0', 1 - S(0, .8, G.t)); if (G.state === 'crash') F.wash(c, W, H, '0,0,0', S(1.9, 2.6, G.t));
    };
    function at(x, y){ var q = G.q; if (!q) return null; return pl.from((x - q.x) / q.w, (y - q.y) / q.h); }
    G.down = function(x, y){ if (G.state !== 'play' || g.st.turn !== 'w' || g.st.phase !== 'aim' || g.anyMoving()) return false; var b = at(x, y); if (!b) return false; var best = null, bd = .75;
      g.pieces.forEach(function(p){ if (!p.alive || p.side !== 'w') return; var d = Math.hypot(p.x - b[0], p.y - b[1]); if (d < bd){ bd = d; best = p; } }); G.sel = best; G.aim = null; G.idle = 0; return !!best; };
    G.move = function(x, y){ if (!G.sel) return; var b = at(x, y); if (!b) return; var a = g.aimAt(G.sel, clamp(b[0], 0, 8), clamp(b[1], 0, 8)); G.aim = a && a.valid !== false && !g.launchError(G.sel, a) ? a : null; };
    G.up = function(x, y){ if (!G.sel) return false; G.move(x, y); var p = G.sel, a = G.aim; G.sel = G.aim = null; if (!a) return false; g.launch(p, a); G.moves++; G.idle = 0; return true; };
    G.skip = crash; G.game = g; G.names = NAMES;
    return G;
  }
  root.SqOriginsCourt = { AT: AT, MOVES: MOVES, create: create, plane: plane };
  if (typeof module === 'object' && module.exports) module.exports = root.SqOriginsCourt;
})(typeof window !== 'undefined' ? window : globalThis);
