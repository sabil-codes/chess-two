// A small BVH reader: joints with offsets, and world rotations/positions for any frame.
import { readFileSync } from 'node:fs';
export function readBVH(file) {
  const L = readFileSync(file, 'utf8').split(/\r?\n/), J = [], st = []; let i = 0, cur = null, off = 0;
  for (; !/^MOTION/.test(L[i]); i++) {
    const w = L[i].trim().split(/\s+/);
    if (w[0] === 'ROOT' || w[0] === 'JOINT') { cur = { name: w[1], parent: st.length ? st[st.length - 1] : null, ch: [], end: null }; J.push(cur); }
    else if (w[0] === 'End') cur = { name: 'End', parent: st[st.length - 1], endOf: st[st.length - 1], ch: [] };
    else if (w[0] === '{') st.push(cur);
    else if (w[0] === '}') st.pop();
    else if (w[0] === 'OFFSET') { const o = w.slice(1).map(Number); if (cur.endOf) cur.endOf.end = o; else cur.offset = o; }
    else if (w[0] === 'CHANNELS') { cur.ch = w.slice(2); cur.c0 = off; off += cur.ch.length; }
  }
  const n = +L[i + 1].split(':')[1], dt = +L[i + 2].split(':')[1], F = [];
  for (let k = 0; k < n; k++) F.push(Float32Array.from(L[i + 3 + k].trim().split(/\s+/), Number));
  return { joints: J, frames: F, dt };
}
export const q = {
  mul: (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
  inv: a => [-a[0], -a[1], -a[2], a[3]],
  rot: (a, v) => { const [x, y, z, w] = a, tx = 2*(y*v[2]-z*v[1]), ty = 2*(z*v[0]-x*v[2]), tz = 2*(x*v[1]-y*v[0]); return [v[0]+w*tx+y*tz-z*ty, v[1]+w*ty+z*tx-x*tz, v[2]+w*tz+x*ty-y*tx]; },
  axis: (ax, t) => { const s = Math.sin(t / 2); return [ax[0]*s, ax[1]*s, ax[2]*s, Math.cos(t / 2)]; },
  norm: a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); },
  // the shortest turn that takes direction a to direction b
  from: (a, b) => { a = q.norm(a); b = q.norm(b); const d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    if (d < -.99999) return q.axis(Math.abs(a[0]) < .9 ? q.norm([0, -a[2], a[1]]) : q.norm([a[2], 0, -a[0]]), Math.PI);
    return q.norm([a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0], 1 + d]); }
};
const AX = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
// world rotation and position of every joint: { name: {q, p} }
export function pose(b, k) {
  const f = b.frames[k], out = {};
  for (const j of b.joints) {
    let r = [0, 0, 0, 1], t = j.offset.slice();
    j.ch.forEach((c, i) => { const v = f[j.c0 + i]; if (/position/.test(c)) t['XYZ'.indexOf(c[0])] = v; else r = q.mul(r, q.axis(AX[c[0]], v * Math.PI / 180)); });
    const P = j.parent && out[j.parent.name];
    out[j.name] = P ? { q: q.mul(P.q, r), p: q.rot(P.q, t).map((v, i) => v + P.p[i]) } : { q: r, p: t };
  }
  return out;
}
