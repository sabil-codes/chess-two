// The zoo's word games (server/zoo-words.js and its lists, zoo/words*.js): every puzzle can be solved, a board of baskets has exactly
// one answer, nothing that was not solved is paid, no answer reaches the page before the end, and an old zoo loses nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');
const W = require('../server/zoo-words.js');

const DIR = path.join(__dirname, '..', 'zoo'), T0 = Date.parse('2027-01-05T15:00:00Z'), LEVELS = W.LEVELS, copy = v => JSON.parse(JSON.stringify(v));
const lines = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'zoo-words', f), 'utf8').trim().split('\n').filter(l => l[0] !== '#');
const act = (s, a, t = T0) => Z.act(s, a, t, { words: W.act });
const zoo = (t = T0) => Z.newState(t, 'H'), made = (g, level, n) => W.game(g).make(Z.rng(g + level + n), level, []);
const slot = (s, g, mode, level) => mode === 'day' ? s.words.g[g].day : s.words.g[g].free[level];

// how a player who knows the answer would play: the moves for each game
const SOLVE = {
  bloom: q => [{ do: 'guess', word: q.w }],
  baskets: q => q.groups.slice(0, 3).map(g => ({ do: 'guess', words: g.w })),
  stones: q => { const S = W.game('stones'), out = []; let w = q.a; while (w !== q.b && out.length < 20){ w = S.next(w, q.b); out.push({ do: 'step', word: w }); } return out; },
  wheel: q => W.game('wheel').words(q.ring + q.hub, q.hub).everyday.map(word => ({ do: 'word', word })),
  ribbons: q => q.cells.map(cells => ({ do: 'trace', cells })),
  crossing: q => [{ do: 'fill', text: q.grid }],
};
function solve(s, game, mode, level, t = T0){
  assert.ok(act(s, { type: 'word-open', game, mode, level }, t).ok); let r;
  for (const m of SOLVE[game](slot(s, game, mode, level).q)){ r = act(s, { type: 'word-move', game, mode, level, ...m }, t); assert.ok(r.ok && !r.out.bad && !r.out.miss, game + ' ' + JSON.stringify([m, r.out, r.error])); if (r.out.over) break; }
  assert.equal(r.out.over, 'won', game + ' ' + mode + ' ' + level); return r;
}

test('the lists are sound: spelling, sizes, doubles, and nothing rude among the answers', () => {
  const [a, b, c] = lines('bloom.txt').map(l => l.split(' ')), all = [...a, ...b, ...c]; assert.ok(all.length > 1200); assert.equal(new Set(all).size, all.length); for (const w of all) assert.match(w, /^[a-z]{5}$/);
  for (const l of W.game('bloom').pool('hard')) assert.ok(W.known(l), l);
  const cats = lines('groups.txt').map(l => l.split('|')); assert.ok(cats.length > 450); assert.equal(new Set(cats.map(x => x[2] + x[3].split(' ')[0])).size, cats.length);
  for (const [lev, top, name, w] of cats){ const l = w.split(' '); assert.match(lev, /^[1-4]$/); assert.ok(top && name.length < 50, name); assert.ok(l.length >= 5, name); assert.equal(new Set(l).size, l.length, name); for (const x of l) assert.match(x, /^[A-Z]{2,12}$/, name); }
  for (const t of W.game('ribbons').themes()){ assert.ok(t.words.length >= 10, t.name); assert.equal(new Set(t.words).size, t.words.length, t.name); for (const w of t.words) assert.match(w, /^[a-z]{3,11}$/); }
  const bank = W.game('crossing').bank(); assert.ok(bank.length > 550); assert.equal(new Set(bank.map(x => x.w)).size, bank.length); for (const x of bank){ assert.ok(x.c.length <= 62, x.c); assert.doesNotMatch(x.c.toLowerCase(), new RegExp('\\b' + x.w + '\\b'), 'a clue may not hold its answer: ' + x.w); }
  const seen = [...all, ...cats.flatMap(x => x[3].toLowerCase().split(' ')), ...bank.map(x => x.w), ...W.game('ribbons').themes().flatMap(t => t.words), ...lines('stones.txt').join(' ').replace(/\|/g, ' ').split(' ')];
  for (const w of seen) assert.doesNotMatch(w, /^(death|dead|die|kill|killer|gun|bomb|hate|cancer|corpse|murder|blood|grave|coffin|slave|rape|drunk|fat|ugly|idiot|moron|stupid)$/);
  const S = W.game('stones'); assert.ok(S.good().length > 90); for (const p of S.good()) assert.equal(S.reach(p.a, W.common, 9).get(p.b), p.par, p.a + ' to ' + p.b);
});

