// Four Baskets: sixteen words, four baskets of four that belong together. groups.txt holds the kinds of basket, one to a line:
//   level (1 easy to 4 wordplay) | subject | name | words it may put on a board | other words of the bank that fit it as well
// A board is only used when its sixteen words can be shared out in exactly ONE way, whichever groups of the whole bank are used.
'use strict';
module.exports = ({ lines, once, any, shuffle }) => {
  const bank = once(() => {
    const cats = lines('groups.txt').map((l, i) => { const [lev, top, name, w, also] = l.split('|'); const words = w.split(' '); return { i, lev: +lev, top, name, words, all: new Set(words.concat(also ? also.split(' ') : [])), key: name.slice(0, 18) + words[0] }; });
    const by = new Map(); for (const c of cats) for (const w of c.all){ if (!by.has(w)) by.set(w, []); by.get(w).push(c); }
    return { cats, by, lev: [0, 1, 2, 3, 4].map(n => cats.filter(c => c.lev === n)) };
  });
  // in how many ways can the words be put into groups of four, each from one line of the bank? Stops at `most`
  function ways(words, most = 2){
    const { by } = bank(), here = new Set(words), fit = new Map();
    for (const w of words) for (const c of by.get(w) || []) if (!fit.has(c)){ const m = words.filter(x => c.all.has(x)); if (m.length >= 4) fit.set(c, m); }
    const found = new Set();
    (function go(left, sets){
      if (found.size >= most) return;
      if (!left.length){ found.add(sets.slice().sort().join('|')); return; }
      const w = left[0], tried = new Set();
      for (const [, m] of fit){
        if (!m.includes(w)) continue; const o = m.filter(x => x !== w && left.includes(x));
        for (let a = 0; a < o.length; a++) for (let b = a + 1; b < o.length; b++) for (let c = b + 1; c < o.length; c++){
          const four = [w, o[a], o[b], o[c]], k = four.slice().sort().join(' '); if (tried.has(k)) continue; tried.add(k);
          go(left.filter(x => !four.includes(x)), sets.concat(k)); if (found.size >= most) return;
        }
      }
    })([...here], []);
    return found.size;
  }
  // how misleading a board is: words that would also fit another basket, and three that look like a group and are not
  function tricks(groups){
    const words = groups.flatMap(g => g.w); let n = 0;
    for (const g of groups) for (const w of g.w) if (groups.some(o => o !== g && o.c.all.has(w))) n++;
    const near = new Map(); for (const w of words) for (const c of bank().by.get(w) || []) if (!groups.some(g => g.c === c)) near.set(c, (near.get(c) || 0) + 1);
    let three = 0; for (const v of near.values()) if (v === 3) three++;
    return n + Math.min(2, three);
  }
  const PLAN = { easy: [[1, 2, 2, 2]], normal: [[1, 2, 3, 4], [2, 2, 3, 4], [1, 2, 3, 3], [2, 2, 3, 3]], hard: [[2, 3, 4, 4], [3, 3, 4, 4], [2, 3, 3, 4]] };
  const WANT = { easy: [0, 2], normal: [1, 5], hard: [3, 9] };
  // four groups for the plan, avoiding what came up lately and two of one subject. b shares a word with the first, so that they get in each other's way
  function draw(r, plan, past){
    const { lev, by } = bank(), out = [], subject = c => c.top;
    const ok = c => !out.some(o => o === c || subject(o) === subject(c)), old = new Set();
    for (const n of [1, 2, 3, 4]){ const all = lev[n], keep = past.filter(k => all.some(c => c.key === k)); for (const k of keep.slice(-Math.floor(all.length * 0.6))) old.add(k); }
    for (const n of shuffle(plan, r)){
      let from = lev[n].filter(c => ok(c) && !old.has(c.key)); if (!from.length) from = lev[n].filter(ok);
      if (out.length && r() < 0.75){ const mates = new Set(out.flatMap(o => [...o.all]).flatMap(w => by.get(w) || [])), close = from.filter(c => mates.has(c)); if (close.length) from = close; }
      out.push(any(from, r));
    }
    return out;
  }
  function make(r, level, past){
    const [lo, hi] = WANT[level]; let best = null, score = -1;
    for (let k = 0; k < 400; k++){
      const cats = draw(r, any(PLAN[level], r), past), used = new Set(), groups = [];
      for (const c of cats){
        // words that would fit another basket as well come first more often on the harder boards
        const free = shuffle(c.words.filter(w => !used.has(w)), r), sly = w => cats.some(o => o !== c && o.all.has(w));
        const w = (level === 'easy' ? free.filter(x => !sly(x)).concat(free.filter(sly)) : r() < 0.7 ? free.filter(sly).slice(0, 2).concat(free.filter(x => !sly(x)), free.filter(sly).slice(2)) : free).slice(0, 4);
        if (w.length < 4) break; w.forEach(x => used.add(x)); groups.push({ c, w });
      }
      if (groups.length < 4 || ways(groups.flatMap(g => g.w)) !== 1) continue;
      const t = tricks(groups), s = t >= lo && t <= hi ? 100 : t < lo ? t : 50 - t;
      if (s > score){ score = s; best = groups; } if (s === 100) break;
    }
    if (!best) return make(r, 'easy', []);
    best.sort((a, b) => a.c.lev - b.c.lev);
    return { groups: best.map(g => ({ n: g.c.name, w: g.w, l: g.c.lev, k: g.c.key })), order: shuffle(best.flatMap(g => g.w), r) };
  }
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  return {
    memory: 330, bank, ways, tricks, make, keys: q => q.groups.map(g => g.k),
    start: () => ({ done: [], tried: [], hints: 0, tip: null }),
    begun: m => m.done.length + m.tried.length > 0,
    stars: (q, m) => (m.tried.length === 0 ? 3 : m.tried.length <= 2 ? 2 : 1) - Math.floor(m.hints / 2),
    move(q, m, a){
      const open = q.groups.map((g, i) => i).filter(i => !m.done.includes(i));
      if (a.do === 'guess'){
        const w = a.words; if (!Array.isArray(w) || w.length !== 4 || new Set(w).size !== 4 || !w.every(x => typeof x === 'string' && open.some(i => q.groups[i].w.includes(x)))) return null;
        const hit = open.find(i => same(q.groups[i].w, w));
        if (hit !== undefined){ m.done.push(hit); m.tip = null; if (open.length === 2) m.done.push(open.find(i => i !== hit)); return Object.assign({ right: hit }, m.done.length === 4 ? { over: 'won' } : {}); }
        const near = open.some(i => q.groups[i].w.filter(x => w.includes(x)).length === 3), k = w.slice().sort().join(' ');
        if (m.tried.includes(k)) return { bad: 'again', near };
        m.tried.push(k); return { miss: true, near };
      }
      // the first hint says what one basket is for; the next puts two of its words side by side
      if (a.do === 'hint'){
        if (m.tip && m.tip.two) return { bad: 'nomore' };
        if (!m.tip) m.tip = { g: open[0] }; else m.tip.two = q.groups[m.tip.g].w.slice(0, 2);
        m.hints++; return { tip: true };
      }
      if (a.do === 'show'){ m.done.push(...open); return { over: 'shown' }; }
      return null;
    },
    view(q, m){
      const done = m.done.map(i => ({ n: q.groups[i].n, w: q.groups[i].w, l: q.groups[i].l, i })), gone = new Set(done.flatMap(d => d.w));
      return { words: q.order.filter(w => !gone.has(w)), done, misses: m.tried.length, tip: m.tip ? { n: q.groups[m.tip.g].n, two: m.tip.two || null } : null };
    },
  };
};
