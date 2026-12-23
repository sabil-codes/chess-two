// People: who may reach whom, and what friends see of each other. server/social.js keeps the friend list and the
// challenges; everything a player can choose about other players is here.
//
//   GET  /api/people/settings   POST the same {challenges, requests, seen, messages, list}
//   GET  /api/people/lists      {blocked, muted}
//   POST /api/people/:name/block | unblock | mute | unmute
//   POST /api/reports {name, reason, note}     GET /api/admin/reports   POST /api/admin/reports/:id {done}   (admin)
//   GET  /api/me/invite {code, used}   POST /api/me/invite/reset
//   GET  /api/invites/:code  who sent it, for anyone   POST /api/invites/:code  become friends with them
//   GET  /api/friends/more      {activity, suggestions}       GET /api/friends/board?mode=   you and your friends by rating
//   GET  /api/messages/:name    POST the same {text}   POST .../read {upto}   DELETE .../:id  (your own)
//   GET  /api/users/:name/with-me   what is between you and them, for their profile   GET /api/users/:name/card  what they have earned
//   POST /api/people/told       the news about friend requests has been shown
//
// Rules that hold everywhere here:
//  - A block works both ways and is never announced. To the blocked player it looks like someone who isn't taking
//    challenges, and like a player who is never online.
//  - Nothing about a player is guessed. Whether someone is here comes from their own browser asking for challenges
//    (every few seconds on every page), a game from the live servers, activity from saved results.
//  - Simulated players (server/community.js) have no online status, no activity, no message box and are never suggested:
//    none of that would be true. Their profile, challenges and games work as before. A person who keeps their status to
//    themselves looks exactly the same, so none of this marks anyone.
//  - What players write is untrusted text: cleaned here, escaped where it is shown, and links in it are never clickable.
'use strict';
const crypto = require('node:crypto');
const express = require('express');
const { requireUser, requireAdmin } = require('./auth.js');
const { createLimiter, ipKey } = require('./limits.js');
const { tx } = require('./db.js');
const community = require('./community.js');

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const HERE_MS = 75000;        // an open tab in the background asks about once a minute, so that still counts as here
const WRITE_SEEN = 5 * MIN;   // how often "last here" is written down
const MAX_TEXT = 500, KEEP = 300, KEEP_DAYS = 180; // messages: length, how many are kept per pair, and for how long
const MAX_FRIENDS = 500, ASK_AGAIN = 30 * DAY; // after a no, the same player can ask again a month later
const DEFAULTS = { challenges: 'everyone', requests: 'everyone', seen: 'friends', messages: 'friends', list: 'friends' };
const CHOICES = { challenges: ['everyone', 'friends', 'nobody'], requests: ['everyone', 'nobody'], seen: ['everyone', 'friends', 'nobody'], messages: ['friends', 'nobody'], list: ['everyone', 'friends', 'nobody'] };
const REASONS = { chat: 'Insults or threats', cheating: 'Cheating', name: 'Offensive name', other: 'Something else' };
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no l, i, o, 0 or 1: a code may be read out loud

