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
  p.ok({ do: 'clue' }); p.no({ do: 'clue' }); p.wait(0.5 * MIN); p.no({ do: 'clue' }); p.wait(0.5 * MIN); p.ok({ do: 'clue' }); assert.equal(T.mindOf(s, T.hero(s)), 'jumpy'); p.wait(MIN); p.no({ do: 'clue' }); p.wait(MIN); p.ok({ do: 'clue' }); assert.equal(T.hero(s).where, 'house', 'it ran indoors');
  p.wait(0.5 * MIN); assert.equal(p.m().phase, 'clue'); p.wait(MIN); assert.equal(p.m().phase, 'pace'); const h = s.hearts; p.ok({ do: 'ask' }); assert.equal(p.m().phase, 'debt'); assert.equal(s.hearts, h + T.HEARTS.ask); assert.ok(p.seen().includes('confess')); p.no({ do: 'ask' });
});

test('the debt: jobs and three pages of the ledger, a few hearts if she likes, and nothing for a lost round', () => {
  const [s, p] = told(); assert.equal(T.left(s), 300); p.no({ do: 'pay' }); p.no({ do: 'talk', n: 1 }); p.no({ do: 'start', game: 'surf' }); p.no({ do: 'start', game: 'swing' }); p.no({ do: 'start', game: 'constructor' });
  const r = p.ok({ do: 'start', game: 'scoops' }); p.no({ do: 'end', round: r.round, stars: 3 }); p.no({ do: 'end', round: r.round + 1, stars: 3 }); p.no({ do: 'end', round: r.round, stars: 4 }); p.wait(9000); assert.equal(p.ok({ do: 'end', round: r.round, stars: 0 }).eth, 0); p.no({ do: 'end', round: r.round, stars: 3 }); assert.equal(p.ok({ do: 'start', game: 'scoops' }).slips, 1, 'kinder after a loss'); p.wait(9000); assert.equal(p.ok({ do: 'end', round: p.m().round, stars: 2 }).eth, 40);
  for (let i = 0; i < 5; i++) assert.equal(p.round('ledger', 3).eth, i < 3 ? 40 : 0); assert.equal(T.left(s), 140);
  const h = s.hearts; for (const n of [0, -10, 1.5, '10', 1000, null]) p.no({ do: 'give', n }); assert.equal(p.ok({ do: 'give', n: 25 }).spent, 25); assert.equal(s.hearts, h - 25); assert.equal(T.left(s), 90); p.ok({ do: 'give', n: 25 }); p.no({ do: 'give', n: 10 }); assert.equal(p.m().gifts, T.GIFTS); assert.equal(s.hearts, h - 50);
  s.hearts = 0; p.round('smoothies', 1); assert.equal(T.left(s), 10); assert.equal(p.round('smoothies', 3).eth, 10, 'never more than is owed'); p.ok({ do: 'pay' }); assert.equal(p.m().phase, 'why'); assert.ok(p.seen().includes('paid')); p.no({ do: 'pay' }); p.no({ do: 'give', n: 10 });
});

