// Shop: piece kits bought with Coins, the in-game currency.
//   GET  /api/shop/catalog        public: currency, kits, Coin packs, Battle Pass teaser
//   GET  /api/shop/wallet         signed in: { coins, points }
//   GET  /api/shop/kits           signed in: kits with owned flags + the user's wallet/owned/equipped
//   POST /api/shop/buy            { kitId } spend Coins on a kit (auto-equips)
//   POST /api/shop/equip          { kitId } equip a kit you own
//   POST /api/shop/packs/:id/buy  not available yet: answers 501 "Coming soon" and grants nothing
//   GET  /api/shop/perks          signed in: perks (emotes, intros, boards, skins, gear, bundles) with owned flags, the wallet,
//                                 what is equipped, the avatar, online wins and the tier they unlock
//   POST /api/shop/perks/buy      { perkId } spend Coins on a perk or a bundle (a new intro, board or bundle kit is equipped)
//   POST /api/shop/intro          { introId } equip an intro you own ('' for none)
//   POST /api/shop/board          { boardId } equip a board you own ('' or 'classic' for the free one)
//   GET  /api/me/buddy            signed in: { buddy, perks, emotes, wins, tier }   POST /api/me/buddy { buddy } save your avatar
// Coins come from story mode wins and the Battle Pass (server/progress.js); Coin packs (real money) are not set up, and
// the owner can grant test Coins with `node tools/admin.js grant-coins <user> <n>`. Puzzle/game points are a separate score.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const KITS = require('../site/kits.js');
const PERKS = require('../site/perks.js');
const CH = require('../site/characters.js');
const AV = require('../site/avatars.js');
const BOARDS = require('../site/boards.js');
const { winsOf, hasTitle } = require('./tiers.js'); // online wins, tiers and titles

const CURRENCY = { id: 'coins', name: 'Coins', singular: 'Coin' };

// Coin packs: shown in the shop, not purchasable until payments exist.
const COIN_PACKS = [
  { id: 'pouch', name: 'Pouch of Coins', coins: 500,  bonus: 0,    priceLabel: '$4.99' },
  { id: 'stack', name: 'Stack of Coins', coins: 1200, bonus: 100,  priceLabel: '$9.99',  tag: 'Popular' },
  { id: 'chest', name: 'Chest of Coins', coins: 2800, bonus: 300,  priceLabel: '$19.99' },
  { id: 'vault', name: 'Vault of Coins', coins: 6500, bonus: 1000, priceLabel: '$39.99', tag: 'Best value' },
].map(p => Object.assign({ available: false, status: 'coming_soon' }, p));

const BATTLE_PASS = {
  id: 'season-1', name: 'Battle Pass · Season 1', available: true, status: 'live', url: '/battlepass',
  blurb: 'Win online games, beat story opponents and solve puzzles to climb 30 tiers of Coins, gear, emotes, boards and intros.',
};

const kitView = k => ({ id: k.id, name: k.name, price: k.price, currency: CURRENCY.id });
const perkView = p => ({ id: p.id, kind: p.kind, name: p.name, price: p.price, icon: p.icon, blurb: p.blurb, needs: p.needs || null,
  skin: p.skin || null, gear: p.gear || null, slot: p.slot || null, board: p.board || null, items: p.items || null,
  parody: !!p.parody, currency: CURRENCY.id });

