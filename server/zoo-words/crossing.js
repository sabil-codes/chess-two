// Crossing Paths: a small crossword, built fresh each time from the clues in crossing.txt (all written for this game). Words cross
// at shared letters, never lie side by side by accident, and every word hangs together with the others.
'use strict';
module.exports = ({ lines, once, any, shuffle }) => {
  const bank = once(() => lines('crossing.txt').map(l => { const m = /^(\d) ([a-z]+)\|(.+)$/.exec(l); return { l: +m[1], w: m[2], c: m[3] }; }));
  const SIZE = { easy: { n: 8, min: 7, box: 7, long: 6 }, normal: { n: 12, min: 10, box: 9, long: 7 }, hard: { n: 15, min: 11, box: 10, long: 8 } };
  const pool = level => bank().filter(b => b.w.length <= SIZE[level].long && (level === 'easy' ? b.l === 1 : level === 'hard' ? b.l === 2 : true));
  // one try: words on an endless sheet, the first across the middle, each next one where it crosses most and spreads least
  function lay(r, level, words){
    const { n, box, min } = SIZE[level], G = new Map(), k = (x, y) => x * 100 + y, out = []; let X0 = 50, X1 = 50, Y0 = 50, Y1 = 50;
    const fits = (w, x, y, dx, dy) => {
      const ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1), a = Math.min(X0, x), b = Math.max(X1, ex), c = Math.min(Y0, y), d = Math.max(Y1, ey); if (b - a >= box || d - c >= box) return 0;
      if (G.has(k(x - dx, y - dy)) || G.has(k(ex + dx, ey + dy))) return 0; let cross = 0;
      for (let i = 0; i < w.length; i++){ const u = x + dx * i, v = y + dy * i, at = G.get(k(u, v)); if (at){ if (at.c !== w[i] || at.d === (dx ? 'a' : 'd') || at.d === 'b') return 0; cross++; } else if (G.has(k(u + dy, v + dx)) || G.has(k(u - dy, v - dx))) return 0; }
      return cross ? cross * 10 - ((b - a) + (d - c)) * 0.5 + r() : 0;
    };
    const put = (e, x, y, dx, dy) => { for (let i = 0; i < e.w.length; i++){ const q = k(x + dx * i, y + dy * i), at = G.get(q); G.set(q, { c: e.w[i], d: at ? 'b' : dx ? 'a' : 'd' }); } X0 = Math.min(X0, x); Y0 = Math.min(Y0, y); X1 = Math.max(X1, x + dx * (e.w.length - 1)); Y1 = Math.max(Y1, y + dy * (e.w.length - 1)); out.push({ e, x, y, d: dx ? 'a' : 'd' }); };
    X0 = X1 = Y0 = Y1 = 50; put(words[0], 50, 50, 1, 0);
    // at every step the word that crosses most and spreads least, out of all that are left
    let left = words.slice(1);
    while (out.length < n){
      let best = 0, at = null, who = null; const cells = [...G];
      for (const e of left) for (const [q, c] of cells){ if (c.d === 'b') continue; const x = Math.floor(q / 100), y = q % 100, dx = c.d === 'd' ? 1 : 0, dy = 1 - dx; for (let i = e.w.indexOf(c.c); i >= 0; i = e.w.indexOf(c.c, i + 1)){ const s = fits(e.w, x - dx * i, y - dy * i, dx, dy); if (s && s + e.w.length * 0.15 > best){ best = s + e.w.length * 0.15; at = [x - dx * i, y - dy * i, dx, dy]; who = e; } } }
      if (!who) break; put(who, ...at); left = left.filter(e => e !== who);
    }
    if (out.length < min) return null;
    const cross = [...G.values()].filter(c => c.d === 'b').length;
    return { out, X0, Y0, W: X1 - X0 + 1, H: Y1 - Y0 + 1, cross, score: out.length * 4 + cross * 4 - (X1 - X0 + 1) * (Y1 - Y0 + 1) * 0.35, G };
  }
  function make(r, level, past){
    const old = new Set(past), all = pool(level), left = all.filter(b => !old.has(b.w)), from = left.length > 80 ? left : all; let best = null;
    for (let i = 0; i < 8 || (!best && i < 24); i++){
      const some = shuffle(from, r).slice(0, 60), first = some.reduce((a, b) => b.w.length > a.w.length && b.w.length <= SIZE[level].long ? b : a), t = lay(r, level, [first, ...some.filter(b => b !== first).sort((a, b) => b.w.length - a.w.length + (r() - 0.5) * 3)]);
      if (t && (!best || t.score > best.score)) best = t;
    }
    if (!best) return make(r, level === 'hard' ? 'normal' : 'easy', []);
    const { X0, Y0, W, H } = best, cell = (x, y) => (y - Y0) * W + (x - X0), grid = Array(W * H).fill('.');
    const words = best.out.map(o => { const c = [...o.e.w].map((ch, i) => { const q = o.d === 'a' ? cell(o.x + i, o.y) : cell(o.x, o.y + i); grid[q] = ch; return q; }); return { w: o.e.w, c: o.e.c, d: o.d, at: c }; });
    // numbered as crosswords are: along the rows from the top
    const starts = [...new Set(words.map(o => o.at[0]))].sort((a, b) => a - b); for (const o of words) o.n = starts.indexOf(o.at[0]) + 1;
    words.sort((a, b) => a.d === b.d ? a.n - b.n : a.d === 'a' ? -1 : 1);
    return { W, H, grid: grid.join(''), words };
  }
  const clean = (q, t) => typeof t === 'string' && t.length === q.grid.length && /^[a-z .]*$/.test(t) ? [...t].map((c, i) => q.grid[i] === '.' ? '.' : c === '.' ? ' ' : c).join('') : null;
  const blank = q => q.grid.replace(/[a-z]/g, ' ');
  const right = (q, t) => q.words.map((o, i) => i).filter(i => q.words[i].at.every((c, k) => t[c] === q.words[i].w[k]));
  return {
    memory: 220, bank, pool, make, keys: q => q.words.map(o => o.w), start: () => ({ text: '', hints: 0, given: [] }), begun: m => !!m.text.trim().replace(/\./g, ''),
    stars: (q, m) => (m.hints === 0 ? 3 : m.hints <= 3 ? 2 : 1),
    move(q, m, a){
      const done = () => { const ok = right(q, m.text); return Object.assign({ right: ok }, m.text === q.grid ? { over: 'won' } : { full: !m.text.includes(' ') }); };
      if (a.do === 'fill'){ const t = clean(q, a.text); if (t === null) return null; m.text = t; for (const c of m.given) m.text = m.text.slice(0, c) + q.grid[c] + m.text.slice(c + 1); return done(); }
      // a hint writes one letter in: the one asked for, or the first that is missing or wrong
      if (a.do === 'hint'){ if (!m.text) m.text = blank(q); let c = Number.isInteger(a.cell) && q.grid[a.cell] && q.grid[a.cell] !== '.' && m.text[a.cell] !== q.grid[a.cell] ? a.cell : -1; if (c < 0) c = [...q.grid].findIndex((x, i) => x !== '.' && m.text[i] !== x); if (c < 0) return { bad: 'nomore' }; m.text = m.text.slice(0, c) + q.grid[c] + m.text.slice(c + 1); if (!m.given.includes(c)) m.given.push(c); m.hints++; return Object.assign(done(), { cell: c }); }
      if (a.do === 'check'){ if (!m.text) return { wrong: [] }; const wrong = [...m.text].map((c, i) => i).filter(i => m.text[i] !== ' ' && m.text[i] !== q.grid[i]); if (wrong.length) m.hints++; return { wrong }; }
      if (a.do === 'show'){ m.mine = m.text; m.text = q.grid; return { over: 'shown' }; }
      return null;
    },
    view: (q, m, over) => ({ W: q.W, H: q.H, shape: q.grid.replace(/[a-z]/g, '#'), text: m.text || blank(q), given: m.given, clues: q.words.map(o => ({ n: o.n, d: o.d, c: o.c, at: o.at })), right: right(q, m.text || blank(q)) }),
  };
};
