// Puzzles: the catalog's positions for the page, and server-side judging of a try.
//
// Answers, Black's replies and the proofs stay on the server (puzzle-catalog.js, puzzle-proof.js). The page sends the
// launches it played; the server judges them (puzzle-judge.js) and answers with every move played, so the page can show
// Black's reply.
//
//   GET  /api/puzzles                 -> {tiers, puzzles: [public puzzle], daily: today's daily while it is closed here, solved: [id], points, retired: how many solves of older puzzles}
//   POST /api/puzzles/:id/try {moves} -> {status: solved|failed|continue|illegal, reason, note, steps, awarded, points}
//        once solved, also {why, tries: [{title, note, steps}]}: what the answer teaches, and the tempting tries played out
//   POST /api/puzzles/:id/hint {n}    -> {text, piece}: nudge 1 or 2 in words, 3 names the piece to launch first
//   POST /api/puzzles/:id/solution    -> {steps, reason, why, tries, revealed}: the answer played out, both sides' moves
// A puzzle whose solution you looked at earns no points if you solve it afterwards (puzzle_reveals). Hints are free.
// A solved puzzle earns its points once per account (guests included). Points are a score; they buy nothing.
'use strict';
const { addXp } = require('./progress.js');
const express = require('express');
const P = require('../engine/puzzles.js');
const { PUZZLES, getPuzzle, judge, playLine } = require('./puzzle-catalog.js');
const { tx } = require('./db.js');
const { trackSafe } = require('./quests.js');

const publicPuzzle = p => ({
  id: p.id, tier: p.tier, title: p.title, theme: p.theme || '', prompt: p.prompt, hints: p.hints.length + 1,
  goal: P.goalText(p.goal, p.moves), goalType: p.goal.type, moves: p.moves, points: p.points,
  params: p.params || {}, turn: 'w', pieces: p.pieces,
});
// the public list never changes while the server runs
let LIST = null;
const publicList = () => LIST || (LIST = PUZZLES.map(publicPuzzle));

// The lesson: why the answer works, and the tempting tries with Black's replies to them. Worked out once per puzzle.
const lessons = new Map();
function lessonOf(pz){
  if (!lessons.has(pz.id)) lessons.set(pz.id, { why: pz.why || '', tries: pz.wrong.map(w => { const r = playLine(pz, w.line); return { title: w.title, note: w.note, steps: r.steps, launch: r.launch }; }) });
  return lessons.get(pz.id);
}
const publicTries = pz => lessonOf(pz).tries.map(({ title, note, steps }) => ({ title, note, steps }));
// a wrong first launch that is one of the tempting ones gets the note written for it
function noteFor(pz, m){
  if (!m) return '';
  const t = lessonOf(pz).tries.find(({ launch: q }) => q && q.i === m.i && q.l === m.l && q.c === m.c && Math.abs(q.d - m.d) < .12);
  return t ? t.note : '';
}

function puzzlesRouter(db, now = Date.now){
  const r = express.Router();
  // judging a try runs the engine and the solver, so keep each visitor to a sane pace
  const recent = new Map(); // key -> [timestamps]
  const tooFast = key => {
    const now = Date.now(), list = (recent.get(key) || []).filter(t => now - t < 60000);
    list.push(now); recent.set(key, list);
    if (recent.size > 5000) for (const [k, v] of recent) if (!v.length || now - v[v.length - 1] > 60000) recent.delete(k);
    return list.length > 40;
  };
  const busy = (req, res) => tooFast(req.user ? 'u' + req.user.id : 'ip' + req.ip) && !!res.status(429).json({ error: 'Slow down a little and try again in a minute.' });
  const find = (req, res) => getPuzzle(req.params.id) || (res.status(404).json({ error: 'No such puzzle.' }), null);

  r.get('/puzzles', (req, res) => {
    const all = req.user ? db.prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?').all(req.user.id).map(s => s.puzzle_id) : [];
    const solved = all.filter(id => getPuzzle(id));
    // today's daily puzzle waits on the Daily page (server/daily.js answers 409 for it here until it is played)
    const daily = require('./daily.js').closedToday(db, req.user && req.user.id, now());
    res.json({ tiers: P.TIERS, puzzles: publicList(), daily, solved, retired: all.length - solved.length, points: req.user ? req.user.points : 0 });
  });

  r.post('/puzzles/:id/try', (req, res) => {
    const pz = find(req, res);
    if (!pz || busy(req, res)) return;
    const moves = req.body && req.body.moves;
    if (!Array.isArray(moves) || !moves.length || moves.length > pz.moves || moves.some(m => !P.cleanMove(m)))
      return res.status(400).json({ error: `Send your moves as a list of 1 to ${pz.moves} launches.` });
    let r0;
    try { r0 = judge(pz, moves); }
    catch (e){ console.error('puzzle judge failed', pz.id, e); return res.status(500).json({ error: 'Something went wrong. Try again.' }); }
    const out = { status: r0.status, reason: r0.reason, error: r0.error || null, steps: r0.steps, awarded: 0, alreadySolved: false,
      points: req.user ? req.user.points : 0 };
    if (r0.status === 'failed' && moves.length === 1) out.note = noteFor(pz, r0.launch);
    if (r0.status === 'failed' && r0.close) out.close = true; // the right piece on the right line, stopped in the wrong place
    if (r0.status === 'solved') Object.assign(out, { why: pz.why || '', tries: publicTries(pz) });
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

  r.post('/puzzles/:id/hint', (req, res) => {
    const pz = find(req, res);
    if (!pz || busy(req, res)) return;
    const n = Number(req.body && req.body.n), last = pz.hints.length + 1;
    if (!Number.isInteger(n) || n < 1 || n > last) return res.status(400).json({ error: `There are ${last} hints.` });
    if (n < last) return res.json({ n, text: pz.hints[n - 1], piece: null });
    const i = pz.solution[0].i;
    res.json({ n, text: `Start with the ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[pz.pieces[i][0]]} that is lit up.`, piece: i });
  });

  // the answer: the catalog's line played out through the engine, both sides' moves, for the page to show
  r.post('/puzzles/:id/solution', (req, res) => {
    const pz = find(req, res);
    if (!pz || busy(req, res)) return;
    let r0;
    try { r0 = playLine(pz, pz.solution); }
    catch (e){ console.error('puzzle solution failed', pz.id, e); return res.status(500).json({ error: 'Something went wrong. Try again.' }); }
    if (req.user) db.prepare('INSERT OR IGNORE INTO puzzle_reveals (user_id, puzzle_id, revealed_at) VALUES (?, ?, ?)').run(req.user.id, pz.id, Date.now());
    res.json({ steps: r0.steps, reason: r0.reason, status: r0.status, why: pz.why || '', tries: publicTries(pz), revealed: true });
  });

  return r;
}

module.exports = { puzzlesRouter, publicPuzzle, publicList };
