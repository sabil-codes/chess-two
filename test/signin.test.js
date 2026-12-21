// Google and phone sign-in, against a made-up identity provider and a made-up text service on this machine.
// Nothing here talks to Google or Twilio, and no real account or phone number is used.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const { createApp } = require('../server/app.js');
const { cleanPhone, phoneId } = require('../server/phone.js');
const { safeNext, settings } = require('../server/signin.js');

const listen = async handler => { const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { s, url: `http://127.0.0.1:${s.address().port}`, stop: () => new Promise(r => { s.close(r); s.closeAllConnections(); }) }; };
const readBody = req => new Promise(r => { let b = ''; req.on('data', d => b += d); req.on('end', () => r(new URLSearchParams(b))); });
const newKey = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

// A provider that behaves like Google's documentation says. `idp.spoil` lets a test make it lie.
async function provider(){
  const idp = { person: 'person-1', keys: [{ kid: 'k1', ...newKey() }], codes: new Map(), spoil: null, tokenCalls: 0 };
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  idp.sign = (claims, head = {}, key = idp.keys[0]) => {
    const body = b64({ alg: 'RS256', kid: key.kid, typ: 'JWT', ...head }) + '.' + b64(claims);
    return body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), key.privateKey).toString('base64url');
  };
  const srv = await listen(async (req, res) => {
    const json = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'max-age=3600' }); res.end(JSON.stringify(o)); };
    if (req.url === '/.well-known/openid-configuration') return json({ issuer: idp.url, authorization_endpoint: idp.url + '/auth', token_endpoint: idp.url + '/token', jwks_uri: idp.url + '/keys' });
    if (req.url === '/keys') return json({ keys: idp.keys.map(k => ({ ...k.publicKey.export({ format: 'jwk' }), kid: k.kid, use: 'sig', alg: 'RS256' })) });
    if (req.url === '/token'){
      idp.tokenCalls++;
      const b = await readBody(req), c = idp.codes.get(b.get('code'));
      idp.codes.delete(b.get('code'));
      const challenge = crypto.createHash('sha256').update(b.get('code_verifier') || '').digest('base64url');
      if (!c || b.get('client_id') !== 'site-1' || b.get('client_secret') !== 'hush' || b.get('grant_type') !== 'authorization_code' || b.get('redirect_uri') !== c.redirect_uri || challenge !== c.code_challenge) return json({ error: 'invalid_grant' }, 400);
      const t = Math.floor(Date.now() / 1000);
      const claims = { iss: idp.url, aud: 'site-1', azp: 'site-1', sub: c.person, email: 'someone@example.com', iat: t, exp: t + 3600, nonce: c.nonce };
      return json({ access_token: 'x', id_token: idp.spoil ? idp.spoil(claims) : idp.sign(claims) });
    }
    json({}, 404);
  });
  idp.url = srv.url; idp.stop = srv.stop;
  // the person signs in on the provider's page: gives the address it sends the browser back to
  idp.approve = (url, person = idp.person) => {
    const u = new URL(url), q = Object.fromEntries(u.searchParams);
    assert.equal(u.origin + u.pathname, idp.url + '/auth');
    assert.equal(q.response_type, 'code'); assert.equal(q.client_id, 'site-1'); assert.equal(q.code_challenge_method, 'S256');
    assert.ok(q.scope.split(' ').includes('openid')); assert.ok(q.state.length >= 40 && q.nonce.length >= 40);
    const code = crypto.randomBytes(8).toString('hex');
    idp.codes.set(code, { ...q, person });
    return q.redirect_uri + '?' + new URLSearchParams({ state: q.state, code });
  };
  return idp;
}

// A text service with Twilio Verify's two calls
async function textService(){
  const t = { sent: [], codes: new Map(), down: false };
  const srv = await listen(async (req, res) => {
    const json = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const b = await readBody(req), to = b.get('To');
    if (t.down) return json({}, 500);
    if (req.headers.authorization !== 'Basic ' + Buffer.from('SK1:shh').toString('base64')) return json({}, 401);
    if (req.url === '/v2/Services/VA1/Verifications' && b.get('Channel') === 'sms'){ t.sent.push(to); t.codes.set(to, '123456'); return json({ status: 'pending', to }, 201); }
    if (req.url === '/v2/Services/VA1/VerificationCheck'){
      if (!t.codes.has(to)) return json({}, 404);
      if (b.get('Code') !== t.codes.get(to)) return json({ status: 'pending', to });
      t.codes.delete(to); return json({ status: 'approved', to });
    }
    json({}, 404);
  });
  t.url = srv.url; t.stop = srv.stop;
  return t;
}

