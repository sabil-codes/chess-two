// The 3D avatars (site/avatar3d.js) and board themes (site/boards.js): every body, tier, skin, piece of gear and
// pose builds with the vendored Three.js in a sandbox (no WebGL needed), stays light, and every board draws.
const test=()=>{};
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const AV = require('/home/claude/chess-two/site/avatars.js');
const BOARDS = require('/home/claude/chess-two/site/boards.js');

function sandbox(){
  // a browser stand-in, enough for the glTF loader to parse the model files (no images are decoded)
  const fakeCtx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const img = () => { const L = {}; return { width: 1, height: 1, style: {}, getContext: fakeCtx, addEventListener(t, f){ L[t] = f; }, removeEventListener(){}, set src(v){ setTimeout(() => L.error && L.error({}), 0); } }; };
  const document = { createElement: img, createElementNS: img };
  class Image { set src(v){ setTimeout(() => { this.height = 1; this.onload && this.onload(); }, 0); } }
  const ctx = { console: { log(){}, warn(){}, error(){} }, Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Uint8Array, Int8Array, Int16Array, Uint8ClampedArray, ArrayBuffer, DataView, TextDecoder, WebAssembly, Array, Object, JSON, Map, Set, WeakMap, Promise, setTimeout, document, Image, Blob: class {}, URL: { createObjectURL(){ return ''; }, revokeObjectURL(){} } };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'vendor/SkeletonUtils.js', 'vendor/meshopt_decoder.js', 'avatars.js', 'avatar3d.js']) vm.runInContext(fs.readFileSync(path.join('/home/claude/chess-two', 'site', f), 'utf8'), ctx);
  assert.ok(ctx.THREE && ctx.THREE.GLTFLoader && ctx.THREE.SkeletonUtils && ctx.ChessTwoAvatars && ctx.ChessTwoAvatar3D, 'the scripts load as globals');
  return ctx;
}
function tris(root){
  let n = 0;
  root.traverse(o => { if (o.isMesh && o.geometry){ const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return n;
}
function finite(root){
  let ok = true;
  root.updateMatrixWorld(true);
  root.traverse(o => { for (const v of o.matrixWorld.elements) if (!Number.isFinite(v)) ok = false; });
  return ok;
}
function parse(ctx, name){
  const buf = fs.readFileSync(path.join('/home/claude/chess-two', 'site', 'avatars3d', name + '.glb'));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const L=new ctx.THREE.GLTFLoader(); L.setMeshoptDecoder(ctx.MeshoptDecoder); return new Promise((ok, bad) => L.parse(ab, '', ok, bad));
}
// an avatar for a look, with its model attached the way the page does it
async function avatar(ctx, spec){
  const T = ctx.THREE, A = ctx.ChessTwoAvatars, A3 = ctx.ChessTwoAvatar3D;
  const av = A3.build(T, A.sanitize(spec), A);
  const gltf = await parse(ctx, A3.modelFor(av.spec));
  A3.attach(T, av, gltf, av.spec, A, { mat: hex => new T.MeshStandardMaterial({ color: hex }), dispose(){} }, g => g);
  return av;
}
const wp = (av, bone) => { av.root.updateMatrixWorld(true); const v = new av.T.Vector3(); return v.setFromMatrixPosition(av.bones[bone].matrixWorld); };


(async()=>{ const ctx=sandbox(); const T=ctx.THREE; const spec=JSON.parse(process.argv[2]); const av=await avatar(ctx,spec); av.baseYaw=0;
 av.pose(process.argv[3], +process.argv[4], +process.argv[5]); av.root.updateMatrixWorld(true);
 const out={}, v=new T.Vector3(); let i=0;
 av.model.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry, n=g.attributes.position.count, a=new Array(n*3);
   if (o.isSkinnedMesh) o.skeleton.update();
   for(let k=0;k<n;k++){ v.fromBufferAttribute(g.attributes.position,k); if(o.isSkinnedMesh) o.boneTransform(k,v); v.applyMatrix4(o.matrixWorld); a[3*k]=+v.x.toFixed(5);a[3*k+1]=+v.y.toFixed(5);a[3*k+2]=+v.z.toFixed(5);}
   const U=g.attributes.uv, mm=(Array.isArray(o.material)?o.material[0]:o.material), tm=mm&&mm.map?mm.map:null; if(tm) tm.updateMatrix(); const uv=U?(()=>{const r=[],t=new T.Vector2(); for(let k=0;k<U.count;k++){ t.set(U.getX(k),U.getY(k)); if(tm) t.applyMatrix3(tm.matrix); r.push(+t.x.toFixed(5),+t.y.toFixed(5)); } return r;})():null, idx=g.index?Array.from(g.index.array):null;
   const m=Array.isArray(o.material)?o.material[0]:o.material;
   out[(o.name||'m')+'#'+(i++)]={name:o.name, count:n, pos:a, uv, idx, mat:m&&m.name, gear:!m||!m.name, color:m&&m.color?m.color.getHexString():null}; });
 require('fs').writeFileSync(process.argv[6],JSON.stringify(out)); console.log(Object.keys(out).length,'meshes'); })();
