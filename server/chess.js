// Regular chess online: ranked matchmaking, friend links, challenges, and server-run games, with a rating of its own.
// Nothing here touches Squareless Chess: the rules are engine/chess.js, the tables are chess_ratings and chess_games
// (migration 020), and the socket is /chess-ws (server/live.js keeps /ws).
//
// The server is the referee: it checks every move, keeps both clocks and decides the result. Clients send moves and
// draw what comes back.
//
// Client -> server (JSON):
//   {t:'queue', tc:'5+0'} / {t:'cancel'}         join or leave ranked matchmaking for a time control
//   {t:'invite', tc, rated, color}               make a friend link (color 'w', 'b' or 'random'); {t:'uninvite', code}
//   {t:'join', code}                             open a friend's link: the game starts if its maker is still there
//   {t:'challenge', id}                          wait for (or start) an accepted challenge (server/social.js, mode 'chess')
//   {t:'move', m:'e2e4', ply}                    ply = moves played so far, so a late or repeated message can't move twice
//   {t:'draw', a:'offer'|'accept'|'decline'} / {t:'resign'} / {t:'abort'} (before both sides have moved)
//   {t:'rematch'}                                after a game: ask for, or agree to, another one
// Server -> client:
//   {t:'hello', user, game}                      game is set when you have one in progress
//   {t:'queued', tc} / {t:'cancelled'} / {t:'invited', code, tc, rated, color} / {t:'waiting', c} / {t:'challenge', c}
//   {t:'game', game}                             everything about your game: on start, on reconnect, or to put you right
//   {t:'move', m, ply, clock, running}           a move was played (ply counts it); clock is ms left for each side
//   {t:'draw', a, side} / {t:'away', side, ms} / {t:'back', side} / {t:'rematch', side}
//   {t:'over', result:{winner, code, reason}, elo, id, clock}   winner null: called off, not recorded
//   {t:'rej', error} / {t:'error', error}
'use strict';
const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const { Worker } = require('node:worker_threads');
const { WebSocketServer } = require('ws');
const C = require('../engine/chess.js');
const AI = require('../engine/chess-ai.js');
const community = require('./community.js');
const { tx } = require('./db.js');
const { eloUpdate, START } = require('./ratings.js');
const { sameOrigin } = require('./limits.js');
const { trackSafe } = require('./quests.js');

// time controls: minutes + seconds added per move
const TCS = Object.fromEntries(['1+0', '3+2', '5+0', '10+0', '15+10', '30+0'].map(k => {
  const [m, s] = k.split('+').map(Number);
  return [k, { id: k, base: m * 60000, inc: s * 1000 }];
}));
const RANKED = ['3+2', '5+0', '10+0', '15+10'];
// One player's share of the server, the same as on /ws. The page uses one connection and a message every few seconds.
const MAX_SOCKETS = 8;                 // connections per player (tabs); a ninth closes the oldest
const MSG_RATE = 30, MSG_BURST = 90;   // messages a second, over all of a player's connections
const SLOW_MAX = 1024 * 1024;          // bytes waiting for a connection that stopped reading: drop it
const PAIR_PER_DAY = 5;                // rated games between the same two players that count, in any 24 hours

const tcOf = id => typeof id === 'string' && Object.hasOwn(TCS, id) ? TCS[id] : null;

// ---- ratings and records ----
// A simulated player's regular chess rating: near their other rating, fixed by their name.
function simChess(p){
  return { elo: Math.round(Math.min(2200, Math.max(700, p.elo_turns + (community.hash('chess', p.username) * 2 - 1) * 150))),
    games: Math.round(p.games_turns * (0.2 + community.hash('chessn', p.username) * 0.6)) };
}
function ratingOf(db, uid){
  const r = db.prepare('SELECT elo, games FROM chess_ratings WHERE user_id = ?').get(uid);
  if (r) return r;
  const u = db.prepare('SELECT username, is_bot FROM users WHERE id = ?').get(uid), p = u && u.is_bot && community.find(u.username);
  const first = p ? simChess(p) : { elo: START, games: 0 };
  db.prepare('INSERT OR IGNORE INTO chess_ratings (user_id, elo, games) VALUES (?, ?, ?)').run(uid, first.elo, first.games);
  return first;
}
// Two accounts can't pass rating back and forth all day: asked when a game starts, so both see "Friendly" from move one.
const mayRate = (db, a, b, t) => db.prepare(`SELECT COUNT(*) AS n FROM chess_games WHERE ((white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?))
  AND rated = 1 AND ended_at > ?`).get(a, b, b, a, t - 24 * 3600 * 1000).n < PAIR_PER_DAY;
