// The story cutscenes (site/cutscene.js) and their use on the story page: every chapter has scenes to play, each
// scene has a picture on the overnight art list, and the story page offers "Watch the story" and plays the intro once.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const P = require(path.join(ROOT, 'site', 'content-pack.js'));

test('every chapter has scenes, and every scene has a picture on the art list', () => {
  const art = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'art', 'studio-art.json'), 'utf8')).assets.map(a => a.id));
  for (const ch of P.story.chapters){
    const list = P.scenes[ch.id] || [];
    assert.ok(list.length >= 1, ch.id + ' has scenes');
    for (const sc of list){ assert.ok(art.has('scenes/' + sc.id), sc.id + ' is on the art list'); assert.ok(sc.lines.length, sc.id + ' has lines'); }
    for (const o of ch.opponents) assert.ok(art.has('poses/' + o.id + '-intro') && art.has('portraits/' + o.id), o.id + ' has a portrait and an entrance pose');
  }
});

test('the story page plays cutscenes: a Watch button per chapter, the intro once, quiet scene below while one plays', () => {
  const html = fs.readFileSync(path.join(ROOT, 'site', 'story.html'), 'utf8');
  assert.match(html, /<script src="\/cutscene.js" defer><\/script>/);
  assert.match(html, /data-watch=/);
  assert.match(html, /if \(intro && !seen\(x\.ch\.id\)\)\{ markSeen\(x\.ch\.id\); cinematic\(x\.ch, \[intro\]\); \}/);
  assert.match(html, /const quiet = window\.SquarelessCutscene && SquarelessCutscene\.playing\(\);/);
  const cs = fs.readFileSync(path.join(ROOT, 'site', 'cutscene.js'), 'utf8');
  assert.match(cs, /prefers-reduced-motion/, 'motion can be turned down');
  assert.doesNotMatch(cs, /data-act=/, 'its buttons never look like the scene dialog\'s (the browser check clicks those)');
});