const PHONE_KEY = 'k'.repeat(40);
async function start(o = {}){
  const idp = await provider(), sms = await textService();
  const server = http.createServer(); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const clock = { skip: 0 };
  const a = createApp({ dbPath: ':memory:', live: {}, now: () => Date.now() + clock.skip, adminUsername: 'boss', signIn: {
    siteUrl: o.siteUrl ?? base, passwordSignup: o.passwordSignup,
    google: o.google === false ? null : { clientId: 'site-1', clientSecret: 'hush', discovery: idp.url + '/.well-known/openid-configuration', issuers: [idp.url] },
    phone: o.phone ? { key: PHONE_KEY, dailyLimit: o.dailyLimit, twilio: { base: sms.url, keySid: 'SK1', keySecret: 'shh', serviceSid: 'VA1' } } : null } });
  server.on('request', a.app);
  // a browser: keeps cookies, follows nothing by itself
  const client = () => {
    const jar = new Map();
    const call = async (method, url, body, headers = {}) => {
      const res = await fetch(new URL(url, base), { method, redirect: 'manual', headers: { 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => k + '=' + v).join('; '), ...headers }, body: body && JSON.stringify(body) });
      for (const c of res.headers.getSetCookie()){ const [k, v] = c.split(';')[0].split('='); if (v) jar.set(k, v); else jar.delete(k); }
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text, to: res.headers.get('location'), headers: res.headers };
    };
    const c = { jar, get: (u, h) => call('GET', u, null, h), post: (u, b, h) => call('POST', u, b || {}, h) };
    c.me = async () => (await c.get('/api/session')).json.user;
    c.google = async (person, body) => { const s = await c.post('/api/auth/google/start', body); if (!s.json.url) return s; return c.get(idp.approve(s.json.url, person)); };
    return c;
  };
  const warn = console.warn; console.warn = () => {};
  return { ...a, idp, sms, base, client, clock, row: name => a.db.prepare('SELECT * FROM users WHERE username = ?').get(name),
    async stop(){ console.warn = warn; await Promise.all([idp.stop(), sms.stop(), new Promise(r => { server.close(r); server.closeAllConnections(); })]); } };
}
const member = async (t, name = 'alice') => { const c = t.client(); assert.equal((await c.post('/api/signup', { username: name, password: 'longenough' })).status, 201); return c; };
const makeGoogle = async (t, person, username) => { const c = t.client(); assert.equal((await c.google(person)).to, '/finish'); assert.equal((await c.post('/api/auth/finish', { username })).status, 201); return c; };

test('a new player signs up with Google, picks a username, and signs in again later', async () => {
  const t = await start(), c = t.client();
  assert.deepEqual((await c.get('/api/auth/options')).json, { google: true, google_logo: (await c.get('/icons/google-g.svg')).status === 200, phone: false, phone_prefixes: [], password_signup: false });
  const back = await c.google('ann', { next: '/shop#perks' });
  assert.equal(back.status, 303); assert.equal(back.to, '/finish');
  assert.equal(await c.me(), null, 'no account before a username is picked');
  assert.equal((await c.get('/api/auth/pending')).json.kind, 'new');
  assert.equal((await c.post('/api/auth/finish', { username: 'x' })).status, 400);
  assert.equal((await c.post('/api/auth/finish', { username: 'guest-abcde' })).status, 400);
  assert.equal((await c.post('/api/auth/finish', { username: 'practice-bot' })).status, 409);
  const f = await c.post('/api/auth/finish', { username: 'ann', country: 'fr' });
  assert.equal(f.status, 201); assert.equal(f.json.go, '/shop#perks');
  const me = await c.me();
  assert.equal(me.username, 'ann'); assert.equal(me.country, 'FR'); assert.equal(me.is_admin, false); assert.equal(me.elo_turns, 1200); assert.equal(me.points, 150);
  assert.ok(!JSON.stringify(me).includes('!none'));
  assert.equal((await c.post('/api/auth/finish', { username: 'ann2' })).status, 400, 'the last step works once');
  const later = t.client();
  assert.equal((await later.google('ann')).to, '/play');
  assert.equal((await later.me()).username, 'ann');
  // what is kept: Google's id for the person, and nothing else about them
  const dump = JSON.stringify([t.db.prepare('SELECT * FROM identities').all(), t.db.prepare('SELECT * FROM users').all()]);
  assert.ok(dump.includes('"subject":"ann"')); assert.ok(!dump.includes('example.com'), 'no email address is stored');
  for (const pw of ['', '!none', 'longenough']) assert.equal((await t.client().post('/api/login', { username: 'ann', password: pw })).status, 401);
  await t.stop();
});

