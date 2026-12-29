// How the animals live (zoo/living.js): friends, naps, wishes, surroundings and the grown-up looks that care makes. The
// promise that matters most is tested first: none of it makes a missed day harder than it was.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const P = require('../zoo/portraits.js');
const L = Z.living, LV = Z.LV, H = Z.HOUR;
const T0 = Date.parse('2027-03-01T15:00:00Z');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'zoo', f), 'utf8');
const copy = x => JSON.parse(JSON.stringify(x));
const put = (s, item, x, y) => { s.decor.owned[item] = (s.decor.owned[item] || 0) + 1; const r = Z.act(s, { type: 'place', item, x, y }, s.last); assert.ok(r.ok, item + ' ' + r.error); return s.decor.placed[s.decor.placed.length - 1].uid; };
const well = s => { for (const a of s.animals) Object.assign(a, { food: 90, joy: 80, clean: 90, health: 100, sick: false }); return s; };
// a zoo of n animals past the first chapter
function zoo(n = 5, at = T0){
  const s = Z.newState(at, 'H'); s.story.arc = 2; s.story.done = ['home', 'rescue'];
  const ids = Z.SPECIES.map(x => x.id);
  while (s.animals.length < n){ const sp = ids[(s.animals.length * 7) % 40]; s.animals.push(Object.assign(copy(s.animals[0]), { id: s.nextId++, sp, genes: Z.speciesGenes(sp, 'z' + s.animals.length) })); }
  s.animals.length = n;
  return well(s);
}
const oldSave = s => { s = copy(s); delete s.bonds; delete s.asks; for (const a of s.animals){ delete a.rest; delete a.nap; delete a.bed; delete a.care; } return s; };
// the same calls with everything of this file switched off: the numbers as they were
function without(f){ const step = L.step; L.step = () => () => 1; try { return f(); } finally { L.step = step; } }

test('neglect is no harsher than it was: old saves and new, small zoos and full ones, indoors and out', () => {
  const starts = [zoo(5), zoo(20), oldSave(zoo(5)), oldSave(zoo(20))];
  const inside = zoo(20); for (const [d, x, y] of [['tub', 0, 3], ['ball', 4, 4], ['yarn', 5, 5], ['fort', 8, 5], ['fireplace', 6, 2]]) put(inside, d, x, y); inside.animals.forEach((a, i) => { a.where = i % 3 ? 'house' : 'yard'; a.stage = i % 3; }); starts.push(inside, oldSave(inside));
  const poor = zoo(20); poor.animals.forEach((a, i) => Object.assign(a, { food: 10 + i, joy: 5 * (i % 4), clean: 12, health: 40 + i, sick: i % 2 === 0, rest: 0 })); starts.push(poor, oldSave(poor));
  for (const [i, start] of starts.entries()){
    const run = () => { const s = copy(start), rows = [], last = {}; for (let h = 1; h <= 110; h++){ Z.tick(s, start.last + h * H); rows.push(Object.fromEntries(s.animals.map(a => [a.id, [a.food, a.clean, a.joy, a.health]]))); for (const a of s.animals) last[a.id] = h; } return { rows, last }; };
    const before = without(run), now = run();
    for (const id in before.last) assert.ok(now.last[id] >= before.last[id], `zoo ${i}, animal ${id}: ${now.last[id]} h, was ${before.last[id]} h`);
    before.rows.forEach((row, h) => { for (const id in row){ const a = now.rows[h][id], b = row[id]; assert.ok(a && a.every((v, k) => v >= b[k] - 1e-9), `zoo ${i}, hour ${h}, animal ${id}: ${a} was ${b}`); } });
  }
});

test('how fast joy goes down: never faster than usual, never slower than half', () => {
  const s = zoo(20); for (const [d, x, y] of [['tub', 0, 3], ['ball', 4, 4], ['yarn', 5, 5], ['slide', 7, 4], ['fort', 8, 6], ['fireplace', 6, 2]]) put(s, d, x, y);
  s.animals.forEach((a, i) => { a.where = i % 2 ? 'house' : 'yard'; });
  const seen = new Set();
  for (let h = 1; h < 60; h++){ const ease = L.step(s, T0 + h * H, 1); for (const a of s.animals){ const e = ease(a); assert.ok(e >= 0.5 && e <= 1, e); seen.add(e.toFixed(3)); } }
  assert.ok(seen.size > 5, 'and it depends on the life it has');
});

