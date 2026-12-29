// The zoo from day to day (zoo/days.js, days-words.js, way.js): somebody always has something going on, and none of it is ever a duty.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../zoo/sim.js'), W = require('../zoo/days-words.js'), R = require('../zoo/days.js'), Tale = require('../zoo/monkey.js'), Way = require('../zoo/way.js')(Z, Tale), PL = require('../zoo/places.js'), World = require('../zoo/world.js');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), H = 36e5, DAY = 24 * H, D = Z.days, copy = x => JSON.parse(JSON.stringify(x));
const zoo = (name = '4.22 treasures found') => { const { state, at } = OLD[name], s = copy(state); Z.upgrade(s); Z.tick(s, at); return [s, at]; };
const act = (s, a, at) => Z.act(s, a, at), noon = (at, wd) => { let t = Math.ceil(at / DAY) * DAY + 17 * H; while (D.weekday(Z.dayOf(t)) !== wd) t += DAY; return t; };
// one visit: everything with a mark is talked through, every errand is done, each in its own way
function visit(s, at, r, seen){
  for (let guard = 0; guard < 60; guard++){
    const list = D.now(s, at), marks = Object.values(D.marks(s, at)), m = marks[0] || list.find(x => x.st === 1); if (!m) return;
    const v = D.view(s, m); for (const [who, t] of v.say){ assert.ok('abn'.includes(who), t); assert.doesNotMatch(t, /[{}]|undefined|null|\bNaN\b/, m.k); } for (const t of v.ask) assert.doesNotMatch(t, /[{}]|undefined/, m.k); assert.ok(v.ask.length >= 1);
    if (m.st === 1 && v.kind !== 'carry' && !marks[0]){ finish(s, m, v, at); const left = s.days.list.find(x => x.u === m.u); assert.equal(left.st, 2, 'done, and it wants to say so: ' + v.kind); continue; }
    const c = m.t === 'errand' ? 0 : Math.floor(r() * v.ask.length), q = act(s, { type: 'days-answer', u: m.u, c }, at); assert.ok(q.ok, JSON.stringify(q)); assert.doesNotMatch(JSON.stringify(q.reply || []), /\{\w+\}|undefined/); seen.add(m.t + ':' + m.k + (m.t === 'story' ? ':' + m.p : ''));
  }
  assert.fail('it never comes to an end');
}
// the real way to do each errand, with the game's own actions
function finish(s, m, v, at){
  const ok = a => { const q = act(s, a, at); assert.ok(q.ok, v.kind + ': ' + (q.error || '')); return q; }, a = s.animals.find(x => x.id === m.id);
  switch (v.kind){
    case 'find': return ok({ type: 'days-find', u: m.u }); case 'go': return ok({ type: 'move', id: m.id, where: m.place }); case 'meet': return ok({ type: 'move', id: m.to, where: a.where });
    case 'plant': s.days.plant = null; s.world.jar.acorn = 1; return ok({ type: 'days-plant', kind: 'acorn' });
    case 'bring': s.world.jar[m.x] = 1; return ok({ type: 'days-answer', u: m.u, c: 0 });
    case 'game': { a.food = 80; a.rest = 80; a.sick = false; const st = ok({ type: 'mini-start', game: m.x, id: m.id }); assert.ok(st); s.days.list.find(x => x.u === m.u).st = 2; return; } // the games themselves: test/zoo-mini.test.js
    case 'put': { const d = Z.BY_DECOR[m.x], owned = s.decor.owned[m.x]; assert.ok(owned > 0, 'it came with the errand'); s.decor.placed.push({ uid: 9e5, item: m.x, x: 0, y: 0 }); act(s, { type: 'cuddle', id: m.id }, at); s.decor.placed.pop(); assert.ok(d); return; }
    default: { const k = { photo: 'snap', word: 'word', cook: 'cook', doctor: 'doctor', share: 'share', wear: null }[v.kind]; if (k) s.stats[k] = (s.stats[k] || 0) + 1; else if (v.kind === 'wear'){ const e = Object.keys(s.things.acc).find(i => Z.Things.free(s, i) > 0); return ok({ type: 'things-wear', id: m.id, slot: Z.Things.EXTRAS.find(x => x.id === e).slot, item: e }); } act(s, { type: 'cuddle', id: m.id }, at); }
  }
}