test('with Google on, no new passwords are taken in; old ones and the owner’s switch still work', async () => {
  const t = await start();
  assert.equal((await t.client().post('/api/signup', { username: 'alice', password: 'longenough' })).status, 403);
  assert.equal((await t.client().post('/api/signup', { username: 'practice-bot', password: 'longenough' })).status, 201, 'the practice bot on this machine');
  assert.equal((await t.client().post('/api/signup', { username: 'practice-bot-rt', password: 'longenough' }, { 'x-forwarded-for': '203.0.113.9' })).status, 403, 'not from outside');
  const g = t.client(); await g.post('/api/guest');
  assert.equal((await g.post('/api/claim', { username: 'gus', password: 'longenough' })).status, 403);
  await t.stop();
  const t2 = await start({ passwordSignup: 'on' });
  assert.equal((await t2.client().post('/api/signup', { username: 'alice', password: 'longenough' })).status, 201);
  assert.equal((await t2.client().post('/api/login', { username: 'alice', password: 'longenough' })).status, 200);
  await t2.stop();
  const t3 = await start({ google: false });
  assert.equal((await t3.client().get('/api/auth/options')).json.password_signup, true, 'without keys the site works as before');
  assert.equal((await t3.client().post('/api/auth/google/start')).status, 404);
  await t3.stop();
});

test('a guest who signs up with Google keeps the same account: rating, Coins and all', async () => {
  const t = await start(), c = t.client();
  const g = (await c.post('/api/guest')).json, old = c.jar.get('c2s');
  t.db.prepare('UPDATE users SET elo_turns = 1333, games_turns = 7, coins = 420 WHERE id = ?').run(g.id);
  assert.equal((await c.google('gail')).to, '/finish');
  const p = (await c.get('/api/auth/pending')).json;
  assert.deepEqual(p.guest, { username: g.username, coins: 420, games: 7 });
  assert.equal((await c.post('/api/auth/finish', { username: 'gail' })).status, 201);
  const me = await c.me();
  assert.equal(me.id, g.id); assert.equal(me.username, 'gail'); assert.equal(me.is_guest, false);
  assert.equal(me.elo_turns, 1333); assert.equal(me.coins, 420);
  assert.notEqual(c.jar.get('c2s'), old);
  assert.equal((await fetch(t.base + '/api/me', { headers: { cookie: 'c2s=' + old } })).status, 401, 'the guest session is replaced');
  await t.stop();
});

test('a guest whose guest session ended before the last step does not get an empty account instead', async () => {
  const t = await start(), c = t.client();
  await c.post('/api/guest'); await c.google('gwen'); await c.post('/api/logout');
  assert.equal((await c.post('/api/auth/finish', { username: 'gwen' })).status, 400);
  assert.equal(t.row('gwen'), undefined);
  await t.stop();
});

test('a guest whose Google already has an account is asked before leaving the guest behind', async () => {
  const t = await start();
  await makeGoogle(t, 'hal', 'hal');
  const c = t.client(), g = (await c.post('/api/guest')).json;
  assert.equal((await c.google('hal')).to, '/finish');
  assert.equal((await c.me()).id, g.id, 'still the guest');
  const p = (await c.get('/api/auth/pending')).json;
  assert.equal(p.kind, 'switch'); assert.equal(p.username, 'hal');
  assert.equal((await c.post('/api/auth/finish', { username: 'other' })).status, 400, 'a switch can’t become a new account');
  assert.equal((await c.post('/api/auth/finish/switch')).json.go, '/play');
  assert.equal((await c.me()).username, 'hal');
  await t.stop();
});