test('full bloom: marks are right, also for letters that come twice; hard asks for every clue', () => {
  const B = W.game('bloom');
  for (const [w, g] of [['apple', 'paper'], ['robin', 'robin'], ['geese', 'eerie'], ['sweet', 'eerie'], ['lemon', 'llama'], ['daisy', 'zzzzz'], ['llama', 'label']]){ // against a slow count, by hand
    const left = [...w]; [...g].forEach((c, i) => { if (c === w[i]) left[i] = null; });
    assert.equal(B.marks(w, g), [...g].map((c, i) => { if (c === w[i]) return '2'; const j = left.indexOf(c); if (j < 0) return '0'; left[j] = null; return '1'; }).join(''), w + ' ' + g);
  }
  assert.equal(B.marks('apple', 'paper'), '11210');
  const m = { tries: [['crane', B.marks('scarf', 'crane')]] }; assert.match(B.forgets(m, 'pilot'), /A/); assert.match(B.forgets(m, 'plaza'), /C/); assert.equal(B.forgets(m, 'scarf'), null);
  const s = zoo(); act(s, { type: 'word-open', game: 'bloom', mode: 'free', level: 'normal' }); const go = a => act(s, { type: 'word-move', game: 'bloom', mode: 'free', level: 'normal', ...a }), q = slot(s, 'bloom', 'free', 'normal').q;
  assert.equal(go({ do: 'guess', word: 'zzzzz' }).out.bad, 'word'); assert.equal(go({ do: 'show' }).out.bad, 'early');
  const wrong = ['pilot', 'crane', 'dusky', 'whelk', 'fjord', 'gumbo', 'vixen'].filter(w => w !== q.w && W.known(w)).slice(0, 6); wrong.forEach((w, i) => assert.equal(!!go({ do: 'guess', word: w }).out.last, i === 5)); assert.equal(go({ do: 'guess', word: wrong[0] }).out.bad, 'full');
  assert.equal(go({ do: 'more' }).out.more, true, 'running out is not the end'); const r = go({ do: 'guess', word: q.w }); assert.equal(r.out.over, 'won'); assert.equal(r.view.stars, 1);
});

// another way to count, slower and simpler than the game's own: every group of four that some line of the bank allows, then every way to cover the board
function count(words){
  const B = W.game('baskets').bank(), fours = new Set();
  for (const c of B.cats){ const m = words.map((w, i) => i).filter(i => c.all.has(words[i])); for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) for (let d = b + 1; d < m.length; d++) for (let e = d + 1; e < m.length; e++) fours.add(1 << m[a] | 1 << m[b] | 1 << m[d] | 1 << m[e]); }
  const l = [...fours]; let n = 0; const go = (from, used, k) => { if (k === 4){ n++; return; } for (let i = from; i < l.length; i++) if (!(l[i] & used)) go(i + 1, used | l[i], k + 1); }; go(0, 0, 0); return n;
}
for (const level of LEVELS) test('four baskets, ' + level + ': 250 boards, each with sixteen words and exactly one answer', () => {
  const B = W.game('baskets'), past = [], boards = new Set();
  for (let i = 0; i < 250; i++){
    const q = B.make(Z.rng('b' + level + i), level, past.slice(-B.memory)), words = q.groups.flatMap(g => g.w); past.push(...B.keys(q));
    assert.equal(new Set(words).size, 16); assert.deepEqual(q.order.slice().sort(), words.slice().sort()); assert.equal(count(words), 1, words.join(' ')); assert.equal(new Set(q.groups.map(g => g.n)).size, 4); boards.add(words.slice().sort().join());
  }
  assert.equal(boards.size, 250);
});

