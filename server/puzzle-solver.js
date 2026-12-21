// Puzzle solver: a fast copy of the engine's geometry under the DEFAULT rules, and an exhaustive search on top of it.
//
// SERVER AND TOOLS ONLY. engine/engine.js stays the one source of the rules; this file exists because proving that a
// puzzle has one answer means looking at tens of millions of launches, and the real engine (which simulates every
// tick) is far too slow for that. test/puzzle-solver.test.js compares the two on thousands of random positions:
// every launch, every check and every checkmate must agree. If a default rule changes, checkRules() throws and the
// tests fail, and this file has to follow.
//
// What makes an exhaustive search possible at all: pieces only fly along their chess lines (aimSpread 0), so a
// launch is one of a few directions plus ONE number, how far it goes. Captures, knight jumps and king steps are not
// even that: they are single launches. So every launch in a position is a short list of lines, and each line can be
// swept in steps smaller than a pixel on a phone.
'use strict';

const R = .45, T2 = 4 * R * R, TOUCH = 2 * R;       // hitbox radius; two pieces touch at 2R
const BAND = .6 * TOUCH, KBAND = .6;                // how far off a line a piece / a king may stand and still be hit
const LO = R, HI = 8 - R, S2 = Math.SQRT1_2;
const KREACH = 1.5 + .06, KBOX = 1.15, KSTEP_MIN = .55;
const STRIKE = 1.45, PUSH1 = 2.05, PUSH = 1.05, SLIDE = 12;
const PT = 0, NT = 1, BT = 2, RT = 3, QT = 4, KT = 5;
const CODE = { p: PT, n: NT, b: BT, r: RT, q: QT, k: KT }, NAME = 'pnbrqk';
const VALUE = [1, 3, 3, 5, 9, 0];
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[S2, S2], [S2, -S2], [-S2, S2], [-S2, -S2]];
const ALL8 = ORTHO.concat(DIAG);
const LANES = { [BT]: DIAG, [RT]: ORTHO, [QT]: ALL8 };
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

// the rules this file was written for
const RULES = { timing: 'turns', radius: .45, captureLine: .6, slimHitbox: 1, landCapture: true, passBy: true, aimSpread: 0, sliderRange: 12,
  slideUntilHit: false, wallBounces: 0, kingRange: 1.5, kingStep: true, kingTouch: true, centreReach: true, knightStaysOn: true, knightPicks: true,
  knightFlies: true, pawnFirstPush: 2.05, pawnPush: 1.05, pawnStrike: 1.45, pawnStrikeAngle: 30, pawnStrikeClose: 12, pawnPushCaptures: false,
  minMove: .1, noSelfCheck: true, launchesPerTurn: 1, recoveryTurns: 0, turnsEvents: false };
function checkRules(params){
  for (const k in RULES) if (params[k] !== RULES[k]) throw new Error(`puzzle-solver was written for ${k} = ${RULES[k]}, the rules now say ${params[k]}`);
}

// ---------- positions ----------
// n pieces in flat arrays; indices match the puzzle's piece list and the engine's G.pieces
const MAXN = 34;
class Pos {
  constructor(){ this.n = 0; this.t = new Int8Array(MAXN); this.s = new Int8Array(MAXN); this.a = new Uint8Array(MAXN); this.m = new Uint8Array(MAXN);
    this.x = new Float64Array(MAXN); this.y = new Float64Array(MAXN); this.k = [-1, -1]; }
  copy(o){
    const n = this.n = o.n;
    for (let i = 0; i < n; i++){ this.t[i] = o.t[i]; this.s[i] = o.s[i]; this.a[i] = o.a[i]; this.m[i] = o.m[i]; this.x[i] = o.x[i]; this.y[i] = o.y[i]; }
    this.k[0] = o.k[0]; this.k[1] = o.k[1];
    return this;
  }
  clone(){ return new Pos().copy(this); }
}
// from a puzzle's piece list [[type, side, x, y, moved?], ...] (same defaults as engine/puzzles.js normPiece)
function fromList(list){
  const p = new Pos(); p.n = list.length;
  list.forEach((q, i) => {
    p.t[i] = CODE[q[0]]; p.s[i] = q[1] === 'w' ? 0 : 1; p.x[i] = q[2]; p.y[i] = q[3]; p.a[i] = 1;
    p.m[i] = q[4] !== undefined && q[4] !== null ? +!!q[4] : q[0] === 'p' ? +!(Math.abs(q[3] - (q[1] === 'w' ? 6.5 : 1.5)) < .01) : 1;
    if (q[0] === 'k') p.k[p.s[i]] = i;
  });
  return p;
}
function fromGame(g){
  const p = new Pos(); p.n = g.pieces.length;
  g.pieces.forEach((q, i) => { p.t[i] = CODE[q.type]; p.s[i] = q.side === 'w' ? 0 : 1; p.x[i] = q.x; p.y[i] = q.y; p.a[i] = +q.alive; p.m[i] = +q.moved; if (q.type === 'k') p.k[p.s[i]] = i; });
  return p;
}
const toList = p => { const out = []; for (let i = 0; i < p.n; i++) if (p.a[i]) out.push([NAME[p.t[i]], p.s[i] ? 'b' : 'w', +p.x[i].toFixed(3), +p.y[i].toFixed(3)]); return out; };

