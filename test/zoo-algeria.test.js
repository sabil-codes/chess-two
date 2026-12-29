// The zoo's Algerian side (zoo/alg-*.js, music-algeria.js, the moon's calendar in places.js): its days, its manners, and that every
// file is both on the page and served. What it draws is run in test/zoo-page.test.js, its tunes in test/zoo-music.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const P = require('../zoo/places.js');
const DIR = path.join(__dirname, '..', 'zoo'), src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const NEW = ['alg-art.js', 'alg-places.js', 'alg-house.js', 'alg-out.js', 'music-algeria.js'];
const day = ms => new Date(ms).toISOString().slice(0, 10);

test('the moon\u2019s calendar: Ramadan and both Eids within a day of the dates that were kept or are expected', () => {
  // first day of Ramadan, Eid al-Fitr, Eid al-Adha. The table can be a day off from what the eye sees, so a day is allowed
  for (const [y, r, f, a] of [[1445, '2024-03-11', '2024-04-10', '2024-06-16'], [1446, '2025-03-01', '2025-03-31', '2025-06-06'], [1447, '2026-02-18', '2026-03-20', '2026-05-27'], [1448, '2027-02-08', '2027-03-10', '2027-05-16']])
    for (const [m, d, want] of [[9, 1, r], [10, 1, f], [12, 10, a]]) assert.ok(Math.abs(P.moonDay(y, m, d) - Date.parse(want)) <= Z.DAY, `${want} is ${day(P.moonDay(y, m, d))}`);
  // every year from 2026 to 2060 has its evenings, they end with Eid, and no day is two things
  for (let t = Date.parse('2026-01-01T17:00Z'), was = '', n = 0; t < Date.parse('2060-01-01'); t += Z.DAY){
    const m = P.mood(t); if (m === 'eid' && was !== 'eid') assert.ok(n >= 28 && n <= 30, day(t) + ' after ' + n); n = m === 'ramadan' ? n + 1 : 0; if (was === 'ramadan') assert.ok(m === 'ramadan' || m === 'eid', day(t)); was = m;
  }
});

test('Eid comes every year on its own key, also in a year that has two', () => {
  const keys = new Map(); for (let t = Date.parse('2026-01-01T17:00Z'); t < Date.parse('2067-01-01'); t += Z.DAY){ const f = P.festival(t); if (f && f.id === 'eid') keys.set(f.key, (keys.get(f.key) || 0) + 1); }
  assert.ok(keys.size >= 41, String(keys.size)); for (const [k, n] of keys) assert.equal(n, 4, k);
});

test('Ramadan and the second Eid are a mood and nothing to win', () => {
  for (const f of P.FESTIVALS) assert.doesNotMatch(f.id + f.name, /ramadan|adha/i);
  const s = Z.newState(Date.parse('2027-02-20T23:00Z'), 'K'), t = Date.parse('2027-02-21T00:30Z'); assert.equal(P.mood(t), 'ramadan'); const h = s.hearts; Z.tick(s, t); assert.equal(s.hearts, h); assert.ok(!s.fest || s.fest.id !== 'ramadan');
});

test('the manners: no writing in any drawing, and nothing holy used as decoration, a sound or a prize', () => {
  for (const f of NEW){ const t = src(f); assert.doesNotMatch(t, /fillText|strokeText/, f); assert.doesNotMatch(t, /[\u0600-\u06ff\u2d30-\u2d7f]/, f + ' holds letters, which would need shaping and a reader'); if (f !== 'alg-art.js') assert.doesNotMatch(t.replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, ''), /\b(allah|quran|koran|adhan|azan|prophet|hadith|muezzin|prayer|pray)\b/i, f); }
  for (const l of [P.OUTDOOR, Z.DECOR, P.FESTIVALS]) for (const d of l) assert.doesNotMatch(JSON.stringify(d), /quran|adhan|prophet|hadith|prayer|mosque|minaret|genie|camel/i, d.id);
});

test('every new file is on the page, before the page needs it, and served', () => {
  const html = src('index.html'), server = fs.readFileSync(path.join(__dirname, '..', 'server', 'zoo.js'), 'utf8'), at = f => html.indexOf(`/zoo/${f}"`);
  for (const f of NEW){ assert.ok(at(f) > 0, f); assert.ok(server.includes(`'${f}'`), f); assert.ok(at(f) < at('game.js'), f); } assert.ok(at('music-algeria.js') > at('music.js'));
});

test('what a holiday asks to be put outdoors it gives first, and there is a place for it', () => {
  for (const f of P.FESTIVALS){ assert.ok(P.BY_OUT[f.gives], f.id); assert.ok(P.BY_OUT[f.prize], f.id); for (const st of f.steps || []) if (st.out) assert.equal(st.out, f.gives, f.id); }
});
