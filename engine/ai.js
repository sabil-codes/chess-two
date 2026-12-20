// Squareless Chess computer player: shared by the browser game and the Node practice bot.
//
// No DOM, no timers. Purely inspects/temporarily simulates a createGame() instance (always
// restoring state in try/finally) and returns recommended launch actions cleanly.
//
// Browser: <script src="../engine/ai.js"></script> after engine.js -> window.ChessTwoAI
// Node:    const AI = require('./ai.js');
(function (root, factory){
  const api = factory(typeof root !== 'undefined' ? root.ChessTwoEngine : null);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChessTwoAI = api;
})(typeof self !== 'undefined' ? self : this, function (browserEngine){
"use strict";

function resolveE(E){
  if (E) return E;
  if (browserEngine) return browserEngine;
  if (typeof require === 'function') return require('./engine.js');
  throw new Error('ChessTwoEngine must be loaded before ChessTwoAI');
}

const LEVELS = {
  easy: {
    level: 'easy', label: 'Easy',
    interval: 1.5, noise: 1.6, risk: 0.35, dodge: 0.35, think: 0.5, qte: 0.3,
    depth: 1, beam: 0, replyBeam: 0, qDepth: 0, richCands: false, useBoost: 0, budgetMs: 12,
  },
  normal: {
    level: 'normal', label: 'Normal',
    interval: 0.85, noise: 0.18, risk: 0.9, dodge: 0.78, think: 0.65, qte: 0.65,
    depth: 2, beam: 8, replyBeam: 6, qDepth: 1, richCands: true, useBoost: 0.4, budgetMs: 35,
  },
  hard: {
    level: 'hard', label: 'Hard',
    interval: 0.48, noise: 0.02, risk: 1.0, dodge: 1.0, think: 0.8, qte: 0.9,
    depth: 2, beam: 14, replyBeam: 10, qDepth: 2, richCands: true, useBoost: 0.75, budgetMs: 75,
  },
  master: {
    level: 'master', label: 'Master',
    interval: 0.36, noise: 0, risk: 1.05, dodge: 1.0, think: 0.9, qte: 0.98,
    depth: 3, beam: 16, replyBeam: 10, qDepth: 2, richCands: true, useBoost: 0.92, budgetMs: 140,
  },
};

function levelConfig(mode){
  return LEVELS[mode] || LEVELS.normal;
}

function nowMs(){
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}

function actionKey(g, a){
  return `${g.pieces.indexOf(a.p)}:${Math.round(a.ex * 20)},${Math.round(a.ey * 20)}:${a.mode}`;
}

function capSignature(g, a){
  return `${g.pieces.indexOf(a.p)}@${a.ex.toFixed(2)},${a.ey.toFixed(2)}:${a.caps.length}`;
}

// Root tactical candidate generator: includes engine candidates plus blocking/interposing stops,
// defensive alignments to guard hanging allies, finer slider steps, and king escape vectors.
function smartCandidates(E, g, p, rich, ctx){
  const out = [];
  const seen = new Set();
  const push = (a) => {
    if (!a || !a.valid) return;
    if (g.launchError(p, a)) return;
    const k = capSignature(g, a);
    if (seen.has(k)) return;
    seen.add(k);
    out.push(a);
  };

  for (const a of g.candidates(p)) push(a);
  if (!rich || p.type === 'n') return out;

  const P = g.P;
  const ls = g.lanes(p);
  if (!ls){
    if (ctx && ctx.attacked.has(p)){
      for (const att of g.pieces){
        if (!att.alive || att.side === p.side) continue;
        const dx = p.x - att.x, dy = p.y - att.y, L = Math.hypot(dx, dy);
        if (L > 1e-4){
          push(g.aimAt(p, p.x - dy / L * P.kingRange, p.y + dx / L * P.kingRange));
          push(g.aimAt(p, p.x + dy / L * P.kingRange, p.y - dx / L * P.kingRange));
          push(g.aimAt(p, p.x + dx / L * P.kingRange, p.y + dy / L * P.kingRange));
        }
      }
    }
    return out;
  }

  const spread = P.aimSpread * Math.PI / 180;
  const targets = [];
  if (ctx){
    if (ctx.ek) targets.push({x: ctx.ek.x, y: ctx.ek.y, kind: 'king'});
    for (const f of ctx.hanging) if (f !== p) targets.push({x: f.x, y: f.y, kind: 'rescue'});
    for (const [e, m] of ctx.threatPairs){
      if (m !== p) targets.push({x: (e.x + m.x) * 0.5, y: (e.y + m.y) * 0.5, kind: 'block', e, m});
    }
  }

  for (const ln of ls){
    const w = P.wallBounces > 0 ? ln.max : Math.min(ln.max, g.wallDist(p.x, p.y, ln.d));
    if (ln.slider && !P.slideUntilHit && w > 0.6){
      for (const dStep of [0.95, 1.85]){
        if (dStep < w - 0.15) push(g.resolveLine(p, ln.mode, ln.d, dStep));
      }
    }
    if (ln.mode === 'push'){
      if (Math.min(ln.max, w) > 1.05 && !p.moved) push(g.resolveLine(p, 'push', ln.d, Math.min(1.0, w)));
      continue;
    }
    if (ln.slider && !P.slideUntilHit){
      for (const tg of targets){
        if (tg.kind === 'block'){
          const bx = tg.m.x - tg.e.x, by = tg.m.y - tg.e.y, bL = Math.hypot(bx, by);
          if (bL < 0.2) continue;
          const ux = bx / bL, uy = by / bL;
          const det = ln.d[0] * uy - ln.d[1] * ux;
          if (Math.abs(det) > 0.08){
            const t = ((tg.e.x - p.x) * uy - (tg.e.y - p.y) * ux) / det;
            const u = ((tg.e.x - p.x) * ln.d[1] - (tg.e.y - p.y) * ln.d[0]) / det;
            if (t >= 0.2 && t <= w && u > g.R && u < bL - g.R) push(g.resolveLine(p, ln.mode, ln.d, t));
          }
        } else {
          const proj = (tg.x - p.x) * ln.d[0] + (tg.y - p.y) * ln.d[1];
          if (proj >= 0.35 && proj <= w) push(g.resolveLine(p, ln.mode, ln.d, proj));
        }
      }
    }
    if (spread > 0 && ln.mode !== 'push'){
      for (const tg of targets){
        const cx = tg.x - p.x, cy = tg.y - p.y, L = Math.hypot(cx, cy);
        if (L > 0.25 && L <= w + g.R){
          const ang = Math.abs(Math.atan2(ln.d[0] * cy - ln.d[1] * cx, ln.d[0] * cx + ln.d[1] * cy));
          if (ang <= spread) push(g.aimAt(p, tg.x, tg.y));
        }
      }
    }
  }
  return out;
}

// Fast root/node position scan: computes material, hanging pieces, guards, and endgame factor.
function analyzePosition(E, g, side){
  const en = E.other(side), VAL = E.VAL;
  const allies = [], enemies = [];
  let fk = null, ek = null, matW = 0, matB = 0;

  for (const p of g.pieces){
    if (!p.alive || p.air) continue;
    if (p.side === 'w'){
      if (p.type !== 'k') matW += VAL[p.type];
    } else if (p.type !== 'k') matB += VAL[p.type];
    if (p.side === side){
      allies.push(p);
      if (p.type === 'k') fk = p;
    } else {
      enemies.push(p);
      if (p.type === 'k') ek = p;
    }
  }

  const attacked = new Set();
  const hanging = new Set();
  const threatPairs = [];
  const enemyAttackersOf = new Map();
  const allyGuardsOf = new Map();
  const guardingThreatened = new Map();

  for (const a of allies){
    const thr = [];
    const grd = [];
    const ignA = new Set([a]);
    for (const e of enemies){
      if (!e.mv && !(g.turns() && e.rest > 1) && g.reaches(e, a.x, a.y, ignA, g.rad(a), a.type === 'k')){
        thr.push(e);
        threatPairs.push([e, a]);
      }
    }
    if (thr.length){
      attacked.add(a);
      enemyAttackersOf.set(a, thr);
    }
    for (const f of allies){
      if (f === a || f.mv) continue;
      if (g.reaches(f, a.x, a.y, ignA, g.rad(a), a.type === 'k')){
        grd.push(f);
        if (thr.length){
          let lst = guardingThreatened.get(f);
          if (!lst){ lst = []; guardingThreatened.set(f, lst); }
          lst.push(a);
        }
      }
    }
    allyGuardsOf.set(a, grd);
    if (thr.length){
      const minAtk = Math.min(...thr.map(e => VAL[e.type]));
      if (!grd.length || VAL[a.type] > minAtk) hanging.add(a);
    }
  }

  const endgame = E.clamp(1 - (matW + matB) / 36, 0, 1);
  return {
    side, en, allies, enemies, fk, ek, matW, matB, endgame,
    attacked, hanging, threatPairs, enemyAttackersOf, allyGuardsOf, guardingThreatened,
  };
}

function landingSafetyPenalty(E, myVal, threats, guards, risk){
  if (!threats.length) return 0;
  const VAL = E.VAL;
  let minAtk = Infinity;
  for (const t of threats) if (VAL[t.type] < minAtk) minAtk = VAL[t.type];
  if (!guards.length) return myVal * risk;
  if (myVal <= minAtk) return 0.18 * risk;
  if (guards.length >= threats.length) return (myVal - minAtk) * 0.88 * risk + 0.12;
  return (myVal - minAtk * 0.65) * 0.92 * risk;
}

// Root move scoring: captures, promotion, SEE + defended landing squares, rescuing/defending
// friendly pieces, discovered exposures, forks/checks, endgame king activity, and anti-shuffle.
function scoreMove(E, g, a, side, cfg, ctx, recentSet){
  const N = E.N, VAL = E.VAL;
  const p = a.p;
  let s = 0;

  let capVal = 0;
  for (const c of a.caps){
    if (c.type === 'k') return 10000;
    capVal += VAL[c.type];
  }
  s += capVal;

  const promotes = p.type === 'p' && ((side === 'b' && a.ey > N - 0.8) || (side === 'w' && a.ey < 0.8));
  const effVal = promotes ? VAL.q : VAL[p.type];
  if (promotes) s += (VAL.q - VAL.p) * 0.95;

  const origType = p.type;
  if (promotes) p.type = 'q';
  let inf;
  try {
    inf = g.influence(p, a.ex, a.ey, a);
  } finally {
    p.type = origType;
  }

  // Factor landing safety + defended squares
  s -= landingSafetyPenalty(E, p.type === 'k' ? effVal * 0.18 : effVal, inf.threats, inf.guards, cfg.risk) * (p.type === 'k' ? 2.8 : 1);
  if (inf.guards.length){
    if (!inf.threats.length) s += 0.24;
    else if (inf.guards.length >= inf.threats.length) s += 0.16;
  }

  // Moving an endangered piece to safety
  if (ctx && ctx.attacked.has(p) && !inf.threats.length){
    s += VAL[p.type] * (ctx.hanging.has(p) ? 0.95 : 0.45);
  }

  // Factor defended friendly pieces (defends / covers) and rescuing hanging teammates
  let rescued = 0, reinforced = 0, defended = 0;
  for (const ally of inf.defends){
    if (ally === p) continue;
    if (ctx && ctx.hanging.has(ally)) rescued += Math.min(4.5, 0.48 * VAL[ally.type]);
    else if (ctx && ctx.attacked.has(ally)) reinforced += Math.min(2.5, 0.25 * VAL[ally.type]);
    else defended += 0.12 + 0.025 * Math.min(VAL[ally.type], 5);
  }
  s += rescued + reinforced + Math.min(defended, 0.85);

  // Discovered exposures, abandoning defense of attacked allies, and shielding rays
  if (cfg.risk > 0.45){
    const exposed = g.exposes(p, a);
    if (exposed.length){
      const maxExp = new Map();
      for (const [, m] of exposed){
        const cur = maxExp.get(m) || 0;
        const gCount = (ctx && ctx.allyGuardsOf.get(m) || []).filter(f => f !== p).length;
        const pen = VAL[m.type] * (gCount === 0 ? 0.72 : 0.22) * cfg.risk;
        if (pen > cur) maxExp.set(m, pen);
      }
      for (const pen of maxExp.values()) s -= pen;
    }
    if (ctx && ctx.guardingThreatened.has(p)){
      for (const ally of ctx.guardingThreatened.get(p)){
        if (ally === p || a.caps.includes(ally)) continue;
        if (!inf.defends.includes(ally)) s -= Math.min(3.5, 0.4 * VAL[ally.type]) * cfg.risk;
      }
    }
    if (ctx && ctx.threatPairs.length){
      for (const [e, m] of ctx.threatPairs){
        if (m === p || a.caps.includes(e)) continue;
        if (g.reaches(e, m.x, m.y, new Set([m]), g.rad(m), m.type === 'k')){
          const ex = m.x - e.x, ey = m.y - e.y, L2 = ex * ex + ey * ey;
          if (L2 > 1e-4){
            const t = ((a.ex - e.x) * ex + (a.ey - e.y) * ey) / L2;
            if (t > 0.05 && t < 0.95){
              const px = e.x + ex * t, py = e.y + ey * t;
              if (Math.hypot(a.ex - px, a.ey - py) < g.rad(p) + g.rad(e) * 0.9){
                s += (m.type === 'k' ? 2.8 : 0.4 * VAL[m.type]);
              }
            }
          }
        }
      }
    }
  }

  // Offensive threats created (checks, forks, higher-value attacks)
  let threatsMade = 0, forkTargets = 0, checkBonus = 0;
  for (const t of inf.attacks){
    if (t.type === 'k'){
      checkBonus = Math.max(checkBonus, inf.guards.length || !inf.threats.length ? 1.65 : 0.8);
    } else {
      forkTargets++;
      const tVal = VAL[t.type];
      threatsMade += tVal > effVal ? 0.4 * (tVal - effVal) : 0.16 * Math.min(tVal, 5);
    }
  }
  s += checkBonus + Math.min(threatsMade, 3.2) + (forkTargets >= 2 && !inf.threats.length ? 0.7 : 0);

  // Positional development, centralization, pawn march, castling, endgame king activity
  const eg = ctx ? ctx.endgame : 0;
  if (p.type === 'p'){
    const adv = side === 'b' ? a.ey - p.y : p.y - a.ey;
    const rankProgress = side === 'b' ? a.ey / N : (N - a.ey) / N;
    s += ((g.turns() ? 0.34 : 0.74) + eg * 0.4) * adv + 0.25 * rankProgress * rankProgress;
  } else if (p.type !== 'k'){
    const c = (x, y) => Math.hypot(x - 4, y - 4);
    s += 0.14 * (c(p.x, p.y) - c(a.ex, a.ey));
    if (!p.moved && a.dist >= 1.15) s += p.type === 'q' ? 0.04 : 0.42;
    if (ctx && ctx.ek){
      s += (0.06 + 0.1 * eg) * (Math.hypot(p.x - ctx.ek.x, p.y - ctx.ek.y) - Math.hypot(a.ex - ctx.ek.x, a.ey - ctx.ek.y));
    }
  } else {
    if (a.mode === 'castle') s += 1.2;
    else if (eg > 0.55){
      const c = (x, y) => Math.hypot(x - 4, y - 4);
      s += 0.24 * (c(p.x, p.y) - c(a.ex, a.ey));
    } else s -= 0.48;
  }

  if (!g.turns()) s -= a.cost * 0.08;
  if (recentSet && recentSet.has(actionKey(g, a))) s -= 0.5;
  if (cfg.noise > 0) s += (Math.random() - 0.5) * cfg.noise;
  return s;
}

// Ultra-fast static evaluator used inside alphaBeta & quiesce leaves (< 0.25 ms).
// Weights material heavily, checks hanging/guarded pieces via fast attackedBy/reaches, advances pawns & attacks kings.
function evaluateBoard(E, g, perspective, turnSide){
  const VAL = E.VAL, N = E.N, en = E.other(perspective);
  let matW = 0, matB = 0, pos = 0;
  let mk = null, ek = null;
  const mine = [], theirs = [];

  for (const p of g.pieces){
    if (!p.alive || p.air) continue;
    if (p.side === 'w'){
      if (p.type !== 'k') matW += VAL[p.type];
    } else if (p.type !== 'k') matB += VAL[p.type];
    if (p.side === perspective){
      mine.push(p);
      if (p.type === 'k') mk = p;
    } else {
      theirs.push(p);
      if (p.type === 'k') ek = p;
    }
  }

  if (!ek) return 9000;
  if (!mk) return -9000;

  let score = perspective === 'w' ? matW - matB : matB - matW;
  const eg = E.clamp(1 - (matW + matB) / 36, 0, 1);

  for (const p of mine){
    if (p.type === 'k'){
      const edge = Math.min(p.x, N - p.x, p.y, N - p.y);
      pos += eg > 0.6 ? -0.05 * Math.hypot(p.x - 4, p.y - 4) : 0.06 * (2 - edge);
      continue;
    }
    if (p.type === 'p'){
      const prog = perspective === 'b' ? p.y / N : (N - p.y) / N;
      pos += (0.2 + 0.45 * eg) * prog * prog;
    } else {
      pos += 0.045 * (4 - Math.hypot(p.x - 4, p.y - 4));
    }
    // Check if our non-king piece is hung or defended
    const ign = new Set([p]);
    const atk = g.attackedBy(p.x, p.y, en, ign, g.rad(p));
    if (atk){
      const def = g.attackedBy(p.x, p.y, perspective, ign, g.rad(p));
      const pen = (!def || VAL[atk.type] < VAL[p.type]) ? (turnSide === en ? 0.55 : 0.28) : 0.08;
      score -= pen * (def && VAL[p.type] > VAL[atk.type] ? VAL[p.type] - VAL[atk.type] : VAL[p.type]);
    }
  }

  for (const q of theirs){
    if (q.type === 'k'){
      if (eg > 0.45){
        const edge = Math.min(q.x, N - q.x, q.y, N - q.y);
        pos += 0.14 * (2.5 - edge);
      }
      continue;
    }
    if (q.type === 'p'){
      const prog = en === 'b' ? q.y / N : (N - q.y) / N;
      pos -= (0.2 + 0.45 * eg) * prog * prog;
    } else {
      pos -= 0.045 * (4 - Math.hypot(q.x - 4, q.y - 4));
    }
    const ign = new Set([q]);
    const atk = g.attackedBy(q.x, q.y, perspective, ign, g.rad(q));
    if (atk){
      const def = g.attackedBy(q.x, q.y, en, ign, g.rad(q));
      const bonus = (!def || VAL[atk.type] < VAL[q.type]) ? (turnSide === perspective ? 0.55 : 0.24) : 0.06;
      score += bonus * (def && VAL[q.type] > VAL[atk.type] ? VAL[q.type] - VAL[atk.type] : VAL[q.type]);
    }
  }

  if (g.attackedBy(ek.x, ek.y, perspective, null, g.rad(ek), true)) score += 0.5;
  if (g.attackedBy(mk.x, mk.y, en, null, g.rad(mk), true)) score -= 0.55;
  return score + pos;
}

function withMove(E, g, a, fn){
  const N = E.N;
  const p = a.p, ox = p.x, oy = p.y, oType = p.type, oMoved = p.moved, oRest = p.rest;
  const rook = a.rook, rx = rook && rook.x, ry = rook && rook.y, rMoved = rook && rook.moved;
  const caps = (a.caps || []).filter(c => c.alive);
  p.x = a.ex; p.y = a.ey; p.moved = true;
  if (g.turns()) p.rest = g.P.recoveryTurns + 1;
  if (p.type === 'p' && ((p.side === 'w' && p.y < 0.8) || (p.side === 'b' && p.y > N - 0.8))) p.type = 'q';
  if (rook){ rook.x = a.rx; rook.y = a.ry; rook.moved = true; }
  for (const c of caps) c.alive = false;
  const rested = [];
  if (g.turns()){
    for (const q of g.pieces) if (q.alive && q.side === E.other(p.side) && q.rest > 0){ rested.push([q, q.rest]); q.rest--; }
  }
  try {
    return fn();
  } finally {
    p.x = ox; p.y = oy; p.type = oType; p.moved = oMoved; p.rest = oRest;
    if (rook){ rook.x = rx; rook.y = ry; rook.moved = rMoved; }
    for (const c of caps) c.alive = true;
    for (const [q, r] of rested) q.rest = r;
  }
}

// Fast interior move generator using cheap MVV-LVA + promotion + advance ordering (< 0.4ms).
function fastOrderedMoves(E, g, side, limit, inCheck){
  const VAL = E.VAL, N = E.N, all = [];
  let ek = null;
  for (const q of g.pieces) if (q.alive && q.side !== side && q.type === 'k'){ ek = q; break; }
  for (const p of g.pieces){
    if (!p.alive || p.side !== side || p.mv || (g.turns() && p.rest !== 0)) continue;
    for (const a of g.candidates(p)){
      if (g.launchError(p, a)) continue;
      let sc = 0;
      for (const c of a.caps){
        if (c.type === 'k') return [{a, s: 10000}];
        sc += VAL[c.type] * 1.4 - VAL[p.type] * 0.2;
      }
      if (p.type === 'p'){
        const adv = side === 'b' ? a.ey - p.y : p.y - a.ey;
        sc += adv * 0.25 + (((side === 'b' && a.ey > N - 0.8) || (side === 'w' && a.ey < 0.8)) ? 7 : 0);
      } else if (p.type !== 'k'){
        sc += 0.08 * (Math.hypot(p.x - 4, p.y - 4) - Math.hypot(a.ex - 4, a.ey - 4));
        if (!p.moved && a.dist >= 1.15) sc += p.type === 'q' ? 0.02 : 0.25;
      } else if (a.mode === 'castle') sc += 0.8;
      all.push({a, s: sc});
    }
  }
  // If sparse candidates found nothing while in check, check continuous interpositions/dodges so
  // off-grid blocks are never misread as checkmate!
  if (!all.length && inCheck){
    const ctx = analyzePosition(E, g, side);
    for (const p of g.pieces){
      if (!p.alive || p.side !== side || p.mv || (g.turns() && p.rest !== 0)) continue;
      for (const a of smartCandidates(E, g, p, true, ctx)){
        all.push({a, s: 0});
        if (all.length >= 6) break;
      }
      if (all.length >= 6) break;
    }
  }
  all.sort((x, y) => y.s - x.s);
  return limit ? all.slice(0, limit) : all;
}

// Fast capture quiescence at leaf nodes so hanging/guarded trades resolve cleanly.
function quiesce(E, g, turnSide, perspective, alpha, beta, depth, cfg){
  const standPat = evaluateBoard(E, g, perspective, turnSide);
  if (depth <= 0) return standPat;
  const maxTurn = turnSide === perspective;
  if (maxTurn){
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
  }

  const caps = [];
  for (const p of g.pieces){
    if (!p.alive || p.side !== turnSide || p.mv || (g.turns() && p.rest !== 0)) continue;
    for (const a of g.candidates(p)){
      if (!a.caps.length || g.launchError(p, a)) continue;
      let cv = 0;
      for (const c of a.caps){
        if (c.type === 'k') return maxTurn ? 9000 + depth : -9000 - depth;
        cv += E.VAL[c.type];
      }
      caps.push({a, sc: cv - E.VAL[p.type] * 0.15});
    }
  }
  caps.sort((x, y) => y.sc - x.sc);
  const en = E.other(turnSide);
  for (let i = 0; i < caps.length && i < 5; i++){
    const score = withMove(E, g, caps[i].a, () => quiesce(E, g, en, perspective, alpha, beta, depth - 1, cfg));
    if (maxTurn){
      if (score > alpha) alpha = score;
      if (alpha >= beta) return beta;
    } else {
      if (score < beta) beta = score;
      if (beta <= alpha) return alpha;
    }
  }
  return maxTurn ? alpha : beta;
}

function alphaBeta(E, g, turnSide, perspective, depth, alpha, beta, cfg, deadline){
  if (depth <= 0 || nowMs() >= deadline){
    return cfg.qDepth > 0
      ? quiesce(E, g, turnSide, perspective, alpha, beta, cfg.qDepth, cfg)
      : evaluateBoard(E, g, perspective, turnSide);
  }
  const en = E.other(turnSide);
  const maxTurn = turnSide === perspective;
  const k = g.pieces.find(q => q.alive && q.type === 'k' && q.side === turnSide);
  const inChk = !!(k && g.attackedBy(k.x, k.y, en, null, g.rad(k), true));
  const moves = fastOrderedMoves(E, g, turnSide, cfg.replyBeam || 10, inChk);
  if (!moves.length){
    if (inChk){
      // Verify via full continuous engine rule before calling checkmate
      if (!g.canMove(turnSide)) return maxTurn ? -8500 - depth : 8500 + depth;
      return evaluateBoard(E, g, perspective, turnSide) + (maxTurn ? -0.8 : 0.8);
    }
    return 0;
  }
  if (moves[0].s >= 9000) return maxTurn ? 9000 + depth : -9000 - depth;

  if (maxTurn){
    let best = -Infinity;
    for (const m of moves){
      const val = withMove(E, g, m.a, () => alphaBeta(E, g, en, perspective, depth - 1, alpha, beta, cfg, deadline));
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta || nowMs() >= deadline) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves){
      const val = withMove(E, g, m.a, () => alphaBeta(E, g, en, perspective, depth - 1, alpha, beta, cfg, deadline));
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha || nowMs() >= deadline) break;
    }
    return best;
  }
}

