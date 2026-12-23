// site/story/film.js: the director. Plays a chapter's scenes as a short film on the miniature sets: an opening crane shot
// with the place and year, a camera angle for every line (chosen by who speaks, or named in the scene), figurines that
// look at whoever is talking, pieces that move on the board to show a rule, captions, voices, music and sound, and a map
// journey between places. Any line can be tapped through, the film can be skipped, and with reduced motion the camera
// holds still and shots change with a plain fade.
// Camera language: a move that would only nudge the frame glides there instead of cutting (no jump cuts); a cut between
// faces is soft; a change of scale (wide to close, the board) dissolves; focus racks to whoever speaks. The camera
// follows its path on a spring, so a new move picks up from where the last one was going.
// window.SqFilm.create(world) -> { play(o), stop(), playing(), draw(t, dt) } ; world: { T, S, K, figs, pcs, sets, map, ui }
// o: { label, title, scenes: [{ set, opts, place, year, opponent, lines: [{ who, text, cam, act, mood, demo }] }],
//      cast(id) -> figure description, nameOf, speak(who, text) -> Promise, onDone(skipped), travel: { from, to } }
;(function(root){
  'use strict';
  function create(W){
    var T = W.T, S = W.S, K = W.K, cam = new T.PerspectiveCamera(34, 1.6, .03, 130), cur = null, base = { exposure: 1, bloom: .5, tilt: .62, focus: .5, focusD: 0, aperture: 1, vig: .85, grain: .014, tint: [1, 1, 1], fade: 0, warm: .6, contrast: .3, sat: .94 };
    var rm = function(){ try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
    var v3 = function(x, y, z){ return new T.Vector3(x, y, z); }, sfx = function(n, k){ try { root.SquarelessSfx.play(n, k); } catch (e) {} };
    var ease = function(k){ return k * k * k * (k * (k * 6 - 15) + 10); };
    // ---------------- a stage: the set, the table, the board, the players ----------------
    function stage(sc, c){
      var prev = K.anim; K.anim = []; var st = W.sets.build(sc.set || 'club', sc.opts), scene = new T.Scene(), A = {}; scene.environment = S.env; scene.background = new T.Color(st.bg); scene.fog = st.fog; scene.add(st.root);
      var th = st.th, tb = K.table(st.table, st.table === 'marble' ? .82 : 1, .8, th); scene.add(tb); var bd = W.pcs.set((sc.opts && sc.opts.chess) || st.chess, { noQueen: false, moves: sc.moves }); bd.position.y = th; bd.rotation.y = -Math.PI / 2; scene.add(bd);
      var put = function(id, spec, x, z, ry, s, y){ var f = W.figs.build(spec || {}); f.root.position.set(x, y || 0, z); f.root.rotation.y = ry; if (s) f.root.scale.setScalar(s); scene.add(f.root); A[id] = f; f.home = { x: x, z: z, ry: ry };
        if (!f.float){ var bb = new T.Box3().setFromObject(f.root), r0 = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / (s || 1); f.root.add(K.blob(Math.min(.9, r0 * 1.15), Math.min(.9, r0 * 1.15), .62)); } return f; }; // standing on something: a soft contact shadow
      tb.add(K.blob(st.table === 'marble' ? 1.05 : 1.35, 1.1, .5)); // under the table
      // a soft light from just beside the lens, as a camera crew carries: it lifts faces out of shadow and puts a light in the eyes
      var eyeL = new T.PointLight('#fff1de', .24 * K.LI, 2.3, K.LI > 1 ? 0 : 1); /* fades out within a few steps of the lens, in either Three.js's units */ scene.add(eyeL); 
      put('pada', c.o.cast('pada'), -.36, .27, .5, .3, th);
      if (sc.opponent !== null){ var big = sc.opponent && c.o.cast(sc.opponent); if (big) put(sc.opponent, big, .86, -.04, -1.12); } (sc.extras || []).forEach(function(e, i){ put(e, c.o.cast(e), .86 + i * .1, i ? -.7 : -.04, -1.1); });
      if (sc.player !== false) put('player', c.o.cast('player'), -.92, -.1, 1.15);
      var an = K.anim; K.anim = prev; return { st: st, scene: scene, A: A, bd: bd, th: th, anim: an, rays: [], moves: [], t: 0, eyeL: eyeL };
    }
    function drop(g){ if (!g) return; g.scene.traverse(function(o){ if (o.isMesh && o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); g.scene.clear(); g.st.root.clear(); }
    // ---------------- camera angles ----------------
    // each returns [from position, from target, to position, to target, field of view]
    function shot(name, g, who, n){
      var th = g.th, f = g.A[who], e = f ? f.eye() : v3(0, th + .3, 0), s = n % 2 ? 1 : -1, c = v3(0, th + .12, 0), L;
      // lead room: aim a little toward the table, so a face sits off centre with space on the side it looks to
      var ld = v3(-e.x, 0, -e.z); if (ld.lengthSq() > 1e-6) ld.normalize();
      // a stout figure or a tall hat needs the camera further back and the aim higher
      var hr = f && name === 'close' ? new T.Box3().setFromObject(f.head).max.y - e.y : .12, big = f ? Math.max(1, Math.sqrt((f.spec.girth || 1) * (f.spec.size || 1))) * (1 + Math.max(0, hr - .12) * 1.2) : 1, up = Math.max(0, hr - .12) * .7;
      if (!f && (name === 'close' || name === 'medium' || name === 'ots')) name = 'wide';
      if (who === 'pada' && (name === 'close' || name === 'medium')) name = 'pada';
      switch (name){
        case 'crane': return [v3(-2.6, 3.4, 6.4), v3(0, 1.5, -2.4), v3(-.55, 1.3, 4), v3(.05, .78, -.5), 36];
        case 'reveal': return [v3(.5, th + .1, .75), v3(0, th + .05, 0), v3(1.1, 1.7, 4.6), v3(0, .9, -1), 36];
        case 'wide': return [v3(1.5 * s, 1.2, 3.9), v3(.05, .72, -.4), v3(.9 * s, 1.1, 3.3), v3(.05, .7, -.4), 34];
        case 'two': return [v3(-.22 * s, .92, 2.75), v3(.04, .62, -.1), v3(.16 * s, .88, 2.35), v3(.04, .63, -.1), 30];
        case 'close': L = v3(Math.sin(f.home.ry), 0, Math.cos(f.home.ry)); return [e.clone().addScaledVector(L, 1.36 * big).add(v3(.24 * s, .02, .4)), e.clone().add(v3(0, up - .06, 0)).addScaledVector(ld, .07), e.clone().addScaledVector(L, 1.2 * big).add(v3(.17 * s, .015, .36)), e.clone().add(v3(0, up - .055, 0)).addScaledVector(ld, .075), 26];
        case 'medium': L = v3(Math.sin(f.home.ry), 0, Math.cos(f.home.ry)); return [e.clone().addScaledVector(L, 1.75).add(v3(.1, -.04, .95)), e.clone().add(v3(0, -.19, 0)).addScaledVector(ld, .1), e.clone().addScaledVector(L, 1.58).add(v3(.22 * s, -.02, .74)), e.clone().add(v3(0, -.18, 0)).addScaledVector(ld, .11), 30];
        case 'ots': return [v3(-1.62, 1.12, .82), v3(.86, .74, -.1), v3(-1.5, 1.06, .62), v3(.86, .76, -.1), 30];
        case 'reverse': return [v3(1.6, 1.12, .92), v3(-.8, .7, 0), v3(1.45, 1.06, .75), v3(-.8, .72, 0), 30];
        case 'pada': return [v3(-.02, th + .25, 1.22), v3(-.35, th + .21, .22), v3(-.14, th + .22, 1.02), v3(-.36, th + .215, .24), 27];
        case 'padalow': return [v3(-.95, th + .1, 1.05), v3(-.3, th + .24, .1), v3(-.78, th + .1, .98), v3(-.32, th + .24, .12), 34];
        case 'board': return [v3(-.42, th + .34, .78), v3(.02, th + .01, -.02), v3(.34, th + .28, .7), v3(0, th + .02, -.02), 30];
        case 'boardlow': return [v3(-.56, th + .07, .2), v3(.2, th + .04, -.03), v3(-.42, th + .075, .12), v3(.25, th + .04, -.03), 34];
        case 'top': return [v3(0, th + 1.35, .12), v3(0, th, 0), v3(.02, th + .98, .1), v3(0, th, 0), 34];
        case 'low': return [e.clone().add(v3(-.95, -.52, 1.25)), e.clone().add(v3(0, -.04, 0)), e.clone().add(v3(-.75, -.5, 1.05)), e.clone().add(v3(0, 0, 0)), 34];
        case 'orbit': return [v3(-2.3, 1.05, 2.1), v3(0, .62, 0), v3(1.9, 1.0, 2.3), v3(0, .62, 0), 32];
        case 'sky': return [v3(-.4, .9, 3.6), v3(0, .8, -1), v3(-.4, 1.1, 3.9), v3(.1, 2.6, -3.4), 38];
        case 'back': return [v3(0, .9, 1.4), v3(0, 1.1, -3), v3(0, 1.1, .4), v3(0, 1.5, -5), 40];
        case 'pull': return [v3(-.1, th + .22, 1.1), v3(-.3, th + .2, .2), v3(-1.3, 1.9, 5.4), v3(0, .9, -.8), 34];
        default: return shot('two', g, who, n);
      }
    }
    // the angle for a line nobody chose one for: open wide, then faces, the board, hands, and never the same twice
    function autoCam(l, i, li, sc, prev){ var w = l.who; if (li === 0 && i === 0) return 'crane'; var pool = w === 'narrator' ? ['wide', 'orbit', 'board', 'sky'] : w === 'pada' ? ['pada', 'padalow', 'two', 'pada'] : w === 'player' ? ['reverse', 'boardlow', 'two'] : ['close', 'medium', 'ots', 'low', 'close']; for (var k = 0; k < pool.length; k++){ var c = pool[(li + k) % pool.length]; if (c !== prev) return c; } return 'two'; }
    // a shot planned against the one on screen: glide when the frame would barely change, else cut (soft between faces,
    // a dissolve when the scale changes); how open the lens is and whom to keep sharp
    var BIG = /^(crane|reveal|wide|orbit|sky|back|pull|top|board|boardlow)$/, FACE = /^(close|medium|low|two|pada|padalow|wide|orbit|reverse|crane)$/;
    function plan(c, name, subj, who, est){
      var g = c.g, q = shot(name, g, subj, c.n), old = c.shot, sh = { s: q, t: 0, dur: est + 1.6, name: name, subj: subj, mode: 'cut', fresh: true };
      if (name === 'crane') sh.dur = Math.max(6.5, est + 2);
      if (rm()){ q[0] = q[2]; q[1] = q[3]; }
      if (old && c.camOn){
        var d = cam.position.distanceTo(q[0]), a = turnOf(cam.position, c.aim, q[0], q[1]);
        if (!rm() && (old.name === name && (old.subj === subj || BIG.test(name)) || d < .32 && a < .42)){ sh.mode = 'glide'; q[0] = cam.position.clone(); q[1] = c.aim.clone(); sh.fresh = false; }
        else S.dissolve(rm() ? .6 : BIG.test(old.name) !== BIG.test(name) || BIG.test(name) && old.name !== name ? .55 : .2);
      }
      sh.ap = /^(close|pada|padalow|low)$/.test(name) ? 1.15 : /^(board|boardlow|top)$/.test(name) ? .6 : /^(medium|two|ots|reverse)$/.test(name) ? .95 : .7;
      sh.fo = FACE.test(name) && g.A[who] ? who : null; if (sh.fo){ var hb = new T.Box3(); g.A[who].head.traverse(function(o){ if (o.isMesh && !o.material.transparent && !o.children.length) hb.expandByObject(o); }); if (hb.isEmpty()) hb.setFromObject(g.A[who].head); sh.fr = Math.min(hb.max.x - hb.min.x, hb.max.z - hb.min.z) * .4; } // focus on the face, not the middle of the head sh.e0 = g.A[subj] ? g.A[subj].eye() : null;
      return sh;
    }
    function turnOf(p0, t0, p1, t1){ var a = t0.clone().sub(p0).normalize(), b = t1.clone().sub(p1).normalize(); return Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); }
    // a critically damped spring (stable at any frame rate), for the camera and the focus
    var tA = new T.Vector3(), tB = new T.Vector3();
    function spring(x, v, goal, w, dt){ var f = 1 + 2 * dt * w, hoo = dt * w * w, di = 1 / (f + dt * hoo); tA.copy(x).multiplyScalar(f).addScaledVector(v, dt).addScaledVector(goal, dt * hoo).multiplyScalar(di); v.addScaledVector(tB.copy(goal).sub(x), hoo).multiplyScalar(di); x.copy(tA); }
    function spring1(o, goal, w, dt){ var f = 1 + 2 * dt * w, hoo = dt * w * w, di = 1 / (f + dt * hoo), x = o.x; o.x = (f * x + dt * o.v + dt * hoo * goal) * di; o.v = (o.v + hoo * (goal - x)) * di; }
    // ---------------- things shown on the board ----------------
    function clearRays(g){ g.rays.forEach(function(r){ g.bd.remove(r); }); g.rays = []; }
    function ray(g, f0, r0, f1, r1, col, delay){ var a = g.bd.userData.xyz(f0, r0), b = g.bd.userData.xyz(f1, r1), L = a.distanceTo(b), m = new T.Mesh(new T.PlaneGeometry(L, .02).rotateX(-Math.PI / 2).translate(L / 2, 0, 0), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(2.2), transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false })); m.position.copy(a); m.position.y += .004; m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.scale.x = .001; m.userData = { d: delay || 0, t: 0 }; g.bd.add(m); g.rays.push(m); }
    function spot(g, f, r, col, d){ var m = new T.Mesh(new T.RingGeometry(.016, .025, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(2), transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false })); m.position.copy(g.bd.userData.xyz(f, r)); m.position.y += .005; m.scale.setScalar(.001); m.userData = { d: d || 0, t: 0, ring: 1 }; g.bd.add(m); g.rays.push(m); }
    function demo(g, d){ clearRays(g); var i, U = g.bd.userData, mv = function(list, gap){ list.forEach(function(m, j){ g.moves.push({ at: g.t + .5 + j * (gap || .9), dur: .7, m: m, f: null }); }); };
      if (Array.isArray(d)) return mv(d);
      if (d === 'counsellor'){ [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function(q, j){ spot(g, 3 + q[0], 3 + q[1], '#ffcf6a', .3 + j * .12); ray(g, 3, 3, 3 + q[0], 3 + q[1], '#ffcf6a', .3 + j * .12); }); g.moves.push({ at: g.t + .05, dur: .5, m: [3, 0, 3, 3], hop: .1 }); }
      if (d === 'newqueen'){ g.moves.push({ at: g.t + .05, dur: .6, m: [3, 0, 3, 3], hop: .12 }); [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].forEach(function(q, j){ var n = 0; while (3 + q[0] * (n + 1) >= 0 && 3 + q[0] * (n + 1) < 8 && 3 + q[1] * (n + 1) >= 0 && 3 + q[1] * (n + 1) < 8) n++; ray(g, 3, 3, 3 + q[0] * n, 3 + q[1] * n, '#ff5a4a', .75 + j * .07); }); setTimeout(function(){ if (cur) sfx('powerup'); }, 700); }
      if (d === 'elephant'){ g.moves.push({ at: g.t + .1, dur: .8, m: [2, 0, 4, 2], hop: .13 }); [[2, 4], [6, 4], [6, 0]].forEach(function(q, j){ spot(g, q[0], q[1], '#8fd8ff', 1 + j * .15); }); }
      if (d === 'horse') mv([[1, 0, 2, 2], [6, 7, 5, 5]], .8); if (d === 'foot') mv([[4, 1, 4, 2], [3, 6, 3, 5], [2, 1, 2, 2]], .6); if (d === 'openking') mv([[4, 1, 4, 3], [4, 6, 4, 4], [6, 0, 5, 2], [1, 7, 2, 5], [5, 0, 1, 4]], .6);
      if (d === 'both') for (i = 0; i < 6; i++) g.moves.push({ at: g.t + .2 + (i >> 1) * .5 + (i % 2) * .08, dur: .4, m: i % 2 ? [6 - i, 6, 6 - i, 5] : [i + 1, 1, i + 1, 2] });
      if (d === 'grains'){ var gm = K.mat('#e6c06a', { rough: .7 }), geo = new T.SphereGeometry(.0042, 6, 5), pl = [], r = K.rnd(3); for (i = 0; i < 14; i++){ var n = Math.min(70, Math.pow(2, i)), p = U.xyz(i % 8, 7 - (i >> 3)); for (var k = 0; k < n; k++){ var q = Math.sqrt(k / n) * .02 * Math.min(1, .3 + i * .08), a = k * 2.4; pl.push([p.x + Math.cos(a) * q, p.y + .004 + (1 - k / n) * Math.min(.045, i * .0036) * r(), p.z + Math.sin(a) * q, 0, 1]); } } var im = K.many(geo, gm, pl); im.count = 0; g.bd.children.forEach(function(ch){ if (ch.userData && ch.userData.t) ch.visible = false; }); g.bd.add(im); g.grain = { im: im, n: pl.length, t0: g.t }; } }
    // ---------------- playing ----------------
    function look(g, who, from){ var A = g.A, tgt = who && A[who] ? A[who].eye() : v3(0, g.th + .1, 0); for (var id in A){ if (id === who){ var to = who === 'player' || who === 'pada' ? A[Object.keys(A).filter(function(k){ return k !== 'player' && k !== 'pada'; })[0]] || A.player : A.player || A.pada; A[id].lookAt(to && to !== A[id] ? to.eye() : null); var ey = to && to !== A[id] ? to.eye() : v3(0, g.th, 0); if (who === 'pada') A[id].lookAt(from || cam.position); else if (from) A[id].lookAt(ey.lerp(from, .62)); /* cheat towards the camera, the way actors do */ } else A[id].lookAt(tgt); } }
    function next(c){
      if (c.dead) return; clearTimeout(c.timer); c.li++; var sc = c.o.scenes[c.si];
      if (!sc || c.li >= sc.lines.length){ c.si++; c.li = -1; if (c.si >= c.o.scenes.length){ finish(c, false); return; } open(c); return; }
      var l = sc.lines[c.li], g = c.g, name = l.cam || autoCam(l, c.n, c.li, sc, c.last); c.last = name; c.n++;
      var words = String(l.text).length, est = Math.max(2.2, 1.1 + words * .058), who = l.who;
      c.shot = plan(c, name, who === 'narrator' || who === 'player' && name !== 'reverse' ? l.on || Object.keys(g.A)[1] || 'pada' : who, who, est);
      look(g, who, /^(close|medium|low|two|pada|padalow|reverse)$/.test(name) ? c.shot.s[2] : null);
      var f = g.A[who]; if (f){ f.mood(l.mood || ''); if (l.act) f.act(l.act); f.talk(60000, l.text); } if (l.all) for (var id in g.A) g.A[id].act(l.all); if (l.demo) demo(g, l.demo); if (l.sfx) sfx(l.sfx);
      for (var o in g.A) if (o !== who && g.A[o].hear) g.A[o].hear(est, l.mood); // the others listen: small nods, a lift of the brows
      W.ui.line(who, c.o.nameOf ? c.o.nameOf(who) : who, l.text, { n: c.done + c.li + 1, of: c.total });
      var my = c.n, typed = false, voiced = false, go = function(){ if (c.dead || my !== c.n || !typed || !voiced) return; if (f) f.talk(0); W.ui.ready(); c.timer = setTimeout(function(){ if (my === c.n) next(c); }, l.hold || 750); };
      c.finishLine = function(){ if (!typed){ W.ui.full(); typed = true; return true; } return false; };
      W.ui.reveal(l.text, function(){ typed = true; go(); });
      var sp = c.o.speak ? Promise.resolve(c.o.speak(who, l.text)).catch(function(){ return false; }) : Promise.resolve(false); sp.then(function(ok){ if (ok){ voiced = true; if (f && my === c.n) f.talk(0); go(); } else setTimeout(function(){ voiced = true; if (f && my === c.n) f.talk(0); go(); }, est * 1000 + 300); });
    }
    function open(c){
      var sc = c.o.scenes[c.si]; c.done = c.o.scenes.slice(0, c.si).reduce(function(a, s){ return a + s.lines.length; }, 0);
      var enter = function(){ if (c.dead) return; if (c.g && c.g.key === key){ /* the same place: keep it */ } else { drop(c.g); c.g = stage(sc, c); c.g.key = key; c.camOn = false; c.shot = null; } c.fade = 1; c.fadeTo = 0; if (c.o.ambience) c.o.ambience(sc.sound || c.g.st.sound); if (sc.place && sc.card !== false){ W.ui.title(c.si === 0 ? c.o.label : '', sc.place, sc.year, sc.sub); c.shot = plan(c, sc.first || 'crane', sc.opponent || 'pada', null, 5.9); c.timer = setTimeout(function(){ if (!c.dead){ W.ui.title(null); next(c); } }, rm() ? 2200 : 3600); c.titling = true; } else { c.shot = null; next(c); } };
      var key = JSON.stringify([sc.set, sc.opts, sc.opponent, sc.extras, sc.year]);
      if (c.si === 0 && c.o.travel && W.map && !rm()){ c.mode = 'map'; c.fade = 1; c.fadeTo = 0; var tr = c.o.travel; W.map.stand(tr.from || tr.to); W.map.focus(tr.from || tr.to, { d: 7 }); W.map.jump(); W.ui.journey(tr); W.map.travel(tr.from, tr.to, { tick: function(k){ W.ui.year(k); } }).then(function(){ if (c.dead) return; c.timer = setTimeout(function(){ c.fadeTo = 1; c.timer = setTimeout(function(){ c.mode = 'set'; W.ui.journey(null); enter(); }, 520); }, tr.from && tr.from !== tr.to ? 500 : 1500); }); return; }
      c.mode = 'set'; if (c.g && c.g.key !== key){ c.fadeTo = 1; c.timer = setTimeout(enter, 420); } else enter();
    }
    function finish(c, skipped){ if (cur !== c) return; c.dead = true; clearTimeout(c.timer); cur = null; if (W.map) W.map.stopTravel(); try { root.SquarelessVoices.stop(); } catch (e) {} W.ui.close(); S.look.fade = 0; S.look.focusD = 0; drop(c.g); if (c.o.onDone) c.o.onDone(!!skipped); }
    var F = {
      play: function(o){ if (cur) finish(cur, true); if (!o.scenes || !o.scenes.length){ if (o.onDone) o.onDone(false); return; } cur = { o: o, si: 0, li: -1, n: 0, g: null, fade: 1, fadeTo: 0, t: 0, aim: v3(0, .7, 0), cv: v3(0, 0, 0), av: v3(0, 0, 0), fd: { x: 1, v: 0 }, total: o.scenes.reduce(function(a, s){ return a + s.lines.length; }, 0), mode: 'set' }; W.ui.open(o); sfx('whoosh', .5); open(cur); },
      advance: function(){ var c = cur; if (!c) return; if (c.mode === 'map'){ W.map.stopTravel(); return; } if (c.titling){ c.titling = false; clearTimeout(c.timer); W.ui.title(null); next(c); return; } if (c.finishLine && c.finishLine()) return; try { root.SquarelessVoices.stop(); } catch (e) {} next(c); },
      skip: function(){ if (cur) finish(cur, true); }, playing: function(){ return !!cur; }, get cur(){ return cur; }, stage: stage, shot: shot, plan: plan, autoCam: autoCam, cam: cam,
      draw: function(t, dt){
        var c = cur; if (!c) return false; c.fade += Math.max(-dt * 2.2, Math.min(dt * 2.6, c.fadeTo - c.fade)); if (c.mode === 'map'){ S.look.focusD = 0; W.map.draw(t, dt); S.look.fade = c.fade; return true; } /* the map keeps its own band of focus */ var g = c.g; if (!g){ S.look.fade = 1; return true; } g.t += dt;
        g.anim.forEach(function(f){ f(t, dt); }); for (var id in g.A) g.A[id].update(g.t, dt);
        g.moves = g.moves.filter(function(m){ if (g.t < m.at) return true; if (!m.f){ m.f = g.bd.userData.move(m.m[0], m.m[1], m.m[2], m.m[3], m.hop); sfx('move', .6); } var k = Math.min(1, (g.t - m.at) / m.dur); m.f(k); if (k >= 1) sfx('land', .5); return k < 1; });
        g.rays.forEach(function(r){ r.userData.t += dt; var k = Math.max(0, Math.min(1, (r.userData.t - r.userData.d) / .35)); if (r.userData.ring) r.scale.setScalar(Math.max(.001, k * (1 + .12 * Math.sin(g.t * 5)))); else r.scale.x = Math.max(.001, ease(k)); r.material.opacity = .65 + .3 * Math.sin(g.t * 4 + r.id); }); if (g.grain) g.grain.im.count = Math.min(g.grain.n, Math.floor(Math.pow((g.t - g.grain.t0) / 3.6, 2.2) * g.grain.n));
        var s = c.shot; if (s){ s.t += dt; var k = rm() ? 1 : Math.min(1, s.t / s.dur), e = k < 1 ? k * (2 - k) * .85 + ease(k) * .15 : 1, q = s.s, hx = rm() ? 0 : Math.sin(g.t * .9) * .004 + Math.sin(g.t * 2.3) * .0015 + Math.sin(g.t * .37 + 1) * .002, hy = rm() ? 0 : Math.sin(g.t * 1.1 + 2) * .003 + Math.sin(g.t * .53) * .0015;
          var P = q[0].clone().lerp(q[2], e), tg = q[1].clone().lerp(q[3], e), sf = s.subj && g.A[s.subj];
          if (sf && s.e0 && !rm()) tg.addScaledVector(sf.eye().sub(s.e0), .5); // the operator follows a nodding head a little
          if (!c.camOn || s.fresh){ cam.position.copy(P); c.aim.copy(tg); c.cv.set(0, 0, 0); c.av.set(0, 0, 0); s.fresh = false; c.camOn = true; c.snapF = true; }
          else if (s.mode === 'glide'){ var w = 2.2 + 3 * k; spring(cam.position, c.cv, P, w, dt); spring(c.aim, c.av, tg, w, dt); }
          else { cam.position.copy(P); c.aim.copy(tg); }
          if (g.eyeL){ g.eyeL.position.copy(cam.position); g.eyeL.position.y += .12; }
          var tall = S.renderer.domElement.clientWidth < S.renderer.domElement.clientHeight; cam.fov = q[4] * (tall ? 1.5 : 1); cam.position.x += hx; cam.position.y += hy; cam.lookAt(c.aim); cam.updateProjectionMatrix();
          var fp = c.aim; if (s.fo && g.A[s.fo]){ var ep = g.A[s.fo].eye(), pp = ep.clone().project(cam); if (Math.abs(pp.x) < .92 && Math.abs(pp.y) < .92 && pp.z < 1) fp = ep.addScaledVector(cam.position.clone().sub(ep).normalize(), s.fr || 0); } var fd = cam.position.distanceTo(fp) * (s.name === 'boardlow' ? .8 : 1); /* the speaker, when in the picture */ if (c.snapF){ c.fd.x = fd; c.fd.v = 0; c.snapF = false; } else spring1(c.fd, fd, rm() ? 30 : 4.5, dt); // rack focus
          var p = fp.clone().project(cam); Object.assign(S.look, base, g.st.look, { focus: Math.max(.3, Math.min(.7, (p.y + 1) / 2)), focusD: c.fd.x, aperture: s.ap * .72 * (g.st.look.aperture || 1), fade: Math.max(0, c.fade) }); }
        S.render(g.scene, cam, t); return true; }
    };
    return F;
  }
  root.SqFilm = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
