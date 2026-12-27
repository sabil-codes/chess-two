// Tangled Yarn: draw a thread between the two balls that match, for every pair, until no square is left bare. Each colour has a
// mark of its own as well.
(function (root){
  'use strict';
  const U = root.ZooPuzUI, Z = root.ZooPuz, Art = root.ZooPuzArt, S = root.ZooPuzPics; if (!U) return;
  const ball = (k, n) => { const [c, m] = Art.YARNS[k]; return U.art('ball' + k, [S.E(c, 50, 50, 46), S.L('white', 14, 32, 54, 8, 5), S.L('white', 86, 68, 46, 92, 5), S.E('cream2', 50, 50, 31), ...Art.MARK[m](c === 'lime' ? 'leaf' : c)], n); };
  const hue = k => S.HUES[Art.YARNS[k][0]];
  // a thread along points: dark edge, body, and the turns of the ply
  function thread(g, pts, k, w, wobble = 0){
    const [h, s, l] = hue(k), line = (color, width, dash) => { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, y], i) => { if (!i) return g.moveTo(x, y); const n = pts[i + 1]; if (n) g.arcTo(x, y, n[0], n[1], w * 0.8); else g.lineTo(x, y); }); g.stroke(); };
    if (pts.length < 2) return; g.lineCap = 'round'; g.lineJoin = 'round'; line(`hsl(${h}, ${s}%, ${Math.max(18, l - 26)}%)`, w); line(`hsl(${h}, ${s}%, ${l}%)`, w * 0.8); g.lineCap = 'butt'; g.lineDashOffset = -wobble; line(`hsl(${h}, ${Math.max(20, s - 8)}%, ${Math.min(94, l + 14)}%)`, w * 0.62, [w * 0.2, w * 0.34]); g.setLineDash([]); g.lineDashOffset = 0;
  }
  function make(api){
    const p = api.p, n = p.n, ends = p.ends, end = {}; ends.forEach((e, k) => e.forEach(c => { end[c] = k; })); let paths = ends.map(() => []), sol = null, c = 40, ox = 0, oy = 0, hold = -1, at = null, joy = new Map(), lit = -1, cur = -1;
    const solve = () => sol || (sol = Z.yarnSolve(p)), whole = k => paths[k].length > 1 && end[paths[k][0]] === k && end[paths[k][paths[k].length - 1]] === k, owner = i => paths.findIndex(q => q.includes(i));
    const cellAt = (x, y) => { const i = Math.floor((x - ox) / c), j = Math.floor((y - oy) / c); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }, mid = i => [ox + (i % n + 0.5) * c, oy + (Math.floor(i / n) + 0.5) * c];
    const filled = () => paths.reduce((a, q) => a + q.length, 0);
    function grab(i){ if (end[i] != null){ hold = end[i]; paths[hold] = [i]; } else { hold = owner(i); if (hold < 0) return; const q = paths[hold], a = q.indexOf(i); if (whole(hold) && a < q.length / 2) q.reverse(); q.length = q.indexOf(i) + 1; } api.note(3, 0.06); lit = -1; }
    // one square further; another thread in the way is cut there, but its balls never
    function step(i){
      const q = paths[hold], last = q[q.length - 1], b = q.indexOf(i); if (i === last) return true; if (b >= 0){ q.length = b + 1; api.note(2, 0.03); return true; } if (!Z.near4(n, last).includes(i) || whole(hold)) return false; if (end[i] != null && end[i] !== hold) return false;
      const o = owner(i); if (o >= 0 && o !== hold){ const r = paths[o]; if (whole(o) && r.indexOf(i) < r.length / 2) r.reverse(); r.length = r.indexOf(i); }
      q.push(i); if (whole(hold)){ joy.set(hold, performance.now()); api.sfx('love'); } else api.note(3 + q.length % 5, 0.035); return true;
    }
    function go(i){ // a fast finger skips squares: find the short way there
      let guard = 0; while (hold >= 0 && paths[hold].length && paths[hold][paths[hold].length - 1] !== i && guard++ < 2 * n){ const last = paths[hold][paths[hold].length - 1], dx = i % n - last % n, dy = Math.floor(i / n) - Math.floor(last / n), a = last + Math.sign(dx), b = last + Math.sign(dy) * n; if (Math.abs(dx) + Math.abs(dy) === 1){ if (!step(i)) return; continue; } const first = Math.abs(dx) >= Math.abs(dy) ? a : b, other = first === a ? b : a; if (!(first !== last && step(first)) && !(other !== last && step(other))) return; } }
    function after(){ api.changed(); if (paths.every((_, k) => whole(k))){ if (filled() === n * n) api.solved(paths.map(q => q.map(i => i.toString(36).padStart(2, '0')).join('')).join('.')); else api.say(`All joined! ${n * n - filled()} ${n * n - filled() === 1 ? 'square is' : 'squares are'} still bare, though.`); } }
    const B = {
      hello: 'Join the balls that match. Leave no square bare.', cheer: 'Not a single tangle!', long: 1.7,
      load(m){ const l = (m || '').split('.'); paths = ends.map((_, k) => Z.cellsIn(l[k] || '').filter(i => i < n * n)); lit = -1; hold = -1; }, marks: () => paths.map(q => q.map(i => i.toString(36).padStart(2, '0')).join('')).join('.'),
      resize(){ c = Math.floor(Math.min((api.W - 12) / n, (api.H - 40) / n, 78)); ox = Math.round((api.W - c * n) / 2); oy = Math.round((api.H - c * n) / 2) - 8; },
      tools: [{ id: 'clear', label: 'Start over', off: () => !paths.some(q => q.length), tap(){ paths = ends.map(() => []); api.changed(); api.sfx('close'); } }],
      down(x, y){ cur = -1; const i = cellAt(x, y); if (i < 0) return; at = [x, y]; grab(i); }, move(x, y){ at = [x, y]; const i = cellAt(x, y); if (hold >= 0 && i >= 0) go(i); }, up(){ at = null; if (hold < 0) return; const k = hold; hold = -1; if (paths[k].length < 2) paths[k] = []; after(); },
      key(k){ if (cur < 0){ cur = ends[0][0]; return; } const x = cur % n, to = k === 'ArrowLeft' ? (x ? cur - 1 : cur) : k === 'ArrowRight' ? (x < n - 1 ? cur + 1 : cur) : k === 'ArrowUp' ? (cur >= n ? cur - n : cur) : k === 'ArrowDown' ? (cur < n * n - n ? cur + n : cur) : cur; if (k === 'Enter' || k === ' '){ if (hold >= 0){ hold = -1; after(); } else grab(cur); return; } if (hold >= 0){ go(to); cur = paths[hold][paths[hold].length - 1]; if (whole(hold)){ hold = -1; after(); } } else cur = to; },
      hint(){ const s = solve(), same = (a, b) => a.length === b.length && (a.every((v, i) => v === b[i]) || a.every((v, i) => v === b[b.length - 1 - i])); const todo = s.map((q, k) => k).filter(k => !same(paths[k], s[k])); if (!todo.length) return 'Everything is right so far.'; const k = todo.sort((a, b) => s[a].length - s[b].length)[0], need = new Set(s[k]); paths.forEach((q, o) => { if (o === k) return; const cut = q.findIndex(i => need.has(i)); if (cut >= 0) q.length = end[q[cut]] != null || cut < 2 ? 0 : cut; }); paths[k] = s[k].slice(); lit = k; joy.set(k, performance.now()); after(); return `The ${Art.YARNS[k][1]} goes like this.`; },
      draw(g, t){
        const now = performance.now(), side = c * n; g.fillStyle = 'rgba(120,60,80,.18)'; U.rr(g, ox - 6, oy - 2, side + 12, side + 12, 16); g.fill(); g.fillStyle = '#fffaf4'; U.rr(g, ox - 6, oy - 6, side + 12, side + 12, 16); g.fill();
        for (let i = 0; i < n * n; i++){ const k = owner(i), x = ox + i % n * c, y = oy + Math.floor(i / n) * c; g.fillStyle = k >= 0 ? `hsla(${hue(k)[0]}, 70%, 60%, ${lit === k ? 0.34 : 0.17})` : '#f3e8e6'; U.rr(g, x + 2, y + 2, c - 4, c - 4, c * 0.17); g.fill(); }
        paths.forEach((q, k) => { const pts = q.map(mid); if (k === hold && at && q.length && !whole(k)){ const [x, y] = pts[pts.length - 1], dx = at[0] - x, dy = at[1] - y, d = Math.hypot(dx, dy), m = Math.min(d, c * 0.42); if (d > 4) pts.push(Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx) * m, y] : [x, y + Math.sign(dy) * m]); } const age = (now - (joy.get(k) || -1e9)) / 700; if (age < 1) api.wake(0.1); thread(g, pts, k, c * (0.34 + (age < 1 && !api.calm ? Math.sin(age * 3.14) * 0.07 : 0)), age < 1 && !api.calm ? age * c : 0); });
        ends.forEach((e, k) => e.forEach(i => { const [x, y] = mid(i), age = (now - (joy.get(k) || -1e9)) / 700, up = age < 1 && !api.calm ? Math.abs(Math.sin(age * 6.3)) * c * 0.12 : 0, big = hold === k ? 1.06 : 1; g.fillStyle = 'rgba(80,40,50,.2)'; g.beginPath(); g.ellipse(x, y + c * 0.36, c * 0.3, c * 0.09, 0, 0, 7); g.fill(); U.put(g, ball(k, c >= 52 ? 26 : 22), x, y - up, c * 0.9, { z: big }); }));
        const f = filled(), w = Math.min(220, side * 0.7); g.fillStyle = 'rgba(255,255,255,.8)'; U.rr(g, ox + (side - w) / 2, oy + side + 16, w, 8, 4); g.fill(); g.fillStyle = api.tint(62); U.rr(g, ox + (side - w) / 2, oy + side + 16, Math.max(8, w * f / (n * n)), 8, 4); g.fill();
        if (cur >= 0){ g.strokeStyle = '#e0507f'; g.lineWidth = 3; U.rr(g, ox + cur % n * c + 2, oy + Math.floor(cur / n) * c + 2, c - 4, c - 4, 8); g.stroke(); }
      },
      finale(t, g){ paths.forEach((q, k) => { const pts = q.map(mid); thread(g, pts, k, c * (0.34 + Math.max(0, Math.sin(Math.min(1, t / 1.4) * 9.4 - k * 0.5)) * 0.08 * (t < 1.4 ? 1 : 0)), t * c * 1.5); }); ends.forEach((e, k) => e.forEach(i => { const [x, y] = mid(i); U.put(g, ball(k, c >= 52 ? 26 : 22), x, y - Math.abs(Math.sin(Math.min(t, 1.5) * 6 + k)) * c * 0.14 * (t < 1.5 ? 1 : 0), c * 0.9); })); },
      end: () => ({ title: 'All untangled!' }), get spots(){ return { ox, oy, c, n, sol: solve() }; },
    };
    return B;
  }
  function demo(g, w, h, t){
    const n = 4, c = 34, ox = Math.round(w / 2 - c * 2), oy = 7, P_ = [[0, 1, 2, 3, 7, 6], [4, 5, 9, 8, 12, 13], [10, 11, 15, 14]], mid = i => [ox + (i % n + 0.5) * c, oy + (Math.floor(i / n) + 0.5) * c]; g.fillStyle = '#fffaf4'; U.rr(g, ox - 4, oy - 4, c * n + 8, c * n + 8, 10); g.fill(); let left = Math.min(1, t / 0.85) * 13; let tip = null;
    const parts = P_.map(q => { const k = Math.max(0, Math.min(q.length - 1, left)); left -= q.length - 1; return k; }); P_.forEach((q, k) => q.forEach((i, j) => { g.fillStyle = j <= parts[k] && parts[k] > 0 ? `hsla(${hue(k)[0]}, 70%, 60%, .2)` : '#f3e8e6'; U.rr(g, ox + i % n * c + 1.5, oy + Math.floor(i / n) * c + 1.5, c - 3, c - 3, 6); g.fill(); }));
    P_.forEach((q, k) => { const m = Math.floor(parts[k]), pts = q.slice(0, m + 1).map(mid); if (m < q.length - 1 && parts[k] > 0){ const a = mid(q[m]), b = mid(q[m + 1]), f = parts[k] - m; pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); tip = pts[pts.length - 1]; } if (pts.length > 1) thread(g, pts, k, c * 0.34); U.put(g, ball(k, 22), ...mid(q[0]), c * 0.92); U.put(g, ball(k, 22), ...mid(q[q.length - 1]), c * 0.92); }); if (tip) U.hand(g, tip[0], tip[1] + 4, true);
  }
  U.add('yarn', { tint: 340, blurb: 'Join the balls that match', sizes: { easy: '5 by 5', normal: '7 by 7', hard: '8 by 8' }, make, demo, long: 7,
    how: ['Draw a thread from one ball to the ball with the same mark.', 'Threads go up, down and sideways, and never cross.', 'Every square must have yarn on it. That is the clue!', 'Drawing over a thread cuts it. Nothing is lost for long.'] });
})(typeof self !== 'undefined' ? self : this);
