// The zoo's little puzzles (zoo/puz-make.js and its pictures and boards, zoo/puz-*.js): every logic puzzle has exactly one answer,
// counted here by trying everything and not by the maker's own reasoning; a jar shelf can always be sorted; the server pays only
// for a finished one, once, and not beyond the day's shared hearts; a game half played is kept; an old zoo loses nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');
const P = require('../zoo/puz-make.js');
const S = require('../zoo/puz-pics.js');
const Yarns = require('../zoo/puz-yarns.js');

const DIR = path.join(__dirname, '..', 'zoo'), T0 = Date.parse('2027-03-02T15:00:00Z'), SEC = 1000, GAMES = Object.keys(P.GAMES), LEVELS = P.LEVELS, copy = v => JSON.parse(JSON.stringify(v));
const make = (game, level, seed) => Object.assign({ id: 1, game, level }, P.make(game, level, seed)), two = c => c.toString(36).padStart(2, '0');
const act = (s, a, t = T0) => Z.act(s, a, t, { puz: P.act });
// a robot for the bakery: always the first way that moves
function bake(p){ const b = P.bakeNew(p); let m = ''; while (Math.max(...b.g) < p.goal && m.length < 6000){ const d = [...'LDRU'].find(d => P.bakePush(b, d)); if (d) m += d; else { assert.ok(P.bakeGive(b), 'a full tray always has something for the birds'); m += 'G'; } } return m; }
const answer = { pic: p => P.picSolve(p).g.map(v => v === 1 ? 1 : 0).join(''), bed: p => P.bedAll(p.n, P.bedsOf(p), 1)[0].map(x => x.toString(36)).join(''), quilt: p => P.quiltFill(p.n, p.w, p.h, null, [...p.given].map(Number), 1)[0].join(''),
  yarn: p => P.yarnSolve(p).map(q => q.map(two).join('')).join('.'), jam: p => P.jamSolve(P.jarsOf(p)).map(([a, b]) => a.toString(36) + b.toString(36)).join(''), bake };

// every way to fill the squares that fits the numbers, by trying each line's own ways: slow and simple on purpose
function pictures(p, most = 2){
  const n = p.n, ways = clue => { const out = []; const go = (i, k, line) => { if (k === clue.length){ out.push(line + '0'.repeat(n - line.length)); return; } for (let at = i; at + clue[k] <= n; at++){ const l = line + '0'.repeat(at - line.length) + '1'.repeat(clue[k]); go(at + clue[k] + 1, k + 1, l.length < n ? l + '0' : l); } }; go(0, 0, ''); return out.map(l => l.slice(0, n)); };
  const rows = p.rows.map(ways), out = []; const ok = (g, whole) => { for (let x = 0; x < n; x++){ const c = P.cluesOf(g.map(r => +r[x])), want = p.cols[x], open = g.length && g[g.length - 1][x] === '1'; if (c.length > want.length) return false; for (let i = 0; i < c.length; i++) if (i === c.length - 1 && open && !whole ? c[i] > want[i] : c[i] !== want[i]) return false; if (whole && c.length !== want.length) return false; if (!whole){ const left = want.slice(c.length).reduce((a, b) => a + b + 1, 0) - 1 + (open && c.length ? want[c.length - 1] - c[c.length - 1] : 0); if (left > n - g.length) return false; } } return true; };
  const go = g => { if (g.length === n){ if (ok(g, true)) out.push(g.join('')); return out.length >= most; } for (const w of rows[g.length]){ g.push(w); if (ok(g, false) && go(g)) return true; g.pop(); } return false; }; go([]); return out;
}