const wallDist = (x, y, dx, dy) => {
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (HI - x) / dx); else if (dx < -1e-9) t = Math.min(t, (LO - x) / dx);
  if (dy > 1e-9) t = Math.min(t, (HI - y) / dy); else if (dy < -1e-9) t = Math.min(t, (LO - y) / dy);
  return t > 0 ? t : 0;
};
const clamp = v => v < LO ? LO : v > HI ? HI : v;

// first piece a disc sent from (x, y) along (dx, dy) meets, skipping piece i (the mover), piece j, and whatever it only brushes
let hitQ = -1, hitT = 0;
function castRay(p, x, y, dx, dy, dist, i, j){
  hitQ = -1; hitT = Infinity;
  for (let q = 0, n = p.n; q < n; q++){
    if (!p.a[q] || q === i || q === j) continue;
    const cx = p.x[q] - x, cy = p.y[q] - y, proj = cx * dx + cy * dy;
    if (proj <= 0) continue;
    const perp = Math.abs(cx * dy - cy * dx);
    if (perp > (p.t[q] === KT ? KBAND : BAND) + 1e-9) continue;
    const perp2 = cx * cx + cy * cy - proj * proj;
    if (perp2 >= T2) continue;
    let t = proj - Math.sqrt(T2 - perp2);
    if (t > dist) continue;
    if (t < 0) t = 0;
    if (t < hitT){ hitT = t; hitQ = q; }
  }
  return hitQ >= 0;
}
function strikeOk(p, i, x, y){
  const dx = x - p.x[i], fwd = (y - p.y[i]) * (p.s[i] ? 1 : -1);
  if (fwd <= 0) return false;
  const L = Math.hypot(dx, fwd);
  if (L < 1e-6) return false;
  let close = 1 - (L - TOUCH) / STRIKE; if (close < 0) close = 0; else if (close > 1) close = 1;
  return Math.atan2(Math.abs(dx), fwd) * 180 / Math.PI >= Math.min(44.5, 30 + 12 * close);
}

// could piece e, where it stands, take something at (x, y)? ig: a piece to look through; king: a king stands there
function reaches(p, e, x, y, ig, king){
  const ex = p.x[e], ey = p.y[e], ty = p.t[e], cx = x - ex, cy = y - ey;
  if (ty === NT){
    const need = king ? KBAND : TOUCH, side = p.s[e];
    // quick no: nothing a jump lands on is farther than sqrt(5) + need away
    if (cx * cx + cy * cy > 10) return false;
    next: for (let k = 0; k < 8; k++){
      const ux = ex + KN[k][0], uy = ey + KN[k][1];
      const tx = clamp(ux), tz = clamp(uy);
      if (Math.hypot(tx - x, tz - y) >= need) continue;
      if (ux < -.02 || ux > 8.02 || uy < -.02 || uy > 8.02) continue;
      if (Math.hypot(tx - ex, tz - ey) < 1) continue;
      for (let q = 0; q < p.n; q++) if (p.a[q] && p.s[q] === side && q !== e && q !== ig && Math.hypot(p.x[q] - tx, p.y[q] - tz) < TOUCH) continue next;
      return true;
    }
    return false;
  }
  const L = Math.hypot(cx, cy);
  if (L < 1e-6) return false;
  if (ty === KT){
    if (!(L <= KREACH || (Math.abs(cx) <= KBOX && Math.abs(cy) <= KBOX))) return false;
  } else {
    const b = king ? KBAND : BAND;
    if (ty === PT){
      if (L > STRIKE + .06 || !strikeOk(p, e, x, y)) return false;
      const f = p.s[e] ? 1 : -1, ax = Math.abs(cx), ay = cy * f; // the diagonal on the target's side
      if (ax * S2 + ay * S2 <= 0 || Math.abs(ax * S2 - ay * S2) > b) return false;
    } else {
      let on = false;
      if (ty !== BT && (Math.abs(cx) <= b || Math.abs(cy) <= b)) on = true;
      if (!on && ty !== RT && (Math.abs(cx - cy) * S2 <= b || Math.abs(cx + cy) * S2 <= b)) on = true;
      if (!on) return false;
    }
  }
  return !castRay(p, ex, ey, cx / L, cy / L, L, e, ig) || hitT >= L - TOUCH - .03;
}
function attackedBy(p, x, y, side, ig, king){
  for (let e = 0; e < p.n; e++) if (p.a[e] && p.s[e] === side && e !== ig && reaches(p, e, x, y, ig, king)) return e;
  return -1;
}
const inCheck = (p, side) => { const k = p.k[side]; return attackedBy(p, p.x[k], p.y[k], 1 - side, -1, true) >= 0; };

