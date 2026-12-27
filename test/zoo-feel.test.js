// What the animals feel (zoo/feel.js), and that every feeling has a face (zoo/hd-parts.js, zoo/hd-face.js), a name and lines to say.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../zoo/sim.js');
const TW = require('../zoo/talk-words.js');
const PL = require('../zoo/places.js');

const DIR = path.join(__dirname, '..', 'zoo'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8'), H = Z.HOUR, T0 = Date.parse('2026-07-01T15:00:00Z');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), copy = v => JSON.parse(JSON.stringify(v));
const FE = Z.FE, FACES = (() => { const w = { document: { createElement: () => ({ getContext: () => null }) } }; w.window = w.self = w; vm.createContext(w); for (const f of ['hd-pixel.js', 'hd-parts.js', 'hd-face.js']) vm.runInContext(read(f), w); return w.ZooHDParts; })();
// a well kept zoo of five grown-ups who have been here a while, with nothing in particular going on
function quiet(){ const s = Z.newState(T0 - 90 * H, 'H'); s.animals.forEach(a => Object.assign(a, { food: 90, joy: 90, clean: 90, love: 60, health: 100, rest: 90, sick: null, stage: 2, nature: 'brave', mem: {}, where: 'house' })); return s; }
const feels = (s, a, at = T0, ctx) => Z.feels.of(s, a, at, ctx);

test('every feeling has a face, a name, lines to say and a line for the page of faces', () => {
  const M = FACES.MOODS; assert.ok(Object.keys(FE.MOODS).length >= 45);
  for (const [k, [name, talk, group, when]] of Object.entries(FE.MOODS)){ assert.ok(M[k], 'no face for ' + k); assert.ok(name && when, k); assert.ok(FE.GROUPS[group], k + ' is in no group'); assert.ok(TW.FEELINGS[talk], k + ' has nothing to say: ' + talk); }
  for (const k of Object.keys(M)) assert.ok(FE.MOODS[k], 'a face without a name: ' + k);
  for (const [k, m] of Object.entries(M)) if (m.mark) assert.ok(FACES.MARKS[m.mark], k + ' wants a mark that is not drawn: ' + m.mark);
  for (const [k, [m, why]] of Object.entries(FE.ILL)) assert.ok(FE.MOODS[m] && why, k);
  for (const [k, l] of Object.entries(FE.MIND)) for (const [m, why] of l) assert.ok(FE.MOODS[m] && why, k + ': ' + m);
});

test('no two feelings share the same face', () => {
  const seen = new Map(); for (const [k, m] of Object.entries(FACES.MOODS)){ const s = JSON.stringify(['eyes', 'look', 'mouth', 'brow', 'brow2', 'arms', 'tears', 'flush', 'mark', 'slant'].map(q => m[q] == null ? 0 : m[q])); assert.ok(!seen.has(s), k + ' looks like ' + seen.get(s)); seen.set(s, k); }
});

test('real things in the zoo decide: needs first, then what just happened', () => {
  const is = (change, mood, why, at) => { const s = quiet(), a = s.animals[0]; change(a, s); const f = feels(s, a, at); assert.equal(f.mood, mood, f.why); if (why) assert.match(f.why, why); };
  is(a => { a.food = 5; }, 'hungry', /tummy/); is(a => { a.clean = 5; }, 'disgusted'); is(a => { a.clean = 5; a.nature = 'showoff'; }, 'embarrassed'); is(a => { a.joy = 5; }, 'low'); is(a => { a.joy = 5; a.stage = 1; }, 'angry'); is(a => { a.joy = 5; a.stage = 0; }, 'crying');
  is(a => { a.sick = true; a.ill = 'fever'; }, 'fever'); is(a => { a.sick = true; a.ill = 'tummy'; }, 'queasy'); is(a => { a.sick = true; a.ill = 'a new one'; }, 'sick');
  is(a => { a.mem = { last: { hug: T0 - 6e4 } }; }, 'love', /cuddle/); is(a => { a.nature = 'shy'; a.mem = { last: { hug: T0 - 6e4 } }; }, 'touched'); is(a => { a.mem = { last: { play: T0 - 6e4 } }; }, 'excited', /played/); is(a => { a.mem = { last: { well: T0 - 6e4 } }; }, 'relieved');
  is((a, s) => { a.nature = 'clingy'; a.joy = 70; s.animals[1].name = 'Olive'; s.animals[1].mem = { last: { play: T0 - 6e4 } }; }, 'jealous', /Olive/);
  is((a, s) => { s.memorial = [{ name: 'Bo', at: T0 - H }]; }, 'sad', /misses Bo/);
});

test('feelings pass, and several can be there at once', () => {
  const s = quiet(), a = s.animals[0]; a.mem = { last: { hug: T0 } };
  assert.equal(feels(s, a, T0 + 6e4).mood, 'love'); assert.notEqual(feels(s, a, T0 + 40 * 6e4).why, 'you just had a cuddle');
  a.food = 20; const f = feels(s, a, T0 + 6e4); assert.equal(f.mood, 'hungry'); assert.ok(f.also.some(x => x.mood === 'love'), 'the cuddle still shows through'); assert.ok(f.also.length <= 2 && f.w >= f.also[0].w);
  const p = { mood: 'proud', why: 'you two won a game', from: T0, until: T0 + 6e5, w: 95 }; assert.equal(feels(s, a, T0 + 1000, { passing: [p] }).mood, 'proud'); assert.equal(feels(s, a, T0 + 7e5, { passing: [p] }).mood, 'hungry');
});

test('the greenhouse keeps the snow out', () => {
  let at = 0; for (let t = Date.parse('2026-12-20T12:00:00Z'); !at && t < Date.parse('2027-02-20T00:00:00Z'); t += H) if (PL.weather(t) === 'snow') at = t; assert.ok(at);
  const s = quiet(), a = s.animals.find(x => x.sp === 'monkey') || s.animals[1]; a.where = 'yard'; assert.ok(Z.feels.all(s, a, at).some(f => f.mood === 'cold')); a.where = 'greenhouse'; assert.ok(!Z.feels.all(s, a, at).some(f => /snow/.test(f.why)));
});

test('it only looks: no save is changed, and none of any age breaks it', () => {
  for (const [name, e] of Object.entries(OLD)) for (const raw of [true, false]){ const s = copy(e.state), at = Date.parse(e.at) || e.at; if (!raw) Z.tick(s, at + H);
    const was = JSON.stringify(s); for (const a of s.animals) for (const t of [at, at + 9 * H, at + 200 * 24 * H]){ const f = feels(s, a, t, { dark: 1 }); assert.ok(FE.MOODS[f.mood] && f.name && f.why, name); assert.ok(!/undefined|null|NaN/.test(f.why + f.also.map(x => x.why)), name + ': ' + f.why); assert.deepEqual(feels(s, a, t, { dark: 1 }), f); }
    assert.equal(JSON.stringify(s), was, name); }
});

test('no feeling blames the keeper', () => {
  const all = [...Object.values(FE.MOODS).map(m => m[3]), ...Object.values(FE.ILL).map(m => m[1]), ...Object.values(FE.MIND).flat().map(m => m[1])].join('\n') + read('feel.js');
  assert.doesNotMatch(all, /your fault|you forgot|you never|you left|because of you|you should/i);
});

test('every film, game and page asks only for faces that exist', () => {
  const M = FACES.MOODS; let n = 0;
  for (const f of fs.readdirSync(DIR).filter(f => /^(scenes|story-scenes|places-scenes|first|mini-\w+|feel-view|hd-live)\.js$/.test(f))) for (const m of read(f).matchAll(/mood: ([^,}{]*)/g)) for (const q of m[1].matchAll(/[?:] '([a-z]+)'|^'([a-z]+)'/g)){ n++; assert.ok(M[q[1] || q[2]], f + ': ' + (q[1] || q[2])); }
  assert.ok(n > 20);
  const words = new Set(['scenes.js', 'story-scenes.js', 'places-scenes.js'].flatMap(f => [...read(f).matchAll(/\[((?:'[a-z]+'(?:, )?){4,})\]/g)].filter(m => /'(love|happy|curious|joyful|cold|surprised|proud|hot|touched|shy|embarrassed|hopeful|playful)'/.test(m[1])).flatMap(m => m[1].match(/[a-z]+/g)))); assert.ok(words.size > 15); for (const w of words) assert.ok(M[w], 'a film wants ' + w);
});

test('the page and the server know the new files, in the right order', () => {
  const html = read('index.html'), at = f => html.indexOf('/zoo/' + f), server = fs.readFileSync(path.join(DIR, '..', 'server', 'zoo.js'), 'utf8');
  for (const f of ['feel.js', 'feel-view.js', 'feel.css', 'hd-face.js']){ assert.ok(at(f) > 0, f); assert.ok(server.includes("'" + f + "'"), f); }
  assert.ok(at('feel.js') < at('sim.js') && at('hd-parts.js') < at('hd-face.js') && at('hd-face.js') < at('hd.js') && at('hd-live.js') < at('feel-view.js') && at('feel-view.js') < at('game.js'));
});
