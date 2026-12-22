// The daily puzzle: one position for everyone each day, five tries, a shared leaderboard and a result you can share
// without giving the answer away.
//   GET  /api/daily            {day, number, ends, tier, result, board, stats, yesterday}: no position until you start
//   POST /api/daily/start      the position; for an account, the clock starts the first time
//   POST /api/daily/try {moves}   judge a try (the server plays it, as on the Puzzles page)
//   POST /api/daily/solution   once you have solved it or used your five tries
// Visitors without an account can play too; only accounts get a place on the board.
// Tries that count: a wrong finished line, or leaving a longer line half way. A launch the rules refuse is free.
'use strict';
const express = require('express');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const CAT = require('./puzzle-catalog.js'), { PUZZLES, getPuzzle } = CAT;
const { tx } = require('./db.js');
const Q = require('./quests.js');

// The catalog judges its own puzzles when it can (server/puzzle-judge.js, with the rebuilt puzzle set); the first set was
// judged by engine/puzzles.js. Both answer {status, reason, error, steps}.
const judge = (pz, moves) => CAT.judge ? CAT.judge(pz, moves) : P.evaluateLine(E, pz, moves, CAT.secretOf(pz));
const playLine = (pz, line) => CAT.judge ? CAT.playLine(pz, line) : CAT.playLine(E, pz, line);
const hintsOf = pz => pz.hints && pz.hints.length ? pz.hints : pz.hint ? [pz.hint] : [];

const MAX_TRIES = 5, HINT_AFTER = 2;
const FIRST_DAY = Q.dayIx('2026-12-21'); // daily number 1
const WEEK = [4, 1, 1, 2, 2, 3, 3]; // Sunday is the hardest, Monday starts easy again
const XP = { solved: 25, missed: 10 };

// Today's puzzle: the day's tier, whichever puzzle of it was used longest ago. Saved on first use, so a new catalog
// changes the days to come and never the one being played.
function pick(db, day, now){
  const row = db.prepare('SELECT puzzle_id FROM daily_puzzles WHERE day = ?').get(day);
  if (row && getPuzzle(row.puzzle_id)) return getPuzzle(row.puzzle_id);
  const tier = WEEK[new Date(day + 'T00:00:00Z').getUTCDay()];
  const list = PUZZLES.filter(p => p.tier === tier), pool = list.length ? list : PUZZLES;
  const used = new Map(db.prepare('SELECT puzzle_id, MAX(day) AS d FROM daily_puzzles WHERE day < ? GROUP BY puzzle_id').all(day).map(r => [r.puzzle_id, r.d]));
  const best = pool.slice().sort((a, b) => (used.get(a.id) || '').localeCompare(used.get(b.id) || '') || Q.hash(day, a.id) - Q.hash(day, b.id))[0];
  db.prepare('INSERT INTO daily_puzzles (day, puzzle_id, picked_at) VALUES (?, ?, ?) ON CONFLICT (day) DO UPDATE SET puzzle_id = excluded.puzzle_id').run(day, best.id, now);
  return best;
}
const numberOf = day => Q.dayIx(day) - FIRST_DAY + 1;
const resultOf = (db, uid, day) => uid ? db.prepare('SELECT * FROM daily_results WHERE day = ? AND user_id = ?').get(day, uid) : null;
const view = r => r ? { status: r.status, marks: r.marks, tries: r.marks.length, time: r.time_ms, started: true } : null;

// While a puzzle is the daily, the Puzzles page can't be used to rehearse it or look up its answer.
function locked(db, uid, puzzleId, now = Date.now()){
  const day = Q.siteDay(now), row = db.prepare('SELECT puzzle_id FROM daily_puzzles WHERE day = ?').get(day);
  if (!row || row.puzzle_id !== puzzleId) return false;
  const r = resultOf(db, uid, day);
  return !(r && r.status !== 'open');
}
// the puzzle that is closed on the Puzzles page for this visitor today, or null
function closedToday(db, uid, now = Date.now()){
  const row = db.prepare('SELECT puzzle_id FROM daily_puzzles WHERE day = ?').get(Q.siteDay(now));
  return row && locked(db, uid, row.puzzle_id, now) ? row.puzzle_id : null;
}
// for the Today list
function brief(db, uid, now){
  const day = Q.siteDay(now), r = view(resultOf(db, uid, day));
  return { number: numberOf(day), status: r ? r.status : 'new', marks: r ? r.marks : '' };
}

