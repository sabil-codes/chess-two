// The mountain (zoo/wild*.js): twelve parts in their order, nothing that can be lost, bought or done wrong; every word there is, is sound, and every
// page says where it stands written; and each of the things to do can be done, by whoever plays badly too. The page itself: test/zoo-page.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const Z = require('../zoo/sim.js'), Y = require('../zoo/wild.js'), W = require('../zoo/wild-words.js'), K = require('../zoo/wild-kinds.js'), P = require('../zoo/places.js'), V = require('../zoo/voices.js');
const T0 = new Date(2026, 11, 29, 12).getTime(), MIN = 6e4, H = 36e5, DAY = 864e5, copy = x => JSON.parse(JSON.stringify(x)), OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), BILL = [0, 2, 5, 9];
const zoo = () => { const s = Z.newState(T0, 'Hanan'); if (s.first) s.first.on = false; s.animals.forEach(a => Object.assign(a, { food: 60, joy: 50, clean: 80, health: 100, sick: false })); s.last = T0; return Z.upgrade(s); };
const go = (s, t) => Z.act(s, { type: 'wild-go' }, t), done = (s, round, t, work) => Z.act(s, Object.assign({ type: 'wild-done', round }, work ? { work } : {}), t), next = (s, t) => { const c = Y.now(s), a = go(s, t); assert.ok(a.ok, a.error); assert.equal(a.ch, c.id); return done(s, a.round, t + MIN, c.play === 'bill' ? BILL : null); };

test('the whole way: twelve parts, one after another, each sets one kind free; what comes home is hers, and there is no price and no wage', () => {
  const s = zoo(), hearts = s.hearts, had = copy(s.animals.map(a => [a.id, a.name, a.stage])); let t = T0;
  for (const c of Y.CH){ t += 5 * MIN; const r = next(s, t); assert.ok(r.ok, r.error); assert.equal(r.kind, c.kind); assert.ok(Y.met(s, c.kind)); assert.equal(!!r.thing, !!c.thing); if (c.thing){ assert.equal(s[c.thing[0]].owned[c.thing[1]], 1); assert.equal(r.thing.name.length > 3, true); } }
  assert.ok(Y.over(s)); assert.equal(go(s, t + H).ok, false); assert.equal(s.hearts, hearts); assert.deepEqual(s.animals.map(a => [a.id, a.name, a.stage]), had); assert.deepEqual(copy(s.wild.bill), BILL); assert.equal(new Set(Y.CH.map(c => c.kind)).size, 12); assert.equal(K.KINDS.length, 12);
});

test('the server believes nothing: not begun, done twice, too quick, a bill of nonsense, or somebody who is not up there', () => {
  const s = zoo(), no = (a, t) => { const was = JSON.stringify([s.wild, s.decor.owned, s.outdoor.owned]), r = Z.act(s, a, t); assert.equal(r.ok, false, JSON.stringify(a)); assert.equal(typeof r.error, 'string'); assert.equal(JSON.stringify([s.wild, s.decor.owned, s.outdoor.owned]), was); };
  no({ type: 'wild-done', round: 1 }, T0); no({ type: 'wild-nothing' }, T0); const a = go(s, T0); no({ type: 'wild-done', round: a.round }, T0 + 2000); for (const round of [0, 2, '1', null, undefined, 1.5, {}]) no({ type: 'wild-done', round }, T0 + MIN); assert.ok(done(s, a.round, T0 + MIN).ok); no({ type: 'wild-done', round: a.round }, T0 + 2 * MIN);
  next(s, T0 + H); const b = go(s, T0 + 2 * H); for (const work of [undefined, null, 'x', [], [0, 1, 2], [0, 0, 1, 2], [0, 1, 2, 10], [0, 1, 2, -1], [0, 1, 2, '3'], [0.5, 1, 2, 3], Array(11).fill(0), { length: 4 }]) no({ type: 'wild-done', round: b.round, work }, T0 + 2 * H + MIN); assert.ok(done(s, b.round, T0 + 2 * H + MIN, BILL).ok);
  for (const who of [undefined, null, 'constructor', '__proto__', 'eagle', 'lion', 3, {}]) no({ type: 'wild-leave', who }, T0 + 3 * H);
});

