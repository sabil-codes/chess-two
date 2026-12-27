// Makes zoo/puz-yarns.js, the boards of Tangled Yarn: node tools/zoo/make-yarns.js [boards of each size, 600] [seconds, 50]
// (four at work at once: one for the small boards, one for the middle ones, two for the big ones)
// A path that visits every square is cut into pieces; the ends are kept if there is exactly one way to join them and fill the
// board (P.yarnCount tries every way), no thread runs beside itself, and the board is not one that has been made already.
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads'), fs = require('node:fs'), path = require('node:path'), P = require('../../zoo/puz-make.js');
const want = +process.argv[2] || 600, secs = +process.argv[3] || 50, PLAN = { easy: [5, 4, 5], normal: [7, 6, 8], hard: [8, 8, 11] }; // size, fewest and most threads
function walk(n, r){ // a path through every square, stirred by turning its ends back on themselves
  let p = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.push(y * n + (y % 2 ? n - 1 - x : x));
  for (let i = 0; i < n * n * 12; i++){ if (r() < 0.5) p.reverse(); const next = P.near4(n, p[0]).filter(c => c !== p[1]), c = next[Math.floor(r() * next.length)], at = p.indexOf(c); p = p.slice(0, at).reverse().concat(p.slice(at)); }
  return p;
}
const code = (n, ends) => ends.map(e => e.slice().sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]).map(e => e.map(c => c.toString(36).padStart(2, '0')).join('')).join('');
const turn = (n, c, t) => { let y = Math.floor(c / n), x = c % n; if (t & 1) x = n - 1 - x; if (t & 2) y = n - 1 - y; if (t & 4) [x, y] = [y, x]; return y * n + x; };
function make(level, seed){
  const [n, lo, hi] = PLAN[level], r = P.rng(seed), got = new Set(), t0 = Date.now();
  while (got.size < want && Date.now() - t0 < secs * 1000){
    const p = walk(n, r);
    for (let go = 0; go < 12; go++){
      const k = lo + Math.floor(r() * (hi - lo + 1)), cuts = new Set([0]); let guard = 0; while (cuts.size < k && guard++ < 200){ const c = 3 + Math.floor(r() * (n * n - 6)); if ([...cuts].every(q => Math.abs(q - c) > 2)) cuts.add(c); } if (cuts.size < k) continue;
      const at = [...cuts].sort((a, b) => a - b), parts = at.map((a, i) => p.slice(a, at[i + 1] || n * n));
      if (parts.some(q => q.length < 3 || q.length > n * n * 0.42 || P.near4(n, q[0]).includes(q[q.length - 1]) || q.some((c, i) => P.near4(n, c).some(d => q.indexOf(d) > i + 1)))) continue;
      const ends = parts.map(q => [q[0], q[q.length - 1]]), all = [0, 1, 2, 3, 4, 5, 6, 7].map(t => code(n, ends.map(e => e.map(c => turn(n, c, t))))).sort()[0];
      if (got.has(all) || P.yarnCount(n, ends, 2) !== 1) continue; got.add(all); break;
    }
  }
  return [...got];
}
if (!isMainThread) parentPort.postMessage(make(workerData.level, workerData.seed));
else (async () => {
  const out = {}; await Promise.all([['easy', 1], ['normal', 2], ['hard', 3], ['hard', 4]].map(([level, seed]) => new Promise((ok, no) => { const w = new Worker(__filename, { argv: process.argv.slice(2), workerData: { level, seed } }); w.on('error', no); w.on('message', l => { out[level] = [...new Set([...(out[level] || []), ...l])]; ok(); }); })));
  for (const k of Object.keys(PLAN)){ out[k] = out[k].sort(); console.log(k, out[k].length); }
  fs.writeFileSync(path.join(__dirname, '../../zoo/puz-yarns.js'), `// The boards of Tangled Yarn, made and counted by tools/zoo/make-yarns.js: each has exactly one answer. Two base-36 digits a square, two\n// squares a thread. zoo/puz-make.js turns and mirrors them, eight ways each.\n(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZooPuzYarns = make(); })(typeof self !== 'undefined' ? self : this, function (){ return {\n${Object.keys(PLAN).map(k => `  ${k}: '${out[k].join(' ')}'.split(' '),`).join('\n')}\n}; });\n`);
})();
