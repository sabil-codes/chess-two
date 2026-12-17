// The Chess Two website: static pages, the game, the API, and live ranked games.
'use strict';
const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { openDb } = require('./db.js');
const { authRouter, loadUser, userFromToken, tokenFromCookieHeader } = require('./auth.js');
const { rulesRouter, seedRules, getOfficial } = require('./rules.js');
const { statsRouter, recordGame } = require('./ratings.js');
const { createLive } = require('./live.js');
const { createChallenges, socialRouter } = require('./social.js');

const ROOT = path.join(__dirname, '..');

// opts: {dbPath, adminUsername, secureCookies, live: {speed, countdown, disconnectMs}}
function createApp(opts = {}){
  const db = openDb(opts.dbPath || ':memory:');
  seedRules(db);
  const app = express();
  app.disable('x-powered-by');
  // behind a tunnel or reverse proxy on this machine (cloudflared, Caddy), trust its X-Forwarded-For for req.ip
  app.set('trust proxy', 'loopback');
  // through the tunnel, plain http becomes https
  app.use((req, res, next) => req.headers['x-forwarded-proto'] === 'http' && req.protocol === 'http'
    ? res.redirect(301, 'https://' + req.hostname + req.originalUrl) : next());
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' });
    next();
  });
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());
  app.use(loadUser(db));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', authRouter(db, opts));
  app.use('/api/rules', rulesRouter(db));
  app.use('/api', statsRouter(db));
  const challenges = createChallenges(opts.now);
  app.use('/api', socialRouter(db, challenges));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  const stat = dir => express.static(path.join(ROOT, dir), { extensions: ['html'] });
  app.use('/chess-two', stat('chess-two'));
  app.use('/engine', stat('engine'));
  app.use('/jellybrawl', stat('jellybrawl'));
  app.use('/', stat('site'));

  let live = null;
  // attach(httpServer) starts live ranked games on /ws for that server
  function attach(server){
    live = createLive(Object.assign({
      server,
      authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)),
      getRules: mode => getOfficial(db, mode),
      onGameEnd: rec => recordGame(db, rec),
      challenges,
      getUser: id => db.prepare('SELECT * FROM users WHERE id = ?').get(id),
    }, opts.live || {}));
    server.on('close', () => live.close());
    return live;
  }
  return { app, db, attach, challenges, get live(){ return live; } };
}

module.exports = { createApp };
