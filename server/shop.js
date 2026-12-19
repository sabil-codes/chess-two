// Shop: piece kits bought with Coins, the in-game currency.
//   GET  /api/shop/catalog        public: currency, kits, Coin packs, Battle Pass teaser
//   GET  /api/shop/wallet         signed in: { coins, points }
//   GET  /api/shop/kits           signed in: kits with owned flags + the user's wallet/owned/equipped
//   POST /api/shop/buy            { kitId } spend Coins on a kit (auto-equips)
//   POST /api/shop/equip          { kitId } equip a kit you own
//   POST /api/shop/packs/:id/buy  not available yet: answers 501 "Coming soon" and grants nothing
// Coins come only from Coin packs (real money) and the Battle Pass; neither is set up yet, so for now the
// owner grants test Coins with `node tools/admin.js grant-coins <user> <n>`. Puzzle/game points are a separate score.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const KITS = require('../site/kits.js');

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
    res.json({ currency: CURRENCY, kits: KITS.kits.map(kitView), packs: COIN_PACKS, battlePass: BATTLE_PASS });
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

  // Coin packs cannot be bought yet: no payment provider is connected. Grants nothing.
  r.post('/shop/packs/:id/buy', requireUser, (req, res) => {
    if (!COIN_PACKS.some(p => p.id === req.params.id)) return bad(res, 404, 'Unknown Coin pack.');
    bad(res, 501, 'Coin packs are coming soon.', { code: 'coming_soon' });
  });

  return r;
}

module.exports = { shopRouter, addCoins, COIN_PACKS, BATTLE_PASS, CURRENCY };