test('an existing password account connects Google and keeps its name, rating and Coins', async () => {
  const t = await start({ passwordSignup: 'on' }), c = await member(t);
  t.db.prepare('UPDATE users SET elo_turns = 1500, coins = 77 WHERE username = ?').run('alice');
  assert.equal((await c.google('ally', { mode: 'link' })).to, '/account?connected=google');
  const ways = (await c.get('/api/account/sign-in')).json;
  assert.equal(ways.password, true); assert.ok(ways.google.since);
  const later = t.client();
  assert.equal((await later.google('ally')).to, '/play');
  const me = await later.me();
  assert.equal(me.username, 'alice'); assert.equal(me.elo_turns, 1500); assert.equal(me.coins, 77);
  // now the password can go, and other places are logged out
  assert.equal((await c.post('/api/account/remove-password')).status, 200);
  assert.equal(await later.me(), null);
  assert.equal((await t.client().post('/api/login', { username: 'alice', password: 'longenough' })).status, 401);
  assert.equal((await c.post('/api/account/disconnect', { provider: 'google' })).status, 409, 'never the last way in');
  await t.stop();
});

test('an existing player who starts from Continue with Google proves the old account with its password', async () => {
  const t = await start({ passwordSignup: 'on' }); await member(t);
  const c = t.client(); await c.google('ally2');
  assert.equal((await c.post('/api/auth/finish', { username: 'Alice' })).status, 409, 'the name alone gives nothing');
  assert.equal((await c.post('/api/auth/finish/existing', { username: 'alice', password: 'wrongwrong' })).status, 401);
  assert.equal(await c.me(), null);
  assert.equal((await c.post('/api/auth/finish/existing', { username: 'alice', password: 'longenough' })).status, 200);
  assert.equal((await c.me()).username, 'alice');
  // a second Google account can't be added the same way, even with the password
  const d = t.client(); await d.google('mallory');
  assert.equal((await d.post('/api/auth/finish/existing', { username: 'alice', password: 'longenough' })).status, 409);
  // and guessing here locks the name just like the log-in page
  const e = t.client(); await e.google('guesser');
  for (let i = 0; i < 10; i++) await e.post('/api/auth/finish/existing', { username: 'alice', password: 'nope' + i });
  assert.equal((await e.post('/api/auth/finish/existing', { username: 'alice', password: 'longenough' })).status, 429);
  await t.stop();
});

test('connecting needs a fresh proof, the same account at the end, and a Google account nobody else uses', async () => {
  const t = await start({ passwordSignup: 'on' }), c = await member(t);
  t.db.prepare('UPDATE sessions SET auth_at = 0').run(); // a session from long ago, or one that was stolen
  const s = await c.post('/api/auth/google/start', { mode: 'link' });
  assert.equal(s.status, 403); assert.equal(s.json.confirm, true);
  for (const [u, b] of [['/api/account/remove-password', {}], ['/api/account/disconnect', { provider: 'google' }]]) assert.ok([403].includes((await c.post(u, b)).status), u);
  assert.equal((await c.post('/api/account/confirm', { password: 'wrongwrong' })).status, 403);
  assert.equal((await c.post('/api/account/confirm', { password: 'longenough' })).status, 200);
  // logged in as someone else by the time Google answers
  const url = (await c.post('/api/auth/google/start', { mode: 'link' })).json.url;
  await c.post('/api/signup', { username: 'bob', password: 'longenough' });
  assert.equal((await c.get(t.idp.approve(url, 'ally'))).to, '/login?problem=changed');
  assert.equal(t.db.prepare('SELECT COUNT(*) n FROM identities').get().n, 0);
  // taken by another account
  await makeGoogle(t, 'carl', 'carl');
  assert.equal((await c.google('carl', { mode: 'link' })).to, '/account?problem=taken');
  assert.equal((await t.client().google('carl')).to, '/play');
  // guests save their account first; logged-out people can't connect anything
  const g = t.client(); await g.post('/api/guest');
  assert.equal((await g.post('/api/auth/google/start', { mode: 'link' })).status, 400);
  assert.equal((await t.client().post('/api/auth/google/start', { mode: 'link' })).status, 401);
  await t.stop();
});

