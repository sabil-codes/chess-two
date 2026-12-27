// The monkey's side story (zoo/monkey.js): the clues in their time, the debt, the talks, both ways to an ending, what can and cannot be
// had by asking for it, old zoos that have never heard of it, and that nobody loses anything they did not choose to spend.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const T = Z.Tale, MIN = 6e4, DIR = path.join(__dirname, '..', 'zoo'), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));

function zoo(){ const o = JSON.parse(JSON.stringify(OLD['4.22 talked with'])); const s = Z.upgrade(o.state); for (const a of s.animals) Object.assign(a, { food: 90, joy: 90, clean: 90, health: 95, rest: 90, sick: false }); return s; }
function player(s){
  let at = s.last; const act = (a, opts) => Z.act(s, Object.assign({ type: 'monkey' }, a), at, opts), ok = (a, opts) => { const r = act(a, opts); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); return r; }, no = (a, opts) => { const was = JSON.stringify(s.monkey), h = s.hearts, r = act(a, opts); assert.ok(!r.ok && r.error, JSON.stringify(a) + ' should not work'); assert.equal(s.hearts, h); assert.equal(JSON.stringify(s.monkey), was, JSON.stringify(a)); };
  const wait = ms => { at += ms; Z.tick(s, at); for (const a of s.animals) Object.assign(a, { food: 90, joy: 90, clean: 90, health: 95, sick: false }); }, round = (game, stars) => { const r = ok({ do: 'start', game }); wait(T.GAMES[game].min + 1000); return ok({ do: 'end', round: r.round, stars }); };
  wait(1000); const m = () => s.monkey, seen = () => { const l = s.events.filter(e => e.k === 'monkey').map(e => e.scene); s.events = []; return l; };
  return { act, ok, no, wait, round, m, seen, at: () => at };
}
// up to the debt
function told(){ const s = zoo(), p = player(s); for (let i = 0; i < 3; i++){ p.wait(13 * MIN); p.ok({ do: 'clue' }); } p.wait(11 * MIN); p.ok({ do: 'ask' }); return [s, p]; }
function paid(){ const [s, p] = told(); for (let i = 0; i < 3; i++) p.round('ledger', 1); while (T.left(s)) p.round('scoops', 3); p.ok({ do: 'pay' }); return [s, p]; }
function helped(){ const [s, p] = paid(); for (let n = 1; n <= 3; n++) p.ok({ do: 'talk', n }); return [s, p]; }

test('clues come in their own time, then it paces, and it only tells when it is asked', () => {
  const s = zoo(), p = player(s); assert.equal(p.m().phase, 'clue'); p.no({ do: 'ask' }); assert.equal(T.mindOf(s, T.hero(s)), null, 'nothing shows before the first clue');
  p.ok({ do: 'clue' }); p.no({ do: 'clue' }); p.wait(2 * MIN); p.no({ do: 'clue' }); p.wait(2 * MIN); p.ok({ do: 'clue' }); assert.equal(T.mindOf(s, T.hero(s)), 'jumpy'); p.wait(5 * MIN); p.no({ do: 'clue' }); p.wait(8 * MIN); p.ok({ do: 'clue' }); assert.equal(T.hero(s).where, 'house', 'it ran indoors');
  p.wait(5 * MIN); assert.equal(p.m().phase, 'clue'); p.wait(6 * MIN); assert.equal(p.m().phase, 'pace'); const h = s.hearts; p.ok({ do: 'ask' }); assert.equal(p.m().phase, 'debt'); assert.equal(s.hearts, h + T.HEARTS.ask); assert.ok(p.seen().includes('confess')); p.no({ do: 'ask' });
});

