// Checks whether standard checkmates in engine/mate-corpus.js hold when piece positions are slightly randomized.
//   node tools/mate-jitter.js [--json] [--tries N] [--jitter J] [key=value ...]
// Defaults: N = 20, J = 0.1. key=value pairs override engine params.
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

// A dense search for legal launches: every lane direction (and free-aim angles), distances every 0.05 squares.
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
      // aiming straight at each enemy (a capture flies straight)
      for (const q of g.pieces) if (q.alive && q.side !== side){ const a = g.aimAt(p, q.x, q.y); if (a) tries.push(a); }
    }
    for (const a of tries){
      if (!a || !a.valid || g.launchError(p, a)) continue;
      out.push({piece:p.type, from:[+p.x.toFixed(2), +p.y.toFixed(2)], to:[+a.ex.toFixed(2), +a.ey.toFixed(2)], caps:a.caps.map(c => c.type)});
      if (out.length >= max) return out;
      break; // one per piece is enough to show it
    }
  }
  return out;
}

const results = [];
let totalTries = 0, totalMate = 0;
const t0 = performance.now();

for (const m of C.MATES){
  let validTries = 0, checkCount = 0, mateCount = 0;
  const allEscapes = [];
  for (let k = 0; k < triesArg; k++){
    const g = E.createGame({params: P, seed: 1});
    g.setup();
    g.st.running = true;
    const side = C.load(g, m.fen);

    const rng = E.mulberry32(1000 + k);
    for (const p of g.pieces){
      p.x = Math.max(0.45, Math.min(7.55, p.x + (rng() * 2 - 1) * jitterArg));
      p.y = Math.max(0.45, Math.min(7.55, p.y + (rng() * 2 - 1) * jitterArg));
    }

    let skip = false;
    for (let i = 0; i < g.pieces.length; i++){
      for (let j = i + 1; j < g.pieces.length; j++){
        const dx = g.pieces[i].x - g.pieces[j].x;
        const dy = g.pieces[i].y - g.pieces[j].y;
        if (Math.sqrt(dx*dx + dy*dy) < 0.9){ skip = true; break; }
      }
      if (skip) break;
    }
    if (skip) continue;

    validTries++;
    const isCheck = !!g.kingThreat(side);
    const isMate = isCheck && !g.canMove(side);
    if (isCheck) checkCount++;
    if (isMate) mateCount++;

    if (isCheck && !isMate){
      const esc = escapes(g, side, 3);
      for (const e of esc) allEscapes.push({try: k + 1, ...e});
    }
  }
  totalTries += validTries;
  totalMate += mateCount;
  results.push({id: m.id, name: m.name, tries: validTries, check: checkCount, mate: mateCount, escapes: allEscapes});

  if (!json){
    console.log(`${m.id.padEnd(12)}  mate ${String(mateCount).padStart(2)}/${validTries}  check ${String(checkCount).padStart(2)}/${validTries}`);
    for (const e of allEscapes) console.log(`  try ${e.try}: ${e.piece}(${e.from.join(',')}) -> (${e.to.join(',')})${e.caps.length ? ' x'+e.caps.join('') : ''}`);
  }
}

if (json) console.log(JSON.stringify(results, null, 2));
else {
  console.log(`\n${totalMate}/${totalTries} are mate in Chess Two`);
}
console.log(`Done in ${(performance.now() - t0).toFixed(0)}ms`);