test('animals in the same place become friends in a day or two, three at most, and it is good for them', () => {
  const s = zoo(5); let first = 0;
  for (let h = 1; h <= 96; h++){ Z.tick(s, T0 + h * H); well(s); if (!first && s.animals.some(a => L.friendsOf(s, a).length)) first = h; }
  assert.ok(first > 6 && first <= 48, 'first friends after ' + first + ' h');
  assert.ok(s.events.some(e => e.k === 'friends' && e.names.length === 2));
  const big = zoo(20); for (let h = 1; h <= 24 * 30; h++){ Z.tick(big, T0 + h * H); well(big); big.events = []; }
  for (const a of big.animals) assert.ok(L.friendsOf(big, a).length <= LV.MAX_FRIENDS, 'three at most');
  assert.ok(big.animals.filter(a => L.friendsOf(big, a).length).length >= 14, 'most of a full zoo finds somebody in a month');
  // near a friend or not
  const t = zoo(5), [a, b] = t.animals; t.bonds = { [a.id + ':' + b.id]: 60 }; a.rest = b.rest = 80;
  const near = L.step(copy(t), T0 + H, 1)(a); const apart = copy(t); apart.animals[1].where = 'house'; assert.ok(near < L.step(apart, T0 + H, 1)(apart.animals[0]));
  // kept apart: no new friendships across places, and nothing is lost
  const w = zoo(2); w.animals[1].where = 'house'; w.bonds = { [w.animals[0].id + ':' + w.animals[1].id]: 50 }; for (let h = 1; h < 72; h++){ Z.tick(w, T0 + h * H); well(w); } assert.equal(L.friendsOf(w, w.animals[0]).length, 1);
});

test('friendships leave with an animal, and never crowd out bigger news', () => {
  const s = zoo(4); const [a, b, c] = s.animals; Z.tick(s, T0 + 1000);
  s.bonds = { [a.id + ':' + b.id]: 90, [b.id + ':' + c.id]: 90 }; a.stage = 2; a.joy = a.health = 100;
  assert.ok(Z.act(s, { type: 'rehome', id: a.id }, T0 + 2000).ok); Z.tick(s, T0 + 3000);
  assert.deepEqual(Object.keys(s.bonds).filter(k => k.split(':').includes(String(a.id))), []); assert.equal(L.friendsOf(s, b).length, 1);
  const n = zoo(20); n.events = [{ k: 'home', ids: [1] }]; for (let h = 1; h < 24 * 14; h++){ Z.tick(n, T0 + h * H); well(n); } assert.equal(n.events[0].k, 'home');
});

