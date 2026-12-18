// The player profile page (/u?name=...) is served and builds itself from /api/users/:name.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');

test('player profile page', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(base + '/u?name=alice');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /\/site\.css/);
  assert.match(html, /\/site\.js/);
  assert.match(html, /\/api\/users\//);
  assert.match(html, /Recent games/);
  assert.match(html, /No player called/);
  assert.match(html, /C2\.flag/);
  // verify site.js defines C2.flag and C2.COUNTRIES
  const jsRes = await fetch(base + '/site.js');
  const js = await jsRes.text();
  assert.ok(js.includes('C2.COUNTRIES'));
  assert.ok(js.includes('C2.flag'));
  server.close();
});