for (const way of ['slowe', 'trip', 'both']) test('from the debt to a good ending: ' + way, () => {
  const [s, p] = paid(); assert.equal(T.mindOf(s, T.hero(s)), 'itchy'); p.no({ do: 'talk', n: 2 }); p.ok({ do: 'talk', n: 1 }); p.no({ do: 'talk', n: 1 }); p.ok({ do: 'talk', n: 2 }); p.no({ do: 'slowe' }); p.ok({ do: 'talk', n: 3 }); assert.equal(p.m().phase, 'help'); assert.ok(p.seen().includes('lamp'));
  p.no({ do: 'trip' }); p.no({ do: 'start', game: 'surf' }); p.ok({ do: 'slowe' }); p.no({ do: 'slowe' }); p.no({ do: 'start', game: 'rewire' }); assert.equal(T.mindOf(s, T.hero(s)), 'mending');
  for (const g of T.THRILLS) p.round(g, 1); assert.equal(p.m().phase, 'help', 'the old habit is still there'); p.no({ do: 'go' });
  if (way !== 'trip') for (let i = 0; i < 3; i++) p.round('surf', 1); if (way !== 'slowe'){ p.ok({ do: 'trip' }); p.no({ do: 'trip' }); assert.ok(p.seen().includes('trip')); p.no({ do: 'start', game: 'rewire' }); assert.equal(T.oddness(s, p.at()), 0); p.round('drift', 1); assert.equal(p.m().trip, 1); p.round('rewire', 1); assert.equal(p.m().trip, 2); assert.equal(T.oddness(s, p.at()), 1, 'the zoo looks odd now'); assert.ok(T.oddness(s, p.at() + T.ODD * 0.8) < 0.5); assert.equal(T.oddness(s, p.at() + T.ODD), 0, 'and it goes by itself'); assert.ok(p.seen().includes('landed')); p.round('rewire', 2); assert.ok(!p.seen().includes('landed'), 'once'); }
  assert.equal(p.m().phase, 'test'); const h = s.hearts, n = s.animals.length; p.ok({ do: 'go' }); assert.equal(p.m().phase, 'done'); assert.equal(s.hearts, h + T.HEARTS.done); assert.ok(p.seen().includes('walk')); p.no({ do: 'go' }); assert.equal(s.animals.length, n); assert.equal(T.mindOf(s, T.hero(s)), 'free');
  const was = s.hearts; for (const g of ['scoops', 'surf', 'swing']) assert.equal(p.round(g, 3).eth, 0); assert.equal(s.hearts, was, 'replays are for fun'); assert.ok(Z.valid(JSON.parse(JSON.stringify(s))));
});

test('where it began is told on every way: by itself after the third session, for the asking after the trip, and in a zoo that was done before', () => {
  const [s, p] = helped(); p.no({ do: 'nine' }); p.ok({ do: 'slowe' }); p.no({ do: 'nine' }); p.seen(); p.round('surf', 1); p.round('surf', 1); assert.ok(!p.seen().includes('origin')); p.round('surf', 1); assert.ok(p.seen().includes('origin')); assert.ok(p.m().films.includes('origin')); assert.ok(!T.nine(s)); p.no({ do: 'nine' }); p.round('surf', 3); assert.ok(!p.seen().includes('origin'), 'once');
  const [s2, q] = helped(); q.ok({ do: 'slowe' }); q.ok({ do: 'trip' }); q.no({ do: 'nine' }); q.round('drift', 1); q.round('rewire', 1); q.seen(); assert.ok(T.nine(s2)); q.ok({ do: 'nine' }); assert.deepEqual(q.seen(), ['origin']); q.no({ do: 'nine' });
  // finished, or halfway, with the version before: nothing is lost, nothing is asked twice, and the film is there for the asking
  for (const [phase, calm, trip] of [['done', 3, 0], ['done', 0, 2], ['test', 5, 2], ['help', 3, 0]]){ const z = zoo(), h = T.hero(z); z.monkey = { id: h.id, phase, at: 1, clues: 3, last: 1, owed: 300, paid: 300, talks: 3, met: true, trip, calm, thrills: { swing: true }, best: { surf: 2 }, plays: { surf: calm }, slips: {}, films: ['confess', 'lamp'], round: 9, open: null }; const was = JSON.parse(JSON.stringify(z.monkey)), r = player(z), hearts = z.hearts; assert.equal(r.m().phase, phase); for (const k of Object.keys(was)) assert.deepEqual(r.m()[k], was[k], k); assert.ok(!r.seen().length); assert.ok(T.nine(z)); r.ok({ do: 'nine' }); assert.equal(r.m().phase, phase); assert.equal(z.hearts, hearts); assert.deepEqual(r.m().films, ['confess', 'lamp', 'origin']); assert.ok(!T.nine(z)); }
  // who has seen the film as it was told before may ask again, once, and keeps everything
  { const [z, r] = helped(); r.ok({ do: 'slowe' }); r.ok({ do: 'trip' }); r.round('drift', 1); r.round('rewire', 1); z.monkey.films.push('origin'); z.monkey.told = 0; r.seen(); assert.ok(T.nine(z)); r.ok({ do: 'nine' }); assert.deepEqual(r.seen(), ['origin']); assert.equal(r.m().films.filter(f => f === 'origin').length, 1); assert.equal(r.m().tale, T.TELLING); assert.ok(!T.nine(z)); r.no({ do: 'nine' }); }
});

