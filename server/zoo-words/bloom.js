// Full Bloom: grow a hidden five-letter word. Each guess shows, letter by letter, what is right (2), what is in the word but
// somewhere else (1) and what is not in it (0). There is no losing: when the rows are used up, another may be added.
'use strict';
module.exports = ({ bloomWords, isWord, known, fresh }) => {
  const ROWS = { easy: 8, normal: 6, hard: 6 }, POOL = { easy: [0], normal: [0, 1], hard: [1, 2] };
  const pool = level => POOL[level].flatMap(i => bloomWords()[i]);
  // a letter is marked as often as the word has it, right places first
  function marks(word, guess){
    const out = Array(5).fill(0), left = {};
    for (let i = 0; i < 5; i++) if (guess[i] === word[i]) out[i] = 2; else left[word[i]] = (left[word[i]] || 0) + 1;
    for (let i = 0; i < 5; i++) if (!out[i] && left[guess[i]] > 0){ out[i] = 1; left[guess[i]]--; }
    return out.join('');
  }
  // hard: what is known must be used. The first thing a guess forgets, in words; null when it forgets nothing
  function forgets(m, guess){
    for (const [g, k] of m.tries) for (let i = 0; i < 5; i++) if (k[i] === '2' && guess[i] !== g[i]) return `Keep the ${g[i].toUpperCase()} in place ${i + 1}.`;
    for (const [g, k] of m.tries){ const need = {}; for (let i = 0; i < 5; i++) if (k[i] !== '0') need[g[i]] = (need[g[i]] || 0) + 1; for (const c in need) if (guess.split(c).length - 1 < need[c]) return `There is ${need[c] > 1 ? 'more than one' : /[aeilmnorsfhx]/.test(c) ? 'an' : 'a'} ${c.toUpperCase()} in it.`; }
    return null;
  }
  return {
    memory: 260, pool, marks, forgets, ROWS,
    make: (r, level, past) => ({ w: fresh(pool(level), r, past), rows: ROWS[level], strict: level === 'hard' }),
    keys: q => [q.w],
    start: () => ({ tries: [], hint: {}, hints: 0, more: 0 }),
    begun: m => m.tries.length > 0,
    stars: (q, m) => (m.more ? 1 : m.tries.length <= Math.ceil(q.rows / 2) + 1 ? 3 : 2) - m.hints,
    move(q, m, a){
      if (a.do === 'guess'){
        const w = typeof a.word === 'string' ? a.word.toLowerCase() : ''; if (!isWord(w, 5, 5)) return null;
        if (m.tries.length >= q.rows + m.more) return { bad: 'full' };
        if (m.tries.some(t => t[0] === w)) return { bad: 'again' };
        if (w !== q.w && !known(w)) return { bad: 'word' };
        if (q.strict){ const f = forgets(m, w); if (f) return { bad: 'use', why: f }; }
        const k = marks(q.w, w); m.tries.push([w, k]);
        return w === q.w ? { marks: k, over: 'won' } : { marks: k, last: m.tries.length >= q.rows + m.more };
      }
      if (a.do === 'more'){ if (m.tries.length < q.rows + m.more) return { bad: 'early' }; m.more++; return { more: true }; }
      if (a.do === 'hint'){
        const sure = i => i in m.hint || m.tries.some(t => t[1][i] === '2'), at = [2, 0, 3, 1, 4].find(i => !sure(i));
        if (at === undefined || Object.keys(m.hint).length >= 3) return { bad: 'nomore' };
        m.hint[at] = q.w[at]; m.hints++; return { at };
      }
      if (a.do === 'show') return m.tries.length ? { over: 'shown' } : { bad: 'early' };
      return null;
    },
    view: (q, m, over) => ({ rows: q.rows + m.more, usual: q.rows, strict: !!q.strict, tries: m.tries, hint: m.hint, word: over ? q.w : null }),
  };
};
