// site/deep-fried/hands.js: the players' own hands. They reach in from off the board, pinch a piece by the head, carry it,
// slap it down, drum while they think, and hold whatever the loadout gave them.
// The hands are the real ones of the site's MakeHuman (CC0) models, cut off at the wrist, smoothed once more and lit as
// skin: pores, creases, veins, tendons and nails are worked out in the shader from where a point sits on the hand at rest.
// Sleeves, watches and weapons are drawn in code. Only watches the game. window.DFHands
//
//   create(ctx, world) -> { on(ev), update(dt), ready, setAimAt(side, x, y), pose(side, name), root }
;(function (root) {
  'use strict';
  const LEN = 1.9;                                   // how long a hand is, in squares (a king is 1.75 tall)
  const FN = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, damp = (k, dt) => 1 - Math.exp(-k * dt);
  const HEAD = { p: [1.02, .2], n: [1.2, .22], b: [1.38, .17], r: [1.12, .3], q: [1.55, .22], k: [1.6, .17] }; // where a piece is pinched: height, half width
  const V = root.C2V || (u => u);
  const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = V(u); s.onload = ok; s.onerror = no; document.head.appendChild(s); });

  // ================= the hand's mesh =================
  // Takes the right hand and wrist out of a loaded model and puts it in its own frame: the wrist at 0, +y to the
  // middle knuckle, +z out of the palm, +x to the thumb. Bones there have no turn at rest, so poses are simple angles.
  function cut(T, gltf) {
    const B = {}; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isBone) B[o.name] = o; });
    const at = n => new T.Vector3().setFromMatrixPosition(B[n].matrixWorld), wrist = at('hand_r'), y = at('middle_01_r').sub(wrist).normalize();
    const across = at('index_01_r').sub(at('pinky_01_r')), z = new T.Vector3().crossVectors(across, y).normalize(), x = new T.Vector3().crossVectors(y, z);
    const M = new T.Matrix4().makeBasis(x, y, z).setPosition(wrist).invert();
    const names = ['hand_r', 'lowerarm_r']; for (const f of FN) for (let k = 1; k < 4; k++) names.push(f + '_0' + k + '_r');
    const id = {}; names.forEach((n, i) => { id[n] = i; }); id.upperarm_r = 1;
    // corners of every triangle that belongs to the hand or to the first part of the forearm
    const P = [], U = [], W = [], tri = [], nail = [], weld = new Map(), v = new T.Vector3(); let map = null;
    gltf.scene.traverse(o => {
      if (!o.isSkinnedMesh || !/body|nail/i.test(o.material.name)) return; const g = o.geometry, sk = o.skeleton, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, uv = g.attributes.uv, ix = g.index, isN = /nail/i.test(o.material.name), slot = {};
      sk.update(); if (!isN || !map) map = o.material.map || map;
      const get = i => { if (slot[i] !== undefined) return slot[i]; const w = {}; let s = 0; for (let k = 0; k < 4; k++) { const b = id[sk.bones[si.getComponent(i, k)].name], q = sw.getComponent(i, k); if (q > 0 && b !== undefined) { w[b] = (w[b] || 0) + q; s += q; } }
        if (s < .5) return slot[i] = -1; v.fromBufferAttribute(g.attributes.position, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(M); if (v.y < -.1) return slot[i] = -1;
        const key = Math.round(v.x * 2e4) + ',' + Math.round(v.y * 2e4) + ',' + Math.round(v.z * 2e4); let p = weld.get(key); if (p === undefined) { p = P.length; weld.set(key, p); P.push([v.x, v.y, v.z]); for (const b in w) w[b] /= s; W.push(w); }
        U.push([uv.getX(i), uv.getY(i)]); return slot[i] = [p, U.length - 1]; };
      for (let i = 0; i < ix.count; i += 3) { const a = get(ix.getX(i)), b = get(ix.getX(i + 1)), c = get(ix.getX(i + 2)); if (a === -1 || b === -1 || c === -1) continue; if (a[0] === b[0] || b[0] === c[0] || a[0] === c[0]) continue; tri.push([a, b, c]); nail.push(isN ? 1 : 0); }
    });
    const J = names.map(n => at(n).applyMatrix4(M)); let top = 0; for (const p of P) top = Math.max(top, p[1]); const S = LEN / top;
    for (const p of P) for (let k = 0; k < 3; k++) p[k] *= S; for (const j of J) j.multiplyScalar(S);
    return { P, U, W, tri, nail, J, map };
  }

  // one round of Loop subdivision, keeping seams in the picture where they are
  function loop(m) {
    const { P, U, W, tri, nail } = m, E = new Map(), n0 = P.length, near = P.map(() => new Set()), rim = P.map(() => []);
    const key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a;
    for (const t of tri) for (let i = 0; i < 3; i++) { const a = t[i][0], b = t[(i + 1) % 3][0], c = t[(i + 2) % 3][0], k = key(a, b); near[a].add(b); near[b].add(a); const e = E.get(k); if (e) e.o.push(c); else E.set(k, { a, b, o: [c] }); }
    const NP = [], NW = []; for (const e of E.values()) if (e.o.length !== 2) { rim[e.a].push(e.b); rim[e.b].push(e.a); }
    for (let i = 0; i < n0; i++) { const p = P[i], q = [0, 0, 0]; if (rim[i].length === 2) { for (const j of rim[i]) for (let k = 0; k < 3; k++) q[k] += P[j][k] * .125; for (let k = 0; k < 3; k++) q[k] += p[k] * .75; } else if (rim[i].length) { q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; }
      else { const n = near[i].size, c = .375 + .25 * Math.cos(6.28318 / n), b = (.625 - c * c) / n; for (const j of near[i]) for (let k = 0; k < 3; k++) q[k] += P[j][k] * b; for (let k = 0; k < 3; k++) q[k] += p[k] * (1 - n * b); } NP.push(q); NW.push(W[i]); }
    for (const e of E.values()) { const a = P[e.a], b = P[e.b], q = [0, 0, 0]; for (let k = 0; k < 3; k++) q[k] = e.o.length === 2 ? (a[k] + b[k]) * .375 + (P[e.o[0]][k] + P[e.o[1]][k]) * .125 : (a[k] + b[k]) / 2;
      const w = {}; for (const s of [W[e.a], W[e.b]]) for (const j in s) w[j] = (w[j] || 0) + s[j] / 2; e.i = NP.length; NP.push(q); NW.push(w); }
    const NU = U.slice(), uvs = new Map(), mid = (a, b) => { const k = key(a[1], b[1]); let u = uvs.get(k); if (u === undefined) { u = NU.length; uvs.set(k, u); NU.push([(U[a[1]][0] + U[b[1]][0]) / 2, (U[a[1]][1] + U[b[1]][1]) / 2]); } return [E.get(key(a[0], b[0])).i, u]; };
    const NT = [], NN = []; tri.forEach((t, i) => { const [a, b, c] = t, d = mid(a, b), e = mid(b, c), f = mid(c, a); NT.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]); NN.push(nail[i], nail[i], nail[i], nail[i]); });
    return Object.assign({}, m, { P: NP, U: NU, W: NW, tri: NT, nail: NN });
  }

  function handGeometry(T, m) {
    const { P, U, W, tri, nail, J } = m, N = P.map(() => [0, 0, 0]);
    for (const t of tri) { const [a, b, c] = t.map(x => P[x[0]]), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const x of t) for (let k = 0; k < 3; k++) N[x[0]][k] += n[k]; }
    for (const n of N) { const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
    // where each point is on its finger: joints passed (0 at the knuckle, 3 at the tip) and how much it is a finger at all
    const tips = FN.map((f, i) => { const b = 2 + i * 3 + 2, d = J[b].clone().sub(J[b - 1]).normalize(); let best = 0; P.forEach((p, k) => { if ((W[k][b] || 0) > .5) best = Math.max(best, (p[0] - J[b].x) * d.x + (p[1] - J[b].y) * d.y + (p[2] - J[b].z) * d.z); }); return J[b].clone().addScaledVector(d, best); });
    const F = P.map((p, k) => { let f = -1, w = 0, tot = 0; for (let i = 0; i < 5; i++) { let s = 0; for (let j = 0; j < 3; j++) s += W[k][2 + i * 3 + j] || 0; tot += s; if (s > w) { w = s; f = i; } }
      if (f < 0) return [-1, 0, 9]; const c = [J[2 + f * 3], J[3 + f * 3], J[4 + f * 3], tips[f]]; let s = 0, best = 1e9; for (let j = 0; j < 3; j++) { const a = c[j], dx = c[j + 1].x - a.x, dy = c[j + 1].y - a.y, dz = c[j + 1].z - a.z, l2 = dx * dx + dy * dy + dz * dz; let t = ((p[0] - a.x) * dx + (p[1] - a.y) * dy + (p[2] - a.z) * dz) / l2; const tc = clamp(t, 0, 1), d = Math.hypot(p[0] - a.x - dx * tc, p[1] - a.y - dy * tc, p[2] - a.z - dz * tc); if (d < best) { best = d; s = j + (j === 0 ? Math.min(t, 1) : j === 2 ? Math.max(t, 0) : tc); } } return [s, tot, f]; });
    const pos = [], nor = [], uv = [], rest = [], fin = [], si = [], sw = [], ix = [], seen = new Map();
    tri.forEach((t, i) => { for (const [p, u] of t) { const k = p + '_' + u + '_' + nail[i]; let j = seen.get(k); if (j === undefined) { j = pos.length / 3; seen.set(k, j); pos.push(...P[p]); nor.push(...N[p]); uv.push(...U[u]); rest.push(...P[p]); fin.push(F[p][0], F[p][1], F[p][2], nail[i]);
      const w = Object.entries(W[p]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); for (let q = 0; q < 4; q++) { si.push(w[q] ? +w[q][0] : 0); sw.push(w[q] ? w[q][1] / s : 0); } } ix.push(j); } });
    const g = new T.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); A('position', pos, 3); A('normal', nor, 3); A('uv', uv, 2); A('aRest', rest, 3); A('aFin', fin, 4); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); A('skinWeight', sw, 4); g.setIndex(ix); g.boundingSphere = new T.Sphere(new T.Vector3(), 50);
    return { g, tips, tri: ix.length / 3 };
  }

  // ================= skin =================
  const SKIN = `
    varying vec3 vR; varying vec3 vRN; varying vec4 vF; uniform vec3 uK[5]; uniform vec3 uTint; uniform float uAge;
    vec3 gR; vec4 gF; float gB; // the point being looked at: its place on the hand at rest, on its finger, and how much it is the back of the hand
    float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
    float smin(float a, float b){ float h = clamp(.5 + .5 * (b - a) / .02, 0., 1.); return mix(b, a, h) - .02 * h * (1. - h); }
    float bell(float d, float w){ d /= w; return exp(-d * d); }
    float vein(){ vec2 p = gR.xy + (vec2(vn(gR * 6.), vn(gR * 6. + 9.)) - .5) * .11; float d = seg(p, vec2(-.02, -.35), vec2(-.05, .26)); d = smin(d, seg(p, vec2(-.05, .26), vec2(.12, .78))); d = smin(d, seg(p, vec2(-.05, .26), vec2(-.15, .56))); d = smin(d, seg(p, vec2(-.15, .56), vec2(-.1, .84)));
      d = smin(d, seg(p, vec2(-.02, -.12), vec2(-.23, .3))); d = smin(d, seg(p, vec2(-.23, .3), vec2(-.29, .7))); return bell(d, .021) * gB * (1. - smoothstep(.05, .5, gF.y)) * (.35 + .65 * vn(gR * 4. + 2.)); }
    float tendon(){ float r = 0.; for (int i = 1; i < 5; i++) r = max(r, bell(seg(gR.xy, vec2(uK[i].x * .22, .05), uK[i].xy - vec2(0., .03)), .042) * smoothstep(.2, .75, gR.y)); return r * gB * (1. - smoothstep(.1, .6, gF.y)); }
    float palmline(){ vec2 p = gR.xy + (vn(gR * 7.) - .5) * .06; float d = seg(p, vec2(.33, .60), vec2(.15, .50)); d = min(d, seg(p, vec2(.15, .50), vec2(.07, .16))); d = min(d, seg(p, vec2(.31, .63), vec2(-.05, .56))); d = min(d, seg(p, vec2(-.05, .56), vec2(-.28, .40))); d = min(d, seg(p, vec2(-.34, .66), vec2(.02, .80))); return bell(d, .012) * (1. - gB) * (1. - smoothstep(.1, .3, gF.y)); }
    // wrinkles over the finger joints: loose skin in many small folds on the back, one or two sharp ones inside
    float crease(out float red){ float r = 0.; red = 0.; bool th = gF.z < .5; float up = gB;
      for (int i = th ? 2 : 1; i < 3; i++){ float ds = (gF.x - float(i)) * (th ? .4 : .34), sp = i == 1 ? .075 : .042, g = bell(ds, sp), w = (vn(gR * 13.) - .5) * 5. + (vn(gR * 34.) - .5) * 2.;
        float f = .5 + .5 * sin(ds * (i == 1 ? 120. : 150.) + w); r += g * up * f * f * (.4 + .9 * vn(gR * 21. + 3.)); red += g * up; r += (bell(ds + .008 + w * .0009, .009) + .5 * bell(ds - .02 + w * .0012, .007)) * (1. - up) * (.25 + .5 * vn(gR * 18.)); }
      if (!th) r += .8 * bell((gF.x - .42) * .42, .01) * (1. - up); return r * smoothstep(.35, .6, gF.y); }
    float skinH(float px){ float red, fine = clamp(1.25 - px * 60., 0., 1.), mid = clamp(1.4 - px * 14., 0., 1.); vec3 q = gR;
      float h = .0026 * vn(q * 15.) * mid;
      if (fine > 0.) { float a = abs(vn(vec3(q.x * 120., q.y * 60., q.z * 84.) + q.y * 26.) - .5), b = abs(vn(vec3(q.x * 60., q.y * 120., q.z * 84.) + 20. - q.x * 26.) - .5); h += fine * (-.00065 * (1. - smoothstep(0., .26, a)) - .00065 * (1. - smoothstep(0., .26, b)) + .0005 * vn(q * 130.)); }
      h -= .0062 * crease(red) * mid; h += .0125 * vein() * uAge; h += .0165 * tendon(); h -= .0065 * palmline() * mid;
      h += .0005 * sin(length(vec2(q.z * 3. + q.x, fract(gF.x) - .5) * vec2(1., .45)) * 330. + vn(q * 12.) * 5.) * smoothstep(2.15, 2.4, gF.x) * (1. - gB) * fine * step(.5, gF.y); // fingerprints
      return mix(h, 0., gF.w); }
    // the slope of that height, taken one pixel to the right and one up (smoother than dFdx of the height itself)
    vec3 bump(vec3 pos, vec3 n, float px){ vec3 R = vR, rx = dFdx(vR), ry = dFdy(vR); vec4 F = vF, fx = dFdx(vF), fy = dFdy(vF); if (abs(fx.x) + abs(fy.x) > .3) { fx = vec4(0.); fy = vec4(0.); }
      float h0 = skinH(px); gR = R + rx; gF = vec4(F.xy + fx.xy, F.zw); float hx = skinH(px) - h0; gR = R + ry; gF = vec4(F.xy + fy.xy, F.zw); float hy = skinH(px) - h0; gR = R; gF = F;
      vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * (gl_FrontFacing ? 1. : -1.); vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * n - g); }`;

  function skinMaterial(T, map, look, joints) {
    const m = new T.MeshStandardMaterial({ map, roughness: .5, metalness: 0, envMapIntensity: .8 });
    m.onBeforeCompile = sh => {
      sh.uniforms.uK = { value: [2, 5, 8, 11, 14].map(i => joints[i]) }; sh.uniforms.uTint = { value: new T.Vector3(...look.tint) }; sh.uniforms.uAge = { value: look.age };
      sh.vertexShader = 'attribute vec3 aRest; attribute vec4 aFin; varying vec3 vR; varying vec3 vRN; varying vec4 vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aRest; vRN = normal; vF = aFin;');
      let f = sh.fragmentShader, C = T.ShaderChunk;
      f = f.replace('#include <common>', '#include <common>\n' + SKIN);
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        gR = vR; gF = vF; gB = smoothstep(-.15, .5, -vRN.z); float px = length(fwidth(vR)), red; float cr = crease(red), bk = gB, nl = vF.w; vec3 base = diffuseColor.rgb; float lum = dot(base, vec3(.3, .55, .15));
        base = mix(vec3(lum), base, .82) * uTint;
        float tipR = smoothstep(2.2, 3., vF.x) * step(.5, vF.y), kn = 0.; for (int i = 1; i < 5; i++) kn = max(kn, 1. - smoothstep(.02, .16, length(vR - uK[i] - vec3(0., 0., -.1))));
        base *= mix(vec3(1.), vec3(1.05, .80, .76), clamp((red * .55 + kn * .5 + tipR * .45) * (.6 + .4 * vn(vR * 11.)), 0., 1.));      // blood near the surface at knuckles and tips
        base *= mix(vec3(1.), vec3(1.09, .92, .87), (1. - bk) * .75);                                                                   // the palm is pinker
        base *= mix(vec3(1.), vec3(.80, .92, .98), vein() * .7 * uAge);                                                               // veins
        base *= vec3(1.) - vec3(.13, .19, .20) * clamp(cr, 0., 1.) - vec3(.07, .12, .12) * palmline();
        base *= .90 + .20 * vn(vR * 6.) ; base *= .95 + .1 * vn(vR * 40.);
        base = mix(base, base * vec3(.72, .5, .4), smoothstep(.74, .80, vn(vR * 23. + 4.)) * .14 * bk * uAge);                          // a freckle here and there
        if (nl > .01) { float t = clamp((vF.x - 2.35) / .7, 0., 1.); vec3 nb = mix(vec3(.80, .50, .45), vec3(.86, .60, .54), t) * uTint; nb = mix(nb, vec3(.90, .80, .74), smoothstep(.80, .90, t)); nb = mix(nb, vec3(.90, .72, .68), (1. - smoothstep(.02, .22, t)) * .6); base = mix(base, nb * nb * 1.05, nl); }
        diffuseColor.rgb = base;`);
      f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.50 + .16 * vn(vR * 30.) - .10 * tipR - .05 * kn + .12 * clamp(cr, 0., 1.), .22, nl);`);
      f = f.replace('#include <normal_fragment_maps>', 'normal = bump(-vViewPosition, normal, px);');
      // light bleeds past the edge of a shadow, reddest furthest
      f = f.replace('#include <lights_physical_pars_fragment>', C.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',
        'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;\n vec3 softW = vec3(.42, .16, .10); irradiance = pow(saturate((vec3(dot(geometryNormal, directLight.direction)) + softW) / (1. + softW)), vec3(1.3)) * directLight.color;'));
      f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float rim = 1. - saturate(dot(normalize(geometryNormal), geometryViewDir)); reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .42, .3) * rim * rim * rim * .10 * (.4 + reflectedLight.directDiffuse); }`);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'df-skin'; return m;
  }

  // ================= bones and poses =================
  // A pose is plain numbers: for each finger [bend at the knuckle, sideways, bend 2, bend 3], in radians; the thumb's
  // first joint turns three ways, so it has [x, y, z, bend 2, bend 3].
  const POSE = {
    open: [[-.1, .1, .1, .1, .1], [.1, .1, .15, .1], [.08, 0, .15, .1], [.1, -.06, .18, .1], [.12, -.16, .2, .12]],
    relax: [[.05, .25, -.05, .25, .3], [.35, .03, .4, .22], [.45, 0, .5, .28], [.52, -.03, .55, .3], [.55, -.08, .55, .3]],
    rest: [[-.1, .1, .05, .1, .15], [.12, .12, .42, .25], [.12, .02, .45, .28], [.14, -.08, .45, .28], [.16, -.2, .42, .26]],
    flat: [[-.05, .0, .2, .05, .05], [-.05, .05, .03, .02], [-.05, 0, .03, .02], [-.05, -.03, .03, .02], [-.05, -.08, .03, .02]],
    gun: [[.45, .95, -.35, .5, .5], [.5, .12, .75, .35], [1.1, 0, 1.35, .75], [1.15, -.03, 1.35, .75], [1.2, -.06, 1.3, .75]],
    up: [[-.15, -.1, -.5, -.25, -.35], [1.35, 0, 1.6, .95], [1.4, 0, 1.6, .95], [1.42, 0, 1.6, .95], [1.42, 0, 1.55, .95]],
  };
  const mixPose = (a, b, k) => a.map((f, i) => f.map((v, j) => v + (b[i][j] - v) * k));

  function rigInfo(T, m, tips) { // the axes every joint turns about, in the hand's own frame
    const J = m.J, X = new T.Vector3(), o = []; for (let f = 0; f < 5; f++) { const j = [J[2 + f * 3], J[3 + f * 3], J[4 + f * 3], tips[f]], d = tips[f].clone().sub(j[f ? 0 : 1]).normalize(), h = f ? X.clone().set(d.y, -d.x, 0).normalize() : new T.Vector3().crossVectors(d, new T.Vector3(-.75, -.1, .6)).normalize();
      const dl = tips[f].clone().sub(j[2]), pn = new T.Vector3().crossVectors(h, dl).normalize(); o.push({ j, d, h, pad: dl.multiplyScalar(.62).addScaledVector(pn, .07), pn }); } return o;
  }
  const AX = {};
  function jointQ(T, info, f, k, v, q) { // the turn of finger f's joint k
    if (!AX.q) { AX.q = new T.Quaternion(); AX.z = new T.Vector3(0, 0, 1); AX.e = new T.Euler(); }
    if (!f && !k) return q.setFromEuler(AX.e.set(v[0], v[1], v[2])); if (!f) return q.setFromAxisAngle(info.h, v[2 + k]);
    q.setFromAxisAngle(info.h, k === 0 ? v[0] : v[1 + k]); if (!k) q.premultiply(AX.q.setFromAxisAngle(AX.z, -v[1])); return q;
  }
  // Finds the bends that bring thumb, index and middle finger onto a round thing of radius r, and where the wrist has to
  // be for it. to: three points on it, in the hand's turned frame, from its middle.
  function solve(T, info, to, start) {
    const P = start.map(f => f.slice()), off = [.12, 1.35, .75], Q = [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], p = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion();
    const pad = f => { const I = info[f]; p.copy(I.pad); n.copy(I.pn); for (let k = 2; k >= 0; k--) { jointQ(T, I, f, k, P[f], Q[k]); p.applyQuaternion(Q[k]); n.applyQuaternion(Q[k]); if (k) p.add(AX.t.copy(I.j[k]).sub(I.j[k - 1])); } p.add(I.j[0]); };
    AX.t = AX.t || new T.Vector3();
    const cost = () => { let c = 0; for (let i = 0; i < 3; i++) { pad(i); const t = to[i]; c += (p.x - off[0] - t.x) ** 2 + (p.y - off[1] - t.y) ** 2 + (p.z - off[2] - t.z) ** 2; const l = t.length(); c += .02 * (1 + (n.x * t.x + n.y * t.y + n.z * t.z) / l); }
      for (let f = 0; f < 3; f++) P[f].forEach((v, j) => { c += .0016 * (v - start[f][j]) ** 2; const lo = f ? (j === 1 ? -.3 : j > 1 ? .15 : -.1) : (j < 3 ? -1 : -.2), hi = f ? (j === 1 ? .3 : 1.5) : (j < 3 ? 1.2 : 1.1); if (v < lo) c += (lo - v) ** 2; if (v > hi) c += (v - hi) ** 2; }); return c; };
    let best = cost(); for (let st = .3; st > .002; st *= .72) for (let it = 0; it < 6; it++) { let moved = false; for (const [a, i, k] of [[off, 0, .4], [off, 1, .4], [off, 2, .4]].concat(...[0, 1, 2].map(f => P[f].map((_, j) => [P[f], j, 1])))) for (const s of [st, -st]) { a[i] += s * k; const c = cost(); if (c < best) { best = c; moved = true; break; } a[i] -= s * k; } if (!moved) break; }
    P[3] = [P[2][0] * .8 + .25, -.05, P[2][2] * .7 + .35, .35]; P[4] = [P[2][0] * .6 + .25, -.12, P[2][2] * .6 + .35, .3];
    return { pose: P, off: new T.Vector3(...off), err: best };
  }

  // ================= sleeves =================
  // A tube of cloth from the wrist round the elbow to a shoulder off the board, however far that is. Made again each frame.
  const RN = 40, RS = 26;
  function sleeve(T, look) {
    const n = (RN + 1) * (RS + 1), g = new T.BufferGeometry(), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), U = new Float32Array(n * 2), ix = [];
    for (let i = 0; i <= RN; i++) for (let j = 0; j <= RS; j++) { const k = i * (RS + 1) + j; U[k * 2] = j / RS; U[k * 2 + 1] = i / RN; if (i < RN && j < RS) ix.push(k, k + RS + 1, k + 1, k + 1, k + RS + 1, k + RS + 2); }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(ix); g.boundingSphere = new T.Sphere(new T.Vector3(), 90);
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .92, side: T.DoubleSide, envMapIntensity: .5 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec2 vS; varying vec3 vP0;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = uv;');
      sh.fragmentShader = 'varying vec2 vS;\n' + sh.fragmentShader.replace('#include <map_fragment>', `float across = vS.x * 6.28318, along = vS.y, ht = 0., w1 = fwidth(along);\n${look.cloth}\n`)
        .replace('#include <normal_fragment_maps>', `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(ht) * r1 + dFdy(ht) * r2) * (gl_FrontFacing ? 1. : -1.)); }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float f = 1. - saturate(dot(normalize(geometryNormal), geometryViewDir)); reflectedLight.indirectDiffuse += material.diffuseColor * f * f * f * .5 * (.3 + reflectedLight.directDiffuse); }');
    };
    m.customProgramCacheKey = () => 'df-cloth-' + look.id;
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    const CO = [], SI = [], FO = new Float32Array(n); for (let j = 0; j <= RS; j++) { CO.push(Math.cos(j / RS * 6.28318)); SI.push(Math.sin(j / RS * 6.28318)); }
    for (let i = 0; i <= RN; i++) for (let j = 0; j <= RS; j++) { const v = i / RN, d = (v < .7 ? v / .7 * .55 : .55 + (v - .7) / .3 * .45) * 6.5, an = j / RS * 6.28318; FO[i * (RS + 1) + j] = .034 * Math.sin(d * 7.2 + 2.1 * Math.sin(an + d * .9)) + .022 * Math.sin(d * 13 - an * 2 + 1.4) + .02 * Math.sin(an * 3 + d * 2.3); }
    const a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3(), t0 = new T.Vector3(), nx = new T.Vector3(), ny = new T.Vector3(), q = new T.Quaternion(), pt = new T.Vector3(), bend = new T.Vector3();
    // from the wrist W along the forearm to the elbow E and on to the shoulder S; k: how big. bx: across the wrist
    mesh.fit = (W, E, S, bx, k) => {
      const lf = a.subVectors(E, W).length(), lu = b.subVectors(S, E).length(), L = lf + lu, ro = Math.min(lf, lu) * .45; a.divideScalar(lf); b.divideScalar(lu); bend.subVectors(b, a); const sharp = bend.length(); if (sharp > 1e-4) bend.divideScalar(sharp);
      nx.copy(bx).addScaledVector(a, -bx.dot(a)).normalize(); ny.crossVectors(a, nx); t0.copy(a); let o = 0;
      for (let i = 0; i <= RN; i++) { const v = i / RN, s = (v < .7 ? v / .7 * .55 : .55 + (v - .7) / .3 * .45) * L; // more rings by the wrist
        if (s < lf - ro) { pt.copy(W).addScaledVector(a, s); t.copy(a); } else if (s > lf + ro) { pt.copy(E).addScaledVector(b, s - lf); t.copy(b); }
        else { const z = (s - lf + ro) / (2 * ro); pt.copy(E).addScaledVector(a, -ro * (1 - z) * (1 - z)).addScaledVector(b, ro * z * z); t.copy(a).lerp(b, z).normalize(); }
        q.setFromUnitVectors(t0, t); nx.applyQuaternion(q); ny.applyQuaternion(q); t0.copy(t);
        const d = s / k, near = Math.exp(-(((s - lf) / (ro + .3)) ** 2)) * sharp, [r, flat] = look.shape(d), loose = clamp((d - .55) * 2.2, 0, 1), xb = nx.x * bend.x + nx.y * bend.y + nx.z * bend.z, yb = ny.x * bend.x + ny.y * bend.y + ny.z * bend.z, sq = near * (.07 * Math.sin(d * 17) - .05);
        for (let j = 0; j <= RS; j++) { const ca = CO[j], sa = SI[j], rr = (r + loose * FO[i * (RS + 1) + j] + Math.max(0, xb * ca + yb * sa) * sq) * k, rs = sa * rr * flat; P[o++] = pt.x + nx.x * ca * rr + ny.x * rs; P[o++] = pt.y + nx.y * ca * rr + ny.y * rs; P[o++] = pt.z + nx.z * ca * rr + ny.z * rs; } }
      const S1 = RS + 1; for (let i = 0; i <= RN; i++) for (let j = 0; j <= RS; j++) { const k0 = i * S1 + j, u = (i ? k0 - S1 : k0) * 3, d = (i < RN ? k0 + S1 : k0) * 3, l = (j ? k0 - 1 : k0 + RS - 1) * 3, r = (j < RS ? k0 + 1 : k0 - RS + 1) * 3;
        const ax = P[d] - P[u], ay = P[d + 1] - P[u + 1], az = P[d + 2] - P[u + 2], bx2 = P[r] - P[l], by = P[r + 1] - P[l + 1], bz = P[r + 2] - P[l + 2]; let x = by * az - bz * ay, y = bz * ax - bx2 * az, z = bx2 * ay - by * ax; const e = 1 / (Math.hypot(x, y, z) || 1); Nn[k0 * 3] = x * e; Nn[k0 * 3 + 1] = y * e; Nn[k0 * 3 + 2] = z * e; }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
    return mesh;
  }
  const LOOKS = {
    // a gamer hoodie, ribbed cuff, two loud stripes
    w: { id: 'hoodie', tint: [1.0, .97, .94], age: .75, shape: d => [d < .5 ? .335 + .02 * Math.sin(Math.min(d, .5) * 6.28) : Math.min(.5, .345 + (d - .5) * .12 + .05 * (1 - Math.exp(-(d - .5) * 9))), .8 + Math.min(.15, d * .06)],
      cloth: `float cuff = 1. - smoothstep(.030, .034, along); vec3 c = vec3(.055, .058, .072); float st = smoothstep(.02, .0, abs(abs(vS.x - .5) - .055) - .022); vec3 lime = vec3(.35, .95, .04);
        float rib = .5 + .5 * sin(across * 46.), kn = sin(across * 190.) * sin(along * 1500.); float far = clamp(1.2 - w1 * 1700., 0., 1.);
        c = mix(c * (1. + .25 * kn * far), lime * (.8 + .1 * kn * far), st * (1. - cuff)); c = mix(c, vec3(.35, .95, .04) * (.35 + .55 * rib), cuff); ht = cuff * rib * .022 + (1. - cuff) * kn * .0009 * far; diffuseColor.rgb = c;` },
    // a suit nobody asked for: white shirt cuff, navy pinstripes
    b: { id: 'suit', tint: [.80, .70, .64], age: 1, shape: d => [d < .3 ? .33 : Math.min(.52, .39 + (d - .3) * .1), .82 + Math.min(.14, d * .06)],
      cloth: `float sh = 1. - smoothstep(.0185, .0195, along); vec3 c = vec3(.016, .022, .062); float pin = smoothstep(.10, .04, abs(fract(vS.x * 15.) - .5)), tw = sin(across * 150. + along * 1700.), far = clamp(1.3 - w1 * 1000., 0., 1.);
        c = mix(c * (1. + .3 * tw * far), vec3(.42, .45, .55), pin * .55); float edge = smoothstep(.0195, .022, along) * (1. - smoothstep(.024, .0265, along)); c *= 1. - .5 * edge; c = mix(c, vec3(.80, .81, .84) * (1. - .35 * smoothstep(.014, .0185, along)), sh); ht = (1. - sh) * (.02 + tw * .0009 * far); diffuseColor.rgb = c;` },
  };

  // ================= props: watches and weapons =================
  // One material for all of them. aMR: metal, roughness, glow (1 its own colour, 2 the rainbow), wood
  function propMaterial(T) {
    let map = null; // a sheet of stickers and a watch face; the corner at 0,0 is plain white
    if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512);
      const box = (i, bg, f) => { const X = (i % 4) * 128, Y = Math.floor(i / 4) * 128; x.save(); x.translate(X, Y); x.beginPath(); x.rect(2, 2, 124, 124); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, 128, 128); x.textAlign = 'center'; x.textBaseline = 'middle'; f(); x.restore(); }, t = (s, y, px, col, line) => { x.font = `900 ${px}px Impact, "Arial Black", sans-serif`; if (line) { x.lineWidth = 7; x.strokeStyle = line; x.strokeText(s, 64, y); } x.fillStyle = col; x.fillText(s, 64, y); };
      box(1, '#08130c', () => { x.font = '700 58px monospace'; x.fillStyle = '#4dff7a'; x.fillText('4:20', 64, 58); x.font = '700 17px monospace'; x.fillText('DAY 69  BPM 210', 64, 100); });
      box(2, '#e8ff1a', () => { t('420', 48, 58, '#111'); t('NO SCOPE', 96, 25, '#d0021b'); });
      box(3, '#ff2e88', () => { t('W', 66, 110, '#fff', '#111'); });
      box(4, '#1ad1ff', () => { t('SKILL', 42, 40, '#fff', '#111'); t('ISSUE', 90, 40, '#ffe600', '#111'); });
      box(5, '#111', () => { x.strokeStyle = '#ff2020'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 40, 0, 7); x.moveTo(64, 8); x.lineTo(64, 120); x.moveTo(8, 64); x.lineTo(120, 64); x.stroke(); });
      box(6, '#fff4d6', () => { t('OK', 40, 40, '#7a3b00'); t('BOOMER', 88, 30, '#c00'); });
      box(7, '#7a1cff', () => { t('+100', 48, 46, '#fff', '#111'); t('AURA', 96, 40, '#7dff3a', '#111'); });
      box(8, '#f4f7ff', () => { x.fillStyle = '#123a8c'; x.font = 'italic 600 21px serif'; x.fillText('y = x tan\u03b8', 64, 34); x.fillText('\u2212 gx\u00b2/2v\u00b2cos\u00b2\u03b8', 64, 66); x.fillText('wind: ignored', 64, 100); });
      box(9, '#241a30', () => { t('45', 46, 58, '#fff'); t('KILOS OF EGO', 98, 18, '#ffcf40'); });
      box(10, '#0b2b22', () => { t('MYSTIC', 38, 32, '#8cffd8'); t('MANGO', 74, 32, '#ffb03a'); t('FOG JUICE', 106, 20, '#fff'); });
      box(11, '#ffd000', () => { x.fillStyle = '#111'; for (let i = -2; i < 5; i++) { x.beginPath(); x.moveTo(i * 40, 128); x.lineTo(i * 40 + 20, 128); x.lineTo(i * 40 + 84, 0); x.lineTo(i * 40 + 64, 0); x.fill(); } });
      map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; }
    const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: .5, metalness: 0, envMapIntensity: 1 }), u = { uT: { value: 0 }, uFire: { value: 0 } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute vec4 aMR; varying vec4 vMR; varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMR = aMR; vO = position;');
      sh.fragmentShader = 'varying vec4 vMR; varying vec3 vO; uniform float uT; float sn(vec3 p){ return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.7))) * 43758.5); }\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vMR.w > .5) { float r = length(vec2(vO.y + .23 + .03 * sin(vO.z * 3.1), vO.x * 1.6)) * 46. + 1.6 * sin(vO.z * 5.) + .5 * sin(vO.z * 19.); float g = .5 + .5 * sin(r); diffuseColor.rgb *= mix(.45, 1.1, g) * (.9 + .1 * sn(vO * vec3(160., 160., 12.))); }
          if (vMR.z > .5) diffuseColor.rgb *= vMR.z > 1.5 ? .02 : 1.; vec3 rain = .5 + .5 * cos(6.28318 * (vO.z * .55 - uT * .7 + vec3(0., .33, .67)));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMR.y , .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vMR.z > 1.5 ? rain * rain * 1.5 : vMR.z > .5 ? diffuseColor.rgb * 1.5 : vec3(0.);'); };
    m.customProgramCacheKey = () => 'df-prop'; m.userData.u = u; return m;
  }
  // builds one mesh out of simple shapes
  function maker(T, rise) {
    const P = [], N = [], U = [], C = [], M = [], c = new T.Color(), e = new T.Euler(), q = new T.Quaternion(), m = new T.Matrix4();
    const add = (g0, col, mr, x, y, z, rx, ry, rz, cell) => { const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(m.compose(new T.Vector3(x || 0, (y || 0) + (rise || 0), z || 0), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), new T.Vector3(1, 1, 1))); const p = g.attributes.position, n = g.attributes.normal, w = g.attributes.uv; c.set(col);
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); if (cell) U.push(((cell % 4) + .03 + .94 * w.getX(i)) / 4, 1 - (Math.floor(cell / 4) + .03 + .94 * (1 - w.getY(i))) / 4); else U.push(.05, .95); C.push(c.r, c.g, c.b); M.push(...mr); } g.dispose(); return k; };
    const cyl = (a, b, h, s) => new T.CylinderGeometry(a, b, h, s || 18), R = Math.PI / 2;
    const k = { add, box: (w, h, d, col, mr, x, y, z, rx, ry, rz) => add(bevel(T, w, h, d), col, mr, x, y, z, rx, ry, rz), rod: (a, b, l, col, mr, x, y, z, s) => add(cyl(a, b, l, s), col, mr, x, y, z, R), up: (a, b, h, col, mr, x, y, z, rx, rz) => add(cyl(a, b, h), col, mr, x, y, z, rx, 0, rz), ball: (r, col, mr, x, y, z) => add(new T.SphereGeometry(r, 22, 16), col, mr, x, y, z), ring: (r, t, col, mr, x, y, z, rx, ry) => add(new T.TorusGeometry(r, t, 10, 26), col, mr, x, y, z, rx, ry),
      sticker: (cell, w, h, x, y, z, rx, ry, rz) => add(new T.PlaneGeometry(w, h), '#ffffff', [0, .45, 0, 0], x, y, z, rx, ry, rz, cell), side: (cell, w, h, x, y, z, rz) => { for (const s of [-1, 1]) add(new T.PlaneGeometry(w, h), '#ffffff', [0, .4, 0, 0], s * x, y, z, 0, s * R, s * -(rz || 0), cell); return k; },
      done: () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aMR', new T.Float32BufferAttribute(M, 4)); return g; } };
    return k;
  }
  function bevel(T, w, h, d) { // a box with cut edges, so that metal catches the light
    const b = Math.min(w, h, d) * .16, s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y - b); s.lineTo(x, -y - b); s.lineTo(x + b, -y); s.lineTo(x + b, y); s.lineTo(x, y + b); s.lineTo(-x, y + b); s.lineTo(-x - b, y); s.lineTo(-x - b, -y); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + b); return g;
  }
  const STEEL = [1, .28, 0, 0], DARK = [.85, .42, 0, 0], PLAS = [0, .5, 0, 0], RUB = [0, .85, 0, 0], GOLD = [1, .2, 0, 0], WOOD = [0, .42, 0, 1], RGB = [0, .4, 2, 0], LED = [0, .4, 1, 0];
  // The weapons, made up for this game. The hand holds them at 0,0,0; they point to -z, up is +y. tip: the muzzle
  const GUNS = {
    snipe(k) { k.box(.17, .3, 1.0, '#1b1e26', DARK, 0, .24, -.25).rod(.055, .065, 2.0, '#2b303c', STEEL, 0, .3, -1.6).box(.2, .16, .36, '#e8ff1a', PLAS, 0, .3, -2.62).rod(.03, .03, .4, '#000000', RUB, 0, .3, -2.65);
      k.box(.13, .2, .8, '#8a4a20', WOOD, 0, .14, -1.0).box(.13, .34, .82, '#8a4a20', WOOD, 0, .06, .72, -.13).box(.14, .4, .08, '#111111', RUB, 0, .02, 1.14, -.1);
      k.rod(.13, .13, .95, '#15171d', DARK, 0, .6, -.2).rod(.2, .14, .28, '#15171d', DARK, 0, .6, -.78).rod(.15, .17, .2, '#15171d', DARK, 0, .6, .36).rod(.175, .175, .02, '#35e0ff', LED, 0, .6, -.925).box(.06, .14, .12, '#2b303c', STEEL, 0, .45, -.45).box(.06, .14, .12, '#2b303c', STEEL, 0, .45, .1);
      k.rod(.1, .1, .5, '#15171d', DARK, 0, .84, -.15).rod(.085, .085, .02, '#ff40c0', LED, 0, .84, -.41); // a scope for the scope
      k.box(.02, .05, 1.0, '#ffffff', RGB, .1, .16, -.95).box(.02, .05, 1.0, '#ffffff', RGB, -.1, .16, -.95).up(.02, .02, .3, '#c8ccd6', STEEL, .2, .32, .12, 0, 1.2).ball(.05, '#c8ccd6', STEEL, .34, .27, .12);
      for (const s of [-1, 1]) k.up(.018, .014, .75, '#2b303c', STEEL, s * .22, -.06, -2.1, 0, s * .55); k.side(2, .3, .24, .09, .22, -.28).side(5, .2, .2, .071, .06, .75, .13).side(7, .22, .2, .071, .12, -1.2); return [0, .3, -2.85]; },
    spray(k) { k.box(.3, .36, 1.25, '#e9ecf2', PLAS, 0, .28, -.35).box(.32, .1, 1.1, '#12141a', PLAS, 0, .5, -.35).box(.24, .62, .24, '#12141a', PLAS, 0, -.1, -.62, .12); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.rod(.06, .06, .5, '#2b303c', STEEL, Math.cos(a) * .09, .28 + Math.sin(a) * .09, -1.15); }
      k.rod(.19, .19, .07, '#12141a', PLAS, 0, .28, -1.2).ring(.17, .025, '#ffffff', RGB, 0, .28, -1.3); for (const s of [-1, 1]) { k.ring(.15, .02, '#ffffff', RGB, s * .16, .28, -.3, 0, Math.PI / 2); for (let i = 0; i < 6; i++) k.add(new k.T.BoxGeometry(.02, .22, .05), '#1b1e26', PLAS, s * .165, .28, -.3, i * .52, 0, 0); } // two case fans
      k.up(.02, .02, .55, '#12141a', PLAS, .1, .8, .1).up(.02, .02, .55, '#12141a', PLAS, -.1, .8, .1).box(.1, .14, .3, '#12141a', PLAS, 0, .3, .4).side(4, .26, .24, .155, .3, -.72).sticker(11, .3, .16, 0, .29, .285, 0, Math.PI, 0); return [0, .28, -1.42]; },
    boom(k) { for (const s of [-1, 1]) k.rod(.105, .115, 1.7, '#2a2d33', STEEL, s * .115, .3, -1.05).rod(.078, .078, .03, '#000000', RUB, s * .115, .3, -1.905).ring(.105, .018, '#d9b24a', GOLD, s * .115, .3, -1.89); k.box(.05, .05, 1.6, '#1d1f24', DARK, 0, .4, -1.05).ball(.035, '#d9b24a', GOLD, 0, .45, -1.85);
      k.box(.36, .3, .5, '#8d919b', STEEL, 0, .26, -.1).box(.3, .2, .75, '#9a4c1c', WOOD, 0, .13, -.95).box(.2, .36, .9, '#9a4c1c', WOOD, 0, .04, .7, -.16).box(.21, .42, .09, '#b3202c', RUB, 0, -.05, 1.15, -.16).up(.03, .02, .16, '#8d919b', STEEL, 0, .47, .08, .7);
      for (let i = 0; i < 5; i++) k.rod(.055, .055, .2, '#c0202c', PLAS, .22, .3 - i * .0, -.32 + i * .115).rod(.058, .058, .05, '#d9b24a', GOLD, .22, .3, -.32 + i * .115 + .0); k.side(6, .3, .24, .185, .28, .02).side(3, .22, .22, .105, .05, .72, .16); return [0, .3, -2.0]; },
    bell(k) { k.ring(.24, .06, '#3a3d45', DARK, 0, -.02, 0, 0, Math.PI / 2).ball(.46, '#1f2229', DARK, 0, -.58, 0).up(.3, .34, .08, '#1f2229', DARK, 0, -1.0, 0).ring(.462, .03, '#ffffff', RGB, 0, -.58, 0, Math.PI / 2); for (const s of [-1, 1]) k.sticker(9, .4, .4, s * .45, -.52, 0, 0, s * Math.PI / 2, 0); return [0, -.5, -.6]; },
    cloud(k) { k.rod(.27, .27, 1.05, '#b7f0dc', [.3, .16, 0, 0], 0, .36, -.4).rod(.29, .29, .1, '#d9b24a', GOLD, 0, .36, .12).rod(.29, .29, .1, '#d9b24a', GOLD, 0, .36, -.92).rod(.2, .27, .2, '#d9b24a', GOLD, 0, .36, -1.06).rod(.13, .2, .5, '#22252e', DARK, 0, .36, -1.35).rod(.24, .13, .2, '#22252e', DARK, 0, .36, -1.65).rod(.19, .19, .02, '#8cffd8', LED, 0, .36, -1.75);
      k.up(.15, .15, .42, '#ff8a2a', [0, .1, 1, 0], 0, .82, -.3).up(.17, .17, .06, '#d9b24a', GOLD, 0, 1.04, -.3).ball(.07, '#8cffd8', LED, 0, 1.12, -.3).ring(.16, .02, '#ffffff', RGB, 0, .64, -.3, Math.PI / 2).box(.12, .1, .6, '#22252e', DARK, 0, .05, -.4).side(10, .42, .34, .275, .36, -.5); return [0, .36, -1.8]; },
    mortar(k) { k.rod(.27, .3, 1.7, '#4d5a34', [.4, .5, 0, 0], 0, .42, -.75).rod(.22, .22, .03, '#000000', RUB, 0, .42, -1.61).ring(.27, .045, '#ffd000', PLAS, 0, .42, -1.58).ring(.3, .03, '#1b1e26', DARK, 0, .42, -.6).ring(.31, .03, '#1b1e26', DARK, 0, .42, -.05).ball(.3, '#1b1e26', DARK, 0, .42, .12).box(.14, .14, .7, '#1b1e26', DARK, 0, .06, -.4);
      k.box(.44, .05, .56, '#1b1e26', PLAS, 0, .86, -.3, .5).sticker(8, .38, .46, 0, .895, -.285, -1.07, 0, 0).add(new k.T.TorusGeometry(.2, .015, 8, 20, 3.14), '#d9b24a', GOLD, .33, .42, -.75, 0, Math.PI / 2, 0).box(.015, .2, .02, '#ff3030', LED, .335, .52, -.75).side(11, .5, .14, .285, .42, -1.2); return [0, .42, -1.75]; },
  };
  function watchGeo(T, gold) { const k = maker(T); // round the wrist: y along the arm, -z the back of the hand
    if (gold) { k.add(new T.TorusGeometry(.3, .045, 10, 30).scale(.88, .74, 1.7), '#e0b040', GOLD, 0, 0, 0, Math.PI / 2).up(.17, .17, .1, '#e0b040', GOLD, 0, 0, -.25, Math.PI / 2).add(new T.CircleGeometry(.14, 24), '#101418', [0, .1, 0, 0], 0, 0, -.302, 0, Math.PI, 0); k.box(.018, .1, .01, '#f4ecd0', GOLD, 0, -.05, -.307).box(.075, .018, .01, '#f4ecd0', GOLD, .035, 0, -.307); for (let i = 0; i < 12; i++) k.ball(.014, '#ffffff', [.2, .05, 0, 0], Math.cos(i * .5236) * .152, Math.sin(i * .5236) * .152, -.3); }
    else { k.add(new T.TorusGeometry(.3, .04, 8, 30).scale(.88, .74, 2.2), '#15171d', RUB, 0, 0, 0, Math.PI / 2).box(.34, .3, .1, '#1d2028', PLAS, 0, 0, -.25).sticker(1, .27, .2, 0, 0, -.303, 0, Math.PI, Math.PI / 2); k.up(.02, .02, .05, '#e8ff1a', PLAS, .18, .06, -.25, 0, Math.PI / 2).up(.02, .02, .05, '#ff2e88', PLAS, .18, -.06, -.25, 0, Math.PI / 2); }
    return k.done(); }

  // ================= an arm: hand, sleeve and watch =================
  function makeArm(T, res, look, o) {
    const g = new T.Group(), b = []; for (let i = 0; i < 17; i++) b.push(new T.Bone()); const J = res.J; b[0].add(b[1]); // the forearm turns about the wrist
    for (let f = 0; f < 5; f++) { const a = 2 + f * 3; b[0].add(b[a]); b[a].position.copy(J[a]); for (let k = 1; k < 3; k++) { b[a + k - 1].add(b[a + k]); b[a + k].position.copy(J[a + k]).sub(J[a + k - 1]); } }
    const skin = new T.SkinnedMesh(res.g, res.mat); skin.add(b[0]); skin.updateMatrixWorld(true); skin.bind(new T.Skeleton(b), new T.Matrix4()); skin.frustumCulled = false; skin.castShadow = skin.receiveShadow = true;
    if (o.left) skin.scale.x = -1; g.add(skin);
    const cloth = sleeve(T, look); g.add(cloth);
    const watch = o.watch ? new T.Mesh(o.watch, o.prop) : null; if (watch) { watch.position.set(.03, -.3, .02); watch.frustumCulled = false; watch.castShadow = true; b[1].add(watch); }
    const A = { g, skin, b, cloth, watch, pose: POSE.relax.map(f => f.slice()), pos: new T.Vector3(), q: new T.Quaternion(), left: !!o.left, size: 1 };
    const el = new T.Vector3(), d = new T.Vector3(), w = new T.Vector3(), qi = new T.Quaternion(), dir0 = J[1].clone().normalize(), fq = new T.Quaternion(), bx = new T.Vector3(), pole = new T.Vector3();
    // puts the hand at pos, turned q; the arm finds its own way to the shoulder
    A.place = (sh, drop) => {
      for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) jointQ(T, res.info[f], f, k, A.pose[f], b[2 + f * 3 + k].quaternion);
      const s = A.size; skin.position.copy(A.pos); skin.quaternion.copy(A.q); skin.scale.set(A.left ? -s : s, s, s);
      const L = d.subVectors(sh, A.pos).length(), fore = Math.max(2.5 * s, L * .46), up = Math.max(2.7 * s, L * .6); d.divideScalar(L); // stretches when it has to; cloth hides it
      const c = clamp((fore * fore + L * L - up * up) / (2 * fore * L), -1, 1), sn = Math.sqrt(1 - c * c); pole.copy(drop); pole.addScaledVector(d, -pole.dot(d)).normalize(); el.copy(A.pos).addScaledVector(d, fore * c).addScaledVector(pole, fore * sn);
      qi.copy(A.q).invert(); w.subVectors(el, A.pos).normalize(); d.copy(w).applyQuaternion(qi); if (A.left) d.x = -d.x; fq.setFromUnitVectors(dir0, d); b[1].quaternion.copy(fq);
      bx.set(A.left ? -1 : 1, 0, 0).applyQuaternion(A.q); d.copy(A.pos).addScaledVector(w, (o.watch ? .52 : .4) * s); cloth.fit(d, el, sh, bx, s);
    };
    return A;
  }

  // ================= the two players =================
  function create(ctx, world) {
    const { T, D } = ctx, C2 = root, HD = Object.assign({}, HEAD, world.heads || {}), // world.heads: {p: [height of the head, half its width], ...} when its pieces differ
      side = {}, all = new T.Group(); world.scene.add(all);
    const H = { root: all, on, update, ready: null, setAimAt, pose: (s, n) => { if (side[s]) side[s].want = n; } };
    const prop = propMaterial(T), tmp = new T.Vector3(), tmp2 = new T.Vector3(), M = new T.Matrix4(), queue = []; let time = 0, dead = false;
    const basis = (y, z) => { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)).normalize(); return new T.Quaternion().setFromRotationMatrix(M.makeBasis(tmp.crossVectors(Y, Z), Y, Z)); };
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    // how the hand is held, for a player at +z: above a piece, resting on the edge, a thumbs-up, round a grip (right hand)
    const GRIP = basis(v3(-.14, -.6, -.8), v3(-.3, -.8, .5)), REST = basis(v3(-.16, -.05, -1), v3(0, -1, .1)), THUMB = basis(v3(-.5, .12, -.85), v3(-1, 0, .3)), HOLD = basis(v3(0, .08, -1), v3(-1, 0, 0)), RAISE = basis(v3(-.1, .35, -.9), v3(-.1, -.9, -.4));
    const mirror = q => new T.Quaternion(q.x, -q.y, -q.z, q.w);

    async function load() {
      if (!T.GLTFLoader) await script('/vendor/GLTFLoader.js'); if (!C2.MeshoptDecoder) await script('/vendor/meshopt_decoder.js');
      const L = new T.GLTFLoader(); L.setMeshoptDecoder(C2.MeshoptDecoder); const file = n => { const p = '/avatars3d/' + (ctx.q > 0 ? '' : 'm/') + n + '.glb'; return L.loadAsync(V(p)); };
      for (const [s, name] of [['w', 'normie_m'], ['b', 'danny']]) { const look = LOOKS[s], base = cut(T, await file(name)), m = ctx.q > 0 ? loop(base) : base, { g, tips } = handGeometry(T, m), info = rigInfo(T, m, tips); if (dead) return;
        if (m.map) m.map.anisotropy = 8; const res = { g, J: m.J, info, mat: skinMaterial(T, m.map, look, m.J) }, Qi = GRIP.clone().invert(), grips = {};
        for (const t in HEAD) { const r = HD[t][1], to = [[-.62, -.08, .78], [-.12, 0, -1], [.7, -.05, -.72]].map(p => v3(...p).normalize().multiplyScalar(r).applyQuaternion(Qi)); grips[t] = solve(T, info, to, POSE.relax); }
        build(s, res, look, grips); }
      for (const e of queue) on(e); queue.length = 0;
    }

    function build(s, res, look, grips) {
      const g = new T.Group(); g.rotation.y = s === 'w' ? 0 : Math.PI; all.add(g); const K = D.kits[s], up = K.kind === 'bell' ? 0 : .3, k = maker(T, up); k.T = T; const tip = GUNS[K.kind](k); if (up) k.box(.2, .86, .27, '#14161c', RUB, 0, -.3, .05, .2).box(.1, .03, .34, '#2b303c', STEEL, 0, -.12, -.32).box(.03, .2, .05, '#2b303c', STEEL, 0, -.0, -.3, .3); tip[1] += up; const geo = k.done();
      const hand = makeArm(T, res, look, { watch: watchGeo(T, s === 'b'), prop }), off = makeArm(T, res, look, { left: true }), gun = new T.Mesh(geo, prop); gun.frustumCulled = false; g.add(hand.g, off.g, gun);
      const flash = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new T.Color(K.kind === 'cloud' ? '#8cffd8' : K.kind === 'spray' ? '#7ad7ff' : '#ffb84a') } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 c; void main(){ float r = length(u), a = atan(u.y, u.x), s = .35 + .65 * pow(abs(cos(a * 3.5 + k * 7.)), 6.); float f = smoothstep(s, 0., r); gl_FragColor = vec4((c * 5. + vec3(3.) * smoothstep(.3, 0., r)) * f * k, 1.); }' })); flash.visible = false; flash.frustumCulled = false; g.add(flash);
      side[s] = { s, sg: s === 'w' ? 1 : -1, g, K, grips, hand, off, gun, flash, tip: v3(...tip), st: 'idle', t: 0, from: v3(2.6, -.6, 8), fq: REST.clone(), fp: POSE.rest, p: null, seen: 0, want: '', thumbs: 0, slam: 0, vel: v3(0, 0, 0), last: v3(0, 0, 0),
        aim: v3(0, 0, -1), aimTo: v3(0, 0, -1), aimT: 0, held: false, rec: 0, recV: 0, spin: 1, fl: 0, gone: 0, gp: v3(-4, 1, 6), gq: new T.Quaternion(), show: 1 };
      side[s].hand.pos.set(2.6, -.6, 8); side[s].hand.q.copy(REST);
    }

    // ---------- what happens ----------
    function on(e) {
      if (!side.b) { if (e.type !== 'aura') queue.length < 40 && queue.push(e); return; }
      if (e.type === 'reach') { const h = side[e.p.side]; Object.assign(h, { st: 'reach', t: 0, dur: Math.max(.05, e.t), p: e.p, cap: !!e.q }); h.from.copy(h.hand.pos); h.fq.copy(h.hand.q); h.fp = h.hand.pose.map(f => f.slice()); }
      else if (e.type === 'launch') { const h = side[e.p.side]; if (h.p !== e.p) { h.p = e.p; } h.st = 'carry'; h.t = 0; h.cap = !!e.q; }
      else if (e.type === 'land') { const h = side[e.p.side]; if (h.p === e.p && h.st === 'carry') { h.st = 'let'; h.t = 0; h.from.copy(h.hand.pos); } }
      else if (e.type === 'capture' && e.side && e.power >= 3) side[e.side].thumbs = 1.7;
      else if (e.type === 'over' && e.winner && side[e.winner]) side[e.winner].thumbs = 6;
      else if (e.type === 'shot') { const h = side[e.side]; h.aimTo.set((e.s.x - 4) * h.sg, 0, (e.s.y - 4) * h.sg); h.aimT = 1.3; if (e.first || h.K.kind === 'spray') { h.recV += { snipe: 9, spray: 3.2, boom: 11, bell: 7, cloud: 4, mortar: 10 }[h.K.kind]; h.fl = 1; if (h.K.kind === 'bell') h.gone = 1.1; } if (e.first && h.K.kind === 'snipe') h.spin = 0; h.snap = true; }
    }
    function setAimAt(s, x, y) { const h = side[s]; if (!h) return; h.aimTo.set((x - 4) * h.sg, 0, (y - 4) * h.sg); h.aimT = Math.max(h.aimT, .4); }

    const lift = p => world.lift ? world.lift(p) : (p.h || 0) * 1.2;
    const S = v3(0, 0, 0), W = v3(0, 0, 0), Q = new T.Quaternion(), down = v3(.55, -1, .1), Q2 = new T.Quaternion(), Ez = v3(0, 0, -1), Yy = v3(0, 1, 0);
    function grabAt(h, p, out) { const [y] = HD[p.type], big = p.df && p.df.tiny ? .5 : 1; return out.set((p.x - 4) * h.sg, y * big + lift(p), (p.y - 4) * h.sg).sub(tmp2.copy(h.grips[p.type].off).applyQuaternion(GRIP)); }

    function mover(h, dt) {
      const A = h.hand, mine = D.G.st.turn === h.s && !D.over; h.t += dt; let want = null;
      if (h.st === 'reach') { const k = clamp(h.t / h.dur, 0, 1), e = ease(k), gr = h.grips[h.p.type]; grabAt(h, h.p, W); const far = h.from.distanceTo(W);
        A.pos.lerpVectors(h.from, W, e); A.pos.y += Math.sin(Math.PI * Math.min(1, e)) * Math.min(1.5, .5 + far * .12) * (1 - e * .3); A.q.slerpQuaternions(h.fq, GRIP, ease(k * 1.4));
        const wide = mixPose(gr.pose, POSE.open, .42); A.pose = k < .62 ? mixPose(h.fp, wide, ease(k / .62)) : mixPose(wide, gr.pose, ease((k - .62) / .38)); }
      else if (h.st === 'carry') { grabAt(h, h.p, W); h.vel.subVectors(W, h.last).divideScalar(Math.max(dt, .004)); A.pos.copy(W); const lean = clamp(h.vel.x * .02, -.16, .16); Q2.setFromAxisAngle(tmp.set(0, 0, 1), -lean); A.q.copy(GRIP).premultiply(Q2); A.pose = h.grips[h.p.type].pose.map(f => f.slice()); if (h.t > 4) { h.st = 'let'; h.t = 0; h.from.copy(A.pos); } }
      else if (h.st === 'let') { // set it down, or slap it down, open and get out of the way
        const hit = h.cap ? .16 : .06, k = clamp((h.t - hit) / .16, 0, 1), up = clamp((h.t - hit - .08) / .5, 0, 1), gr = h.grips[h.p.type]; W.copy(h.from); if (h.t < hit && h.cap) W.y -= .06 * Math.sin(h.t / hit * Math.PI);
        W.y += ease(up) * 1.5; W.z += ease(up) * up * 3.2; A.pos.copy(W); A.q.slerpQuaternions(GRIP, REST, ease(up * .8)); A.pose = mixPose(gr.pose, POSE.open, ease(k) * .8); if (up >= 1) { h.st = 'idle'; h.t = 0; h.p = null; } }
      else { const wave = h.thumbs > 0; if (wave) h.thumbs -= dt; const busy = D.contest || D.scene;
        if (wave && !busy) { W.set(3.1, 1.9 + .06 * Math.sin(time * 9), 5.4); Q.copy(THUMB); want = POSE.up; }
        else if (mine && !busy) { W.set(3.0, .4, 5.75); Q.copy(REST); want = POSE.rest.map(f => f.slice()); // drumming, little finger first
          for (let f = 1; f < 5; f++) { const ph = (time * 1.75 + f * .13) % 1, d = ph < .3 ? Math.sin(ph / .3 * Math.PI) : 0; want[f][0] -= d * .42; } }
        else { W.set(3.4, -.4, 8.2); Q.copy(REST); want = POSE.relax; }
        if (h.want && POSE[h.want]) want = POSE[h.want];
        const c = damp(6, dt); A.pos.lerp(W, c); A.q.slerp(Q, damp(7, dt)); A.pose = mixPose(A.pose, want, damp(16, dt)); }
      h.last.copy(A.pos);
      A.g.visible = !(A.pos.z > 7.9 && !mine);
      if (A.g.visible) { S.set(A.pos.x * .45 + 2.3, 2.5 + clamp((6 - A.pos.z) * .16, 0, 2), clamp(A.pos.z + 7.2, 7.6, 13)); A.place(S, down); }
    }

    const nearP = v3(0, 0, 0), cq = new T.Quaternion(), look = v3(0, 0, 0), gm = new T.Matrix4(), gi = new T.Quaternion(), kick = v3(0, 0, 0);
    function shooter(h, dt) {
      const A = h.off, cam = world.camera, K = h.K; h.aimT -= dt; if (h.aimT < 0) { h.aimTo.x += (Math.sin(time * .7 + h.sg) * 2.4 - h.aimTo.x) * damp(1.2, dt); h.aimTo.z += (-1 + Math.sin(time * .43) * 1.5 - h.aimTo.z) * damp(1.2, dt); }
      h.aim.lerp(h.aimTo, h.snap ? 1 : damp(11, dt)); h.snap = false;
      h.recV += (-h.rec * 260 - h.recV * 21) * dt; h.rec += h.recV * dt; h.rec = clamp(h.rec, -.2, .6); h.gone = Math.max(0, h.gone - dt); h.spin = Math.min(1, h.spin + dt / .42); h.fl = Math.max(0, h.fl - dt * 11);
      // the near player's weapon covers part of the board, so it comes up only to aim and to fire
      const busy = !!(D.contest || D.scene || D.over) || h.s === D.side && h.aimT < -.5; if (h.s === D.side && h.aimT > 1.2) h.show = Math.max(h.show, .85); h.show += ((busy ? 0 : 1) - h.show) * damp(6, dt); const vis = h.show > .02; A.g.visible = h.gun.visible = vis; if (!vis) { h.flash.visible = false; return; }
      h.g.updateMatrixWorld(true); gi.copy(h.g.quaternion).invert(); let size = 1, near = false;
      if (cam) { cam.updateMatrixWorld(); tmp.setFromMatrixPosition(cam.matrixWorld); near = tmp.z * h.sg > 1; }
      if (near) { // the weapon of whoever sits at this side is held up to the camera's corner
        const d = 4.4, f = Math.tan((cam.fov || 40) * Math.PI / 360) * d, asp = cam.aspect || 1.6; size = .72 * Math.min(1, .5 + asp * .28); nearP.set(-f * asp * .6, -f * .84 - (1 - h.show) * 3, -d); cam.localToWorld(nearP); h.gp.copy(h.g.worldToLocal(nearP)); }
      else h.gp.set(-3.6, .85 - (1 - h.show) * 3, 5.1);
      h.gp.y += Math.sin(time * 1.9 + h.sg) * .025; look.copy(h.aim).setY(K.kind === 'mortar' ? 0 : .35).sub(h.gp); if (K.kind === 'mortar') { const l = Math.hypot(look.x, look.z); look.y = l * 1.05; } if (K.kind === 'bell') { look.y = 0; }
      look.normalize(); h.gq.setFromRotationMatrix(gm.lookAt(tmp.set(0, 0, 0), look, Yy)); // -z along the look
      Q2.setFromAxisAngle(tmp.set(1, 0, 0), h.rec * (K.kind === 'bell' ? -1.6 : .75)); h.gq.multiply(Q2); if (h.spin < 1) { Q2.setFromAxisAngle(tmp.set(0, 1, 0), ease(h.spin) * 6.28318); h.gq.multiply(Q2); }
      kick.set(0, h.rec * .1, h.rec * .8 * size).applyQuaternion(h.gq); h.gun.position.copy(h.gp).add(kick); h.gun.quaternion.copy(h.gq); h.gun.scale.setScalar(size); h.gun.castShadow = !near; if (K.kind === 'bell') { h.gun.visible = h.gone <= 0; }
      // the hand goes round the grip: the middle of the palm sits on it
      Q.copy(mirror(K.kind === 'bell' ? RAISE : HOLD)); A.size = size; const bell = K.kind === 'bell'; A.pose = mixPose(A.pose, bell && h.gone > 0 ? POSE.open : POSE.gun, 1); if (bell && h.gone <= 0) A.pose[1] = [1.05, .05, 1.35, .75]; else if (!bell) A.pose[1] = mixPose([[.42, .12, .6, .3]], [[.55, .12, 1.15, .6]], clamp(h.fl * 1.5, 0, 1))[0];
      A.q.copy(h.gq).multiply(Q); A.pos.set(0, -.84, -.2); A.pos.applyQuaternion(Q).multiplyScalar(size).applyQuaternion(h.gq).add(h.gun.position);
      if (near) { S.set(-1.4, -3.6, .6); cam.localToWorld(S); h.g.worldToLocal(S); } else S.set(-5.2, 1.4, 10); A.place(S, tmp2.set(-.5, -1, .2).clone());
      const fl = h.flash; fl.visible = h.fl > .02 && K.kind !== 'bell'; if (fl.visible) { fl.position.copy(h.tip).multiplyScalar(size).applyQuaternion(h.gun.quaternion).add(h.gun.position); fl.scale.setScalar(size * (K.kind === 'spray' ? 1.3 : 2.4) * (.7 + .5 * h.fl)); if (cam) { cam.getWorldQuaternion(cq); fl.quaternion.copy(gi).multiply(cq); } fl.material.uniforms.k.value = h.fl; }
    }
    function update(dt) { time += dt; prop.userData.u.uT.value = time; for (const s of ['w', 'b']) if (side[s]) { mover(side[s], dt); shooter(side[s], dt); } }
    H.dispose = () => { dead = true; world.scene.remove(all); all.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); };
    H.side = side; H.ready = load().catch(e => { dead = true; if (typeof console !== 'undefined') console.warn('hands', e); }); return H; // the game goes on without hands
  }

  root.DFHands = { create, HEAD, LEN, POSE, GUNS };
})(typeof window !== 'undefined' ? window : globalThis);
