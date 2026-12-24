// Chapters 7 to 12 of the private side game (zoo/sim.js, STORY PART TWO): all six play through from a save that had
// finished chapter six, no step can get stuck, nothing can be claimed early or twice, and letters arrive as promised.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');

const H = Z.HOUR, DAY = Z.DAY, T0 = Date.parse('2027-03-01T15:00:00Z');
// a save as version one left it: every chapter it knew of done, and none of the new fields
function oldSave(homes = 1){
  const s = Z.newState(T0, 'K'); s.story.arc = 6; s.story.step = 0; s.story.done = Z.ARCS.slice(0, 6).map(a => a.id); s.hearts = 500;
  for (let i = 0; i < homes; i++) s.homes.push({ name: 'Gone' + i, kind: 'Bear', genes: Z.speciesGenes('bear', 'g' + i), at: T0 - (i + 2) * DAY });
  s.events = []; well(s); return JSON.parse(JSON.stringify(s));
}
const well = s => { for (const a of s.animals){ a.food = a.joy = a.clean = 90; a.health = 100; a.sick = false; } };
function player(s){
  const p = { s, t: T0 };
  p.go = (a, ms = 60000) => { p.t += ms; const r = Z.act(s, a, p.t); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); return r; };
  p.no = a => { const before = JSON.stringify([s.hearts, s.stats, s.story]), r = Z.act(s, a, p.t); assert.equal(r.ok, false, JSON.stringify(a) + ' should be refused'); assert.equal(JSON.stringify([s.hearts, s.stats, s.story]), before, 'and change nothing'); return r; };
  p.st = (what, x = {}) => p.go(Object.assign({ type: 'story', do: what }, x));
  p.seen = () => { const e = s.events.slice(); p.go({ type: 'seen' }, 1); return e; };
  p.at = () => Z.ARCS[s.story.arc] ? Z.ARCS[s.story.arc].id + ':' + s.story.step : 'done';
  return p;
}
const films = ev => ev.filter(e => e.k === 'story').map(e => e.scene);
const put = (p, item, spots) => { for (const [x, y] of spots){ p.s.decor.owned[item] = (p.s.decor.owned[item] || 0) + 1; p.go({ type: 'place', item, x, y }); } };

// each chapter, played the way the page plays it
const CHAPTERS = {
  vet(p){
    p.no({ type: 'story', do: 'photo' });
    const ids = p.s.animals.map(a => a.id);
    assert.match(p.st('checkup', { id: ids[0] }).note, /\.$/); p.no({ type: 'story', do: 'checkup', id: ids[0] }); p.no({ type: 'story', do: 'checkup', id: 'x' });
    p.st('checkup', { id: ids[1] }); p.st('checkup', { id: ids[2] });
    assert.equal(p.at(), 'vet:1'); const sick = p.s.animals.find(a => a.id === p.s.story.patient); assert.ok(sick.sick && sick.health >= 80, 'only a sniffle');
    p.go({ type: 'medicine', id: sick.id }); assert.equal(p.at(), 'vet:2');
    for (const a of p.s.animals) a.joy = 50; for (let i = 0; i < 3; i++) p.go({ type: 'play', id: ids[i] });
  },
  duckling(p){
    const trail = p.s.story.trail; assert.equal(new Set(trail).size, 4);
    const wrong = Z.SPOTS.find(x => x.id !== trail[0]); const r = p.st('search', { spot: wrong.id }); assert.equal(r.hit, false); assert.equal(r.note, wrong.dud); assert.equal(p.at(), 'duckling:0');
    p.no({ type: 'story', do: 'search', spot: '__proto__' }); p.no({ type: 'story', do: 'search', spot: 3 });
    for (let i = 0; i < 3; i++){ assert.equal(Z.huntView(p.s).clue, Z.SPOTS.find(x => x.id === trail[i]).clue); assert.ok(p.st('search', { spot: trail[i] }).hit); }
    assert.equal(p.at(), 'duckling:1'); const n = p.s.animals.length; const f = p.st('search', { spot: trail[3] }); assert.equal(p.s.animals.length, n + 1);
    const ev = p.s.events.find(e => e.scene === 'duckling-found'); assert.ok(ev && ev.genes, 'the film knows who was found');
    p.go({ type: 'name', id: f.id, name: 'Dot' }); assert.equal(p.at(), 'duckling:3'); p.go({ type: 'feed', id: f.id, food: 'milk' });
  },
  boom(p){
    put(p, 'nest', [[0, 8]]); assert.equal(p.at(), 'boom:1');
    p.st('tuck'); assert.equal(p.s.eggs.length, 3, 'three at once'); p.no({ type: 'story', do: 'tuck' });
    p.t += 5 * H; well(p.s); Z.tick(p.s, p.t); assert.equal(p.s.eggs.length, 0); const babies = p.s.animals.filter(a => a.boom); assert.equal(babies.length, 3);
    p.seen(); assert.equal(p.at(), 'boom:3'); for (const [i, b] of babies.entries()) p.go({ type: 'name', id: b.id, name: 'Baby ' + 'abc'[i] });
    assert.equal(p.at(), 'boom:4'); for (const b of babies) p.go({ type: 'cuddle', id: b.id });
  },
  snow(p){
    put(p, 'lantern', [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]]); assert.equal(p.at(), 'snow:1');
    for (const a of p.s.animals.filter(x => x.where !== 'house').slice(0, 8)) if (p.at() === 'snow:1') p.go({ type: 'move', id: a.id, where: 'house' });
    assert.equal(p.at(), 'snow:2'); p.st('dig', { spot: 'door' }); p.no({ type: 'story', do: 'dig', spot: 'door' }); p.no({ type: 'story', do: 'dig', spot: 'moon' }); p.st('dig', { spot: 'path' }); p.st('dig', { spot: 'gate' });
    assert.equal(p.at(), 'snow:3'); for (const a of p.s.animals) a.food = 30; for (const a of p.s.animals.slice(0, 5)) p.go({ type: 'feed', id: a.id, food: 'berries' });
  },
  letters(p){
    const ls = p.s.letters; assert.ok(ls.length >= 3, 'always at least three'); p.no({ type: 'story', do: 'reply', id: ls[0].id, reply: 0 });
    const h0 = p.s.hearts; p.st('letter', { id: ls[0].id }); assert.equal(p.s.hearts, h0 + 4); p.st('letter', { id: ls[0].id }); assert.equal(p.s.hearts, h0 + 4, 'reading again earns nothing');
    p.st('letter', { id: ls[1].id }); p.st('letter', { id: ls[2].id }); assert.equal(p.at(), 'letters:1');
    p.no({ type: 'story', do: 'reply', id: ls[0].id, reply: 9 }); p.no({ type: 'story', do: 'reply', id: ls[0].id, reply: '0' }); p.st('reply', { id: ls[0].id, reply: 2 }); p.no({ type: 'story', do: 'reply', id: ls[0].id, reply: 1 });
    put(p, 'frame', [[0, 0]]);
  },
  openday(p){
    if (p.at() === 'openday:0'){ const n = 10 - p.s.decor.placed.length; put(p, 'fern', Array.from({ length: n }, (_, i) => [i, 4])); }
    well(p.s); if (p.at() === 'openday:1') p.go({ type: 'seen' }); assert.equal(p.at(), 'openday:2');
    p.st('open'); const any = p.s.animals[0].id; const seen = [];
    for (let i = 0; i < 5; i++){ const v = Z.tourView(p.s); seen.push(v.id); const fit = p.s.animals.find(a => v.likes(a)), h = p.s.hearts, r = p.st('tour', { id: (fit || { id: any }).id }); assert.equal(r.hit, !!fit); assert.equal(r.note, fit ? v.yes : v.no); assert.equal(p.s.hearts - h, fit ? 12 : 5); }
    assert.equal(new Set(seen).size, 5); p.st('photo');
  },
};