test('zoos from before open as they were, the story waits for a grown-up monkey, and another one may carry on', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = JSON.parse(JSON.stringify(o.state)), had = s.monkey, hearts = s.hearts, ids = s.animals.map(a => a.id); Z.upgrade(s); assert.ok(T.PHASES.includes(s.monkey.phase), name); if (!had) assert.equal(s.monkey.phase, 'quiet', name); else for (const k of Object.keys(had)) assert.deepEqual(s.monkey[k], had[k], name + ': ' + k); assert.equal(s.hearts, hearts); assert.deepEqual(s.animals.map(a => a.id), ids); }
  for (const bad of [null, 5, 'x', [], { phase: 'nonsense', thrills: 3, best: null, films: {} }]){ const s = zoo(); s.monkey = bad; Z.upgrade(s); assert.ok(T.PHASES.includes(s.monkey.phase)); assert.equal(typeof s.monkey.thrills, 'object'); assert.ok(Array.isArray(s.monkey.films)); Z.tick(s, s.last + 1000); }
  const [s, p] = told(), h = T.hero(s); h.stage = 1; assert.equal(T.hero(s), null); p.no({ do: 'start', game: 'scoops' }); const b = JSON.parse(JSON.stringify(h)); b.id = 999; b.stage = 2; s.animals.push(b); p.wait(1000); assert.equal(p.m().id, 999); assert.equal(p.m().phase, 'debt'); p.ok({ do: 'start', game: 'scoops' });
});

