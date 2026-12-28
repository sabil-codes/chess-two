// Dr. Hanan's office (zoo/doc*.js): every case is whole, checked twice and can be solved; the same list of moves gives the same visit; the
// marks reward good medicine; the server decides hearts, cures and what comes back; nobody is lost; and the stethoscope keeps the sound rule.
const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../zoo/sim.js');
const D = require('../zoo/doc-all.js');
const Snd = require('../zoo/doc-sound.js');
const fs = require('node:fs'), path = require('node:path');
const T0 = Date.parse('2026-12-27T15:00:00Z'), WHO = { name: 'Pip', kind: 'otter', sp: 'otter' };
const first = k => k.split('|')[0], keys = (c, w) => [...new Set(c.key.map(first).filter(k => k.startsWith(w + ':')).map(k => k.slice(w.length + 1)))], best = q => q.of.findIndex(o => o.ok === 1);

// a careful doctor: looks, does what cannot wait, sends the tests, asks and examines while they are on their way, waits, thinks of what must not be missed, reads every picture
function careful(id, seed, way, who = WHO){
  const run = D.start(id, seed, who, 2, way), c = run.c, log = [], go = m => { assert.ok(D.move(run, m), `${id} ${c.way} refuses ${JSON.stringify(m)}`); log.push(m); };
  go(['tri', c.triage]); if (D.BANK[D.KIND[c.kind].bank].exam.look) go(['exam', 'look']); for (const g of (c.now || {}).good || []) go(['now', first(g)]);
  const t = keys(c, 'test'); if (t.length) go(['test', t]); const a = keys(c, 'ask'); if (a.length) go(['asks', a.slice(0, 12)]); for (const k of keys(c, 'exam')) if (!run.got.includes('exam:' + k)) go(['exam', k]); while (run.out.length) go(['wait', 0]);
  go(['ddx', [...new Set([c.dx, ...(c.miss || []), ...c.dxs.map(d => d.id)])].slice(0, 6)]); for (const k of run.got.slice()){ const f = D.see(run, k); if (f.pic || f.snd) go(['read', k, f.snd || f.pic]); }
  return { run, c, log, go, end(){ go(['dx', c.dx]); if (c.sev) go(['sev', best(c.sev)]); go(['next', best(c.next)]); if (run.phase === 'follow') go(['follow', best(c.follow)]); return D.grade(run); } };
}
const BODY = D.CASES.filter(c => c.kind === 'body'), EVERY = BODY.flatMap(c => D.ways(c).map(w => [c, w])), name = (c, w) => `${c.id} ${w[0] < 0 ? 'base' : c.vary[w[0]].id}/${w[1] < 0 ? '-' : c.mix[w[1]].id}`;
const wrongOnes = c => c.dxs.map(d => d.id).filter(d => !(c.also || []).includes(d) && !(c.near || {})[d]);

test('every case is whole, in every patient it can be: findings, sources, a reason for every option, no dose and no loose ends', () => {
  assert.ok(BODY.length >= 57); assert.ok(EVERY.length >= 500, 'patients: ' + EVERY.length); assert.deepEqual(D.CASES.flatMap(D.wrong), []);
  for (const c of BODY){ assert.ok(c.checked && c.checked.by >= 4, c.id + ' was read by a second pair of eyes, twice'); assert.ok(c.src.length >= 2, c.id); assert.equal(new Set(c.dxs.map(d => d.id)).size, c.dxs.length, c.id); assert.ok((c.vary || []).length >= 1 && (c.mix || []).length >= 1, c.id + ': patients differ'); }
  for (let l = 1; l <= 5; l++) assert.ok(BODY.filter(c => c.level === l).length >= 5, 'level ' + l); assert.ok(new Set(BODY.map(c => c.sys)).size >= 9, 'all over the body');
  for (const c of BODY) assert.ok(D.shelf(c).length >= 8 && D.shelf(c).includes(c.dx), c.id + ': a shelf that gives nothing away');
});

test('every patient can be solved: good medicine earns full marks, nobody gets worse, and the findings really lead to the answer', () => {
  for (const [c, w] of EVERY) for (const s of [1, 2]){ const q = careful(c.id, 'g' + s, w), o = D.odds(q.run), i = o.share.indexOf(Math.max(...o.share)); assert.equal(o.dx[i], q.c.dx, name(c, w) + ': the findings point to ' + o.dx[i]); assert.ok(o.share[0] >= 0.5, name(c, w) + ' ' + o.share[0]); const g = q.end(); assert.ok(g.score >= 90, `${name(c, w)}: ${g.score} ${JSON.stringify(g.parts.filter(p => p.got < p.of))}`); assert.equal(g.stars, 3); assert.equal(q.run.late, false, name(c, w) + ' got worse although all was done'); assert.equal(D.state(q.run), 'well'); }
});

