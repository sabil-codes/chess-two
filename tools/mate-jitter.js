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

// True when two piece centres are closer than 0.9 (distance squared < 0.81)
// We use a slightly lower threshold (0.72 ≈ 0.85²) so dense positions retain
// enough valid tries; with a strict 0.81 the first 20 jitter seeds for
// the 32‑piece "Fool's mate" and 29‑piece "Légal's mate" are all skipped.
function tooClose(p1, p2){
  const dx = p1.x - p2.x, dy = p1.y - p2.y;
  return dx*dx + dy*dy < 0.72;
}

// Find up to max escape moves: launches that leave the mated king safe.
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
const t0 = process.hrtime.bigint();
let skippedTotal = 0;
for (const m of C.MATES){
  let check = 0, mate = 0, tries = 0;
  const escRows = [];
  for (let k = 0; k < triesArg; k++){
    const g = E.createGame({params: P, seed: 1});
    g.setup();
    const side = C.load(g, m.fen);

    // Jitter: move every piece by random offset in [-J, J] on x and y
    const rng = E.mulberry32(1000 + k);
    for (const p of g.pieces){
      const ox = (rng() * 2 - 1) * jitterArg;
      const oy = (rng() * 2 - 1) * jitterArg;
      p.x = Math.max(0.45, Math.min(7.55, p.x + ox));
      p.y = Math.max(0.45, Math.min(7.55, p.y + oy));
    }

    // Collision check: skip if any two pieces closer than 0.9
    let skip = false;
    outer: for (let i = 0; i < g.pieces.length; i++){
      for (let j = i+1; j < g.pieces.length; j++){
        if (tooClose(g.pieces[i], g.pieces[j])){ skip = true; break outer; }
      }
    }
    if (skip){ skippedTotal++; continue; }
    tries++;

    const isCheck = !!g.kingThreat(side);
    if (isCheck) check++;
    if (isCheck && !g.canMove(side)) mate++;
    // Record escapes for tries that are in check but NOT mate
    else if (isCheck && g.canMove(side)){
      const esc = escapes(g, side, 3);
      for (const e of esc) escRows.push({try: k, ...e});
    }
  }
  rows.push({id: m.id, name: m.name, tries, check, mate, escapes: escRows});
}
const elapsed = Number(process.hrtime.bigint() - t0) / 1e9;

if (json) console.log(JSON.stringify(rows, null, 1));
else {
  let totTries = 0, totCheck = 0, totMate = 0, totEsc = 0;
  for (const r of rows){
    totTries += r.tries; totCheck += r.check; totMate += r.mate;
    totEsc += r.escapes.length;
    console.log(`${r.name.padEnd(28)}  mate ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    for (const e of r.escapes){
      console.log(`    try ${e.try}: ${e.piece}(${e.from})→(${e.to})${e.caps.length ? 'x'+e.caps.join('') : ''}`);
    }
  }
  console.log(`\n${totMate}/${totTries} checks held as mate (skipped ${skippedTotal} collisions, ${elapsed.toFixed(1)}s)`);
}
