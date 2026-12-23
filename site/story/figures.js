// site/story/figures.js: the story's cast. Each is a carved and painted figurine, like a chessman that woke up: a turned
// body, a round head with a painted face that blinks, looks about and talks, sleeves with hands, and clothes, hats, beards
// and props picked by a short description (content/story/figures.json). Special bodies: pada (the pawn who guides you),
// queen, warder, clockwork, papers, cabinet, zero, rookbox, orangutan, curator.
// window.SqFigures.make(K) -> { build(spec) -> fig } ; fig: { root, h, head, eye() , act(name), talk(ms), lookAt(v3), update(t, dt) }
;(function(root){
  'use strict';
  function make(K){
    var T = K.T, TAU = K.TAU, cl = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
    var GEO = {};
    var LAC = { rough: .42, clear: .5, bump: 'wood', bs: .0009, detail: 'paint' }; // lacquer over carved wood: the grain shows faintly through the paint
    // cloth for robes and gowns: the robe's colour with a small repeating figure a shade lighter, and two bands of the trim's
    // colour above the hem (the lathe's picture runs round the body and up from the hem; the bottom of the picture is the hem)
    function robeTex(c, t){ return K.canvasTex('robe' + c + t, 512, 512, function(x, w, h){ x.fillStyle = c; x.fillRect(0, 0, w, h); var cl = new T.Color(c), lt = cl.clone().lerp(new T.Color('#ffffff'), .1).getStyle(), dk = cl.clone().multiplyScalar(.82).getStyle(), i, j;
        for (j = 0; j < 9; j++) for (i = 0; i < 16; i++){ var X = (i + (j % 2) * .5) * w / 16, Y = j * h * .1 + 18; x.fillStyle = lt; x.beginPath(); x.moveTo(X, Y - 7); x.lineTo(X + 5, Y); x.lineTo(X, Y + 7); x.lineTo(X - 5, Y); x.fill(); x.fillStyle = dk; x.fillRect(X - 1, Y - 1, 2, 2); }
        var tc = new T.Color(t).getStyle(); x.fillStyle = dk; x.fillRect(0, h * .86, w, h * .14); x.fillStyle = tc; x.fillRect(0, h * .885, w, 7); x.fillRect(0, h * .955, w, 4); for (i = 0; i < 32; i++){ x.beginPath(); x.arc((i + .5) * w / 32, h * .925, 4.5, 0, TAU); x.fill(); }
        K.age(x, w, h, .08, 51); }); }
    // a painted iris: the sphere's pole faces out of the eye, so the picture's rows are rings: lighter flecks round the pupil,
    // the colour, then a dark ring at its edge; fine strokes run outward like the fibres of a real iris
    function irisTex(c){ return K.canvasTex('iris' + c, 64, 128, function(x, w, h){ var b = new T.Color(c), lt = b.clone().lerp(new T.Color('#f0d8a0'), .35).getStyle(), dk = b.clone().multiplyScalar(.35).getStyle(), g = x.createLinearGradient(0, 0, 0, h * .5);
        g.addColorStop(0, lt); g.addColorStop(.3, b.getStyle()); g.addColorStop(.42, b.getStyle()); g.addColorStop(.52, dk); g.addColorStop(1, dk); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = dk; x.fillRect(0, h * .5, w, h * .5);
        for (var i = 0; i < 24; i++){ x.strokeStyle = i % 2 ? 'rgba(0,0,0,.18)' : 'rgba(255,240,200,.14)'; x.lineWidth = 1; x.beginPath(); x.moveTo(i * w / 24, h * .04); x.lineTo(i * w / 24 + 1, h * .24); x.stroke(); } }); }
    function coatTex(c, t){ return K.canvasTex('coat' + c + t, 512, 512, function(x, w, h){ x.fillStyle = c; x.fillRect(0, 0, w, h); var cl = new T.Color(c), lt = cl.clone().lerp(new T.Color('#ffffff'), .07).getStyle(), dk = cl.clone().multiplyScalar(.86).getStyle(), i;
        x.lineWidth = 1.4; for (i = -h; i < w; i += 5){ x.strokeStyle = (i / 5) % 2 ? lt : dk; x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); }
        var g = x.createLinearGradient(0, h * .7, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, h * .7, w, h * .3); x.fillStyle = new T.Color(t).getStyle(); x.fillRect(0, h * .945, w, 5); K.age(x, w, h, .07, 53); }); }
    function build(s){
      s = s || {}; var root = new T.Group(), body = new T.Group(), torso = new T.Group(), neck = new T.Group(), head = new T.Group(), arms = [], F = { root: root, spec: s, h: 1, head: head, parts: {} };
      root.add(body); body.add(torso); torso.add(neck); neck.add(head);
      var skin = K.mat(s.skin || '#d9a27a', { rough: .5, clear: .35 }), robe = K.mat(s.robe || '#4a5a7a', LAC), trim = K.mat(s.trim || '#c9a24a', s.trim ? LAC : { metal: .8, rough: .35 }), in2 = K.mat(s.inner || '#e8dfc8', LAC), hair = K.mat(s.hairColor || '#2a1f18', { rough: .7, bump: 'wood' }), dark = K.mat('#120d0a', { rough: .15, clear: 1 }), gold = K.gold(), i;
      var g = cl(s.girth || 1, .7, 1.5), sh = s.shape || 'coat', headR = .125, neckY = .66;
      var kind = s.kind || 'person', eyes = [], brows = [], mouth = null, spin = [], glowM = null;
      function lidGeo(R, line){ var k = 'lid' + R + line; return GEO[k] || (GEO[k] = line ? new T.SphereGeometry(R * .222, 20, 2, 0, TAU, .79, .065) : new T.SphereGeometry(R * .215, 20, 8, 0, TAU, 0, .84)); }
      function face(R, o){ // eyes, brows, nose, cheeks and mouth on a ball of radius R at the head's centre
        o = o || {}; var ex = R * .36, ey = R * .1, white = K.mat('#fbf6ea', { rough: .25, clear: 1 }), iris = K.mat('', { map: irisTex(s.eye || '#3a2a1c'), rough: .15, clear: 1 });
        [-1, 1].forEach(function(d){ var e = K.grp(), w = K.sph(R * .2, white, 0, 0, 0, 14), p = K.sph(R * .115, iris, 0, 0, R * .115, 16), q = K.sph(R * .06, dark, 0, 0, R * .185, 8), hi = K.sph(R * .03, K.light('#ffffff', 1.4), R * .05, R * .06, R * .22, 6); w.scale.set(.92, 1.1, .7); p.rotation.x = Math.PI / 2; [w, p, q, hi].forEach(function(m){ m.castShadow = false; }); var pu = K.grp(p, q, hi); e.add(w, pu);
          // a painted upper lid over the top of the iris and a fine dark line along its edge: a calm, friendly look instead of a stare
          if (!o.noLids){ var lid = K.put(new T.Mesh(lidGeo(R, 0), skin)), lash = K.put(new T.Mesh(lidGeo(R, 1), K.mat(s.lash || '#2a1a14', { rough: .6 }))); [lid, lash].forEach(function(m){ m.scale.set(1, 1.1, 1.18); m.rotation.x = .15; m.castShadow = false; e.add(m); }); } e.position.set(d * ex, ey, R * .86); e.rotation.y = d * .3; e.userData.pupil = pu; head.add(e); eyes.push(e);
          var b = K.box(R * .4, R * .085, R * .1, s.browColor ? K.mat(s.browColor, { rough: .8 }) : hair, d * ex, ey + R * .36, R * .9); b.rotation.set(-.2, d * .35, d * -.08); head.add(b); brows.push(b);
          if (!o.noCheeks){ var c = K.sph(R * .16, K.mat(s.cheek || '#d9705a', { rough: .8, op: .42 }), d * R * .56, -R * .22, R * .72, 10); c.scale.z = .3; c.rotation.y = d * .6; c.castShadow = false; head.add(c); } });
        if (!o.noNose){ var n = K.sph(R * .15 * (s.nose || 1), skin, 0, -R * .1, R * 1.02, 12); n.scale.set(.85, 1.15, 1.1); head.add(n); }
        mouth = K.sph(R * .17, K.mat('#5a1712', { rough: .5 }), 0, -R * .46, R * .84, 14); mouth.scale.set(1, .16, .4); mouth.castShadow = false; head.add(mouth);
      }
      // ---- special bodies ----
      if (kind === 'pada' || kind === 'pawn'){
        var iv = K.mat(s.robe || '#efe0bf', { rough: .35, clear: .7, bump: 'wood', bs: .002, detail: 'paint' }); headR = .2; neckY = .62;
        torso.add(K.turn([[.27, 0], [.27, .05], [.2, .09], [.22, .13], [.13, .24], [.1, .42], [.17, .52], [.09, .57], [.08, .62]], iv, 0, 0, 0, 36)); skin = iv; F.h = 1.02; s.nose = .8;
        head.position.y = .14; head.add(K.sph(headR, iv, 0, 0, 0, 28)); face(headR);
        var red = K.mat('#b8372c', { rough: .85, bump: 'cloth' }); var sc = K.tor(.115, .036, red, 0, .56, 0); sc.rotation.x = Math.PI / 2; torso.add(sc); var tail = K.box(.06, .2, .02, red, .1, .46, .13); tail.rotation.z = -.25; torso.add(tail); F.parts.tail = tail;
        torso.add(K.turn([[.02, 0], [.07, .02], [.075, .1], [.03, .14]], K.mat('#7a5230', { rough: .8, bump: 'cloth' }), -.17, .2, .1, 12));
        if (s.crown) for (i = 0; i < 8; i++){ var a8 = i / 8 * TAU; head.add(K.cone(.03, .1, gold, Math.cos(a8) * .13, .2, Math.sin(a8) * .13, 6)); }
        var st = K.grp(K.cyl(.011, .013, .72, K.wood('#5a3a22'), 0, .36, 0, 8), K.sph(.026, gold, 0, .74, 0, 10)); st.position.set(.26, 0, .08); st.rotation.z = -.06; torso.add(st); F.parts.staff = st;
      } else if (kind === 'queen'){
        robe = K.mat('', Object.assign({}, LAC, { map: robeTex(s.robe || '#b3202c', '#d9a441'), detail: null })); headR = .12; neckY = .74; F.h = 1.12; // a woven gown with gold bands
        torso.add(K.turn([[.33, 0], [.32, .06], [.2, .26], [.11, .46], [.13, .56], [.17, .64], [.06, .7], [.05, .76]], robe, 0, 0, 0, 40)); for (i = 0; i < 10; i++){ var aq = i / 10 * TAU, fl = K.box(.012, .36, .012, gold, Math.cos(aq) * .245, .17, Math.sin(aq) * .245); fl.rotation.set(Math.sin(aq) * -.42, 0, Math.cos(aq) * .42); torso.add(fl); }
        head.position.y = .1; head.add(K.sph(headR, skin, 0, 0, 0, 24)); s.browColor = '#3a1712'; face(headR); var hr = K.sph(headR * 1.12, hair, 0, .02, -.03, 20); head.add(hr); [-1, 1].forEach(function(d){ head.add(K.turn([[.01, 0], [.03, .05], [.026, .16], [.035, .24], [.01, .3]], hair, d * .115, -.24, -.02, 10)); });
        var cr = K.grp(K.cyl(.1, .085, .05, gold, 0, 0, 0, 24)); for (i = 0; i < 9; i++){ var ac = i / 9 * TAU; cr.add(K.cone(.018, .09, gold, Math.cos(ac) * .092, .06, Math.sin(ac) * .092, 5), K.sph(.012, K.mat(i % 2 ? '#d0344a' : '#2fae7a', { rough: .1, clear: 1 }), Math.cos(ac) * .094, .115, Math.sin(ac) * .094, 8)); } cr.position.y = .13; head.add(cr); F.parts.crown = cr;
      } else if (kind === 'warder'){
        var iv2 = K.mat(s.robe || '#e2cf9f', { rough: .42, clear: .4, bump: 'wood', detail: 'paint' }); skin = iv2; headR = .14; neckY = .62;
        torso.add(K.turn([[.23, 0], [.23, .06], [.2, .1], [.19, .4], [.15, .58], [.07, .63]], iv2, 0, 0, 0, 30)); head.position.y = .12; head.add(K.sph(headR, iv2, 0, 0, 0, 22)); s.browColor = '#b59a62'; face(headR, { noCheeks: 1 }); head.add(K.cone(headR * 1.08, .2, iv2, 0, .15, 0, 20), K.box(.03, .1, .02, iv2, 0, .03, headR + .01));
        var shd = new T.Group(), kite = new T.Shape(); kite.moveTo(-.13, .12); kite.quadraticCurveTo(0, .2, .13, .12); kite.quadraticCurveTo(.14, -.12, 0, -.26); kite.quadraticCurveTo(-.14, -.12, -.13, .12); shd.add(K.ext(kite, .02, K.mat('#8f2f22', LAC), 0, 0, 0, .008), K.box(.2, .02, .012, gold, 0, .03, .034), K.box(.02, .32, .012, gold, 0, -.03, .034)); shd.position.set(0, .44, .2); torso.add(shd); F.parts.shield = shd;
        var sw = K.grp(K.box(.03, .4, .008, K.mat('#cfd4da', { metal: .9, rough: .25 }), 0, .28, 0), K.box(.11, .02, .02, gold, 0, .08, 0), K.cyl(.012, .012, .08, K.wood('#3a2417'), 0, .03, 0)); sw.position.set(.24, .3, .1); sw.rotation.z = -.2; torso.add(sw);
      } else if (kind === 'clockwork'){
        var br = K.mat('#b9893c', { metal: .9, rough: .32 }), wn = K.wood('#4a2a1a'); headR = .12; neckY = .8; F.h = 1.12;
        torso.add(K.box(.66, .46, .4, wn, 0, .23, 0), K.box(.7, .03, .44, K.wood('#2c1810'), 0, .47, 0), K.box(.24, .34, .01, K.mat('#120c08', {}), -.17, .22, .201)); [[-.21, .28, .07], [-.12, .18, .05], [-.2, .13, .045]].forEach(function(p, j){ var gr = K.grp(K.cyl(p[2], p[2], .02, br, 0, 0, 0, 24)); for (var k = 0; k < 10; k++){ var a = k / 10 * TAU, t2 = K.box(.014, .022, .02, br, Math.cos(a) * p[2], 0, Math.sin(a) * p[2]); t2.rotation.y = -a; gr.add(t2); } gr.rotation.x = Math.PI / 2; gr.position.set(p[0], p[1], .212); torso.add(gr); spin.push([gr, j % 2 ? -1.6 : 1.1]); });
        torso.add(K.turn([[.15, .48], [.16, .6], [.12, .74], [.05, .78], [.045, .82]], robe, 0, 0, 0, 28), K.tor(.1, .02, gold, 0, .74, 0)); torso.children[torso.children.length - 1].rotation.x = Math.PI / 2;
        head.position.y = .1; head.add(K.sph(headR, br, 0, 0, 0, 24)); skin = br; s.browColor = '#5a3a12'; s.eye = '#2a6a8a'; face(headR, { noCheeks: 1 }); head.add(K.turn([[.13, 0], [.12, .05], [.03, .13], [.0005, .19]], robe, 0, .06, 0, 20), K.sph(.02, gold, 0, .26, 0, 10)); F.stiff = true;
      } else if (kind === 'papers'){
        headR = .15; neckY = .5; var pp = K.mat('#efe8d6', { rough: .95 }), r = K.rnd(5); for (i = 0; i < 22; i++){ var sheet = K.box(.36, .018, .27, i % 5 === 2 ? K.mat('#dcd2b8', { rough: .95 }) : pp, (r() - .5) * .04, .012 + i * .021, (r() - .5) * .04); sheet.rotation.y = (r() - .5) * .3; torso.add(sheet); }
        skin = pp; s.browColor = '#33405a'; head.position.y = .13; var pg = K.box(.32, .36, .02, pp, 0, .02, -.02); head.add(pg); for (i = 0; i < 7; i++) head.add(K.box(.2 - (i % 3) * .04, .005, .003, K.mat('#5a6a8a', {}), -.02, .16 - i * .012, -.008)); face(.15, { noNose: 1, noLids: 1 }); eyes.forEach(function(e){ e.position.z = .02; e.rotation.y = 0; }); brows.forEach(function(b){ b.position.z = .02; }); mouth.position.z = .0; head.children.forEach(function(c){ if (c.material && c.material.opacity === .42) c.position.z = -.01; }); var pn = K.cyl(.014, .014, .34, K.mat('#d9a02c', { rough: .5 }), .22, .1, .02, 8); pn.rotation.z = -.4; head.add(pn);
      } else if (kind === 'cabinet'){
        var bl = K.mat('#0d1016', { rough: .3, metal: .5, clear: 1 }); headR = .17; neckY = .9; F.h = 1.25; torso.add(K.box(.52, 1.2, .4, bl, 0, .6, 0)); for (i = 0; i < 9; i++) torso.add(K.box(.42, .012, .01, K.mat('#1d2330', { metal: .6, rough: .4 }), 0, .12 + i * .06, .203)); F.leds = []; for (i = 0; i < 24; i++){ var ld = K.box(.018, .018, .01, new T.MeshBasicMaterial({ color: '#2fb4ff' }), -.18 + (i % 8) * .051, .7 - Math.floor(i / 8) * .04, .204); torso.add(ld); F.leds.push(ld); }
        var fm = new T.MeshBasicMaterial({ color: '#5ad1ff' }); [-1, 1].forEach(function(d){ var e = K.box(.075, .075, .01, fm, d * .1, 0, .206); e.userData.led = 1; head.add(e); eyes.push(e); }); mouth = K.box(.2, .1, .01, fm, 0, -.13, .206); mouth.userData.w = 1; head.add(mouth); neck.position.z = 0;
      } else if (kind === 'zero'){
        headR = .2; neckY = .62; F.float = true; var nm = K.mat('#eef6ff', { rough: .12, clear: 1, glow: '#7fd8ff', gi: .35 }); head.add(K.sph(.17, nm, 0, 0, 0, 28)); s.browColor = '#5a7fb0'; s.eye = '#2f7bd6'; skin = nm; face(.17, { noNose: 1, noCheeks: 1 }); [.27, .34, .41].forEach(function(r0, j){ var ring = K.tor(r0, .007, K.light(['#7fd8ff', '#b58cff', '#ffd27f'][j], 1.6)); ring.rotation.x = 1.2 + j * .3; neck.add(ring); spin.push([ring, .7 - j * .5, 'z']); });
      } else if (kind === 'rookbox'){
        var wd = K.wood('#6b4428'); headR = .16; neckY = .62; torso.add(K.box(.56, .5, .4, wd, 0, .25, 0), K.box(.6, .03, .44, K.wood('#3a2114'), 0, .51, 0)); [-.16, 0, .16].forEach(function(x){ torso.add(K.cyl(.05, .05, .05, K.mat('#b9893c', { metal: .85, rough: .35 }), x, .3, .2, 20)); torso.children[torso.children.length - 1].rotation.x = Math.PI / 2; });
        torso.add(K.sph(.022, K.light('#ff6a3a', 2), .22, .44, .2, 10)); skin = K.mat('#e7d6ae', LAC); s.browColor = '#7a5a30'; head.position.y = .14; head.add(K.turn([[.2, -.14], [.19, -.1], [.14, -.04], [.15, .06], [.2, .1], [.2, .2]], skin, 0, 0, 0, 28)); for (i = 0; i < 6; i++){ var ar = i / 6 * TAU + .5; head.add(K.box(.075, .06, .05, skin, Math.sin(ar) * .175, .22, Math.cos(ar) * .175)); head.children[head.children.length - 1].rotation.y = ar; } face(.15, { noNose: 1 });
      } else if (kind === 'curator'){
        robe = K.mat('#5d6470', { rough: .6, clear: .2 }); headR = .12; neckY = .92; F.h = 1.32; torso.add(K.turn([[.19, 0], [.185, .05], [.14, .3], [.13, .6], [.17, .78], [.06, .88], [.04, .94]], robe, 0, 0, 0, 32), K.box(.05, .4, .02, K.mat('#1c1f26', { rough: .5 }), 0, .62, .135), K.cone(.03, .06, K.mat('#1c1f26', {}), 0, .84, .1, 4)); skin = K.mat('#e9ecf0', { rough: .3, clear: .8 }); s.browColor = '#8b93a0'; s.eye = '#93a4b8'; s.cheek = '#c7ced8'; head.position.y = .12; head.add(K.sph(headR, skin, 0, 0, 0, 26)); face(headR);
        var gl = new T.Mesh(new T.SphereGeometry(.2, 28, 18), new T.MeshPhysicalMaterial({ color: '#dff1ff', transparent: true, opacity: .16, roughness: .02, clearcoat: 1, depthWrite: false })); gl.renderOrder = 4; head.add(gl, K.cyl(.13, .15, .03, gold, 0, -.17, 0)); var keys = K.grp(K.tor(.05, .006, gold)); for (i = 0; i < 6; i++){ var ky = K.box(.008, .09, .004, gold, Math.sin(i - 2.5) * .035, -.09, i * .004); ky.rotation.z = (i - 2.5) * .16; keys.add(ky); } keys.position.set(.17, .5, .1); torso.add(keys); F.parts.keys = keys; s.sleeve = '#5d6470'; s.hand = '#ffffff';
      } else {
        // ---- a person: a turned body whose profile is their clothing ----
        var P = { coat: [[.2, 0], [.2, .05], [.16, .12], [.15, .3], [.17, .46], [.15, .58], [.06, .64], [.05, .68]], robe: [[.29, 0], [.28, .05], [.23, .2], [.18, .38], [.18, .5], [.14, .6], [.06, .65], [.05, .69]], gown: [[.32, 0], [.31, .05], [.2, .24], [.12, .4], [.14, .52], [.14, .58], [.05, .64], [.045, .69]], monk: [[.27, 0], [.26, .04], [.22, .25], [.21, .45], [.15, .59], [.06, .65], [.05, .69]], suit: [[.17, 0], [.175, .04], [.15, .1], [.15, .28], [.18, .5], [.15, .59], [.055, .64], [.05, .69]] }[sh] || null;
        P = (P || [[.2, 0], [.2, .05], [.16, .12], [.15, .3], [.17, .46], [.15, .58], [.06, .64], [.05, .68]]).map(function(p, j){ return [p[0] * (j < 6 ? g : 1), p[1]]; });
        if ((sh === 'robe' || sh === 'gown') && !s.plain) robe = K.mat('', Object.assign({}, LAC, { map: robeTex(s.robe || '#4a5a7a', s.trim || '#c9a24a'), detail: null }));
        else if (sh === 'coat' && !s.plain) robe = K.mat('', Object.assign({}, LAC, { map: coatTex(s.robe || '#4a5a7a', s.trim || '#c9a24a'), detail: null })); // wool twill with piping at the hem // woven: a tone-on-tone figure and bands at the hem
        torso.add(K.turn(P, robe, 0, 0, 0, 36));
        torso.add(K.cyl(P[0][0] * 1.06, P[0][0] * 1.1, .03, K.wood('#2c1a10'), 0, .012, 0, 36)); // the chessman's base
        var inl = K.tor(P[0][0] * 1.075, .0045, trim, 0, .028, 0); inl.rotation.x = Math.PI / 2; inl.castShadow = false; torso.add(inl); // with a fine inlaid line round its top
        if (sh === 'coat' || sh === 'suit'){ torso.add(K.box(.085, .27, .03, in2, 0, .47, .15 * g + .012)); [-1, 1].forEach(function(d){ var lp = K.box(.05, .26, .018, robe, d * .055, .48, .15 * g + .02); lp.rotation.z = d * .16; torso.add(lp); }); for (i = 0; i < 3; i++) torso.add(K.sph(.0085, trim, 0, .3 + i * .055, .16 * g + .012, 8)); if (!s.collar) torso.add(K.cyl(.064, .07, .035, robe, 0, .63, 0, 24)); [-1, 1].forEach(function(d){ var pk = K.box(.06, .012, .02, robe, d * .085 * g, .34, .145 * g + .01); pk.rotation.y = d * -.45; torso.add(pk); }); } // a stand collar and pocket flaps
        else { var bt = K.tor((sh === 'gown' ? .128 : .185) * g, .017, trim, 0, sh === 'gown' ? .4 : .38, 0); bt.rotation.x = Math.PI / 2; torso.add(bt); var hem = K.tor(P[1][0] * .985, .012, trim, 0, .055, 0); hem.rotation.x = Math.PI / 2; torso.add(hem); torso.add(K.box(.045, .3, .02, trim, 0, .22, P[2][0] * .97)); torso.children[torso.children.length - 1].rotation.x = -.2; var bz = (sh === 'gown' ? .128 : .185) * g; torso.add(K.box(.05, .038, .016, gold, 0, sh === 'gown' ? .4 : .38, bz + .014), K.box(.028, .018, .018, K.mat(s.robe || '#4a5a7a', LAC), 0, sh === 'gown' ? .4 : .38, bz + .016)); } // a buckle on the belt
        head.position.y = .1; head.add(K.sph(headR, skin, 0, 0, 0, 26)); [-1, 1].forEach(function(d){ var e = K.sph(headR * .2, skin, d * headR * .98, 0, 0, 10); e.scale.set(.5, 1, .8); head.add(e); }); face(headR);
        dress(s);
      }
      neck.position.y = neckY;
      function dress(s){
        var R = headR, h = s.hair || 'short', b = s.beard, c = s.collar, ht = s.hat, j, a;
        if (h === 'short' || h === 'side' || h === 'swept'){ var c0 = K.sph(R * 1.07, hair, 0, R * .16, -R * .12, 22); c0.scale.set(1, .98, 1); head.add(c0); if (h !== 'short'){ var q = K.sph(R * .5, hair, h === 'side' ? R * .4 : 0, R * .92, R * .32, 14); q.scale.set(1.5, .5, .9); q.rotation.z = h === 'side' ? -.35 : 0; head.add(q); } }
        else if (h === 'curly' || h === 'wild'){ for (j = 0; j < 22; j++){ a = j * 2.4; var y = -.2 + j / 22 * 1.2, rr = Math.sqrt(Math.max(0, 1.05 - y * y * .8)); if (Math.sin(a) * rr > .55 && y < .62) continue; head.add(K.sph(R * (h === 'wild' ? .36 : .27), hair, Math.cos(a) * rr * R, y * R, Math.sin(a) * rr * R, 9)); } }
        else if (h === 'long' || h === 'bob'){ head.add(K.sph(R * 1.1, hair, 0, R * .14, -R * .14, 22), K.turn(h === 'long' ? [[R * .7, -R * 2.2], [R * 1.05, -R * 1.2], [R * 1.1, 0], [R * .9, R * .5]] : [[R * .9, -R * .85], [R * 1.15, -R * .5], [R * 1.12, 0], [R * .9, R * .5]], hair, 0, 0, -R * .28, 20)); }
        else if (h === 'bun') head.add(K.sph(R * 1.07, hair, 0, R * .16, -R * .12, 22), K.sph(R * .42, hair, 0, R * 1.05, -R * .45, 14));
        else if (h === 'balding' || h === 'tonsure'){ var rg = K.tor(R * .93, R * .22, hair, 0, R * .1, -R * .14); rg.rotation.x = Math.PI / 2 - .12; head.add(rg); if (h === 'tonsure') head.children[0].castShadow = true; }
        else if (h === 'wig'){ var wg = K.mat('#e9e4d8', { rough: .85, bump: 'cloth' }); head.add(K.sph(R * 1.12, wg, 0, R * .2, -R * .14, 22)); [-1, 1].forEach(function(d){ for (var k = 0; k < 3; k++){ var rl = K.cyl(R * .22, R * .22, R * .7, wg, d * R * 1.08, -k * R * .4, -R * .1, 12); rl.rotation.x = Math.PI / 2; head.add(rl); } }); head.add(K.sph(R * .3, wg, 0, -R * .5, -R * 1.15, 12), K.box(R * .7, R * .3, R * .12, dark, 0, -R * .25, -R * 1.25)); }
        if (b === 'full' || b === 'long' || b === 'short'){ var L = b === 'long' ? 2.1 : b === 'full' ? 1.3 : .85; head.add(K.turn([[.002, -R * (.5 + L)], [R * .45, -R * (.25 + L * .7)], [R * .8, -R * .75], [R * .86, -R * .35], [R * .6, -R * .2]], hair, 0, 0, R * .14, 20)); mouth.position.z = R * 1.02; mouth.position.y = -R * .44; }
        if (b === 'goatee') head.add(K.cone(R * .2, R * .7, hair, 0, -R * 1.05, R * .68, 10)), head.children[head.children.length - 1].rotation.x = Math.PI - .25;
        if (b === 'mutton') [-1, 1].forEach(function(d){ var m = K.sph(R * .34, hair, d * R * .84, -R * .34, R * .28, 12); m.scale.set(.6, 1.5, 1); head.add(m); });
        if (b === 'moustache' || b === 'handlebar' || b === 'long' || b === 'full' || b === 'mutton') [-1, 1].forEach(function(d){ var m = K.sph(R * .2, hair, d * R * .2, -R * .3, R * 1.0, 10); m.scale.set(1.5, .55, .6); m.rotation.z = d * -.3; head.add(m); if (b === 'handlebar'){ var tp = K.tor(R * .16, R * .045, hair, d * R * .52, -R * .24, R * .92, 3.4); tp.rotation.z = d < 0 ? 1.5 : -1.7; head.add(tp); } });
        var rm = K.mat('#2a2420', { rough: .3, metal: .5 });
        if (s.glasses === 'round' || s.glasses === 'square') [-1, 1].forEach(function(d){ var r2 = K.tor(R * .27, R * .03, s.glasses === 'square' ? K.mat('#1a1614', { rough: .3, clear: 1 }) : gold, d * R * .37, R * .1, R * 1.12); head.add(r2); if (d > 0) head.add(K.box(R * .22, R * .04, R * .04, gold, 0, R * .13, R * 1.13)); });
        if (s.glasses === 'monocle') head.add(K.tor(R * .28, R * .035, gold, R * .37, R * .1, R * 1.12), K.cyl(.0025, .0025, R * 1.8, gold, R * .66, -R * .8, R * .95, 5));
        if (s.glasses === 'shades') head.add(K.box(R * 1.35, R * .34, R * .1, dark, 0, R * .12, R * 1.06));
        // collars and neckwear
        if (c === 'ruff'){ for (j = 0; j < 22; j++){ a = j / 22 * TAU; var pl = K.box(.03, .035, .05, K.mat('#f6f2e8', { rough: .8 }), Math.cos(a) * .115, .67, Math.sin(a) * .115); pl.rotation.y = -a + Math.PI / 2; pl.rotation.z = j % 2 ? .5 : -.5; torso.add(pl); } torso.add(K.cyl(.13, .13, .012, K.mat('#f6f2e8', { rough: .8 }), 0, .67, 0, 30)); }
        if (c === 'lace') torso.add(K.turn([[.17, .56], [.14, .6], [.07, .66]], K.mat('#f3ede0', { rough: .9 }), 0, .01, 0, 26));
        if (c === 'cravat') torso.add(K.sph(.045, in2, 0, .62, .085, 12), K.sph(.036, in2, 0, .575, .115, 12), K.sph(.03, in2, 0, .535, .13, 12));
        if (c === 'tie') torso.add(K.cone(.022, .19, K.mat(s.tie || '#8a2a2a', LAC), 0, .5, .15 * g + .034, 4), K.box(.028, .03, .02, K.mat(s.tie || '#8a2a2a', LAC), 0, .605, .1)), torso.children[torso.children.length - 2].rotation.set(0, Math.PI / 4, 0);
        if (c === 'bow') [-1, 1].forEach(function(d){ var w = K.cone(.026, .05, K.mat(s.tie || '#1a1614', LAC), d * .027, .62, .1, 4); w.rotation.z = d * Math.PI / 2; torso.add(w); });
        if (c === 'scarf' || c === 'shawl'){ var sf = K.tor(.088, .032, K.mat(s.tie || '#a83a2a', { rough: .95, bump: 'cloth' }), 0, .645, 0); sf.rotation.x = Math.PI / 2; torso.add(sf); if (c === 'shawl'){ var sw2 = K.turn([[.245 * g, .3], [.23 * g, .46], [.17, .58], [.08, .66]], K.mat(s.tie || '#f4efe2', { rough: .95, bump: 'cloth' }), 0, 0, 0, 28); torso.add(sw2); } }
        if (c === 'necklace') for (j = 0; j < 13; j++){ a = (j / 12 - .5) * 2.6; torso.add(K.sph(.012, j % 2 ? gold : K.mat('#c23a3a', { rough: .15, clear: 1 }), Math.sin(a) * .11, .56 - Math.cos(a) * .05, .05 + Math.cos(a) * .105, 8)); }
        if (c === 'medals') for (j = 0; j < 5; j++) torso.add(K.cyl(.016, .016, .006, gold, .06 + (j % 3) * .036, .5 - Math.floor(j / 3) * .045, .155 * g, 12)), torso.children[torso.children.length - 1].rotation.x = Math.PI / 2;
        // hats
        var hm = K.mat(s.hatColor || '#7a2f35', { rough: .8, bump: 'cloth' });
        if (ht === 'turban'){ for (j = 0; j < 5; j++){ var tb = K.tor(R * (.92 - j * .1), R * .26, hm, 0, R * (.55 + j * .2), -R * .05); tb.rotation.set(Math.PI / 2 + (j % 2 ? .12 : -.12), (j % 2 ? .1 : -.1), 0); head.add(tb); } head.add(K.sph(R * .5, hm, 0, R * 1.35, -R * .05, 14)); if (s.jewel) head.add(K.sph(R * .15, K.mat(s.jewel, { rough: .1, clear: 1 }), 0, R * .85, R * 1.0, 12), K.cone(R * .1, R * .7, K.mat('#f3efe2', { rough: .9 }), 0, R * 1.35, R * .85, 8)); }
        if (ht === 'crown' || ht === 'tallcrown'){ var cH = ht === 'crown' ? R * .5 : R * 1.1; head.add(K.cyl(R * 1.02, R * .95, cH, gold, 0, R * .55 + cH / 2, 0, 24)); for (j = 0; j < 8; j++){ a = j / 8 * TAU; head.add(ht === 'crown' ? K.cone(R * .16, R * .5, gold, Math.cos(a) * R * .93, R * .55 + cH + R * .2, Math.sin(a) * R * .93, 5) : K.box(R * .22, R * .3, R * .22, gold, Math.cos(a) * R * .9, R * .55 + cH + R * .1, Math.sin(a) * R * .9), K.sph(R * .1, K.mat(j % 2 ? '#2f7bd6' : '#d0344a', { rough: .1, clear: 1 }), Math.cos(a) * R * 1.03, R * .55 + cH * .5, Math.sin(a) * R * 1.03, 8)); } }
        if (ht === 'gauze'){ head.add(K.cyl(R * .86, R * .98, R * .55, hm, 0, R * .75, 0, 24), K.box(R * 1.2, R * .6, R * .9, hm, 0, R * 1.1, -R * .3)); [-1, 1].forEach(function(d){ var wn2 = K.box(R * 1.5, R * .05, R * .16, hm, d * R * 1.5, R * .85, -R * .55); wn2.rotation.z = d * -.06; head.add(wn2); }); }
        if (ht === 'eboshi') head.add(K.turn([[R * .95, 0], [R * .9, R * .5], [R * .6, R * 1.3], [R * .3, R * 1.55], [.0005, R * 1.6]], hm, 0, R * .45, -R * .08, 20));
        if (ht === 'cap' || ht === 'kufi') head.add(K.turn([[R * 1.05, 0], [R * 1.02, R * .3], [R * .8, R * .55], [.0005, R * .68]], hm, 0, R * .45, 0, 22)), ht === 'cap' && head.add(K.box(R * 1.1, R * .06, R * .7, hm, 0, R * .5, R * .95));
        if (ht === 'beret'){ var be = K.sph(R * 1.15, hm, R * .15, R * .85, -R * .05, 20); be.scale.y = .36; be.rotation.z = -.2; head.add(be, K.cyl(.004, .004, .025, hm, R * .2, R * 1.3, 0, 6)); }
        if (ht === 'tophat') head.add(K.cyl(R * 1.5, R * 1.5, R * .07, hm, 0, R * .72, 0, 32), K.cyl(R * .95, R * .92, R * 1.5, hm, 0, R * 1.45, 0, 30), K.cyl(R * .95, R * .95, R * .22, K.mat('#5a1f28', LAC), 0, R * .86, 0, 30));
        if (ht === 'bowler') head.add(K.cyl(R * 1.38, R * 1.38, R * .07, hm, 0, R * .7, 0, 32), K.turn([[R * .98, 0], [R * .95, R * .4], [R * .6, R * .8], [.0005, R * .9]], hm, 0, R * .7, 0, 24));
        if (ht === 'fedora' || ht === 'panama') head.add(K.cyl(R * 1.5, R * 1.55, R * .06, hm, 0, R * .7, 0, 32), K.turn([[R * .98, 0], [R * .95, R * .5], [R * .72, R * .85], [R * .3, R * .8], [.0005, R * .74]], hm, 0, R * .72, 0, 24), K.cyl(R * 1.0, R * 1.0, R * .2, K.mat('#1f1a18', LAC), 0, R * .82, 0, 24));
        if (ht === 'plume') head.add(K.cyl(R * 1.45, R * 1.5, R * .07, hm, 0, R * .72, 0, 30), K.cyl(R * .8, R * .92, R * .7, hm, 0, R * 1.05, 0, 24)), (function(){ for (var k = 0; k < 7; k++) head.add(K.sph(R * (.3 - k * .025), K.mat('#f0ebe0', { rough: .95 }), -R * (.6 + k * .16), R * (1.1 + Math.sin(k * .5) * .55), -R * (.2 + k * .14), 9)); })();
        if (ht === 'flower'){ for (j = 0; j < 6; j++){ a = j / 6 * TAU; head.add(K.sph(R * .15, K.mat('#fff4e0', { rough: .6 }), R * .75 + Math.cos(a) * R * .17, R * .75 + Math.sin(a) * R * .17, R * .4, 8)); } head.add(K.sph(R * .12, K.mat('#f2b43a', {}), R * .75, R * .75, R * .5, 8)); }
        if (ht === 'headphones'){ var hp = K.tor(R * 1.2, R * .1, K.mat(s.hatColor || '#2fb3a0', LAC), 0, R * .1, 0, Math.PI); head.add(hp); [-1, 1].forEach(function(d){ var e = K.cyl(R * .4, R * .4, R * .25, K.mat(s.hatColor || '#2fb3a0', LAC), d * R * 1.2, 0, 0, 18); e.rotation.z = Math.PI / 2; head.add(e); }); }
        if (ht === 'fur'){ for (j = 0; j < 16; j++){ a = j / 16 * TAU; head.add(K.sph(R * .34, hm, Math.cos(a) * R * .9, R * .72, Math.sin(a) * R * .9, 9)); } head.add(K.sph(R * .95, hm, 0, R * .95, 0, 16)); }
        if (ht === 'hood') head.add(K.turn([[R * 1.05, -R * 1.1], [R * 1.25, -R * .3], [R * 1.15, R * .6], [R * .6, R * 1.15], [.0005, R * 1.35]], hm, 0, 0, -R * .42, 22));
        if (ht === 'mop'){ head.add(K.sph(R * 1.12, hair, 0, R * .2, -R * .1, 20)); }
      }
      // ---- arms: sleeve and hand, on a shoulder joint ----
      if (['person', 'queen', 'clockwork', 'curator'].indexOf(kind) >= 0){
        var sy = kind === 'curator' ? .8 : kind === 'queen' ? .62 : kind === 'clockwork' ? .7 : .57, sx = (kind === 'curator' ? .16 : kind === 'queen' ? .15 : kind === 'clockwork' ? .13 : .145) * (kind === 'person' ? Math.max(.95, g) : 1), sl = K.mat(s.sleeve || s.robe || (kind === 'queen' ? '#b3202c' : '#4a5a7a'), LAC), hd = s.hand ? K.mat(s.hand, { rough: .7 }) : skin, wide = sh === 'robe' || sh === 'monk' || kind === 'queen';
        [-1, 1].forEach(function(d){ var A = K.grp(), fo = K.grp(); A.add(K.sph(.052, sl, 0, 0, 0, 14)); var up = K.cyl(.045, .042, .17, sl, 0, -.085, 0, 14); A.add(up); fo.add(K.cyl(wide ? .062 : .036, .04, .16, sl, 0, -.08, 0, 14), K.sph(.036, hd, 0, -.18, 0, 14)); var th = K.sph(.014, hd, -d * .02, -.17, .026, 10); th.scale.set(.9, 1.5, .9); th.rotation.z = d * .5; fo.add(th); /* a carved thumb, so a hand reads as a hand */ if (wide) fo.add(K.cyl(.064, .064, .012, trim, 0, -.155, 0, 16)); else fo.add(K.cyl(.039, .039, .02, in2, 0, -.15, 0, 14)); fo.position.y = -.17; A.add(fo); A.position.set(d * sx, sy, 0); A.userData.fo = fo; A.userData.d = d; torso.add(A); arms.push(A); });
        prop(s.prop, arms[1].userData.fo, arms[0].userData.fo);
      }
      function prop(p, H, L){ if (!p) return; var y = -.2, o;
        if (p === 'book' || p === 'ledger') o = K.grp(K.box(.13, .17, .035, K.mat(s.propColor || '#7a2f22', LAC)), K.box(.12, .16, .037, K.mat('#efe6cf', {}), .006, 0, 0));
        if (p === 'quill' || p === 'brush') o = p === 'quill' ? K.grp(K.cone(.022, .2, K.mat('#f3efe4', { rough: .9 }), 0, .1, 0, 5), K.cyl(.003, .001, .07, dark, 0, -.03, 0, 6)) : K.grp(K.cyl(.007, .007, .17, K.wood('#8a5a30'), 0, .06, 0, 8), K.cone(.012, .05, dark, 0, -.045, 0, 8));
        if (p === 'cup') o = K.grp(K.turn([[.02, 0], [.032, .01], [.036, .05], [.034, .052], [.028, .012], [.0005, .012]], K.mat('#f3f0ea', { rough: .2, clear: 1 }), 0, 0, 0, 18), K.cyl(.045, .03, .007, K.mat('#f3f0ea', { rough: .2, clear: 1 }), 0, -.004, 0, 20));
        if (p === 'lamp') o = K.grp(K.turn([[.01, 0], [.04, .01], [.045, .035], [.02, .05]], gold, 0, 0, 0, 16), K.candle(.05)), o.children[1].position.y = .04;
        if (p === 'diamond') o = K.grp(new T.Mesh(new T.OctahedronGeometry(.045), new T.MeshPhysicalMaterial({ color: '#dff6ff', roughness: .02, metalness: .1, clearcoat: 1, emissive: '#6fc8ff', emissiveIntensity: .5, flatShading: true }))), spin.push([o, 1.4]);
        if (p === 'staff' || p === 'cane' || p === 'spear') o = K.grp(K.cyl(.009, .011, p === 'cane' ? .5 : .95, K.wood('#4a2f1c'), 0, p === 'cane' ? -.12 : .06, 0, 8), p === 'spear' ? K.cone(.024, .09, K.mat('#cfd4da', { metal: .9, rough: .3 }), 0, .57, 0, 4) : K.sph(.024, gold, 0, p === 'cane' ? .14 : .55, 0, 12));
        if (p === 'fan') o = K.grp(K.cyl(.09, .09, .004, K.mat(s.propColor || '#e9dcc0', { side2: 1 }), 0, .08, 0, 24, 0), K.cyl(.005, .005, .1, K.wood('#5a3520'), 0, -.03, 0, 6)), o.children[0].rotation.x = Math.PI / 2;
        if (p === 'clock') o = K.grp(K.box(.15, .085, .05, K.wood('#6b4028')), K.cyl(.03, .03, .01, K.mat('#f6f0e0', {}), -.037, 0, .026, 20), K.cyl(.03, .03, .01, K.mat('#f6f0e0', {}), .037, 0, .026, 20)), o.children[1].rotation.x = o.children[2].rotation.x = Math.PI / 2;
        if (p === 'flower') o = K.grp(K.cyl(.004, .004, .13, K.mat('#3f7a3a', {}), 0, 0, 0, 6), K.sph(.03, K.mat('#d0344a', { rough: .6 }), 0, .075, 0, 10));
        if (p === 'trophy') o = K.grp(K.turn([[.03, 0], [.03, .015], [.01, .025], [.01, .05], [.04, .08], [.045, .13]], gold, 0, 0, 0, 20));
        if (p === 'hammer') o = K.grp(K.cyl(.009, .009, .17, K.wood('#6b4428'), 0, 0, 0, 8), K.box(.08, .035, .035, K.mat('#8f979f', { metal: .8, rough: .4 }), 0, .08, 0));
        if (p === 'phone' || p === 'tablet') o = K.grp(K.box(p === 'phone' ? .055 : .15, p === 'phone' ? .1 : .11, .008, dark), K.box(p === 'phone' ? .047 : .138, p === 'phone' ? .088 : .098, .001, K.light('#7fd8ff', 1.3), 0, 0, .005));
        if (p === 'abacus') o = K.grp(K.box(.17, .1, .012, K.wood('#5a3520'))), (function(){ for (var i = 0; i < 12; i++) o.add(K.sph(.0095, K.mat(['#c23a2f', '#e0b04a', '#2f7a5a'][i % 3], LAC), -.06 + (i % 4) * .04, .03 - Math.floor(i / 4) * .03, .012, 8)); })();
        if (p === 'coins') o = K.grp.apply(null, [0, 1, 2, 3, 4].map(function(i){ return K.cyl(.022, .022, .007, gold, Math.sin(i) * .006, i * .008, 0, 16); }));
        if (p === 'telegraph') o = K.grp(K.box(.11, .02, .06, K.wood('#5a3520')), K.box(.07, .008, .014, gold, 0, .03, 0), K.sph(.012, dark, .036, .04, 0, 8));
        if (p === 'mic') o = K.grp(K.cyl(.011, .009, .13, dark, 0, 0, 0, 10), K.sph(.022, K.mat('#9aa4ae', { metal: .8, rough: .4 }), 0, .075, 0, 12));
        if (p === 'piece') o = K.grp(K.turn([[.026, 0], [.026, .012], [.012, .03], [.01, .06], [.02, .07], [.012, .078], [.018, .095], [.0005, .115]], K.mat('#e7cf9c', LAC), 0, 0, 0, 18));
        if (!o) return; o.position.set(0, y, .02); o.rotation.x = Math.PI / 2 - .5; o.userData.prop = 1; H.add(o); F.parts.prop = o; }
      // ---- life: breath, blinks, glances, gestures, talking ----
      var act = null, actT = 0, talkEnd = 0, target = new T.Vector3(), hasT = false, seed = (s.robe || s.kind || 'x').split('').reduce(function(a, c){ return a + c.charCodeAt(0); }, 0) % 17, hy = 0, hx = 0, now = 0, mood = '', tmp = new T.Vector3();
      if (s.stoop) torso.rotation.x = s.stoop;
      root.scale.setScalar(s.size || 1);
      F.eye = function(){ return head.getWorldPosition(new T.Vector3()); };
      F.act = function(n){ act = n; actT = 0; };
      F.mood = function(m){ mood = m || ''; };
      // talking follows the line's letters at about the pace of speech: open on vowels, shut on m, b and p and between words
      var rr = K.rnd(seed * 131 + 7), words = '', talkT0 = 0, mo = 0, nextBlink = .4 + rr() * 2.5, blinkT = 9, sacT = .3, sx = 0, sy2 = 0, ey2 = 0, ex2 = 0, hv = { y: 0, x: 0 }, hearEnd = -1, hearMood = '', nodAt = 0, nodT = 9, lastWy = 0;
      F.talk = function(ms, text){ talkEnd = now + (ms || 0) / 1000; if (text !== undefined){ words = String(text); talkT0 = now; } };
      F.hear = function(sec, md){ hearEnd = now + (sec || 0); hearMood = md || ''; nodAt = now + .7 + rr() * 1.3; };
      function viseme(ch){ return /[aAoO]/.test(ch) ? 1 : /[eEiIuUyYwW]/.test(ch) ? .62 : /[mbpMBP]/.test(ch) ? .04 : /[\s]/.test(ch) ? .12 : /[.,!?;:\u2014-]/.test(ch) ? 0 : .38; }
      F.lookAt = function(v){ if (v){ target.copy(v); hasT = true; } else hasT = false; };
      F.update = function(t, dt){
        now = t; actT += dt; var q = t + seed, talking = t < talkEnd, br = Math.sin(q * 1.8), e = 0, k = act ? cl(actT / .22, 0, 1) * cl((1.5 - actT) / .4, 0, 1) : 0; if (act && actT > 1.5) act = null;
        body.position.y = F.float ? .06 + Math.sin(q * 1.2) * .035 : 0; body.rotation.set(0, 0, 0); body.scale.set(1, 1 + br * .006, 1); torso.rotation.z = Math.sin(q * .7) * .012; torso.rotation.y = 0; torso.rotation.x = (s.stoop || 0) + .01 * br;
        // head: turn toward whoever is speaking, with small glances
        var wy = Math.sin(q * .43) * .12, wx = Math.sin(q * .61) * .04; if (hasT){ tmp.copy(target); root.worldToLocal(tmp); tmp.y -= neckY + .1; wy = cl(Math.atan2(tmp.x, tmp.z), -1, 1) + Math.sin(q * .9) * .03; wx = cl(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -.5, .5); }
        // the eyes get there first, the head follows on a soft spring; a big turn comes with a blink, as people do
        if (Math.abs(wy - lastWy) > .35 && blinkT > .3) blinkT = 0; lastWy = wy;
        var ze = 1 - Math.exp(-dt * 26); ey2 += (wy - ey2) * ze; ex2 += (wx - ex2) * ze;
        var w0 = F.stiff ? 9 : 6.5, f0 = 1 + 2 * dt * w0, ho = dt * w0 * w0, di = 1 / (f0 + dt * ho), y0 = hy, x0 = hx; hy = (f0 * hy + dt * hv.y + dt * ho * wy) * di; hv.y = (hv.y + ho * (wy - y0)) * di; hx = (f0 * hx + dt * hv.x + dt * ho * wx) * di; hv.x = (hv.x + ho * (wx - x0)) * di;
        neck.rotation.set(hx, hy, 0);
        // little glances: every second or two the eyes jump a touch, less while talking
        sacT -= dt; if (sacT <= 0){ sacT = (talking ? 1.1 : .5) + rr() * 1.7; sx = (rr() - .5) * (talking ? .1 : .18); sy2 = (rr() - .5) * .08; }
        // listening: a small nod now and then, brows up at surprising news
        var hearing = t < hearEnd && !talking; if (hearing && t >= nodAt){ nodT = 0; nodAt = t + 1.6 + rr() * 2.2; } nodT += dt; if (nodT < .55) neck.rotation.x += Math.sin(nodT / .55 * Math.PI) * .07;
        if (talking){ neck.rotation.x += Math.sin(q * 9) * .035; neck.rotation.z = Math.sin(q * 4.3) * .045; if (kind === 'pada') body.position.y += Math.abs(Math.sin(q * 6.5)) * .02; }
        if (act === 'nod') neck.rotation.x += Math.sin(actT * 12) * .22 * k; if (act === 'shake') neck.rotation.y += Math.sin(actT * 14) * .35 * k; if (act === 'hop'){ body.position.y += Math.abs(Math.sin(actT * 8)) * .13 * k; } if (act === 'bow') torso.rotation.x += .55 * k; if (act === 'lean') torso.rotation.x += .22 * k; if (act === 'laugh'){ body.position.y += Math.abs(Math.sin(actT * 16)) * .025 * k; neck.rotation.x -= .25 * k; } if (act === 'spin') body.rotation.y = cl(actT / 1.1, 0, 1) * TAU; if (act === 'shudder') body.rotation.z = Math.sin(actT * 40) * .02 * k; if (act === 'turn') body.rotation.y = .6 * k;
        // faces
        // blinks: at uneven times, sometimes two together, quick to close and slower to open
        if (t >= nextBlink){ blinkT = 0; nextBlink = t + (rr() < .16 ? .28 : 1.8 + rr() * 3.8); } blinkT += dt;
        var bk = blinkT < .07 ? blinkT / .07 : blinkT < .19 ? 1 - (blinkT - .07) / .12 : 0, bl = 1 - .92 * bk * bk * (3 - 2 * bk), ang = mood === 'cross' ? .32 : mood === 'sad' ? -.3 : 0, up = mood === 'wow' || act === 'hop' || hearing && hearMood === 'wow' ? .035 : 0;
        eyes.forEach(function(y, i){ y.scale.y = y.userData.led ? (bl < .5 ? .15 : 1) : bl; var pu = y.userData.pupil; if (pu){ pu.position.x = 0; pu.rotation.y = cl(ey2 - hy + sx, -.55, .55) * .9; pu.rotation.x = cl(ex2 - hx + sy2, -.4, .4) * .7; } });
        brows.forEach(function(b, i){ var d = i ? 1 : -1; b.rotation.z = d * (-.08 + ang) ; if (b.userData.y === undefined) b.userData.y = b.position.y; b.position.y = b.userData.y + up + (talking ? Math.max(0, Math.sin(q * 3.1)) * .008 : 0) - (ang > 0 ? .008 : 0); });
        if (mouth){ var vt = 0; if (talking){ if (words){ var ci = Math.floor((t - talkT0) * 14.5) % (words.length + 5); vt = ci < words.length ? viseme(words[ci]) : 0; } else vt = .6 * Math.abs(Math.sin(q * 9)); } mo += (vt - mo) * Math.min(1, dt * 20);
          var op = talking ? .2 + .85 * mo : mood === 'wow' || hearing && hearMood === 'wow' ? .7 : .16; if (mouth.userData.w){ mouth.scale.y = talking ? .3 + op : .15; } else mouth.scale.y += (op - mouth.scale.y) * Math.min(1, dt * 24); mouth.scale.x = mouth.userData.w ? 1 : mood === 'sad' ? .7 : 1.05 - op * .25; }
        // arms: hanging a little forward; gestures lift them
        arms.forEach(function(A, i){ var d = A.userData.d, fo = A.userData.fo, ax = -.25 + br * .02, az = d * .2, fx = -.75, pr = d > 0 && F.parts.prop; if (pr) fx = -1.25; if (F.stiff){ ax = -.5; fx = -.9; }
          if (talking && !F.stiff){ var w = Math.max(0, Math.sin(q * 2.4 + i * 2)) * (.55 + .6 * mo); ax += -.25 * w; fx += -.35 * w; az += d * .15 * w; }
          if (A.userData.y0 === undefined) A.userData.y0 = A.position.y; A.position.y = A.userData.y0 + br * .0035; // shoulders rise with each breath
          if (act === 'raise' && d > 0 || act === 'cheer'){ ax += (-2.5 - ax) * k; fx += (-.25 - fx) * k; } if (act === 'point' && d > 0){ ax += (-1.45 - ax) * k; fx += (-.1 - fx) * k; } if (act === 'shrug'){ az += d * .5 * k; fx += (-1.7 - fx) * k * .8; } if (act === 'slam'){ var sl2 = actT < .35 ? actT / .35 : Math.max(0, 1 - (actT - .35) * 7); ax += (-2.3 - ax) * sl2 * k; } if (act === 'think' && d > 0){ ax += (-1.0 - ax) * k; fx += (-2.2 - fx) * k; az -= d * .5 * k; }
          A.rotation.set(ax, 0, az); fo.rotation.x = fx; });
        spin.forEach(function(p){ if (p[2] === 'z') p[0].rotation.z += p[1] * dt; else if (F.stiff) p[0].rotation.y += p[1] * dt * (talking || act ? 3 : 1); else p[0].rotation.y += p[1] * dt; });
        if (F.leds) F.leds.forEach(function(l, i){ l.visible = Math.sin(q * (3 + i % 5) + i * 7) > (talking ? -.4 : .25); });
        if (F.parts.shield){ F.parts.shield.position.y = .44 + (act === 'bite' ? .13 * k : 0); } if (F.parts.crown) F.parts.crown.rotation.y = q * .3; if (F.parts.keys) F.parts.keys.rotation.z = Math.sin(q * 1.6) * .12; if (F.parts.tail) F.parts.tail.rotation.x = .15 + Math.sin(q * 2.2) * .12;
      };
      F.neckY = neckY; return F;
    }
    return { build: build };
  }
  root.SqFigures = { make: make };
})(typeof window !== 'undefined' ? window : globalThis);