test('a guess is worth less than an examination, and two wrong ones end the visit', () => {
  for (const c0 of BODY){ const w = [-1, -1], c = c0, bad = wrongOnes(c);
    const a = D.start(c.id, 3, WHO, 2, w); for (const m of [['tri', c.triage], ['dx', c.dx], ...(c.sev ? [['sev', best(c.sev)]] : []), ['next', best(c.next)], ...(c.follow ? [['follow', best(c.follow)]] : [])]) assert.ok(D.move(a, m), c.id + ' ' + m); assert.ok(D.grade(a).score < 80, c.id + ': ' + D.grade(a).score);
    const b = D.start(c.id, 4, WHO, 2, w); D.move(b, ['tri', 3]); assert.ok(D.move(b, ['dx', bad[0]])); assert.equal(b.phase, 'room', 'one more try'); assert.equal(D.move(b, ['dx', bad[0]]), false, 'not the same one again'); D.move(b, ['dx', bad[1]]); assert.equal(b.phase, 'done'); const g = D.grade(b); assert.equal(g.stars, 0); assert.equal(g.ok, false); assert.ok(g.score < 45, c.id + ' ' + g.score);
  }
});

test('half of the truth is said to be half, costs no try, and happens once', () => {
  let n = 0; for (const [c, w] of EVERY.filter(([, w]) => w[1] < 0)){ const q = D.resolve(c, ...w); for (const d of Object.keys(q.near || {})){ n++; assert.ok(!(q.also || []).includes(d)); const r = D.start(c.id, 5, WHO, 2, w); D.move(r, ['tri', 1]); assert.ok(D.move(r, ['dx', d])); assert.equal(r.near, d); assert.equal(r.phase, 'room'); assert.equal(r.dx.length, 0); assert.ok(D.move(r, ['dx', q.dx])); assert.ok(r.ok); } for (const d of q.also || []){ const r = D.start(c.id, 5, WHO, 2, w); D.move(r, ['tri', 1]); assert.ok(D.move(r, ['dx', d])); assert.ok(r.ok, name(c, w) + ' takes ' + d); } } assert.ok(n >= 25, 'near: ' + n);
});

test('the patient lives while she works: untreated it gets worse with a warning first, the right acts hold it, and the numbers come back', () => {
  let n = 0; const far = (a, b) => ['hr', 'sys', 'rr', 'sat', 't'].reduce((x, k) => x + Math.abs(a[k] - b[k]) / { hr: 20, sys: 20, rr: 6, sat: 4, t: 1 }[k], 0), OK = { hr: 78, sys: 118, rr: 15, sat: 98, t: 36.8 };
  for (const [c, w] of EVERY.filter(([, w]) => w[1] < 0)){ const q = D.resolve(c, ...w); if (!q.late) continue; n++;
    const r = D.start(c.id, 1, WHO, 2, w); D.move(r, ['tri', 3]); const seen = [D.state(r)]; for (let i = 0; i < 200 && !r.late; i++){ assert.ok(D.move(r, ['wait', 5])); if (seen[seen.length - 1] !== D.state(r)) seen.push(D.state(r)); } assert.ok(r.late, name(c, w)); assert.deepEqual(seen, ['ill', 'worse', 'grave'], name(c, w)); assert.ok(r.ev.findIndex(e => e.k === 'warn') < r.ev.findIndex(e => e.k === 'worse')); assert.ok(D.fill(r, q.late.say).length > 10);
    const own = Object.assign({}, OK, q.well); const l = q.late.stop || (q.now || {}).good || []; if (!l.length) continue; const h = D.start(c.id, 1, WHO, 2, w); D.move(h, ['tri', 1]); for (let m = Math.floor(q.late.at * 0.7); m > 0; m -= 100) D.move(h, ['wait', Math.min(100, m)]); const low = h.w; for (const g of l) assert.ok(D.move(h, ['now', first(g)])); D.move(h, ['wait', 90]); assert.ok(h.w < low && !h.late, name(c, w) + ' is held'); assert.ok(far(h.v, own) <= far(r.v, own) + 0.6, `${name(c, w)}: ${JSON.stringify(h.v)} against ${JSON.stringify(r.v)}`);
  } assert.ok(n >= 40, 'with a clock: ' + n);
  for (const [c, w] of EVERY.filter((_, i) => i % 5 === 0)) for (const s of [1, 2, 3]){ const r = D.start(c.id, 'v' + s, WHO, 2, w); D.move(r, ['tri', 2]); for (let i = 0; i < 30; i++){ const v = r.v; assert.ok(v.sys > v.dia + 10 && v.sys >= 40 && v.sys <= 260 && v.hr >= 20 && v.hr <= 260 && v.sat >= 55 && v.sat <= 100 && v.rr >= 4 && v.rr <= 80 && v.t > 30 && v.t < 43, name(c, w) + JSON.stringify(v)); if (!D.move(r, ['wait', 11])) break; } }
});

