// Signing in without a password: Google (server/google.js) and a texted code (server/phone.js), tied to accounts through
// the identities table. Mounted by auth.js under /api. The rules that keep accounts safe:
//   - an outside sign-in opens only the account it was connected to. Nothing is ever matched by email address or name.
//   - connecting one to an account needs that account's own session plus a fresh proof (its password, or a sign-in in the
//     last 10 minutes), so a borrowed or stolen session can't quietly add a way in.
//   - every sign-in in progress belongs to the browser that started it (the c2b cookie), works once and soon expires.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { tx } = require('./db.js');
const { createGoogle } = require('./google.js');
const { ipKey, throttle } = require('./throttle.js');
const { cleanPhone, phoneId, createTwilio } = require('./phone.js');

const BROWSER = 'c2b';
const FLOW_MS = 15 * 60 * 1000;   // time to finish signing in on Google's page, or to pick a username after it
const PROOF_MS = 10 * 60 * 1000;  // how long a sign-in counts as fresh proof
const DAY = 864e5;
const NAMES = { google: 'Google', phone: 'phone number' };

// Google wants its own picture of its G on the button. It isn't in the repo; HOSTING.md says where to get it.
const LOGO = path.join(__dirname, '..', 'site', 'icons', 'google-g.svg');

const random = () => crypto.randomBytes(32).toString('base64url');
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');

// a small memory store whose entries expire; the oldest go first if someone floods it
function store(ms, max, now){
  const m = new Map();
  return {
    put(k, v){ for (const [x, e] of m){ if (e.until > now() && m.size < max) break; m.delete(x); } m.delete(k); m.set(k, { v, until: now() + ms }); },
    get(k){ const e = m.get(k); return e && e.until > now() ? e.v : null; },
    delete(k){ m.delete(k); },
  };
}
// only addresses on this site, so a crafted link can't send someone elsewhere after they sign in
function safeNext(s){
  if (typeof s !== 'string' || s.length > 500 || !s.startsWith('/')) return '';
  try { const u = new URL(s, 'http://site.invalid'); return u.origin === 'http://site.invalid' && !u.pathname.startsWith('//') && !u.pathname.startsWith('/api/') ? u.pathname + u.search + u.hash : ''; }
  catch (e) { return ''; }
}

// Settings come from the environment (HOSTING.md, "Signing in with Google"). Tests pass the same things as opts.signIn.
function settings(opts, env = process.env){
  const o = opts.signIn || {
    siteUrl: env.SITE_URL,
    google: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : null,
    phone: env.PHONE_SIGNIN === 'on' ? { key: env.PHONE_KEY, prefixes: env.PHONE_PREFIXES, dailyLimit: env.PHONE_DAILY_LIMIT,
      twilio: { keySid: env.TWILIO_API_KEY, keySecret: env.TWILIO_API_SECRET, serviceSid: env.TWILIO_VERIFY_SERVICE } } : null,
    passwordSignup: env.PASSWORD_SIGNUP,
  };
  const sites = new Map(); // host -> origin
  for (const s of String(o.siteUrl || '').split(',').map(x => x.trim()).filter(Boolean)){
    let u; try { u = new URL(s); } catch (e) { console.warn('SITE_URL: not an address: ' + s); continue; }
    if (u.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(u.hostname)) sites.set(u.host, u.origin);
    else console.warn('SITE_URL must start with https:// : ' + s);
  }
  const google = o.google && sites.size ? createGoogle(Object.assign({ now: opts.now }, o.google)) : null;
  if (o.google && !sites.size) console.warn('Google sign-in is off: set SITE_URL to the site\u2019s address.');
  let phone = null;
  if (o.phone){
    const t = o.phone.twilio || {};
    if (String(o.phone.key || '').length < 32 || !t.keySid || !t.keySecret || !t.serviceSid) console.warn('Phone sign-in is off: it needs PHONE_KEY (32 characters or more), TWILIO_API_KEY, TWILIO_API_SECRET and TWILIO_VERIFY_SERVICE.');
    else {
      const limit = Number(o.phone.dailyLimit ?? 50);
      phone = { key: o.phone.key, texts: createTwilio(t), dailyLimit: Number.isFinite(limit) && limit >= 0 ? limit : 50,
        prefixes: String(o.phone.prefixes || '+1').split(',').map(x => x.trim()).filter(x => /^\+[1-9]\d{0,3}$/.test(x)) };
    }
  }
  // once people can come in through Google, no new passwords are taken in (PASSWORD_SIGNUP=on keeps them)
  return { sites, google, phone, passwordSignup: o.passwordSignup === 'on' || (o.passwordSignup !== 'off' && !google) };
}