test('every old save: two months of visits, nothing gets stuck, every kind of thing happens, and hearts, animals and things only grow', () => {
  const seen = new Set();
  for (const [name, o] of Object.entries(OLD)){
    const [s, at0] = zoo(name), n = s.animals.length, r = Z.rng('visit' + name); if (!D.open(s)){ assert.deepEqual(D.now(s, at0), []); continue; }
    for (let d = 0; d < 60; d += 1 + Math.floor(r() * r() * 5)) for (const h of [0, 6]){ const at = at0 + d * DAY + h * H, was = s.hearts; Z.tick(s, at); assert.ok(D.now(s, at).filter(m => !m.st).length >= 2 || h, name + ': somebody has something to say on every new day'); visit(s, at, r, seen); assert.ok(s.hearts >= was); }
    assert.ok(s.animals.length >= n); assert.ok(s.animals.some(a => a.near > 1), name + ' has made friends'); assert.ok(o);
  }
  for (const t of ['tell', 'talk', 'errand', 'story', 'closer', 'party']) assert.ok([...seen].some(k => k.startsWith(t)), t); for (const c of ['saying', 'calls', 'before']) assert.ok(seen.has('closer:' + c), c);
});

test('every errand can be done and every story ends, one by one', () => {
  const kinds = new Set();
  for (const e of W.ERRANDS){
    const [s, at] = zoo(), a = s.animals.find(x => x.stage === 2 && x.sp !== 'monkey'), b = s.animals.find(x => x !== a && x.where !== a.where && x.sp !== 'monkey'), m = { u: 9001, t: 'errand', k: e.id, id: a.id, st: 0, at };
    a.name = 'Pip'; b.name = 'Bo'; Object.assign(m, { carry: { to: b.id }, meet: { to: b.id }, find: { x: 'acorn', place: 'yard', tx: 5, ty: 12 }, go: { place: 'beach' }, game: { x: 'fetch' }, put: { x: 'fern' }, bring: { x: 'acorn' } }[e.kind]); if (e.kind === 'go') a.where = 'yard'; if (e.kind === 'wear') a.genes.wear = {};
    s.days.list = [m]; s.days.day = Z.dayOf(at); s.days.plant = null; s.world.jar.acorn = 0; const hearts = s.hearts; visit(s, at, () => 0, new Set()); assert.equal(s.days.list.length, 0, e.id); assert.ok(s.hearts > hearts, e.id); kinds.add(e.kind);
  }
  assert.ok(kinds.size >= 12);
  for (const st of W.STORIES) for (const pick of [0, 0.99]){
    const [s, at0] = zoo(), l = s.animals.filter(x => x.sp !== 'monkey'); l[0].name = 'Pip'; l[1].name = 'Bo'; s.days.list = [{ u: 9002, t: 'story', k: st.id, p: 0, id: l[0].id, to: st.two ? l[1].id : undefined, st: 0, at: at0 }]; s.days.day = Z.dayOf(at0); s.days.later = [];
    for (let i = 0; i < st.parts.length; i++){ const at = at0 + i * 4 * DAY; if (i){ s.days.list = []; s.days.seen = {}; s.days.day = Z.dayOf(at) - 1; Z.tick(s, at); } const m = s.days.list.find(x => x.t === 'story' && x.k === st.id); assert.ok(m, st.id + ' part ' + i); const v = D.view(s, m); assert.deepEqual(v.part, [i + 1, st.parts.length]); const q = act(s, { type: 'days-answer', u: m.u, c: Math.floor(pick * v.ask.length) }, at); assert.ok(q.ok); assert.equal(q.more, i + 1 < st.parts.length); }
    assert.ok(!s.days.later.length); assert.ok(s.stats.tale > 0);
  }
});

