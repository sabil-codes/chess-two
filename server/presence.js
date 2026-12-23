// Presence: how many people are online, who is online now, and the live games for the world map.
'use strict';
const express = require('express');
const community = require('./community.js');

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

// capitals for countries a person may pick that the player pool doesn't use
const EXTRA = { DK: [55.68, 12.57], FI: [60.17, 24.94], MY: [3.14, 101.69], SG: [1.35, 103.82], BD: [23.81, 90.41], LK: [6.93, 79.86],
  CH: [47.37, 8.54], AT: [48.21, 16.37], BE: [50.85, 4.35], CZ: [50.08, 14.44], HU: [47.5, 19.04], RO: [44.43, 26.1], RS: [44.79, 20.45],
  HR: [45.81, 15.98], BG: [42.7, 23.32], IR: [35.69, 51.39], IQ: [33.31, 44.36], MA: [33.57, -7.59], DZ: [36.75, 3.06], TN: [36.81, 10.18],
  GH: [5.6, -0.19], ET: [9.03, 38.74], VE: [10.48, -66.9], EC: [-0.18, -78.47], UY: [-34.9, -56.16], CU: [23.11, -82.37], IS: [64.15, -21.94],
  KZ: [43.24, 76.95], NP: [27.72, 85.32], TW: [25.03, 121.57] };
function placeOf(cc, salt){
  const p = community.place(cc, salt);
  if (p) return p;
  const e = EXTRA[cc];
  if (!e) return null;
  return { lat: +(e[0] + (community.hash('la', salt) - 0.5)).toFixed(2), lon: +(e[1] + (community.hash('lo', salt) - 0.5)).toFixed(2) };
}

// about 24 players online right now, rotating a few at a time
function onlineNow(db, liveRef, t){
  const busy = new Set();
  if (liveRef && liveRef.games) for (const g of liveRef.games.values()) if (!g.done){ busy.add(g.white.id); busy.add(g.black.id); }
  const out = [];
  for (const p of community.onlineSample(t)){
    let row = null;
    try { row = community.ensurePlayer(db, p); } catch (e) { row = null; }
    if (!row) continue;
    out.push({
      username: row.username, country: row.country, avatar: row.avatar, equipped_kit: row.equipped_kit,
      elo_turns: Math.round(row.elo_turns), elo_realtime: Math.round(row.elo_realtime),
      mode: p.mode, status: busy.has(row.id) ? 'in_game' : 'online',
    });
  }
  return out;
}

// games in progress around the world, for the map
// A game between friends is theirs, and so is one of a player who doesn't want to be seen (shown(user id) is false): those
// are not on the map.
// `watch` (server/watch.js, optional) adds watch: <id> to the games anyone may watch
function liveGames(liveRef, t, watch, shown = () => true){
  const games = community.liveGames(t);
  if (liveRef && liveRef.games){
    for (const g of liveRef.games.values()){
      if (g.done || g.friend || g.boss || !shown(g.white.id) || !shown(g.black.id)) continue;
      const pa = placeOf(g.white.country, g.white.username), pb = placeOf(g.black.country, g.black.username);
      if (!pa || !pb) continue;
      games.push({ id: String(g.id).slice(0, 8), mode: g.mode, started: g.startedAt, watch: watch && watch.listed(g.id) ? g.id : undefined,
        a: { username: g.white.username, country: g.white.country, elo: g.white.elo, lat: pa.lat, lon: pa.lon },
        b: { username: g.black.username, country: g.black.country, elo: g.black.elo, lat: pb.lat, lon: pb.lon } });
    }
  }
  return games;
}

function presenceRouter(db, getLive, nowFn = Date.now, getWatch = () => null, shown){
  const r = express.Router();
  // the list of who is online costs two dozen lookups and is the same for everyone, so one answer serves a few seconds of visitors
  let list = null, at = 0;
  const players = (liveRef, t) => { if (!list || t < at || t - at > 3000){ list = onlineNow(db, liveRef, t); at = t; } return list; };
  r.get('/presence', (req, res) => {
    const liveRef = typeof getLive === 'function' ? getLive() : getLive;
    const t = nowFn();
    res.set('Cache-Control', 'no-store');
    if (req.query.brief) return res.json({ online: onlineCount(liveRef, () => t) }); // the number in the top bar
    res.json({ online: onlineCount(liveRef, () => t), players: players(liveRef, t), games: liveGames(liveRef, t, getWatch(), shown) });
  });
  return r;
}

module.exports = { onlineCount, onlineNow, liveGames, presenceRouter };
