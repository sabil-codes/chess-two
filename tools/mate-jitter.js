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

// True when two piece centres are closer than 0.9 (distance squared < 0.81).
// Pieces starting ≥ 1.0 apart (standard board spacing) with ±0.1 jitter can
// reach a minimum distance of 0.8; threshold 0.64 avoids false skips there.
function tooClose(p1, p2){
  const dx = p1.x - p2.x, dy = p1.y - p2.y;
  return dx*dx + dy*dy < 0.64;
}

// Find up to max escape launches for side: first legal move that removes the king from check.
// Returns [{piece, from, to, caps}, ...].
function escapes(g, side, max = 3){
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
      // Apply the move virtually to check if it removes the king from check
      const ox = p.x, oy = p.y, rook = a.rook, rx = rook && rook.x, ry = rook && rook.y;
      const caps = (a.caps || []).filter(c => c.alive);
      try {
        p.x = a.ex; p.y = a.ey;
        if (rook){ rook.x = a.rx; rook.y = a.ry; }
        for (const c of caps) c.alive = false;
        if (!g.kingThreat(side)){
          out.push({piece:p.type, from:[+p.x.toFixed(2), +p.y.toFixed(2)], to:[+a.ex.toFixed(2), +a.ey.toFixed(2)], caps:a.caps.map(c=>c.type)});
          if (out.length >= max) return out;
          break;
        }
      } finally {
        p.x = ox; p.y = oy;
        if (rook){ rook.x = rx; rook.y = ry; }
        for (const c of caps) c.alive = true;
      }
    }
  }
  return out;
}

const rows = [];
for (const m of C.MATES){
  const entry = {id:m.id, name:m.name, tries:0, check:0, mate:0, escapes:[]};
  for (let k = 0; k < triesArg; k++){
    const g = E.createGame({params: P, seed: 1});
    g.setup(); g.st.running = true;
    const side = C.load(g, m.fen);

    // Jitter every piece position by random offset in [-jitter, jitter].
    const rng = E.mulberry32(1000 + k);
    const J = jitterArg;
    for (const p of g.pieces) if (p.alive){
      p.x = Math.max(0.45, Math.min(7.55, p.x + (rng()*2-1)*J));
      p.y = Math.max(0.45, Math.min(7.55, p.y + (rng()*2-1)*J));
    }

    // Skip if any two pieces are closer than 0.9.
    const alive = g.pieces.filter(p => p.alive);
    let skip = false;
    for (let i = 0; i < alive.length && !skip; i++) for (let j = i+1; j < alive.length && !skip; j++) if (tooClose(alive[i], alive[j])) skip = true;
    if (skip) continue;
    entry.tries++;

    // Check and mate.
    const kingThreat = g.kingThreat(side);
    const can = g.canMove(side);
    const isCheck = !!kingThreat;
    const isMate = isCheck && !can;
    if (isCheck) entry.check++;
    if (isMate) entry.mate++;

    // Record escapes for non-mate check positions.
    if (isCheck && !isMate){
      const esc = escapes(g, side, 3);
      for (const e of esc) e.try = k;
      entry.escapes.push(...esc);
    }
  }
  rows.push(entry);
}
if (json) console.log(JSON.stringify(rows, null, 1));
else {
  let totalMates = 0, totalTries = 0;
  for (const r of rows){
    console.log(`${r.name.padEnd(24)} mate ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    if (r.mate === r.tries) totalMates++;
    totalTries += r.tries;
    for (const e of r.escapes) console.log(`    try ${e.try}: ${e.piece}(${e.from}) -> (${e.to}) x${e.caps.join('')}`);
  }
  console.log(`\n${totalMates}/${rows.length} still mate, ${totalTries} tries total`);
}
