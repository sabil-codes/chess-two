// The weekly boss: one opponent against the whole site, with one health bar everyone shares.
//   GET  /api/boss             this week's boss, its health, who has hurt it, your part, and the weeks before
//   GET  /api/boss/after?id=   what one of your boss games did (without id: your latest)
//   POST /api/boss/seen        the reward card was shown
// Games are played over /ws ({t:'boss'}, server/live.js): this server runs the board and the boss, so a page can only
// send launches and can never report a win.
//
// The rules of the week
//  - It starts on Monday when the site's day does (05:00 UTC) and lasts seven days. The bosses take turns (site/bosses.js).
//  - A win takes HIT health. Your first WINS_A_DAY wins each day count; play on as much as you like after that.
//  - A loss or draw still scratches it (SCRATCH, once a day) if you took SCRATCH_TOOK points of its pieces.
//  - Its health grows with the number of people who have hurt it: about one and a half wins each, and
//    never less than four wins, so nobody finishes it alone in a day. Somebody who only lost never makes it harder for the others. In the last
//    day the health stops growing, so late help is only ever help.
//  - The first few players can't end it before the others have come: the health starts out measured for half of last
//    week's fighters, or part of the people who played at all that week (`floor`).
//  - Beaten: everyone who hurt it gets its board and Coins, and so does anybody who still beats it before the week is out.
//    Not beaten: a few Coins for everyone who hurt it, and the same boss comes round again.
// Only real accounts count, everywhere. Simulated players never take part and are never shown here.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const Q = require('./quests.js');
const B = require('../site/bosses.js');

const HIT = 10, SCRATCH = 2, SCRATCH_TOOK = 8, WINS_A_DAY = 3, MIN_WINS = 4, MIN_LAUNCHES = 2;
const DAY = Q.DAY_MS, WEEK = 7 * DAY, LATE_GAME = 3600e3; // a game begun before the week ended has this long to finish
const FIRST = '2026-12-21'; // week 1, a Monday
const COINS = { beaten: 60, perHit: 10, hitsPaid: 6, escaped: 20 };
const MAX_GAMES = 40;       // boss games at once: the boss thinks on this server's one thread
const PAY_AT_ONCE = 100;

const weekIx = t => Math.floor((Q.dayIx(Q.siteDay(t)) - Q.dayIx(FIRST)) / 7);
const weekKey = ix => Q.dayOf(Q.dayIx(FIRST) + ix * 7);
const weekOf = t => weekKey(weekIx(t));
const ixOf = week => Math.round((Q.dayIx(week) - Q.dayIx(FIRST)) / 7);
const startsAt = week => Q.dayStart(week), endsAt = week => Q.dayStart(week) + WEEK;
const bossFor = week => B.BOSSES[((ixOf(week) % B.BOSSES.length) + B.BOSSES.length) % B.BOSSES.length];
// wins the site needs when n people fight
const winsFor = n => Math.max(MIN_WINS, Math.ceil(1.5 * n + 0.5));
const hpFor = n => winsFor(n) * HIT;
// a third of its health gone: phase 2; two thirds: phase 3
const phaseAt = (left, max) => left * 3 > max * 2 ? 0 : left * 3 > max ? 1 : 2;
const coinsFor = (beaten, hits) => beaten ? COINS.beaten + COINS.perHit * Math.min(COINS.hitsPaid, hits) : COINS.escaped;

