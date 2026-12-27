// A quiet moment by the roses: the animal beside a rose bush, petals coming down now and then, a slow breath in the light.
// Reached from the Talk page (zoo/talk-ui.js). It asks for nothing, counts nothing and has no end; she leaves when she likes.
//   ZooRoses.show(box, {picture: element, name, back()})
//   ZooRoses.scene(secs, calm) -> {w, h, dots}   the scene in 8 bits: a colour number (in ZooRoses.INK) for every dot; two screen pixels to a dot
(function (root){
  'use strict';
  const w = 280, h = 145, INK = ['#ffe6d3', '#ffdcd3', '#ffd2d8', '#fff0c2', '#ffe3a0', '#fff9e2', '#c4e6b0', '#a9d894', '#8cc67d', '#2f6b4c', '#3f8a59', '#58a868', '#7cc67c', '#a6df92', '#8a2148', '#c93a68', '#ee6f94', '#ff9db8', '#ffcbd8', '#ffffff', '#6fae6a', '#ffd76a'];
  const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], LAND = 82;
  // the bush: lumps [x, y, r] on the ground at 134; roses [x, y, big]
  const LUMPS = [[79, 101, 24], [104, 82, 24], [130, 97, 25], [94, 114, 23], [119, 115, 22], [69, 117, 16], [142, 117, 15]];
  const ROSES = [[104, 68, 1], [82, 86, 1], [128, 80, 1], [105, 92, 1], [67, 107, 1], [144, 101, 1], [87, 111, 1], [125, 108, 1], [106, 121, 1], [73, 126, 0], [140, 123, 0], [91, 73, 0], [118, 65, 0], [118, 95, 0]];  const BIG = ['...ooooo...', '..olllmmo..', '.ollhlmmmo.', 'olhhlddmmmo', 'ollldlldmmo', 'olmdlhdmmdo', 'olmdldmmdmo', 'ommmddddmdo', '.ommmmmmdo.', '..odmmmdo..', '...ooooo...'], SMALL = ['..ooo..', '.olhmo.', 'olddlmo', 'olmdmmo', 'ommmmdo', '.ommdo.', '..ooo..'];
  const TINT = { o: 14, d: 15, m: 16, l: 17, h: 18 }, LEAF = ['.cc.', 'cbbc', '.cc.'];
  let still = null; const leafy = (x, y, a, b, r) => Math.hypot(x - a, y - b) < r - 1 + 1.6 * Math.sin(Math.atan2(y - b, x - a) * Math.round(r * 0.7)), inBush = (x, y) => y < 135 && LUMPS.some(l => leafy(x, y, ...l)); // the edge is little leaves
  const put = (d, art, x, y, tint) => art.forEach((row, j) => [...row].forEach((c, i) => { const X = x + i, Y = y + j; if (c !== '.' && X >= 0 && X < w && Y >= 0 && Y < h) d[Y * w + X] = tint[c]; }));
  function ground(){ // everything that never moves
    const d = new Uint8Array(w * h), mix = (x, y, v) => v * 16 > DITHER[(y & 3) * 4 + (x & 3)] ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const hill = LAND + Math.round(3 * Math.sin(x / 31) + 2 * Math.sin(x / 13 + 1)); d[y * w + x] = y < hill ? (y < 46 ? mix(x, y, (y - 24) / 16) : 1 + mix(x, y, (y - 54) / 16)) : y === hill ? 20 : 6 + mix(x, y, (y - hill - 12) / 16) + mix(x, y, (y - hill - 42) / 16); }
    for (let i = 0; i < 46; i++){ const x = (i * 67 + 11) % w, y = LAND + 9 + (i * 41) % (h - LAND - 12); d[y * w + x] = d[(y - 1) * w + x + 1] = 8; if (i % 5 === 0){ d[(y - 2) * w + x] = 19; d[(y - 2) * w + x + 1] = 21; } }
    for (let y = 131; y < 139; y++) for (let x = 30; x < 262; x++) if (((x - 107) / 53) ** 2 + ((y - 134.5) / 4) ** 2 < 1 || ((x - 186) / 30) ** 2 + ((y - 134.5) / 3.5) ** 2 < 1) d[y * w + x] = 20;
    for (let y = 40; y < 136; y++) for (let x = 40; x < 170; x++) if (inBush(x, y)){ // light from above and the left on every lump, the last one in front
      if (!inBush(x - 1, y) || !inBush(x + 1, y) || !inBush(x, y - 1) || !inBush(x, y + 1)){ d[y * w + x] = 9; continue; }
      const l = LUMPS.filter(q => leafy(x, y, ...q)).pop(), u = Math.hypot(x - l[0] + l[2] * 0.35, y - l[1] + l[2] * 0.55) / l[2] + 0.13 * Math.sin(x * 0.9 + y * 0.4) * Math.sin(y * 0.8 - x * 0.3); d[y * w + x] = u < 0.38 ? 13 : u < 0.82 ? 12 : u < 1.25 ? 11 : 10; }
    for (let i = 0; i < 60; i++){ const x = 54 + (i * 37) % 101, y = 60 + (i * 47) % 71; if (inBush(x, y) && inBush(x + 4, y + 3)) put(d, LEAF, x, y, i % 3 ? { c: 10, b: 12 } : { c: 11, b: 13 }); }
    for (const [x, y, big] of ROSES) for (const s of [-1, 1]) put(d, ['.99.', '9ab9', '.99.'].map(q => q.replace(/9/g, 'c')), x + s * (big ? 7 : 5) - 2, y + 2, { c: 9, a: 13, b: 12 });
    return d;
  }
  root.ZooRoses = { INK, scene(t, calm){
    const d = (still = still || ground()).slice(), at = calm ? 0 : t, breath = 0.5 - 0.5 * Math.cos(at / 10 * 2 * Math.PI), R = 27 + Math.round(9 * breath); // in for five seconds, out for five
    for (let y = 0; y < LAND + 6; y++) for (let x = 100; x < 230; x++) if (d[y * w + x] < 3){ const q = Math.hypot(x - 166, y - 42); if (q < R - 6) d[y * w + x] = 5; else if (q < R) d[y * w + x] = 3; else if (q < R + 7 && (x + y & 1)) d[y * w + x] = 4; }
    ROSES.forEach(([x, y, big], i) => { const s = calm ? 0 : Math.round(Math.sin(at / 5 * 2 * Math.PI + i * 1.7) * 0.8), art = big ? BIG : SMALL, k = art.length >> 1; put(d, art, x - k + s, y - k, TINT); });
    if (!calm) for (let i = 0; i < 7; i++){ const long = 11 + i % 3 * 3, p = ((at + i * 2.3) / long) % 1, x = Math.round(48 + i * 29 + 9 * Math.sin(p * 9 + i)), y = Math.round(p * (h + 8)) - 4, turn = Math.floor(at * 2 + i) & 1; put(d, turn ? ['.oo..', 'ohlo.', 'olmmo', '.ooo.'] : ['.oo.', 'ohlo', 'olmo', 'omo.', '.o..'], x, y, TINT); }
    return { w, h, dots: d };
  }, show(box, o){
    const calm = root.ZooSettings.calm(), W = root.ZooSim.TK.W.ROSES.moment, doc = root.document; box.innerHTML = '<div class="roses"><canvas class="roses-scene" aria-hidden="true"></canvas><div class="roses-pet"></div></div><p class="roses-say" role="status" aria-live="polite"></p><button class="btn roses-back" type="button">Back to our chat</button>';
    box.querySelector('.roses-pet').append(o.picture); box.querySelector('.roses-back').onclick = o.back;
    const cv = box.querySelector('.roses-scene'), g = cv.getContext('2d'), rgb = INK.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), from = Date.now(); cv.width = w; cv.height = h; const im = g.createImageData(w, h);
    const paint = () => { if (!cv.isConnected) return; if (!doc.hidden){ const { dots } = root.ZooRoses.scene((Date.now() - from) / 1000, calm); for (let i = 0; i < dots.length; i++){ const c = rgb[dots[i]]; im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); } if (!calm) setTimeout(paint, 125); }; paint();
    const say = box.querySelector('.roses-say'); let i = 0; const next = () => { if (!say.isConnected) return; if (!doc.hidden){ say.classList.remove('in'); void say.offsetWidth; say.textContent = W[i]; say.classList.add('in'); i = i + 1 < W.length ? i + 1 : 1; } setTimeout(next, 6000); }; next();
  } };
})(typeof window !== 'undefined' ? window : globalThis);