test('a save that finished chapter six goes on to seven, and all six new chapters play to the end', () => {
  const s = oldSave(), p = player(s);
  s.stats.play = 50; // free play since chapter six counts for nothing
  Z.tick(s, T0 + 1000);
  assert.equal(p.at(), 'vet:0'); assert.deepEqual(films(p.seen()), ['vet-start']);
  Z.tick(s, T0 + 2000); assert.deepEqual(films(p.seen()), [], 'the start plays once');
  const between = { duckling: ['duckling-found'], snow: ['snow-dug'], openday: ['openday-open'] };
  for (const arc of Z.ARCS.slice(6)){
    assert.equal(p.at(), arc.id + ':0'); well(s); s.events = [];
    CHAPTERS[arc.id](p); const all = s.events.slice();
    assert.ok(s.story.done.includes(arc.id), arc.id + ' is done');
    const f = films(all); assert.ok(f.includes(arc.id + '-end')); for (const x of between[arc.id] || []) assert.ok(f.includes(x), x);
    const i = all.findIndex(e => e.scene === arc.id + '-end'), j = all.findIndex(e => e.k === 'arc' && e.arc === arc.id); assert.ok(i >= 0 && j > i, 'the film, then the title card');
  }
  assert.equal(p.at(), 'done'); assert.ok(Z.storyView(s).finished); assert.equal(s.story.done.length, 12);
  assert.equal(new Set(s.story.films.map(x => x.scene)).size, 15, 'every film can be watched again');
  assert.ok(Z.valid(JSON.parse(JSON.stringify(s))));
});

