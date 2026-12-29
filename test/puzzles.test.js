// Puzzles API: the page gets positions but never solutions; the server judges every try through the real engine
// with Black's best reply, and a solve earns its points once.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const { createApp } = require('../server/app.js');
const C = require('../server/puzzle-catalog.js');

async function start(){
  const a = createApp({ dbPath: ':memory:' });
  const server = http.createServer(a.app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}),
        body: body !== undefined ? JSON.stringify(body) : undefined });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b) };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
// the moves a player would send for a catalog line (each aimed at the position the previous moves left)
function movesFor(pz, line){
  const r = C.playLine(pz, line);
  return r.steps.filter(s => s.side === (pz.turn || 'w')).map(s => s.move);
}

test('GET /api/puzzles lists every tier with positions and goals, and no answers', async () => {
  const t = await start(), c = t.client();
  const r = await c.get('/api/puzzles');
  assert.equal(r.status, 200);
  assert.equal(r.json.puzzles.length, C.PUZZLES.length);
  assert.deepEqual([...new Set(r.json.puzzles.map(p => p.tier))].sort(), [1, 2, 3, 4]);
  assert.deepEqual(r.json.tiers.map(x => x.name), ['Novice', 'Club', 'Expert', 'Master']);
  for (const p of r.json.puzzles){
    assert.ok(p.title && p.prompt && p.goal && p.pieces.length && p.points > 0, p.id);
    for (const k of ['solution', 'replies', 'wrong', 'why']) assert.ok(!(k in p), `${p.id} leaks ${k}`);
  }
  assert.doesNotMatch(r.text, /solution|replies/);
  for (const p of C.PUZZLES) for (const h of p.hints) assert.ok(!r.text.includes(h.slice(0, 40)), 'hints are asked for, not sent along');
  // the catalog itself is not a public file
  for (const u of ['/server/puzzle-data.js', '/server/puzzle-catalog.js', '/server/puzzle-proof.js', '/puzzle-data.js', '/puzzle-proof.js']) assert.notEqual((await c.get(u)).status, 200, u);
  const asset = await c.get('/engine/puzzles.js');
  assert.equal(asset.status, 200);
  assert.match(asset.text, /ChessTwoPuzzles/);
  await t.stop();
});

test('a try is judged on the server: wrong moves fail, the solution solves, points come once', async () => {
  const t = await start(), anon = t.client(), user = t.client();
  const pz = C.PUZZLES.find(p => p.tier === 1 && p.moves === 1 && p.wrong.length);
  const good = movesFor(pz, pz.solution), bad = movesFor(pz, pz.wrong[0].line);
  // anyone can try; only an account keeps points
  const a = await anon.post(`/api/puzzles/${pz.id}/try`, { moves: good });
  assert.equal(a.json.status, 'solved'); assert.equal(a.json.awarded, 0);
  const up = await user.post('/api/signup', { username: 'solver1', password: 'longenough' });
  const start0 = up.json.points;
  assert.equal((await user.post('/api/puzzles/missing/try', { moves: good })).status, 404);
  assert.equal((await user.post(`/api/puzzles/${pz.id}/try`, { moves: [{ i: 'x', x: 1, y: 1 }] })).status, 400);
  assert.equal((await user.post(`/api/puzzles/${pz.id}/try`, { moves: [good[0], good[0]] })).status, 400, 'too many moves');
  const w = await user.post(`/api/puzzles/${pz.id}/try`, { moves: bad });
  assert.equal(w.status, 200); assert.notEqual(w.json.status, 'solved'); assert.equal(w.json.awarded, 0);
  assert.ok(w.json.reason);
  assert.equal(w.json.note, pz.wrong[0].note, 'a tempting try gets the note written for it');
  assert.ok(!('why' in w.json), 'no lesson before it is solved');
  const s1 = await user.post(`/api/puzzles/${pz.id}/try`, { moves: good });
  assert.equal(s1.json.status, 'solved'); assert.equal(s1.json.awarded, pz.points); assert.equal(s1.json.points, start0 + pz.points);
  assert.ok(s1.json.steps.length >= 1 && s1.json.steps[0].side === 'w');
  assert.equal(s1.json.why, pz.why); assert.equal(s1.json.tries.length, pz.wrong.length);
  assert.ok(s1.json.tries.every(x => x.title && x.note && x.steps.length === 2 && x.steps[1].side === 'b'), 'each tempting try comes with the reply that refutes it');
  const s2 = await user.post(`/api/puzzles/${pz.id}/try`, { moves: good });
  assert.equal(s2.json.alreadySolved, true); assert.equal(s2.json.awarded, 0); assert.equal(s2.json.points, start0 + pz.points);
  assert.deepEqual((await user.get('/api/puzzles')).json.solved, [pz.id]);
  await t.stop();
});