test('staying away costs nothing: what was promised, planted and begun is still there, and the gifts go on counting', () => {
  const [s, at] = zoo(), a = s.animals.find(x => x.sp !== 'monkey'); a.name = 'Pip'; act(s, { type: 'gift' }, at); const streak = s.streak; s.world.jar.acorn = 1; s.days.plant = null; assert.ok(act(s, { type: 'days-plant', kind: 'acorn' }, at).ok);
  s.days.list = [{ u: 9001, t: 'errand', k: W.ERRANDS.find(e => e.kind === 'find').id, id: a.id, st: 1, at, x: 'acorn', place: 'yard', tx: 5, ty: 12, was: {} }]; s.days.later = [{ on: Z.dayOf(at) + 1, k: W.STORIES[0].id, p: 1, id: s.animals.filter(x => x.sp !== 'monkey')[1].id, to: s.animals.filter(x => x.sp !== 'monkey')[2].id, c: 0, c0: 0 }]; const fond = s.animals.map(x => x.fond);
  const then = at + 200 * DAY; Z.tick(s, then); assert.ok(s.days.list.some(m => m.u === 9001)); assert.ok(s.days.list.some(m => m.t === 'story' && m.k === W.STORIES[0].id && m.p === 1)); assert.deepEqual(s.animals.slice(0, fond.length).map(x => x.fond), fond, 'nobody forgets her');
  const p = act(s, { type: 'days-pick' }, then); assert.ok(p.ok && p.got); const g = act(s, { type: 'gift' }, then); assert.equal(g.streak, streak + 1); assert.ok(g.got, 'something is in it, too');
  assert.deepEqual(JSON.stringify(W).match(/\b(we missed you|where were you|too late for|you forgot|expired|hurry up|lost its chance)\b/gi), null);
});

test('a treasure grows overnight, Wren swaps, Olive looks, the fire is lit: each on its day, each once', () => {
  const [s, at0] = zoo(); for (const k of Object.keys(R.GROWS)){ assert.ok(World.BY_KIND[k], k); for (const id of R.GROWS[k]) assert.ok(D.GOODS.some(x => x.id === id), k + ' grows into ' + id); }
  assert.deepEqual(Object.keys(R.GROWS).sort(), World.KINDS.map(k => k.id).sort()); s.days.plant = null; s.world.jar.shell = 1; assert.ok(!act(s, { type: 'days-pick' }, at0).ok); assert.ok(act(s, { type: 'days-plant', kind: 'shell' }, at0).ok); assert.equal(s.world.jar.shell, 0, 'and it is still known in the jar'); assert.ok('shell' in s.world.jar); assert.ok(!act(s, { type: 'days-pick' }, at0).ok, 'not on the same day'); assert.ok(!act(s, { type: 'days-plant', kind: 'acorn' }, at0).ok);
  const wed = noon(at0, 3), sun = noon(at0, 0), thu = noon(at0, 4); Z.tick(s, wed); assert.equal(D.barrow(s, thu), null); const b = D.barrow(s, wed); assert.equal(b.offers.length, 3); s.world.jar = { acorn: 5, shell: 2 }; assert.ok(act(s, { type: 'days-swap', i: 0 }, wed).ok); assert.deepEqual(s.world.jar, { acorn: 3, shell: 2 }, 'the most common go first'); assert.ok(!act(s, { type: 'days-swap', i: 0 }, wed).ok); { const q = act(s, { type: 'days-swap', i: 2 }, wed); assert.ok(q.ok && q.got && q.line === W.WREN.short, 'seven are needed, and nobody goes home without'); assert.equal(D.treasures(s), 5, 'for nothing'); assert.equal(D.barrow(s, wed).free, false); assert.ok(!act(s, { type: 'days-swap', i: 1 }, wed).ok || D.treasures(s) < 5, 'once a market day'); s.world.jar = { acorn: 3, shell: 2 }; }
  assert.equal(D.olive(s, wed), null); Z.tick(s, sun); assert.ok(D.olive(s, sun)); const q = act(s, { type: 'days-show', id: s.animals[0].id }, sun); assert.ok(q.ok && q.got && q.line); assert.ok(!act(s, { type: 'days-show', id: s.animals[1].id }, sun).ok);
  const f = act(s, { type: 'days-fire' }, sun); assert.ok(f.hearts > 0 && f.line); assert.equal(act(s, { type: 'days-fire' }, sun).hearts, 0, 'as often as she likes, paid once');
});

