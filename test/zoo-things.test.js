// The zoo's wardrobe, animal accessories, pantry and vet corner (zoo/things.js): the server checks every purchase and
// every use, nothing here makes a missed day any harder, and there is a drawing for everything in the lists.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../zoo/sim.js');
const T = Z.Things, H = Z.HOUR, T0 = Date.parse('2027-03-01T15:00:00Z');
const zoo = (hearts = 500) => { const s = Z.newState(T0, 'K'); Z.tick(s, T0); s.hearts = hearts; return s; };
const say = (s, a, at = T0) => Z.act(s, a, at);
const no = (s, a, at) => { const before = JSON.stringify(s), r = say(s, a, at); assert.equal(r.ok, false, JSON.stringify(a)); assert.ok(r.error); assert.equal(JSON.stringify(s), before, 'nothing changed: ' + JSON.stringify(a)); return r.error; };
const yes = (s, a, at) => { const r = say(s, a, at); assert.equal(r.ok, true, JSON.stringify(a) + ' ' + r.error); return r; };
const JUNK = [undefined, null, 0, -1, 1.5, NaN, '', 'nope', '__proto__', 'constructor', 'toString', {}, [], ['bow'], true, 1e12];

test('things: junk in any field is refused and changes nothing', () => {
  const s = zoo();
  for (const type of ['clothes', 'dress', 'extra', 'wear', 'stock', 'learn', 'cook', 'serve', 'exam', 'cure', 'nothing', '']) for (const j of JUNK){
    if (type === 'dress' || type === 'wear') no(s, { type: 'things-' + type, id: 1, slot: 'shirt', item: j });
    if (type === 'dress' && j != null) no(s, { type: 'things-dress', slot: 'hat', item: j });
    if (type === 'wear' && j != null) no(s, { type: 'things-wear', id: 1, slot: 'head', item: j });
    if (type !== 'dress') no(s, { type: 'things-' + type, id: j === 1 ? 99 : j, item: j, n: j, dish: j, cure: j, slot: j });
  }
  for (const n of [0, -5, 11, 2.5, '3', null, Infinity]) no(s, { type: 'things-stock', item: 'oats', n });
});

test('the wardrobe: bought once with hearts, earned ones only when earned, worn only when owned', () => {
  const s = zoo(60);
  no(s, { type: 'things-dress', slot: 'jacket', item: 'parka' });
  assert.match(no(s, { type: 'things-clothes', item: 'parka' }), /70 hearts/);
  yes(s, { type: 'things-clothes', item: 'blossom' }); assert.equal(s.hearts, 20);
  no(s, { type: 'things-clothes', item: 'blossom' });
  no(s, { type: 'things-dress', slot: 'hat', item: 'blossom' });
  yes(s, { type: 'things-dress', slot: 'jacket', item: 'blossom' }); assert.equal(s.things.on.jacket, 'blossom');
  yes(s, { type: 'things-dress', slot: 'jacket', item: null }); assert.equal(s.things.on.jacket, 'shell');
  no(s, { type: 'things-clothes', item: 'vetcoat' });
  s.stats.cured = 5; yes(s, { type: 'things-clothes', item: 'vetcoat' }); assert.equal(s.hearts, 20, 'earned, not bought');
});

test('accessories: one of each on one animal at a time, back in the drawer when taken off or when it leaves, never inherited', () => {
  const s = zoo();
  yes(s, { type: 'things-extra', item: 'bow' }); assert.equal(s.hearts, 485);
  yes(s, { type: 'things-wear', id: 1, slot: 'head', item: 'bow' }); assert.deepEqual(s.animals[0].genes.wear, { head: 'bow' });
  no(s, { type: 'things-wear', id: 2, slot: 'head', item: 'bow' }); no(s, { type: 'things-wear', id: 2, slot: 'neck', item: 'bow' });
  yes(s, { type: 'things-wear', id: 1, slot: 'head', item: null }); assert.equal(s.animals[0].genes.wear, undefined);
  yes(s, { type: 'things-wear', id: 2, slot: 'head', item: 'bow' }); assert.equal(T.free(s, 'bow'), 0);
  const child = Z.hybridGenes(s.animals[1].genes, s.animals[0].genes, 'x'); assert.equal(child.wear, undefined);
  s.animals = s.animals.filter(a => a.id !== 2); assert.equal(T.free(s, 'bow'), 1);
});

