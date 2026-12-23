// Live games: ranked matchmaking and server-run Squareless Chess games over WebSockets.
//
// The server is the referee. It runs every game with the shared engine (engine/engine.js) on a fixed
// 60-tick clock, so both modes are authoritative: clients only send requests ("launch piece i toward
// x, y") and draw the snapshots the server sends back. Every accepted request is recorded with the
// tick it was applied on, so a turn-based game can be replayed exactly for review.
//
// Protocol (JSON text frames). Client -> server:
//   {t:'queue', mode:'turns'|'realtime'}   join that mode's ranked queue
//   {t:'cancel'}                            leave the queue
//   {t:'join', challenge}                   wait for (or start) an accepted challenge; see social.js
//   {t:'req', k:'l', i, x, y, b}            launch piece i toward (x, y) with flick boost b (1 = none)
//   {t:'req', k:'e', i}                     take en passant with pawn i
//   {t:'chat', text}                        send in-game chat message (<= 240 chars)
//   {t:'emote', id}                         make your avatar do an emote you own (site/characters.js EMOTES)
//   {t:'boss'}                              fight this week's boss (server/boss.js): you are White, the server plays the boss
//   {t:'arena', id, back}                 wait for opponents in a tournament; see tournaments.js
//   {t:'resign'}
//   {t:'watch', on}                         share this game's watch link, or stop people watching it (server/watch.js)
// Server -> client:
//   {t:'hello', user:{id, username}, game}  on connect; game is set when you have a game in progress
//   {t:'queued', mode} / {t:'cancelled'}
//   {t:'challenge', c}                      a challenge to or from you changed (new, accepted, declined, cancelled, expired)
//   {t:'waiting', c}                        you joined a challenge; the game starts when the other player is there too
//   {t:'start', game}                       game = {id, mode, rated, side, white:{id, username, elo}, black:{...}, rules:{version, params}, seed}
//   {t:'snap', s}                           engine snapshot, 20 times a second
//   {t:'d', s, p}                           on /ws?d=1, instead of most of those: only what changed (server/snapdiff.js)
//   {t:'rej', error}                        a request was refused (illegal, unaffordable, not your turn...)
//   {t:'away', side, ms} / {t:'back', side} the opponent dropped / came back
//   {t:'chat', side, from, country, avatar, text, ts}  in-game chat relay to both players
//   {t:'emote', side, id, say?}             an avatar emote, to both players (say: a parody skin's catchphrase)
//   game.buddies = {w, b}                   each side's avatar (site/avatars.js spec) or null
//   game.boss = {id, phase, week}           set in a boss game, which is never rated
//   {t:'arena', state, ...}                 where you stand in the tournament you wait in (tournaments.js status())
//   {t:'watch', id, state, n, ...}          whether this game can be watched, and by how many people (server/watch.js)
//   {t:'over', result}                      result = {winner:'w'|'b'|'draw', reason}
//   {t:'error', error}
'use strict';
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const { sameOrigin } = require('./limits.js');
const { CLOCKS } = require('./social.js');
const { createDiff } = require('./snapdiff.js');

const MODES = ['turns', 'realtime'];
// characters that show nothing, or turn the words around them backwards (joiners inside emoji stay)
const UNSEEN = /[\p{Cc}\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]+/gu;
// One player's share of the server. The page uses one connection and a handful of messages a second.
const MAX_SOCKETS = 8;                        // connections per player (tabs); a ninth closes the oldest
const MSG_RATE = 30, MSG_BURST = 90;          // messages a second, over all of a player's connections
// a real-time game has no clock: one that both players walked away from, or that never ends, must not run for ever
const IDLE_MS = 20 * 60000, LONGEST_MS = 3 * 3600000;
const SLOW_SNAP = 128 * 1024, SLOW_MAX = 1024 * 1024; // bytes waiting for a slow connection: skip snapshots, then drop it