test('fewer chores: grown-ups need half as much, and three buttons do for everybody', () => {
  const a = zoo()[0]; const at = a.last, g = a.animals.find(x => x.stage === 2 && !x.sick), before = g.food; assert.ok(g); Z.tick(a, at + 4 * H); assert.ok(before - g.food < 4 * Z.DECAY?.food || before - g.food < 24, 'half the hunger');
  for (const x of a.animals) Object.assign(x, { clean: 20, joy: 20 }); const w = act(a, { type: 'days-round', do: 'splash' }, at + 4 * H); assert.ok(w.ok && w.ids.length === a.animals.length && w.hearts > 0 && w.hearts <= 10); assert.ok(a.animals.every(x => x.clean > 90)); assert.ok(act(a, { type: 'days-round', do: 'play' }, at + 4 * H).ok); assert.ok(a.animals.every(x => x.joy >= 60)); assert.ok(!act(a, { type: 'days-round', do: 'splash' }, at + 4 * H).ok, 'nothing to do twice');
});

test('friendship: her own words are kept safe, it uses them, and the frame comes once and can not be bought', () => {
  const [s, at] = zoo(), a = s.animals.find(x => x.sp !== 'monkey' && x.stage === 2); a.name = 'Pip'; const step = (k, q) => { s.days.list = [{ u: 9003, t: 'closer', k, id: a.id, st: 0, at: 0 }]; return act(s, Object.assign({ type: 'days-answer', u: 9003 }, q), at); };
  for (const t of ['', '   ', 5, null, {}, 'x'.repeat(40)]) assert.ok(!step('saying', { c: -1, text: t }).ok || (a.saying && a.saying.length <= R.OWN_MAX)); a.near = 0; assert.ok(step('saying', { c: -1, text: '<b>oh, my!' }).ok); assert.doesNotMatch(a.saying, /[<>{}]/); assert.ok(a.saying.length <= R.OWN_MAX);
  assert.ok(step('calls', { c: 0 }).ok); assert.ok(a.calls); const said = new Set(Array.from({ length: 60 }, (z, n) => Z.lineOf(a, n, s, at, { hour: 12 }))); assert.ok(said.size >= 20, 'it does not repeat itself: ' + said.size); assert.ok([...said].some(t => t.includes(a.saying))); for (const t of said) assert.doesNotMatch(t, /[{}]|undefined/);
  assert.ok(step('before', { c: 0 }).got); const f = step('frame', { c: 0 }); assert.equal(f.got.id, 'goldframe'); assert.equal(a.near, 4); assert.ok(!act(s, { type: 'buy', item: 'goldframe' }, at).ok); assert.equal(s.decor.owned.goldframe, 1);
  assert.ok(Z.act(s, { type: 'seen' }, at) && true); const again = copy(s); Z.upgrade(again); Z.upgrade(again); assert.deepEqual(again.days, s.days); assert.equal(again.animals.find(x => x.id === a.id).calls, a.calls, 'a save keeps all of it');
});

