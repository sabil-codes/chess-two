// site/board-design.js: boards that players design themselves (site/board-designer.html, server/board-designs.js).
// A design is a small plain object of colours and choices from fixed lists; theme() turns it into a board theme in the
// same shape as site/boards.js, so the game page, the 3D slab (b3) and the Shop preview draw it like any other board.
// It only changes how the field looks: nothing here touches the rules, the pieces or where they stand.
// UMD: window.SquarelessBoardDesign / module.exports (the server checks every saved design with the same clean() and checks()).
//   clean(spec)        a safe design from anything (unknown fields dropped, colours #rrggbb, choices from the lists)
//   checks(spec)       readability: [{level:'stop'|'note', key, text}]; the server refuses to save a 'stop'
//   theme(spec, id)    {id, name, felt, felt2, chalk, blurb, b3, decor, design:true}
//   fromBoard(B)       a design that starts from a board theme's colours (its decor is its own and is not copied)
//   need(id, L, done)  on the game page: fetch the player's own design once and put it in L.map[id], then done()
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory(root);
  else root.SquarelessBoardDesign = factory(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root){
  'use strict';
  var TAU = Math.PI * 2, MAX = 6, PREFIX = 'design-';
  var hh = function(a, b){ var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

  // the choices, in the order the designer shows them
  var PATTERNS = [
    { id: 'none', name: 'Plain' }, { id: 'grain', name: 'Wood grain' }, { id: 'stripes', name: 'Mown stripes' },
    { id: 'gingham', name: 'Gingham' }, { id: 'rings', name: 'Rings' }, { id: 'rays', name: 'Rays' },
    { id: 'speckle', name: 'Speckle' }, { id: 'cracks', name: 'Cracks' }, { id: 'waves', name: 'Waves' }
  ];
  var FRAMES = [
    { id: 'none', name: 'None' }, { id: 'line', name: 'Fine line' }, { id: 'double', name: 'Double line' },
    { id: 'studs', name: 'Studs' }, { id: 'band', name: 'Band' }
  ];
  var CORNERS = [
    { id: 'none', name: 'None' }, { id: 'leaves', name: 'Leaves' }, { id: 'stars', name: 'Stars' },
    { id: 'gems', name: 'Gems' }, { id: 'drifts', name: 'Drifts' }
  ];
  // Midnight Felt, the board everyone starts with, and the 3D slab's own colours (site/board3d.js)
  var DEFAULT = {
    name: 'My board', felt: '#3a5675', felt2: '#1d2b40', chalk: '#f0ecdc',
    pattern: 'none', patternColor: '#ffffff', patternStrength: 0.5,
    frame: 'none', frameColor: '#d4a640', corners: 'none', cornerColor: '#d4a640',
    glow: '#29a085', rim: '#f2c25c', slab: '#031111'
  };
  var COLOURS = ['felt', 'felt2', 'chalk', 'patternColor', 'frameColor', 'cornerColor', 'glow', 'rim', 'slab'];
  var ivory = '#f2eee2', ebony = '#2a2521'; // the plain set's pieces (chess-two/index.html C)

  var ids = function(list){ return list.map(function(x){ return x.id; }); };
  var hex = function(v, d){ return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : d; };
  function name(v){
    var s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim() : '';
    return Array.from(s).slice(0, 24).join('') || DEFAULT.name;
  }
  function clean(spec){
    var s = spec && typeof spec === 'object' ? spec : {}, out = {};
    out.name = name(s.name);
    COLOURS.forEach(function(k){ out[k] = hex(s[k], DEFAULT[k]); });
    out.pattern = ids(PATTERNS).indexOf(s.pattern) >= 0 ? s.pattern : 'none';
    out.frame = ids(FRAMES).indexOf(s.frame) >= 0 ? s.frame : 'none';
    out.corners = ids(CORNERS).indexOf(s.corners) >= 0 ? s.corners : 'none';
    var k = Number(s.patternStrength);
    out.patternStrength = isFinite(k) ? Math.round(Math.max(0, Math.min(1, k)) * 100) / 100 : DEFAULT.patternStrength;
    return out;
  }

  // ---- colour sums: the readability checks use the WCAG contrast ratio ----
  function rgb(h){ var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lum(h){
    var c = rgb(h).map(function(v){ v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b){ var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(a, b, t){ var p = rgb(a), q = rgb(b); return '#' + p.map(function(v, i){ return ('0' + Math.round(v + (q[i] - v) * t).toString(16)).slice(-2); }).join(''); }
  var rgba = function(h, a){ var c = rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };

  // The lines are what you aim by: aim lines, the faint grid, coordinates and calls are all drawn in the line colour
  // at low strength, so it has to stand clear of both field colours. Every board in site/boards.js passes LINE_MIN
  // (Grove, the faintest, is about 2.2); below LINE_FAINT the designer says the lines will be faint.
  var LINE_MIN = 2, LINE_FAINT = 3, PIECE_MIN = 1.25;
  function checks(spec){
    var s = clean(spec), out = [], low = Math.min(contrast(s.chalk, s.felt), contrast(s.chalk, s.felt2));
    if (low < LINE_MIN) out.push({ level: 'stop', key: 'lines', text: 'The lines would be hard to see on this field, and you aim by them. Pick a lighter or darker line colour.' });
    else if (low < LINE_FAINT) out.push({ level: 'note', key: 'lines', text: 'The lines will be faint on this field. A lighter or darker line colour makes aiming easier.' });
    var mid = mix(s.felt, s.felt2, 0.5);
    if (contrast(ivory, mid) < PIECE_MIN) out.push({ level: 'note', key: 'white', text: 'White pieces will look pale on a field this light. Their dark outline still shows them.' });
    if (contrast(ebony, mid) < PIECE_MIN) out.push({ level: 'note', key: 'black', text: 'Black pieces will look faint on a field this dark. Their bright outline still shows them.' });
    if (s.pattern !== 'none' && s.patternStrength > 0.7 && contrast(s.patternColor, mid) > 3) out.push({ level: 'note', key: 'pattern', text: 'A strong pattern can make the aim lines harder to follow.' });
    return out;
  }

  // ---- the decor: drawn once over the field and kept as a picture by the page, so it stays still and light ----
  function corner(ctx, U, S, kind, col){
    for (var c = 0; c < 4; c++){
      var cx = c % 2 ? S : 0, cy = c > 1 ? S : 0, dx = c % 2 ? -1 : 1, dy = c > 1 ? -1 : 1, i, x, y, r;
      ctx.fillStyle = col; ctx.strokeStyle = col;
      if (kind === 'leaves') for (i = 0; i < 7; i++){
        x = cx + dx * U * (.2 + hh(c, i) * 1.3); y = cy + dy * U * (.15 + hh(i, c) * 1.0);
        ctx.globalAlpha = .55 + .35 * hh(c + 3, i); ctx.beginPath(); ctx.ellipse(x, y, U * (.16 + .08 * hh(c + 1, i)), U * .07, hh(i, c + 2) * 3, 0, TAU); ctx.fill();
      } else if (kind === 'stars') for (i = 0; i < 6; i++){
        x = cx + dx * U * (.25 + hh(c, i + 9) * 1.2); y = cy + dy * U * (.25 + hh(i + 9, c) * 1.0); r = U * (.05 + .07 * hh(c, i));
        ctx.globalAlpha = .5 + .4 * hh(i, c + 5); ctx.beginPath();
        for (var k = 0; k < 10; k++){ var a = k * TAU / 10 - Math.PI / 2, q = k % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        ctx.closePath(); ctx.fill();
      } else if (kind === 'gems') for (i = 0; i < 3; i++){
        x = cx + dx * U * (.32 + i * .34); y = cy + dy * U * (.32 + (i % 2) * .22); r = U * (.1 - i * .015);
        ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .8, y); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = .35; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .4, y - r * .2); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = col;
      } else if (kind === 'drifts') for (i = 0; i < 5; i++){
        ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(cx + dx * U * i * .35, cy + dy * U * (.45 - i * .08), U * (.5 - i * .08), 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  function frame(ctx, U, S, kind, col){
    var i, e;
    if (kind === 'line'){ ctx.strokeStyle = rgba(col, .55); ctx.lineWidth = Math.max(1, U * .03); ctx.strokeRect(U * .12, U * .12, S - U * .24, S - U * .24); }
    else if (kind === 'double'){ ctx.lineWidth = Math.max(1, U * .035); ctx.strokeStyle = rgba(col, .55); ctx.strokeRect(U * .1, U * .1, S - U * .2, S - U * .2); ctx.strokeStyle = rgba(col, .3); ctx.strokeRect(U * .22, U * .22, S - U * .44, S - U * .44); }
    else if (kind === 'band'){ e = U * .12; ctx.fillStyle = rgba(col, .6); ctx.fillRect(0, 0, S, e); ctx.fillRect(0, S - e, S, e); ctx.fillRect(0, 0, e, S); ctx.fillRect(S - e, 0, e, S); }
    else if (kind === 'studs') for (i = 0; i < 64; i++){
      var side = i >> 4, p = ((i & 15) + .5) / 16 * S; e = U * .12;
      var x = side === 0 ? p : side === 1 ? S - e : side === 2 ? S - p : e, y = side === 0 ? e : side === 1 ? p : side === 2 ? S - e : S - p;
      ctx.fillStyle = rgba(col, .22); ctx.beginPath(); ctx.arc(x, y, U * .11, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(col, .9); ctx.beginPath(); ctx.arc(x, y, U * .05, 0, TAU); ctx.fill();
    }
  }
  function pattern(ctx, U, S, kind, col, k){
    var a = .03 + .13 * k, i, j, x, y;
    ctx.fillStyle = rgba(col, a); ctx.strokeStyle = rgba(col, a); ctx.lineCap = 'round';
    if (kind === 'grain'){ ctx.lineWidth = Math.max(1, U * .02); for (i = 0; i < 18; i++){ y = (i + .5) * S / 18; ctx.beginPath(); ctx.moveTo(0, y); for (x = 0; x <= S; x += U / 2) ctx.lineTo(x, y + Math.sin(x / U * 1.3 + i) * U * .06); ctx.stroke(); } }
    else if (kind === 'stripes') for (i = 0; i < 8; i += 2) ctx.fillRect(i * U, 0, U, S);
    else if (kind === 'gingham') for (i = 0; i < 16; i += 2){ ctx.fillRect(i * U / 2, 0, U / 2, S); ctx.fillRect(0, i * U / 2, S, U / 2); }
    else if (kind === 'rings'){ ctx.lineWidth = U * .05; for (i = 1; i < 7; i++){ ctx.beginPath(); ctx.arc(S / 2, S / 2, i * U * .7, 0, TAU); ctx.stroke(); } }
    else if (kind === 'rays') for (i = 0; i < 16; i += 2){ ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.arc(S / 2, S / 2, S, i * TAU / 16, (i + 1) * TAU / 16); ctx.closePath(); ctx.fill(); }
    else if (kind === 'speckle') for (i = 0; i < 220; i++){ ctx.beginPath(); ctx.arc(hh(i, 7) * S, hh(7, i) * S, U * (.02 + .03 * hh(i, 8)), 0, TAU); ctx.fill(); }
    else if (kind === 'cracks'){ ctx.lineWidth = Math.max(1, U * .025); for (i = 0; i < 10; i++){ x = hh(i, 1) * S; y = hh(i, 2) * S; ctx.beginPath(); ctx.moveTo(x, y); for (j = 0; j < 4; j++){ x += (hh(i, j + 3) - .5) * U * 1.4; y += (hh(j, i + 4) - .5) * U * 1.4; ctx.lineTo(x, y); } ctx.stroke(); } }
    else if (kind === 'waves'){ ctx.lineWidth = Math.max(1, U * .03); for (i = -8; i < 24; i++){ ctx.beginPath(); for (x = 0; x <= S; x += U / 4){ y = i * U * .5 + x * .35 + Math.sin(x / U * 2.2) * U * .12; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } }
  }
  function decorOf(s){
    if (s.pattern === 'none' && s.frame === 'none' && s.corners === 'none') return null;
    return function(ctx, U, N){
      var S = U * N; ctx.save();
      if (s.pattern !== 'none') pattern(ctx, U, S, s.pattern, s.patternColor, s.patternStrength);
      if (s.corners !== 'none') corner(ctx, U, S, s.corners, s.cornerColor);
      if (s.frame !== 'none') frame(ctx, U, S, s.frame, s.frameColor);
      ctx.restore();
    };
  }
  function theme(spec, id){
    var s = clean(spec), c = rgb(s.chalk);
    return { id: id || 'design', name: s.name, price: 0, design: true, spec: s,
      felt: s.felt, felt2: s.felt2, chalk: 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',',
      blurb: 'A board you designed yourself.', b3: { em: s.glow, br: s.rim, slab: s.slab }, decor: decorOf(s) };
  }
  // start from a theme's colours: its 'rgba(r,g,b,' line colour back to #rrggbb
  function fromBoard(B){
    var m = B && typeof B.chalk === 'string' && B.chalk.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/), out = { name: B && B.name ? B.name + ' (mine)' : DEFAULT.name };
    out.felt = B && B.felt; out.felt2 = B && B.felt2;
    if (m) out.chalk = '#' + [m[1], m[2], m[3]].map(function(v){ return ('0' + (+v).toString(16)).slice(-2); }).join('');
    if (B && B.b3){ out.glow = B.b3.em; out.rim = B.b3.br; out.slab = B.b3.slab; out.frameColor = out.cornerColor = B.b3.br; }
    return clean(out);
  }
  var isId = function(id){ return typeof id === 'string' && new RegExp('^' + PREFIX + '\\d{1,12}$').test(id); };

  // the game page asks for the equipped design once; until it comes (or if it never does) the free board shows
  var asked = {};
  function need(id, L, done){
    if (!isId(id) || !L || L.map[id] || asked[id] || typeof fetch !== 'function') return;
    asked[id] = 1;
    fetch('/api/board-designs/' + id.slice(PREFIX.length), { credentials: 'same-origin' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(d){
      if (!d || !d.design) return;
      L.map[id] = theme(d.design.spec, id);
      if (done) done();
    }).catch(function(){});
  }

  return { PATTERNS: PATTERNS, FRAMES: FRAMES, CORNERS: CORNERS, DEFAULT: DEFAULT, COLOURS: COLOURS, MAX: MAX, PREFIX: PREFIX,
    LINE_MIN: LINE_MIN, clean: clean, checks: checks, theme: theme, fromBoard: fromBoard, contrast: contrast, isId: isId, need: need };
});
