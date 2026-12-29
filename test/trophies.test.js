// Trophies (server/trophies.js): every one can be earned from the rows the site keeps, they are kept once earned, new
// ones are shown once, three can be pinned, profiles show the same for everyone, and counts leave out simulated players.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const TR = require('../server/trophies.js');
const Q = require('../server/quests.js');
const L = require('../server/ladder.js');
const { recordGame } = require('../server/ratings.js');

const open = new Set();
test.after(() => { for (const s of open){ s.close(); s.closeAllConnections(); } });
const day0 = '2027-01-04', at = (day, h = 12) => Date.parse(day + 'T00:00:00Z') + (5 + h) * 36e5;

async function start(){
  const clock = { t: at(day0) };
  const a = createApp({ dbPath: ':memory:', community: false, storyMinMs: 0, now: () => clock.t });
  const server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (cookie, m, u, b) => fetch(base + u, { method: m, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: b && JSON.stringify(b) })
    .then(async x => ({ status: x.status, json: await x.json().catch(() => null) }));
  const player = async name => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    a.db.prepare('UPDATE users SET username = ? WHERE id = ?').run(name, id);
    return { id, name, get: u => call(cookie, 'GET', u), post: (u, b) => call(cookie, 'POST', u, b || {}) };
  };
  return { ...a, clock, base, player, anon: { get: u => call('', 'GET', u), post: (u, b) => call('', 'POST', u, b || {}) } };
}

let gid = 0;
// a finished online game; moves: white's and black's launches (piece numbers), turn games keep them
function game(t, w, b, winner, extra = {}){
  const row = id => t.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const u = p => { const r = row(p.id); return { id: r.id, username: r.username, elo: Math.round(r.elo_turns) }; };
  const launches = extra.launches || { w: [0, 1], b: [0, 1] };
  const moves = []; for (let k = 0; k < Math.max(launches.w.length, launches.b.length); k++) for (const s of ['w', 'b']) if (launches[s][k] !== undefined) moves.push({ t: moves.length, s, r: { k: 'l', i: launches[s][k], x: 4, y: 4 } });
  const rec = Object.assign({ id: 'g' + ++gid, mode: 'turns', rated: true, white: u(w), black: u(b), winner, reason: 'Checkmate: Black has no launch that saves the king.', rulesVersion: 1, params: {}, seed: 1,
    countdown: 0, moves, ticks: 1, startedAt: t.clock.t - 5 * 60000, endedAt: t.clock.t, swing: { low: 0, high: 0 } }, extra);
  delete rec.launches;
  recordGame(t.db, rec); Q.onGame(t.db, rec, t.clock.t); t.clock.t += 1000;
  return rec;
}
const earned = d => new Set(d.trophies.filter(x => x.earned).map(x => x.id));

test('the catalog: unique ids, a known group and metal, a goal, and plain sentences', () => {
  const ids = new Set(), groups = new Set(TR.GROUPS.map(g => g.id)), keys = Object.keys(TR.metrics(createApp({ dbPath: ':memory:', community: false }).db, 1));
  for (const t of TR.TROPHIES){
    assert.ok(!ids.has(t.id), 'unique ' + t.id); ids.add(t.id);
    assert.ok(groups.has(t.group), t.id + ' group');
    assert.ok(['bronze', 'silver', 'gold'].includes(t.tier), t.id + ' tier');
    assert.ok(t.title || keys.includes(t.key), t.id + ' is measured by ' + t.key);
    assert.ok(TR.goalOf(t) >= 1, t.id + ' goal');
    assert.match(t.text, /^[A-Z].*\.$/, t.id + ' text is a sentence');
    assert.doesNotMatch(t.name + t.text, /\bbots?\b|simulated/i, 'never mentions simulated players');
  }
  assert.ok(TR.goalOf(TR.BY_ID['story-all']) > 10, 'The End needs every story opponent');
  assert.ok(TR.BY_ID.long.level && TR.BY_ID['ladder-king'].level && !TR.BY_ID['wins-10'].level, 'levels are best-so-far, not counts');
});

