// site/clip.js: the memory behind a shared clip. A tape keeps where the pieces were (a few numbers for each piece that
// moves, never a picture), finds the moments worth showing, and plans a short vertical video of them: which bit of the
// game plays when, the camera, the captions and the sound cues. No DOM, no drawing and no effect on the game:
// site/clip-video.js draws and encodes the plan, site/clip-ui.js is the button and the share sheet.
// UMD: window.SquarelessClip / module.exports.
//
//   createTape()                     -> tape: .tick(pieces, dt, over) after each step; it starts again by itself when the
//                                       page sets up a new game (new piece objects)
//   tapeFromRecord(engine, record)   -> the tape of a finished online turn game, from its moves (engine.replay)
//   moments(tape)                    -> [{kind: 'capture'|'mate'|'end', t, f0, by, victim, byType, type, side, x, y, sx, sy, score}]
//   at(tape, t)                      -> [{type, side, x, y, h, alive, mv}] the whole board at that second
//   plan(tape, list, {me, game, fight}) -> {dur, shots, cues, captions}; list from pick()
//   frame(plan, u)                   -> what is on screen u seconds into the clip: {shot, k, t, cam}
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.SquarelessClip = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  const NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 40 };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k;
  const EPS = 1e-4, GAP = .12; // a pause longer than GAP between two samples of a piece starts a new flight

  // ---------- the tape ----------
  function createTape(){
    const T = { t: 0, tracks: [], events: [], over: null, first: null, n: 0 };
    let last = null, prevT = 0;
    function reset(pieces){
      T.t = 0; T.events = []; T.over = null; T.first = pieces[0] || null; T.n = pieces.length; prevT = 0;
      T.tracks = pieces.map(p => ({ side: p.side, s: [0, p.x, p.y, p.h || 0], types: [[0, p.type]], dead: p.alive ? null : 0, f0: null, end: null }));
      last = pieces.map(p => ({ x: p.x, y: p.y, h: p.h || 0, alive: p.alive, type: p.type, t: 0 }));
    }
    // over: null, or {winner: 'w'|'b'|'draw', reason}
    T.tick = function(pieces, dt, over){
      if (!pieces.length) return;
      if (T.first !== pieces[0] || T.n !== pieces.length || !last) return reset(pieces);
      if (T.over) return;
      prevT = T.t; T.t += dt;
      const died = [];
      for (let i = 0; i < pieces.length; i++){
        const p = pieces[i], l = last[i], tr = T.tracks[i], h = p.h || 0;
        if (tr.side !== p.side) return reset(pieces); // a page that reuses its piece objects dealt a different game
        if (p.type !== l.type){ tr.types.push([T.t, p.type]); T.events.push({ kind: 'promote', t: T.t, i }); l.type = p.type; }
        if (Math.abs(p.x - l.x) > EPS || Math.abs(p.y - l.y) > EPS || Math.abs(h - l.h) > EPS){
          if (l.t < prevT - EPS) tr.s.push(prevT, l.x, l.y, l.h); // it stood still until now
          if (tr.end === null || T.t - tr.end > GAP){ tr.f0 = prevT; }
          tr.s.push(T.t, p.x, p.y, h); tr.end = T.t;
          l.x = p.x; l.y = p.y; l.h = h; l.t = T.t;
        }
        if (l.alive && !p.alive){ tr.dead = T.t; l.alive = false; died.push(i); }
        else if (!l.alive && p.alive){ tr.dead = null; l.alive = true; }
      }
      for (const i of died) T.events.push(Object.assign({ kind: 'capture', t: T.t, i }, taker(pieces, i)));
      if (over && over.winner){ T.over = { t: T.t, winner: over.winner, reason: String(over.reason || '') }; }
    };
    // who took piece i: the other side's nearest piece that is moving or has only just stopped
    function taker(pieces, i){
      const v = pieces[i]; let best = -1, bd = 1.6;
      pieces.forEach((p, j) => {
        if (p.side === v.side || (!p.alive && T.tracks[j].dead !== T.t)) return;
        const tr = T.tracks[j]; if (tr.end === null || T.t - tr.end > .25) return;
        const d = Math.hypot(p.x - v.x, p.y - v.y); if (d < bd){ bd = d; best = j; }
      });
      return { by: best, f0: best < 0 ? Math.max(0, T.t - .4) : T.tracks[best].f0 };
    }
    return T;
  }
  function tapeFromRecord(E, record){
    const T = createTape(), DT = E.TICK;
    let g0 = null;
    const g = E.replay(record, g => { if (!g0){ g0 = g; T.tick(g.pieces, 0); } T.tick(g.pieces, DT, g.st.over ? { winner: g.st.over, reason: g.st.reason } : null); });
    if (g.st.over && !T.over) T.tick(g.pieces, 0, { winner: g.st.over, reason: g.st.reason }); // resigned on the last tick
    return T;
  }

  // ---------- reading it back ----------
  function posAt(tr, t){
    const s = tr.s, n = s.length / 4; let a = 0, b = n - 1;
    if (t <= s[0]) b = 0; else if (t >= s[b * 4]) a = b;
    else while (b - a > 1){ const m = (a + b) >> 1; if (s[m * 4] <= t) a = m; else b = m; }
    if (a === b || t <= s[0]) { const o = (t <= s[0] ? 0 : a) * 4; return { x: s[o + 1], y: s[o + 2], h: s[o + 3], mv: false }; }
    const o = a * 4, q = b * 4, span = s[q] - s[o], k = span > 0 ? (t - s[o]) / span : 1;
    const mv = Math.abs(s[q + 1] - s[o + 1]) + Math.abs(s[q + 2] - s[o + 2]) + Math.abs(s[q + 3] - s[o + 3]) > EPS;
    return { x: mix(s[o + 1], s[q + 1], k), y: mix(s[o + 2], s[q + 2], k), h: mix(s[o + 3], s[q + 3], k), mv };
  }
  const typeAt = (tr, t) => { let ty = tr.types[0][1]; for (const [when, x] of tr.types) if (when <= t) ty = x; return ty; };
  function at(tape, t){
    return tape.tracks.map(tr => { const p = posAt(tr, t); p.type = typeAt(tr, t); p.side = tr.side; p.alive = tr.dead === null || t < tr.dead; if (!p.alive) p.mv = false; return p; });
  }

  // ---------- the moments ----------
  function moments(tape){
    const out = [], ev = tape.events;
    ev.forEach((e, n) => {
      if (e.kind !== 'capture') return;
      const v = tape.tracks[e.i], P = posAt(v, e.t), by = e.by >= 0 ? tape.tracks[e.by] : null, f0 = clamp(e.f0 === null || e.f0 === undefined ? e.t - .4 : e.f0, 0, e.t);
      const S = by ? posAt(by, f0) : { x: P.x, y: P.y + 2 }, type = typeAt(v, e.t), byType = by ? typeAt(by, f0) : null;
      const far = Math.hypot(P.x - S.x, P.y - S.y), before = ev.slice(0, n).reverse().find(x => x.kind === 'capture');
      let score = VAL[type] + (byType ? Math.max(0, VAL[type] - Math.min(9, VAL[byType])) * .4 : 0) + Math.min(6, far) * .35;
      if (before && e.t - before.t < 1.2 && by && before.by >= 0 && tape.tracks[before.by].side === by.side) score += 2; // a chain
      out.push({ kind: 'capture', t: e.t, f0, i: e.i, by: e.by, victim: type, byType, side: v.side, bySide: by ? by.side : v.side === 'w' ? 'b' : 'w', x: P.x, y: P.y, sx: S.x, sy: S.y, score });
    });
    const O = tape.over;
    if (O && O.winner !== 'draw'){
      const last = out[out.length - 1];
      if (last && last.victim === 'k' && O.t - last.t < 1){ last.kind = 'king'; last.final = true; last.score = 90; }
      else {
        const lose = O.winner === 'w' ? 'b' : 'w', mate = /^checkmate/i.test(O.reason);
        // the winner's last move, and the king it caught
        let by = -1, end = -1; tape.tracks.forEach((tr, i) => { if (tr.side === O.winner && tr.dead === null && tr.end !== null && tr.end > end){ end = tr.end; by = i; } });
        const ki = tape.tracks.findIndex(tr => tr.side === lose && tr.dead === null && typeAt(tr, O.t) === 'k');
        if (mate && by >= 0 && ki >= 0){
          const tr = tape.tracks[by], f0 = clamp(tr.f0 === null ? end - .4 : tr.f0, 0, end), S = posAt(tr, f0), P = posAt(tr, end), K = posAt(tape.tracks[ki], end);
          const m = { kind: 'mate', t: end, f0, i: ki, by, victim: 'k', byType: typeAt(tr, f0), side: lose, bySide: O.winner, x: P.x, y: P.y, sx: S.x, sy: S.y, kx: K.x, ky: K.y, final: true, score: 95 };
          const same = out.findIndex(c => c.by === by && Math.abs(c.t - end) < .25); // the mating move took something too
          if (same >= 0){ m.took = out[same].victim; m.t = out[same].t; out.splice(same, 1); }
          out.push(m);
        }
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }
  const label = m => m.kind === 'mate' ? 'Checkmate' : m.kind === 'king' ? 'King captured' : (m.byType ? NAMES[m.byType] + ' takes ' : 'Lost: ') + NAMES[m.victim].toLowerCase();
  // the best few for a whole game: the finish always, then the biggest captures, in the order they happened
  function pick(list, n){
    const fin = list.filter(m => m.final), rest = list.filter(m => !m.final).sort((a, b) => b.score - a.score).slice(0, Math.max(0, n - fin.length));
    return rest.concat(fin).sort((a, b) => a.t - b.t);
  }

  // ---------- the plan ----------
  // me: whose side the clip is seen from. game: the whole game (finish and winner on the end card). fight: seconds of the
  // boxing match after the last blow (0 for none)
  function plan(tape, list, o){
    o = o || {};
    const P = { shots: [], cues: [], captions: [], dur: 0, me: o.me === 'b' ? 'b' : 'w', list, winner: o.game && tape.over ? tape.over.winner : null };
    const end = tape.over ? tape.over.t + 3 : tape.t;
    let u = 0;
    list.forEach((m, n) => {
      const last = n === list.length - 1, slow = last ? .2 : .28, L = clamp(m.t - m.f0, .05, 1.2), go = m.t - L;
      // clip time against game time: hold, fly, slow down through the blow, then let it run
      const lead = n ? .22 : .5, fly = Math.max(.3, Math.min(L, .8)), a = m.t - Math.min(.1, L * .5), b = m.t + .08, pts = [[0, Math.max(0, go - .05)], [lead, go]];
      let q = lead + fly; pts.push([q, a]); q += (m.t - a) / slow; const hit = q; pts.push([q, m.t]); q += (b - m.t) / slow; pts.push([q, b]);
      const tail = last ? .85 : .5; q += tail; pts.push([q, Math.max(b, Math.min(b + tail, Math.max(end, b)))]);
      const shot = { kind: 'board', from: u, dur: q, m, pts, lead, fly: lead + fly, hit, first: n === 0, cam: camera(tape, m, P.me) };
      P.shots.push(shot);
      P.cues.push({ t: u + lead - .04, name: 'whoosh', k: .5 }, { t: u + hit, name: m.kind === 'mate' ? 'checkmate' : 'capture', k: m.kind === 'capture' ? .8 + Math.min(9, VAL[m.victim]) * .05 : 1.3 });
      P.captions.push({ from: u + hit, to: u + q + (last && o.fight ? .1 : 0), text: label(m), big: last, at: u + hit });
      u += q;
    });
    const m = list[list.length - 1];
    if (o.fight && m){
      const dur = m.final ? o.fight + .6 : o.fight, hit = .62;
      P.shots.push({ kind: 'fight', from: u, dur, m, hit, by: m.bySide === P.me ? 'near' : 'far', power: m.final ? 4 : { p: 1, n: 2, b: 2, r: 3, q: 4, k: 4 }[m.victim], ko: !!m.final });
      P.cues.push({ t: u + hit - .14, name: 'dash', k: .45 }, { t: u + hit, name: 'hit', k: 1.1 });
      u += dur;
    }
    P.shots.push({ kind: 'end', from: u, dur: 1.9, m }); P.cues.push({ t: u + .06, name: m && m.final && P.winner === P.me ? 'win' : 'ding', k: .8 }); u += 1.9;
    P.dur = u;
    return P;
  }

  // ---------- the camera: it chases the piece from behind, drops in for the blow and swings round it ----------
  // Everything in the 3D board's world: the board's middle is (0, 0, 0), x right, z toward the viewer, 1 = one square.
  const CAMS = [.45, -.45, .8, -.8, .15, -.15, 1.15, -1.15];
  function camera(tape, m, me){
    const fl = me === 'b', X = x => (fl ? 8 - x : x) - 4, S = { x: X(m.sx), z: X(m.sy) }, V = { x: X(m.x), z: X(m.y) };
    let dx = V.x - S.x, dz = V.z - S.z; const d = Math.hypot(dx, dz); if (d < .2){ dx = 0; dz = -1; } else { dx /= d; dz /= d; }
    const T = m.kind === 'mate' && m.kx !== undefined ? { x: mix(V.x, X(m.kx), .5), z: mix(V.z, X(m.ky), .5), r: 3.1 + Math.min(4, Math.hypot(V.x - X(m.kx), V.z - X(m.ky))) * .62 } : { x: V.x, z: V.z, r: 3.1 };
    // the way round with the fewest pieces between the camera and the blow
    const ps = at(tape, m.t); let ang = CAMS[0], bestC = Infinity;
    for (const a of CAMS){
      const c = Math.cos(a), s = Math.sin(a), ux = -(dx * c - dz * s), uz = -(dx * s + dz * c); let cost = Math.abs(a) * .25;
      ps.forEach((p, i) => { if (!p.alive || i === m.by || i === m.i) return; const px = X(p.x) - T.x, pz = X(p.y) - T.z, k = px * ux + pz * uz; if (k < .3 || k > T.r + .6) return; const off = Math.abs(px * uz - pz * ux); if (off < .55) cost += (1 - off / .55) * (k > 1.2 ? 1.2 : .7); });
      if (cost < bestC){ bestC = cost; ang = a; }
    }
    return { fl, S, V, T, dx, dz, ang };
  }
  const turn = (c, a) => { const co = Math.cos(a), si = Math.sin(a); return [c.dx * co - c.dz * si, c.dx * si + c.dz * co]; };
  function camAt(shot, k, tape){
    const c = shot.cam, m = shot.m, X = x => (c.fl ? 8 - x : x) - 4, t = timeAt(shot, k), who = m.by >= 0 ? posAt(tape.tracks[m.by], t) : null, P = who ? { x: X(who.x), z: X(who.y) } : c.S;
    const sg = c.ang < 0 ? -1 : 1, [sx, sz] = turn(c, c.ang * .35);
    // a: the wide look (the first shot only), b: behind the piece, c: the blow
    const wide = { p: [c.V.x * .3 - c.dx * 8, 8.6, c.V.z * .3 - c.dz * 8], l: [c.V.x * .5, 0, c.V.z * .5], f: 48 };
    const chase = { p: [P.x - sx * 4.1, 3.3, P.z - sz * 4.1], l: [P.x + c.dx * 1.5, .35, P.z + c.dz * 1.5], f: 48 };
    const swing = c.ang + sg * .42 * smooth((k - shot.fly) / (shot.dur - shot.fly)), [hx, hz] = turn(c, swing), out = 1 + .16 * smooth((k - shot.hit) / (shot.dur - shot.hit));
    const blow = { p: [c.T.x - hx * c.T.r * out, 2.35 * (c.T.r / 3.1) * out, c.T.z - hz * c.T.r * out], l: [c.T.x, .5, c.T.z], f: 44 };
    const w1 = shot.first ? smooth(k / (shot.lead + .12)) : 1, w2 = smooth((k - shot.lead - (shot.fly - shot.lead) * .35) / (shot.hit - shot.lead - (shot.fly - shot.lead) * .35));
    const M = (a, b, w) => ({ p: a.p.map((v, i) => mix(v, b.p[i], w)), l: a.l.map((v, i) => mix(v, b.l[i], w)), f: mix(a.f, b.f, w) });
    const r = M(M(wide, chase, w1), blow, w2);
    return { pos: r.p, look: r.l, fov: r.f };
  }
  function timeAt(shot, k){
    const p = shot.pts; if (k <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) if (k <= p[i][0]) return mix(p[i - 1][1], p[i][1], (k - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0]));
    return p[p.length - 1][1];
  }
  function frame(P, u, tape){
    let s = P.shots[0]; for (const x of P.shots) if (u >= x.from - 1e-6) s = x;
    const k = u - s.from;
    return s.kind === 'board' ? { shot: s, k, t: timeAt(s, k), cam: tape ? camAt(s, k, tape) : null } : { shot: s, k, t: null, cam: null };
  }

  return { NAMES, VAL, createTape, tapeFromRecord, at, posAt, moments, pick, label, plan, frame, timeAt, camAt, smooth };
});
