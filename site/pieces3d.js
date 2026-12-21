// site/pieces3d.js: the 3D pieces for the game's 3D board (site/board3d.js), one solid model for every figure in
// site/kits.js. Load it after kits.js or before it, and before the first 3D board is made.
//
// Each figure's outline is blown up into a rounded solid, thick where the outline is wide and thin where it is narrow,
// so a pawn's head becomes a ball, a mitre a cone and a crown's points thin spikes, and the kit's own picture is painted
// on it. So a set looks the same in 2D and 3D, every piece keeps its own silhouette, and a new kit needs no extra 3D work.
//
//   ChessTwoPieces3D.model(T, kitId, type)          { geo, top }: the solid and its height. T is Three.js
//   ChessTwoPieces3D.skin(T, kitId, type, side)     its picture as a texture (null where there is no canvas, as in tests)
//   ChessTwoPieces3D.ink(kitId, type, side)         the colour of its outline
//   ChessTwoPieces3D.GLOW                           how much a kit shines by itself, 0 to 1
//   ChessTwoPieces3D.VERT, FRAG, INK_VERT, INK_FRAG the shaders (the uniforms board3d.js already drives, and uMap)
;(function (root) {
  'use strict';
  // the outline is read on a grid, in the hitbox units of kits.js: x -1.1 to 1.1, y -1.34 (up) to .9 (down)
  const X0 = -1.12, Y0 = -1.36, STEP = 0.05, NX = 46, NY = 46, FINE = 2;
  const SCALE = 0.6, FOOT = 0.8, FLOOR = 0.7; // SCALE: hitbox units to the board's model units; below FLOOR an edge is the foot
  // how thick: [depth, limit]. No limit gives balls and cones; a limit gives flatter faces and squarer edges (the tower)
  const DEPTH = { p: [1, 0], n: [0.85, 0.5], b: [1, 0], r: [1.7, 0.42], q: [0.95, 0], k: [0.95, 0] };
  const kits = () => root.ChessTwoKits;
  const cache = {};

  // is a point inside any solid part (or on a thick line of the drawing)?
  function insideTest(parts) {
    const polys = [], lines = [];
    for (const q of parts) for (const p of q.p) {
      if (q.f && p.length > 2) { let a = 9, b = 9, c = -9, d = -9; for (const v of p) { a = Math.min(a, v[0]); b = Math.min(b, v[1]); c = Math.max(c, v[0]); d = Math.max(d, v[1]); } polys.push([p, a, b, c, d]); }
      if (q.s && q.w > 0.05) lines.push([q.f ? p.concat([p[0]]) : p, q.w / 2]);
    }
    return (x, y) => {
      for (const [p, a, b, c, d] of polys) {
        if (x < a || x > c || y < b || y > d) continue;
        let wn = 0; // nonzero, as canvas fills
        for (let i = 0, n = p.length; i < n; i++) {
          const s = p[i], e = p[(i + 1) % n], cr = (e[0] - s[0]) * (y - s[1]) - (x - s[0]) * (e[1] - s[1]);
          if (s[1] <= y) { if (e[1] > y && cr > 0) wn++; } else if (e[1] <= y && cr < 0) wn--;
        }
        if (wn) return true;
      }
      for (const [p, w] of lines) for (let i = 1; i < p.length; i++) {
        const ax = p[i - 1][0], ay = p[i - 1][1], dx = p[i][0] - ax, dy = p[i][1] - ay, l = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), ex = ax + dx * t - x, ey = ay + dy * t - y;
        if (ex * ex + ey * ey < w * w) return true;
      }
      return false;
    };
  }

  function build(parts, depth) {
    const inside = insideTest(parts), W = NX * FINE + 1, H = NY * FINE + 1, hs = STEP / FINE;
    const m = new Uint8Array(W * H), h = new Float32Array(W * H);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (inside(X0 + i * hs, Y0 + j * hs)) m[j * W + i] = 1;
    // blow it up: solve lap(h) = -4 inside, 0 outside, by over-relaxation; the surface is z = sqrt(h), a half ball over a disc
    const f = 4 * hs * hs;
    for (let it = 0; it < 90; it++) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i; if (m[k]) h[k] += 1.88 * ((h[k - 1] + h[k + 1] + h[k - W] + (m[k + W] || Y0 + j * hs < FLOOR ? h[k + W] : h[k]) + f) / 4 - h[k]); // the foot stays wide, so it stands flat
    }
    const pos = [], nor = [], uv = [], vert = new Map();
    // a corner of the solid: grid point (inside) or a point on the outline, on the front or back
    function corner(i, j) { return { x: X0 + i * STEP, y: Y0 + j * STEP, k: j * FINE * W + i * FINE, in: m[j * FINE * W + i * FINE] }; }
    const [deep, lim] = depth;
    function lift(k) { // depth and normal on the blown-up surface
      const s = Math.sqrt(Math.max(0, h[k])), e = lim ? Math.exp(-deep * s / lim) : 1, dn = m[k + W] || Y0 + Math.floor(k / W) * hs < FLOOR ? h[k + W] : h[k];
      return { z: lim ? lim * (1 - e) : deep * s, n: [-deep * e * (h[k + 1] - h[k - 1]) / (4 * hs), -deep * e * (dn - h[k - W]) / (4 * hs), s] };
    }
    function point(a, id) { const key = 'g' + id; let v = vert.get(key); if (!v) { v = Object.assign({ x: a.x, y: a.y }, lift(a.k)); vert.set(key, v); } return v; }
    function edge(a, b, key) { // where the outline crosses between an inside and an outside corner
      let v = vert.get(key); if (v) return v;
      const p = a.in ? a : b, q = a.in ? b : a; let lo = 0, hi = 1;
      for (let s = 0; s < 7; s++) { const t = (lo + hi) / 2; if (inside(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t)) lo = t; else hi = t; }
      const x = p.x + (q.x - p.x) * lo, y = p.y + (q.y - p.y) * lo;
      if (q.y > p.y && y > FLOOR) { v = Object.assign({ x, y }, lift(p.k)); vert.set(key, v); return v; } // the foot, flat on the board
      let nx = 0, ny = 0; for (let s = 0; s < 16; s++) { const c = Math.cos(s / 16 * 6.2832), d = Math.sin(s / 16 * 6.2832); if (!inside(x + c * 0.045, y + d * 0.045)) { nx += c; ny += d; } }
      const l = Math.hypot(nx, ny) || 1; v = { x, y, z: 0, n: [nx / l, ny / l, 0] }; vert.set(key, v); return v;
    }
    const put = (v, s) => { // s: 1 front, -1 back (the back a little flatter)
      const d = s > 0 ? 1 : 0.8, n = [v.n[0], -v.n[1], s * v.n[2] / d], l = Math.hypot(n[0], n[1], n[2]) || 1;
      pos.push(v.x * SCALE, (FOOT - v.y) * SCALE, s * v.z * d * SCALE); nor.push(n[0] / l, n[1] / l, n[2] / l); uv.push((v.x + 1.5) / 3, 1 - (v.y + 1.5) / 3);
    };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const c = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], ids = [j * 99 + i, j * 99 + i + 1, (j + 1) * 99 + i + 1, (j + 1) * 99 + i];
      if (!(c[0].in || c[1].in || c[2].in || c[3].in)) continue;
      const poly = [];
      for (let e = 0; e < 4; e++) { const n = (e + 1) % 4; if (c[e].in) poly.push(point(c[e], ids[e])); if (c[e].in !== c[n].in) poly.push(edge(c[e], c[n], 'e' + Math.min(ids[e], ids[n]) + (e % 2 ? 'v' : 'h'))); }
      for (let q = 1; q + 1 < poly.length; q++) for (const s of [1, -1]) { const t = [poly[0], poly[q], poly[q + 1]]; if (s > 0) t.reverse(); for (const v of t) put(v, s); }
    }
    return { pos, nor, uv };
  }

  function model(T, kitId, type) {
    const K = kits(); if (!K || !K.solidParts) return null;
    const key = (kitId || 'classic') + type; let c = cache[key];
    if (!c) { c = cache[key] = build(K.solidParts(kitId, type, 'w').parts, DEPTH[type] || DEPTH.p); c.top = 0; for (let i = 1; i < c.pos.length; i += 3) c.top = Math.max(c.top, c.pos[i]); for (const a of ['pos', 'nor', 'uv']) c[a] = new Float32Array(c[a]); }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(c.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(c.nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(c.uv, 2));
    geo.computeBoundingSphere();
    return { geo, top: c.top };
  }
  function skin(T, kitId, type, side) {
    const K = kits(); if (!K || !K.drawBare || typeof document === 'undefined') return null;
    const c = document.createElement('canvas'), S = 384; c.width = c.height = S;
    const g = c.getContext('2d'); if (!g) return null;
    // the picture, spread a little past its edge so no gap shows at the rim
    const u = S / 3; for (let i = 0; i < 8; i++) { g.save(); K.drawBare(g, type, side, S / 2 + Math.cos(i * 0.785) * 3, S / 2 + Math.sin(i * 0.785) * 3, u, kitId); g.restore(); }
    K.drawBare(g, type, side, S / 2, S / 2, u, kitId);
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  const ink = (kitId, type, side) => { const K = kits(); return K && K.solidParts ? K.solidParts(kitId, type, side).ink : '#000000'; };

  // lit like a painted figure: a key light from the upper left, a soft fill, a bright rim; glow lights a piece from inside
  const VERT = `
    varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec2 vUv;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = position; vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const CUT = `
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`;
  const FRAG = `
    uniform float uTime; uniform float uAlpha; uniform float uDis; uniform float uFlash; uniform float uSeed; uniform float uHit; uniform float uRise; uniform float uGlow; uniform float uPulse;
    uniform vec3 uB; uniform sampler2D uMap; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec2 vUv;` + CUT + `
    void main(){
      if (vL.y > uRise) discard;
      if (hash(floor(vL * 24.0) + uSeed) < uDis * 1.02) discard;
      vec4 t = texture2D(uMap, vUv); vec3 base = t.rgb / max(t.a, 0.35);
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      float key = max(0.0, dot(N, normalize(vec3(-0.45, 0.75, 0.6)))), fill = max(0.0, dot(N, normalize(vec3(0.7, 0.2, 0.5))));
      float rim = pow(1.0 - max(0.0, dot(N, V)), 2.6), spec = pow(max(0.0, dot(reflect(-normalize(vec3(-0.45, 0.75, 0.6)), N), V)), 28.0);
      vec3 lit = base * (0.36 + 0.6 * key + 0.16 * fill) + spec * 0.2 + uB * rim * 0.16;
      vec3 col = mix(lit, base * (1.0 + uPulse * 0.2 * sin(uTime * 1.4 + uSeed * 3.0)) + uB * rim * 0.5, uGlow);
      float cut = (1.0 - smoothstep(0.0, 0.06, uRise - vL.y)) * step(uRise, 2.4);
      col += cut * vec3(1.0, 0.85, 0.5) * 2.0 + uFlash * vec3(1.0, 0.92, 0.75) * 0.45;
      col = mix(col, vec3(1.0, 0.3, 0.22) * (0.6 + key), uHit * 0.7);
      gl_FragColor = vec4(col, clamp(uAlpha * 1.2, 0.0, 1.0));
    }`;
  // the outline: the same solid, a little fatter on the screen, seen from inside
  const INK_VERT = `
    uniform float uWide; varying vec3 vL;
    void main(){ vL = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vec2 n = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy; p.xy += n / max(length(n), 0.0001) * uWide * p.w; p.z += 0.00003 * p.w; gl_Position = p; }`;
  const INK_FRAG = `
    uniform float uAlpha; uniform float uDis; uniform float uSeed; uniform float uRise; uniform vec3 uInk; varying vec3 vL;` + CUT + `
    void main(){ if (vL.y > uRise || hash(floor(vL * 24.0) + uSeed) < uDis * 1.02) discard; gl_FragColor = vec4(uInk, clamp(uAlpha * 1.2, 0.0, 1.0)); }`;

  const GLOW = { neon_grid: 0.75, biolume: 0.55, stained_glass: 0.25 }; // kits that shine by themselves

  root.ChessTwoPieces3D = { GLOW, model, skin, ink, VERT, FRAG, INK_VERT, INK_FRAG };
})(typeof window !== 'undefined' ? window : globalThis);
