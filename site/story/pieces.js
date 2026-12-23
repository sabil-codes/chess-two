// site/story/pieces.js: chess sets through history, turned and carved in code, and the boards they stood on.
// window.SqPieces.make(K) -> { set(style, opts) -> group (a laid board with pieces, about .5 across), piece(style, type, side), STYLES }
// Styles follow what the story's sources describe (content/story/SOURCES.md); shapes are simplified.
;(function(root){
  'use strict';
  function make(K){
    var T = K.T, TAU = K.TAU, cache = {};
    // colours: [light side, dark side], board drawer, piece family
    var STYLES = {
      india: { c: ['#efe0bf', '#8f2f22'], board: 'ashtapada', fam: 'figure' }, persia: { c: ['#c7302b', '#1f9a63'], board: 'cloth-lines', fam: 'figure', clear: 1 },
      shatranj: { c: ['#efe6d2', '#24513f'], board: 'cloth-lines', fam: 'abstract' }, senterej: { c: ['#efe4cc', '#a83226'], board: 'red-cloth', fam: 'cone' },
      xiangqi: { c: ['#c98d3a', '#8f3a22'], board: 'points', fam: 'disc' }, shogi: { c: ['#dfc08a', '#d3ae72'], board: 'nine', fam: 'wedge' },
      medieval: { c: ['#f0e6cf', '#a3261f'], board: 'red-white', fam: 'abstract' }, lewis: { c: ['#ead9b4', '#9a2f22'], board: 'plain-check', fam: 'lewis' }, alfonso: { c: ['#f2ead8', '#2b2320'], board: 'alfonso', fam: 'abstract' },
      newchess: { c: ['#2f9a5a', '#c0302a'], board: 'check', fam: 'gothic' }, early: { c: ['#ead6a8', '#5a2f1c'], board: 'check', fam: 'gothic' },
      regence: { c: ['#ecdcb6', '#3a2218'], board: 'check', fam: 'regence' }, turk: { c: ['#f3ecdc', '#b0302a'], board: 'check', fam: 'regence' },
      staunton: { c: ['#ecd3a0', '#2a1812'], board: 'walnut', fam: 'staunton' }, soviet: { c: ['#e3b978', '#1f1a18'], board: 'walnut', fam: 'staunton', thin: 1 }, modern: { c: ['#f3efe6', '#22262c'], board: 'green', fam: 'staunton' },
      digital: { c: ['#9fe8ff', '#7a5cff'], board: 'light', fam: 'staunton', glow: 1 }, squareless: { c: ['#f2eee2', '#2a2521'], board: 'felt', fam: 'puck' }, small: { c: ['#ecd3a0', '#2a1812'], board: 'six', fam: 'staunton' }
    };
    function mat(st, side){ var S = STYLES[st], c = S.c[side === 'b' ? 1 : 0]; return S.glow ? K.mat(c, { rough: .25, clear: .8, glow: c, gi: .55 }) : S.fam === 'disc' ? K.mat(c, { metal: .8, rough: .38 }) : K.mat(c, { rough: S.clear ? .15 : .42, clear: S.clear || .45, bump: /ead|dfc|ecd|e3b/.test(c) ? 'wood' : null, env: .8 }); }
    var H = { p: .034, n: .05, b: .054, r: .044, q: .066, k: .074 };
    var base = function(r, h){ return [[r, 0], [r, h * .06], [r * .82, h * .1], [r * .86, h * .14], [r * .5, h * .24]]; };
    function horse(m, h, r){ // a horse's head in profile, cut from a thick board
      var s = new T.Shape(), k = h; s.moveTo(-.26 * k, 0); s.quadraticCurveTo(-.34 * k, .38 * k, -.12 * k, .66 * k); s.lineTo(-.16 * k, .84 * k); s.lineTo(-.03 * k, .74 * k); s.quadraticCurveTo(.16 * k, .72 * k, .36 * k, .42 * k); s.quadraticCurveTo(.4 * k, .32 * k, .28 * k, .3 * k); s.quadraticCurveTo(.14 * k, .38 * k, .06 * k, .38 * k); s.quadraticCurveTo(.24 * k, .2 * k, .24 * k, 0);
      var g = new T.ExtrudeGeometry(s, { depth: .22 * k, bevelEnabled: true, bevelSize: .05 * k, bevelThickness: .09 * k, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -.11 * k); return K.put(new T.Mesh(g, m), 0, r, 0); }
    function piece(st, type, side){
      var S = STYLES[st], m = mat(st, side), h = H[type] * (S.fam === 'gothic' ? 1.12 : 1), r = .0205 + (type === 'p' ? -.003 : type === 'k' || type === 'q' ? .003 : 0), g = K.grp(), f = S.fam, i;
      var turn = function(p, x, y, z){ g.add(K.turn(p, m, x, y, z, 18, 26)); };
      if (f === 'disc'){ g.add(K.cyl(.022, .022, .011, m, 0, .0055, 0, 24), K.tor(.017, .0014, K.mat('#5a3512', { metal: .5, rough: .6 }), 0, .0112, 0)); g.children[1].rotation.x = Math.PI / 2; g.add(K.box(.013, .001, .0024, g.children[1].material, 0, .0113, -.004), K.box(.0024, .001, .018, g.children[1].material, 0, .0113, 0), K.box(.017, .001, .0024, g.children[1].material, 0, .0113, .006)); }
      else if (f === 'wedge'){ var s = new T.Shape(), w = type === 'p' ? .016 : .021; s.moveTo(-w, -w * 1.1); s.lineTo(w, -w * 1.1); s.lineTo(w * .82, w * .7); s.lineTo(0, w * 1.25); s.lineTo(-w * .82, w * .7); var wd = K.ext(s, .008, m, 0, .001, 0, .001); wd.rotation.x = -Math.PI / 2; g.add(wd); var ink = K.mat('#1a120c', { rough: 1 }); g.add(K.box(w * .9, .0006, .0022, ink, 0, .0108, -.004), K.box(.0022, .0006, w * 1.1, ink, 0, .0108, .002), K.box(w * .7, .0006, .0022, ink, 0, .0108, .008)); if (side === 'b') g.rotation.y = Math.PI; }
      else if (f === 'puck'){ g.add(K.cyl(.024, .025, .014, m, 0, .007, 0, 32), K.tor(.02, .0018, K.gold(), 0, .0142, 0)); g.children[1].rotation.x = Math.PI / 2; var q = piece('staunton', type, side); q.scale.setScalar(.55); q.position.y = .014; g.add(q); }
      else if (f === 'cone'){ turn([[r, 0], [r * .95, h * .3], [r * .8, h * .45], [r * .3, h * .55], [r * .75, h * .68], [r * .35, h * .92], [.0005, h * 1.05]]); if (type !== 'p') g.add(K.sph(.005, m, r * .75, h * .7, 0, 8), K.sph(.005, m, -r * .75, h * .7, 0, 8)); }
      else if (f === 'abstract'){ // the plain style of the Islamic world and early Europe: a throne, two bumps, a wedge
        if (type === 'k' || type === 'q') { turn([[r, 0], [r * 1.02, h * .35], [r * .8, h * .62], [r * .72, h * .78], [r * .3, h * .86], [.0005, h * .88]]); g.add(K.sph(r * (type === 'k' ? .42 : .34), m, 0, h * .9, r * .2, 10)); }
        else if (type === 'r'){ turn([[r, 0], [r, h * .5], [r * .92, h * .7], [r * .5, h * .74], [.0005, h * .74]]); g.add(K.box(r * .55, h * .4, r * 1.3, m, -r * .5, h * .82, 0), K.box(r * .55, h * .4, r * 1.3, m, r * .5, h * .82, 0)); g.children[1].rotation.z = .3; g.children[2].rotation.z = -.3; }
        else { turn([[r, 0], [r * .98, h * .35], [r * .7, h * .7], [r * .3, h * .86], [.0005, h * .9]]); if (type === 'b') g.add(K.sph(.0062, m, -.007, h * .78, .011, 8), K.sph(.0062, m, .007, h * .78, .011, 8)); if (type === 'n') g.add(K.cone(.007, .02, m, 0, h * .74, .013, 8)); if (type === 'n') g.children[1].rotation.x = 1.2; } }
      else if (f === 'figure' || f === 'lewis'){
        if (type === 'p') turn(f === 'lewis' ? [[r * .9, 0], [r * .85, h * .3], [r * .7, h * .75], [r * .3, h * .98], [.0005, h]] : [[r * .9, 0], [r * .6, h * .35], [r * .7, h * .55], [r * .3, h * .66], [r * .48, h * .85], [.0005, h * 1.05]]);
        else if (type === 'n'){ g.add(K.cyl(r * .95, r, .006, m, 0, .003, 0), horse(m, h * .95, .005)); }
        else if (type === 'b' && f === 'figure'){ // the elephant
          g.add(K.cyl(r, r, .005, m, 0, .0025, 0), K.sph(r * .82, m, 0, h * .42, 0, 14), K.sph(r * .5, m, r * .8, h * .55, 0, 12)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(p){ g.add(K.cyl(.005, .0055, h * .34, m, p[0] * r * .45, h * .18, p[1] * r * .4, 8)); }); var tr = K.tor(.011, .0032, m, r * 1.02, h * .4, 0, 2.6); tr.rotation.z = -.5; g.add(tr, K.box(r * .9, .008, r * .9, K.gold(), -r * .05, h * .78, 0)); }
        else if (type === 'r'){ if (f === 'lewis'){ turn([[r, 0], [r * .92, h * .55], [r * .6, h * .72], [.0005, h * .75]]); g.add(K.sph(.0105, m, 0, h * .86, 0, 12), K.cone(.0115, .016, m, 0, h * 1.06, 0, 12)); var sh = K.sph(.017, K.mat(side === 'w' ? '#d8c294' : '#7c241b', { rough: .5 }), 0, h * .5, .012, 14); sh.scale.set(.8, 1.25, .35); g.add(sh); } else g.add(K.box(r * 1.5, h * .4, r * 1.6, m, 0, h * .42, 0), K.cyl(r * .55, r * .55, .005, m, r * .6, h * .22, r * .85, 14), K.cyl(r * .55, r * .55, .005, m, -r * .6, h * .22, r * .85, 14), K.cone(r * .9, h * .5, m, 0, h * .86, 0, 10)); if (f === 'figure'){ g.children[1].rotation.x = g.children[2].rotation.x = Math.PI / 2; } }
        else { turn([[r, 0], [r * .95, h * .4], [r * .7, h * .6], [r * .35, h * .68], [.0005, h * .7]]); g.add(K.sph(.0105, m, 0, h * .78, 0, 12)); if (type === 'b') g.add(K.cone(.0105, .02, m, 0, h * .98, 0, 4)); else for (i = 0; i < 5; i++){ var a = i / 5 * TAU; g.add(K.cone(.0035, .009, type === 'k' ? K.gold() : m, Math.cos(a) * .0085, h * .92, Math.sin(a) * .0085, 4)); } }
      }
      else { // gothic, regence, staunton: turned pieces
        var fine = f !== 'staunton', n = S.thin ? .88 : 1, R0 = r * n;
        var b0 = fine ? [[R0, 0], [R0 * .95, h * .05], [R0 * .5, h * .12], [R0 * .28, h * .22]] : base(R0, h);
        if (type === 'p') turn(b0.concat([[R0 * .32, h * .5], [R0 * .6, h * .6], [R0 * .3, h * .66], [R0 * .56, h * .82], [R0 * .36, h * .96], [.0005, h]]));
        else if (type === 'n'){ turn(b0.concat([[R0 * .55, h * .3], [.0005, h * .32]])); g.add(horse(m, h * .78, h * .22)); }
        else if (type === 'r'){ turn(b0.concat([[R0 * .45, h * .62], [R0 * .72, h * .7], [R0 * .74, h * .92], [R0 * .5, h * .92], [R0 * .48, h * .84], [.0005, h * .84]])); for (i = 0; i < 6; i++){ var q2 = i / 6 * TAU; g.add(K.box(.0062, .0062, .005, m, Math.cos(q2) * R0 * .62, h * .97, Math.sin(q2) * R0 * .62)); } }
        else if (type === 'b') turn(b0.concat([[R0 * .3, h * .55], [R0 * .55, h * .62], [R0 * .3, h * .66], [R0 * .5, h * .8], [R0 * .2, h * .93], [R0 * .22, h * .97], [.0005, h]]));
        else { turn(b0.concat([[R0 * .3, h * .58], [R0 * .62, h * .66], [R0 * .34, h * .7], [R0 * .6, h * .9], [R0 * .45, h * .92], [.0005, h * .94]])); if (type === 'q'){ for (i = 0; i < 8; i++){ var q3 = i / 8 * TAU; g.add(K.sph(.0028, m, Math.cos(q3) * R0 * .56, h * .93, Math.sin(q3) * R0 * .56, 6)); } g.add(K.sph(.004, m, 0, h * .97, 0, 8)); } else g.add(K.box(.0036, .015, .0036, m, 0, h * 1.02, 0), K.box(.011, .0036, .0036, m, 0, h * 1.035, 0)); }
      }
      return g;
    }
    // ---- boards ----
    function boardTex(kind){ return K.canvasTex('board-' + kind, K.low ? 512 : 1024, K.low ? 512 : 1024, function(x, w, h, r){
      var s = w / 8, i, j, sq = function(a, b){ for (i = 0; i < 8; i++) for (j = 0; j < 8; j++){ x.fillStyle = (i + j) % 2 ? b : a; x.fillRect(i * s, j * s, s, s); } }, grid = function(n, c, lw){ x.strokeStyle = c; x.lineWidth = lw; for (var k = 0; k <= n; k++){ x.beginPath(); x.moveTo(k * w / n, 0); x.lineTo(k * w / n, h); x.moveTo(0, k * h / n); x.lineTo(w, k * h / n); x.stroke(); } };
      if (kind === 'ashtapada'){ x.fillStyle = '#d6b07a'; x.fillRect(0, 0, w, h); grid(8, '#5a2f1c', 4); x.lineWidth = 3; [[0, 0], [7, 0], [0, 7], [7, 7], [3, 0], [4, 0], [3, 7], [4, 7], [0, 3], [0, 4], [7, 3], [7, 4], [3, 3], [4, 3], [3, 4], [4, 4]].forEach(function(p){ x.beginPath(); x.moveTo(p[0] * s + 12, p[1] * s + 12); x.lineTo(p[0] * s + s - 12, p[1] * s + s - 12); x.moveTo(p[0] * s + s - 12, p[1] * s + 12); x.lineTo(p[0] * s + 12, p[1] * s + s - 12); x.stroke(); }); }
      else if (kind === 'cloth-lines'){ x.fillStyle = '#e4cfa0'; x.fillRect(0, 0, w, h); grid(8, '#7c2a1e', 5); }
      else if (kind === 'red-cloth'){ x.fillStyle = '#a3241f'; x.fillRect(0, 0, w, h); grid(8, '#1d2a55', 9); }
      else if (kind === 'points'){ x.fillStyle = '#d9bb84'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a2214'; x.lineWidth = 3.5; var m = 26, cw = (w - 2 * m) / 8, ch = (h - 2 * m) / 9; for (i = 0; i < 10; i++){ x.beginPath(); x.moveTo(m, m + i * ch); x.lineTo(w - m, m + i * ch); x.stroke(); } for (i = 0; i < 9; i++){ x.beginPath(); if (i === 0 || i === 8){ x.moveTo(m + i * cw, m); x.lineTo(m + i * cw, h - m); } else { x.moveTo(m + i * cw, m); x.lineTo(m + i * cw, m + 4 * ch); x.moveTo(m + i * cw, m + 5 * ch); x.lineTo(m + i * cw, h - m); } x.stroke(); } [[0, 2], [7, 9]].forEach(function(p){ x.beginPath(); x.moveTo(m + 3 * cw, m + p[0] * ch); x.lineTo(m + 5 * cw, m + p[1] * ch); x.moveTo(m + 5 * cw, m + p[0] * ch); x.lineTo(m + 3 * cw, m + p[1] * ch); x.stroke(); }); x.fillStyle = 'rgba(70,120,150,.25)'; x.fillRect(m, m + 4 * ch, w - 2 * m, ch); }
      else if (kind === 'nine'){ x.fillStyle = '#dcb673'; x.fillRect(0, 0, w, h); grid(9, '#2a1a0e', 3); }
      else if (kind === 'six'){ s = w / 6; for (i = 0; i < 6; i++) for (j = 0; j < 6; j++){ x.fillStyle = (i + j) % 2 ? '#6b4a34' : '#e6d3a8'; x.fillRect(i * s, j * s, s, s); } }
      else if (kind === 'red-white') sq('#f0e6d2', '#b1352a'); else if (kind === 'alfonso') sq('#f0e2c0', '#3a2a22'); else if (kind === 'plain-check') sq('#cbb084', '#7a5236'); else if (kind === 'green') sq('#f0eedd', '#6c8f58');
      else if (kind === 'light'){ x.fillStyle = '#071021'; x.fillRect(0, 0, w, h); grid(8, '#3fd0ff', 3); }
      else if (kind === 'felt'){ var g = x.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .75); g.addColorStop(0, '#3a5675'); g.addColorStop(1, '#1d2b40'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
      else sq('#e7cf9c', '#6e4227');
      for (i = 0; i < 1500; i++){ x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '255,255,255') + ',' + r() * .05 + ')'; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
      // inlaid wood: each square cut with its own grain, a fine dark line between squares; cloth and light boards keep their own look
      if (!/cloth|light|felt/.test(kind)){ var d = x.getImageData(0, 0, w, h), q = d.data, n = K.fbm(31, 2, 4), f = K.fbm(37, 32, 2), sn = kind === 'six' ? 6 : 8, cs = w / sn;
        for (j = 0; j < h; j++) for (i = 0; i < w; i++){ var cx = i / cs | 0, cy = j / cs | 0, alt = (cx + cy) % 2, u = i / w, v = j / h, t = (alt ? u : v) * 70 + n(alt ? v : u, (alt ? u : v) * .5 + cx * .13) * 5 + cx * 1.7 + cy * 2.3, ring = Math.abs(t % 1 - .5) * 2, ex = Math.min(i % cs, cs - i % cs, j % cs, cs - j % cs), m = (.88 + .14 * ring * ring + .06 * (f(u, v) - .5)) * (ex < 1.2 ? .62 : 1), o = (j * w + i) * 4; q[o] *= m; q[o + 1] *= m; q[o + 2] *= m; }
        x.putImageData(d, 0, 0); } K.age(x, w, h, .08, 41); }, { clamp: 1 }); }
    var BACK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    // a set laid out on its board. o.moves: a few moves already played. userData.at(file 0-7, rank 0-7 from White) -> piece
    function set(st, o){
      o = o || {}; var S = STYLES[st] || STYLES.staunton, g = K.grp(), B = .44, s = B / 8, glow = S.glow, by = .022;
      g.add(K.box(B + .05, .02, B + .05, S.board === 'red-cloth' || S.board === 'cloth-lines' ? K.mat('#7c2a1e', { rough: .95, bump: 'cloth' }) : S.board === 'felt' ? K.gold('#b98a35') : K.wood(S.board === 'light' ? '#0b1424' : '#3a2114'), 0, .01, 0));
      var tm = K.mat('', { map: boardTex(S.board), rough: /cloth/.test(S.board) ? .95 : .5, clear: /cloth|felt/.test(S.board) ? 0 : .22, glow: glow ? '#ffffff' : null, gmap: glow, gi: .9 }), top = K.pln(B, B, tm, 0, by, 0, true); g.add(top);
      if (!/cloth|felt|light/.test(S.board)){ var il = K.wood('#d9b98a', { clear: .5 }); [[0, B / 2 + .006, B + .02, .006], [0, -B / 2 - .006, B + .02, .006], [B / 2 + .006, 0, .006, B + .02], [-B / 2 - .006, 0, .006, B + .02]].forEach(function(q){ g.add(K.box(q[2], .002, q[3], il, q[0], by + .0005, q[1])); }); } // a light inlaid line round the squares
      var map = {}, put = function(t, side, f, rk){ var p = piece(st, t, side); p.position.set((f - 3.5) * s, by, (3.5 - rk) * s); p.userData = { t: t, side: side, f: f, r: rk }; if (S.fam !== 'wedge') p.rotation.y = (side === 'w' ? Math.PI / 2 : -Math.PI / 2); p.add(K.blob(s * .95, s * .95, .5, .0012)); g.add(p); map[f + ',' + rk] = p; return p; };
      var lay = o.lay || (S.fam === 'wedge' ? { r: 1 } : null);
      for (var i = 0; i < 8; i++){ var bt = BACK[i]; if (o.noQueen && bt === 'q') bt = 'b'; put(bt, 'w', i, 0); put('p', 'w', i, S.fam === 'disc' ? 2 : 1); put(bt, 'b', i, 7); put('p', 'b', i, S.fam === 'disc' ? 5 : 6); }
      g.userData = { by: by, s: s, at: function(f, r){ return map[f + ',' + r]; }, xyz: function(f, r){ return new T.Vector3((f - 3.5) * s, by, (3.5 - r) * s); },
        // move a piece in t seconds; returns a function(k 0..1) to drive it
        move: function(f0, r0, f1, r1, hop){ var p = map[f0 + ',' + r0]; if (!p) return function(){}; var v = map[f1 + ',' + r1], a = p.position.clone(), b = this.xyz(f1, r1); delete map[f0 + ',' + r0]; map[f1 + ',' + r1] = p; return function(k){ var e = k * k * (3 - 2 * k); p.position.lerpVectors(a, b, e); p.position.y = a.y + Math.sin(Math.PI * e) * (hop || .012); if (v && v !== p){ v.visible = e < .92; if (e > .75) v.position.y = by - (e - .75) * .1; } }; } };
      (o.moves || []).forEach(function(m){ g.userData.move(m[0], m[1], m[2], m[3])(1); });
      return g;
    }
    return { STYLES: STYLES, piece: piece, set: set, boardTex: boardTex };
  }
  root.SqPieces = { make: make };
})(typeof window !== 'undefined' ? window : globalThis);
