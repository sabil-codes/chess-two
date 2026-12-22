// Trophies: lasting marks for things a player has really done, worked out from the rows the site already keeps (games,
// puzzles, the daily, story wins, the ladder, tournaments, the weekly boss, friends). Nothing here is ever invented, sold
// or claimed: a trophy is earned the first time check() sees the record for it, and kept after that.
// The 12 titles (site/avatars.js TITLES) are trophies too, judged by server/tiers.js titlesOf exactly as before: one system,
// and a title trophy is the one that lets you wear that title. Ideas came from content/ideas/achievements.json.
//   GET  /api/trophies              {signedIn, total, earned, groups, trophies: [{id, group, name, text, tier, goal, have, earned, fresh, pinned, owners}]}
//   POST /api/trophies/seen         marks every new trophy as seen and returns them: {seen: [{id, name, tier}]} (the card after a game)
//   POST /api/trophies/pin {ids}    up to three earned trophies to show first on your profile, in that order
//   GET  /api/trophies/of/:name     a player's earned trophies for their profile: {username, total, earned: [...], pinned: [ids]}
// House rules (AGENTS.md): no rewards to claim, nothing that expires, no countdowns, losing still counts for most of
// them, and every number shown is counted. owners counts accounts only, never simulated players.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const community = require('./community.js');
const LADDER = require('./ladder.js');
const { streakOf, daysPlayed, siteDay } = require('./quests.js');
const { kindOf, endingOf } = require('./stats.js');
const AV = require('../site/avatars.js');
const { titlesOf } = require('./tiers.js');

