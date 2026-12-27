// Flower Beds: one flower in every row, every column and every bed, and no two may touch, not even at a corner. Each bed has its
// own flower, its own colour and its own weave, with a hedge round it.
(function (root){
  'use strict';
  const U = root.ZooPuzUI, Z = root.ZooPuz, Art = root.ZooPuzArt; if (!U) return;
  // hue, saturation, lightness and weave of each bed
  const BEDS = [[46, 88, 80, 'dots'], [354, 78, 84, 'bars'], [264, 62, 85, 'check'], [28, 88, 78, 'cross'], [212, 74, 82, 'waves'], [96, 46, 77, 'dots2'], [328, 70, 87, 'slant'], [172, 48, 78, 'rows'], [240, 12, 84, 'tiles']];
  function weave(g, kind, x, y, c, color){ g.fillStyle = color; const u = c / 8, r = (a, b, w, h) => g.fillRect(x + a * u, y + b * u, w * u, h * u);
    if (kind === 'dots'){ for (const [a, b] of [[1, 1], [5, 1], [3, 3], [7, 3], [1, 5], [5, 5], [3, 7], [7, 7]]) r(a - 0.4, b - 0.4, 0.9, 0.9); } else if (kind === 'dots2'){ for (const [a, b] of [[1.6, 1.6], [5.6, 1.6], [1.6, 5.6], [5.6, 5.6]]) r(a - 0.3, b - 0.3, 1.2, 1.2); }
    else if (kind === 'bars') for (let i = 0; i < 4; i++) r(i * 2 + 0.7, 0, 0.6, 8); else if (kind === 'rows') for (let i = 0; i < 4; i++) r(0, i * 2 + 0.7, 8, 0.6); else if (kind === 'check') for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { if ((i + j) % 2) r(i * 2, j * 2, 2, 2); }
    else if (kind === 'cross'){ for (const [a, b] of [[2, 2], [6, 2], [2, 6], [6, 6]]){ r(a - 0.9, b - 0.25, 1.8, 0.5); r(a - 0.25, b - 0.9, 0.5, 1.8); } } else if (kind === 'waves') for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) r(i, j * 2 + (i % 4 < 2 ? 0.4 : 1), 1, 0.5); else if (kind === 'slant') for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) r(i, (i + j * 4) % 8, 1, 1); else if (kind === 'tiles'){ r(0, 0, 8, 0.4); r(0, 4, 8, 0.4); r(2, 0, 0.4, 4); r(6, 4, 0.4, 4); } }
  const flower = (b, n) => U.art('fl' + b, Art.FLOWERS[b].s, n);
  const hedges = (g, n, beds, ox, oy, c, w) => { const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? -1 : beds[j * n + i]; for (const [color, k] of [['#3f7a4a', 1], ['#6fb06a', 0.5]]){ g.fillStyle = color; const z = w * k; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++){ if (i < n && at(i, j) !== at(i, j - 1)) g.fillRect(ox + i * c - z / 2, oy + j * c - z / 2, c + z, z); if (j < n && at(i, j) !== at(i - 1, j)) g.fillRect(ox + i * c - z / 2, oy + j * c - z / 2, z, c + z); } } };
  function ground(g, n, beds, ox, oy, c){ for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){ const [h, s, l, w] = BEDS[beds[j * n + i]], x = ox + i * c, y = oy + j * c; g.fillStyle = `hsl(${h}, ${s}%, ${l}%)`; g.fillRect(x, y, c + 0.5, c + 0.5); g.save(); g.beginPath(); g.rect(x, y, c, c); g.clip(); weave(g, w, x, y, c, `hsla(${h}, ${s}%, ${l - 26}%, .3)`); g.restore(); g.fillStyle = 'rgba(80,50,60,.13)'; g.fillRect(x, y, c, 1); g.fillRect(x, y, 1, c); } }
  const mark = (g, x, y, c, a) => { g.strokeStyle = `rgba(74,53,64,${a})`; g.lineWidth = Math.max(1.8, c * 0.07); g.lineCap = 'round'; const q = c * 0.36; g.beginPath(); g.moveTo(x + q, y + q); g.lineTo(x + c - q, y + c - q); g.moveTo(x + c - q, y + q); g.lineTo(x + q, y + c - q); g.stroke(); };
  function make(api){
    const p = api.p, n = p.n, beds = Z.bedsOf(p), sol = Z.bedAll(n, beds, 1)[0], born = new Map(); let cells = Array(n * n).fill(0), c = 40, ox = 0, oy = 0, back = null, drag = null, cur = -1, lit = null, told = '', clash = new Set();
    const put = () => cells.map((v, i) => v === 2 ? i : -1).filter(i => i >= 0), at = (x, y) => { const i = Math.floor((x - ox) / c), j = Math.floor((y - oy) / c); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
    const shade = () => { const s = new Set(); for (const i of put()) for (const q of Z.bedShadow(n, beds, i)) s.add(q); return s; };
    function look(){ clash = new Set(); const f = put(); for (const a of f) for (const b of f) if (a !== b && Z.bedShadow(n, beds, a).has(b)) clash.add(a); }
    function set(i, v){ if (cells[i] === v) return; cells[i] = v; born.set(i, performance.now()); lit = null; if (v === 2){ api.sfx('place'); look(); if (clash.size) api.say('Two flowers are in each other\u2019s way.', 'shy'); } else { look(); api.note(v ? 3 : 2, 0.05); } }
    function after(){ api.changed(); const f = put(); if (f.length === n && !clash.size) api.solved(f.map(i => (i % n).toString(36)).join('')); }
    const unitName = u => u < n ? 'row ' + (u + 1) : u < 2 * n ? 'column ' + (u - n + 1) : 'the ' + Art.FLOWERS[u - 2 * n].name + ' bed';
    const B = {
      hello: 'One flower to a row, a column and a bed.', cheer: 'What a garden!', long: 2,
      load(m){ cells = Array.from({ length: n * n }, (_, i) => +(m[i] || 0) || 0); lit = null; look(); }, marks: () => cells.join(''),
      resize(){ c = Math.floor(Math.min((api.W - 8) / n, (api.H - 12) / n, 72)); ox = Math.round((api.W - c * n) / 2); oy = Math.round((api.H - c * n) / 2); const d = Math.min(3, root.devicePixelRatio || 1); back = document.createElement('canvas'); back.width = (c * n + 20) * d; back.height = (c * n + 20) * d; const g = back.getContext('2d'); g.scale(d, d); g.fillStyle = 'rgba(50,80,50,.22)'; U.rr(g, 4, 8, c * n + 12, c * n + 12, 10); g.fill(); g.save(); U.rr(g, 7, 7, c * n + 6, c * n + 6, 9); g.clip(); g.fillStyle = '#3f7a4a'; g.fillRect(0, 0, 9999, 9999); ground(g, n, beds, 10, 10, c); hedges(g, n, beds, 10, 10, c, Math.max(4, c * 0.12)); g.restore(); },
      tools: [{ id: 'clear', label: 'Start over', icon: '', off: () => !cells.some(v => v), tap(){ cells.fill(0); look(); api.changed(); api.sfx('close'); } }],
      // a tap goes round: nothing, a cross, a flower. A finger drawn across the board sets crosses
      down(x, y, e){ cur = -1; const i = at(x, y); drag = { i, n: 0, right: e && e.button === 2 }; },
      move(x, y){ if (!drag || drag.i < 0) return; const i = at(x, y); if (i < 0 || (i === drag.i && !drag.n)) return; if (!drag.n){ drag.v = cells[drag.i] === 1 ? 0 : 1; if (cells[drag.i] !== 2) set(drag.i, drag.v); drag.n = 1; } if (cells[i] !== 2 && cells[i] !== drag.v){ set(i, drag.v); drag.n++; } },
      up(x, y){ if (!drag) return; const d = drag; drag = null; if (d.i < 0) return; if (!d.n){ if (at(x, y) !== d.i) return; set(d.i, d.right ? (cells[d.i] === 1 ? 0 : 1) : (cells[d.i] + 1) % 3); } after(); },
      key(k){ if (cur < 0){ cur = 0; return; } const x = cur % n; if (k === 'ArrowLeft') cur += x ? -1 : n - 1; else if (k === 'ArrowRight') cur += x < n - 1 ? 1 : 1 - n; else if (k === 'ArrowUp') cur = (cur + n * n - n) % (n * n); else if (k === 'ArrowDown') cur = (cur + n) % (n * n); else if (k === 'Enter' || k === ' '){ set(cur, cells[cur] === 2 ? 0 : 2); after(); } else if (k === 'x'){ set(cur, cells[cur] === 1 ? 0 : 1); after(); } },
      hint(){
        const good = new Set(sol.map((x, y) => y * n + x)), off = cells.map((v, i) => (v === 2 && !good.has(i)) || (v === 1 && good.has(i)) ? i : -1).filter(i => i >= 0);
        if (off.length){ const fl = off.some(i => cells[i] === 2); off.forEach(i => set(i, 0)); api.changed(); return fl ? 'A flower was in the wrong place. I picked it up again.' : 'One of those crosses was not right. I rubbed it out.'; }
        const f = put(), can = cells.map(v => v === 1 ? 0 : 1); for (const i of f) for (const q of Z.bedShadow(n, beds, i)) can[q] = 0; const s = Z.bedStep(n, beds, can, f, 3); if (!s) return 'You are nearly there!';
        const m = cells.join(''); if (s.put != null){ lit = { cells: Z.bedUnits(n, beds)[s.unit], at: s.put }; const line = `There is only one place left in ${unitName(s.unit)}.`; if (told === m){ const l = lit; set(s.put, 2); lit = l; after(); } told = m; return line; }
        const units = Z.bedUnits(n, beds), l = { cells: [...new Set(s.units.flatMap(u => units[u]))], no: s.no }; const line = s.why === 'room' ? `A flower ${s.no.length > 1 ? 'there' : 'on that square'} would leave no room in ${unitName(s.units[0])}.` : s.why === 'line' ? `The flower of ${unitName(s.units[0])} must be in ${unitName(s.onto[0])}, so the rest of it stays empty.` : `${s.units.map(unitName).join(' and ')} fill ${s.onto.map(unitName).join(' and ')} between them.`;
        for (const i of s.no) set(i, 1); api.changed(); lit = l; return line[0].toUpperCase() + line.slice(1);
      },
      draw(g, t){
        const now = performance.now(), d = Math.min(3, root.devicePixelRatio || 1); g.drawImage(back, ox - 10, oy - 10, back.width / d, back.height / d); const sh = shade();
        if (lit){ g.fillStyle = `rgba(255,255,255,${0.4 + (api.calm ? 0 : Math.sin(t * 5) * 0.12)})`; for (const i of lit.cells) g.fillRect(ox + i % n * c + 3, oy + Math.floor(i / n) * c + 3, c - 6, c - 6); if (!api.calm) api.wake(0.3); }
        for (let i = 0; i < n * n; i++){ const x = ox + i % n * c, y = oy + Math.floor(i / n) * c, a = api.calm ? 9 : (now - (born.get(i) || 0)) / 260;
          if (cells[i] === 1) mark(g, x, y, c, 0.62); else if (cells[i] === 0 && sh.has(i)){ g.fillStyle = 'rgba(74,53,64,.2)'; g.beginPath(); g.arc(x + c / 2, y + c / 2, Math.max(2, c * 0.07), 0, 7); g.fill(); }
          else if (cells[i] === 2){ const z = a < 1 ? 0.4 + 0.75 * Math.sin(a * 2.1) : 1, bad = clash.has(i), sway = bad && !api.calm ? Math.sin(t * 16) * 1.5 : 0; if (a < 1) api.wake(0.1); if (bad){ g.strokeStyle = '#d3305d'; g.lineWidth = 3; g.setLineDash([5, 4]); U.rr(g, x + 3, y + 3, c - 6, c - 6, 7); g.stroke(); g.setLineDash([]); if (!api.calm) api.wake(0.2); } U.put(g, flower(beds[i], 24), x + c / 2 + sway, y + c / 2, c * 0.94, { z: Math.min(1.1, z) }); }
          if (lit && lit.at === i && cells[i] !== 2){ g.strokeStyle = '#e0507f'; g.lineWidth = 3; U.rr(g, x + 3, y + 3, c - 6, c - 6, 7); g.stroke(); } if (lit && lit.no && lit.no.includes(i)){ g.strokeStyle = '#4a3540'; g.lineWidth = 2; U.rr(g, x + 4, y + 4, c - 8, c - 8, 6); g.stroke(); } }
        if (cur >= 0){ g.strokeStyle = '#e0507f'; g.lineWidth = 3; U.rr(g, ox + cur % n * c + 2, oy + Math.floor(cur / n) * c + 2, c - 4, c - 4, 6); g.stroke(); }
      },
      // the beds fill with flowers, and a few bees come
      finale(t, g){ const r = Z.rng(p.id * 31 + 5); for (let i = 0; i < n * n; i++){ const wait = 0.1 + r() * 1.1, z = Math.min(1, (t - wait) * 4), k = 0.5 + r() * 0.24, dx = (r() - 0.5) * c * 0.3, dy = (r() - 0.5) * c * 0.3; if (z <= 0 || cells[i] === 2) continue; U.put(g, flower(beds[i], 16), ox + (i % n + 0.5) * c + dx, oy + (Math.floor(i / n) + 0.5) * c + dy, c * k, { z }); }
        for (let b = 0; b < 3; b++){ const q = Math.min(t, 6) * 0.9 + b * 2.1, x = ox + c * n * (0.5 + 0.42 * Math.sin(q * 1.3 + b)), y = oy + c * n * (0.5 + 0.4 * Math.sin(q * 1.9 + b * 2)), s = Math.max(2, Math.round(c / 18)); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x, y - s * 2, s * 2, s * 2); g.fillRect(x + s * 2, y - s * 2, s, s * 2); g.fillStyle = '#ffd04a'; g.fillRect(x - s, y, s * 5, s * 3); g.fillStyle = '#4a3540'; g.fillRect(x, y, s, s * 3); g.fillRect(x + s * 2, y, s, s * 3); g.fillRect(x + s * 4, y, s, s); } },
      get spots(){ return { ox, oy, c, sol }; },
    };
    return B;
  }
  function demo(g, w, h, t){
    const n = 5, c = 27, ox = Math.round(w / 2 - c * 2.5), oy = 7; const beds = [0, 0, 1, 1, 1, 0, 2, 1, 1, 1, 0, 2, 2, 3, 1, 4, 4, 2, 3, 3, 4, 4, 4, 3, 3], s = [3, 0, 2, 4, 1].map((x, y) => y * 5 + x); ground(g, n, beds, ox, oy, c); hedges(g, n, beds, ox, oy, c, 4);
    const k = Math.min(5, Math.floor(t * 6.4)), done = s.slice(0, k), sh = new Set(); for (const i of done) for (const q of Z.bedShadow(n, beds, i)) sh.add(q); sh.forEach(i => { if (!done.includes(i)) mark(g, ox + i % n * c, oy + Math.floor(i / n) * c, c, 0.5); }); done.forEach(i => U.put(g, flower(beds[i], 24), ox + (i % n + 0.5) * c, oy + (Math.floor(i / n) + 0.5) * c, 25)); if (k < 5) U.hand(g, ox + (s[k] % n + 0.5) * c, oy + (k + 0.5) * c, (t * 6.4) % 1 > 0.6);
  }
  U.add('bed', { tint: 128, blurb: 'One flower to a row and a bed', sizes: { easy: '6 by 6', normal: '8 by 8', hard: '9 by 9' }, make, demo, long: 7,
    how: ['Every row, every column and every bed gets one flower.', 'Flowers may not touch, not even at a corner.', 'Tap once for a cross, twice for a flower. Drag to set many crosses.', 'Dots show where a flower cannot go any more.'] });
})(typeof self !== 'undefined' ? self : this);
