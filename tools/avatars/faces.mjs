// (overnight) facial expressions for every player model: morph targets (glTF shape keys) for smile, frown, open
// (talking), blinkL / blinkR and browsUp, written into the body, lashes and brows. The MakeHuman game rig has no face
// bones, so each expression is a soft displacement field around the lips and eyes, computed from the model's own
// geometry: the lips are their own primitive and the eyes their own mesh. gltfpack put each mesh's dequantization into
// its skin's inverse bind matrices, so every mesh is brought into one shared space (joint 0) to build the fields, and the
// deltas go back into each mesh's own quantized units. Rewrites the GLBs in place, keeping their compression.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';   // (run from a folder with @gltf-transform/core, extensions and meshoptimizer installed)
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const BLINK = +(process.env.BLINK || .42);
const NAMES = ['smile', 'frown', 'open', 'browsUp']; // blinks were tried and left out: closing the lids on this mesh tore the inner lid open in renders
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// column-major 4x4: c = M v
const mul = (M, v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]];
// linear inverse for a delta (M = scale x rotation): inverse of the 3x3 part
function inv3(M){
  const a = M[0], b = M[4], c = M[8], d = M[1], e = M[5], f = M[9], g = M[2], h = M[6], i = M[10];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  const r = [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(x => x / det);
  return v => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
}
async function faces(file){
  const doc = await io.read(file), R = doc.getRoot();
  const nodes = R.listNodes().filter(n => n.getMesh() && n.getSkin());
  const find = rx => nodes.find(n => n.getMesh().listPrimitives().some(p => rx.test(p.getMaterial() ? p.getMaterial().getName() : '')));
  const body = find(/Human\.body/), eyesN = find(/high-poly/i);
  if (!body || !eyesN) return { file, skipped: 'no body or eyes' };
  if (body.getMesh().listPrimitives().some(p => p.listTargets().length)) return { file, skipped: 'already has targets' };
  const space = n => { const e = []; n.getSkin().getInverseBindMatrices().getElement(0, e); return e; };
  const pts = (n, rx) => { const M = space(n), out = []; for (const p of n.getMesh().listPrimitives()) if (!rx || rx.test(p.getMaterial().getName())){ const a = p.getAttribute('POSITION'), v = []; for (let i = 0; i < a.getCount(); i++){ a.getElement(i, v); out.push(mul(M, v)); } } return out; };
  const lips = pts(body, /Human\.lips/), eyes = pts(eyesN);
  if (lips.length < 20) return { file, skipped: 'no lips' };
  // the common space is the root joint's: find which axis is up (the eyes are above the lips) and which is forward
  const avg = a => a.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]).map(x => x / a.length);
  const mc = avg(lips), ec = avg(eyes), d = [ec[0] - mc[0], ec[1] - mc[1], ec[2] - mc[2]];
  const UP = [0, 1, 2].reduce((b, k) => Math.abs(d[k]) > Math.abs(d[b]) ? k : b, 0), us = Math.sign(d[UP]);
  const X = 0;   // left/right stays x (both eyes differ in x)
  const FW = [0, 1, 2].find(k => k !== UP && k !== X);
  // forward: the lips stand in front of the head's middle (the eyeball centres)
  const fs = Math.sign(mc[FW] - ec[FW]) || 1;
  const up = v => v[UP] * us, fw = v => v[FW] * fs;
  const xs = lips.map(v => v[X]), w = (Math.max(...xs) - Math.min(...xs)) / 2;          // half mouth width
  const ups = lips.map(up), mouthY = (Math.max(...ups) + Math.min(...ups)) / 2, lipH = Math.max(...ups) - Math.min(...ups);
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2, mf = Math.max(...lips.map(fw));
  // the two eyes, split by side
  const E = [eyes.filter(v => v[X] < mx), eyes.filter(v => v[X] >= mx)].map(a => { const c = avg(a), r = (Math.max(...a.map(v => v[X])) - Math.min(...a.map(v => v[X]))) / 2; return { x: c[X], y: up(c), f: fw(c), r, front: Math.max(...a.map(fw)) }; });
  // a delta in the common space for each expression at point p
  const field = (p, name) => {
    const dx = p[X] - mx, dy = up(p) - mouthY, df = fw(p) - mf, out = [0, 0, 0];
    const put = (ddx, dup, dfw) => { out[X] += ddx; out[UP] += dup * us; out[FW] += dfw * fs; };
    if (name === 'smile' || name === 'frown' || name === 'open'){
      if (df < -w * 1.6) return out;                                   // only the front of the face
      const rx = Math.abs(dx) / (w * 1.75), ry = dy > 0 ? dy / (w * 1.15) : -dy / (w * (name === 'open' ? 2.1 : 1.1));
      const fall = 1 - sstep(.55, 1, Math.hypot(rx, ry)); if (fall <= 0) return out;
      if (name === 'open'){
        // the lower lip and chin drop, the upper lip lifts a touch: a talking mouth
        if (dy < lipH * .05) put(0, -w * .32 * fall * (1 - sstep(.6, 1, Math.abs(dx) / (w * 1.3))), -w * .05 * fall);
        else if (dy < lipH * .9) put(0, w * .04 * fall, 0);
        return out;
      }
      const corner = Math.pow(Math.min(1.25, Math.abs(dx) / w), 1.6), sgn = name === 'smile' ? 1 : -1;
      put(Math.sign(dx) * w * .1 * corner * fall * (sgn > 0 ? 1 : .3), sgn * w * .3 * corner * fall + (sgn > 0 ? w * .06 * fall * sstep(0, w, dy) : 0), -w * .08 * corner * fall);
      return out;
    }
    if (name === 'blinkL' || name === 'blinkR'){
      const e = E[name === 'blinkL' ? 0 : 1], ex = p[X] - e.x, ey = up(p) - e.y, ef = fw(p) - e.f, r = e.r;
      if (Math.abs(ex) > r * 1.3 || ey > r * 1.25 || ey < -r * 1 || ef < -r * .1) return out;
      const hx = 1 - sstep(.7, 1.3, Math.abs(ex) / r);
      let ny = up(p);
      // the upper lid slides down over the eye (its edge travels about two thirds of the eye's radius), less and less
      // toward the brow; the lower lid rises a little. Brows never move with a blink.
      if (ey > 0) ny = up(p) - r * BLINK * hx * (1 - sstep(r * .45, r * 1.25, ey));
      else ny = up(p) + r * .08 * hx * (1 - sstep(r * .35, r * 1, -ey));
      // stay outside the eyeball: at least just past its surface, measured from its centre
      const ry = ny - e.y, need = Math.sqrt(Math.max(0, (r * 1.07) ** 2 - ry * ry - ex * ex));
      const nf = Math.max(fw(p), e.f + need);
      put(0, ny - up(p), (nf - fw(p)) * (Math.abs(ny - up(p)) > 1e-6 ? 1 : 0));
      return out;
    }
    if (name === 'browsUp'){
      let best = 0;
      for (const e of E){ const ex = Math.abs(p[X] - e.x) / (e.r * 2.2), ey = (up(p) - e.y) / e.r; if (ey < .8 || ey > 3.6 || fw(p) < e.f) continue;
        best = Math.max(best, (1 - sstep(.6, 1, ex)) * sstep(.8, 1.6, ey) * (1 - sstep(2.6, 3.6, ey))); }
      put(0, E[0].r * .42 * best, 0); return out;
    }
    return out;
  };
  // write the targets: every primitive of an affected mesh gets all six (empty where nothing moves)
  const buf = R.listBuffers()[0], affected = nodes.filter(n => /Human\.(body|eyelashes|eyebrow)/.test(n.getMesh().listPrimitives().map(p => p.getMaterial().getName()).join(' ')));
  let moved = 0;
  for (const n of affected){
    const M = space(n), back = inv3(M), mesh = n.getMesh();
    for (const p of mesh.listPrimitives()){
      const a = p.getAttribute('POSITION'), cnt = a.getCount(), v = [];
      for (const name of NAMES){
        const arr = new Float32Array(cnt * 3); let any = false;
        const skip = /nipple|fingernail/i.test(p.getMaterial().getName()) || (/^blink/.test(name) && /eyebrow/i.test(p.getMaterial().getName())) || (name === 'browsUp' && /eyelash/i.test(p.getMaterial().getName()));
        if (!skip) for (let i = 0; i < cnt; i++){
          a.getElement(i, v); const dc = field(mul(M, v), name); if (!dc[0] && !dc[1] && !dc[2]) continue;
          const dq = back(dc); arr[3 * i] = dq[0]; arr[3 * i + 1] = dq[1]; arr[3 * i + 2] = dq[2]; any = true; moved++;
        }
        const acc = doc.createAccessor(name).setType('VEC3').setArray(arr).setBuffer(buf);
        p.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', acc));
      }
    }
    mesh.setWeights(NAMES.map(() => 0)); mesh.setExtras(Object.assign({}, mesh.getExtras(), { targetNames: NAMES }));
  }
  await io.write(file, doc);
  return { file: file.split('/').slice(-2).join('/'), mouthHalfWidth: +w.toFixed(4), eyeR: +E[0].r.toFixed(4), moved };
}
for (const f of process.argv.slice(2)) console.log(JSON.stringify(await faces(f)));
