// site/arena3d.js: draws the boxing match (site/fight3d.js) for the battle view: a small ring with a chessboard floor, one
// soft key light with real shadows, gloves, impact effects, a camera that always keeps both players in the picture, and a
// film-like finish (bloom, tone, vignette). Visual only.
// UMD: window.ChessTwoArena3D / module.exports.
//
//   createArena(T, renderer, {fight, motion, quality}) -> arena
//     arena.setSide('near'|'far', av|null)     put a loaded avatar in the ring (gloves on), or take it out (gloves off)
//     arena.render(w, h, dt)                   advance the match and draw it into the renderer's canvas
//     arena.setQuality(0..3)                   3: full (bloom, 2048 shadows), 2: smaller shadows, 1: no bloom, no cloth lumps, 0: no shadows
//     arena.fight                              the match (event(), on())
;(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoArena3D = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const CORNER = { near: 0xc8262c, far: 0x1f55c4 }; // red corner and blue corner

  // join simple shapes into one mesh with a colour on every point
  function join(T, parts) {
    const P = [], N = [], C = [], c = new T.Color();
    for (const [g0, hex, m] of parts) {
      let g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); g.computeVertexNormals && !g0.userData.keep && 0;
      const p = g.attributes.position, n = g.attributes.normal; c.set(hex);
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); }
      g0.dispose(); if (g !== g0) g.dispose();
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return o;
  }

  // a boxing glove in metres: +y runs to the knuckles, +z is the palm side, the thumb is on -x for a left hand
  function gloveGeometry(T, hex, sg) {
    const main = new T.SphereGeometry(1, 26, 20), p = main.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const y = v.y; let x = v.x * .066, z = v.z * .062; const yy = y * .078 + .062;
      const nose = clamp(y, 0, 1), heel = clamp(-y, 0, 1);
      x *= 1 + .1 * nose - .3 * heel; z *= 1 + .08 * nose - .26 * heel; if (z > 0) z *= .72; else z *= 1.06 + .1 * nose; // flat on the palm, full over the knuckles
      p.setXYZ(i, x, yy, z);
    }
    main.computeVertexNormals();
    const M = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
    const thumb = new T.SphereGeometry(1, 16, 12), cuff = new T.CylinderGeometry(.046, .05, .075, 24, 1, false), band = new T.CylinderGeometry(.0485, .0505, .024, 24, 1, false), lip = new T.TorusGeometry(.0485, .005, 8, 24), pipe = new T.TorusGeometry(.0465, .004, 8, 24);
    const dark = new T.Color(hex).multiplyScalar(.72).getHex(), g = join(T, [
      [main, hex], [thumb, dark, M(-sg * .056, .05, .024, .15, 0, sg * .28, .024, .05, .026)],
      [cuff, hex, M(0, -.03, 0)], [band, 0xf3efe6, M(0, -.035, 0)], [lip, 0xf3efe6, M(0, -.068, 0, Math.PI / 2)], [pipe, 0x1a1512, M(0, .006, 0, Math.PI / 2)]]);
    return g;
  }

  const FSQ = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  // light that spills: keep only what is brighter than paper white, then blur it small
  const BRIGHT = `uniform sampler2D tex; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++){ vec2 o = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * 2.0 * px; vec3 s = min(texture2D(tex, vUv + o).rgb, vec3(12.0)); float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(1.0, 2.4, l) / (1.0 + l); } gl_FragColor = vec4(c * 0.25, 1.0); }`;
  const BLUR = `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.227; c += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316; c += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`;
  const FINISH = `uniform sampler2D tex; uniform sampler2D glow; uniform float uGlow; uniform float uHit; uniform vec2 uAt; uniform float uAsp; uniform float uT; uniform vec2 uPx; uniform float uSharp; varying vec2 vUv;
    vec3 film(vec3 x){ // the ACES film curve (Stephen Hill's fit, as three.js uses it), so every quality level looks the same
      x *= 1.12 / 0.6; x = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * x;
      vec3 a = x * (x + 0.0245786) - 0.000090537, b = x * (0.983729 * x + 0.4329510) + 0.238081; x = a / b;
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * x, 0.0, 1.0); }
    void main(){
      vec2 d = vUv - uAt; float r = length(d * vec2(uAsp, 1.0)); vec2 k = d * uHit * 0.016 * smoothstep(0.08, 0.6, r);
      vec3 c; if (uHit > 0.01){ c = vec3(texture2D(tex, vUv - k * 1.3).r, texture2D(tex, vUv - k).g, texture2D(tex, vUv - k * 0.7).b) * 0.5; c += texture2D(tex, vUv - k * 1.6).rgb * 0.3; c += texture2D(tex, vUv - k * 2.2).rgb * 0.2; } else { c = texture2D(tex, vUv).rgb; // a light unsharp mask on brightness only, to win back what the multisampling softens
        vec3 n4 = texture2D(tex, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tex, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tex, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tex, vUv - vec2(0.0, uPx.y)).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), e = l - dot(n4, vec3(0.2126, 0.7152, 0.0722)) * 0.25; c *= max(0.0, 1.0 + uSharp * clamp(e, -0.25 * (l + 0.05), 0.25 * (l + 0.05)) / max(l, 1e-4)); }
      c += texture2D(glow, vUv).rgb * uGlow; c = film(c);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.08); c = pow(c, vec3(1.0 / 2.2));
      vec2 q = vUv - 0.5; c *= 1.0 - 0.5 * smoothstep(0.32, 0.86, length(q * vec2(min(uAsp, 1.0) * 1.15, 1.0)));
      c += (fract(sin(dot(vUv * 913.0 + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012; gl_FragColor = vec4(c, 1.0); }`;

  function createArena(T, renderer, o) {
    const A = { fight: null, quality: 3 }, scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .05, 40), MOT = o.motion, F = A.fight = o.fight.createFight(MOT);
    let Q = 3; const junk = [];
    const col = h => new T.Color(h), own = x => { if (x.isMeshStandardMaterial) x.defines.ENV_OWN = '0.276'; junk.push(x); return x; };

    // ---------- the ring ----------
    const RING = 1.5, ring = new T.Group(); scene.add(ring);
    // the canvas: a chessboard printed on cloth inside the ropes, a plain dark border outside, worn where the players stand, made once in code
    const FL = RING * 2 + .3; let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tex = (() => { const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), m = Math.round(.15 / FL * N), s = (N - 2 * m) / 8;
      x.fillStyle = '#262b36'; x.fillRect(0, 0, N, N);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const t = (r() - .5) * 9, d = (i + j) % 2; x.fillStyle = d ? `rgb(${74 + t},${58 + t},${44 + t})` : `rgb(${150 + t},${129 + t},${97 + t})`; x.fillRect(m + i * s, m + j * s, s + 1, s + 1); } // dye is never quite even
      // cloudy blotches, the grain of the weave, then rubbed and dark scuffs gathered in the middle
      for (let i = 0; i < 90; i++) { const X = r() * N, Y = r() * N, R = 40 + r() * 150, g = x.createRadialGradient(X, Y, 0, X, Y, R), k = r() < .5 ? '0,0,0' : '255,246,228'; g.addColorStop(0, `rgba(${k},.035)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); }
      x.globalAlpha = .035; for (let i = 0; i < 4000; i++) { x.fillStyle = r() < .5 ? '#000' : '#fff'; const w = 4 + r() * 26, X = r() * N, Y = r() * N; if (i & 1) x.fillRect(X, Y, w, 1); else x.fillRect(X, Y, 1, w); } // short threads both ways: cloth, not planks
      x.lineCap = 'round'; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = Math.sqrt(-2 * Math.log(r() + 1e-6)) * 150, X = N / 2 + Math.cos(a) * d, Y = N / 2 + Math.sin(a) * d, L = 60 + r() * 160, b = r() * TAU; x.globalAlpha = .03 + r() * .045; x.strokeStyle = r() < .7 ? '#f4ead6' : '#140c08'; x.lineWidth = 2 + r() * 4; x.beginPath(); x.arc(X, Y, L, b, b + .06 + r() * .2); x.stroke(); } // shoes slide in long shallow curves
      x.globalAlpha = .4; x.strokeStyle = '#cfc4ad'; x.lineWidth = 2; x.setLineDash && x.setLineDash([7, 6]); x.strokeRect(m - 6, m - 6, N - 2 * m + 12, N - 2 * m + 12); x.setLineDash && x.setLineDash([]); x.globalAlpha = 1; // the seam where the border is sewn on
      const g = x.createRadialGradient(N / 2, N / 2, 60, N / 2, N / 2, N * .7); g.addColorStop(0, 'rgba(255,240,214,.1)'); g.addColorStop(.55, 'rgba(30,18,10,.04)'); g.addColorStop(1, 'rgba(20,10,6,.45)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
      const t = own(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })();
    // how the cloth catches the key light: red is a gentle lumpiness of the padding under it (bump), green its roughness, a
    // little glossier where feet have polished it, so the highlight breaks up the way it does on a real canvas
    const grain = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), id = x.createImageData && x.createImageData(N, N); if (!id || !id.data) return null;
      const L = new Float32Array(256).map(r), nz = (u, v) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = fu * fu * (3 - 2 * fu), b = fv * fv * (3 - 2 * fv), at = (p, q) => L[(q & 15) * 16 + (p & 15)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
      for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) { const u = X / N * 16, v = y / N * 16, h = nz(u * .5, v * .5) * .6 + nz(u * 2, v * 2) * .3 + nz(u * 8, v * 8) * .1, dx = X / N - .5, dy = y / N - .5, wear = Math.exp(-(dx * dx + dy * dy) / .045), o = (y * N + X) * 4;
        id.data[o] = h * 255; id.data[o + 1] = clamp(.92 - .2 * wear + (nz(u * 4 + 3, v * 4 + 7) - .5) * .14, 0, 1) * 255; id.data[o + 2] = 0; id.data[o + 3] = 255; }
      x.putImageData(id, 0, 0); return own(new T.CanvasTexture(c)); })();
    const floor = new T.Mesh(own(new T.PlaneGeometry(FL, FL).rotateX(-Math.PI / 2)), own(new T.MeshStandardMaterial({ map: tex, roughness: grain ? 1 : .82, roughnessMap: grain, bumpMap: grain, bumpScale: 3, metalness: 0, envMapIntensity: .25 }))); floor.receiveShadow = true; ring.add(floor);
    const apron = new T.Mesh(own(new T.BoxGeometry(RING * 2 + .34, .5, RING * 2 + .34)), own(new T.MeshStandardMaterial({ color: 0x141a26, roughness: .9 }))); apron.position.y = -.256; ring.add(apron);
    const sides = []; // what stands between the camera and the players is not drawn
    // posts topped like rooks, and three ropes that sag and shake when somebody hits them
    // steel and brass on one material, the padded vinyl cover on another, so each has its own shine
    { const M = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), mat = own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .45 })), padMat = own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: 0 }));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const parts = [], x = sx * RING, z = sz * RING, c = sx * sz > 0 ? 0x9a2026 : 0x1c479c; parts.push([new T.CylinderGeometry(.04, .046, .98, 14), 0x2a2f3a, M(x, .49, z)], [new T.CylinderGeometry(.062, .05, .07, 14), 0xc89b45, M(x, 1.0, z)], [new T.CylinderGeometry(.066, .066, .03, 14), 0xc89b45, M(x, 1.05, z)]);
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; parts.push([new T.BoxGeometry(.03, .04, .02), 0xc89b45, new T.Matrix4().compose(new T.Vector3(x + Math.cos(a) * .052, 1.085, z + Math.sin(a) * .052), new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2 - a, 0)), new T.Vector3(1, 1, 1))]); }
        const post = new T.Group(), steel = new T.Mesh(own(join(T, parts)), mat), pad = new T.Mesh(own(join(T, [[new T.CapsuleGeometry(.04, .56, 6, 16), c, M(x - sx * .06, .56, z - sz * .06)]])), padMat);
        steel.castShadow = pad.castShadow = true; post.add(steel, pad); ring.add(post); sides.push({ m: post, x, z, at: .55 }); } }
    const ropeU = { uShake: { value: new T.Vector4(0, 0, 0, 0) }, uTime: { value: 0 } };
    { const four = [[], [], [], []]; [[.36, 0xe9e4d8], [.58, 0xb3262b], [.8, 0xe9e4d8]].forEach(([y, c]) => { for (let s = 0; s < 4; s++) { const parts = four[s]; const g = new T.CylinderGeometry(.0105, .0105, RING * 2 - .1, 10, 18, true).rotateZ(Math.PI / 2); parts.push([g, c, new T.Matrix4().makeRotationY(s * Math.PI / 2).multiply(new T.Matrix4().makeTranslation(0, y, RING))]); } });
      const mat = own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .34 })); // ropes are wrapped in smooth vinyl
      mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, ropeU); sh.vertexShader = 'uniform vec4 uShake; uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { bool side = abs(position.x) > abs(position.z); float a = side ? position.z : position.x; float m = 1.0 - (a * a) / ${(RING * RING).toFixed(3)}; transformed.y -= 0.02 * m; float w = uShake.w * m * sin(uTime * 38.0 + position.y * 9.0) * 0.03; if (side) transformed.x += w; else transformed.z += w; }`); };
      four.forEach((parts, s) => { const m = new T.Mesh(own(join(T, parts)), mat); ring.add(m); sides.push({ m, x: Math.sin(s * Math.PI / 2) * RING, z: Math.cos(s * Math.PI / 2) * RING, at: .3 }); }); }
    // the hall behind: a dark gradient with soft lamps far out of focus
    const hall = new T.Mesh(own(new T.SphereGeometry(14, 32, 16)), own(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uT: ropeU.uTime, uPop: { value: 0 } }, vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; uniform float uPop; varying vec3 vD;
        float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        float vn(float x){ float i = floor(x); return mix(h1(i), h1(i + 1.0), smoothstep(0.0, 1.0, x - i)); }
        void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(vec3(0.006, 0.010, 0.022), vec3(0.0012, 0.002, 0.005), smoothstep(-0.05, 0.7, y)); c += vec3(0.020, 0.013, 0.012) * exp(-pow((y - 0.02) * 6.0, 2.0));
          float a = atan(d.x, d.z) / 6.2831853 + 0.5;
          // the stands: rows of people far out of focus, only a faint unevenness in the dark, brightest nearest the ring's light
          float rows = smoothstep(-0.12, 0.0, y) * (1.0 - smoothstep(0.0, 0.2, y)); c += vec3(0.016, 0.012, 0.012) * rows * (0.45 + 0.55 * vn(a * 140.0 + floor(y * 18.0) * 17.0) * vn(y * 22.0 + a * 9.0));
          // lamps and screens around the hall, small soft discs that breathe slowly; flashes only on a big moment
          for (int L = 0; L < 3; L++){ float n = 30.0 + float(L) * 16.0, row = 0.07 + float(L) * 0.11, f = a * n, id = floor(f), r = h1(id + float(L) * 57.0); vec2 q = vec2((fract(f) - 0.5 + (r - 0.5) * 0.5) * 6.2831853 / n, y - row - (h1(id * 3.7 + float(L)) - 0.5) * 0.09); float R = 0.02 + 0.022 * h1(id * 1.9 + 4.0); float m = 1.0 - smoothstep(R * 0.6, R, length(q)); float e = 0.8 + 0.2 * smoothstep(R * 0.4, R * 0.9, length(q));
            vec3 k = mix(vec3(1.0, 0.74, 0.46), vec3(0.55, 0.68, 1.0), step(0.7, h1(id * 7.3))); float on = step(0.35, r) * (0.085 + 0.04 * sin(uT * (0.3 + r) + id)); float fl = step(0.94, h1(id + floor(uT * 9.0))) * uPop * 1.4; c += (k * on + vec3(fl)) * m * e; }
          gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
        }` }))); hall.renderOrder = -10; hall.frustumCulled = false; scene.add(hall);

    // ---------- light: one warm key from above the camera's shoulder, sky and bounce, a soft lamp behind for shape ----------
    const hemi = new T.HemisphereLight(0xcfdcff, 0x3a2a1e, .34), key = new T.SpotLight(0xffe9cf, 27, 12, .46, .6, 1.6), back = new T.DirectionalLight(0xd2ddff, 1.1), fill = new T.DirectionalLight(0xffe6d0, .3);
    key.position.set(1.7, 3.6, 2.2); key.target.position.set(0, .35, 0); key.castShadow = true; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.camera.near = 1.5; key.shadow.camera.far = 7; key.shadow.radius = 3; key.shadow.mapSize.set(2048, 2048);
    back.position.set(-1.6, 2.6, -2.8); fill.position.set(-2.2, 1.2, 2.4); scene.add(hemi, key, key.target, back, fill);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    scene.fog = new T.FogExp2(0x0a0c12, .05); // a little air between the camera and the far ropes, so the ring has depth
    if (o.env) o.env(scene); scene.environmentIntensity = 1.45; // times each surface's own small share (ENV_OWN): light from everywhere flattens faces

    // ---------- gloves ----------
    const gloveMat = own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: 0, envMapIntensity: .8 }));
    const GL = { near: [1, -1].map(s => own(gloveGeometry(T, CORNER.near, s))), far: [1, -1].map(s => own(gloveGeometry(T, CORNER.far, s))) };
    function gloveOn(av, k) {
      const B = av.bones, made = []; av.root.updateMatrixWorld(true);
      ['l', 'r'].forEach((s, i) => {
        const h = B['hand_' + s], mid = B['middle_01_' + s], ix = B['index_01_' + s], pk = B['pinky_01_' + s], m2 = B['middle_02_' + s]; if (!h || !mid || !ix || !pk) return;
        const y = mid.position.clone().normalize(), x = pk.position.clone().sub(ix.position); x.addScaledVector(y, -x.dot(y)).normalize(); const z = new T.Vector3().crossVectors(x, y); // index to little finger, knuckles, palm
        // the palm is the side the fingers bend to
        const bend = new T.Vector3(0, 1, 0).applyQuaternion(av.rest['middle_01_' + s]), bend2 = m2 ? new T.Vector3(0, 1, 0).applyQuaternion(av.rest['middle_02_' + s]).applyQuaternion(av.rest['middle_01_' + s]) : bend; const sideP = bend2.sub(bend).dot(z) >= 0 ? 1 : -1; z.multiplyScalar(sideP);
        const X = new T.Vector3().crossVectors(y, z), sg = X.dot(x) > 0 ? 1 : -1; // thumb side is the index finger's
        const mesh = new T.Mesh(GL[k][sg > 0 ? 0 : 1], gloveMat); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; const was = h.scale.x, small = .5; h.scale.setScalar(small);
        mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, y, z)); mesh.scale.setScalar(1.12 / small); mesh.position.set(0, 0, 0); h.add(mesh); made.push([h, mesh, was]);
      });
      // a held item waits on the hip while the gloves are on
      let item = null; const hg = av.handGear; if (hg && hg.children.length && B.pelvis) { item = { p: hg.parent, pos: hg.position.clone(), q: hg.quaternion.clone(), s: hg.scale.clone() }; const ws = new T.Vector3(); hg.getWorldScale(ws); B.pelvis.add(hg); const ps = new T.Vector3(); B.pelvis.getWorldScale(ps); hg.scale.copy(ws).divide(ps).multiplyScalar(.72); const wp = new T.Vector3().setFromMatrixPosition(B.thigh_l.matrixWorld); av.root.localToWorld(av.root.worldToLocal(wp).add(new T.Vector3(.075, .05, -.02))); hg.position.copy(B.pelvis.worldToLocal(wp)); const q = new T.Quaternion(); B.pelvis.getWorldQuaternion(q); hg.quaternion.copy(q.invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, .4, Math.PI)))); }
      return () => { made.forEach(([h, m, s]) => { h.remove(m); h.scale.setScalar(s); }); if (item) { item.p.add(hg); hg.position.copy(item.pos); hg.quaternion.copy(item.q); hg.scale.copy(item.s); } };
    }

    // ---------- effects ----------
    const NP = 220, pGeo = own(new T.BufferGeometry()), pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 4), pSize = new Float32Array(NP), pV = new Float32Array(NP * 3), pL = new Float32Array(NP), pM = new Float32Array(NP), pG = new Float32Array(NP), pB = new Float32Array(NP * 3); let pi = 0;
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pGeo.setAttribute('aCol', new T.BufferAttribute(pCol, 4)); pGeo.setAttribute('aSize', new T.BufferAttribute(pSize, 1));
    const uPx = { value: 1 }, pts = new T.Points(pGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx }, vertexShader: `attribute vec4 aCol; attribute float aSize; uniform float uPx; varying vec4 vC; void main(){ vC = aCol; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, aSize * uPx / -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.18, d) * vC.a; if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` }))); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
    function puff(x, y, z, vx, vy, vz, r, g, b, a, size, life, grav) { const i = pi = (pi + 1) % NP, j = i * 3; pPos[j] = x; pPos[j + 1] = y; pPos[j + 2] = z; pV[j] = vx; pV[j + 1] = vy; pV[j + 2] = vz; pB[j] = r; pB[j + 1] = g; pB[j + 2] = b; pCol[i * 4 + 3] = a; pSize[i] = size; pL[i] = pM[i] = life; pG[i] = grav; }
    // the comic burst where a blow lands: a spiky star that pops and is gone in a sixth of a second
    const starMat = () => own(new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { k: { value: 1 }, rot: { value: 0 }, pw: { value: 1 }, tint: { value: col(0xffd36a) } }, vertexShader: `varying vec2 vP; void main(){ vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float k; uniform float rot; uniform float pw; uniform vec3 tint; varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x) + rot; float sp = 0.42 + 0.30 * pow(abs(cos(a * 4.0)), 5.0) + 0.16 * pow(abs(cos(a * 6.5 + 1.3)), 8.0); float R = sp * mix(0.35, 1.18, 1.0 - (1.0 - k) * (1.0 - k)); float body = smoothstep(R, R - 0.10, r) * smoothstep(k * 1.02 - 0.16, k * 1.02 + 0.1, r / max(R, 0.01) * 1.0 + 0.12); float ringw = exp(-pow((r - k * 0.96) * 16.0, 2.0)) * (1.0 - k) * 0.55; float hot = exp(-r * r * 22.0) * (1.0 - k) * (1.0 - k); vec3 c = tint * body * (1.0 - k) * 2.2 + vec3(1.0, 0.95, 0.82) * (hot * 2.6 + ringw); gl_FragColor = vec4(c * pw, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` }));
    const stars = [0, 1, 2, 3].map(() => { const m = new T.Mesh(own(new T.PlaneGeometry(1, 1)), starMat()); m.visible = false; m.renderOrder = 8; m.frustumCulled = false; scene.add(m); return { m, t: 9 }; }); let si = 0;
    // little gold stars circling a ringing head
    const orbit = {}; { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .011 : .025; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = own(new T.ExtrudeGeometry(s, { depth: .007, bevelEnabled: false })), m = own(new T.MeshStandardMaterial({ color: 0xffc83d, roughness: .3, metalness: .2, emissive: 0x7a4b00, emissiveIntensity: 1.1 }));
      for (const k of ['near', 'far']) { const G = new T.Group(); for (let i = 0; i < 4; i++) G.add(new T.Mesh(g, m)); G.visible = false; G.userData.k = 0; scene.add(G); orbit[k] = G; } }

    const kick = { v: 0, x: 0, y: 0, hit: 0, at: new T.Vector3(), pop: 0 };
    F.on(e => {
      if (e.type === 'hit') {
        const p = e.power, s = stars[si = (si + 1) % stars.length]; s.t = 0; s.dur = .15 + .05 * Math.min(p, 2); s.m.position.set(e.x, e.y, e.z); s.m.scale.setScalar(.26 + .2 * Math.min(p, 2.2)); s.m.material.uniforms.rot.value = rnd(0, 6); s.m.material.uniforms.pw.value = .7 + .2 * p; s.m.material.uniforms.tint.value.set(p > 1.3 ? 0xff9a3c : 0xffd36a);
        // sweat, and only sweat: droplets that catch the light and fall in an arc, and a faint mist that hangs a moment
        for (let i = 0, n = Math.round(8 + 10 * p); i < n; i++) puff(e.x, e.y, e.z, e.dx * rnd(.4, 1.9) + rnd(-.6, .6), rnd(.2, 1.4) + (e.dy || 0), e.dz * rnd(.4, 1.9) + rnd(-.6, .6), 1.5, 1.5, 1.45, .8, rnd(.007, .016), rnd(.3, .55), 5.5);
        for (let i = 0, n = Math.round(3 + 3 * p); i < n; i++) puff(e.x, e.y, e.z, e.dx * rnd(.2, .7) + rnd(-.25, .25), rnd(0, .35), e.dz * rnd(.2, .7) + rnd(-.25, .25), .95, .95, .95, .14, rnd(.035, .06), rnd(.25, .45), .2);
        kick.v += .5 + p * .6; kick.hit = Math.min(1, kick.hit + .3 + .3 * p); kick.at.set(e.x, e.y, e.z); if (p > 1.4) kick.pop = 1;
      } else if (e.type === 'block') { for (let i = 0; i < 6; i++) puff(e.x, e.y, e.z, rnd(-.5, .5), rnd(-.1, .6), rnd(-.5, .5), .9, .86, .8, .3, rnd(.03, .06), rnd(.14, .26), 0); kick.v += .22; }
      else if (e.type === 'fall') { for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), v = rnd(.3, 1.1); puff(e.x + Math.cos(a) * .1, .02, e.z + Math.sin(a) * .1, Math.cos(a) * v, rnd(.05, .4), Math.sin(a) * v, .55, .47, .37, .32, rnd(.05, .12), rnd(.4, .8), .2); } kick.v += 1.1 * e.power; kick.pop = 1; ropeU.uShake.value.w = 1; }
      else if (e.type === 'step') for (let i = 0; i < 2; i++) puff(e.x + rnd(-.03, .03), .012, e.z + rnd(-.03, .03), rnd(-.12, .12), rnd(.02, .1), rnd(-.12, .12), .5, .43, .34, .16, rnd(.03, .055), rnd(.25, .45), 0);
    });

    // ---------- players in and out ----------
    const S = { near: null, far: null };
    A.setSide = function (k, av, meta) {
      const cur = S[k]; if (cur && cur.av === av) return true;
      if (cur) { F.set(k, null); cur.off(); scene.remove(cur.av.root); cur.av.root.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = false; }); if (cur.back && cur.back !== scene) cur.back.add(cur.av.root); S[k] = null; }
      if (!av || !av.ready || !o.pack) return false;
      const M = av.motor || (av.motor = MOT.createMotor(T, av, o.pack)); if (!M) return false;
      const back = av.root.parent; scene.add(av.root); av.root.traverse(q => { if (q.isMesh) { q.castShadow = !(q.material && q.material.transparent) && !/lash|brow|high.?poly/i.test((q.material && q.material.name) || ''); q.receiveShadow = true; } });
      S[k] = { av, M, off: gloveOn(av, k), back }; F.set(k, M, meta || { posture: av.posture }); return true;
    };
    A.side = k => S[k] && S[k].av;

    // ---------- camera: from behind you, always far enough to hold both players, head to foot ----------
    const C = { az: .5, el: .2, dist: 3, look: new T.Vector3(0, .45, 0), init: false }, vR = new T.Vector3(), vU = new T.Vector3(), vD = new T.Vector3(), v = new T.Vector3(), w3 = new T.Vector3(), tmp = {};
    function camera(w, h, dt) {
      const asp = w / h, wide = asp > 1.2, V = F.view, g = V.tight, ko = V.ko;
      let az = F.axis * -.6 + (wide ? .92 : .46) + g * (wide ? .3 : .4) + ko * (wide ? -.35 + Math.sin(F.time * .22) * .25 : .1 + Math.sin(F.time * .22) * .3), el = (wide ? .2 : .34) - g * (wide ? .06 : .13) - ko * .1;
      if (S.near && S.far) { // never let the near player stand in front of the far one
        const a = S.near.M.pos, b = S.far.M.pos, line = clamp(Math.atan2(b.x - a.x, a.z - b.z), -1, 1), rel = az + line, least = wide ? .7 : .5; if (rel < least) az += least - rel;
      }
      const k = C.init ? 1 - Math.exp(-dt * 3.4) : 1; C.az += (az - C.az) * k; C.el += (el - C.el) * k; F.camYaw = C.az;
      vD.set(Math.sin(C.az) * Math.cos(C.el), Math.sin(C.el), Math.cos(C.az) * Math.cos(C.el)); vR.set(Math.cos(C.az), 0, -Math.sin(C.az)); vU.crossVectors(vD, vR);
      const fov = wide ? 26 : 30, tv = Math.tan(fov * Math.PI / 360), th = tv * asp, mx = wide ? .8 : .9 + .03 * g, top = wide ? .84 : .74, bot = wide ? -.9 : -.86;
      let look = w3.copy(C.wLook || C.look), dist = C.wDist || C.dist;
      for (let it = 0; it < 3; it++) { // measure both players on the picture, then centre them and step back or in to fit
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9, any = false;
        for (const key of ['near', 'far']) { const s = S[key]; if (!s) continue; any = true; const M = s.M;
          const f = F[key], en = f && f.state === 'enter' ? f.goal : null; // while they run in, frame the spot they run to
          for (const [b, ox, oy] of [['head', 0, .15], ['head', .07, 0], ['head', -.07, 0], ['foot_l', 0, -.05], ['foot_r', 0, -.05], ['hand_l', 0, 0], ['hand_r', 0, 0], ['pelvis', .1, 0], ['pelvis', -.1, 0]]) {
            M.point(b, tmp); if (en) { tmp.x += en.x - M.pos.x; tmp.z += en.z - M.pos.z; } v.set(tmp.x, tmp.y + oy, tmp.z).addScaledVector(vR, ox).sub(look); const z = dist - v.dot(vD), x = v.dot(vR) / (z * th), y = v.dot(vU) / (z * tv); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
        if (!any) break;
        const f = Math.max((x1 - x0) / (2 * mx), (y1 - y0) / (top - bot)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - (top + bot) / 2 * f; look = look.addScaledVector(vR, cx * dist * th).addScaledVector(vU, cy * dist * tv); dist = clamp(dist * f, 1.5, 6.5);
      }
      if (!C.wLook) C.wLook = new T.Vector3(); C.wLook.copy(look); C.wDist = dist;
      const kl = C.init ? 1 - Math.exp(-dt * 10) : 1, kd = C.init ? 1 - Math.exp(-dt * (dist > C.dist ? 16 : 2.4)) : 1; C.look.lerp(look, kl); C.dist += (dist - C.dist) * kd; C.init = true;
      kick.x += kick.v * dt * 6; kick.v *= Math.exp(-dt * 9); kick.x *= Math.exp(-dt * 11); const sh = kick.x * .05, t = F.time * 1 + performance.now() / 1000;
      cam.fov = fov * (1 - .05 * Math.min(1, kick.x)); cam.aspect = asp; cam.position.copy(C.look).addScaledVector(vD, C.dist).addScaledVector(vR, Math.sin(t * 71) * sh).addScaledVector(vU, Math.sin(t * 57 + 1) * sh); w3.copy(C.look).addScaledVector(vR, Math.sin(t * 63 + 2) * sh * .6); cam.lookAt(w3); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      for (const s of sides) s.m.visible = (s.x * vD.x + s.z * vD.z) / RING < s.at;
      key.position.set(C.look.x + vD.x * 1.6 + vR.x * 1.5, 3.7, C.look.z + vD.z * 1.6 + vR.z * 1.5); key.target.position.set(F.cx, .4, F.cz);
      fill.position.set(vD.x * 2 - vR.x * 2.2, 1.3, vD.z * 2 - vR.z * 2.2); back.position.set(-vD.x * 2.6 - vR.x * 1.3, 2.5, -vD.z * 2.6 - vR.z * 1.3);
    }

    // ---------- the finish ----------
    const quad = new T.Mesh(own(new T.PlaneGeometry(2, 2)), null), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const sm = (fs, u) => own(new T.ShaderMaterial({ vertexShader: FSQ, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }));
    const mB = sm(BRIGHT, { tex: { value: null }, px: { value: new T.Vector2() } }), mG = sm(BLUR, { tex: { value: null }, dir: { value: new T.Vector2() } }), mF = sm(FINISH, { tex: { value: null }, glow: { value: null }, uGlow: { value: .55 }, uHit: { value: 0 }, uAt: { value: new T.Vector2(.5, .5) }, uAsp: { value: 1 }, uT: { value: 0 }, uPx: { value: new T.Vector2() }, uSharp: { value: .35 } });
    let rt = null, g1 = null, g2 = null, black = null;
    function targets(w, h) {
      if (rt && rt.width === w && rt.height === h) return; [rt, g1, g2].forEach(x => x && x.dispose());
      rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); const o2 = { type: T.HalfFloatType, depthBuffer: false }, gw = Math.max(1, w >> 2), gh = Math.max(1, h >> 2); g1 = new T.WebGLRenderTarget(gw, gh, o2); g2 = new T.WebGLRenderTarget(gw, gh, o2);
    }
    function pass(m, to) { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); }

    // the cloth's lumps cost three texture looks a pixel, so quality 1 and 0 go without them
    A.setQuality = function (q) { Q = A.quality = clamp(q | 0, 0, 3); const s = Q >= 3 ? 2048 : 1024; key.castShadow = Q > 0; key.shadow.radius = Q >= 3 ? 4 : 2.5; const fm = floor.material, bm = Q >= 2 ? grain : null; if (fm.bumpMap !== bm) { fm.bumpMap = bm; fm.needsUpdate = true; } if (key.shadow.mapSize.x !== s) { key.shadow.mapSize.set(s, s); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } } };
    // soft dark spots where feet, hips and a fallen head meet the floor. One light's shadow leaves those places too bright,
    // and without real shadows (quality 0) they are all that ties the players to the floor. They spread and fade as a part lifts.
    const blob = {}; { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.45, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      const t = own(new T.CanvasTexture(c)), geo = own(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
      // bone, the spot's size, the height where it is darkest and where it is gone, how dark
      for (const k of ['near', 'far']) blob[k] = [['foot_l', .2, .1, .42, .6], ['foot_r', .2, .1, .42, .6], ['pelvis', .66, .25, 1.7, .55], ['head', .34, .14, .55, .5]].map(([b, size, h0, h1, a]) => {
        const m = new T.Mesh(geo, own(new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 }))); m.position.y = .004; m.visible = false; m.renderOrder = 1; scene.add(m); return { m, b, size, h0, h1, a, toe: b === 'foot_l' ? 'ball_l' : b === 'foot_r' ? 'ball_r' : null }; }); }
    const toe = {};
    function contact(k, M) {
      const lit = Q > 0 ? .5 : 1;
      for (const B of blob[k]) { M.point(B.b, tmp); let y = tmp.y, X = tmp.x, Z = tmp.z, yaw = 0;
        if (B.toe) { M.point(B.toe, toe); y = Math.min(y, toe.y); yaw = Math.atan2(toe.x - X, toe.z - Z); X = (X + toe.x) / 2; Z = (Z + toe.z) / 2; } // along the foot, heel to toe
        const f = clamp((B.h1 - y) / (B.h1 - B.h0), 0, 1), m = B.m; m.visible = f > .01; if (!m.visible) continue;
        m.material.opacity = B.a * lit * f * f; const sz = B.size * (1.6 - .6 * f); m.scale.set(B.toe ? sz * .62 : sz, 1, sz); m.position.x = X; m.position.z = Z; m.rotation.y = yaw; }
    }
    function noContact(k) { for (const B of blob[k]) B.m.visible = false; }

    A.step = function (dt) { // move everything on without drawing (also what the tests use)
      F.update(dt); const d = dt * F.slow;
      for (const k of ['near', 'far']) { const s = S[k]; if (!s) { noContact(k); continue; } const M = s.M, r = s.av.root; r.position.set(M.pos.x, 0, M.pos.z); r.rotation.set(0, M.yaw, 0); if (s.av.tick) s.av.tick(d, M, F[k] && F[k].state); if (s.av.sway) s.av.sway(d, r); contact(k, M);
        const G = orbit[k], f = F[k], on = f && f.dizzy > .05 && f.state !== 'fall' ? 1 : 0; G.userData.k += (on - G.userData.k) * (1 - Math.exp(-dt * 8)); G.visible = G.userData.k > .03; if (G.visible) { M.point('head', tmp, 0, .15, 0); G.position.set(tmp.x, tmp.y, tmp.z); G.children.forEach((c, i) => { const a = F.time * 4.2 + i * TAU / 4; c.position.set(Math.cos(a) * .115, Math.sin(a * 2) * .012, Math.sin(a) * .115); c.rotation.y = F.time * 6 + i; c.scale.setScalar(G.userData.k); }); } }
      for (let i = 0; i < NP; i++) { if (pL[i] <= 0) { pCol[i * 4 + 3] = 0; continue; } pL[i] -= d; const j = i * 3, k = Math.max(0, pL[i] / pM[i]); pV[j + 1] -= pG[i] * d; const dr = Math.exp(-d * 2.4); pV[j] *= dr; pV[j + 2] *= dr; pPos[j] += pV[j] * d; pPos[j + 1] = Math.max(.006, pPos[j + 1] + pV[j + 1] * d); pPos[j + 2] += pV[j + 2] * d; for (let q = 0; q < 3; q++) pCol[i * 4 + q] = pB[j + q]; if (pCol[i * 4 + 3] > k) pCol[i * 4 + 3] = k; else pCol[i * 4 + 3] *= Math.exp(-d * 2); }
      pGeo.attributes.position.needsUpdate = pGeo.attributes.aCol.needsUpdate = pGeo.attributes.aSize.needsUpdate = true;
      for (const s of stars) { if (s.t > 1) { s.m.visible = false; continue; } s.t += dt / s.dur; s.m.visible = s.t <= 1; s.m.material.uniforms.k.value = Math.min(1, s.t); s.m.quaternion.copy(cam.quaternion); }
      kick.hit *= Math.exp(-dt * 9); kick.pop *= Math.exp(-dt * 1.4); hall.material.uniforms.uPop.value = kick.pop; ropeU.uTime.value += dt; ropeU.uShake.value.w *= Math.exp(-dt * 3.2);
    };
    A.render = function (w, h, dt) {
      A.step(dt); camera(w, h, dt); uPx.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      if (Q >= 2) {
        targets(w, h); renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt); renderer.render(scene, cam);
        mB.uniforms.tex.value = rt.texture; mB.uniforms.px.value.set(1 / w, 1 / h); pass(mB, g1); mG.uniforms.tex.value = g1.texture; mG.uniforms.dir.value.set(1 / g1.width, 0); pass(mG, g2); mG.uniforms.tex.value = g2.texture; mG.uniforms.dir.value.set(0, 1 / g1.height); pass(mG, g1);
        mG.uniforms.tex.value = g1.texture; mG.uniforms.dir.value.set(2.4 / g1.width, 0); pass(mG, g2); mG.uniforms.tex.value = g2.texture; mG.uniforms.dir.value.set(0, 2.4 / g1.height); pass(mG, g1);
        const u = mF.uniforms; u.tex.value = rt.texture; u.glow.value = g1.texture; u.uHit.value = kick.hit; u.uAsp.value = w / h; u.uPx.value.set(1 / w, 1 / h); u.uT.value = F.time % 10; v.copy(kick.at).project(cam); u.uAt.value.set(v.x * .5 + .5, v.y * .5 + .5); pass(mF, null); renderer.setRenderTarget(null);
      } else { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.setRenderTarget(null); renderer.render(scene, cam); }
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    };
    A.scene = scene; A.camera = cam;
    A.dispose = function () { A.setSide('near', null); A.setSide('far', null); [rt, g1, g2].forEach(x => x && x.dispose()); if (key.shadow.map) key.shadow.map.dispose(); junk.forEach(x => x.dispose()); };
    A.setQuality(o.quality === undefined ? 3 : o.quality);
    return A;
  }
  return { createArena, CORNER };
});