test('the debt: jobs and three pages of the ledger, a few hearts if she likes, and nothing for a lost round', () => {
  const [s, p] = told(); assert.equal(T.left(s), 300); p.no({ do: 'pay' }); p.no({ do: 'talk', n: 1 }); p.no({ do: 'start', game: 'surf' }); p.no({ do: 'start', game: 'swing' }); p.no({ do: 'start', game: 'constructor' });
  const r = p.ok({ do: 'start', game: 'scoops' }); p.no({ do: 'end', round: r.round, stars: 3 }); p.no({ do: 'end', round: r.round + 1, stars: 3 }); p.no({ do: 'end', round: r.round, stars: 4 }); p.wait(9000); assert.equal(p.ok({ do: 'end', round: r.round, stars: 0 }).peanuts, 0); p.no({ do: 'end', round: r.round, stars: 3 }); assert.equal(p.ok({ do: 'start', game: 'scoops' }).slips, 1, 'kinder after a loss'); p.wait(9000); assert.equal(p.ok({ do: 'end', round: p.m().round, stars: 2 }).peanuts, 40);
  for (let i = 0; i < 5; i++) assert.equal(p.round('ledger', 3).peanuts, i < 3 ? 40 : 0); assert.equal(T.left(s), 140);
  const h = s.hearts; for (const n of [0, -10, 1.5, '10', 1000, null]) p.no({ do: 'give', n }); assert.equal(p.ok({ do: 'give', n: 25 }).spent, 25); assert.equal(s.hearts, h - 25); assert.equal(T.left(s), 90); p.ok({ do: 'give', n: 25 }); p.no({ do: 'give', n: 10 }); assert.equal(p.m().gifts, T.GIFTS); assert.equal(s.hearts, h - 50);
  s.hearts = 0; p.round('smoothies', 1); assert.equal(T.left(s), 10); assert.equal(p.round('smoothies', 3).peanuts, 10, 'never more than is owed'); p.ok({ do: 'pay' }); assert.equal(p.m().phase, 'why'); assert.ok(p.seen().includes('paid')); p.no({ do: 'pay' }); p.no({ do: 'give', n: 10 });
});

for (const way of ['slowe', 'trip', 'both']) test('from the debt to a good ending: ' + way, () => {
  const [s, p] = paid(); assert.equal(T.mindOf(s, T.hero(s)), 'itchy'); p.no({ do: 'talk', n: 2 }); p.ok({ do: 'talk', n: 1 }); p.no({ do: 'talk', n: 1 }); p.ok({ do: 'talk', n: 2 }); p.no({ do: 'slowe' }); p.ok({ do: 'talk', n: 3 }); assert.equal(p.m().phase, 'help'); assert.ok(p.seen().includes('lamp'));
  p.no({ do: 'trip' }); p.no({ do: 'start', game: 'surf' }); p.ok({ do: 'slowe' }); p.no({ do: 'slowe' }); p.no({ do: 'start', game: 'rewire' }); assert.equal(T.mindOf(s, T.hero(s)), 'mending');
  for (const g of T.THRILLS) p.round(g, 1); assert.equal(p.m().phase, 'help', 'the old habit is still there'); p.no({ do: 'go' });
  if (way !== 'trip') for (let i = 0; i < 3; i++) p.round('surf', 1); if (way !== 'slowe'){ p.ok({ do: 'trip' }); p.no({ do: 'trip' }); assert.ok(p.seen().includes('trip')); p.round('rewire', 1); assert.equal(p.m().trip, 2); assert.ok(p.seen().includes('landed')); p.round('rewire', 2); assert.ok(!p.seen().includes('landed'), 'once'); }
  assert.equal(p.m().phase, 'test'); const h = s.hearts, n = s.animals.length; p.ok({ do: 'go' }); assert.equal(p.m().phase, 'done'); assert.equal(s.hearts, h + T.HEARTS.done); assert.ok(p.seen().includes('walk')); p.no({ do: 'go' }); assert.equal(s.animals.length, n); assert.equal(T.mindOf(s, T.hero(s)), 'free');
  const was = s.hearts; for (const g of ['scoops', 'surf', 'swing']) assert.equal(p.round(g, 3).peanuts, 0); assert.equal(s.hearts, was, 'replays are for fun'); assert.ok(Z.valid(JSON.parse(JSON.stringify(s))));
});

