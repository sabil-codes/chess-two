// Checks every standard checkmate in engine/mate-corpus.js against Squareless Chess's rules.
//   node tools/mate-probe.js [--json] [key=value ...]   (extra keys override the default params, e.g. kingRange=1.2)
// For each position: is the king in check, does the engine call it mate, and if not, the launches that escape.
'use strict';
const E = require('../engine/engine.js');
const C = require('../engine/mate-corpus.js');

const over = {};
for (const a of process.argv.slice(2)){
  const m = /^(\w+)=(.*)$/.exec(a); if (!m) continue;
  over[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : isNaN(+m[2]) ? m[2] : +m[2];
}
const json = process.argv.includes('--json');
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

const rows = [];
for (const m of C.MATES){
  const g = E.createGame({params:P, seed:1}); g.setup(); g.st.running = true;
  const side = C.load(g, m.fen);
  const check = !!g.kingThreat(side);
  const can = g.canMove(side);
  const esc = can ? escapes(g, side) : [];
  rows.push({id:m.id, name:m.name, check, mate:check && !can, escapes:esc});
}
if (json) console.log(JSON.stringify(rows, null, 1));
else {
  for (const r of rows){
    const tag = r.mate ? 'MATE ' : r.check ? 'check' : 'NO CHECK';
    console.log(`${tag.padEnd(8)} ${r.name}${r.escapes.length ? '  escapes: '+r.escapes.map(e => `${e.piece}(${e.from})->(${e.to})${e.caps.length ? 'x'+e.caps.join('') : ''}`).join(', ') : ''}`);
  }
  console.log(`\n${rows.filter(r => r.mate).length}/${rows.length} are mate in Squareless Chess`);
}
