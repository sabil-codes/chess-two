// site/motion3d.js: how the 3D players move. Recorded motion (avatars3d/motion.bin, built by tools/motion/) played on any
// player's skeleton, with the things a recording can't know added on top each frame:
//   - changing from one move to another carries the body's speed over and lets it settle, so nothing ever snaps;
//   - planted feet stay where they are on the floor and take real steps when the body has moved on;
//   - fists and gloves reach the exact point they should touch (two-bone inverse kinematics);
//   - blows push the head, chest and hips through springs, and the eyes follow the opponent.
// No DOM and no game state here. Everything is worked out in the player's own units (about 1 tall, facing +z).
// UMD: window.ChessTwoMotion3D / module.exports.
//
//   parse(arrayBuffer)            -> pack: { bones, clips: {name: {fps, n, dur, loop, hits: [[seconds, hand, kind, target]]}} }
//   createMotor(T, av, pack)      -> motor for one loaded avatar (av.bones, av.rest from site/avatar3d.js)
//     motor.play(name, {at, rate, blend})   start a move; blend is how long the change takes to settle, in seconds
//     motor.pose(fn, blend)                 drive the body from fn(motor) instead, which fills motor.L (see fromEuler)
//     motor.step(dt)                        advance and write the skeleton. motor.pos {x, z}, motor.yaw place the player
//     motor.hit(dir, power, body)           a blow: dir is the way it travels on the floor, in stage space
//     motor.reach[0|1] = {w, x, y, z}       pull the left|right fist toward a point in stage space by weight w
//     motor.look = {x, y, z} | null         what the head turns to; motor.point(bone, out) a bone's place in stage space
;(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoMotion3D = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  // ---------- the motion file ----------
  function parse(ab) {
    const dv = new DataView(ab);
    if (dv.getUint32(0, false) !== 0x53514d31) throw new Error('not a motion file');
    const hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, hl)));
    const src = new Int16Array(ab, 8 + hl), B = head.bones.length, S = 5 + B * 3, pack = { bones: head.bones, clips: {} };
    for (const name in head.clips) {
      const c = head.clips[name], R = new Float32Array(c.n * 5), Q = new Float32Array(c.n * B * 4);
      for (let i = 0; i < c.n; i++) {
        let o = c.off + i * S;
        for (let j = 0; j < 5; j++) R[i * 5 + j] = src[o++] * head.unit;
        for (let b = 0; b < B; b++) {
          const v0 = src[o++], v1 = src[o++], v2 = src[o++], m = (v0 & 1) | (v1 & 1) << 1, k = 1 / (16383 * Math.SQRT2);
          const a = (v0 >> 1) * k, d = (v1 >> 1) * k, e = (v2 >> 1) * k, w = Math.sqrt(Math.max(0, 1 - a * a - d * d - e * e)), at = (i * B + b) * 4;
          const q = m === 0 ? [w, a, d, e] : m === 1 ? [a, w, d, e] : m === 2 ? [a, d, w, e] : [a, d, e, w];
          // keep neighbours on the same side, so frames can be blended by simple sums
          let s = 1; if (i) { const p = at - B * 4; if (q[0] * Q[p] + q[1] * Q[p + 1] + q[2] * Q[p + 2] + q[3] * Q[p + 3] < 0) s = -1; }
          for (let j = 0; j < 4; j++) Q[at + j] = q[j] * s;
        }
      }
      pack.clips[name] = { name, fps: c.fps, n: c.n, dur: (c.n - 1) / c.fps, loop: !!c.loop, hits: c.hits || [], R, Q, B };
    }
    return pack;
  }

  // ---------- small quaternion helpers on flat arrays ----------
  function qmul(o, i, a, ai, b, bi) {
    const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
    o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
    o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
  }
  function qinvmul(o, i, a, ai, b, bi) { // inverse(a) * b
    const ax = -a[ai], ay = -a[ai + 1], az = -a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
    o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
    o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
  }
  function qrot(o, i, q, qi, x, y, z) {
    const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], w = q[qi + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    o[i] = x + w * tx + qy * tz - qz * ty; o[i + 1] = y + w * ty + qz * tx - qx * tz; o[i + 2] = z + w * tz + qx * ty - qy * tx;
  }
  function qnorm(o, i) { const l = 1 / (Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3]) || 1); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; }
  function qvec(o, i, x, y, z) { // rotation vector -> quaternion
    const a = Math.hypot(x, y, z), s = a < 1e-6 ? .5 : Math.sin(a / 2) / a; o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2);
  }
  function vecq(o, i, q, qi) { // quaternion -> rotation vector, the short way round
    let w = q[qi + 3], s = w < 0 ? -1 : 1; w *= s; const x = q[qi] * s, y = q[qi + 1] * s, z = q[qi + 2] * s, l = Math.hypot(x, y, z), k = l < 1e-6 ? 2 : 2 * Math.atan2(l, w) / l;
    o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k;
  }
  const t4 = new Float32Array(16), t3 = new Float32Array(16);

  // ---------- one player's body ----------
  function createMotor(T, av, pack) {
    const names = pack.bones, B = names.length, ix = {}; names.forEach((n, i) => { ix[n] = i; });
    if (names.some(n => !av.bones[n])) return null; // not our skeleton
    const bone = names.map(n => av.bones[n]), par = bone.map(b => b.parent && ix[b.parent.name] !== undefined ? ix[b.parent.name] : -1);
    // the space above the hips never changes: where it is in the player's own frame
    const keep = [av.root.position.clone(), av.root.quaternion.clone(), av.root.scale.clone()], up = av.root.parent;
    if (up) up.remove(av.root);
    av.root.position.set(0, 0, 0); av.root.quaternion.identity(); av.root.scale.setScalar(1);
    names.forEach((n, i) => bone[i].quaternion.copy(av.rest[n]));
    av.root.updateMatrixWorld(true);
    const p0 = new T.Vector3(), q0v = new T.Quaternion(), s0v = new T.Vector3(); bone[0].parent.matrixWorld.decompose(p0, q0v, s0v);
    const S = s0v.x, Q0 = new Float32Array([q0v.x, q0v.y, q0v.z, q0v.w]);
    const restL = new Float32Array(B * 4), restT = new Float32Array(B * 3), restP = new Float32Array(B * 3), restQ = new Float32Array(B * 4), pelvisT = bone[0].position.clone();
    bone.forEach((b, i) => {
      const r = av.rest[names[i]]; restL.set([r.x, r.y, r.z, r.w], i * 4); restT.set([b.position.x * S, b.position.y * S, b.position.z * S], i * 3);
      const v = new T.Vector3().setFromMatrixPosition(b.matrixWorld), q = new T.Quaternion(); b.getWorldQuaternion(q); restP.set([v.x, v.y, v.z], i * 3); restQ.set([q.x, q.y, q.z, q.w], i * 4);
    });
    av.root.position.copy(keep[0]); av.root.quaternion.copy(keep[1]); av.root.scale.copy(keep[2]); if (up) up.add(av.root);
    const seg = i => Math.hypot(restT[i * 3], restT[i * 3 + 1], restT[i * 3 + 2]);
    const LEG = seg(ix.calf_l) + seg(ix.foot_l), ARM = seg(ix.lowerarm_l) + seg(ix.hand_l), ankle = restP[ix.foot_l * 3 + 1];
    const SIDE = ['l', 'r'].map((s, k) => ({ s, k, sg: k ? -1 : 1, cl: ix['clavicle_' + s], ua: ix['upperarm_' + s], la: ix['lowerarm_' + s], ha: ix['hand_' + s], th: ix['thigh_' + s], ca: ix['calf_' + s], fo: ix['foot_' + s], ba: ix['ball_' + s] }));
    const SP1 = ix.spine_01, SP2 = ix.spine_02, SP3 = ix.spine_03, NK = ix.neck_01, HD = ix.head;

    const L = new Float32Array(B * 4), out = new Float32Array(B * 4), now = new Float32Array(B * 4), prev = new Float32Array(B * 4), Q = new Float32Array(B * 4), P = new Float32Array(B * 3);
    const off = new Float32Array(B * 3), vel = new Float32Array(B * 3), wOut = new Float32Array(B * 3), wNew = new Float32Array(B * 3), L2 = new Float32Array(B * 4);
    const R = new Float32Array(5), R2 = new Float32Array(5), rOff = new Float32Array(3), rVel = new Float32Array(3), rOut = new Float32Array(3), rPrev = new Float32Array(3);
    for (let i = 0; i < B; i++) L[i * 4 + 3] = out[i * 4 + 3] = now[i * 4 + 3] = prev[i * 4 + 3] = 1;

    const M = { av, T, pack, ix, B, L, R, LEG, ARM, pos: { x: 0, z: 0 }, yaw: 0, clip: null, fn: null, t: 0, rate: 1, time: 0, halflife: .06, first: true, feet: 0, feetW: 0,
      reach: [{ w: 0, x: 0, y: 0, z: 0 }, { w: 0, x: 0, y: 0, z: 0 }], look: null, lookW: 1, posture: 0, breath: 1, path: { x: 0, z: 0 }, stepped: null, fist: null, drop: 0 };

    // read a clip at a time into a pose and the five path numbers (four frames, smooth through all of them)
    function sample(c, t, q, r) {
      const n = c.n, C = c.B * 4; let f = t * c.fps; if (c.loop) { const m = n - 1; f = ((f % m) + m) % m; } else f = clamp(f, 0, n - 1);
      let i1 = Math.floor(f); if (i1 >= n - 1) i1 = Math.max(0, n - 2); const k = f - i1, w = i => c.loop ? (i < 0 ? i + n - 1 : i > n - 1 ? i - n + 1 : i) : clamp(i, 0, n - 1);
      const i0 = w(i1 - 1), i2 = w(i1 + 1), i3 = w(i1 + 2), k2 = k * k, k3 = k2 * k;
      const a = -.5 * k3 + k2 - .5 * k, b = 1.5 * k3 - 2.5 * k2 + 1, d = -1.5 * k3 + 2 * k2 + .5 * k, e = .5 * k3 - .5 * k2, D = c.Q;
      for (let o = 0; o < C; o += 4) {
        const o0 = i0 * C + o, o1 = i1 * C + o, o2 = i2 * C + o, o3 = i3 * C + o;
        const s0 = D[o0] * D[o1] + D[o0 + 1] * D[o1 + 1] + D[o0 + 2] * D[o1 + 2] + D[o0 + 3] * D[o1 + 3] < 0 ? -a : a, s2 = D[o2] * D[o1] + D[o2 + 1] * D[o1 + 1] + D[o2 + 2] * D[o1 + 2] + D[o2 + 3] * D[o1 + 3] < 0 ? -d : d, s3 = D[o3] * D[o1] + D[o3 + 1] * D[o1 + 1] + D[o3 + 2] * D[o1 + 2] + D[o3 + 3] * D[o1 + 3] < 0 ? -e : e;
        for (let j = 0; j < 4; j++) q[o + j] = D[o0 + j] * s0 + D[o1 + j] * b + D[o2 + j] * s2 + D[o3 + j] * s3;
        qnorm(q, o);
      }
      const G = c.R, g1 = i1 * 5, g2 = g1 + 5; for (let j = 0; j < 5; j++) r[j] = (G[g1 + j] + (G[g2 + j] - G[g1 + j]) * k) * LEG;
    }
    M.sample = sample;

    // work out every bone's place from the turns in q (hips at the clip's place r)
    function fk(q, r) {
      qmul(t4, 0, restL, 0, q, 0); qmul(Q, 0, Q0, 0, t4, 0); qnorm(Q, 0);
      P[0] = restP[0] + r[0]; P[1] = restP[1] + r[1]; P[2] = restP[2] + r[2];
      for (let i = 1; i < B; i++) {
        const p = par[i]; qmul(t4, 0, restL, i * 4, q, i * 4); qmul(Q, i * 4, Q, p * 4, t4, 0); qnorm(Q, i * 4);
        qrot(P, i * 3, Q, p * 4, restT[i * 3], restT[i * 3 + 1], restT[i * 3 + 2]); P[i * 3] += P[p * 3]; P[i * 3 + 1] += P[p * 3 + 1]; P[i * 3 + 2] += P[p * 3 + 2];
      }
    }
    function sub(i) { // the bones below bone i, after it was turned
      for (let j = i + 1; j < B; j++) {
        let p = par[j], under = false; while (p >= 0) { if (p === i) { under = true; break; } p = par[p]; } if (!under) continue;
        p = par[j]; qmul(t4, 0, restL, j * 4, out, j * 4); qmul(Q, j * 4, Q, p * 4, t4, 0);
        qrot(P, j * 3, Q, p * 4, restT[j * 3], restT[j * 3 + 1], restT[j * 3 + 2]); P[j * 3] += P[p * 3]; P[j * 3 + 1] += P[p * 3 + 1]; P[j * 3 + 2] += P[p * 3 + 2];
      }
    }
    // put a new world turn on bone i and store it as the bone's own turn from rest
    function setWorld(i, src, si) {
      for (let j = 0; j < 4; j++) Q[i * 4 + j] = src[si + j]; const p = par[i];
      if (p >= 0) qinvmul(t4, 0, Q, p * 4, Q, i * 4); else qinvmul(t4, 0, Q0, 0, Q, i * 4);
      qinvmul(out, i * 4, restL, i * 4, t4, 0); qnorm(out, i * 4);
    }
    function turnWorld(i, x, y, z) { qvec(t4, 4, x, y, z); qmul(t4, 8, t4, 4, Q, i * 4); qnorm(t4, 8); setWorld(i, t4, 8); }
    // two bones (a: upper, b: lower, end: hand or ankle) so that the end reaches (x, y, z); the joint keeps its own plane
    function reachTo(a, b, end, x, y, z, w) {
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], ex = P[end * 3], ey = P[end * 3 + 1], ez = P[end * 3 + 2];
      x = ex + (x - ex) * w; y = ey + (y - ey) * w; z = ez + (z - ez) * w;
      const l1 = Math.hypot(bx - ax, by - ay, bz - az), l2 = Math.hypot(ex - bx, ey - by, ez - bz); let tx = x - ax, ty = y - ay, tz = z - az, d = Math.hypot(tx, ty, tz) || 1e-5; const D = clamp(d, Math.abs(l1 - l2) * 1.05 + .01, (l1 + l2) * .9985); tx /= d; ty /= d; tz /= d;
      // the way the joint sticks out, square to the new line
      let px = bx - ax, py = by - ay, pz = bz - az; const c0x = ex - ax, c0y = ey - ay, c0z = ez - az, cl = Math.hypot(c0x, c0y, c0z) || 1e-5; let k = (px * c0x + py * c0y + pz * c0z) / (cl * cl); px -= c0x * k; py -= c0y * k; pz -= c0z * k;
      // carry that direction along with the turn from the old line to the new one
      const ux = c0x / cl, uy = c0y / cl, uz = c0z / cl; let hx = uy * tz - uz * ty, hy = uz * tx - ux * tz, hz = ux * ty - uy * tx; const hw = 1 + ux * tx + uy * ty + uz * tz; t3[0] = hx; t3[1] = hy; t3[2] = hz; t3[3] = hw; qnorm(t3, 0); qrot(t3, 4, t3, 0, px, py, pz); px = t3[4]; py = t3[5]; pz = t3[6];
      k = px * tx + py * ty + pz * tz; px -= tx * k; py -= ty * k; pz -= tz * k; const pl = Math.hypot(px, py, pz) || 1e-5; px /= pl; py /= pl; pz /= pl;
      const ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), jx = ax + (tx * ca + px * sa) * l1, jy = ay + (ty * ca + py * sa) * l1, jz = az + (tz * ca + pz * sa) * l1;
      swing(a, bx - ax, by - ay, bz - az, jx - ax, jy - ay, jz - az, b, end);
      swing(b, P[end * 3] - P[b * 3], P[end * 3 + 1] - P[b * 3 + 1], P[end * 3 + 2] - P[b * 3 + 2], ax + tx * D - P[b * 3], ay + ty * D - P[b * 3 + 1], az + tz * D - P[b * 3 + 2], end, -1);
    }
    function swing(i, fx, fy, fz, x, y, z, next, last) { // turn bone i by the shortest way from direction f to direction (x, y, z), and move the next joints with it
      const fl = Math.hypot(fx, fy, fz) || 1e-5, tl = Math.hypot(x, y, z) || 1e-5; fx /= fl; fy /= fl; fz /= fl; x /= tl; y /= tl; z /= tl;
      t3[8] = fy * z - fz * y; t3[9] = fz * x - fx * z; t3[10] = fx * y - fy * x; t3[11] = 1 + fx * x + fy * y + fz * z; qnorm(t3, 8); qmul(t4, 8, t3, 8, Q, i * 4); qnorm(t4, 8); setWorld(i, t4, 8);
      for (const j of [next, last]) if (j >= 0) { const p = par[j]; qmul(t4, 0, restL, j * 4, out, j * 4); qmul(Q, j * 4, Q, p * 4, t4, 0); qrot(P, j * 3, Q, p * 4, restT[j * 3], restT[j * 3 + 1], restT[j * 3 + 2]); P[j * 3] += P[p * 3]; P[j * 3 + 1] += P[p * 3 + 1]; P[j * 3 + 2] += P[p * 3 + 2]; }
    }

    // ---------- changing moves ----------
    let pend = false;
    M.play = function (name, o) {
      const c = pack.clips[name]; if (!c) return false; o = o || {};
      M.clip = c; M.fn = null; M.name = name; M.t = o.at || 0; M.rate = o.rate === undefined ? 1 : o.rate; M.halflife = (o.blend === undefined ? .22 : o.blend) * .28; pend = true;
      sample(c, M.t, L2, R2); M.path.x = R2[3]; M.path.z = R2[4]; return true;
    };
    M.pose = function (fn, blend) { if (M.fn !== fn) { M.fn = fn; M.clip = null; M.name = ''; M.halflife = (blend === undefined ? .22 : blend) * .28; pend = true; } };
    M.snap = function () { M.first = true; };
    M.done = () => !!M.clip && !M.clip.loop && M.t >= M.clip.dur;
    // for poses written as angles (the emotes in avatar3d.js): the bone's turn from rest, as a quaternion
    M.setTurn = function (name, q) { const i = ix[name]; if (i === undefined) return false; L[i * 4] = q.x; L[i * 4 + 1] = q.y; L[i * 4 + 2] = q.z; L[i * 4 + 3] = q.w; return true; };

    // ---------- springs for blows ----------
    const SPR = { head: { x: [0, 0, 0], v: [0, 0, 0], k: 210, c: 15 }, chest: { x: [0, 0, 0], v: [0, 0, 0], k: 150, c: 14 }, hip: { x: [0, 0, 0], v: [0, 0, 0], k: 120, c: 15 } };
    M.springs = SPR;
    function spring(s, dt) { for (let i = 0; i < 3; i++) { s.v[i] += (-s.k * s.x[i] - s.c * s.v[i]) * dt; s.x[i] += s.v[i] * dt; } }
    M.hit = function (dir, power, body) { // dir {x, y, z}: the way the blow travels, in stage space
      const c = Math.cos(-M.yaw), s = Math.sin(-M.yaw), lx = dir.x * c + dir.z * s, lz = -dir.x * s + dir.z * c, y = dir.y || 0;
      // a push along d turns an upright part about the axis up x d: (z, 0, -x), and a sideways push also twists it
      if (body) { SPR.chest.v[0] -= lz * 14 * power; SPR.chest.v[2] -= lx * 7 * power; SPR.hip.v[2] += lz * 1.6 * power; SPR.hip.v[0] += lx * .9 * power; SPR.head.v[0] += -lz * 9 * power; }
      else { SPR.head.v[0] += (lz * 20 - y * 16) * power; SPR.head.v[1] += lx * 17 * power; SPR.head.v[2] -= lx * 13 * power;
        SPR.chest.v[0] += (lz * 8 - y * 5) * power; SPR.chest.v[1] += lx * 7 * power; SPR.chest.v[2] -= lx * 4 * power; SPR.hip.v[2] += lz * .7 * power; SPR.hip.v[0] += lx * .5 * power; }
    };

    // ---------- feet ----------
    const FT = [0, 1].map(() => ({ ox: 0, oz: 0, lx: 0, lz: 0, on: false, st: -1, dur: .2, fx: 0, fz: 0, lift: 0, px: 0, pz: 0, py: 0, sp: 0, init: false }));
    M.foot = FT;
    const lookR = [0, 0]; let f1 = 0; // f1: how far the hips have sunk to keep both feet down
    M.point = function (i, o, dx, dy, dz) { if (typeof i === 'string') i = ix[i]; const c = Math.cos(M.yaw), s = Math.sin(M.yaw); let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (dx || dy || dz) { qrot(t3, 12, Q, i * 4, dx || 0, dy || 0, dz || 0); x += t3[12]; y += t3[13]; z += t3[14]; } o.x = M.pos.x + x * c + z * s; o.y = y; o.z = M.pos.z - x * s + z * c; return o; };
    // where a clip will have a bone at a time, in the player's own frame, with the path travelled so far beside it (for planning a punch)
    const savedP = new Float32Array(B * 3), savedQ = new Float32Array(B * 4);
    M.peek = function (name, t, bones) { const c = pack.clips[name]; savedP.set(P); savedQ.set(Q); sample(c, t, L2, R2); fk(L2, R2); const o = bones.map(b => ({ x: P[ix[b] * 3], y: P[ix[b] * 3 + 1], z: P[ix[b] * 3 + 2], px: R2[3], pz: R2[4] })); P.set(savedP); Q.set(savedQ); return o; };

    // ---------- one frame ----------
    M.step = function (dt) {
      dt = Math.max(0, dt); M.time += dt;
      // 1. the recorded (or drawn) pose
      const pt = M.t; M.t += dt * M.rate;
      if (M.clip) {
        const c = M.clip; sample(c, M.t, L, R);
        // the path moves the player over the floor
        let dx = R[3] - M.path.x, dz = R[4] - M.path.z; M.path.x = R[3]; M.path.z = R[4]; const cy = Math.cos(M.yaw), sy = Math.sin(M.yaw); M.pos.x += dx * cy + dz * sy; M.pos.z += -dx * sy + dz * cy;
      } else if (M.fn) { R[0] = R[1] = R[2] = 0; M.fn(M, dt); }
      // 2. settle from the last move into this one, starting with the speed the body had
      if (M.first) { off.fill(0); vel.fill(0); rOff.fill(0); rVel.fill(0); }
      else if (pend) {
        const h = .5 / 30, idt = 1 / Math.max(M.lastDt || 1 / 60, 1e-3);
        for (let i = 0; i < B; i++) { const o = i * 4; qinvmul(t4, 0, prev, o, now, o); vecq(wOut, i * 3, t4, 0); wOut[i * 3] *= idt; wOut[i * 3 + 1] *= idt; wOut[i * 3 + 2] *= idt; }
        if (M.clip) { sample(M.clip, M.t + h, L2, R2); for (let i = 0; i < B; i++) { qinvmul(t4, 0, L, i * 4, L2, i * 4); vecq(wNew, i * 3, t4, 0); for (let j = 0; j < 3; j++) wNew[i * 3 + j] *= M.rate / h; } } else wNew.fill(0);
        for (let i = 0; i < B; i++) { qinvmul(t4, 0, L, i * 4, now, i * 4); vecq(off, i * 3, t4, 0); for (let j = 0; j < 3; j++) vel[i * 3 + j] = clamp(wOut[i * 3 + j] - wNew[i * 3 + j], -14, 14); }
        for (let j = 0; j < 3; j++) { rOff[j] = rOut[j] - R[j]; rVel[j] = clamp((rOut[j] - rPrev[j]) * idt, -2, 2); }
      }
      pend = false; prev.set(now); rPrev.set(rOut);
      { const y = 2 * .6931 / Math.max(M.halflife, .004), e = 1 / (1 + y * dt + .48 * (y * dt) ** 2 + .235 * (y * dt) ** 3);
        for (let i = 0; i < B * 3; i++) { const j1 = vel[i] + off[i] * y; off[i] = e * (off[i] + j1 * dt); vel[i] = e * (vel[i] - j1 * y * dt); }
        for (let i = 0; i < 3; i++) { const j1 = rVel[i] + rOff[i] * y; rOff[i] = e * (rOff[i] + j1 * dt); rVel[i] = e * (rVel[i] - j1 * y * dt); }
        for (let i = 0; i < B; i++) { qvec(t4, 0, off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); qmul(now, i * 4, L, i * 4, t4, 0); qnorm(now, i * 4); }
        for (let i = 0; i < 3; i++) rOut[i] = R[i] + rOff[i]; }
      M.lastDt = dt || M.lastDt;
      // what comes next is added for this frame only: the settled pose above is what the next change starts from
      out.set(now); R2.set(rOut);
      spring(SPR.head, Math.min(dt, .02)); spring(SPR.chest, Math.min(dt, .02)); spring(SPR.hip, Math.min(dt, .02)); if (dt > .02) { spring(SPR.head, Math.min(dt - .02, .02)); spring(SPR.chest, Math.min(dt - .02, .02)); spring(SPR.hip, Math.min(dt - .02, .02)); }
      R2[0] += clamp(SPR.hip.x[0], -.1, .1); R2[2] += clamp(SPR.hip.x[2], -.12, .12); R2[1] -= M.drop;
      fk(out, R2);
      // 3. breath, posture and blows on the spine; then the head finds its opponent
      const T0 = M.time, br = M.breath * (.012 * Math.sin(T0 * 2.3) + .006 * Math.sin(T0 * 1.1)), hc = SPR.chest.x, hh = SPR.head.x, ps = M.posture;
      const bend = (i, x, y, z) => { if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-4) return; turnWorld(i, x, y, z); sub(i); };
      bend(SP2, br * .5 + clamp(hc[0], -.9, .9) * .45 + ps * .5, clamp(hc[1], -.9, .9) * .5, clamp(hc[2], -.7, .7) * .5); bend(SP3, -br * .3 + clamp(hc[0], -.9, .9) * .55 + ps * .3, clamp(hc[1], -.9, .9) * .5, clamp(hc[2], -.7, .7) * .5);
      if (M.look && M.lookW > .01) {
        const c = Math.cos(M.yaw), s = Math.sin(M.yaw), wx = M.look.x - M.pos.x, wz = M.look.z - M.pos.z, lx = wx * c - wz * s - P[HD * 3], lz = wx * s + wz * c - P[HD * 3 + 2], ly = M.look.y - P[HD * 3 + 1] - .05;
        // where the face points now: the head's rest turn faces +z
        t4[0] = -restQ[HD * 4]; t4[1] = -restQ[HD * 4 + 1]; t4[2] = -restQ[HD * 4 + 2]; t4[3] = restQ[HD * 4 + 3]; qrot(t3, 12, t4, 0, 0, 0, 1); qrot(t3, 12, Q, HD * 4, t3[12], t3[13], t3[14]);
        const yaw0 = Math.atan2(t3[12], t3[14]), pit0 = Math.asin(clamp(t3[13], -1, 1)); let dy = Math.atan2(lx, lz) - yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = Math.atan2(ly, Math.hypot(lx, lz)) - pit0, k = 1 - Math.exp(-dt * 11);
        lookR[0] += (clamp(dy, -.95, .95) * M.lookW - lookR[0]) * k; lookR[1] += (clamp(dp, -.6, .6) * M.lookW - lookR[1]) * k;
      } else { const k = Math.exp(-dt * 8); lookR[0] *= k; lookR[1] *= k; }
      const la = lookR[0], lp = lookR[1], fx = Math.cos(la * .5), fz = -Math.sin(la * .5); // nod about the head's own side axis
      bend(NK, -lp * .4 * fx + clamp(hh[0], -1, 1) * .4 - ps * .35, la * .4 + clamp(hh[1], -1.1, 1.1) * .4, -lp * .4 * fz + clamp(hh[2], -.9, .9) * .4);
      bend(HD, -lp * .6 * fx + clamp(hh[0], -1, 1) * .6 - ps * .35, la * .6 + clamp(hh[1], -1.1, 1.1) * .6, -lp * .6 * fz + clamp(hh[2], -.9, .9) * .6);
      // 4. fists on their marks
      const cy = Math.cos(M.yaw), sy = Math.sin(M.yaw);
      for (const S1 of SIDE) { const r = M.reach[S1.k]; if (r.w > .002) { const wx = r.x - M.pos.x, wz = r.z - M.pos.z; reachTo(S1.ua, S1.la, S1.ha, wx * cy - wz * sy, r.y, wx * sy + wz * cy, r.w); sub(S1.ha); } }
      // 5. feet: planted ones hold their spot, and step when the body has left them behind
      M.stepped = null; M.feetW += (M.feet - M.feetW) * (M.first ? 1 : 1 - Math.exp(-dt * 12));
      for (const S1 of SIDE) {
        const f = FT[S1.k], o = FT[1 - S1.k], i = S1.fo * 3, ax = P[i], ay = P[i + 1], az = P[i + 2], wx = M.pos.x + ax * cy + az * sy, wz = M.pos.z - ax * sy + az * cy;
        f.dx = wx; f.dz = wz; f.dy = ay;
        if (!f.init || M.first) { f.init = true; f.lx = wx; f.lz = wz; f.ox = f.oz = 0; f.st = -1; f.on = true; }
        const err = Math.hypot(wx - f.lx, wz - f.lz), low = ay < ankle * 1.55 + .012;
        if (f.st >= 0) { // in the air on a step of our own
          f.st += dt; const k = clamp(f.st / f.dur, 0, 1), e = smooth(k); f.lx = f.fx + (wx - f.fx) * e; f.lz = f.fz + (wz - f.fz) * e; f.lift = Math.sin(Math.PI * k) * f.h; if (k >= 1) { f.st = -1; f.lift = 0; M.stepped = S1.s; }
        } else if (!low) { f.lift = 0; const k = 1 - Math.exp(-dt * 22); f.lx += (wx - f.lx) * k; f.lz += (wz - f.lz) * k; f.was = true; } // the recording lifts this foot itself
        else { if (f.was) { f.was = false; M.stepped = S1.s; } if (err > (o.st >= 0 ? .17 : .055)) { f.st = 0; f.fx = f.lx; f.fz = f.lz; f.dur = clamp(.2 - err * .2, .12, .2); f.h = clamp(.018 + err * .16, .02, .06); } }
      }
      if (M.feetW > .01) {
        // if a planted foot is out of reach, the hips sink a little rather than the leg stretching
        let need = 0; for (const S1 of SIDE) { const f = FT[S1.k], wx = f.lx - M.pos.x, wz = f.lz - M.pos.z, x = wx * cy - wz * sy, z = wx * sy + wz * cy, h = S1.th * 3, dh = Math.hypot(x - P[h], z - P[h + 2]), yy = Math.sqrt(Math.max(0, (LEG * .995) ** 2 - dh * dh)); need = Math.max(need, P[h + 1] - (Math.max(f.dy, ankle * .9) + f.lift + yy)); }
        const tgt = clamp(need, 0, .12) * M.feetW; f1 += (tgt - f1) * (1 - Math.exp(-dt * 25));
        if (f1 > .0005) { for (let i = 0; i < B; i++) P[i * 3 + 1] -= f1; R2[1] -= f1; }
        for (const S1 of SIDE) { const f = FT[S1.k], wx = f.lx - M.pos.x, wz = f.lz - M.pos.z, i = S1.fo; for (let j = 0; j < 4; j++) t3[12 + j] = Q[i * 4 + j]; const keepQ = [t3[12], t3[13], t3[14], t3[15]];
          reachTo(S1.th, S1.ca, i, wx * cy - wz * sy, Math.max(f.dy, ankle * .9) + f.lift, wx * sy + wz * cy, M.feetW); setWorld(i, keepQ, 0); }
      }
      // 6. write the skeleton
      for (let i = 0; i < B; i++) { qmul(t4, 0, restL, i * 4, out, i * 4); bone[i].quaternion.set(t4[0], t4[1], t4[2], t4[3]); }
      t4[0] = -Q0[0]; t4[1] = -Q0[1]; t4[2] = -Q0[2]; t4[3] = Q0[3]; qrot(t3, 0, t4, 0, R2[0] / S, R2[1] / S, R2[2] / S);
      bone[0].position.set(pelvisT.x + t3[0], pelvisT.y + t3[1], pelvisT.z + t3[2]);
      M.first = false;
    };
    M.P = P; M.Q = Q; M.out = out;
    return M;
  }

  return { parse, createMotor, smooth, clamp };
});
