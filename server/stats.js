// A player's numbers, worked out from the games stored here (migration 003), never from anything invented.
//   GET /api/stats/:name?mode=turns|realtime   the last MAX games in that mode; see build() for the shape
'use strict';
const express = require('express');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const R = require('../site/record.js');
const community = require('./community.js');

const MAX = 500;
const TYPES = 'rnbqkbnr';
// a piece's kind from its number: the engine sets the board up in a fixed order (engine.js setup)
const kindOf = i => i >= 0 && i < 32 ? (i % 4 === 1 || i % 4 === 2 ? 'p' : TYPES[i >> 2]) : null;
const ENDINGS = [['mate', /^Checkmate/], ['king', /king has been captured/], ['time', /ran out of time/], ['resign', /resigned/], ['left', /left the game|first move in time/]];
const endingOf = reason => (ENDINGS.find(e => e[1].test(reason || '')) || ['other'])[0];

// how a first launch reads, to the nearest square: "e4", "Nf3"
let board = null; const names = new Map();
function firstName(r){
  if (!r || r.k !== 'l') return null;
  const key = r.i + ':' + Math.round(r.x * 20) + ',' + Math.round(r.y * 20); if (names.has(key)) return names.get(key);
  if (!board) board = R.gameAt(E, P, R.startPos());
  const p = board.pieces[r.i], a = p && board.aimAt(p, r.x, r.y);
  const name = a && a.valid ? (p.type === 'p' ? '' : p.type.toUpperCase()) + R.spot(a.ex, a.ey).slice(0, 2) : null;
  if (names.size > 5000) names.clear();
  names.set(key, name); return name;
}
const tally = () => ({ w: 0, d: 0, l: 0 });

function build(rows, uid, mode){
  const out = { mode, counted: rows.length, total: tally(), white: tally(), black: tally(), vs: { lower: tally(), near: tally(), higher: tally() }, won: {}, lost: {}, pieces: {}, first: [], opponents: [], series: [], launches: 0, minutes: 0, best: null, streak: 0, performance: null };
  const firsts = new Map(), opp = new Map(); let run = 0, sum = 0, rated = 0, score = 0;
  for (const g of rows){ // oldest first
    const mine = g.white_id === uid ? 'w' : 'b', res = g.winner === 'draw' ? 'd' : g.winner === mine ? 'w' : 'l';
    const [me, them, after] = mine === 'w' ? [g.white_elo_before, g.black_elo_before, g.white_elo_after] : [g.black_elo_before, g.white_elo_before, g.black_elo_after];
    out.total[res]++; out[mine === 'w' ? 'white' : 'black'][res]++; out.vs[them < me - 100 ? 'lower' : them > me + 100 ? 'higher' : 'near'][res]++;
    if (res !== 'd'){ const of = res === 'w' ? out.won : out.lost, e = endingOf(g.reason); of[e] = (of[e] || 0) + 1; }
    run = res === 'w' ? run + 1 : 0; out.streak = Math.max(out.streak, run);
    out.launches += g.move_count; out.minutes += (g.ended_at - g.started_at) / 60000;
    if (g.rated){ rated++; sum += them; score += res === 'w' ? 1 : res === 'd' ? .5 : 0; out.series.push([g.ended_at, Math.round(after)]); if (out.best === null || after > out.best) out.best = Math.round(after); }
    const name = mine === 'w' ? g.black_name : g.white_name, o = opp.get(name) || Object.assign({ name, n: 0 }, tally()); o.n++; o[res]++; opp.set(name, o);
    let moves = null; try { moves = g.moves && JSON.parse(g.moves); } catch (e) { moves = null; }
    if (!Array.isArray(moves)) continue;
    let first = null;
    for (const m of moves) if (m.s === mine && m.r && m.r.k === 'l'){ const k = kindOf(m.r.i); if (k) out.pieces[k] = (out.pieces[k] || 0) + 1; first = first || m.r; }
    const f = firstName(first); if (f){ const key = mine + f, z = firsts.get(key) || Object.assign({ side: mine, name: f, n: 0 }, tally()); z.n++; z[res]++; firsts.set(key, z); }
  }
  // the usual performance estimate: the average opponent, plus or minus up to 400 for the results
  if (rated >= 5) out.performance = Math.round(sum / rated + 400 * (2 * score - rated) / rated);
  out.launches = rows.length ? out.launches / rows.length : 0; out.minutes = rows.length ? out.minutes / rows.length : 0;
  out.first = [...firsts.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  out.opponents = [...opp.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 8);
  if (out.series.length > 120){ const s = out.series, step = (s.length - 1) / 119; out.series = Array.from({ length: 120 }, (_, i) => s[Math.round(i * step)]); }
  return out;
}

function statsPageRouter(db){
  const r = express.Router();
  // Reading 500 games takes a while, and games share the thread: a player's page is worked out once and kept until they
  // finish another game (or five minutes, for a changed name).
  const kept = new Map(), last = c => db.prepare(`SELECT MAX(ended_at) AS t FROM games WHERE ${c}_id = ?`);
  const lastW = last('white'), lastB = last('black');
  r.get('/stats/:name', (req, res) => {
    const mode = req.query.mode === 'realtime' ? 'realtime' : 'turns', u = community.lookupUser(db, req.params.name);
    if (!u) return res.status(404).json({ error: 'No such player.' });
    const key = u.id + mode, stamp = [u.username, u['elo_' + mode], lastW.get(u.id).t, lastB.get(u.id).t].join(), hit = kept.get(key);
    if (hit && hit.stamp === stamp && Date.now() - hit.at < 300000) return res.json(hit.out);
    const rows = db.prepare(`SELECT g.*, w.username AS white_name, b.username AS black_name FROM games g JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id
      WHERE (g.white_id = ? OR g.black_id = ?) AND g.mode = ? ORDER BY g.ended_at DESC LIMIT ${MAX}`).all(u.id, u.id, mode).reverse();
    const out = Object.assign({ username: u.username, elo: Math.round(u['elo_' + mode]), max: MAX }, build(rows, u.id, mode));
    kept.delete(key); kept.set(key, { stamp, at: Date.now(), out });
    if (kept.size > 500) kept.delete(kept.keys().next().value);
    res.json(out);
  });
  return r;
}
module.exports = { statsPageRouter, build, kindOf, endingOf, firstName };