// ---------- launches ----------
// A launch record: {i, x, y (where it lands), c (index of the piece it takes, or -1), l (line number), t (how far it was sent), ax, ay (aim point)}
let rX = 0, rY = 0, rC = -1, rOK = false;
let trShort = -1, trPast = false, trCap = -1, trBlock = -1;
// trace(): the engine's prediction for a launch along one direction. mode: 0 line, 1 push, 2 strike; slide: a slider
// Is (x, y) on top of a piece? Then how far back (or ahead) along (ux, uy) is it clear of that piece; -1 if it is on none.
const OV = (TOUCH - 1e-6) * (TOUCH - 1e-6);
let ovAhead = 0;
function overAny(p, i, cap, x, y, ux, uy){
  for (let q = 0; q < p.n; q++){
    if (!p.a[q] || q === i || q === cap) continue;
    const cx = p.x[q] - x, cy = p.y[q] - y, d2 = cx * cx + cy * cy;
    if (d2 >= OV) continue;
    const pr = cx * ux + cy * uy, half = Math.sqrt(OV - d2 + pr * pr);
    ovAhead = pr + half; return half - pr;
  }
  return -1;
}
function trace(p, i, dx, dy, dist, mode, slide){
  const sx = p.x[i], sy = p.y[i], side = p.s[i];
  let x = sx, y = sy, rem = dist;
  trCap = -1; trBlock = -1; trShort = -1; trPast = false;
  const seg = Math.min(rem, wallDist(x, y, dx, dy));
  let skip = -1, hit = castRay(p, x, y, dx, dy, seg, i, -1);
  while (hit && mode === 2 && p.s[hitQ] !== side && !strikeOk(p, i, p.x[hitQ], p.y[hitQ])){ // slips past a piece it may not strike
    if (skip >= 0) break;
    skip = hitQ; hit = castRay(p, x, y, dx, dy, seg, i, skip);
  }
  if (hit){
    if (p.s[hitQ] !== side && mode !== 1){ trCap = hitQ; rX = p.x[hitQ]; rY = p.y[hitQ]; return; }
    trBlock = hitQ; x += dx * hitT; y += dy * hitT; rem = Math.max(0, rem - hitT);
  } else { x += dx * seg; y += dy * seg; rem -= seg; }
  const L = Math.hypot(x - sx, y - sy);
  if (L > 1e-6 && overAny(p, i, skip, x, y, dx, dy) >= 0){
    const ux = (x - sx) / L, uy = (y - sy) / L;
    // the engine steps back .01 at a time until the spot is clear; here the same steps are jumped over
    let k = L, back;
    while (k > 0 && (back = overAny(p, i, skip, sx + ux * k, sy + uy * k, ux, uy)) >= 0) for (let j = Math.max(1, Math.ceil(back / .01 - 1e-7)); j--;) k -= .01; // one at a time, so rounding (and so ties) comes out the same
    if (k < 0) k = 0;
    let f = Infinity;
    if (slide){
      f = L + .01;
      const lim = L + Math.min(TOUCH + .05, wallDist(sx + ux * L, sy + uy * L, ux, uy));
      while (f < lim && overAny(p, i, skip, sx + ux * f, sy + uy * f, ux, uy) >= 0) for (let j = Math.max(1, Math.ceil(ovAhead / .01 - 1e-7)); j--;) f += .01;
      if (f >= lim || castRay(p, sx + ux * L, sy + uy * L, ux, uy, f - L, i, skip)) f = Infinity;
    }
    if (f - L < L - k){ x = sx + ux * f; y = sy + uy * f; rem -= f - L; trPast = true; }
    else { x = sx + ux * k; y = sy + uy * k; rem += L - k; }
    trShort = dist - rem;
  }
  rX = x; rY = y;
}
const cQ = new Int32Array(MAXN), cP = new Float64Array(MAXN);
// resolveLine(): what a launch of piece i along (dx, dy) for dist does. Sets rX, rY, rC, rOK. (atx, aty): the pointer
function resolveLine(p, i, dx, dy, dist, mode, slide, max, atx, aty){
  const px = p.x[i], py = p.y[i], side = p.s[i];
  trace(p, i, dx, dy, dist, mode, slide);
  let cap = trCap, blk = trBlock, short = trShort, x = rX, y = rY;
  if (mode !== 1){
    let nc = 0;
    for (let q = 0; q < p.n; q++){
      if (!p.a[q] || p.s[q] === side) continue;
      const cx = p.x[q] - px, cy = p.y[q] - py, proj = cx * dx + cy * dy;
      if (proj <= 0) continue;
      const perp = Math.abs(cx * dy - cy * dx);
      if (perp > (p.t[q] === KT ? KBAND : BAND) + 1e-9) continue;
      const Lq = Math.hypot(cx, cy);
      const touch = slide ? proj - R : Math.min(proj - Math.sqrt(Math.max(0, T2 - perp * perp)), Lq - TOUCH);
      if (touch > dist + 1e-9 || Lq > max + .06) continue;
      if (mode === 2 && !strikeOk(p, i, p.x[q], p.y[q])) continue;
      let k = nc++;
      while (k > 0 && cP[k - 1] > proj){ cP[k] = cP[k - 1]; cQ[k] = cQ[k - 1]; k--; }
      cP[k] = proj; cQ[k] = q;
    }
    if (atx === atx) for (let k = 1; k < nc; k++) if (Math.hypot(p.x[cQ[k]] - atx, p.y[cQ[k]] - aty) < R + .1){
      const q = cQ[k]; for (let j = k; j > 0; j--) cQ[j] = cQ[j - 1]; cQ[0] = q; break;
    }
    let pick = -1;
    for (let k = 0; k < nc; k++){
      const q = cQ[k], L = Math.hypot(p.x[q] - px, p.y[q] - py);
      trace(p, i, (p.x[q] - px) / L, (p.y[q] - py) / L, L, mode, slide);
      if (trCap === q){ pick = q; break; }
    }
    if (pick >= 0){ cap = pick; x = rX; y = rY; blk = -1; short = -1; dist = Math.hypot(x - px, y - py); }
    else if (cap >= 0){ // the only enemy in reach is screened: the shot stops short of it
      trace(p, i, dx, dy, dist, 1, false);
      const L2 = Math.max(0, Math.hypot(rX - px, rY - py) - .01);
      trace(p, i, dx, dy, L2, 1, false);
      cap = -1; blk = trBlock; short = trShort; x = rX; y = rY; dist = L2;
    }
  }
  if (short >= 0 && cap < 0) dist = trPast ? short : Math.min(dist, short);
  rX = x; rY = y; rC = cap;
  const moved = Math.hypot(x - px, y - py);
  rOK = dist >= .1 - 1e-6;
  if (mode === 2 && (cap < 0 || !strikeOk(p, i, p.x[cap], p.y[cap]))) rOK = false;
  if (blk >= 0 && moved < .05) rOK = false;
  if (cap < 0 && moved < .1 - 1e-6) rOK = false;
}

