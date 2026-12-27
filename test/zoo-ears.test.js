// Talking out loud to the animals (zoo/talk-ear.js, server/zoo-ears.js): only behind the gate, only on this machine, only real
// recordings of a small size, nothing kept, and silence or noise never turns into words.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { createApp } = require('../server/app.js');
const { createEars, samples, words, loudFor, readConfig, LIMIT, RATE } = require('../server/zoo-ears.js');
const E = require('../zoo/talk-ear.js');

// something like speech: bursts of a few tones, with little gaps, in a room with a little noise
function speech(secs, rate = RATE, loud = 0.25, noise = 0.002){ const x = new Float32Array(Math.round(secs * rate)); let n = 7; for (let i = 0; i < x.length; i++){ const t = i / rate, on = (t % 0.42) < 0.3 ? Math.sin(Math.PI * (t % 0.42) / 0.3) : 0; n = (n * 1103515245 + 12345) >>> 0; x[i] = loud * on * (Math.sin(t * 1100) + 0.6 * Math.sin(t * 2900) + 0.3 * Math.sin(t * 7300)) / 1.9 + noise * (n / 2147483648 - 1); } return x; }
const wav = x => Buffer.from(E.wav(x));

test('the page\u2019s recording: any microphone\u2019s rate becomes the same small wave file', () => {
  for (const rate of [8000, 16000, 22050, 24000, 44100, 48000, 96000]){ const y = E.resample(speech(2, rate), rate); assert.ok(Math.abs(y.length - 2 * RATE) <= 2, rate + ' ' + y.length); const s = samples(wav(y)); assert.equal(s.length, y.length); assert.ok(loudFor(s) > 0.8, 'still loud at ' + rate); }
  const tone = new Float32Array(48000).map((v, i) => Math.sin(i / 48000 * 2 * Math.PI * 440)), y = E.resample(tone, 48000); let cross = 0; for (let i = 1; i < y.length; i++) if (y[i - 1] < 0 && y[i] >= 0) cross++; assert.ok(Math.abs(cross - 440) <= 1, 'the same pitch');
  assert.ok(wav(new Float32Array(20 * RATE)).length < LIMIT.bytes, 'the longest one fits');
});
test('it knows when she has finished, waits for a slow start, gives up on silence, and does not take a fan for a voice', () => {
  const run = (x, rate = 48000) => { const f = E.ender(), n = 2048; for (let i = 0; i + n <= x.length; i += n){ let s = 0; for (let j = i; j < i + n; j++) s += x[j] * x[j]; const r = f(Math.sqrt(s / n), n / rate); if (r !== 'on') return [r, (i + n) / rate]; } return ['on', x.length / rate]; };
  const join = (...l) => { const o = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l){ o.set(x, i); i += x.length; } return o; }, still = (s, noise = 0.002) => speech(s, 48000, 0, noise);
  let r = run(join(still(1), speech(2.1, 48000), still(5))); assert.equal(r[0], 'done'); assert.ok(r[1] > 4 && r[1] < 5.6, String(r[1]));
  r = run(join(still(5), speech(1, 48000), still(4))); assert.equal(r[0], 'done'); assert.ok(r[1] > 7);
  r = run(join(still(0.5), speech(1.2, 48000), still(0.9), speech(1.2, 48000), still(4))); assert.ok(r[1] > 5, 'a short pause does not cut her off');
  r = run(still(12)); assert.equal(r[0], 'quiet'); assert.ok(r[1] < 8); assert.equal(run(still(12, 0.06))[0], 'quiet', 'a fan'); assert.equal(run(join(still(1, 0.03), speech(2, 48000, 0.4, 0.03), still(5, 0.03)))[0], 'done', 'a voice over a fan');
  r = run(speech(40, 48000)); assert.equal(r[0], 'done'); assert.ok(r[1] <= 20.1, 'never longer than twenty seconds');
});
test('only a plain wave file of this one kind is read; anything else is nothing', () => {
  const good = wav(speech(1)); assert.equal(samples(good).length, RATE);
  const at = (i, v) => { const b = Buffer.from(good); b.writeUInt16LE(v, i); return b; };
  for (const [what, b] of [['empty', Buffer.alloc(0)], ['text', Buffer.from('hello'.repeat(50))], ['webm', Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(900)])], ['mp4', Buffer.concat([Buffer.from('\0\0\0\x20ftypM4A '), Buffer.alloc(900)])], ['cut short', good.subarray(0, 900)], ['two voices', at(22, 2)], ['another rate', at(24, 44100)], ['8 bits', at(34, 8)], ['squeezed', at(20, 3)], ['no data', good.subarray(0, 36)], ['a lie about its size', (() => { const b = Buffer.from(good); b.writeUInt32LE(0xfffffff0, 40); return b; })()], ['a loop', (() => { const b = Buffer.from(good); b.writeUInt32LE(0xffffffff, 16); return b; })()], ['not a buffer', 'RIFF']]) assert.equal(samples(b), null, what);
});
test('what a speech model writes for silence and noises is not taken for words', () => {
  for (const t of ['[BLANK_AUDIO]', '(birds chirping)', '\u266a \u266a', '...', '', ' ', '*sighs*', 'Thanks for watching!', 'Subtitles by the Amara.org community', 'the the the the the the the the the the the the']) assert.equal(words({ text: t }, 2), '', t);
  assert.equal(words({ text: ' Thank you.' }, 0.2), ''); assert.equal(words({ text: ' Thank you.' }, 0.8), 'Thank you.'); assert.equal(words({ text: ' Hello [laughs]  little otter. ' }, 1), 'Hello little otter.');
  assert.equal(words({ text: 'x', segments: [{ text: ' I love you.', no_speech_prob: 0.02, avg_logprob: -0.2 }, { text: ' Bye bye.', no_speech_prob: 0.9, avg_logprob: -1.4 }] }, 1), 'I love you.');
  for (const j of [null, 'x', {}, { error: 'failed to read audio data' }, { text: 5 }]) assert.equal(words(j, 1), null);
});
async function standin(reply){ const seen = [], s = http.createServer((q, r) => { const b = []; q.on('data', d => b.push(d)); q.on('end', async () => { const body = Buffer.concat(b); seen.push({ url: q.url, body }); const x = await reply(seen.length); if (typeof x === 'number'){ r.statusCode = x; return r.end(); } r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { seen, url: 'http://127.0.0.1:' + s.address().port, stop: () => { s.close(); s.closeAllConnections(); } }; }
async function withEars(reply, opts, fn){ const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ears-')), file = path.join(dir, 'e.json'), m = await standin(reply), log = [], warn = console.warn; console.warn = (...a) => log.push(a.join(' ')); fs.writeFileSync(file, JSON.stringify({ on: true, url: m.url })); try { await fn(createEars({ file, ...opts }), m, log, file); } finally { console.warn = warn; m.stop(); fs.rmSync(dir, { recursive: true, force: true }); } }

test('hearing: words come back; silence is not even sent; every failure is a plain answer; nothing said is logged', async () => {
  const hello = { text: ' Hello little otter.' }, x = wav(speech(2));
  await withEars(() => hello, {}, async (e, m, log, file) => {
    assert.deepEqual(await e.hear({ who: 1, wav: x }), { text: 'Hello little otter.' }); assert.equal(m.seen[0].url, '/inference'); assert.match(m.seen[0].body.toString('latin1'), /name="response_format"\r\n\r\nverbose_json/);
    assert.deepEqual(await e.hear({ who: 1, wav: wav(new Float32Array(3 * RATE)) }), { none: 'quiet' }); assert.deepEqual(await e.hear({ who: 1, wav: wav(speech(3, RATE, 0)) }), { none: 'quiet' }); assert.equal(m.seen.length, 1);
    assert.deepEqual(await e.hear({ who: 1, wav: wav(speech(23)) }), { none: 'bad' }); assert.deepEqual(await e.hear({ who: 1, wav: Buffer.from('x') }), { none: 'bad' }); assert.equal(log.length, 0);
    for (const url of ['http://example.com', 'https://127.0.0.1', 'http://127.0.0.1.evil.com', 'http://u:p@127.0.0.1', 5]){ fs.writeFileSync(file, JSON.stringify({ on: true, url })); assert.equal(readConfig(file), null, String(url)); }
  });
  for (const [bad, none] of [[() => 500, 'gone'], [() => ({ error: 'failed to process audio' }), 'gone'], [() => ({ text: '[BLANK_AUDIO]' }), 'quiet'], [() => new Promise(r => setTimeout(r, 1500, hello)), 'gone']]) await withEars(bad, { limit: { ms: 700 } }, async (e, m, log) => { assert.deepEqual(await e.hear({ who: 1, wav: x }), { none }); assert.doesNotMatch(log.join(), /otter/); });
  let now = 0, most = 0; await withEars(async () => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 40)); now--; return hello; }, {}, async e => { const r = await Promise.all([1, 2, 3, 4, 5].map(who => e.hear({ who, wav: x }))); assert.equal(most, 1); assert.equal(r.filter(q => q.none === 'busy').length, 2); });
  await withEars(() => hello, { limit: { minute: 2 } }, async e => { for (let i = 0; i < 2; i++) assert.ok((await e.hear({ who: 1, wav: x })).text); assert.deepEqual(await e.hear({ who: 1, wav: x }), { none: 'busy' }); assert.ok((await e.hear({ who: 2, wav: x })).text); });
  assert.deepEqual(await createEars({}).hear({ who: 1, wav: x }), { none: 'gone' });
});
test('through the site: the same 404 for everybody else, a size limit, and the microphone is allowed on this page alone', async () => {
  const got = [], a = createApp({ dbPath: ':memory:', community: false, zooEars: { on: () => true, hear: async q => { got.push(q); return { text: 'hello' }; } } }), server = http.createServer(a.app); await new Promise(r => server.listen(0, r)); const base = 'http://127.0.0.1:' + server.address().port;
  const player = async (name, admin) => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), { id } = await r.json(); a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(name, admin ? 1 : 0, id); return r.headers.get('set-cookie').split(';')[0]; };
  const post = async (cookie, u, body, type = 'audio/wav', h = {}) => { const r = await fetch(base + u, { method: 'POST', headers: { 'content-type': type, ...(cookie ? { cookie, origin: base } : {}), ...h }, body }); return { status: r.status, text: await r.text() }; };
  try {
    const boss = await player('boss', true), other = await player('other'), x = wav(speech(1));
    for (const c of [null, other]) for (const body of [x, Buffer.alloc(LIMIT.bytes + 10)]) assert.deepEqual(await post(c, '/api/zoo/hear', body), await post(c, '/api/zoo/nothing', body)); assert.equal(got.length, 0);
    assert.deepEqual(await post(boss, '/api/zoo/hear', x), { status: 200, text: '{"text":"hello"}' }); assert.equal((await post(boss, '/api/zoo/hear', x, 'audio/webm')).status, 400); assert.equal((await post(boss, '/api/zoo/hear', '{}', 'application/json')).status, 400); assert.equal((await post(boss, '/api/zoo/hear', Buffer.alloc(LIMIT.bytes + 10))).status, 413);
    assert.equal((await post(boss, '/api/zoo/hear', x, 'audio/wav', { 'x-zoo-who': '999' })).status, 409); assert.equal(got.length, 1);
    const policy = async (u, cookie) => (await fetch(base + u, { headers: cookie ? { cookie } : {} })).headers.get('permissions-policy'); assert.match(await policy('/zoo', boss), /microphone=\(self\).*geolocation=\(\)/); for (const [u, c] of [['/', boss], ['/play', boss], ['/zoo', null], ['/zoo', other], ['/zoo/talk.js', boss]]) assert.match(await policy(u, c), /microphone=\(\)/, u);
    for (const t of a.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'zoo%'").all()) assert.doesNotMatch(JSON.stringify(a.db.prepare('SELECT * FROM ' + t.name).all()), /RIFF/);
  } finally { server.close(); server.closeAllConnections(); a.db.close(); }
});
