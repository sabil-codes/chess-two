// The mess hall (zoo/hall.js): one pot feeds every animal, wherever it lives, however the cooking went; the server works out the stars and the
// hearts; feeding by hand keeps its point; and no old save loses anything. The whole page is played in test/zoo-page.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const Z = require('../zoo/sim.js'), R = require('../zoo/hall.js');
const T0 = new Date(2026, 11, 29, 12).getTime(), H = 36e5, copy = x => JSON.parse(JSON.stringify(x)), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
const WHERE = ['yard', 'house', 'beach', 'forest', 'nursery', 'greenhouse', 'meadow'], act = (s, a, t) => Z.act(s, a, t);
function zoo(n, food = 20){
  const s = Z.newState(T0, 'Hanan'), kinds = Z.SPECIES.map(k => k.id); if (s.first) s.first.on = false; while (s.animals.length < n) s.animals.push(Object.assign(copy(s.animals[0]), { id: s.nextId++, name: 'Pip' + s.nextId, sp: kinds[s.animals.length % kinds.length], genes: Z.speciesGenes(kinds[s.animals.length % kinds.length], 'z' + s.nextId) })); s.animals.length = n;
  s.animals.forEach((a, i) => Object.assign(a, { food, joy: 40, clean: 60, health: 100, sick: false, stage: i % 3, where: WHERE[i % WHERE.length], nature: Z.NATURES[i % 6].id })); s.last = T0; return s;
}
function cook(s, t, part = 100, picks = ['fruit', 'greens', 'honey']){ const a = act(s, { type: 'hall-start', picks }, t); assert.ok(a.ok, a.error); return act(s, { type: 'hall-end', round: a.round, cut: part, stir: part, pour: part }, t + 40000); }

test('one pot feeds every animal in a full zoo, wherever it lives and whether it is ill, and nobody is moved', () => {
  for (const n of [1, 8, 22, 30]) for (const part of [0, 40, 70, 100]){
    const s = zoo(n); for (let i = 1; i < n; i += 4) Object.assign(s.animals[i], { sick: true, ill: 'sniffles', health: 60 }); const was = s.animals.map(a => [a.id, a.name, a.where, a.stage, a.sick]), r = cook(s, T0 + 1000, part), stars = R.starsOf(part, part, part);
    assert.ok(r.ok, r.error); assert.equal(r.stars, stars); assert.equal(r.who.length, n); assert.equal(s.animals.length, n);
    for (const a of s.animals){ assert.ok(a.food >= R.FULL[stars] - 0.2, `${a.name} has ${a.food}`); assert.ok(a.joy > 40); } assert.deepEqual(s.animals.map(a => [a.id, a.name, a.where, a.stage, a.sick]), was);
  }
});

test('a pot that went wrong still feeds everybody, a good one feeds and cheers them more, and nobody is ever worse off for it', () => {
  const by = [0, 40, 70, 100].map(p => { const s = zoo(6); cook(s, T0 + 1000, p); return s.animals.map(a => [a.food, a.joy]); });
  for (let k = 1; k < 4; k++) by[k].forEach((v, i) => { assert.ok(v[0] > by[k - 1][i][0]); assert.ok(v[1] > by[k - 1][i][1]); });
  for (const food of [0, 50, 79, 85, 96, 100]) for (const p of [0, 100]){ const s = zoo(5, food); cook(s, T0 + 1000, p); for (const a of s.animals) assert.ok(a.food >= Math.min(100, food) - 0.3 && a.food <= 100, food + ' to ' + a.food); }
});

test('the plain way: no game, everybody fed, no hearts, and never when all of them are full', () => {
  const s = zoo(24), was = s.hearts, r = act(s, { type: 'hall-quick' }, T0 + 1000); assert.ok(r.ok, r.error); assert.equal(s.hearts, was); assert.ok(s.animals.every(a => a.food >= 74.9)); assert.equal(Object.keys(s.hall.soups).length, 0);
  assert.equal(act(zoo(4, 100), { type: 'hall-quick' }, T0 + 10).ok, false);
});

test('hearts: never by the stars, never more than twice a day, never as much as feeding by hand, and again tomorrow', () => {
  const pay = p => { const s = zoo(9), was = s.hearts; cook(s, T0 + 1000, p); return s.hearts - was; }; assert.equal(pay(0), pay(100)); assert.equal(pay(0), 5);
  const big = zoo(30), w0 = big.hearts; cook(big, T0 + 1000); assert.equal(big.hearts - w0, R.PAYS.most);
  const s = zoo(9), got = []; for (let i = 0; i < 4; i++){ s.animals.forEach(a => { a.food = 10; }); const was = s.hearts; assert.ok(cook(s, T0 + (i + 1) * 60000).ok); got.push(s.hearts - was); } assert.deepEqual(got, [5, 5, 0, 0]);
  s.animals.forEach(a => { a.food = 10; }); const was = s.hearts; cook(s, T0 + 24 * H); assert.ok(s.hearts - was >= 5, 'the next day');
  const full = zoo(9, 95), f0 = full.hearts; cook(full, T0 + 1000); assert.equal(full.hearts, f0, 'nobody came hungry');
  const hand = zoo(9), h0 = hand.hearts; for (const a of hand.animals) act(hand, { type: 'feed', id: a.id, food: 'berries' }, T0 + 1000); assert.ok(hand.hearts - h0 > 5, 'by hand pays more');
});