test('titles are trophies: one per title, judged by server/tiers.js, and no second trophy for the same feat', async () => {
  const AV = require('../site/avatars.js');
  for (const x of AV.TITLES) assert.equal(TR.BY_ID['title-' + x.id].title, x.id, x.id);
  const t = await start(), a = await t.player('alice'), b = await t.player('bob');
  game(t, a, b, 'w');
  const d = (await a.get('/api/trophies')).json, v = id => d.trophies.find(x => x.id === id);
  assert.ok(v('title-first-blood').earned);
  assert.equal(v('title-veteran').have, 1); assert.equal(v('title-veteran').goal, 100, 'progress and goal come from the title check');
  for (const gone of ['first-win', 'run-5', 'run-10', 'upset', 'games-100']) assert.equal(TR.BY_ID[gone], undefined, gone + ' is a title now');
});

test('a guest sees the whole cabinet with nothing earned, and cannot pin or mark seen', async () => {
  const t = await start();
  const r = await t.anon.get('/api/trophies');
  assert.equal(r.status, 200); assert.equal(r.json.signedIn, false); assert.equal(r.json.earned, 0);
  assert.equal(r.json.trophies.length, TR.TROPHIES.length);
  assert.ok(r.json.trophies.every(x => x.have === 0 && !x.earned && !x.fresh));
  assert.equal((await t.anon.post('/api/trophies/seen')).status, 401);
  assert.equal((await t.anon.post('/api/trophies/pin', { ids: [] })).status, 401);
});

test('games earn trophies once; they are new until seen, then kept even if the record changes', async () => {
  const t = await start(), a = await t.player('alice'), b = await t.player('bob');
  let d = (await a.get('/api/trophies')).json;
  assert.equal(d.earned, 0);
  assert.equal(d.trophies.find(x => x.id === 'games-10').have, 0);

  // a join-and-resign game counts for nothing
  game(t, a, b, 'w', { launches: { w: [0], b: [] }, reason: 'Black resigned.' });
  assert.deepEqual([...earned((await a.get('/api/trophies')).json)], ['title-first-blood'], 'only the title, by its own rule (server/tiers.js)');

  game(t, a, b, 'w'); game(t, a, b, 'w'); game(t, a, b, 'w');
  d = (await a.get('/api/trophies')).json;
  for (const id of ['first-game', 'title-first-blood', 'run-3', 'mate']) assert.ok(earned(d).has(id), 'earned ' + id);
  assert.ok(!earned(d).has('king') && !earned(d).has('wins-10'));
  assert.equal(d.trophies.find(x => x.id === 'wins-10').have, 3, 'progress is counted');
  assert.ok(d.trophies.filter(x => x.earned).every(x => x.fresh), 'new ones are marked new');
  // bob lost all three: he still finished games
  const bd = (await b.get('/api/trophies')).json;
  assert.ok(earned(bd).has('first-game') && !earned(bd).has('title-first-blood'));

  const seen = (await a.post('/api/trophies/seen')).json.seen.map(x => x.id).sort();
  assert.deepEqual(seen, [...earned(d)].sort());
  assert.deepEqual((await a.post('/api/trophies/seen')).json.seen, [], 'each is shown once');
  assert.ok((await a.get('/api/trophies')).json.trophies.every(x => !x.fresh));

  t.db.prepare('DELETE FROM games').run();
  assert.ok(earned((await a.get('/api/trophies')).json).has('title-first-blood'), 'kept once earned');
});

test('how a game was won: king, time, quick, no queen, upset, both modes, draws and long games', async () => {
  const t = await start(), a = await t.player('alice'), b = await t.player('bob');
  t.db.prepare('UPDATE users SET elo_turns = 1500 WHERE id = ?').run(b.id);
  game(t, a, b, 'w', { reason: 'The king has been captured.' }); // 4 launches, rooks and pawns only, against someone 300 above
  game(t, a, b, 'b', { reason: 'White ran out of time.', launches: { w: [0, 1, 2], b: [12, 1, 2] } }); // bob: a win on time, with his queen
  game(t, a, b, 'w', { mode: 'realtime', reason: 'The king has been captured.' });
  game(t, a, b, 'draw', { reason: 'Neither side has a legal launch.', launches: { w: Array(61).fill(1), b: Array(61).fill(2) } });
  const d = earned((await a.get('/api/trophies')).json);
  for (const id of ['king', 'quick', 'no-queen', 'title-giant-slayer', 'both-ways', 'draw', 'long']) assert.ok(d.has(id), 'earned ' + id);
  assert.ok(!d.has('flag') && !d.has('mate'));
  const bd = earned((await b.get('/api/trophies')).json);
  assert.ok(bd.has('flag'), 'won on time'); assert.ok(!bd.has('no-queen'), 'launched the queen'); assert.ok(!bd.has('title-giant-slayer'));
});

