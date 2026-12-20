// Shop: piece kits bought with Coins, the in-game currency.
//   GET  /api/shop/catalog        public: currency, kits, Coin packs, Battle Pass teaser
//   GET  /api/shop/wallet         signed in: { coins, points }
//   GET  /api/shop/kits           signed in: kits with owned flags + the user's wallet/owned/equipped
//   POST /api/shop/buy            { kitId } spend Coins on a kit (auto-equips)
//   POST /api/shop/equip          { kitId } equip a kit you own
//   POST /api/shop/packs/:id/buy  not available yet: answers 501 "Coming soon" and grants nothing
//   GET  /api/shop/perks          signed in: perks with owned flags, the wallet, the equipped intro and Board Buddy look
//   POST /api/shop/perks/buy      { perkId } spend Coins on a perk (an intro is equipped on purchase)
//   POST /api/shop/intro          { introId } equip an intro you own ('' for none)
//   GET  /api/me/buddy            signed in: { buddy, perks }      POST /api/me/buddy { buddy } save your Board Buddy's look
// Coins come only from Coin packs (real money) and the Battle Pass; neither is set up yet, so for now the
// owner grants test Coins with `node tools/admin.js grant-coins <user> <n>`. Puzzle/game points are a separate score.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const KITS = require('../site/kits.js');
const PERKS = require('../site/perks.js');
const CH = require('../site/characters.js');

const CURRENCY = { id: 'coins', name: 'Coins', singular: 'Coin' };

// Coin packs: shown in the shop, not purchasable until payments exist.
const COIN_PACKS = [
  { id: 'pouch', name: 'Pouch of Coins', coins: 500,  bonus: 0,    priceLabel: '$4.99' },
  { id: 'stack', name: 'Stack of Coins', coins: 1200, bonus: 100,  priceLabel: '$9.99',  tag: 'Popular' },
  { id: 'chest', name: 'Chest of Coins', coins: 2800, bonus: 300,  priceLabel: '$19.99' },
  { id: 'vault', name: 'Vault of Coins', coins: 6500, bonus: 1000, priceLabel: '$39.99', tag: 'Best value' },
].map(p => Object.assign({ available: false, status: 'coming_soon' }, p));

const BATTLE_PASS = {
  id: 'season-1', name: 'Battle Pass · Season 1', available: false, status: 'coming_soon',
  blurb: 'Play games and solve puzzles to climb tiers and earn Coins, exclusive kits and badges.',
};

const kitView = k => ({ id: k.id, name: k.name, price: k.price, currency: CURRENCY.id });
const perkView = p => ({ id: p.id, kind: p.kind, name: p.name, price: p.price, icon: p.icon, blurb: p.blurb, needs: p.needs || null,
  costume: p.costume || null, parody: !!p.parody, currency: CURRENCY.id });

// The perks a user owns, from the owned_perks table and the users.perks copy.
function perksOf(db, u){
  const set = new Set(parseOwned(u && u.perks));
  if (u && u.id) for (const row of db.prepare('SELECT perk_id FROM owned_perks WHERE user_id = ?').all(u.id)) set.add(row.perk_id);
  return [...set].filter(id => PERKS.perkMap[id]).sort();
}
// What other players see beside this player's board: a look, or null for no Board Buddy. Simulated players always
// have one (a fixed look from their name); everyone else needs the Board Buddy perk.
function buddyLook(db, u){
  if (!u) return null;
  if (u.is_bot) return CH.specFor(u.username);
  const perks = perksOf(db, u);
  if (!perks.includes('buddy')) return null;
  let spec = null;
  try { spec = u.buddy ? JSON.parse(u.buddy) : null; } catch (e) { spec = null; }
  spec = CH.sanitize(spec || CH.specFor(u.username));
  if (spec.costume && !perks.includes('costume-' + spec.costume)) spec.costume = '';
  return spec;
}
// the emotes this player may send now
function emotesOf(db, u){
  if (!u) return [];
  if (u.is_bot) return CH.allowedEmotes(['buddy'], '');
  const look = buddyLook(db, u);
  return look ? CH.allowedEmotes(perksOf(db, u), look.costume) : [];
}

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

