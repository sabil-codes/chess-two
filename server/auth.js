// Accounts: sign up, log in, log out, who am I. Passwords hashed with bcrypt; sessions are random
// tokens in an httpOnly cookie, stored in the sessions table.
'use strict';
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');

const COOKIE = 'c2s';
const SESSION_DAYS = 30;
const SIGNUP_LIMIT = 5;
const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
const FAIL_LIMIT = 10, FAIL_WINDOW = 15 * 60 * 1000;

const publicUser = u => u && {
  id: u.id, username: u.username, is_admin: !!u.is_admin, is_bot: !!u.is_bot,
  elo_turns: Math.round(u.elo_turns), elo_realtime: Math.round(u.elo_realtime),
  games_turns: u.games_turns, games_realtime: u.games_realtime,
};

function userFromToken(db, token){
  if (!token || typeof token !== 'string') return null;
  const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?`).get(token, Date.now());
  return row || null;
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
  // practice bots (tools/bot.js) sign up under these names; games against a bot are never rated
  const bots = new Set(String(opts.botUsernames ?? process.env.BOT_USERNAMES ?? 'practice-bot,practice-bot-rt').toLowerCase().split(',').map(s => s.trim()).filter(Boolean));
  const signups = new Map(); // ip -> [timestamps]: at most SIGNUP_LIMIT new accounts per address per hour
  const secure = !!opts.secureCookies;
  const fails = new Map(); // username (lower case) -> [timestamps]
  const r = express.Router();

  // the cookie is HTTPS-only when the site says so, or when this request came over HTTPS (through a tunnel or proxy)
  function startSession(res, userId, req){
    const token = crypto.randomBytes(32).toString('hex');
    const expires = Date.now() + SESSION_DAYS * 864e5;
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: secure || !!(req && req.secure), maxAge: SESSION_DAYS * 864e5, path: '/' });
  }
  const bad = (res, code, error) => res.status(code).json({ error });

  r.post('/signup', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !USERNAME.test(username))
      return bad(res, 400, 'Usernames are 3 to 20 letters, numbers, _ or -.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200)
      return bad(res, 400, 'Passwords need at least 8 characters.');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username))
      return bad(res, 409, 'That username is taken.');
    const ip = req.ip || '', t = Date.now(), mine = (signups.get(ip) || []).filter(x => t - x < 36e5);
    if (mine.length >= SIGNUP_LIMIT) return bad(res, 429, 'Too many new accounts from here. Try again in an hour.');
    mine.push(t); signups.set(ip, mine);
    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare('INSERT INTO users (username, pass_hash, is_admin, is_bot, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(username, hash, admin && username.toLowerCase() === admin ? 1 : 0, bots.has(username.toLowerCase()) ? 1 : 0, Date.now());
    startSession(res, Number(info.lastInsertRowid), req);
    res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)));
  });

  r.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') return bad(res, 400, 'Enter your username and password.');
    const key = username.toLowerCase(), t = Date.now();
    const recent = (fails.get(key) || []).filter(x => t - x < FAIL_WINDOW);
    if (recent.length >= FAIL_LIMIT) return bad(res, 429, 'Too many tries. Wait a few minutes and try again.');
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!u || !bcrypt.compareSync(password, u.pass_hash)){
      recent.push(t); fails.set(key, recent);
      return bad(res, 401, 'Wrong username or password.');
    }
    fails.delete(key);
    startSession(res, u.id, req);
    res.json(publicUser(u));
  });

  r.post('/logout', (req, res) => {
    const token = req.cookies && req.cookies[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.post('/password', requireUser, (req, res) => {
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

module.exports = { authRouter, loadUser, requireUser, requireAdmin, userFromToken, tokenFromCookieHeader, publicUser, COOKIE };
