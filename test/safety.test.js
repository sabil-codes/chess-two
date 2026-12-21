// What a public site has to survive: broken or hostile requests, floods, players who vanish, and people farming ratings.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const WebSocket = require('ws');
const { createApp } = require('../server/app.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', community: false, live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, base = `http://127.0.0.1:${port}`;
  // a signed-in player; ip pretends to come through the tunnel from that address
  async function user(name, ip){
    let cookie = '';
    const call = async (method, url, body, headers) => {
      const res = await fetch(base + url, { method, body: body && JSON.stringify(body),
        headers: Object.assign({ 'content-type': 'application/json' }, ip ? { 'x-forwarded-for': ip } : {}, cookie ? { cookie } : {}, headers) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text };
    };
    const u = { name, get: (x, h) => call('GET', x, null, h), post: (x, b, h) => call('POST', x, b || {}, h), get cookie(){ return cookie; } };
    if (name) assert.equal((await u.post('/api/signup', { username: name, password: 'longenough' })).status, 201);
    u.ws = headers => new Promise((ok, bad) => {
      const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { headers: Object.assign({ cookie }, headers) });
      ws.inbox = []; ws.waiters = [];
      ws.on('message', d => { const m = JSON.parse(d); ws.inbox.push(m); ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true))); });
      ws.on('open', () => ok(ws)); ws.on('error', bad);
      ws.closed = new Promise(r => ws.on('close', (code, why) => r({ code, why: String(why) })));
    });
    return u;
  }
  const alive = async () => assert.deepEqual(await (await fetch(base + '/api/health')).json(), { ok: true });
  return { ...a, server, port, base, user, alive, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
function next(ws, f, ms = 10000){
  const have = ws.inbox.find(f);
  if (have){ ws.inbox.splice(ws.inbox.indexOf(have), 1); return Promise.resolve(have); }
  return new Promise((ok, bad) => {
    const timer = setTimeout(() => bad(new Error('timed out')), ms);
    ws.waiters.push({ f, ok: m => { clearTimeout(timer); ws.inbox.splice(ws.inbox.indexOf(m), 1); ok(m); } });
  });
}
const send = (ws, m) => ws.send(JSON.stringify(m));
const is = t => m => m.t === t;
const wait = ms => new Promise(r => setTimeout(r, ms));
// sends raw bytes and gives back what came; `after` gets the socket once they have been sent
const raw = (port, text, after) => new Promise(ok => {
  let out = '';
  const s = net.connect(port, '127.0.0.1', () => { s.write(text); if (after) setTimeout(() => after(s), 60); });
  s.on('data', d => out += d); s.on('error', () => {}); s.on('close', () => ok(out));
  setTimeout(() => s.destroy(), 1500).unref();
});
const upgrade = path => `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n`;

test('a broken upgrade request, from anyone, is refused and the server stays up', async () => {
  const t = await start();
  assert.match(await raw(t.port, upgrade('//')), /^HTTP\/1\.1 400/);
  assert.match(await raw(t.port, upgrade('/nope')), /^HTTP\/1\.1 404/);
  assert.match(await raw(t.port, upgrade('/ws')), /^HTTP\/1\.1 401/);
  for (const p of ['/nope', '/ws', '//']) await raw(t.port, upgrade(p), s => s.resetAndDestroy()); // hangs up rudely
  await t.alive(); await t.stop();
});
