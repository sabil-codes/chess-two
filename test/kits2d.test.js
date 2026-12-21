// The 2D pieces (site/kits.js): no two types in a kit share an outline, White is light and Black is dark in every kit,
// and only live game pieces get the hitbox ring, at the true hitbox radius.
const test = require('node:test');
const assert = require('node:assert/strict');
const KITS = require('../site/kits.js');
const ENGINE = require('../engine/engine.js');

// the figure's solid parts as a set of cells on a 40 by 48 grid, in hitbox units
const memo = {};
function cells(kit, type, side = 'w'){
  const key = kit + type + side; if (memo[key]) return memo[key];
  const on = new Set(), parts = KITS.solidParts(kit, type, side).parts;
  for (const q of parts) for (const p of q.p) for (let j = 0; j < 48; j++) for (let i = 0; i < 40; i++){
    const x = -1 + (i + .5) / 20, y = -1.3 + (j + .5) * 2.2 / 48; let hit = false;
    if (q.f && p.length > 2) for (let a = 0, b = p.length - 1; a < p.length; b = a++) if ((p[a][1] > y) !== (p[b][1] > y) && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) hit = !hit;
    if (!hit && q.s) for (let a = 1; a < p.length; a++){
      const dx = p[a][0] - p[a - 1][0], dy = p[a][1] - p[a - 1][1], t = Math.max(0, Math.min(1, ((x - p[a - 1][0]) * dx + (y - p[a - 1][1]) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(p[a - 1][0] + dx * t - x, p[a - 1][1] + dy * t - y) < q.w / 2) hit = true;
    }
    if (hit) on.add(j * 40 + i);
  }
  return memo[key] = on;
}

test('in every kit the six types have clearly different outlines', () => {
  for (const k of KITS.kits) for (const [i, a] of [...'pnbrqk'].entries()) for (const b of 'pnbrqk'.slice(i + 1)){
    const A = cells(k.id, a), B = cells(k.id, b); let both = 0; for (const c of A) if (B.has(c)) both++;
    const same = both / (A.size + B.size - both);
    assert.ok(same < 0.8, `${k.id}: ${a} and ${b} share ${(same * 100).toFixed(0)}% of their outline`);
  }
});

test('figures stay within their square and keep the pawn smallest', () => {
  for (const k of KITS.kits){
    for (const t of 'pnbrqk') for (const q of KITS.solidParts(k.id, t, 'w').parts) for (const p of q.p) for (const v of p)
      assert.ok(Number.isFinite(v[0]) && Math.abs(v[0]) <= 1 && v[1] >= -1.32 && v[1] <= 0.86, `${k.id} ${t}: ${v}`);
    const n = t => cells(k.id, t).size;
    for (const t of 'nbrqk') assert.ok(n('p') < n(t) * 1.02, `${k.id}: the pawn (${n('p')}) is smaller than ${t} (${n(t)})`);
  }
});

test('White has a dark outline and Black a bright one, so the sides differ in brightness', () => {
  const lum = c => { const v = parseInt(c.slice(1), 16); return (.2126 * (v >> 16) + .7152 * (v >> 8 & 255) + .0722 * (v & 255)) / 255; };
  for (const k of KITS.kits) if (k.id !== 'neon_grid') for (const t of 'pnbrqk')
    assert.ok(lum(KITS.solidParts(k.id, t, 'b').ink) - lum(KITS.solidParts(k.id, t, 'w').ink) > .4, `${k.id} ${t}`);
});

test('a live piece gets one faint ring at its true hitbox; a picture of a piece gets none', () => {
  const arcs = [], ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : k === 'getTransform' ? undefined : k === 'arc' ? (x, y, r) => arcs.push([x, y, r]) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const g = ENGINE.createGame({ params: ENGINE.DEFAULTS, seed: 1, hooks: {} }); g.setup();
  const U = 80, p = g.pieces.find(q => q.type === 'r'), hit = g.rad(p) * U;
  const rings = f => { arcs.length = 0; f(); return arcs.filter(a => Math.abs(a[2] - hit) < 1e-6).length; };
  assert.equal(rings(() => KITS.drawKitPiece(ctx, p, 100, 100, hit * ENGINE.PUCK_DRAW, 'classic', {})), 1);
  assert.equal(rings(() => KITS.drawKitPiece(ctx, p, 100, 100, 5, 'classic', { hit })), 1);
  assert.equal(rings(() => KITS.drawKitPiece(ctx, p, 100, 100, hit * ENGINE.PUCK_DRAW, 'classic', { hit: 0 })), 0);
  assert.equal(rings(() => KITS.drawKitPiece(ctx, { type: 'r', side: 'w' }, 100, 100, hit * ENGINE.PUCK_DRAW, 'classic', {})), 0);
});
