// Stepping Stones: walk from one word to another, one letter at a time. Any real word may be a stone. The puzzle promises a way
// that uses everyday words only; `par` is the length of the shortest such way.
// stones.txt: four-letter words to begin and end with | pairs that make sense together, four letters | the same, five letters
'use strict';
module.exports = ({ lines, once, dict, known, common, bloomWords, isWord, any, shuffle, fresh }) => {
  const abc = 'abcdefghijklmnopqrstuvwxyz';
  const step = (a, b) => { let n = 0; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n === 1; };
  const near = (w, ok) => { const out = []; for (let i = 0; i < w.length; i++) for (const c of abc) if (c !== w[i]){ const x = w.slice(0, i) + c + w.slice(i + 1); if (ok(x)) out.push(x); } return out; };
  // every word that can be reached, with how far it is
  function reach(from, ok, most = 99){ const d = new Map([[from, 0]]); let edge = [from]; for (let n = 1; edge.length && n <= most; n++){ const next = []; for (const w of edge) for (const x of near(w, ok)) if (!d.has(x)){ d.set(x, n); next.push(x); } edge = next; } return d; }
  const own = once(() => { const [a, b, c] = lines('stones.txt'), pairs = l => l.split('|').map(p => p.split(' ')); return { four: a.split(' '), five: bloomWords()[0], pairs: pairs(b).concat(pairs(c)) }; });
  const nice = w => common(w); // a stone that needs no dictionary
  const good = once(() => own().pairs.map(([a, b, n]) => ({ a, b, par: +n }))); // the length is in the file, and checked by a test
  const FAR = { easy: [3, 3], normal: [4, 5], hard: [6, 8] };
  function make(r, level, past, day){
    const [lo, hi] = FAR[level], fits = good().filter(p => p.par >= (day ? 4 : lo) && p.par <= (day ? 6 : hi) && !past.includes(p.a + p.b));
    if (fits.length && r() < (day ? 1 : 0.4)){ const p = any(fits, r); return { a: p.a, b: p.b, par: p.par }; }
    for (let k = 0; k < 200; k++){
      const five = level === 'normal' ? r() < 0.25 : level === 'hard' ? r() < 0.35 : false, from = five ? own().five : own().four, a = fresh(from, r, past.map(x => x.slice(0, x.length / 2)));
      if (!common(a)) continue;
      const [l, h] = five && level === 'hard' ? [5, 8] : [lo, hi], d = reach(a, nice, h), ends = from.filter(w => { const n = d.get(w); return n >= l && n <= h && !past.includes(a + w); });
      if (ends.length){ const b = any(ends, r); return { a, b, par: d.get(b) }; }
    }
    return { a: 'cold', b: 'warm', par: 4 };
  }
  // the next stone on a shortest way to the end: everyday words when that works from here, any word otherwise
  function next(from, to){ for (const ok of [nice, known]){ const d = reach(to, x => ok(x) || x === from, 14), n = d.get(from); if (n) return near(from, x => d.get(x) === n - 1)[0]; } return null; }
  return {
    memory: 160, reach, step, good, next, make, FAR, keys: q => [q.a + q.b],
    start: () => ({ path: [], hints: 0 }), begun: m => m.path.length > 0,
    stars: (q, m) => (m.path.length <= q.par ? 3 : m.path.length <= q.par + 2 ? 2 : 1) - Math.ceil(m.hints / 2),
    move(q, m, a){
      const at = m.path.length ? m.path[m.path.length - 1] : q.a;
      const go = w => { m.path.push(w); return w === q.b ? { ok: true, over: 'won' } : step(w, q.b) ? { ok: true, last: true } : { ok: true }; };
      if (a.do === 'step'){
        const w = typeof a.word === 'string' ? a.word.toLowerCase() : ''; if (!isWord(w, q.a.length, q.a.length)) return null;
        if (w === at) return { bad: 'same' }; if (!step(at, w)) return { bad: 'step' }; if (w === q.a || m.path.includes(w)) return { bad: 'again' }; if (w !== q.b && !known(w)) return { bad: 'word' };
        if (m.path.length >= 40) return { bad: 'far' };
        return go(w);
      }
      if (a.do === 'back'){ if (!m.path.length) return { bad: 'start' }; m.path.pop(); return { back: true }; }
      if (a.do === 'hint'){ const w = next(at, q.b); if (!w || m.path.includes(w)) return { bad: 'nomore' }; m.hints++; return Object.assign(go(w), { hint: true }); }
      if (a.do === 'show'){ const way = []; let w = q.a; while (w !== q.b && way.length < 30){ w = next(w, q.b); if (!w) break; way.push(w); } m.way = way; return { over: 'shown' }; }
      return null;
    },
    view: (q, m, over) => ({ from: q.a, to: q.b, par: q.par, path: m.path, way: over === 'shown' ? m.way : null }),
  };
};
