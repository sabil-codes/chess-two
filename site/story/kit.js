// site/story/kit.js: the workshop the story's miniature sets, figures and map are built in. Everything is made in code
// with Three.js: painted textures, wood and stone, arches, columns, lamps, trees, skies, weather. No files to load.
// window.SqKit.make(THREE, opts) -> K. Sizes: a figure is about 1 unit tall, a game table .42 high.
;(function(root){
  'use strict';
  function rnd(seed){ var a = seed | 0 || 7; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function make(T, opts){
    opts = opts || {};
    // colours are written as they look (sRGB). Works with the older and the newer Three.js: colour spaces and the units
    // of light changed between them, so K.LI scales every light and K.modern picks the names.
    var modern = +T.REVISION >= 152, LI = +T.REVISION >= 155 ? Math.PI : 1;
    if (T.ColorManagement){ if (modern) T.ColorManagement.enabled = true; else T.ColorManagement.legacyMode = false; }
    var low = !!opts.low, TAU = Math.PI * 2, K = { T: T, low: low, TAU: TAU, rnd: rnd, modern: modern, LI: LI };
    var texs = {}, mats = {}, geos = {};
    // ---------- painted textures ----------
    function canvasTex(key, w, h, draw, o){
      if (texs[key]) return texs[key];
      var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rnd(key.length * 977 + w));
      var t = new T.CanvasTexture(c); o = o || {}; t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (!o.data){ if (modern) t.colorSpace = 'srgb'; else t.encoding = T.sRGBEncoding; } t.anisotropy = 4;
      return texs[key] = t;
    }
    K.canvasTex = canvasTex;
    // ---------- noise, for surfaces that look made and used ----------
    // tileable value noise: n(u, v) in 0..1 for u, v in 0..1, at a few scales added together (fbm)
    function lattice(P, seed){ var r = rnd(seed), L = new Float32Array(P * P); for (var i = 0; i < L.length; i++) L[i] = r(); return function(x, y){ x *= P; y *= P; var xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); var x0 = (xi % P + P) % P, y0 = (yi % P + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P; return (L[y0 * P + x0] * (1 - u) + L[y0 * P + x1] * u) * (1 - v) + (L[y1 * P + x0] * (1 - u) + L[y1 * P + x1] * u) * v; }; }
    function fbm(seed, base, oct){ var ls = [], a = 1, t = 0; for (var i = 0; i < (oct || 4); i++){ ls.push([lattice(base << i, seed * 13 + i), a]); t += a; a *= .5; } return function(u, v){ var s = 0; for (var i = 0; i < ls.length; i++) s += ls[i][0](u, v) * ls[i][1]; return s / t; }; }
    K.fbm = fbm;
    // multiply a painted picture by soft noise (and a little fine speckle), so no surface is one flat colour
    function age(x, w, h, amt, seed, base){ var d = x.getImageData(0, 0, w, h), a = d.data, n = fbm(seed || 3, base || 4, 5), f = lattice(64, (seed || 3) + 99), i, j;
      for (j = 0; j < h; j++) for (i = 0; i < w; i++){ var k = (j * w + i) * 4, m = 1 + amt * ((n(i / w, j / h) - .5) * 1.6 + (f(i / w * 2 % 1, j / h * 2 % 1) - .5) * .5); a[k] = Math.min(255, a[k] * m); a[k + 1] = Math.min(255, a[k + 1] * m); a[k + 2] = Math.min(255, a[k + 2] * m); }
      x.putImageData(d, 0, 0); }
    K.age = age;
    // grey pictures laid under a colour (they multiply it): plaster mottle with grime near the floor, wood grain, cloth weave,
    // stone, and the faint grain under a figurine's paint. Kept bright (about .9 on average) so colours stay as written.
    var DS = low ? 256 : 512;
    K.detail = function(kind){ return canvasTex('d-' + kind, DS, DS, function(x, w, h){ var d = x.createImageData(w, h), a = d.data, n = fbm(kind.length * 7 + 1, kind === 'grain' || kind === 'paint' ? 2 : 4, 5), f = lattice(128, kind.length + 40), i, j, g;
      for (j = 0; j < h; j++) for (i = 0; i < w; i++){ var u = i / w, v = j / h;
        if (kind === 'mottle') g = .9 + .2 * (n(u, v) - .5) + .07 * (f(u, v) - .5) - .16 * Math.max(0, (v - .78) / .22) * (.7 + .6 * n(u * 3 % 1, .5));
        else if (kind === 'stone') g = .88 + .26 * (n(u, v) - .5) + .12 * (f(u, v) - .5);
        else if (kind === 'grain' || kind === 'paint'){ var t = v * 22 + n(u, v) * 7 + Math.sin(u * TAU * 2) * .4, ring = Math.abs(t % 1 - .5) * 2; ring = ring * ring * (3 - 2 * ring); g = kind === 'grain' ? .76 + .2 * ring + .1 * (n(u * 3 % 1, v) - .5) + .05 * (f(u, v) - .5) : .95 + .025 * ring + .05 * (n(u, v) - .5) + .02 * (f(u, v) - .5); }
        else { var tw = ((i >> 2) + (j >> 2)) % 2 ? 1 : 0; g = .9 + .025 * tw + .14 * (n(u, v) - .5) + .05 * (f(u, v) - .5); }
        g = Math.max(0, Math.min(1, g)) * 255; var k = (j * w + i) * 4; a[k] = a[k + 1] = a[k + 2] = g; a[k + 3] = 255; }
      x.putImageData(d, 0, 0); }); };
    function speckle(x, w, h, r, n, a){ for (var i = 0; i < n; i++){ x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0,' : '255,255,255,') + (r() * a).toFixed(3) + ')'; var s = 1 + r() * 2.5; x.fillRect(r() * w, r() * h, s, s); } }
    // height pictures for bump maps: grain, weave, stone, plaster
    K.bump = {
      wood: function(){ return canvasTex('b-wood', 256, 256, function(x, w, h, r){ x.fillStyle = '#888'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 170; i++){ var y = r() * h, a = .05 + r() * .2; x.strokeStyle = r() < .5 ? 'rgba(20,20,20,' + a + ')' : 'rgba(240,240,240,' + a + ')'; x.lineWidth = .5 + r() * 1.8; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + (r() - .5) * 9, w * .6, y + (r() - .5) * 9, w, y); x.stroke(); } }, { data: 1 }); },
      cloth: function(){ return canvasTex('b-cloth', 128, 128, function(x, w, h){ x.fillStyle = '#777'; x.fillRect(0, 0, w, h); for (var i = 0; i < w; i += 4) for (var j = 0; j < h; j += 4){ x.fillStyle = (i / 4 + j / 4) % 2 ? '#999' : '#5c5c5c'; x.fillRect(i, j, 3, 3); } }, { data: 1 }); },
      stone: function(){ return canvasTex('b-stone', 256, 256, function(x, w, h, r){ x.fillStyle = '#999'; x.fillRect(0, 0, w, h); speckle(x, w, h, r, 2600, .22);
        x.strokeStyle = 'rgba(20,20,20,.75)'; x.lineWidth = 3; for (var row = 0; row < 8; row++){ var y = row * 32; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); for (var k = 0; k < 5; k++){ var X = k * 64 + (row % 2 ? 32 : 0); x.beginPath(); x.moveTo(X, y); x.lineTo(X, y + 32); x.stroke(); } } }, { data: 1 }); },
      plaster: function(){ return canvasTex('b-plaster', 256, 256, function(x, w, h, r){ x.fillStyle = '#888'; x.fillRect(0, 0, w, h); for (var i = 0; i < 260; i++){ var g = r() < .5 ? 0 : 255; x.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + r() * .06 + ')'; x.beginPath(); x.ellipse(r() * w, r() * h, 6 + r() * 26, 3 + r() * 10, r() * 3, 0, TAU); x.fill(); } speckle(x, w, h, r, 900, .12); }, { data: 1 }); }
    };
    // colour pictures. a, b, c are colours; each is cached by its arguments.
    K.tex = {
      checker: function(a, b, n){ n = n || 8; return canvasTex('checker' + a + b + n, 512, 512, function(x, w, h, r){ var s = w / n; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++){ x.fillStyle = (i + j) % 2 ? b : a; x.fillRect(i * s, j * s, s + 1, s + 1); x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0,' : '255,255,255,') + (r() * .06).toFixed(3) + ')'; x.fillRect(i * s, j * s, s, s); x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 1.5; x.strokeRect(i * s + .75, j * s + .75, s - 1.5, s - 1.5); }
        for (var k = 0; k < 60; k++){ x.strokeStyle = r() < .5 ? 'rgba(90,80,70,.16)' : 'rgba(255,250,240,.12)'; x.lineWidth = .6 + r() * 1.6; x.beginPath(); var X = r() * w, Y = r() * h; x.moveTo(X, Y); for (var q = 0; q < 5; q++){ X += (r() - .35) * 70; Y += (r() - .5) * 70; x.lineTo(X, Y); } x.stroke(); } speckle(x, w, h, r, 1800, .05); age(x, w, h, .14, 5); }); }, // stone squares with faint veins
      planks: function(a, b){ return canvasTex('planks' + a + b, 1024, 1024, function(x, w, h, r){ var P = 128; for (var i = 0; i < 8; i++){ x.fillStyle = r() < .5 ? a : b; x.fillRect(0, i * P, w, P); x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0,' : '255,230,200,') + (r() * .1).toFixed(3) + ')'; x.fillRect(0, i * P, w, P); }
        // grain: long wandering lines with darker late-wood, the odd knot
        var gd = x.getImageData(0, 0, w, h), q = gd.data, n = fbm(11, 2, 5), f = lattice(256, 17);
        for (var j = 0; j < h; j++){ var row = j / P | 0, off = row * 3.7; for (var k = 0; k < w; k++){ var u = k / w, v = j / h, t = (v * 8 - row) * 9 + n(u, (v + off) % 1) * 6 + off, ring = Math.abs(t % 1 - .5) * 2, m = .8 + .24 * ring * ring + .06 * (f(u, v) - .5), e = Math.min(1, (j % P) / 3, (P - j % P) / 3), o = (j * w + k) * 4; m *= .55 + .45 * e; q[o] *= m; q[o + 1] *= m; q[o + 2] *= m; } }
        x.putImageData(gd, 0, 0); for (i = 0; i < 8; i++){ for (var c = 0; c < 2; c++){ var X = r() * w; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(X, i * P + 2, 2, P - 4); x.fillStyle = 'rgba(40,30,20,.55)'; x.beginPath(); x.arc(X + 14, i * P + P * .5, 2, 0, TAU); x.fill(); } if (r() < .4){ var kx = r() * w, ky = i * P + 30 + r() * 60, kg = x.createRadialGradient(kx, ky, 1, kx, ky, 12); kg.addColorStop(0, 'rgba(30,15,5,.6)'); kg.addColorStop(1, 'rgba(30,15,5,0)'); x.fillStyle = kg; x.beginPath(); x.ellipse(kx, ky, 18, 9, 0, 0, TAU); x.fill(); } } age(x, w, h, .1, 7, 2); }); },
      parquet: function(a, b){ return canvasTex('parquet' + a + b, 512, 512, function(x, w, h, r){ x.fillStyle = a; x.fillRect(0, 0, w, h); var s = 64; for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++){ var v = (i + j) % 2; for (var k = 0; k < 4; k++){ x.fillStyle = r() < .5 ? a : b; if (v) x.fillRect(i * s, j * s + k * 16, s - 1, 15); else x.fillRect(i * s + k * 16, j * s, 15, s - 1); } } age(x, w, h, .16, 9); }); },
      rug: function(a, b, c){ return canvasTex('rug' + a + b + c, 512, 512, function(x, w, h){ x.fillStyle = a; x.fillRect(0, 0, w, h); [0, 26, 62].forEach(function(m, i){ x.strokeStyle = i % 2 ? b : c; x.lineWidth = i === 1 ? 22 : 7; x.strokeRect(m + 6, m + 6, w - 2 * m - 12, h - 2 * m - 12); });
        for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++){ var X = 128 + i * 64, Y = 128 + j * 64; x.save(); x.translate(X, Y); x.rotate(Math.PI / 4); x.fillStyle = (i + j) % 2 ? b : c; x.fillRect(-16, -16, 32, 32); x.fillStyle = a; x.fillRect(-9, -9, 18, 18); x.fillStyle = (i + j) % 2 ? c : b; x.fillRect(-4, -4, 8, 8); x.restore(); }
        x.fillStyle = b; for (var k = 0; k < 24; k++){ var p = 40 + k * 18.7; x.fillRect(p, 34, 8, 8); x.fillRect(p, h - 42, 8, 8); x.fillRect(34, p, 8, 8); x.fillRect(w - 42, p, 8, 8); }
        var d = x.getImageData(0, 0, w, h), q = d.data, f = lattice(256, 21), n = fbm(23, 3, 4); for (var j = 0; j < h; j++) for (var i2 = 0; i2 < w; i2++){ var o = (j * w + i2) * 4, u = i2 / w, v = j / h, c = Math.hypot(u - .5, v - .5), m = .86 + .1 * f(u, v) + .1 * (n(u, v) - .5) + .08 * Math.max(0, .3 - c); q[o] *= m; q[o + 1] *= m; q[o + 2] *= m; } x.putImageData(d, 0, 0); }); }, // wool: every knot a little different, worn paler where feet go
      tiles: function(a, b, c){ return canvasTex('tiles' + a + b + c, 512, 512, function(x, w, h){ x.fillStyle = a; x.fillRect(0, 0, w, h); var s = 128; for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++){ x.save(); x.translate(i * s + 64, j * s + 64); x.fillStyle = b; for (var k = 0; k < 8; k++){ x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(0, -10); x.lineTo(13, -44); x.lineTo(0, -60); x.lineTo(-13, -44); x.fill(); } x.fillStyle = c; x.beginPath(); x.arc(0, 0, 15, 0, TAU); x.fill(); x.restore(); x.fillStyle = 'rgba(' + ((i * 7 + j * 3) % 2 ? '60,40,20,' : '255,250,235,') + (.04 + ((i * 5 + j * 11) % 7) * .012).toFixed(3) + ')'; x.fillRect(i * s, j * s, s, s); var gl2 = x.createLinearGradient(i * s, j * s, i * s + s, j * s + s); gl2.addColorStop(0, 'rgba(255,255,255,.08)'); gl2.addColorStop(.5, 'rgba(255,255,255,0)'); gl2.addColorStop(1, 'rgba(0,0,0,.08)'); x.fillStyle = gl2; x.fillRect(i * s, j * s, s, s); x.strokeStyle = 'rgba(70,58,44,.75)'; x.lineWidth = 5; x.strokeRect(i * s, j * s, s, s); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1.5; x.strokeRect(i * s + 3.5, j * s + 3.5, s - 7, s - 7); } age(x, w, h, .18, 13); }); }, // glazed tiles: each fired a little differently, set in grout
      marble: function(a, b){ return canvasTex('marble' + a + b, 512, 512, function(x, w, h, r){ x.fillStyle = a; x.fillRect(0, 0, w, h); for (var i = 0; i < 34; i++){ x.strokeStyle = b; x.globalAlpha = .06 + r() * .2; x.lineWidth = .6 + r() * 3; x.beginPath(); var X = r() * w, Y = r() * h; x.moveTo(X, Y); for (var k = 0; k < 5; k++){ X += (r() - .3) * 130; Y += (r() - .5) * 130; x.lineTo(X, Y); } x.stroke(); } x.globalAlpha = 1; age(x, w, h, .08, 15, 3); }); },
      stone: function(a, b){ return canvasTex('stone' + a + b, 512, 512, function(x, w, h, r){ x.fillStyle = b; x.fillRect(0, 0, w, h); for (var row = 0; row < 8; row++) for (var k = -1; k < 5; k++){ var X = k * 128 + (row % 2 ? 64 : 0), y = row * 64; x.fillStyle = a; x.globalAlpha = .72 + r() * .28; x.fillRect(X + 3, y + 3, 122, 58); x.globalAlpha = 1; var sg = x.createLinearGradient(0, y, 0, y + 64); sg.addColorStop(0, 'rgba(255,245,225,.12)'); sg.addColorStop(.15, 'rgba(255,245,225,0)'); sg.addColorStop(.85, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = sg; x.fillRect(X + 3, y + 3, 122, 58); } speckle(x, w, h, r, 4200, .1); age(x, w, h, .22, 19); }); }, // dressed blocks, lit on top and shaded under, weathered
      damask: function(a, b){ return canvasTex('damask' + a + b, 256, 256, function(x, w, h){ x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; [[64, 64], [192, 192]].forEach(function(p){ x.save(); x.translate(p[0], p[1]); for (var k = 0; k < 6; k++){ x.rotate(TAU / 6); x.beginPath(); x.ellipse(0, -26, 8, 20, 0, 0, TAU); x.fill(); } x.beginPath(); x.arc(0, 0, 8, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-5, 40); x.lineTo(5, 40); x.lineTo(0, 62); x.fill(); x.restore(); }); age(x, w, h, .14, 25, 2); }); },
      books: function(){ return canvasTex('books', 512, 512, function(x, w, h, r){ x.fillStyle = '#1c120b'; x.fillRect(0, 0, w, h); var cs = ['#6b2f22', '#2f4a3a', '#37405e', '#7a5a2a', '#4a2a3e', '#8a7a58', '#23323a']; for (var s = 0; s < 6; s++){ var y = s * 85 + 8, X = 4; while (X < w - 10){ var bw = 8 + r() * 16, bh = 52 + r() * 22; x.fillStyle = cs[Math.floor(r() * cs.length)]; x.fillRect(X, y + 74 - bh, bw, bh); x.fillStyle = 'rgba(230,190,110,.6)'; x.fillRect(X + 1, y + 74 - bh + 9, bw - 2, 2); x.fillRect(X + 1, y + 74 - 14, bw - 2, 2); X += bw + 1; } x.fillStyle = '#3a2718'; x.fillRect(0, y + 74, w, 7); } }); },
      zodiac: function(){ return canvasTex('zodiac', 1024, 512, function(x, w, h, r){ var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#10244d'); g.addColorStop(1, '#24457a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#f4d98a'; for (var i = 0; i < 420; i++){ var s = r() < .1 ? 3 : 1.3; x.beginPath(); x.arc(r() * w, r() * h, s, 0, TAU); x.fill(); }
        x.strokeStyle = 'rgba(244,217,138,.85)'; x.lineWidth = 2.5; for (var k = 0; k < 9; k++){ var X = 70 + k * 108, Y = 120 + r() * 260; x.beginPath(); x.moveTo(X, Y); for (var j = 0; j < 5; j++){ X += (r() - .5) * 90; Y += (r() - .5) * 90; x.lineTo(X, Y); x.fillRect(X - 3, Y - 3, 6, 6); } x.stroke(); } }); },
      windows: function(a, b, on){ return canvasTex('win' + a + b + on, 256, 512, function(x, w, h, r){ x.fillStyle = a; x.fillRect(0, 0, w, h); for (var i = 0; i < 8; i++) for (var j = 0; j < 20; j++){ x.fillStyle = r() < on ? b : 'rgba(0,0,0,.35)'; x.globalAlpha = .55 + r() * .45; x.fillRect(i * 32 + 6, j * 25.6 + 5, 20, 15); } x.globalAlpha = 1; }); },
      demo: function(){ return canvasTex('demo', 512, 512, function(x, w, h){ x.fillStyle = '#d9c79c'; x.fillRect(0, 0, w, h); var s = 58, o = 24; for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++){ x.fillStyle = (i + j) % 2 ? '#7a5236' : '#ead9b0'; x.fillRect(o + i * s, o + j * s, s, s); } var g = '\u265C\u265E\u265D\u265B\u265A\u265D\u265E\u265C', q = [[4, 4, '\u265F', 0], [4, 3, '\u265F', 1], [5, 5, '\u265E', 0], [2, 2, '\u265E', 1], [1, 3, '\u265D', 0]]; x.font = '50px "DejaVu Sans","Segoe UI Symbol",serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (var k = 0; k < 8; k++){ x.fillStyle = '#1b1512'; if (k !== 1) x.fillText(g[k], o + k * s + 29, o + 31); if (k !== 4) x.fillText('\u265F', o + k * s + 29, o + s + 31); x.fillStyle = '#fbf6e6'; if (k !== 5 && k !== 6) x.fillText(g[k], o + k * s + 29, o + 7 * s + 31); if (k !== 4) x.fillText('\u265F', o + k * s + 29, o + 6 * s + 31); } q.forEach(function(p){ x.fillStyle = p[3] ? '#1b1512' : '#fbf6e6'; x.fillText(p[2], o + p[0] * s + 29, o + p[1] * s + 31); }); }); },
      blob: function(){ return canvasTex('blob', 128, 128, function(x){ var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.35, 'rgba(0,0,0,.7)'); g.addColorStop(.7, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { clamp: 1 }); },
      glow: function(){ return canvasTex('glow', 128, 128, function(x){ var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { clamp: 1 }); },
      shaft: function(){ return canvasTex('shaft', 64, 256, function(x, w, h){ var im = x.createImageData(w, h); for (var j = 0; j < h; j++) for (var i = 0; i < w; i++){ var u = i / w * 2 - 1, v = j / h, a = Math.pow(1 - u * u, 2) * Math.pow(1 - v, 1.3) * Math.min(1, v * 14), k = (j * w + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = a * 255; } x.putImageData(im, 0, 0); }, { clamp: 1 }); }
    };
    // ---------- materials: cached by colour and options ----------
    // o: rough, metal, clear (lacquer), bump ('wood'|'cloth'|'stone'|'plaster'), bs (bump strength), map, rep [u, v], glow, gi, side2, op
    K.mat = function(col, o){
      o = o || {}; var key = col + Object.keys(o).map(function(k){ var v = o[k]; return k + ':' + (v && v.isTexture ? v.uuid : JSON.stringify(v)); }).join(); // a texture by its id: JSON would turn every picture into text first
      if (mats[key]) return mats[key];
      var phys = !low && (o.clear || o.trans), p = { color: o.map && !col ? 0xffffff : col, roughness: o.rough === undefined ? .72 : o.rough, metalness: o.metal || 0 };
      if (phys){ p.clearcoat = o.clear || 0; p.clearcoatRoughness = .28; }
      if (col && !o.glow && typeof col === 'string'){ var cc = new T.Color(col), hi = Math.max(cc.r, cc.g, cc.b); if (hi > .62) p.color = cc.multiplyScalar(.62 / hi + (1 - .62 / hi) * .35); } // real paint and ivory reflect at most about four fifths of the light: whites keep their detail under the lamps
      var m = new (phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(p);
      if (o.clear && low) m.roughness = Math.min(m.roughness, .45);
      var dk = o.detail !== undefined ? o.detail : o.map ? null : { wood: 'grain', plaster: 'mottle', stone: 'stone', cloth: 'weave' }[o.bump];
      if (o.map){ var t = o.map; if (o.rep){ t = t.clone(); t.repeat.set(o.rep[0], o.rep[1]); t.needsUpdate = true; } m.map = t; }
      else if (dk){ var dt = K.detail(dk), dr = o.drep || o.brep; if (dr){ dt = dt.clone(); dt.repeat.set(dr[0], dr[1]); dt.needsUpdate = true; } m.map = dt; } // the colour, laid over a grey picture of the material
      if (o.bump && !low){ var b = K.bump[o.bump](); if (o.brep){ b = b.clone(); b.repeat.set(o.brep[0], o.brep[1]); b.needsUpdate = true; } m.bumpMap = b; m.bumpScale = o.bs === undefined ? .0035 : o.bs;
        // the same grain varies the sheen a little, as on handled wood and worn lacquer (the map scales roughness, so lift it to keep the average)
        if (o.detail === 'paint' || o.bump === 'cloth') m.bumpScale *= .45; // fine lacquer and small weaves: a hint, never stripes
        else if (!o.metal){ m.roughnessMap = b; m.roughness = Math.min(1, m.roughness * 1.45); } }
      if (o.glow){ m.emissive = new T.Color(o.glow); m.emissiveIntensity = o.gi === undefined ? 1 : o.gi; if (o.map && o.gmap) m.emissiveMap = m.map; }
      if (o.side2) m.side = T.DoubleSide;
      if (o.op !== undefined){ m.transparent = true; m.opacity = o.op; m.depthWrite = o.op > .6; }
      if (o.flat) m.flatShading = true;
      m.envMapIntensity = o.env !== undefined ? o.env : o.clear ? .45 : .22; // the room's reflections: lacquer shows them, matt paint and cloth barely, so shadows stay shadows
      return mats[key] = m;
    };
    K.wood = function(c, o){ return K.mat(c, Object.assign({ rough: .5, clear: .35, bump: 'wood' }, o)); };
    K.gold = function(c){ return K.mat(c || '#d9a441', { rough: .3, metal: .9, env: 1.1 }); };
    K.light = function(c, gi){ return K.mat('#000000', { glow: c, gi: gi || 2 }); };
    // ---------- shapes ----------
    var geo = function(key, f){ return geos[key] || (geos[key] = f()); };
    function put(m, x, y, z){ m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; return m; }
    K.put = put;
    K.box = function(w, h, d, m, x, y, z){ return put(new T.Mesh(geo('b' + [w, h, d], function(){ return new T.BoxGeometry(w, h, d); }), m), x, y, z); };
    K.cyl = function(a, b, h, m, x, y, z, s){ s = s || 20; return put(new T.Mesh(geo('c' + [a, b, h, s], function(){ return new T.CylinderGeometry(a, b, h, s); }), m), x, y, z); };
    K.sph = function(r, m, x, y, z, s){ s = s || 20; return put(new T.Mesh(geo('s' + [r, s], function(){ return new T.SphereGeometry(r, s, Math.round(s * .7)); }), m), x, y, z); };
    K.cone = function(r, h, m, x, y, z, s){ s = s || 18; return put(new T.Mesh(geo('k' + [r, h, s], function(){ return new T.ConeGeometry(r, h, s); }), m), x, y, z); };
    K.tor = function(r, t, m, x, y, z, a){ return put(new T.Mesh(geo('t' + [r, t, a || 0], function(){ return new T.TorusGeometry(r, t, 10, 30, a || TAU); }), m), x, y, z); };
    K.lathe = function(pts, m, x, y, z, s){ s = s || 28; return put(new T.Mesh(geo('l' + pts.join() + s, function(){ return new T.LatheGeometry(pts.map(function(p){ return new T.Vector2(Math.max(p[0], .0001), p[1]); }), s); }), m), x, y, z); };
    // a smooth lathe through its points
    K.turn = function(pts, m, x, y, z, s, n){ var key = 'tn' + pts.join() + (s || 28), g = geo(key, function(){ var c = new T.SplineCurve(pts.map(function(p){ return new T.Vector2(p[0], p[1]); })), q = c.getPoints(n || pts.length * 6); q.forEach(function(v){ v.x = Math.max(v.x, .0001); }); return new T.LatheGeometry(q, s || 28); }); return put(new T.Mesh(g, m), x, y, z); };
    K.pln = function(w, h, m, x, y, z, flat){ var g = geo('p' + [w, h, flat ? 1 : 0], function(){ var q = new T.PlaneGeometry(w, h); if (flat) q.rotateX(-Math.PI / 2); return q; }); var me = put(new T.Mesh(g, m), x, y, z); me.castShadow = false; return me; };
    K.ext = function(shape, depth, m, x, y, z, bevel){ var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 2, curveSegments: 14 }); return put(new T.Mesh(g, m), x, y, z); };
    // the soft dark where a thing stands on something (a figure on the floor, a piece on the board): w by d, flat, a little above
    var blobM = {}; K.blob = function(w, d, a, y){ a = a || .55; var m = blobM[a] || (blobM[a] = new T.MeshBasicMaterial({ map: K.tex.blob(), color: 0x000000, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), me = new T.Mesh(geo('blob', function(){ return new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); }), m); me.scale.set(w, 1, d); me.position.y = y || .003; me.renderOrder = 1; me.userData.blob = 1; return me; };
    K.grp = function(){ var g = new T.Group(); for (var i = 0; i < arguments.length; i++) if (arguments[i]) g.add(arguments[i]); return g; };
    K.at = function(o, x, y, z, ry, s){ if (x !== undefined) o.position.set(x || 0, y || 0, z || 0); if (ry) o.rotation.y = ry; if (s) o.scale.setScalar(s); return o; };
    // many copies of one mesh (columns, tiles, pews): places = [[x, y, z, ry, s]]
    K.many = function(g, m, places){ var im = new T.InstancedMesh(g, m, places.length), d = new T.Object3D(); places.forEach(function(p, i){ d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3] || 0, 0); if (Array.isArray(p[4])) d.scale.fromArray(p[4]); else d.scale.setScalar(p[4] || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im; };
    // ---------- architecture ----------
    function archPath(p, x0, w, h, kind){ // an opening's outline, from its left foot round to its right foot, on path p
      var r = w / 2, cx = x0 + r, s;
      p.moveTo(x0, 0);
      if (kind === 'flat'){ p.lineTo(x0, h); p.lineTo(x0 + w, h); }
      else if (kind === 'pointed'){ s = h - r * 1.45; p.lineTo(x0, s); p.quadraticCurveTo(x0 + r * .08, s + r * .95, cx, h); p.quadraticCurveTo(x0 + w - r * .08, s + r * .95, x0 + w, s); }
      else if (kind === 'horseshoe'){ s = h - r * 1.25; p.lineTo(x0 + r * .16, 0); p.lineTo(x0 + r * .16, s - r * .35); p.quadraticCurveTo(x0 - r * .06, s - r * .1, x0, s + r * .3); p.quadraticCurveTo(x0 + r * .12, h, cx, h); p.quadraticCurveTo(x0 + w - r * .12, h, x0 + w, s + r * .3); p.quadraticCurveTo(x0 + w + r * .06, s - r * .1, x0 + w - r * .16, s - r * .35); p.lineTo(x0 + w - r * .16, 0); }
      else if (kind === 'lobed'){ s = h - r * 1.3; p.lineTo(x0, s); var L = 7; for (var i = 0; i < L; i++){ var a0 = Math.PI - i / L * Math.PI, a1 = Math.PI - (i + 1) / L * Math.PI, am = (a0 + a1) / 2; p.quadraticCurveTo(cx + Math.cos(am) * r * 1.18, s + Math.sin(am) * r * 1.5, cx + Math.cos(a1) * r, s + Math.sin(a1) * r * 1.3); } }
      else { s = h - r; p.lineTo(x0, s); p.absarc(cx, s, r, Math.PI, 0, true); }
      p.lineTo(kind === 'horseshoe' ? x0 + w - r * .16 : x0 + w, 0);
    }
    // a wall with n arched openings along x, centred: {n, w (opening), gap, h (opening), H (wall), d (depth), kind}
    K.arcade = function(o, m){
      var n = o.n, w = o.w, gap = o.gap, W = n * w + (n + 1) * gap, sh = new T.Shape(), H = o.H, x = -W / 2;
      sh.moveTo(x, H); sh.lineTo(x, 0); x += gap;
      for (var i = 0; i < n; i++){ var q = new T.Path(); sh.lineTo(x + (o.kind === 'horseshoe' ? w * .08 : 0), 0); archPath(q, x, w, o.h, o.kind); q.getPoints(16).forEach(function(v){ sh.lineTo(v.x, v.y); }); x += w + gap; }
      sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H);
      var g = new T.ExtrudeGeometry(sh, { depth: o.d || .3, bevelEnabled: false, curveSegments: 10 }), uv = g.attributes.uv; for (var k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (o.uv || .35), uv.getY(k) * (o.uv || .35));
      var me = put(new T.Mesh(g, m), 0, 0, -(o.d || .3) / 2), gr = K.grp(me); gr.userData.W = W;
      if (o.trim){ for (i = 0; i < n; i++){ var X = -W / 2 + gap + i * (w + gap), t = new T.Path(); archPath(t, X, w, o.h, o.kind); var pts = t.getPoints(20).map(function(v){ return new T.Vector3(v.x, v.y, (o.d || .3) / 2 + .01); }); var tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', .1), 60, o.tw || .025, 6), o.trim); tube.castShadow = true; gr.add(tube); } }
      if (o.stripes){ // two-coloured wedges round each arch, as in Cordoba
        for (i = 0; i < n; i++){ var sx = -W / 2 + gap + i * (w + gap) + w / 2, r = w / 2, sy = o.h - r * 1.1, L = 13; for (var j = 0; j < L; j++){ var a = Math.PI * (j + .5) / L, b = K.box(.09, .3, (o.d || .3) + .03, j % 2 ? o.stripes : m); b.position.set(sx + Math.cos(a) * (r + .14), sy + Math.sin(a) * (r * 1.1 + .14), 0); b.rotation.z = a - Math.PI / 2; b.scale.x = r * Math.PI / L / .075; gr.add(b); } } }
      return gr;
    };
    K.column = function(h, r, kind, m, m2){
      m2 = m2 || m; var g = K.grp();
      if (kind === 'twist'){ var pts = [], n = 40, tw = new T.CylinderGeometry(r, r, h * .8, 14, 30), pos = tw.attributes.position; for (var i = 0; i < pos.count; i++){ var a = Math.atan2(pos.getZ(i), pos.getX(i)), y = pos.getY(i), q = 1 + .16 * Math.sin(a * 4 + y * 9); pos.setX(i, pos.getX(i) * q); pos.setZ(i, pos.getZ(i) * q); } tw.computeVertexNormals(); g.add(put(new T.Mesh(tw, m), 0, h * .5, 0)); }
      else if (kind === 'wood') g.add(K.cyl(r * .85, r, h * .86, m, 0, h * .47, 0, 14), K.box(r * 3.4, h * .05, r * 3.4, m2, 0, h * .93, 0), K.box(r * 4.6, h * .035, r * 2.4, m2, 0, h * .975, 0));
      else if (kind === 'bulb') g.add(K.turn([[r * .7, 0], [r * 1.5, h * .08], [r * .8, h * .16], [r, h * .3], [r * .8, h * .7], [r * .9, h * .8], [r * 1.7, h * .9], [r * 1.2, h]], m));
      else g.add(K.cyl(r * .85, r, h * .84, m, 0, h * .48, 0, 18));
      if (kind !== 'wood' && kind !== 'bulb') g.add(K.box(r * 3, h * .05, r * 3, m2, 0, h * .025, 0), K.cyl(r * 1.35, r * 1.2, h * .03, m2, 0, h * .065, 0), K.cyl(r * 1.5, r * .9, h * .07, m2, 0, h * .925, 0), K.box(r * 3.2, h * .04, r * 3.2, m2, 0, h * .98, 0));
      return g;
    };
    // a framed window onto a glowing outside: kind as arches
    K.window = function(w, h, kind, frame, glass, bars){
      var sh = new T.Shape(); archPath(sh, -w / 2, w, h, kind || 'flat'); var sg = new T.ShapeGeometry(sh, 16), uv = sg.attributes.uv, ps = sg.attributes.position; for (var k = 0; k < uv.count; k++) uv.setXY(k, ps.getX(k) / w + .5, ps.getY(k) / h); /* the glass's picture spans the window once */ var g = K.grp(), pane = new T.Mesh(sg, glass); g.add(pane);
      var pts = sh.getPoints(20).map(function(v){ return new T.Vector3(v.x, v.y, .02); }); pts.push(pts[0].clone()); var tb = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', .02), 70, .035, 5), frame); tb.castShadow = true; g.add(tb);
      bars = bars || [2, 3]; for (var i = 1; i < bars[0]; i++) g.add(K.box(.025, h * .97, .03, frame, -w / 2 + w * i / bars[0], h * .485, .02)); for (i = 1; i < bars[1]; i++) g.add(K.box(w * .97, .025, .03, frame, 0, h * i / bars[1], .02));
      return g;
    };
    // roofs with a curve, for Song and Nara halls
    K.sweepRoof = function(w, d, h, m, ridge){
      var n = 12, geo2 = new T.PlaneGeometry(1, 1, n, n), g = K.grp();
      [1, -1].forEach(function(s){ var q = geo2.clone(), p = q.attributes.position; for (var i = 0; i < p.count; i++){ var u = p.getX(i) * 2, v = p.getY(i) + .5, lift = Math.pow(Math.abs(u), 3) * .22 * h * (1 - v); p.setXYZ(i, u * w / 2 * (1 - v * .12), h * Math.pow(v, 1.6) + lift, s * d / 2 * (1 - v)); } q.computeVertexNormals(); g.add(put(new T.Mesh(q, m))); });
      g.add(K.box(w * .92, h * .1, .12, ridge || m, 0, h * 1.02, 0)); return g;
    };
    // ---------- light sources you can see ----------
    function flame(s, c){ var sp = new T.Sprite(new T.SpriteMaterial({ map: K.tex.glow(), color: c || '#ffb347', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); sp.scale.setScalar(s); return sp; }
    K.glow = flame;
    K.anim = []; // per-scene list of functions(t, dt); sets push to it
    K.candle = function(h, S){ var g = K.grp(K.cyl(.018, .02, h, K.mat('#efe3c4', { rough: .6, glow: '#ff9a3c', gi: .18 }), 0, h / 2, 0, 10)), f = K.put(new T.Mesh(geo('flame', function(){ return new T.SphereGeometry(.013, 8, 8).scale(1, 2.2, 1); }), K.light('#ffd08a', 5)), 0, h + .03, 0), gl = flame(.32); f.castShadow = false; gl.position.y = h + .035; g.add(f, gl); var o = h * 91.7; K.anim.push(function(t){ var k = .86 + .14 * Math.sin(t * 11 + o) * Math.sin(t * 7.3 + o * 2); f.scale.set(k, k, k); gl.material.opacity = .75 * k; }); return g; };
    K.lantern = function(kind, c, s){ s = s || 1; var g = K.grp(), body, gl = flame(1.05 * s, c || '#ffb45e'); gl.material.opacity = .55;
      if (kind === 'paper') body = K.grp(K.turn([[.05, 0], [.15, .05], [.17, .16], [.15, .27], [.05, .32]], K.mat(c || '#e9503a', { glow: c || '#e9503a', gi: 1.1, rough: .9 }), 0, -.16, 0, 14), K.cyl(.055, .055, .02, K.wood('#2a1a10'), 0, .17, 0), K.cyl(.055, .055, .02, K.wood('#2a1a10'), 0, -.17, 0), K.cyl(.004, .02, .14, K.gold(), 0, -.25, 0, 6));
      else if (kind === 'brass') body = K.grp(K.turn([[.01, -.16], [.06, -.12], [.11, 0], [.05, .09], [.07, .14]], K.mat('#c98d3a', { metal: .85, rough: .35, glow: '#ff9a3c', gi: .5 }), 0, 0, 0, 16), K.sph(.04, K.light('#ffd9a0', 4), 0, .02, 0, 10));
      else if (kind === 'gas') body = K.grp(K.sph(.075, K.light('#ffe2b0', 2.6), 0, 0, 0, 16), K.cyl(.05, .03, .04, K.gold('#a8812e'), 0, -.085, 0), K.cyl(.012, .012, .2, K.gold('#a8812e'), 0, -.2, 0, 8));
      else if (kind === 'shade') body = K.grp(K.cyl(.05, .2, .14, K.mat(c || '#2f6b4a', { rough: .35, clear: .8, side2: 1 }), 0, .02, 0, 24), K.sph(.05, K.light('#ffe6b8', 4), 0, -.03, 0, 12));
      else body = K.grp(K.box(.13, .2, .13, K.mat('#241a12', { rough: .5 }), 0, 0, 0), K.box(.1, .16, .135, K.light(c || '#ffc36b', 2), 0, 0, 0), K.box(.135, .16, .1, K.light(c || '#ffc36b', 2), 0, 0, 0));
      g.add(body, gl); g.scale.setScalar(s); if (kind === 'brass' || kind === 'paper'){ var o = Math.random() * 9; K.anim.push(function(t){ g.rotation.z = Math.sin(t * .9 + o) * .035; }); } return g; };
    K.chandelier = function(n, r, c){ var g = K.grp(K.tor(r, .016, K.gold(), 0, 0, 0), K.cyl(.012, .012, .7, K.gold(), 0, .35, 0), K.turn([[.01, -.16], [.05, -.1], [.03, 0], [.06, .1], [.01, .2]], K.gold())); g.children[0].rotation.x = Math.PI / 2; for (var i = 0; i < n; i++){ var a = i / n * TAU, l = K.candle(.1); l.position.set(Math.cos(a) * r, .01, Math.sin(a) * r); g.add(l); } return g; };
    // ---------- furniture ----------
    K.table = function(kind, w, d, h){ h = h || .42; var g = K.grp(), wd = K.wood('#5b3520'), dk = K.wood('#3a2014');
      if (kind === 'marble'){ g.add(K.cyl(w / 2, w / 2, .03, K.mat('', { map: K.tex.marble('#e9e6df', '#777a80'), rough: .2, clear: .6 }), 0, h - .015, 0, 48), K.turn([[.2, 0], [.18, .03], [.05, .07], [.03, .2], [.05, h - .08], [.12, h - .03]], K.mat('#1d1c1e', { metal: .7, rough: .45 }))); }
      else if (kind === 'low'){ g.add(K.box(w, .035, d, wd, 0, h - .017, 0)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(p){ g.add(K.box(.05, h - .03, .05, dk, p[0] * (w / 2 - .06), (h - .03) / 2, p[1] * (d / 2 - .06))); }); }
      else if (kind === 'block') g.add(K.box(w, h, d, K.mat('', { map: K.tex.marble('#2c3342', '#8a98b4'), rough: .25, clear: .7 }), 0, h / 2, 0));
      else if (kind === 'cloth'){ g.add(K.cyl(w / 2, w / 2 + .04, h, K.mat('#6e1f28', { rough: .95, bump: 'cloth' }), 0, h / 2, 0, 40), K.cyl(w / 2 + .012, w / 2 + .012, .02, K.gold('#b98a35'), 0, h - .03, 0, 40)); }
      else if (kind === 'metal') g.add(K.box(w, .03, d, K.mat('#c9ced6', { rough: .3, metal: .2, clear: .6 }), 0, h - .015, 0), K.box(.05, h, .05, K.mat('#444a55', { metal: .8, rough: .35 }), -w / 2 + .1, h / 2, 0), K.box(.05, h, .05, K.mat('#444a55', { metal: .8, rough: .35 }), w / 2 - .1, h / 2, 0));
      else { g.add(K.box(w, .04, d, wd, 0, h - .02, 0), K.box(w - .1, .05, d - .1, dk, 0, h - .065, 0)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(p){ g.add(K.turn([[.022, 0], [.036, .05], [.02, .1], [.034, .2], [.024, .3], [.034, h - .06]], wd, p[0] * (w / 2 - .08), 0, p[1] * (d / 2 - .08), 12)); }); }
      return g; };
    K.chair = function(c, c2){ var w = K.wood(c || '#4a2b1a'), g = K.grp(K.box(.3, .03, .3, K.mat(c2 || '#7a2f35', { rough: .9, bump: 'cloth' }), 0, .28, 0), K.box(.3, .36, .03, w, 0, .47, -.14)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(p){ g.add(K.cyl(.014, .012, .28, w, p[0] * .13, .14, p[1] * .13, 8)); }); return g; };
    // ---------- plants and land ----------
    K.tree = function(kind, h, c){ var g = K.grp(), r = rnd(Math.round(h * 1000)), i, tr = K.mat('#5a4230', { rough: .95, bump: 'wood' });
      if (kind === 'palm'){ var pts = []; for (i = 0; i <= 6; i++) pts.push(new T.Vector3(Math.sin(i / 6 * 1.1) * h * .14, i / 6 * h, 0)); g.add(put(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, h * .022, 7), tr))); var top = pts[6], lf = K.mat(c || '#4f7a3a', { rough: .8, side2: 1 });
        for (i = 0; i < 11; i++){ var a = i / 11 * TAU, L = h * .42, lg = new T.PlaneGeometry(L, h * .08, 8, 1), p = lg.attributes.position; for (var k = 0; k < p.count; k++){ var u = (p.getX(k) + L / 2) / L; p.setXYZ(k, u * L, .06 * h * Math.sin(u * 2) - u * u * h * .2, p.getY(k) * (1 - u * .8) * 1.3); } lg.computeVertexNormals(); var m = put(new T.Mesh(lg, lf), top.x, top.y, 0); m.rotation.y = a; g.add(m); } }
      else if (kind === 'pine'){ g.add(K.cyl(h * .02, h * .035, h * .3, tr, 0, h * .15, 0, 8)); for (i = 0; i < 4; i++) g.add(K.cone(h * (.22 - i * .045), h * .34, K.mat(c || '#28453a', { rough: .95, flat: 1 }), 0, h * (.36 + i * .17), 0, 9)); }
      else if (kind === 'cypress') g.add(K.turn([[.01, 0], [h * .09, h * .15], [h * .1, h * .4], [h * .06, h * .75], [.005, h]], K.mat(c || '#2f4a34', { rough: .95 }), 0, 0, 0, 10));
      else { g.add(K.cyl(h * .025, h * .05, h * .55, tr, 0, h * .27, 0, 8)); var fm = K.mat(c || '#5d8a45', { rough: .95, flat: 1 }); for (i = 0; i < 9; i++){ var b = K.sph(h * (.13 + r() * .09), fm, (r() - .5) * h * .42, h * (.58 + r() * .3), (r() - .5) * h * .42, 8); g.add(b); }
        if (kind === 'orange') for (i = 0; i < 16; i++) g.add(K.sph(h * .022, K.mat('#f08a24', { rough: .5 }), (r() - .5) * h * .6, h * (.52 + r() * .4), (r() - .5) * h * .6, 8)); }
      return g; };
    // a painted backdrop is never one flat colour: a little darker at the top, paler at the foot where the air is thicker
    K.haze = function(g, top, base){ var p = g.attributes.position, n = p.count, lo = Infinity, hi = -Infinity, i, c = new Float32Array(n * 3); for (i = 0; i < n; i++){ lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); } lo = Math.max(lo, 0);
      for (i = 0; i < n; i++){ var k = Math.max(0, Math.min(1, (p.getY(i) - lo) / Math.max(.001, hi - lo))), f = (base || 1.28) + ((top || .86) - (base || 1.28)) * Math.sqrt(k); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f; } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
    // a jagged or rolling line of hills as a flat cut-out; kind 'peaks' | 'hills' | 'dunes'
    K.ridge = function(w, h, c, kind, seed){ var r = rnd(seed || 3), s = new T.Shape(), n = kind === 'peaks' ? 14 : 40, pts = []; s.moveTo(-w / 2, -1); for (var i = 0; i <= n; i++){ var u = i / n, y = kind === 'peaks' ? (i % 2 ? .55 + r() * .45 : .12 + r() * .3) : .5 + .3 * Math.sin(u * 9 + (seed || 0)) + .2 * Math.sin(u * 21 + (seed || 0) * 2); s.lineTo(-w / 2 + u * w, y * h); pts.push([-w / 2 + u * w, y * h]); } s.lineTo(w / 2, -1); var m = new T.Mesh(K.haze(new T.ShapeGeometry(s)), new T.MeshBasicMaterial({ color: c, vertexColors: true })), g = K.grp(m);
      if (kind === 'peaks'){ pts.forEach(function(p, i){ if (i % 2 === 0 || i === 0 || i === n) return; var cap = new T.Shape(), q = pts[i - 1], z = pts[i + 1], k = .34; cap.moveTo(p[0], p[1]); cap.lineTo(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k); cap.lineTo(p[0] - (p[0] - q[0]) * k * .3, p[1] - h * .1); cap.lineTo(p[0] + (z[0] - p[0]) * k * .2, p[1] - h * .16); cap.lineTo(p[0] + (z[0] - p[0]) * k, p[1] + (z[1] - p[1]) * k); g.add(put(new T.Mesh(new T.ShapeGeometry(cap), new T.MeshBasicMaterial({ color: '#eaf0f6' })), 0, 0, .01)); }); }
      return g; };
    // flat cut-out skyline from a list: [kind, x, width, height]; kinds: box, gable, dome, onion, tower, spire, minaret, pagoda, step
    K.skyline = function(list, c, lit){ var m = new T.MeshBasicMaterial({ color: c, vertexColors: true }), g = K.grp(), lm = lit && new T.MeshBasicMaterial({ color: lit }), r = rnd(list.length * 31);
      list.forEach(function(b){ var k = b[0], x = b[1], w = b[2], h = b[3], s = new T.Shape(), i; s.moveTo(x - w / 2, -1);
        if (k === 'gable'){ s.lineTo(x - w / 2, h * .7); s.lineTo(x, h); s.lineTo(x + w / 2, h * .7); }
        else if (k === 'step'){ s.lineTo(x - w / 2, h * .7); for (i = 0; i < 4; i++){ s.lineTo(x - w / 2 + w * .12 * i, h * (.7 + .075 * (i + 1))); s.lineTo(x - w / 2 + w * .12 * (i + 1), h * (.7 + .075 * (i + 1))); } for (i = 3; i >= 0; i--){ s.lineTo(x + w / 2 - w * .12 * (i + 1), h * (.7 + .075 * (i + 1))); s.lineTo(x + w / 2 - w * .12 * i, h * (.7 + .075 * (i + 1))); } s.lineTo(x + w / 2, h * .7); }
        else if (k === 'dome'){ s.lineTo(x - w / 2, h * .5); s.lineTo(x - w * .4, h * .5); s.absarc(x, h * .55, w * .4, Math.PI, 0, true); s.lineTo(x + w * .4, h * .5); s.lineTo(x + w / 2, h * .5); }
        else if (k === 'onion'){ s.lineTo(x - w / 2, h * .6); s.lineTo(x - w * .22, h * .62); s.quadraticCurveTo(x - w * .62, h * .8, x, h); s.quadraticCurveTo(x + w * .62, h * .8, x + w * .22, h * .62); s.lineTo(x + w / 2, h * .6); }
        else if (k === 'spire'){ s.lineTo(x - w / 2, h * .5); s.lineTo(x, h); s.lineTo(x + w / 2, h * .5); }
        else if (k === 'minaret'){ s.lineTo(x - w / 2, h * .72); s.lineTo(x - w * .8, h * .74); s.lineTo(x - w * .8, h * .79); s.lineTo(x - w * .35, h * .8); s.lineTo(x, h); s.lineTo(x + w * .35, h * .8); s.lineTo(x + w * .8, h * .79); s.lineTo(x + w * .8, h * .74); s.lineTo(x + w / 2, h * .72); }
        else if (k === 'pagoda'){ var L = 5; for (i = 0; i < L; i++){ var y = h * .92 * i / L, ww = w * (1 - i * .12); s.lineTo(x - ww * .32, y); s.lineTo(x - ww * .32, y + h * .1); s.lineTo(x - ww * .56, y + h * .13); s.lineTo(x - ww * .3, y + h * .184); } s.lineTo(x, h * 1.15); for (i = L - 1; i >= 0; i--){ y = h * .92 * i / L; ww = w * (1 - i * .12); s.lineTo(x + ww * .3, y + h * .184); s.lineTo(x + ww * .56, y + h * .13); s.lineTo(x + ww * .32, y + h * .1); s.lineTo(x + ww * .32, y); } }
        else if (k === 'tower'){ s.lineTo(x - w / 2, h); for (i = 0; i < 4; i++){ var bx = x - w / 2 + w * i / 3.5; s.lineTo(bx, h * 1.05); s.lineTo(bx + w / 7, h * 1.05); s.lineTo(bx + w / 7, h); if (i < 3) s.lineTo(bx + w / 3.5, h); } }
        else { s.lineTo(x - w / 2, h); s.lineTo(x + w / 2, h); }
        s.lineTo(x + w / 2, -1); g.add(new T.Mesh(K.haze(new T.ShapeGeometry(s, 10), .9, 1.22), m));
        if (lm && k !== 'pagoda') for (i = 0; i < Math.ceil(w * h * 2.2); i++){ var q = new T.Mesh(geo('lit', function(){ return new T.PlaneGeometry(.05, .08); }), lm); q.position.set(x + (r() - .5) * w * .7, r() * h * .55, .02); g.add(q); } });
      return g; };
    // ---------- sky, weather, light in the air ----------
    // stops: colours top to bottom; o: stars, sun/moon {x (-1..1), y (0..1), r, c}
    K.sky = function(stops, o){ o = o || {}; var key = 'sky' + stops.join() + JSON.stringify(o), t = canvasTex(key, 1024, 512, function(x, w, h, r){ var g = x.createLinearGradient(0, h * .34, 0, h * .506); stops.forEach(function(c, i){ g.addColorStop(i / (stops.length - 1), c); }); x.fillStyle = g; x.fillRect(0, 0, w, h);
        if (o.stars) for (var i = 0; i < 700 * o.stars; i++){ x.fillStyle = 'rgba(255,250,235,' + (.2 + r() * .8) * (1 - i % 7 / 9) + ')'; var s = r() < .06 ? 1.7 : .8; x.beginPath(); x.arc(r() * w, Math.pow(r(), 1.2) * h * .56, s, 0, TAU); x.fill(); }
        if (o.clouds) for (i = 0; i < 26; i++){ var X = r() * w, Y = h * (.18 + r() * .3), W = 60 + r() * 150; var cg = x.createRadialGradient(X, Y * 5, 0, X, Y * 5, W); cg.addColorStop(0, o.clouds); cg.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.scale(1, .2); x.fillStyle = cg; x.fillRect(X - W, Y * 5 - W, W * 2, W * 2); x.restore(); }
        var d = o.sun || o.moon; if (d){ var cx = w * .75 + d.x * w * .14, cy = h * .5 - d.y * h * .4, R = d.r || 18; if (o.sun){ var hg = x.createRadialGradient(cx, cy, R * .6, cx, cy, R * 9); hg.addColorStop(0, d.halo || 'rgba(255,220,150,.75)'); hg.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = hg; x.fillRect(0, 0, w, h); } x.fillStyle = d.c || '#fff4d6'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill(); if (o.moon && !d.full){ x.fillStyle = stops[0]; x.beginPath(); x.arc(cx + R * .45, cy - R * .15, R * .92, 0, TAU); x.fill(); } } }, { clamp: 1 });
      var m = new T.Mesh(geo('skyg', function(){ return new T.SphereGeometry(40, 40, 24); }), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; return m; };
    // kind: dust, snow, rain, petals, leaves, embers, stars. box [w, h, d] centred on (0, h/2, 0)
    K.particles = function(kind, n, box, o){ o = o || {}; n = low ? Math.ceil(n / 2) : n; var pos = new Float32Array(n * 3), sd = new Float32Array(n), r = rnd(n + kind.length), i; for (i = 0; i < n; i++){ pos[i * 3] = (r() - .5) * box[0]; pos[i * 3 + 1] = r() * box[1]; pos[i * 3 + 2] = (r() - .5) * box[2]; sd[i] = r(); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); var D = { dust: ['#ffdca8', .02, .5], snow: ['#ffffff', .045, .9], rain: ['#a9c3de', .03, .45], petals: ['#ffc3d4', .06, .95], leaves: ['#e07a35', .07, .95], embers: ['#ff9a3c', .035, 1], stars: ['#bfe6ff', .04, .9] }[kind];
      var calm = kind === 'dust' || kind === 'embers' || kind === 'stars' ? .5 : 1, pm = new T.PointsMaterial({ color: o.c || D[0], size: (o.s || D[1]) * (calm < 1 ? .8 : 1), map: K.tex.glow(), transparent: true, opacity: (o.a || D[2]) * calm, /* motes in the light: barely there, never a sparkle over the picture */ depthWrite: false, blending: kind === 'petals' || kind === 'leaves' || kind === 'snow' ? T.NormalBlending : T.AdditiveBlending }), p = new T.Points(g, pm); p.frustumCulled = false;
      var V = { dust: [.05, .02], snow: [.12, -.4], rain: [.1, -5], petals: [.35, -.28], leaves: [.4, -.4], embers: [.12, .4], stars: [.02, .02] }[kind];
      K.anim.push(function(t, dt){ var a = g.attributes.position.array; for (var i = 0; i < n; i++){ var k = i * 3; a[k] += (Math.sin(t * (.5 + sd[i]) + sd[i] * 50) * V[0] + (o.wind || 0)) * dt; a[k + 1] += V[1] * (.5 + sd[i]) * dt; a[k + 2] += Math.cos(t * .7 + sd[i] * 30) * V[0] * .5 * dt; if (a[k + 1] < 0) a[k + 1] = box[1]; if (a[k + 1] > box[1]) a[k + 1] = 0; if (a[k] > box[0] / 2) a[k] -= box[0]; if (a[k] < -box[0] / 2) a[k] += box[0]; } g.attributes.position.needsUpdate = true; });
      return p; };
    K.shaft = function(x, y, z, w, h, rz, c, a){ a = (a || .22) * .55; var m = new T.Mesh(geo('shaft' + [w, h], function(){ return new T.PlaneGeometry(w, h).translate(0, -h / 2, 0); }), new T.MeshBasicMaterial({ map: K.tex.shaft(), color: c || '#ffdca0', transparent: true, opacity: a || .22, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); m.position.set(x, y, z); m.rotation.z = rz || 0; m.renderOrder = 5; var o = x * 3.1; K.anim.push(function(t){ m.material.opacity = (a || .22) * (.85 + .15 * Math.sin(t * .5 + o)); }); return m; };
    K.water = function(w, d, c, sky){ var u = { t: { value: 0 }, a: { value: new T.Color(c) }, b: { value: new T.Color(sky || '#ffd9a0') } }, m = new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;varying vec3 e;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);e=p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader: 'uniform float t;uniform vec3 a,b;varying vec2 v;varying vec3 e;void main(){vec2 p=v*vec2(60.,90.);float s=sin(p.x*.9+t*.7+sin(p.y*.8+t))*.5+sin(p.y*2.3-t*1.1+sin(p.x*.7))*.5;float k=pow(max(0.,s*.5+.5),14.);float f=smoothstep(0.,1.,v.y);vec3 c=mix(a,b,f*.45+.08*s);gl_FragColor=vec4(pow(c+b*k*.7*(.25+f),vec3(1.)),1.);}' });
      var me = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); K.anim.push(function(t){ u.t.value = t; }); return me; };
    K.dispose = function(){ Object.keys(geos).forEach(function(k){ geos[k].dispose(); }); Object.keys(mats).forEach(function(k){ mats[k].dispose(); }); Object.keys(blobM).forEach(function(k){ blobM[k].dispose(); }); blobM = {}; Object.keys(texs).forEach(function(k){ texs[k].dispose(); }); };
    return K;
  }
  root.SqKit = { make: make, rnd: rnd };
})(typeof window !== 'undefined' ? window : globalThis);
