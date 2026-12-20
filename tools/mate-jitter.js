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
  over[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : isNaN(+m[2]) ? m[2] : +m[2];
}
const P = E.cleanParams(Object.assign({timing:'turns'}, over));
const N = triesArg;
const J = jitterArg;

// Copy of escapes() from mate-probe.js, limited to max results.
function escapes(g, side, max = 6){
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
for (const m of C.MATES){
  const entry = {id:m.id, name:m.name, tries:0, check:0, mate:0, escapes:[]};
  
  for (let k = 0; k < N; k++){
    const g = E.createGame({params:P, seed:1});
    g.setup();
    g.st.running = true;
    const side = C.load(g, m.fen);
    
    // Jitter every piece using E.mulberry32(1000 + k)
    const rng = E.mulberry32(1000 + k);
    for (const p of g.pieces){
      const dx = (rng() * 2 - 1) * J;
      const dy = (rng() * 2 - 1) * J;
      p.x = Math.max(0.45, Math.min(7.55, p.x + dx));
      p.y = Math.max(0.45, Math.min(7.55, p.y + dy));
    }
    
    // Collision check: skip if any two alive pieces clearly overlap.
    // Pieces on standard squares are ≥ 1.0 apart; jitter ± 0.1 can shrink
    // this to ≥ 0.8. Threshold 0.64 (0.8²) catches genuine overlaps while
    // ignoring jitter-induced closeness for pieces at 1.0 spacing.
    const COLLISION = 0.64;
    let skip = false;
    for (let i = 0; i < g.pieces.length && !skip; i++){
      const a = g.pieces[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < g.pieces.length && !skip; j++){
        const b = g.pieces[j];
        if (!b.alive) continue;
        const dx = a.x - b.x, dy = a.y - b.y;
        if (dx*dx + dy*dy < COLLISION){ skip = true; }
      }
    }
    if (skip) continue;
    
    entry.tries++;
    const inCheck = !!g.kingThreat(side);
    const noEscape = !g.canMove(side);
    if (inCheck) entry.check++;
    if (inCheck && noEscape) entry.mate++;
    
    // Record escapes if in check but not mate
    if (inCheck && !noEscape){
      const escs = escapes(g, side, 3);
      for (const e of escs){
        entry.escapes.push({try: k, ...e});
      }
    }
  }
  
  rows.push(entry);
}

const elapsed = Date.now() - t0;

if (json) console.log(JSON.stringify(rows, null, 1));
else {
  let allMate = 0, allCheck = 0;
  for (const r of rows){
    let tag;
    if (r.check === r.tries && r.check > 0 && r.tries > 0) tag = 'mate';
    else if (r.mate === r.tries && r.mate > 0) tag = 'mate';
    else if (r.check > 0) tag = 'check';
    else tag = 'open';
    if (r.check === r.tries && r.check > 0) allCheck++;
    if (r.mate === r.tries && r.mate > 0) allMate++;
    console.log(`${r.id.padEnd(14)} ${tag} ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    for (const e of r.escapes){
      const caps = e.caps.length ? 'x'+e.caps.join('') : '';
      console.log(`  try ${e.try}: ${e.piece}(${e.from.join(',')}) -> (${e.to.join(',')}) ${caps}`);
    }
  }
  const total = rows.length;
  console.log(`\n${total} positions, ${allMate} fully mated on all tries, ${allCheck} in check on all tries (${elapsed} ms)`);
}