// ---------- grown up for it, once ----------
const copy = o => JSON.parse(JSON.stringify(o)), monkeys = s => s.animals.filter(a => a.sp === 'monkey'), opened = s => { const t = s.last + 1000; Z.tick(s, t); Z.act(s, { type: 'monkey', do: 'rise' }, t); return t; }; // as the page does
function after(s, how){ // an old zoo as the update finds it, opened; what must not change is held against what it was
  const was = copy(Z.upgrade(copy(s))), t = opened(s), m = s.monkey, h = T.hero(s); assert.ok(h, how + ': there is a grown-up monkey'); assert.equal(m.phase, 'clue', how); assert.equal(h.id, m.id); assert.ok(T.clueDue(s, t), how + ': the first clue is due at once'); assert.ok(s.hearts >= was.hearts, how);
  for (const a of was.animals){ const b = s.animals.find(q => q.id === a.id); assert.ok(b, how + ': nobody is gone'); for (const k of ['name', 'sp', 'genes', 'nature', 'born', 'where', 'parents', 'xp', 'sick']) assert.deepEqual(b[k], a[k], how + ': ' + k); assert.deepEqual(b.mem && b.mem.told, a.mem && a.mem.told, how + ': what it remembers'); if (b.id !== h.id) assert.equal(b.stage, a.stage, how + ': only the monkey grew'); }
  const once = copy(s); Z.tick(s, t + 60000); assert.ok(!Z.act(s, { type: 'monkey', do: 'rise' }, t + 60000).ok, how + ': only once'); assert.equal(s.animals.length, once.animals.length, how + ': once'); assert.equal(s.monkey.grew, once.monkey.grew); assert.equal(monkeys(s).filter(a => a.stage === 2).length, monkeys(once).filter(a => a.stage === 2).length, how + ': no second one grows'); assert.ok(Z.valid(copy(s)), how); return { s, was, h, m, scenes: once.events.filter(e => e.k === 'monkey').map(e => e.scene) };
}
const withMonkeys = (...stages) => { const s = copy(OLD['4.22 talked with'].state), one = monkeys(s)[0]; s.animals = s.animals.filter(a => a.sp !== 'monkey'); stages.forEach((st, i) => s.animals.push(Object.assign(copy(one), { id: i ? s.nextId++ : one.id, stage: st, name: 'M' + i, sick: false, xp: st < 2 ? 0 : one.xp }))); return s; };
test('a baby and a teen monkey are grown up when the zoo is opened, the same animals as before, and told kindly', () => {
  for (const [st, gift] of [[0, 40], [1, 20]]){ const r = after(withMonkeys(st), 'stage ' + st); assert.equal(r.h.name, 'M0'); assert.equal(r.m.grew, 2); assert.equal(r.m.from, st); assert.equal(r.s.hearts, r.was.hearts + gift, 'the hearts growing up always gives'); assert.deepEqual(r.scenes, ['grown']); assert.equal(T.ageOf(r.s, r.h), st, 'the chapters still go by its real age'); }
});
test('a grown monkey stays as it is, with no film about it', () => { const r = after(withMonkeys(2), 'grown'); assert.equal(r.m.grew, 1); assert.equal(r.s.hearts, r.was.hearts); assert.deepEqual(r.scenes, []); });
test('several monkeys: a grown one if there is one, or else the furthest along, and of those the one she has had longest', () => {
  assert.equal(after(withMonkeys(0, 2, 1), 'one grown').h.name, 'M1'); assert.equal(after(withMonkeys(0, 1, 1), 'two teens').h.name, 'M1'); assert.equal(after(withMonkeys(0, 0), 'two babies').h.name, 'M0');
});
test('no monkey: one comes with a suitcase, grown up already, even to a full zoo', () => {
  const r = after(withMonkeys(), 'none'); assert.equal(r.m.grew, 3); assert.equal(r.s.animals.length, r.was.animals.length + 1); assert.deepEqual(r.scenes, ['arrives']); assert.equal(r.h.name, '');
  const full = withMonkeys(); while (full.animals.length < Z.MAX_ANIMALS) full.animals.push(Object.assign(copy(full.animals[1]), { id: full.nextId++ })); after(full, 'full');
  const gone = withMonkeys(0); gone.animals.find(a => a.sp === 'monkey').alive = false; assert.equal(after(gone, 'only a memory').m.grew, 3);
});
test('a player on her first day is shown round first, and the story opens straight after', () => {
  const s = Z.newState(1.7e12, 'H', { first: true }); Z.upgrade(s); let t = opened(s); Z.tick(s, t + 5 * MIN); assert.equal(s.monkey.phase, 'quiet'); assert.equal(s.monkey.grew, 0); assert.ok(!Z.act(s, { type: 'monkey', do: 'clue' }, t + 5 * MIN).ok);
  const old = copy(OLD['4.21 first day, two met'].state); opened(old); assert.equal(old.monkey.grew, 0); assert.equal(monkeys(old).length, 0, 'nobody comes early');
  for (const z of [s, old]){ z.first.on = false; if (!monkeys(z).length && z === s) z.animals.push(Object.assign(copy(OLD['4.21 well played'].state.animals.find(a => a.sp === 'monkey')), { id: z.nextId++, stage: 0 })); t = opened(z); assert.equal(z.monkey.phase, 'clue'); assert.ok(T.hero(z)); assert.ok(T.clueDue(z, t)); assert.equal(z.monkey.grew, z === s ? 2 : 3); }
});
test('every zoo ever saved opens onto the story, and growing up overnight finishes no chapter for her', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = copy(o.state); if (s.first && s.first.on || s.monkey) continue; after(s, name); }
  const s = copy(OLD['v1 chapter 3'].state), arc = Z.upgrade(copy(s)).story.arc; opened(s); assert.equal(s.story.arc, arc); assert.equal(s.stats.grow || 0, 0);
});
test('points and the dark: her best is kept, dark needs two stars first, and nonsense is turned away', () => {
  const [s, p] = told(); p.no({ do: 'start', game: 'scoops', hard: true }); const go = (stars, score, hard) => { const r = p.ok({ do: 'start', game: 'scoops', hard }); p.wait(9000); return p.ok({ do: 'end', round: r.round, stars, score }); };
  let r = p.ok({ do: 'start', game: 'scoops' }); p.wait(9000); for (const bad of [-1, 1.5, '5', 1e6, NaN, null]) p.no({ do: 'end', round: r.round, stars: 1, score: bad }); p.ok({ do: 'end', round: r.round, stars: 2, score: 500 }); r = go(2, 900); assert.equal(r.top, 500); assert.ok(r.record); assert.ok(!go(1, 100).record); assert.equal(p.m().tops.scoops, 900); const left = T.left(s); go(2, 950, true); assert.equal(left - T.left(s), T.wage(2) + T.DANGER); assert.ok(p.m().dark.scoops);
});
test('a debt from the first version, which was in peanuts, is the same share of three Ethereum', () => { const s = zoo(); s.monkey = { id: T.hero(s).id, phase: 'debt', clues: 3, last: 1, owed: 300, paid: 120, gifts: 20, thrills: {}, best: { scoops: 2 }, plays: { scoops: 2 }, slips: {}, films: ['confess'], round: 2, open: null }; const p = player(s); assert.equal(T.eth(T.left(s)), '1.80'); p.round('scoops', 3); assert.equal(T.eth(T.left(s)), '1.30'); for (const f of fs.readdirSync(DIR).filter(f => /^monkey/.test(f))) assert.doesNotMatch(fs.readFileSync(path.join(DIR, f), 'utf8'), /peanut/i, f); });