test('junk is refused or does no harm', () => {
  const [s, at] = zoo(), junk = [undefined, null, -1, 1e9, 'x', {}, [], '__proto__', 'constructor', NaN, 0.5];
  for (const type of ['days-answer', 'days-find', 'days-plant', 'days-round', 'days-swap', 'days-show', 'days-x', 'days-']) for (const j of junk){ const q = act(s, { type, u: j, c: j, kind: j, do: j, i: j, id: j, text: j }, noon(at, 3)); assert.equal(typeof q.ok, 'boolean'); if (type !== 'days-fire') assert.ok(!q.ok, type + ' ' + String(j)); }
  for (const j of junk){ const t = copy(s); t.days = j; for (const a of t.animals){ a.fond = j; a.near = j; a.fd = j; } Z.upgrade(t); Z.tick(t, at + DAY); assert.ok(Array.isArray(t.days.list)); D.ahead(t, at + DAY); D.paper(t, at + DAY); }
  for (const list of [[null], [5], [{ t: 'story', k: 'nope' }], [{ t: 'constructor', k: 'x' }], [{ t: 'story', k: W.STORIES[0].id, p: 99 }]]){ const t = copy(s); t.days.list = list; t.days.later = list; Z.upgrade(t); Z.tick(t, at + DAY); D.marks(t, at + DAY); }
});

test('words: ids are used once, every line has a speaker, and what is said about her is kind', () => {
  for (const k of ['TELLS', 'TALKS', 'ERRANDS', 'STORIES', 'CLOSER']) assert.equal(new Set(W[k].map(x => x.id)).size, W[k].length, k);
  const text = fs.readFileSync(path.join(__dirname, '..', 'zoo', 'days-words.js'), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n'); assert.doesNotMatch(text, /\u2014|\u2013/); assert.doesNotMatch(text, /\b(don't|can't|won't|isn't|it's|I'm|you're)\b/i); assert.ok(W.SONG.every(v => v.length === 4)); assert.equal(W.STEPS.length, 4); for (const n of Object.keys(W.LINES)) assert.ok(W.LINES[n].length >= 8, n);
});

test('where things are going: every save can say what is next, bars stay between none and all, and counts are true', () => {
  for (const name of Object.keys(OLD)){
    const [s, at] = zoo(name), c = Way.chapter(s, at), l = Way.along(s, at); assert.equal(!c, s.story.arc >= Z.ARCS.length); if (c){ assert.ok(c.part >= 0 && c.part <= 1 && c.text && c.leads && c.n <= c.of); if (c.count) assert.ok(c.count[0] >= 0 && c.count[0] <= c.count[1]); }
    assert.ok(l.length <= 4 && (l.length > 0 || !D.open(s)), name); for (const r of l){ assert.ok(r.part >= 0 && r.part <= 1, name + r.k); assert.ok(r.name && r.text && r.next); assert.doesNotMatch(r.name + r.text + r.next, /undefined|NaN|null/); }
  }
  for (const [i, arc] of Z.ARCS.entries()) for (let j = 0; j < arc.steps.length; j++){ const [s, at] = zoo(); s.story.arc = i; s.story.step = j; s.story.base = copy(s.stats); const c = Way.chapter(s, at); assert.ok(c.part >= j / arc.steps.length - 1e-9 && c.part < (j + 1) / arc.steps.length, arc.id + j); }
  const areas = PL.AREAS.map(a => a.name + ' opens.'); assert.equal(new Set(Z.ARCS.map((a, i) => { const [s, at] = zoo(); s.story.arc = i; s.story.step = 0; return Way.chapter(s, at).leads; }).filter(t => areas.includes(t))).size, areas.length, 'every place is announced by the chapter that opens it');
});

