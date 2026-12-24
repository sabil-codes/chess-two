// The places, the weather and the holidays (zoo/places*.js): the calendar to the day, what opens when, outdoor things that never
// shut the way, old saves, and drawings and words for everything the rules name.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js');
const P = require('../zoo/places.js');

const ROOT = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(ROOT, 'zoo', f), 'utf8');
const T0 = Date.parse('2027-03-01T15:00:00Z'), H = Z.HOUR, at = s => Date.parse(s);
const zoo = (t = T0, done = []) => { const s = Z.newState(t, 'K'); s.story.done = done.slice(); s.story.arc = done.length; s.story.base = Object.assign({}, s.stats); return Z.tick(s, t); };
const ALL = Z.ARCS.map(a => a.id);
const ok = (s, a, t = s.last) => { const r = Z.act(s, a, t); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); return r; };
const no = (s, a, why, t = s.last) => { const before = JSON.stringify(s), r = Z.act(s, a, t); assert.equal(r.ok, false, JSON.stringify(a)); if (why) assert.match(r.error, why); assert.equal(JSON.stringify(s), before, 'nothing changed'); };

// sprites.js and the drawings, on a canvas that remembers which pixels were painted
function page(){
  const make = () => { const c = { width: 0, height: 0, px: new Map() }; c.getContext = () => new Proxy({ fillStyle: '', fillRect(x, y, w, h){ for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.px.set(Math.round(x + i) + ',' + Math.round(y + j), this.fillStyle); } }, { get: (o, k) => k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); return c; };
  const self = { ZooPlaces: P, ZooSim: Z }, document = { createElement: make };
  for (const f of ['sprites.js', 'places-things.js', 'places-art.js', 'scenes.js', 'places-scenes.js']) new Function('self', 'document', 'performance', src(f))(self, document, performance);
  self.canvas = make; return self;
}

test('the seasons turn on the first of March, June, September and December, by the site\u2019s day', () => {
  for (const [day, before, after] of [['2027-03-01', 'winter', 'spring'], ['2027-06-01', 'spring', 'summer'], ['2027-09-01', 'summer', 'autumn'], ['2027-12-01', 'autumn', 'winter'], ['2028-03-01', 'winter', 'spring']]){
    assert.equal(P.season(at(day + 'T04:59:59Z')), before, day); assert.equal(P.season(at(day + 'T05:00:00Z')), after, day);
  }
  assert.equal(P.season(at('2028-02-29T12:00Z')), 'winter');
  // the same day as the daily gift and the rescue board
  for (let i = 0; i < 60; i++){ const t = T0 + i * 7.3 * H; assert.equal(Z.dayOf(t) === Z.dayOf(t + H), JSON.stringify(P.dateOf(t)) === JSON.stringify(P.dateOf(t + H))); }
});

test('every holiday starts and ends on its day, every year, and winter runs over the new year', () => {
  for (const y of [2026, 2027, 2028, 2031]) for (const [id, from, to] of [['valentine', `${y}-02-10`, `${y}-02-17`], ['spring', `${y}-04-08`, `${y}-04-15`], ['summer', `${y}-07-10`, `${y}-07-17`], ['autumn', `${y}-10-10`, `${y}-10-17`], ['winter', `${y}-12-15`, `${y + 1}-01-03`]]){
    const a = at(from + 'T05:00:00Z'), b = at(to + 'T05:00:00Z');
    assert.equal(P.festival(a - 1), null, id + ' not yet'); assert.equal(P.festival(b), null, id + ' over');
    const days = Math.round((b - a) / Z.DAY); assert.equal(days, id === 'winter' ? 19 : 7);
    for (let d = 0; d < days; d++) for (const t of [a + d * Z.DAY, a + (d + 1) * Z.DAY - 1]){ const f = P.festival(t); assert.equal(f && f.id, id); assert.equal(f.key, id + '-' + y, 'one holiday, one key'); assert.equal(f.days, days - d); assert.equal(f.last, d === days - 1); }
  }
  let on = 0; for (let d = 0; d < 365; d++) if (P.festival(at('2027-01-01T12:00Z') + d * Z.DAY)) on++; assert.equal(on, 47);
});

test('the weather suits the season, is the same for everyone, and changes', () => {
  const seen = {}; let turns = 0, last = null;
  for (let t = at('2027-01-01T00:00Z'); t < at('2029-01-01T00:00Z'); t += 3 * H){ const w = P.weather(t), s = P.season(t); assert.equal(w, P.weather(t)); assert.equal(P.season(t + 3 * H - 1) !== s || P.weather(t + 3 * H - 1) === w, true); (seen[s] = seen[s] || {})[w] = (seen[s][w] || 0) + 1; if (w !== last) turns++; last = w; }
  assert.deepEqual(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, Object.keys(v).sort()])), { winter: ['clear', 'snow'], spring: ['clear', 'petals', 'rain'], summer: ['clear', 'rain'], autumn: ['clear', 'leaves', 'rain'] });
  assert.ok(turns > 1500); assert.ok(seen.winter.snow > seen.winter.clear && seen.summer.clear > seen.summer.rain * 3);
});