test('zoos from before open as they were, the story waits for a grown-up monkey, and another one may carry on', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = JSON.parse(JSON.stringify(o.state)), had = s.monkey, hearts = s.hearts, ids = s.animals.map(a => a.id); Z.upgrade(s); assert.ok(T.PHASES.includes(s.monkey.phase), name); if (!had) assert.equal(s.monkey.phase, 'quiet', name); else assert.deepEqual(s.monkey, had, name); assert.equal(s.hearts, hearts); assert.deepEqual(s.animals.map(a => a.id), ids); }
  for (const bad of [null, 5, 'x', [], { phase: 'nonsense', thrills: 3, best: null, films: {} }]){ const s = zoo(); s.monkey = bad; Z.upgrade(s); assert.ok(T.PHASES.includes(s.monkey.phase)); assert.equal(typeof s.monkey.thrills, 'object'); assert.ok(Array.isArray(s.monkey.films)); Z.tick(s, s.last + 1000); }
  const fresh = Z.newState(Date.now(), 'H'); Z.tick(fresh, Date.now() + 60000); assert.equal(fresh.monkey.phase, 'quiet'); assert.ok(!Z.act(fresh, { type: 'monkey', do: 'clue' }, Date.now() + 60000).ok);
  const [s, p] = told(), h = T.hero(s); h.stage = 1; assert.equal(T.hero(s), null); p.no({ do: 'start', game: 'scoops' }); const b = JSON.parse(JSON.stringify(h)); b.id = 999; b.stage = 2; s.animals.push(b); p.wait(1000); assert.equal(p.m().id, 999); assert.equal(p.m().phase, 'debt'); p.ok({ do: 'start', game: 'scoops' });
});

test('junk is turned away, the test button is the admin\u2019s, and only the practice zoo is given a monkey', () => {
  const s = zoo(), p = player(s); for (const d of [undefined, null, 5, {}, [], '', 'constructor', '__proto__', 'now']) p.no({ do: d }); assert.ok(p.act({ do: 'now' }, { admin: true }).ok);
  const e = Z.newState(Date.now(), 'H', { first: true }), n = e.animals.length; assert.ok(!Z.act(e, { type: 'monkey', do: 'now' }, Date.now(), { admin: true }).ok); assert.equal(e.animals.length, n); const r = Z.act(e, { type: 'monkey', do: 'now' }, Date.now(), { admin: true, practice: true }); assert.ok(r.ok, r.error); assert.equal(T.hero(e).name, 'Bongo'); assert.equal(e.monkey.phase, 'clue');
});

test('the hidden game stays hidden, its files are served, and its words are plain', () => {
  const files = fs.readdirSync(DIR).filter(f => /^monkey/.test(f)), page = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), server = fs.readFileSync(path.join(DIR, '..', 'server', 'zoo.js'), 'utf8'); assert.equal(files.length, 10);
  for (const f of files){ assert.ok(page.includes('/zoo/' + f), f + ' is on the page'); assert.ok(server.includes("'" + f + "'"), f + ' is served'); assert.doesNotMatch(fs.readFileSync(path.join(DIR, f), 'utf8'), /[\u2013\u2014]|https?:/, f); }
  assert.ok(page.indexOf('/zoo/monkey.js') < page.indexOf('/zoo/sim.js') && page.indexOf('/zoo/monkey-view.js') < page.indexOf('/zoo/game.js'));
});

test('every face the story asks for is one that an animal can make', () => {
  const parts = fs.readFileSync(path.join(DIR, 'hd-parts.js'), 'utf8'), faces = new Set([...parts.slice(parts.indexOf('H.MOODS = ')).split('};')[0].matchAll(/(\w+): \{ eyes/g)].map(m => m[1])); assert.ok(faces.size > 12);
  for (const f of fs.readdirSync(DIR).filter(f => /^monkey-/.test(f))) for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/mood: ([^,}]+)/g)) for (const w of m[1].matchAll(/'(\w+)'/g)) assert.ok(faces.has(w[1]), f + ': ' + w[1]);
});
