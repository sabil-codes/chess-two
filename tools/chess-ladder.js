#!/usr/bin/env node
// Plays the regular chess computer's levels against each other, to check that each one really is stronger than the one
// below. Run it after any change to engine/chess-ai.js:
//   node tools/chess-ladder.js [seconds per pair, default 40] [low level] [high level]
'use strict';
const C = require('../engine/chess.js'), AI = require('../engine/chess-ai.js');
const rngFrom = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function play(white, black, rng){
  const g = C.create();
  while (!g.status().over && g.list.length < 300){
    const o = g.turn === 'w' ? white : black;
    const r = AI.think(null, g.list.map(m => m.uci), Object.assign({ rng }, o));
    if (!r.move || !g.move(r.move)) throw new Error('illegal move ' + r.move + ' in ' + g.fen());
  }
  return g.status().winner || 'draw';
}
function match(a, b, seconds, seed){
  const rng = rngFrom(seed), end = Date.now() + seconds * 1000;
  let w = 0, d = 0, l = 0;
  for (let i = 0; Date.now() < end; i++){
    const r = i % 2 ? play(b, a, rng) : play(a, b, rng);
    if (r === 'draw') d++; else if ((r === 'w') === (i % 2 === 0)) w++; else l++;
  }
  const n = w + d + l, s = (w + d / 2) / n;
  return { n, w, d, l, score: s, elo: Math.round(-400 * Math.log10(1 / Math.min(0.99, Math.max(0.01, s)) - 1)) };
}
module.exports = { play, match, rngFrom };

if (require.main === module){
  const sec = Number(process.argv[2]) || 40, lo = Number(process.argv[3]) || 1, hi = Number(process.argv[4]) || AI.LEVELS.length;
  for (let i = lo; i < hi; i++){
    const a = AI.level(i + 1), b = AI.level(i), r = match(a, b, sec, 1000 + i);
    console.log(`${a.name} v ${b.name}: ${r.w} won, ${r.d} drawn, ${r.l} lost (${Math.round(r.score * 100)}%, about ${r.elo >= 0 ? '+' : ''}${r.elo} points)`);
  }
}