// does landing piece i on (x, y), taking c, leave its own king attackable?
function exposesKing(p, i, x, y, c){
  const side = p.s[i], ox = p.x[i], oy = p.y[i], k = p.k[side];
  p.x[i] = x; p.y[i] = y; if (c >= 0) p.a[c] = 0;
  const bad = attackedBy(p, p.x[k], p.y[k], 1 - side, -1, true) >= 0;
  p.x[i] = ox; p.y[i] = oy; if (c >= 0) p.a[c] = 1;
  return bad;
}

const NaNv = NaN;
// Calls f(i, x, y, c, line, t, ax, ay) for every launch of piece i, swept every h along its lines. Launches that do the same
// thing as the one before are skipped. Legality (own king) is NOT checked here. f returns true to stop.
// Lines 0-7: directions; 8+q: taking piece q; 100+k: knight jump k; 200+k: king step k; 50: pawn push.
function sweepPiece(p, i, h, f){
  const ty = p.t[i], px = p.x[i], py = p.y[i], side = p.s[i];
  if (ty === NT){
    for (let k = 0; k < 8; k++){
      const ux = px + KN[k][0], uy = py + KN[k][1];
      if (ux < -.02 || ux > 8.02 || uy < -.02 || uy > 8.02) continue;
      const tx = clamp(ux), tz = clamp(uy);
      if (Math.hypot(tx - px, tz - py) < 1) continue;
      let ok = true, any = false;
      for (let q = 0; q < p.n && ok; q++){
        if (!p.a[q] || q === i) continue;
        const d = Math.hypot(p.x[q] - tx, p.y[q] - tz);
        if (d >= TOUCH) continue;
        if (p.s[q] === side) ok = false;
        else if (p.t[q] !== KT || d < KBAND) any = true;
      }
      if (!ok) continue;
      if (!any){ if (f(i, tx, tz, -1, 100 + k, 0, ux, uy)) return true; continue; }
      for (let q = 0; q < p.n; q++){ // it takes the one you aim at
        if (!p.a[q] || p.s[q] === side) continue;
        if (Math.hypot(p.x[q] - tx, p.y[q] - tz) < (p.t[q] === KT ? KBAND : TOUCH) && f(i, p.x[q], p.y[q], q, 8 + q, k, p.x[q], p.y[q])) return true;
      }
    }
    return false;
  }
  if (ty === KT){
    for (let q = 0; q < p.n; q++){
      if (!p.a[q] || p.s[q] === side) continue;
      const cx = p.x[q] - px, cy = p.y[q] - py, L = Math.hypot(cx, cy);
      if (!(L <= KREACH || (Math.abs(cx) <= KBOX && Math.abs(cy) <= KBOX))) continue;
      resolveLine(p, i, cx / L, cy / L, L, 0, false, Math.max(1.5, L), p.x[q], p.y[q]);
      if (rOK && rC === q && f(i, rX, rY, q, 8 + q, 0, p.x[q], p.y[q])) return true;
    }
    for (let k = 0; k < 8; k++){
      const d = ALL8[k], full = k > 3 ? Math.SQRT2 : 1, dist = Math.min(full, wallDist(px, py, d[0], d[1]));
      resolveLine(p, i, d[0], d[1], dist, 0, false, 1.5, px + d[0] * full, py + d[1] * full);
      if (!rOK || (rC < 0 && Math.hypot(rX - px, rY - py) < KSTEP_MIN * full)) continue;
      if (rC >= 0) continue; // the same as taking it, above
      if (f(i, rX, rY, -1, 200 + k, 0, px + d[0] * .3, py + d[1] * .3)) return true; // a short aim never lands on a neighbour
    }
    return false;
  }
  if (ty === PT){
    const fy = side ? 1 : -1, max = p.m[i] ? PUSH : PUSH1, w = Math.min(max, wallDist(px, py, 0, fy));
    let lx = -9, ly = -9;
    for (let t = .1; ; t += h){
      if (t > w) t = w;
      if (t >= .1 - 1e-9){
        resolveLine(p, i, 0, fy, t, 1, false, max, NaNv, NaNv);
        if (rOK && Math.abs(rY - ly) > 1e-7){ lx = rX; ly = rY; if (f(i, lx, ly, -1, 50, t, px, py + fy * t)) return true; }
      }
      if (t >= w) break;
    }
    for (let q = 0; q < p.n; q++){
      if (!p.a[q] || p.s[q] === side || !strikeOk(p, i, p.x[q], p.y[q])) continue;
      const cx = p.x[q] - px, cy = p.y[q] - py, L = Math.hypot(cx, cy);
      if (L > STRIKE + .06) continue;
      const dx = cx > 0 ? S2 : -S2, want = cx * dx + cy * fy * S2;
      resolveLine(p, i, dx, fy * S2, Math.min(want, STRIKE, wallDist(px, py, dx, fy * S2)), 2, false, STRIKE, p.x[q], p.y[q]);
      if (rOK && rC === q && f(i, rX, rY, q, 8 + q, 0, p.x[q], p.y[q])) return true;
    }
    return false;
  }
  const ds = LANES[ty];
  let took = 0; // pieces already offered as captures (bit mask)
  for (let q = 0; q < p.n; q++){ // aimed straight at each enemy
    if (!p.a[q] || p.s[q] === side) continue;
    if (!reaches(p, i, p.x[q], p.y[q], -1, p.t[q] === KT)) continue;
    const cx = p.x[q] - px, cy = p.y[q] - py;
    let bd = -Infinity, best = 0;
    for (let k = 0; k < ds.length; k++){ const dot = cx * ds[k][0] + cy * ds[k][1]; if (dot > bd){ bd = dot; best = k; } }
    const d = ds[best];
    resolveLine(p, i, d[0], d[1], Math.min(Math.max(0, bd), SLIDE, wallDist(px, py, d[0], d[1])), 0, true, SLIDE, p.x[q], p.y[q]);
    if (rOK && rC === q){ took |= 1 << q; if (f(i, rX, rY, q, 8 + q, 0, p.x[q], p.y[q])) return true; }
  }
  for (let k = 0; k < ds.length; k++){
    const dx = ds[k][0], dy = ds[k][1], w = Math.min(SLIDE, wallDist(px, py, dx, dy));
    if (w < .1) continue;
    // nothing near this line: every distance lands exactly where it was sent
    let free = Infinity;
    for (let q = 0; q < p.n; q++){
      if (!p.a[q] || q === i) continue;
      const cx = p.x[q] - px, cy = p.y[q] - py, proj = cx * dx + cy * dy;
      if (proj > -TOUCH && Math.abs(cx * dy - cy * dx) < TOUCH && proj - TOUCH - .02 < free) free = proj - TOUCH - .02;
    }
    let lx = -9, ly = -9;
    for (let t = .1; ; t += h){
      if (t > w) t = w;
      if (t < free){ rX = px + dx * t; rY = py + dy * t; rC = -1; rOK = true; }
      else resolveLine(p, i, dx, dy, t, 0, true, SLIDE, NaNv, NaNv);
      if (rOK){
        if (rC >= 0){ if (!(took & 1 << rC)){ took |= 1 << rC; const q = rC; if (f(i, rX, rY, q, 8 + q, 0, px + dx * t, py + dy * t)) return true; } }
        else if (Math.abs(rX - lx) + Math.abs(rY - ly) > 1e-7){ lx = rX; ly = rY; if (f(i, lx, ly, -1, k, t, px + dx * t, py + dy * t)) return true; }
      }
      if (t >= w) break;
    }
  }
  return false;
}
// the launch of piece i along line l (0-7, or 50 for a push) sent exactly t: where it ends up, or null
function launchAt(p, i, l, t){
  const push = l === 50, d = push ? [0, p.s[i] ? 1 : -1] : LANES[p.t[i]][l], max = push ? (p.m[i] ? PUSH : PUSH1) : SLIDE;
  const w = Math.min(max, wallDist(p.x[i], p.y[i], d[0], d[1]), t);
  resolveLine(p, i, d[0], d[1], w, push ? 1 : 0, !push, max, NaNv, NaNv);
  return rOK ? { i, x: rX, y: rY, c: rC, l: rC >= 0 ? 8 + rC : l, t: w, ax: p.x[i] + d[0] * w, ay: p.y[i] + d[1] * w } : null;
}
function sweep(p, side, h, f){ for (let i = 0; i < p.n; i++) if (p.a[i] && p.s[i] === side && sweepPiece(p, i, h, f)) return true; return false; }

