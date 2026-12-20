// site/boards.js: board themes sold in the Shop (perk id 'board-<id>'). The game page paints the 2D field with a
// theme's colours and its decor; the 3D board view (site/board3d.js) takes its slab colours from b3.
// UMD: window.ChessTwoBoards / module.exports.
//   felt, felt2   the field's centre and edge colours      chalk   rgba prefix for lines and dots, ends in ','
//   decor(ctx, U, N)   drawn once over the field (cached by the page); keep it static and away from the centre
//   b3 {em, br, slab}  the 3D slab's line glow, border and body colours
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoBoards = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var TAU = Math.PI * 2;
  var hh = function(a, b){ var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  var leafAt = function(ctx, x, y, s, a, c){ ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, s, s * .42, a, 0, TAU); ctx.fill(); };

  var BOARDS = [
    { id: 'classic', name: 'Midnight Felt', price: 0, felt: '#3a5675', felt2: '#1d2b40', chalk: 'rgba(240,236,220,',
      blurb: 'The deep blue field everyone starts with.', b3: null },
    { id: 'grove', name: 'Grove', price: 400, felt: '#b88a52', felt2: '#7a5430', chalk: 'rgba(60,36,14,',
      blurb: 'A slab of warm wood with roots and leaves growing in from the edges.',
      b3: { em: '#7bc25a', br: '#c89c62', slab: '#2a1a0c' },
      decor: function(ctx, U, N){
        var S = U * N;
        ctx.strokeStyle = 'rgba(70,40,15,.18)'; ctx.lineWidth = Math.max(1, U * .02); // wood grain
        for (var i = 0; i < 18; i++){ var y = (i + .5) * S / 18; ctx.beginPath(); ctx.moveTo(0, y); for (var x = 0; x <= S; x += U / 2) ctx.lineTo(x, y + Math.sin(x / U * 1.3 + i) * U * .06); ctx.stroke(); }
        for (var c = 0; c < 4; c++){ // roots and leaves creeping in from each corner
          var cx = c % 2 ? S : 0, cy = c > 1 ? S : 0, dx = c % 2 ? -1 : 1, dy = c > 1 ? -1 : 1;
          ctx.strokeStyle = '#5a3a1a'; ctx.lineCap = 'round';
          for (var r = 0; r < 3; r++){ ctx.lineWidth = U * (.09 - r * .02); ctx.beginPath(); ctx.moveTo(cx, cy);
            ctx.bezierCurveTo(cx + dx * U * (1 + r), cy + dy * U * .3, cx + dx * U * .6, cy + dy * U * (1.2 + r * .5), cx + dx * U * (1.6 + r * .4), cy + dy * U * (1.4 + r * .6)); ctx.stroke(); }
          for (var l = 0; l < 7; l++) leafAt(ctx, cx + dx * U * (.3 + hh(c, l) * 1.6), cy + dy * U * (.2 + hh(l, c) * 1.2), U * (.18 + .1 * hh(c + 1, l)), hh(l, c + 2) * 3, l % 2 ? '#5aa54a' : '#3f8a3a');
        }
      } },
    { id: 'arctic', name: 'Ice Floe', price: 400, felt: '#cfe8f7', felt2: '#7fb2d8', chalk: 'rgba(20,50,80,',
      blurb: 'Pale blue ice with frost cracks and snowdrifts in the corners.',
      b3: { em: '#9fd8ff', br: '#e6f6ff', slab: '#0c1c2c' },
      decor: function(ctx, U, N){
        var S = U * N;
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, U * .018);
        for (var k = 0; k < 9; k++){ var x = hh(k, 1) * S, y = hh(k, 2) * S; ctx.beginPath(); ctx.moveTo(x, y);
          for (var j = 0; j < 4; j++){ x += (hh(k, j + 3) - .5) * U * 1.4; y += (hh(j, k + 4) - .5) * U * 1.4; ctx.lineTo(x, y); } ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        for (var c = 0; c < 4; c++){ var cx = c % 2 ? S : 0, cy = c > 1 ? S : 0; for (var d = 0; d < 5; d++){ ctx.beginPath(); ctx.arc(cx + (c % 2 ? -1 : 1) * U * d * .35, cy + (c > 1 ? -1 : 1) * U * (.5 - d * .08), U * (.55 - d * .08), 0, TAU); ctx.fill(); } }
      } },
    { id: 'dig', name: 'Fossil Dig Site', price: 400, felt: '#d8b880', felt2: '#a07840', chalk: 'rgba(70,45,15,',
      blurb: 'Sand and survey string, with old bones half buried around the edges.',
      b3: { em: '#e0b060', br: '#f0d8a0', slab: '#2a1c0c' },
      decor: function(ctx, U, N){
        var S = U * N; ctx.fillStyle = 'rgba(120,80,30,.12)';
        for (var g = 0; g < 160; g++){ ctx.beginPath(); ctx.arc(hh(g, 7) * S, hh(7, g) * S, U * .03, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(245,235,210,.75)';
        var bone = function(x, y, l, a){ ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-l / 2, -U * .05, l, U * .1);
          for (var e = -1; e <= 1; e += 2){ ctx.beginPath(); ctx.arc(e * l / 2, -U * .06, U * .08, 0, TAU); ctx.arc(e * l / 2, U * .06, U * .08, 0, TAU); ctx.fill(); } ctx.restore(); };
        bone(U * .7, U * 4, U * 1.1, 1.3); bone(S - U * .6, U * 2.5, U * .9, .4); bone(U * 3, S - U * .4, U * 1.2, .1); bone(S - U * 2, U * .45, U * .8, 2.6);
        ctx.strokeStyle = 'rgba(200,60,40,.25)'; ctx.lineWidth = 1; ctx.strokeRect(U * .15, U * .15, S - U * .3, S - U * .3);
      } },
    { id: 'volcano', name: 'Volcanic Basalt', price: 450, felt: '#3a2e2c', felt2: '#16100f', chalk: 'rgba(255,200,160,',
      blurb: 'Dark stone with lava glowing in the cracks.',
      b3: { em: '#ff7a30', br: '#ffb060', slab: '#120806' },
      decor: function(ctx, U, N){
        var S = U * N; ctx.lineCap = 'round';
        for (var k = 0; k < 7; k++){ var x = hh(k, 9) < .5 ? hh(k, 1) * U * 1.2 : S - hh(k, 1) * U * 1.2, y = hh(k, 2) * S;
          ctx.strokeStyle = 'rgba(255,110,30,.5)'; ctx.lineWidth = U * .06; ctx.beginPath(); ctx.moveTo(x, y);
          for (var j = 0; j < 3; j++){ x += (hh(k, j) - .5) * U; y += (hh(j, k) - .2) * U; ctx.lineTo(x, y); } ctx.stroke(); }
      } },
    { id: 'neon', name: 'Neon Arcade', price: 450, felt: '#1a1030', felt2: '#08040f', chalk: 'rgba(255,90,230,',
      blurb: 'A dark arcade floor with a glowing magenta and cyan frame.',
      b3: { em: '#ff2bd6', br: '#00eaff', slab: '#06020c' },
      decor: function(ctx, U, N){
        var S = U * N; ctx.lineWidth = U * .04;
        ctx.strokeStyle = 'rgba(0,234,255,.5)'; ctx.strokeRect(U * .12, U * .12, S - U * .24, S - U * .24);
        ctx.strokeStyle = 'rgba(255,43,214,.4)'; ctx.strokeRect(U * .24, U * .24, S - U * .48, S - U * .48);
      } }
  ];
  var map = {};
  BOARDS.forEach(function(b){ map[b.id] = b; });
  return { BOARDS: BOARDS, map: map };
});
