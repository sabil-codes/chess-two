// site/intros.js: game-start intros, the animations bought in the Shop (site/perks.js, kind 'intro').
// When a game starts, the equipped intro plays over the board and ends on the player's own board and kit.
// UMD: window.ChessTwoIntros in a browser, module.exports in Node. Canvas 2D only; it never changes the game.
//
// Each intro: { id, name, dur (seconds), draw(ctx, k, env) } with k running 0 -> 1. The page sets up env:
//   env.U          pixels per board unit; the board is N x N units, drawn with (0, 0) at the top left of the screen
//   env.N          8
//   env.pieces     [{p, x, y}]: the live pieces and where they stand on the screen, in board units (already flipped)
//   env.piece(p, x, y, scale, alpha)   draws piece p with the player's own kit at screen board units (x, y)
//   env.board(alpha)                   draws the player's board (the finished field) under everything
//   env.three      true in the 3D view: draw only effects there, the 3D board raises its own pieces
//   env.dino(ctx, type, x, y, size, color)   a dinosaur silhouette (from kits.js), facing right
// An intro must end (k = 1) showing the board and every piece in place, so the hand-off to play is seamless.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoIntros = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  var seg = function(k, a, b){ return clamp((k - a) / (b - a), 0, 1); };
  var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var back = function(t){ var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }; // overshoot
  var hh = function(a, b){ var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

  // order pieces from the player's side of the board (the bottom of the screen) to the far side
  function byRow(env){ return env.pieces.slice().sort(function(a, b){ return b.y - a.y || a.x - b.x; }); }

  // 1) Grand Curtain: velvet curtains part, a spotlight sweeps the stage, the pieces pop up row by row and bow
  var curtain = { id: 'curtain', name: 'Grand Curtain', dur: 3.2, draw: function(ctx, k, env){
    var U = env.U, S = U * env.N, open = ease(seg(k, .12, .6));
    if (!env.three){
      env.board(seg(k, .1, .3));
      byRow(env).forEach(function(q, i, all){
        var t = seg(k, .32 + .4 * i / all.length, .42 + .4 * i / all.length);
        if (t > 0) env.piece(q.p, q.x, q.y - .25 * Math.sin(Math.PI * t) * (1 - t), .3 + .7 * back(t), Math.min(1, t * 3));
      });
    }
    // spotlight
    var sx = (4 + 2.6 * Math.sin(k * 7)) * U, sa = seg(k, .2, .35) * (1 - seg(k, .8, 1));
    if (sa > 0){
      var g = ctx.createRadialGradient(sx, S * .62, U * .2, sx, S * .62, U * 2.6);
      g.addColorStop(0, 'rgba(255,240,200,' + .35 * sa + ')'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }
    // the two curtains, folded velvet, sliding apart
    var cw = S * .5 * (1 - open) + S * .04 * (1 - seg(k, .7, 1));
    for (var side = 0; side < 2; side++){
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
    for (var t = 0; t < 16; t++){ ctx.beginPath(); ctx.arc((t + .5) * S / 16, vy + U * .55, U * .12, 0, Math.PI); ctx.fill(); }
    // the bow: sparkles as each row lands
    var sp = seg(k, .55, .9);
    if (sp > 0 && sp < 1){
      ctx.fillStyle = 'rgba(255,226,160,' + (1 - sp) + ')';
      for (var s = 0; s < 24; s++){ var a = hh(s, 3) * 6.28, r = (1 + 3 * sp) * U * hh(s, 5); ctx.beginPath(); ctx.arc(4 * U + Math.cos(a) * r * 1.6, 4 * U + Math.sin(a) * r, U * .04, 0, 6.28); ctx.fill(); }
    }
  } };

  // 2) Meteor Drop: the pieces streak down from the sky one by one and land in a ring of sparks
  var meteor = { id: 'meteor', name: 'Meteor Drop', dur: 3.0, draw: function(ctx, k, env){
    var U = env.U, S = U * env.N;
    var dark = 1 - seg(k, .75, 1);
    ctx.fillStyle = 'rgba(6,10,22,' + .55 * dark + ')'; ctx.fillRect(0, 0, S, S);
    if (!env.three) env.board(seg(k, .05, .4) * .9 + .1);
    // stars
    ctx.fillStyle = 'rgba(255,255,255,' + .8 * dark + ')';
    for (var s = 0; s < 30; s++){ ctx.beginPath(); ctx.arc(hh(s, 1) * S, hh(s, 2) * S, U * .025 * (1 + hh(s, 3)), 0, 6.28); ctx.fill(); }
    var list = env.pieces.slice().sort(function(a, b){ return hh(a.x, a.y) - hh(b.x, b.y); });
    list.forEach(function(q, i){
      var t0 = .08 + .55 * i / list.length, t = seg(k, t0, t0 + .16), land = seg(k, t0 + .16, t0 + .36);
      if (t <= 0) return;
      var fromX = q.x + 3.2, fromY = q.y - 9, x = fromX + (q.x - fromX) * t * t, y = fromY + (q.y - fromY) * t * t;
      if (t < 1){ // the falling star: a fiery trail behind it
        var tg = ctx.createLinearGradient(x * U, y * U, (x + 1.4) * U, (y - 3.6) * U);
        tg.addColorStop(0, 'rgba(255,214,120,.95)'); tg.addColorStop(.3, 'rgba(255,120,40,.55)'); tg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.strokeStyle = tg; ctx.lineWidth = U * .22; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x * U, y * U); ctx.lineTo((x + 1.4) * U, (y - 3.6) * U); ctx.stroke();
        ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x * U, y * U, U * .2, 0, 6.28); ctx.fill();
        if (!env.three) env.piece(q.p, x, y, .7, .9);
      } else {
        if (!env.three) env.piece(q.p, q.x, q.y, 1 + .25 * Math.sin(Math.PI * land) * (1 - land), 1);
        if (land < 1){ // the impact: a shock ring and sparks
          ctx.strokeStyle = 'rgba(255,190,90,' + (1 - land) + ')'; ctx.lineWidth = U * .06 * (1 - land) + 1;
          ctx.beginPath(); ctx.arc(q.x * U, q.y * U, U * (.4 + 1.1 * land), 0, 6.28); ctx.stroke();
          ctx.fillStyle = 'rgba(255,226,160,' + (1 - land) + ')';
          for (var e = 0; e < 8; e++){ var a = e / 8 * 6.28 + hh(i, e), r = U * (.3 + 1.2 * land); ctx.beginPath(); ctx.arc(q.x * U + Math.cos(a) * r, q.y * U + Math.sin(a) * r * .6 - U * .5 * Math.sin(Math.PI * land), U * .045, 0, 6.28); ctx.fill(); }
        }
      }
    });
  } };

  // 3) Summoning Portal: a portal opens in the middle and the pieces spiral out to their spots
  var portal = { id: 'portal', name: 'Summoning Portal', dur: 3.0, draw: function(ctx, k, env){
    var U = env.U, c = env.N / 2 * U, grow = ease(seg(k, 0, .22)) * (1 - ease(seg(k, .78, 1)));
    if (!env.three) env.board(seg(k, .15, .6));
    if (grow > 0){
      var R = U * 1.6 * grow;
      var g = ctx.createRadialGradient(c, c, 0, c, c, R);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(120,90,255,.85)'); g.addColorStop(.75, 'rgba(47,211,180,.55)'); g.addColorStop(1, 'rgba(47,211,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, 6.28); ctx.fill();
      ctx.lineWidth = U * .05; ctx.lineCap = 'round';
      for (var a = 0; a < 6; a++){ // the swirl's arms
        ctx.strokeStyle = a % 2 ? 'rgba(241,201,106,.8)' : 'rgba(185,255,240,.8)';
        ctx.beginPath();
        for (var s = 0; s <= 20; s++){ var t = s / 20, th = a / 6 * 6.28 + k * 14 + t * 4, r = R * (.15 + .9 * t); s ? ctx.lineTo(c + Math.cos(th) * r, c + Math.sin(th) * r * .8) : ctx.moveTo(c + Math.cos(th) * r, c + Math.sin(th) * r * .8); }
        ctx.stroke();
      }
    }
    if (env.three) return;
    env.pieces.forEach(function(q, i){
      var d = Math.hypot(q.x - 4, q.y - 4), t0 = .2 + .4 * (d / 5.7) + .05 * hh(i, 9), t = ease(seg(k, t0, t0 + .3));
      if (t <= 0) return;
      var a0 = Math.atan2(q.y - 4, q.x - 4), spin = (1 - t) * 2.4, r = d * t;
      env.piece(q.p, 4 + Math.cos(a0 - spin) * r, 4 + Math.sin(a0 - spin) * r, .3 + .7 * t, Math.min(1, t * 2));
    });
  } };

  // 4) Dino Stampede: a herd thunders across the board, and the pieces are left standing in the dust
  var HERD = [['k', 1.7, .0], ['r', 1.3, .35], ['q', 1.5, .12], ['n', 1.1, .5], ['b', 1.2, .25], ['p', .9, .6], ['k', 1.6, .42], ['n', 1.0, .18], ['r', 1.25, .65], ['p', .9, .3]];
  var stampede = { id: 'stampede', name: 'Dino Stampede', dur: 3.4, draw: function(ctx, k, env){
    var U = env.U, S = U * env.N, run = seg(k, .05, .85), front = -3 + run * 18; // the herd's front, in board units
    if (!env.three) env.board(seg(k, .1, .5));
    // ground shake: a warm dusty tint while they pass
    ctx.fillStyle = 'rgba(120,90,50,' + .25 * Math.sin(Math.PI * run) + ')'; ctx.fillRect(0, 0, S, S);
    if (!env.three) env.pieces.forEach(function(q){
      var t = seg(front - q.x - 1, 0, 1.2);
      if (t > 0) env.piece(q.p, q.x, q.y, .5 + .5 * back(t), t);
    });
    // dust behind the herd
    for (var d = 0; d < 40; d++){
      var dx = front - 1 - hh(d, 1) * 5, dy = hh(d, 2) * 8, age = hh(d, 3);
      if (dx < -1 || dx > 9) continue;
      ctx.fillStyle = 'rgba(200,170,120,' + .35 * (1 - age) * (1 - seg(k, .8, 1)) + ')';
      ctx.beginPath(); ctx.arc(dx * U, dy * U, U * (.3 + .5 * age), 0, 6.28); ctx.fill();
    }
    // the herd, bobbing as it runs
    for (var h = 0; h < HERD.length; h++){
      var it = HERD[h], x = front - it[2] * 4 - (h % 3) * .6, y = .9 + h * .72;
      if (x < -2 || x > 10) continue;
      var bob = Math.abs(Math.sin(k * 40 + h)) * .15;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x * U, (y + .45) * U, U * .55 * it[1], U * .1, 0, 0, 6.28); ctx.fill();
      if (env.dino) env.dino(ctx, it[0], x * U, (y - bob) * U, U * .62 * it[1], h % 2 ? '#5a3e22' : '#3f6a34');
    }
  } };

  var INTROS = [curtain, meteor, portal, stampede];
  var map = {};
  INTROS.forEach(function(i){ map[i.id] = i; });
  return { INTROS: INTROS, map: map, ease: ease, seg: seg };
});