test('the pantry: staples and recipes are everybody\u2019s, what stood on her own shelf is used first, and a meal is worth making', () => {
  const s = zoo(100), a = s.animals.find(x => x.sp === 'bear');
  no(s, { type: 'things-cook', item: 'cake' }); no(s, { type: 'things-serve', id: a.id, dish: 'porridge' });
  yes(s, { type: 'things-stock', item: 'oats', n: 3 }); assert.equal(s.hearts, 100, 'free');
  assert.equal(yes(s, { type: 'things-cook', item: 'porridge' }).portions, 4); assert.equal(s.things.goods.oats, 1);
  a.food = 20; const r = yes(s, { type: 'things-serve', id: a.id, dish: 'porridge' });
  assert.equal(r.loved, true); assert.equal(a.food, 75); assert.equal(s.things.dishes.porridge, 3);
  a.food = 96; no(s, { type: 'things-serve', id: a.id, dish: 'porridge' });
  no(s, { type: 'things-learn', item: 'porridge' });
  for (const q of T.RECIPES){ if (q.id !== 'porridge') assert.ok(yes(s, { type: 'things-learn', item: q.id }).by, q.id + ' comes from somebody'); assert.ok(yes(s, { type: 'things-cook', item: q.id })); } assert.equal(s.hearts, 101, 'only the meal that was loved paid');
  // cooking is for the love of it: for the same hunger, a dish never pays more hearts than what the garden gives for nothing
  { const b = zoo(100), y = b.animals.find(x => x.sp === 'bear'), pays = q => { y.food = 0; const h = b.hearts; yes(b, q); return [b.hearts - h, y.food]; }; b.things.dishes.porridge = 1; const [h1, f1] = pays({ type: 'things-serve', id: y.id, dish: 'porridge' }), [h2, f2] = pays({ type: 'feed', id: y.id, food: 'berries' }); assert.ok(h1 / f1 <= h2 / f2); }
  s.things.dishes.cake = 40; no(s, { type: 'things-cook', item: 'cake' });
  s.things.goods.oats = 49; no(s, { type: 'things-stock', item: 'oats', n: 2 });
});

test('the vet: every illness has one cure, the wrong one does no harm, medicine still works, and the story step counts', () => {
  assert.deepEqual(T.ILLS.map(i => i.cure).sort(), T.CURES.map(c => c.id).sort());
  for (const i of T.ILLS){
    const s = zoo(), a = s.animals.find(x => x.sp === 'monkey'); a.ill = i.id; a.xp = 3; const was = JSON.stringify(a), hearts = s.hearts;
    for (const c of T.CURES) if (c.id !== i.cure){ assert.equal(yes(s, { type: 'things-cure', id: a.id, cure: c.id }).cured, false); assert.equal(JSON.stringify(a), was); }
    assert.equal(s.hearts, hearts);
    no(s, { type: 'things-exam', id: a.id });
    assert.equal(yes(s, { type: 'things-cure', id: a.id, cure: i.cure }).cured, true);
    assert.equal(a.sick, false); assert.equal(a.ill, undefined); assert.equal(s.stats['medicine:monkey'], 1); assert.equal(s.stats.cured, 1);
    no(s, { type: 'things-cure', id: a.id, cure: i.cure });
    if (i.cure === 'plaster'){ assert.ok(a.genes.wear.patch); Z.tick(s, T0 + 25 * H); assert.equal(a.genes.wear, undefined, 'off after a day'); }
  }
  const s = zoo(), m = s.animals.find(x => x.sp === 'monkey'); assert.equal(m.ill, 'sniffles', 'a newcomer has the cold its story says');
  yes(s, { type: 'medicine', id: m.id }); Z.tick(s, T0 + 1); assert.equal(m.sick, false); assert.equal(m.ill, undefined);
  yes(s, { type: 'things-exam', id: 1 }); no(s, { type: 'things-exam', id: 1 }); assert.equal(say(s, { type: 'things-exam', id: 1 }, T0 + 19 * H).ok, false); yes(s, { type: 'things-exam', id: 1 }, T0 + 21 * H);
});

test('neglect is no harsher: with the same start and no care, nobody is ever worse off, dish, check-up or neither', () => {
  for (let k = 0; k < 40; k++){
    const run = f => { const s = Z.newState(T0 + k * 977, 'K'); Z.tick(s, s.last); s.animals.forEach(a => { a.food = a.joy = 80; a.clean = 30; a.sick = false; }); f(s); const at = s.last; const life = {}; for (let h = 1; h <= 120; h++){ Z.tick(s, at + h * H); for (const a of s.animals) life[a.id] = h; } return life; };
    const plain = run(() => {}), helped = run(s => s.animals.forEach(a => { a.snug = s.last + 12 * H; a.guard = s.last + 48 * H; }));
    for (const id in plain) assert.ok(helped[id] >= plain[id], `${id}: ${plain[id]} then ${helped[id]}`);
  }
});

