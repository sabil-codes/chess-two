// The exchange and the neighbours' shelf (zoo/share.js): lending without a date, giving without a loss, a pantry that is everybody's, and an old
// zoo that only gets more out of it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js'), W = require('../zoo/days-words.js'), T = Z.Things, SH = Z.share, DAY = Z.DAY, T0 = Date.parse('2027-03-01T17:00:00Z');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), copy = x => JSON.parse(JSON.stringify(x));
const zoo = (hearts = 500) => { const s = Z.newState(T0, 'K'); Z.tick(s, T0); s.hearts = hearts; return s; }, act = (s, a, at = T0) => Z.act(s, a, at);
const yes = (s, a, at) => { const r = act(s, a, at); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); return r; }, no = (s, a, at) => { const was = JSON.stringify(s), r = act(s, a, at); assert.equal(r.ok, false, JSON.stringify(a)); assert.equal(JSON.stringify(s), was); return r.error; };

test('every old save: nothing is taken, what the pantry once cost comes back, and only once', () => {
  let some = 0; const shopped = copy(OLD['4.22 talked with']); Object.assign(shopped.state.things, { recipes: ['porridge', 'soup', 'cake'], goods: { oats: 4, cream: 2 }, dishes: { soup: 3 } }); // somebody who bought everything there was
  for (const [name, o] of Object.entries(Object.assign({ shopped }, OLD))){
    const was = copy(o.state), s = copy(o.state), t = was.things || {}, due = (t.recipes || []).reduce((n, id) => n + T.BY_RECIPE[id].was, 0) + Object.entries(t.goods || {}).reduce((n, [id, k]) => n + k * T.BY_GOOD[id].was, 0);
    Z.upgrade(s); assert.equal(s.hearts, (was.hearts || 0) + due, name); assert.equal(s.share.back, due); some += due; assert.equal(s.animals.length, was.animals.length); assert.deepEqual(s.things.recipes, t.recipes || ['porridge']); if (t.goods) assert.deepEqual(s.things.goods, t.goods); if (t.dishes) assert.deepEqual(s.things.dishes, t.dishes);
    for (const id in was.decor.owned) assert.ok(s.decor.owned[id] >= was.decor.owned[id], name + ' ' + id); const h = s.hearts; Z.upgrade(s); Z.upgrade(copy(s)); assert.equal(s.hearts, h, 'once');
  }
  assert.equal(some, 15 + 60 + 12 + 8); assert.equal(zoo().share.back, 0);
});

test('borrowing: free, three at a time, for ever, and it is not hers to give away until she keeps it', () => {
  const s = zoo(0); s.homes = []; for (const i of ['rug', 'lamp', 'teddy']) if (!Z.BY_DECOR[i]) assert.fail(i);
  yes(s, { type: 'share-borrow', kind: 'decor', item: 'teddy' }); yes(s, { type: 'share-borrow', kind: 'decor', item: 'lamp' }); const out = Z.PL.OUTDOOR.find(d => SH.lendable('outdoor', d.id)); yes(s, { type: 'share-borrow', kind: 'outdoor', item: out.id });
  assert.match(no(s, { type: 'share-borrow', kind: 'decor', item: 'rug' }), /Three/); assert.equal(s.hearts, 0); const l = s.share.loans[0]; assert.equal(l.item, 'teddy');
  assert.equal(Z.canGive(s, 'teddy'), false); no(s, { type: 'share-leave', kind: 'decor', item: 'teddy' }); assert.ok(!SH.leavable(s).some(x => x.kind === 'decor' && x.item === 'teddy'));
  Z.tick(s, T0 + 400 * DAY); assert.equal(s.share.loans.length, 3, 'nobody asks for it back'); const at = T0 + 400 * DAY; no(s, { type: 'share-keep', u: l.u }, at);
  // it can stand in the house, and it goes back from the storeroom only
  const put = act(s, { type: 'place', item: 'teddy', room: 1, x: 5, y: 5 }, at); if (put.ok){ no(s, { type: 'share-return', u: l.u }, at); yes(s, { type: 'stow', uid: put.uid || s.decor.placed.find(p => p.item === 'teddy').uid }, at); }
  yes(s, { type: 'share-return', u: l.u }, at); assert.equal(s.decor.owned.teddy, undefined); no(s, { type: 'share-return', u: l.u }, at);
  s.hearts = 500; const k = s.share.loans.find(x => x.item === 'lamp'); yes(s, { type: 'share-keep', u: k.u }, at); assert.equal(s.hearts, 500 - Z.BY_DECOR.lamp.price); assert.equal(s.decor.owned.lamp, 1); assert.ok(Z.canGive(s, 'lamp'));
  for (const d of Z.PL.OUTDOOR) if (d.fest || d.gift) assert.equal(SH.lendable('outdoor', d.id), false, d.id + ' stays special'); for (const d of Z.DECOR) if (!d.price) assert.equal(SH.lendable('decor', d.id), false);
});