// characters that show nothing, or turn the words around them backwards (joiners inside emoji stay)
const UNSEEN = /[\p{Cc}\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu;
const clean = (s, max) => (typeof s === 'string' ? s : '').slice(0, max * 4).replace(/\r\n?/g, '\n').split('\n').map(x => x.replace(UNSEEN, '').trim()).join('\n')
  .replace(/\n{3,}/g, '\n\n').trim().slice(0, max).replace(/[\ud800-\udbff]$/, '');

// opts: challenges (server/social.js), live(), chess(), watch() -> the live servers or null, now
function createPeople(db, opts = {}){
  const now = opts.now || Date.now, q = sql => { const s = db.prepare(sql); return s; };
  const get = f => { try { return opts[f] ? opts[f]() : null; } catch (e) { return null; } };

  // ---------- friends, blocks, mutes, choices ----------
  const FRIEND = q('SELECT 1 FROM friends WHERE ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)) AND accepted_at IS NOT NULL');
  const friends = (a, b) => !!FRIEND.get(a, b, b, a);
  const FRIEND_IDS = q(`SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END AS id FROM friends WHERE (requester_id = ? OR addressee_id = ?) AND accepted_at IS NOT NULL`);
  const friendIds = id => FRIEND_IDS.all(id, id, id).map(r => r.id);
  const BLOCK = q('SELECT 1 FROM people_blocks WHERE user_id = ? AND blocked_id = ?'), MUTE = q('SELECT 1 FROM people_mutes WHERE user_id = ? AND muted_id = ?');
  const blocks = (a, b) => !!BLOCK.get(a, b), apart = (a, b) => blocks(a, b) || blocks(b, a);
  const mutes = (a, b) => !!MUTE.get(a, b) || blocks(a, b);
  const SETTINGS = q('SELECT challenges, requests, seen, messages, list FROM people_settings WHERE user_id = ?');
  const settingsOf = id => Object.assign({}, DEFAULTS, SETTINGS.get(id));
  const DECLINED = q('SELECT 1 FROM people_declines WHERE user_id = ? AND from_id = ? AND at > ?');
  // may `viewer` (or null) see who u's friends are?
  const showsFriends = (viewer, u) => { const l = settingsOf(u.id).list; return (!!viewer && viewer.id === u.id) || (l === 'everyone' && !(viewer && apart(viewer.id, u.id))) || (l === 'friends' && !!viewer && friends(viewer.id, u.id)); };
  const isSim = u => !!(u && u.is_bot);
  const byName = name => community.lookupUser(db, name);
  const face = u => ({ username: u.username, country: u.country || 'US', avatar: u.avatar || '' });

  // why `from` can't challenge `to` right now, or null
  function challengeProblem(from, to){
    if (blocks(from.id, to.id)) return `You blocked ${to.username}. Unblock them to play.`;
    const s = settingsOf(to.id).challenges;
    if (blocks(to.id, from.id) || s === 'nobody' || (s === 'friends' && !friends(from.id, to.id))) return `${to.username} isn\u2019t taking challenges right now.`;
    return null;
  }
  function requestProblem(from, to){
    if (blocks(from.id, to.id)) return `You blocked ${to.username}. Unblock them first.`;
    if (blocks(to.id, from.id) || settingsOf(to.id).requests === 'nobody' || DECLINED.get(to.id, from.id, now() - ASK_AGAIN)) return `${to.username} isn\u2019t taking friend requests.`;
    if (friendIds(from.id).length >= MAX_FRIENDS) return `You have ${MAX_FRIENDS} friends, which is as many as fit.`;
    return null;
  }
  function messageProblem(from, to){
    if (!friends(from.id, to.id)) return 'You can write to friends only.';
    if (isSim(to) || settingsOf(to.id).messages === 'nobody') return `${to.username} isn\u2019t taking messages.`;
    if (settingsOf(from.id).messages === 'nobody') return 'Your messages are off. Turn them on under Privacy first.';
    return null; // a block ends a friendship, so it never gets here
  }

  // ---------- who is here ----------
  const here = new Map(); // user id -> {at, written}
  const SAVE = q('INSERT INTO people_seen (user_id, at) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at'), LAST = q('SELECT at FROM people_seen WHERE user_id = ?');
  // called when a player's browser asks for their challenges, which every open page of the site does
  function touch(u){
    const t = now(); let h = here.get(u.id);
    if (!h){ if (here.size > 20000) for (const [id, x] of here) if (t - x.at > HERE_MS) here.delete(id); here.set(u.id, h = { at: t, written: 0 }); }
    h.at = t;
    if (t - h.written > WRITE_SEEN){ h.written = t; try { SAVE.run(u.id, t); } catch (e) { console.warn('last here', e); } }
  }
  // id -> {mode, opponent, boss} for everyone in a game on this server
  function playing(){
    const m = new Map(), live = get('live'), chess = get('chess');
    if (live) for (const g of live.games.values()) if (!g.done) for (const [a, b] of [[g.white, g.black], [g.black, g.white]]) m.set(a.id, { mode: g.boss ? 'boss' : g.mode, opponent: b.username });
    if (chess) for (const g of chess.games.values()) if (!g.done) for (const [a, b] of [[g.white, g.black], [g.black, g.white]]) m.set(a.id, { mode: 'chess', opponent: b.username });
    return m;
  }
  // What `viewer` may know about `u`: {state: 'playing' | 'online' | 'away', ...} or null, which says nothing at all.
  function statusFor(viewer, u, games = playing()){
    if (!viewer || isSim(u) || viewer.id === u.id || apart(viewer.id, u.id)) return null;
    const s = settingsOf(u.id).seen;
    if (s === 'nobody' || (s === 'friends' && !friends(viewer.id, u.id))) return null;
    const g = games.get(u.id), h = here.get(u.id), live = get('live');
    if (g){
      const w = get('watch'), can = !!(w && w.canFollow && w.canFollow(u.id));
      return { state: 'playing', mode: g.mode, opponent: can ? g.opponent : undefined, watch: can };
    }
    if ((h && now() - h.at < HERE_MS) || (live && live.isOnline(u.id))) return { state: 'online' };
    const last = h ? h.at : (LAST.get(u.id) || {}).at;
    return last ? { state: 'away', at: Math.floor(last / WRITE_SEEN) * WRITE_SEEN } : null;
  }

  // ---------- what was just said, for a report ----------
  // Chat in a game isn't stored. The last lines each player wrote to another stay in memory for an hour, so that a report
  // made right after a game shows what it is about.
  const said = new Map(); // 'from>to' -> [{text, at}]
  function heard(from, to, text){
    const k = from + '>' + to, list = said.get(k) || []; list.push({ text: clean(text, MAX_TEXT), at: now() }); if (list.length > 30) list.shift();
    said.delete(k); said.set(k, list);
    for (const [x, l] of said){ if (said.size <= 5000 && now() - l[l.length - 1].at < HOUR) break; said.delete(x); }
  }

  // ---------- messages ----------
  const CONV = q(`SELECT id, from_id, text, created_at FROM (SELECT * FROM (SELECT * FROM people_messages WHERE from_id = @a AND to_id = @b AND id > @after ORDER BY id DESC LIMIT 60)
    UNION ALL SELECT * FROM (SELECT * FROM people_messages WHERE from_id = @b AND to_id = @a AND id > @after ORDER BY id DESC LIMIT 60)) ORDER BY id DESC LIMIT 60`);
  const UNREAD = q('SELECT from_id AS id, COUNT(*) AS n, MAX(id) AS last FROM people_messages WHERE to_id = ? AND read_at IS NULL GROUP BY from_id');
  const TEXT = q('SELECT text FROM people_messages WHERE id = ?');
  const OLDEST = q(`SELECT id FROM people_messages WHERE (from_id = @a AND to_id = @b) OR (from_id = @b AND to_id = @a) ORDER BY id DESC LIMIT 1 OFFSET ${KEEP - 1}`);
  const perMinute = createLimiter({ max: 20, now }), perHour = createLimiter({ max: 240, windowMs: HOUR, now });
  // unread messages by friend; someone who stopped being a friend is not counted, and their messages come back with them
  const unread = id => { const f = new Set(friendIds(id)); return UNREAD.all(id).filter(r => f.has(r.id)); };
  function prune(a, b){
    const o = OLDEST.get({ a, b });
    db.prepare('DELETE FROM people_messages WHERE ((from_id = @a AND to_id = @b) OR (from_id = @b AND to_id = @a)) AND (id < @id OR created_at < @t)').run({ a, b, id: o ? o.id : 0, t: now() - KEEP_DAYS * DAY });
  }
  try { db.prepare('DELETE FROM people_messages WHERE created_at < ?').run(now() - KEEP_DAYS * DAY); } catch (e) { console.warn('old messages', e); }

  // ---------- the short news that goes with every answer about challenges ----------
  const ASKS = q(`SELECT COUNT(*) AS n FROM friends WHERE addressee_id = ? AND accepted_at IS NULL`);
  const TOLD = q(`SELECT u.username, u.country, u.avatar FROM friends f JOIN users u ON u.id = f.addressee_id WHERE f.requester_id = ? AND f.told = 0 AND f.accepted_at IS NOT NULL ORDER BY f.accepted_at DESC LIMIT 3`);
  const USER = q('SELECT id, username, country, avatar, is_bot FROM users WHERE id = ?');
  function brief(u){
    const un = unread(u.id), news = [];
    for (const r of un) if (news.length < 3 && !mutes(u.id, r.id)) news.push({ kind: 'message', id: r.last, n: r.n, from: face(USER.get(r.id)), text: TEXT.get(r.last).text.replace(/\s+/g, ' ').slice(0, 90) });
    for (const f of TOLD.all(u.id)) news.push({ kind: 'friend', from: face(f) });
    return { asks: ASKS.get(u.id).n, unread: un.reduce((n, r) => n + (mutes(u.id, r.id) ? 0 : r.n), 0), news };
  }

  // ---------- what friends have been doing ----------
  // From saved results only. Games close together by one player are one line, so a long evening doesn't fill the list.
  const WEEK = 7 * DAY;
  const SIDE = (t, c, o, mode) => `SELECT id, ${mode} AS mode, ${o}_id AS opp, winner, '${c === 'white' ? 'w' : 'b'}' AS side, rated, ended_at AS at FROM ${t} WHERE ${c}_id = @id AND ended_at > @from`;
  const RECENT = q(`SELECT * FROM (${SIDE('games', 'white', 'black', 'mode')} UNION ALL ${SIDE('games', 'black', 'white', 'mode')}
    UNION ALL ${SIDE('chess_games', 'white', 'black', "'chess'")} UNION ALL ${SIDE('chess_games', 'black', 'white', "'chess'")}) ORDER BY at DESC LIMIT 25`);
  const DAILY = q("SELECT LENGTH(marks) AS tries, ended_at AS at FROM daily_results WHERE user_id = ? AND status = 'solved' AND ended_at > ? ORDER BY ended_at DESC LIMIT 2");
  const MEDALS = q(`SELECT t.id, t.name, p.place, t.ends_at AS at FROM tournament_players p JOIN tournaments t ON t.id = p.tournament_id
    WHERE p.user_id = ? AND p.place BETWEEN 1 AND 3 AND t.status = 'finished' AND t.kind = 'public' AND t.ends_at > ?`);
  const BOSS = q("SELECT COUNT(*) AS n, MAX(ended_at) AS at FROM boss_games WHERE user_id = ? AND result = 'win' AND ended_at > ?");
  const cache = new Map(); // user id -> {t, items}
  function activity(me){
    const c = cache.get(me.id), t = now(); if (c && t - c.t < 20000) return c.items;
    const from = t - WEEK, items = [];
    const list = friendIds(me.id).map(id => USER.get(id)).filter(u => !isSim(u) && settingsOf(u.id).seen !== 'nobody' && !mutes(me.id, u.id))
      .map(u => ({ u, at: here.has(u.id) ? here.get(u.id).at : (LAST.get(u.id) || {}).at || 0 })).sort((a, b) => b.at - a.at).slice(0, 100).map(x => x.u);
    for (const u of list){
      const who = face(u); let run = null;
      for (const g of RECENT.all({ id: u.id, from })){
        const res = g.winner === 'draw' ? 'd' : g.winner === g.side ? 'w' : 'l';
        if (run && run.mode === g.mode && run.first - g.at < 2 * HOUR){ run.n++; run[res]++; run.first = g.at; if (run.opp !== g.opp) run.opp = null; continue; }
        run = { kind: 'games', who, mode: g.mode, n: 1, w: 0, l: 0, d: 0, at: g.at, first: g.at, opp: g.opp, id: g.id }; run[res]++; items.push(run);
      }
      for (const d of DAILY.all(u.id, from)) items.push({ kind: 'daily', who, tries: d.tries, at: d.at });
      for (const m of MEDALS.all(u.id, from)) items.push({ kind: 'medal', who, place: m.place, name: m.name, id: m.id, at: m.at });
      const b = BOSS.get(u.id, from); if (b.n) items.push({ kind: 'boss', who, n: b.n, at: b.at });
    }
    items.sort((a, b) => b.at - a.at); items.splice(14);
    for (const x of items) if (x.kind === 'games'){
      const o = x.opp && USER.get(x.opp); x.opponent = o && o.id !== me.id ? o.username : undefined; x.withYou = !!o && o.id === me.id;
      if (x.n > 1) delete x.id; delete x.opp; delete x.first;
    }
    if (cache.size > 2000) cache.clear(); cache.set(me.id, { t, items }); return items;
  }
  // people you really played in the last month, then friends of your friends. Accounts only.
  const MET = q(`SELECT u.id, u.username, u.country, u.avatar, ROUND(u.elo_turns) AS elo_turns, ROUND(u.elo_realtime) AS elo_realtime, MAX(g.at) AS at, COUNT(*) AS n FROM (
      ${['games', 'chess_games'].map(t => `SELECT black_id AS opp, ended_at AS at FROM ${t} WHERE white_id = @id AND ended_at > @from UNION ALL SELECT white_id, ended_at FROM ${t} WHERE black_id = @id AND ended_at > @from`).join(' UNION ALL ')}
    ) g JOIN users u ON u.id = g.opp WHERE u.is_bot = 0 AND u.pass_hash != '!' GROUP BY g.opp ORDER BY at DESC LIMIT 30`);
  const SHARED = q(`SELECT u.id, u.username, u.country, u.avatar, ROUND(u.elo_turns) AS elo_turns, ROUND(u.elo_realtime) AS elo_realtime, COUNT(*) AS n FROM (
      WITH mine AS (SELECT CASE WHEN requester_id = @id THEN addressee_id ELSE requester_id END AS f FROM friends WHERE (requester_id = @id OR addressee_id = @id) AND accepted_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM people_settings s WHERE s.list = 'nobody' AND s.user_id = CASE WHEN requester_id = @id THEN addressee_id ELSE requester_id END))
      SELECT addressee_id AS o FROM friends JOIN mine ON requester_id = mine.f WHERE accepted_at IS NOT NULL
      UNION ALL SELECT requester_id FROM friends JOIN mine ON addressee_id = mine.f WHERE accepted_at IS NOT NULL
    ) x JOIN users u ON u.id = x.o WHERE u.is_bot = 0 AND u.pass_hash != '!' AND u.id != @id GROUP BY u.id ORDER BY n DESC LIMIT 30`);
  const LINKED = q('SELECT 1 FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)');
  function suggestions(me){
    const out = [], had = new Set([me.id]);
    const add = (rows, why) => { for (const r of rows){ if (out.length >= 5) return;
      if (had.has(r.id) || LINKED.get(me.id, r.id, r.id, me.id) || requestProblem(me, r)) continue;
      had.add(r.id); out.push(Object.assign(face(r), { elo_turns: r.elo_turns, elo_realtime: r.elo_realtime, why, n: r.n, at: r.at })); } };
    add(MET.all({ id: me.id, from: now() - 30 * DAY }), 'played'); add(SHARED.all({ id: me.id }).filter(r => settingsOf(r.id).list !== 'nobody'), 'shared');
    return out;
  }

  // ---------- the API ----------
  const r = express.Router(), bad = (res, code, error) => res.status(code).json({ error });
  // the player in the address, for routes about one other player
  const other = (req, res, next) => {
    const u = byName(req.params.name);
    if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    if (u.id === req.user.id) return bad(res, 400, 'That\u2019s you.');
    req.other = u; next();
  };
  r.get('/people/settings', requireUser, (req, res) => res.json(settingsOf(req.user.id)));
  r.post('/people/settings', requireUser, (req, res) => {
    const s = settingsOf(req.user.id), b = req.body || {};
    for (const k of Object.keys(CHOICES)) if (b[k] !== undefined){ if (!CHOICES[k].includes(b[k])) return bad(res, 400, 'Pick one of the choices.'); s[k] = b[k]; }
    db.prepare(`INSERT INTO people_settings (user_id, challenges, requests, seen, messages, list, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET challenges = excluded.challenges, requests = excluded.requests, seen = excluded.seen, messages = excluded.messages, list = excluded.list, updated_at = excluded.updated_at`)
      .run(req.user.id, s.challenges, s.requests, s.seen, s.messages, s.list, now());
    cache.clear(); res.json(s);
  });
  r.get('/people/lists', requireUser, (req, res) => {
    const list = t => db.prepare(`SELECT u.username, u.country, u.avatar FROM ${t} x JOIN users u ON u.id = x.${t === 'people_blocks' ? 'blocked_id' : 'muted_id'} WHERE x.user_id = ? ORDER BY x.created_at DESC LIMIT 500`).all(req.user.id).map(face);
    res.json({ blocked: list('people_blocks'), muted: list('people_mutes') });
  });
  r.post('/people/told', requireUser, (req, res) => { db.prepare('UPDATE friends SET told = 1 WHERE requester_id = ? AND told = 0').run(req.user.id); res.json({ ok: true }); });
  r.post('/people/:name/:act', requireUser, other, (req, res) => {
    const me = req.user.id, u = req.other, act = req.params.act;
    if (act === 'block' || act === 'mute'){
      const t = act === 'block' ? ['people_blocks', 'blocked_id'] : ['people_mutes', 'muted_id'];
      if (db.prepare(`SELECT COUNT(*) AS n FROM ${t[0]} WHERE user_id = ?`).get(me).n >= 500) return bad(res, 429, 'That list is full.');
      tx(db, () => {
        db.prepare(`INSERT OR IGNORE INTO ${t[0]} (user_id, ${t[1]}, created_at) VALUES (?, ?, ?)`).run(me, u.id, now());
        if (act === 'block') db.prepare('DELETE FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').run(me, u.id, u.id, me);
      });
      if (act === 'block' && opts.challenges) for (const c of opts.challenges.between(me, u.id)) opts.challenges.set(c, c.to.id === me && c.status === 'pending' ? 'declined' : 'cancelled', me);
    } else if (act === 'unblock') db.prepare('DELETE FROM people_blocks WHERE user_id = ? AND blocked_id = ?').run(me, u.id);
    else if (act === 'unmute') db.prepare('DELETE FROM people_mutes WHERE user_id = ? AND muted_id = ?').run(me, u.id);
    else return bad(res, 404, 'Not found.');
    cache.delete(me); cache.delete(u.id);
    res.json({ blocked: blocks(me, u.id), muted: !!MUTE.get(me, u.id) });
  });

  // ---- reports ----
  r.post('/reports', requireUser, (req, res) => {
    const b = req.body || {}, u = byName(b.name), me = req.user.id;
    if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    if (u.id === me) return bad(res, 400, 'That\u2019s you.');
    if (!Object.hasOwn(REASONS, b.reason)) return bad(res, 400, 'Pick a reason.');
    const note = clean(b.note, 400), t = now();
    const said2 = (said.get(u.id + '>' + me) || []).map(x => ({ where: 'game', text: x.text, at: x.at }))
      .concat(db.prepare('SELECT text, created_at AS at FROM people_messages WHERE from_id = ? AND to_id = ? ORDER BY id DESC LIMIT 20').all(u.id, me).map(x => ({ where: 'message', text: x.text, at: x.at }))).sort((x, y) => x.at - y.at);
    const same = db.prepare('SELECT id FROM people_reports WHERE reporter_id = ? AND reported_id = ? AND reason = ? AND done_at IS NULL AND created_at > ?').get(me, u.id, b.reason, t - DAY);
    if (same){ db.prepare("UPDATE people_reports SET note = CASE WHEN ? = '' THEN note ELSE ? END, context = ? WHERE id = ?").run(note, note, JSON.stringify(said2), same.id); return res.json({ ok: true }); }
    if (db.prepare('SELECT COUNT(*) AS n FROM people_reports WHERE reporter_id = ? AND created_at > ?').get(me, t - DAY).n >= 10) return bad(res, 429, 'That\u2019s a lot of reports for one day. You can still block players.');
    db.prepare('INSERT INTO people_reports (reporter_id, reported_id, reason, note, context, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(me, u.id, b.reason, note, JSON.stringify(said2), t);
    res.status(201).json({ ok: true });
  });
  r.get('/admin/reports', requireAdmin, (req, res) => res.json({ reports: listReports(db), open: db.prepare('SELECT COUNT(*) AS n FROM people_reports WHERE done_at IS NULL').get().n }));
  r.post('/admin/reports/:id', requireAdmin, (req, res) => {
    const c = db.prepare('UPDATE people_reports SET done_at = ? WHERE id = ?').run(req.body && req.body.done === false ? null : now(), Number(req.params.id) || 0).changes;
    c ? res.json({ ok: true }) : bad(res, 404, 'No such report.');
  });

  // ---- a link that makes friends ----
  const looks = createLimiter({ max: 60, now }), joins = createLimiter({ max: 30, windowMs: HOUR, now });
  const newCode = () => Array.from(crypto.randomBytes(10), b => LETTERS[b % LETTERS.length]).join('');
  const inviteOf = id => db.prepare('SELECT code, used FROM people_invites WHERE user_id = ?').get(id);
  function setInvite(id){ db.prepare('INSERT INTO people_invites (user_id, code, created_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET code = excluded.code, used = 0, created_at = excluded.created_at').run(id, newCode(), now()); return inviteOf(id); }
  r.get('/me/invite', requireUser, (req, res) => res.json(inviteOf(req.user.id) || setInvite(req.user.id)));
  r.post('/me/invite/reset', requireUser, (req, res) => res.json(setInvite(req.user.id)));
  const GONE = 'This link no longer works. Ask your friend for a new one.';
  const inviter = code => typeof code === 'string' && /^[a-z2-9]{10}$/.test(code) ? db.prepare("SELECT u.* FROM people_invites i JOIN users u ON u.id = i.user_id WHERE i.code = ? AND u.pass_hash != '!'").get(code) : null;
  r.get('/invites/:code', (req, res) => {
    if (!looks.hit(ipKey(req.ip))) return bad(res, 429, 'Slow down a little and try again in a minute.');
    const u = inviter(req.params.code), me = req.user; if (!u || (me && apart(me.id, u.id))) return bad(res, 404, GONE);
    res.json(Object.assign(face(u), { elo_turns: Math.round(u.elo_turns), elo_realtime: Math.round(u.elo_realtime), mine: !!me && me.id === u.id, friends: !!me && friends(me.id, u.id) }));
  });
  r.post('/invites/:code', requireUser, (req, res) => {
    if (!joins.hit(req.user.id)) return bad(res, 429, 'That\u2019s a lot of links. Try again in an hour.');
    const u = inviter(req.params.code), me = req.user.id; if (!u || apart(me, u.id)) return bad(res, 404, GONE);
    if (u.id === me) return bad(res, 400, 'This is your own link. Send it to a friend.');
    if (friends(me, u.id)) return res.json({ status: 'friends', username: u.username });
    if (friendIds(me).length >= MAX_FRIENDS || friendIds(u.id).length >= MAX_FRIENDS) return bad(res, 400, 'One of you has as many friends as fit.');
    tx(db, () => { // whoever sent the link said yes by sending it, and using it is the other yes
      db.prepare('DELETE FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').run(me, u.id, u.id, me);
      db.prepare('INSERT INTO friends (requester_id, addressee_id, created_at, accepted_at, told) VALUES (?, ?, ?, ?, 0)').run(u.id, me, now(), now());
      db.prepare('UPDATE people_invites SET used = used + 1 WHERE user_id = ?').run(u.id);
    });
    cache.delete(me); cache.delete(u.id);
    res.status(201).json({ status: 'friends', username: u.username });
  });

  // ---- friends: what they did, whom to add, and a table of your own ----
  r.get('/friends/more', requireUser, (req, res) => res.json({ activity: activity(req.user), suggestions: suggestions(req.user) }));
  r.get('/friends/board', requireUser, (req, res) => {
    const mode = ['realtime', 'chess'].includes(req.query.mode) ? req.query.mode : 'turns', me = req.user, L = require('./ladder.js'), S = L.seasonAt(now());
    const rows = [me.id, ...friendIds(me.id)].map(id => db.prepare(mode === 'chess'
      ? 'SELECT u.id, u.username, u.country, u.avatar, u.is_bot, ROUND(COALESCE(c.elo, 1200)) AS elo, COALESCE(c.games, 0) AS games FROM users u LEFT JOIN chess_ratings c ON c.user_id = u.id WHERE u.id = ?'
      : `SELECT id, username, country, avatar, is_bot, ROUND(elo_${mode}) AS elo, games_${mode} AS games FROM users WHERE id = ?`).get(id)).filter(u => u && !isSim(u));
    const step = mode === 'chess' ? null : db.prepare('SELECT lp FROM ladder WHERE user_id = ? AND mode = ? AND season = ?');
    res.json({ mode, rows: rows.sort((a, b) => (b.games > 0) - (a.games > 0) || b.elo - a.elo || a.username.localeCompare(b.username)).map(u => { const l = step && step.get(u.id, mode, S.n);
      return Object.assign(face(u), { elo: u.elo, games: u.games, me: u.id === me.id, rank: l ? L.rankOf(l.lp) : null }); }) });
  });

  // ---- messages ----
  r.get('/messages/:name', requireUser, other, (req, res) => {
    const me = req.user, u = req.other;
    if (!friends(me.id, u.id)) return bad(res, 403, 'You can write to friends only.');
    const after = Math.max(0, Number(req.query.after) || 0), rows = CONV.all({ a: me.id, b: u.id, after }).reverse();
    res.set('Cache-Control', 'no-store').json({ with: face(u), status: statusFor(me, u), muted: mutes(me.id, u.id), problem: messageProblem(me, u),
      messages: rows.map(m => ({ id: m.id, mine: m.from_id === me.id, text: m.text, at: m.created_at })) });
  });
  r.post('/messages/:name', requireUser, other, (req, res) => {
    const me = req.user, u = req.other, text = clean((req.body || {}).text, MAX_TEXT), p = messageProblem(me, u);
    if (p) return bad(res, 403, p);
    if (!text) return bad(res, 400, 'Write something first.');
    if (String(req.body.text).trim().length > MAX_TEXT) return bad(res, 400, `Messages can be ${MAX_TEXT} characters long.`);
    if (!perMinute.hit(me.id) || !perHour.hit(me.id)) return bad(res, 429, 'That\u2019s a lot of messages. Wait a minute and try again.');
    const t = now(), id = Number(db.prepare('INSERT INTO people_messages (from_id, to_id, text, created_at) VALUES (?, ?, ?, ?)').run(me.id, u.id, text, t).lastInsertRowid);
    if (id % 20 === 0) prune(me.id, u.id);
    res.status(201).json({ id, mine: true, text, at: t });
  });
  r.post('/messages/:name/read', requireUser, other, (req, res) => {
    db.prepare('UPDATE people_messages SET read_at = ? WHERE from_id = ? AND to_id = ? AND read_at IS NULL AND id <= ?').run(now(), req.other.id, req.user.id, Number((req.body || {}).upto) || 0);
    res.json({ ok: true });
  });
  r.delete('/messages/:name/:id', requireUser, other, (req, res) => {
    const c = db.prepare('DELETE FROM people_messages WHERE id = ? AND from_id = ? AND to_id = ?').run(Number(req.params.id) || 0, req.user.id, req.other.id).changes;
    c ? res.json({ ok: true }) : bad(res, 404, 'That message is already gone.');
  });

  // ---- a player's profile ----
  r.get('/users/:name/with-me', requireUser, (req, res) => {
    const u = byName(req.params.name), me = req.user; if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    if (u.id === me.id) return res.json({ self: true });
    const row = db.prepare('SELECT requester_id, accepted_at FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').get(me.id, u.id, u.id, me.id);
    const s = { w: 0, l: 0, d: 0 };
    for (const t of ['games', 'chess_games']) for (const g of db.prepare(`SELECT white_id, winner, COUNT(*) AS n FROM ${t} WHERE (white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?) GROUP BY white_id, winner`).all(me.id, u.id, u.id, me.id))
      s[g.winner === 'draw' ? 'd' : (g.winner === 'w') === (g.white_id === me.id) ? 'w' : 'l'] += g.n;
    const mine = new Set(friendIds(me.id)), common = (showsFriends(me, u) ? friendIds(u.id) : []).filter(id => mine.has(id)).slice(0, 50).map(id => USER.get(id).username);
    res.set('Cache-Control', 'no-store').json({ friend: !row ? 'none' : row.accepted_at ? 'friends' : row.requester_id === me.id ? 'sent' : 'received', since: row && row.accepted_at || undefined,
      blocked: blocks(me.id, u.id), muted: !!MUTE.get(me.id, u.id), canChallenge: !challengeProblem(me, u), canAdd: !requestProblem(me, u), canWrite: !messageProblem(me, u),
      status: statusFor(me, u), score: s.w + s.l + s.d ? s : null, common });
  });
  // what they have earned: titles, this season's ladder, the friends they play with. All of it is public already.
  r.get('/users/:name/card', (req, res) => {
    const u = byName(req.params.name); if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    const L = require('./ladder.js'), T = require('./tiers.js'), AV = require('../site/avatars.js'), won = T.titlesOf(db, u), ladder = {};
    if (!isSim(u)) for (const m of L.MODES){ const s = L.standing(db, u.id, m, now()); if (s.games) ladder[m] = { label: s.rank.label, color: s.rank.color, glyph: s.rank.glyph, place: s.place, wins: s.wins, games: s.games }; }
    const ids = showsFriends(req.user, u) ? friendIds(u.id) : [], pics = ids.slice(0, 18).map(id => face(USER.get(id)));
    const boss = db.prepare('SELECT COUNT(*) AS weeks FROM boss_fighters WHERE user_id = ?').get(u.id).weeks;
    const daily = db.prepare("SELECT COUNT(*) AS n FROM daily_results WHERE user_id = ? AND status = 'solved'").get(u.id).n;
    res.json({ titles: AV.TITLES.filter(t => won[t.id] && won[t.id].won).map(t => ({ name: t.name, how: t.how || t.text || '' })), ladder, friends: pics, friendCount: ids.length, boss, daily });
  });

  // ---- hooks for the other parts of the server ----
  const safe = (f, or) => (...a) => { try { return f(...a); } catch (e) { console.error('people', e); return or; } }; // a fault here must never stop a game
  const declined = (by, from) => db.prepare('INSERT INTO people_declines (user_id, from_id, at) VALUES (?, ?, ?) ON CONFLICT(user_id, from_id) DO UPDATE SET at = excluded.at').run(by, from, now());
  return { router: r, showsFriends, declined, touch: safe(touch), brief: safe(brief, undefined), statusFor, playing, challengeProblem, requestProblem, messageProblem, unread, settingsOf, friends,
    apart: safe(apart, false), hushed: safe(mutes, false), heard: safe(heard), blocks };
}
// the newest reports, open ones first (also node tools/admin.js reports)
function listReports(db, limit = 100){
  return db.prepare(`SELECT r.id, r.reason, r.note, r.context, r.created_at, r.done_at, a.username AS by, b.username AS about,
      (SELECT COUNT(DISTINCT reporter_id) FROM people_reports x WHERE x.reported_id = r.reported_id) AS people
    FROM people_reports r LEFT JOIN users a ON a.id = r.reporter_id LEFT JOIN users b ON b.id = r.reported_id
    ORDER BY r.done_at IS NOT NULL, r.created_at DESC LIMIT ?`).all(limit).map(x => { let c = []; try { c = JSON.parse(x.context); } catch (e) {} return Object.assign(x, { context: c, reason: REASONS[x.reason] || x.reason }); });
}
module.exports = { createPeople, listReports, clean, DEFAULTS, REASONS, HERE_MS, MAX_TEXT, KEEP };
