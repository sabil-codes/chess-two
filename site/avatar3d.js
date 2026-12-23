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
  var MODELS = ['chud_m', 'chud_f', 'chud_nb', 'normie_m', 'normie_f', 'normie_nb', 'magnum', 'checkcaru', 'danny', 'ray',
    'skin_paleo', 'skin_labcoat', 'skin_astro', 'skin_knight', 'skin_racer'];
  function modelFor(spec){
    spec = spec || {};
    if (spec.skin) return PARODY[spec.skin] ? spec.skin : 'skin_' + spec.skin;
    var body = spec.body === 'f' || spec.body === 'nb' ? spec.body : 'm';
    var x = spec.mix || {}, rags = !spec.tier && ['top', 'legs', 'feet'].every(function(k){ return !x[k]; }); // the Chud's own model, unless a better piece is worn
    return (rags ? 'chud_' : 'normie_') + body;
  }
  // the still picture that stands in for a look (site/avatars3d/pics): the higher tiers have one each
  function pictureFor(av){ var s = av.spec || {}, n = av.name || modelFor(s); return /^normie_/.test(n) && s.tier > 1 && !s.dye ? 't' + s.tier + n.slice(6) : n; }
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

  function petMesh(T, kind, M, G){
    var g = new T.Group(), col = kind === 'raptor' ? '#5aa060' : '#8a7a55', add = function(geo, hex, x, y, z){ var m = new T.Mesh(G(geo), M(hex)); m.position.set(x, y, z); g.add(m); return m; };
    if (kind === 's1-cafe-chair'){ // a little bistro chair: round seat, four legs, a curved back
      add(new T.CylinderGeometry(.06, .06, .012, 14), '#7a4e2c', 0, .09, 0);
      for (var l = 0; l < 4; l++){ var la = l / 4 * Math.PI * 2 + .78; add(new T.CylinderGeometry(.005, .005, .09, 5), '#2a2420', Math.cos(la) * .045, .045, Math.sin(la) * .045); }
      add(new T.TorusGeometry(.05, .006, 5, 12, Math.PI), '#2a2420', 0, .15, -.05).rotation.y = 0;
      add(new T.CylinderGeometry(.005, .005, .07, 5), '#2a2420', -.05, .125, -.05); add(new T.CylinderGeometry(.005, .005, .07, 5), '#2a2420', .05, .125, -.05);
      g.rotation.y = -Math.PI / 2.6; return g;
    }
    if (kind === 's1-castle-tower'){ // a stone rook-tower with battlements and two little eyes
      add(new T.CylinderGeometry(.055, .065, .16, 12), '#8a8a90', 0, .08, 0);
      for (var b = 0; b < 6; b++){ var ba = b / 6 * Math.PI * 2; add(new T.BoxGeometry(.025, .03, .025), '#8a8a90', Math.cos(ba) * .05, .175, Math.sin(ba) * .05); }
      add(new T.SphereGeometry(.008, 5, 4), '#111', -.018, .12, .056); add(new T.SphereGeometry(.008, 5, 4), '#111', .018, .12, .056);
      add(new T.BoxGeometry(.03, .045, .01), '#4a3a2a', 0, .025, .06);
      return g;
    }
    if (kind === 'raptor'){
      add(new T.SphereGeometry(.05, 8, 6).scale(1.5, 1, 1), col, 0, .1, 0); add(new T.ConeGeometry(.03, .14, 6).rotateZ(Math.PI / 2), col, -.12, .11, 0);
      add(new T.SphereGeometry(.035, 8, 6).scale(1.4, 1, 1), col, .08, .17, 0); add(new T.SphereGeometry(.008, 5, 4), '#111', .11, .18, .025);
      add(new T.CylinderGeometry(.012, .01, .08, 5), col, .01, .04, .025); add(new T.CylinderGeometry(.012, .01, .08, 5), col, .01, .04, -.025);
    } else {
      add(new T.SphereGeometry(.07, 9, 6).scale(1.4, .7, 1.1), col, 0, .07, 0); add(new T.SphereGeometry(.035, 7, 5), col, .1, .06, 0); add(new T.SphereGeometry(.03, 7, 5), '#6a5a3a', -.15, .06, 0);
      add(new T.CylinderGeometry(.02, .025, .06, 6).translate(-.075, .03, 0), col, 0, 0, 0);
      for (var i = 0; i < 4; i++) add(new T.ConeGeometry(.015, .035, 4), '#d8c9a3', -.06 + i * .04, .12, 0);
      add(new T.SphereGeometry(.007, 5, 4), '#111', .125, .075, .02);
    }
    g.rotation.y = -Math.PI / 2.6;
    return g;
  }


  // ---- gear: the shapes are drawn for a head about .175 across (see HR); fitGear scales them onto the real head ----
  function addGear(T, av, spec, M, G, groups){
    var head = groups.head, torso = groups.torso, armR = { hand: groups.hand }, root = av.root, HR = .175;
    var mesh = function(g, hex, x, y, z){ var m = new T.Mesh(G(g), M(hex)); m.position.set(x || 0, y || 0, z || 0); return m; };
    var sph = function(r, sx, sy, sz){ return new T.SphereGeometry(r, 14, 11).scale(sx || 1, sy || 1, sz || 1); };
    // gear
    var g = spec.gear || {}, pet = null, cape = null, flame = null, O = {};
    if (g.head === 'explorer') head.add(mesh(new T.CylinderGeometry(.26, .26, .012, 18), '#b8a57a', 0, .2, 0), mesh(new T.CylinderGeometry(.13, .15, .1, 14).translate(0, .25, 0), '#c9b48a'), mesh(new T.CylinderGeometry(.151, .151, .022, 14), '#6b4a2a', 0, .21, 0));
    if (g.head === 'crown'){ head.add(mesh(new T.CylinderGeometry(.13, .12, .06, 10, 1, true), '#f1c96a', 0, .27, 0)); for (var c = 0; c < 6; c++){ var ca = c / 6 * TAU; head.add(mesh(new T.ConeGeometry(.025, .07, 4), '#f1c96a', Math.cos(ca) * .125, .33, Math.sin(ca) * .125)); } }
    if (g.head === 'headphones') head.add(mesh(new T.TorusGeometry(HR * 1.08, .016, 6, 16, Math.PI), '#2fb3a0', 0, .11, 0), mesh(new T.CylinderGeometry(.055, .055, .04, 12).rotateZ(Math.PI / 2), '#2fb3a0', -HR * 1.05, .09, 0), mesh(new T.CylinderGeometry(.055, .055, .04, 12).rotateZ(Math.PI / 2), '#2fb3a0', HR * 1.05, .09, 0));
    if (g.face === 'shades') head.add(mesh(new T.BoxGeometry(.24, .05, .02), '#111', 0, .1, HR * .96));
    if (g.face === 'monocle') head.add(mesh(new T.TorusGeometry(.036, .01, 8, 16), '#f1c96a', .055, .1, HR * 1.02), mesh(new T.CylinderGeometry(.002, .002, .12, 4), '#f1c96a', .08, .03, HR * .9));
    if (g.back === 'backpack') torso.add(mesh(new T.BoxGeometry(.18, .2, .08), '#6b5a3a', 0, .13, -.12), mesh(new T.CylinderGeometry(.04, .04, .19, 8).rotateZ(Math.PI / 2), '#7a8a5a', 0, .25, -.12));
    if (g.back === 'cape'){ cape = mesh(capeShape(T), '#a8323c', 0, .27, -.1); cape.material = new T.MeshStandardMaterial({ color: '#b3202c', roughness: .72, side: T.DoubleSide, envMapIntensity: .35 }); ownShine(T, cape.material); cape.frustumCulled = false; torso.add(cape); }
    if (g.back === 'jetpack'){ for (var j = -1; j <= 1; j += 2) torso.add(mesh(new T.CylinderGeometry(.04, .04, .18, 10), '#9aa4ae', j * .05, .12, -.13), mesh(new T.ConeGeometry(.04, .05, 10).rotateX(Math.PI), '#5a626a', j * .05, .005, -.13));
      flame = mesh(new T.ConeGeometry(.03, .09, 8).rotateX(Math.PI), '#f08a24', 0, -.06, -.13); flame.material = new T.MeshBasicMaterial({ color: new T.Color('#ffb040'), transparent: true, opacity: .85 }); torso.add(flame); }
    if (g.hand === 'hammer') armR.hand.add(mesh(new T.CylinderGeometry(.008, .008, .16, 6), '#6b4a2a', 0, -.04, .02), mesh(new T.BoxGeometry(.07, .03, .03), '#8a929a', 0, -.12, .02));
    // battle pass season 1 gear
    if (g.head === 's1-victorian-top-hat') head.add(mesh(new T.CylinderGeometry(.23, .23, .012, 20), '#1a1a1e', 0, .205, 0), mesh(new T.CylinderGeometry(.135, .14, .22, 18), '#1a1a1e', 0, .32, 0), mesh(new T.CylinderGeometry(.142, .142, .035, 18), '#c9a24a', 0, .235, 0));
    if (g.face === 's1-vintage-glasses') head.add(mesh(new T.TorusGeometry(.036, .009, 8, 18), '#c9a24a', -.052, .1, HR * 1.02), mesh(new T.TorusGeometry(.036, .009, 8, 18), '#c9a24a', .052, .1, HR * 1.02), mesh(new T.CylinderGeometry(.006, .006, .036, 6).rotateZ(Math.PI / 2), '#c9a24a', 0, .108, HR * 1.04));
    if (g.hand === 's1-golden-pawn') armR.hand.add(mesh(new T.CylinderGeometry(.035, .04, .025, 12), '#e8e4dc', 0, -.03, .03), mesh(new T.LatheGeometry([[0, 0], [.028, 0], [.02, .02], [.01, .05], [.018, .065], [0, .095]].map(function(p){ return new T.Vector2(p[0], p[1]); }), 12), '#f1c96a', 0, -.02, .03));
    if (g.hand === 's1-hypermodern-book') armR.hand.add(mesh(new T.BoxGeometry(.1, .13, .03), '#6b2f22', 0, -.07, .03), mesh(new T.BoxGeometry(.09, .12, .032), '#f2ead8', .006, -.07, .03), mesh(new T.BoxGeometry(.012, .04, .002), '#c9a24a', .02, -.005, .047));
    if (g.hand === 's1-cold-war-clock') armR.hand.add(mesh(new T.BoxGeometry(.13, .065, .045), '#6b4a2a', 0, -.07, .03), mesh(new T.CylinderGeometry(.022, .022, .006, 14).rotateX(Math.PI / 2), '#f2ead8', -.032, -.07, .055), mesh(new T.CylinderGeometry(.022, .022, .006, 14).rotateX(Math.PI / 2), '#f2ead8', .032, -.07, .055), mesh(new T.CylinderGeometry(.008, .008, .02, 8), '#c43c2c', -.04, -.03, .03), mesh(new T.CylinderGeometry(.008, .008, .02, 8), '#c43c2c', .04, -.03, .03));
    if (g.hand === 'trophy') armR.hand.add(mesh(new T.LatheGeometry([[0, 0], [.03, 0], [.012, .03], [.012, .06], [.05, .08], [.055, .14], [0, .12]].map(function(p){ return new T.Vector2(p[0], p[1]); }), 12), '#f1c96a', 0, -.02, .03));
    if (g.pet === 'raptor' || g.pet === 'ankylo' || g.pet === 's1-cafe-chair' || g.pet === 's1-castle-tower') { pet = petMesh(T, g.pet, M, G); pet.position.set(.26, 0, .06); root.add(pet); }

    if (spec.boss && GLOBAL.ChessTwoBoss3D) GLOBAL.ChessTwoBoss3D.add(T, spec.boss, groups, M, G); // a weekly boss's own head (site/boss3d.js)

    av.j = { pet: pet, cape: cape, flame: flame };
  }

  // the cape: a small sheet of cloth, pinned along the shoulders, that hangs, swings and drapes over the body
  var CW = 7, CH = 9;
  function capeShape(T){
    var g = new T.PlaneGeometry(1, 1, CW - 1, CH - 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++){ var u = (i % CW) / (CW - 1) * 2 - 1, v = Math.floor(i / CW) / (CH - 1); p.setXYZ(i, u * (.105 + .075 * v), -.47 * v, -.012 + .012 * Math.cos(u * 1.4) - .02 * v * (1 + .5 * Math.cos(u * 7))); }
    g.computeVertexNormals(); return g;
  }
  // pin the cape's top edge along the real shoulders of this body, just off the skin or shirt (called in the rest pose, facing +z)
  function capeFit(T, mesh, bones, model){
    var at = function(n){ return new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld); }, v = new T.Vector3(), pos = mesh.geometry.attributes.position, pts = [];
    if (!bones.neck_01 || !bones.upperarm_l || !bones.upperarm_r) return;
    var neck = at('neck_01'), l = at('upperarm_l'), r = at('upperarm_r'), half = Math.abs(l.x - r.x) / 2, mid = (l.x + r.x) / 2, sy = (l.y + r.y) / 2;
    model.traverse(function(o){ if (!o.isSkinnedMesh || !o.geometry.attributes.position || /hair|short0|ponytail|bob|braid|afro/i.test((o.material && o.material.name || '') + o.name)) return; var p = o.geometry.attributes.position; o.skeleton.update();
      for (var i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); if (v.y > sy - .08 && v.y < neck.y + .05 && Math.abs(v.x - mid) < half + .03) pts.push(v.x, v.y, v.z); } });
    mesh.updateWorldMatrix(true, false); var inv = new T.Matrix4().copy(mesh.matrixWorld).invert(), top = [];
    for (var c = 0; c < CW; c++){ var u = c / (CW - 1) * 2 - 1, x = mid + u * half * .92, y = neck.y - .012 - (neck.y - sy) * .55 * Math.abs(u), z = Infinity;
      for (var k = 0; k < pts.length; k += 3) if (Math.abs(pts[k] - x) < .018 && Math.abs(pts[k + 1] - y) < .016 && pts[k + 2] < z) z = pts[k + 2];
      top.push([x, y, z]); }
    var known = top.filter(function(t){ return isFinite(t[2]); }), avg = known.length ? known.reduce(function(a, t){ return a + t[2]; }, 0) / known.length : neck.z - .05;
    for (var i = 0; i < pos.count; i++){ var t = top[i % CW], w = Math.floor(i / CW) / (CH - 1), u2 = (i % CW) / (CW - 1) * 2 - 1; v.set(t[0] + u2 * .05 * w, t[1] - .47 * w, (isFinite(t[2]) ? t[2] : avg) - .008 - .035 * w - .012 * w * Math.cos(u2 * 7)).applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); }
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
      idle: (spec.idle || (A && A.idleOf && !spec.skin && !spec.dye ? A.idleOf(spec.tier) : '')), posture: spec.skin ? .8 : (A ? A.TIERS[spec.tier].posture : .5), baseYaw: 0, voiceKey: voiceKey, morphs: [], face: {} };
    var done; av.whenReady = new Promise(function(ok){ done = ok; });
    av.pose = function(name, t, time){ animate(av, name, t || 0, time || 0); };
    av.setExpression = function(){}; // faces carry each character's own expression
    var disposed = false;
    av.dispose = function(){ disposed = true; geos.forEach(function(x){ x.dispose(); }); kit.dispose(); if (av.looks) GLOBAL.ChessTwoLooks.dispose(av); if (av.model) root.remove(av.model); };
    var name = modelFor(spec); av.name = name;
    if (typeof document === 'undefined' || !T || !T.WebGLRenderer || NO3D || (o && o.picture)){ done(av); return av; } // no browser: a placeholder that still poses
    var hair = loader(T).then(function(){ var K = GLOBAL.ChessTwoLooks; return K && K.preload ? K.preload(T, spec, name, fileUrl) : null; }).catch(function(){}); // beside the model, not after it
    loadModel(T, name).then(function(gltf){ return hair.then(function(){ return gltf; }); }).then(function(gltf){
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
      if (/high.?poly/i.test(m.name || '')){ m.roughness = .12; m.envMapIntensity = 1.1; } // wet eyes catch the light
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
    av.lag = lag; av.lagK = k; // the looks' own hair and capes trail the same way
    if (GLOBAL.ChessTwoLooks) try { GLOBAL.ChessTwoLooks.dress(T, av, model, spec, A); } catch (e) { if (typeof console !== 'undefined') console.error('avatar look', e); }
    if (av.looks) av.root.traverse(function(o){ if (o.isMesh && o.material) [].concat(o.material).forEach(function(m){ ownShine(T, m); }); });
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
      addGear(T, av, spec, kit.mat, G, groups); av.handGear = groups.hand;
      // (v4.6) held items were drawn for the old cartoon hands: about twice as big in a real hand reads as held
      groups.hand.scale.multiplyScalar(1.8);
      // ... in the palm, not at the wrist, pointing the way the fingers point (upright when the arm is raised)
      var hb = bones.hand_l, mid = bones.middle_01_l;
      if (hb && mid){
        var palm = new T.Vector3().setFromMatrixPosition(hb.matrixWorld).lerp(new T.Vector3().setFromMatrixPosition(mid.matrixWorld), 1.45); // just past the knuckles, so the hand grips its base
        groups.hand.position.copy(hb.worldToLocal(palm));
        groups.hand.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), hb.worldToLocal(new T.Vector3().setFromMatrixPosition(mid.matrixWorld)).normalize()); // up = toward the fingers: held high when the arm is up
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
  var PROPORTION = { head: 1.12, hand: 1.06 };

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
  var RELAX = .32; // (overnight) resting finger curl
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
    var f = pose.fist || 0, fingers = ['index', 'middle', 'ring', 'pinky'];
    ['l', 'r'].forEach(function(sfx){
      fingers.forEach(function(fn, i){ for (var j = 1; j <= 3; j++) rot(av, fn + '_0' + j + '_' + sfx, (RELAX + i * .05) * (1 - f) + f * (j === 1 ? 1.35 : 1.45), 0, 0); }); // a relaxed, gently curled hand, not a splayed claw
      rot(av, 'thumb_02_' + sfx, f * .5, 0, 0); rot(av, 'thumb_03_' + sfx, f * .6, 0, 0);
    });
    var leg = function(sfx, v){ v = v || [0, 0]; rot(av, 'thigh_' + sfx, v[0] || 0, 0, -(v[2] || 0)); rot(av, 'calf_' + sfx, v[1] || 0, 0, 0); rot(av, 'foot_' + sfx, -((v[0] || 0) + (v[1] || 0)) * .5 + (pose.toes || 0), 0, 0); };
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
  var CLIPS = { cheer: 'fistpump', dance: 'dance', clap: 'clap', point: 'point', shuffle: 'shuffle', groove: 'groove', win: 'winjump', lose: 'hurt', walk: 'walk', run: 'run', stance: 'guard', stomp: 'tantrum' };
  function clipFor(av, name){ if (name === 'idle') return !av.idle && av.posture >= .3 && av.posture < .85 && !(av.spec && av.spec.skin) ? 'stand' : ''; return CLIPS[name] || ''; }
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
    ['l', 'r'].forEach(function(sfx){
      ['index', 'middle', 'ring', 'pinky'].forEach(function(fn, i){ var c = point && sfx === 'r' ? (i ? 1 : 0) : f; for (var j = 1; j <= 3; j++) rot(av, fn + '_0' + j + '_' + sfx, (RELAX + i * .05) * (1 - c) * (point && sfx === 'r' && !i ? .15 : 1) + c * (j === 1 ? 1.35 : 1.45), 0, 0); });
      rot(av, 'thumb_02_' + sfx, f * .5, 0, 0); rot(av, 'thumb_03_' + sfx, f * .6, 0, 0);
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
      L: [.04 * (1 - P) + .02 * s(time * .8), .2 - .1 * P, -.95 + .3 * (1 - P)], R: [.04 * (1 - P) - .02 * s(time * .8), .2 - .1 * P, -.95 + .3 * (1 - P)],
      lL: [0, 0, .04 * (1 - P) - .03 * P], lR: [0, 0, -.04 * (1 - P) + .03 * P] };
    if (P >= .85){ base.L = [.2, .7, 1.9]; base.R = [.2, .7, 1.9]; } // hands on hips
    if (P < .1){ base.L = [.75, .05, 2.2 + tremble * 4]; base.R = [.75, .05, 2.2 - tremble * 4]; } // arms wrapped round itself, shivering
    if (av.looks) GLOBAL.ChessTwoLooks.base(av, base, time);
    var w = LOOP[name] ? clamp(t / .2, 0, 1) : clamp(Math.min(t / .25, (DUR - t) / .35), 0, 1);
    if (name === 'idle' || !name){ set(av, 1, base); petIdle(av, time); return; }
    var e = w, p = {}, k;
    for (k in base) p[k] = base[k];
    var mix = function(a, b){ return a.map(function(v, i){ return v + ((b[i] === undefined ? v : b[i]) - v) * e; }); };
    var num = function(a, b){ return a + (b - a) * e; };
    switch (name){
      case 'wave': p.R = mix(base.R, [0, 2.6, .6 + s(t * 13) * .5]); p.sz = num(p.sz, -.06); break;
      case 'thumbs': p.R = mix(base.R, [1.2, .3, 1.5]); p.bob += Math.abs(s(t * 6)) * .01 * e; break;
      case 'think': p.R = mix(base.R, [1.1, .2, 2.3]); p.L = mix(base.L, [.6, .3, 1.6]); p.nz = num(0, .15); p.nx = num(p.nx, .1); break;
      case 'cheer': p.L = mix(base.L, [0, 2.8, .2]); p.R = mix(base.R, [0, 2.8, .2]); p.bob += Math.abs(s(t * 9)) * .05 * e; p.sx = num(p.sx, -.1); break;
      case 'dance': p.L = mix(base.L, [.5 + s(t * 8) * .6, 1.2, 1.4]); p.R = mix(base.R, [.5 - s(t * 8) * .6, 1.2, 1.4]); p.hz = s(t * 8) * .12 * e; p.bob += Math.abs(s(t * 8)) * .025 * e; break;
      case 'flex': p.fist = 1; p.L = mix(base.L, [0, 1.6, 2.3]); p.R = mix(base.R, [0, 1.6, 2.3]); p.sx = num(p.sx, -.08); p.bob += s(t * 5) * .004; break;
      case 'clap': { var c = Math.abs(s(t * 11)); p.L = mix(base.L, [1.3, .25 - c * .2, 1.2]); p.R = mix(base.R, [1.3, .25 - c * .2, 1.2]); break; }
      case 'point': p.R = mix(base.R, [1.5, .1, .05]); p.sx = num(p.sx, .05); p.sy = num(0, -.2); break;
      case 'facepalm': p.R = mix(base.R, [1.6, .1, 2.5]); p.nx = num(p.nx, .35); p.sx = num(p.sx, .15); break;
      case 'shrug': p.L = mix(base.L, [.2, .6, -1.4]); p.R = mix(base.R, [.2, .6, -1.4]); p.nz = num(0, .2 * s(t * 2)); p.bob += s(Math.min(1, t * 3) * Math.PI) * .02 * e; break;
      case 'stomp': { var st = s(t * 13) > 0; p.lL = [st ? .5 * e : 0, st ? .6 * e : 0]; p.lR = [!st ? .5 * e : 0, !st ? .6 * e : 0]; p.L = mix(base.L, [.3, .4, 1.8]); p.R = mix(base.R, [.3, .4, 1.8]); p.sx = num(p.sx, .12); break; }
      case 'sweat': p.R = mix(base.R, [1.4, .2, 2.4]); p.sz = s(t * 20) * .03 * e; p.nx = num(p.nx, .15); break;
      // dance emotes: big, rhythmic, full-body moves
      case 'shuffle': { var b = s(t * 10); p.lL = [b > 0 ? .35 * e : -.1 * e, .2 * e]; p.lR = [b < 0 ? .35 * e : -.1 * e, .2 * e]; p.hz = b * .1 * e; p.L = mix(base.L, [.9 + b * .5, .4, 1.6]); p.R = mix(base.R, [.9 - b * .5, .4, 1.6]); p.bob += Math.abs(b) * .02 * e; break; }
      case 'robot': { var q = Math.floor(t * 4) % 4, steps = [[0, 1.5, 1.57], [1.5, .2, 1.57], [0, 1.5, 0], [1.5, .2, 0]]; p.L = mix(base.L, steps[q]); p.R = mix(base.R, steps[(q + 2) % 4]); p.ny = num(0, (q - 1.5) * .3); p.sx = num(p.sx, 0); break; }
      case 'knighthop': { var ph = (t * 1.6) % 1, hop = Math.max(0, s(ph * Math.PI)); p.bob += hop * .12 * e; p.spin = (Math.floor(t * 1.6) % 2 ? 1 : -1) * Math.PI / 2 * e * (ph > .5 ? 1 : ph * 2); p.lL = [-.5 * hop * e, 1.0 * hop * e]; p.lR = [-.5 * hop * e, 1.0 * hop * e]; p.L = mix(base.L, [.4, 1.2, .6]); p.R = mix(base.R, [.4, 1.2, .6]); break; }
      case 'groove': { var g = s(t * 7); p.hy = g * .3 * e; p.sz = g * .15 * e; p.L = mix(base.L, [0, 2.4 + g * .3, .8]); p.R = mix(base.R, [1.4, .4 - g * .3, 1.8]); p.bob += Math.abs(s(t * 7)) * .03 * e; p.lL = [g * .2 * e, .3 * e]; p.lR = [-g * .2 * e, .3 * e]; break; }
      case 'win': p.L = mix(base.L, [0, 2.9, .1]); p.R = mix(base.R, [0, 2.9, .1]); p.bob += Math.abs(s(t * 7)) * .07 * e; p.spin = s(t * 3) * .3 * e; break;
      // walking and running on to the stage, then the fighting stance for the battle
      case 'walk': { var wk = s(time * 7); p.lL = [wk * .45, Math.max(0, -wk) * .5]; p.lR = [-wk * .45, Math.max(0, wk) * .5]; p.L = [-wk * .45, .12, .3]; p.R = [wk * .45, .12, .3];
        p.bob = Math.abs(wk) * .012; p.sx = .05 + .2 * (1 - P); p.nx = -.05; p.ny = 0; p.sz = 0; break; }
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
    single: { sky: .2, key: 1.2, fill: .1, rim: .8 }, battle: { sky: .3, key: .55, fill: .15, spot: .7 } };
  // ---- a stage: one WebGL renderer drawing avatars into ordinary 2D canvases ----
  // soft round textures: a contact shadow, a floor glow, a spotlight pool
  function radial(T, stops){
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(function(s){ g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  var envP = null;
  // studio-style reflected light (three.js RoomEnvironment, MIT), loaded the first time a stage is made
  function roomEnv(T, renderer, scene){
    if (!envP) envP = (T.RoomEnvironment ? Promise.resolve() : script(BASE + 'vendor/RoomEnvironment.js')).then(function(){ return true; }, function(){ return false; });
    return envP.then(function(ok){
      if (!ok || !T.RoomEnvironment) return;
      try { var pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; pm.dispose(); } catch (e) {}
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

  function createStage(T, opts){
    opts = opts || {};
    var canvas = document.createElement('canvas'), renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); }
    catch (e) { try { NO3D = !document.createElement('canvas').getContext('webgl2'); } catch (e2) { NO3D = true; } return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.exposure; // film-like light, not overexposed (see LIGHT)
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .05, 30);
    roomEnv(T, renderer, scene);
    var hemi = new T.HemisphereLight(0xfff4e8, 0x2a2e3a, .55 * PI); scene.add(hemi);
    var key = new T.DirectionalLight(0xffecd6, 1.6 * PI); key.position.set(2.1, 2.3, 1.5); scene.add(key);
    // a soft fill from the camera's side, so the shadow side of a face is never muddy (no rim light: it read as a glow)
    var fill = new T.DirectionalLight(0xe8eeff, LIGHT.single.fill * PI); fill.position.set(-1.8, 1.2, 2.2); scene.add(fill);
    // (v4.13 look) real soft shadows from the key light (under the chin, the arms on the body, the feet on the floor) and a
    // faint cool light from behind that draws the edge of the hair and shoulders off the background
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    key.castShadow = !WEAK; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 3; key.shadow.bias = -.0004; key.shadow.normalBias = .01;
    var sc = key.shadow.camera; sc.left = sc.bottom = -.75; sc.right = sc.top = .75; sc.near = .5; sc.far = 7; key.target.position.set(0, .5, 0); scene.add(key.target);
    var rim = new T.DirectionalLight(0xcfdcff, LIGHT.single.rim * PI); rim.position.set(-1.4, 1.9, -2.4); scene.add(rim);
    var ground = new T.Mesh(new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .32 })); ground.receiveShadow = true; ground.position.y = .001; scene.add(ground);
    function shadowsOn(av){ av.root.traverse(function(q){ if (!q.isMesh) return; var n = (q.material && q.material.name) || ''; q.castShadow = !/lash|brow|high.?poly|cornea/i.test(n) && !(q.material && q.material.transparent); q.receiveShadow = !/high.?poly/i.test(n); }); }
    var shadowTex = radial(T, [[0, 'rgba(0,0,0,.62)'], [.45, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
    var blob = function(r){ var m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })); m.position.y = .002; m.renderOrder = 1; return m; };
    var shadow = blob(.3); scene.add(shadow);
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
    function ringBattle(ctx, w, h, sides){
      if (!MOTION || !GLOBAL.ChessTwoArena3D || ringBattle.off || opts.ring === false) return false;
      var on = ['near', 'far'].filter(function(k){ return sides[k]; });
      if (!on.length || !on.every(function(k){ return sides[k].av.ready; })) return false;
      try {
        if (!arena){
          arena = GLOBAL.ChessTwoArena3D.createArena(T, renderer, { fight: GLOBAL.ChessTwoFight3D, motion: GLOBAL.ChessTwoMotion3D, pack: MOTION, quality: ctl.q, env: function(sc){ roomEnv(T, renderer, sc); } });
          stage.fight = arena.fight; stage.arena = arena; waiting.splice(0).forEach(function(e){ arena.fight.event(e[0], e[1]); });
          arena.fight.on(function(e){ try { if (typeof CustomEvent === 'function' && GLOBAL.dispatchEvent) GLOBAL.dispatchEvent(new CustomEvent('squareless-fight', { detail: e })); } catch (x) {} });
        }
        ['near', 'far'].forEach(function(k){ arena.setSide(k, sides[k] ? sides[k].av : null); if (sides[k]) follow(k, sides[k]); });
        var now = nowMs(), real = ringLast ? (now - ringLast) / 1000 : 1 / 60; ringLast = now; govern(real);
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
    function startQuality(){ return WEAK ? 2 : 3; }
    function govern(real){
      if (real > .25) return; // a hidden tab or a pause, not a slow device
      slow = slow * .96 + (real > 1 / 45 ? 1 : 0) * .04; ctl.n = (ctl.n || 0) + 1;
      if (ctl.n < 90 || slow < .55) return; ctl.n = 0; slow = 0;
      if (ctl.q === 3) ctl.q = 2; else if (ctl.scale > .75) ctl.scale = .7; else if (ctl.q > 0) ctl.q--; else { stage.halfRate = true; return; }
      arena.setQuality(ctl.q);
    }
    var waiting = [];
    var stage = {
      renderer: renderer, scene: scene, BATTLE: BATTLE, fight: null, arena: null, halfRate: false, quality: ctl,
      // tell the match what happened on the board; kept until the ring is up
      fightEvent: function(type, data){ if (arena) arena.fight.event(type, data); else if (type === 'start' || type === 'over'){ waiting.length = 0; waiting.push([type, data]); } },
      // one avatar, full body. view 'front': it faces you (your opponent); 'back': seen from behind, a little to the side (you)
      draw: function(ctx, w, h, av, o){
        o = o || {};
        waitFor(av, function(){ stage.draw(ctx, w, h, av, o); }); // pages that draw only once still get a picture
        if (!av.ready){ (PICS || (PICS = pictureStage())).draw(ctx, w, h, av, o); return; } // its picture until the 3D model is in (or if it can't load)
        size(w, h);
        // 'back': you, turned toward the board on your right; 'front': your opponent, facing you a little turned
        av.baseYaw = o.yaw !== undefined ? o.yaw : o.view === 'back' ? BACK_YAW : -.35;
        animate(av, o.name || 'idle', o.t || 0, o.time || 0);
        shadowsOn(av); av.root.position.set(o.x || 0, 0, 0); shadow.position.x = o.x || 0; shadow.visible = true; shadow.material.opacity = .55; ground.visible = !WEAK; rim.visible = true; key.castShadow = !WEAK; floorGroup.visible = false;
        hemi.intensity = LIGHT.single.sky * PI; key.intensity = LIGHT.single.key * PI; fill.intensity = LIGHT.single.fill * PI; spots.forEach(function(L){ L.visible = false; });
        var zm = o.zoom ? clamp(o.zoom, 0, 1) : 0; // 1: the head and shoulders, for picking a face
        cam.fov = 26 - 15 * zm; cam.aspect = w / h; cam.position.set(0, .6 + .30 * zm, 2.45 - .35 * zm); cam.lookAt(0, .5 + .365 * zm, 0); cam.updateProjectionMatrix();
        var parent = av.root.parent; scene.add(av.root); renderer.render(scene, cam); scene.remove(av.root); if (parent) parent.add(av.root);
        av.root.position.set(0, 0, 0); shadow.position.x = 0;
        ctx.clearRect(0, 0, w, h); ctx.drawImage(canvas, 0, 0, w, h);
      },
      // both players on one stage (the game's battle column). sides: { near: {av, name, t, time, x, yaw}, far: {...} }
      drawBattle: function(ctx, w, h, sides){
        if (ringBattle(ctx, w, h, sides)) return;
        size(w, h);
        var L = w / h > 1.2 ? BATTLE_WIDE : BATTLE;
        ['near', 'far'].forEach(function(k, i){ pools[k].position.set(L[k].x, .001, L[k].z); shadows[k].position.z = L[k].z;
          spots[i].position.set(L[k].x + .6, 3.2, L[k].z + 1.2); spots[i].target.position.set(L[k].x, .45, L[k].z); spots[i].target.updateMatrixWorld(); });
        shadow.visible = false; ground.visible = false; rim.visible = false; key.castShadow = false; floorGroup.visible = true; hemi.intensity = LIGHT.battle.sky * PI; key.intensity = LIGHT.battle.key * PI; fill.intensity = LIGHT.battle.fill * PI;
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
        var im = pic(pictureFor(av), o.view, function(){ stage.draw(ctx, w, h, av, o); });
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

  return { WEAK: WEAK, eyeTick: eyeTick, pictureFor: pictureFor, build: build, roomEnv: roomEnv, loadMotion: loadMotion, get motion(){ return MOTION; }, MODEL_DIR: MODEL_DIR, skinnedBox: skinnedBox, createStage: createStage, pictureStage: pictureStage, BATTLE: BATTLE, BATTLE_WIDE: BATTLE_WIDE, BACK_YAW: BACK_YAW, animate: animate, POSES: POSES, DUR: DUR, modelFor: modelFor, MODELS: MODELS, attach: attach, TIER_DYE: TIER_DYE };
});
