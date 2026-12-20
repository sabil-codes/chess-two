// Checks whether standard checkmates in engine/mate-corpus.js hold when piece positions are jittered.
//   node tools/mate-jitter.js [--json] [--tries N] [--jitter J] [key=value ...]
// Defaults: N = 100, J = 0.1. key=value pairs override engine params.
'use strict';
const E = require('../engine/engine.js');
const C = require('../engine/mate-corpus.js');

const over = {};
for (const a of process.argv.slice(2)){
  const m = /^(\w+)=(.*)$/.exec(a); if (!m) continue;
  over[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : isNaN(+m[2]) ? m[2] : +m[2];
}
const json = process.argv.includes('--json');
const triesArg = process.argv.includes('--tries') ? +process.argv[process.argv.indexOf('--tries') + 1] : 20;
const jitterArg = process.argv.includes('--jitter') ? +process.argv[process.argv.indexOf('--jitter') + 1] : 0.1;
const P = E.cleanParams(Object.assign({timing:'turns'}, over));

// True when two piece centres are closer than 0.9 (distance squared < 0.81)
function tooClose(p1, p2){
  const dx = p1.x - p2.x, dy = p1.y - p2.y;
  return dx*dx + dy*dy < 0.81;
}

// Find up to max escape moves: launches that leave the mated king safe.
function escapes(g, side, max){
  const out = [];
  const st = g.st;
  // Must be in check for there to be an escape
  if (!st.check || !st.check[side]) return out;

  for (const p of g.pieces){
    if (!p.alive || p.side !== side) continue;
    const tries = [];
    if (p.type === 'n'){
      for (const o of E.KN) tries.push(g.resolveJump(p, o));
    } else if (p.type === 'k' && g.P.kingStep){
      tries.push(...g.candidates(p));
    } else {
      const ls = g.lanes(p);
      const dirs = ls === null ?
        Array.from({length: 72}, (_, i) => ({d:[Math.cos(i*Math.PI/36), Math.sin(i*Math.PI/36)], max:g.P.kingRange, mode:'line'})) :
        ls;
      for (const ln of dirs){
        const w = Math.min(ln.max, g.wallDist(p.x, p.y, ln.d));
        for (let d = 0.1; d <= w + 1e-9; d += 0.05){
          tries.push(g.resolveLine(p, ln.mode, ln.d, Math.min(d, w)));
        }
      }
      // aiming straight at each enemy (a capture flies straight)
      for (const q of g.pieces) if (q.alive && q.side !== side){
        const a = g.aimAt(p, q.x, q.y); if (a) tries.push(a);
      }
    }
    // Try each candidate; record up to max that save the king
    for (const a of tries){
      if (!a || !a.valid || g.launchError(p, a)) continue;
      const ox = p.x, oy = p.y;
      const r = a.rook, rx = r && r.x, ry = r && r.y;
      const caps = (a.caps || []).filter(c => c.alive);
      try {
        p.x = a.ex; p.y = a.ey;
        if (r){ r.x = a.rx; r.y = a.ry; }
        for (const c of caps) c.alive = false;
        g.scanCheck();
        if (!st.check[side]){
          out.push({
            try: 0,
            piece: p.type,
            from: [+p.x.toFixed(2), +p.y.toFixed(2)],
            to: [+a.ex.toFixed(2), +a.ey.toFixed(2)],
            caps: a.caps.map(c => c.type)
          });
          if (out.length >= max) return out;
          break;
        }
      } finally {
        p.x = ox; p.y = oy;
        if (r){ r.x = rx; r.y = ry; }
        for (const c of caps) c.alive = true;
      }
    }
  }
  return out;
}

// Main loop
const rows = [];
const t0 = Date.now();
for (const m of C.MATES){
  let totalTries = 0, checkCount = 0, mateCount = 0;
  const allEscapes = [];
  for (let k = 0; k < triesArg; k++){
    const g = E.createGame({params: P, seed: 1});
    g.setup(); g.st.running = true;
    const side = C.load(g, m.fen);

    // Jitter every piece
    const rng = E.mulberry32(1000 + k);
    for (const p of g.pieces){
      p.x = Math.min(7.55, Math.max(0.45, p.x + (rng() * 2 - 1) * jitterArg));
      p.y = Math.min(7.55, Math.max(0.45, p.y + (rng() * 2 - 1) * jitterArg));
    }

    // Skip if any two alive pieces are too close
    let skip = false;
    for (let i = 0; i < g.pieces.length && !skip; i++){
      if (!g.pieces[i].alive) continue;
      for (let j = i + 1; j < g.pieces.length && !skip; j++){
        if (!g.pieces[j].alive) continue;
        if (tooClose(g.pieces[i], g.pieces[j])) skip = true;
      }
    }
    if (skip) continue;
    totalTries++;

    // Check and mate
    const check = !!g.kingThreat(side);
    const can = check ? g.canMove(side) : false;
    if (check) checkCount++;
    if (check && !can) mateCount++;

    // Record escapes if in check but not mate
    if (check && !can){
      const esc = escapes(g, side, 3);
      for (const e of esc){
        allEscapes.push(Object.assign({try: k}, e));
      }
    }
  }
  rows.push({
    id: m.id,
    name: m.name,
    tries: totalTries,
    check: checkCount,
    mate: mateCount,
    escapes: allEscapes
  });
}

// Output
if (json) console.log(JSON.stringify(rows, null, 1));
else {
  for (const r of rows){
    const tag = r.mate === r.tries ? 'MATE ' : r.check > 0 ? 'CHECK ' : 'NCHK ';
    const pad = Math.max(8, ...rows.map(r => r.name.length));
    console.log(`${tag}${r.name.padEnd(pad)}  mate ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    for (const e of r.escapes){
      const caps = e.caps.length ? ' x'+e.caps.join('') : '';
      console.log(`  try ${e.try}: ${e.piece}(${e.from.join(',')})->(${e.to.join(',')})${caps}`);
    }
  }
  const stillMate = rows.filter(r => r.mate === r.tries && r.tries > 0).length;
  console.log(`\n${stillMate}/${rows.length} still mate when jittered (${((Date.now()-t0)/1000).toFixed(1)}s)`);
}
