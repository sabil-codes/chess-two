#!/usr/bin/env node
// Puzzle lab: checks and tunes the puzzle catalog against the real engine.
//
//   node tools/puzzle-lab.js                 report on every puzzle
//   node tools/puzzle-lab.js <id> [<id>...]  report on some puzzles
//   node tools/puzzle-lab.js --map <id>      also list every distinct launch that solves it (the "solution map")
//   node tools/puzzle-lab.js --sound <id>    two-move puzzles: check every defender reply still loses
//   node tools/puzzle-lab.js --file x.json   report on draft puzzles in a JSON file (an array of catalog entries)
//
// Per puzzle it prints: whether the intended line solves, whether each listed wrong try fails, how much aim
// slack the solution has, and the share of distinct launches (grid sweep over every piece) that solve.
'use strict';
const fs = require('node:fs');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const C = require('../server/puzzle-catalog.js');

// every distinct launch the solver could make in game g (grid sweep, deduplicated by what the engine would do)
function distinctLaunches(g, side, step = .1){
  const out = [], seen = new Set();
  g.pieces.forEach((p, i) => {
    if (!p.alive || p.side !== side) return;
    for (let x = .05; x < 8; x += step) for (let y = .05; y < 8; y += step){
      const a = g.aimAt(p, x, y);
      if (!a || g.launchError(p, a)) continue;
      const key = `${i}:${a.mode}:${a.ex.toFixed(2)}:${a.ey.toFixed(2)}:${a.caps.map(q => g.pieces.indexOf(q)).join('.')}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ i, x: +x.toFixed(3), y: +y.toFixed(3), desc: `@(${x.toFixed(2)},${y.toFixed(2)}) ${p.type}#${i}->(${a.ex.toFixed(2)},${a.ey.toFixed(2)})${a.caps.length ? ' x' + a.caps.map(q => q.type).join('') : ''}` });
    }
  });
  return out;
}

function report(pz, opts){
  const lines = [];
  const say = s => lines.push(s);
  const g0 = P.setupPuzzleGame(E, pz);
  const ov = P.overlapError(g0);
  say(`== ${pz.id} [tier ${pz.tier}] ${pz.title}`);
  if (ov){ say('  OVERLAP: ' + ov); return { ok: false, lines }; }
  let ok = true;
  const sol = C.playLine(E, pz, pz.solution);
  say(`  solution: ${sol.status} - ${sol.reason}  steps: ${JSON.stringify(sol.steps.map(s => s.side + s.move.i + '@' + (s.move.x ?? 'e') + ',' + (s.move.y ?? '')))}`);
  if (sol.status !== 'solved') ok = false;
  for (const w of pz.wrong || []){
    const r = C.playLine(E, pz, w.line);
    const bad = r.status === 'solved';
    if (bad) ok = false;
    say(`  wrong ${bad ? 'SOLVES!' : 'fails '} (${r.status}: ${r.reason}) - ${w.note}`);
  }
  // aim slack on the solver's moves: nudge each aim point by d in 8 directions
  for (const d of [.05, .1, .2]){
    let good = 0, n = 0;
    for (let a = 0; a < 8; a++){
      const line = pz.solution.map(m => m.k === 'e' ? m : Object.assign({}, m, { x: (m.x ?? 0) + Math.cos(a * Math.PI / 4) * d, y: (m.y ?? 0) + Math.sin(a * Math.PI / 4) * d }));
      n++; if (C.playLine(E, pz, line).status === 'solved') good++;
    }
    say(`  aim slack ±${d}: ${good}/${n}`);
  }
  // first-move sweep
  const L = distinctLaunches(g0, pz.turn || 'w', opts.step || .1);
  let solved = 0, cont = 0;
  const winners = [];
  for (const m of L){
    if ((pz.moves || 1) === 1){
      const r = P.evaluateLine(E, pz, [m], C.secretOf(pz));
      if (r.status === 'solved'){ solved++; winners.push(m.desc); }
    } else {
      const r = C.playLine(E, pz, [m].concat(pz.solution.slice(1)));
      if (r.status === 'solved'){ solved++; winners.push(m.desc + ' (+ intended 2nd)'); }
    }
  }
  say(`  sweep: ${solved}/${L.length} distinct first launches solve (${(100 * solved / Math.max(1, L.length)).toFixed(1)}%)`);
  if (opts.map) for (const w of winners) say('    ' + w);
  return { ok, lines, rate: solved / Math.max(1, L.length) };
}

// two-move puzzles: after the intended first move, every defender reply must still lose to some second move
function soundness(pz){
  const first = P.evaluateLine(E, pz, [C.resolveMove(P.setupPuzzleGame(E, pz), pz.solution[0])], C.secretOf(pz));
  if (first.status !== 'continue') return [`  first move: ${first.status} ${first.reason}`];
  // rebuild the position after move 1 only
  const g = P.setupPuzzleGame(E, pz);
  P.play(E, g, 'w', first.steps[0].move); P.runToRest(E, g);
  const out = [];
  for (const rep of P.sideMoves(g, 'b')){
    const c = P.cloneGame(E, g);
    if (!P.play(E, c, 'b', rep).ok) continue;
    P.runToRest(E, c);
    if (c.st.over){ out.push(`  reply ${JSON.stringify(rep)} ends the game: ${c.st.reason}`); continue; }
    let win = null;
    for (const m of distinctLaunches(c, 'w', .1)){
      const d = P.cloneGame(E, c);
      if (!P.play(E, d, 'w', m).ok) continue;
      P.runToRest(E, d);
      if (d.st.over === 'w'){ win = m.desc; break; }
      if (pz.goal.type === 'material'){
        const rep2 = P.defenderReply(E, d, 'b');
        if (rep2){ P.play(E, d, 'b', rep2); P.runToRest(E, d); }
        const g0 = P.setupPuzzleGame(E, pz);
        if (!d.st.over && P.balance(d, 'w') - P.balance(g0, 'w') >= pz.goal.min){ win = m.desc; break; }
      }
    }
    out.push(`  reply ${rep.i}@${rep.x},${rep.y}: ${win ? 'white wins with ' + win : 'REFUTES (no winning 2nd move)'}`);
  }
  return out;
}

const args = process.argv.slice(2);
const opts = { map: args.includes('--map'), sound: args.includes('--sound') };
let list = C.PUZZLES;
const fi = args.indexOf('--file');
if (fi >= 0) list = C.normalize(JSON.parse(fs.readFileSync(args[fi + 1], 'utf8')));
const ids = args.filter((a, k) => !a.startsWith('--') && args[k - 1] !== '--file');
if (ids.length) list = list.filter(p => ids.includes(p.id));
let bad = 0;
for (const pz of list){
  const r = report(pz, opts);
  if (!r.ok) bad++;
  console.log(r.lines.join('\n'));
  if (opts.sound && (pz.moves || 1) > 1) console.log(soundness(pz).join('\n'));
}
console.log(`\n${list.length} puzzles, ${bad} with problems`);
process.exit(bad ? 1 : 0);
