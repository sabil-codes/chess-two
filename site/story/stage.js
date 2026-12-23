// site/story/stage.js: the story's camera and film look. One WebGL renderer draws a scene into an off-screen picture,
// then a finishing pass adds soft bloom with a warm edge (halation), the shallow focus of a miniature, film colour,
// vignette, grain and fades. Full graphics measure how far every pixel is (a small depth picture), so whatever the camera
// focuses on is sharp and the rest falls off as a macro lens does; low graphics keep the cheaper band of focus.
// window.SqStage.create(THREE, canvas, opts) -> { renderer, look, size(), render(scene, camera, time), dissolve(s), low, deep, dispose() }
// or null without WebGL. look: { exposure, bloom, tilt (0..1), focus (0..1 up the picture), focusD (distance in world units, or 0),
// aperture, vig, grain, tint, fade (0..1), warm }. dissolve(s): the next frames melt over the last one (not in low graphics).
;(function(root){
  'use strict';
  var VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  // the finishing pass, kept as text so tests can check it builds
  var FIN = 'uniform sampler2D m,g,s,f,dp;uniform float ex,bl,ti,fo,vi,gr,fa,t,wa,asp,fd,ap,cf,dof,ao,p11,ct,sa;uniform vec3 tn;varying vec2 v;'
    + 'vec3 tone(vec3 x){vec3 a=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);float l=dot(a,vec3(.2126,.7152,.0722));return mix(vec3(l),a,1.-.22*smoothstep(.62,1.,l));}' // filmic, with highlights that pale instead of burning
    + 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'
    + 'float dz(vec2 q){vec4 d=texture2D(dp,q);return (d.r+d.g/255.)*cf;}'
    + 'float coc(vec2 q){return clamp(abs(1.-fd/max(dz(q),.001))*ap,0.,1.);}'
    // the shade where things meet (a figure's foot on the floor, a piece on the board): neighbours a little nearer darken a pixel, much nearer ones do not
    + 'float occ(vec2 q,float z){vec2 r=vec2(1./asp,1.)*.035*p11*.5/z;float o=0.;for(int i=0;i<8;i++){float a=float(i)*.785+.4,w=float(i-i/2*2)*.5+.5;float d=z-dz(q+vec2(cos(a),sin(a))*r*(.5+w));o+=smoothstep(.0,.012,d)*(1.-smoothstep(.06,.16,d));}return 1.-o/8.*ao;}'
    + 'void main(){vec3 c=texture2D(m,v).rgb;vec4 so=texture2D(s,v),fr=texture2D(f,v);float k;'
    // focus by distance; the blurred pictures were made from out-of-focus pixels only (weighted in alpha), so a sharp face leaves no halo
    + 'if(dof>.5){float z=max(dz(v),.001);if(ao>0.)c*=occ(v,z);k=coc(v);vec3 a1=so.a>.02?so.rgb/so.a:c,a2=fr.a>.02?fr.rgb/fr.a:a1;c=mix(c,a1,smoothstep(.04,.42,k));c=mix(c,a2,smoothstep(.38,1.,k));}'
    + 'else{k=smoothstep(.16,.5,abs(v.y-fo))*ti;c=mix(c,so.rgb,k);}'                                                                   // or a band across the picture
    + 'vec3 gl=texture2D(g,v).rgb;c+=gl*bl*vec3(1.06,.9,.76);c*=ex*tn;c=tone(c);'
    + 'float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*mix(vec3(.88,.95,1.1),vec3(1.08,1.,.88),smoothstep(.1,.75,l)),wa);'
    + 'vec2 q=(v-.5)*vec2(min(asp,1.6)/1.3,1.);c*=1.-vi*smoothstep(.3,.98,length(q)*1.25);c=pow(max(c,0.),vec3(1./2.2));'
    // a print's curve: deeper shadows, a gentle shoulder, and colours that never shout (the most saturated are held back most)
    + 'c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),ct);l=dot(c,vec3(.2126,.7152,.0722));float sat=length(c-vec3(l));c=vec3(l)+(c-vec3(l))*sa*(1.-.32*smoothstep(.16,.5,sat));'
    + 'c+=(h(v*vec2(917.,613.)+fract(t))-.5)*gr*(1.2-l);c*=1.-fa;gl_FragColor=vec4(c,1.);}';
  // the out-of-focus picture keeps only pixels that are out of focus, weighted by how much (in alpha)
  var PRE = 'uniform sampler2D m,dp;uniform float fd,ap,cf;varying vec2 v;float dz(vec2 q){vec4 d=texture2D(dp,q);return (d.r+d.g/255.)*cf;}'
    + 'void main(){float k=clamp(abs(1.-fd/max(dz(v),.001))*ap,0.,1.);k=smoothstep(.02,.3,k);gl_FragColor=vec4(min(texture2D(m,v).rgb,vec3(1.5))*k,k);}';
  var MIX = 'uniform sampler2D a,b;uniform float k;varying vec2 v;void main(){gl_FragColor=vec4(mix(texture2D(a,v).rgb,texture2D(b,v).rgb,k),1.);}';
  // how far each pixel is, in two bytes (any WebGL, any Three.js)
  var DVS = 'varying float vz;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvec4 mv=modelViewMatrix*p;vz=-mv.z;gl_Position=projectionMatrix*mv;}';
  var DFS = 'uniform float cf;varying float vz;void main(){float d=clamp(vz/cf,0.,1.)*255.;gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);}';
  // how many pixels per CSS pixel: a strong computer (many cores, plenty of memory, full graphics) draws as sharp as its
  // screen, up to 2; others 1.75; low graphics 1.25. A device that turns out slow still drops below this by itself.
  function cap(dpr, low, strong){ return Math.min(low ? 1.25 : strong ? 2 : 1.75, dpr || 1); }
  function create(T, canvas, opts){
    opts = opts || {};
    var R; try { R = new T.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    var small = false, weak = false, strong = false; try { weak = !!(navigator.deviceMemory && navigator.deviceMemory <= 4); small = matchMedia('(max-width: 860px)').matches || weak; strong = !weak && (navigator.hardwareConcurrency || 4) >= 6 && (!navigator.deviceMemory || navigator.deviceMemory >= 8); } catch (e) {}
    var low = opts.low !== undefined ? opts.low : small, gl2 = R.capabilities.isWebGL2 !== false, modern = +T.REVISION >= 152;
    if (modern) R.outputColorSpace = 'srgb-linear'; else R.outputEncoding = T.LinearEncoding; R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = low || modern ? T.PCFShadowMap : T.PCFSoftShadowMap; R.autoClear = false;
    var ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(); quad.frustumCulled = false; qs.add(quad);
    var W = 2, H = 2, pr = 1, main, a, b, a2, b2, c4, d4, dep, out, prev, scale = 1, deep = opts.deep !== undefined ? !!opts.deep : opts.low !== true && !weak; // phones too, unless they say they are weak; a slow one drops it below
    function rt(w, h, ms, o2){ var o = Object.assign({ minFilter: T.LinearFilter, magFilter: T.LinearFilter, type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: !!ms }, o2); var t = new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), o); if (ms && gl2) t.samples = low ? 2 : 4; return t; }
    function free(){ [main, a, b, a2, b2, c4, d4, dep, out, prev].forEach(function(t){ if (t) t.dispose(); }); dep = out = prev = c4 = d4 = null; }
    function size(force){
      var r = canvas.getBoundingClientRect(), w = Math.max(2, r.width || innerWidth), h = Math.max(2, r.height || innerHeight), p = cap(root.devicePixelRatio || 1, low, strong && !root.C2LITE) * scale;
      if (!force && Math.abs(w - W) < 1 && Math.abs(h - H) < 1 && p === pr) return false;
      W = w; H = h; pr = p; R.setPixelRatio(p); R.setSize(w, h, false); free(); var X = w * p, Y = h * p;
      main = rt(X, Y, true); a = rt(X / 4, Y / 4); b = rt(X / 4, Y / 4); a2 = rt(X / 10, Y / 10); b2 = rt(X / 10, Y / 10);
      if (deep){ c4 = rt(X / 8, Y / 8); d4 = rt(X / 8, Y / 8); dep = rt(X / 2, Y / 2, false, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, type: T.UnsignedByteType, depthBuffer: true });
        out = rt(X, Y, false, { type: T.UnsignedByteType }); prev = rt(X, Y, false, { type: T.UnsignedByteType }); }
      return true;
    }
    var mk = function(fs, u){ return new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }); };
    var bright = mk('uniform sampler2D m;varying vec2 v;void main(){vec3 c=min(texture2D(m,v).rgb,vec3(9.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.9,4.4,l),1.);}', { m: { value: null } });
    var copy = mk('uniform sampler2D m;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(m,v).rgb,vec3(4.)),1.);}', { m: { value: null } });
    var blur = mk('uniform sampler2D m;uniform vec2 d;varying vec2 v;void main(){vec4 c=texture2D(m,v)*.227;c+=(texture2D(m,v+d*1.385)+texture2D(m,v-d*1.385))*.316;c+=(texture2D(m,v+d*3.23)+texture2D(m,v-d*3.23))*.0703;gl_FragColor=c;}', { m: { value: null }, d: { value: new T.Vector2() } });
    var keep = mk('uniform sampler2D m;varying vec2 v;void main(){gl_FragColor=texture2D(m,v);}', { m: { value: null } });
    var pre = mk(PRE, { m: { value: null }, dp: { value: null }, fd: { value: 1 }, ap: { value: 1 }, cf: { value: 130 } });
    var fin = mk(FIN, { m: { value: null }, g: { value: null }, s: { value: null }, f: { value: null }, dp: { value: null }, ex: { value: 1 }, bl: { value: .5 }, ti: { value: .6 }, fo: { value: .5 }, vi: { value: .7 }, gr: { value: .035 }, fa: { value: 0 }, t: { value: 0 }, wa: { value: .6 }, asp: { value: 1.6 }, fd: { value: 1 }, ap: { value: 1 }, cf: { value: 130 }, dof: { value: 0 }, ao: { value: .4 }, p11: { value: 3 }, ct: { value: .3 }, sa: { value: .94 }, tn: { value: new T.Vector3(1, 1, 1) } });
    var mix = mk(MIX, { a: { value: null }, b: { value: null }, k: { value: 0 } });
    var dmat = new T.ShaderMaterial({ uniforms: { cf: { value: 130 } }, vertexShader: DVS, fragmentShader: DFS, side: T.DoubleSide });
    function pass(mat, to){ quad.material = mat; R.setRenderTarget(to || null); R.clear(); R.render(qs, ortho); }
    function blurs(x, y, n){ for (var i = 0; i < n; i++){ blur.uniforms.m.value = x.texture; blur.uniforms.d.value.set(1 / x.width, 0); pass(blur, y); blur.uniforms.m.value = y.texture; blur.uniforms.d.value.set(0, 1 / x.height); pass(blur, x); } }
    // the depth picture: solid things only (glows, dust, light shafts and see-through things would fool the focus)
    var hid = [];
    function depth(scene, cam){ hid.length = 0; scene.traverseVisible(function(o){ var m = o.material; if (o.isSprite || o.isPoints || o.isLine || m && (m.transparent || m.blending === T.AdditiveBlending)) hid.push(o); }); hid.forEach(function(o){ o.visible = false; });
      var bg = scene.background, ov = scene.overrideMaterial, au = R.shadowMap.autoUpdate; scene.background = null; scene.overrideMaterial = dmat; R.shadowMap.autoUpdate = false; dmat.uniforms.cf.value = cam.far;
      R.setRenderTarget(dep); R.setClearColor(0xffffff, 1); R.clear(); R.render(scene, cam);
      scene.background = bg; scene.overrideMaterial = ov; R.shadowMap.autoUpdate = au; hid.forEach(function(o){ o.visible = true; }); }
    var S = { renderer: R, low: low, deep: deep, look: { exposure: 1, bloom: .5, tilt: .7, focus: .5, focusD: 0, aperture: 1, vig: .75, grain: .014, tint: [1, 1, 1], fade: 0, warm: .6, contrast: .3, sat: .94 }, size: size, frames: 0, cap: 1 };
    // slow devices: after a while of slow frames, draw fewer pixels; still slow at the smallest size: drop the depth picture too
    var slow = 0, last = 0, xf = 0, xfr = 0, xt = 0;
    S.dissolve = function(sec){ if (!out || !(sec > 0)) return; var t = out; out = prev; prev = t; xf = 1; xfr = 1 / sec; xt = performance.now(); };
    S.render = function(scene, cam, time){
      if (deep && root.C2LITE){ deep = S.deep = false; size(true); } // low graphics came on during a film: the cheap way at once
      size(); var L = S.look, U = fin.uniforms, now = performance.now();
      if (last && !opts.fixed){ var ms = now - last; if (ms < 400) slow += ms > (strong ? 24 : 38) ? 1 : -.6; if (slow > 45 && scale > .55){ scale *= .8; slow = 0; } else if (slow > 45 && deep){ deep = S.deep = false; slow = 0; size(true); } if (slow < 0) slow = 0; } last = now; S.frames++;
      if (cam.aspect !== W / H){ cam.aspect = W / H; cam.updateProjectionMatrix(); }
      R.setRenderTarget(main); R.setClearColor(scene.background && scene.background.isColor ? scene.background : 0x05070b, 1); R.clear(); R.render(scene, cam);
      var dof = deep && dep && L.focusD > 0; if (dof) depth(scene, cam);
      bright.uniforms.m.value = main.texture; pass(bright, a); blurs(a, b, low ? 1 : 2);
      copy.uniforms.m.value = a.texture; pass(copy, a2); blurs(a2, b2, 2);               // a wide, soft glow
      if (dof){ var pu = pre.uniforms; pu.m.value = main.texture; pu.dp.value = dep.texture; pu.fd.value = L.focusD; pu.ap.value = L.aperture === undefined ? 1 : L.aperture; pu.cf.value = cam.far; pass(pre, b); blurs(b, a, 1); keep.uniforms.m.value = b.texture; pass(keep, c4); blurs(c4, d4, 2); } // the out-of-focus pictures, near and far
      else { copy.uniforms.m.value = main.texture; pass(copy, b); blurs(b, a, 1); }      // the out-of-focus picture
      U.m.value = main.texture; U.g.value = a2.texture; U.s.value = b.texture; U.f.value = dof ? c4.texture : b.texture; U.dp.value = dof ? dep.texture : null; U.dof.value = dof ? 1 : 0;
      U.fd.value = L.focusD || 1; U.ap.value = L.aperture === undefined ? 1 : L.aperture; U.cf.value = cam.far; U.p11.value = cam.projectionMatrix.elements[5]; U.ao.value = L.ao === undefined ? .45 : L.ao; U.ex.value = L.exposure; U.bl.value = L.bloom * .42; /* only real lights glow, and softly: no haze over the picture */ U.ti.value = L.tilt; U.fo.value = L.focus; U.vi.value = L.vig; U.gr.value = L.grain; U.fa.value = L.fade; U.t.value = time % 7; U.wa.value = L.warm; U.asp.value = W / H; U.tn.value.fromArray(L.tint); U.ct.value = L.contrast === undefined ? .3 : L.contrast; U.sa.value = L.sat === undefined ? .94 : L.sat;
      if (!out){ pass(fin, null); return; }
      pass(fin, out); var e = Math.max(0, 1 - (now - xt) / 1000 * xfr); e = xf > 0 ? e * e * (3 - 2 * e) : 0; if (e <= 0) xf = 0; // by the clock, so a slow frame never stretches it
      mix.uniforms.a.value = out.texture; mix.uniforms.b.value = prev.texture; mix.uniforms.k.value = e; pass(mix, null);
    };
    // soft reflections for metal and lacquer: a small warm-cool room, blurred
    S.env = (function(){ try { var pm = new T.PMREMGenerator(R), sc = new T.Scene(), add = function(c, i, x, y, z, s){ var m = new T.Mesh(new T.BoxGeometry(s, s, s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); sc.add(m); };
      sc.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: 0x1a1c24, side: T.BackSide }))); add('#ffd9a0', 6, 6, 8, 4, 4); add('#9fc0ff', 3, -8, 5, -3, 4); add('#ffb070', 2, 0, 2, 9, 3); add('#334', 1, 0, -9, 0, 12);
      var t = pm.fromScene(sc, .03).texture; pm.dispose(); return t; } catch (e) { return null; } })();
    S.dispose = function(){ free(); if (S.env) S.env.dispose(); dmat.dispose(); R.dispose(); };
    size(true); return S;
  }
  root.SqStage = { create: create, cap: cap, FIN: FIN, MIX: MIX, PRE: PRE, DVS: DVS, DFS: DFS };
})(typeof window !== 'undefined' ? window : globalThis);
