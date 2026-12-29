// The player profile page (/u?name=...) is served and builds itself from /api/users/:name.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');

test('player profile page', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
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
  // signup page has country select using C2.COUNTRIES
  const sigRes = await fetch(base + '/signup');
  assert.equal(sigRes.status, 200);
  const sigHtml = await sigRes.text();
  assert.match(sigHtml, /name="country"/);
  assert.match(sigHtml, /<select[^>]+data-countries/);
  assert.match(sigHtml, /\/signin\.js/);
  assert.match(await (await fetch(base + '/signin.js')).text(), /C2\.COUNTRIES/);
  // leaderboard has flag rendering
  const lbRes = await fetch(base + '/leaderboard');
  assert.equal(lbRes.status, 200);
  const lbHtml = await lbRes.text();
  assert.match(lbHtml, /C2\.flag/);
  // friends page has flag rendering
  const frRes = await fetch(base + '/friends');
  assert.equal(frRes.status, 200);
  const frHtml = await frRes.text();
  assert.match(frHtml, /\/social\.js/);
  assert.match(await (await fetch(base + '/social.js')).text(), /C2\.flag/);
  // account page has country display and profile form
  const accRes = await fetch(base + '/account');
  assert.equal(accRes.status, 200);
  const accHtml = await accRes.text();
  assert.match(accHtml, /C2\.flag/);
  assert.match(accHtml, /profile-form/);
  // verify .flag and .pts-badge CSS classes exist in site.css
  const cssRes = await fetch(base + '/site.css');
  const css = await cssRes.text();
  assert.ok(css.includes('.flag'));
  assert.ok(css.includes('.pts-badge'));
  server.close();
});