test('rest: tired after about a day, then a nap by itself; a bed is better, and tucking in is only for the sleepy', () => {
  const s = zoo(3), a = s.animals[0]; a.rest = 100; let napAt = 0;
  for (let h = 1; h < 48 && !napAt; h++){ Z.tick(s, T0 + h * H); well(s); if (L.napping(a, s.last)) napAt = h; }
  assert.ok(napAt > 18 && napAt < 36, 'napped after ' + napAt);
  Z.tick(s, s.last + 3 * H); assert.ok(a.rest > 60, 'rested: ' + a.rest); assert.ok(!L.napping(a, s.last));
  const t = zoo(4), [x, y, z] = t.animals, bed = put(t, 'bed', 3, 4);
  assert.match(Z.act(t, { type: 'nap', id: x.id }, T0).error, /not sleepy/);
  x.where = y.where = 'house'; x.rest = y.rest = z.rest = 40;
  const hearts = t.hearts; assert.ok(Z.act(t, { type: 'nap', id: x.id }, T0).ok); assert.equal(t.hearts, hearts + 1); assert.equal(x.bed, bed);
  assert.match(Z.act(t, { type: 'nap', id: x.id }, T0).error, /asleep/, 'no hearts for asking twice');
  assert.ok(Z.act(t, { type: 'nap', id: y.id }, T0).ok); assert.equal(y.bed, 0, 'one to a bed'); assert.ok(Z.act(t, { type: 'nap', id: z.id }, T0).ok); assert.equal(z.bed, 0, 'no bed in the yard');
  Z.tick(t, T0 + H); assert.ok(x.rest > y.rest, 'a bed is better');
  assert.ok(Z.act(t, { type: 'stow', uid: bed }, T0 + H).ok); Z.tick(t, T0 + 1.1 * H); assert.equal(x.bed, 0, 'the bed was put away');
  x.joy = 30; assert.ok(Z.act(t, { type: 'play', id: x.id }, T0 + 1.2 * H).ok); assert.ok(!L.napping(x, T0 + 1.2 * H), 'playing wakes it');
  y.food = 30; assert.ok(Z.act(t, { type: 'feed', id: y.id, food: 'fruit' }, T0 + 1.2 * H).ok); assert.ok(L.napping(y, T0 + 1.2 * H), 'a midnight snack does not');
  const u = zoo(1), v = u.animals[0]; v.rest = 30; Z.act(u, { type: 'nap', id: v.id }, T0); Z.act(u, { type: 'skip', hours: 5 }, T0, { admin: true }); assert.ok(!L.napping(v, T0), 'the test button moves naps along too');
});

test('a lullaby really sends somebody to sleep', () => {
  const s = zoo(3), a = s.animals[0]; a.where = 'house'; const bed = put(s, 'bed', 3, 4);
  const r = Z.act(s, { type: 'mini-start', game: 'lullaby', id: a.id }, T0); assert.ok(r.ok, r.error);
  assert.ok(Z.act(s, { type: 'mini-end', round: r.round }, T0 + 60000).ok); assert.ok(L.napping(a, T0 + 60000)); assert.equal(a.bed, bed);
});

test('wishes: two or three a day after the first chapter, the same all day, only for what can be done', () => {
  const s = Z.newState(T0, 'H'); Z.tick(s, T0 + H); assert.equal(s.asks, undefined, 'the first chapter is enough to do');
  const kinds = new Set();
  for (let i = 0; i < 300; i++){
    const n = 1 + i % 20, z = zoo(n, T0 + i * 7e6); if (i % 2){ put(z, 'slide', 0, 3); put(z, 'tub', 3, 3); put(z, 'fireplace', 6, 2); put(z, 'tank', 9, 2); put(z, 'yarn', 1, 6); put(z, 'bed', 5, 6); }
    delete z.asks; Z.tick(z, z.last + 1); const w = z.asks.list, again = JSON.stringify(z.asks);
    assert.ok(w.length <= 3 && w.length >= Math.min(n, 2)); assert.equal(new Set(w.map(x => x.id)).size, w.length); assert.equal(new Set(w.map(x => x.k)).size, w.length);
    for (const x of w){ kinds.add(x.k); const k = LV.WISHES[x.k], a = z.animals.find(q => q.id === x.id); assert.ok(a); assert.ok(L.wishText(z, x).length > 5 && L.wishText(z, x).length < 70);
      if (k.item) assert.ok(z.decor.placed.some(p => k.item.includes(p.item)), x.k); if (x.k === 'food') assert.ok(Z.likesOf(a).has(x.food)); if (x.k === 'pond') assert.ok(Z.swims(a)); if (x.k === 'pal') assert.ok(x.to !== x.id && z.animals.some(q => q.id === x.to)); }
    Z.tick(z, z.last + 60000); assert.equal(JSON.stringify(z.asks), again);
  }
  assert.deepEqual([...kinds].sort(), Object.keys(LV.WISHES).sort(), 'every kind turns up');
  const t = zoo(6); Z.tick(t, T0 + 1); const day = t.asks.day; Z.tick(t, T0 + 26 * H); assert.equal(t.asks.day, day + 1);
});

