// Puzzles API tests: listing puzzles, server-side solve evaluation, idempotent point awards.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const { PUZZLES } = require('../engine/puzzles.js');

async function start(){
  const a = createApp({ dbPath: ':memory:' });
  const server = http.createServer(a.app);
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, {
        method,
        headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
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

test('GET /api/puzzles and /engine/puzzles.js serve all 10 radius-0.45 puzzles', async () => {
  const t = await start(), anon = t.client();
  const list = await anon.get('/api/puzzles');
  assert.equal(list.status, 200);
  assert.equal(list.json.puzzles.length, 10);
  assert.deepEqual(list.json.solved, []);
  assert.ok(list.json.puzzles.every(p => p.params.radius === 0.45));

  const asset = await anon.get('/engine/puzzles.js');
  assert.equal(asset.status, 200);
  assert.match(asset.text, /ChessTwoPuzzles/);
  await t.stop();
});

test('POST /api/puzzles/:id/solve verifies solutions server-side and awards points once', async () => {
  const t = await start(), anon = t.client(), user = t.client();
  const pz = PUZZLES[0];

  assert.equal((await anon.post(`/api/puzzles/${pz.id}/solve`, pz.solution)).status, 401);

  const up = await user.post('/api/signup', { username: 'solver1', password: 'longenough' });
  assert.equal(up.status, 201);
  const startPts = up.json.points;

  assert.equal((await user.post('/api/puzzles/missing-pz/solve', pz.solution)).status, 404);
  assert.equal((await user.post(`/api/puzzles/${pz.id}/solve`, { i: 'bad', x: 1, y: 1 })).status, 400);

  const bad = await user.post(`/api/puzzles/${pz.id}/solve`, pz.decoys[0]);
  assert.equal(bad.status, 200);
  assert.equal(bad.json.solved, false);
  assert.equal(bad.json.awarded, 0);
  assert.equal(bad.json.points, startPts);

  const ok1 = await user.post(`/api/puzzles/${pz.id}/solve`, pz.solution);
  assert.equal(ok1.status, 200);
  assert.equal(ok1.json.solved, true);
  assert.equal(ok1.json.alreadySolved, false);
  assert.equal(ok1.json.awarded, pz.points);
  assert.equal(ok1.json.points, startPts + pz.points);

  const ok2 = await user.post(`/api/puzzles/${pz.id}/solve`, pz.solution);
  assert.equal(ok2.status, 200);
  assert.equal(ok2.json.solved, true);
  assert.equal(ok2.json.alreadySolved, true);
  assert.equal(ok2.json.awarded, 0);
  assert.equal(ok2.json.points, startPts + pz.points);

  const listed = await user.get('/api/puzzles');
  assert.deepEqual(listed.json.solved, [pz.id]);
  assert.equal(listed.json.points, startPts + pz.points);
  await t.stop();
});
