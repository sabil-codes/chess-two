// The listening room (zoo/mind*.js): every patient is whole, a good doctor gets three stars at each of them, a careless one does not; what the
// server keeps, pays and refuses; old zoos; the night desk; and the screens on a pretend page, played from the waiting list to the thank-you card.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../zoo/sim.js');
const M = Z.Mind, D = M.D, N = require('../zoo/mind-night.js'), DIR = path.join(__dirname, '..', 'zoo'), DAY = 864e5, T0 = Date.parse('2027-01-05T15:00:00Z');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8')), copy = v => JSON.parse(JSON.stringify(v));

// the next move of somebody who knows the case; `U.aid` on the page does the same
function good(run){
  const c = run.c; if (run.phase === 'spec' || run.phase === 'next') return [run.phase, c[run.phase].of.findIndex(o => o.ok === 1)]; if (run.open) return ['say', 'feel'];
  const need = k => M.answerOf(c, k).o.need || 0, left = [...c.key, ...(c.safe ? ['safe'] : [])].filter(k => !run.byId['ask:' + k]).sort((a, b) => need(a) - need(b)); if (left.length){ const f = [...M.Q[left[0]].fit]; return ['ask', left[0], f.includes(c.love) ? c.love : f.find(w => w !== c.hate) || f[0]]; }
  const t = c.must.filter(k => !run.byId['test:' + k]); if (t.length) return ['test', t]; for (const k of Object.keys(M.MSE)) if (run.see[k] !== c.mse[k][0]) return ['see', k, c.mse[k][0]];
  const p = run.pins[c.dx] || {}; for (const x of D.C[c.dx].slots) if (!p[x.id]){ const y = run.notes.find(o => D.fits(x, o)); if (y) return ['pin', c.dx, x.id, y.id]; } return ['dx', c.dx];
}
function perfect(id){ const run = M.start(id); for (let i = 0; run.phase !== 'done'; i++){ assert.ok(i < 150, id + ' ends'); assert.ok(M.move(run, good(run)), id + ' ' + JSON.stringify(good(run))); } return run; }
const player = s => { let at = T0; s.last = at; return { s, act: a => Z.act(s, Object.assign({ type: 'mind' }, a), at), ok(a){ const r = this.act(a); assert.ok(r.ok, JSON.stringify(a).slice(0, 200) + ' ' + r.error); return r; }, no(a){ const was = JSON.stringify(s.mind), r = this.act(a); assert.ok(!r.ok && typeof r.error === 'string', JSON.stringify(a).slice(0, 100)); assert.equal(JSON.stringify(s.mind), was); }, wait(ms){ at += ms; }, visit(id, log){ const v = this.ok({ do: 'start', c: id }).visit; return this.ok({ do: 'end', n: v.n, log: log || perfect(id).log }).grade; } }; };
const zoo = () => { const s = Z.upgrade(copy(OLD['4.22 talked with'].state)); s.last = T0; return s; };

