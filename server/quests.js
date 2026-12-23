// The site's day, streaks, daily quests, and the card after a game.
//   GET  /api/today              {day, ends, streak, quests, bonus, canSwap, welcome, daily, ladder}
//   POST /api/today/swap {slot}  change one quest a day for another
//   GET  /api/rivals             the people you have played most, with the score between you
//   GET  /api/after-game?id=     what a finished game changed: ladder, quests, streak, a moment worth remembering
//   POST /api/rematch {to, mode, rated}   challenge the person you just played, or accept if they asked first
//
// How it is meant to feel: a short list that is nice to finish and costs nothing to skip.
//  - Losing counts. Two of the three quests ask you to play, not to win.
//  - A streak is a count of days you played. A missed day uses a freeze by itself; freezes are earned by playing and are
//    never sold. When a streak ends the page says so once, plainly, and keeps your best.
//  - Rewards arrive by themselves. Nothing has to be claimed and nothing expires unseen.
//  - After a long sitting the card suggests a break.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const { addCoins } = require('./shop.js');
const community = require('./community.js');
const LADDER = require('./ladder.js');

const DAY_MS = 864e5, RESET_MS = LADDER.RESET_MS;
const siteDay = t => new Date(t - RESET_MS).toISOString().slice(0, 10);
const dayIx = day => Math.round(Date.parse(day + 'T00:00:00Z') / DAY_MS);
const dayOf = ix => new Date(ix * DAY_MS).toISOString().slice(0, 10);
const dayStart = day => Date.parse(day + 'T00:00:00Z') + RESET_MS;
// the same words always give the same number, so everyone gets the same quests on a day
function hash(...a){
  let h = 2166136261;
  for (const c of a.join('|')){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

// ---- streaks ----
const FREEZE_EVERY = 5, FREEZE_MAX = 2;
// days: the days played, oldest first. You start with one freeze, and every 5th day of a streak earns another (2 at most).
function streakOf(days, today){
  const T = dayIx(today), list = days.map(dayIx).filter(d => d <= T), frozen = new Set();
  let run = 0, best = 0, freezes = 1, prev = null;
  for (const d of list){
    const missed = prev === null ? 0 : d - prev - 1;
    if (prev !== null && missed > freezes){ run = 0; freezes = Math.max(1, freezes); } // a new start has a freeze too
    else for (let k = 1; k <= missed; k++){ frozen.add(prev + k); freezes--; }
    run++;
    if (run % FREEZE_EVERY === 0) freezes = Math.min(FREEZE_MAX, freezes + 1);
    best = Math.max(best, run); prev = d;
  }
  const playedToday = prev === T, away = prev === null ? 0 : Math.max(0, T - prev - 1);
  let ended = 0;
  if (away > freezes){ ended = run; run = 0; freezes = Math.max(1, freezes); }
  else for (let k = 1; k <= away; k++){ frozen.add(prev + k); freezes--; }
  const set = new Set(list);
  const week = Array.from({ length: 7 }, (_, i) => { const d = T - 6 + i; return { day: dayOf(d), state: set.has(d) ? 'played' : d === T ? 'today' : frozen.has(d) ? 'frozen' : 'off' }; });
  return { days: run, best, freezes, playedToday, ended, away, week, nextFreeze: freezes >= FREEZE_MAX ? null : FREEZE_EVERY - run % FREEZE_EVERY };
}
const daysPlayed = (db, uid) => db.prepare('SELECT DISTINCT day FROM play_events WHERE user_id = ? ORDER BY day').all(uid).map(r => r.day);

// ---- quests ----
// Three a day, the same for everyone: a warm-up you can do alone, a game to play, and a stretch.
const SLOTS = [
  { name: 'Warm up', xp: 15, pool: [
    { id: 'daily1', text: 'Play today\u2019s daily puzzle', kind: 'daily', n: 1, href: '/daily' },
    { id: 'puzzle1', text: 'Solve any puzzle', kind: 'puzzle', n: 1, href: '/puzzles' },
    { id: 'puzzle2', text: 'Solve 2 puzzles', kind: 'puzzle', n: 2, href: '/puzzles' } ] },
  { name: 'Play', xp: 25, pool: [
    { id: 'game1', text: 'Finish an online Squareless game, win or lose', kind: 'game', n: 1, href: '/play' },
    { id: 'turns1', text: 'Finish a turn-based game, win or lose', kind: 'turns', n: 1, href: '/chess-two/?ranked=turns' },
    { id: 'realtime1', text: 'Finish a real-time game, win or lose', kind: 'realtime', n: 1, href: '/chess-two/?ranked=realtime' },
    { id: 'game2', text: 'Finish 2 online Squareless games, win or lose', kind: 'game', n: 2, href: '/play' } ] },
  { name: 'Stretch', xp: 40, pool: [
    { id: 'win1', text: 'Win an online Squareless game', kind: 'win', n: 1, href: '/play' },
    { id: 'puzzle4', text: 'Solve 4 puzzles', kind: 'puzzle', n: 4, href: '/puzzles' },
    { id: 'story1', text: 'Beat a story opponent (rematches count)', kind: 'story', n: 1, href: '/story' },
    { id: 'fast1', text: 'Solve the daily puzzle in 3 tries or fewer', kind: 'dailyFast', n: 1, href: '/daily' },
    { id: 'friend1', text: 'Play a Squareless game with a friend', kind: 'friend', n: 1, href: '/friends', friends: true } ] },
];
const BONUS_COINS = 20, WELCOME_DAYS = 4;
const QUEST = Object.fromEntries(SLOTS.flatMap((s, slot) => s.pool.map(q => [q.id, Object.assign({ slot, xp: s.xp }, q)])));

const hasFriends = (db, uid) => !!db.prepare('SELECT 1 FROM friends WHERE (requester_id = ? OR addressee_id = ?) AND accepted_at IS NOT NULL LIMIT 1').get(uid, uid);
// The three for a day, from a twelve-day round built once: no quest two days running, and never two puzzle quests (or two
// about the daily) on one day.
const family = q => q.kind === 'dailyFast' ? 'daily' : q.kind;
const ROUND = (() => {
  const days = [], used = {};
  for (let i = 0; i < 12; i++){
    const day = [], prev = days[i - 1] || [], first = i === 11 ? days[0] : [];
    SLOTS.forEach((s, k) => {
      const free = s.pool.filter(q => !q.friends && q !== prev[k] && q !== first[k] && !day.some(o => family(o) === family(q)));
      const q = free.sort((x, y) => (used[x.id] ?? -99) - (used[y.id] ?? -99))[0]; // whichever waited longest
      used[q.id] = i; day.push(q);
    });
    days.push(day);
  }
  return days.map(d => d.map(q => QUEST[q.id]));
})();
function questsFor(day, swap){
  const out = ROUND[((dayIx(day) % ROUND.length) + ROUND.length) % ROUND.length].slice();
  if (swap && QUEST[swap.quest_id]) out[swap.slot] = QUEST[swap.quest_id];
  return out;
}
const swapOf = (db, uid, day) => db.prepare('SELECT slot, quest_id FROM quest_swaps WHERE user_id = ? AND day = ?').get(uid, day);
const countOf = (db, uid, day, kind) => db.prepare('SELECT COUNT(*) AS n FROM play_events WHERE user_id = ? AND day = ? AND kind = ?').get(uid, day, kind).n;
// back after four or more days away: that day's quests pay double XP
function welcomeBack(db, uid, day){
  const last = db.prepare('SELECT MAX(day) AS d FROM play_events WHERE user_id = ? AND day < ?').get(uid, day).d;
  return !!last && dayIx(day) - dayIx(last) - 1 >= WELCOME_DAYS;
}

// Pays every quest that is finished and not paid yet. Call inside a transaction. Returns [{id, text, xp, coins}].
function settle(db, uid, day, now){
  const { addXp } = require('./progress.js');
  const got = [], double = welcomeBack(db, uid, day), list = questsFor(day, swapOf(db, uid, day));
  const pay = (id, text, xp, coins) => {
    if (!db.prepare('INSERT OR IGNORE INTO quest_done (user_id, day, quest_id, xp, coins, done_at) VALUES (?, ?, ?, ?, ?, ?)').run(uid, day, id, xp, coins, now).changes) return;
    if (xp) addXp(db, uid, 'quest', xp);
    if (coins) addCoins(db, uid, coins, 'quests:' + day);
    got.push({ id, text, xp, coins });
  };
  let all = true;
  for (const q of list){
    if (countOf(db, uid, day, q.kind) >= q.n) pay(q.id, q.text, q.xp * (double ? 2 : 1), 0); else all = false;
  }
  if (all) pay('all', 'All three quests', 0, BONUS_COINS);
  return got;
}
// Records things a player did and pays any quest they finish. events: [[kind, ref], ...]. Call inside a transaction.
function track(db, uid, events, now = Date.now()){
  const day = siteDay(now), add = db.prepare('INSERT OR IGNORE INTO play_events (user_id, day, kind, ref, created_at) VALUES (?, ?, ?, ?, ?)');
  for (const [kind, ref] of events) add.run(uid, day, kind, String(ref), now);
  return settle(db, uid, day, now);
}
// for callers outside a transaction, where a failure here must never break what the player was doing
function trackSafe(db, uid, events, now){
  try { return tx(db, () => track(db, uid, events, now)); } catch (e) { console.warn('quests', e); return []; }
}

function questView(db, uid, day){
  const swap = uid ? swapOf(db, uid, day) : null, double = uid ? welcomeBack(db, uid, day) : false;
  const done = new Set(uid ? db.prepare('SELECT quest_id FROM quest_done WHERE user_id = ? AND day = ?').all(uid, day).map(r => r.quest_id) : []);
  const quests = questsFor(day, swap).map(q => ({ id: q.id, slot: q.slot, name: SLOTS[q.slot].name, text: q.text, n: q.n, href: q.href, xp: q.xp * (double ? 2 : 1),
    have: uid ? Math.min(q.n, countOf(db, uid, day, q.kind)) : 0, done: done.has(q.id) }));
  return { quests, bonus: { coins: BONUS_COINS, done: done.has('all') }, canSwap: !!uid && !swap && quests.some(q => !q.done), welcome: double };
}

// ---- after a game ----
const BREAK_MS = 75 * 60000, GAP_MS = 20 * 60000;
// minutes played without a 20-minute gap, ending with the newest game
function sittingMs(db, uid, now){
  const rows = db.prepare(`SELECT * FROM (SELECT started_at, ended_at FROM games WHERE white_id = ? ORDER BY ended_at DESC LIMIT 60)
    UNION ALL SELECT * FROM (SELECT started_at, ended_at FROM games WHERE black_id = ? ORDER BY ended_at DESC LIMIT 60) ORDER BY ended_at DESC LIMIT 60`).all(uid, uid);
  if (!rows.length || now - rows[0].ended_at > GAP_MS) return 0;
  let from = rows[0].started_at;
  for (const g of rows.slice(1)){ if (from - g.ended_at > GAP_MS) break; from = Math.min(from, g.started_at); }
  return rows[0].ended_at - from;
}
const score = (db, a, b) => {
  const s = { w: 0, l: 0, d: 0 };
  for (const g of db.prepare('SELECT white_id, winner FROM games WHERE (white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?)').all(a, b, b, a)){
    if (g.winner === 'draw') s.d++; else if ((g.winner === 'w') === (g.white_id === a)) s.w++; else s.l++;
  }
  return s;
};
// one true thing about the game worth saying, or null. low and high: the player's worst and best material balance in it
function momentOf({ result, low, high, eloGap, run }){
  if (result === 1 && low <= -4) return { type: 'comeback', text: `Comeback! You were ${-low} points of material down and still won.` };
  if (result === 1 && eloGap >= 100) return { type: 'upset', text: `Upset! They are rated ${eloGap} points above you.` };
  if (result === 1 && run >= 3) return { type: 'run', text: `${run} wins in a row.` };
  if (result === 0 && high >= 4) return { type: 'close', text: `So close: you were ${high} points of material ahead at one point.` };
  if (result === 0 && eloGap >= 100) return { type: 'tough', text: `A tough one: they are rated ${eloGap} points above you.` };
  if (result === 0.5 && low <= -4) return { type: 'save', text: `Saved it: you were ${-low} points of material down.` };
  return null;
}

// A game counts for quests and streaks once both sides have really played: two launches each. Joining and resigning doesn't.
const MIN_LAUNCHES = 2;
const wasPlayed = rec => ['w', 'b'].every(s => rec.moves.filter(m => m.s === s && m.r.k !== 'resign').length >= MIN_LAUNCHES);

// Called once for every finished online game, after the ratings are saved (server/app.js onGameEnd).
// rec.swing: {low, high} is White's worst and best material balance during the game (server/live.js).
function onGame(db, rec, now = Date.now()){
  const get = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id), sw = rec.swing || { low: 0, high: 0 }, played = wasPlayed(rec);
  tx(db, () => {
    for (const side of ['w', 'b']){
      const me = get(side === 'w' ? rec.white.id : rec.black.id), opp = get(side === 'w' ? rec.black.id : rec.white.id);
      if (!me || !opp || me.is_bot) continue;
      const result = rec.winner === 'draw' ? 0.5 : rec.winner === side ? 1 : 0, rated = rec.rated !== false;
      const ladder = LADDER.applyGame(db, { uid: me.id, opp, mode: rec.mode, result, rated, sinceDay: dayStart(siteDay(now)), now });
      const friends = !!db.prepare('SELECT 1 FROM friends WHERE ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)) AND accepted_at IS NOT NULL').get(me.id, opp.id, opp.id, me.id);
      const ev = played ? [['game', rec.id], [rec.mode, rec.id]] : [];
      if (played && result === 1) ev.push(['win', rec.id]);
      if (played && friends) ev.push(['friend', rec.id]);
      const quests = track(db, me.id, ev, now);
      const mine = side === 'w' ? rec.white : rec.black, theirs = side === 'w' ? rec.black : rec.white;
      const note = { id: rec.id, mode: rec.mode, rated, result, opponent: opp.username, ladder, quests,
        moment: momentOf({ result, low: side === 'w' ? sw.low : -sw.high, high: side === 'w' ? sw.high : -sw.low, eloGap: Math.round(theirs.elo - mine.elo), run: ladder ? ladder.run : 0 }) };
      db.prepare('INSERT OR REPLACE INTO game_notes (game_id, user_id, data, created_at) VALUES (?, ?, ?, ?)').run(rec.id, me.id, JSON.stringify(note), now);
    }
    db.prepare('DELETE FROM game_notes WHERE created_at < ?').run(now - 7 * DAY_MS); // only ever read right after the game
  });
}

function questsRouter(db, challenges, now = Date.now){
  const r = express.Router();
  const bad = (res, code, error) => res.status(code).json({ error });

  r.get('/today', (req, res) => {
    const t = now(), day = siteDay(t), uid = req.user && req.user.id, D = require('./daily.js');
    const ladder = uid ? Object.fromEntries(LADDER.MODES.map(m => [m, LADDER.standing(db, uid, m, t)])) : null;
    res.json(Object.assign({ day, now: t, ends: dayStart(day) + DAY_MS, signedIn: !!uid, streak: uid ? streakOf(daysPlayed(db, uid), day) : null,
      daily: D.brief(db, uid, t), ladder }, questView(db, uid, day)));
  });

  // the next quest in that slot's pool that isn't already on the list; one swap a day
  r.post('/today/swap', requireUser, (req, res) => {
    const uid = req.user.id, t = now(), day = siteDay(t), slot = Number((req.body || {}).slot);
    if (!SLOTS[slot]) return bad(res, 400, 'No such quest.');
    const view = questView(db, uid, day), old = view.quests[slot];
    if (swapOf(db, uid, day)) return bad(res, 400, 'You already swapped a quest today.');
    if (old.done) return bad(res, 400, 'That quest is already done.');
    const kinds = new Set(view.quests.map(q => family(QUEST[q.id]))), pool = SLOTS[slot].pool.filter(q => !q.friends || hasFriends(db, uid));
    const at = pool.findIndex(q => q.id === old.id), order = pool.slice(at + 1).concat(pool.slice(0, Math.max(0, at)));
    const next = order.find(q => !kinds.has(family(q))) || order[0];
    tx(db, () => {
      db.prepare('INSERT INTO quest_swaps (user_id, day, slot, quest_id) VALUES (?, ?, ?, ?)').run(uid, day, slot, next.id);
      settle(db, uid, day, t); // something done earlier today may already finish the new one
    });
    res.json(questView(db, uid, day));
  });

  // People you have played at least twice, most games first. Accounts only: a simulated player is nobody's rival.
  r.get('/rivals', requireUser, (req, res) => {
    const uid = req.user.id;
    // count per opponent first, then look up only the names that can be on the list
    const rows = db.prepare(`SELECT u.id, u.username, u.country, u.avatar, g.n, g.last FROM (
        SELECT opp, COUNT(*) AS n, MAX(ended_at) AS last FROM (SELECT black_id AS opp, ended_at FROM games WHERE white_id = ?
          UNION ALL SELECT white_id, ended_at FROM games WHERE black_id = ?) GROUP BY opp HAVING n >= 2) g
      JOIN users u ON u.id = g.opp WHERE u.is_bot = 0 ORDER BY g.n DESC, g.last DESC LIMIT 5`).all(uid, uid);
    res.json({ rivals: rows.map(x => ({ username: x.username, country: x.country, avatar: x.avatar, games: x.n, last: x.last, score: score(db, uid, x.id) })) });
  });

  r.get('/after-game', requireUser, (req, res) => {
    const uid = req.user.id, id = String(req.query.id || ''), t = now();
    const row = id ? db.prepare('SELECT data FROM game_notes WHERE game_id = ? AND user_id = ?').get(id, uid)
      : db.prepare('SELECT data FROM game_notes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(uid);
    if (!row) return bad(res, 404, 'No such game.');
    const note = JSON.parse(row.data), opp = db.prepare('SELECT id FROM users WHERE username = ?').get(note.opponent), day = siteDay(t);
    const sat = sittingMs(db, uid, t);
    const tie = opp && db.prepare('SELECT 1 FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)').get(uid, opp.id, opp.id, uid);
    res.json(Object.assign(note, { stranger: !!opp && !tie, score: opp ? score(db, uid, opp.id) : null, streak: streakOf(daysPlayed(db, uid), day),
      today: questView(db, uid, day), breakMin: sat >= BREAK_MS ? Math.round(sat / 60000) : 0 }));
  });

  // A rematch is a normal challenge. If they already asked you for one, this accepts theirs instead of crossing it.
  r.post('/rematch', requireUser, (req, res) => {
    const { to, mode, rated } = req.body || {}, me = req.user;
    if (!LADDER.MODES.includes(mode)) return bad(res, 400, 'Pick turn-based or real-time.');
    const u = community.lookupUser(db, to);
    if (!u || u.id === me.id) return bad(res, 404, 'No such player.');
    const last = db.prepare('SELECT MAX(ended_at) AS t FROM games WHERE (white_id = ? AND black_id = ?) OR (white_id = ? AND black_id = ?)').get(me.id, u.id, u.id, me.id).t;
    if (!last || now() - last > 15 * 60000) return bad(res, 400, 'That game was a while ago. Send them a challenge instead.');
    const open = challenges.forUser(me.id).incoming.find(c => c.from.username === u.username && c.mode === mode && c.rated === (rated !== false));
    if (open){ const c = challenges.get(open.id); if (c && c.status === 'pending'){ challenges.set(c, 'accepted'); return res.json({ id: c.id, accepted: true }); } }
    const out = challenges.create(me, u, mode, rated !== false);
    if (out.error) return bad(res, out.code || 429, out.error);
    res.status(201).json({ id: out.challenge.id, accepted: false });
  });
  return r;
}

module.exports = { questsRouter, onGame, track, trackSafe, settle, streakOf, daysPlayed, questsFor, questView, momentOf, siteDay, dayStart, dayIx, dayOf, hash, SLOTS, QUEST, DAY_MS, BONUS_COINS };
