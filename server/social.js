// Friends and challenges.
//
// Friends: a request from one player to another, accepted by the other. Either side can remove it.
// Challenges: one player invites another to a game (mode, rated or not). They live in memory for 10 minutes (20 more when
// the other player answers "after this game"), and what became of one is kept a minute for whoever sent it; once
// accepted, both players open the game page with ?challenge=<id> and the live server starts the game when both are
// there (see live.js, {t:'join'}).
'use strict';
const { createLimiter } = require('./limits.js');
const crypto = require('node:crypto');
const express = require('express');
const { requireUser } = require('./auth.js');
const community = require('./community.js');
const { tcOf } = require('./chess.js');

const MODES = ['turns', 'realtime', 'chess']; // 'chess' is regular chess (server/chess.js), with a time control c.tc
// clocks for unrated turn-based challenges: minutes and seconds a launch (the engine's own clock settings)
const CLOCKS = { '1+1': [1, 1], '3+2': [3, 2], '10+5': [10, 5], '30+30': [30, 30] };
const TTL = 10 * 60 * 1000;
const LATER = 20 * 60 * 1000; // an answer of "after this game" keeps a challenge open this long, once
const ENDED = 60000;          // how long a finished challenge is still told to its sender
const MAX_OPEN = 5; // challenges one player can have waiting at once

// opts: elo(user, mode) -> their rating there, busy(user id) -> true while they are in an online game, problem(from, to) -> why
// one can't challenge the other (server/people.js), or null. All optional.
function createChallenges(now = Date.now, opts = {}){
  const all = new Map(); // id -> challenge
  const listeners = new Set();
  const busy = id => { try { return !!(opts.busy && opts.busy(id)); } catch (e) { return false; } };
  const elo = (u, mode) => { try { return opts.elo ? Math.round(opts.elo(u, mode)) : undefined; } catch (e) { return undefined; } };
  const face = u => ({ username: u.username, country: u.country || 'US', avatar: u.avatar || '', elo: u.elo });
  // seen: the other player's screen has shown it. later: they are in a game and will answer after it. busy: they are in one now.
  const view = c => ({ id: c.id, mode: c.mode, tc: c.tc, rated: c.rated, status: c.status, created_at: c.created, expires_at: c.expires, now: now(),
    seen: !!c.seen, later: !!c.later, agreed: !!c.agreed, busy: c.status === 'pending' ? busy(c.to.id) : undefined, from: face(c.from), to: face(c.to) });
  function sweep(){
    for (const [id, c] of all){
      const open = c.status === 'pending' || c.status === 'accepted';
      if (open && now() > c.expires) set(c, 'expired'); // the live server lets go of its room too, and the sender hears about it
      else if (!open && now() - c.changed > ENDED) all.delete(id);
    }
  }
  const tell = c => { for (const fn of listeners) fn(c); };
  // by: the id of the player who did it, so that nobody is told their own news
  function set(c, status, by){ c.status = status; c.changed = now(); c.by = by; if (status === 'accepted'){ c.agreed = true; c.expires = now() + TTL; look(c); } tell(c); }
  // looks again the moment it runs out, so that both players hear about it then and not at the next visit
  function look(c){ clearTimeout(c.timer); c.timer = setTimeout(sweep, Math.max(0, c.expires - now()) + 50); c.timer.unref?.(); }
  return {
    view,
    // what is open between two players, whoever sent it
    between: (a, b) => { sweep(); return [...all.values()].filter(c => (c.status === 'pending' || c.status === 'accepted') && ((c.from.id === a && c.to.id === b) || (c.from.id === b && c.to.id === a))); },
    get: id => { sweep(); const c = all.get(id); return c && c.status !== 'expired' ? c : null; },
    forUser(uid){
      sweep();
      const list = [...all.values()];
      return {
        incoming: list.filter(c => c.to.id === uid && c.status === 'pending').map(view),
        outgoing: list.filter(c => c.from.id === uid && (c.status === 'pending' || c.status === 'accepted')).map(view),
        // yours that ended without a game in the last minute, by the other player's hand or the clock's
        answered: list.filter(c => c.from.id === uid && c.by !== uid && ['declined', 'cancelled', 'expired'].includes(c.status)).map(view),
        now: now(), busy: busy(uid), // the server's clock for the time left, and whether you are in an online game yourself, in any tab
      };
    },
    create(from, to, mode, rated, tc){
      sweep();
      const no = opts.problem && opts.problem(from, to); if (no) return { code: 403, error: no };
      const open = [...all.values()].filter(c => c.from.id === from.id && c.status === 'pending');
      if (open.length >= MAX_OPEN) return { error: 'You already have ' + MAX_OPEN + ' challenges waiting. Cancel one first.' };
      const dup = open.find(c => c.to.id === to.id);
      if (dup) set(dup, 'cancelled', from.id); // a new challenge to the same player replaces the old one
      const c = { id: crypto.randomUUID(),
        from: { id: from.id, username: from.username, country: from.country || 'US', avatar: from.avatar || '', elo: elo(from, mode) },
        to: { id: to.id, username: to.username, country: to.country || 'US', avatar: to.avatar || '', elo: elo(to, mode) },
        mode, tc: tc || undefined, rated: !!rated, status: 'pending', created: now(), changed: now(), expires: now() + TTL };
      all.set(c.id, c); look(c);
      for (const fn of listeners) fn(c);
      return { challenge: c };
    },
    set,
    // the other player's screen has shown it
    seen(c){ if (c.seen || c.status !== 'pending') return; c.seen = true; tell(c); },
    // they are in a game and will answer after it
    later(c){ if (c.later || c.status !== 'pending') return; c.later = c.seen = true; c.expires = Math.max(c.expires, now() + LATER); look(c); tell(c); },
    onChange: fn => listeners.add(fn),
  };
}

