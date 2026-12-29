// The live game sent as changes (server/snapdiff.js): the same position as the whole thing, for a fraction of the bytes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../engine/engine.js');
const { createLive } = require('../server/live.js');
const { createDiff, patch } = require('../server/snapdiff.js');

const params = mode => E.cleanParams(Object.assign({}, E.DEFAULTS, { timing: mode, clockMin: 5 }));
const plain = x => JSON.parse(JSON.stringify(x));
function randomLaunch(G, side, rnd){
  const o = []; for (const p of G.pieces) if (p.alive && p.side === side && !p.mv) for (const a of G.candidates(p)) if (!G.launchError(p, a)) o.push([p, a]);
  if (!o.length) return null; const [p, a] = o[Math.floor(rnd() * o.length)]; return { k: 'l', i: G.pieces.indexOf(p), x: a.ex, y: a.ey, b: 1 };
}

for (const mode of ['turns', 'realtime']) test(`${mode}: the changes always add up to the whole position, and are small`, () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const G = E.createGame({ params: params(mode), seed: 3 }); G.setup(); G.st.running = true; G.st.count = 0;
  const next = createDiff(); let held = null, big = 0, small = 0, frames = 0;
  for (let tick = 0; tick < 60 * 90 && !G.st.over; tick++){
    if (tick % 40 === 0) for (const side of ['w', 'b']){ if (mode === 'turns' && (G.st.turn !== side || G.st.phase !== 'aim')) continue; const r = randomLaunch(G, side, rnd); if (r) G.request(side, r); }
    G.update(E.TICK); G.fadeMsg(E.TICK);
    if (tick % 3) continue;
    const s = G.snapshot(), out = next(s);
    assert.deepEqual(JSON.parse(out.full), plain({ t: 'snap', s }));
    if (!held) held = JSON.parse(out.full).s; else held = patch(held, JSON.parse(out.delta));
    assert.deepEqual(held, plain(s)); frames++; big += out.full.length; small += (out.delta || out.full).length;
  }
  assert.ok(frames > 50, 'played for a while'); assert.ok(small < big / 5, `${small} bytes against ${big}`);
});

test('a page that asks gets changes, an old page and a page that missed one get whole positions', async () => {
  const USERS = { alice: { id: 1, username: 'alice' }, bob: { id: 2, username: 'bob' } }, server = http.createServer();
  const live = createLive({ server, authenticate: req => USERS[(req.headers.cookie || '').replace('user=', '')] || null, getRules: mode => ({ version: 1, params: params(mode) }), countdown: 0 });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const open = (name, q) => new Promise(ok => { const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws${q}`, { headers: { cookie: 'user=' + name } }); ws.in = []; ws.on('message', d => ws.in.push(JSON.parse(d))); ws.on('open', () => ok(ws)); });
  try {
    const A = await open('alice', '?d=1'), B = await open('bob', '');
    for (const w of [A, B]) w.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
    await new Promise(r => setTimeout(r, 1200));
    assert.ok(A.in.filter(m => m.t === 'd').length > 5); assert.equal(B.in.filter(m => m.t === 'd').length, 0);
    const again = await open('alice', '?d=1'); await new Promise(r => setTimeout(r, 400));
    const g = again.in.filter(m => m.t === 'snap' || m.t === 'd'); assert.equal(g[0].t, 'snap'); assert.equal(g[1].t, 'snap', 'the first of the regular ones is whole'); assert.equal(g[2].t, 'd');
    const G = [...live.games.values()][0], r = randomLaunch(G.game, 'w', Math.random); (G.white.id === 1 ? A : B).send(JSON.stringify(Object.assign({ t: 'req' }, r)));
    await new Promise(r => setTimeout(r, 1500));
    let held = null; for (const m of A.in){ if (m.t === 'snap') held = m.s; else if (m.t === 'd') held = patch(held, m); }
    const whole = B.in.filter(m => m.t === 'snap').at(-1).s; for (const k of Object.keys(whole)) if (k !== 'c' && k !== 'm') assert.deepEqual(held[k], whole[k], k);
    assert.ok(held.pc.some(p => p[10]), 'a piece has moved');
    for (const w of [A, B, again]) w.terminate();
  } finally { live.close(); server.close(); }
});

test('the game page puts changes in as the server means them', () => {
  const html = fs.readFileSync(path.join(__dirname, '../chess-two/index.html'), 'utf8');
  assert.ok(html.includes("'/ws?d=1'"));
  assert.ok(html.includes('Object.assign(RK.snap,m.s); if (m.p) for (let i = 0; i < m.p.length; i += 2) RK.snap.pc[m.p[i]] = m.p[i+1];'));
});