test('every patient is whole, and there are enough of them at every level', () => {
  assert.deepEqual(M.CASES.flatMap(M.wrong), []); assert.equal(new Set(M.CASES.map(c => c.id)).size, M.CASES.length); assert.equal(new Set(M.CASES.map(c => c.who.name)).size, M.CASES.length); assert.ok(M.CASES.length >= 30);
  for (let l = 1; l <= 5; l++) assert.ok(M.CASES.filter(c => c.level === l).length > M.OPEN_AT, 'level ' + l); for (const c of M.CASES) assert.ok(Z.BY_SP[c.who.sp], c.id + ': no such animal as ' + c.who.sp);
  for (const c of Object.values(D.C)){ assert.ok(c.src.length >= 2 && c.src.every(k => /^https:\/\//.test(D.SRC[k][2])), c.id + ' has two sources'); assert.ok(c.like.length && c.like.every(([o]) => D.C[o]), c.id); assert.ok(c.care && c.tr && c.in, c.id); }
});
test('three stars for a careful visit to anybody, and the same marks when it is played again from its notes', () => {
  for (const c of M.CASES){ const run = perfect(c.id), g = M.grade(run); assert.equal(g.stars, 3, c.id + ' ' + JSON.stringify(g.parts.map(p => [p.id, p.got, p.of])) + ' late ' + g.late); assert.ok(g.board.v.ok, c.id); assert.deepEqual(M.grade(M.replay(c.id, copy(run.log))), g, c.id); }
});
test('guessing right without listening is worth little, and a wrong name gets one more chance', () => {
  for (const c of M.CASES){
    const run = M.start(c.id); assert.ok(M.move(run, ['dx', c.dx])); if (c.spec) M.move(run, ['spec', 0]); M.move(run, ['next', 0]); assert.equal(run.phase, 'done'); assert.ok(M.grade(run).stars <= 1, c.id);
    const two = M.start(c.id); M.move(two, ['dx', c.dxs[0]]); assert.equal(two.phase, 'room'); assert.ok(!M.move(two, ['dx', c.dxs[0]])); M.move(two, ['dx', c.dxs[1]]); assert.equal(two.phase, 'done'); assert.equal(M.grade(two).stars, 0); assert.ok(!M.move(two, ['ask', 'low', 'o']));
  }
});
test('trust: the right manner raises it, a dodged question may be asked again, and a feeling wants an answer', () => {
  const c = M.CASES.find(c => Object.keys(c.ask).some(q => (M.answerOf(c, q).o.need || 0) > M.TRUST0)), q = Object.keys(c.ask).find(q => M.answerOf(c, q).o.need > M.TRUST0 + 1) || Object.keys(c.ask).find(q => M.answerOf(c, q).o.need > M.TRUST0), run = M.start(c.id);
  const bad = ['o', 'k', 's'].find(w => !M.Q[q].fit.includes(w)) || c.hate; M.move(run, ['ask', q, bad || 's']); if (!run.last.told){ assert.ok(!run.byId['ask:' + q]); assert.ok(run.last.text); } M.move(run, ['ask', q, 'k']); M.move(run, ['ask', q, 'k']); assert.ok(run.byId['ask:' + q], 'the third time they give in');
  const f = M.CASES.find(c => Object.values(c.ask).some(a => Array.isArray(a) && a[2] && a[2].feel && !a[2].need)), k = Object.keys(f.ask).find(q => { const o = M.answerOf(f, q).o; return o.feel && !o.need; }), r = M.start(f.id); M.move(r, ['ask', k, M.Q[k].fit[0]]); const t = r.trust; M.move(r, ['say', 'wait']); assert.ok(r.trust > t); const u = r.trust; M.move(r, ['say', 'wait']); assert.ok(r.trust < u, 'not twice');
});
test('nonsense moves change nothing', () => {
  const run = M.start('juniper'), was = JSON.stringify([run.notes, run.t, run.trust]); for (const m of [null, 5, [], ['x'], ['ask'], ['ask', 'constructor', 'o'], ['ask', 'low', 'constructor'], ['ask', ['low'], 'o'], ['say', '__proto__'], ['test', 'cbc'], ['test', []], ['test', ['toString']], ['test', ['cbc', 'cbc']], ['see', 'constructor', 'name'], ['see', 'affect', 'toString'], ['pin', 'mdd', 'low', 'ask:low'], ['pin', 'nope', 'a', 'b'], ['off', 'mdd', 'low'], ['dx', 'constructor'], ['spec', 0], ['next', 0]]) assert.equal(M.move(run, m), false, JSON.stringify(m));
  assert.equal(JSON.stringify([run.notes, run.t, run.trust]), was); assert.equal(M.start('constructor'), null); assert.equal(M.replay('juniper', Array(500).fill(['slip'])), null);
});
test('the server: hearts for four visits a day, levels one after another, and a patient comes back in time', () => {
  const p = player(zoo()), s = p.s, l1 = M.CASES.filter(c => c.level === 1), h = s.hearts; p.no({ do: 'start', c: M.CASES.find(c => c.level === 2).id }); p.no({ do: 'start', c: 'constructor' }); p.no({ do: 'start', c: l1[0].id, pet: 99999 });
  const g = p.visit(l1[0].id); assert.equal(g.stars, 3); assert.equal(g.hearts, 20); assert.equal(s.hearts, h + 20); p.no({ do: 'end', n: s.mind.n, log: perfect(l1[0].id).log }); for (let i = 0; i < 3; i++) p.visit(l1[0].id); assert.equal(p.visit(l1[0].id).hearts, 0, 'the fifth is for the patient');
  p.wait(DAY); assert.equal(p.visit(l1[1].id).hearts, 20); p.visit(l1[2].id); assert.equal(M.levelOf(s.mind), 2); p.ok({ do: 'start', c: M.CASES.find(c => c.level === 2).id }); p.ok({ do: 'leave' }); assert.equal(s.mind.open, null);
  p.no({ do: 'start', c: M.CASES.find(c => c.level === 5).id }); p.ok({ do: 'all', on: true }); assert.equal(M.levelOf(s.mind), 5); p.ok({ do: 'all', on: false }); assert.equal(M.levelOf(s.mind), 2); assert.ok(s.mind.cards[l1[1].id].due > T0 + DAY);
});
test('a visit in the middle is kept, and nothing is graded that was not finished', () => {
  const p = player(zoo()), log = perfect('fenwick').log, v = p.ok({ do: 'start', c: 'fenwick' }).visit; p.ok({ do: 'keep', n: v.n, log: log.slice(0, 5) }); assert.equal(M.replay('fenwick', p.s.mind.open.log).notes.length > 0, true); p.no({ do: 'keep', n: v.n + 1, log }); p.no({ do: 'keep', n: v.n, log: [['x']] }); p.no({ do: 'keep', n: v.n, log: 'x' }); p.no({ do: 'end', n: v.n, log: log.slice(0, 5) }); p.no({ do: 'end', n: v.n, log: [] });
  for (const d of [undefined, null, 5, '', 'constructor', '__proto__', {}]) p.no({ do: d }); for (const run of [-1, 1.5, 'x', null, 1e9]) p.no({ do: 'night', run }); p.ok({ do: 'night', run: 7 }); p.ok({ do: 'night', run: 3 }); assert.equal(p.s.mind.night, 7); assert.ok(Z.valid(copy(p.s)));
});
test('zoos from before open as they were, with an empty room added, and nobody else sees it', () => {
  for (const [name, o] of Object.entries(OLD)){ const s = copy(o.state), had = [s.hearts, s.animals.map(a => [a.id, a.name, a.genes])]; Z.upgrade(s); assert.deepEqual([s.hearts, s.animals.map(a => [a.id, a.name, a.genes])], copy(had), name); assert.deepEqual(s.mind.cards, {}); assert.equal(s.mind.open, null); }
  for (const bad of [null, 5, 'x', [], { cards: 3, open: { c: 'gone' }, day: 1, night: 'x' }]){ const s = zoo(); s.mind = bad; Z.upgrade(s); assert.deepEqual(s.mind.cards, {}); assert.equal(s.mind.open, null); assert.equal(s.mind.night, 0); }
  const s = zoo(); assert.equal(Z.SAVE_FIELDS.mind, 'own'); assert.equal(Object.keys((Z.visitView(s).mind || {}).cards || {}).length, 0);
});
test('the night desk: every letter has one answer, and the same night deals the same letters', () => {
  assert.ok(N.LETTERS.length >= 36); for (const q of N.LETTERS){ assert.ok(q.of.length >= 2 && new Set(q.of).size === q.of.length && q.of.every(i => D.C[i]) && q.of.includes(q.dx), q.t); assert.doesNotMatch(q.t + q.why, /[\u2013\u2014]/); }
  assert.deepEqual(N.deal(7, 10), N.deal(7, 10)); assert.equal(new Set(N.deal(3, 10).map(q => q.t)).size, 10); const first = Array.from({ length: 60 }, (_, i) => N.deal(i + 1, 10)).flat().filter(q => q.of[0] === q.dx).length; assert.ok(first > 130 && first < 290, 'the right one is not always on top: ' + first);
});
test('the files are on the page and served, link nowhere but to their sources, and hold no dose and no method', () => {
  const files = fs.readdirSync(DIR).filter(f => /^mind/.test(f) && f !== 'mind-all.js'), page = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), server = fs.readFileSync(path.join(DIR, '..', 'server', 'zoo.js'), 'utf8');
  for (const f of files){ const t = fs.readFileSync(path.join(DIR, f), 'utf8'); assert.ok(page.includes('/zoo/' + f), f); assert.ok(server.includes("'" + f + "'"), f); if (f !== 'mind-dsm.js') assert.doesNotMatch(t, /https?:/, f); assert.doesNotMatch(t, /[\u2013\u2014]/, f); if (f !== 'mind.js') assert.doesNotMatch(t, /\b\d+(\.\d+)?\s?(mg|mcg|kcal|calories|kg|lbs)\b/i, f); }
  assert.ok(page.indexOf('/zoo/mind-cases3.js') < page.indexOf('/zoo/sim.js') && page.indexOf('/zoo/mind-ui.js') < page.indexOf('/zoo/game.js'));
});

// ---------- the screens ----------
const code = ['mind-night.js', 'mind-ui.js'].map(f => new vm.Script(fs.readFileSync(path.join(DIR, f), 'utf8'), { filename: f })), none = () => {};
function screen(s){
  let timers = [], raf = [], now = T0; const sounds = [], toasts = [], g = {}; const fin = (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) assert.fail('drawn at a place that is not a number'); }; g.fillRect = fin; g.drawImage = (c, ...a) => fin(...a);
  class El {
    constructor(tag){ this.tag = tag; this.style = {}; this.dataset = {}; this.kids = []; this.className = ''; this.own = ''; this.attrs = {}; this.hidden = false; this.disabled = false; this.width = 40; this.height = 40; this.clientWidth = tag === 'canvas' ? 390 : 0; this.clientHeight = 196; const e = this; this.classList = { add: (...l) => { for (const c of l) if (!e.has(c)) e.className = (e.className + ' ' + c).trim(); }, remove: (...l) => { e.className = e.className.split(' ').filter(c => !l.includes(c)).join(' '); }, toggle: (c, on) => (on ? e.classList.add(c) : e.classList.remove(c)) }; }
    has(c){ return this.className.split(' ').includes(c); } get children(){ return this.kids.filter(k => k instanceof El); } get lastChild(){ return this.kids[this.kids.length - 1]; }
    append(...l){ for (const k of l){ if (k instanceof El){ k.remove(); k.up = this; } assert.ok(k !== undefined && k !== null && k !== false, 'nothing appended to ' + this.className); this.kids.push(k); } } after(x){ const l = this.up.kids; l.splice(l.indexOf(this) + 1, 0, x); x.up = this.up; } remove(){ if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); this.up = null; } replaceChildren(...l){ this.kids = []; this.own = ''; this.append(...l); }
    set textContent(t){ this.kids = []; this.own = String(t); } get textContent(){ return this.own + this.kids.map(k => (k instanceof El ? k.textContent : k)).join(' '); } setAttribute(k, v){ this.attrs[k] = v; } focus(){} getContext(){ return g; } scrollIntoView(){}
    all(f, out = []){ for (const k of this.children){ if (f(k)) out.push(k); k.all(f, out); } return out; } querySelectorAll(q){ return this.all(e => (q[0] === '.' ? e.has(q.slice(1)) : e.tag === q)); } querySelector(q){ return this.querySelectorAll(q)[0] || null; }
  }
  const body = new El('body'), keys = [], pic = (...a) => new El('canvas'), tunes = [], win = { ZooSim: Z, ZooMind: M, ZooMusic: { sfx: k => sounds.push(k), play: t => tunes.push(t) }, ZooSettings: { calm: () => false }, ZooHD: { pic, canvas: (q, st, f, o) => ({ width: o.grid, height: o.grid }) }, document: { createElement: t => new El(t), body, hidden: false, addEventListener: none }, addEventListener: (t, f) => t === 'keydown' && keys.push(f), requestAnimationFrame: f => raf.push(f), cancelAnimationFrame(){ raf = []; }, setTimeout: (f, ms) => timers.push(f), clearTimeout: none, Date: { now: () => now }, Math };
  win.self = win; vm.createContext(win); for (const c of code) c.runInContext(win); const U = win.ZooMindUI; let away = false; U.attach({ state: () => s, act: async a => { const r = Z.act(s, copy(a), T0); if (!r.ok){ toasts.push(r.error); return null; } return r; }, busy: () => false, away: () => away, toast: t => toasts.push(t), close: none, placeTune: () => tunes.push('place'), PANELS: {} });
  const root = () => body.children[0], tap = async f => { const l = root().all(typeof f === 'string' ? e => e.tag === 'button' && e.textContent.includes(f) : f); assert.ok(l.length, 'a button: ' + f + ' on ' + root().className); assert.ok(!l[0].disabled, f + ' can be pressed'); l[0].onclick({ target: l[0] }); for (let i = 0; i < 12; i++) await null; }, frame = ms => { const l = raf; raf = []; for (const f of l) f(ms); };
  return { win, U, root, tap, frame, sounds, toasts, tunes, key: k => { const e = { key: k, preventDefault: none, stopImmediatePropagation(){ this.stopped = true; } }; keys[0](e); return e.stopped; }, text: () => root().textContent, visit: b => { away = b; } };
}
test('on the page: the list, a letter, the whole interview by touch, the card, and every shelf entry', async () => {
  const s = zoo(); s.mind.all = true;
  for (const c of M.CASES){
    const p = screen(s); p.U.open(); assert.match(p.text(), /somebody would like to talk/); assert.match(p.text(), /not a way to diagnose real people/); await p.tap(e => e.dataset.c === c.id); assert.ok(p.text().includes(c.door)); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/); await p.tap('Come in'); assert.equal(p.U.page(), 'room'); p.frame(100); p.frame(300);
    for (let i = 0; p.U.page() === 'room'; i++){
      assert.ok(i < 150, c.id); const m = p.U.aid(), [w, a, b, d] = m; p.frame(1000 + i * 100); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/, c.id);
      if (w === 'ask'){ p.U.tab('ask'); await p.tap(M.Q[a].g); await p.tap(e => e.dataset.q === a); await p.tap(e => e.dataset.way === b); }
      else if (w === 'say'){ p.U.tab('ask'); await p.tap(M.SAY[a][0]); } else if (w === 'see'){ p.U.tab('look'); await p.tap(e => e.dataset.see === a + ':' + b); }
      else if (w === 'test'){ p.U.tab('test'); for (const k of a) await p.tap(e => e.dataset.test === k); await p.tap(e => e.textContent.startsWith('Order ') && e.has('primary')); assert.ok(p.root().querySelector('.mind-slip')); }
      else { p.U.tab('board'); await p.tap(e => e.dataset.cond === c.dx); if (w === 'pin'){ await p.tap(e => e.dataset.slot === b); await p.tap(e => e.dataset.note === d); } else { await p.tap(e => e.dataset.dx === c.dx); await p.tap('Yes, I am sure'); } }
    }
    for (const w of c.spec ? ['spec', 'next'] : ['next']){ assert.equal(p.U.page(), 'last'); const i = c[w].of.findIndex(o => o.ok === 1); await p.tap(e => e.has('mind-way') && e.dataset.i === i); await p.tap('Go on'); }
    assert.equal(p.U.page(), 'end', c.id); const t = p.text(); assert.ok(t.includes(c.later) && t.includes(c.point) && t.includes(D.C[c.dx].care)); assert.match(t, /\u2605\u2605\u2605/); assert.match(t, /hearts/); assert.doesNotMatch(t, /undefined|NaN|\[object/); assert.deepEqual(p.toasts, []); assert.equal(s.mind.cards[c.id].st, 3); p.key('Escape'); assert.equal(p.U.page(), 'list'); assert.ok(p.key('Escape')); assert.equal(p.U.active(), false); assert.equal(p.tunes.at(-1), 'place');
  }
  const p = screen(s); p.U.shelf(); for (const id of Object.keys(D.C)){ p.U.entry(id); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/, id); assert.ok(p.text().includes(D.C[id].n)); }
});
test('on the page: a wrong pin bounces at first, a wrong name brings Dr. Slowe, a visit left goes on later, and the night desk', async () => {
  const s = zoo(); s.mind.all = true; const p = screen(s), c = M.BY.fenwick; await p.U.visit('fenwick'); await p.tap(e => e.dataset.q === 'story'); await p.tap(e => e.dataset.way === 'k'); p.U.tab('board'); p.U.cond('gad'); const time = D.C.gad.slots.find(x => x.k === 'time').id; await p.tap(e => e.dataset.slot === time); await p.tap(e => e.dataset.note === 'ask:story'); assert.equal(p.toasts.length, 1); assert.equal(p.U.run().slips, 1); assert.ok(!(p.U.run().pins.gad || {})[time]);
  await p.tap('Not yet'); p.U.cond(c.dxs[0]); await p.tap(e => e.dataset.dx === c.dxs[0]); await p.tap('Yes, I am sure'); assert.equal(p.U.page(), 'second'); assert.ok(p.text().includes(c.back)); await p.tap('Back to'); assert.equal(p.U.page(), 'room'); const n = p.U.run().log.length; p.key('Escape'); assert.equal(p.U.page(), 'list'); await null; assert.equal(s.mind.open.log.length, n); await p.tap('Your visit is still open'); assert.equal(p.U.run().log.length, n); p.U.close(); assert.equal(p.U.active(), false);
  p.U.night(); for (let i = 0; i < 10; i++){ await p.tap(e => e.has('mind-way')); await p.tap(i < 9 ? 'Next letter' : 'Morning'); } assert.match(p.text(), /of 10/); p.visit(true); p.U.close(); p.U.open(); assert.equal(p.U.active(), false, 'not in somebody else\u2019s zoo');
  // one of her own animals plays the part: it is an actor, and nothing about it changes
  p.visit(false); const a = Object.assign(s.animals[0], { name: 'Biscuit', stage: 2 }); const look = JSON.stringify([a.food, a.joy, a.health, a.sick]); await p.U.visit('pim', a.id); assert.ok(p.text().includes(a.name + ' as Pim')); assert.equal(JSON.stringify([a.food, a.joy, a.health, a.sick]), look);
});
