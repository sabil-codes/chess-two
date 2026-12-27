// Ribbons: a grid of letters in which words of one theme lie like ribbons, bending at will. Every letter belongs to exactly one
// word. The grid is made from one path through all the cells (it never crosses itself), cut into the words, so that it always
// fits; it is only used when each word can be traced in one place alone.
// ribbons.txt: theme | a hint about it | its words
'use strict';
module.exports = ({ lines, once, known, any, shuffle, fresh }) => {
  const themes = once(() => lines('ribbons.txt').map(l => { const [name, clue, w] = l.split('|'); return { name, clue, words: w.split(' ') }; }));
  const SIZE = { easy: [5, 6], normal: [6, 7], hard: [6, 8] }, COUNT = { easy: [4, 6], normal: [6, 8], hard: [7, 9] };
  const next = (a, b, W) => a !== b && Math.abs(a % W - b % W) <= 1 && Math.abs(Math.floor(a / W) - Math.floor(b / W)) <= 1;
  // one path through every cell: start with a snake, then keep biting its ends (joining an end to a neighbour, and cutting the loop that makes)
  function thread(W, H, r){
    let p = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.push(y * W + (y % 2 ? W - 1 - x : x));
    const edge = (a, b) => a < b ? a * 1000 + b : b * 1000 + a, E = new Set(); for (let i = 1; i < p.length; i++) E.add(edge(p[i - 1], p[i]));
    const crossed = (a, b) => { const ax = a % W, ay = Math.floor(a / W), bx = b % W, by = Math.floor(b / W); return ax !== bx && ay !== by && E.has(edge(ay * W + bx, by * W + ax)); };
    for (let k = 0; k < W * H * 12; k++){
      if (r() < 0.5) p.reverse();
      const end = p[p.length - 1], x = end % W, y = Math.floor(end / W), nb = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < W && Y < H){ const c = Y * W + X; if (c !== p[p.length - 2] && !crossed(end, c)) nb.push(c); } }
      if (!nb.length) continue; const c = any(nb, r), i = p.indexOf(c);
      E.delete(edge(p[i], p[i + 1])); E.add(edge(end, c)); p = p.slice(0, i + 1).concat(p.slice(i + 1).reverse());
    }
    return p;
  }
  // words of the theme whose letters come to exactly `cells`
  function pick(words, cells, lo, hi, r){
    for (let k = 0; k < 60; k++){
      const l = shuffle(words, r), out = []; let left = cells, tiny = 0;
      for (const w of l){ if (out.length >= hi - 1 || w.length > left || (w.length < 4 && tiny++)) continue; if (left - w.length !== 0 && left - w.length < 3) continue; out.push(w); left -= w.length; if (!left) break; const last = l.find(x => x.length === left && !out.includes(x) && (x.length > 3 || !tiny)); if (last && out.length + 1 >= lo){ out.push(last); left = 0; break; } }
      if (!left && out.length >= lo && out.length <= hi) return out;
    }
    return null;
  }
  // the different sets of cells on which a word can be traced; stops at two
  function places(grid, W, w){
    const found = new Set(), H = grid.length / W;
    const go = (at, i, used) => { if (found.size > 1) return; if (i === w.length){ found.add(used.slice().sort((a, b) => a - b).join()); return; } const x = at % W, y = Math.floor(at / W);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const X = x + dx, Y = y + dy, c = Y * W + X; if ((dx || dy) && X >= 0 && Y >= 0 && X < W && Y < H && grid[c] === w[i] && !used.includes(c)) go(c, i + 1, used.concat(c)); } };
    for (let c = 0; c < grid.length; c++) if (grid[c] === w[0]) go(c, 1, [c]);
    return found.size;
  }
  function make(r, level, past, day, only){
    const [W, H] = SIZE[level], [lo, hi] = COUNT[level];
    for (let k = 0; k < 60; k++){
      const t = only || fresh(themes(), r, past, x => x.name), words = pick(t.words, W * H, lo, hi, r); if (!words) continue;
      let p = null; const short = words.slice().sort((a, b) => a.length - b.length); // the short ones are the likeliest to turn up twice
      for (let j = 0; j < 36; j++){
        if (j % 6 === 0) p = thread(W, H, r);
        const order = shuffle(words, r), grid = Array(W * H), cells = []; let at = 0;
        for (const w of order){ let c = p.slice(at, at + w.length); at += w.length; if (r() < 0.5) c = c.reverse(); c.forEach((x, i) => { grid[x] = w[i]; }); cells.push(c); }
        if (short.every(w => places(grid, W, w) === 1)) return { W, H, grid: grid.join(''), t: t.name, clue: t.clue, words: order, cells };
      }
    }
    return make(r, 'easy', []);
  }
  // the themes take turns as the puzzle of the day
  function daily(day, tools){
    const n = themes().length, round = Math.floor(day / n), order = shuffle(themes(), tools.rng('word-ribbons:' + round));
    return make(tools.rng('word-day:ribbons:' + day), 'normal', [], true, order[((day % n) + n) % n]);
  }
  return {
    memory: 48, themes, thread, places, make, daily, next, keys: q => [q.t], start: () => ({ done: [], hints: 0, tip: null, other: [] }), begun: m => m.done.length > 0,
    stars: (q, m) => (m.hints === 0 ? 3 : m.hints <= 2 ? 2 : 1),
    move(q, m, a){
      if (a.do === 'trace'){
        const c = a.cells; if (!Array.isArray(c) || c.length < 1 || c.length > 14 || new Set(c).size !== c.length || !c.every(x => Number.isInteger(x) && x >= 0 && x < q.grid.length) || c.some((x, i) => i && !next(c[i - 1], x, q.W))) return null;
        const w = c.map(x => q.grid[x]).join(''), i = q.words.findIndex((x, k) => !m.done.includes(k) && (x === w || x === [...w].reverse().join('')) && c.length === x.length && c.every(y => q.cells[k].includes(y)));
        if (i >= 0){ m.done.push(i); if (m.tip && m.tip.i === i) m.tip = null; return Object.assign({ word: q.words[i], i }, m.done.length === q.words.length ? { over: 'won' } : {}); }
        if (w.length < 3) return { bad: 'short' };
        if (w.length > 3 && known(w)){ if (!m.other.includes(w) && m.other.length < 60) m.other.push(w); return { bad: 'other', word: w }; }
        return { bad: 'word' };
      }
      // a hint shows where a word begins, the next one its whole ribbon
      if (a.do === 'hint'){
        if (m.tip && m.tip.all) return { bad: 'nomore' };
        if (m.tip) m.tip.all = true; else { const left = q.words.map((w, i) => i).filter(i => !m.done.includes(i)); m.tip = { i: left.reduce((x, y) => q.words[y].length > q.words[x].length ? y : x) }; }
        m.hints++; return { tip: true };
      }
      if (a.do === 'show'){ m.shown = q.words.map((w, i) => i).filter(i => !m.done.includes(i)); return { over: 'shown' }; }
      return null;
    },
    view(q, m, over){
      const at = i => ({ w: q.words[i], c: q.cells[i] });
      return { W: q.W, H: q.H, grid: q.grid, theme: q.t, clue: q.clue, count: q.words.length, sizes: q.words.map((w, i) => m.done.includes(i) ? 0 : w.length).filter(Boolean).sort((a, b) => a - b), done: m.done.map(at),
        tip: m.tip ? (m.tip.all ? q.cells[m.tip.i] : [q.cells[m.tip.i][0]]) : null, tipLen: m.tip ? q.words[m.tip.i].length : 0, rest: over === 'shown' ? (m.shown || []).map(at) : null };
    },
  };
};