function parseOwned(v){
  if (Array.isArray(v)) return v;
  try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

// Adds delta (may be negative) to a user's Coins and logs it in coin_ledger. Never goes below 0:
// returns the new balance, or null if the user doesn't exist or can't afford it. Call inside a transaction.
function addCoins(db, userId, delta, reason){
  delta = Math.trunc(Number(delta));
  if (!Number.isFinite(delta)) throw new Error('Amount must be a whole number.');
  const info = db.prepare('UPDATE users SET coins = coins + ? WHERE id = ? AND coins + ? >= 0').run(delta, userId, delta);
  if (!info.changes) return null;
  const after = db.prepare('SELECT coins FROM users WHERE id = ?').get(userId).coins;
  db.prepare('INSERT INTO coin_ledger (user_id, delta, reason, balance_after, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, delta, String(reason || ''), after, Date.now());
  return after;
}

// The perks a user owns, from the owned_perks table and the users.perks copy (old ids mapped to new ones).
function perksOf(db, u){
  const set = new Set(parseOwned(u && u.perks));
  if (u && u.id) for (const row of db.prepare('SELECT perk_id FROM owned_perks WHERE user_id = ?').all(u.id)) set.add(row.perk_id);
  for (const id of [...set]) if (PERKS.LEGACY[id]) set.add(PERKS.LEGACY[id]);
  return [...set].filter(id => PERKS.perkMap[id]).sort();
}
// Simulated players' tier comes from their own game history, so their outfits look earned.
const botWins = u => Math.floor(((u.games_turns || 0) + (u.games_realtime || 0)) * 0.5);
const botTier = u => AV.tierFor(botWins(u));
// What everyone sees for this player: an avatar spec (site/avatars.js). Everyone has one: the Chud set to start,
// the tier their online wins earned, and only skins and gear they own.
function buddyLook(db, u){
  if (!u) return null;
  if (u.is_bot){ // simulated players: a look from their name, mostly in the Chud's tattered clothes;
    // about one in four wears a parody character's skin, a few show off the outfit their rating has earned
    const h = [...String(u.username)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const spec = AV.specFor(u.username, h % 5 === 1 ? botTier(u) : 0);
    spec.rank = AV.rankOf(botWins(u)).step;
    if (h % 4 === 0) spec.skin = ['magnum', 'checkcaru', 'danny', 'ray'][(h >>> 3) % 4];
    return spec;
  }
  const owned = perksOf(db, u), wins = winsOf(db, u), max = AV.tierFor(wins);
  let saved = null;
  try { saved = u.buddy ? JSON.parse(u.buddy) : null; } catch (e) { saved = null; }
  // avatars saved before hair, faces and tones could be picked held made-up values for them: those people keep the face
  // and hair they have been seeing
  if (saved && !saved.v) saved = Object.assign({}, saved, { hair: 'natural', hairColor: '' });
  // a new player, and anyone who chose to, wears the newest outfit they've earned
  const auto = !saved || saved.follow === true;
  const src = saved || Object.assign(AV.specFor(u.username, max), { hair: 'natural', hairColor: '', iris: '', face: {} });
  const spec = AV.sanitize(auto ? Object.assign({}, src, { tier: max }) : src, owned, max, wins);
  if (!saved) spec.follow = true;
  spec.rank = AV.rankOf(wins).step;
  return spec;
}
// the emotes this player may send now
function emotesOf(db, u){
  if (!u) return [];
  if (u.is_bot) return CH.allowedEmotes([], '');
  const look = buddyLook(db, u);
  return CH.allowedEmotes(perksOf(db, u), look && look.skin);
}

function shopRouter(db){
  const r = express.Router();
  // only real ids: a plain object also answers to names like 'constructor'
  const own = m => Object.assign(Object.create(null), m);
  const kitMap = own(KITS.kitMap), perkMap = own(PERKS.perkMap);
  const bad = (res, code, error, extra) => res.status(code).json(Object.assign({ error }, extra));
  const fresh = id => db.prepare('SELECT id, coins, points, owned_kits, equipped_kit FROM users WHERE id = ?').get(id);

  function ownedFor(u){
    const set = new Set(['classic']);
    for (const row of db.prepare('SELECT kit_id FROM owned_kits WHERE user_id = ?').all(u.id)) set.add(row.kit_id);
    for (const k of parseOwned(u.owned_kits)) set.add(k);
    if (u.equipped_kit) set.add(u.equipped_kit);
    return [...set].filter(k => kitMap[k]).sort();
  }

  r.get('/shop/catalog', (req, res) => {
    res.json({ currency: CURRENCY, kits: KITS.kits.map(kitView), perks: PERKS.PERKS.map(perkView), packs: COIN_PACKS, battlePass: BATTLE_PASS });
  });

  r.get('/shop/wallet', requireUser, (req, res) => {
    const u = fresh(req.user.id);
    res.json({ coins: u.coins, points: u.points, currency: CURRENCY });
  });

  r.get('/shop/kits', requireUser, (req, res) => {
    const u = fresh(req.user.id), owned = ownedFor(u);
    res.json({
      currency: CURRENCY,
      kits: KITS.kits.map(k => Object.assign(kitView(k), { owned: owned.includes(k.id) })),
      user: { coins: u.coins, balance: u.coins, points: u.points, owned, equipped: u.equipped_kit || 'classic' },
    });
  });

  r.post('/shop/buy', requireUser, (req, res) => {
    const kitId = (req.body || {}).kitId;
    if (!kitId || typeof kitId !== 'string' || !kitMap[kitId]) return bad(res, 400, 'Unknown or invalid kit.');
    const kit = kitMap[kitId];
    if (kit.price <= 0) return bad(res, 400, 'This kit is free and already yours.');
    const out = tx(db, () => {
      const u = fresh(req.user.id);
      if (ownedFor(u).includes(kitId)) return { status: 'owned', coins: u.coins };
      const after = u.coins >= kit.price ? addCoins(db, u.id, -kit.price, 'kit:' + kitId) : null;
      if (after === null) return { short: true, coins: u.coins };
      const owned = parseOwned(u.owned_kits);
      if (!owned.includes(kitId)) owned.push(kitId);
      db.prepare('INSERT OR IGNORE INTO owned_kits (user_id, kit_id, purchased_at) VALUES (?, ?, ?)').run(u.id, kitId, Date.now());
      db.prepare('UPDATE users SET owned_kits = ?, equipped_kit = ? WHERE id = ?').run(JSON.stringify(owned), kitId, u.id);
      return { status: 'purchased', coins: after };
    });
    if (out.short){
      const n = v => v.toLocaleString('en-US');
      return bad(res, 400, `Not enough Coins: ${kit.name} costs ${n(kit.price)} and you have ${n(out.coins)}.`,
        { code: 'insufficient_coins', price: kit.price, coins: out.coins, need: kit.price - out.coins });
    }
    res.json({ status: out.status, kitId, kit: kitView(kit), coins: out.coins, remainingBalance: out.coins });
  });

  r.post('/shop/equip', requireUser, (req, res) => {
    const kitId = (req.body || {}).kitId;
    if (!kitId || typeof kitId !== 'string' || !kitMap[kitId]) return bad(res, 400, 'Unknown or invalid kit.');
    if (!ownedFor(fresh(req.user.id)).includes(kitId)) return bad(res, 400, 'You do not own this kit.');
    db.prepare('UPDATE users SET equipped_kit = ? WHERE id = ?').run(kitId, req.user.id);
    res.json({ status: 'equipped', kitId });
  });

  // ---- perks: emotes, intros, boards, skins, gear, bundles ----
  const full = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const kitsOwned = u => ownedFor(u);
  const perkState = u => {
    const owned = perksOf(db, u), look = buddyLook(db, u), wins = winsOf(db, u);
    return { coins: u.coins, balance: u.coins, owned, kits: kitsOwned(u), equippedIntro: u.equipped_intro || '', equippedBoard: u.equipped_board || '',
      buddy: look, emotes: emotesOf(db, u), wins, tier: AV.tierFor(wins) };
  };
  // a bundle costs its price scaled by the share (by value) of its items you don't own yet
  const itemPrice = it => it.startsWith('kit:') ? (kitMap[it.slice(4)] ? kitMap[it.slice(4)].price : 0) : (PERKS.perkMap[it] ? PERKS.perkMap[it].price : 0);
  function bundleQuote(p, owned, kits){
    const has = it => it.startsWith('kit:') ? kits.includes(it.slice(4)) : owned.includes(it);
    const all = p.items.reduce((s, it) => s + itemPrice(it), 0), left = p.items.filter(it => !has(it));
    const leftValue = left.reduce((s, it) => s + itemPrice(it), 0);
    return { left, price: all ? Math.round(p.price * leftValue / all) : p.price };
  }

  r.get('/shop/perks', requireUser, (req, res) => {
    const u = full(req.user.id), st = perkState(u);
    res.json({ currency: CURRENCY, perks: PERKS.PERKS.map(p => {
      const v = Object.assign(perkView(p), { owned: st.owned.includes(p.id) });
      if (p.kind === 'bundle'){ const q = bundleQuote(p, st.owned, st.kits); v.owned = !q.left.length; v.price = q.price; v.fullPrice = p.price; }
      return v;
    }), user: st });
  });

  r.post('/shop/perks/buy', requireUser, (req, res) => {
    const perkId = (req.body || {}).perkId;
    if (!perkId || typeof perkId !== 'string' || !perkMap[perkId]) return bad(res, 400, 'Unknown or invalid perk.');
    const perk = perkMap[perkId];
    if (perk.pass) return bad(res, 400, `${perk.name} is a Battle Pass reward. Earn it on the Battle Pass page.`, { code: 'battle_pass' });
    if (perk.boss) return bad(res, 400, `${perk.name} can't be bought. Help beat its owner on the Boss page.`, { code: 'boss_reward' });
    let price = perk.price;
    const out = tx(db, () => {
      const u = full(req.user.id), owned = perksOf(db, u);
      let items = [perkId];
      if (perk.kind === 'bundle'){ const q = bundleQuote(perk, owned, kitsOwned(u)); items = q.left; price = q.price; if (!items.length) return { status: 'owned', coins: u.coins }; }
      else if (owned.includes(perkId)) return { status: 'owned', coins: u.coins };
      const after = u.coins >= price ? addCoins(db, u.id, -price, 'perk:' + perkId) : null;
      if (after === null) return { short: true, coins: u.coins };
      const now = Date.now(), kits = parseOwned(u.owned_kits);
      for (const it of items){
        if (it.startsWith('kit:')){
          const k = it.slice(4);
          db.prepare('INSERT OR IGNORE INTO owned_kits (user_id, kit_id, purchased_at) VALUES (?, ?, ?)').run(u.id, k, now);
          if (!kits.includes(k)) kits.push(k);
        } else {
          db.prepare('INSERT OR IGNORE INTO owned_perks (user_id, perk_id, purchased_at) VALUES (?, ?, ?)').run(u.id, it, now);
          if (!owned.includes(it)) owned.push(it);
        }
      }
      if (perk.kind === 'bundle') db.prepare('INSERT OR IGNORE INTO owned_perks (user_id, perk_id, purchased_at) VALUES (?, ?, ?)').run(u.id, perkId, now);
      db.prepare('UPDATE users SET perks = ?, owned_kits = ? WHERE id = ?').run(JSON.stringify(owned.sort()), JSON.stringify(kits), u.id);
      // what you just bought goes on: a new intro, board, kit (from a bundle)
      for (const it of items){
        const p = PERKS.perkMap[it];
        if (p && p.kind === 'intro') db.prepare('UPDATE users SET equipped_intro = ? WHERE id = ?').run(PERKS.introId(it), u.id);
        if (p && p.kind === 'board') db.prepare('UPDATE users SET equipped_board = ? WHERE id = ?').run(p.board, u.id);
        if (it.startsWith('kit:')) db.prepare('UPDATE users SET equipped_kit = ? WHERE id = ?').run(it.slice(4), u.id);
      }
      return { status: 'purchased', coins: after };
    });
    if (out.short){
      const n = v => v.toLocaleString('en-US');
      return bad(res, 400, `Not enough Coins: ${perk.name} costs ${n(price)} and you have ${n(out.coins)}.`,
        { code: 'insufficient_coins', price, coins: out.coins, need: price - out.coins });
    }
    res.json({ status: out.status, perkId, perk: perkView(perk), price, coins: out.coins, remainingBalance: out.coins, user: perkState(full(req.user.id)) });
  });

  r.post('/shop/intro', requireUser, (req, res) => {
    const introId = (req.body || {}).introId;
    if (introId === '' || introId === null){ db.prepare("UPDATE users SET equipped_intro = '' WHERE id = ?").run(req.user.id); return res.json({ status: 'equipped', introId: '' }); }
    const perkId = 'intro-' + introId;
    if (typeof introId !== 'string' || !PERKS.perkMap[perkId] || PERKS.perkMap[perkId].kind !== 'intro') return bad(res, 400, 'Unknown intro.');
    if (!perksOf(db, full(req.user.id)).includes(perkId)) return bad(res, 400, 'You do not own this intro.');
    db.prepare('UPDATE users SET equipped_intro = ? WHERE id = ?').run(introId, req.user.id);
    res.json({ status: 'equipped', introId });
  });

  r.post('/shop/board', requireUser, (req, res) => {
    const boardId = (req.body || {}).boardId;
    if (boardId === '' || boardId === 'classic'){ db.prepare("UPDATE users SET equipped_board = '' WHERE id = ?").run(req.user.id); return res.json({ status: 'equipped', boardId: '' }); }
    if (typeof boardId !== 'string' || !BOARDS.map[boardId]) return bad(res, 400, 'Unknown board.');
    if (!perksOf(db, full(req.user.id)).includes('board-' + boardId)) return bad(res, 400, 'You do not own this board.');
    db.prepare('UPDATE users SET equipped_board = ? WHERE id = ?').run(boardId, req.user.id);
    res.json({ status: 'equipped', boardId });
  });

  r.get('/me/buddy', requireUser, (req, res) => {
    const u = full(req.user.id), st = perkState(u);
    res.json({ buddy: st.buddy, saved: !!u.buddy, perks: st.owned, emotes: st.emotes, wins: st.wins, tier: st.tier });
  });

  r.post('/me/buddy', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.buddy || typeof body.buddy !== 'object' || Array.isArray(body.buddy)) return bad(res, 400, 'Send your avatar as an object.');
    const u = full(req.user.id), owned = perksOf(db, u), wins = winsOf(db, u), max = AV.tierFor(wins), want = body.buddy;
    const skin = typeof want.skin === 'string' ? want.skin : (typeof want.costume === 'string' ? want.costume : '');
    if (skin && AV.skinMap[skin] && !owned.includes('skin-' + skin))
      return bad(res, 400, `Buy the ${AV.skinMap[skin].name} skin in the Shop to wear it.`, { code: 'needs_perk', needs: 'skin-' + skin });
    for (const slot of AV.SLOTS){
      const g = want.gear && want.gear[slot];
      if (g && AV.gearMap[g] && !owned.includes('gear-' + g)) return bad(res, 400, `Buy the ${AV.gearMap[g].name} in the Shop to wear it.`, { code: 'needs_perk', needs: 'gear-' + g });
    }
    if (Number(want.tier) > max) return bad(res, 400, `${AV.TIERS[Math.min(AV.TIERS.length - 1, Number(want.tier) | 0)].name} unlocks at ${AV.TIERS[Math.min(AV.TIERS.length - 1, Number(want.tier) | 0)].wins} online wins.`, { code: 'tier_locked' });
    if (want.title && AV.titleMap[want.title] && !hasTitle(db, u, want.title)) return bad(res, 400, `${AV.titleMap[want.title].name} is won by this: ${AV.titleMap[want.title].how}`, { code: 'title_locked' });
    const spec = Object.assign(AV.sanitize(want, owned, max, wins), { v: 2 }); // v 2: hair, face and tone are the player's own picks
    db.prepare('UPDATE users SET buddy = ? WHERE id = ?').run(JSON.stringify(spec), u.id);
    spec.rank = AV.rankOf(wins).step;
    res.json({ status: 'saved', buddy: spec, shown: true });
  });

  // Coin packs cannot be bought yet: no payment provider is connected. Grants nothing.
  r.post('/shop/packs/:id/buy', requireUser, (req, res) => {
    if (!COIN_PACKS.some(p => p.id === req.params.id)) return bad(res, 404, 'Unknown Coin pack.');
    bad(res, 501, 'Coin packs are coming soon.', { code: 'coming_soon' });
  });

  return r;
}

module.exports = { shopRouter, addCoins, perksOf, winsOf, buddyLook, emotesOf, COIN_PACKS, BATTLE_PASS, CURRENCY };
