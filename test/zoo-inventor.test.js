// The inventor (zoo/inventor*.js): the whole story in order, whatever she answers; no answer worth more than another; how he comes by is hers to say; a leg
// for a new fennec only, on and off, longer when it grows, in a full zoo as well; old saves; and his shown name, which is private: read from a file on the
// machine the site runs on, sent only behind the gate, and nowhere in the code.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const Z = require('../zoo/sim.js'), W = require('../zoo/inventor-words.js'), { createApp } = require('../server/app.js');
const I = Z.Inventor, DAY = 864e5, T0 = Date.parse('2027-03-01T15:00:00Z'), DIR = path.join(__dirname, '..', 'zoo'), copy = x => JSON.parse(JSON.stringify(x));
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
const zoo = (n = 6) => { const s = Z.newState(T0 - 40 * DAY, 'Kim'); Z.upgrade(s); s.last = T0; s.story.done = ['home']; while (s.animals.length < n) s.animals.push(Object.assign(copy(s.animals[0]), { id: s.nextId++, name: 'N' + s.nextId, nature: Z.NATURES[s.animals.length % 6].id })); return Z.upgrade(s); };
const act = (s, a, t) => Z.act(s, Object.assign({ type: 'inventor' }, a), t);
// plays n visits; pick(view) says which answer. Gives what happened
function play(s, n, pick, t = T0){
  const log = []; for (let i = 0; i < n * 9 && log.length < n; i++, t += DAY){ s.last = t; const v = I.now(s, t); if (!v) continue; const e0 = s.events.length; let r = act(s, { do: 'open' }, t), hearts = r.hearts || 0, got = null; assert.ok(!r.error, r.error); const said = [];
    for (let view = r.view; view && view.ask && view.ask.length;){ said.push(...view.say); const c = pick(view, v); r = act(s, { do: 'answer', c }, t); assert.ok(!r.error, r.error); said.push(...r.reply); hearts += r.hearts || 0; got = r.got || got; view = r.next; }
    log.push({ id: v.id, hearts, got, said, films: s.events.slice(e0).filter(e => e.k === 'inventor').map(e => e.scene).concat(r.film || []), t }); }
  return { log, t };
}
const first = () => 0;

test('the whole story comes in its order, a visit at a time, and then he goes on dropping by', () => {
  const s = zoo(), before = copy(s.animals.map(a => [a.id, a.genes])), { log } = play(s, W.VISITS.length + W.SMALL.length + 3, first); assert.deepEqual(log.slice(0, W.VISITS.length).map(l => l.id), W.VISITS.map(v => v.id));
  const small = log.slice(W.VISITS.length).map(l => l.id).filter(id => id !== 'refit'); assert.equal(new Set(small.slice(0, W.SMALL.length)).size, W.SMALL.length, 'none twice before all have been');
  assert.deepEqual([...new Set(log.flatMap(l => l.films))].filter(f => f !== 'refit'), ['hello', 'fox', 'measure', 'tries', 'twiza', 'steps', 'run', 'lantern', 'evening']);
  for (const l of log) for (const [who, text] of l.said){ assert.ok('ifan'.includes(who) && text, l.id); assert.doesNotMatch(text.replace(/\{i\}/g, ''), /[{}]|undefined|null|NaN/, text); }
  for (const g of ['sunjar', 'teapourer', 'scratcher', 'rainorgan', 'jasmine']) assert.equal(s.outdoor.owned[g], 1, g); for (const g of ['legsketch', 'nicehours', 'pageturner']) assert.equal(s.decor.owned[g], 1, g);
  for (const [id, genes] of before) assert.deepEqual(s.animals.find(a => a.id === id).genes, genes, 'nobody that she had is changed'); assert.equal(s.animals.length, before.length + 1);
});

test('no answer is worth more than another, and the first one is never special', () => {
  const runs = [first, v => v.ask.length - 1, v => Math.min(1, v.ask.length - 1), v => Math.min(2, v.ask.length - 1)].map(p => { const s = zoo(); let no = 0; const { log } = play(s, W.VISITS.length + 8, (view, v) => v.ask && v.ask[p(view)] && v.ask[p(view)][2] && v.ask[p(view)][2].wait && no++ < 1 ? 0 : p(view)); return { s, log }; });
  for (const { log } of runs) for (const l of log.filter(l => l.hearts)) assert.equal(l.hearts, I.HEARTS, l.id); const sum = r => r.log.filter(l => l.hearts).slice(0, W.VISITS.length).map(l => [l.id, l.hearts, l.got]);
  for (const r of runs.slice(1)) assert.deepEqual(sum(r).map(String), sum(runs[0]).map(String)); assert.equal(new Set(runs.map(r => r.s.inventor.tone)).size, 3, 'warm, friends and later all came up');
});