// people: server/people.js, for who may reach whom and who is here
function socialRouter(db, challenges, people){
  const r = express.Router();
  const byName = name => community.lookupUser(db, name);
  const bad = (res, code, error) => res.status(code).json({ error });
  // each challenge pops up on the other player's screen, so only so many a minute
  const sent = createLimiter({ max: 10 });
  r.post('/challenges', requireUser, (req, res, next) => sent.hit(req.user.id) ? next() : bad(res, 429, 'That’s a lot of challenges. Wait a minute and try again.'));

  // find players by the start of their name
  r.get('/users', (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(q)) return res.json([]);
    const rows = db.prepare(`SELECT username, ROUND(elo_turns) AS elo_turns, ROUND(elo_realtime) AS elo_realtime, country, avatar FROM users
      WHERE username LIKE ? ESCAPE '\\' AND pass_hash != '!' ORDER BY username COLLATE NOCASE LIMIT 10`).all(q.replace(/[_%\\]/g, '\\$&') + '%');
    // the rest of the community matches too
    const have = new Set(rows.map(u => u.username.toLowerCase())), ql = q.toLowerCase();
    for (const p of community.pool()){
      if (rows.length >= 10) break;
      if (!p.username.toLowerCase().startsWith(ql) || have.has(p.username.toLowerCase())) continue;
      if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(p.username)) continue;
      rows.push({ username: p.username, elo_turns: p.elo_turns, elo_realtime: p.elo_realtime, country: p.country, avatar: p.avatar });
    }
    rows.sort((a, b) => a.username.toLowerCase().localeCompare(b.username.toLowerCase()));
    res.json(req.user && people ? rows.filter(u => { const x = db.prepare('SELECT id FROM users WHERE username = ?').get(u.username); return !x || !people.blocks(x.id, req.user.id); }) : rows);
  });

  // ---- friends ----
  r.get('/friends', requireUser, (req, res) => {
    const me = req.user.id;
    // community players answer friend requests after a little while
    db.prepare(`UPDATE friends SET accepted_at = ? WHERE requester_id = ? AND accepted_at IS NULL AND created_at < ?
      AND addressee_id IN (SELECT id FROM users WHERE is_bot = 1)`).run(Date.now(), me, Date.now() - 45000);
    const rows = db.prepare(`SELECT f.requester_id, f.accepted_at, u.id, u.is_bot, u.username, ROUND(u.elo_turns) AS elo_turns, ROUND(u.elo_realtime) AS elo_realtime, u.country, u.avatar
      FROM friends f JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
      WHERE f.requester_id = ? OR f.addressee_id = ? ORDER BY u.username COLLATE NOCASE`).all(me, me, me);
    const pick = x => ({ username: x.username, elo_turns: x.elo_turns, elo_realtime: x.elo_realtime, country: x.country || 'US', avatar: x.avatar || '' });
    // status: see server/people.js statusFor; canWrite: they take messages; unread: messages from them you haven't opened
    const games = people && people.playing(), un = people ? new Map(people.unread(me).map(r => [r.id, r.n])) : null;
    const full = x => people ? Object.assign(pick(x), { status: people.statusFor(req.user, x, games), canWrite: !people.messageProblem(req.user, x), unread: un.get(x.id) || 0, muted: people.hushed(me, x.id) }) : pick(x);
    res.json({
      friends: rows.filter(x => x.accepted_at).map(full),
      incoming: rows.filter(x => !x.accepted_at && x.requester_id !== me).map(pick),
      outgoing: rows.filter(x => !x.accepted_at && x.requester_id === me).map(pick),
    });
  });
  // send a friend request, or accept theirs
  r.post('/friends/:name', requireUser, (req, res) => {
    const u = byName(req.params.name);
    if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    if (u.id === req.user.id) return bad(res, 400, 'That’s you.');
    const theirs = db.prepare('SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ?').get(u.id, req.user.id);
    if (theirs){
      if (!theirs.accepted_at) db.prepare('UPDATE friends SET accepted_at = ?, told = 0 WHERE requester_id = ? AND addressee_id = ?').run(Date.now(), u.id, req.user.id);
      return res.json({ status: 'friends' });
    }
    const mine = db.prepare('SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ?').get(req.user.id, u.id);
    if (mine) return res.json({ status: mine.accepted_at ? 'friends' : 'sent' });
    const no = people && people.requestProblem(req.user, u); if (no) return bad(res, 403, no);
    const pending = db.prepare('SELECT COUNT(*) AS n FROM friends WHERE requester_id = ? AND accepted_at IS NULL').get(req.user.id).n;
    if (pending >= 50) return bad(res, 429, 'You have 50 friend requests waiting. Wait for some answers first.');
    db.prepare('INSERT INTO friends (requester_id, addressee_id, created_at) VALUES (?, ?, ?)').run(req.user.id, u.id, Date.now());
    res.status(201).json({ status: 'sent' });
  });
  // remove a friend, decline their request, or cancel yours
  r.delete('/friends/:name', requireUser, (req, res) => {
    const u = byName(req.params.name);
    if (!u) return bad(res, 404, 'No such player.');
    const asked = db.prepare('SELECT 1 FROM friends WHERE requester_id = ? AND addressee_id = ? AND accepted_at IS NULL').get(u.id, req.user.id);
    if (asked && people) people.declined(req.user.id, u.id); // so they can't ask again and again
    db.prepare('DELETE FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').run(req.user.id, u.id, u.id, req.user.id);
    res.json({ status: 'none' });
  });

  // ---- challenges ----
  // every open page asks this every few seconds, which is also how the site knows who is here; `social` is what else waits on you
  r.get('/challenges', requireUser, (req, res) => { if (people) people.touch(req.user); res.json(Object.assign(challenges.forUser(req.user.id), people ? { social: people.brief(req.user) } : {})); });
  r.post('/challenges', requireUser, (req, res) => {
    const { to, mode, rated, tc } = req.body || {};
    if (!MODES.includes(mode)) return bad(res, 400, 'Pick turn-based, real-time or regular chess.');
    if (mode === 'chess' && !tcOf(tc)) return bad(res, 400, 'Pick a time control.');
    const u = byName(to);
    if (!u || u.pass_hash === '!') return bad(res, 404, 'No such player.');
    if (u.id === req.user.id) return bad(res, 400, 'You can’t challenge yourself.');
    // an unrated turn-based game may have a clock of its own; rated ones always have the official one
    const own = mode === 'turns' && rated === false && tc && tc !== 'official' ? tc : null;
    if (own && !Object.hasOwn(CLOCKS, own)) return bad(res, 400, 'Pick one of the clocks.');
    const out = challenges.create(req.user, u, mode, rated !== false, mode === 'chess' ? tc : own);
    if (out.error) return bad(res, out.code || 429, out.error);
    res.status(201).json(challenges.view(out.challenge));
  });
  r.post('/challenges/:id/:action', requireUser, (req, res) => {
    const c = challenges.get(req.params.id), act = req.params.action;
    if (!c || (c.from.id !== req.user.id && c.to.id !== req.user.id)) return bad(res, 404, 'That challenge has expired.');
    if (act === 'accept' || act === 'decline'){
      if (c.to.id !== req.user.id) return bad(res, 403, 'Only the player you challenged can answer.');
      if (c.status !== 'pending') return bad(res, 409, 'That challenge is no longer open.');
      challenges.set(c, act === 'accept' ? 'accepted' : 'declined', req.user.id);
    } else if (act === 'seen' || act === 'later'){
      if (c.to.id !== req.user.id) return bad(res, 403, 'Only the player you challenged can answer.');
      if (c.status !== 'pending') return bad(res, 409, 'That challenge is no longer open.');
      challenges[act](c);
    } else if (act === 'cancel'){
      if (c.status !== 'pending' && c.status !== 'accepted') return bad(res, 409, 'That challenge is no longer open.');
      challenges.set(c, 'cancelled', req.user.id);
    } else return bad(res, 404, 'Not found.');
    res.json(challenges.view(c));
  });
  return r;
}

module.exports = { createChallenges, socialRouter, CLOCKS };
