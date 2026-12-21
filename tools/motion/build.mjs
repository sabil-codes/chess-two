#!/usr/bin/env node
// Builds site/avatars3d/motion.bin, every move the players can make, from recorded motion (see README.md here).
//   node tools/motion/build.mjs <node_modules folder> <cmu folder> <mesh2motion animations folder>
// File: "SQM1", a 32-bit length, that many bytes of JSON (clips, bones), padding to 4, then 16-bit numbers. Each frame is
// 5 numbers for the body's place (x, y, z of the hips and x, z of the path, in units of leg length / 8000) and 3 for each
// bone's turn from rest ("smallest three" packing: two bits say which part was left out).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reader } from './gltf.mjs';
import { cmu, m2m } from './sources.mjs';
import { makeTarget, retarget, BONES } from './retarget.mjs';
import { q } from './bvh.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), SITE = resolve(HERE, '../../site');
const [, , MODS, CMU, M2M] = process.argv;
const read = await reader(resolve(MODS)), spec = JSON.parse(readFileSync(join(HERE, 'clips.json'), 'utf8')).clips;
const T = makeTarget((await read(join(SITE, 'avatars3d/normie_m.glb'))).nodes);
const bvh = n => join(CMU, n, n + '.bvh'), UNIT = 8000 / T.legLen;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// which way a punch goes, seen from above: from between the shoulders to the fist
function punchYaw(name, t, hand, m) {
  const s = cmu(bvh(name), t, t, 60), f = s.frame(0), h = f['hand_' + (m ? (hand === 'l' ? 'r' : 'l') : hand)].p, c = f.neck_01.p;
  const x = (h[0] - c[0]) * (m ? -1 : 1), z = h[2] - c[2]; return Math.atan2(x, z);
}
const meanYaw = a => Math.atan2(a.reduce((s, v) => s + Math.sin(v), 0), a.reduce((s, v) => s + Math.cos(v), 0));
function slerp(a, b, k) { let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } return q.norm(a.map((v, i) => v + (b[i] - v) * k)); }

const out = [], clips = {}; let off = 0;
for (const [name, c] of Object.entries(spec)) {
  const fps = c.hits ? 60 : 30; let src, heading = 0;
  if (c.cmu) {
    const extra = c.loop ? .3 : 0; // a loop's last moments are blended into the moments before its start
    const aims = (c.hits || c.aim || []).map(a => punchYaw(c.cmu, a[0], a[1], c.m)); heading = c.yaw !== undefined ? c.yaw * Math.PI / 180 : meanYaw(aims);
    src = cmu(bvh(c.cmu), c.t[0] - extra, c.t[1], fps); src.pre = Math.round(extra * fps);
  } else src = await m2m(read, M2M, c.m2m, c.t && c.t[0], c.t && c.t[1], fps);
  const R = retarget(T, src, { heading, mirror: !!c.m }), pre = src.pre || 0; let F = R.slice(pre);
  if (pre) F = F.map((f, i) => { // cross-fade the end of the loop with the lead-in to its start
    const j = i - (F.length - 1 - pre); if (j <= 0) return f; const g = R[j], k = j / pre, w = k * k * (3 - 2 * k), loc = {};
    for (const b of BONES) loc[b] = slerp(f.loc[b], g.loc[b], w);
    // the lead-in was somewhere else on the floor: compare the bodies, not the places
    const dx = R[pre].root[0] - F[F.length - 1].root[0], dz = R[pre].root[2] - F[F.length - 1].root[2];
    return { loc, root: [f.root[0] + (g.root[0] - dx - f.root[0]) * w, f.root[1] + (g.root[1] - f.root[1]) * w, f.root[2] + (g.root[2] - dz - f.root[2]) * w] };
  });
  // split the hips' travel into a smooth path (moves the player) and the sway around it (stays in the pose)
  const n = F.length, x0 = F[0].root[0], z0 = F[0].root[2], px = F.map(f => f.root[0] - x0), pz = F.map(f => f.root[2] - z0);
  const lx = c.loop ? px[n - 1] / (n - 1) : 0, lz = c.loop ? pz[n - 1] / (n - 1) : 0, sig = .1 * fps;
  const smooth = (a, l) => a.map((_, i) => { if (c.loop) return l * i; let s = 0, w = 0; for (let j = 0; j < n; j++) { const g = Math.exp(-.5 * ((i - j) / sig) ** 2); s += a[j] * g; w += g; } return s / w; });
  const sx = smooth(px, lx), sz = smooth(pz, lz);
  // a loop's sway is centred, so the player stands on their own spot
  const mx = c.loop ? px.reduce((s, v, i) => s + v - sx[i], 0) / n : 0, mz = c.loop ? pz.reduce((s, v, i) => s + v - sz[i], 0) / n : 0;
  const buf = new Int16Array(n * (5 + BONES.length * 3)); let k = 0; const put = v => { buf[k++] = Math.max(-32767, Math.min(32767, Math.round(v))); };
  F.forEach((f, i) => {
    put((px[i] - sx[i] - mx) * UNIT); put((f.root[1] - T.rest.pelvis.p[1]) * UNIT); put((pz[i] - sz[i] - mz) * UNIT); put(sx[i] * UNIT); put(sz[i] * UNIT);
    for (const b of BONES) { let r = f.loc[b], m = 0; for (let j = 1; j < 4; j++) if (Math.abs(r[j]) > Math.abs(r[m])) m = j; if (r[m] < 0) r = r.map(v => -v);
      const three = [0, 1, 2, 3].filter(j => j !== m).map(j => Math.max(-16383, Math.min(16383, Math.round(r[j] * Math.SQRT2 * 16383))));
      const bits = [m & 1, m >> 1, 0]; three.forEach((v, j) => { buf[k++] = (v << 1) | bits[j]; }); }
  });
  const e = clips[name] = { fps, n, off, from: c.cmu ? 'cmu ' + c.cmu : 'm2m ' + c.m2m };
  if (c.loop) e.loop = 1; if (c.hits) e.hits = c.hits.map(h => [+(h[0] - c.t[0]).toFixed(3), h[1], h[2], h[3]]);
  out.push(buf); off += buf.length;
  if (process.env.LOG) console.log(name, n, 'yaw', (heading * 57.3).toFixed(0), 'path', sx[n-1].toFixed(2), sz[n-1].toFixed(2), 'hipmin', Math.min(...F.map(f => f.root[1])).toFixed(2));
}
let head = Buffer.from(JSON.stringify({ bones: BONES, unit: 1 / 8000, clips })); while ((8 + head.length) % 4) head = Buffer.concat([head, Buffer.from(' ')]);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const file = Buffer.concat([Buffer.from('SQM1'), len, head, ...out.map(b => Buffer.from(b.buffer))]);
writeFileSync(join(SITE, 'avatars3d/motion.bin'), file);
console.log(Object.keys(clips).length, 'moves,', (out.reduce((s, b, i) => s + b.length, 0) / (5 + BONES.length * 3)) | 0, 'frames,', (file.length / 1024).toFixed(0), 'KB');