test('every trophy can be earned from the records the site keeps', async () => {
  const t = await start(), a = await t.player('alice'), b = await t.player('bob'), db = t.db, now = t.clock.t;
  db.prepare('UPDATE users SET elo_turns = 1500 WHERE id = ?').run(b.id);
  const g = { launches: { w: [0, 1], b: [0, 1] } };
  const ids = [];
  for (let i = 0; i < 20; i++) ids.push({ id: Number(db.prepare("INSERT INTO users (username, pass_hash, created_at) VALUES (?, '', ?)").run('opp' + i, now).lastInsertRowid) });
  for (let i = 0; i < 200; i++) game(t, a, ids[i % 20], 'w', g);
  for (let i = 0; i < 300; i++) game(t, a, b, i % 2 ? 'draw' : 'w', g);
  for (let i = 0; i < 25; i++) game(t, a, b, 'b', g);
  for (let i = 0; i < 25; i++) game(t, a, b, 'w', { mode: 'realtime' });
  for (let i = 0; i < 7; i++){ t.clock.t += 864e5; game(t, a, b, 'w', g); }
  db.prepare('UPDATE users SET elo_turns = 2000 WHERE id = ?').run(b.id); game(t, a, b, 'w', g);
  game(t, a, b, 'w', { reason: 'The king has been captured.' });
  game(t, a, b, 'w', { reason: 'Black ran out of time.' });
  game(t, a, b, 'w', { mode: 'realtime' });
  game(t, a, b, 'draw', { launches: { w: Array(61).fill(1), b: Array(61).fill(2) } });
  db.prepare('INSERT INTO friends (requester_id, addressee_id, created_at, accepted_at) VALUES (?, ?, ?, ?)').run(a.id, b.id, now, now);
  for (let i = 0; i < 10; i++) db.prepare("INSERT INTO play_events (user_id, day, kind, ref, created_at) VALUES (?, ?, 'friend', ?, ?)").run(a.id, day0, 'f' + i, now);
  for (const type of ['comeback', 'save']) db.prepare('INSERT INTO game_notes (game_id, user_id, data, created_at) VALUES (?, ?, ?, ?)').run('n-' + type, a.id, JSON.stringify({ moment: { type } }), now);
  for (let i = 0; i < 30; i++){
    const day = Q.dayOf(Q.dayIx(day0) - i);
    db.prepare("INSERT INTO play_events (user_id, day, kind, ref, created_at) VALUES (?, ?, 'puzzle', 'p', ?)").run(a.id, day, now);
    db.prepare("INSERT INTO daily_results (day, user_id, started_at, marks, status) VALUES (?, ?, ?, ?, 'solved')").run(day, a.id, now, i ? 'rg' : 'g');
  }
  for (let i = 0; i < 100; i++) db.prepare('INSERT INTO puzzle_solves (user_id, puzzle_id, solved_at, points_awarded) VALUES (?, ?, ?, 0)').run(a.id, 'pz' + i, now);
  const PACK = require('../site/content-pack.js');
  for (const ch of PACK.story.chapters) for (const o of ch.opponents) db.prepare('INSERT OR IGNORE INTO story_wins (user_id, opponent_id, won_at) VALUES (?, ?, ?)').run(a.id, o.id, now);
  db.prepare("INSERT OR REPLACE INTO ladder (user_id, mode, season, lp, peak, games, wins, run, paid, updated_at) VALUES (?, 'turns', 1, ?, ?, 1, 1, 1, 0, ?)").run(a.id, L.TOP_LP, L.TOP_LP, now);
  db.prepare("INSERT INTO tournaments (id, name, kind, mode, minutes, starts_at, ends_at, status, created_at) VALUES ('tz', 'Test cup', 'public', 'turns', 30, ?, ?, 'finished', ?)").run(now - 9e6, now - 6e6, now - 9e6);
  db.prepare("INSERT INTO tournament_players (tournament_id, user_id, joined_at, score, games, wins, place) VALUES ('tz', ?, ?, 10, 3, 3, 1)").run(a.id, now);
  db.prepare("INSERT INTO boss_weeks (week, boss_id, floor, phase, max_hp, opened_at, beaten_at) VALUES ('2027-01-04', 'b1', 1, 0, 100, ?, ?)").run(now, now);
  db.prepare("INSERT INTO boss_fighters (week, user_id, damage, hits, first_at) VALUES ('2027-01-04', ?, 20, 1, ?)").run(a.id, now);
  const d = (await a.get('/api/trophies')).json, missing = d.trophies.filter(x => !x.earned).map(x => x.id);
  assert.deepEqual(missing, [], 'not earned: ' + missing.join(', '));
  assert.ok(Object.values(require('../server/tiers.js').titlesOf(db, { id: a.id })).every(x => x.won), 'and every title with it');
  assert.equal(d.earned, d.total);
});

