// Timed tournaments ("arenas"). For a set time, everyone who is there gets a new opponent as soon as they finish a game.
//   GET  /api/tournaments              {live, upcoming, past, mine}   mine: private ones you started or joined
//   POST /api/tournaments              {name, mode, minutes, startsIn, rated}   a private one for friends, by link
//   GET  /api/tournaments/mine         the ones you joined that are on now or coming up (site/tournament-alert.js)
//   GET  /api/tournaments/player/:name medals from public tournaments
//   GET  /api/tournaments/:id          standings, games going on, latest results
//   POST /api/tournaments/:id/join | leave | start | cancel   (start and cancel: whoever made it, before it starts)
//
// How it works:
//  - Win 2 points, draw 1, loss 0. From the third win in a row a win pays 4, until a draw or a loss. Ties: more wins, then
//    whoever got there first.
//  - Playing means being on the game page (/chess-two/?arena=<id>), so nobody is paired while they are away. That page says
//    {t:'arena', id} on /ws; tick() pairs whoever is waiting and live.js runs the game.
//  - Nobody new is paired after the end, but games already going are finished and count.
//  - Made for few players too: the last opponent is avoided for REMATCH_MS while someone else might come free, and two people
//    alone just keep playing each other. Every game counts here; only the first 5 a day between the same two are rated
//    (server/fairplay.js, asked by live.js).
//  - Entrants are accounts, never simulated players: an empty tournament stays empty. Nothing to pay and no Coins to win;
//    the first three of a public tournament get a medal on their profile once MEDAL_PLAYERS people have played.
'use strict';
const crypto = require('node:crypto');
const express = require('express');
const { requireUser } = require('./auth.js');
const { createLimiter } = require('./limits.js');
const { tx } = require('./db.js');

const MODES = ['turns', 'realtime'];
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const LENGTHS = [15, 30, 45, 60, 90], WAITS = [2, 5, 15, 30, 60];
const REMATCH_MS = 20000;   // how long two people who just met wait for someone else, while others are around
const ALONE_MS = 6000;      // the same when nobody else is there right now (someone may be on their way back from a game)
const LAST_GAMES_MS = 15 * MIN; // after the end, how long games already going may take to count
const MAX_PLAYERS = 500, MAX_OPEN = 3, MEDAL_PLAYERS = 4;

// ---- the public schedule, the same every week ----
// Two a day, at 18:00 UTC (early afternoon in New York, evening in Europe) and 01:00 UTC (evening in New York). They swap modes
// each day, so both turn up at a time that suits you. Few and fixed, so that the players there are meet each other.
function scheduleFrom(t, days = 2){
  const out = [], first = Math.floor(t / DAY) - 1;
  for (let d = first; d <= first + days + 1; d++) for (const hour of [1, 18]){
    const starts = d * DAY + hour * HOUR, day = new Date(d * DAY), big = day.getUTCDay() === 6 && hour === 18;
    const mode = big || (d + (hour === 18 ? 1 : 0)) % 2 === 0 ? 'turns' : 'realtime';
    const minutes = big ? 90 : mode === 'turns' ? 60 : 30, ends = starts + minutes * MIN;
    if (ends <= t || starts > t + days * DAY) continue;
    out.push({ id: `pub-${day.toISOString().slice(0, 10).replace(/-/g, '')}-${String(hour).padStart(2, '0')}`,
      name: big ? 'Saturday Showdown' : mode === 'turns' ? 'Daily Turn-based' : 'Daily Real-time', mode, minutes, starts, ends });
  }
  return out;
}

// ---- points ----
// result: 1 win, .5 draw, 0 loss; streak: wins in a row before this game
function pointsFor(result, streak){
  if (result === 1) return { points: streak >= 2 ? 4 : 2, streak: streak + 1 };
  return { points: result === 0.5 ? 1 : 0, streak: 0 };
}

