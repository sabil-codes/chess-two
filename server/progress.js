// Story mode and the battle pass: the factory's content (site/content-pack.js, built from content/) made playable.
//   GET  /api/story                    { beaten: [opponent id], open: [opponent id], coins } (guests: nothing beaten)
//   POST /api/story/:id/start          signed in: a ticket for one game against that opponent (it must be open)
//   POST /api/story/:id/win {ticket}   signed in: record the win; the first win pays Coins and battle pass XP, and
//                                      beating a chapter's last opponent gives that chapter's kit and intro
//   GET  /api/battlepass               { season, xp, tier, premium, claimed, tiers (with made: false for rewards not made yet) }
//   POST /api/battlepass/premium       buy the season's premium track with Coins
//   POST /api/battlepass/claim {tier, track}   claim a reached tier's reward ('free' or 'premium')
// The computer plays on the player's own page, so the server can't watch a story game. The ticket keeps it honest
// enough for a game among friends: a win needs a ticket from at least MIN_GAME_MS earlier, and each ticket works once.
'use strict';
const express = require('express');
const crypto = require('node:crypto');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const { addCoins } = require('./shop.js');
const PACK = require('../site/content-pack.js');
const PERKS = require('../site/perks.js');
const KITS = require('../site/kits.js');

const SITE = PACK.site || {}, STORY = SITE.story || {}, BPS = SITE.battlepass || {};
const MIN_GAME_MS = 20000, TICKET_MS = 3 * 3600 * 1000, MAX_TICKETS = 5;
const LADDER = []; // every opponent in order, with its chapter
for (const ch of PACK.story.chapters) ch.opponents.forEach((o, i) => LADDER.push({ o, ch, last: i === ch.opponents.length - 1 }));
const byId = Object.assign(Object.create(null), Object.fromEntries(LADDER.map(x => [x.o.id, x])));
const SEASON = PACK.battlepass[BPS.season] || null;

const coinsFor = o => Math.round((STORY.coinsPerWin || 40) + (o.rating || 0) * (STORY.coinsPerRating || 0.05));
const beatenOf = (db, uid) => uid ? db.prepare('SELECT opponent_id FROM story_wins WHERE user_id = ?').all(uid).map(r => r.opponent_id) : [];
// the ladder opens one opponent at a time: the first one, and every one after a beaten one. A chapter marked always
// (the Boss round with the site's parody rivals) is open from the start and sits outside that chain.
function openOf(beaten){
  const set = new Set(beaten), open = [], chain = LADDER.filter(x => !x.ch.always);
  LADDER.forEach(x => { if (x.ch.always) open.push(x.o.id); });
  chain.forEach((x, i) => { if (i === 0 || set.has(chain[i - 1].o.id) || set.has(x.o.id)) open.push(x.o.id); });
  return open;
}

