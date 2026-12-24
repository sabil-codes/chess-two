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
    'uniform vec3 uC[6]; uniform vec4 uBody; uniform float uTime; uniform sampler2D uEmblem; uniform sampler2D uPrint; uniform float uVar; uniform vec4 uArm;', // uBody: hip y, neck y, mid z, half width
    'vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }',
    'float armhole(vec3 p, vec4 part){ vec2 d = vec2(abs(p.x) - uArm.x, p.y - uArm.y); return max(.019 - dot(d, uArm.zw), max(abs(d.x * uArm.w - d.y * uArm.z) - .064, .003 - d.x)); }', // a clean round seam where the sleeve is set in: uArm is the shoulder and the way the arm hangs
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }',
    'float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 3.) * .15; }',
    'float band(float v, float c, float w){ float a = fwidth(v) + 1e-5; return 1. - smoothstep(w - a, w + a, abs(v - c)); }',   // a crisp stripe
    'float over(float v, float c){ float a = fwidth(v) + 1e-5; return smoothstep(c - a, c + a, v); }',                             // a crisp edge
    'float emblem(vec2 q, float i){ if (abs(q.x) > .5 || abs(q.y) > .5) return 0.; return texture2D(uEmblem, vec2((q.x + .5 + i) / 6., q.y + .5)).a; }',
    'float weave(vec2 p, float s){ vec2 q = p * s; float fade = clamp(1.2 - max(fwidth(q.x), fwidth(q.y)) * 14., 0., 1.); return mix(.5, .5 + .5 * sin(q.x * 6.283) * sin(q.y * 6.283), fade); }'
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

    // ---- Normie: a clean cotton tee with a small pawn on the chest
    tee: ['float w = weave(vec2(p.x + p.z, p.y), 230.); c = uC[0] * (.93 + .1 * w); r = .9; h = w * .15 + .9 * smoothstep(.35, 1., sin((p.y + abs(p.x) * .5) * 70. + fbm(p.xy * 22.) * 7.)) * smoothstep(.45, .05, v) + .5 * fbm(p.xy * 30.);',
      'keep = v + .055; float t = max(band(part.x, .455, .003), band(v, -.028, .0025)); c *= 1. - .10 * t; float em = emblem(vec2((p.x - .05) / .034, (p.y - mix(uBody.x, uBody.y, .72)) / .034), 0.) * front; c = mix(c, uC[2], em);',
      'float eb = emblem(vec2(p.x / .10, (p.y - mix(uBody.x, uBody.y, .62)) / .10), 0.) * (1. - front); c = mix(c, uC[2], eb);'].join('\n'),
    knit: 'float s = part.x * 60., rib = abs(sin(s * 3.1416)); float row = fract(part.y * 26. + .5 * step(.5, fract(s * .5))); c = uC[0] * (.55 + .5 * rib) * (.8 + .3 * row); r = 1.; h = rib * 1.5 + row * .5; c = mix(c, uC[1], step(.80, part.y) * .85 * (.6 + .4 * rib)); float ho = vn(vec2(part.x * 17., part.y * 9.)); keep = uVar > .5 ? 1. : .86 - ho; c *= .75 + .4 * fbm(vec2(part.x * 30., part.y * 20.));',

    // ---- trousers: uVar 0 joggers with a side stripe, 1 tailored with a crease, 2 riding breeches, 3 war-plate cloth, 4 obsidian
    legs: ['float side = abs(p.x) - .055 - part.y * .012; float sd = part.w; float w = weave(vec2(p.x + p.z, p.y), 230.); c = uC[0] * (.9 + .16 * w); r = .85; h = w * .25;',
      'h += .5 * smoothstep(.35, 1., sin(p.y * 170. + p.x * 60. + fbm(p.xy * 40.) * 5.)) * (smoothstep(.25, 0., abs(part.y - 1.)) + smoothstep(1.5, 1.95, part.y));',
      'if (uVar < .5){ float s = band(sd, 0., .13); c = mix(c, uC[1], s); c = mix(c, uC[2], band(abs(sd), .17, .018)); }',
      'else if (uVar < 1.5){ float s = band(abs(abs(sd) - 1.571), 0., .03); c *= 1. + .28 * s * step(.15, part.y); r = .72; }',
      'else if (uVar < 2.5){ float s = band(sd, 0., .16); c = mix(c, uC[1], s); m = s * .8; r = mix(.8, .35, s); }',
      'else if (uVar < 3.5){ vec2 q = vec2(sd * 3.4, p.y * 46.); float g = min(band(fract(q.x + q.y), .5, .05) + band(fract(q.x - q.y), .5, .05), 1.); c *= 1. - .35 * g; r = .82; h -= g; }',
      'else { float s = band(sd, 0., .05); c = mix(c, uC[1], s); e += lin(uC[1]) * s * (1. + .5 * sin(uTime * 1.7 - p.y * 22.)); r = .5; }'].join('\n'),

    // a cap: six sewn panels, a sweatband line, the piece on the front
    cap: ['float w = weave(vec2(p.x + p.z, p.y), 240.); c = uC[0] * (.9 + .12 * w); r = .9; h = w * .15; float sm = band(abs(fract(part.x * 6. + .5) - .5), 0., .012); c *= 1. - .28 * sm; h -= sm; float bnd = 1. - over(part.y, .10); h += bnd * .8; c *= 1. - .10 * bnd;',
      'float em = emblem(vec2(part.x * 6.2832 / .62, (part.y - .42) / .52), 1.) * step(abs(part.x), .12); c = mix(c, uC[1], em); h += em;'].join('\n'),
    // ---- the starter's sweatshirt: soft fleece with ribbed cuffs, hem and collar
    sweat: ['float w = weave(vec2(p.x + p.z, p.y), 240.); float slv = step(.5, part.w); float he = vn(p.xy * vec2(620., 210.) + p.z * 300.); c = uC[0] * (.92 + .10 * he); r = .95; h = w * .12 + .5 * fbm(p.xy * 26.);',
      'h += .8 * smoothstep(.3, 1., sin(part.x * 22. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.75, .95, 1. - abs(part.x - 1.) * .8);',
      'keep = slv > .5 ? 1. : min(v + .055, armhole(p, part)); float rib = max((1. - over(v, .035)) * (1. - slv), slv * over(part.x, 1.74)); c = mix(c, uC[1] * (.92 + .08 * sin(slv > .5 ? atan(p.y - .65, p.z - uBody.z) * 40. : a * 190.)), rib);',
      'float seam = band(part.x, .24, .006) * (1. - slv); c *= 1. - .22 * seam; float em = emblem(vec2((p.x - .05) / .026, (p.y - mix(uBody.x, uBody.y, .72)) / .026), 0.) * front * (1. - slv); c = mix(c, uC[2], em);'].join('\n'),

    // ---- the Shop's outfits
    // field vest over a rolled-up shirt: four patch pockets, stitching, a zip
    vest: ['float w = weave(vec2(p.x + p.z, p.y), 200.); c = uC[0] * (.86 + .14 * w) * (.92 + .14 * fbm(p.xy * 22.)); r = .92; h = w * .3 + .4 * fbm(p.xy * 40.); float open = .003 + max(0., v - .55) * .085; keep = min(front > .5 ? fr - open : 1., armhole(p, part)); keep = min(keep, v + .03);',
      'vec2 q = vec2(fr - .058 - .004, v - .22); vec2 q2 = vec2(fr - .056, v - .60); float pk = max(step(abs(q.x), .026) * step(abs(q.y), .115), step(abs(q2.x), .020) * step(abs(q2.y), .078)) * front; float e1 = max(abs(q.x) / .026, abs(q.y) / .115), e2 = max(abs(q2.x) / .020, abs(q2.y) / .078); float ed = min(abs(e1 - .93), abs(e2 - .92)); c *= 1. + .06 * pk; h += pk * 1.6; c *= 1. - .30 * pk * (1. - smoothstep(.0, .05, ed));',
      'float fl = pk * (step(.062, q.y) * step(e1, 1.) + step(.040, q2.y) * step(e2, 1.)); c *= 1. - .10 * fl; float bt = (1. - smoothstep(.0028, .0038, length(vec2(q.x, (v - .275) * .25)))) + (1. - smoothstep(.0026, .0034, length(vec2(q2.x, (v - .635) * .25)))); c = mix(c, uC[1], clamp(bt * front, 0., 1.));',
      'float eg = front * band(fr, open + .004, .0012); c *= 1. - .3 * eg; float yo = band(v, .80, .004); c *= 1. - .25 * yo;'].join('\n'),
    // lab coat: crisp cotton, notched collar, a breast pocket with pens
    coat: ['float w = weave(vec2(p.x + p.z, p.y), 260.); float slv = step(.5, part.w); c = uC[0] * (.95 + .06 * w); r = .85; h = w * .1 + .7 * smoothstep(.4, 1., sin(part.x * 21. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.6, .95, 1. - abs(part.x - 1.)); float edge = .003 + max(0., v - .40) * .072; keep = slv > .5 ? 1. : min(front > .5 ? fr - (v > .40 ? edge : .0) : 1., armhole(p, part));',
      'float lp = edge + .010 + smoothstep(.40, .82, v) * .020; float lap = (1. - over(fr, lp)) * step(.40, v) * front * (1. - slv); float le = band(fr, lp, .0011) * step(.40, v) * front * (1. - slv); c *= 1. - .16 * le; h += lap * 1.4; c *= 1. - .35 * band(v - fr * 1.4, .74, .005) * lap;',
      'vec2 q = vec2(p.x - .058, v - .60); float pk = step(abs(q.x), .0175) * step(abs(q.y), .066) * front * (1. - slv); float pe = max(abs(q.x) / .0175, abs(q.y) / .066); h += pk; c *= 1. - .16 * pk * smoothstep(.86, .95, pe); float pen = step(abs(v - .685), .030) * front * (1. - slv); c = mix(c, uC[2], pen * band(p.x, .052, .0016)); c = mix(c, uC[3], pen * band(p.x, .059, .0016)); c = mix(c, uC[4], pen * band(p.x, .066, .0016));',
      'vec2 q3 = vec2(fr - .056, v - .12); float p3 = step(abs(q3.x), .024) * step(abs(q3.y), .10) * front * (1. - slv); c *= 1. - .15 * p3 * smoothstep(.88, .96, max(abs(q3.x) / .024, abs(q3.y) / .10)); float mid = band(p.x, .0, .0011) * step(v, .40) * front * (1. - slv); c *= 1. - .5 * mid; float b = (1. - smoothstep(.0034, .0044, length(vec2(p.x - .010, (fract(v * 5.) - .5) * .05)))) * step(v, .40) * front * (1. - slv); c = mix(c, vec3(.82, .84, .86), b);'].join('\n'),
    // pressure suit: padded white cloth in soft rolls, orange bands, a flight patch
    space: ['float slv = step(.5, part.w) * (1. - step(.5, uVar)); float leg = step(.5, uVar); float w = weave(vec2(p.x + p.z, p.y), 190.); float t = leg > .5 ? part.y : part.x; c = uC[0] * (.95 + .05 * w); r = .78; h = w * .12;',
      'float rl = abs(fract(t * 9.) - .5) * 2.; float at = (slv + leg) * smoothstep(.45, .7, 1. - abs(t - 1.) * .75); h += at * (1. - rl * rl) * 2.6; c *= 1. - .22 * at * smoothstep(.78, 1., rl); if (slv < .5 && leg < .5) keep = min(armhole(p, part), v + .045);',
      'float bd = slv * (band(part.x, .42, .035)) + leg * band(part.y, .36, .035); c = mix(c, uC[1], clamp(bd, 0., 1.)); float edg = slv * band(abs(part.x - .42), .05, .006) + leg * band(abs(part.y - .36), .05, .006); c = mix(c, uC[2], clamp(edg, 0., 1.));',
      'float tr = (1. - slv) * (1. - leg); float zp = band(p.x, 0., .0022) * front * tr; c = mix(c, uC[2], zp * .8); float pq = band(abs(fr - .030 - v * .018), .0, .0009) * front * tr; c *= 1. - .22 * pq; vec2 q = vec2(p.x - .056, (p.y - mix(uBody.x, uBody.y, .74))); float d = length(q); float ptc = (1. - over(d, .0165)) * front * tr; c = mix(c, uC[3], ptc); c = mix(c, uC[1], band(d, .0150, .0014) * front * tr); c = mix(c, uC[0], emblem(q / .024, 1.) * ptc);',
      'c = mix(c, uC[2], tr * band(v, .30, .006) * .5); h += tr * 1.2 * band(fract(v * 6.), .5, .3) * (1. - smoothstep(.25, .5, v));'].join('\n'),
    // racing suit: matt technical cloth with thin lines of light
    race: ['float slv = step(.5, part.w) * (1. - step(.5, uVar)); float leg = step(.5, uVar); float w = weave(vec2(p.x + p.z, p.y), 300.); c = uC[0] * (.9 + .2 * w); r = .55; h = w * .2; if (slv < .5 && leg < .5) keep = min(armhole(p, part), v + .035);',
      'float tr = (1. - slv) * (1. - leg); float ang = leg > .5 ? part.w : 0.; float pan = tr * smoothstep(.0, .002, fr - .040 - .028 * smoothstep(.2, .9, v)) + leg * step(abs(ang), .62); c = mix(c, uC[1] * (.9 + .15 * w), clamp(pan, 0., 1.) * (1. - slv)); c = mix(c, uC[1] * (.9 + .15 * w), slv * step(part.x, 1.) );',
      'float g = tr * band(fr, .040 + .028 * smoothstep(.2, .9, v), .0016) + leg * band(abs(ang), .62, .035) * step(fwidth(ang), .4) + slv * (band(part.x, 1.0, .010) + band(part.x, 1.06, .005)); float ch = tr * front * band(v - fr * 1.8, .52, .012); g = clamp(g + ch, 0., 1.); c = mix(c, uC[2] * .5, g); e += lin(uC[2]) * g * 1.1;',
      'float zp = band(p.x, 0., .0016) * front * tr * (1. - ch); c = mix(c, vec3(.55), zp); float em = emblem(vec2(p.x / .085, (p.y - mix(uBody.x, uBody.y, .62)) / .085), 1.) * (1. - front) * tr; c = mix(c, uC[2] * .6, em); e += lin(uC[2]) * em * .5;',
      'h += .6 * (slv * smoothstep(.55, .95, 1. - abs(part.x - 1.)) + leg * smoothstep(.55, .95, 1. - abs(part.y - 1.))) * sin((slv > .5 ? part.x : part.y) * 70.);'].join('\n'),
    // a knight's harness: brushed steel with raised edges, and rings of mail between the plates
    harness: ['float slv = step(.5, part.w); vec2 q = slv > .5 ? vec2(atan(p.y - .65, p.z - uBody.z) * 9., part.x * 40.) : vec2(a * 34., p.y * 330.); float ro = mod(floor(q.y), 2.); vec2 f = vec2(fract(q.x + ro * .5), fract(q.y)) - .5; float ring = 1. - smoothstep(.10, .20, abs(length(f) - .30)); float far = clamp(1.4 - max(fwidth(q.x), fwidth(q.y)) * 1.6, 0., 1.); c = uC[1] * mix(.62, .40 + .7 * ring, far); m = .85; r = .45; h = ring * 1.2 * far; if (slv < .5) keep = min(armhole(p, part), v + .05);',
      'float va = slv * smoothstep(1.02, 1.03, part.x) * (1. - smoothstep(1.90, 1.91, part.x)) + slv * smoothstep(.34, .35, part.x) * (1. - smoothstep(.86, .87, part.x)); vec3 st = uC[0] * (.92 + .10 * fbm(p.xy * vec2(14., 80.) + p.z * 40.)); c = mix(c, st, va); m = mix(m, .95, va); r = mix(r, .30, va); float g = slv * (band(part.x, 1.05, .018) + band(part.x, 1.87, .018) + band(part.x, .37, .014) + band(part.x, .84, .014)); h = mix(h, g * 1.6, va); c *= 1. - .25 * clamp(slv * (band(part.x, 1.075, .006) + band(part.x, 1.845, .006)), 0., 1.);'].join('\n'),
    // the tabard over it: heavy blue cloth, white border, a knight's head
    tabard: ['float w = weave(vec2(p.x + p.z, p.y), 170.); c = uC[0] * (.84 + .2 * w); r = .86; h = w * .4 + .5 * fbm(p.xy * vec2(40., 10.)); float hw = .064 + .012 * v; keep = min(hw - fr, armhole(p, part)); float g = band(fr, hw - .006, .0022); c = mix(c, uC[1], g); vec2 q = vec2(-p.x * (front * 2. - 1.) / .078, (p.y - mix(uBody.x, uBody.y, .60)) / .078); float em = emblem(q, 1.); c = mix(c, uC[1] * (.95 + .05 * w), em); h += em;'].join('\n'),
    flap: ['float x = part.x, d = part.y; float w = weave(vec2(x * .6, p.y), 170.); c = uC[0] * (.84 + .2 * w); r = .86; h = w * .4; float ed = min(x, 1. - x); float g = max(band(ed, .055, .018), band(d, .95, .010)); c = mix(c, uC[1], g); if (gl_FrontFacing == false) c *= .7;'].join('\n'),

    // ---- Challenger: a varsity bomber
    bomber: ['float w = weave(vec2(p.x + p.z, p.y), 210.); float slv = step(.5, part.w);',
      'keep = 1.; c = mix(uC[0], uC[1], slv); r = mix(.9, .48, slv); h = mix(w * .5, fbm(p.xy * 80.) * .5, slv);',
      'h += .8 * smoothstep(.2, 1., sin(part.x * 24. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.75, .95, 1. - abs(part.x - 1.) * .7);',
      'float seam = band(part.x, .28, .012) * (1. - slv); c *= 1. - .35 * seam;',
      'float rib = max(smoothstep(.095, .085, v) * (1. - slv) * step(part.z, .4), slv * smoothstep(1.72, 1.74, part.x)); ',
      'float rl = slv > .5 ? (part.x - 1.74) * 5.2 : v > .5 ? (v - .94) * 12. : (v + .06) * 6.5; vec3 rc = mix(uC[0] * .7, uC[1], band(rl, .4, .09) + band(rl, .75, .09)); c = mix(c, rc, rib);',
      'h = mix(h, sin(a * 150. + part.x * 0.) * .9, rib * (1. - slv)); r = mix(r, .95, rib);',
      'float zip = band(p.x, 0., .0042) * front * (1. - slv); c = mix(c, vec3(.78, .8, .82), zip); m = max(m, zip); r = mix(r, .3, zip); h += zip * step(.5, fract(p.y * 260.)) * 2.;',
      'float open = (v - .72) * .11; keep = front > .5 && slv < .5 && v > .72 ? fr - open : 1.; if (slv < .5) keep = min(min(keep, armhole(p, part)), v + .045);',                                      // the collar falls open over the shirt
      'float pk = band(abs(fr - .058 - (v - .3) * .02), 0., .0022) * step(.17, v) * step(v, .36) * front * (1. - slv); c = mix(c, uC[1], pk);',
      'float em = emblem(vec2(-(p.x - .052) / .05, (p.y - mix(uBody.x, uBody.y, .7)) / .05), 1.) * front * (1. - slv); c = mix(c, uC[2], em); h += em;',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .135, (p.y - mix(uBody.x, uBody.y, .5)) / .135), 1.) * bk; c = mix(c, uC[2], eb); h += eb * .8;',
      'float ring = band(length(vec2(p.x, p.y - mix(uBody.x, uBody.y, .5))), .083, .004) * bk; c = mix(c, uC[1], ring);'].join('\n'),

    // ---- Master: a fitted suit in fine wool with a gold pinstripe; its waistcoat, shirt and tie show in the opening
    shirt: ['c = mix(uC[1], uC[0], step(uArm.x - .035, abs(p.x))); r = .75; h = weave(p.xy, 260.) * .1; float tie = band(p.x, 0., .0085 + (1. - v) * .009) * front; vec3 tc = mix(uC[2], uC[2] * 1.22, step(.62, fract((p.x + p.y) * 62.))); float vest = step(v, .7 + fr * 1.6);',
      'c = mix(c, uC[3] * (.9 + .15 * weave(p.xy, 230.)), vest * step(part.z, .5)); c = mix(c, tc, tie * step(.7 , v + .02)); r = mix(r, .4, tie);',
      'float b = 1. - smoothstep(.0028, .0036, length(vec2(p.x, fract(p.y * 30.) / 30. - .0166))); b *= front * vest; c = mix(c, uC[4], b); m = b; r = mix(r, .3, b);'].join('\n'),
    suit: ['float w = weave(vec2(p.x + p.z, p.y), 250.); float slv = step(.5, part.w); c = uC[0] * (.88 + .2 * w); r = .74; h = w * .2;',
      'float ps = slv > .5 ? band(fract(atan(p.y, p.z) * 2.6), .5, .03) * 0. : band(fract(p.x * 62.), .5, .035); c = mix(c, uC[4], ps * .35);',
      'h += .6 * smoothstep(.4, 1., sin(part.x * 22. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.55, .95, 1. - abs(part.x - 1.));',
      'float edge = .004 + max(0., v - .34) * .066; keep = front > .5 && slv < .5 && v > .34 && v < 1.2 ? fr - edge : 1.; if (slv < .5) keep = min(keep, armhole(p, part));',               // the V of the jacket
      'float lap = (1. - over(fr, edge + .011 + smoothstep(.34, .8, v) * .021)) * step(.34, v) * front * (1. - slv); float notch = band(v - fr * 1.4, .72, .006) * lap;',
      'c = mix(c, uC[3], lap); r = mix(r, .34, lap); c *= 1. - .6 * notch; float le = band(fr, edge + .011 + smoothstep(.34, .8, v) * .021, .0011) * step(.34, v) * front * (1. - slv); c = mix(c, uC[4], le); m = max(m, le);',
      'float mid = band(p.x, .0, .0012) * step(v, .34) * front * (1. - slv); c *= 1. - .7 * mid;',
      'vec2 bp = vec2(fr - .001, v - .27); float bt = max(1. - smoothstep(.0045, .0055, length(vec2(p.x - .012, (v - .28) * .3))), 1. - smoothstep(.0045, .0055, length(vec2(p.x - .012, (v - .14) * .3)))) * front * (1. - slv); c = mix(c, uC[4], bt); m = max(m, bt); r = mix(r, .3, bt);',
      'float cuff = slv * band(part.x, 1.9, .012); c = mix(c, uC[4], cuff); m = max(m, cuff); r = mix(r, .35, cuff); float sq = step(abs(p.x - .056), .011) * step(abs(v - .64 - abs(p.x - .056) * 1.2), .022) * front * (1. - slv); c = mix(c, uC[2], sq);',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .07, (p.y - mix(uBody.x, uBody.y, .74)) / .07), 2.) * bk; c = mix(c, uC[4], eb); m = max(m, eb); r = mix(r, .35, eb); c *= 1. - .5 * band(p.x, 0., .001) * bk * step(v, .6);'].join('\n'),

    // ---- Grandmaster: a dress-uniform greatcoat, frogged with gold
    regal: ['float w = weave(vec2(p.x + p.z, p.y), 240.); float slv = step(.5, part.w); c = uC[0] * (.9 + .16 * w); r = .8; h = w * .2; float g = 0.;',
      'if (slv < .5) keep = armhole(p, part); float rows = fract(v * 9.); float fro = band(rows, .5, .13) * step(fr, .054 + .012 * sin(v * 9.)) * step(.2, v) * step(v, .9) * front * (1. - slv); g = max(g, fro); h += fro * sin(p.x * 900.) * .5;',
      'g = max(g, band(p.x, 0., .0024) * front * (1. - slv)); vec2 bq = vec2(fr - .056, (rows - .5) * .031); g = max(g, (1. - smoothstep(.0058, .007, length(bq))) * step(.2, v) * step(v, .9) * front * (1. - slv));',
      'g = max(g, slv * (band(part.x, 1.9, .02) + band(part.x, 1.62, .012))); float cf = slv * smoothstep(1.62, 1.64, part.x); c = mix(c, uC[2], cf);',
      'float vine = band(part.x - 1.76, .07 * sin(atan(p.y - .6, p.z) * 9.), .013) * cf; g = max(g, vine); g = max(g, over(v, .93) * (1. - over(v, .955)) * (1. - slv));',
      'h += .5 * smoothstep(.4, 1., sin(part.x * 22. + fbm(p.xy * 26.) * 5.)) * slv * smoothstep(.55, .95, 1. - abs(part.x - 1.));',
      'float bk = (1. - front) * (1. - slv); float eb = emblem(vec2(p.x / .12, (p.y - mix(uBody.x, uBody.y, .56)) / .12), 3.) * bk; g = max(g, eb); g = max(g, band(abs(p.x), .03 + v * .045, .002) * bk * step(.05, v) * step(v, .9) * (1. - eb));',
      'g = clamp(g, 0., 1.); c = mix(c, uC[1], g); m = g * .9; r = mix(r, .32, g); h += g * .8;'].join('\n'),

    // ---- Legend: a plate cuirass over quilted cloth
    plate: ['float slv = step(.5, part.w); vec2 q = slv > .5 ? vec2(part.x * 11., atan(p.y - .65, p.z - uBody.z) * 2.) : vec2(a * 5., v * 9.); float qu = band(fract(q.x + q.y), .5, .05) + band(fract(q.x - q.y), .5, .05);',
      'if (slv < .5) keep = armhole(p, part); c = uC[2] * (1. - .4 * min(qu, 1.)); r = .85; h = -qu; float pl = (1. - slv) * step(.06, v) * step(part.x, .3) * (1. - step(.94, v));',
      'float chest = smoothstep(.0, .012, p.y - mix(uBody.x, uBody.y, .4) - fr * .28 * front); float lam = fract(v * 8. + fr * 2.2); vec3 steel = uC[0] * (.92 + .12 * fbm(p.xy * vec2(12., 60.)));',
      'c = mix(c, steel, pl); m = mix(m, .92, pl); r = mix(r, .3 + .12 * fbm(p.xy * 50.), pl); h = mix(h, chest * 2.5 + (1. - chest) * smoothstep(0., .25, lam) * 1.6, pl);',
      'float g = band(p.y - mix(uBody.x, uBody.y, .4) - fr * .28 * front, .0, .0035) * pl; g = max(g, band(lam, .06, .06) * (1. - chest) * pl); g = max(g, band(p.x, 0., .002) * chest * front * pl); g = max(g, over(v, .9) * pl);',
      'g = max(g, emblem(vec2(p.x / .085, (p.y - mix(uBody.x, uBody.y, .68)) / .085), 4.) * pl); float fil = 0.; for (int i = 0; i < 3; i++){ float k = float(i); vec2 s = vec2(fr - .047 - .014 * mod(k, 2.), p.y - mix(uBody.x, uBody.y, .55 + .125 * k)) * (62. + 12. * k); float rho = length(s), th = atan(s.y, s.x) * (mod(k, 2.) * 2. - 1.); fil = max(fil, band(fract(rho * .85 - th / 6.2832), .5, .11) * step(rho, 1.45)); } fil *= chest * pl; g = max(g, fil * .9); ',
      'float va = slv * smoothstep(1.02, 1.04, part.x) * (1. - smoothstep(1.86, 1.88, part.x)); c = mix(c, steel, va); m = mix(m, .92, va); r = mix(r, .32, va); g = max(g, slv * (band(part.x, 1.05, .03) + band(part.x, 1.85, .03) + band(part.x, 1.45, .012)));',
      'g = clamp(g, 0., 1.); c = mix(c, uC[1], g); m = mix(m, 1., g); r = mix(r, .24, g); h += g * 1.2;'].join('\n'),

    // ---- Immortal: obsidian silk with a living chessboard of light in it
    cosmic: ['float slv = step(.5, part.w); vec2 q = slv > .5 ? vec2(atan(p.y - .65, p.z - uBody.z) * .1, part.x * .1) : cyl; float n = fbm(q * 28. + uTime * .03); c = mix(uC[0], uC[2], n * .5); r = .38; m = .25; h = n * .4;',
      'if (slv < .5) keep = armhole(p, part); vec2 ck = q * 26.; vec2 id = floor(ck); float chk = mod(id.x + id.y, 2.); float tw = .5 + .5 * sin(uTime * 1.3 + h21(id) * 6.28); float rise = slv > .5 ? smoothstep(.9, 1.9, part.x) : smoothstep(.62, .0, v); c = mix(c, uC[2] * 1.5, chk * rise * .7); e += lin(uC[1]) * chk * rise * .16 * tw;',
      'vec2 sc = q * 60.; vec2 si = floor(sc); float star = h21(si); float sd = length(fract(sc) - .5 - .3 * vec2(h21(si + 3.) - .5, h21(si + 9.) - .5)); float s = step(.93, star) * (1. - smoothstep(.02, .10, sd)); e += lin(uC[3]) * s * (.6 + .9 * sin(uTime * 2.4 + star * 90.)) * (1. - rise * .6);',
      'float g = band(p.x, 0., .003) * front * (1. - slv); float lap = band(fr, .02 + max(0., v - .3) * .07, .0035) * front * (1. - slv); g = max(g, lap); g = max(g, slv * (band(part.x, 1.88, .025) + band(part.x, 1.02, .012)));',
      'float bk = (1. - front) * (1. - slv); g = max(g, emblem(vec2(p.x / .13, (p.y - mix(uBody.x, uBody.y, .6)) / .13), 5.) * bk); g = max(g, over(v, .92) * (1. - slv)); g = clamp(g, 0., 1.);',
      'c = mix(c, uC[1], g); m = mix(m, 1., g); r = mix(r, .22, g); e += lin(uC[1]) * g * .22; h += g;'].join('\n'),

    // ---- Checkcaru's aloha shirt: the print picture on smooth rayon. uC[5] = (repeats round the trunk, repeats per unit
    // of height, repeats round a sleeve), uC[4].x = repeats along the upper arm, uC[0] coconut buttons, uC[1] thread.
    // part.w 1 = sleeve (part.x along the arm, part.y round it); uVar 1 = the collar
    aloha: ['float slv = step(.5, part.w), col = step(.5, uVar); float H = uBody.y - uBody.x;',
      'float a2 = atan(-p.x, uBody.z - p.z); vec2 uvT = vec2(a / 6.2832 * uC[5].x + .5, p.y * uC[5].y), uvB = vec2(a2 / 6.2832 * uC[5].x, p.y * uC[5].y);',
      'vec2 uv = slv > .5 ? vec2(part.y * uC[5].z, -part.x * uC[4].x + .31) : uvT; vec2 gx = dFdx(uv), gy = dFdy(uv), bx = dFdx(uvB), by = dFdy(uvB);',
      'if (slv < .5){ if (abs(bx.x) < abs(gx.x)) gx.x = bx.x; if (abs(by.x) < abs(gy.x)) gy.x = by.x; }',          // no line where the angle wraps at the back
      'float open = max(0., v - .63) * .17, edge = fr - open; float tv = (1. - front) * (1. - slv);',
      'float rw = .011 + smoothstep(.72, .98, v) * .024, rev = front * (1. - slv) * (1. - col) * step(.63, v) * (1. - over(edge, rw));',                // the turned-back facing beside the V
      'if (rev > .5) uv = vec2(-uv.x, uv.y) + vec2(.37, .19);',
      'vec3 pr = textureGrad(uPrint, uv, gx, gy).rgb; float w = weave(vec2(p.x + p.z, p.y), 520.); c = pr * (.95 + .07 * w); r = .56; h = w * .06;',
      'h += .55 * smoothstep(.3, 1., sin(p.y * 95. + fbm(p.xy * 13. + p.zz * 7.) * 6.)) * smoothstep(.38, .02, v) * (1. - slv) * (1. - col);',          // soft drape at the waist
      'h += .45 * smoothstep(.4, 1., sin((p.y - p.x * sign(p.x) * .8) * 120. + fbm(p.xy * 17.) * 5.)) * smoothstep(.62, .9, v) * smoothstep(.05, .1, fr) * (1. - slv) * (1. - col);',  // folds from the armpits
      'h += .5 * smoothstep(.4, 1., sin(part.x * 20. + part.y * 5. + fbm(vec2(part.y * 9., part.x * 4.)) * 4.)) * slv;',
      'if (uVar < .5 && slv < .5){ keep = min(1., .2 - part.x); if (front > .5 && v > .63) keep = min(keep, edge); }',
      'if (gl_FrontFacing == false && col > .5) c *= .5;',
      // facing: a soft fold at its outer edge and a little shadow under it; the notch where the collar meets it
      'float fold = band(edge, rw, .0016) * front * (1. - slv) * (1. - col) * step(.63, v); c *= 1. - .6 * fold; h += fold * 1.6; c *= 1. - .3 * rev * (1. - smoothstep(0., .008, rw - edge)); c = mix(c, c * 1.25 + .04, band(edge, .0012, .0012) * rev);',
      'float notch = band(v - .88 - (edge - rw * .5) * 3., 0., .006) * rev; c *= 1. - .7 * notch;',
      // placket: the edge of the front that laps over, a line of stitches beside it, coconut buttons
      'float pk = front * (1. - slv) * (1. - col) * step(v, .64); float lip = band(p.x, -.0075, .0012) * pk; c *= 1. - .5 * lip; h += lip * 1.2;',
      'float st = band(p.x, -.0052, .0004) * pk * step(.5, fract(p.y * 700.)); c = mix(c, uC[1], st * .8);',
      'float bt = 0.; vec2 bq = vec2(0.); for (int i = 0; i < 4; i++){ vec2 d = vec2(p.x + .0002, (v - .57 + float(i) * .165) * H); float q = 1. - smoothstep(.0049, .0056, length(d)); if (q > bt){ bt = q; bq = d; } } bt *= pk;',
      'vec3 coco = mix(uC[0], uC[3], fbm(bq * 2400.)) * (1. - .45 * smoothstep(.0034, .0052, length(bq))); float holes = 1. - smoothstep(.0005, .0008, length(abs(bq) - vec2(.0013)));',
      'c = mix(c, coco * (1. - .7 * holes), bt); r = mix(r, .42, bt); h += bt * (1.5 - length(bq) * 250.); c *= 1. - .4 * pk * (1. - bt) * (1. - smoothstep(.0052, .0068, length(bq))) * step(.0001, length(bq));',
      // hems and seams: the shirt bottom, the sleeve ends, the shoulders and the back yoke
      'float hem = (1. - slv) * (1. - col) * band(p.y, uC[4].y, .0025); c *= 1. - .18 * hem; h += hem; c = mix(c, uC[1], (1. - slv) * (1. - col) * band(p.y, uC[4].y + .006, .0005) * step(.5, fract(a * 140.)) * .7);',
      'float sh = slv * band(part.x, uC[4].z - .045, .0035); c *= 1. - .15 * sh; c = mix(c, uC[1], slv * band(part.x, uC[4].z - .06, .002) * step(.5, fract(part.y * 90.)) * .7); h += sh;',
      'c *= 1. - .3 * slv * band(part.x, .12, .006); c *= 1. - .3 * tv * band(v, .82, .0025) * (1. - col);',
      'if (col > .5){ c *= .82 + .18 * smoothstep(.0, .35, part.y); c = mix(c, uC[1], band(part.y, .78, .03) * step(.5, fract(part.x * 260.)) * .7); c *= 1. - .35 * band(part.y, 1., .06); }'].join('\n'),
    // ---- coat skirts and capes: part.x = across 0..1, part.y = down 0..1; uVar picks the tier's trim
    tail: ['float d = part.y, x = part.x; float w = weave(vec2(x * .9, p.y), 230.); c = uC[0] * (.88 + .18 * w); r = .8; h = w * .2; float g = 0.; float ed = min(x, 1. - x);',
      'if (gl_FrontFacing == false) c = uC[2] * (.85 + .15 * w);',
      'if (uVar < .5){ c *= 1. - .5 * band(x, .5, .002); c = mix(c, uC[1], band(fract(x * 41.), .5, .035) * .35); }',
      'else if (uVar < 1.5){ g = max(band(ed, .02, .008), band(d, .955, .014)); g = max(g, band(d - .9, .022 * sin(x * 95.), .009)); g = max(g, band(d, .845, .004)); }',
      'else if (uVar < 2.5){ vec2 q = vec2(x * 10., d * 9.); float ck = mod(floor(q.x) + floor(q.y), 2.); float low = step(6., floor(q.y)); c = mix(c, uC[3], ck * low); g = max(band(ed, .012, .006), band(d, .667, .006)); g = max(g, band(d, .985, .012)); if (gl_FrontFacing) { } g = max(g, emblem(vec2((x - .5) / .5, -(d - .33) / .38), 4.)); }',
      'else if (uVar < 3.5){ vec2 q = vec2(x * 14., d * 12.); vec2 id = floor(q); float ck = mod(id.x + id.y, 2.); float up = smoothstep(.25, 1., d); float tw = .5 + .5 * sin(uTime * 1.3 + h21(id) * 6.28); c = mix(c, uC[2], ck * .6); e += lin(uC[1]) * ck * up * .3 * tw; vec2 sc = vec2(x * 40., d * 34.), si = floor(sc); float st = step(.95, h21(si)) * (1. - smoothstep(.02, .12, length(fract(sc) - .5))); e += lin(uC[3]) * st * (1. - up * .5); g = max(band(ed, .012, .006), band(d, .98, .016)); r = .42; e += lin(uC[1]) * g * .25; }',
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
    glove: 'c = uC[0]; r = .4; h = fbm(p.xy * 90. + p.z * 50.) * .4; if (uVar > 2.5 && uVar < 3.5){ m = .9; r = .3; h = 1.5 * smoothstep(.2, .5, fract((p.x + p.y) * 62.)); } float cufft = uVar > 1.5 && uVar < 2.5 ? 1.35 : 1.8; keep = part.x - cufft; float g = band(part.x, cufft + .03, .02); c = mix(c, uC[1], g * step(.5, uVar)); m = max(m, g * step(1.5, uVar)); if (uVar < .5) keep = min(keep, 2.62 - part.x);',
    belt: 'c = uC[0]; r = .4; float b = part.y; h = fbm(p.xy * 90.) * .3; float g = max(band(b, .06, .06), band(b, .94, .06)); c = mix(c, uC[1], g * step(.5, uVar)); m = g * .9 * step(.5, uVar); if (uVar > 3.5) e += lin(uC[1]) * g * .3;',
    sash: 'float s = p.y - mix(uBody.x, uBody.y, .47) - p.x * 1.55 * (front * 2. - 1.); float ww = .021; keep = ww - abs(s); c = uC[0] * (.9 + .15 * weave(p.xy, 260.)); r = .45; h = sin(s * 900.) * .3; float g = band(abs(s), ww - .004, .0022); c = mix(c, uC[1], g); m = g * .9; if (v > .93 || v < -.05) keep = -1.;',

    // ---- hair, brows and beards drawn over a shape: strands running along part.y
    hair: 'float s = vn(vec2(part.x * 150., part.y * 7.)), s2 = vn(vec2(part.x * 46., part.y * 3. + 5.)); c = uC[0] * (.5 + .55 * s + .35 * s2); r = .5; h = s * 1.6 + s2 * 1.6; keep = 1. - part.y - .09 * vn(vec2(part.x * 60., 1.)) - .05 * vn(vec2(part.x * 170., 2.));',
    beard: 'float s = vn(vec2(p.x * 900., p.y * 190.)), b = vn(p.xy * 330. + p.zz * 200.); c = uC[0] * (.45 + .75 * s); r = .8; h = s * 1.5; keep = part.w - .32 - .3 * b;'
  };
  // the picture sheet of chess emblems (pawn, knight, bishop, rook, queen, king) used for badges and embroidery
  var emblemTex = null, alohaTex = null;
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

  // skirts and coat tails give way to the legs: a point the thigh or shin has passed moves out to the front of it, along
  // the way it faced at rest. Capes fall flat when their wearer is on the floor, and no cloth goes through the floor.
  var KNEES = ['float kneeOut(vec3 p, vec3 n, vec3 a, vec3 b, float R0, float R1){ vec3 ax = b - a; float len = length(ax); ax /= max(len, 1e-4); vec3 q = p - a; float s = dot(q, ax) / max(len, 1e-4);',
    ' float in01 = smoothstep(-.25, .05, s) * smoothstep(1.3, 1.02, s); if (in01 <= 0.) return 0.; float R = mix(R0, R1, clamp(s, 0., 1.)); vec3 qp = q - ax * dot(q, ax), np = n - ax * dot(n, ax); float A = max(dot(np, np), .15), B = dot(qp, np), D = B * B - A * (dot(qp, qp) - R * R); if (D <= 0.) return 0.;',
    ' return clamp((-B + sqrt(D)) / A, 0., uLegs.w) * in01 * smoothstep(0., .35, D / (A * R * R)); }',
    'float legsOut(vec3 p, vec3 n, vec3 L[6]){ return max(max(kneeOut(p, n, L[0], L[1], uLegs.x, uLegs.y), kneeOut(p, n, L[3], L[4], uLegs.x, uLegs.y)), max(kneeOut(p, n, L[1], L[2], uLegs.y, uLegs.z), kneeOut(p, n, L[4], L[5], uLegs.y, uLegs.z))); }\n'].join('\n');
  var DRAPE = ['if (uLegs.x > 0.){ vec3 n0 = uHip * normalize(vec3(position.x * .6, 0., position.z - uBody.z) + vec3(0., 0., 1e-4)); float k = smoothstep(.04, .22, aPart.y);',
    ' float t = legsOut(transformed, n0, uLeg) - legsOut(position, normalize(vec3(position.x * .6, 0., position.z - uBody.z) + vec3(0., 0., 1e-4)), uLeg0); if (t > 0.) '+
    'transformed += n0 * t * k; }',
    'else if (uSway > 0.){ float lie = 1. - smoothstep(.15, .7, uHip[1].y); transformed.y = mix(transformed.y, min(transformed.y, .012 + .02 * (1. - aPart.y)), lie * smoothstep(.12, .5, aPart.y)); }',
    'transformed.y = max(transformed.y, .005);'].join('\n');

  // one cloth material: a look, its colours, its variant. rigid: no rest position attribute needed (plain colour parts)
  function fabric(T, L, look, colors, variant, opts){
    opts = opts || {};
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0, side: opts.side === undefined ? T.DoubleSide : opts.side });
    m.name = 'Look.' + look; var shine = (opts.env === undefined ? .55 : opts.env) / .55; m.envMapIntensity = .3 * shine;
    m.userData.ownEnv = '(' + shine.toFixed(3) + ' * mix(.30, .46, lkM))'; // cloth takes a little of the room's light, its metal trim more (ownShine in avatar3d.js)
    colors = colors || []; var cs = []; for (var i = 0; i < 6; i++) cs.push(hex3(T, colors[i] || colors[0] || '#888888'));
    var U = { uC: { value: cs }, uBody: L.body, uArm: L.armU, uTime: L.time, uEmblem: { value: emblems(T) }, uPrint: { value: opts.print || emblems(T) }, uVar: { value: variant || 0 }, uSway: { value: opts.sway || 0 }, uLag: L.lag, uLagK: L.lagK, uHeadC: L.headC, uHairy: { value: look === 'hair' ? 1 : 0 }, uLegs: { value: new T.Vector4() }, uLeg: L.legPts, uLeg0: { value: L.leg.l.slice(0, 3).concat(L.leg.r.slice(0, 3)) }, uHip: L.hipM };
    m.lookU = U;
    m.extensions = { derivatives: true };
    m.onBeforeCompile = function(sh){
      for (var k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPart; varying vec3 vRest; varying vec4 vPart; varying vec3 vRestN; uniform float uTime, uSway, uLagK, uHairy; uniform vec4 uLegs; uniform vec3 uLag, uHeadC, uLeg[6], uLeg0[6]; uniform mat3 uHip; uniform vec4 uBody;\n' + KNEES)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vPart = aPart; vRestN = normal;\n if (uSway > 0.){ float d = aPart.y * aPart.y * uSway; transformed.z -= d * (.035 + .03 * sin(uTime * 1.5 - aPart.y * 2.6) + .012 * sin(uTime * 2.7 + aPart.x * 7.)); transformed.x += d * .016 * sin(uTime * 1.1 + aPart.y * 2.); transformed += uLag * uLagK * d * 1.6; }\n if (uHairy > 0.) transformed += uLag * uLagK * pow(clamp((distance(position, uHeadC) - .092) / .1, 0., 1.), 1.3);');
      sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n#ifdef USE_SKINNING\n' + DRAPE + '\n#endif');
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
  function restOf(T, L, o){ // where the rest pose puts each vertex, kept so each mesh is measured once
    if (L.rest[o.uuid]) return L.rest[o.uuid];
    var pos = o.geometry.attributes.position, n = pos.count, R = new Float32Array(n * 3), v = new T.Vector3(), fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
    o.skeleton.update();
    for (var i = 0; i < n; i++){ v.fromBufferAttribute(pos, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(L.inv); R[i * 3] = v.x; R[i * 3 + 1] = v.y; R[i * 3 + 2] = v.z; }
    return L.rest[o.uuid] = R;
  }
  // every vertex of a skinned mesh where the rest pose puts it, in the avatar's own space (about .95 tall, facing +z)
  function harvest(T, L, meshes){
    var out = { p: [], w: [], tri: [], part: [] }, map = {}, v = { x: 0, y: 0, z: 0 }, key;
    meshes.forEach(function(o){
      var g = o.geometry, pos = g.attributes.position, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count, idx = new Array(n), bones = o.skeleton.bones;
      var R = restOf(T, L, o);
      for (var i = 0; i < n; i++){
        v.x = R[i * 3]; v.y = R[i * 3 + 1]; v.z = R[i * 3 + 2];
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
    var m = g.tri.length ? skinned(T, L, g, mat, name) : null; if (m) m.userData.shell = 1; return m;
  }
  // Drawing the inside of clothes, skin and shoes took a third of a player's drawing time, and it shows only at a cuff or a collar.
  // So closed parts draw their front sides alone, and get a short lining: the triangles next to an open edge once more, turned round.
  function lining(T, geo){
    var P = geo.attributes.position, ix = geo.index.array, id = new Int32Array(P.count), at = new Map(), i, j, e = new Map(), n = 0;
    for (i = 0; i < P.count; i++){ var key = Math.round(P.getX(i) * 8e3) + ',' + Math.round(P.getY(i) * 8e3) + ',' + Math.round(P.getZ(i) * 8e3); j = at.get(key); if (j === undefined) at.set(key, j = n++); id[i] = j; } // points doubled along a seam are one
    var edge = function(a, b){ return a < b ? a * n + b : b * n + a; };
    for (i = 0; i < ix.length; i += 3) for (j = 0; j < 3; j++){ var k = edge(id[ix[i + j]], id[ix[i + (j + 1) % 3]]); e.set(k, (e.get(k) || 0) + 1); }
    var near = new Uint8Array(n), open = false; e.forEach(function(c, q){ if (c === 1){ near[Math.floor(q / n)] = near[q % n] = 1; open = true; } }); if (!open) return geo;
    for (var ring = 0; ring < 3; ring++){ var more = []; for (i = 0; i < ix.length; i += 3) if (near[id[ix[i]]] || near[id[ix[i + 1]]] || near[id[ix[i + 2]]]) more.push(id[ix[i]], id[ix[i + 1]], id[ix[i + 2]]); if (ring < 2) more.forEach(function(q){ near[q] = 1; }); }
    var tri = [], map = new Map(), list = [], turn = function(v){ var q = map.get(v); if (q === undefined){ map.set(v, q = P.count + list.length); list.push(v); } return q; };
    for (i = 0; i < ix.length; i += 3) if (near[id[ix[i]]] && near[id[ix[i + 1]]] && near[id[ix[i + 2]]]) tri.push(turn(ix[i]), turn(ix[i + 2]), turn(ix[i + 1]));
    var g2 = new T.BufferGeometry(); for (var name in geo.attributes){ var A = geo.attributes[name], z = A.itemSize, arr = new A.array.constructor((P.count + list.length) * z), s = name === 'normal' ? -1 : 1; arr.set(A.array.subarray(0, P.count * z)); list.forEach(function(v, q){ for (var c = 0; c < z; c++) arr[(P.count + q) * z + c] = A.array[v * z + c] * s; }); g2.setAttribute(name, new T.BufferAttribute(arr, z, A.normalized)); }
    g2.setIndex(Array.from(ix).concat(tri)); return g2;
  }
  // (A garment with nothing under it keeps both: material.userData.both.)
  function frontOnly(T, L){
    var by = new Map(); L.group.traverse(function(o){ if (!o.isMesh || !o.material || o.material.side !== T.DoubleSide) return; var u = by.get(o.material); if (!u) by.set(o.material, u = []); u.push(o); });
    by.forEach(function(u, m){ if (m.transparent || m.userData.both || !u.every(function(o){ return o.userData.shell; })) return; m.side = m.shadowSide = T.FrontSide;
      u.forEach(function(o){ var g = lining(T, o.geometry); if (g !== o.geometry){ o.geometry = g; L.geos.push(g); } }); });
  }
  // a tube round a limb: rings from t0 to t1 along the joints J, as wide as the body there plus thick(t, angle)
  function tube(T, L, src, J, t0, t1, rings, seg, pick, thick, weights, mat, name, partFn){
    var g = { p: [], part: [], w: [], tri: [] }, i, j, R = [], at = function(t){ var k = clamp(Math.floor(t), 0, J.length - 2), f = t - k; return [lerp(J[k].x, J[k + 1].x, f), lerp(J[k].y, J[k + 1].y, f), lerp(J[k].z, J[k + 1].z, f), k]; };
    var frame = function(t){ var a = at(t - .3), b = at(t + .3), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]); d = d.map(function(x){ return x / l; });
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
    // faces look outward, or the tube would throw its own shadow on itself
    { var qa = g.tri[0] * 3, qb = g.tri[1] * 3, qc = g.tri[2] * 3, e1 = [0, 1, 2].map(function(k){ return g.p[qb + k] - g.p[qa + k]; }), e2 = [0, 1, 2].map(function(k){ return g.p[qc + k] - g.p[qa + k]; }), nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], oo = [0, 1, 2].map(function(k){ return g.p[qa + k] - F[0].c[k]; }); if (nn[0] * oo[0] + nn[1] * oo[1] + nn[2] * oo[2] < 0) for (i = 0; i < g.tri.length; i += 3){ var sw = g.tri[i]; g.tri[i] = g.tri[i + 1]; g.tri[i + 1] = sw; } }
    var m = skinned(T, L, g, mat, name); fixSeam(m.geometry, rings, seg); m.userData.shell = 1; return m;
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
    var g = { p: [], part: [], w: [], tri: [] }, R = o.rows || 12, C = o.cols || 44, G0 = girth(L, src, o.y0, .008), G1 = girth(L, src, o.y0 - .05), i, j;
    var hip = function(a){ return Math.max(G0(a), G1(a)); };
    for (i = 0; i <= R; i++){ var d = i / R, y = lerp(o.y0, o.y1, d);
      for (j = 0; j <= C; j++){ var x = j / C, a = lerp(o.a0, o.a1, x), r = lerp(G0(a), hip(a), smooth(0, .3, d)) + o.off + d * o.flare + (o.fold || 0) * d * Math.sin(x * PI * 2 * (o.folds || 7)) * (.6 + .4 * Math.sin(x * 19));
        var back = (1 - Math.cos(a)) / 2; r += d * (o.back || 0) * back;
        g.p.push(Math.sin(a) * r, y + (o.dip ? o.dip(x, d) : 0), L.mid + Math.cos(a) * r); g.part.push([x, d, 0, 0]);
        var sx = Math.sin(a), k = smooth(.10, .7, d) * (.62 + .2 * (1 - back)) * (o.follow || 1), l = smooth(-.55, .55, sx); g.w.push([['pelvis', 1 - k], ['thigh_l', k * l], ['thigh_r', k * (1 - l)]]); } }
    for (i = 0; i < R; i++) for (j = 0; j < C; j++){ var q = i * (C + 1) + j, q1 = q + C + 1; g.tri.push(q, q1, q + 1, q + 1, q1, q1 + 1); }
    mat.lookU.uLegs.value.copy(legSize(T, L, src)).addScalar(o.over || 0); mat.lookU.uLegs.value.w = o.give || .22; L.skirts = true;
    return skinned(T, L, g, mat, name);
  }
  // how far the trousers reach out from the bones: at the top of the thigh, at the knee, at the ankle
  function legSize(T, L, src){ if (L.legR) return L.legR; var J = L.leg.l, out = [[], [], []], n = src.p.length / 3;
    for (var i = 0; i < n; i++){ var x = src.p[i * 3], y = src.p[i * 3 + 1], z = src.p[i * 3 + 2]; if (x < .012 || y > L.y.hip - .015) continue;
      [[J[0], J[1], .25, 0], [J[0], J[1], .92, 1], [J[1], J[2], .8, 2]].forEach(function(q){ var s = (q[0].y - y) / (q[0].y - q[1].y); if (Math.abs(s - q[2]) > .12) return; out[q[3]].push(Math.hypot(x - lerp(q[0].x, q[1].x, s), z - lerp(q[0].z, q[1].z, s))); }); }
    var r = out.map(function(a, k){ a.sort(function(u, v){ return u - v; }); return a.length ? a[Math.floor(a.length * .97)] + .015 : [.085, .065, .055][k]; });
    return L.legR = new T.Vector4(r[0], r[1], r[2], .22); }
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
    L.caped = true;
    return skinned(T, L, g, mat, name);
  }
  // a closed band round the body (belt, collar) from y0 to y1
  function bandMesh(T, L, src, o, mat, name){
    var g = { p: [], part: [], w: [], tri: [] }, C = 48, i, j, rows = o.rows || 3, a0 = o.a0 === undefined ? 0 : o.a0, a1 = o.a1 === undefined ? TAU : o.a1, G = o.G || girth(L, src, (o.y0 + o.y1) / 2, .008);
    for (i = 0; i <= rows; i++){ var d = i / rows, bulge = Math.sin(d * PI) * (o.bulge || .002); for (j = 0; j <= C; j++){ var a = lerp(a0, a1, j / C), r = G(a) + o.off + bulge + d * (o.lean || 0);
      g.p.push(Math.sin(a) * r, lerp(o.y0, o.y1, d) + (o.rise ? o.rise(a) * d : 0) - (o.tilt || 0) * Math.cos(a), (o.z === undefined ? L.mid : o.z) + Math.cos(a) * r); g.part.push([a / TAU, d, 0, 0]); g.w.push(o.w || [['pelvis', .6], ['spine_01', .4]]); } }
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

  // ---------------------------------------------------------------- the Shop's outfits: made on the player's own body, like the tiers' clothes
  var SKIN = {
    paleo: { boots: 1, feet: [2, ['#6a4a30', '#8a6a48', '#5a3e28']], legs: [1, ['#7d7152', '#6c6146']] },
    labcoat: { feet: [1, ['#2a2320', '#4a3c34', '#2a2320']], legs: [1, ['#39424e', '#4a5563']] },
    astro: { boots: 1, feet: [2, ['#d9dbdc', '#8b9298', '#e07a2c']], legs: null },
    knight: { boots: 1, feet: [3, ['#b9c0c9', '#8b929c', '#8b929c']], legs: null, hat: 1 },
    racer: { boots: 1, feet: [2, ['#16181b', '#2fd3bf', '#16181b']], legs: null }
  };
  function outfit(T, L, S, id){
    var suit = S.suit, cloth = S.tops, y = L.y, H = y.neck - y.hip, vy = function(v){ return y.hip + v * H; }, body4 = function(p){ return [p[0], p[1], p[2], 0]; };
    var onTop = function(i){ return cloth.p[i * 3 + 1] > y.hip - .045 && cloth.part[i][0] < 1.3; }, isLeg = function(i){ return suit.p[i * 3 + 1] < y.hip + .035 && suit.part[i][2] < .3 && (!SKIN[id].boots || suit.part[i][1] < (id === 'astro' ? 1.22 : 1.55)); };
    var sleeves = function(mat, t0, t1, thick){ ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.arm[s], t0, t1, 24, 22, function(i){ return S.both.part[i][2] > .35 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][0] < 2.05; }, function(t, a){ return thick(t, a) - .012 * (1 - smooth(.04, .24, t)); }, armWeights(s), mat, 'sleeve', function(t){ return [t, 0, 1, 1]; }); }); };
    var over = function(look, cols, v, d, o){ return shell(T, L, cloth, onTop, typeof d === 'function' ? d : function(){ return d; }, fabric(T, L, look, cols, v, o), look, body4); };
    var trousers = function(look, cols, v, d, o){ return shell(T, L, suit, isLeg, d, fabric(T, L, look, cols, v, o), 'legs'); };
    var collar = function(cols, y0, y1, off, lean, a0, look, v){ return bandMesh(T, L, suit, { y0: vy(y0), y1: vy(y1), tilt: .013, off: off, G: neckGirth(L, S), z: L.neckZ, a0: a0, a1: TAU - a0, lean: lean, w: [['spine_03', .6], ['neck_01', .4]] }, fabric(T, L, look || 'plain', cols, v || 0), 'collar'); };
    var K = SKIN[id];
    if (id === 'astro' || id === 'knight' || id === 'racer') over('plain', [id === 'astro' ? '#dfe1e1' : id === 'knight' ? '#4a4f57' : '#17191d'], 0, .0012); // seen where an arm opens the seam
    if (id === 'paleo'){
      over('tee', ['#d8ccb0', '#c5b897', '#d8ccb0'], 0, .0015); var sl = fabric(T, L, 'plain', ['#d8ccb0']); sleeves(sl, -.06, .92, function(t){ return .0040 + (t > .74 ? .0030 : 0); });
      over('vest', ['#a08a5c', '#4d3f28'], 0, .0075); belt(T, L, S, ['#4a3220', '#b98f4a'], vy(.02), .0175, .010);
      // a bandana knotted at the throat
      bandMesh(T, L, suit, { y0: vy(.945), y1: vy(1.03), tilt: .014, off: .0072, bulge: .0045, G: neckGirth(L, S), z: L.neckZ, w: [['spine_03', .5], ['neck_01', .5]] }, fabric(T, L, 'plain', ['#9c3a2c']), 'bandana');
    } else if (id === 'labcoat'){
      over('shirt', ['#c9d8e4', '#c9d8e4', '#2f5d8c', '#c9d8e4', '#e8eef2'], 0, .0018); var m = fabric(T, L, 'coat', ['#f1f3f4', '#f1f3f4', '#2b5fae', '#b8322c', '#22262b']);
      shell(T, L, cloth, onTop, function(){ return .0075; }, m, 'coat', body4); sleeves(m, -.06, 1.94, function(t){ return .0072 + .0012 * Math.sin(t * 19) * smooth(.4, .8, t); });
      skirt(T, L, suit, { y0: vy(.13), y1: y.knee + .055, a0: .03, a1: TAU - .03, off: .0076, flare: .022, back: .012, fold: .004, folds: 6 }, fabric(T, L, 'plain', ['#eef0f1']), 'coattail'); shirtCollar(T, L, S, '#d5e1ea');
    } else if (id === 'astro'){
      m = fabric(T, L, 'space', ['#eceeee', '#e07a2c', '#8b9298', '#23406e']); shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0125 + .003 * smooth(.2, .6, v); }, m, 'suit', body4);
      sleeves(m, -.06, 1.93, function(t){ return .0135 + .0014 * Math.sin(t * 9 * TAU) * smooth(.45, .7, 1 - Math.abs(t - 1) * .75); });
      trousers('space', ['#eceeee', '#e07a2c', '#8b9298', '#23406e'], 1, function(i){ return .0095 + .002 * smooth(.2, .8, suit.part[i][1]); });
      var ring = fabric(T, L, 'plain', ['#aab2b9'], 2, { env: .9 }); bandMesh(T, L, suit, { y0: vy(.915), y1: vy(.99), tilt: .012, off: .0135, bulge: .003, G: neckGirth(L, S), z: L.neckZ, w: [['spine_03', .85], ['neck_01', .15]] }, ring, 'neckring'); bandMesh(T, L, suit, { y0: vy(.95), y1: vy(1.0), tilt: .012, off: .010, G: neckGirth(L, S), z: L.neckZ, w: [['spine_03', .85], ['neck_01', .15]] }, fabric(T, L, 'plain', ['#2b2f34']), 'neckseal');
      belt(T, L, S, ['#8b9298', '#c9ced2'], vy(.03), .014, .015); var by = vy(.47), bz = surf(S, 0, by) + .017, grey = fabric(T, L, 'plain', ['#c4c9cc']), dark = fabric(T, L, 'plain', ['#2b3036']);
      rigid(T, L, 'spine_02', box(T, .058, .040, .016, .004), grey, 0, by, bz + .004); [[-.016, '#d5562c'], [0, '#e8b23c'], [.016, '#3f86c8']].forEach(function(q){ rigid(T, L, 'spine_02', new T.CylinderGeometry(.0042, .0042, .005, 12).rotateX(PI / 2), fabric(T, L, 'plain', [q[1]]), q[0], by + .008, bz + .013); }); rigid(T, L, 'spine_02', new T.BoxGeometry(.044, .008, .003), dark, 0, by - .009, bz + .012);
      if (!L.noBack){ var bk = surf(S, 0, vy(.62), true) - .036; rigid(T, L, 'spine_03', box(T, .125, .165, .052, .012), grey, 0, vy(.56), bk); rigid(T, L, 'spine_03', box(T, .098, .012, .054, .003), dark, 0, vy(.72), bk - .001); rigid(T, L, 'spine_03', box(T, .098, .006, .054, .002), fabric(T, L, 'plain', ['#e07a2c']), 0, vy(.40), bk - .001); }
      gloveOf(T, L, S, 1.80, .0034, ['#c9cdd0', '#e07a2c'], 1);
    } else if (id === 'knight'){
      var st = ['#b9c0c9', '#99a0aa', '#99a0aa']; m = fabric(T, L, 'harness', st, 0, { env: 1 }); shell(T, L, cloth, onTop, function(){ return .0055; }, m, 'mail', body4);
      sleeves(m, -.06, 1.94, function(t){ return .0062 + .0065 * (smooth(1.02, 1.06, t) * (1 - smooth(1.86, 1.92, t)) + smooth(.33, .37, t) * (1 - smooth(.83, .87, t))) + .003 * smooth(1.5, 1.9, t); });
      trousers('plain', ['#3a3f47'], 0, function(){ return .003; }); over('tabard', ['#24499a', '#e9e4d4'], 0, .0105);
      [[0, 1], [PI, 0]].forEach(function(q){ skirt(T, L, suit, { y0: vy(.10), y1: y.knee + .01, a0: q[0] - .78, a1: q[0] + .78, off: .0112, over: .004, flare: .020, back: .008, fold: .003, folds: 3, cols: 22 }, fabric(T, L, 'flap', ['#24499a', '#e9e4d4']), 'tabard'); });
      belt(T, L, S, ['#4a3220', '#c9ced6'], vy(.085), .0165, .0145); pauldrons(T, L, st, true); bandMesh(T, L, suit, { y0: vy(.93), y1: vy(1.05), tilt: .014, off: .0075, G: neckGirth(L, S), z: L.neckZ, lean: .005, w: [['spine_03', .7], ['neck_01', .3]] }, fabric(T, L, 'plain', [st[0]], 2, { env: 1 }), 'gorget');
      gloveOf(T, L, S, 1.72, .0032, [st[0], st[1]], 3);
    } else if (id === 'racer'){
      var rc = ['#17191d', '#2a2e34', '#2fd3bf']; m = fabric(T, L, 'race', rc); shell(T, L, cloth, onTop, function(){ return .0042; }, m, 'suit', body4); sleeves(m, -.06, 1.94, function(t){ return .0046 + .0008 * Math.sin(t * 40) * smooth(.55, .95, 1 - Math.abs(t - 1)); });
      trousers('race', rc, 1, function(){ return .0030; }); belt(T, L, S, ['#0f1012', '#3a3f46'], vy(.035), .013, .0065); collar([rc[1]], .95, 1.055, .0038, .002, .10); gloveOf(T, L, S, 1.80, .0018, ['#17191d', '#2fd3bf'], 1);
    }
    if (K.legs) trousers('legs', K.legs[1], K.legs[0], function(i){ return .002 + .0055 * smooth(1.55, 1.85, suit.part[i][1]); });
    var cols = K.feet[1], v = K.feet[0]; S.shoeMesh.forEach(function(o){ o.visible = false; });
    shell(T, L, S.shoes, function(){ return true; }, function(){ return id === 'astro' ? .004 : .0012; }, fabric(T, L, 'shoe', cols, v, { env: v === 3 ? 1 : .7 }), 'shoe');
    if (K.boots) ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.leg[s], id === 'paleo' ? 1.30 : 1.04, 1.98, 14, 22, function(i){ return S.both.part[i][2] < .2 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][1] > .7; },
      function(t){ return .0055 + (1 - smooth(1.02, 1.2, t)) * .004 + (id === 'astro' ? .0035 : v === 3 ? .003 : 0) - .003 * smooth(1.4, 1.8, t); }, legWeights(s), id === 'astro' ? fabric(T, L, 'plain', [cols[0]]) : fabric(T, L, 'boot', cols, v, { env: v === 3 ? 1 : .7 }), 'boot', function(t, a){ return [0, t, 0, Math.abs(a - PI) < PI ? Math.min(a, TAU - a) : 0]; });
      if (v === 3){ var J = L.leg[s][1]; rigid(T, L, 'calf_' + s, new T.SphereGeometry(.031, 18, 12).scale(1, 1.1, .75), fabric(T, L, 'plain', [cols[0]], 2, { env: 1 }), J.x, J.y + .006, J.z + .030); } });
  }
  function box(T, w, h, d, r){ // a box with rounded edges
    var s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y - r); s.lineTo(x, -y - r); s.absarc(x, -y, r, -PI / 2, 0); s.lineTo(x + r, y); s.absarc(x, y, r, 0, PI / 2); s.lineTo(-x, y + r); s.absarc(-x, y, r, PI / 2, PI); s.lineTo(-x - r, -y); s.absarc(-x, -y, r, PI, PI * 1.5);
    var g = new T.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelOffset: -r / 2, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -(d - r) / 2); return g; }
  function gloveOf(T, L, S, from, d, cols, v){ var b = S.body; shell(T, L, b, function(i){ return b.part[i][2] > .8 && b.part[i][0] > from - .1; }, function(){ return d; }, fabric(T, L, 'glove', cols, v, { env: v === 3 ? 1 : .6 }), 'glove'); }

  // ---------------------------------------------------------------- the tiers' clothes
  var LEATHER = ['#3a2a20', '#c9a24a'];
  function top(T, L, S, tier, C){
    var suit = S.suit, arms = S.arms, armless = function(i){ return suit.part[i][2] < .5 && suit.p[i * 3 + 1] > L.y.hip - .012; }, isTop = function(i){ return suit.p[i * 3 + 1] > L.y.hip - .012 && (suit.part[i][2] > .45 || suit.p[i * 3 + 1] > L.y.hip + .0); };
    var body4 = function(p){ return [p[0], p[1], p[2], 0]; };
    var cloth = S.tops, onTop = function(i){ return cloth.p[i * 3 + 1] > L.y.hip - .052 && cloth.part[i][0] < 1.3; }; // each cloth cuts its own straight hem a little higher
    var sleeves = function(mat, t0, t1, thick){ ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.arm[s], t0, t1, 20, 20, function(i){ return S.both.part[i][2] > .35 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][0] < 2.05; }, function(t, a){ return thick(t, a) - .012 * (1 - smooth(.04, .24, t)); }, armWeights(s), mat, 'sleeve', function(t, a){ return [t, 0, 1, 1]; }); }); };
    var m, y = L.y, H = y.neck - y.hip, vy = function(v){ return y.hip + v * H; };
    var tee = function(cols, d){ shell(T, L, cloth, onTop, function(i){ return d + .0035 * smooth(y.hip + .03, y.hip - .03, cloth.p[i * 3 + 1]); }, fabric(T, L, 'tee', cols), 'tee', body4);
crew(T, L, cloth, fabric(T, L, 'plain', [shade(cols[0], .93)]), d); };
    if (tier === 1){ tee(S.dye ? [S.dye, shade(S.dye, .72), shade(S.dye, 1.35)] : C.top, .0015); return; }
    if (tier > 3) shell(T, L, cloth, onTop, function(){ return .0012; }, fabric(T, L, 'plain', [C.top[0]]), 'under', body4); // seen where an arm opens the seam
    if (tier === 2) tee(['#f1efe8', '#dcd8cc', '#f1efe8'], .0008);
    if (tier === 0 && !S.chud){ // the starter: a plain sweatshirt that fits
      m = fabric(T, L, 'sweat', C.top); m.userData.both = true; /* nothing under it: its inside shows where a raised arm opens the seam */ shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0058 + .0045 * smooth(-.02, .12, v) * (1 - smooth(.5, .9, v)); }, m, 'sweat', body4);
      sleeves(m, -.06, 1.95, function(t){ return .0062 + .0032 * smooth(.3, .8, t) * (1 - smooth(1.60, 1.74, t)) + .0014 * Math.sin(t * 17) * smooth(.4, .8, t) * (1 - smooth(1.5, 1.7, t)); }); crew(T, L, cloth, fabric(T, L, 'plain', [C.top[1]]), .0058); return;
    }
    if (tier === 0){
      m = fabric(T, L, 'rag', C.top); shell(T, L, cloth, onTop, function(i){ return .0035 + .002 * Math.sin(cloth.p[i * 3 + 1] * 90 + cloth.p[i * 3] * 50); }, m, 'rag', body4);
    } else if (tier === 2){
      m = fabric(T, L, 'bomber', C.top);
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0085 + .011 * smooth(.04, .16, v) * (1 - smooth(.55, .9, v)); }, m, 'bomber', body4);
      sleeves(m, -.06, 1.95, function(t){ return .0095 + .006 * smooth(.3, .8, t) * (1 - smooth(1.55, 1.74, t)) + .0035 * Math.sin(t * 17) * smooth(.4, .8, t) * (1 - smooth(1.5, 1.7, t)); });
      bandMesh(T, L, suit, { y0: vy(.955), y1: vy(1.05), tilt: .012, off: .008, G: neckGirth(L, S), z: L.neckZ, lean: .006, a0: .35, a1: TAU - .35, w: [['spine_03', .6], ['neck_01', .4]] }, m, 'collar').geometry; partFill(L.last, [0, 0, 0, 0]);
    } else if (tier === 3){
      m = fabric(T, L, 'suit', C.top); shell(T, L, cloth, onTop, function(i){ return .0022; }, fabric(T, L, 'shirt', C.top), 'shirt', body4);
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H; return .0085 + .004 * smooth(.75, .95, v) * smooth(.1, .5, Math.abs(cloth.p[i * 3]) * 9); }, m, 'suit', body4);
      sleeves(m, -.06, 1.90, function(t){ return .0068 + .0012 * Math.sin(t * 19) * smooth(.4, .8, t); }); sleeves(fabric(T, L, 'plain', [C.top[1]]), 1.82, 1.965, function(){ return .0042; });
      skirt(T, L, suit, { y0: vy(.05), y1: vy(-.17), follow: .4, give: .035, a0: .12, a1: TAU - .12, off: .0078, flare: .003, back: .004, fold: .0012, folds: 4, dip: function(x, d){ return d * .02 * (1 - Math.pow(Math.abs(x * 2 - 1), 6)) * -1; } }, fabric(T, L, 'tail', [C.top[0], C.top[4], C.top[3]], 0), 'jacket');
