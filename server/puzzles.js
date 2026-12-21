// Puzzles: the catalog's positions for the page, and server-side judging of a try.
//
// The solutions and Black's scripted replies stay on the server (server/puzzle-catalog.js). The page sends the
// moves it played; the server plays them through the real engine with the defender (engine/puzzles.js
// evaluateLine) and answers with the result and every move played, so the page can show Black's reply.
//
//   GET  /api/puzzles                -> {tiers, puzzles: [public puzzle], solved: [id], points}
//   POST /api/puzzles/:id/try {moves} -> {status: solved|failed|continue|illegal, reason, steps, awarded, points}
//   POST /api/puzzles/:id/solution    -> {steps, reason, revealed}: the intended line played out, both sides' moves
// A puzzle whose solution you looked at earns no points if you solve it afterwards (puzzle_reveals).
// A solved puzzle earns its points once per account (guests included). Points are a score; they buy nothing.
'use strict';
const { addXp } = require('./progress.js');
const express = require('express');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const { PUZZLES, getPuzzle, secretOf, playLine } = require('./puzzle-catalog.js');
const { tx } = require('./db.js');
const { trackSafe } = require('./quests.js');

const publicPuzzle = p => ({
  id: p.id, tier: p.tier, title: p.title, theme: p.theme || '', prompt: p.prompt, hint: p.hint || '',
  goal: P.goalText(p.goal, p.moves), goalType: p.goal.type, moves: p.moves, points: p.points,
  params: p.params || {}, rules: p.rules || '', turn: p.turn || 'w', pieces: p.pieces,
});
// the public list never changes while the server runs
let LIST = null;
const publicList = () => LIST || (LIST = PUZZLES.map(publicPuzzle));

function puzzlesRouter(db){
  const r = express.Router();
  // judging a try runs the engine a few hundred times, so keep each visitor to a sane pace
  const recent = new Map(); // key -> [timestamps]
  const tooFast = key => {
    const now = Date.now(), list = (recent.get(key) || []).filter(t => now - t < 60000);
    list.push(now); recent.set(key, list);
    if (recent.size > 5000) for (const [k, v] of recent) if (!v.length || now - v[v.length - 1] > 60000) recent.delete(k);
    return list.length > 40;
  };

  r.get('/puzzles', (req, res) => {
    const solved = req.user ? db.prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?').all(req.user.id).map(s => s.puzzle_id) : [];
    const ids = new Set(PUZZLES.map(p => p.id));
    res.json({ tiers: P.TIERS, puzzles: publicList(), solved: solved.filter(id => ids.has(id)), points: req.user ? req.user.points : 0 });
  });

  r.post('/puzzles/:id/try', (req, res) => {
    const pz = getPuzzle(req.params.id);
    if (!pz) return res.status(404).json({ error: 'No such puzzle.' });
    if (tooFast(req.user ? 'u' + req.user.id : 'ip' + req.ip)) return res.status(429).json({ error: 'Slow down a little and try again in a minute.' });
    const moves = req.body && req.body.moves;
    if (!Array.isArray(moves) || !moves.length || moves.length > pz.moves || moves.some(m => !P.cleanMove(m)))
      return res.status(400).json({ error: `Send your moves as a list of 1 to ${pz.moves} launches.` });
    let r0;
    try { r0 = P.evaluateLine(E, pz, moves, secretOf(pz)); }
    catch (e){ console.error('puzzle judge failed', pz.id, e); return res.status(500).json({ error: 'Something went wrong. Try again.' }); }
    const out = { status: r0.status, reason: r0.reason, error: r0.error || null, steps: r0.steps, awarded: 0, alreadySolved: false,
      points: req.user ? req.user.points : 0 };
    const peeked = req.user && db.prepare('SELECT 1 FROM puzzle_reveals WHERE user_id = ? AND puzzle_id = ?').get(req.user.id, pz.id);
    if (r0.status === 'solved' && req.user && peeked && !db.prepare('SELECT 1 FROM puzzle_solves WHERE user_id = ? AND puzzle_id = ?').get(req.user.id, pz.id)){
      out.revealed = true; // you saw the answer first: well played, but no points
    } else if (r0.status === 'solved' && req.user){
      Object.assign(out, tx(db, () => {
        const info = db.prepare('INSERT OR IGNORE INTO puzzle_solves (user_id, puzzle_id, solved_at, points_awarded) VALUES (?, ?, ?, ?)')
          .run(req.user.id, pz.id, Date.now(), pz.points);
        if (info.changes){ db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(pz.points, req.user.id); addXp(db, req.user.id, 'puzzle', pz.id); }
        return { awarded: info.changes ? pz.points : 0, alreadySolved: !info.changes,
          points: db.prepare('SELECT points FROM users WHERE id = ?').get(req.user.id).points };
      }));
    }
    if (r0.status === 'solved' && req.user) out.quests = trackSafe(db, req.user.id, [['puzzle', pz.id]]);
    res.json(out);
  });

  // the answer: the catalog's line played out through the engine, both sides' moves, for the page to show
  r.post('/puzzles/:id/solution', (req, res) => {
    const pz = getPuzzle(req.params.id);
    if (!pz) return res.status(404).json({ error: 'No such puzzle.' });
    if (tooFast(req.user ? 'u' + req.user.id : 'ip' + req.ip)) return res.status(429).json({ error: 'Slow down a little and try again in a minute.' });
    let r0;
    try { r0 = playLine(E, pz, pz.solution); }
    catch (e){ console.error('puzzle solution failed', pz.id, e); return res.status(500).json({ error: 'Something went wrong. Try again.' }); }
    if (req.user) db.prepare('INSERT OR IGNORE INTO puzzle_reveals (user_id, puzzle_id, revealed_at) VALUES (?, ?, ?)').run(req.user.id, pz.id, Date.now());
    res.json({ steps: r0.steps, reason: r0.reason, status: r0.status, revealed: true });
  });

  return r;
}

module.exports = { puzzlesRouter, publicPuzzle };
