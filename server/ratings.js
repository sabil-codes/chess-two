// Elo for each mode, and the record of every finished ranked game.
'use strict';
const express = require('express');
const { tx } = require('./db.js');
const community = require('./community.js');
const { earnsPoints } = require('./fairplay.js');

const START = 1200;
const kFactor = games => games < 30 ? 32 : 16;
const expected = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));

// new ratings after one game; score is white's result: 1 win, 0.5 draw, 0 loss
function eloUpdate(white, black, score, whiteGames, blackGames){
  const ew = expected(white, black);
  return {
    white: white + kFactor(whiteGames) * (score - ew),
    black: black + kFactor(blackGames) * ((1 - score) - (1 - ew)),
  };
}

// Called by the live server when a game ends: saves the game and, for a rated game, both players' new ratings, in one
// transaction. A game is rated when rec.rated is true.
function recordGame(db, rec){
  const col = rec.mode === 'turns' ? 'turns' : 'realtime';
  return tx(db, () => {
    const get = id => db.prepare(`SELECT elo_${col} AS elo, games_${col} AS games FROM users WHERE id = ?`).get(id);
    const w = get(rec.white.id), b = get(rec.black.id);
    const rated = rec.rated !== false;
    const score = rec.winner === 'w' ? 1 : rec.winner === 'b' ? 0 : 0.5;
    const next = rated ? eloUpdate(w.elo, b.elo, score, w.games, b.games) : { white: w.elo, black: b.elo };
    if (rated){
      const upd = db.prepare(`UPDATE users SET elo_${col} = ?, games_${col} = games_${col} + 1 WHERE id = ?`);
      upd.run(next.white, rec.white.id); upd.run(next.black, rec.black.id);
    }
    // points: +25 winner, +12 draw, +8 loser
    if (earnsPoints(db, rec)){
      const whitePts = rec.winner === 'w' ? 25 : rec.winner === 'b' ? 8 : 12;
      const blackPts = rec.winner === 'b' ? 25 : rec.winner === 'w' ? 8 : 12;
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(whitePts, rec.white.id);
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(blackPts, rec.black.id);
    }
    db.prepare(`INSERT INTO games (id, mode, white_id, black_id, winner, reason, rules_version, params, seed, countdown, ticks,
      moves, move_count, white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at, rated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      rec.id, rec.mode, rec.white.id, rec.black.id, rec.winner, rec.reason, rec.rulesVersion, JSON.stringify(rec.params),
      rec.seed, rec.countdown, rec.ticks, JSON.stringify(rec.moves),
      rec.moves.filter(m => m.r.k !== 'resign').length, w.elo, b.elo, next.white, next.black, rec.startedAt, rec.endedAt, rated ? 1 : 0);
    return Object.assign({ rated }, next);
  });
}

// Rebuilds every rating from the saved games, in the order they ended (node tools/admin.js recompute-ratings).
function recomputeRatings(db){
  return tx(db, () => {
    db.prepare('UPDATE users SET elo_turns = ?, elo_realtime = ?, games_turns = 0, games_realtime = 0').run(START, START);
    const games = db.prepare('SELECT id, mode, white_id, black_id, winner, rated FROM games ORDER BY ended_at, started_at').all();
    let n = 0;
    for (const g of games){
      const col = g.mode === 'turns' ? 'turns' : 'realtime';
      const get = id => db.prepare(`SELECT elo_${col} AS elo, games_${col} AS games FROM users WHERE id = ?`).get(id);
      const w = get(g.white_id), b = get(g.black_id);
      let next = { white: w.elo, black: b.elo };
      if (g.rated){
        next = eloUpdate(w.elo, b.elo, g.winner === 'w' ? 1 : g.winner === 'b' ? 0 : 0.5, w.games, b.games);
        const upd = db.prepare(`UPDATE users SET elo_${col} = ?, games_${col} = games_${col} + 1 WHERE id = ?`);
        upd.run(next.white, g.white_id); upd.run(next.black, g.black_id); n++;
      }
      db.prepare('UPDATE games SET white_elo_before = ?, black_elo_before = ?, white_elo_after = ?, black_elo_after = ? WHERE id = ?')
        .run(w.elo, b.elo, next.white, next.black, g.id);
    }
    return { games: games.length, rated: n };
  });
}

const gameRow = g => ({
  id: g.id, mode: g.mode, winner: g.winner, reason: g.reason, rules_version: g.rules_version, move_count: g.move_count,
  white: { username: g.white_name, elo_before: Math.round(g.white_elo_before), elo_after: Math.round(g.white_elo_after) },
  black: { username: g.black_name, elo_before: Math.round(g.black_elo_before), elo_after: Math.round(g.black_elo_after) },
  started_at: g.started_at, ended_at: g.ended_at, reviewable: g.moves !== null && g.moves !== undefined, rated: !!g.rated,
});
const GAME_SELECT = `SELECT g.*, w.username AS white_name, b.username AS black_name FROM games g
  JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id`;

// people(): server/people.js, for whose friends may be seen
function statsRouter(db, people = () => null){
  const r = express.Router();
  const mode = q => q === 'realtime' ? 'realtime' : 'turns';
  // everyone with games in this mode: accounts in the database, and the rest of the player community
  r.get('/leaderboard', (req, res) => {
    const m = mode(req.query.mode), col = 'elo_' + m;
    const rows = db.prepare(`SELECT username, country, avatar, equipped_kit, points, ROUND(elo_${m}) AS elo, games_${m} AS games FROM users
      WHERE games_${m} > 0 ORDER BY elo_${m} DESC, username LIMIT 100`).all();
    const have = new Set(rows.map(r => r.username.toLowerCase()));
    const top = community.pool().filter(p => p['games_' + m] > 0).sort((a, b) => b[col] - a[col]).slice(0, 100);
    const taken = new Set(db.prepare(`SELECT username FROM users WHERE username IN (${top.map(() => '?').join(',')})`)
      .all(...top.map(p => p.username)).map(r => r.username.toLowerCase()));
    for (const p of top){
      const k = p.username.toLowerCase();
      if (have.has(k) || taken.has(k)) continue; // once a row exists, the database row above is the truth
      rows.push({ username: p.username, country: p.country, avatar: p.avatar, equipped_kit: p.kit, points: p.points, elo: p[col], games: p['games_' + m] });
    }
    rows.sort((a, b) => b.elo - a.elo || a.username.localeCompare(b.username));
    res.json(rows.slice(0, 100));
  });
  r.get('/users/:name', (req, res) => {
    const u = community.lookupUser(db, req.params.name);
    if (!u) return res.status(404).json({ error: 'No such player.' });
    // the newest 50 on each side come straight from the indexes, however many games the player has
    const side = c => `SELECT id FROM (SELECT id FROM games WHERE ${c}_id = ? ORDER BY ended_at DESC LIMIT 50)`;
    const games = db.prepare(`${GAME_SELECT} WHERE g.id IN (${side('white')} UNION ${side('black')}) ORDER BY g.ended_at DESC LIMIT 50`).all(u.id, u.id);
    const me = req.user;
    let friend = 'none';
    if (me && me.id === u.id) friend = 'self';
    else if (me){
      const f = db.prepare(`SELECT requester_id, accepted_at FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`).get(me.id, u.id, u.id, me.id);
      if (f) friend = f.accepted_at ? 'friends' : f.requester_id === me.id ? 'sent' : 'received';
    }
    const P = people(), friends = P && !P.showsFriends(me, u) ? [] : db.prepare(`SELECT u.username FROM friends f JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
      WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.accepted_at IS NOT NULL ORDER BY u.username COLLATE NOCASE`).all(u.id, u.id, u.id).map(r => r.username);
    res.json({
      username: u.username, country: u.country, avatar: u.avatar, equipped_kit: u.equipped_kit, points: u.points,
      joined: u.created_at, friend, friends,
      turns: { elo: Math.round(u.elo_turns), games: u.games_turns },
      realtime: { elo: Math.round(u.elo_realtime), games: u.games_realtime },
      // a pool player's history: their games here, then their earlier ones from the pool
      games: u.is_bot && community.find(u.username)
        ? games.map(gameRow).concat(community.pastGames(community.find(u.username), Math.min(Date.now(), ...games.map(g => g.started_at)), 20))
          .sort((a, b) => b.ended_at - a.ended_at).slice(0, 20)
        : games.map(gameRow),
    });
  });
  r.get('/games/:id', (req, res) => {
    const g = db.prepare(`${GAME_SELECT} WHERE g.id = ?`).get(req.params.id);
    if (!g) return res.status(404).json({ error: 'No such game.' });
    const out = gameRow(g);
    if (out.reviewable) Object.assign(out, { // real-time games from before Dec 22 kept no launches
      params: JSON.parse(g.params), seed: g.seed, countdown: g.countdown, ticks: g.ticks, moves: JSON.parse(g.moves) });
    res.json(out);
  });
  return r;
}

module.exports = { eloUpdate, recordGame, recomputeRatings, statsRouter, expected, kFactor, START };