// Cross-site requests can't use these: browsers say where a request comes from. Programs that aren't browsers say nothing.
function sameOrigin(req, res, next){
  const site = req.get('sec-fetch-site'), origin = req.get('origin');
  let ok = true;
  if (site) ok = site === 'same-origin' || site === 'none';
  else if (origin){ try { ok = new URL(origin).host === req.get('host'); } catch (e) { ok = false; } }
  return ok ? next() : res.status(403).json({ error: 'That request came from another site.' });
}

// a: what auth.js lends: {config, startSession, sessionRow, publicUser, createAccount, saveGuest, nameProblem, checkPassword, hasPassword, secure}
function signInRouter(db, opts, a){
  const { sites, google, phone, passwordSignup } = a.config;
  const now = opts.now || Date.now;
  const r = express.Router();
  const flows = store(FLOW_MS, 5000, now);    // Google: state -> {browser, nonce, verifier, redirectUri, mode, userId, next}
  const texts = store(PROOF_MS, 5000, now);   // phone: browser -> {phone, subject, label, tries, mode, userId, next}
  const pending = store(FLOW_MS, 5000, now);  // proven, but one question left (a username, or leaving a guest behind): browser -> {...}
  const startsByIp = throttle(120, 36e5, now), textsByIp = throttle(5, 36e5, now), accountsByIp = throttle(60, 36e5, now); // a whole school can share one address

  const bad = (res, code, error, more) => res.status(code).json(Object.assign({ error }, more));
  const siteOf = req => sites.get(String(req.get('host') || '').toLowerCase()) || null;
  const googleHere = req => !!(google && siteOf(req));
  const identity = (provider, subject) => db.prepare('SELECT u.* FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = ? AND i.subject = ?').get(provider, subject) || null;
  const identitiesOf = id => db.prepare('SELECT provider, label, created_at FROM identities WHERE user_id = ?').all(id);
  const connect = (userId, p) => db.prepare('INSERT INTO identities (user_id, provider, subject, label, created_at) VALUES (?, ?, ?, ?, ?)').run(userId, p.provider, p.subject, p.label || '', now());
  const works = provider => provider === 'google' ? !!google : provider === 'phone' && !!phone;
  const proven = req => { const s = a.sessionRow(req); return !!s && now() - s.auth_at < PROOF_MS; };
  const clash = e => /UNIQUE constraint failed: identities/.test(e && e.message);

  // which browser this is, for as long as a sign-in takes (not a tracking cookie: it is random and gone in 15 minutes)
  const browserOf = req => { const c = req.cookies && req.cookies[BROWSER]; return typeof c === 'string' && c.length === 43 ? sha(c) : null; };
  function markBrowser(req, res){
    const c = random();
    res.cookie(BROWSER, c, { httpOnly: true, sameSite: 'lax', secure: a.secure || !!req.secure, maxAge: FLOW_MS, path: '/api' });
    return sha(c);
  }
  const keepBrowser = (req, res) => {
    const old = browserOf(req);
    if (!old) return markBrowser(req, res);
    res.cookie(BROWSER, req.cookies[BROWSER], { httpOnly: true, sameSite: 'lax', secure: a.secure || !!req.secure, maxAge: FLOW_MS, path: '/api' });
    return old;
  };

  // login: come in, or make an account. link: add this to the account you are in. confirm: prove again that it's you.
  const modeOf = req => { const m = (req.body || {}).mode; return m === 'link' || m === 'confirm' ? m : 'login'; };
  // may this request start a sign-in in that mode? Answers the request and returns false if not
  function mayStart(req, res, provider, mode){
    if (mode === 'login') return true;
    if (!req.user) return bad(res, 401, 'Not logged in.'), false;
    if (req.user.is_guest) return bad(res, 400, 'Save your guest account first.'), false;
    if (mode === 'confirm') return true;
    if (!proven(req)) return bad(res, 403, 'First confirm it\u2019s you.', { confirm: true }), false;
    if (identitiesOf(req.user.id).some(i => i.provider === provider)) return bad(res, 409, `This account already has a ${provider === 'google' ? 'Google account' : 'phone number'}. Disconnect it first.`), false;
    return true;
  }

  // Someone has proven that a Google account or phone number is theirs. Returns the page to send them to.
  function arrive(req, res, p, browser){
    const owner = identity(p.provider, p.subject);
    if (p.mode === 'link'){
      const me = req.user;
      if (!me || me.id !== p.userId || me.is_guest) return '/login?problem=changed';
      if (owner) return owner.id === me.id ? '/account?connected=' + p.provider : '/account?problem=taken';
      try { connect(me.id, p); } catch (e) { if (clash(e)) return '/account?problem=taken'; throw e; }
      return '/account?connected=' + p.provider;
    }
    if (p.mode === 'confirm'){ // the same person again, so this session may change how the account signs in
      const me = req.user, s = a.sessionRow(req);
      if (!me || !s || me.id !== p.userId) return '/login?problem=changed';
      if (!owner || owner.id !== me.id) return '/account?problem=different';
      db.prepare('UPDATE sessions SET auth_at = ? WHERE token = ?').run(now(), s.token);
      return '/account?confirmed=1';
    }
    const who = { provider: p.provider, subject: p.subject, label: p.label, next: p.next };
    const guest = req.user && req.user.is_guest ? req.user.id : 0;
    if (owner && !guest){ a.startSession(res, owner.id, req); return p.next || '/play'; }
    pending.put(browser, Object.assign(who, { kind: owner ? 'switch' : 'new', userId: owner ? owner.id : 0, guest }));
    return '/finish';
  }

  // what the pages may offer at this address
  r.get('/auth/options', (req, res) => {
    res.set('Cache-Control', 'no-store').json({ google: googleHere(req), google_logo: fs.existsSync(LOGO), phone: !!phone, phone_prefixes: phone ? phone.prefixes : [], password_signup: passwordSignup });
  });

  // ---------- Google ----------
  r.post('/auth/google/start', sameOrigin, async (req, res) => {
    if (!googleHere(req)) return bad(res, 404, 'Google sign-in isn\u2019t available at this address.');
    const mode = modeOf(req);
    if (!mayStart(req, res, 'google', mode)) return;
    if (!startsByIp.hit(ipKey(req.ip))) return bad(res, 429, 'Too many tries from here. Wait a while and try again.');
    const flow = { nonce: random(), verifier: random(), redirectUri: siteOf(req) + '/api/auth/google/callback', mode, userId: mode === 'login' ? 0 : req.user.id, next: safeNext((req.body || {}).next) };
    const state = random();
    let url;
    try { url = await google.authUrl({ state, nonce: flow.nonce, verifier: flow.verifier, redirectUri: flow.redirectUri }); }
    catch (e) { console.warn('Google sign-in: ' + e.message); return bad(res, 502, 'Google isn\u2019t answering right now. Try again in a minute.'); }
    flow.browser = keepBrowser(req, res);
    flows.put(sha(state), flow);
    res.json({ url });
  });

  r.get('/auth/google/callback', async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    const { state, code, error } = req.query;
    const id = typeof state === 'string' ? sha(state) : '', flow = flows.get(id), browser = browserOf(req);
    // a state from another browser is refused and left alone, so nobody can end someone else's sign-in
    if (!google || !flow || !browser || flow.browser !== browser) return res.redirect(303, '/login?problem=expired');
    flows.delete(id);
    const back = flow.mode === 'login' ? '/login' : '/account';
    if (error || typeof code !== 'string' || !code) return res.redirect(303, back + '?problem=' + (error === 'access_denied' ? 'cancelled' : 'google'));
    try {
      const { subject } = await google.finish({ code, nonce: flow.nonce, verifier: flow.verifier, redirectUri: flow.redirectUri });
      // who is logged in may have changed while Google was answering
      req.user = a.userNow(req);
      res.redirect(303, arrive(req, res, { provider: 'google', subject, label: '', mode: flow.mode, userId: flow.userId, next: flow.next }, browser));
    } catch (e) {
      console.warn('Google sign-in: ' + e.message);
      res.redirect(303, back + '?problem=google');
    }
  });

  // ---------- phone ----------
  r.post('/auth/phone/start', sameOrigin, async (req, res) => {
    if (!phone) return bad(res, 404, 'Phone sign-in isn\u2019t available.');
    const mode = modeOf(req);
    if (!mayStart(req, res, 'phone', mode)) return;
    const number = cleanPhone((req.body || {}).phone, phone.prefixes);
    if (!number) return bad(res, 400, phone.prefixes.join() === '+1' ? 'Enter a US or Canadian mobile number, with its area code.' : `Enter your mobile number with its country code (${phone.prefixes.join(', ')}).`);
    const t = now(), subject = phoneId(phone.key, number);
    db.prepare('DELETE FROM phone_texts WHERE sent_at < ?').run(t - DAY);
    const mine = db.prepare('SELECT COUNT(*) n, MAX(sent_at) last FROM phone_texts WHERE phone_hash = ?').get(subject);
    if (mine.last && t - mine.last < 60000) return bad(res, 429, 'A code was just sent to that number. Wait a minute before asking for another.');
    if (mine.n >= 5) return bad(res, 429, 'Too many codes for that number today. Try again tomorrow.');
    if (!textsByIp.hit(ipKey(req.ip))) return bad(res, 429, 'Too many codes from here. Try again in an hour.');
    if (db.prepare('SELECT COUNT(*) n FROM phone_texts').get().n >= phone.dailyLimit) return bad(res, 503, 'Phone sign-in has reached today\u2019s limit. Try again tomorrow, or sign in another way.');
    // counted before it is sent, so many requests at once can't slip past the limits
    db.prepare('INSERT INTO phone_texts (phone_hash, sent_at) VALUES (?, ?)').run(subject, t);
    try { await phone.texts.send(number); }
    catch (e) { console.warn('Phone sign-in: ' + e.message); return bad(res, 502, 'The code couldn\u2019t be sent. Check the number, or try again later.'); }
    texts.put(keepBrowser(req, res), { phone: number, subject, label: number.slice(-2), tries: 0, mode, userId: mode === 'login' ? 0 : req.user.id, next: safeNext((req.body || {}).next) });
    res.json({ ok: true });
  });

  r.post('/auth/phone/check', sameOrigin, async (req, res) => {
    const browser = browserOf(req), flow = phone && browser && texts.get(browser);
    if (!flow) return bad(res, 400, 'That code has expired. Ask for a new one.', { again: true });
    const code = String((req.body || {}).code || '').replace(/\s/g, '');
    if (!/^\d{4,10}$/.test(code)) return bad(res, 400, 'Enter the code from the text message.');
    if (++flow.tries > 5){ texts.delete(browser); return bad(res, 429, 'Too many wrong codes. Ask for a new one.', { again: true }); }
    let ok;
    try { ok = await phone.texts.check(flow.phone, code); }
    catch (e) { console.warn('Phone sign-in: ' + e.message); return bad(res, 502, 'The code couldn\u2019t be checked. Try again in a minute.'); }
    if (ok === null){ texts.delete(browser); return bad(res, 400, 'That code has expired. Ask for a new one.', { again: true }); }
    if (!ok) return bad(res, 400, 'That isn\u2019t the code. Check the text message and try again.');
    if (texts.get(browser) !== flow) return bad(res, 400, 'That code has been used. Ask for a new one.', { again: true });
    texts.delete(browser);
    req.user = a.userNow(req);
    res.json({ go: arrive(req, res, Object.assign({ provider: 'phone' }, flow), browser) });
  });

  // ---------- the one question left ----------
  const left = req => { const b = browserOf(req); return { b, p: b && pending.get(b) }; };
  const gone = res => bad(res, 400, 'That sign-in has expired. Start again.', { again: true });

  r.get('/auth/pending', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { p } = left(req);
    if (!p) return res.json({ kind: null });
    const guest = p.guest && req.user && req.user.id === p.guest ? a.publicUser(req.user) : null;
    const owner = p.kind === 'switch' ? db.prepare('SELECT username FROM users WHERE id = ?').get(p.userId) : null;
    res.json({ kind: p.kind, provider: NAMES[p.provider], next: p.next, username: owner ? owner.username : null,
      guest: guest && { username: guest.username, coins: guest.coins, games: guest.games_turns + guest.games_realtime } });
  });

  // a new account, or the guest who is playing right now becomes one and keeps everything
  r.post('/auth/finish', sameOrigin, (req, res) => {
    const { b, p } = left(req);
    if (!p || p.kind !== 'new') return gone(res);
    const { username, country } = req.body || {};
    // they came as a guest, so a new empty account would quietly lose that guest's games
    if (p.guest && !(req.user && req.user.id === p.guest && req.user.is_guest)) return gone(res);
    const problem = a.nameProblem(username);
    if (problem) return bad(res, problem.code, problem.error);
    if (!p.guest && !accountsByIp.hit(ipKey(req.ip))) return bad(res, 429, 'Too many new accounts from here. Try again in an hour.');
    let id;
    try {
      id = tx(db, () => {
        const uid = p.guest ? a.saveGuest(p.guest, username) : a.createAccount(username, country);
        connect(uid, p);
        if (p.guest) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(uid);
        return uid;
      });
    } catch (e) {
      if (clash(e)){ pending.delete(b); return bad(res, 409, 'That sign-in already has an account. Start again to use it.', { again: true }); }
      throw e;
    }
    pending.delete(b);
    a.startSession(res, id, req);
    res.status(201).json({ go: p.next || '/play' });
  });

  // "I already have an account": its password proves it, and from then on this sign-in opens it
  r.post('/auth/finish/existing', sameOrigin, async (req, res) => {
    const { b, p } = left(req);
    if (!p || p.kind !== 'new') return gone(res);
    const { username, password } = req.body || {};
    const c = await a.checkPassword(req, username, password);
    if (!c.user) return bad(res, c.code, c.error);
    if (pending.get(b) !== p) return gone(res); // finished in another tab while the password was checked
    if (identitiesOf(c.user.id).some(i => i.provider === p.provider)) return bad(res, 409, 'That account is already connected to a different ' + (p.provider === 'google' ? 'Google account.' : 'phone number.'));
    try { connect(c.user.id, p); }
    catch (e) { if (clash(e)) return bad(res, 409, 'That sign-in already has an account. Start again to use it.', { again: true }); throw e; }
    pending.delete(b);
    a.startSession(res, c.user.id, req);
    res.json({ go: p.next || '/account?connected=' + p.provider });
  });

  // a guest signed in with something that already has an account, and chose to go to that account
  r.post('/auth/finish/switch', sameOrigin, (req, res) => {
    const { b, p } = left(req);
    if (!p || p.kind !== 'switch') return gone(res);
    const owner = identity(p.provider, p.subject);
    if (!owner || owner.id !== p.userId) return gone(res);
    pending.delete(b);
    a.startSession(res, owner.id, req);
    res.json({ go: p.next || '/play' });
  });

  // ---------- your own account ----------
  const member = (req, res, next) => !req.user ? bad(res, 401, 'Not logged in.') : req.user.is_guest ? bad(res, 400, 'Save your guest account first.') : next();
  const fresh = (req, res, next) => proven(req) ? next() : bad(res, 403, 'First confirm it\u2019s you.', { confirm: true });
  const others = req => db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(req.user.id, a.sessionRow(req).token);

  r.get('/account/sign-in', member, (req, res) => {
    const out = { password: a.hasPassword(req.user), google: null, phone: null, confirmed: proven(req),
      others: db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND token != ? AND expires_at > ?').get(req.user.id, a.sessionRow(req).token, Date.now()).n };
    for (const i of identitiesOf(req.user.id)) out[i.provider] = { since: i.created_at, ends: i.label };
    res.set('Cache-Control', 'no-store').json(out);
  });
  r.post('/account/confirm', sameOrigin, member, async (req, res) => {
    const c = await a.checkPassword(req, req.user.username, (req.body || {}).password);
    if (!c.user) return bad(res, c.code === 401 ? 403 : c.code, c.code === 401 ? 'That password is wrong.' : c.error);
    db.prepare('UPDATE sessions SET auth_at = ? WHERE token = ?').run(now(), a.sessionRow(req).token);
    res.json({ ok: true });
  });
  // a lost phone, or a computer at school: logs out every browser but this one. It only ever takes access away, so it asks for no proof
  r.post('/account/logout-others', sameOrigin, member, (req, res) => { others(req); res.json({ ok: true }); });
  // both of these log the account out everywhere else, and never take away the last way in
  r.post('/account/disconnect', sameOrigin, member, fresh, (req, res) => {
    const { provider } = req.body || {}, mine = identitiesOf(req.user.id);
    if (!mine.some(i => i.provider === provider)) return bad(res, 404, 'That isn\u2019t connected.');
    if (!a.hasPassword(req.user) && !mine.some(i => i.provider !== provider && works(i.provider))) return bad(res, 409, 'That is your only way to sign in. Connect another one first.');
    db.prepare('DELETE FROM identities WHERE user_id = ? AND provider = ?').run(req.user.id, provider);
    others(req);
    res.json({ ok: true });
  });
  r.post('/account/remove-password', sameOrigin, member, fresh, (req, res) => {
    if (!a.hasPassword(req.user)) return bad(res, 409, 'This account has no password.');
    if (!identitiesOf(req.user.id).some(i => works(i.provider))) return bad(res, 409, 'Connect Google first, so you can still sign in.');
    db.prepare("UPDATE users SET pass_hash = '!none' WHERE id = ?").run(req.user.id);
    others(req);
    res.json({ ok: true });
  });
  return r;
}

module.exports = { signInRouter, settings, sameOrigin, safeNext };
