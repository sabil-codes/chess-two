// Dr. Hanan's office (zoo/doc*.js): every case is whole, checked twice and can be solved; the same list of moves gives the same visit; the
// marks reward good medicine; the server decides hearts, cures and what comes back; nobody is lost; and the stethoscope keeps the sound rule.
const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../zoo/sim.js');
const D = require('../zoo/doc-all.js');
const Snd = require('../zoo/doc-sound.js');
const T0 = Date.parse('2026-12-27T15:00:00Z'), WHO = { name: 'Pip', kind: 'otter' };
const first = k => k.split('|')[0], keys = (c, w) => c.key.map(first).filter(k => k.startsWith(w + ':')).map(k => k.slice(w.length + 1)), best = q => q.of.findIndex(o => o.ok === 1);

// a careful doctor: looks, does what cannot wait, asks, examines, sends the tests together, thinks of what must not be missed, reads every picture
function careful(c, seed){
  const run = D.start(c.id, seed, WHO), log = [], go = m => { assert.ok(D.move(run, m), c.id + ' refuses ' + JSON.stringify(m)); log.push(m); };
  go(['tri', c.triage]); if (D.BANK[D.KIND[c.kind].bank].exam.look) go(['exam', 'look']); for (const g of (c.now || {}).good || []) go(['now', first(g)]);
  for (const w of ['ask', 'exam']) for (const k of keys(c, w)) if (!run.got.includes(w + ':' + k)) go([w, k]); const t = keys(c, 'test'); if (t.length) go(['test', t]);
  go(['ddx', [...new Set([c.dx, ...(c.miss || []), ...c.dxs.map(d => d.id)])].slice(0, 6)]); for (const k of run.got.slice()){ const f = D.see(run, k); if (f.pic || f.snd) go(['read', k, f.snd || f.pic]); }
  return { run, log, go, end(){ go(['dx', c.dx]); if (c.sev) go(['sev', best(c.sev)]); go(['next', best(c.next)]); if (run.phase === 'follow') go(['follow', best(c.follow)]); return D.grade(run); } };
}
const BODY = D.CASES.filter(c => c.kind === 'body');

test('every case is whole: findings from the bank, sources, a reason for every option, no dose and no loose ends', () => {
  assert.ok(BODY.length >= 45); assert.deepEqual(D.CASES.flatMap(D.wrong), []);
  for (const c of BODY){ assert.ok(c.checked && c.checked.by >= 2, c.id + ' was read by a second pair of eyes'); assert.ok(c.src.length >= 2, c.id); assert.equal(new Set(c.dxs.map(d => d.id)).size, c.dxs.length, c.id); }
  for (let l = 1; l <= 5; l++) assert.ok(BODY.filter(c => c.level === l).length >= 4, 'level ' + l); assert.ok(new Set(BODY.map(c => c.sys)).size >= 9, 'all over the body');
  for (const c of BODY) assert.ok(D.shelf(c).length >= 8 && D.shelf(c).includes(c.dx), c.id + ': a shelf that gives nothing away');
});

test('every case can be solved: good medicine earns full marks at every seed, and is never too late', () => {
  for (const c of BODY) for (let s = 0; s < 14; s++){ const q = careful(c, s), g = q.end(); assert.ok(g.score >= 95, `${c.id} ${s}: ${g.score} ${JSON.stringify(g.parts.filter(p => p.got < p.of))}`); assert.equal(g.stars, 3); assert.equal(q.run.late, false, c.id + ' got worse although all was done'); }
});

test('a guess is worth less than an examination, and two wrong ones end the visit', () => {
  for (const c of BODY){
    const a = D.start(c.id, 3, WHO); for (const m of [['tri', c.triage], ['dx', c.dx], ...(c.sev ? [['sev', best(c.sev)]] : []), ['next', best(c.next)]]) assert.ok(D.move(a, m)); assert.ok(D.grade(a).score < 80, c.id + ': ' + D.grade(a).score);
    const b = D.start(c.id, 4, WHO); D.move(b, ['tri', 3]); assert.ok(D.move(b, ['dx', c.dxs[0].id])); assert.equal(b.phase, 'room', 'one more try'); assert.equal(D.move(b, ['dx', c.dxs[0].id]), false, 'not the same one again'); D.move(b, ['dx', c.dxs[1].id]); assert.equal(b.phase, 'done'); const g = D.grade(b); assert.equal(g.stars, 0); assert.equal(g.ok, false); assert.ok(g.score < 45, c.id + ' ' + g.score);
  }
});

test('waiting costs: a case with a clock gets worse, and holding it off works', () => {
  const timed = BODY.filter(c => c.late); assert.ok(timed.length >= 15);
  for (const c of timed){ const r = D.start(c.id, 1, WHO), was = JSON.stringify(r.v); D.move(r, ['tri', 3]); const B = D.BANK.body; for (const k of Object.keys(B.test)) if (!r.late) D.move(r, ['test', [k]]); assert.ok(r.late, c.id); if (c.late.v) assert.notEqual(JSON.stringify(r.v), was, c.id); assert.ok(D.fill(r, c.late.say).length > 10); }
});

