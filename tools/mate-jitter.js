// Checks whether standard checkmates in engine/mate-corpus.js hold when piece positions are jittered.
//   node tools/mate-jitter.js [--json] [--tries N] [--jitter J] [key=value ...]
// Defaults: N = 20, J = 0.1. key=value pairs override engine params.
'use strict';
const E = require('../engine/engine.js');
const C = require('../engine/mate-corpus.js');

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const triesArg = argv.includes('--tries') ? +argv[argv.indexOf('--tries') + 1] : 20;
const jitterArg = argv.includes('--jitter') ? +argv[argv.indexOf('--jitter') + 1] : 0.1;
const over = {};
for (const a of argv){
  if (a === '--json' || a === '--tries' || a === '--jitter') continue;
  const m = /^(\w+)=(.*)$/.exec(a); if (!m) continue;
  over[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false
    : isNaN(+m[2]) ? m[2] : +m[2];
}
const P = E.cleanParams(Object.assign({timing: 'turns'}, over));
const N = triesArg;
const J = jitterArg;

// Find up to `max` legal escapes for `side` that get the king out of check.
function escapes(g, side, max){
  const out = [];
  for (const p of g.pieces){
    if (!p.alive || p.side !== side) continue;
    const tries = [];
    if (p.type === 'n'){ for (const o of E.KN) tries.push(g.resolveJump(p, o)); }
    else if (p.type === 'k' && g.P.kingStep) tries.push(...g.candidates(p));
    else {
      const ls = g.lanes(p);
      const dirs = ls === null ? Array.from({length:72}, (_, i) => ({d:[Math.cos(i*Math.PI/36), Math.sin(i*Math.PI/36)], max:g.P.kingRange, mode:'line'})) : ls;
      for (const ln of dirs){
        const w = Math.min(ln.max, g.wallDist(p.x, p.y, ln.d));
        for (let d = .1; d <= w+1e-9; d += .05) tries.push(g.resolveLine(p, ln.mode, ln.d, Math.min(d, w)));
      }
      for (const q of g.pieces) if (q.alive && q.side !== side){ const a = g.aimAt(p, q.x, q.y); if (a) tries.push(a); }
    }
    for (const a of tries){
      if (!a || !a.valid || g.launchError(p, a)) continue;
      out.push({piece:p.type, from:[+p.x.toFixed(2), +p.y.toFixed(2)], to:[+a.ex.toFixed(2), +a.ey.toFixed(2)], caps:a.caps.map(c => c.type)});
      if (out.length >= max) return out;
      break;
    }
  }
  return out;
}

const rows = [];
const t0 = Date.now();
let entryIdx = 0;
for (const m of C.MATES){
  const result = {id: m.id, name: m.name, tries: 0, check: 0, mate: 0, escapes: []};
  let attempts = 0, tryN = 0;
  while (tryN < N){
    const seed = 1000 + attempts + entryIdx * 999997;
    const g = E.createGame({params: P, seed: 1});
    g.setup(); g.st.running = true;
    C.load(g, m.fen);
    const rng = E.mulberry32(seed);
    for (const p of g.pieces){
      p.x = Math.max(0.45, Math.min(7.55, p.x + (rng() * 2 - 1) * J));
      p.y = Math.max(0.45, Math.min(7.55, p.y + (rng() * 2 - 1) * J));
    }
    let skip = false;
    for (let i = 0; i < g.pieces.length; i++){
      for (let j = i + 1; j < g.pieces.length; j++){
        const dx = g.pieces[i].x - g.pieces[j].x;
        const dy = g.pieces[i].y - g.pieces[j].y;
        if (dx * dx + dy * dy < 0.9 * 0.9){ skip = true; break; }
      }
      if (skip) break;
    }
    if (skip){ attempts++; continue; }
    result.tries++;
    const side = g.st.turn;
    const inCheck = !!g.kingThreat(side);
    const isMate = inCheck && !g.canMove(side);
    if (inCheck) result.check++;
    if (isMate) result.mate++;
    if (inCheck && !isMate){
      const esc = escapes(g, side, 3);
      for (const e of esc) e.try = tryN;
      result.escapes.push(...esc);
    }
    tryN++;
    attempts++;
  }
  rows.push(result);
  entryIdx++;
}

if (json){
  console.log(JSON.stringify(rows, null, 2));
} else {
  let totalTries = 0, totalMate = 0;
  for (const r of rows){
    const tag = r.mate >= r.tries ? 'mate' : r.check > 0 ? 'check' : 'open';
    console.log(`${r.id.padEnd(14)}  ${tag.padEnd(5)} ${r.mate}/${r.tries} mate   ${r.check}/${r.tries} check`);
    for (const e of r.escapes){
      console.log(`    try ${e.try}: ${e.piece} (${e.from}) -> (${e.to}) x${e.caps.join('')}`);
    }
    totalTries += r.tries;
    totalMate += r.mate;
  }
  console.log(`\ntotal ${totalMate}/${totalTries} are mate in Chess Two with jittered positions`);
}
process.stderr.write(`done in ${Date.now() - t0}ms\n`);
