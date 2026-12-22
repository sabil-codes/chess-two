#!/usr/bin/env node
// Puzzle proof: shows that a puzzle has exactly one answer, and writes down why every other launch fails.
//
//   node tools/puzzle-prove.js                 prove every puzzle and rewrite server/puzzle-proof.js
//   node tools/puzzle-prove.js <id> [<id>...]  prove some of them (and update only those)
//   node tools/puzzle-prove.js --dry [<id>]    prove, write nothing
//   node tools/puzzle-prove.js --file x.json   prove drafts from a JSON file (an array of catalog entries), write nothing
//   JOBS=4 sets how many run side by side; STEP=.0131 proves it again on a different grid.
//
// THE CLAIM. "Exactly one answer" means one idea at every launch of the line: one piece doing one thing, which for a
// piece that slides is one unbroken stretch of landing spots. Everything outside it fails against best play.
//
// HOW. Launches follow chess lines, so the only thing that varies smoothly is how far a piece goes. Every line of every
// White piece is swept in steps of STEP (0.0173 of a square: under one pixel on a phone), and every capture, jump and king step
// is tried once. After each, every Black launch is tried (swept too), and after those every White launch, down to the last
// move. A puzzle passes only if
//   1. the answers form one idea, wide enough to aim at (WIDE), whose edges are then found to a thousandth;
//   2. every other launch has a named Black reply after which White has no mate in the launches left;
//   3. in the line shown to the player each later launch is just as unique;
//   4. nudging every piece by up to 0.004 of a square, eight times, leaves the same single answer (no knife edges);
//   5. the REAL engine agrees: it calls checkmate at the end of the answer after every Black reply, and never calls it
//      after a White launch the solver says is not mate.
// What a sweep can still miss: a second answer narrower than 0.0173 of a square between two samples. Nobody could aim it.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fork } = require('node:child_process');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const S = require('../server/puzzle-solver.js');
const J = require('../server/puzzle-judge.js');
const { ideasOf } = require('./puzzle-lib.js');

const STEP = +(process.env.STEP || .0173), WIDE = .12;
const OUT = path.join(__dirname, '..', 'server', 'puzzle-proof.js');
const r3 = v => Math.round(v * 1000) / 1000;
const make = (p, m) => m.pass ? p.clone() : S.make(p, m.i, m.x, m.y, m.c, new S.Pos());
const same = (a, b) => a.i === b.i && a.l === b.l;
const gone = (p, m) => Math.hypot(m.x - p.x[m.i], m.y - p.y[m.i]); // how far a launch really went

// how deep each level is swept, by moves left
const fine = n => n >= 3 ? .0487 : n === 2 ? .0289 : STEP;

// White has just played; n White launches are left. The Black reply that spoils everything, or null.
// The clearest replies are looked at first, so the page has something worth showing.
function refutation(o, n, h, moved){
  const list = S.replies(o, 1, h);
  const k = o.k[1];
  const worth = m => m.pass ? 9 : m.c === moved ? 0 : m.i === k ? 1 : m.c >= 0 ? 2 : 3;
  list.sort((a, b) => worth(a) - worth(b));
  for (const m of list) if (spoils(o, m, n, h)) return m;
  return null;
}
function spoils(o, m, n, h){ const q = make(o, m); return !q.a[q.k[0]] || !S.canForce(q, 0, n, h, 4); }

// does launch m of White reach the goal? For a wrong one, `by` is the reply that shows it.
function verdict(p, m, goal, n, hint, hold = .0289){
  const o = make(p, m);
  if (goal.type === 'hold'){
    let by = null; S.mates(o, 1, hold, (i, x, y, c, l, t, ax, ay) => { by = { i, x, y, c, l, t, ax, ay }; return true; });
    return by ? { ok: false, by } : { ok: true };
  }
  if (S.isMate(o, 1, .02)) return { ok: true, mate: true };
  if (S.inCheck(o, 0)) return { ok: false, by: null };
  if (n === 1){ // the escape
    let by = null; const rs = S.replies(o, 1, .3), k = o.k[1];
    by = rs.find(q => q.c === m.i) || rs.find(q => q.i === k) || rs.find(q => q.c >= 0) || rs[0];
    return { ok: false, by };
  }
  if (hint){ // the reply that refuted the launch next to this one usually refutes this one too
    const same1 = S.replies(o, 1, .0973).find(q => !q.pass && q.i === hint.i && q.c === hint.c && Math.hypot(q.x - hint.x, q.y - hint.y) < .12);
    if (same1 && spoils(o, same1, n - 1, fine(n))) return { ok: false, by: same1 };
  }
  const by = refutation(o, n - 1, fine(n), m.i);
  return by ? { ok: false, by } : { ok: true };
}

