// site/avatar3d.js: 3D avatars for Squareless Chess, built from a few low-poly shapes with cel shading (Three.js r147).
// Chibi proportions in the spirit of handheld RPG trainer sprites; every design here is original.
// UMD: window.ChessTwoAvatar3D / module.exports. Needs THREE passed in, and site/avatars.js for the data.
//
//   build(T, spec, A)            -> avatar: { root, spec, pose(name, t, time), dispose() }  (about 1 unit tall, facing +z)
//   createStage(T, opts)         -> stage: one small WebGL renderer that draws avatars into 2D canvases:
//                                   stage.draw(ctx2d, w, h, avatar, {view: 'front'|'back', name, t, time})
//   POSES                        every pose name animate() knows (emotes use these)
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoAvatar3D = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var TAU = Math.PI * 2;
  var clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };

  // ---- what each tier and skin wears ----
  // top/bottom/shoe colours, the bottom's cut, the shoe type and extra pieces of clothing
  function outfit(spec){
    var O = { top: '#8b8f86', trim: '#6b6f68', sleeves: 'short', bottom: '#5b5f6a', cut: 'shorts', shoes: '#6b5a44', shoe: 'worn',
      tatters: false, jacket: null, vest: null, coat: null, cape: null, cap: null, circlet: false, gloves: null, belt: null,
      tophat: false, headset: false, stache: false, tie: null, plates: null, stripe: null, collar: null, horse: null };
    var k = spec.skin;
    if (k === 'paleo') return Object.assign(O, { top: '#d8c9a3', trim: '#b8a57a', sleeves: 'short', bottom: '#8a7a55', cut: 'shorts', shoes: '#5a3e22', shoe: 'boot', vest: '#6b7a3a', belt: '#4a3a24' });
    if (k === 'labcoat') return Object.assign(O, { top: '#7aa7d9', trim: '#5a87b9', sleeves: 'long', bottom: '#3a3f4a', cut: 'pants', shoes: '#2b2b2b', shoe: 'sneaker', coat: '#f4f6f6' });
    if (k === 'astro') return Object.assign(O, { top: '#eef1f4', trim: '#c9d0d8', sleeves: 'long', bottom: '#eef1f4', cut: 'pants', shoes: '#c9d0d8', shoe: 'boot', stripe: '#f08a24', collar: '#9aa4b0', gloves: '#eef1f4' });
    if (k === 'knight') return Object.assign(O, { top: '#9aa4ae', trim: '#6e7882', sleeves: 'long', bottom: '#6e7882', cut: 'pants', shoes: '#5a626a', shoe: 'boot', plates: '#c3cbd3', vest: '#2f55a8', gloves: '#6e7882' });
    if (k === 'racer') return Object.assign(O, { top: '#1b1d22', trim: '#2fd3b4', sleeves: 'long', bottom: '#1b1d22', cut: 'pants', shoes: '#1b1d22', shoe: 'sneaker', stripe: '#2fd3b4', gloves: '#1b1d22' });
    if (k === 'magnum') return Object.assign(O, { top: '#3a6ed6', trim: '#2a54aa', sleeves: 'short', bottom: '#c9b48a', cut: 'shorts', shoes: '#f2eee2', shoe: 'sneaker', collar: '#5a8ae6', horse: '#f4f1e6' });
    if (k === 'checkcaru') return Object.assign(O, { top: '#c8433a', trim: '#a0332c', sleeves: 'long', bottom: '#2b2f36', cut: 'pants', shoes: '#f2eee2', shoe: 'sneaker', headset: true });
    if (k === 'danny') return Object.assign(O, { top: '#2b2f36', trim: '#1b1d22', sleeves: 'long', bottom: '#2b2f36', cut: 'pants', shoes: '#111', shoe: 'boot', tophat: true, stache: true, tie: '#b8352c', collar: '#f2eee2' });
    switch (spec.tier){
      case 0: return Object.assign(O, { tatters: true });                                     // the chud: tattered and worn out
      case 1: return Object.assign(O, { top: '#e8e4da', trim: '#c9c4b8', bottom: '#3a4e78', cut: 'pants', shoes: '#d8d8d8', shoe: 'sneaker' });
      case 2: return Object.assign(O, { top: '#f2eee2', bottom: '#2b2f36', cut: 'pants', shoes: '#c8433a', shoe: 'sneaker', jacket: '#2fb3a0', cap: '#2fb3a0' });
      case 3: return Object.assign(O, { top: '#2b2f36', bottom: '#3a4e78', cut: 'pants', shoes: '#c8433a', shoe: 'sneaker', vest: '#d1a23a', gloves: '#1b1d22', belt: '#4a3a24', cap: '#c8433a' });
      case 4: return Object.assign(O, { top: '#f2eee2', bottom: '#1b1d22', cut: 'pants', shoes: '#1b1d22', shoe: 'boot', coat: '#5a2a7a', gloves: '#f2eee2' });
      default: return Object.assign(O, { top: '#f2eee2', bottom: '#1b1d22', cut: 'pants', shoes: '#3a2a14', shoe: 'boot', coat: '#7a1f2a', cape: '#a8323c', circlet: true, gloves: '#f1c96a' });
    }
  }

  // ---- materials: cel shading with a three-step ramp ----
  function toonKit(T){
    var ramp = new T.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
    ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
    var cache = {};
    // the ink outline: each part drawn again, inside out and pushed out along its normals, in dark ink
    var ink = new T.MeshBasicMaterial({ color: 0x1b1512, side: T.BackSide });
    ink.onBeforeCompile = function(sh){ sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(objectNormal) * 0.0075;'); };
    ink.userData.ink = true;
    return { ramp: ramp, ink: ink, mat: function(hex){ return cache[hex] || (cache[hex] = new T.MeshToonMaterial({ color: new T.Color(hex), gradientMap: ramp })); },
      dispose: function(){ for (var k in cache) cache[k].dispose(); ramp.dispose(); ink.dispose(); } };
  }

  // ---- the face: eyes, brows and mouth drawn on a canvas, wrapped onto the front of the head ----
  function drawFace(x, expr, eyes, stache, body){
    x.clearRect(0, 0, 128, 128);
    var ey = 74, ex = 30, sharp = eyes === 'sharp', sleepy = eyes === 'sleepy';
    x.lineCap = 'round';
    for (var s = -1; s <= 1; s += 2){
      var cx = 64 + s * ex;
      if (expr === 'happy'){ x.strokeStyle = '#1d1a17'; x.lineWidth = 6; x.beginPath(); x.arc(cx, ey + 6, 11, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); continue; }
      var h = expr === 'scared' ? 30 : sleepy ? 16 : sharp ? 22 : 27, w = expr === 'scared' ? 20 : 18;
      x.fillStyle = '#1d1a17'; x.beginPath(); x.ellipse(cx, ey, w * .62, h * .62, 0, 0, TAU); x.fill();
      x.fillStyle = expr === 'scared' ? '#5a7fa8' : '#3a5a8a'; x.beginPath(); x.ellipse(cx, ey + 3, w * .48, h * .42, 0, 0, TAU); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - 4, ey - h * .25, expr === 'scared' ? 3 : 4.5, 0, TAU); x.fill();
      if (sleepy){ x.fillStyle = 'rgba(0,0,0,0)'; }
      // brows: worried for scared, angled for confident
      x.strokeStyle = '#2b2018'; x.lineWidth = body === 'm' ? 7 : body === 'f' ? 4 : 5; x.beginPath();
      if (expr === 'scared' || expr === 'sad'){ x.moveTo(cx - s * 14, ey - h * .62 - 4); x.lineTo(cx + s * 8, ey - h * .62 - 14); }
      else if (expr === 'confident' || sharp){ x.moveTo(cx - s * 12, ey - h * .62 - 14); x.lineTo(cx + s * 10, ey - h * .62 - 6); }
      else { x.moveTo(cx - 11, ey - h * .62 - 9); x.lineTo(cx + 11, ey - h * .62 - 9); }
      x.stroke();
      if (body === 'f' && expr !== 'happy'){ // lashes at the outer corner
        x.strokeStyle = '#1d1a17'; x.lineWidth = 3; x.beginPath();
        for (var l = 0; l < 3; l++){ var a0 = -Math.PI / 2 + s * (.55 + l * .32), rx = w * .62, ry = h * .62; x.moveTo(cx + Math.cos(a0) * rx, ey + Math.sin(a0) * ry); x.lineTo(cx + Math.cos(a0) * (rx + 7), ey + Math.sin(a0) * (ry + 7)); }
        x.stroke();
      }
    }
    // blush, then the mouth
    x.fillStyle = 'rgba(230,110,100,.32)'; x.beginPath(); x.ellipse(24, 94, 9, 5, 0, 0, TAU); x.ellipse(104, 94, 9, 5, 0, 0, TAU); x.fill();
    var my = 106; x.strokeStyle = '#5a2a22'; x.lineWidth = 5; x.fillStyle = '#5a2a22';
    if (expr === 'scared'){ x.beginPath(); x.moveTo(52, my); for (var i = 0; i <= 6; i++) x.lineTo(52 + i * 4, my + (i % 2 ? -3 : 3)); x.stroke(); }
    else if (expr === 'happy'){ x.fillStyle = '#fff'; x.beginPath(); x.arc(64, my - 4, 12, .1 * Math.PI, .9 * Math.PI); x.closePath(); x.fill(); x.stroke(); }
    else if (expr === 'confident'){ x.beginPath(); x.moveTo(52, my); x.quadraticCurveTo(62, my + 6, 76, my - 5); x.stroke(); }
    else if (expr === 'shout'){ x.beginPath(); x.ellipse(64, my, 9, 8, 0, 0, TAU); x.fill(); }
    else if (expr === 'sad'){ x.beginPath(); x.arc(64, my + 9, 9, 1.2 * Math.PI, 1.8 * Math.PI); x.stroke(); }
    else { x.beginPath(); x.arc(64, my - 6, 9, .2 * Math.PI, .8 * Math.PI); x.stroke(); }
    if (stache){ // the fake mustache, with its string
      x.fillStyle = '#111'; x.beginPath(); x.moveTo(64, my - 12); x.bezierCurveTo(54, my - 20, 36, my - 14, 34, my - 4); x.bezierCurveTo(44, my - 9, 56, my - 8, 64, my - 9);
      x.bezierCurveTo(72, my - 8, 84, my - 9, 94, my - 4); x.bezierCurveTo(92, my - 14, 74, my - 20, 64, my - 12); x.fill();
      x.strokeStyle = 'rgba(240,240,240,.9)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(34, my - 5); x.lineTo(6, my - 30); x.moveTo(94, my - 5); x.lineTo(122, my - 30); x.stroke();
    }
  }

  // ---- building one avatar ----
  function build(T, spec, A){
    spec = A ? A.sanitize(spec) : spec;
    var kit = toonKit(T), M = kit.mat, O = outfit(spec), geos = [];
    var G = function(g){ geos.push(g); return g; };
    var mesh = function(g, hex, x, y, z){ var m = new T.Mesh(G(g), M(hex)); m.position.set(x || 0, y || 0, z || 0); return m; };
    var sph = function(r, sx, sy, sz){ return new T.SphereGeometry(r, 14, 11).scale(sx || 1, sy || 1, sz || 1); };
    var cyl = function(r0, r1, h){ return new T.CylinderGeometry(r0, r1, h, 8).translate(0, -h / 2, 0); }; // hangs down from its pivot
    var skin = A ? A.toneHex(spec.tone) : '#f4d6c3';
    var body = spec.body, wide = body === 'm' ? 1.2 : body === 'f' ? .88 : 1, hips = body === 'f' ? 1.14 : 1;
    if (body === 'f' && !spec.skin && spec.tier <= 1) O.cut = 'skirt'; // her Chud and Normie outfits have a skirt (torn on the Chud)
    var frail = spec.skin ? 1 : (spec.tier === 0 ? .82 : spec.tier === 1 ? .92 : 1); // the chud's arms and legs are thin

    var root = new T.Group(), hipsG = new T.Group(), torso = new T.Group(), neck = new T.Group(), head = new T.Group();
    root.add(hipsG); hipsG.position.y = .34; hipsG.add(torso); torso.add(neck); neck.position.y = .25; neck.add(head); head.position.y = .045;
    // legs: hip pivot, thigh, knee pivot, shin, shoe
    function leg(side){
      var hip = new T.Group(); hip.position.set(side * .055 * hips, 0, 0);
      var bare = O.cut === 'shorts' || O.cut === 'skirt';
      hip.add(mesh(cyl(.05 * frail * hips, .045 * frail, .17), O.cut === 'skirt' ? skin : O.bottom));
      var knee = new T.Group(); knee.position.y = -.16; hip.add(knee);
      knee.add(mesh(cyl(.038 * frail, .034 * frail, .15), bare ? skin : O.bottom));
      var foot = new T.Group(); foot.position.y = -.16; knee.add(foot);
      var shoe = mesh(new T.BoxGeometry(.075, .045, O.shoe === 'boot' ? .12 : .115).translate(0, -.005, .02), O.shoes);
      foot.add(shoe);
      if (O.shoe === 'boot') foot.add(mesh(new T.CylinderGeometry(.042, .045, .07, 8).translate(0, .03, 0), O.shoes));
      if (O.shoe === 'sneaker') foot.add(mesh(new T.BoxGeometry(.078, .014, .118).translate(0, -.026, .02), '#f2eee2'));
      if (O.tatters){ // a worn-out shoe: a sole flapping loose at the toe
        var flap = mesh(new T.BoxGeometry(.07, .012, .05), '#3a2e22', 0, -.03, .065); flap.rotation.x = .35; foot.add(flap); foot.userData.flap = flap;
      }
      return { hip: hip, knee: knee, foot: foot };
    }
    var legL = leg(-1), legR = leg(1);
    hipsG.add(legL.hip, legR.hip);
    // torso: chest, a shirt hem, clothing layers
    var chest = mesh(sph(.12, 1.05 * wide, 1.15, .82).translate(0, .12, 0), O.top); torso.add(chest);
    torso.add(mesh(new T.CylinderGeometry(.1 * hips, .105 * hips, .08, 10).translate(0, .01, 0), O.cut === 'shorts' || O.cut === 'pants' || O.cut === 'skirt' ? O.bottom : O.top));
    if (O.tatters){ // holes and patches on a faded tee, and a ragged hem
      torso.add(mesh(sph(.025, 1, 1, .4), '#5f625c', .05, .14, .095), mesh(sph(.018, 1, 1, .4), '#5f625c', -.06, .07, .093), mesh(new T.BoxGeometry(.04, .035, .01), '#a08a6a', -.03, .2, .094));
      for (var t = 0; t < 7; t++){ var ang = t / 7 * TAU; torso.add(mesh(new T.ConeGeometry(.018, .035, 4).rotateX(Math.PI), O.top, Math.sin(ang) * .115 * wide, .0, Math.cos(ang) * .09)); }
    }
    if (O.jacket){ torso.add(mesh(sph(.128, 1.06 * wide, 1.12, .84).translate(0, .12, -.006), O.jacket)); torso.add(mesh(new T.BoxGeometry(.05, .2, .02), O.top, 0, .12, .1)); }
    if (O.vest) torso.add(mesh(sph(.126, 1.06 * wide, 1.05, .84).translate(0, .11, -.004), O.vest), mesh(new T.BoxGeometry(.055, .22, .02), O.top, 0, .12, .1));
    if (O.coat){ torso.add(mesh(sph(.13, 1.08 * wide, 1.15, .86).translate(0, .12, -.004), O.coat), mesh(new T.CylinderGeometry(.12 * hips, .16 * hips, .2, 10).translate(0, -.08, 0), O.coat), mesh(new T.BoxGeometry(.04, .22, .02), O.top, 0, .12, .108));
      if (spec.tier >= 4 && !spec.skin) torso.add(mesh(new T.BoxGeometry(.012, .3, .012), '#f1c96a', .03, .05, .112), mesh(new T.BoxGeometry(.012, .3, .012), '#f1c96a', -.03, .05, .112)); }
    if (O.plates) torso.add(mesh(sph(.13, 1.1 * wide, 1.1, .86).translate(0, .12, -.004), O.plates), mesh(new T.BoxGeometry(.11, .2, .02), O.vest, 0, .08, .11));
    if (O.stripe) torso.add(mesh(new T.BoxGeometry(.25 * wide, .02, .2), O.stripe, 0, .14, 0));
    if (O.belt) torso.add(mesh(new T.CylinderGeometry(.106 * hips, .106 * hips, .025, 10), O.belt, 0, .02, 0), mesh(new T.BoxGeometry(.03, .03, .02), '#d1a23a', 0, .02, .105));
    if (O.collar) torso.add(mesh(new T.TorusGeometry(.055, .014, 6, 12).rotateX(Math.PI / 2), O.collar, 0, .25, 0));
    if (O.horse){ // a little horse head on the chest (Magnum Carlton's shirt), white on the shirt
      var hs = new T.Shape(), hp = [[0,0],[.5,0],[.5,.25],[.85,.55],[.95,.75],[.8,.85],[.55,.7],[.6,1],[.45,1.05],[.2,.95],[.05,.65],[0,.3]];
      hs.moveTo(hp[0][0], hp[0][1]); for (var hi = 1; hi < hp.length; hi++) hs.lineTo(hp[hi][0], hp[hi][1]);
      var hg = new T.ExtrudeGeometry(hs, { depth: .15, bevelEnabled: false }).translate(-.47, -.5, 0).scale(.075, .075, .075);
      torso.add(mesh(hg, O.horse, -.04 * wide, .16, .094));
    }
    if (O.tie) torso.add(mesh(new T.BoxGeometry(.025, .12, .012), O.tie, 0, .17, .105));
    if (O.cut === 'skirt'){ torso.add(mesh(new T.CylinderGeometry(.1 * hips, .16 * hips, .13, 10).translate(0, -.045, 0), O.bottom));
      if (O.tatters) for (var q = 0; q < 6; q++){ var aq = q / 6 * TAU + .3; torso.add(mesh(new T.ConeGeometry(.02, .04, 4).rotateX(Math.PI), O.bottom, Math.sin(aq) * .15 * hips, -.125, Math.cos(aq) * .15 * hips)); } }
    // arms: shoulder pivot, upper arm, elbow pivot, forearm, hand
    function arm(side){
      var sh = new T.Group(); sh.position.set(side * .122 * wide, .2, 0);
      var sleeveLong = O.sleeves === 'long' || O.coat || O.jacket;
      sh.add(mesh(sph(.04 * frail, 1, 1, 1), O.coat || O.jacket || O.plates || O.top));
      sh.add(mesh(cyl(.034 * frail, .03 * frail, .13), sleeveLong ? (O.coat || O.jacket || O.top) : O.top));
      if (!sleeveLong) sh.add(mesh(cyl(.026 * frail, .025 * frail, .13).translate(0, -.04, 0), skin));
      var el = new T.Group(); el.position.y = -.125; sh.add(el);
      el.add(mesh(cyl(.026 * frail, .023 * frail, .11), sleeveLong ? (O.coat || O.jacket || O.top) : skin));
      var hand = new T.Group(); hand.position.y = -.12; el.add(hand);
      hand.add(mesh(sph(.032, 1, 1.1, .9), O.gloves || skin));
      return { sh: sh, el: el, hand: hand };
    }
    var armL = arm(-1), armR = arm(1);
    torso.add(armL.sh, armR.sh);
    // the head: a big round chibi head, ears, hair, the face texture
    var HR = .175;
    head.add(mesh(sph(HR, 1, .96, .95).translate(0, .1, 0), skin));
    head.add(mesh(sph(.03, .6, 1, .6), skin, -HR * .98, .09, 0), mesh(sph(.03, .6, 1, .6), skin, HR * .98, .09, 0));
    neck.add(mesh(new T.CylinderGeometry(.035, .04, .06, 8).translate(0, .02, 0), skin));
    var faceCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null, faceTex = null, faceX = null;
    if (faceCanvas){
      faceCanvas.width = faceCanvas.height = 256; faceX = faceCanvas.getContext('2d'); faceX.scale(2, 2);
      faceTex = new T.CanvasTexture(faceCanvas);
      var fg = new T.SphereGeometry(HR * 1.012, 18, 14, Math.PI / 2 - .95, 1.9, Math.PI / 2 - .85, 1.55).scale(1, .96, .95).translate(0, .1, 0);
      var fm = new T.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false });
      var face = new T.Mesh(G(fg), fm); head.add(face);
      face.userData.mat = fm;
    }
    hair(T, head, spec, M, G, HR, O);
    // costume and tier headwear
    if (O.cap){ head.add(mesh(sph(HR * 1.04, 1, .62, 1).translate(0, .16, 0), O.cap)); var brim = mesh(new T.CylinderGeometry(.09, .09, .012, 12).scale(1, 1, .8), O.cap, 0, .18, .13); brim.rotation.x = .25; head.add(brim); }
    if (O.circlet) head.add(mesh(new T.TorusGeometry(HR * .98, .012, 6, 20).rotateX(Math.PI / 2), '#f1c96a', 0, .17, 0), mesh(new T.OctahedronGeometry(.022), '#c8433a', 0, .18, HR * .97));
    if (O.tophat) head.add(mesh(new T.CylinderGeometry(.19, .19, .015, 16), '#16181c', 0, .23, 0), mesh(new T.CylinderGeometry(.1, .11, .2, 14).translate(0, .33, 0), '#16181c'), mesh(new T.CylinderGeometry(.111, .111, .03, 14), '#b8352c', 0, .27, 0));
    if (O.headset){ head.add(mesh(new T.TorusGeometry(HR * 1.05, .012, 6, 16, Math.PI).rotateZ(0), '#2b2f36', 0, .1, 0), mesh(new T.CylinderGeometry(.045, .045, .03, 10).rotateZ(Math.PI / 2), '#2b2f36', -HR * 1.03, .09, 0), mesh(new T.CylinderGeometry(.045, .045, .03, 10).rotateZ(Math.PI / 2), '#2b2f36', HR * 1.03, .09, 0));
      var mic = mesh(new T.CylinderGeometry(.006, .006, .12, 5).rotateX(Math.PI / 2.4), '#2b2f36', HR * .8, .03, .09); head.add(mic); }
    // gear
    var g = spec.gear || {}, pet = null, cape = null, flame = null;
    if (g.head === 'explorer') head.add(mesh(new T.CylinderGeometry(.26, .26, .012, 18), '#b8a57a', 0, .2, 0), mesh(new T.CylinderGeometry(.13, .15, .1, 14).translate(0, .25, 0), '#c9b48a'), mesh(new T.CylinderGeometry(.151, .151, .022, 14), '#6b4a2a', 0, .21, 0));
    if (g.head === 'crown'){ head.add(mesh(new T.CylinderGeometry(.13, .12, .06, 10, 1, true), '#f1c96a', 0, .27, 0)); for (var c = 0; c < 6; c++){ var ca = c / 6 * TAU; head.add(mesh(new T.ConeGeometry(.025, .07, 4), '#f1c96a', Math.cos(ca) * .125, .33, Math.sin(ca) * .125)); } }
    if (g.head === 'headphones') head.add(mesh(new T.TorusGeometry(HR * 1.08, .016, 6, 16, Math.PI), '#2fb3a0', 0, .11, 0), mesh(new T.CylinderGeometry(.055, .055, .04, 12).rotateZ(Math.PI / 2), '#2fb3a0', -HR * 1.05, .09, 0), mesh(new T.CylinderGeometry(.055, .055, .04, 12).rotateZ(Math.PI / 2), '#2fb3a0', HR * 1.05, .09, 0));
    if (g.face === 'shades') head.add(mesh(new T.BoxGeometry(.24, .05, .02), '#111', 0, .1, HR * .96));
    if (g.face === 'monocle') head.add(mesh(new T.TorusGeometry(.03, .006, 6, 14), '#f1c96a', .055, .1, HR * .99), mesh(new T.CylinderGeometry(.002, .002, .12, 4), '#f1c96a', .08, .03, HR * .9));
    if (g.back === 'backpack') torso.add(mesh(new T.BoxGeometry(.18, .2, .08), '#6b5a3a', 0, .13, -.12), mesh(new T.CylinderGeometry(.04, .04, .19, 8).rotateZ(Math.PI / 2), '#7a8a5a', 0, .25, -.12));
    if (g.back === 'cape' && !O.cape){ cape = mesh(new T.PlaneGeometry(.28, .36, 1, 4).translate(0, -.18, 0), '#a8323c', 0, .25, -.1); cape.material = cape.material.clone(); cape.material.side = T.DoubleSide; torso.add(cape); }
    if (O.cape){ cape = mesh(new T.PlaneGeometry(.3, .4, 1, 4).translate(0, -.2, 0), O.cape, 0, .25, -.1); cape.material = cape.material.clone(); cape.material.side = T.DoubleSide; torso.add(cape); }
    if (g.back === 'jetpack'){ for (var j = -1; j <= 1; j += 2) torso.add(mesh(new T.CylinderGeometry(.04, .04, .18, 10), '#9aa4ae', j * .05, .12, -.13), mesh(new T.ConeGeometry(.04, .05, 10).rotateX(Math.PI), '#5a626a', j * .05, .005, -.13));
      flame = mesh(new T.ConeGeometry(.03, .09, 8).rotateX(Math.PI), '#f08a24', 0, -.06, -.13); flame.material = new T.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: .85 }); torso.add(flame); }
    if (g.hand === 'hammer') armR.hand.add(mesh(new T.CylinderGeometry(.008, .008, .16, 6), '#6b4a2a', 0, -.04, .02), mesh(new T.BoxGeometry(.07, .03, .03), '#8a929a', 0, -.12, .02));
    if (g.hand === 'trophy') armR.hand.add(mesh(new T.LatheGeometry([[0, 0], [.03, 0], [.012, .03], [.012, .06], [.05, .08], [.055, .14], [0, .12]].map(function(p){ return new T.Vector2(p[0], p[1]); }), 12), '#f1c96a', 0, -.02, .03));
    if (g.pet === 'raptor' || g.pet === 'ankylo') { pet = petMesh(T, g.pet, M, G); pet.position.set(.26, 0, .06); root.add(pet); }

    var face0 = O.stache;
    // ink outlines on every solid part (not the face decal or tiny bits), for the drawn, cel-shaded look
    var solid = [];
    root.traverse(function(o){ if (o.isMesh && o.material && o.material.isMeshToonMaterial && o.geometry && o.geometry.boundingSphere !== undefined) solid.push(o); });
    solid.forEach(function(o){ if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < .012 || (o.geometry.parameters && o.geometry.parameters.openEnded)) return; var l = new T.Mesh(o.geometry, kit.ink); l.renderOrder = -1; o.add(l); });
    var av = {
      root: root, spec: spec, tier: spec.tier, expr: '',
      setExpression: function(e){ if (!faceX || e === av.expr) return; av.expr = e; drawFace(faceX, e, spec.eyes, face0, spec.body); faceTex.needsUpdate = true; },
      pose: function(name, t, time){ animate(av, name, t || 0, time || 0); },
      dispose: function(){ geos.forEach(function(x){ x.dispose(); }); kit.dispose(); if (faceTex) faceTex.dispose(); root.traverse(function(o){ if (o.material && o.material.userData !== undefined && o.material.map === faceTex) o.material.dispose(); }); },
      j: { hips: hipsG, torso: torso, neck: neck, head: head, armL: armL, armR: armR, legL: legL, legR: legR, pet: pet, cape: cape, flame: flame },
      posture: spec.skin ? .8 : (A ? A.TIERS[spec.tier].posture : .5)
    };
    av.setExpression(av.posture < .2 ? 'scared' : av.posture > .6 ? 'confident' : 'neutral');
    animate(av, 'idle', 0, 0);
    return av;
  }

  function hair(T, head, spec, M, G, HR, O){
    if (O.tophat && spec.hair === 'buzz') return;
    var c = spec.hairColor, add = function(g, x, y, z){ var m = new T.Mesh(G(g), M(c)); m.position.set(x || 0, y || 0, z || 0); head.add(m); return m; };
    var cap = function(sy){ return new T.SphereGeometry(HR * 1.05, 12, 8, 0, TAU, 0, Math.PI * (sy || .52)).translate(0, .11, -.01); };
    switch (spec.hair){
      case 'buzz': add(new T.SphereGeometry(HR * 1.015, 12, 8, 0, TAU, 0, Math.PI * .42).translate(0, .1, -.01)); break;
      case 'short': add(cap(.44)); add(new T.BoxGeometry(.2, .04, .06), 0, .1 + HR * .74, HR * .72); break;
      case 'long': add(cap(.46)); add(new T.CylinderGeometry(HR * 1.02, HR * 1.12, .26, 12, 1, true, Math.PI * .34, Math.PI * 1.32).translate(0, .02, -.01)); add(new T.BoxGeometry(.24, .04, .06), 0, .1 + HR * .74, HR * .72); break;
      case 'ponytail': add(cap(.44)); add(new T.SphereGeometry(.06, 8, 6).scale(1, 1.6, 1), 0, .1, -.2); add(new T.BoxGeometry(.22, .04, .06), 0, .1 + HR * .74, HR * .72); break;
      case 'curly': add(cap(.44)); for (var i = 0; i < 9; i++){ var a = i / 9 * TAU; add(new T.SphereGeometry(.05, 7, 5), Math.cos(a) * HR * .85, .2 + Math.sin(i * 2.1) * .02, Math.sin(a) * HR * .8); } break;
      case 'bob': add(cap(.46)); add(new T.CylinderGeometry(HR * 1.06, HR * 1.12, .14, 12, 1, true, Math.PI * .3, Math.PI * 1.4).translate(0, .07, -.01)); add(new T.BoxGeometry(.24, .04, .06), 0, .1 + HR * .74, HR * .72); break;
      default: // messy: tufts sticking out every which way
        add(cap(.44));
        for (var k = 0; k < 7; k++){ var b = k / 7 * TAU, m = add(new T.ConeGeometry(.04, .09, 5), Math.cos(b) * HR * .7, .24, Math.sin(b) * HR * .6); m.rotation.set(Math.sin(b) * .9, 0, -Math.cos(b) * .9); }
    }
  }

  function petMesh(T, kind, M, G){
    var g = new T.Group(), col = kind === 'raptor' ? '#5aa060' : '#8a7a55', add = function(geo, hex, x, y, z){ var m = new T.Mesh(G(geo), M(hex)); m.position.set(x, y, z); g.add(m); return m; };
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

  // ---- animation: every pose is a function of time; the idle depends on the tier's posture ----
  var POSES = ['idle', 'wave', 'thumbs', 'think', 'cheer', 'dance', 'flex', 'clap', 'point', 'facepalm', 'shrug', 'stomp', 'sweat',
    'shuffle', 'robot', 'knighthop', 'groove', 'win', 'lose'];
  var DUR = 2.4;
  function set(av, k, pose){ // k: how far into the pose (eases in and out)
    var J = av.j;
    J.hips.position.y = .34 + (pose.bob || 0); J.hips.rotation.set(pose.hx || 0, pose.hy || 0, pose.hz || 0);
    J.torso.rotation.set(pose.sx || 0, pose.sy || 0, pose.sz || 0);
    J.neck.rotation.set(pose.nx || 0, pose.ny || 0, pose.nz || 0);
    var A = function(a, v, side){ a.sh.rotation.set(-v[0], side * (v[3] || 0), side * v[1]); a.el.rotation.set(-v[2], 0, 0); }; // v: [forward, out, elbow bend, twist]
    A(J.armL, pose.L, -1); A(J.armR, pose.R, 1);
    var L = function(l, v){ l.hip.rotation.set(v[0], 0, v[2] || 0); l.knee.rotation.set(v[1], 0, 0); l.foot.rotation.set(-(v[0] + v[1]) * .7, 0, 0); };
    L(J.legL, pose.lL || [0, 0]); L(J.legR, pose.lR || [0, 0]);
    av.root.rotation.y = av.baseYaw + (pose.spin || 0);
  }
  function animate(av, name, t, time){
    if (av.baseYaw === undefined) av.baseYaw = 0;
    var P = av.posture, s = Math.sin, J = av.j;
    // idle: the chud hunches, trembles and glances around; higher tiers stand tall with a slow breath
    var tremble = (1 - P) * .045 * s(time * 31) * (1 - P); // the chud shivers
    var base = { bob: s(time * 2.1) * .004, sx: .32 * (1 - P) + tremble, sz: tremble * .5, nx: -.18 * (1 - P) + .05 * s(time * 1.3),
      ny: (1 - P) * .45 * s(time * .9) * (s(time * .37) > .3 ? 1 : .2), L: [.12 * (1 - P), .25 - .15 * P, .9 * (1 - P) + .2], R: [.12 * (1 - P), .25 - .15 * P, .9 * (1 - P) + .2],
      lL: [0, 0, .04 * (1 - P) - .03 * P], lR: [0, 0, -.04 * (1 - P) + .03 * P] };
    if (P >= .85){ base.L = [.2, .7, 1.9]; base.R = [.2, .7, 1.9]; } // hands on hips
    if (P < .1){ base.L = [.75, .05, 2.2 + tremble * 4]; base.R = [.75, .05, 2.2 - tremble * 4]; } // arms wrapped round itself, shivering
    var w = clamp(Math.min(t / .25, (DUR - t) / .35), 0, 1);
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
      case 'flex': p.L = mix(base.L, [0, 1.6, 2.3]); p.R = mix(base.R, [0, 1.6, 2.3]); p.sx = num(p.sx, -.08); p.bob += s(t * 5) * .004; break;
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
      case 'lose': p.sx = num(p.sx, .5); p.nx = num(p.nx, .5); p.L = mix(base.L, [0, .05, .1]); p.R = mix(base.R, [0, .05, .1]); p.bob -= .02 * e; break;
    }
    set(av, e, p); petIdle(av, time);
  }
  function petIdle(av, time){
    var J = av.j;
    if (J.pet){ J.pet.position.y = Math.abs(Math.sin(time * 4)) * .03; J.pet.rotation.z = Math.sin(time * 4) * .08; }
    if (J.cape) J.cape.rotation.x = .12 + Math.sin(time * 1.7) * .06;
    if (J.flame){ var f = .8 + .3 * Math.sin(time * 40); J.flame.scale.set(f, f * 1.3, f); }
    var L = J.legL.foot.userData.flap; if (L) L.rotation.x = .25 + Math.abs(Math.sin(time * 6)) * .25;
  }

  // ---- a stage: one WebGL renderer drawing avatars into ordinary 2D canvases ----
  function createStage(T, opts){
    opts = opts || {};
    var canvas = document.createElement('canvas'), renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    renderer.setClearColor(0x000000, 0);
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .05, 20);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x24403a, .85));
    var key = new T.DirectionalLight(0xffffff, .9); key.position.set(1.5, 2.5, 2.5); scene.add(key);
    var rim = new T.DirectionalLight(0x8fe3ff, .45); rim.position.set(-2, 1.5, -2.5); scene.add(rim);
    var shadow = new T.Mesh(new T.CircleGeometry(.24, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .25 }));
    scene.add(shadow);
    var dpr = Math.min(2, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
    return {
      renderer: renderer,
      // view 'front': the avatar faces you (your opponent); 'back': seen from behind, a little to the side (you)
      draw: function(ctx, w, h, av, o){
        o = o || {};
        var pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
        av.baseYaw = o.view === 'back' ? Math.PI + .5 : -.35;
        animate(av, o.name || 'idle', o.t || 0, o.time || 0);
        cam.aspect = w / h; cam.position.set(0, .62, 3.1); cam.lookAt(0, .5, 0); cam.updateProjectionMatrix();
        scene.add(av.root); renderer.render(scene, cam); scene.remove(av.root);
        ctx.clearRect(0, 0, w, h); ctx.drawImage(canvas, 0, 0, w, h);
      },
      dispose: function(){ renderer.dispose(); }
    };
  }

  return { build: build, createStage: createStage, animate: animate, POSES: POSES, DUR: DUR, outfit: outfit, drawFace: drawFace };
});
