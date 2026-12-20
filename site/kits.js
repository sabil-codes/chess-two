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

  // 7) dinosaurs – each piece is the dinosaur that best matches it (solid figures, in 2D and 3D):
  //    pawn Compsognathus (small, many, the front line), knight Velociraptor (the agile leaper),
  //    bishop Pachycephalosaurus (its domed head is the bishop's mitre), rook Ankylosaurus (an armoured fortress
  //    that charges straight), queen Spinosaurus (the biggest, most versatile hunter: land and water),
  //    king Tyrannosaurus rex (its name means "tyrant lizard king").
  var DINO = {
    // outlines in piece radii, facing right, y down; smoothed through midpoints when drawn
    p: [[-1.0,-.12],[-.55,-.2],[-.2,-.25],[.08,-.3],[.2,-.55],[.3,-.68],[.52,-.7],[.62,-.6],[.42,-.55],[.3,-.42],[.28,-.12],
        [.18,.1],[.2,.5],[.3,.62],[.08,.62],[.05,.2],[-.12,.18],[-.15,.55],[-.02,.62],[-.24,.62],[-.3,.12],[-.55,.0]],
    n: [[-1.0,.25],[-.6,.0],[-.3,-.22],[.05,-.28],[.25,-.5],[.42,-.66],[.72,-.64],[.92,-.5],[.62,-.42],[.38,-.34],[.32,-.1],
        [.42,.02],[.5,.18],[.32,.1],[.2,.12],[.32,.42],[.55,.58],[.42,.66],[.16,.48],[.05,.2],[-.12,.3],[-.2,.62],[-.38,.62],
        [-.28,.25],[-.5,.22]],
    b: [[-1.0,.05],[-.55,-.08],[-.25,-.25],[.05,-.3],[.15,-.5],[.22,-.74],[.45,-.86],[.7,-.78],[.8,-.55],[.74,-.42],[.55,-.36],
        [.36,-.18],[.3,.05],[.22,.2],[.25,.55],[.36,.66],[.1,.66],[.05,.28],[-.1,.25],[-.12,.58],[-.02,.66],[-.28,.66],[-.32,.15],[-.6,.08]],
    r: [[-1.0,.05],[-.86,-.08],[-.62,-.02],[-.45,-.3],[-.15,-.45],[.22,-.45],[.52,-.3],[.7,-.22],[.88,-.12],[.92,.04],[.7,.12],
        [.55,.12],[.5,.45],[.32,.45],[.28,.22],[-.18,.22],[-.22,.45],[-.4,.45],[-.42,.2],[-.65,.12],[-.86,.18]],
    q: [[-1.0,.0],[-.5,-.12],[-.3,-.28],[0,-.32],[.3,-.3],[.45,-.38],[.6,-.42],[.98,-.36],[.98,-.28],
        [.6,-.24],[.45,-.18],[.4,.08],[.25,.2],[.3,.55],[.42,.66],[.12,.66],[.06,.3],[-.12,.28],[-.15,.58],[-.04,.66],[-.3,.66],[-.32,.2],[-.6,.08]],
    k: [[-1.0,-.02],[-.55,-.18],[-.2,-.36],[.15,-.36],[.3,-.56],[.42,-.72],[.86,-.68],[1.0,-.5],[.92,-.36],[.58,-.34],[.46,-.2],
        [.42,.02],[.22,.2],[.28,.6],[.42,.7],[.12,.7],[.06,.32],[-.12,.3],[-.14,.62],[-.02,.7],[-.3,.7],[-.32,.22],[-.6,.04]]
  };
  function smoothPath(ctx, pts, s, ox, oy){
    var n = pts.length, mx = function(i){ var a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    var m0 = mx(n - 1);
    ctx.beginPath(); ctx.moveTo(ox + m0[0] * s, oy + m0[1] * s);
    for (var i = 0; i < n; i++){ var m = mx(i); ctx.quadraticCurveTo(ox + pts[i][0] * s, oy + pts[i][1] * s, ox + m[0] * s, oy + m[1] * s); }
    ctx.closePath();
  }
  var dinosaurs = {
    id: 'dinosaurs',
    name: 'Dinosaurs',
    price: 500,
    dinos: { p: 'Compsognathus', n: 'Velociraptor', b: 'Pachycephalosaurus', r: 'Ankylosaurus', q: 'Spinosaurus', k: 'Tyrannosaurus rex' },
    shape3d: 'dino', solid3d: true,
    palette3d: { w: ['#d9c9a0', '#fff6dc', '#8a6a3a'], b: ['#3f8a4a', '#c8f0a0', '#1f4a26'], solid: 0.9, scan: 0, fr: 1.6, edge: 0.12, seg: 12 },
    drawKitPiece: function(ctx, p, x, y, r, kitId, opts){
      var W = p.side === 'w';
      // the disc: sandstone for White, jungle for Black
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(x, y + r * .65, r * .7, r * .18, 0, 0, Math.PI * 2); ctx.fill();
      var g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, r);
      if (W){ g.addColorStop(0, '#f6ead0'); g.addColorStop(1, '#cdb486'); } else { g.addColorStop(0, '#2f5a36'); g.addColorStop(1, '#14281a'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = W ? '#8a6a3a' : '#7fbf5a'; ctx.lineWidth = Math.max(1, r * .06);
      ctx.beginPath(); ctx.arc(x, y, r * .96, 0, Math.PI * 2); ctx.stroke();
      // the dinosaur
      var s = r * .78, body = W ? '#5a3e22' : '#b8e886', hi = W ? '#8a6a3a' : '#e6ffc8';
      var pts = DINO[p.type] || DINO.p, ox = x, oy = y + r * .02;
      if (p.type === 'q'){ // the sail behind the body
        ctx.fillStyle = W ? '#a0522d' : '#e8a040';
        ctx.beginPath(); ctx.moveTo(x - s * .5, y - s * .12);
        for (var k = 0; k <= 8; k++){ var t = k / 8; ctx.lineTo(x + (-.5 + t * .78) * s, y + (-.2 - Math.sin(t * Math.PI) * .72) * s + (k % 2 ? s * .06 : 0)); }
        ctx.lineTo(x + s * .28, y - s * .2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = W ? '#5a3e22' : '#14281a'; ctx.lineWidth = Math.max(.5, r * .02);
        for (var sp = 1; sp < 8; sp++){ var st = sp / 8; ctx.beginPath(); ctx.moveTo(x + (-.5 + st * .78) * s, y - .2 * s); ctx.lineTo(x + (-.5 + st * .78) * s, y + (-.2 - Math.sin(st * Math.PI) * .64) * s); ctx.stroke(); }
      }
      ctx.fillStyle = body; smoothPath(ctx, pts, s, ox, oy); ctx.fill();
      ctx.strokeStyle = hi; ctx.lineWidth = Math.max(.6, r * .035); ctx.stroke();
      if (p.type === 'r'){ // armour plates and the tail club
        ctx.fillStyle = hi;
        for (var a = 0; a < 5; a++){ var ax = x + (-.35 + a * .17) * s, ay = y - .38 * s + Math.abs(a - 2) * .03 * s;
          ctx.beginPath(); ctx.moveTo(ax - .06 * s, ay + .05 * s); ctx.lineTo(ax, ay - .12 * s); ctx.lineTo(ax + .06 * s, ay + .05 * s); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x - .95 * s, y + .06 * s, .13 * s, 0, Math.PI * 2); ctx.fill();
      }
      if (p.type === 'b'){ ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x + .45 * s, y - .72 * s, .14 * s, Math.PI, 0); ctx.fill(); } // the dome
      if (p.type === 'n'){ ctx.strokeStyle = hi; ctx.lineWidth = Math.max(.8, r * .05); ctx.beginPath(); ctx.moveTo(x + .5 * s, y + .58 * s); ctx.quadraticCurveTo(x + .62 * s, y + .48 * s, x + .6 * s, y + .38 * s); ctx.stroke(); } // the sickle claw
      if (p.type === 'k' || p.type === 'q'){ // a little crown or tiara
        var cx = x + (p.type === 'k' ? .62 : .1) * s, cy = y - (p.type === 'k' ? .78 : .98) * s, cw = .2 * s;
        ctx.fillStyle = '#f1c96a'; ctx.beginPath(); ctx.moveTo(cx - cw, cy); ctx.lineTo(cx - cw, cy - cw * .9); ctx.lineTo(cx - cw * .4, cy - cw * .4);
        ctx.lineTo(cx, cy - cw * 1.1); ctx.lineTo(cx + cw * .4, cy - cw * .4); ctx.lineTo(cx + cw, cy - cw * .9); ctx.lineTo(cx + cw, cy); ctx.closePath(); ctx.fill();
      }
      if (p.type === 'k'){ ctx.strokeStyle = body; ctx.lineWidth = Math.max(.8, r * .05); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + .4 * s, y - .12 * s); ctx.lineTo(x + .55 * s, y - .02 * s); ctx.stroke(); } // tiny arms
      // eye
      var eye = { p: [.45, -.62], n: [.68, -.56], b: [.62, -.6], r: [.75, -.1], q: [.55, -.33], k: [.7, -.56] }[p.type] || [.45, -.62];
      ctx.fillStyle = W ? '#f6ead0' : '#14281a'; ctx.beginPath(); ctx.arc(x + eye[0] * s, oy + eye[1] * s, Math.max(.8, r * .055), 0, Math.PI * 2); ctx.fill();
      // which piece it is, small, so the dinosaurs never hide the chess
      ctx.save(); ctx.font = 'bold ' + Math.round(r * .5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = W ? 'rgba(60,40,20,.75)' : 'rgba(220,255,200,.8)'; ctx.fillText(GL[p.type] || GL.p, x - r * .52, y + r * .5); ctx.restore();
      if (opts && opts.highlight){ ctx.strokeStyle = '#f1c96a'; ctx.lineWidth = Math.max(1.5, r * .07); ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, Math.PI * 2); ctx.stroke(); }
    }
  };

  // ---- catalog & draw function ----
  // Prices are in Coins, the in-game currency (see server/shop.js). Puzzle points do not buy kits.
  var kits = [classic, neon_grid, stained_glass, clockwork, biolume, origami, dinosaurs];
  var kitMap = {};
  for (var i = 0; i < kits.length; i++) kitMap[kits[i].id] = kits[i];

  function drawKitPiece(ctx, p, x, y, r, kitId, opts){
    var kit = kitMap[kitId];
    if (kit && kit.drawKitPiece) kit.drawKitPiece(ctx, p, x, y, r, kitId, opts);
    else drawGlyph(ctx, p.type, p.side, x, y, r); // fallback
  }

  // a plain dinosaur silhouette (the Dinosaurs kit's outlines), facing right: for intros and the shop
  function drawDino(ctx, type, x, y, size, color){
    var pts = DINO[type] || DINO.p;
    ctx.fillStyle = color || '#5a3e22';
    if (type === 'q'){
      ctx.beginPath(); ctx.moveTo(x - size * .5, y - size * .12);
      for (var k = 0; k <= 8; k++){ var t = k / 8; ctx.lineTo(x + (-.5 + t * .78) * size, y + (-.2 - Math.sin(t * Math.PI) * .72) * size); }
      ctx.closePath(); ctx.fill();
    }
    smoothPath(ctx, pts, size, x, y); ctx.fill();
  }

  return {
    kits: kits,
    kitMap: kitMap,
    drawKitPiece: drawKitPiece,
    drawDino: drawDino
  };
});