// every launch of the position judged: {keys: the ones that work, cells: ranges of the ones that do not}
function judgeAll(p, goal, n, step){
  const keys = [], cells = []; let count = 0, last = null;
  S.sweep(p, 0, step, (i, x, y, c, l, t, ax, ay) => {
    if (S.exposesKing(p, i, x, y, c)) return false;
    const m = { i, x, y, c, l, t, ax, ay }; count++;
    const joins = last && same(last.m, m) && l < 100 && (l < 8 || l === 50);
    const v = verdict(p, m, goal, n, joins ? last.by : null);
    if (v.ok){ keys.push(m); last = null; return false; }
    const d = r3(gone(p, m)), by = v.by;
    if (joins && by && last.by && by.i === last.by.i && by.c === last.by.c && Math.hypot(by.x - last.by.x, by.y - last.by.y) < .12){ last.cell[4] = d; last.m = m; return false; }
    const cell = [i, l, c, d, d, by && !by.pass ? [by.i, r3(by.ax), r3(by.ay)] : null];
    cells.push(cell); last = { m, by, cell };
    return false;
  });
  return { keys, cells, count };
}
// the exact edge between a working and a failing distance on one line
function edge(p, good, bad, goal, n){
  let a = good.t, b = bad;
  for (let k = 0; k < 12; k++){
    const mid = (a + b) / 2; let hit = null;
    const dx = (good.ax - p.x[good.i]) / good.t, dy = (good.ay - p.y[good.i]) / good.t;
    hit = S.launchAt(p, good.i, good.l, mid);
    if (hit && !S.exposesKing(p, hit.i, hit.x, hit.y, hit.c) && hit.c === good.c && verdict(p, Object.assign(hit, { ax: p.x[good.i] + dx * mid, ay: p.y[good.i] + dy * mid }), goal, n, null, .0061).ok) a = mid; else b = mid;
  }
  return a;
}

const show = (p, m) => `${S.NAME[p.t[m.i]]}${m.i} ${m.c >= 0 ? 'takes ' + S.NAME[p.t[m.c]] + m.c + ' at ' : 'to '}(${m.x.toFixed(2)}, ${m.y.toFixed(2)})`;

function uniqueKey(p, goal, n, step, errs, label){
  const { keys, cells, count } = judgeAll(p, goal, n, step);
  const ideas = ideasOf(keys, step);
  if (ideas.length !== 1){ errs.push(`${label}: ${ideas.length} answers: ${ideas.slice(0, 5).map(g => show(p, g[g.length >> 1])).join('; ')}`); return { cells, count, ideas }; }
  const g = ideas[0], m = g[g.length >> 1], out = { cells, count, ideas, m, range: null };
  if (m.l < 8 || m.l === 50){
    const w = m.l === 50 ? (p.m[m.i] ? 1.05 : 2.05) : 12;
    const lo = edge(p, g[0], Math.max(0, g[0].t - step), goal, n), hi = edge(p, g[g.length - 1], Math.min(w, g[g.length - 1].t + step), goal, n);
    const A = S.launchAt(p, m.i, m.l, lo), B = S.launchAt(p, m.i, m.l, hi);
    out.range = [r3(gone(p, A) + .0004), r3(gone(p, B) - .0004)];
    if (out.range[1] - out.range[0] < WIDE) errs.push(`${label}: the answer is only ${(out.range[1] - out.range[0]).toFixed(3)} wide`);
  }
  return out;
}

function engineMates(g, m){ // the real engine's word on one White launch
  const c = P.cloneGame(E, g), r = P.play(E, c, 'w', { i: m.i, x: m.ax, y: m.ay });
  if (!r.ok) return null;
  P.runToRest(E, c);
  return { mate: c.st.over === 'w', g: c };
}