shirtCollar(T, L, S, C.top[1]);
      // a fine watch chain and a bishop on the lapel
      chain(T, L, fabric(T, L, 'plain', [C.top[4]], 2, { env: 1 }), [[-.012, vy(.42)], [.045, vy(.36)], [.07, vy(.44)]], S);
    } else if (tier === 4){
      m = fabric(T, L, 'regal', C.top, 0, { env: .8 });
      shell(T, L, cloth, onTop, function(){ return .010; }, m, 'coat', body4);
      sleeves(m, -.06, 1.95, function(t){ return .0105 + .010 * smooth(1.55, 1.68, t) + .0015 * Math.sin(t * 19) * smooth(.4, .8, t); });
      skirt(T, L, suit, { y0: vy(.06), y1: L.y.knee - .035, a0: .16, a1: TAU - .16, off: .011, flare: .062, back: .03, fold: .009, folds: 8 }, fabric(T, L, 'tail', C.top, 1, { env: .8 }), 'coattail');
      bandMesh(T, L, suit, { y0: vy(.95), y1: vy(1.075), tilt: .014, off: .0055, G: neckGirth(L, S), z: L.neckZ, a0: .07, a1: TAU - .07, lean: .004, w: [['spine_03', .5], ['neck_01', .5]] }, fabric(T, L, 'belt', [C.top[2], C.top[1]], 1), 'collar');
      belt(T, L, S, [LEATHER[0], C.top[1]], vy(.075), .0175, .014);
      shell(T, L, cloth, function(i){ return onTop(i) && cloth.part[i][2] < .5; }, function(){ return .0128; }, fabric(T, L, 'sash', [C.accent, C.top[1]], 0, { env: .8 }), 'sash', body4);
      epaulettes(T, L, S, C.top[1]);
      medals(T, L, S, [C.top[1], C.accent, '#e9e4d6']);
    } else if (tier === 5){
      m = fabric(T, L, 'plate', C.top, 0, { env: 1 });
      shell(T, L, cloth, onTop, function(i){ var v = (cloth.p[i * 3 + 1] - y.hip) / H, x = Math.abs(cloth.p[i * 3]); return .010 + .012 * smooth(.35, .55, v) * (1 - smooth(.75, .95, v)) * (1 - smooth(.03, .10, x) * .4) * (cloth.p[i * 3 + 2] > L.mid ? 1 : .5); }, m, 'cuirass', body4);
      sleeves(m, -.06, 1.95, function(t){ return .0095 + .0075 * smooth(1.0, 1.06, t) + .004 * smooth(1.5, 1.9, t); });
      skirt(T, L, suit, { y0: vy(.10), y1: vy(-.46), a0: 0, a1: TAU, off: .010, flare: .030, fold: .006, folds: 14, rows: 10 }, fabric(T, L, 'tail', [C.top[2], C.top[1], C.top[2]], 1), 'kilt');
      skirt(T, L, suit, { y0: vy(.10), y1: vy(-.30), a0: 0, a1: TAU, off: .017, over: .010, flare: .032, rows: 10, cols: 60 }, fabric(T, L, 'lames', C.top, 0, { env: 1 }), 'tassets');
      belt(T, L, S, [C.top[1], C.top[1]], vy(.11), .015, .018, true);
      pauldrons(T, L, C.top);
      bandMesh(T, L, suit, { y0: vy(.95), y1: vy(1.06), tilt: .014, off: .009, G: neckGirth(L, S), z: L.neckZ, lean: .007, w: [['spine_03', .7], ['neck_01', .3]] }, fabric(T, L, 'plain', [C.top[1]], 2, { env: 1 }), 'gorget');
    } else if (tier === 6){
      m = fabric(T, L, 'cosmic', C.top, 0, { env: .8 });
      shell(T, L, cloth, onTop, function(i){ return .010; }, m, 'robe', body4);
      sleeves(m, -.06, 1.92, function(t){ return .0085 + .020 * Math.pow(smooth(.95, 1.95, t), 1.6); });
      skirt(T, L, suit, { y0: vy(.08), y1: L.y.ankle + .012, a0: .22, a1: TAU - .22, off: .011, flare: .066, back: .035, fold: .009, folds: 9, rows: 18, cols: 56 }, fabric(T, L, 'tail', C.top, 3, { env: .8, sway: .35 }), 'robetail');
      bandMesh(T, L, suit, { y0: vy(.95), y1: vy(1.05), tilt: .012, off: .012, G: neckGirth(L, S), z: L.neckZ, a0: .75, a1: TAU - .75, lean: .042, rise: function(a){ return .052 * Math.pow((1 - Math.cos(a)) / 2, 1.5); }, rows: 6, w: [['spine_03', .8], ['neck_01', .2]] }, fabric(T, L, 'belt', [C.top[0], C.top[1]], 4), 'fan');
      belt(T, L, S, [C.top[1], C.top[1]], vy(.09), .012, .014, true);
    }
  }
  // the ribbed edge of a neckline: a rounded band sewn along the open edge of the shirt's own cloth
  function crew(T, L, src, mat, d){
    var E = {}, i, j, k, N = 40, sum = [], yMin = lerp(L.y.hip, L.y.neck, .72);
    for (i = 0; i < src.tri.length; i += 3) for (j = 0; j < 3; j++){ var a = src.tri[i + j], b = src.tri[i + (j + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; E[key] = (E[key] || 0) + 1; }
    for (i = 0; i < N; i++) sum.push([0, 0, 0, 0]);
    var pts = []; for (var e in E) if (E[e] === 1){ var q = e.split('_'), A = +q[0] * 3, B = +q[1] * 3; if (src.p[A + 1] < yMin || src.p[B + 1] < yMin || src.part[+q[0]][2] > .5) continue; for (k = 0; k <= 4; k++) pts.push([lerp(src.p[A], src.p[B], k / 4), lerp(src.p[A + 1], src.p[B + 1], k / 4), lerp(src.p[A + 2], src.p[B + 2], k / 4)]); }
    if (pts.length < 30) return; var cx = 0, cz = 0; pts.forEach(function(v){ cx += v[0] / pts.length; cz += v[2] / pts.length; });
    pts.forEach(function(v){ var s = sum[Math.round((Math.atan2(v[0] - cx, v[2] - cz) / TAU + 1) * N) % N]; s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; s[3]++; });
    var ring = sum.map(function(s){ return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null; }); for (i = 0; i < N; i++) if (!ring[i]){ var p0 = i, p1 = i; while (!sum[(p0 + N) % N][3]) p0--; while (!sum[p1 % N][3]) p1++; var f = (i - p0) / (p1 - p0), a0 = ring[(p0 + N) % N], b0 = [0, 1, 2].map(function(c){ return sum[p1 % N][c] / sum[p1 % N][3]; }); ring[i] = [0, 1, 2].map(function(c){ return lerp(a0[c], b0[c], f); }); }
    for (k = 0; k < 4; k++) ring = ring.map(function(v, i){ var a = ring[(i + N - 1) % N], b = ring[(i + 1) % N]; return [0, 1, 2].map(function(c){ return v[c] * .5 + (a[c] + b[c]) * .25; }); });
    var g = { p: [], part: [], w: [], tri: [] }, S = 8; for (i = 0; i <= N; i++){ var v = ring[i % N], ox = v[0] - cx, oz = v[2] - cz, ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
      for (j = 0; j <= S; j++){ var an = j / S * TAU, up = Math.cos(an) * .0068, out = Math.sin(an) * .0034 + .0016 + d; g.p.push(v[0] + ox * (out - up * .5), v[1] + up * .8 - out * .2, v[2] + oz * (out - up * .5)); g.part.push([i / N, j / S, 0, 0]); g.w.push([['spine_03', .82], ['neck_01', .18]]); } }
    for (i = 0; i < N; i++) for (j = 0; j < S; j++){ var q0 = i * (S + 1) + j, q1 = q0 + S + 1; g.tri.push(q0, q0 + 1, q1, q0 + 1, q1 + 1, q1); }
    return skinned(T, L, g, mat, 'crew');
  }
  // a shirt collar: the stand round the neck, and the leaf folded over it, longer toward its two points
  function shirtCollar(T, L, S, hex){
    var G = neckGirth(L, S), y0 = L.y.neck - .010, m = fabric(T, L, 'plain', [hex]), g = { p: [], part: [], w: [], tri: [] }, C = 40, R = 5, i, j;
    bandMesh(T, L, S.suit, { y0: y0 - .006, y1: y0 + .016, tilt: .015, off: .0028, G: G, z: L.neckZ, a0: .02, a1: TAU - .02, w: [['spine_03', .5], ['neck_01', .5]] }, m, 'stand');
    for (i = 0; i <= C; i++){ var u = i / C, a = lerp(.05, TAU - .05, u), f = Math.pow(Math.abs(u * 2 - 1), 5), len = .017 + .017 * f; for (j = 0; j <= R; j++){ var d = j / R, r = G(a) + .0046 + .0045 * Math.sin(Math.min(1, d * 2) * PI / 2) + d * d * .007 * (1 + f), aa = a + (a < PI ? 1 : -1) * f * d * .16; g.p.push(Math.sin(aa) * r, y0 + .017 - .015 * Math.cos(a) + .002 * Math.sin(d * PI) - len * d, L.neckZ + Math.cos(aa) * r); g.part.push([u, d, 0, 0]); g.w.push([['spine_03', .55 + .2 * d], ['neck_01', .45 - .2 * d]]); } }
    for (i = 0; i < C; i++) for (j = 0; j < R; j++){ var q = i * (R + 1) + j, q1 = q + R + 1; g.tri.push(q, q + 1, q1, q + 1, q1 + 1, q1); }
    return skinned(T, L, g, m, 'collar');
  }
  function shade(hex, k){ var n = parseInt(hex.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(function(v){ return ('0' + Math.min(255, Math.round(v * k)).toString(16)).slice(-2); }).join(''); }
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
      var board = new T.CylinderGeometry(.031, .033, .007, 20); rigid(T, L, 'clavicle_' + s, board, g, x, y, z, 0, 0, -k * .32);
      rigid(T, L, 'clavicle_' + s, new T.TorusGeometry(.031, .0042, 8, 24).rotateX(PI / 2), g, x, y - .002, z, 0, 0, -k * .32);
      var fr = []; for (var i = 0; i < 17; i++){ var a = (-.62 + 1.24 * i / 16) * PI / 1.25, c = new T.CylinderGeometry(.0026, .0021, .026, 5); c.translate(Math.cos(a) * .031, -.016, Math.sin(a) * .031); fr.push(c); }
      rigid(T, L, 'clavicle_' + s, merge(T, fr), d, x, y - .003, z, 0, k > 0 ? 0 : PI, k > 0 ? -.32 : .32 * -1 + .0); });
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
  function pauldrons(T, L, cols, plain){
    var steel = fabric(T, L, 'plain', [cols[0]], 2, { env: 1 }), gold = fabric(T, L, 'plain', [cols[1]], 2, { env: 1 });
    ['l', 'r'].forEach(function(s){ var k = s === 'l' ? 1 : -1, J = L.arm[s][0], x = J.x + k * .010, y = J.y + .006, z = J.z, rz = -k * .5;
      var cap = new T.SphereGeometry(.056, 26, 12, 0, TAU, 0, PI * .5); cap.scale(1, .82, 1.08); rigid(T, L, 'clavicle_' + s, cap, steel, x, y, z, 0, 0, rz);
      rigid(T, L, 'clavicle_' + s, new T.TorusGeometry(.0565, .0036, 8, 30).rotateX(PI / 2).scale(1, 1, 1.08), gold, x, y, z, 0, 0, rz);
      [1, 2].forEach(function(n){ var r = .053 - n * .004, b = new T.CylinderGeometry(r, r + .004, .017, 26, 1, true); b.scale(1, 1, 1.06); var dx = Math.sin(-rz) * n * .015, dy = -Math.cos(rz) * n * .015; rigid(T, L, 'clavicle_' + s, b, steel, x + dx * 1, y + dy, z, 0, 0, rz);
        var q = (n * .015 + .0085) / (n * .015); rigid(T, L, 'clavicle_' + s, new T.TorusGeometry(r + .0038, .0018, 6, 28).rotateX(PI / 2).scale(1, 1, 1.06), gold, x + dx * q, y + dy * q, z, 0, 0, rz); });
      if (plain) return; var bt = []; for (var i = 0; i < 6; i++){ var a = i / 6 * TAU, q = new T.BoxGeometry(.011, .013, .009); q.rotateY(-a); q.translate(Math.cos(a) * .024, .048, Math.sin(a) * .024); bt.push(q); } var rg = new T.CylinderGeometry(.027, .023, .012, 20); rg.translate(0, .039, 0); bt.push(rg);
      rigid(T, L, 'clavicle_' + s, merge(T, bt), gold, x, y, z, 0, 0, rz); });
  }
  function merge(T, list){ var p = [], n = []; list.forEach(function(g){ g = g.index ? g.toNonIndexed() : g; var a = g.attributes.position, b = g.attributes.normal; for (var i = 0; i < a.count; i++){ p.push(a.getX(i), a.getY(i), a.getZ(i)); n.push(b.getX(i), b.getY(i), b.getZ(i)); } });
    var o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); o.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3)); return o; }

  function legs(T, L, S, tier, C, boots){
    var suit = S.suit, isLeg = function(i){ return suit.p[i * 3 + 1] < L.y.hip + .035 && suit.part[i][2] < .3 && (!boots || suit.part[i][1] < 1.3); };
    if (tier === 0 && S.chud) shell(T, L, suit, isLeg, function(i){ return .003 + .003 * Math.sin(suit.p[i * 3 + 1] * 60); }, fabric(T, L, 'rags', C.legs), 'rags');
    else if (tier !== 1) shell(T, L, suit, isLeg, function(i){ var t = suit.part[i][1]; return tier === 0 ? .002 : tier === 2 ? .003 + .009 * smooth(.2, .8, t) * (1 - smooth(1.6, 1.95, t)) : tier === 4 ? .002 + .008 * smooth(.05, .4, t) * (1 - smooth(.6, .95, t)) : .002 + .0055 * smooth(1.55, 1.85, t); }, fabric(T, L, 'legs', C.legs, tier ? tier - 2 : 1), 'legs');
  }
  function feet(T, L, S, tier, C){
    if (!S.shoes || tier === 1) return;
    var v = tier - 2;
    S.shoeMesh.forEach(function(o){ o.visible = false; });
    if (tier === 0){ shell(T, L, S.shoes, function(){ return true; }, function(){ return .0008; }, fabric(T, L, 'shoe', C.feet, 0), 'shoe'); return; }
    shell(T, L, S.shoes, function(){ return true; }, function(){ return .0012; }, fabric(T, L, 'shoe', C.feet, v, { env: tier === 5 ? 1 : .8 }), 'shoe');
    if (tier >= 4) ['l', 'r'].forEach(function(s){ tube(T, L, S.both, L.leg[s], tier === 5 ? 1.0 : 1.02, 1.98, 14, 22, function(i){ return S.both.part[i][2] < .2 && (s === 'l') === (S.both.p[i * 3] > 0) && S.both.part[i][1] > .7; },
      function(t){ return .0055 + (1 - smooth(1.02, 1.2, t)) * .007 + (tier === 5 ? .003 : 0) - .004 * smooth(1.4, 1.8, t); }, legWeights(s), fabric(T, L, 'boot', C.feet, v, { env: tier === 5 ? 1 : .8 }), 'boot', function(t, a){ return [0, t, 0, Math.abs(a - PI) < PI ? Math.min(a, TAU - a) : 0]; });
      if (tier === 5){ var K = L.leg[s][1]; rigid(T, L, 'calf_' + s, new T.SphereGeometry(.034, 16, 10).scale(1, 1.05, .8), fabric(T, L, 'plain', [C.feet[0]], 2, { env: 1 }), K.x, K.y + .006, K.z + .034); rigid(T, L, 'calf_' + s, star(T, .018, .009), fabric(T, L, 'plain', [C.feet[1]], 2, { env: 1 }), K.x, K.y + .006, K.z + .060); } });
  }
  function gloves(T, L, S, tier, C){ // Challenger fingerless, Master and up full
    var b = S.body; shell(T, L, b, function(i){ return b.part[i][2] > .8 && b.part[i][0] > (tier === 6 ? 1.25 : 1.7); }, function(i){ return tier === 5 ? .0032 : .0014; }, fabric(T, L, 'glove', C.gloves || ['#17171a', C.top[1]], tier === 2 ? 0 : tier === 5 ? 3 : tier === 6 ? 2 : 1, { env: tier === 5 ? 1 : .7 }), 'glove');
  }
  function back(T, L, S, tier, C){
    var y = L.y;
    if (tier === 0) capeMesh(T, L, S.suit, { y1: y.hip + .03, wide: .125, off: .008, out: .012, folds: 3, top: .075 }, fabric(T, L, 'tail', C.back, 5, { sway: .2 }), 'blanket');
    if (tier === 5){ capeMesh(T, L, S.suit, { y1: y.ankle + .02, wide: .17, off: .020, out: .085, folds: 5, top: .085 }, fabric(T, L, 'tail', C.back, 2, { sway: 1, env: .8 }), 'cape');
      var g = fabric(T, L, 'plain', [C.back[1]], 2, { env: 1 }); [-1, 1].forEach(function(k){ rigid(T, L, 'spine_03', new T.SphereGeometry(.011, 14, 10), g, k * .062, y.neck - .018, L.mid + .032); }); }
    if (tier === 6) capeMesh(T, L, S.suit, { y1: y.ankle - .005, wide: .21, off: .022, out: .16, folds: 6, top: .08, rows: 22 }, fabric(T, L, 'tail', C.back, 3, { sway: 1.5, env: .8 }), 'mantle');
  }
  // a knitted cap: part.x round the head, part.y from the crown down to the turned-up edge
  function dome(T, r, up, zs, drop){ var p = [], n = [], pa = [], ix = [], R = 14, C = 36; for (var i = 0; i <= R; i++){ var d = i / R, a = d * PI * .5, y, q; if (d < .78){ a = d / .78 * PI * .5; y = Math.cos(a) * up; q = Math.sin(a) * r; if (d < .12) y += .004 * (1 - d / .12); } else { y = -(d - .78) / .22 * r * drop; q = r * (1.0 + .10 * Math.sin((d - .78) / .22 * PI)); }
      for (var j = 0; j <= C; j++){ var b = j / C * TAU; p.push(Math.sin(b) * q, y, Math.cos(b) * q * zs); pa.push(j / C, d, 0, 0); } }
    for (i = 0; i < R; i++) for (j = 0; j < C; j++){ var k = i * (C + 1) + j; ix.push(k, k + C + 1, k + 1, k + 1, k + C + 1, k + C + 2); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aPart', new T.BufferAttribute(new Float32Array(pa), 4)); g.setIndex(ix); g.computeVertexNormals(); fixSeam(g, R, C); return g; }
  function hat(T, L, S, tier, C){
    var h = L.head, g, m;
    if (!h) return;
    if (tier === 'knight'){ // an open helmet: a steel bowl with a raised comb, a brow band and cheek plates
      m = fabric(T, L, 'plain', ['#b9c0c9'], 2, { env: 1 }); var tr = fabric(T, L, 'plain', ['#8d95a0'], 2, { env: 1 }), HX = h.top - h.r * .93;
      rigid(T, L, 'head', new T.SphereGeometry(h.r * 1.15, 32, 16, 0, TAU, 0, PI * .5).scale(1, 1.02, h.zs), m, h.x, HX, h.z, -.10); rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.155, h.r * .05, 8, 44).rotateX(PI / 2).scale(1, 2.2, h.zs), tr, h.x, HX, h.z, -.10);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.16, h.r * .045, 8, 30, PI).rotateY(PI / 2).scale(1, 1.02, h.zs), tr, h.x, HX, h.z, -.10);
      [-1, 1].forEach(function(k){ g = new T.CylinderGeometry(h.r * 1.13, h.r * 1.02, h.r * 1.05, 14, 1, true, k > 0 ? PI * .38 : -PI * .62, PI * .24); g.scale(1, 1, h.zs); rigid(T, L, 'head', g, m, h.x, HX - h.r * .5, h.z, 0); }); return; }
    if (tier === 'paleo'){ // a felt field hat with a leather band
      m = fabric(T, L, 'plain', ['#8a7448']); var R = h.r * 1.14, pr = [[0, 1.02], [.35, 1.06], [.62, 1.0], [.80, .80], [.92, .40], [1.0, 0], [1.16, -.05], [1.50, -.06], [1.78, .02], [1.80, .045], [1.50, -.02], [1.0, .03]].map(function(q){ return new T.Vector2(Math.max(.0001, q[0] * R), q[1] * R); });
      g = new T.LatheGeometry(pr, 44); var gp = g.attributes.position; for (var q = 0; q < gp.count; q++){ var gx = gp.getX(q), gy = gp.getY(q), gz = gp.getZ(q), rr = Math.hypot(gx, gz) / R; if (rr > 1.05) gy += (Math.abs(gx) / R - .85) * .16 * R * (rr - 1); if (gy > R * .6) gy -= R * .22 * Math.exp(-Math.pow(gx / R * 4.2, 2)); gp.setXYZ(q, gx, gy, gz * h.zs); } g.computeVertexNormals();
      rigid(T, L, 'head', g, m, h.x, h.top - h.r * .74, h.z, -.12); rigid(T, L, 'head', new T.CylinderGeometry(R * .985, R * 1.01, R * .22, 40, 1, true).scale(1, 1, h.zs), fabric(T, L, 'plain', ['#3f2b1c'], 1), h.x, h.top - h.r * .60, h.z - .001, -.12); return; }
    if (tier === 0){ // a knitted beanie; the ragged set's has holes
      m = fabric(T, L, 'knit', C.hat, S.chud ? 0 : 1); g = dome(T, h.r * 1.10, h.r * 1.22, h.zs * 1.02, .62); rigid(T, L, 'head', g, m, h.x, h.top - h.r * .86, h.z - .003, -.30); }
    if (tier === 2){ // a six-panel cap with a curved bill
      m = fabric(T, L, 'cap', [C.hat[0], C.hat[1]]); var CY = h.top - h.r * .93, crown = new T.SphereGeometry(h.r * 1.14, 36, 16, 0, TAU, 0, PI * .5), cp = crown.attributes.position, ca = new Float32Array(cp.count * 4);
      for (var c2 = 0; c2 < cp.count; c2++){ var kx = cp.getX(c2), ky = cp.getY(c2), kz = cp.getZ(c2), up = ky / (h.r * 1.14); ca[c2 * 4] = Math.atan2(kx, kz) / TAU; ca[c2 * 4 + 1] = up; if (kz > 0) kz *= 1 + .10 * up * (1 - up); cp.setXYZ(c2, kx, ky * 1.03, kz * h.zs); } crown.setAttribute('aPart', new T.BufferAttribute(ca, 4)); crown.computeVertexNormals(); rigid(T, L, 'head', crown, m, h.x, CY, h.z, -.10);
      var bl = { p: [], i: [] }, BR = h.r * 1.13, NA = 22, ND = 7; for (var bi = 0; bi <= ND; bi++) for (var bj = 0; bj <= NA; bj++){ var ba = lerp(-1.02, 1.02, bj / NA), bd = bi / ND, reach = Math.pow(Math.cos(ba * 1.48), .6) || 0, bx = Math.sin(ba) * BR, bz = Math.cos(ba) * BR * h.zs + bd * reach * h.r * 1.12; bl.p.push(bx, -.018 * bd * reach - h.r * .30 * Math.pow(Math.abs(bx) / BR, 2) * (.35 + .65 * bd), bz); }
      for (bi = 0; bi < ND; bi++) for (bj = 0; bj < NA; bj++){ var b0 = bi * (NA + 1) + bj, b1 = b0 + NA + 1; bl.i.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1); }
      [0, -.0022].forEach(function(dy, k){ g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bl.p), 3)); g.setIndex(bl.i); g.computeVertexNormals(); rigid(T, L, 'head', g, fabric(T, L, 'plain', [k ? shade(C.hat[1], .7) : C.hat[1]]), h.x, CY + dy + h.r * .03, h.z, -.02); });
      rigid(T, L, 'head', new T.SphereGeometry(h.r * .075, 10, 8).scale(1, .5, 1), fabric(T, L, 'plain', [C.hat[1]]), h.x, CY + h.r * 1.165, h.z - h.r * .11); }
    if (tier === 4){ // a peaked cap with a gold rook
      m = fabric(T, L, 'plain', [C.hat[0]]); var gold = fabric(T, L, 'plain', [C.hat[1]], 2, { env: 1 });
      rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.52, h.r * 1.13, h.r * .5, 30).scale(1, 1, h.zs), m, h.x, h.top - h.r * .30, h.z - h.r * .05, -.10);
      rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.14, h.r * 1.14, h.r * .32, 30, 1, true).scale(1, 1, h.zs), fabric(T, L, 'plain', [C.hat[2]]), h.x, h.top - h.r * .66, h.z, -.10);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.145, .0018, 6, 34).rotateX(PI / 2).scale(1, 1, h.zs), gold, h.x, h.top - h.r * .80, h.z + .002, -.10);
      rigid(T, L, 'head', new T.TorusGeometry(h.r * 1.52, .0018, 6, 34).rotateX(PI / 2).scale(1, 1, h.zs), gold, h.x, h.top - h.r * .06, h.z - h.r * .08, -.10);
      g = new T.CylinderGeometry(h.r * 1.13, h.r * 1.2, .004, 24, 1, false, -PI * .32, PI * .64); g.scale(1, 1, 1.55); rigid(T, L, 'head', g, fabric(T, L, 'plain', ['#14110f'], 1, { env: 1 }), h.x, h.top - h.r * .84, h.z, .16);
      rigid(T, L, 'head', star(T, h.r * .27, h.r * .13), gold, h.x, h.top - h.r * .46, h.z + h.r * 1.40, -.35); }
    if (tier === 5){ // a circlet with five points
      m = fabric(T, L, 'plain', [C.hat[0]], 2, { env: 1 }); rigid(T, L, 'head', new T.CylinderGeometry(h.r * 1.14, h.r * 1.10, h.r * .2, 34, 1, true).scale(1, 1, h.zs), m, h.x, h.top - h.r * .62, h.z, -.06);
      for (var i = -3; i <= 3; i++){ var a = i * .36, rr = h.r * 1.14; rigid(T, L, 'head', new T.ConeGeometry(h.r * .1, h.r * (i ? .36 : .62), 4), m, h.x + Math.sin(a) * rr, h.top - h.r * (i ? .38 : .27), h.z + Math.cos(a) * rr * h.zs, .1 * Math.cos(a), a); }
      rigid(T, L, 'head', new T.OctahedronGeometry(h.r * .13), fabric(T, L, 'plain', [C.hat[1]], 1, { env: 1.2 }), h.x, h.top - h.r * .6, h.z + h.r * 1.31); }
    if (tier === 6){ // a crown that floats above the head
      m = fabric(T, L, 'plain', [C.hat[0]], 2, { env: 1.2 }); var parts = [new T.CylinderGeometry(h.r * .82, h.r * .74, h.r * .26, 30, 1, true)];
      for (var j = 0; j < 8; j++){ var b = j / 8 * TAU, big = j % 2 === 0, c = new T.ConeGeometry(h.r * .13, h.r * (big ? .62 : .36), 4); c.translate(0, h.r * (big ? .40 : .28), 0); c.rotateX(.14); c.rotateY(b); c.translate(Math.sin(b) * h.r * .80, 0, Math.cos(b) * h.r * .80); parts.push(c); var s = new T.SphereGeometry(h.r * .075, 8, 6); s.translate(Math.sin(b) * h.r * .9, h.r * (big ? .74 : .5), Math.cos(b) * h.r * .9); parts.push(s); }
      var cr = rigid(T, L, 'head', merge(T, parts), m, h.x, h.top + h.r * .20, h.z - .004); if (cr) L.av.lk.crown = { m: cr, p: cr.position.clone(), q: cr.quaternion.clone(), up: new T.Vector3(0, 1, 0).applyMatrix4(new T.Matrix4().extractRotation(L.boneInv.head)).normalize(), s: 1 / L.boneScale.head }; }
  }

  // ---------------------------------------------------------------- small living details
  function puffTexture(T){ var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  function extras(T, L, S, tier, C){
    var lk = L.av.lk, i;
    if (tier === 0 && S.chud && L.head){ // breath in the cold, and two flies
      var tex = puffTexture(T); L.texs.push(tex); lk.puffs = [];
      for (i = 0; i < 3; i++){ var sm = new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xdfeaf2 }); L.mats.push(sm); var sp = new T.Sprite(sm); sp.name = 'look_puff'; L.av.root.add(sp); L.loose.push(sp); lk.puffs.push(sp); }
      lk.flies = []; var fm = new T.MeshBasicMaterial({ color: 0x15120f }); L.mats.push(fm); var fg = new T.SphereGeometry(.0034, 6, 5); L.geos.push(fg);
      for (i = 0; i < 2; i++){ var f = new T.Mesh(fg, fm); f.name = 'look_fly'; L.av.root.add(f); L.loose.push(f); lk.flies.push(f); }
    }
    if (tier === 6){ // a pool of light under feet that don't touch the floor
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

  // ---------------------------------------------------------------- Checkcaru's Hawaiian shirt
  // The owner's rule: Checkcaru always wears an aloha shirt. His model's knit sweater comes off and a short-sleeved camp
  // shirt in smooth rayon goes on, with an open collar, a placket and coconut buttons. The print (hibiscus, plumeria,
  // monstera, palm fronds and pineapples) is drawn here in code into one picture that repeats, so it is the same every time.
  var ALOHA = { ground: '#0f5d8c', size: 1024,
    kinds: { monstera: [5, 175], palm: [4, 175], pineapple: [3, 96], hibiscus: [7, 118], plumeria: [14, 56], bud: [0, 34] } };
  // where each motif sits in the repeating picture (0..1 across and down): big leaves first, flowers on top
  function alohaLayout(seed){
    var s = seed || 11, rnd = function(){ s = (s * 16807) % 2147483647; return s / 2147483647; }, out = [], kinds = ALOHA.kinds, Z = ALOHA.size;
    var gap = function(x, y, r, layer){ for (var i = 0; i < out.length; i++){ var o = out[i]; if (o.layer !== layer) continue; var dx = Math.abs(o.x - x), dy = Math.abs(o.y - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); if (Math.hypot(dx, dy) * Z < (o.r + r) * (layer ? .8 : .55)) return false; } return true; };
    ['monstera', 'palm', 'pineapple', 'hibiscus', 'plumeria', 'bud'].forEach(function(k){
      var n = kinds[k][0], r = kinds[k][1], layer = k === 'monstera' || k === 'palm' ? 0 : 1;
      for (var i = 0, tries = 0; i < n && tries < 4000; tries++){ var x = rnd(), y = rnd(), sc = .85 + rnd() * .3;
        if (!gap(x, y, r * sc, layer)) continue; out.push({ kind: k, x: x, y: y, r: r * sc, rot: rnd() * TAU, tone: rnd() < .5 ? 0 : 1, layer: layer }); i++; } });
    return out;
  }
  function alohaSprites(doc){
    var mk = function(w, h, draw){ var c = doc.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.translate(w / 2, h / 2); draw(x); return c; };
    var monstera = mk(340, 360, function(x){
      x.beginPath(); x.moveTo(0, 150); x.bezierCurveTo(-170, 140, -175, -70, 0, -165); x.bezierCurveTo(175, -70, 170, 140, 0, 150); x.closePath();
      var g = x.createLinearGradient(-120, -120, 120, 140); g.addColorStop(0, '#2fae5f'); g.addColorStop(1, '#14683a'); x.fillStyle = g; x.fill(); x.save(); x.clip();
      x.strokeStyle = '#7ddc96'; x.lineCap = 'round';
      for (var i = 0; i < 6; i++){ var t = -120 + i * 46; [-1, 1].forEach(function(sd){ x.lineWidth = 3; x.beginPath(); x.moveTo(0, t + 20); x.quadraticCurveTo(sd * 60, t, sd * 150, t - 30 + i * 6); x.stroke(); }); }
      x.lineWidth = 6; x.beginPath(); x.moveTo(0, 175); x.quadraticCurveTo(6, 0, 0, -150); x.stroke(); x.restore();
      x.globalCompositeOperation = 'destination-out';
      for (var j = 0; j < 5; j++){ var y = -95 + j * 48; [-1, 1].forEach(function(sd){ x.beginPath(); x.moveTo(sd * 46, y + 18); x.quadraticCurveTo(sd * 110, y - 4 + j * 4, sd * 190, y - 20 + j * 8); x.lineTo(sd * 190, y + 2 + j * 8); x.quadraticCurveTo(sd * 110, y + 16 + j * 4, sd * 50, y + 26); x.closePath(); x.fill(); }); }
      [[-26, -40, 9, 16], [24, 6, 8, 14], [-22, 60, 7, 12], [26, -88, 6, 11]].forEach(function(e){ x.beginPath(); x.ellipse(e[0], e[1], e[2], e[3], .3, 0, TAU); x.fill(); });
      x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#14683a'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 150); x.lineTo(0, 178); x.stroke();
    });
    var palm = mk(340, 360, function(x){
      var pt = function(t){ return [Math.sin(t * 1.4) * 40 - 20, 170 - t * 330]; };
      for (var i = 3; i < 30; i++){ var t = i / 30, p = pt(t), len = 150 * Math.pow(Math.sin(Math.min(1, t * 1.1) * PI), .7) + 16, sw = .35 + t * .55;
        [-1, 1].forEach(function(sd){ var ex = p[0] + sd * len * Math.cos(sw), ey = p[1] + len * Math.sin(sw) * .55 + 18, mx = (p[0] + ex) / 2, my = (p[1] + ey) / 2 - 22;
          var g = x.createLinearGradient(p[0], p[1], ex, ey); g.addColorStop(0, '#17643a'); g.addColorStop(1, i % 2 ? '#38b25e' : '#2c9a4f'); x.fillStyle = g;
          x.beginPath(); x.moveTo(p[0], p[1] - 3.5); x.quadraticCurveTo(mx, my - 6, ex, ey); x.quadraticCurveTo(mx, my + 5, p[0], p[1] + 3.5); x.closePath(); x.fill();
          x.strokeStyle = 'rgba(190,240,170,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(mx, my - .5, ex, ey); x.stroke(); }); }
      x.strokeStyle = '#b9e08a'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); for (var k = 0; k <= 20; k++){ var q = pt(k / 20); x[k ? 'lineTo' : 'moveTo'](q[0], q[1]); } x.stroke();
    });
    var pine = mk(200, 260, function(x){
      for (var i = -4; i <= 4; i++){ var a = i * .2 - PI / 2, l = 92 - Math.abs(i) * 12; x.fillStyle = i % 2 ? '#2e8b3e' : '#3fae4f';
        x.beginPath(); x.moveTo(-8, -50); x.quadraticCurveTo(Math.cos(a) * l * .5 - 10, -50 + Math.sin(a) * l * .55, Math.cos(a) * l, -45 + Math.sin(a) * l); x.quadraticCurveTo(Math.cos(a) * l * .5 + 10, -50 + Math.sin(a) * l * .5, 8, -50); x.fill(); }
      x.save(); x.beginPath(); x.ellipse(0, 35, 56, 76, 0, 0, TAU); x.clip();
      var g = x.createRadialGradient(-14, 18, 6, 0, 35, 84); g.addColorStop(0, '#ffe27a'); g.addColorStop(.55, '#f5b532'); g.addColorStop(1, '#c9771c'); x.fillStyle = g; x.fillRect(-60, -45, 120, 160);
      x.strokeStyle = '#8f5216'; x.lineWidth = 3; for (var d = -160; d < 160; d += 19){ x.beginPath(); x.moveTo(d - 60, -45); x.lineTo(d + 100, 115); x.stroke(); x.beginPath(); x.moveTo(d + 60, -45); x.lineTo(d - 100, 115); x.stroke(); }
      x.fillStyle = '#ffe9a6'; for (var u = -3; u <= 3; u++) for (var v = -3; v <= 5; v++){ x.beginPath(); x.arc(u * 19 + (v % 2 ? 9.5 : 0), 35 + v * 13.5, 2.6, 0, TAU); x.fill(); }
      x.restore(); x.strokeStyle = '#7a4512'; x.lineWidth = 3; x.beginPath(); x.ellipse(0, 35, 56, 76, 0, 0, TAU); x.stroke();
    });
    var hib = function(c0, c1, c2){ return mk(280, 280, function(x){
      for (var k = 0; k < 5; k++){ x.save(); x.rotate(k * TAU / 5);
        x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-46, -18, -78, -70, -56, -108);
        for (var r = 0; r < 6; r++){ var a0 = -56 + r * 18.7, a1 = a0 + 18.7; x.quadraticCurveTo((a0 + a1) / 2, -128 + (r % 2 ? 6 : -4), a1, -108 - Math.sin((r + 1) / 6 * PI) * 12); }
        x.bezierCurveTo(78, -70, 46, -18, 0, 0); x.closePath();
        var g = x.createRadialGradient(0, 0, 4, 0, 0, 125); g.addColorStop(0, c0); g.addColorStop(.26, c0); g.addColorStop(.4, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fill();
        x.strokeStyle = 'rgba(70,0,10,.55)'; x.lineWidth = 2; x.stroke();
        x.strokeStyle = 'rgba(110,0,20,.32)'; x.lineWidth = 1.6; for (var vn = -2; vn <= 2; vn++){ x.beginPath(); x.moveTo(0, -12); x.quadraticCurveTo(vn * 14, -60, vn * 26, -104); x.stroke(); }
        x.fillStyle = 'rgba(40,0,10,.22)'; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-46, -18, -78, -70, -56, -108); x.lineTo(-44, -104); x.bezierCurveTo(-62, -70, -36, -20, 0, 0); x.fill();
        x.restore(); }
      x.save(); x.rotate(-.5); x.strokeStyle = '#fbe6a2'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -92); x.stroke();
      for (var i = 0; i < 7; i++){ var a = i / 7 * TAU; x.fillStyle = i % 2 ? '#ffcc33' : '#ff8a1e'; x.beginPath(); x.arc(Math.cos(a) * 9, -84 + Math.sin(a) * 6, 4.2, 0, TAU); x.fill(); }
      x.fillStyle = '#c4122a'; for (var j = 0; j < 5; j++){ var b = j / 5 * TAU; x.beginPath(); x.arc(Math.cos(b) * 5, -106 + Math.sin(b) * 5, 4, 0, TAU); x.fill(); }
      x.restore(); }); };
    var plum = function(c0){ return mk(170, 170, function(x){
      for (var k = 0; k < 5; k++){ x.save(); x.rotate(k * TAU / 5);
        x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-38, -8, -46, -66, -10, -76); x.bezierCurveTo(18, -80, 26, -34, 0, 0); x.closePath();
        var g = x.createLinearGradient(0, 0, -10, -76); g.addColorStop(0, c0); g.addColorStop(.42, '#fff6d6'); g.addColorStop(1, '#fffdf6'); x.fillStyle = g; x.fill();
        x.strokeStyle = 'rgba(120,95,40,.55)'; x.lineWidth = 1.6; x.stroke(); x.restore(); }
      x.fillStyle = c0; x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill(); }); };
    var bud = mk(80, 80, function(x){ x.fillStyle = '#e5322d'; x.beginPath(); x.ellipse(0, -6, 13, 24, 0, 0, TAU); x.fill(); x.fillStyle = '#1f8a4c'; x.beginPath(); x.moveTo(-14, 6); x.quadraticCurveTo(0, 34, 14, 6); x.quadraticCurveTo(0, 16, -14, 6); x.fill(); x.strokeStyle = 'rgba(70,0,10,.5)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(0, -6, 13, 24, 0, 0, TAU); x.stroke(); });
    return { monstera: [monstera, monstera], palm: [palm, palm], pineapple: [pine, pine], hibiscus: [hib('#7a0618', '#e5262d', '#ff6b4a'), hib('#8a1030', '#ff5a36', '#ffb36b')], plumeria: [plum('#ffcf33'), plum('#ff9fb0')], bud: [bud, bud] };
  }
  // the print: one square picture that repeats seamlessly (each motif is drawn again where it crosses an edge)
  function alohaPrint(T){
    if (alohaTex) return alohaTex;
    var doc = document, Z = ALOHA.size, c = doc.createElement('canvas'); c.width = c.height = Z; var x = c.getContext('2d');
    x.fillStyle = ALOHA.ground; x.fillRect(0, 0, Z, Z);
    var sp = alohaSprites(doc), size = { monstera: 340, palm: 360, pineapple: 260, hibiscus: 280, plumeria: 170, bud: 80 };
    alohaLayout().forEach(function(o){ var img = sp[o.kind][o.tone], k = o.r * 2 / size[o.kind];
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++){ var cx = (o.x + dx) * Z, cy = (o.y + dy) * Z; if (cx < -o.r * 1.3 || cx > Z + o.r * 1.3 || cy < -o.r * 1.3 || cy > Z + o.r * 1.3) continue;
        x.save(); x.translate(cx, cy); x.rotate(o.rot); x.scale(k, k); x.shadowColor = 'rgba(0,20,40,.45)'; x.shadowBlur = 3; x.shadowOffsetX = 2; x.shadowOffsetY = 2; x.drawImage(img, -img.width / 2, -img.height / 2); x.restore(); } });
    alohaTex = new T.CanvasTexture(c); alohaTex.wrapS = alohaTex.wrapT = T.RepeatWrapping; alohaTex.anisotropy = 8;
    return alohaTex;
  }

  // the shirt itself, made on his sweater's shape (which then comes off) so it hangs as loose as the sweater did
  var ALOHA_TRIM = ['#6b4527', '#f3ead2', '#0f5d8c', '#9a6a3e'];
  function alohaShirt(T, L, S, M){
    var cloth = S.knit, y = L.y, H = y.neck - y.hip, vy = function(v){ return y.hip + v * H; }, print = alohaPrint(T), i;
    var G = girth(L, cloth, vy(.5)), C = 0; for (i = 0; i < 48; i++) C += G(i / 48 * TAU) * TAU / 48;
    var N = 4, K = N / C, la = L.arm.l[0].distanceTo(L.arm.l[1]), end = .64, ra = 0, rn = 0, A0 = L.arm.l[0], A1 = L.arm.l[1];
    for (i = 0; i < cloth.w.length; i++){ var pa = cloth.part[i]; if (pa[2] < .6 || pa[0] < .25 || pa[0] > .55 || cloth.p[i * 3] < 0) continue; // how wide his sleeve is
      var t = clamp(pa[0], 0, 1), d = Math.hypot(cloth.p[i * 3] - lerp(A0.x, A1.x, t), cloth.p[i * 3 + 1] - lerp(A0.y, A1.y, t), cloth.p[i * 3 + 2] - lerp(A0.z, A1.z, t)); ra += d; rn++; }
    ra = rn ? ra / rn + .006 : .04;
    var Ns = Math.max(1, Math.round(TAU * ra * K)), mk = function(v){ var m = fabric(T, L, 'aloha', ALOHA_TRIM, v, { print: print, env: .7 }); m.lookU.uC.value[5].set(N, K, Ns); m.lookU.uC.value[4].set(la * K, 0, end); return m; };
    var m = mk(0), body4 = function(p){ return [p[0], p[1], p[2], 0]; }, yb = 1e9;
    for (i = 0; i < cloth.w.length; i++) if (cloth.part[i][2] < .3) yb = Math.min(yb, cloth.p[i * 3 + 1]); // the sweater's bottom edge
    shell(T, L, cloth, function(i){ return cloth.part[i][0] < .45; }, function(){ return .0022; }, m, 'aloha', body4);
    var src = join(cloth, S.body);
    ['l', 'r'].forEach(function(s){ tube(T, L, src, L.arm[s], .06, end, 14, 28, function(i){ return src.part[i][2] > .35 && (s === 'l') === (src.p[i * 3] > 0) && src.part[i][0] < .9; },
      function(t){ return .0045 + .0075 * smooth(.15, .6, t); }, armWeights(s), m, 'sleeve', function(t, a){ return [t, a / TAU, 1, 1]; }); });
    bandMesh(T, L, cloth, { y0: vy(.92), y1: vy(.995), tilt: .014, off: .005, G: neckGirth(L, S), z: L.neckZ, a0: 1.15, a1: TAU - 1.15, lean: .024, rows: 4, w: [['spine_03', .6], ['neck_01', .4]] }, mk(1), 'collar');
    // worn out, not tucked in: the shirt goes on a little below the sweater's edge, over the top of the trousers
    var hm = mk(2); hm.lookU.uC.value[4].y = yb - .036; m.lookU.uC.value[4].y = yb - .036;
    skirt(T, L, cloth, { y0: yb + .014, y1: yb - .036, a0: 0, a1: TAU, off: .004, flare: .006, back: .014, rows: 5, cols: 72 }, hm, 'alohahem');
    M.knit.forEach(function(o){ o.visible = false; });
    // the trousers' waistband and seat sit under the shirt: take them off there so they never show through it
    M.suit.forEach(function(o){ var g = o.geometry, ix = g.index, R = restOf(T, L, o), keep = [], top = yb - .022, hi = function(k){ return R[k * 3 + 1] > top; };
      for (var t = 0; t < ix.count; t += 3){ var q0 = ix.getX(t), q1 = ix.getX(t + 1), q2 = ix.getX(t + 2); if (!(hi(q0) && hi(q1) && hi(q2))) keep.push(q0, q1, q2); }
      var g2 = new T.BufferGeometry(); for (var k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setIndex(keep); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; o.geometry = g2; });
  }

  // ---------------------------------------------------------------- the person: build, face, skin, eyes, hair
  function landmarks(T, L, M){
    var e = { l: [0, 0, 0, 0], r: [0, 0, 0, 0] }, x0 = 1e9, x1 = -1e9, i, R;
    M.eyes.forEach(function(o){ R = restOf(T, L, o); for (i = 0; i < R.length; i += 3){ var s = e[R[i] > 0 ? 'l' : 'r']; s[0] += R[i]; s[1] += R[i + 1]; s[2] += R[i + 2]; s[3]++; x0 = Math.min(x0, R[i]); x1 = Math.max(x1, R[i]); } });
    if (!e.l[3] || !e.r[3]) return null;
    var F = { ew: x1 - x0 }; ['l', 'r'].forEach(function(s){ F[s] = [e[s][0] / e[s][3], e[s][1] / e[s][3], e[s][2] / e[s][3]]; });
    F.ey = (F.l[1] + F.r[1]) / 2; F.ez = (F.l[2] + F.r[2]) / 2;
    var ly = 0, lz = 0, n = 0; M.lips.forEach(function(o){ R = restOf(T, L, o); for (i = 0; i < R.length; i += 3){ ly += R[i + 1]; lz += R[i + 2]; n++; } });
    F.ly = n ? ly / n : F.ey - F.ew * .68; F.lz = n ? lz / n : F.ez + .01; F.d = F.ey - F.ly;
    F.nz = -1e9; M.body.forEach(function(o){ R = restOf(T, L, o); for (i = 0; i < R.length; i += 3) if (Math.abs(R[i]) < F.d * .2 && R[i + 1] > F.ly + F.d * .15 && R[i + 1] < F.ey && R[i + 2] > F.nz){ F.nz = R[i + 2]; F.ny = R[i + 1]; } });
    return F;
  }
  // how a point of the head moves for these face settings (each -2 .. 2)
  function faceShift(F, f, kind, x, y, z, out){
    var d = F.d, dx = 0, dy = 0, dz = 0, w, ax = Math.abs(x), sg = x < 0 ? -1 : 1, front = smooth(-1.0, -.1, (z - F.ez) / d);
    if (kind === 'brow'){ var lift = f.brow || 0; dy += d * (.035 * lift + .05 * lift * (.5 - ax / F.ew) * 1.6); }
    if (kind !== 'eye' && kind !== 'lash'){
      if (f.jaw){ w = smooth(.55, -.35, (y - F.ly) / d) * smooth(-2.1, -.6, (y - F.ly) / d) * smooth(-2.2, -.6, (z - F.ez) / d); dx += x * .075 * f.jaw * w; }
      if (f.chin){ w = smooth(-.12, -.62, (y - F.ly) / d) * smooth(-1.7, -.9, (y - F.ly) / d) * front * smooth(.75, .2, ax / d); dy -= d * .085 * f.chin * w; dz += d * .06 * f.chin * w; }
      if (f.cheeks){ var qx = (ax - d * .74) / d, qy = (y - F.ly - d * .32) / d; w = Math.exp(-(qx * qx + qy * qy * .8) / .30) * front; dx += sg * d * .055 * f.cheeks * w; dz += d * .022 * f.cheeks * w; }
      if (f.nose && F.nz > -1){ var nx = x / d, ny = (y - F.ny) / d, k = Math.exp(-(nx * nx) / .055 - ny * ny / (ny > 0 ? .16 : .035)) * smooth(-.65, -.2, (z - F.nz) / d); dz += d * (f.nose > 0 ? .085 : .045) * f.nose * k; dx += x * (f.nose > 0 ? .16 : .10) * f.nose * k; dy -= d * .03 * f.nose * k; }
      if (f.lips){ var lx = x / d, ly = (y - F.ly) / d; w = Math.exp(-(lx * lx) / .22 - ly * ly / .05) * front; dy += (y - F.ly) * .20 * f.lips * w; dx += x * .05 * f.lips * w; dz += d * .028 * f.lips * w; }
    }
    if (f.eyes){ ['l', 'r'].forEach(function(s){ var e = F[s], rx = x - e[0], ry = y - e[1], rz = z - e[2], rr = Math.hypot(rx, ry) / d; if ((s === 'l') !== (x > 0)) return; var k = (kind === 'eye' ? 1 : smooth(.66, .36, rr) * smooth(-1.3, -.6, rz / d) * smooth(.14, .34, ax / d)) * .07 * f.eyes; dx += rx * k; dy += ry * k; dz += kind === 'eye' ? rz * k * .4 : 0; }); }
    out[0] = dx; out[1] = dy; out[2] = dz;
  }
  function smoothN(R, ix){ // smooth normals of a shape whose points may be doubled along seams
    var n = R.length / 3, id = new Uint32Array(n), map = {}, c = 0, A = [], i, k; for (i = 0; i < n; i++){ k = Math.round(R[i * 3] * 9000) + ',' + Math.round(R[i * 3 + 1] * 9000) + ',' + Math.round(R[i * 3 + 2] * 9000); if (map[k] === undefined) map[k] = c++; id[i] = map[k]; }
    A = new Float32Array(c * 3); for (i = 0; i < ix.count; i += 3){ var a = ix.getX(i) * 3, b = ix.getX(i + 1) * 3, d = ix.getX(i + 2) * 3, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], wx = R[d] - R[a], wy = R[d + 1] - R[a + 1], wz = R[d + 2] - R[a + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; [a, b, d].forEach(function(q){ var m = id[q / 3] * 3; A[m] += nx; A[m + 1] += ny; A[m + 2] += nz; }); }
    var N = new Float32Array(n * 3); for (i = 0; i < n; i++){ var m2 = id[i] * 3, l = Math.hypot(A[m2], A[m2 + 1], A[m2 + 2]) || 1; N[i * 3] = A[m2] / l; N[i * 3 + 1] = A[m2 + 1] / l; N[i * 3 + 2] = A[m2 + 2] / l; } return N; }
  // body builds: how far each part of the body is pushed out from its bones
  var BUILD = { slim: { trunk: -.0035, belly: -.004, arm: -.0028, leg: -.004, shoulder: -.003 }, athletic: { trunk: .002, belly: -.002, arm: .0045, leg: .003, shoulder: .007 }, heavy: { trunk: .009, belly: .021, arm: .006, leg: .008, shoulder: .005, face: .8 }, mighty: { trunk: .011, belly: .004, arm: .010, leg: .008, shoulder: .013, face: .3 } };
  function sculpt(T, L, M, F, spec){
    var f = Object.assign({}, spec.face || {}), B = BUILD[spec.build], has = Object.keys(f).some(function(k){ return f[k]; });
    if (B && B.face){ f.cheeks = (f.cheeks || 0) + B.face; f.jaw = (f.jaw || 0) + B.face * .8; has = true; }
    if (!has && !B) return;
    var v = new T.Vector3(), o3 = new T.Vector3(), cx = new T.Vector3(), cy = new T.Vector3(), cz = new T.Vector3(), out = [0, 0, 0], neckY = L.y.neck;
    var run = function(list, kind){ list.forEach(function(o){
      var R = restOf(T, L, o), g = o.geometry, pos = g.attributes.position, n = pos.count, NP = null, fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform', src = null, m3 = new T.Matrix3(), INV = {}, R0 = R.slice();
      if (B && (kind === 'body' || kind === 'suit')) src = outward(T, L, o);
      for (var i = 0; i < n; i++){
        var x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]; out[0] = out[1] = out[2] = 0;
        if (F && has && y > neckY - .005) faceShift(F, f, kind, x, y, z, out);
        if (src && y < neckY + .02){ var q = src[i], fade = smooth(neckY + .02, neckY - .03, y); out[0] += q[0] * fade; out[1] += q[1] * fade; out[2] += q[2] * fade; }
        if (Math.abs(out[0]) + Math.abs(out[1]) + Math.abs(out[2]) < 1e-6) continue;
        if (!NP){ NP = new Float32Array(n * 3); for (var j = 0; j < n; j++){ NP[j * 3] = pos.getX(j); NP[j * 3 + 1] = pos.getY(j); NP[j * 3 + 2] = pos.getZ(j); }
          v.fromBufferAttribute(pos, 0); if (Math.abs(v.x - NP[0]) > 1e-4) for (j = 0; j < n; j++){ v.fromBufferAttribute(pos, j); NP[j * 3] = v.x; NP[j * 3 + 1] = v.y; NP[j * 3 + 2] = v.z; } }
        // the move is worked out in the rest pose; turn it back into the file's own coordinates
        var at = function(ax, ay, az, t){ t.set(NP[i * 3] + ax, NP[i * 3 + 1] + ay, NP[i * 3 + 2] + az); o[fn](i, t); t.applyMatrix4(o.matrixWorld).applyMatrix4(L.inv); return t; };
        at(0, 0, 0, o3); at(1, 0, 0, cx).sub(o3); at(0, 1, 0, cy).sub(o3); at(0, 0, 1, cz).sub(o3);
        m3.set(cx.x, cy.x, cz.x, cx.y, cy.y, cz.y, cx.z, cy.z, cz.z); var inv = INV[i] = m3.clone().invert(); v.set(out[0], out[1], out[2]).applyMatrix3(inv);
        NP[i * 3] += v.x; NP[i * 3 + 1] += v.y; NP[i * 3 + 2] += v.z; R[i * 3] = x + out[0]; R[i * 3 + 1] = y + out[1]; R[i * 3 + 2] = z + out[2];
      }
      if (NP){ // the light has to follow the new shape: turn each normal by as much as the surface turned
        var N0 = smoothN(R0, g.index), N1 = smoothN(R, g.index), on = g.attributes.normal, NN = new Float32Array(n * 3);
        for (i = 0; i < n; i++){ v.fromBufferAttribute(on, i); if (Math.abs(v.x) > 1.01) v.divideScalar(127); var iq = INV[i]; if (iq){ o3.set(N1[i * 3] - N0[i * 3], N1[i * 3 + 1] - N0[i * 3 + 1], N1[i * 3 + 2] - N0[i * 3 + 2]).applyMatrix3(iq).multiplyScalar(.7 / Math.cbrt(Math.abs(iq.determinant()) || 1)); v.normalize().add(o3); } v.normalize(); NN[i * 3] = v.x; NN[i * 3 + 1] = v.y; NN[i * 3 + 2] = v.z; }
        var g2 = new T.BufferGeometry(); for (var k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setAttribute('position', new T.BufferAttribute(NP, 3)); g2.setAttribute('normal', new T.BufferAttribute(NN, 3)); g2.setIndex(g.index); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; o.geometry = g2; L.geos.push(g2); }
    }); };
    run(M.body, 'body'); run(M.brows, 'brow'); run(M.lash, 'lash'); run(M.eyes, 'eye'); if (B) run(M.suit, 'suit');
    function outward(T, L, o){ // per vertex: straight out from the nearest limb, as far as this build goes there
      var R = restOf(T, L, o), sk = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, bones = o.skeleton.bones, res = [], H = L.y.neck - L.y.hip;
      for (var i = 0; i < R.length / 3; i++){ var x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2], arm = 0, hand = 0; ['getX', 'getY', 'getZ', 'getW'].forEach(function(q){ var w = sw[q](i), b = w > 0 && bones[sk[q](i)]; if (!b) return; if (/^(upperarm|lowerarm)/.test(b.name)) arm += w; if (/^(hand|index|middle|ring|pinky|thumb)/.test(b.name)) hand += w; });
        var s = x >= 0 ? 'l' : 'r', c, amt, t; if (hand > .5){ res.push([0, 0, 0]); continue; }
        if (arm > .5){ t = clamp(along(L.arm[s], x, y, z), 0, 1.98); c = pt(L.arm[s], t); amt = B.arm * (1 - smooth(1.5, 1.95, t)) * (1 + .4 * Math.sin(clamp(t, 0, 1) * PI)); }
        else if (y < L.y.hip - .02){ t = clamp(along(L.leg[s], x, y, z), 0, 1.98); c = pt(L.leg[s], t); amt = B.leg * (1 - smooth(1.4, 1.95, t)); if ((x - c[0]) * (s === 'l' ? 1 : -1) < 0) amt *= .45; }
        else { var v = (y - L.y.hip) / H; c = [0, y, L.arm.l[0].z]; amt = lerp(B.leg, lerp(B.belly * (z > c[2] ? 1.25 : .6), B.trunk, smooth(.3, .6, v)), smooth(-.05, .1, v)) + B.shoulder * smooth(.7, .92, v) * smooth(.04, .1, Math.abs(x)); }
        var ux = x - c[0], uy = arm > .5 ? y - c[1] : 0, uz = z - c[2], l = Math.hypot(ux, uy, uz) || 1; res.push([ux / l * amt, uy / l * amt, uz / l * amt]); }
      return res; }
    function pt(J, t){ var k = clamp(Math.floor(t), 0, J.length - 2), f = t - k; return [lerp(J[k].x, J[k + 1].x, f), lerp(J[k].y, J[k + 1].y, f), lerp(J[k].z, J[k + 1].z, f)]; }
  }
  // the average skin colour of a model's picture (linear light), so a tone can replace it and keep pores, lips and shadows
  function meanSkin(map){
    try { var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, 32, 32); var d = x.getImageData(0, 0, 32, 32).data, s = [0, 0, 0], n = 0;
      for (var i = 0; i < d.length; i += 4){ if (d[i] < 120 || d[i] - d[i + 2] < 12) continue; for (var k = 0; k < 3; k++) s[k] += Math.pow(d[i + k] / 255, 2.2); n++; }
      if (n > 40) return s.map(function(v){ return v / n; }); } catch (e) {}
    return [.80, .52, .38];
  }
  // tint the skin, the scalp (short hair) and the shadow of a beard; colour the irises and the brows
  function person(T, L, M, F, spec, A){
    var tone = spec.tone && A && A.TONES && spec.tone !== A.TONES[0].id ? A.toneHex(spec.tone) : '', hc = L.hairHex, scalp = /^(buzz|mohawk)$/.test(spec.hair) ? 1 : 2, C = L.cap || { y: 0, z: 0, r: 1, yr: 1, zr: 1 }, st = { stubble: .75, full: .5, goatee: .35, moustache: .15 }[spec.beard] || 0;
    var patch = function(o, key, uniforms, head, code){
      var was = o.material, m = o.material = was.clone(), before = was.onBeforeCompile, k0 = was.customProgramCacheKey ? was.customProgramCacheKey() : ''; m.envMapIntensity = was.envMapIntensity; L.mats.push(m);
      var R = restOf(T, L, o); var g2 = new T.BufferGeometry(), g = o.geometry; for (var k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setAttribute('aRest', new T.BufferAttribute(R.slice(), 3)); g2.setIndex(g.index); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; o.geometry = g2; L.geos.push(g2);
      m.onBeforeCompile = function(sh, r){ if (before) before.call(m, sh, r); for (var u in uniforms) sh.uniforms[u] = uniforms[u];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = aRest;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\n' + head + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n' + code); };
      m.customProgramCacheKey = function(){ return 'person:' + key + '|' + k0; };
    };
    if (F && (tone || scalp || st)){
      var mean = meanSkin((M.body[0].material || {}).map), U = { uTone: { value: hex3(T, tone || '#ffffff') }, uMean: { value: new T.Vector3(mean[0], mean[1], mean[2]) }, uOn: { value: tone ? 1 : 0 }, uHairC: { value: hex3(T, hc) }, uScalp: { value: scalp }, uStub: { value: st }, uFace: { value: new T.Vector4(F.ey, F.ez, F.ew, F.ly) }, uCapO: { value: new T.Vector3(0, C.y, C.z) }, uCapR: { value: new T.Vector3(C.r, C.yr, C.zr) } };
      M.skin.forEach(function(o){ patch(o, 'skin', U, 'uniform vec3 uTone, uMean, uHairC; uniform float uOn, uScalp, uStub; uniform vec4 uFace; uniform vec3 uCapO, uCapR;',
        ' { vec3 rel = diffuseColor.rgb / uMean; vec3 t = lin(uTone); t *= mix(1.45, .84, smoothstep(.02, .22, dot(t, vec3(.33)))); float dk = 1. - smoothstep(.05, .45, dot(t, vec3(.33))); diffuseColor.rgb = mix(diffuseColor.rgb, t * pow(max(rel, vec3(.02)), vec3(mix(.8, .66, dk), mix(.8, .62, dk), mix(.8, .6, dk))), uOn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), uOn * (.06 + .12 * dk));' +
        ' vec3 q = normalize((vRest - uCapO) / uCapR); float lo = q.z > .1 ? mix(.12, .55, smoothstep(.1, .72, q.z)) - .05 * smoothstep(.45, .85, abs(q.x)) * (1. - smoothstep(.3, .9, q.z)) : q.z > -.25 ? mix(-.06, .12, smoothstep(-.25, .1, q.z)) : mix(-.52, -.06, smoothstep(-.55, -.25, q.z)); float up = q.y - lo + .05 * (vn(vRest.xy * 700. + vRest.z * 500.) - .5); float sc = uScalp > 1.5 ? smoothstep(.02, .12, up) : smoothstep(-.02, .10, up); float dots = uScalp > 1.5 ? 1.08 : .55 + .45 * vn(vRest.xy * 2600. + vRest.z * 1700.); diffuseColor.rgb = mix(diffuseColor.rgb, lin(uHairC) * (uScalp > 1.5 ? .5 : .8) + .003, min(1., sc * dots * .92));' +
        ' float d = uFace.x - uFace.w; vec2 u = vec2(abs(vRest.x), vRest.y - uFace.w) / d; float zone = smoothstep(-.02, -.16, u.y - 1.05 * smoothstep(.55, 1.25, u.x)) * smoothstep(-1.25, -.75, u.y); zone = max(zone, smoothstep(.10, .17, u.y) * smoothstep(.42, .30, u.y) * smoothstep(.62, .45, u.x)); zone *= smoothstep(-1.55, -.9, (vRest.z - uFace.y) / d); zone *= 1. - smoothstep(1., .8, length(vec2(u.x / .50, (u.y + .02) / .15))); diffuseColor.rgb = mix(diffuseColor.rgb, lin(uHairC) * .7, zone * uStub * (.25 + .6 * vn(vRest.xy * 2300. + vRest.z * 900.)) * .62); }'); });
    }
    if (spec.iris && A && A.IRISES){ var ir = A.IRISES.filter(function(i){ return i.id === spec.iris; })[0]; if (ir && ir.hex) M.eyes.forEach(function(o){ patch(o, 'iris', { uIris: { value: hex3(T, ir.hex) } }, 'uniform vec3 uIris;', ' { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)); float k = 1. - smoothstep(.10, .34, l); diffuseColor.rgb = mix(diffuseColor.rgb, lin(uIris) * clamp(l / .022, 0., 1.5), k); }'); }); }
    if (spec.hairColor || spec.hair) M.brows.forEach(function(o){ patch(o, 'brow', { uHairC: { value: hex3(T, hc) } }, 'uniform vec3 uHairC;', ' diffuseColor.rgb = lin(uHairC) * .55 + .002;'); });
  }
  var NOISE = '\nvec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }\nfloat h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }\n';

  // the hair each body has until its player picks another
  var NATURAL = { chud_m: ['spiky', '#1c1815'], chud_nb: ['spiky', '#1c1815'], chud_f: ['ponytail', '#5a3a26'], normie_m: ['short', '#4a3626'], normie_nb: ['short', '#4a3626'], normie_f: ['ponytail', '#7a4a2c'] };
  function hairOf(spec, name){ var nat = NATURAL[name] || NATURAL.normie_m; return { style: spec.hair && spec.hair !== 'natural' ? spec.hair : nat[0], hex: spec.hairColor || nat[1] }; }
  // ---- hair: grown here, lock by lock, on the player's own skull. A lock starts at a root on the scalp, runs the way its
  // style is combed, bends under its weight, lies on the head or the shoulders, and thins out to a point. No files.
  // Directions and roots are in skull units: x to the side (the player's left is +), y up, z to the front, 1 at the scalp.
  //   n locks, w half width, len(x, y, z) in head radii, dir(x, y, z, out) the way it is combed, rise how far it lifts off
  //   the scalp, g how much it hangs, hug how closely it lies, line the hairline (lower = more scalp), wob loose ends
  var side = function(x){ return x < 0 ? -1 : 1; };
  // parted hair: over the side in front, straight down the back
  var fall = function(k, x, y, z, o){ var b = smooth(.25, -.35, z); o[0] = lerp(k, x * .35, b); o[1] = -.25 - .5 * b; o[2] = lerp(-.45, -1, b); };
  var STYLES = {
    short: { n: 430, w: .0062, S: 5, rise: .20, g: .20, hug: .55, wob: .30, len: function(x, y, z){ return lerp(.42, .92, smooth(.1, .75, y)) * (z > .55 ? .8 : 1); }, dir: function(x, y, z, o){ o[0] = x * .35 + .42; o[1] = y < .35 ? -.9 : z > .45 ? .02 : -.1; o[2] = y < .35 ? (z > 0 ? .3 : -.2) : .95 - .4 * Math.abs(x); } },
    messy: { n: 420, w: .0070, S: 6, rise: .42, g: .30, hug: .22, wob: .75, len: function(x, y, z){ return lerp(.62, 1.15, smooth(0, .7, y)); }, dir: function(x, y, z, o){ o[0] = x * .7 + .30; o[1] = y < .3 ? -.7 : .05; o[2] = z * .4 + .45 - (y < .3 ? .6 : 0); } },
    crop: { n: 460, w: .0052, S: 4, rise: .10, g: .10, hug: .8, wob: .14, len: function(x, y, z){ return lerp(.26, .62, smooth(.35, .8, y)); }, dir: function(x, y, z, o){ o[0] = x * .3; o[1] = y > .45 ? -.1 : -1; o[2] = y > .45 ? 1 : z * .2; } },
    swept: { n: 420, w: .0070, S: 7, rise: .34, g: .16, hug: .62, wob: .12, part: -.46, len: function(x, y, z){ return y < .35 ? .66 : lerp(.8, 1.3, smooth(.3, .8, y)); }, dir: function(x, y, z, o){ var k = x > -.46 ? 1 : -.7; if (y < .35){ o[0] = x * .2; o[1] = -.7; o[2] = -.8; return; } o[0] = k; o[1] = z > .6 && k > 0 ? .45 : -.1; o[2] = -.95 + (z > .5 ? .35 : 0); } },
    spiky: { n: 380, w: .0060, S: 5, rise: 1.15, g: -.03, hug: 0, wob: .24, len: function(x, y, z){ return y < .3 ? .34 : lerp(.36, .86, smooth(.3, .75, y)); }, dir: function(x, y, z, o){ if (y < .3){ o[0] = 0; o[1] = -1; o[2] = -.5; return; } o[0] = x * .3; o[1] = .35; o[2] = z > .3 ? .5 : -.25; }, flat: .3 },
    curly: { n: 420, w: .0058, S: 9, rise: .75, g: .14, hug: .06, wob: .5, curl: .85, len: function(x, y, z){ return lerp(.62, 1.05, smooth(0, .7, y)); }, dir: function(x, y, z, o){ o[0] = x; o[1] = .1; o[2] = z; } },
    mohawk: { n: 230, w: .0058, S: 6, rise: 2.0, g: -.02, hug: 0, wob: .16, band: .24, len: function(x, y, z){ return lerp(.4, .98, smooth(-.4, .6, y)) * (z > .7 ? .72 : 1); }, dir: function(x, y, z, o){ o[0] = 0; o[1] = .5; o[2] = -.85; } },
    ponytail: { n: 330, w: .0066, S: 8, rise: .12, g: 0, hug: .92, wob: .06, tie: [0, .42, -1.06], len: function(){ return 1; }, dir: null },
    bun: { n: 330, w: .0066, S: 8, rise: .12, g: 0, hug: .92, wob: .06, tie: [0, .86, -.62], len: function(){ return 1; }, dir: null },
    bob: { n: 330, w: .0088, S: 9, rise: .16, g: .8, hug: .30, wob: .08, part: -.20, hang: 1, len: function(){ return 2.7; }, end: .038, tuck: 1, dir: function(x, y, z, o){ fall(x > -.20 ? 1 : -1, x, y, z, o); } },
    long: { n: 360, w: .0090, S: 13, rise: .16, g: .8, hug: .30, wob: .10, part: -.10, hang: 1, len: function(){ return 4.7; }, end: -.11, dir: function(x, y, z, o){ fall(x > -.10 ? 1 : -1, x, y, z, o); } }
  };
  // where hair grows: from the forehead down past the temples, round the ears and to the nape
  function hairline(x, y, z){ var ax = Math.abs(x), low = z > .1 ? lerp(.12, .55, smooth(.1, .72, z)) - .05 * smooth(.45, .85, ax) * smooth(.9, .3, z) : z > -.25 ? lerp(-.06, .12, smooth(-.25, .1, z)) : lerp(-.52, -.06, smooth(-.55, -.25, z)); return y - low; }
  function hair(T, L, S, M, F, spec, name, cut){
    var H = L.hair, C = L.cap, st = STYLES[H.style], i, j, k; if (H.style === 'buzz'){ M.hair.forEach(function(o){ o.visible = false; }); return; }
    if (!C || !st) return;
    // the skull as distances from its middle, by direction, so that no lock goes through it
    var NU = 40, NV = 24, SK = new Float32Array(NU * (NV + 1)), bp = S.body, cy = C.y, cz = C.z, seed = 11;
    var rnd = function(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, at = function(u, v){ return SK[((u % NU) + NU) % NU + NU * clamp(v, 0, NV)]; };
    for (i = 0; i < bp.w.length; i++){ var bx = bp.p[i * 3], by = bp.p[i * 3 + 1] - cy, bz = bp.p[i * 3 + 2] - cz; if (by < -C.yr * .95 || Math.abs(bx) > C.r * .99) continue; var bl = Math.hypot(bx, by, bz) || 1, bu = Math.round((Math.atan2(bx, bz) / TAU + 1) * NU) % NU, bv = Math.round(Math.acos(clamp(by / bl, -1, 1)) / PI * NV); for (j = -1; j <= 1; j++) for (k = -1; k <= 1; k++){ var kk = (bu + j + NU) % NU + NU * clamp(bv + k, 0, NV); if (bl > SK[kk]) SK[kk] = bl; } }
    for (i = 0; i < SK.length; i++) if (!SK[i]) SK[i] = C.r;
    var skull = function(x, y, z){ var l = Math.hypot(x, y, z) || 1, u = (Math.atan2(x, z) / TAU + 1) * NU, v = Math.acos(clamp(y / l, -1, 1)) / PI * NV, u0 = Math.floor(u), v0 = Math.floor(v), a = u - u0, b = v - v0; return lerp(lerp(at(u0, v0), at(u0 + 1, v0), a), lerp(at(u0, v0 + 1), at(u0 + 1, v0 + 1), a), b); };
    // the neck and shoulders, for hair long enough to reach them
    var yN = L.y.neck, rings = [], ringY = function(q){ return yN + .055 - q * .022; }; if (st.hang || st.tie){ var nk = neckGirth(L, S); for (i = 0; i < 9; i++) rings.push(ringY(i) > yN + .012 ? { g: nk, z: L.neckZ, o: .006 } : { g: girth(L, S.suit || S.body, ringY(i), .016), z: L.mid, o: .016 }); }
    var clear = function(p, way){ // push a point off the shoulders; long hair slides to the front or the back of them, never down the arm
      if (!rings.length || p[1] > ringY(0)) return; if (way && p[1] < yN + .03){ p[0] *= .94; p[2] += way * .0045; } var q = clamp((ringY(0) - p[1]) / .022, 0, 7.99), a = Math.floor(q), f = q - a, A = rings[a], B = rings[a + 1], z0 = lerp(A.z, B.z, f), dx = p[0], dz = p[2] - z0, an = Math.atan2(dx, dz), r = lerp(A.g(an) + A.o, B.g(an) + B.o, f), l = Math.hypot(dx, dz) || 1e-4; if (l < r){ p[0] = dx / l * r; p[2] = z0 + dz / l * r; } };
    var g = { p: [], n: [], part: [], w: [], tri: [], tan: [] }, o3 = [0, 0, 0], R = C.r;
    var wOf = function(y){ var dn = smooth(yN + .035, yN - .05, y); return dn > .01 ? [['head', 1 - dn], ['spine_03', dn]] : [['head', 1]]; };
    // one lock along points P (each with its outward direction): a shallow curved strip, wide in the middle, thin at the end
    var TA = st.hang ? .78 : .45, strip = function(P, N, w0, tone, flat){
      if (cut && P.every(function(q){ return q[0] * cut.x + q[1] * cut.y + q[2] * cut.z > cut.w + w0; })) return; // all under the hat
      var n = P.length, b0 = g.p.length / 3, a, c; for (a = 0; a < n; a++){ var t = a / (n - 1), p = P[a], q = P[Math.min(n - 1, a + 1)], r = P[Math.max(0, a - 1)], tx = q[0] - r[0], ty = q[1] - r[1], tz = q[2] - r[2], tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        var m = N[a], sx = ty * m[2] - tz * m[1], sy = tz * m[0] - tx * m[2], sz = tx * m[1] - ty * m[0], sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl; var ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx; if (ux * m[0] + uy * m[1] + uz * m[2] < 0){ ux = -ux; uy = -uy; uz = -uz; }
        var w = w0 * (flat ? Math.min(1, .15 + t * 7) : Math.min(1, .7 + t * 1.6)) * (t > TA ? Math.pow(Math.max(.04, 1 - (t - TA) / (1 - TA)), .62) : 1), wt = wOf(p[1]);
        for (c = -1; c <= 1; c++){ var lift = c ? -.34 * w : .10 * w; g.p.push(p[0] + sx * w * c + ux * lift, p[1] + sy * w * c + uy * lift, p[2] + sz * w * c + uz * lift); var nx = ux + sx * c * .5, ny = uy + sy * c * .5, nz = uz + sz * c * .5, nl = Math.hypot(nx, ny, nz); g.n.push(nx / nl, ny / nl, nz / nl); g.tan.push(tx, ty, tz); g.part.push([c * .5 + .5, t, tone, w0 * 60]); g.w.push(wt); }
        if (a) for (c = 0; c < 2; c++){ var e = b0 + (a - 1) * 3 + c; g.tri.push(e, e + 1, e + 3, e + 1, e + 4, e + 3); } } };
    var tie = st.tie, tp = tie && (function(){ var l = Math.hypot(tie[0], tie[1], tie[2]), u = [tie[0] / l, tie[1] / l, tie[2] / l], r = skull(u[0], u[1], u[2]) + .004; return [u[0] * r, u[1] * r + cy, u[2] * r + cz]; })();
    var made = 0, tries = 0, total = 2600, GA = PI * (3 - Math.sqrt(5)), pick = [];
    for (i = 0; i < total; i++){ var yy = 1 - 2 * (i + .5) / total, rr = Math.sqrt(1 - yy * yy), th = i * GA, X = Math.cos(th) * rr, Z = Math.sin(th) * rr, hl = hairline(X, yy, Z); if (hl < 0) continue; if (st.band && Math.abs(X) > st.band) continue; pick.push([X, yy, Z, hl]); }
    var few = L.light ? .68 : 1, fat = L.light ? 1.24 : 1, step = Math.max(1, pick.length / (st.n * few)); // phones: fewer, wider locks
    for (var q = 0; q < pick.length; q += step){ var u0 = pick[Math.floor(q)], x = u0[0] + (rnd() - .5) * .06, y = u0[1] + (rnd() - .5) * .06, z = u0[2] + (rnd() - .5) * .06, edge = smooth(0, .16, u0[3]), l0 = Math.hypot(x, y, z); x /= l0; y /= l0; z /= l0;
      var P = [], N = [], SG = st.S, layer = rnd(), len, s0 = skull(x, y, z), p = [x * (s0 - .001), y * (s0 - .001) + cy, z * (s0 - .001) + cz], d = [0, 0, 0], tone = rnd();
      if (tie){ // combed back to the tie: straight over the skull
        for (j = 0; j <= SG; j++){ var t0 = j / SG, qx = lerp(p[0], tp[0], t0), qy = lerp(p[1], tp[1], t0) - cy, qz = lerp(p[2], tp[2], t0) - cz, ql = Math.hypot(qx, qy, qz) || 1, qr = skull(qx, qy, qz) + .0012 + .0035 * layer * Math.sin(Math.min(1, t0 * 1.3) * PI) + .002 * edge; P.push([qx / ql * qr, qy / ql * qr + cy, qz / ql * qr + cz]); N.push([qx / ql, qy / ql, qz / ql]); }
        strip(P, N, st.w * fat * (.8 + .4 * rnd()), tone, true); continue; }
      st.dir(x + (rnd() - .5) * (st.hang ? .16 : .34), y, z, o3); var dn = o3[0] * x + o3[1] * y + o3[2] * z; d = [o3[0] - x * dn, o3[1] - y * dn, o3[2] - z * dn]; var dl = Math.hypot(d[0], d[1], d[2]) || 1, rise = st.rise * (.75 + .5 * layer) * lerp(.55, 1, edge);
      if (st.hang) rise *= 1 + .9 * smooth(.30, .02, Math.abs(x - st.part)) * smooth(.1, .5, y) * smooth(-.4, .1, z);
      var wa = (rnd() - .5) * st.wob * 1.6, wb = (rnd() - .5) * st.wob; d = [d[0] / dl + x * rise + (-z) * wa * .5 + wb * .3, d[1] / dl + y * rise + wb, d[2] / dl + z * rise + x * wa * .5]; dl = Math.hypot(d[0], d[1], d[2]); d = [d[0] / dl, d[1] / dl, d[2] / dl];
      len = st.len(x, y, z) * R * (.82 + .36 * rnd()) * lerp(.7, 1, edge); var h = len / SG, spin = rnd() * TAU, end = st.end === undefined ? -9 : yN + st.end + (rnd() - .5) * .022 + (st.tuck ? (z < -.2 ? -.004 : 0) : z > -.1 ? .042 : 0);
      for (j = 0; j <= SG; j++){ var t = j / SG, vx = p[0], vy = p[1] - cy, vz = p[2] - cz, vl = Math.hypot(vx, vy, vz) || 1; N.push([vx / vl, vy / vl * (p[1] < cy - C.yr * .4 ? .2 : 1), vz / vl]); P.push([p[0], p[1], p[2]]); if (p[1] < end || j === SG) break;
        d[1] -= st.g * (st.hang ? .34 + .5 * t : .6 * t); if (st.hang && p[1] < cy + C.yr * .25){ var wide = smooth(1.02, 1.3, Math.hypot(vx / R, vz / C.zr)) * .22 + .05; d[0] = d[0] * .5 - vx / vl * wide; d[2] = d[2] * .5 - vz / vl * wide; } if (st.tuck && p[1] < end + .03){ d[0] -= vx / vl * .30; d[2] -= vz / vl * .30; }
        if (st.curl){ spin += 1.15; var cu = st.curl; d[0] += Math.cos(spin) * cu * .8 - 0; d[1] += Math.sin(spin * 1.1) * cu * .7; d[2] += Math.sin(spin) * cu * .8; }
        dl = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= dl; d[1] /= dl; d[2] /= dl; p = [p[0] + d[0] * h, p[1] + d[1] * h, p[2] + d[2] * h];
        vx = p[0]; vy = p[1] - cy; vz = p[2] - cz; vl = Math.hypot(vx, vy, vz) || 1; if (vy > -C.yr * .9){ var mn = skull(vx, vy, vz) + .0016 + .0052 * layer * Math.min(1, t * 3); if (vy < 0) mn = Math.min(mn, Math.max(R * 1.04, skull(vx, vy, vz))) + (st.hang ? .004 : 0); var to = vl < mn ? mn : lerp(vl, mn, vy > 0 || !st.hang ? st.hug * (1 - .4 * t) : 0); p = [vx / vl * to, vy / vl * to + cy, vz / vl * to + cz]; }
        clear(p, st.hang ? (z > -.1 ? 1 : -1) : 0); }
      if (P.length > 2) strip(P, N, st.w * fat * (.78 + .44 * rnd()) * lerp(.62, 1, edge), tone); }
    if (tie){ // what is tied: a tail that hangs, or a wound bun, and the band round it
      var out = [0, 0, 0], ol; out = [tp[0], tp[1] - cy, tp[2] - cz]; ol = Math.hypot(out[0], out[1], out[2]); out = out.map(function(v){ return v / ol; });
      if (H.style === 'ponytail') for (i = 0; i < 46; i++){ var a0 = i / 46 * TAU * 5.3, r0 = .0085 * Math.sqrt((i + .5) / 46), pp = [tp[0] + Math.cos(a0) * r0, tp[1] + Math.sin(a0) * r0, tp[2] + .002], dd = [Math.cos(a0) * .22, .30 + Math.sin(a0) * .2, -1], PP = [], NN = [], LN = R * (2.7 + .7 * rnd()) / 11, ph = rnd() * 6;
        for (j = 0; j <= 11; j++){ PP.push(pp.slice()); var mm = [Math.cos(a0), Math.max(.1, dd[1]) * .3 + .1, Math.sin(a0) - .55], ml = Math.hypot(mm[0], mm[1], mm[2]); NN.push(mm.map(function(v){ return v / ml; })); var tt = j / 11; dd[1] -= .42; dd[0] = dd[0] * .8 + Math.cos(a0) * (tt < .45 ? .05 : -.03) + .02 * Math.sin(ph + j); dd[2] = dd[2] * .8 + (tt > .5 ? .02 : 0); var q1 = Math.hypot(dd[0], dd[1], dd[2]); pp = [pp[0] + dd[0] / q1 * LN, pp[1] + dd[1] / q1 * LN, pp[2] + dd[2] / q1 * LN]; if (pp[1] < ringY(0)) clear(pp); }
        strip(PP, NN, .0072 * (.8 + .4 * rnd()), rnd()); }
      else { var br = R * .40, bc = [tp[0] + out[0] * br * .72, tp[1] + out[1] * br * .72, tp[2] + out[2] * br * .72], e1 = [1, 0, 0], e2 = [0, out[2], -out[1]]; for (i = 0; i < 26; i++){ var lat = lerp(-1.25, 1.3, (i + .5) / 26), aa = i * 2.4, PB = [], NB = []; for (j = 0; j <= 8; j++){ var ang = aa + j * .34, la = lat + .16 * Math.sin(j * .5 + i), cl = Math.cos(la), sl2 = Math.sin(la), nv = [0, 1, 2].map(function(c){ return (e1[c] * Math.cos(ang) + e2[c] * Math.sin(ang)) * cl + out[c] * sl2; }); NB.push(nv); PB.push([bc[0] + nv[0] * br, bc[1] + nv[1] * br, bc[2] + nv[2] * br]); } strip(PB, NB, .0078, rnd(), true); } }
      var bandG = new T.TorusGeometry(H.style === 'bun' ? R * .27 : .0098, .0034, 8, 18); var bq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(out[0], out[1], out[2])); bandG.applyQuaternion(bq); if (!cut || H.style === 'ponytail') rigid(T, L, 'head', bandG, fabric(T, L, 'plain', ['#1b1b1f']), tp[0] + out[0] * .004, tp[1] + out[1] * .004, tp[2] + out[2] * .004); }
    var mesh = skinned(T, L, g, locks(T, L, H.hex, cut, !!st.hang), 'hair'); mesh.geometry.setAttribute('aTan', new T.BufferAttribute(new Float32Array(g.tan), 3)); mesh.name = 'look_hair';
    S.hairP = g.p; M.hair.forEach(function(o){ o.visible = false; });
  }
  // the hair's own shine: each lock takes the light along its length (two bands, one tinted), is darker at the roots and
  // inside, and is made of fine strands that differ a little
  // Hair that hangs shows its inner side round the face; hair that lies on the skull doesn't, so there only its outside is drawn.
  function locks(T, L, hex, cut, hang){
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, side: hang ? T.DoubleSide : T.FrontSide, shadowSide: T.DoubleSide }); m.envMapIntensity = .3; m.name = 'Look.hair'; m.userData.ownEnv = '0.40';
    var U = { uHairC: { value: hex3(T, hex) }, uCut: { value: cut || new T.Vector4(0, 1, 0, 99) }, uLag: L.lag, uLagK: L.lagK, uHeadC: L.headC };
    m.onBeforeCompile = function(sh){ for (var k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPart; attribute vec3 aTan; varying vec4 vPart; varying vec3 vRest, vTan; uniform vec3 uLag, uHeadC; uniform float uLagK;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vPart = aPart; vRest = position; transformed += uLag * uLagK * pow(clamp((distance(position, uHeadC) - .092) / .1, 0., 1.), 1.3);')
        .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vTan = aTan;\n#ifdef USE_SKINNING\n vTan = (skinMatrix * vec4(aTan, 0.)).xyz;\n#endif\n vTan = normalMatrix * vTan;');
      var LP = T.ShaderChunk.lights_physical_pars_fragment;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPart; varying vec3 vRest, vTan; uniform vec3 uHairC; uniform vec4 uCut; float hStrand, hDeep;\n' + NOISE)
        .replace('#include <lights_physical_pars_fragment>', LP.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',
          'vec3 hT = normalize(vTan), hH = normalize(directLight.direction + geometryViewDir); float th = dot(hT, hH) + (hStrand - .5) * .14; float s1 = pow(max(0., 1. - (th - .10) * (th - .10)), 90.), s2 = pow(max(0., 1. - (th + .16) * (th + .16)), 26.); float wrap = saturate((dot(geometryNormal, directLight.direction) + .35) / 1.35);\n reflectedLight.directSpecular += directLight.color * wrap * hDeep * (vec3(.045) * s1 + material.diffuseColor * .30 * s2);\n irradiance = directLight.color * wrap * wrap;'))
        .replace('#include <color_fragment>', '#include <color_fragment>\n if (dot(vRest, uCut.xyz) > uCut.w) discard; float sx = vPart.x * vPart.w * 14. + vPart.z * 91.; hStrand = vn(vec2(sx, vPart.y * 2.6 + vPart.z * 7.)) * .6 + vn(vec2(sx * 2.7, vPart.y * 5.)) * .4; float ed = abs(vPart.x - .5) * 2.; hDeep = mix(.55, 1., smoothstep(.0, .45, vPart.y)) * mix(1., .74, ed * ed); vec3 hb = lin(uHairC); diffuseColor.rgb = hb * (.52 + .5 * hStrand) * (.90 + .2 * vPart.z) * hDeep;'); };
    m.customProgramCacheKey = function(){ return 'locks'; }; L.mats.push(m); return m;
  }
  function beard(T, L, S, F, spec){
    if (!spec.beard || !/^(moustache|goatee|full)$/.test(spec.beard)) return;
    var b = S.body, d = F.d, mask = new Float32Array(b.w.length), i, u, v, z, kind = spec.beard;
    for (i = 0; i < mask.length; i++){ u = Math.abs(b.p[i * 3]) / d; v = (b.p[i * 3 + 1] - F.ly) / d; z = (b.p[i * 3 + 2] - F.ez) / d; if (v > 1.3 || v < -1.6 || z < -1.9){ mask[i] = 0; continue; }
      var mo = smooth(.08, .17, v + .10 * u) * smooth(.44, .28, v + .22 * u) * smooth(.70, .42, u) * smooth(-.4, -.1, z), hole = 1 - smooth(1.15, .9, Math.hypot(u / .46, (v + .01) / .17));
      var full = smooth(.0, -.18, v - .9 * smooth(.6, 1.1, u)) * smooth(-1.12, -.80, v) * smooth(-1.5, -1.1, z - .5 * smooth(-.4, -.9, v)) * smooth(1.24, 1.04, u), go = smooth(-.14, -.26, v) * smooth(-1.05, -.78, v) * smooth(.50, .30, u) * smooth(-.6, -.2, z), side = 0;
      mask[i] = Math.min(kind === 'moustache' ? mo : kind === 'goatee' ? Math.max(go, mo, side) : Math.max(full, mo), hole); }
    shell(T, L, b, function(i){ return mask[i] > .02; }, function(i){ return .0006 + (kind === 'full' ? .0052 : .0036) * mask[i]; }, fabric(T, L, 'beard', [L.hairHex]), 'beard', function(p, i){ return [0, 0, 0, mask[i]]; });
  }

  // ---------------------------------------------------------------- putting a look on
  function dress(T, av, model, spec, A){ clothe(T, av, model, spec, A); if (av.looks && av.looks.group){ onePart(T, av.looks, av.lk); frontOnly(T, av.looks); } }
  // buttons, plates, buckles and stars: those that look the same become one mesh, each point tied to the bone its part sat on, so
  // a Legend's armour costs a few draws and not thirty
  function onePart(T, L, lk){
    var by = new Map(), own = lk && lk.crown && lk.crown.m, boneOf = new Map(), v = new T.Vector3(), N = new T.Matrix3(), M = new T.Matrix4(); for (var b in L.bones) boneOf.set(L.bones[b], b);
    L.parts.forEach(function(o){ var m = o.material; if (o === own || lk && lk.orbit && lk.orbit.indexOf(o) >= 0 || m.name !== 'Look.plain' || m.transparent || !boneOf.has(o.parent) || o.children.length) return;
      var U = m.lookU, c = U.uC.value[0], id = [c.x, c.y, c.z, U.uVar.value, U.uSway.value, m.userData.ownEnv, m.side].join(); if (!by.has(id)) by.set(id, []); by.get(id).push(o); });
    by.forEach(function(list){ if (list.length < 2) return; var g = { p: [], n: [], part: [], w: [], tri: [] };
      list.forEach(function(o){ var bone = boneOf.get(o.parent), geo = o.geometry, p = geo.attributes.position, n = geo.attributes.normal, a = geo.attributes.aPart, at = g.p.length / 3, i, w = [[bone, 1]];
        o.updateMatrix(); M.copy(L.boneInv[bone]).invert().multiply(o.matrix); N.getNormalMatrix(M);
        for (i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).applyMatrix4(M); g.p.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); g.n.push(v.x, v.y, v.z); g.part.push(a ? [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)] : [0, 0, 0, 0]); g.w.push(w); }
        if (geo.index) for (i = 0; i < geo.index.count; i++) g.tri.push(at + geo.index.getX(i)); else for (i = 0; i < p.count; i++) g.tri.push(at + i);
        o.parent.remove(o); L.parts.splice(L.parts.indexOf(o), 1); });
      skinned(T, L, g, list[0].material, 'parts'); });
  }
  function clothe(T, av, model, spec, A){
    var bones = av.bones, need = ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_r', 'calf_r', 'foot_r'];
    if (typeof document === 'undefined' || !need.every(function(n){ return bones[n]; })) return;
    var L = av.looks = { av: av, mats: [], geos: [], texs: [], parts: [], loose: [], bones: bones, rest: {}, time: { value: 0 }, lag: av.lag || { value: new T.Vector3() }, lagK: { value: av.lagK || 0 }, headC: { value: new T.Vector3() }, legPts: { value: [0, 0, 0, 0, 0, 0].map(function(){ return new T.Vector3(); }) }, hipM: { value: new T.Matrix3() }, identity: new T.Matrix4() };
    av.lk = {};
    av.root.updateMatrixWorld(true);
    L.inv = new T.Matrix4().copy(av.root.matrixWorld).invert();
    // the skeleton again, measured from the avatar's own space at rest: every garment is made in that space
    var names = Object.keys(bones), list = names.map(function(n){ return bones[n]; }); L.boneIndex = {}; L.boneInv = {}; L.boneScale = {};
    var invs = list.map(function(b, i){ var m = new T.Matrix4().multiplyMatrices(L.inv, b.matrixWorld), v = new T.Vector3().setFromMatrixScale(m); L.boneIndex[names[i]] = i; L.boneScale[names[i]] = v.x; m.invert(); L.boneInv[names[i]] = m; return m; });
    L.skeleton = new T.Skeleton(list, invs); L.group = new T.Group(); L.group.name = 'looks'; av.root.add(L.group);
    var J = function(n){ return new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld).applyMatrix4(L.inv); };
    L.headC.value.copy(J('head')); L.headC.value.y += .062;
    L.arm = {}; L.leg = {}; ['l', 'r'].forEach(function(s){ L.arm[s] = [J('upperarm_' + s), J('lowerarm_' + s), J('hand_' + s)]; if (bones['middle_01_' + s]) L.arm[s].push(J('middle_01_' + s)); L.leg[s] = [J('thigh_' + s), J('calf_' + s), J('foot_' + s)]; });
    { var A0 = L.arm.l[0], A1 = L.arm.l[1], ax = A1.x - A0.x, ay = A1.y - A0.y, al = Math.hypot(ax, ay) || 1; L.armU = { value: new T.Vector4(A0.x, A0.y, ax / al, ay / al) }; }
    L.y = { hip: J('pelvis').y, neck: J('neck_01').y, knee: L.leg.l[1].y, ankle: L.leg.l[2].y };
    var M = { body: [], skin: [], lips: [], suit: [], shoes: [], hair: [], eyes: [], brows: [], lash: [] };
    model.traverse(function(o){ if (!o.isSkinnedMesh || !o.material) return; var n = (o.material.name || '') + ' ' + o.name;
      if (/fingernail/i.test(n)){ M.nails = o; M.skin.push(o); return; } if (/eyelash/i.test(n)){ M.lash.push(o); return; } if (/lips/i.test(n)) M.lips.push(o); if (/eyebrow/i.test(n)) M.brows.push(o); else if (/high.?poly/i.test(n)) M.eyes.push(o); else if (/lips|ears|body/i.test(n) || /^base/i.test(o.name)) { M.body.push(o); M.skin.push(o); }
      else if (/shoes/i.test(n)) M.shoes.push(o); else if (/hair|short0|ponytail/i.test(n)) M.hair.push(o); else if (/casualsuit|pants|shirt|worksuit|elegantsuit/i.test(n)) M.suit.push(o); else if (/sweater/i.test(n)) (M.knit = M.knit || []).push(o); });
    if (!M.body.length) return;
    // the middle of the trunk, front to back
    L.mid = L.arm.l[0].z;
    var plain = !!A && /^(chud|normie)_/.test(av.name || ''), F = plain ? landmarks(T, L, M) : null;
    L.light = av.light; L.hair = plain ? hairOf(spec, av.name) : null; L.hairHex = L.hair ? L.hair.hex : '#3b2a1e';
    if (plain) sculpt(T, L, M, F, spec);
    if (plain) M.eyes.forEach(function(o){ o.material = o.material.clone(); o.material.userData.ownEnv = '0.450'; L.mats.push(o.material); }); // the room's light must not wash the iris out
    var S = { body: harvest(T, L, M.nails ? M.body.concat(M.nails) : M.body), suit: M.suit.length ? harvest(T, L, M.suit) : null, shoes: M.shoes.length ? harvest(T, L, M.shoes) : null, shoeMesh: M.shoes };
    if (spec.skin === 'checkcaru' && M.knit) S.knit = harvest(T, L, M.knit); // his sweater: measured, then swapped for an aloha shirt
    var torso = S.knit || S.suit;
    if (torso){ var z0 = 1e9, z1 = -1e9, yy = lerp(L.y.hip, L.y.neck, .55), hw = 0; for (var i = 0; i < torso.w.length; i++) if (Math.abs(torso.p[i * 3 + 1] - yy) < .03 && torso.part[i][2] < .3){ z0 = Math.min(z0, torso.p[i * 3 + 2]); z1 = Math.max(z1, torso.p[i * 3 + 2]); hw = Math.max(hw, Math.abs(torso.p[i * 3])); } if (z1 > z0){ L.mid = (z0 + z1) / 2; L.front = z1; L.back = z0; L.half = hw; } }
    L.body = { value: new T.Vector4(L.y.hip, L.y.neck, L.mid, L.half || .1) };
    skullBox(T, L, S);
    if (F){
      var W0 = spec.skin ? { hat: spec.skin } : A.wearOf(spec), capped = !(spec.gear && spec.gear.head) && [0, 2, 4, 'knight', 'paleo'].indexOf(W0.hat) >= 0, tilt = W0.hat === 0 ? -.30 : W0.hat === 2 ? -.10 : W0.hat === 'paleo' ? -.12 : -.10, cy = L.cap ? L.cap.top - L.cap.r * (W0.hat === 4 ? .84 : W0.hat === 2 || W0.hat === 'knight' ? .93 : W0.hat === 'paleo' ? .74 : .98) : 0;
      var cut = capped && L.cap ? new T.Vector4(0, Math.cos(tilt), Math.sin(tilt), Math.cos(tilt) * cy + Math.sin(tilt) * L.cap.z + .004) : null;
      person(T, L, M, F, spec, A);
      try { hair(T, L, S, M, F, spec, av.name, cut); } catch (e) { if (typeof console !== 'undefined') console.warn('hair', e); }
      beard(T, L, S, F, spec);
      headBox(L, S, capped);
    }
    if (S.knit) alohaShirt(T, L, S, M);
    if (A && A.wearOf && S.suit && F){
      var W = A.wearOf(spec), Cz = function(t){ return A.lookColors(t, spec.color); }, isChud = /^chud/.test(av.name || '');
      S.dye = spec.dye || ''; S.both = join(S.suit, S.body); S.tops = S.suit;
      S.chud = isChud; L.noBack = !!(spec.gear && spec.gear.back);
      if (spec.skin){
        outfit(T, L, S, spec.skin); M.suit.forEach(function(o){ o.visible = false; }); if (/astro|knight|racer/.test(spec.skin) && M.nails) M.nails.visible = false;
        if (!(spec.gear && spec.gear.head)) hat(T, L, S, spec.skin); return;
      }
      if (isChud){ // the Chud's own model: its shirt and trousers go dingy, with sackcloth rags over the top
        M.suit.forEach(function(o){ o.material = o.material.clone(); o.material.color.set(/pants/i.test(o.material.name) ? '#a89a80' : '#93836a'); L.mats.push(o.material); });
        top(T, L, S, 0, Cz(0));
      } else {
        top(T, L, S, W.top, Cz(W.top));
        if (W.legs !== 1) legs(T, L, S, W.legs, Cz(W.legs), W.feet >= 4);
        // the Normie's own shirt and jeans come off where something else is worn (the shirt stays under an open jacket)
        strip(T, L, S, M.suit, false, W.legs === 1, W.feet >= 4);
        if (W.feet !== 1) feet(T, L, S, W.feet, Cz(W.feet));
        if (W.top > 1 && W.top !== 3 && spec.gloves !== false){ gloves(T, L, S, W.top, Cz(W.top)); if (W.top > 2 && M.nails) M.nails.visible = false; }
      }
      var g = spec.gear || {};
      if (W.back >= 0 && !g.back) back(T, L, S, W.back, Cz(W.back));
      if (W.hat >= 0 && !g.head) hat(T, L, S, W.hat, Cz(W.hat));
      extras(T, L, S, W.top, Cz(W.top));
    }
  }
  function strip(T, L, S, meshes, keepTop, keepLegs, boots){
    if (keepTop && keepLegs && !boots) return;
    var v = { y: 0 };
    meshes.forEach(function(o){
      var g = o.geometry, ix = g.index, keep = [], R = restOf(T, L, o), ok = new Uint8Array(g.attributes.position.count);
      for (var i = 0; i < ok.length; i++){ v.y = R[i * 3 + 1]; var isTop = v.y > L.y.hip + .004;
        ok[i] = isTop ? (keepTop ? 1 : 0) : keepLegs && !(boots && v.y < L.y.knee - .06) ? 1 : 0; }
      for (var t = 0; t < ix.count; t += 3){ var a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (ok[a] && ok[b] && ok[c]) keep.push(a, b, c); }
      if (!keep.length){ o.visible = false; return; }
      var g2 = new T.BufferGeometry(); for (var k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setIndex(keep); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; o.geometry = g2;
    });
  }
  var join = function(a, b){ return { p: a.p.concat(b.p), n: null, w: a.w.concat(b.w), part: a.part.concat(b.part), tri: [] }; };
  function skullBox(T, L, S){ // the bare head: middle, width, depth, top
    var x0 = 1e9, x1 = -1e9, top = -1e9, z0 = 1e9, z1 = -1e9, b = S.body, i, q, yN = L.y.neck;
    for (i = 0; i < b.w.length; i++){ q = i * 3; if (b.p[q + 1] > yN + .085){ if (Math.abs(b.p[q]) < .06){ x0 = Math.min(x0, b.p[q]); x1 = Math.max(x1, b.p[q]); } z0 = Math.min(z0, b.p[q + 2]); z1 = Math.max(z1, b.p[q + 2]); top = Math.max(top, b.p[q + 1]); } }
    if (top < 0) return; var y = top - (z1 - z0) * .42; L.cap = { x: 0, top: top, r: (x1 - x0) / 2, z: (z0 + z1) / 2, zr: (z1 - z0) / 2, y: y, yr: top - y, z0: z0, z1: z1 };
  }
  function headBox(L, S, capped){ // what a hat has to fit: the head under a cap, the hair under a crown
    var C = L.cap; if (!C) return; var top = C.top, r = C.r * 1.02, z0 = C.z0, z1 = C.z1, h = S.hairP;
    if (!capped && h) for (var i = 0; i < h.length; i += 3) if (h[i + 1] > C.y){ top = Math.max(top, h[i + 1]); r = Math.max(r, Math.abs(h[i]) * .97); z1 = Math.max(z1, h[i + 2] - .004); if (h[i + 1] > C.y + C.yr * .3) z0 = Math.min(z0, h[i + 2] + .002); }
    L.head = { x: 0, z: (z0 + z1) / 2, top: top, r: r, z0: z0, z1: z1, zs: (z1 - z0) / 2 / r };
  }

  // ---------------------------------------------------------------- motion
  // The way a player stands. Each changes the resting pose avatar3d.js makes (base) before it is used, so emotes blend
  // out of it. Arms: [swing forward, out from the side, elbow, twist]; L is the character's right.
  var IDLES = {
    shiver: function(b, t){ var s = Math.sin(t * 19) * .5 + Math.sin(t * 27) * .5, q = smooth(.55, .9, Math.sin(t * .55)), k = .022 * (.55 + q); b.L = [.81 + s * k, -.50, 1.75, 1.7]; b.R = [.71 - s * k, -.46, 1.35, 1.53]; b.fist = .5; b.sx = .30 + s * k; b.sz = Math.sin(t * 23) * k * .6; b.nx = -.10 + s * k; b.ny = .5 * Math.sin(t * .8) * smooth(-.2, .5, Math.sin(t * .43)); b.lL = [-.10, .26 + s * k * 1.6, .06]; b.lR = [-.06, .24 - s * k * 1.6, -.06]; b.bob = -.012 + s * .0012; b.hy = .04 * Math.sin(t * .7); },
    // standing easy: the weight on one leg, a slow breath, now and then a look to the side
    easy: function(b, t){ var q = Math.sin(t * 1.5), w = Math.sin(t * .33); b.L = [-.10 + .02 * w, .12, -.70 + .03 * q]; b.R = [-.04 - .02 * w, .15, -.55 + .03 * q]; b.sx = .012 * q - .01; b.sz = .02 + .012 * w; b.nz = -.02; b.ny = .16 * Math.sin(t * .41) * smooth(-.1, .5, Math.sin(t * .23)); b.nx = .012 * q; b.lL = [0, .02, .075]; b.lR = [-.10, .19, -.05, .18]; b.hy = .04 + .02 * w; b.bob = .0015 * q; },
    slouch: function(b, t){ var q = Math.sin(t * 1.6), w = Math.sin(t * .4); b.L = [-.20, .20, -.10, .10]; b.R = [-.06, .14, -.55]; b.sx = .05 + .012 * q; b.lL = [.02, .03, .07]; b.lR = [-.17, .30, -.02, .28]; b.sz = .04 + .01 * w; b.nz = -.05 + .03 * w; b.nx = .02; b.ny = .1 * Math.sin(t * .45); b.hy = .07; b.bob = .0015 * q; },
    bounce: function(b, t){ var q = Math.abs(Math.sin(t * 3.1)); b.bob = q * .012 - .004; b.lL = [-.12 * (1 - q), .22 * (1 - q), -.01]; b.lR = [-.12 * (1 - q), .22 * (1 - q), .01]; b.L = [.38 + .1 * Math.sin(t * 3.1), .5, 1.5, .16]; b.R = [.36 - .1 * Math.sin(t * 3.1), .5, 1.5, .16]; b.fist = .9; b.sy = .07 * Math.sin(t * 1.55); b.nz = .07 * Math.sin(t * 1.55); b.nx = .02; },
    crossed: function(b, t){ var q = .012 * Math.sin(t * 1.7); b.L = [.39 + q, .17, 1.30, 1.21]; b.R = [.41 + q, .18, 1.10, 1.23]; b.fist = .18; b.sx = -.05 + q; b.nx = .05 + .02 * Math.sin(t * 1.1); b.nz = .06; b.lL = [0, .02, 0]; b.lR = [-.08, .12, .05]; b.sz = -.02; },
    parade: function(b, t){ b.L = [-.62, .34, .26, 1.6]; b.R = [-.60, .42, .5, 1.68]; b.sx = -.09 + .012 * Math.sin(t * 1.5); b.nx = .02; b.ny = .22 * Math.sin(t * .42); b.lL = [0, 0, 0]; b.lR = [0, 0, 0]; },
    hips: function(b, t){ b.L = [-.18, 1.06, 1.55, 1.2]; b.R = [-.18, 1.06, 1.55, 1.2]; b.fist = .75; b.sx = -.09 + .014 * Math.sin(t * 1.4); b.nx = .01; b.ny = .14 * Math.sin(t * .4); b.lL = [0, .02, -.06]; b.lR = [0, .02, .06]; },
    float: function(b, t){ var q = Math.sin(t * 1.15); b.bob = 0; b.L = [.02, .82 + .06 * q, .02, .2]; b.R = [.02, .82 + .06 * q, .02, .2]; b.sx = -.08; b.nx = .06; b.lL = [-.16, .34 + .05 * q, -.02]; b.lR = [.06, .14 - .04 * q, .02]; b.ny = .10 * Math.sin(t * .5); b.toes = .7; },
    think: function(b, t){ b.L = [.40, .12, .76, 1.32]; b.R = [.35, .0, 2.73, .56]; b.fist = .55; b.nx = .10; b.nz = .08 + .03 * Math.sin(t * .9); b.lR = [-.08, .14, .02]; }
  };
  function base(av, b, time){ var id = av.idle; if (id && IDLES[id]) IDLES[id](b, time); }
  var _v = null;
  // where the legs and the hips are now, in the avatar's own space
  var _m, _LEGS = ['thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
  function legsNow(av, L){ var T = av.T, B = L.bones; if (!L.skirts && !L.caped) return; if (!_m) _m = [new T.Matrix4(), new T.Matrix4(), new T.Vector3()];
    av.root.updateMatrixWorld(true); _m[0].copy(av.root.matrixWorld).invert();
    _LEGS.forEach(function(n, i){ L.legPts.value[i].setFromMatrixPosition(B[n].matrixWorld).applyMatrix4(_m[0]); });
    _m[1].multiplyMatrices(_m[0], B.pelvis.matrixWorld).multiply(L.boneInv.pelvis); L.hipM.value.setFromMatrix4(_m[1]); }
  function tick(av, time, ring){
    var L = av.looks, k = av.lk; if (!L) return; L.time.value = time; legsNow(av, L);
    if (av.idle === 'float' && av.model && !ring) av.model.position.y += .026 + .010 * Math.sin(time * 1.15); // off the floor, whatever the pose
    if (k.puffs){ var h = L.bones.head; if (!_v) _v = new av.T.Vector3(); av.root.updateMatrixWorld(true); _v.setFromMatrixPosition(h.matrixWorld); av.root.worldToLocal(_v);
      k.puffs.forEach(function(s, i){ var c = ((time * .42 + i * .16) % 1.6), on = c < 1 ? c : 1; s.position.set(_v.x + .012 + i * .006, _v.y + .012 + on * .035 + i * .008, _v.z + .085 + on * .11); var z = .03 + on * .085; s.scale.set(z, z, z); s.material.opacity = c < 1 ? .5 * Math.sin(on * PI) * (1 - i * .15) : 0; });
      k.flies.forEach(function(f, i){ var a = time * (3.1 + i * .9) + i * 2; f.position.set(_v.x + Math.sin(a) * (.09 + .02 * Math.sin(a * .7)), _v.y + .10 + .03 * Math.sin(a * 1.9 + i), _v.z + Math.cos(a * 1.1) * .08); }); }
    if (k.crown){ var bob = Math.sin(time * 1.4) * .006 * k.crown.s; k.crown.m.position.copy(k.crown.p).addScaledVector(k.crown.up, bob); }
    if (k.orbit) k.orbit.forEach(function(o, i){ var a = time * .45 + i / 6 * TAU; o.position.set(Math.sin(a) * .27, .46 + .035 * Math.sin(time * .9 + i * 1.3) + Math.sin(a) * .05, Math.cos(a) * .27 - .03); o.rotation.set(Math.sin(time * .5 + i) * .2, time * .8 + i, .15); });
    if (k.glow) k.glow.material.opacity = .42 + .14 * Math.sin(time * 1.6);
  }
  function dispose(av){ var L = av.looks; if (!L) return; L.mats.concat(L.geos, L.texs).forEach(function(x){ x.dispose(); }); L.parts.concat(L.loose).forEach(function(m){ if (m.parent) m.parent.remove(m); }); if (L.group.parent) L.group.parent.remove(L.group); av.looks = null; av.lk = null; }

  return { hairOf: hairOf, IDLES: IDLES, base: base, dress: dress, tick: tick, dispose: dispose, LOOKS: LOOKS, pieceGeo: pieceGeo, ALOHA: ALOHA, alohaLayout: alohaLayout, alohaPrint: alohaPrint };
});