test('all five areas open with chapters that exist, one at a time, and a finished story has them all', () => {
  assert.equal(P.AREAS.length, 5); assert.equal(new Set(P.AREAS.map(a => a.after)).size, 5);
  for (const a of P.AREAS){
    const i = ALL.indexOf(a.after); assert.ok(i >= 0 && i < 6, a.id);
    const s = zoo(T0, ALL.slice(0, i)), x = s.animals[0];
    no(s, { type: 'visit', at: a.id }, /not open/); no(s, { type: 'move', id: x.id, where: a.id }, /not open/);
    s.story.done.push(a.after); ok(s, { type: 'visit', at: a.id }); assert.ok(s.places.seen[a.id]); ok(s, { type: 'move', id: x.id, where: a.id }); assert.equal(x.where, a.id); ok(s, { type: 'move', id: x.id, where: 'yard' });
  }
  for (const bad of [undefined, null, 7, 'moon', '__proto__', 'constructor', 'toString', ['beach']]){ const s = zoo(T0, ALL); no(s, { type: 'visit', at: bad }); no(s, { type: 'move', id: s.animals[0].id, where: bad }); }
  // finishing the chapter itself opens it, with its film
  const s = zoo(T0, ['home']); s.story.arc = 1; s.story.step = 2; s.stats.play = 3; for (const a of s.animals) a.joy = 20; s.story.base = { play: 1 };
  ok(s, { type: 'play', id: s.animals[0].id }); assert.ok(s.story.done.includes('rescue')); assert.deepEqual(s.events.filter(e => e.k === 'area').map(e => e.id), ['beach']);
  const order = s.events.map(e => e.k); assert.ok(order.indexOf('arc') < order.indexOf('area'), 'after the chapter\u2019s own ending');
});

test('the nursery is under the same roof: it counts as inside for the storm', () => {
  const s = zoo(T0, ['home', 'rescue', 'teen', 'nest']), st = { has: 'inside', n: 2 };
  s.animals[0].where = 'house'; assert.equal(Z.stepDone(s, st), false); s.animals[1].where = 'beach'; assert.equal(Z.stepDone(s, st), false); s.animals[1].where = 'nursery'; assert.equal(Z.stepDone(s, st), true);
});

test('the yard in numbers is the yard that is painted', () => {
  const A = page().ZooArt, y = A.yard(), m = P.mapOf('yard');
  assert.deepEqual([m.w, m.h], [y.W, y.H]); assert.deepEqual(m.water.map(String).sort(), y.water.map(String).sort());
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) assert.equal(m.solid(i, j), !y.walk(i, j), i + ',' + j);
  assert.deepEqual([A.YARD.door.x, A.YARD.door.y], [6, 6]);
});

test('every map: the right size, a way in, water where it should be, and no pocket to be stuck in', () => {
  for (const a of P.AREAS){
    const m = P.mapOf(a.id); assert.deepEqual([m.w, m.h], [a.w, a.h]); assert.equal(m.solid(m.exit.x, m.exit.y), false); assert.equal(m.exit.y, m.h - 1);
    const seen = P.reach(m, [], m.exit); let free = 0; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!m.solid(x, y)){ free++; assert.ok(seen[y * m.w + x], a.id + ' ' + x + ',' + y); }
    assert.ok(free > m.w * m.h * 0.35, a.id + ' has room'); assert.equal(m.water.length > 0, !a.room);
  }
});

