// Extras (site/extras.html): the joke content is kept, but nobody meets it without turning it on. The plain site stays plain.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const A = require('../site/avatars.js'), { buddyLook } = require('../server/shop.js');

test('the front pages and menus never mention the joke modes; the footer has one quiet link', () => {
  for (const f of ['index', 'play', 'shop', 'battlepass', 'story', 'character']) assert.ok(!/deep.?fried/i.test(read(`site/${f}.html`)), f);
  const js = read('site/site.js'), menu = js.slice(js.indexOf('const SECTIONS'), js.indexOf('function siteMenu'));
  assert.ok(!/deep-fried|extras/.test(menu)); assert.match(js, /link\('\/extras', 'Extras'\)/);
  const page = read('site/extras.html'); assert.match(page, /href="\/deep-fried"/);
  for (const k of ['rivals', 'jokes', 'tiers']) assert.match(page, new RegExp(`data-extra="${k}"`));
});

test('nothing on the site still uses the old tier names in plain view', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '../site')).filter(f => f.endsWith('.html') && f !== 'extras.html')) assert.ok(!/\b(Chud|Normie)\b/.test(read('site/' + f)), f);
  assert.ok(![...A.TIERS.map(t => t.name + t.blurb), ...A.STEPS.map(s => s.label), ...A.TITLES.map(t => t.name)].some(s => /chud|normie|loser/i.test(s)));
});

function browser(extras, file){
  const w = { document: {}, localStorage: { getItem: k => k === 'squareless-extras' ? extras : null } }; w.globalThis = w;
  vm.runInNewContext(read(file), w); return w;
}
test('the first names come back only for a player who asked, and thresholds stay the same', () => {
  const off = browser(null, 'site/avatars.js').ChessTwoAvatars, on = browser('{"tiers":true}', 'site/avatars.js').ChessTwoAvatars;
  assert.equal(off.STEPS[0].label, 'Novice'); assert.equal(on.STEPS[0].label, 'Chud'); assert.equal(on.STEPS[2].label, 'Normie II');
  assert.equal(on.tierLabel('Club Player I'), 'Normie I'); assert.equal(on.tierLabel('Master II'), 'Master II'); assert.equal(off.tierLabel('Club Player I'), 'Club Player I');
  assert.equal(JSON.stringify(on.STEPS.map(s => s.wins)), JSON.stringify(off.STEPS.map(s => s.wins)));
  assert.deepEqual(A.TIERS.map(t => t.wins), [0, 1, 5, 15, 40, 100, 250]);
  assert.equal(browser('broken', 'site/avatars.js').ChessTwoAvatars.STEPS[0].label, 'Novice');
});

test('simulated players never wear a parody character', () => {
  for (let i = 0; i < 400; i++) assert.equal(buddyLook(null, { is_bot: 1, username: 'player' + i, games_turns: i, games_realtime: 0 }).skin, '');
});

test('the computer plays as itself unless the rivals are on or a link asks for one', () => {
  const game = read('chess-two/index.html');
  assert.match(game, /let RIVAL = ''; try \{ if \(extra\('rivals'\)\)/);
  assert.match(game, /where === 'tips' \|\| extra\('jokes'\)/);
  assert.match(read('site/play.html'), /class="vs-riv"[^>]* hidden>/);
});

test('a tip is a sentence, not a joke about pucks', () => {
  for (const b of JSON.parse(read('content/bits/tips.json')).bits) assert.ok(!/puck|\u2014/i.test(b.text), b.text);
});
