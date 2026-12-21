// Regular chess: the standard rules, written for this site (no outside chess library, so no licence to follow).
// This file has nothing to do with Squareless Chess, whose rules live in engine/engine.js.
//
// Loaded by the regular chess page with <script src="/engine/chess.js"> (window.RegularChess) and by Node with require.
// No DOM, no clock, no randomness: clocks and matchmaking are server/chess.js, drawing is site/chess-board.js.
//
// Two layers:
//   Position  the fast one the computer player searches with: numbers for squares and moves, make / unmake.
//   Game      the friendly one for the page and the server: 'e2e4' moves, SAN, FEN, PGN, history, results.
//
// Squares are 0x88: sq = rank * 16 + file, a1 = 0, h8 = 119. A square is off the board when sq & 0x88 is not 0.
// Pieces are 1..6 (pawn, knight, bishop, rook, queen, king) for white and the same + 8 for black; 0 is empty.
// A move is one integer: from | to << 7 | promotion piece << 14 | flags << 17.
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RegularChess = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const CAPTURE = 1, EP = 2, CASTLE = 4, DOUBLE = 8;           // move flags
  const WK = 1, WQ = 2, BK = 4, BQ = 8;                         // castling rights
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const LETTERS = ' PNBRQK';
  const KNIGHT = [33, 31, 18, 14, -33, -31, -18, -14], KING = [1, -1, 16, -16, 17, 15, -17, -15];
  const DIAG = [17, 15, -17, -15], LINE = [1, -1, 16, -16];

  const from = m => m & 127, to = m => (m >> 7) & 127, promo = m => (m >> 14) & 7, flags = m => m >> 17;
  const mk = (f, t, p, fl) => f | t << 7 | p << 14 | fl << 17;
  const name = sq => String.fromCharCode(97 + (sq & 7)) + ((sq >> 4) + 1);
  const square = s => typeof s === 'string' && /^[a-h][1-8]$/.test(s) ? (s.charCodeAt(1) - 49) * 16 + s.charCodeAt(0) - 97 : -1;
  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? LETTERS[promo(m)].toLowerCase() : '');

  // castling rights lost when anything moves from or to a square
  const RIGHTS = new Uint8Array(128).fill(15);
  RIGHTS[4] = 15 ^ (WK | WQ); RIGHTS[0] = 15 ^ WQ; RIGHTS[7] = 15 ^ WK;
  RIGHTS[116] = 15 ^ (BK | BQ); RIGHTS[112] = 15 ^ BQ; RIGHTS[119] = 15 ^ BK;

  // Zobrist numbers for the search's hash table, from a fixed seed so every run is the same. (Repetition in real games
  // uses the exact position text from key(), never a hash.)
  const Z1 = new Int32Array(16 * 128), Z2 = new Int32Array(16 * 128), ZC1 = new Int32Array(16), ZC2 = new Int32Array(16),
    ZE1 = new Int32Array(128), ZE2 = new Int32Array(128);
  let seed = 0x2545f491;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  for (const a of [Z1, Z2, ZC1, ZC2, ZE1, ZE2]) for (let i = 0; i < a.length; i++) a[i] = rnd();
  const ZT1 = rnd(), ZT2 = rnd();

  class Position {
    constructor(fen) {
      this.b = new Int8Array(128);
      this.kings = [4, 116];
      this.undo = [];
      this.load(fen || START);
    }

    // Throws an Error with a plain sentence when the FEN is not a playable position.
    load(fen) {
      const bad = why => { throw new Error('Bad position: ' + why); };
      const f = String(fen).trim().split(/\s+/), rows = f[0].split('/');
      if (rows.length !== 8) bad('it needs eight rows.');
      const b = new Int8Array(128), kings = [-1, -1];
      rows.forEach((row, i) => {
        let sq = (7 - i) * 16;
        const end = sq + 8;
        for (const c of row) {
          if (/[1-8]/.test(c)) { sq += +c; continue; }
          const t = LETTERS.indexOf(c.toUpperCase());
          if (t < 1 || sq >= end) bad('row ' + (8 - i) + ' is wrong.');
          const side = c === c.toUpperCase() ? 0 : 1;
          if (t === K) { if (kings[side] >= 0) bad('a side has two kings.'); kings[side] = sq; }
          if (t === P && (i === 0 || i === 7)) bad('a pawn stands on the last row.');
          b[sq++] = t + side * 8;
        }
        if (sq !== end) bad('row ' + (8 - i) + ' is wrong.');
      });
      if (kings[0] < 0 || kings[1] < 0) bad('each side needs a king.');
      if (f[1] && f[1] !== 'w' && f[1] !== 'b') bad('the side to move is missing.');
      this.b = b; this.kings = kings; this.turn = f[1] === 'b' ? 1 : 0;
      const c = f[2] || '-';
      // a right only counts when that king and rook are still at home
      this.castle = (c.includes('K') && b[4] === K && b[7] === R ? WK : 0) | (c.includes('Q') && b[4] === K && b[0] === R ? WQ : 0)
        | (c.includes('k') && b[116] === K + 8 && b[119] === R + 8 ? BK : 0) | (c.includes('q') && b[116] === K + 8 && b[112] === R + 8 ? BQ : 0);
      const ep = f[3] && f[3] !== '-' ? square(f[3]) : -1;
      const back = this.turn ? 16 : -16; // the pawn that just moved two squares stands behind the en passant square
      this.ep = ep >= 0 && (ep >> 4) === (this.turn ? 2 : 5) && !b[ep] && b[ep + back] === P + (this.turn ? 0 : 8) ? ep : -1;
      this.half = Math.max(0, parseInt(f[4], 10) || 0);
      this.full = Math.max(1, parseInt(f[5], 10) || 1);
      this.undo.length = 0;
      let h1 = ZC1[this.castle], h2 = ZC2[this.castle];
      for (let sq = 0; sq < 120; sq++) if (!(sq & 0x88) && b[sq]) { h1 ^= Z1[b[sq] << 7 | sq]; h2 ^= Z2[b[sq] << 7 | sq]; }
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      if (this.turn) { h1 ^= ZT1; h2 ^= ZT2; }
      this.h1 = h1; this.h2 = h2;
      if (this.attacked(kings[this.turn ^ 1], this.turn)) bad('the side that is not to move is in check.');
      return this;
    }

    fen() {
      return this.placement() + (this.turn ? ' b ' : ' w ') + this.castling() + ' ' + (this.ep >= 0 ? name(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
    }
    placement() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let gap = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) { gap++; continue; }
          if (gap) { s += gap; gap = 0; }
          s += p > 8 ? LETTERS[p - 8].toLowerCase() : LETTERS[p];
        }
        if (gap) s += gap;
        if (r) s += '/';
      }
      return s;
    }
    castling() {
      const c = this.castle;
      return (c & WK ? 'K' : '') + (c & WQ ? 'Q' : '') + (c & BK ? 'k' : '') + (c & BQ ? 'q' : '') || '-';
    }
    // What makes two positions "the same" for the repetition rule: pieces, side to move, castling rights, and en passant
    // only when a pawn can really take (FIDE 9.2.3).
    key() {
      let ep = '-';
      if (this.ep >= 0 && this.legal().some(m => flags(m) & EP)) ep = name(this.ep);
      return this.placement() + (this.turn ? ' b ' : ' w ') + this.castling() + ' ' + ep;
    }

    // is `sq` attacked by side `by` (0 white, 1 black)?
    attacked(sq, by) {
      const b = this.b, c = by * 8;
      const d = by ? 16 : -16; // where an attacking pawn stands, seen from the square
      let s = sq + d - 1; if (!(s & 0x88) && b[s] === P + c) return true;
      s = sq + d + 1; if (!(s & 0x88) && b[s] === P + c) return true;
      for (let i = 0; i < 8; i++) { s = sq + KNIGHT[i]; if (!(s & 0x88) && b[s] === N + c) return true; }
      for (let i = 0; i < 8; i++) { s = sq + KING[i]; if (!(s & 0x88) && b[s] === K + c) return true; }
      for (let i = 0; i < 4; i++) {
        for (s = sq + DIAG[i]; !(s & 0x88); s += DIAG[i]) { const p = b[s]; if (p) { if (p === B + c || p === Q + c) return true; break; } }
        for (s = sq + LINE[i]; !(s & 0x88); s += LINE[i]) { const p = b[s]; if (p) { if (p === R + c || p === Q + c) return true; break; } }
      }
      return false;
    }
    inCheck() { return this.attacked(this.kings[this.turn], this.turn ^ 1); }

    // Every move by the way the pieces go; some may leave the king in check (make() says so). capturesOnly also keeps
    // promotions, for the computer's quiet search.
    pseudo(capturesOnly, out) {
      const b = this.b, us = this.turn, c = us * 8, list = out || [];
      list.length = 0;
      const theirs = p => p && (p > 8) !== (us === 1);
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = b[sq];
        if (!p || (p > 8) !== (us === 1)) continue;
        const t = p - c;
        if (t === P) {
          const up = us ? -16 : 16, last = us ? 0 : 7, home = us ? 6 : 1;
          let s = sq + up;
          const add = (s, fl) => {
            if ((s >> 4) === last) for (let q = Q; q >= N; q--) list.push(mk(sq, s, q, fl));
            else list.push(mk(sq, s, 0, fl));
          };
          if (!b[s]) {
            if (!capturesOnly || (s >> 4) === last) add(s, 0);
            if (!capturesOnly && (sq >> 4) === home && !b[s + up]) list.push(mk(sq, s + up, 0, DOUBLE));
          }
          for (const side of [-1, 1]) {
            s = sq + up + side;
            if (s & 0x88) continue;
            if (theirs(b[s])) add(s, CAPTURE);
            else if (s === this.ep) list.push(mk(sq, s, 0, CAPTURE | EP));
          }
        } else if (t === N || t === K) {
          const D = t === N ? KNIGHT : KING;
          for (let i = 0; i < 8; i++) {
            const s = sq + D[i];
            if (s & 0x88) continue;
            if (!b[s]) { if (!capturesOnly) list.push(mk(sq, s, 0, 0)); }
            else if (theirs(b[s])) list.push(mk(sq, s, 0, CAPTURE));
          }
          if (t === K && !capturesOnly) this.castles(sq, us, list);
        } else {
          for (let k = t === R ? 4 : 0, end = t === B ? 4 : 8; k < end; k++) {
            const d = k < 4 ? DIAG[k] : LINE[k - 4];
            for (let s = sq + d; !(s & 0x88); s += d) {
              if (!b[s]) { if (!capturesOnly) list.push(mk(sq, s, 0, 0)); continue; }
              if (theirs(b[s])) list.push(mk(sq, s, 0, CAPTURE));
              break;
            }
          }
        }
      }
      return list;
    }
    // Castling: king and rook unmoved, nothing between them, and the king not in, through or into check.
    castles(sq, us, list) {
      const b = this.b, c = this.castle >> (us * 2), home = us * 112 + 4, them = us ^ 1;
      if (!(c & 3) || sq !== home || this.attacked(home, them)) return;
      if (c & 1 && !b[home + 1] && !b[home + 2] && !this.attacked(home + 1, them) && !this.attacked(home + 2, them)) list.push(mk(home, home + 2, 0, CASTLE));
      if (c & 2 && !b[home - 1] && !b[home - 2] && !b[home - 3] && !this.attacked(home - 1, them) && !this.attacked(home - 2, them)) list.push(mk(home, home - 2, 0, CASTLE));
    }

    // Plays a move from pseudo(). Returns false, with the position unchanged, when it would leave the king in check.
    make(m) {
      const b = this.b, f = from(m), t = to(m), fl = flags(m), us = this.turn, p = b[f], c = us * 8;
      const capSq = fl & EP ? t + (us ? 16 : -16) : t, cap = b[capSq], put = promo(m) ? promo(m) + c : p;
      const u = this.undo;
      u.push(m, cap, this.castle, this.ep, this.half, this.h1, this.h2);
      let h1 = this.h1 ^ Z1[p << 7 | f] ^ Z1[put << 7 | t] ^ ZC1[this.castle] ^ ZT1, h2 = this.h2 ^ Z2[p << 7 | f] ^ Z2[put << 7 | t] ^ ZC2[this.castle] ^ ZT2;
      if (cap) { b[capSq] = 0; h1 ^= Z1[cap << 7 | capSq]; h2 ^= Z2[cap << 7 | capSq]; }
      b[f] = 0; b[t] = put;
      if (p === K + c) this.kings[us] = t;
      if (fl & CASTLE) {
        const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1, r = R + c;
        b[rf] = 0; b[rt] = r;
        h1 ^= Z1[r << 7 | rf] ^ Z1[r << 7 | rt]; h2 ^= Z2[r << 7 | rf] ^ Z2[r << 7 | rt];
      }
      this.castle &= RIGHTS[f] & RIGHTS[t];
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      this.ep = fl & DOUBLE ? (f + t) >> 1 : -1;
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      this.h1 = h1 ^ ZC1[this.castle]; this.h2 = h2 ^ ZC2[this.castle];
      this.half = cap || p === P + c ? 0 : this.half + 1;
      if (us) this.full++;
      this.turn = us ^ 1;
      if (this.attacked(this.kings[us], us ^ 1)) { this.unmake(); return false; }
      return true;
    }
    unmake() {
      const u = this.undo, b = this.b;
      this.h2 = u.pop(); this.h1 = u.pop(); this.half = u.pop(); this.ep = u.pop(); this.castle = u.pop();
      const cap = u.pop(), m = u.pop(), f = from(m), t = to(m), fl = flags(m), us = this.turn ^ 1, c = us * 8;
      const p = promo(m) ? P + c : b[t];
      b[t] = 0; b[f] = p;
      if (cap) b[fl & EP ? t + (us ? 16 : -16) : t] = cap;
      if (p === K + c) this.kings[us] = f;
      if (fl & CASTLE) { const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1; b[rt] = 0; b[rf] = R + c; }
      if (us) this.full--;
      this.turn = us;
      return m;
    }
    // passing the move, for the computer's search only (never when in check)
    makeNull() {
      this.undo.push(0, 0, this.castle, this.ep, this.half, this.h1, this.h2);
      if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
      this.ep = -1; this.half++; this.turn ^= 1; this.h1 ^= ZT1; this.h2 ^= ZT2;
    }
    unmakeNull() {
      const u = this.undo;
      this.h2 = u.pop(); this.h1 = u.pop(); this.half = u.pop(); this.ep = u.pop(); this.castle = u.pop(); u.length -= 2;
      this.turn ^= 1;
    }

    legal() { return this.pseudo(false).filter(m => this.make(m) && (this.unmake(), true)); }

    // Can `side` still checkmate by some series of legal moves, however unlikely? (used for the dead position draw, and
    // for a flag falling: you can't win on time with nothing to mate with.)
    canMate(side) {
      let own = 0, knights = 0, light = 0, dark = 0, pawnsOrKnights = 0, blockers = 0;
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = this.b[sq]; if (!p) continue;
        const t = p > 8 ? p - 8 : p, s = p > 8 ? 1 : 0;
        if (t === B) { if (((sq >> 4) + sq) & 1) light++; else dark++; }
        if (t === P || t === N) pawnsOrKnights++;
        if (s === side) {
          if (t === P || t === R || t === Q) return true;
          if (t !== K) own++;
          if (t === N) knights++;
        } else if (t !== K && t !== Q) blockers++;
      }
      if (!own) return false;
      // one knight mates only with an enemy piece in its own king's way
      if (knights) return own > 1 || blockers > 0;
      // bishops only: they need the other colour of square covered or blocked by something
      return (light > 0 && dark > 0) || pawnsOrKnights > 0;
    }

    perft(depth) {
      const list = this.pseudo(false);
      let n = 0;
      for (const m of list) if (this.make(m)) { n += depth > 1 ? this.perft(depth - 1) : 1; this.unmake(); }
      return n;
    }
  }

  // Standard algebraic notation for a legal move, played from `pos`.
  function san(pos, m, legal) {
    const f = from(m), t = to(m), fl = flags(m), p = pos.b[f] & 7;
    let s;
    if (fl & CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else if (p === P) s = (fl & CAPTURE ? name(f)[0] + 'x' : '') + name(t) + (promo(m) ? '=' + LETTERS[promo(m)] : '');
    else {
      const twins = (legal || pos.legal()).filter(o => o !== m && to(o) === t && (pos.b[from(o)] & 7) === p);
      let which = '';
      if (twins.length) {
        if (!twins.some(o => (from(o) & 7) === (f & 7))) which = name(f)[0];
        else if (!twins.some(o => (from(o) >> 4) === (f >> 4))) which = name(f)[1];
        else which = name(f);
      }
      s = LETTERS[p] + which + (fl & CAPTURE ? 'x' : '') + name(t);
    }
    pos.make(m);
    if (pos.inCheck()) s += pos.legal().length ? '+' : '#';
    pos.unmake();
    return s;
  }

  const REASON = {
    checkmate: 'Checkmate', stalemate: 'Stalemate', material: 'Not enough pieces left to checkmate',
    repetition: 'The same position came up three times', fifty: 'Fifty moves without a capture or a pawn move',
  };

  // One game with its history. Results are automatic: checkmate, stalemate, a dead position, the third time a position
  // comes up, and fifty moves by each side without a capture or a pawn move (checkmate on that move still wins).
  class Game {
    constructor(fen) {
      this.pos = new Position(fen);
      this.startFen = this.pos.fen();
      this.list = [];              // [{uci, san, from, to, promo, piece, captured, color, check, fen}]
      this.keys = [this.pos.key()];
      this.refresh();
    }
    refresh() { this.legalMoves = this.pos.legal(); this.cache = null; }
    get turn() { return this.pos.turn ? 'b' : 'w'; }
    get history() { return this.list; }
    fen() { return this.pos.fen(); }
    inCheck() { return this.pos.inCheck(); }
    // {type:'n', color:'w'} or null
    get(sq) { const p = this.pos.b[square(sq)]; return p ? { type: LETTERS[p & 7].toLowerCase(), color: p > 8 ? 'b' : 'w' } : null; }
    pieces() {
      const out = [];
      for (let sq = 0; sq < 120; sq++) if (!(sq & 0x88) && this.pos.b[sq]) out.push(Object.assign({ square: name(sq) }, this.get(name(sq))));
      return out;
    }
    kingSquare(color) { return name(this.pos.kings[color === 'b' ? 1 : 0]); }
    // legal moves as {from, to, promo, uci}, for one square or all of them
    moves(sq) {
      const only = sq ? square(sq) : -1;
      return (this.status().over ? [] : this.legalMoves).filter(m => !sq || from(m) === only)
        .map(m => ({ from: name(from(m)), to: name(to(m)), promo: promo(m) ? LETTERS[promo(m)].toLowerCase() : '', uci: uci(m), capture: !!(flags(m) & CAPTURE) }));
    }
    // Accepts 'e2e4', 'e7e8q', or notation like 'Nf3', 'exd5', 'O-O', 'e8=Q'. Returns the internal move, or 0.
    find(text) {
      const s = String(text ?? '').trim();
      const byUci = this.legalMoves.find(m => uci(m) === s.toLowerCase());
      if (byUci) return byUci;
      const norm = x => x.replace(/[+#!?=x\s-]/g, '').replace(/0/g, 'O');
      const want = norm(s);
      if (!want) return 0;
      const all = this.legalMoves.map(m => [m, norm(san(this.pos, m, this.legalMoves))]);
      const hit = all.find(x => x[1] === want) || (all.filter(x => x[1].toLowerCase() === want.toLowerCase()).length === 1 && all.find(x => x[1].toLowerCase() === want.toLowerCase()));
      return hit ? hit[0] : 0;
    }
    // Plays a move. Returns its record, or null when it is not legal or the game is over.
    move(text) {
      if (this.status().over) return null;
      const m = this.find(text);
      if (!m) return null;
      const color = this.turn, piece = LETTERS[this.pos.b[from(m)] & 7].toLowerCase();
      const cap = flags(m) & EP ? P : this.pos.b[to(m)] & 7;
      const rec = { uci: uci(m), san: san(this.pos, m, this.legalMoves), from: name(from(m)), to: name(to(m)), promo: promo(m) ? LETTERS[promo(m)].toLowerCase() : '',
        piece, captured: cap ? LETTERS[cap].toLowerCase() : '', color, castle: !!(flags(m) & CASTLE), ep: !!(flags(m) & EP) };
      this.pos.make(m);
      this.keys.push(this.pos.key());
      this.refresh();
      rec.check = this.pos.inCheck(); rec.fen = this.pos.fen();
      this.list.push(rec);
      return rec;
    }
    undo() {
      if (!this.list.length) return null;
      this.pos.unmake(); this.keys.pop(); this.refresh();
      return this.list.pop();
    }
    repeats() { const k = this.keys[this.keys.length - 1]; return this.keys.filter(x => x === k).length; }
    // {over, winner: 'w'|'b'|'draw'|null, code, reason}
    status() {
      if (this.cache) return this.cache;
      const end = (code, winner) => ({ over: true, winner, code, reason: REASON[code] });
      let r = { over: false, winner: null, code: '', reason: '' };
      if (!this.legalMoves.length) r = this.pos.inCheck() ? end('checkmate', this.pos.turn ? 'w' : 'b') : end('stalemate', 'draw');
      else if (!this.pos.canMate(0) && !this.pos.canMate(1)) r = end('material', 'draw');
      else if (this.repeats() >= 3) r = end('repetition', 'draw');
      else if (this.pos.half >= 100) r = end('fifty', 'draw');
      return this.cache = r;
    }
    canMate(color) { return this.pos.canMate(color === 'b' ? 1 : 0); }
    // tags: {Event, White, Black, Result, ...}; Result defaults to what the board says
    pgn(tags) {
      const st = this.status(), res = st.over ? st.winner === 'w' ? '1-0' : st.winner === 'b' ? '0-1' : '1/2-1/2' : '*';
      const T = Object.assign({ Event: 'Regular chess', Site: '?', Date: '????.??.??', Round: '-', White: '?', Black: '?', Result: res }, tags || {});
      if (this.startFen !== START) { T.SetUp = '1'; T.FEN = this.startFen; }
      const head = Object.keys(T).map(k => `[${k} "${String(T[k]).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`).join('\n');
      const first = new Position(this.startFen), words = [];
      let n = first.full, black = first.turn === 1;
      this.list.forEach((m, i) => {
        if (!black) words.push(n + '.'); else if (i === 0) words.push(n + '...');
        words.push(m.san);
        if (black) n++;
        black = !black;
      });
      words.push(T.Result);
      let line = '', body = '';
      for (const w of words) { if (line && line.length + w.length + 1 > 79) { body += line + '\n'; line = w; } else line += (line ? ' ' : '') + w; }
      return head + '\n\n' + body + line + '\n';
    }
  }

  return { START, Position, Game, san, uci, square, name, from, to, promo, flags,
    P, N, B, R, Q, K, CAPTURE, EP, CASTLE, DOUBLE, LETTERS, REASON,
    create: fen => new Game(fen), perft: (fen, d) => new Position(fen).perft(d) };
});