const LEVELS = new Set(['ladder', 'longest']);
const TITLE_METAL = { 'first-blood': 'bronze', 'puzzler': 'bronze', 'storyteller': 'bronze', 'regular': 'bronze', 'unstoppable': 'gold', 'veteran': 'gold', 'well-travelled': 'gold' };
const GROUPS = [
  { id: 'play', name: 'Playing', glyph: '\u265F' },
  { id: 'win', name: 'Winning', glyph: '\u265A' },
  { id: 'style', name: 'Style', glyph: '\u265E' },
  { id: 'days', name: 'Every day', glyph: '\u265D' },
  { id: 'story', name: 'Story', glyph: '\u265C' },
  { id: 'compete', name: 'Competing', glyph: '\u265B' },
  { id: 'titles', name: 'Titles you can wear', glyph: '\u2654' },
];
// key: the number in metrics() it is measured by; goal: how much of it earns the trophy. A level (a rating gap, a ladder
// tier, a game's length) is a best-so-far, not a count, so the page shows no "3 of 200" for it.
const T = (id, group, tier, name, text, key, goal = 1) => ({ id, group, tier, name, text, key, goal, level: LEVELS.has(key) });
const TROPHIES = [
  T('first-game', 'play', 'bronze', 'First Puck', 'Finish an online Squareless game, win or lose.', 'games'),
  T('games-10', 'play', 'bronze', 'Regular', 'Finish 10 online games.', 'games', 10),
  T('games-500', 'play', 'gold', 'Lives Here', 'Finish 500 online games.', 'games', 500),
  T('draw', 'play', 'bronze', 'Handshake', 'Draw an online game.', 'draws'),
  T('long', 'play', 'silver', 'Long Haul', 'Finish an online game of 120 launches or more.', 'longest', 120),
  T('friend', 'play', 'bronze', 'Company', 'Make a friend on the site.', 'friends'),
  T('friend-games', 'play', 'silver', 'Game Night', 'Play 10 games with friends.', 'friendGames', 10),

  T('wins-10', 'win', 'bronze', 'Ten Down', 'Win 10 online games.', 'wins', 10),
  T('wins-50', 'win', 'silver', 'Half a Hundred', 'Win 50 online games.', 'wins', 50),
  T('wins-200', 'win', 'gold', 'Puck Royalty', 'Win 200 online games.', 'wins', 200),
  T('both-ways', 'win', 'silver', 'Both Ways', 'Win a turn-based game and a real-time game.', 'modesWon', 2),
  T('run-3', 'win', 'bronze', 'Hat Trick', 'Win 3 online games in a row.', 'run', 3),

  T('mate', 'style', 'bronze', 'Nowhere to Go', 'Win by checkmate.', 'mates'),
  T('king', 'style', 'bronze', 'Crown Grab', 'Win by capturing the king.', 'kings'),
  T('flag', 'style', 'bronze', 'Clock Watcher', 'Win when the other side runs out of time.', 'flags'),
  T('quick', 'style', 'silver', 'Short and Sweet', 'Win by checkmate or by taking the king within 16 launches, both sides counted.', 'quick'),
  T('no-queen', 'style', 'silver', 'Queen Stays Home', 'Win a turn-based game without launching your queen.', 'noQueen'),
  T('comeback', 'style', 'silver', 'Never Out of It', 'Win an online game after being 4 points of material down.', 'comebacks'),
  T('save', 'style', 'bronze', 'Hold the Line', 'Draw an online game after being 4 points of material down.', 'saves'),

  T('streak-3', 'days', 'bronze', 'Habit Forming', 'Play on 3 days in a row (freezes count).', 'streak', 3),
  T('streak-7', 'days', 'silver', 'Week Strong', 'Play on 7 days in a row.', 'streak', 7),
  T('streak-30', 'days', 'gold', 'Fixture', 'Play on 30 days in a row.', 'streak', 30),
  T('daily-1', 'days', 'bronze', 'Morning Paper', 'Solve a daily puzzle.', 'daily'),
  T('daily-first', 'days', 'silver', 'First Look', 'Solve the daily puzzle on your first try.', 'dailyFirst'),
  T('daily-30', 'days', 'gold', 'Thirty Mornings', 'Solve 30 daily puzzles.', 'daily', 30),
  T('puzzle-1', 'days', 'bronze', 'Lightbulb', 'Solve a puzzle.', 'puzzles'),
  T('puzzle-25', 'days', 'silver', 'Sharp Eye', 'Solve 25 puzzles.', 'puzzles', 25),
  T('puzzle-100', 'days', 'gold', 'Puzzle Box', 'Solve 100 puzzles.', 'puzzles', 100),

  T('story-1', 'story', 'bronze', 'Once Upon a Board', 'Beat a story opponent.', 'story'),
  T('story-10', 'story', 'silver', 'Page Turner', 'Beat 10 story opponents.', 'story', 10),
  T('story-chapter', 'story', 'silver', 'Chapter Closed', 'Beat every opponent in a story chapter.', 'chapters'),
  T('story-all', 'story', 'gold', 'The End', 'Beat every story opponent.', 'story', null), // goal: every opponent there is

  T('ladder-knight', 'compete', 'bronze', 'Saddled Up', 'Reach Knight on a season ladder.', 'ladder', 1),
  T('ladder-rook', 'compete', 'silver', 'Castle Walls', 'Reach Rook on a season ladder.', 'ladder', 3),
  T('ladder-king', 'compete', 'gold', 'Top of the Ladder', 'Reach King on a season ladder.', 'ladder', 5),
  T('arena', 'compete', 'bronze', 'Into the Arena', 'Play a game in a tournament.', 'arenas'),
  T('arena-podium', 'compete', 'silver', 'Podium', 'Finish a tournament in the top three.', 'podiums'),
  T('arena-win', 'compete', 'gold', 'Champion', 'Win a tournament.', 'arenaWins'),
  T('boss-hit', 'compete', 'bronze', 'First Strike', 'Hurt the weekly boss.', 'bossHits'),
  T('boss-down', 'compete', 'silver', 'Giant Felled', 'Hurt a weekly boss in a week it was beaten.', 'bossDowns'),
  // one per title, in the order of site/avatars.js; titlesOf says whether it is won and how far along you are
  ...AV.TITLES.map(x => Object.assign(T('title-' + x.id, 'titles', TITLE_METAL[x.id] || 'silver', x.name, x.how.replace(/\.?$/, '.') + ' Then you can wear the title.', 'title:' + x.id), { title: x.id })),
];
const BY_ID = Object.fromEntries(TROPHIES.map(t => [t.id, t]));
const MIN_MOVES = 4; // a game counts once both sides have launched about twice (server/quests.js wasPlayed), not join and resign
const MAX_GAMES = 5000;

