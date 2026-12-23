// Watching live games: a delayed copy of a game that anyone can follow, with no account (site/watch.html, site/stream.html).
//
// FAIR PLAY. Nobody watching may see a position a player is still thinking about:
//   - everything is held back for DELAY ms;
//   - in a turn game, what happened after the latest launch is held until the next launch, however long that takes.
// So a watcher only ever sees decisions that have been made. Players' chat is never sent, and players aren't sent the
// crowd's reactions, so neither can be used to pass on a hint.
//
// WHO CAN BE WATCHED. A game from the queue is `listed` when both players allow watching (watch_prefs, on unless turned
// off) and both are people. A game from a challenge is `private` until one of its players shares it; then it is `link`:
// open to the link and to people following the player who shared it, and never listed. A game with a simulated player
// works like that too, so the list never shows one as two people playing. Either player can turn a game `off`, and only
// the player who did so can turn it back on.
//
// Protocol, /watch-ws?g=<game id> or ?player=<name> (follows that player from game to game); &stream=1 for a broadcast view,
// which isn't counted as a person; &v=<a random id kept by the browser> so that two tabs count once.
// Server -> watcher:
//   {t:'game', game, startsIn}   game = {id, mode, rated, white:{username, country, elo}, black, buddies, params}
//   {t:'full', s}                the whole position: {pc:[[type, side, x, y, flags, h]...], tu, ph, cn, ov, rs, c, e, ck, cap, l, sd}
//                                flags: 1 alive, 2 moving, 4 in the air
//   {t:'d', p?:[[i, type, x, y, flags, h]...], ...}  what changed since the last one
//   {t:'wait'}                   the next launch hasn't been made yet, so there is nothing new to show
//   {t:'emote', side, id, say?}  {t:'crowd', r:{clap:2}}  {t:'n', n}  how many people are watching (counted, never made up)
//   {t:'over', result}           {t:'idle', player}  the followed player has no game to watch   {t:'gone'}  no such game
// Watcher -> server: {t:'react', r:'clap'|'wow'|'ouch'|'laugh'|'fire'}. Anything else is ignored.
'use strict';
const express = require('express');
const { WebSocketServer } = require('ws');
const { ipKey, createLimiter, sameOrigin } = require('./limits.js');
const { requireUser } = require('./auth.js');

const DELAY = 20000;            // ms a game is behind
const REACTIONS = ['clap', 'wow', 'ouch', 'laugh', 'fire'];
const MAX_TOTAL = Number(process.env.WATCH_MAX) || 1500, MAX_ADDRESS = 24, OPENS = 60; // connections in all, per address, opened a minute
const SLOW = 64 * 1024, SLOW_MAX = 512 * 1024; // bytes waiting for a slow connection: skip, then drop it
const r2 = v => Math.round(v * 100) / 100;

// the parts of an engine snapshot that a watcher needs, small
function view(s){
  return { pc: s.pc.map(p => [p[0], p[1], r2(p[2]), r2(p[3]), (p[4] ? 1 : 0) | (p[5] ? 2 : 0) | (p[9] ? 4 : 0), r2(p[6])]),
    tu: s.tu, ph: s.ph, cn: Math.ceil(s.cn), ov: s.ov || null, rs: s.rs || '', sd: !!s.sd, ck: s.ck, cap: s.cap, l: s.l,
    c: s.c.map(v => Math.ceil(v * 10) / 10), e: s.e.map(r2) };
}
const SLOWLY = ['c', 'e'], AT_ONCE = ['tu', 'ph', 'cn', 'ov', 'rs', 'sd', 'ck', 'cap', 'l'];
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
// what to change in `a` to get `b`; null when nothing did. The clocks alone are worth sending only now and then.
function diff(a, b, slowToo){
  const d = {}, p = []; let any = false;
  b.pc.forEach((q, i) => { const o = a.pc[i]; if (!o || q.some((v, k) => v !== o[k])) p.push([i, q[0], q[2], q[3], q[4], q[5]]); });
  if (p.length){ d.p = p; any = true; }
  for (const k of AT_ONCE) if (!same(a[k], b[k])){ d[k] = b[k]; any = true; }
  if (any || slowToo) for (const k of SLOWLY) if (!same(a[k], b[k])) d[k] = b[k];
  return Object.keys(d).length ? { d, idle: !any } : null;
}
function patch(s, d){
  for (const [i, type, x, y, f, h] of d.p || []) s.pc[i] = [type, s.pc[i][1], x, y, f, h];
  for (const k of [...AT_ONCE, ...SLOWLY]) if (k in d) s[k] = d[k];
}

