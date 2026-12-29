// Every scene of the zoo is heard: each shot of each film has its entry in zoo/cues.js, with effects that exist, at times when somebody still looks.
const { test } = require('node:test'), assert = require('node:assert'), { readFileSync } = require('node:fs'), { join } = require('node:path'), vm = require('node:vm');
const DIR = join(__dirname, '..', 'zoo'), src = f => readFileSync(join(DIR, f), 'utf8'), B = require('../zoo/beds.js'), S = require('../zoo/sounds.js'), chat = require('../zoo/chatter.js');

// the page's scripts without a page: pictures go nowhere
function page(){
  const g = new Proxy({}, { get: (o, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : /Gradient|Pattern/.test(String(k)) ? () => ({ addColorStop(){} }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
  const el = () => { const e = { style: {}, dataset: {}, width: 300, height: 150, classList: { add(){}, remove(){}, toggle(){} }, getContext: () => g, appendChild(){}, append(){}, setAttribute(){}, addEventListener(){}, querySelector: () => null, querySelectorAll: () => [] }; return e; };
  const w = { console: { warn(){}, log(){}, error(){} }, performance: { now: () => 0 }, devicePixelRatio: 1, requestAnimationFrame(){}, cancelAnimationFrame(){}, setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){}, addEventListener(){}, navigator: { userAgent: '' }, location: { hash: '' }, localStorage: { getItem: () => null, setItem(){} }, matchMedia: () => ({ matches: false, addEventListener(){} }), Image: function(){}, Path2D: function(){ return g; }, document: { createElement: el, body: el(), documentElement: el(), getElementById: () => null, addEventListener(){}, querySelector: () => null, querySelectorAll: () => [] } };
  w.window = w.self = w; vm.createContext(w);
  for (const [, f] of src('index.html').matchAll(/src="\/zoo\/([\w-]+\.js)"/g)) if (!/^(game|places-page|first|visit|title)\.js$/.test(f)) vm.runInContext(src(f), w, { filename: f });
  w.ZooArt.look = w.ZooArt.egg = el; return w; // no animal has to be painted for this
}
const w = page(), C = w.ZooCues;
function films(){
  const G = w.ZooSim.speciesGenes, animals = ['otter', 'hippo', 'monkey', 'duck', 'bear'].map((sp, i) => ({ id: i + 1, sp, name: 'Pip', alive: true, stage: i % 3, genes: G(sp, 't' + i) })), state = { keeper: 'Kim', created: 5, animals, letters: [] }, e = { name: 'Pip', genes: animals[0].genes, stage: 1, to: 'teen', kind: 'Otter', title: 'T', text: 'Well done.' }, out = {}, Sc = w.ZooScenes, P = w.ZooPlacesScenes;
  out.opening = Sc.opening('Kim', animals); for (const k of ['grow', 'hatch', 'arc', 'farewell']) out[k] = Sc[k](e, 'Kim'); out.grown = Sc.grow(Object.assign({}, e, { stage: 2 }));
  for (const id of w.ZooStoryScenes.ids) out[id] = w.ZooStoryScenes.make(id, { keeper: 'Kim', state, event: e });
  for (const id of P.ids.place) out['place-' + id] = P.place({ id }, state); for (const id of P.ids.fest) for (const part of ['start', 'end']) out['fest-' + id + '-' + part] = P.fest({ id, part }, state);
  for (const id of Object.keys(w.ZooMonkFilms.NAMES)) for (const name of ['Mango', null]) out['monk-' + id + (name ? '' : '-nameless')] = w.ZooMonkFilms.make(id, { keeper: 'Kim', monkey: { name, genes: G('monkey', 'x'), stage: 2 } });
  for (const id of Object.keys(w.ZooInventorFilms.NAMES)) for (const name of ['Bibi', null]) out['inv-' + id + (name ? '' : '-nameless')] = w.ZooInventorFilms.make(id, name ? { name: 'Sami', low: 'Sami', fox: { name, genes: G('fennec', 'y'), stage: 1 }, paint: 'sea', others: animals.map(a => ({ genes: a.genes, stage: a.stage })) } : {});
  for (const id of Object.keys(w.ZooWildFilms.NAMES)) out['wild-' + id] = w.ZooWildFilms.make(id, { k: 'Kim' });
  return out;
}
const all = films();

test('no shot of any scene is silent by accident, and nothing in the table is left over', () => {
  const used = new Set();
  for (const [film, shots] of Object.entries(all)) shots.forEach((shot, i) => { const m = C.matches(shot), at = film + ' ' + i + ': ' + C.words(shot).slice(0, 80); assert.equal(m.length, 1, at + ' has ' + m.length + ' entries ' + m.map(e => e.says)); used.add(m[0]); assert.ok(m[0].cues.length > 0, at); });
  for (const e of C.ALL) assert.ok(used.has(e), 'an entry without a shot: ' + e.film + ' "' + e.says + '"');
});

test('every cue names a sound there is, on a line there is, before the reader is gone', () => {
  for (const [film, shots] of Object.entries(all)) for (const shot of shots){ const e = C.of(shot), at = film + ' "' + e.says + '"'; assert.ok(e.bed === null || B.has(e.bed), at + ' bed ' + e.bed); for (const k of [].concat(e.odd)) assert.ok(k >= 0 && k <= .75, at); assert.ok(!Array.isArray(e.odd) || e.odd.length === shot.lines.length, at + ' odd on every line');
    if (shot.sfx) assert.ok(w.ZooSounds.has(shot.sfx), at);
    for (const c of e.cues){ const q = at + ' ' + c.fx; assert.ok(c.fx[0] === '*' ? C.WAYS.includes(c.fx.split(':')[0]) && (!c.fx.startsWith('*tune:') || w.ZooMusic.PIECES[c.fx.slice(6)]) : S.has(c.fx), q); assert.ok(c.line < shot.lines.length, q + ' on line ' + c.line); assert.ok(c.vol > 0 && c.vol <= 1.2, q); assert.ok(!c.o.every || c.o.every >= .2, q);
      const total = shot.auto || shot.lines.reduce((s, l) => s + chat.time(l.text) + 2.5, 1), own = c.line < 0 ? total : chat.time(shot.lines[c.line].text) + 3; assert.ok(c.at < own, q + ' at ' + c.at + ' of ' + own.toFixed(1)); } }
});

test('a cue is played once, at its moment, and again when its line comes; a page that slept does not catch up', () => {
  const e = { cues: [{ line: -1, at: .5, fx: 'tap', vol: 1, o: {}, many: 1 }, { line: 1, at: .2, fx: 'coin', vol: 1, o: { every: .5, p: [-1, 1], n: 3 }, many: 3 }, { line: -1, at: 0, fx: 'grass', vol: 1, o: { go: true }, many: 1 }] }, run = (still, times) => { const s = { k: [], line: -1 }; return times.flatMap(([t, l, el]) => C.due(e, s, t, l, el, still).map(q => q[0] + '@' + t + (q[2].pan === undefined ? '' : '/' + q[2].pan))); };
  assert.deepEqual(run(false, [[0, 0, 0], [.4, 0, .4], [.52, 0, .52], [.6, 0, .6], [2, 1, .1], [2.2, 1, .25], [2.7, 1, .75], [3.2, 1, 1.25], [4, 1, 2.1]]), ['grass@0', 'tap@0.52', 'coin@2.2/-1', 'coin@2.7/0', 'coin@3.2/1']);
  assert.deepEqual(run(false, [[0, 0, 0], [60, 0, 60]]), ['grass@0']); assert.ok(!run(true, [[0, 0, 0]]).length, 'less movement: no steps');
});

test('the sounds of places are quiet, low, without a seam, and come at the same times for everybody', async () => {
  const { measure } = await import('../tools/zoo/hear.mjs');
  for (const n of B.NAMES){ const b = B.BEDS[n], d = B.make(n), m = measure(d.map(x => x * b.vol * .33)); assert.ok(d.every(Number.isFinite) && m.lufs < -34 && m.lufs > -48 && m.over1k < -24, n + ' ' + JSON.stringify(m));
    let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - d[d.length - 1]) <= step * 1.05, n + ' has a seam');
    b.now.forEach(([fx, every, vol], i) => { assert.ok(S.has(fx) && vol <= .85 && every >= .8, n + ' ' + fx); let last = -1; for (let k = 0; k < 30; k++){ const q = B.when(n, i, k); assert.ok(q.t > last && Math.abs(q.pan) <= 1); last = q.t; } }); }
  for (let t = 0; t < 300; t += .5) assert.ok(Math.abs(B.lean(t, 1)) <= 1.4 && B.lean(t, 0) === 0);
  for (const f of ['beds.js', 'cues.js']) assert.doesNotMatch(src(f), /Math\.random|fetch\(/);
});

test('every place, every hour and every weather has its air, and what the animals do can be heard', () => {
  const P = w.ZooPlaceSounds; for (const where of ['yard', 'house', 'beach', 'forest', 'nursery', 'greenhouse', 'meadow']) for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const weather of ['clear', 'rain', 'petals', 'leaves', 'snow']) for (const dark of [0, 1]){ const sky = { season, weather, dark }; assert.ok(B.has(P.bedFor(where, sky)), where + season); assert.ok(S.has(P.stepOn(where, sky))); }
  for (const [fx, every, vol] of [...Object.values(P.DOES), ...Object.values(P.WITH)]) assert.ok(S.has(fx) && every >= .9 && vol <= .5, fx); for (const l of Object.values(P.NEWS)) for (const fx of l) assert.ok(S.has(fx)); for (const [bed] of Object.values(P.GAME)) assert.ok(B.has(bed));
  const log = [], m = { sfx: (n, v) => log.push(n + ' ' + v.toFixed(2)), bed: n => log.push('bed ' + n), odd: k => { m.k = k; } }, old = w.ZooMusic; w.ZooMusic = m;
  try { const me = { x: 50, y: 50, step: 0, moving: true }, pets = new Map([[1, { x: 60, y: 60, where: 'house', act: { k: 'sleep', t0: 1 } }], [2, { x: 90, y: 50, where: 'house', act: { k: 'use', use: 'tub', t0: 1 } }]]), look = { where: 'house', sky: { dark: 1 }, me, animals: [{ id: 1 }, { id: 2 }], pets, cam: { x: 0, y: 0, w: 100, h: 100 }, busy: false };
    for (let t = 100; t < 104; t += .05){ me.step += .3; P.frame(t, look); } assert.equal(log[0], 'bed fire'); const steps = log.filter(l => l.startsWith('board')).length; assert.ok(steps >= 11 && steps <= 13, steps + ' steps in 4 seconds'); assert.ok(log.some(l => l.startsWith('snore')) && log.some(l => l.startsWith('splash'))); assert.ok(log.filter(l => /snore|splash/.test(l)).length <= 4); assert.equal(m.k, 0);
    look.odd = 1; P.frame(105, look); assert.ok(m.k > .2 && m.k <= .4); P.frame(106, null); assert.equal(m.k, 0); assert.equal(log[log.length - 1], 'bed null'); } finally { w.ZooMusic = old; }
});

test('the wander behind the odd door is heard: wheels, the wave, doors, and an empty table, never two loud things at once', () => {
  const base = { room: 0, out: false, odd: .5, pull: null, lv: -1, swell: 0, long: 18, door: null, gold: false, size: 1, home: 0 }, run = states => { let was = null; return states.map((s, i) => { const h = Object.assign({ t: i * .1 }, base, s), l = C.wander(h, was, i * .1); was = h; for (const [fx, vol] of l) assert.ok(S.has(fx) && vol > 0 && vol <= 1.1, fx); assert.ok(l.length <= 3, 'at once: ' + l.map(q => q[0])); return l.map(q => q[0]); }).flat(); };
  assert.deepEqual(run(Array.from({ length: 30 }, (_, i) => ({ pull: i * .1 }))), ['spinning', 'stopone', 'stoptwo', 'reel', 'almost']);
  const wave = run(Array.from({ length: 200 }, (_, i) => ({ room: 1, swell: i * .1 }))); assert.ok(wave.filter(x => x === 'heart').length >= 5 && wave.includes('breathout') && wave[wave.length - 1] === 'home');
  assert.deepEqual(run([{ room: 2, door: 'A0', size: 1 }, { room: 2, door: 'A0', size: 1.8 }, { room: 2, door: 'B1', size: .5 }]), ['creak', 'huge', 'creak', 'tiny']);
  assert.deepEqual(run([{ room: 3, home: 6 }, { room: 3, home: 7 }, { room: 3, home: 8 }, { room: 3, home: 8, out: true }]).slice(1), ['chair', 'hush', 'chair', 'shine', 'home']);
  const on = run([{ room: 4 }].concat(Array.from({ length: 90 }, (_, i) => ({ room: 4, near: true, held: i * .1 })), [{ room: 4, near: false, held: 8.9 }])); assert.equal(on[0], 'taptap'); assert.ok(on.includes('under') && on.includes('twohearts')); assert.equal(on[on.length - 1], 'landing', 'two taps, the air, and they land');
  for (let room = 0; room < 5; room++) for (const odd of [0, 1]){ const [bed, k] = C.air(Object.assign({}, base, { room, odd, home: 8 })); assert.ok(B.has(bed) && k > 0 && k <= .75); }
  assert.match(src('monkey-trip.js'), /hear: \(\) => \(\{ room, out/);
});

test('whoever talks can be heard: every line of every film, the talk page, and thoughts over animals, for a new player and with old settings', () => {
  const vm2 = (saved, who) => { const box = { localStorage: { getItem: () => saved, setItem(){} }, document: { documentElement: { dataset: who ? { who } : {}, classList: { toggle(){} } } }, addEventListener(){}, innerWidth: 400 }; new Function('window', 'self', 'document', 'localStorage', src('settings.js'))(box, box, box.document, box.localStorage); return box.ZooSettings; };
  const olds = [null, '{}', JSON.stringify({ music: 7, sounds: 7, animals: 7, calm: null, text: 0 }), JSON.stringify({ music: 3, sounds: 5 })];
  for (const saved of olds) assert.equal(vm2(saved, 'x').get('beeps'), true, 'the beeps are on with ' + saved);
  const was = [w.ZooSettings, w.ZooMusic], heard = {}; let n = 0; w.ZooMusic = { blip: (on, hz, dur, vol) => { assert.ok(hz >= 60 && hz <= 720 && vol > .02 && vol < .4, on + hz); n++; return () => {}; } };
  try { for (const saved of olds){ w.ZooSettings = { get: k => vm2(saved, 'x').get(k), calm: () => false }; const S2 = vm2(saved, 'x'); w.ZooSettings.get = k => S2.get(k);
    for (const [film, shots] of Object.entries(all)) for (const shot of shots) for (const line of shot.lines){ n = 0; for (let i = 0; i <= line.text.length; i++) w.ZooChat.follow(line, i); const letters = (line.text.match(/[\p{L}\p{N}]/gu) || []).length; if (letters){ assert.ok(n >= Math.max(1, Math.floor(letters / 9)), film + ' "' + line.text + '": ' + n); heard[line.who || 'story'] = (heard[line.who || 'story'] || 0) + n; } }
    w.ZooChat.hush(); }
  } finally { [w.ZooSettings, w.ZooMusic] = was; }
  for (const who of ['The debt', 'The dealer', 'Ruth', 'Ines', 'Weir', 'Somebody small', 'Dr. Slowe', 'Gus', 'story']) assert.ok(heard[who] > 0, who);
  const M = src('music.js'); assert.ok(+/M\.TALK = ([\d.]+)/.exec(M)[1] >= 1.5 && +/M\.ASIDE = ([\d.]+)/.exec(M)[1] <= .5, 'clearly above the music');
  assert.match(src('talk-ui.js'), /ZooChat\.(follow|say)\(/); assert.match(src('monkey-trip.js'), /ZooChat\.mutter\(who, text\)/); assert.match(src('monkey-view.js'), /ZooChat\.mutter\('flower'/);
});

test('wherever somebody gambles it sounds like gambling: cards, chips, dice, wheels that stop one by one, a near miss, a small win', () => {
  const of = says => { const e = C.ALL.find(q => q.says.includes(says)); assert.ok(e, says); return [e.bed].concat(e.cues.map(q => q.fx)); }, has = (says, ...fx) => { const l = of(says); for (const f of fx) assert.ok(l.includes(f), says + ' has no ' + f + ': ' + l); };
  has('they had brought guns', 'table', 'chiprun', 'cock'); has('He came back as staff', 'table', 'riffle', 'deal', 'slidecard'); has('By ten I had given', 'table', 'smallwin', 'card', 'bet'); has('a coaster', 'table', 'flip'); has('I SWEAR TO GOD', 'diceland');
  has('Same time Tuesday', 'riffle'); has('barely a hand', 'slidecard'); has('A lemon', 'machines', 'lever', 'spinning', 'stopone', 'stoptwo', 'almost'); has('It bet nine', 'bet', 'chip'); has('The usual?', 'riffle', 'deal'); has('I made it some lights', 'bulbs', 'almost'); has('While it went round', 'spinning', 'reelstop');
  const on = C.ALL.find(q => q.says.includes('A lemon')).cues, at = f => { const q = on.find(c => c.fx === f); return q.line * 10 + q.at; }; assert.ok(at('stopone') < at('stoptwo') && at('stoptwo') < at('almost'), 'one by one, and then so close');
  for (const f of ['slidecard', 'chiprun', 'dice', 'riffle', 'murmur']) assert.ok(B.BEDS.table.now.some(q => q[0] === f), f);
  // the first machine it ever met sounds like the last one, and her hum comes back wherever she does
  has('Trial one.', 'lab', 'press', 'presspour', 'straw'); has('now it gets less', 'press', 'pressnothing', 'counter'); has('It taps it first', 'press', 'pressnothing'); has('They said one in four', 'spinning', 'press'); has('How long have you been here', 'tapglass', 'press');
  const g = src('monkey-games.js'); for (const f of ['winbells', 'smallwin', 'almost', 'bet', 'slidecard', 'dice', 'spinning']) assert.ok(g.includes("'" + f + "'"), f);
});

test('rooms answer, far things are dull, quiet is kept and given back, and people talk like people', () => {
  for (const n of Object.keys(B.ROOMS)){ const r = B.ROOMS[n], l = B.taps(n, 0), m = B.taps(n, 1); assert.ok(Math.abs(l.reduce((s, q) => s + q[1] ** 2, 0) - 1) < 1e-6 && l.every(q => q[0] >= r.first && q[0] <= r.secs + .01) && r.wet < .5, n); assert.notDeepEqual(l, m); assert.deepEqual(l, B.taps(n, 0)); } for (const b of B.NAMES) assert.ok(B.roomOf(b) === null || B.ROOMS[B.roomOf(b)], b);
  const FAR = w.ZooMusic.FAR; assert.equal(Math.round(FAR(0).hz), 2200); assert.ok(FAR(1).hz < 320 && FAR(1).vol < .4);
  const log = [], m = { lull: (k, s) => log.push('lull ' + k), still: k => log.push('still ' + k), play: n => log.push(n), now: () => 'her-lab' }; C.ways(m, '*music', .001, { secs: 2 }); C.ways(m, '*place', .2, {}); C.ways(m, '*tune:her-far', 1, {}); C.ways(m, '*tune:her-lab', 1, {}); assert.deepEqual(log, ['lull 0.001', 'still 0.2', 'her-far']);
  const say = (t, who) => chat.notes(t, who), a = say('What a morning, Nine. How did we sleep?', 'woman'), b = say('What a morning, Nine. How did we sleep?', 'man'); assert.ok(a.out.length >= 7 && a.out.length <= 10, a.out.length + ''); assert.ok(a.out[0].hz > b.out[0].hz * 1.4); assert.ok(new Set(a.out.map(q => q.on)).size === 3, 'different vowels'); assert.ok(a.out[a.out.length - 1].hz > a.out[a.out.length - 2].hz, 'a question goes up'); const c = say('He waits for it.', 'man').out; assert.ok(c[c.length - 1].hz < c[0].hz && c[c.length - 1].dur > c[0].dur, 'and a sentence comes to rest');
  for (const who of ['woman', 'man', 'young', 'old', 'tired']) for (const t of ['Nine.', 'Once more, please.', 'It stopped eating on Tuesday. Write that down.', 'Hm.', '4:15']){ const l = say(t, who).out; assert.ok(l.length > 0, t); l.forEach((q, i) => assert.ok(q.hz > 60 && q.hz < 420 && q.vol > .05 && q.vol < .35 && (!i || q.i > l[i - 1].i), who + t)); }
});

test('the two taps are heard wherever they are seen, and where there is nothing under somebody the music goes away', () => {
  const of = says => C.ALL.find(q => q.says.includes(says)).cues, fx = says => of(says).map(q => q.fx);
  for (const [says, tap] of [['before the card turns over', 'tapcard'], ['with your fingers', 'tapcup'], ['tap me twice', 'taptap'], ['she tapped twice', 'taptap'], ['Her name was Ruth', 'tapsteel'], ['It taps it first', 'tapglass'], ['Why do we do that', 'tapcard'], ['trip-hand', 'taptap'], ['Sit down, kid', 'tapcard'], ['walk-climb', 'taptap']]) assert.ok(fx(says).includes(tap), says);
  for (const says of ['before the card turns over', 'there was nothing under us', 'origin-net', 'I remember this part']) assert.ok(fx(says).includes('under') && of(says).some(q => q.fx === '*music' && q.vol <= .25), says);
  assert.equal(C.ALL.filter(q => q.cues.some(c => c.fx === '*tune:her-home')).length, 2, 'her whole song is kept for two moments');
});
