// Accounts: sign up, log in, log out, who am I. Passwords hashed with bcrypt; sessions are random
// tokens in an httpOnly cookie, stored in the sessions table. Google and phone sign-in are in signin.js.
'use strict';
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { signInRouter, settings, sameOrigin } = require('./signin.js');

const COOKIE = 'c2s';
const SESSION_DAYS = 30;
const SIGNUP_LIMIT = 5;
const GUEST_LIMIT = 10; // guest players per network address per hour
const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
const COUNTRY = /^[A-Z]{2}$/;
const FAIL_LIMIT = 10, FAIL_WINDOW = 15 * 60 * 1000;
const COUNTRIES = ['US','GB','DE','FR','JP','CN','IN','BR','AU','CA','KR','MX','ES','IT','NL','SE','NO','DK','FI','PL','RU','UA','ZA','NG','EG','KE','AR','CL','CO','PE','TH','VN','PH','ID','MY','SG','NZ','IE','PT','GR','TR','SA','AE','IL','PK','BD','LK','UA'];
const AVATARS = ['classic','rook','bishop','knight','queen','pawn','castle','gem','star','diamond','crystal','shadow','ember','frost','thunder','storm','leaf','blade','axe','sword','shield','wings','halo','skull','dragon','phoenix','raven','wolf','lion','eagle','shark','cobra','fox','bear','owl','hare','crane','raptor'];