// ---- battle pass XP ----
const tierOf = xp => SEASON ? SEASON.tiers.filter(t => xp >= t.xp).reduce((m, t) => Math.max(m, t.n), 0) : 0;
function bpRow(db, uid){
  if (!SEASON) return null;
  db.prepare('INSERT OR IGNORE INTO bp_progress (user_id, season, xp, premium) VALUES (?, ?, 0, 0)').run(uid, SEASON.season.id);
  return db.prepare('SELECT xp, premium FROM bp_progress WHERE user_id = ? AND season = ?').get(uid, SEASON.season.id);
}
// adds XP for one event (source: onlineWin, onlineGame, puzzle, storyWin; boost, quest and daily carry their own amount). Puzzles count PUZZLE_PER_DAY a day.
// Returns the XP added (0 when capped or there is no season). Call inside a transaction or on its own.
const OWN_AMOUNT = new Set(['boost', 'quest', 'daily']);
function addXp(db, uid, source, ref){
  if (!SEASON || !uid) return 0;
  const X = BPS.xp || {}, amount = OWN_AMOUNT.has(source) ? Math.max(0, Math.trunc(ref)) : Math.trunc(X[source] || 0);
  if (!amount) return 0;
  if (source === 'puzzle'){
    const day = Date.now() - 24 * 3600 * 1000;
    const n = db.prepare("SELECT COUNT(*) AS n FROM bp_xp_log WHERE user_id = ? AND season = ? AND source = 'puzzle' AND created_at > ?").get(uid, SEASON.season.id, day).n;
    if (n >= (X.puzzlePerDay || 5)) return 0;
  }
  bpRow(db, uid);
  db.prepare('UPDATE bp_progress SET xp = xp + ? WHERE user_id = ? AND season = ?').run(amount, uid, SEASON.season.id);
  db.prepare('INSERT INTO bp_xp_log (user_id, season, source, ref, amount, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid, SEASON.season.id, source, String(ref ?? ''), amount, Date.now());
  return amount;
}
// what a reward gives, and whether it exists yet: a perk id, a kit, Coins or XP. Rewards the factory only imagined
// (existing: false, nothing in the Shop by that id) wait until someone makes them.
function rewardPerk(r){
  if (!r) return null;
  if (r.type === 'coins') return { coins: r.amount };
  if (r.type === 'xp-boost') return { xp: r.amount };
  const pre = { gear: 'gear-', emote: '', intro: 'intro-', board: 'board-', skin: 'skin-' }[r.type];
  const id = r.existing ? r.id : (pre === undefined ? r.id : pre + r.id);
  if (r.type === 'kit') return KITS.kitMap[r.id] ? { kit: r.id } : null;
  return PERKS.perkMap[id] ? { perk: id } : null;
}
// gives a perk or kit (owned_perks / owned_kits and the users copies), as the Shop does after a purchase
function grant(db, uid, g){
  const u = db.prepare('SELECT perks, owned_kits FROM users WHERE id = ?').get(uid), now = Date.now();
  const list = v => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  if (g.perk){
    db.prepare('INSERT OR IGNORE INTO owned_perks (user_id, perk_id, purchased_at) VALUES (?, ?, ?)').run(uid, g.perk, now);
    const p = list(u.perks); if (!p.includes(g.perk)){ p.push(g.perk); db.prepare('UPDATE users SET perks = ? WHERE id = ?').run(JSON.stringify(p.sort()), uid); }
  }
  if (g.kit){
    db.prepare('INSERT OR IGNORE INTO owned_kits (user_id, kit_id, purchased_at) VALUES (?, ?, ?)').run(uid, g.kit, now);
    const k = list(u.owned_kits); if (!k.includes(g.kit)){ k.push(g.kit); db.prepare('UPDATE users SET owned_kits = ? WHERE id = ?').run(JSON.stringify(k), uid); }
  }
  if (g.coins) addCoins(db, uid, g.coins, 'reward');
  if (g.xp) addXp(db, uid, 'boost', g.xp);
}

function progressRouter(db, opts = {}){
  const r = express.Router(), tickets = new Map(), minMs = opts.storyMinMs ?? MIN_GAME_MS;
  const bad = (res, code, error, extra) => res.status(code).json(Object.assign({ error }, extra));

  r.get('/story', (req, res) => {
    const beaten = beatenOf(db, req.user && req.user.id);
    res.json({ beaten, open: openOf(beaten), signedIn: !!req.user, coins: Object.fromEntries(LADDER.map(x => [x.o.id, coinsFor(x.o)])),
      rewards: SITE.chapterRewards || {} });
  });

  r.post('/story/:id/start', requireUser, (req, res) => {
    const x = byId[req.params.id];
    if (!x) return bad(res, 404, 'No such story opponent.');
    if (!openOf(beatenOf(db, req.user.id)).includes(x.o.id)) return bad(res, 400, 'Beat the opponents before this one first.', { code: 'locked' });
    const now = Date.now();
    const mine = []; // a player can have MAX_TICKETS games open; starting another gives up the oldest
    for (const [k, t] of tickets) if (now - t.at > TICKET_MS) tickets.delete(k); else if (t.uid === req.user.id) mine.push(k);
    while (mine.length >= MAX_TICKETS) tickets.delete(mine.shift());
    const ticket = crypto.randomBytes(12).toString('hex');
    tickets.set(ticket, { uid: req.user.id, id: x.o.id, at: now });
    res.json({ ticket });
  });

  r.post('/story/:id/win', requireUser, (req, res) => {
    const x = byId[req.params.id], t = tickets.get(String((req.body || {}).ticket || ''));
    if (!x) return bad(res, 404, 'No such story opponent.');
    if (!t || t.uid !== req.user.id || t.id !== x.o.id) return bad(res, 400, 'That game was not started from story mode.', { code: 'no_ticket' });
    if (Date.now() - t.at < minMs) return bad(res, 400, 'That game was too short to count.', { code: 'too_short' });
    tickets.delete(String(req.body.ticket));
    const out = tx(db, () => {
      if (db.prepare('SELECT 1 FROM story_wins WHERE user_id = ? AND opponent_id = ?').get(req.user.id, x.o.id)) return { first: false };
      const coins = coinsFor(x.o);
      db.prepare('INSERT INTO story_wins (user_id, opponent_id, won_at, coins) VALUES (?, ?, ?, ?)').run(req.user.id, x.o.id, Date.now(), coins);
      addCoins(db, req.user.id, coins, 'story:' + x.o.id);
      const xp = addXp(db, req.user.id, 'storyWin', x.o.id);
      const got = { first: true, coins, xp, kit: null, intro: null, chapterDone: false };
      if (x.last){ // the chapter's last opponent: its kit and intro
        const cr = (SITE.chapterRewards || {})[x.ch.id] || {};
        got.chapterDone = true;
        if (cr.kit && KITS.kitMap[cr.kit]){ grant(db, req.user.id, { kit: cr.kit }); got.kit = { id: cr.kit, name: KITS.kitMap[cr.kit].name }; }
        if (cr.intro && PERKS.perkMap['intro-' + cr.intro]){ grant(db, req.user.id, { perk: 'intro-' + cr.intro }); got.intro = { id: cr.intro, name: PERKS.perkMap['intro-' + cr.intro].name }; }
      }
      return got;
    });
    out.quests = require('./quests.js').trackSafe(db, req.user.id, [['story', x.o.id]]);
    const beaten = beatenOf(db, req.user.id);
    res.json(Object.assign({ status: 'won', opponent: x.o.id, beaten, open: openOf(beaten),
      balance: db.prepare('SELECT coins FROM users WHERE id = ?').get(req.user.id).coins }, out));
  });

  // ---- battle pass ----
  const tierView = (t, claimed, premium, xp) => ['free', 'premium'].reduce((o, track) => {
    const rw = t[track];
    o[track] = rw ? Object.assign({}, rw, { made: !!rewardPerk(rw), claimed: claimed.has(t.n + ':' + track),
      ready: xp >= t.xp && (track === 'free' || premium) && !!rewardPerk(rw) && !claimed.has(t.n + ':' + track) }) : null;
    return o;
  }, { n: t.n, xp: t.xp });
  r.get('/battlepass', (req, res) => {
    if (!SEASON) return res.json({ season: null });
    const row = req.user ? bpRow(db, req.user.id) : { xp: 0, premium: 0 };
    const claimed = new Set(req.user ? db.prepare('SELECT tier, track FROM bp_claims WHERE user_id = ? AND season = ?').all(req.user.id, SEASON.season.id).map(c => c.tier + ':' + c.track) : []);
    res.json({ season: SEASON.season, features: SEASON.features, signedIn: !!req.user, xp: row.xp, tier: tierOf(row.xp), premium: !!row.premium,
      premiumPrice: BPS.premiumPrice || 500, earn: BPS.xp || {}, tiers: SEASON.tiers.map(t => tierView(t, claimed, !!row.premium, row.xp)) });
  });
  r.post('/battlepass/premium', requireUser, (req, res) => {
    if (!SEASON) return bad(res, 404, 'No season is running.');
    const price = BPS.premiumPrice || 500;
    const out = tx(db, () => {
      const row = bpRow(db, req.user.id);
      if (row.premium) return { status: 'owned' };
      if (addCoins(db, req.user.id, -price, 'battlepass:' + SEASON.season.id) === null) return { short: true };
      db.prepare('UPDATE bp_progress SET premium = 1 WHERE user_id = ? AND season = ?').run(req.user.id, SEASON.season.id);
      return { status: 'purchased' };
    });
    const coins = db.prepare('SELECT coins FROM users WHERE id = ?').get(req.user.id).coins;
    if (out.short) return bad(res, 400, `Not enough Coins: the premium pass costs ${price} and you have ${coins}.`, { code: 'insufficient_coins', price, coins });
    res.json({ status: out.status, coins });
  });
  r.post('/battlepass/claim', requireUser, (req, res) => {
    if (!SEASON) return bad(res, 404, 'No season is running.');
    const n = Number((req.body || {}).tier), track = (req.body || {}).track;
    const t = SEASON.tiers.find(x => x.n === n);
    if (!t || (track !== 'free' && track !== 'premium') || !t[track]) return bad(res, 400, 'No such reward.');
    const g = rewardPerk(t[track]);
    if (!g) return bad(res, 400, `${t[track].name} is still being made. It stays yours to claim once it's ready.`, { code: 'not_made' });
    const out = tx(db, () => {
      const row = bpRow(db, req.user.id);
      if (row.xp < t.xp) return { err: `Tier ${n} needs ${t.xp} XP; you have ${row.xp}.` };
      if (track === 'premium' && !row.premium) return { err: 'Unlock the premium track to claim this.' };
      const info = db.prepare('INSERT OR IGNORE INTO bp_claims (user_id, season, tier, track, reward, claimed_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(req.user.id, SEASON.season.id, n, track, JSON.stringify(t[track]), Date.now());
      if (!info.changes) return { status: 'claimed already' };
      grant(db, req.user.id, g);
      return { status: 'claimed' };
    });
    if (out.err) return bad(res, 400, out.err);
    res.json(Object.assign(out, { reward: t[track], coins: db.prepare('SELECT coins FROM users WHERE id = ?').get(req.user.id).coins }));
  });
  return r;
}

module.exports = { progressRouter, addXp, grant, openOf, LADDER, MIN_GAME_MS, rewardPerk };
