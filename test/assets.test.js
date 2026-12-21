// Speed: what the server sends is compressed, versioned files are kept, everything else is checked each time (server/assets.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const vm = require('node:vm');
const express = require('express');
const { createApp } = require('../server/app.js');
const { createAssets, smallJson } = require('../server/assets.js');

const listen = async app => { const s = http.createServer(app); await new Promise(r => s.listen(0, r)); return s; };
// fetch() unpacks bodies by itself, so ask with http to see what really went over the wire
const ask = (s, url, headers = {}, method = 'GET') => new Promise((ok, no) => http.request({ port: s.address().port, path: url, headers, method }, r => {
  const c = []; r.on('data', d => c.push(d)); r.on('end', () => ok({ status: r.statusCode, h: r.headers, body: Buffer.concat(c) }));
}).on('error', no).end());
const BR = { 'accept-encoding': 'gzip, deflate, br' }, GZ = { 'accept-encoding': 'gzip' };
const ROOT = path.join(__dirname, '..');

test('text goes out compressed and unpacks to the same file', async () => {
  const s = await listen(createApp({ dbPath: ':memory:' }).app);
  const raw = fs.readFileSync(path.join(ROOT, 'site/vendor/three.min.js'));
  const [br, gz, plain, head] = [await ask(s, '/vendor/three.min.js', BR), await ask(s, '/vendor/three.min.js', GZ), await ask(s, '/vendor/three.min.js'), await ask(s, '/vendor/three.min.js', BR, 'HEAD')];
  assert.equal(br.h['content-encoding'], 'br'); assert.ok(zlib.brotliDecompressSync(br.body).equals(raw)); assert.ok(br.body.length < raw.length / 3);
  assert.equal(gz.h['content-encoding'], 'gzip'); assert.ok(zlib.gunzipSync(gz.body).equals(raw));
  assert.equal(plain.h['content-encoding'], undefined); assert.ok(plain.body.equals(raw));
  assert.equal(head.status, 200); assert.equal(head.body.length, 0);
  for (const r of [br, gz, plain]) assert.match(r.h.vary, /Accept-Encoding/);
  const glb = await ask(s, '/avatars3d/chud_m.glb', BR);
  assert.equal(glb.h['content-type'], 'model/gltf-binary'); assert.ok(zlib.brotliDecompressSync(glb.body).equals(fs.readFileSync(path.join(ROOT, 'site/avatars3d/chud_m.glb'))));
  // sound and video are already packed: sent as they are, and a player can still ask for a part
  const mp4 = await ask(s, '/media/squareless-ad.mp4', { ...BR, range: 'bytes=0-99' });
  assert.equal(mp4.status, 206); assert.equal(mp4.body.length, 100); assert.equal(mp4.h['content-encoding'], undefined); assert.match(mp4.h['cache-control'], /max-age=86400/);
  s.close();
});

test('every script and style a page names is versioned, exists, and may be kept', async () => {
  const s = await listen(createApp({ dbPath: ':memory:' }).app);
  for (const p of ['/', '/play', '/shop', '/story', '/character', '/puzzles', '/battlepass', '/chess-two/']){
    const page = await ask(s, p), html = page.body.toString();
    assert.equal(page.h['cache-control'], 'no-cache', p);
    const urls = [...html.matchAll(/(?:src|href)="((?:\.\.)?\/[^"]+\.(?:js|css)[^"]*)"/g)].map(m => m[1].replace(/^\.\./, ''));
    assert.ok(urls.length || p === '/chess-two/', p);
    for (const u of urls){
      assert.match(u, /\?v=[0-9a-f]{10}$/, p + ' ' + u);
      const r = await ask(s, u, BR); assert.equal(r.status, 200, u); assert.match(r.h['cache-control'], /max-age=31536000, immutable/, u);
    }
    const w = { }; vm.runInNewContext(/<script>(window\.C2V=[^\n]*)<\/script>/.exec(html)[1], { window: w });
    assert.match(w.C2V('/content-pack.js'), /^\/content-pack\.js\?v=[0-9a-f]{10}$/); assert.match(w.C2V('/music/index.js'), /\?v=/); assert.equal(w.C2V('/nope.js'), '/nope.js');
    assert.equal((await ask(s, w.C2V('/board3d.js'))).h['cache-control'], 'public, max-age=31536000, immutable');
    // our own font files, none of Google's servers
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)/, p);
    const font = /url\((\/fonts\/chakra-petch-latin-600\.woff2\?v=[0-9a-f]{10})\)/.exec(html);
    const f = await ask(s, font[1]); assert.equal(f.status, 200); assert.match(f.h['cache-control'], /immutable/);
  }
  assert.match((await ask(s, '/jellybrawl/')).body.toString(), /googleapis\.com\/css2\?family=Fredoka/, 'other fonts keep their link');
  s.close();
});

test('an old, wrong or missing version is never kept, and a changed file gets a new address at once', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'));
  fs.mkdirSync(path.join(dir, 'site')); fs.mkdirSync(path.join(dir, 'server'));
  const file = path.join(dir, 'site/a.js'), v = html => /a\.js\?v=(\w+)"/.exec(html)[1];
  fs.writeFileSync(file, 'one();'); fs.writeFileSync(path.join(dir, 'site/index.html'), '<head><script src="/a.js" defer></script></head>'); fs.writeFileSync(path.join(dir, 'server/secret.js'), 'x');
  const s = await listen(express().use('/', createAssets(dir).serve('site')));
  const p1 = await ask(s, '/', BR), v1 = v(zlib.brotliDecompressSync(p1.body).toString());
  assert.match((await ask(s, '/a.js?v=' + v1)).h['cache-control'], /immutable/);
  assert.equal((await ask(s, '/', { ...BR, 'if-none-match': p1.h.etag })).status, 304);
  fs.writeFileSync(file, 'two(); // longer');
  const p2 = await ask(s, '/', { ...BR, 'if-none-match': p1.h.etag }), v2 = v(zlib.brotliDecompressSync(p2.body).toString());
  assert.equal(p2.status, 200); assert.notEqual(v2, v1);
  const old = await ask(s, '/a.js?v=' + v1, BR);
  assert.equal(old.h['cache-control'], 'no-cache'); assert.equal(zlib.brotliDecompressSync(old.body).toString(), 'two(); // longer');
  assert.equal((await ask(s, '/a.js')).h['cache-control'], 'no-cache');
  assert.equal((await ask(s, '/a.js', { 'if-none-match': old.h.etag })).status, 304);
  for (const u of ['/../server/secret.js', '/%2e%2e/server/secret.js', '/..%2fserver/secret.js', '/a.js%00', '/%zz.js']) assert.ok((await ask(s, u)).status >= 400, u);
  s.close(); fs.rmSync(dir, { recursive: true });
});

test('big API answers are compressed, small ones and errors are left alone', async () => {
  const app = express(); app.use(smallJson);
  const big = { list: Array.from({ length: 200 }, (_, i) => ({ name: 'player ' + i })) };
  app.get('/big', (req, res) => res.json(big)); app.get('/no', (req, res) => res.status(404).json({ error: 'Not found.' }));
  const s = await listen(app);
  const r = await ask(s, '/big', BR); assert.equal(r.h['content-encoding'], 'br'); assert.match(r.h['content-type'], /application\/json/); assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(r.body)), big);
  assert.deepEqual(JSON.parse((await ask(s, '/big')).body), big);
  const no = await ask(s, '/no', BR); assert.equal(no.status, 404); assert.equal(no.h['content-encoding'], undefined); assert.deepEqual(JSON.parse(no.body), { error: 'Not found.' });
  s.close();
});