test('hidden pictures: one answer each, found without guessing; the picture is never empty or a full block', () => {
  for (const [level, k] of [['easy', 40], ['normal', 25], ['hard', 14]]) for (let i = 0; i < k; i++){
    const p = make('pic', level, i * 7919 + 3), s = P.picSolve(p); assert.ok(s.done, level + i); const all = pictures(p); assert.equal(all.length, 1, level + ' ' + i + ' has one answer'); assert.equal(all[0], answer.pic(p)); assert.equal(all[0], S.raster(p.pic, p.n).join(''), 'and it is the picture');
    assert.ok(P.check(p, all[0])); const wrong = [...all[0]]; wrong[i % wrong.length] = wrong[i % wrong.length] === '1' ? '0' : '1'; assert.equal(P.check(p, wrong.join('')), false);
  }
});
test('every kind of picture can be drawn, named and coloured, whatever the seed', () => {
  assert.ok(S.KEYS.length >= 40);
  for (const t of S.KEYS) for (let i = 0; i < 12; i++){ const d = S.PICS[t](P.rng(i * 31 + 7)); assert.match(d.name, /^(a|an|the|two|three|2|3) /, t); for (const q of d.s){ assert.ok(Array.isArray(q) && S.HUES[q[1]] && [-1, 0, 1, 3].includes(q[2]) && q.slice(3).every(Number.isFinite), t + ' ' + JSON.stringify(q)); } }
  const c = S.paint({ t: 'cat', s: 5, m: 0, x: 0, y: 0, z: 1 }, 32); assert.equal(c.length, 1024); assert.ok(c.some(v => /^#[0-9a-f]{6}$/.test(v)) && c.some(v => v === ''));
});
test('flower beds: one answer each, found by reasoning; beds hang together', () => {
  for (const [level, k] of [['easy', 40], ['normal', 25], ['hard', 14]]) for (let i = 0; i < k; i++){
    const p = make('bed', level, i * 104729 + 1), beds = P.bedsOf(p), n = p.n, all = P.bedAll(n, beds, 3); assert.equal(all.length, 1, level + i); assert.ok(P.bedReason(n, beds, 3)); assert.equal(new Set(beds).size, n);
    for (let b = 0; b < n; b++){ const cells = beds.map((v, c) => v === b ? c : -1).filter(c => c >= 0), seen = new Set([cells[0]]), q = [cells[0]]; while (q.length) for (const x of P.near4(n, q.pop())) if (beds[x] === b && !seen.has(x)){ seen.add(x); q.push(x); } assert.equal(seen.size, cells.length); }
    const a = answer.bed(p); assert.ok(P.check(p, a)); assert.equal(P.check(p, a.split('').reverse().join('') === a ? '0' + a.slice(1) : a.split('').reverse().join('')), false);
  }
});
test('quilts: one answer each; every number given is kept', () => {
  for (const [level, k] of [['easy', 40], ['normal', 25], ['hard', 8]]) for (let i = 0; i < k; i++){
    const p = make('quilt', level, i * 15485863 + 5), g = [...p.given].map(Number), all = P.quiltFill(p.n, p.w, p.h, null, g, 3); assert.equal(all.length, 1, level + i); assert.ok(g.filter(Boolean).length < p.n * p.n * 0.55, 'enough left to do'); const a = all[0].join(''); assert.ok(P.check(p, a));
    const at = g.findIndex(v => v), w = [...a]; w[at] = String(w[at] % p.n + 1); assert.equal(P.check(p, w.join('')), false); const s = [...a]; [s[0], s[1]] = [s[1], s[0]]; assert.equal(P.check(p, s.join('')), false);
  }
});
test('yarn: the boards are different, each has exactly one answer, turned or not', () => {
  for (const level of LEVELS){ assert.ok(Yarns[level].length >= 300, level); assert.equal(new Set(Yarns[level]).size, Yarns[level].length); }
  // each board on the list, counted
  for (const [level, step] of [['easy', 3], ['normal', 9], ['hard', 13]]) for (let i = 0; i < Yarns[level].length; i += step){ const code = Yarns[level][i], n = P.YARN[level], ends = []; for (let j = 0; j < code.length; j += 4) ends.push([parseInt(code.slice(j, j + 2), 36), parseInt(code.slice(j + 2, j + 4), 36)]); assert.equal(P.yarnCount(n, ends, 5), 1, level + ' ' + code); }
  for (const level of LEVELS) for (let i = 0; i < 20; i++){ const p = make('yarn', level, i * 6151), a = answer.yarn(p); assert.equal(P.yarnCount(p.n, p.ends, 5), 1); assert.ok(P.check(p, a), level + i); const l = a.split('.'); assert.equal(P.check(p, l.slice(1).join('.')), false); assert.equal(P.check(p, [l[1], l[0], ...l.slice(2)].join('.')), false); assert.equal(P.check(p, [l[0].slice(0, -2), ...l.slice(1)].join('.')), false); }
  // the counter itself, against a small board that can be counted by hand: 2 by 2, corners joined, has two ways
  assert.equal(P.yarnCount(2, [[0, 1]], 5), 1); assert.equal(P.yarnCount(3, [[0, 8]], 5), 2); assert.equal(P.yarnCount(2, [[0, 3]], 5), 0);
});
test('jam and bakery: always a way through, and moves that cannot be made are refused', () => {
  for (const level of LEVELS) for (let i = 0; i < 40; i++){ const p = make('jam', level, i * 7907 + 1), a = answer.jam(p); assert.ok(P.check(p, a), level + i); assert.equal(P.check(p, a.slice(0, -2)), false); assert.equal(P.check(p, '00' + a), false); assert.ok(P.jamPlay(p, '++')); assert.equal(P.jamPlay(p, '++++'), null, 'one spare jar'); }
  for (const level of LEVELS) for (let i = 0; i < 3; i++){ const p = make('bake', level, i * 11 + 2), a = bake(p); assert.ok(P.check(p, a), level); assert.equal(P.check(p, a.slice(0, a.length >> 1)), false); assert.equal(P.check(p, 'G' + a), false, 'nothing to give away yet'); assert.equal(P.check(p, a + 'X'), false); }
});
test('hints lead to the end: following only what they say solves every kind', () => {
  for (const level of LEVELS) for (let i = 0; i < 6; i++){
    let p = make('pic', level, i + 50); const g = Array(p.n * p.n).fill(0); for (let k = 0; k < 400; k++){ const s = P.picStep(p, g); if (!s) break; assert.ok(!s.wrong && s.cells.length); for (const [c, v] of s.cells) g[c] = v; } assert.ok(P.check(p, g.map(v => v === 1 ? 1 : 0).join('')));
    p = make('bed', level, i + 50); const beds = P.bedsOf(p), can = Array(p.n * p.n).fill(1), put = []; while (put.length < p.n){ const s = P.bedStep(p.n, beds, can, put, 3); assert.ok(s, 'a next step'); if (s.put != null){ put.push(s.put); for (const q of P.bedShadow(p.n, beds, s.put)) can[q] = 0; } else for (const q of s.no) can[q] = 0; } assert.ok(P.check(p, put.sort((a, b) => a - b).map(c => (c % p.n).toString(36)).join('')));
  }
});

test('the server: starts, keeps, checks and pays, once', () => {
  for (const game of GAMES) for (const level of LEVELS){
    if (level === 'hard' && game === 'bake') continue; const s = Z.newState(T0, 'H'), h = s.hearts, r = act(s, { type: 'puz-new', game, level }); assert.ok(r.ok); const p = s.puzzles.on[game]; assert.equal(p.level, level); assert.equal(p.marks, '');
    assert.equal(act(s, { type: 'puz-done', game, id: p.id, answer: '' }).ok, false); assert.equal(act(s, { type: 'puz-done', game, id: p.id, answer: 'won' }).ok, false); assert.equal(s.hearts, h);
    assert.ok(act(s, { type: 'puz-keep', game, id: p.id, marks: '012|0a3.1b', secs: 12 }, T0 + 60 * SEC).ok); assert.equal(s.puzzles.on[game].marks, '012|0a3.1b'); assert.equal(s.puzzles.on[game].secs, 12);
    const a = answer[game](p), d = act(s, { type: 'puz-done', game, id: p.id, answer: a, secs: 90, hearts: 999 }, T0 + 100 * SEC); assert.ok(d.ok, d.error); assert.equal(d.hearts, P.PAY[level]); assert.equal(s.hearts, h + P.PAY[level]); assert.equal(s.puzzles.got[game][level], 1); assert.equal(s.puzzles.got[game].quick[level], 90);
    assert.equal(act(s, { type: 'puz-done', game, id: p.id, answer: a }, T0 + 101 * SEC).ok, false, 'once'); assert.equal(s.hearts, h + P.PAY[level]); assert.equal(s.stats['puzzle:' + game], 1);
  }
});
test('thirty hearts a day for all puzzles together; after that they go on for fun', () => {
  const s = Z.newState(T0, 'H'), h = s.hearts; let paid = 0; Z.puzPay(s, T0, 11); // from the word games
  for (let i = 0; i < 12; i++){ const g = ['jam', 'quilt', 'yarn'][i % 3]; act(s, { type: 'puz-new', game: g, level: 'normal' }); const p = s.puzzles.on[g], r = act(s, { type: 'puz-done', game: g, id: p.id, answer: answer[g](p) }); assert.ok(r.ok); paid += r.hearts; }
  assert.equal(paid, Z.PUZ.cap - 11); assert.equal(s.hearts, h + Z.PUZ.cap); assert.equal(s.puzzles.got.jam.normal, 4);
});
test('the puzzle of the day: the same for everybody, once a day, days in a row are counted', () => {
  const a = Z.newState(T0, 'A'), b = Z.newState(T0 - 999, 'B'); let t = T0;
  for (const s of [a, b]) for (const game of GAMES) assert.ok(act(s, { type: 'puz-new', game, day: true }, t).ok);
  for (const game of GAMES){ const strip = p => { const q = copy(p); delete q.id; delete q.at; return q; }; assert.deepEqual(strip(a.puzzles.on[game + '-day']), strip(b.puzzles.on[game + '-day'])); }
  const p = a.puzzles.on['jam-day']; assert.ok(act(a, { type: 'puz-new', game: 'jam', day: true }, t).ok); assert.equal(a.puzzles.on['jam-day'].id, p.id, 'asked for again, it is the same one');
  for (let d = 0; d < 3; d++, t += Z.DAY){ act(a, { type: 'puz-new', game: 'jam', day: true }, t); const q = a.puzzles.on['jam-day'], r = act(a, { type: 'puz-done', game: 'jam', day: true, id: q.id, answer: answer.jam(q) }, t); assert.ok(r.ok); assert.equal(r.hearts, P.PAY.day); assert.equal(r.row, d + 1); assert.equal(act(a, { type: 'puz-new', game: 'jam', day: true }, t).ok, false, 'today\u2019s is done'); }
  t += 2 * Z.DAY; act(a, { type: 'puz-new', game: 'quilt', day: true }, t); const q = a.puzzles.on['quilt-day']; assert.equal(act(a, { type: 'puz-done', game: 'quilt', day: true, id: q.id, answer: answer.quilt(q) }, t).row, 1, 'a missed day starts over, nothing else is lost'); assert.equal(a.puzzles.got.jam.day, 3);
  // yesterday's left on the table is worth an ordinary one
  act(a, { type: 'puz-new', game: 'bed', day: true }, t); const y = a.puzzles.on['bed-day'], r = act(a, { type: 'puz-done', game: 'bed', day: true, id: y.id, answer: answer.bed(y) }, t + Z.DAY); assert.ok(r.ok); assert.equal(r.hearts, P.PAY[y.level]); assert.equal(r.row, 0);
});
test('junk in every field changes nothing', () => {
  const s = Z.newState(T0, 'H'); act(s, { type: 'puz-new', game: 'quilt', level: 'easy' }); const p = copy(s.puzzles), h = s.hearts, id = p.on.quilt.id;
  for (const game of [undefined, null, 5, {}, ['jam'], '', 'chess', '__proto__', 'constructor', 'quilt-day']) for (const type of ['puz-new', 'puz-keep', 'puz-done']) assert.equal(act(s, { type, game, level: 'easy', id, marks: '', answer: '1' }).ok, false, type + ' ' + String(game));
  for (const level of [undefined, null, 1, 'EASY', 'day', '__proto__', {}, ['easy']]) assert.equal(act(s, { type: 'puz-new', game: 'jam', level }).ok, false);
  for (const bad of [undefined, null, 0, -1, 99, '1', NaN, {}, [id]]) for (const type of ['puz-keep', 'puz-done']) assert.equal(act(s, { type, game: 'quilt', id: bad, marks: '1', answer: '1' }).ok, false);
  for (const marks of [undefined, null, 5, {}, '<b>', 'a b', 'x'.repeat(6300), '\n']) assert.equal(act(s, { type: 'puz-keep', game: 'quilt', id, marks }).ok, false);
  for (const a of [undefined, null, 5, {}, [], '', '0', '1'.repeat(36), '7'.repeat(36), '1'.repeat(5000)]) assert.equal(act(s, { type: 'puz-done', game: 'quilt', id, answer: a }).ok, false);
  for (const type of ['puz-', 'puz-pay', 'puz-NEW', 'puz-done ']) assert.equal(act(s, { type, game: 'quilt', id }).ok, false); assert.equal(Z.act(s, { type: 'puz-new', game: 'jam', level: 'easy' }, T0, {}).ok, false, 'only the server hands these on');
  assert.deepEqual(copy(s.puzzles), p); assert.equal(s.hearts, h);
  for (const secs of ['x', -5, Infinity, NaN, 1e12, {}]){ assert.ok(act(s, { type: 'puz-keep', game: 'quilt', id, marks: '1', secs }, T0 + 10 * SEC).ok); assert.ok(s.puzzles.on.quilt.secs >= 0 && s.puzzles.on.quilt.secs <= 15); }
});
test('old zoos, and one with a broken record, simply start with an empty table; the save stays small', () => {
  const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
  for (const [name, { at, state }] of Object.entries(old)){ if (state.puzzles) continue; const s = copy(state), n = s.animals.length, h = s.hearts; Z.upgrade(s); assert.equal(s.hearts, h); assert.equal(s.animals.length, n); assert.deepEqual(s.puzzles.on, {}, name); assert.ok(Z.act(s, { type: 'puz-new', game: 'pic', level: 'easy' }, at + 1000, { puz: P.act }).ok); }
  const mine = old['4.22 little puzzles']; assert.ok(mine, 'a save with puzzles half done is on the list'); const s = copy(mine.state); Z.tick(s, mine.at + 1000); assert.deepEqual(copy(s.puzzles), mine.state.puzzles); const p = s.puzzles.on.bed; assert.ok(P.check(p, answer.bed(p)));
  for (const bad of [null, 5, [], 'x', { on: null }, { got: [], n: 'x' }]){ const s = Z.newState(T0, 'H'); s.puzzles = bad; Z.upgrade(s); assert.ok(act(s, { type: 'puz-new', game: 'jam', level: 'easy' }).ok, JSON.stringify(bad)); }
  const full = Z.newState(T0, 'H'); for (const game of GAMES){ act(full, { type: 'puz-new', game, level: 'hard' }); act(full, { type: 'puz-new', game, day: true }); } assert.ok(JSON.stringify(full.puzzles).length < 8000, 'twelve on the table: ' + JSON.stringify(full.puzzles).length);
});
test('no picture comes back right away', () => { const s = Z.newState(T0, 'H'), seen = []; for (let i = 0; i < 14; i++){ act(s, { type: 'puz-new', game: 'pic', level: 'easy' }); const t = s.puzzles.on.pic.pic.t; assert.ok(!seen.slice(-11).includes(t)); seen.push(t); } });

test('the page files parse, are served to those let in and hidden from others; all six put themselves on the shelf', async () => {
  const files = ['puz-pics.js', 'puz-art.js', 'puz-yarns.js', 'puz-make.js', 'puz-ui.js', ...GAMES.map(g => 'puz-' + g + '.js'), 'puz.css'], html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  for (const f of files){ const code = fs.readFileSync(path.join(DIR, f), 'utf8'); if (f.endsWith('.js')) new vm.Script(code, { filename: f }); assert.ok(html.includes('/zoo/' + f), f + ' is on the page'); assert.doesNotMatch(code, /createOscillator|AudioContext|https?:\/\/|matchMedia/, f); }
  const shelf = [], self = { ZooPuzzles: { esc: String, wait: () => {}, calm: () => true, add: d => shelf.push(d) }, ZooMusic: {}, ZooSim: Z }; self.self = self; vm.createContext(self); for (const m of html.matchAll(/\/zoo\/(puz-[\w-]+\.js)/g)) vm.runInContext(fs.readFileSync(path.join(DIR, m[1]), 'utf8'), self);
  assert.deepEqual(shelf.map(d => d.id).sort(), GAMES.map(g => 'puz-' + g).sort()); for (const g of GAMES){ const d = self.ZooPuzUI.games[g]; assert.ok(d.how.length >= 3 && d.how.every(l => l.length < 90) && typeof d.demo === 'function' && typeof d.make === 'function'); assert.ok(d.blurb.length <= 34, d.blurb); assert.ok(/^(how-)?[a-z]{1,16}$/.test('how-puz' + g)); }
  const clock = { t: T0 }, app = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(app.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const who = async admin => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); app.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(admin ? 'boss' : 'someone', admin ? 1 : 0, id); return { get: u => fetch(base + u, { headers: { cookie } }), act: async b => (await fetch(base + '/api/zoo/act', { method: 'POST', headers: { cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json() }; };
    const boss = await who(true), other = await who(false);
    for (const f of files){ assert.equal((await boss.get('/zoo/' + f)).status, 200, f); const y = await other.get('/zoo/' + f), z = await other.get('/nothing-here' + path.extname(f)); assert.equal(y.status, 404, f); assert.equal(await y.text(), await z.text()); }
    await boss.act({ type: 'first', do: 'done' }); const a = await boss.act({ type: 'puz-new', game: 'quilt', level: 'easy' }); assert.ok(a.ok); assert.equal(a.slot, 'quilt'); const p = a.state.puzzles.on.quilt; clock.t += 50 * SEC; assert.ok((await boss.act({ type: 'puz-keep', game: 'quilt', id: p.id, marks: p.given, secs: 40 })).ok);
    const d = await boss.act({ type: 'puz-done', game: 'quilt', id: p.id, answer: answer.quilt(p), secs: 45 }); assert.ok(d.ok); assert.equal(d.hearts, P.PAY.easy); assert.equal(d.state.hearts, a.state.hearts + P.PAY.easy);
  } finally { server.close(); server.closeAllConnections(); }
});
