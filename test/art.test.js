'use strict';
// The site's pictures (site/art/): the list matches the files, they stay small, and what a player sees today has one.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), ART = path.join(ROOT, 'site', 'art');
const list = new Function('window', fs.readFileSync(path.join(ART, 'index.js'), 'utf8') + ';return window.SquarelessArt')({});

test('site/art/index.js lists exactly the pictures on disk', () => {
  const disk = {};
  for (const d of fs.readdirSync(ART, { withFileTypes: true })) if (d.isDirectory())
    for (const f of fs.readdirSync(path.join(ART, d.name))){ const e = path.extname(f); disk[`${d.name}/${path.basename(f, e)}`] = e.slice(1); }
  assert.deepStrictEqual(list, disk);
});

test('pictures stay small: 60 KB for an item, 150 KB for a banner or backdrop', () => {
  for (const [id, ext] of Object.entries(list)){
    const kb = fs.statSync(path.join(ART, id + '.' + ext)).size / 1024, max = /^(?:items|rewards)\//.test(id) ? 60 : 150;
    assert.ok(kb <= max, `${id} is ${Math.round(kb)} KB`);
  }
});

test('every reward of every season, every story chapter and every piece of Shop gear has a picture', () => {
  const pack = require('../site/content-pack.js'), A = require('../site/avatars.js');
  const has = (...ids) => ids.some(id => list[id]), missing = [];
  for (const s of Object.values(pack.battlepass)) for (const t of s.tiers) for (const r of [t.free, t.premium]){
    if (!r) continue;
    const id = r.type === 'coins' ? 'coins' : r.type === 'xp-boost' ? 'xp-boost' : r.id;
    if (/^skin-/.test(id) && fs.existsSync(path.join(ROOT, 'site/avatars3d/pics', id.replace('-', '_') + '-front.webp'))) continue; // its 3D model's own picture (C2.rewardArt)
    if (!has('rewards/' + id, 'items/' + id, 'items/gear-' + id)) missing.push(id);
  }
  for (const c of pack.story.chapters) if (!has('chapters/' + c.id)) missing.push(c.id);
  for (const g of A.GEAR) if (!has('items/gear-' + g.id)) missing.push(g.id);
  assert.deepStrictEqual(missing, []);
});

test('the flag sheet has a place for every country, and pages only name pictures that exist', () => {
  const js = fs.readFileSync(path.join(ROOT, 'site', 'site.js'), 'utf8'), n = js.slice(js.indexOf('C2.COUNTRIES = ['), js.indexOf('];')).match(/\['[A-Z]{2}'/g).length;
  const css = fs.readFileSync(path.join(ROOT, 'site', 'site.css'), 'utf8');
  assert.ok(css.includes(`flags.webp) 0 0/1500% ${Math.ceil(n / 15)}00%`), n + ' countries: make site/icons/flags.webp again and set its size in site.css');
  for (const f of fs.readdirSync(path.join(ROOT, 'site')).filter(f => f.endsWith('.html')))
    for (const [, id, ext] of fs.readFileSync(path.join(ROOT, 'site', f), 'utf8').matchAll(/"\/art\/([\w/-]+)\.(webp|jpg|png)"/g)) assert.strictEqual(list[id], ext, f + ' asks for ' + id);
});

test('the logo inside site.js is the one in site/icons/mark.svg', () => {
  const js = fs.readFileSync(path.join(ROOT, 'site', 'site.js'), 'utf8');
  assert.ok(js.includes(fs.readFileSync(path.join(ROOT, 'site', 'icons', 'mark.svg'), 'utf8').trim()));
});
