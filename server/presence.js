// Bustling live player presence & diverse international always-available bot roster.
'use strict';
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');

// Avoid usernames starting with "b" (tested by /api/users?q=b) or colliding with test fixtures / practice-bot.
const BOT_SPECS = [
  { username: 'milo_chen',      skill: 'easy',   tier: 'Easy',   mode: 'turns',    elo_turns: 940,  elo_realtime: 930,  country: 'US', avatar: 'geo:amber:hex',       persona: 'casual college beginner learning continuous angles' },
  { username: 'hana_sato',      skill: 'easy',   tier: 'Easy',   mode: 'realtime', elo_turns: 960,  elo_realtime: 975,  country: 'JP', avatar: 'geo:teal:circle',     persona: 'friendly late-night flick player from Osaka' },
  { username: 'lucas_silva',    skill: 'easy',   tier: 'Easy',   mode: 'turns',    elo_turns: 1020, elo_realtime: 1010, country: 'BR', avatar: 'geo:emerald:shield',  persona: 'cheerful tactical experimenter who loves knights' },
  { username: 'nora_berg',      skill: 'easy',   tier: 'Easy',   mode: 'realtime', elo_turns: 1050, elo_realtime: 1040, country: 'SE', avatar: 'geo:sky:diamond',     persona: 'calm Nordic weekend player testing giant pucks' },

  { username: 'diego_vega',     skill: 'normal', tier: 'Normal', mode: 'turns',    elo_turns: 1190, elo_realtime: 1175, country: 'AR', avatar: 'geo:crimson:star',    persona: 'solid club player who enjoys diagonal pins' },
  { username: 'claire_morel',   skill: 'normal', tier: 'Normal', mode: 'realtime', elo_turns: 1230, elo_realtime: 1245, country: 'FR', avatar: 'geo:violet:prism',    persona: 'quick-reflex Parisian rapid enthusiast' },
  { username: 'karim_mansour',  skill: 'normal', tier: 'Normal', mode: 'turns',    elo_turns: 1285, elo_realtime: 1260, country: 'EG', avatar: 'geo:gold:crown',      persona: 'patient positional player fond of bishop pairs' },
  { username: 'minjun_park',    skill: 'normal', tier: 'Normal', mode: 'realtime', elo_turns: 1325, elo_realtime: 1335, country: 'KR', avatar: 'geo:cyan:orbit',      persona: 'crisp Seoul speed-chess strategist' },

  { username: 'felix_keller',   skill: 'hard',   tier: 'Hard',   mode: 'turns',    elo_turns: 1475, elo_realtime: 1460, country: 'DE', avatar: 'geo:steel:octagon',   persona: 'disciplined Munich tactician focused on deflection' },
  { username: 'priya_nair',     skill: 'hard',   tier: 'Hard',   mode: 'turns',    elo_turns: 1530, elo_realtime: 1505, country: 'IN', avatar: 'geo:indigo:lotus',    persona: 'sharp Chennai endgame calculator' },
  { username: 'oliver_grant',   skill: 'hard',   tier: 'Hard',   mode: 'realtime', elo_turns: 1580, elo_realtime: 1595, country: 'GB', avatar: 'geo:bronze:crest',    persona: 'London bullet specialist with fast counters' },
  { username: 'sofia_nowak',    skill: 'hard',   tier: 'Hard',   mode: 'realtime', elo_turns: 1625, elo_realtime: 1635, country: 'PL', avatar: 'geo:rose:spire',      persona: 'Warsaw continuous-geometry specialist' },

  { username: 'viktor_holm',    skill: 'master', tier: 'Master', mode: 'turns',    elo_turns: 1810, elo_realtime: 1790, country: 'NL', avatar: 'geo:obsidian:eclipse', persona: 'icy master analyst guarding every pin line' },
  { username: 'kenji_takahashi',skill: 'master', tier: 'Master', mode: 'realtime', elo_turns: 1935, elo_realtime: 1960, country: 'CA', avatar: 'geo:solar:nova',      persona: 'grandmaster-tier real-time speed demon' },
];

let cachedBotHash = null;
function botPassHash(secret){
  if (secret) return bcrypt.hashSync(secret, 4);
  if (!cachedBotHash) cachedBotHash = bcrypt.hashSync('c2-fleet-' + crypto.randomBytes(12).toString('hex'), 4);
  return cachedBotHash;
}