test('a favourite is noticed but grants no wish and counts as no treat', () => {
  const s = zoo(12), was = copy(s.stats), r = cook(s, T0 + 1000, 100, ['fish', 'berries', 'honey']); assert.ok(r.who.some(w => w.loved)); assert.equal((s.stats.favourite || 0), was.favourite || 0); assert.equal(s.stats.hall, 1); assert.equal(s.stats.hallcook, 1);
});

test('the server believes nothing: odd picks, odd marks, a pot never started, one served twice, too quick, or gone cold', () => {
  const s = zoo(5), no = (a, t = T0 + 60000) => { const was = copy([s.hearts, s.animals.map(x => x.food > 30)]), r = act(s, a, t); assert.equal(r.ok, false, JSON.stringify(a)); assert.equal(typeof r.error, 'string'); assert.deepEqual([s.hearts, s.animals.map(x => x.food > 30)], was); };
  for (const picks of [undefined, null, 'fish', [], ['fish'], ['fish', 'fish', 'bugs'], ['fish', 'bugs', 'constructor'], ['fish', 'bugs', 'honey', 'greens'], [1, 2, 3], { length: 3 }]) no({ type: 'hall-start', picks });
  no({ type: 'hall-end', round: 1, cut: 100, stir: 100, pour: 100 }); no({ type: 'hall-nothing' }); let r = act(s, { type: 'hall-start', picks: ['fish', 'bugs', 'honey'] }, T0); assert.ok(r.ok);
  for (const v of [undefined, null, -1, 101, 1.5, NaN, '90', Infinity, {}]) no({ type: 'hall-end', round: r.round, cut: v, stir: 90, pour: 90 }); no({ type: 'hall-end', round: r.round + 1, cut: 1, stir: 1, pour: 1 }); no({ type: 'hall-end', round: r.round, cut: 90, stir: 90, pour: 90 }, T0 + 2000);
  assert.ok(act(s, { type: 'hall-end', round: r.round, cut: 90, stir: 90, pour: 90 }, T0 + 60000).ok, 'and the real one still counts'); s.animals.forEach(a => { a.food = 10; }); no({ type: 'hall-end', round: r.round, cut: 90, stir: 90, pour: 90 }, T0 + 61000);
  r = act(s, { type: 'hall-start', picks: ['fish', 'bugs', 'honey'] }, T0 + 62000); no({ type: 'hall-end', round: r.round, cut: 90, stir: 90, pour: 90 }, T0 + 9 * H);
});

test('twenty soups, each with a name of its own, kept with the best it ever was', () => {
  const all = []; for (const a of R.POT) for (const b of R.POT) for (const c of R.POT) if (a < b && b < c) all.push([a, b, c]); assert.equal(all.length, 20); assert.equal(Object.keys(R.SOUPS).length, 20); assert.equal(new Set(Object.values(R.SOUPS).flat()).size, 40);
  const s = zoo(3); let t = T0; for (const p of all){ t += 60000; const r = cook(s, t, 100, p); assert.ok(r.ok && r.isNew && r.name, p.join()); } assert.equal(Object.keys(s.hall.soups).length, 20); assert.equal(cook(s, t + 60000, 0, all[0]).isNew, false); assert.equal(s.hall.soups[R.keyOf(all[0])], 3, 'a worse one takes nothing away');
});

test('closed only on the guided first day', () => {
  const s = zoo(3); s.first = { on: true, met: [], seen: {} }; assert.equal(act(s, { type: 'hall-quick' }, T0 + 10).ok, false); s.first.on = false; assert.ok(act(s, { type: 'hall-quick' }, T0 + 20).ok);
});

test('every zoo ever saved can use it, a broken hall in a save is mended, and all that was there stays', () => {
  for (const [name, { at, state }] of Object.entries(OLD)) for (const hall of [undefined, null, 7, [], { day: 'x', soups: 3, n: null }]){
    const s = copy(state); if (hall !== undefined) s.hall = hall; Z.upgrade(s); if (s.first) s.first.on = false; const was = copy([s.animals.map(a => [a.id, a.name, a.xp, a.where]), s.decor, s.story, s.coats]), n = s.animals.filter(a => a.alive).length; if (!n) continue;
    s.animals.forEach(a => { a.food = 30; }); s.last = at; const r = cook(s, at + 1000, 100); assert.ok(r.ok, name + ': ' + r.error); assert.equal(r.who.length, n); assert.ok(s.animals.every(a => !a.alive || a.food >= 99), name); assert.deepEqual([s.decor, s.coats], was.slice(1, 2).concat([was[3]])); s.animals.forEach((a, i) => { assert.equal(a.name, was[0][i][1]); assert.equal(a.where, was[0][i][3]); assert.ok(a.xp >= was[0][i][2]); });
    assert.deepEqual(copy(Z.upgrade(copy(s))).hall, copy(s).hall, 'and loads again the same');
  }
});
