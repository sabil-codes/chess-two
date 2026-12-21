// The computer player for regular chess, written for this site (nothing from another chess engine, so no licence to
// follow). It plays on engine/chess.js and has nothing to do with engine/ai.js, which plays Squareless Chess.
//
// Loaded three ways:
//   Node (server/chess-worker.js, tests)   require('./chess-ai.js')
//   a page                                 <script src="/engine/chess-ai.js"> gives window.RegularChessAI
//   a Web Worker made from this same file  first message {rules: '<url of chess.js>'}, then {id, fen, moves, opts}
//                                          and it answers {id, move, score, depth, nodes, line}
//
// Strength is set by how many positions it may look at ("nodes") and how often it errs, never by the clock, so a level
// plays the same on a slow phone as on a fast laptop. maxMs is only a safety stop.
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess.js'));
  else if (root.document) root.RegularChessAI = factory(root.RegularChess);
  else {
    let ai = null;
    root.onmessage = e => {
      const d = e.data || {};
      if (d.rules) { root.importScripts(d.rules); ai = factory(root.RegularChess); return; }
      let out;
      try { out = ai.think(d.fen, d.moves, d.opts); } catch (err) { out = { move: null, error: String(err && err.message || err) }; }
      root.postMessage(Object.assign({ id: d.id }, out));
    };
  }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const { Position, from, to, promo, flags, CAPTURE, EP } = C;
  const MATE = 30000, INF = 32000;

  // The levels a player picks. `about` says plainly what each one does. tools/chess-ladder.js plays them against each
  // other; each must clearly beat the one below (engine/chess-ai.test.js checks the ends of the ladder).
  //   depth   most half-moves it looks ahead    nodes  most positions it looks at
  //   noise   how far, in hundredths of a pawn, it misjudges a move    slip  how often it plays a move without looking
  const LEVELS = [
    { id: 1, name: 'Beginner', about: 'Knows the moves and little else.', depth: 1, nodes: 2000, noise: 130, slip: 0.3, blind: true },
    { id: 2, name: 'Learner', about: 'Takes free pieces, and gives plenty back.', depth: 1, nodes: 4000, noise: 130, slip: 0.22 },
    { id: 3, name: 'Easy', about: 'Misses many of your threats.', depth: 1, nodes: 4000, noise: 80, slip: 0.1 },
    { id: 4, name: 'Medium', about: 'Looks a move ahead and slips now and then.', depth: 2, nodes: 10000, noise: 95, slip: 0.09 },
    { id: 5, name: 'Tough', about: 'Slips less, and punishes loose pieces.', depth: 2, nodes: 10000, noise: 45, slip: 0.02 },
    { id: 6, name: 'Hard', about: 'Rarely drops a piece. You need a plan.', depth: 3, nodes: 30000, noise: 38, slip: 0.01 },
    { id: 7, name: 'Expert', about: 'Sees tactics several moves deep.', depth: 5, nodes: 90000, noise: 6, slip: 0 },
    { id: 8, name: 'Master', about: 'The strongest this site’s computer can play.', depth: 30, nodes: 700000, noise: 0, slip: 0 },
  ];
  const level = id => LEVELS.find(l => l.id === +id) || LEVELS[3];

  // A simulated player's settings from their rating: a smooth slide between the levels above (up to Expert).
  function forRating(elo) {
    const at = [[700, 0], [850, 1], [1000, 2], [1200, 3], [1400, 4], [1650, 5], [2000, 6]];
    let i = 0;
    while (i < at.length - 2 && elo > at[i + 1][0]) i++;
    const k = Math.min(1, Math.max(0, (elo - at[i][0]) / (at[i + 1][0] - at[i][0]))), a = LEVELS[at[i][1]], b = LEVELS[at[i + 1][1]];
    const mix = key => a[key] + (b[key] - a[key]) * k;
    return { depth: Math.round(mix('depth')), nodes: Math.round(mix('nodes')), noise: mix('noise'), slip: mix('slip'), blind: !!a.blind && k < 0.5 };
  }

  // ---- what a position is worth, in hundredths of a pawn ----
  const VAL = [0, 100, 325, 340, 510, 980, 0];
  // Square tables from white's side, rank 8 first, for the middlegame and the endgame.
  const T = {
    pm: [0,0,0,0,0,0,0,0, 60,65,65,70,70,60,50,45, 18,24,32,42,42,36,26,16, 4,8,12,26,28,12,8,2, -4,0,10,24,24,6,0,-6, -2,0,4,6,6,-4,6,0, 0,6,2,-16,-16,14,12,0, 0,0,0,0,0,0,0,0],
    pe: [0,0,0,0,0,0,0,0, 110,105,100,95,95,100,105,110, 62,60,55,50,50,55,60,62, 32,28,24,20,20,24,28,32, 16,14,8,6,6,8,14,16, 8,8,6,8,8,6,8,8, 10,8,8,10,10,8,8,10, 0,0,0,0,0,0,0,0],
    n: [-60,-35,-25,-20,-20,-25,-35,-60, -35,-15,2,6,6,2,-15,-35, -22,6,18,24,24,18,6,-22, -18,8,22,28,28,22,8,-18, -18,4,18,26,26,18,4,-18, -24,2,14,16,16,16,2,-24, -36,-18,0,4,4,0,-18,-36, -60,-28,-24,-20,-20,-24,-28,-60],
    b: [-18,-10,-10,-10,-10,-10,-10,-18, -10,4,2,2,2,2,4,-10, -8,4,8,10,10,8,4,-8, -6,8,10,16,16,10,8,-6, -6,6,14,16,16,14,6,-6, -4,12,12,10,10,12,12,-4, -8,16,8,6,6,8,18,-8, -18,-8,-14,-8,-8,-14,-8,-18],
    rm: [6,8,10,12,12,10,8,6, 14,18,20,22,22,20,18,14, -2,2,4,6,6,4,2,-2, -6,-2,0,2,2,0,-2,-6, -8,-4,-2,0,0,-2,-4,-8, -10,-4,-2,0,0,-2,-4,-10, -12,-6,-2,2,2,-2,-6,-12, -4,-4,4,12,12,8,-4,-6],
    q: [-16,-8,-4,0,0,-4,-8,-16, -10,-12,0,2,2,4,0,-6, -6,-2,4,8,8,10,6,0, -4,0,6,12,12,8,2,-2, -4,0,6,12,12,6,2,-2, -6,2,4,4,4,4,4,-6, -10,-2,4,2,2,2,-4,-12, -14,-12,-8,2,-4,-10,-14,-18],
    km: [-50,-50,-55,-60,-60,-55,-50,-50, -45,-45,-50,-55,-55,-50,-45,-45, -40,-42,-46,-50,-50,-46,-42,-40, -34,-36,-42,-48,-48,-42,-36,-34, -26,-28,-34,-42,-42,-34,-28,-26, -12,-14,-22,-30,-30,-22,-12,-10, 8,6,-10,-24,-24,-10,10,10, 16,32,14,-14,0,-8,34,20],
    ke: [-50,-34,-24,-18,-18,-24,-34,-50, -28,-10,0,6,6,0,-10,-28, -18,4,18,24,24,18,4,-18, -16,8,24,32,32,24,8,-16, -18,4,22,30,30,22,4,-18, -20,0,12,18,18,12,0,-20, -28,-10,0,4,4,0,-10,-28, -50,-32,-22,-18,-18,-22,-32,-50],
  };
  const MG = new Int16Array(16 * 128), EG = new Int16Array(16 * 128), PHASE = [0, 0, 1, 1, 2, 4, 0];
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) continue;
    const i = (7 - (sq >> 4)) * 8 + (sq & 7), j = (sq >> 4) * 8 + (sq & 7); // white's index, black's mirror
    const put = (t, m, e) => { MG[t << 7 | sq] = VAL[t] + m[i]; EG[t << 7 | sq] = VAL[t] + e[i]; MG[(t + 8) << 7 | sq] = -(VAL[t] + m[j]); EG[(t + 8) << 7 | sq] = -(VAL[t] + e[j]); };
    put(1, T.pm, T.pe); put(2, T.n, T.n); put(3, T.b, T.b); put(4, T.rm, T.rm); put(5, T.q, T.q); put(6, T.km, T.ke);
  }
  const PASS_M = [0, 0, 5, 12, 28, 55, 90, 0], PASS_E = [0, 10, 18, 36, 66, 110, 170, 0];
  const RAY = [17, 15, -17, -15, 1, -1, 16, -16], HOP = [33, 31, 18, 14, -33, -31, -18, -14];
  // pawns per file: count, and the most advanced and least advanced ranks
  const cnt = [new Int8Array(10), new Int8Array(10)], low = new Int8Array(10), high = new Int8Array(10);
  const pawns = new Int16Array(16), rooks = new Int16Array(20);

  function evaluate(pos) {
    const b = pos.b;
    let mg = 0, eg = 0, phase = 0, np = 0, nr = 0, wb = 0, bb = 0;
    cnt[0].fill(0); cnt[1].fill(0); low.fill(9); high.fill(-1);
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 8) { sq += 7; continue; }
      const p = b[sq]; if (!p) continue;
      mg += MG[p << 7 | sq]; eg += EG[p << 7 | sq];
      const t = p & 7, s = p > 8 ? 1 : 0;
      phase += PHASE[t];
      if (t === 1) {
        const f = (sq & 7) + 1, r = sq >> 4;
        cnt[s][f]++; pawns[np++] = sq;
        if (s) { if (r > high[f]) high[f] = r; } else if (r < low[f]) low[f] = r;
      } else if (t === 4) rooks[nr++] = sq;
      else if (t === 3 || t === 2 || t === 5) {
        if (t === 3) { if (s) bb++; else wb++; }
        // room to move
        let n = 0;
        if (t === 2) { for (let i = 0; i < 8; i++) { const x = sq + HOP[i]; if (!(x & 0x88) && (!b[x] || (b[x] > 8) !== (s === 1))) n++; } n = (n - 4) * 4; }
        else { for (let i = 0; i < (t === 3 ? 4 : 8); i++) for (let x = sq + RAY[i]; !(x & 0x88); x += RAY[i]) { n++; if (b[x]) break; } n = t === 3 ? (n - 6) * 4 : (n - 13); }
        if (s) { mg -= n; eg -= n; } else { mg += n; eg += n; }
      }
    }
    if (wb > 1) { mg += 28; eg += 45; }
    if (bb > 1) { mg -= 28; eg -= 45; }
    for (let i = 0; i < np; i++) {
      const sq = pawns[i], s = b[sq] > 8 ? 1 : 0, f = (sq & 7) + 1, r = sq >> 4, k = s ? -1 : 1;
      if (cnt[s][f] > 1) { mg -= k * 6; eg -= k * 11; }
      if (!cnt[s][f - 1] && !cnt[s][f + 1]) { mg -= k * 11; eg -= k * 13; }
      const free = s ? low[f] > r && low[f - 1] >= r && low[f + 1] >= r : high[f] < r && high[f - 1] <= r && high[f + 1] <= r;
      if (free) {
        const n = s ? 7 - r : r, ahead = sq + (s ? -16 : 16);
        mg += k * PASS_M[n]; eg += k * (b[ahead] ? PASS_E[n] >> 1 : PASS_E[n]);
      }
    }
    for (let i = 0; i < nr; i++) {
      const sq = rooks[i], s = b[sq] > 8 ? 1 : 0, f = (sq & 7) + 1, k = s ? -1 : 1;
      if (!cnt[s][f]) { mg += k * (cnt[s ^ 1][f] ? 12 : 26); eg += k * (cnt[s ^ 1][f] ? 8 : 12); }
    }
    // a king behind its pawns
    for (let s = 0; s < 2; s++) {
      const kq = pos.kings[s], k = s ? -1 : 1, d = s ? -16 : 16, f = kq & 7;
      if (s ? kq >> 4 < 5 : kq >> 4 > 2) continue;
      let v = 0;
      for (let x = Math.max(0, f - 1); x <= Math.min(7, f + 1); x++) {
        const a = (kq & 0x70) + d + x, c = a + d;
        if (!(a & 0x88) && b[a] === 1 + s * 8) v += 11; else if (!(c & 0x88) && b[c] === 1 + s * 8) v += 5; else v -= cnt[s][x + 1] ? 6 : 16;
      }
      mg += k * v;
    }
    if (phase > 24) phase = 24;
    let v = (mg * phase + eg * (24 - phase)) / 24;
    // winning with bare hands: push a lone king to the edge and bring your own king closer
    if (phase <= 8 && Math.abs(v) > 350) {
      const w = v > 0 ? 0 : 1, lk = pos.kings[w ^ 1], wk = pos.kings[w], F = x => x & 7, Rk = x => x >> 4;
      const edge = Math.max(3 - F(lk), F(lk) - 4) + Math.max(3 - Rk(lk), Rk(lk) - 4);
      const near = 14 - Math.abs(F(lk) - F(wk)) - Math.abs(Rk(lk) - Rk(wk));
      v += (w ? -1 : 1) * (edge * 10 + near * 4);
    }
    // nothing left to mate with is worth close to nothing, however far ahead
    if (!np && phase <= 2 && (v > 0 ? !pos.canMate(0) : !pos.canMate(1))) v /= 16;
    v = v | 0;
    return (pos.turn ? -v : v) + 10;
  }

  // ---- the search ----
  const TT = 1 << 18, ttKey = new Int32Array(TT), ttMove = new Int32Array(TT), ttScore = new Int16Array(TT), ttInfo = new Uint8Array(TT); // info: depth << 2 | bound
  const EXACT = 1, LOWER = 2, UPPER = 3;
  const hist = new Int32Array(16 * 128), killers = new Int32Array(256), lists = [], orders = [];
  for (let i = 0; i < 130; i++) { lists.push([]); orders.push([]); }
  let nodes = 0, limit = 0, stopAt = 0, stopped = false, path1 = [], path2 = [];

  function orderMoves(pos, list, ord, best, ply) {
    const b = pos.b, k1 = killers[ply * 2], k2 = killers[ply * 2 + 1];
    for (let i = 0; i < list.length; i++) {
      const m = list[i], fl = flags(m);
      let s;
      if (m === best) s = 1e9;
      else if (fl & CAPTURE) s = 1e7 + VAL[fl & EP ? 1 : b[to(m)] & 7] * 16 - VAL[b[from(m)] & 7] + (promo(m) ? VAL[promo(m)] : 0);
      else if (promo(m)) s = promo(m) === 5 ? 9e6 : -1;
      else if (m === k1) s = 8e6; else if (m === k2) s = 7e6;
      else s = hist[b[from(m)] << 7 | to(m)];
      ord[i] = s;
    }
  }
  function pickNext(list, ord, i) {
    let j = i;
    for (let k = i + 1; k < list.length; k++) if (ord[k] > ord[j]) j = k;
    if (j !== i) { const a = list[i], c = ord[i]; list[i] = list[j]; ord[i] = ord[j]; list[j] = a; ord[j] = c; }
    return list[i];
  }
  const over = () => stopped || (stopped = ++nodes > limit || ((nodes & 2047) === 0 && Date.now() > stopAt));

  // Only captures (and every way out of check) until the position is quiet.
  function quiet(pos, alpha, beta, ply) {
    if (over()) return 0;
    const check = pos.inCheck();
    if (ply > 100) return evaluate(pos);
    let best = -INF;
    if (!check) {
      best = evaluate(pos);
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    }
    const list = pos.pseudo(!check, lists[ply]), ord = orders[ply], stand = best;
    orderMoves(pos, list, ord, 0, 127);
    for (let i = 0; i < list.length; i++) {
      const m = pickNext(list, ord, i);
      if (!check) {
        if (promo(m) && promo(m) !== 5) continue;
        const victim = VAL[flags(m) & EP ? 1 : pos.b[to(m)] & 7];
        if (stand + victim + (promo(m) ? 900 : 0) + 180 < alpha) continue; // can't catch up
        // a big piece taking a smaller one that a pawn guards only loses material
        if (VAL[pos.b[from(m)] & 7] > victim + 60 && !promo(m) && pawnGuards(pos, to(m))) continue;
      }
      if (!pos.make(m)) continue;
      const s = -quiet(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (stopped) return 0;
      if (s > best) { best = s; if (s > alpha) { alpha = s; if (s >= beta) return s; } }
    }
    return check && best === -INF ? -MATE + ply : best;
  }
  function pawnGuards(pos, sq) {
    const d = pos.turn ? -16 : 16, p = pos.turn ? 1 : 9, a = sq + d - 1, c = sq + d + 1;
    return (!(a & 0x88) && pos.b[a] === p) || (!(c & 0x88) && pos.b[c] === p);
  }

  function search(pos, depth, alpha, beta, ply, nullOk) {
    if (over()) return 0;
    const h1 = pos.h1, h2 = pos.h2;
    if (pos.half >= 100) { if (!pos.inCheck() || pos.legal().length) return 0; }
    for (let i = path1.length - 2, n = pos.half; i >= 0 && n > 0; i -= 2, n -= 2) if (path1[i] === h1 && path2[i] === h2) return 0; // came up before: a draw in sight
    alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;
    const check = pos.inCheck();
    if (check && ply < 60) depth++;
    if (depth <= 0 || ply > 90) return quiet(pos, alpha, beta, ply);
    const slot = h1 & (TT - 1);
    let hint = 0;
    if (ttKey[slot] === h2 && ttInfo[slot]) {
      hint = ttMove[slot];
      const inf = ttInfo[slot], bound = inf & 3;
      let s = ttScore[slot];
      if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply;
      if (inf >> 2 >= depth && (bound === EXACT || (bound === LOWER && s >= beta) || (bound === UPPER && s <= alpha)) && beta - alpha === 1) return s;
    }
    const pv = beta - alpha > 1;
    if (!check && !pv && Math.abs(beta) < MATE - 200) {
      const ev = evaluate(pos);
      if (depth <= 3 && ev - 110 * depth >= beta) return ev;
      if (nullOk && depth >= 3 && ev >= beta && hasPieces(pos)) {
        pos.makeNull(); path1.push(h1); path2.push(h2);
        const s = -search(pos, depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false);
        path1.pop(); path2.pop(); pos.unmakeNull();
        if (stopped) return 0;
        if (s >= beta) return s > MATE - 200 ? beta : s;
      }
    }
    const list = pos.pseudo(false, lists[ply]), ord = orders[ply], a0 = alpha;
    orderMoves(pos, list, ord, hint, ply);
    let best = -INF, bestMove = 0, n = 0;
    path1.push(h1); path2.push(h2);
    for (let i = 0; i < list.length; i++) {
      const m = pickNext(list, ord, i), calm = !(flags(m) & CAPTURE) && !promo(m), piece = pos.b[from(m)];
      if (!pos.make(m)) continue;
      n++;
      let s;
      if (n === 1) s = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let r = 0;
        if (depth >= 3 && n > 4 && calm && !check && !pos.inCheck()) r = 1 + (n > 12 ? 1 : 0) + (depth > 6 ? 1 : 0) - (pv ? 1 : 0);
        s = -search(pos, depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && r > 0) s = -search(pos, depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && s < beta) s = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (stopped) { path1.pop(); path2.pop(); return 0; }
      if (s > best) {
        best = s; bestMove = m;
        if (s > alpha) {
          alpha = s;
          if (s >= beta) {
            if (calm) {
              const k = ply * 2;
              if (killers[k] !== m) { killers[k + 1] = killers[k]; killers[k] = m; }
              const x = piece << 7 | to(m); hist[x] = Math.min(1e6, hist[x] + depth * depth);
            }
            break;
          }
        }
      }
    }
    path1.pop(); path2.pop();
    if (!n) return check ? -MATE + ply : 0;
    ttKey[slot] = h2; ttMove[slot] = bestMove; ttInfo[slot] = Math.min(63, depth) << 2 | (best >= beta ? LOWER : best > a0 ? EXACT : UPPER);
    ttScore[slot] = best > MATE - 200 ? best + ply : best < -MATE + 200 ? best - ply : best;
    return best;
  }
  function hasPieces(pos) {
    const c = pos.turn * 8, b = pos.b;
    for (let sq = 0; sq < 120; sq++) { if (sq & 0x88) { sq += 7; continue; } const t = b[sq] - c; if (t > 1 && t < 6) return true; }
    return false;
  }

  // A few well-known first moves, so games don't all start alike. Each line is a run of ordinary opening moves.
  const BOOK = `e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6|e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4|e4 e5 Nc3 Nf6 g3 d5
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5|e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6|e4 c5 c3 d5 exd5 Qxd5 d4 Nf6|e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7
e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3|e4 e6 d4 d5 exd5 exd5 Nf3 Nf6|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6|e4 c6 d4 d5 e5 Bf5 Nf3 e6|e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6|e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7
d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5|d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6|d4 d5 Nf3 Nf6 e3 e6 Bd3 c5
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O|d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5|d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3|d4 Nf6 Bf4 g6 Nc3 d5|d4 f5 g3 Nf6 Bg2 e6
c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5|c4 Nf6 Nc3 e6 Nf3 d5 d4 Be7|c4 c5 Nf3 Nf6 Nc3 Nc6 g3 g6|Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7|Nf3 Nf6 c4 g6 Nc3 Bg7|Nf3 d5 d4 Nf6 c4 e6`;
  let book = null;
  function buildBook() {
    book = new Map();
    for (const line of BOOK.split(/[|\n]/)) {
      const g = C.create();
      for (const s of line.trim().split(' ')) {
        const k = g.pos.key(), r = g.move(s);
        if (!r) throw new Error('opening line is wrong: ' + line + ' at ' + s);
        if (!book.has(k)) book.set(k, []);
        book.get(k).push(r.uci);
      }
    }
    return book;
  }

  function setup(fen, moves) {
    const pos = new Position(fen || C.START);
    path1 = []; path2 = [];
    for (const u of moves || []) {
      path1.push(pos.h1); path2.push(pos.h2);
      const m = pos.legal().find(x => C.uci(x) === u);
      if (!m || !pos.make(m)) throw new Error('not a legal move: ' + u);
    }
    pos.undo.length = 0;
    return pos;
  }

  // The best move for the side to move. opts: {level} or {depth, nodes, noise, slip, blind}, plus rng, maxMs, book: false.
  // Returns {move: 'e2e4', score (hundredths of a pawn, for the side to move), mate (moves to mate, or 0), depth, nodes, line}.
  function think(fen, moves, opts) {
    const o = Object.assign({ depth: 30, nodes: 100000, noise: 0, slip: 0, blind: false, maxMs: 6000, rng: Math.random }, opts && opts.level ? level(opts.level) : {}, opts || {});
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const pos = setup(fen, moves), root = pos.legal();
    if (!root.length) return { move: null, score: pos.inCheck() ? -MATE : 0, mate: 0, depth: 0, nodes: 0, line: [] };
    if (o.book !== false) {
      const b = (book || buildBook()).get(pos.key());
      if (b) return { move: b[Math.floor(rng() * b.length)], score: 0, mate: 0, depth: 0, nodes: 0, line: [], book: true };
    }
    nodes = 0; limit = o.nodes; stopAt = Date.now() + o.maxMs; stopped = false;
    hist.fill(0); killers.fill(0); ttInfo.fill(0);
    // a slip: a move played without looking, as people do
    if (o.slip && rng() < o.slip) return { move: C.uci(root[Math.floor(rng() * root.length)]), score: 0, mate: 0, depth: 0, nodes: 0, line: [], slip: true };
    path1.push(pos.h1); path2.push(pos.h2);

    // Weak levels score every move honestly, then misjudge each one a little and take what looks best.
    if (o.noise > 3) {
      const base = root.map(m => {
        pos.make(m);
        let s = -(o.blind ? evaluate(pos) : search(pos, 0, -INF, INF, 1, false));
        if (o.blind && !pos.legal().length) s = pos.inCheck() ? MATE - 1 : 0;
        pos.unmake();
        return { m, s: stopped ? -INF : s };
      });
      let done = 1;
      for (let d = 2; d <= o.depth && !stopped; d++) {
        base.sort((a, b) => b.s - a.s);
        const next = [];
        // moves far below the best can't win even after the misjudging, so they only need a rough score
        let top = -INF;
        for (const x of base) {
          pos.make(x.m);
          const s = -search(pos, d - 1, -INF, top === -INF ? INF : -(top - o.noise * 5), 1, true);
          pos.unmake();
          if (stopped) break;
          if (s > top) top = s;
          next.push({ m: x.m, s });
        }
        if (stopped) break;
        base.splice(0, base.length, ...next); done = d;
      }
      const gauss = () => (rng() + rng() + rng() + rng() - 2) * 1.73;
      let best = null;
      for (const x of base) { x.v = Math.abs(x.s) > MATE - 200 ? x.s : x.s + gauss() * o.noise; if (!best || x.v > best.v) best = x; }
      return { move: C.uci(best.m), score: best.s, mate: mateIn(best.s), depth: done, nodes, line: [C.uci(best.m)] };
    }

    let list = root.slice(), best = root[0], score = -INF, done = 0;
    // a small shuffle keeps equal moves from always coming out in the same order
    if (o.noise) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    for (let d = 1; d <= o.depth; d++) {
      let alpha = -INF, bm = 0;
      const found = [];
      for (const m of list) {
        pos.make(m);
        let s;
        if (!bm) s = -search(pos, d - 1, -INF, INF, 1, true);
        else { s = -search(pos, d - 1, -alpha - 1, -alpha, 1, true); if (!stopped && s > alpha) s = -search(pos, d - 1, -INF, -alpha, 1, true); }
        pos.unmake();
        if (stopped) break;
        if (s > alpha) { alpha = s; bm = m; found.unshift(m); }
      }
      // a half-finished pass still counts when it has found something: it looks at the last best move first
      if (bm) { best = bm; score = alpha; if (!stopped) done = d; }
      if (stopped || Math.abs(alpha) > MATE - 200 && MATE - Math.abs(alpha) <= d) break;
      list = [...new Set(found.concat(list))];
      if (list.length === 1 && d >= 6) break; // only one legal move
    }
    if (score === -INF) score = 0;
    return { move: C.uci(best), score, mate: mateIn(score), depth: done, nodes, line: line(pos, best) };
  }
  // moves until mate: 3 means you mate in three, -2 means you are mated in two, 0 means no forced mate seen
  const mateIn = s => s > MATE - 200 ? Math.ceil((MATE - s) / 2) : s < -MATE + 200 ? -Math.ceil((MATE + s) / 2) : 0;
  // the moves it expects, read back from the hash table
  function line(pos, first) {
    const out = [];
    let m = first;
    while (m && out.length < 8) {
      if (!pos.legal().includes(m)) break;
      out.push(C.uci(m)); pos.make(m);
      const slot = pos.h1 & (TT - 1);
      m = ttKey[slot] === pos.h2 && ttInfo[slot] ? ttMove[slot] : 0;
    }
    for (let i = 0; i < out.length; i++) pos.unmake();
    return out;
  }

  return { LEVELS, level, forRating, think, evaluate: fen => evaluate(new Position(fen)), buildBook, MATE };
});
