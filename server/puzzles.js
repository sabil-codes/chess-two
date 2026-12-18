// Continuous puzzle catalog and server-verified solution endpoints.
'use strict';
const express = require('express');
const E = require('../engine/engine.js');
const { PUZZLES, getPuzzle, evaluatePuzzleLaunch } = require('../engine/puzzles.js');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');

const publicPuzzle = p => ({
  id: p.id,
  title: p.title,
  difficulty: p.difficulty,
  points: p.points,
  prompt: p.prompt,
  hint: p.hint || '',
  params: p.params,
  turn: p.turn || 'w',
  pieces: p.pieces,
});

function puzzlesRouter(db){
  const r = express.Router();

  r.get('/puzzles', (req, res) => {
    const solved = req.user
      ? db.prepare('SELECT puzzle_id, solved_at, points_awarded FROM puzzle_solves WHERE user_id = ? ORDER BY solved_at').all(req.user.id)
      : [];
    res.json({
      puzzles: PUZZLES.map(publicPuzzle),
      solved: solved.map(s => s.puzzle_id),
      solves: solved,
      points: req.user ? req.user.points : 0,
    });
  });

  r.post('/puzzles/:id/solve', requireUser, (req, res) => {
    const puzzle = getPuzzle(req.params.id);
    if (!puzzle) return res.status(404).json({ error: 'No such puzzle.' });
    const body = req.body || {};
    const i = body.i;
    const x = Number(body.x), y = Number(body.y), b = Number(body.b) || 1;
    if (!Number.isInteger(i) || !Number.isFinite(x) || !Number.isFinite(y)){
      return res.status(400).json({ error: 'Provide a valid piece index and target coordinates.' });
    }
    const result = evaluatePuzzleLaunch(E, puzzle, { k: 'l', i, x, y, b });
    if (!result.solved){
      return res.json({
        solved: false,
        alreadySolved: false,
        awarded: 0,
        points: req.user.points,
        captures: result.captures,
        reason: result.reason,
        error: result.launchError,
      });
    }
    const out = tx(db, () => {
      const info = db.prepare(
        'INSERT OR IGNORE INTO puzzle_solves (user_id, puzzle_id, solved_at, points_awarded) VALUES (?, ?, ?, ?)'
      ).run(req.user.id, puzzle.id, Date.now(), puzzle.points);
      const awarded = info.changes > 0 ? puzzle.points : 0;
      if (awarded > 0){
        db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(awarded, req.user.id);
      }
      const user = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user.id);
      return { awarded, points: user.points };
    });
    res.json({
      solved: true,
      alreadySolved: out.awarded === 0,
      awarded: out.awarded,
      points: out.points,
      captures: result.captures,
      reason: result.reason,
    });
  });

  return r;
}

module.exports = { puzzlesRouter, publicPuzzle };