test('stones, wheels, ribbons and crosswords: many of each, all fair', () => {
  const S = W.game('stones'), G = W.game('wheel'), R = W.game('ribbons'), C = W.game('crossing');
  for (const level of LEVELS) for (let i = 0; i < 25; i++){
    const a = made('stones', level, i); assert.ok(a.par >= 3 && a.par <= 8); assert.equal(S.reach(a.a, W.common, 9).get(a.b), a.par);
    const b = made('wheel', level, i), l = G.words(b.ring + b.hub, b.hub), most = l.everyday.reduce((n, w) => n + G.points(w), 0); assert.equal(new Set(b.ring + b.hub).size, 7); assert.ok(b.goal <= most * 0.6, 'not every word is needed'); assert.ok(l.everyday.some(w => new Set(w).size === 7)); assert.ok(l.everyday.length >= 18);
    const c = made('ribbons', level, i), used = c.cells.flat(); assert.equal(used.length, c.W * c.H); assert.equal(new Set(used).size, used.length, 'every letter once'); c.words.forEach((w, k) => { assert.equal(c.cells[k].map(x => c.grid[x]).join(''), w); c.cells[k].forEach((x, j) => j && assert.ok(R.next(c.cells[k][j - 1], x, c.W))); assert.equal(R.places([...c.grid], c.W, w), 1, w + ' lies in one place'); });
    const d = made('crossing', level, i), at = new Map(); d.words.forEach(o => o.at.forEach((x, k) => { assert.equal(d.grid[x], o.w[k]); at.set(x, (at.get(x) || 0) + 1); })); assert.ok(d.words.length >= 7 && d.W <= 10 && d.H <= 10);
    // every run of two letters or more in the grid is one of the words: nothing is there by accident
    const runs = []; for (const [n, m, f] of [[d.H, d.W, (y, x) => y * d.W + x], [d.W, d.H, (x, y) => y * d.W + x]]) for (let u = 0; u < n; u++) runs.push(...Array.from({ length: m }, (_, v) => d.grid[f(u, v)]).join('').split('.').filter(x => x.length > 1)); assert.deepEqual(runs.sort(), d.words.map(o => o.w).sort());
    const seen = new Set([0]), edge = [0]; while (edge.length){ const o = d.words[edge.pop()]; d.words.forEach((p, k) => { if (!seen.has(k) && p.at.some(x => o.at.includes(x))){ seen.add(k); edge.push(k); } }); } assert.equal(seen.size, d.words.length, 'it hangs together');
  }
});

test('every game can be won, every day and at every level, and is paid once, up to thirty hearts a day', () => {
  let t = T0; const s = zoo(t); let before = s.hearts, paid = 0;
  for (const g of W.NAMES){ const r = solve(s, g, 'day', undefined, t); paid += r.view.paid; const again = act(s, { type: 'word-move', game: g, mode: 'day', do: 'show' }, t); assert.equal(again.view.over, 'won'); }
  assert.equal(paid, Z.PUZ.cap); assert.equal(s.hearts, before + 30); assert.equal(Z.puzLeft(s, t), 0);
  for (const g of W.NAMES) for (const l of LEVELS){ const r = solve(s, g, 'free', l, t); assert.equal(r.view.paid, 0); assert.ok(r.view.stars >= 1 && r.view.stars <= 3); } assert.equal(s.hearts, before + 30, 'the rest is for fun');
  t += Z.DAY; before = s.hearts; assert.equal(solve(s, 'bloom', 'free', 'hard', t) && slot(s, 'bloom', 'free', 'hard').paid, W.PAY.hard, 'an endless one that was won gives way to a new one'); assert.equal(s.hearts, before + 5);
  assert.equal(solve(s, 'bloom', 'day', undefined, t).view.streak, 2); t += 2 * Z.DAY; assert.equal(solve(s, 'bloom', 'day', undefined, t).view.streak, 1); assert.equal(s.words.g.bloom.streak.best, 2); assert.equal(s.stats['word:bloom'], 7);
});