test('the shelf: a thing brings back what was given for it, the rest a few hearts a day, and it is always thanked', () => {
  const s = zoo(200); yes(s, { type: 'buy', item: 'lamp' }); assert.equal(s.hearts, 200 - Z.BY_DECOR.lamp.price); const r = yes(s, { type: 'share-leave', kind: 'decor', item: 'lamp' }); assert.equal(s.hearts, 200); assert.ok(r.own && r.line[1]);
  let n = 0; for (let i = 0; i < 20; i++) n += yes(s, { type: 'share-leave', kind: 'food', item: 'fruit' }).hearts; assert.equal(n, SH.DAY_MAX, 'no more than that in a day'); assert.equal(s.stats.share, 21, 'and every one of them counts');
  s.things.dishes = { couscous: 1 }; s.world.jar = { acorn: 1 }; const next = T0 + DAY; assert.equal(yes(s, { type: 'share-leave', kind: 'dish', item: 'couscous' }, next).hearts, 3); assert.equal(yes(s, { type: 'share-leave', kind: 'treasure', item: 'acorn' }, next).hearts, 3); no(s, { type: 'share-leave', kind: 'dish', item: 'couscous' }, next); no(s, { type: 'share-leave', kind: 'treasure', item: 'acorn' }, next); assert.equal(s.world.jar.acorn, 0);
  s.things.acc.bow = 1; s.animals[0].genes.wear = { head: 'bow' }; no(s, { type: 'share-leave', kind: 'extra', item: 'bow' }, next); delete s.animals[0].genes.wear; assert.equal(yes(s, { type: 'share-leave', kind: 'extra', item: 'bow' }, next).hearts, T.BY_EXTRA.bow.price);
  for (const j of [undefined, null, 5, 'nope', '__proto__', 'constructor', {}, ['bow']]) for (const type of ['share-borrow', 'share-return', 'share-keep', 'share-leave']) for (const kind of ['decor', 'outdoor', 'extra', 'dish', 'treasure', 'food', j]) no(s, { type, kind, item: j, u: j }, next); no(s, { type: 'share-leave', kind: 'food', item: 'milk' }, next); no(s, { type: 'share-nothing' }, next); no(s, { type: 'share-leave', kind: 'decor', item: 'bed' }, next);
});

test('something is left for her once a day, and a year away loses nothing', () => {
  const s = zoo(100); for (let d = 0; d < 40; d++){ const at = T0 + d * DAY; assert.ok(SH.parcel(s, at).note); const q = yes(s, { type: 'share-take' }, at); assert.ok(q.got && q.got.name); assert.equal(SH.parcel(s, at), null); no(s, { type: 'share-take' }, at); assert.ok(s.hearts >= 100); } assert.ok(SH.parcel(s, T0 + 400 * DAY));
});

test('chapter six begins with giving, for a zoo that was saving up as well', () => {
  const s = zoo(3); s.story.arc = 5; s.story.step = 0; s.story.done = ['home', 'rescue', 'teen', 'nest', 'storm']; s.story.base = copy(s.stats); assert.equal(Z.ARCS[5].steps[0].do, 'share'); Z.tick(s, T0 + 1); assert.equal(s.story.step, 0);
  yes(s, { type: 'share-leave', kind: 'food', item: 'fruit' }, T0 + 2); assert.equal(s.story.step, 1); assert.equal(Z.storyView(s).chapter, 6);
  const o = zoo(500); o.story.arc = 5; o.story.step = 1; Z.tick(o, T0 + 1); assert.equal(o.story.step, 1, 'whoever was further stays there');
});

