// Peekaboo Pictures: the numbers beside each line say how many squares in a row are filled in. Finished, the squares turn into
// the coloured picture that was hiding there.
(function (root){
  'use strict';
  const U = root.ZooPuzUI, Z = root.ZooPuz, S = root.ZooPuzPics; if (!U) return;
  const INK = '#5b3b63', PEN = '<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><rect x="3" y="3" width="16" height="16" rx="4" fill="currentColor"/></svg>', CROSS = '<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><path d="M5 5l12 12M17 5L5 17" stroke="currentColor" stroke-width="3.400" stroke-linecap="round"/></svg>';
  function square(g, x, y, c, z = 1){ const m = Math.max(1, c * 0.07), s = (c - m * 2) * z, o = (c - s) / 2; g.fillStyle = INK; U.rr(g, x + o, y + o, s, s, c * 0.16); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; U.rr(g, x + o + s * 0.12, y + o + s * 0.1, s * 0.76, s * 0.2, c * 0.08); g.fill(); }
  function cross(g, x, y, c, a = 0.55){ g.strokeStyle = `rgba(150,120,150,${a})`; g.lineWidth = Math.max(1.5, c * 0.09); g.lineCap = 'round'; const q = c * 0.32; g.beginPath(); g.moveTo(x + q, y + q); g.lineTo(x + c - q, y + c - q); g.moveTo(x + c - q, y + q); g.lineTo(x + q, y + c - q); g.stroke(); }
  function make(api){
    const p = api.p, n = p.n, clues = p.rows.concat(p.cols), sol = Z.picSolve(p).g, born = new Map();
    let cells = Array(n * n).fill(0), tool = 1, c = 20, ox = 0, oy = 0, cw = 0, ch = 0, f = 12, stroke = null, cur = -1, lit = -1, told = '', shown = 0;
    const okLine = l => { const a = Z.cluesOf(Z.lineAt(cells, n, l)); return a.length === clues[l].length && a.every((v, i) => v === clues[l][i]); };
    const cellAt = (x, y) => { const i = Math.floor((x - ox) / c), j = Math.floor((y - oy) / c); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
    // a tap a little beside the board still counts for the square nearest to it
    const near = (x, y) => { const i = Math.max(0, Math.min(n - 1, Math.floor((x - ox) / c))), j = Math.max(0, Math.min(n - 1, Math.floor((y - oy) / c))); return Math.abs(x - ox - (i + 0.5) * c) < c && Math.abs(y - oy - (j + 0.5) * c) < c ? j * n + i : -1; };
    function set(i, v){ if (cells[i] === v) return false; cells[i] = v; born.set(i, performance.now()); lit = -1; return true; }
    function done(){ return clues.every((_, l) => okLine(l)); }
    function paint(i){ if (i < 0 || !stroke) return; if (stroke.axis == null && i !== stroke.from) stroke.axis = Math.floor(i / n) === Math.floor(stroke.from / n) ? 'row' : i % n === stroke.from % n ? 'col' : null; if (stroke.axis === 'row') i = Math.floor(stroke.from / n) * n + i % n; if (stroke.axis === 'col') i = Math.floor(i / n) * n + stroke.from % n; if (stroke.axis == null && i !== stroke.from) return;
      const a = stroke.last == null ? i : stroke.last, step = stroke.axis === 'col' ? n : 1, dir = Math.sign(i - a) * step; for (let q = a; ; q += dir){ if ((stroke.v ? cells[q] === 0 : cells[q] === stroke.was) && set(q, stroke.v)){ stroke.n++; api.note(3 + Math.min(6, stroke.n) - (stroke.v === 2 ? 3 : 0), 0.04); } if (q === i) break; } stroke.last = i; }
    const B = {
      hello: 'The numbers say how many squares sit together.', cheer: 'Look who was hiding!', long: 2.1,
      load(m){ cells = Array.from({ length: n * n }, (_, i) => +(m[i] || 0) || 0); lit = -1; }, marks: () => cells.join(''),
      resize(){
        const most = Math.max(...p.rows.map(r => r.length)), tall = Math.max(...p.cols.map(r => r.length)), W = api.W, H = api.H; f = Math.max(11, Math.min(17, Math.min(W, H) / n * 0.5)) * Math.min(api.big, 1.15);
        const two = p.rows.some(r => r.some(v => v > 9)); cw = most * f * 0.92 + (two ? f * 0.6 : 0) + 8; ch = tall * f * 1.12 + 8; c = Math.floor(Math.min((W - cw - 4) / n, (H - ch - 6) / n, 54)); ox = Math.round((W - cw - c * n) / 2 + cw); oy = Math.round((H - ch - c * n) / 2 + ch);
      },
      tools: [{ id: 'fill', label: 'Fill', icon: PEN, on: () => tool === 1, tap(){ tool = 1; api.sfx('tap'); } }, { id: 'cross', label: 'Empty', icon: CROSS, on: () => tool === 2, tap(){ tool = 2; api.sfx('tap'); } }],
      down(x, y, e){ cur = -1; const i = near(x, y); if (i < 0) return; const t = e && e.button === 2 ? (tool === 1 ? 2 : 1) : tool, was = cells[i]; stroke = { from: i, v: was === 0 ? t : was === t || t === 2 ? 0 : t, was, n: 0, last: null, axis: null }; if (was !== 0 && stroke.v !== 0){ set(i, stroke.v); stroke.n = 1; stroke.last = i; api.note(4, 0.05); } else paint(i); },
      move(x, y){ if (stroke){ const i = stroke.axis ? cellAt(Math.max(ox + 1, Math.min(ox + n * c - 1, x)), Math.max(oy + 1, Math.min(oy + n * c - 1, y))) : cellAt(x, y); paint(i); } },
      up(){ if (!stroke) return; const s = stroke; stroke = null; if (s.n) this.after(); },
      after(){ api.changed(); if (done()) api.solved(cells.map(v => v === 1 ? 1 : 0).join('')); },
      key(k){ if (cur < 0){ cur = 0; return; } if (k === 'ArrowLeft') cur = cur % n ? cur - 1 : cur + n - 1; else if (k === 'ArrowRight') cur = cur % n < n - 1 ? cur + 1 : cur - n + 1; else if (k === 'ArrowUp') cur = (cur + n * n - n) % (n * n); else if (k === 'ArrowDown') cur = (cur + n) % (n * n); else if (k === 'Enter' || k === ' '){ set(cur, cells[cur] === tool ? 0 : tool); api.note(4, 0.05); this.after(); } else if (k === 'x'){ set(cur, cells[cur] === 2 ? 0 : 2); this.after(); } },
      hint(){
        const wrong = cells.map((v, i) => v && v !== sol[i] ? i : -1).filter(i => i >= 0);
        if (wrong.length){ wrong.forEach(i => set(i, 0)); api.changed(); return wrong.length === 1 ? 'One square did not belong. I took it off.' : `${wrong.length} squares did not belong. I took them off.`; }
        const s = Z.picStep(p, cells); if (!s) return 'It is nearly done!'; const m = cells.join('') + s.line, where = s.line < n ? 'row ' + (s.line + 1) : 'column ' + (s.line - n + 1);
        if (told !== m){ told = m; lit = s.line; return `Have a look at ${where}. Something there is certain.`; }
        for (const [i, v] of s.cells) set(i, v); B.after(); lit = s.line; return `In ${where}, these have to be so.`;
      },
      draw(g, t){
        const now = performance.now(), side = c * n, ok = clues.map((_, l) => okLine(l)), hot = stroke && stroke.last != null ? stroke.last : cur;
        // the clue strips: one soft tab to a line
        for (let i = 0; i < 2 * n; i++){ const row = i < n, q = row ? i : i - n, on = lit === i, near_ = hot >= 0 && (row ? Math.floor(hot / n) === q : hot % n === q); g.fillStyle = on ? '#ffe38a' : near_ ? '#fff' : ok[i] ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.72)'; if (row) U.rr(g, ox - cw, oy + q * c + 1, cw - 3, c - 2, Math.min(7, c / 3)); else U.rr(g, ox + q * c + 1, oy - ch, c - 2, ch - 3, Math.min(7, c / 3)); g.fill();
          const l = clues[i].length ? clues[i] : [0], color = ok[i] ? '#b9a3b8' : '#4a3540'; l.forEach((v, k) => { const back = l.length - 1 - k; if (row){ let x = ox - 9; for (let z = l.length - 1; z > k; z--) x -= f * (l[z] > 9 ? 1.5 : 0.92); U.text(g, v, x, oy + (q + 0.5) * c, f, color, { a: 'right' }); } else U.text(g, v, ox + (q + 0.5) * c, oy - 9 - back * f * 1.12 - f * 0.4, f, color); });
          if (ok[i] && clues[i].length){ g.fillStyle = '#8fcf9f'; if (row) g.fillRect(ox - 4, oy + q * c + c * 0.25, 2.5, c * 0.5); else g.fillRect(ox + q * c + c * 0.25, oy - 4, c * 0.5, 2.5); } }
        g.fillStyle = 'rgba(90,50,80,.14)'; U.rr(g, ox - 3, oy + 1, side + 6, side + 6, 10); g.fill(); g.fillStyle = '#fffdf9'; U.rr(g, ox - 3, oy - 3, side + 6, side + 6, 9); g.fill();
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if ((Math.floor(i / 5) + Math.floor(j / 5)) % 2){ g.fillStyle = 'rgba(120,80,120,.045)'; g.fillRect(ox + i * c, oy + j * c, c, c); }
        if (lit >= 0){ g.fillStyle = 'rgba(255,214,90,.3)'; if (lit < n) g.fillRect(ox, oy + lit * c, side, c); else g.fillRect(ox + (lit - n) * c, oy, c, side); }
        if (hot >= 0){ g.fillStyle = 'rgba(255,150,190,.13)'; g.fillRect(ox, oy + Math.floor(hot / n) * c, side, c); g.fillRect(ox + hot % n * c, oy, c, side); }
        for (let i = 0; i <= n; i++){ const k = i % 5 === 0 && i && i < n; g.fillStyle = k ? 'rgba(110,70,110,.5)' : 'rgba(110,70,110,.16)'; const w = k ? 1.6 : 1; g.fillRect(ox + i * c - w / 2, oy, w, side); g.fillRect(ox, oy + i * c - w / 2, side, w); }
        for (let i = 0; i < n * n; i++){ const x = ox + i % n * c, y = oy + Math.floor(i / n) * c, age = api.calm ? 9 : (now - (born.get(i) || 0)) / 160, z = age < 1 ? 0.6 + age * 0.55 - (age > 0.75 ? (age - 0.75) * 0.6 : 0) : 1; if (cells[i] === 1){ square(g, x, y, c, Math.min(1.05, z)); if (age < 1) api.wake(0.1); } else if (cells[i] === 2) cross(g, x, y, c); else if (ok[Math.floor(i / n)] || ok[n + i % n]){ g.fillStyle = 'rgba(150,120,150,.28)'; g.beginPath(); g.arc(x + c / 2, y + c / 2, Math.max(1.3, c * 0.06), 0, 7); g.fill(); } }
        if (cur >= 0){ g.strokeStyle = '#e0507f'; g.lineWidth = 2.5; U.rr(g, ox + cur % n * c + 1, oy + Math.floor(cur / n) * c + 1, c - 2, c - 2, 4); g.stroke(); }
        if (stroke && stroke.n > 1 && stroke.last != null){ const x = Math.max(24, Math.min(api.W - 24, ox + (stroke.last % n + 0.5) * c)), y = Math.max(18, oy + Math.floor(stroke.last / n) * c - 34); g.fillStyle = '#4a3540'; U.rr(g, x - 17, y - 14, 34, 28, 14); g.fill(); U.text(g, stroke.n, x, y, 16, '#fff'); }
      },
      // the squares fade as the coloured picture comes up from the middle
      finale(t, g){
        const side = c * n, N = n * Math.max(3, Math.round(60 / n)), pic = U.art('pic' + p.pic.t + p.pic.s + p.pic.m + p.pic.x + p.pic.y + p.pic.z, p.pic, N), k = Math.min(1, Math.max(0, (t - 0.25) / 1.1)); if (k <= 0) return;
        const e = k * k * (3 - 2 * k); g.save(); g.beginPath(); g.arc(ox + side / 2, oy + side / 2, side * 0.74 * e, 0, 7); g.clip(); g.fillStyle = '#fff6ea'; U.rr(g, ox - 3, oy - 3, side + 6, side + 6, 9); g.fill(); g.fillStyle = 'rgba(255,190,210,.35)'; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if ((i + j) % 2) g.fillRect(ox + i * side / 9, oy + j * side / 9, 3, 3);
        g.imageSmoothingEnabled = false; g.drawImage(pic, ox, oy, side, side); g.restore();
      },
      end(){ const N = n * Math.max(3, Math.round(60 / n)), name = S.shapes(p.pic).name, pic = U.art('pic' + p.pic.t + p.pic.s + p.pic.m + p.pic.x + p.pic.y + p.pic.z, p.pic, N), k = Math.max(2, Math.floor(168 / N)), o = document.createElement('canvas'); o.width = o.height = N; o.getContext('2d').drawImage(pic, 0, 0); o.style.width = o.style.height = N * k + 'px'; return { title: 'It is ' + name + '!', pic: o }; },
      get spots(){ return { ox, oy, c, n, sol }; },
    };
    return B;
  }
  // the demo: a 5 by 5 heart
  const D = [[0, 1, 0, 1, 0], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [0, 1, 1, 1, 0], [0, 0, 1, 0, 0]], DR = D.map(Z.cluesOf), DC = [0, 1, 2, 3, 4].map(x => Z.cluesOf(D.map(r => r[x])));
  function demo(g, w, h, t){
    const c = 20, ox = 104, oy = 44, turn = [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [0, 1], [0, 3], [4, 2]], k = Math.min(turn.length, Math.floor(t / 0.72 * (turn.length + 1)));
    g.fillStyle = '#fffdf9'; U.rr(g, ox - 2, oy - 2, c * 5 + 4, c * 5 + 4, 6); g.fill();
    DR.forEach((l, j) => U.text(g, l.join(' '), ox - 9, oy + (j + 0.5) * c, 13, '#4a3540', { a: 'right' })); DC.forEach((l, i) => l.forEach((v, q) => U.text(g, v, ox + (i + 0.5) * c, oy - 10 - (l.length - 1 - q) * 14, 13, '#4a3540')));
    for (let i = 0; i <= 5; i++){ g.fillStyle = 'rgba(110,70,110,.18)'; g.fillRect(ox + i * c - 0.5, oy, 1, c * 5); g.fillRect(ox, oy + i * c - 0.5, c * 5, 1); }
    if (t < 0.8){ turn.slice(0, k).forEach(([j, i]) => square(g, ox + i * c, oy + j * c, c)); const at = turn[Math.min(turn.length - 1, k)]; U.hand(g, ox + (at[1] + 0.5) * c, oy + (at[0] + 0.5) * c, k < turn.length && k !== 5 && k !== 10); }
    else U.put(g, U.art('demoheart', S.PICS.heart(() => 0.4).s, 48), ox + 50, oy + 50, 112);
  }
  U.add('pic', { tint: 282, blurb: 'Numbers that hide a picture', sizes: { easy: '8 by 8', normal: '11 by 11', hard: '15 by 15' }, make, demo, long: 8,
    how: ['A number says how many squares in a row are filled in. A 5 is five side by side.', 'Two numbers mean two groups, with a gap between them.', 'Drag to fill several at once. Mark the ones that are surely empty.', 'Fill every line and the picture comes out.'] });
})(typeof self !== 'undefined' ? self : this);