// every legal launch of a side, as records
function launches(p, side, h){
  const out = [];
  sweep(p, side, h, (i, x, y, c, l, t, ax, ay) => { if (!exposesKing(p, i, x, y, c)) out.push({ i, x, y, c, l, t, ax, ay }); return false; });
  return out;
}

// ---------- making a move ----------
// o = p with piece i landed on (x, y), taking c: promotion, and a knight's landing shoving its neighbours aside
function shove(o, a, bx, by, need){
  let dx = o.x[a] - bx, dy = o.y[a] - by, d = Math.hypot(dx, dy);
  if (d < 1e-6){ dx = 1; dy = 0; d = 1; }
  o.x[a] = clamp(o.x[a] + dx / d * need); o.y[a] = clamp(o.y[a] + dy / d * need);
}
function make(p, i, x, y, c, o){
  o.copy(p);
  if (c >= 0) o.a[c] = 0;
  o.x[i] = x; o.y[i] = y; o.m[i] = 1;
  if (o.t[i] === PT && (o.s[i] ? y > 7.2 : y < .8)) o.t[i] = QT;
  if (o.t[i] === NT){
    let any = false;
    for (let q = 0; q < o.n; q++){
      if (!o.a[q] || q === i) continue;
      const d = Math.hypot(o.x[q] - x, o.y[q] - y);
      if (d < TOUCH){ shove(o, q, x, y, TOUCH + .002 - d); any = true; }
    }
    if (any) settle(o);
  }
  return o;
}
// pieces a shove pushed into each other move apart, a little at a time, as in the engine
function settle(o){
  for (let r = 0; r < 60; r++){
    let any = false;
    for (let a = 0; a < o.n; a++) if (o.a[a]) for (let b = a + 1; b < o.n; b++){
      if (!o.a[b]) continue;
      let dx = o.x[a] - o.x[b], dy = o.y[a] - o.y[b]; const d2 = dx * dx + dy * dy;
      if (d2 >= T2) continue;
      any = true;
      let d = Math.sqrt(d2); if (d < 1e-6){ dx = 1; dy = 0; d = 1; }
      const need = (TOUCH + .002 - d) / 2;
      o.x[a] += dx / d * need; o.y[a] += dy / d * need; o.x[b] = clamp(o.x[b] - dx / d * need); o.y[b] = clamp(o.y[b] - dy / d * need);
      o.x[a] = clamp(o.x[a]); o.y[a] = clamp(o.y[a]);
    }
    if (!any) return;
  }
}

