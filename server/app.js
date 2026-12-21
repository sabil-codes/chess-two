// The Squareless Chess website: static pages, the game, the API, and live ranked games.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const { openDb } = require('./db.js');
const { authRouter, loadUser, userFromToken, tokenFromCookieHeader } = require('./auth.js');
const { rulesRouter, seedRules, getOfficial } = require('./rules.js');
const { statsRouter, recordGame } = require('./ratings.js');
const { createLive } = require('./live.js');
const { createChallenges, socialRouter } = require('./social.js');
const { shopRouter, buddyLook, emotesOf } = require('./shop.js');
const { puzzlesRouter } = require('./puzzles.js');
const { presenceRouter } = require('./presence.js');
const community = require('./community.js');
const { progressRouter, addXp } = require('./progress.js');
const { createAssets, smallJson } = require('./assets.js');

const ROOT = path.join(__dirname, '..');

// opts: {dbPath, adminUsername, secureCookies, live: {speed, countdown, disconnectMs, ...}, community: false to turn off
// community opponents in the live server}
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

  app.use('/api', smallJson);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', authRouter(db, opts));
  app.use('/api/rules', rulesRouter(db));
  app.use('/api', statsRouter(db));
  const challenges = createChallenges(opts.now);
  app.use('/api', socialRouter(db, challenges));
  app.use('/api', shopRouter(db));
  app.use('/api', puzzlesRouter(db));
  app.use('/api', progressRouter(db, { storyMinMs: opts.storyMinMs }));
  app.use('/api', presenceRouter(db, () => live));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // pages, scripts, models and media: compressed, and kept by the browser until the file changes (server/assets.js)
  const assets = createAssets(ROOT), stat = assets.serve;
  app.use('/chess-two', stat('chess-two'));
  app.use('/engine', stat('engine'));
  app.use('/jellybrawl', stat('jellybrawl'));
  app.use('/', stat('site'));
  // (overnight) an 8-bit page for addresses that lead nowhere (the API keeps its JSON 404 above)
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.accepts('html')) return next();
    const f = path.join(ROOT, 'site', '404.html');
    if (!fs.existsSync(f)) return next();
    return assets.sendPage(req, res.status(404), f);
  });

  // community players for the live server: opponents for anyone left waiting in a ranked queue, and challenge answers
  const getRow = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const practice = new Set(String(opts.botUsernames ?? process.env.BOT_USERNAMES ?? 'practice-bot,practice-bot-rt').toLowerCase().split(',').map(x => x.trim()));
  const communityHooks = {
    pick: (mode, elo, busy) => community.pickOpponent(db, mode, elo, busy),
    prepare: (id, mode) => { const row = getRow(id); if (row) community.refreshRating(db, row, mode); },
    persona: u => {
      const row = u && getRow(u.id);
      if (!row || !row.is_bot) return null;
      const p = community.find(row.username), elo = Math.max(row.elo_turns, row.elo_realtime);
      if (p) return community.chatPersona(p, elo);
      // accounts of the retired bot fleet play the same way; the practice opponent (tools/bot.js) plays for itself
      if (practice.has(row.username.toLowerCase())) return null;
      return community.chatPersona({ username: row.username, persona: 'regular Squareless Chess player', elo_turns: elo }, elo);
    },
  };

  let live = null;
  // attach(httpServer) starts live ranked games on /ws for that server
  function attach(server){
    live = createLive(Object.assign({
      server,
      authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)),
      getRules: mode => getOfficial(db, mode),
      onGameEnd: rec => {
        const out = recordGame(db, rec);
        // battle pass XP for each player: a finished online game, more for a win (simulated players earn none)
        try { for (const [side, u] of [['w', rec.white], ['b', rec.black]]){
          const row = u && getRow(u.id); if (!row || row.is_bot) continue;
          addXp(db, row.id, rec.winner === side ? 'onlineWin' : 'onlineGame', rec.id);
        } } catch (e) { console.warn('battle pass XP', e); }
        return out;
      },
      challenges,
      getUser: getRow,
      buddy: u => buddyLook(db, getRow(u.id) || u),
      emotes: u => emotesOf(db, getRow(u.id) || u),
      community: opts.community === false ? null : communityHooks,
    }, opts.live || {}));
    server.on('close', () => live.close());
    return live;
  }
  return { app, db, attach, challenges, get live(){ return live; } };
}

module.exports = { createApp };