function chooseBestTurnMove(E, g, side, mode, state){
  const cfg = levelConfig(mode);
  const pool = g.pieces.filter(p => p.alive && p.side === side && !p.mv && (!g.turns() || p.rest === 0));
  if (!pool.length) return {best: null, bs: -Infinity};

  const recentSet = new Set((state && state.recent) || []);
  const ctx = analyzePosition(E, g, side);
  const all = [];
  for (const p of pool){
    for (const a of smartCandidates(E, g, p, cfg.richCands, ctx)){
      if (g.launchError(p, a)) continue;
      if (a.caps.some(c => c.type === 'k')) return {best: a, bs: 10000};
      all.push({a, h: scoreMove(E, g, a, side, cfg, ctx, recentSet)});
    }
  }
  if (!all.length) return {best: null, bs: -Infinity};
  all.sort((x, y) => y.h - x.h);

  if (cfg.depth <= 1 || !cfg.beam) return {best: all[0].a, bs: all[0].h};

  const topN = all.slice(0, cfg.beam);
  const en = E.other(side);
  const targetDepth = cfg.depth;
  const deadline = nowMs() + (cfg.budgetMs || 60);

  let bestAction = topN[0].a;
  let bestVal = -Infinity;

  // Iterative deepening: complete depth 2 cleanly across all beam moves, then search depth 3 on top 8 contenders.
  const startD = Math.min(2, targetDepth);
  let ordered = topN.slice();
  for (let d = startD; d <= targetDepth; d++){
    const width = d > 2 ? Math.min(8, ordered.length) : ordered.length;
    let bestSearch = -Infinity;
    let iterBestA = ordered[0].a, iterBestV = -Infinity;
    let aborted = false;
    for (let i = 0; i < width; i++){
      const item = ordered[i];
      if (d > startD && nowMs() >= deadline){ aborted = true; break; }
      const searchVal = withMove(E, g, item.a, () =>
        alphaBeta(E, g, en, side, d - 1, d > startD ? bestSearch - 1.0 : -Infinity, Infinity, cfg, deadline)
      );
      const val = searchVal + item.h * 0.12 + (cfg.noise > 0 ? (Math.random() - 0.5) * cfg.noise : 0);
      item.s = val;
      if (searchVal > bestSearch) bestSearch = searchVal;
      if (val > iterBestV){
        iterBestV = val;
        iterBestA = item.a;
      }
      if (d > startD && nowMs() >= deadline){ aborted = true; break; }
    }
    if (!aborted || d === startD){
      bestAction = iterBestA;
      bestVal = iterBestV;
      ordered.sort((x, y) => (y.s ?? y.h) - (x.s ?? x.h));
    }
    if (aborted || nowMs() >= deadline) break;
  }

  if (state){
    state.recent = (state.recent || []).slice(-3).concat([actionKey(g, bestAction)]);
  }
  return {best: bestAction, bs: bestVal};
}

