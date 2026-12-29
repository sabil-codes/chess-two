// Password change: POST /api/password.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');

async function start(opts = {}){
  const a = createApp(Object.assign({ dbPath: ':memory:', live: { speed: 12, countdown: 0.1, disconnectMs: 300 } }, opts));
  const server = http.createServer(a.app);
  a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text, type: res.headers.get('content-type') || '' };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), get cookie(){ return cookie; } };
  };
  return { ...a, base, client, stop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

test('change password: wrong current, short new, success, session invalidation', async () => {
  const t = await start(), c = t.client();

  // 1. Sign up
  const s = await c.post('/api/signup', { username: 'alice', password: 'longenough' });
  assert.equal(s.status, 201);
  assert.equal(s.json.username, 'alice');

  // 2. Unauthenticated → 401
  await c.post('/api/logout');
  assert.equal((await c.post('/api/password', { current: 'longenough', next: 'newpassword1' })).status, 401);

  // Re-login
  const r = await c.post('/api/login', { username: 'alice', password: 'longenough' });
  assert.equal(r.status, 200);

  // 3. Wrong current password → 403
  const w1 = await c.post('/api/password', { current: 'wrongpw', next: 'newpassword1' });
  assert.equal(w1.status, 403);
  assert.equal(w1.json.error, 'Your current password is wrong.');

  // 4. Too-short new password → 400
  const w2 = await c.post('/api/password', { current: 'longenough', next: 'short' });
  assert.equal(w2.status, 400);
  assert.equal(w2.json.error, 'Passwords need at least 8 characters.');

  // 5. Missing fields
  const w3 = await c.post('/api/password', {});
  assert.equal(w3.status, 400);

  // 6. Correct change → 200
  const pw = await c.post('/api/password', { current: 'longenough', next: 'brandnewpw' });
  assert.equal(pw.status, 200);
  assert.equal(pw.json.ok, true);

  // 7. Old password no longer works
  const oldLogin = await c.post('/api/login', { username: 'alice', password: 'longenough' });
  assert.equal(oldLogin.status, 401);

  // 8. New password works
  const newLogin = await c.post('/api/login', { username: 'alice', password: 'brandnewpw' });
  assert.equal(newLogin.status, 200);

  // 9. Open a second session, then change password again – second session gets logged out
  const c1 = t.client();
  await c1.post('/api/signup', { username: 'carol', password: 'longenough' });
  const c2 = t.client();
  await c2.post('/api/signup', { username: 'dana', password: 'longenough' });
  // Use c1 as the one that changes password, c2 as the "other" session
  // Re-login with c1 and c2
  const s1 = await c1.post('/api/login', { username: 'carol', password: 'longenough' });
  assert.equal(s1.status, 200);
  const s2 = await c2.post('/api/login', { username: 'carol', password: 'longenough' });
  assert.equal(s2.status, 200);

  // c1 changes password
  const ch = await c1.post('/api/password', { current: 'longenough', next: 'changedpw' });
  assert.equal(ch.status, 200);

  // c2 (the other session) should be logged out
  const c2me = await c2.get('/api/me');
  assert.equal(c2me.status, 401, 'other session is logged out after password change');

  // c1 should still work
  const c1me = await c1.get('/api/me');
  assert.equal(c1me.status, 200);
  assert.equal(c1me.json.username, 'carol');

  await t.stop();
});

test('/account page returns 200', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/signup', { username: 'alice', password: 'longenough' });
  const page = await c.get('/account');
  assert.equal(page.status, 200);
  assert.match(page.text, /Account/);
  assert.match(page.text, /Current password/);
  assert.match(page.text, /Change password/);
  assert.match(page.text, /site\.css/);
  assert.match(page.text, /site\.js/);
  await t.stop();
});
