// The Squareless Chess website: static pages, the game, the API, and live ranked games.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const { openDb } = require('./db.js');
const { authRouter, loadUser, userFromToken, tokenFromCookieHeader, COOKIE } = require('./auth.js');
const { sameOrigin, apiLimits, pageLimits } = require('./limits.js');
const fairplay = require('./fairplay.js');
const { rulesRouter, seedRules, getOfficial } = require('./rules.js');
const { statsRouter, recordGame } = require('./ratings.js');
const { statsPageRouter } = require('./stats.js');
const { createLive } = require('./live.js');
const { createChallenges, socialRouter } = require('./social.js');
const { createPeople } = require('./people.js');
const { ladderRouter } = require('./ladder.js');
const { questsRouter, onGame } = require('./quests.js');
const { dailyRouter } = require('./daily.js');
const { shopRouter, buddyLook, emotesOf } = require('./shop.js');
const { boardDesignsRouter } = require('./board-designs.js'); // boards players design (site/board-designer.html)
const { puzzlesRouter } = require('./puzzles.js');
const { presenceRouter } = require('./presence.js');
const community = require('./community.js');
const { createChess, chessRouter, ratingOf: chessRating } = require('./chess.js');
const { createTournaments } = require('./tournaments.js');
const { createWatch, watchRouter } = require('./watch.js');
const { progressRouter, addXp } = require('./progress.js');
const { createBoss } = require('./boss.js');
const { createAssets, smallJson, csp } = require('./assets.js');
const { offlineRouter } = require('./offline.js');
const { tiersRouter } = require('./tiers.js');
const { trophiesRouter } = require('./trophies.js');
const { zooRouter } = require('./zoo.js'); // a private side game, invisible to everyone it was not made for
const lite = require('./lite.js');