test('outdoor things: bought, put out, moved and put away, each only when it may be', () => {
  const s = zoo(); s.hearts = 100;
  no(s, { type: 'outplace', item: 'bench', at: 'yard', x: 10, y: 10 }, /need another/);
  ok(s, { type: 'outbuy', item: 'bench' }); assert.equal(s.hearts, 70); assert.equal(s.outdoor.owned.bench, 1);
  const { uid } = ok(s, { type: 'outplace', item: 'bench', at: 'yard', x: 10, y: 10 }); no(s, { type: 'outplace', item: 'bench', at: 'yard', x: 12, y: 10 }, /need another/);
  ok(s, { type: 'outbuy', item: 'stones' }); no(s, { type: 'outplace', item: 'stones', at: 'yard', x: 11, y: 10 }, /already there/); ok(s, { type: 'outplace', item: 'stones', at: 'yard', x: 7, y: 9 });
  ok(s, { type: 'outshift', uid, x: 11, y: 10 }); no(s, { type: 'outshift', uid, x: 20, y: 4 }, /does not fit/); no(s, { type: 'outshift', uid, x: 10, y: 7 }, /does not fit/); no(s, { type: 'outshift', uid, x: 29, y: 10 }, /does not fit/);
  no(s, { type: 'outplace', item: 'bench', at: 'beach', x: 12, y: 20 }, /put out there/); no(s, { type: 'outplace', item: 'bench', at: 'house', x: 3, y: 4 });
  for (const bad of [-1, 1.5, '3', NaN, 1e9, null, undefined, {}]){ no(s, { type: 'outshift', uid, x: bad, y: 3 }); no(s, { type: 'outplace', item: 'stones', at: 'yard', x: 3, y: bad }); }
  for (const bad of ['__proto__', 'constructor', 'sofa', 5, null, ['bench']]){ no(s, { type: 'outbuy', item: bad }); no(s, { type: 'outplace', item: bad, at: 'yard', x: 3, y: 3 }); } no(s, { type: 'outstow', uid: 'x' }); no(s, { type: 'outshift' });
  ok(s, { type: 'outstow', uid }); assert.equal(s.outdoor.owned.bench, 1); assert.equal(P.outAt(s, 'yard').length, 1);
  s.hearts = 1e6; for (let i = 0; i < P.MAX_OUT + 5; i++) Z.act(s, { type: 'outbuy', item: 'stones' }, s.last); assert.equal(Object.values(s.outdoor.owned).reduce((a, b) => a + b), P.MAX_OUT);
  // the house is as it was
  const fresh = zoo(); Z.tick(fresh, fresh.last); assert.deepEqual(s.decor.owned, fresh.decor.owned); assert.deepEqual(s.decor.placed, []);
});

test('nothing can shut the door, the gate or the spots the story uses, however hard one tries', () => {
  const s = zoo(T0, ALL); s.outdoor.owned = { fence: 1e4 };
  for (const id of ['yard', 'beach', 'forest', 'meadow']){
    const m = P.mapOf(id), r = Z.rng('fences ' + id), all = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) all.push([r(), x, y]);
    let put = 0; for (const [, x, y] of all.sort((a, b) => a[0] - b[0])) if (Z.act(s, { type: 'outplace', item: 'fence', at: id, x, y }, s.last).ok) put++;
    assert.ok(put > 60, id + ' ' + put); const from = id === 'yard' ? { x: 6, y: 6 } : m.exit, seen = P.reach(m, P.outAt(s, id), from);
    for (const [x, y] of id === 'yard' ? P.KEEP.yard.concat([[15, 19]]) : [[m.exit.x, m.exit.y - 1]]) assert.ok(seen[y * m.w + x], id + ' ' + x + ',' + y);
  }
});

