// site/intros.js: game-start intros sold in the Shop (need a Board Buddy perk to buy).
// Each intro is { id, name, dur, draw(ctx, k, env) } where k goes from 0 to 1.
// env.piece(type, x, y, sc, al) draws a piece at board coordinates (x, y) scaled by sc with opacity al.
// env.board(sc) draws the full board at the given scale.
// env.three is true in the 3D view; in that mode draw only effects, never env.piece or env.board.
// hh(a, b) is a deterministic hash in (0, 1) for reproducible randomness.
; (function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoIntros = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var hh = function (a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  var seg = function (k, a, b) { if (k <= a) return 0; if (k >= b) return 1; return (k - a) / (b - a); };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var back = function (t) { var c = 1.7; return t * t * ((c + 1) * t - c); };

  // helpers
  var byRow = function (env) {
    var r = env.pieces.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    return r;
  };

  // 1) Grand Curtain: velvet curtains part, a spotlight sweeps the stage, the pieces pop up row by row and bow
  var curtain = { id: 'curtain', name: 'Grand Curtain', dur: 3.2, draw: function (ctx, k, env) {
    var U = env.U, S = U * env.N, open = ease(seg(k, .12, .6));
    if (!env.three) {
      env.board(seg(k, .1, .3));
      byRow(env).forEach(function (q, i, all) {
        var t = seg(k, .32 + .4 * i / all.length, .42 + .4 * i / all.length);
        if (t > 0) env.piece(q.p, q.x, q.y - .25 * Math.sin(Math.PI * t) * (1 - t), .3 + .7 * back(t), Math.min(1, t * 3));
      });
    }
    // spotlight
    var sx = (4 + 2.6 * Math.sin(k * 7)) * U, sa = seg(k, .2, .35) * (1 - seg(k, .8, 1));
    if (sa > 0) {
      var g = ctx.createRadialGradient(sx, S * .62, U * .2, sx, S * .62, U * 2.6);
      g.addColorStop(0, 'rgba(255,240,200,' + .35 * sa + ')'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }
    // the two curtains, folded velvet, sliding apart
    var cw = S * .5 * (1 - open) + S * .04 * (1 - seg(k, .7, 1));
    for (var side = 0; side < 2; side++) {
      var x0 = side ? S - cw : 0;
      var cg = ctx.createLinearGradient(x0, 0, x0 + cw, 0);
      for (var f = 0; f <= 6; f++) cg.addColorStop(f / 6, f % 2 ? '#7a0f1c' : '#b3202e');
      ctx.fillStyle = cg; ctx.fillRect(x0, 0, cw, S);
      ctx.fillStyle = 'rgba(241,201,106,.85)'; ctx.fillRect(side ? x0 : x0 + cw - U * .06, 0, U * .06, S);
    }
    // the valance on top lifts away at the end
    var vy = -U * .9 * seg(k, .75, 1);
    ctx.fillStyle = '#8f1622'; ctx.fillRect(0, vy, S, U * .55);
    ctx.fillStyle = '#f1c96a';
    for (var t = 0; t < 16; t++) { ctx.beginPath(); ctx.arc((t + .5) * S / 16, vy + U * .55, U * .12, 0, Math.PI); ctx.fill(); }
    // the bow: sparkles as each row lands
    var sp = seg(k, .55, .9);
    if (sp > 0 && sp < 1) {
      ctx.fillStyle = 'rgba(255,226,160,' + (1 - sp) + ')';
      for (var s = 0; s < 24; s++) { var a = hh(s, 3) * 6.28, r = (1 + 3 * sp) * U * hh(s, 5); ctx.beginPath(); ctx.arc(4 * U + Math.cos(a) * r * 1.6, 4 * U + Math.sin(a) * r, U * .04, 0, 6.28); ctx.fill(); }
    }
  } };

  // 2) Meteor Drop: the pieces streak down from the sky one by one and land in a ring of sparks
  var meteor = { id: 'meteor', name: 'Meteor Drop', dur: 3.0, draw: function (ctx, k, env) {
    var U = env.U, S = U * env.N;
    var dark = 1 - seg(k, .75, 1);
    ctx.fillStyle = 'rgba(6,10,22,' + .55 * dark + ')'; ctx.fillRect(0, 0, S, S);
    if (!env.three) env.board(seg(k, .05, .4) * .9 + .1);
    // stars
    ctx.fillStyle = 'rgba(255,255,255,' + .8 * dark + ')';
    for (var s = 0; s < 30; s++) { ctx.beginPath(); ctx.arc(hh(s, 1) * S, hh(s, 2) * S, U * .025 * (1 + hh(s, 3)), 0, 6.28); ctx.fill(); }
    var list = env.pieces.slice().sort(function (a, b) { return hh(a.x, a.y) - hh(b.x, b.y); });
    list.forEach(function (q, i) {
      var t0 = .08 + .55 * i / list.length, t = seg(k, t0, t0 + .16), land = seg(k, t0 + .16, t0 + .36);
      if (t <= 0) return;
      var fromX = q.x + 3.2, fromY = q.y - 9, x = fromX + (q.x - fromX) * t * t, y = fromY + (q.y - fromY) * t * t;
      if (t < 1) { // the falling star: a fiery trail behind it
        var tg = ctx.createLinearGradient(x * U, y * U, (x + 1.4) * U, (y - 3.6) * U);
        tg.addColorStop(0, 'rgba(255,214,120,.95)'); tg.addColorStop(.3, 'rgba(255,120,40,.55)'); tg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.strokeStyle = tg; ctx.lineWidth = U * .22; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x * U, y * U); ctx.lineTo((x + 1.4) * U, (y - 3.6) * U); ctx.stroke();
        ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x * U, y * U, U * .2, 0, 6.28); ctx.fill();
        if (!env.three) env.piece(q.p, x, y, .7, .9);
      } else {
        if (!env.three) env.piece(q.p, q.x, q.y, 1 + .25 * Math.sin(Math.PI * land) * (1 - land), 1);
        if (land < 1) { // the impact: a shock ring and sparks
          ctx.strokeStyle = 'rgba(255,190,90,' + (1 - land) + ')'; ctx.lineWidth = U * .06 * (1 - land) + 1;
          ctx.beginPath(); ctx.arc(q.x * U, q.y * U, U * (.4 + 1.1 * land), 0, 6.28); ctx.stroke();
          ctx.fillStyle = 'rgba(255,226,160,' + (1 - land) + ')';
          for (var e = 0; e < 8; e++) { var a = e / 8 * 6.28 + hh(i, e), r = U * (.3 + 1.2 * land); ctx.beginPath(); ctx.arc(q.x * U + Math.cos(a) * r, q.y * U + Math.sin(a) * r * .6 - U * .5 * Math.sin(Math.PI * land), U * .045, 0, 6.28); ctx.fill(); }
        }
      }
    });
  } };

  // 3) Summoning Portal: a portal opens in the middle and the pieces spiral out to their spots
  var portal = { id: 'portal', name: 'Summoning Portal', dur: 3.0, draw: function (ctx, k, env) {
    var U = env.U, c = env.N / 2 * U, grow = ease(seg(k, 0, .22)) * (1 - ease(seg(k, .78, 1)));
    if (!env.three) env.board(seg(k, .15, .6));
    if (grow > 0) {
      var R = U * 1.6 * grow;
      var g = ctx.createRadialGradient(c, c, 0, c, c, R);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(120,90,255,.85)'); g.addColorStop(.75, 'rgba(47,211,180,.55)'); g.addColorStop(1, 'rgba(47,211,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, 6.28); ctx.fill();
      ctx.lineWidth = U * .05; ctx.lineCap = 'round';
      for (var a = 0; a < 6; a++) { // the swirl's arms
        ctx.strokeStyle = a % 2 ? 'rgba(241,201,106,.8)' : 'rgba(185,255,240,.8)';
        ctx.beginPath();
        for (var s = 0; s <= 20; s++) { var t = s / 20, th = a / 6 * 6.28 + k * 14 + t * 4, r = R * (.15 + .9 * t); s ? ctx.lineTo(c + Math.cos(th) * r, c + Math.sin(th) * r * .8) : ctx.moveTo(c + Math.cos(th) * r, c + Math.sin(th) * r * .8); }
        ctx.stroke();
      }
    }
    if (env.three) return;
    env.pieces.forEach(function (q, i) {
      var d = Math.hypot(q.x - 4, q.y - 4), t0 = .2 + .4 * (d / 5.7) + .05 * hh(i, 9), t = ease(seg(k, t0, t0 + .3));
      if (t <= 0) return;
      var a0 = Math.atan2(q.y - 4, q.x - 4), spin = (1 - t) * 2.4, r = d * t;
      env.piece(q.p, 4 + Math.cos(a0 - spin) * r, 4 + Math.sin(a0 - spin) * r, .3 + .7 * t, Math.min(1, t * 2));
    });
  } };

  // 4) Dino Stampede: a herd thunders across the board, and the pieces are left standing in the dust
  var HERD = [['k', 1.7, .0], ['r', 1.3, .35], ['q', 1.5, .12], ['n', 1.1, .5], ['b', 1.2, .25], ['p', .9, .6], ['k', 1.6, .42], ['n', 1.0, .18], ['r', 1.25, .65], ['p', .9, .3]];
  var stampede = { id: 'stampede', name: 'Dino Stampede', dur: 3.4, draw: function (ctx, k, env) {
    var U = env.U, S = U * env.N, run = seg(k, .05, .85), front = -3 + run * 18; // the herd's front, in board units
    if (!env.three) env.board(seg(k, .1, .5));
    // ground shake: a warm dusty tint while they pass
    ctx.fillStyle = 'rgba(120,90,50,' + .25 * Math.sin(Math.PI * run) + ')'; ctx.fillRect(0, 0, S, S);
    if (!env.three) env.pieces.forEach(function (q) {
      var t = seg(front - q.x - 1, 0, 1.2);
      if (t > 0) env.piece(q.p, q.x, q.y, .5 + .5 * back(t), t);
    });
    // dust behind the herd
    for (var d = 0; d < 40; d++) {
      var dx = front - 1 - hh(d, 1) * 5, dy = hh(d, 2) * 8, age = hh(d, 3);
      if (dx < -1 || dx > 9) continue;
      ctx.fillStyle = 'rgba(200,170,120,' + .35 * (1 - age) * (1 - seg(k, .8, 1)) + ')';
      ctx.beginPath(); ctx.arc(dx * U, dy * U, U * (.3 + .5 * age), 0, 6.28); ctx.fill();
    }
    // the herd, bobbing as it runs
    for (var h = 0; h < HERD.length; h++) {
      var it = HERD[h], x = front - it[2] * 4 - (h % 3) * .6, y = .9 + h * .72;
      if (x < -2 || x > 10) continue;
      var bob = Math.abs(Math.sin(k * 40 + h)) * .15;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x * U, (y + .45) * U, U * .55 * it[1], U * .1, 0, 0, 6.28); ctx.fill();
      if (env.dino) env.dino(ctx, it[0], x * U, (y - bob) * U, U * .62 * it[1], h % 2 ? '#5a3e22' : '#3f6a34');
    }
  } };

  // 5) Fireworks Finale: rockets rise from the bottom and burst into rings of sparks, revealing pieces
  var fireworks = { id: 'fireworks', name: 'Fireworks Finale', dur: 3.0, draw: function (ctx, k, env) {
    var U = env.U, S = U * env.N, n = 6, cols = ['#f0c25a', '#5cc2b4', '#e8a0bf'], bs = [];
    for (var i = 0; i < n; i++) bs.push({ x: 1 + hh(i, 1) * 6, y: .3 + hh(i, 3) * 2.5, c: cols[i % 3], t: .22 + hh(i, 5) * .2 + hh(i, 7) * .08 });
    if (!env.three) {
      var dark = 1 - seg(k, .05, .35);
      ctx.fillStyle = 'rgba(6,10,22,' + dark + ')'; ctx.fillRect(0, 0, S, S);
      env.board(1 - seg(k, .2, .5) * .4);
      for (var h = 0; h < env.pieces.length; h++) {
        var p = env.pieces[h], bk = 1, bd = 999;
        for (var i = 0; i < n; i++) { var d = Math.hypot(p.x - bs[i].x, p.y - bs[i].y); if (d < bd) { bd = d; bk = bs[i].t; } }
        bk = Math.min(bk, .78);
        var rv = seg(k, bk, .85), sc = .4 + .6 * rv;
        env.piece(p.p, p.x, p.y, sc, Math.min(1, rv * 3));
      }
    }
    ctx.globalAlpha = 1;
    for (var i = 0; i < n; i++) {
      var b = bs[i], rr = seg(k, 0, b.t), rb = seg(k, b.t, b.t + .35);
      if (rr > 0 && rr < 1) {
        var ry = S - (S - b.y * U) * (1 - rr);
        ctx.fillStyle = '#f7e8c8'; ctx.globalAlpha = .7 * (1 - rr);
        ctx.beginPath(); ctx.arc(b.x * U, ry, 2.5, 0, 6.28); ctx.fill();
        ctx.beginPath(); ctx.arc(b.x * U, ry, U * .04 * (1 - rr), 0, 6.28); ctx.fillStyle = 'rgba(255,200,80,.3)'; ctx.fill();
      }
      if (rb > 0 && rb < 1) {
        var rs = rb * 4.5 * U;
        for (var j = 0; j < 22; j++) { var ang = j / 22 * 6.28 + hh(j, i) * .3, r = rs * (.6 + hh(j, i + 50) * .4);
          ctx.fillStyle = b.c; ctx.globalAlpha = (1 - rb) * .9;
          ctx.beginPath(); ctx.arc(b.x * U + Math.cos(ang) * r, b.y * U + Math.sin(ang) * r, 2 * (1 - rb) + .5, 0, 6.28); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  } };

  var INTROS = [curtain, meteor, portal, stampede, fireworks];

  // map
  var introMap = {}; INTROS.forEach(function (v) { introMap[v.id] = v; });

  return { INTROS: INTROS, introMap: introMap };
});
