// Big Wheel: make words from seven letters; every word needs the letter in the hub, and letters may be used again. The wheel is lit
// when enough points are reached, counted over everyday words only; a rarer word is a bonus. After that one may go on for fun.
'use strict';
module.exports = ({ once, dict, isWord, any, shuffle, fresh }) => {
  const mask = w => { let m = 0; for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - 97); return m; };
  const bits = m => { let n = 0; while (m){ m &= m - 1; n++; } return n; };
  // words that seven letters without an S can make, with the letters each one uses
  const all = once(() => { const S = 1 << 18, out = []; for (const [w, k] of dict()) if (w.length >= 4 && w.length <= 11){ const m = mask(w); if (!(m & S) && bits(m) <= 7) out.push([w, k, m]); } return out; });
  const LONG = /(ing|ed|er|ly|ier|iest)$/;
  const full = once(() => { const by = new Map(); for (const [w, k, m] of all()) if (k === 0 && bits(m) === 7){ if (!by.has(m)) by.set(m, []); by.get(m).push(w); } return [...by].filter(([m, l]) => l.some(w => !LONG.test(w)) && !(m & (1 << 23) && m & (1 << 16))); });
  const kept = new Map();
  // every word of one wheel: {everyday: [...], rare: [...]}
  function words(letters, hub){
    const key = hub + letters; let v = kept.get(key); if (v) return v;
    const m = mask(letters), h = 1 << (hub.charCodeAt(0) - 97); v = { everyday: [], rare: [] };
    for (const [w, k, x] of all()) if ((x & h) && !(x & ~m)) (k === 0 ? v.everyday : v.rare).push(w);
    kept.set(key, v); if (kept.size > 60) kept.delete(kept.keys().next().value); return v;
  }
  const uses7 = w => new Set(w).size === 7;
  const points = w => (w.length === 4 ? 1 : w.length) + (uses7(w) ? 7 : 0);
  const PART = { easy: 0.25, normal: 0.4, hard: 0.55 }, MANY = { easy: [30, 90], normal: [22, 60], hard: [18, 45] };
  // letters that make a kind wheel: at least two vowels, a hub that gives enough words and not too many
  const hubs = (m, level) => { const ls = [...'abcdefghijklmnopqrstuvwxyz'].filter(c => m & (1 << (c.charCodeAt(0) - 97))), [lo, hi] = MANY[level]; return ls.map(h => [ls.join(''), h]).filter(([l, h]) => { const n = words(l, h).everyday.length; return n >= lo && n <= hi; }); };
  function make(r, level, past){
    for (let k = 0; k < 120; k++){
      const [m] = fresh(full(), r, past, x => String(x[0])), ok = hubs(m, level); if (!ok.length) continue;
      const [letters, hub] = any(ok, r), max = words(letters, hub).everyday.reduce((n, w) => n + points(w), 0);
      return { hub, ring: shuffle([...letters].filter(c => c !== hub), r).join(''), goal: Math.max(12, Math.min(level === 'hard' ? 90 : level === 'normal' ? 60 : 35, Math.round(max * PART[level]))), k: String(m) };
    }
    return make(r, 'easy', []);
  }
  const score = m => m.found.reduce((n, w) => n + points(w), 0);
  return {
    memory: 300, words, points, full, hubs, make, keys: q => [q.k], start: () => ({ found: [], hints: 0, tip: null }), begun: m => m.found.length > 0,
    stars: (q, m) => (m.hints === 0 ? 3 : m.hints <= 3 ? 2 : 1), after: (a, over) => over === 'won' && a.do === 'word',
    move(q, m, a){
      const list = () => words(q.ring + q.hub, q.hub);
      if (a.do === 'word'){
        const w = typeof a.word === 'string' ? a.word.toLowerCase() : ''; if (!isWord(w, 1, 24)) return null;
        if (w.length < 4) return { bad: 'short' }; if (!w.includes(q.hub)) return { bad: 'hub' }; if ([...w].some(c => c !== q.hub && !q.ring.includes(c))) return { bad: 'letters' }; if (m.found.includes(w)) return { bad: 'again' };
        const l = list(), rare = l.rare.includes(w); if (!rare && !l.everyday.includes(w)) return { bad: 'word' };
        const was = score(m); m.found.push(w); if (m.tip && m.tip.w === w) m.tip = null;
        return Object.assign({ word: w, points: points(w), rare, full: uses7(w) }, was < q.goal && score(m) >= q.goal ? { over: 'won' } : {});
      }
      // a hint gives the first two letters of a word not found yet, and one letter more each time after that
      if (a.do === 'hint'){
        if (m.tip && m.tip.n < m.tip.w.length - 1) m.tip.n++;
        else { const left = list().everyday.filter(w => !m.found.includes(w)).sort((x, y) => x.length - y.length || (x < y ? -1 : 1)); if (!left.length) return { bad: 'nomore' }; m.tip = { w: left[Math.floor(left.length / 3)], n: 2 }; }
        m.hints++; return { tip: true };
      }
      if (a.do === 'show') return { over: 'shown' };
      return null;
    },
    view(q, m, over){
      const l = words(q.ring + q.hub, q.hub), every = new Set(l.everyday);
      return { hub: q.hub, ring: q.ring, goal: q.goal, score: score(m), found: m.found.map(w => ({ w, p: points(w), rare: !every.has(w), full: uses7(w) })), left: l.everyday.filter(w => !m.found.includes(w)).length, seven: l.everyday.filter(uses7).length,
        tip: m.tip ? m.tip.w.slice(0, m.tip.n) + '_'.repeat(m.tip.w.length - m.tip.n) : null, rest: over === 'shown' ? l.everyday.filter(w => !m.found.includes(w)) : null };
    },
  };
};
