// Reads a glTF skeleton and its animation as plain functions of time.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { q } from './bvh.mjs';
export async function reader(from) { // from: a folder with @gltf-transform/core, @gltf-transform/extensions and meshoptimizer installed
  const req = createRequire(join(from, 'x.js')), { NodeIO } = req('@gltf-transform/core'), { ALL_EXTENSIONS } = req('@gltf-transform/extensions'), { MeshoptDecoder } = req('meshoptimizer');
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), cache = {};
  return async file => {
    if (cache[file]) return cache[file];
    const r = (await io.read(file)).getRoot(), nodes = r.listNodes().map(n => ({ name: n.getName(), parent: n.getParentNode() ? n.getParentNode().getName() : null, t: n.getTranslation(), r: n.getRotation() }));
    const by = {}; nodes.forEach(n => by[n.name] = n); let dur = 0;
    for (const a of r.listAnimations()) for (const c of a.listChannels()) {
      const n = by[c.getTargetNode().getName()], s = c.getSampler(), ti = s.getInput(), v = s.getOutput(), N = ti.getCount(), T = [], V = [];
      for (let i = 0; i < N; i++) { T.push(ti.getScalar(i)); V.push(v.getElement(i, [])); } dur = Math.max(dur, T[N - 1]);
      const rotk = c.getTargetPath() === 'rotation'; if (c.getTargetPath() === 'scale') continue;
      const at = t => { let i = 0; while (i < N - 1 && T[i + 1] < t) i++; const j = Math.min(N - 1, i + 1), k = T[j] > T[i] ? Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i]))) : 0, a0 = V[i]; let b0 = V[j];
        if (rotk && a0[0]*b0[0]+a0[1]*b0[1]+a0[2]*b0[2]+a0[3]*b0[3] < 0) b0 = b0.map(x => -x); const o = a0.map((x, m) => x + (b0[m] - x) * k); return rotk ? q.norm(o) : o; };
      if (rotk) n.R = at; else n.T = at;
    }
    return cache[file] = { nodes, dur };
  };
}