function shopRouter(db){
  const r = express.Router();
  const kitMap = KITS.kitMap;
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

  // ---- perks ----
  const perkState = u => {
    const owned = perksOf(db, u), look = buddyLook(db, u);
    return { coins: u.coins, balance: u.coins, owned, equippedIntro: u.equipped_intro || '', buddy: look, emotes: emotesOf(db, u) };
  };
  const full = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id);

  r.get('/shop/perks', requireUser, (req, res) => {
    const u = full(req.user.id), st = perkState(u);
    res.json({ currency: CURRENCY, perks: PERKS.PERKS.map(p => Object.assign(perkView(p), { owned: st.owned.includes(p.id) })), user: st });
  });

  r.post('/shop/perks/buy', requireUser, (req, res) => {
    const perkId = (req.body || {}).perkId;
    if (!perkId || typeof perkId !== 'string' || !PERKS.perkMap[perkId]) return bad(res, 400, 'Unknown or invalid perk.');
    const perk = PERKS.perkMap[perkId];
    const out = tx(db, () => {
      const u = full(req.user.id), owned = perksOf(db, u);
      if (owned.includes(perkId)) return { status: 'owned', coins: u.coins };
      if (perk.needs && !owned.includes(perk.needs)) return { needs: perk.needs, coins: u.coins };
      const after = u.coins >= perk.price ? addCoins(db, u.id, -perk.price, 'perk:' + perkId) : null;
      if (after === null) return { short: true, coins: u.coins };
      owned.push(perkId);
      db.prepare('INSERT OR IGNORE INTO owned_perks (user_id, perk_id, purchased_at) VALUES (?, ?, ?)').run(u.id, perkId, Date.now());
      db.prepare('UPDATE users SET perks = ? WHERE id = ?').run(JSON.stringify(owned.sort()), u.id);
      if (perk.kind === 'intro') db.prepare('UPDATE users SET equipped_intro = ? WHERE id = ?').run(PERKS.introId(perkId), u.id);
      return { status: 'purchased', coins: after };
    });
    if (out.needs) return bad(res, 400, `${perk.name} needs ${PERKS.perkMap[out.needs].name} first.`, { code: 'needs_perk', needs: out.needs });
    if (out.short){
      const n = v => v.toLocaleString('en-US');
      return bad(res, 400, `Not enough Coins: ${perk.name} costs ${n(perk.price)} and you have ${n(out.coins)}.`,
        { code: 'insufficient_coins', price: perk.price, coins: out.coins, need: perk.price - out.coins });
    }
    res.json({ status: out.status, perkId, perk: perkView(perk), coins: out.coins, remainingBalance: out.coins, user: perkState(full(req.user.id)) });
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

  r.get('/me/buddy', requireUser, (req, res) => {
    const u = full(req.user.id), st = perkState(u);
    let saved = null; try { saved = u.buddy ? CH.sanitize(JSON.parse(u.buddy)) : null; } catch (e) { saved = null; }
    res.json({ buddy: saved || CH.sanitize(CH.specFor(u.username)), saved: !!saved, perks: st.owned, emotes: st.emotes });
  });

  r.post('/me/buddy', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.buddy || typeof body.buddy !== 'object' || Array.isArray(body.buddy)) return bad(res, 400, 'Send your character as an object.');
    const spec = CH.sanitize(body.buddy), owned = perksOf(db, full(req.user.id));
    if (spec.costume && !owned.includes('costume-' + spec.costume))
      return bad(res, 400, `Buy the ${CH.costumeMap[spec.costume].name} costume in the Shop to wear it.`, { code: 'needs_perk', needs: 'costume-' + spec.costume });
    db.prepare('UPDATE users SET buddy = ? WHERE id = ?').run(JSON.stringify(spec), req.user.id);
    res.json({ status: 'saved', buddy: spec, shown: owned.includes('buddy') });
  });

  // Coin packs cannot be bought yet: no payment provider is connected. Grants nothing.
  r.post('/shop/packs/:id/buy', requireUser, (req, res) => {
    if (!COIN_PACKS.some(p => p.id === req.params.id)) return bad(res, 404, 'Unknown Coin pack.');
    bad(res, 501, 'Coin packs are coming soon.', { code: 'coming_soon' });
  });

  return r;
}

module.exports = { shopRouter, addCoins, perksOf, buddyLook, emotesOf, COIN_PACKS, BATTLE_PASS, CURRENCY };
