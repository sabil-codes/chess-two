#!/usr/bin/env node
// tools/content-pack.mjs: bundles the factory's content/ (and content/site.json, the hand-written wiring) into one
// script the site and the server load: site/content-pack.js. Run it after content/ changes:
//   node tools/content-pack.mjs            write site/content-pack.js, and site/content-items.js: the same without the
//                                          story mode and the battle pass, for the pages that show neither
//   node tools/content-pack.mjs --check    exit 1 if site/content-pack.js is out of date (the tests run this)
// Only files that pass tools/content-check.mjs go in, so a half-written job never reaches the site.
// UMD: window.SquarelessContent / module.exports. In a browser it then calls every function queued on
// window.SquarelessContentHooks, so kits.js, intros.js and perks.js can adopt it whichever script loads first.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFile } from './content-check.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = path.join(ROOT, 'content'), OUT = path.join(ROOT, 'site', 'content-pack.js'), OUT2 = path.join(ROOT, 'site', 'content-items.js');
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const files = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => !n.startsWith('_')).sort().map(n => path.join(dir, n)) : [];
const passes = f => { const p = checkFile(f); return Array.isArray(p) && !p.length; };

export function build(){
  const site = readJSON(path.join(C, 'site.json')), left = [];
  const keep = f => { if (passes(f)) return true; left.push(rel(f)); return false; };
  // kits and intros are code: each file goes in as written, inside its own function so module.exports stays private
  const code = f => '(function(module){\n' + fs.readFileSync(f, 'utf8').trim() + '\nreturn module.exports;\n})({ exports: {} })';
  const kitFiles = files(path.join(C, 'kits')).filter(f => f.endsWith('.js') && site.kits[path.basename(f, '.js')] && keep(f));
  const order = site.kitOrder || [];
  kitFiles.sort((a, b) => order.indexOf(path.basename(a, '.js')) - order.indexOf(path.basename(b, '.js')));
  const introFiles = files(path.join(C, 'intros')).filter(f => f.endsWith('.js') && keep(f));
  const data = { kits: {}, intros: {}, story: null, scenes: {}, battlepass: {}, bits: {}, flavor: {}, site };
  kitFiles.forEach(f => { data.kits[path.basename(f, '.js')] = site.kits[path.basename(f, '.js')]; });
  // the story: chapters, then each opponent that passes its check, then the chapter scenes
  const chapters = readJSON(path.join(C, 'story', 'chapters.json'));
  const opp = {};
  for (const f of files(path.join(C, 'story', 'opponents'))) if (f.endsWith('.json') && keep(f)) { const o = readJSON(f); opp[o.id] = o; }
  // where each opponent stands on the map, their room, match and facts (o.place), and how every figure is carved
  const PL_FILE = path.join(C, 'story', 'places.json'), FIG_FILE = path.join(C, 'story', 'figures.json');
  const places = fs.existsSync(PL_FILE) && keep(PL_FILE) ? readJSON(PL_FILE).places : {};
  data.figures = fs.existsSync(FIG_FILE) && keep(FIG_FILE) ? readJSON(FIG_FILE).figures : {};
  for (const id of Object.keys(opp)) if (places[id]) opp[id].place = places[id];
  data.story = { about: chapters.about, chapters: chapters.chapters.map(ch => Object.assign({}, ch, {
    opponents: ch.opponents.filter(s => opp[s.id]).map(s => opp[s.id]) })) };
  for (const f of files(path.join(C, 'story', 'scenes'))) if (keep(f)) data.scenes[path.basename(f, '.json')] = readJSON(f).scenes;
  // (v4.6) the site's own parody rivals as a Boss round, open from the start (content/site.json story.rivals)
  const R = site.story && site.story.rivals;
  if (R){
    const PL = require('../site/parody-lines.js').LINES, CH = require('../site/characters.js');
    const opps = R.opponents.filter(o => PL[o.id] && CH.costumeMap[o.id]).map(o => ({ id: o.id, chapter: 0, rating: o.rating,
      name: CH.costumeMap[o.id].name, title: o.title, voice: o.id, parody: true, parody_note: CH.PARODY_NOTE,
      quirks: o.quirks, lines: PL[o.id], look: { body: 'm' }, place: places[o.id] }));
    data.story.chapters.unshift(Object.assign({}, R.chapter, { opponents: opps }));
    data.scenes[R.chapter.id] = R.scenes;
  }
  for (const f of files(path.join(C, 'battlepass'))) if (keep(f)) { const s = readJSON(f); data.battlepass[s.season.id] = s; }
  for (const f of files(path.join(C, 'bits'))) if (keep(f)) data.bits[path.basename(f, '.json')] = readJSON(f).bits.map(b => b.text);
  const shop = path.join(C, 'flavor', 'shop.json');
  if (fs.existsSync(shop)) data.flavor = readJSON(shop).items; // the shop lines go in even with an item missing (a new item)
  const out = (name, holds, data) => `// site/${name}: GENERATED by tools/content-pack.mjs from content/. Do not edit by hand: change content/ and run
// node tools/content-pack.mjs. ${holds} Left out because their check fails: ${left.length ? left.join(', ') : 'nothing'}.
;(function(root, factory){
  var pack = factory();
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = pack;
  else { root.SquarelessContent = pack; (root.SquarelessContentHooks || []).forEach(function(f){ try { f(pack); } catch (e) {} }); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var DATA = ${JSON.stringify(data)};
  DATA.kitArt = [
${kitFiles.map(f => '    { id: ' + JSON.stringify(path.basename(f, '.js')) + ', pieces: ' + code(f).split('\n').join('\n    ') + ' }').join(',\n')}
  ];
  DATA.introArt = [].concat(
${introFiles.map(f => '    ' + code(f).split('\n').join('\n    ')).join(',\n')}
  );
  return DATA;
});
`;
  const src = out('content-pack.js', 'Holds the factory\'s piece kits and intros (code), the story mode, the battle pass,\n// jokes and Shop lines.', data);
  // most pages show kits, intros and jokes only, and the story is two thirds of the pack
  const { story, scenes, battlepass, figures, ...rest } = data, items = out('content-items.js', 'content-pack.js without the story mode and the battle pass:\n// piece kits, intros, jokes and Shop lines, for the pages that show no story.',
    Object.assign(rest, { site: Object.assign({}, site, { story: undefined }) }));
  return { src, items, left };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const { src, items, left } = build(), all = [[OUT, src], [OUT2, items]];
  for (const [file, text] of all){
    const name = rel(file);
    if (process.argv.includes('--check')){
      const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (now !== text){ console.log(name + ' is out of date: run node tools/content-pack.mjs'); process.exitCode = 1; }
      else console.log(name + ' is up to date');
    } else {
      fs.writeFileSync(file, text);
      console.log(`wrote ${name} (${(text.length / 1024).toFixed(0)} KB)` + (left.length ? `; left out: ${left.join(', ')}` : ''));
    }
  }
}