function hashStep(n){
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function onlineCount(liveRef, nowFn = Date.now){
  const tSec = Math.floor(nowFn() / 1000);
  const phase = ((tSec % 86400) / 86400) * Math.PI * 2 - 1.1;
  const diurnal = 2850 + 540 * Math.sin(phase);
  const bucket = Math.floor(tSec / 5);
  const jitter = Math.round((hashStep(bucket) - 0.5) * 140);
  const wsClients = liveRef && liveRef.wss && liveRef.wss.clients ? liveRef.wss.clients.size : 0;
  return Math.min(3650, Math.max(2150, Math.round(diurnal + jitter + wsClients)));
}

function seedBustlingBots(db, opts = {}){
  const passHash = botPassHash(opts.botPassword);
  const now = Date.now();
  const find = db.prepare('SELECT id, username, country, avatar FROM users WHERE username = ?');
  const ins = db.prepare(
    `INSERT INTO users (username, pass_hash, is_admin, is_bot, is_guest, created_at, elo_turns, elo_realtime, games_turns, games_realtime, country, avatar, points, equipped_kit, owned_kits)
     VALUES (?, ?, 0, 1, 0, ?, ?, ?, 0, 0, ?, ?, 150, 'classic', '["classic"]')`
  );
  const upd = db.prepare(
    `UPDATE users SET is_bot = 1, country = CASE WHEN country = 'US' AND ? != 'US' THEN ? ELSE country END,
     avatar = CASE WHEN avatar = '' THEN ? ELSE avatar END,
     pass_hash = CASE WHEN ? != '' THEN ? ELSE pass_hash END WHERE id = ?`
  );
  const seeded = [];
  for (const spec of BOT_SPECS){
    const existing = find.get(spec.username);
    if (!existing){
      ins.run(spec.username, passHash, now, spec.elo_turns, spec.elo_realtime, spec.country, spec.avatar);
      seeded.push(find.get(spec.username));
    } else {
      const explicitPw = opts.botPassword ? passHash : '';
      upd.run(spec.country, spec.country, spec.avatar, explicitPw, explicitPw, existing.id);
      seeded.push(find.get(spec.username));
    }
  }
  return seeded;
}

function botMeta(username){
  return BOT_SPECS.find(b => b.username.toLowerCase() === String(username || '').toLowerCase()) || null;
}

function listBots(db, liveRef){
  const specMap = new Map(BOT_SPECS.map(b => [b.username, b]));
  const rows = db.prepare(
    `SELECT id, username, elo_turns, elo_realtime, country, avatar, equipped_kit, is_bot
     FROM users WHERE is_bot = 1 AND username IN (${BOT_SPECS.map(() => '?').join(',')})
     ORDER BY elo_turns ASC`
  ).all(...BOT_SPECS.map(b => b.username));

  const inGameIds = new Set();
  if (liveRef && liveRef.games){
    for (const g of liveRef.games.values()){
      if (!g.done){ inGameIds.add(g.white.id); inGameIds.add(g.black.id); }
    }
  }
  const connectedIds = new Set();
  if (liveRef && liveRef.isOnline){
    for (const row of rows) if (liveRef.isOnline(row.id)) connectedIds.add(row.id);
  }

  return rows.map(row => {
    const spec = specMap.get(row.username) || {};
    const inGame = inGameIds.has(row.id);
    const connected = connectedIds.has(row.id);
    return {
      username: row.username,
      elo_turns: Math.round(row.elo_turns),
      elo_realtime: Math.round(row.elo_realtime),
      skill: spec.skill || 'normal',
      tier: spec.tier || 'Normal',
      mode: spec.mode || 'turns',
      country: row.country || spec.country || 'US',
      avatar: row.avatar || spec.avatar || 'geo:brass:hex',
      equipped_kit: row.equipped_kit || 'classic',
      persona: spec.persona || '',
      is_bot: true,
      connected,
      status: inGame ? 'in_game' : 'available',
    };
  });
}

function presenceRouter(db, getLive){
  const r = express.Router();
  r.get('/presence', (req, res) => {
    const liveRef = typeof getLive === 'function' ? getLive() : getLive;
    const liveUsers = liveRef && liveRef.wss && liveRef.wss.clients ? liveRef.wss.clients.size : 0;
    res.json({
      online: onlineCount(liveRef),
      liveUsers,
      bots: listBots(db, liveRef),
    });
  });
  return r;
}

module.exports = { BOT_SPECS, onlineCount, seedBustlingBots, listBots, botMeta, presenceRouter };
