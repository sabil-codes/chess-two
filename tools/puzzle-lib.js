// Shared by the puzzle tools: grouping launches into ideas, and spotting what is special about a solution.
'use strict';
const S = require('../server/puzzle-solver.js');

// Two launches are the same idea when the same piece does the same thing: takes the same piece, jumps or steps to the
// same place, or slides along the same line to a neighbouring distance.
const sameIdea = (a, b, h) => a.i === b.i && a.l === b.l && (a.l >= 8 && a.l !== 50 || Math.abs(a.t - b.t) < h * 1.6);
function ideasOf(list, h){
  const out = [];
  for (const m of list){ const g = out[out.length - 1]; if (g && sameIdea(g[g.length - 1], m, h)) g.push(m); else out.push([m]); }
  return out;
}
function matesOf(p, side, h){ const out = []; S.mates(p, side, h, (i, x, y, c, l, t, ax, ay) => { out.push({ i, x, y, c, l, t, ax, ay }); return false; }); return out; }

const make = (p, m) => S.make(p, m.i, m.x, m.y, m.c, new S.Pos());
// does a slide from (x0, y0) to (x1, y1) by piece i squeeze past something it would touch if pieces could not brush by?
function squeezes(p, i, x0, y0, x1, y1, not){
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < .5) return 0;
  const dx = (x1 - x0) / L, dy = (y1 - y0) / L; let n = 0;
  for (let q = 0; q < p.n; q++){
    if (!p.a[q] || q === i || q === not) continue;
    const cx = p.x[q] - x0, cy = p.y[q] - y0, proj = cx * dx + cy * dy, perp = Math.abs(cx * dy - cy * dx);
    if (proj > .3 && proj < L - .3 && perp < .86 && perp > .54) n++;
  }
  return n;
}
// what the final position shows
function mateTags(p, m, tags){
  const o = make(p, m), k = o.k[1], kx = o.x[k], ky = o.y[k], ty = p.t[m.i];
  const checkers = []; for (let e = 0; e < o.n; e++) if (o.a[e] && o.s[e] === 0 && S.reaches(o, e, kx, ky, -1, true)) checkers.push(e);
  if (checkers.length > 1) tags.add('double-check'); else if (checkers[0] !== m.i) tags.add('discovered');
  for (const e of checkers){
    if (o.t[e] === S.CODE.r || o.t[e] === S.CODE.q || o.t[e] === S.CODE.b){
      if (squeezes(o, e, o.x[e], o.y[e], kx, ky, k)) tags.add('squeeze-check');
      // the same rank, file or diagonal covers the king and the next one over
      if (o.t[e] !== S.CODE.b) for (const [a, b, c, d] of [[o.y[e], ky, o.x[e], kx], [o.x[e], kx, o.y[e], ky]]) if (Math.abs(a - b) <= .6 && Math.abs(c - d) > 1.7)
        for (const s of [-1, 1]) if (b + s > .45 && b + s < 7.55 && Math.abs(a - b - s) <= .6) tags.add('two-ranks');
      if (o.t[e] !== S.CODE.r){
        const u = (o.x[e] - kx - (o.y[e] - ky)) * Math.SQRT1_2, v = (o.x[e] - kx + (o.y[e] - ky)) * Math.SQRT1_2;
        for (const w of [u, v]) if (Math.abs(w) <= .6 && Math.abs(w === u ? v : u) > 1.7) for (const s of [-Math.SQRT1_2, Math.SQRT1_2]) if (Math.abs(w - s) <= .6 && Math.abs(w) > .15) tags.add('two-diagonals');
      }
    }
  }
  if (ty === S.CODE.n) for (let q = 0; q < p.n; q++) if (o.a[q] && q !== m.i && Math.hypot(o.x[q] - p.x[q], o.y[q] - p.y[q]) > .04) tags.add(q === k ? 'shove-king' : 'shove');
  if (ty === S.CODE.p) tags.add(o.t[m.i] === S.CODE.q ? 'promotes' : 'pawn-mate');
  if (ty === S.CODE.n) tags.add('knight-mate');
  if (ty === S.CODE.b) tags.add('bishop-mate');
  if (ty === S.CODE.k) tags.add('king-mate');
  if (m.c < 0 && ty >= 2 && ty <= 4 && squeezes(p, m.i, p.x[m.i], p.y[m.i], m.x, m.y, -1)) tags.add('squeeze-move');
  return o;
}
// tags for a draft: null when the final launch is not unique against a good enough reply
function tagsOf(p, key, n, h){
  const tags = new Set();
  if (n === 1){ mateTags(p, key, tags); if (key.c >= 0) tags.add('capture'); return [...tags].sort(); }
  const o = make(p, key), chk = S.inCheck(o, 1), ty = p.t[key.i];
  tags.add(chk ? 'check-key' : 'quiet-key');
  if (key.c >= 0) tags.add('capture-key');
  if (key.c < 0 && ty >= 2 && ty <= 4 && squeezes(p, key.i, p.x[key.i], p.y[key.i], key.x, key.y, -1)) tags.add('squeeze-key');
  if (ty === 0) tags.add('pawn-key'); if (ty === 5) tags.add('king-key');
  if (ty === 0 && o.t[key.i] === 4) tags.add('promotion-key');
  if (ty === 1) for (let q = 0; q < p.n; q++) if (o.a[q] && q !== key.i && Math.hypot(o.x[q] - p.x[q], o.y[q] - p.y[q]) > .04) tags.add(q === o.k[1] ? 'shove-king-key' : 'shove-key');
  const reps = S.replies(o, 1, h);
  if (reps.length === 1 && reps[0].pass) return null;
  const groups = ideasOf(reps, h);
  if (chk ? false : !S.canMateNow(o, 0, h)) tags.add('zugzwang'); // no threat at all: every reply damages Black
  if (n > 2){ tags.add('replies-' + groups.length); return [...tags].sort(); }
  let unique = 0, total = 0; const seen = new Set();
  for (const g of groups){
    const m = g[g.length >> 1], q = m.pass ? o : make(o, m);
    const fin = ideasOf(matesOf(q, 0, h), h); total++;
    if (fin.length !== 1) continue;
    const f = fin[0][fin[0].length >> 1];
    if (f.c < 0 && f.l < 100 && fin[0].length < 2) continue;
    unique++;
    const T = new Set(); mateTags(q, f, T);
    if (m.c === key.i) T.add(m.i === o.k[1] ? 'king-takes-key' : 'takes-key');
    if (key.c >= 0 && f.i === key.i) T.add('regrid');
    if (m.i === o.k[1] && m.c < 0){ const d = Math.hypot(m.x - o.x[m.i], m.y - o.y[m.i]); if (Math.abs(d - 1) > .02 && Math.abs(d - Math.SQRT2) > .02) T.add('short-step'); }
    for (const t of T) tags.add(t);
    seen.add(`${f.i}:${f.l}`);
  }
  if (!unique) return null;
  tags.add('lines-' + seen.size);
  if (unique === total) tags.add('all-unique');
  return [...tags].sort();
}
module.exports = { sameIdea, ideasOf, matesOf, make, squeezes, mateTags, tagsOf };
