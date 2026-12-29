// The zoo's minigames (zoo/sim.js, minigames block; zoo/mini*.js): the server only pays for a round that was started,
// lasted long enough and was not paid before, and only so much a day. The page's own word for a score counts for nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo'), M = Z.MINI, GAMES = Object.keys(M.games);
const T0 = Date.parse('2027-03-01T15:00:00Z'), SEC = 1000;
const FILES = ['mini.js', ...GAMES.map(g => 'mini-' + g + '.js')];
const round = (s, game, t, id = s.animals[0].id) => { const a = Z.act(s, { type: 'mini-start', game, id }, t); assert.ok(a.ok, a.error); return Object.assign(Z.act(s, { type: 'mini-end', round: a.round }, t + 60 * SEC), { round: a.round }); };
const full = s => { for (const a of s.animals){ a.food = a.joy = a.clean = a.health = 100; a.sick = false; a.cuddled = 1e15; } };

test('every game pays a finished round, gives the care it stands for, and counts for the story', () => {
  const s = Z.newState(T0, 'H'); let t = T0;
  const by = { bath: ['duck', a => a.clean === 100, 'bathe'], dinner: ['hippo', a => a.food > 50, 'feed'], fetch: ['bear', a => a.joy > 40, 'play'], medicine: ['monkey', a => !a.sick, 'medicine'], lullaby: ['otter', a => a.joy > 60, 'cuddle'], hide: ['otter', a => a.joy > 80, 'play'] };
  assert.deepEqual(Object.keys(by).sort(), GAMES.slice().sort());
  for (const g of GAMES){
    const a = s.animals.find(x => x.sp === by[g][0]), h = s.hearts, n = s.stats[by[g][2]] || 0, xp = a.xp;
    const r = round(s, g, t, a.id); t += 120 * SEC;
    assert.ok(r.ok, g); assert.equal(r.bonus, M.hearts, g); assert.ok(r.cared, g); assert.equal(r.hearts, s.hearts - h, g + ' says what it paid');
    assert.ok(by[g][1](a), g + ' helped'); assert.ok(a.xp > xp, g + ' helps it grow'); assert.equal(s.stats[by[g][2]], n + 1); assert.equal(s.stats['mini:' + g], 1);
  }
  assert.ok(s.stats['bathe:duck'] && s.stats['feed:hippo'] && s.stats['medicine:monkey'], 'chapter one can be done by playing');
});

test('a round pays once: the same claim again, an old one, or one never started pays nothing', () => {
  const s = Z.newState(T0, 'H'); full(s);
  assert.equal(Z.act(s, { type: 'mini-end', round: 1 }, T0).ok, false, 'nothing was started');
  const r = round(s, 'bath', T0), h = s.hearts;
  assert.ok(r.ok);
  for (let i = 0; i < 5; i++) assert.equal(Z.act(s, { type: 'mini-end', round: r.round }, T0 + (70 + i) * SEC).ok, false);
  const a = Z.act(s, { type: 'mini-start', game: 'bath', id: s.animals[0].id }, T0 + 80 * SEC), b = Z.act(s, { type: 'mini-start', game: 'fetch', id: s.animals[0].id }, T0 + 81 * SEC);
  assert.equal(Z.act(s, { type: 'mini-end', round: a.round }, T0 + 200 * SEC).ok, false, 'a newer round replaced it');
  assert.equal(s.hearts, h, 'not a heart for any of that');
  assert.ok(Z.act(s, { type: 'mini-end', round: b.round }, T0 + 200 * SEC).ok);
});

test('a claim that comes too early pays nothing, and the round can still be finished', () => {
  for (const g of GAMES){
    const s = Z.newState(T0, 'H'); full(s); const h = s.hearts, a = Z.act(s, { type: 'mini-start', game: g, id: s.animals[0].id }, T0);
    assert.ok(M.games[g].min >= 4000, g);
    for (const dt of [0, 1, M.games[g].min - 1]) assert.equal(Z.act(s, { type: 'mini-end', round: a.round }, T0 + dt).ok, false, g + ' after ' + dt);
    assert.equal(s.hearts, h);
    assert.ok(Z.act(s, { type: 'mini-end', round: a.round }, T0 + M.games[g].min).ok, g);
  }
  const s = Z.newState(T0, 'H'), a = Z.act(s, { type: 'mini-start', game: 'bath', id: s.animals[0].id }, T0), h = s.hearts;
  assert.equal(Z.act(s, { type: 'mini-end', round: a.round }, T0 + M.stale + 1).ok, false, 'left open for hours'); assert.equal(s.hearts, h);
});