// Saves a finished game and, when it is rated, both new ratings, together.
function recordGame(db, rec){
  return tx(db, () => {
    const w = ratingOf(db, rec.white.id), b = ratingOf(db, rec.black.id);
    const score = rec.winner === 'w' ? 1 : rec.winner === 'b' ? 0 : 0.5;
    const next = rec.rated ? eloUpdate(w.elo, b.elo, score, w.games, b.games) : { white: w.elo, black: b.elo };
    if (rec.rated){
      const upd = db.prepare('UPDATE chess_ratings SET elo = ?, games = games + 1 WHERE user_id = ?');
      upd.run(next.white, rec.white.id); upd.run(next.black, rec.black.id);
    }
    db.prepare(`INSERT INTO chess_games (id, white_id, black_id, winner, reason, rated, base_ms, inc_ms, moves, move_count,
      white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(rec.id, rec.white.id, rec.black.id, rec.winner, rec.reason, rec.rated ? 1 : 0, rec.tc.base, rec.tc.inc, JSON.stringify(rec.moves),
        rec.moves.length, w.elo, b.elo, next.white, next.black, rec.startedAt, rec.endedAt);
    return { w: { before: Math.round(w.elo), after: Math.round(next.white) }, b: { before: Math.round(b.elo), after: Math.round(next.black) } };
  });
}

const SELECT = `SELECT g.*, w.username AS white_name, w.country AS white_country, w.avatar AS white_avatar, b.username AS black_name,
  b.country AS black_country, b.avatar AS black_avatar FROM chess_games g JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id`;
const gameRow = g => ({
  id: g.id, winner: g.winner, reason: g.reason, rated: !!g.rated, tc: g.base_ms / 60000 + '+' + g.inc_ms / 1000, move_count: g.move_count,
  white: { username: g.white_name, country: g.white_country, avatar: g.white_avatar, elo_before: Math.round(g.white_elo_before), elo_after: Math.round(g.white_elo_after) },
  black: { username: g.black_name, country: g.black_country, avatar: g.black_avatar, elo_before: Math.round(g.black_elo_before), elo_after: Math.round(g.black_elo_after) },
  started_at: g.started_at, ended_at: g.ended_at,
});

// getLive() -> the object from createChess, or null before the server is attached
function chessRouter(db, getLive){
  const r = express.Router();
  const recent = (uid, n) => db.prepare(`${SELECT} WHERE g.white_id = ? OR g.black_id = ? ORDER BY g.ended_at DESC LIMIT ?`).all(uid, uid, n).map(gameRow);
  r.get('/me', (req, res) => {
    if (!req.user) return res.json({ elo: START, games: 0, recent: [] });
    const x = ratingOf(db, req.user.id);
    const live = getLive();
    res.json({ elo: Math.round(x.elo), games: x.games, recent: recent(req.user.id, 10), playing: !!live && live.busy(req.user.id) });
  });
  r.get('/leaderboard', (req, res) => {
    const rows = db.prepare(`SELECT u.username, u.country, u.avatar, ROUND(c.elo) AS elo, c.games FROM chess_ratings c JOIN users u ON u.id = c.user_id
      WHERE c.games > 0 ORDER BY c.elo DESC, u.username LIMIT 100`).all();
    // the rest of the player community, as on the other leaderboards; once a player has a rating row, the row is the truth
    const top = community.pool().map(p => Object.assign({ p }, simChess(p))).filter(x => x.games > 0).sort((a, b) => b.elo - a.elo).slice(0, 100);
    const known = new Map(db.prepare(`SELECT u.username, u.is_bot, c.user_id FROM users u LEFT JOIN chess_ratings c ON c.user_id = u.id
      WHERE u.username IN (${top.map(() => '?').join(',')})`).all(...top.map(x => x.p.username)).map(r => [r.username.toLowerCase(), r]));
    for (const x of top){
      const row = known.get(x.p.username.toLowerCase());
      if (row && (!row.is_bot || row.user_id)) continue;
      rows.push({ username: x.p.username, country: x.p.country, avatar: x.p.avatar, elo: x.elo, games: x.games });
    }
    rows.sort((a, b) => b.elo - a.elo || a.username.localeCompare(b.username));
    res.json(rows.slice(0, 100));
  });
  r.get('/users/:name', (req, res) => {
    const u = community.lookupUser(db, req.params.name);
    if (!u) return res.status(404).json({ error: 'No such player.' });
    const x = ratingOf(db, u.id);
    res.json({ username: u.username, elo: Math.round(x.elo), games: x.games, recent: recent(u.id, 20) });
  });
  r.get('/games/:id', (req, res) => {
    const g = db.prepare(`${SELECT} WHERE g.id = ?`).get(req.params.id);
    if (!g) return res.status(404).json({ error: 'No such game.' });
    res.json(Object.assign(gameRow(g), { moves: JSON.parse(g.moves) }));
  });
  // what a friend's link offers, for the page to show before you join
  r.get('/invites/:code', (req, res) => {
    const live = getLive(), i = live && live.invite(req.params.code);
    if (!i) return res.status(404).json({ error: 'This link has expired. Ask your friend for a new one.' });
    res.json({ from: { username: i.from.username, country: i.from.country || 'US', avatar: i.from.avatar || '' }, tc: i.tc.id, rated: i.rated,
      color: i.color === 'w' ? 'b' : i.color === 'b' ? 'w' : 'random', here: live.isOnline(i.from.id), mine: !!req.user && req.user.id === i.from.id });
  });
  return r;
}

// ---- live games ----
// opts: server, db, authenticate(req), getUser(id), challenges (social.js), persona(user) -> truthy for a simulated
// player (null turns them off), busyElsewhere(id), and for tests: now, disconnectMs, firstMoveMs, heartbeatMs, simWait, simAccept, simSpeed
function createChess(opts){
  const db = opts.db, now = opts.now || Date.now, getUser = opts.getUser;
  const disconnectMs = opts.disconnectMs ?? 60000, firstMoveMs = opts.firstMoveMs ?? 30000;
  const simWait = opts.simWait || [4, 9], simAccept = opts.simAccept || [2, 6], simSpeed = opts.simSpeed || 1;
  const INVITE_MS = 60 * 60 * 1000, MAX_INVITES = 3, REMATCH_MS = 2 * 60 * 1000;
  const between = ([a, b]) => (a + Math.random() * (b - a)) * 1000;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  const sockets = new Map(), games = new Map(), byUser = new Map(), invites = new Map(), rooms = new Map(), finished = new Map();
  let queue = []; // [{user, tc, since, simAt}]
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); try { fn(); } catch (e) { console.error('regular chess timer failed', e); } }, ms);
    timers.add(t); t.unref?.();
  };
  const send = (ws, m) => {
    if (ws.readyState !== 1) return;
    if (ws.bufferedAmount > SLOW_MAX) return ws.terminate(); // it stopped reading; its player can reconnect
    ws.send(JSON.stringify(m));
  };
  const toUser = (uid, m) => { for (const ws of sockets.get(uid) || []) send(ws, m); };
  const both = (g, m) => { toUser(g.white.id, m); toUser(g.black.id, m); };
  const isSim = u => { if (!opts.persona || !u) return false; try { return !!opts.persona(u); } catch (e) { return false; } };
  const fresh = u => (getUser && getUser(u.id)) || u;
  const sideOf = (g, uid) => g.white.id === uid ? 'w' : g.black.id === uid ? 'b' : null;
  const other = s => s === 'w' ? 'b' : 'w';
  const player = (g, s) => s === 'w' ? g.white : g.black;
  const isOnline = uid => sockets.has(uid);

  // ---- the simulated players' thinking, on a worker thread ----
  let worker = null, jobId = 0;
  const jobs = new Map();
  function ask(moves, o, done){
    const id = ++jobId;
    try {
      if (!worker){
        const mine = worker = new Worker(path.join(__dirname, 'chess-worker.js'));
        mine.unref();
        mine.on('message', m => { const f = jobs.get(m.id); jobs.delete(m.id); if (f) f(m); });
        const gone = e => {
          if (worker !== mine) return;
          if (e instanceof Error) console.error('regular chess worker failed', e.message);
          worker = null; const all = [...jobs.values()]; jobs.clear();
          for (const f of all) f({ move: null });
        };
        mine.on('error', gone); mine.on('exit', gone);
      }
      jobs.set(id, done);
      worker.postMessage({ id, moves, opts: o });
    } catch (e) { jobs.delete(id); done({ move: null }); }
  }

  // ---- connections ----
  // Anyone can send an upgrade request, so nothing in here may throw: an error with no handler stops the whole server.
  opts.server.on('upgrade', async (req, socket, head) => {
    let where = ''; try { where = new URL(req.url, 'http://x').pathname; } catch (e) { return; }
    if (where !== '/chess-ws') return; // someone else's upgrade
    socket.on('error', () => socket.destroy());
    const refuse = status => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    if (!sameOrigin(req)) return refuse('403 Forbidden');
    let user = null;
    try { user = await opts.authenticate(req); } catch (e) { user = null; }
    if (!user) return refuse('401 Unauthorized');
    wss.handleUpgrade(req, socket, head, ws => { ws.cookie = req.headers.cookie; connected(ws, user); });
  });
  // a bucket that refills at MSG_RATE, kept on the player's set of connections so more tabs don't mean more messages
  function mayTalk(set){
    const t = performance.now();
    set.left = Math.min(MSG_BURST, (set.left ?? MSG_BURST) + (t - (set.at ?? t)) / 1000 * MSG_RATE);
    set.at = t;
    if (set.left < 1) return false;
    set.left--; return true;
  }
  const gameOf = uid => games.get(byUser.get(uid)) || null;

  function connected(ws, user){
    ws.quiet = false; ws.ignored = 0;
    ws.on('pong', () => { ws.quiet = false; });
    ws.on('error', () => {}); // a message that is too big or malformed: ws closes the connection itself
    if (!sockets.has(user.id)) sockets.set(user.id, new Set());
    const mine = sockets.get(user.id);
    mine.add(ws);
    if (mine.size > MAX_SOCKETS) mine.values().next().value.terminate();
    const g = gameOf(user.id);
    if (g){
      const side = sideOf(g, user.id);
      if (g.away[side]){ g.away[side] = 0; toUser(player(g, other(side)).id, { t: 'back', side }); }
    }
    send(ws, { t: 'hello', user: { id: user.id, username: user.username }, game: g ? info(g, user.id) : null });
    ws.on('message', data => {
      ws.quiet = false;
      if (!mayTalk(mine)) return ++ws.ignored > 1000 ? ws.close(1008, 'too many messages') : undefined;
      let m; try { m = JSON.parse(data); } catch (e) { return send(ws, { t: 'error', error: 'bad json' }); }
      if (!m || typeof m !== 'object') return send(ws, { t: 'error', error: 'bad message' });
      try { handle(ws, user, m); } catch (e) { console.error('regular chess message failed', e); send(ws, { t: 'error', error: 'Something went wrong.' }); }
    });
    ws.on('close', () => {
      const set = sockets.get(user.id); if (!set) return;
      set.delete(ws);
      if (set.size) return;
      sockets.delete(user.id);
      leaveQueue(user.id); leaveRooms(user.id);
      const g2 = gameOf(user.id);
      if (g2){ const side = sideOf(g2, user.id); g2.away[side] = now(); toUser(player(g2, other(side)).id, { t: 'away', side, ms: disconnectMs }); }
    });
  }
  const leaveQueue = uid => { queue = queue.filter(q => q.user.id !== uid); };
  const leaveRooms = uid => { for (const set of rooms.values()) set.delete(uid); };
  const dropInvites = uid => { for (const [k, i] of invites) if (i.from.id === uid) invites.delete(k); };

  function handle(ws, user, m){
    const g = gameOf(user.id), err = error => send(ws, { t: 'error', error });
    const busy = () => g && (err('You already have a game in progress.'), true);
    if (m.t === 'queue'){
      const tc = tcOf(m.tc);
      if (!tc || !RANKED.includes(tc.id)) return err('Pick one of the ranked time controls.');
      if (busy()) return;
      leaveQueue(user.id);
      queue.push({ user, tc, since: now(), simAt: now() + between(simWait) });
      send(ws, { t: 'queued', tc: tc.id });
      match();
    } else if (m.t === 'cancel'){
      leaveQueue(user.id); send(ws, { t: 'cancelled' });
    } else if (m.t === 'invite'){
      const tc = tcOf(m.tc);
      if (!tc) return err('Pick a time control.');
      if (busy()) return;
      const mine = [...invites].filter(([, i]) => i.from.id === user.id);
      while (mine.length >= MAX_INVITES) invites.delete(mine.shift()[0]);
      const code = crypto.randomBytes(6).toString('base64url');
      const i = { code, from: user, tc, rated: m.rated === true, color: m.color === 'w' || m.color === 'b' ? m.color : 'random', at: now() };
      invites.set(code, i);
      send(ws, { t: 'invited', code, tc: tc.id, rated: i.rated, color: i.color });
    } else if (m.t === 'uninvite'){
      const i = invite(m.code);
      if (i && i.from.id === user.id) invites.delete(i.code);
      send(ws, { t: 'cancelled' });
    } else if (m.t === 'join'){
      const i = invite(m.code);
      if (!i) return err('This link has expired. Ask your friend for a new one.');
      if (i.from.id === user.id) return send(ws, { t: 'invited', code: i.code, tc: i.tc.id, rated: i.rated, color: i.color });
      if (busy()) return;
      if (byUser.has(i.from.id)) return err(i.from.username + ' is in another game. Try the link again in a little while.');
      if (!isOnline(i.from.id)) return err(i.from.username + ' has left the page. Ask them to open regular chess again, then try the link once more.');
      invites.delete(i.code);
      const swap = i.color === 'random' ? crypto.randomInt(2) === 1 : i.color === 'b';
      start(swap ? user : i.from, swap ? i.from : user, i.tc, i.rated);
    } else if (m.t === 'challenge'){
      const c = ch && typeof m.id === 'string' && ch.get(m.id);
      if (!c || c.mode !== 'chess' || (c.from.id !== user.id && c.to.id !== user.id) || (c.status !== 'pending' && c.status !== 'accepted'))
        return err('That challenge is no longer open.');
      if (busy()) return;
      leaveQueue(user.id); leaveRooms(user.id);
      if (!rooms.has(c.id)) rooms.set(c.id, new Set());
      rooms.get(c.id).add(user.id);
      send(ws, { t: 'waiting', c: ch.view(c) });
      tryStart(c);
    } else if (m.t === 'rematch') rematch(ws, user);
    else if (!['move', 'draw', 'resign', 'abort'].includes(m.t)) err('unknown message');
    else if (!g) send(ws, { t: 'rej', error: 'That game is over.' });
    else {
      const side = sideOf(g, user.id);
      if (m.t === 'move'){
        if (m.ply !== g.moves.length || g.chess.turn !== side || !move(g, side, m.m)){
          if (g.done) return;
          send(ws, { t: 'rej', error: 'That move isn\u2019t possible.' });
          send(ws, { t: 'game', game: info(g, user.id) }); // put the page right
        }
      } else if (m.t === 'resign') g.moves.length < 2 ? finish(g, null, 'aborted', 'Game called off') : finish(g, other(side), 'resign', (side === 'w' ? 'White' : 'Black') + ' resigned');
      else if (m.t === 'abort'){
        if (g.moves.length < 2) finish(g, null, 'aborted', 'Game called off');
        else send(ws, { t: 'rej', error: 'Both sides have moved, so the game counts now. You can resign instead.' });
      } else draw(g, side, m.a);
    }
  }

  // ---- finding a game ----
  function invite(code){
    const i = typeof code === 'string' && invites.get(code);
    if (i && now() - i.at > INVITE_MS){ invites.delete(code); return null; }
    return i || null;
  }
  const eloOf = u => ratingOf(db, u.id).elo;
  // the longest wait first, with the closest rating inside a window that widens: 100 points, plus 50 every 5 seconds
  function match(){
    queue.sort((a, b) => a.since - b.since);
    for (const a of queue){
      const wait = (now() - a.since) / 1000, win = 100 + 50 * Math.floor(wait / 5), ea = eloOf(a.user);
      let best = null, bd = Infinity;
      for (const b of queue){
        if (b === a || b.tc !== a.tc || (opts.people && opts.people.apart(a.user.id, b.user.id))) continue;
        const d = Math.abs(ea - eloOf(b.user));
        if (d <= win && d < bd){ bd = d; best = b; }
      }
      if (!best) continue;
      pair(a.user, best.user, a.tc, true);
      return match();
    }
  }
  // Nobody near your rating after a few seconds: a simulated player near it sits down instead (off with SIMULATED_PLAYERS=off).
  function matchSims(){
    if (!opts.persona) return;
    for (const q of queue.slice()) if (now() >= q.simAt){
      const opp = pickSim(eloOf(q.user));
      if (opp) pair(q.user, opp, q.tc, true); else q.simAt = now() + 3000;
    }
  }
  function pickSim(elo){
    const all = community.pool().map(p => [Math.abs(simChess(p).elo - elo), p]).sort((a, b) => a[0] - b[0]);
    const near = all.filter(x => x[0] <= 120), from = near.length >= 5 ? near : all.slice(0, 40);
    for (let tries = 0; tries < 30 && from.length; tries++){
      const [[, p]] = from.splice(Math.floor(Math.random() * from.length), 1), row = community.ensurePlayer(db, p);
      if (!row || byUser.has(row.id) || (opts.busyElsewhere && opts.busyElsewhere(row.id))) continue;
      settle(row);
      return row;
    }
    return null;
  }
  // like the rest of the community: a little drift each time they sit down, always near their own level
  function settle(row){
    const p = community.find(row.username); if (!p) return;
    ratingOf(db, row.id);
    db.prepare('UPDATE chess_ratings SET elo = ? WHERE user_id = ?').run(Math.round(simChess(p).elo + (Math.random() * 2 - 1) * 25), row.id);
  }
  function pair(a, b, tc, rated){ const f = crypto.randomInt(2) === 1; start(f ? b : a, f ? a : b, tc, rated); }

  // ---- challenges from the Friends page, a profile or the online list (server/social.js, mode 'chess') ----
  const ch = opts.challenges || null;
  if (ch) ch.onChange(c => {
    if (c.mode !== 'chess') return;
    const msg = { t: 'challenge', c: ch.view(c) };
    toUser(c.to.id, msg); toUser(c.from.id, msg);
    if (c.status === 'accepted') tryStart(c);
    else if (c.status !== 'pending') rooms.delete(c.id);
    else if (isSim(c.to)) later(() => {
      if (c.status !== 'pending') return;
      if (byUser.has(c.to.id) || (opts.busyElsewhere && opts.busyElsewhere(c.to.id))) return ch.set(c, 'declined');
      if (!rooms.has(c.id)) rooms.set(c.id, new Set());
      rooms.get(c.id).add(c.to.id);
      ch.set(c, 'accepted');
    }, between(simAccept));
  });
  function tryStart(c){
    const set = rooms.get(c.id);
    if (!set || c.status !== 'accepted' || !set.has(c.from.id) || !set.has(c.to.id) || byUser.has(c.from.id) || byUser.has(c.to.id)) return;
    if (isSim(c.to)) settle(fresh(c.to));
    ch.set(c, 'started');
    pair(fresh(c.from), fresh(c.to), tcOf(c.tc) || TCS['10+0'], c.rated);
  }

  // ---- a game ----
  function start(w, b, tc, rated){
    w = fresh(w); b = fresh(b);
    for (const u of [w, b]){ leaveQueue(u.id); leaveRooms(u.id); dropInvites(u.id); }
    const who = u => ({ id: u.id, username: u.username, country: u.country || 'US', avatar: u.avatar || '', elo: Math.round(eloOf(u)) });
    const g = { id: crypto.randomUUID(), white: who(w), black: who(b), tc, rated: !!rated && mayRate(db, w.id, b.id, now()), chess: C.create(), moves: [], clock: { w: tc.base, b: tc.base },
      since: now(), startedAt: now(), away: { w: 0, b: 0 }, offer: null, offeredAt: { w: -99, b: -99 }, done: false, sims: {} };
    for (const [s, u] of [['w', w], ['b', b]]) if (isSim(u)) g.sims[s] = sim(g, s);
    games.set(g.id, g); byUser.set(w.id, g.id); byUser.set(b.id, g.id);
    for (const u of [w, b]) toUser(u.id, { t: 'game', game: info(g, u.id) });
  }
  // the clocks start once both sides have made their first move
  const running = g => !g.done && g.moves.length >= 2;
  function clockNow(g){
    const c = { w: g.clock.w, b: g.clock.b };
    if (running(g)) c[g.chess.turn] = Math.max(0, c[g.chess.turn] - (now() - g.since));
    return c;
  }
  function info(g, uid){
    return { id: g.id, side: sideOf(g, uid), white: g.white, black: g.black, tc: g.tc.id, inc: g.tc.inc, rated: g.rated, moves: g.moves.map(m => m[0]),
      clock: clockNow(g), running: running(g), offer: g.offer, away: { w: !!g.away.w, b: !!g.away.b }, firstMoveMs: g.moves.length < 2 ? Math.max(0, firstMoveMs - (now() - g.since)) : 0 };
  }
  function move(g, side, text){
    if (typeof text !== 'string' || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(text)) return false;
    const left = clockNow(g)[side];
    if (running(g) && left <= 0){ flag(g, side); return false; }
    if (!g.chess.move(text)) return false;
    if (g.moves.length >= 2) g.clock[side] = left + g.tc.inc;
    g.moves.push([text, Math.round(g.clock[side])]);
    g.since = now();
    if (g.offer === other(side)) g.offer = null; // moving on answers their draw offer
    const st = g.chess.status();
    both(g, { t: 'move', m: text, ply: g.moves.length, clock: { w: g.clock.w, b: g.clock.b }, running: running(g) && !st.over });
    if (st.over) finish(g, st.winner, st.code, st.reason);
    return true;
  }
  function flag(g, side){
    g.clock[side] = 0;
    const name = side === 'w' ? 'White' : 'Black';
    if (g.chess.canMate(other(side))) finish(g, other(side), 'time', name + ' ran out of time');
    else finish(g, 'draw', 'time', name + ' ran out of time, and the other side can\u2019t checkmate');
  }
  function draw(g, side, a){
    if (a === 'offer'){
      if (g.offer === other(side)) return finish(g, 'draw', 'agreed', 'Draw agreed');
      if (g.offer === side || g.moves.length < 2 || g.moves.length - g.offeredAt[side] < 10) return toUser(player(g, side).id, { t: 'rej', error: 'Play a few more moves before you offer a draw again.' });
      g.offer = side; g.offeredAt[side] = g.moves.length;
      both(g, { t: 'draw', a: 'offer', side });
      const s = g.sims[other(side)]; if (s) s.offered();
    } else if (g.offer !== other(side)) return;
    else if (a === 'accept') finish(g, 'draw', 'agreed', 'Draw agreed');
    else if (a === 'decline'){ g.offer = null; both(g, { t: 'draw', a: 'decline', side }); }
  }
  // winner null: called off before both sides had moved; nothing is saved and no rating changes
  function finish(g, winner, code, reason){
    if (g.done) return;
    g.clock = clockNow(g); g.done = true;
    games.delete(g.id); byUser.delete(g.white.id); byUser.delete(g.black.id);
    let elo = null;
    if (winner){
      try { elo = recordGame(db, { id: g.id, white: g.white, black: g.black, winner, reason, rated: g.rated, tc: g.tc, moves: g.moves, startedAt: g.startedAt, endedAt: now() }); }
      catch (e) { console.error('regular chess game not saved', e); }
      // a day with a real game on it keeps the streak going; no quest counts this kind, so it pays nothing
      if (elo && g.moves.length >= 4) for (const s of ['w', 'b']) if (!g.sims[s]) trackSafe(db, player(g, s).id, [['chess', g.id]], now());
    }
    both(g, { t: 'over', id: g.id, result: { winner, code, reason }, elo: g.rated ? elo : null, clock: g.clock, saved: !!elo });
    for (const u of [g.white, g.black]) for (const [k, f] of finished) if (f.white.id === u.id || f.black.id === u.id) finished.delete(k);
    finished.set(g.id, { white: g.white, black: g.black, tc: g.tc, rated: g.rated, asked: new Set(), at: now(), sim: !!(g.sims.w || g.sims.b) });
  }
  function rematch(ws, user){
    const [id, f] = [...finished].find(([, f]) => f.white.id === user.id || f.black.id === user.id) || [];
    if (!f || now() - f.at > REMATCH_MS) return send(ws, { t: 'error', error: 'It\u2019s too late for a rematch. Start a new game instead.' });
    const opp = f.white.id === user.id ? f.black : f.white;
    if (byUser.has(user.id)) return;
    if (byUser.has(opp.id) || (!f.sim && !isOnline(opp.id))) return send(ws, { t: 'error', error: opp.username + ' has left.' });
    if (f.asked.has(user.id)) return;
    f.asked.add(user.id);
    const go = () => { if (byUser.has(user.id) || byUser.has(opp.id) || finished.get(id) !== f) return; finished.delete(id); start(f.black, f.white, f.tc, f.rated); };
    if (f.asked.has(opp.id)) return go();
    for (const u of [user, opp]) toUser(u.id, { t: 'rematch', side: f.white.id === user.id ? 'w' : 'b' });
    if (f.sim) later(() => { if (!isOnline(user.id)) return; if (Math.random() < 0.75) go(); else toUser(user.id, { t: 'error', error: opp.username + ' has left.' }); }, between(simAccept));
  }

  // A simulated player's side: engine/chess-ai.js at a strength that fits their rating, with a person's thinking time.
  function sim(g, side){
    const strength = AI.forRating(player(g, side).elo);
    let asked = -1, reply = null, playAt = 0, score = 0, bad = 0;
    return {
      offered(){
        // takes a draw when worse, or when a long game is level
        later(() => { if (g.done || g.offer !== other(side)) return; draw(g, side, score < -60 || (Math.abs(score) < 30 && g.moves.length > 60) ? 'accept' : 'decline'); }, between([1.5, 4]) / simSpeed);
      },
      tick(){
        if (g.chess.turn !== side) return;
        const ply = g.moves.length;
        if (asked !== ply){
          asked = ply; reply = null;
          const left = clockNow(g)[side];
          let ms = ply < 8 ? 700 + Math.random() * 1800 : (g.tc.base / 45 + g.tc.inc * 0.7) * (0.25 + Math.random() * 1.3);
          if (g.chess.legalMoves.length === 1) ms = 500 + Math.random() * 700;
          if (ply >= 2) ms = Math.min(ms, left / 12 + 150);
          playAt = now() + ms / simSpeed;
          ask(g.moves.map(m => m[0]), Object.assign({ maxMs: 1500 }, strength), r => { if (asked === ply) reply = r; });
        }
        if (!reply || now() < playAt) return;
        if (!reply.book && !reply.slip && typeof reply.score === 'number' && reply.move){
          score = reply.score;
          bad = score < -900 ? bad + 1 : 0;
          if (bad >= 4 && Math.random() < 0.5) return finish(g, other(side), 'resign', (side === 'w' ? 'White' : 'Black') + ' resigned');
        }
        // no answer from the worker: any legal move, rather than sitting until the clock runs out
        const all = g.chess.moves();
        if (!reply.move || !move(g, side, reply.move)) if (!g.done && all.length) move(g, side, all[Math.floor(Math.random() * all.length)].uci);
      },
    };
  }

  let beat = 0;
  const timer = setInterval(() => {
    for (const g of [...games.values()]) try {
      const side = g.chess.turn, t = now();
      if (g.moves.length < 2){ if (t - g.since >= firstMoveMs){ finish(g, null, 'aborted', (side === 'w' ? 'White' : 'Black') + ' didn\u2019t make a first move, so the game was called off'); continue; } }
      else if (clockNow(g)[side] <= 0){ flag(g, side); continue; }
      const gone = ['w', 'b'].filter(s => g.away[s] && t - g.away[s] >= disconnectMs).sort((a, b) => g.away[a] - g.away[b])[0];
      if (gone){
        const name = gone === 'w' ? 'White' : 'Black';
        if (g.moves.length < 2) finish(g, null, 'aborted', name + ' left, so the game was called off');
        else if (g.chess.canMate(other(gone))) finish(g, other(gone), 'left', name + ' left the game');
        else finish(g, 'draw', 'left', name + ' left, and the other side can\u2019t checkmate');
        continue;
      }
      if (g.sims[side]) g.sims[side].tick();
    } catch (e) {
      // a fault in one game ends that game, without a result, and leaves the others alone
      console.error('regular chess game stopped by a fault', g.id, e);
      finish(g, null, 'fault', 'Something went wrong on our side, so this game doesn\u2019t count');
    }
    if (++beat % 5 === 0) try {
      if (queue.length){ match(); matchSims(); }
      if (beat % 600 === 0){
        for (const [k, i] of invites) if (now() - i.at > INVITE_MS) invites.delete(k);
        for (const [k, f] of finished) if (now() - f.at > REMATCH_MS) finished.delete(k);
        for (const k of rooms.keys()) if (!ch || !ch.get(k)) rooms.delete(k);
      }
    } catch (e) { console.error('regular chess matchmaking failed', e); }
  }, 100);
  timer.unref?.();

  // A phone that loses its signal doesn't say goodbye: a connection that stayed silent since the last check is gone, which
  // starts its player's minute. A player who has signed out since then is disconnected too.
  const heart = setInterval(async () => {
    for (const ws of [...wss.clients]){
      if (ws.quiet){ ws.terminate(); continue; }
      ws.quiet = true;
      try { if (!await opts.authenticate({ headers: { cookie: ws.cookie } })) ws.close(4001, 'signed out'); else ws.ping(); }
      catch (e) { console.error('regular chess connection check failed', e); }
    }
  }, opts.heartbeatMs || 25000);
  heart.unref?.();
  const stop = () => { clearInterval(timer); clearInterval(heart); for (const t of timers) clearTimeout(t); if (worker){ const w = worker; worker = null; w.terminate(); } };

  return {
    wss, games, invite, isOnline, busy: uid => byUser.has(uid), get queue(){ return queue; },
    // before a restart: tell everyone in a game that it doesn't count, then let their connections go
    shutdown(){
      for (const g of [...games.values()]) finish(g, null, 'restart', 'The site is restarting, so this game doesn\u2019t count');
      stop();
      for (const ws of wss.clients) ws.close(1012, 'restarting');
    },
    close(){ stop(); for (const ws of wss.clients) ws.terminate(); wss.close(); },
  };
}

module.exports = { createChess, chessRouter, recordGame, ratingOf, simChess, tcOf, TCS, RANKED };
