// Elo for each mode, and the record of every finished ranked game.
'use strict';
const express = require('express');
const { tx } = require('./db.js');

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

// Called by the live server when a ranked game ends: saves the game and both players' new ratings in one transaction.
function recordGame(db, rec){
  const col = rec.mode === 'turns' ? 'turns' : 'realtime';
  return tx(db, () => {
    const get = id => db.prepare(`SELECT elo_${col} AS elo, games_${col} AS games FROM users WHERE id = ?`).get(id);
    const w = get(rec.white.id), b = get(rec.black.id);
    const score = rec.winner === 'w' ? 1 : rec.winner === 'b' ? 0 : 0.5;
    const next = eloUpdate(w.elo, b.elo, score, w.games, b.games);
    const upd = db.prepare(`UPDATE users SET elo_${col} = ?, games_${col} = games_${col} + 1 WHERE id = ?`);
    upd.run(next.white, rec.white.id); upd.run(next.black, rec.black.id);
    db.prepare(`INSERT INTO games (id, mode, white_id, black_id, winner, reason, rules_version, params, seed, countdown, ticks,
      moves, move_count, white_elo_before, black_elo_before, white_elo_after, black_elo_after, started_at, ended_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      rec.id, rec.mode, rec.white.id, rec.black.id, rec.winner, rec.reason, rec.rulesVersion, JSON.stringify(rec.params),
      rec.seed, rec.countdown, rec.ticks, rec.mode === 'turns' ? JSON.stringify(rec.moves) : null,
      rec.moves.filter(m => m.r.k !== 'resign').length, w.elo, b.elo, next.white, next.black, rec.startedAt, rec.endedAt);
    return next;
  });
}

const gameRow = g => ({
  id: g.id, mode: g.mode, winner: g.winner, reason: g.reason, rules_version: g.rules_version, move_count: g.move_count,
  white: { username: g.white_name, elo_before: Math.round(g.white_elo_before), elo_after: Math.round(g.white_elo_after) },
  black: { username: g.black_name, elo_before: Math.round(g.black_elo_before), elo_after: Math.round(g.black_elo_after) },
  started_at: g.started_at, ended_at: g.ended_at, reviewable: g.mode === 'turns',
});
const GAME_SELECT = `SELECT g.*, w.username AS white_name, b.username AS black_name FROM games g
  JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id`;

function statsRouter(db){
  const r = express.Router();
  const mode = q => q === 'realtime' ? 'realtime' : 'turns';
  r.get('/leaderboard', (req, res) => {
    const m = mode(req.query.mode);
    res.json(db.prepare(`SELECT username, ROUND(elo_${m}) AS elo, games_${m} AS games FROM users
      WHERE games_${m} > 0 ORDER BY elo_${m} DESC, username LIMIT 100`).all());
  });
  r.get('/users/:name', (req, res) => {
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.name);
    if (!u) return res.status(404).json({ error: 'No such player.' });
    const games = db.prepare(`${GAME_SELECT} WHERE g.white_id = ? OR g.black_id = ? ORDER BY g.ended_at DESC LIMIT 50`).all(u.id, u.id);
    res.json({
      username: u.username, joined: u.created_at,
      turns: { elo: Math.round(u.elo_turns), games: u.games_turns },
      realtime: { elo: Math.round(u.elo_realtime), games: u.games_realtime },
      games: games.map(gameRow),
    });
  });
  r.get('/games/:id', (req, res) => {
    const g = db.prepare(`${GAME_SELECT} WHERE g.id = ?`).get(req.params.id);
    if (!g) return res.status(404).json({ error: 'No such game.' });
    const out = gameRow(g);
    if (g.mode === 'turns') Object.assign(out, { params: JSON.parse(g.params), seed: g.seed, countdown: g.countdown, ticks: g.ticks, moves: JSON.parse(g.moves) });
    res.json(out);
  });
  return r;
}

module.exports = { eloUpdate, recordGame, statsRouter, expected, kFactor, START };