function createBoss(db, opts = {}){
  const now = opts.now || Date.now;
  const one = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const fightersIn = week => one('SELECT COUNT(*) AS n FROM boss_fighters WHERE week = ?', week).n;
  const damageIn = week => one('SELECT COALESCE(SUM(damage), 0) AS n FROM boss_games WHERE week = ?', week).n;

  // The week's row, made the first time anyone asks for it.
  function open(week){
    const row = one('SELECT * FROM boss_weeks WHERE week = ?', week); if (row) return row;
    const from = startsAt(week) - WEEK, last = fightersIn(weekKey(ixOf(week) - 1));
    const active = one(`SELECT COUNT(*) AS n FROM (SELECT white_id AS id FROM games WHERE ended_at >= ? AND ended_at < ? UNION SELECT black_id FROM games WHERE ended_at >= ? AND ended_at < ?) g
      JOIN users u ON u.id = g.id WHERE u.is_bot = 0`, from, from + WEEK, from, from + WEEK).n;
    const before = one('SELECT 1 FROM boss_weeks WHERE week = ?', weekKey(ixOf(week) - 1)); // nothing to go by yet: three people
    const floor = Math.max(before ? 1 : 3, Math.ceil(last * 0.5), Math.ceil(active * 0.15));
    run('INSERT OR IGNORE INTO boss_weeks (week, boss_id, floor, max_hp, opened_at) VALUES (?, ?, ?, ?, ?)', week, bossFor(week).id, floor, hpFor(floor), now());
    return one('SELECT * FROM boss_weeks WHERE week = ?', week);
  }
  function state(week){
    const w = open(week), done = damageIn(week);
    return { w, boss: B.map[w.boss_id] || bossFor(week), max: w.max_hp, left: Math.max(0, w.max_hp - done), done, fighters: fightersIn(week) };
  }

  // ---- a game ----
  // What server/live.js needs to start one: {week, phase, boss, level, mode, place(game)}, or {error}.
  function begin(user, running = 0){
    if (running >= MAX_GAMES) return { error: 'The boss is fighting as many people as it can right now. Try again in a minute.' };
    const week = weekOf(now()), { w, boss } = state(week), ph = boss.phases[w.phase];
    return { week, phase: w.phase, boss, level: ph.level, mode: boss.mode, place: g => B.place(g, boss, w.phase) };
  }
  // Called once for every finished boss game, by the server that ran it.
  function finish(rec){
    const t = rec.endedAt, uid = rec.white.id, { week, phase } = rec.boss;
    const user = one('SELECT id, is_bot FROM users WHERE id = ?', uid);
    if (!user || user.is_bot) return null;
    const out = tx(db, () => {
      if (one('SELECT 1 FROM boss_games WHERE id = ?', rec.id)) return null; // never twice
      const launches = s => rec.moves.filter(m => m.s === s && m.r.k !== 'resign').length;
      const played = launches('w') >= MIN_LAUNCHES, result = rec.winner === 'w' ? 'win' : rec.winner === 'b' ? 'loss' : 'draw';
      const S = state(week), day = Q.dayStart(Q.siteDay(t));
      const inTime = t < endsAt(week) + LATE_GAME && !closed(week);
      const today = kind => one('SELECT COUNT(*) AS n FROM boss_games WHERE user_id = ? AND kind = ? AND ended_at >= ?', uid, kind, day).n;
      let kind = 'none', damage = 0, why = '';
      if (!played) why = 'short';
      else if (!inTime) why = 'over';
      else if (S.w.beaten_at){
        if (result === 'win' && !one('SELECT 1 FROM boss_fighters WHERE week = ? AND user_id = ?', week, uid)) kind = 'late'; else why = 'fallen';
      } else if (result === 'win'){ if (today('hit') < WINS_A_DAY) kind = 'hit'; else why = 'limit'; }
      else if (rec.boss.took >= SCRATCH_TOOK){ if (!today('scratch')) kind = 'scratch'; else why = 'scratched'; }
      else why = 'light';
      let max = S.max, left = S.left, beaten = false;
      if (kind === 'hit' || kind === 'scratch'){
        const fresh = !one('SELECT 1 FROM boss_fighters WHERE week = ? AND user_id = ?', week, uid);
        // one more fighter makes the bar longer, except in the last day
        if (fresh && t < endsAt(week) - DAY) max = Math.max(max, hpFor(Math.max(S.w.floor, S.fighters + 1)));
        left = max - S.done;
        damage = Math.min(left, kind === 'hit' ? HIT : SCRATCH);
        left -= damage; beaten = left <= 0;
      }
      run('INSERT INTO boss_games (id, week, user_id, phase, result, kind, why, took, damage, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        rec.id, week, uid, phase, result, kind, why, rec.boss.took, damage, rec.startedAt, t);
      if (kind !== 'none') run(`INSERT INTO boss_fighters (week, user_id, damage, hits, first_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (week, user_id) DO UPDATE SET damage = damage + excluded.damage, hits = hits + excluded.hits`, week, uid, damage, kind === 'hit' ? 1 : 0, t);
      if (damage) run('UPDATE boss_weeks SET max_hp = ?, phase = MAX(phase, ?), beaten_at = ?, last_hit = ? WHERE week = ?', max, phaseAt(left, max), beaten ? t : null, uid, week);
      if (played) Q.track(db, uid, [['boss', rec.id]], t); // a day with a boss game is a day played
      return { kind, why, damage, beaten };
    });
    if (out && (out.beaten || out.kind === 'late')) paySoon(week);
    return out;
  }

  // ---- rewards ----
  // A week is closed, and pays, when the boss falls or an hour after the week ends.
  const closed = week => now() >= endsAt(week) + LATE_GAME;
  function pay(week, uid){
    const f = one('SELECT * FROM boss_fighters WHERE week = ? AND user_id = ? AND paid_at IS NULL', week, uid), w = one('SELECT * FROM boss_weeks WHERE week = ?', week);
    if (!f || !w || !(w.beaten_at || closed(week))) return null;
    const { grant } = require('./progress.js'), beaten = !!w.beaten_at, board = beaten ? (B.map[w.boss_id] || {}).board || '' : '', coins = coinsFor(beaten, f.hits);
    return tx(db, () => {
      if (!run('UPDATE boss_fighters SET paid_at = ?, coins = ?, board = ? WHERE week = ? AND user_id = ? AND paid_at IS NULL', now(), coins, board, week, uid).changes) return null;
      if (board) grant(db, uid, { perk: 'board-' + board });
      grant(db, uid, { coins });
      return { week, coins, board };
    });
  }
  // Pays everyone owed for a week, a few at a time so that games keep running. Safe to call again: each is paid once.
  let paying = Promise.resolve(), stopped = false;
  function paySoon(week){
    paying = paying.then(async () => {
      while (!stopped){
        const list = all('SELECT user_id FROM boss_fighters WHERE week = ? AND paid_at IS NULL LIMIT ?', week, PAY_AT_ONCE);
        if (!list.length) return;
        for (const f of list) pay(week, f.user_id);
        await new Promise(r => setImmediate(r));
      }
    }).catch(e => console.error('boss rewards', e));
    return paying;
  }
  // weeks that ended while nobody was looking, or whose paying a restart cut short
  function settle(){
    for (const r of all('SELECT DISTINCT f.week FROM boss_fighters f JOIN boss_weeks w ON w.week = f.week WHERE f.paid_at IS NULL')){
      if (closed(r.week) || one('SELECT beaten_at FROM boss_weeks WHERE week = ?', r.week).beaten_at) paySoon(r.week);
    }
  }
  const timer = setInterval(() => { try { settle(); } catch (e) { console.error('boss rewards', e); } }, 10 * 60000); timer.unref?.();
  settle();

  // ---- what the page sees ----
  const meOf = (week, uid, t) => {
    const f = one('SELECT * FROM boss_fighters WHERE week = ? AND user_id = ?', week, uid), day = Q.dayStart(Q.siteDay(t));
    const n = kind => one('SELECT COUNT(*) AS n FROM boss_games WHERE user_id = ? AND kind = ? AND ended_at >= ?', uid, kind, day).n;
    return { damage: f ? f.damage : 0, hits: f ? f.hits : 0, fighter: !!f, place: f && f.damage ? one('SELECT COUNT(*) AS n FROM boss_fighters WHERE week = ? AND (damage > ? OR (damage = ? AND first_at < ?))', week, f.damage, f.damage, f.first_at).n + 1 : null,
      games: one('SELECT COUNT(*) AS n FROM boss_games WHERE week = ? AND user_id = ?', week, uid).n, today: n('hit'), scratched: n('scratch') > 0 };
  };
  const rewardView = f => { const w = one('SELECT * FROM boss_weeks WHERE week = ?', f.week); return { week: f.week, boss: w.boss_id, beaten: !!w.beaten_at, coins: f.coins, board: f.board, damage: f.damage }; };
  function view(uid){
    const t = now(), week = weekOf(t), S = state(week);
    const top = all(`SELECT u.username, u.country, u.avatar, f.damage, f.hits FROM boss_fighters f JOIN users u ON u.id = f.user_id
      WHERE f.week = ? AND f.damage > 0 ORDER BY f.damage DESC, f.first_at LIMIT 10`, week);
    const feed = all(`SELECT u.username, u.country, g.kind, g.damage, g.ended_at AS at FROM boss_games g JOIN users u ON u.id = g.user_id
      WHERE g.week = ? AND g.damage > 0 ORDER BY g.ended_at DESC, g.rowid DESC LIMIT 12`, week);
    const past = all('SELECT * FROM boss_weeks WHERE week < ? ORDER BY week DESC LIMIT 8', week).map(w => { const d = damageIn(w.week);
      return { week: w.week, number: ixOf(w.week) + 1, boss: w.boss_id, beaten: !!w.beaten_at, fighters: fightersIn(w.week), wins: one("SELECT COUNT(*) AS n FROM boss_games WHERE week = ? AND kind = 'hit'", w.week).n, left: Math.max(0, w.max_hp - d), max: w.max_hp }; });
    let me = null, reward = null;
    if (uid){
      for (const r of all('SELECT week FROM boss_fighters WHERE user_id = ? AND paid_at IS NULL', uid)) pay(r.week, uid); // yours first, if the queue is long
      me = meOf(week, uid, t);
      const f = one('SELECT * FROM boss_fighters WHERE user_id = ? AND paid_at IS NOT NULL AND seen = 0 ORDER BY week DESC LIMIT 1', uid);
      reward = f ? rewardView(f) : null;
    }
    const killer = S.w.beaten_at && S.w.last_hit ? one('SELECT username FROM users WHERE id = ?', S.w.last_hit) : null;
    return { now: t, week, number: ixOf(week) + 1, starts: startsAt(week), ends: endsAt(week), boss: S.boss.id, phase: S.w.phase, hp: { max: S.max, left: S.left },
      beatenAt: S.w.beaten_at, lastHit: killer && killer.username, fighters: S.fighters, wins: one("SELECT COUNT(*) AS n FROM boss_games WHERE week = ? AND kind = 'hit'", week).n,
      games: one('SELECT COUNT(*) AS n FROM boss_games WHERE week = ?', week).n, growing: !S.w.beaten_at && t < endsAt(week) - DAY,
      rules: { hit: HIT, scratch: SCRATCH, scratchTook: SCRATCH_TOOK, winsADay: WINS_A_DAY, coins: COINS }, top, feed, past, next: bossFor(weekKey(ixOf(week) + 1)).id, signedIn: !!uid, me, reward };
  }
  function after(uid, id){
    const g = id ? one('SELECT * FROM boss_games WHERE id = ? AND user_id = ?', id, uid) : one('SELECT * FROM boss_games WHERE user_id = ? ORDER BY ended_at DESC, rowid DESC LIMIT 1', uid);
    if (!g) return null;
    const S = state(g.week), me = meOf(g.week, uid, now());
    return { id: g.id, boss: S.boss.id, result: g.result, kind: g.kind, damage: g.damage, took: g.took, why: g.why, phase: S.w.phase, wasPhase: g.phase, hp: { max: S.max, left: S.left }, beaten: !!S.w.beaten_at,
      finisher: !!S.w.beaten_at && S.w.last_hit === uid && g.ended_at === S.w.beaten_at, fighters: S.fighters, me };
  }

  const router = express.Router();
  router.get('/boss', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(view(req.user && req.user.id)); });
  router.get('/boss/after', requireUser, (req, res) => {
    const a = after(req.user.id, String(req.query.id || ''));
    if (!a) return res.status(404).json({ error: 'No such boss game.' });
    res.json(a);
  });
  router.post('/boss/seen', requireUser, (req, res) => {
    run('UPDATE boss_fighters SET seen = 1 WHERE user_id = ? AND week = ? AND paid_at IS NOT NULL', req.user.id, String((req.body || {}).week || ''));
    res.json({ ok: true });
  });
  return { router, begin, finish, view, after, pay, paySoon, settle, state, close(){ stopped = true; clearInterval(timer); }, get paid(){ return paying; } };
}

module.exports = { createBoss, winsFor, hpFor, phaseAt, weekOf, weekKey, bossFor, startsAt, endsAt, coinsFor,
  HIT, SCRATCH, SCRATCH_TOOK, WINS_A_DAY, MIN_WINS, MAX_GAMES, COINS, FIRST };