function escapesThreat(g, a, m){
  const R = g.R;
  if (!m.mv) return true;
  if (m.mv.mode === 'jump'){
    if (!isFinite(m.mv.tx) || !isFinite(m.mv.ty)) return true;
    return Math.hypot(a.ex - m.mv.tx, a.ey - m.mv.ty) > 2 * R + 0.18;
  }
  if (!Array.isArray(m.mv.d)) return true;
  const cx = a.ex - m.x, cy = a.ey - m.y, d = m.mv.d, proj = cx * d[0] + cy * d[1];
  if (proj < -0.1 || proj > m.mv.rem + 2 * R) return true;
  return Math.abs(cx * d[1] - cy * d[0]) > 2 * R + 0.14;
}

function decideRealtime(E, g, side, mode, state){
  const cfg = levelConfig(mode);
  const P = g.P, VAL = E.VAL, en = E.other(side);
  const En = g.energy[side];
  const ready = g.pieces.filter(p => p.alive && p.side === side && !p.mv && p.cd <= 0);
  if (!ready.length) return null;

  if (g.st.cq && g.st.cq.side === side){
    const k = g.pieces.find(p => p.alive && p.type === 'k' && p.side === side);
    if (k){
      const ctx = analyzePosition(E, g, side);
      let bestSave = null, bestS = -Infinity;
      for (const p of ready){
        for (const a of smartCandidates(E, g, p, true, ctx)){
          if (a.cost > En || g.launchError(p, a)) continue;
          const safe = !withMove(E, g, a, () => {
            const kk = g.pieces.find(z => z.alive && z.type === 'k' && z.side === side);
            return kk && g.attackedBy(kk.x, kk.y, en, null, g.rad(kk), true);
          });
          if (!safe) continue;
          const s = scoreMove(E, g, a, side, cfg, ctx) + (a.caps.some(c => c.type === 'k') ? 1000 : 0);
          if (s > bestS){ bestS = s; bestSave = a; }
        }
      }
      if (bestSave){
        if (P.flickMax > 1 && bestSave.mode !== 'castle'){
          const boosted = g.applyBoost(Object.assign({}, bestSave), P.flickMax);
          if (boosted.cost <= En) bestSave = boosted;
        }
        return bestSave;
      }
    }
  }

  if (Math.random() < cfg.dodge){
    const threats = [];
    for (const m of g.pieces){
      if (!m.alive || m.side !== en || !m.mv) continue;
      // a mover seen only through a snapshot has no path details (mv = {}): nothing to dodge
      if (m.mv.mode === 'jump' ? !(isFinite(m.mv.tx) && isFinite(m.mv.ty)) : !Array.isArray(m.mv.d)) continue;
      if (m.mv.mode === 'jump'){
        for (const q of ready){
          if (Math.hypot(q.x - m.mv.tx, q.y - m.mv.ty) < g.rad(q) + g.rad(m) + 0.12){
            threats.push({q, m, tti: Math.max(0.05, (1 - (m.mv.t || 0)) * E.JUMP_T / (m.mv.rate || 1))});
          }
        }
      } else if (m.mv.mode !== 'push'){
        const h = g.castRay(m.x, m.y, m.mv.d, Math.min(m.mv.rem ?? Infinity, g.wallDist(m.x, m.y, m.mv.d)), new Set([m]), en, g.rad(m), m);
        if (h && h.q.side === side && !h.q.mv && h.q.cd <= 0){
          threats.push({q: h.q, m, tti: h.t / Math.max(1, m.mv.spd || P.speed)});
        }
      }
    }
    threats.sort((a, b) => VAL[b.q.type] - VAL[a.q.type]);
    const ctx = threats.length ? analyzePosition(E, g, side) : null;
    for (const {q, m, tti} of threats){
      let best = null, bs = -Infinity;
      for (const a of smartCandidates(E, g, q, cfg.richCands, ctx)){
        if (a.cost > En || !escapesThreat(g, a, m) || g.launchError(q, a)) continue;
        const s = scoreMove(E, g, a, side, cfg, ctx);
        if (s > bs){ bs = s; best = a; }
      }
      if (best){
        if (P.flickMax > 1 && best.mode !== 'castle' && cfg.useBoost > 0.2){
          const needSpeed = tti < 0.35;
          const b = needSpeed ? P.flickMax : Math.min(P.flickMax, 1 + 0.6 * (P.flickMax - 1));
          const boosted = g.applyBoost(Object.assign({}, best), b);
          if (boosted.cost <= En && (needSpeed || En - boosted.cost >= 1.5)) best = boosted;
        }
        return best;
      }
    }
  }

  const ctx = analyzePosition(E, g, side);
  const recentSet = new Set((state && state.recent) || []);
  let best = null, bs = -Infinity;
  for (const p of ready){
    for (const a of smartCandidates(E, g, p, cfg.richCands, ctx)){
      if (a.cost > En || g.launchError(p, a)) continue;
      let s = scoreMove(E, g, a, side, cfg, ctx, recentSet);
      if (cfg.depth >= 2 && a.caps.length && !a.caps.some(c => c.type === 'k')){
        s += withMove(E, g, a, () => {
          const thr = g.attackedBy(a.ex, a.ey, en, new Set([p]), g.rad(p), p.type === 'k');
          return thr ? -VAL[p.type] * 0.25 : 0.25;
        });
      }
      if (s > bs){ bs = s; best = a; }
    }
  }
  if (!best) return null;

  const full = En >= P.energyMax * 0.85;
  const idle = state ? (full ? (state.idle || 0) + cfg.interval : 0) : 0;
  if (state) state.idle = idle;

  const takesBig = best.caps.some(c => c.type === 'k' || c.type === 'q' || c.type === 'r');
  if (bs >= 1.35 || (full && bs > -0.6) || (bs > 0.35 && En >= best.cost + 1.8) || (idle > 2.4 && bs > -4) || takesBig){
    if (state){
      state.idle = 0;
      state.recent = (state.recent || []).slice(-3).concat([actionKey(g, best)]);
    }
    if (P.flickMax > 1 && best.mode !== 'castle' && (takesBig || g.st.sd || En >= P.energyMax * 0.8) && Math.random() < cfg.useBoost){
      const targetB = best.caps.some(c => c.type === 'k') ? P.flickMax : Math.min(P.flickMax, 1 + 0.65 * (P.flickMax - 1));
      const boosted = g.applyBoost(Object.assign({}, best), targetB);
      if (boosted.cost <= En && (takesBig || En - boosted.cost >= 1.5)) best = boosted;
    }
    return best;
  }
  return null;
}

return {
  LEVELS, levelConfig, smartCandidates, analyzePosition,
  scoreMove, evaluateBoard, chooseBestTurnMove, decideRealtime,
};

});