let storyCache = null;
// every story opponent and chapter, from the same pack server/progress.js plays (loaded the first time it is asked for)
function story(){
  if (storyCache) return storyCache;
  try {
    const PACK = require('../site/content-pack.js');
    const chapters = PACK.story.chapters.map(ch => ch.opponents.map(o => o.id)).filter(c => c.length);
    storyCache = { chapters, total: chapters.reduce((n, c) => n + c.length, 0) };
  } catch (e) { storyCache = { chapters: [], total: 0 }; }
  return storyCache;
}
const goalOf = t => t.goal === null ? Math.max(1, story().total) : t.goal;

const one = (db, sql, ...a) => { try { const r = db.prepare(sql).get(...a); return r ? Object.values(r)[0] || 0 : 0; } catch (e) { return 0; } };
const parse = s => { try { const v = s && JSON.parse(s); return Array.isArray(v) ? v : null; } catch (e) { return null; } };

// Everything the trophies are measured by, for one account. Each part reads one table, and a missing table reads as 0.
function metrics(db, uid, now = Date.now()){
  const m = { games: 0, wins: 0, draws: 0, longest: 0, modesWon: 0, run: 0, mates: 0, kings: 0, flags: 0, quick: 0, noQueen: 0, comebacks: 0, saves: 0 };
  const rows = db.prepare(`SELECT * FROM (SELECT * FROM games WHERE (white_id = ? OR black_id = ?) AND move_count >= ? ORDER BY ended_at DESC LIMIT ${MAX_GAMES}) ORDER BY ended_at`).all(uid, uid, MIN_MOVES);
  const modes = new Set(); let run = 0;
  for (const g of rows){ // oldest first, so the run of wins is in order
    const side = g.white_id === uid ? 'w' : 'b', win = g.winner === side, draw = g.winner === 'draw', how = endingOf(g.reason);
    m.games++; m.longest = Math.max(m.longest, g.move_count);
    if (draw) m.draws++;
    run = win ? run + 1 : 0; m.run = Math.max(m.run, run);
    if (!win) continue;
    m.wins++; modes.add(g.mode);
    if (how === 'mate') m.mates++;
    if (how === 'king') m.kings++;
    if (how === 'time') m.flags++;
    if ((how === 'mate' || how === 'king') && g.move_count <= 16) m.quick++;
    const moves = g.mode === 'turns' ? parse(g.moves) : null; // only turn games keep their launches
    if (moves){
      const mine = moves.filter(x => x.s === side && x.r && x.r.k === 'l');
      if (mine.length >= 2 && !mine.some(x => kindOf(x.r.i) === 'q')) m.noQueen++;
    }
  }
  m.modesWon = modes.size;
  // a comeback or a save is in the card after the game (server/quests.js momentOf), kept for a week
  for (const r of db.prepare('SELECT data FROM game_notes WHERE user_id = ?').all(uid)){
    let n = null; try { n = JSON.parse(r.data); } catch (e) {}
    if (!n || !n.moment) continue;
    if (n.moment.type === 'comeback') m.comebacks++;
    if (n.moment.type === 'save') m.saves++;
  }
  m.friends = one(db, 'SELECT COUNT(*) FROM friends WHERE (requester_id = ? OR addressee_id = ?) AND accepted_at IS NOT NULL', uid, uid);
  m.friendGames = one(db, "SELECT COUNT(DISTINCT ref) FROM play_events WHERE user_id = ? AND kind = 'friend'", uid);
  try { m.streak = streakOf(daysPlayed(db, uid), siteDay(now)).best; } catch (e) { m.streak = 0; }
  m.daily = one(db, "SELECT COUNT(*) FROM daily_results WHERE user_id = ? AND status = 'solved'", uid);
  m.dailyFirst = one(db, "SELECT COUNT(*) FROM daily_results WHERE user_id = ? AND status = 'solved' AND marks = 'g'", uid);
  m.puzzles = one(db, 'SELECT COUNT(*) FROM puzzle_solves WHERE user_id = ?', uid);
  const beaten = new Set(db.prepare('SELECT opponent_id FROM story_wins WHERE user_id = ?').all(uid).map(r => r.opponent_id));
  const S = story();
  m.story = S.total ? [...beaten].filter(id => S.chapters.some(c => c.includes(id))).length : beaten.size;
  m.chapters = S.chapters.filter(c => c.every(id => beaten.has(id))).length;
  const peak = one(db, 'SELECT MAX(peak) FROM ladder WHERE user_id = ?', uid);
  m.ladder = peak > 0 ? LADDER.rankOf(peak).tier : 0;
  m.arenas = one(db, 'SELECT COUNT(*) FROM tournament_players WHERE user_id = ? AND games > 0', uid);
  m.podiums = one(db, 'SELECT COUNT(*) FROM tournament_players WHERE user_id = ? AND place BETWEEN 1 AND 3 AND games > 0', uid);
  m.arenaWins = one(db, 'SELECT COUNT(*) FROM tournament_players WHERE user_id = ? AND place = 1 AND games > 0', uid);
  m.bossHits = one(db, 'SELECT COUNT(*) FROM boss_fighters WHERE user_id = ? AND damage > 0', uid);
  m.titleGoal = {};
  try {
    for (const [id, x] of Object.entries(titlesOf(db, { id: uid }))){ m['title:' + id] = x.won ? 1 : 0; m['titleHave:' + id] = x.n; m.titleGoal[id] = x.need; }
  } catch (e) { console.warn('trophies: titles', e); }
  m.bossDowns = one(db, 'SELECT COUNT(*) FROM boss_fighters f JOIN boss_weeks w ON w.week = f.week WHERE f.user_id = ? AND f.damage > 0 AND w.beaten_at IS NOT NULL', uid);
  return m;
}