test('granting a wish: once, in the right place, and a page cannot make one up', () => {
  const s = zoo(6); Z.tick(s, T0 + 1); const [a, b, c, d] = s.animals, set = list => { s.asks = { day: Z.dayOf(T0), list }; };
  const go = (q, ok = true) => { const r = Z.act(s, q, T0 + 2); assert.equal(r.ok, ok, JSON.stringify(q) + ' ' + r.error); return r; };
  set([{ id: a.id, k: 'food', food: 'fish', done: false }, { id: b.id, k: 'slide', done: false }]);
  for (const id of [undefined, null, 'x', 1.5, -1, 9999, {}, [a.id], c.id]) go({ type: 'favor', id }, false);
  for (const id of [undefined, 'x', 9999, {}]) go({ type: 'nap', id }, false);
  a.food = 100; let h = s.hearts; assert.equal(go({ type: 'favor', id: a.id }).said, 'yum'); assert.equal(s.hearts, h + 1 + LV.WISH_HEARTS, 'even on a full tummy');
  go({ type: 'favor', id: a.id }, false);
  assert.match(go({ type: 'favor', id: b.id }, false).error, /slide/); put(s, 'slide', 0, 3);
  assert.match(go({ type: 'favor', id: b.id }, false).error, /house/); go({ type: 'move', id: b.id, where: 'house' });
  h = s.hearts; go({ type: 'favor', id: b.id, hearts: 500 }); assert.equal(s.hearts, h + 1 + LV.WISH_HEARTS + LV.ALL_HEARTS, 'the last one of the day pays a little more');
  // ordinary care that matches is the wish come true: food, a hug (also right after another), a game
  set([{ id: c.id, k: 'food', food: 'greens', done: false }, { id: d.id, k: 'cuddle', done: false }, { id: a.id, k: 'game', done: false }]);
  c.food = 40; go({ type: 'feed', id: c.id, food: 'honey' }); assert.equal(s.asks.list[0].done, false); c.food = 40; go({ type: 'feed', id: c.id, food: 'greens' }); assert.equal(s.asks.list[0].done, true);
  d.cuddled = T0; go({ type: 'cuddle', id: d.id }); assert.equal(s.asks.list[1].done, true); a.joy = 40; go({ type: 'play', id: a.id }); assert.equal(s.asks.list[2].done, true);
  // a playdate needs both in one place, and brings them closer; a wish goes when its friend has gone
  set([{ id: c.id, k: 'pal', to: b.id, done: false }]); go({ type: 'favor', id: c.id }, false); go({ type: 'move', id: c.id, where: 'house' }); const was = L.bond(s, b.id, c.id); go({ type: 'favor', id: c.id }); assert.ok(L.bond(s, b.id, c.id) > was + 5);
  set([{ id: c.id, k: 'pal', to: b.id, done: false }]); s.animals = s.animals.filter(x => x !== b); Z.tick(s, T0 + 3); assert.equal(s.asks.list.length, 0);
  // every other kind can be granted
  const z = zoo(3), x = z.animals[0]; for (const [i, px, py] of [['slide', 0, 3], ['tub', 3, 3], ['fireplace', 6, 2], ['tank', 9, 2], ['yarn', 1, 6], ['bed', 5, 6]]) put(z, i, px, py);
  for (const k of Object.keys(LV.WISHES)){ z.asks = { day: Z.dayOf(T0), list: [{ id: x.id, k, done: false, food: 'fish', to: z.animals[1].id }] }; x.where = LV.WISHES[k].where || 'yard'; const r = Z.act(z, { type: 'favor', id: x.id }, T0); assert.ok(r.ok && r.act, k + ' ' + r.error); assert.ok(z.asks.list[0].done); }
});

