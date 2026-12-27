// Jam Jars: pour the top layer from jar to jar until every jar holds one kind. A layer only goes on its own kind, or into an
// empty jar. Each kind has its fruit in it, so the colours need not be told apart.
(function (root){
  'use strict';
  const U = root.ZooPuzUI, Z = root.ZooPuz, Art = root.ZooPuzArt, S = root.ZooPuzPics; if (!U) return;
  const CAP = Z.JAM.cap, SPARE = '<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><path d="M6 6h10v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM5 3h12" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const fruit = v => U.art('jam' + v, Art.JAMS[v].s, 14), hsl = (v, d = 0, a = 1) => { const [h, s, l] = S.HUES[Art.JAMS[v].c]; return `hsla(${h}, ${s}%, ${Math.max(12, Math.min(95, l + d))}%, ${a})`; };
  // one jar: its foot at (x, y) in the middle. layers from the bottom, each {v, h: how full 0 to 1}
  function jar(g, x, y, w, h, layers, o = {}){
    const r = w * 0.2, in_ = Math.max(2.5, w * 0.055), lh = (h - in_ * 1.5) / (CAP + 0.35); g.save(); g.translate(x, y); if (o.turn) { g.translate(o.side * w / 2, -h); g.rotate(o.turn); g.translate(-o.side * w / 2, h); }
    g.fillStyle = 'rgba(255,255,255,.55)'; U.rr(g, -w / 2, -h, w, h, [w * 0.1, w * 0.1, r, r]); g.fill();
    g.save(); U.rr(g, -w / 2 + in_, -h, w - in_ * 2, h - in_, [2, 2, r * 0.8, r * 0.8]); g.clip(); let up = -in_; layers.forEach(({ v, h: q = 1 }, i) => { const z = lh * q; if (z < 0.5) return; g.fillStyle = hsl(v); g.fillRect(-w / 2, up - z, w, z + 1); g.fillStyle = hsl(v, 10); g.fillRect(-w / 2, up - z, w, Math.min(z, lh * 0.16)); g.fillStyle = hsl(v, -9); g.fillRect(-w / 2, up - Math.min(z, lh * 0.12), w, Math.min(z, lh * 0.12)); if (q > 0.7) U.put(g, fruit(v), 0, up - z / 2 + lh * 0.02, lh * 0.8); up -= z; }); g.restore();
    g.strokeStyle = o.on ? '#e0507f' : 'rgba(90,70,110,.6)'; g.lineWidth = o.on ? 3 : 2; U.rr(g, -w / 2, -h, w, h, [w * 0.1, w * 0.1, r, r]); g.stroke(); g.fillStyle = 'rgba(255,255,255,.62)'; U.rr(g, -w / 2 + in_ * 1.8, -h * 0.9, w * 0.1, h * 0.62, w * 0.05); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = o.on ? '#e0507f' : 'rgba(90,70,110,.6)'; U.rr(g, -w / 2 - 2, -h - 3, w + 4, Math.max(5, h * 0.05), 3); g.fill(); g.stroke();
    if (o.lid){ const k = o.lid, z = w * 1.12, t = h * 0.13, d = -(1 - k) * h * 0.3; g.globalAlpha = k; g.translate(0, d); const v = layers[0].v; g.fillStyle = hsl(v, 12); U.rr(g, -z / 2, -h - t, z, t * 1.5, 5); g.fill(); g.save(); U.rr(g, -z / 2, -h - t, z, t * 1.5, 5); g.clip(); g.fillStyle = 'rgba(255,255,255,.75)'; const u = z / 8; for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) g.fillRect(-z / 2 + i * u, -h - t + j * t * 0.5, u, t * 0.5); g.restore(); g.strokeStyle = hsl(v, -26); g.lineWidth = 2; U.rr(g, -z / 2, -h - t, z, t * 1.5, 5); g.stroke(); g.globalAlpha = 1; }
    g.restore();
  }
  function make(api){
    const p = api.p; let moves = '', jars = Z.jarsOf(p), sel = -1, flow = null, lids = new Map(), w = 40, h = 130, spots = [], shake = [-1, 0], lit = null, cur = -1, extra = false;
    const whole = j => j.length === CAP && j.every(v => v === j[0]);
    function place(){ const n = jars.length, W = api.W, H = api.H; let best = null; for (let rows = 1; rows <= 4; rows++){ const cols = Math.ceil(n / rows), a = Math.min(74, (W - 8) / cols / 1.32), b = Math.min(a * 3.3, (H - 10) / (rows * 1.27 + 0.42)), z = Math.min(a, b / 2.35); if (!best || z > best.z) best = { rows, cols, w: z, h: Math.min(b, z * 3.3), z }; } w = best.w; h = best.h; const rh = h * 1.27, top = (H - rh * best.rows + h * 0.42) / 2; spots = jars.map((_, i) => { const r = Math.floor(i / best.cols), k = r === best.rows - 1 ? n - best.cols * r : best.cols; return [W / 2 + (i % best.cols - (k - 1) / 2) * Math.min(w * 1.42, (W - 8) / best.cols), top + rh * (r + 1) - h * 0.03]; }); }
    const hit = (x, y) => spots.findIndex(([a, b]) => Math.abs(x - a) < w * 0.68 && y < b + 10 && y > b - h * 1.22);
    // the side the pouring jar stands on: where it comes from, unless it would hang over the edge
    const sideOf = (a, b) => { const x = spots[b][0], room = h * 0.92, l = x > room, r = api.W - x > room, want = x >= spots[a][0] ? 1 : -1; return (want === 1 ? l : r) ? want : (want === 1 ? r : l) ? -want : x > api.W / 2 ? 1 : -1; };
    function pour(a, b){ const was = jars.map(j => j.slice()), v = was[a][was[a].length - 1], n = Z.jamPour(jars, a, b); if (!n) return false; moves += a.toString(36) + b.toString(36); flow = { a, b, side: sideOf(a, b), v, n, was, t0: performance.now(), dur: api.calm ? 1 : 420 + n * 70 }; sel = -1; lit = null; api.sfx('splash'); api.wake(1); if (whole(jars[b])) setTimeout(() => { if (api.st.alive()){ lids.set(b, performance.now()); api.sfx('coin'); api.wake(0.6); } }, flow.dur); api.changed();
      if (Z.jamDone(jars)) setTimeout(() => { if (Z.jamDone(jars)) api.solved(moves); }, flow.dur + 250); else if (stuck()) api.say('No jar can pour now. Undo a little, or take a spare jar.', 'shy'); return true; }
    const stuck = () => !jars.some((A, a) => A.length && !whole(A) && jars.some((B_, b) => a !== b && (!B_.length || (B_.length < CAP && B_[B_.length - 1] === A[A.length - 1]))));
    function tap(i){ if (i < 0){ sel = -1; return; } if (sel < 0){ if (jars[i].length && !whole(jars[i])){ sel = i; api.note(4, 0.07); } else if (!jars[i].length) api.say('That one is empty. Pick a jar with jam in it.'); return; } if (sel === i){ sel = -1; api.note(2, 0.05); return; } if (!pour(sel, i)){ shake = [i, performance.now()]; api.sfx('meh'); if (jars[i].length && !whole(jars[i])){ sel = i; } else sel = -1; } }
    const B = {
      hello: 'Tap a jar, then the jar to pour it into.', cheer: 'A whole shelf of jam!', long: 1.6,
      load(m){ jars = Z.jamPlay(p, m || '') || Z.jarsOf(p); moves = Z.jamPlay(p, m || '') ? m || '' : ''; extra = moves.includes('++'); sel = -1; flow = null; lit = null; lids = new Map(jars.map((j, i) => [i, whole(j) ? 1 : 0]).filter(q => q[1])); place(); }, marks: () => moves,
      resize: place, tools: [{ id: 'spare', label: 'Spare jar', icon: SPARE, off: () => extra, tap(){ jars.push([]); moves += '++'; extra = true; place(); api.changed(); api.sfx('coin'); api.say('Here is one more jar.', 'love'); } }],
      down(x, y){ cur = -1; tap(hit(x, y)); },
      key(k){ const n = jars.length; if (cur < 0){ cur = 0; return; } if (k === 'ArrowLeft') cur = (cur + n - 1) % n; else if (k === 'ArrowRight') cur = (cur + 1) % n; else if (k === 'ArrowUp' || k === 'ArrowDown'){ const x = spots[cur][0], y = spots[cur][1]; const l = spots.map((s, i) => [i, s]).filter(([, s]) => k === 'ArrowUp' ? s[1] < y - 5 : s[1] > y + 5).sort((a, b) => Math.abs(a[1][1] - y) * 9 + Math.abs(a[1][0] - x) - Math.abs(b[1][1] - y) * 9 - Math.abs(b[1][0] - x)); if (l.length) cur = l[0][0]; } else if (k === 'Enter' || k === ' ') tap(cur); },
      way: () => Z.jamSolve(jars, 60000), spot: i => [spots[i][0], spots[i][1] - h / 2],
      hint(){ const s = B.way(); if (!s) return extra ? 'I see no way on from here. Undo a few steps and try another.' : 'I see no way on from here. Undo a little, or take the spare jar.'; if (!s.length) return 'All done!'; if (lit && lit[0] === s[0][0] && lit[1] === s[0][1]){ pour(...s[0]); return 'Like this. And on we go!'; } lit = s[0]; sel = -1; return `Try the ${Art.JAMS[jars[lit[0]][jars[lit[0]].length - 1]].name} on top of the marked jar.`; },
      draw(g, t){
        const now = performance.now(), f = flow && now - flow.t0 < flow.dur ? flow : null; if (flow && !f) flow = null; if (f) api.wake(0.1); const q = f ? (now - f.t0) / f.dur : 1, tilt = q < 0.25 ? q * 4 : q > 0.8 ? (1 - q) * 5 : 1, run = Math.max(0, Math.min(1, (q - 0.2) / 0.62));
        const rows = [...new Set(spots.map(s => s[1]))]; for (const y of rows){ const xs = spots.filter(s => s[1] === y).map(s => s[0]), a = Math.min(...xs) - w * 0.85, b = Math.max(...xs) + w * 0.85; g.fillStyle = '#b98257'; U.rr(g, a, y, b - a, 9, 3); g.fill(); g.fillStyle = '#d9a878'; g.fillRect(a + 2, y + 1, b - a - 4, 3); g.fillStyle = 'rgba(90,50,30,.16)'; g.fillRect(a + 6, y + 9, b - a - 12, 5); }
        const order = jars.map((_, i) => i).sort((a, b) => (f && f.a === a ? 1 : 0) - (f && f.a === b ? 1 : 0));
        for (const i of order){
          let [x, y] = spots[i], o = {}, L = jars[i].map(v => ({ v })); if (i === shake[0] && now - shake[1] < 350 && !api.calm){ x += Math.sin((now - shake[1]) / 18) * 3; api.wake(0.1); }
          if (f && i === f.a){ const side = f.side, s = f.was[i]; L = s.map((v, k) => { const top = s.length - 1 - k; return { v, h: top < f.n ? Math.max(0, Math.min(1, top + 1 - f.n * run)) : 1 }; }); const tx = spots[f.b][0] - side * w * 0.62, ty = spots[f.b][1] - h * 0.13, z = tilt * tilt * (3 - 2 * tilt); x += (tx - x) * z; y += (ty - y) * z; o = { turn: side * 1.0 * z, side, on: true }; }
          else if (f && i === f.b){ const s = f.was[i]; L = s.map(v => ({ v })); for (let k = 0; k < f.n; k++) L.push({ v: f.v, h: Math.max(0, Math.min(1, f.n * run - k)) }); if (run > 0 && run < 1){ const side = f.side; g.fillStyle = hsl(f.v); const lh = h / (CAP + 0.35), top = y - (s.length + f.n * run) * lh, sx = x - side * w * 0.1; g.fillRect(sx - w * 0.07, y - h * 1.1, w * 0.14, top - y + h * 1.1); } }
          else if (i === sel){ y -= h * 0.09; o.on = true; if (!api.calm){ x += Math.sin(t * 5) * 1.2; api.wake(0.2); } }
          if (lit && !f && lit.includes(i)) o.on = true; const lid = lids.get(i); if (whole(jars[i]) && lid && !(f && f.b === i)) o.lid = lid === 1 || api.calm ? 1 : Math.min(1, (now - lid) / 260); jar(g, x, y, w, h, L, o);
          if (lit && !f && lit[0] === i || lit && !f && lit[1] === i){ const b = api.calm ? 0 : Math.sin(t * 5) * 3; g.fillStyle = '#e0507f'; g.beginPath(); const ay = y - h * 1.12 + b; g.moveTo(x - 9, ay - 8); g.lineTo(x + 9, ay - 8); g.lineTo(x, ay + 5); g.fill(); U.text(g, lit[0] === i ? 1 : 2, x, ay - 18, 14, '#c2476f'); if (!api.calm) api.wake(0.2); }
          if (i === cur){ g.strokeStyle = '#e0507f'; g.lineWidth = 2.5; U.rr(g, x - w * 0.62, y - h * 1.1, w * 1.24, h * 1.14, 9); g.stroke(); }
        }
      },
      finale(t, g){ jars.forEach((j, i) => { if (!j.length) return; const [x, y] = spots[i], k = Math.max(0, Math.min(1, (t - 0.1 - i * 0.07) * 2)); if (k > 0 && k < 1) { g.fillStyle = '#ffd04a'; for (let q = 0; q < 6; q++){ const a = q * 1.05 + i; g.fillRect(x + Math.cos(a) * w * k * 0.9 - 2, y - h * 0.6 + Math.sin(a) * w * k * 1.2 - 2, 4, 4); } } }); },
      end: () => ({ title: 'Every jar is sorted!' }),
    };
    return B;
  }
  function demo(g, w, h, t){
    const J = [[0, 1, 1], [1, 0, 0], [1]], W = 40, H = 104, x = [64, 140, 216], y = 138; const F = (a, b, q, v, n, s) => { const z = q < 0.3 ? q / 0.3 : q > 0.75 ? (1 - q) / 0.25 : 1, r = Math.max(0, Math.min(1, (q - 0.25) / 0.5)), sd = x[b] > x[a] ? 1 : -1; const A = s[a].map((c, k) => ({ v: c, h: s[a].length - 1 - k < n ? Math.max(0, Math.min(1, s[a].length - k - n * r)) : 1 })), B = s[b].map(c => ({ v: c })); for (let k = 0; k < n; k++) B.push({ v, h: Math.max(0, Math.min(1, n * r - k)) }); s.forEach((l, i) => { if (i !== a) jar(g, x[i], y, W, H, i === b ? B : l.map(c => ({ v: c }))); }); if (r > 0 && r < 1){ g.fillStyle = hsl(v); g.fillRect(x[b] - sd * 4 - 3, y - H * 1.3, 6, H * 0.7); } jar(g, x[a] + (x[b] - sd * W * 0.62 - x[a]) * z, y - H * 0.42 * z, W, H, A, { turn: sd * z, side: sd, on: true }); };
    const s1 = [[0], [1, 0, 0], [1, 1, 1]], s2 = [[0, 0, 0], [1], [1, 1, 1]], s3 = [[0, 0, 0], [], [1, 1, 1, 1]]; const show = (s, lid) => s.forEach((l, i) => jar(g, x[i], y, W, H, l.map(c => ({ v: c })), { lid: lid && l.length === 4 ? 1 : 0 }));
    if (t < 0.12){ show(J); U.hand(g, x[0], y - 60, t > 0.06); } else if (t < 0.34) F(0, 2, (t - 0.12) / 0.22, 1, 2, J); else if (t < 0.44){ show(s1); U.hand(g, x[1], y - 60, t > 0.4); } else if (t < 0.62) F(1, 0, (t - 0.44) / 0.18, 0, 2, s1); else if (t < 0.7){ show(s2); U.hand(g, x[1], y - 60, t > 0.66); } else if (t < 0.86) F(1, 2, (t - 0.7) / 0.16, 1, 1, s2); else show(s3, true);
  }
  U.add('jam', { tint: 14, blurb: 'Pour until every jar matches', sizes: { easy: '5 jams', normal: '7 jams', hard: '10 jams' }, make, demo, long: 8,
    how: ['Tap a jar, then tap the jar to pour it into.', 'Jam only goes on its own kind, or into an empty jar.', 'A jar with four the same gets its lid.', 'Stuck? Undo as far as you like, or take the spare jar.'] });
})(typeof self !== 'undefined' ? self : this);