test('no step gets stuck: animals that leave, a full zoo, one animal, no homes', () => {
  // the patient leaves
  let s = oldSave(), p = player(s); Z.tick(s, T0 + 1); for (const a of s.animals.slice(0, 3)) p.st('checkup', { id: a.id });
  s.animals = s.animals.filter(a => a.id !== s.story.patient); p.seen(); assert.equal(p.at(), 'vet:2');
  // the found duckling leaves before it has a name; and a full zoo still takes it
  s = oldSave(); s.story.arc = 7; p = player(s); while (s.animals.length < 20) s.animals.push(Object.assign({}, s.animals[0], { id: s.nextId++ })); Z.tick(s, T0 + 1); for (const spot of s.story.trail.slice()) p.st('search', { spot }); assert.equal(s.animals.length, 21);
  s.animals = s.animals.filter(a => a.id !== s.story.lost); p.seen(); assert.equal(p.at(), 'boom:0');
  // twenty-one animals and three eggs: all three hatch
  while (s.animals.length < 21) s.animals.push(Object.assign({}, s.animals[0], { id: s.nextId++ })); put(p, 'nest', [[0, 8]]); p.st('tuck'); well(s); p.t += 6 * H; Z.tick(s, p.t); assert.equal(s.animals.filter(a => a.boom).length, 3);
  // one animal is enough for the snow and for Open Day
  s = oldSave(); s.story.arc = 9; s.animals.length = 1; p = player(s); Z.tick(s, T0 + 1); put(p, 'lantern', [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]]); p.go({ type: 'move', id: s.animals[0].id, where: 'house' }); assert.equal(p.at(), 'snow:2');
  s = oldSave(); s.story.arc = 11; s.animals.length = 1; p = player(s); Z.tick(s, T0 + 1); CHAPTERS.openday(p); assert.equal(p.at(), 'done');
  // nobody was ever rehomed: friends write instead; and many homes do not flood the sack
  s = oldSave(0); s.story.arc = 10; p = player(s); Z.tick(s, T0 + 1); assert.equal(s.letters.length, 3); CHAPTERS.letters(p);
  s = oldSave(40); s.story.arc = 10; Z.tick(s, T0 + 1); assert.equal(s.letters.length, 6);
});

test('letters: a family writes three times, one letter at a time, and the drawer never overflows', () => {
  const s = oldSave(2); s.story.arc = 10; Z.tick(s, T0); const first = s.letters.length; s.events = [];
  Z.tick(s, T0 + H); assert.equal(s.letters.length, first, 'not at once');
  let last = s.letters.length; for (let d = 1; d < 40; d++){ well(s); Z.tick(s, T0 + d * DAY); assert.ok(s.letters.length - last <= 1); last = s.letters.length; }
  for (const h of s.homes) assert.equal(h.sent, 3); assert.equal(s.letters.filter(l => !l.who).length, 6);
  for (const l of s.letters){ const x = Z.letterText(l); assert.ok(x.body.length > 20 && !x.body.includes('{') && x.from); if (!l.who) assert.ok(x.body.includes(l.name)); }
  assert.equal(new Set(s.letters.filter(l => l.name === 'Gone0').map(l => Z.letterText(l).body)).size, 3, 'three different letters');
  assert.ok(s.events.some(e => e.k === 'letter'));
  for (const l of s.letters) l.read = true;
  for (let i = 0; i < 120; i++) s.homes.push({ name: 'N' + i, kind: 'Bear', genes: Z.speciesGenes('bear', 'n' + i), at: T0 }); for (let d = 40; d < 200; d++) Z.tick(s, T0 + d * DAY);
  assert.ok(s.letters.length <= 80); assert.ok(JSON.stringify(s).length < 200000);
});

test('before chapter seven nothing of part two shows, and its actions do nothing', () => {
  const s = Z.newState(T0, 'K'), p = player(s); Z.tick(s, T0 + H); assert.equal(s.events.length, 0); assert.deepEqual(s.letters, []);
  for (const a of [{}, { do: 5 }, { do: 'photo' }, { do: 'letter', id: 1 }, { do: 'search', spot: 'pond' }, { do: 'tuck' }, { do: 'hatch' }, { do: 'constructor' }]) p.no(Object.assign({ type: 'story' }, a));
});

test('the words: every visitor, place and family is complete, and all files parse and are served', () => {
  for (const v of Z.VISITORS) for (const k of ['name', 'wish', 'yes', 'no']) assert.ok(v[k].length > 2);
  for (const q of Z.SPOTS) for (const k of ['name', 'clue', 'find', 'dud']) assert.ok(q[k].length > 3);
  for (const f of Z.FAMILIES) assert.equal(f.bodies.length, 3);
  const dir = path.join(__dirname, '..', 'zoo'), page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), server = fs.readFileSync(path.join(__dirname, '..', 'server', 'zoo.js'), 'utf8');
  for (const f of ['story-people.js', 'story-letters.js', 'story-scenes.js', 'story-ui.js']){ const src = fs.readFileSync(path.join(dir, f), 'utf8'); new Function(src); assert.ok(page.includes('/zoo/' + f), f + ' on the page'); assert.ok(server.includes(`'${f}'`), f + ' served'); assert.doesNotMatch(src, /Math\.random|https?:/); }
  assert.ok(server.includes("'story.css'") && page.includes('/zoo/story.css'));
  // every film the rules can ask for exists
  const scenes = fs.readFileSync(path.join(dir, 'story-scenes.js'), 'utf8');
  for (const a of Z.ARCS.filter(x => x.film)) for (const id of [a.id + '-start', a.id + '-end', ...a.steps.map(x => x.after).filter(Boolean)]) assert.ok(scenes.includes(`'${id}': () =>`), id);
});
