// The Squareless Chess website: static pages, the game, the API, and live ranked games.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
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
const { createChess, chessRouter } = require('./chess.js');
const { progressRouter, addXp } = require('./progress.js');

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
  app.use('/api/chess', chessRouter(db, () => chess)); // regular chess (server/chess.js)
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // Pages name their scripts and styles with ?v=<hash of the file>, so a browser or Cloudflare never keeps an old copy
  // after an update (Cloudflare tells browsers to keep scripts for 4 hours). Pages themselves are always re-checked.
  const ASSETS = { '/site.js': 'site/site.js', '/site.css': 'site/site.css', '/board.js': 'site/board.js', '/demo.js': 'site/demo.js',
    '/engine/engine.js': 'engine/engine.js', '../engine/engine.js': 'engine/engine.js',
    '/engine/puzzles.js': 'engine/puzzles.js', '../engine/puzzles.js': 'engine/puzzles.js',
    '/engine/ai.js': 'engine/ai.js', '../engine/ai.js': 'engine/ai.js',
    '/landing3d.js': 'site/landing3d.js', '/vendor/three.min.js': 'site/vendor/three.min.js',
    '/kits.js': 'site/kits.js', '/worldmap.js': 'site/worldmap.js', '/content-pack.js': 'site/content-pack.js',
    '/engine/chess.js': 'engine/chess.js', '/engine/chess-ai.js': 'engine/chess-ai.js', '/chess.css': 'site/chess.css',
    '/chess-board.js': 'site/chess-board.js', '/chess-page.js': 'site/chess-page.js' };
  const pageCache = new Map(); // file -> {mtime, html}
  function versioned(file){
    const st = fs.statSync(file), hit = pageCache.get(file);
    if (hit && hit.mtime === st.mtimeMs && hit.assets === assetStamp()) return hit.html;
    let html = fs.readFileSync(file, 'utf8');
    html = html.replace(/(src|href)="((?:\.\.)?\/[^"?]+\.(?:js|css))"/g, (m, attr, url) => {
      const f = ASSETS[url];
      if (!f) return m;
      const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 10);
      return `${attr}="${url}?v=${v}"`;
    });
    pageCache.set(file, { mtime: st.mtimeMs, assets: assetStamp(), html });
    return html;
  }
  const assetStamp = () => Object.values(ASSETS).map(f => { try { return fs.statSync(path.join(ROOT, f)).mtimeMs; } catch (e) { return 0; } }).join(',');
  function pages(dir){
    const base = path.join(ROOT, dir);
    return (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path === '/' && !req.originalUrl.split('?')[0].endsWith('/')) return next(); // let static add the slash
      let rel; try { rel = decodeURIComponent(req.path); } catch (e) { return next(); }
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.join(base, rel.endsWith('.html') ? rel : rel + '.html');
      if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
      res.set('Cache-Control', 'no-cache').type('html').send(versioned(file));
    };
  }
  const stat = dir => [pages(dir), express.static(path.join(ROOT, dir), { extensions: ['html'] })];
  app.use('/chess-two', stat('chess-two'));
  app.use('/engine', stat('engine'));
  app.use('/jellybrawl', stat('jellybrawl'));
  app.use('/', stat('site'));
  // (overnight) an 8-bit page for addresses that lead nowhere (the API keeps its JSON 404 above)
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.accepts('html')) return next();
    const f = path.join(ROOT, 'site', '404.html');
    if (!fs.existsSync(f)) return next();
    res.status(404).set('Cache-Control', 'no-cache').type('html').send(versioned(f));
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

  let live = null, chess = null;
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
    // regular chess has its own socket (/chess-ws), rating and games
    chess = createChess(Object.assign({
      server, db, challenges, getUser: getRow,
      authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)),
      persona: opts.community === false ? null : communityHooks.persona,
      busyElsewhere: id => [...live.games.values()].some(g => !g.done && (g.white.id === id || g.black.id === id)),
    }, opts.chess || {}));
    const quit = live.shutdown; // a clean stop, where the server has one, ends regular chess games politely too
    if (quit) live.shutdown = () => { chess.shutdown(); quit(); };
    server.on('close', () => { live.close(); chess.close(); });
    return live;
  }
  return { app, db, attach, challenges, get live(){ return live; }, get chess(){ return chess; } };
}

module.exports = { createApp };
