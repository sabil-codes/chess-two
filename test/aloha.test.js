// Checkcaru's Hawaiian shirt (site/avatar-looks.js): the owner's rule is that he always wears one. These checks run
// without a browser: the print's layout, the cloth, and that the shirt is put on his model's sweater and nobody else's.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../site/avatar-looks.js');
const src = fs.readFileSync(path.join(__dirname, '../site/avatar-looks.js'), 'utf8');

test('the print has big leaves, hibiscus, plumeria and pineapples, the same every time', () => {
  const a = K.alohaLayout(), b = K.alohaLayout();
  assert.deepEqual(a, b, 'same layout on every load');
  for (const k of ['monstera', 'palm', 'hibiscus', 'plumeria', 'pineapple']) assert.ok(a.filter(o => o.kind === k).length >= 2, k);
  for (const o of a){ assert.ok(o.x >= 0 && o.x < 1 && o.y >= 0 && o.y < 1, 'inside the repeat'); assert.ok(o.r > 20 && Number.isFinite(o.rot), 'a size and a turn'); }
  // flowers and pineapples don't sit on top of each other, measured across the repeat's edges too
  const top = a.filter(o => o.layer === 1), Z = K.ALOHA.size;
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++){
    let dx = Math.abs(top[i].x - top[j].x), dy = Math.abs(top[i].y - top[j].y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy);
    assert.ok(Math.hypot(dx, dy) * Z >= (top[i].r + top[j].r) * .79, 'motifs ' + i + ' and ' + j + ' overlap');
  }
});

test('the shirt cloth: the print picture on a smooth weave, an open collar, a placket and buttons, short sleeves', () => {
  const look = K.LOOKS.aloha;
  assert.ok(look, 'LOOKS.aloha');
  assert.match(look, /textureGrad\(uPrint/, 'samples the print');
  assert.doesNotMatch(look, /\brib\b/, 'no knit ribs');
  for (const w of ['open', 'rev', 'pk', 'bt', 'hem', 'slv']) assert.match(look, new RegExp('\\b' + w + '\\b'), w);
  assert.match(src, /uniform sampler2D uPrint/, 'the print is a uniform of every cloth');
});

test('only Checkcaru\'s sweater is swapped for the shirt, and dress() still does nothing without a page', () => {
  assert.match(src, /spec\.skin === 'checkcaru' && M\.knit/, 'keyed to his skin and his sweater');
  assert.match(src, /if \(S\.knit\) alohaShirt\(/);
  assert.match(src, /M\.knit\.forEach\(function\(o\)\{ o\.visible = false; \}\)/, 'the sweater comes off');
  assert.doesNotThrow(() => K.dress({}, { bones: {} }, {}, { skin: 'checkcaru' }, null));
});