test('puzPay: whole numbers only, never above the cap, a new day starts over', () => {
  const s = zoo(); Z.upgrade(s); const h = s.hearts; for (const bad of [NaN, Infinity, -5, '9', null, undefined, {}]) assert.equal(Z.puzPay(s, T0, bad), 0); assert.equal(s.hearts, h);
  assert.equal(Z.puzPay(s, T0, 4.9), 4); assert.equal(Z.puzPay(s, T0, 100), 26); assert.equal(Z.puzPay(s, T0, 1), 0); assert.equal(s.hearts, h + 30); assert.equal(Z.puzPay(s, T0 + Z.DAY, 7), 7);
  for (const puz of [undefined, null, 5, [], { day: Z.dayOf(T0), hearts: NaN }, { day: Z.dayOf(T0), hearts: 'x' }]){ const x = zoo(); x.puz = puz; assert.ok(act(x, { type: 'cuddle', id: x.animals[0].id }).ok); const n = x.hearts; assert.equal(Z.puzPay(x, T0, 3), 3); assert.equal(x.hearts, n + 3); }
});

test('the puzzle of the day: the same for everybody, another one each day, and all of two months can be solved', () => {
  const tools = { rng: Z.rng }, first = Z.dayOf(T0), seen = {};
  for (const g of W.NAMES){ seen[g] = new Set(); for (let d = 0; d < 60; d++){ const q = W.daily(g, first + d, tools); seen[g].add(JSON.stringify(q)); const s = zoo(), at = T0 + d * Z.DAY; if (d % 6 === 0) solve(s, g, 'day', undefined, at), assert.deepEqual(slot(s, g, 'day').q, q); } assert.ok(seen[g].size >= 50, g); }
  const from = first - first % 60, names = []; for (let d = from; d < from + 60; d++) names.push(W.daily('baskets', d, tools).groups.map(x => x.k)); for (let i = 10; i <= 60; i++) assert.equal(new Set(names.slice(i - 10, i).flat()).size, 40, 'no basket comes back within ten days');
});

test('a game in progress waits, on its own for each level; the daily one over midnight too', () => {
  const s = zoo(), open = (mode, level, t = T0, fresh) => act(s, { type: 'word-open', game: 'bloom', mode, level, fresh }, t).view, guess = (mode, level, w, t = T0) => act(s, { type: 'word-move', game: 'bloom', mode, level, do: 'guess', word: w }, t);
  const w = ['pilot', 'dusky', 'gumbo']; open('free', 'easy'); guess('free', 'easy', w[0]); open('free', 'hard'); open('day'); const late = Date.parse('2027-01-06T04:50:00Z'); open('day', undefined, late); const day = guess('day', undefined, w[1], late).view.day;
  assert.deepEqual(open('free', 'easy').tries.map(x => x[0]), [w[0]]); assert.equal(open('free', 'hard').tries.length, 0);
  assert.equal(open('day', undefined, late + 3e6).day, day, 'still yesterday\u2019s'); assert.equal(open('day', undefined, late + 6 * 36e5).day, day + 1);
  const no = open('free', 'easy').no; assert.equal(open('free', 'easy', T0 + 1e9, true).no, no + 1, 'a new one when it is asked for');
  const kept = copy(s), r = act(kept, { type: 'word-open', game: 'bloom', mode: 'free', level: 'easy' }, T0 + 1e9 + 1); assert.equal(r.view.no, no + 1);
});

test('endless: no word, basket or theme comes back soon', () => {
  const s = zoo(), words = [], groups = []; for (let i = 0; i < 90; i++){ act(s, { type: 'word-open', game: 'bloom', mode: 'free', level: 'easy', fresh: true }); words.push(slot(s, 'bloom', 'free', 'easy').q.w); act(s, { type: 'word-open', game: 'baskets', mode: 'free', level: 'normal', fresh: true }); groups.push(slot(s, 'baskets', 'free', 'normal').q.groups.map(g => g.k)); }
  assert.equal(new Set(words).size, 90); for (let i = 12; i < 90; i++) for (const k of groups[i]) assert.ok(!groups.slice(i - 4, i).flat().includes(k)); assert.ok(JSON.stringify(s.words).length < 30000, 'the save stays small');
});