function dailyRouter(db, now = Date.now){
  const { publicPuzzle } = require('./puzzles.js');
  const { addXp } = require('./progress.js');
  const r = express.Router();
  const bad = (res, code, error) => res.status(code).json({ error });
  // The Puzzles page's own try, hint and solution for this puzzle wait until the day's five tries are over.
  r.use('/puzzles/:id', (req, res, next) => locked(db, req.user && req.user.id, req.params.id, now())
    ? bad(res, 409, 'This one is today\u2019s daily puzzle. Play it on the Daily page first.') : next());
  const recent = new Map(), misses = new Map(); // per visitor: try times; wrong tries today without an account
  const keyOf = req => req.user ? 'u' + req.user.id : 'ip' + req.ip;
  function tooFast(key){
    const t = Date.now(), list = (recent.get(key) || []).filter(x => t - x < 60000);
    list.push(t); recent.set(key, list);
    if (recent.size > 5000) for (const [k, v] of recent) if (t - v[v.length - 1] > 60000) recent.delete(k);
    return list.length > 30;
  }
  const missKey = (req, day) => day + '|' + req.ip;
  function miss(req, day){
    if (misses.size > 5000) misses.clear();
    const n = (misses.get(missKey(req, day)) || 0) + 1; misses.set(missKey(req, day), n); return n;
  }

  // the board: everyone who solved it, fewest tries first, then time. Accounts only.
  function board(day, uid){
    const rows = db.prepare(`SELECT u.id, u.username, u.country, u.avatar, LENGTH(d.marks) AS tries, d.time_ms AS time FROM daily_results d JOIN users u ON u.id = d.user_id
      WHERE d.day = ? AND d.status = 'solved' AND u.is_bot = 0 ORDER BY tries, time, d.ended_at`).all(day);
    const all = db.prepare(`SELECT d.status, LENGTH(d.marks) AS tries FROM daily_results d JOIN users u ON u.id = d.user_id WHERE d.day = ? AND d.marks != '' AND u.is_bot = 0`).all(day);
    const spread = [0, 0, 0, 0, 0, 0]; // solved in 1..5 tries, then not solved
    for (const x of all) if (x.status === 'solved') spread[x.tries - 1]++; else if (x.status === 'missed') spread[5]++;
    const place = rows.findIndex(x => x.id === uid) + 1 || null;
    const friends = new Set(uid ? db.prepare(`SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END AS id FROM friends
      WHERE (requester_id = ? OR addressee_id = ?) AND accepted_at IS NOT NULL`).all(uid, uid, uid).map(x => x.id) : []);
    const row = (x, i) => ({ place: i + 1, username: x.username, country: x.country, avatar: x.avatar, tries: x.tries, time: x.time, me: x.id === uid });
    return { players: all.length, solved: rows.length, spread, place, top: rows.slice(0, 20).map(row), friends: rows.map(row).filter((x, i) => friends.has(rows[i].id) || rows[i].id === uid) };
  }
  function stats(uid){
    if (!uid) return null;
    const rows = db.prepare("SELECT status, LENGTH(marks) AS tries FROM daily_results WHERE user_id = ? AND status != 'open'").all(uid);
    const spread = [0, 0, 0, 0, 0, 0];
    for (const x of rows) spread[x.status === 'solved' ? x.tries - 1 : 5]++;
    return { played: rows.length, solved: rows.length - spread[5], spread };
  }
  // a hint after two tries, and a sharper one after three when the puzzle has it
  const hintFor = (pz, mine) => { const n = mine ? mine.marks.length : 0, h = hintsOf(pz); return n >= HINT_AFTER && h.length ? h[Math.min(n - HINT_AFTER, h.length - 1)] : ''; };

  r.get('/daily', (req, res) => {
    const t = now(), day = Q.siteDay(t), pz = pick(db, day, t), uid = req.user && req.user.id, mine = resultOf(db, uid, day);
    const y = db.prepare('SELECT day, puzzle_id FROM daily_puzzles WHERE day < ? ORDER BY day DESC LIMIT 1').get(day), yp = y && getPuzzle(y.puzzle_id), yb = yp && board(y.day, uid);
    res.json({ day, number: numberOf(day), now: t, ends: Q.dayStart(day) + Q.DAY_MS, tier: pz.tier, tierName: (P.TIERS.find(x => x.id === pz.tier) || {}).name || '', moves: pz.moves,
      maxTries: MAX_TRIES, signedIn: !!uid, result: view(mine), board: board(day, uid), stats: stats(uid), streak: uid ? Q.streakOf(Q.daysPlayed(db, uid), day) : null,
      yesterday: yp ? { number: numberOf(y.day), id: yp.id, title: yp.title, players: yb.players, solved: yb.solved, top: yb.top.slice(0, 3) } : null });
  });

  r.post('/daily/start', (req, res) => {
    const t = now(), day = Q.siteDay(t), pz = pick(db, day, t), uid = req.user && req.user.id;
    if (uid) db.prepare('INSERT OR IGNORE INTO daily_results (day, user_id, started_at) VALUES (?, ?, ?)').run(day, uid, t);
    const mine = resultOf(db, uid, day);
    // opening the page again half way through a line gives the line back, with Black's replies
    const line = mine && mine.status === 'open' && mine.line ? JSON.parse(mine.line) : [];
    res.json({ day, puzzle: Object.assign(publicPuzzle(pz), { hint: '' }), hint: hintFor(pz, mine), result: view(mine), line,
      steps: line.length ? judge(pz, line).steps : [] });
  });

  const same = (a, b) => a.k === b.k && a.i === b.i && a.x === b.x && a.y === b.y;
  r.post('/daily/try', (req, res) => {
    const t = now(), day = Q.siteDay(t), pz = pick(db, day, t), uid = req.user && req.user.id;
    if (req.body && req.body.day && req.body.day !== day) return bad(res, 409, 'A new daily puzzle is out. Reload the page to play it.');
    if (tooFast(keyOf(req))) return bad(res, 429, 'Slow down a little and try again in a minute.');
    const moves = req.body && req.body.moves;
    if (!Array.isArray(moves) || !moves.length || moves.length > pz.moves || moves.some(m => !P.cleanMove(m))) return bad(res, 400, `Send your moves as a list of 1 to ${pz.moves} launches.`);
    const mine = resultOf(db, uid, day);
    if (uid && !mine) return bad(res, 400, 'Press Start first.');
    if (mine && mine.status !== 'open') return bad(res, 400, 'You have finished today\u2019s puzzle.');
    const line = moves.map(P.cleanMove);
    let j;
    try { j = judge(pz, line); }
    catch (e){ console.error('daily judge failed', pz.id, e); return bad(res, 500, 'Something went wrong. Try again.'); }
    const out = { status: j.status, reason: j.reason, error: j.error || null, steps: j.steps, mark: null, close: j.close || null };
    if (j.status === 'illegal') return res.json(Object.assign(out, { result: view(mine) }));
    // the try's letter: right piece first is worth knowing, and never says which piece it was to anyone else
    const first = pz.solution && pz.solution[0], letter = j.status === 'solved' ? 'g' : line.length > 1 || (first && first.i === line[0].i) ? 'y' : 'r';
    if (!uid){
      if (j.status === 'failed'){ out.mark = letter; out.misses = miss(req, day); }
      if (j.status === 'solved'){ out.mark = 'g'; misses.set(missKey(req, day), MAX_TRIES); }
      return res.json(out);
    }
    Object.assign(out, tx(db, () => {
      let marks = mine.marks, open = mine.line ? JSON.parse(mine.line) : [];
      // a line left half way and started again counts as a try, or the first move could be tested for free
      if (open.length && !(line.length > open.length && open.every((m, i) => same(m, line[i])))) marks += 'y';
      if (marks.length >= MAX_TRIES) return finish(mine, marks, 'missed', t, pz);
      if (j.status === 'continue'){
        db.prepare('UPDATE daily_results SET marks = ?, line = ? WHERE day = ? AND user_id = ?').run(marks, JSON.stringify(line), day, uid);
        return { result: view(Object.assign({}, mine, { marks })) };
      }
      marks += letter;
      if (j.status === 'solved') return Object.assign({ mark: letter }, finish(mine, marks, 'solved', t, pz));
      if (marks.length >= MAX_TRIES) return Object.assign({ mark: letter }, finish(mine, marks, 'missed', t, pz));
      db.prepare("UPDATE daily_results SET marks = ?, line = '' WHERE day = ? AND user_id = ?").run(marks, day, uid);
      return { mark: letter, result: view(Object.assign({}, mine, { marks })) };
    }));
    out.hint = hintFor(pz, resultOf(db, uid, day));
    if (out.result.status !== 'open'){ out.board = board(day, uid); out.why = pz.why || ''; }
    res.json(out);
  });

  // the end of the day's puzzle for one player, inside the try's transaction
  function finish(mine, marks, status, t, pz){
    const uid = mine.user_id, day = mine.day, time = t - mine.started_at;
    db.prepare("UPDATE daily_results SET marks = ?, line = '', status = ?, ended_at = ?, time_ms = ? WHERE day = ? AND user_id = ?").run(marks, status, t, time, day, uid);
    const ev = [['daily', day]];
    if (status === 'solved'){
      ev.push(['puzzle', pz.id]);
      if (marks.length <= 3) ev.push(['dailyFast', day]);
      // it is a catalog puzzle too: solved here, it is solved on the Puzzles page, with its points
      if (!db.prepare('SELECT 1 FROM puzzle_reveals WHERE user_id = ? AND puzzle_id = ?').get(uid, pz.id)
        && db.prepare('INSERT OR IGNORE INTO puzzle_solves (user_id, puzzle_id, solved_at, points_awarded) VALUES (?, ?, ?, ?)').run(uid, pz.id, t, pz.points).changes)
        db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(pz.points, uid);
    }
    const xp = addXp(db, uid, 'daily', XP[status]), quests = Q.track(db, uid, ev, t);
    return { result: view(Object.assign({}, mine, { marks, status, time_ms: time })), xp, quests, streak: Q.streakOf(Q.daysPlayed(db, uid), day),
      coins: db.prepare('SELECT coins FROM users WHERE id = ?').get(uid).coins };
  }

  r.post('/daily/solution', (req, res) => {
    const t = now(), day = Q.siteDay(t), pz = pick(db, day, t), mine = resultOf(db, req.user && req.user.id, day);
    const over = req.user ? mine && mine.status !== 'open' : (misses.get(missKey(req, day)) || 0) >= MAX_TRIES;
    if (!over) return bad(res, 403, 'The answer opens once you have solved it or used your five tries.');
    let j;
    try { j = playLine(pz, pz.solution); } catch (e){ console.error('daily solution failed', pz.id, e); return bad(res, 500, 'Something went wrong. Try again.'); }
    if (req.user) db.prepare('INSERT OR IGNORE INTO puzzle_reveals (user_id, puzzle_id, revealed_at) VALUES (?, ?, ?)').run(req.user.id, pz.id, t);
    res.json({ steps: j.steps, reason: j.reason, status: j.status, why: pz.why || '' });
  });
  return r;
}

module.exports = { dailyRouter, pick, judge, playLine, hintsOf, locked, closedToday, brief, numberOf, MAX_TRIES, WEEK };