function prove(pz){
  const t0 = Date.now(), errs = [], n = pz.moves || 1, goal = pz.goal, info = { id: pz.id };
  const list = pz.pieces, p = S.fromList(list), g0 = P.setupPuzzleGame(E, pz);
  const ov = P.overlapError(g0); if (ov) errs.push(ov);
  if (S.inCheck(p, 1)) errs.push('Black is already in check');
  if (Object.keys(pz.params || {}).length) errs.push('only the default rules can be proven');
  const K = uniqueKey(p, goal, n, STEP, errs, 'launch 1');
  Object.assign(info, { launches: K.count, cells: K.cells.length });
  if (!K.m) return { errs, info, ms: Date.now() - t0 };
  info.key = show(p, K.m); info.range = K.range;
  if (n > 1 && goal.type === 'mate' && S.canForce(p, 0, n - 1, .0487)) errs.push('there is a quicker mate');

  // the player's line: the catalog's solution, each launch the only one, against the catalog's replies
  const line = [];
  let q = p, step = K; const first = pz.solution[0];
  for (let k = 0; k < n; k++){
    const left = n - k, want = pz.solution[k];
    if (k > 0) step = uniqueKey(q, goal, left, STEP, errs, `launch ${k + 1}`);
    if (!step.m) break;
    const aim = want.at !== undefined ? { x: q.x[want.at], y: q.y[want.at] } : want;
    const hit = J.launchOf(q, want.i, aim.x, aim.y);
    if (!hit || !J.within(hit, { i: step.m.i, l: step.m.l, c: step.m.c, range: step.range })) errs.push(`launch ${k + 1}: the catalog plays ${JSON.stringify(want)}, the proof says ${show(q, step.m)} ${JSON.stringify(step.range || '')}`);
    line.push({ launch: show(q, step.m), range: step.range, tried: step.count });
    const o = make(q, hit || step.m);
    if (k === n - 1) break;
    const reps = S.replies(o, 1, STEP); if (k === 0) info.replies = reps.length;
    const wr = (pz.replies || [])[k];
    if (!wr){ errs.push(`no reply written for launch ${k + 1}`); break; }
    const ra = wr.at !== undefined ? { x: o.x[wr.at], y: o.y[wr.at] } : wr, rh = J.launchOf(o, wr.i, ra.x, ra.y);
    if (!rh || S.exposesKing(o, rh.i, rh.x, rh.y, rh.c)){ errs.push(`Black cannot play reply ${k + 1}`); break; }
    line.push({ reply: show(o, rh) });
    q = make(o, rh);
  }
  info.line = line;

  // the same single answer when every piece is nudged a little
  const rng = E.mulberry32(5); let steady = 0;
  for (let k = 0; k < 8; k++){
    const j = list.map(a => { const b = a.slice(); b[2] = Math.min(7.55, Math.max(.45, a[2] + (rng() - .5) * .008)); b[3] = Math.min(7.55, Math.max(.45, a[3] + (rng() - .5) * .008)); return b; });
    if (P.overlapError(P.setupPuzzleGame(E, { pieces: j }))) { steady++; continue; }
    const jp = S.fromList(j), keys = []; let bad = false;
    const add = m => { if (keys.length && !(same(keys[keys.length - 1], m) && (m.l >= 8 && m.l !== 50 || Math.abs(keys[keys.length - 1].t - m.t) < .16))) bad = true; keys.push(m); return bad; };
    if (goal.type === 'hold') S.sweep(jp, 0, .0973, (i, x, y, c, l, t, ax, ay) => { if (S.exposesKing(jp, i, x, y, c)) return false; const m = { i, x, y, c, l, t, ax, ay }; return verdict(jp, m, goal, 1).ok && add(m); });
    else if (n === 1) S.mates(jp, 0, .0973, (i, x, y, c, l, t, ax, ay) => add({ i, x, y, c, l, t, ax, ay }));
    else S.forcing(jp, 0, n, n > 2 ? .19 : .0973, 5, add);
    if (!bad && keys.length && same(keys[0], K.m)) steady++;
  }
  info.steady = `${steady}/8`;
  if (steady < 8) errs.push(`only ${steady} of 8 nudged copies keep the same single answer`);

  // the real engine: right launches mate after every reply, wrong ones never do
  let played = 0;
  const spots = K.range ? [K.range[0] + .004, (K.range[0] + K.range[1]) / 2, K.range[1] - .004].map(d => J.atDistance(p, K.m, d)) : [K.m];
  const after = (g, m, side) => { const c = P.cloneGame(E, g); if (!P.play(E, c, side, { i: m.i, x: m.ax, y: m.ay }).ok) return null; P.runToRest(E, c); played++; return c; };
  const wins = (g, left) => { // can White finish from here, by the engine's own word?
    const s = S.fromGame(g); let ok = false;
    if (left === 1){ S.mates(s, 0, .0487, (i, x, y, c, l, t, ax, ay) => { const e = after(g, { i, ax, ay }, 'w'); return ok = !!e && e.st.over === 'w'; }); return ok; }
    if (wins(g, 1)) return true;
    S.forcing(s, 0, left, .0973, 5, m => { const e = after(g, m, 'w'); return ok = !!e && (e.st.over === 'w' || all(e, left - 1, .39)); });
    return ok;
  };
  const all = (g, left, h) => { for (const m of S.replies(S.fromGame(g), 1, h)){ if (m.pass) continue; const c = after(g, m, 'b'); if (!c) continue; if (c.st.over || !wins(c, left)) return false; } return true; };
  for (const m of spots){
    const c = after(g0, m, 'w');
    if (!c){ errs.push('the engine refuses the answer'); continue; }
    if (goal.type === 'mate' && n === 1 ? c.st.over !== 'w' : goal.type === 'hold' ? !!c.st.over : c.st.over || !all(c, n - 1, n > 2 ? .29 : .0973)) errs.push(`the engine does not agree that ${show(p, m)} works`);
  }
  if (goal.type === 'mate'){
    const wrongMate = (g, s, what) => S.sweep(s, 0, .0973, (i, x, y, c, l, t, ax, ay) => {
      if (S.exposesKing(s, i, x, y, c)) return false;
      const o = S.make(s, i, x, y, c, new S.Pos()); if (!S.inCheck(o, 1) || S.isMate(o, 1, .02)) return false;
      const e = after(g, { i, ax, ay }, 'w'); if (e && e.st.over === 'w' && !S.isMate(S.fromGame(Object.assign(e)), 1, .02)) errs.push(`the engine calls mate too early (${what}, ${show(s, { i, x, y, c })})`);
      return false;
    });
    wrongMate(g0, p, 'launch 1');
    if (n === 2) for (const cell of K.cells){
      if (!cell[5]) continue;
      const m = J.atDistance(p, { i: cell[0], l: cell[1], c: cell[2] }, (cell[3] + cell[4]) / 2); if (!m) continue;
      const c1 = after(g0, m, 'w'); if (!c1 || c1.st.over) continue;
      const c2 = after(c1, { i: cell[5][0], ax: cell[5][1], ay: cell[5][2] }, 'b'); if (!c2 || c2.st.over) continue;
      wrongMate(c2, S.fromGame(c2), 'after ' + show(p, m));
    }
  }
  info.enginePlayed = played;
  const proof = { h: J.hashOf(pz), n: K.count, key: { i: K.m.i, l: K.m.l, c: K.m.c, range: K.range }, cells: K.cells };
  return { errs, info, proof, ms: Date.now() - t0 };
}