test('an update keeps every puzzle: a saved zoo with games half played goes on where it was, also when the lists have changed', () => {
  const { at, state } = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'))['4.22 word games'], s = copy(state); Z.tick(s, at + 1000); assert.deepEqual(copy(s.words), state.words); assert.deepEqual(copy(s.puz), state.puz);
  const go = a => act(s, a, at + 2000).view, x = go({ type: 'word-open', game: 'baskets', mode: 'free', level: 'normal' }); assert.equal(x.done.length, 1); assert.equal(x.words.length, 12); assert.equal(go({ type: 'word-open', game: 'bloom', mode: 'free', level: 'easy' }).tries[0][0], 'zebra'); assert.equal(go({ type: 'word-open', game: 'ribbons', mode: 'day' }).done.length, 1);
  // a puzzle whose words are in no list any more is still whole
  const b = s.words.g.bloom.free.easy.q; b.w = 'qwert'; const r = act(s, { type: 'word-move', game: 'bloom', mode: 'free', level: 'easy', do: 'guess', word: 'qwert' }, at + 3000); assert.equal(r.out.over, 'won');
});

test('junk in every field: never an exception, never a heart', () => {
  const s = zoo(), r = Z.rng('junk'), any = l => l[Math.floor(r() * l.length)], h = s.hearts;
  const J = [undefined, null, NaN, -1, 0, 1, 3, 1.5, 1e300, '', 'constructor', '__proto__', 'day', 'free', 'easy', 'bloom', 'ribbons', [], {}, [1, 2, 3], ['A', 'B', 'C', 'D'], [0, 0, 0], true, 'a'.repeat(3000), 'crane', { length: 4 }, Array(99).fill(0)];
  for (const g of W.NAMES) for (const l of LEVELS) act(s, { type: 'word-open', game: g, mode: 'free', level: l });
  for (let i = 0; i < 6000; i++){ const a = { type: any(['word-open', 'word-move', 'word-move', 'word-move', 'word-', 'word-pay']), game: r() < 0.8 ? any(W.NAMES) : any(J), mode: r() < 0.8 ? any(['day', 'free']) : any(J), level: r() < 0.8 ? any(LEVELS) : any(J), do: r() < 0.8 ? any(['guess', 'step', 'back', 'word', 'trace', 'fill', 'check', 'hint', 'more']) : any(J) }; for (const k of ['word', 'words', 'cells', 'cell', 'text', 'fresh']) if (r() < 0.6) a[k] = any(J); const x = act(s, a); assert.equal(typeof x.ok, 'boolean'); if (!x.ok) assert.equal(typeof x.error, 'string'); JSON.stringify(x); }
  assert.ok(s.hearts - h <= 30); assert.equal(act(s, { type: 'word-move', game: 'bloom', mode: 'free', level: 'easy', do: 'win', over: 'won', paid: 30 }).ok, false);
  for (const bad of [null, 5, [], 'x', { g: 7 }, { g: { bloom: 9, baskets: [], stones: { day: 5, free: 3, no: 'x', past: {}, streak: 1 } } }]){ const o = zoo(); o.words = bad; for (const g of W.NAMES) assert.ok(act(o, { type: 'word-open', game: g, mode: 'free', level: 'easy' }).ok); W.hide(o); }
  assert.equal(Z.act(zoo(), { type: 'word-open', game: 'bloom', mode: 'day' }, T0).ok, false, 'the page alone has no puzzles');
});

