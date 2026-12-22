// site/boards.js: board themes sold in the Shop (perk id 'board-<id>'). The game page paints the 2D field with a
// theme's colours and its decor; the 3D board view (site/board3d.js) takes its slab colours from b3.
// UMD: window.ChessTwoBoards / module.exports.
//   boss          the weekly boss that leaves it behind: a reward, never sold (server/boss.js)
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
      } },
    // weekly boss rewards (site/bosses.js): earned with the rest of the site, never sold
    { id: 'hedge', name: 'Clipped Hedge', price: 0, boss: 'thicket', felt: '#4d7a45', felt2: '#234425', chalk: 'rgba(232,245,205,',
      blurb: 'A lawn mown in stripes inside a neat round hedge. Left behind by Granny Thicket.',
      b3: { em: '#9ad070', br: '#cfe8a0', slab: '#12200f' },
      decor: function(ctx, U, N){
        var S = U * N, i, k; ctx.fillStyle = 'rgba(255,255,255,.045)'; for (i = 0; i < 8; i += 2) ctx.fillRect(i * U, 0, U, S);
        for (i = 0; i < 150; i++){ var t = i / 150 * 4, side = Math.floor(t), p = (t - side) * S, q = U * (.04 + .22 * hh(i, 3)); // leaves along the edge
          var x = side === 0 ? p : side === 1 ? S - q : side === 2 ? S - p : q, y = side === 0 ? q : side === 1 ? p : side === 2 ? S - q : S - p;
          leafAt(ctx, x, y, U * (.13 + .07 * hh(3, i)), hh(i, 9) * 6, ['#3c6f35', '#5a9448', '#2f5a2c', '#79b45c'][i % 4]); }
        for (k = 0; k < 10; k++){ var a = hh(k, 21) < .5 ? U * .2 : S - U * .2, c = hh(21, k) * S, fx = k % 2 ? a : c, fy = k % 2 ? c : a; ctx.fillStyle = '#f0b7d6'; for (i = 0; i < 5; i++){ ctx.beginPath(); ctx.arc(fx + Math.cos(i * 1.257) * U * .06, fy + Math.sin(i * 1.257) * U * .06, U * .045, 0, TAU); ctx.fill(); } ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(fx, fy, U * .035, 0, TAU); ctx.fill(); }
      } },
    { id: 'drawbridge', name: 'Drawbridge', price: 0, boss: 'gatehouse', felt: '#8a6a48', felt2: '#4c3724', chalk: 'rgba(255,240,214,',
      blurb: 'Oak planks, iron bands and a lot of rivets. Left behind by Old Portcullis.',
      b3: { em: '#d8b27a', br: '#aeb4be', slab: '#1c1a1a' },
      decor: function(ctx, U, N){
        var S = U * N, i, j; ctx.strokeStyle = 'rgba(25,14,6,.4)'; ctx.lineWidth = Math.max(1, U * .035); for (i = 1; i < 10; i++){ ctx.beginPath(); ctx.moveTo(i * S / 10, 0); ctx.lineTo(i * S / 10, S); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(30,18,8,.16)'; ctx.lineWidth = Math.max(1, U * .015); for (i = 0; i < 40; i++){ var x = hh(i, 5) * S, y = hh(5, i) * S; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + U * .03, y + U * (.5 + hh(i, 6))); ctx.stroke(); }
        [U * .02, S - U * .3].forEach(function(y){ ctx.fillStyle = '#4b505a'; ctx.fillRect(0, y, S, U * .28); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(0, y, S, U * .05); for (j = 0; j < 16; j++){ ctx.fillStyle = '#9aa1ad'; ctx.beginPath(); ctx.arc((j + .5) * U / 2, y + U * .15, U * .055, 0, TAU); ctx.fill(); } });
      } },
    { id: 'fairground', name: 'Fairground', price: 0, boss: 'carousel', felt: '#a8485a', felt2: '#572036', chalk: 'rgba(255,243,214,',
      blurb: 'Striped canvas from above, with every bulb lit. Left behind by Merrigold.',
      b3: { em: '#ffd070', br: '#ffe9b8', slab: '#240c18' },
      decor: function(ctx, U, N){
        var S = U * N, i; ctx.fillStyle = 'rgba(255,240,214,.10)'; // the tent's stripes, meeting in the middle
        for (i = 0; i < 16; i += 2){ ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.arc(S / 2, S / 2, S, i * TAU / 16, (i + 1) * TAU / 16); ctx.closePath(); ctx.fill(); }
        for (i = 0; i < 64; i++){ var side = i >> 4, p = ((i & 15) + .5) / 16 * S, e = U * .13, x = side === 0 ? p : side === 1 ? S - e : side === 2 ? S - p : e, y = side === 0 ? e : side === 1 ? p : side === 2 ? S - e : S - p, c = i % 2 ? '255,214,120' : '255,150,170';
          ctx.fillStyle = 'rgba(' + c + ',.25)'; ctx.beginPath(); ctx.arc(x, y, U * .13, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(' + c + ')'; ctx.beginPath(); ctx.arc(x, y, U * .06, 0, TAU); ctx.fill(); }
      } },
    { id: 'window', name: 'West Window', price: 0, boss: 'rosewing', felt: '#3c4f86', felt2: '#1a2247', chalk: 'rgba(235,240,255,',
      blurb: 'Evening sun through old coloured glass. Left behind by Lady Leadlight.',
      b3: { em: '#a9b8ff', br: '#f6d55c', slab: '#0c0f22' },
      decor: function(ctx, U, N){
        var S = U * N, c = S / 2, i, k, cols = ['228,87,79', '246,213,92', '92,198,192', '142,91,196', '240,160,60', '63,143,210'];
        for (k = 0; k < 3; k++) for (i = 0; i < 16; i++){ var a0 = (i + (k % 2) / 2) * TAU / 16, a1 = a0 + TAU / 16, r0 = S * (.28 + k * .16), r1 = r0 + S * .16; // rings of glass, faint towards the middle
          ctx.fillStyle = 'rgba(' + cols[(i * 5 + k * 2) % 6] + ',' + (.05 + k * .09) + ')'; ctx.beginPath(); ctx.arc(c, c, r1, a0, a1); ctx.arc(c, c, r0, a1, a0, true); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(10,12,28,' + (.12 + k * .12) + ')'; ctx.lineWidth = U * .035; ctx.stroke(); }
      } },
    { id: 'velvet', name: 'Velvet Stage', price: 0, boss: 'encore', felt: '#7a4a34', felt2: '#3c1f1a', chalk: 'rgba(255,232,190,',
      blurb: 'A warm stage floor with the curtain drawn back. Left behind by Madame Encore.',
      b3: { em: '#ffcf80', br: '#c4475c', slab: '#200810' },
      decor: function(ctx, U, N){
        var S = U * N, i, g = ctx.createRadialGradient(S / 2, S / 2, U, S / 2, S / 2, S * .62); g.addColorStop(0, 'rgba(255,226,170,.22)'); g.addColorStop(1, 'rgba(255,226,170,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); // the spotlight
        ctx.strokeStyle = 'rgba(30,10,6,.25)'; ctx.lineWidth = Math.max(1, U * .02); for (i = 1; i < 14; i++){ ctx.beginPath(); ctx.moveTo(0, i * S / 14); ctx.lineTo(S, i * S / 14); ctx.stroke(); }
        for (i = 0; i < 14; i++) [0, 1].forEach(function(r){ var w = U * (.1 + .16 * Math.pow(Math.abs(i - 6.5) / 6.5, 1.5)), y = i * S / 14; ctx.fillStyle = i % 2 ? '#8a1f35' : '#b23049'; ctx.beginPath(); if (r) ctx.ellipse(S, y + S / 28, w + U * .1, S / 24, 0, 0, TAU); else ctx.ellipse(0, y + S / 28, w + U * .1, S / 24, 0, 0, TAU); ctx.fill(); });
        ctx.fillStyle = '#e6bd5a'; for (i = 0; i < 16; i++){ ctx.beginPath(); ctx.arc((i + .5) * U / 2, S - U * .08, U * .06, 0, TAU); ctx.fill(); } // footlights
      } },
    { id: 'kitchen', name: 'Hot Kitchen', price: 0, boss: 'ding', felt: '#d9c7a4', felt2: '#b39568', chalk: 'rgba(70,34,20,',
      blurb: 'A gingham cloth, some flour, and a ring where a cup stood. Left behind by Dame Ding.',
      b3: { em: '#ff8a70', br: '#fff0d0', slab: '#2a120c' },
      decor: function(ctx, U, N){
        var S = U * N, i; ctx.fillStyle = 'rgba(200,60,44,.085)'; for (i = 0; i < 16; i += 2){ ctx.fillRect(i * U / 2, 0, U / 2, S); ctx.fillRect(0, i * U / 2, S, U / 2); }
        ctx.fillStyle = 'rgba(200,60,44,.5)'; ctx.fillRect(0, 0, S, U * .12); ctx.fillRect(0, S - U * .12, S, U * .12); ctx.fillRect(0, 0, U * .12, S); ctx.fillRect(S - U * .12, 0, U * .12, S);
        ctx.strokeStyle = 'rgba(110,60,25,.28)'; ctx.lineWidth = U * .06; ctx.beginPath(); ctx.arc(S - U * .9, U * 1, U * .5, 0, TAU); ctx.stroke(); // the cup
        for (i = 0; i < 60; i++){ var a = hh(i, 31) * TAU, r = U * .9 * Math.sqrt(hh(31, i)); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(U * .9 + Math.cos(a) * r, S - U * .9 + Math.sin(a) * r, U * (.015 + .03 * hh(i, 2)), 0, TAU); ctx.fill(); }
      } }
  ];
  var map = {};
  BOARDS.forEach(function(b){ map[b.id] = b; });
  return { BOARDS: BOARDS, map: map };
});
