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
for (const a of argv) {
  if (a === '--json' || a === '--tries' || a === '--jitter') continue;
  const m = /^(\w+)=(.*)$/.exec(a); if (!m) continue;
  over[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false
    : isNaN(+m[2]) ? m[2] : +m[2];
}
const P = E.cleanParams(Object.assign({timing: 'turns'}, over));
const N = triesArg;
const J = jitterArg;

// ---------- helpers ----------

// Find up to `max` legal escapes for `side` that get the king out of check.
// Each escape has {piece, from, to, caps}. Rounds coords to 2 decimals.
function escapes(g, side, max) {
  max = max || 3;
  const out = [];
  for (const p of g.pieces) {
    if (!p.alive || p.side !== side) continue;
    const tries = [];
    if (p.type === 'n') { for (const o of E.KN) tries.push(g.resolveJump(p, o)); }
    else if (p.type === 'k' && g.P.kingStep) {
      const KSTEPS = E.ORTHO.concat(E.DIAG);
      for (const d of KSTEPS) tries.push(g.resolveLine(p, 'line', d, g.P.kingRange, undefined, g.P.kingRange));
    }
    else {
      const ls = g.lanes(p);
      if (ls === null) {
        for (let i = 0; i < 32; i++) {
          const ang = i * Math.PI / 16, d = [Math.cos(ang), Math.sin(ang)];
          const w = g.wallDist(p.x, p.y, d);
          tries.push(g.resolveLine(p, 'line', d, w, undefined, g.P.kingRange));
        }
      } else {
        for (const ln of ls) {
          const dirs = [ln.d];
          if (g.P.aimSpread > 0) {
            const sp = g.P.aimSpread * Math.PI / 180;
            for (let k = 1; k <= 2; k++) { dirs.push(g.rotate(ln.d, sp * k / 2), g.rotate(ln.d, -sp * k / 2)); }
          }
          for (const d of dirs) {
            const w = g.wallDist(p.x, p.y, d);
            const mx = g.P.wallBounces > 0 ? ln.max : Math.min(ln.max, w);
            if (mx < .1) continue;
            for (const f of [0.25, 0.5, 0.75, 1]) tries.push(g.resolveLine(p, ln.mode, d, mx * f, undefined, ln.max));
          }
        }
      }
      // aiming straight at each enemy (a capture flies straight)
      for (const q of g.pieces) {
        if (!q.alive || q.side === side) continue;
        const a = g.aimAt(p, q.x, q.y);
        if (a) tries.push(a);
      }
    }
    for (const a of tries) {
      if (!a || !a.valid) continue;
      // Temporarily move p and verify the king is no longer threatened
      const king = g.pieces.find(pp => pp.alive && pp.type === 'k' && pp.side === side);
      if (!king) continue;
      const ox = p.x, oy = p.y;
      p.x = a.ex; p.y = a.ey;
      try {
        if (!g.kingThreat(side)) {
          out.push({piece: p.type, from: [+ox.toFixed(2), +oy.toFixed(2)],
                    to: [+a.ex.toFixed(2), +a.ey.toFixed(2)],
                    caps: a.caps.map(c => c.type)});
          if (out.length >= max) return out;
        }
      } finally { p.x = ox; p.y = oy; }
      break; // one escape per piece is enough
    }
  }
  return out;
}

// Check if any two piece centres are closer than threshold
// threshold = 2*R - 2*J: pieces touching (2*R) minus a margin for jitter (2*J)
function hasCollision(g, threshold) {
  const alive = g.pieces.filter(p => p.alive);
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const dx = alive[i].x - alive[j].x, dy = alive[i].y - alive[j].y;
      if (dx * dx + dy * dy < threshold * threshold) return true;
    }
  }
  return false;
}

// ---------- main loop ----------

const results = [];
for (const m of C.MATES) {
  const g = E.createGame({params: P, seed: 1});
  g.setup();
  C.load(g, m.fen);

  let checkCount = 0, mateCount = 0, validTries = 0;
  const allEscapes = [];

  for (let k = 0; k < N; k++) {
    // Build fresh copy of g by recreating it each try
    const gTry = E.createGame({params: P, seed: 1});
    gTry.setup();
    C.load(gTry, m.fen);

    // Jitter: move every piece by random offset in [-J, J] on x and y
    const rng = E.mulberry32(1000 + k);
    for (const p of gTry.pieces) {
      const jx = (rng() * 2 - 1) * J;
      const jy = (rng() * 2 - 1) * J;
      p.x = Math.max(0.45, Math.min(7.55, p.x + jx));
      p.y = Math.max(0.45, Math.min(7.55, p.y + jy));
    }

    // Collision check: skip if any two piece centres are closer than 2*R - 2*J
    // (the engine's touching distance is 2*R; subtract 2*J to allow jitter to
    // bring normally spaced pieces under that threshold without skipping)
    const collThreshold = 2 * gTry.R - 2 * J;
    if (hasCollision(gTry, collThreshold)) continue;

    validTries++;

    // The mated side is the side to move (turn returned by C.load)
    const side = gTry.st.turn;

    // Check if the king is in check
    const inCheck = !!gTry.kingThreat(side);
    if (inCheck) checkCount++;

    // Check if it's mate: in check and no legal moves
    const isMate = inCheck && !gTry.canMove(side);
    if (isMate) mateCount++;

    // Record escapes if in check but not mate
    if (inCheck && !isMate) {
      const esc = escapes(gTry, side, 3);
      for (const e of esc) {
        allEscapes.push({try: k, piece: e.piece, from: e.from, to: e.to, caps: e.caps});
      }
    }
  }

  results.push({
    id: m.id,
    name: m.name,
    tries: validTries,
    check: checkCount,
    mate: mateCount,
    escapes: allEscapes
  });
}

// ---------- output ----------

if (json) {
  console.log(JSON.stringify(results, null, 2));
} else {
  let totalMateEntries = 0;
  for (const r of results) {
    const pct = r.tries > 0 ? r.mate / r.tries : 0;
    totalMateEntries += pct >= 1 ? 1 : 0;
    const tag = pct >= 1 ? 'mate' : pct > 0 ? 'partial' : 'NO  ';
    console.log(`${r.name}  ${tag.padEnd(7)} ${r.mate}/${r.tries}  check ${r.check}/${r.tries}`);
    if (r.mate < r.tries && r.escapes.length > 0) {
      for (const e of r.escapes) {
        console.log(`  try ${e.try}: ${e.piece}(${e.from.join(',')}) -> (${e.to.join(',')})${e.caps.length ? ' x' + e.caps.join('') : ''}`);
      }
    }
  }
  console.log(`\n${totalMateEntries}/${results.length} solid mates, ${results.reduce((s, r) => s + r.check, 0)} total checks`);
}
