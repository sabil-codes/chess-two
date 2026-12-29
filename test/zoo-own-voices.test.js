// Recorded voices for the animals: never in the repository, only from a folder beside the database, only for who may see the zoo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');

test('the sounds are sent to who may play, and nobody else can tell they exist', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zoo-voices-')); fs.writeFileSync(path.join(dir, 'otter-hello-0.m4a'), 'abc'); fs.writeFileSync(path.join(dir, 'secret.txt'), 'x');
  const a = createApp({ dbPath: ':memory:', community: false, zooVoices: dir }), server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const g = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = g.headers.get('set-cookie').split(';')[0], { id } = await g.json();
    const get = async (u, c) => { const r = await fetch(base + u, { headers: c ? { cookie } : {} }); return { status: r.status, type: r.headers.get('content-type'), text: await r.text() }; };
    a.db.prepare('UPDATE users SET username = ?, is_guest = 0 WHERE id = ?').run('sunny', id);
    for (const c of [false, true]) for (const u of ['/zoo/voices/list.json', '/zoo/voices/otter-hello-0.m4a']){ const x = await get(u, c), y = await get('/nothing/here/at-all.m4a', c); assert.equal(x.status, 404); assert.equal(x.type, y.type); assert.equal(x.text.length, y.text.length); }
    a.db.prepare('INSERT INTO zoo_access (user_id, keeper_name, granted_at) VALUES (?, ?, 0)').run(id, '');
    assert.deepEqual(JSON.parse((await get('/zoo/voices/list.json', true)).text), ['otter-hello-0.m4a']);
    const s = await get('/zoo/voices/otter-hello-0.m4a', true); assert.deepEqual([s.status, s.type, s.text], [200, 'audio/mp4', 'abc']);
    for (const u of ['secret.txt', '..%2Fsecret.txt', 'otter-hello-1.m4a', 'otter-sing-0.m4a', '%2e%2e%2f%2e%2e%2fpackage.json']) assert.equal((await get('/zoo/voices/' + u, true)).status, 404, u);
  } finally { server.close(); server.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('no recording is in the repository', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.deepEqual(walk(path.join(__dirname, '..', 'zoo')).filter(f => /\.(m4a|mp3|wav|ogg)$/.test(f)), []);
});

test('a recorded kind is heard in its own sounds, lower as it grows; everybody else keeps the made voice', async () => {
  const file = path.join(__dirname, '..', 'zoo', 'voices.js'), played = [];
  const param = () => ({ value: 0, cancelScheduledValues(){}, setTargetAtTime(){} }), node = o => Object.assign({ connect(){}, disconnect(){} }, o);
  const ctx = { currentTime: 0, decodeAudioData: (b, ok) => ok({ mine: true }), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }), createGain: () => node({ gain: param() }), createBufferSource: () => node({ playbackRate: param(), start(){ played.push(this); }, stop(){} }) };
  let t = 0; const root = { performance: { now: () => (t += 5000) }, document: { hidden: false }, ZooMusic: { muted: () => false, voices: () => ({ ctx, out: {} }) },
    fetch: async u => ({ ok: true, json: async () => ['otter-hello-0.m4a', '../x', 'duck-hello-0.mp3'], arrayBuffer: async () => new ArrayBuffer(4) }) };
  new Function('self', 'module', 'performance', fs.readFileSync(file, 'utf8'))(root, undefined, root.performance); const V = root.ZooVoice, pet = (sp, stage, kind) => ({ id: 7, stage, genes: { sp, kind: kind || [sp] } });
  assert.ok(V.play(pet('otter', 0), 'hello')); assert.ok(!played[0].buffer.mine, 'not here yet: the made voice'); await new Promise(r => setTimeout(r, 20)); assert.equal(V.own.size, 1);
  for (const s of [0, 1, 2]) V.play(pet('otter', s), 'hello'); const [b, c, d] = played.slice(1); assert.ok(b.buffer.mine && c.buffer.mine && d.buffer.mine); assert.ok(b.playbackRate.value > c.playbackRate.value && c.playbackRate.value > d.playbackRate.value);
  for (const [p, k] of [[pet('otter', 0), 'happy'], [pet('duck', 0), 'hello'], [pet('otter', 0, ['otter', 'duck']), 'hello']]){ assert.ok(V.play(p, k)); assert.ok(!played.at(-1).buffer.mine); }
});
