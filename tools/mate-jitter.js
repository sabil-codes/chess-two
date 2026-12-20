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

function dist(a, b){
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx*dx + dy*dy);
}

const t0 = process.hrtime.bigint();
const rows = [];
let totalSkipped = 0;
let totalTries = 0;
let totalCheck = 0;
let totalMate = 0;

for (const m of C.MATES){
  const r = {id: m.id, name: m.name, tries: 0, check: 0, mate: 0, escapes: []};
  for (let k = 0; k < N; k++){
    const g = E.createGame({params: P, seed: 1});
    g.setup();
    g.st.running = true;
    g.st.phase = 'aim';
    g.st.over = null;
    g.st.left = 1;
    const mated = C.load(g, m.fen);
    const rng = E.mulberry32(1000 + k);

    // jitter
    for (const p of g.pieces){
      const ox = (rng() * 2 - 1) * J;
      const oy = (rng() * 2 - 1) * J;
      p.x = Math.max(0.45, Math.min(7.55, p.x + ox));
      p.y = Math.max(0.45, Math.min(7.55, p.y + oy));
    }

    // collision check
    let skip = false;
    for (let i = 0; i < g.pieces.length && !skip; i++){
      if (!g.pieces[i].alive) continue;
      for (let j = i + 1; j < g.pieces.length && !skip; j++){
        if (!g.pieces[j].alive) continue;
        if (dist(g.pieces[i], g.pieces[j]) < 0.85){ skip = true; }
      }
    }
    if (skip){ totalSkipped++; continue; }

    r.tries++;
    totalTries++;

    const kingInCheck = !!g.kingThreat(mated);
    if (kingInCheck) totalCheck++;
    r.check++;

    const noEscape = !g.canMove(mated);
    if (kingInCheck && noEscape){
      r.mate++;
      totalMate++;
    } else if (kingInCheck && !noEscape){
      // record up to 3 escapes
      const esc = escapes(g, mated, 3);
      for (const e of esc){
        r.escapes.push({try: k, piece: e.piece, from: e.from, to: e.to, caps: e.caps});
      }
    }
  }
  rows.push(r);
}

const elapsed = Number(process.hrtime.bigint() - t0) / 1e9;

if (json){
  console.log(JSON.stringify(rows, null, 2));
} else {
  for (const r of rows){
    const tag = r.mate >= r.tries ? 'mate' : r.check > 0 ? 'check' : 'safe';
    console.log(`${r.id.padEnd(14)} ${tag.padEnd(5)} ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    for (const e of r.escapes){
      console.log(`  try ${e.try}: ${e.piece}(${e.from}) -> (${e.to})${e.caps.length ? ' x'+e.caps.join('') : ''}`);
    }
  }
  console.log(`\n${totalMate}/${totalCheck} in-check tries are mate, ${rows.filter(r=>r.tries>0).length} positions tested`);
  if (totalSkipped > 0) console.log(`Skipped ${totalSkipped} collision tries`);
  console.log(`${elapsed.toFixed(1)}s`);
}
