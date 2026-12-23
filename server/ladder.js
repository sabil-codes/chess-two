// The ranked ladder: six tiers named after the pieces, seasons of two months, and points that follow rated games.
//   GET /api/ladder?mode=turns|realtime   {season, tiers, mode, me, top, near, players}
//
// Elo still does the matchmaking and is never reset. Ladder points (LP) are the climb people see:
//  - A tier is 300 LP: three divisions (III, II, I) of 100. King, from 1500 LP, has no divisions and no ceiling.
//  - A win pays 17 to 40 LP and a loss costs 6 to 26: more for a win and less for a loss while your Elo says you belong
//    higher, so the ladder catches up with your real level instead of rewarding hours played.
//  - Pawn tier never loses points, and a tier you reached can't be lost again that season.
//  - Three losses in a row: the next loss costs half. Three wins in a row: each further win pays 5 more.
//  - Only the first 5 rated games a day against the same person move the ladder (Elo counts them all), so two friends
//    can't trade wins to the top.
//  - A new season starts you one tier lower and pays Coins once for the best tier of the last one.
// Standings list accounts only, never simulated players: a place on this page is a place among people.
'use strict';
const express = require('express');
const { addCoins } = require('./shop.js');
const { tx } = require('./db.js');

const MODES = ['turns', 'realtime'];
const RESET_MS = 5 * 36e5; // the site's day starts at 05:00 UTC (midnight in New York in winter); see quests.js
const TIERS = [
  { id: 'pawn', name: 'Pawn', glyph: '\u265F', color: '#9fb4d8', coins: 20 },
  { id: 'knight', name: 'Knight', glyph: '\u265E', color: '#5cc28f', coins: 40 },
  { id: 'bishop', name: 'Bishop', glyph: '\u265D', color: '#5aa9ff', coins: 70 },
  { id: 'rook', name: 'Rook', glyph: '\u265C', color: '#b37cff', coins: 110 },
  { id: 'queen', name: 'Queen', glyph: '\u265B', color: '#f1a24a', coins: 160 },
  { id: 'king', name: 'King', glyph: '\u265A', color: '#f1c96a', coins: 220 },
];
const TIER_LP = 300, DIV_LP = 100, TOP_LP = TIER_LP * (TIERS.length - 1);
const REPEAT_LIMIT = 5, REWARD_GAMES = 5, SEEDED_GAMES = 10;
const DIVS = ['III', 'II', 'I'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const tierIx = lp => clamp(Math.floor(lp / TIER_LP), 0, TIERS.length - 1);
// {tier, name, label, glyph, color, into, need, next}: need is the LP to the next division (null for King)
function rankOf(lp){
  const t = tierIx(lp), T = TIERS[t], top = t === TIERS.length - 1;
  const d = top ? null : Math.floor((lp - t * TIER_LP) / DIV_LP);
  const label = top ? T.name : `${T.name} ${DIVS[d]}`;
  const next = top ? null : d < 2 ? `${T.name} ${DIVS[d + 1]}` : t + 1 === TIERS.length - 1 ? TIERS[t + 1].name : `${TIERS[t + 1].name} III`;
  return { tier: t, id: T.id, name: T.name, label, glyph: T.glyph, color: T.color, lp, into: top ? lp - TOP_LP : lp % DIV_LP, need: top ? null : DIV_LP - lp % DIV_LP, next };
}

// ---- seasons: two calendar months each; season 1 is December 2026 and January 2027 ----
function seasonAt(t){
  const d = new Date(t - RESET_MS), n = Math.floor(((d.getUTCFullYear() - 2026) * 12 + d.getUTCMonth() - 11) / 2) + 1;
  const edge = k => Date.UTC(2026, 11 + (k - 1) * 2, 1) + RESET_MS;
  return { n, name: 'Season ' + n, starts: edge(n), ends: edge(n + 1) };
}

// ---- points for one game ----
// The Elo a ladder place stands for: 0 LP is 1000, King starts at 1900. Wins pay a little more than losses cost, so
// people settle about half a tier above this line: a 1200 player ends up around the top of Knight.
const eloAt = lp => 1000 + lp * 0.6;
const lpAt = elo => (elo - 1000) / 0.6;
// result: 1 win, .5 draw, 0 loss. s: {lp, peak, run}. Returns {delta, lp, why: [short codes]}
function change(s, elo, result){
  const gap = elo - eloAt(s.lp), why = [];
  let delta;
  if (result === 1){
    delta = 25 + clamp(Math.round(gap / 20), -8, 15);
    if (s.run >= 2){ delta += 5; why.push('run'); }
  } else if (result === 0.5) delta = 5;
  else {
    delta = -18 + clamp(Math.round(gap / 25), -8, 12);
    if (s.run <= -3){ delta = Math.round(delta / 2); why.push('half'); }
    const floor = tierIx(Math.max(s.peak, s.lp)) * TIER_LP; // a tier you reached stays yours this season
    if (tierIx(s.lp) === 0 && floor === 0){ delta = 0; why.push('pawn'); }
    else if (s.lp + delta < floor){ delta = floor - s.lp; why.push('floor'); }
  }
  return { delta: delta || 0, lp: Math.max(0, s.lp + delta), why };
}

const rowOf = (db, uid, mode, n) => db.prepare('SELECT * FROM ladder WHERE user_id = ? AND mode = ? AND season = ?').get(uid, mode, n);
// where a player starts a season: one tier under their last place; people who already have a rating start near it
function startLp(db, uid, mode, n){
  const last = db.prepare('SELECT lp FROM ladder WHERE user_id = ? AND mode = ? AND season < ? ORDER BY season DESC LIMIT 1').get(uid, mode, n);
  if (last) return Math.max(0, tierIx(last.lp) - 1) * TIER_LP;
  const u = db.prepare(`SELECT elo_${mode} AS elo, games_${mode} AS games FROM users WHERE id = ?`).get(uid);
  if (!u || u.games <= SEEDED_GAMES) return 0;
  return clamp(Math.floor((lpAt(u.elo) - TIER_LP) / DIV_LP) * DIV_LP, 0, 900);
}

// Pays the seasons that ended, once each. Returns [{season, mode, label, coins}] for what was paid now.
function payEnded(db, uid, now){
  const cur = seasonAt(now).n, out = [];
  for (const r of db.prepare('SELECT * FROM ladder WHERE user_id = ? AND season < ? AND paid = 0').all(uid, cur)){
    if (!db.prepare('UPDATE ladder SET paid = 1 WHERE user_id = ? AND mode = ? AND season = ? AND paid = 0').run(uid, r.mode, r.season).changes) continue;
    if (r.games < REWARD_GAMES) continue;
    const k = rankOf(r.peak), coins = TIERS[k.tier].coins;
    addCoins(db, uid, coins, `ladder:s${r.season}:${r.mode}`);
    out.push({ season: r.season, mode: r.mode, label: k.label, coins });
  }
  return out;
}

// One finished rated game for one player. opp: {id, is_bot}. Call inside a transaction. Returns what the after-game
// card shows, or null when the game doesn't touch the ladder.
function applyGame(db, { uid, opp, mode, result, rated, sinceDay, now }){
  if (!rated || !MODES.includes(mode)) return null;
  const S = seasonAt(now), cur = rowOf(db, uid, mode, S.n);
  if (!cur) payEnded(db, uid, now);
  const s = cur || { lp: startLp(db, uid, mode, S.n), run: 0 };
  if (!cur) s.peak = s.lp;
  const before = rankOf(s.lp);
  const base = { season: S.n, mode, before, first: !cur };
  if (!opp.is_bot){ // this game is already saved, so the 6th one today counts 6
    const n = db.prepare(`SELECT COUNT(*) AS n FROM games WHERE rated = 1 AND ended_at >= ? AND ((white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?))`)
      .get(sinceDay, uid, opp.id, opp.id, uid).n;
    if (n > REPEAT_LIMIT) return Object.assign(base, { delta: 0, after: before, why: ['repeat'], up: false, tierUp: false, down: false, run: s.run });
  }
  const elo = db.prepare(`SELECT elo_${mode} AS elo FROM users WHERE id = ?`).get(uid).elo;
  const c = change(s, elo, result), after = rankOf(c.lp);
  const run = result === 1 ? Math.max(0, s.run) + 1 : result === 0 ? Math.min(0, s.run) - 1 : 0;
  db.prepare(`INSERT INTO ladder (user_id, mode, season, lp, peak, games, wins, run, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
    ON CONFLICT (user_id, mode, season) DO UPDATE SET lp = excluded.lp, peak = MAX(peak, excluded.peak), games = games + 1,
    wins = wins + excluded.wins, run = excluded.run, updated_at = excluded.updated_at`)
    .run(uid, mode, S.n, c.lp, Math.max(s.peak, c.lp), result === 1 ? 1 : 0, run, now);
  return Object.assign(base, { delta: c.delta, after, why: c.why, run, up: after.label !== before.label && c.lp > before.lp,
    tierUp: after.tier > before.tier, down: after.label !== before.label && c.lp < before.lp });
}

// a player's place this season: a saved row, or where they would start
function standing(db, uid, mode, now){
  const S = seasonAt(now), r = rowOf(db, uid, mode, S.n), lp = r ? r.lp : startLp(db, uid, mode, S.n);
  const place = r ? db.prepare(`SELECT COUNT(*) AS n FROM ladder l JOIN users u ON u.id = l.user_id WHERE l.mode = ? AND l.season = ? AND u.is_bot = 0
    AND (l.lp > ? OR (l.lp = ? AND l.updated_at < ?))`).get(mode, S.n, r.lp, r.lp, r.updated_at).n + 1 : null;
  return { rank: rankOf(lp), peak: rankOf(r ? r.peak : lp), games: r ? r.games : 0, wins: r ? r.wins : 0, run: r ? r.run : 0, place };
}

function ladderRouter(db, now = Date.now){
  const r = express.Router();
  const SELECT = `SELECT u.username, u.country, u.avatar, l.lp, l.games, l.wins, l.run FROM ladder l JOIN users u ON u.id = l.user_id
    WHERE l.mode = ? AND l.season = ? AND u.is_bot = 0 ORDER BY l.lp DESC, l.updated_at, l.user_id`;
  const view = (x, place) => ({ place, username: x.username, country: x.country, avatar: x.avatar, rank: rankOf(x.lp), games: x.games, wins: x.wins, run: x.run });
  r.get('/ladder', (req, res) => {
    const mode = req.query.mode === 'realtime' ? 'realtime' : 'turns', t = now(), S = seasonAt(t);
    const paid = req.user ? tx(db, () => payEnded(db, req.user.id, t)) : [];
    const top = db.prepare(SELECT + ' LIMIT 50').all(mode, S.n).map((x, i) => view(x, i + 1));
    const me = req.user ? standing(db, req.user.id, mode, t) : null;
    // the people just above and below you, when you are past the first page
    const near = me && me.place > 50 ? db.prepare(SELECT + ' LIMIT 5 OFFSET ?').all(mode, S.n, me.place - 3).map((x, i) => view(x, me.place - 2 + i)) : [];
    const players = db.prepare('SELECT COUNT(*) AS n FROM ladder l JOIN users u ON u.id = l.user_id WHERE l.mode = ? AND l.season = ? AND u.is_bot = 0').get(mode, S.n).n;
    res.json({ season: S, mode, now: t, tiers: TIERS.map((x, i) => Object.assign({ from: i * TIER_LP }, x)), signedIn: !!req.user, me, top, near, players, paid,
      coins: paid.length ? db.prepare('SELECT coins FROM users WHERE id = ?').get(req.user.id).coins : undefined });
  });
  return r;
}

module.exports = { ladderRouter, applyGame, standing, payEnded, rankOf, seasonAt, change, startLp, TIERS, TIER_LP, TOP_LP, MODES, REPEAT_LIMIT, RESET_MS, REWARD_GAMES };
