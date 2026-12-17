// Official rule sets: one versioned set of engine params per mode. Ranked games use the latest.
'use strict';
const express = require('express');
const E = require('../engine/engine.js');
const { requireAdmin } = require('./auth.js');

const MODES = ['turns', 'realtime'];

function seedRules(db){
  for (const mode of MODES){
    if (db.prepare('SELECT 1 FROM rulesets WHERE mode = ?').get(mode)) continue;
    const params = Object.assign({}, E.DEFAULTS, { timing: mode });
    db.prepare('INSERT INTO rulesets (mode, version, params, created_at) VALUES (?, 1, ?, ?)').run(mode, JSON.stringify(params), Date.now());
  }
}

function getOfficial(db, mode){
  const row = db.prepare('SELECT version, params FROM rulesets WHERE mode = ? ORDER BY version DESC LIMIT 1').get(mode);
  return { version: row.version, params: E.cleanParams(Object.assign(JSON.parse(row.params), { timing: mode })) };
}

function saveOfficial(db, mode, params, userId){
  const clean = E.cleanParams(Object.assign({}, params, { timing: mode }));
  const next = db.prepare('SELECT COALESCE(MAX(version), 0) + 1 AS v FROM rulesets WHERE mode = ?').get(mode).v;
  db.prepare('INSERT INTO rulesets (mode, version, params, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(mode, next, JSON.stringify(clean), userId, Date.now());
  return { version: next, params: clean };
}

function rulesRouter(db){
  const r = express.Router();
  r.get('/official', (req, res) => res.json({ turns: getOfficial(db, 'turns'), realtime: getOfficial(db, 'realtime') }));
  r.get('/official/:mode/history', (req, res) => {
    if (!MODES.includes(req.params.mode)) return res.status(404).json({ error: 'Unknown mode.' });
    res.json(db.prepare(`SELECT r.version, r.created_at, u.username AS created_by FROM rulesets r
      LEFT JOIN users u ON u.id = r.created_by WHERE r.mode = ? ORDER BY r.version DESC`).all(req.params.mode));
  });
  r.post('/official/:mode', requireAdmin, (req, res) => {
    if (!MODES.includes(req.params.mode)) return res.status(404).json({ error: 'Unknown mode.' });
    const params = req.body && req.body.params;
    if (!params || typeof params !== 'object') return res.status(400).json({ error: 'Send {params: {...}}.' });
    res.status(201).json(saveOfficial(db, req.params.mode, params, req.user.id));
  });
  return r;
}

module.exports = { rulesRouter, seedRules, getOfficial, saveOfficial, MODES };