test('how he comes by is hers: nothing is assumed, she may change it, and it changes no hearts and no presents', () => {
  const s = zoo(), q = W.VISITS.findIndex(v => v.id === 'question'); assert.equal(s.inventor.tone, null); assert.ok(act(s, { do: 'tone', tone: 'warm' }, T0).error, 'not before he has asked'); const { t } = play(s, q, first); assert.equal(s.inventor.tone, null, 'nothing before she has said anything');
  const { t: t2 } = play(s, 1, v => 1, t); assert.equal(s.inventor.tone, 'friends'); const keep = copy([s.hearts, s.outdoor.owned, s.decor.owned, s.inventor.at, s.inventor.n]); for (const tone of ['later', 'warm', 'friends']){ assert.ok(!act(s, { do: 'tone', tone }, t2).error); assert.equal(s.inventor.tone, tone); } assert.deepEqual([s.hearts, s.outdoor.owned, s.decor.owned, s.inventor.at, s.inventor.n], keep);
  for (const bad of ['love', '', null, 3, '__proto__', 'constructor']) assert.ok(act(s, { do: 'tone', tone: bad }, t2).error);
  // the answers themselves: every way is glad, none of them asks again or counts
  const ask = W.VISITS[q].ask; assert.deepEqual(new Set(ask.map(a => a[2].tone)), new Set(['warm', 'friends', 'later'])); assert.ok(!W.VISITS.slice(q + 1).concat(W.SMALL).some(v => (v.ask || []).some(a => a[2] && a[2].tone)), 'he asks once');
  const all = JSON.stringify([W.VISITS, W.SMALL, W.TONES]); assert.doesNotMatch(all, /\b(marry|wedding ring|propos|kiss|engaged)/i); assert.doesNotMatch(all, /you (feel|blush|smile at him|love|like him|miss)/i, 'her feelings are never written for her');
});

test('the fennec is a new one, born with three; the leg goes on, comes off, and is painted; it is made longer when the fennec has grown', () => {
  const s = zoo(), at = W.VISITS.findIndex(v => v.id === 'steps'); let { t } = play(s, at, first); const f = I.fox(s); assert.equal(f.genes.sp, 'fennec'); assert.equal(f.genes.leg, 'three'); assert.ok(!I.wears(s)); assert.ok(act(s, { do: 'leg', on: true }, t).error, 'no leg yet');
  ({ t } = play(s, 1, first, t)); assert.ok(I.wears(s)); assert.equal(f.genes.leg, s.inventor.paint); act(s, { do: 'leg', on: false }, t); assert.equal(f.genes.leg, 'three'); assert.ok(!I.wears(s)); act(s, { do: 'leg', paint: 'sea' }, t); assert.equal(f.genes.leg, 'sea'); act(s, { do: 'leg', trick: 'notes' }, t); assert.equal(s.inventor.trick, 'notes'); for (const bad of [{ paint: 'gold' }, { trick: 'x' }, {}, { paint: '__proto__' }]) assert.ok(act(s, Object.assign({ do: 'leg' }, bad), t).error);
  const n = s.inventor.n; f.stage = s.inventor.size + 1; const { log } = play(s, 1, first, t); assert.equal(log[0].id, 'refit'); assert.deepEqual(log[0].films, ['refit']); assert.equal(s.inventor.size, f.stage); assert.equal(s.inventor.n, n, 'the story waits where it was');
  // on three it is as well as on four: the leg changes no need
  const a = zoo(), b = copy(a); for (const [q, leg] of [[a, 'three'], [b, 'sea']]){ q.animals[1].genes.leg = leg; Z.tick(q, T0 + 9 * 36e5); } for (const k of ['food', 'joy', 'clean', 'health']) assert.equal(a.animals[1][k], b.animals[1][k], k);
});

test('a full zoo still has a place, a fennec that is not there stops nothing, and a "not today" only waits', () => {
  const s = zoo(6); assert.ok(Z.MAX_ANIMALS > 6); while (s.animals.length < Z.MAX_ANIMALS) s.animals.push(Object.assign(copy(s.animals[0]), { id: s.nextId++ })); const n = s.animals.length; const { log, t } = play(s, 3, first); assert.equal(log[2].id, 'fox'); assert.equal(s.animals.length, n + 1);
  const { log: l2, t: t2 } = play(s, 1, v => v.ask.length - 1, t); assert.equal(l2[0].id, 'ask'); assert.equal(l2[0].hearts, 0); assert.equal(I.now(s, l2[0].t), null, 'he has taken the ladder home'); const { log: l3 } = play(s, 1, first, t2); assert.equal(l3[0].id, 'ask', 'and he comes again');
  const g = zoo(); const r = play(g, 3, first); g.animals = g.animals.filter(a => a.id !== g.inventor.fox); const { log: l4 } = play(g, 3, first, r.t); assert.deepEqual(l4.map(l => l.id), ['chick', 'question', 'south']);
});