if (process.send) process.on('message', pz => { let r; try { r = prove(pz); } catch (e){ r = { errs: ['crashed: ' + e.stack], info: { id: pz.id } }; } process.send(r); });
else if (require.main === module) (async () => {
  S.checkRules(E.DEFAULTS);
  const args = process.argv.slice(2), dry = args.includes('--dry'), fi = args.indexOf('--file');
  const C = require('../server/puzzle-catalog.js');
  let list = fi >= 0 ? JSON.parse(fs.readFileSync(args[fi + 1], 'utf8')) : C.PUZZLES;
  const ids = args.filter((a, k) => !a.startsWith('--') && args[k - 1] !== '--file');
  if (ids.length) list = list.filter(p => ids.includes(p.id));
  const out = new Map(), todo = list.slice().sort((a, b) => (b.moves || 1) - (a.moves || 1));
  let bad = 0; const reports = [];
  await Promise.all(Array.from({ length: Math.min(+(process.env.JOBS || 4), todo.length) }, () => new Promise(fin => {
    const w = fork(__filename);
    const next = () => { const pz = todo.shift(); if (!pz){ w.kill(); fin(); return; } w.send(pz); };
    w.on('message', r => {
      if (r.errs.length) bad++;
      if (r.proof) out.set(r.info.id, r.proof);
      reports.push({ ...r.info, ms: r.ms, problems: r.errs });
      console.log(`${r.errs.length ? 'FAIL' : 'ok  '} ${r.info.id}: ${r.info.launches} launches, answer ${r.info.key || '-'}${r.info.range ? ' ' + JSON.stringify(r.info.range) : ''}, ${r.info.replies ?? 0} replies, engine played ${r.info.enginePlayed ?? 0}, ${(r.ms / 1000).toFixed(1)} s`);
      for (const e of r.errs) console.log('       ' + e);
      next();
    });
    next();
  })));
  if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify(reports, null, 1));
  console.log(`${list.length} puzzles, ${bad} with problems`);
  if (!dry && fi < 0){
    const old = fs.existsSync(OUT) ? require(OUT) : {}, all = {};
    for (const p of C.PUZZLES){ const v = out.get(p.id) || old[p.id]; if (v) all[p.id] = v; }
    fs.writeFileSync(OUT, `// GENERATED by tools/puzzle-prove.js: do not edit. SERVER ONLY (it holds the answers).\n// Per puzzle: h, a hash of the position it was proven for; n, how many launches were tried; key, the one that works\n// (piece i, line l, captured piece c, and how far it may go); cells, every wrong launch as a range\n// [i, l, c, from, to, [piece, x, y]] with the Black reply that refutes it.\n'use strict';\nmodule.exports = {\n${Object.entries(all).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
  }
  process.exit(bad ? 1 : 0);
})();
module.exports = { prove, judgeAll };