test('what the neighbours say is whole, short and never asks for anything back', () => {
  for (const [k, l] of Object.entries(W.SHELF)) for (const x of l){ const [who, t] = k === 'note' ? ['n', x] : x; assert.ok('zwon'.includes(who)); assert.doesNotMatch(t, /[{}]|\bowe\b|n\u2019t\b/); assert.ok(t.length < 150, t); assert.match(t, /[.!?]$/); }
});

test('a twiza for the monkey: everybody puts in, once, and she pays nothing', () => {
  const s = Z.upgrade(copy(OLD['4.22 talked with'].state)); let at = s.last; const T_ = Z.Tale, go = (a, ms = 0) => { at += ms; return act(s, Object.assign({ type: 'monkey' }, a), at); };
  go({ do: 'rise' }, 1000); assert.equal(go({ do: 'twiza' }).ok, false, 'not before there is a debt'); for (let i = 0; i < 3; i++) assert.ok(go({ do: 'clue' }, 30 * 6e4).ok); assert.ok(go({ do: 'ask' }, 30 * 6e4).ok);
  const h = s.hearts, r = go({ do: 'twiza' }); assert.ok(r.ok && r.n === s.animals.filter(a => a.alive).length - 1); assert.equal(r.eth, T_.TWIZA); assert.equal(T_.left(s), 300 - T_.TWIZA); assert.equal(s.hearts, h); assert.equal(go({ do: 'twiza' }).ok, false, 'once');
  // a story that was half way in an older version has it too, and nothing in it moves
  const o = OLD['4.23 the monkey half mended'], z = Z.upgrade(copy(o.state)); for (const k of ['phase', 'paid', 'talks', 'trip', 'calm']) assert.deepEqual(z.monkey[k], o.state.monkey[k]); assert.equal(z.monkey.twiza, 0);
});

test('letters: Lalla Zohra writes when the families are quiet, each letter once and in order, and an old home keeps its family', () => {
  const s = Z.upgrade(copy(OLD['4.19 all twelve chapters'].state)); s.homes = []; s.letters = []; s.post = T0; const got = []; for (let d = 1; d < 60; d++){ Z.tick(s, T0 + d * DAY); for (const l of s.letters) if (!got.includes(l)) got.push(l); }
  assert.equal(got.length, Z.ZOHRA.length); assert.deepEqual(got.map(l => l.n), Z.ZOHRA.map((x, i) => i)); for (const l of got){ const x = Z.letterText(l); assert.equal(x.from, 'Lalla Zohra'); assert.equal(x.body, Z.ZOHRA[l.n]); assert.ok(x.body.length < 420, x.body); assert.doesNotMatch(x.body, /[{}\u2013\u2014]/); }
  assert.ok(got.every((l, i) => !i || l.at - got[i - 1].at >= 5 * DAY));
  const o = Z.upgrade(copy(OLD['4.19 all twelve chapters'].state)); o.letters = []; o.post = T0 - DAY; o.homes = [{ name: 'Bo', kind: 'Bear', genes: Z.speciesGenes('bear', 'x'), at: T0 - 7 * DAY, sent: 1 }]; Z.tick(o, T0 + DAY); assert.equal(o.letters[0].fam, Z.hash('Bo:' + (T0 - 7 * DAY)) % 8);
  for (const f of Z.FAMILIES) for (const b of f.bodies) assert.ok(b.includes('{n}') && b.length < 260, b);
});

test('the borrowed words are spelled one way everywhere, and nothing holy is used as decoration', () => {
  const all = fs.readdirSync(path.join(__dirname, '..', 'zoo')).filter(f => /words|talk|sim|story|things|share|hall|monkey-(films|talk|view)/.test(f) && f.endsWith('.js')).map(f => fs.readFileSync(path.join(__dirname, '..', 'zoo', f), 'utf8')).join('\n');
  assert.doesNotMatch(all, /\b(touiza|tiwizi|sahha|bessaha|chouia|chwia|merhba|marhaba|you-you|zaghrouta|tanmirt)\b/i); assert.doesNotMatch(all, /\b(quran|koran|adhan|prophet|hadith)\b/i); assert.doesNotMatch(all, /[\u0600-\u06ff]/, 'Arabic script needs shaping that the zoo\u2019s small letters do not have');
});
