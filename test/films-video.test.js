// The films' videos (v4.17): site/origins and site/homecoming play pictures made ahead of time by tools/films/video.mjs, at 60 a second,
// on one framework (site/film-video.js), loaded whole before they start. The videos must be there, as long as the film, and made from the film.js, places.js or men.js and art that
// are there now (a stale video would show another film under the words). The players keep the live canvas as the fallback.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const S = require('../tools/films/stamp.cjs'), read = f => fs.readFileSync(path.join(S.SITE, f), 'utf8');
const FILMS = { origins: require('../site/origins/film.js'), homecoming: require('../site/homecoming/film.js') };

for (const [name, F] of Object.entries(FILMS)) {
  test(`${name}: all three videos are there, as long as the film, made from the film as it is now`, () => {
    const j = JSON.parse(read(`${name}/film-video.json`));
    assert.equal(j.source, S.source(name), `site/${name} changed after its videos were made: run tools/films/video.mjs for film-wide.mp4 and film-tall.mp4 (see AGENTS.md)`);
    for (const [f, w, h] of [['film-wide.mp4', 1920, 1080], ['film-small.mp4', 1280, 720], ['film-tall.mp4', 720, 1280]]) {
      const file = path.join(S.SITE, name, f), info = j.files[f]; assert.ok(fs.existsSync(file) && info, f);
      assert.deepEqual([info.w, info.h, info.fps], [w, h, 60], f);
      const s = S.mp4Seconds(file); assert.ok(Math.abs(s - F.DUR) < .1, `${f} is ${s} s, the film ${F.DUR} s`);
      assert.ok(fs.statSync(file).size < 95e6, `${f} stays under GitHub's 100 MB file limit`);
    }
  });
  test(`${name}: the player plays the video and falls back to the live canvas`, () => {
    const p = read(`${name}/player.js`);
    assert.match(p, new RegExp(`VIDEO = '/${name}/film-'`)); assert.match(p, /SqFilmVideo\.pick\(c\.box\)/); assert.match(p, /SqFilmVideo\.preload\(src/); assert.match(p, /SqFilmVideo\.gameFit\(c, /);
    assert.match(p, /function toLive\(c\)/); assert.match(p, /addEventListener\('error'/); assert.match(p, /c\.vwait && now\(\) - c\.vwait > 6/);
    assert.match(p, /c\.v && !c\.(game|live)\b/, 'the video is the clock while it plays');
    assert.match(p, /Math\.floor\(t \* 30\) \/ 30/, 'the live fallback draws on a steady grid');
  });
}
test('the framework: H.264 or the live canvas, three cuts, the whole file before the start, the game sized to keep 60 a second', () => {
  const f = read('film-video.js');
  assert.match(f, /canPlayType\('video\/mp4; codecs="avc1/); for (const k of ['wide', 'small', 'tall']) assert.match(f, new RegExp(`'${k}'`));
  assert.match(f, /getReader\(\)/); assert.match(f, /createObjectURL/); assert.match(f, /function gameFit/);
  for (const n of Object.keys(FILMS)) assert.match(read('story/page.js'), new RegExp(`script\\('/film-video\\.js'\\)\\.then\\(\\(\\) => script\\('/${n}/`));
});
test('the Films page and its own group in the menu', () => {
  const h = read('films.html'), j = read('films.js'), m = read('site.js');
  for (const n of Object.keys(FILMS)){ assert.match(h, new RegExp(`id="${n}"`)); assert.match(h, new RegExp(`data-film="${n}"`)); assert.ok(fs.existsSync(path.join(S.SITE, 'films', n + '.webp'))); assert.match(j, new RegExp(`'/${n}/player\\.js'`)); }
  assert.match(j, /'\/film-video\.js'/); assert.match(m, /\['Films', \[\['\/films#homecoming'/);
});
test('homecoming: the live sky after your game lasts until the held position has gone from the film', () => {
  const F = FILMS.homecoming, src = read('homecoming/film.js'), live = +read('homecoming/player.js').match(/LIVE_END = ([\d.]+)/)[1];
  const k = +src.match(/MOVE = \{[^}]*k: ([\d.]+)/)[1], after = +src.match(/after = t > ([\d.]+)/)[1];
  assert.ok(live >= F.POV + k + 6 && live >= after, `LIVE_END ${live} must be after the held position fades (${F.POV + k + 6}) and the film moves on (${after})`);
});
