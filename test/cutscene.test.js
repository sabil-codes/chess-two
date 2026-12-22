// The story films (site/story/) and the comic-strip cutscenes that stand in for them without WebGL: every chapter has
// scenes, every one of them can be staged (a room, a cast, a place and a year), and the page offers them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const P = require(path.join(ROOT, 'site', 'content-pack.js'));

const read = f => fs.readFileSync(path.join(ROOT, ...f.split('/')), 'utf8');

test('every chapter has an intro, a scene before each match and an ending, and each can be staged', () => {
  const sets = read('site/story/sets.js'), film = read('site/story/film.js'), pieces = read('site/story/pieces.js');
  for (const ch of P.story.chapters){
    const list = P.scenes[ch.id] || []; assert.ok(list.some(s => s.when === 'intro'), ch.id + ' has an intro');
    if (!ch.always) assert.ok(list.some(s => s.when === 'outro'), ch.id + ' has an ending');
    for (const o of ch.opponents){
      assert.ok(list.some(s => s.when === 'before' && s.opponent === o.id), o.id + ' has a scene');
      assert.ok(P.figures[o.id], o.id + ' is carved'); assert.ok(o.place && o.place.city && o.place.year, o.id + ' has a place and a year');
      assert.match(sets, new RegExp('D\\.' + o.place.set + ' = '), o.id + ': the room ' + o.place.set + ' exists');
      assert.ok(pieces.includes(o.place.style), o.id + ': the chess set ' + o.place.style + ' exists');
      const face = path.join(ROOT, 'site', 'story', 'faces', o.id + '.webp'); assert.ok(fs.existsSync(face) && fs.statSync(face).size > 1000, o.id + ' has a portrait');
    }
    for (const sc of list) for (const l of sc.lines) if (l.cam) assert.ok(film.includes(`case '${l.cam}'`), sc.id + ': camera ' + l.cam);
  }
  for (const id of ['pada', 'player', 'curator']) assert.ok(P.figures[id], id);
});

test('every fact on the map has a source and says when it is a legend or still debated', () => {
  let n = 0; const src = read('content/story/SOURCES.md');
  for (const ch of P.story.chapters) if (!ch.always) for (const o of ch.opponents){ assert.ok(o.place.facts.length >= 3, o.id); for (const f of o.place.facts){ n++; assert.match(f.url, /^https:\/\//); assert.ok(['fact', 'legend', 'debated'].includes(f.tag)); assert.ok(src.includes(f.text), 'in SOURCES.md: ' + f.text); } }
  assert.ok(n > 150);
});

test('the story page: the map, a list of everyone, films that can be skipped, and a way through without 3D', () => {
  const html = read('site/story.html'), js = read('site/story/page.js'), film = read('site/story/film.js');
  for (const f of ['land', 'kit', 'stage', 'pieces', 'figures', 'sets', 'map', 'film']) assert.ok(html.includes(`<script type="c2/later" src="/story/${f}.js"></script>`), f); // after the list is up
  assert.ok(html.includes('<script src="/story/page.js" defer></script>'));
  assert.match(html, /<script src="\/cutscene.js" defer><\/script>/); assert.match(js, /SquarelessCutscene/, 'the comic strip stands in without WebGL');
  assert.match(html, /id="film-skip"/); assert.match(js, /data-watch=/); assert.match(js, /flatMap\(\)/);
  assert.match(film, /prefers-reduced-motion/, 'motion can be turned down');
  assert.match(html, /prefers-reduced-motion/);
});

test('without 3D the cutscenes still honour reduced motion', () => {
  const cs = read('site/cutscene.js'); assert.match(cs, /prefers-reduced-motion/);
  assert.doesNotMatch(cs, /data-act=/, 'its buttons never look like the story panel\'s (the browser check clicks those)');
});
