// Readers for the two motion sources: CMU motion capture (BVH) and Mesh2Motion's CC0 clips (glTF).
import { readBVH, pose, q } from './bvh.mjs';
const CMU = { pelvis: 'Hips', spine_01: 'LowerBack', spine_02: 'Spine', spine_03: 'Spine1', neck_01: 'Neck1', head: 'Head',
  upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand',
  thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase', thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase' };
const len = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const measure = r => ({ legLen: len(r.thigh_l.p, r.calf_l.p) + len(r.calf_l.p, r.foot_l.p), armLen: len(r.upperarm_l.p, r.lowerarm_l.p) + len(r.lowerarm_l.p, r.hand_l.p) });
const cacheB = {};
export function cmu(file, t0, t1, fps) {
  const b = cacheB[file] || (cacheB[file] = readBVH(file)), pick = p => { const o = {}; for (const k in CMU) o[k] = p[CMU[k]]; return o; };
  const rest = pick(pose(b, 0)), m = measure(rest);
  // where this actor's floor is: the lowest the ankles get in the whole take
  if (b.floor === undefined) { let lo = []; for (let k = 1; k < b.frames.length; k += 12) { const p = pose(b, k); lo.push(Math.min(p.LeftFoot.p[1], p.RightFoot.p[1])); } lo.sort((a, c) => a - c); b.floor = lo[Math.floor(lo.length * .1)]; }
  const n = Math.round((t1 - t0) * fps) + 1;
  // hip height when standing straight: ankle plus leg plus the hip joint's drop below the pelvis
  const hipRest = b.floor + m.legLen * .995 + (rest.pelvis.p[1] - rest.thigh_l.p[1]);
  return { rest, n, ...m, ankle: b.floor, hipRest, noClavicle: true, hands: false,
    frame: i => pick(pose(b, Math.min(b.frames.length - 1, 1 + Math.round((t0 + i / fps) / b.dt)))) };
}
export async function m2m(read, dir, name, t0, t1, fps) {
  const R = await read(dir + '/rest-pose.glb'), A = await read(dir + '/' + name + '.glb');
  const world = (nodes, t) => { const W = {}, by = {}; nodes.forEach(n => by[n.name] = n); const f = n => { if (W[n.name]) return W[n.name]; const P = n.parent ? f(by[n.parent]) : { q: [0,0,0,1], p: [0,0,0] };
    const r = n.R ? n.R(t) : n.r, tr = n.T ? n.T(t) : n.t; return W[n.name] = { q: q.mul(P.q, r), p: q.rot(P.q, tr).map((v, i) => v + P.p[i]) }; }; nodes.forEach(f); return W; };
  const rest = world(R.nodes, 0), m = measure(rest), end = t1 || A.dur, n = Math.round((end - (t0 || 0)) * fps) + 1;
  return { rest, n, ...m, ankle: rest.foot_l.p[1], hipRest: rest.pelvis.p[1], hands: true, dur: A.dur, frame: i => world(A.nodes, Math.min(A.dur, (t0 || 0) + i / fps)) };
}