test('old saves: they gain a wardrobe, a pantry and both corners once, and keep everything else', () => {
  const s = zoo(); delete s.things; s.decor.owned = { bed: 1 }; s.animals[1].ill = undefined; const names = JSON.stringify(s.animals.map(a => a.genes));
  Z.tick(s, T0 + 1); assert.deepEqual(s.decor.owned, { bed: 1, kitchen: 1, vetdesk: 1 }); assert.equal(JSON.stringify(s.animals.map(a => a.genes)), names);
  assert.deepEqual(s.things.have, ['shell', 'trail']);
  s.things = { have: 'x', on: 5, goods: [] }; Z.tick(s, T0 + 2); assert.deepEqual(s.things.on, T.PLAIN); assert.deepEqual(s.things.goods, {});
  // the admin's test time takes the new clocks along
  const a = s.animals[0]; a.snug = T0 + 10 * H; a.guard = T0 + 10 * H; Z.act(s, { type: 'skip', hours: 11 }, T0 + 3, { admin: true }); assert.ok(a.snug < T0 && a.guard < T0);
});

test('joined with the rest: a dish grants a wish for its food, and photos and visits know the clothes', () => {
  const s = zoo(), a = s.animals.find(x => x.where === 'house' || x.where === 'yard');
  s.asks = Object.assign({}, s.asks, { list: [{ id: a.id, k: 'food', food: 'fish', done: false }] });
  s.things.dishes.fishcakes = 1; a.food = 20; const was = s.hearts;
  yes(s, { type: 'things-serve', id: a.id, dish: 'fishcakes' });
  assert.equal(s.asks.list[0].done, true); assert.ok(s.hearts > was);
  yes(s, { type: 'things-clothes', item: 'blossom' }); yes(s, { type: 'things-dress', slot: 'jacket', item: 'blossom' });
  const r = Z.snap(s, { place: 'yard', x: 0, y: 0, frame: 'none', caption: '', pets: [], me: { x: 40, y: 40, dir: 'down', on: { jacket: 'vetcoat' } }, stickers: [] }, T0);
  assert.equal(r.ok, true, r.error); assert.equal(r.photo.me.on.jacket, 'blossom', 'what is worn, not what the page says');
  yes(s, { type: 'things-dress', slot: 'jacket', item: null }); assert.equal(r.photo.me.on.jacket, 'blossom', 'the photo stays');
  a.ill = 'sniffles'; a.guard = T0; const v = Z.visitView(s);
  assert.equal(v.animals.find(x => x.id === a.id).ill, undefined); assert.deepEqual(v.things.goods, Z.upgrade(Z.newState(T0, '')).things.goods);
});

// a pretend canvas that remembers which pixels were painted
function page(){
  class Ctx { constructor(c){ this.c = c; c.px = new Map(); this.fillStyle = '#000'; } fillRect(x, y, w, h){ for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (x + i >= 0 && y + j >= 0 && x + i < this.c.width && y + j < this.c.height) this.c.px.set((y + j) * 1000 + x + i, String(this.fillStyle)); } drawImage(img, x, y){ for (const [k, v] of img.px || []){ const X = k % 1000 + x, Y = Math.floor(k / 1000) + y; if (X >= 0 && Y >= 0 && X < this.c.width && Y < this.c.height) this.c.px.set(Y * 1000 + X, v); } } createLinearGradient(){ return { addColorStop(){} }; } createRadialGradient(){ return { addColorStop(){} }; } }
  for (const m of 'save restore translate scale beginPath moveTo lineTo bezierCurveTo quadraticCurveTo ellipse arc fill stroke clip closePath rect strokeRect setTransform rotate'.split(' ')) Ctx.prototype[m] = function (){ this.n = (this.n || 0) + 1; };
  const w = { document: { createElement: () => { const c = { width: 0, height: 0, px: new Map(), getContext(){ return this.g || (this.g = new Ctx(this)); } }; return c; } }, ZooMusic: { play(){}, sfx(){} }, performance, console };
  w.self = w; w.window = w; vm.createContext(w);
  for (const f of ['places', 'living', 'things', 'build-rules', 'talk-words', 'talk', 'days-words', 'days', 'share', 'sim', 'sprites', 'keeper', 'things-art', 'scenes', 'keeper-face']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'zoo', f + '.js'), 'utf8'), w, { filename: f + '.js' });
  return w;
}
const same = (a, b) => a.px.size === b.px.size && [...a.px].every(([k, v]) => b.px.get(k) === v);

