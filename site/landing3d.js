// Landing page hero: holographic chess pieces drifting over Squareless Chess's continuous board.
// Every few seconds a piece launches along one of its chess lines at an enemy; the first thing
// it hits is taken (spark burst, shockwave, the struck piece dissolves and later re-materialises),
// which mirrors the game's one rule. Click or tap a piece to flick it.
// Three.js r188 (site/vendor/three.min.js) when WebGL works, a 2D canvas version otherwise.
// It must never throw or log console errors: the page tests fail on them.
(() => {
  'use strict';
  const host = document.getElementById('hero-3d');
  if (!host) return;
  const hero = host.closest('.l-hero') || host;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const force2d = /[?&]no3d\b/.test(location.search);

  // ================= simulation (shared by both renderers) =================
  // Board units match the game: the board spans -4..4 on x and z, white near the camera (z > 0).
  const B = 3.6, R = 0.4, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ang = (x, z) => Math.atan2(z, x);
  const dirs = (list) => list.map(([x, z]) => ang(x, z));
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const LINES = {
    r: dirs(ORTH), b: dirs(DIAG), q: dirs(ORTH.concat(DIAG)), k: dirs(ORTH.concat(DIAG)),
    n: dirs([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]),
    pw: dirs([[0, -1], [1, -1], [-1, -1]]), pb: dirs([[0, 1], [1, 1], [-1, 1]])
  };
  const sim = { pieces: [], t: 0, next: 1.6, aim: null, waves: [], fx: { impact() {}, spawn() {} } };

  function freeSpot(side) {
    for (let k = 0; k < 60; k++) {
      const x = rnd(-B + 0.3, B - 0.3), z = side === 'w' ? rnd(-0.6, B - 0.2) : rnd(-B + 0.2, 0.6);
      if (sim.pieces.every(p => p.state === 'dead' || Math.hypot(p.x - x, p.z - z) > 1.25)) return [x, z];
    }
    return [rnd(-2, 2), rnd(-2, 2)];
  }
  function addPiece(type, side) {
    const [x, z] = freeSpot(side);
    const p = { type, side, x, z, vx: 0, vz: 0, y: 0.2, vy: 0, rot: rnd(0, TAU), spin: rnd(0.15, 0.35) * (Math.random() < 0.5 ? -1 : 1),
      state: 'idle', t: 0, dis: 0, flash: 0, flk: 0, phase: rnd(0, TAU), wx: x, wz: z, wt: rnd(0, 4), tgt: null, launch: 0 };
    sim.pieces.push(p);
    return p;
  }
  for (const side of ['w', 'b']) for (const c of 'kqrbnpp') addPiece(c, side);

  const solid = p => p.state === 'idle' || p.state === 'charge' || p.state === 'fly';
  const speed = p => Math.hypot(p.vx, p.vz);

  function respawn(p) {
    p.state = 'dead';
    const [x, z] = freeSpot(p.side);
    Object.assign(p, { x, z, wx: x, wz: z, vx: 0, vz: 0, vy: 0, y: 0.2, state: 'spawn', t: 0, dis: 1, flash: 0.6, tgt: null });
    sim.fx.spawn(p);
  }
  function wave(x, z, s) {
    sim.waves.push({ x, z, t0: sim.t, s });
    if (sim.waves.length > 4) sim.waves.shift();
  }
  function launch(p, sp) {
    const t = p.tgt;
    if (!t || !solid(t)) { p.state = 'idle'; p.tgt = null; return; }
    const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
    p.vx = dx / d * sp; p.vz = dz / d * sp;
    p.state = 'fly'; p.t = 0; p.flash = 1; p.tgt = null;
    if (p.type === 'n') p.vy = 4.2; // knights jump
  }
  // The faster piece takes the one it touches, like a launch in the game.
  function impact(by, hit, nx, nz) {
    const vx = by.vx, vz = by.vz, dot = vx * nx + vz * nz;
    by.vx = (vx - 1.6 * dot * nx) * 0.45; by.vz = (vz - 1.6 * dot * nz) * 0.45;
    by.vy = Math.max(by.vy, 2.2); by.flash = 1; by.spin += rnd(-4, 4);
    Object.assign(hit, { state: 'dying', t: 0, vx: vx * 0.5, vz: vz * 0.5, vy: 4.5, spin: rnd(-9, 9), flash: 1, tgt: null });
    const x = (by.x + hit.x) / 2, z = (by.z + hit.z) / 2;
    wave(x, z, 1);
    if (sim.aim && (sim.aim.a === by || sim.aim.a === hit)) sim.aim.fade = true;
    sim.fx.impact(x, z, by, hit, Math.min(1, Math.hypot(vx, vz) / 9));
  }
  function startDuel() {
    const idle = sim.pieces.filter(p => p.state === 'idle');
    let best = null, bs = 1e9;
    for (const a of idle) for (const b of idle) {
      if (a.side === b.side) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d < 1.8 || d > 6.5) continue;
      const th = ang(dx, dz), lines = a.type === 'p' ? LINES['p' + a.side] : LINES[a.type];
      let err = 9;
      for (const l of lines) err = Math.min(err, Math.abs(Math.atan2(Math.sin(th - l), Math.cos(th - l))));
      const s = err * 3 + Math.random() * 0.8 + (a.type === 'k' ? 0.6 : 0) + (b.type === 'k' ? 0.4 : 0);
      if (s < bs) { bs = s; best = [a, b]; }
    }
    if (!best) return;
    const [a, b] = best;
    Object.assign(a, { state: 'charge', t: 0, tgt: b, launch: 0.75 });
    Object.assign(b, { state: 'charge', t: 0, tgt: a, launch: 0.95 }); // the target answers, a moment late and slower
    sim.aim = { a, b, al: 0, fade: false };
  }
  function flick(p, dx, dz) {
    if (!solid(p)) return;
    const d = Math.hypot(dx, dz) || 1;
    p.vx = dx / d * 8; p.vz = dz / d * 8; p.vy = 3.2; p.spin = rnd(-10, 10);
    p.state = 'fly'; p.t = 0; p.flash = 1; p.tgt = null;
  }

  function step(dt) {
    sim.t += dt;
    const P = sim.pieces;
    for (const p of P) {
      p.t += dt;
      p.flash = Math.max(0, p.flash - dt * 2.2);
      p.flk = Math.max(0, p.flk - dt * 4);
      if (Math.random() < dt * 0.25) p.flk = rnd(0.4, 1); // the odd hologram glitch
      if (p.state === 'dead') { if (p.t > 2.4) respawn(p); continue; }
      if (p.state === 'dying') { p.dis = Math.min(1, p.t / 1.1); if (p.t > 1.15) { p.state = 'dead'; p.t = 0; } }
      if (p.state === 'spawn') { p.dis = 1 - Math.min(1, p.t / 1.1); if (p.t > 1.1) { p.state = 'idle'; p.dis = 0; } }
      if (p.state === 'charge') {
        p.flash = Math.max(p.flash, Math.min(1, p.t / p.launch) * 0.7);
        if (p.t >= p.launch) launch(p, sim.aim && p === sim.aim.a ? 9.5 : 4.5);
      }
      let damp = 1.4;
      if (p.state === 'idle' || p.state === 'spawn') {
        p.wt -= dt;
        if (p.wt <= 0) { p.wt = rnd(3, 7); p.wx = clamp(p.x + rnd(-1.6, 1.6), -B + 0.4, B - 0.4); p.wz = clamp(p.z + rnd(-1.6, 1.6), -B + 0.4, B - 0.4); }
        p.vx += (p.wx - p.x) * 0.22 * dt; p.vz += (p.wz - p.z) * 0.22 * dt;
      } else if (p.state === 'fly') damp = 0.35;
      else if (p.state === 'charge') damp = 6;
      else damp = 2.2;
      const k = Math.exp(-damp * dt);
      p.vx *= k; p.vz *= k;
      p.x += p.vx * dt; p.z += p.vz * dt;
      for (const ax of ['x', 'z']) {
        const v = 'v' + ax;
        if (Math.abs(p[ax]) > B) {
          p[ax] = Math.sign(p[ax]) * B;
          if (p[v] * p[ax] > 0) {
            if (Math.abs(p[v]) > 3 && p.state === 'fly') { wave(p.x, p.z, 0.4); sim.fx.impact(p.x, p.z, p, null, 0.3); }
            p[v] *= -0.5;
          }
        }
      }
      const hover = 0.16 + Math.sin(sim.t * 1.3 + p.phase) * 0.07;
      if (p.vy > 0 || p.y > hover + 0.005) {
        p.vy -= 13 * dt; p.y += p.vy * dt;
        if (p.y <= hover) { p.y = hover; p.vy = 0; }
      } else p.y = hover;
      p.rot += p.spin * dt;
      p.spin += (Math.sign(p.spin || 1) * 0.25 - p.spin) * Math.min(1, dt * 1.5);
      if (p.state === 'fly' && p.t > 0.2 && speed(p) < 1.2) { p.state = 'idle'; p.wx = p.x; p.wz = p.z; }
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      if (!solid(a) || !solid(b)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 2 * R;
      if (d >= min || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, sa = speed(a), sb = speed(b);
      if (Math.max(sa, sb) > 3) { if (sa >= sb) impact(a, b, nx, nz); else impact(b, a, -nx, -nz); }
      else { const push = (min - d) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; }
    }
    const A = sim.aim;
    if (A) {
      if (A.a.state !== 'charge') A.fade = true;
      A.al = A.fade ? A.al - dt * 2 : Math.min(1, A.al + dt * 3);
      if (A.fade && A.al <= 0) sim.aim = null;
    }
    sim.next -= dt;
    if (sim.next <= 0) { sim.next = rnd(2.6, 4.6); startDuel(); }
  }

  // ================= shared input + view helpers =================
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  let shake = 0;
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { ptr.x = 0; ptr.y = 0; }, { passive: true });
  // A tap (not a scroll or drag) that is not on a link or button.
  function onTap(fn) {
    let down = null;
    hero.addEventListener('pointerdown', e => { down = e.target.closest('a,button,input') ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    hero.addEventListener('pointerup', e => {
      if (!down) return;
      const ok = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 500;
      down = null;
      if (ok) { const r = host.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top); }
    }, { passive: true });
  }
  // Camera pose shared by both renderers: slow drift, pointer parallax and impact shake.
  function cameraPose(W, H, t) {
    const narrow = W / H < 0.9;
    ptr.sx += (ptr.x - ptr.sx) * 0.04; ptr.sy += (ptr.y - ptr.sy) * 0.04;
    const dist = narrow ? clamp(12.5 / (W / H), 15, 30) : 12.4 + Math.max(0, 1.9 - W / H) * 4; // narrow: fit the board's width
    const az = Math.sin(t * 0.045) * 0.32 + ptr.sx * 0.22 + (narrow ? 0 : 0.18);
    const el = (narrow ? 0.62 : 0.5) + Math.sin(t * 0.07) * 0.04 + ptr.sy * 0.07;
    const s = shake * shake * 0.25;
    return {
      pos: [Math.sin(az) * Math.cos(el) * dist + rnd(-s, s), Math.sin(el) * dist + rnd(-s, s), Math.cos(az) * Math.cos(el) * dist],
      look: [0, narrow ? 0.2 : 0.5, 0],
      // shift the board right of the text on wide screens, below it on narrow ones
      off: narrow ? [0, -H * 0.19] : [-W * clamp((W / H - 0.7) * 0.26, 0, 0.2), 0]
    };
  }

  // ================= run loop (shared) =================
  function runner(tick, renderStill) {
    let running = false, raf = 0, last = 0, inView = true, dead = false;
    function frame(now) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try { tick(dt); } catch (e) { dead = true; running = false; console.warn('landing3d stopped:', e); return; }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      const want = !dead && !still && inView && !document.hidden;
      if (want && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
      else if (!want && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; sync(); }).observe(hero);
    document.addEventListener('visibilitychange', sync);
    if (still) { for (let i = 0; i < 30; i++) step(1 / 30); try { renderStill(); } catch (e) { console.warn('landing3d:', e); } }
    sync();
    return { stop() { dead = true; sync(); } };
  }

  // ================= Three.js renderer =================
  function start3d() {
    const T = window.THREE;
    if (!T || !T.WebGLRenderer || force2d) return false;
    const canvas = document.createElement('canvas');
    const attrs = { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' };
    let gl = null;
    try { gl = canvas.getContext('webgl2', attrs); } catch (e) { gl = null; }
    if (!gl) return false;
    // Colours are passed straight through (no sRGB output encoding) so they match the CSS hex values.
    const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.setClearColor(new T.Color().setHex(0x070d0b, T.LinearSRGBColorSpace), 1);
    host.appendChild(canvas);

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(38, 1, 0.1, 80);
    const U = { uTime: { value: 0 } };
    const C = hex => typeof hex === 'number' ? new T.Color().setHex(hex, T.LinearSRGBColorSpace) : new T.Color().setStyle(hex, T.LinearSRGBColorSpace); // colours pass straight through (see above)
    const PAL = {
      w: { a: C(0xf1c96a), b: C(0xfff3d6), c: C(0x8fbfe8) },
      b: { a: C(0x2fd393), b: C(0xb6ffe2), c: C(0x8fbfe8) }
    };

    // ---- textures ----
    function glowTex() {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(c);
    }
    const GLOW = glowTex();
    const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

    // ---- the board: continuous, glowing, faint dotted guidelines, shockwaves and the aim line ----
    const boardMat = new T.ShaderMaterial(Object.assign({
      uniforms: { uTime: U.uTime, uW: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, -99, 0)) },
        uAim: { value: new T.Vector4() }, uAimA: { value: 0 } },
      vertexShader: `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uTime; uniform vec4 uW[4]; uniform vec4 uAim; uniform float uAimA; varying vec2 vP;
        float guide(float c, float along){
          float d = abs(fract(c + 0.5) - 0.5);
          return (1.0 - smoothstep(0.006, 0.02, d)) * smoothstep(0.25, 0.35, abs(fract(along * 4.0) - 0.5));
        }
        void main(){
          vec2 p = vP; float m = max(abs(p.x), abs(p.y)); float r = length(p);
          float inside = 1.0 - step(4.0, m);
          float g = (guide(p.x, p.y) + guide(p.y, p.x)) * inside;
          float bd = abs(m - 4.0);
          float border = (1.0 - smoothstep(0.0, 0.035, bd)) * (0.6 + 0.4 * sin(atan(p.y, p.x) * 24.0 - uTime * 1.5)) + 0.45 * exp(-bd * 7.0);
          float pool = exp(-r * r * 0.06);
          float sr = fract(uTime * 0.07) * 7.0;
          float sweep = exp(-pow((r - sr) * 2.5, 2.0)) * (1.0 - sr / 7.0) * inside;
          float w = 0.0;
          for (int i = 0; i < 4; i++){
            float age = uTime - uW[i].z;
            if (age > 0.0 && age < 1.6){
              float rr = length(p - uW[i].xy);
              w += (exp(-pow((rr - age * 3.4) * 5.0, 2.0)) + exp(-rr * rr * 3.0) * max(0.0, 1.0 - age / 0.4)) * (1.0 - age / 1.6) * uW[i].w;
            }
          }
          vec2 a = uAim.xy, b = uAim.zw, ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
          float ad = length(p - a - ab * h);
          float aim = (1.0 - smoothstep(0.02, 0.06, ad)) * step(0.5, fract(h * length(ab) * 3.0 - uTime * 3.0)) + exp(-ad * 9.0) * 0.25;
          vec3 em = vec3(0.16, 0.62, 0.42), br = vec3(0.95, 0.76, 0.36);
          vec3 col = em * (g * 0.55 + pool * 0.16 + sweep * 0.22 + inside * 0.025) + br * border * 0.55
                   + vec3(1.0, 0.86, 0.6) * w * 0.9 + br * aim * uAimA * 0.9;
          gl_FragColor = vec4(col * (1.0 - smoothstep(5.5, 12.0, r)), 1.0);
        }`
    }, add));
    const board = new T.Mesh(new T.PlaneGeometry(28, 28).rotateX(-Math.PI / 2), boardMat);
    board.renderOrder = -2;
    scene.add(board);

    // ---- hologram material: fresnel edges, iridescence, scanlines, a moving band, glitches, noise dissolve ----
    const HV = `
      uniform float uTime; uniform float uGlitch; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main(){
        vec3 p = position;
        float row = floor(p.y * 16.0 + floor(uTime * 9.0));
        p.x += (fract(sin(row * 12.9898) * 43758.5453) - 0.5) * 0.14 * uGlitch;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vL = p; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const HF = `
      uniform float uTime; uniform float uAlpha; uniform float uDis; uniform float uFlash; uniform float uSeed;
      uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x){
        vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main(){
        float n = noise(vL * 11.0 + uSeed) * 0.7 + noise(vL * 27.0 - uSeed) * 0.3;
        if (n < uDis * 1.05) discard;
        vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
        float fr = pow(1.0 - abs(dot(N, V)), 1.8);
        float scan = 0.62 + 0.38 * sin(vW.y * 70.0 - uTime * 5.0);
        float bp = fract(vL.y * 0.55 - uTime * 0.32);
        float band = smoothstep(0.0, 0.05, bp) * (1.0 - smoothstep(0.05, 0.12, bp));
        float ir = 0.5 + 0.5 * sin(fr * 7.0 + vW.y * 2.2 + uTime * 0.9 + uSeed);
        vec3 col = mix(uA, mix(uB, uC, ir), clamp(fr * 1.2, 0.0, 1.0));
        float a = (0.07 + fr * 1.05) * scan + band * 0.55;
        float edge = (1.0 - smoothstep(0.0, 0.07, n - uDis * 1.05)) * step(0.001, uDis);
        col = col * (0.5 + fr * 1.4) + band * uB * 0.6 + edge * vec3(1.0, 0.85, 0.5) * 2.5 + uFlash * vec3(1.0, 0.92, 0.75) * 0.8;
        a += edge + uFlash * 0.35;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uAlpha);
      }`;
    function holoMat(side, seed) {
      const pal = PAL[side];
      return new T.ShaderMaterial(Object.assign({
        uniforms: { uTime: U.uTime, uGlitch: { value: 0 }, uAlpha: { value: 1 }, uDis: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: seed },
          uA: { value: pal.a }, uB: { value: pal.b }, uC: { value: pal.c } },
        vertexShader: HV, fragmentShader: HF, side: T.DoubleSide
      }, add));
    }
    const coneMat = side => new T.ShaderMaterial(Object.assign({
      uniforms: { uTime: U.uTime, uCol: { value: PAL[side].a }, uAlpha: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uAlpha; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          float s = 0.55 + 0.45 * sin(vUv.x * 150.0 + uTime * 1.5) * sin(vUv.x * 37.0 - uTime);
          float a = pow(1.0 - vUv.y, 2.2) * 0.2 * s * uAlpha;
          gl_FragColor = vec4(uCol, a);
        }`,
      side: T.DoubleSide
    }, add));

    // ---- piece geometry: lathe profiles plus a few primitives ----
    const BASE = [[0, 0], [0.4, 0], [0.41, 0.05], [0.37, 0.09], [0.33, 0.12], [0.36, 0.155], [0.36, 0.18], [0.28, 0.22]];
    const arc = (cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
    const lathe = pts => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(r, 0), y)), 40);
    const box = (w, h, d, x, y, z, ry, rz) => { const g = new T.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
    function knightHead() {
      const s = new T.Shape(), pts = [[-0.22, 0.28], [-0.25, 0.62], [-0.19, 0.92], [-0.07, 1.12], [0.0, 1.27], [0.07, 1.13], [0.17, 1.03],
        [0.3, 0.86], [0.37, 0.72], [0.31, 0.63], [0.17, 0.66], [0.06, 0.6], [0.14, 0.45], [0.22, 0.28]];
      s.moveTo(pts[0][0], pts[0][1]);
      s.splineThru(pts.slice(1).map(([x, y]) => new T.Vector2(x, y)));
      s.lineTo(pts[0][0], pts[0][1]);
      const g = new T.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 2, curveSegments: 6, steps: 1 });
      return g.translate(0, 0, -0.09);
    }
    const GEO = {
      p: () => [lathe(BASE.concat([[0.24, 0.26], [0.17, 0.42], [0.14, 0.52], [0.23, 0.56], [0.23, 0.6], [0.12, 0.63]], arc(0.77, 0.17, -1.0, Math.PI / 2, 14)))],
      r: () => [lathe(BASE.concat([[0.27, 0.25], [0.24, 0.5], [0.24, 0.72], [0.31, 0.77], [0.31, 0.98], [0.21, 0.98], [0.21, 0.9], [0, 0.9]]))]
        .concat([0, 1, 2, 3, 4, 5].map(i => box(0.12, 0.11, 0.09, Math.cos(i * TAU / 6) * 0.26, 1.035, Math.sin(i * TAU / 6) * 0.26, -i * TAU / 6 + Math.PI / 2))),
      b: () => [lathe(BASE.concat([[0.24, 0.25], [0.16, 0.55], [0.13, 0.74], [0.24, 0.78], [0.24, 0.81], [0.14, 0.84], [0.18, 0.9], [0.2, 0.97],
        [0.18, 1.05], [0.13, 1.12], [0.05, 1.18]], arc(1.25, 0.065, -1.2, Math.PI / 2, 8))),
        box(0.4, 0.025, 0.42, 0, 1.0, 0, 0, 0.55)], // the mitre's slanted slit
      n: () => [lathe(BASE.concat([[0.3, 0.25], [0.3, 0.3], [0, 0.3]])), knightHead()],
      q: () => [lathe(BASE.concat([[0.26, 0.25], [0.17, 0.6], [0.14, 0.92], [0.26, 0.97], [0.26, 1.0], [0.16, 1.04], [0.18, 1.16], [0.28, 1.32],
        [0.25, 1.34], [0.14, 1.3], [0.05, 1.32]], arc(1.4, 0.08, -1.2, Math.PI / 2, 10)))]
        .concat([0, 1, 2, 3, 4, 5, 6, 7].map(i => new T.SphereGeometry(0.045, 10, 8).translate(Math.cos(i * TAU / 8) * 0.27, 1.36, Math.sin(i * TAU / 8) * 0.27))),
      k: () => [lathe(BASE.concat([[0.27, 0.25], [0.18, 0.64], [0.15, 0.98], [0.28, 1.03], [0.28, 1.06], [0.17, 1.1], [0.2, 1.22], [0.27, 1.36],
        [0.27, 1.4], [0.14, 1.44], [0.1, 1.5], [0, 1.5]])), box(0.075, 0.36, 0.075, 0, 1.66, 0), box(0.26, 0.075, 0.075, 0, 1.7, 0)]
    };
    const geoCache = {};
    const edgeMat = side => new T.LineBasicMaterial(Object.assign({ color: PAL[side].b, opacity: 0.16 }, add));

    // ---- piece visuals ----
    const vis = sim.pieces.map((p, i) => {
      const geos = geoCache[p.type] || (geoCache[p.type] = GEO[p.type]());
      const mat = holoMat(p.side, i * 1.7), em = edgeMat(p.side);
      const outer = new T.Group(), inner = new T.Group();
      for (const g of geos) {
        inner.add(new T.Mesh(g, mat));
        inner.add(new T.LineSegments(new T.EdgesGeometry(g, 28), em));
      }
      const hit = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 1.8, 10).translate(0, 0.8, 0), new T.MeshBasicMaterial({ visible: false }));
      hit.userData.p = p;
      const halo = new T.Sprite(new T.SpriteMaterial(Object.assign({ map: GLOW, color: PAL[p.side].a, opacity: 0.22 }, add)));
      halo.scale.set(2.6, 2.6, 1); halo.position.y = 0.75;
      outer.add(inner, hit, halo);
      const pad = new T.Group();
      const disc = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial(Object.assign({ map: GLOW, color: PAL[p.side].a, opacity: 0.5 }, add)));
      const ring = new T.Mesh(new T.RingGeometry(0.43, 0.47, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial(Object.assign({ color: PAL[p.side].a, opacity: 0.8 }, add)));
      const cone = new T.Mesh(new T.CylinderGeometry(0.33, 0.47, 2, 40, 1, true).translate(0, 1, 0), coneMat(p.side));
      disc.position.y = 0.01; ring.position.y = 0.015;
      pad.add(disc, ring, cone);
      scene.add(outer, pad);
      // trail ribbon: two vertices per history sample, flat on the board plane
      const N = 22, tg = new T.BufferGeometry(), idx = [];
      for (let k = 0; k < N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      tg.setIndex(idx);
      tg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3));
      tg.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 6), 3));
      const trail = new T.Mesh(tg, new T.MeshBasicMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, add)));
      trail.frustumCulled = false;
      scene.add(trail);
      return { p, outer, inner, hit, halo, mat, em, pad, disc, ring, cone, trail, hist: [], N };
    });
    const hits = vis.map(v => v.hit);

    // ---- particles: ambient dust and impact sparks ----
    const PV = `attribute float aLife; attribute float aSize; attribute vec3 aCol; uniform float uPx; uniform float uK; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = aCol; vA = aLife;
        gl_PointSize = aSize * uPx * (uK / max(-mv.z, 0.1)) * step(0.001, aLife); gl_Position = projectionMatrix * mv; }`;
    const PF = `varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA;
        gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.25, 0.0, d) * 0.7), a); }`;
    const uPx = { value: 1 };
    function points(n, k) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aLife', new T.BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(n), 1));
      const m = new T.Points(g, new T.ShaderMaterial(Object.assign({ uniforms: { uPx, uK: { value: k } }, vertexShader: PV, fragmentShader: PF }, add)));
      m.frustumCulled = false;
      scene.add(m);
      return g;
    }
    const DUST = 220, dust = points(DUST, 14), dseed = [];
    for (let i = 0; i < DUST; i++) {
      const c = Math.random() < 0.6 ? PAL.b.a : PAL.w.a;
      dust.attributes.position.setXYZ(i, rnd(-7, 7), rnd(0, 5), rnd(-7, 5));
      dust.attributes.aCol.setXYZ(i, c.r, c.g, c.b);
      dust.attributes.aSize.setX(i, rnd(0.8, 2.4));
      dseed.push(rnd(0, TAU));
    }
    const SP = 420, sparks = points(SP, 34), sv = new Float32Array(SP * 3);
    let spi = 0;
    function emit(x, y, z, col, n, sp, up) {
      const pos = sparks.attributes.position, c = sparks.attributes.aCol, life = sparks.attributes.aLife, size = sparks.attributes.aSize;
      for (let k = 0; k < n; k++) {
        const i = spi = (spi + 1) % SP, th = rnd(0, TAU), ph = rnd(-0.3, 1.2), v = sp * rnd(0.3, 1);
        pos.setXYZ(i, x, y, z);
        sv[i * 3] = Math.cos(th) * Math.cos(ph) * v; sv[i * 3 + 1] = Math.sin(ph) * v + up; sv[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * v;
        const cc = Math.random() < 0.3 ? PAL.w.b : col;
        c.setXYZ(i, cc.r, cc.g, cc.b); life.setX(i, rnd(0.7, 1)); size.setX(i, rnd(1.5, 4));
      }
      c.needsUpdate = size.needsUpdate = true;
    }
    const flashes = [0, 1, 2, 3].map(() => {
      const s = new T.Sprite(new T.SpriteMaterial(Object.assign({ map: GLOW, color: C('#fff0c8'), opacity: 0 }, add)));
      s.userData.t = 9; scene.add(s); return s;
    });
    let fi = 0;
    sim.fx.impact = (x, z, by, hit, s) => {
      const y = by.y + 0.6;
      emit(x, y, z, PAL[by.side].a, Math.round(20 + 60 * s), 3 + 6 * s, 1.5);
      if (hit) emit(x, y, z, PAL[hit.side].a, Math.round(30 * s), 4 * s, 2);
      const f = flashes[fi = (fi + 1) % flashes.length];
      f.position.set(x, y, z); f.userData.t = 0; f.userData.s = 2 + 5 * s;
      shake = Math.max(shake, s);
    };
    sim.fx.spawn = p => emit(p.x, 0.2, p.z, PAL[p.side].a, 24, 1.2, 2.5);

    // ---- sizing ----
    let W = 1, H = 1;
    function resize() {
      W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
      renderer.setSize(W, H, false);
      cam.aspect = W / H;
      uPx.value = renderer.getPixelRatio() * Math.min(1.4, Math.max(0.7, H / 800));
      if (still) render(0);
    }

    const tmp = new T.Color();
    function render(dt) {
      const t = sim.t;
      U.uTime.value = t;
      const pose = cameraPose(W, H, t);
      shake = Math.max(0, shake - dt * 2.5);
      cam.position.set(...pose.pos); cam.lookAt(...pose.look);
      cam.setViewOffset(W, H, pose.off[0], pose.off[1], W, H);
      boardMat.uniforms.uW.value.forEach((v, i) => { const w = sim.waves[i]; if (w) v.set(w.x, w.z, w.t0, w.s); else v.set(0, 0, -99, 0); });
      const A = sim.aim;
      boardMat.uniforms.uAimA.value = A ? Math.max(0, A.al) : 0;
      if (A) boardMat.uniforms.uAim.value.set(A.a.x, A.a.z, A.b.x, A.b.z);
      for (const v of vis) {
        const p = v.p, on = p.state !== 'dead', life = 1 - p.dis;
        v.outer.visible = on;
        if (on) {
          v.outer.position.set(p.x, p.y, p.z);
          v.outer.rotation.set(clamp(p.vz * 0.045, -0.4, 0.4), 0, clamp(-p.vx * 0.045, -0.4, 0.4));
          v.inner.rotation.y = p.rot;
          const crouch = p.state === 'charge' ? 1 - 0.1 * Math.min(1, p.t / p.launch) : 1;
          v.inner.scale.set(1 + (1 - crouch) * 0.5, crouch, 1 + (1 - crouch) * 0.5);
          const u = v.mat.uniforms;
          u.uDis.value = p.dis; u.uFlash.value = p.flash; u.uGlitch.value = p.flk;
          u.uAlpha.value = (0.85 + 0.15 * Math.sin(t * 23 + p.phase * 7)) * (1 - p.flk * 0.35);
          v.em.opacity = 0.16 * life * (1 - p.flk * 0.5);
          v.halo.material.opacity = (0.16 + p.flash * 0.35) * life;
        }
        const lift = on ? clamp(1 - (p.y - 0.2) / 2, 0, 1) * life : 0;
        v.pad.position.set(p.x, 0, p.z);
        v.disc.material.opacity = (0.45 + p.flash * 0.3) * lift;
        v.ring.material.opacity = 0.55 * lift;
        v.cone.material.uniforms.uAlpha.value = lift * (1 + p.flash);
        // trail
        v.hist.unshift([p.x, p.z, on ? clamp((speed(p) - 2) / 6, 0, 1) * life : 0, p.vx, p.vz]);
        if (v.hist.length > v.N) v.hist.pop();
        const pos = v.trail.geometry.attributes.position, col = v.trail.geometry.attributes.color, base = PAL[p.side].a;
        for (let k = 0; k < v.N; k++) {
          const h = v.hist[Math.min(k, v.hist.length - 1)], f = 1 - k / v.N, d = Math.hypot(h[3], h[4]) || 1;
          const wdt = 0.36 * f, nx = -h[4] / d * wdt, nz = h[3] / d * wdt, it = h[2] * f * f * 0.8;
          pos.setXYZ(k * 2, h[0] + nx, 0.05, h[1] + nz); pos.setXYZ(k * 2 + 1, h[0] - nx, 0.05, h[1] - nz);
          tmp.copy(base).multiplyScalar(it);
          col.setXYZ(k * 2, tmp.r, tmp.g, tmp.b); col.setXYZ(k * 2 + 1, tmp.r, tmp.g, tmp.b);
        }
        pos.needsUpdate = col.needsUpdate = true;
      }
      const dp = dust.attributes.position, dl = dust.attributes.aLife;
      for (let i = 0; i < DUST; i++) {
        let y = dp.getY(i) + dt * 0.12;
        if (y > 5) y = 0;
        dp.setY(i, y);
        dl.setX(i, (0.25 + 0.25 * Math.sin(t * 1.7 + dseed[i] * 5)) * Math.min(1, y * 2) * Math.min(1, 5 - y));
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
      renderer.render(scene, cam);
    }

    // ---- input: hover cursor and tap-to-flick ----
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    function pick(x, y) {
      ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const h = ray.intersectObjects(hits, false).find(i => i.object.parent.visible && solid(i.object.userData.p));
      if (h) return h.object.userData.p;
      // forgiving on touch: the nearest piece to where the ray meets the board
      const t = -ray.ray.origin.y / ray.ray.direction.y;
      if (!(t > 0)) return null;
      const bx = ray.ray.origin.x + ray.ray.direction.x * t, bz = ray.ray.origin.z + ray.ray.direction.z * t;
      let best = null, bd = 0.9;
      for (const p of sim.pieces) if (solid(p)) { const d = Math.hypot(p.x - bx, p.z - bz); if (d < bd) { bd = d; best = p; } }
      return best;
    }
    if (!still) {
      onTap((x, y) => {
        const p = pick(x, y);
        if (!p) return;
        const a = Math.atan2(p.z - cam.position.z, p.x - cam.position.x) + rnd(-0.6, 0.6);
        flick(p, Math.cos(a), Math.sin(a));
      });
      let hoverT = 0;
      hero.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || performance.now() - hoverT < 60) return;
        hoverT = performance.now();
        const r = host.getBoundingClientRect();
        hero.style.cursor = !e.target.closest('a,button') && pick(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : '';
      }, { passive: true });
    }

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host); else addEventListener('resize', resize);
    const run = runner(dt => { step(dt); render(dt); }, () => render(0));

    function dispose() {
      run.stop();
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      GLOW.dispose();
      renderer.dispose();
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); run.stop(); });
    addEventListener('pagehide', e => { if (e.persisted) run.stop(); else dispose(); });
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    return true;
  }

  // ================= 2D canvas fallback (no WebGL) =================
  function start2d() {
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    if (!ctx) return;
    host.appendChild(cv);
    const COL = { w: ['#f1c96a', '#fff3d6'], b: ['#2fd393', '#b6ffe2'] };
    const GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
    let W = 1, H = 1, dpr = 1, cam = null;
    const sparks = [];
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (still) draw(0);
    }
    // a tiny pinhole camera matching the 3D one (38 degree field of view, same view offset)
    function setCam(pose) {
      const c = pose.pos, l = pose.look;
      let f = [l[0] - c[0], l[1] - c[1], l[2] - c[2]]; const fl = Math.hypot(...f); f = f.map(v => v / fl);
      let r = [-f[2], 0, f[0]]; const rl = Math.hypot(...r); r = r.map(v => v / rl); // cross(f, up)
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      cam = { c, f, r, u, F: H * 0.5 / Math.tan(19 * Math.PI / 180), ox: W / 2 - pose.off[0], oy: H / 2 - pose.off[1] };
    }
    function pr(x, y, z) {
      const v = [x - cam.c[0], y - cam.c[1], z - cam.c[2]];
      const s = cam.F / Math.max(v[0] * cam.f[0] + v[1] * cam.f[1] + v[2] * cam.f[2], 0.1);
      return [cam.ox + (v[0] * cam.r[0] + v[2] * cam.r[2]) * s, cam.oy - (v[0] * cam.u[0] + v[1] * cam.u[1] + v[2] * cam.u[2]) * s, s];
    }
    function ring(x, z, rad, n) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = pr(x + Math.cos(a) * rad, 0, z + Math.sin(a) * rad); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    }
    sim.fx.impact = (x, z, by, hit, s) => {
      for (let i = 0; i < 20 + 40 * s; i++) {
        const a = rnd(0, TAU), v = rnd(1, 6) * s + 0.5;
        sparks.push({ x, y: 0.6, z, vx: Math.cos(a) * v, vy: rnd(0, 5), vz: Math.sin(a) * v, l: 1, c: COL[(hit && Math.random() < 0.5 ? hit : by).side][0] });
      }
      shake = Math.max(shake, s);
    };
    function draw(dt) {
      const t = sim.t;
      shake = Math.max(0, shake - dt * 2.5);
      setCam(cameraPose(W, H, t));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#070d0b'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const c0 = pr(0, 0, 0), g = ctx.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], c0[2] * 6);
      g.addColorStop(0, 'rgba(40,140,100,.22)'); g.addColorStop(1, 'rgba(40,140,100,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(60,190,130,.35)';
      for (let i = -3; i <= 3; i++) for (let s = -4; s <= 4; s += 0.25) {
        for (const q of [pr(i, 0, s), pr(s, 0, i)]) { const r = Math.max(0.6, q[2] * 0.018); ctx.fillRect(q[0] - r / 2, q[1] - r / 2, r, r); }
      }
      ctx.strokeStyle = 'rgba(241,201,106,.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      [[-4, -4], [4, -4], [4, 4], [-4, 4], [-4, -4]].forEach(([x, z], i) => { const q = pr(x, 0, z); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.stroke();
      for (const w of sim.waves) {
        const age = t - w.t0;
        if (age < 0 || age > 1.6) continue;
        ctx.strokeStyle = `rgba(255,225,170,${(1 - age / 1.6) * w.s})`; ctx.lineWidth = 2;
        ring(w.x, w.z, age * 3.4, 40); ctx.stroke();
      }
      const A = sim.aim;
      if (A && A.al > 0) {
        const a = pr(A.a.x, 0, A.a.z), b = pr(A.b.x, 0, A.b.z);
        ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 40;
        ctx.strokeStyle = `rgba(241,201,106,${0.8 * A.al})`; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.setLineDash([]);
      }
      const order = sim.pieces.filter(p => p.state !== 'dead').map(p => [p, pr(p.x, p.y + 0.6, p.z)]).sort((a, b) => a[1][2] - b[1][2]);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [p, q] of order) {
        const life = 1 - p.dis, [c1, c2] = COL[p.side];
        ctx.globalAlpha = 0.6 * life; ctx.strokeStyle = c1; ctx.lineWidth = 1.5;
        ring(p.x, p.z, 0.45, 28); ctx.stroke();
        ctx.globalAlpha = life * (0.85 + 0.15 * Math.sin(t * 23 + p.phase * 7)) * (1 - p.flk * 0.4);
        ctx.font = `${Math.round(q[2] * 1.15)}px "Segoe UI Symbol","Apple Symbols",serif`;
        ctx.shadowColor = c1; ctx.shadowBlur = 18 + p.flash * 30;
        ctx.fillStyle = p.flash > 0.3 ? c2 : c1;
        ctx.fillText(GLYPH[p.type], q[0] + (p.flk > 0.5 ? rnd(-3, 3) : 0), q[1]);
        ctx.shadowBlur = 0;
      }
      for (const s of sparks) {
        s.l -= dt * 0.9; s.vy -= 7 * dt; s.x += s.vx * dt; s.y = Math.max(0.03, s.y + s.vy * dt); s.z += s.vz * dt;
        const q = pr(s.x, s.y, s.z);
        ctx.fillStyle = s.c; ctx.globalAlpha = Math.max(0, s.l);
        ctx.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].l <= 0) sparks.splice(i, 1);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!still) onTap((x, y) => {
      let best = null, bd = 50;
      for (const p of sim.pieces) if (solid(p)) { const q = pr(p.x, p.y + 0.4, p.z), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = p; } }
      if (best) { const a = Math.atan2(best.z - cam.c[2], best.x - cam.c[0]) + rnd(-0.6, 0.6); flick(best, Math.cos(a), Math.sin(a)); }
    });
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host); else addEventListener('resize', resize);
    const run = runner(dt => { step(dt); draw(dt); }, () => draw(0));
    addEventListener('pagehide', () => run.stop());
  }

  let ok = false;
  try { ok = start3d(); } catch (e) {
    console.warn('landing3d: 3D unavailable, using 2D', e);
    host.textContent = '';
  }
  if (!ok) try { start2d(); } catch (e) { console.warn('landing3d: 2D fallback failed', e); }
})();