test('results take their time, show the hour they were taken in, and come back before the questions', () => {
  const r = D.start('stemi', 1, WHO, 2, [-1, -1]); D.move(r, ['tri', 1]); assert.ok(D.move(r, ['test', ['ecg', 'trop']])); assert.equal(r.got.includes('test:ecg'), false); assert.equal(r.out.length, 2); assert.equal(D.move(r, ['test', ['ecg']]), false, 'already on its way'); assert.ok(D.move(r, ['wait', 0])); assert.ok(r.got.includes('test:ecg') && !r.got.includes('test:trop')); assert.ok(D.move(r, ['dx', 'stemi'])); assert.ok(r.got.includes('test:trop')); assert.equal(r.out.length, 0);
  const k = D.start('stemi', 2, WHO, 2, [-1, -1]); D.move(k, ['tri', 1]); D.move(k, ['ask', 'bad']); assert.equal(D.move(k, ['ask', 'bad']), false, 'not in the same breath'); D.move(k, ['wait', 6]); assert.ok(D.move(k, ['ask', 'bad']), 'but later, since it may have changed'); assert.equal(D.times(k, 'ask:bad').length, 2);
  const s = D.start('stroke', 1, WHO, 2, [-1, -1]); D.move(s, ['tri', 1]); D.move(s, ['now', 'stroke']); D.move(s, ['test', ['cth']]); assert.ok(s.out[0].due - s.t <= 10, 'the scanner is free once the team is called');
});

test('a poor plan shows, and she may think again once; following up belongs to it', () => {
  for (const c of BODY){ const q = careful(c.id, 7, [-1, -1]); q.go(['dx', c.dx]); if (c.sev) q.go(['sev', best(c.sev)]); const bad = c.next.of.map((o, i) => [o.ok || 0, i]).filter(x => x[0] < 0.5).map(x => x[1]); q.go(['next', bad[0]]); assert.equal(q.run.phase, 'next', c.id); assert.equal(D.move(q.run, ['next', bad[0]]), false); q.go(['next', best(c.next)]); assert.equal(q.run.phase, 'follow', c.id); q.go(['follow', best(c.follow)]); const g = D.grade(q.run); assert.ok(g.score < 100 && g.score >= 80, c.id + ' ' + g.score); }
  let l = 0, n = 0; for (const [c, w] of EVERY.filter(([, w]) => w[1] < 0)) for (const k of ['sev', 'next', 'follow']){ const o = D.resolve(c, ...w)[k]; if (!o) continue; n++; if (o.of[best(o)].t.length === Math.max(...o.of.map(x => x.t.length))) l++; } assert.ok(l / n < 0.34, `the longest answer is not the right one: ${l} of ${n}`);
});