// ---------- check and checkmate ----------
// Has `side`, in check, a launch that saves its king? Kings step or take; anything else must take the attacker or
// land in its way. The stretch of each line that could be in the way is worked out exactly and swept in steps of hb.
// onSave(i, x, y, c, line, t, ax, ay), if given, is called for every saving launch found (return true to stop).
function savesKing(p, side, hb, onSave){
  const k = p.k[side], kx = p.x[k], ky = p.y[k], en = 1 - side;
  const hit = (i, x, y, c, l, t, ax, ay) => !exposesKing(p, i, x, y, c) && (!onSave || onSave(i, x, y, c, l, t, ax, ay));
  if (sweepPiece(p, k, 1, hit)) return true;
  const e = attackedBy(p, kx, ky, en, -1, true);
  if (e < 0) return sweep(p, side, hb, (i, x, y, c, l, t, ax, ay) => i !== k && hit(i, x, y, c, l, t, ax, ay));
  const ex = p.x[e], ey = p.y[e], AL = Math.hypot(kx - ex, ky - ey), ux = (kx - ex) / AL, uy = (ky - ey) / AL;
  const ranged = p.t[e] === BT || p.t[e] === RT || p.t[e] === QT;
  for (let i = 0; i < p.n; i++){
    if (!p.a[i] || p.s[i] !== side || i === k) continue;
    const ty = p.t[i];
    if (ty === NT){ if (sweepPiece(p, i, 1, hit)) return true; continue; }
    if (reaches(p, i, ex, ey, -1, false)){
      let done = false;
      if (sweepPiece(p, i, 20, (a, x, y, c, l, t, ax, ay) => c === e && (done = hit(a, x, y, c, l, t, ax, ay)))) return true;
      if (done) return true;
    }
    if (!ranged) continue;
    const px = p.x[i], py = p.y[i], ds = ty === PT ? [[0, side ? 1 : -1]] : LANES[ty];
    for (let j = 0; j < ds.length; j++){
      const dx = ds[j][0], dy = ds[j][1];
      const max = ty === PT ? (p.m[i] ? PUSH : PUSH1) : SLIDE, w = Math.min(max, wallDist(px, py, dx, dy));
      if (w < .1) continue;
      // off(t) = distance of the landing spot from the attack line = |a + b t|; it has to be within BAND
      const a = (px - ex) * uy - (py - ey) * ux, b = dx * uy - dy * ux;
      let lo = 0, hi = w;
      if (Math.abs(b) < 1e-9){ if (Math.abs(a) > BAND + 1e-9) continue; }
      else { const t1 = (-BAND - a) / b, t2 = (BAND - a) / b; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
      // and between the attacker and the king
      const c0 = (px - ex) * ux + (py - ey) * uy, c1 = dx * ux + dy * uy;
      if (Math.abs(c1) > 1e-9){ const t1 = -c0 / c1, t2 = (AL - c0) / c1; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
      else if (c0 < 0 || c0 > AL) continue;
      // Swept a little wider than that (a launch may settle beside where it was sent), plus the two exact ends.
      const e0 = Math.max(.1, lo + 1e-5), e1 = Math.min(w, hi - 1e-5);
      lo = Math.max(.1, lo - .02); hi = Math.min(w, hi + .02);
      if (hi < lo) continue;
      const steps = Math.max(2, Math.ceil((hi - lo) / hb));
      for (let s = -2; s <= steps; s++){
        const t = s === -2 ? e0 : s === -1 ? e1 : lo + (hi - lo) * s / steps;
        if (t < .1 || t > w) continue;
        resolveLine(p, i, dx, dy, t, ty === PT ? 1 : 0, ty !== PT, max, NaNv, NaNv);
        if (rOK && rC < 0){ const x = rX, y = rY; if (hit(i, x, y, -1, ty === PT ? 50 : j, t, px + dx * t, py + dy * t)) return true; }
      }
    }
  }
  return false;
}
const isMate = (p, side, hb = .05) => inCheck(p, side) && !savesKing(p, side, hb);

const tmpA = new Pos();
// Calls f(i, x, y, c, l, t, ax, ay) for every legal launch of `side` that checkmates at once
function mates(p, side, h, f){
  const en = 1 - side, k = p.k[en], kx = p.x[k], ky = p.y[k];
  for (let i = 0; i < p.n; i++){
    if (!p.a[i] || p.s[i] !== side) continue;
    // with this piece lifted off the board, does another one attack the king? (then moving it may uncover a check)
    p.a[i] = 0; const disc = attackedBy(p, kx, ky, side, -1, true) >= 0; p.a[i] = 1;
    const ty = p.t[i];
    if (ty === KT && !disc){ // a king can only uncover a check, or take a piece that was in the way
      let any = false; for (let q = 0; q < p.n; q++) if (p.a[q] && p.s[q] === en && q !== k && Math.abs(p.x[q] - p.x[i]) < 1.6 && Math.abs(p.y[q] - p.y[i]) < 1.6) any = true;
      if (!any) continue;
    }
    if (sweepPiece(p, i, h, (a, x, y, c, l, t, ax, ay) => {
      if (!disc && c < 0 && ty !== NT){ // only the piece itself can give check: is the king near one of its lines from there?
        const cx = Math.abs(kx - x), cy = Math.abs(ky - y);
        const st = cx <= KBAND || cy <= KBAND, di = Math.abs(cx - cy) * S2 <= KBAND;
        if (ty === RT ? !st : ty === BT ? !di : ty === QT ? !(st || di) : ty === PT ? (cx > 2 || cy > 2) && !(y < .8 || y > 7.2) : false) return false;
      }
      const o = make(p, i, x, y, c, tmpA);
      if (!inCheck(o, en)) return false;
      if (exposesKing(p, i, x, y, c)) return false;
      if (savesKing(o, en, .06)) return false;
      return f(i, x, y, c, l, t, ax, ay);
    })) return true;
  }
  return false;
}
const canMateNow = (p, side, h = .1) => mates(p, side, h, () => true);


// ---------- forced mates ----------
// Every reply `side` has, as records. In check only the king-saving launches are listed. A side with nothing to play and
// no check passes (the engine's rule), which is the single record {pass: true}.
function replies(p, side, h, hb){
  const out = [];
  if (inCheck(p, side)) savesKing(p, side, hb || Math.min(h, .06), (i, x, y, c, l, t, ax, ay) => { out.push({ i, x, y, c, l, t, ax, ay }); return false; });
  else {
    sweep(p, side, h, (i, x, y, c, l, t, ax, ay) => { if (!exposesKing(p, i, x, y, c)) out.push({ i, x, y, c, l, t, ax, ay }); return false; });
    if (!out.length) out.push({ pass: true, i: -1, x: 0, y: 0, c: -1, l: -1, t: 0 });
  }
  return out;
}
const killers = [];
const pool = [];
const at = d => pool[d] || (pool[d] = new Pos());
// The position p has `side` to answer. Returns a reply after which the other side has NO forced mate in n more launches, or
// null if every reply still loses. depth is only for scratch space.
function refute(p, side, n, h, depth = 0){
  const list = replies(p, side, h), o = at(depth), kl = killers[depth] || (killers[depth] = []);
  if (!list.length) return null; // checkmate already
  const rank = m => { for (let k = kl.length; k--;) if (kl[k].i === m.i && kl[k].c === m.c && Math.abs(kl[k].x - m.x) + Math.abs(kl[k].y - m.y) < .3) return k + 1; return 0; };
  for (const m of list) m.rank = rank(m);
  list.sort((a, b) => b.rank - a.rank);
  for (const m of list){
    if (m.pass) o.copy(p); else make(p, m.i, m.x, m.y, m.c, o);
    if (o.a[o.k[1 - side]] === 0){ return m; } // it took the king
    if (!canForce(o, 1 - side, n, h, depth + 1)){
      const k = kl.findIndex(q => q.i === m.i && q.c === m.c); if (k >= 0) kl.splice(k, 1);
      kl.push(m); if (kl.length > 6) kl.shift();
      return m;
    }
  }
  return null;
}
// can `side`, to move, force mate within n launches?
function canForce(p, side, n, h, depth = 0){
  if (canMateNow(p, side, h)) return true;
  if (n <= 1) return false;
  return forcing(p, side, n, h, depth, () => true);
}
// calls f(record) for each launch of `side` that forces mate within n (n >= 2)
function forcing(p, side, n, h, depth, f){
  const list = launches(p, side, h), o = at(depth);
  for (const m of list){
    make(p, m.i, m.x, m.y, m.c, o);
    if (inCheck(o, side)) continue;
    if (!refute(o, 1 - side, n - 1, h, depth + 1) && f(m)) return true;
  }
  return false;
}

module.exports = { R, TOUCH, BAND, KBAND, NAME, CODE, VALUE, RULES, checkRules, Pos, fromList, fromGame, toList, castRay, reaches, attackedBy, inCheck, exposesKing,
  sweepPiece, launchAt, sweep, launches, make, savesKing, isMate, replies, refute, canForce, forcing, mates, canMateNow, strikeOk, LANES, KN, ALL8, wallDist };
