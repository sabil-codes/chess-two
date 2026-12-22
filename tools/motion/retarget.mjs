// Moves a motion from another skeleton onto the players' own skeleton (site/avatars3d/*.glb, MakeHuman "game engine" rig).
// Directions come from the source; twist comes from anatomy: elbows and knees bend about their own hinge, so sleeves and
// trousers never wring. Feet are put back on the ground. The result is every bone's turn from its own rest pose, which
// is what site/fight3d.js plays, so one clip fits every body.
import { q } from './bvh.mjs';
export const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
  'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], mul = (a, s) => a.map(v => v*s);
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return mul(a, 1/l); };
function basis(x, y) { // quaternion whose local x, y axes point along x, y (made square to y)
  y = nrm(y); x = nrm(sub(x, mul(y, dot(x, y)))); const z = cross(x, y), m = [x, y, z], t = x[0]+y[1]+z[2];
  let w; if (t > 0) { const s = Math.sqrt(t+1)*2; w = [(y[2]-z[1])/s, (z[0]-x[2])/s, (x[1]-y[0])/s, s/4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1+x[0]-y[1]-z[2])*2; w = [s/4, (y[0]+x[1])/s, (z[0]+x[2])/s, (y[2]-z[1])/s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1+y[1]-x[0]-z[2])*2; w = [(y[0]+x[1])/s, s/4, (z[1]+y[2])/s, (z[0]-x[2])/s]; }
  else { const s = Math.sqrt(1+z[2]-x[0]-y[1])*2; w = [(z[0]+x[2])/s, (z[1]+y[2])/s, s/4, (x[1]-y[0])/s]; }
  return q.norm(w);
}
// the target: nodes = [{name, parent, t, r}] in rest pose
export function makeTarget(nodes) {
  const by = {}; nodes.forEach(n => by[n.name] = n);
  const W = {}, w = n => { if (W[n.name]) return W[n.name]; const P = n.parent && by[n.parent] ? w(by[n.parent]) : { q: [0,0,0,1], p: [0,0,0] };
    return W[n.name] = { q: q.mul(P.q, n.r), p: add(P.p, q.rot(P.q, n.t)) }; };
  nodes.forEach(w);
  // each limb bone's own turn on top of a frame made of its direction and its hinge, so the rest pose comes back exactly
  const roll = {};
  for (const s of ['l', 'r']) for (const [a, b, c] of [['upperarm_', 'lowerarm_', 'hand_'], ['thigh_', 'calf_', 'foot_']]) {
    const d1 = nrm(sub(W[b+s].p, W[a+s].p)), d2 = nrm(sub(W[c+s].p, W[b+s].p)), x = a === 'thigh_' ? [1, 0, 0] : cross(d1, d2);
    roll[a+s] = q.mul(q.inv(basis(x, d1)), W[a+s].q); roll[b+s] = q.mul(q.inv(basis(x, d2)), W[b+s].q);
  }
  return { by, rest: W, roll, legLen: len(by.calf_l.t) + len(by.foot_l.t), ankle: W.foot_l.p[1], ball: W.ball_l.p[1] };
}
// src: { rest: {role: {q,p}}, frame(i) -> {role: {q,p}}, n, legLen, ankle }: roles are target bone names (missing ones follow their parent)
export function retarget(T, src, o = {}) {
  const S = T.legLen / src.legLen, out = [], prevX = {}, rest = T.rest, D = {};
  for (const b of BONES) if (src.rest[b]) D[b] = q.mul(q.inv(src.rest[b].q), rest[b].q);
  const M = o.mirror, mq = r => M ? [r[0], -r[1], -r[2], r[3]] : r, mp = p => M ? [-p[0], p[1], p[2]] : p, mn = b => !M ? b : b.endsWith('_l') ? b.slice(0, -1)+'r' : b.endsWith('_r') ? b.slice(0, -1)+'l' : b;
  const H = q.axis([0, 1, 0], -(o.heading || 0));
  for (let i = 0; i < src.n; i++) {
    const F0 = src.frame(i), F = {};
    for (const b in F0) F[mn(b)] = { q: q.mul(H, mq(F0[b].q)), p: q.rot(H, mp(F0[b].p)) };
    const R = {}; if (M) for (const b in src.rest) R[mn(b)] = { q: mq(src.rest[b].q), p: mp(src.rest[b].p) }; else Object.assign(R, src.rest);
    const W = {}, P = {}, put = (b, wq) => { W[b] = wq; const n = T.by[b], pw = b === 'pelvis' ? null : n.parent; if (pw) P[b] = add(P[pw], q.rot(W[pw], n.t)); };
    const map = b => q.mul(q.mul(F[b].q, q.inv(R[b].q)), rest[b].q);
    P.pelvis = [F.pelvis.p[0]*S, rest.pelvis.p[1] + (F.pelvis.p[1] - src.hipRest)*S, F.pelvis.p[2]*S];
    put('pelvis', map('pelvis'));
    for (const b of ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']) put(b, F[b] ? map(b) : q.mul(W[T.by[b].parent], T.by[b].r));
    const limb = (up, lo, end, sgn, hinge0) => {
      const du = nrm(sub(F[lo].p, F[up].p)), df = nrm(sub(F[end].p, F[lo].p));
      let x = mul(cross(du, df), sgn); const bend = len(x), fall = prevX[up] || q.rot(map(up), q.rot(q.inv(rest[up].q), nrm(cross(sub(rest[lo].p, rest[up].p), sub(rest[end].p, rest[lo].p)))));
      const k = Math.min(1, Math.max(0, (bend - .12) / .3)); x = add(mul(nrm(x), k), mul(nrm(sub(fall, mul(du, dot(fall, du)))), 1 - k + 1e-4));
      if (prevX[up] && !o.noSmooth) x = add(mul(nrm(x), .55), mul(prevX[up], .45)); x = nrm(sub(x, mul(du, dot(x, du)))); prevX[up] = x;
      return { up: q.mul(basis(x, du), T.roll[up]), lo: q.mul(basis(x, df), T.roll[lo]) };
    };
    for (const s of ['l', 'r']) {
      const sg = s === 'l' ? 1 : -1, cl = 'clavicle_'+s;
      if (F[cl] && !src.noClavicle) put(cl, map(cl));
      else { // no collar bone in the source: it follows the arm, up with a raised arm and forward with a reach
        const n = T.by[cl], sp = W.spine_03, base = q.mul(sp, n.r), loc = q.rot(q.inv(q.mul(sp, q.inv(rest.spine_03.q))), nrm(sub(F['hand_'+s].p, F['upperarm_'+s].p)));
        const e = len(sub(F['hand_'+s].p, F['upperarm_'+s].p)) / src.armLen;
        const up = Math.max(0, loc[1] + .1) * .45, fw = Math.max(0, loc[2]) * Math.max(0, e - .45) * .75;
        const turn = q.mul(q.axis([0, 1, 0], -sg * fw), q.axis([0, 0, 1], sg * up)), sq = q.mul(sp, q.inv(rest.spine_03.q));
        put(cl, q.mul(q.mul(q.mul(sq, turn), q.inv(sq)), base));
      }
      const A = limb('upperarm_'+s, 'lowerarm_'+s, 'hand_'+s, 1);
      put('upperarm_'+s, A.up); put('lowerarm_'+s, A.lo);
      put('hand_'+s, src.hands && F['hand_'+s] ? map('hand_'+s) : q.mul(A.lo, T.by['hand_'+s].r));
    }
    for (const s of ['l', 'r']) { // legs: the ankle goes where the source's ankle is, the knee bends the way the source's does
      const hip = add(P.pelvis, q.rot(W.pelvis, T.by['thigh_'+s].t)), a0 = F['foot_'+s].p;
      let tgt = [a0[0]*S, T.ankle + (a0[1] - src.ankle)*S, a0[2]*S]; tgt[1] = Math.max(T.ankle * .92, tgt[1]);
      const L1 = len(T.by['calf_'+s].t), L2 = len(T.by['foot_'+s].t); let d = sub(tgt, hip), dl = Math.min(len(d), (L1 + L2) * .9985); d = nrm(d);
      const kn = nrm(sub(F['calf_'+s].p, F['thigh_'+s].p)), ft = nrm(sub(F['foot_'+s].p, F['calf_'+s].p));
      let x = cross(kn, ft); const k = Math.min(1, Math.max(0, (len(x) - .1) / .25)), pf = q.rot(W.pelvis, q.rot(q.inv(rest.pelvis.q), [1, 0, 0]));
      const key = 'thigh_'+s; x = add(mul(nrm(x), k), mul(prevX[key] || pf, 1 - k + 1e-4)); if (prevX[key]) x = add(mul(nrm(x), .6), mul(prevX[key], .4)); x = nrm(sub(x, mul(d, dot(x, d)))); prevX[key] = x;
      const ca = Math.min(1, Math.max(-1, (L1*L1 + dl*dl - L2*L2) / (2*L1*dl))), a = Math.acos(ca), du = q.rot(q.axis(x, -a), d), knee = add(hip, mul(du, L1)), df = nrm(sub(add(hip, mul(d, dl)), knee));
      put('thigh_'+s, q.mul(basis(x, du), T.roll['thigh_'+s])); put('calf_'+s, q.mul(basis(x, df), T.roll['calf_'+s]));
      put('foot_'+s, map('foot_'+s)); put('ball_'+s, F['ball_'+s] ? map('ball_'+s) : q.mul(W['foot_'+s], T.by['ball_'+s].r));
    }
    // turn each world rotation into the bone's own turn from rest
    const loc = {}; for (const b of BONES) { const n = T.by[b], p = b === 'pelvis' ? rest[n.parent].q : W[n.parent]; loc[b] = q.norm(q.mul(q.inv(n.r), q.mul(q.inv(p), W[b]))); }
    out.push({ loc, root: [P.pelvis[0], P.pelvis[1], P.pelvis[2]], P, W });
  }
  return out;
}