test('he waits: a month away loses nothing, nothing opens by itself, and saves of every version get him with everything they had', () => {
  const s = zoo(); play(s, 2, first); const v = I.now(s, T0 + 60 * DAY); assert.equal(v.id, 'fox'); assert.equal(I.now(s, T0 + 300 * DAY).id, 'fox'); const films = () => s.events.filter(e => e.k === 'inventor').length, f0 = films(); Z.tick(s, T0 + 60 * DAY); assert.equal(films(), f0);
  for (const [name, { state }] of Object.entries(OLD)){ const was = copy(state), q = Z.upgrade(copy(state)); assert.ok(q.inventor, name); for (const a of was.animals) assert.ok(q.animals.some(b => b.id === a.id && b.name === a.name), name); assert.equal(q.hearts, Z.upgrade(copy(was)).hearts); const again = Z.upgrade(copy(q)); assert.deepEqual(again.inventor, q.inventor, name); I.now(q, q.last); I.along(q, q.last); }
  for (const junk of [null, 5, [], { n: -4, at: 'x', small: 7, letters: null, tone: 'zzz', paint: 'constructor', open: 3, fox: 99999 }, { n: 1e9, open: { id: '__proto__' } }]){ const q = zoo(); q.inventor = junk; Z.upgrade(q); play(q, 2, first); }
  const n = zoo(); n.first = { on: true, met: [], seen: {} }; assert.equal(I.now(n, T0), null, 'not on the first day'); assert.ok(act(n, { do: 'open' }, T0).error);
});

test('an egg never takes the leg after its parents', () => {
  for (let i = 0; i < 60; i++) for (const [a, b] of [['fennec', 'fennec'], ['fennec', 'otter'], ['bear', 'fennec']]){ const g = Z.speciesGenes(a, 'a' + i), h = Z.speciesGenes(b, 'b' + i); g.leg = 'brass'; h.leg = 'three'; assert.ok(!('leg' in Z.hybridGenes(g, h, 'k' + i)), a + b); }
});

test('his name is private: from the file, behind the gate only, "the inventor" without it, and nowhere in the code', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-')), file = path.join(dir, 'zoo-inventor.txt'), a = createApp({ dbPath: path.join(dir, 'zoo.db'), community: false, now: () => T0 }), server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`; t.after(() => { server.close(); server.closeAllConnections(); a.db.close?.(); fs.rmSync(dir, { recursive: true, force: true }); });
  const player = async (name, admin) => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(name, admin ? 1 : 0, id); return async u => { const x = await fetch(base + u, { headers: { cookie } }); return { status: x.status, text: await x.text() }; }; };
  const boss = await player('boss', true), other = await player('other', false), name = async () => JSON.parse((await boss('/api/zoo/state')).text).inventor;
  assert.equal(await name(), '', 'no file: the page says "the inventor"'); let n = 0; const write = text => { fs.writeFileSync(file, text); fs.utimesSync(file, 1000 + n, 1000 + n++); };
  write('Zebulon\n'); assert.equal(await name(), 'Zebulon'); write('J\u00e9r\u00e9mie Jr.\r\nsecond line'); assert.equal(await name(), 'J\u00e9r\u00e9mie Jr.'); for (const odd of ['', '<b>x</b>', '{i}', 'x'.repeat(40), '  \n', '12345']){ write(odd); assert.equal(await name(), '', JSON.stringify(odd)); } write('Zebulon');
  const r = await other('/api/zoo/state'); assert.equal(r.status, 404); assert.ok(!r.text.includes('Zebulon')); const o = await fetch(base + '/api/zoo/state'); assert.ok(!(await o.text()).includes('Zebulon')); for (const u of ['/zoo', '/zoo/inventor.js', '/zoo/inventor-ui.js', '/zoo/inventor.css']) assert.equal((await other(u)).status, 404, u); assert.equal((await boss('/zoo/inventor-ui.js')).status, 200); fs.unlinkSync(file); assert.equal(await name(), '');
  assert.ok(!JSON.stringify(a.db.prepare('SELECT state FROM zoo_saves').all()).includes('Zebulon'), 'never saved'); for (const f of fs.readdirSync(DIR).filter(f => /^inventor/.test(f))) assert.doesNotMatch(fs.readFileSync(path.join(DIR, f), 'utf8'), /\by[a]s+[ei]+n\b/i, f);
});

test('every mood he is given can be drawn, every film has a name, and every tune and sound is there', () => {
  const src = f => fs.readFileSync(path.join(DIR, f), 'utf8'), art = src('inventor-art.js'), films = src('inventor-films.js'), snd = src('sounds.js'); const moods = new Set(); const walk = l => { for (const x of l || []) if (Array.isArray(x)){ if (x[0] === 'i' && x[2]) moods.add(x[2]); else walk(x); } }; for (const v of W.VISITS.concat(W.SMALL, W.REFIT)){ if (v.face) moods.add(v.face); walk(v.say); walk(v.ask); for (const k of Object.values(v.end || {})) walk(k); }
  for (const m of moods) assert.match(art, new RegExp('\\b' + m + '\\b'), m); for (const v of W.VISITS.concat(W.REFIT)) for (const f of [v.film, v.film2]) if (f) assert.match(films, new RegExp('\\b' + f + ': \\(\\) =>'), f); for (const e of ['legstep', 'legnotes', 'leglamp', 'ratchet', 'gutters']) assert.match(snd, new RegExp('\\b' + e + '\\b'));
  for (const v of W.VISITS.concat(W.SMALL)) for (const q of v.ask || []) assert.ok(q[0].length <= 44, 'too long for a button: ' + q[0]);
});
