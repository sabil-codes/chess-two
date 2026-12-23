// Avatar tiers and titles (the ladder itself is data: TIERS, rankOf and TITLES in site/avatars.js).
//   GET  /api/me/rank        signed in: { wins, tier, step, label, from, next, titles, promo }
//                            promo: { from, to } when the player has climbed since the last time they were shown
//   POST /api/me/rank/seen   the promotion has been shown: remember it
//   GET  /api/users/:name/look   public: { look, label, title } for a player's profile
//   GET  /api/titles         every title and how it is won (public)
// Rules: only online wins move you up, nothing moves you down, and Coins can't buy a tier or a title. To stop two friends
// trading wins, at most FARM_CAP wins a day against the same opponent count (from the day the rule started; wins from
// before that all count, so nobody loses a tier they had).
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const AV = require('../site/avatars.js');

const FARM_CAP = 3, DAY = 24 * 3600 * 1000;

const since = new WeakMap();
function ruleStart(db){
  if (!since.has(db)){
    const r = db.prepare("SELECT applied_at FROM schema_migrations WHERE name = '030-avatar-tiers.sql'").get();
    since.set(db, r ? r.applied_at : 0);
  }
  return since.get(db);
}
// What a player's games add up to is asked for on every page they open, and reading thousands of games takes a while. It only
// changes when a game is added, so it is kept until the number of their games does, or for ten minutes, since
// "tools/admin.js recompute-ratings" may write new ratings into old games from outside.
const kept = new WeakMap(), PLAYERS = 2000, KEEP_MS = 10 * 60000; // db -> Map(user id -> {n, ...answers})
function memory(db, id){
  if (!kept.has(db)) kept.set(db, new Map());
  const all = kept.get(db), n = db.prepare('SELECT (SELECT COUNT(*) FROM games WHERE white_id = @id) + (SELECT COUNT(*) FROM games WHERE black_id = @id) AS n').get({ id }).n;
  let m = all.get(id);
  if (!m || m.n !== n || Date.now() - m.at > KEEP_MS){ all.delete(id); if (all.size >= PLAYERS) all.delete(all.keys().next().value); all.set(id, m = { n, at: Date.now() }); }
  return m;
}
// Online arena wins that count toward the next tier.
function winsOf(db, u){
  if (!u || !u.id) return 0;
  const m = memory(db, u.id);
  return m.wins ?? (m.wins = countWins(db, u));
}
function countWins(db, u){
  const start = ruleStart(db);
  return db.prepare(`SELECT COALESCE(SUM(MIN(n, cap)), 0) AS n FROM (
      SELECT COUNT(*) AS n, CASE WHEN ended_at < @start THEN 1e9 ELSE ${FARM_CAP} END AS cap FROM (
        SELECT ended_at, black_id AS opp FROM games WHERE white_id = @id AND winner = 'w'
        UNION ALL SELECT ended_at, white_id AS opp FROM games WHERE black_id = @id AND winner = 'b')
      GROUP BY opp, CASE WHEN ended_at < @start THEN -1 ELSE ended_at / ${DAY} END)`).get({ start, id: u.id }).n;
}

// ---- titles: each is one feat, checked against the player's own record ----
function record(db, u){
  const m = memory(db, u.id), r = Object.assign({}, m.games || (m.games = gamesOf(db, u)));
  r.puzzles = db.prepare('SELECT COUNT(*) AS n FROM puzzle_solves WHERE user_id = ?').get(u.id).n;
  r.story = db.prepare('SELECT COUNT(*) AS n FROM story_wins WHERE user_id = ?').get(u.id).n;
  return r;
}
function gamesOf(db, u){
  const games = db.prepare(`SELECT mode, winner, rated, ended_at, white_id, black_id, white_elo_before AS we, black_elo_before AS be
    FROM games WHERE white_id = ? OR black_id = ? ORDER BY ended_at, started_at`).all(u.id, u.id);
  const r = { games: games.length, wins: 0, losses: 0, best: 0, turns: 0, realtime: 0, giant: false, days: new Set(), beaten: new Set() };
  let run = 0;
  for (const g of games){
    const w = g.white_id === u.id, won = g.winner === (w ? 'w' : 'b');
    r.days.add(Math.floor(g.ended_at / DAY));
    if (won){
      r.wins++; run++; r.best = Math.max(r.best, run); r[g.mode]++; r.beaten.add(w ? g.black_id : g.white_id);
      if (g.rated && (w ? g.be - g.we : g.we - g.be) >= 200) r.giant = true;
    } else if (g.winner !== 'draw'){ r.losses++; run = 0; } else run = 0;
  }
  return r;
}
// each title's count so far and the count it needs
const FEATS = {
  'first-blood': r => [r.wins, 1], 'hot-streak': r => [r.best, 5], 'unstoppable': r => [r.best, 10], 'giant-slayer': r => [r.giant ? 1 : 0, 1],
  'speed-demon': r => [r.realtime, 25], 'deep-thinker': r => [r.turns, 25], 'puzzler': r => [r.puzzles, 10], 'storyteller': r => [r.story, 5],
  'veteran': r => [r.games, 100], 'regular': r => [r.days.size, 7], 'never-gives-up': r => [r.losses, 25], 'well-travelled': r => [r.beaten.size, 20],
};
function titlesOf(db, u){
  if (!u || !u.id) return {};
  const r = record(db, u);
  return Object.fromEntries(AV.TITLES.map(t => { const [n, need] = FEATS[t.id](r); return [t.id, { n: Math.min(n, need), need, won: n >= need }]; }));
}
const hasTitle = (db, u, id) => { const t = id && AV.titleMap[id] && titlesOf(db, u)[id]; return !!(t && t.won); };

function tiersRouter(db){
  const r = express.Router();
  const seenOf = id => { const s = db.prepare('SELECT seen_step FROM avatar_ranks WHERE user_id = ?').get(id); return s ? s.seen_step : 0; };
  const view = u => {
    const wins = winsOf(db, u), k = AV.rankOf(wins), seen = seenOf(u.id);
    return Object.assign({ wins, titles: titlesOf(db, u), promo: k.step > seen ? { from: seen, to: k.step } : null }, k);
  };
  r.get('/me/rank', requireUser, (req, res) => res.json(view(req.user)));
  r.post('/me/rank/seen', requireUser, (req, res) => {
    const step = AV.rankOf(winsOf(db, req.user)).step;
    db.prepare(`INSERT INTO avatar_ranks (user_id, seen_step, seen_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET seen_step = MAX(seen_step, excluded.seen_step), seen_at = excluded.seen_at`).run(req.user.id, step, Date.now());
    res.json({ seen: step });
  });
  // what a player looks like and what they have earned, for their profile
  r.get('/users/:name/look', (req, res) => {
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(String(req.params.name));
    if (!u) return res.status(404).json({ error: 'No such player.' });
    const look = require('./shop.js').buddyLook(db, u), k = AV.STEPS[look.rank || 0], t = AV.titleMap[look.title];
    res.json({ look, label: k.label, title: t ? t.name : '' });
  });
  r.get('/titles', (req, res) => res.json({ titles: AV.TITLES }));
  return r;
}

module.exports = { tiersRouter, winsOf, titlesOf, hasTitle, FARM_CAP };
