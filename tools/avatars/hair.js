// Takes the hairstyles out of the player models already in site/avatars3d (all MakeHuman, CC0) and writes each one as a
// small file of its own, measured from the wearer's eyes, so any player can wear any hair: site/avatars3d/hair/<id>.bin
// (shape) and <id>.webp (strands, grey: the hair colour is mixed in when it is drawn).
//   node tools/avatars/hair.js <env.js>     env.js: a small stand-in browser with make(siteDir) -> window, and NC (a canvas library)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { make, NC } = require(path.resolve(process.argv[2]));
const SITE = path.join(__dirname, '..', '..', 'site'), OUT = path.join(SITE, 'avatars3d', 'hair');
const FROM = { messy: { skin: 'magnum' }, short: { body: 'm', tier: 1 }, crop: { skin: 'ray' }, swept: { skin: 'labcoat' }, spiky: { body: 'm', tier: 0 }, curly: { skin: 'checkcaru' }, ponytail: { body: 'f', tier: 1 } };
(async () => {
  const w = make(SITE), T = w.THREE, A3 = w.ChessTwoAvatar3D, keep = setInterval(() => {}, 1000), r5 = v => Math.round(v * 1e5) / 1e5;
  A3.createStage(T, { now: true }); fs.mkdirSync(OUT, { recursive: true });
  for (const [id, spec] of Object.entries(FROM)){
    const av = A3.build(T, spec, w.ChessTwoAvatars); await av.whenReady; await new Promise(r => setTimeout(r, 150));
    let mesh = null, eyes = null; av.root.updateMatrixWorld(true);
    av.model.traverse(o => { if (!o.isMesh) return; const n = o.material.name + o.name; if (/high.?poly/i.test(n)) eyes = o; else if (/hair|short0|ponytail/i.test(n) && !/beard/i.test(n)) mesh = mesh || o; });
    const eb = A3.skinnedBox(T, eyes), c = eb.getCenter(new T.Vector3()), ew = eb.max.x - eb.min.x; c.x = 0;
    const g = mesh.geometry, n = g.attributes.position.count, v = new T.Vector3(), fn = mesh.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
    const P = new Float32Array(n * 3), uv = new Uint16Array(n * 2); let mx = 0; mesh.skeleton.update();
    // the uv transform the compressed files carry is applied here, so the small file needs none
    const map = mesh.material.map || { matrix: new T.Matrix3(), updateMatrix(){}, image: { _img: Object.assign(NC.createCanvas(8, 8), {}) } }; if (!mesh.material.map){ const x = map.image._img.getContext('2d'); x.fillStyle = '#666'; x.fillRect(0, 0, 8, 8); } map.updateMatrix(); const u = new T.Vector2();
    for (let i = 0; i < n; i++){ v.fromBufferAttribute(g.attributes.position, i); mesh[fn](i, v); v.applyMatrix4(mesh.matrixWorld).sub(c).divideScalar(ew); P.set([v.x, v.y, v.z], i * 3); mx = Math.max(mx, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
      u.fromBufferAttribute(g.attributes.uv, i).applyMatrix3(map.matrix); uv[i * 2] = Math.round(Math.min(1, Math.max(0, u.x)) * 65535); uv[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, u.y)) * 65535); }
    const q = new Int16Array(n * 3).map((_, i) => Math.round(P[i] / mx * 32767)), ix = new Uint16Array(g.index.count).map((_, i) => g.index.getX(i));
    const head = Buffer.from(JSON.stringify({ v: n, i: ix.length, s: r5(mx) }).padEnd(48)), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    fs.writeFileSync(path.join(OUT, id + '.bin'), Buffer.concat([len, head, Buffer.from(q.buffer), Buffer.from(uv.buffer), Buffer.from(ix.buffer)]));
    // the strands, in grey: brightness is stretched so every style takes a colour the same way
    const im = map.image._img, S = id === 'spiky' || id === 'curly' ? 384 : 512, cv = NC.createCanvas(S, S), x = cv.getContext('2d'); x.drawImage(im, 0, 0, S, S);
    const d = x.getImageData(0, 0, S, S), a = d.data; let sum = 0, cnt = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 128){ sum += .3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]; cnt++; }
    const mean = Math.max(8, sum / cnt); for (let i = 0; i < a.length; i += 4){ const l = Math.min(255, (.3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]) / mean * 118); a[i] = a[i + 1] = a[i + 2] = l; } x.putImageData(d, 0, 0);
    fs.writeFileSync(path.join(OUT, id + '.webp'), cv.toBuffer('image/webp', 45));
    console.log(id, n, 'points', fs.statSync(path.join(OUT, id + '.bin')).size, fs.statSync(path.join(OUT, id + '.webp')).size, 'mean', mean.toFixed(0), map.flipY, mesh.material.name); av.dispose();
  }
  clearInterval(keep); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