test('three pinned trophies, earned ones only, and the profile shows them first to everyone', async () => {
  const t = await start(), a = await t.player('alice'), b = await t.player('bob');
  for (let i = 0; i < 3; i++) game(t, a, b, 'w');
  assert.equal((await a.post('/api/trophies/pin', { ids: ['games-500'] })).status, 400, 'not earned');
  assert.equal((await a.post('/api/trophies/pin', { ids: ['first-game', 'title-first-blood', 'run-3', 'mate'] })).status, 400, 'four is too many');
  assert.equal((await a.post('/api/trophies/pin', { ids: 'mate' })).status, 400);
  assert.deepEqual((await a.post('/api/trophies/pin', { ids: ['run-3', 'mate'] })).json.pinned, ['run-3', 'mate']);
  const p = await t.anon.get('/api/trophies/of/alice');
  assert.equal(p.status, 200); assert.equal(p.json.username, 'alice');
  assert.deepEqual(p.json.pinned, ['run-3', 'mate']);
  assert.ok(p.json.earned.some(x => x.id === 'title-first-blood'));
  assert.ok(p.json.earned.every(x => !('fresh' in x) && !('have' in x)), 'a profile shows earned trophies only');
  assert.deepEqual((await a.post('/api/trophies/pin', { ids: [] })).json.pinned, []);
  assert.deepEqual((await b.get('/api/trophies/of/alice')).json.pinned, []);
  assert.equal((await t.anon.get('/api/trophies/of/nobody-here')).status, 404);
});

test('simulated players: the same trophies from the same records, never counted among owners, never labelled', async () => {
  const t = await start(), a = await t.player('alice'), s = await t.player('simon');
  t.db.prepare('UPDATE users SET is_bot = 1 WHERE id = ?').run(s.id);
  game(t, s, a, 'w');
  const p = (await t.anon.get('/api/trophies/of/simon')).json;
  assert.ok(p.earned.some(x => x.id === 'title-first-blood'), 'earned like anyone');
  assert.doesNotMatch(JSON.stringify(p), /\bbots?\b|is_bot|simulated/i);
  const d = (await a.get('/api/trophies')).json;
  assert.equal(d.trophies.find(x => x.id === 'title-first-blood').owners, 0, 'only accounts are counted');
  assert.equal(d.trophies.find(x => x.id === 'first-game').owners, 1);
});

test('the pages: /trophies is served with the design system, and the profile and the card after a game use it', async () => {
  const t = await start();
  const html = await (await fetch(t.base + '/trophies')).text();
  assert.match(html, /\/site\.css/); assert.match(html, /\/site\.js/); assert.match(html, /\/trophies\.js/);
  assert.match(html, /\/trophies\.css/); assert.match(await (await fetch(t.base + '/trophies.css')).text(), /\.tr-card/);
  assert.match(await (await fetch(t.base + '/u')).text(), /\/trophies\.js/);
  const fs = require('node:fs'), path = require('node:path');
  assert.match(fs.readFileSync(path.join(__dirname, '../site/after-game.js'), 'utf8'), /\/api\/trophies\/seen/);
  assert.match(fs.readFileSync(path.join(__dirname, '../site/site.js'), 'utf8'), /'\/trophies', 'Trophies'/);
  // the drawing: one cup per trophy, dim until earned
  const vm = require('node:vm'), w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../site/trophies.js'), 'utf8'), { window: w });
  for (const tr of TR.TROPHIES){
    assert.match(w.SquarelessTrophies.cup(Object.assign({ earned: 1 }, tr)), /^<svg class="tr-cup"/);
    assert.match(w.SquarelessTrophies.cup(Object.assign({ earned: null }, tr)), /tr-cup off/);
  }
});
