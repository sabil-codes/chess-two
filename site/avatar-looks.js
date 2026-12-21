// site/avatar-looks.js: what each tier wears, and the player's own body, face, hair and colours (data: site/avatars.js).
// avatar3d.js loads this file next to the glTF loader and calls dress() once a model is in place, so no page needs a
// script tag for it. The clothes are built on the player's real body: the model's own shirt and arms are measured, then
// jackets, sleeves, coat skirts, capes, belts and boots are made to fit and skinned to the same skeleton, so every pose
// moves them. The fabrics (weave, trims, tears, gold thread) are drawn by the materials, crisp at any size, with no
// picture files.
//   dress(T, av, model, spec, A, kit)   put a look on (av.bones at rest)
//   tick(av, time)                      moving parts: capes, breath, flies, the floating crown
//   pose(name, p, base, t, time, e)     the idles and emotes this file adds; false when it doesn't know the name
// Works with Three.js r147 and later (colours are converted in the shader, not by three).
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoLooks = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var PI = Math.PI, TAU = PI * 2;
  var clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  var smooth = function(a, b, v){ v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  var lerp = function(a, b, k){ return a + (b - a) * k; };

  // ---------------------------------------------------------------- fabrics
  var GLSL = [
    'varying vec3 vRest; varying vec4 vPart; varying vec3 vRestN;',
    'uniform vec3 uC[6]; uniform vec4 uBody; uniform float uTime; uniform sampler2D uEmblem; uniform float uVar;', // uBody: hip y, neck y, mid z, half width
    'vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }',
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }',
    'float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 3.) * .15; }',
    'float band(float v, float c, float w){ float a = fwidth(v) + 1e-5; return 1. - smoothstep(w - a, w + a, abs(v - c)); }',   // a crisp stripe
    'float over(float v, float c){ float a = fwidth(v) + 1e-5; return smoothstep(c - a, c + a, v); }',                             // a crisp edge
    'float emblem(vec2 q, float i){ if (abs(q.x) > .5 || abs(q.y) > .5) return 0.; return texture2D(uEmblem, vec2((q.x + .5 + i) / 6., q.y + .5)).a; }',
    'float weave(vec2 p, float s){ vec2 q = p * s; float fade = clamp(1.5 - max(fwidth(q.x), fwidth(q.y)) * 4., 0., 1.); return mix(.5, .5 + .5 * sin(q.x * 6.283) * sin(q.y * 6.283), fade); }'
  ].join('\n');

  // each look: body of  void look(vec3 p, vec4 part, vec3 nrm, inout vec3 c, inout float r, inout float m, inout vec3 e, inout float h, inout float keep)
  //   p rest position; part: x = arm length 0 shoulder .. 1 elbow .. 2 wrist, y = leg 0 hip .. 1 knee .. 2 ankle, z = how much arm, w = free
  //   v = height up the torso (0 hip joint .. 1 neck), a = angle round the body (0 front), fr = distance from the front middle line
  var PRE = 'float v = (p.y - uBody.x) / (uBody.y - uBody.x); float a = atan(p.x, p.z - uBody.z); float fr = abs(p.x); float front = step(uBody.z, p.z); vec2 cyl = vec2(a * .12, p.y);\n';
  var LOOKS = {
    // plain colour with a fine weave: c0; uVar 1 = leather, 2 = metal, 3 = skin tight rubber sole
    plain: 'c = uC[0]; r = .82; h = weave(p.xy + p.zz * vec2(1., 0.), 260.) * .15; if (uVar > .5 && uVar < 1.5){ r = .42; h = fbm(p.xy * 90. + p.z * 60.) * .5; } if (uVar > 1.5 && uVar < 2.5){ r = .28; m = 1.; }',

    // ---- Chud: sackcloth, darned and dirty, its edges torn away
    rag: ['float d = fbm(p.xy * 26. + p.zz * 17.); float f = fbm(p.xy * 9. + 3.);',
      'c = mix(uC[0], uC[1], smoothstep(.35, .75, f)); c *= .72 + .4 * d;',
      'float w = weave(vec2(p.x + p.z, p.y), 150.); h = w * .7 + d * .8; c *= .86 + .2 * w;',
      'float patchy = step(.0, .028 - max(abs(p.x - .055), abs(p.y - uBody.x - (uBody.y - uBody.x) * .3))) * front; c = mix(c, uC[2] * (.8 + .3 * w), patchy);', // a sewn-on patch
      'float st = band(max(abs(p.x - .055), abs(p.y - uBody.x - (uBody.y - uBody.x) * .3)), .0245, .0012) * front * step(.5, fract((p.x + p.y) * 160.)); c = mix(c, vec3(.9, .86, .75), st);',
      'float tear = fbm(vec2(a * 5., 1.) * 2.) * .5 + vn(vec2(a * 24., p.y * 30.)) * .5; r = .97;',
      'if (part.z < .4) keep = v - .02 - tear * .17; else keep = 1.02 - part.x - .36 * vn(vec2(p.z * 90., p.x * 40.));',
      'float hole = fbm(vec2(p.x * 21. + 5., p.y * 24.) + p.z * 9.); keep = min(keep, .74 - hole);'].join('\n'),
    rags: ['float d = fbm(p.xy * 30. + p.zz * 19.), f = fbm(p.xy * 11. + 9.); c = mix(uC[1], uC[0], f) * (.65 + .45 * d); r = .97; float w = weave(vec2(p.x + p.z, p.y), 140.); h = w * .6 + d; c *= .85 + .2 * w;',
      'float kn = 1. - smoothstep(.0, .2, abs(part.y - 1.)); c *= 1. - .35 * kn * d; float tear = vn(vec2(atan(p.x - sign(p.x) * .08, p.z - uBody.z) * 7., 2.)); keep = 1.72 - part.y - .34 * tear;',
      'keep = min(keep, .72 - fbm(vec2(p.x * 26., p.y * 19.) + 11.));'].join('\n'),

    // ---- trousers: uVar 0 joggers with a side stripe, 1 tailored with a crease, 2 riding breeches, 3 war-plate cloth, 4 obsidian
    legs: ['float side = abs(p.x) - .055 - part.y * .012; float sd = part.w; float w = weave(vec2(p.x + p.z, p.y), 230.); c = uC[0] * (.9 + .16 * w); r = .85; h = w * .25;',
      'h += .5 * smoothstep(.35, 1., sin(p.y * 170. + p.x * 60. + fbm(p.xy * 40.) * 5.)) * (smoothstep(.25, 0., abs(part.y - 1.)) + smoothstep(1.5, 1.95, part.y));',
      'if (uVar < .5){ float s = band(sd, 0., .13); c = mix(c, uC[1], s); c = mix(c, uC[2], band(abs(sd), .17, .018)); }',
      'else if (uVar < 1.5){ float s = band(abs(abs(sd) - 1.571), 0., .03); c *= 1. + .28 * s * step(.15, part.y); r = .72; c *= .95 + .1 * step(.5, fract((p.x + p.z) * 95.)); }',
      'else if (uVar < 2.5){ float s = band(sd, 0., .16); c = mix(c, uC[1], s); m = s * .8; r = mix(.8, .35, s); }',
      'else if (uVar < 3.5){ vec2 q = vec2(sd * 3.4, p.y * 46.); float g = min(band(fract(q.x + q.y), .5, .06) + band(fract(q.x - q.y), .5, .06), 1.); c = mix(c, uC[1], g * .75); m = g * .7; r = mix(.8, .35, g); h += g; }',
      'else { float s = band(sd, 0., .05); c = mix(c, uC[1], s); e += lin(uC[1]) * s * (1. + .5 * sin(uTime * 1.7 - p.y * 22.)); r = .5; }'].join('\n'),

    // ---- Challenger: a varsity bomber
    bomber: ['float w = weave(vec2(p.x + p.z, p.y), 210.); float slv = step(.5, part.w);',
      'c = mix(uC[0], uC[1], slv); r = mix(.9, .48, slv); h = mix(w * .5, fbm(p.xy * 80.) * .5, slv);',
      'h += .8 * smoothstep(.2, 1., sin(part.x * 24. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.75, .95, 1. - abs(part.x - 1.) * .7);',
      'float seam = band(part.x, .28, .012) * (1. - slv); c *= 1. - .35 * seam;',
      'float rib = max(smoothstep(.095, .085, v) * (1. - slv) * step(part.z, .4), slv * smoothstep(1.72, 1.74, part.x)); rib = max(rib, smoothstep(.93, .94, v) * step(part.x, .15) * (1. - slv));',
      'float rl = slv > .5 ? (part.x - 1.74) * 5.2 : v > .5 ? (v - .94) * 12. : (v + .06) * 6.5; vec3 rc = mix(uC[0] * .7, uC[1], band(rl, .4, .09) + band(rl, .75, .09)); c = mix(c, rc, rib);',
      'h = mix(h, sin(a * 150. + part.x * 0.) * .9, rib * (1. - slv)); r = mix(r, .95, rib);',
      'float zip = band(p.x, 0., .0042) * front * (1. - slv); c = mix(c, vec3(.78, .8, .82), zip); m = max(m, zip); r = mix(r, .3, zip); h += zip * step(.5, fract(p.y * 260.)) * 2.;',
      'float open = (v - .72) * .11; keep = front > .5 && slv < .5 && v > .72 ? fr - open : 1.;',                                      // the collar falls open over the shirt
      'float pk = band(abs(fr - .058 - (v - .3) * .02), 0., .0022) * step(.17, v) * step(v, .36) * front * (1. - slv); c = mix(c, uC[1], pk);',
      'float em = emblem(vec2(-(p.x - .052) / .05, (p.y - mix(uBody.x, uBody.y, .7)) / .05), 1.) * front * (1. - slv); c = mix(c, uC[2], em); h += em;',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .135, (p.y - mix(uBody.x, uBody.y, .5)) / .135), 1.) * bk; c = mix(c, uC[2], eb); h += eb * .8;',
      'float ring = band(length(vec2(p.x, p.y - mix(uBody.x, uBody.y, .5))), .083, .004) * bk; c = mix(c, uC[1], ring);'].join('\n'),

    // ---- Master: a fitted suit in fine wool with a gold pinstripe; its waistcoat, shirt and tie show in the opening
    shirt: ['c = uC[1]; r = .75; h = weave(p.xy, 260.) * .1; float tie = band(p.x, 0., .0085 + (1. - v) * .009) * front; vec3 tc = mix(uC[2], uC[2] * 1.5, step(.62, fract((p.x + p.y) * 62.))); float vest = step(v, .7 + fr * 1.6);',
      'c = mix(c, uC[3] * (.9 + .15 * weave(p.xy, 230.)), vest * step(part.z, .5)); c = mix(c, tc, tie * step(.7 , v + .02)); r = mix(r, .4, tie);',
      'float b = 1. - smoothstep(.0028, .0036, length(vec2(p.x, fract(p.y * 30.) / 30. - .0166))); b *= front * vest; c = mix(c, uC[4], b); m = b; r = mix(r, .3, b);'].join('\n'),
    suit: ['float w = weave(vec2(p.x + p.z, p.y), 250.); float slv = step(.5, part.w); c = uC[0] * (.88 + .2 * w); r = .74; h = w * .2;',
      'float ps = slv > .5 ? band(fract(atan(p.y, p.z) * 2.6), .5, .03) * 0. : band(fract(p.x * 62.), .5, .035); c = mix(c, uC[4], ps * .35);',
      'h += .6 * smoothstep(.4, 1., sin(part.x * 22. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.55, .95, 1. - abs(part.x - 1.));',
      'float edge = .004 + max(0., v - .34) * .066; keep = front > .5 && slv < .5 && v > .34 && v < 1.2 ? fr - edge : 1.;',               // the V of the jacket
      'float lap = (1. - over(fr, edge + .011 + smoothstep(.34, .8, v) * .021)) * step(.34, v) * front * (1. - slv); float notch = band(v - fr * 1.4, .72, .006) * lap;',
      'c = mix(c, uC[3], lap); r = mix(r, .34, lap); c *= 1. - .6 * notch; float le = band(fr, edge + .011 + smoothstep(.34, .8, v) * .021, .0011) * step(.34, v) * front * (1. - slv); c = mix(c, uC[4], le); m = max(m, le);',
      'float mid = band(p.x, .0, .0012) * step(v, .34) * front * (1. - slv); c *= 1. - .7 * mid;',
      'vec2 bp = vec2(fr - .001, v - .27); float bt = max(1. - smoothstep(.0045, .0055, length(vec2(p.x - .012, (v - .28) * .3))), 1. - smoothstep(.0045, .0055, length(vec2(p.x - .012, (v - .14) * .3)))) * front * (1. - slv); c = mix(c, uC[4], bt); m = max(m, bt); r = mix(r, .3, bt);',
      'float cuff = slv * band(part.x, 1.9, .012); c = mix(c, uC[4], cuff); m = max(m, cuff); r = mix(r, .35, cuff); float sq = step(abs(p.x - .056), .011) * step(abs(v - .64 - abs(p.x - .056) * 1.2), .022) * front * (1. - slv); c = mix(c, uC[2], sq);',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .07, (p.y - mix(uBody.x, uBody.y, .74)) / .07), 2.) * bk; c = mix(c, uC[4], eb); m = max(m, eb); r = mix(r, .35, eb); c *= 1. - .5 * band(p.x, 0., .001) * bk * step(v, .6);'].join('\n'),

    // ---- Grandmaster: a dress-uniform greatcoat, frogged with gold
    regal: ['float w = weave(vec2(p.x + p.z, p.y), 240.); float slv = step(.5, part.w); c = uC[0] * (.9 + .16 * w); r = .8; h = w * .2; float g = 0.;',
      'float rows = fract(v * 9.); float fro = band(rows, .5, .13) * step(fr, .054 + .012 * sin(v * 9.)) * step(.2, v) * step(v, .9) * front * (1. - slv); g = max(g, fro); h += fro * sin(p.x * 900.) * .5;',
      'g = max(g, band(p.x, 0., .0024) * front * (1. - slv)); vec2 bq = vec2(fr - .056, (rows - .5) * .031); g = max(g, (1. - smoothstep(.0058, .007, length(bq))) * step(.2, v) * step(v, .9) * front * (1. - slv));',
      'g = max(g, slv * (band(part.x, 1.9, .02) + band(part.x, 1.62, .012))); float cf = slv * smoothstep(1.62, 1.64, part.x); c = mix(c, uC[2], cf);',
      'float vine = band(part.x - 1.76, .07 * sin(atan(p.y - .6, p.z) * 9.), .013) * cf; g = max(g, vine); g = max(g, over(v, .93) * (1. - over(v, .955)) * (1. - slv));',
      'h += .5 * smoothstep(.4, 1., sin(part.x * 22. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.55, .95, 1. - abs(part.x - 1.));',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .12, (p.y - mix(uBody.x, uBody.y, .56)) / .12), 3.) * bk; g = max(g, eb); g = max(g, band(abs(p.x), .03 + v * .045, .002) * bk * step(.05, v) * step(v, .9) * (1. - eb));',
      'g = clamp(g, 0., 1.); c = mix(c, uC[1], g); m = g * .9; r = mix(r, .32, g); h += g * .8;'].join('\n'),

    // ---- Legend: a plate cuirass over quilted cloth
    plate: ['float slv = step(.5, part.w); vec2 q = slv > .5 ? vec2(part.x * 11., atan(p.y - .65, p.z - uBody.z) * 2.) : vec2(a * 5., v * 9.); float qu = band(fract(q.x + q.y), .5, .05) + band(fract(q.x - q.y), .5, .05);',
      'c = uC[2] * (1. - .4 * min(qu, 1.)); r = .85; h = -qu; float pl = (1. - slv) * step(.06, v) * step(part.x, .3) * (1. - step(.94, v));',
      'float chest = smoothstep(.0, .012, p.y - mix(uBody.x, uBody.y, .4) - fr * .28 * front); float lam = fract(v * 8. + fr * 2.2); vec3 steel = uC[0] * (.92 + .12 * fbm(p.xy * vec2(12., 60.)));',
      'c = mix(c, steel, pl); m = mix(m, .92, pl); r = mix(r, .3 + .12 * fbm(p.xy * 50.), pl); h = mix(h, chest * 2.5 + (1. - chest) * smoothstep(0., .25, lam) * 1.6, pl);',
      'float g = band(p.y - mix(uBody.x, uBody.y, .4) - fr * .28 * front, .0, .0035) * pl; g = max(g, band(lam, .06, .06) * (1. - chest) * pl); g = max(g, band(p.x, 0., .002) * chest * front * pl); g = max(g, over(v, .9) * pl);',
      'g = max(g, emblem(vec2(p.x / .085, (p.y - mix(uBody.x, uBody.y, .68)) / .085), 4.) * pl); float fil = band(fbm(vec2(fr * 34., v * 9.)), .5, .025) * chest * pl; g = max(g, fil * .8);',
      'float va = slv * smoothstep(1.02, 1.04, part.x) * (1. - smoothstep(1.86, 1.88, part.x)); c = mix(c, steel, va); m = mix(m, .92, va); r = mix(r, .32, va); g = max(g, slv * (band(part.x, 1.05, .03) + band(part.x, 1.85, .03) + band(part.x, 1.45, .012)));',
      'g = clamp(g, 0., 1.); c = mix(c, uC[1], g); m = mix(m, 1., g); r = mix(r, .24, g); h += g * 1.2;'].join('\n'),

    // ---- Immortal: obsidian silk with a living chessboard of light in it
    cosmic: ['float slv = step(.5, part.w); vec2 q = slv > .5 ? vec2(atan(p.y - .65, p.z - uBody.z) * .1, part.x * .1) : cyl; float n = fbm(q * 28. + uTime * .03); c = mix(uC[0], uC[2], n * .5); r = .38; m = .25; h = n * .4;',
      'vec2 ck = q * 26.; vec2 id = floor(ck); float chk = mod(id.x + id.y, 2.); float tw = .5 + .5 * sin(uTime * 1.3 + h21(id) * 6.28); float rise = slv > .5 ? smoothstep(.9, 1.9, part.x) : smoothstep(.62, .0, v); c = mix(c, uC[2] * 1.5, chk * rise * .7); e += lin(uC[1]) * chk * rise * .22 * tw;',
      'vec2 sc = q * 60.; vec2 si = floor(sc); float star = h21(si); float sd = length(fract(sc) - .5 - .3 * vec2(h21(si + 3.) - .5, h21(si + 9.) - .5)); float s = step(.86, star) * (1. - smoothstep(.05, .16, sd)); e += lin(uC[3]) * s * (.6 + .9 * sin(uTime * 2.4 + star * 90.)) * (1. - rise * .6);',
      'float g = band(p.x, 0., .003) * front * (1. - slv); float lap = band(fr, .02 + max(0., v - .3) * .07, .0035) * front * (1. - slv); g = max(g, lap); g = max(g, slv * (band(part.x, 1.88, .025) + band(part.x, 1.02, .012)));',
      'float bk = (1. - front) * (1. - slv); g = max(g, emblem(vec2(p.x / .13, (p.y - mix(uBody.x, uBody.y, .6)) / .13), 5.) * bk); g = max(g, over(v, .92) * (1. - slv)); g = clamp(g, 0., 1.);',
      'c = mix(c, uC[1], g); m = mix(m, 1., g); r = mix(r, .22, g); e += lin(uC[1]) * g * .22; h += g;'].join('\n'),

    // ---- coat skirts and capes: part.x = across 0..1, part.y = down 0..1; uVar picks the tier's trim
    tail: ['float d = part.y, x = part.x; float w = weave(vec2(x * .9, p.y), 230.); c = uC[0] * (.88 + .18 * w); r = .8; h = w * .2; float g = 0.; float ed = min(x, 1. - x);',
      'if (gl_FrontFacing == false) c = uC[2] * (.85 + .15 * w);',
      'if (uVar < .5){ g = band(ed, .012, .005) ; c *= 1. - .5 * band(x, .5, .002); c = mix(c, uC[1], band(fract(p.x * 62.), .5, .035) * .35 * step(.5, abs(sign(ed - .03)))); }',
      'else if (uVar < 1.5){ g = max(band(ed, .02, .008), band(d, .955, .014)); g = max(g, band(d - .9, .022 * sin(x * 95.), .009)); g = max(g, band(d, .845, .004)); }',
      'else if (uVar < 2.5){ vec2 q = vec2(x * 10., d * 9.); float ck = mod(floor(q.x) + floor(q.y), 2.); float low = step(6., floor(q.y)); c = mix(c, uC[3], ck * low); g = max(band(ed, .012, .006), band(d, .667, .006)); g = max(g, band(d, .985, .012)); if (gl_FrontFacing) { } g = max(g, emblem(vec2((x - .5) / .5, -(d - .33) / .38), 4.)); }',
      'else if (uVar < 3.5){ vec2 q = vec2(x * 14., d * 12.); vec2 id = floor(q); float ck = mod(id.x + id.y, 2.); float up = smoothstep(.25, 1., d); float tw = .5 + .5 * sin(uTime * 1.3 + h21(id) * 6.28); c = mix(c, uC[2], ck * .6); e += lin(uC[1]) * ck * up * .3 * tw; vec2 sc = vec2(x * 40., d * 34.), si = floor(sc); float st = step(.88, h21(si)) * (1. - smoothstep(.05, .2, length(fract(sc) - .5))); e += lin(uC[3]) * st * (1. - up * .5); g = max(band(ed, .012, .006), band(d, .98, .016)); r = .42; e += lin(uC[1]) * g * .25; }',
      'else { float tear = vn(vec2(x * 38., 3.)) * .6 + vn(vec2(x * 11., 1.)) * .4; keep = 1. - d - tear * .3; keep = min(keep, .75 - fbm(vec2(x * 13., d * 9.))); float di = fbm(vec2(x * 16., d * 12.)); c = mix(uC[0], uC[1], di) * (.65 + .5 * di); vec2 pl = abs(fract(vec2(x * 5., d * 4.)) - .5); c = mix(c, uC[2], .45 * max(step(.42, pl.x), step(.42, pl.y))); r = .98; h = w; }',
      'c = mix(c, uC[1], g); m = g * .9; r = mix(r, .32, g); h += g;'].join('\n'),

    // ---- hip plates: rows of steel lames in eight hanging panels, gold at every edge
    lames: ['float x = part.x, d = part.y; float n = 10.; float px = fract(x * n + .5), l = fract(d * 4.); c = uC[0] * (.9 + .14 * fbm(p.xy * vec2(14., 70.))); m = .92; r = .3 + .1 * fbm(p.xy * 50.); h = smoothstep(0., .28, l) * 1.8;',
      'float gap = .5 - abs(px - .5); keep = gap - .02 - .05 * d; keep = min(keep, 1. - d - .16 * pow(abs(px - .5) * 2., 2.)); float g = max(1. - step(.075 + .05 * d, gap), band(l, .05, .05)); g = max(g, step(.93 - .16 * pow(abs(px - .5) * 2., 2.), d)); c = mix(c, uC[1], g); r = mix(r, .24, g); m = mix(m, 1., g); h += g;'].join('\n'),

    // ---- shoes and boots: uVar 0 sneaker, 1 polished leather, 2 riding boot, 3 sabaton, 4 obsidian
    shoe: ['float up = p.y; c = uC[0]; r = .55; h = fbm(p.xz * 90.) * .3; if (uVar < .5){ float sole = 1. - over(up, .017); c = mix(c, uC[1], sole); r = mix(r, .9, sole); c = mix(c, uC[2], band(up, .021, .002)); float lace = step(.5, fract(p.z * 95.)) * step(.02, p.z) * step(.03, up); c = mix(c, uC[1], lace * .8); }',
      'else if (uVar < 2.5){ r = .2; c *= .9; float sole = 1. - over(up, .009); c = mix(c, uC[1] * .5, sole); r = mix(r, .8, sole); }',
      'else if (uVar < 3.5){ m = .92; r = .32; float l = fract(p.z * 42. + up * 10.); h = smoothstep(0., .3, l) * 2.; float g = band(l, .06, .07); c = mix(c, uC[1], g); }',
      'else { r = .3; m = .4; float g = band(up, .016, .004); c = mix(c, uC[1], g); e += lin(uC[1]) * g * .7; }'].join('\n'),
    boot: ['float t = part.y; c = uC[0]; r = .22; h = .7 * smoothstep(.3, 1., sin(t * 30. + fbm(p.xy * 40.) * 6.)) * smoothstep(1.5, 1.9, t); float top = 1. - over(t, 1.12); if (uVar < .5) c *= .9 + .2 * fbm(p.xy * 30.); float g = 0.;',
      'if (uVar < 2.5){ c = mix(c, uC[2], top); g = band(t, 1.12, .012); }',
      'else if (uVar < 3.5){ m = .92; r = .3; float l = fract(t * 5.); h = smoothstep(0., .3, l) * 1.5; g = max(band(t, 1.04, .03), band(l, .06, .07)); g = max(g, band(part.w, 0., .05)); }',
      'else { r = .3; m = .35; g = band(t, 1.03, .02); g = max(g, band(fract(t * 6. + part.w * .6), .5, .05) * .8); e += lin(uC[1]) * g * .4; }',
      'c = mix(c, uC[1], g); m = max(m, g * .9); r = mix(r, .28, g);'].join('\n'),
    glove: 'c = uC[0]; r = .4; h = fbm(p.xy * 90. + p.z * 50.) * .4; if (uVar > 2.5 && uVar < 3.5){ m = .9; r = .3; h = 1.5 * smoothstep(.2, .5, fract((p.x + p.y) * 62.)); } keep = part.x - 1.86; float g = band(part.x, 1.89, .02); c = mix(c, uC[1], g * step(.5, uVar)); m = max(m, g * step(1.5, uVar)); if (uVar < .5) keep = min(keep, 2.62 - part.x);',
    belt: 'c = uC[0]; r = .4; float b = part.y; h = fbm(p.xy * 90.) * .3; float g = max(band(b, .06, .06), band(b, .94, .06)); c = mix(c, uC[1], g * step(.5, uVar)); m = g * .9 * step(.5, uVar); if (uVar > 3.5) e += lin(uC[1]) * g * .3;',
    sash: 'float s = p.y - mix(uBody.x, uBody.y, .47) - p.x * 1.55 * (front * 2. - 1.); float ww = .021; keep = ww - abs(s); c = uC[0] * (.9 + .15 * weave(p.xy, 260.)); r = .45; h = sin(s * 900.) * .3; float g = band(abs(s), ww - .004, .0022); c = mix(c, uC[1], g); m = g * .9; if (v > .93 || v < -.05) keep = -1.;',

    // ---- hair, brows and beards drawn over a shape: strands running along part.y
    hair: 'float s = vn(vec2(part.x * 150., part.y * 7.)), s2 = vn(vec2(part.x * 46., part.y * 3. + 5.)); c = uC[0] * (.5 + .55 * s + .35 * s2); r = .5; h = s * 1.6 + s2 * 1.6; keep = 1. - part.y - .16 * vn(vec2(part.x * 60., 1.)) - .1 * vn(vec2(part.x * 170., 2.));',
    beard: 'float s = vn(vec2(p.x * 900., p.y * 190.)), b = vn(p.xy * 330. + p.zz * 200.); c = uC[0] * (.45 + .75 * s); r = .8; h = s * 1.5; keep = part.w - .32 - .3 * b;'
  };
  // the picture sheet of chess emblems (pawn, knight, bishop, rook, queen, king) used for badges and embroidery
  var emblemTex = null;
  var PIECES = [
    'M50 14a13 13 0 0 1 8 23h8v8H59c0 14 4 24 14 33v10H27V78c10-9 14-19 14-33h-7v-8h8a13 13 0 0 1 8-23z',
    'M30 88V78c0-16 12-22 16-34-8 6-14 10-22 9l-6-9c10-6 14-20 24-27l4-9 7 8c18 5 27 22 23 42-2 10-4 13-3 20v10z',
    'M50 8a6 6 0 0 1 4 10c10 8 17 17 17 27 0 7-4 12-9 15 1 8 4 13 10 18v10H28V78c6-5 9-10 10-18-5-3-9-8-9-15 0-10 7-19 17-27a6 6 0 0 1 4-10zM52 30l-4 0-3 22 4 0z',
    'M26 12h11v9h8v-9h10v9h8v-9h11v22l-8 7c0 14 2 25 8 34v13H26V75c6-9 8-20 8-34l-8-7z',
    'M50 6a6 6 0 0 1 4 10l9 20 14-15a5 5 0 1 1 4 3L70 62c0 6 1 11 5 16v10H25V78c4-5 5-10 5-16L19 24a5 5 0 1 1 4-3l14 15 9-20a6 6 0 0 1 4-10z',
    'M46 4h8v8h8v8h-8v8c14-4 28 2 28 18 0 12-8 18-10 32v10H28V78c-2-14-10-20-10-32 0-16 14-22 28-18v-8h-8v-8h8z'
  ];
  function emblems(T){
    if (emblemTex) return emblemTex;
    var c = document.createElement('canvas'); c.width = 1536; c.height = 256; var x = c.getContext('2d');
    if (typeof Path2D === 'function') PIECES.forEach(function(d, i){ x.save(); x.translate(i * 256 + 8, 8); x.scale(2.4, 2.4); x.fillStyle = '#fff'; x.fill(new Path2D(d), 'evenodd'); x.restore(); });
    emblemTex = new T.CanvasTexture(c); emblemTex.anisotropy = 4;
    return emblemTex;
  }
  var hex3 = function(T, h){ var n = parseInt(String(h).slice(1), 16) || 0; return new T.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

  // one cloth material: a look, its colours, its variant. rigid: no rest position attribute needed (plain colour parts)
  function fabric(T, L, look, colors, variant, opts){
    opts = opts || {};
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0, side: opts.side === undefined ? T.DoubleSide : opts.side });
    m.name = 'Look.' + look; m.envMapIntensity = opts.env === undefined ? .55 : opts.env;
    colors = colors || []; var cs = []; for (var i = 0; i < 6; i++) cs.push(hex3(T, colors[i] || colors[0] || '#888888'));
    var U = { uC: { value: cs }, uBody: L.body, uTime: L.time, uEmblem: { value: emblems(T) }, uVar: { value: variant || 0 }, uSway: { value: opts.sway || 0 } };
    m.extensions = { derivatives: true };
    m.onBeforeCompile = function(sh){
      for (var k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPart; varying vec3 vRest; varying vec4 vPart; varying vec3 vRestN; uniform float uTime, uSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vPart = aPart; vRestN = normal;\n if (uSway > 0.){ float d = aPart.y * aPart.y * uSway; transformed.z -= d * (.035 + .03 * sin(uTime * 1.5 - aPart.y * 2.6) + .012 * sin(uTime * 2.7 + aPart.x * 7.)); transformed.x += d * .016 * sin(uTime * 1.1 + aPart.y * 2.); }');
      var f = sh.fragmentShader;
      f = f.replace('#include <common>', '#include <common>\n' + GLSL + '\nvoid look(vec3 p, vec4 part, vec3 nrm, inout vec3 c, inout float r, inout float m, inout vec3 e, inout float h, inout float keep){\n' + PRE + LOOKS[look] + '\n}\nvec3 lkC, lkE; float lkR, lkM, lkH;');
      f = f.replace('#include <color_fragment>', '#include <color_fragment>\n lkC = vec3(.5); lkE = vec3(0.); lkR = .8; lkM = 0.; lkH = 0.; float lkK = 1.; look(vRest, vPart, vRestN, lkC, lkR, lkM, lkE, lkH, lkK); if (lkK < 0.) discard; diffuseColor.rgb *= lin(clamp(lkC, 0., 1.));');
      f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(lkR, .08, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(lkM, 0., 1.);');
      f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lkE;');
      // folds, seams and stitches: tilt the surface by the slope of the height the look returned
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = clamp(dFdx(lkH), -.6, .6), hy = clamp(dFdy(lkH), -.6, .6); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 g = sign(det) * (hx * r1 + hy * r2) * .0011; normal = normalize(abs(det) * normal - g); }');
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = function(){ return 'look:' + look; };
    L.mats.push(m);
    return m;
  }

  // ---------------------------------------------------------------- measuring the body
  // every vertex of a skinned mesh where the rest pose puts it, in the avatar's own space (about .95 tall, facing +z)
  function harvest(T, L, meshes){
    var out = { p: [], w: [], tri: [], part: [] }, map = {}, v = new T.Vector3(), inv = L.inv, key;
    meshes.forEach(function(o){
      var g = o.geometry, pos = g.attributes.position, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count, idx = new Array(n), bones = o.skeleton.bones;
      var fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
      o.skeleton.update();
      for (var i = 0; i < n; i++){
        v.fromBufferAttribute(pos, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        key = Math.round(v.x * 9000) + ',' + Math.round(v.y * 9000) + ',' + Math.round(v.z * 9000); // welded: a seam in the picture layout is not a seam in the cloth
        if (map[key] === undefined){
          map[key] = out.p.length / 3; out.p.push(v.x, v.y, v.z);
          var ws = {}, get = ['getX', 'getY', 'getZ', 'getW'], tot = 0, wt = [], k;
          for (var q = 0; q < 4; q++){ var ww = sw[get[q]](i); if (ww > 0){ var bn = bones[sk[get[q]](i)]; if (bn){ ws[bn.name] = (ws[bn.name] || 0) + ww; tot += ww; } } }
          for (k in ws) wt.push([k, ws[k] / tot]);
          out.w.push(wt);
        }
        idx[i] = map[key];
      }
      var ix = g.index;
      for (var t = 0; t < ix.count; t += 3){ var a = idx[ix.getX(t)], b = idx[ix.getX(t + 1)], c = idx[ix.getX(t + 2)]; if (a !== b && b !== c && a !== c) out.tri.push(a, b, c); }
    });
    // smooth normals from the welded shape
    var N = new Float32Array(out.p.length), P = out.p;
    for (var t2 = 0; t2 < out.tri.length; t2 += 3){
      var A = out.tri[t2] * 3, B = out.tri[t2 + 1] * 3, C = out.tri[t2 + 2] * 3;
      var ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], wx = P[C] - P[A], wy = P[C + 1] - P[A + 1], wz = P[C + 2] - P[A + 2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      [A, B, C].forEach(function(q){ N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; });
    }
    for (var i2 = 0; i2 < N.length; i2 += 3){ var l = Math.hypot(N[i2], N[i2 + 1], N[i2 + 2]) || 1; N[i2] /= l; N[i2 + 1] /= l; N[i2 + 2] /= l; }
    out.n = N;
    for (var i3 = 0; i3 < out.w.length; i3++) out.part.push(partOf(L, P[i3 * 3], P[i3 * 3 + 1], P[i3 * 3 + 2], out.w[i3]));
    return out;
  }
  var along = function(J, x, y, z){ // where a point sits along a chain of joints: 0 at the first, 1 at the second, ...
    var best = 0, bd = 1e9;
    for (var i = 0; i < J.length - 1; i++){
      var a = J[i], b = J[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz;
      var t = ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / l2, lo = i === 0 ? -.6 : 0, hi = i === J.length - 2 ? 1.6 : 1; t = clamp(t, lo, hi);
      var ex = x - a.x - dx * t, ey = y - a.y - dy * t, ez = z - a.z - dz * t, d = ex * ex + ey * ey + ez * ez;
      if (d < bd){ bd = d; best = i + t; }
    }
    return best;
  };
  // [arm length, leg length, how much arm, angle round the leg (0 = the outside)]
  function partOf(L, x, y, z, wt){
    var s = x >= 0 ? 'l' : 'r', arm = 0;
    wt.forEach(function(w){ if (/^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(w[0])) arm += w[1]; });
    var lt = along(L.leg[s], x, y, z), ax = lerp(L.leg[s][0].x, L.leg[s][2].x, clamp(lt / 2, 0, 1)), az = lerp(L.leg[s][0].z, L.leg[s][2].z, clamp(lt / 2, 0, 1));
    return [lerp(-.5, along(L.arm[s], x, y, z), smooth(.02, .4, arm)), lt, arm, Math.atan2(z - az, (x - ax) * (x >= 0 ? 1 : -1))];
  }

  // a skinned mesh from points already in the avatar's rest space. verts: {p:[], n:[], part:[], w:[[bone, weight]..], tri:[]}
  function skinned(T, L, g, mat, name){
    var n = g.p.length / 3, geo = new T.BufferGeometry(), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), pa = new Float32Array(n * 4);
    for (var i = 0; i < n; i++){
      var w = g.w[i].slice().sort(function(a, b){ return b[1] - a[1]; }).slice(0, 4), tot = w.reduce(function(s, q){ return s + q[1]; }, 0) || 1;
      for (var k = 0; k < w.length; k++){ si[i * 4 + k] = L.boneIndex[w[k][0]] || 0; sw[i * 4 + k] = w[k][1] / tot; }
      for (var q = 0; q < 4; q++) pa[i * 4 + q] = g.part[i][q] || 0;
    }
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(g.p), 3));
    geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); geo.setAttribute('aPart', new T.BufferAttribute(pa, 4));
    geo.setIndex(g.tri);
    if (g.n) geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(g.n), 3)); else geo.computeVertexNormals();
    var m = new T.SkinnedMesh(geo, mat); m.name = 'look_' + (name || ''); m.frustumCulled = false;
    m.bind(L.skeleton, L.identity); L.group.add(m); L.geos.push(geo);
    return m;
  }
  // a second skin: the triangles that pass keep(i), pushed out along their normals by thick(i)
  function shell(T, L, src, keep, thick, mat, name, setPart){
    var map = {}, g = { p: [], n: [], part: [], w: [], tri: [] };
    var add = function(i){ if (map[i] !== undefined) return map[i]; var d = thick(i, src), q = i * 3, k = g.p.length / 3; g.p.push(src.p[q] + src.n[q] * d, src.p[q + 1] + src.n[q + 1] * d, src.p[q + 2] + src.n[q + 2] * d);
      g.n.push(src.n[q], src.n[q + 1], src.n[q + 2]); g.part.push(setPart ? setPart(src.part[i], i) : src.part[i]); g.w.push(src.w[i]); return map[i] = k; };
    for (var t = 0; t < src.tri.length; t += 3){ var a = src.tri[t], b = src.tri[t + 1], c = src.tri[t + 2]; if (keep(a) && keep(b) && keep(c)) g.tri.push(add(a), add(b), add(c)); }
    return g.tri.length ? skinned(T, L, g, mat, name) : null;
  }
  // a tube round a limb: rings from t0 to t1 along the joints J, as wide as the body there plus thick(t, angle)
  function tube(T, L, src, J, t0, t1, rings, seg, pick, thick, weights, mat, name, partFn){
    var g = { p: [], part: [], w: [], tri: [] }, i, j, R = [], at = function(t){ var k = clamp(Math.floor(t), 0, J.length - 2), f = t - k; return [lerp(J[k].x, J[k + 1].x, f), lerp(J[k].y, J[k + 1].y, f), lerp(J[k].z, J[k + 1].z, f), k]; };
    var frame = function(t){ var a = at(t - .12), b = at(t + .12), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]); d = d.map(function(x){ return x / l; });
      var u = [0, 0, 1], dt = d[2]; u = [u[0] - d[0] * dt, u[1] - d[1] * dt, u[2] - d[2] * dt]; l = Math.hypot(u[0], u[1], u[2]); u = u.map(function(x){ return x / l; });
      return { c: at(t), d: d, u: u, v: [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]] }; };
    var ids = []; for (i = 0; i < src.w.length; i++) if (pick(i)) ids.push(i);
    var F = []; for (i = 0; i <= rings; i++) F.push(frame(lerp(t0, t1, i / rings)));
    for (i = 0; i <= rings; i++){ var row = new Array(seg).fill(0); R.push(row); }
    ids.forEach(function(q){ // the widest point of the body in each direction, near each ring
      var x = src.p[q * 3], y = src.p[q * 3 + 1], z = src.p[q * 3 + 2];
      for (var r = 0; r <= rings; r++){ var f = F[r], dx = x - f.c[0], dy = y - f.c[1], dz = z - f.c[2], h = dx * f.d[0] + dy * f.d[1] + dz * f.d[2]; if (Math.abs(h) > .022) continue;
        var uu = dx * f.u[0] + dy * f.u[1] + dz * f.u[2], vv = dx * f.v[0] + dy * f.v[1] + dz * f.v[2], rr = Math.hypot(uu, vv); if (rr > .11) continue;
        var s = Math.round((Math.atan2(vv, uu) / TAU + 1) * seg) % seg; for (var o = -1; o <= 1; o++){ var e = (s + o + seg) % seg; if (rr > R[r][e]) R[r][e] = rr; } } });
    for (i = 0; i <= rings; i++){ var mx = Math.max.apply(null, R[i]) || .03, md = 0, c = 0; for (j = 0; j < seg; j++) if (R[i][j]){ md += R[i][j]; c++; } md = c ? md / c : mx; for (j = 0; j < seg; j++) if (!R[i][j]) R[i][j] = md; }
    for (var pass = 0; pass < 2; pass++) R = R.map(function(row, r){ return row.map(function(v, s){ var up = R[Math.max(0, r - 1)][s], dn = R[Math.min(rings, r + 1)][s]; return (v * 2 + row[(s + 1) % seg] + row[(s + seg - 1) % seg] + up + dn) / 6; }); });
    for (i = 0; i <= rings; i++){ var t = lerp(t0, t1, i / rings), f2 = F[i];
      for (j = 0; j <= seg; j++){ var a2 = j / seg * TAU, rad = R[i][j % seg] + thick(t, a2), cu = Math.cos(a2) * rad, sv = Math.sin(a2) * rad;
        g.p.push(f2.c[0] + f2.u[0] * cu + f2.v[0] * sv, f2.c[1] + f2.u[1] * cu + f2.v[1] * sv, f2.c[2] + f2.u[2] * cu + f2.v[2] * sv);
        g.part.push(partFn(t, a2)); g.w.push(weights(t)); } }
    for (i = 0; i < rings; i++) for (j = 0; j < seg; j++){ var q0 = i * (seg + 1) + j, q1 = q0 + seg + 1; g.tri.push(q0, q1, q0 + 1, q0 + 1, q1, q1 + 1); }
    var m = skinned(T, L, g, mat, name); fixSeam(m.geometry, rings, seg); return m;
  }
  function fixSeam(geo, rings, seg){ var n = geo.attributes.normal; for (var i = 0; i <= rings; i++){ var a = i * (seg + 1), b = a + seg, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  var armWeights = function(s){ return function(t){ var u = 1 - smooth(.8, 1.2, t), h = smooth(1.8, 2.15, t), l = 1 - u - h, c = t < .12 ? (.12 - t) * 2.2 : 0; return [['upperarm_' + s, u * (1 - c)], ['lowerarm_' + s, Math.max(0, l)], ['hand_' + s, h], ['clavicle_' + s, u * c]]; }; };
  var legWeights = function(s){ return function(t){ var u = 1 - smooth(.82, 1.18, t), f = smooth(1.85, 2.1, t); return [['thigh_' + s, u], ['calf_' + s, Math.max(0, 1 - u - f)], ['foot_' + s, f]]; }; };

  // how far the clothed body reaches at a height, in 48 directions round its middle (arms left out)
  function girth(L, src, y, tall){
    var S = 48, R = new Array(S).fill(0), zc = L.mid;
    for (var i = 0; i < src.w.length; i++){ if (src.part[i][2] > .3) continue; var dy = src.p[i * 3 + 1] - y; if (Math.abs(dy) > (tall || .02)) continue;
      var x = src.p[i * 3], z = src.p[i * 3 + 2] - zc, r = Math.hypot(x, z), s = Math.round((Math.atan2(x, z) / TAU + 1) * S) % S; if (r < .22) for (var o = -1; o <= 1; o++){ var e = (s + o + S) % S; if (r > R[e]) R[e] = r; } }
    var known = R.filter(function(v){ return v; }), md = known.length ? known.reduce(function(a, b){ return a + b; }, 0) / known.length : .08;
    R = R.map(function(v){ return v || md; });
    for (var p = 0; p < 3; p++) R = R.map(function(v, s){ return (v * 2 + R[(s + 1) % S] + R[(s + S - 1) % S]) / 4; });
    return function(a){ var f = ((a / TAU) % 1 + 1) % 1 * S, k = Math.floor(f); return lerp(R[k % S], R[(k + 1) % S], f - k); };
  }
  // a skirt hung from the waist: from angle a0 round to a1 (0 = front), y0 down to y1, flaring out
  function skirt(T, L, src, o, mat, name){
    var g = { p: [], part: [], w: [], tri: [] }, R = o.rows || 12, C = o.cols || 44, G0 = girth(L, src, o.y0), G1 = girth(L, src, o.y0 - .05), i, j;
    var hip = function(a){ return Math.max(G0(a), G1(a)); };
    for (i = 0; i <= R; i++){ var d = i / R, y = lerp(o.y0, o.y1, d);
      for (j = 0; j <= C; j++){ var x = j / C, a = lerp(o.a0, o.a1, x), r = lerp(G0(a), hip(a), smooth(0, .3, d)) + o.off + d * o.flare + (o.fold || 0) * d * Math.sin(x * PI * 2 * (o.folds || 7)) * (.6 + .4 * Math.sin(x * 19));
        var back = (1 - Math.cos(a)) / 2; r += d * (o.back || 0) * back;
        g.p.push(Math.sin(a) * r, y + (o.dip ? o.dip(x, d) : 0), L.mid + Math.cos(a) * r); g.part.push([x, d, 0, 0]);
        var sx = Math.sin(a), k = smooth(.12, .8, d) * .62, l = smooth(-.55, .55, sx); g.w.push([['pelvis', 1 - k], ['thigh_l', k * l], ['thigh_r', k * (1 - l)]]); } }
    for (i = 0; i < R; i++) for (j = 0; j < C; j++){ var q = i * (C + 1) + j, q1 = q + C + 1; g.tri.push(q, q1, q + 1, q + 1, q1, q1 + 1); }
    return skinned(T, L, g, mat, name);
  }
  // a cape from the shoulders: hugs the back at the top, hangs free below
  function capeMesh(T, L, src, o, mat, name){
    var g = { p: [], part: [], w: [], tri: [] }, R = o.rows || 18, C = o.cols || 28, i, j, top = L.y.neck - .012, GS = [];
    for (i = 0; i <= R; i++) GS.push(girth(L, src, Math.max(lerp(top, o.y1, i / R), L.y.hip - .02), .025));
    for (i = 0; i <= R; i++){ var d = i / R, y = lerp(top, o.y1, d);
      for (j = 0; j <= C; j++){ var x = j / C, sx = x * 2 - 1, half = lerp(o.top || .06, o.wide, smooth(0, .22, d) * .72 + d * .28);
        var px = sx * half, drop = Math.pow(Math.abs(sx), 2) * .035 * (1 - smooth(0, .3, d));
        var rr = GS[i](PI + sx * .9), bz = L.mid - rr * Math.sqrt(Math.max(.05, 1 - Math.pow(clamp(Math.abs(px) / (rr * 1.25 + .02), 0, .98), 2))) - o.off;
        var z = Math.min(bz, L.back - o.off * .5 + .02) - d * (o.out || .04) + Math.sin(x * PI * 2 * (o.folds || 5)) * .010 * smooth(.08, .6, d);
        if (d < .1) z = lerp(L.mid - .01 - .035 * (1 - sx * sx * .4), z, smooth(0, .1, d));
        g.p.push(px, y - drop, z); g.part.push([x, d, 0, 0]);
        var s = 1 - smooth(.15, .6, d), th = smooth(.55, 1, d) * .35, l = smooth(-.6, .6, sx); g.w.push([['spine_03', s], ['pelvis', Math.max(0, 1 - s - th)], ['thigh_l', th * l], ['thigh_r', th * (1 - l)]]); } }
    for (i = 0; i < R; i++) for (j = 0; j < C; j++){ var q = i * (C + 1) + j, q1 = q + C + 1; g.tri.push(q, q + 1, q1, q + 1, q1 + 1, q1); }
    return skinned(T, L, g, mat, name);
  }
  // a closed band round the body (belt, collar) from y0 to y1
  function bandMesh(T, L, src, o, mat, name){
    var g = { p: [], part: [], w: [], tri: [] }, C = 48, i, j, rows = o.rows || 3, a0 = o.a0 === undefined ? 0 : o.a0, a1 = o.a1 === undefined ? TAU : o.a1, G = o.G || girth(L, src, (o.y0 + o.y1) / 2);
    for (i = 0; i <= rows; i++){ var d = i / rows, bulge = Math.sin(d * PI) * (o.bulge || .002); for (j = 0; j <= C; j++){ var a = lerp(a0, a1, j / C), r = G(a) + o.off + bulge + d * (o.lean || 0);
      g.p.push(Math.sin(a) * r, lerp(o.y0, o.y1, d) + (o.rise ? o.rise(a) * d : 0), (o.z === undefined ? L.mid : o.z) + Math.cos(a) * r); g.part.push([a / TAU, d, 0, 0]); g.w.push(o.w || [['pelvis', .6], ['spine_01', .4]]); } }
    for (i = 0; i < rows; i++) for (j = 0; j < C; j++){ var q = i * (C + 1) + j, q1 = q + C + 1; g.tri.push(q, q + 1, q1, q + 1, q1 + 1, q1); }
    return skinned(T, L, g, mat, name);
  }
  // a hard part (badge, buckle, crown) placed at a point in the avatar's rest space and carried by one bone
  function rigid(T, L, bone, geo, mat, x, y, z, rx, ry, rz){
    var b = L.bones[bone]; if (!b) return null;
    if (!geo.attributes.aPart) geo.setAttribute('aPart', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4), 4));
    var m = new T.Mesh(geo, mat); m.frustumCulled = false; m.name = 'look_part';
    var M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(1, 1, 1));
    m.matrix.copy(L.boneInv[bone]).multiply(M); m.matrix.decompose(m.position, m.quaternion, m.scale); b.add(m); L.geos.push(geo); L.parts.push(m);
    return m;
  }

  // ---------------------------------------------------------------- the tiers' clothes
  var LEATHER = ['#3a2a20', '#c9a24a'];
  function top(T, L, S, tier, C){
    var suit = S.suit, arms = S.arms, armless = function(i){ return suit.part[i][2] < .5 && suit.p[i * 3 + 1] > L.y.hip - .012; }, isTop = function(i){ return suit.p[i * 3 + 1] > L.y.hip - .012 && (suit.part[i][2] > .45 || suit.p[i * 3 + 1] > L.y.hip + .0); };
    var body4 = function(p){ return [p[0], p[1], p[2], 0]; };
    var cloth = S.tops, onTop = function(i){ return cloth.p[i * 3 + 1] > L.y.hip - .02 && cloth.part[i][0] < 1.3; };
    var sleeves = function(mat, t0, t1, thick){ ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.arm[s], t0, t1, 18, 20, function(i){ return S.both.part[i][2] > .35 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][0] < 2.05; }, thick, armWeights(s), mat, 'sleeve', function(t, a){ return [t, 0, 1, 1]; }); }); };
    var m, y = L.y, H = y.neck - y.hip, vy = function(v){ return y.hip + v * H; };
    if (tier === 0){
      m = fabric(T, L, 'rag', C.top); shell(T, L, cloth, onTop, function(i){ return .0035 + .002 * Math.sin(cloth.p[i * 3 + 1] * 90 + cloth.p[i * 3] * 50); }, m, 'rag', body4);
    } else if (tier === 2){
      m = fabric(T, L, 'bomber', C.top);
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0085 + .011 * smooth(.04, .16, v) * (1 - smooth(.55, .9, v)); }, m, 'bomber', body4);
      sleeves(m, .2, 1.95, function(t){ return .0095 + .006 * smooth(.3, .8, t) * (1 - smooth(1.55, 1.74, t)) + .0035 * Math.sin(t * 17) * smooth(.4, .8, t) * (1 - smooth(1.5, 1.7, t)); });
      bandMesh(T, L, suit, { y0: vy(.925), y1: vy(1.05), off: .010, G: neckGirth(L, S), z: L.neckZ, lean: .006, a0: .35, a1: TAU - .35, w: [['spine_03', .6], ['neck_01', .4]] }, m, 'collar').geometry; partFill(L.last, [0, 0, 0, 0]);
    } else if (tier === 3){
      m = fabric(T, L, 'suit', C.top); shell(T, L, cloth, onTop, function(i){ return .0022; }, fabric(T, L, 'shirt', C.top), 'shirt', body4);
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0085 + .004 * smooth(.75, .95, v) * smooth(.1, .5, Math.abs(cloth.p[i * 3]) * 9); }, m, 'suit', body4);
      sleeves(m, .2, 1.93, function(t){ return .009 + .0015 * Math.sin(t * 19) * smooth(.4, .8, t); });
      skirt(T, L, suit, { y0: vy(.05), y1: vy(-.40), a0: .10, a1: TAU - .10, off: .0085, flare: .014, back: .012, fold: .003, folds: 5, dip: function(x, d){ return d * .02 * (1 - Math.pow(Math.abs(x * 2 - 1), 6)) * -1; } }, fabric(T, L, 'tail', [C.top[0], C.top[4], C.top[3]], 0), 'jacket');
      bandMesh(T, L, suit, { y0: vy(.95), y1: vy(1.045), off: .0045, G: neckGirth(L, S), z: L.neckZ, a0: .2, a1: TAU - .2, lean: .004, w: [['spine_03', .5], ['neck_01', .5]] }, fabric(T, L, 'plain', [C.top[1]]), 'shirtcollar');
      // a fine watch chain and a bishop on the lapel
      chain(T, L, fabric(T, L, 'plain', [C.top[4]], 2, { env: 1 }), [[-.012, vy(.42)], [.045, vy(.36)], [.07, vy(.44)]], S);
    } else if (tier === 4){
      m = fabric(T, L, 'regal', C.top, 0, { env: .8 });
      shell(T, L, cloth, onTop, function(){ return .010; }, m, 'coat', body4);
      sleeves(m, .2, 1.95, function(t){ return .0105 + .010 * smooth(1.55, 1.68, t) + .0015 * Math.sin(t * 19) * smooth(.4, .8, t); });
      skirt(T, L, suit, { y0: vy(.06), y1: L.y.knee - .035, a0: .16, a1: TAU - .16, off: .011, flare: .062, back: .03, fold: .009, folds: 8 }, fabric(T, L, 'tail', C.top, 1, { env: .8 }), 'coattail');
      bandMesh(T, L, suit, { y0: vy(.93), y1: vy(1.12), off: .009, G: neckGirth(L, S), z: L.neckZ, a0: .3, a1: TAU - .3, lean: .009, w: [['spine_03', .5], ['neck_01', .5]] }, fabric(T, L, 'belt', [C.top[2], C.top[1]], 1), 'collar');
      belt(T, L, S, [LEATHER[0], C.top[1]], vy(.075), .0175, .014);
      shell(T, L, cloth, function(i){ return onTop(i) && cloth.part[i][2] < .5; }, function(){ return .0128; }, fabric(T, L, 'sash', [C.accent, C.top[1]], 0, { env: .8 }), 'sash', body4);
      epaulettes(T, L, S, C.top[1]);
      medals(T, L, S, [C.top[1], C.accent, '#e9e4d6']);
    } else if (tier === 5){
      m = fabric(T, L, 'plate', C.top, 0, { env: 1 });
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H, x = Math.abs(cloth.p[i * 3]); return .010 + .012 * smooth(.35, .55, v) * (1 - smooth(.75, .95, v)) * (1 - smooth(.03, .10, x) * .4) * (cloth.p[i * 3 + 2] > L.mid ? 1 : .5); }, m, 'cuirass', body4);
      sleeves(m, .2, 1.95, function(t){ return .0095 + .0075 * smooth(1.0, 1.06, t) + .004 * smooth(1.5, 1.9, t); });
      skirt(T, L, suit, { y0: vy(.10), y1: vy(-.46), a0: 0, a1: TAU, off: .010, flare: .030, fold: .006, folds: 14, rows: 10 }, fabric(T, L, 'tail', [C.top[2], C.top[1], C.top[2]], 1), 'kilt');
      skirt(T, L, suit, { y0: vy(.10), y1: vy(-.30), a0: 0, a1: TAU, off: .017, flare: .032, rows: 10, cols: 60 }, fabric(T, L, 'lames', C.top, 0, { env: 1 }), 'tassets');
      belt(T, L, S, [C.top[1], C.top[1]], vy(.11), .015, .018, true);
      pauldrons(T, L, C.top);
      bandMesh(T, L, suit, { y0: vy(.93), y1: vy(1.08), off: .012, G: neckGirth(L, S), z: L.neckZ, lean: .010, w: [['spine_03', .7], ['neck_01', .3]] }, fabric(T, L, 'plain', [C.top[1]], 2, { env: 1 }), 'gorget');
    } else if (tier === 6){
      m = fabric(T, L, 'cosmic', C.top, 0, { env: .8 });
      shell(T, L, cloth, onTop, function(i){ return .010; }, m, 'robe', body4);
      sleeves(m, .2, 1.92, function(t){ return .010 + .034 * Math.pow(smooth(.95, 1.95, t), 1.6); });
      skirt(T, L, suit, { y0: vy(.08), y1: L.y.ankle + .012, a0: .22, a1: TAU - .22, off: .011, flare: .105, back: .06, fold: .012, folds: 9, rows: 18, cols: 56 }, fabric(T, L, 'tail', C.top, 3, { env: .8, sway: .35 }), 'robetail');
      bandMesh(T, L, suit, { y0: vy(.92), y1: vy(1.05), off: .012, G: neckGirth(L, S), z: L.neckZ, a0: .75, a1: TAU - .75, lean: .042, rise: function(a){ return .052 * Math.pow((1 - Math.cos(a)) / 2, 1.5); }, rows: 6, w: [['spine_03', .8], ['neck_01', .2]] }, fabric(T, L, 'belt', [C.top[0], C.top[1]], 4), 'fan');
      belt(T, L, S, [C.top[1], C.top[1]], vy(.09), .012, .014, true);
    }
  }
  function partFill(m, v){ if (!m) return; var a = m.geometry.attributes.aPart; for (var i = 0; i < a.count; i++) a.setXYZW(i, v[0], v[1], v[2], v[3]); }
  function neckGirth(L, S){ if (S._neck) return S._neck; var src = S.body, z = 0, n = 0, i, y = L.y.neck + .012, pts = [];
    for (i = 0; i < src.w.length; i++) if (Math.abs(src.p[i * 3 + 1] - y) < .012 && Math.abs(src.p[i * 3]) < .06){ pts.push(i); }
    var z0 = 1e9, z1 = -1e9; pts.forEach(function(i){ z0 = Math.min(z0, src.p[i * 3 + 2]); z1 = Math.max(z1, src.p[i * 3 + 2]); }); L.neckZ = pts.length ? (z0 + z1) / 2 : L.mid;
    var keep = L.mid; L.mid = L.neckZ; S._neck = girth(L, src, y, .012); L.mid = keep; return S._neck; }
  // where the front (or back) of the clothed chest is at (x, y)
  function surf(S, x, y, back){ var src = S.suit, best = 1e9, z = 0; for (var i = 0; i < src.w.length; i++){ if ((src.n[i * 3 + 2] > 0) === !!back) continue; var d = Math.hypot(src.p[i * 3] - x, src.p[i * 3 + 1] - y); if (d < best){ best = d; z = src.p[i * 3 + 2]; } } return z; }
  function belt(T, L, S, cols, y, h, off, slim){
    bandMesh(T, L, S.suit, { y0: y - h / 2, y1: y + h / 2, off: off, bulge: .003 }, fabric(T, L, 'belt', cols, 1, { env: .9 }), 'belt');
    var z = surf(S, 0, y) + off + .004, g = fabric(T, L, 'plain', [cols[1]], 2, { env: 1 });
    rigid(T, L, 'pelvis', new T.BoxGeometry(slim ? .022 : .030, h * 1.35, .007), g, 0, y, z);
    if (slim) rigid(T, L, 'pelvis', new T.OctahedronGeometry(.0095), g, 0, y, z + .004);
  }
  function epaulettes(T, L, S, gold){
    var g = fabric(T, L, 'plain', [gold], 2, { env: 1 }), d = fabric(T, L, 'plain', [gold], 1, { env: .9 });
    ['l', 'r'].forEach(function(s){ var k = s === 'l' ? 1 : -1, J = L.arm[s][0], x = J.x + k * .012, y = J.y + .036, z = J.z;
      var board = new T.CylinderGeometry(.031, .033, .007, 20); rigid(T, L, 'upperarm_' + s, board, g, x, y, z, 0, 0, -k * .32);
      rigid(T, L, 'upperarm_' + s, new T.TorusGeometry(.031, .0042, 8, 24).rotateX(PI / 2), g, x, y - .002, z, 0, 0, -k * .32);
      var fr = []; for (var i = 0; i < 17; i++){ var a = (-.62 + 1.24 * i / 16) * PI / 1.25, c = new T.CylinderGeometry(.0026, .0021, .026, 5); c.translate(Math.cos(a) * .031, -.016, Math.sin(a) * .031); fr.push(c); }
      rigid(T, L, 'upperarm_' + s, merge(T, fr), d, x, y - .003, z, 0, k > 0 ? 0 : PI, k > 0 ? -.32 : .32 * -1 + .0); });
  }
  function medals(T, L, S, cols){
    var gold = fabric(T, L, 'plain', [cols[0]], 2, { env: 1 }), rib = [cols[1], cols[2], cols[1]];
    var y = L.y.hip + (L.y.neck - L.y.hip) * .70;
    [.034, .049, .064].forEach(function(x, i){ var z = surf(S, x, y) + .0135; rigid(T, L, 'spine_03', new T.BoxGeometry(.0105, .012, .0025), fabric(T, L, 'plain', [rib[i]]), x, y, z, -.12);
      rigid(T, L, 'spine_03', i === 1 ? star(T, .0095, .0045) : new T.CylinderGeometry(.0068, .0068, .003, 16).rotateX(PI / 2), gold, x, y - .0135, z + .0005, -.12); });
  }
  function star(T, r, r2){ var s = new T.Shape(); for (var i = 0; i < 10; i++){ var a = i / 10 * TAU + PI / 2, q = i % 2 ? r2 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: .0025, bevelEnabled: false }); }
  function chain(T, L, mat, pts, S){ var P = []; for (var i = 0; i <= 26; i++){ var t = i / 26 * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, x = lerp(pts[k][0], pts[k + 1][0], f), y = lerp(pts[k][1], pts[k + 1][1], f) - Math.sin(f * PI) * .010; var o = new T.TorusGeometry(.0026, .0008, 5, 9); o.rotateY(i % 2 ? 1.2 : 0); o.translate(x, y, surf(S, x, y) + .0105); P.push(o); } rigid(T, L, 'spine_02', merge(T, P), mat, 0, 0, 0); }
  // shoulder plates shaped like rook towers laid over the shoulder: three lames and a battlement
  function pauldrons(T, L, cols){
    var steel = fabric(T, L, 'plain', [cols[0]], 2, { env: 1 }), gold = fabric(T, L, 'plain', [cols[1]], 2, { env: 1 });
    ['l', 'r'].forEach(function(s){ var k = s === 'l' ? 1 : -1, J = L.arm[s][0], x = J.x + k * .010, y = J.y + .006, z = J.z, rz = -k * .5;
      var cap = new T.SphereGeometry(.056, 26, 12, 0, TAU, 0, PI * .5); cap.scale(1, .82, 1.08); rigid(T, L, 'upperarm_' + s, cap, steel, x, y, z, 0, 0, rz);
      rigid(T, L, 'upperarm_' + s, new T.TorusGeometry(.0565, .0036, 8, 30).rotateX(PI / 2).scale(1, 1, 1.08), gold, x, y, z, 0, 0, rz);
      [1, 2].forEach(function(n){ var r = .053 - n * .004, b = new T.CylinderGeometry(r, r + .004, .017, 26, 1, true); b.scale(1, 1, 1.06); var dx = Math.sin(-rz) * n * .015, dy = -Math.cos(rz) * n * .015; rigid(T, L, 'upperarm_' + s, b, steel, x + dx * 1, y + dy, z, 0, 0, rz);
        rigid(T, L, 'upperarm_' + s, new T.TorusGeometry(r + .0042, .002, 6, 28).rotateX(PI / 2).scale(1, 1, 1.06), gold, x + dx * 1.55, y + dy * 1.55, z, 0, 0, rz); });
      var bt = []; for (var i = 0; i < 6; i++){ var a = i / 6 * TAU, q = new T.BoxGeometry(.011, .013, .009); q.rotateY(-a); q.translate(Math.cos(a) * .024, .048, Math.sin(a) * .024); bt.push(q); } var rg = new T.CylinderGeometry(.027, .023, .012, 20); rg.translate(0, .039, 0); bt.push(rg);
      rigid(T, L, 'upperarm_' + s, merge(T, bt), gold, x, y, z, 0, 0, rz); });
  }
  function merge(T, list){ var p = [], n = []; list.forEach(function(g){ g = g.index ? g.toNonIndexed() : g; var a = g.attributes.position, b = g.attributes.normal; for (var i = 0; i < a.count; i++){ p.push(a.getX(i), a.getY(i), a.getZ(i)); n.push(b.getX(i), b.getY(i), b.getZ(i)); } });
    var o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); o.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3)); return o; }

  function legs(T, L, S, tier, C, boots){
    var suit = S.suit, isLeg = function(i){ return suit.p[i * 3 + 1] < L.y.hip + .035 && suit.part[i][2] < .3 && (!boots || suit.part[i][1] < 1.3); };
    if (tier === 0) shell(T, L, suit, isLeg, function(i){ return .003 + .003 * Math.sin(suit.p[i * 3 + 1] * 60); }, fabric(T, L, 'rags', C.legs), 'rags');
    else if (tier > 1) shell(T, L, suit, isLeg, function(i){ var t = suit.part[i][1]; return tier === 2 ? .003 + .009 * smooth(.2, .8, t) * (1 - smooth(1.6, 1.95, t)) : tier === 4 ? .002 + .008 * smooth(.05, .4, t) * (1 - smooth(.6, .95, t)) : .002; }, fabric(T, L, 'legs', C.legs, tier - 2), 'legs');
  }
  function feet(T, L, S, tier, C){
    if (!S.shoes || tier === 1) return;
    var v = tier - 2;
    S.shoeMesh.forEach(function(o){ o.visible = false; });
    if (tier === 0){ shell(T, L, S.shoes, function(){ return true; }, function(){ return 0; }, fabric(T, L, 'shoe', ['#5a4a3a', '#3a3028', '#8a7a5a'], 0), 'shoe'); return; }
    shell(T, L, S.shoes, function(){ return true; }, function(){ return .0012; }, fabric(T, L, 'shoe', C.feet, v, { env: tier === 5 ? 1 : .8 }), 'shoe');
    if (tier >= 4) ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.leg[s], tier === 5 ? 1.0 : 1.02, 1.98, 14, 22, function(i){ return S.both.part[i][2] < .2 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][1] > .7; },
      function(t){ return .0055 + (1 - smooth(1.02, 1.2, t)) * .007 + (tier === 5 ? .003 : 0) - .004 * smooth(1.4, 1.8, t); }, legWeights(s), fabric(T, L, 'boot', C.feet, v, { env: tier === 5 ? 1 : .8 }), 'boot', function(t, a){ return [0, t, 0, Math.abs(a - PI) < PI ? Math.min(a, TAU - a) : 0]; });
      if (tier === 5){ var K = L.leg[s][1]; rigid(T, L, 'calf_' + s, new T.SphereGeometry(.034, 16, 10).scale(1, 1.05, .8), fabric(T, L, 'plain', [C.feet[0]], 2, { env: 1 }), K.x, K.y + .006, K.z + .034); rigid(T, L, 'calf_' + s, star(T, .018, .009), fabric(T, L, 'plain', [C.feet[1]], 2, { env: 1 }), K.x, K.y + .006, K.z + .060); } });
  }
  function gloves(T, L, S, tier, C){ // Challenger fingerless, Master and up full
    var b = S.body; shell(T, L, b, function(i){ return b.part[i][2] > .8 && b.part[i][0] > 1.8; }, function(i){ return tier === 5 ? .0032 : .0014; }, fabric(T, L, 'glove', C.gloves || ['#17171a', C.top[1]], tier === 2 ? 0 : tier === 5 ? 3 : tier === 6 ? 2 : 1, { env: tier === 5 ? 1 : .7 }), 'glove');
  }
  function back(T, L, S, tier, C){
    var y = L.y;
    if (tier === 0) capeMesh(T, L, S.suit, { y1: y.hip + .03, wide: .125, off: .008, out: .012, folds: 3, top: .075 }, fabric(T, L, 'tail', C.back, 5, { sway: .2 }), 'blanket');
    if (tier === 5){ capeMesh(T, L, S.suit, { y1: y.ankle + .02, wide: .17, off: .020, out: .085, folds: 5, top: .085 }, fabric(T, L, 'tail', C.back, 2, { sway: 1, env: .8 }), 'cape');
      var g = fabric(T, L, 'plain', [C.back[1]], 2, { env: 1 }); [-1, 1].forEach(function(k){ rigid(T, L, 'spine_03', new T.SphereGeometry(.011, 14, 10), g, k * .062, y.neck - .018, L.mid + .032); }); }
    if (tier === 6) capeMesh(T, L, S.suit, { y1: y.ankle - .005, wide: .21, off: .022, out: .16, folds: 6, top: .08, rows: 22 }, fabric(T, L, 'tail', C.back, 3, { sway: 1.5, env: .8 }), 'mantle');
  }
  function hat(T, L, S, tier, C){
    var h = L.head, g, m;
    if (!h) return;
    if (tier === 0){ // a holey beanie
      m = fabric(T, L, 'plain', [C.hat[0]]); rigid(T, L, 'head', new T.SphereGeometry(h.r * 1.13, 22, 12, 0, TAU, 0, PI * .52).scale(1, 1.02, 1.12), m, h.x, h.top - h.r * 1.0, h.z, -.18);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.12, h.r * .13, 8, 26).rotateX(PI / 2).scale(1, 1, 1.12), fabric(T, L, 'plain', [C.hat[1]]), h.x, h.top - h.r * 1.0, h.z, -.18); }
    if (tier === 2){ // the cap, worn backwards
      m = fabric(T, L, 'plain', [C.hat[0]]); rigid(T, L, 'head', new T.SphereGeometry(h.r * 1.13, 26, 14, 0, TAU, 0, PI * .5).scale(1, .98, 1.12), m, h.x, h.top - h.r * .93, h.z, -.16);
      g = new T.CylinderGeometry(h.r * 1.14, h.r * 1.14, .004, 26, 1, false, PI * .72, PI * .56); g.scale(1, 1, 1.62); rigid(T, L, 'head', g, fabric(T, L, 'plain', [C.hat[1]]), h.x, h.top - h.r * .93, h.z, -.10);
      rigid(T, L, 'head', new T.SphereGeometry(.0055, 10, 8), fabric(T, L, 'plain', [C.hat[1]]), h.x, h.top + h.r * .17, h.z - h.r * .18); }
    if (tier === 4){ // a peaked cap with a gold rook
      m = fabric(T, L, 'plain', [C.hat[0]]); var gold = fabric(T, L, 'plain', [C.hat[1]], 2, { env: 1 });
      rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.52, h.r * 1.13, h.r * .5, 30).scale(1, 1, 1.12), m, h.x, h.top - h.r * .30, h.z - h.r * .05, -.10);
      rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.14, h.r * 1.14, h.r * .32, 30, 1, true).scale(1, 1, 1.12), fabric(T, L, 'plain', [C.hat[2]]), h.x, h.top - h.r * .66, h.z, -.10);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.145, .0018, 6, 34).rotateX(PI / 2).scale(1, 1, 1.12), gold, h.x, h.top - h.r * .80, h.z + .002, -.10);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.52, .0018, 6, 34).rotateX(PI / 2).scale(1, 1, 1.12), gold, h.x, h.top - h.r * .06, h.z - h.r * .08, -.10);
      g = new T.CylinderGeometry(h.r * 1.13, h.r * 1.2, .004, 24, 1, false, -PI * .32, PI * .64); g.scale(1, 1, 1.55); rigid(T, L, 'head', g, fabric(T, L, 'plain', ['#14110f'], 1, { env: 1 }), h.x, h.top - h.r * .84, h.z, .16);
      rigid(T, L, 'head', star(T, h.r * .27, h.r * .13), gold, h.x, h.top - h.r * .46, h.z + h.r * 1.40, -.35); }
    if (tier === 5){ // a circlet with five points
      m = fabric(T, L, 'plain', [C.hat[0]], 2, { env: 1 }); rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.14, h.r * 1.10, h.r * .2, 34, 1, true).scale(1, 1, 1.12), m, h.x, h.top - h.r * .62, h.z, -.06);
      for (var i = -3; i <= 3; i++){ var a = i * .36, rr = h.r * 1.14; rigid(T, L, 'head', new T.ConeGeometry(h.r * .1, h.r * (i ? .36 : .62), 4), m, h.x + Math.sin(a) * rr, h.top - h.r * (i ? .38 : .27), h.z + Math.cos(a) * rr * 1.12, .1 * Math.cos(a), a); }
      rigid(T, L, 'head', new T.OctahedronGeometry(h.r * .13), fabric(T, L, 'plain', [C.hat[1]], 1, { env: 1.2 }), h.x, h.top - h.r * .6, h.z + h.r * 1.31); }
    if (tier === 6){ // a crown that floats above the head
      m = fabric(T, L, 'plain', [C.hat[0]], 2, { env: 1.2 }); var parts = [new T.CylinderGeometry(h.r * .82, h.r * .74, h.r * .26, 30, 1, true)];
      for (var j = 0; j < 8; j++){ var b = j / 8 * TAU, big = j % 2 === 0, c = new T.ConeGeometry(h.r * .13, h.r * (big ? .62 : .36), 4); c.translate(0, h.r * (big ? .40 : .28), 0); c.rotateX(.14); c.rotateY(b); c.translate(Math.sin(b) * h.r * .80, 0, Math.cos(b) * h.r * .80); parts.push(c); var s = new T.SphereGeometry(h.r * .075, 8, 6); s.translate(Math.sin(b) * h.r * .9, h.r * (big ? .74 : .5), Math.cos(b) * h.r * .9); parts.push(s); }
      var cr = rigid(T, L, 'head', merge(T, parts), m, h.x, h.top + h.r * .42, h.z - .004); if (cr) L.av.lk.crown = { m: cr, p: cr.position.clone(), q: cr.quaternion.clone(), up: new T.Vector3(0, 1, 0).applyMatrix4(new T.Matrix4().extractRotation(L.boneInv.head)).normalize(), s: 1 / L.boneScale.head }; }
  }

  // ---------------------------------------------------------------- small living details
  function puffTexture(T){ var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  function extras(T, L, S, tier, C){
    var lk = L.av.lk, i;
    if (tier === 0 && L.head){ // breath in the cold, and two flies
      var tex = puffTexture(T); L.texs.push(tex); lk.puffs = [];
      for (i = 0; i < 3; i++){ var sm = new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xdfeaf2 }); L.mats.push(sm); var sp = new T.Sprite(sm); sp.name = 'look_puff'; L.av.root.add(sp); L.loose.push(sp); lk.puffs.push(sp); }
      lk.flies = []; var fm = new T.MeshBasicMaterial({ color: 0x15120f }); L.mats.push(fm); var fg = new T.SphereGeometry(.0034, 6, 5); L.geos.push(fg);
      for (i = 0; i < 2; i++){ var f = new T.Mesh(fg, fm); f.name = 'look_fly'; L.av.root.add(f); L.loose.push(f); lk.flies.push(f); }
    }
    if (tier === 6){ // six chess pieces of light circling slowly
      lk.orbit = []; var om = fabric(T, L, 'plain', [C.top[1]], 2, { env: 1.3 }); if (om.emissive){ om.emissive.set(C.top[1]); om.emissiveIntensity = .55; }
      for (i = 0; i < 6; i++){ var o = new T.Mesh(pieceGeo(T, i), om); o.frustumCulled = false; o.name = 'look_orbit'; L.geos.push(o.geometry); L.av.root.add(o); L.loose.push(o); lk.orbit.push(o); }
      var gt = puffTexture(T); L.texs.push(gt); var gm = new T.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, opacity: .55, color: new T.Color(C.top[1]) }); if (T.AdditiveBlending) gm.blending = T.AdditiveBlending; L.mats.push(gm);
      var gp = new T.Mesh(new T.PlaneGeometry(.62, .62).rotateX(-PI / 2), gm); gp.position.y = .004; gp.renderOrder = 2; gp.name = 'look_glow'; L.geos.push(gp.geometry); L.av.root.add(gp); L.loose.push(gp); lk.glow = gp;
    }
  }
  function pieceGeo(T, i){ // a small turned chess piece
    var P = [[[.011, .0], [.0115, .004], [.007, .007], [.0045, .018], [.007, .020], [.0045, .022], [.0068, .027], [.0066, .032], [.003, .037], [0, .038]],
      [[.012, 0], [.0125, .004], [.007, .008], [.005, .02], [.008, .023], [.009, .031], [.006, .038], [.003, .044], [0, .045]],
      [[.012, 0], [.0125, .004], [.007, .008], [.0045, .024], [.007, .026], [.0045, .028], [.0072, .036], [.0035, .046], [.0018, .048], [.002, .051], [0, .052]],
      [[.0125, 0], [.013, .004], [.008, .008], [.006, .026], [.010, .029], [.010, .039], [.007, .039], [.007, .034], [0, .034]],
      [[.013, 0], [.0135, .004], [.008, .008], [.0045, .032], [.0078, .035], [.0045, .037], [.0095, .050], [.006, .049], [.002, .053], [.0025, .057], [0, .058]],
      [[.013, 0], [.0135, .004], [.008, .008], [.005, .034], [.0085, .037], [.005, .039], [.0088, .053], [.003, .055], [.0018, .057], [.0018, .066], [0, .066]]][i % 6];
    var g = new T.LatheGeometry(P.map(function(p){ return new T.Vector2(p[0], p[1]); }), 16); g.setAttribute('aPart', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); return g; }

  // ---------------------------------------------------------------- putting a look on
  function dress(T, av, model, spec, A){
    var bones = av.bones, need = ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_r', 'calf_r', 'foot_r'];
    if (typeof document === 'undefined' || !need.every(function(n){ return bones[n]; })) return;
    var L = av.looks = { av: av, mats: [], geos: [], texs: [], parts: [], loose: [], bones: bones, time: { value: 0 }, identity: new T.Matrix4() };
    av.lk = {};
    av.root.updateMatrixWorld(true);
    L.inv = new T.Matrix4().copy(av.root.matrixWorld).invert();
    // the skeleton again, measured from the avatar's own space at rest: every garment is made in that space
    var names = Object.keys(bones), list = names.map(function(n){ return bones[n]; }); L.boneIndex = {}; L.boneInv = {}; L.boneScale = {};
    var invs = list.map(function(b, i){ var m = new T.Matrix4().multiplyMatrices(L.inv, b.matrixWorld), v = new T.Vector3().setFromMatrixScale(m); L.boneIndex[names[i]] = i; L.boneScale[names[i]] = v.x; m.invert(); L.boneInv[names[i]] = m; return m; });
    L.skeleton = new T.Skeleton(list, invs); L.group = new T.Group(); L.group.name = 'looks'; av.root.add(L.group);
    var J = function(n){ return new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld).applyMatrix4(L.inv); };
    L.arm = {}; L.leg = {}; ['l', 'r'].forEach(function(s){ L.arm[s] = [J('upperarm_' + s), J('lowerarm_' + s), J('hand_' + s)]; if (bones['middle_01_' + s]) L.arm[s].push(J('middle_01_' + s)); L.leg[s] = [J('thigh_' + s), J('calf_' + s), J('foot_' + s)]; });
    L.y = { hip: J('pelvis').y, neck: J('neck_01').y, knee: L.leg.l[1].y, ankle: L.leg.l[2].y };
    var M = { body: [], suit: [], shoes: [], hair: [], eyes: [], brows: [] };
    model.traverse(function(o){ if (!o.isSkinnedMesh || !o.material) return; var n = (o.material.name || '') + ' ' + o.name;
      if (/eyelash|fingernail/i.test(n)) return; if (/eyebrow/i.test(n)) M.brows.push(o); else if (/high.?poly/i.test(n)) M.eyes.push(o); else if (/lips|ears|body/i.test(n) || /^base/i.test(o.name)) M.body.push(o);
      else if (/shoes/i.test(n)) M.shoes.push(o); else if (/hair|short0|ponytail/i.test(n)) M.hair.push(o); else if (/casualsuit|pants|shirt|worksuit|elegantsuit/i.test(n)) M.suit.push(o); });
    if (!M.body.length) return;
    // the middle of the trunk, front to back
    L.mid = L.arm.l[0].z;
    var S = { body: harvest(T, L, M.body), suit: M.suit.length ? harvest(T, L, M.suit) : null, shoes: M.shoes.length ? harvest(T, L, M.shoes) : null, shoeMesh: M.shoes };
    if (S.suit){ var z0 = 1e9, z1 = -1e9, yy = lerp(L.y.hip, L.y.neck, .55), hw = 0; for (var i = 0; i < S.suit.w.length; i++) if (Math.abs(S.suit.p[i * 3 + 1] - yy) < .03 && S.suit.part[i][2] < .3){ z0 = Math.min(z0, S.suit.p[i * 3 + 2]); z1 = Math.max(z1, S.suit.p[i * 3 + 2]); hw = Math.max(hw, Math.abs(S.suit.p[i * 3])); } if (z1 > z0){ L.mid = (z0 + z1) / 2; L.front = z1; L.back = z0; L.half = hw; } }
    L.body = { value: new T.Vector4(L.y.hip, L.y.neck, L.mid, L.half || .1) };
    headBox(T, L, S, M);
    if (A && A.wearOf && S.suit){
      var W = A.wearOf(spec), Cz = function(t){ return A.lookColors(t, spec.color); }, isChud = /^chud/.test(av.name || '');
      S.both = join(S.suit, S.body); S.tops = S.suit;
      if (isChud){ // the Chud's own model: its shirt and trousers go dingy, with sackcloth rags over the top
        M.suit.forEach(function(o){ o.material = o.material.clone(); o.material.color.set(/pants/i.test(o.material.name) ? '#a89a80' : '#93836a'); L.mats.push(o.material); });
        top(T, L, S, 0, Cz(0));
      } else {
        if (W.top !== 1){ top(T, L, S, W.top, Cz(W.top)); }
        if (W.legs !== 1) legs(T, L, S, W.legs, Cz(W.legs), W.feet >= 4);
        // the Normie's own shirt and jeans come off where something else is worn (the shirt stays under an open jacket)
        strip(T, L, S, M.suit, W.top === 1 || W.top === 2 || W.top === 0, W.legs === 1, W.feet >= 4);
        if (W.feet !== 1) feet(T, L, S, W.feet, Cz(W.feet));
        if (W.top > 1 && spec.gloves !== false) gloves(T, L, S, W.top, Cz(W.top));
      }
      var g = spec.gear || {};
      if (W.back >= 0 && !g.back) back(T, L, S, W.back, Cz(W.back));
      if (W.hat >= 0 && !g.head) hat(T, L, S, W.hat, Cz(W.hat));
      extras(T, L, S, W.top, Cz(W.top));
    }
  }
  function strip(T, L, S, meshes, keepTop, keepLegs, boots){
    if (keepTop && keepLegs && !boots) return;
    var v = new T.Vector3();
    meshes.forEach(function(o){
      var g = o.geometry, ix = g.index, keep = [], fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform', ok = new Uint8Array(g.attributes.position.count);
      for (var i = 0; i < ok.length; i++){ v.fromBufferAttribute(g.attributes.position, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(L.inv); var isTop = v.y > L.y.hip + .004;
        ok[i] = isTop ? (keepTop ? 1 : 0) : keepLegs && !(boots && v.y < L.y.knee - .06) ? 1 : 0; }
      for (var t = 0; t < ix.count; t += 3){ var a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (ok[a] && ok[b] && ok[c]) keep.push(a, b, c); }
      if (!keep.length){ o.visible = false; return; }
      var g2 = new T.BufferGeometry(); for (var k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setIndex(keep); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; o.geometry = g2;
    });
  }
  var join = function(a, b){ return { p: a.p.concat(b.p), n: null, w: a.w.concat(b.w), part: a.part.concat(b.part), tri: [] }; };
  function headBox(T, L, S, M){
    var x0 = 1e9, x1 = -1e9, top = -1e9, z0 = 1e9, z1 = -1e9, b = S.body, i, q, yN = L.y.neck, src = M.hair.length ? harvest(T, L, M.hair) : null; S.hair = src;
    for (i = 0; i < b.w.length; i++){ q = i * 3; if (b.p[q + 1] > yN + .06){ x0 = Math.min(x0, b.p[q]); x1 = Math.max(x1, b.p[q]); z0 = Math.min(z0, b.p[q + 2]); z1 = Math.max(z1, b.p[q + 2]); top = Math.max(top, b.p[q + 1]); } }
    if (top < 0) return; L.head = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 - .004, top: top, r: (x1 - x0) / 2 * .98, z0: z0, z1: z1, skullTop: top };
  }

  // ---------------------------------------------------------------- motion
  var _v = null;
  function tick(av, time){
    var L = av.looks, k = av.lk; if (!L) return; L.time.value = time;
    if (k.puffs){ var h = L.bones.head; if (!_v) _v = new av.T.Vector3(); av.root.updateMatrixWorld(true); _v.setFromMatrixPosition(h.matrixWorld); av.root.worldToLocal(_v);
      k.puffs.forEach(function(s, i){ var c = ((time * .42 + i * .16) % 1.6), on = c < 1 ? c : 1; s.position.set(_v.x + .012 + i * .006, _v.y + .012 + on * .035 + i * .008, _v.z + .085 + on * .11); var z = .03 + on * .085; s.scale.set(z, z, z); s.material.opacity = c < 1 ? .5 * Math.sin(on * PI) * (1 - i * .15) : 0; });
      k.flies.forEach(function(f, i){ var a = time * (3.1 + i * .9) + i * 2; f.position.set(_v.x + Math.sin(a) * (.09 + .02 * Math.sin(a * .7)), _v.y + .10 + .03 * Math.sin(a * 1.9 + i), _v.z + Math.cos(a * 1.1) * .08); }); }
    if (k.crown){ var bob = Math.sin(time * 1.4) * .006 * k.crown.s; k.crown.m.position.copy(k.crown.p).addScaledVector(k.crown.up, bob); }
    if (k.orbit) k.orbit.forEach(function(o, i){ var a = time * .45 + i / 6 * TAU; o.position.set(Math.sin(a) * .27, .46 + .035 * Math.sin(time * .9 + i * 1.3) + Math.sin(a) * .05, Math.cos(a) * .27 - .03); o.rotation.set(Math.sin(time * .5 + i) * .2, time * .8 + i, .15); });
    if (k.glow) k.glow.material.opacity = .42 + .14 * Math.sin(time * 1.6);
  }
  function dispose(av){ var L = av.looks; if (!L) return; L.mats.concat(L.geos, L.texs).forEach(function(x){ x.dispose(); }); L.parts.concat(L.loose).forEach(function(m){ if (m.parent) m.parent.remove(m); }); if (L.group.parent) L.group.parent.remove(L.group); av.looks = null; av.lk = null; }

  return { dress: dress, tick: tick, dispose: dispose, LOOKS: LOOKS, pieceGeo: pieceGeo };
});
