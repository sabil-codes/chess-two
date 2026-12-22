// site/deep-fried/fry.js: the last thing that happens to a frame. Draws one or two scenes into a high-range picture, adds
// glow, turns it into screen colours, then deep fries it: sharpening, saturation, block noise, colour split and lens bulges.
// window.DFFry.create(T, renderer, {q, calm}) -> { render([{scene, camera, x, y, w, h}]), size(w, h), hit(k), bulge(u, v, k), update(dt), base }
//   x, y, w, h are shares of the picture from the lower left corner. No full-screen flashes are ever made here.
;(function (root) {
  'use strict';
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function create(T, renderer, o) {
    const q = o.q, calm = () => !!o.calm, quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), cam = new T.Camera(); quad.frustumCulled = false; sc.add(quad);
    const mk = (s, d) => { const r = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s, depthBuffer: d }); return r; }, two = [0, 1].map(() => mk(q > 1 ? 4 : q ? 2 : 0, true)), main = mk(0, false), a = mk(0, false), b = mk(0, false);
    const mat = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const bright = mat('varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++){ vec2 o = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * 2.0 * p; vec3 s = min(texture2D(t, v + o).rgb, vec3(14.0)); float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(0.9, 2.2, l) / (1.0 + l); } gl_FragColor = vec4(c * 0.5, 1.0); }', { t: { value: null }, p: { value: new T.Vector2() } });
    const blur = mat('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, d: { value: new T.Vector2() } });
    const U = { t: { value: null }, g: { value: null }, p: { value: new T.Vector2() }, k: { value: .3 }, uT: { value: 0 }, asp: { value: 1.7 }, b0: { value: new T.Vector3() }, b1: { value: new T.Vector3() } };
    const fin = mat(`varying vec2 v; uniform sampler2D t, g; uniform vec2 p; uniform float k, uT, asp; uniform vec3 b0, b1;
      float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 film(vec3 x){ x *= 0.92 / 0.6; x = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * x; vec3 a = x * (x + 0.0245786) - 0.000090537, b = x * (0.983729 * x + 0.4329510) + 0.238081; x = a / b; return pow(clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * x, 0.0, 1.0), vec3(1.0 / 2.2)); }
      vec2 bulge(vec2 u, vec3 b){ vec2 d = (u - b.xy) * vec2(asp, 1.0); float r = length(d), R = 0.22; if (r > R || b.z < 0.01) return u; float s = r / R; return b.xy + (u - b.xy) * mix(1.0, s * s, b.z * 0.7); }
      vec3 at(vec2 u){ return film(texture2D(t, u).rgb + texture2D(g, u).rgb * 0.55); }
      void main(){
        vec2 u = bulge(bulge(v, b0), b1); float f = clamp(k, 0.0, 1.0);
        vec2 cell = floor(u / (p * 12.0)); float tick = floor(uT * 8.0); if (h(cell + tick) < f * f * 0.10) u = (cell + 0.5) * p * 12.0; // a lost block
        vec2 e = (u - 0.5) * f * 0.012; vec3 c = vec3(at(u + e).r, at(u).g, at(u - e).b);
        vec3 s = (at(u + vec2(p.x, 0.0) * 1.5) + at(u - vec2(p.x, 0.0) * 1.5) + at(u + vec2(0.0, p.y) * 1.5) + at(u - vec2(0.0, p.y) * 1.5)) * 0.25; c += (c - s) * (0.35 + f * 2.6); // crisp
        float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.08 + f * 1.1); c = (c - 0.5) * (1.03 + f * 0.55) + 0.5 + f * vec3(0.05, 0.012, -0.05);
        c += (h(floor(v / p / 2.0) + tick) - 0.5) * f * 0.16; float n = mix(64.0, 7.0, f * f); c = mix(c, floor(c * n + 0.5) / n, f * 0.75);
        vec2 w = v - 0.5; c *= 1.0 - 0.45 * smoothstep(0.35, 0.95, length(w * vec2(min(asp, 1.2), 1.0)) * 1.2); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`, U);
    const copy = mat('varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb, 1.0); }', { t: { value: null } });
    const F = { base: .15, k: 0, w: 4, h: 4 }; let turn = 0;
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    F.size = (w, h) => { F.w = w; F.h = h; main.setSize(w, h); a.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2)); b.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2)); U.p.value.set(1 / w, 1 / h); U.asp.value = w / h; };
    F.hit = k => { F.k = Math.max(F.k, calm() ? k * .3 : k); };
    F.bulge = (u, v, k) => { if (calm()) return; const b = turn++ % 2 ? U.b1 : U.b0; b.value.set(u, v, k); };
    F.update = dt => { F.k *= Math.exp(-2.4 * dt); U.uT.value += dt; U.k.value = Math.min(1, (calm() ? F.base * .4 : F.base) + F.k); for (const x of [U.b0, U.b1]) x.value.z *= Math.exp(-3 * dt); };
    F.render = views => {
      // each scene has its own picture: sharing a smoothed one between two views loses the first on phones
      const tm = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping; renderer.autoClear = true;
      views.forEach((s, i) => { const w = Math.max(4, Math.round(s.w * F.w)), h = Math.max(4, Math.round(s.h * F.h)), r = two[i]; if (r.width !== w || r.height !== h) r.setSize(w, h); renderer.setRenderTarget(r); renderer.render(s.scene, s.camera); });
      main.viewport.set(0, 0, F.w, F.h); main.scissor.set(0, 0, F.w, F.h); renderer.setClearColor(0x050201, 1); renderer.setRenderTarget(main); renderer.clear(); renderer.autoClear = false;
      views.forEach((s, i) => { main.viewport.set(Math.round(s.x * F.w), Math.round(s.y * F.h), two[i].width, two[i].height); copy.uniforms.t.value = two[i].texture; pass(copy, main); });
      main.viewport.set(0, 0, F.w, F.h); renderer.autoClear = true;
      if (q) { bright.uniforms.t.value = main.texture; bright.uniforms.p.value.set(1 / F.w, 1 / F.h); pass(bright, a); for (let i = 1; i < 3; i++) { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(4 * i / F.w, 0); pass(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, 4 * i / F.h); pass(blur, a); } }
      U.t.value = main.texture; U.g.value = a.texture; pass(fin, null); renderer.toneMapping = tm;
    };
    F.dispose = () => { for (const r of [main, a, b, ...two]) r.dispose(); };
    return F;
  }
  root.DFFry = { create };
})(window);