const publicUser = u => u && {
  id: u.id, username: u.username, is_admin: !!u.is_admin, is_guest: !!u.is_guest,
  elo_turns: Math.round(u.elo_turns), elo_realtime: Math.round(u.elo_realtime),
  games_turns: u.games_turns, games_realtime: u.games_realtime,
  country: u.country, avatar: u.avatar, points: u.points, coins: u.coins || 0, equipped_kit: u.equipped_kit,
  owned_kits: typeof u.owned_kits === 'string' ? JSON.parse(u.owned_kits) : u.owned_kits,
  perks: parseList(u.perks), buddy: parseBuddy(u.buddy), equipped_intro: u.equipped_intro || '', equipped_board: u.equipped_board || '',
};
function parseList(v){ if (Array.isArray(v)) return v; try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// the saved avatar (a clean spec; site/avatars.js; skins, gear and tier are checked again by the shop), or null
function parseBuddy(v){
  if (!v) return null;
  try { return require('../site/avatars.js').sanitize(typeof v === 'string' ? JSON.parse(v) : v); } catch (e) { return null; }
}

function userFromToken(db, token){
  if (!token || typeof token !== 'string') return null;
  const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?`).get(token, Date.now());
  return row || null;
}

// the live session behind a cookie: {token, user_id, expires_at, auth_at}, or null
function sessionRow(db, token){
  if (!token || typeof token !== 'string') return null;
  return db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > ?').get(token, Date.now()) || null;
}

// reads the session cookie straight from a raw request (the WebSocket upgrade has no Express on it)
function tokenFromCookieHeader(header){
  for (const part of String(header || '').split(';')){
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function authRouter(db, opts = {}){
  // The account that signs up with this name becomes the admin. Unset by default, so that on a public site nobody can
  // claim admin by signing up first; set ADMIN_USERNAME, or use `node tools/admin.js make-admin <name>`.
  const admin = String(opts.adminUsername ?? process.env.ADMIN_USERNAME ?? '').toLowerCase();
  // the practice opponent (tools/bot.js) signs up under these names
  const bots = new Set(String(opts.botUsernames ?? process.env.BOT_USERNAMES ?? 'practice-bot,practice-bot-rt').toLowerCase().split(',').map(s => s.trim()).filter(Boolean));
  const signups = new Map(); // ip -> [timestamps]: at most SIGNUP_LIMIT new accounts per address per hour
  const secure = !!opts.secureCookies;
  const fails = new Map(); // username (lower case) -> [timestamps]
  const r = express.Router();

  // the cookie is HTTPS-only when the site says so, or when this request came over HTTPS (through a tunnel or proxy)
  function startSession(res, userId, req){
    const token = crypto.randomBytes(32).toString('hex');
    const expires = Date.now() + SESSION_DAYS * 864e5;
    db.prepare('INSERT INTO sessions (token, user_id, expires_at, auth_at) VALUES (?, ?, ?, ?)').run(token, userId, expires, Date.now());
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: secure || !!(req && req.secure), maxAge: SESSION_DAYS * 864e5, path: '/' });
  }
  const bad = (res, code, error) => res.status(code).json({ error });

  // what is wrong with a username someone picked, or null
  function nameProblem(username){
    if (typeof username !== 'string' || !USERNAME.test(username)) return { code: 400, error: 'Usernames are 3 to 20 letters, numbers, _ or -.' };
    if (/^guest-/i.test(username)) return { code: 400, error: 'Usernames can\u2019t start with guest-.' };
    if (bots.has(username.toLowerCase()) || db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) return { code: 409, error: 'That username is taken.' };
    return null;
  }
  const isAdminName = username => admin && username.toLowerCase() === admin ? 1 : 0;
  const safeCountry = c => typeof c === 'string' && COUNTRY.test(c.toUpperCase()) ? c.toUpperCase() : 'US';
  const hasPassword = u => String(u.pass_hash).startsWith('$2');
  // the right password for a username -> {user}; otherwise {code, error}. Ten wrong ones lock the name for a while.
  function checkPassword(username, password){
    if (typeof username !== 'string' || typeof password !== 'string') return { code: 400, error: 'Enter your username and password.' };
    const key = username.toLowerCase(), t = Date.now();
    const recent = (fails.get(key) || []).filter(x => t - x < FAIL_WINDOW);
    if (recent.length >= FAIL_LIMIT) return { code: 429, error: 'Too many tries. Wait a few minutes and try again.' };
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!u || !bcrypt.compareSync(password, u.pass_hash)){
      recent.push(t); fails.set(key, recent);
      return { code: 401, error: 'Wrong username or password.' };
    }
    fails.delete(key);
    return { user: u };
  }
  const NO_PASSWORDS = 'New accounts here sign in with Google.';
  // the practice bots (tools/bot.js) sign up from this machine with a password
  const localBot = (req, name) => typeof name === 'string' && bots.has(name.toLowerCase()) && /^(::1|(::ffff:)?127\.)/.test(req.ip || '');
  const config = settings(opts);
  r.use(signInRouter(db, opts, {
    config, startSession, publicUser, nameProblem, checkPassword, hasPassword, secure,
    sessionRow: req => sessionRow(db, req.cookies && req.cookies[COOKIE]),
    userNow: req => userFromToken(db, req.cookies && req.cookies[COOKIE]),
    createAccount: (username, country) => Number(db.prepare("INSERT INTO users (username, pass_hash, is_admin, created_at, country, avatar, points, equipped_kit, owned_kits) VALUES (?, '!none', ?, ?, ?, ?, 150, 'classic', '[\"classic\"]')")
      .run(username, isAdminName(username), Date.now(), safeCountry(country), 'avatar-' + Math.floor(Math.random() * AVATARS.length)).lastInsertRowid),
    saveGuest: (id, username) => { db.prepare("UPDATE users SET username = ?, pass_hash = '!none', is_guest = 0, is_admin = ? WHERE id = ? AND is_guest = 1").run(username, isAdminName(username), id); return id; },
  }));

  r.post('/signup', sameOrigin, (req, res) => {
    const { username, password, country } = req.body || {};
    if (!config.passwordSignup && !localBot(req, username)) return bad(res, 403, NO_PASSWORDS);
    if (typeof username !== 'string' || !USERNAME.test(username))
      return bad(res, 400, 'Usernames are 3 to 20 letters, numbers, _ or -.');
    if (/^guest-/i.test(username)) return bad(res, 400, 'Usernames can\u2019t start with guest-.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200)
      return bad(res, 400, 'Passwords need at least 8 characters.');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username))
      return bad(res, 409, 'That username is taken.');
    const ip = req.ip || '', t = Date.now(), mine = (signups.get(ip) || []).filter(x => t - x < 36e5);
    if (mine.length >= SIGNUP_LIMIT) return bad(res, 429, 'Too many new accounts from here. Try again in an hour.');
    mine.push(t); signups.set(ip, mine);
    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare('INSERT INTO users (username, pass_hash, is_admin, is_bot, created_at, country, avatar, points, equipped_kit, owned_kits) VALUES (?, ?, ?, ?, ?, ?, ?, 150, \'classic\', \'[\"classic\"]\')')
      .run(username, hash, admin && username.toLowerCase() === admin ? 1 : 0, bots.has(username.toLowerCase()) ? 1 : 0, Date.now(), safeCountry(country), 'avatar-' + Math.floor(Math.random() * AVATARS.length));
    startSession(res, Number(info.lastInsertRowid), req);
    res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)));
  });

  // Play as a guest: no form. A guest gets a name like guest-7k3m9 and a normal session, plays everything (ranked
  // included, so it has real ratings) and can keep the account later with /api/claim. Without the cookie it is gone.
  const guests = new Map(); // ip -> [timestamps]
  r.post('/guest', sameOrigin, (req, res) => {
    if (req.user) return res.json(publicUser(req.user));
    const ip = req.ip || '', t = Date.now(), mine = (guests.get(ip) || []).filter(x => t - x < 36e5);
    if (mine.length >= GUEST_LIMIT) return bad(res, 429, 'Too many guest players from here. Try again in an hour, or create an account.');
    mine.push(t); guests.set(ip, mine);
    let name;
    do name = 'guest-' + crypto.randomBytes(4).readUInt32BE(0).toString(36).slice(0, 5).padStart(5, '0');
    while (db.prepare('SELECT 1 FROM users WHERE username = ?').get(name));
    const info = db.prepare("INSERT INTO users (username, pass_hash, is_guest, created_at, country, avatar, points, equipped_kit, owned_kits) VALUES (?, '!guest', 1, ?, ?, ?, 150, 'classic', '[\"classic\"]')").run(name, Date.now(), COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)], 'avatar-' + Math.floor(Math.random() * AVATARS.length));
    startSession(res, Number(info.lastInsertRowid), req);
    res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)));
  });
  // a guest keeps its ratings and games by choosing a username and password
  r.post('/claim', sameOrigin, requireUser, (req, res) => {
    if (!req.user.is_guest) return bad(res, 400, 'This account is already saved.');
    if (!config.passwordSignup) return bad(res, 403, NO_PASSWORDS);
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !USERNAME.test(username) || /^guest-/i.test(username))
      return bad(res, 400, 'Usernames are 3 to 20 letters, numbers, _ or -, and can\u2019t start with guest-.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200)
      return bad(res, 400, 'Passwords need at least 8 characters.');
    const taken = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (taken && taken.id !== req.user.id) return bad(res, 409, 'That username is taken.');
    if (bots.has(username.toLowerCase())) return bad(res, 409, 'That username is taken.');
    db.prepare('UPDATE users SET username = ?, pass_hash = ?, is_guest = 0, is_admin = ? WHERE id = ?')
      .run(username, bcrypt.hashSync(password, 10), admin && username.toLowerCase() === admin ? 1 : 0, req.user.id);
    res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
  });

  r.post('/login', sameOrigin, (req, res) => {
    const { username, password } = req.body || {}, c = checkPassword(username, password), u = c.user;
    if (!u) return bad(res, c.code, c.error);
    startSession(res, u.id, req);
    res.json(publicUser(u));
  });

  r.post('/logout', sameOrigin, (req, res) => {
    const token = req.cookies && req.cookies[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.post('/account/profile', sameOrigin, requireUser, (req, res) => {
    const { country, avatar } = req.body || {};
    const updates = [];
    const params = [];
    if (typeof country === 'string' && COUNTRY.test(country.toUpperCase())){
      updates.push('country = ?'); params.push(country.toUpperCase());
    }
    if (typeof avatar === 'string' && avatar.length > 0 && avatar.length <= 50){
      updates.push('avatar = ?'); params.push(avatar);
    }
    if (updates.length === 0) return res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
    params.push(req.user.id);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
  });

  r.post('/password', sameOrigin, requireUser, (req, res) => {
    const { current, next } = req.body || {};
    if (typeof current !== 'string' || typeof next !== 'string')
      return bad(res, 400, 'Enter your current and new passwords.');
    if (next.length < 8 || next.length > 200)
      return bad(res, 400, 'Passwords need at least 8 characters.');
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(req.user.username);
    if (!u || !bcrypt.compareSync(current, u.pass_hash))
      return bad(res, 403, 'Your current password is wrong.');
    const hash = bcrypt.hashSync(next, 10);
    const token = req.cookies[COOKIE];
    db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hash, u.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(u.id, token);
    res.json({ ok: true });
  });

  // like /me, but 200 with {user: null} when logged out, so pages can ask without an error in the console
  r.get('/session', (req, res) => res.json({ user: publicUser(req.user) || null }));

  r.get('/me', (req, res) => {
    if (!req.user) return bad(res, 401, 'Not logged in.');
    res.json(publicUser(req.user));
  });
  return r;
}

// puts the logged-in user (or null) on every request
const loadUser = db => (req, res, next) => { req.user = userFromToken(db, req.cookies && req.cookies[COOKIE]); next(); };
const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'Not logged in.' });
const requireAdmin = (req, res, next) => !req.user ? res.status(401).json({ error: 'Not logged in.' })
  : req.user.is_admin ? next() : res.status(403).json({ error: 'Only the admin can do that.' });

module.exports = { authRouter, loadUser, requireUser, requireAdmin, userFromToken, tokenFromCookieHeader, publicUser, COOKIE, COUNTRY };