// Saves every trophy the record now earns and returns the new ones' ids. Earned trophies are never taken away.
function check(db, uid, now = Date.now()){
  if (!uid) return [];
  const m = metrics(db, uid, now), have = new Set(db.prepare('SELECT trophy_id FROM trophies WHERE user_id = ?').all(uid).map(r => r.trophy_id));
  const add = TROPHIES.filter(t => !have.has(t.id) && (m[t.key] || 0) >= goalOf(t)).map(t => t.id);
  if (add.length) tx(db, () => {
    const put = db.prepare('INSERT OR IGNORE INTO trophies (user_id, trophy_id, earned_at) VALUES (?, ?, ?)');
    for (const id of add) put.run(uid, id, now);
  });
  return add;
}
// for callers where a fault here must never break what the player was doing
function checkSafe(db, uid, now){ try { return check(db, uid, now); } catch (e) { console.warn('trophies', e); return []; } }

const owned = (db, uid) => uid ? db.prepare('SELECT trophy_id, earned_at, seen_at, pinned FROM trophies WHERE user_id = ?').all(uid).filter(r => BY_ID[r.trophy_id]) : [];
// how many accounts hold each trophy (simulated players are never counted)
const ownersOf = db => Object.fromEntries(db.prepare('SELECT t.trophy_id AS id, COUNT(*) AS n FROM trophies t JOIN users u ON u.id = t.user_id WHERE u.is_bot = 0 GROUP BY t.trophy_id').all().map(r => [r.id, r.n]));
const pinnedOf = rows => rows.filter(r => r.pinned > 0).sort((a, b) => a.pinned - b.pinned).map(r => r.trophy_id);
const brief = t => Object.assign({ id: t.id, group: t.group, name: t.name, text: t.text, tier: t.tier }, t.title ? { title: t.title } : {});