test('three paid rounds of a game and forty hearts a day; more is just for fun; a new day starts over', () => {
  const s = Z.newState(T0, 'H'); full(s); let t = T0, bonus = 0;
  for (let i = 0; i < 5; i++){ full(s); const p = Z.miniPays(s, 'bath', t), r = round(s, 'bath', t); assert.ok(r.ok); assert.equal(r.bonus, i < M.rounds ? M.hearts : 0); assert.equal(p, r.bonus, 'the page is told the truth'); bonus += r.bonus; t += 100 * SEC; }
  for (let i = 0; i < 4; i++) for (const g of GAMES){ full(s); bonus += round(s, g, t).bonus; t += 100 * SEC; }
  assert.equal(bonus, M.cap); assert.equal(s.mini.hearts, M.cap);
  const h = s.hearts; full(s); const r = round(s, 'hide', t); assert.ok(r.ok); assert.equal(s.hearts, h, 'nothing more today, not even for care that was not needed'); assert.equal(r.hearts, 0);
  t += Z.DAY; full(s); assert.equal(Z.miniPays(s, 'bath', t), M.hearts); assert.equal(round(s, 'bath', t).bonus, M.hearts);
});

test('malformed claims are turned away and change nothing', () => {
  const s = Z.newState(T0, 'H'); full(s); const id = s.animals[0].id, h = s.hearts;
  for (const game of [undefined, null, 5, {}, [], ['bath'], '', 'BATH', 'chess', '__proto__', 'constructor', 'toString']) assert.equal(Z.act(s, { type: 'mini-start', game, id }, T0).ok, false, String(game));
  for (const bad of [undefined, null, 0, -1, 1.5, NaN, Infinity, '1', [id], {}, 1e12, 9999]) assert.equal(Z.act(s, { type: 'mini-start', game: 'bath', id: bad }, T0).ok, false, String(bad));
  assert.ok(Z.act(s, { type: 'mini-start', game: 'bath', id }, T0).ok);
  for (const bad of [undefined, null, 0, -1, 2, 1.5, NaN, '1', [1], { valueOf: () => 1 }, true]) assert.equal(Z.act(s, { type: 'mini-end', round: bad, hearts: 999, score: 1e9, bonus: 50 }, T0 + 60 * SEC).ok, false, String(bad));
  for (const type of ['mini-', 'mini-pay', 'mini-start ', 'mini-END']) assert.equal(Z.act(s, { type, round: 1, game: 'bath', id }, T0 + 60 * SEC).ok, false, type);
  assert.equal(s.hearts, h);
  const r = Z.act(s, { type: 'mini-end', round: 1, hearts: 999, score: 1e9, game: 'dinner' }, T0 + 60 * SEC);
  assert.ok(r.ok); assert.equal(s.hearts, h + M.hearts, 'extra fields say nothing');
});

test('a hungry animal eats before it runs about, and one that left cannot finish a round', () => {
  const s = Z.newState(T0, 'H'), a = s.animals[0]; a.food = 5;
  for (const g of ['fetch', 'hide']) assert.equal(Z.act(s, { type: 'mini-start', game: g, id: a.id }, T0).ok, false);
  assert.ok(Z.act(s, { type: 'mini-start', game: 'dinner', id: a.id }, T0).ok);
  const h = s.hearts; s.animals = s.animals.filter(x => x !== a);
  assert.equal(Z.act(s, { type: 'mini-end', round: s.mini.round }, T0 + 60 * SEC).ok, false); assert.equal(s.hearts, h);
});

