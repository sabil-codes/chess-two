// Whoever an older version of the zoo had let go comes home (the owner, Dec 29): once, with name, looks and age, well, and without
// changing anything that is there. Every zoo ever saved, a full one, one with eggs, a friend who is here already, clothes, the story.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const T0 = Date.parse('2026-12-29T15:00:00Z'), D = Z.DAY, copy = o => JSON.parse(JSON.stringify(o)), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
const lost = (sp, stage, name, at = T0 - 2 * D, seed = name + sp) => { const genes = Z.speciesGenes(sp, seed); return { name: name || Z.kindName({ genes, stage, sp }), kind: Z.kindName({ genes, stage, sp }), genes, stage, at }; };
const looks = g => { const c = copy(g); delete c.wear; delete c.build; return c; };

test('every zoo ever saved: they are back once, as they looked, and nothing else has moved', () => {
  for (const [name, o] of Object.entries(OLD)){
    const plain = copy(o.state), s = copy(o.state), gone = [lost('owl', 2, 'Old Tom'), lost('frog', 1, 'Bo'), lost('duck', 0, '')]; s.memorial = copy(gone); s.events.push({ k: 'farewell', name: 'Bo', genes: gone[1].genes, stage: 1 });
    const t = s.last + 1000; Z.tick(plain, t); Z.tick(s, t); const had = new Set(o.state.animals.map(a => a.id)), room = plain.animals.length + plain.eggs.length + 3 <= 22;
    assert.ok(!s.events.some(e => e.k === 'farewell'), name + ': no goodbye is shown');
    if (plain.first.on){ assert.deepEqual(s.memorial, gone, name + ': a new player finds their way round first'); continue; }
    if (!room) continue;
    const back = s.animals.filter(a => !had.has(a.id)); assert.equal(back.length, 3, name); assert.deepEqual(s.memorial, []);
    for (const g of gone){ const a = back.find(x => x.genes.sp === g.genes.sp); assert.ok(a, name); assert.equal(a.name, g.genes.sp === 'duck' ? '' : g.name); assert.equal(a.stage, g.stage); assert.deepEqual(looks(a.genes), g.genes); assert.ok(a.alive && !a.sick && a.health === 100 && a.food >= 90 && a.joy >= 90 && a.clean >= 90); assert.ok(Z.BY_NATURE[a.nature]); assert.equal(Z.mood(a), 'happy'); assert.ok(a.born >= Math.min(s.created, t) && a.born <= t); }
    assert.deepEqual(s.events.filter(e => e.k === 'home').map(e => e.ids.length), [3], name + ': one welcome');
    const rest = copy(s); rest.animals = rest.animals.filter(a => had.has(a.id)); rest.events = rest.events.filter(e => e.k !== 'home'); const base = copy(plain); base.events = base.events.filter(e => e.k !== 'farewell');
    for (const k of ['animals', 'eggs', 'hearts', 'homes', 'decor', 'outdoor', 'things', 'coats', 'stats', 'letters', 'home', 'monkey', 'bonds', 'events']) assert.deepEqual(rest[k], base[k], name + ': ' + k + ' is as it was'); assert.deepEqual([s.story.arc, s.story.step, s.story.done], [plain.story.arc, plain.story.step, plain.story.done], name);
    // loaded again, and saved and loaded again: nobody comes twice
    const n = s.animals.length; for (let i = 1; i < 6; i++) Z.tick(s, t + i * 1000); const again = copy(s); Z.tick(again, t + D); assert.equal(s.animals.length, n); assert.ok(again.animals.filter(a => a.name === 'Old Tom').length === 1 && new Set(again.animals.map(a => a.id)).size === again.animals.length, name);
  }
});
test('a full zoo: only free places are taken, one is kept for every egg, and the others come as soon as there is room', () => {
  const s = Z.newState(T0 - 9 * D, 'H'), one = s.animals[0]; s.last = T0; while (s.animals.length < 19) s.animals.push(Object.assign(copy(one), { id: s.nextId++ })); s.eggs.push({ id: s.nextId++, genes: Z.speciesGenes('duck', 'egg'), parents: [], laid: T0, hatch: T0 + 9 * D });
  s.memorial = ['A', 'B', 'C', 'D', 'E'].map(n => lost('owl', 1, n)); Z.tick(s, T0 + 1000); assert.equal(s.animals.length, 21); assert.deepEqual(s.memorial.map(m => m.name), ['C', 'D', 'E']); assert.equal(s.eggs.length, 1);
  Z.tick(s, T0 + 2000); assert.equal(s.animals.length, 21); s.animals.splice(0, 2); Z.tick(s, T0 + 3000); assert.deepEqual(s.animals.slice(-2).map(a => a.name), ['C', 'D']); assert.deepEqual(s.memorial.map(m => m.name), ['E']);
  Z.tick(s, T0 + 10 * D); assert.equal(s.eggs.length, 0, 'the egg had its place');
  const many = Z.newState(T0 - D, 'H'); many.memorial = Array.from({ length: 60 }, (_, i) => lost('frog', 2, 'F' + i)); Z.tick(many, T0); assert.equal(many.animals.length, 22); assert.equal(many.memorial.length, 43);
});
test('somebody who is here already is not made twice; what cannot be read is kept', () => {
  const s = Z.newState(T0 - D, 'H'), a = s.animals[1]; a.name = 'Bo'; const m = { name: 'Bo', kind: 'x', genes: copy(a.genes), stage: 0, at: T0 }; s.memorial = [m, lost('owl', 2, 'Tom'), lost('owl', 2, 'Tom')]; Z.tick(s, T0); assert.deepEqual(s.memorial, []); assert.equal(s.animals.length, 6); assert.equal(s.animals.filter(x => x.name === 'Tom').length, 1);
  const b = Z.newState(T0 - D, 'H'); b.memorial = [null, { name: 'Q' }, { name: 'Z', genes: { sp: 'dodo' }, stage: 1 }]; Z.tick(b, T0); assert.equal(b.animals.length, 5); assert.equal(b.memorial.length, 2);
});
test('clothes: it keeps its bow unless somebody else wears that one now, and a rare coat is not written down twice', () => {
  const e = Z.THINGS ? Z.THINGS.EXTRAS[0] : require('../zoo/things.js').EXTRAS[0], go = worn => { const s = Z.upgrade(Z.newState(T0 - D, 'H')), m = lost('owl', 2, 'Tom'); s.things.acc = { [e.id]: 1 }; m.genes.wear = { [e.slot]: e.id }; if (worn) s.animals[0].genes.wear = { [e.slot]: e.id }; s.memorial = [m]; Z.tick(s, T0); return s; };
  assert.equal(go(false).animals.at(-1).genes.wear[e.slot], e.id); const s = go(true); assert.equal(s.animals.at(-1).genes.wear, undefined); assert.equal(s.animals[0].genes.wear[e.slot], e.id);
  const c = Z.newState(T0 - D, 'H'), m = lost('owl', 0, 'Gold'); m.genes.morph = Z.MORPHS[0].id; c.coats = [{ morph: m.genes.morph, sp: 'owl', genes: m.genes, stage: 0, at: 1 }]; c.memorial = [m]; Z.tick(c, T0); assert.equal(c.coats.length, 1); assert.equal(c.animals.at(-1).genes.morph, m.genes.morph);
});
test('they go on as anybody does: they grow, eat, are named, and a visitor sees them', () => {
  const s = Z.newState(T0 - 9 * D, 'H'); s.memorial = [lost('frog', 1, 'Bo'), lost('duck', 0, '')]; Z.tick(s, T0); const [a, b] = s.animals.slice(-2); let t = T0;
  assert.ok(Z.act(s, { type: 'name', id: b.id, name: 'Pim' }, t).ok); for (let i = 0; i < 40; i++){ t += 6 * Z.HOUR; for (const x of [a, b]) for (const q of [{ type: 'feed', food: 'fruit' }, { type: 'play' }, { type: 'bathe' }, { type: 'cuddle' }]) Z.act(s, Object.assign({ id: x.id }, q), t); }
  assert.equal(s.animals.find(x => x.id === a.id).stage, 2); assert.ok(s.animals.find(x => x.id === b.id).stage >= 1); assert.ok(Z.visitView(s).animals.some(x => x.name === 'Bo'));
});
test('the words are glad ones: no guilt, and nothing about where they were lost', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'zoo', 'game.js'), 'utf8'), at = page.indexOf('function homeAgain'), part = page.slice(at, page.indexOf('async function scene', at)); assert.match(part, /Look who is here!/); assert.match(part, /Welcome home/); assert.doesNotMatch(part, /lost|died|dead|gone|sorry|missed you|meadow/i);
  for (const f of ['game.js', 'album.js', 'feel.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'zoo', f), 'utf8'), /Rainbow Meadow|forever loved/, f);
});