// opts: server, db, authenticate(req) (optional: a player's own tab isn't counted), delay, now, maxTotal, maxAddress, opens,
//   keepMs / resultMs (how long a finished game stays / before a follower moves on to the next one), heartbeatMs
function createWatch(opts){
  const { db } = opts, now = opts.now || Date.now, delay = opts.delay ?? DELAY, keepMs = opts.keepMs ?? 30000, resultMs = opts.resultMs ?? 8000;
  const maxTotal = opts.maxTotal ?? MAX_TOTAL, maxAddress = opts.maxAddress ?? MAX_ADDRESS, opens = createLimiter({ max: opts.opens ?? OPENS });
  const rooms = new Map();      // game id -> room
  const playing = new Map();    // user id -> room of their latest game
  const followers = new Map();  // user id -> Set of ws
  const addresses = new Map();  // address -> connections
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 });
  const pref = db.prepare('SELECT allow FROM watch_prefs WHERE user_id = ?');
  const allows = id => { const row = pref.get(id); return !row || !!row.allow; };
  const open = r => r.state === 'listed' || r.state === 'link';

  // ================= sending =================
  // the same bytes go to everyone, so they are written out once
  const bytes = m => Buffer.from(JSON.stringify(m));
  function push(ws, buf){
    if (ws.readyState !== 1) return false;
    if (ws.bufferedAmount > SLOW_MAX){ ws.terminate(); return false; }
    ws.send(buf, { binary: false }); return true;
  }
  const send = (ws, m) => push(ws, bytes(m));
  const toAll = (r, m) => { if (!r.ws.size) return; const b = bytes(m); for (const ws of r.ws) push(ws, b); };
  // a change only makes sense to someone who has every change before it: a slow connection misses some, then gets the whole position
  function sendChange(r, d){
    if (!r.ws.size) return;
    const b = bytes(Object.assign({ t: 'd' }, d)); let full = null;
    for (const ws of r.ws){
      if (ws.bufferedAmount > SLOW){ ws.behind = true; if (ws.bufferedAmount > SLOW_MAX) ws.terminate(); continue; }
      if (ws.behind){ ws.behind = false; push(ws, full || (full = bytes({ t: 'full', s: r.shown }))); } else push(ws, b);
    }
  }

  // ================= the game, as the live server reports it (server/live.js opts.watch) =================
  function start(g, o = {}){
    const people = !g.drivers.length, both = allows(g.white.id) && allows(g.black.id);
    const who = u => ({ username: u.username, country: u.country, elo: u.elo });
    const s = view(g.game.snapshot());
    const r = { id: g.id, mode: g.mode, startedAt: g.startedAt, ids: { w: g.white.id, b: g.black.id }, people, friend: !!o.friend, offBy: null, sharedBy: new Set(),
      state: !both ? 'off' : people && !o.friend ? 'listed' : 'private',
      info: { id: g.id, mode: g.mode, rated: g.rated, white: who(g.white), black: who(g.black), buddies: g.buddies, params: g.rules.params },
      shown: structuredClone(s), last: s, q: [], seq: 0, decided: g.mode === 'turns' ? 0 : Infinity, moves: 0, skip: false, slowAt: 0, play: now(), at: now(), waiting: false,
      ended: false, over: null, overAt: 0, ws: new Set(), n: 0, crowd: {}, toPlayers: o.toUser || (() => {}) };
    rooms.set(r.id, r); playing.set(r.ids.w, r); playing.set(r.ids.b, r);
    for (const id of [r.ids.w, r.ids.b]) callFollowers(r, id);
    tell(r);
  }
  const queue = (r, item) => { item.at = now(); item.seq = ++r.seq; r.q.push(item); };
  // every snapshot the players get (20 a second); watchers get half of them, and only what changed
  function frame(g, snap, last){
    const r = rooms.get(g.id); if (!r || r.ended) return;
    if (r.mode === 'turns' && g.moves.length !== r.moves){ r.moves = g.moves.length; r.decided = r.seq; } // a launch: what came before it is decided
    if (!last && (r.skip = !r.skip)) return;
    const s = view(snap), t = now(), slowToo = last || t - r.slowAt >= 400, c = diff(r.last, s, slowToo);
    if (!c) return;
    if (slowToo || !c.idle) r.slowAt = t;
    // what wasn't sent is still to come: remember only what was put in
    patch(r.last, c.d);
    queue(r, c);
  }
  function emote(g, m){ const r = rooms.get(g.id); if (r && !r.ended) queue(r, { msg: { t: 'emote', side: m.side, id: m.id, say: m.say } }); }
  function over(g, result){
    const r = rooms.get(g.id); if (!r || r.ended) return;
    try { frame(g, g.game.snapshot(), true); } catch (e) {}
    r.decided = Infinity; r.ended = true;
    queue(r, { msg: { t: 'over', result }, over: true });
  }

  // ================= playing it back, late =================
  const free = (r, x) => x.seq <= r.decided;
  function pump(r, t){
    const step = Math.max(0, t - r.at), target = t - delay; r.at = t;
    r.play = Math.min(r.play + step, Math.max(r.play, target));
    // behind because a launch took longer than the delay: skip the thinking, never the moving
    if (target - r.play > 1000){
      const x = r.q.find(x => !x.idle), stop = x && free(r, x) ? x.at - 300 : r.q.length ? r.q[r.q.length - 1].at : target;
      if (stop > r.play) r.play = Math.min(stop, target);
    }
    let i = 0;
    while (i < r.q.length && r.q[i].at <= r.play && free(r, r.q[i])){
      const x = r.q[i++];
      if (x.d){ patch(r.shown, x.d); sendChange(r, x.d); }
      else { toAll(r, x.msg); if (x.over){ r.over = x.msg.result; r.overAt = t; } }
      r.waiting = false;
    }
    if (i) r.q.splice(0, i);
    if (r.q.length && !free(r, r.q[0])){
      r.play = Math.min(r.play, r.q[0].at);
      if (!r.waiting && target >= r.q[0].at){ r.waiting = true; toAll(r, { t: 'wait' }); }
    }
  }
  function close(r){
    rooms.delete(r.id);
    for (const id of [r.ids.w, r.ids.b]) if (playing.get(id) === r) playing.delete(id);
    for (const ws of [...r.ws]) part(ws, r);
  }
  // this watcher has nothing more to see here; followers stay for the next game
  function part(ws, r){
    leave(ws);
    if (ws.follow) send(ws, { t: 'idle', player: ws.name }); else { send(ws, { t: 'gone' }); ws.close(1000, 'over'); }
  }
  let beatN = 0;
  const timer = setInterval(() => {
    const t = now(), slow = ++beatN % 20 === 0;
    for (const r of [...rooms.values()]) try {
      pump(r, t);
      if (beatN % 6 === 0 && Object.keys(r.crowd).length){ toAll(r, { t: 'crowd', r: r.crowd }); r.crowd = {}; }
      if (slow){
        count(r);
        if (r.over && t - r.overAt > resultMs) for (const ws of [...r.ws]){ const next = ws.follow && playing.get(ws.follow); if (next && next !== r && forFollowers(next, ws.follow)) join(ws, next); }
        if (r.over && t - r.overAt > keepMs) close(r);
      }
    } catch (e) { console.error('watching a game failed', r.id, e); close(r); }
  }, 50);
  timer.unref?.();

  // ================= who watches =================
  // People, not connections: broadcast views and the two players' own tabs don't count, and one browser counts once.
  function count(r){
    const seen = new Set();
    for (const ws of r.ws) if (!ws.stream && ws.uid !== r.ids.w && ws.uid !== r.ids.b) seen.add(ws.ip + '|' + ws.v);
    if (seen.size !== r.n){ r.n = seen.size; toAll(r, { t: 'n', n: r.n }); tell(r); }
  }
  // both players are told whether their game can be watched and by how many
  function tell(r){
    if (r.ended) return;
    for (const side of ['w', 'b']) r.toPlayers(r.ids[side], status(r, side));
  }
  const status = (r, side) => ({ t: 'watch', id: r.id, state: r.state, n: r.n, mine: r.offBy === side, canShare: allows(r.ids.w) && allows(r.ids.b) });
  function join(ws, r){
    leave(ws);
    ws.room = r; r.ws.add(ws); ws.behind = false;
    send(ws, { t: 'game', game: r.info, startsIn: Math.max(0, r.startedAt + delay - now()) });
    send(ws, { t: 'full', s: r.shown });
    if (r.waiting) send(ws, { t: 'wait' });
    if (r.over) send(ws, { t: 'over', result: r.over });
    send(ws, { t: 'n', n: r.n }); // counted again within a second
  }
  function leave(ws){ const r = ws.room; if (!r) return; ws.room = null; r.ws.delete(ws); }
  // may someone following player `id` see this game?
  const forFollowers = (r, id) => r.state === 'listed' || (r.state === 'link' && r.sharedBy.has(id));
  function callFollowers(r, id){
    if (forFollowers(r, id)) for (const ws of [...followers.get(id) || []]) if (ws.room !== r && !(ws.room && ws.room.ended)) join(ws, r); // the last game's ending first
  }
  // a player shares the game, or stops people watching it
  function set(g, uid, on){
    const r = rooms.get(g.id); if (!r || r.ended) return;
    const side = r.ids.w === uid ? 'w' : r.ids.b === uid ? 'b' : null; if (!side) return;
    if (on){
      if (r.offBy && r.offBy !== side || !allows(r.ids.w) || !allows(r.ids.b)) return tell(r);
      r.offBy = null; r.sharedBy.add(uid);
      if (!open(r)) r.state = r.people && !r.friend ? 'listed' : 'link';
      callFollowers(r, uid);
      if (r.state === 'listed') callFollowers(r, side === 'w' ? r.ids.b : r.ids.w);
    } else stop(r, side);
    tell(r);
  }
  function stop(r, side){ r.state = 'off'; r.offBy = r.offBy || side; r.sharedBy.clear(); for (const ws of [...r.ws]) part(ws, r); r.n = 0; }
  function setAllowed(uid, allow){
    db.prepare('INSERT INTO watch_prefs (user_id, allow, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET allow = excluded.allow, updated_at = excluded.updated_at')
      .run(uid, allow ? 1 : 0, now());
    const r = playing.get(uid);
    if (!allow && r){ stop(r, r.ids.w === uid ? 'w' : 'b'); tell(r); } // now, not from the next game
  }

  // ================= connections =================
  // Behind the tunnel every connection comes from this machine; the last address in X-Forwarded-For is the one it added.
  function addressOf(req){
    const ip = String(req.socket.remoteAddress || ''), local = /^(?:::ffff:)?127\.|^::1$/.test(ip);
    return ipKey(local ? String(req.headers['x-forwarded-for'] || ip).split(',').pop().trim() : ip);
  }
  // Anyone can send an upgrade request, so nothing in here may throw: an error with no handler stops the whole server.
  opts.server.on('upgrade', async (req, socket, head) => {
    let url; try { url = new URL(req.url, 'http://x'); } catch (e) { return; }
    if (url.pathname !== '/watch-ws') return; // someone else's upgrade
    socket.on('error', () => socket.destroy());
    const refuse = status => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    if (!sameOrigin(req)) return refuse('403 Forbidden');
    const ip = addressOf(req), full = () => wss.clients.size >= maxTotal || (addresses.get(ip) || 0) >= maxAddress;
    if (!opens.hit(ip) || full()) return refuse('429 Too Many Requests');
    let user = null;
    try { user = opts.authenticate ? await opts.authenticate(req) : null; } catch (e) { user = null; }
    if (socket.destroyed) return;
    if (full()) return refuse('429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, ws => {
      const q = url.searchParams;
      Object.assign(ws, { ip, uid: user ? user.id : null, stream: q.get('stream') === '1', v: String(q.get('v') || '').slice(0, 40), room: null, quiet: false, left: 4, leftAt: now() });
      try { connected(ws, q); } catch (e) { console.error('a watcher could not join', e); ws.terminate(); }
    });
  });
  function connected(ws, q){
    addresses.set(ws.ip, (addresses.get(ws.ip) || 0) + 1);
    ws.on('error', () => {}); // a message that is too big or malformed: ws closes the connection itself
    ws.on('pong', () => { ws.quiet = false; });
    ws.on('close', () => {
      const n = addresses.get(ws.ip) - 1; if (n > 0) addresses.set(ws.ip, n); else addresses.delete(ws.ip);
      leave(ws);
      const f = followers.get(ws.follow); if (f){ f.delete(ws); if (!f.size) followers.delete(ws.follow); }
    });
    ws.on('message', data => {
      ws.quiet = false;
      let m; try { m = JSON.parse(data); } catch (e) { return; }
      if (!m || m.t !== 'react' || !REACTIONS.includes(m.r) || !ws.room) return;
      const t = now(); ws.left = Math.min(4, ws.left + (t - ws.leftAt) / 700); ws.leftAt = t; // about three in two seconds
      if (ws.left < 1) return; ws.left--;
      const c = ws.room.crowd; c[m.r] = Math.min(99, (c[m.r] || 0) + 1);
    });
    const name = q.get('player');
    if (name){
      const u = db.prepare('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE').get(name.slice(0, 40));
      ws.name = u ? u.username : name.slice(0, 40);
      ws.follow = u ? u.id : -1;
      if (!followers.has(ws.follow)) followers.set(ws.follow, new Set());
      followers.get(ws.follow).add(ws);
      const r = u && playing.get(u.id);
      return r && forFollowers(r, u.id) ? join(ws, r) : void send(ws, { t: 'idle', player: ws.name });
    }
    const r = rooms.get(q.get('g'));
    if (r && open(r)) return join(ws, r);
    send(ws, { t: 'gone' }); ws.close(1000, 'gone');
  }
  const beat = setInterval(() => { for (const ws of wss.clients){ if (ws.quiet){ ws.terminate(); continue; } ws.quiet = true; try { ws.ping(); } catch (e) {} } }, opts.heartbeatMs || 25000);
  beat.unref?.();

  // the games anyone may watch now, the most watched first. Only games between two people: nothing here is made up.
  const list = () => [...rooms.values()].filter(r => r.state === 'listed' && !r.over)
    .sort((a, b) => b.n - a.n || b.startedAt - a.startedAt)
    .map(r => ({ id: r.id, mode: r.mode, rated: r.info.rated, white: r.info.white, black: r.info.black, watching: r.n, started: r.startedAt }));
  return {
    wss, rooms, start, hello: (g, uid) => { const r = rooms.get(g.id); if (r) r.toPlayers(uid, status(r, r.ids.w === uid ? 'w' : 'b')); }, frame, emote, over, set, setAllowed, allows, list, delay,
    // a player's game that anyone following them may watch now
    canFollow: uid => { const r = playing.get(uid); return !!r && !r.over && !r.ended && forFollowers(r, uid); },
    listed: id => { const r = rooms.get(id); return !!r && r.state === 'listed'; },
    shutdown(){ clearInterval(timer); clearInterval(beat); for (const ws of wss.clients) ws.close(1012, 'restarting'); },
    close(){ clearInterval(timer); clearInterval(beat); for (const ws of wss.clients) ws.terminate(); wss.close(); },
  };
}

function watchRouter(getWatch){
  const r = express.Router();
  r.get('/', (req, res) => { const w = getWatch(); res.set('Cache-Control', 'no-store').json({ games: w ? w.list().slice(0, 60) : [], delay: w ? w.delay : DELAY }); });
  r.get('/settings', requireUser, (req, res) => res.json({ allow: getWatch().allows(req.user.id) }));
  r.post('/settings', requireUser, (req, res) => {
    if (!req.body || typeof req.body.allow !== 'boolean') return res.status(400).json({ error: 'Send {allow: true} or {allow: false}.' });
    getWatch().setAllowed(req.user.id, req.body.allow);
    res.json({ allow: req.body.allow });
  });
  return r;
}

module.exports = { createWatch, watchRouter, view, diff, patch, REACTIONS, DELAY };
