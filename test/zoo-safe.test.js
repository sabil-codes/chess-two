// Nobody in the zoo is ever lost (the owner, Dec 28): however long nobody looks in, the animals get hungry, muddy and sad, and that is all.
// Years away in one go and in many visits, every zoo ever saved, animals an older version had left nearly gone, a meal and a game that put
// it right, eggs that wait, and no word on the page that says or hints anything else.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const H = Z.HOUR, D = Z.DAY, T0 = 1750000000000, DIR = path.join(__dirname, '..', 'zoo'), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), copy = o => JSON.parse(JSON.stringify(o));
const who = s => s.animals.map(a => a.id).sort((x, y) => x - y);
function safe(s, ids, tag){
  assert.deepEqual(ids.filter(id => !s.animals.some(a => a.id === id && a.alive !== false)), [], tag + ': everybody is here'); assert.ok(!s.events.some(e => e.k === 'farewell'), tag + ': no goodbye');
  for (const a of s.animals) if (a.alive){ assert.ok(a.health >= 60 && a.health <= 100, tag + ': health ' + a.health); assert.notEqual(Z.mood(a), 'wilting'); for (const k of ['food', 'joy', 'clean']) assert.ok(a[k] >= 0 && a[k] <= 100, tag + ': ' + k); }
}