test('a two-move puzzle: the first move gets Black\'s reply and "continue", the full line solves', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/guest', {});
  const pz = C.PUZZLES.find(p => p.moves === 2);
  const good = movesFor(pz, pz.solution);
  assert.equal(good.length, 2);
  const r1 = await c.post(`/api/puzzles/${pz.id}/try`, { moves: [good[0]] });
  assert.equal(r1.json.status, 'continue');
  assert.equal(r1.json.steps.length, 2); assert.equal(r1.json.steps[1].side, 'b');
  // the page replays the same moves locally and reaches the same position as the server
  const g = P.setupPuzzleGame(E, pz);
  for (const s of r1.json.steps){ assert.ok(P.play(E, g, s.side, s.move).ok); P.runToRest(E, g); }
  const r2 = await c.post(`/api/puzzles/${pz.id}/try`, { moves: good });
  assert.equal(r2.json.status, 'solved');
  assert.ok(r2.json.awarded > 0, 'guests keep points too');
  await t.stop();
});

test('too many tries in a minute are refused', async () => {
  const t = await start(), c = t.client();
  const pz = C.PUZZLES[0], m = movesFor(pz, pz.wrong[0].line);
  let last = null;
  for (let k = 0; k < 42; k++) last = await c.post(`/api/puzzles/${pz.id}/try`, { moves: m });
  assert.equal(last.status, 429);
  await t.stop();
});

test('the solution can be shown, played out; solving after looking earns no points', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'peeker_one', password: 'longenough' });
  const pz = C.PUZZLES[0];
  const s = await c.post('/api/puzzles/' + pz.id + '/solution', {});
  assert.equal(s.status, 200);
  assert.equal(s.json.status, 'solved', 'the intended line solves it');
  assert.ok(s.json.steps.length >= 1 && s.json.steps[0].side === (pz.turn || 'w'));
  const r = await c.post('/api/puzzles/' + pz.id + '/try', { moves: movesFor(pz, pz.solution) });
  assert.equal(r.json.status, 'solved');
  assert.equal(r.json.revealed, true);
  assert.equal(r.json.awarded, 0, 'no points after looking');
  // another puzzle, solved without looking, still pays
  const other = C.PUZZLES[1], r2 = await c.post('/api/puzzles/' + other.id + '/try', { moves: movesFor(other, other.solution) });
  assert.equal(r2.json.awarded, other.points);
  // the page has the button
  const page = await c.get('/puzzles');
  assert.match(page.text, /id="btn-solve"/);
  await t.stop();
});

test('hints come one at a time, and only the last one names the piece', async () => {
  const t = await start(), c = t.client(), pz = C.PUZZLES[0], ask = n => c.post(`/api/puzzles/${pz.id}/hint`, { n });
  const total = (await c.get('/api/puzzles')).json.puzzles[0].hints;
  assert.equal(total, pz.hints.length + 1);
  for (let n = 1; n < total; n++){ const h = (await ask(n)).json; assert.equal(h.text, pz.hints[n - 1]); assert.equal(h.piece, null); }
  const h = (await ask(total)).json;
  assert.equal(h.piece, pz.solution[0].i); assert.match(h.text, /Start with the/);
  for (const n of [0, total + 1, 1.5, 'x']) assert.equal((await ask(n)).status, 400);
  assert.equal((await c.post('/api/puzzles/missing/hint', { n: 1 })).status, 404);
  await t.stop();
});

test('solves of the earlier, replaced puzzles keep their points and are counted apart', async () => {
  const t = await start(), c = t.client();
  const up = await c.post('/api/signup', { username: 'old_timer', password: 'longenough' });
  t.db.prepare('INSERT INTO puzzle_solves (user_id, puzzle_id, solved_at, points_awarded) VALUES (?, ?, ?, ?)').run(up.json.id, 'poisoned-queen', 1, 20);
  t.db.prepare('UPDATE users SET points = points + 20 WHERE id = ?').run(up.json.id);
  const r = (await c.get('/api/puzzles')).json;
  assert.deepEqual(r.solved, []); assert.equal(r.retired, 1); assert.equal(r.points, up.json.points + 20);
  await t.stop();
});