// ---- pairing ----
// waiting: [{uid, since, score, games, elo}]. met(a, b): games between them here; last(a): their latest opponent here.
// playing: how many are in a game right now. Returns [[uid, uid], ...]. Whoever waited longest chooses first.
function pairUp(waiting, { t, met, last, playing }){
  const list = waiting.slice().sort((a, b) => a.since - b.since || b.score - a.score || b.elo - a.elo || a.uid - b.uid);
  const taken = new Set(), pairs = [], alone = playing === 0 && list.length === 2;
  for (const a of list){
    if (taken.has(a.uid)) continue;
    let best = null, low = Infinity;
    for (const b of list){
      if (b === a || taken.has(b.uid)) continue;
      const again = last(a.uid) === b.uid && last(b.uid) === a.uid;
      if (again && t - Math.max(a.since, b.since) < (alone ? ALONE_MS : REMATCH_MS)) continue;
      const cost = met(a.uid, b.uid) * 200 + Math.abs(a.score - b.score) * 25 + Math.abs(a.elo - b.elo) / 10 + b.games;
      if (cost < low){ low = cost; best = b; }
    }
    if (!best) continue;
    taken.add(a.uid); taken.add(best.uid); pairs.push([a.uid, best.uid]);
  }
  return pairs;
}

// opts: now()
function createTournaments(db, opts = {}){
  const now = opts.now || Date.now;
  const get = id => typeof id === 'string' ? db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id) : undefined;
  const userOf = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const entry = (tid, uid) => db.prepare('SELECT * FROM tournament_players WHERE tournament_id = ? AND user_id = ?').get(tid, uid);
  const ready = new Map();  // user id -> {ws, tid, since}: waiting on the game page
  const paused = new Map(); // tournament id -> Set of user ids who didn't start their game; they come back with a press
  const memory = new Map(); // tournament id -> who met whom, last opponents, colours
  const boards = new Map(); // tournament id -> standings, until something changes
  let ctl = null, scheduledAt = -Infinity, sweptAt = -Infinity;

  const stateOf = (t, at = now()) => t.status !== 'open' ? t.status : at < t.starts_at ? 'upcoming' : at < t.ends_at ? 'live' : 'finishing';
  const gamesOf = tid => ctl ? [...ctl.games.values()].filter(g => !g.done && g.arena && g.arena.id === tid) : [];

  function schedule(){
    const t = now();
    if (t - scheduledAt < 10 * MIN && t >= scheduledAt) return;
    scheduledAt = t;
    const add = db.prepare(`INSERT OR IGNORE INTO tournaments (id, name, kind, mode, rated, minutes, starts_at, ends_at, created_at) VALUES (?, ?, 'public', ?, 1, ?, ?, ?, ?)`);
    for (const s of scheduleFrom(t)) add.run(s.id, s.name, s.mode, s.minutes, s.starts, s.ends, t);
  }

  function board(tid){
    let b = boards.get(tid);
    if (b) return b;
    if (boards.size > 200) boards.clear();
    const rows = db.prepare(`SELECT p.*, u.username, u.country, u.avatar FROM tournament_players p JOIN users u ON u.id = p.user_id
      WHERE p.tournament_id = ? AND u.is_bot = 0 ORDER BY p.score DESC, p.wins DESC, p.scored_at IS NULL, p.scored_at, p.games DESC, p.joined_at, p.user_id`).all(tid);
    b = { rows, place: new Map(rows.map((r, i) => [r.user_id, i + 1])) };
    boards.set(tid, b);
    return b;
  }
  function recall(tid){
    let m = memory.get(tid);
    if (m) return m;
    m = { met: new Map(), last: new Map(), white: new Map() };
    for (const g of db.prepare('SELECT white_id, black_id FROM tournament_games WHERE tournament_id = ? ORDER BY ended_at').all(tid)) noteMeeting(m, g.white_id, g.black_id);
    memory.set(tid, m);
    return m;
  }
  const key = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  function noteMeeting(m, w, b){
    m.met.set(key(w, b), (m.met.get(key(w, b)) || 0) + 1);
    m.last.set(w, b); m.last.set(b, w);
    m.white.set(w, (m.white.get(w) || 0) + 1); m.white.set(b, (m.white.get(b) || 0) - 1);
  }

  function join(t, user){
    if (user.is_bot) return { code: 403, error: 'This account can’t enter tournaments.' };
    const s = stateOf(t);
    if (s !== 'upcoming' && s !== 'live') return { code: 409, error: s === 'cancelled' ? 'This tournament was cancelled.' : 'This tournament is over.' };
    if (entry(t.id, user.id)) return {};
    if (board(t.id).rows.length >= MAX_PLAYERS) return { code: 409, error: 'This tournament is full.' };
    db.prepare('INSERT INTO tournament_players (tournament_id, user_id, joined_at) VALUES (?, ?, ?)').run(t.id, user.id, now());
    boards.delete(t.id);
    return {};
  }

  // The end: places are written once, and only people who played get one.
  function finish(t){
    tx(db, () => {
      boards.delete(t.id);
      const played = board(t.id).rows.filter(r => r.games > 0);
      const put = db.prepare('UPDATE tournament_players SET place = ? WHERE tournament_id = ? AND user_id = ?');
      played.forEach((r, i) => put.run(i + 1, t.id, r.user_id));
      db.prepare("UPDATE tournaments SET status = 'finished', played = ? WHERE id = ? AND status = 'open'").run(played.length, t.id);
    });
    boards.delete(t.id); memory.delete(t.id); paused.delete(t.id);
  }
  const unsaved = tid => !!ctl && [...ctl.saving].some(g => g.arena && g.arena.id === tid);
  function sweep(){
    const t = now();
    for (const x of db.prepare("SELECT * FROM tournaments WHERE status = 'open' AND ends_at <= ?").all(t))
      if (t >= x.ends_at + LAST_GAMES_MS || !(gamesOf(x.id).length || unsaved(x.id))) finish(x);
  }
  // reading also moves things on, so pages are right even before the live server's next look
  function refresh(){ schedule(); sweep(); }

  // ---- what live.js calls ----
  const line = r => r && { username: r.username, score: r.score };
  function status(t, uid, state){
    const b = board(t.id), r = b.rows[(b.place.get(uid) || 0) - 1], s = stateOf(t);
    return { t: 'arena', state: state || (s === 'upcoming' ? 'early' : s === 'live' ? 'waiting' : 'over'), id: t.id, name: t.name, mode: t.mode, now: now(), starts: t.starts_at, ends: t.ends_at,
      me: r ? { place: b.place.get(uid), score: r.score, games: r.games, wins: r.wins, streak: r.streak } : null, top: b.rows.slice(0, 3).map(line), players: b.rows.length,
      waiting: [...ready.values()].filter(x => x.tid === t.id).length, playing: gamesOf(t.id).length * 2 };
  }
  const live = {
    // the game page says it is here: {t:'arena', id, back}. back: pressed by hand after a game that never started
    message(ws, user, m){
      refresh();
      const t = get(m.id), say = msg => ctl.send(ws, msg);
      ready.delete(user.id);
      if (!t) return say({ t: 'error', error: 'That tournament doesn’t exist.' });
      const s = stateOf(t);
      if (s === 'cancelled') return say({ t: 'error', error: 'This tournament was cancelled.' });
      if (s === 'finished' || s === 'finishing') return say(status(t, user.id));
      const no = join(t, userOf(user.id) || user);
      if (no.error) return say({ t: 'error', error: no.error });
      const out = paused.get(t.id);
      if (out && out.has(user.id)){
        if (!m.back) return say(status(t, user.id, 'paused'));
        out.delete(user.id);
      }
      ready.set(user.id, { ws, tid: t.id, since: now() });
      say(status(t, user.id));
    },
    left(ws, uid){ const r = ready.get(uid); if (r && (!ws || r.ws === ws)) ready.delete(uid); },
    // they never made a first move: no new opponent until they press the button
    noShow(tid, uid){ if (!paused.has(tid)) paused.set(tid, new Set()); paused.get(tid).add(uid); },
    attach(control){ ctl = control; },
    // about twice a second
    tick(){
      const t = now();
      if (t - sweptAt >= 1000 || t < sweptAt){ sweptAt = t; refresh(); }
      if (!ready.size) return;
      const groups = new Map();
      for (const [uid, r] of ready){ if (!groups.has(r.tid)) groups.set(r.tid, []); groups.get(r.tid).push([uid, r]); }
      for (const [tid, list] of groups){
        const x = get(tid), s = x ? stateOf(x, t) : 'cancelled';
        if (s !== 'upcoming' && s !== 'live'){
          for (const [uid, r] of list){ ready.delete(uid); ctl.send(r.ws, x && s !== 'cancelled' ? status(x, uid) : { t: 'error', error: 'This tournament was cancelled.' }); }
          continue;
        }
        if (s === 'live') pair(x, list.filter(([uid]) => !ctl.busy(uid)), t);
        // how things stand, for whoever still waits
        for (const [uid, r] of list) if (ready.get(uid) === r && t - (r.told || r.since) >= 4000){ r.told = t; ctl.send(r.ws, status(x, uid)); }
      }
    },
  };
  function pair(x, list, t){
    if (list.length < 2) return;
    const m = recall(x.id), b = board(x.id), users = new Map();
    const waiting = list.map(([uid, r]) => {
      const u = userOf(uid), row = b.rows[(b.place.get(uid) || 0) - 1];
      users.set(uid, u);
      return u && row && { uid, since: Math.max(r.since, x.starts_at), score: row.score, games: row.games, elo: u['elo_' + x.mode] };
    }).filter(Boolean);
    const pairs = pairUp(waiting, { t, met: (p, q) => m.met.get(key(p, q)) || 0, last: p => m.last.get(p), playing: gamesOf(x.id).length });
    for (const [p, q] of pairs){
      // whoever has had White less gets it; even, it's a coin toss
      const d = (m.white.get(p) || 0) - (m.white.get(q) || 0), white = d < 0 ? p : d > 0 ? q : crypto.randomInt(2) ? p : q;
      ready.delete(p); ready.delete(q);
      ctl.start(x.mode, users.get(p), users.get(q), !!x.rated, x.kind === 'private', { id: x.id, name: x.name, ends: x.ends_at, white });
    }
  }

  // one finished tournament game, after it was saved (server/app.js onGameEnd)
  function onGame(rec){
    const t = rec.arena && get(rec.arena.id);
    if (!t || t.status !== 'open') return null;
    const at = now(), res = s => rec.winner === 'draw' ? 0.5 : rec.winner === s ? 1 : 0;
    const out = tx(db, () => {
      const got = {};
      for (const [s, u] of [['w', rec.white], ['b', rec.black]]){
        const e = entry(t.id, u.id), p = pointsFor(res(s), e ? e.streak : 0);
        got[s] = p.points;
        if (e) db.prepare(`UPDATE tournament_players SET score = score + ?, games = games + 1, wins = wins + ?, draws = draws + ?, streak = ?, scored_at = CASE WHEN ? > 0 THEN ? ELSE scored_at END
          WHERE tournament_id = ? AND user_id = ?`).run(p.points, res(s) === 1 ? 1 : 0, res(s) === 0.5 ? 1 : 0, p.streak, p.points, at, t.id, u.id);
      }
      db.prepare('INSERT INTO tournament_games (game_id, tournament_id, white_id, black_id, winner, white_points, black_points, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(rec.id, t.id, rec.white.id, rec.black.id, rec.winner, got.w, got.b, at);
      return got;
    });
    noteMeeting(recall(t.id), rec.white.id, rec.black.id);
    boards.delete(t.id);
    return out;
  }

  // ---- pages ----
  const summary = (t, uid) => {
    const b = board(t.id);
    return { id: t.id, name: t.name, kind: t.kind, mode: t.mode, rated: !!t.rated, minutes: t.minutes, starts: t.starts_at, ends: t.ends_at, state: stateOf(t),
      players: t.status === 'finished' ? t.played : b.rows.length, joined: !!uid && b.place.has(uid), host: !!uid && t.created_by === uid,
      winner: t.status === 'finished' && t.played ? b.rows[0].username : undefined };
  };
  function router(){
    const r = express.Router(), bad = (res, code, error) => res.status(code).json({ error });
    const made = createLimiter({ max: 6, windowMs: HOUR, now });
    r.get('/tournaments', (req, res) => {
      refresh();
      const uid = req.user && req.user.id, view = x => summary(x, uid);
      const open = db.prepare("SELECT * FROM tournaments WHERE kind = 'public' AND status = 'open' ORDER BY starts_at").all().map(view);
      const mine = uid ? db.prepare(`SELECT * FROM tournaments t WHERE kind = 'private' AND (status = 'open' OR (status = 'finished' AND played > 0)) AND (created_by = ?
        OR EXISTS (SELECT 1 FROM tournament_players p WHERE p.tournament_id = t.id AND p.user_id = ?)) ORDER BY status = 'open' DESC, starts_at DESC LIMIT 12`).all(uid, uid).map(view) : [];
      const past = db.prepare("SELECT * FROM tournaments WHERE kind = 'public' AND status = 'finished' AND played > 1 ORDER BY starts_at DESC LIMIT 10").all().map(view);
      res.json({ now: now(), signedIn: !!uid, live: open.filter(x => x.state !== 'upcoming'), upcoming: open.filter(x => x.state === 'upcoming').slice(0, 4), past, mine, lengths: LENGTHS, waits: WAITS });
    });
    r.post('/tournaments', requireUser, (req, res) => {
      const { name, mode, minutes, startsIn, rated } = req.body || {}, uid = req.user.id, t = now();
      if (!MODES.includes(mode)) return bad(res, 400, 'Pick turn-based or real-time.');
      if (!LENGTHS.includes(minutes)) return bad(res, 400, 'Pick how long it lasts.');
      if (!WAITS.includes(startsIn)) return bad(res, 400, 'Pick when it starts.');
      const title = (typeof name === 'string' ? name : '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40).trim() || `${req.user.username}’s tournament`;
      refresh();
      if (db.prepare("SELECT COUNT(*) AS n FROM tournaments WHERE created_by = ? AND status = 'open'").get(uid).n >= MAX_OPEN)
        return bad(res, 429, `You already have ${MAX_OPEN} tournaments open. Cancel one or let it finish first.`);
      if (!made.hit(uid)) return bad(res, 429, 'That’s a lot of tournaments. Try again in an hour.');
      const id = crypto.randomBytes(9).toString('base64url'), starts = t + startsIn * MIN;
      db.prepare(`INSERT INTO tournaments (id, name, kind, mode, rated, minutes, starts_at, ends_at, created_by, created_at) VALUES (?, ?, 'private', ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, title, mode, rated ? 1 : 0, minutes, starts, starts + minutes * MIN, uid, t);
      join(get(id), userOf(uid));
      res.status(201).json(summary(get(id), uid));
    });
    r.get('/tournaments/mine', requireUser, (req, res) => {
      refresh();
      res.json({ now: now(), list: db.prepare(`SELECT t.* FROM tournaments t JOIN tournament_players p ON p.tournament_id = t.id AND p.user_id = ?
        WHERE t.status = 'open' AND t.ends_at > ? ORDER BY t.starts_at LIMIT 5`).all(req.user.id, now()).map(x => ({ id: x.id, name: x.name, mode: x.mode, starts: x.starts_at, ends: x.ends_at })) });
    });
    r.get('/tournaments/player/:name', (req, res) => {
      const list = db.prepare(`SELECT t.id, t.name, t.played, t.starts_at, p.place FROM tournament_players p JOIN tournaments t ON t.id = p.tournament_id JOIN users u ON u.id = p.user_id
        WHERE u.username = ? AND u.is_bot = 0 AND t.kind = 'public' AND t.status = 'finished' AND t.played >= ? AND p.place <= 3 ORDER BY t.starts_at DESC`).all(req.params.name, MEDAL_PLAYERS);
      res.json({ gold: list.filter(x => x.place === 1).length, silver: list.filter(x => x.place === 2).length, bronze: list.filter(x => x.place === 3).length,
        latest: list.slice(0, 5).map(x => ({ id: x.id, name: x.name, place: x.place, players: x.played, starts: x.starts_at })) });
    });
    r.get('/tournaments/:id', (req, res) => {
      refresh();
      const t = get(req.params.id), uid = req.user && req.user.id;
      if (!t) return bad(res, 404, 'No such tournament.');
      const b = board(t.id), over = t.status === 'finished', on = gamesOf(t.id), busy = new Set(on.flatMap(g => [g.white.id, g.black.id]));
      const row = x => ({ place: b.place.get(x.user_id), username: x.username, country: x.country, avatar: x.avatar, score: x.score, games: x.games, wins: x.wins, streak: over ? 0 : x.streak,
        here: over ? undefined : busy.has(x.user_id) ? 'playing' : ready.has(x.user_id) && ready.get(x.user_id).tid === t.id ? 'waiting' : 'away' });
      const rows = over ? b.rows.filter(x => x.games > 0) : b.rows, mine = uid && rows.find(x => x.user_id === uid);
      const results = db.prepare(`SELECT g.*, w.username AS wn, b.username AS bn FROM tournament_games g JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id
        WHERE g.tournament_id = ? ORDER BY g.ended_at DESC LIMIT 12`).all(t.id);
      const total = db.prepare('SELECT COUNT(*) AS n FROM tournament_games WHERE tournament_id = ?').get(t.id).n;
      res.json(Object.assign(summary(t, uid), { now: now(), signedIn: !!uid, medals: t.kind === 'public' && t.played >= MEDAL_PLAYERS, by: t.created_by ? (userOf(t.created_by) || {}).username : undefined,
        standings: rows.slice(0, 100).map(row), me: mine ? row(mine) : null, total,
        playing: on.slice(0, 20).map(g => ({ id: g.id, white: g.white.username, black: g.black.username, started: g.startedAt })),
        results: results.map(g => ({ id: g.game_id, white: g.wn, black: g.bn, winner: g.winner, points: [g.white_points, g.black_points], ended: g.ended_at, reviewable: t.mode === 'turns' })) }));
    });
    r.post('/tournaments/:id/:action', requireUser, (req, res) => {
      refresh();
      const t = get(req.params.id), uid = req.user.id, act = req.params.action;
      if (!t) return bad(res, 404, 'No such tournament.');
      const early = stateOf(t) === 'upcoming';
      if (act === 'join'){ const no = join(t, userOf(uid)); if (no.error) return bad(res, no.code, no.error); }
      else if (act === 'leave'){
        // once you have played, your place stays; you just stop getting opponents
        live.left(null, uid);
        if (early) db.prepare('DELETE FROM tournament_players WHERE tournament_id = ? AND user_id = ? AND games = 0').run(t.id, uid);
      } else if (act === 'start' || act === 'cancel'){
        if (t.created_by !== uid) return bad(res, 403, 'Only the player who made this tournament can do that.');
        if (!early) return bad(res, 409, 'This tournament has already started.');
        if (act === 'start') db.prepare('UPDATE tournaments SET starts_at = ?, ends_at = ? WHERE id = ?').run(now(), now() + t.minutes * MIN, t.id);
        else db.prepare("UPDATE tournaments SET status = 'cancelled' WHERE id = ?").run(t.id);
      } else return bad(res, 404, 'Not found.');
      boards.delete(t.id);
      res.json(summary(get(t.id), uid));
    });
    return r;
  }
  return { live, onGame, router, get, ready };
}

module.exports = { createTournaments, scheduleFrom, pointsFor, pairUp, REMATCH_MS, ALONE_MS, LAST_GAMES_MS, MEDAL_PLAYERS, LENGTHS, WAITS };
