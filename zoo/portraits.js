// Painted portraits for the care panel: when a picture exists for an animal (zoo/art-list.js lists them), it takes the
// pixel sprite's place in the big frame. No picture, a wilting animal or a small frame: the pixel sprite stays.
//   ZooPortraits.dress(canvas, genes, stage, size, wilt)   returns the same canvas, painted over once the picture is here
//   ZooPortraits.idOf(genes, stage)                        the picture's name: otter-0, or mix-1a2b3c4d-2 for any other look
// Also read by tools/zoo/manifest.js, so the page and the batch agree on the names.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.ZooPortraits = factory(root.ZooSim, root);
})(typeof self !== 'undefined' ? self : this, function (Z, root){
  'use strict';
  const PARTS = ['body', 'ears', 'snout', 'tail', 'mark', 'extra'], COATS = ['fur', 'belly', 'dark'];
  const NAME = /^(?:[a-z][a-z0-9]{1,23}|mix-[0-9a-f]{8})-[012]$/; // the same pattern guards the address in server/zoo.js
  // each rescue's coat is a touch different (sim.js speciesGenes); anything further off is another look (a rare coat, a hybrid)
  const near = (a, b) => Math.abs(((a[0] - b[0] + 540) % 360) - 180) <= 7 && Math.abs(a[1] - b[1]) <= 6 && Math.abs(a[2] - b[2]) <= 4;
  function plain(genes){
    const s = Z.BY_SP[genes.sp];
    return !!s && !genes.morph && !genes.build && PARTS.every(k => genes[k] === s.g[k]) && COATS.every(k => near(genes[k], s.g[k]));
  }
  function lookHash(genes){
    const parts = [PARTS.map(k => genes[k]), COATS.map(k => genes[k]), (genes.kind || []).slice().sort()];
    if (genes.neck || genes.eyes || genes.morph) parts.push([genes.neck || '', genes.eyes || '', genes.morph || '']);
    if (genes.build) parts.push(['build', genes.build]); // living: a grown-up shaped by how it was raised
    const text = JSON.stringify(parts);
    let h = 2166136261 >>> 0; for (let i = 0; i < text.length; i++){ h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  const idOf = (genes, stage) => (plain(genes) ? genes.sp : 'mix-' + lookHash(genes)) + '-' + stage;
  const list = () => (root && root.ZooArtList) || {};
  function fileOf(genes, stage){
    if (genes.build){ const own = idOf(genes, stage), g = Object.assign({}, genes); delete g.build; if (stage !== 2 || !Object.prototype.hasOwnProperty.call(list(), own)) return fileOf(g, stage); } // no picture of that look yet: the usual one
    const id = idOf(genes, stage), l = list(); return NAME.test(id) && Object.prototype.hasOwnProperty.call(l, id) ? id + '.' + l[id] : null; }

  const loaded = new Map(); // file -> Image
  function dress(canvas, genes, stage, size, wilt){
    if (wilt || size < 100 || genes.wear) return canvas; // dressed up: the pixel sprite, which shows the hat
    const file = fileOf(genes, stage); if (!file) return canvas;
    let img = loaded.get(file);
    if (!img){ img = new root.Image(); img.src = '/zoo/art/' + file; loaded.set(file, img); if (loaded.size > 60) loaded.delete(loaded.keys().next().value); }
    const paint = () => {
      const px = Math.round(size * Math.min(3, root.devicePixelRatio || 1)), side = Math.min(img.naturalWidth, img.naturalHeight); if (!side) return;
      canvas.width = canvas.height = px;
      const g = canvas.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, px, px);
      canvas.style.imageRendering = 'auto'; canvas.style.borderRadius = '18px';
    };
    if (img.complete) paint();
    else { img.addEventListener('load', paint, { once: true }); img.addEventListener('error', () => loaded.delete(file), { once: true }); }
    return canvas;
  }
  return { dress, idOf, fileOf, plain, lookHash, NAME, PARTS, COATS };
});