// how wide the letters from space to ~ are in Geist (site/fonts/geist-latin.woff2), in hundredths of the size: semibold for the goal, bold for the small line
const SEMI = '24 24 38 55 66 82 68 19 31 31 42 57 22 42 22 51 68 43 64 64 64 66 61 54 64 62 31 31 55 55 55 58 94 71 69 72 71 61 60 73 72 29 62 67 59 90 75 76 66 76 69 67 58 70 71 99 66 61 58 37 48 37 45 56 27 58 62 58 62 59 43 62 60 27 31 63 30 89 60 60 62 62 41 55 43 60 58 84 63 57 57 40 28 40 52'.split(' ').map(Number);
const BOLD = '23 26 39 59 67 82 71 20 32 32 42 57 24 42 24 52 69 45 65 65 66 67 63 54 66 63 31 31 55 55 55 59 96 73 70 73 72 62 60 74 72 30 63 69 59 91 75 78 67 77 70 68 60 70 73 101 69 63 59 39 50 39 46 56 28 59 63 60 63 60 45 63 61 28 33 65 31 90 61 62 63 63 42 57 44 61 61 85 65 59 58 41 29 41 52'.split(' ').map(Number);
const wide = (t, px, table, more = 0) => [...t].reduce((n, c) => n + ((table[c.charCodeAt(0) - 32] || 60) / 100 + more) * px, 0);
const lines = (t, px, room) => { let n = 1, x = 0; for (const word of t.split(' ')){ const w = wide(word, px, SEMI), gap = x ? wide(' ', px, SEMI) : 0; if (w > room) return 99; if (x + gap + w > room){ n++; x = w; } else x += gap + w; } return n; };

test('the bar at the top: every goal of every chapter and of the first day is whole in two lines, on every phone and at every text size', () => {
  const css = f => fs.readFileSync(path.join(__dirname, '..', 'zoo', f), 'utf8'), days = css('days.css'), first = css('first.js');
  // the numbers below are the ones on the page
  assert.match(days, /max-width: 480px\) \{ #hud \{ gap: 6px; padding-left: 8px; padding-right: 8px; \} #hud \.hearts \{ padding: 8px 9px; \} \.goal \{ padding: 7px 10px; \}/); assert.match(css('zoo.css'), /\.goal span:last-child \{ font-size: 14px; font-weight: 600;/); assert.match(css('zoo.css'), /\.goal span:first-child \{ font-size: 11px; font-weight: 700;/); for (const f of fs.readdirSync(path.join(__dirname, '..', 'zoo')).filter(f => f.endsWith('.css'))) assert.doesNotMatch(css(f), /\.goal span:last-child \{[^}]*(nowrap|hidden|clamp)/, f + ' cuts the goal');
  const own = [...first.matchAll(/goal: ([^\n]*?), (?:at|done|opens|sheet|say|panels|skip|used|back)/g)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1].replace('\\u2019', '\u2019'))); assert.ok(own.length >= 12, 'the goals of the first day are found');
  const all = [...own, ...Z.ARCS.flatMap(a => a.steps.map(s => s.text))], rooms = [];
  for (const W_ of [320, 360, 375, 390, 412, 430]) for (const big of W_ < 360 ? [1, 1.08, 1.15] : [1, 1.15, 1.3]) rooms.push([W_ + ' at ' + big, W_ / big - 16 - 12 - 42 - (18 + 16 + wide(' 99999', 16, BOLD)) - 20]);
  for (const a of Z.ARCS) assert.equal((Way.BAR[a.id] || []).length, a.steps.length, 'a short goal for each step of ' + a.id);
  for (const t of all){ const b = Way.brief(t); assert.ok(b.length <= 25, 'needs a short form: ' + t); for (const [name, room] of rooms) assert.ok(lines(b, 14, room) <= 2, `"${b}" is cut on a screen of ${name}`); }
  for (const t of ['99 of 100', 'Chapter 12', '\u2713 DONE', 'Next', 'Today', 'First steps']) for (const [name, room] of rooms) assert.ok(wide(t.toUpperCase(), 11, BOLD, 0.06) <= room, `"${t}" is cut on a screen of ${name}`);
  for (const [name, room] of rooms) assert.ok(lines('All quiet. Enjoy it.', 14, room) <= 2, name);
});