test('nothing is lost: broken off, begun again, or left standing overnight; and whoever stays away for a year finds everybody there, grown, with young ones', () => {
  const s = zoo(), a = go(s, T0), b = go(s, T0 + 1000); assert.notEqual(a.round, b.round); assert.equal(done(s, a.round, T0 + MIN).ok, false); assert.ok(done(s, b.round, T0 + MIN).ok);
  const c = go(s, T0 + H); assert.equal(done(s, c.round, T0 + 14 * H).ok, false); assert.equal(s.wild.n, 1); assert.ok(next(s, T0 + 15 * H).ok); const met = copy(s.wild.met);
  assert.equal(Y.age(s, 'porcupine', T0 + 2 * MIN), 0); assert.equal(Y.age(s, 'porcupine', T0 + 4 * DAY), 1); assert.equal(Y.age(s, 'porcupine', T0 + 9 * DAY), 2); assert.equal(Y.young(s, 'porcupine', T0 + 9 * DAY), false); Z.act(s, { type: 'pet', id: s.animals[0].id }, T0 + 365 * DAY); Z.upgrade(s); assert.deepEqual(copy(s.wild.met), met); assert.equal(s.wild.n, 2); assert.ok(Y.young(s, 'wolf', T0 + 365 * DAY));
});

test('something to eat, once a day each; after five times it comes down to the zoo at its own hour, never more than two at once', () => {
  const s = zoo(); let t = T0; for (let i = 0; i < 12; i++) next(s, t += H / 4); const leave = (who, t) => Z.act(s, { type: 'wild-leave', who }, t); for (let d = 1; d <= 5; d++) for (const k of K.KINDS){ const r = leave(k.id, T0 + d * DAY); assert.ok(r.ok, r.error); assert.equal(r.near, d); assert.equal(r.tame, d === 5); assert.equal(leave(k.id, T0 + d * DAY + H).ok, false); }
  const seen = new Set(); for (let day = 0; day < 30; day++) for (let hour = 0; hour < 24; hour++){ const l = Y.down(s, hour, day); assert.ok(l.length <= 2 && new Set(l).size === l.length); l.forEach(x => seen.add(x)); } assert.equal(seen.size, 12, 'everybody comes some time');
});

test('every old save goes up, and keeps all it had; an odd one is put right', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = Z.upgrade(copy(o.state)), was = JSON.stringify([s.animals.map(a => [a.id, a.name, a.stage]), s.hearts, s.decor.owned, s.outdoor && s.outdoor.owned]); assert.ok(s.wild && s.wild.n === 0, name); assert.equal(JSON.stringify([s.animals.map(a => [a.id, a.name, a.stage]), s.hearts, s.decor.owned, s.outdoor && s.outdoor.owned]), was); if (s.first) s.first.on = false; const r = next(s, (s.last || T0) + 1000); assert.ok(r.ok, name + ': ' + r.error); }
  for (const bad of [null, 5, [], 'x', { n: -1, round: 'a', open: { ch: 'x' }, met: [], near: 0, left: null, bill: [1] }, { n: 3, met: { lion: 4, wolf: 'x' }, near: { __proto__: 1 } }]){ const s = zoo(); s.wild = copy(bad); Z.upgrade(s); assert.equal(s.wild.bill, null); for (let i = 0; i < s.wild.n; i++) assert.ok(Y.met(s, Y.CH[i].kind)); assert.ok(next(s, T0 + 1000).ok); }
  const s = zoo(); s.first = { on: true, met: [], seen: {} }; assert.equal(Y.isOpen(s), false); assert.equal(go(s, T0).ok, false);
});

test('what comes home is never sold, and stands where such things stand', () => {
  for (const d of Y.DECOR){ assert.equal(Z.BY_DECOR[d.id].price, 0); assert.equal(Z.act(zoo(), { type: 'buy', kind: 'decor', id: d.id, item: d.id }, T0).ok, false); } for (const d of Y.OUTDOOR){ assert.ok(P.BY_OUT[d.id]); assert.equal(Z.act(zoo(), { type: 'outbuy', item: d.id, id: d.id }, T0).ok, false); }
  for (const c of Y.CH) if (c.thing) assert.ok((c.thing[0] === 'decor' ? Y.DECOR : Y.OUTDOOR).some(d => d.id === c.thing[1]), c.id); for (const k of K.KINDS) assert.ok(!Z.SPECIES.some(x => x.id === k.id && x.id.startsWith('wild')), 'none of them can be adopted');
});