test('a holiday from its first day to its prize; it waits for chapter one, comes once a year, and stays in the book', () => {
  for (const F of P.FESTIVALS){
    const t = at(`2027-${String(F.from[0]).padStart(2, '0')}-${String(F.from[1]).padStart(2, '0')}T15:00:00Z`);
    const s = zoo(t - Z.DAY); for (const a of s.animals) Object.assign(a, { food: 100, joy: 100, clean: 100, health: 100, sick: false, nature: 'shy' });
    const well = () => s.animals.forEach(a => Object.assign(a, { food: 40, joy: 40, clean: 40, health: 100, sick: false }));
    Z.tick(s, t); assert.equal(s.fest, null, 'not in the middle of chapter one'); assert.ok(s.animals.length); s.story.done = ['home']; s.story.arc = 1; well();
    Z.tick(s, t); assert.equal(s.fest.key, F.id + '-2027'); assert.equal(s.outdoor.owned[F.gives], 1); assert.equal(s.events.filter(e => e.k === 'fest' && e.part === 'start').length, 1);
    Z.tick(s, t + H); assert.equal(s.outdoor.owned[F.gives], 1, 'given once'); assert.equal(s.events.filter(e => e.k === 'fest').length, 1);
    const view = P.festView(s, t + H); assert.equal(view.step, 0); assert.equal(view.steps.length, 3); assert.equal(P.festView(s, t + 40 * Z.DAY), null);
    no(s, { type: 'outbuy', item: F.prize }, /cannot be bought/);
    let now = t + 2 * H; ok(s, { type: 'outplace', item: F.gives, at: 'yard', x: 9, y: 13 }, now); assert.equal(s.fest.step, 1); const hearts = s.hearts; let guard = 0;
    while (!s.fest.done && guard++ < 40){ now += 2 * H; well(); const st = F.steps[s.fest.step], a = s.animals[guard % s.animals.length], like = [...Z.likesOf(a)].find(f => f !== 'milk'); Z.act(s, st.do === 'feed' || st.do === 'favourite' ? { type: 'feed', id: a.id, food: like } : { type: st.do, id: a.id }, now); }
    assert.ok(s.fest.done, F.id); assert.ok(P.festival(now).id === F.id, 'there is time'); assert.ok(s.hearts >= hearts + F.hearts); assert.equal(s.outdoor.owned[F.prize], 1); assert.deepEqual(s.fests.map(f => f.key), [F.id + '-2027']); assert.equal(s.events.filter(e => e.k === 'fest' && e.part === 'end').length, 1);
    ok(s, { type: 'gift' }, now); assert.equal(s.fests.length, 1, 'paid once');
  }
});

test('holiday things are sold only in their week, and stay when it is over', () => {
  const s = zoo(at('2027-02-16T12:00Z'), ['home']); s.hearts = 500;
  ok(s, { type: 'outbuy', item: 'balloons' }); no(s, { type: 'outbuy', item: 'pumpkin' }, /Harvest Days/); ok(s, { type: 'outplace', item: 'balloons', at: 'yard', x: 9, y: 13 });
  const after = at('2027-02-17T06:00Z'); const r = Z.act(s, { type: 'outbuy', item: 'balloons' }, after); assert.equal(r.ok, false); assert.equal(s.outdoor.placed.length, 1); assert.equal(s.outdoor.owned.balloons, 1);
  // the winter festival is one holiday on both sides of the new year
  const w = zoo(at('2026-12-31T12:00Z'), ['home']); assert.equal(w.fest.key, 'winter-2026'); Z.tick(w, at('2027-01-01T12:00Z')); assert.equal(w.outdoor.owned.lanternrow, 1);
});