test('junk is turned away, the test button is the admin\u2019s, and only the practice zoo is given a monkey', () => {
  const s = zoo(), p = player(s); for (const d of [undefined, null, 5, {}, [], '', 'constructor', '__proto__', 'now']) p.no({ do: d }); assert.ok(p.act({ do: 'now' }, { admin: true }).ok);
  const e = Z.newState(Date.now(), 'H', { first: true }), n = e.animals.length; assert.ok(!Z.act(e, { type: 'monkey', do: 'now' }, Date.now(), { admin: true }).ok); assert.equal(e.animals.length, n); const r = Z.act(e, { type: 'monkey', do: 'now' }, Date.now(), { admin: true, practice: true }); assert.ok(r.ok, r.error); assert.equal(T.hero(e).name, 'Bongo'); assert.equal(e.monkey.phase, 'clue');
});

test('the hidden game stays hidden, its files are served, and its words are plain', () => {
  const files = fs.readdirSync(DIR).filter(f => /^monkey/.test(f)), page = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), server = fs.readFileSync(path.join(DIR, '..', 'server', 'zoo.js'), 'utf8'); assert.equal(files.length, 14);
  for (const f of files){ assert.ok(page.includes('/zoo/' + f), f + ' is on the page'); assert.ok(server.includes("'" + f + "'"), f + ' is served'); assert.doesNotMatch(fs.readFileSync(path.join(DIR, f), 'utf8'), /[\u2013\u2014]|https?:/, f); }
  assert.ok(page.indexOf('/zoo/monkey.js') < page.indexOf('/zoo/sim.js') && page.indexOf('/zoo/monkey-view.js') < page.indexOf('/zoo/game.js'));
});

test('every face the story asks for is one that an animal can make', () => {
  const parts = fs.readFileSync(path.join(DIR, 'hd-parts.js'), 'utf8'), more = fs.readFileSync(path.join(DIR, 'hd-face.js'), 'utf8'), faces = new Set([...parts.slice(parts.indexOf('H.MOODS = ')).split('};')[0].matchAll(/(\w+): \{ eyes/g), ...more.matchAll(/(\w+): \{ eyes/g)].map(m => m[1])); assert.ok(faces.size > 12);
  for (const f of fs.readdirSync(DIR).filter(f => /^monkey-/.test(f))) for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/mood: ([^,}]+)/g)) for (const w of m[1].replace(/=== '\w+'/g, '').matchAll(/'(\w+)'/g)) assert.ok(faces.has(w[1]), f + ': ' + w[1]);
  // and the ones written beside the lines of the films: 'hero:guilty gus:smug'
  const film = fs.readFileSync(path.join(DIR, 'monkey-films.js'), 'utf8'), said = [...film.matchAll(/, (?:0|true), '((?:\w+:\w+ ?)+)'\)/g)].flatMap(m => m[1].split(' ')); assert.ok(said.length > 160, 'most lines have a feeling'); for (const x of said){ const [who, mood] = x.split(':'); assert.ok(faces.has(mood), x); assert.ok(['hero', 'small', 'dealer', 'gus', 'duchess', 'fingers', 'nana', 'tiny', 'slowe'].includes(who), x); }
});
