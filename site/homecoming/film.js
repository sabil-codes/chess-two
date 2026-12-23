// site/homecoming/film.js: the homecoming scene, frame by frame. Two people on a hill at night, and the sky as he sees it.
// Pure drawing on a 2D canvas: draw(ctx, w, h, t) paints second t of the film and nothing else, so the page, the still
// version and tools/homecoming/video.js (which makes the video without a browser) all show exactly the same pictures.
// The people, the hill and the Milky Way are pictures (site/homecoming/art, made by tools/homecoming); every star is live.
// The chessmen are never drawn: each is three thousand stars (men.js) that come together, and part again. No outlines, no lines.
// The six of them hang in the sky from the first minute, loose and askew, before he (or anybody) notices.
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
  var TURN = 105.9;                     // when he turns his head to her, right after she has said it
  var VOICES = 'voices.mp3';
  // LINES' t and d, TURN, VOICES and MOUTH are rewritten by tools/homecoming/voicemix.mjs when new voices are recorded
  // how open the mouth is, 12 times a second, for the lines where you see who is talking (tools/homecoming/voices.py)
  var MOUTH = { g1: '02221112111012001102111100000', h1: '021221110000', g4: '1222002211111110010000', h10: '0222101000', h11: '1211121120100111111102120210000', g5: '012101000', g6: '12021110101110000' };
  var ART = ['night', 'far', 'blades', 'wide', 'behind', 'pano', 'side', 'side_g', 'side_h', 'near', 'near_g', 'near_h', 'near_t',
    'wide_grass', 'behind_grass', 'pano_grass', 'side_grass', 'near_grass', 'side_gb', 'side_hb', 'near_gb', 'near_hb'];
  // since Dec 23 each hill picture is two layers: <name>_grass (the hill, which the wind moves) and <name> (the two of them, who breathe).
  // Without the _grass pictures the people picture is the whole picture, as before, and nothing moves in it.
  // when they blink, in seconds: him (g) and her (h), in each close shot. A blink takes a quarter of a second. He blinks only before he turns his head
  var BLINK = { side_g: [36.6, 41.9, 46.45], side_h: [37.6, 42.8, 45.4], near_g: [97.1, 101.4, 104.3], near_h: [96.3, 99.6, 103.0, 106.6, 109.7, 112.4] };
  // where each chest is, in the people picture (x, y, width, height, all 0-1), and how long a breath takes: his slower, hers a little quicker
  var BREATH = { side: [[.08, .56, .30, .10, 5.1, .3], [.02, .68, .38, .13, 4.3, 2.2]], near: [[.645, .88, .17, .12, 5.0, 1.1], [.83, .80, .17, .14, 4.2, 3.0]] };
  // the game in the sky: the film stops at `at` and goes on at `back`; the position is the mate's, with White's king and pawns, which the film never shows
  var PLAY = { at: 74.9, back: 75.7, fen: '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', moves: 14, idle: 20 };
  var TOWN = [0.3219,0.55,2.5,2,0.6698,0.6393,2.5,1,0.5941,0.5464,2.5,0,0.4462,0.6857,2.5,1,0.5309,0.6696,2.5,0,0.7097,0.6554,2.5,0,0.5705,0.7018,2.5,0,0.2896,0.7214,2.5,0,0.6132,0.525,2.5,0,0.3187,0.6804,2.5,0,0.3302,0.6036,2.5,1,0.5312,0.6911,2.5,0,0.5628,0.5321,2.5,1,0.3778,0.6571,2.5,0,0.8885,0.6232,2.2,0,0.7587,0.6357,2.17,2,0.6767,0.7071,2.15,0,0.7188,0.6946,2.09,0,0.3663,0.5786,2.07,0,0.3483,0.5268,1.99,0,0.7733,0.6107,1.96,0,0.7819,0.5911,1.92,0,0.3628,0.7196,1.89,1,0.3979,0.6893,1.86,0,0.3691,0.7429,1.77,1,0.5243,0.5018,1.74,2,0.3097,0.7446,1.74,0,0.5198,0.7196,1.72,0,0.7288,0.5268,1.68,0,0.3024,0.5732,1.66,0,0.6545,0.5107,1.66,0,0.5163,0.6732,1.65,0,0.3674,0.7107,1.63,0,0.4708,0.5214,1.6,0,0.5278,0.5036,1.59,0,0.4236,0.5179,1.55,0,0.5663,0.6286,1.54,1,0.2958,0.5125,1.52,0,0.3507,0.5268,1.51,1,0.4326,0.625,1.5,0,0.226,0.5982,1.48,1,0.6913,0.625,1.47,0,0.5878,0.55,1.45,0,0.3937,0.65,1.44,0,0.4094,0.5536,1.42,0,0.316,0.6375,1.41,0,0.25,0.5893,1.41,0,0.6979,0.6554,1.39,2,0.399,0.6482,1.37,1,0.7632,0.6946,1.36,1,0.7344,0.6911,1.34,1,0.5632,0.625,1.34,0,0.5715,0.5554,1.34,0,0.3174,0.5554,1.28,0,0.2601,0.6089,1.28,0,0.5611,0.5357,1.26,0,0.8601,0.6411,1.25,0,0.6229,0.6446,1.24,0,0.351,0.525,1.24,0,0.8788,0.6125,1.23,0,0.566,0.6232,1.22,1,0.7031,0.575,1.21,0,0.3108,0.5929,1.21,0,0.4531,0.5464,1.2,0,0.5608,0.5589,1.19,0,0.5469,0.5714,1.19,0,0.5184,0.5375,1.18,0,0.3299,0.5982,1.17,0,0.6378,0.5125,1.17,2,0.3569,0.6107,1.17,0,0.3403,0.6286,1.16,0,0.4625,0.5446,1.16,0,0.5142,0.6714,1.16,0,0.7889,0.6964,1.15,2,0.683,0.5375,1.14,0,0.6736,0.6089,1.13,0,0.5813,0.5232,1.13,1,0.4052,0.7357,1.12,0,0.2424,0.5214,1.1,1,0.4628,0.6839,1.07,2,0.6778,0.5446,1.07,2,0.5285,0.6321,1.06,1,0.7344,0.5268,1.06,0,0.6997,0.5286,1.05,1,0.5295,0.6018,1.05,0,0.5392,0.575,1.05,0,0.3024,0.7232,1.04,1,0.3962,0.675,1.04,0,0.5424,0.5286,1.04,0,0.5535,0.5446,1.03,1,0.7562,0.5857,1.03,1,0.9059,0.6,1.03,2,0.3937,0.6625,1.03,0,0.5701,0.5679,1.02,0,0.6774,0.7161,1.02,0,0.6514,0.5321,1.01,0,0.6191,0.5411,1.01,0,0.7948,0.5589,1.01,0,0.4934,0.6054,0.99,1,0.6896,0.5179,0.98,0,0.3719,0.5875,0.98,0,0.7441,0.5536,0.98,1,0.5396,0.6482,0.97,0,0.6715,0.7054,0.93,0,0.5778,0.6839,0.93,1,0.5608,0.5518,0.93,0,0.5851,0.6196,0.93,0,0.5806,0.5107,0.93,0,0.5549,0.575,0.92,1,0.7576,0.7054,0.91,0,0.4257,0.5214,0.9,1,0.5875,0.5946,0.88,0,0.7094,0.6054,0.87,0,0.2913,0.7143,0.86,0,0.5406,0.5732,0.85,1,0.5615,0.5232,0.85,0,0.3288,0.7143,0.85,1,0.3622,0.525,0.85,1,0.8288,0.5857,0.85,0,0.6875,0.525,0.84,0,0.8604,0.6554,0.83,0,0.6375,0.5339,0.83,0,0.5017,0.6143,0.83,1,0.5986,0.6821,0.83,1,0.5424,0.7232,0.82,0,0.4444,0.7304,0.82,0,0.7566,0.5554,0.82,0,0.7569,0.6054,0.8,0,0.8837,0.6661,0.8,0,0.3993,0.55,0.8,1,0.4885,0.5125,0.8,0,0.4639,0.5643,0.79,1,0.6292,0.6107,0.79,2,0.2885,0.5607,0.78,0,0.3816,0.6696,0.78,0,0.4163,0.5161,0.78,0,0.9563,0.6857,0.77,2,0.6642,0.5518,0.77,1,0.425,0.5589,0.77,1,0.6872,0.5107,0.77,0,0.6257,0.6875,0.76,0,0.2941,0.5286,0.76,0,0.3743,0.6536,0.75,1,0.7892,0.6339,0.75,0,0.7625,0.5393,0.75,0,0.2979,0.5232,0.74,0,0.4573,0.5268,0.74,0,0.7545,0.5679,0.73,0,0.2726,0.6696,0.72,0,0.2785,0.6875,0.72,0];   // x, y (in far.webp), light, colour: the brightest lights of the town (tools/homecoming/town.py)
  var MATE = { fen: '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', moves: ['c4g8', 'f8g8', 'h6f7'] };
  // the still version shows one held picture per moment: [from second, the second of the film to draw]
  var STILLS = [[0, 13], [15, 21], [26, 31], [36, 40.5], [46.9, 50], [54, 59], [60, 66], [69, 74.5], [76, 79], [80, 82.2], [83.4, 85], [86.4, 88], [90.6, 93], [96, 98.2], [107.4, 108.4], [112.6, 122], [132, 135.6]];
  var clamp = function(x, a, b){ return x < a ? a : x > b ? b : x; }, S = function(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, mix = function(a, b, k){ return a + (b - a) * k; };
  var ease = function(k){ k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
  function rng(s){ return function(){ s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var TINT = ['214,228,255', '255,240,222', '236,242,255'];

  function create(o){
    // o: { images, canvas(w, h), men (site/homecoming/men.js) }
    var I = o.images, mk = o.canvas, cache = {};
    // ---------------- soft star pictures, drawn once
    function dot(rgb){ var c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.09, 'rgba(255,255,255,.95)'); g.addColorStop(.17, 'rgba(' + rgb + ',.42)'); g.addColorStop(.4, 'rgba(' + rgb + ',.10)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
    var DOT = TINT.concat('255,120,90').map(dot), SOFT = (function(){ var c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(200,218,255,.55)'); g.addColorStop(.55, 'rgba(190,210,255,.32)'); g.addColorStop(.8, 'rgba(180,205,255,.10)'); g.addColorStop(1, 'rgba(180,205,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })();
    function star(c, x, y, r, a, tint){ if (a <= .004) return; c.globalAlpha = a > 1 ? 1 : a; var d = r * 7; c.drawImage(DOT[tint || 0], x - d / 2, y - d / 2, d, d); }
    // ---------------- the sky: the painted plate, a little horizon light, then the stars
    // v: { dx, dy (moves the sky, in heights), z (zoom), glow (light near the ground), at (where the ground is, 0-1) }
    function plate(c, W, H, v){ var im = I.night, s = Math.max(W, H) * 1.34 * (v.z || 1), x = (W - s) / 2 + (v.dx || 0) * H, y = (H - s) / 2 + (v.dy || 0) * H; c.globalAlpha = 1; c.fillStyle = '#060b18'; c.fillRect(0, 0, W, H); c.globalAlpha = v.dim === undefined ? 1 : v.dim; if (im && v.soft){ if (!cache.soft){ var mid = mk(128, 128), tiny = mk(32, 32); mid.getContext('2d').drawImage(im, 0, 0, 128, 128); var m2 = tiny.getContext('2d'); m2.imageSmoothingEnabled = true; m2.imageSmoothingQuality = 'high'; m2.drawImage(mid, 0, 0, 32, 32); cache.soft = mk(9, 9); var m3 = cache.soft.getContext('2d'); m3.imageSmoothingEnabled = true; m3.imageSmoothingQuality = 'high'; m3.drawImage(tiny, 0, 0, 9, 9); } im = cache.soft; c.globalAlpha *= .66; /* far out of focus: only a change of light, nothing that could be a cloud */ c.imageSmoothingQuality = 'high'; } if (im && v.rot){ c.save(); c.translate(W / 2, H / 2); c.rotate(v.rot); c.translate(-W / 2, -H / 2); c.drawImage(im, x, y, s, s); c.restore(); } else if (im){ if (v.flip){ c.save(); c.translate(W, 0); c.scale(-1, 1); c.drawImage(im, W - x - s, y, s, s); c.restore(); } else c.drawImage(im, x, y, s, s); } c.globalAlpha = 1;
      if (v.glow){ var g = c.createLinearGradient(0, 0, 0, H * (v.at || 1)); g.addColorStop(0, 'rgba(40,66,120,0)'); g.addColorStop(.45, 'rgba(48,78,132,' + .16 * v.glow + ')'); g.addColorStop(.8, 'rgba(78,110,158,' + .42 * v.glow + ')'); g.addColorStop(1, 'rgba(128,146,172,' + .60 * v.glow + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); } return { x: x, y: y, s: s, flip: v.flip, rot: v.rot }; }
    // the few big stars that are out of focus behind the close shots
    function field(seed, n){ var k = seed + ':' + n; if (cache[k]) return cache[k]; var r = rng(seed), a = []; for (var i = 0; i < n; i++){ var m = Math.pow(r(), 3.2); a.push({ x: r(), y: r(), m: m, p: r() * 6.28, w: .5 + r() * 1.1 }); } return cache[k] = a; }
    var unit = function(W, H){ return Math.max(.8, Math.min(W, H) / 1080 * 1.55); };
    // ---------------- starlight: tens of thousands of stars are added straight into the pixels, which is far quicker than drawing them
    // three layers: the stars themselves; their glow (small and soft); and the body of a piece, which hides what is behind it
    var Q = 6, lay = null, big = [];
    function layers(W, H){
      if (!lay || lay.W !== W || lay.H !== H){ var gw = Math.ceil(W / Q) + 4, gh = Math.ceil(H / Q) + 4, A = mk(W, H), B = mk(gw, gh), V = mk(gw, gh), a = A.getContext('2d'), b = B.getContext('2d'), v = V.getContext('2d'); lay = { W: W, H: H, gw: gw, gh: gh, A: A, B: B, V: V, a: a, b: b, v: v, ia: a.createImageData(W, H), ib: b.createImageData(gw, gh), iv: v.createImageData(gw, gh), glow: new Float32Array(gw * gh * 3), body: new Float32Array(gw * gh), veil: new Float32Array(gw * gh), tmp: new Float32Array(gw * gh * 3) }; lay.px = lay.ia.data; lay.p32 = new Uint32Array(lay.px.buffer); }
      lay.p32.fill(0xff000000); lay.glow.fill(0); lay.body.fill(0); lay.veil.fill(0); big.length = 0; return lay;
    }
    // one star: e is its light, 1 = a clear small star. Brighter ones are kept for later and get a soft round picture
    function put(x, y, r, g, b, e, haze){
      var L = lay, W = L.W, ix = x | 0, iy = y | 0; if (x < 1 || y < 1 || ix >= W - 2 || iy >= L.H - 2 || e < .006) return;
      if (e > 1.15) big.push(x, y, r, g, b, e); 
      var fx = x - ix, fy = y - iy, k = (e > 1.15 ? 1.15 : e) * 235, p = (iy * W + ix) * 4, P = L.px, w = (1 - fx) * (1 - fy) * k; P[p] += r * w; P[p + 1] += g * w; P[p + 2] += b * w; w = fx * (1 - fy) * k; P[p + 4] += r * w; P[p + 5] += g * w; P[p + 6] += b * w; p += W * 4; w = (1 - fx) * fy * k; P[p] += r * w; P[p + 1] += g * w; P[p + 2] += b * w; w = fx * fy * k; P[p + 4] += r * w; P[p + 5] += g * w; P[p + 6] += b * w;
      if (haze > 0){ var q = ((iy / Q | 0) + 2) * L.gw + (ix / Q | 0) + 2, h = e * haze, G = L.glow; q *= 3; G[q] += r * h; G[q + 1] += g * h; G[q + 2] += b * h; }
    }
    function blur(a, n, ch, r){ // two soft passes, sideways and down, on the small layers
      var w = lay.gw, h = lay.gh, T = lay.tmp, N = 2 * r + 1, x, y, k, i, s; for (var pass = 0; pass < n; pass++) for (k = 0; k < ch; k++){
        for (y = 0; y < h; y++){ s = 0; for (x = -r; x < w; x++){ if (x + r < w) s += a[(y * w + x + r) * ch + k]; if (x - r - 1 >= 0) s -= a[(y * w + x - r - 1) * ch + k]; if (x >= 0) T[(y * w + x) * ch + k] = s / N; } }
        for (x = 0; x < w; x++){ s = 0; for (y = -r; y < h; y++){ if (y + r < h) s += T[((y + r) * w + x) * ch + k]; if (y - r - 1 >= 0) s -= T[((y - r - 1) * w + x) * ch + k]; if (y >= 0) a[(y * w + x) * ch + k] = s / N; } } } }
    function veiled(x, y){ var L = lay; if (x < 0 || y < 0 || x >= L.W || y >= L.H) return 0; var gx = x / Q + 1.5, gy = y / Q + 1.5, i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, w = L.gw, v = L.veil, p = j * w + i; return (v[p] * (1 - fx) + v[p + 1] * fx) * (1 - fy) + (v[p + w] * (1 - fx) + v[p + w + 1] * fx) * fy; }
    // lay it all over the picture: first the dark bodies, then the glow, then the stars
    function shine(c, W, H, a){
      var L = lay, n = L.gw * L.gh, i, d = L.iv.data, v = L.veil, G = L.glow, e = L.ib.data; for (i = 0; i < n; i++){ d[i * 4] = 4; d[i * 4 + 1] = 7; d[i * 4 + 2] = 19; d[i * 4 + 3] = v[i] * 255; } L.v.putImageData(L.iv, 0, 0);
      blur(G, 2, 3, 1); for (i = 0; i < n; i++){ e[i * 4] = G[i * 3] * 255; e[i * 4 + 1] = G[i * 3 + 1] * 255; e[i * 4 + 2] = G[i * 3 + 2] * 255; e[i * 4 + 3] = 255; } L.b.putImageData(L.ib, 0, 0); L.a.putImageData(L.ia, 0, 0);
      c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'medium'; c.globalAlpha = a; c.drawImage(L.V, -1.5 * Q, -1.5 * Q, L.gw * Q, L.gh * Q); c.globalCompositeOperation = 'lighter'; c.drawImage(L.B, -1.5 * Q, -1.5 * Q, L.gw * Q, L.gh * Q); c.drawImage(L.A, 0, 0);
      var u = unit(W, H); for (i = 0; i < big.length; i += 6) star(c, big[i], big[i + 1], (.50 + .30 * Math.min(3, big[i + 5] - 1)) * u, Math.min(1, .30 + .4 * (big[i + 5] - 1.15)) * a, big[i + 2] > big[i + 4] * 1.04 ? 1 : big[i + 4] > big[i + 2] * 1.1 ? 0 : 2); c.restore(); c.globalAlpha = 1;
    }
    // ---------------- the sky's own stars, always the same ones, thicker along the Milky Way. x, y: where on the painted plate
    var SKY = (function(){ var r = rng(77), n = 9000, a = { n: n, x: new Float32Array(n), y: new Float32Array(n), e: new Float32Array(n), w: new Float32Array(n), p: new Float32Array(n), r: new Float32Array(n), b: new Float32Array(n) }, i = 0, ca = Math.cos(.62), sa = Math.sin(.62); while (i < n){ var x = r(), y = r(), v = -(x - .5) * sa + (y - .5) * ca; if (r() > .24 + .76 * Math.exp(-v * v / .017)) continue; var m = Math.pow(1 - r() * .9985, -.62) * .085, k = r() * 2 - 1; a.x[i] = x; a.y[i] = y; a.e[i] = Math.min(m, 3.2); a.w[i] = .35 + r() * 1.3; a.p[i] = r() * 6.283; a.r[i] = 1 + .16 * k; a.b[i] = 1.04 - .20 * k; i++; } return a; })();
    // go: (i, x, y, e) may move or dim a star; it returns nothing and writes to `at`
    var at = [0, 0, 0];
    function stars(W, H, t, q, fade, go){ var rc = Math.cos(q.rot || 0), rs = Math.sin(q.rot || 0); for (var i = 0; i < SKY.n; i++){ var x = q.x + (q.flip ? 1 - SKY.x[i] : SKY.x[i]) * q.s, y = q.y + SKY.y[i] * q.s, e = SKY.e[i]; if (q.rot){ var X = x - W / 2, Y = y - H / 2; x = W / 2 + X * rc - Y * rs; y = H / 2 + X * rs + Y * rc; } if (go){ at[0] = x; at[1] = y; at[2] = e; go(i); x = at[0]; y = at[1]; e = at[2]; } if (x < 0 || y < 0 || x > W || y > H) continue; if (fade) e *= fade(x / W, y / H); if (e < .008) continue; e *= .84 + .16 * Math.sin(t * SKY.w[i] + SKY.p[i]); e *= 1 - veiled(x, y); put(x, y, SKY.r[i], .98, SKY.b[i], e, e > .5 ? .16 : 0); } }
    // ---------------- the chessmen. MAN[type]: the stars of one piece, best spread first, so a far piece can use only the first few
    var MAN = (function(){ var m = o.men || root.SqHomecomingMen; if (!m) return null; var s = root.atob ? root.atob(m.data) : Buffer.from(m.data, 'base64').toString('latin1'), out = {}, n = m.n; 'prnbqk'.split('').forEach(function(k, j){ var a = new Float32Array(n * 7), at0 = j * n * 10; for (var i = 0; i < n; i++){ var p = at0 + i * 10; for (var d = 0; d < 3; d++){ var v = s.charCodeAt(p + d * 2) | s.charCodeAt(p + d * 2 + 1) << 8; a[i * 7 + d] = (v > 32767 ? v - 65536 : v) / 32767 * 2.5; v = s.charCodeAt(p + 6 + d); a[i * 7 + 3 + d] = (v > 127 ? v - 256 : v) / 127; } a[i * 7 + 6] = s.charCodeAt(p + 9) / 255; } out[k] = a; }); out.stars = n; return out; })();
    var TALL = { p: 1.08, r: 1.20, n: 1.33, b: 1.68, q: 1.85, k: 2.12 };
    // what every star of a piece is like: where it drifts when the piece is only a loose cluster, how late it comes, how bright it is
    var LAGS = 20, ODD = (function(){ var r = rng(505), n = 3000, a = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), d: new Float32Array(n), e: new Float32Array(n), w: new Float32Array(n), l: new Uint8Array(n) }; for (var i = 0; i < n; i++){ var g = Math.sqrt(-2 * Math.log(1 - r() * .9999)), h = r() * 6.283, g2 = Math.sqrt(-2 * Math.log(1 - r() * .9999)) * Math.cos(r() * 6.283), far = .5 + 1.1 * Math.pow(r(), 3); a.x[i] = g * Math.cos(h) * .40 * far; a.z[i] = g * Math.sin(h) * .40 * far; a.y[i] = g2 * .46 * far; a.d[i] = r(); a.e[i] = Math.min(4, Math.pow(1 - r() * .999, -.45)); a.w[i] = r() * 6.283; var l = r(); a.l[i] = l < .5 ? 0 : Math.floor(Math.pow((l - .5) * 2, 2.2) * (LAGS - .01)); } return a; })();
    // the eye: turn (yaw), look down (el), lean (roll), from how far (dist); (cx, cy) is where (0, 0, 0) lands, s the size of a square there
    function eye(v){ var cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), ce = Math.cos(v.el), se = Math.sin(v.el), cr = Math.cos(v.roll || 0), sr = Math.sin(v.roll || 0), a = [cy, 0, sy], b = [sy * se, ce, -cy * se], d = [-sy * ce, se, cy * ce]; return { m: [cr * a[0] - sr * b[0], cr * a[1] - sr * b[1], cr * a[2] - sr * b[2], sr * a[0] + cr * b[0], sr * a[1] + cr * b[1], sr * a[2] + cr * b[2], d[0], d[1], d[2]], d: v.dist, s: v.s, cx: v.cx, cy: v.cy }; }
    function see(E, x, y, z){ var m = E.m, w = E.d - (m[6] * x + m[7] * y + m[8] * z), k = w > .3 ? E.s * E.d / w : 0; return [E.cx + k * (m[0] * x + m[1] * y + m[2] * z), E.cy - k * (m[3] * x + m[4] * y + m[5] * z), k, w]; }
    var KEY = (function(){ var a = [-.52, .62, .58], l = Math.hypot(a[0], a[1], a[2]); return a.map(function(e){ return e / l; }); })();
    // men: a list of { type, white, pose(late) -> { x, y, z, yaw, tx, tz }, k 0-1 (loose cluster to piece), a (light), seed, burst 0-1, flare }
    // the nearest is drawn first, and hides what comes after it: no star shines through a piece
    function men(E, list, t, W, H, o2){
      if (!MAN) return; var L = lay, M = E.m, quiet = o2 && o2.loose === undefined ? 1 : o2 ? o2.loose : 1;
      list.forEach(function(e){ var p = e.pose(0); e.c = see(E, p.x, p.y + .6, p.z); }); list = list.filter(function(e){ return e.a > .004 && e.c[2] > 0 && e.c[0] > -e.c[2] * 2.5 && e.c[0] < W + e.c[2] * 2.5 && e.c[1] > -e.c[2] * 3 && e.c[1] < H + e.c[2] * 3; }).sort(function(a, b){ return a.c[3] - b.c[3]; });
      list.forEach(function(e){
        var A = MAN[e.type], sq = e.c[2], n = Math.min(MAN.stars, Math.max(26, Math.round(sq * sq * (o2 && o2.n || .42) * TALL[e.type]))), cells = Math.max(1, sq * sq * .62 * TALL[e.type] / (Q * Q)), up = clamp(.118 * sq * sq * TALL[e.type] / n, .5, 1.08), B = L.body, gw = L.gw, gh = L.gh, k = e.k, burst = e.burst || 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, T = [], used = e.trail ? LAGS : 1, i, j, sh = e.seed || 0;
        for (j = 0; j < used; j++){ var p = e.pose(j / LAGS * (e.trail || 0)), a = Math.cos(p.yaw || 0), b = Math.sin(p.yaw || 0), c1 = Math.cos(p.tx || 0), s1 = Math.sin(p.tx || 0), c2 = Math.cos(p.tz || 0), s2 = Math.sin(p.tz || 0); /* yaw, then lean */
          var r = [c2 * a, -s2, c2 * b, c1 * s2 * a + s1 * b, c1 * c2, c1 * s2 * b - s1 * a, s1 * s2 * a - c1 * b, s1 * c2, s1 * s2 * b + c1 * a], w = []; for (i = 0; i < 9; i++) w[i] = M[(i / 3 | 0) * 3] * r[i % 3] + M[(i / 3 | 0) * 3 + 1] * r[3 + i % 3] + M[(i / 3 | 0) * 3 + 2] * r[6 + i % 3]; for (i = 0; i < 3; i++) w[9 + i] = M[i * 3] * p.x + M[i * 3 + 1] * p.y + M[i * 3 + 2] * p.z; T.push(w); }
        var solid = S(.45, 1, k) * (1 - S(0, .35, burst)) * Math.min(1, e.a * 1.6), white = e.white, cr = white ? 1.0 : .60, cg = white ? .925 : .78, cb = white ? .80 : 1.10, hz = (white ? .085 : .075) * Math.min(1.6, 5.2 * cells / n / up) * (e.flare || 1), mid = TALL[e.type] * .5, spin = (1 - k) * 0;
        for (i = 0; i < n; i++){
          var o1 = (i + sh * 611) % 3000, q = i * 7, d = ODD.d[o1], kk = k >= 1 ? 1 : k <= 0 ? 0 : S(0, 1, k * 1.75 - d * .75), X = A[q], Y = A[q + 1], Z = A[q + 2], near = kk;
          if (kk < 1){ var l = 1 - kk, an = l * l * 2.4 + t * .012 * l, ca = Math.cos(an), sa = Math.sin(an), hx = ODD.x[o1], hz2 = ODD.z[o1], gx = hx * ca - hz2 * sa, gz = hx * sa + hz2 * ca; X = X * kk + gx * l; Y = Y * kk + (mid + ODD.y[o1]) * l; Z = Z * kk + gz * l; }
          if (burst > 0){ var bb = burst * (.35 + 1.3 * d), wv = ODD.w[o1]; X += (A[q] * 1.6 + ODD.x[o1] * 1.5 + .25 * Math.sin(wv + burst * 3)) * bb; Y += (.35 + .9 * ODD.d[(o1 * 7 + 3) % 3000]) * bb * bb * 1.6 + ODD.y[o1] * bb; Z += (A[q + 2] * 1.6 + ODD.z[o1] * 1.5) * bb; }
          var m = T[used > 1 ? ODD.l[o1] : 0], vx = m[0] * X + m[1] * Y + m[2] * Z + m[9], vy = m[3] * X + m[4] * Y + m[5] * Z + m[10], vz = m[6] * X + m[7] * Y + m[8] * Z + m[11], dw = E.d - vz; if (dw < .3) continue; var pr = E.s * E.d / dw, sx = E.cx + vx * pr, sy = E.cy - vy * pr; if (sx < 1 || sy < 1 || sx >= W - 2 || sy >= H - 2) continue;
          var nx = A[q + 3], ny = A[q + 4], nz = A[q + 5], ax = m[0] * nx + m[1] * ny + m[2] * nz, ay = m[3] * nx + m[4] * ny + m[5] * nz, az = m[6] * nx + m[7] * ny + m[8] * nz, edge = A[q + 6], front = az * 4 + .55; front = front < 0 ? 0 : front > 1 ? 1 : front;
          var df = ax * KEY[0] + ay * KEY[1] + az * KEY[2], rim = 1 - Math.abs(az); if (df < 0) df = 0; rim = rim * rim;
          var lit = (white ? (.44 + 1.35 * df + .70 * rim) * (.72 + .60 * edge) : (.10 + .22 * df + (ax < 0 ? 2.3 : 1.45) * rim) * (.55 + .95 * edge)) * front * ODD.e[o1] * .62 * up, loose = (ODD.e[o1] - 1) * .11 * quiet + (d < .05 ? .10 * quiet : 0), al = (loose * (1 - near) + lit * near) * e.a * (1 - burst * burst) * (.86 + .14 * Math.sin(t * 1.3 + ODD.w[o1]));
          if (kk > 0 && kk < 1) al += kk * (1 - kk) * .30 * e.a; if (used > 1 && ODD.l[o1]) al *= 1; if (e.flare) al *= e.flare;
          var hid = veiled(sx, sy); al *= 1 - hid; put(sx, sy, cr, cg, cb, al, hz * (.25 + .75 * near));
          if (solid > 0){ var gi = (sx / Q + 1.5) | 0, gj = (sy / Q + 1.5) | 0, gf = sx / Q + 1.5 - gi, gg = sy / Q + 1.5 - gj, gp = gj * gw + gi; B[gp] += (1 - gf) * (1 - gg); B[gp + 1] += gf * (1 - gg); B[gp + gw] += (1 - gf) * gg; B[gp + gw + 1] += gf * gg; if (gi < x0) x0 = gi; if (gi > x1) x1 = gi; if (gj < y0) y0 = gj; if (gj > y1) y1 = gj; }
        }
        // one brighter star in the middle of each loose cluster: these six are the pattern, if you know where to look
        if (k < 1 && quiet > 0 && !burst){ var pk = T[0], up1 = mix(mid, TALL[e.type] * .92, S(0, 1, k)), v3 = pk[6 + 1] * up1 + pk[11], pr2 = E.s * E.d / (E.d - v3); put(E.cx + (pk[1] * up1 + pk[9]) * pr2, E.cy - (pk[4] * up1 + pk[10]) * pr2, white ? 1.08 : .92, 1, white ? .84 : 1.12, (2.9 + .4 * Math.sin(t * .9 + sh * 2)) * quiet * e.a * (1 - S(.55, 1, k)), .5); }
        // its body joins the veil: whatever comes later is behind it
        if (solid > 0 && x1 >= 0){ x0 = Math.max(1, x0 - 2); y0 = Math.max(1, y0 - 2); x1 = Math.min(gw - 2, x1 + 3); y1 = Math.min(gh - 2, y1 + 3); var V = L.veil, dens = n / cells, kf = 3.4 / Math.max(.2, dens), y, x; for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++){ var g = y * gw + x, sum = (B[g] * 4 + (B[g - 1] + B[g + 1] + B[g - gw] + B[g + gw]) * 2 + B[g - gw - 1] + B[g - gw + 1] + B[g + gw - 1] + B[g + gw + 1]) / 16; if (sum <= 0) continue; var al2 = (1 - Math.exp(-kf * sum)) * solid * (white ? .50 : .95); V[g] = V[g] + (1 - V[g]) * al2; } for (y = y0 - 1; y <= y1 + 1; y++) B.fill(0, y * gw + x0 - 1, y * gw + x1 + 2); }
      });
    }
    // ---------------- the smothered mate. files and ranks count from 1; the middle of the picture is between f, g and h, 6, 7 and 8
    var MID = [5.7, 6.55], sqr = function(f, r, h){ return { x: f - MID[0], y: h || 0, z: -(r - MID[1]) }; };
    // where each man hangs before anybody looks: near his square, but not on it, too high or too low, and leaning
    var MEN = [
      { type: 'k', f: 8, r: 8, off: [.55, .75, .55], lean: [.16, -.34], yaw: .5, at: 7.6 }, { type: 'r', f: 6, r: 8, off: [-.75, .45, .95], lean: [-.22, .40], yaw: .3, at: 10.4 },
      { type: 'p', f: 7, r: 7, off: [-.30, -.35, -.55], lean: [.30, .34], yaw: 0, at: 11.8 }, { type: 'p', f: 8, r: 7, off: [.85, -.40, -.30], lean: [-.20, -.46], yaw: 0, at: 9.2 },
      { type: 'n', white: 1, f: 8, r: 6, off: [.25, -.80, -.85], lean: [.24, .30], yaw: 3.62, at: 13.4 }, { type: 'q', white: 1, f: 3, r: 4, off: [-.55, .55, .85], lean: [-.18, .32], yaw: 0, at: 15.0 }];
    var MOVE = { set: 20.3, q: 28.9, r: 32.5, n: 35.9, k: 38.4 };   // seconds after his eyes open: they find their squares, then the three moves
    // the camera of the pattern: at first a little turned and tipped, and straight once they stand
    function stage(W, H, p, z){ var tall = H > W, k = ease((p - MOVE.set) / 6.5), s = tall ? Math.min(W / 8.7, H / 12) : Math.min(H / 6.3, W / 10.6); return eye({ yaw: mix(.50, -.30, k) + .0035 * (p - 20), el: mix(.34, .50, k), roll: mix(-.20, 0, k), dist: 15, s: s * (z || 1), cx: W * (tall ? .56 : .53), cy: H * (tall ? .46 : .55) }); }
    function dress(e, i, p, set){ var k = ease((p - set - i * .42) / 3.3), b = sqr(e.f + e.off[0] * (1 - k), e.r + e.off[1] * (1 - k), e.off[2] * (1 - k) + Math.sin(k * Math.PI) * .22 + (1 - k) * .05 * Math.sin(p * .45 + i * 2)); b.tx = e.lean[0] * (1 - k) + (1 - k) * .03 * Math.sin(p * .31 + i); b.tz = e.lean[1] * (1 - k); b.yaw = e.yaw + (1 - k) * (.5 * (i % 2 ? 1 : -1) + p * .012); return b; }
    // the whole pattern at second p: loose clusters, pieces that lean, the pieces on their squares, the mate
    function pattern(E, W, H, t, p, a, loose){
      men(E, MEN.map(function(e, i){
        var k = clamp((p - e.at) / 6.2, 0, 1), m = { type: e.type, white: e.white, seed: i, k: k, a: a, trail: p > MOVE.set - 1 ? 1.5 : 0 };
        m.pose = function(late){ var s = p - late, b = dress(e, i, s, MOVE.set), g, n;
          if (e.type === 'q'){ g = ease((s - MOVE.q) / 2.5); b.x += 4 * g; b.z -= 4 * g; b.y += .5 * Math.sin(Math.PI * g); }
          if (e.type === 'r'){ g = ease((s - MOVE.r) / 1.9); b.x += g; }
          if (e.type === 'n'){ g = ease((s - MOVE.n) / 1.9); n = g * 3; b.x -= 2 * S(.0, 1, g); b.z -= S(.45, 1, g); b.y += 1.55 * Math.sin(Math.PI * g); b.yaw += .25 * g; }
          return b; };
        if (e.type === 'q'){ m.burst = clamp((p - MOVE.r - 1.0) / 3.4, 0, 1); if (m.burst >= 1) m.a = 0; }
        if (e.type === 'n') m.flare = 1 + .55 * S(MOVE.n + 1.5, MOVE.n + 2.6, p);
        if (e.type === 'k'){ m.burst = .85 * ease((p - MOVE.k) / 6.5); m.a *= 1 - .75 * S(MOVE.k, MOVE.k + 5, p); }
        return m; }), t, W, H, { loose: loose });
    }
    // the squares. Nothing is ruled: every star of the sky that would lie on a dark square slides over the edge into a light one,
    // and fainter ones join it. So the light squares are full of stars, and the dark ones are only night.
    // E: the camera the board is laid out for; all: the board goes on for ever, not only its 64 squares
    var hit = [0, 0]; function down(E, x, y){ var M = E.m, X = (x - E.cx) / (E.s * E.d), Y = -(y - E.cy) / (E.s * E.d), dy = M[1] * X + M[4] * Y - M[7]; if (dy > -.02) return null; var k = -(M[7] * E.d) / dy; hit[0] = M[6] * E.d + k * (M[0] * X + M[3] * Y - M[6]) + MID[0]; hit[1] = MID[1] - (M[8] * E.d + k * (M[2] * X + M[5] * Y - M[8])); return hit; }
    function comb(key, E, W, H, q, all){
      if (cache[key]) return cache[key]; var n = SKY.n, m = all ? 9000 : 6000, a = { f: new Float32Array(n + m), r: new Float32Array(n + m), on: new Uint8Array(n + m), d: new Float32Array(n + m), e: new Float32Array(m), n: n, m: m }, r = rng(313), M = E.m, rc = Math.cos(q.rot || 0), rs = Math.sin(q.rot || 0);
      function lay2(i, x, y){ var g = down(E, x, y); if (!g) return; var f = g[0], h = g[1]; if (!all && (f < .5 || f > 8.5 || h < .5 || h > 8.5)) return; var u = Math.round(f), v = Math.round(h); if (((u + v) % 2 + 2) % 2 === 0){ var du = f - u, dv = h - v, su = du < 0 ? -1 : 1, sv = dv < 0 ? -1 : 1; if (!all){ if (u + su < 1 || u + su > 8) su = -su; if (v + sv < 1 || v + sv > 8) sv = -sv; } if (Math.abs(du) > Math.abs(dv)) f = u + su * (1 - Math.abs(du) * .96); else h = v + sv * (1 - Math.abs(dv) * .96); } a.f[i] = f; a.r[i] = h; a.on[i] = 1; a.d[i] = Math.hypot(f - 7, h - 7); }
      for (var i = 0; i < n; i++){ var x = q.x + (q.flip ? 1 - SKY.x[i] : SKY.x[i]) * q.s, y = q.y + SKY.y[i] * q.s, X = x - W / 2, Y = y - H / 2; lay2(i, W / 2 + X * rc - Y * rs, H / 2 + X * rs + Y * rc); }
      for (i = 0; i < m; i++){ if (all) lay2(n + i, (r() * 1.3 - .15) * W, (r() * 1.3 - .15) * H); else { var p = see(E, r() * 8 + .5 - MID[0], 0, -(r() * 8 + .5 - MID[1])); lay2(n + i, p[0], p[1]); } a.e[i] = .34 + 1.0 * Math.pow(r(), 5); }
      return cache[key] = a;
    }
    // and under the stars, softly: a little light on the light squares, a little night on the dark ones
    function board(E, W, H, k, a, all, lit){ var dark = all ? .42 : .54, light = all ? .070 : .105, L = lay, V = L.veil, G = L.glow, w = L.gw, h = L.gh; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++){ var g = down(E, (i - 1.5) * Q, (j - 1.5) * Q); if (!g) continue; var f = g[0], r = g[1]; if (!all && (f < .5 || f > 8.5 || r < .5 || r > 8.5)) continue; var d = Math.hypot(f - 7, r - 7), kk = k(d + .6); if (kk <= 0) continue; kk *= a(d); if (kk <= .004) continue; var u = Math.round(f), v = Math.round(r), e = Math.min(.5 - Math.abs(f - u), .5 - Math.abs(r - v)) / .07, p = j * w + i, free = 1 - V[p]; if (e > 1) e = 1; var x2 = lit ? lit(u, v) * kk : 0; if (((u + v) % 2 + 2) % 2 === 0) V[p] += free * dark * kk * e * (1 - .7 * Math.min(1, x2)); else { e *= light * kk * free; } if (x2 > 0 || e > 0){ var q3 = p * 3, l2 = (((u + v) % 2 + 2) % 2 === 0 ? 0 : e) + x2 * .45 * Math.min(1, (.5 - Math.max(Math.abs(f - u), Math.abs(r - v))) / .12 + .2); G[q3] += .62 * l2; G[q3 + 1] += .78 * l2; G[q3 + 2] += 1.15 * l2; } } }
    // k(d): how far the squares have come at distance d from the king's corner; a(d): how bright they are there
    function squares(C, E, W, H, t, k, a){ var few = clamp(Math.pow(E.s / 130, 2), .22, 1); for (var i = 0; i < C.m; i++){ var j = C.n + i; if (!C.on[j]) continue; var kk = k(C.d[j] + (i % 17) * .09); if (kk <= 0) continue; var p = see(E, C.f[j] - MID[0], 0, MID[1] - C.r[j]); if (!(p[0] > 0 && p[1] > 0 && p[0] < W && p[1] < H)) continue; put(p[0], p[1], .92, .97, 1.06, C.e[i] * few * kk * a(C.d[j]) * (.85 + .15 * Math.sin(t * .8 + i)) * (1 - veiled(p[0], p[1])), .16); } }
    function slide(C, E, k, a){ return function(i){ if (!C.on[i]) return; var kk = k(C.d[i] + (i % 17) * .09); if (kk <= 0) return; var p = see(E, C.f[i] - MID[0], 0, MID[1] - C.r[i]); at[0] = mix(at[0], p[0], kk); at[1] = mix(at[1], p[1], kk); at[2] = mix(at[2], Math.min(1.1, .16 + 1.7 * at[2]) * a(C.d[i]), kk); }; }
    // the six, small, somewhere in a wide sky: f { x, y (on the screen), s: size of a square }
    function omen(W, H, t, x, y, s, a){ men(eye({ yaw: .50 + .0035 * -20, el: .34, roll: -.20, dist: 15, s: s, cx: x, cy: y }), MEN.map(function(e, i){ var b = dress(e, i, 0, 99); return { type: e.type, white: e.white, seed: i, k: 0, a: a, pose: function(){ return b; } }; }), t, W, H, { loose: 1 }); }
    // ---------------- pictures of the hill: placed by a point of interest, never stretched
    // f: { fx, fy: that point in the picture; x, y: where it goes on the screen; w: least width, h: least height (of the screen); cover, turn }
    function place(im, W, H, f){ if (!im) return null; var iw = im.width, ih = im.height, s = Math.max(W * f.w / iw, H * f.h / ih); return { s: s, x: f.bleed ? clamp(W * f.x - f.fx * iw * s, W - iw * s, 0) : W * f.x - f.fx * iw * s, y: f.ground ? H * f.y - ih * s : clamp(H * f.y - f.fy * ih * s, H - ih * s, 0), w: iw * s, h: ih * s }; }
    function still(c, name, q, a, over, o2){ var im = I[name]; if (!im || a <= .003) return;
      if (o2 && I[name + '_grass']){ var px = o2.par || 0, g2 = px ? { x: q.x - px, y: q.y + px * .15, w: q.w, h: q.h, s: q.s } : q; grass(c, o2.W, o2.H, I[name + '_grass'], g2, a, o2.t, o2.amp, o2.sheen); people(c, o2.W, o2.H, im, q, a, o2.breath, o2.t); }   // par: the hill behind them slides this many pixels against them, so the camera seems to move round them
      else { c.globalAlpha = a; c.drawImage(im, q.x, q.y, q.w, q.h); }
      (over || []).forEach(function(e){ // a face that changes: one row of small pictures laid over the big one at the same place
        var sh = I[e.name]; if (!sh || e.i < 0 || e.a === 0) return; var B = e.box, n = e.n, fw = sh.width / n; c.globalAlpha = a * (e.a === undefined ? 1 : e.a); c.drawImage(sh, e.i * fw, 0, fw, sh.height, q.x + B[0] * q.w, q.y + B[1] * q.h, B[2] * q.w, B[3] * q.h); }); c.globalAlpha = 1; }
    // ---------------- the hill is alive (Dec 23): wind in the grass, two people breathing, eyes that blink, a town that shimmers
    // the wind: rows of the grass picture slide sideways by a pixel or two, in waves that roll down the hill toward us, and each wave
    // catches a little moonlight. y: 0 the top of the picture, 1 the bottom; the near grass moves most
    function wave(t, y){ return .62 * Math.sin(6.283 * (y * 2.6 - t / 4.1)) + .38 * Math.sin(6.283 * (y * 6.1 - t / 2.6) + 1.3); }
    function gust(t){ return .62 + .38 * Math.sin(t * .23 + 1.1) * Math.sin(t * .11 + .4); }
    // the light on the waves (sheen > 0): the same rows once more, added faintly where a wave leans the blades over to show their backs to the moon.
    // Everything goes straight onto the picture, with no canvas in between: cheap even for a computer that draws without a graphics card
    function grass(c, W, H, im, q, a, t, amp, sheen){ var top = Math.max(0, Math.floor(q.y)), bot = Math.min(H, Math.ceil(q.y + q.h)), bh = 4, g = gust(t), pad = Math.abs(amp || 0) + 1.5, y, h, yn, dx, v;
      c.globalAlpha = a; for (y = top; y < bot; y += bh){ h = Math.min(bh, bot - y); yn = (y + h / 2 - q.y) / q.h; dx = (amp || 0) * g * wave(t, yn) * (.25 + .75 * yn); c.drawImage(im, 0, (y - q.y) / q.s, im.width, h / q.s, q.x - pad + dx, y, q.w + 2 * pad, h); }
      if (sheen){ c.globalCompositeOperation = 'lighter'; for (y = top; y < bot; y += bh){ h = Math.min(bh, bot - y); yn = (y + h / 2 - q.y) / q.h; v = Math.max(0, wave(t + .35, yn)); v = sheen * g * v * v * (.3 + .7 * yn) * a; if (v < .004) continue; dx = (amp || 0) * g * wave(t, yn) * (.25 + .75 * yn); c.globalAlpha = Math.min(1, v); c.drawImage(im, 0, (y - q.y) / q.s, im.width, h / q.s, q.x - pad + dx, y, q.w + 2 * pad, h); } c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = 1; }
    // breathing: each chest box rises by about one per cent of its height and falls again, more in the middle of the box than at its ends.
    // The picture is drawn whole except the boxes (a clip), then each box in thin upright strips, each stretched upward a little from its foot
    function people(c, W, H, im, q, a, boxes, t){ c.globalAlpha = a;
      if (!boxes){ c.drawImage(im, q.x, q.y, q.w, q.h); c.globalAlpha = 1; return; }
      var iw = im.width, ih = im.height; c.save(); c.beginPath(); c.rect(q.x, q.y, q.w, q.h); boxes.forEach(function(b){ c.rect(q.x + b[0] * q.w, q.y + b[1] * q.h, b[2] * q.w, b[3] * q.h); }); c.clip('evenodd'); c.drawImage(im, q.x, q.y, q.w, q.h); c.restore(); c.globalAlpha = a;
      boxes.forEach(function(b){ var X = q.x + b[0] * q.w, Y = q.y + b[1] * q.h, BW = b[2] * q.w, BH = b[3] * q.h, ph = .5 - .5 * Math.cos(6.283 * t / b[4] + b[5]), e = .011 * Math.pow(ph, 1.4), n = Math.max(6, Math.ceil(BW / 8)), sw = b[2] * iw / n, SW = BW / n;
        for (var j = 0; j < n; j++){ var u = (j + .5) / n, k = Math.sin(Math.PI * u), st = e * k * k; c.drawImage(im, b[0] * iw + j * sw, b[1] * ih, sw, b[3] * ih, X + j * SW - .3, Y - st * BH, SW + .6, BH * (1 + st)); } });
      c.globalAlpha = 1; }
    // how shut an eye is at second t: down in 70 ms, held for 50, up again in 130
    function shut(list, t){ var k = 0; (list || []).forEach(function(b){ var d = t - b; if (d > 0 && d < .25) k = Math.max(k, d < .07 ? d / .07 : d < .12 ? 1 : 1 - (d - .12) / .13); }); return k; }
    function mouth(id, t){ var l = LINES.filter(function(e){ return e.id === id; })[0], m = MOUTH[id]; if (!m || t < l.t || t > l.t + l.d) return 0; return +(m[Math.floor((t - l.t) * 12)] || 0); }
    function vignette(c, W, H, a, cx, cy){ var r = Math.hypot(W, H) / 2, g = c.createRadialGradient(W * (cx || .5), H * (cy || .5), r * .35, W / 2, H / 2, r * 1.05); g.addColorStop(0, 'rgba(3,5,12,0)'); g.addColorStop(1, 'rgba(3,5,12,' + a + ')'); c.fillStyle = g; c.globalAlpha = 1; c.fillRect(0, 0, W, H); }
    // ---------------- his eyelids: k 0 open, 1 closed
    function lids(c, W, H, k){ if (k <= 0) return; if (k >= 1){ c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; } var sag = H * .30 * (1 - k * .75), top = mix(-H * .32, H * .60, k), bot = mix(H * 1.34, H * .52, k), n = 12; c.fillStyle = '#000'; for (var i = 0; i < n; i++){ var o2 = (i / n - .5) * H * .13; c.globalAlpha = .26; c.beginPath(); c.moveTo(-9, -9); c.lineTo(-9, top + sag * .9 + o2); c.quadraticCurveTo(W / 2, top - sag * .9 + o2, W + 9, top + sag * .9 + o2); c.lineTo(W + 9, -9); c.fill(); c.beginPath(); c.moveTo(-9, H + 9); c.lineTo(-9, bot - sag * .5 - o2); c.quadraticCurveTo(W / 2, bot + sag * .5 - o2, W + 9, bot - sag * .5 - o2); c.lineTo(W + 9, H + 9); c.fill(); } c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,' + .55 * k + ')'; c.fillRect(0, 0, W, H); }
    function blink(t){ var a = [[46.45, .30, POV, .95], [49.0, .13, 49.16, .30], [90.75, .15, 91.02, .42]], k = 0; a.forEach(function(b){ if (t > b[0] && t < b[2] + b[3]) k = Math.max(k, t < b[2] ? S(b[0], b[0] + b[1], t) : 1 - S(b[2], b[2] + b[3], t)); }); return k; }

    // ================ the game in the sky (Dec 23) ================
    // The film stops at PLAY.at, with the six pieces standing on their squares and the queen about to move. The camera pulls back to the whole
    // board from the same side, and the board is the player's: white against Maya, who is barely there. Whatever happens, the film goes on at
    // PLAY.back with the position the game ended in (hold), as she asks her question.
    var HELD = null;
    function povPlate(W, H){ var tall = H > W; return { dx: tall ? .02 : -.02, dy: tall ? .04 : .03, z: 1.02 + .09 + .0003 * 28, rot: -.05 - .0022 * 28, dim: 1 - .22 }; }
    // the camera: k 0 is the film's own (the corner of the king), 1 the whole board from the same side, a little higher
    function gameEye(W, H, k){ var tall = H > W, E0 = stage(W, H, PLAY.at - POV, 1.05), s1 = tall ? Math.min(W / 10.4, H / 15.5) : Math.min(H / 10.8, W / 15.5), e = ease(k);
      var E = eye({ yaw: mix(-.30 + .0035 * (PLAY.at - POV - 20), -.26, e), el: mix(.50, .62, e), roll: 0, dist: 15, s: mix(E0.s, s1, e), cx: 0, cy: 0 }), m = see(E, 4.5 - MID[0], 0, -(4.5 - MID[1]));
      E.cx = mix(E0.cx, W * .5 - m[0], e); E.cy = mix(E0.cy, H * (tall ? .54 : .57) - m[1], e); return E; }
    var STAND = { k: .5, q: 0, r: .3, b: 0, n: 3.62, p: 0 };
    // the whole sky with a board in it. list: { type, white, f, r, from: { f, r }, k (0-1 of the way there), hop, gone (0-1), sel, a }
    // o: { fade (the board and pieces), lit(f, r) light on a square, q (the plate), into (0-1.5: squares settle after 1), maya, quiet }
    function sky(c, W, H, t, E, list, o){ var tall = H > W, q = o.q || plate(c, W, H, povPlate(W, H)), fade = o.fade === undefined ? 1 : o.fade, into = o.into === undefined ? 1.5 : o.into, sq = S(1, 1.5, into) * fade; layers(W, H);
      var Ef = gameEye(W, H, 1), C = into >= 1 ? comb('game' + W + 'x' + H, Ef, W, H, { x: q.x, y: q.y, s: q.s, rot: q.rot }) : null;
      men(E, list.map(function(m, i){ var a = (m.a === undefined ? 1 : m.a) * fade; return { type: m.type, white: m.white, seed: m.seed === undefined ? i : m.seed, k: 1, a: a, burst: m.gone || 0, flare: m.sel ? 1.7 : 1,
        pose: function(){ var e = m.from ? ease(m.k) : 1, f = m.from ? mix(m.from.f, m.f, e) : m.f, r = m.from ? mix(m.from.r, m.r, e) : m.r, b = sqr(f, r, m.from && m.hop ? 1.4 * Math.sin(Math.PI * e) : 0); b.yaw = STAND[m.type] + (m.white ? 0 : .3); return b; } }; }), t, W, H, { loose: 0 });
      if (o.maya) maya(E, W, H, t, o.maya * fade);
      var k = function(){ return 1; }, a = function(d){ return (.42 + .58 * Math.exp(-d * d / 34)) * fade; }, ks = function(){ return sq; };
      board(E, W, H, k, a, false, o.lit); if (C && sq > 0) squares(C, E, W, H, t, ks, a);
      stars(W, H, t, q, function(){ return .7; }, C && sq > 0 && slide(C, E, ks, a)); shine(c, W, H, 1);
      var im = I.blades; if (im && !o.quiet){ var bw = Math.max(W * 1.16, H * .9), bh = bw * im.height / im.width * (tall ? 1.1 : .9); c.save(); c.globalAlpha = .65 - .35 * S(0, 1, into); c.drawImage(im, W / 2 - bw / 2 - H * .01, H - bh * .74 + bh * .12, bw, bh); c.restore(); }
      vignette(c, W, H, .7); }
    // Maya: a presence the size of the sky beyond the far edge of the board, made of nothing but slightly brighter stars. A head and shoulders,
    // turned a little toward the board, and two eyes that are only two stars, which close now and then. Never more than a hint
    var MAYA = (function(){ var r = rng(919), n = 2600, a = { x: new Float32Array(n), y: new Float32Array(n), e: new Float32Array(n), w: new Float32Array(n) }, i = 0;
      while (i < n){ var x = r() * 2 - 1, y = r() * 2.2 - 1.2, head = (x * x) / .16 + ((y + .55) * (y + .55)) / .26 < 1, body = y > .02 && Math.abs(x) < .28 + .9 * Math.sqrt(Math.max(0, y - .02)) && y < 1, neck = Math.abs(x) < .13 && y > -.12 && y < .1;
        if (!(head || body || neck)) continue; var edge = head ? 1 - ((x * x) / .16 + ((y + .55) * (y + .55)) / .26) : 1 - y; if (r() > .35 + .65 * Math.exp(-edge * 5)) continue; a.x[i] = x; a.y[i] = y; a.e[i] = .12 + .36 * Math.pow(r(), 2); a.w[i] = r() * 6.28; i++; } return a; })();
    function maya(E, W, H, t, a){ if (a <= 0) return; var e0 = see(E, 4.5 - MID[0], 0, -(9.2 - MID[1])), s = Math.min(W, H) * .28, hy = Math.max(s * .52, e0[1] * .46), c0 = [e0[0] + s * .1, hy + s * .55], M = MAYA, br = .8 + .2 * Math.sin(t * .4);
      for (var i = 0; i < M.x.length; i++){ var x = c0[0] + M.x[i] * s, y = c0[1] + M.y[i] * s; put(x, y, .72, .84, 1.12, M.e[i] * a * br * (.75 + .25 * Math.sin(t * .9 + M.w[i])), .45); }
      var open = 1 - S(0, .12, (t % 7.3)) * (1 - S(.12, .3, t % 7.3)); [-1, 1].forEach(function(d){ put(c0[0] + d * .13 * s, c0[1] - .58 * s, .8, .9, 1.15, (1.5 + .6 * (a > .9 ? 1 : 0)) * a * open, .6); }); }
    // which square is under a point of the screen: a piece's own body counts as its square, so a tap on a tall piece picks it
    function pick(W, H, x, y, list){ var E = gameEye(W, H, 1), best = null;
      (list || []).forEach(function(m){ var b = see(E, m.f - MID[0], 0, MID[1] - m.r), top = see(E, m.f - MID[0], TALL[m.type] * .95, MID[1] - m.r); if (Math.abs(x - b[0]) < b[2] * .42 && y > top[1] - b[2] * .1 && y < b[1] + b[2] * .3 && (!best || b[3] < best.w)) best = { f: m.f, r: m.r, w: b[3] }; });
      var g = down(E, x, y), f = g && Math.round(g[0]), r = g && Math.round(g[1]), ground = g && f >= 1 && f <= 8 && r >= 1 && r <= 8 ? { f: f, r: r } : null;
      // { f, r }: the piece or square that was touched; ground: the square under the finger, even behind a piece (for where a piece may go)
      return best ? { f: best.f, r: best.r, ground: ground } : ground ? { f: ground.f, r: ground.r, ground: ground } : null; }
    function where(W, H, f, r){ var p = see(gameEye(W, H, 1), f - MID[0], 0, MID[1] - r); return { x: p[0], y: p[1], size: p[2] }; }
    function game(c, W, H, t, v){ c.setTransform(1, 0, 0, 1, 0, 0); c.save(); sky(c, W, H, t, gameEye(W, H, Math.min(1, v.into)), v.pieces, { into: v.into, lit: v.lit, maya: v.maya === undefined ? S(.6, 1.5, v.into) : v.maya }); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (I.grain){ if (!cache.grain) cache.grain = c.createPattern(I.grain, 'repeat'); var r = rng(Math.floor(t * 12) * 7919); c.save(); c.globalAlpha = .12; c.translate(-Math.floor(r() * 256), -Math.floor(r() * 256)); c.fillStyle = cache.grain; c.fillRect(0, 0, W + 256, H + 256); c.restore(); } }
    // ================ the shots ================
    var SHOTS = {
      // nothing but sky, then the camera comes down to a hill with two people on it
      open: function(c, W, H, t){ var tall = H > W, k = ease((t - 1) / 12.5), u = unit(W, H), q = plate(c, W, H, { dx: .02, dy: mix(.16, -.10, k), z: 1.05, glow: .25 + 1.05 * k, at: mix(1.7, .98, k) }); layers(W, H); omen(W, H, t, W * (tall ? .56 : .63), H * mix(.60, .335, k), Math.min(W * .062, H * .040), .9); stars(W, H, t, q, function(x, y){ return 1 - .9 * S(.50, 1.05, y + (1 - k) * -.5); }); shine(c, W, H, 1);
        var y = mix(1.62, 1.015, k); far(c, W, H, { x: W * .32, y: H * (y - .14), w: Math.max(W, H * .9) * 1.15, a: .9, t: t }); still(c, 'wide', place(I.wide, W, H, { fx: .43, fy: .8, x: tall ? .5 : .40, y: y, w: 1.03 + .03 * (1 - k), h: tall ? .52 : 1.03, ground: true, bleed: true }), 1, null, { W: W, H: H, t: t, amp: .7 * u, sheen: .18 }); vignette(c, W, H, .55); },
      // from behind them: the valley, the town, the lit field, all of it very far away
      behind: function(c, W, H, t, end){ var tall = H > W, p = t - 14, m = end ? 0 : (p - 6) * .0052, u = unit(W, H), lift = end || 0, h0 = tall ? .79 : .70, hz = mix(h0, 1.32, lift), q = plate(c, W, H, { dx: -m * .35, dy: mix(-.06, .14, lift), z: 1.0, glow: 1.15 * (1 - .5 * lift), at: hz, flip: true });
        if (!end){ layers(W, H); omen(W, H, t, W * ((tall ? .54 : .60) - m * .35), H * (tall ? .30 : .27), Math.min(W * .060, H * .036), .85); stars(W, H, t, q, function(x, y){ return 1 - .94 * S(hz - .32, hz, y); }); shine(c, W, H, 1); }
        return { hz: hz, q: q, ground: function(a){ far(c, W, H, { x: W * (.5 - m * .6), y: H * hz, w: Math.max(W * 1.14, H * 1.2), a: a, t: t }); still(c, 'behind', place(I.behind, W, H, { fx: .50, fy: .9, x: .5 - m, y: 1.0 + (hz - h0), w: tall ? 2.1 : 1.10, h: tall ? .3 : .55, ground: true, bleed: true }), a, null, { W: W, H: H, t: t, amp: .8 * u, sheen: .18 }); } }; },
      // from the other side, dark against the sky: two people no bigger than a thought, and all that room
      pano: function(c, W, H, t){ var tall = H > W, p = t - 25, u = unit(W, H), k = p / 11.6, q = plate(c, W, H, { dx: .16 - .02 * k, dy: .03 + .03 * k, z: 1.12, glow: 1.25, at: .95 }); layers(W, H); omen(W, H, t, W * ((tall ? .50 : .64) - .012 * k), H * ((tall ? .34 : .30) + .02 * k), Math.min(W * .066, H * .046), .9); stars(W, H, t, q, function(x, y){ return 1 - .9 * S(.50, .92, y); }); shine(c, W, H, 1);
        far(c, W, H, { x: W * (.62 - .004 * p), y: H * (.93 + .02 * k), w: Math.max(W, H * .9) * 1.15, a: .9, t: t }); still(c, 'pano', place(I.pano, W, H, { fx: .44, fy: .8, x: tall ? .5 : .43, y: 1.02 + .02 * k, w: 1.05 + .0018 * p, h: tall ? .62 : 1.05 + .0018 * p, ground: true, bleed: true }), 1, null, { W: W, H: H, t: t, amp: .6 * u, sheen: .14 }); vignette(c, W, H, .55); },
      // close, from her side, in the grass
      side: function(c, W, H, t){ var tall = H > W, p = t - 35, u = unit(W, H), q = plate(c, W, H, { dx: -.1 - .002 * p, dy: -.22, z: 1.5, glow: 1, at: .95, soft: true }), f = field(33, 900); c.globalCompositeOperation = 'lighter'; f.forEach(function(e){ if (e.m < .06) return; /* only the brightest few, small and faint: more read as snow */ var x = q.x + e.x * q.s, y = q.y + e.y * q.s, d = (3.0 + 8 * e.m) * u; if (y > H * .8) return; c.globalAlpha = (.03 + .26 * e.m) * (.85 + .15 * Math.sin(t * e.w + e.p)); c.drawImage(SOFT, x - d, y - d, 2 * d, 2 * d); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        still(c, 'side', place(I.side, W, H, { fx: .60, fy: .7, x: (tall ? .56 : .50) - .0018 * p, y: 1.06, w: 1.34 + .0022 * p, h: tall ? .60 : 1.34 + .0022 * p, ground: true, bleed: true }), 1, [{ name: 'side_g', n: 2, i: mouth('g1', t) - 1, box: BOX.side_g }, { name: 'side_h', n: 2, i: mouth('h1', t) - 1, box: BOX.side_h }, { name: 'side_gb', n: 1, i: 0, a: shut(BLINK.side_g, t), box: BOX.side_g }, { name: 'side_hb', n: 1, i: 0, a: shut(BLINK.side_h, t), box: BOX.side_h }], { W: W, H: H, t: t, amp: 1.5 * u, sheen: .22, breath: BREATH.side, par: H * .030 * (ease(p / 11.9) - .5) }); vignette(c, W, H, .5); },
      // what he sees. e: 0 the plain sky, 1 chess
      pov: function(c, W, H, t){
        var p = t - POV, after = t > 91.0, tall = H > W, deep = after ? 0 : S(6, 30, p), q0 = function(p, deep){ return { dx: tall ? .02 : -.02, dy: tall ? .04 : .03, z: 1.02 + .09 * deep + .0003 * p, rot: -.05 - .0022 * p, dim: 1 - .22 * deep }; }, q = plate(c, W, H, q0(p, deep)); layers(W, H);
        if (after){ pattern(stage(W, H, 0), W, H, t, 0, .55, .7); stars(W, H, t, q); }
        else if (HELD && t >= PLAY.back - .05){ var gone2 = 1 - S(MOVE.k + 1, MOVE.k + 6, p), lose = HELD.mated, bk = ease((p - (PLAY.back - POV) - .8) / 5.5); sky(c, W, H, t, gameEye(W, H, 1), HELD.pieces.map(function(m){ var b = Object.assign({}, m); if (lose && m.type === 'k' && (m.white ? 'w' : 'b') === lose) b.gone = .85 * bk;   /* mated: the side whose king was mated */ return b; }), { fade: gone2, quiet: true }); }
        else {
          var E = stage(W, H, p, 1 + .05 * deep), E1 = stage(W, H, 28, 1.05), s1 = Math.max(W, H) * 1.34 * 1.12, C = p > MOVE.set - 2 ? comb('pov' + W + 'x' + H, E1, W, H, { x: (W - s1) / 2 + q0(28, 1).dx * H, y: (H - s1) / 2 + q0(28, 1).dy * H, s: s1, rot: q0(28, 1).rot }) : null, gone = 1 - S(MOVE.k + 1, MOVE.k + 6, p);
          var k = function(d){ return ease((p - MOVE.set - .6 - d * .42) / 4.6); }, a = function(d){ return (.10 + .90 * Math.exp(-d * d / 17)) * gone; };
          pattern(E, W, H, t, p, 1, 1); if (C) board(E, W, H, k, a), squares(C, E, W, H, t, k, a); stars(W, H, t, q, function(){ return 1 - .30 * deep; }, C && slide(C, E, k, a));
        }
        shine(c, W, H, 1);
        // the grass at the edge of his eye
        var im = I.blades; if (im){ var bw = Math.max(W * 1.16, H * .9), bh = bw * im.height / im.width * (tall ? 1.1 : .9); c.save(); c.globalAlpha = 1 - .35 * deep; c.transform(1, 0, .02 * Math.sin(t * .55) + .008 * Math.sin(t * 1.3), 1, 0, 0); c.drawImage(im, W / 2 - bw / 2 - H * .01, H - bh * .74 + bh * .12 * deep, bw, bh); c.restore(); }
        vignette(c, W, H, .45 + .25 * deep);
      },
      // from his side now, dark against the sky: she is looking at him, he is looking up, and then he isn't
      near: function(c, W, H, t){ var tall = H > W, p = t - 95, u = unit(W, H), q = plate(c, W, H, { dx: .12 + .002 * p, dy: -.18, z: 1.5, glow: .95, at: .95, soft: true, flip: true }), f = field(52, 900); c.globalCompositeOperation = 'lighter'; f.forEach(function(e){ if (e.m < .06) return; /* only the brightest few, small and faint: more read as snow */ var x = q.x + e.x * q.s, y = q.y + e.y * q.s, d = (3.0 + 8 * e.m) * u; if (y > H * .72) return; c.globalAlpha = (.03 + .26 * e.m) * (.85 + .15 * Math.sin(t * e.w + e.p)); c.drawImage(SOFT, x - d, y - d, 2 * d, 2 * d); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        var tk = clamp((t - TURN) / 1.9, 0, 1), e = ease(tk) * 7, tm = mouth('g5', t) || mouth('g6', t), O = [{ name: 'near_h', n: 2, i: Math.max(mouth('h10', t), mouth('h11', t)) - 1, box: BOX.near_h }], a = Math.floor(e), v = e - a;
        if (tk <= 0) O.push({ name: 'near_g', n: 2, i: mouth('g4', t) - 1, box: BOX.near_g }, { name: 'near_gb', n: 1, i: 0, a: shut(BLINK.near_g, t), box: BOX.near_g }); else if (tm && tk >= 1) O.push({ name: 'near_t', n: 9, i: 6 + tm, box: BOX.near_g }); else { if (a > 0) O.push({ name: 'near_t', n: 9, i: Math.min(6, a - 1), box: BOX.near_g }); if (v > .01 && a < 7) O.push({ name: 'near_t', n: 9, i: a, box: BOX.near_g, a: v }); }
        O.push({ name: 'near_hb', n: 1, i: 0, a: shut(BLINK.near_h, t), box: BOX.near_h });
        still(c, 'near', place(I.near, W, H, { fx: .58, fy: .8, x: (tall ? .47 : .58) + .0016 * (p - 9), y: 1.0, w: 1.08 - .0016 * p, h: tall ? .62 : 1.08 - .0016 * p, ground: true, bleed: true }), 1, O, { W: W, H: H, t: t, amp: 1.5 * u, sheen: .22, breath: BREATH.near, par: -H * .028 * (ease((p + 0.2) / 18.2) - .5) }); vignette(c, W, H, .5); },
      // the whole sky: the same mate, already on the board; then the camera rises, and the board has no end
      final: function(c, W, H, t){
        var p = t - 111.4, tall = H > W, lift = ease((p - 5) / 14), B = SHOTS.behind(c, W, H, t, lift + 1e-6), key = 'end' + W + 'x' + H, u0 = tall ? Math.min(W / 8, H / 16) : H / 13.5, u1 = tall ? W / 6.6 : H / 9.4;
        var cam = function(l, p){ return eye({ yaw: -.34 + .16 * l + .004 * p, el: mix(.20, .66, l), roll: 0, dist: mix(17, 13, l), s: mix(u0, u1, l), cx: W * mix(tall ? .50 : .52, .50, l), cy: H * mix(tall ? .46 : .44, .56, l) }); }, E = cam(lift, p), C = comb(key, cam(1, 18), W, H, { x: (W - B.q.s) / 2, y: (H - B.q.s) / 2, s: B.q.s, flip: true }, true);
        var late = function(d){ return 17.2 + 3.6 * Math.exp(-d / 5); }, go = function(d){ return p < 16 ? 1 : 1 - S(late(d), late(d) + 2.6, p); }, k = function(d){ return ease((p - 4.2 - Math.min(d, 26) * .30) / 5); }, a = function(d){ return .80 * go(d); };
        if (!cache.crowd){ var r = rng(2024), T = 'pppppprnbbnrqk', L = cache.crowd = []; for (var f = -16; f <= 30; f++) for (var h = -6; h <= 40; h++){ var d = Math.hypot(f - 7, h - 7); if (r() > .095 || f > 3 && f < 10 && h > 4 && h < 10) continue; L.push({ type: T[Math.floor(r() * T.length)], white: r() < .5 ? 1 : 0, f: f, r: h, d: d, seed: L.length % 97, yaw: r() * 6.28 }); } }
        var dusk = S(17, 21.2, p); if (dusk > 0){ c.fillStyle = 'rgba(0,0,0,' + (.985 * dusk).toFixed(3) + ')'; c.fillRect(0, 0, W, H); } // the night itself goes out first, so the last knight stands in nothing
        layers(W, H);
        var last = [['k', 0, 8, 8, 1.6], ['p', 0, 7, 7, 2.5], ['p', 0, 8, 7, 3.1], ['r', 0, 7, 8, 3.8], ['n', 1, 6, 7, 4.6]].map(function(m, i){ var b = sqr(m[2], m[3]); b.yaw = m[0] === 'n' ? 3.7 : .3; return { type: m[0], white: m[1], seed: [0, 2, 3, 1, 4][i], k: clamp((p - m[4]) / 4.6, 0, 1), a: m[0] === 'n' ? 1 - S(20.6, 23.4, p) : 1 - S(18.6 + i * .3, 21.2 + i * .3, p), flare: m[0] === 'n' ? 1 + .5 * S(9, 12, p) : 1, pose: function(){ return b; } }; });
        men(E, last.concat(p < 5 ? [] : cache.crowd.map(function(m){ var b = sqr(m.f, m.r); b.yaw = m.yaw; return { type: m.type, white: m.white, seed: m.seed, k: clamp((p - 5.4 - m.d * .34) / 4.4, 0, 1), a: S(5.4 + m.d * .34, 6.6 + m.d * .34, p) * go(m.d) * mix(1, .62, S(6, 26, m.d)), pose: function(){ return b; } }; })), t, W, H, { loose: 1 - S(7, 12, p), n: .14 });
        board(E, W, H, k, function(d){ return a(d) * mix(1, .35, S(6, 30, d)); }, true); squares(C, E, W, H, t, k, a); stars(W, H, t, B.q, function(x, y){ return (1 - .92 * S(B.hz - .30, B.hz, y)) * (p > 17 ? 1 - S(17.5, 20.5, p) : 1); }, slide(C, E, k, a)); shine(c, W, H, 1);
        B.ground(1 - .8 * S(12, 18, p)); vignette(c, W, H, .5); var d2 = S(17.5, 21, p) * .86, d3 = S(21.3, 24, p); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; /* the sky goes first, the last knight a little later */ if (d2 > 0) shade(c, W, H, d2, see(E, sqr(6, 7).x, .6, sqr(6, 7).z)); if (d3 > 0){ c.fillStyle = 'rgba(0,0,0,' + d3.toFixed(3) + ')'; c.fillRect(0, 0, W, H); }
      }
    };
    // the dark comes in from the edges and reaches the knight last
    function shade(c, W, H, a, k){ var r = Math.hypot(W, H), g = c.createRadialGradient(k[0], k[1], k[2] * .5, k[0], k[1], mix(r, k[2] * 2.4, a / .86)); g.addColorStop(0, 'rgba(0,0,0,' + .35 * a + ')'); g.addColorStop(1, 'rgba(0,0,0,' + Math.min(1, a * 1.16) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    function far(c, W, H, f){ var im = I.far; if (!im) return; var h = f.w * im.height / im.width; c.globalAlpha = f.a; c.drawImage(im, f.x - f.w / 2, f.y - h * .52, f.w, h); if (f.t !== undefined) town(c, f.x - f.w / 2, f.y - h * .52, f.w, h, f.t, f.a); if (f.t !== undefined){ /* night mist lying in the valley, lit from below by the town: one soft band, no shapes */ var y0 = f.y - h * .52, mg = c.createLinearGradient(0, y0 + h * .40, 0, y0 + h * .72); mg.addColorStop(0, 'rgba(120,132,160,0)'); mg.addColorStop(.55, 'rgba(150,150,165,' + (.10 * f.a).toFixed(3) + ')'); mg.addColorStop(1, 'rgba(120,132,160,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; c.fillStyle = mg; c.fillRect(0, y0 + h * .40, W, h * .32); c.restore(); c.globalAlpha = f.a; } var g = c.createLinearGradient(0, f.y + h * .30, 0, f.y + h * .46); g.addColorStop(0, 'rgba(3,5,10,0)'); g.addColorStop(1, 'rgb(3,5,10)'); c.fillStyle = g; c.fillRect(0, f.y + h * .30, W, Math.max(0, H - f.y - h * .30 + 2)); c.globalAlpha = 1; }
    // the town shimmers through miles of air, and a few cars cross it, slowly, the way they do from a hill. Added light only, nothing drawn over it
    var CARS = [[.40, .80, .655, 31, 3], [.78, .45, .632, 38, 17], [.52, .74, .690, 27, 9], [.30, .40, .676, 44, 25]];   // from x, to x, y (in far.webp), seconds to cross, when
    function town(c, X, Y, w, h, t, a){ if (!TOWN.length) return; var u = w / 2880, r = Math.max(.55, 1.5 * u); c.save(); c.globalCompositeOperation = 'lighter';
      for (var i = 0; i < TOWN.length; i += 4){ var j = i / 4, s = Math.sin(t * (1.7 + (j * 7 % 11) * .31) + j * 2.3) + Math.sin(t * (3.9 + (j * 5 % 7) * .43) + j), v = Math.max(0, s - .55); if (v <= 0) continue; star(c, X + TOWN[i] * w, Y + TOWN[i + 1] * h, r * (.6 + .25 * TOWN[i + 2]), a * .30 * v * Math.min(1, TOWN[i + 2] / 1.5), TOWN[i + 3] === 2 ? 0 : 1); }
      CARS.forEach(function(k, n){ var p = ((t + k[4]) / k[3]) % 1, f = S(0, .1, p) * (1 - S(.9, 1, p)); if (f <= 0) return; var x = X + mix(k[0], k[1], p) * w, y = Y + k[2] * h; star(c, x, y, r * .75, a * .55 * f, k[1] > k[0] ? 1 : 3); });
      c.restore(); }
    var BOX = {side_g:[0.34,0.42,0.24,0.38],side_h:[0.39,0.52,0.29,0.4],near_g:[0.38,0.66,0.265,0.34],near_h:[0.61,0.66,0.21,0.29]};
    // ================ the cut: shot, from, to, and how long it takes to dissolve in ================
    var CUT = [['open', 0, 14.6, 0], ['behind', 14, 26.2, 1.8], ['pano', 25, 36.6, 1.8], ['side', 35, POV, 1.6], ['pov', POV, 96.8, 0], ['near', 95.2, 113.2, 1.6], ['final', 111.4, DUR + 1, 1.9]];
    var tmp = null;
    function shot(c, n, W, H, t){ c.save(); if (n === 'side' || n === 'near'){ /* the camera is held, not nailed down: it drifts a few pixels, slowly */ var z = 1.008; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2 + H * (.0013 * Math.sin(t * .37 + .5) + .0006 * Math.sin(t * .83)), -H / 2 + H * (.0010 * Math.sin(t * .29 + 2) + .0005 * Math.sin(t * .71 + 1))); } var r = SHOTS[n](c, W, H, t); if (n === 'behind') r.ground(1), vignette(c, W, H, .5); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    function draw(c, W, H, t){
      t = clamp(t, 0, DUR); var on = CUT.filter(function(s){ return t >= s[1] && t < s[2]; }); if (!on.length) on = [CUT[CUT.length - 1]];
      c.setTransform(1, 0, 0, 1, 0, 0); shot(c, on[0][0], W, H, t);
      if (on[1]){ if (!tmp || tmp.width !== W || tmp.height !== H) tmp = mk(W, H); var x = tmp.getContext('2d'); shot(x, on[1][0], W, H, t); c.globalAlpha = S(on[1][1], on[1][1] + on[1][3], t); c.drawImage(tmp, 0, 0); c.globalAlpha = 1; }
      lids(c, W, H, blink(t));
      var b = Math.max(1 - S(.6, 4.2, t), S(DUR - 1.2, DUR - .2, t)); if (b > 0){ c.fillStyle = 'rgba(0,0,0,' + b + ')'; c.fillRect(0, 0, W, H); }
      if (I.grain){ if (!cache.grain) cache.grain = c.createPattern(I.grain, 'repeat'); var n = Math.floor(t * 12), r = rng(n * 7919); c.save(); c.globalAlpha = .12; /* a trace of grain, not noise */ c.translate(-Math.floor(r() * 256), -Math.floor(r() * 256)); c.fillStyle = cache.grain; c.fillRect(0, 0, W + 256, H + 256); c.restore(); }
    }
    return { draw: draw, game: game, pick: pick, where: where, hold: function(h){ HELD = h || null; } };
  }
  // the words on the screen at second t: { text, who, a (how strong) } or null
  function caption(t){ for (var i = LINES.length - 1; i >= 0; i--){ var l = LINES[i], n = LINES[i + 1], end = Math.min(l.t + l.d + 1.5, n ? n.t - .12 : 1e9); if (t >= l.t - .05 && t < end) return { text: l.text, who: l.who, a: Math.min(1, (t - l.t + .05) / .35, (end - t) / .4) * mix(.55, 1, l.near === undefined ? 1 : l.near), near: l.near === undefined ? 1 : l.near }; } return null; }
  var A = { PLAY: PLAY, DUR: DUR, POV: POV, LINES: LINES, TURN: TURN, VOICES: VOICES, MOUTH: MOUTH, ART: ART, MATE: MATE, STILLS: STILLS, create: create, caption: caption };
  root.SqHomecomingFilm = A; if (typeof module === 'object' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