test('a zoo saved before all this opens with everything where it was', () => {
  const s = Z.newState(T0, 'K'); Z.tick(s, T0); s.story.done = ALL.slice(0, 4); s.story.arc = 4; s.decor.owned.rug = 1; Z.act(s, { type: 'place', item: 'rug', x: 4, y: 4 }, T0); s.animals[0].where = 'house';
  const keep = JSON.parse(JSON.stringify(s)); for (const k of ['outdoor', 'places', 'fest', 'fests']) delete keep[k]; const old = JSON.parse(JSON.stringify(keep));
  Z.tick(old, T0); for (const k of Object.keys(keep)) assert.deepEqual(old[k], keep[k], k); assert.deepEqual(old.outdoor, { owned: {}, placed: [] }); assert.deepEqual(old.events, keep.events, 'no pile of films for areas already earned');
  assert.ok(P.isOpen(old, 'beach') && P.isOpen(old, 'nursery') && !P.isOpen(old, 'greenhouse'));
  const again = JSON.stringify(old); Z.upgrade(old); assert.equal(JSON.stringify(old), again);
});

test('everything the rules name can be drawn, and stays inside its picture', () => {
  const w = page(), TH = w.ZooThings, PA = w.ZooPlacesArt; assert.equal(P.OUTDOOR.length, 29); assert.equal(new Set(P.OUTDOOR.map(d => d.id)).size, 29);
  const looks = new Set();
  for (const d of P.OUTDOOR){ assert.ok(TH.has(d.id), d.id); const c = TH.picture(d.id), W = d.w * 16, h = d.h * 16 + TH.topOf(d); assert.deepEqual([c.width, c.height], [W, h]); let n = 0; for (const k of c.px.keys()){ const [x, y] = k.split(',').map(Number); if (x >= 0 && y >= 0 && x < W && y < h) n++; } assert.ok(n > 40, d.id + ' ' + n); assert.ok(n > c.px.size * 0.85, d.id + ' spills over'); looks.add(JSON.stringify([...c.px])); }
  assert.equal(looks.size, 29); for (const a of P.AREAS) for (const t of P.mapOf(a.id).things) assert.ok(PA.stands(t.k) || t.k === 'g', a.id + ' ' + t.k);
  for (const d of P.OUTDOOR.filter(x => x.light)) assert.ok(TH.glows({ item: d.id, x: 3, y: 3 }).length, d.id + ' shines');
  // each season paints the leaves and the grass differently
  assert.equal(new Set(P.SEASONS.map(s => JSON.stringify(PA.PAINT[s]))).size, 4);
});

test('the films: one for each area, two for each holiday, each with a tune and short lines', () => {
  const w = page(), S = w.ZooPlacesScenes, s = zoo(T0, ALL); assert.deepEqual(S.ids.place.slice().sort(), P.AREAS.map(a => a.id).sort()); assert.deepEqual(S.ids.fest, P.FESTIVALS.map(f => f.id));
  const M = { ZooMusic: null }; { const root = { ZooMusic: { PIECES: {} } }; const AC = function (){}; root.AudioContext = AC; const setT = () => 0; for (const f of ['music.js', 'music-places.js', 'music-holidays.js', 'places-music.js']) new Function('self', 'localStorage', 'setTimeout', 'clearTimeout', src(f))(root, { getItem: () => null, setItem(){} }, setT, () => {}); M.ZooMusic = root.ZooMusic; }
  const films = [...P.AREAS.map(a => S.place({ id: a.id }, s)), ...P.FESTIVALS.flatMap(f => ['start', 'end'].map(part => S.fest({ id: f.id, part }, s)))]; assert.equal(films.length, 15);
  for (const [f] of films){ assert.ok(M.ZooMusic.PIECES[f.music], f.music); const c = w.canvas(); for (const t of [0, 1.7, 9]) f.draw(c.getContext('2d'), t); assert.ok(f.lines.length >= 2); for (const l of f.lines) assert.ok(l.text.length <= 110, l.text); }
  assert.doesNotThrow(() => S.place({ id: 'beach' }, Object.assign({}, s, { animals: [] })), 'an empty zoo still has a film');
});

