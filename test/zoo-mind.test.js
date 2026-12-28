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

// a visit played by somebody who knows it all (M.best): the same hand as on the page (ZooMindUI.aid)
function perfect(id, v = 2, deep = true){ const run = M.start(id, v); for (let i = 0; run.phase !== 'done'; i++){ assert.ok(i < 160, id + ' ends'); const m = M.best(run, deep); assert.ok(M.move(run, m), id + ' ' + JSON.stringify(m)); } return run; }
function comes(c, o){ const run = M.Back.start(c, o); for (let i = 0; run.phase !== 'done'; i++){ assert.ok(i < 20, c.id); assert.ok(M.Back.move(run, M.Back.best(run)), c.id); } return run; }
const LOTS = (n, f) => { for (let l = 1; l <= 5; l++) for (let i = 0; i < n; i++) f('g' + l + 'n' + (i * 6007 + l)); }, die = seed => { let h = seed * 2654435761 >>> 0 || 1; return k => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h % k; }; };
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
    const run = M.start(c.id); assert.ok(M.move(run, ['dx', c.dx])); if (c.spec) M.move(run, ['spec', 0]); for (let i = 0; run.phase !== 'done'; i++){ assert.ok(i < 20); const p = run.phase, k = p === 'weigh' ? M.rivals(c).find(x => !(x in run.w)) : M.rows(c).find(x => !(x in run.f)); assert.ok(M.move(run, p === 'next' ? ['next', 0] : p === 'risk' ? ['risk', run.risk.length, run.risk.length === 1 ? ['swear'] : 1] : [p, k, 'none']), c.id + p); } assert.ok(M.grade(run).stars <= 1, c.id);
    const two = M.start(c.id); M.move(two, ['dx', c.dxs[0]]); assert.equal(two.phase, 'room'); assert.ok(!M.move(two, ['dx', c.dxs[0]])); M.move(two, ['dx', c.dxs[1]]); assert.equal(two.phase, 'done'); assert.equal(M.grade(two).stars, 0); assert.ok(!M.move(two, ['ask', 'low', 'o']));
  }
});
test('trust: the right manner raises it, a dodged question may be asked again, and a feeling wants an answer', () => {
  const c = M.CASES.find(c => Object.keys(c.ask).some(q => (M.answerOf(c, q).o.need || 0) > M.TRUST0)), q = Object.keys(c.ask).find(q => M.answerOf(c, q).o.need > M.TRUST0 + 1) || Object.keys(c.ask).find(q => M.answerOf(c, q).o.need > M.TRUST0), run = M.start(c.id);
  const bad = ['o', 'k', 's'].find(w => !M.Q[q].fit.includes(w)) || c.hate; M.move(run, ['ask', q, bad || 's']); if (!run.last.told){ assert.ok(!run.byId['ask:' + q]); assert.ok(run.last.text); } M.move(run, ['ask', q, 'k']); M.move(run, ['ask', q, 'k']); assert.ok(run.byId['ask:' + q], 'the third time they give in');
  const f = M.CASES.find(c => Object.values(c.ask).some(a => Array.isArray(a) && a[2] && a[2].feel && !a[2].need)), k = Object.keys(f.ask).find(q => { const o = M.answerOf(f, q).o; return o.feel && !o.need; }), r = M.start(f.id); M.move(r, ['ask', k, M.Q[k].fit[0]]); const t = r.trust; M.move(r, ['say', 'wait']); assert.ok(r.trust > t); const u = r.trust; M.move(r, ['say', 'wait']); assert.ok(r.trust < u, 'not twice');
});
test('nonsense moves change nothing', () => {
  const run = M.start('juniper'), was = JSON.stringify([run.notes, run.t, run.trust]); for (const m of [null, 5, [], ['x'], ['ask'], ['ask', 'constructor', 'o'], ['ask', 'low', 'constructor'], ['ask', ['low'], 'o'], ['say', '__proto__'], ['test', 'cbc'], ['test', []], ['test', ['toString']], ['test', ['cbc', 'cbc']], ['see', 'constructor', 'name'], ['see', 'affect', 'toString'], ['pin', 'mdd', 'low', 'ask:low'], ['pin', 'nope', 'a', 'b'], ['off', 'mdd', 'low'], ['dx', 'constructor'], ['spec', 0], ['next', 0], ['more', 'low'], ['more', 'constructor'], ['weigh', 'pdd', 'none'], ['form', 'set', 'none'], ['form', '__proto__', 'none'], ['risk', 0, 0]]) assert.equal(M.move(run, m), false, JSON.stringify(m));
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


// ---------- the second pass ----------
test('somebody new for every condition: whole, inside the limits, solvable, the same one for the same number', () => {
  assert.deepEqual(Object.keys(D.C).filter(k => !M.CONDS.includes(k)), []); const met = new Set(), said = new Set();
  LOTS(140, id => { const c = M.make(id); assert.ok(c, id); assert.deepEqual(M.wrong(c), [], id); met.add(c.dx); said.add(JSON.stringify(c.ask)); const g = M.grade(perfect(id)); assert.equal(g.stars, 3, id + c.dx); assert.doesNotMatch(JSON.stringify(c), /\?[a-zA-Z]\w*\b"|\{\w+\}|undefined|NaN/, id); for (const q of Object.keys(c.ask)) assert.doesNotMatch(M.answerOf(c, q).t, /^[a-z]/, id + q); assert.ok(Z.BY_SP[c.who.sp]); assert.ok(!M.CASES.some(x => x.who.name === c.who.name), c.who.name); });
  assert.equal(met.size, M.CONDS.length); // what the blood shows is what the patient has
  for (let i = 0; i < 30; i++) for (const [k, f] of [['depthy', 'HL'], ['anxthy', 'LH']]){ const c = M.makeAs(k, i * 31); assert.equal(M.slip({ c, byId: {} }, 'thy').rows.map(r => r.f).join(''), f, k); assert.doesNotMatch(M.slip({ c, byId: {} }, 'thy').said, / 0\.0 /); } for (const c of [...M.CASES, ...M.CONDS.flatMap(k => [1, 2, 3].map(i => M.makeAs(k, i * 7)))]) for (const [t, o] of Object.entries(c.test || {})) for (const n of Object.keys(o || {})) assert.ok(n === 'say' || n === 'tags' || n === 'pic' || Z.Doc.REF[n], c.id + ' ' + t + ' ' + n);
  assert.ok(said.size > 690, 'they differ: ' + said.size); for (const k of M.CONDS) for (let i = 0; i < 25; i++) assert.ok(M.makeAs(k, i * 977 + 3), k); assert.deepEqual(copy(M.makeAs('mdd', 5)), copy(M.makeAs('mdd', 5)));
  for (const bad of ['g6n1', 'g0n1', 'g1n', 'g1n12345678', 'g1nx', '__proto__', 5, null, {}, ['g1n1']]) assert.equal(M.caseOf(bad), null); assert.match(M.deal(3, { fresh: {} }, 5), /^g3n\d+$/);
});
test('hearts of steel: rude, rushed and random visits never break, never earn three stars, and play again the same from their notes', () => {
  const ids = [...M.CASES.map(c => c.id)]; LOTS(12, id => ids.push(id)); let stars = 0;
  ids.forEach((id, n) => { const c = M.caseOf(id), rude = M.start(id); for (const q of Object.keys(M.Q)) M.move(rude, ['ask', q, 's']); assert.ok(rude.trust < perfect(id).trust || rude.cut + rude.cold > 0, id); assert.ok(rude.trust >= 0);
    const r = die(n + 11), run = M.start(id), some = o => { const l = Object.keys(o); return l[r(l.length)]; }; for (let i = 0; i < 220 && run.phase !== 'done'; i++){ const b = M.boards(c)[r(M.boards(c).length)], note = run.notes.length ? run.notes[r(run.notes.length)].id : 'none', m = [['ask', some(M.Q), 'oks'[r(3)]], ['say', some(M.SAY)], ['more', some(M.Q)], ['test', [some(M.tests())]], ['see', some(M.MSE), 'low'], ['pin', b, D.C[b].slots[r(D.C[b].slots.length)].id, note], ['off', b, D.C[b].slots[0].id], ['weigh', b, note], ['form', some(M.FORM), r(2) ? note : 'none'], ['risk', r(3), r(3)], ['risk', 1, [some(M.PLAN)]], ['spec', r(3)], ['next', r(3)], ...(i > 60 ? [['dx', b]] : [])]; M.move(run, m[r(m.length)]); }
    const g = M.grade(run); assert.ok(g.score >= 0 && g.score <= 100); assert.ok(g.stars < 3, id); stars += g.stars; const same = M.replay(id, copy(run.log)); assert.ok(same, id + ' again'); assert.deepEqual(M.grade(same), g); }); assert.ok(stars < ids.length, 'luck is not skill: ' + stars);
});
test('what is said is remembered: a hint picked up, an open feeling left, three straight ones in a row, and staying with it', () => {
  const run = M.start('digby'); M.move(run, ['ask', 'since', 's']); const t = run.trust; M.move(run, ['ask', 'before', 'k']); assert.ok(run.last.aside, 'noticed'); assert.equal(run.leads, 1); assert.ok(run.trust > t);
  const cut = M.start('digby'); M.move(cut, ['ask', 'story', 'o']); assert.equal(cut.open, 1); M.move(cut, ['ask', 'food', 's']); assert.equal(cut.cut, 1); assert.ok(cut.last.aside); const s = M.start('percival'); for (const q of ['sleep', 'energy', 'food']) M.move(s, ['ask', q, 's']); assert.ok(s.last.aside);
  const m = M.start('digby'); assert.ok(!M.move(m, ['more', 'story'])); M.move(m, ['ask', 'story', 'o']); assert.ok(M.move(m, ['more', 'story'])); assert.ok(!M.move(m, ['more', 'story'])); assert.ok(m.byId['more:story']);
});
test('weighing, the whole story and safety: the right note is among the choices whenever it was heard', () => {
  let risky = 0; for (const c of M.CASES){ const run = perfect(c.id); assert.equal(Object.keys(run.w).length, 2, c.id); assert.ok(Object.values(run.w).every(x => x === 1), c.id); assert.ok(Object.values(run.f).every(x => x === 1), c.id + JSON.stringify(run.f)); if (c.risk){ risky++; assert.deepEqual(run.risk, [1, 1, 1]); } for (const k of M.rivals(c)){ const o = M.choices(run, 'weigh', k); assert.ok(o.of.length >= 2 && o.of.length <= 4); assert.equal(o.of.filter(x => o.right.includes(x)).length, 1); assert.deepEqual(M.choices(run, 'weigh', k), o); } }
  assert.ok(risky >= 4); const all = JSON.stringify([M.RISK, M.PLAN]); assert.doesNotMatch(all, /\b(pill|knife|rope|bridge|jump|gun|blade|overdose)/i); for (const c of M.CASES) if (/not to wake up|without me/i.test(M.answerOf(c, 'safe').t)) assert.ok(c.risk, c.id + ' is asked further');
});
test('some weeks later: every condition comes back twice, a poor plan comes back as one, and it is graded the same again', () => {
  assert.deepEqual(Object.keys(D.C).flatMap(M.Back.wrong), []); const back = (c, o) => { const run = comes(c, o), g = M.Back.grade(run); assert.equal(g.stars, 3, c.id + o.b + JSON.stringify(g.parts)); assert.equal(g.score, 100); assert.deepEqual(M.Back.grade(M.Back.replay(c, o, copy(run.log))), g); for (const q of Object.keys(M.Back.TOPIC)) assert.doesNotMatch(M.Back.answer(run, q), /^[a-z]|\{|undefined|\?[a-z]/, c.id + q); return run; };
  for (const c of [...M.CASES, ...M.CONDS.map(k => M.makeAs(k, 41))]){ back(c, { b: 2, p: 1, i: 0 }); back(c, { b: 3, p: 1, i: 0 }); c.next.of.forEach((x, i) => { if (x.ok < 1){ const run = back(c, { b: 2, p: x.ok, i }); assert.ok(M.Back.answer(run, 'done').includes(x.t), c.id); } }); }
  const c = M.BY.wilma, run = M.Back.start(c, { b: 2, p: 1 }); for (const m of [['ask', 'constructor'], ['how', 'better'], ['why', 0], ['now', 0], ['plan', [0]], ['ask'], null, ['ask', ['safe']]]) assert.equal(M.Back.move(run, m), false); for (const q of ['done', 'safe']) M.Back.move(run, ['ask', q]); assert.match(M.Back.answer(run, 'safe'), /page/); assert.ok(!M.Back.move(run, ['ask', 'done'])); assert.ok(!M.Back.move(run, ['how', 'constructor']));
});
test('the server: a solved patient has two more appointments, inside the same daily hearts, and nobody else has one', () => {
  const p = player(zoo()), s = p.s, c = M.BY.pim; p.no({ do: 'start', c: 'pim', back: true }); p.visit('pim'); assert.equal(s.mind.folk.pim.v, 2);
  for (const b of [2, 3]){ const v = p.ok({ do: 'start', c: 'pim', back: true }).visit; assert.equal(v.b, b); const log = comes(c, v).log; p.no({ do: 'end', n: v.n, log: log.slice(0, 3) }); p.no({ do: 'keep', n: v.n, log: [['ask', 'low', 'k']] }); p.ok({ do: 'keep', n: v.n, log: log.slice(0, 2) }); assert.ok(Z.valid(copy(s))); Z.upgrade(s); assert.equal(s.mind.open.log.length, 2); assert.equal(p.ok({ do: 'end', n: v.n, log }).grade.hearts, 20); } assert.equal(s.mind.folk.pim, undefined); p.no({ do: 'start', c: 'pim', back: true });
  assert.equal(p.visit('pim').hearts, 20); const v = p.ok({ do: 'start', c: 'pim', back: true }).visit; assert.equal(p.ok({ do: 'end', n: v.n, log: comes(c, v).log }).grade.hearts, 0, 'the fifth of the day');
  const id = M.deal(1, s.mind, 7), g = p.visit(id); assert.equal(g.stars, 3); assert.equal(s.mind.cards[id], undefined); assert.equal(s.mind.fresh[M.condOf(id)].ok, 1); assert.ok(s.mind.folk[id]); p.no({ do: 'start', c: 'g5n3' }); p.no({ do: 'start', c: 'g9n3' }); for (let i = 0; i < 20; i++) p.visit(M.deal(1, s.mind, i * 991)); assert.ok(Object.keys(s.mind.folk).length <= 12); assert.ok(JSON.stringify(s.mind).length < 6000, 'small: ' + JSON.stringify(s.mind).length);
});
test('a visit from the first version, still open, ends by the rules it began with', () => {
  for (const c of M.CASES){ const run = perfect(c.id, 1, false); assert.deepEqual([Object.keys(run.w), run.risk], [[], []]); const s = zoo(); s.mind = { cards: { fenwick: { n: 1, ok: 1, best: 90, st: 3, b: 1, due: T0, at: T0 } }, day: { d: 0, paid: 0 }, open: { n: 7, c: c.id, pet: 0, log: copy(run.log.slice(0, 9)), at: T0 }, all: false, n: 7, night: 4 }; Z.upgrade(s); assert.equal(s.mind.open.log.length, 9); assert.equal(s.mind.cards.fenwick.st, 3); const r = Z.act(s, { type: 'mind', do: 'end', n: 7, log: copy(run.log) }, T0); assert.ok(r.ok, c.id + r.error); assert.ok(r.grade.stars >= 2, c.id + ' ' + r.grade.score); assert.deepEqual(s.mind.folk, {}); }
  const s = zoo(); s.mind = { cards: {}, open: { c: 'g3n5', log: 5 }, folk: { gone: {}, pim: { v: 2, p: 1, i: 0, at: 1 } }, fresh: [] }; Z.upgrade(s); assert.equal(s.mind.open, null); assert.deepEqual(Object.keys(s.mind.folk), ['pim']); assert.deepEqual(s.mind.fresh, {});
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
// plays what M.best says by touch alone
async function touch(p, c){
  for (let i = 0; p.U.page() === 'room'; i++){
    assert.ok(i < 170, c.id); const [w, a, b, d] = p.U.aid(true); p.frame(1000 + i * 100); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/, c.id); const nav = t => p.tap(e => e.dataset.tab === t);
    if (w === 'ask'){ await nav('ask'); await p.tap(e => e.dataset.way === b); p.U.group(M.Q[a].g); await p.tap(e => e.dataset.q === a); }
    else if (w === 'say' || w === 'more') await p.tap(e => e.dataset.say === (w === 'more' ? 'more' : a)); else if (w === 'see'){ await nav('look'); await p.tap(e => e.dataset.part === Object.keys(M.MSE).indexOf(a)); await p.tap(e => e.dataset.see === a + ':' + b); }
    else if (w === 'test'){ await nav('test'); for (const k of a) await p.tap(e => e.dataset.test === k); await p.tap(e => e.textContent.startsWith('Order ') && e.has('primary')); assert.ok(p.root().querySelector('.mind-slip')); }
    else { await nav('notes'); assert.ok(p.text().includes('So far')); await nav('board'); await p.tap(e => e.dataset.cond === c.dx); if (w === 'pin'){ await p.tap(e => e.dataset.slot === b); await p.tap(e => e.dataset.note === d); } else { await p.tap(e => e.dataset.dx === c.dx); await p.tap('Yes, I am sure'); } }
  }
  await after(p);
}
async function after(p){ for (let i = 0; p.U.page() === 'last'; i++){ assert.ok(i < 14); assert.doesNotMatch(p.text(), /undefined|NaN|\[object|\{n\}/); const m = p.U.aid(); if (Array.isArray(m[2]) || m[0] === 'plan') for (const k of m[0] === 'plan' ? m[1] : m[2]) await p.tap(e => e.dataset.part === k); if (Array.isArray(m[2])) await p.tap('This is our plan'); else if (m[0] === 'plan') await p.tap('Write the card'); else await p.tap(e => e.has('mind-way') && (typeof m[2] === 'string' ? e.dataset.id === m[2] : e.dataset.i === m[m.length - 1])); await p.tap(e => e.tag === 'button' && e.textContent.trim() === 'Go on'); } }
test('on the page: the list, a letter, the whole interview by touch, two visits later on, the card, and every shelf entry', async () => {
  const s = zoo(); s.mind.all = true;
  for (const c of M.CASES){
    const p = screen(s); p.U.open(); assert.match(p.text(), /somebody would like to talk/); assert.match(p.text(), /not a way to diagnose real people/); await p.tap(e => e.dataset.c === c.id); assert.ok(p.text().includes(c.door)); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/); await p.tap('Come in'); assert.equal(p.U.page(), 'room'); p.frame(100); p.frame(300);
    await touch(p, c);
    assert.equal(p.U.page(), 'end', c.id); const t = p.text(); assert.ok(!t.includes(c.later) && t.includes(c.point) && t.includes(D.C[c.dx].care)); assert.match(t, /\u2605\u2605\u2605/); assert.match(t, /hearts/); assert.doesNotMatch(t, /undefined|NaN|\[object/); assert.deepEqual(p.toasts, []); assert.equal(s.mind.cards[c.id].st, 3); for (const w of ['Some weeks pass', 'More weeks pass']){ await p.tap(w); assert.equal(p.U.page(), 'back'); p.frame(9e5); while (p.U.run().phase === 'talk'){ const m = p.U.aid(); assert.doesNotMatch(p.text(), /undefined|NaN|\[object|\{\w+\}/, c.id); await p.tap(e => (m[0] === 'ask' ? e.dataset.topic === m[1] : e.dataset.how === m[1])); } await after(p); assert.equal(p.U.page(), 'end', c.id); assert.match(p.text(), /\u2605\u2605\u2605/); } assert.ok(p.text().includes(c.later)); assert.equal(s.mind.folk[c.id], undefined); p.key('Escape'); assert.equal(p.U.page(), 'list'); assert.ok(p.key('Escape')); assert.equal(p.U.active(), false); assert.equal(p.tunes.at(-1), 'place');
  }
  const p = screen(s); p.U.shelf(); for (const id of Object.keys(D.C)){ p.U.entry(id); assert.doesNotMatch(p.text(), /undefined|NaN|\[object/, id); assert.ok(p.text().includes(D.C[id].n)); }
});
test('on the page: a wrong pin bounces at first, a wrong name brings Dr. Slowe, a visit left goes on later, and the night desk', async () => {
  const s = zoo(); s.mind.all = true; const p = screen(s), c = M.BY.fenwick; await p.U.visit('fenwick'); await p.tap(e => e.dataset.way === 'k'); await p.tap(e => e.dataset.q === 'story'); p.U.tab('board'); p.U.cond('gad'); const time = D.C.gad.slots.find(x => x.k === 'time').id; await p.tap(e => e.dataset.slot === time); await p.tap(e => e.dataset.note === 'ask:story'); assert.equal(p.toasts.length, 1); assert.equal(p.U.run().slips, 1); assert.ok(!(p.U.run().pins.gad || {})[time]);
  p.U.cond(c.dxs[0]); await p.tap(e => e.dataset.dx === c.dxs[0]); await p.tap('Not yet'); await p.tap(e => e.dataset.dx === c.dxs[0]); await p.tap('Yes, I am sure'); assert.equal(p.U.page(), 'second'); assert.ok(p.text().includes(c.back)); await p.tap('Back to'); assert.equal(p.U.page(), 'room'); const n = p.U.run().log.length; p.key('Escape'); assert.equal(p.U.page(), 'list'); await null; assert.equal(s.mind.open.log.length, n); await p.tap('Your visit is still open'); assert.equal(p.U.run().log.length, n); p.U.close(); assert.equal(p.U.active(), false);
  // somebody new, a return visit left in the middle and opened again
  p.U.open(); await p.tap(e => e.dataset.fresh === 2); const x = p.U.page(); assert.equal(x, 'door'); await p.tap('Come in'); const y = p.U.run().c; assert.ok(y.made); await touch(p, y); await p.tap('Some weeks pass'); await p.tap(e => e.dataset.topic === 'done'); p.key('Escape'); await null; assert.equal(p.U.page(), 'list'); await p.tap('Your visit is still open'); assert.equal(p.U.page(), 'back'); assert.equal(p.U.run().n, 1); p.U.close();
  p.U.night(); for (let i = 0; i < 10; i++){ await p.tap(e => e.has('mind-way')); await p.tap(i < 9 ? 'Next letter' : 'Morning'); } assert.match(p.text(), /of 10/); p.visit(true); p.U.close(); p.U.open(); assert.equal(p.U.active(), false, 'not in somebody else\u2019s zoo');
  // one of her own animals plays the part: it is an actor, and nothing about it changes
  p.visit(false); const a = Object.assign(s.animals[0], { name: 'Biscuit', stage: 2 }); const look = JSON.stringify([a.food, a.joy, a.health, a.sick]); await p.U.visit('pim', a.id); assert.ok(p.text().includes(a.name + ' as Pim')); assert.equal(JSON.stringify([a.food, a.joy, a.health, a.sick]), look);
});
