// The train journeys (zoo/trains*.js): a seat for everyone and no price; what comes home is hers; nothing can be lost by staying away, by turning
// round or by an update; and every word there is, is sound. The whole page is ridden in test/zoo-page.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const Z = require('../zoo/sim.js'), T = require('../zoo/trains.js'), W = require('../zoo/trains-words.js'), P = require('../zoo/places.js');
const T0 = new Date(2026, 11, 29, 12).getTime(), H = 36e5, copy = x => JSON.parse(JSON.stringify(x)), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), TRAY = [[0, 0, 0], [1, 26, 0], [2, 50, 40], [3, 72, 99], [0, 88, 14]];
function zoo(n = 5){ const s = Z.newState(T0, 'Hanan'), kinds = Z.SPECIES.map(k => k.id); if (s.first) s.first.on = false; while (s.animals.length < n) s.animals.push(Object.assign(copy(s.animals[0]), { id: s.nextId++, name: 'Pip' + s.nextId, sp: kinds[s.animals.length % kinds.length], genes: Z.speciesGenes(kinds[s.animals.length % kinds.length], 'z' + s.nextId) })); s.animals.length = n; s.animals.forEach((a, i) => Object.assign(a, { food: 50, joy: 40, clean: 60, health: 100, sick: false, stage: i % 3 })); s.last = T0; return Z.upgrade(s); }
const go = (s, to, t, who = s.animals.slice(0, 2).map(a => a.id)) => Z.act(s, { type: 'trains-go', to, who }, t), done = (s, round, t, o = {}) => Z.act(s, Object.assign({ type: 'trains-done', round }, o), t);
function trip(s, to, t){ const a = go(s, to, t); assert.ok(a.ok, a.error); return done(s, a.round, t + 60000, to === 'constantine' ? { work: TRAY } : {}); }

test('every place: something for the first visit, something else for the second, and a treat for everybody each time', () => {
  for (const p of T.PLACES){ const s = zoo(6), hearts = s.hearts, got = []; for (let i = 0; i < 4; i++){ const food = s.animals.map(a => a.food), r = trip(s, p.id, T0 + (i + 1) * 5 * 60000); assert.ok(r.ok, r.error); assert.equal(r.visit, i); assert.equal(r.treat, p.treat); got.push(r.thing && r.thing.id); s.animals.forEach((a, k) => assert.ok(a.food > food[k] - 1 && a.food <= 100 && a.joy <= 100)); }
    assert.deepEqual(got, [p.things[0][1], p.things[1][1], null, null]); for (const [where, id] of p.things) assert.equal(s[where].owned[id], 1, id); assert.equal(s.hearts, hearts, 'no price, and no wage either'); assert.equal(T.times(s, p.id), 4); }
});

test('who rides: one to three, alive and well; nobody is moved, renamed or worse off', () => {
  const s = zoo(6); s.animals[4].sick = true; s.animals[5].alive = false; const id = i => s.animals[i].id, was = copy(s.animals.map(a => [a.id, a.name, a.where, a.stage]));
  for (const who of [undefined, null, [], [id(0), id(0)], [id(0), id(1), id(2), id(3)], [id(4)], [id(5)], [999], ['1'], [1.5], { length: 1 }, 'all']) assert.equal(Z.act(s, { type: 'trains-go', to: 'algiers', who }, T0).ok, false, JSON.stringify(who)); for (const to of [undefined, null, 'paris', 'constructor', '__proto__', 3, {}]) assert.equal(go(s, to, T0).ok, false); assert.equal(s.trains.open, null);
  assert.ok(go(s, 'algiers', T0, [id(0), id(1), id(3)]).ok); assert.deepEqual(copy(s.animals.map(a => [a.id, a.name, a.where, a.stage])), was); assert.deepEqual(T.queue(s).map(a => a.id), [id(0), id(1), id(2), id(3)]); done(s, 1, T0 + 60000); assert.equal(T.queue(s)[0].id, id(2), 'who has not been comes first');
});

test('the server believes nothing: a ride never begun, finished twice, too quick, or with an odd tray', () => {
  const s = zoo(), no = (a, t = T0 + 60000) => { const was = JSON.stringify([s.trains, s.decor.owned, s.outdoor.owned]), r = Z.act(s, a, t); assert.equal(r.ok, false, JSON.stringify(a)); assert.equal(typeof r.error, 'string'); assert.equal(JSON.stringify([s.trains, s.decor.owned, s.outdoor.owned]), was); };
  no({ type: 'trains-done', round: 1 }); no({ type: 'trains-nothing' }); const r = go(s, 'constantine', T0); no({ type: 'trains-done', round: r.round, work: TRAY }, T0 + 2000); for (const round of [0, 2, '1', null, undefined, 1.5]) no({ type: 'trains-done', round, work: TRAY });
  for (const work of [undefined, null, [], 'x', [[0, 0]], [[4, 0, 0]], [[0, 101, 0]], [[0, 0, 100]], [[0, 0.5, 0]], [['0', 1, 1]], Array(65).fill([0, 1, 1])]) no({ type: 'trains-done', round: r.round, work });
  const ok = done(s, r.round, T0 + 60000, { work: TRAY }); assert.ok(ok.ok, ok.error); assert.deepEqual(s.trains.tray, TRAY); no({ type: 'trains-done', round: r.round, work: TRAY });
});

