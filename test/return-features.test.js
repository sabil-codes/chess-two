// The daily puzzle, the ranked ladder, daily quests, streaks and the card after a game
// (server/daily.js, server/ladder.js, server/quests.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const L = require('../server/ladder.js');
const Q = require('../server/quests.js');
const D = require('../server/daily.js');

const open = new Set();
test.after(() => { for (const s of open){ s.close(); s.closeAllConnections(); } }); // a failed test must not keep the run waiting
const at = (day, h = 12) => Date.parse(day + 'T00:00:00Z') + (5 + h) * 36e5; // h hours into a site day
// a real account through the site's own guest sign-in, given a name we can read in the results
async function named(a, base, name){
  const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
  a.db.prepare('UPDATE users SET username = ? WHERE id = ?').run(name, id);
  const call = (m, u, b) => fetch(base + u, { method: m, headers: { 'content-type': 'application/json', cookie }, body: b && JSON.stringify(b) }).then(async x => ({ status: x.status, json: await x.json().catch(() => null) }));
  return { id, name, cookie, get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) };
}
async function start(day = '2027-01-04'){
  const clock = { t: at(day) };
  const a = createApp({ dbPath: ':memory:', community: false, storyMinMs: 0, now: () => clock.t });
  const server = http.createServer(a.app);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      return { status: res.status, json: await res.json().catch(() => null) };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) };
  };
  const player = async name => { const c = client(); return Object.assign(c, await named(a, base, name)); };
  return { ...a, clock, client, player, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
// today's puzzle with its answer, as launches the page would send
function answer(t){
  const pz = D.pick(t.db, Q.siteDay(t.clock.t), t.clock.t), moves = [];
  let g = P.setupPuzzleGame(E, pz);
  for (let k = 0; k < pz.solution.length; k++){
    const m = P.cleanMove(pz.solution[k].at === undefined ? pz.solution[k] : { i: pz.solution[k].i, x: g.pieces[pz.solution[k].at].x, y: g.pieces[pz.solution[k].at].y }); moves.push(m);
    const r = D.judge(pz, moves); g = r.game;
  }
  return { pz, moves, wrong: D.playLine(pz, pz.wrong[0].line).steps.filter(s => s.side === (pz.turn || 'w')).map(s => s.move) };
}
let gid = 0;
function game(t, w, b, winner, extra = {}){
  const { recordGame } = require('../server/ratings.js'), row = id => t.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const u = p => { const r = row(p.id); return { id: r.id, username: r.username, elo: Math.round(r.elo_turns) }; };
  const rec = Object.assign({ id: 'g' + ++gid, mode: 'turns', rated: true, white: u(w), black: u(b), winner, reason: 'Checkmate.', rulesVersion: 1, params: {}, seed: 1, countdown: 0,
    moves: ['w', 'b', 'w', 'b'].map((s, t0) => ({ t: t0, s, r: { k: 'l' } })), ticks: 1, startedAt: t.clock.t - 5 * 60000, endedAt: t.clock.t, swing: { low: 0, high: 0 } }, extra);
  recordGame(t.db, rec); Q.onGame(t.db, rec, t.clock.t);
  return rec;
}

test('the site day turns over at 05:00 UTC, for everyone at once', () => {
  assert.equal(Q.siteDay(Date.parse('2027-01-05T04:59:59Z')), '2027-01-04');
  assert.equal(Q.siteDay(Date.parse('2027-01-05T05:00:00Z')), '2027-01-05');
  assert.equal(Q.dayStart('2027-01-05'), Date.parse('2027-01-05T05:00:00Z'));
});

test('daily puzzle: the pick is stable, follows the week\u2019s tiers and does not repeat soon', async () => {
  const t = await start(), seen = [];
  for (let i = 0; i < 56; i++){
    const day = Q.dayOf(Q.dayIx('2027-01-04') + i), p = D.pick(t.db, day, 0);
    assert.equal(D.pick(t.db, day, 0).id, p.id, 'same puzzle all day');
    assert.equal(p.tier, D.WEEK[new Date(day + 'T00:00:00Z').getUTCDay()], day);
    assert.ok(!seen.slice(-21).includes(p.id), day + ' repeats ' + p.id);
    seen.push(p.id);
  }
  await t.stop();
});

test('daily puzzle: five tries, marks, the board, and no peeking on the Puzzles page', async () => {
  const t = await start(), ann = await t.player('ann'), ben = await t.player('ben');
  const d0 = (await ann.get('/api/daily')).json;
  assert.equal(d0.result, null); assert.equal(d0.puzzle, undefined, 'no position before Start'); assert.equal(d0.number, 15);
  const { pz, moves, wrong } = answer(t);
  assert.equal((await ann.post('/api/daily/try', { moves })).status, 400, 'Start first');
  const s = (await ann.post('/api/daily/start')).json;
  assert.equal(s.puzzle.id, pz.id); assert.equal(s.puzzle.solution, undefined); assert.equal(s.hint, '');
  assert.equal((await ann.post(`/api/puzzles/${pz.id}/solution`)).status, 409, 'the answer is closed');
  assert.equal((await ann.post(`/api/puzzles/${pz.id}/try`, { moves })).status, 409, 'no rehearsal');
  assert.equal((await ann.get('/api/puzzles')).json.daily, pz.id, 'the Puzzles page knows which one is closed');
  assert.equal((await ann.post('/api/daily/solution')).status, 403);
  t.clock.t += 60000;
  let r = (await ann.post('/api/daily/try', { moves: wrong })).json;
  assert.equal(r.status, 'failed'); assert.match(r.mark, /^[ry]$/); assert.equal(r.result.tries, 1); assert.equal(r.hint, '');
  r = (await ann.post('/api/daily/try', { moves: wrong })).json; assert.equal(r.hint, D.hintsOf(pz)[0], 'a hint after two tries');
  t.clock.t += 30000;
  r = (await ann.post('/api/daily/try', { moves })).json;
  assert.equal(r.result.status, 'solved'); assert.equal(r.result.tries, 3); assert.equal(r.result.time, 90000); assert.equal(r.mark, 'g');
  assert.equal(r.xp, 25); assert.equal(r.board.place, 1); assert.equal(r.streak.days, 1);
  assert.equal((await ann.post('/api/daily/try', { moves })).status, 400, 'once a day');
  assert.equal((await ann.post('/api/daily/solution')).status, 200);
  assert.equal((await ann.post(`/api/puzzles/${pz.id}/solution`)).status, 200, 'open again once you have finished');
  assert.ok((await ann.get('/api/puzzles')).json.solved.includes(pz.id), 'solved in the catalog too');
  // Ben solves it first try: fewer tries beats an earlier finish
  await ben.post('/api/daily/start'); t.clock.t += 600000;
  r = (await ben.post('/api/daily/try', { moves })).json;
  assert.deepEqual(r.board.top.map(x => [x.username, x.tries]), [['ben', 1], ['ann', 3]]);
  assert.deepEqual(r.board.spread, [1, 0, 1, 0, 0, 0]);
  // simulated players are never on this board
  const bot = await t.player('simmy'); t.db.prepare('UPDATE users SET is_bot = 1 WHERE id = ?').run(bot.id);
  t.db.prepare("INSERT INTO daily_results (day, user_id, started_at, marks, status, time_ms) VALUES ('2027-01-04', ?, 0, 'g', 'solved', 1)").run(bot.id);
  const b = (await ann.get('/api/daily')).json.board; assert.equal(b.players, 2); assert.equal(b.top.length, 2);
  await t.stop();
});

test('daily puzzle: five misses end the day kindly: the answer opens and the streak still counts', async () => {
  const t = await start(), ann = await t.player('ann'), { wrong } = answer(t);
  await ann.post('/api/daily/start');
  let r; for (let i = 0; i < 5; i++) r = (await ann.post('/api/daily/try', { moves: wrong })).json;
  assert.equal(r.result.status, 'missed'); assert.equal(r.result.tries, 5); assert.equal(r.xp, 10); assert.equal(r.streak.days, 1); assert.ok(r.streak.playedToday);
  assert.equal(r.board.place, null); assert.equal(r.board.spread[5], 1);
  assert.equal((await ann.post('/api/daily/solution')).json.status, 'solved');
  // the next day has another puzzle and yesterday's is named
  t.clock.t += 864e5;
  const d = (await ann.get('/api/daily')).json;
  assert.equal(d.result, null); assert.equal(d.number, 16); assert.equal(d.yesterday.number, 15);
  assert.equal((await ann.post('/api/daily/try', { moves: wrong, day: '2027-01-04' })).status, 409, 'a page left open overnight is told');
  await t.stop();
});

test('daily puzzle: leaving a longer line half way uses the try; a refused launch is free', async () => {
  // find a day whose puzzle takes two moves
  const t = await start(); let k = 0;
  while (D.pick(t.db, Q.siteDay(t.clock.t), 0).moves < 2 && k++ < 60) t.clock.t += 864e5;
  const ann = await t.player('ann'), { pz, moves } = answer(t); assert.equal(pz.moves, 2);
  await ann.post('/api/daily/start');
  let r = (await ann.post('/api/daily/try', { moves: [{ i: 0, x: -20, y: -20 }] })).json;
  if (r.status === 'illegal') assert.equal(r.result.tries, 0);
  else { t.db.prepare("UPDATE daily_results SET marks = '', line = ''").run(); }
  r = (await ann.post('/api/daily/try', { moves: moves.slice(0, 1) })).json;
  assert.equal(r.status, 'continue'); assert.equal(r.result.tries, 0);
  assert.equal((await ann.post('/api/daily/start')).json.line.length, 1, 'a reload keeps the line');
  r = (await ann.post('/api/daily/try', { moves: moves.slice(0, 1) })).json;
  assert.equal(r.result.tries, 1, 'starting over used the try'); assert.equal(r.result.marks, 'y');
  r = (await ann.post('/api/daily/try', { moves })).json;
  assert.equal(r.result.status, 'solved'); assert.equal(r.result.tries, 2);
  await t.stop();
});

test('daily puzzle: visitors without an account can play, and get the answer after five tries', async () => {
  const t = await start(), c = t.client(), { moves, wrong } = answer(t);
  assert.ok((await c.post('/api/daily/start')).json.puzzle.pieces.length);
  assert.equal((await c.post('/api/daily/solution')).status, 403);
  for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/daily/try', { moves: wrong })).json.misses, i + 1);
  assert.equal((await c.post('/api/daily/solution')).status, 200);
  assert.equal((await c.post('/api/daily/try', { moves })).json.status, 'solved');
  assert.equal((await c.get('/api/daily')).json.board.players, 0, 'only accounts are on the board');
  await t.stop();
});

test('ladder: ranks, and points that follow Elo', () => {
  assert.equal(L.rankOf(0).label, 'Pawn III'); assert.equal(L.rankOf(299).label, 'Pawn I'); assert.equal(L.rankOf(299).next, 'Knight III'); assert.equal(L.rankOf(299).need, 1);
  assert.equal(L.rankOf(1499).next, 'King'); assert.equal(L.rankOf(1730).label, 'King'); assert.equal(L.rankOf(1730).into, 230); assert.equal(L.rankOf(1730).need, null);
  const s = (lp, peak = lp, run = 0) => ({ lp, peak, run });
  assert.deepEqual(L.change(s(50), 1200, 0), { delta: 0, lp: 50, why: ['pawn'] });
  assert.ok(L.change(s(400), 1500, 1).delta > L.change(s(400), 1100, 1).delta, 'a win pays more when Elo says you belong higher');
  assert.ok(L.change(s(500), 1500, 0).delta > L.change(s(500), 1000, 0).delta, 'and a loss costs less');
  assert.equal(L.change(s(605, 610), 900, 0).lp, 600, 'a tier you reached stays');
  assert.equal(L.change(s(650, 950), 900, 0).lp, 900, 'never under the best tier of the season') ;
  assert.ok(L.change(s(700, 700, -3), 1300, 0).why.includes('half')); assert.ok(L.change(s(700, 700, 2), 1300, 1).why.includes('run'));
  for (let lp = 0; lp < 2400; lp += 37) for (let elo = 500; elo < 2600; elo += 90) for (const run of [-5, 0, 5]){
    const w = L.change(s(lp, lp, run), elo, 1).delta, l = L.change(s(lp, lp, run), elo, 0).delta;
    assert.ok(w >= 17 && w <= 45, `win ${w}`); assert.ok(l <= 0 && l >= -26, `loss ${l}`);
  }
});

test('ladder: people settle near their real level instead of climbing for ever', () => {
  let x = 7; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
  const means = [1000, 1200, 1500, 1800].map(elo => {
    let sum = 0; const K = 150;
    for (let k = 0; k < K; k++){ // a season of 150 even games each
      let s = { lp: 0, peak: 0, run: 0 };
      for (let i = 0; i < 150; i++){
        const win = rnd() < .5, c = L.change(s, elo, win ? 1 : 0);
        s = { lp: c.lp, peak: Math.max(s.peak, c.lp), run: win ? Math.max(0, s.run) + 1 : Math.min(0, s.run) - 1 };
      }
      sum += s.lp;
    }
    const mean = sum / K, line = Math.max(0, (elo - 1000) / .6);
    assert.ok(mean > line - 100 && mean < line + 1.4 * L.TIER_LP, `${elo}: settles at ${Math.round(mean)}, line ${Math.round(line)}`);
    return mean;
  });
  for (let i = 1; i < means.length; i++) assert.ok(means[i] > means[i - 1] + 150, 'stronger players end higher: ' + means.map(Math.round));
});

test('ladder: seasons are two months, and dates join up', () => {
  const s1 = L.seasonAt(Date.parse('2026-12-21T12:00:00Z')), s2 = L.seasonAt(Date.parse('2027-02-01T05:00:00Z'));
  assert.equal(s1.n, 1); assert.equal(s1.starts, Date.parse('2026-12-01T05:00:00Z')); assert.equal(s1.ends, s2.starts); assert.equal(s2.n, 2);
  assert.equal(L.seasonAt(Date.parse('2027-02-01T04:59:00Z')).n, 1); assert.equal(L.seasonAt(Date.parse('2028-01-10T00:00:00Z')).n, 7);
});

test('ladder: games move it, trading wins stops paying, a season ends with one payment and a softer start', async () => {
  const t = await start(), ann = await t.player('ann'), ben = await t.player('ben'), others = [];
  for (let i = 0; i < 3; i++) others.push(await t.player('p' + i));
  for (let i = 0; i < 5; i++) game(t, ann, ben, 'w');
  const five = (await ann.get('/api/ladder')).json.me; assert.equal(five.games, 5); assert.ok(five.rank.lp > 150); assert.equal(five.place, 1);
  const g6 = game(t, ann, ben, 'w');
  assert.equal((await ann.get('/api/after-game?id=' + g6.id)).json.ladder.why[0], 'repeat');
  assert.equal((await ann.get('/api/ladder')).json.me.rank.lp, five.rank.lp, 'the 6th game of the day against the same person');
  game(t, ann, others[0], 'w', { rated: false }); assert.equal((await ann.get('/api/ladder')).json.me.games, 5, 'unrated games stay off it');
  for (let i = 0; i < 20; i++){ t.clock.t += 864e5 / 4; game(t, ann, others[i % 3], 'w'); }
  const top = (await ann.get('/api/ladder')).json; assert.ok(top.me.rank.tier >= 1); assert.equal(top.players, 5);
  const coins = t.db.prepare('SELECT coins FROM users WHERE id = ?').get(ann.id).coins;
  t.clock.t = at('2027-02-02');
  const nx = (await ann.get('/api/ladder')).json;
  assert.equal(nx.season.n, 2); assert.equal(nx.paid.length, 1); assert.equal(nx.me.rank.tier, top.me.rank.tier - 1); assert.equal(nx.me.games, 0); assert.equal(nx.top.length, 0);
  assert.equal(t.db.prepare('SELECT coins FROM users WHERE id = ?').get(ann.id).coins, coins + nx.paid[0].coins);
  assert.equal((await ann.get('/api/ladder')).json.paid.length, 0, 'paid once');
  await t.stop();
});

test('ladder: someone with a rating already starts near it; a simulated player gets no row and no place', async () => {
  const t = await start(), ann = await t.player('ann'), sim = await t.player('sim');
  t.db.prepare('UPDATE users SET elo_turns = 1600, games_turns = 40 WHERE id = ?').run(ann.id);
  t.db.prepare('UPDATE users SET is_bot = 1 WHERE id = ?').run(sim.id);
  assert.equal((await ann.get('/api/ladder')).json.me.rank.label, 'Bishop II');
  const g = game(t, ann, sim, 'w');
  const n = (await ann.get('/api/after-game?id=' + g.id)).json; assert.ok(n.ladder.first); assert.ok(n.ladder.delta > 0);
  assert.equal((await ann.get('/api/ladder')).json.players, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM game_notes WHERE user_id = ?').get(sim.id).n, 0);
  await t.stop();
});

test('streaks: freezes cover missed days by themselves and are earned by playing', () => {
  const s = (days, today) => Q.streakOf(days.map(n => Q.dayOf(20000 + n)), Q.dayOf(20000 + today));
  assert.equal(s([], 5).days, 0);
  assert.deepEqual([s([1, 2, 3], 3).days, s([1, 2, 3], 3).playedToday], [3, true]);
  assert.deepEqual([s([1, 2, 3], 4).days, s([1, 2, 3], 4).freezes], [3, 1], 'today is not missed yet');
  assert.deepEqual([s([1, 2, 3], 5).days, s([1, 2, 3], 5).freezes], [3, 0], 'one missed day uses the freeze you start with');
  assert.equal(s([1, 2, 3], 5).week.find(d => d.day === Q.dayOf(20004)).state, 'frozen');
  const over = s([1, 2, 3], 6); assert.deepEqual([over.days, over.ended, over.best], [0, 3, 3]);
  assert.equal(s([1, 2, 4], 4).days, 3); assert.equal(s([1, 2, 5], 5).days, 1);
  assert.equal(s([1, 2, 3, 4, 5], 5).freezes, 2, 'the fifth day earns one');
  assert.equal(s([1, 2, 3, 4, 5, 8], 8).days, 6, 'two freezes cover two days');
  assert.equal(s([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 10).freezes, 2, 'two at most');
});

test('quests: three a day, the same for everyone, never the same quest two days running', () => {
  for (let i = 0; i < 60; i++){
    const a = Q.questsFor(Q.dayOf(20000 + i)), b = Q.questsFor(Q.dayOf(20001 + i));
    assert.equal(a.length, 3); assert.deepEqual(a.map(q => q.slot), [0, 1, 2]);
    a.forEach((q, k) => assert.notEqual(q.id, b[k].id));
    assert.equal(new Set(a.map(q => q.kind === 'dailyFast' ? 'daily' : q.kind)).size, 3, 'three different things');
    assert.ok(!a.some(q => q.friends), 'a quest that needs a friend is only ever a swap');
  }
});

test('quests: every quest in the pools comes up within the round', () => {
  const seen = new Set(); for (let i = 0; i < 12; i++) for (const q of Q.questsFor(Q.dayOf(20000 + i))) seen.add(q.id);
  for (const s of Q.SLOTS) for (const q of s.pool) if (!q.friends) assert.ok(seen.has(q.id), q.id);
});

test('quests: finishing pays once and by itself, all three pay Coins, one swap a day, losing counts', async () => {
  const t = await start(), ann = await t.player('ann'), ben = await t.player('ben');
  const v0 = (await ann.get('/api/today')).json; assert.equal(v0.quests.length, 3); assert.ok(v0.canSwap); assert.equal(v0.streak.days, 0);
  const day = Q.siteDay(t.clock.t), list = Q.questsFor(day);
  const give = q => { for (let i = 0; i < q.n; i++) Q.trackSafe(t.db, ann.id, [[q.kind, 'x' + i]], t.clock.t); };
  give(list[0]); let v = (await ann.get('/api/today')).json;
  assert.ok(v.quests[0].done); assert.equal(v.streak.days, 1);
  assert.equal((await ann.post('/api/today/swap', { slot: 0 })).status, 400, 'a finished quest can\u2019t be swapped');
  const sw = await ann.post('/api/today/swap', { slot: 2 }); assert.equal(sw.status, 200); assert.notEqual(sw.json.quests[2].id, list[2].id); assert.equal(sw.json.canSwap, false);
  assert.equal((await ann.post('/api/today/swap', { slot: 1 })).status, 400, 'one swap a day');
  give(list[1]); give(Q.QUEST[sw.json.quests[2].id]); give(list[1]);
  v = (await ann.get('/api/today')).json; assert.ok(v.bonus.done);
  assert.equal(t.db.prepare('SELECT coins FROM users WHERE id = ?').get(ann.id).coins, Q.BONUS_COINS);
  assert.equal(t.db.prepare("SELECT SUM(amount) AS n FROM bp_xp_log WHERE user_id = ? AND source = 'quest'").get(ann.id).n, 15 + 25 + 40);
  game(t, ann, ben, 'w', { moves: [] }); assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM play_events WHERE user_id = ?').get(ben.id).n, 0, 'joining and resigning is not playing');
  game(t, ann, ben, 'w'); assert.equal(t.db.prepare("SELECT COUNT(*) AS n FROM play_events WHERE user_id = ? AND kind = 'game'").get(ben.id).n, 1, 'the loser\u2019s game counts too');
  await t.stop();
});

test('quests: after four days away the day\u2019s quests pay double', async () => {
  const t = await start(), ann = await t.player('ann');
  Q.trackSafe(t.db, ann.id, [['game', 'a']], t.clock.t);
  t.clock.t += 4 * 864e5; assert.equal((await ann.get('/api/today')).json.welcome, false);
  t.clock.t += 864e5; const v = (await ann.get('/api/today')).json; assert.equal(v.welcome, true); assert.equal(v.quests[0].xp, 30);
  await t.stop();
});

test('after a game: the moment is true, the score is kept, a long sitting suggests a break', async () => {
  const t = await start(), ann = await t.player('ann'), ben = await t.player('ben');
  let g = game(t, ann, ben, 'w', { swing: { low: -6, high: 2 } });
  let n = (await ann.get('/api/after-game?id=' + g.id)).json;
  assert.equal(n.moment.type, 'comeback'); assert.match(n.moment.text, /6 points/); assert.deepEqual(n.score, { w: 1, l: 0, d: 0 }); assert.equal(n.breakMin, 0); assert.equal(n.today.quests.length, 3);
  assert.equal((await ben.get('/api/after-game?id=' + g.id)).json.moment.type, 'close', 'and Black saw a 6 point lead go');
  assert.equal((await t.client().get('/api/after-game')).status, 401);
  const other = await t.player('eve'); assert.equal((await other.get('/api/after-game?id=' + g.id)).status, 404, 'only the two players');
  for (let i = 0; i < 9; i++){ t.clock.t += 10 * 60000; g = game(t, ben, ann, 'b'); }
  n = (await ann.get('/api/after-game')).json; assert.ok(n.breakMin >= 75, String(n.breakMin));
  const rv = (await ann.get('/api/rivals')).json.rivals; assert.equal(rv[0].username, 'ben'); assert.deepEqual(rv[0].score, { w: 10, l: 0, d: 0 });
  await t.stop();
});

test('rematch: the second ask accepts the first, and it needs a game just played', async () => {
  const t = await start(), ann = await t.player('ann'), ben = await t.player('ben');
  assert.equal((await ann.post('/api/rematch', { to: 'ben', mode: 'turns' })).status, 400);
  game(t, ann, ben, 'w');
  const a = await ann.post('/api/rematch', { to: 'ben', mode: 'turns' }); assert.equal(a.status, 201);
  const b = await ben.post('/api/rematch', { to: 'ann', mode: 'turns' }); assert.deepEqual(b.json, { id: a.json.id, accepted: true });
  assert.equal(t.challenges.get(a.json.id).status, 'accepted');
  await t.stop();
});

test('pages: the scripts parse, the Today card is on Play, and the wording never pressures', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const files = ['site/daily.html', 'site/ladder.html', 'site/today.js', 'site/after-game.js', 'site/daily-board.js'];
  for (const f of files){
    const src = read(f), code = f.endsWith('.html') ? [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]) : [src];
    for (const c of code) assert.doesNotThrow(() => new vm.Script(c, { filename: f }));
    assert.doesNotMatch(src, /hurry|last chance|don.t lose|lose your streak|only \d+ left|limited time|buy (a )?freeze/i, f);
  }
  for (const f of files.slice(0, 2)) assert.match(read(f), /site\.css[\s\S]*site\.js/);
  assert.match(read('site/play.html'), /data-today="strip"/); assert.match(read('chess-two/index.html'), /after-game\.js/);
});

test('a live game: the server notes the lead, moves the ladder and counts the quests for both players', async () => {
  const WS = require('ws'), a = createApp({ dbPath: ':memory:', community: false, live: { countdown: 0 } }), server = http.createServer(a.app);
  a.attach(server); await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `127.0.0.1:${server.address().port}`, two = [await named(a, 'http://' + base, 'ann'), await named(a, 'http://' + base, 'ben')], ids = two.map(p => p.id);
  const until = async fn => { for (let i = 0; i < 200; i++){ const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 20)); } throw new Error('waited too long'); };
  const ws = await Promise.all(two.map(p => new Promise(r => { const w = new WS(`ws://${base}/ws`, { headers: { cookie: p.cookie } }); w.on('open', () => { w.send('{"t":"queue","mode":"turns"}'); r(w); }); })));
  const g = await until(() => [...a.live.games.values()][0]), white = ids.indexOf(g.white.id);
  await until(() => g.game.st.phase === 'aim' && g.game.st.count <= 0);
  for (const p of g.game.pieces) if (p.side === 'w' && p.type === 'q') p.alive = false; // White is a queen down...
  const i = g.game.pieces.findIndex(p => p.side === 'w' && p.type === 'p'), pawn = g.game.pieces[i];
  ws[white].send(JSON.stringify({ t: 'req', k: 'l', i, x: pawn.x, y: pawn.y - 1, b: 1 })); await until(() => g.moves.length);
  for (const s of ['w', 'b', 'b']) g.moves.push({ t: 0, s, r: { k: 'l' } }); // two launches each make it a real game
  ws[1 - white].send('{"t":"resign"}'); // ...and still wins
  const note = id => { const r = a.db.prepare('SELECT data FROM game_notes WHERE user_id = ?').get(id); return r && JSON.parse(r.data); };
  const w = await until(() => note(g.white.id)), b = note(g.black.id);
  assert.equal(w.moment.type, 'comeback'); assert.match(w.moment.text, /9 points/); assert.equal(b.moment.type, 'close');
  assert.ok(w.ladder.delta > 0); assert.equal(b.ladder.delta, 0, 'a Pawn loses nothing');
  assert.equal(a.db.prepare("SELECT COUNT(*) AS n FROM play_events WHERE kind = 'game'").get().n, 2);
  for (const x of ws) x.close(); await new Promise(r => { server.close(r); server.closeAllConnections(); }); open.delete(server);
});
