// site/board3d.js: the game page's 3D board view (chess-two/index.html, the "2D / 3D" switch).
// A holographic slab in perspective with lathe-turned hologram pieces rising out of it, in the same family as
// the landing hero (site/landing3d.js): fresnel and scanline shaders, a teal emissive grid, gold and teal light.
//
// The page stays in charge of the game. Every frame it draws the board's markings (hints, lines, aim, effects)
// onto `surface`, a flat 2D canvas this view lays over the slab, then calls render(state) with the live pieces.
// Input: toView(clientX, clientY) raycasts a pointer onto the board plane and returns board coordinates in the
// viewer's frame (the same numbers the 2D canvas would give), so the page's aim and launch code is unchanged.
// Needs Three.js r147 as window.THREE. create() returns null when WebGL is unavailable; the page then stays 2D.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ================= kit looks =================
  // a: body colour, b: highlight, c: the iridescent edge tint. Each kit gets its own shape language too:
  // seg (lathe sides), flat (faceted normals), solid (body opacity), scan (scanline density, 0 = none),
  // fr (fresnel falloff), edge (outline strength), pulse (breathing glow), teeth (a turning gear on the pad).
  const BASE_STYLE = { seg: 40, flat: false, solid: 0.075, scan: 70, fr: 1.8, edge: 0.18, pulse: 0, teeth: 0, ring: 0.45 };
  const STYLES = {
    holo: { w: ['#d9a440', '#ffeec4', '#8fbfe8'], b: ['#1fd6c0', '#b8fff0', '#4a98ff'] },
    // the default pieces in 3D: solid ivory and ebony with a brass rim light (only some kits are holograms now)
    classic: { w: ['#f2eee2', '#fff8e8', '#cfc6ae'], b: ['#3a332c', '#a08a6a', '#1c1814'], solidMat: true, solid: 1, scan: 0, fr: 2.2, edge: 0.06 },
    neon_grid: { w: ['#ff2bd6', '#ffd0f6', '#8a5cff'], b: ['#00eaff', '#d2ffff', '#3d7bff'], seg: 16, solid: 0.03, scan: 150, fr: 1.2, edge: 0.75 },
    stained_glass: { w: ['#f1c40f', '#fff6d0', '#e8943a'], b: ['#4169e1', '#d6e2ff', '#9b59b6'], seg: 9, flat: true, solid: 0.2, scan: 0, fr: 1.4, edge: 0.3, solidMat: true,
      jewels: { w: ['#e8943a', '#f1c40f', '#ff6b6b', '#f39c12'], b: ['#4169e1', '#2ecc71', '#9b59b6', '#1abc9c'] } },
    clockwork: { w: ['#c98a3a', '#ffdca8', '#9a6418'], b: ['#4f7fa6', '#cfe2f2', '#b87333'], seg: 24, solid: 0.2, scan: 0, fr: 1.25, edge: 0.2, teeth: 14, solidMat: true },
    biolume: { w: ['#00e5c8', '#b0fff6', '#00a88f'], b: ['#b061ff', '#efdcff', '#6d28d9'], seg: 40, solid: 0.06, scan: 0, fr: 2.3, edge: 0.08, pulse: 0.3 },
    origami: { w: ['#f5d76e', '#fff3c4', '#e8b830'], b: ['#ff5a44', '#ffd2c8', '#c0392b'], seg: 6, flat: true, solid: 0.26, scan: 0, fr: 1.1, edge: 0.5, solidMat: true }
  };
  function hashHue(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 360) / 360; }
  function styleFor(id, def) {
    let s;
    if (def && def.palette3d && typeof def.palette3d === 'object') s = Object.assign({}, STYLES.holo, def.palette3d); // a kit can bring its own
    else if (STYLES[id]) s = STYLES[id];
    else if (!id) s = STYLES.classic;
    else { // an unknown kit still looks its own: two hues picked from its id
      const T = root.THREE, h = hashHue(id), col = (hh, sat, l) => '#' + new T.Color().setHSL(((hh % 1) + 1) % 1, sat, l).getHexString();
      s = { w: [col(h, 0.85, 0.62), col(h, 0.9, 0.9), col(h + 0.12, 0.8, 0.7)], b: [col(h + 0.5, 0.85, 0.55), col(h + 0.5, 0.9, 0.88), col(h + 0.62, 0.8, 0.65)], seg: 12 + Math.round(h * 20) };
    }
    const extra = def ? { shape: typeof def.shape3d === 'string' ? def.shape3d : '', solidMat: !!def.solid3d || !!s.solidMat, emblem: !!def.emblem3d, art: def.art3d && def.drawKitPiece ? def : null } : {};
    return Object.assign({}, BASE_STYLE, s, extra, { id: id || 'classic' });
  }

  // ================= shaders =================
  const HOLO_V = `
    uniform float uTime; uniform float uGlitch; varying vec3 vN; varying vec3 vW; varying vec3 vL;
    void main(){
      vec3 p = position;
      float row = floor(p.y * 16.0 + floor(uTime * 9.0));
      p.x += (fract(sin(row * 12.9898) * 43758.5453) - 0.5) * 0.12 * uGlitch;
      vec4 w = modelMatrix * vec4(p, 1.0);
      vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const HOLO_F = `
    uniform float uTime; uniform float uAlpha; uniform float uDis; uniform float uFlash; uniform float uSeed; uniform float uHit;
    uniform float uRise; uniform float uSolid; uniform float uScan; uniform float uFr; uniform float uPulse;
    uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; varying vec3 vN; varying vec3 vW; varying vec3 vL;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    void main(){
      if (vL.y > uRise) discard;
      float n = noise(vL * 11.0 + uSeed) * 0.7 + noise(vL * 27.0 - uSeed) * 0.3;
      if (n < uDis * 1.05) discard;
      vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
      float fr = pow(1.0 - abs(dot(N, V)), uFr);
      float scan = uScan > 0.0 ? 0.86 + 0.14 * sin(vW.y * uScan - uTime * 2.0) : 1.0;
      float bp = fract(vL.y * 0.55 - uTime * 0.32);
      float band = smoothstep(0.0, 0.05, bp) * (1.0 - smoothstep(0.05, 0.12, bp));
      float ir = 0.5 + 0.5 * sin(fr * 7.0 + vW.y * 2.2 + uTime * 0.9 + uSeed);
      vec3 col = mix(uA, mix(uB, uC, ir), clamp(fr * 1.2, 0.0, 1.0));
      float breathe = 1.0 + uPulse * 0.3 * sin(uTime * 1.2 + uSeed * 3.0);
      float a = ((uSolid + fr * 1.05) * scan + band * 0.18) * breathe;
      float edge = (1.0 - smoothstep(0.0, 0.07, n - uDis * 1.05)) * step(0.001, uDis);
      float cut = (1.0 - smoothstep(0.0, 0.06, uRise - vL.y)) * step(uRise, 2.4);
      col = col * (0.5 + fr * 1.4) + band * uB * 0.2 + (edge + cut) * vec3(1.0, 0.85, 0.5) * 2.5 + uFlash * vec3(1.0, 0.92, 0.75) * 0.8;
      col = mix(col, vec3(1.0, 0.28, 0.2) * (0.7 + fr * 1.6), uHit);
      a += edge + cut + uFlash * 0.35 + uHit * 0.15;
      gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uAlpha);
    }`;
  // solid figures (the Dinosaurs kit): lit, opaque, with the hologram's rise, dissolve, flash and hit effects
  const SOLID_F = `
    uniform float uTime; uniform float uAlpha; uniform float uDis; uniform float uFlash; uniform float uSeed; uniform float uHit;
    uniform float uRise; uniform float uSolid; uniform float uScan; uniform float uFr; uniform float uPulse;
    uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; varying vec3 vN; varying vec3 vW; varying vec3 vL;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main(){
      if (vL.y > uRise) discard;
      float n = hash(floor(vL * 24.0) + uSeed);
      if (n < uDis * 1.02) discard;
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
      if (dot(N, V) < 0.0) N = -N;
      float key = max(0.0, dot(N, normalize(vec3(0.4, 0.9, 0.5)))), fill = max(0.0, dot(N, normalize(vec3(-0.6, 0.3, -0.4))));
      float rim = pow(1.0 - abs(dot(N, V)), uFr);
      float belly = smoothstep(0.1, 0.6, vL.y);
      vec3 col = mix(uC, uA, belly) * (0.28 + 0.85 * key + 0.25 * fill) + uB * rim * 0.45;
      float cut = (1.0 - smoothstep(0.0, 0.06, uRise - vL.y)) * step(uRise, 2.4);
      col += cut * vec3(1.0, 0.85, 0.5) * 2.0 + uFlash * vec3(1.0, 0.92, 0.75) * 0.6;
      col = mix(col, vec3(1.0, 0.3, 0.22) * (0.6 + key), uHit * 0.8);
      gl_FragColor = vec4(col, clamp(uAlpha * 1.2, 0.0, 1.0));
    }`;
  // the projection pad under each piece: a pool of light, its ring, a cooldown arc, a selection ring, an optional gear
  const PAD_V = `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const PAD_F = `
    uniform float uTime; uniform float uAlpha; uniform float uSel; uniform float uReady; uniform float uProg; uniform float uTeeth;
    uniform float uHit; uniform float uRing; uniform vec3 uCol; uniform vec3 uHi; varying vec2 vP;
    void main(){
      float r = length(vP), a = atan(vP.y, vP.x);
      float pool = exp(-r * r * 9.0) * 0.38;
      float ring = 1.0 - smoothstep(0.0, 0.03, abs(r - uRing));
      if (uTeeth > 0.0) ring += (1.0 - smoothstep(0.0, 0.035, abs(r - uRing - 0.07))) * step(0.25, sin(a * uTeeth + uTime * 0.7)) * 0.7;
      float glow = exp(-pow((r - uRing) * 9.0, 2.0)) * 0.25 * uReady;
      float sel = (1.0 - smoothstep(0.0, 0.03, abs(r - uRing - 0.17))) * step(0.0, sin(a * 9.0 - uTime * 3.0)) * uSel;
      float prog = 0.0, track = 0.0;
      if (uProg >= 0.0){
        float k = fract(0.25 - a / 6.2831853);
        float band = 1.0 - smoothstep(0.0, 0.035, abs(r - uRing - 0.08));
        prog = band * step(k, uProg); track = band * 0.25;
      }
      vec3 col = uCol * (pool + ring * (0.35 + 0.4 * uReady) + glow + track) + uHi * (sel * 1.3 + prog * 1.1);
      col = mix(col, vec3(1.0, 0.3, 0.2) * (pool * 1.4 + ring + 0.5 * exp(-r * r * 4.0)), uHit);
      gl_FragColor = vec4(col, uAlpha);
    }`;
  const CONE_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const CONE_F = `uniform float uTime; uniform float uAlpha; uniform vec3 uCol; varying vec2 vUv;
    void main(){
      float s = 0.55 + 0.45 * sin(vUv.x * 150.0 + uTime * 1.5) * sin(vUv.x * 37.0 - uTime);
      float a = pow(1.0 - vUv.y, 2.2) * 0.2 * s * uAlpha;
      gl_FragColor = vec4(uCol, a);
    }`;
  // the slab's top: guide lines, intersection dots, a turning brass border, a slow sweep, and the page's markings
  const BOARD_V = `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const BOARD_F = `
    uniform float uTime; uniform sampler2D uTex; uniform vec4 uW[4]; uniform vec3 uEm; uniform vec3 uBr; uniform vec3 uSlab; varying vec2 vP;
    float guide(float c, float along){
      float d = abs(fract(c + 0.5) - 0.5);
      return (1.0 - smoothstep(0.006, 0.02, d)) * smoothstep(0.25, 0.35, abs(fract(along * 4.0) - 0.5));
    }
    void main(){
      vec2 p = vP; float m = max(abs(p.x), abs(p.y)); float r = length(p);
      float inside = 1.0 - smoothstep(3.995, 4.005, m);
      float g = (guide(p.x, p.y) + guide(p.y, p.x)) * inside;
      vec2 f = abs(fract(p + 0.5) - 0.5);
      float dots = (1.0 - smoothstep(0.018, 0.04, length(f))) * inside;
      float bd = abs(m - 4.0);
      float border = (1.0 - smoothstep(0.0, 0.03, bd)) * (0.88 + 0.12 * sin(atan(p.y, p.x) * 24.0 - uTime * 0.4)) + 0.4 * exp(-bd * 9.0);
      float sr = fract(uTime * 0.07) * 7.0;
      float sweep = exp(-pow((r - sr) * 2.5, 2.0)) * (1.0 - sr / 7.0) * inside;
      float scan = 0.97 + 0.03 * sin(p.y * 46.0 - uTime * 1.0);
      float w = 0.0;
      for (int i = 0; i < 4; i++){
        float age = uTime - uW[i].z;
        if (age > 0.0 && age < 1.4){
          float rr = length(p - uW[i].xy);
          w += (exp(-pow((rr - age * 3.4) * 5.0, 2.0)) + exp(-rr * rr * 3.0) * max(0.0, 1.0 - age / 0.35)) * (1.0 - age / 1.4) * uW[i].w;
        }
      }
      vec3 em = uEm, br = uBr;
      vec3 slab = uSlab + em * 0.05 * exp(-r * r * 0.04);
      vec3 col = slab * inside + em * (g * 0.5 + dots * 0.55 + sweep * 0.05 + exp(-r * r * 0.05) * 0.1) * scan + br * border * 0.55 + vec3(1.0, 0.86, 0.6) * w * 0.7;
      vec4 t = texture2D(uTex, vec2((p.x + 4.0) / 8.0, 1.0 - (p.y + 4.0) / 8.0)) * inside;
      col = mix(col, t.rgb * 1.15, t.a * 0.92) + t.rgb * t.a * 0.12;
      gl_FragColor = vec4(col, 1.0);
    }`;
  // the slab's glassy sides, and a faint grid floor that fades into the dark below it
  const SIDE_V = `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const SIDE_F = `uniform float uTime; varying vec3 vL;
    void main(){
      float k = clamp((vL.y + 0.42) / 0.42, 0.0, 1.0);
      float lines = 0.85 + 0.15 * sin((vL.x + vL.z) * 30.0 + uTime * 0.6);
      vec3 col = vec3(0.16, 0.62, 0.52) * (0.12 + 0.55 * pow(k, 5.0)) * lines + vec3(0.95, 0.76, 0.36) * 0.4 * smoothstep(0.93, 1.0, k);
      gl_FragColor = vec4(col, 0.85);
    }`;
  const FLOOR_F = `uniform float uTime; varying vec2 vP;
    void main(){
      vec2 f = abs(fract(vP + 0.5) - 0.5);
      float g = (1.0 - smoothstep(0.0, 0.025, min(f.x, f.y)));
      float r = length(vP);
      float fade = exp(-r * r * 0.012) * (1.0 - smoothstep(4.2, 4.6, max(abs(vP.x), abs(vP.y))) * 0.0);
      float pool = exp(-r * r * 0.03);
      vec3 col = vec3(0.16, 0.62, 0.52) * (g * 0.16 * fade + pool * 0.08);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const RIB_V = `attribute float aU; attribute float aV; varying float vU; varying float vV; void main(){ vU = aU; vV = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const RIB_F = `uniform float uTime; uniform float uAlpha; uniform float uLen; uniform vec3 uCol; varying float vU; varying float vV;
    void main(){
      float core = 1.0 - smoothstep(0.0, 0.45, abs(vV));
      float halo = 1.0 - smoothstep(0.0, 1.0, abs(vV));
      float dash = step(0.45, fract(vU * uLen * 2.6 - uTime * 2.4));
      float ends = smoothstep(0.0, 0.04, vU) * (1.0 - smoothstep(0.92, 1.0, vU) * 0.4);
      vec3 col = uCol * (core * (0.55 + 0.6 * dash) + halo * 0.35) + vec3(1.0) * core * dash * 0.25;
      gl_FragColor = vec4(col, uAlpha * ends);
    }`;
  const PTS_V = `attribute float aLife; attribute float aSize; attribute vec3 aCol; uniform float uPx; uniform float uK; varying vec3 vC; varying float vA;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = aCol; vA = aLife;
      gl_PointSize = aSize * uPx * (uK / max(-mv.z, 0.1)) * step(0.001, aLife); gl_Position = projectionMatrix * mv; }`;
  const PTS_F = `varying vec3 vC; varying float vA;
    void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA;
      gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.25, 0.0, d) * 0.7), a); }`;

  // ================= piece shapes (lathe profiles, as on the landing page) =================
  const PROFILE_BASE = [[0, 0], [0.4, 0], [0.41, 0.05], [0.37, 0.09], [0.33, 0.12], [0.36, 0.155], [0.36, 0.18], [0.28, 0.22]];
  const arc = (cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const HEIGHT = { p: 0.95, n: 1.3, b: 1.32, r: 1.1, q: 1.5, k: 1.88 };

  function makeGeos(T) {
    const cache = {};
    function lathe(pts, seg) { return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(r, 0), y)), seg); }
    function box(w, h, d, x, y, z, ry, rz) { const g = new T.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); }
    function knightHead(fine) {
      const s = new T.Shape(), pts = [[-0.22, 0.28], [-0.25, 0.62], [-0.19, 0.92], [-0.07, 1.12], [0.0, 1.27], [0.07, 1.13], [0.17, 1.03],
        [0.3, 0.86], [0.37, 0.72], [0.31, 0.63], [0.17, 0.66], [0.06, 0.6], [0.14, 0.45], [0.22, 0.28]];
      s.moveTo(pts[0][0], pts[0][1]);
      if (fine) s.splineThru(pts.slice(1).map(([x, y]) => new T.Vector2(x, y)));
      else for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
      s.lineTo(pts[0][0], pts[0][1]);
      const g = new T.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: fine ? 2 : 1, curveSegments: fine ? 6 : 2, steps: 1 });
      // the mane: a ridge of small blocks down the back of the neck
      return [g.translate(0, 0, -0.09)].concat([0, 1, 2, 3].map(i => box(0.07, 0.11, 0.24, -0.2 + i * 0.045, 0.62 + i * 0.13, 0, 0, -0.5 + i * 0.1)));
    }
    // Dinosaurs (kits.js 'dinosaurs'): pawn Compsognathus, knight Velociraptor, bishop Pachycephalosaurus, rook
    // Ankylosaurus, queen Spinosaurus, king Tyrannosaurus rex. Facing +x, like the knight's head, so they turn the same way.
    function ell(rx, ry, rz, x, y, z, seg) { return new T.SphereGeometry(1, seg, Math.max(4, seg >> 1)).scale(rx, ry, rz).translate(x, y, z); }
    function ellR(rx, ry, rz, x, y, z, seg, rot) { return new T.SphereGeometry(1, seg, Math.max(4, seg >> 1)).scale(rx, ry, rz).rotateZ(rot || 0).translate(x, y, z); }
    function limb(r0, r1, len, x, y, z, rz, rx) { const g = new T.CylinderGeometry(r1, r0, len, 6).translate(0, -len / 2, 0); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g.translate(x, y, z); }
    function cone(r, len, x, y, z, rz, seg) { const g = new T.ConeGeometry(r, len, seg || 6); if (rz) g.rotateZ(rz); return g.translate(x, y, z); }
    function biped(o, seg) { // o: size k, body height y, head offset, tail length, leg height, lean
      const k = o.k, y = o.y, out = [];
      out.push(ell(0.24 * k, 0.17 * k, 0.15 * k, 0, y, 0, seg));                                   // body
      out.push(cone(0.12 * k, o.tail * k, -(0.2 + o.tail / 2) * k, y + 0.03 * k, 0, Math.PI / 2 - 0.12, seg)); // tail
      out.push(limb(0.07 * k, 0.06 * k, o.neck * k, 0.17 * k, y + 0.06 * k, 0, Math.PI - 0.75)); // up and forward            // neck
      const hx = 0.17 * k + Math.sin(0.75) * o.neck * k, hy = y + 0.06 * k + Math.cos(0.75) * o.neck * k;
      out.push(ell(o.head * k, o.head * 0.78 * k, o.head * 0.7 * k, hx + o.head * 0.5 * k, hy, 0, seg)); // head
      out.push(ell(o.head * 0.9 * k, o.head * 0.42 * k, o.head * 0.5 * k, hx + o.head * 1.35 * k, hy - o.head * 0.25 * k, 0, seg)); // snout
      for (const zz of [-1, 1]) {
        out.push(limb(0.07 * k, 0.045 * k, y - 0.02, 0.02 * k, y, zz * 0.08 * k, 0.12));             // legs
        out.push(new T.BoxGeometry(0.16 * k, 0.04, 0.07 * k).translate(0.07 * k, 0.03, zz * 0.08 * k)); // feet
        if (o.arms) out.push(limb(0.025 * k, 0.02 * k, o.arms * k, 0.2 * k, y - 0.02 * k, zz * 0.1 * k, 0.9));
      }
      return { out, hx, hy };
    }
    function twigs(type) {
      const h = (HEIGHT[type] || 1.2) * 0.86, out = [], n = { p: 2, n: 3, b: 3, r: 3, q: 4, k: 4 }[type] || 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.6, y = h * (0.45 + 0.4 * ((i * 37) % 10) / 10), len = 0.16 + 0.04 * (i % 2);
        const tw = new T.CylinderGeometry(0.008, 0.014, len, 4).translate(0, len / 2, 0).rotateZ(-0.9).rotateY(-a).translate(Math.cos(a) * 0.16, y, Math.sin(a) * 0.16);
        const tip = [Math.cos(a) * (0.16 + len * 0.78), y + len * 0.62, Math.sin(a) * (0.16 + len * 0.78)];
        out.push(tw, new T.SphereGeometry(0.07, 6, 4).scale(1.4, 0.35, 0.8).rotateY(-a).translate(tip[0], tip[1], tip[2]),
          new T.SphereGeometry(0.055, 6, 4).scale(1.4, 0.35, 0.8).rotateY(-a + 1).translate(tip[0] * 0.85, tip[1] - 0.05, tip[2] * 0.85));
      }
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.2; out.push(new T.CylinderGeometry(0.01, 0.02, 0.22, 4).translate(0, 0.11, 0).rotateZ(-1.35).rotateY(-a).translate(Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3)); } // roots
      return out;
    }
    function crown(x, y, r) { return [0, 1, 2, 3, 4].map(i => cone(0.03, 0.1, x + Math.cos(i * TAU / 5) * r, y, Math.sin(i * TAU / 5) * r, 0, 4)).concat([new T.CylinderGeometry(r, r, 0.04, 10, 1, true).translate(x, y - 0.05, 0)]); }
    const dino = {
      p: seg => biped({ k: 1.0, y: 0.42, neck: 0.22, head: 0.08, tail: 0.5, arms: 0.08 }, seg).out,
      n: seg => { const b = biped({ k: 1.05, y: 0.55, neck: 0.25, head: 0.1, tail: 0.6, arms: 0.14 }, seg);
        return b.out.concat([cone(0.025, 0.12, 0.17, 0.12, 0.09, -0.6, 4), cone(0.025, 0.12, 0.17, 0.12, -0.09, -0.6, 4)]); }, // sickle claws
      b: seg => { const b = biped({ k: 1.1, y: 0.55, neck: 0.26, head: 0.12, tail: 0.5, arms: 0.08 }, seg);
        return b.out.concat([ell(0.13, 0.12, 0.11, b.hx + 0.05, b.hy + 0.09, 0, seg)]); },             // the domed head, the bishop's mitre
      r: seg => {
        const out = [ell(0.4, 0.17, 0.27, 0, 0.36, 0, seg), cone(0.1, 0.55, -0.62, 0.32, 0, Math.PI / 2, seg), ell(0.12, 0.09, 0.13, -0.92, 0.3, 0, seg),
          ell(0.13, 0.1, 0.11, 0.46, 0.34, 0, seg)];
        for (const [x, z] of [[0.25, 0.16], [0.25, -0.16], [-0.22, 0.16], [-0.22, -0.16]]) out.push(limb(0.07, 0.06, 0.26, x, 0.28, z));
        for (let i = 0; i < 5; i++) for (const zz of [-1, 1]) out.push(cone(0.05, 0.14, -0.3 + i * 0.15, 0.5, zz * 0.14, zz * 0.5, 4).rotateX(zz * 0.6));
        return out;
      },
      q: seg => { const b = biped({ k: 1.15, y: 0.6, neck: 0.28, head: 0.1, tail: 0.65, arms: 0.12 }, seg);
        const sail = new T.Shape(); sail.moveTo(-0.32, 0); for (let i = 0; i <= 10; i++) { const t = i / 10; sail.lineTo(-0.32 + t * 0.6, Math.sin(t * Math.PI) * 0.4 + (i % 2 ? 0.03 : 0)); } sail.lineTo(0.28, 0);
        const sg = new T.ExtrudeGeometry(sail, { depth: 0.03, bevelEnabled: false, curveSegments: 2 }).translate(0, b.out.length ? 0.72 : 0.7, -0.015);
        return b.out.concat([sg], crown(b.hx + 0.06, b.hy + 0.16, 0.06)); },
      k: seg => { const b = biped({ k: 1.35, y: 0.72, neck: 0.18, head: 0.13, tail: 0.6, arms: 0.05 }, seg);
        return b.out.concat(crown(b.hx + 0.1, b.hy + 0.2, 0.08)); }
    };
    // Arctic (kits.js 'arctic'): pawn penguin, knight arctic fox, bishop snowy owl, rook seal, queen orca, king polar bear.
    const arctic = {
      p: seg => [ell(0.17, 0.27, 0.15, 0, 0.3, 0, seg), ell(0.12, 0.12, 0.12, 0, 0.63, 0, seg), cone(0.035, 0.1, 0.14, 0.62, 0, -Math.PI / 2, 5),
        ell(0.05, 0.14, 0.03, 0, 0.32, 0.15, seg).rotateY(0), ell(0.03, 0.12, 0.07, 0, 0.32, -0.16, seg), ell(0.03, 0.12, 0.07, 0, 0.32, 0.16, seg),
        new T.BoxGeometry(0.12, 0.03, 0.1).translate(0.05, 0.02, -0.06), new T.BoxGeometry(0.12, 0.03, 0.1).translate(0.05, 0.02, 0.06)],
      n: seg => { const out = [ellR(0.24, 0.11, 0.1, 0, 0.46, 0, seg, 0.3), ell(0.11, 0.09, 0.09, 0.24, 0.62, 0, seg), cone(0.035, 0.12, 0.38, 0.6, 0, -Math.PI / 2, 5),
          cone(0.035, 0.1, 0.22, 0.74, 0.05, 0, 4), cone(0.035, 0.1, 0.22, 0.74, -0.05, 0, 4), ellR(0.26, 0.11, 0.11, -0.34, 0.5, 0, seg, 0.6)];
        for (const [x, z, a] of [[0.12, 0.06, -0.5], [0.12, -0.06, -0.5], [-0.14, 0.06, 0.5], [-0.14, -0.06, 0.5]]) out.push(limb(0.025, 0.02, 0.4, x, 0.42, z, a));
        return out; },
      b: seg => [ell(0.2, 0.26, 0.19, 0, 0.36, 0, seg), ell(0.17, 0.15, 0.16, 0, 0.7, 0, seg), cone(0.03, 0.07, 0.16, 0.67, 0, -Math.PI / 2, 4),
        ell(0.06, 0.2, 0.15, 0, 0.36, 0.17, seg), ell(0.06, 0.2, 0.15, 0, 0.36, -0.17, seg), new T.CylinderGeometry(0.2, 0.22, 0.08, 10).translate(0, 0.04, 0)],
      r: seg => [ell(0.42, 0.13, 0.17, -0.05, 0.14, 0, seg), ell(0.13, 0.11, 0.11, 0.35, 0.3, 0, seg), ell(0.1, 0.05, 0.08, 0.47, 0.28, 0, seg),
        cone(0.12, 0.2, -0.52, 0.1, 0, Math.PI / 2, 5), ell(0.12, 0.03, 0.06, 0.05, 0.05, 0.17, seg), ell(0.12, 0.03, 0.06, 0.05, 0.05, -0.17, seg)],
      q: seg => { // an orca breaching from a hole in the ice
        const out = [new T.CylinderGeometry(0.4, 0.42, 0.05, 16).translate(0, 0.025, 0), ellR(0.17, 0.46, 0.16, 0.02, 0.5, 0, seg, -0.45),
          ellR(0.1, 0.06, 0.12, 0.26, 0.92, 0, seg, -0.45), ellR(0.07, 0.05, 0.1, -0.15, 0.12, 0, seg, 0.5)];
        const fin = new T.Shape(); fin.moveTo(-0.09, 0); fin.lineTo(-0.04, 0.3); fin.lineTo(0.09, 0); fin.lineTo(-0.09, 0);
        out.push(new T.ExtrudeGeometry(fin, { depth: 0.035, bevelEnabled: false }).rotateZ(0.5).translate(-0.12, 0.62, -0.017));
        return out.concat(crown(0.22, 1.02, 0.06)); },
      k: seg => { const out = [ell(0.34, 0.24, 0.24, -0.04, 0.5, 0, seg), ell(0.15, 0.13, 0.13, 0.36, 0.6, 0, seg), ell(0.07, 0.05, 0.06, 0.5, 0.56, 0, seg),
          ell(0.04, 0.04, 0.03, 0.34, 0.74, 0.08, seg), ell(0.04, 0.04, 0.03, 0.34, 0.74, -0.08, seg)];
        for (const [x, z] of [[0.18, 0.13], [0.18, -0.13], [-0.24, 0.13], [-0.24, -0.13]]) out.push(limb(0.08, 0.07, 0.34, x, 0.36, z));
        return out.concat(crown(0.36, 0.84, 0.07)); }
    };
    const parts = {
      p: seg => [lathe(PROFILE_BASE.concat([[0.24, 0.26], [0.17, 0.42], [0.14, 0.52], [0.23, 0.56], [0.23, 0.6], [0.12, 0.63]], arc(0.77, 0.17, -1.0, Math.PI / 2, 14)), seg)],
      r: seg => [lathe(PROFILE_BASE.concat([[0.27, 0.25], [0.24, 0.5], [0.24, 0.72], [0.31, 0.77], [0.31, 0.98], [0.21, 0.98], [0.21, 0.9], [0, 0.9]]), seg)]
        .concat([0, 1, 2, 3, 4, 5].map(i => box(0.12, 0.11, 0.09, Math.cos(i * TAU / 6) * 0.26, 1.035, Math.sin(i * TAU / 6) * 0.26, -i * TAU / 6 + Math.PI / 2))),
      b: seg => [lathe(PROFILE_BASE.concat([[0.24, 0.25], [0.16, 0.55], [0.13, 0.74], [0.24, 0.78], [0.24, 0.81], [0.14, 0.84], [0.18, 0.9], [0.2, 0.97],
        [0.18, 1.05], [0.13, 1.12], [0.05, 1.18]], arc(1.25, 0.065, -1.2, Math.PI / 2, 8)), seg), box(0.4, 0.025, 0.42, 0, 1.0, 0, 0, 0.55)],
      n: seg => [lathe(PROFILE_BASE.concat([[0.3, 0.25], [0.3, 0.3], [0, 0.3]]), seg)].concat(knightHead(seg > 12)),
      q: seg => [lathe(PROFILE_BASE.concat([[0.26, 0.25], [0.17, 0.6], [0.14, 0.92], [0.26, 0.97], [0.26, 1.0], [0.16, 1.04], [0.18, 1.16], [0.28, 1.32],
        [0.25, 1.34], [0.14, 1.3], [0.05, 1.32]], arc(1.4, 0.08, -1.2, Math.PI / 2, 10)), seg)]
        .concat([0, 1, 2, 3, 4, 5, 6, 7].map(i => new T.SphereGeometry(0.045, 8, 6).translate(Math.cos(i * TAU / 8) * 0.27, 1.36, Math.sin(i * TAU / 8) * 0.27))),
      k: seg => [lathe(PROFILE_BASE.concat([[0.27, 0.25], [0.18, 0.64], [0.15, 0.98], [0.28, 1.03], [0.28, 1.06], [0.17, 1.1], [0.2, 1.22], [0.27, 1.36],
        [0.27, 1.4], [0.14, 1.44], [0.1, 1.5], [0, 1.5]]), seg), box(0.075, 0.36, 0.075, 0, 1.66, 0), box(0.26, 0.075, 0.075, 0, 1.7, 0)]
    };
    // one draw call per piece: merge the parts into a single non-indexed geometry (flat normals for faceted kits)
    function merge(list, flat) {
      const pos = [], nor = [];
      for (let g of list) {
        g = g.index ? g.toNonIndexed() : g;
        if (flat) g.computeVertexNormals();
        pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array);
      }
      const n = pos.reduce((s, a) => s + a.length, 0), P = new Float32Array(n), Nn = new Float32Array(n);
      let o = 0;
      pos.forEach((a, i) => { P.set(a, o); Nn.set(nor[i], o); o += a.length; });
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(P, 3));
      out.setAttribute('normal', new T.BufferAttribute(Nn, 3));
      out.computeBoundingSphere();
      list.forEach(g => g.dispose());
      return out;
    }
    return {
      get(type, style) {
        const key = type + ':' + style.seg + ':' + (style.flat ? 1 : 0) + ':' + (style.shape || '');
        if (!cache[key]) {
          const set = style.shape === 'dino' ? dino : style.shape === 'arctic' ? arctic : parts;
          let list = (set[type] || set.p)(style.seg);
          if (style.shape === 'grove') list = list.concat(twigs(type)); // living wood: twigs and leaves sprouting from each piece
          const body = merge(list, style.flat);
          cache[key] = { body, edges: new T.EdgesGeometry(body, style.flat ? 20 : 28) };
        }
        return cache[key];
      },
      dispose() { for (const k in cache) { cache[k].body.dispose(); cache[k].edges.dispose(); } }
    };
  }

  // ================= the view =================
  function create(host, opts) {
    opts = opts || {};
    const T = root.THREE;
    if (!T || !T.WebGLRenderer || !host) return null;
    const N = opts.N || 8, H0 = N / 2;
    const canvas = document.createElement('canvas');
    canvas.className = 'b3d';
    canvas.setAttribute('aria-hidden', 'true');
    const attrs = { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' };
    let gl = null;
    try { gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs); } catch (e) { gl = null; }
    if (!gl) return null;
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x050b0a, 1);
    host.insertBefore(canvas, host.firstChild);

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(34, 1, 0.1, 120);
    const uTime = { value: 0 };
    const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    const col = c => new T.Color(c);
    const GEO = makeGeos(T);

    function glowTex() {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(c);
    }
    const GLOW = glowTex();

    // ---- the page's markings, laid over the slab ----
    const SURF = opts.surface || 1024;
    const surface = document.createElement('canvas');
    surface.width = surface.height = SURF;
    const surfaceCtx = surface.getContext('2d');
    const surfTex = new T.CanvasTexture(surface);
    surfTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // ---- the slab ----
    const waves = [0, 1, 2, 3].map(() => new T.Vector4(0, 0, -99, 0));
    let wi = 0;
    const boardCols = { uEm: { value: col('#29a085') }, uBr: { value: col('#f2c25c') }, uSlab: { value: new T.Color(0.012, 0.045, 0.045) } };
    const boardMat = new T.ShaderMaterial({ uniforms: Object.assign({ uTime, uTex: { value: surfTex }, uW: { value: waves } }, boardCols), vertexShader: BOARD_V, fragmentShader: BOARD_F });
    let boardKey = '';
    const board = new T.Mesh(new T.PlaneGeometry(N + 0.7, N + 0.7).rotateX(-Math.PI / 2), boardMat);
    board.renderOrder = -3;
    const sides = new T.Mesh(new T.BoxGeometry(N + 0.7, 0.42, N + 0.7).translate(0, -0.215, 0),
      new T.ShaderMaterial(Object.assign({ uniforms: { uTime }, vertexShader: SIDE_V, fragmentShader: SIDE_F }, add)));
    sides.renderOrder = -2;
    const floor = new T.Mesh(new T.PlaneGeometry(70, 70).rotateX(-Math.PI / 2).translate(0, -1.2, 0),
      new T.ShaderMaterial({ uniforms: { uTime }, vertexShader: BOARD_V, fragmentShader: FLOOR_F }));
    floor.renderOrder = -5;
    const under = new T.Mesh(new T.PlaneGeometry(20, 20).rotateX(-Math.PI / 2).translate(0, -1.15, 0),
      new T.MeshBasicMaterial(Object.assign({ map: GLOW, color: 0x2fd3b4, opacity: 0.32 }, add)));
    under.renderOrder = -4;
    scene.add(floor, under, sides, board);

    // ---- the two avatars (site/avatar3d.js), battle style: yours near the left corner seen from behind, your
    // opponent beyond the far right corner facing you. The page owns them; we only stand them here and light them.
    const AV_S = 2.1, AV_X = H0 + 1.45, AV_Z = H0 - 0.7;
    const avLights = [new T.HemisphereLight(0xfff4e8, 0x40404a, 0.75), new T.DirectionalLight(0xffffff, 1.05), new T.DirectionalLight(0xffffff, 0.2)]; // (v4.6) no glow: plain light, no cyan rim (Yasseen's ask)
    avLights[1].position.set(3, 9, 8); avLights[2].position.set(-6, 4, -8);
    scene.add(...avLights);
    const avSlots = {};
    // yours turned well toward the board on its right; your opponent a little nearer you than the far corner
    for (const [k, x, z, yaw] of [['near', -AV_X, AV_Z, Math.PI - 0.9], ['far', AV_X, -AV_Z + 0.9, -0.55]]) {
      const g = new T.Group(); g.position.set(x, 0.02, z); g.scale.setScalar(AV_S); g.userData.x = x;
      const pad = new T.Mesh(new T.CircleGeometry(0.3, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: GLOW, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); // a soft contact shadow, not a glowing pad
      pad.position.y = 0.005; g.add(pad); g.visible = false; scene.add(g);
      avSlots[k] = { g, yaw, av: null };
    }
    let avKey = '';
    function placeAvatars(A) {
      A = A || {};
      let key = '';
      for (const k of ['near', 'far']) {
        const sl = avSlots[k], o = A[k] || null, av = o && o.av;
        if (sl.av && sl.av !== av && sl.av.root.parent === sl.g) sl.g.remove(sl.av.root);
        sl.av = av || null; sl.g.visible = !!av; key += av ? k : '';
        if (!av) continue;
        if (av.root.parent !== sl.g) sl.g.add(av.root);
        av.root.position.set(0, 0, 0); av.root.scale.setScalar(1);
        // running on at the start of a game: from off the side, facing the way it runs, turning to face the board at the end
        const ek = o.enter === undefined ? 1 : Math.max(0, Math.min(1, o.enter)), ee = ek * ek * (3 - 2 * ek), dir = k === 'near' ? -1 : 1;
        sl.g.position.x = sl.g.userData.x + (1 - ee) * 4 * dir;
        const run = dir < 0 ? Math.PI / 2 : -Math.PI / 2, turn = Math.max(0, (ek - .8) / .2);
        av.baseYaw = ek < 1 ? run + (sl.yaw - run) * turn * turn * (3 - 2 * turn) : sl.yaw;
        try { av.pose(o.name || 'idle', o.t || 0, o.time || 0); } catch (e) { /* a pose never stops the board */ }
      }
      if (key !== avKey) { avKey = key; fit(); }
    }

    // ---- particles: rising dust and sparks ----
    const uPx = { value: 1 };
    function points(n, k) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aLife', new T.BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(n), 1));
      const m = new T.Points(g, new T.ShaderMaterial(Object.assign({ uniforms: { uPx, uK: { value: k } }, vertexShader: PTS_V, fragmentShader: PTS_F }, add)));
      m.frustumCulled = false; m.renderOrder = 4;
      scene.add(m);
      return g;
    }
    const DUST = 130, dust = points(DUST, 14), dseed = [];
    const dustCols = [col('#2fd3b4'), col('#f1c96a')];
    for (let i = 0; i < DUST; i++) {
      const c = dustCols[Math.random() < 0.7 ? 0 : 1];
      dust.attributes.position.setXYZ(i, rnd(-7, 7), rnd(-1, 4), rnd(-7, 6));
      dust.attributes.aCol.setXYZ(i, c.r, c.g, c.b);
      dust.attributes.aSize.setX(i, rnd(0.8, 2.2));
      dseed.push(rnd(0, TAU));
    }
    const SP = 360, sparks = points(SP, 30), sv = new Float32Array(SP * 3);
    let spi = 0;
    function emit(x, y, z, c, n, sp, up) {
      const pos = sparks.attributes.position, cc = sparks.attributes.aCol, life = sparks.attributes.aLife, size = sparks.attributes.aSize;
      for (let k = 0; k < n; k++) {
        const i = spi = (spi + 1) % SP, th = rnd(0, TAU), ph = rnd(-0.3, 1.2), v = sp * rnd(0.3, 1);
        pos.setXYZ(i, x, y, z);
        sv[i * 3] = Math.cos(th) * Math.cos(ph) * v; sv[i * 3 + 1] = Math.sin(ph) * v + up; sv[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * v;
        const q = Math.random() < 0.3 ? WHITE : c;
        cc.setXYZ(i, q.r, q.g, q.b); life.setX(i, rnd(0.7, 1)); size.setX(i, rnd(1.4, 3.6));
      }
      cc.needsUpdate = size.needsUpdate = true;
    }
    const WHITE = col('#fff3d6');
    const flashes = [0, 1, 2, 3].map(() => {
      const s = new T.Sprite(new T.SpriteMaterial(Object.assign({ map: GLOW, color: 0xfff0c8, opacity: 0 }, add)));
      s.userData.t = 9; s.renderOrder = 5; scene.add(s); return s;
    });
    let fi = 0, shakeK = 0;
    function impact(x, y, z, c, s) {
      emit(x, y, z, c, Math.round(16 + 40 * s), 2.5 + 4 * s, 1.4);
      const f = flashes[fi = (fi + 1) % flashes.length];
      f.position.set(x, y, z); f.userData.t = 0; f.userData.s = 1.6 + 3.5 * s;
      const w = waves[wi = (wi + 1) % 4]; w.set(x, z, uTime.value, Math.min(1, 0.35 + s));
      shakeK = Math.max(shakeK, s * 0.6);
    }

    // ---- emblems: a chess symbol floating over each creature piece, so a dinosaur or an orca always reads as its piece ----
    const GLY = { p: '\u265F', n: '\u265E', b: '\u265D', r: '\u265C', q: '\u265B', k: '\u265A' }, emblemTex = {};
    function emblemOf(type, side) {
      const art = style.art, key = (art ? style.id + ':' : '') + type + side;
      if (!emblemTex[key] && art) { // a factory kit: its own 2D drawing of the piece floats above it (site/kits.js art3d)
        const c = document.createElement('canvas'); c.width = c.height = 128;
        try { art.drawKitPiece(c.getContext('2d'), { type, side }, 64, 60, 46, style.id, {}); } catch (e) {}
        emblemTex[key] = new T.CanvasTexture(c);
      }
      if (!emblemTex[key]) {
        const c = document.createElement('canvas'); c.width = c.height = 96;
        const x = c.getContext('2d'), W = side === 'w';
        x.fillStyle = W ? 'rgba(255,250,238,.92)' : 'rgba(18,26,34,.92)'; x.beginPath(); x.arc(48, 48, 40, 0, TAU); x.fill();
        x.strokeStyle = '#f1c96a'; x.lineWidth = 5; x.stroke();
        x.fillStyle = W ? '#2a2521' : '#f2eee2'; x.font = 'bold 54px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(GLY[type] + '\uFE0E', 48, 52);
        emblemTex[key] = new T.CanvasTexture(c);
      }
      return emblemTex[key];
    }

    // ---- pieces ----
    let style = styleFor('', null), styleKey = '';
    const ents = new Map(); // piece object -> its visuals
    function holoMat(p, seed) {
      const pal = style[p.side === 'b' ? 'b' : 'w'];
      let a = pal[0], c = pal[2];
      if (style.jewels) { const j = style.jewels[p.side === 'b' ? 'b' : 'w']; a = j[Math.floor(seed * 7) % j.length]; c = j[Math.floor(seed * 13 + 1) % j.length]; }
      return new T.ShaderMaterial(Object.assign({
        uniforms: { uTime, uGlitch: { value: 0 }, uAlpha: { value: 1 }, uDis: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: seed }, uHit: { value: 0 },
          uRise: { value: 9 }, uSolid: { value: style.solid }, uScan: { value: style.scan }, uFr: { value: style.fr }, uPulse: { value: style.pulse },
          uA: { value: col(a) }, uB: { value: col(pal[1]) }, uC: { value: col(c) } },
        vertexShader: HOLO_V, fragmentShader: style.solidMat ? SOLID_F : HOLO_F, side: T.DoubleSide
      }, style.solidMat ? { transparent: true, depthWrite: true } : add));
    }
    const padGeo = new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
    const coneGeo = new T.CylinderGeometry(0.3, 0.44, 1.8, 32, 1, true).translate(0, 0.9, 0);
    let seedN = 0;
    function makeEnt(p) {
      const seed = (seedN++ * 1.618) % 10;
      const side = p.side === 'b' ? 'b' : 'w', pal = style[side];
      const g = GEO.get(p.type, style), mat = holoMat(p, seed);
      const em = new T.LineBasicMaterial(Object.assign({ color: col(pal[1]), opacity: style.edge }, add));
      const outer = new T.Group(), inner = new T.Group();
      const body = new T.Mesh(g.body, mat), edges = new T.LineSegments(g.edges, em);
      body.renderOrder = 2; edges.renderOrder = 2;
      inner.add(body, edges);
      const halo = new T.Sprite(new T.SpriteMaterial(Object.assign({ map: GLOW, color: col(pal[0]), opacity: 0.15 }, add)));
      halo.scale.set(2.2, 2.2, 1); halo.position.y = 0.7; halo.renderOrder = 1;
      outer.add(inner, halo);
      let emblem = null;
      if (style.emblem) {
        emblem = new T.Sprite(new T.SpriteMaterial({ map: emblemOf(p.type, side), transparent: true, depthWrite: false }));
        if (style.art) emblem.scale.set(0.95, 0.95, 1); else emblem.scale.set(0.42, 0.42 / 0.86, 1); emblem.position.y = (HEIGHT[p.type] || 1.2) * 0.86 + (style.art ? 0.55 : 0.28); emblem.renderOrder = 6;
        outer.add(emblem);
      }
      const padMat = new T.ShaderMaterial(Object.assign({
        uniforms: { uTime, uAlpha: { value: 1 }, uSel: { value: 0 }, uReady: { value: 0 }, uProg: { value: -1 }, uTeeth: { value: style.teeth }, uHit: { value: 0 },
          uRing: { value: style.ring }, uCol: { value: col(pal[0]) }, uHi: { value: col('#ffe2a0') } },
        vertexShader: PAD_V, fragmentShader: PAD_F
      }, add));
      const pad = new T.Mesh(padGeo, padMat); pad.renderOrder = -1;
      const cone = new T.Mesh(coneGeo, new T.ShaderMaterial(Object.assign({ uniforms: { uTime, uCol: { value: col(pal[0]) }, uAlpha: { value: 1 } },
        vertexShader: CONE_V, fragmentShader: CONE_F, side: T.DoubleSide }, add)));
      cone.renderOrder = 1;
      const base = new T.Group(); base.add(pad, cone);
      scene.add(outer, base);
      return { p, type: p.type, side, outer, inner, body, edges, mat, em, halo, base, pad, padMat, cone, emblem,
        alive: p.alive, mv: !!p.mv, dis: p.alive ? 0 : 1, rise: 0, riseDelay: 0, x: 0, z: 0, vx: 0, vz: 0, flash: 0, flk: 0, seed, sc: 1, init: false };
    }
    function dropEnt(e) {
      scene.remove(e.outer, e.base);
      e.mat.dispose(); e.em.dispose(); e.halo.material.dispose(); e.padMat.dispose(); e.cone.material.dispose(); if (e.emblem) e.emblem.material.dispose();
    }
    function retype(e) { // a promotion: same piece, new shape
      const g = GEO.get(e.p.type, style);
      if (e.emblem) { e.emblem.material.map = emblemOf(e.p.type, e.side); e.emblem.position.y = (HEIGHT[e.p.type] || 1.2) * 0.86 + (style.art ? 0.55 : 0.28); }
      e.body.geometry = g.body; e.edges.geometry = g.edges; e.type = e.p.type;
    }

    // ---- aiming: a glowing ribbon along the path (an arc for a jump) and a ghost of the piece where it lands ----
    const RS = 72, ribGeo = new T.BufferGeometry();
    {
      const idx = [];
      for (let k = 0; k < RS; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      ribGeo.setIndex(idx);
      ribGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((RS + 1) * 6), 3));
      const u = new Float32Array((RS + 1) * 2), v = new Float32Array((RS + 1) * 2);
      for (let k = 0; k <= RS; k++) { u[k * 2] = u[k * 2 + 1] = k / RS; v[k * 2] = -1; v[k * 2 + 1] = 1; }
      ribGeo.setAttribute('aU', new T.BufferAttribute(u, 1));
      ribGeo.setAttribute('aV', new T.BufferAttribute(v, 1));
    }
    const ribMat = new T.ShaderMaterial(Object.assign({ uniforms: { uTime, uAlpha: { value: 0 }, uLen: { value: 1 }, uCol: { value: col('#f1c96a') } },
      vertexShader: RIB_V, fragmentShader: RIB_F, side: T.DoubleSide }, add));
    const ribbon = new T.Mesh(ribGeo, ribMat);
    ribbon.frustumCulled = false; ribbon.renderOrder = 3; ribbon.visible = false;
    const ghostMat = new T.ShaderMaterial(Object.assign({
      uniforms: { uTime, uGlitch: { value: 0 }, uAlpha: { value: 0.5 }, uDis: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: 3 }, uHit: { value: 0 },
        uRise: { value: 9 }, uSolid: { value: 0.02 }, uScan: { value: 120 }, uFr: { value: 1.4 }, uPulse: { value: 0 },
        uA: { value: col('#f1c96a') }, uB: { value: col('#fff3d6') }, uC: { value: col('#9fd4ff') } },
      vertexShader: HOLO_V, fragmentShader: HOLO_F, side: T.DoubleSide }, add));
    const ghostEdgeMat = new T.LineBasicMaterial(Object.assign({ color: col('#fff3d6'), opacity: 0.35 }, add));
    const ghost = new T.Group(), ghostBody = new T.Mesh(GEO.get('p', style).body, ghostMat), ghostEdges = new T.LineSegments(GEO.get('p', style).edges, ghostEdgeMat);
    ghostBody.renderOrder = 3; ghostEdges.renderOrder = 3;
    ghost.add(ghostBody, ghostEdges); ghost.visible = false;
    const tgtMat = new T.MeshBasicMaterial(Object.assign({ color: col('#f1c96a'), opacity: 0.8 }, add));
    const target = new T.Mesh(new T.RingGeometry(0.4, 0.46, 48).rotateX(-Math.PI / 2), tgtMat);
    target.renderOrder = 3; target.visible = false;
    scene.add(ribbon, ghost, target);
    const tmpV = new T.Vector3();
    function setRibbon(pts, w) { // pts: [[X, Y, Z], ...] world points along the path
      const pos = ribGeo.attributes.position;
      let tot = 0; const L = [0];
      for (let i = 1; i < pts.length; i++) { tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); L.push(tot); }
      ribMat.uniforms.uLen.value = Math.max(0.1, tot);
      let j = 0;
      for (let k = 0; k <= RS; k++) {
        const d = tot * k / RS;
        while (j < pts.length - 2 && L[j + 1] < d) j++;
        const a = pts[j], b = pts[Math.min(j + 1, pts.length - 1)], sl = (L[j + 1] - L[j]) || 1, f = clamp((d - L[j]) / sl, 0, 1);
        const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
        let dx = b[0] - a[0], dz = b[2] - a[2]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
        pos.setXYZ(k * 2, x - dz * w, y, z + dx * w); pos.setXYZ(k * 2 + 1, x + dz * w, y, z - dx * w);
      }
      pos.needsUpdate = true;
    }

    // ---- camera: fixed on the viewer's side, fitted so the whole slab and the far pieces fit the square ----
    let W = 1, H = 1;
    if (opts.size) renderer.setPixelRatio(1); // a clip's size is in real pixels
    const EL = 0.99, DIST = 19, FOV0 = 26;
    function fit() {
      cam.fov = FOV0; cam.aspect = W / H; cam.clearViewOffset();
      cam.position.set(0, Math.sin(EL) * DIST, Math.cos(EL) * DIST); cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const e = H0 + 0.36, pts = [[-e, 0, -e], [e, 0, -e], [-e, 0, e], [e, 0, e], [-e, -0.42, e], [e, -0.42, e], [-H0, 1.6, -H0], [H0, 1.6, -H0]];
      // room for the avatars beside the board (their heads and feet)
      if (avKey.includes('near')) pts.push([-AV_X - 0.6, 0, AV_Z + 0.5], [-AV_X - 0.6, AV_S * 1.15, AV_Z]);
      if (avKey.includes('far')) pts.push([AV_X + 0.6, AV_S * 1.2, -AV_Z + 0.9], [AV_X + 0.6, 0, -AV_Z + 0.5]);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const q of pts) { tmpV.set(q[0], q[1], q[2]).project(cam); x0 = Math.min(x0, tmpV.x); x1 = Math.max(x1, tmpV.x); y0 = Math.min(y0, tmpV.y); y1 = Math.max(y1, tmpV.y); }
      const s = Math.max((x1 - x0) / 1.96, (y1 - y0) / 1.94);
      cam.fov = 2 * Math.atan(Math.tan(FOV0 * Math.PI / 360) * s) * 180 / Math.PI;
      const cx = (x0 + x1) / 2 / s, cy = (y0 + y1) / 2 / s;
      cam.setViewOffset(W, H, cx * W / 2, -cy * H / 2, W, H);
      cam.updateProjectionMatrix();
      camBase.copy(cam.position);
    }
    const camBase = new T.Vector3();
    function resize() {
      const r = opts.size || host.getBoundingClientRect(); // opts.size {width, height}: a fixed picture for a clip (site/clip-video.js)
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      renderer.setSize(W, H, false);
      uPx.value = renderer.getPixelRatio() * Math.min(1.4, Math.max(0.6, H / 700));
      fit();
    }
    const ro = 'ResizeObserver' in root ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host); else root.addEventListener('resize', resize);
    resize();

    // ---- coordinates: board units in the viewer's frame (0..N, y down the screen) <-> the 3D world ----
    let flip = false;
    const toWorldX = x => (flip ? N - x : x) - H0, toWorldZ = y => (flip ? N - y : y) - H0;
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    function rayAt(cx, cy) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((cx - r.left) / Math.max(1, r.width)) * 2 - 1, -((cy - r.top) / Math.max(1, r.height)) * 2 + 1);
      cam.position.copy(camBase); cam.updateMatrixWorld();
      ray.setFromCamera(ndc, cam);
      return ray.ray;
    }
    // where a pointer meets the board plane, in the viewer's frame (as the 2D canvas maps it: x right, y down).
    // snap: also hit the pieces' bodies, so pressing a tall piece anywhere on it counts as pressing its spot.
    function toView(cx, cy, snap, except) {
      const rr = rayAt(cx, cy);
      const o = rr.origin, d = rr.direction;
      if (snap) {
        // the piece whose upright axis passes closest to the ray (relative to its girth): a short piece seen just
        // behind a tall one still wins where you press on it
        let best = null, bd = 1;
        ents.forEach(e => {
          if (!e.alive || e.p === except || !e.outer.visible) return;
          const ax = e.x, az = e.z, top = e.top || 1, r = e.girth || 0.3;
          // closest points between the ray o + t d (t >= 0, d unit) and the axis (ax, s, az), s in [0, top]
          const wx = o.x - ax, wy = o.y, wz = o.z - az, b = d.y, dw = d.x * wx + d.y * wy + d.z * wz, den = 1 - b * b;
          const sY = clamp(den > 1e-6 ? (wy - b * dw) / den : 0, 0, top);
          const t = Math.max(0, b * sY - dw);
          const px = wx + d.x * t, py = wy + d.y * t - sY, pz = wz + d.z * t;
          const k = Math.hypot(px, py, pz) / r;
          if (k < bd) { bd = k; best = e.p; }
        });
        if (best) return { x: flip ? N - best.x : best.x, y: flip ? N - best.y : best.y, piece: best };
      }
      let t = d.y < -1e-4 ? -o.y / d.y : 80; // above the horizon: a far point the same way
      t = Math.min(t, 80);
      return { x: o.x + d.x * t + H0, y: o.z + d.z * t + H0 };
    }
    // the opposite, for tests: a point on the board (viewer's frame) to client pixels
    function project(x, y, h) {
      cam.position.copy(camBase); cam.updateMatrixWorld();
      tmpV.set(x - H0, h || 0, y - H0).project(cam);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (tmpV.x + 1) / 2 * r.width, y: r.top + (1 - tmpV.y) / 2 * r.height };
    }

    // ---- per frame ----
    let last = performance.now(), t = 0, firstFrame = true;
    const tmpC = new T.Color();
    function render(S) {
      const now = performance.now(), dt = S.dt !== undefined ? S.dt : Math.min(0.05, (now - last) / 1000); last = now; t += dt; // S.dt: a clip keeps its own time
      uTime.value = t;
      flip = !!S.flip;
      surfTex.needsUpdate = true;
      placeAvatars(S.avatars);
      const bt = S.board3d || null, bk = bt ? JSON.stringify(bt) : '';
      if (bk !== boardKey) { // a board theme: {em, br, slab} colours for the slab's lines, border and body
        boardKey = bk;
        boardCols.uEm.value.set(bt && bt.em || '#29a085'); boardCols.uBr.value.set(bt && bt.br || '#f2c25c');
        if (bt && bt.slab) boardCols.uSlab.value.set(bt.slab); else boardCols.uSlab.value.setRGB(0.012, 0.045, 0.045);
      }
      const key = (S.kit || '') + '|' + (S.kitDef && S.kitDef.palette3d ? JSON.stringify(S.kitDef.palette3d) : '');
      if (key !== styleKey) {
        styleKey = key; style = styleFor(S.kit, S.kitDef);
        ents.forEach(dropEnt); ents.clear();
        const g = GEO.get('p', style); ghostBody.geometry = g.body; ghostEdges.geometry = g.edges; ghost.userData.type = 'p';
      }
      // pieces in and out (a new game makes new piece objects); new ones rise out of the board in a wave
      const seen = new Set(), fresh = [];
      for (const p of S.pieces) {
        seen.add(p);
        let e = ents.get(p);
        if (e && e.side !== (p.side === 'b' ? 'b' : 'w')) { dropEnt(e); e = null; }
        if (!e) { e = makeEnt(p); ents.set(p, e); e.rise = 1; fresh.push(e); }
      }
      ents.forEach((e, p) => { if (!seen.has(p)) { dropEnt(e); ents.delete(p); } });
      // a whole new set (the view opening, a new game, a new kit) rises out of the board in a wave from your side
      if (!opts.size && (firstFrame || fresh.length >= 8)) for (const e of fresh) {
        const vy = flip ? N - e.p.y : e.p.y;
        e.rise = 0; e.riseDelay = (N - vy) * 0.055 + Math.random() * 0.08;
      }
      firstFrame = false;

      const sel = S.sel, hover = S.hover, caps = S.caps || null, checks = S.checks || null;
      ents.forEach(e => {
        const p = e.p, vis = S.look ? S.look(p) : { dim: 1, ready: 0, cd: -1 };
        if (p.type !== e.type) { retype(e); e.flash = 1; impact(e.x, 0.6, e.z, e.mat.uniforms.uA.value, 0.6); }
        const X = toWorldX(p.x), Z = toWorldZ(p.y);
        if (!e.init) { e.x = X; e.z = Z; e.init = true; }
        // velocity from the motion, for the lean and the sparks
        if (dt > 0) { const k = Math.min(1, dt * 14); e.vx += ((X - e.x) / dt - e.vx) * k; e.vz += ((Z - e.z) / dt - e.vz) * k; }
        e.x = X; e.z = Z;
        const mv = !!(p.alive && p.mv);
        if (p.alive && !e.alive) { e.dis = 1; e.rise = 1; e.reviving = true; }
        if (e.alive && !p.alive) { e.dying = 0; e.flash = 1; impact(X, 0.5, Z, e.mat.uniforms.uA.value, p.type === 'k' ? 1 : 0.55); }
        if (p.alive && mv && !e.mv) { e.flash = 1; emit(X, 0.1, Z, e.mat.uniforms.uA.value, 10, 1.4, 1.2); }
        if (p.alive && !mv && e.mv) { e.flash = Math.max(e.flash, 0.5); emit(X, 0.1, Z, e.mat.uniforms.uA.value, 8, 1.2, 1); w8(X, Z, 0.3); }
        e.alive = p.alive; e.mv = mv;
        if (e.reviving) { e.dis = Math.max(0, e.dis - dt * 1.6); if (e.dis <= 0) e.reviving = false; }
        if (!p.alive) { e.dying = (e.dying || 0) + dt; e.dis = Math.min(1, e.dying / 0.8); }
        if (e.rise < 1) { if ((e.riseDelay -= dt) <= 0) e.rise = Math.min(1, e.rise + dt / 0.75); }
        const gone = !p.alive && e.dis >= 1;
        e.outer.visible = !gone; e.base.visible = !gone;
        if (gone) return;
        const life = 1 - e.dis, rise = e.rise * e.rise * (3 - 2 * e.rise);
        const sc = (S.rad ? S.rad(p) : 0.45) / 0.41 * 0.98;
        const h = (p.h || 0) * 1.7, lift = !p.alive ? e.dis * 0.5 : 0;
        e.outer.position.set(X, 0.035 + h + lift, Z);
        e.outer.scale.set(sc, sc * 0.86, sc);
        e.outer.rotation.set(clamp(e.vz * 0.035, -0.35, 0.35), 0, clamp(-e.vx * 0.035, -0.35, 0.35));
        // knights look toward the other side of the board
        // knights look toward the other side, turned a little toward the middle so their profile reads
        const fwd = (e.side === 'w' ? -1 : 1) * (flip ? -1 : 1), want = Math.atan2(-fwd, X > 0 ? -0.75 : 0.75);
        if (e.ang === undefined) e.ang = want;
        e.ang += Math.atan2(Math.sin(want - e.ang), Math.cos(want - e.ang)) * Math.min(1, dt * 6);
        e.inner.rotation.y = e.ang;
        e.base.position.set(X, 0.012, Z); e.base.scale.set(sc, 1, sc);
        e.top = (HEIGHT[p.type] || 1.2) * 0.86 * sc + h; e.girth = 0.34 * sc * (S.pick || 1); // picking keeps the hitbox's size when pucks are drawn smaller
        e.flash = Math.max(0, e.flash - dt * 2.2);
        e.flk = Math.max(0, e.flk - dt * 4);
        if (!style.solidMat && Math.random() < dt * 0.015) e.flk = rnd(0.2, 0.4); // a rare, faint hologram glitch
        const isSel = sel === p, isHov = hover === p && !sel;
        const targeted = caps && caps.indexOf(p) >= 0, checked = checks && checks.indexOf(p) >= 0;
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        const u = e.mat.uniforms;
        u.uDis.value = e.dis; u.uGlitch.value = e.flk * 0.6;
        u.uFlash.value = Math.min(1, e.flash + (isSel ? 0.28 + 0.12 * pulse : isHov ? 0.16 : 0));
        u.uHit.value = targeted ? 0.45 + 0.25 * pulse : checked ? 0.35 + 0.35 * pulse : 0;
        u.uRise.value = rise >= 1 ? 9 : rise * 2.2 - 0.05;
        u.uAlpha.value = (0.86 + 0.02 * Math.sin(t * 3 + e.seed * 7)) * (1 - e.flk * 0.15) * (0.4 + 0.6 * vis.dim);
        e.em.opacity = style.edge * life * (0.5 + 0.5 * vis.dim) * (rise >= 1 ? 1 : rise);
        e.halo.material.opacity = (style.solidMat ? 0.4 : 1) * (0.06 + 0.04 * vis.ready + e.flash * 0.3 + (isSel ? 0.12 : 0)) * life * rise;
        if (e.emblem) e.emblem.material.opacity = 0.95 * life * rise;
        // the pad and light column fade as a knight jumps away from them
        const ground = clamp(1 - (p.h || 0) * 1.4, 0, 1) * life;
        const pu = e.padMat.uniforms;
        pu.uAlpha.value = ground * rise * (0.55 + 0.45 * vis.dim);
        pu.uSel.value = isSel ? 1 : isHov ? 0.5 : 0;
        pu.uReady.value = vis.ready;
        pu.uProg.value = vis.cd >= 0 ? vis.cd : -1;
        pu.uHit.value = targeted || checked ? 0.6 + 0.4 * pulse : 0;
        e.cone.material.uniforms.uAlpha.value = ground * rise * (0.45 + 0.25 * vis.ready + e.flash) * vis.dim;
        // sparks off a fast-moving piece
        if (mv && Math.hypot(e.vx, e.vz) > 6 && Math.random() < dt * 30) emit(X, 0.15 + h, Z, e.mat.uniforms.uA.value, 1, 0.6, 0.4);
      });

      // aim: path ribbon, landing ghost, target ring
      const A = S.aim;
      if (A && sel && A.pts && A.pts.length) {
        const ok = !!S.aimOk;
        tmpC.set(ok ? '#f1c96a' : '#9fb4ad');
        ribMat.uniforms.uCol.value.copy(tmpC); tgtMat.color.copy(tmpC);
        ribMat.uniforms.uAlpha.value = ok ? 1 : 0.6;
        const sx = toWorldX(sel.x), sz = toWorldZ(sel.y), ex = toWorldX(A.ex), ez = toWorldZ(A.ey);
        let pts;
        if (A.mode === 'jump') {
          pts = [];
          const d = Math.hypot(ex - sx, ez - sz), top = 0.8 + d * 0.35;
          for (let i = 0; i <= 28; i++) { const k = i / 28; pts.push([sx + (ex - sx) * k, 0.06 + Math.sin(Math.PI * k) * top, sz + (ez - sz) * k]); }
        } else pts = A.pts.map(q => [toWorldX(q[0]), 0.05, toWorldZ(q[1])]);
        if (pts.length < 2) pts.push([ex, 0.05, ez]);
        setRibbon(pts, 0.085);
        ribbon.visible = true;
        if (ghost.userData.type !== sel.type) { const g = GEO.get(sel.type, style); ghostBody.geometry = g.body; ghostEdges.geometry = g.edges; ghost.userData.type = sel.type; }
        const gs = (S.rad ? S.rad(sel) : 0.45) / 0.41 * 0.98;
        ghost.position.set(ex, 0.035, ez); ghost.scale.set(gs, gs * 0.86, gs);
        ghost.rotation.y = Math.atan2(-((sel.side === 'w' ? -1 : 1) * (flip ? -1 : 1)), ex > 0 ? -0.75 : 0.75);
        ghostMat.uniforms.uA.value.copy(tmpC); ghostEdgeMat.color.copy(tmpC);
        ghostMat.uniforms.uAlpha.value = ok ? 0.55 : 0.3; ghostEdgeMat.opacity = ok ? 0.35 : 0.18;
        ghost.visible = true;
        target.position.set(ex, 0.03, ez); target.scale.setScalar(gs * (1 + 0.06 * Math.sin(t * 6)));
        target.visible = true;
      } else { ribbon.visible = false; ghost.visible = false; target.visible = false; }

      if (S.cam) { // a clip moves the camera itself: {pos: [x, y, z], look: [x, y, z], fov}, in the world's units; the shake below still applies
        const c = S.cam; cam.clearViewOffset(); cam.fov = c.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
        camBase.set(c.pos[0], c.pos[1], c.pos[2]); cam.position.copy(camBase); cam.lookAt(c.look[0], c.look[1], c.look[2]);
      }

      // dust, sparks, flashes
      const dp = dust.attributes.position, dl = dust.attributes.aLife;
      for (let i = 0; i < DUST; i++) {
        let y = dp.getY(i) + dt * 0.12;
        if (y > 4) y = -1;
        dp.setY(i, y);
        dl.setX(i, (0.22 + 0.22 * Math.sin(t * 1.7 + dseed[i] * 5)) * clamp(y + 1, 0, 1) * clamp(4 - y, 0, 1));
      }
      dp.needsUpdate = dl.needsUpdate = true;
      const spos = sparks.attributes.position, sl = sparks.attributes.aLife;
      for (let i = 0; i < SP; i++) {
        const l = sl.getX(i);
        if (l <= 0) continue;
        sl.setX(i, Math.max(0, l - dt * 0.9));
        sv[i * 3 + 1] -= 7 * dt;
        const k = Math.exp(-1.6 * dt);
        sv[i * 3] *= k; sv[i * 3 + 2] *= k;
        let y = spos.getY(i) + sv[i * 3 + 1] * dt;
        if (y < 0.03) { y = 0.03; sv[i * 3 + 1] *= -0.35; }
        spos.setXYZ(i, spos.getX(i) + sv[i * 3] * dt, y, spos.getZ(i) + sv[i * 3 + 2] * dt);
      }
      spos.needsUpdate = sl.needsUpdate = true;
      for (const f of flashes) {
        const ft = f.userData.t += dt, k = clamp(ft / 0.5, 0, 1);
        f.material.opacity = (1 - k) * (1 - k);
        const s = (0.4 + k * 1.2) * (f.userData.s || 1);
        f.scale.set(s, s, 1);
      }
      // camera shake on hits (the page's own shake plus ours), never while the pointer maps (toView resets it)
      shakeK = Math.max(0, shakeK - dt * 2.2);
      const sh = Math.max(shakeK * shakeK * 0.35, (S.shake || 0) * 1.4);
      cam.position.set(camBase.x + rnd(-sh, sh), camBase.y + rnd(-sh, sh), camBase.z);
      renderer.render(scene, cam);
    }
    function w8(x, z, s) { const w = waves[wi = (wi + 1) % 4]; w.set(x, z, uTime.value, s); }

    let lostCb = opts.onLost || null, disposed = false;
    function onLost(e) { e.preventDefault(); if (lostCb) { const cb = lostCb; lostCb = null; setTimeout(cb, 0); } }
    canvas.addEventListener('webglcontextlost', onLost);
    function dispose() {
      if (disposed) return; disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      if (ro) ro.disconnect(); else root.removeEventListener('resize', resize);
      ents.forEach(dropEnt); ents.clear();
      for (const k in avSlots) if (avSlots[k].av) avSlots[k].g.remove(avSlots[k].av.root); // the page's, not ours
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      GEO.dispose(); padGeo.dispose(); coneGeo.dispose();
      GLOW.dispose(); surfTex.dispose();
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* already gone */ }
      canvas.remove();
    }
    return { canvas, gl, surface, surfaceCtx, render, toView, project, dispose, get style() { return style.id; } };
  }

  root.ChessTwoBoard3D = { create, styleFor: id => styleFor(id, null), clips: true }; // clips: create() takes size, render() takes dt and cam
})(typeof window !== 'undefined' ? window : globalThis);
