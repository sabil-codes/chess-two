// site/avatar3d.js: 3D players for Squareless Chess (Three.js r188). The people are MakeHuman (CC0) characters exported as
// light glTF files in site/avatars3d/ (one per look: the Chud and the Normie in three body types, the parody characters
// and the outfit skins). Gear is small shapes drawn here and fixed to the skeleton. Poses are functions of time that turn
// the skeleton's bones, so every emote works on every character.
// UMD: window.ChessTwoAvatar3D / module.exports. Needs THREE passed in, and site/avatars.js for the data. The glTF loader
// (site/vendor/GLTFLoader.js and SkeletonUtils.js, from Three.js r188) is loaded the first time a model is needed.
//
//   build(T, spec, A)            -> avatar: { root, spec, ready, whenReady, pose(name, t, time), dispose() }
//                                   (about 1 unit tall, facing +z; the model fills root in once its file has loaded)
//   createStage(T, opts)         -> stage: one small WebGL renderer that draws avatars into 2D canvases:
//                                   stage.draw(ctx2d, w, h, avatar, {view: 'front'|'back', name, t, time})
//                                   stage.drawBattle(ctx2d, w, h, {near, far, kick}) -> both players in the boxing ring
//                                   stage.fight -> the match once it has loaded (site/fight3d.js): .event(type, data), .on(fn)
//   Recorded motion: once avatars3d/motion.bin has loaded, poses play recorded moves through site/motion3d.js and
//   drawBattle draws the ring of site/arena3d.js. Until then (or without them) the drawn poses below are used.
//   modelFor(spec)               which model file a look uses; MODELS lists them all
//   POSES                        every pose name animate() knows (emotes use these)
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoAvatar3D = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var TAU = Math.PI * 2;
  var clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  var HEIGHT = .95; // every model is scaled to this height

  // where this script was loaded from, so the models and the loader are found next to it
  var BASE = (function(){
    try { var s = document.currentScript && document.currentScript.src; if (s) return s.replace(/avatar3d\.js(\?.*)?$/, ''); } catch (e) {}
    return '/';
  })();

  // (v4.13) the full models (1024 px pictures), the ring at full quality and the players' own shadows go to every device
  // that can carry them, phones included; only a device that says it is weak (4 GB or less, 4 cores or fewer, data saver)
  // gets the lighter copies (512 px: site/avatars3d/m/) and starts the ring a step lower. A slow device still steps down by
  // itself while it plays (govern() below), so nobody is stuck with frames that come late.
  var GLOBAL = typeof globalThis !== 'undefined' ? globalThis : this;
  var WEAK = (function(){
    try { var n = GLOBAL.navigator || {}, c = n.connection || {}; return !!(c.saveData || (n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4)); } catch (e) {}
    return false;
  })();
  var MODEL_DIR = WEAK ? 'avatars3d/m/' : 'avatars3d/';

  // ---- which model each look uses ----
  var PARODY = { magnum: 1, checkcaru: 1, danny: 1, ray: 1 };
  var MODELS = ['chud_m', 'chud_f', 'chud_nb', 'normie_m', 'normie_f', 'normie_nb', 'magnum', 'checkcaru', 'danny', 'ray'];
  function modelFor(spec){
    spec = spec || {};
    if (PARODY[spec.skin]) return spec.skin;
    var body = spec.body === 'f' || spec.body === 'nb' ? spec.body : 'm';
    if (spec.skin) return 'normie_' + body; // the Shop's outfits are made on the player's own body (site/avatar-looks.js)
    var x = spec.mix || {}, rags = !spec.tier && spec.color === 1 && ['top', 'legs', 'feet'].every(function(k){ return !x[k]; }); // the Chud's own model, unless a better piece is worn
    return (rags ? 'chud_' : 'normie_') + body;
  }
  // the still picture that stands in for a look (site/avatars3d/pics): the higher tiers have one each
  function pictureFor(av){ var s = av.spec || {}, n = av.name || modelFor(s); if (s.skin) return PARODY[s.skin] ? s.skin : 'skin_' + s.skin; if (/^chud_/.test(n)) return 'rags' + n.slice(4); return !s.dye && s.tier !== 1 && /^normie_/.test(n) ? (s.tier ? 't' + s.tier : 'chud') + n.slice(6) : n; }
  // tiers above the Normie wear the Normie's clothes dyed in the tier's colour (gear and skins come on top)
  var TIER_DYE = { 2: '#7fe0d0', 3: '#ffb070', 4: '#c9a0ff', 5: '#ffd76a' };

  // ---- loading: one parse per model file, then a cheap skeleton-aware copy for each avatar ----
  var loaderP = null, cache = {};
  function script(src){ if (GLOBAL.C2V && src.indexOf(BASE) === 0) src = BASE + GLOBAL.C2V('/' + src.slice(BASE.length)).slice(1); // the file's version, so browsers can keep it (server/assets.js)
    return new Promise(function(ok, bad){ var s = document.createElement('script'); s.async = false; s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); } // not async: downloaded together, still run in order
  // the address of a file in site/avatars3d, with the models' version on the website so that browsers keep it
  function fileUrl(f){ return GLOBAL.C2V ? BASE + GLOBAL.C2V('/avatars3d/' + f).slice(1) : BASE + 'avatars3d/' + f; }
  // Low graphics (site/lite-head.js) starts none of these, and ends the ones under way
  function bytes(url, what){ return new Promise(function(ok, bad){
    if (GLOBAL.C2LITE) return bad(new Error(what + ': low graphics is on'));
    // XMLHttpRequest, not fetch: fetch can't read file:// pages (the offline game and its checks)
    var x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
    x.onload = function(){ if (x.status && x.status !== 200 && x.status !== 304) return bad(new Error(what + ': HTTP ' + x.status)); ok(x.response); };
    x.onerror = x.onabort = function(){ bad(new Error(what + ' did not load')); };
    if (GLOBAL.C2Lite){ var end = function(){ if (GLOBAL.C2LITE) x.abort(); }; GLOBAL.addEventListener('c2lite', end); x.onloadend = function(){ GLOBAL.removeEventListener('c2lite', end); }; }
    x.send();
  }); }
  function loader(T){
    if (!loaderP) loaderP = Promise.all([
      T.GLTFLoader ? null : script(BASE + 'vendor/GLTFLoader.js'),
      T.SkeletonUtils ? null : script(BASE + 'vendor/SkeletonUtils.js'),
      GLOBAL.MeshoptDecoder ? null : script(BASE + 'vendor/meshopt_decoder.js'), // the models' meshes are meshopt-compressed
      GLOBAL.ChessTwoLooks ? null : script(BASE + 'avatar-looks.js').catch(function(){}) // the tiers' clothes, faces and hair
    ]).then(function(){ var L = new T.GLTFLoader(); if (GLOBAL.MeshoptDecoder) L.setMeshoptDecoder(GLOBAL.MeshoptDecoder); return L; });
    return loaderP;
  }
  function loadModel(T, name){
    if (!cache[name]) cache[name] = Promise.all([loader(T), bytes(fileUrl(MODEL_DIR.replace('avatars3d/', '') + name + '.glb'), 'avatar model ' + name)])
      .then(function(r){ return new Promise(function(ok, bad){ try { r[0].parse(r[1], BASE + MODEL_DIR, ok, bad); } catch (e) { bad(e); } }); });
    if (GLOBAL.C2Lite) cache[name].catch(function(){ delete cache[name]; }); // fetched again once low graphics is off
    return cache[name];
  }

  // ---- recorded motion and the ring: loaded once, after the first model is in ----
  var MOTION = null, motionP = null, motionOff = false;
  function loadMotion(){
    if (motionP) return motionP;
    if (motionOff || typeof document === 'undefined') return Promise.resolve(null);
    var need = [['ChessTwoMotion3D', 'motion3d.js'], ['ChessTwoFight3D', 'fight3d.js'], ['ChessTwoArena3D', 'arena3d.js']];
    motionP = Promise.all([bytes(fileUrl('motion.bin'), 'motion.bin')].concat(need.map(function(n){ return GLOBAL[n[0]] ? null : script(BASE + n[1]); })))
      .then(function(r){ return GLOBAL.ChessTwoMotion3D.parse(r[0]); }).then(function(pack){ MOTION = pack; return pack; }).catch(function(e){ if (GLOBAL.C2LITE){ motionP = null; return null; } motionOff = true; if (typeof console !== 'undefined') console.warn('player motion', e); return null; });
    return motionP;
  }

  // a colour used exactly as written: the tiers' shirt dyes were picked before Three.js began converting them
  function raw(T, hex){ var c = new T.Color(); return c.setStyle && T.LinearSRGBColorSpace ? c.setStyle(hex, T.LinearSRGBColorSpace) : c.set(hex); }
  function toonKit(T){
    var ramp = new T.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
    ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
    var cache = {};
    // the ink outline: each part drawn again, inside out and pushed out along its normals, in dark ink
    var ink = new T.MeshBasicMaterial({ color: raw(T, '#1b1512'), side: T.BackSide });
    ink.onBeforeCompile = function(sh){ sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(objectNormal) * 0.0075;'); };
    ink.userData.ink = true;
    return { ramp: ramp, ink: ink, mat: function(hex){ return cache[hex] || (cache[hex] = new T.MeshToonMaterial({ color: new T.Color(hex), gradientMap: ramp })); },
      dispose: function(){ for (var k in cache) cache[k].dispose(); ramp.dispose(); ink.dispose(); } };
  }

  // ---- gear ----
  // Everything sold for the head, face, back and hands, and the pets, is built here from a few smooth shapes: profiles
  // turned on a lathe, tubes along curves, and slabs with soft edges. Drawn for a head .175 across the ears with the
  // eyes at height .1; fitGear scales it onto the real one.
  function gearKit(T, G){
    var cache = {}, V = function(p){ return new T.Vector3(p[0], p[1], p[2]); }, V2 = function(p){ return new T.Vector2(p[0], p[1]); };
    var K = { mats: cache,
      mat: function(hex, rough, metal, more){ var id = [hex, rough, metal, more ? JSON.stringify(more) : ''].join(); if (!cache[id]){ var m = cache[id] = new T.MeshStandardMaterial({ color: hex, roughness: rough === undefined ? .8 : rough, metalness: metal || 0 }); m.envMapIntensity = metal ? .95 : .4; for (var k in more || {}) m[k] = more[k]; ownShine(T, m); } return cache[id]; },
      add: function(to, geo, m, x, y, z, rx, ry, rz){ var o = new T.Mesh(G(geo), m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); to.add(o); return o; },
      // a profile [[radius, height] ...] with its corners rounded, turned; ex/ez squash it to an oval
      lathe: function(pts, seg, ex, ez){ var area = 0; pts.forEach(function(p, i){ var q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) pts = pts.slice().reverse(); // drawn the way that faces out
        var c = new T.CatmullRomCurve3(pts.map(function(p){ return new T.Vector3(p[0], p[1], 0); }), false, 'catmullrom', .12), n = pts.length * 3, out = []; for (var i = 0; i <= n; i++){ var p = c.getPoint(i / n); out.push(new T.Vector2(Math.max(0, p.x), p.y)); } var g = new T.LatheGeometry(out, Math.round((seg || 28) * .8)); if (ex || ez) g.scale(ex || 1, 1, ez || 1); return g; },
      tube: function(pts, r, seg, closed, sides){ return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V), !!closed), Math.round((seg || 24) * .75), r, sides || 6, !!closed); },
      // a box with rounded edges, w x h x d about its middle
      slab: function(w, h, d, r, round){ r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4); var b = Math.min(round || .006, d / 2.05, r), s = new T.Shape(), x = w / 2 - b, y = h / 2 - b, q = Math.max(.0005, r - b); s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
        var g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; },
      // a body drawn along a line: rings [x, y, z, across, up], smooth between them; paint(t, side, top) colours it
      loft: function(rings, paint, sides){ var n = 4 * (rings.length - 1), S = sides || 16, P = new T.CatmullRomCurve3(rings.map(V)), W = new T.CatmullRomCurve3(rings.map(function(r){ return new T.Vector3(r[3], r[4], 0); })), pos = [], col = [], ix = [], t = new T.Vector3(), a = new T.Vector3(), u = new T.Vector3(), c = new T.Color();
        for (var i = 0; i <= n; i++){ var k = i / n, p = P.getPoint(k), w = W.getPoint(k); P.getTangent(k, t); a.set(-t.z, 0, t.x); if (a.lengthSq() < 1e-6) a.set(0, 0, 1); a.normalize(); u.crossVectors(a, t).normalize(); if (u.y < 0) u.negate();
          for (var j = 0; j <= S; j++){ var q = j / S * TAU, ca = Math.cos(q), sa = Math.sin(q); pos.push(p.x + a.x * ca * w.x + u.x * sa * w.y, p.y + u.y * sa * w.y, p.z + a.z * ca * w.x + u.z * sa * w.y); c.set(paint ? paint(k, ca, sa) : '#ffffff'); col.push(c.r, c.g, c.b); } }
        for (i = 0; i < n; i++) for (j = 0; j < S; j++){ var o = i * (S + 1) + j, o1 = o + S + 1; ix.push(o, o1, o + 1, o + 1, o1, o1 + 1); }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
      // everything in a group that is made of one material becomes one mesh, so a backpack costs six draws and not thirty
      join: function(to){ var by = new Map(); to.updateMatrixWorld(true); var inv = to.matrixWorld.clone().invert(), M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3();
        to.traverse(function(o){ if (o.isMesh && o.material.isMeshStandardMaterial && o !== K.keep){ if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
        by.forEach(function(list, m){ if (list.length < 2) return; var pos = [], nor = [], col = m.vertexColors ? [] : null, ix = [];
          list.forEach(function(o){ var g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, b = pos.length / 3, i; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
            for (i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); if (col) col.push(c.getX(i), c.getY(i), c.getZ(i)); }
            if (g.index) for (i = 0; i < g.index.count; i++) ix.push(b + g.index.getX(i)); else for (i = 0; i < p.count; i++) ix.push(b + i); o.parent.remove(o); });
          var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); to.add(new T.Mesh(G(g), m)); }); } };
    return K;
  }

  function petMesh(T, kind, K){
    var g = new T.Group(), add = K.add, skin = K.mat('#ffffff', .72, 0, { vertexColors: true, side: 2 }), i, s, eye = K.mat('#14110f', .15), wood = K.mat('#7a5030', .55), iron = K.mat('#26282b', .45, .7);
    if (kind === 's1-cafe-chair'){ // a bentwood cafe chair: round cane seat, splayed legs, a hooped back
      add(g, K.lathe([[0, .094], [.05, .094], [.058, .098], [.061, .104], [.056, .108], [0, .106]]), wood); add(g, K.lathe([[0, .1075], [.044, .1085], [.046, .107]]), K.mat('#c9a773', .8));
      for (i = 0; i < 4; i++){ var a = i / 4 * TAU + .785, c = Math.cos(a), q = Math.sin(a); add(g, K.tube([[c * .046, .098, q * .046], [c * .052, .05, q * .052], [c * .066, 0, q * .066]], .0052, 10), wood); }
      add(g, K.tube([[.047, .05, .02], [.034, .05, .034], [0, .05, .048], [-.034, .05, .034], [-.048, .05, 0], [-.034, .05, -.034], [0, .05, -.048], [.034, .05, -.034]], .0032, 32, true), wood);
      add(g, K.tube([[-.048, .1, -.03], [-.056, .16, -.056], [-.046, .22, -.068], [0, .243, -.073], [.046, .22, -.068], [.056, .16, -.056], [.048, .1, -.03]], .0055, 32), wood); add(g, K.tube([[-.028, .104, -.045], [-.032, .16, -.06], [0, .2, -.068], [.032, .16, -.06], [.028, .104, -.045]], .0038, 24), wood);
    } else if (kind === 's1-castle-tower'){ // a stone tower: a battered foot, a string course, battlements and a barred door
      var stone = K.mat('#a39c90', .95), dark = K.mat('#2a2622', .9);
      add(g, K.lathe([[0, 0], [.078, 0], [.076, .012], [.062, .03], [.057, .13], [.058, .15], [.07, .162], [.072, .176], [.06, .178], [.058, .168], [0, .168]], 32), stone);
      for (i = 0; i < 8; i++){ s = i / 8 * TAU; add(g, K.slab(.03, .026, .014, .004, .003), stone, Math.sin(s) * .0645, .188, Math.cos(s) * .0645, 0, s, 0); }
      for (i = 0; i < 3; i++){ s = i / 3 * TAU + .9; add(g, K.slab(.008, .032, .01, .004, .002), dark, Math.sin(s) * .054, .11, Math.cos(s) * .054, 0, s, 0); }
      add(g, K.slab(.032, .05, .012, .015, .003), K.mat('#5b3f28', .8), 0, .03, .06, -.1); add(g, K.slab(.034, .005, .014, .002, .001), iron, 0, .024, .0605, -.1); add(g, K.slab(.034, .005, .014, .002, .001), iron, 0, .04, .0595, -.1);
      add(g, K.tube([[0, .17, 0], [0, .26, 0]], .0022, 4), iron); add(g, K.slab(.046, .026, .002, .003, .0008), K.mat('#7d2430', .8, 0), .024, .244, 0);
    } else if (kind === 'raptor'){ // a young raptor: one smooth line from nose to tail, banded along the back
      var band = function(k, side, top){ var stripe = Math.sin(k * 62) > .25 && top > .05 && k > .1 && k < .92; return top < -.45 ? '#cdbf97' : stripe ? '#4d4a33' : k < .1 ? '#8a8558' : '#7f8052'; };
      add(g, K.loft([[.150, .197, 0, .003, .003], [.142, .199, 0, .010, .009], [.118, .204, 0, .015, .014], [.092, .211, 0, .021, .022], [.070, .208, 0, .019, .021], [.056, .188, 0, .016, .017], [.046, .160, 0, .019, .022], [.026, .137, 0, .030, .034], [-.010, .130, 0, .033, .036], [-.045, .132, 0, .026, .028], [-.085, .138, 0, .015, .016], [-.140, .148, 0, .008, .008], [-.205, .160, 0, .002, .002]], band), skin);
      [-1, 1].forEach(function(o){ var leg = function(){ return '#7a7a4e'; }, foot = function(){ return '#5d5a3e'; };
        add(g, K.loft([[-.012, .128, o * .020, .015, .020], [.004, .095, o * .030, .013, .016], [.010, .070, o * .031, .008, .010], [-.014, .044, o * .031, .0062, .0068], [-.020, .030, o * .031, .0055, .006], [-.002, .010, o * .031, .006, .006]], leg, 12), skin);
        [-.35, 0, .35].forEach(function(t){ add(g, K.loft([[-.006, .009, o * .031, .0055, .005], [.016, .006, o * .031 + t * .03, .0042, .004], [.034, .003, o * .031 + t * .05, .001, .001]], foot, 8), skin); });
        add(g, K.loft([[.036, .140, o * .022, .007, .008], [.040, .118, o * .030, .005, .0055], [.058, .108, o * .028, .0036, .004], [.066, .100, o * .026, .001, .001]], leg, 10), skin);
        add(g, new T.SphereGeometry(.0062, 14, 10), K.mat('#d9a33a', .25), .101, .218, o * .0175); add(g, new T.SphereGeometry(.0036, 10, 8), eye, .1035, .2185, o * .0215); });
      for (i = 0; i < 5; i++) add(g, K.loft([[.078 - i * .009, .226 - i * .004, 0, .002, .004], [.070 - i * .009, .240 - i * .005, 0, .001, .002]], function(){ return '#a5552f'; }, 8), skin);
    } else { // a small armoured ankylosaur: a wide low back, two rows of plates and a tail club
      var hide = function(k, side, top){ return top < -.3 ? '#b9a580' : top > .5 ? '#77684b' : '#8d7b59'; }, plate = K.mat('#d2c39f', .6), horn = K.mat('#cbbb95', .5);
      add(g, K.loft([[.168, .058, 0, .006, .006], [.158, .060, 0, .020, .016], [.132, .066, 0, .028, .024], [.108, .070, 0, .026, .022], [.085, .074, 0, .042, .032], [.035, .084, 0, .070, .045], [-.025, .084, 0, .068, .045], [-.070, .074, 0, .040, .030], [-.110, .064, 0, .017, .015], [-.160, .056, 0, .010, .009], [-.190, .056, 0, .009, .008]], hide, 22), skin);
      add(g, K.lathe([[0, -.012], [.018, -.010], [.026, 0], [.018, .010], [0, .012]], 18, 1.05, 1), plate, -.205, .056, 0);
      [-1, 1].forEach(function(o){ [[.062, .036], [-.052, .034]].forEach(function(f){ add(g, K.loft([[f[0], .078, o * f[1], .020, .022], [f[0] + .004, .044, o * (f[1] + .012), .016, .017], [f[0], .018, o * (f[1] + .013), .014, .014], [f[0] + .004, .002, o * (f[1] + .013), .016, .013]], hide, 12), skin); });
        for (i = 0; i < 6; i++){ var x = .078 - i * .029, y = .075 + .046 * Math.cos((x - .005) * 9), z = i > 4 ? .02 : i ? .034 : .026; add(g, new T.ConeGeometry(.0105, .02, 10), plate, x, y + .005, o * z, o * .5); if (i < 5) add(g, new T.ConeGeometry(.0085, .026, 10), horn, x - .004, .082, o * (.066 - Math.abs(i - 2) * .008), o * 1.45); }
        add(g, new T.ConeGeometry(.007, .022, 10), horn, .116, .084, o * .026, o * .9, 0, .5); add(g, new T.SphereGeometry(.0048, 12, 9), eye, .146, .070, o * .0215); });
    }
    K.join(g); g.traverse(function(o){ o.frustumCulled = false; }); g.rotation.y = -Math.PI / 2.6;
    return g;
  }

  function addGear(T, av, spec, M, G, groups, K){
    var head = groups.head, torso = groups.torso, hand = groups.hand, root = av.root, g = spec.gear || {}, pet = null, cape = null, flame = null, i, s, a, add = K.add;
    var gold = K.mat('#d8a94a', .24, 1), brass = K.mat('#b98f45', .32, 1), steel = K.mat('#a9b0b6', .3, 1), black = K.mat('#17181b', .42), rubber = K.mat('#232529', .8), leather = K.mat('#5c3a24', .55), wood = K.mat('#7b5230', .5);
    var EX = .97, EZ = 1.14, HZ = -.022, hat = new T.Group(); hat.position.set(0, .2, HZ); hat.rotation.x = -.1; head.add(hat); // the hat line: an oval round the head, a little higher in front
    if (g.head === 'explorer'){ // a felt field hat: pinched crown, a brim that dips in front and lifts at the sides
      var felt = K.mat('#a08a5e', .95), bend = function(geo, crown){ var p = geo.attributes.position; for (var n = 0; n < p.count; n++){ var x = p.getX(n), y = p.getY(n), z = p.getZ(n), r = Math.hypot(x, z); if (r > .205) y += (r - .205) * (.55 * (x * x) / (r * r) - .30 * (z * z) / (r * r)); if (crown && y > .07){ var k = clamp((y - .07) / .07, 0, 1); x *= 1 - .16 * k * clamp(z / .12 + .4, 0, 1); y -= .030 * k * Math.exp(-x * x / .0016) * clamp(1 - r / .2, 0, 1); } p.setXYZ(n, x, y, z); } geo.computeVertexNormals(); return geo; };
      add(hat, bend(K.lathe([[0, .150], [.090, .152], [.135, .140], [.158, .100], [.176, .030], [.186, .004], [.200, -.002], [.250, -.002], [.312, .002], [.316, -.003], [.310, -.007], [.250, -.009], [.190, -.010], [.180, -.004]], 48, EX, EZ), true), felt); add(hat, K.lathe([[.1775, .034], [.1835, .032], [.1875, .008], [.183, .003]], 40, EX, EZ), leather);
    }
    if (g.head === 'crown'){ // a gold circlet with eight points and small stones
      var w = 128, prof = function(q){ var k = q * 8 % 1; return .045 + .062 * Math.pow(Math.max(0, 1 - Math.abs(k - .5) * 2), 1.5); }, pos = [], ix = [];
      for (i = 0; i <= w; i++){ a = i / w * TAU; var top = prof(i / w); [[.183, 0], [.187, 0], [.191 + top * .13, top], [.187 + top * .13, top]].forEach(function(r){ pos.push(Math.sin(a) * r[0] * EX, r[1], Math.cos(a) * r[0] * EZ); }); }
      for (i = 0; i < w; i++) for (s = 0; s < 4; s++){ var b0 = i * 4 + s, b1 = i * 4 + (s + 1) % 4; ix.push(b0, b0 + 4, b1, b1, b0 + 4, b1 + 4); }
      var cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setIndex(ix); cg = cg.toNonIndexed(); cg.computeVertexNormals(); add(hat, cg, K.mat('#d8a94a', .24, 1, { side: 2 }));
      [.004, .034].forEach(function(y){ add(hat, K.lathe([[.187, y - .004], [.193, y], [.187, y + .004]], 48, EX, EZ), gold); });
      for (i = 0; i < 8; i++){ a = (i + .5) / 8 * TAU; add(hat, new T.SphereGeometry(.0095, 14, 10), gold, Math.sin(a) * .204 * EX, .113, Math.cos(a) * .204 * EZ); add(hat, new T.SphereGeometry(.0085, 12, 8).scale(1, 1, .5), K.mat(i % 2 ? '#8f1f2f' : '#1f4a86', .12, .1), Math.sin(a) * .193 * EX, .019, Math.cos(a) * .193 * EZ, 0, a, 0); }
    }
    if (g.head === 's1-victorian-top-hat'){ // silk plush: a waisted crown and a brim curled up at the sides
      var silk = K.mat('#141417', .34), curl = K.lathe([[0, .262], [.150, .262], [.172, .256], [.174, .246], [.166, .180], [.166, .100], [.176, .020], [.184, .004], [.215, .000], [.262, .006], [.270, .012], [.272, .006], [.262, -.002], [.210, -.008], [.182, -.006]], 48, EX, EZ), cp = curl.attributes.position; for (i = 0; i < cp.count; i++){ var cx = cp.getX(i), cz = cp.getZ(i), cr = Math.hypot(cx, cz); if (cr > .2) cp.setY(i, cp.getY(i) + (cr - .2) * .6 * cx * cx / (cr * cr)); } curl.computeVertexNormals();
      add(hat, curl, silk); add(hat, K.lathe([[.1665, .062], [.1735, .060], [.1800, .010], [.176, .006]], 44, EX, EZ), K.mat('#a98336', .5));
    }
    if (g.head === 'headphones'){ var hp = K.mat('#2b2f33', .5), teal = K.mat('#1f7f74', .35, .1), arc = function(r, y0){ var o = []; for (var n = 0; n <= 14; n++){ var q = -1.42 + n / 14 * 2.84; o.push([Math.sin(q) * r, y0 + Math.cos(q) * (r * 1.12), 0]); } return o; };
      var bandG = K.tube(arc(.178, .118), .0105, 40); bandG.scale(1, 1, 2.1); add(head, bandG, hp, 0, 0, HZ - .026); var pad = K.tube(arc(.166, .118).slice(3, 12), .009, 24); pad.scale(1, 1, 1.9); add(head, pad, rubber, 0, 0, HZ - .026);
      [-1, 1].forEach(function(o){ var c = new T.Group(); c.position.set(o * .158, .082, HZ - .030); c.rotation.set(0, 0, -o * Math.PI / 2 + o * .06); head.add(c);
        add(c, K.lathe([[0, .040], [.040, .039], [.053, .032], [.057, .018], [.054, .008], [0, .008]], 32, 1.12, .94), hp); add(c, K.lathe([[0, .0415], [.030, .0410], [.034, .038]], 28, 1.12, .94), teal); add(c, K.lathe([[.050, .010], [.058, .002], [.054, -.010], [.040, -.012], [.030, -.004]], 30, 1.12, .94), rubber); });
    }
    // glasses: a frame that wraps the face a little, lenses, and arms back to the ears
    var FZ = .196, lensAt = function(o, geo, m, x, y, z, turn){ return add(head, geo, m, o * x, y, z, 0, o * (turn || .16), 0); }, arms = function(m, r, y, x0){ [-1, 1].forEach(function(o){ add(head, K.tube([[o * x0, y, FZ - .030], [o * .146, y + .004, .110], [o * .158, y + .006, .02], [o * .161, y - .004, -.036], [o * .156, y - .034, -.058]], r, 24), m); }); };
    if (g.face === 'shades'){ var lens = function(d, grow){ var sh = new T.Shape(), x = .0475 + grow, y = .032 + grow; sh.moveTo(-x, y * .82); sh.quadraticCurveTo(-x, y, -x * .8, y); sh.lineTo(x * .86, y); sh.quadraticCurveTo(x * 1.04, y, x, y * .5); sh.quadraticCurveTo(x * .86, -y * 1.02, x * .1, -y); sh.quadraticCurveTo(-x * .92, -y * .98, -x, y * .3); return new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 10 }); };
      [-1, 1].forEach(function(o){ var f = lens(.006, .005), l = lens(.004, -.002); if (o < 0){ f.scale(-1, 1, 1); l.scale(-1, 1, 1); [f, l].forEach(function(q){ var n = q.attributes.position, v; for (var t = 0; t < n.count; t += 3) for (var d = 0; d < 3; d++) ['position', 'normal', 'uv'].forEach(function(nm){ var at = q.attributes[nm]; if (d < at.itemSize){ v = at.array[(t + 1) * at.itemSize + d]; at.array[(t + 1) * at.itemSize + d] = at.array[(t + 2) * at.itemSize + d]; at.array[(t + 2) * at.itemSize + d] = v; } }); q.computeVertexNormals(); }); }
        lensAt(o, f, black, .062, .098, FZ - .010, .2); lensAt(o, l, K.mat('#0b0d10', .14), .062, .098, FZ - .006, .2); }); add(head, K.tube([[-.018, .112, FZ], [0, .116, FZ + .004], [.018, .112, FZ]], .0055, 10), black); arms(black, .0052, .116, .112); }
    if (g.face === 's1-vintage-glasses'){ [-1, 1].forEach(function(o){ lensAt(o, new T.TorusGeometry(.036, .0042, 10, 40), brass, .054, .086, FZ, .12); lensAt(o, new T.CircleGeometry(.0355, 32), K.mat('#e8f0f2', .04, 0, { transparent: true, opacity: .16, depthWrite: false }), .054, .086, FZ, .12); }); add(head, K.tube([[-.020, .092, FZ + .003], [-.010, .102, FZ + .006], [.010, .102, FZ + .006], [.020, .092, FZ + .003]], .003, 14), brass); arms(brass, .0026, .092, .089); }
    if (g.face === 'monocle'){ lensAt(1, new T.TorusGeometry(.037, .0055, 10, 40), gold, .055, .079, FZ - .002, .14); lensAt(1, new T.CircleGeometry(.036, 32), K.mat('#e8f0f2', .04, 0, { transparent: true, opacity: .18, depthWrite: false }), .055, .079, FZ - .002, .14);
      var ch = K.tube([[.091, .070, FZ - .008], [.112, .030, .165], [.122, -.045, .130], [.112, -.120, .098], [.085, -.185, .100]], .0020, 40, false, 6); add(head, ch, gold); }
    if (g.back === 'backpack'){ var canvas = K.mat('#6d6a4a', .95), flap = K.mat('#5b583c', .95), roll = K.mat('#8a5a3c', .95);
      add(torso, K.slab(.170, .200, .076, .036, .026), canvas, 0, .115, -.125); add(torso, K.slab(.178, .096, .088, .034, .026), flap, 0, .172, -.127, .05); add(torso, K.slab(.112, .074, .034, .018, .013), canvas, 0, .064, -.172); add(torso, K.slab(.116, .026, .038, .012, .009), flap, 0, .095, -.1725);
      [-1, 1].forEach(function(o){ add(torso, K.slab(.034, .088, .052, .015, .013), canvas, o * .096, .066, -.124); add(torso, K.tube([[o * .044, .222, -.120], [o * .044, .222, -.166], [o * .044, .180, -.177], [o * .044, .108, -.175]], .0042, 20), leather); add(torso, K.slab(.015, .018, .006, .004, .002), brass, o * .044, .118, -.194);
        add(torso, K.tube([[o * .046, .205, -.090], [o * .058, .238, -.050], [o * .066, .235, -.005]], .0075, 14), leather); });
      var bed = K.lathe([[0, -.104], [.030, -.104], [.036, -.098], [.036, .098], [.030, .104], [0, .104]], 24); bed.rotateZ(Math.PI / 2); add(torso, bed, roll, 0, .250, -.128); [-1, 1].forEach(function(o){ add(torso, new T.TorusGeometry(.0372, .0042, 8, 28), leather, o * .056, .250, -.128, 0, Math.PI / 2, 0); add(torso, new T.TorusGeometry(.021, .0026, 6, 24), flap, o * .1045, .250, -.128, 0, Math.PI / 2, 0); });
    }
    if (g.back === 'cape'){ cape = new T.Mesh(G(capeShape(T)), new T.MeshStandardMaterial({ color: '#a8202e', vertexColors: true, roughness: .82, side: T.DoubleSide, envMapIntensity: .35 })); K.mats.cape = cape.material; ownShine(T, cape.material); cape.position.set(0, .27, -.1); cape.frustumCulled = false; torso.add(cape); }
    if (g.back === 'jetpack'){ var shell = K.mat('#d9dcdd', .3, .25), trim = K.mat('#c0562a', .4), burnt = K.mat('#3a3d41', .35, .9);
      add(torso, K.slab(.060, .150, .050, .014, .010), K.mat('#33373c', .5, .3), 0, .125, -.112); add(torso, K.slab(.034, .040, .012, .006, .004), steel, 0, .160, -.140); add(torso, K.slab(.022, .008, .004, .003, .001), K.mat('#7fd6e0', .3, 0, { emissive: new T.Color('#2f8f9c') }), 0, .165, -.1475);
      [-1, 1].forEach(function(o){ var c = new T.Group(); c.position.set(o * .058, .035, -.130); torso.add(c);
        add(c, K.lathe([[0, .198], [.016, .194], [.032, .176], [.0385, .150], [.040, .110], [.040, .030], [.036, .012], [.026, .004], [0, .004]], 32), shell); add(c, K.lathe([[.0385, .148], [.0412, .142], [.0415, .128], [.0400, .122]], 32), trim); add(c, K.lathe([[.018, .010], [.017, -.004], [.026, -.026], [.030, -.040], [.027, -.040], [.014, -.006]], 28), burnt);
        add(c, K.tube([[-o * .020, .185, .012], [-o * .046, .192, .010], [-o * .056, .160, -.004]], .0042, 14), burnt); add(c, K.slab(.026, .070, .0035, .010, .0012), trim, o * .050, .040, 0); });
      flame = new T.Group(); [-1, 1].forEach(function(o){ [['#ffb765', .016, .055, .55], ['#fff0cf', .008, .034, .9]].forEach(function(f){ var fg = new T.ConeGeometry(f[1], f[2], 16, 1, true); fg.rotateX(Math.PI); fg.translate(0, -f[2] / 2, 0); var m = new T.Mesh(G(fg), K.mats['f' + f[0]] || (K.mats['f' + f[0]] = new T.MeshBasicMaterial({ color: f[0], transparent: true, opacity: f[3], depthWrite: false }))); m.position.set(o * .058, -.004, -.130); flame.add(m); }); }); torso.add(flame);
    }
    // things held in the fist stand along the thumb's side of it (hold); a book or a clock lies in the palm
    var hold = new T.Group(); hand.add(hold); av.grip = av.carry = 0;
    if (g.hand === 'hammer'){ av.grip = 1; add(hold, K.lathe([[0, -.062], [.0085, -.061], [.0105, -.050], [.0088, -.010], [.0072, .040], [.0068, .100], [0, .101]], 16, 1, 1.25), wood); add(hold, K.lathe([[.0106, -.052], [.0112, -.020], [.0098, -.006]], 16, 1, 1.25), rubber);
      add(hold, K.slab(.020, .020, .020, .004, .003), steel, 0, .100, 0); add(hold, K.lathe([[0, 0], [.0085, 0], [.0085, .018], [.0105, .021], [.0105, .032], [0, .033]], 18), steel, 0, .100, .008, Math.PI / 2); add(hold, K.loft([[0, .101, -.006, .0085, .009], [0, .101, -.028, .0078, .0075], [0, .095, -.052, .0055, .005], [0, .082, -.074, .0012, .0012]], null, 12), steel); }
    if (g.hand === 'trophy'){ av.grip = av.carry = 1; add(hold, K.lathe([[0, -.034], [.026, -.034], [.027, -.026], [.022, -.022], [0, -.022]], 32), K.mat('#2a211c', .4)); add(hold, K.lathe([[0, -.022], [.020, -.022], [.016, -.016], [.0068, -.008], [.0058, .010], [.0088, .016], [.0062, .022], [.012, .030], [.030, .046], [.037, .070], [.0385, .098], [.041, .101], [.038, .102], [.034, .072], [0, .040]], 40), gold);
      [-1, 1].forEach(function(o){ add(hold, K.tube([[o * .0375, .090, 0], [o * .055, .094, 0], [o * .060, .076, 0], [o * .050, .056, 0], [o * .032, .050, 0]], .0030, 24), gold); }); }
    if (g.hand === 's1-golden-pawn'){ av.grip = av.carry = 1; add(hold, K.lathe([[0, -.036], [.026, -.036], [.027, -.028], [.024, -.024], [0, -.024]], 32), K.mat('#e6e1d6', .3)); add(hold, K.lathe([[0, -.024], [.021, -.024], [.021, -.018], [.015, -.013], [.0095, .004], [.0075, .030], [.0150, .035], [.0150, .039], [.0085, .042], [.0140, .050], [.0160, .061], [.0120, .072], [0, .077]], 36), gold); }
    if (g.hand === 's1-hypermodern-book'){ av.carry = 1; var bk = new T.Group(); bk.position.set(0, -.012, .022); hand.add(bk); add(bk, K.slab(.074, .100, .003, .003, .0012), leather, 0, 0, .0115); add(bk, K.slab(.074, .100, .003, .003, .0012), leather, 0, 0, -.0115); add(bk, K.slab(.069, .094, .020, .002, .001), K.mat('#e9dfc8', .9), .001, 0, 0); add(bk, K.lathe([[.0130, -.050], [.0135, 0], [.0130, .050]], 16), leather, -.0345, 0, 0); add(bk, K.slab(.044, .0022, .0006, .001, .0002), gold, 0, .030, .0133); add(bk, K.slab(.044, .0022, .0006, .001, .0002), gold, 0, -.030, .0133); add(bk, K.slab(.006, .030, .0012, .001, .0004), K.mat('#8e1c28', .8), .012, -.058, 0); }
    if (g.hand === 's1-cold-war-clock'){ av.carry = 1; var ck = new T.Group(); ck.position.set(0, -.006, .030); hand.add(ck); add(ck, K.slab(.108, .056, .034, .008, .005), wood); add(ck, K.slab(.114, .007, .040, .003, .002), wood, 0, -.030, 0);
      [-1, 1].forEach(function(o){ add(ck, new T.TorusGeometry(.0195, .0018, 8, 32), brass, o * .026, .001, .0175); add(ck, new T.CircleGeometry(.0192, 28), K.mat('#efe9da', .6), o * .026, .001, .0176); add(ck, K.slab(.0014, .015, .0008, .0005, .0002), black, o * .026 - .003, .006, .0184, 0, 0, .5); add(ck, K.slab(.0014, .011, .0008, .0005, .0002), black, o * .026 + .004, .003, .0184, 0, 0, -1.1); add(ck, K.lathe([[0, .010], [.0055, .009], [.0055, 0]], 14), brass, o * .030, .028, 0); }); }
    if (/^(raptor|ankylo|s1-cafe-chair|s1-castle-tower)$/.test(g.pet || '')){ pet = petMesh(T, g.pet, K); pet.position.set(.26, 0, .06); root.add(pet); }

    K.keep = cape; K.join(head); K.join(torso); K.join(hold);
    if (spec.boss && GLOBAL.ChessTwoBoss3D) GLOBAL.ChessTwoBoss3D.add(T, spec.boss, groups, M, G); // a weekly boss's own head (site/boss3d.js)

    av.j = { pet: pet, cape: cape, flame: flame, hold: hold };
  }

  // the cape: a small sheet of cloth, pinned along the shoulders, that hangs, swings and drapes over the body
  var CW = 9, CH = 9;
  function capeShape(T){
    var g = new T.PlaneGeometry(1, 1, CW - 1, CH - 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++){ var u = (i % CW) / (CW - 1) * 2 - 1, v = Math.floor(i / CW) / (CH - 1); p.setXYZ(i, u * (.105 + .075 * v), -.47 * v, -.012 + .012 * Math.cos(u * 1.4) - .02 * v * (1 + .5 * Math.cos(u * 7))); }
    var col = []; for (i = 0; i < p.count; i++){ var cu = (i % CW) / (CW - 1) * 2 - 1, cv = Math.floor(i / CW) / (CH - 1), sh = 1 - .38 * smooth01(cv * 2.2) * (.5 + .5 * Math.cos(cu * 9)); col.push(sh, sh, sh); } g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); // the folds hold a little shade
    g.computeVertexNormals(); return g;
  }
  var smooth01 = function(k){ k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  // pin the cape's top edge along the real shoulders of this body, just off the skin or shirt (called in the rest pose, facing +z)
  function capeFit(T, mesh, bones, model){
    var at = function(n){ return new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld); }, v = new T.Vector3(), pos = mesh.geometry.attributes.position, pts = [];
    if (!bones.neck_01 || !bones.upperarm_l || !bones.upperarm_r) return;
    var neck = at('neck_01'), l = at('upperarm_l'), r = at('upperarm_r'), half = Math.abs(l.x - r.x) / 2, mid = (l.x + r.x) / 2, sy = (l.y + r.y) / 2;
    model.traverse(function(o){ if (!o.isSkinnedMesh || !o.geometry.attributes.position || /hair|short0|ponytail|bob|braid|afro/i.test((o.material && o.material.name || '') + o.name)) return; var p = o.geometry.attributes.position; o.skeleton.update();
      for (var i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); if (v.y > sy - .08 && v.y < neck.y + .05 && Math.abs(v.x - mid) < half + .03) pts.push(v.x, v.y, v.z); } });
    mesh.updateWorldMatrix(true, false); var inv = new T.Matrix4().copy(mesh.matrixWorld).invert(), top = [];
    for (var c = 0; c < CW; c++){ var u = c / (CW - 1) * 2 - 1, x = mid + u * half * .92, y = neck.y - .016 - (neck.y - sy) * .6 * u * u, z = Infinity;
      for (var k = 0; k < pts.length; k += 3) if (Math.abs(pts[k] - x) < .018 && Math.abs(pts[k + 1] - y) < .016 && pts[k + 2] < z) z = pts[k + 2];
      top.push([x, y, z]); }
    var known = top.filter(function(t){ return isFinite(t[2]); }), avg = known.length ? known.reduce(function(a, t){ return a + t[2]; }, 0) / known.length : neck.z - .05;
    for (var i = 0; i < pos.count; i++){ var t = top[i % CW], w = Math.floor(i / CW) / (CH - 1), u2 = (i % CW) / (CW - 1) * 2 - 1; v.set(t[0] + u2 * .07 * w, t[1] - .47 * w, (isFinite(t[2]) ? t[2] : avg) - .008 - .035 * w - .026 * w * Math.cos(u2 * 9)).applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); }
    pos.needsUpdate = true; mesh.geometry.computeVertexNormals();
  }
  function capeCloth(T, mesh, bones){
    var fwd = new T.Vector3(), pos = mesh.geometry.attributes.position, n = pos.count, rest = pos.array.slice(), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), links = [], v = new T.Vector3(), inv = new T.Matrix4(), ready = false, clock = 0, pin = new T.Vector3();
    var body = [['pelvis', 'spine_03', .088], ['spine_03', 'neck_01', .07], ['thigh_l', 'calf_l', .06], ['thigh_r', 'calf_r', .06]].filter(function(b){ return bones[b[0]] && bones[b[1]]; }).map(function(b){ return { a: bones[b[0]], b: bones[b[1]], r: b[2], p: new T.Vector3(), q: new T.Vector3() }; });
    function world(i, out){ return out.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld); }
    function start(){
      var a = new T.Vector3(), b = new T.Vector3(), add = function(i, j, k){ links.push([i, j, world(i, a).distanceTo(world(j, b)), k]); }; links.length = 0;
      for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++){ var i = y * CW + x; if (x < CW - 1) add(i, i + 1, 1); if (y < CH - 1) add(i, i + CW, 1); if (x < CW - 1 && y < CH - 1){ add(i, i + CW + 1, .5); add(i + 1, i + CW, .5); } if (y < CH - 2) add(i, i + 2 * CW, .15); if (x < CW - 2) add(i, i + 2, .15); }
      for (var k = 0; k < n; k++){ world(k, a).toArray(P, k * 3); a.toArray(Q, k * 3); } ready = true;
    }
    function step(h){
      clock += h; var drag = Math.exp(-2.6 * h), i, j, k, wind = .35 * Math.sin(clock * 1.7) + .2 * Math.sin(clock * 4.1);
      for (i = 0; i < n; i++){ if (i < CW){ world(i, v).toArray(P, i * 3); v.toArray(Q, i * 3); continue; }
        for (k = 0; k < 3; k++){ j = i * 3 + k; var d = (P[j] - Q[j]) * drag, lim = .05; d = d > lim ? lim : d < -lim ? -lim : d; Q[j] = P[j]; P[j] += d + (k === 1 ? -5.5 : wind * (k === 2 ? 1 : .6) * (1 + Math.sin(i + clock * 3)) * .5) * h * h; } }
      for (var it = 0; it < 5; it++){
        for (i = 0; i < links.length; i++){ var L = links[i], a = L[0] * 3, b = L[1] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, f = (len - L[2]) / len * L[3], wa = L[0] < CW ? 0 : L[1] < CW ? 1 : .5, wb = L[1] < CW ? 0 : L[0] < CW ? 1 : .5;
          P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa; P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb; }
        for (i = CW; i < n; i++){ j = i * 3; for (k = 0; k < body.length; k++){ var B = body[k], ex = B.q.x - B.p.x, ey = B.q.y - B.p.y, ez = B.q.z - B.p.z, t = clamp(((P[j] - B.p.x) * ex + (P[j + 1] - B.p.y) * ey + (P[j + 2] - B.p.z) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1), px = P[j] - B.p.x - ex * t, py = P[j + 1] - B.p.y - ey * t, pz = P[j + 2] - B.p.z - ez * t, l = Math.sqrt(px * px + py * py + pz * pz) || 1e-5; if (l < B.r){ var o = B.r / l; P[j] = B.p.x + ex * t + px * o; P[j + 1] = B.p.y + ey * t + py * o; P[j + 2] = B.p.z + ez * t + pz * o; } } var ahead = (P[j] - pin.x) * fwd.x + (P[j + 2] - pin.z) * fwd.z - .02; if (ahead > 0){ P[j] -= fwd.x * ahead * .12; P[j + 2] -= fwd.z * ahead * .12; } // never over the shoulder
          if (P[j + 1] < .012) P[j + 1] = .012; }
      }
    }
    return function(dt){
      mesh.updateWorldMatrix(true, false); body.forEach(function(B){ B.p.setFromMatrixPosition(B.a.matrixWorld); B.q.setFromMatrixPosition(B.b.matrixWorld); });
      world(CW >> 1, v); pin.copy(v); fwd.setFromMatrixColumn(mesh.matrixWorld, 1).normalize(); var up = clamp(fwd.y * 2 - .9, 0, 1); fwd.setFromMatrixColumn(mesh.matrixWorld, 2); fwd.y = 0; if (fwd.lengthSq() > 1e-9) fwd.normalize().multiplyScalar(up); var far = ready && Math.abs(P[(CW >> 1) * 3] - v.x) + Math.abs(P[(CW >> 1) * 3 + 2] - v.z) > .4; // moved to another spot: hang afresh
      if (!ready || far || !(dt > 0)){ start(); for (var s = 0; s < 45; s++) step(1 / 90); } else { var m = Math.min(4, Math.ceil(dt / .0112)); for (var q = 0; q < m; q++) step(Math.min(dt, .045) / m); }
      inv.copy(mesh.matrixWorld).invert(); for (var i = 0; i < n; i++){ v.fromArray(P, i * 3).applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); } pos.needsUpdate = true; mesh.geometry.computeVertexNormals();
    };
  }

  // fit a gear group to a bone: the old drawing's head centre (0, .1, 0) goes to the real head's centre
  function fitGear(T, av, bone, worldCentre, worldSize, oldCentreY, oldSize, flip){
    var g = new T.Group(); bone.add(g);
    var bs = new T.Vector3(); bone.getWorldScale(bs);
    var s = worldSize / oldSize / bs.x;
    g.scale.setScalar(s);
    if (flip) g.rotation.z = Math.PI;
    var local = bone.worldToLocal(worldCentre.clone());
    g.position.copy(local).sub(new T.Vector3(0, oldCentreY * s * (flip ? -1 : 1), 0));
    return g;
  }

  // o.picture: this avatar is only ever shown as its picture (pictureStage), so its model isn't fetched
  var NO3D = false; // this browser has no WebGL at all: no models then either
  function build(T, spec, A, o){
    // story opponents (site/story.js) dye the Normie's clothes any colour; players' own looks only use the tier dyes
    var dye0 = spec && typeof spec.dye === 'string' && /^#[0-9a-f]{6}$/i.test(spec.dye) ? spec.dye : '';
    var voiceKey = spec && (typeof spec.voice === 'string' ? spec.voice : typeof spec.skin === 'string' ? spec.skin : '') || ''; // whose voice moves this mouth
    var boss0 = spec && typeof spec.boss === 'string' ? spec.boss : ''; // a weekly boss (site/bosses.js)
    spec = A ? A.sanitize(spec) : spec;
    if (dye0) spec.dye = dye0;
    if (boss0) spec.boss = boss0;
    var root = new T.Group(), kit = toonKit(T), geos = [], G = function(g){ geos.push(g); return g; };
    var av = { T: T, root: root, spec: spec, tier: spec.tier, expr: '', ready: false, bones: null, rest: null, model: null, j: {},
      idle: (spec.idle || (A && A.idleOf && !spec.skin && !spec.dye ? A.idleOf(spec.tier) : '')), posture: spec.skin ? .8 : (A ? A.TIERS[spec.tier].posture : .5), baseYaw: 0, voiceKey: voiceKey, morphs: [], face: {}, light: !!(o && o.light) }; // light: it is shown small (beside the board), so its hair has fewer, wider locks
    var done; av.whenReady = new Promise(function(ok){ done = ok; });
    av.pose = function(name, t, time){ animate(av, name, t || 0, time || 0); };
    av.setExpression = function(){}; // faces carry each character's own expression
    var disposed = false;
    av.dispose = function(){ disposed = true; geos.forEach(function(x){ x.dispose(); }); kit.dispose(); if (av.gearKit) for (var k in av.gearKit.mats) av.gearKit.mats[k].dispose(); if (av.looks) GLOBAL.ChessTwoLooks.dispose(av); if (av.model) root.remove(av.model); };
    var name = modelFor(spec); av.name = name;
    if (typeof document === 'undefined' || !T || !T.WebGLRenderer || NO3D || (o && o.picture)){ done(av); return av; } // no browser: a placeholder that still poses
    loadModel(T, name).then(function(gltf){
      if (disposed) return;
      attach(T, av, gltf, spec, A, kit, G);
      loadMotion(); done(av);
    }).catch(function(e){ av.failed = String(e && e.message || e); if (typeof console !== 'undefined') console.warn('avatar model', name, e); done(av); });
    return av;
  }

  // the real extent of a model: compressed (quantized) skinned meshes keep their true scale in the skeleton, not in the
  // mesh, so Box3.setFromObject would measure the compressed numbers. Measure the skinned vertices instead.
  function skinnedBox(T, obj){
    var box = new T.Box3(), v = new T.Vector3();
    obj.updateMatrixWorld(true);
    obj.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      var pos = o.geometry.attributes.position, n = pos.count, step = Math.max(1, Math.floor(n / 4000));
      if (o.isSkinnedMesh){ o.skeleton.update(); }
      for (var i = 0; i < n; i += step){
        v.fromBufferAttribute(pos, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld); box.expandByPoint(v);
      }
    });
    return box;
  }

  // Three.js now lights every material by one number for the whole scene. Each surface keeps its own share of the room's
  // light here (envMapIntensity, times scene.environmentIntensity), as it did before.
  function ownShine(T, m){
    var C = T.ShaderChunk, k = 'envmap_physical_pars_fragment'; if (!m || !m.isMeshStandardMaterial || !C || !C[k]) return;
    if (C[k].indexOf('ENV_OWN') < 0) C[k] = '#ifndef ENV_OWN\n#define ENV_OWN 1.0\n#endif\n' + C[k].replace(/\* envMapIntensity/g, '* envMapIntensity * ENV_OWN');
    m.defines = m.defines || {}; m.defines.ENV_OWN = m.userData.ownEnv || m.envMapIntensity.toFixed(3); m.needsUpdate = true;
  }
  // ---- how skin, cloth, hair and eyes take the light ----
  // Skin lets light bleed a little past the shadow's edge, reddest furthest (a cheap stand-in for light scattering under
  // the skin). Cloth is soft with a faint fuzz at its edges. Hair softens the same way and swings behind the head.
  // (v4.13 look) The models' own pictures are small (the skin is a 1024 px painting, the hair a flat colour), so up close
  // they read as plastic and clay. Detail too fine for those pictures is drawn here instead, in the shader, so it costs no
  // download: pores, fine creases and an uneven shine on the skin; strands and a sheen that runs along them on the hair;
  // a wet clear coat and a shadowed rim on the eyes. It fades with distance, so small figures stay clean.
  var SOFT = { skin: ['vec3(0.26, 0.10, 0.06)', '1.25', '0.04'], cloth: ['vec3(0.12)', '1.0', '0.30'], hair: ['vec3(0.30, 0.26, 0.22)', '1.2', '0.12'], eye: ['vec3(0.0)', '1.0', '0.0'] };
  var SQNOISE = '\nfloat sqH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat sqN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sqH(i), sqH(i + vec2(1, 0)), f.x), mix(sqH(i + vec2(0, 1)), sqH(i + vec2(1, 1)), f.x), f.y); }\n' +
    // a height h turned into a tilt of the normal, from screen-space slopes (three.js perturbNormalArb, without its uniform)
    'vec3 sqBump(vec3 n, float h, float k, float face){ vec3 p = -vViewPosition, dx = dFdx(p), dy = dFdy(p); vec2 dh = vec2(dFdx(h), dFdy(h)) * k; vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1) * face; return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }\nfloat sqShift = 0.0; vec3 sqTint = vec3(0.0);\n';
  var DETAIL = {
    // skin: blotchy colour, pores and fine lines, a shine that varies (oilier down the middle of the face)
    skin: { map: '{ diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.06, 1.12, 1.18)) * 1.03; vec2 su = vMapUv; float m = sqN(su * 70.0) * .6 + sqN(su * 180.0) * .4; diffuseColor.rgb *= .93 + .12 * m; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, .94, .92), smoothstep(.55, .9, sqN(su * 26.0)) * .5); }',
      rough: 'roughnessFactor = clamp(roughnessFactor * (.82 + .36 * sqN(vMapUv * 48.0)), .32, .9);',
      normal: '{ vec2 su = vMapUv * 1500.0; float far = 1.0 - smoothstep(.2, .7, length(fwidth(su))); if (far > 0.0){ float h = sqN(su) * .65 + sqN(su * 2.7) * .35; h = 1.0 - h * h; h += sqN(vMapUv * vec2(90.0, 900.0)) * .35; normal = sqBump(normal, h * far, .0013, faceDirection); } }' },
    // hair: strands that run down from the crown, each with its own shade, and the sheen of a strand (Kajiya-Kay)
    hair: { color: '{ float a = atan(vSqP.x, vSqP.z) * 140.0; float s = sqN(vec2(a, vSqP.y * 6.0)) * .55 + sqN(vec2(a * 3.1, vSqP.y * 14.0)) * .45; diffuseColor.rgb *= .7 + .5 * s; sqShift = (s - .5) * .35; sqTint = diffuseColor.rgb; }',
      direct: '{ vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 th = normalize(up - geometryNormal * dot(up, geometryNormal) + 1e-4); vec3 hv = normalize(directLight.direction + geometryViewDir); float t1 = dot(th, hv) + sqShift - .08, t2 = dot(th, hv) + sqShift + .12; float nl = saturate(dot(geometryNormal, directLight.direction) * .6 + .4); reflectedLight.directSpecular += directLight.color * nl * (pow(sqrt(max(0.0, 1.0 - t1 * t1)), 160.0) * .045 + pow(sqrt(max(0.0, 1.0 - t2 * t2)), 40.0) * .35 * sqTint); }' },
    // eyes: the white is never grey, and the edge of the eyeball sits in the lid's shadow
    eye: { map: 'diffuseColor.rgb *= 1.12;', end: '{ vec3 cl = normalize(vec3(-.18, .22, 1.0)); reflectedLight.directSpecular += vec3(1.0, .97, .92) * (pow(saturate(dot(reflect(-geometryViewDir, normalize(geometryNormal)), cl)), 260.0) * 2.2 + pow(saturate(dot(reflect(-geometryViewDir, normalize(geometryNormal)), cl)), 90.0) * .12); float rim = 1.0 - saturate(dot(normalize(geometryNormal), geometryViewDir)); reflectedLight.directDiffuse *= 1.0 - .55 * rim * rim; reflectedLight.indirectDiffuse *= 1.0 - .5 * rim; }' }
  };
  function soften(T, m, kind, lag){
    if (!T.ShaderChunk || !T.ShaderChunk.lights_physical_pars_fragment) return;
    var K = SOFT[kind], D = DETAIL[kind] || {}, uv = !!m.map;
    m.onBeforeCompile = function(sh){
      var f = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SQNOISE + (D.direct ? 'varying vec3 vSqP;\n' : '') + T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',
        'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;\n' + (D.direct || '') + ' vec3 softW = ' + K[0] + '; irradiance = pow(saturate((vec3(dot(geometryNormal, directLight.direction)) + softW) / (1.0 + softW)), vec3(' + K[1] + ')) * directLight.color;'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  { float fuzz = 1.0 - saturate(dot(normalize(geometryNormal), geometryViewDir)); reflectedLight.indirectDiffuse += material.diffuseColor * (fuzz * fuzz * fuzz * ' + K[2] + ') * (0.35 + reflectedLight.directDiffuse); }\n' + (D.end || ''));
      if (uv && D.map) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n' + D.map);
      if (D.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + D.color);
      if (uv && D.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + D.rough);
      if (uv && D.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + D.normal);
      sh.fragmentShader = f;
      if (D.direct) sh.vertexShader = 'varying vec3 vSqP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSqP = position;');
      if (lag){ sh.uniforms.uLag = lag; sh.vertexShader = 'uniform vec3 uLag; attribute float aSway;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  transformed += uLag * aSway;'); }
    };
    m.customProgramCacheKey = function(){ return 'sq2-' + kind + (lag ? '-sway' : '') + (uv ? '-uv' : ''); };
  }
  // how freely each point of a hair or shirt mesh swings: hair by its distance from the skull, a shirt by its hem
  function swayWeights(T, o, bones, hair){
    var geo = o.geometry; if (geo.attributes.aSway) return true; if (!o.isSkinnedMesh || !bones.head || !bones.pelvis || !bones.spine_02) return false;
    var pos = geo.attributes.position, w = new Float32Array(pos.count), v = new T.Vector3(), c = new T.Vector3().setFromMatrixPosition(bones.head.matrixWorld), hip = new T.Vector3().setFromMatrixPosition(bones.pelvis.matrixWorld).y, top = new T.Vector3().setFromMatrixPosition(bones.spine_02.matrixWorld).y, any = false;
    c.y += .062; o.skeleton.update();
    for (var i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld);
      var k = hair ? clamp((v.distanceTo(c) - .092) / .1, 0, 1) : clamp((top - v.y) / Math.max(.02, top - hip + .02), 0, 1) * .3; w[i] = hair ? Math.pow(k, 1.3) : k * k; if (w[i] > .05) any = true; }
    geo.setAttribute('aSway', new T.BufferAttribute(w, 1)); return any || true;
  }

  // The hands are a third of the skin's triangles and can't be seen inside gloves. They go to the end of each mesh, so whoever
  // puts gloves on (a full pair of the outfit's own here, boxing gloves in arena3d.js) draws only what comes before: av.hands is [[mesh, how much], ...]
  function handsLast(T, av, G){
    av.hands = []; var own = null, full = false; av.root.traverse(function(o){ if (o.name === 'look_glove') own = o; else if (o.isMesh && /fingernail/i.test((o.material && o.material.name) || '') && !o.visible) full = true; });
    av.root.traverse(function(o){ if (!o.isSkinnedMesh || !o.visible || !o.geometry.index || !(o === own || /^Human\.(body|fingernails)/i.test(o.material.name))) return;
      var g = o.geometry, ix = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, isHand = o.skeleton.bones.map(function(b){ return /^(hand|index|middle|ring|pinky|thumb)_/.test(b.name); }), n = si.count, H = new Uint8Array(n), i, k, a = [], b = [];
      for (i = 0; i < n; i++){ var w = 0, all = 0; for (k = 0; k < 4; k++){ var q = sw.getComponent(i, k); all += q; if (isHand[si.getComponent(i, k)]) w += q; } H[i] = w > .97 * all ? 1 : 0; }
      for (i = 0; i < ix.count; i += 3){ var x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2); (H[x] && H[y] && H[z] ? b : a).push(x, y, z); }
      if (!b.length) return; var g2 = new T.BufferGeometry(); for (var name in g.attributes) g2.setAttribute(name, g.attributes[name]); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative;
      if (own && full && o !== own){ g2.setIndex(a); o.geometry = G(g2); if (!a.length) o.visible = false; return; }
      g2.setIndex(a.concat(b)); o.geometry = G(g2); av.hands.push([o, a.length]); });
  }

  // put a loaded glTF into an avatar: copy it, scale it, find its bones, dye it for the tier, add gear
  function attach(T, av, gltf, spec, A, kit, G){
    var model = T.SkeletonUtils ? T.SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
    var holder = new T.Group(); holder.add(model);
    model.updateMatrixWorld(true);
    var box = skinnedBox(T, model), size = box.getSize(new T.Vector3());
    var k = HEIGHT / (size.y || 1);
    model.scale.multiplyScalar(k);
    model.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    var bones = {}, rest = {}, eyes = null;
    model.traverse(function(o){
      if (o.isBone){ bones[o.name] = o; rest[o.name] = o.quaternion.clone(); }
      if (o.isMesh){ o.frustumCulled = false; if (/high.?poly/i.test(o.name) || (o.material && /high.?poly/i.test(o.material.name))) eyes = o; }
    });
    // (overnight) friendlier, game-like proportions: realistic heads on a small figure read as uncanny. The head (with
    // its hair, eyes and brows, all skinned to it) grows about the neck joint, the hands a little; set before any gear is
    // fitted, so hats, glasses and held items fit the new size.
    if (bones.head) bones.head.scale.setScalar(PROPORTION.head);
    ['hand_l', 'hand_r'].forEach(function(n){ if (bones[n]) bones[n].scale.setScalar(PROPORTION.hand); });
    // the bodies were built with their arms held out; with the arms down the shoulders come out too wide and square
    ['upperarm_l', 'upperarm_r'].forEach(function(n){ if (bones[n]) bones[n].position.multiplyScalar(/_f$/.test(av.name || '') ? PROPORTION.shoulderF : PROPORTION.shoulder); });
    model.updateMatrixWorld(true);
    // story opponents dye the Normie's clothes; the tiers' own clothes come from site/avatar-looks.js
    var dye = !spec.skin && (spec.dye || (!GLOBAL.ChessTwoLooks && TIER_DYE[spec.tier]));
    if (dye) model.traverse(function(o){
      if (!o.isMesh || !o.material) return;
      var n = (o.material.name || '') + ' ' + o.name;
      if (/casualsuit/i.test(n)){ o.material = o.material.clone(); o.material.color = raw(T, dye); }
    });
    // skin and cloth are matte: no metal, rough enough not to look like plastic, and they take the reflected room light
  model.traverse(function(o){ if (!o.isMesh || !o.material) return; var ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach(function(m){ if (!m.isMeshStandardMaterial) return;
      // (overnight) how much of the room's reflected light each surface takes: skin least, cloth a little, metal props
      // the most. Cloth used to take .9 of it, which with the key light pushed light shirts to white: the "glow".
      m.envMapIntensity = /^Human\./.test(m.name || '') ? LIGHT.envSkin : (m.metalness || 0) > .3 ? LIGHT.envMetal : LIGHT.envCloth;
      if (!/^Human\./.test(m.name || '') && (m.metalness || 0) <= .3 && !/eye|lens|glass|cornea|gold|crown|chain|trophy|jet/i.test((m.name || '') + ' ' + o.name)){ m.metalness = 0; m.roughness = Math.max(.7, m.roughness || 0); } // cloth is matte, never shiny plastic
      if (/^Human\./.test(m.name || '')){ m.metalness = 0; m.roughness = /Human\.(body|ears|lips)/.test(m.name) ? .5 : Math.max(.6, m.roughness || 0); } // props (crown, glasses, moustache) keep their shine
      if (m.map) m.map.anisotropy = 4;
      // the exporter marks every MakeHuman material as see-through (glTF BLEND). Drawn that way, three.js sorts whole
      // meshes and skin, clothes and hair show through each other. Make them solid, with cut-out edges for hair,
      // brows and lashes (alpha to coverage keeps those edges soft with antialiasing).
      var hairy = /hair|short0|ponytail|bob|braid|afro|bun|eyebrow|eyelash|beard|stache/i.test(m.name || '');
      m.transparent = false; m.depthWrite = true;
      m.alphaTest = hairy ? (/eyelash/i.test(m.name) ? .2 : .35) : .5; m.alphaToCoverage = hairy;
      if (/eyebrow|eyelash/i.test(m.name || '')){ m.transparent = true; m.depthWrite = false; m.alphaToCoverage = false; m.alphaTest = .02; m.normalMap = null; m.roughness = .9; m.opacity = /eyelash/i.test(m.name) ? .62 : .9; } // drawn over the skin with soft edges: cut out hard, they were black dashes
      if (/high.?poly/i.test(m.name || '')){ m.roughness = .16; m.envMapIntensity = .6; } // wet eyes catch the light
      m.needsUpdate = true; }); });
    var lag = { value: new T.Vector3() }, swings = false;
    model.updateMatrixWorld(true);
    model.traverse(function(o){ if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) return;
      var n = (o.material.name || '') + ' ' + o.name, skin = /Human\.(body|lips|ears|fingernails|nipple)/i.test(o.material.name || ''), hair = /hair|short0|ponytail|bob|braid|afro|bun|beard/i.test(n) && !/eyebrow|eyelash/i.test(n), top = /shirt|polo|coat|jacket/i.test(n);
      if (/high.?poly/i.test(n)){ o.material = o.material.clone(); if ('clearcoat' in o.material){ o.material.clearcoat = 1; o.material.clearcoatRoughness = .04; } soften(T, o.material, 'eye'); return; } // wet eyes with a sharp catchlight
      if (/eyebrow|eyelash/i.test(n)){ o.material = o.material.clone(); o.material.color.multiply(raw(T, '#c9b2a0')); o.material.envMapIntensity = .12; o.material.normalMap = null; o.material.roughness = .8; if ('clearcoat' in o.material) o.material.clearcoat = 0; return; } // brows and lashes are hair, not blue-grey in the sky light
      if (/eyelash|eyebrow|gold|ruby|glass|lens/i.test(n) || (o.material.metalness || 0) > .3) return;
      o.material = o.material.clone(); var sway = (hair || top) && swayWeights(T, o, bones, hair); if (sway) swings = true;
      if (hair){ o.material.roughness = .58; o.material.envMapIntensity = .35; if (!o.material.map && o.material.color.r < .06) o.material.color.multiplyScalar(1.8); } // a black beard still shows its strands
      soften(T, o.material, skin ? 'skin' : hair ? 'hair' : 'cloth', sway ? lag : null); });
    model.traverse(function(o){ if (o.isMesh && o.material) [].concat(o.material).forEach(function(m){ ownShine(T, m); }); });
  av.root.add(holder); av.model = holder; av.bones = bones; av.rest = rest;
    // hair and hems trail behind the head and overshoot a little when it stops
    if (swings && bones.head){ var hp = new T.Vector3(), lp = null, x = new T.Vector3(), vel = new T.Vector3(), hv = new T.Vector3();
      av.sway = function(dt, root){ if (!(dt > 0)) return; hp.setFromMatrixPosition(bones.head.matrixWorld); if (!lp){ lp = hp.clone(); return; } hv.copy(hp).sub(lp).divideScalar(dt); lp.copy(hp); if (hv.length() > 6) hv.set(0, 0, 0);
        var n = Math.min(3, Math.ceil(dt / .012)), h = dt / n; for (var i = 0; i < n; i++){ vel.addScaledVector(x, -170 * h).addScaledVector(hv, -9 * h).multiplyScalar(Math.exp(-7 * h)); x.addScaledVector(vel, h); } if (x.length() > .06) x.setLength(.06);
        var yaw = root ? root.rotation.y : av.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw); lag.value.set((x.x * c - x.z * s) / k, x.y * .6 / k, (x.x * s + x.z * c) / k); }; }
    // (overnight) the face's shape keys (smile, frown, open, browsUp: tools/avatars/faces.mjs), on the body, lashes and brows
    av.morphs = []; model.traverse(function(o){ if (o.morphTargetDictionary && o.morphTargetInfluences) av.morphs.push(o); });
    try { eyeRig(T, av, model, bones, eyes); } catch (e) { av.eyes = null; }
    holder.updateMatrixWorld(true);
    av.lag = lag; av.lagK = k; av.light = av.light || MODEL_DIR === 'avatars3d/m/'; // the looks' own hair and capes trail the same way
    if (GLOBAL.ChessTwoLooks) try { GLOBAL.ChessTwoLooks.dress(T, av, model, spec, A); } catch (e) { if (typeof console !== 'undefined') console.error('avatar look', e); }
    if (av.looks) av.root.traverse(function(o){ if (o.isMesh && o.material) [].concat(o.material).forEach(function(m){ ownShine(T, m); }); });
    handsLast(T, av, G);
    // skin, eyes, shoes and whole garments are closed: nobody sees their inner side, so it isn't drawn (avatar-looks.js does the same for what it makes)
    model.traverse(function(o){ var m = o.isMesh && o.material; if (m && !m.transparent && m.side === T.DoubleSide && /^Human\.(body|lips|ears|fingernails|high.?poly|shoes|\w*suit|\w*pants|\w*shirt)/i.test(m.name)) m.side = m.shadowSide = T.FrontSide; });
    // drawn from the outside in, so that what a coat covers is never coloured in
    av.root.traverse(function(o){ if (o.isMesh && !(o.material && o.material.transparent)) o.renderOrder = /look_(under|shirt|tee|crew|plain|legs|mail)$/.test(o.name) ? -1 : /^look_/.test(o.name) ? -2 : 0; });
    var g = spec.gear || {};
    if ((spec.boss || Object.keys(g).some(function(s){ return g[s]; })) && bones.head){
      var c = new T.Vector3(), ew = .06 * HEIGHT / 1.8 * 1.0;
      if (eyes){ var eb = skinnedBox(T, eyes); eb.getCenter(c); ew = eb.max.x - eb.min.x; }
      else c.setFromMatrixPosition(bones.head.matrixWorld).add(new T.Vector3(0, .05, .05));
      var hw = ew * 1.08, headC = c.clone().add(new T.Vector3(0, hw * .1, -hw * .9));
      var groups = {
        head: fitGear(T, av, bones.head, headC, hw, .1, HR_OLD, false),
        torso: fitGear(T, av, bones.spine_03 || bones.head, new T.Vector3().setFromMatrixPosition((bones.spine_03 || bones.head).matrixWorld), hw * 1.9, .14, .13, false),
        hand: fitGear(T, av, bones.hand_l || bones.head, new T.Vector3().setFromMatrixPosition((bones.hand_l || bones.head).matrixWorld), hw, 0, HR_OLD, true)
      };
      av.gearKit = gearKit(T, G); addGear(T, av, spec, kit.mat, G, groups, av.gearKit); av.handGear = groups.hand;
      // (v4.6) held items were drawn for the old cartoon hands: about twice as big in a real hand reads as held
      groups.hand.scale.multiplyScalar(1.8);
      // ... in the palm, not at the wrist, pointing the way the fingers point (upright when the arm is raised)
      var hb = bones.hand_l, mid = bones.middle_01_l;
      if (hb && mid){
        var palm = new T.Vector3().setFromMatrixPosition(hb.matrixWorld).lerp(new T.Vector3().setFromMatrixPosition(mid.matrixWorld), 1.45); // just past the knuckles, so the hand grips its base
        groups.hand.position.copy(hb.worldToLocal(palm));
        groups.hand.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), hb.worldToLocal(new T.Vector3().setFromMatrixPosition(mid.matrixWorld)).normalize()); // up = toward the fingers: held high when the arm is up
        if (av.grip && bones.index_01_l && bones.pinky_01_l){ // gripped: through the middle of the closed fist, up on the thumb's side
          var ii = new T.Vector3().setFromMatrixPosition(bones.index_01_l.matrixWorld), pp = new T.Vector3().setFromMatrixPosition(bones.pinky_01_l.matrixWorld), hc = new T.Vector3().setFromMatrixPosition(hb.matrixWorld), mm = new T.Vector3().setFromMatrixPosition(mid.matrixWorld), across = ii.clone().sub(pp).normalize(), along = mm.clone().sub(hc).normalize(), out = new T.Vector3().crossVectors(across, along).normalize();
          var th = bones.thumb_02_l ? new T.Vector3().setFromMatrixPosition(bones.thumb_02_l.matrixWorld).sub(mm) : out; if (out.dot(th) < 0) out.negate(); // toward the palm
          groups.hand.updateWorldMatrix(true, false); var iq = groups.hand.getWorldQuaternion(new T.Quaternion()).invert(), up = across.clone().applyQuaternion(iq), fw = along.clone().applyQuaternion(iq), sd = new T.Vector3().crossVectors(up, fw).normalize(); fw.crossVectors(sd, up);
          av.j.hold.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(sd, up, fw)); av.j.hold.position.copy(groups.hand.worldToLocal(mm.clone().addScaledVector(out, hw * .19).addScaledVector(along, -hw * .02)));
        }
      }
      // back items (backpack, cape, jetpack) sit flat against the real back instead of floating behind it
      var tg = groups.torso; holder.updateMatrixWorld(true);
      if (tg.children.length){
        var sp = new T.Vector3().setFromMatrixPosition((bones.spine_03 || bones.head).matrixWorld), back = Infinity, v = new T.Vector3();
        model.traverse(function(o){
          if (!o.isSkinnedMesh || !o.geometry.attributes.position) return;
          var pos = o.geometry.attributes.position; o.skeleton.update();
          for (var i = 0; i < pos.count; i += 3){ v.fromBufferAttribute(pos, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); if (Math.abs(v.y - sp.y) < .03 && Math.abs(v.x - sp.x) < .05 && v.z < back) back = v.z; }
        });
        var gb = new T.Box3().setFromObject(tg);
        if (isFinite(back) && isFinite(gb.max.z)){ var wp = new T.Vector3(); tg.getWorldPosition(wp); wp.z += back + .003 - gb.max.z; tg.position.copy(tg.parent.worldToLocal(wp)); }
      }
    }
    if (av.j && av.j.cape){ holder.updateMatrixWorld(true); capeFit(T, av.j.cape, bones, model); var cloth = capeCloth(T, av.j.cape, bones), hang = av.sway; av.sway = function(dt, root){ if (hang) hang(dt, root); cloth(dt); }; }
    if (!av.tick) av.tick = function(d, M, state){ fightFace(av, state, d); looksTick(av, nowMs() / 1000, true); }; // its face in the ring (site/arena3d.js calls this)
    av.ready = true;
  }

  // ---- living eyes (v4.13 look): blinks, and eyes that move on their own ----
  // The rig has no eye or lid bones, so this is done in the vertex shader after skinning, where the body, the lashes and the
  // eyeballs share one space. Each eyeball turns about its own centre; the upper lid (skin and lashes) rolls down over the
  // eye about the same centre, so it slides over the eyeball instead of cutting through it (a straight push tore the lid).
  // The centres and axes are measured once at rest in the head bone's own space, then carried along with the head.
  var EYEV = 'uniform vec3 uEC0; uniform vec3 uEC1; uniform vec3 uEX; uniform vec3 uEY; uniform vec3 uEZ; uniform vec4 uEye;\n';
  var EYECODE = { eye: '{ vec3 c = distance(transformed, uEC0) < distance(transformed, uEC1) ? uEC0 : uEC1, d = transformed - c; vec3 q = vec3(dot(d, uEX), dot(d, uEY), dot(d, uEZ));' +
      ' float cy = cos(uEye.z), sy = sin(uEye.z), cp = cos(uEye.w), sp = sin(uEye.w); q = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z); q = vec3(q.x, cp * q.y + sp * q.z, -sp * q.y + cp * q.z);' +
      ' transformed = c + uEX * q.x + uEY * q.y + uEZ * q.z; }',
    lid: '{ vec3 c = distance(transformed, uEC0) < distance(transformed, uEC1) ? uEC0 : uEC1, d = transformed - c; vec3 q = vec3(dot(d, uEX), dot(d, uEY), dot(d, uEZ)) / uEye.x; float r = length(q);' +
      ' if (r < 2.0 && uEye.y > 0.001){ float w = smoothstep(.88, 1.04, r) * (1.0 - smoothstep(1.12, 1.42, r)) * (1.0 - smoothstep(.95, 1.35, abs(q.x))) * smoothstep(-.6, -.1, q.z);' +
      ' float up = smoothstep(-.3, .2, q.y) * (1.0 - smoothstep(.55, .9, q.y)), lo = smoothstep(-.1, -.45, q.y) * (1.0 - smoothstep(-1.2, -.85, q.y)); float a = uEye.y * w * (up * 1.0 - lo * .18);' +
      ' float ca = cos(a), sa = sin(a); q = vec3(q.x, ca * q.y - sa * q.z, sa * q.y + ca * q.z) * uEye.x; transformed = c + uEX * q.x + uEY * q.y + uEZ * q.z; } }' };
  function eyeRig(T, av, model, bones, eyes){
    var head = bones.head; if (!eyes || !head || !eyes.isSkinnedMesh) return;
    model.updateMatrixWorld(true); eyes.skeleton.update();
    var pos = eyes.geometry.attributes.position, v = new T.Vector3(), all = [], mid = 0;
    for (var i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i); eyes.applyBoneTransform(i, v); v.applyMatrix4(eyes.matrixWorld); all.push(v.clone()); mid += v.x; }
    mid /= all.length || 1;
    var box = [new T.Box3(), new T.Box3()]; all.forEach(function(p){ box[p.x < mid ? 0 : 1].expandByPoint(p); });
    if (box[0].isEmpty() || box[1].isEmpty()) return;
    var hs = new T.Vector3(); head.getWorldScale(hs);
    var c = box.map(function(b){ return head.worldToLocal(b.getCenter(new T.Vector3())); }), R = box[0].getSize(new T.Vector3()).x / 2 / hs.x;
    var hq = new T.Quaternion(); head.getWorldQuaternion(hq); hq.invert(); // world axes at rest (the model faces +z) in the head's own space
    var ax = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)].map(function(a){ return a.applyQuaternion(hq); });
    var E = av.eyes = { blink: 0, yaw: 0, pitch: 0, force: null, next: 1 + Math.random() * 2, shut: -1, look: 0, sx: 0, sy: 0 };
    var m4 = new T.Matrix4(), m3 = new T.Matrix3(), hm = new T.Vector3();
    function rigMesh(o, kind){
      var U = { uEC0: { value: new T.Vector3() }, uEC1: { value: new T.Vector3() }, uEX: { value: new T.Vector3() }, uEY: { value: new T.Vector3() }, uEZ: { value: new T.Vector3() }, uEye: { value: new T.Vector4(R, 0, 0, 0) } };
      [].concat(o.material).forEach(function(m){ var before = m.onBeforeCompile, key = m.customProgramCacheKey;
        m.onBeforeCompile = function(sh, r){ if (before) before.call(m, sh, r); for (var k in U) sh.uniforms[k] = U[k];
          sh.vertexShader = EYEV + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + EYECODE[kind]); };
        m.customProgramCacheKey = function(){ return (key ? key.call(m) : '') + '-eye-' + kind; }; m.needsUpdate = true; });
      o.onBeforeRender = function(){ // the head's place this frame, in the mesh's own space after skinning
        m4.copy(o.matrixWorld).invert().multiply(head.matrixWorld); m3.setFromMatrix4(m4);
        U.uEC0.value.copy(c[0]).applyMatrix4(m4); U.uEC1.value.copy(c[1]).applyMatrix4(m4);
        hm.setFromMatrixScale(m4); U.uEye.value.x = R * hm.x;
        U.uEX.value.copy(ax[0]).applyMatrix3(m3).normalize(); U.uEY.value.copy(ax[1]).applyMatrix3(m3).normalize(); U.uEZ.value.copy(ax[2]).applyMatrix3(m3).normalize();
        U.uEye.value.y = E.blink * 1.15; U.uEye.value.z = E.yaw; U.uEye.value.w = E.pitch;
      };
    }
    rigMesh(eyes, 'eye');
    model.traverse(function(o){ if (!o.isSkinnedMesh || o === eyes || !o.material) return; var n = [].concat(o.material).map(function(m){ return m.name || ''; }).join(' ') + ' ' + o.name;
      if (/Human\.body|eyelash/i.test(n)) rigMesh(o, 'lid'); });
  }
  // blinks every few seconds (sometimes twice), and small jumps of the gaze with steady looks between them (saccades);
  // a look that turns the eyes far also turns them back, and the lids follow the eyes down a little
  function eyeTick(av, time, dt, mood){
    var E = av.eyes; if (!E) return;
    if (!(dt > 0) || dt > .25) dt = 1 / 60;
    if (E.force){ E.blink = E.force.blink || 0; E.yaw = E.force.yaw || 0; E.pitch = E.force.pitch || 0; return; }
    E.next -= dt; if (E.next <= 0){ E.shut = 0; E.next = 2.2 + Math.random() * 3.8; if (Math.random() < .18) E.twice = true; }
    if (E.shut >= 0){ E.shut += dt; var t = E.shut / .16; E.blink = t < .45 ? t / .45 : t < 1 ? 1 - (t - .45) / .55 : 0; if (t >= 1){ E.shut = -1; if (E.twice){ E.twice = false; E.next = .12; } } } else E.blink = 0;
    E.look -= dt; if (E.look <= 0){ E.look = .5 + Math.random() * 2.2; var far = Math.random() < .25; E.sx = (Math.random() - .5) * (far ? .5 : .18); E.sy = (Math.random() - .5) * (far ? .22 : .1) + (mood === 'down' ? -.18 : mood === 'up' ? .2 : 0); }
    var k = 1 - Math.exp(-dt * 38); E.yaw += (E.sx - E.yaw) * k; E.pitch += (-E.sy - E.pitch) * k;
    E.blink = Math.max(E.blink, clamp(-E.pitch * .6, 0, .25)); // looking down lowers the lids
  }
  var HR_OLD = .175;
  var PROPORTION = { head: 1.12, hand: 1.06, shoulder: .88, shoulderF: .84 };

  // ---- animation: every pose is a function of time; the idle depends on the tier's posture ----
  var POSES = ['idle', 'wave', 'thumbs', 'think', 'cheer', 'dance', 'flex', 'clap', 'point', 'facepalm', 'shrug', 'stomp', 'sweat',
    'shuffle', 'robot', 'knighthop', 'groove', 'win', 'lose', 'walk', 'run', 'stance'];
  var LOOP = { walk: 1, run: 1, stance: 1 }; // poses that hold for as long as they are asked for (no ease out)
  var DUR = 2.4;
  // drive the model's skeleton (MakeHuman "game engine" rig) from the pose numbers above. The numbers were written for
  // a figure seen with its own left arm on screen-left ("L" = the character's right side, at -x), so L maps to *_r bones.
  // Every bone turns relative to its rest pose, with the same local axes as in Blender: upperarm X swings forward,
  // Z raises (left) or lowers (right) from the A-pose; lowerarm and calf X bend; thigh X swings back; spine/neck X lean forward.
  var REST_OUT = .84;
  var CURL = [.18, .3, .22], CURL2 = [.06, .05, .03]; // a resting hand: each joint bends a little, the little finger most
  var ELBOW = .55; // the pose numbers were written for a drawn figure; the real forearm needs about half the bend (checked by hand position) // the A-pose: arms rest about 48 degrees out from the body
  var _e, _q, _q2;
  function rot(av, name, x, y, z, order){
    var b = av.bones[name]; if (!b) return;
    _e.set(x || 0, y || 0, z || 0, order || 'XYZ'); _q.setFromEuler(_e);
    if (av.sink && av.sink(name, _q)) return; // the motion layer takes the big bones and blends them itself
    if (av._ease < 1){ _q2.copy(av.rest[name]).multiply(_q); b.quaternion.slerp(_q2, av._ease); } // glide toward the pose
    else b.quaternion.copy(av.rest[name]).multiply(_q);
  }
  function set(av, k, pose){
    av.root.rotation.y = av.baseYaw + (pose.spin || 0);
    if (!av.bones) return; // still loading
    if (!_e){ _e = new av.T.Euler(); _q = new av.T.Quaternion(); _q2 = new av.T.Quaternion(); }
    if (av.sink) av.sinkBob = pose.bob || 0; else if (av.model) av.model.position.y = (pose.bob || 0);
    rot(av, 'spine_01', 0, pose.hy || 0, 0);
    rot(av, 'spine_02', (pose.sx || 0) * .5, (pose.sy || 0) * .5, -(pose.sz || 0) * .5);
    rot(av, 'spine_03', (pose.sx || 0) * .5, (pose.sy || 0) * .5, -(pose.sz || 0) * .5);
    rot(av, 'neck_01', (pose.nx || 0) * .5, (pose.ny || 0) * .5, -(pose.nz || 0) * .5);
    rot(av, 'head', (pose.nx || 0) * .5, (pose.ny || 0) * .5, -(pose.nz || 0) * .5);
    var arm = function(sfx, v, sgn){ v = v || [0, .15, .2]; rot(av, 'upperarm_' + sfx, v[0], sgn * (v[3] || 0), sgn * ((v[1] || 0) - REST_OUT), 'ZXY'); rot(av, 'lowerarm_' + sfx, (v[2] || 0) * ELBOW, 0, 0); };
    arm('r', pose.L, -1); arm('l', pose.R, 1);
    // fingers: open hands, or curled into fists (pose.fist 0..1)
    fingers(av, pose.fist || 0, false);
    if (pose.thumb){ ['index', 'middle', 'ring', 'pinky'].forEach(function(n){ for (var j = 1; j <= 3; j++) rot(av, n + '_0' + j + '_l', pose.thumb * (j === 1 ? 1.35 : 1.45), 0, 0); }); rot(av, 'thumb_01_l', -.15, 0, .25); rot(av, 'thumb_02_l', -.1, 0, 0); rot(av, 'thumb_03_l', -.15, 0, 0); }
    // a hanging hand turns its palm to the thigh and falls straight; a raised one keeps the line of the forearm
    [['r', pose.L, -1], ['l', pose.R, 1]].forEach(function(q){ var v = q[1] || [0, .15, 0], k = clamp(1.3 - Math.abs(v[0]) * 1.6 - Math.max(0, v[1] - .15) * 1.6 - Math.max(0, v[2]) * 1.2 - Math.abs(v[3] || 0) * .8, 0, 1) * (1 - (pose.fist || 0)); rot(av, 'hand_' + q[0], -.34 * k, q[2] * .22 * k, q[2] * .12 * k); });
    var leg = function(sfx, v){ v = v || [0, 0]; rot(av, 'thigh_' + sfx, v[0] || 0, 0, -(v[2] || 0)); rot(av, 'calf_' + sfx, v[1] || 0, 0, 0); rot(av, 'foot_' + sfx, v[4] === undefined ? -((v[0] || 0) + (v[1] || 0)) * .5 + (pose.toes || 0) : v[4] - (v[0] || 0) - (v[1] || 0), v[3] || 0, (v[2] || 0) * .8); };
    leg('r', pose.lL); leg('l', pose.lR);
  }
  // ---- faces: an expression for each pose, a friendly half smile at rest, and a moving mouth while the voice talks ----
  var FACE = { idle: { smile: .28 }, wave: { smile: .9, browsUp: .3 }, thumbs: { smile: 1 }, think: { frown: .15, browsUp: .55 },
    cheer: { smile: 1, open: .35, browsUp: .4 }, dance: { smile: .9 }, flex: { smile: .7, browsUp: .2 }, clap: { smile: 1, open: .2 },
    point: { smile: .6, browsUp: .25 }, facepalm: { frown: .8 }, shrug: { frown: .3, browsUp: .9 }, stomp: { frown: .7 }, sweat: { frown: .6, browsUp: .7 },
    shuffle: { smile: .9 }, robot: { smile: .3 }, knighthop: { smile: 1, open: .25 }, groove: { smile: 1 }, win: { smile: 1, open: .45, browsUp: .5 },
    lose: { frown: 1, browsUp: .35 }, walk: { smile: .35 }, run: { smile: .2, open: .2 }, stance: { smile: .15, browsUp: .1 } };
  var TALK = {};   // voice key -> when its line ends (ms)
  var nowMs = function(){ return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); };
  if (typeof addEventListener === 'function') addEventListener('squareless-say', function(e){ var d = e && e.detail; if (d && d.who) TALK[d.who] = d.end ? 0 : nowMs() + (d.ms || 2000); });
  function face(av, name, time){
    if (av.eyes){ eyeTick(av, time, time - (av._et === undefined ? time : av._et), name === 'think' ? 'up' : name === 'lose' || name === 'facepalm' ? 'down' : ''); av._et = time; }
    if (!av.morphs || !av.morphs.length) return;
    var want = FACE[name] || FACE.idle, f = av.face, k = av._ease < 1 ? Math.min(1, av._ease * 1.6) : 1;
    ['smile', 'frown', 'browsUp'].forEach(function(n){ var w = want[n] || 0; f[n] = f[n] === undefined ? w : f[n] + (w - f[n]) * k; });
    var talking = av.voiceKey && TALK[av.voiceKey] > nowMs();
    // syllable-like mouth flaps: two rhythms mixed, never fully shut, never wider than a laugh
    var flap = talking ? .12 + .5 * Math.abs(Math.sin(time * 14.3)) * (.65 + .35 * Math.sin(time * 3.7)) : 0;
    f.open = Math.max(want.open || 0, flap);
    if (talking) f.smile *= .6;
    av.morphs.forEach(function(o){ var d = o.morphTargetDictionary, I = o.morphTargetInfluences;
      for (var n in d) I[d[n]] = n === 'open' ? f.open : (f[n] || 0); });
  }
  // which recorded move plays for a pose; the others stay drawn (above) but go through the same blending
  var CLIPS = { cheer: 'fistpump', dance: 'dance', clap: 'clap', point: 'point', shuffle: 'shuffle', groove: 'groove', win: 'winjump', lose: 'hurt', run: 'run', stance: 'guard', stomp: 'tantrum' };
  function clipFor(av, name){ if (name === 'idle') return !av.idle && !av.carry && av.posture >= .3 && av.posture < .85 && !(av.spec && av.spec.skin) ? 'stand' : ''; return CLIPS[name] || ''; }
  // a drawn pose as a source for the motion layer
  function drawnPose(av, get){
    return function(M){ var o = get(); for (var i = 0; i < M.L.length; i++) M.L[i] = i % 4 === 3 ? 1 : 0; av.sink = M.setTurn; av._ease = 1; animatePose(av, o.name, o.t, o.time, true); av.sink = null; M.R[1] = av.sinkBob || 0; };
  }
  function animate(av, name, t, time){
    name = name || 'idle';
    var M = MOTION && av.ready && GLOBAL.ChessTwoMotion3D ? av.motor || (av.motor = GLOBAL.ChessTwoMotion3D.createMotor(av.T, av, MOTION)) : null;
    if (!M){ animatePose(av, name, t, time); face(av, name, time || 0); looksTick(av, time); return; }
    if (av.baseYaw === undefined) av.baseYaw = 0;
    var dt = av._mt === undefined ? -1 : time - av._mt, jump = !(dt >= 0 && dt < .25), clip = clipFor(av, name); av._mt = time;
    if (av.model) av.model.position.y = 0;
    av._pose = { name: name, t: t, time: time };
    if (jump || av._mn !== name || t < (av._mts || 0) - .3){
      if (jump) M.snap();
      if (clip) M.play(clip, { at: jump ? (LOOP[name] || name === 'idle' ? time : t) : 0, blend: jump ? 0 : .3 }); else M.pose(av._drawn || (av._drawn = drawnPose(av, function(){ return av._pose; })), .3);
      if (!clip) M.clip = null;
    } else if (clip && M.done()) M.play(clip, { blend: .3 });
    av._mn = name; av._mts = t; av._ease = jump ? 1 : 1 - Math.exp(-dt * 10);
    M.pos.x = M.pos.z = 0; M.yaw = 0; M.look = null; M.feet = name === 'stance' ? 1 : 0; M.posture = name === 'stance' ? clamp((.45 - av.posture) * .3, 0, .16) : 0;
    av.root.rotation.y = av.baseYaw;
    if (clip) fingers(av, name === 'stance' || name === 'run' || name === 'win' || name === 'cheer' ? 1 : name === 'point' ? .12 : .25, name === 'point');
    M.step(jump ? 0 : dt); if (av.sway) av.sway(jump ? 0 : dt); if (jump){ M.pos.x = M.pos.z = 0; }
    petIdle(av, time); face(av, name, time || 0); looksTick(av, time);
  }
  function looksTick(av, time, ring){ if (av.looks) GLOBAL.ChessTwoLooks.tick(av, time || 0, ring); }
  // hands for recorded moves: open, curled, or one finger out for a point (the pointing hand is the right one, *_r)
  function fingers(av, f, point){
    if (!_e){ _e = new av.T.Euler(); _q = new av.T.Quaternion(); _q2 = new av.T.Quaternion(); }
    ['l', 'r'].forEach(function(sfx){ var sgn = sfx === 'l' ? 1 : -1;
      ['index', 'middle', 'ring', 'pinky'].forEach(function(fn, i){ var c = point && sfx === 'r' ? (i ? 1 : 0) : av.grip && sfx === 'l' ? Math.max(f, .78) : f, open = (point && sfx === 'r' && !i ? .15 : 1) * (1 - c); for (var j = 1; j <= 3; j++) rot(av, fn + '_0' + j + '_' + sfx, open * (CURL[j - 1] + i * CURL2[j - 1]) + c * (j === 1 ? 1.35 : 1.45), 0, 0); });
      var tf = point && sfx === 'r' ? 1 : av.grip && sfx === 'l' ? Math.max(f, .7) : f; rot(av, 'thumb_01_' + sfx, .2, 0, -sgn * (.42 + .1 * tf)); rot(av, 'thumb_02_' + sfx, .1 + tf * .45, 0, 0); rot(av, 'thumb_03_' + sfx, .12 + tf * .5, 0, 0); // the thumb lies along the palm; left where the model has it, it stuck out like a claw
    });
  }
  // faces in the ring: set jaws, winces, dazed looks
  var FIGHT_FACE = { guard: { frown: .25, browsUp: 0 }, strike: { frown: .7, open: .18 }, cover: { frown: .6 }, stun: { frown: .7, open: .4, browsUp: .6 }, fall: { frown: .5, open: .7, browsUp: .9 }, floor: { frown: .4, open: .3, browsUp: .4 },
    getup: { frown: .8 }, taunt: { smile: .75, browsUp: .5, open: .12 }, party: { smile: 1, open: .4, browsUp: .4 }, enter: { smile: .15, open: .15 }, emote: { smile: .8, browsUp: .3 } };
  function fightFace(av, state, dt){
    if (av.eyes) eyeTick(av, nowMs() / 1000, dt, state === 'floor' || state === 'fall' ? 'down' : '');
    if (!av.morphs || !av.morphs.length) return; var want = FIGHT_FACE[state] || FIGHT_FACE.guard, f = av.face, k = 1 - Math.exp(-(dt || .016) * 16), time = nowMs() / 1000, talking = av.voiceKey && TALK[av.voiceKey] > nowMs();
    ['smile', 'frown', 'browsUp', 'open'].forEach(function(n){ var w = want[n] || 0; if (n === 'open' && talking) w = Math.max(w, .12 + .5 * Math.abs(Math.sin(time * 14.3)) * (.65 + .35 * Math.sin(time * 3.7))); f[n] = (f[n] || 0) + (w - (f[n] || 0)) * (n === 'open' && talking ? 1 : k); });
    av.morphs.forEach(function(o){ var d = o.morphTargetDictionary, I = o.morphTargetInfluences; for (var n in d) I[d[n]] = f[n] || 0; });
  }
  function animatePose(av, name, t, time, sunk){
    if (av.baseYaw === undefined) av.baseYaw = 0;
    // frame to frame the bones glide toward each new pose (about 70 ms), so switching poses never snaps
    var dt = av._lt === undefined ? 0 : time - av._lt; av._lt = time;
    if (!sunk) av._ease = dt > 0 && dt < .2 ? 1 - Math.exp(-dt * 10) : 1;
    var P = av.posture, s = Math.sin;
    // idle: the chud hunches, trembles and glances around; higher tiers stand tall with a slow breath
    // the chud shivers: a slow, soft shiver (a fast one aliased into jerks at 30 to 60 frames a second)
    var tremble = (1 - P) * .03 * (s(time * 7.3) * .7 + s(time * 11.1) * .3) * (1 - P);
    // (overnight) a living idle: a slow breath in the chest, the weight shifting hip to hip, the head glancing around
    var base = { bob: s(time * 2.1) * .004, sx: .2 * (1 - P) + tremble + .012 * s(time * 1.7), sz: tremble * .5, nx: -.18 * (1 - P) + .05 * s(time * 1.3),
      ny: (1 - P) * .45 * s(time * .9) * (s(time * .37) > .3 ? 1 : .2) + P * .07 * s(time * .45), hy: .03 * s(time * .6),
      // arms hang at the sides with a soft bend (the rig's rest pose holds the forearms out in front: "zombie arms")
      L: [-.06 + .02 * s(time * .8), .13, -.72 + .03 * s(time * 1.7)], R: [-.05 - .02 * s(time * .8), .13, -.72 + .03 * s(time * 1.7)],
      lL: [-.01, .02, .075], lR: [-.05, .1, -.06, .12] };
    if (P >= .85){ base.L = [.2, .7, 1.9]; base.R = [.2, .7, 1.9]; } // hands on hips
    if (P < .1){ base.L = [.75, .05, 2.2 + tremble * 4]; base.R = [.75, .05, 2.2 - tremble * 4]; } // arms wrapped round itself, shivering
    if (av.looks) GLOBAL.ChessTwoLooks.base(av, base, time);
    // something worth showing is held up in front, and the other arm hangs free
    if (av.carry){ base.R = [.34 + .015 * s(time * 1.1), .10, .62 + .02 * s(time * 1.7), .02]; if (Math.abs(base.L[3] || 0) > .3 || base.L[2] > .6) base.L = [-.06, .13, -.72]; }
    var w = LOOP[name] ? clamp(t / .2, 0, 1) : clamp(Math.min(t / .25, (DUR - t) / .35), 0, 1);
    if (name === 'idle' || !name){ set(av, 1, base); petIdle(av, time); return; }
    var e = w, p = {}, k;
    for (k in base) p[k] = base[k];
    var mix = function(a, b){ return [0, 1, 2, 3].map(function(i){ var v = a[i] || 0; return v + ((b[i] || 0) - v) * e; }); };
    var num = function(a, b){ return a + (b - a) * e; };
    switch (name){
      case 'wave': p.R = mix(base.R, [0, 2.6, .6 + s(t * 13) * .5]); p.sz = num(p.sz, -.06); break;
      case 'thumbs': p.thumb = e; p.R = mix(base.R, [.52 + .05 * s(Math.min(1, t * 2.5) * Math.PI), .11, .88, .03]); p.nx = num(p.nx, .07 * s(Math.min(1, t * 1.6) * Math.PI * 2)); p.sz = num(p.sz, -.03); break;
      case 'think': p.L = mix(base.L, [.40, .12, .76, 1.32]); p.R = mix(base.R, [.35, 0, 2.73, .56]); p.fist = num(0, .55); p.nx = num(p.nx, .1); p.nz = num(0, .08 + .03 * s(t * 1.4)); p.ny = num(p.ny, .12 * s(t * .9)); break;
      case 'cheer': p.L = mix(base.L, [0, 2.8, .2]); p.R = mix(base.R, [0, 2.8, .2]); p.bob += Math.abs(s(t * 9)) * .05 * e; p.sx = num(p.sx, -.1); break;
      case 'dance': p.L = mix(base.L, [.5 + s(t * 8) * .6, 1.2, 1.4]); p.R = mix(base.R, [.5 - s(t * 8) * .6, 1.2, 1.4]); p.hz = s(t * 8) * .12 * e; p.bob += Math.abs(s(t * 8)) * .025 * e; break;
      case 'flex': { var fx = .08 * s(t * 3.2); p.fist = e; p.L = mix(base.L, [.56, 1.57, 1.74 + fx, -1.12]); p.R = mix(base.R, [.56, 1.57, 1.74 + fx, -1.12]); p.sx = num(p.sx, -.08); p.ny = num(0, .3 * s(t * 1.6)); break; }
      case 'clap': { var c = Math.abs(s(t * 11)); p.L = mix(base.L, [1.3, .25 - c * .2, 1.2]); p.R = mix(base.R, [1.3, .25 - c * .2, 1.2]); break; }
      case 'point': p.R = mix(base.R, [1.5, .1, .05]); p.sx = num(p.sx, .05); p.sy = num(0, -.2); break;
      case 'facepalm': p.fist = num(0, .2); p.R = mix(base.R, [1.27, .46, 2.19, -.03]); p.nx = num(p.nx, .3); p.sx = num(p.sx, .08); p.ny = .1 * s(t * 2.6) * e; break;
      case 'shrug': { var up = s(clamp(t / 1.1, 0, 1) * Math.PI) * .06; p.fist = num(0, .05); p.L = mix(base.L, [.36, .08 + up, 1.23, -.76]); p.R = mix(base.R, [.36, .08 + up, 1.23, -.76]); p.nz = num(0, .14); p.ny = num(p.ny, .1 * s(t * 2.2)); p.bob += up * .1 * e; break; }
      case 'stomp': { var st = s(t * 13) > 0; p.lL = [st ? .5 * e : 0, st ? .6 * e : 0]; p.lR = [!st ? .5 * e : 0, !st ? .6 * e : 0]; p.L = mix(base.L, [.3, .4, 1.8]); p.R = mix(base.R, [.3, .4, 1.8]); p.sx = num(p.sx, .12); break; }
      case 'sweat': { var wipe = s(clamp((t - .35) / .8, 0, 1) * Math.PI); p.fist = num(0, .25); p.R = mix(base.R, [1.42, 1.56 + .2 * wipe, 2.19 - .1 * wipe, -.91]); p.nx = num(p.nx, .05); p.ny = num(0, -.1 * wipe); break; }
      // dance emotes: big, rhythmic, full-body moves
      case 'shuffle': { var b = s(t * 10); p.lL = [b > 0 ? .35 * e : -.1 * e, .2 * e]; p.lR = [b < 0 ? .35 * e : -.1 * e, .2 * e]; p.hz = b * .1 * e; p.L = mix(base.L, [.9 + b * .5, .4, 1.6]); p.R = mix(base.R, [.9 - b * .5, .4, 1.6]); p.bob += Math.abs(b) * .02 * e; break; }
      case 'robot': { var q = Math.floor(t * 3), kq = clamp((t * 3 - q) * 3, 0, 1), up2 = [.5, 1.57, 1.3, -1.12], dn2 = [.88, 1.5, 1.07, 1.72], ra = q % 2 ? up2 : dn2, rb = q % 2 ? dn2 : up2, lp = function(a, b){ return a.map(function(v, i){ return v + (b[i] - v) * kq; }); };
        p.fist = num(0, .3); p.R = mix(base.R, lp(ra, rb)); p.L = mix(base.L, lp(rb, ra)); p.ny = num(0, (q % 2 ? 1 : -1) * .3 * (kq * 2 - 1)); p.sx = num(p.sx, 0); break; }
      case 'knighthop': { var ph = (t * 1.6) % 1, hop = Math.max(0, s(ph * Math.PI)); p.bob += hop * .12 * e; p.spin = (Math.floor(t * 1.6) % 2 ? 1 : -1) * Math.PI / 2 * e * (ph > .5 ? 1 : ph * 2); p.lL = [-.5 * hop * e, 1.0 * hop * e]; p.lR = [-.5 * hop * e, 1.0 * hop * e]; p.L = mix(base.L, [.4, 1.2, .6]); p.R = mix(base.R, [.4, 1.2, .6]); break; }
      case 'groove': { var g = s(t * 7); p.hy = g * .3 * e; p.sz = g * .15 * e; p.L = mix(base.L, [0, 2.4 + g * .3, .8]); p.R = mix(base.R, [1.4, .4 - g * .3, 1.8]); p.bob += Math.abs(s(t * 7)) * .03 * e; p.lL = [g * .2 * e, .3 * e]; p.lR = [-g * .2 * e, .3 * e]; break; }
      case 'win': p.L = mix(base.L, [0, 2.9, .1]); p.R = mix(base.R, [0, 2.9, .1]); p.bob += Math.abs(s(t * 7)) * .07 * e; p.spin = s(t * 3) * .3 * e; break;
      // walking and running on to the stage, then the fighting stance for the battle
      case 'walk': { // an ordinary walk: hips, knees and feet follow the curves of a measured human stride, and the hips ride on the standing foot
        var ph = time * .92, gait = function(f){ f = ((f % 1) + 1) % 1; var g = function(c, w){ var d = Math.abs(f - c); d = Math.min(d, 1 - d) / w; return Math.exp(-d * d); };
          return { hip: -(.11 + .33 * Math.cos((f + .07) * 6.2832)), knee: .07 + .2 * g(.14, .09) + 1.0 * g(.73, .125), foot: -.26 * g(0, .06) + .7 * g(.62, .1) - .14 * g(.9, .08) }; };
        var gL = gait(ph), gR = gait(ph + .5), f0 = ((ph % 1) + 1) % 1, low = function(g){ var y = .235 * Math.cos(g.hip) + .215 * Math.cos(g.hip + g.knee), fs = Math.sin(g.foot), fc = Math.cos(g.foot); return y + Math.max(.045 * fc - .035 * fs, .045 * fc + .085 * fs); };
        var stand = f0 < .5 ? gL : gR, H = low(stand) + (low(gait(0)) - low(gait(.5))) * (f0 % .5) * 2; // the height of the hips, the same as one foot hands over to the other
        [gL, gR].forEach(function(g){ for (var i = 0; i < 40 && low(g) > H; i++) if (g.hip + g.knee < .04) g.hip -= .012; else g.knee += .02; }); // a leg that would go through the floor bends instead
        p.lL = [gL.hip, gL.knee, .03, 0, gL.foot]; p.lR = [gR.hip, gR.knee, -.02, .04, gR.foot]; p.bob = H - .495;
        var sw = Math.cos((ph + .02) * 6.2832); p.L = [-.06 - .3 * sw, .1, -.62 + .16 * Math.max(0, -sw) + .1]; p.R = [-.06 + .3 * sw, .1, -.62 + .16 * Math.max(0, sw) + .1];
        p.hy = .09 * sw; p.sy = -.16 * sw; p.ny = .06 * sw; p.sx = .035 + .12 * (1 - P); p.nx = -.03 - .08 * (1 - P); p.sz = .02 * s(ph * 6.2832); p.fist = .3; break; }
      case 'run': { var rn = s(time * 13); p.fist = .7; p.lL = [rn * .8, .3 + Math.max(0, -rn) * 1.1]; p.lR = [-rn * .8, .3 + Math.max(0, rn) * 1.1]; p.L = [-rn * .9, .15, 1.5]; p.R = [rn * .9, .15, 1.5];
        p.bob = Math.abs(rn) * .035; p.sx = .28; p.nx = -.15; p.ny = 0; p.sz = 0; break; }
      case 'stance': { // fists up, feet apart, weight forward; the chud's fists shake and its knees knock
        var br = s(time * 2.4) * .008, sh = (1 - P) * .035 * s(time * 8.5); p.fist = .9;
        p.lL = [-.25, .35, -.14]; p.lR = [.3, .4, .14]; p.bob = -.025 + br; p.sx = .14 + .1 * (1 - P); p.sy = .22; p.sz = sh;
        p.L = [.95 + .1 * (1 - P), .35, 2.1 + .4 * (1 - P) + sh * 3]; p.R = [1.05 + .1 * (1 - P), .3, 1.5 + .4 * (1 - P) - sh * 3]; p.nx = -.12 + .1 * (1 - P); p.ny = -.18 + (1 - P) * .3 * s(time * .9); break; }
      case 'lose': p.sx = num(p.sx, .5); p.nx = num(p.nx, .5); p.L = mix(base.L, [0, .05, .1]); p.R = mix(base.R, [0, .05, .1]); p.bob -= .02 * e; break;
    }
    set(av, e, p); petIdle(av, time);
  }
  function petIdle(av, time){
    var J = av.j;
    if (J.pet){ J.pet.position.y = Math.abs(Math.sin(time * 4)) * .03; J.pet.rotation.z = Math.sin(time * 4) * .08; }
    if (J.flame){ var f = .8 + .3 * Math.sin(time * 40); J.flame.scale.set(f, f * 1.3, f); }
  }


  // ---- the light on every stage, in one place (overnight fix for players that looked lit up or glowing) ----
  // The light numbers below are written for a surface: one of colour a facing a light of intensity i comes out a * i, and the
  // film tone curve (ACES, exposure / 0.6) turns anything much above 1 into near white. The single-avatar stage (the
  // showcases, the shop, the character page, you in the corner of the game) had key 1.6 + sky .55 + room light .9 on
  // cloth: about 2.2 on a light shirt, so it came out white and looked highlighted. Now a key-lit light surface sums to
  // about 1.5 and its shadow side to about .65, the same on every stage. tools/check.mjs measures it in Chrome.
  // (r188) lights are in physical units now: the same picture needs the old numbers times pi, done where they are set.
  var PI = Math.PI;
  var LIGHT = { exposure: 1.0, envSkin: .16, envCloth: .3, envMetal: .85,
    single: { sky: .2, key: 1.12, fill: .16, rim: .42 }, battle: { sky: .3, key: .55, fill: .15, spot: .7 } };
  // ---- a stage: one WebGL renderer drawing avatars into ordinary 2D canvases ----
  var SHADOW = 1024;
  // which parts of a player throw and take shadows (thin lashes, brows and lights don't); the ring sets and clears its own
  function shadowed(av, on){
    if (av._shadowed === on || !av.root) return; av._shadowed = on;
    av.root.traverse(function(q){ if (!q.isMesh) return; var m = q.material || {}, no = m.transparent || /lash|brow|high.?poly/i.test(m.name || ''); q.castShadow = on && !no; q.receiveShadow = on; });
  }
  // soft round textures: a contact shadow, a floor glow, a spotlight pool
  function radial(T, stops){
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(function(s){ g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  var envP = null;
  // studio-style reflected light (three.js RoomEnvironment, MIT), loaded the first time a stage is made
  var ROOMS = new WeakMap(); // one room per renderer: the single player's stage and the ring share it
  function roomEnv(T, renderer, scene){
    if (!envP) envP = (T.RoomEnvironment ? Promise.resolve() : script(BASE + 'vendor/RoomEnvironment.js')).then(function(){ return true; }, function(){ return false; });
    return envP.then(function(ok){
      if (!ok || !T.RoomEnvironment) return;
      try { var tex = ROOMS.get(renderer); if (!tex){ var pm = new T.PMREMGenerator(renderer); tex = pm.fromScene(new T.RoomEnvironment(), .04).texture; pm.dispose(); ROOMS.set(renderer, tex); } scene.environment = tex; } catch (e) {}
    });
  }
  // the battle column: you in front, seen from behind, your opponent further back facing you (numbers checked in tools/avatars/battle.py)
  // A model faces +z at yaw 0, so yaw θ faces (sin θ, cos θ). You stand with your back to the camera and face your
  // opponent, turned a little to the right of the straight line (Yasseen's ask); your opponent faces you.
  var yawToward = function(a, b){ return Math.atan2(b.x - a.x, b.z - a.z); };
  var BATTLE = { near: { x: -.06, z: .5 }, far: { x: .07, z: -1.05, yaw: -.2 }, cam: [0, 1.42, 2.2], look: [0, .5, -.4], fov: 31 };
  BATTLE.near.yaw = yawToward(BATTLE.near, BATTLE.far) - .3;
  // a wide strip (phones, above the board): you bottom left from behind, your opponent back right facing you
  var BATTLE_WIDE = { near: { x: -.42, z: .45 }, far: { x: .45, z: -.7, yaw: -.55 }, cam: [0, .88, 2.15], look: [0, .58, -.25], fov: 30 };
  BATTLE_WIDE.near.yaw = yawToward(BATTLE_WIDE.near, BATTLE_WIDE.far) - .15;
  // you on your own (a single canvas beside the board): from behind, turned right toward the board
  var BACK_YAW = Math.PI - .55;

  // The first drawing of a scene stops the page while shaders are built and pictures go to the graphics card. This does all of
  // it before that drawing: in pieces of a few milliseconds (one new shader at most), each sent only when the card is done with the one
  // before, and at the end one drawing that nobody sees. The page goes on meanwhile.
  // list: [{ o: object, scene: whose lights and room count, cam, as: function(run) that sets the renderer up as the drawing will,
  // draw: true to draw it once unseen }]. Resolves when all is built, after 12 seconds at the latest (then the drawing does the rest).
  function prepare(T, renderer, list){
    return new Promise(function(done){
      var gl = renderer.getContext(), had = new Set(renderer.info.programs), work = [], seen = new Set(), end = nowMs() + 12000;
      var fresh = function(){ return renderer.info.programs.filter(function(p){ return !had.has(p); }); };
      function pictures(m){ for (var k in m){ var t = m[k]; if (t && t.isTexture && t.image && !t.isRenderTargetTexture && !seen.has(t)){ seen.add(t); if (t.version > 0) renderer.initTexture(t); return true; } } return false; }
      // the card has done all it was given
      function idle(then){ var s = null; try { s = gl.fenceSync && !gl.isContextLost() ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; gl.flush(); } catch (e) {}
        (function look(){ if (!s || nowMs() > end || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED){ if (s) gl.deleteSync(s); then(); } else setTimeout(look, 4); })(); }
      list.forEach(function(e){ e.o.traverse(function(q){ if (!(q.isMesh || q.isPoints || q.isLine || q.isSprite)) return; var ms = Array.isArray(q.material) ? q.material : [q.material];
        work.push(function(){ if (ms.some(function(m){ return m && pictures(m); })) return false; // one picture at a time
          var kids = q.children; q.children = []; try { e.as(function(){ renderer.compile(q, e.cam, e.scene); }); } finally { q.children = kids; } return true; }); }); });
      // run the pieces in turn, then the next step
      function pieces(l, then){ try { for (var t0 = nowMs(), n = renderer.info.programs.length; l.length && nowMs() - t0 < 8 && renderer.info.programs.length === n;) if (l[0]() !== false) l.shift(); } catch (e) { l.length = 0; }
        if (nowMs() > end) return done(); idle(function(){ if (l.length) setTimeout(function(){ pieces(l, then); }, 0); else then(); }); }
      function built(then){ if (nowMs() > end) done(); else if (fresh().every(function(p){ return p.isReady(); })) then(); else setTimeout(function(){ built(then); }, 16); }
      pieces(work, function(){ built(function(){
        pieces(fresh().map(function(p){ return function(){ p.getUniforms(); p.getAttributes(); }; }), function(){
          pieces(list.filter(function(e){ return e.draw; }).map(function(e){ return function(){ e.as(function(){ renderer.render(e.scene, e.cam); }); }; }), done); }); }); });
    });
  }
  // f, run later with the canvas set up as it is now
  function later(ctx, f){ var m = ctx.getTransform ? ctx.getTransform() : null; return function(){ ctx.save(); if (m) ctx.setTransform(m); try { f(); } finally { ctx.restore(); } }; }
  function createStage(T, opts){
    opts = opts || {};
    var canvas = document.createElement('canvas'), renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); }
    catch (e) { try { NO3D = !document.createElement('canvas').getContext('webgl2'); } catch (e2) { NO3D = true; } return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.exposure; // film-like light, not overexposed (see LIGHT)
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .05, 30);
    var lit = Promise.race([roomEnv(T, renderer, scene), new Promise(function(r){ setTimeout(r, 1500); })]);
    var hemi = new T.HemisphereLight(0xfff4e8, 0x2a2e3a, .55 * PI); scene.add(hemi);
    var key = new T.DirectionalLight(0xfff1e0, 1.6 * PI); key.position.set(1.75, 2.75, 2.0); scene.add(key);
    // the key light throws real, soft shadows: under the chin and the hair, from the arms, onto the floor. One figure in a small
    // box of light, so a small map is enough.
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; key.target.position.set(0, .5, 0); scene.add(key.target);
    var sm = MODEL_DIR === 'avatars3d/m/' ? SHADOW / 2 : SHADOW; key.shadow.mapSize.set(sm, sm); // phones: a quarter of the shadow's pixels
    key.shadow.radius = 3.2; key.shadow.bias = -.0011; key.shadow.normalBias = .013;
    { var sc = key.shadow.camera; sc.left = -.62; sc.right = .62; sc.top = .68; sc.bottom = -.68; sc.near = 1.8; sc.far = 5.6; }
    // a cool light from behind draws the edge of the shoulders and hair off the dark page; low enough never to read as a glow
    var rim = new T.DirectionalLight(0xbfd2ff, 0); rim.position.set(-1.5, 2.1, -2.2); scene.add(rim);
    var catcher = new T.Mesh(new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .42 }));
    catcher.material.onBeforeCompile = function(sh){ // the shadow on the floor fades out a step away from the feet
      sh.vertexShader = 'varying vec2 vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = position.xz;'); sh.fragmentShader = 'varying vec2 vF;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= 1.0 - smoothstep(.10, .52, length(vF * vec2(.8, 1.0)));\n#include <tonemapping_fragment>'); }; catcher.receiveShadow = true; catcher.position.y = .001; catcher.renderOrder = 1; scene.add(catcher);
    // a soft fill from the camera's side, so the shadow side of a face is never muddy (no rim light: it read as a glow)
    var fill = new T.DirectionalLight(0xe8eeff, LIGHT.single.fill * PI); fill.position.set(-1.8, 1.2, 2.2); scene.add(fill);
    var shadowTex = radial(T, [[0, 'rgba(0,0,0,.62)'], [.45, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
    var blob = function(r){ var m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })); m.position.y = .002; m.renderOrder = 1; return m; };
    var shadow = blob(.24); shadow.material.opacity = .7; scene.add(shadow);
    // the battle floor: a dark round stage that fades into the background, with a warm pool of light under each player
    var floorGroup = new T.Group();
    floorGroup.add(new T.Mesh(new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: radial(T, [[0, '#2c3a52'], [.5, '#162034'], [1, 'rgba(10,14,24,0)']]), transparent: true, depthWrite: false })));
    var pool = radial(T, [[0, 'rgba(255,214,140,.2)'], [.5, 'rgba(255,190,110,.07)'], [1, 'rgba(255,190,110,0)']]);
    var pools = {}, shadows = {};
    ['near', 'far'].forEach(function(k){
      var p = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, toneMapped: false }));
      p.position.set(BATTLE[k].x, .001, BATTLE[k].z); floorGroup.add(p); pools[k] = p;
      shadows[k] = blob(.32); shadows[k].position.set(BATTLE[k].x, .003, BATTLE[k].z); floorGroup.add(shadows[k]);
    });
    floorGroup.visible = false; scene.add(floorGroup);
    var spots = ['near', 'far'].map(function(k){
      var L = new T.SpotLight(0xffe2b8, LIGHT.battle.spot * PI, 0, .55, .6, 0); L.position.set(BATTLE[k].x + .6, 3.2, BATTLE[k].z + 1.2); L.target.position.set(BATTLE[k].x, .45, BATTLE[k].z);
      L.visible = false; scene.add(L); scene.add(L.target); return L;
    });
    var dpr = Math.min(2, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
    function size(w, h){ var pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr)); if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false); }
    function waitFor(av, again){ if (!av.ready && !av._waiting){ av._waiting = true; av.whenReady.then(function(){ av._waiting = false; if (av.ready) again(); }); } }
    // ---- the boxing ring (site/arena3d.js), used as soon as both models and the recorded motion are in ----
    var arena = null, ringLast = 0, slow = 0, seen = { near: {}, far: {} }, ctl = { q: startQuality(), scale: 1 };
    var asked = 0, ringHot = new WeakMap(), ringOn = false, room = null;
    function ringBattle(ctx, w, h, sides){
      if (!GLOBAL.ChessTwoArena3D || ringBattle.off || opts.ring === false) return false;
      var on = ['near', 'far'].filter(function(k){ return sides[k]; });
      if (!on.length) return false;
      if (!MOTION || !on.every(function(k){ return sides[k].av.ready; })){ // the players' pictures meanwhile: drawing one of them on the plain stage would build that stage's shaders for nothing
        asked = asked || nowMs(); if (stage.now || arena || nowMs() - asked > 5000) return false;
        on.forEach(function(k){ waitFor(sides[k].av, function(){}); }); return stills(ctx, w, h, sides); }
      try {
        if (!arena){
          arena = GLOBAL.ChessTwoArena3D.createArena(T, renderer, { fight: GLOBAL.ChessTwoFight3D, motion: GLOBAL.ChessTwoMotion3D, pack: MOTION, quality: ctl.q, env: function(sc){ room = roomEnv(T, renderer, sc); } });
          stage.fight = arena.fight; stage.arena = arena; waiting.splice(0).forEach(function(e){ arena.fight.event(e[0], e[1]); });
          arena.fight.on(function(e){ try { if (typeof CustomEvent === 'function' && GLOBAL.dispatchEvent) GLOBAL.dispatchEvent(new CustomEvent('squareless-fight', { detail: e })); } catch (x) {} });
        }
        ['near', 'far'].forEach(function(k){ arena.setSide(k, sides[k] ? sides[k].av : null); if (sides[k]) follow(k, sides[k]); });
        // the first picture waits for its shaders, and so does a new player's: the last picture stays, or their stills
        if (!stage.now && !on.every(function(k){ return ringHot.get(sides[k].av) === 2; })){
          var fresh = on.map(function(k){ return sides[k].av; }).filter(function(av){ return !ringHot.get(av); });
          if (fresh.length){ fresh.forEach(function(av){ ringHot.set(av, 1); }); Promise.resolve(room).then(function(){ var k = dpr * ctl.scale; return prepare(T, renderer, arena.toBuild(ctl.q, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)))); }).catch(function(){}).then(function(){ fresh.forEach(function(av){ ringHot.set(av, 2); }); }); }
          ringLast = 0; return ringOn || stills(ctx, w, h, sides); }
        ringOn = true;
        var now = nowMs(), real = ringLast ? (now - ringLast) / 1000 : 1 / 60; ringLast = now; govern(real, w, h); if (ctl.busy) return true;
        var dpr0 = dpr; dpr = dpr0 * ctl.scale; size(w, h); dpr = dpr0;
        arena.render(canvas.width, canvas.height, opts.step || Math.min(real, .05));
        ctx.clearRect(0, 0, w, h); ctx.drawImage(canvas, 0, 0, w, h);
        return true;
      } catch (e) { ringBattle.off = true; if (typeof console !== 'undefined') console.warn('boxing ring', e); try { if (arena) arena.dispose(); } catch (x) {} arena = null; stage.fight = null; renderer.setRenderTarget(null); renderer.toneMapping = T.ACESFilmicToneMapping; return false; }
    }
    // the page says what each player is doing in words ('run', 'stance', 'win', an emote); the match takes its cues from them
    function follow(k, s){
      var F = arena.fight, m = seen[k], n = s.name || 'idle', again = n !== m.name || (s.t || 0) < (m.t || 0) - .2; m.t = s.t || 0;
      if (!again) return; m.name = n;
      if (n === 'run'){ if (F.phase !== 'spar' || F.time - (F.startT || -9) > 3){ F.startT = F.time; F.event('start'); } }
      else if (n === 'stance'){ if (F.phase !== 'spar'){ F.startT = F.time; F.event('start'); } }
      else if (n === 'win'){ if (F.phase !== 'over') F.event('over', { winner: k }); }
      else if (n === 'lose'){ if (F.phase !== 'over') F.event('over', { winner: k === 'near' ? 'far' : 'near' }); }
      else if (n !== 'idle' && n !== 'walk'){ var av = s.av, o = { name: n, t: 0, time: 0 }, t0 = F.time; F.event('emote', { by: k, name: n, dur: DUR, fn: CLIPS[n] ? null : drawnPose(av, function(){ o.t = F.time - t0; o.time = F.time; return o; }), from: function(){ t0 = F.time; } }); }
    }
    // keep it smooth: when frames come late for a while, give up the costliest extra first
    // while the ring gets ready: both players' pictures on the dark floor
    function stills(ctx, w, h, sides){ (PICS || (PICS = pictureStage())).drawBattle(ctx, w, h, sides); return true; }
    function startQuality(){ return WEAK ? 2 : 3; } // duet-b: only a device that says it is weak starts a step lower
    function govern(real, w, h){
      if (real > .25) return; // a hidden tab or a pause, not a slow device
      slow = slow * .96 + (real > 1 / 45 ? 1 : 0) * .04; ctl.n = (ctl.n || 0) + 1;
      if (ctl.n < 90 || slow < .55 || ctl.busy) return; ctl.n = 0; slow = 0;
      if (ctl.q === 3) ctl.q = 2; else if (ctl.scale > .75) ctl.scale = .7; else if (ctl.q > 0) ctl.q--; else { stage.halfRate = true; return; }
      if (stage.now){ arena.setQuality(ctl.q); return; }
      // other sizes and other shaders are made ready first; the ring keeps its last picture for that moment and the page goes on
      var k = dpr * ctl.scale, W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)); if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
      ctl.busy = true; prepare(T, renderer, arena.toBuild(ctl.q, W, H)).catch(function(){}).then(function(){ ctl.busy = false; ringLast = 0; if (arena) arena.setQuality(ctl.q); });
    }
    // the same for one player on its own: a page that keeps drawing it late gets fewer shadow frames, then fewer pixels, then no shadow
    var one = { level: 0, slow: 0, n: 0, last: 0 };
    function paceOne(){ var now = nowMs(), d = now - one.last; one.last = now; if (d > 250 || d < 4) return; // a still picture, or two players in turn
      one.slow = one.slow * .96 + (d > 28 ? .04 : 0); if (++one.n < 75 || one.slow < .6 || one.level > 2) return; one.n = 0; one.slow = 0; one.level++; }
    // the light one player stands in (the battle's spots are off, the key light throws a shadow)
    function alone(){ key.castShadow = true; spots.forEach(function(L){ L.visible = false; }); }
    // a player's first picture here waits until its shaders are built; meanwhile the canvas keeps what it shows, or gets the player's still
    var hot = new WeakMap(), shown = new WeakMap(), want = new WeakMap();
    function warm(ctx, w, h, av, o){
      if (stage.now) return true;
      want.set(ctx, av); var H = hot.get(av), first = !H; if (H && H.done) return true;
      if (first) hot.set(av, H = { done: false, again: new Map() });
      H.again.set(ctx, later(ctx, function(){ if (want.get(ctx) === av) stage.draw(ctx, w, h, av, o); })); // a page that draws only once gets its picture too
      if (first) lit.then(function(){ shadowed(av, true); return prepare(T, renderer, [av.root, catcher, shadow].map(function(q){ return { o: q, scene: scene, cam: cam, draw: q === av.root, as: function(run){
        var c = key.castShadow, v = spots.map(function(L){ return L.visible; }), up = av.root.parent; alone(); if (up !== scene) scene.add(av.root); catcher.visible = shadow.visible = true; cam.position.set(0, .6, 2.45); cam.lookAt(0, .5, 0);
        try { run(); } finally { if (up !== scene){ scene.remove(av.root); if (up) up.add(av.root); } key.castShadow = c; spots.forEach(function(L, i){ L.visible = v[i]; }); } } }; })); })
        .catch(function(){}).then(function(){ H.done = true; var fs = Array.from(H.again.values()); H.again.clear(); fs.forEach(function(f){ try { f(); } catch (e) {} }); });
      if (!shown.get(ctx)) (PICS || (PICS = pictureStage())).draw(ctx, w, h, av, Object.assign({}, o, { late: function(){ return !shown.get(ctx); } }));
      return false;
    }
    var waiting = [];
    var stage = {
      renderer: renderer, scene: scene, BATTLE: BATTLE, fight: null, arena: null, halfRate: false, quality: ctl,
      now: !!opts.now, // true: every call draws at once, however long that takes (clips and tools count their pictures)
      // tell the match what happened on the board; kept until the ring is up
      fightEvent: function(type, data){ if (arena) arena.fight.event(type, data); else if (type === 'start' || type === 'over'){ waiting.length = 0; waiting.push([type, data]); } },
      // one avatar, full body. view 'front': it faces you (your opponent); 'back': seen from behind, a little to the side (you)
      draw: function(ctx, w, h, av, o){
        o = o || {};
        waitFor(av, function(){ stage.draw(ctx, w, h, av, o); }); // pages that draw only once still get a picture
        if (!av.ready){ (PICS || (PICS = pictureStage())).draw(ctx, w, h, av, o); return; } // its picture until the 3D model is in (or if it can't load)
        if (!warm(ctx, w, h, av, o)) return;
        paceOne(); var dpr0 = dpr; dpr = dpr0 * (one.level > 1 ? .75 : 1); size(w, h); dpr = dpr0;
        // 'back': you, turned toward the board on your right; 'front': your opponent, facing you a little turned
        av.baseYaw = o.yaw !== undefined ? o.yaw : o.view === 'back' ? BACK_YAW : -.35;
        animate(av, o.name || 'idle', o.t || 0, o.time || 0);
        av.root.position.set(o.x || 0, 0, 0); shadow.position.x = o.x || 0; shadow.visible = true; floorGroup.visible = false;
        hemi.intensity = LIGHT.single.sky * PI; key.intensity = LIGHT.single.key * PI; fill.intensity = LIGHT.single.fill * PI; rim.intensity = LIGHT.single.rim * PI; catcher.visible = one.level < 3; key.shadow.intensity = one.level < 3 ? 1 : 0; shadow.material.opacity = one.level < 3 ? .7 : 1; shadowed(av, true); alone();
        var zm = o.zoom ? clamp(o.zoom, 0, 1) : 0; // 1: the head and shoulders, for picking a face
        cam.fov = 26 - 15 * zm; cam.aspect = w / h; cam.position.set(0, .6 + .30 * zm, 2.45 - .35 * zm); cam.lookAt(0, .5 + .365 * zm, 0); cam.updateProjectionMatrix();
        // the shadow is drawn every third frame while the same player is shown: it can't be seen, and it saves a tenth of the work
        var key2 = av.baseYaw + '|' + w + (o.name || ''), again = stage._sh === av && stage._sk === key2 && (stage._sn = ((stage._sn || 0) + 1) % (one.level > 0 ? 6 : 3)) > 0; stage._sh = av; stage._sk = key2; if (!again) stage._sn = 0; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !again && one.level < 3;
        var parent = av.root.parent; scene.add(av.root); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = true; scene.remove(av.root); if (parent) parent.add(av.root);
        av.root.position.set(0, 0, 0); shadow.position.x = 0;
        ctx.clearRect(0, 0, w, h); ctx.drawImage(canvas, 0, 0, w, h); shown.set(ctx, av);
      },
      // both players on one stage (the game's battle column). sides: { near: {av, name, t, time, x, yaw}, far: {...} }
      drawBattle: function(ctx, w, h, sides){
        if (ringBattle(ctx, w, h, sides)) return;
        size(w, h);
        var L = w / h > 1.2 ? BATTLE_WIDE : BATTLE;
        ['near', 'far'].forEach(function(k, i){ pools[k].position.set(L[k].x, .001, L[k].z); shadows[k].position.z = L[k].z;
          spots[i].position.set(L[k].x + .6, 3.2, L[k].z + 1.2); spots[i].target.position.set(L[k].x, .45, L[k].z); spots[i].target.updateMatrixWorld(); });
        shadow.visible = catcher.visible = key.castShadow = false; rim.intensity = 0; floorGroup.visible = true; hemi.intensity = LIGHT.battle.sky * PI; key.intensity = LIGHT.battle.key * PI; fill.intensity = LIGHT.battle.fill * PI;
        var added = [];
        ['near', 'far'].forEach(function(k, i){
          var s = sides[k]; spots[i].visible = !!s; pools[k].visible = shadows[k].visible = !!(s && s.av.ready);
          if (!s) return;
          var av = s.av, B = L[k];
          waitFor(av, function(){});
          av.baseYaw = s.yaw !== undefined ? s.yaw : B.yaw;
          animate(av, s.name || 'idle', s.t || 0, s.time || 0);
          av.root.position.set(B.x + (s.x || 0), 0, B.z); shadows[k].position.x = B.x + (s.x || 0);
          added.push([av.root, av.root.parent]); scene.add(av.root);
        });
        // a capture punches the camera in a little and jolts it, easing back as the board's shake fades
        var kick = sides.kick > 0 ? Math.min(1, sides.kick) : 0, jx = kick ? (Math.random() - .5) * .03 * kick : 0, jy = kick ? (Math.random() - .5) * .02 * kick : 0;
        cam.fov = L.fov * (1 - .09 * kick); cam.aspect = w / h; cam.position.fromArray(L.cam); cam.position.x += jx; cam.position.y += jy; cam.lookAt(L.look[0], L.look[1], L.look[2]);
        cam.updateProjectionMatrix(); renderer.render(scene, cam);
        added.forEach(function(a){ scene.remove(a[0]); a[0].position.set(0, 0, 0); if (a[1]) a[1].add(a[0]); });
        floorGroup.visible = false; spots.forEach(function(L){ L.visible = false; });
        // a dark arena behind the players, then the 3D picture on top
        var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0f1a'); g.addColorStop(.45, '#121b2c'); g.addColorStop(1, '#0b101b');
        ctx.clearRect(0, 0, w, h); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.drawImage(canvas, 0, 0, w, h);
        // a player whose 3D model is still on its way shows its picture meanwhile (on a phone that can take a few seconds)
        ['far', 'near'].forEach(function(k){ var s = sides[k]; if (s && !s.av.ready) picSide(ctx, w, h, k, s, true); });
      },
      dispose: function(){ if (arena) arena.dispose(); renderer.dispose(); }
    };
    return stage;
  }

  // ---- no 3D here (WebGL off or missing): the same stage, drawn with a picture of each look (site/avatars3d/pics) ----
  var pics = {};
  function pic(name, view, again){
    var k = name + '-' + (view === 'back' ? 'back' : 'front');
    if (!pics[k]){ var im = new Image(); pics[k] = im; im.onload = function(){ (im._wait || []).forEach(function(f){ f(); }); im._wait = null; }; im.src = BASE + 'avatars3d/pics/' + k + '.webp'; }
    var im2 = pics[k]; if (!(im2.complete && im2.naturalWidth)){ if (again){ im2._wait = im2._wait || []; if (im2._wait.length < 4) im2._wait.push(again); } return null; }
    return im2;
  }
  // a picture standing with its feet at (cx, feet), h tall; the pictures are 300x420 with the figure's feet near the bottom
  function stand(ctx, im, cx, feet, h, bob){ var w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, cx - w / 2, feet - h * .97 + (bob || 0), w, h); }
  // one player's picture in the battle column or strip (also stands in while a 3D model is still loading)
  function picSide(ctx, w, h, k, s, pool){
    var place = w / h > 1.2 ? { far: { cx: .66, feet: .86, ht: .62, view: 'front' }, near: { cx: .3, feet: 1.12, ht: 1.0, view: 'back' } }
      : { far: { cx: .57, feet: .51, ht: .4, view: 'front' }, near: { cx: .42, feet: 1.06, ht: .78, view: 'back' } };
    var P = place[k], im = pic(pictureFor(s.av), P.view);
    var cx = (P.cx + (s.x || 0) * .35) * w, feet = P.feet * h, ht = P.ht * h;
    if (pool){
      var g = ctx.createRadialGradient(cx, feet - ht * .02, 0, cx, feet - ht * .02, ht * .3); g.addColorStop(0, 'rgba(255,214,140,.28)'); g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - ht * .3, feet - ht * .32, ht * .6, ht * .6);
    }
    if (im) stand(ctx, im, cx, feet, ht, Math.sin((s.time || 0) * 2.1) * ht * .004);
  }
  var PICS = null;
  function pictureStage(){
    var stage = {
      picture: true, BATTLE: BATTLE,
      draw: function(ctx, w, h, av, o){
        o = o || {};
        var im = pic(pictureFor(av), o.view, later(ctx, function(){ if (!o.late || o.late()) stage.draw(ctx, w, h, av, o); }));
        ctx.clearRect(0, 0, w, h); if (!im) return;
        var bob = Math.sin((o.time || 0) * 2.1) * h * .004;
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(w / 2 + (o.x || 0) * h * .5, h * .93, w * .2, h * .025, 0, 0, 7); ctx.fill(); ctx.restore();
        stand(ctx, im, w / 2 + (o.x || 0) * h * .5, h * .95, h * .98, bob);
      },
      drawBattle: function(ctx, w, h, sides){
        var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0f1a'); g.addColorStop(.45, '#121b2c'); g.addColorStop(1, '#0b101b');
        ctx.clearRect(0, 0, w, h); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        var floor = ctx.createRadialGradient(w * .5, h * .62, 0, w * .5, h * .62, h * .55); floor.addColorStop(0, 'rgba(44,58,82,.9)'); floor.addColorStop(1, 'rgba(10,14,24,0)');
        ctx.fillStyle = floor; ctx.fillRect(0, h * .2, w, h * .8);
        ['far', 'near'].forEach(function(k){ if (sides[k]) picSide(ctx, w, h, k, sides[k], true); });
      },
      dispose: function(){}
    };
    return stage;
  }

  return { WEAK: WEAK, eyeTick: eyeTick, pictureFor: pictureFor, prepare: prepare, build: build, roomEnv: roomEnv, loadMotion: loadMotion, get motion(){ return MOTION; }, MODEL_DIR: MODEL_DIR, skinnedBox: skinnedBox, createStage: createStage, pictureStage: pictureStage, BATTLE: BATTLE, BATTLE_WIDE: BATTLE_WIDE, BACK_YAW: BACK_YAW, animate: animate, POSES: POSES, DUR: DUR, modelFor: modelFor, MODELS: MODELS, attach: attach, TIER_DYE: TIER_DYE };
});