test('what nobody wrote down is healthy, and the numbers of one visit fit each other', () => {
  for (const c of BODY) for (let s = 0; s < 12; s++){
    const r = D.start(c.id, s, WHO); for (const k of Object.keys(D.BANK.body.test)){ const f = D.see(r, 'test:' + k); for (const q of f.rows){ assert.ok(Number.isFinite(q.v), c.id + ' ' + k + ' ' + q.k); if (!(c.test || {})[k] && k !== 'osm') assert.equal(q.f, '', `${c.id} ${s}: ${q.n} ${q.v}`); } assert.ok(!/undefined|\{/.test(f.text), c.id + ' ' + f.text); }
    const g = {}; for (const q of D.see(r, 'test:gas').rows) g[q.k] = q.v; assert.ok(Math.abs(g.ph - (6.1 + Math.log10(g.ghco3 / (0.0307 * g.pco2)))) < 0.06, `${c.id} ${s}: the blood gas does not fit: ${JSON.stringify(g)}`);
    const b = {}; for (const q of D.see(r, 'test:bmp').rows) b[q.k] = q.v; const gap = b.na - b.cl - b.hco3; assert.ok(gap >= 3 && gap <= (['dka'].includes(c.id) ? 40 : 20), `${c.id} ${s}: anion gap ${gap}`);
    const l = {}; for (const q of D.see(r, 'test:lft').rows) l[q.k] = q.v; assert.ok(l.dbili <= l.bili, c.id + ' direct above total bilirubin');
    for (const w of ['ask', 'exam']) for (const k of Object.keys(D.BANK.body[w])){ const t = D.see(r, w + ':' + k).text; assert.ok(t && !/undefined|\{/.test(t), c.id + ' ' + k); }
  }
});

test('the same moves give the same visit, and junk changes nothing', () => {
  for (const c of BODY.slice(0, 12)){ const q = careful(c, 'x' + c.id), g = q.end(), again = D.replay(c.id, 'x' + c.id, WHO, q.log); assert.deepEqual(D.grade(again), g); }
  const r = D.start('stemi', 1, WHO), J = [undefined, null, 5, 'ask', [], ['ask'], ['ask', 'constructor'], ['ask', {}], ['test', 'ecg'], ['test', []], ['test', ['ecg', 'ecg']], ['test', ['__proto__']], ['dx', 'toString'], ['ddx', ['constructor']], ['read', 'test:ecg', 'ecg-ok'], ['now', 'hasOwnProperty'], ['sev', 0], ['next', 0], ['tri', '1'], ['tri', NaN], ['x', 1, 2]], was = JSON.stringify([r.phase, r.got, r.t, r.now]);
  for (const m of J) assert.equal(D.move(r, m), false, JSON.stringify(m)); assert.equal(JSON.stringify([r.phase, r.got, r.t, r.now]), was); assert.equal(D.replay('stemi', 1, WHO, 'no'), null); assert.equal(D.replay('constructor', 1, WHO, []), null); assert.equal(D.replay('stemi', 1, WHO, Array(999).fill(['ask', 'onset'])), null);
});

test('pictures and sounds: four choices with the right one among them; a sound is soft, low and never clips', () => {
  for (const c of BODY){ const r = D.start(c.id, 2, WHO); for (const w of ['exam', 'test']) for (const k of Object.keys(D.BANK.body[w])){ const f = D.see(r, w + ':' + k); if (!(f.pic || f.snd)) continue; const l = D.choices(r, w + ':' + k); assert.ok(l.includes(f.snd || f.pic) && l.length >= 3, c.id + ' ' + k); assert.equal(new Set(l.map(i => D.PICS[i].n)).size, l.length); } }
  for (const id of Object.keys(D.PICS).filter(i => /^(heart|lung)-/.test(i))) for (const hr of id.startsWith('heart') ? [72, 130] : [72]){
    const d = Snd.make(id, hr); let top = 0, low = 0, all = 0; for (const v of d){ assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.1 && top < 0.7, id + ' ' + top); assert.ok(d.length < Snd.RATE * 12, id);
    let a = 0, b = 0; const k = 1 - Math.exp(-2 * Math.PI * 1100 / Snd.RATE); for (const v of d){ a += k * (v - a); b += k * (a - b); low += b * b; const h = v - a; all += h * h; } assert.ok(all < low * 0.6, id + ': too much above 1 kHz, ' + (all / low).toFixed(2));
  }
});

// ---------- in the zoo ----------
const zoo = () => { const s = Z.newState(T0, 'H'); Z.tick(s, T0); return s; }, act = (s, a, t = T0 + 1000) => Z.act(s, Object.assign({ type: 'doc' }, a), t);
function visit(s, o, t, wrong){ const r = act(s, Object.assign({ do: 'start' }, o), t); assert.ok(r.ok, r.error); const v = s.doc.open, c = D.BY[v.c]; let log; if (wrong) log = [['tri', 1], ['dx', c.dxs[0].id], ['dx', c.dxs[1].id]]; else { const q = careful(c, v.seed); q.end(); log = q.log; } return { c, v, end: act(s, { do: 'end', n: v.n, log }, t + 1000) }; }

test('a sick animal: the office makes it well, a wrong answer leaves it as it was, and the medicine still works', () => {
  const s = zoo(), x = s.animals.find(a => a.sick); assert.ok(x); const well = s.animals.find(a => !a.sick); assert.equal(act(s, { do: 'start', pet: well.id }).ok, false);
  const was = [x.health, x.food, x.joy], bad = visit(s, { pet: x.id }, T0 + 2000, true); assert.ok(bad.end.ok); assert.equal(bad.end.cured, false); assert.equal(x.sick, true); assert.ok(x.alive && x.health >= was[0] - 1, 'nothing is taken from it');
  const good = visit(s, { pet: x.id }, T0 + 5000); assert.ok(good.end.cured); assert.equal(x.sick, false); assert.ok(x.health > was[0]); assert.ok(!(good.c.who.sex && good.c.who.sex !== 'any'), 'only a case that fits any animal');
  x.sick = true; assert.ok(Z.act(s, { type: 'medicine', id: x.id }, T0 + 9000).ok); assert.equal(x.sick, false);
});
test('hearts for four visits a day, only for a visit that was played to its end', () => {
  const s = zoo(); let h = s.hearts; act(s, { do: 'start' }); assert.equal(act(s, { do: 'end', n: s.doc.open.n, log: [] }).ok, false); assert.equal(act(s, { do: 'end', n: 99, log: [] }).ok, false); assert.equal(s.hearts, h);
  for (let i = 0; i < 6; i++){ const r = visit(s, {}, T0 + 60000 * (i + 1)); assert.ok(r.end.ok); assert.equal(r.end.grade.hearts, i < 4 ? 20 : 0); assert.equal(act(s, { do: 'end', n: r.v.n, log: [] }).ok, false, 'not twice'); } assert.ok(s.hearts - h <= 80);
  assert.equal(visit(s, {}, T0 + Z.DAY).end.grade.hearts, 20, 'and again tomorrow');
});
test('levels open one after another, a missed case comes back the next day, a known one later', () => {
  const s = zoo(); assert.equal(act(s, { do: 'start', level: 2 }).ok, false); assert.equal(act(s, { do: 'start', c: 'endocarditis' }).ok, false); let t = T0; const seen = new Set(); for (let i = 0; i < 3; i++){ const r = visit(s, {}, t += 60000); assert.equal(r.c.level, 1); seen.add(r.c.id); } assert.equal(seen.size, 3); assert.equal(D.levelOf(s.doc, 'body'), 2); assert.ok(act(s, { do: 'start', level: 2 }, t += 1000).ok);
  const m = visit(s, { level: 2 }, t += 60000, true); assert.ok(s.doc.cards[m.c.id].due - t < Z.DAY); assert.ok(!s.doc.cards[m.c.id].ok); const k = [...seen][0]; assert.ok(s.doc.cards[k].due > t + Z.DAY / 2); for (let i = 0; i < 3; i++) visit(s, { level: 1 }, t += 60000);
  t += Z.DAY; assert.ok(D.dueList(s.doc, t, 'body').some(c => c.id === m.c.id)); let back = false; for (let i = 0; i < 6 && !back; i++) back = visit(s, {}, t += 60000).c.id === m.c.id; assert.ok(back, 'it is called in again before anything new');
  assert.ok(act(s, { do: 'all', on: true }, t).ok); assert.ok(act(s, { do: 'start', c: 'endocarditis' }, t).ok);
});
test('notes are kept in the middle of a visit; old saves get an office; junk is refused', () => {
  const s = zoo(); act(s, { do: 'start' }); const v = s.doc.open; assert.ok(act(s, { do: 'keep', n: v.n, log: [['tri', 1], ['ask', 'onset']] }).ok); assert.equal(s.doc.open.log.length, 2); assert.equal(act(s, { do: 'keep', n: v.n, log: [['ask', 'onset']] }).ok, false); assert.equal(s.doc.open.log.length, 2);
  const o = zoo(); delete o.doc; Z.upgrade(o); assert.ok(o.doc.cards); o.doc.open = { c: 'gone' }; Z.upgrade(o); assert.equal(o.doc.open, null); assert.equal(Z.SAVE_FIELDS.doc, 'own');
  const J = [undefined, null, NaN, -1, 0, 1, '', 'constructor', '__proto__', [], {}, [[]], true, 'mix', 'body', 'a'.repeat(3000)]; for (const d of ['start', 'keep', 'end', 'all', 'drill', 'leave', 'constructor', undefined]) for (const f of ['pet', 'c', 'level', 'kind', 'sys', 'n', 'log', 'on', 'g', 'run']) for (const j of J){ const r = act(s, { do: d, [f]: j, n: f === 'n' ? j : (s.doc.open || {}).n }); assert.equal(typeof r.ok, 'boolean'); if (!r.ok) assert.equal(typeof r.error, 'string'); }
  assert.ok(Number.isInteger(s.hearts)); assert.ok(JSON.stringify(s.doc).length < 20000); assert.ok(act(s, { do: 'drill', g: 'ecg', run: 7 }).ok); assert.equal(s.doc.drill.ecg, 7);
});