// opts:
//   server            the http.Server to attach to (path /ws)
//   authenticate(req) -> user {id, username, elo_turns, elo_realtime} or null, from the upgrade request's cookies
//   getRules(mode)    -> {version, params}: the official rules for ranked games of that mode
//   onGameEnd(record) called once per finished game (store it, update Elo). May return a promise.
//   challenges        the challenge store from social.js (optional)
//   mayRate(id, id)   -> false when these two have had their rated games for today (optional; see fairplay.js)
//   getUser(id)       -> fresh user row (for challenge games), optional
//   speed             engine ticks per 60th of a second; tests use more to play fast (default 1)
//   disconnectMs      how long a player may be gone before losing (default 60000)
//   heartbeatMs       how often connections are checked (default 25000)
//   idleMs            how long a real-time game may go without a launch before it is called off (default 20 minutes)
//   countdown         seconds before the first move (default 3)
//   now               clock function (default Date.now), for tests
//   community         optional: the player community (see app.js). When set, someone who waits in a ranked queue for
//                     a few seconds without a match is paired with a community player near their rating, and challenges
//                     to community players are accepted. The server plays their side with engine/ai.js:
//                       pick(mode, elo, busy(id)) -> user row or null   prepare(id, mode)   persona(user) -> chat persona or null
//   communityWait     [min, max] seconds in the queue before a community player is found (default [4, 9])
//   communityAccept   [min, max] seconds before a community player accepts a challenge (default [2, 6])
//   boss              optional: the weekly boss, begin(user, running) -> {boss, phase, week, level, mode, place(game)} or {error}
//   arena             optional: tournaments (tournaments.js .live): attach, message, left, noShow, tick
//   noShowMs          tournament games: how long a player may take over their first move before losing (default 40000)
//   people            optional: server/people.js: apart(id, id) are never paired, hushed(listener, speaker) isn't heard in chat, heard(from, to, text)
//   watch             optional: server/watch.js, told about every game so that people can watch it late
//   chat              chat module for community players (default ./botChat.js)
function createLive(opts){
  const speed = opts.speed || 1;
  const disconnectMs = opts.disconnectMs ?? 60000;
  const countdown = opts.countdown ?? 3, idleMs = opts.idleMs ?? IDLE_MS;
  const now = opts.now || Date.now;
  const arena = opts.arena || null, noShowMs = opts.noShowMs ?? 40000;
  const community = opts.community || null, people = opts.people || null;
  const hears = (uid, from) => !people || uid === from || !people.hushed(uid, from); // a muted player's chat and emotes stay with them
  const cWait = opts.communityWait || [4, 9], cAccept = opts.communityAccept || [2, 6];
  const chatLib = opts.chat || require('./botChat.js');
  // watching is an extra: a fault in it never touches a game
  const watched = (what, ...a) => { if (opts.watch) try { opts.watch[what](...a); } catch (e) { console.error('watch ' + what + ' failed', e); } };
  const CH = require('../site/characters.js'), PL = require('../site/parody-lines.js');
  const lookOf = u => { try { return opts.buddy ? opts.buddy(u) || null : null; } catch (e) { return null; } };
  const emotesOf = u => { try { return opts.emotes ? opts.emotes(u) || [] : []; } catch (e) { return []; } };
  const EMOTE_GAP = 2000; // ms between one player's emotes
  const between = ([a, b]) => (a + Math.random() * (b - a)) * 1000;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const queues = { turns: [], realtime: [] };   // [{user, ws, since}]
  const games = new Map();                       // id -> game
  const saving = new Set();                      // finished games whose result is being stored
  const byUser = new Map();                      // user id -> game id
  const sockets = new Map();                     // user id -> Set of ws
  const rooms = new Map();                       // challenge id -> Set of user ids waiting there
  const ch = opts.challenges || null;
  if (ch) ch.onChange(c => {
    if (!MODES.includes(c.mode)) return; // regular chess challenges belong to server/chess.js
    const msg = { t: 'challenge', c: ch.view(c) };
    toUser(c.to.id, msg); toUser(c.from.id, msg);
    if (c.status === 'accepted') tryStart(c);
    else if (c.status !== 'pending' && c.status !== 'started') rooms.delete(c.id);
    if (c.status === 'pending' && personaOf(c.to)) answerLater(c);
  });
  function personaOf(u){
    if (!community || !u) return null;
    try { return community.persona(u) || null; } catch (e) { return null; }
  }
  // a community player looks at the challenge and accepts it; they are then waiting in the game room
  function answerLater(c){
    const t = setTimeout(() => {
      try {
        if (c.status !== 'pending') return;
        if (byUser.has(c.to.id)) return ch.set(c, 'declined');
        if (!rooms.has(c.id)) rooms.set(c.id, new Set());
        rooms.get(c.id).add(c.to.id);
        ch.set(c, 'accepted');
      } catch (e) { console.error('challenge answer failed', e); }
    }, between(cAccept));
    t.unref?.();
  }

  // Anyone on the internet can send an upgrade request, so nothing in here may throw: an error with no handler stops the
  // whole server, and every game with it.
  opts.server.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => socket.destroy()); // Node takes its own handler off before this event
    const refuse = status => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    let path = '', small = false;
    try { const u = new URL(req.url, 'http://x'); path = u.pathname; small = u.searchParams.get('d') === '1'; } catch (e) { return refuse('400 Bad Request'); }
    if (path !== '/ws'){ // another part of the site may answer it; if none has in half a second, nobody will
      setTimeout(() => { if (!socket.destroyed && !socket.bytesWritten) refuse('404 Not Found'); }, opts.server.listenerCount('upgrade') < 2 ? 0 : 500);
      return;
    }
    if (!sameOrigin(req)) return refuse('403 Forbidden'); // a page on another site, using this player's cookie
    let user = null;
    try { user = await opts.authenticate(req); } catch (e) { user = null; }
    if (!user) return refuse('401 Unauthorized');
    wss.handleUpgrade(req, socket, head, ws => { ws.cookie = req.headers.cookie; ws.small = small; connected(ws, user); });
  });

  function sendText(ws, text, skippable){
    if (ws.readyState !== 1) return false;
    if (ws.bufferedAmount > SLOW_MAX) return ws.terminate(), false; // it stopped reading; its player can reconnect
    if (skippable && ws.bufferedAmount > SLOW_SNAP) return false;  // the next snapshot replaces this one anyway
    ws.send(text); return true;
  }
  // a whole position sent on its own isn't the one the next change builds on, so the next one goes out whole too
  const send = (ws, msg) => { if (msg.t === 'snap') ws.has = null; sendText(ws, JSON.stringify(msg)); };
  // the position 20 times a second: only what changed, for a page that asked for that and has the message before this one
  function sendSnap(ws, g, out){
    const all = !ws.small || !out.delta || ws.has !== g.id || ws.hasN !== g.snapN - 1;
    if (sendText(ws, all ? out.full : out.delta, true)){ ws.has = g.id; ws.hasN = g.snapN; } else ws.has = null;
  }
  const toUser = (uid, msg) => { for (const ws of sockets.get(uid) || []) send(ws, msg); };
  const elo = (user, mode) => Math.round(mode === 'turns' ? user.elo_turns ?? 1200 : user.elo_realtime ?? 1200);
  const sideOf = (g, uid) => g.white.id === uid ? 'w' : g.black.id === uid ? 'b' : null;
  function gameInfo(g, uid){
    return { id: g.id, mode: g.mode, rated: g.rated, side: sideOf(g, uid), white: g.white, black: g.black, rules: g.rules, seed: g.seed, buddies: g.buddies,
      arena: g.arena ? { id: g.arena.id, name: g.arena.name, ends: g.arena.ends, firstMoveMs: noShowMs } : undefined,
      boss: g.boss ? { id: g.boss.id, phase: g.boss.phase, week: g.boss.week } : undefined };
  }
  function leaveRooms(uid){ for (const set of rooms.values()) set.delete(uid); }
  // an accepted challenge starts once both players are on the game page
  function tryStart(c){
    const set = rooms.get(c.id);
    if (!set || c.status !== 'accepted' || !set.has(c.from.id) || !set.has(c.to.id)) return;
    if (byUser.has(c.from.id) || byUser.has(c.to.id)) return;
    rooms.delete(c.id);
    for (const u of [c.from, c.to]) if (personaOf(u)) try { community.prepare(u.id, c.mode); } catch (e) {}
    const get = u => (opts.getUser && opts.getUser(u.id)) || u;
    leaveQueues(c.from.id); leaveQueues(c.to.id);
    ch.set(c, 'started');
    start(c.mode, get(c.from), get(c.to), c.rated, true, null, c.rated ? null : CLOCKS[c.tc]);
  }

  function connected(ws, user){
    ws.ignored = 0;
    ws.quiet = false;
    ws.on('pong', () => { ws.quiet = false; });
    ws.on('error', () => {}); // a message that is too big or malformed: ws closes the connection itself
    if (!sockets.has(user.id)) sockets.set(user.id, new Set());
    const mine = sockets.get(user.id);
    mine.add(ws);
    if (mine.size > MAX_SOCKETS) mine.values().next().value.terminate();
    const gid = byUser.get(user.id), g = gid && games.get(gid);
    send(ws, { t: 'hello', user: { id: user.id, username: user.username }, game: g ? gameInfo(g, user.id) : null });
    if (g){
      watched('hello', g, user.id);
      const side = sideOf(g, user.id);
      if (g.away[side]){ g.away[side] = null; toUser(other(g, side).id, { t: 'back', side }); }
      send(ws, { t: 'snap', s: g.game.snapshot() });
    }
    ws.on('message', data => {
      ws.quiet = false;
      if (!mayTalk(mine)) return ++ws.ignored > 1000 ? ws.close(1008, 'too many messages') : undefined;
      let m; try { m = JSON.parse(data); } catch (e) { return send(ws, { t: 'error', error: 'bad json' }); }
      try { handle(ws, user, m); } catch (e) { send(ws, { t: 'error', error: 'server error' }); }
    });
    ws.on('close', () => {
      if (arena) arena.left(ws, user.id);
      const set = sockets.get(user.id); set.delete(ws);
      if (set.size) return;
      sockets.delete(user.id);
      leaveQueues(user.id); leaveRooms(user.id);
      const gid2 = byUser.get(user.id), g2 = gid2 && games.get(gid2);
      if (g2 && !g2.done){
        const side = sideOf(g2, user.id);
        g2.away[side] = now();
        toUser(other(g2, side).id, { t: 'away', side, ms: disconnectMs });
      }
    });
  }
  const other = (g, side) => side === 'w' ? g.black : g.white;
  // a bucket that refills at MSG_RATE, kept on the player's set of connections so more tabs don't mean more messages
  function mayTalk(set){
    const t = performance.now();
    set.left = Math.min(MSG_BURST, (set.left ?? MSG_BURST) + (t - (set.at ?? t)) / 1000 * MSG_RATE);
    set.at = t;
    if (set.left < 1) return false;
    set.left--; return true;
  }

  function handle(ws, user, m){
    if (m.t === 'queue'){
      if (!MODES.includes(m.mode)) return send(ws, { t: 'error', error: 'unknown mode' });
      if (byUser.has(user.id)) return send(ws, { t: 'error', error: 'you already have a game in progress' });
      leaveQueues(user.id);
      queues[m.mode].push({ user, since: now(), communityAt: now() + between(cWait) });
      send(ws, { t: 'queued', mode: m.mode });
      match(m.mode);
    } else if (m.t === 'boss'){
      if (byUser.has(user.id)) return send(ws, { t: 'error', error: 'you already have a game in progress' });
      startBoss(ws, user);
    } else if (m.t === 'arena' && arena){
      if (byUser.has(user.id)) return send(ws, { t: 'error', error: 'you already have a game in progress' });
      leaveQueues(user.id); leaveRooms(user.id);
      arena.message(ws, user, m);
    } else if (m.t === 'cancel'){
      leaveQueues(user.id); send(ws, { t: 'cancelled' });
    } else if (m.t === 'join'){
      const c = ch && typeof m.challenge === 'string' && ch.get(m.challenge);
      if (!c || !MODES.includes(c.mode) || (c.from.id !== user.id && c.to.id !== user.id) || (c.status !== 'pending' && c.status !== 'accepted'))
        return send(ws, { t: 'error', error: 'That challenge is no longer open.' });
      if (byUser.has(user.id)) return send(ws, { t: 'error', error: 'you already have a game in progress' });
      leaveQueues(user.id); leaveRooms(user.id);
      if (!rooms.has(c.id)) rooms.set(c.id, new Set());
      rooms.get(c.id).add(user.id);
      send(ws, { t: 'waiting', c: ch.view(c) });
      tryStart(c);
    } else if (m.t === 'req'){
      const g = games.get(byUser.get(user.id));
      if (!g || g.done) return send(ws, { t: 'rej', error: 'no game in progress' });
      const side = sideOf(g, user.id);
      const req = m.k === 'e' ? { k: 'e', i: m.i | 0 } : { k: 'l', i: m.i | 0, x: +m.x, y: +m.y, b: +m.b || 1 };
      const r = play(g, side, req);
      if (!r.ok) return send(ws, { t: 'rej', error: r.error });
    } else if (m.t === 'chat'){
      const g = games.get(byUser.get(user.id));
      if (!g || g.done) return send(ws, { t: 'rej', error: 'no game in progress' });
      const text = String(m.text ?? '').replace(UNSEEN, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
      if (!text) return send(ws, { t: 'rej', error: 'empty chat message' });
      const ts = now(), side = sideOf(g, user.id);
      if (g.chatAt[side] && ts - g.chatAt[side] < 1200) return send(ws, { t: 'rej', error: 'slow down chat' });
      g.chatAt[side] = ts;
      const msg = { t: 'chat', side, from: user.username, country: user.country || 'US', avatar: user.avatar || '', text, ts };
      for (const u of [g.white, g.black]) if (hears(u.id, user.id)) toUser(u.id, msg);
      if (people && !g.boss) people.heard(user.id, other(g, side).id, text);
      for (const d of g.drivers) if (d.side !== side) d.heard(user.username, text);
    } else if (m.t === 'emote'){
      const g = games.get(byUser.get(user.id));
      if (!g || g.done) return send(ws, { t: 'rej', error: 'no game in progress' });
      const side = sideOf(g, user.id), id = typeof m.id === 'string' ? m.id : '';
      if (!emotesOf(user).includes(id)) return send(ws, { t: 'rej', error: 'You don\u2019t have that emote.' });
      const ts = now();
      if (g.emoteAt[side] && ts - g.emoteAt[side] < EMOTE_GAP) return send(ws, { t: 'rej', error: 'slow down emotes' });
      g.emoteAt[side] = ts;
      emote(g, side, id);
    } else if (m.t === 'watch'){
      const g = games.get(byUser.get(user.id));
      if (g && !g.done) watched('set', g, user.id, m.on === true);
    } else if (m.t === 'resign'){
      const g = games.get(byUser.get(user.id));
      if (g && !g.done) resign(g, sideOf(g, user.id));
    } else send(ws, { t: 'error', error: 'unknown message' });
  }

  // every accepted request is recorded with the tick it was applied on
  function play(g, side, req){
    const tick = g.game.st.tick;
    const r = g.game.request(side, req);
    if (r.ok) g.moves.push({ t: tick, s: side, r: req });
    noteLead(g);
    return r;
  }
  // White's best and worst lead in material so far, looked at once per launch: the comeback and near-miss lines after a
  // game come from it (server/quests.js)
  const POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  function noteLead(g){
    let v = 0; for (const p of g.game.pieces) if (p.alive) v += p.side === 'w' ? POINTS[p.type] : -POINTS[p.type];
    const s = g.swing || (g.swing = { low: 0, high: 0 }); s.low = Math.min(s.low, v); s.high = Math.max(s.high, v);
  }

  // an avatar emote to both players; a parody skin's catchphrase carries one of its lines
  function emote(g, side, id){
    const look = g.buddies && g.buddies[side], msg = { t: 'emote', side, id };
    const parody = look && (look.skin || look.costume);
    if (id === 'catchphrase' && parody) msg.say = PL.line(parody, 'catchphrase');
    else if (CH.EMOTE[id] && CH.EMOTE[id].say) msg.say = CH.EMOTE[id].say;
    const by = (side === 'w' ? g.white : g.black).id;
    for (const u of [g.white, g.black]) if (hears(u.id, by)) toUser(u.id, msg);
    watched('emote', g, msg);
  }

  // resignations are recorded like moves, so a replay ends the same way
  function resign(g, side, reason){
    g.moves.push({ t: g.game.st.tick, s: side, r: { k: 'resign', reason: reason || null } });
    g.game.resign(side, reason);
  }

  function leaveQueues(uid){
    if (arena) arena.left(null, uid);
    for (const mode of MODES) queues[mode] = queues[mode].filter(q => q.user.id !== uid);
  }

  // Pair the longest-waiting player with the closest rating inside a window that widens with waiting:
  // 100 points at once, plus 50 for every 5 seconds waited.
  function match(mode){
    const q = queues[mode];
    q.sort((a, b) => a.since - b.since);
    for (let i = 0; i < q.length; i++){
      const a = q[i], waited = (now() - a.since) / 1000, win = 100 + 50 * Math.floor(waited / 5);
      let best = -1, bd = Infinity;
      for (let j = 0; j < q.length; j++){
        if (j === i || q[j].user.id === a.user.id) continue;
        const d = Math.abs(elo(a.user, mode) - elo(q[j].user, mode));
        if (d <= win && d < bd && !(people && people.apart(a.user.id, q[j].user.id))){ bd = d; best = j; } // a blocked player is never your opponent
      }
      if (best < 0) continue;
      const b = q[best];
      queues[mode] = q.filter(x => x !== a && x !== b);
      start(mode, a.user, b.user, true);
      return match(mode);
    }
  }

  // Nobody near your rating after a few seconds: a community player near your rating sits down instead.
  function matchCommunity(mode){
    if (!community) return;
    for (const q of queues[mode].slice()){
      if (now() < q.communityAt) continue;
      let opp = null;
      try {
        const queued = id => MODES.some(md => queues[md].some(x => x.user.id === id));
        opp = community.pick(mode, elo(fresh(q.user), mode), id => byUser.has(id) || queued(id));
      } catch (e) { console.error('community pick failed', e); }
      if (!opp){ q.communityAt = now() + 3000; continue; }
      queues[mode] = queues[mode].filter(x => x !== q);
      start(mode, q.user, opp, true);
    }
  }
  const fresh = u => (opts.getUser && opts.getUser(u.id)) || u;

  // friend: not listed for watching. inArena: {id, name, ends, white} for a tournament game; white is the user id who plays White
  // clock: [minutes, seconds a launch] for an unrated turn-based challenge that picked its own
  function start(mode, u1, u2, rated, friend, inArena, clock){
    u1 = fresh(u1); u2 = fresh(u2);
    const flip = inArena ? inArena.white === u2.id : crypto.randomInt(2) === 1;
    const [w, b] = flip ? [u2, u1] : [u1, u2];
    const rules = opts.getRules(mode);
    const params = E.cleanParams(Object.assign({}, rules.params, { timing: mode }, clock && mode === 'turns' ? { clockMin: clock[0], increment: clock[1] } : {}));
    const seed = crypto.randomInt(2 ** 31);
    const game = E.createGame({ params, seed });
    game.setup(); game.st.running = true; game.st.count = countdown;
    const g = {
      id: crypto.randomUUID(), mode, game, seed, rules: { version: rules.version, params },
      rated: rated !== false && (!opts.mayRate || opts.mayRate(w.id, b.id)),
      white: { id: w.id, username: w.username, elo: elo(w, mode), country: w.country || 'US', avatar: w.avatar || '' },
      black: { id: b.id, username: b.username, elo: elo(b, mode), country: b.country || 'US', avatar: b.avatar || '' },
      moves: [], away: { w: null, b: null }, startedAt: now(), done: false, snapT: 0, checkT: 0, seenMoves: 0, drivers: [], chat: [],
      buddies: { w: lookOf(w), b: lookOf(b) }, emoteAt: { w: 0, b: 0 }, chatAt: { w: 0, b: 0 },
      arena: inArena || null, due: { w: null, b: null }, friend: !!friend, // between two players who chose each other
    };
    for (const [side, u] of [['w', w], ['b', b]]){
      const persona = personaOf(u);
      if (persona) g.drivers.push(driver(g, side, u, persona));
    }
    games.set(g.id, g); byUser.set(w.id, g.id); byUser.set(b.id, g.id);
    for (const u of [w, b]){ toUser(u.id, { t: 'start', game: gameInfo(g, u.id) }); toUser(u.id, { t: 'snap', s: game.snapshot() }); }
    watched('start', g, { friend: !!friend, toUser });
  }

  // A game against the weekly boss: the player is White with the normal army, the boss has its own line-up and one of the
  // computer's levels. It has no account, so its id is made up for this one game.
  const material = (g, side) => g.game.pieces.reduce((n, p) => n + (p.alive && p.side === side ? POINTS[p.type] : 0), 0);
  function startBoss(ws, u){
    const running = [...games.values()].filter(g => g.boss).length, b = opts.boss ? opts.boss.begin(u, running) : { error: 'There is no boss this week.' };
    if (b.error) return send(ws, { t: 'error', error: b.error });
    leaveQueues(u.id); leaveRooms(u.id);
    u = fresh(u);
    const rules = opts.getRules(b.mode), params = E.cleanParams(Object.assign({}, rules.params, { timing: b.mode })), seed = crypto.randomInt(2 ** 31);
    const game = E.createGame({ params, seed });
    b.place(game); game.st.running = true; game.st.count = countdown;
    const id = crypto.randomUUID();
    const g = {
      id, mode: b.mode, game, seed, rules: { version: rules.version, params }, rated: false,
      white: { id: u.id, username: u.username, elo: elo(u, b.mode), country: u.country || 'US', avatar: u.avatar || '' },
      black: { id: 'boss:' + id, username: b.boss.name, elo: null, country: '', avatar: '' },
      moves: [], away: { w: null, b: null }, startedAt: now(), done: false, snapT: 0, checkT: 0, seenMoves: 0, drivers: [], chat: [],
      buddies: { w: lookOf(u), b: Object.assign({}, b.boss.look, { boss: b.boss.id }) }, emoteAt: { w: 0, b: 0 }, chatAt: { w: 0, b: 0 },
      boss: { id: b.boss.id, phase: b.phase, week: b.week },
    };
    g.boss.material = material(g, 'b');
    g.drivers.push(driver(g, 'b', g.black, { username: b.boss.name, level: b.level, lines: b.boss.lines }));
    games.set(id, g); byUser.set(u.id, id);
    toUser(u.id, { t: 'start', game: gameInfo(g, u.id) }); toUser(u.id, { t: 'snap', s: game.snapshot() });
  }

  function finish(g){
    g.done = true;
    noteLead(g);
    const st = g.game.st;
    const result = { winner: st.over, reason: st.reason };
    for (const u of [g.white, g.black]){ toUser(u.id, { t: 'snap', s: g.game.snapshot() }); toUser(u.id, { t: 'over', result }); byUser.delete(u.id); }
    watched('over', g, result);
    for (const d of g.drivers) if (g.buddies[d.side] && Math.random() < 0.6) try { emote(g, d.side, 'gg'); } catch (e) {}
    games.delete(g.id);
    const record = {
      id: g.id, mode: g.mode, rated: g.rated, white: g.white, black: g.black, winner: st.over, reason: st.reason,
      rulesVersion: g.rules.version, params: g.rules.params, seed: g.seed, countdown, moves: g.moves, ticks: st.tick,
      startedAt: g.startedAt, endedAt: now(), swing: g.swing, arena: g.arena,
      // took: the points of its pieces the player captured (a pawn it promoted can make this small, never negative)
      boss: g.boss ? { id: g.boss.id, phase: g.boss.phase, week: g.boss.week, took: Math.max(0, g.boss.material - material(g, 'b')) } : undefined,
    };
    if (!opts.onGameEnd) return;
    saving.add(g); // over, but its points aren't in yet: a tournament must not close its books in between
    Promise.resolve().then(() => opts.onGameEnd(record)).catch(e => console.error('onGameEnd failed', e)).finally(() => saving.delete(g));
  }

  // The server plays a community player's side: the engine AI at a level that fits their rating, with human-like
  // thinking time, and chat through botChat.js. Every AI call is guarded: a failure skips that move and nothing else.
  function driver(g, side, user, persona){
    // the AI level follows the player's rating in this mode
    const r = elo(user, g.mode), level = persona.level ? persona.level : r < 1050 ? 'easy' : r < 1400 ? 'normal' : r < 1750 ? 'hard' : 'master';
    const cfg = AI.levelConfig(level);
    const state = { recent: [], idle: 0 };
    const speedK = { easy: 1.25, normal: 1, hard: 0.9, master: 0.8 }[level] || 1;
    let nextAt = 0, qteAt = 0, fails = 0, moves = 0, hadQueen = true, lastEnemy = 16, opened = false, evT = 0, warned = false;
    const G = g.game;
    const req = a => ({ k: 'l', i: G.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: +(a.boost || 1).toFixed(2) });
    const thinkMs = () => {
      if (moves < 2) return 900 + Math.random() * 1800;
      let ms = (1600 + Math.random() * 4200) * speedK;
      if (Math.random() < 0.12) ms += 2500 + Math.random() * 6000; // a long think now and then
      return ms;
    };
    const rtGap = () => ({ easy: [1100, 2300], normal: [700, 1600], hard: [450, 1100], master: [300, 800] }[level] || [700, 1600])
      .reduce((a, b) => a + Math.random() * (b - a));
    const remember = (from, text) => { g.chat.push({ from, text }); if (g.chat.length > 40) g.chat.splice(0, g.chat.length - 40); };
    function say(text){
      if (!text || g.done) return;
      const msg = { t: 'chat', side, from: user.username, country: persona.lines ? '' : user.country || 'US', avatar: user.avatar || '', text, ts: now() };
      remember(user.username, text);
      toUser(g.white.id, msg); toUser(g.black.id, msg);
    }
    const later = res => {
      if (!res || !res.text) return;
      const t = setTimeout(() => { try { say(res.text); } catch (e) {} }, res.delayMs || 1500);
      t.unref?.();
    };
    const summary = () => {
      const mine = G.pieces.filter(p => p.alive && p.side === side).length, theirs = G.pieces.filter(p => p.alive && p.side !== side).length;
      return `${G.turns() ? 'turns' : 'realtime'} tick ${G.st.tick}, mine=${mine} pcs, opp=${theirs} pcs`;
    };
    // their avatar reacts too: the basic emotes everyone has, never a parody skin
    const emoteSoon = (id, p) => {
      if (Math.random() >= p) return;
      const t = setTimeout(() => { try { if (!g.done && g.buddies[side]){ g.emoteAt[side] = now(); emote(g, side, id); } } catch (e) {} }, 600 + Math.random() * 1800);
      t.unref?.();
    };
    // the weekly boss says its own written lines: a few a game, never two in a row
    const own = persona.lines, said = {};
    let ownAt = 0, lastMine = null;
    const ownLine = event => {
      const list = own[event] || [], t = now();
      if (!list.length || (event !== 'opening' && t - ownAt < 12000)) return;
      ownAt = t; said[event] = (said[event] ?? Math.floor(Math.random() * list.length)) + 1;
      later({ text: list[said[event] % list.length], delayMs: 500 });
    };
    const remark = event => {
      emoteSoon({ opening: 'wave', queen_loss: 'think', multi_capture: 'cheer' }[event] || 'think', event === 'opening' ? 0.45 : 0.35);
      if (own) return ownLine(event);
      try { Promise.resolve(chatLib.maybeSporadicRemark({ bot: persona, event, gameSummary: summary(), chatHistory: g.chat })).then(later, () => {}); } catch (e) {}
    };
    function attempt(){
      let a = null;
      try {
        a = G.turns() ? AI.chooseBestTurnMove(E, G, side, level, state).best : AI.decideRealtime(E, G, side, level, state);
      } catch (e){
        if (!warned){ warned = true; console.error('community player move failed (skipped)', e && e.message); }
        a = null;
      }
      if (a && play(g, side, req(a)).ok) return true;
      if (!G.turns() || ++fails < 2) return false;
      // turn-based and stuck: any legal move rather than letting the clock run out
      const opts = [];
      for (const p of G.pieces) if (p.alive && p.side === side && !p.mv) for (const c of G.candidates(p)) if (!G.launchError(p, c)) opts.push(c);
      while (opts.length){
        const c = opts.splice(Math.floor(Math.random() * opts.length), 1)[0];
        if (play(g, side, req(c)).ok) return true;
      }
      return false;
    }
    return {
      side,
      heard(from, text){
        remember(from, text);
        if (own) return chatLib.asksIfBot && chatLib.asksIfBot(text) ? later({ text: own.honest[0], delayMs: 700 }) : ownLine('chat');
        try { Promise.resolve(chatLib.maybeBotReply({ bot: persona, opponentText: text, gameSummary: summary(), chatHistory: g.chat })).then(later, () => {}); } catch (e) {}
      },
      tick(){
        try {
          const st = G.st, t = now();
          if (g.done || st.over || st.count > 0) return;
          if (!opened){ opened = true; remark('opening'); }
          if (++evT >= 30){
            evT = 0;
            const q = G.pieces.some(p => p.alive && p.side === side && p.type === 'q');
            if (hadQueen && !q){ hadQueen = false; remark('queen_loss'); }
            const enemy = G.pieces.filter(p => p.alive && p.side !== side).length;
            if (lastEnemy - enemy >= 2) remark('multi_capture');
            if (own){
              const mine = G.pieces.filter(p => p.alive && p.side === side).length;
              if (lastMine !== null && mine < lastMine) ownLine('hurt'); else if (enemy < lastEnemy) ownLine('capture');
              lastMine = mine;
            }
            lastEnemy = enemy;
          }
          // en passant: take it after a human reaction time, if this player notices
          if (st.qte && st.qte.side === side && st.qte.takers && st.qte.takers.length){
            if (!qteAt) qteAt = Math.random() < cfg.qte ? t + 250 + Math.random() * 500 : Infinity;
            if (t >= qteAt){ qteAt = Infinity; play(g, side, { k: 'e', i: G.pieces.indexOf(st.qte.takers[0]) }); }
            return;
          }
          qteAt = 0;
          if (G.turns()){
            if (st.turn !== side || st.phase !== 'aim'){ nextAt = 0; return; }
            if (!nextAt){ nextAt = t + thinkMs(); return; }
            if (t < nextAt) return;
            if (attempt()){ moves++; fails = 0; nextAt = 0; } else nextAt = t + 900;
          } else {
            if (!nextAt){ nextAt = t + 700 + Math.random() * 1200; return; }
            if (t < nextAt) return;
            if (attempt()) moves++;
            nextAt = t + rtGap();
          }
        } catch (e){
          if (!warned){ warned = true; console.error('community player tick failed (skipped)', e && e.message); }
        }
      },
    };
  }

  // Tournament games: nobody should lose their time to someone who isn't there. A side that lets noShowMs go by before its
  // first move loses, unrated; when neither side moves, the game doesn't count at all.
  function noShows(g){
    const st = g.game.st, late = [];
    if (st.over || st.count > 0) return;
    for (const s of ['w', 'b']){
      if (g.moves.some(m => m.s === s)){ g.due[s] = Infinity; continue; }
      if (g.game.turns() && (st.turn !== s || st.phase !== 'aim')) continue;
      if (g.due[s] === null) g.due[s] = now() + noShowMs;
      if (now() >= g.due[s]) late.push(s);
    }
    if (!late.length) return;
    for (const s of late) arena.noShow(g.arena.id, (s === 'w' ? g.white : g.black).id);
    g.rated = false;
    if (late.length === 2) return drop(g, 'Nobody made a first move, so this game doesn\u2019t count.');
    resign(g, late[0], (late[0] === 'w' ? 'White' : 'Black') + ' didn\u2019t make a first move in time.');
  }
  if (arena) arena.attach({ games, saving, send, start, busy: uid => byUser.has(uid) });

  // One loop for every game: fixed engine ticks, snapshots at 20 Hz, disconnect forfeits, matchmaking.
  let matchT = 0;
  function step(){
    for (const g of games.values()) if (!g.done) try { stepGame(g); } catch (e) { abandon(g, e); }
    if (++matchT >= 30){
      matchT = 0;
      for (const mode of MODES) try { if (queues[mode].length > 1) match(mode); matchCommunity(mode); } catch (e) { console.error('matchmaking failed', e); }
      if (arena) try { arena.tick(); } catch (e) { console.error('tournament pairing failed', e); }
    }
  }
  // a fault in one game ends that game, unrated and unrecorded, and leaves the others alone
  function abandon(g, e){
    console.error('game stopped by a fault', g.id, e);
    drop(g, 'Something went wrong on our side, so this game doesn\u2019t count.');
  }
  function drop(g, reason){
    g.done = true; games.delete(g.id);
    watched('over', g, { winner: 'draw', reason });
    for (const u of [g.white, g.black]){
      if (byUser.get(u.id) === g.id) byUser.delete(u.id);
      toUser(u.id, { t: 'over', result: { winner: 'draw', reason } });
    }
  }
  function stepGame(g){
    for (const side of ['w', 'b']){
      if (g.away[side] && now() - g.away[side] >= disconnectMs && !g.game.st.over)
        resign(g, side, (side === 'w' ? 'White' : 'Black') + ' left the game.');
    }
    if (!g.game.turns() && ++g.checkT >= 600){
      g.checkT = 0;
      const t = now(), quiet = g.moves.length === g.seenMoves;
      if (!quiet){ g.seenMoves = g.moves.length; g.movedAt = t; }
      if (t - (g.movedAt || g.startedAt) >= idleMs) return drop(g, 'Nobody has moved for a long time, so this game doesn\u2019t count.');
      if (t - g.startedAt >= LONGEST_MS) return drop(g, 'This game went on for three hours, so it was stopped and doesn\u2019t count.');
    }
    if (g.arena && arena && !(g.due.w === Infinity && g.due.b === Infinity)){ noShows(g); if (g.done) return; }
    for (const d of g.drivers) d.tick();
    for (let k = 0; k < speed && !g.game.st.over; k++){ g.game.update(E.TICK); g.game.fadeMsg(E.TICK); }
    if (g.game.st.over) return finish(g);
    if (++g.snapT >= 3){
      g.snapT = 0;
      const s = g.game.snapshot(), out = (g.diff || (g.diff = createDiff()))(s); // written out once for everyone watching
      g.snapN = (g.snapN || 0) + 1;
      for (const u of [g.white, g.black]) for (const ws of sockets.get(u.id) || []) sendSnap(ws, g, out);
      watched('frame', g, s);
    }
  }
  // setInterval drifts; keep an accumulator so 60 steps happen per real second on average
  let acc = 0, last = performance.now();
  const timer = setInterval(() => {
    const t = performance.now(); acc += t - last; last = t;
    let n = 0;
    while (acc >= 1000 / 60 && n++ < 10){ acc -= 1000 / 60; step(); }
    if (n >= 10) acc = 0; // far behind (laptop slept): don't fast-forward the games
  }, 1000 / 60);
  timer.unref?.();

  // A phone that loses its signal doesn't say goodbye, so ask every connection now and then: one that stayed silent since
  // the last time is gone, which starts its player's countdown. This also keeps quiet connections open through Cloudflare.
  // A player who has logged out since then (or whose account is gone) is disconnected too.
  const beat = setInterval(async () => {
    for (const ws of [...wss.clients]){
      if (ws.quiet){ ws.terminate(); continue; }
      ws.quiet = true;
      try {
        if (!await opts.authenticate({ headers: { cookie: ws.cookie } })) ws.close(4001, 'signed out');
        else ws.ping();
      } catch (e) { console.error('connection check failed', e); }
    }
  }, opts.heartbeatMs || 25000);
  beat.unref?.();

  return {
    wss, games, queues,
    isOnline: uid => sockets.has(uid) && sockets.get(uid).size > 0,
    // before a restart: tell everyone in a game that it doesn't count, then let their connections go
    shutdown(){
      clearInterval(timer); clearInterval(beat);
      for (const g of [...games.values()]) if (!g.done) drop(g, 'The site is restarting, so this game doesn\u2019t count.');
      for (const ws of wss.clients) ws.close(1012, 'restarting');
    },
    close(){ clearInterval(timer); clearInterval(beat); for (const ws of wss.clients) ws.terminate(); wss.close(); },
  };
}

// Replays a recorded game with the engine (kept here for existing callers).
const replay = E.replay;

module.exports = { createLive, replay, MODES };