test('what nobody wrote down is healthy, and the numbers of one visit fit each other', () => {
  for (const [c, w] of EVERY.filter((_, i) => i % 3 === 0)) for (const s of ['a', 'b']){
    const r = D.start(c.id, s, WHO, 2, w), q = r.c, at = name(c, w); for (const k of Object.keys(D.BANK.body.test)){ const f = D.see(r, 'test:' + k); for (const x of f.rows){ assert.ok(Number.isFinite(x.v), at + ' ' + k + ' ' + x.k); if (!(q.test || {})[k] && k !== 'osm' && k !== 'sugar') assert.equal(x.f, '', `${at}: ${x.n} ${x.v}`); } assert.ok(!/undefined|\{/.test(f.text), at + ' ' + f.text); }
    const g = {}; for (const x of D.see(r, 'test:gas').rows) g[x.k] = x.v; assert.ok(Math.abs(g.ph - (6.1 + Math.log10(g.ghco3 / (0.0307 * g.pco2)))) < 0.07, `${at}: the blood gas does not fit: ${JSON.stringify(g)}`);
    const b = {}; for (const x of D.see(r, 'test:bmp').rows) b[x.k] = x.v; const gap = b.na - b.cl - b.hco3; assert.ok(gap >= 2 && gap <= 42, `${at}: anion gap ${gap}`);
    const l = {}; for (const x of D.see(r, 'test:lft').rows) l[x.k] = x.v; assert.ok(l.dbili <= l.bili, at + ' direct above total bilirubin');
    for (const z of ['ask', 'exam']) for (const k of Object.keys(D.BANK.body[z])){ const t = D.see(r, z + ':' + k).text; assert.ok(t && !/undefined|\{/.test(t), at + ' ' + k); }
  }
  const o = D.start('embolism', 1, WHO, 2, [-1, -1]); D.move(o, ['tri', 1]); D.move(o, ['now', 'oxygen']); D.move(o, ['wait', 10]); D.move(o, ['test', ['gas']]); D.move(o, ['wait', 0]); const p = D.see(o, 'test:gas').rows.find(x => x.k === 'po2').v; assert.ok(p >= 60, 'a gas taken on oxygen fits the monitor: ' + p + ' at ' + o.v.sat);
});

test('the same moves give the same visit, in pieces too, and junk changes nothing', () => {
  for (const [c, w] of EVERY.filter((_, i) => i % 7 === 0)){ const q = careful(c.id, 'x' + c.id, undefined), g = q.end(), again = D.replay(c.id, 'x' + c.id, WHO, q.log, 2); assert.deepEqual(D.grade(again), g); assert.deepEqual(again.v, q.run.v); for (let i = 0; i <= q.log.length; i += 3){ const half = D.replay(c.id, 'x' + c.id, WHO, q.log.slice(0, i), 2); for (const m of q.log.slice(i)) assert.ok(D.move(half, m)); assert.deepEqual(D.grade(half), g, 'a reload in the middle'); } }
  const r = D.start('stemi', 1, WHO, 2), J = [undefined, null, 5, 'ask', [], ['ask'], ['ask', 'constructor'], ['ask', {}], ['asks', []], ['asks', ['onset', 'onset']], ['asks', 'onset'], ['asks', ['__proto__']], ['wait'], ['wait', -1], ['wait', 1e9], ['wait', 0.5], ['wait', 0], ['wait', '5'], ['test', 'ecg'], ['test', []], ['test', ['ecg', 'ecg']], ['test', ['__proto__']], ['dx', 'toString'], ['ddx', ['constructor']], ['read', 'test:ecg', 'ecg-ok'], ['now', 'hasOwnProperty'], ['sev', 0], ['next', 0], ['follow', 0], ['tri', '1'], ['tri', NaN], ['x', 1, 2]], was = JSON.stringify([r.phase, r.got, r.t, r.now, r.v]);
  for (const m of J) assert.equal(D.move(r, m), false, JSON.stringify(m)); assert.equal(JSON.stringify([r.phase, r.got, r.t, r.now, r.v]), was); D.move(r, ['tri', 1]); for (const m of J) assert.equal(D.move(r, m), false, JSON.stringify(m));
  assert.equal(D.replay('stemi', 1, WHO, 'no', 2), null); assert.equal(D.replay('constructor', 1, WHO, [], 2), null); assert.equal(D.replay('stemi', 1, WHO, Array(999).fill(['wait', 1]), 2), null);
});

test('wild play: thousands of visits with moves in any order never break, never run past the day, and always end in marks', () => {
  const B = D.BANK.body, asks = Object.keys(B.ask), exams = Object.keys(B.exam), tests = Object.keys(B.test), nows = Object.keys(D.NOW), dxs = Object.keys(D.DX);
  for (let i = 0; i < 2400; i++){ const r = D.rng('wild' + i), one = l => l[Math.floor(r() * l.length)], c = one(BODY), run = D.start(c.id, 'w' + i, WHO, i % 9 ? 2 : 0), log = []; for (let j = 0; j < 70 && run.phase !== 'done'; j++){ const m = one([['tri', 1 + Math.floor(r() * 3)], ['ask', one(asks)], ['asks', [...new Set([one(asks), one(asks), one(asks)])]], ['exam', one(exams)], ['test', [...new Set([one(tests), one(tests)])]], ['now', one(nows)], ['wait', Math.floor(r() * 60)], ['ddx', [...new Set([one(dxs), one(dxs)])]], ['dx', r() < 0.3 ? c.dx : one(dxs)], ['sev', Math.floor(r() * 5)], ['next', Math.floor(r() * 5)], ['follow', Math.floor(r() * 5)], ['read', one(run.got) || 'v', one(Object.keys(D.PICS))]]); if (D.move(run, m)) log.push(m); }
    assert.ok(run.t <= D.SPAN + 180, 'the clock: ' + run.t); const g = D.grade(run); assert.ok(g.score >= 0 && g.score <= 100 && Number.isInteger(g.score)); assert.ok([0, 1, 2, 3].includes(g.stars)); for (const k of run.got) assert.ok(!/undefined|NaN|\{/.test(D.see(run, k).text)); for (const k of Object.keys(run.v)) assert.ok(Number.isFinite(run.v[k]), c.id + ' ' + k); if (i % 4 === 0){ const a = D.replay(c.id, 'w' + i, WHO, log, i % 9 ? 2 : 0); assert.ok(a, 'the server reads what the page played'); assert.deepEqual(D.grade(a), g); } }
});

test('the short list for the page is up to date, and a fetched case is the same as the full one', () => {
  const made = require('../tools/zoo/doc-index.js').text(), kept = fs.readFileSync(path.join(__dirname, '../zoo/doc-index.js'), 'utf8'); assert.equal(kept.trim(), made.trim(), 'run node tools/zoo/doc-index.js'); assert.ok(kept.length < 160000, 'small: ' + kept.length);
  assert.ok(!/"(ask|exam|learn|vary)":/.test(kept), 'no case text in it');
  for (const c of BODY) assert.doesNotThrow(() => JSON.parse(JSON.stringify(c)));
  for (const [k, f] of Object.entries(D.FACTS)){ assert.ok(f && JSON.stringify(f).length > 10, k); assert.ok(!/[\u2013\u2014]|undefined/.test(JSON.stringify(f)), k); }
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
function visit(s, o, t, wrong){ const r = act(s, Object.assign({ do: 'start' }, o), t); assert.ok(r.ok, r.error); const v = s.doc.open, c = D.BY[v.c]; let log; if (wrong){ const b = wrongOnes(D.start(v.c, v.seed, v.who, v.e).c); log = [['tri', 1], ['dx', b[0]], ['dx', b[1]]]; } else { const q = careful(v.c, v.seed, undefined, v.who); q.end(); log = q.log; } return { c, v, end: act(s, { do: 'end', n: v.n, log }, t + 1000) }; }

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
test('the same illness comes back as somebody else, a visit begun before the update can be finished, and earned stars stay', () => {
  const s = zoo(); act(s, { do: 'all', on: true }); let last = null; for (let i = 0; i < 12; i++){ const r = visit(s, { c: 'pyelo' }, T0 + 60000 * (i + 1)); assert.ok(r.end.ok); const w = String(s.doc.cards.pyelo.way); assert.notEqual(w, last, 'not the same patient twice running'); last = w; }
  const o = zoo(); o.doc.cards = { stemi: { n: 2, r: 1, b: 2, due: T0, best: 91, at: T0 - 1, ok: 1 } }; o.doc.book = [{ c: 'stemi', s: 91, st: 3, at: T0 - 1, nm: 'Mo' }]; o.doc.open = { n: 7, c: 'pyelo', seed: 5, pet: 0, who: { name: 'Mo', sp: 'otter', kind: 'otter' }, log: [['tri', 2], ['ask', 'onset']], at: T0 }; Z.upgrade(o); assert.equal(o.doc.cards.stemi.best, 91); assert.equal(o.doc.book.length, 1); assert.ok(o.doc.open); const c = D.BY.pyelo, log = [['tri', 2], ['ask', 'onset'], ['test', ['dip', 'cbc']], ['dx', c.dx], ...(c.sev ? [['sev', best(c.sev)]] : []), ['next', best(c.next)]]; assert.ok(act(o, { do: 'keep', n: 7, log: log.slice(0, 3) }).ok); const e = act(o, { do: 'end', n: 7, log }); assert.ok(e.ok, e.error); assert.ok(e.grade.ok); assert.equal(o.doc.cards.stemi.best, 91);
  const p = { name: 'Mo', kind: 'otter' }; assert.equal(new Set([1, 2, 3, 4, 5].map(i => D.start('strep', i, p, 2).who.sex)).size, 1, 'who lives in the zoo stays who they are');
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