test('raised that way: what an animal got most of shows when it grows up, and not before', () => {
  const raise = care => { const s = zoo(1), a = s.animals[0]; a.stage = 1; for (const [type, n, food] of care) for (let i = 0; i < n; i++){ s.last += H; a.joy = a.clean = a.food = 50; const r = Z.act(s, { type, id: a.id, food }, s.last); assert.ok(r.ok, r.error); a.stage = 1; } a.xp = 200; a.born = T0 - 9 * Z.DAY; well(s); s.events = []; Z.tick(s, s.last + 1000); assert.equal(a.stage, 2); return { s, a }; };
  for (const [want, care] of [['sporty', [['play', 9], ['feed', 5, 'fish'], ['bathe', 2]]], ['chonky', [['feed', 8, 'honey'], ['play', 3]]], ['fluffy', [['cuddle', 14], ['play', 4]]], ['glossy', [['bathe', 7], ['play', 5]]], [undefined, [['play', 4], ['bathe', 2], ['cuddle', 5]]], [undefined, []]]){
    const { s, a } = raise(care); assert.equal(a.genes.build, want, JSON.stringify(a.care)); const e = s.events.find(x => x.k === 'grow'); assert.equal(e.genes.build, want, 'and the film of it knows');
    if (want){ assert.equal(L.buildOf(a).id, want); assert.ok(L.buildOf(a).title); }
  }
  const { a } = raise([['play', 9]]), g = Z.hybridGenes(a.genes, Z.speciesGenes('duck', 'd'), 'e'); assert.equal(g.build, undefined, 'its children are raised their own way');
});

test('the drawings: four looks for grown-ups only, asleep and sitting for everyone', () => {
  const document = { createElement: () => { const c = { px: new Map() }; c.getContext = () => ({ fillStyle: '', globalAlpha: 1, fillRect(x, y, w, h){ for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.px.set(Math.round(x + i) + ',' + Math.round(y + j), this.fillStyle); } }); return c; } };
  const self = {}; new Function('self', 'document', read('sprites.js'))(self, document); const A = self.ZooArt;
  const key = c => [...c.px].map(x => x.join('=')).sort().join(';'), n = c => [...c.px.keys()].filter(k => { const [x, y] = k.split(',').map(Number); return x >= 0 && y >= 0 && x < 32 && y < 32; }).length;
  for (const s of Z.SPECIES){
    const looks = [undefined, ...LV.BUILDS.map(b => b.id)].map(build => A.animal(Object.assign({}, s.g, { build }), 2, 0)); assert.equal(new Set(looks.map(key)).size, 5, s.id + ' has five looks');
    assert.ok(n(looks[2]) > n(looks[1]), s.id + ': chonky is bigger than sporty'); for (const l of looks) assert.ok(n(l) > 250, s.id);
    for (const st of [0, 1]) assert.equal(key(A.animal(Object.assign({}, s.g, { build: 'chonky' }), st, 0)), key(A.animal(s.g, st, 0)));
    for (const st of [0, 1, 2]){ const up = A.animal(s.g, st, 0), down = A.animal(s.g, st, 4), sit = A.animal(s.g, st, 5); for (const c of [down, sit]) assert.ok(n(c) > 150, s.id + ' ' + st); assert.notEqual(key(down), key(up), s.id); assert.notEqual(key(down), key(sit), s.id); if (s.g.body !== 'whale') assert.notEqual(key(sit), key(up), s.id); }
  }
});

