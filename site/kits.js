// site/kits.js – Procedural piece kits for Chess Two.
// UMD: window.ChessTwoKits in browser, module.exports in Node.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define(factory);
  } else {
    root.ChessTwoKits = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : global, function(){
  'use strict';

  // ---- glyph map for procedural overlays ----
  var GL = { p: '\u265F', n: '\u265E', b: '\u265D', r: '\u265C', q: '\u265B', k: '\u265A' };

  // ---- helper: draw a subtle vector glyph overlay ----
  function drawGlyph(ctx, type, side, x, y, r){
    ctx.save();
    ctx.translate(x, y);
    ctx.font = 'bold ' + Math.round(r * 1.3) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = side === 'w' ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.85)';
    ctx.fillText(GL[type] || GL.p, 0, 1);
    ctx.restore();
  }

  // ---- KITS ----

  // 1) classic – Alabaster & Obsidian brass-rimmed discs
  var classic = {
    id: 'classic',
    name: 'Classic Brass',
    price: 0,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var W = p.side === 'w';
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(x, y + r * .65, r * .7, r * .18, 0, 0, Math.PI * 2); ctx.fill();
      // body
      var g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, r);
      if (W){ g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d1bb'); }
      else   { g.addColorStop(0, '#4a4038'); g.addColorStop(1, '#1c1814'); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      // brass rim
      ctx.strokeStyle = 'rgba(181,134,31,.65)';
      ctx.lineWidth = Math.max(1, r * .05);
      ctx.beginPath(); ctx.arc(x, y, r - r * .02, 0, Math.PI * 2); ctx.stroke();
      // glyph
      drawGlyph(ctx, p.type, p.side, x, y, r);
    }
  };

  // 2) neon_grid – Neon Cyberpunk
  var neon_grid = {
    id: 'neon_grid',
    name: 'Neon Grid',
    price: 300,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var col = p.side === 'w' ? '#ff00ff' : '#00ffff';
      var colDim = p.side === 'w' ? 'rgba(255,0,255,.15)' : 'rgba(0,255,255,.15)';
      var colBr = p.side === 'w' ? 'rgba(255,0,255,.45)' : 'rgba(0,255,255,.45)';
      // dark core
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = r * .35;
      var gc = ctx.createRadialGradient(x, y, 0, x, y, r);
      gc.addColorStop(0, '#1a1020'); gc.addColorStop(1, '#0a080e');
      ctx.fillStyle = gc;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // outer circuit ring
      ctx.strokeStyle = colDim;
      ctx.lineWidth = Math.max(1, r * .08);
      ctx.beginPath(); ctx.arc(x, y, r * .82, 0, Math.PI * 2); ctx.stroke();
      // inner ring
      ctx.strokeStyle = colBr;
      ctx.lineWidth = Math.max(.8, r * .04);
      ctx.beginPath(); ctx.arc(x, y, r * .55, 0, Math.PI * 2); ctx.stroke();
      // tiny circuit nodes
      var nodes = [[.7,.5],[-.6,.6],[.3,-.75],[-.5,-.45]];
      ctx.fillStyle = col;
      for (var i = 0; i < nodes.length; i++){
        ctx.beginPath(); ctx.arc(x + nodes[i][0]*r*.55, y + nodes[i][1]*r*.55, Math.max(1.2, r*.045), 0, Math.PI*2); ctx.fill();
      }
      // glyph
      ctx.shadowColor = col; ctx.shadowBlur = r * .18;
      ctx.fillStyle = col;
      ctx.restore();
      drawGlyph(ctx, p.type, p.side, x, y, r);
      ctx.shadowBlur = 0;
      // selection rim
      if (opts && opts.highlight){
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1.5, r * .07);
        ctx.beginPath(); ctx.arc(x, y, r + r * .06, 0, Math.PI * 2); ctx.stroke();
      }
    }
  };

  // 3) stained_glass – Cathedral Stained Glass
  var stained_glass = {
    id: 'stained_glass',
    name: 'Stained Glass',
    price: 450,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var W = p.side === 'w';
      var jewelW = ['#c41e3a','#e8943a','#2e8b57','#4169e1','#9b59b6','#f1c40f'];
      var jewelB = ['#8b0000','#b8860b','#006400','#191970','#4b0082','#b22222'];
      var jewels = W ? jewelW : jewelB;
      var segments = 6;
      // dark lead outline
      ctx.strokeStyle = '#2c2c2c';
      ctx.lineWidth = Math.max(1.5, r * .06);
      // draw mosaic segments
      for (var i = 0; i < segments; i++){
        var a0 = (i / segments) * Math.PI * 2 - Math.PI / 2;
        var a1 = ((i + 1) / segments) * Math.PI * 2 - Math.PI / 2;
        var cx = (a0 + a1) / 2;
        var rSeg = r * .95;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a0) * rSeg, y + Math.sin(a0) * rSeg);
        ctx.arc(x, y, rSeg, a0, a1);
        ctx.closePath();
        // jewel with slight gradient for depth
        var midX = x + Math.cos(cx) * r * .5;
        var midY = y + Math.sin(cx) * r * .5;
        var g = ctx.createRadialGradient(midX, midY, 0, x, y, r);
        g.addColorStop(0, jewels[i % jewels.length]);
        g.addColorStop(1, jewels[(i + 2) % jewels.length]);
        ctx.fillStyle = g;
        ctx.fill();
      }
      // lead filigree rim
      ctx.strokeStyle = '#2c2c2c';
      ctx.lineWidth = Math.max(2, r * .07);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      // inner lead lines (cross)
      ctx.strokeStyle = '#2c2c2c';
      ctx.lineWidth = Math.max(1, r * .04);
      ctx.beginPath(); ctx.moveTo(x - r*.7, y); ctx.lineTo(x + r*.7, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - r*.7); ctx.lineTo(x, y + r*.7); ctx.stroke();
      // glyph (light)
      drawGlyph(ctx, p.type, p.side, x, y, r);
    }
  };

  // 4) clockwork – Clockwork Automaton
  var clockwork = {
    id: 'clockwork',
    name: 'Clockwork',
    price: 600,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var W = p.side === 'w';
      var copper = W ? ['#d4a574','#b8860b','#8b6914'] : ['#6b5b4a','#5a4a3a','#3d3225'];
      var bronze = W ? '#b8860b' : '#5a4a3a';
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(x, y + r * .6, r * .65, r * .15, 0, 0, Math.PI * 2); ctx.fill();
      // outer gear teeth
      var teeth = 12;
      ctx.fillStyle = copper[1];
      ctx.save();
      ctx.translate(x, y);
      for (var i = 0; i < teeth; i++){
        var ta = (i / teeth) * Math.PI * 2;
        var tw = (Math.PI * 2 / teeth) * .4;
        ctx.save();
        ctx.rotate(ta);
        ctx.beginPath();
        ctx.moveTo(-r * .06, -r * .7);
        ctx.lineTo(-r * .1, -r * 1.0);
        ctx.lineTo(r * .1, -r * 1.0);
        ctx.lineTo(r * .06, -r * .7);
        ctx.closePath();
        ctx.fillStyle = copper[i % 2 ? 2 : 1];
        ctx.fill();
        ctx.strokeStyle = copper[2];
        ctx.lineWidth = Math.max(.8, r * .03);
        ctx.stroke();
        ctx.restore();
      }
      // main body
      var bg = ctx.createRadialGradient(-r * .2, -r * .2, 0, 0, 0, r * .88);
      bg.addColorStop(0, copper[0]); bg.addColorStop(1, copper[2]);
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, 0, r * .88, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = copper[2];
      ctx.lineWidth = Math.max(1.2, r * .04);
      ctx.stroke();
      // dial ticks
      for (var i = 0; i < 8; i++){
        var da = (i / 8) * Math.PI * 2;
        ctx.save(); ctx.rotate(da);
        ctx.fillStyle = copper[2];
        ctx.fillRect(-r * .025, -r * .72, r * .05, r * .08);
        ctx.restore();
      }
      // rivets
      ctx.fillStyle = copper[0];
      for (var i = 0; i < 4; i++){
        var ra = (i / 4) * Math.PI * 2 + Math.PI / 8;
        var rx = Math.cos(ra) * r * .55;
        var ry = Math.sin(ra) * r * .55;
        ctx.beginPath(); ctx.arc(rx, ry, Math.max(1.5, r * .06), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = copper[2]; ctx.lineWidth = Math.max(.6, r * .02); ctx.stroke();
      }
      // inner circle
      ctx.beginPath(); ctx.arc(0, 0, r * .28, 0, Math.PI * 2);
      ctx.fillStyle = copper[2]; ctx.fill();
      ctx.strokeStyle = copper[0]; ctx.lineWidth = Math.max(.8, r * .03); ctx.stroke();
      ctx.restore();
      // glyph
      drawGlyph(ctx, p.type, p.side, x, y, r);
    }
  };

  // 5) biolume – Abyssal Biolume
  var biolume = {
    id: 'biolume',
    name: 'Biolume',
    price: 800,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var colA = p.side === 'w' ? '#00e5c8' : '#a855f7';
      var colB = p.side === 'w' ? '#007769' : '#6d28d9';
      var colGlow = p.side === 'w' ? 'rgba(0,229,200,.25)' : 'rgba(168,85,247,.25)';
      // soft glow
      ctx.save();
      ctx.shadowColor = colA;
      ctx.shadowBlur = r * .45;
      // outer translucent ring
      var g1 = ctx.createRadialGradient(x, y, r * .3, x, y, r);
      g1.addColorStop(0, colGlow);
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // core gradient
      var gc = ctx.createRadialGradient(x - r * .2, y - r * .2, 0, x, y, r);
      gc.addColorStop(0, p.side === 'w' ? '#a0fff5' : '#e9d5ff');
      gc.addColorStop(.5, colA);
      gc.addColorStop(1, colB);
      ctx.fillStyle = gc;
      ctx.globalAlpha = .88;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      // pulsing inner rings
      ctx.strokeStyle = colA;
      ctx.globalAlpha = .45;
      ctx.lineWidth = Math.max(1, r * .04);
      ctx.beginPath(); ctx.arc(x, y, r * .7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * .42, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      // luminescent core dot
      var cg = ctx.createRadialGradient(x, y, 0, x, y, r * .3);
      cg.addColorStop(0, 'rgba(255,255,255,.9)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(x, y, r * .3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // glyph
      drawGlyph(ctx, p.type, p.side, x, y, r);
    }
  };

  // 6) origami – Solar Origami
  var origami = {
    id: 'origami',
    name: 'Origami',
    price: 1000,
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var W = p.side === 'w';
      var gold = W ? ['#f5d76e','#e8b830','#c49a15'] : ['#e74c3c','#c0392b','#922b21'];
      var facets = [
        { pts: [[0,-.92],[-.42,-.12],[.42,-.12]], c: gold[0] },
        { pts: [[0,-.92],[.42,-.12],[0,0]], c: gold[1] },
        { pts: [[0,-.92],[0,0],[-.42,-.12]], c: gold[0] },
        { pts: [[-.42,-.12],[0,0],[0,.85]], c: gold[1] },
        { pts: [[.42,-.12],[0,0],[0,.85]], c: gold[2] },
        { pts: [[-.42,-.12],[.42,-.12],[0,.85]], c: gold[0] },
      ];
      ctx.save();
      ctx.translate(x, y);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      ctx.beginPath(); ctx.ellipse(0, r * .75, r * .6, r * .12, 0, 0, Math.PI * 2); ctx.fill();
      // facets
      for (var i = 0; i < facets.length; i++){
        var f = facets[i];
        ctx.beginPath();
        ctx.moveTo(f.pts[0][0]*r, f.pts[0][1]*r);
        ctx.lineTo(f.pts[1][0]*r, f.pts[1][1]*r);
        ctx.lineTo(f.pts[2][0]*r, f.pts[2][1]*r);
        ctx.closePath();
        ctx.fillStyle = f.c;
        ctx.fill();
        ctx.strokeStyle = gold[2];
        ctx.lineWidth = Math.max(.6, r * .025);
        ctx.stroke();
        // crease highlight
        ctx.beginPath();
        ctx.moveTo(f.pts[0][0]*r, f.pts[0][1]*r);
        ctx.lineTo(f.pts[2][0]*r, f.pts[2][1]*r);
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.lineWidth = Math.max(.5, r * .02);
        ctx.stroke();
      }
      // crisp outline
      ctx.beginPath();
      ctx.moveTo(0, -.92*r);
      ctx.lineTo(.42*r, -.12*r);
      ctx.lineTo(0, .85*r);
      ctx.lineTo(-.42*r, -.12*r);
      ctx.closePath();
      ctx.strokeStyle = gold[2];
      ctx.lineWidth = Math.max(1.2, r * .045);
      ctx.stroke();
      ctx.restore();
      // glyph
      drawGlyph(ctx, p.type, p.side, x, y, r);
    }
  };

  // ---- catalog & draw function ----
  // Prices are in Coins, the in-game currency (see server/shop.js). Puzzle points do not buy kits.
  var kits = [classic, neon_grid, stained_glass, clockwork, biolume, origami];
  var kitMap = {};
  for (var i = 0; i < kits.length; i++) kitMap[kits[i].id] = kits[i];

  function drawKitPiece(ctx, p, x, y, r, kitId, opts){
    var kit = kitMap[kitId];
    if (kit && kit.drawKitPiece) kit.drawKitPiece(ctx, p, x, y, r, kitId, opts);
    else drawGlyph(ctx, p.type, p.side, x, y, r); // fallback
  }

  return {
    kits: kits,
    kitMap: kitMap,
    drawKitPiece: drawKitPiece
  };
});
