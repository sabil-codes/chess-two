// site/homecoming/film.js: the homecoming scene, frame by frame. Two people on a hill at night, and the sky as he sees it.
// Pure drawing on a 2D canvas: draw(ctx, w, h, t) paints second t of the film and nothing else, so the page, the still
// version and tools/homecoming/video.js (which makes the video without a browser) all show exactly the same pictures.
// The people, the hill and the clouds are pictures (site/homecoming/art, made by tools/homecoming); every star is live.
// The mate is a real one: 5r1k/6pp/7N/8/2Q5/8/6PP/6K1, 1. Qg8+ Rxg8 2. Nf7#. test/homecoming.test.js checks it.
// window.SqHomecomingFilm = { DUR, LINES, ART, MATE, STILLS, create({ images, canvas }) -> { draw(ctx, w, h, t) } }
;(function(root){
  'use strict';
  var DUR = 136, POV = 46.9;            // POV: the moment his eyes open
  // who, when it starts, how long it is spoken, the words, and how far away they sound (1 = close, 0 = he has stopped listening)
  var LINES = [
    { id: 'g1', who: 'him', t: 38.6, d: 2.35, text: "Why'd you want me to take you to homecoming?" },
    { id: 'h1', who: 'her', t: 43.5, d: .92, text: 'Well\u2026' },
    { id: 'h2', who: 'her', t: 50.4, d: 2.22, text: "You're just always kind of spaced out.", near: 1 },
    { id: 'h3', who: 'her', t: 54.6, d: 3.35, text: "And it seems like there's a lot going on inside your head.", near: .9 },
    { id: 'h4', who: 'her', t: 60.4, d: 1.35, text: "I don't really get you.", near: .75 },
    { id: 'h5', who: 'her', t: 64.0, d: 2.16, text: "I'm not sure if anyone really does.", near: .62 },
    { id: 'h6', who: 'her', t: 69.2, d: 1.24, text: "But I don't know.", near: .5 },
    { id: 'h7', who: 'her', t: 71.5, d: 1.82, text: 'You just seem really interesting.', near: .42 },
    { id: 'h8', who: 'her', t: 76.0, d: 1.85, text: "I thought we'd have a fun time.", near: .32 },
    { id: 'h9', who: 'her', t: 81.2, d: 1.66, text: "Why'd you want to go with me?", near: .22 },
    { id: 'g2', who: 'him', t: 88.6, d: .59, text: 'Huh?' },
    { id: 'g3', who: 'him', t: 89.8, d: .65, text: 'What?' },
    { id: 'g4', who: 'him', t: 98.6, d: 1.8, text: 'I like playing games with you.' },
    { id: 'h10', who: 'her', t: 102.0, d: .76, text: 'Yeah.' },
    { id: 'h11', who: 'her', t: 103.2, d: 2.56, text: 'You still have to teach me the smothered mate.' },
    { id: 'g5', who: 'him', t: 108.0, d: .71, text: 'Yeah.' },
    { id: 'g6', who: 'him', t: 109.3, d: 1.37, text: 'I definitely can.' }
  ];
  // how open the mouth is, 12 times a second, for the lines where you see who is talking (tools/homecoming/voices.py)
  var MOUTH = { g1: '02221112111012001102111100000', h1: '021221110000', g4: '1222002211111110010000', h10: '0222101000', h11: '1211121120100111111102120210000', g5: '012101000', g6: '12021110101110000' };
  var ART = ['night', 'far', 'blades', 'glow', 'cloud0', 'cloud1', 'cloud2', 'cloud3', 'cloud_n0', 'cloud_n1', 'cloud_n2', 'cloud_n3', 'cloud_n4', 'cloud_n5',
    'cloud_q0', 'cloud_q1', 'cloud_q2', 'cloud_q3', 'cloud_q4', 'cloud_q5', 'wide', 'behind', 'pano', 'side', 'side_g', 'side_h', 'near', 'near_g', 'near_h', 'near_t'];
  // the outline of each piece as a few stars, joined up like a constellation (-.5 to .5)
  var SHAPE = {"p":[[[0,-0.39],[0.11,-0.34],[0.16,-0.23],[0.1,-0.12],[0.17,-0.075],[0.1,-0.02],[0.13,0.14],[0.23,0.26],[-0.23,0.26],[-0.13,0.14],[-0.1,-0.02],[-0.17,-0.075],[-0.1,-0.12],[-0.16,-0.23],[-0.11,-0.34]],[[-0.29,0.35],[0.29,0.35]]],"r":[[[0.06,-0.38],[0.06,-0.29],[0.15,-0.29],[0.15,-0.38],[0.27,-0.38],[0.27,-0.17],[0.19,-0.09],[0.225,0.26],[-0.225,0.26],[-0.19,-0.09],[-0.27,-0.17],[-0.27,-0.38],[-0.15,-0.38],[-0.15,-0.29],[-0.06,-0.29],[-0.06,-0.38]],[[-0.31,0.35],[0.31,0.35]]],"n":[[[-0.117,-0.404],[-0.044,-0.323],[0.134,-0.268],[0.25,-0.138],[0.292,0.056],[0.263,0.263],[-0.204,0.263],[-0.173,0.125],[-0.037,-0.017],[-0.019,-0.079],[-0.091,-0.033],[-0.175,-0.021],[-0.26,0.046],[-0.345,-0.042],[-0.212,-0.242],[-0.187,-0.327]],[[-0.312,0.35],[0.312,0.35]]],"b":[[[0,-0.43],[0.045,-0.33],[0.17,-0.2],[0.225,-0.05],[0.14,0.105],[0.2,0.26],[-0.2,0.26],[-0.14,0.105],[-0.225,-0.05],[-0.17,-0.2],[-0.045,-0.33]],[[-0.31,0.35],[0.31,0.35]]],"q":[[[0,-0.42],[0.11,-0.09],[0.235,-0.245],[0.325,-0.32],[0.22,0.1],[0.23,0.26],[-0.23,0.26],[-0.22,0.1],[-0.325,-0.32],[-0.235,-0.245],[-0.11,-0.09]],[[-0.31,0.35],[0.31,0.35]]],"k":[[[0.045,-0.43],[0.045,-0.36],[0.115,-0.36],[0.115,-0.29],[0.045,-0.29],[0.045,-0.21],[0.125,-0.135],[0.29,-0.16],[0.375,-0.01],[0.235,0.18],[0.245,0.26],[-0.245,0.26],[-0.235,0.18],[-0.375,-0.01],[-0.29,-0.16],[-0.125,-0.135],[-0.045,-0.21],[-0.045,-0.29],[-0.115,-0.29],[-0.115,-0.36],[-0.045,-0.36],[-0.045,-0.43]],[[-0.31,0.35],[0.31,0.35]]]};
  var ORDER = 'prnbqk';
  var MATE = { fen: '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', moves: ['c4g8', 'f8g8', 'h6f7'] };
  // the still version shows one held picture per moment: [from second, the second of the film to draw]
  var STILLS = [[0, 13], [15, 21], [26, 31], [36, 40.5], [46.9, 50], [54, 57], [60, 64], [68, 73], [75, 79], [81, 85], [84.6, 87], [90.6, 93], [96, 98.2], [107.4, 108.4], [112.6, 122], [132, 135.6]];
  var clamp = function(x, a, b){ return x < a ? a : x > b ? b : x; }, S = function(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, mix = function(a, b, k){ return a + (b - a) * k; };
  var ease = function(k){ k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
  function rng(s){ return function(){ s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var TINT = ['214,228,255', '255,240,222', '236,242,255'];

  function create(o){
    var I = o.images, mk = o.canvas, cache = {};
    // ---------------- soft star pictures, drawn once
    function dot(rgb){ var c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.09, 'rgba(255,255,255,.95)'); g.addColorStop(.17, 'rgba(' + rgb + ',.42)'); g.addColorStop(.4, 'rgba(' + rgb + ',.10)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
    var DOT = TINT.map(dot), SOFT = (function(){ var c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(200,218,255,.55)'); g.addColorStop(.55, 'rgba(190,210,255,.32)'); g.addColorStop(.8, 'rgba(180,205,255,.10)'); g.addColorStop(1, 'rgba(180,205,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })();
    function star(c, x, y, r, a, tint){ if (a <= .004) return; c.globalAlpha = a > 1 ? 1 : a; var d = r * 7; c.drawImage(DOT[tint || 0], x - d / 2, y - d / 2, d, d); }
    // the same stars every time: some of them are the ones that later move
    function field(seed, n){ var k = seed + ':' + n; if (cache[k]) return cache[k]; var r = rng(seed), a = []; for (var i = 0; i < n; i++){ var m = Math.pow(r(), 3.2); a.push({ x: r(), y: r(), m: m, r: .55 + 1.15 * m, a: .22 + .78 * m, p: r() * 6.28, w: .5 + r() * 1.1, c: Math.floor(r() * 3) }); } return cache[k] = a; }
    // ---------------- the sky: the painted plate, a little horizon light, then the stars
    // v: { dx, dy (moves the sky, in heights), z (zoom), glow (light near the ground), at (where the ground is, 0-1) }
    function plate(c, W, H, v){ var im = I.night, s = Math.max(W, H) * 1.34 * (v.z || 1), x = (W - s) / 2 + (v.dx || 0) * H, y = (H - s) / 2 + (v.dy || 0) * H; c.globalAlpha = 1; c.fillStyle = '#060b18'; c.fillRect(0, 0, W, H); c.globalAlpha = v.dim === undefined ? 1 : v.dim; if (im && v.soft){ if (!cache.soft){ cache.soft = mk(96, 96); cache.soft.getContext('2d').drawImage(im, 0, 0, 96, 96); } im = cache.soft; c.imageSmoothingQuality = 'high'; } if (im){ if (v.flip){ c.save(); c.translate(W, 0); c.scale(-1, 1); c.drawImage(im, W - x - s, y, s, s); c.restore(); } else c.drawImage(im, x, y, s, s); } c.globalAlpha = 1;
      if (v.glow){ var g = c.createLinearGradient(0, 0, 0, H * (v.at || 1)); g.addColorStop(0, 'rgba(40,66,120,0)'); g.addColorStop(.45, 'rgba(48,78,132,' + .16 * v.glow + ')'); g.addColorStop(.8, 'rgba(78,110,158,' + .42 * v.glow + ')'); g.addColorStop(1, 'rgba(128,146,172,' + .60 * v.glow + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); } return { x: x, y: y, s: s }; }
    function stars(c, W, H, t, f, q, u, fade, skip){ c.globalCompositeOperation = 'lighter'; for (var i = 0; i < f.length; i++){ if (skip && skip[i]) continue; var e = f[i], x = q.x + e.x * q.s, y = q.y + e.y * q.s; if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue; var a = e.a * (.80 + .20 * Math.sin(t * e.w + e.p)) * (fade ? fade(x / W, y / H) : 1); star(c, x, y, e.r * u, a, e.c); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    var unit = function(W, H){ return Math.max(.8, Math.min(W, H) / 1080 * 1.55); };
    function cloud(c, im, x, y, w, a){ if (!im || a <= .003) return; c.globalAlpha = a; c.drawImage(im, x - w / 2, y - w * im.height / im.width / 2, w, w * im.height / im.width); c.globalAlpha = 1; }
    // ---------------- a piece made of stars
    // home: where its stars wait before they are asked; k 0-1: gathering; glow 0-1: the light inside
    function piece(c, type, side, x, y, size, p){
      var sh = SHAPE[type], n = 0, k = p.k, u = p.u, gl = (p.glow === undefined ? 1 : p.glow) * S(.55, 1, k), al = p.a === undefined ? 1 : p.a, ca = Math.cos(p.rot || 0), sa = Math.sin(p.rot || 0), pts = [], white = side === 'w';
      if (al <= 0) return;
      sh.forEach(function(sub){ pts.push(sub.map(function(q){ var i = n++, h = p.home && p.home[i], kk = ease(clamp(k * 1.7 - (i * .37 % .7), 0, 1)), px = q[0] * size, py = (q[1] - .42) * size, tx = x + px * ca - py * sa, ty = y + size * .42 + px * sa + py * ca; if (p.fall) ty += p.fall * p.fall * size * (.2 + (i * .61 % 1) * 1.1), tx += p.fall * size * .12 * Math.sin(i * 9); return h ? [mix(h[0], tx, kk), mix(h[1], ty, kk), kk, h[2], h[3], h[4]] : [tx, ty, kk, i % 3]; })); });
      if (gl > .003 && I.glow && !p.fall){ var g = I.glow.height / 2, b = size / .8; c.save(); c.translate(x, y + size * .42); c.rotate(p.rot || 0); c.globalAlpha = clamp(gl * al * (white ? .62 : .80), 0, 1); c.drawImage(I.glow, ORDER.indexOf(type) * g, white ? 0 : g, g, g, -b / 2, -b * .836, b, b); c.restore(); }
      c.globalCompositeOperation = 'lighter'; c.lineWidth = Math.max(.7, .62 * u); c.strokeStyle = white ? 'rgb(255,240,214)' : 'rgb(150,186,255)';
      pts.forEach(function(s){ for (var i = 0; i < s.length; i++){ var j = (i + 1) % s.length; if (s.length === 2 && i) break; var a = s[i], b = s[j], on = S(.72, 1, Math.min(a[2], b[2])) * al * (p.fall ? Math.max(0, 1 - p.fall * 2.4) : 1); if (on <= .004) continue; c.globalAlpha = on * (white ? .36 : .42); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } });
      n = 0; pts.forEach(function(s){ s.forEach(function(a){ var i = n++, tw = .82 + .18 * Math.sin(p.t * 1.1 + i * 2.1); var wake = a[4] === undefined ? 1 : S(0, .22, k); star(c, a[0], a[1], mix(a[4] || 1, 1.08 + .5 * (i * .43 % 1), wake) * u, al * mix(a[5] || 1, tw, wake) * (p.fall ? Math.max(0, 1 - p.fall) : 1), wake < .5 ? a[3] : white ? 1 : 0); }); });
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    var count = function(type){ return SHAPE[type].reduce(function(a, s){ return a + s.length; }, 0); };
    // give every point of a piece the nearest free star of the sky, so nothing appears from nowhere
    function borrow(f, q, list, W, H){ var used = {}, out = list.map(function(e){ var n = count(e.type), h = [], sh = [].concat.apply([], SHAPE[e.type]); for (var i = 0; i < n; i++){ var tx = e.x + sh[i][0] * e.size, ty = e.y + sh[i][1] * e.size, best = -1, bd = 1e9; for (var j = 0; j < f.length; j++){ if (used[j]) continue; var X = q.x + f[j].x * q.s, Y = q.y + f[j].y * q.s, d = (X - tx) * (X - tx) + (Y - ty) * (Y - ty) - f[j].m * e.size * e.size * .3; if (d < bd){ bd = d; best = j; } } if (best < 0){ h.push(null); continue; } used[best] = 1; h.push([f[best].x, f[best].y, f[best].c, f[best].r, f[best].a]); } return h; }); return { used: used, home: out }; }
    var homes = function(h, q){ return h.map(function(e){ return e && [q.x + e[0] * q.s, q.y + e[1] * q.s, e[2], e[3], e[4]]; }); };
    // ---------------- the smothered mate, square by square. s: size of a square, (ox, oy): where a1 would be
    function mateLayout(W, H, mode){ var tall = H > W, s = tall ? Math.min(W / 6.7, H / 9) : Math.min(H / (mode === 'end' ? 6.7 : 7.5), W / 10), cx = W * (tall ? .5 : mode === 'end' ? .43 : .60), cy = H * (tall ? .47 : mode === 'end' ? .55 : .50); return { s: s, at: function(f, r){ return [cx + (f - 4.72) * s, cy - (r - 5.35) * s]; } }; }
    var MEN = [['k', 'b', 7, 7, 0], ['p', 'b', 6, 6, 1.6], ['p', 'b', 7, 6, 2.6], ['r', 'b', 5, 7, 4], ['n', 'w', 7, 5, 6], ['q', 'w', 2, 3, 8.4]];
    // p: seconds since the pieces began to gather; T: when each move is made
    function mate(c, W, H, t, p, L, bor, q, T, al){
      var u = unit(W, H), s = L.s, q1 = ease((p - T.q) / 2.3), r1 = ease((p - T.r) / 1.7), n1 = ease((p - T.n) / 1.8), tip = clamp((p - T.k) / 2.6, 0, 1);
      // the corners of the squares: a few faint stars, never lines
      c.globalCompositeOperation = 'lighter'; for (var f = 1; f <= 8; f++) for (var r = 2; r <= 8; r++){ var g = L.at(f - .5, r - .5), d = Math.abs(f - 6.5) + Math.abs(r - 6.5), k = S(d * .55, d * .55 + 3, p - 1) * al; star(c, g[0], g[1], .62 * u, k * (.34 - .035 * d) * (.8 + .2 * Math.sin(t + f * 3 + r * 5)), 0); }
      // the queen crosses the whole sky like a shooting star
      if (q1 > .02 && q1 < 1 || p > T.q && p < T.q + 4){ var a = L.at(2, 3), b = L.at(6, 7), h = ease((p - T.q) / 2.3), tl = Math.max(0, h - .42 * Math.sin(Math.PI * Math.min(1, h * 1.02))), gr = c.createLinearGradient(mix(a[0], b[0], tl), mix(a[1], b[1], tl), mix(a[0], b[0], h) + .01, mix(a[1], b[1], h)); gr.addColorStop(0, 'rgba(255,240,214,0)'); gr.addColorStop(1, 'rgba(255,244,226,.55)'); c.globalAlpha = al * (1 - S(T.q + 2.2, T.q + 3.8, p)); c.strokeStyle = gr; c.lineWidth = 2.1 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(mix(a[0], b[0], tl), mix(a[1], b[1], tl)); c.lineTo(mix(a[0], b[0], h), mix(a[1], b[1], h)); c.stroke(); }
      // the knight's L, left behind for a moment
      if (p > T.n && p < T.n + 6){ var a0 = L.at(7, 5), a1 = L.at(5, 5), a2 = L.at(5, 5.52), len = 3 * n1, on = al * .42 * (1 - S(T.n + 3, T.n + 6, p)); c.globalAlpha = on; c.strokeStyle = 'rgb(255,240,214)'; c.lineWidth = .9 * u; c.beginPath(); c.moveTo(a0[0], a0[1]); c.lineTo(mix(a0[0], a1[0], Math.min(1, len / 2)), a0[1]); if (len > 2) c.lineTo(a2[0], mix(a1[1], a2[1], len - 2)); c.stroke(); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      MEN.forEach(function(m, i){
        var k = S(m[4], m[4] + 3.6, p), pt = L.at(m[2] + .022 * Math.sin(t * .5 + i * 1.9), m[3] + .03 * Math.sin(t * .37 + i * 2.7)), o2 = { k: k, u: u, t: t, a: al, home: bor && k < 1 ? homes(bor.home[i], q) : null }, x = pt[0], y = pt[1], to;
        if (m[0] === 'q'){ to = L.at(6, 7); x = mix(x, to[0], q1); y = mix(y, to[1], q1); o2.fall = clamp((p - T.r - .9) / 2.6, 0, 1); if (o2.fall >= 1) return; }
        if (m[0] === 'r'){ to = L.at(6, 7); x = mix(x, to[0], r1); }
        if (m[0] === 'n'){ to = L.at(5, 6); var e = n1 * 3; x = mix(x, to[0], Math.min(1, e / 2)); y = mix(y, to[1], clamp(e - 2, 0, 1)) - Math.sin(Math.PI * n1) * s * .16; o2.glow = 1 + .55 * S(T.n + 1.4, T.n + 2.4, p); }
        if (m[0] === 'k' && tip > 0){ o2.rot = 1.32 * tip * tip * (3 - 2 * tip); o2.a = al * (1 - .62 * S(.3, 1, tip)); x += s * .16 * tip; }
        piece(c, m[0], m[1], x, y, s * 1.08, o2);
      });
    }
    // ---------------- thoughts that cross the sky before the pieces come: a knight's walk, two long diagonals
    function walk(c, W, H, t, p, al){
      var u = unit(W, H), tall = H > W, s = Math.min(W, H) * (tall ? .13 : .085), ox = W * (tall ? .12 : .07), oy = H * (tall ? .16 : .13), P = [[0, 0], [1, 2], [3, 1], [5, 2], [4, 0], [2, 1], [3, 3], [5, 4], [4, 2], [6, 3]], n = p / .85, off = 1 - S(12, 17, p); if (al * off <= 0) return;
      c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgb(190,212,255)'; c.lineWidth = .8 * u; for (var i = 0; i < P.length; i++){ var on = clamp(n - i, 0, 1), age = clamp(1 - (n - i - 6) * .1, .35, 1); if (on <= 0) break; var a = P[i], x = ox + a[0] * s, y = oy + a[1] * s; star(c, x, y, 1.5 * u, al * off * S(0, .4, on) * age, 1); if (i){ var b = P[i - 1], bx = ox + b[0] * s, by = oy + b[1] * s, long = Math.abs(a[0] - b[0]) > 1, mx = long ? x : bx, my = long ? by : y, e = ease(on), d1 = Math.min(1, e * 1.5), d2 = clamp(e * 3 - 2, 0, 1); c.globalAlpha = al * off * .24 * age; c.beginPath(); c.moveTo(bx, by); c.lineTo(mix(bx, mx, d1), mix(by, my, d1)); if (d2 > 0) c.lineTo(mix(mx, x, d2), mix(my, y, d2)); c.stroke(); } }
      [[1.02, .10, .30, 1.02, 3], [.42, -.02, 1.02, .86, 5.5]].forEach(function(d){ var k = ease((p - d[4]) / 3.4), z = 1 - S(d[4] + 4.5, d[4] + 9, p); if (k <= 0 || z <= 0) return; var g = c.createLinearGradient(d[0] * W, d[1] * H, d[2] * W, d[3] * H); g.addColorStop(0, 'rgba(190,212,255,0)'); g.addColorStop(.5, 'rgba(200,218,255,.8)'); g.addColorStop(1, 'rgba(190,212,255,0)'); c.strokeStyle = g; c.globalAlpha = .26 * al * z; c.beginPath(); c.moveTo(d[0] * W, d[1] * H); c.lineTo(mix(d[0], d[2], k) * W, mix(d[1], d[3], k) * H); c.stroke(); });
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    function morph(c, id, k, x, y, w, a){ var j = clamp(k, 0, 1) * 5, i = Math.min(4, Math.floor(j)), f = j - i; cloud(c, I['cloud_' + id + i], x, y, w, a * Math.cos(f * Math.PI / 2)); cloud(c, I['cloud_' + id + (i + 1)], x, y, w, a * Math.sin(f * Math.PI / 2)); }
    // ---------------- pictures of the hill: placed by a point of interest, never stretched
    // f: { fx, fy: that point in the picture; x, y: where it goes on the screen; w: least width, h: least height (of the screen); cover, turn }
    function place(im, W, H, f){ if (!im) return null; var iw = im.width, ih = im.height, s = Math.max(W * f.w / iw, H * f.h / ih); return { s: s, x: f.bleed ? clamp(W * f.x - f.fx * iw * s, W - iw * s, 0) : W * f.x - f.fx * iw * s, y: f.ground ? H * f.y - ih * s : clamp(H * f.y - f.fy * ih * s, H - ih * s, 0), w: iw * s, h: ih * s }; }
    function still(c, name, q, a, over){ var im = I[name]; if (!im || a <= .003) return; c.globalAlpha = a; c.drawImage(im, q.x, q.y, q.w, q.h); (over || []).forEach(function(e){ // a face that changes: one row of small pictures laid over the big one at the same place
        var sh = I[e.name]; if (!sh || e.i < 0) return; var B = e.box, n = e.n, fw = sh.width / n; c.globalAlpha = a * (e.a === undefined ? 1 : e.a); c.drawImage(sh, e.i * fw, 0, fw, sh.height, q.x + B[0] * q.w, q.y + B[1] * q.h, B[2] * q.w, B[3] * q.h); }); c.globalAlpha = 1; }
    function mouth(id, t){ var l = LINES.filter(function(e){ return e.id === id; })[0], m = MOUTH[id]; if (!m || t < l.t || t > l.t + l.d) return 0; return +(m[Math.floor((t - l.t) * 12)] || 0); }
    function vignette(c, W, H, a, cx, cy){ var r = Math.hypot(W, H) / 2, g = c.createRadialGradient(W * (cx || .5), H * (cy || .5), r * .35, W / 2, H / 2, r * 1.05); g.addColorStop(0, 'rgba(3,5,12,0)'); g.addColorStop(1, 'rgba(3,5,12,' + a + ')'); c.fillStyle = g; c.globalAlpha = 1; c.fillRect(0, 0, W, H); }
    // ---------------- his eyelids: k 0 open, 1 closed
    function lids(c, W, H, k){ if (k <= 0) return; if (k >= 1){ c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; } var sag = H * .30 * (1 - k * .75), top = mix(-H * .32, H * .60, k), bot = mix(H * 1.34, H * .52, k), n = 12; c.fillStyle = '#000'; for (var i = 0; i < n; i++){ var o2 = (i / n - .5) * H * .13; c.globalAlpha = .26; c.beginPath(); c.moveTo(-9, -9); c.lineTo(-9, top + sag * .9 + o2); c.quadraticCurveTo(W / 2, top - sag * .9 + o2, W + 9, top + sag * .9 + o2); c.lineTo(W + 9, -9); c.fill(); c.beginPath(); c.moveTo(-9, H + 9); c.lineTo(-9, bot - sag * .5 - o2); c.quadraticCurveTo(W / 2, bot + sag * .5 - o2, W + 9, bot - sag * .5 - o2); c.lineTo(W + 9, H + 9); c.fill(); } c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,' + .55 * k + ')'; c.fillRect(0, 0, W, H); }
    function blink(t){ var a = [[46.45, .30, POV, .95], [49.0, .13, 49.16, .30], [90.75, .15, 91.02, .42]], k = 0; a.forEach(function(b){ if (t > b[0] && t < b[2] + b[3]) k = Math.max(k, t < b[2] ? S(b[0], b[0] + b[1], t) : 1 - S(b[2], b[2] + b[3], t)); }); return k; }

    // the last sky: two big pieces either side of the mate, then smaller and smaller ones wherever there is still room
    function scatter(W, H, L){ var key = 'men' + W + 'x' + H; if (cache[key]) return cache[key]; var tall = H > W, c0 = L.at(4.5, 7.6), c1 = L.at(7.6, 5.4), r = rng(64), D = tall ? [['n', 'w', .25, .15, .20], ['q', 'b', .72, .84, .19]] : [['n', 'w', .125, .40, .46], ['q', 'b', .855, .52, .42]], box = [c0[0], c0[1], c1[0], c1[1]], T = 'pppprnbbnrqk';
      for (var i = 0; i < 2600 && D.length < (tall ? 26 : 40); i++){ var big = D.length < 9 ? .15 : D.length < 20 ? .10 : .066, z = big * (.8 + r() * .45) * (tall ? .72 : 1), x = .03 + r() * .94, y = .05 + r() * .90, w = z * H / W * .42, ok = !(x * W + w * W > box[0] && x * W - w * W < box[2] && y * H + z * H * .55 > box[1] && y * H - z * H * .5 < box[3]); for (var j = 0; ok && j < D.length; j++){ var d = D[j]; if (Math.abs(d[2] - x) * W < (d[4] + z) * H * .44 && Math.abs(d[3] - y) * H < (d[4] + z) * H * .54) ok = false; } if (ok) D.push([T[Math.floor(r() * T.length)], r() < .5 ? 'w' : 'b', x, y, z]); }
      D.forEach(function(d, i){ d[5] = i < 2 ? .6 + i : 1.6 + Math.hypot((d[2] - .5) * W / H, d[3] - .5) * 3.4 + i * .06; d[6] = clamp(.42 + d[4] * 3.4, 0, 1); }); return cache[key] = D; }
    // ================ the shots ================
    var SHOTS = {
      // nothing but sky, then the camera comes down to a hill with two people on it
      open: function(c, W, H, t){ var tall = H > W, k = ease((t - 1) / 12.5), u = unit(W, H), q = plate(c, W, H, { dx: .02, dy: mix(.16, -.10, k), z: 1.05, glow: .25 + 1.05 * k, at: mix(1.7, .98, k) }); stars(c, W, H, t, field(7, 620), q, u, function(x, y){ return 1 - .9 * S(.55, 1.05, y + (1 - k) * -.5); });
        cloud(c, I.cloud3, W * (.24 + .0012 * t), H * mix(.95, .56, k), Math.max(W, H) * .56, .55); cloud(c, I.cloud1, W * (.86 + .0016 * t), H * mix(.72, .40, k), Math.max(W, H) * .46, .42);
        var y = mix(1.62, 1.015, k); far(c, W, H, { x: W * .32, y: H * (y - .14), w: Math.max(W, H * .9) * 1.15, a: .9 }); still(c, 'wide', place(I.wide, W, H, { fx: .43, fy: .8, x: tall ? .5 : .40, y: y, w: 1.03 + .03 * (1 - k), h: tall ? .52 : 1.03, ground: true, bleed: true }), 1); vignette(c, W, H, .55); },
      // from behind them: the valley, the town, the lit field, all of it very far away
      behind: function(c, W, H, t, end){ var tall = H > W, p = t - 14, m = end ? 0 : (p - 6) * .0052, u = unit(W, H), lift = end || 0, h0 = tall ? .79 : .70, hz = mix(h0, 1.32, lift), q = plate(c, W, H, { dx: -m * .35, dy: mix(-.06, .14, lift), z: 1.0, glow: 1.15 * (1 - .5 * lift), at: hz, flip: true });
        if (!end) stars(c, W, H, t, field(19, 600), q, u, function(x, y){ return 1 - .92 * S(hz - .30, hz, y); });
        if (!end){ cloud(c, I.cloud2, W * (.22 - m * .5), H * .44, Math.max(W, H) * .50, .42); cloud(c, I.cloud1, W * (.80 - m * .5), H * .30, Math.max(W, H) * .52, .5); }
        return { hz: hz, q: q, ground: function(a){ far(c, W, H, { x: W * (.5 - m * .6), y: H * hz, w: Math.max(W * 1.14, H * 1.2), a: a }); still(c, 'behind', place(I.behind, W, H, { fx: .50, fy: .9, x: .5 - m, y: 1.0 + (hz - h0), w: tall ? 2.1 : 1.10, h: tall ? .3 : .55, ground: true, bleed: true }), a); } }; },
      // from the other side, dark against the sky: two people no bigger than a thought, and all that room
      pano: function(c, W, H, t){ var tall = H > W, p = t - 25, u = unit(W, H), k = p / 11.6, q = plate(c, W, H, { dx: .16 - .02 * k, dy: .03 + .03 * k, z: 1.12, glow: 1.25, at: .95 }); stars(c, W, H, t, field(41, 600), q, u, function(x, y){ return 1 - .88 * S(.50, .92, y); });
        cloud(c, I.cloud0, W * (.80 + .004 * p), H * (.30 + .02 * k), Math.max(W, H) * .50, .5); cloud(c, I.cloud3, W * (.16 + .003 * p), H * (.50 + .02 * k), Math.max(W, H) * .44, .4);
        far(c, W, H, { x: W * (.62 - .004 * p), y: H * (.93 + .02 * k), w: Math.max(W, H * .9) * 1.15, a: .9 }); still(c, 'pano', place(I.pano, W, H, { fx: .44, fy: .8, x: tall ? .5 : .43, y: 1.02 + .02 * k, w: 1.05 + .0018 * p, h: tall ? .62 : 1.05 + .0018 * p, ground: true, bleed: true }), 1); vignette(c, W, H, .55); },
      // close, from her side, in the grass
      side: function(c, W, H, t){ var tall = H > W, p = t - 35, u = unit(W, H), q = plate(c, W, H, { dx: -.1 - .002 * p, dy: -.22, z: 1.5, glow: 1, at: .95, soft: true }), f = field(33, 240); c.globalCompositeOperation = 'lighter'; f.forEach(function(e){ if (e.m < .06) return; var x = q.x + e.x * q.s, y = q.y + e.y * q.s, d = (6 + 12 * e.m) * u; if (y > H * .8) return; c.globalAlpha = (.10 + .34 * e.m) * (.85 + .15 * Math.sin(t * e.w + e.p)); c.drawImage(SOFT, x - d, y - d, 2 * d, 2 * d); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        still(c, 'side', place(I.side, W, H, { fx: .60, fy: .7, x: (tall ? .56 : .50) - .0018 * p, y: 1.06, w: 1.34 + .0022 * p, h: tall ? .60 : 1.34 + .0022 * p, ground: true, bleed: true }), 1, [{ name: 'side_g', n: 2, i: mouth('g1', t) - 1, box: BOX.side_g }, { name: 'side_h', n: 2, i: mouth('h1', t) - 1, box: BOX.side_h }]); vignette(c, W, H, .5); },
      // what he sees. e: 0 the plain sky, 1 chess
      pov: function(c, W, H, t){
        var p = t - POV, after = t > 91.0, tall = H > W, u = unit(W, H), deep = after ? 0 : S(3, 36, p), M = Math.max(W, H), z = 1 + .11 * deep; if (after) p -= 0;
        c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.rotate(-.018 * deep); c.translate(-W / 2, -H / 2);
        var v = { dx: .05, dy: .02, z: 1.0 + .00025 * p }, q = plate(c, W, H, v), f = field(5, 760), L = mateLayout(W, H, 'pov'), key = 'pov' + W + 'x' + H, bor = cache[key]; c.fillStyle = 'rgba(2,5,14,' + .24 * deep + ')'; c.fillRect(0, 0, W, H);
        if (!bor) bor = cache[key] = borrow(f, q, MEN.map(function(m){ var a = L.at(m[2], m[3]); return { type: m[0], x: a[0], y: a[1], size: L.s * 1.08 }; }), W, H);
        var T0 = 13.5, mp = p - T0, chess = after ? 0 : 1, busy = chess && mp > 0; var skip = busy ? {} : null; if (busy){ var n = 0; MEN.forEach(function(m, i){ if (mp > m[4]) bor.home[i].forEach(function(e){ if (e) skip[f.findIndex(function(s){ return s.x === e[0] && s.y === e[1]; })] = 1; }); }); }
        cloud(c, I.cloud0, W * (.86 + .0010 * p), H * (tall ? .10 : .13), M * .44, .55 * (1 - .75 * deep)); cloud(c, I.cloud2, W * (.60 + .0012 * p), H * .93, M * .62, .62 * (1 - .7 * deep)); cloud(c, I.cloud3, W * (.10 + .0010 * p), H * (tall ? .72 : .60), M * .42, .45 * (1 - deep));
        stars(c, W, H, t, f, q, u, function(){ return 1 - .30 * deep; }, skip);
        var kn = chess * S(9, 27, p), kq = chess * S(19, 37, p); if (tall){ morph(c, 'n', kn, W * (.36 + .0006 * p), H * .135, H * .30, .85); morph(c, 'q', kq, W * (.60 - .0006 * p), H * .86, H * .27, .72); } else { morph(c, 'n', kn, W * (.155 + .0006 * p), H * .40, H * .84, .85); morph(c, 'q', kq, W * (.855 - .0004 * p), H * .845, H * .58, .62); }
        if (chess){ walk(c, W, H, t, p - 6.6, 1); if (busy) mate(c, W, H, t, mp, L, bor, q, { q: 15.4, r: 19.0, n: 22.4, k: 25.2 }, 1); }
        c.restore();
        // the grass at the edge of his eye
        var im = I.blades; if (im){ var bw = Math.max(W * 1.16, H * .9), bh = bw * im.height / im.width * (tall ? 1.1 : .9); c.save(); c.globalAlpha = 1 - .35 * deep; c.transform(1, 0, .02 * Math.sin(t * .55) + .008 * Math.sin(t * 1.3), 1, 0, 0); c.drawImage(im, W / 2 - bw / 2 - H * .01, H - bh * .74 + bh * .12 * deep, bw, bh); c.restore(); }
        vignette(c, W, H, .45 + .30 * deep);
      },
      // from his side now, dark against the sky: she is looking at him, he is looking up, and then he isn't
      near: function(c, W, H, t){ var tall = H > W, p = t - 95, u = unit(W, H), q = plate(c, W, H, { dx: .12 + .002 * p, dy: -.18, z: 1.5, glow: .95, at: .95, soft: true, flip: true }), f = field(52, 240); c.globalCompositeOperation = 'lighter'; f.forEach(function(e){ if (e.m < .06) return; var x = q.x + e.x * q.s, y = q.y + e.y * q.s, d = (6 + 12 * e.m) * u; if (y > H * .72) return; c.globalAlpha = (.10 + .34 * e.m) * (.85 + .15 * Math.sin(t * e.w + e.p)); c.drawImage(SOFT, x - d, y - d, 2 * d, 2 * d); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        var tk = clamp((t - 105.9) / 1.9, 0, 1), e = ease(tk) * 7, tm = mouth('g5', t) || mouth('g6', t), O = [{ name: 'near_h', n: 2, i: Math.max(mouth('h10', t), mouth('h11', t)) - 1, box: BOX.near_h }], a = Math.floor(e), v = e - a;
        if (tk <= 0) O.push({ name: 'near_g', n: 2, i: mouth('g4', t) - 1, box: BOX.near_g }); else if (tm && tk >= 1) O.push({ name: 'near_t', n: 9, i: 6 + tm, box: BOX.near_g }); else { if (a > 0) O.push({ name: 'near_t', n: 9, i: Math.min(6, a - 1), box: BOX.near_g }); if (v > .01 && a < 7) O.push({ name: 'near_t', n: 9, i: a, box: BOX.near_g, a: v }); }
        still(c, 'near', place(I.near, W, H, { fx: .58, fy: .8, x: (tall ? .47 : .58) + .0016 * (p - 9), y: 1.0, w: 1.08 - .0016 * p, h: tall ? .62 : 1.08 - .0016 * p, ground: true, bleed: true }), 1, O); vignette(c, W, H, .5); },
      // the whole sky
      final: function(c, W, H, t){
        var p = t - 111.4, tall = H > W, lift = ease((p - 5) / 15), B = SHOTS.behind(c, W, H, t, lift + 1e-6), u = unit(W, H), M = Math.max(W, H), out = 1 - S(17.5, 22.5, p), key = 'end' + W + 'x' + H, f = field(19, 600), L = mateLayout(W, H, 'end'), D = scatter(W, H, L), rise = H * .10 * (1 - lift);
        var list = MEN.map(function(m){ var a = L.at(m[2], m[3]); return { type: m[0], x: a[0], y: a[1], size: L.s * 1.08 }; }).concat(D.map(function(d){ return { type: d[0], x: d[2] * W, y: d[3] * H, size: d[4] * H }; })), bor = cache[key]; if (!bor) bor = cache[key] = borrow(f, B.q, list, W, H);
        var skip = {}, st = function(i){ return i < MEN.length ? 1.6 + MEN[i][4] * .42 : D[i - MEN.length][5] + 1.2; }; bor.home.forEach(function(h, i){ if (p > st(i)) h.forEach(function(e){ if (e) skip[f.findIndex(function(s){ return s.x === e[0] && s.y === e[1]; })] = 1; }); });
        stars(c, W, H, t, f, B.q, u, function(x, y){ return (1 - .92 * S(B.hz - .30, B.hz, y)) * (p > 19 ? 1 - S(19 + 2.4 * (x * .5 + y * .5), 21 + 2.4 * (x * .5 + y * .5), p) : 1); }, skip);
        cloud(c, I.cloud2, W * .22, H * .44, M * .50, .42 * (1 - S(2, 9, p))); cloud(c, I.cloud1, W * .80, H * .30, M * .52, .5 * (1 - S(2, 9, p)));
        c.save(); c.translate(0, -rise);
        // a wide faint grid of stars behind everything, bending away like the inside of a dome
        c.globalCompositeOperation = 'lighter'; for (var i = -9; i <= 9; i++) for (var j = -5; j <= 5; j++){ var gx = i * L.s, gy = j * L.s, r = Math.hypot(gx, gy) / M, x = W / 2 + gx * (1 + .10 * r), y = H * .45 + gy * (1 + .10 * r); star(c, x, y, .6 * u, .24 * S(2 + r * 9, 5 + r * 9, p) * out * (.75 + .25 * Math.sin(t * .9 + i * 2 + j * 5)), 0); } c.globalCompositeOperation = 'source-over';
        D.forEach(function(d, i){ var k = S(st(i + MEN.length), st(i + MEN.length) + 4.2, p), a = (1 - S(16.8 + i * .07, 19.8 + i * .07, p)) * d[6]; piece(c, d[0], d[1], d[2] * W, d[3] * H, d[4] * H, { k: k, u: u * (.55 + .45 * d[6]), t: t, a: a, glow: .85, home: k < 1 ? homes(bor.home[i + MEN.length], { x: B.q.x, y: B.q.y + rise, s: B.q.s }) : null }); });
        // the mate again, already played: he can teach her that one
        var m2 = [['k', 'b', 7, 7], ['p', 'b', 6, 6], ['p', 'b', 7, 6], ['r', 'b', 6, 7], ['n', 'w', 5, 6]]; var hm = [0, 1, 2, 3, 4]; m2.forEach(function(m, i){ var a = L.at(m[2], m[3]), s = L.s * 1.08, k = S(1.6 + i * .8, 5.6 + i * .8, p), last = m[0] === 'n', al = 1 - S(last ? 20.2 : 18.2 + i * .25, last ? 23.2 : 20.8 + i * .25, p); piece(c, m[0], m[1], a[0], a[1], s, { k: k, u: u, t: t, a: al, glow: last ? 1 + .5 * S(6, 9, p) : 1, home: k < 1 ? homes(bor.home[hm[i]], { x: B.q.x, y: B.q.y + rise, s: B.q.s }) : null }); });
        c.restore(); B.ground(1 - .8 * S(12, 18, p)); vignette(c, W, H, .5); var d2 = S(17.5, 21, p) * .86 + S(21.5, 24, p) * .14; if (d2 > 0){ c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,' + (d2 * (1 - 0)).toFixed(3) + ')'; /* the sky goes first, the last knight a little later */ c.globalCompositeOperation = 'source-over'; if (p < 21.5) shade(c, W, H, d2, L, rise); else c.fillRect(0, 0, W, H); }
      }
    };
    // the dark comes in from the edges and reaches the knight last
    function shade(c, W, H, a, L, rise){ var k = L.at(5, 6), r = Math.hypot(W, H), g = c.createRadialGradient(k[0], k[1] - rise, L.s * .5, k[0], k[1] - rise, mix(r, L.s * 2.4, a / .86)); g.addColorStop(0, 'rgba(0,0,0,' + .35 * a + ')'); g.addColorStop(1, 'rgba(0,0,0,' + Math.min(1, a * 1.16) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    function far(c, W, H, f){ var im = I.far; if (!im) return; var h = f.w * im.height / im.width; c.globalAlpha = f.a; c.drawImage(im, f.x - f.w / 2, f.y - h * .52, f.w, h); var g = c.createLinearGradient(0, f.y + h * .30, 0, f.y + h * .46); g.addColorStop(0, 'rgba(3,5,10,0)'); g.addColorStop(1, 'rgb(3,5,10)'); c.fillStyle = g; c.fillRect(0, f.y + h * .30, W, Math.max(0, H - f.y - h * .30 + 2)); c.globalAlpha = 1; }
    var BOX = {side_g:[0.34,0.42,0.24,0.38],side_h:[0.39,0.52,0.29,0.4],near_g:[0.38,0.66,0.265,0.34],near_h:[0.61,0.66,0.21,0.29]};
    // ================ the cut: shot, from, to, and how long it takes to dissolve in ================
    var CUT = [['open', 0, 14.6, 0], ['behind', 14, 26.2, 1.8], ['pano', 25, 36.6, 1.8], ['side', 35, POV, 1.6], ['pov', POV, 96.8, 0], ['near', 95.2, 113.2, 1.6], ['final', 111.4, DUR + 1, 1.9]];
    var tmp = null;
    function shot(c, n, W, H, t){ c.save(); var r = SHOTS[n](c, W, H, t); if (n === 'behind') r.ground(1), vignette(c, W, H, .5); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    function draw(c, W, H, t){
      t = clamp(t, 0, DUR); var on = CUT.filter(function(s){ return t >= s[1] && t < s[2]; }); if (!on.length) on = [CUT[CUT.length - 1]];
      c.setTransform(1, 0, 0, 1, 0, 0); shot(c, on[0][0], W, H, t);
      if (on[1]){ if (!tmp || tmp.width !== W || tmp.height !== H) tmp = mk(W, H); var x = tmp.getContext('2d'); shot(x, on[1][0], W, H, t); c.globalAlpha = S(on[1][1], on[1][1] + on[1][3], t); c.drawImage(tmp, 0, 0); c.globalAlpha = 1; }
      lids(c, W, H, blink(t));
      var b = Math.max(1 - S(.6, 4.2, t), S(DUR - 1.2, DUR - .2, t)); if (b > 0){ c.fillStyle = 'rgba(0,0,0,' + b + ')'; c.fillRect(0, 0, W, H); }
      if (I.grain){ if (!cache.grain) cache.grain = c.createPattern(I.grain, 'repeat'); var n = Math.floor(t * 12), r = rng(n * 7919); c.save(); c.globalAlpha = .30; c.translate(-Math.floor(r() * 256), -Math.floor(r() * 256)); c.fillStyle = cache.grain; c.fillRect(0, 0, W + 256, H + 256); c.restore(); }
    }
    return { draw: draw };
  }
  // the words on the screen at second t: { text, who, a (how strong) } or null
  function caption(t){ for (var i = LINES.length - 1; i >= 0; i--){ var l = LINES[i], n = LINES[i + 1], end = Math.min(l.t + l.d + 1.5, n ? n.t - .12 : 1e9); if (t >= l.t - .05 && t < end) return { text: l.text, who: l.who, a: Math.min(1, (t - l.t + .05) / .35, (end - t) / .4) * mix(.55, 1, l.near === undefined ? 1 : l.near), near: l.near === undefined ? 1 : l.near }; } return null; }
  var A = { DUR: DUR, POV: POV, LINES: LINES, ART: ART, MATE: MATE, STILLS: STILLS, create: create, caption: caption };
  root.SqHomecomingFilm = A; if (typeof module === 'object' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
