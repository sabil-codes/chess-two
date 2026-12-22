// Friends and challenges.
//
// Friends: a request from one player to another, accepted by the other. Either side can remove it.
// Challenges: one player invites another to a game (mode, rated or not). They live in memory for 10 minutes; once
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
const MAX_OPEN = 5; // challenges one player can have waiting at once

function createChallenges(now = Date.now){
  const all = new Map(); // id -> challenge
  const listeners = new Set();
  const view = c => ({ id: c.id, mode: c.mode, tc: c.tc, rated: c.rated, status: c.status, created_at: c.created,
    from: { username: c.from.username, country: c.from.country || 'US', avatar: c.from.avatar || '' },
    to: { username: c.to.username, country: c.to.country || 'US', avatar: c.to.avatar || '' } });
  function sweep(){
    for (const [id, c] of all){
      const old = now() - c.created > TTL;
      if ((c.status === 'pending' && old) || (c.status !== 'pending' && c.status !== 'accepted' && now() - c.changed > 60000) || (c.status === 'accepted' && now() - c.changed > TTL)){
        if (c.status === 'pending' || c.status === 'accepted') set(c, 'expired'); // the live server lets go of its room too
        all.delete(id);
      }
    }
  }
  function set(c, status){ c.status = status; c.changed = now(); for (const fn of listeners) fn(c); }
  return {
    view,
    get: id => { sweep(); return all.get(id) || null; },
    forUser(uid){
      sweep();
      const list = [...all.values()];
      return {
        incoming: list.filter(c => c.to.id === uid && c.status === 'pending').map(view),
        outgoing: list.filter(c => c.from.id === uid && (c.status === 'pending' || c.status === 'accepted')).map(view),
      };
    },
    create(from, to, mode, rated, tc){
      sweep();
      const open = [...all.values()].filter(c => c.from.id === from.id && c.status === 'pending');
      if (open.length >= MAX_OPEN) return { error: 'You already have ' + MAX_OPEN + ' challenges waiting. Cancel one first.' };
      const dup = open.find(c => c.to.id === to.id);
      if (dup) set(dup, 'cancelled'); // a new challenge to the same player replaces the old one
      const c = { id: crypto.randomUUID(),
        from: { id: from.id, username: from.username, country: from.country || 'US', avatar: from.avatar || '' },
        to: { id: to.id, username: to.username, country: to.country || 'US', avatar: to.avatar || '' },
        mode, tc: tc || undefined, rated: !!rated, status: 'pending', created: now(), changed: now() };
      all.set(c.id, c);
      for (const fn of listeners) fn(c);
      return { challenge: c };
    },
    set,
    onChange: fn => listeners.add(fn),
  };
}

function socialRouter(db, challenges){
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
    res.json(rows);
  });

  // ---- friends ----
  r.get('/friends', requireUser, (req, res) => {
    const me = req.user.id;
    // community players answer friend requests after a little while
    db.prepare(`UPDATE friends SET accepted_at = ? WHERE requester_id = ? AND accepted_at IS NULL AND created_at < ?
      AND addressee_id IN (SELECT id FROM users WHERE is_bot = 1)`).run(Date.now(), me, Date.now() - 45000);
    const rows = db.prepare(`SELECT f.requester_id, f.accepted_at, u.username, ROUND(u.elo_turns) AS elo_turns, ROUND(u.elo_realtime) AS elo_realtime, u.country, u.avatar
      FROM friends f JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
      WHERE f.requester_id = ? OR f.addressee_id = ? ORDER BY u.username COLLATE NOCASE`).all(me, me, me);
    const pick = x => ({ username: x.username, elo_turns: x.elo_turns, elo_realtime: x.elo_realtime, country: x.country || 'US', avatar: x.avatar || '' });
    res.json({
      friends: rows.filter(x => x.accepted_at).map(pick),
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
      if (!theirs.accepted_at) db.prepare('UPDATE friends SET accepted_at = ? WHERE requester_id = ? AND addressee_id = ?').run(Date.now(), u.id, req.user.id);
      return res.json({ status: 'friends' });
    }
    const mine = db.prepare('SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ?').get(req.user.id, u.id);
    if (mine) return res.json({ status: mine.accepted_at ? 'friends' : 'sent' });
    const pending = db.prepare('SELECT COUNT(*) AS n FROM friends WHERE requester_id = ? AND accepted_at IS NULL').get(req.user.id).n;
    if (pending >= 50) return bad(res, 429, 'You have 50 friend requests waiting. Wait for some answers first.');
    db.prepare('INSERT INTO friends (requester_id, addressee_id, created_at) VALUES (?, ?, ?)').run(req.user.id, u.id, Date.now());
    res.status(201).json({ status: 'sent' });
  });
  // remove a friend, decline their request, or cancel yours
  r.delete('/friends/:name', requireUser, (req, res) => {
    const u = byName(req.params.name);
    if (!u) return bad(res, 404, 'No such player.');
    db.prepare('DELETE FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').run(req.user.id, u.id, u.id, req.user.id);
    res.json({ status: 'none' });
  });

  // ---- challenges ----
  r.get('/challenges', requireUser, (req, res) => res.json(challenges.forUser(req.user.id)));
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
    if (out.error) return bad(res, 429, out.error);
    res.status(201).json(challenges.view(out.challenge));
  });
  r.post('/challenges/:id/:action', requireUser, (req, res) => {
    const c = challenges.get(req.params.id), act = req.params.action;
    if (!c || (c.from.id !== req.user.id && c.to.id !== req.user.id)) return bad(res, 404, 'That challenge has expired.');
    if (act === 'accept' || act === 'decline'){
      if (c.to.id !== req.user.id) return bad(res, 403, 'Only the player you challenged can answer.');
      if (c.status !== 'pending') return bad(res, 409, 'That challenge is no longer open.');
      challenges.set(c, act === 'accept' ? 'accepted' : 'declined');
    } else if (act === 'cancel'){
      if (c.status !== 'pending' && c.status !== 'accepted') return bad(res, 409, 'That challenge is no longer open.');
      challenges.set(c, 'cancelled');
    } else return bad(res, 404, 'Not found.');
    res.json(challenges.view(c));
  });
  return r;
}

module.exports = { createChallenges, socialRouter, CLOCKS };
