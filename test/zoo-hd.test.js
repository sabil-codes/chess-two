// The animals up close (zoo/hd*.js, zoo/album.js): every kind, part, thing to wear and mood is known to the drawing code, and
// the page loads and is given all of its files. The pictures themselves need a browser.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'zoo'), read = f => fs.readFileSync(path.join(dir, f), 'utf8'), Z = require('../zoo/sim.js');
const parts = read('hd-parts.js'), hd = read('hd.js'), wear = read('hd-wear.js'), faceJs = read('hd-face.js'), FILES = ['hd-pixel.js', 'hd-parts.js', 'hd-face.js', 'hd-wear.js', 'hd.js', 'hd-live.js', 'album.js', 'album.css'];
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i + a.length)); };
const cases = s => new Set([...s.matchAll(/case '([a-z]+)'/g)].map(m => m[1]));

test('every kind of animal is made of parts the drawing knows', () => {
  const ears = cases(between(parts, 'H.ears = ', 'H.snout = ')), snouts = cases(between(parts, 'H.snout = ', 'const IRIS')), tails = cases(between(hd, 'function tail(', 'function foot(')), marks = cases(between(hd, 'function coatOnHead(', 'function pattern('));
  for (const s of Z.SPECIES){
    const g = Z.speciesGenes(s.id, 'x'), at = s.id + ': ';
    if (g.ears !== 'none') assert.ok(ears.has(g.ears), at + 'ears ' + g.ears); if (g.snout !== 'none') assert.ok(snouts.has(g.snout), at + 'snout ' + g.snout);
    if (g.tail && g.tail !== 'none') assert.ok(tails.has(g.tail), at + 'tail ' + g.tail); if (g.extra && g.extra !== 'none') assert.ok((hd + parts + faceJs + wear).includes(`'${g.extra}'`), at + 'extra ' + g.extra);
    if (g.mark && g.mark !== 'snout') // (a pale snout is drawn with the nose)
      assert.ok(marks.has(g.mark) || hd.includes(`'${g.mark}'`), at + 'mark ' + g.mark);
  }
});
test('everything an animal can wear can be drawn', () => {
  const TH = require('../zoo/things.js'), all = JSON.stringify(TH, (k, v) => typeof v === 'function' ? undefined : v);
  for (const id of ['bow', 'bluebow', 'party', 'cap', 'straw', 'flowers', 'tophat', 'gold', 'scarf', 'stripy', 'bowtie', 'bell', 'garland', 'specs', 'shades', 'hearts']){ assert.ok(new RegExp(`\\b${id}\\b`).test(wear), id); assert.ok(all.includes(`"${id}"`), id + ' is still sold'); }
});
test('every mood of the zoo has a face', () => {
  const faces = new Set([...between(parts, 'H.MOODS = ', '};').matchAll(/(\w+): \{ eyes/g)].map(m => m[1]));
  for (const m of ['happy', 'sleepy', 'sad', 'hungry', 'sick', 'excited', 'shy', 'love', 'asleep', 'sulky', 'giggle']) assert.ok(faces.has(m), m);
});
test('the page loads the files in the right order, and the server gives them out', () => {
  const page = read('index.html'), server = fs.readFileSync(path.join(__dirname, '..', 'server', 'zoo.js'), 'utf8'); let last = -1;
  for (const f of FILES){ assert.ok(server.includes(`'${f}'`), f + ' in FILES'); const i = page.indexOf('/zoo/' + f); assert.ok(i > 0, f + ' on the page'); if (/^hd/.test(f)){ assert.ok(i > last, f + ' in order'); last = i; } }
});