test('surroundings: every kind has some, the yard and the house can be enough for all of them, and new places count', () => {
  for (const sp of Z.SPECIES) assert.ok(LV.HOME_OF[sp.id] && LV.HOME_OF[sp.id].every(h => LV.BY_HABITAT[h]), sp.id);
  assert.equal(Object.keys(LV.HOME_OF).length, Z.SPECIES.length, 'and nobody who is not here');
  const s = zoo(5), monkey = s.animals.find(a => a.sp === 'monkey'), otter = s.animals.find(a => a.sp === 'otter');
  assert.ok(L.habitatOf(s, otter).ok, 'the pond'); assert.ok(!L.habitatOf(s, monkey).ok); monkey.where = 'house'; assert.ok(!L.habitatOf(s, monkey).ok);
  put(s, 'fern', 0, 3); assert.equal(L.habitatOf(s, monkey).have, 1); put(s, 'garland', 0, 0); assert.ok(L.habitatOf(s, monkey).ok);
  const has = {}; for (const k in LV.DECOR_HAS){ const [kind, id] = k.includes(':') ? k.split(':') : ['decor', k]; assert.ok(kind === 'decor' ? Z.BY_DECOR[id] : (kind === 'wall' ? Z.WALLS : Z.FLOORS).some(w => w.id === id), k); for (const h in LV.DECOR_HAS[k]) has[h] = (has[h] || 0) + LV.DECOR_HAS[k][h]; }
  const garden = zoo(5), lion = Object.assign(garden.animals[0], { sp: 'lion', genes: Z.speciesGenes('lion', 1) }); assert.ok(!L.habitatOf(garden, lion).ok); garden.outdoor = { owned: {}, placed: [{ item: 'sandbox', at: 'beach' }] }; assert.ok(!L.habitatOf(garden, lion).ok, 'at the other place'); garden.outdoor.placed[0].at = 'yard'; assert.ok(L.habitatOf(garden, lion).ok, 'outdoor things count where they stand');
  for (const h of LV.HABITATS) assert.ok(has[h.id] >= 2, 'the house can be made right for ' + h.id);
  otter.where = 'beach'; assert.ok(L.habitatOf(s, otter).ok); otter.where = 'the moon'; assert.ok(!L.habitatOf(s, otter).ok, 'a place nobody has described is only a place');
  const mix = { sp: 'hybrid', genes: Z.hybridGenes(Z.speciesGenes('monkey', 1), Z.speciesGenes('duck', 1), 'm'), where: 'yard' }; assert.ok(L.habitatOf(s, mix).ok, 'a mix takes after both');
});

test('a month of random care: the same every time, still a good save, and no number breaks', () => {
  const run = () => { const s = oldSave(zoo(8)), r = Z.rng('month'); let t = T0; for (let i = 0; i < 1500; i++){ t += r() * 60 * 60000; const a = s.animals[Math.floor(r() * s.animals.length)]; if (!a) break; Z.act(s, { type: ['feed', 'play', 'bathe', 'cuddle', 'nap', 'favor', 'medicine', 'move'][Math.floor(r() * 8)], id: a.id, food: ['fish', 'honey', 'greens'][i % 3], where: r() < 0.5 ? 'yard' : 'house' }, t); } return s; };
  const a = run(), text = JSON.stringify(a); assert.equal(JSON.stringify(run()), text); assert.ok(Z.valid(JSON.parse(text))); assert.doesNotMatch(text, /null,"(joy|rest|xp)|NaN/);
  assert.ok(a.animals.length >= 1); for (const x of a.animals) for (const k of ['food', 'joy', 'clean', 'health', 'rest']) assert.ok(Number.isFinite(x[k]) && x[k] >= 0 && x[k] <= 100, k);
  assert.ok(text.length < 60000, text.length + ' bytes');
});

test('the page has a picture for every wish and a use only for things that exist; painted portraits still show', () => {
  const window = {}; new Function('window', 'document', read('living-view.js'))(window, {}); const V = window.ZooLivingView;
  for (const k of [...Object.keys(LV.WISHES).filter(k => k !== 'food'), ...Object.keys(LV.FOOD_WISH)]){ assert.ok(V.ICONS[k], k); assert.equal(V.ICONS[k].length, 9); assert.ok(V.ICONS[k].every(r => r.length === 9), k); }
  for (const f of Z.FOODS) assert.ok(LV.FOOD_WISH[f.id], f.id);
  const uses = [...read('living-view.js').match(/const USES = \{([\s\S]*?)\n  \};/)[1].matchAll(/(\w+): \{ (?:at|front)/g)].map(m => m[1]); assert.ok(uses.length > 12); const outside = ['swings', 'sandbox', 'bench', 'lovebench', 'haybales']; for (const u of uses) assert.ok(Z.BY_DECOR[u] || outside.includes(u), u);
  const g = Object.assign(Z.speciesGenes('otter', 'x'), { build: 'glossy' }); assert.match(P.idOf(g, 2), /^mix-/);
  const root = { ZooSim: Z, ZooArtList: { 'otter-2': 'webp' } }; new Function('self', 'module', read('portraits.js'))(root, undefined); assert.equal(root.ZooPortraits.fileOf(g, 2), 'otter-2.webp', 'the usual picture until its own is painted');
});
