// Shop: GET /api/shop/kits, POST /api/shop/buy, POST /api/shop/equip.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const KITS = require('../site/kits.js');

function shopRouter(db){
  const r = express.Router();
  const kitMap = KITS.kitMap;
  var bad = (res, code, error) => res.status(code).json({ error });

  // GET /api/shop/kits – catalog + user balance/owned/equipped
  r.get('/shop/kits', requireUser, (req, res) => {
    var rows = db.prepare('SELECT kit_id FROM owned_kits WHERE user_id = ? ORDER BY kit_id').all(req.user.id);
    var ownedSet = {};
    for (var i = 0; i < rows.length; i++) ownedSet[rows[i].kit_id] = true;
    // merge from users.owned_kits JSON column (includes default classic)
    var ownedArray = typeof req.user.owned_kits === 'string' ? JSON.parse(req.user.owned_kits) : (req.user.owned_kits || []);
    for (var i = 0; i < ownedArray.length; i++) ownedSet[ownedArray[i]] = true;
    // also include equipped_kit in case it is not in owned array
    if (req.user.equipped_kit && !ownedSet[req.user.equipped_kit]) ownedSet[req.user.equipped_kit] = true;
    var owned = Object.keys(ownedSet).sort();
    res.json({
      kits: KITS.kits.map(function(k){
        return {
          id: k.id,
          name: k.name,
          price: k.price,
          owned: owned.indexOf(k.id) >= 0,
        };
      }),
      user: {
        balance: req.user.points,
        owned: owned,
        equipped: req.user.equipped_kit,
      }
    });
  });

  // POST /api/shop/buy – purchase a kit
  r.post('/shop/buy', requireUser, (req, res) => {
    var kitId = (req.body || {}).kitId;
    if (!kitId || typeof kitId !== 'string' || !kitMap[kitId])
      return bad(res, 400, 'Unknown or invalid kit.');
    var kit = kitMap[kitId];
    if (kit.price <= 0) return bad(res, 400, 'This kit is free and already yours.');
    // idempotency: if already owned, just confirm
    var existing = db.prepare('SELECT 1 FROM owned_kits WHERE user_id = ? AND kit_id = ?').get(req.user.id, kitId);
    if (existing) return res.json({ status: 'owned', kitId: kitId, kit: { id: kit.id, name: kit.name, price: kit.price } });
    // check balance
    if (req.user.points < kit.price)
      return bad(res, 400, 'Not enough points. You have ' + req.user.points + ', this kit costs ' + kit.price + '.');
    // deduct points, record purchase, update owned_kits array, and equip
    var ownedArray = typeof req.user.owned_kits === 'string' ? JSON.parse(req.user.owned_kits) : (req.user.owned_kits || []);
    if (ownedArray.indexOf(kitId) < 0) ownedArray.push(kitId);
    var newBalance = req.user.points - kit.price;
    db.prepare('INSERT INTO owned_kits (user_id, kit_id, purchased_at) VALUES (?, ?, ?)').run(req.user.id, kitId, Date.now());
    db.prepare('UPDATE users SET points = ?, owned_kits = ? WHERE id = ?').run(newBalance, JSON.stringify(ownedArray), req.user.id);
    db.prepare('UPDATE users SET equipped_kit = ? WHERE id = ?').run(kitId, req.user.id);
    res.json({ status: 'purchased', kitId: kitId, kit: { id: kit.id, name: kit.name, price: kit.price }, remainingBalance: newBalance });
  });

  // POST /api/shop/equip – equip a owned kit
  r.post('/shop/equip', requireUser, (req, res) => {
    var kitId = (req.body || {}).kitId;
    if (!kitId || typeof kitId !== 'string' || !kitMap[kitId])
      return bad(res, 400, 'Unknown or invalid kit.');
    // check ownership: look in owned_kits table OR users.owned_kits JSON column
    var inTable = db.prepare('SELECT 1 FROM owned_kits WHERE user_id = ? AND kit_id = ?').get(req.user.id, kitId);
    var ownedArray = typeof req.user.owned_kits === 'string' ? JSON.parse(req.user.owned_kits) : (req.user.owned_kits || []);
    var inColumn = ownedArray && ownedArray.indexOf(kitId) >= 0;
    if (!inTable && !inColumn)
      return bad(res, 400, 'You do not own this kit.');
    db.prepare('UPDATE users SET equipped_kit = ? WHERE id = ?').run(kitId, req.user.id);
    res.json({ status: 'equipped', kitId: kitId });
  });

  return r;
}

module.exports = { shopRouter };
