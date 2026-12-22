// site/boss-art.js: the weekly bosses' portraits, drawn in code as SVG. Original designs made for this game.
//   SquarelessBossArt.svg(id, {phase, flat})   an <svg> string, 320 x 340. phase 0..2 adds the damage; 3 is the beaten look.
//   flat: no movement (small pictures, and pages that asked for less motion)
// Movement is CSS on three classes (ba-bob, ba-blink, ba-sway) in site/boss.css; the drawing is complete without it.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.SquarelessBossArt = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var hh = function(a, b){ var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  var f = function(n){ return Math.round(n * 10) / 10; };
  var P = function(d, fill, extra){ return '<path d="' + d + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '/>'; };
  var C = function(x, y, r, fill, extra){ return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '/>'; };
  var R = function(x, y, w, h, fill, extra){ return '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '/>'; };
  var L = function(d, col, w, extra){ return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra ? ' ' + extra : '') + '/>'; };
  var G = function(cls, s, extra){ return '<g class="' + cls + '"' + (extra ? ' ' + extra : '') + '>' + s + '</g>'; };
  // leaves all round an ellipse, and over it
  function leaves(cx, cy, rx, ry, n, cols, seed, size){
    var s = '';
    for (var i = 0; i < n; i++){
      var a = i * 2.39996, k = Math.sqrt((i + .5) / n), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k, q = size * (.7 + .6 * hh(i, seed)), t = f(hh(seed, i) * 180);
      s += '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(q) + '" ry="' + f(q * .5) + '" transform="rotate(' + t + ' ' + f(x) + ' ' + f(y) + ')" fill="' + cols[Math.floor(hh(i, seed + 3) * cols.length)] + '"/>';
    }
    return s;
  }
  var cross = function(x, y, r, col){ return L('M' + (x - r) + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r) + 'M' + (x + r) + ' ' + (y - r) + 'L' + (x - r) + ' ' + (y + r), col, 6); };

  var DRAW = {
    // a hedge clipped into the shape of somebody's very stern grandmother
    thicket: function(ph){
      var g1 = ['#2f5a2c', '#3c6f35', '#4a8440', '#27502a'], g2 = ['#5c9a4a', '#6fae56', '#4c8a42', '#83bd62'], n = ph > 1 ? .55 : ph ? .8 : 1, s = '';
      s += C(160, 48, 34, '#27502a') + G('ba-sway', C(160, 48, 30, '#356530') + leaves(160, 48, 38, 34, Math.round(60 * n), g2, 5, 9) + L('M128 40L192 58', '#8a6a42', 5));     // the bun, with its twig
      s += '<ellipse cx="160" cy="262" rx="' + (118 - ph * 8) + '" ry="74" fill="#27502a"/>' + leaves(160, 262, 128 - ph * 8, 82, Math.round(230 * n), g1, 9, 13);                 // shoulders
      s += '<ellipse cx="160" cy="146" rx="88" ry="86" fill="#356530"/>' + leaves(160, 146, 98, 94, Math.round(250 * n), g1.concat(g2), 2, 12);
      if (ph) s += L('M92 122L118 150L98 172M232 176L206 196L226 214', '#6b5233', 5) + L('M118 150L134 146M206 196L192 192', '#6b5233', 4);                                       // bare branches
      s += '<ellipse cx="160" cy="154" rx="62" ry="52" fill="#1b3a20"/>';
      s += G('ba-blink', C(136, 144, 13, '#ffd76a') + C(184, 144, 13, '#ffd76a') + C(138, 147, 5.5, '#1b2415') + C(182, 147, 5.5, '#1b2415'), 'style="transform-origin:160px 144px"');
      s += L('M136 144m-21 0a21 21 0 1 0 42 0a21 21 0 1 0 -42 0M184 144m-21 0a21 21 0 1 0 42 0a21 21 0 1 0 -42 0M157 140Q160 136 163 140', '#a57c4b', 4.5);                          // twig spectacles
      s += L(ph > 2 ? 'M138 190Q160 178 182 190' : ph > 1 ? 'M140 188Q150 180 160 188T180 188' : 'M138 186Q160 194 182 184', '#ffd76a', 5) + L('M118 118L148 126M202 118L172 126', '#83bd62', 7);
      s += G('ba-sway', P('M160 214c12-12 30-8 30 6s-18 18-30 6c-12 12-30 8-30-6s18-18 30-6z', '#d98cc0') + C(160, 220, 6, '#ffe08a'));                                               // a flower at the collar
      s += G('ba-bob', L('M262 292L232 176', '#8a5a34', 11) + L('M250 292L284 178', '#8a5a34', 11) + P('M232 178L222 92L242 100L246 182z', '#cfd8de') + P('M284 180L302 96L282 102L270 182z', '#aebac2') + C(258, 186, 7, '#5a656d')); // shears
      s += '<g transform="translate(62 238)">' + L('M0 12h30', '#e8c79a', 8) + C(10, 2, 12, '#c98a5a') + L('M10 2m-6 0a6 6 0 1 1 6 6', '#7a4e2c', 2.5) + L('M28 10l4-10M32 10l6-8', '#e8c79a', 2) + '</g>';     // the snail who does the paperwork
      return s;
    },
    // a castle gate that has stood shut for so long it grew a face
    gatehouse: function(ph){
      var st = '#8d929c', dk = '#646a75', lt = '#a9aeb8', s = '', tower = function(x, w){
        var t = R(x, 92, w, 210, st) + R(x, 92, 8, 210, lt) + R(x + w - 9, 92, 9, 210, dk) + R(x - 7, 78, w + 14, 20, dk);
        for (var i = 0; i < 3; i++) t += R(x - 7 + i * ((w + 14) / 3) + 2, 56, (w + 14) / 3 - 7, 24, st);
        for (var r = 0; r < 8; r++) for (var c = 0; c < 2; c++) t += R(x + 9 + c * 24 + (r % 2) * 8, 112 + r * 23, 17, 9, hh(r + x, c) > .5 ? lt : dk, 'opacity=".55" rx="2"');
        return t; };
      s += tower(34, 66) + tower(220, 66) + R(92, 110, 136, 192, st) + R(92, 98, 136, 18, dk);
      for (var i = 0; i < 5; i++) s += R(94 + i * 28, 78, 20, 22, st);
      for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) s += R(98 + c * 26 + (r % 2) * 9, 122 + r * 18, 19, 9, hh(r, c) > .5 ? lt : dk, 'opacity=".5" rx="2"');
      s += G('ba-blink', P('M112 172v-18a14 14 0 0 1 28 0v18z', '#ffcf6b') + P('M180 172v-18a14 14 0 0 1 28 0v18z', '#ffcf6b') + R(123, 146, 6, 26, '#3a2a18') + R(191, 146, 6, 26, '#3a2a18'), 'style="transform-origin:160px 160px"');
      s += L('M106 136L146 144M214 136L174 144', dk, 9);
      s += P('M104 302v-62a56 52 0 0 1 112 0v62z', '#15120f');                                                    // the mouth
      var drop = ph > 2 ? 58 : ph > 1 ? 30 : ph ? 14 : 0, tilt = ph > 1 ? 7 : ph ? 3 : 0, bars = '';
      for (var b = 0; b < 5; b++) bars += R(112 + b * 22, 176, 8, 104 - (ph > 1 && b === 1 ? 46 : 0), '#4a4f58') + (ph > 1 && b === 1 ? '' : P('M' + (110 + b * 22) + ' 280h12l-6 18z', '#5d636d'));
      for (var h = 0; h < 3; h++) bars += R(106, 206 + h * 26, 108, 7, '#5d636d');
      s += '<clipPath id="ba-gate"><path d="M104 302v-62a56 52 0 0 1 112 0v62z"/></clipPath><g clip-path="url(#ba-gate)">' + G('ba-bob', '<g transform="translate(0 ' + -drop + ') rotate(' + tilt + ' 160 240)">' + bars + '</g>') + '</g>';
      s += L('M104 302v-62a56 52 0 0 1 112 0v62', dk, 8);
      s += leaves(48, 286, 26, 30, 34, ['#4c8a42', '#6fae56', '#3c6f35'], 4, 8) + leaves(276, 116, 16, 34, 30, ['#4c8a42', '#6fae56', '#3c6f35'], 6, 7);
      s += L('M66 56V14', '#6b4a2a', 5) + G('ba-sway', P('M68 14h44l-12 12l12 12h-44z', '#c0563f'), 'style="transform-origin:68px 26px"');
      if (ph) s += L('M232 98l12 30l-14 22l16 34', '#2a2d33', 4) + (ph > 1 ? P('M34 56h26l-8 24l10 20h-28z', '#0b1210') + L('M58 104l-14 34l18 26l-12 40', '#2a2d33', 5) + R(20, 296, 26, 16, st, 'transform="rotate(14 30 300)"') + R(284, 292, 20, 14, dk, 'transform="rotate(-20 290 300)"') : '');
      return s;
    },
    // a painted roundabout horse who got off
    carousel: function(ph){
      var s = '', petals = function(x, y, r, col){ var t = ''; for (var i = 0; i < 9; i++){ var a = i / 9 * 6.283; t += C(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72, r * .42, i % 2 ? col : '#ffc14d'); } return t + C(x, y, r * .42, '#9c4a1c'); };
      for (var i = 0; i < 15; i++){ var a = Math.PI + i / 14 * Math.PI, on = !(ph && hh(i, 2) < ph * .3); s += C(160 + Math.cos(a) * 146, 178 + Math.sin(a) * 150, 8, on ? (i % 2 ? '#ffe9a8' : '#ff9db0') : '#4a4550', on ? 'class="ba-lamp" style="animation-delay:' + f(i * .12) + 's"' : ''); }
      s += L('M22 182a138 142 0 0 1 276 0', '#b0344c', 7);
      var pole = ph > 1 ? '<g transform="rotate(16 214 300)">' : '<g>';
      s += pole + R(206, ph > 1 ? 120 : 24, 16, 290, '#e9c25a'); for (var p = 0; p < 9; p++) s += L('M206 ' + ((ph > 1 ? 140 : 44) + p * 30) + 'l16-14', '#b0344c', 6); s += (ph > 1 ? P('M204 122l6-14l5 10l7-12v18z', '#e9c25a') : C(214, 20, 13, '#e9c25a')) + '</g>';
      s += P('M96 330C88 262 104 214 146 186L232 206C262 240 264 290 258 330z', '#f3ead9') + P('M96 330C88 262 104 214 146 186L166 190C128 224 118 270 124 330z', '#dccfb8');  // neck
      s += G('ba-bob', P('M146 82C186 62 232 84 240 128C246 162 236 206 222 222C204 236 150 214 128 214C100 220 62 236 46 222C32 208 40 186 60 174C92 154 108 110 146 82z', '#fbf4e6')
        + P('M46 222C32 208 40 186 60 174C70 168 78 162 84 154C92 176 92 204 80 224C66 230 54 230 46 222z', '#f2b7b0') + C(56, 196, 5, '#7a3a3a') + L('M48 214Q66 222 82 212', '#7a3a3a', 4)
        + P('M158 80L150 34L186 66z', '#fbf4e6') + P('M160 74L156 46L176 66z', '#f2b7b0') + P('M196 78L206 34L224 84z', '#eadfc9')
        + G('ba-blink', '<ellipse cx="136" cy="134" rx="17" ry="19" fill="#fff"/>' + C(131, 137, 10, '#2f6f8f') + C(130, 137, 5, '#101820') + C(134, 132, 3, '#fff'), 'style="transform-origin:136px 134px"')
        + L(ph > 2 ? 'M114 118Q136 102 158 116' : 'M114 112L158 116', '#9c4a1c', 6)
        + L('M84 154C108 168 126 190 128 214M84 154L178 104M128 214L212 178', '#b0344c', 9) + C(84, 154, 7, '#e9c25a') + C(128, 212, 7, '#e9c25a') + C(178, 104, 7, '#e9c25a')
        + (ph ? L('M190 150l14 16l-8 14l12 18', '#a89a80', 3.5) : '') + (ph > 1 ? P('M70 176l14-8l4 14l-12 8z', '#a87b4f') + L('M160 160l10 14l-8 12', '#a89a80', 3.5) : ''));
      var fl = [[196, 62, 22], [226, 88, 26], [242, 128, 27], [248, 172, 27], [252, 218, 27], [250, 264, 26]];
      for (var k = 0; k < fl.length; k++) if (!(ph > 1 && k % 3 === 1)) s += G('ba-sway', petals(fl[k][0], fl[k][1], fl[k][2], '#f08a24'), 'style="transform-origin:' + fl[k][0] + 'px ' + fl[k][1] + 'px;animation-delay:' + f(-k * .4) + 's"');
      s += P('M100 330C98 306 104 286 112 270L258 288L258 330z', '#3f7f9c') + L('M112 270L258 288', '#e9c25a', 8);
      return s;
    },
    // a moth made of an old church window
    rosewing: function(ph){
      var lead = '#1d2230', cols = [['#e4574f', '#f0a23c', '#f6d55c'], ['#3f8fd2', '#5cc6c0', '#8fd694'], ['#8e5bc4', '#d46fb3', '#f0a0a8']], s = '';
      var wing = function(sgn){ var t = '', X = function(x){ return f(160 + sgn * x); };
        var top = [[10, 128, 40, 40, 74, 96], [74, 96, 40, 40, 112, 34], [112, 34, 74, 96, 146, 78], [74, 96, 146, 78, 138, 134], [10, 128, 74, 96, 82, 152], [74, 96, 138, 134, 82, 152], [10, 128, 82, 152, 12, 168]];
        var low = [[12, 172, 76, 162, 60, 214], [76, 162, 122, 172, 108, 226], [76, 162, 108, 226, 60, 214], [12, 172, 60, 214, 26, 246], [60, 214, 108, 226, 78, 278], [60, 214, 78, 278, 26, 246], [26, 246, 78, 278, 40, 300]];
        [top, low].forEach(function(set, w){ set.forEach(function(q, i){ var gone = (ph && hh(i + w * 9, sgn + 5) < ph * .17);
          t += P('M' + X(q[0]) + ' ' + q[1] + 'L' + X(q[2]) + ' ' + q[3] + 'L' + X(q[4]) + ' ' + q[5] + 'z', gone ? '#0b1018' : cols[(i + w) % 3][(i * 2 + w) % 3], 'stroke="' + lead + '" stroke-width="6" stroke-linejoin="round"' + (gone ? ' opacity=".55"' : ' class="ba-lamp" style="animation-delay:' + f(i * .3 + w) + 's"')); }); });
        t += C(X(90), 104, 13, '#fff3c4', 'stroke="' + lead + '" stroke-width="5"') + C(X(90), 104, 5, lead);
        return t; };
      s += C(160, 160, 150, '#f6d55c', 'opacity=".07"');
      s += G('ba-flap', wing(1), 'style="transform-origin:160px 170px"') + G('ba-flap', wing(-1), 'style="transform-origin:160px 170px"');
      s += P('M160 118C182 130 184 190 172 250C168 276 164 296 160 312C156 296 152 276 148 250C136 190 138 130 160 118z', '#39415a', 'stroke="' + lead + '" stroke-width="5"');
      for (var b = 0; b < 5; b++) s += L('M' + (141 + b * 2) + ' ' + (184 + b * 24) + 'Q160 ' + (194 + b * 24) + ' ' + (179 - b * 2) + ' ' + (184 + b * 24), '#8c97b8', 4);
      s += G('ba-bob', L('M146 80Q122 40 92 44M174 80Q198 40 228 44', lead, 7) + C(90, 44, 8, '#f6d55c', 'stroke="' + lead + '" stroke-width="4"') + C(230, 44, 8, '#f6d55c', 'stroke="' + lead + '" stroke-width="4"')
        + C(160, 108, 42, '#4a5474', 'stroke="' + lead + '" stroke-width="6"') + P('M126 84Q160 52 194 84L160 100z', '#8e5bc4', 'stroke="' + lead + '" stroke-width="4"')
        + G('ba-blink', C(142, 110, 15, '#fff3c4', 'stroke="' + lead + '" stroke-width="4"') + C(178, 110, 15, '#fff3c4', 'stroke="' + lead + '" stroke-width="4"') + C(144, 112, 6, lead) + C(176, 112, 6, lead), 'style="transform-origin:160px 110px"')
        + L(ph > 2 ? 'M148 138Q160 130 172 138' : 'M150 134Q160 140 170 134', '#fff3c4', 4) + (ph ? L('M178 76l10 16l-8 10', '#cfe4ff', 3) : ''));
      if (ph > 1) s += P('M38 292l18-10l4 20z', '#e4574f') + P('M272 300l14-16l10 18z', '#3f8fd2') + P('M96 312l16-6l-4 16z', '#f6d55c') + P('M214 310l12-10l6 14z', '#8e5bc4');
      return s;
    },
    // a theatre curtain with two masks, and an opinion about encores
    encore: function(ph){
      var s = '', red = '#a3243b', dk = '#701529', lt = '#c94158', gold = '#e6bd5a';
      s += P('M42 330C44 250 66 196 84 150C110 96 210 96 236 150C254 196 276 250 278 330z', red);
      for (var i = 0; i < 9; i++){ var x = 58 + i * 25; s += P('M' + x + ' 330C' + (x + 4) + ' 270 ' + f(120 + i * 10) + ' 210 ' + f(128 + i * 8) + ' 168L' + f(134 + i * 8) + ' 168C' + f(132 + i * 9) + ' 220 ' + (x + 15) + ' 270 ' + (x + 13) + ' 330z', i % 2 ? dk : lt, 'opacity=".75"'); }
      for (var t = 0; t < 12; t++) s += R(44 + t * 19.6, 318, 12, 20, gold, 'rx="5"');
      if (ph) s += P('M210 330l10-46l12 46z', '#1a0a10') + (ph > 1 ? P('M86 330l14-70l12 70z', '#1a0a10') + L('M100 262l-10-18M220 284l10-16', dk, 4) : '');
      var tiara = function(x, y, lean){ return '<g transform="translate(' + x + ' ' + y + ') rotate(' + lean + ')">' + P('M-40 8L-46 -22L-24 -6L-14 -36L0 -10L14 -36L24 -6L46 -22L40 8Q0 -4 -40 8z', gold, 'stroke="#8f6a1e" stroke-width="3" stroke-linejoin="round"') + C(0, -4, 6, '#e4574f') + C(-24, 0, 4.5, '#5cc6c0') + C(24, 0, 4.5, '#5cc6c0') + '</g>'; };
      var mask = function(x, y, lean, glad, col, shade){
        var m = P('M-50 -46Q0 -66 50 -46Q56 24 0 66Q-56 24 -50 -46z', col, 'stroke="' + shade + '" stroke-width="5"')
          + G('ba-blink', glad ? P('M-34 -10Q-20 -30 -8 -10Q-20 -18 -34 -10z', '#1a0a10') + P('M34 -10Q20 -30 8 -10Q20 -18 34 -10z', '#1a0a10') : P('M-36 -18Q-20 -26 -8 -8Q-24 -2 -36 -18z', '#1a0a10') + P('M36 -18Q20 -26 8 -8Q24 -2 36 -18z', '#1a0a10'), 'style="transform-origin:0px -12px"')
          + (glad ? P('M-28 14Q0 26 28 14Q20 48 0 50Q-20 48 -28 14z', '#1a0a10') : P('M-24 44Q0 8 24 44Q0 30 -24 44z', '#1a0a10') + P('M-26 0q-7 12 0 17q7-5 0-17z', '#5aa9ff'))
          + C(-32, 8, 7, '#e8909a', 'opacity=".6"') + C(32, 8, 7, '#e8909a', 'opacity=".6"');
        return '<g transform="translate(' + x + ' ' + y + ') rotate(' + lean + ')">' + m + '</g>'; };
      if (ph < 2) s += G('ba-sway', mask(216, 128, 12, false, '#cfd6e6', '#7b86a3') + tiara(228, 76, 14), 'style="transform-origin:216px 200px"');
      else s += '<g transform="translate(64 292) rotate(-64) scale(.8)">' + mask(0, 0, 0, false, '#cfd6e6', '#7b86a3') + L('M-12 -52l10 30l-14 26l16 30', '#3a4258', 5) + '</g>';
      s += G('ba-bob', mask(122, 134, -8, ph < 3, '#fbf1dc', '#b99a5c') + tiara(114, 80, -8) + (ph > 1 ? L('M96 96l16 22l-10 20', '#8f6a1e', 4) : ''));
      s += G('ba-sway', P('M250 236L306 176A78 78 0 0 1 318 258z', '#2f6f8f') + L('M250 236L306 176M250 236L314 200M250 236L319 228M250 236L318 258', gold, 4) + C(250, 236, 9, '#fbf1dc'), 'style="transform-origin:250px 236px"');
      return s;
    },
    // a wind-up kitchen timer who thinks everybody is late
    ding: function(ph){
      var s = '', cx = 160, cy = 208;
      s += G('ba-key', R(286, 200, 22, 12, '#b98a3a') + P('M304 206c0-20 26-22 26-4c0 10-14 10-20 4c6-4 20-4 20 8c0 16-26 12-26-8z', '#e6bd5a', 'transform="translate(-14 0)"'), 'style="transform-origin:296px 206px"');
      s += P('M110 306l-22 22h48l-6-24zM210 306l22 22h-48l6-24z', '#f08a24');
      s += C(cx, cy, 118, '#b9443a') + C(cx, cy, 118, 'none', 'stroke="#7d2a24" stroke-width="6"') + P('M64 160a108 108 0 0 1 84-60', 'none', 'stroke="#e88a7c" stroke-width="10" stroke-linecap="round"');
      s += C(cx, cy + 14, 82, '#fbf4e6', 'stroke="#e6bd5a" stroke-width="7"');
      for (var i = 0; i < 12; i++){ var a = i / 12 * 6.283 - 1.571, r1 = i % 3 ? 68 : 62; s += L('M' + f(cx + Math.cos(a) * r1) + ' ' + f(cy + 14 + Math.sin(a) * r1) + 'L' + f(cx + Math.cos(a) * 74) + ' ' + f(cy + 14 + Math.sin(a) * 74), '#3a2a24', i % 3 ? 3 : 6); }
      // the red wedge is the time that is left
      var ang = [2.1, 1.35, .6, .02][ph], ex = cx + Math.sin(ang * Math.PI / 1.25) * 56, ey = cy + 14 - Math.cos(ang * Math.PI / 1.25) * 56, big = ang / 1.25 > 1 ? 1 : 0;
      s += P('M' + cx + ' ' + (cy + 14) + 'V' + (cy - 42) + 'A56 56 0 ' + big + ' 1 ' + f(ex) + ' ' + f(ey) + 'z', '#e4574f', 'opacity=".85"') + L('M' + cx + ' ' + (cy + 14) + 'L' + f(ex) + ' ' + f(ey), '#3a2a24', 6) + C(cx, cy + 14, 9, '#3a2a24');
      s += P('M42 196C10 190 0 226 18 250C34 246 48 238 54 228z', '#d95a4c', 'class="ba-sway" style="transform-origin:50px 214px"');
      s += G('ba-bob', P('M112 118C104 70 122 34 164 32C206 32 222 72 210 118z', '#d95a4c') + P('M124 38C112 10 138 2 146 20C150 -4 178 -4 180 18C192 4 212 16 200 42Q162 22 124 38z', '#e6bd5a')
        + G('ba-blink', C(142, 76, 14, '#fff') + C(188, 76, 14, '#fff') + C(145, 78, 6, '#1b1210') + C(185, 78, 6, '#1b1210'), 'style="transform-origin:165px 76px"') + L(ph > 1 ? 'M126 58Q142 50 156 60M204 58Q188 50 174 60' : 'M126 56L156 64M204 56L174 64', '#7d2a24', 6)
        + P('M146 92L184 92L165 122z', '#f0a23c') + (ph < 3 ? L('M150 100H180', '#a8641c', 3) : P('M150 100H180L165 116z', '#7a3a10')) + P('M160 120q-10 20 4 24q14-6 6-24z', '#e6bd5a'));
      if (ph) s += L('M84 134l18 14l-6 18l16 10', '#5a1c18', 4) + (ph > 1 ? L('M236 152l-14 20l12 16l-12 22', '#5a1c18', 4) + L('M112 300q-6 20 6 26M204 296q14 10 6 28q-10 4-12-6', '#9aa4ae', 5) : '');
      return s;
    }
  };
  function svg(id, o){
    o = o || {}; var d = DRAW[id]; if (!d) return '';
    var ph = Math.max(0, Math.min(3, o.phase | 0));
    return '<svg class="boss-art' + (o.flat ? ' flat' : '') + (ph === 3 ? ' down' : '') + '" viewBox="0 0 330 340" role="img" aria-label="' + (o.label || '') + '" xmlns="http://www.w3.org/2000/svg">' + d(ph).replace(/ba-gate/g, 'ba-gate' + (o.key || '')) + '</svg>';
  }
  return { svg: svg, ids: Object.keys(DRAW) };
});