test('a zoo saved before the games were added keeps working, and so does one with a broken games record', () => {
  for (const old of [undefined, null, 7, 'x', [], {}]){
    const s = JSON.parse(JSON.stringify(Z.newState(T0, 'H'))); if (old === undefined) assert.equal('mini' in s, false, 'a new zoo starts without one too'); else s.mini = old;
    full(s); assert.ok(Z.valid(s)); assert.equal(Z.miniPays(s, 'bath', T0), M.hearts); assert.equal('mini' in s, old !== undefined, 'asking changes nothing');
    assert.equal(round(JSON.parse(JSON.stringify(s)), 'bath', T0).bonus, M.hearts);
  }
});

test('the same start gives the same seed, a different round another one', () => {
  const a = Z.newState(T0, 'H'), b = Z.newState(T0, 'H'), go = s => Z.act(s, { type: 'mini-start', game: 'hide', id: s.animals[0].id }, T0).seed;
  const x = go(a); assert.equal(x, go(b)); assert.ok(Number.isInteger(x)); assert.notEqual(x, go(a));
});

test('the server: the files are there for the admin only, and rounds are saved between requests', async () => {
  const clock = { t: T0 }, app = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(app.app);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const who = async admin => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); app.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(admin ? 'boss' : 'someone', admin ? 1 : 0, id); return { get: u => fetch(base + u, { headers: { cookie } }), act: async b => (await fetch(base + '/api/zoo/act', { method: 'POST', headers: { cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json() }; };
    const boss = await who(true), other = await who(false), page = await (await boss.get('/zoo')).text();
    for (const f of [...FILES, 'mini.css']){
      const x = await boss.get('/zoo/' + f); assert.equal(x.status, 200, f); assert.equal(x.headers.get('cache-control'), 'private, no-store'); assert.match(fs.readFileSync(path.join(__dirname, '..', 'zoo', 'index.html'), 'utf8'), new RegExp('/zoo/' + f.replace('.', '\\.')), f + ' is on the page');
      const y = await other.get('/zoo/' + f), z = await other.get('/nothing-here' + path.extname(f)); assert.equal(y.status, 404, f); assert.equal(await y.text(), await z.text());
    }
    const s = (await boss.act({ type: 'first', do: 'done' })).state, id = s.animals[3].id;
    const a = await boss.act({ type: 'mini-start', game: 'bath', id }); assert.ok(a.ok); clock.t += 3 * SEC;
    const early = await boss.act({ type: 'mini-end', round: a.round, hearts: 500 }); assert.equal(early.ok, false); assert.equal(early.state.hearts, s.hearts); clock.t += 20 * SEC;
    const done = await boss.act({ type: 'mini-end', round: a.round }); assert.ok(done.ok); assert.equal(done.state.hearts, s.hearts + done.hearts);
    assert.equal((await boss.act({ type: 'mini-end', round: a.round })).ok, false);
  } finally { server.close(); server.closeAllConnections(); }
});

test('the page files parse, register the six games, and follow the sound rules', () => {
  const added = {}, self = { ZooSim: Z, ZooArt: {}, ZooMusic: {}, matchMedia: null }; self.self = self;
  vm.createContext(self);
  for (const f of FILES){ const code = fs.readFileSync(path.join(DIR, f), 'utf8'); new vm.Script(code, { filename: f }); if (f === 'mini.js'){ vm.runInContext(code, self); const add = self.ZooMini.add; self.ZooMini.add = (id, d) => { added[id] = d; add(id, d); }; } else vm.runInContext(code, self); assert.doesNotMatch(code, /createOscillator|AudioContext|https?:\/\//, f + ': sounds come from music.js, nothing from outside'); }
  assert.deepEqual(Object.keys(added).sort(), GAMES.slice().sort());
  for (const [id, d] of Object.entries(added)){ if (id === 'lullaby') assert.match(d.tune(1), /^mini-lullaby$/); else assert.equal(d.tune, 'mini-' + id); for (const n of [1, 5, 14, 99]){ assert.ok(d.news(n).length > 5 && d.news(n).length < 100, id + ': ' + d.news(n)); assert.equal(d.goals(n).length, 3); } assert.equal(typeof d.make, 'function'); assert.ok(d.blurb.length <= 40, 'fits one line on a phone: ' + d.blurb); }
  // the lullaby's stars: from its own melody when there is no tune, from the tune's notes when there is
  const own = self.ZooMini.lullabyChart(undefined); assert.ok(own.notes.length >= 14);
  const tune = self.ZooMini.lullabyChart({ bpm: 60, parts: [{ chords: ['C', 'F'], mel: 'C4 _ E4 _ G4 _ C5 _ | A4 A4 - - F4 _ _ _' }] });
  assert.deepEqual([...tune.notes.map(n => n.n)], ['C4', 'E4', 'G4', 'C5', 'A4', 'F4']); assert.equal(tune.notes[1].t, 1); assert.equal(tune.period, 12);
  const heard = self.ZooMini.lullabyChart(null, { length: 10, gap: 2, tune: [0, 1, 2, 4, 6, 8].map(t => ({ t, note: 'E4' })) }); assert.equal(heard.period, 12); assert.equal(heard.notes.length, 6); assert.equal(heard.notes[3].t, 4);
  for (const broken of [null, {}, { bpm: 0, parts: [] }, { bpm: 80, parts: [{}] }, { bpm: 80, parts: 'x' }]) assert.equal(self.ZooMini.lullabyChart(broken).notes.length, own.notes.length);
  for (const c of [own, tune]) for (let i = 1; i < c.notes.length; i++) assert.ok(c.notes[i].t - c.notes[i - 1].t >= 0.6, 'never two at once');
});

test('levels, stars and best scores: kept, never lowered, never skipped, and never worth a heart', () => {
  const s = Z.newState(T0, 'H'); full(s); let t = T0; const end = (o, game = 'bath') => { const a = Z.act(s, { type: 'mini-start', game, id: s.animals[0].id }, t); t += 60 * SEC; const r = Z.act(s, { type: 'mini-end', round: a.round, ...o }, t); assert.ok(r.ok, r.error); return r; }, p = () => Z.playOf(s, 'bath');
  assert.deepEqual(p(), { lv: 1, stars: [], best: [] }); const lost = end({ level: 1, stars: 0, score: 120 }); assert.equal(p().lv, 1); assert.equal(lost.bonus, M.hearts, 'a lost round pays the same'); assert.equal(end({ level: 1, stars: 2, score: 500 }).opened, true); assert.deepEqual(p(), { lv: 2, stars: [2], best: [500] });
  const worse = end({ level: 1, stars: 1, score: 90 }); assert.equal(worse.record, false); assert.equal(worse.best, 500); assert.deepEqual(p(), { lv: 2, stars: [2], best: [500] }); assert.equal(end({ level: 1, stars: 3, score: 700 }).record, true); assert.deepEqual(p(), { lv: 2, stars: [3], best: [700] }); assert.equal(Z.playOf(s, 'hide').lv, 1, 'each game its own');
  for (const bad of [{ level: 3 }, { level: 0 }, { level: '2' }, { level: 2.5 }, { level: 2, stars: 4 }, { level: 2, stars: -1 }, { level: 2, stars: 3, score: -5 }, { level: 2, stars: 3, score: 1e9 }, { level: [2] }, { level: 2, stars: NaN }]) end({ stars: 3, score: 10, ...bad }); assert.deepEqual(p(), { lv: 2, stars: [3], best: [700] });
  assert.ok(Z.act(s, { type: 'mini-gentle', on: true }, t).ok); assert.equal(s.play.gentle, true); for (const on of [1, 'yes', null, undefined]) assert.equal(Z.act(s, { type: 'mini-gentle', on }, t).ok, false); assert.equal(s.play.gentle, true);
  for (let i = 2; i <= 101; i++) end({ level: Math.min(i, 99), stars: 1, score: i }); assert.equal(p().lv, 99); assert.equal(p().stars.length, 99);
  for (const play of [undefined, null, 5, 'x', {}]){ const o = Z.newState(T0, 'H'); o.play = play; Z.upgrade(o); assert.deepEqual(o.play, { gentle: false, games: {} }); } const seen = Z.visitView(s); assert.equal(seen.play && Object.keys(seen.play.games).length || 0, 0, 'a visitor does not see them');
});