test('a Google-only player confirms with the same Google account, not with another', async () => {
  const t = await start({ phone: true }), c = await makeGoogle(t, 'dee', 'dee');
  t.db.prepare('UPDATE sessions SET auth_at = 0').run();
  assert.equal((await c.google('someone-else', { mode: 'confirm' })).to, '/account?problem=different');
  assert.equal((await c.post('/api/auth/phone/start', { mode: 'link', phone: '4155550123' })).status, 403);
  assert.equal((await c.google('dee', { mode: 'confirm' })).to, '/account?confirmed=1');
  assert.equal((await c.post('/api/auth/phone/start', { mode: 'link', phone: '4155550123' })).status, 200);
  await t.stop();
});

test('forged, replayed or foreign answers from Google are refused', async () => {
  const t = await start(), now = () => Math.floor(Date.now() / 1000), other = { kid: 'k1', ...newKey() };
  const none = c => [{ alg: 'none', kid: 'k1' }, c].map(o => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.') + '.';
  const hs = c => { const b = [{ alg: 'HS256', kid: 'k1' }, c].map(o => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.'); return b + '.' + crypto.createHmac('sha256', t.idp.keys[0].publicKey.export({ type: 'spki', format: 'pem' })).update(b).digest('base64url'); };
  const lies = {
    'signed with another key': c => t.idp.sign(c, {}, other), 'no signature': none, 'public key used as a secret': hs,
    'unknown key': c => t.idp.sign(c, { kid: 'zzz' }), 'another site': c => t.idp.sign({ ...c, aud: 'site-2' }), 'several sites': c => t.idp.sign({ ...c, aud: ['site-1', 'site-2'] }),
    'issued for another client': c => t.idp.sign({ ...c, azp: 'site-2' }), 'another issuer': c => t.idp.sign({ ...c, iss: 'https://evil.example' }), 'expired': c => t.idp.sign({ ...c, exp: now() - 120 }),
    'no expiry': c => t.idp.sign({ ...c, exp: undefined }), 'from the future': c => t.idp.sign({ ...c, iat: now() + 600 }), 'another sign-in': c => t.idp.sign({ ...c, nonce: 'x' }), 'no nonce': c => t.idp.sign({ ...c, nonce: undefined }),
    'no person': c => t.idp.sign({ ...c, sub: '' }), 'changed after signing': c => { const p = t.idp.sign(c).split('.'); p[1] = Buffer.from(JSON.stringify({ ...c, sub: 'victim' })).toString('base64url'); return p.join('.'); },
    'nothing': () => undefined, 'rubbish': () => 'a.b.c',
  };
  for (const [what, lie] of Object.entries(lies)){
    t.idp.spoil = lie; const c = t.client();
    assert.equal((await c.google('liar')).to, '/login?problem=google', what);
    assert.equal((await c.get('/api/auth/pending')).json.kind, null, what);
  }
  t.idp.spoil = null;
  assert.equal((await t.client().google('victim')).to, '/finish', 'the honest answer works');
  await t.stop();
});

test('Google changing its keys is noticed', async () => {
  const t = await start();
  assert.equal((await t.client().google('eve')).to, '/finish');
  t.idp.keys = [{ kid: 'k2', ...newKey() }];
  t.clock.skip = 61000; // looked up at most once a minute
  assert.equal((await t.client().google('eve')).to, '/finish');
  await t.stop();
});

test('a sign-in belongs to the browser that started it, works once, and expires', async () => {
  const t = await start(), victim = t.client(), attacker = t.client();
  // the attacker starts, signs in as themselves, and gets the victim to open the link that Google sent back
  const url = t.idp.approve((await attacker.post('/api/auth/google/start')).json.url, 'attacker');
  assert.equal((await victim.get(url)).to, '/login?problem=expired');
  assert.equal(await victim.me(), null);
  await victim.post('/api/auth/google/start'); // even with a sign-in of their own open
  assert.equal((await victim.get(url)).to, '/login?problem=expired');
  assert.equal((await attacker.get(url)).to, '/finish', 'the refusal didn’t use it up');
  const calls = t.idp.tokenCalls;
  assert.equal((await attacker.get(url)).to, '/login?problem=expired', 'once only');
  assert.equal(t.idp.tokenCalls, calls);
  const c = t.client(), late = t.idp.approve((await c.post('/api/auth/google/start')).json.url, 'late');
  t.clock.skip = 16 * 60000;
  assert.equal((await c.get(late)).to, '/login?problem=expired');
  for (const q of ['', '?state=x&code=y', '?state[]=x&code=y', '?error=access_denied']) assert.equal((await c.get('/api/auth/google/callback' + q)).to, '/login?problem=expired', q);
  await t.stop();
});

test('cancelling on Google’s page, and Google being down', async () => {
  const t = await start(), c = t.client();
  const u = new URL((await c.post('/api/auth/google/start')).json.url);
  const r = await c.get('/api/auth/google/callback?error=access_denied&state=' + u.searchParams.get('state'));
  assert.equal(r.to, '/login?problem=cancelled'); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  const url = t.idp.approve((await c.post('/api/auth/google/start')).json.url, 'ann');
  await t.idp.stop(); t.idp.stop = async () => {};
  assert.equal((await c.get(url)).to, '/login?problem=google');
  await t.stop();
});

test('requests from other sites are refused, and only this site’s own addresses offer Google', async () => {
  const t = await start({ passwordSignup: 'on', phone: true }), c = await member(t);
  const posts = ['/api/auth/google/start', '/api/auth/phone/start', '/api/auth/phone/check', '/api/auth/finish', '/api/auth/finish/existing', '/api/auth/finish/switch', '/api/account/confirm', '/api/account/disconnect', '/api/account/remove-password', '/api/login', '/api/logout', '/api/signup', '/api/guest', '/api/claim', '/api/password', '/api/account/profile'];
  for (const u of posts) for (const h of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://evil.example' }, { origin: 'null' }]) assert.equal((await c.post(u, {}, h)).status, 403, u + JSON.stringify(h));
  assert.equal((await c.me()).username, 'alice');
  assert.equal((await c.post('/api/auth/google/start', {}, { origin: t.base, 'sec-fetch-site': 'same-origin' })).status, 200);
  const ask = (path, method) => new Promise((ok, no) => { const u = new URL(t.base); http.request({ host: u.hostname, port: u.port, path, method, headers: { host: 'some-words.trycloudflare.com', 'content-type': 'application/json' } }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => ok({ status: r.statusCode, json: JSON.parse(b) })); }).on('error', no).end(); });
  assert.equal((await ask('/api/auth/options', 'GET')).json.google, false);
  assert.equal((await ask('/api/auth/google/start', 'POST')).status, 404);
  await t.stop();
});

test('phone: sign up, sign in, wrong and used codes, and nothing kept but two digits', async () => {
  const t = await start({ phone: true }), c = t.client();
  assert.equal((await c.post('/api/auth/phone/start', { phone: 'hello' })).status, 400);
  assert.equal((await c.post('/api/auth/phone/check', { code: '123456' })).status, 400);
  assert.equal((await c.post('/api/auth/phone/start', { phone: '(415) 555-0123' })).status, 200);
  assert.deepEqual(t.sms.sent, ['+14155550123']);
  assert.equal((await t.client().post('/api/auth/phone/check', { code: '123456' })).status, 400, 'only in the browser that asked');
  assert.equal((await c.post('/api/auth/phone/check', { code: '000000' })).status, 400);
  assert.equal((await c.post('/api/auth/phone/check', { code: '123 456' })).json.go, '/finish');
  assert.equal((await c.post('/api/auth/phone/check', { code: '123456' })).status, 400, 'once only');
  assert.equal((await c.post('/api/auth/finish', { username: 'fay' })).status, 201);
  const dump = JSON.stringify([t.db.prepare('SELECT * FROM identities').all(), t.db.prepare('SELECT * FROM phone_texts').all()]);
  assert.ok(!dump.includes('5550123')); assert.equal((await c.get('/api/account/sign-in')).json.phone.ends, '23');
  t.clock.skip = 61000;
  const d = t.client(); await d.post('/api/auth/phone/start', { phone: '+1 415 555 0123' });
  assert.equal((await d.post('/api/auth/phone/check', { code: '123456' })).json.go, '/play');
  assert.equal((await d.me()).username, 'fay');
  await t.stop();
});

test('phone: limits per number, per address, per code and for the whole day', async () => {
  const t = await start({ phone: true, dailyLimit: 7 }), from = n => ({ 'x-forwarded-for': '203.0.113.' + n });
  const ask = (c, phone, n) => c.post('/api/auth/phone/start', { phone }, from(n));
  const c = t.client();
  assert.equal((await ask(c, '4155550100', 1)).status, 200);
  assert.equal((await ask(t.client(), '4155550100', 2)).status, 429, 'one a minute to the same number');
  for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/auth/phone/check', { code: '00000' + i })).status, 400);
  assert.equal((await c.post('/api/auth/phone/check', { code: '123456' })).status, 429, 'five guesses, then a new code');
  for (let i = 1; i < 5; i++) assert.equal((await ask(c, '415555010' + i, 1)).status, 200);
  assert.equal((await ask(c, '4155550109', 1)).status, 429, 'five an hour from one address');
  assert.equal((await ask(c, '4155550107', 3)).status, 200); assert.equal((await ask(c, '4155550108', 3)).status, 200);
  assert.equal((await ask(c, '4155550109', 4)).status, 503, 'the daily limit');
  assert.equal(t.sms.sent.length, 7);
  t.clock.skip = 25 * 36e5;
  assert.equal((await ask(c, '4155550109', 4)).status, 200, 'and it resets');
  // five a day to one number, whoever asks
  t.db.prepare('DELETE FROM phone_texts').run(); const h = phoneId(PHONE_KEY, '+14155550111');
  for (let i = 0; i < 5; i++) t.db.prepare('INSERT INTO phone_texts VALUES (?, ?)').run(h, Date.now() + t.clock.skip - 36e5);
  assert.equal((await ask(c, '4155550111', 5)).status, 429);
  t.sms.down = true;
  assert.equal((await ask(c, '4155550112', 6)).status, 502);
  await t.stop();
});

test('phone is off by default and stays off when half set up; turning it off never strands an account', async () => {
  const t = await start({ passwordSignup: 'on' });
  assert.equal((await t.client().post('/api/auth/phone/start', { phone: '4155550100' })).status, 404);
  const c = await member(t), id = t.row('alice').id;
  t.db.prepare("INSERT INTO identities (user_id, provider, subject, created_at) VALUES (?, 'phone', 'x', 1)").run(id);
  assert.equal((await c.post('/api/account/remove-password')).status, 409, 'a phone number that can’t be used is no way in');
  await t.stop();
  const warn = console.warn, said = []; console.warn = x => said.push(x);
  const env = { SITE_URL: 'https://chess.example, http://chess.example, nonsense', GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' };
  assert.equal(settings({}, {}).google, null); assert.equal(settings({}, {}).phone, null); assert.equal(settings({}, {}).passwordSignup, true);
  assert.ok(settings({}, env).google); assert.equal(settings({}, env).phone, null); assert.equal(settings({}, env).passwordSignup, false); assert.deepEqual([...settings({}, env).sites.values()], ['https://chess.example']);
  assert.equal(settings({}, { ...env, SITE_URL: '' }).google, null, 'no address, no Google');
  assert.equal(settings({}, { ...env, PHONE_SIGNIN: 'on' }).phone, null); assert.equal(settings({}, { ...env, PHONE_KEY }).phone, null);
  const tw = { TWILIO_API_KEY: 'x', TWILIO_API_SECRET: 'y', TWILIO_VERIFY_SERVICE: 'z' };
  assert.equal(settings({}, { ...tw, PHONE_SIGNIN: 'on', PHONE_KEY: 'short' }).phone, null);
  assert.equal(settings({}, { ...tw, PHONE_SIGNIN: 'on', PHONE_KEY }).phone.dailyLimit, 50);
  assert.ok(said.length && !said.join().includes('short'), 'warnings never show a key');
  console.warn = warn;
});

test('the pages send people only to this site after signing in', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../site/site.js'), 'utf8');
  const next = new Function('location', 'return ' + src.match(/C2\.safeNext = (v => \{[\s\S]*?\n  \});/)[1])({ origin: 'https://play.example' });
  assert.equal(next('/u?name=a#b'), '/u?name=a#b');
  for (const bad of ['javascript:alert(1)', 'https://evil.example/', '//evil.example', '/\\evil.example', '/\t/evil.example', '', null]) assert.equal(next(bad), '', String(bad));
  assert.equal(next('/a/..//evil.example'), '/evil.example', 'never two slashes at the start');
});

test('phone numbers and next pages are cleaned', () => {
  const us = ['+1'];
  assert.equal(cleanPhone('1-415-555-0123', us), '+14155550123');
  for (const bad of ['415555012', '+44 7700 900123', '876 555 0123', '+1 809 555 0123', '115 555 0123', '4155550123;x', '', null, 5]) assert.equal(cleanPhone(bad, us), null, String(bad));
  assert.equal(cleanPhone('+44 7700 900123', ['+1', '+44']), '+447700900123');
  assert.equal(safeNext('/u?name=a#b'), '/u?name=a#b');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)', '/a/..//evil.example', '/api/logout', 5, undefined]) assert.equal(safeNext(bad), '', String(bad));
});

test('sessions are kept only as hashes, old ones carry on, and a copied database logs in as nobody', async () => {
  const t = await start({ passwordSignup: 'on' }), c = await member(t), raw = c.jar.get('c2s');
  const kept = t.db.prepare('SELECT token FROM sessions').get().token;
  assert.ok(!kept.includes(raw));
  const as = cookie => fetch(t.base + '/api/me', { headers: { cookie: 'c2s=' + cookie } }).then(r => r.status);
  assert.equal(await as(raw), 200);
  for (const x of [kept, encodeURIComponent(kept), kept.slice(2), 'j:{"a":1}', encodeURIComponent('j:{"a":1}')]) assert.equal(await as(x), 401, x);
  t.db.prepare('UPDATE sessions SET token = ?').run(raw); // as the site stored it before
  assert.equal(await as(raw), 200);
  assert.equal(t.db.prepare('SELECT token FROM sessions').get().token, kept);
  for (const u of ['/api/logout', '/api/password']) assert.ok((await fetch(t.base + u, { method: 'POST', headers: { cookie: 'c2s=' + encodeURIComponent('j:{"a":1}'), 'content-type': 'application/json' }, body: '{}' })).status < 500, u);
  assert.equal((await c.post('/api/logout')).status, 200); assert.equal(await as(raw), 401);
  await t.stop();
});

test('wrong passwords stop the address that tries them, not the player; many at once count too', async () => {
  const t = await start({ passwordSignup: 'on' }); await member(t);
  const from = ip => ({ 'x-forwarded-for': ip }), login = (password, ip) => t.client().post('/api/login', { username: 'alice', password }, from(ip));
  const all = await Promise.all(Array.from({ length: 15 }, (_, i) => login('wrong' + i, '203.0.113.7')));
  assert.equal(all.filter(r => r.status === 401).length, 10); assert.equal(all.filter(r => r.status === 429).length, 5);
  assert.equal((await login('longenough', '203.0.113.7')).status, 429);
  assert.equal((await login('longenough', '203.0.113.8')).status, 200, 'the player, from home');
  for (let i = 0; i < 10; i++) await login('nope', '2001:db8:1:2::' + (i + 1).toString(16));
  assert.equal((await login('longenough', '2001:db8:1:2:aaaa::9')).status, 429, 'one phone’s many addresses count as one');
  await t.stop();
});

test('two people taking the same name at once: one gets it, the other is told', async () => {
  const t = await start({ passwordSignup: 'on' });
  const r = await Promise.all([1, 2, 3].map(() => t.client().post('/api/signup', { username: 'same', password: 'longenough' })));
  assert.deepEqual(r.map(x => x.status).sort(), [201, 409, 409]);
  await t.stop();
});

test('the admin tool: a deleted account can’t be opened with Google any more', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2-')), file = path.join(dir, 'a.db');
  const { openDb } = require('../server/db.js'), db = openDb(file);
  db.prepare("INSERT INTO users (id, username, pass_hash, created_at) VALUES (1, 'zed', '!none', 1)").run();
  db.prepare("INSERT INTO identities (user_id, provider, subject, created_at) VALUES (1, 'google', 'zed', 1)").run();
  require('node:child_process').execFileSync(process.execPath, [path.join(__dirname, '../tools/admin.js'), 'delete-account', 'zed'], { env: { ...process.env, DB_PATH: file }, stdio: 'pipe' });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM identities').get().n, 0);
  db.close(); fs.rmSync(dir, { recursive: true });
});