test('alone for a very long time, all at once or with a look in now and then, nobody is lost', () => {
  for (const [name, gap, visits] of [['one year away', 365 * D, 1], ['a look every two weeks for four years', 14 * D, 104], ['a look every day for a year, and nothing done', D, 365], ['the page left open: every ten minutes for two weeks', H / 6, 2016], ['every hour for two months', H, 1440]]){
    const s = Z.newState(T0, 'H'), ids = who(s); let t = T0; for (let i = 0; i < visits; i++){ t += gap; Z.tick(s, t); safe(s, ids, name); }
    assert.equal(s.memorial.length, 0); for (const a of s.animals){ assert.ok(a.food < 25 && a.joy < 25, name + ': hungry and sad'); assert.ok(a.sick || ['hungry'].includes(Z.mood(a)), name + ': ' + Z.mood(a)); }
  }
});
test('hunger and sadness never touch health, and a week away brings no more colds than a day does', () => {
  const s = Z.newState(T0, 'H'); for (const a of s.animals) Object.assign(a, { food: 0, joy: 0, clean: 60, health: 80, sick: false }); Z.tick(s, T0 + 10 * H); for (const a of s.animals) assert.equal(a.health, 100, 'it even rests');
  const colds = gap => { let n = 0; for (let i = 0; i < 60; i++){ const z = Z.newState(T0 + i * 977 * H, 'H'); for (const a of z.animals) Object.assign(a, { sick: false, clean: 20 }); Z.tick(z, z.last + gap); n += z.animals.filter(a => a.sick).length; } return n; };
  const day = colds(D); assert.ok(day > 60, 'colds are still caught: ' + day); assert.equal(colds(7 * D), day); assert.equal(colds(14 * D), day);
  const clean = Z.newState(T0, 'H'); for (const a of clean.animals) Object.assign(a, { sick: false, clean: 100, food: 100, joy: 100 }); Z.tick(clean, T0 + 14 * D); assert.ok(clean.animals.every(a => !a.sick), 'a clean zoo left for two weeks has no colds at all');
});
test('a favourite meal and a game, and each is itself again, however long it was', () => {
  const s = Z.newState(T0, 'H'); let t = T0; for (let i = 0; i < 20; i++) Z.tick(s, t += 14 * D);
  for (const a of s.animals){ const go = q => { const r = Z.act(s, Object.assign({ id: a.id }, q), t); assert.ok(r.ok, r.error); }; if (a.sick) go({ type: 'medicine' }); const f = [...Z.likesOf(a)].find(x => x !== 'milk' || a.stage === 0); go({ type: 'feed', food: f }); go({ type: 'play' }); assert.ok(a.food >= 25 && a.joy >= 25, a.sp + ' ' + a.food + ' ' + a.joy); go({ type: 'bathe' }); assert.ok(['ok', 'happy'].includes(Z.mood(a)), Z.mood(a)); }
});
test('a cold is still a cold: it is felt, medicine mends it, and it never gets worse than that', () => {
  const s = Z.newState(T0, 'H'), a = s.animals.find(x => x.sick); assert.ok(a); for (let i = 1; i < 60; i++) Z.tick(s, T0 + i * D); assert.ok(a.sick && a.health === 70 && Z.mood(a) === 'sick'); assert.ok(Z.act(s, { type: 'medicine', id: a.id }, s.last).ok); assert.ok(!a.sick && a.health > 90);
});
test('whoever was fading in an older version is safe the moment this one loads, and nothing else is changed', () => {
  for (const hp of [0.01, 1, 5, 34, 59, null, undefined, NaN]){ const s = Z.newState(T0, 'H'), was = copy(s); s.animals.forEach(a => { a.health = hp; a.food = a.joy = a.clean = 0; }); Z.upgrade(s); safe(s, who(was), 'health ' + hp); Z.tick(s, T0 + 30 * D); safe(s, who(was), 'later'); }
  const h = Z.newState(T0, 'H'); h.animals[0].health = 83; Z.upgrade(h); assert.equal(h.animals[0].health, 83);
});
test('every zoo ever saved, left alone for years: the same animals, and whoever an older version had let go is home', () => {
  for (const [name, o] of Object.entries(OLD)) for (const low of [false, true]){
    const s = copy(o.state); if (low) for (const a of s.animals){ a.health = 0.5; a.food = 0; a.sick = true; } const ids = s.animals.filter(a => a.alive !== false).map(a => a.id); s.memorial = (s.memorial || []).concat({ name: 'Old Tom', kind: 'Owl', genes: Z.speciesGenes('owl', 'x'), stage: 2, at: 5 }); const arc = s.story.arc, first = s.first && s.first.on;
    let t = s.last; for (let i = 0; i < 60; i++){ t += 14 * D; Z.tick(s, t); } safe(s, ids, name); assert.equal(s.animals.filter(a => a.name === 'Old Tom').length + s.memorial.length, 1, name); if (!first && ids.length < 20) assert.equal(s.memorial.length, 0, name); assert.equal(s.story.arc, arc);
  }
});
test('an egg waits for room instead of being lost', () => {
  const s = Z.newState(T0, 'H'), one = s.animals[0]; while (s.animals.length < 22) s.animals.push(Object.assign(copy(one), { id: s.nextId++ })); s.eggs.push({ id: s.nextId++, genes: Z.speciesGenes('duck', 'egg'), parents: [], laid: T0, hatch: T0 + H });
  Z.tick(s, T0 + 5 * D); assert.equal(s.eggs.length, 1); assert.equal(s.animals.length, 22); s.animals.pop(); Z.tick(s, T0 + 5 * D + H); assert.equal(s.eggs.length, 0); assert.equal(s.animals.length, 22);
});
test('no page says or hints that an animal can be lost, and nobody is blamed for being away', () => {
  for (const f of fs.readdirSync(DIR).filter(f => /\.(js|html)$/.test(f) && !/^(doc|mind|words)/.test(f))) for (const [i, l] of fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').entries()) assert.doesNotMatch(l, /days can be lost|animals? can be lost|check in every day|look in once a day|look in on the others|nobody wilts|Wilting!|needs care now|it needs care, and soon|nobody came to look/i, f + ':' + (i + 1));
  const sim = fs.readFileSync(path.join(DIR, 'sim.js'), 'utf8'); assert.doesNotMatch(sim, /memorial\.push|alive = false/); assert.match(fs.readFileSync(path.join(DIR, 'first.js'), 'utf8'), /nobody is ever lost/);
});
