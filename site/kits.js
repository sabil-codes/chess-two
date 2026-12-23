// site/kits.js: the piece kits for Squareless Chess, drawn in code.
// UMD: window.ChessTwoKits in the browser, module.exports in Node.
//
//   drawKitPiece(ctx, p, x, y, r, kitId, opts)   draws piece p ({type, side}) upright at (x, y). r is the size the pages
//     have always passed: the hitbox radius in pixels times the engine's PUCK_DRAW. The figure stands within about
//     1.3 r of the centre. There is no disc: a piece is its own shape.
//     A live game piece (an engine piece, which has `alive`) also gets a faint ring at its true hitbox radius.
//     opts.hit        the hitbox radius in pixels, if it is not r / PUCK_DRAW; 0 leaves the ring out, and a number asks
//                     for a ring round a piece that is not from an engine
//     opts.ready      true brightens the ring a little (this piece can move now)
//     opts.highlight  true makes the ring brass and clear (this piece is selected)
//   kits, kitMap, drawDino, adopt, SIZE as before. Pictures are cached per size, so drawing 32 pieces a frame is cheap.
// The 3D look of each kit is in site/pieces3d.js.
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

  // ================= drawing core =================
  // Every piece is a figure: its own silhouette, no disc behind it. A figure is a list of parts in hitbox units:
  // (0, 0) is the middle of the piece, 1 is its hitbox radius, y points down, and the base sits at y = .78.
  //   part = { p: outlines, f: fill, s: stroke colour, w: stroke width, d: 1 for a detail inside the figure }
  //   fill = a colour, or [left, middle, right] for a soft round shading
  // paint() first draws every part (but details) fatter in the ink colour, which leaves one clean outline around the
  // whole figure, then the parts themselves. White pieces are light with a dark outline, Black pieces are dark with a
  // bright outline, in every kit, so the sides differ in brightness and not only in colour, on every board.
  var TAU = Math.PI * 2, BASE = .78;
  var pathMemo = {};
  // 'M x y L x y Q cx cy x y C ax ay bx by x y Z' to lists of points (curves flattened), so parts only need lineTo
  function path(d){
    if (pathMemo[d]) return pathMemo[d];
    var out = [], cur = null, t = d.match(/[MLQCZ]|-?\d*\.?\d+/g), i = 0, op = '', x = 0, y = 0;
    var n = function(){ return parseFloat(t[i++]); };
    while (i < t.length){
      if (/[MLQCZ]/.test(t[i])) op = t[i++];
      if (op === 'Z') continue;
      if (op === 'M'){ cur = []; out.push(cur); x = n(); y = n(); cur.push([x, y]); op = 'L'; }
      else if (op === 'L'){ x = n(); y = n(); cur.push([x, y]); }
      else { var a = [x, y], b = [n(), n()], c = op === 'C' ? [n(), n()] : null, e = [n(), n()], N = 10;
        for (var k = 1; k <= N; k++){ var q = k / N, z = 1 - q;
          cur.push(c ? [z*z*z*a[0] + 3*z*z*q*b[0] + 3*z*q*q*c[0] + q*q*q*e[0], z*z*z*a[1] + 3*z*z*q*b[1] + 3*z*q*q*c[1] + q*q*q*e[1]]
                     : [z*z*a[0] + 2*z*q*b[0] + q*q*e[0], z*z*a[1] + 2*z*q*b[1] + q*q*e[1]]); }
        x = e[0]; y = e[1]; }
    }
    return pathMemo[d] = out;
  }
  // a shape that is the same left and right: d traces its right half from the top of the axis to the bottom
  function sym(d){
    var k = 'sym' + d; if (pathMemo[k]) return pathMemo[k];
    var h = path(d)[0];
    return pathMemo[k] = [h.concat(h.slice().reverse().map(function(q){ return [-q[0], q[1]]; }))];
  }
  function oval(x, y, rx, ry, rot, n){
    var o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 28;
    for (var i = 0; i < n; i++){ var a = i / n * TAU, p = Math.cos(a) * rx, q = Math.sin(a) * (ry === undefined ? rx : ry); o.push([x + p * c - q * s, y + p * s + q * c]); }
    return [o];
  }
  function box(x, y, w, h){ return [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]]; } // top left corner, size
  function star(x, y, r0, r1, n, rot){ var o = []; for (var i = 0; i < n * 2; i++){ var a = (rot || 0) - Math.PI / 2 + i / n * Math.PI, r = i % 2 ? r0 : r1; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return [o]; }
  function gear(x, y, r, n, tooth, rot){ var o = []; for (var i = 0; i < n; i++) [[-.34, 0], [-.2, tooth], [.2, tooth], [.34, 0]].forEach(function(q){ var a = (rot || 0) + (i + q[0]) / n * TAU; o.push([x + Math.cos(a) * (r + q[1]), y + Math.sin(a) * (r + q[1])]); }); return [o]; }
  function move(ps, dx, dy, s, rot){ var c = Math.cos(rot || 0) * (s || 1), q = Math.sin(rot || 0) * (s || 1); return ps.map(function(p){ return p.map(function(v){ return [dx + v[0] * c - v[1] * q, dy + v[0] * q + v[1] * c]; }); }); }
  function flip(ps){ return ps.map(function(p){ return p.map(function(v){ return [-v[0], v[1]]; }); }); }

  function trace(ctx, ps, x, y, u, open){
    ctx.beginPath();
    ps.forEach(function(p){ p.forEach(function(v, i){ if (i) ctx.lineTo(x + v[0] * u, y + v[1] * u); else ctx.moveTo(x + v[0] * u, y + v[1] * u); }); if (!open) ctx.closePath(); });
  }
  function fillOf(ctx, f, x, y, u, ps){
    if (typeof f === 'string') return f;
    var a = 9, b = -9; ps.forEach(function(p){ p.forEach(function(v){ a = Math.min(a, v[0]); b = Math.max(b, v[0]); }); });
    var g = ctx.createLinearGradient(x + a * u, y - .15 * u, x + b * u, y + .15 * u);
    g.addColorStop(0, f[0]); g.addColorStop(.38, f[1]); g.addColorStop(1, f[2]);
    return g;
  }
  // for the 3D models (site/pieces3d.js): tap collects a figure's parts instead of drawing them; bare leaves out the
  // outline and the shadow, which the 3D view makes itself
  var tap = null, bare = false;
  function shadow(ctx, x, y, u, w){
    if (tap || bare) return;
    ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath(); ctx.ellipse(x + .04 * u, y + (BASE + .02) * u, (w || .56) * u, .13 * u, 0, 0, TAU); ctx.fill();
  }
  function paint(ctx, parts, x, y, u, ink, lw){
    lw = Math.max(lw || .055, 1.1 / u); // never thinner than about a pixel
    if (tap){ tap.parts = tap.parts.concat(parts); tap.ink = ink; return; }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!bare) parts.forEach(function(q){ if (q.d) return; trace(ctx, q.p, x, y, u, !q.f); ctx.strokeStyle = ink; ctx.lineWidth = ((q.s ? q.w : 0) + lw * 2) * u; ctx.stroke(); });
    parts.forEach(function(q){
      trace(ctx, q.p, x, y, u, !q.f);
      if (q.f){ ctx.fillStyle = fillOf(ctx, q.f, x, y, u, q.p); ctx.fill(); }
      if (q.s){ ctx.strokeStyle = q.s; ctx.lineWidth = Math.max(.7, q.w * u); ctx.stroke(); }
    });
  }

  // ================= the six chess shapes =================
  // The family every kit starts from. Told apart by height, width and top: a small ball (pawn), a horse's head (knight),
  // a tall slit mitre (bishop), a wide battlemented tower (rook), a spread coronet (queen), a big cross (king).
  var SH = {
    p: { base: sym('M0 .52 L.4 .52 Q.52 .56 .52 .66 L.52 .78 L0 .78'), body: sym('M0 .02 L.15 .02 Q.17 .34 .4 .54 L0 .54'), collar: sym('M0 .0 L.27 .0 Q.33 .06 .27 .12 L0 .12'), head: oval(0, -.2, .285) },
    r: { base: sym('M0 .5 L.52 .5 Q.64 .54 .64 .64 L.64 .78 L0 .78'), body: sym('M0 -.24 L.36 -.24 L.42 .4 L.52 .52 L0 .52'),
      head: sym('M0 -.66 L.13 -.66 L.13 -.44 L.32 -.44 L.32 -.66 L.6 -.66 L.6 -.22 Q.52 -.1 .38 -.1 L0 -.1') },
    b: { base: sym('M0 .54 L.36 .54 Q.47 .58 .47 .67 L.47 .78 L0 .78'), body: sym('M0 -.04 L.14 -.04 Q.13 .36 .35 .56 L0 .56'), collar: sym('M0 -.09 L.27 -.09 Q.33 -.03 .27 .03 L0 .03'),
      head: sym('M0 -.88 Q.34 -.62 .34 -.36 Q.34 -.16 .18 -.07 L0 -.07'), tip: oval(0, -.94, .1), slit: path('M.05 -.3 L.27 -.68') },
    n: { base: sym('M0 .52 L.44 .52 Q.56 .56 .56 .66 L.56 .78 L0 .78'),
      head: path('M.42 .54 C.62 .08 .56 -.5 .16 -.76 L.1 -1 L-.06 -.78 C-.24 -.72 -.36 -.54 -.46 -.36 L-.7 -.08 C-.78 .04 -.7 .16 -.56 .16 L-.46 .1 L-.5 .19 C-.36 .2 -.3 .08 -.12 .05 C-.1 .24 -.38 .3 -.4 .54 Z'),
      mane: path('M.16 -.76 C.56 -.5 .62 .08 .42 .54 L.26 .54 C.42 .1 .38 -.42 .08 -.62 Z'), eye: oval(-.2, -.4, .06), nose: oval(-.6, -.0, .035) },
    q: { base: sym('M0 .52 L.46 .52 Q.58 .56 .58 .66 L.58 .78 L0 .78'), body: sym('M0 -.06 L.17 -.06 Q.17 .34 .46 .54 L0 .54'), collar: sym('M0 -.12 L.32 -.12 Q.38 -.06 .32 0 L0 0'),
      head: sym('M0 -.86 L.13 -.44 L.38 -.8 L.4 -.4 L.72 -.62 L.3 -.1 L0 -.1'), gems: oval(0, -.9, .1).concat(oval(.39, -.84, .09), oval(-.39, -.84, .09), oval(.75, -.65, .085), oval(-.75, -.65, .085)) },
    k: { base: sym('M0 .52 L.48 .52 Q.6 .56 .6 .66 L.6 .78 L0 .78'), body: sym('M0 -.08 L.2 -.08 Q.2 .34 .48 .54 L0 .54'), collar: sym('M0 -.14 L.34 -.14 Q.4 -.08 .34 -.02 L0 -.02'),
      head: sym('M0 -.48 Q.14 -.62 .34 -.58 Q.6 -.52 .52 -.32 Q.46 -.18 .3 -.12 L0 -.12'), cross: path('M-.095 -.48 L-.095 -.74 L-.29 -.74 L-.29 -.94 L-.095 -.94 L-.095 -1.14 L.095 -1.14 L.095 -.94 L.29 -.94 L.29 -.74 L.095 -.74 L.095 -.48 Z') }
  };
  // T: { body: [l, m, r], trim, ink } plus top (the crown parts), eye. Returns the parts, back to front.
  function staunton(type, T){
    var S = SH[type] || SH.p, B = T.body, tr = T.trim, o = [{ p: S.base, f: B }];
    if (S.body) o.push({ p: S.body, f: B });
    if (type === 'n') return o.concat([{ p: S.head, f: B }, { p: S.mane, f: T.mane || tr, d: 1 }, { p: S.eye, f: T.eye || T.ink, d: 1 }, { p: S.nose, f: T.eye || T.ink, d: 1 }, band(S.base, tr)]);
    if (type === 'k') o.push({ p: S.cross, f: T.top || tr });
    o.push({ p: S.head, f: B });
    if (type === 'b') o.push({ p: S.tip, f: T.top || tr }, { p: S.slit, s: T.ink, w: .09, d: 1 });
    if (type === 'q') o.push({ p: S.gems, f: T.top || tr });
    if (type === 'r') o.push({ p: box(-.5, -.3, 1, .08), f: tr, d: 1 });
    if (type === 'k') o.push({ p: path('M-.5 -.37 Q0 -.26 .5 -.37'), s: tr, w: .07, d: 1 });
    if (S.collar) o.push({ p: S.collar, f: tr });
    o.push(band(S.base, tr));
    return o;
  }
  function band(base, c){ var w = Math.max.apply(null, base[0].map(function(v){ return v[0]; })); return { p: box(-w + .04, .63, w * 2 - .08, .07), f: c, d: 1 }; }

  // ================= the kits =================
  // an outline of the whole figure to paint inside of (glass panes, wood grain)
  function inside(ctx, parts, x, y, u, fn){
    ctx.save(); ctx.beginPath();
    parts.forEach(function(q){ if (!q.d && q.f) q.p.forEach(function(p){
      var a = 0; p.forEach(function(v, i){ var n = p[(i + 1) % p.length]; a += v[0] * n[1] - n[0] * v[1]; });
      (a < 0 ? p.slice().reverse() : p).forEach(function(v, i){ if (i) ctx.lineTo(x + v[0] * u, y + v[1] * u); else ctx.moveTo(x + v[0] * u, y + v[1] * u); }); ctx.closePath(); }); });
    ctx.clip(); fn(); ctx.restore();
  }
  function line(ctx, pts, x, y, u, c, w){ trace(ctx, [pts], x, y, u, 1); ctx.strokeStyle = c; ctx.lineWidth = Math.max(.6, w * u); ctx.stroke(); }
  function dot(ctx, x, y, r, c){ ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

  // 1) classic: ivory and ebony with brass collars
  var CLASSIC = {
    w: { body: ['#ffffff', '#f6f0df', '#c3b797'], trim: '#c99a35', ink: '#2a2018' },
    b: { body: ['#75675a', '#3a312a', '#17120e'], trim: '#e0b352', ink: '#f3d795', eye: '#f3d795', mane: '#c99a35' }
  };
  function drawClassic(ctx, type, side, x, y, u){ var T = CLASSIC[side]; shadow(ctx, x, y, u, type === 'p' ? .5 : .62); paint(ctx, staunton(type, T), x, y, u, T.ink); }

  // 2) neon grid: glowing tubes. White is lit up from inside, Black is dark glass
  var NEON = { w: { glow: '#ff2bd6', body: ['#fff4fd', '#ffd2f5', '#ff9be8'], ink: '#ff2bd6', trim: '#ff2bd6' }, b: { glow: '#00eaff', body: ['#123044', '#0a1c2a', '#050d16'], ink: '#3df0ff', trim: '#3df0ff', eye: '#3df0ff' } };
  function drawNeon(ctx, type, side, x, y, u){
    var T = NEON[side], P = staunton(type, { body: T.body, trim: T.trim, ink: T.ink, eye: T.eye || '#8a0f74', mane: T.trim, top: side === 'w' ? '#ffffff' : '#bffaff' });
    if (!bare){ ctx.save(); ctx.shadowColor = T.glow; ctx.shadowBlur = u * .28; paint(ctx, P, x, y, u, T.ink, .06); ctx.restore(); }
    paint(ctx, P, x, y, u, T.ink, .06);
    inside(ctx, P, x, y, u, function(){ var c = side === 'w' ? 'rgba(255,43,214,.22)' : 'rgba(61,240,255,.2)'; for (var i = -4; i <= 4; i++) line(ctx, [[-1, i * .2 + .1], [1, i * .2 + .1]], x, y, u, c, .025); });
  }

  // 3) stained glass: jewel panes held by lead. White is a bright window with dark lead, Black a night window with gold lead
  var GLASS = { w: { pane: ['#ffe9a6', '#ffd0c2', '#cfeaff', '#fff6d6', '#ffdc8a', '#d9f3d0'], lead: '#2b2622', gem: '#7b45c9' }, b: { pane: ['#5a1230', '#14285e', '#0f4a3a', '#3c1760', '#6a2a12', '#0d3a5c'], lead: '#f0c35a', gem: '#ffdf8a' } };
  function drawGlass(ctx, type, side, x, y, u){
    var T = GLASS[side], c = T.pane, P = staunton(type, { body: [c[3], c[3], c[3]], trim: T.gem, ink: T.lead, eye: T.lead, mane: c[0], top: T.gem });
    shadow(ctx, x, y, u, .58); paint(ctx, P, x, y, u, T.lead, .07);
    inside(ctx, P, x, y, u, function(){
      var o = [0, -.12], n = 9, k = 'pnbrqk'.indexOf(type);
      for (var i = 0; i < n; i++){ var a = i / n * TAU + .2, b = (i + 1) / n * TAU + .2; trace(ctx, [[o, [o[0] + Math.cos(a) * 2, o[1] + Math.sin(a) * 2], [o[0] + Math.cos(b) * 2, o[1] + Math.sin(b) * 2]]], x, y, u); ctx.fillStyle = c[(i + k) % 6]; ctx.fill(); }
      for (var j = 0; j < n; j++){ var e = j / n * TAU + .2; line(ctx, [o, [o[0] + Math.cos(e) * 2, o[1] + Math.sin(e) * 2]], x, y, u, T.lead, .04); }
      line(ctx, [[-1, .54], [1, .54]], x, y, u, T.lead, .06);
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x - .5 * u, y - 1.2 * u, .26 * u, 2 * u);
    });
    paint(ctx, P.filter(function(q){ return q.d && q.s || q.p === SH.q.gems || q.p === SH.k.cross || q.p === SH.b.tip || q.p === SH.n.eye; }), x, y, u, T.lead, .05);
  }

  // 4) clockwork: machines. A cog for a head, a riveted drum with cog battlements, a wind-up key for the king's cross
  var CLOCK = { w: { body: ['#fffae6', '#f8dc9c', '#c99a50'], trim: '#c07c3e', ink: '#33200e', cog: '#ffefc4' }, b: { body: ['#4a5c70', '#223042', '#0c141d'], trim: '#8f5722', ink: '#bfe0f5', cog: '#31445a' } };
  function drawClock(ctx, type, side, x, y, u){
    var T = CLOCK[side], B = T.body, S = SH, o = [], hub = function(X, Y, r, n){ o.push({ p: gear(X, Y, r, n, r * .3), f: T.cog }, { p: oval(X, Y, r * .5), f: T.trim, s: T.ink, w: .03, d: 1 }); };
    o.push({ p: gear(0, .74, .42, 14, .08).map(function(p){ return p.map(function(v){ return [v[0] * (type === 'p' ? 1.02 : 1.24), .68 + (v[1] - .74) * .24]; }); }), f: T.trim });
    if (type === 'p'){ o.push({ p: S.p.body, f: B }); hub(0, -.2, .27, 9); }
    else if (type === 'r'){ o.push({ p: S.r.body, f: B }, { p: S.r.head, f: B }, { p: box(-.5, -.32, 1, .08), f: T.trim, d: 1 }); hub(0, .2, .24, 9); }
    else if (type === 'b'){ o.push({ p: S.b.body, f: B }, { p: S.b.head, f: B }, { p: S.b.collar, f: T.trim }, { p: S.b.tip, f: T.trim }, { p: oval(0, -.36, .1), f: T.ink, d: 1 }, { p: path('M-.05 -.34 L.05 -.34 L.09 -.12 L-.09 -.12 Z'), f: T.ink, d: 1 }); }
    else if (type === 'n'){ o.push({ p: S.n.head, f: B }, { p: S.n.mane, f: T.trim, d: 1 }, { p: S.n.eye, f: T.ink, d: 1 }); hub(.12, .3, .2, 8); }
    else if (type === 'q'){ o.push({ p: S.q.body, f: B }, { p: S.q.head, f: B }, { p: S.q.gems.map(function(p, i){ var c = [[0, -.9], [.39, -.84], [-.39, -.84], [.75, -.65], [-.75, -.65]][i]; return gear(c[0], c[1], .09, 6, .05)[0]; }), f: T.cog }, { p: S.q.collar, f: T.trim }); }
    else { o.push({ p: path('M-.07 -.5 L-.07 -.84 L.07 -.84 L.07 -.5 Z'), f: T.trim }, { p: oval(-.2, -.98, .2, .15), f: T.trim }, { p: oval(.2, -.98, .2, .15), f: T.trim }, { p: oval(-.2, -.98, .09, .06).concat(oval(.2, -.98, .09, .06)), f: T.ink, d: 1 }, { p: S.k.body, f: B }, { p: S.k.head, f: B }, { p: S.k.collar, f: T.trim }); }
    shadow(ctx, x, y, u, type === 'p' ? .5 : .62); paint(ctx, o, x, y, u, T.ink);
    [-1, 1].forEach(function(k){ dot(ctx, x + k * .24 * u, y + .5 * u, Math.max(.8, .035 * u), T.ink); });
  }

  // 5) biolume: deep-sea creatures of light. White glows, Black is a dark body with lit spots
  var BIO = { w: { body: ['#f2fffb', '#8ff5e2', '#12b8a4'], ink: '#04443f', glow: '#2ff5dc', spot: '#ffffff', trim: '#e9fffa' }, b: { body: ['#5a2f96', '#2e1258', '#13052c'], ink: '#d9a8ff', glow: '#a855f7', spot: '#f0c8ff', trim: '#b77dff' } };
  function drawBio(ctx, type, side, x, y, u){
    var T = BIO[side], S = SH[type], P = staunton(type, { body: T.body, trim: T.trim, ink: T.ink, eye: side === 'w' ? T.ink : T.spot, mane: T.trim, top: T.spot }).filter(function(q){ return q.p !== S.base && !(q.d && q.p[0].length === 4 && q.p[0][0][1] === .63); });
    var w = { p: .4, n: .46, b: .4, r: .52, q: .5, k: .52 }[type], legs = [];
    for (var i = -2; i <= 2; i++) legs.push(path('M' + i * w * .42 + ' .44 Q' + (i * w * .52 + .07) + ' .6 ' + i * w * .5 + ' .8')[0]); // tentacles for a foot
    P.unshift({ p: legs, s: side === 'w' ? '#5fe8d2' : '#7a45c0', w: .11 }, { p: sym('M0 .42 L' + (w - .12) + ' .42 Q' + (w + .06) + ' .5 ' + (w + .04) + ' .62 Q' + w * .5 + ' .56 0 .62'), f: T.body });
    if (!bare){ ctx.save(); ctx.shadowColor = T.glow; ctx.shadowBlur = u * .36; paint(ctx, P, x, y, u, T.ink, .05); ctx.restore(); } paint(ctx, P, x, y, u, T.ink, .05);
    [[-.12, .34], [.14, .24], [0, .48], [-.05, .12]].forEach(function(q, i){ if (type !== 'p' || i < 3) dot(ctx, x + q[0] * u, y + q[1] * u, Math.max(.8, (.05 - i * .006) * u), T.spot); });
  }

  // 6) origami: folded paper, every shape its own set of flat facets. White is cream paper, Black is oxblood paper
  var PAPER = { w: ['#fffaf0', '#f7e6b8', '#e6c67a', '#c79d48', '#4a3310'], b: ['#d8513f', '#a02a20', '#711711', '#4a0c0a', '#ffd9b0'] };
  // facets: [shade 0 to 3, points]
  var FOLD = {
    p: [[1, 'M0 -.52 L-.3 -.2 L0 .02 Z'], [2, 'M0 -.52 L.3 -.2 L0 .02 Z'], [0, 'M0 -.02 L-.46 .78 L0 .78 Z'], [2, 'M0 -.02 L.46 .78 L0 .78 Z'], [3, 'M.14 .5 L.46 .78 L0 .78 Z']],
    n: [[1, 'M-.02 -1 L.12 -.62 L-.2 -.62 Z'], [0, 'M-.2 -.62 L.12 -.62 L-.1 0 L-.4 -.3 Z'], [1, 'M-.4 -.3 L-.1 0 L-.62 .16 L-.76 -.02 Z'], [2, 'M.12 -.62 L.52 -.2 L-.1 0 Z'], [1, 'M-.1 0 L.52 -.2 L.12 .4 Z'], [3, 'M.52 -.2 L.56 .78 L.12 .4 Z'], [0, 'M-.1 0 L.12 .4 L-.5 .78 Z'], [2, 'M.12 .4 L.56 .78 L-.5 .78 Z']],
    b: [[0, 'M0 -1.04 L-.36 -.38 L0 -.5 Z'], [2, 'M0 -1.04 L.36 -.38 L0 -.5 Z'], [1, 'M-.36 -.38 L0 -.5 L0 -.02 Z'], [3, 'M.36 -.38 L0 -.5 L0 -.02 Z'], [0, 'M0 -.06 L-.42 .78 L-.06 .78 Z'], [1, 'M0 -.06 L-.06 .78 L.12 .78 Z'], [2, 'M0 -.06 L.42 .78 L.12 .78 Z']],
    r: [[1, 'M-.6 -.68 L-.3 -.68 L-.3 -.36 L-.6 -.16 Z'], [0, 'M-.15 -.68 L.15 -.68 L.15 -.36 L-.15 -.36 Z'], [2, 'M.6 -.68 L.3 -.68 L.3 -.36 L.6 -.16 Z'], [0, 'M-.6 -.4 L.6 -.4 L0 -.06 Z'], [1, 'M-.6 -.4 L0 -.06 L-.4 -.06 Z'], [2, 'M.6 -.4 L0 -.06 L.4 -.06 Z'], [0, 'M-.4 -.06 L0 -.06 L-.56 .78 Z'], [1, 'M0 -.06 L.1 .78 L-.56 .78 Z'], [2, 'M0 -.06 L.4 -.06 L.1 .78 Z'], [3, 'M.4 -.06 L.56 .78 L.1 .78 Z']],
    q: [[0, 'M-.78 -.72 L-.32 -.34 L-.24 0 Z'], [1, 'M-.4 -.9 L-.06 -.36 L-.32 -.3 Z'], [0, 'M0 -1.02 L-.16 -.34 L0 -.3 Z'], [2, 'M0 -1.02 L.16 -.34 L0 -.3 Z'], [2, 'M.4 -.9 L.06 -.36 L.32 -.3 Z'], [3, 'M.78 -.72 L.32 -.34 L.24 0 Z'], [1, 'M-.36 -.4 L0 -.36 L0 .06 L-.24 0 Z'], [2, 'M.36 -.4 L0 -.36 L0 .06 L.24 0 Z'], [0, 'M0 -.02 L-.54 .78 L-.1 .78 Z'], [1, 'M0 -.02 L-.1 .78 L.16 .78 Z'], [3, 'M0 -.02 L.54 .78 L.16 .78 Z']],
    k: [[0, 'M-.1 -.6 L-.1 -1.16 L.02 -1.16 L.02 -.6 Z'], [2, 'M.1 -.6 L.1 -1.16 L0 -1.16 L0 -.6 Z'], [0, 'M-.26 -.98 L0 -.98 L0 -.8 L-.26 -.8 Z'], [2, 'M.26 -.98 L0 -.98 L0 -.8 L.26 -.8 Z'], [0, 'M-.58 -.56 L0 -.66 L-.24 -.06 Z'], [1, 'M0 -.66 L.2 -.06 L-.24 -.06 Z'], [2, 'M.58 -.56 L0 -.66 L.24 -.06 Z'], [0, 'M-.24 -.08 L0 -.08 L-.56 .78 Z'], [1, 'M0 -.08 L.08 .78 L-.56 .78 Z'], [2, 'M0 -.08 L.24 -.08 L.08 .78 Z'], [3, 'M.24 -.08 L.56 .78 L.08 .78 Z']]
  };
  function drawPaper(ctx, type, side, x, y, u){
    var T = PAPER[side], P = (FOLD[type] || FOLD.p).map(function(f){ return { p: path(f[1]), f: T[f[0]], s: side === 'w' ? 'rgba(120,80,20,.35)' : 'rgba(255,190,160,.28)', w: .018 }; });
    if (type === 'n') P.push({ p: oval(-.24, -.36, .055), f: T[4], d: 1 });
    if (type === 'b') P.push({ p: path('M.04 -.34 L.24 -.66'), s: T[4], w: .07, d: 1 });
    shadow(ctx, x, y, u, .54); paint(ctx, P, x, y, u, T[4]);
  }

  // 9) grove: living wood. An acorn, a carved horse with a leaf mane, a bud, a tree-stump tower, a crown of leaves,
  // and a trunk with a cross of twigs
  var WOOD = { w: { body: ['#fff0cf', '#ecca92', '#b78a50'], ink: '#4a2c10', trim: '#8cbf50', leaf: '#86c04e', bark: '#c0915a', ring: 'rgba(120,76,30,.45)' }, b: { body: ['#85573a', '#50301c', '#28150b'], ink: '#f2cf94', trim: '#b0691c', leaf: '#b8741f', bark: '#3c2213', ring: 'rgba(255,214,150,.26)' } };
  function leaf(x, y, l, a){ return move(path('M0 0 Q.34 -.3 1 0 Q.34 .3 0 0 Z'), x, y, l, a); }
  function drawGrove(ctx, type, side, x, y, u){
    var T = WOOD[side], B = T.body, S = SH[type], P = staunton(type, { body: B, trim: T.bark, ink: T.ink, eye: T.ink, mane: T.leaf, top: T.leaf }), L = [];
    if (type === 'p'){ P = [P[0], P[1], { p: sym('M0 -.4 L.27 -.3 Q.3 -.02 0 .08'), f: B }, { p: sym('M0 -.56 Q.36 -.52 .36 -.24 L0 -.24'), f: T.bark }, { p: path('M0 -.54 L.03 -.6'), s: T.bark, w: .08 }, band(S.base, T.bark)]; L.push(leaf(.02, -.56, .3, .12)); }
    if (type === 'b'){ P = P.filter(function(q){ return q.p !== S.tip; }); P.push({ p: oval(0, -.92, .08), f: T.leaf }); L.push(leaf(-.02, -.02, .46, -.75), leaf(.02, -.02, .46, Math.PI + .75)); }
    if (type === 'r') L.push(leaf(.52, .06, .34, -.6), leaf(.4, .1, .28, .5));
    if (type === 'n') L.push(leaf(.34, -.56, .36, -.5), leaf(.46, -.24, .36, -.2), leaf(.48, .1, .34, .1));
    if (type === 'q'){ P = P.filter(function(q){ return q.p !== S.head && q.p !== S.gems; }); P.splice(2, 0, { p: sym('M0 -.34 L.36 -.36 L.3 -.08 L0 -.08'), f: B }); [[0, -.2, -Math.PI / 2, .82], [.18, -.22, -1.05, .72], [-.18, -.22, -Math.PI + 1.05, .72], [.28, -.2, -.6, .6], [-.28, -.2, -Math.PI + .6, .6]].forEach(function(q){ P.unshift({ p: leaf(q[0], q[1], q[3], q[2]), f: T.leaf }); }); }
    if (type === 'k'){ P = P.filter(function(q){ return q.p !== S.cross; }); P.unshift({ p: [path('M0 -.5 L.02 -1.12')[0], path('M-.26 -.86 L.26 -.92')[0]], s: T.bark, w: .13 }); L.push(leaf(.2, -.92, .26, -.6), leaf(-.2, -.88, .26, Math.PI + .5)); }
    P = P.concat(L.map(function(l){ return { p: l, f: T.leaf }; }));
    shadow(ctx, x, y, u, .6); paint(ctx, P, x, y, u, T.ink);
    inside(ctx, P.filter(function(q){ return q.f === B; }), x, y, u, function(){ [-.36, -.18, .02, .2, .38].forEach(function(g, i){ line(ctx, path('M' + g + ' -.9 Q' + (g + (i % 2 ? .09 : -.07)) + ' 0 ' + g * 1.25 + ' .6')[0], x, y, u, T.ring, .03); }); });
    if (type === 'n') dot(ctx, x - .2 * u, y - .4 * u, Math.max(.9, .06 * u), T.ink);
    if (type === 'b') line(ctx, S.slit[0], x, y, u, T.ink, .09);
  }

  // ================= picture kits =================
  // Creatures and things, each built around its chess piece: pawns are small with a round top, knights are a head on an
  // arched neck facing left, bishops wear a tall slit mitre, rooks are wide with battlements, queens spread a coronet
  // with a ball on each point, kings are the tallest and carry a cross. T: { a, b, c } body, second and accent colours,
  // foot (the stand), ink (outline), gold.
  function foot(w, T){ return { p: sym('M0 .58 L' + (w - .1) + ' .58 Q' + w + ' .62 ' + w + ' .69 L' + w + ' .78 L0 .78'), f: T.foot || T.a }; }
  function mitre(x, y, s, f, T, trim){ // the bishop's hat, its brim at y
    return [{ p: move(sym('M0 -.86 Q.36 -.58 .36 -.24 Q.34 -.04 .26 0 L0 0'), x, y, s), f: f }, { p: move(path('M.05 -.22 L.27 -.58'), x, y, s), s: T.ink, w: .085, d: 1 }, { p: move(sym('M0 -.1 L.31 -.1 L.28 .01 L0 .01'), x, y, s), f: trim || T.gold, d: 1 }, { p: move(oval(0, -.9, .09), x, y, s), f: T.gold }];
  }
  function walls(x, y, w, h, f){ // battlements: three teeth on a wall, its foot at y
    var t = w * .3; return { p: path('M' + [x - w, y] + ' L' + [x - w, y - h] + ' L' + [x - w + t * 1.35, y - h] + ' L' + [x - w + t * 1.35, y - h * .55] + ' L' + [x - t * .62, y - h * .55] + ' L' + [x - t * .62, y - h] + ' L' + [x + t * .62, y - h] + ' L' + [x + t * .62, y - h * .55] + ' L' + [x + w - t * 1.35, y - h * .55] + ' L' + [x + w - t * 1.35, y - h] + ' L' + [x + w, y - h] + ' L' + [x + w, y] + ' Z').map(function(p){ return p; }), f: f };
  }
  function coronet(x, y, s, f, ball){ // five spread points, a ball on each, its band at y
    return [{ p: move(sym('M0 -.5 L.12 -.18 L.34 -.46 L.36 -.14 L.62 -.32 L.34 .06 L0 .06'), x, y, s), f: f },
      { p: move(oval(0, -.54, .1).concat(oval(.35, -.5, .09), oval(-.35, -.5, .09), oval(.65, -.36, .085), oval(-.65, -.36, .085)), x, y, s), f: ball || f }];
  }
  function crown(x, y, s, f, c){ // a closed crown with a big cross, its band at y
    return [{ p: move(path('M-.1 -.12 L-.1 -.42 L-.3 -.42 L-.3 -.62 L-.1 -.62 L-.1 -.82 L.1 -.82 L.1 -.62 L.3 -.62 L.3 -.42 L.1 -.42 L.1 -.12 Z'), x, y, s), f: c || f },
      { p: move(sym('M0 -.12 Q.2 -.22 .34 -.2 Q.52 -.16 .44 -.04 L.34 .07 L0 .07'), x, y, s), f: f }, { p: move(box(-.33, -.03, .66, .09), x, y, s), f: c || f, d: 1 }];
  }
  function eye(x, y, r, T, white){ return [{ p: oval(x, y, r), f: white || '#fff', s: T.ink, w: .025, d: 1 }, { p: oval(x - r * .2, y, r * .5), f: '#15110e', d: 1 }]; }
  function put(ctx, x, y, u, T, w, parts){ var o = []; parts.forEach(function(q){ if (Array.isArray(q)) o = o.concat(q); else if (q) o.push(q); }); shadow(ctx, x, y, u, w); paint(ctx, o, x, y, u, T.ink); }

  // 7) dinosaurs: a hatchling, a raptor's head on its neck, a domed pachycephalosaur whose dome is the mitre, a walled
  // ankylosaur, a spinosaur whose sail is the coronet, and a crowned T. rex
  var REX = { w: { a: ['#fff3d2', '#ecd49a', '#bb955a'], b: '#f09a6a', c: '#fffaf0', foot: ['#f2e2ba', '#d8bd84', '#a9824a'], ink: '#46301a', gold: '#f0b93a', egg: ['#ffffff', '#f6eeda', '#cfc09a'] },
    b: { a: ['#3d8048', '#1f5230', '#0b2c18'], b: '#b8621c', c: '#a8cf7c', foot: ['#3b7044', '#214c2c', '#0e2a18'], ink: '#d3f59a', gold: '#d9a22c', egg: ['#4f8c58', '#2a6238', '#133c22'] } };
  function drawRex(ctx, type, side, x, y, u){
    var T = REX[side], A = T.a, o;
    if (type === 'p') o = [{ p: oval(-.02, -.12, .28), f: A }, { p: oval(-.24, -.04, .17, .12), f: A }, eye(-.1, -.2, .075, T), { p: path('M-.4 0 Q-.24 .07 -.08 .02'), s: T.ink, w: .035, d: 1 },
      { p: path('M-.42 .28 L-.26 .12 L-.12 .28 L.02 .12 L.16 .28 L.3 .12 L.42 .28 Q.5 .78 0 .78 Q-.5 .78 -.42 .28 Z'), f: T.egg }, { p: path('M-.42 .28 L-.26 .12 L-.12 .28 L.02 .12 L.16 .28 L.3 .12 L.42 .28'), s: T.ink, w: .045, d: 1 }, { p: oval(-.18, .48, .06).concat(oval(.14, .58, .07), oval(.2, .38, .04)), f: T.b, d: 1 }];
    else if (type === 'n') o = [foot(.52, T), { p: path('M.02 -.86 L.3 -1.02 L.24 -.76 L.5 -.76 L.38 -.54 L.62 -.42 L.44 -.28 L.62 -.08 L.42 0 Z'), f: T.b },
      { p: path('M.4 .6 C.62 .1 .52 -.44 .2 -.7 C0 -.84 -.2 -.72 -.3 -.6 L-.74 -.4 Q-.84 -.3 -.76 -.2 L-.32 -.16 L-.68 .02 Q-.66 .14 -.5 .12 C-.2 .1 -.14 .02 -.08 .06 C-.06 .3 -.36 .36 -.38 .6 Z'), f: A },
      { p: path('M-.7 -.2 L-.64 -.1 L-.58 -.19 L-.52 -.09 L-.46 -.18 L-.4 -.1 L-.34 -.17 Z'), f: '#fff', d: 1 }, eye(-.14, -.48, .085, T, T.gold), { p: path('M.1 .5 Q.32 .2 .2 -.2'), s: T.b, w: .06, d: 1 }];
    else if (type === 'b') o = [foot(.46, T), { p: sym('M0 .02 L.16 .02 Q.14 .4 .32 .62 L0 .62'), f: A }, mitre(0, -.2, .86, T.b, T, T.c), { p: sym('M0 -.26 L.32 -.24 Q.4 -.04 .24 .1 Q.12 .24 0 .24'), f: A }, eye(-.16, -.08, .07, T), eye(.16, -.08, .07, T), { p: oval(-.34, -.22, .06).concat(oval(.34, -.22, .06)), f: T.c }, { p: oval(-.05, .1, .02).concat(oval(.05, .1, .02)), f: T.ink, d: 1 }];
    else if (type === 'r') o = [{ p: path('M.5 .3 Q.8 .2 .8 -.12 L.92 -.12 Q.96 .4 .5 .56 Z'), f: A }, { p: oval(.83, -.2, .14), f: T.b }, { p: box(-.44, .5, .24, .28).concat(box(.2, .5, .24, .28)), f: A }, walls(0, .02, .58, .56, T.b), { p: path('M-.64 .56 Q-.7 -.1 0 -.12 Q.7 -.1 .64 .56 Z'), f: A },
      { p: oval(-.34, .1, .08).concat(oval(0, .06, .09), oval(.34, .1, .08), oval(-.18, .3, .07), oval(.18, .3, .07)), f: T.b, d: 1 }, { p: path('M-.4 .28 Q-.86 .2 -.84 .46 Q-.82 .64 -.5 .62 Q-.34 .56 -.4 .28 Z'), f: A }, eye(-.62, .38, .065, T)];
    else if (type === 'q') o = [foot(.58, T), coronet(.06, -.3, 1.12, T.b, T.gold), { p: path('M.46 .6 C.6 .1 .5 -.3 .2 -.5 C.02 -.6 -.14 -.54 -.24 -.42 L-.76 -.24 Q-.88 -.16 -.8 -.06 L-.7 .02 L-.22 0 C-.12 .28 -.4 .36 -.42 .6 Z'), f: A }, { p: path('M-.76 -.08 L-.24 -.12'), s: T.ink, w: .035, d: 1 }, eye(-.1, -.3, .08, T, T.gold), { p: path('M.18 .54 Q.36 .2 .24 -.16'), s: T.b, w: .06, d: 1 }];
    else o = [foot(.6, T), crown(.1, -.52, .84, T.gold, T.gold), { p: path('M.52 .6 C.66 .1 .62 -.36 .36 -.52 C.1 -.66 -.2 -.58 -.34 -.46 L-.72 -.36 Q-.86 -.26 -.78 -.08 L-.28 -.04 L-.66 .1 Q-.68 .26 -.48 .26 L-.14 .22 C-.1 .4 -.42 .42 -.46 .6 Z'), f: A },
      { p: path('M-.74 -.08 L-.68 .04 L-.6 -.07 L-.54 .04 L-.46 -.06 L-.4 .02 L-.34 -.05 Z').concat(path('M-.6 .1 L-.54 0 L-.48 .08 Z')), f: '#fff', d: 1 }, eye(-.16, -.3, .09, T, T.gold), { p: path('M-.3 -.44 L-.02 -.38'), s: T.ink, w: .06, d: 1 }, { p: path('M.26 .5 Q.46 .2 .34 -.14'), s: T.b, w: .07, d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .46 : .6, o);
  }

  // 8) arctic: a penguin chick, an arctic fox, an owl in a mitre, a seal in its ice tower, an orca with a coronet, and
  // a crowned polar bear
  var ICE = { w: { a: ['#ffffff', '#f1f7fc', '#b4cde2'], b: '#ffffff', c: '#8fc4e8', foot: ['#e8f5ff', '#c3def2', '#86aecd'], ink: '#1d3754', gold: '#f2b13a', bk: ['#e3edf6', '#bccfe0', '#8aa5bd'] },
    b: { a: ['#41648c', '#203a5c', '#0c1a30'], b: '#a9cbe6', c: '#5fa8d8', foot: ['#2f5078', '#1a3150', '#0a182a'], ink: '#c5e6ff', gold: '#f4b942', bk: ['#30486a', '#14253f', '#060e1c'] } };
  function drawIce(ctx, type, side, x, y, u){
    var T = ICE[side], A = T.a, o, two = function(px, py, r){ return [eye(-px, py, r, T, T.gold)[0], eye(px, py, r, T, T.gold)[0], { p: oval(-px, py, r * .5).concat(oval(px, py, r * .5)), f: '#10151c', d: 1 }]; };
    if (type === 'p') o = [{ p: oval(-.16, .74, .15, .06).concat(oval(.16, .74, .15, .06)), f: T.gold }, { p: path('M-.34 .1 Q-.58 .3 -.5 .52 L-.3 .4 Z').concat(path('M.34 .1 Q.58 .3 .5 .52 L.3 .4 Z')), f: T.bk }, { p: oval(0, .34, .38, .4), f: T.bk }, { p: oval(0, -.18, .29, .28), f: T.bk }, { p: oval(0, .4, .25, .3), f: T.b, d: 1 }, { p: oval(-.1, -.16, .13, .15).concat(oval(.1, -.16, .13, .15)), f: T.b, d: 1 }, { p: oval(-.1, -.2, .045).concat(oval(.1, -.2, .045)), f: '#10151c', d: 1 }, { p: path('M-.09 -.12 L.09 -.12 L0 .02 Z'), f: T.gold, d: 1 }];
    else if (type === 'n') o = [foot(.52, T), { p: path('M.3 .6 C.9 .56 .84 -.02 .56 -.2 C.62 .1 .4 .2 .26 .34 Z'), f: T.b }, { p: path('M.04 -.6 L.16 -1.04 L.38 -.56 Z').concat(path('M-.22 -.62 L-.16 -1.02 L.06 -.62 Z')), f: A }, { p: path('M.08 -.66 L.17 -.9 L.27 -.62 Z'), f: T.c, d: 1 },
      { p: path('M.4 .6 C.56 .2 .56 -.4 .34 -.62 C.1 -.76 -.16 -.72 -.3 -.5 L-.76 -.16 Q-.82 -.04 -.68 0 L-.2 .04 C-.14 .3 -.4 .36 -.4 .6 Z'), f: A }, { p: oval(-.75, -.12, .07), f: T.ink }, { p: oval(-.2, -.36, .06), f: side === 'w' ? '#10151c' : T.gold, d: 1 }, { p: path('M-.36 .56 L-.2 .3 L-.08 .5 L.06 .26 L.18 .48'), s: T.c, w: .05, d: 1 }];
    else if (type === 'b') o = [{ p: oval(-.14, .74, .12, .06).concat(oval(.14, .74, .12, .06)), f: T.gold }, mitre(0, -.36, .74, T.c, T, T.b), { p: sym('M0 -.42 L.3 -.42 Q.42 -.2 .38 .1 Q.42 .56 .16 .74 L0 .74'), f: A }, { p: path('M-.38 .06 Q-.52 .4 -.22 .68 Q-.2 .3 -.38 .06 Z').concat(path('M.38 .06 Q.52 .4 .22 .68 Q.2 .3 .38 .06 Z')), f: T.bk }, two(.15, -.18, .125), { p: path('M-.06 -.1 L.06 -.1 L0 .04 Z'), f: T.gold, d: 1 }, { p: [[[-.1, .22], [-.04, .28], [.02, .22]], [[0, .38], [.06, .44], [.12, .38]], [[-.1, .5], [-.04, .56], [.02, .5]]], s: T.c, w: .04, d: 1 }];
    else if (type === 'r') o = [foot(.64, T), { p: sym('M0 -.24 L.44 -.24 L.5 .6 L0 .6'), f: T.foot }, walls(0, -.16, .6, .5, T.foot), { p: [[[-.46, -.02], [-.28, -.02]], [[.28, -.02], [.46, -.02]], [[-.48, .44], [-.34, .44]], [[.34, .44], [.48, .44]], [[-.3, -.24], [-.3, -.16]], [[.1, -.24], [.1, -.16]]], s: T.c, w: .045, d: 1 },
      { p: oval(0, .24, .33, .31), f: side === 'w' ? ['#dfe8ef', '#a9bccc', '#7a91a6'] : ['#9fb6cb', '#6f8aa4', '#435c76'], s: T.ink, w: .045, d: 1 }, { p: oval(-.13, .16, .055).concat(oval(.13, .16, .055)), f: '#10151c', d: 1 }, { p: oval(-.08, .34, .1, .08).concat(oval(.08, .34, .1, .08)), f: '#fff', d: 1 }, { p: oval(0, .27, .055, .04), f: '#10151c', d: 1 }];
    else if (type === 'q') o = [{ p: oval(.04, .7, .62, .12), f: T.c }, { p: path('M.44 -.06 Q.62 -.36 .9 -.4 Q.78 -.02 .54 .3 Z'), f: T.bk }, coronet(-.02, -.5, .84, T.gold), { p: path('M.36 .72 C.66 .4 .62 -.18 .3 -.42 C.1 -.58 -.26 -.6 -.5 -.36 Q-.62 -.22 -.48 -.12 C-.24 .04 -.24 .4 -.34 .72 Z'), f: T.bk },
      { p: path('M-.52 -.18 C-.2 -.12 -.06 .2 -.1 .72 L-.34 .72 C-.24 .4 -.24 .04 -.48 -.12 Z'), f: '#ffffff', d: 1 }, { p: oval(-.02, -.34, .15, .08, -.25), f: '#ffffff', d: 1 }, { p: oval(-.22, -.28, .04), f: '#10151c', s: '#fff', w: .015, d: 1 }, { p: path('M.02 .16 Q.34 .2 .3 .52 Q.06 .5 .02 .16 Z'), f: T.bk, s: T.ink, w: .03, d: 1 }];
    else o = [foot(.62, T), { p: sym('M0 .0 L.36 .02 Q.58 .3 .54 .6 L0 .6'), f: A }, crown(0, -.52, .84, T.gold), { p: oval(-.34, -.42, .15).concat(oval(.34, -.42, .15)), f: A }, { p: oval(-.34, -.42, .07).concat(oval(.34, -.42, .07)), f: T.c, d: 1 }, { p: oval(0, -.16, .46, .4), f: A }, { p: oval(0, .02, .22, .17), f: T.b, s: T.ink, w: .025, d: 1 }, { p: oval(0, -.05, .08, .055), f: '#10151c', d: 1 }, { p: oval(-.18, -.22, .05).concat(oval(.18, -.22, .05)), f: side === 'w' ? '#10151c' : '#f4fbff', d: 1 }, { p: path('M0 0 L0 .07 M-.08 .11 Q0 .15 .08 .11'), s: '#10151c', w: .03, d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .46 : .6, o);
  }

  // ---- the factory's kits (content/kits): the things they name, drawn as chess pieces ----
  // 10) Paris cafe: a sugar cube with a pearl, a croissant that arches like a horse, an espresso with a mitre of cream,
  // a teapot tower, a cake stand crowned with cherries, a chandelier with a cross
  var CAFE = { w: { a: ['#ffffff', '#f7efe0', '#d3c2a2'], b: '#c4814a', c: '#e9f1f7', foot: ['#fbf4e6', '#ead9ba', '#b99b6d'], ink: '#4a2c18', gold: '#d9a03c', bun: ['#ffeabc', '#f5c67c', '#cc8c44'], tea: '#6b3d22', cream: ['#fffdf6', '#fbe9cd', '#dcb98a'], ice: ['#fffdf6', '#ffe9ee', '#f3bccb'], brass: ['#ffe9a8', '#efbe52', '#b9822a'], wax: '#fffaf0' },
    b: { a: ['#6a4c3a', '#3a261b', '#1a0f0a'], b: '#d08a4c', c: '#86634a', foot: ['#54392a', '#2e1d14', '#140b07'], ink: '#f4cf8a', gold: '#f0bd58', bun: ['#8a5530', '#57301a', '#2b150a'], tea: '#d99a5c', cream: ['#a8744e', '#75482c', '#40230f'], ice: ['#a86a4c', '#744028', '#3f1f10'], brass: ['#a8742c', '#74490f', '#402604'], wax: '#c9a878' } };
  function drawCafe(ctx, type, side, x, y, u){
    var T = CAFE[side], A = T.a, o;
    if (type === 'p') o = [foot(.44, T), { p: path('M0 0 L.36 .16 L.36 .5 L0 .68 L-.36 .5 L-.36 .16 Z'), f: A[1] }, { p: path('M0 .32 L.36 .16 L.36 .5 L0 .68 Z'), f: A[2], d: 1 }, { p: path('M0 0 L.36 .16 L0 .32 L-.36 .16 Z'), f: A[0], d: 1 }, { p: path('M0 .32 L0 .68 M-.36 .16 L0 .32 L.36 .16'), s: T.ink, w: .03, d: 1 }, { p: oval(0, -.12, .23), f: A }];
    else if (type === 'n') o = [foot(.5, T), { p: path('M.02 -.72 L.12 -1.02 L.26 -.66 Z'), f: T.bun }, { p: path('M.4 .62 C.72 .2 .7 -.42 .26 -.68 C-.1 -.86 -.36 -.6 -.5 -.36 L-.8 .0 Q-.72 .2 -.54 .12 C-.3 0 -.2 -.12 -.04 -.04 C.1 .1 -.3 .3 -.36 .62 Z'), f: T.bun },
      { p: path('M.06 -.74 Q-.06 -.4 -.14 -.1 M.42 -.54 Q.18 -.3 -.02 -.02 M.62 -.12 Q.3 -.1 .02 .06 M.58 .26 Q.3 .16 -.06 .22 M-.34 -.56 Q-.36 -.3 -.46 .06'), s: T.b, w: .05, d: 1 }, { p: oval(-.24, -.4, .055), f: T.ink, d: 1 }];
    else if (type === 'b') o = [{ p: oval(0, .7, .56, .1), f: A }, { p: oval(.42, .34, .17, .16), s: A[1], w: .09 }, mitre(0, .08, 1.02, T.cream, T, T.tea), { p: sym('M0 .06 L.42 .06 Q.4 .5 .2 .66 L0 .66'), f: A }, { p: box(-.38, .2, .76, .07), f: T.gold, d: 1 }];
    else if (type === 'r') o = [{ p: path('M.44 .1 Q.86 .02 .82 .3 Q.8 .54 .46 .56'), s: T.gold, w: .12 }, { p: path('M-.4 .5 Q-.6 .46 -.66 .2 L-.86 -.06 L-.7 -.14 L-.36 .16 Z'), f: A }, walls(0, -.12, .5, .5, A), { p: sym('M0 -.14 L.42 -.14 Q.62 .1 .56 .44 Q.5 .7 .4 .78 L0 .78'), f: A }, { p: box(-.47, -.14, .94, .1), f: T.gold, d: 1 }, { p: star(0, .32, .09, .2, 6), f: T.gold, d: 1 }];
    else if (type === 'q') o = [foot(.5, T), { p: box(-.08, .3, .16, .32), f: T.gold }, { p: sym('M0 .2 L.62 .2 Q.64 .3 .5 .34 L0 .34'), f: A }, coronet(0, -.42, .96, T.ice, '#d8283f'), { p: box(-.44, -.1, .88, .32), f: side === 'w' ? ['#fff3df', '#f6d9b4', '#d8a878'] : ['#8a5a3c', '#5a3422', '#2e1810'] }, { p: box(-.36, -.42, .72, .34), f: side === 'w' ? ['#fff3df', '#f6d9b4', '#d8a878'] : ['#8a5a3c', '#5a3422', '#2e1810'] }, { p: path('M-.44 -.1 Q-.36 .06 -.28 -.06 Q-.18 .1 -.08 -.06 Q.02 .1 .12 -.06 Q.22 .08 .3 -.06 Q.38 .06 .44 -.1 Z').concat(path('M-.36 -.42 Q-.28 -.26 -.18 -.38 Q-.08 -.22 .02 -.38 Q.12 -.22 .2 -.38 Q.3 -.26 .36 -.42 Z')), f: side === 'w' ? '#f59ab2' : '#ffd9a8', d: 1 }];
    else { var arm = [path('M0 .1 Q-.62 .22 -.62 -.16')[0], path('M0 .1 Q.62 .22 .62 -.16')[0], path('M0 -.12 Q-.34 0 -.33 -.3')[0], path('M0 -.12 Q.34 0 .33 -.3')[0]];
      o = [foot(.54, T), { p: arm, s: T.brass[1], w: .09 }, { p: sym('M0 -.62 L.1 -.62 Q.08 -.2 .16 0 Q.06 .3 .3 .6 L0 .6'), f: T.brass }, { p: oval(0, .1, .17).concat(oval(0, -.3, .13)), f: A }, { p: box(-.69, -.34, .14, .2).concat(box(.55, -.34, .14, .2), box(-.4, -.48, .14, .2), box(.26, -.48, .14, .2)), f: T.wax }, { p: [[-.62, -.44], [.62, -.44], [-.33, -.58], [.33, -.58]].map(function(q){ return oval(q[0], q[1], .055, .1)[0]; }), f: '#ff9c2a' },
        { p: [[-.44, .34], [.44, .34], [-.24, .3], [.24, .3]].map(function(q){ return oval(q[0], q[1], .055, .09)[0]; }), f: T.c }, crown(0, -.6, .74, T.brass, T.gold)]; }
    put(ctx, x, y, u, T, type === 'p' ? .46 : .58, o);
  }

  // 11) candy shop: a gumdrop, a candy cane with a horse's ear, a mitre lollipop, a chocolate tower, a cupcake with a
  // coronet of cherries, a wedding cake with a cross
  var CANDY = { w: { a: ['#fff5f8', '#ffd3df', '#ee9db4'], b: '#e8365a', c: '#ffffff', foot: ['#fff7ea', '#f6deb8', '#d1aa74'], ink: '#7a1f38', gold: '#f3b63c', bar: ['#fbdcb4', '#e8ba86', '#bf8a56'] },
    b: { a: ['#8c3a5c', '#5a1b38', '#2a0a19'], b: '#ff7d9c', c: '#4a2030', foot: ['#5c3a28', '#381f14', '#1b0d08'], ink: '#ffc4d2', gold: '#f3b63c', bar: ['#6b4128', '#422313', '#200f07'] } };
  function drawCandy(ctx, type, side, x, y, u){
    var T = CANDY[side], A = T.a, o;
    if (type === 'p') o = [{ p: sym('M0 -.04 Q.38 0 .46 .62 Q.46 .78 .32 .78 L0 .78'), f: A }, { p: oval(0, -.2, .24), f: T.b }, { p: [[-.18, .24], [.12, .18], [.24, .46], [-.04, .46], [-.28, .54], [.08, .68]].map(function(q){ return oval(q[0], q[1], .035)[0]; }), f: T.c === '#ffffff' ? '#ffffff' : '#ffd3df', d: 1 }];
    else if (type === 'n') { var hook = path('M.24 .6 C.3 .2 .34 -.02 .3 -.26 C.24 -.62 -.24 -.72 -.42 -.36 L-.54 -.06'); o = [foot(.5, T), { p: path('M.04 -.62 L.18 -1 L.34 -.58 Z'), f: T.b }, { p: path('M.3 -.62 Q.74 -.5 .5 -.3 Q.8 -.14 .5 .04 Q.74 .22 .44 .36 L.3 0 Z'), f: T.b }, { p: hook, s: side === 'w' ? '#ffffff' : '#3c1220', w: .36 }];
      var h = hook[0]; for (var i = 2; i < h.length - 1; i += 4){ var dx = h[i + 1][0] - h[i - 1][0], dy = h[i + 1][1] - h[i - 1][1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * .17, ny = dx / l * .17, tx = dx / l * .07, ty = dy / l * .07; o.push({ p: [[[h[i][0] - nx - tx, h[i][1] - ny - ty], [h[i][0] + nx + tx, h[i][1] + ny + ty]]], s: T.b, w: .1, d: 1 }); }
      o.push({ p: oval(-.24, -.4, .06), f: T.ink, d: 1 }); }
    else if (type === 'b') o = [foot(.44, T), { p: box(-.06, -.05, .12, .66), f: '#fff6e6' }, mitre(0, .12, 1.18, A, T, T.b), { p: path('M-.16 -.12 Q-.3 -.34 -.1 -.44 Q.02 -.3 -.1 -.22'), s: T.b, w: .06, d: 1 }, { p: path('M0 .2 L-.3 .06 L-.3 .38 Z').concat(path('M0 .2 L.3 .06 L.3 .38 Z')), f: T.b }, { p: oval(0, .21, .07), f: T.gold }];
    else if (type === 'r') o = [foot(.62, T), walls(0, -.2, .56, .46, T.bar), { p: box(-.5, -.24, 1, .62), f: T.bar }, { p: [[[-.17, -.2], [-.17, .36]], [[.17, -.2], [.17, .36]], [[-.5, -.02], [.5, -.02]], [[-.5, .2], [.5, .2]]], s: side === 'w' ? '#8a5429' : '#8a5a3c', w: .04, d: 1 }, { p: path('M-.56 .2 L-.42 .32 L-.28 .2 L-.14 .32 L0 .2 L.14 .32 L.28 .2 L.42 .32 L.56 .2 L.56 .62 L-.56 .62 Z'), f: T.b }, { p: box(-.4, .44, .8, .06), f: T.gold, d: 1 }];
    else if (type === 'q') o = [coronet(0, -.36, 1.02, T.c === '#ffffff' ? ['#ffffff', '#fff0f4', '#f7c6d3'] : ['#b25a7c', '#7c2f50', '#4a142c'], '#e8243f'), { p: sym('M0 -.5 Q.24 -.5 .3 -.32 Q.5 -.3 .5 -.1 Q.68 -.04 .6 .16 L0 .2'), f: A }, { p: path('M-.5 -.06 Q0 .1 .5 -.12 M-.3 -.3 Q0 -.18 .3 -.32'), s: T.c === '#ffffff' ? '#f59ab2' : '#ff9cb4', w: .045, d: 1 }, { p: sym('M0 .14 L.54 .14 L.4 .78 L0 .78'), f: T.foot }, { p: path('M-.34 .18 L-.26 .76 M-.12 .18 L-.1 .76 M.12 .18 L.1 .76 M.34 .18 L.26 .76'), s: T.b, w: .05, d: 1 }];
    else o = [foot(.62, T), crown(0, -.5, .8, T.gold), { p: box(-.27, -.5, .54, .34), f: T.foot }, { p: box(-.4, -.18, .8, .38), f: T.foot }, { p: box(-.54, .18, 1.08, .42), f: T.foot }, { p: [[-.27, -.5, .54], [-.4, -.18, .8], [-.54, .18, 1.08]].map(function(q){ var d = 'M' + q[0] + ' ' + q[1], n = 5, w = q[2] / n; for (var i = 0; i < n; i++) d += ' Q' + (q[0] + w * (i + .5)) + ' ' + (q[1] + .24) + ' ' + (q[0] + w * (i + 1)) + ' ' + (q[1] + .05); return path(d + ' L' + (q[0] + q[2]) + ' ' + q[1] + ' Z')[0]; }), f: side === 'w' ? '#ff9fb8' : '#ff8fab', d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .46 : .6, o);
  }

  // 12) orchestra: a drum with a mallet's ball, a trumpet that rears up, a pointed harp, a piano tower with its keys for
  // battlements, a violin under a coronet of pegs, a conductor with arms spread wide
  var ORCH = { w: { a: ['#fff2d6', '#e9c48a', '#b07f42'], b: '#fffdf4', c: '#8a4b20', foot: ['#fff4df', '#ecd2a4', '#b78d55'], ink: '#3a2110', gold: '#e5a92e', dark: '#c8893f', horn: ['#fff0b4', '#f5c550', '#c48c22'], suit: ['#ffffff', '#efe8da', '#bfb196'] },
    b: { a: ['#6a3f2c', '#3f2015', '#1c0c07'], b: '#e9c98a', c: '#d99a4c', foot: ['#3c332f', '#211b18', '#0d0a09'], ink: '#f2cc7c', gold: '#e8b03a', dark: '#1a0f0a', horn: ['#a8742c', '#74490f', '#402604'], suit: ['#4a4a55', '#26262e', '#0e0e13'] } };
  function drawOrch(ctx, type, side, x, y, u){
    var T = ORCH[side], A = T.a, o;
    if (type === 'p') o = [{ p: box(-.055, -.1, .11, .4), f: T.gold }, { p: oval(0, -.2, .23), f: side === 'w' ? ['#ffffff', '#f4e6cf', '#c9ac7c'] : ['#8a5a3c', '#56301e', '#2a140b'] }, { p: sym('M0 .16 L.46 .16 L.46 .68 Q.3 .8 0 .8'), f: A }, { p: oval(0, .18, .46, .11), f: T.b }, { p: path('M-.44 .3 L-.26 .72 L-.08 .32 L.1 .74 L.28 .32 L.44 .66'), s: T.gold, w: .045, d: 1 }, { p: path('M-.46 .64 Q0 .82 .46 .64'), s: T.gold, w: .07, d: 1 }];
    else if (type === 'n') o = [foot(.5, T), { p: [path('M.2 .6 C.2 .3 .5 .1 .4 -.2 C.3 -.5 .1 -.5 -.2 -.36')[0]], s: T.horn[1], w: .24 }, { p: path('M-.1 -.6 L-.62 -.66 Q-.8 -.2 -.62 .22 L-.04 -.18 Z'), f: T.horn }, { p: oval(-.64, -.22, .1, .44, 0), f: T.dark }, { p: path('M0 -.56 L.12 -.94 L.26 -.52 Z'), f: T.horn }, { p: oval(.5, -.42, .09).concat(oval(.62, -.18, .09), oval(.62, .08, .09)), f: T.b }, { p: oval(-.14, -.4, .055), f: T.ink, d: 1 }, { p: path('M.3 .5 C.3 .3 .58 .1 .48 -.18'), s: side === 'w' ? '#fff3c4' : '#d9a550', w: .045, d: 1 }];
    else if (type === 'b') o = [foot(.46, T), { p: path('M0 -1.02 Q.42 -.6 .4 -.2 Q.36 .3 .24 .62 L-.24 .62 Q-.36 .3 -.4 -.2 Q-.42 -.6 0 -1.02 Z'), f: A }, { p: path('M.02 -.7 Q.24 -.46 .23 -.18 Q.2 .2 .12 .46 L-.12 .46 Q-.2 .2 -.23 -.18 Q-.24 -.46 .02 -.7 Z'), f: side === 'w' ? '#6b4526' : '#0f0906', d: 1 }, { p: path('M-.12 -.42 L-.08 .44 M0 -.58 L.0 .44 M.12 -.42 L.08 .44'), s: T.gold, w: .03, d: 1 }, { p: path('M-.24 .04 L.24 -.42'), s: A[0], w: .11, d: 1 }, { p: oval(0, -.98, .1), f: T.gold }];
    else if (type === 'r') o = [foot(.64, T), { p: sym('M0 -.2 L.56 -.2 L.56 .14 L.48 .2 L.48 .6 L0 .6'), f: side === 'w' ? A : T.suit }, { p: [-.46, -.23, 0, .23, .46].map(function(q){ return box(q - .1, -.66, .2, .5)[0]; }), f: '#fffdf4' }, { p: [-.345, -.115, .115, .345].map(function(q){ return box(q - .05, -.4, .1, .22)[0]; }), f: '#1c1512', d: 1 }, { p: box(-.5, -.18, 1, .09), f: T.gold, d: 1 }, { p: path('M-.2 .5 L-.2 .16 L.12 .08 L.12 .42 M-.2 .24 L.12 .16'), s: T.gold, w: .06, d: 1 }, { p: oval(-.26, .5, .08, .06).concat(oval(.06, .43, .08, .06)), f: T.gold, d: 1 }];
    else if (type === 'q') o = [coronet(0, -.46, .92, T.gold, T.b), { p: sym('M0 -.52 L.1 -.52 L.1 -.3 Q.4 -.28 .36 -.04 Q.2 .1 .24 .2 Q.56 .28 .5 .58 Q.42 .8 0 .8'), f: A }, { p: box(-.06, -.5, .12, .74), f: T.dark, d: 1 }, { p: path('M-.02 -.4 L-.02 .6 M.03 -.4 L.03 .6'), s: T.b, w: .018, d: 1 }, { p: path('M-.2 .28 Q-.1 .38 -.2 .46 Q-.3 .54 -.2 .62 M.2 .28 Q.1 .38 .2 .46 Q.3 .54 .2 .62'), s: T.ink, w: .04, d: 1 }, { p: box(-.12, .6, .24, .06), f: T.gold, d: 1 }];
    else o = [{ p: box(-.62, .62, 1.24, .16).concat(box(-.5, .48, 1, .16)), f: A }, { p: path('M.62 -.2 L.92 -.62'), s: T.b, w: .05 }, crown(0, -.6, .74, T.gold), { p: path('M-.2 -.1 L-.68 -.16 M.2 -.1 L.66 -.18'), s: T.suit[1], w: .2 }, { p: oval(-.72, -.17, .09).concat(oval(.7, -.2, .09)), f: '#f0c49a' }, { p: oval(0, -.38, .24, .24), f: '#f0c49a' }, { p: path('M-.25 -.38 Q-.28 -.62 0 -.62 Q.28 -.62 .25 -.38 Q.14 -.5 0 -.5 Q-.14 -.5 -.25 -.38 Z'), f: side === 'w' ? '#d9d9de' : '#5a3a22', d: 1 }, { p: sym('M0 -.18 L.28 -.18 Q.24 .1 .36 .5 L0 .5'), f: T.suit }, { p: path('M-.1 -.18 L0 .12 L.1 -.18 Z'), f: '#fff', d: 1 }, { p: path('M-.1 -.13 L.1 -.03 L.1 -.13 L-.1 -.03 Z'), f: '#d8283f', d: 1 }, { p: oval(-.08, -.36, .03).concat(oval(.08, -.36, .03)), f: '#2a1a10', d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .46 : .6, o);
  }

  // 13) pirates: a barrel with a cannonball, a parrot, an anchor with a mitre, a cannon tower, an open treasure chest
  // with a coronet, a ship's wheel under a crowned tricorn
  var PIR = { w: { a: ['#ffe7bd', '#e0b174', '#a87638'], b: '#fffaf0', c: '#d8453a', foot: ['#fbe6c2', '#dcb27a', '#a3753d'], ink: '#3c2412', gold: '#f0b632', iron: ['#f2f5f7', '#c3ccd4', '#86929e'], bird: ['#ffffff', '#f3f0e6', '#cdc4ac'], wing: '#ffd34a' },
    b: { a: ['#6e4a2c', '#432a17', '#1f1108'], b: '#e6c88e', c: '#c23a32', foot: ['#573a22', '#352012', '#180d06'], ink: '#f0c468', gold: '#f2ba3c', iron: ['#5c6874', '#343d47', '#161b21'], bird: ['#1f7a5c', '#114a38', '#07251c'], wing: '#d8453a' } };
  function drawPir(ctx, type, side, x, y, u){
    var T = PIR[side], A = T.a, o;
    if (type === 'p') o = [{ p: oval(0, -.18, .25), f: T.iron }, { p: sym('M0 .06 L.32 .06 Q.52 .4 .34 .78 L0 .78'), f: A }, { p: path('M-.38 .2 Q0 .27 .38 .2 M-.4 .62 Q0 .7 .4 .62'), s: side === 'w' ? '#7a8590' : '#d8a24a', w: .07, d: 1 }, { p: path('M-.14 .1 Q-.2 .42 -.14 .76 M.14 .1 Q.2 .42 .14 .76'), s: T.ink, w: .025, d: 1 }];
    else if (type === 'n') o = [foot(.5, T), { p: path('M.06 -.7 L.0 -1.08 L.24 -.8 L.34 -1.02 L.38 -.68 Z'), f: T.wing }, { p: path('M.38 .62 C.66 .2 .62 -.4 .36 -.66 C.12 -.86 -.28 -.8 -.4 -.44 C-.38 -.2 -.24 -.06 -.2 .06 C-.2 .3 -.36 .4 -.36 .62 Z'), f: T.bird }, { p: path('M-.34 -.6 C-.74 -.56 -.84 -.16 -.6 .06 C-.58 -.14 -.46 -.16 -.32 -.2 Z'), f: T.gold }, { p: path('M.42 -.2 Q.86 .1 .6 .6 Q.24 .5 .16 .2 Q.18 -.1 .42 -.2 Z'), f: T.wing }, { p: path('M.3 .14 Q.5 .3 .52 .52 M.42 -.02 Q.62 .2 .62 .42'), s: T.ink, w: .035, d: 1 }, eye(-.14, -.44, .1, T)];
    else if (type === 'b') o = [{ p: path('M-.6 .24 L-.74 .5 L-.52 .48 C-.38 .74 -.14 .8 0 .8 C.14 .8 .38 .74 .52 .48 L.74 .5 L.6 .24 L.34 .38 L.4 .44 C.3 .58 .2 .6 .1 .62 L.1 0 L-.1 0 L-.1 .62 C-.2 .6 -.3 .58 -.4 .44 L-.34 .38 Z'), f: T.iron }, mitre(0, -.04, 1, side === 'w' ? ['#ffffff', '#f3ead6', '#cbb890'] : T.a, T, T.c), { p: path('M-.1 .1 L.1 .22 M-.1 .3 L.1 .42'), s: T.gold, w: .06, d: 1 }];
    else if (type === 'r') o = [{ p: sym('M0 .5 L.66 .5 L.66 .78 L0 .78'), f: A }, walls(0, -.2, .54, .46, T.iron), { p: sym('M0 -.24 L.42 -.24 L.36 .0 L.44 .56 L0 .56'), f: T.iron }, { p: box(-.5, -.26, 1, .1).concat(box(-.42, .16, .84, .09)), f: T.gold }, { p: oval(-.44, .62, .2).concat(oval(.44, .62, .2)), f: A }, { p: oval(-.44, .62, .07).concat(oval(.44, .62, .07)), f: T.gold, d: 1 }, { p: path('M0 .42 L0 .3'), s: T.ink, w: .05, d: 1 }];
    else if (type === 'q') o = [{ p: path('M-.6 .12 L-.68 -.26 Q0 -.52 .68 -.26 L.6 .12 Z'), f: side === 'w' ? ['#e8b478', '#cf9250', '#99642c'] : ['#5a3a20', '#331d0e', '#160b04'] }, coronet(0, -.24, 1.02, T.gold, T.c), { p: path('M-.52 .16 Q-.46 -.1 -.22 -.1 Q0 -.26 .2 -.1 Q.48 -.1 .52 .16 Z'), f: side === 'w' ? ['#fff0a8', '#ffd45a', '#dda032'] : ['#b9822a', '#8a5a14', '#523206'] }, { p: box(-.62, .12, 1.24, .66), f: A }, { p: box(-.62, .12, 1.24, .1).concat(box(-.62, .3, .12, .48), box(.5, .3, .12, .48)), f: T.gold, d: 1 }, { p: box(-.12, .16, .24, .26), f: T.gold, s: T.ink, w: .035, d: 1 }, { p: oval(0, .26, .045).concat(box(-.02, .26, .04, .1)), f: T.ink, d: 1 }];
    else { var sp = []; for (var i = 0; i < 8; i++){ var a = i / 8 * TAU + .39; sp.push([[0, .18], [Math.cos(a) * .64, .18 + Math.sin(a) * .56]]); }
      o = [foot(.46, T), { p: sp, s: A[1], w: .12 }, { p: oval(0, .18, .42), s: A[1], w: .17 }, { p: oval(0, .18, .42), s: T.gold, w: .035, d: 1 }, { p: oval(0, .18, .13), f: T.gold }, crown(0, -.56, .72, T.gold), { p: path('M-.7 -.26 Q-.5 -.66 -.16 -.62 Q0 -.56 .16 -.62 Q.5 -.66 .7 -.26 Q0 -.5 -.7 -.26 Z'), f: side === 'w' ? ['#fffaf0', '#efe2c6', '#bfa678'] : ['#4a4250', '#26202c', '#0e0b12'] }, { p: path('M-.6 -.34 Q0 -.58 .6 -.34'), s: T.c, w: .05, d: 1 }]; }
    put(ctx, x, y, u, T, type === 'p' ? .44 : .6, o);
  }

  // 14) space: a round satellite on legs, a rocket horse, a ringed planet, a station tower, a comet with five tails for
  // a coronet, and a sun with a cross
  var SPACE = { w: { a: ['#ffffff', '#e8eef6', '#a9b7ca'], b: '#ff6b3d', c: '#3f8fe0', foot: ['#f6f9fd', '#cfdae8', '#8d9db4'], ink: '#1c2a48', gold: '#ffc23c', ball: ['#ffe3b0', '#f5b97a', '#c97e46'], sun: ['#fff6b8', '#ffd84a', '#f59a1c'] },
    b: { a: ['#4a5a8c', '#262f5a', '#0d1130'], b: '#ff7a4a', c: '#5fd4ff', foot: ['#3a4474', '#1d2348', '#0a0d24'], ink: '#a8e6ff', gold: '#ffc84a', ball: ['#43368a', '#241b58', '#0e0a2a'], sun: ['#b8461c', '#7a2412', '#360c08'] } };
  function drawSpace(ctx, type, side, x, y, u){
    var T = SPACE[side], A = T.a, o;
    if (type === 'p') o = [{ p: path('M-.14 0 L-.42 .74 M.14 0 L.42 .74 M0 0 L0 .72'), s: A[1], w: .1 }, { p: oval(-.42, .74, .08, .05).concat(oval(.42, .74, .08, .05), oval(0, .74, .08, .05)), f: T.b }, { p: box(-.64, -.2, .3, .24).concat(box(.34, -.2, .3, .24)), f: T.c }, { p: oval(0, -.08, .33), f: A }, { p: oval(-.02, -.1, .13), f: T.c, s: T.ink, w: .04, d: 1 }];
    else if (type === 'n') o = [foot(.48, T), { p: path('M-.1 .6 L.12 .34 L.38 .6 Z').concat(path('M.02 .28 L.1 .66 L.24 .4 L.34 .7 L.44 .26 Z')), f: T.gold }, { p: path('M.34 -.44 L.8 -.26 L.7 .12 L.5 -.02 Z').concat(path('M.52 .0 L.76 .3 L.5 .46 L.36 .24 Z')), f: T.b }, { p: path('M.02 -.66 L.12 -1.02 L.3 -.6 Z'), f: T.b }, { p: path('M.02 .36 C.06 .14 .0 .02 -.16 -.02 L-.6 .12 Q-.86 .02 -.76 -.2 L-.36 -.56 C-.04 -.8 .38 -.72 .52 -.34 C.62 0 .56 .2 .5 .38 Z'), f: A }, { p: path('M-.6 .12 Q-.86 .02 -.76 -.2 L-.56 -.38 Q-.4 -.16 -.4 .06 Z'), f: T.b, d: 1 }, { p: oval(-.1, -.36, .13), f: T.c, s: T.ink, w: .045, d: 1 }, { p: path('M.02 .22 Q.3 .3 .55 .2'), s: T.b, w: .07, d: 1 }];
    else if (type === 'b') { var R = [oval(0, -.3, .62, .17, -.62)[0]]; o = [foot(.46, T), { p: sym('M0 -.1 L.1 -.1 Q.08 .34 .32 .6 L0 .6'), f: A }, { p: path('M-.1 -.6 L0 -1.04 L.1 -.6 Z'), f: T.c }, { p: oval(0, -1, .08), f: T.gold }, { p: R, s: T.gold, w: .1 }, { p: oval(0, -.3, .37), f: T.ball }, { p: path('M-.3 -.46 Q0 -.34 .3 -.48 M-.35 -.2 Q0 -.06 .35 -.22'), s: side === 'w' ? '#e08a4c' : '#8a72e0', w: .055, d: 1 }, { p: [oval(0, -.3, .62, .17, -.62)[0].slice(0, 15)], s: T.ink, w: .19, d: 1 }, { p: [oval(0, -.3, .62, .17, -.62)[0].slice(0, 15)], s: T.gold, w: .1, d: 1 }]; }
    else if (type === 'r') o = [foot(.6, T), { p: box(-.94, .06, .4, .3).concat(box(.54, .06, .4, .3)), f: T.c }, { p: path('M-.94 .21 L-.54 .21 M-.74 .06 L-.74 .36 M.54 .21 L.94 .21 M.74 .06 L.74 .36'), s: T.ink, w: .03, d: 1 }, walls(0, -.16, .56, .5, A), { p: sym('M0 -.2 L.42 -.2 L.42 .6 L0 .6'), f: A }, { p: box(-.5, -.24, 1, .1).concat(box(-.42, .38, .84, .08)), f: T.b, d: 1 }, { p: oval(0, .12, .15), f: T.c, s: T.ink, w: .045, d: 1 }];
    else if (type === 'q') o = [foot(.52, T), { p: sym('M0 .1 L.12 .1 Q.12 .4 .36 .6 L0 .6'), f: A }, { p: sym('M0 -.92 L.1 -.3 L.4 -.82 L.3 -.14 L.78 -.5 L.36 .16 L0 .2'), f: side === 'w' ? ['#dff3ff', '#9fd6ff', '#4d9ce8'] : ['#2f62c8', '#1d3a92', '#0d1c56'] }, { p: [[0, -.96], [.42, -.86], [-.42, -.86], [.82, -.53], [-.82, -.53]].map(function(q){ return star(q[0], q[1], .06, .14, 5)[0]; }), f: T.gold }, { p: oval(0, .02, .34), f: side === 'w' ? ['#ffffff', '#f2f8ff', '#b8d2ee'] : ['#6f8fe8', '#3a55b8', '#182766'] }, { p: oval(-.12, -.04, .06).concat(oval(.1, .1, .08), oval(.12, -.12, .04)), f: T.c, d: 1 }];
    else o = [foot(.54, T), { p: sym('M0 .3 L.14 .3 Q.16 .46 .4 .6 L0 .6'), f: A }, { p: star(0, -.12, .42, .66, 12), f: T.gold }, crown(0, -.6, .7, T.gold), { p: oval(0, -.12, .4), f: T.sun }, { p: oval(-.13, -.16, .045).concat(oval(.13, -.16, .045)), f: side === 'w' ? '#6b3208' : '#ffe08a', d: 1 }, { p: path('M-.14 0 Q0 .12 .14 0'), s: side === 'w' ? '#6b3208' : '#ffe08a', w: .045, d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .46 : .56, o);
  }

  // 15) weather: a raindrop, a cloud horse, a mitre struck by lightning, an ice tower, a sun whose rays are the coronet,
  // and a storm under a rainbow with a lightning cross
  var SKY = { w: { a: ['#ffffff', '#f0f6fc', '#b5c9de'], b: '#ffc52e', c: '#3f9be8', foot: ['#ffffff', '#dbe8f4', '#9db6cf'], ink: '#21406a', gold: '#ffc52e', drop: ['#eafaff', '#a5dcff', '#5aa9e6'], sun: ['#fff8c8', '#ffe06a', '#ffb52e'] },
    b: { a: ['#5b6b82', '#354257', '#141b28'], b: '#ffd23e', c: '#7cc4ff', foot: ['#48566c', '#28323f', '#0f141d'], ink: '#ffe08a', gold: '#ffd23e', drop: ['#2f62a8', '#1a3a72', '#0a1a3a'], sun: ['#d8641e', '#9a3a12', '#4a1606'] } };
  function drawSky(ctx, type, side, x, y, u){
    var T = SKY[side], A = T.a, o, puff = function(list){ return { p: list.map(function(q){ return oval(q[0], q[1], q[2])[0]; }), f: A[1] }; };
    if (type === 'p') o = [{ p: oval(0, .72, .46, .09), f: T.c }, { p: sym('M0 -.5 Q.08 -.24 .26 .04 Q.42 .32 .34 .5 Q.24 .72 0 .72'), f: T.drop }, { p: path('M-.18 .22 Q-.24 .5 -.02 .58'), s: '#ffffff', w: .07, d: 1 }];
    else if (type === 'n') { var C = [[.24, .5, .28], [-.14, .54, .24], [.32, .2, .28], [.36, -.14, .28], [.24, -.42, .28], [-.04, -.4, .28], [-.32, -.26, .22], [-.56, -.1, .19], [.08, .1, .2]]; o = [{ p: path('M-.02 -.56 L.08 -1 L.3 -.6 Z'), f: A[1] }, puff(C), { p: oval(.5, .16, .13).concat(oval(.52, -.12, .13), oval(.42, -.42, .13), oval(.44, .46, .13)), f: A[2], d: 1 }, { p: oval(-.14, -.38, .065), f: T.ink, d: 1 }, { p: path('M-.68 -.04 Q-.58 .02 -.48 -.02'), s: T.ink, w: .035, d: 1 }, { p: box(-.4, .68, .82, .1), f: T.c }]; }
    else if (type === 'b') o = [foot(.44, T), { p: path('M.1 -.14 L-.24 .26 L-.04 .26 L-.18 .64 L.28 .12 L.06 .12 L.22 -.14 Z'), f: T.b }, mitre(0, -.02, 1.08, A, { ink: T.b === '#ffc52e' ? '#ff9d00' : T.b, gold: T.b }, T.c)];
    else if (type === 'r') o = [foot(.62, { a: T.drop }), walls(0, -.16, .58, .5, T.drop), { p: sym('M0 -.2 L.44 -.2 L.5 .6 L0 .6'), f: T.drop }, { p: [0, 1, 2].map(function(i){ var a = i * Math.PI / 3 + Math.PI / 2; return [[Math.cos(a) * .3, .22 + Math.sin(a) * .3], [-Math.cos(a) * .3, .22 - Math.sin(a) * .3]]; }), s: '#ffffff', w: .075, d: 1 }, { p: [0, 1, 2, 3, 4, 5].map(function(i){ var a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [[c * .28 - s * .08, .22 + s * .28 + c * .08], [c * .18, .22 + s * .18], [c * .28 + s * .08, .22 + s * .28 - c * .08]]; }), s: '#ffffff', w: .045, d: 1 }, { p: box(-.5, -.22, 1, .07), f: '#ffffff', d: 1 }];
    else if (type === 'q') { var ray = [-1.2, -.62, 0, .62, 1.2].map(function(a, i){ var l = i === 2 ? 1.02 : i % 2 ? .98 : .86, s = Math.sin(a), c = -Math.cos(a); return [[s * .3 - c * .13, .06 + c * .3 + s * .13], [s * l, .06 + c * l], [s * .3 + c * .13, .06 + c * .3 - s * .13]]; }); o = [{ p: ray, f: T.gold }, { p: [-1.2, -.62, 0, .62, 1.2].map(function(a, i){ var l = i === 2 ? 1.02 : i % 2 ? .98 : .86; return oval(Math.sin(a) * l, .06 - Math.cos(a) * l, .085)[0]; }), f: T.b }, { p: oval(0, .08, .42), f: T.sun }, { p: oval(-.14, .02, .045).concat(oval(.14, .02, .045)), f: side === 'w' ? '#7a4300' : '#ffe08a', d: 1 }, { p: path('M-.12 .16 Q0 .27 .12 .16'), s: side === 'w' ? '#7a4300' : '#ffe08a', w: .045, d: 1 }, puff([[-.38, .58, .2], [-.1, .52, .24], [.2, .54, .23], [.44, .6, .18]]), { p: box(-.44, .6, .9, .18), f: A[1] }, { p: box(-.4, .56, .8, .1), f: A[1], d: 1 }]; }
    else o = [crown(0, -.6, .8, T.gold), { p: sym('M0 -.66 Q.66 -.62 .66 .1 L0 .1'), f: '#e8434a' }, { p: sym('M0 -.52 Q.52 -.48 .52 .1 L0 .1'), f: '#ffc52e', d: 1 }, { p: sym('M0 -.38 Q.38 -.34 .38 .1 L0 .1'), f: '#3fae6a', d: 1 }, { p: sym('M0 -.24 Q.24 -.2 .24 .1 L0 .1'), f: '#3f7fe0', d: 1 }, puff([[-.52, .3, .2], [-.24, .14, .24], [.12, .1, .27], [.42, .24, .23], [.6, .42, .15], [-.62, .46, .14]]), { p: sym('M0 .2 L.4 .2 L.56 .5 L.34 .54 L.3 .78 L0 .78'), f: A[1], d: 0 }, { p: box(-.42, .7, .84, .08), f: T.foot }, { p: path('M.1 .2 L-.18 .46 L0 .46 L-.12 .72 L.22 .38 L.04 .38 L.18 .2 Z'), f: T.b, s: T.ink, w: .025, d: 1 }];
    put(ctx, x, y, u, T, type === 'p' ? .42 : .56, o);
  }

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
  // ================= one way to draw them all =================
  // The picture of a piece is drawn once per size and kept, so gradients, glass and glow cost nothing while you play.
  var sprites = {}, spriteN = 0, SPAN = 1.36, TALL = { p: .78, n: .93, b: 1.11, r: 1.08, q: 1.21, k: 1.24 }; // TALL: how high each stands above its centre; SPAN: how far a picture reaches from its centre, in hitbox radii
  // a hair smaller than drawn, so a king's cross on the back row stays on the board
  function stand(kit, ctx, type, side, x, y, u){ kit.art(ctx, type, side, x, y + .06 * u, u * .94); }
  // The Classic figures are rendered pictures (tools/art/render/pieces.py): two rows, White then Black, of p n b r q k. The drawn
  // figures stand in until the sheet is here, then 'c2-pieces' tells pages with a still board to draw it again.
  // Asked for at the first Classic piece, and not in Low graphics, where the drawn ones do.
  var sheet = null, asked = false;
  function getSheet(){
    if (asked || window.C2LITE || typeof Image !== 'function' || !/^http/.test(location.protocol)) return; asked = true;
    var im = new Image();
    im.onload = function(){ sheet = im; sprites = {}; spriteN = 0; if (typeof Event === 'function') window.dispatchEvent(new Event('c2-pieces')); };
    im.src = (window.C2V || String)('/art/pieces/classic.webp');
  }
  function sprite(kit, type, side, px){
    var key = kit.id + type + side + px, c = sprites[key];
    if (c) return c;
    if (spriteN > 400){ sprites = {}; spriteN = 0; }
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * SPAN * 2);
    var g = c.getContext('2d'); if (!g) return null;
    if (kit === classic) getSheet();
    if (sheet && kit === classic){
      var cell = sheet.width / 6;
      g.imageSmoothingQuality = 'high'; g.drawImage(sheet, 'pnbrqk'.indexOf(type) * cell, side === 'b' ? cell : 0, cell, cell, 0, 0, c.width, c.height);
    } else stand(kit, g, type, side, c.width / 2, c.height / 2, px);
    spriteN++; return sprites[key] = c;
  }
  var HAND = function(){ var E = typeof globalThis !== 'undefined' && globalThis.ChessTwoEngine; return E && E.PUCK_DRAW || .76; };
  // the hitbox: a faint see-through ring, dark under light so it shows on every board
  function ring(ctx, x, y, h, opts){
    var sel = opts.highlight, w = Math.max(1, h * .035);
    ctx.save();
    ctx.fillStyle = sel ? 'rgba(241,201,106,.16)' : 'rgba(255,255,255,.03)'; ctx.beginPath(); ctx.arc(x, y, h, 0, TAU); ctx.fill();
    ctx.lineWidth = w * 2; ctx.strokeStyle = 'rgba(10,16,28,.14)'; ctx.stroke();
    ctx.lineWidth = sel ? w * 2 : w; ctx.strokeStyle = sel ? '#f1c96a' : 'rgba(255,255,255,' + (opts.ready ? .34 : .16) + ')'; ctx.stroke();
    ctx.restore();
  }
  function figure(ctx, p, x, y, r, kitId, opts){
    var kit = this && this.art ? this : classic, side = p.side === 'b' ? 'b' : 'w', type = 'pnbrqk'.indexOf(p.type) < 0 ? 'p' : p.type, u = r / HAND();
    opts = opts || {};
    var hit = opts.hit === undefined ? (typeof p.alive === 'boolean' ? u : 0) : opts.hit;
    if (hit > 0) ring(ctx, x, y, hit, opts);
    var m = typeof document !== 'undefined' && ctx.getTransform ? ctx.getTransform() : null, k = m ? Math.hypot(m.a, m.b) : 0;
    // a figure stands taller than its hitbox: on the far row a crown would be cut off by the edge of the picture, so there it stands a little lower
    if (m && !m.b && m.d > 0){ var over = 1 - (y - TALL[type] * u) * m.d - m.f; if (over > 0 && y * m.d + m.f > 0) y += Math.min(over / m.d, .24 * u); }
    var px = Math.ceil(u * k / 4) * 4, c = m && px > 2 && px < 400 ? sprite(kit, type, side, px) : null;
    if (c) ctx.drawImage(c, x - u * SPAN, y - u * SPAN, u * SPAN * 2, u * SPAN * 2);
    else { ctx.save(); stand(kit, ctx, type, side, x, y, u); ctx.restore(); }
  }

  // what site/pieces3d.js needs to model a figure: its solid parts and outline colour, and its picture without outline
  var NOCTX = {}; ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'fill', 'stroke', 'fillRect', 'clip'].forEach(function(m){ NOCTX[m] = function(){}; });
  function solidParts(kitId, type, side){
    tap = { parts: [], ink: '#000' };
    try { (kitMap[kitId] || classic).art(NOCTX, type, side, 0, 0, 1); } catch (e) {}
    var o = tap; tap = null; o.parts = o.parts.filter(function(q){ return !q.d; }); return o;
  }
  function drawBare(ctx, type, side, x, y, u, kitId){ bare = true; try { (kitMap[kitId] || classic).art(ctx, type, side, x, y, u); } finally { bare = false; } }

  // ---- the catalog ----
  // Prices are in Coins, the in-game currency (see server/shop.js). Puzzle points do not buy kits.
  var classic = {
    id: 'classic',
    name: 'Classic Brass',
    price: 0,
    art: drawClassic, drawKitPiece: figure
  };
  var neon_grid = {
    id: 'neon_grid',
    name: 'Neon Grid',
    price: 300,
    art: drawNeon, drawKitPiece: figure
  };
  var stained_glass = {
    id: 'stained_glass',
    name: 'Stained Glass',
    price: 450,
    art: drawGlass, drawKitPiece: figure
  };
  var clockwork = {
    id: 'clockwork',
    name: 'Clockwork',
    price: 600,
    art: drawClock, drawKitPiece: figure
  };
  var biolume = {
    id: 'biolume',
    name: 'Biolume',
    price: 800,
    art: drawBio, drawKitPiece: figure
  };
  var origami = {
    id: 'origami',
    name: 'Origami',
    price: 1000,
    art: drawPaper, drawKitPiece: figure
  };
  var dinosaurs = {
    id: 'dinosaurs',
    name: 'Dinosaurs',
    price: 500,
    dinos: { p: 'Compsognathus', n: 'Velociraptor', b: 'Pachycephalosaurus', r: 'Ankylosaurus', q: 'Spinosaurus', k: 'Tyrannosaurus rex' },
    shape3d: 'dino', solid3d: true,
    palette3d: { w: ['#d9c9a0', '#fff6dc', '#8a6a3a'], b: ['#3f8a4a', '#c8f0a0', '#1f4a26'], solid: 0.9, scan: 0, fr: 1.6, edge: 0.12, seg: 12 },
    art: drawRex, drawKitPiece: figure
  };
  var arctic = {
    id: 'arctic',
    name: 'Arctic',
    price: 550,
    animals: { p: 'Penguin', n: 'Arctic fox', b: 'Snowy owl', r: 'Seal', q: 'Orca', k: 'Polar bear' },
    shape3d: 'arctic', solid3d: true,
    palette3d: { w: ['#f4fbff', '#ffffff', '#b9d6ea'], b: ['#2c4a6e', '#9cc4e4', '#14243a'], solid: 1, scan: 0, fr: 2, edge: 0.05, seg: 12 },
    art: drawIce, drawKitPiece: figure
  };
  var grove = {
    id: 'grove',
    name: 'Grove',
    price: 500,
    shape3d: 'grove', solid3d: true,
    palette3d: { w: ['#e2c28e', '#fff0d0', '#a8804c'], b: ['#5a3a22', '#b08058', '#2e1c10'], solid: 1, scan: 0, fr: 2, edge: 0.04, seg: 14 },
    art: drawGrove, drawKitPiece: figure
  };

  var kits = [classic, neon_grid, stained_glass, clockwork, biolume, origami, dinosaurs, arctic, grove];
  var kitMap = {};
  for (var i = 0; i < kits.length; i++) kitMap[kits[i].id] = kits[i];

  // ---- the factory's kits (content/kits, bundled in site/content-pack.js) ----
  // The six here have figures of their own above. A new factory kit works before it has
  // one: its small drawing stands on its side's base under the top of its chess piece, in 2D and in 3D.
  var FACTORY = { cafe: drawCafe, candy: drawCandy, orchestra: drawOrch, pirates: drawPir, space: drawSpace, weather: drawSky };
  function plain(by){
    return function(ctx, type, side, x, y, u){
      var T = CLASSIC[side], f = { a: T.body, foot: T.body, ink: T.ink, gold: T.trim }, w = { p: .44, n: .5, b: .46, r: .6, q: .56, k: .6 }[type], o = [foot(w, f)];
      if (type === 'p') o.push({ p: oval(0, -.5, .2), f: T.body });
      if (type === 'n') o.push({ p: path('M-.3 -.34 L-.22 -.86 L0 -.42 Z').concat(path('M.02 -.42 L.24 -.86 L.32 -.34 Z')), f: T.body });
      if (type === 'b') o = o.concat(mitre(0, -.36, .8, T.body, f));
      if (type === 'r') o.push(walls(0, -.3, .52, .42, T.body));
      if (type === 'q') o = o.concat(coronet(0, -.44, .92, T.trim));
      if (type === 'k') o = o.concat(crown(0, -.46, .84, T.trim));
      put(ctx, x, y, u, f, .58, o);
      ctx.save(); try { (by[type] || by.p).draw(ctx, x, y + .12 * u, u * .5, side); } catch (e) {} ctx.restore();
    };
  }
  function contentKit(art, meta){
    var by = {};
    art.pieces.forEach(function(p){ by[p.moves_like] = p; });
    var own = FACTORY[art.id];
    return { id: art.id, name: meta.name, price: meta.price, factory: true,
      pieceNames: { p: by.p.name, n: by.n.name, b: by.b.name, r: by.r.name, q: by.q.name, k: by.k.name },
      palette3d: { w: ['#f2eee2', '#fff8e8', '#cfc6ae'], b: ['#3a332c', '#a08a6a', '#1c1814'], solid: 1, scan: 0, fr: 2.2, edge: 0.06 },
      solid3d: true,
      art: own || plain(by), drawKitPiece: figure };
  }
  function adopt(pack){
    if (!pack || !pack.kitArt || !pack.kits) return;
    pack.kitArt.forEach(function(a){
      if (kitMap[a.id] || !pack.kits[a.id] || !a.pieces || a.pieces.length !== 6) return;
      var k = contentKit(a, pack.kits[a.id]); kits.push(k); kitMap[k.id] = k;
    });
  }
  (function(){
    var R = typeof globalThis !== 'undefined' ? globalThis : this;
    if (typeof module === 'object' && module.exports && typeof require === 'function'){ try { adopt(require('./content-pack.js')); } catch (e) {} }
    else if (R.SquarelessContent) adopt(R.SquarelessContent);
    else (R.SquarelessContentHooks = R.SquarelessContentHooks || []).push(function(p){ adopt(p); if (R.ChessTwoKitsAdopted) R.ChessTwoKitsAdopted(); });
  })();

  // for a page that draws plain discs because kits.js did not load; the figures here carry their own sizes
  var SIZE = { p: .82, n: .92, b: .92, r: .96, q: 1, k: 1 };
  function drawKitPiece(ctx, p, x, y, r, kitId, opts){ (kitMap[kitId] || classic).drawKitPiece(ctx, p, x, y, r, kitId, opts); }

  // a plain dinosaur silhouette, facing right: for intros and the shop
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

  return { kits: kits, kitMap: kitMap, drawKitPiece: drawKitPiece, drawDino: drawDino, adopt: adopt, SIZE: SIZE, solidParts: solidParts, drawBare: drawBare };
});