// the page's own choices, without a page
function pageRules(){ const w = page(); w.ZooMusic = { play(){} }; new Function('self', 'document', src('places-page.js'))(w, {}); return w.ZooPlacesPage; }
test('which tune plays: a holiday, then the area, then night, then snow, then the yard in its weather', () => {
  const U = pageRules(), day = { fest: null, dark: 0, season: 'summer', weather: 'clear' }, t = (w, o) => U.tuneFor(w, Object.assign({}, day, o));
  assert.equal(t('yard', {}), 'yard'); assert.equal(t('house', { fest: 'winter', dark: 1 }), 'house'); assert.equal(t('nursery', {}), 'house');
  for (const f of P.FESTIVALS) for (const w of ['yard', 'beach', 'meadow']) assert.equal(t(w, { fest: f.id, dark: 1, season: 'winter' }), 'holiday-' + f.id);
  assert.equal(t('beach', { dark: 1 }), 'beach'); assert.equal(t('forest', { season: 'winter' }), 'forest'); assert.equal(t('meadow', {}), 'night'); assert.equal(t('yard', { dark: 1, season: 'winter' }), 'night'); assert.equal(t('yard', { season: 'winter' }), 'snow');
  for (const w of ['rain', 'petals', 'leaves']) assert.equal(t('yard', { weather: w, season: 'spring' }), 'yard-' + w);
  assert.equal(U.darkAt(12), 0); assert.equal(U.darkAt(23), 1); assert.equal(U.darkAt(3), 1); assert.equal(U.darkAt(6.9) < 0.1, true); assert.ok(U.darkAt(19.2) > 0.3 && U.darkAt(19.2) < 0.7); assert.equal(U.darkAt(8), 0);
});

test('the yard\u2019s tune in other weather keeps the sound rule', () => {
  const root = {}, log = []; const param = () => ({ value: 1, v: [], setValueAtTime(x){ this.v.push(x); }, linearRampToValueAtTime(x){ this.v.push(x); }, exponentialRampToValueAtTime(x){ this.v.push(x); }, setTargetAtTime(){} });
  let ctx; root.AudioContext = class { constructor(){ ctx = this; this.currentTime = 0; this.state = 'running'; } createGain(){ return { gain: param(), connect(){}, disconnect(){} }; } createBiquadFilter(){ return { frequency: param(), Q: param(), connect(){} }; } createOscillator(){ const o = { type: '', frequency: param(), connect(g){ o.g = g; }, start(){ log.push(o); }, stop(){} }; return o; } };
  for (const f of ['music.js', 'places-music.js']) new Function('self', 'localStorage', 'setTimeout', 'clearTimeout', src(f))(root, { getItem: () => null, setItem(){} }, (f, ms) => { if (ms === 700 && ctx.currentTime < 60){ ctx.currentTime += 0.7; f(); } return 1; }, () => {});
  for (const n of ['yard-rain', 'yard-petals', 'yard-leaves']){ log.length = 0; if (ctx) ctx.currentTime = 0; root.ZooMusic.play(n); assert.ok(log.length > 100, n); for (const o of log){ const peak = Math.max(...o.g.gain.v); assert.equal(o.type, 'sine'); assert.equal(o.frequency.v.length, 0); assert.ok(o.frequency.value < 1400 && peak <= 0.2); if (o.frequency.value > 800) assert.ok(peak < 0.03, n + ' ' + o.frequency.value + ' ' + peak); } root.ZooMusic.stop(); }
});

test('the new files reach the page, in order, and nobody else', () => {
  const html = src('index.html'), server = fs.readFileSync(path.join(ROOT, 'server', 'zoo.js'), 'utf8'), pos = f => { const i = html.indexOf('/zoo/' + f + '"'); assert.ok(i > 0, f); return i; };
  for (const f of fs.readdirSync(path.join(ROOT, 'zoo')).filter(f => /^places/.test(f))){ pos(f); assert.ok(server.includes("'" + f + "'"), f); }
  const order = ['places.js', 'sim.js', 'sprites.js', 'places-things.js', 'places-art.js', 'music.js', 'places-music.js', 'scenes.js', 'places-scenes.js', 'places-page.js', 'game.js'].map(pos); assert.deepEqual(order, order.slice().sort((a, b) => a - b));
  for (const f of ['places.js', 'sim.js']) assert.doesNotMatch(src(f).replace(/^\s*\/\/.*$/gm, ''), /Date\.now\(|Math\.random\(|new Date\(\)/, f + ' takes its time from the caller');
});