const ROOT = path.join(__dirname, '..');
// names every object already has: no request needs them, and they only confuse the code that reads it
const BUILT_IN = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const plain = (key, value) => BUILT_IN.has(key) ? undefined : value;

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
    ? /^[a-z0-9.-]+(?::\d+)?$/i.test(req.headers.host || '') ? res.redirect(301, 'https://' + req.headers.host + req.originalUrl) : res.status(400).end()
    : next());
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN',
      'Cross-Origin-Opener-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'Content-Security-Policy': csp() }); // a page adds its own inline scripts to this (server/assets.js)
    // whoever has been here over https stays on https
    if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
    // an answer may be about the player who asked, so nothing between the site and them may keep it
    if (/^\/api\//i.test(req.path)) res.set({ 'Cache-Control': 'private, no-cache', 'Cross-Origin-Resource-Policy': 'same-origin' });
    next();
  });
  app.use(pageLimits(opts.limits));
  app.use(['/api/login', '/api/signup', '/api/claim', '/api/password'], express.json({ limit: '4kb', reviver: plain }));
  app.use(express.json({ limit: '64kb', reviver: plain }));
  app.use(cookieParser());
  // nothing another site's page sends may act as the player who is signed in here
  app.use('/api', (req, res, next) => !/^(GET|HEAD|OPTIONS)$/.test(req.method) && req.cookies[COOKIE] && !sameOrigin(req)
    ? res.status(403).json({ error: 'That request came from another site.' }) : next());
  app.use(loadUser(db));
  app.use('/api', apiLimits(opts.limits));

  app.use('/api', smallJson);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.post('/api/lite', lite.set); // low graphics on this device
  app.use('/api', authRouter(db, opts));
  app.use('/api/rules', rulesRouter(db));
  app.use('/api', statsRouter(db, () => people));
  app.use('/api', statsPageRouter(db)); // a player's numbers (server/stats.js)
  // on a challenge's card: both ratings for that game, and whether the other player is in one right now
  const inGame = id => (!!live && [...live.games.values()].some(g => !g.done && (g.white.id === id || g.black.id === id))) || (!!chess && chess.busy(id));
  const challenges = createChallenges(opts.now, { problem: (a, b) => people.challengeProblem(a, b), busy: inGame, elo: (u, mode) => mode === 'chess' ? chessRating(db, u.id).elo : u[mode === 'turns' ? 'elo_turns' : 'elo_realtime'] ?? 1200 });
  const people = createPeople(db, { now: opts.now, challenges, live: () => live, chess: () => chess, watch: () => watch }); // blocking, privacy, messages, who is here (server/people.js)
  app.use('/api', socialRouter(db, challenges, people));
  app.use('/api', people.router);
  app.use('/api', shopRouter(db));
  app.use('/api', boardDesignsRouter(db));
  app.use('/api', dailyRouter(db, opts.now)); // before the puzzles: it closes today's one there until it is played
  app.use('/api', puzzlesRouter(db, opts.now));
  app.use('/api', progressRouter(db, { storyMinMs: opts.storyMinMs }));
  app.use('/api', tiersRouter(db));
  app.use('/api', ladderRouter(db, opts.now));
  app.use('/api', questsRouter(db, challenges, opts.now));
  app.use('/api', trophiesRouter(db, opts.now)); // trophies, worked out from what players already did (server/trophies.js)
  app.use(zooRouter(db, { now: opts.now, voices: opts.zooVoices || (opts.dbPath && opts.dbPath !== ':memory:' ? path.join(path.dirname(path.resolve(opts.dbPath)), 'zoo-voices') : null), inventorFile: opts.zooInventorFile || (opts.dbPath && opts.dbPath !== ':memory:' ? path.join(path.dirname(path.resolve(opts.dbPath)), 'zoo-inventor.txt') : null), brain: opts.zooBrain, brainFile: opts.zooBrainFile, ears: opts.zooEars, earsFile: opts.zooEarsFile })); // /zoo and /api/zoo: only the admin and the accounts they let in (server/zoo.js)
  const boss = createBoss(db, { now: opts.now }); // the weekly boss everyone fights together (server/boss.js)
  app.use('/api', boss.router);
  const tournaments = createTournaments(db, { now: opts.now });
  app.use('/api', tournaments.router());
  app.use('/api', presenceRouter(db, () => live, undefined, () => watch, id => people.settingsOf(id).seen !== 'nobody'));
  app.use('/api/watch', watchRouter(() => watch)); // watching live games (server/watch.js)
  app.use('/api/chess', chessRouter(db, () => chess)); // regular chess (server/chess.js)
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // pages, scripts, models and media: compressed, and kept by the browser until the file changes (server/assets.js)
  const assets = createAssets(ROOT), stat = assets.serve;
  app.use(offlineRouter(ROOT, assets, db, opts)); // playing with no connection: /sw.js and what it saves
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

  // Errors: a sentence for the player and the details in the log. Express's own error page shows file paths from this machine.
  app.use((err, req, res, next) => {
    const status = err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) console.error('request failed', req.method, req.path, err);
    if (res.headersSent) return next(err);
    const error = status === 413 ? 'That is too much to send at once.' : status < 500 ? 'That request could not be read.' : 'Something went wrong. Try again.';
    if (req.originalUrl.startsWith('/api')) res.status(status).json({ error });
    else res.status(status).type('text').send(error);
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

  let live = null, chess = null, watch = null;
  // attach(httpServer) starts live ranked games on /ws for that server
  function attach(server){
    watch = createWatch(Object.assign({ server, db, authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)) }, opts.watch || {}));
    live = createLive(Object.assign({
      server, watch, people,
      authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)),
      getRules: mode => getOfficial(db, mode),
      mayRate: (a, b) => fairplay.mayRate(db, a, b),
      boss,
      onGameEnd: rec => {
        if (rec.boss) return boss.finish(rec); // no rating, no ladder: only the boss's health
        const out = recordGame(db, rec);
        // battle pass XP for each player: a finished online game, more for a win (simulated players earn none)
        try { if (fairplay.earnsXp(db, rec)) for (const [side, u] of [['w', rec.white], ['b', rec.black]]){
          const row = u && getRow(u.id); if (!row || row.is_bot) continue;
          addXp(db, row.id, rec.winner === side ? 'onlineWin' : 'onlineGame', rec.id);
        } } catch (e) { console.warn('battle pass XP', e); }
        try { tournaments.onGame(rec); } catch (e) { console.warn('tournament', e); }
        try { onGame(db, rec, opts.now ? opts.now() : Date.now()); } catch (e) { console.warn('ladder and quests', e); }
        return out;
      },
      challenges,
      arena: tournaments.live,
      getUser: getRow,
      buddy: u => buddyLook(db, getRow(u.id) || u),
      emotes: u => emotesOf(db, getRow(u.id) || u),
      community: opts.community === false ? null : communityHooks,
    }, opts.live || {}));
    // regular chess has its own socket (/chess-ws), rating and games
    chess = createChess(Object.assign({
      server, db, challenges, people, getUser: getRow,
      authenticate: req => userFromToken(db, tokenFromCookieHeader(req.headers.cookie)),
      persona: opts.community === false ? null : communityHooks.persona,
      busyElsewhere: id => [...live.games.values()].some(g => !g.done && (g.white.id === id || g.black.id === id)),
    }, opts.chess || {}));
    const quit = live.shutdown; // a clean stop, where the server has one, ends regular chess games politely too
    if (quit) live.shutdown = () => { chess.shutdown(); quit(); watch.shutdown(); };
    server.on('close', () => { live.close(); chess.close(); watch.close(); boss.close(); });
    return live;
  }
  return { app, db, attach, challenges, people, boss, tournaments, warm: assets.warm, get live(){ return live; }, get chess(){ return chess; }, get watch(){ return watch; } };
}

module.exports = { createApp };
