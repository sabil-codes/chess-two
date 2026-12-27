// The little puzzles: makers, checkers and solvers for six games, and the server's rules for them. Pure: no clock, no dice of
// its own (a seed goes in, the same puzzle comes out). The server makes every puzzle and checks every finished one; the page
// has this file too, for its hints and to see at once that a puzzle is done.
//   pic    a picture hidden behind number clues (the pictures are in puz-pics.js)      one answer, found line by line, no guessing
//   bed    one flower in every row, column and garden bed, no two touching             one answer, found by reasoning alone
//   quilt  a small number grid: 6 by 6, or 9 by 9                                      one answer, found by reasoning alone
//   yarn   join the matching ends, fill every square (boards in puz-yarns.js)          one answer, counted when the list was made
//   jam    sort the layers in the jars                                                 a way through is found before it is given out
//   bake   push the pastries together until the big one is made                        never stuck: the smallest can be given away
// A puzzle p is a small object that goes into the save: {id, game, level, at, ...what the game needs}. marks is the player's work
// so far, a short string that each game's page reads back. make(game, level, seed) -> p; check(p, answer) -> true or false.
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(require('./puz-pics.js'), require('./puz-yarns.js')); else root.ZooPuz = make(root.ZooPuzPics, root.ZooPuzYarns); })(typeof self !== 'undefined' ? self : this, function (Pics, Yarns){
  'use strict';
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  const shuffle = (l, r) => { for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const range = n => Array.from({ length: n }, (_, i) => i);
  const LEVELS = ['easy', 'normal', 'hard'];

  // ==================== pic: numbers that hide a picture ====================
  const PIC = { easy: 8, normal: 11, hard: 15 };
  const cluesOf = line => { const out = []; let n = 0; for (const v of line){ if (v === 1) n++; else if (n){ out.push(n); n = 0; } } if (n) out.push(n); return out; };
  // everything that is certain in one line: known holds 0 (not known), 1 (filled) or 2 (empty). null: the line cannot be right
  function lineSure(clue, known){
    const n = known.length, k = clue.length, fits = (a, len) => { if (a + len > n) return false; for (let i = a; i < a + len; i++) if (known[i] === 2) return false; return a + len === n || known[a + len] !== 1; };
    // front[i][j]: the first i squares can hold the first j groups, with a gap (or the edge) after; back: the same from the end
    const front = range(n + 2).map(() => new Uint8Array(k + 1)), back = range(n + 2).map(() => new Uint8Array(k + 1)); front[0][0] = 1;
    for (let i = 0; i < n; i++) for (let j = 0; j <= k; j++){ if (!front[i][j]) continue; if (known[i] !== 1) front[i + 1][j] = 1; if (j < k && fits(i, clue[j])) front[Math.min(n, i + clue[j] + 1)][j + 1] = 1; }
    if (!front[n][k]) return null;
    back[n][k] = 1; for (let i = n - 1; i >= 0; i--) for (let j = 0; j <= k; j++){ if (known[i] !== 1 && back[i + 1][j]) back[i][j] = 1; if (j < k && fits(i, clue[j]) && back[Math.min(n, i + clue[j] + 1)][j + 1]) back[i][j] = 1; }
    const can1 = new Uint8Array(n), can2 = new Uint8Array(n);
    for (let i = 0; i < n; i++) for (let j = 0; j <= k; j++){ if (!front[i][j]) continue; if (known[i] !== 1 && back[i + 1][j]) can2[i] = 1; if (j < k && fits(i, clue[j]) && back[Math.min(n, i + clue[j] + 1)][j + 1]){ for (let q = i; q < i + clue[j]; q++) can1[q] = 1; if (i + clue[j] < n) can2[i + clue[j]] = 1; } }
    return known.map((v, i) => v || (can1[i] && !can2[i] ? 1 : can2[i] && !can1[i] ? 2 : 0));
  }
  const lineAt = (g, n, l) => l < n ? g.slice(l * n, l * n + n) : range(n).map(r => g[r * n + l - n]);
  const cellAt = (n, l, i) => l < n ? l * n + i : i * n + l - n;
  // the next line (rows first, then columns) that gives something away, or null: {line, cells: [[index, 1 or 2]]}
  function picStep(p, g){
    const n = p.n; let best = null;
    for (let l = 0; l < 2 * n; l++){ const now = lineAt(g, n, l), sure = lineSure(l < n ? p.rows[l] : p.cols[l - n], now); if (!sure) return { line: l, wrong: true, cells: [] }; const cells = []; sure.forEach((v, i) => { if (v !== now[i]) cells.push([cellAt(n, l, i), v]); }); const w = cells.filter(c => c[1] === 1).length * 2 + cells.length; if (cells.length && (!best || w > best.w)) best = { line: l, cells, w }; }
    return best;
  }
  function picSolve(p, from){
    const n = p.n, g = from ? from.slice() : Array(n * n).fill(0); let rounds = 0;
    for (let again = true; again;){ again = false; rounds++; for (let l = 0; l < 2 * n; l++){ const now = lineAt(g, n, l), sure = lineSure(l < n ? p.rows[l] : p.cols[l - n], now); if (!sure) return null; sure.forEach((v, i) => { if (v !== now[i]){ g[cellAt(n, l, i)] = v; again = true; } }); } }
    return { g, rounds, done: g.every(v => v) };
  }
  // avoid: the kinds of picture she has just had
  function makePic(level, seed, avoid = []){
    const n = PIC[level], r = rng(seed), kinds = shuffle(Pics.KEYS.filter(k => !avoid.includes(k)), r);
    for (let round = 0; round < 3; round++) for (const t of kinds) for (let tries = 0; tries < 10; tries++){
      const pic = Pics.pick(r, n, t), bits = Pics.raster(pic, n), full = bits.reduce((a, b) => a + b, 0) / (n * n);
      if (full < 0.27 || full > 0.76) continue;
      const rows = range(n).map(y => cluesOf(bits.slice(y * n, y * n + n))), cols = range(n).map(x => cluesOf(range(n).map(y => bits[y * n + x])));
      if (rows.concat(cols).filter(c => !c.length).length > (n > 8 ? 4 : 2) || rows.concat(cols).some(c => c.length > (n > 11 ? 5 : 4))) continue;
      const p = { n, rows, cols, pic }, s = picSolve(p); if (s && s.done && (level !== 'hard' || s.rounds > 2 || tries > 7)) return p;
    }
    return makePic(level, hash('again' + seed));
  }
  const checkPic = (p, a) => { const n = p.n; if (a.length !== n * n || /[^01]/.test(a)) return false; const g = [...a].map(Number), same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]); for (let i = 0; i < n; i++) if (!same(cluesOf(lineAt(g, n, i)), p.rows[i]) || !same(cluesOf(lineAt(g, n, n + i)), p.cols[i])) return false; return true; };

  // ==================== bed: one flower to a row, a column and a bed ====================
  const BED = { easy: 6, normal: 8, hard: 9 };
  const near8 = (n, c) => { const y = Math.floor(c / n), x = c % n, out = []; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && x + i < n && y + j >= 0 && y + j < n) out.push((y + j) * n + x + i); return out; };
  const near4 = (n, c) => { const out = []; if (c % n) out.push(c - 1); if (c % n < n - 1) out.push(c + 1); if (c >= n) out.push(c - n); if (c < n * n - n) out.push(c + n); return out; };
  const bedUnits = (n, beds) => { const u = range(3 * n).map(() => []); beds.forEach((b, c) => { u[Math.floor(c / n)].push(c); u[n + c % n].push(c); u[2 * n + b].push(c); }); return u; };
  const unitsOf = (n, beds, c) => [Math.floor(c / n), n + c % n, 2 * n + beds[c]];
  // up to `most` answers, by trying everything; each is a list of columns, row by row
  function bedAll(n, beds, most = 2){ const out = [], cols = [], usedB = new Uint8Array(n), usedC = new Uint8Array(n); const go = y => { if (y === n){ out.push(cols.slice()); return out.length >= most; } for (let x = 0; x < n; x++){ const b = beds[y * n + x]; if (usedC[x] || usedB[b] || (y && Math.abs(cols[y - 1] - x) < 2)) continue; usedC[x] = usedB[b] = 1; cols[y] = x; if (go(y + 1)) return true; usedC[x] = usedB[b] = 0; } return false; }; go(0); cols.length = 0; return out; }
  // what a flower at c rules out
  const bedShadow = (n, beds, c) => { const u = bedUnitsCache(n, beds), s = new Set(near8(n, c)); for (const k of unitsOf(n, beds, c)) for (const q of u[k]) s.add(q); s.delete(c); return s; };
  let bedMemo = { key: null, u: null }; function bedUnitsCache(n, beds){ if (bedMemo.key !== beds) bedMemo = { key: beds, u: bedUnits(n, beds) }; return bedMemo.u; }
  const combos = (l, k) => k === 1 ? l.map(x => [x]) : l.flatMap((x, i) => combos(l.slice(i + 1), k - 1).map(c => [x, ...c]));
  // one step of reasoning. can: 1 where a flower may still go; put: the flowers so far. deep: how many beds at once it may weigh up
  // -> {put: cell, unit, d} or {no: [cells], why: 'line' | 'room' | 'group', units, d} or null
  function bedStep(n, beds, can, put, deep = 3){
    const u = bedUnitsCache(n, beds), done = new Set(put.flatMap(c => unitsOf(n, beds, c))), left = u.map((cells, i) => done.has(i) ? null : cells.filter(c => can[c]));
    for (const i of [...range(3 * n)].reverse()) if (left[i] && left[i].length === 1) return { put: left[i][0], unit: i, d: 0 };
    const open = k => range(n).map(i => i + k * n).filter(i => left[i]);
    const group = k => { for (const [a, b] of [[2, 0], [2, 1], [0, 2], [1, 2]]) for (const set of combos(open(a), k)){ const cells = set.flatMap(i => left[i]), seen = new Set(cells.map(c => unitsOf(n, beds, c)[b])); if (seen.size !== k) continue; const own = new Set(cells), no = [...seen].flatMap(i => left[i] || []).filter(c => !own.has(c)); if (no.length) return { no, why: k === 1 ? 'line' : 'group', units: set, onto: [...seen], d: k }; } return null; };
    const one = group(1); if (one) return one;
    for (let c = 0; c < n * n; c++) if (can[c] && !put.includes(c)){ const s = bedShadow(n, beds, c), mine = unitsOf(n, beds, c); for (let i = 0; i < 3 * n; i++) if (left[i] && !mine.includes(i) && left[i].every(q => s.has(q))) return { no: [c], why: 'room', units: [i], d: 1 }; }
    for (let k = 2; k <= deep; k++){ const s = group(k); if (s) return s; }
    return null;
  }
  function bedReason(n, beds, deep){
    const can = Array(n * n).fill(1), put = []; let most = 0, steps = 0;
    while (put.length < n){ const s = bedStep(n, beds, can, put, deep); if (!s) return null; most = Math.max(most, s.d); if (s.put != null){ put.push(s.put); for (const q of bedShadow(n, beds, s.put)) can[q] = 0; } else { steps++; for (const q of s.no) can[q] = 0; } }
    return { put: put.sort((a, b) => a - b), most, steps };
  }
  function makeBed(level, seed){
    const n = BED[level], r = rng(seed); let spare = null;
    for (let tries = 0; tries < 300; tries++){
      const cols = shuffle(range(n), r); let ok = true; for (let i = 1; i < n; i++) if (Math.abs(cols[i] - cols[i - 1]) < 2) ok = false; if (!ok){ tries -= 0.98; continue; }
      const beds = Array(n * n).fill(-1), size = Array(n).fill(1), want = range(n).map(() => 0.35 + r() * r() * 2.4); cols.forEach((x, y) => { beds[y * n + x] = y; });
      for (let left = n * n - n; left;){ const edge = []; for (let c = 0; c < n * n; c++) if (beds[c] < 0) for (const q of near4(n, c)) if (beds[q] >= 0) edge.push([c, beds[q]]); let sum = 0; const w = edge.map(([, b]) => (sum += want[b] / size[b])); const at = r() * sum, e = edge[w.findIndex(x => x >= at)]; beds[e[0]] = e[1]; size[e[1]]++; left--; }
      const whole = (b, less) => { const cells = range(n * n).filter(c => beds[c] === b && c !== less); if (!cells.length) return false; const seen = new Set([cells[0]]), q = [cells[0]]; while (q.length) for (const x of near4(n, q.pop())) if (beds[x] === b && x !== less && !seen.has(x)){ seen.add(x); q.push(x); } return seen.size === cells.length; };
      // while there is a second answer, give one of its squares to the bed next door
      let good = false; for (let fix = 0; fix < 60; fix++){
        const other = bedAll(n, beds, 2).find(a => a.some((x, y) => x !== cols[y])); if (!other){ good = true; break; }
        const moves = other.map((x, y) => y * n + x).filter(c => cols[Math.floor(c / n)] !== c % n && whole(beds[c], c)).flatMap(c => near4(n, c).filter(q => beds[q] !== beds[c]).map(q => [c, beds[q]])); if (!moves.length) break;
        const [c, b] = moves[Math.floor(r() * moves.length)]; beds[c] = b;
      }
      if (!good) continue; bedMemo.key = null; const why = bedReason(n, beds.slice(), 3); if (!why) continue;
      const p = { n, beds: beds.map(b => b.toString(36)).join('') };
      if (level === 'easy' ? why.most > 1 : level === 'normal' ? why.most > 2 || why.steps < 4 : why.most < 2){ spare = spare || (level === 'easy' ? null : p); if (tries > 120 && spare) return spare; continue; }
      return p;
    }
    return spare || makeBed(level, hash('again' + seed));
  }
  const bedsOf = p => [...p.beds].map(c => parseInt(c, 36));
  // the answer: the column of each row's flower
  function checkBed(p, a){ const n = p.n; if (a.length !== n || !/^[0-9a-z]+$/.test(a)) return false; const beds = bedsOf(p), cols = [...a].map(c => parseInt(c, 36)); return cols.every(x => x < n) && new Set(cols).size === n && new Set(cols.map((x, y) => beds[y * n + x])).size === n && cols.every((x, y) => !y || Math.abs(x - cols[y - 1]) > 1); }

  // ==================== quilt: a small number grid ====================
  const QUILT = { easy: [6, 3, 2], normal: [9, 3, 3], hard: [9, 3, 3] }; // size, and how wide and high a patch is
  const boxOf = (n, w, h, c) => Math.floor(Math.floor(c / n) / h) * (n / w) + Math.floor((c % n) / w);
  const quiltMemo = {};
  function quiltInfo(n, w, h){ const key = n + '.' + w; if (quiltMemo[key]) return quiltMemo[key]; const units = range(3 * n).map(() => []); for (let c = 0; c < n * n; c++){ units[Math.floor(c / n)].push(c); units[n + c % n].push(c); units[2 * n + boxOf(n, w, h, c)].push(c); } const mine = range(n * n).map(c => [Math.floor(c / n), n + c % n, 2 * n + boxOf(n, w, h, c)]), peers = mine.map((m, c) => [...new Set(m.flatMap(i => units[i]))].filter(q => q !== c)); return quiltMemo[key] = { units, mine, peers }; }
  const bitsIn = m => { let n = 0; while (m){ m &= m - 1; n++; } return n; }, lowBit = m => 31 - Math.clz32(m & -m) + 1;
  // what may stand in each square, as bits (bit 0 is the number 1), or null when two numbers clash
  function quiltCan(n, w, h, g){ const { peers } = quiltInfo(n, w, h), can = g.map(() => (1 << n) - 1); for (let c = 0; c < g.length; c++) if (g[c]){ for (const q of peers[c]){ if (g[q] === g[c]) return null; can[q] &= ~(1 << (g[c] - 1)); } } for (let c = 0; c < g.length; c++) if (g[c]) can[c] = 0; return can; }
  // one step: {put: cell, v, why: 'last' (only number that fits here) | 'home' (only place for it), unit} or {no: true, d: 2} after thinning out can
  function quiltStep(n, w, h, g, can, deep){
    const { units, mine, peers } = quiltInfo(n, w, h);
    for (let i = 3 * n - 1; i >= 0; i--) for (let v = 0; v < n; v++){ let at = -1, k = 0; for (const c of units[i]) if (can[c] >> v & 1){ at = c; k++; } if (k === 1) return { put: at, v: v + 1, why: 'home', unit: i, d: 1 }; }
    for (let c = 0; c < g.length; c++) if (!g[c] && bitsIn(can[c]) === 1) return { put: c, v: lowBit(can[c]), why: 'last', d: 1 };
    if (!deep) return null; let hit = false; const cut = (c, m) => { if (can[c] & m){ can[c] &= ~m; hit = true; } };
    for (const A of units) for (let v = 0; v < n; v++){ const at = A.filter(c => can[c] >> v & 1); if (at.length < 2 || at.length > 3) continue; for (const j of mine[at[0]]) if (units[j] !== A && at.every(c => mine[c].includes(j))) for (const q of units[j]) if (!at.includes(q)) cut(q, 1 << v); } // a number kept to one line of a patch
    if (hit) return { no: true, d: 2 };
    for (const A of units) for (const c of A) if (bitsIn(can[c]) === 2){ const q = A.find(x => x > c && can[x] === can[c]); if (q != null) for (const x of A) if (x !== c && x !== q) cut(x, can[c]); } // two squares that share the same two numbers
    return hit ? { no: true, d: 3 } : null;
  }
  function quiltReason(n, w, h, given, deep){ const g = given.slice(), can = quiltCan(n, w, h, g); if (!can) return null; const { peers } = quiltInfo(n, w, h); let most = 0, hardSteps = 0; for (;;){ const s = quiltStep(n, w, h, g, can, deep); if (!s) break; most = Math.max(most, s.d); if (s.no){ hardSteps++; continue; } g[s.put] = s.v; can[s.put] = 0; for (const q of peers[s.put]) can[q] &= ~(1 << (s.v - 1)); } return { g, done: g.every(v => v), most, hardSteps }; }
  function quiltFill(n, w, h, r, given, most = 1){ // every way to fill it, up to `most`, the tightest square first
    const g = given ? given.slice() : Array(n * n).fill(0), { peers } = quiltInfo(n, w, h), can = quiltCan(n, w, h, g), out = []; if (!can) return out;
    const go = () => { let c = -1, few = 99; for (let i = 0; i < g.length; i++) if (!g[i]){ const k = bitsIn(can[i]); if (k < few){ few = k; c = i; if (k < 2) break; } } if (c < 0){ out.push(g.slice()); return out.length >= most; } if (!few) return false; const vs = range(n).filter(v => can[c] >> v & 1); if (r) shuffle(vs, r); for (const v of vs){ const was = []; g[c] = v + 1; for (const q of peers[c]) if (!g[q] && can[q] >> v & 1){ can[q] &= ~(1 << v); was.push(q); } if (go()) return true; g[c] = 0; for (const q of was) can[q] |= 1 << v; } return false; };
    go(); return out;
  }
  function makeQuilt(level, seed){
    const [n, w, h] = QUILT[level], r = rng(seed), aim = { easy: 12, normal: 34, hard: 25 }[level]; let best = null;
    for (let tries = 0; tries < (level === 'hard' ? 6 : 1); tries++){
      const full = quiltFill(n, w, h, r)[0], g = full.slice(); let left = n * n;
      // take numbers away in pairs across the middle, as long as it can still be reasoned out (which also means: one answer)
      for (const c of shuffle(range(n * n), r)){ if (left <= aim) break; const d = n * n - 1 - c; if (!g[c]) continue; const a = g[c], b = g[d]; g[c] = g[d] = 0; if (quiltReason(n, w, h, g, level === 'hard').done) left -= c === d ? 1 : 2; else { g[c] = a; g[d] = b; } }
      const why = quiltReason(n, w, h, g, true), score = why.hardSteps * 3 - left; if (!best || score > best.score) best = { g, score, hard: why.hardSteps }; if (level !== 'hard' || why.hardSteps > 1) break;
    }
    return { n, w, h, given: best.g.join('') };
  }
  function checkQuilt(p, a){ if (a.length !== p.n * p.n || /[^1-9]/.test(a)) return false; const g = [...a].map(Number); return g.every((v, i) => v <= p.n && (p.given[i] === '0' || +p.given[i] === v)) && quiltInfo(p.n, p.w, p.h).units.every(u => new Set(u.map(c => g[c])).size === p.n); }

  // ==================== yarn: join the ends ====================
  // The boards were made ahead of time by tools/zoo/make-yarns.js, which counts the answers of each; here one is turned, mirrored and dyed
  const YARN = { easy: 5, normal: 7, hard: 8 };
  const turned = (n, c, t) => { let y = Math.floor(c / n), x = c % n; if (t & 1) x = n - 1 - x; if (t & 2) y = n - 1 - y; if (t & 4) [x, y] = [y, x]; return y * n + x; };
  function makeYarn(level, seed){ const n = YARN[level], r = rng(seed), list = Yarns[level], at = Math.floor(r() * list.length), t = Math.floor(r() * 8), code = list[at], pairs = []; for (let i = 0; i < code.length; i += 4) pairs.push([parseInt(code.slice(i, i + 2), 36), parseInt(code.slice(i + 2, i + 4), 36)].map(c => turned(n, c, t))); return { n, ends: shuffle(pairs, r) }; }
  // the answer: for each pair a list of squares, two base-36 digits each, the lists joined by dots
  const cellsIn = s => { const out = []; for (let i = 0; i < s.length; i += 2) out.push(parseInt(s.slice(i, i + 2), 36)); return out; };
  function checkYarn(p, a){
    if (a.length > 2 * p.n * p.n + 40 || !/^[0-9a-z.]+$/.test(a)) return false; const paths = a.split('.'), seen = new Set(); if (paths.length !== p.ends.length) return false;
    for (let k = 0; k < paths.length; k++){ if (paths[k].length % 2) return false; const c = cellsIn(paths[k]), [s, e] = p.ends[k]; if (c.length < 2 || !((c[0] === s && c[c.length - 1] === e) || (c[0] === e && c[c.length - 1] === s))) return false; for (let i = 0; i < c.length; i++){ if (!(c[i] < p.n * p.n) || seen.has(c[i]) || (i && !near4(p.n, c[i - 1]).includes(c[i]))) return false; seen.add(c[i]); } }
    return seen.size === p.n * p.n;
  }
  // every way to join the ends and fill the board, counted square by square along a moving edge (so it is quick). up to `most`
  // (state: what crosses the edge at each place. 0 nothing, 1..k a thread already tied to that end, above k: a loose thread, two of each number)
  function yarnCount(n, ends, most = 2, wantPath){
    const k = ends.length, end = new Uint8Array(n * n); ends.forEach((p, i) => { end[p[0]] = end[p[1]] = i + 1; });
    let now = new Map([['\0'.repeat(n + 1), { c: 1, from: null }]]);
    const tidy = a => { const m = {}; let next = k + 1; return a.map(v => v <= k ? v : (m[v] = m[v] || next++)); };
    for (let c = 0; c < n * n; c++){
      const x = c % n, y = Math.floor(c / n), nx = new Map(), t = end[c], lastX = x === n - 1, lastY = y === n - 1;
      for (const [key, val] of now){
        const a = [...key].map(ch => ch.charCodeAt(0)), up = a[x], lf = a[n]; // a[0..n-1] go down, a[n] goes right
        const add = (b, mark) => { const q = tidy(b), s = String.fromCharCode(...q), o = nx.get(s); if (o) o.c = Math.min(1e6, o.c + val.c); else nx.set(s, { c: val.c, from: wantPath ? [val, mark] : null }); };
        const out = (b, down, right, mark) => { b[x] = down; b[n] = right; if ((down && lastY) || (right && lastX)) return; add(b, mark); };
        if (t){ if (up && lf) continue; const v = up || lf; if (!v){ let b = a.slice(); out(b, t, 0, 'd'); b = a.slice(); out(b, 0, t, 'r'); continue; } if (v <= k){ if (v !== t) continue; out(a.slice(), 0, 0, ''); } else { const b = a.map((q, i) => q === v && i !== (up ? x : n) ? t : q); out(b, 0, 0, ''); } continue; }
        if (up && lf){ if (up <= k && lf <= k){ if (up !== lf) continue; out(a.slice(), 0, 0, ''); } else if (up === lf) continue; else { const b = a.slice(); b[x] = b[n] = 0; const from = up > k ? up : lf, to = up > k ? lf : up; for (let i = 0; i <= n; i++) if (b[i] === from) b[i] = to; out(b, 0, 0, ''); } continue; }
        const v = up || lf; if (v){ out(a.slice(), v, 0, 'd'); out(a.slice(), 0, v, 'r'); } else { const b = a.slice(); b[x] = b[n] = 0; out(b, 98, 98, 'dr'); }
      }
      now = nx; if (!now.size) return wantPath ? null : 0;
    }
    const e = now.get('\0'.repeat(n + 1)); if (!wantPath) return e ? Math.min(most, e.c) : 0; if (!e) return null;
    // walk back for one answer: the marks say which squares are joined downwards and to the right
    const marks = []; for (let s = e; s.from; s = s.from[0]) marks.unshift(s.from[1]);
    const next = range(n * n).map(() => []); marks.forEach((m, c) => { if (m.includes('d')){ next[c].push(c + n); next[c + n].push(c); } if (m.includes('r')){ next[c].push(c + 1); next[c + 1].push(c); } });
    return ends.map(([s, t]) => { const path = [s]; let prev = -1; while (path[path.length - 1] !== t && path.length <= n * n){ const c = path[path.length - 1], q = next[c].find(v => v !== prev); prev = c; if (q == null) break; path.push(q); } return path; });
  }
  const yarnSolve = p => yarnCount(p.n, p.ends, 1, true);

  // ==================== jam: sort the jars ====================
  const JAM = { easy: [5, 2], normal: [7, 2], hard: [10, 2], cap: 4 }; // kinds of jam, empty jars, layers in a jar
  const jamPour = (jars, a, b) => { const A = jars[a], B = jars[b]; if (a === b || !A || !B || !A.length || B.length >= JAM.cap || (B.length && B[B.length - 1] !== A[A.length - 1])) return 0; const v = A[A.length - 1]; let n = 0; while (A.length && A[A.length - 1] === v && B.length < JAM.cap){ B.push(A.pop()); n++; } return n; };
  const jamDone = jars => jars.every(j => !j.length || (j.length === JAM.cap && j.every(v => v === j[0])));
  const jarsOf = p => p.jars.map(s => [...s].map(c => parseInt(c, 36)));
  // a way through from here, as a list of [from, to], or null when none turned up within `most` looks
  function jamSolve(start, most = 20000){
    const seen = new Set(), path = []; let looks = 0;
    const key = jars => jars.map(j => j.join('.')).sort().join('|'), whole = j => j.every(v => v === j[0]);
    const go = jars => {
      if (jamDone(jars)) return true; const k = key(jars); if (seen.has(k)) return false; seen.add(k); if (++looks > most) return false;
      const moves = []; let empty = false;
      for (let b = 0; b < jars.length; b++){ const B = jars[b]; if (B.length >= JAM.cap) continue; if (!B.length){ if (empty) continue; empty = true; } for (let a = 0; a < jars.length; a++){ const A = jars[a]; if (a === b || !A.length || (A.length === JAM.cap && whole(A)) || (!B.length && whole(A)) || (B.length && B[B.length - 1] !== A[A.length - 1])) continue; let run = 1; while (run < A.length && A[A.length - 1 - run] === A[A.length - 1]) run++; const fits = run <= JAM.cap - B.length; moves.push([a, b, (B.length ? 8 : 0) + (fits ? 4 : -6) + (run === A.length ? 5 : 0) + (B.length && whole(B) ? 3 : 0) + run]); } }
      moves.sort((x, y) => y[2] - x[2]); for (const [a, b] of moves){ const next = jars.map(j => j.slice()); jamPour(next, a, b); path.push([a, b]); if (go(next)) return true; path.pop(); if (looks > most) return false; }
      return false;
    };
    return go(start) ? path : null;
  }
  function makeJam(level, seed){
    const [k, e] = JAM[level], r = rng(seed);
    for (;;){ const all = shuffle(range(k).flatMap(i => Array(JAM.cap).fill(i)), r), jars = range(k).map(i => all.slice(i * JAM.cap, i * JAM.cap + JAM.cap)); if (jars.some(j => j.every(v => v === j[0]))) continue; for (let i = 0; i < e; i++) jars.push([]); if (jamSolve(jars, 4000)) return { k, jars: jars.map(j => j.map(v => v.toString(36)).join('')) }; }
  }
  // the moves: two base-36 digits for each pour, '++' for the spare jar (once)
  function jamPlay(p, moves){ const jars = jarsOf(p); let spare = false; for (let i = 0; i < moves.length; i += 2){ const m = moves.slice(i, i + 2); if (m === '++'){ if (spare) return null; spare = true; jars.push([]); continue; } if (!/^[0-9a-z]{2}$/.test(m) || !jamPour(jars, parseInt(m[0], 36), parseInt(m[1], 36))) return null; } return jars; }
  const checkJam = (p, a) => { if (a.length > 3000 || a.length % 2) return false; const jars = jamPlay(p, a); return !!jars && jamDone(jars); };

  // ==================== bake: push them together ====================
  const BAKE = { n: 4, easy: 7, normal: 9, hard: 11 }; // the pastry to make: the 7th is worth 2 to the 7th sugar cubes
  const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const bakeNew = p => { const b = { g: Array(16).fill(0), turn: 0, seed: p.seed }; bakeDrop(b); bakeDrop(b); return b; };
  function bakeDrop(b){ const free = range(16).filter(c => !b.g[c]); if (!free.length) return -1; const r = rng(hash(b.seed + ':' + b.turn++)); const c = free[Math.floor(r() * free.length)]; b.g[c] = r() < 0.88 ? 1 : 2; return c; }
  // one push. -> {moved: [{from, to, v, joins}], made: [cells], drop: the new one's square} or null when nothing can move that way
  function bakePush(b, d){
    const [dx, dy] = DIRS[d], n = 4, out = Array(16).fill(0), moved = [], made = []; let any = false;
    for (let l = 0; l < n; l++){ let at = 0, last = -1; for (let i = 0; i < n; i++){ const k = dx + dy > 0 ? n - 1 - i : i, c = dx ? l * n + k : k * n + l; if (!b.g[c]) continue; const spot = q => { const z = dx + dy > 0 ? n - 1 - q : q; return dx ? l * n + z : z * n + l; }; if (last >= 0 && out[last] === b.g[c]){ out[last]++; moved.push({ from: c, to: last, v: b.g[c], joins: true }); made.push(last); last = -1; any = true; } else { const t = spot(at++); out[t] = b.g[c]; last = t; moved.push({ from: c, to: t, v: b.g[c] }); if (t !== c) any = true; } } }
    if (!any) return null; b.g = out; return { moved, made, drop: bakeDrop(b) };
  }
  const bakeStuck = b => b.g.every(v => v) && !range(16).some(c => (c % 4 < 3 && b.g[c] === b.g[c + 1]) || (c < 12 && b.g[c] === b.g[c + 4]));
  // the tray is full: every one of the smallest kinds goes to the birds, until there is room for three
  function bakeGive(b){ if (!bakeStuck(b)) return null; const gone = []; while (gone.length < 3){ const low = Math.min(...b.g.filter(v => v)); b.g.forEach((v, c) => { if (v === low){ gone.push(c); b.g[c] = 0; } }); } b.turn++; return gone; }
  function bakePlay(p, moves){ const b = bakeNew(p); for (const m of moves) if (m === 'G' ? !bakeGive(b) : !DIRS[m] || !bakePush(b, m)) return null; return b; }
  const checkBake = (p, a) => { if (a.length > 6000 || /[^UDLRG]/.test(a)) return false; const b = bakePlay(p, a); return !!b && Math.max(...b.g) >= p.goal; };

  // ==================== all together ====================
  const GAMES = {
    pic: { name: 'Peekaboo Pictures', make: makePic, check: checkPic }, bed: { name: 'Flower Beds', make: makeBed, check: checkBed }, quilt: { name: 'Number Quilt', make: makeQuilt, check: checkQuilt },
    yarn: { name: 'Tangled Yarn', make: makeYarn, check: checkYarn }, jam: { name: 'Jam Jars', make: makeJam, check: checkJam }, bake: { name: 'Little Bakery', make: (level, seed) => ({ seed: seed >>> 0, goal: BAKE[level] }), check: checkBake },
  };
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const make = (game, level, seed, avoid) => GAMES[game].make(level, seed >>> 0, avoid);
  const check = (p, a) => { try { return !!p && has(GAMES, p.game) && typeof a === 'string' && a.length > 0 && GAMES[p.game].check(p, a) === true; } catch (e) { return false; } };

  // ---------- the server's rules (zoo/sim.js hands every action that starts with "puz-" to this) ----------
  // s.puzzles = {n: a running number, on: {<game> or <game>-day: a puzzle with the player's marks}, got: {<game>: {easy, normal, hard, day, plain, quick: {level: seconds}}}, days: {<game>: day last solved}, pics: [the last kinds of picture], row, last}
  //   puz-new {game, level | day: true}     a new puzzle takes the place of the one that was on (the page asks first)
  //   puz-keep {game, day, id, marks}       remember where the player is
  //   puz-done {game, day, id, answer, secs, helped}   checked here; pays once. secs and helped only go into her own little records
  const PAY = { easy: 2, normal: 3, hard: 5, day: 5 }, MARKS = /^[\w.,|+-]{0,6200}$/;
  const fresh = () => ({ n: 0, on: {}, got: {}, days: {}, pics: [], row: 0, last: -1 });
  function upgrade(s){ const z = s.puzzles; if (!z || typeof z !== 'object' || Array.isArray(z)){ s.puzzles = fresh(); return s; } for (const [k, v] of Object.entries(fresh())) if (typeof z[k] !== typeof v || z[k] === null || Array.isArray(z[k]) !== Array.isArray(v)) z[k] = v; return s; }
  const dayLevel = (game, day) => LEVELS[hash('level:' + game + ':' + day) % 5 < 3 ? 1 : 2 * (hash('level:' + game + ':' + day) % 2)]; // mostly normal
  const daySeed = (game, day) => hash('puzzle of the day:' + game + ':' + day);
  function act(s, a, at, kit){
    const { fail, okay, count, pay, dayOf } = kit; upgrade(s); const z = s.puzzles, day = dayOf(at);
    if (!has(GAMES, a.game)) return fail('There is no such puzzle.'); const slot = a.day === true ? a.game + '-day' : a.game;
    if (a.type === 'puz-new'){
      if (a.day === true){ const old = z.on[slot]; if (old && old.day === day) return okay({ slot }); if (z.days[a.game] === day) return fail('Today\u2019s is done. A new one comes tomorrow.'); }
      else if (!LEVELS.includes(a.level)) return fail('There is no such puzzle.');
      const id = ++z.n, level = a.day === true ? dayLevel(a.game, day) : a.level, seed = a.day === true ? daySeed(a.game, day) : hash('puzzle:' + s.created + ':' + id + ':' + a.game);
      z.on[slot] = Object.assign({ id, game: a.game, level, at }, a.day === true ? { day } : {}, make(a.game, level, seed, a.day === true ? [] : z.pics), { marks: '', secs: 0 });
      if (a.game === 'pic') z.pics = [z.on[slot].pic.t, ...z.pics].slice(0, 12);
      return okay({ slot });
    }
    const p = has(z.on, slot) ? z.on[slot] : null; if (!p || a.id !== p.id) return fail('That puzzle is no longer on the table.');
    const secs = Number.isFinite(a.secs) ? Math.max(0, Math.min(Math.floor(a.secs), Math.ceil((at - p.at) / 1000) + 5, 86400)) : p.secs || 0;
    if (a.type === 'puz-keep'){ if (typeof a.marks !== 'string' || !MARKS.test(a.marks)) return fail('That could not be kept.'); p.marks = a.marks; p.secs = secs; if (a.helped === true) p.helped = true; return okay(); }
    if (a.type === 'puz-done'){
      if (!check(p, a.answer)) return fail('Not quite finished yet.');
      const g = z.got[a.game] = Object.assign({ easy: 0, normal: 0, hard: 0, day: 0, plain: 0, quick: {} }, z.got[a.game]), alone = !(p.helped || a.helped === true), was = g.quick[p.level] || 0;
      g[p.level]++; if (alone){ g.plain++; if (secs > 0 && (!was || secs < was)) g.quick[p.level] = secs; }
      const today = p.day === day; let row = 0; if (p.day != null) g.day++;
      if (today && z.days[a.game] !== day){ z.days[a.game] = day; if (z.last !== day){ z.row = z.last === day - 1 ? z.row + 1 : 1; z.last = day; } row = z.row; }
      delete z.on[slot]; const got = pay(s, at, today ? PAY.day : PAY[p.level]); count(s, 'puzzle'); count(s, 'puzzle:' + a.game);
      return okay({ said: 'love', hearts: got, secs, best: alone && secs > 0 && (!was || secs < was), was, row, solved: g.easy + g.normal + g.hard });
    }
    return fail('That did not make sense.');
  }

  return { GAMES, LEVELS, PAY, PIC, BED, QUILT, YARN, JAM, BAKE, rng, hash, shuffle, range, make, check, act, upgrade, dayLevel, daySeed,
    cluesOf, lineSure, lineAt, cellAt, picStep, picSolve, near4, near8, bedsOf, bedUnits, unitsOf, bedShadow, bedStep, bedReason, bedAll,
    boxOf, quiltInfo, quiltCan, quiltStep, quiltReason, quiltFill, cellsIn, yarnCount, yarnSolve, jarsOf, jamPour, jamDone, jamSolve, jamPlay, bakeNew, bakePush, bakeStuck, bakeGive, bakePlay };
});