test('the server: the page never gets an answer, other people get the usual 404, a visitor sees none of it', async () => {
  const clock = { t: T0 }, app = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(app.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const who = async admin => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); app.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(admin ? 'boss' : 'someone', admin ? 1 : 0, id); return { id, get: u => fetch(base + u, { headers: { cookie } }), act: async b => { const x = await fetch(base + '/api/zoo/act', { method: 'POST', headers: { cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(b) }); return x.text(); } }; };
    const boss = await who(true), other = await who(false); await boss.act({ type: 'first', do: 'done' });
    const secret = g => { const p = JSON.parse(app.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(boss.id).state).words.g[g].day.q; return p; };
    const tells = { bloom: q => ['"' + q.w + '"'], baskets: q => q.groups.map(g => JSON.stringify(g.w)).concat(q.groups.map(g => JSON.stringify(g.n))), ribbons: q => q.words.map(w => '"' + w + '"').concat(JSON.stringify(q.cells[0])), crossing: q => [q.grid].concat(q.words.map(o => '"' + o.w + '"')), stones: () => [], wheel: q => [JSON.stringify(W.game('wheel').words(q.ring + q.hub, q.hub).everyday.slice(0, 2)).slice(1, -1)] };
    for (const g of W.NAMES){ const r = JSON.parse(await boss.act({ type: 'word-open', game: g, mode: 'day' })), text = JSON.stringify([r.view, r.state.words]); assert.ok(r.ok, r.error); for (const x of tells[g](secret(g))) assert.ok(!text.includes(x), g + ' gives away ' + x); assert.equal(r.state.words.g[g].day.how, 'on'); assert.equal(r.state.words.g[g].day.q, undefined); }
    const all = await (await boss.get('/api/zoo/state')).text(); assert.ok(!all.includes('"q":')); assert.ok(!JSON.stringify(JSON.parse(all).state.words).includes('"past"')); // the house has an undo list of that name
    const w = secret('bloom').w, won = JSON.parse(await boss.act({ type: 'word-move', game: 'bloom', mode: 'day', do: 'guess', word: w })); assert.equal(won.view.over, 'won'); assert.equal(won.view.paid, 6); assert.equal(won.state.words.g.bloom.day.stars, 3);
    for (const f of ['words-art.js', 'words.js', 'words-play.js', 'words-music.js', 'words.css']){ assert.equal((await boss.get('/zoo/' + f)).status, 200, f); assert.equal((await other.get('/zoo/' + f)).status, 404, f); }
    for (const f of ['words.txt', 'groups.txt', 'zoo-words.js']) assert.equal((await boss.get('/zoo/' + f)).status, 404, f + ' stays on the server');
    const s = JSON.parse(app.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(boss.id).state), v = Z.visitView(s); assert.equal(Object.keys((v.words && v.words.g) || {}).length, 0); assert.equal(Z.SAVE_FIELDS.puz, 'own');
  } finally { server.close(); server.closeAllConnections(); }
});

test('the page: the files follow the sound and movement rules, and the tune can be played', () => {
  for (const f of ['words-art.js', 'words.js', 'words-play.js', 'words-music.js']){ const code = fs.readFileSync(path.join(DIR, f), 'utf8'); assert.doesNotMatch(code, /createOscillator|AudioContext|https?:\/\/|matchMedia/, f); assert.doesNotMatch(code, /\u2014|\u2013/, f); }
  const root = { ZooMusic: { PIECES: {} } }; new Function('self', fs.readFileSync(path.join(DIR, 'words-music.js'), 'utf8'))(root); const p = root.ZooMusic.PIECES.puzzle; assert.ok(p.loop);
  for (const q of p.parts){ const bars = q.mel.split('|').map(b => b.trim().split(/\s+/)); assert.equal(bars.length, q.chords.length); for (const b of bars){ assert.equal(b.length, 8); for (const n of b) assert.match(n, /^(-|_|[A-G][#b]?[2-5])$/); } for (const c of q.chords) assert.match(c, /^[A-G][#b]?(m|7|maj7|m7|sus|add9|6|7sus)?(\/[A-G][#b]?)?$/); }
});

test('the pictures: one for each game, whole dots of solid colour, room at every edge, and hills that meet', () => {
  const A = require('../zoo/words-art.js'); assert.deepEqual(A.ids.slice().sort(), W.NAMES.slice().sort());
  for (const id of A.ids){
    const d = A.dots(id), used = new Map(); let n = 0; assert.deepEqual([d.w, d.h], [84, 72]);
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++){ const c = d.at(x, y); if (!c) continue; n++; assert.match(c, /^#[0-9a-f]{6}$/, id); used.set(c, (used.get(c) || 0) + 1); }
    assert.ok(n > 1200, id + ' ' + n); assert.ok(used.size >= 6 && used.size <= 32, id + ' ' + used.size); assert.equal(A.dots(id), d, 'kept');
  }
  const S = A.hillDots(338), top = x => { let y = 0; while (y < S.h && !S.at(x, y)) y++; return y; }; assert.ok(Math.abs(top(0) - top(S.w - 1)) <= 1); for (let x = 0; x < S.w; x++) assert.ok(S.at(x, S.h - 1));
});
