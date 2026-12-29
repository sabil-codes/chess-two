// Test that the review page loads and contains required script tags
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');

test('review page', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = async p => {
    const res = await fetch(base + p);
    assert.equal(res.status, 200, p);
    return res.text();
  };
  const html = await page('/review?id=1'); // assume id 1 exists in fixture DB (may be empty, but page should still 200)
  assert.match(html, /\/engine\.js/);
  assert.match(html, /\/board\.js/);
  assert.match(html, /\/record\.js/);
  assert.match(html, /\/review\.js/);
  const js = await page('/review.js');
  assert.match(js, /id="mat-\$\{s\}"/);
  assert.match(js, /class="rv-mat"/);
  server.close();
});