test('drawings: everything in the lists has one, and each shows on all 40 kinds at every age and on hybrids', () => {
  const w = page(), A = w.ZooArt, X = w.ZooThingsArt, S = w.ZooSim;
  for (const l of [T.GOODS, T.RECIPES, T.CURES]) for (const x of l) assert.ok(X.PICS.includes(x.id), x.id);
  for (const c of T.CLOTHES) assert.ok((c.slot === 'jacket' ? X.JACKETS : c.slot === 'hat' ? X.HATS : X.SHOES).includes(c.id), c.id);
  for (const c of T.CLOTHES.filter(c => c.slot === 'hat')) assert.ok(X.PAINTED.includes(c.id), c.id + ' on the portrait');
  const looks = S.SPECIES.map(s => S.speciesGenes(s.id, 'a')); for (let i = 0; i < 60; i++) looks.push(S.hybridGenes(looks[(i * 7) % 40], looks[(i * 11 + 3) % 40], 'h' + i));
  for (const g of looks) for (let st = 0; st < 3; st++){ const bare = A.animal(g, st, 0); for (const e of T.EXTRAS) assert.ok(!same(bare, A.animal(Object.assign({}, g, { wear: { [e.slot]: e.id } }), st, 0)), `${e.id} on ${g.kind} ${st}`); assert.ok(same(bare, A.animal(Object.assign({}, g, { wear: { head: 'gone' } }), st, 0)), 'an unknown one draws nothing'); }
});

test('drawings: every outfit shows in every pose from every side, and the opening film keeps the clothes of that night', () => {
  const w = page(), K = w.ZooKeeper, X = w.ZooThingsArt;
  for (const dir of ['down', 'up', 'left', 'right']) for (const key of ['stand', 'breath', 0, 1, 2, 3]) for (const pose of [null, 'baby', 'can', 'bottle', 'nurse']){
    const bare = K.frame(dir, key, { pose });
    for (const c of T.CLOTHES) if (!['shell', 'trail'].includes(c.id)) assert.ok(!same(bare, K.frame(dir, key, { pose, outfit: X.outfit({ [c.slot]: c.id }) })), [c.id, dir, key, pose].join(' '));
  }
  assert.equal(X.outfit(T.PLAIN), null);
  const shots = w.ZooScenes.opening('K', w.ZooSim.STARTERS.map(sp => ({ sp, genes: w.ZooSim.speciesGenes(sp, 'f') }))); assert.ok(shots.length > 5 && shots.every(s => s.asWas));
});

test('the keeper: every hat sits on the whole round head, nothing is cut off at the edges, and the portrait paints in every mood', () => {
  const w = page(), K = w.ZooKeeper, X = w.ZooThingsArt;
  for (const [d, rows] of Object.entries(K.parts.HEAD)) assert.ok(rows.every(r => r.length === 20), d + ' is 20 wide');
  for (const dir of ['down', 'up', 'left', 'right']) for (const pose of [null, 'can', 'bottle', 'baby']) for (const key of ['stand', 1]) for (const hat of [null, ...X.HATS]) for (const lean of [-1, 0, 1]){
    const px = [...K.frame(dir, key, { pose, lean, outfit: X.outfit({ hat }) }).px.keys()].map(k => [k % 1000, Math.floor(k / 1000)]);
    assert.ok(px.every(([x, y]) => x > 0 && x < K.W - 1 && y >= 0 && y < K.H), [hat, dir, pose, key, lean].join(' '));
    if (hat && hat !== 'muffs' && hat !== 'daisies') assert.ok(Math.min(...px.map(p => p[1])) < K.AY - 26 + (key === 1 ? -1 : 0), hat + ' covers the crown');
  }
  for (const expr of ['smile', 'sad', 'determined', 'wow', 'talk']) for (const hat of [null, ...X.HATS]){ X.wear({ hat }); const g = w.document.createElement('canvas').getContext('2d'); g.createRadialGradient = g.createLinearGradient; w.ZooScenes.portrait(g, 0, 0, 1, expr, 1); assert.ok(g.n > 100, expr); }
  X.wear(null);
});
