// The board for regular chess (site/chess.html): 64 squares and standing pieces, drawn as SVG by this file (original
// drawings, so nothing to credit). It shows a position and reports the move a player asks for; the rules live in
// engine/chess.js and the page (site/chess-page.js) decides what happens next.
//
//   const board = new RegularChessBoard(element, { onMove(uci), onPremove(uci | null) });
//   board.show({ game, flip, last: [from, to], check: square, turnOf: 'w' | 'b' | 'both' | null, premove: 'w' | 'b' | null, hints })
//
// Moves by mouse or touch (drag, or tap a piece then a square) and by keyboard (arrows move, Enter picks and drops,
// Escape lets go). Every square is a labelled button for screen readers.
;(function (root) {
  'use strict';
  const FILES = 'abcdefgh', NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  // ---- pieces: a 64 x 64 drawing each. f fill, s outline, d detail line ----
  const BASE = '<path d="M13 57c0-5 3-7 7-8h24c4 1 7 3 7 8z"/>';
  const DRAW = {
    p: (f, s, d) => `<path d="M24 49c5-6 6-12 6-17h4c0 5 1 11 6 17z"/><path d="M23 33c0-2 2-3 4-3h10c2 0 4 1 4 3s-2 3-4 3H27c-2 0-4-1-4-3z"/><circle cx="32" cy="21" r="9.5"/>${BASE}`,
    r: (f, s, d) => `<path d="M21 49l3-24h16l3 24z"/><path d="M16 10h7v5h5v-5h8v5h5v-5h7v12l-5 5H21l-5-5z"/>${BASE}<path d="M21 27h22M22 43h20" fill="none" stroke="${d}"/>`,
    n: (f, s, d) => `<path d="M19 49c0-10 8-14 11-21-4 3-8 4-11 7-3 2-7 1-9-3-1-2 0-4 2-6l10-12c1-5 4-8 6-10l3 6c12 1 19 10 19 22 0 7-2 12-3 17z"/>${BASE}<path d="M35 14c7 3 10 10 10 18 0 6-1 10-2 14" fill="none" stroke="${d}"/><circle cx="26" cy="20" r="1.9" fill="${d}" stroke="none"/><path d="M14 30l3-2" fill="none" stroke="${d}"/>`,
    b: (f, s, d) => `<path d="M24 49c5-4 6-8 6-11h4c0 3 1 7 6 11z"/><path d="M32 12c8 6 12 12 12 18 0 5-5 8-12 8s-12-3-12-8c0-6 4-12 12-18z"/><circle cx="32" cy="9" r="3.6"/><path d="M22 40c0-2 2-3 4-3h12c2 0 4 1 4 3s-2 3-4 3H26c-2 0-4-1-4-3z"/>${BASE}<path d="M37 18l-7 10" fill="none" stroke="${d}" stroke-width="2.6"/>`,
    q: (f, s, d) => `<path d="M18 49l-7-29 11 11 2-18 8 16 8-16 2 18 11-11-7 29z"/><circle cx="10.5" cy="17.5" r="3.4"/><circle cx="23.5" cy="10.5" r="3.4"/><circle cx="40.5" cy="10.5" r="3.4"/><circle cx="53.5" cy="17.5" r="3.4"/>${BASE}<path d="M18.5 43c8-2.5 19-2.5 27 0" fill="none" stroke="${d}"/>`,
    k: (f, s, d) => `<path d="M29.5 4h5v4h4.500v4.500h-4.500V20h-5v-7.500H25V8h4.500z"/><path d="M19 49c-5-6-9-10-9-17 0-6 4-9 9-9 6 0 10 3 13 8 3-5 7-8 13-8 5 0 9 3 9 9 0 7-4 11-9 17z"/><path d="M32 18c4 3 5 6 5 8 0 3-2 5-5 9-3-4-5-6-5-9 0-2 1-5 5-8z"/>${BASE}<path d="M19 43c8-2.5 18-2.5 26 0" fill="none" stroke="${d}"/>`,
  };
  const INK = { w: ['#f6f1e3', '#2c261d', '#8b7a55'], b: ['#35302b', '#0b0908', '#d9c48d'] };
  function pieceSvg(type, color, cls) {
    const [f, s, d] = INK[color];
    // black pieces carry a thin light rim, so they stay clear on the dark squares
    const rim = color === 'b' ? `<g fill="none" stroke="#e9dfc4" stroke-opacity=".55" stroke-width="4.6" stroke-linejoin="round">${DRAW[type](f, s, 'none')}</g>` : '';
    return `<svg class="${cls || 'rc-svg'}" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">${rim}<g fill="${f}" stroke="${s}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${DRAW[type](f, s, d)}</g></svg>`;
  }

  // Where a piece could ever go from a square, blockers ignored: what a premove may ask for.
  function reach(type, color, from) {
    const x = FILES.indexOf(from[0]), y = +from[1] - 1, out = [];
    for (let i = 0; i < 64; i++) {
      const X = i % 8, Y = i >> 3, dx = Math.abs(X - x), dy = Math.abs(Y - y), up = (Y - y) * (color === 'w' ? 1 : -1);
      if (!dx && !dy) continue;
      const line = !dx || !dy, diag = dx === dy;
      const ok = type === 'n' ? dx * dy === 2 : type === 'b' ? diag : type === 'r' ? line : type === 'q' ? line || diag
        : type === 'k' ? (dx < 2 && dy < 2) || (dy === 0 && dx === 2 && x === 4 && y === (color === 'w' ? 0 : 7))
          : (up === 1 && dx < 2) || (up === 2 && !dx && y === (color === 'w' ? 1 : 6));
      if (ok) out.push(FILES[X] + (Y + 1));
    }
    return out;
  }

  class Board {
    constructor(el, opts) {
      this.el = el; this.opts = opts || {};
      this.s = { game: null, flip: false, last: null, check: null, turnOf: null, premove: null, hints: true };
      this.sel = null; this.pre = null; this.men = new Map(); this.focusSq = 'e2'; this.drag = null;
      el.classList.add('rc-board');
      el.innerHTML = '<div class="rc-squares" role="grid" aria-label="Chess board"></div><div class="rc-men" aria-hidden="true"></div>';
      this.squares = el.firstChild; this.layer = el.lastChild; this.cells = {};
      for (let r = 0; r < 8; r++) {
        const row = document.createElement('div'); row.setAttribute('role', 'row'); row.className = 'rc-row';
        for (let c = 0; c < 8; c++) {
          const b = document.createElement('div');
          b.setAttribute('role', 'gridcell'); b.tabIndex = -1;
          row.append(b);
        }
        this.squares.append(row);
      }
      el.addEventListener('pointerdown', e => this.down(e));
      el.addEventListener('pointermove', e => this.moveDrag(e));
      el.addEventListener('pointerup', e => this.up(e));
      el.addEventListener('pointercancel', () => this.endDrag());
      el.addEventListener('contextmenu', e => { if (this.pre || this.sel) { e.preventDefault(); this.clear(); } });
      el.addEventListener('keydown', e => this.key(e));
      this.layout();
    }
    // names the 64 cells for the way the board faces
    layout() {
      const flip = this.s.flip, rows = this.squares.children;
      this.cells = {};
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const x = flip ? 7 - c : c, y = flip ? r : 7 - r, sq = FILES[x] + (y + 1), b = rows[r].children[c];
        b.dataset.sq = sq; this.cells[sq] = b;
        b.className = 'rc-sq ' + ((x + y) % 2 ? 'light' : 'dark');
        b.dataset.rank = c === 0 ? String(y + 1) : ''; b.dataset.file = r === 7 ? FILES[x] : '';
      }
      this.facing = flip;
    }
    place(el, sq) {
      const x = FILES.indexOf(sq[0]), y = +sq[1] - 1;
      el.style.transform = `translate(${(this.s.flip ? 7 - x : x) * 100}%, ${(this.s.flip ? y : 7 - y) * 100}%)`;
    }
    show(next) {
      const old = this.s; this.s = Object.assign({}, old, next);
      const turned = this.facing !== !!this.s.flip;
      if (turned) { this.s.flip = !!this.s.flip; this.layout(); }
      if (next.game !== undefined || turned) this.men2(turned);
      if (this.sel && !this.mine(this.sel)) this.sel = null;
      if (this.pre && !this.s.premove) this.pre = null;
      this.paint();
    }
    // moves the drawn pieces to the new position: pieces that stay are left alone, the rest slide to the nearest match
    men2(jump) {
      const want = this.s.game ? this.s.game.pieces() : [], left = new Map(this.men), next = new Map(), open = [];
      for (const p of want) {
        const m = left.get(p.square);
        if (m && m.type === p.type && m.color === p.color) { next.set(p.square, m); left.delete(p.square); if (jump) this.place(m.el, p.square); } else open.push(p);
      }
      const far = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(a.charCodeAt(1) - b.charCodeAt(1));
      for (const p of open) {
        let best = null;
        for (const [sq, m] of left) if (m.type === p.type && m.color === p.color && (!best || far(sq, p.square) < far(best, p.square))) best = sq;
        let m;
        if (best) { m = left.get(best); left.delete(best); }
        else {
          m = { type: p.type, color: p.color, el: document.createElement('div') };
          m.el.className = 'rc-man'; m.el.innerHTML = pieceSvg(p.type, p.color); this.layer.append(m.el);
        }
        this.place(m.el, p.square); next.set(p.square, m);
      }
      for (const m of left.values()) m.el.remove();
      this.men = next;
    }
    mine(sq) {
      const p = this.s.game && this.s.game.get(sq), t = this.s.turnOf;
      if (!p) return false;
      return (t && p.color === this.s.game.turn && (t === 'both' || t === p.color)) || this.s.premove === p.color;
    }
    isPremove() { return !!this.s.premove && this.s.game.turn !== this.s.premove; }
    targets(sq) {
      if (!sq || !this.mine(sq)) return [];
      if (this.isPremove()) { const p = this.s.game.get(sq); return reach(p.type, p.color, sq); }
      return [...new Set(this.s.game.moves(sq).map(m => m.to))];
    }
    paint() {
      const s = this.s, t = new Set(this.targets(this.sel)), last = s.last || [];
      for (const sq in this.cells) {
        const b = this.cells[sq], p = s.game && s.game.get(sq), c = b.classList;
        c.toggle('last', last.includes(sq)); c.toggle('sel', sq === this.sel); c.toggle('check', sq === s.check);
        c.toggle('pre', !!this.pre && (this.pre.slice(0, 2) === sq || this.pre.slice(2, 4) === sq));
        c.toggle('dot', s.hints && t.has(sq) && !p); c.toggle('ring', s.hints && t.has(sq) && !!p);
        c.toggle('can', this.mine(sq));
        b.setAttribute('aria-label', sq + (p ? ', ' + (p.color === 'w' ? 'white ' : 'black ') + NAMES[p.type] : ', empty')
          + (sq === this.sel ? ', picked up' : t.has(sq) ? ', can move here' : '') + (sq === s.check ? ', in check' : ''));
        b.setAttribute('aria-selected', String(sq === this.sel));
        b.tabIndex = sq === this.focusSq ? 0 : -1;
      }
    }
    clear() { this.sel = null; this.closePick(); if (this.pre) { this.pre = null; if (this.opts.onPremove) this.opts.onPremove(null); } this.paint(); }
    // asks for a move from the picked piece; returns true when `to` was somewhere it can go
    ask(from, to) {
      if (!this.targets(from).includes(to)) return false;
      const p = this.s.game.get(from), last = p.type === 'p' && (to[1] === '8' || to[1] === '1');
      this.sel = null;
      if (this.isPremove()) {
        this.pre = from + to + (last ? 'q' : ''); this.paint();
        if (this.opts.onPremove) this.opts.onPremove(this.pre);
      } else if (last) { this.paint(); this.pick(from, to, p.color); }
      else { this.paint(); this.opts.onMove(from + to); }
      return true;
    }
    closePick() { if (this.picker) { this.picker.remove(); this.picker = null; } }
    // choosing what a pawn becomes
    pick(from, to, color) {
      this.closePick();
      const d = this.picker = document.createElement('div'), x = FILES.indexOf(to[0]), col = this.s.flip ? 7 - x : x, top = (to[1] === '8') !== !!this.s.flip;
      d.className = 'rc-pick' + (top ? '' : ' low'); d.style.left = col * 12.5 + '%';
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Promote to');
      const order = ['q', 'n', 'r', 'b']; if (!top) order.reverse(); // the queen is on the promotion square itself, at either end
      d.innerHTML = order.map(t => `<button type="button" data-t="${t}" aria-label="${NAMES[t]}">${pieceSvg(t, color)}</button>`).join('');
      d.addEventListener('pointerdown', e => e.stopPropagation());
      d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.closePick(); this.opts.onMove(from + to + b.dataset.t); });
      d.addEventListener('keydown', e => {
        const all = [...d.children], i = all.indexOf(document.activeElement);
        if (e.key === 'Escape') { this.closePick(); this.focus(from); } else if (/^Arrow/.test(e.key)) all[(i + (/Up|Left/.test(e.key) ? 3 : 1)) % 4].focus(); else return;
        e.preventDefault(); e.stopPropagation();
      });
      this.el.append(d); d.querySelector('[data-t="q"]').focus();
    }
    at(e) {
      const r = this.squares.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * 8), w = Math.floor((e.clientY - r.top) / r.height * 8);
      if (c < 0 || c > 7 || w < 0 || w > 7) return null;
      return FILES[this.s.flip ? 7 - c : c] + (this.s.flip ? w + 1 : 8 - w);
    }
    down(e) {
      if (e.button || !e.isPrimary || !this.s.game) return;
      if (this.picker) { this.closePick(); return; }
      const sq = this.at(e); if (!sq) return;
      this.focusSq = sq;
      if (this.sel && this.sel !== sq && this.ask(this.sel, sq)) return;
      if (this.pre) this.clear();
      if (!this.mine(sq)) { this.sel = null; this.paint(); return; }
      const again = this.sel === sq;
      this.sel = sq; this.paint();
      this.drag = { from: sq, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, again };
      try { this.el.setPointerCapture(e.pointerId); } catch (x) {}
    }
    moveDrag(e) {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      const m = this.men.get(d.from); if (!m) return this.endDrag();
      const r = this.squares.getBoundingClientRect(), u = r.width / 8;
      if (!d.on) { d.on = true; m.el.classList.add('drag'); }
      m.el.style.transform = `translate(${e.clientX - r.left - u / 2}px, ${e.clientY - r.top - u / 2}px)`;
      const over = this.at(e);
      if (over !== d.over) { if (d.over) this.cells[d.over].classList.remove('over'); d.over = over; if (over) this.cells[over].classList.add('over'); }
    }
    endDrag() {
      const d = this.drag; this.drag = null; if (!d) return null;
      if (d.over) this.cells[d.over].classList.remove('over');
      const m = this.men.get(d.from);
      if (d.on && m) { this.place(m.el, d.from); m.el.classList.remove('drag'); }
      return d;
    }
    up(e) {
      const sq = this.at(e), d = this.endDrag(); if (!d) return;
      if (!d.on) { if (d.again) { this.sel = null; this.paint(); } return; } // a second tap lets go
      if (sq && sq !== d.from && this.s.game && !this.ask(d.from, sq)) { this.sel = null; this.paint(); }
    }
    focus(sq) { this.focusSq = sq; for (const k in this.cells) this.cells[k].tabIndex = k === sq ? 0 : -1; this.cells[sq].focus(); }
    key(e) {
      if (this.picker || !this.s.game) return;
      const sq = e.target.dataset && e.target.dataset.sq; if (!sq) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (d) {
        const k = this.s.flip ? -1 : 1, x = FILES.indexOf(sq[0]) + d[0] * k, y = +sq[1] + d[1] * k;
        if (x >= 0 && x < 8 && y > 0 && y < 9) this.focus(FILES[x] + y);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (this.sel === sq) this.sel = null;
        else if (!(this.sel && this.ask(this.sel, sq))) this.sel = this.mine(sq) ? sq : null;
        if (!this.picker) this.paint();
      } else if (e.key === 'Escape') this.clear();
      else return;
      e.preventDefault(); e.stopPropagation();
    }
  }

  root.RegularChessBoard = Board;
  root.RegularChessPieces = { svg: pieceSvg, reach, NAMES };
})(window);