test('the words: everything a part needs is there, no line is long, no name is missing, and what is left out is left out', () => {
  const all = W.all(); assert.ok(all.length > 250, 'there are ' + all.length); for (const [at, who, text] of all){ assert.ok(typeof text === 'string' && text.trim().length > 1, at); assert.ok(text.length <= 260, at + ' ' + text.length + ': ' + text); assert.ok(who === 'n' || who === 'k' || W.NAMES[who], at + ' ' + who); assert.ok(!/[\u2014\u2013]|  |undefined|TODO/.test(text), text); assert.ok(!/\{(?!k\})/.test(text), text); assert.ok(!/\b(allah|quran|koran|prophet|prayer|adhan|capitalis[mt]|comrade|savages?|barbarians?|terrorists?)\b/i.test(text), text); assert.ok(!/\b(neighbor|favorite|color|honor|gray)s?\b/i.test(text), text); }
  for (const c of Y.CH){ const p = W.PART[c.id]; assert.ok(p.name && p.go && ['day', 'late', 'dusk', 'night'].includes(p.light), c.id); assert.equal(p.how.length, 3); assert.ok(p.before.length >= 3 && p.after.length >= 2, c.id); assert.ok(p.before.concat(p.after).some(l => Array.isArray(l) && l[0] === c.kind), c.id + ': the animal speaks for itself'); assert.ok(p.page.title && p.page.text.length >= 2 && p.page.src.length >= 1, c.id + ': a page, and where it stands written'); assert.ok(p.before.concat(p.after).filter(l => l.ask).every(l => l.ask.length === 2 && l.ask.every(a => a[0].length < 40)), c.id); if (p.film) assert.ok(W.FILM[p.film]); }
  for (const k of K.KINDS){ assert.equal(W.SAY[k.id].length, 3); assert.ok(W.FACT[k.id].is && W.FACT[k.id].was); assert.equal(k.own.length, 3); assert.ok(W.FOOD[k.likes], k.id); } assert.equal(W.BILL.length, Y.LINES); assert.equal(W.PRICES.length, 7);
});

test('it takes the side of people and land against a rule, and never a side against a people', () => {
  const all = W.all().map(x => x[2]).concat(Object.values(W.PART).flatMap(p => [p.page.title, ...p.page.text]), Object.values(W.FACT).flatMap(f => [f.is, f.was]), W.BILL).join('\n'); assert.ok(!/[\u2014\u2013]|undefined/.test(all)); assert.match(all, /I have no quarrel with a people/); assert.match(all, /Maurice Audin/); assert.ok(!/\b(kill|death to|filthy|dirty) (the |all )?(french|europeans|settlers|christians|jews)\b/i.test(all)); for (const name of ['1830', '1857', '1871', '1945', '1954', '1962']) assert.ok(all.includes(name), name); assert.ok(/Lalla Fatma N.Soumer/.test(all));
});

test('twelve voices: none is among the zoo\u2019s own kinds, each is short, low and soft, and no two say hello alike', () => {
  const hellos = new Set(); for (const k of K.KINDS){ assert.ok(!Object.keys(V.SOUND).includes('wild-' + k.id)); const v = V.SOUND['wild-' + k.id]; assert.ok(v && v.says, k.id); hellos.add(JSON.stringify(v.hello));
    for (const stage of [0, 1, 2]) for (const how of ['hello', 'happy', 'need']){ const g = K.genes(k.id, stage), d = V.render(g, stage, how, 1); let pk = 0, e = 0; for (const x of d){ pk = Math.max(pk, Math.abs(x)); e += x * x; } const secs = d.length / 22050; assert.ok(secs > 0.12 && secs < 1.9, k.id + how + stage + ' ' + secs); assert.ok(pk > 0.02 && pk <= 1, k.id + how + stage + ' ' + pk); assert.ok(e > 0); } } assert.equal(hellos.size, 12);
});
