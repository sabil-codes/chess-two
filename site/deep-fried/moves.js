// site/deep-fried/moves.js: puts the 3D players (site/avatar3d.js) into any position by saying where the hips, hands and feet
// go, and holds every position of the grapple as two such bodies wound around each other.
// UMD: window.DFMoves / module.exports.
//
//   const r = rig(T, av)           one body. Give torso first, then limbs; each limb is a two-bone reach
//     r.torso({hip, u, f, curl, side, twist, nod, turn, tilt})   hip: where; u: from hips to head; f: the way the belly faces
//     r.arm('l'|'r', to, pole, {fing, palm, grip, w})            the wrist's place; pole: the way the elbow points
//     r.leg('l'|'r', to, pole, {toe, sole, flex})                the ankle's place; pole: the way the knee points
//     r.P.<bone>   where each joint is now       r.dir('fwd'|'up'|'left')   of the chest       r.write()   into the skeleton
//   POSES[name](A, B, t, o)        A attacks. Both rigs get a full body; o.k: how tight 0..1, o.tap: the loser taps
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DFMoves = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const CORE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'], FING = ['index', 'middle', 'ring', 'pinky'];

  function rig(T, av) {
    const V = (x, y, z) => new T.Vector3(x, y, z), b = av.bones, names = CORE.slice(); for (const s of ['l', 'r']) for (const n of ['clavicle_', 'upperarm_', 'lowerarm_', 'hand_', 'thigh_', 'calf_', 'foot_', 'ball_']) names.push(n + s);
    // the rest pose, measured with the player at the origin
    const keep = [av.root.position.clone(), av.root.quaternion.clone(), av.root.scale.clone()], up = av.root.parent; if (up) up.remove(av.root);
    av.root.position.set(0, 0, 0); av.root.quaternion.identity(); av.root.scale.setScalar(1); for (const n in av.rest) if (b[n]) b[n].quaternion.copy(av.rest[n]); av.root.updateMatrixWorld(true);
    const R0 = {}, Q0 = {}; for (const n of names.concat(['middle_01_l', 'middle_01_r', 'middle_02_l', 'middle_02_r'])) { R0[n] = V().setFromMatrixPosition(b[n].matrixWorld); Q0[n] = b[n].getWorldQuaternion(new T.Quaternion()); }
    const hold = b.pelvis.parent, hInv = hold.matrixWorld.clone().invert(), hQ = hold.getWorldQuaternion(new T.Quaternion()).invert();
    const palm0 = {}; for (const s of ['l', 'r']) { const d = R0['middle_02_' + s].clone().sub(R0['middle_01_' + s]).normalize(), a = V(1, 0, 0).applyQuaternion(Q0['middle_01_' + s]); palm0[s] = V().crossVectors(a, d).normalize(); }
    av.root.position.copy(keep[0]); av.root.quaternion.copy(keep[1]); av.root.scale.copy(keep[2]); if (up) up.add(av.root);
    const m4 = new T.Matrix4(), m5 = new T.Matrix4(), X = V(), Y = V(), Z = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), eu = new T.Euler();
    const frame = (o, x, y) => { X.copy(x).normalize(); Z.crossVectors(X, y); if (Z.lengthSq() < 1e-8) Z.crossVectors(X, V(.3, .9, .1)); Z.normalize(); Y.crossVectors(Z, X); return o.makeBasis(X, Y, Z); };
    // the turn that takes the rest pair (a, b) to the pair (c, d)
    const turn = (o, a, bb, c, d) => { frame(m4, a, bb); frame(m5, c, d); return o.setFromRotationMatrix(m5.multiply(m4.transpose())); };
    const ARM = {}, LEG = {};
    for (const s of ['l', 'r']) {
      const u = R0['lowerarm_' + s].clone().sub(R0['upperarm_' + s]), l = R0['hand_' + s].clone().sub(R0['lowerarm_' + s]); ARM[s] = { l1: u.length(), l2: l.length(), u, l, h: V().crossVectors(u, l).normalize(), fing: R0['middle_01_' + s].clone().sub(R0['hand_' + s]).normalize() };
      const t = R0['calf_' + s].clone().sub(R0['thigh_' + s]), c = R0['foot_' + s].clone().sub(R0['calf_' + s]); LEG[s] = { l1: t.length(), l2: c.length(), u: t, l: c, h: V().crossVectors(V(0, 0, 1), t).normalize() };
    }
    const r = { T, av, P: {}, D: {}, S: { torso: null, arm: {}, leg: {} }, names, R0, ARM, LEG, grip: { l: .3, r: .3 }, palm0 }; for (const n of names) { r.P[n] = V(); r.D[n] = new T.Quaternion(); }
    const P = r.P, D = r.D, put = (n, p) => P[n].copy(R0[n]).sub(R0[p]).applyQuaternion(D[p]).add(P[p]);
    r.torso = function (o) {
      o = Object.assign({ curl: 0, side: 0, twist: 0, nod: 0, turn: 0, tilt: 0 }, o); r.S.torso = o;
      turn(D.pelvis, V(0, 1, 0), V(0, 0, 1), o.u, o.f); P.pelvis.copy(o.hip);
      const three = [.36, .34, .3]; let p = 'pelvis'; ['spine_01', 'spine_02', 'spine_03'].forEach((n, i) => { const k = three[i]; q1.setFromEuler(eu.set(o.curl * k, o.twist * k, o.side * k, 'YXZ')); D[n].copy(D[p]).multiply(q1); put(n, p); p = n; });
      q1.setFromEuler(eu.set(o.nod * .5, o.turn * .5, o.tilt * .5, 'YXZ')); D.neck_01.copy(D.spine_03).multiply(q1); put('neck_01', 'spine_03'); D.head.copy(D.neck_01).multiply(q1); put('head', 'neck_01');
      for (const s of ['l', 'r']) { D['clavicle_' + s].copy(D.spine_03); put('clavicle_' + s, 'spine_03'); put('upperarm_' + s, 'clavicle_' + s); D['thigh_' + s].copy(D.pelvis); put('thigh_' + s, 'pelvis'); }
      return r;
    };
    r.dir = (w, n) => V(w === 'left' ? 1 : 0, w === 'up' ? 1 : 0, w === 'fwd' ? 1 : 0).applyQuaternion(D[n || 'spine_03']);
    // a point fixed to a bone: x to that body's left, y up it, z out of its front, in the body's own rest directions
    r.on = (n, x, y, z) => V(x || 0, y || 0, z || 0).applyQuaternion(D[n]).add(P[n]);
    r.mid = (a, c, k) => P[a].clone().lerp(P[c], k === undefined ? .5 : k);
    function reach(A, L, a, m, e, to, pole) {
      const t = to.clone().sub(P[a]), full = L.l1 + L.l2, d = clamp(t.length(), Math.abs(L.l1 - L.l2) + .05, full * .995); t.normalize();
      const p = pole.clone().addScaledVector(t, -pole.dot(t)); if (p.lengthSq() < 1e-6) p.set(.1, 1, .2).addScaledVector(t, -t.dot(V(.1, 1, .2))); p.normalize();
      const ca = clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca), up2 = t.clone().multiplyScalar(ca).addScaledVector(p, sa), hinge = V().crossVectors(p, t).normalize();
      P[m].copy(P[a]).addScaledVector(up2, L.l1); P[e].copy(P[a]).addScaledVector(t, d); const lo = P[e].clone().sub(P[m]);
      turn(D[a], L.u, L.h, up2, hinge); turn(D[m], L.l, L.h, lo, hinge); return lo.normalize();
    }
    r.arm = function (s, to, pole, o) {
      o = Object.assign({ grip: .35 }, o); r.S.arm[s] = { to: to.clone(), pole: pole.clone(), o }; const a = 'upperarm_' + s, c = 'clavicle_' + s;
      // the shoulder goes a little with a far reach
      D[c].copy(D.spine_03); put(a, c); const far = clamp((to.distanceTo(P[a]) - .2) / .12, 0, 1); q1.setFromUnitVectors(P[a].clone().sub(P[c]).normalize(), to.clone().sub(P[c]).normalize()); q2.identity().slerp(q1, .3 * far); D[c].premultiply(q2); put(a, c);
      const lo = reach(r, ARM[s], a, 'lowerarm_' + s, 'hand_' + s, to, pole), dl = D['lowerarm_' + s], dh = D['hand_' + s]; dh.copy(dl);
      if (o.fing || o.palm) { const f = o.fing ? o.fing.clone() : lo.clone(), pm = o.palm || palm0[s].clone().applyQuaternion(dl); turn(q1, ARM[s].fing, palm0[s], f, pm);
        // no hand turns past what a wrist allows
        q2.copy(dl).invert().multiply(q1); const an = 2 * Math.acos(clamp(Math.abs(q2.w), 0, 1)), mx = 1.75; if (an > mx) { q1.copy(dl).slerp(turn(q2, ARM[s].fing, palm0[s], f, pm), mx / an); } dh.copy(q1);
        // the forearm shares the twist
        const ax = ARM[s].l.clone().normalize(); q2.copy(dl).invert().multiply(dh); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); const tw = Math.atan2(q2.x * ax.x + q2.y * ax.y + q2.z * ax.z, q2.w); q2.setFromAxisAngle(ax, tw); dl.multiply(q2); } // half of it: the angle of q2 is 2 tw
      r.grip[s] = o.grip; return r;
    };
    r.leg = function (s, to, pole, o) {
      o = Object.assign({ flex: 0 }, o); r.S.leg[s] = { to: to.clone(), pole: pole.clone(), o }; put('thigh_' + s, 'pelvis');
      reach(r, LEG[s], 'thigh_' + s, 'calf_' + s, 'foot_' + s, to, pole); const df = D['foot_' + s];
      if (o.toe) turn(df, V(0, 0, 1), V(0, 1, 0), o.toe, o.sole ? o.sole.clone().negate() : V(0, 1, 0)); else df.copy(D['calf_' + s]).multiply(q1.setFromEuler(eu.set(o.flex, 0, 0)));
      D['ball_' + s].copy(df); put('ball_' + s, 'foot_' + s); return r;
    };
    r.write = function () {
      const root = av.root, par = {}; root.position.set(0, 0, 0); root.quaternion.identity();
      for (const n of names) { const i = names.indexOf(n), pn = i === 0 ? null : i < 6 ? CORE[i - 1] : /clavicle/.test(n) ? 'spine_03' : /upperarm/.test(n) ? 'clavicle_' + n.slice(-1) : /lowerarm/.test(n) ? 'upperarm_' + n.slice(-1) : /hand/.test(n) ? 'lowerarm_' + n.slice(-1) : /thigh/.test(n) ? 'pelvis' : /calf/.test(n) ? 'thigh_' + n.slice(-1) : /foot/.test(n) ? 'calf_' + n.slice(-1) : 'foot_' + n.slice(-1);
        q1.copy(D[n]).multiply(Q0[n]); par[n] = q1.clone(); if (pn) b[n].quaternion.copy(par[pn]).invert().multiply(q1); else b[n].quaternion.copy(hQ).multiply(q1); }
      b.pelvis.position.copy(P.pelvis).applyMatrix4(hInv);
      for (const s of ['l', 'r']) { const g = r.grip[s]; FING.forEach((f, i) => { for (let j = 1; j <= 3; j++) { const n = f + '_0' + j + '_' + s; if (b[n]) b[n].quaternion.copy(av.rest[n]).multiply(q1.setFromEuler(eu.set((.15 + i * .04) * (1 - g) + g * (j === 1 ? 1.15 : 1.3), 0, 0))); } });
        for (const j of [2, 3]) { const n = 'thumb_0' + j + '_' + s; if (b[n]) b[n].quaternion.copy(av.rest[n]).multiply(q1.setFromEuler(eu.set(g * .5, 0, 0))); } }
      root.updateMatrixWorld(true); return r;
    };
    // take a mix of two finished bodies (S of other rigs of the same person)
    const lerp = (a, c, k) => a + (c - a) * k, dirl = (a, c, k) => { const v = a.clone().normalize().lerp(c.clone().normalize(), k); return v.lengthSq() < 1e-4 ? a.clone() : v.normalize(); };
    r.blend = function (a, c, k, lift) {
      const x = a.S, y = c.S; if (k <= 0) y2(x); else if (k >= 1) y2(y); else {
        const o = {}, qa = turn(new T.Quaternion(), V(0, 1, 0), V(0, 0, 1), x.torso.u, x.torso.f), qb = turn(new T.Quaternion(), V(0, 1, 0), V(0, 0, 1), y.torso.u, y.torso.f); qa.slerp(qb, k);
        o.u = V(0, 1, 0).applyQuaternion(qa); o.f = V(0, 0, 1).applyQuaternion(qa); o.hip = x.torso.hip.clone().lerp(y.torso.hip, k); o.hip.y += (lift || 0) * Math.sin(Math.PI * k); for (const n of ['curl', 'side', 'twist', 'nod', 'turn', 'tilt']) o[n] = lerp(x.torso[n], y.torso[n], k); r.torso(o);
        for (const w of ['arm', 'leg']) for (const s of ['l', 'r']) { const p = x[w][s], q = y[w][s], u = { grip: lerp(p.o.grip || 0, q.o.grip || 0, k), flex: lerp(p.o.flex || 0, q.o.flex || 0, k) };
          for (const n of ['fing', 'palm', 'toe', 'sole']) if (p.o[n] || q.o[n]) { const w0 = p.o[n] || own(a, w, s, n), w1 = q.o[n] || own(c, w, s, n); u[n] = dirl(w0, w1, k); }
          const to = p.to.clone().lerp(q.to, k); to.y += (lift || 0) * Math.sin(Math.PI * k) + (w === 'leg' ? .03 * Math.sin(Math.PI * k) * Math.min(1, p.to.distanceTo(q.to) * 6) : 0); r[w](s, to, dirl(p.pole, q.pole, k), u); } }
      function y2(z) { r.torso(z.torso); for (const w of ['arm', 'leg']) for (const s of ['l', 'r']) r[w](s, z[w][s].to, z[w][s].pole, z[w][s].o); }
      return r;
    };
    function own(g, w, s, n) { if (w === 'arm') { const d = g.D['hand_' + s]; return n === 'fing' ? ARM[s].fing.clone().applyQuaternion(d) : palm0[s].clone().applyQuaternion(d); } const d = g.D['foot_' + s]; return n === 'toe' ? V(0, 0, 1).applyQuaternion(d) : V(0, -1, 0).applyQuaternion(d); }
    // the body as the skeleton stands now (after site/motion3d.js moved it)
    r.read = function () { av.root.updateMatrixWorld(true); const inv = m4.copy(av.root.parent ? av.root.parent.matrixWorld : m5.identity()).invert(), qi = new T.Quaternion().setFromRotationMatrix(inv); for (const n of names) { P[n].setFromMatrixPosition(b[n].matrixWorld).applyMatrix4(inv); b[n].getWorldQuaternion(D[n]).premultiply(qi).multiply(q1.copy(Q0[n]).invert()); } return r; };
    // a still copy of how the body is held, to change from
    r.snap = function () { const o = { S: { torso: Object.assign({}, r.S.torso, { hip: r.S.torso.hip.clone() }), arm: Object.assign({}, r.S.arm), leg: Object.assign({}, r.S.leg) }, D: {} }; for (const n of ['hand_l', 'hand_r', 'foot_l', 'foot_r']) o.D[n] = D[n].clone(); return o; };
    return r;
  }

  // ---------- the grapple. The mat is y = 0; the person on the floor has the head toward +x ----------
  const POSES = {};
  let T = null; const v = (x, y, z) => new T.Vector3(x, y, z), n = (x, y, z) => v(x, y, z).normalize();
  const br = (t, p) => Math.sin(t * 2.6 + (p || 0)), jit = (t, p) => (1.1 + Math.max(0, Math.sin(t * 1.9))) * (Math.sin(t * 7.3 + p) * .5 + Math.sin(t * 11.9 + p * 2.1) * .3 + Math.sin(t * 4.1 + p * .7) * .4); // strain, in bursts
  const lean = a => ({ u: n(Math.sin(a), Math.cos(a), 0), f: n(Math.cos(a), -Math.sin(a), 0) }); // facing +x, leaning a forward
  const flip = o => ({ u: v(-o.u.x, o.u.y, -o.u.z), f: v(-o.f.x, o.f.y, -o.f.z) });               // the same facing -x

  // standing, tied up: one hand behind the neck, the other under the arm; heads together
  POSES.clinch = (A, B, t, o) => {
    const p = (o.k - .5) * .05 + Math.sin(t * 1.7) * .018, y = .475 + Math.sin(t * 2.3) * .006, a = lean(.42), b = flip(lean(.42));
    A.torso({ hip: v(-.235 + p, y, .02), u: a.u, f: a.f, curl: .22, nod: -.18, turn: -.1, tilt: -.28, twist: .12 }); B.torso({ hip: v(.235 + p, y, -.02), u: b.u, f: b.f, curl: .22, nod: -.18, turn: -.1, tilt: -.28, twist: .12 });
    for (const [X, Y, s] of [[A, B, 1], [B, A, -1]]) {
      X.arm('r', Y.on('neck_01', .055, .02, .0), v(-.3 * s, -.85, .4 * s), { grip: .55, palm: v(-.35 * s, -.1, -s), fing: v(.8 * s, .45, -.45 * s) });
      X.arm('l', Y.on('spine_03', -.085, .0, -.045), v(-.35 * s, -.9, -.35 * s), { grip: .3, palm: v(-.75 * s, .1, .65 * s), fing: v(.6 * s, .45, .7 * s) });
      const st = Math.sin(t * 1.7) * .0; X.leg('l', v((-.13 + st) * s, .048, -.085 * s), v(s, .1, -.25 * s), { toe: v(s, 0, -.12 * s) }); X.leg('r', v(-.42 * s, .055, .1 * s), v(s, .1, .35 * s), { toe: v(.9 * s, -.12, .35 * s) }); }
  };
  // the shot: under the arms, shoulder in the belly, both hands behind the knees
  POSES.shot = (A, B, t, o) => {
    const a = lean(1.02), b = flip(lean(.5));
    B.torso({ hip: v(.17, .475, 0), u: b.u, f: b.f, curl: .35, nod: -.1, turn: .2 }); B.leg('r', v(.1, .048, -.1), v(-1, .1, -.2), { toe: v(-1, 0, -.1) }); B.leg('l', v(.3, .055, .1), v(-1, .1, .2), { toe: v(-1, 0, .15) });
    A.torso({ hip: v(-.2, .3, .03), u: a.u, f: a.f, curl: .1, nod: -.75, turn: .25, side: -.15 });
    A.arm('l', B.on('calf_r', -.045, .05, -.03), v(-.1, -.3, -1), { grip: .5, palm: v(-.6, 0, .8), fing: v(.8, .1, .6) }); A.arm('r', B.on('calf_l', .045, .07, -.02), v(-.1, -.3, 1), { grip: .5, palm: v(-.6, 0, -.8), fing: v(.8, .1, -.6) });
    A.leg('l', v(-.02, .048, -.02), v(1, .5, -.1), { toe: v(1, 0, 0) }); A.leg('r', v(-.47, .06, .1), v(.8, -.7, .2), { toe: v(.7, -.75, 0) });
    B.arm('r', A.on('spine_03', .045, .0, -.075), v(.3, .4, -.8), { grip: .15, palm: v(.1, -1, 0), fing: v(-1, -.1, .2) }); B.arm('l', A.on('spine_03', -.05, .0, -.075), v(.3, .4, .8), { grip: .15, palm: v(.1, -1, 0), fing: v(-1, -.1, -.2) });
  };
  // picked up and going over
  POSES.lift = (A, B, t, o) => {
    const a = lean(.62); B.torso({ hip: v(.18, .5, 0), u: n(.72, .69, 0), f: n(-.69, .72, 0), curl: .3, nod: .3 });
    A.torso({ hip: v(-.14, .42, .02), u: a.u, f: a.f, curl: .1, nod: -.5, turn: .35, side: -.2 });
    B.leg('r', v(-.2, .5, -.17), v(-.4, 1, -.3), { flex: .3 }); B.leg('l', v(-.18, .44, .19), v(-.4, 1, .35), { flex: .3 });
    A.arm('l', B.on('thigh_r', -.03, -.12, -.055), v(-.4, -.8, -.5), { grip: .5, palm: v(-.6, .8, .2), fing: v(.6, .3, .8) }); A.arm('r', B.on('thigh_l', .03, -.12, -.055), v(-.4, -.8, .5), { grip: .5, palm: v(-.6, .8, -.2), fing: v(.6, .3, -.8) });
    A.leg('l', v(.07, .048, -.07), v(1, .1, -.1), { toe: v(1, 0, 0) }); A.leg('r', v(-.33, .07, .09), v(1, .1, .2), { toe: v(.8, -.4, .1) });
    B.arm('r', A.on('spine_03', .02, .07, -.06), v(.3, .3, -.9), { grip: .35, palm: v(-.3, -.9, 0), fing: v(-.9, .1, .3) }); B.arm('l', v(.4, .52, .27), v(.2, -.3, 1), { grip: .1, fing: v(.3, .3, 1) });
  };
  // on top between the legs, ankles crossed behind the back. X on top, Y below
  function guard(X, Y, t, k, o) {
    const h = br(t) * .006, str = jit(t, 1) * .012, low = o.low || 0, a = lean(.72 + low * .42 + str);
    Y.torso({ hip: v(.02, .098, 0), u: n(1, .06, 0), f: n(-.06, 1, 0), curl: .34 + low * .12 + str, nod: .3, twist: jit(t, 3) * .05, turn: .15 });
    X.torso({ hip: v(-.215 + str * .5, .2 - low * .01, 0), u: a.u, f: a.f, curl: .22 + low * .15, nod: -.35 + low * .2, side: jit(t, 2) * .03 });
    X.leg('l', v(-.33, .045, -.075), v(.8, -.55, -.35), { toe: v(-1, -.15, .1), sole: v(0, 1, 0) }); X.leg('r', v(-.33, .045, .075), v(.8, -.55, .35), { toe: v(-1, -.15, -.1), sole: v(0, 1, 0) });
    // the legs around the waist
    const c = X.on('spine_01', 0, .015, -.125); Y.leg('l', c.clone().add(v(-.02, .012, -.035)), v(.15, .75, .8), { flex: .35 }); Y.leg('r', c.clone().add(v(.015, -.02, .035)), v(.15, .75, -.8), { flex: .35 });
  }
  POSES.guard = (A, B, t, o) => {
    guard(A, B, t, o.k, { low: .15 + .25 * (1 - o.k) });
    A.arm('l', B.on('spine_03', -.05, .03, .085), v(-.5, .2, -.8), { grip: .3, palm: v(.3, -1, 0), fing: v(1, 0, .2) }); A.arm('r', B.on('upperarm_l', .0, -.05, .065), v(-.5, .2, .8), { grip: .5, palm: v(.2, -1, 0), fing: v(.9, 0, .4) });
    B.arm('l', A.on('neck_01', -.015, .03, -.06), v(.4, -.3, .8), { grip: .4, palm: v(.6, -.6, 0), fing: v(-.5, .5, -.6) }); B.arm('r', A.on('lowerarm_l', 0, -.03, .02), v(.4, -.4, -.9), { grip: .7 });
  };
  // the same with A below, pulling the other down
  POSES.pull = (A, B, t, o) => {
    guard(B, A, t, o.k, { low: .55 + .35 * o.k });
    A.arm('l', B.on('neck_01', -.02, .05, -.055), v(.4, -.3, .8), { grip: .45, palm: v(-.5, -.7, 0), fing: v(-.4, .4, -.8) }); A.arm('r', B.on('head', .01, .07, -.075), v(.4, -.3, -.8), { grip: .4, palm: v(-.5, -.7, 0), fing: v(-.4, .4, .8) });
    B.arm('l', v(.17, .035, -.17), v(-.7, .5, -.6), { grip: .05, palm: v(0, -1, 0), fing: v(1, 0, -.2) }); B.arm('r', v(.15, .035, .18), v(-.7, .5, .6), { grip: .05, palm: v(0, -1, 0), fing: v(1, 0, .2) });
  };
  // chest across chest, from the left side of the one below
  POSES.side = (A, B, t, o) => {
    const s = jit(t, 1) * .012, h = br(t) * .006;
    B.torso({ hip: v(-.12, .092 + Math.max(0, jit(t, 4)) * .025, 0), u: n(1, 0, 0), f: n(0, 1, .12 + s), curl: .1, nod: .2, turn: -.75, twist: .12 + s });
    B.leg('l', v(-.33, .055, .1), v(-.2, 1, .25), { toe: v(-1, 0, .2) }); B.leg('r', v(-.36 + s, .055, -.09), v(-.2, 1, -.25), { toe: v(-1, 0, -.2) });
    A.torso({ hip: v(.1, .135 + h, .3), u: n(.12, .2, -1), f: n(-.05, -1, -.2), curl: .12, nod: -.3, turn: .75, side: .12 });
    A.leg('r', v(.3, .045, .52), v(.55, -.6, -.7), { toe: v(.1, -.3, 1), sole: v(0, 1, 0) }); A.leg('l', v(-.13, .05, .7), v(-.4, -1, -.1), { toe: v(-.1, -.7, .7) });
    A.arm('r', B.on('neck_01', -.11, .02, -.05), v(.75, .2, .5), { grip: .4, palm: v(-.5, .8, 0), fing: v(-.3, 0, -1) }); A.arm('l', B.on('upperarm_r', -.07, -.03, -.06), v(-.8, .1, .3), { grip: .45, palm: v(.4, .6, .5), fing: v(.6, 0, -.7) });
    B.arm('l', A.on('pelvis', -.055, .05, .06), v(-.3, -.6, .6), { grip: .15, palm: v(0, .3, 1), fing: v(-.4, .8, .2) }); B.arm('r', A.on('spine_03', .055, .03, -.085), v(0, .5, -1), { grip: .3, palm: v(0, -1, .3), fing: v(.2, 0, 1) });
  };
  // sitting on the belly, knees tight, pinning the wrists
  POSES.mount = (A, B, t, o) => {
    const s = jit(t, 1), buck = Math.max(0, Math.sin(t * 3.1)) ** 3 * .05 * (1.3 - o.k), a = lean(.62 + s * .03);
    B.torso({ hip: v(-.1, .095 + buck, 0), u: n(1, -buck * 2, 0), f: n(buck * 2, 1, 0), curl: .05, nod: .3, turn: s * .15, twist: s * .05 });
    B.leg('l', v(-.29, .05, .085), v(-.3, 1, .2), { toe: v(-1, 0, .1) }); B.leg('r', v(-.27, .05, -.085), v(-.3, 1, -.2), { toe: v(-1, 0, -.1) });
    A.torso({ hip: v(.035, .218 + buck * .8, 0), u: a.u, f: a.f, curl: .3, nod: -.05, side: s * .04 });
    A.leg('l', v(-.09, .04, -.135), v(.8, -.45, -.45), { toe: v(-1, -.1, .25), sole: v(0, 1, 0) }); A.leg('r', v(-.09, .04, .135), v(.8, -.45, .45), { toe: v(-1, -.1, -.25), sole: v(0, 1, 0) });
    const wl = v(.3 + s * .008, .045, .2), wr = v(.31, .045 + .02 * Math.max(0, s), -.2); B.arm('l', wl, v(-.6, -.35, 1), { grip: .5, palm: v(0, 1, .2), fing: v(1, .1, .1) }); B.arm('r', wr, v(-.6, -.35, -1), { grip: .5, palm: v(0, 1, -.2), fing: v(1, .1, -.1) });
    A.arm('l', wr.clone().add(v(-.045, .055, .012)), v(-.5, .5, -.9), { grip: .6, palm: v(.1, -1, 0), fing: v(.8, -.2, -.5) }); A.arm('r', wl.clone().add(v(-.045, .055, -.012)), v(-.5, .5, .9), { grip: .6, palm: v(.1, -1, 0), fing: v(.8, -.2, .5) });
  };
  // sitting behind: hooks in, chest on the back. Both face +x, so left is at -z
  function behind(A, B, t, k) {
    const s = jit(t, 1), a = lean(-.62 - .1 * k); A.torso({ hip: v(-.05, .1, 0), u: a.u, f: a.f, curl: .42, nod: .1, turn: .15, tilt: .32, side: .1 });
    const b = lean(-.78 - .05 * k + s * .02); B.torso({ hip: v(.085, .095 + Math.max(0, s) * .015, .0), u: n(b.u.x, b.u.y, -.05), f: b.f, curl: .22 - .12 * k, nod: -.05 - .1 * k, turn: s * .1, twist: s * .06, tilt: -.12 });
    A.leg('r', B.on('thigh_r', .015, -.16, .06), v(.25, .75, 1), { flex: .55 }); A.leg('l', B.on('thigh_l', -.015, -.16, .06), v(.25, .75, -1), { flex: .55 });
    B.leg('r', v(.44 + s * .02, .055, .13), v(.1, 1, .5), { toe: v(1, .1, .2) }); B.leg('l', v(.49 - s * .03, .055, -.12), v(.1, 1, -.5), { toe: v(1, .1, -.2) });
  }
  POSES.back = (A, B, t, o) => { // over one shoulder and under the other arm
    behind(A, B, t, 0); A.arm('r', B.on('spine_03', .015, .11, .085), v(.4, .5, .8), { grip: .5, palm: B.dir('fwd').negate(), fing: B.dir('up').multiplyScalar(-.6).add(B.dir('left').multiplyScalar(.7)) }); A.arm('l', B.on('spine_03', .035, .02, .095), v(.2, -.3, -1), { grip: .5, palm: B.dir('fwd').negate(), fing: B.dir('left').negate() });
    B.arm('r', A.mid('lowerarm_r', 'hand_r', .8).add(v(.04, .015, .02)), v(.4, -.7, .9), { grip: .7, palm: v(-1, 0, -.3), fing: v(-.2, .9, -.4) }); B.arm('l', A.mid('lowerarm_l', 'hand_l', .7).add(v(.035, .015, -.02)), v(.4, -.7, -.9), { grip: .7, palm: v(-1, -.4, 0) });
  };
  const slap = (t, p, amp) => { const q = Math.abs(Math.sin(t * 9)); p.y += q * (amp || .07); return p; };
  // rear naked choke: the crook of the elbow under the chin, the hand on the other biceps
  POSES.choke = (A, B, t, o) => {
    behind(A, B, t, o.k); const k = o.k, up = B.dir('up', 'head'), fw = B.dir('fwd', 'head');
    A.arm('l', B.on('head', .035, .06, -.06), v(.55, -.1, -1), { grip: .25, palm: fw.clone().multiplyScalar(.8).add(v(0, 0, .5)), fing: v(-.3, .5, .8) });
    A.arm('r', A.mid('upperarm_l', 'lowerarm_l', .45).add(v(.03, .03, .02)), v(1, .05 - .15 * k, .25), { grip: .55, palm: v(-.8, -.3, -.3), fing: v(-.2, .2, -1) });
    B.arm('r', A.mid('lowerarm_r', 'hand_r', .15).add(v(.045, -.01, .025)), v(.3, -.8, .8), { grip: .75, palm: v(-1, .2, -.2), fing: v(-.4, .9, -.3) });
    B.arm('l', o.tap ? slap(t, A.mid('thigh_l', 'calf_l', .75).add(v(.0, .06, -.02)), .06) : A.mid('lowerarm_r', 'hand_r', .75).add(v(.05, -.005, 0)), v(.3, -.7, -.8), { grip: o.tap ? .05 : .75, palm: o.tap ? v(0, -1, 0) : v(-1, .2, .2), fing: o.tap ? v(.8, 0, -.4) : v(-.4, .9, .2) });
  };
  // juji gatame: across the shoulder, the arm straight between the thighs, the hips under the elbow
  POSES.armbar = (A, B, t, o) => {
    const s = jit(t, 1), lift = .015 + .035 * o.k + br(t) * .003;
    B.torso({ hip: v(-.16, .092, -.02), u: n(1, 0, .06), f: n(0, 1, .22 + s * .04), curl: .06, nod: .25, turn: .35, twist: .15 });
    B.leg('l', v(-.35 - s * .02, .055, .07), v(-.2, 1, .2), { toe: v(-1, 0, .1) }); B.leg('r', v(-.33 + s * .03, .055, -.12), v(-.2, 1, -.25), { toe: v(-1, 0, -.2) });
    const sh = B.P.upperarm_l.clone(); A.torso({ hip: v(sh.x + .015, .085 + lift, sh.z + .16), u: n(.05, .1 - .16 * o.k, 1), f: n(0, 1, -.1 + .16 * o.k), curl: .3 - .2 * o.k, nod: .4, side: s * .03 });
    // A lies with the feet toward -z: the right leg over the face (+x), the left one across the chest
    A.leg('l', v(sh.x - .075, .125, sh.z - .2), v(-.15, 1, -.1), { flex: .1 }); A.leg('r', v(sh.x + .125, .115, sh.z - .2), v(.15, 1, -.1), { flex: .1 });
    const w = A.on('spine_03', .0, .0, .1).add(v(0, .012, -.045)); B.arm('l', w, v(0, -1, .2), { grip: .45, palm: v(-1, .3, 0), fing: v(0, .3, 1) }); const wr = B.P.hand_l;
    A.arm('r', wr.clone().add(v(.035, .015, .015)), v(1, .25, .2), { grip: .75, palm: v(-1, -.2, 0), fing: v(-.4, .5, -.7) }); A.arm('l', wr.clone().add(v(-.032, .015, -.02)), v(-1, .25, .2), { grip: .75, palm: v(1, -.2, 0), fing: v(.4, .5, -.7) });
    B.arm('r', o.tap ? slap(t, A.mid('calf_l', 'foot_l', .5).add(v(0, .05, 0)), .07) : B.mid('lowerarm_l', 'hand_l', .1).add(v(-.02, .045, -.02)), v(-.4, .3, -1), { grip: o.tap ? .05 : .6, palm: v(0, -1, .2) });
  };
  // triangle: head and one arm between the legs, the ankle locked behind the other knee
  POSES.triangle = (A, B, t, o) => {
    const s = jit(t, 1), up = .02 * o.k; A.torso({ hip: v(.03, .125 + up, 0), u: n(1, -.12, .1), f: n(.12, 1, 0), curl: .42 + .1 * o.k, nod: .35, twist: .08, turn: .1 });
    const b = lean(1.02 + .12 * o.k); B.torso({ hip: v(-.315, .215, .01), u: b.u, f: b.f, curl: .32, nod: -.1 - .15 * o.k, side: s * .03, turn: -.15 });
    B.leg('l', v(-.45, .045, -.08), v(.8, -.6, -.3), { toe: v(-1, -.15, .1), sole: v(0, 1, 0) }); B.leg('r', v(-.45, .045, .09), v(.8, -.6, .3), { toe: v(-1, -.15, -.1), sole: v(0, 1, 0) });
    const nk = B.P.neck_01; // the left leg (at +z) goes over the shoulder and across the back of the neck; the right one closes over its ankle
    A.leg('l', nk.clone().add(v(-.055, .075, -.085)), v(-.1, .7, .75), { flex: .6 }); const an = A.P.foot_l; A.leg('r', v(an.x - .125, an.y - .035, an.z + .045), v(.1, 1, -.55), { flex: .5 });
    B.arm('l', A.on('spine_03', .02, -.02, .085), v(-.3, .3, -.6), { grip: .3, palm: v(0, -1, 0), fing: v(1, 0, .3) });
    B.arm('r', o.tap ? slap(t, A.on('pelvis', .11, .03, .04), .06) : v(.02 + s * .01, .04, .21), v(-.6, .5, .8), { grip: .1, palm: v(0, -1, 0), fing: v(1, 0, .1) });
    A.arm('l', B.on('head', .02, .085, -.065), v(.3, -.2, 1), { grip: .4, palm: v(-.6, -.7, -.1), fing: v(-.4, .4, -.7) }); A.arm('r', B.on('head', -.02, .1, -.05), v(.3, -.2, -1), { grip: .4, palm: v(-.6, -.7, .1), fing: v(-.4, .4, .7) });
  };
  // kimura: from the side, the far arm bent and turned up behind the back with a figure four
  POSES.kimura = (A, B, t, o) => {
    POSES.side(A, B, t, o); const k = o.k, s = jit(t, 2) * .008;
    A.torso({ hip: v(.1, .15, .27), u: n(.05, .24, -1), f: n(-.05, -1, -.24), curl: .2, nod: -.2, turn: .5, side: .05 });
    A.leg('r', v(.33, .045, .47), v(.6, -.6, -.7), { toe: v(.1, -.3, 1), sole: v(0, 1, 0) }); A.leg('l', v(-.14, .045, .45), v(-.6, -.6, -.7), { toe: v(-.1, -.3, 1), sole: v(0, 1, 0) });
    B.torso(Object.assign({}, B.S.torso, { f: n(0, 1, .3 + .15 * k), twist: .2 })); B.leg('l', v(-.33, .055, .1), v(-.2, 1, .25), { toe: v(-1, 0, .2) }); B.leg('r', v(-.36 + s, .055, -.09), v(-.2, 1, -.25), { toe: v(-1, 0, -.2) });
    const sh = B.P.upperarm_r, wr = v(sh.x - .12, .1 + .1 * k + s, sh.z - .135 + .03 * k); B.arm('r', wr, v(.15, -.5 - .3 * k, -1), { grip: .6, palm: v(0, -.4, 1), fing: v(-1, .1 + .3 * k, 0) });
    const el = B.P.lowerarm_r, w = B.P.hand_r; A.arm('l', w.clone().add(v(.0, .03, .012)), v(-.8, .5, .2), { grip: .75, palm: v(.1, -1, -.2), fing: v(.1, -.3, -1) });
    A.arm('r', A.mid('lowerarm_l', 'hand_l', .75).add(v(.03, .012, 0)), v(.8, .3, -.55), { grip: .75, palm: v(-.6, -.6, 0), fing: v(-.8, 0, -.4) });
    const sl = B.P.upperarm_l; B.arm('l', o.tap ? slap(t, v(sl.x + .2, .04, sl.z + .17), .08) : A.on('pelvis', -.06, .06, .04), o.tap ? v(-.3, .6, .8) : v(-.4, .4, .8), { grip: .1, palm: v(0, o.tap ? -1 : .3, o.tap ? 0 : 1) });
  };
  // guillotine: the head under the arm, the wrist under the chin, legs closed around the waist
  POSES.guillotine = (A, B, t, o) => {
    const s = jit(t, 1), k = o.k; A.torso({ hip: v(.03, .1, 0), u: n(.86 + .06 * k, .5 - .14 * k, 0), f: n(-.5 + .14 * k, .86 + .06 * k, 0), curl: .3 - .2 * k, nod: .1, side: .16, turn: -.35, twist: -.1 });
    const b = lean(1.2 + .06 * k); B.torso({ hip: v(-.19, .235, .02), u: n(b.u.x, b.u.y, -.2), f: b.f, curl: .22, nod: .45, side: s * .03, turn: -.1 });
    B.leg('l', v(-.35, .045, -.08), v(.8, -.6, -.3), { toe: v(-1, -.15, .1), sole: v(0, 1, 0) }); B.leg('r', v(-.35, .045, .1), v(.8, -.6, .3), { toe: v(-1, -.15, -.1), sole: v(0, 1, 0) });
    const c = B.on('spine_01', 0, 0, -.12); A.leg('l', c.clone().add(v(-.02, .012, -.03)), v(.1, .7, .9), { flex: .35 }); A.leg('r', c.clone().add(v(.015, -.02, .035)), v(.1, .7, -.9), { flex: .35 });
    const th = B.on('neck_01', 0, .03, .055); A.arm('r', th.clone().add(v(.0, .0, .05)), v(-.2, .75, -1), { grip: .75, palm: v(-.2, .9, -.2), fing: v(.2, .2, 1) }); A.arm('l', A.P.hand_r.clone().add(v(.012, -.012, .03)), v(.3, -.5, 1), { grip: .75, palm: v(-.4, .8, -.3), fing: v(-.4, .3, -1) });
    B.arm('l', o.tap ? slap(t, v(.16, .045, -.24), .08) : v(.14, .04, -.24 + s * .01), v(-.5, .7, -.7), { grip: .05, palm: v(0, -1, 0), fing: v(1, 0, -.2) }); B.arm('r', A.mid('lowerarm_l', 'hand_l', .6).add(v(-.01, .03, .02)), v(-.6, .5, .8), { grip: .6 });
  };
  // broken free: back on the feet, one furious, one staggering off
  POSES.free = (A, B, t, o) => {
    const a = lean(.1 - .25), b = flip(lean(.12)); A.torso({ hip: v(-.36, .47, .05), u: a.u, f: a.f, curl: .1, nod: -.1 }); B.torso({ hip: v(.32, .49, -.04), u: b.u, f: b.f, curl: -.08, nod: -.25 });
    A.leg('l', v(-.3, .048, -.06), v(1, .1, -.2), { toe: v(1, 0, -.1) }); A.leg('r', v(-.52, .05, .13), v(1, .1, .3), { toe: v(.9, 0, .3) }); B.leg('l', v(.24, .048, .06), v(-1, .1, .1), { toe: v(-1, 0, .1) }); B.leg('r', v(.44, .05, -.12), v(-1, .1, -.3), { toe: v(-.9, 0, -.3) });
    A.arm('l', A.on('spine_03', .2, .06, .16), v(-.3, -.9, -.5), { grip: .1, palm: v(1, 0, 0), fing: v(.2, 1, 0) }); A.arm('r', A.on('spine_03', -.21, .02, .14), v(-.3, -.9, .5), { grip: .1, palm: v(1, 0, 0), fing: v(.2, 1, 0) });
    const w = .03 * Math.sin(t * 9); B.arm('l', B.on('spine_03', .17, .3 + w, .04), v(.3, -.3, 1), { grip: 1, fing: v(0, 1, 0), palm: v(-1, 0, 0) }); B.arm('r', B.on('spine_03', -.17, .3 - w, .04), v(.3, -.3, -1), { grip: 1, fing: v(0, 1, 0), palm: v(-1, 0, 0) });
  };
  const ROUTE = { armbar: ['clinch', 'shot', 'lift', 'guard', 'side', 'mount', 'armbar'], kimura: ['clinch', 'shot', 'lift', 'guard', 'side', 'kimura'], choke: ['clinch', 'shot', 'lift', 'guard', 'mount', 'back', 'choke'],
    triangle: ['clinch', 'pull', 'pull', 'triangle'], guillotine: ['clinch', 'pull', 'guillotine'] };
  return { rig, POSES, ROUTE, use: t => { T = t; }, sm, clamp, jit };
});