test('nothing is lost: a trip broken off costs nothing and starts again at once, a train left standing overnight is only gone home, and staying away changes nothing', () => {
  const s = zoo(); go(s, 'kabylia', T0); const b = go(s, 'timimoun', T0 + 1000); assert.ok(b.ok, 'a new one simply takes its place'); assert.ok(done(s, b.round, T0 + 60000).ok); const c = go(s, 'tassili', T0 + 70000); assert.equal(done(s, c.round, T0 + 70000 + 13 * H).ok, false); assert.equal(T.times(s, 'tassili'), 0); assert.ok(trip(s, 'tassili', T0 + 14 * H).ok);
  const been = copy(s.trains.been); Z.advance ? Z.advance(s, T0 + 200 * 24 * H) : 0; Z.upgrade(s); assert.deepEqual(copy(s.trains.been), been);
});

test('every old save rides, and keeps all it had; an odd one is put right', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = Z.upgrade(copy(o.state)), was = [s.animals.length, s.hearts, JSON.stringify(s.decor.owned), JSON.stringify(s.outdoor && s.outdoor.owned)]; assert.ok(s.trains && s.trains.n === 0, name); assert.deepEqual([s.animals.length, s.hearts, JSON.stringify(s.decor.owned), JSON.stringify(s.outdoor && s.outdoor.owned)], was); if (s.first) s.first.on = false; s.animals.forEach(x => { if (x.alive) Object.assign(x, { sick: false, health: 100, food: 80, clean: 80 }); }); const t = (s.last || T0) + 1000, a = T.queue(s)[0]; if (!a) continue; const g = go(s, 'algiers', t, [a.id]); assert.ok(g.ok, name + ': ' + g.error); assert.ok(done(s, g.round, t + 60000).ok, name); }
  for (const bad of [null, 5, [], 'x', { n: -1, round: 'a', open: { to: 'x' }, been: [], rides: 0, last: null, tray: [[9, 9, 9]] }]){ const s = zoo(); s.trains = bad; Z.upgrade(s); assert.ok(trip(s, 'kabylia', T0 + 1000).ok); assert.equal(s.trains.tray, null); }
});

test('the train stops for a new player once she has been shown round, and the next place is always one she has not seen', () => {
  const s = zoo(); s.first = { on: true, met: [], seen: {} }; assert.equal(T.isOpen(s), false); assert.equal(go(s, 'algiers', T0).ok, false); s.first.on = false; const seen = []; let t = T0; for (let i = 0; i < 5; i++){ const to = T.next(s); seen.push(to); t += 5 * 60000; assert.ok(trip(s, to, t).ok); } assert.deepEqual(seen, T.PLACES.map(p => p.id)); assert.equal(T.next(s), 'algiers', 'then the one longest ago');
});

test('what comes home is never sold, and stands where such things stand', () => {
  for (const d of T.DECOR){ const x = Z.BY_DECOR[d.id]; assert.ok(x, d.id); assert.equal(x.price, 0); const s = zoo(); assert.equal(Z.act(s, { type: 'buy', kind: 'decor', id: d.id, item: d.id }, T0).ok, false); } for (const d of T.OUTDOOR){ assert.ok(P.BY_OUT[d.id]); assert.equal(Z.act(zoo(), { type: 'outbuy', item: d.id, id: d.id }, T0).ok, false); }
  assert.ok([...T.DECOR, ...T.OUTDOOR].every(d => d.id.startsWith('trains-')));
});

test('the words: everything a place needs is there, no line is long, no name of a sound or a person is missing, and nothing is a sermon', () => {
  const all = W.all(); assert.ok(all.length > 250); for (const [at, who, text] of all){ assert.ok(typeof text === 'string' && text.trim().length > 1, at); assert.ok(text.length <= 180, at + ': ' + text); assert.ok(who === 'n' || who === 'a' || who === 'k' || W.NAMES[who], at + ' ' + who); assert.ok(!/[\u2014\u2013]|  |undefined|TODO/.test(text), text); assert.ok(!/\{(?![abk]\})/.test(text), text); assert.ok(!/\b(allah|quran|koran|prophet|prayer|adhan|capitalis[mt]|comrade)\b/i.test(text), text); }
  for (const p of T.PLACES){ const w = W.PLACE[p.id]; assert.equal(w.light.length, 2); assert.equal(w.arrive.length, 2); assert.equal(w.thing.how.length, 3); assert.equal(w.done.length, 2); assert.equal(W.THERE[p.id].length, 3); assert.ok(W.NAMES[w.thing.by]); assert.ok(w.talk[w.thing.by]); for (const l of Object.values(w.talk)) assert.equal(l.length, 3); assert.equal(W.RIDE[p.id].talk.length, 3); assert.ok(W.RIDE[p.id].land.length >= 4); }
  for (const n of Z.NATURES) assert.ok(W.WINDOW[n.id] && W.WINDOW[n.id].length === 2, n.id); assert.equal(W.fill("{k}, it's {a} and {b}", { a: 'Pip', b: 'Moe', k: 'Hanan' }), 'Hanan, it\u2019s Pip and Moe');
});