function view(db, uid, now){
  const m = uid ? metrics(db, uid, now) : null, mine = Object.fromEntries(owned(db, uid).map(r => [r.trophy_id, r])), owners = ownersOf(db);
  const list = TROPHIES.map(t => {
    const r = mine[t.id], goal = t.title ? (m && m.titleGoal[t.title]) || 1 : goalOf(t), now = t.title ? m && m['titleHave:' + t.title] : m && m[t.key];
    return Object.assign(brief(t), { goal, level: t.level, have: r ? goal : Math.min(goal, Math.max(0, now || 0)), earned: r ? r.earned_at : null,
      fresh: !!r && !r.seen_at, pinned: r ? r.pinned : 0, owners: owners[t.id] || 0 });
  });
  return { signedIn: !!uid, total: TROPHIES.length, earned: list.filter(t => t.earned).length, groups: GROUPS, trophies: list };
}

function trophiesRouter(db, now = Date.now){
  const r = express.Router();
  const bad = (res, code, error) => res.status(code).json({ error });

  r.get('/trophies', (req, res) => {
    const uid = req.user && req.user.id, t = now();
    if (uid) checkSafe(db, uid, t);
    res.json(view(db, uid, t));
  });

  r.post('/trophies/seen', requireUser, (req, res) => {
    const uid = req.user.id, t = now();
    checkSafe(db, uid, t);
    const rows = db.prepare('SELECT trophy_id FROM trophies WHERE user_id = ? AND seen_at IS NULL ORDER BY earned_at, trophy_id').all(uid).filter(x => BY_ID[x.trophy_id]);
    if (rows.length) db.prepare('UPDATE trophies SET seen_at = ? WHERE user_id = ? AND seen_at IS NULL').run(t, uid);
    res.json({ seen: rows.map(x => { const b = BY_ID[x.trophy_id]; return { id: b.id, name: b.name, tier: b.tier }; }) });
  });

  r.post('/trophies/pin', requireUser, (req, res) => {
    const uid = req.user.id, ids = (req.body || {}).ids;
    if (!Array.isArray(ids) || ids.length > 3 || ids.some(x => typeof x !== 'string')) return bad(res, 400, 'Pick up to three trophies.');
    checkSafe(db, uid, now());
    const pick = [...new Set(ids)], have = new Set(owned(db, uid).map(x => x.trophy_id));
    if (pick.some(id => !have.has(id))) return bad(res, 400, 'You can only show trophies you have earned.');
    tx(db, () => {
      db.prepare('UPDATE trophies SET pinned = 0 WHERE user_id = ?').run(uid);
      const put = db.prepare('UPDATE trophies SET pinned = ? WHERE user_id = ? AND trophy_id = ?');
      pick.forEach((id, i) => put.run(i + 1, uid, id));
    });
    res.json({ pinned: pick });
  });

  // anyone's profile: the same rules for every player, so a profile never says which players are simulated
  r.get('/trophies/of/:name', (req, res) => {
    const u = community.lookupUser(db, req.params.name);
    if (!u) return bad(res, 404, 'No such player.');
    checkSafe(db, u.id, now());
    const rows = owned(db, u.id).sort((a, b) => b.earned_at - a.earned_at || a.trophy_id.localeCompare(b.trophy_id));
    res.json({ username: u.username, total: TROPHIES.length, earned: rows.map(x => Object.assign(brief(BY_ID[x.trophy_id]), { earned: x.earned_at })), pinned: pinnedOf(rows) });
  });
  return r;
}

module.exports = { trophiesRouter, check, checkSafe, metrics, view, TROPHIES, GROUPS, BY_ID, goalOf, MIN_MOVES };
