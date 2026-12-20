// site/intros.js: game-start intros sold in the Shop (need a Board Buddy perk to buy).
// Each intro is { id, name, dur, draw(ctx, k, env) } where k goes from 0 to 1.
// env.piece(type, x, y, sc, al) draws a piece at board coordinates (x, y) scaled by sc with opacity al.
// env.board(sc) draws the full board at the given scale.
// env.three is true in the 3D view; in that mode draw only fireworks FX, never env.piece or env.board.
// hh(a, b) is a deterministic hash in (0, 1) for reproducible randomness.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoIntros = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var hh = function(a, b){ var x = Math.sin(a*127.1+b*311.7)*43758.5453; return x-Math.floor(x); };
  var seg = function(k, a, b){ if (k <= a) return 0; if (k >= b) return 1; return (k-a)/(b-a); };
  var PW = [{t:'k',x:3.5,y:7.5},{t:'q',x:3.5,y:6.5},{t:'r',x:0.5,y:7.5},{t:'r',x:7.5,y:7.5},
    {t:'b',x:2.5,y:7.5},{t:'b',x:5.5,y:7.5},{t:'n',x:1.5,y:7.5},{t:'n',x:6.5,y:7.5},
    {t:'p',x:0.5,y:6.5},{t:'p',x:1.5,y:6.5},{t:'p',x:2.5,y:6.5},{t:'p',x:3.5,y:6.5},
    {t:'p',x:4.5,y:6.5},{t:'p',x:5.5,y:6.5},{t:'p',x:6.5,y:6.5},{t:'p',x:7.5,y:6.5}];
  var INTROS = [
    { id: 'stampede', name: 'Dino Stampede', dur: 3.2,
      draw: function(ctx, k, env){
        ctx.fillStyle = '#1a160e'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        for (var i = 0; i < 8; i++){ var x = hh(i,1)*ctx.canvas.width, y = ctx.canvas.height,
            s = seg(k, 0, .6), dx = (i-3.5)*40, dy = -300, fx = x+dx*s, fy = y+dy*s,
            a = Math.min(1, s); ctx.fillStyle = '#8a7248'; ctx.globalAlpha = a;
          ctx.beginPath(); ctx.arc(fx, fy, 12, 0, Math.PI*2); ctx.fill(); }
        if (!env.three){ env.board(1);
          for (var i = 0; i < PW.length; i++){ var p = PW[i], rv = seg(k, .2, .85), sc = .4+.6*rv;
            env.piece(p.t, p.x, p.y, sc, 1); } } } },
    { id: 'fireworks', name: 'Fireworks Finale', dur: 3.0,
      draw: function(ctx, k, env){
        ctx.fillStyle = '#0a0c10'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        var n = 6, cols = ['#f0c25a','#5cc2b4','#e8a0bf'], bs = [];
        for (var i = 0; i < n; i++) bs.push({x:1+hh(i,1)*6,y:2+hh(i,3)*4,c:cols[i%3],t:.22+hh(i,5)*.32+hh(i,7)*.1});
        for (var i = 0; i < n; i++){ var b = bs[i], rr = seg(k,0,b.t), rb = seg(k,b.t,b.t+.04);
          if (rr < 1){ ctx.fillStyle='#f7e8c8'; ctx.globalAlpha=(1-rr)*.5;
            ctx.beginPath(); ctx.arc(b.x,(1-rr)*8,2.5,0,Math.PI*2); ctx.fill();
            if (rr > 0){ ctx.strokeStyle='#f0c25a'; ctx.globalAlpha=(1-rr)*.2;
              ctx.beginPath(); ctx.moveTo(b.x,(1-rr)*8); ctx.lineTo(b.x,8); ctx.stroke(); } }
          if (rb > 0 && rb < 1){ var rs = rb*60;
            for (var j = 0; j < 16; j++){ var a = j/16*Math.PI*2, r = rs*(.7+hh(j,i)*.3);
              ctx.fillStyle=b.c; ctx.globalAlpha=(1-rb)*.85; ctx.beginPath();
              ctx.arc(b.x+Math.cos(a)*r, b.y+Math.sin(a)*r, 1.8*(1-rb), 0, Math.PI*2); ctx.fill(); } } }
        ctx.globalAlpha = 1; if (env.three) return;
        env.board(1);
        for (var h = 0; h < PW.length; h++){ var p = PW[h], bk = .999, bd = 999;
          for (var i = 0; i < n; i++){ var d = Math.hypot(p.x-bs[i].x, p.y-bs[i].y);
            if (d < bd){ bd = d; bk = bs[i].t; } }
          var rv = seg(k, bk, .85), sc = .4+.6*rv, al = Math.min(1, rv*3);
          env.piece(p.t, p.x, p.y, sc, al); } } },
  ];
  var introMap = {}; INTROS.forEach(function(v){ introMap[v.id] = v; });
  return { INTROS: INTROS, introMap: introMap };
});
