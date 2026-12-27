// Kitchen rush: her animals come to the counter and order. Things from the shelf go straight onto the tray; things that cook need a
// free ring on the stove, have a golden moment, and burn when they are forgotten. Tap a guest to hand over what they asked for.
// Who comes matters: greedy ones order more, sleepy ones wait longer, show-offs tip well and leave early. Three sittings a round,
// and between them she picks one of three helpers for the rest of the evening. The till at the end says how it went.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, spr, words } = Mi.kit, Z = root.ZooSim;
  // cook: seconds until it is ready; gold: how long it stays just right; then as long again before it burns. pay: what it brings in
  const DISH = { berries: { pay: 4 }, fruit: { pay: 4 }, fish: { cook: 4, gold: 3.4, pay: 9 }, soup: { cook: 7, gold: 5, pay: 13 }, tea: { cook: 2.6, gold: 1.9, pay: 8 }, cake: { cook: 9.5, gold: 2.8, pay: 20 }, honey: { pay: 5 }, greens: { pay: 4 } };
  const OPEN = [['berries', 1], ['fish', 1], ['fruit', 2], ['tea', 3], ['soup', 5], ['honey', 7], ['cake', 9]];
  const HELP = {
    ring: ['One more ring', 'Cook another thing at once.', 'pan'], window: ['Lower the flame', 'The golden moment lasts half as long again.', 'flame'], quick: ['A bigger fire', 'Everything cooks a quarter faster.', 'flame'], tray: ['A longer tray', 'Carry two more things.', 'trayicon'],
    calm: ['Lavender on the counter', 'Guests wait a quarter longer.', 'flowers'], tips: ['Polished spoons', 'Tips are doubled.', 'ringgold'], wash: ['A second chance', 'The next three burnt things pay half.', 'sponge'], bread: ['Bread while you wait', 'Tap a guest empty-handed to calm them, once each.', 'bread'],
  };
  const NAT = { greedy: { more: 1, wait: 1 }, sleepy: { wait: 1.35 }, showoff: { wait: 0.75, tip: 2 }, shy: { wait: 1.1, tip: 1.2 }, brave: { wait: 0.95 }, clingy: { wait: 0.9, tip: 1.3 } };
  function plan(level){
    const l = Math.min(level, 40), dishes = OPEN.filter(q => q[1] <= level).map(q => q[0]), late = Math.max(0, level - 40);
    return { dishes, fresh: OPEN.filter(q => q[1] === level).map(q => q[0]), guests: [3 + Math.floor(l / 6), 4 + Math.floor(l / 5), 5 + Math.floor(l / 5)], wait: Math.max(13, 24 - l * 0.42) - Math.min(3, late * 0.06), gap: Math.max(1.2, 4.6 - l * 0.17), size: Math.min(3.3, 1.35 + l * 0.085), angry: 3, rings: 2, tray: 3 };
  }
  Mi.dinnerPlan = plan;
  const steam = (g, x, y, t) => { for (let i = 0; i < 3; i++){ const q = (t * 0.7 + i / 3) % 1; g.globalAlpha = 0.6 * (1 - q); disc(g, '#ffffff', x + (i - 1) * 5 + Math.sin(q * 6 + i) * 1.5, y - q * 13, 1.5 + q * 1.5); } g.globalAlpha = 1; };
  const box = (g, x, y, w, h, c, edge = '#4a3540') => { px(g, edge, x + 1, y - 0.5, w - 2, h + 1); px(g, edge, x, y, w, h); px(g, edge, x - 0.5, y + 1, w + 1, h - 2); px(g, c, x + 1, y, w - 2, h); px(g, c, x, y + 1, w, h - 2); };
  const coin = () => spr('till', 9, 9, g => { disc(g, '#8a5f1c', 4.5, 4.5, 4.5); disc(g, '#ffcf5c', 4.5, 4.5, 4); disc(g, '#ffe9a8', 4, 4, 2.5); px(g, '#c98f2a', 4, 2.5, 1, 4); });

  function make(api){
    const { rng, pet, level } = api, P = plan(level), her = [pet, ...api.others()], S = { rings: P.rings, tray: P.tray, window: 1 + api.ease * 0.15, quick: 1, wait: 1 + api.ease * 0.15, tips: 1, wash: 0, bread: false };
    // what a clean, brisk evening brings in: the marks for the stars hang on it
    let back = null, W = 0, H = 0, R = {}, state = 'open', sit = 0, clock = 0, queue = [], seats = [null, null, null], tray = [], rings = [], money = 0, shown = 0, left = 0, served = 0, cross = 0, picks = [], had = [], fly = [], row = 0, focus = -1, ended = false, pays = 0, par = 0, openT = 2.2, guestN = 0, lost = 0, first = true;
    const shelf = P.dishes.filter(d => !DISH[d].cook), hot = P.dishes.filter(d => DISH[d].cook), all = shelf.concat(hot), total = P.guests.reduce((a, b) => a + b, 0);
    for (let i = 0; i < S.rings; i++) rings.push(null);
    function order(a, n){ const o = [], nat = NAT[a.nature] || {}, likes = Z.likesOf(a); let k = Math.max(1, Math.min(4, Math.floor(P.size + rng() * 1.1 - 0.35 + (nat.more || 0)))); if (n === 0 && level < 3) k = 1; while (o.length < k){ const good = all.filter(d => likes.has(d)); let d = good.length && rng() < 0.4 ? good[Math.floor(rng() * good.length)] : all[Math.floor(rng() * all.length)]; if (hot.length && !o.some(x => DISH[x].cook) && o.length === k - 1 && rng() < 0.6) d = hot[Math.floor(rng() * hot.length)]; o.push(d); } return o.sort((x, y) => all.indexOf(x) - all.indexOf(y)); }
    // the whole evening is settled now, so the marks are fair
    const evening = P.guests.map((n, s) => { let t = 0.5; const l = []; for (let i = 0; i < n; i++){ const a = her[guestN++ % her.length], want = order(a, l.length + s); l.push({ a, want, at: t, nat: NAT[a.nature] || {} }); t += P.gap * (0.75 + rng() * 0.5) + want.length * 0.9; if (level > 5 && i % 4 === 2) t -= P.gap * 0.7; } return l; });
    for (const l of evening) for (const q of l) par += q.want.reduce((v, d) => v + Math.round(DISH[d].pay * (DISH[d].cook ? 1.5 : 1)), 0) + 6 * (q.nat.tip || 1) * 1.35 * (1 + level * 0.02); const marks = [0.6, 0.87, 1.05].map(m => Math.round(par * m / 5) * 5); // everything golden and quick is about 1; the helpers can take it over that
    function resize(){
      W = api.W; H = api.H; const t = api.top, wide = W > H * 1.15, L = R = {}; L.wide = wide; L.t = t;
      const n = all.length;
      if (!wide){
        const tall = H - t; L.seatH = Math.min(150, Math.round(tall * 0.41)); L.counter = t + L.seatH; L.seats = [0, 1, 2].map(i => ({ x: Math.round((i + 0.5) * W / 3), w: W / 3 - 4 }));
        const y1 = L.counter + 12, rest = H - y1 - 6, th = Math.min(34, rest * 0.2), rh = Math.min(50, rest * 0.33); L.tray = { x: 6, y: y1, w: W - 40, h: th }; L.bin = { x: W - 30, y: y1, w: 24, h: th }; L.stove = { x: 6, y: y1 + th + 6, w: W - 12, h: rh };
        const cols = Math.min(4, Math.ceil(n / (n > 4 ? 2 : 1))), rows = Math.ceil(n / cols), sy = L.stove.y + rh + 6, sh = H - sy - 8; L.items = all.map((d, i) => { const w = (W - 12 - (cols - 1) * 4) / cols, h = Math.min(50, (sh - (rows - 1) * 4) / rows); return { d, x: 6 + (i % cols) * (w + 4), y: sy + Math.floor(i / cols) * (h + 4), w, h }; });
      } else {
        const half = Math.round(W * 0.5); L.seatH = H - t - 44; L.counter = t + L.seatH; L.seats = [0, 1, 2].map(i => ({ x: Math.round((i + 0.5) * half / 3), w: half / 3 - 4 })); L.tray = { x: 6, y: L.counter + 11, w: half - 44, h: 27 }; L.bin = { x: half - 34, y: L.counter + 11, w: 26, h: 27 };
        const x0 = half + 4, w0 = W - x0 - 6, rh = Math.min(52, (H - t - 14) * 0.42); L.stove = { x: x0, y: t + 4, w: w0, h: rh }; const sy = t + rh + 10, sh = H - sy - 6, cols = Math.min(4, Math.ceil(n / (n > 4 ? 2 : 1))), rows = Math.ceil(n / cols); L.items = all.map((d, i) => { const w = (w0 - (cols - 1) * 4) / cols, h = Math.min(50, (sh - (rows - 1) * 4) / rows); return { d, x: x0 + (i % cols) * (w + 4), y: sy + Math.floor(i / cols) * (h + 4), w, h }; });
      }
      ringBoxes(); L.cards = [0, 1, 2].map(i => wide ? { x: 8 + i * ((W - 24) / 3 + 4), y: t + 28, w: (W - 24) / 3, h: H - t - 38 } : { x: 10, y: t + 36 + i * Math.min(84, (H - t - 50) / 3), w: W - 20, h: Math.min(78, (H - t - 50) / 3 - 6) });
      back = api.layer(g => {
        // a warm room: striped wall, a window with the evening, bunting; then the counter and the kitchen's tiles
        for (let x = 0; x < W; x += 12){ px(g, '#ffe3c4', x, 0, 12, L.counter); px(g, '#ffd7b0', x, 0, 5, L.counter); } px(g, '#c98f5e', 0, L.counter - 13, W, 1); px(g, '#e8b884', 0, L.counter - 12, W, 13);
        const wx = wide ? W * 0.25 : W / 2, wy = t + 24; if (L.seatH > 100){ box(g, wx - 27, wy - 18, 54, 36, '#a47447'); px(g, '#5b6bb0', wx - 24, wy - 15, 48, 30); px(g, '#8a7cc4', wx - 24, wy - 2, 48, 9); px(g, '#f0a58c', wx - 24, wy + 5, 48, 10); disc(g, '#fff3c4', wx + 12, wy - 7, 4); for (const [a, b] of [[-18, -10], [-8, -5], [2, -11]]) px(g, '#ffffff', wx + a, wy + b, 1, 1); px(g, '#c08f5e', wx - 1, wy - 15, 2, 30); px(g, '#c08f5e', wx - 24, wy - 1, 48, 2); }
        const ew = wide ? W * 0.5 : W; for (let x = 4, i = 0; x < ew - 8; x += 12, i++){ const y = t + 2 + Math.sin(i / (ew / 12) * 3.14) * 5; px(g, '#8a5a34', x - 2, y - 0.5, 12, 0.5); for (let j = 0; j < 8; j++) px(g, ['#ff8fb0', '#8ed3f0', '#ffd166', '#8fd6a8'][i % 4], x + j / 2, y + j, 8 - j, 1); }
        const kx = wide ? Math.round(W * 0.5) : 0, ky = wide ? 0 : L.counter; for (let y = ky; y < H; y += 10) for (let x = kx; x < W; x += 10) px(g, (Math.floor(x / 10) + Math.floor(y / 10)) % 2 ? '#d8ebe4' : '#c9e2d9', x, y, 10, 10);
        const cw = wide ? kx : W; px(g, '#6b3f1c', 0, L.counter - 0.5, cw, 9); px(g, '#d99a55', 0, L.counter, cw, 8); px(g, '#f0c080', 0, L.counter, cw, 2); px(g, '#b97a3c', 0, L.counter + 6, cw, 2); if (wide) px(g, '#c98f5e', 0, L.counter + 8, cw, H); if (wide) px(g, '#8a5a34', kx - 1, 0, 2, H);
      });
    }
    function ringBoxes(){ const s = R.stove, n = S.rings, w = Math.min(50, (s.w - (n - 1) * 4) / n), x0 = s.x + (s.w - n * w - (n - 1) * 4) / 2; R.rings = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + 4), y: s.y, w, h: s.h })); }
    const inside = (b, x, y, m = 1.5) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m, mid = b => [b.x + b.w / 2, b.y + b.h / 2];
    const waitOf = q => P.wait * (0.62 + q.want.length * 0.24) * S.wait * (q.nat.wait || 1);
    const stage = r => { const D = DISH[r.d], c = D.cook * S.quick, w = D.gold * S.window; return r.t < c ? 0 : r.t < c + w ? 1 : r.t < c + w * 2 ? 2 : 3; }; // 0 cooking, 1 golden, 2 a bit dark, 3 burnt
    function take(b){ // from the shelf, or onto a ring
      const d = b.d; if (DISH[d].cook){ const i = rings.findIndex((r, j) => !r && j < S.rings); if (i < 0){ api.sfx('nope', 0.2); return api.say('No free ring', ...mid(R.stove), { c: '#b0483a' }); } rings[i] = { d, t: 0, was: 0 }; api.sfx('sizzle'); api.pop(...mid(R.rings[i]), ['#ffd166', '#ff9a4a'], 6, 30); }
      else { if (tray.length >= S.tray){ api.sfx('nope', 0.2); return api.say('The tray is full', ...mid(R.tray), { c: '#b0483a' }); } tray.push({ d, q: 1, p: 0.25 }); fly.push({ d, x: b.x + b.w / 2, y: b.y + b.h / 2, to: trayAt(tray.length - 1), k: 0 }); api.sfx('tap'); }
    }
    const trayAt = i => { const n = S.tray, w = Math.min(28, R.tray.w / n); return [R.tray.x + 4 + (i + 0.5) * w, R.tray.y + R.tray.h / 2]; };
    function lift(i){ const r = rings[i]; if (!r) return; const s = stage(r); if (s === 0){ api.say('Not yet', ...mid(R.rings[i])); return api.sfx('nope', 0.3); } if (s === 3 && !S.wash){ rings[i] = null; api.sfx('burnt'); api.pop(...mid(R.rings[i]), ['#4a3540', '#7a6a72'], 10, 40); return; } if (tray.length >= S.tray){ api.sfx('nope', 0.2); return api.say('The tray is full', ...mid(R.tray), { c: '#b0483a' }); } if (s === 3) S.wash--; tray.push({ d: r.d, q: s === 1 ? 2 : s === 2 ? 1 : 0.5, p: 0.25 }); rings[i] = null; api.sfx(s === 1 ? 'ding' : 'place'); if (s === 1) api.pop(...mid(R.rings[i]), ['#ffe07a', '#ffffff'], 8, 40); fly.push({ d: r.d, x: mid(R.rings[i])[0], y: mid(R.rings[i])[1], to: trayAt(tray.length - 1), k: 0 }); }
    function serve(i){
      const q = seats[i]; if (!q || q.gone || q.in < 0.4) return; let n = 0; for (const w of q.need){ if (w.ok) continue; const j = tray.findIndex(o => o.d === w.d); if (j < 0) continue; const o = tray.splice(j, 1)[0]; w.ok = o.q; n++; const gain = Math.round(DISH[w.d].pay * (o.q === 2 ? 1.5 : o.q)); q.pay += gain; if (o.q === 2) q.golden++; fly.push({ d: w.d, x: trayAt(j)[0], y: trayAt(j)[1], to: [R.seats[i].x, R.counter - 20], k: 0 }); }
      if (!n){ if (S.bread && !q.bread){ q.bread = true; q.left = Math.min(q.max, q.left + q.max * 0.35); api.sfx('yum'); api.say('Bread!', R.seats[i].x, R.counter - 40); return; } api.sfx('nope', 0.2); q.shake = 0.35; return; }
      api.sfx('serve', 0.1); q.eat = 0.6; q.left = Math.min(q.max, q.left + n * 1.5);
      if (q.need.every(w => w.ok)){ const quick = q.left / q.max, tip = Math.round((quick > 0.6 ? 6 : quick > 0.3 ? 3 : 1) * (q.nat.tip || 1) * S.tips * (1 + Math.min(6, row) * 0.12) * (1 + level * 0.02)); row++; money += q.pay + tip; served++; pays = Math.max(pays, row); q.gone = 0.01; q.happy = true; const X = R.seats[i].x, Y = R.counter - 50; api.good(X, Y - 10, '+' + (q.pay + tip) + (q.golden === q.need.length && q.need.length > 1 ? ' All golden!' : '')); api.burst(X, Y, 'heart', 5); for (let j = 0; j < 4; j++) fly.push({ coin: true, x: X + j * 4 - 6, y: Y + 10, to: [W - 20, api.top + 8], k: -j * 0.12 }); if (row === 5) api.giggle(q.a); tell(); }
    }
    function tell(){ const m = marks.find(x => money < x) || marks[2]; api.hint(money < marks[2] ? 'Sitting ' + (sit + 1) + ' of 3. ' + m + ' for ' + ['a', 'the second', 'the third'][marks.indexOf(m)] + ' star' : 'Three stars! Keep going.'); api.progress(money / marks[2]); }
    function leave(i){ const q = seats[i]; q.gone = 0.01; q.happy = false; cross++; row = 0; api.miss(); lost++; api.sfx('angry'); api.shake(2); api.say(q.need.some(w => w.ok) ? 'Too slow!' : 'Hmph!', R.seats[i].x, R.counter - 56, { c: '#b0483a' }); money += Math.round(q.pay * 0.3); if (cross >= P.angry && !api.gentle) return stop(false, 'Three guests walked out'); }
    function stop(won, why){ if (ended) return; ended = true; state = 'end'; api.finish({ won, stars: money >= marks[2] ? 3 : money >= marks[1] ? 2 : 1, score: money, line: won ? 'The kitchen is closed!' : why + '.', tip: cross >= P.angry ? 'Start the slow things before anybody asks for them.' : 'Golden dishes and quick service bring in the most.' }); }
    function endSitting(){
      if (sit === 2) return stop(money >= marks[0], 'Not enough in the till');
      state = 'pick'; openT = 0.35; const l = Object.keys(HELP).filter(k => !had.includes(k) && (hot.length > 1 || k !== 'wash') && !(k === 'ring' && S.rings >= 4)); picks = []; while (picks.length < 3){ const k = l.splice(Math.floor(rng() * l.length), 1)[0]; picks.push(k); } api.hint('Pick a helper for the rest of the evening.'); api.sfx('better'); focus = 0;
    }
    function choose(i){ const k = picks[i]; if (!k || openT > 0) return; had.push(k); api.sfx('card'); if (k === 'ring'){ S.rings++; rings.push(null); ringBoxes(); } if (k === 'window') S.window *= 1.5; if (k === 'quick') S.quick *= 0.75; if (k === 'tray') S.tray += 2; if (k === 'calm') S.wait *= 1.25; if (k === 'tips') S.tips *= 2; if (k === 'wash') S.wash += 3; if (k === 'bread') S.bread = true; sit++; begin(); }
    function begin(){ state = 'open'; openT = 2; clock = 0; queue = evening[sit].slice(); left = queue.length; focus = -1; api.say(['First sitting', 'Second sitting', 'The last sitting'][sit], W / 2, H * 0.36, { size: 14, life: 1.9, banner: true, c: '#c2476f' }); tell(); }
    // everything that can be tapped, for fingers, for the keys and for the tests
    const spots = () => state === 'pick' ? R.cards.map((b, i) => ({ b, f: () => choose(i) })) : state !== 'serve' && state !== 'open' ? [] : [...R.seats.map((s, i) => ({ b: { x: s.x - s.w / 2, y: R.t + 4, w: s.w, h: R.seatH }, f: () => serve(i) })), ...R.rings.map((b, i) => ({ b, f: () => lift(i) })), ...R.items.map(b => ({ b, f: () => take(b) })), { b: R.bin, f: () => { if (tray.length){ tray.pop(); api.sfx('step'); } } }];
    const tap = (x, y) => { const s = spots().find(q => inside(q.b, x, y)); if (s) s.f(); };
    // a sensible cook, for the tests: what is wanted now, soonest to leave first
    let lazy = 0;
    function bot(){
      if (state === 'pick') return openT > 0 ? null : mid(R.cards[Math.max(0, picks.findIndex(k => k === 'ring' || k === 'calm'))]); if (state !== 'serve') return null;
      const want = seats.map((q, i) => ({ q, i })).filter(o => o.q && !o.q.gone && o.q.in >= 0.4).sort((a, b) => a.q.left - b.q.left), need = []; for (const o of want) for (const w of o.q.need) if (!w.ok) need.push(w.d);
      for (const o of want){ const un = o.q.need.filter(w => !w.ok), have = un.filter(w => tray.some(x => x.d === w.d)); if (have.length && (have.length === un.length || tray.length >= S.tray)) return [R.seats[o.i].x, R.counter - 24]; }
      const have = tray.map(o => o.d), miss = need.filter(d => { const j = have.indexOf(d); if (j >= 0){ have.splice(j, 1); return false; } return true; });
      for (let i = 0; i < S.rings; i++) if (rings[i] && stage(rings[i]) >= 1 && tray.length < S.tray && (miss.includes(rings[i].d) || stage(rings[i]) > 1)) return mid(R.rings[i]);
      const on = rings.filter(Boolean).map(r => r.d), more = miss.filter(d => { if (!DISH[d].cook) return true; const j = on.indexOf(d); if (j >= 0){ on.splice(j, 1); return false; } return true; });
      const h = more.find(d => DISH[d].cook); if (h && rings.some((r, i) => !r && i < S.rings)) return mid(R.items.find(b => b.d === h)); const c = more.find(d => !DISH[d].cook); if (c && tray.length < S.tray) return mid(R.items.find(b => b.d === c)); if (tray.length >= S.tray && have.length && !want.some(o => o.q.need.some(w => !w.ok && tray.some(x => x.d === w.d)))) return mid(R.bin); return null;
    }
    return {
      resize, taps: () => true, look: () => ({ state, money, marks, cross, served, left: money + '/' + marks }),
      aid(){ if (api.t < lazy) return null; const p = bot(); if (p) lazy = api.t + (Mi.pace || 0.42); return p; },
      down(x, y){ focus = -1; tap(x, y); },
      key(c){ const l = spots(); if (!l.length) return; if (c === ' ' || c === 'Enter'){ if (focus >= 0 && l[focus]) l[focus].f(); return; } if (focus < 0 || !l[focus]){ focus = state === 'pick' ? 0 : 3 + S.rings; return; } const [a, b] = mid(l[focus].b), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[c]; let best = -1, bd = 1e9; l.forEach((q, i) => { if (i === focus) return; const [x, y] = mid(q.b), along = (x - a) * d[0] + (y - b) * d[1], off = Math.abs((x - a) * d[1]) + Math.abs((y - b) * d[0]); if (along > 4 && along + off * 2 < bd){ bd = along + off * 2; best = i; } }); if (best >= 0) focus = best; },
      update(dt){
        openT = Math.max(0, openT - dt); shown += (money - shown) * Math.min(1, dt * 6); if (first) { first = false; begin(); }
        for (const f of fly) f.k += dt * (f.coin ? 1.6 : 3.4); fly = fly.filter(f => f.k < 1); for (const o of tray) o.p = Math.max(0, o.p - dt);
        if (state === 'open' && openT <= 0.4) state = 'serve'; if (state !== 'serve' && state !== 'open') return;
        clock += dt; if (state === 'serve' && queue.length && seats.every(q => !q)) clock = Math.max(clock, queue[0].at - 0.5); // nobody stands about waiting for guests
        for (let i = 0; i < rings.length; i++){ const r = rings[i]; if (!r) continue; r.t += dt; const s = stage(r); if (s !== r.was){ r.was = s; if (s === 1){ api.sfx('ding', 0.1); } if (s === 3){ api.sfx('burnt'); } } }
        if (state !== 'serve') return;
        while (queue.length && queue[0].at <= clock && seats.some(s => !s)){ const q = queue.shift(), free = [1, 0, 2].filter(i => !seats[i]), i = free[Math.floor(rng() * free.length)], m = waitOf(q); seats[i] = Object.assign(q, { need: q.want.map(d => ({ d, ok: 0 })), max: m, left: m, in: 0, gone: 0, pay: 0, golden: 0, eat: 0, shake: 0 }); api.sfx('doorbell', 0.2); }
        for (let i = 0; i < 3; i++){ const q = seats[i]; if (!q) continue; q.in = Math.min(1, q.in + dt * 2.4); q.eat = Math.max(0, q.eat - dt); q.shake = Math.max(0, q.shake - dt); if (q.gone){ q.gone += dt; if (q.gone > (q.happy ? 1.1 : 0.7)){ seats[i] = null; left--; } } else if (q.in >= 1){ q.left -= dt; if (q.left <= 0) leave(i); if (ended) return; } }
        if (!left) endSitting();
      },
      draw(g){
        const t = api.t; api.lay(g, back); const big = Math.min(1.2, api.big);
        // guests, behind the counter
        const wide = R.wide, gs = Math.max(1, Math.floor(Math.min((R.seatH - 46) / 30, R.seats[0].w / 30) * 2) / 2);
        R.seats.forEach((s, i) => { const q = seats[i]; if (!q) return; const inn = 1 - (1 - q.in) * (1 - q.in), out = q.gone ? Math.min(1, q.gone / 0.7) : 0, y = R.counter + 2 + (1 - inn) * 60 + (q.happy ? 0 : out * 60), mad = q.left / q.max < 0.3 && !q.gone;
          g.save(); g.beginPath(); g.rect(0, 0, W, R.counter); g.clip(); api.animal(g, q.a, s.x + (mad || q.shake > 0 ? Math.sin(t * 40) * 1 : 0), y, { s: gs, shadow: false, mood: q.gone ? q.happy ? 'joyful' : 'angry' : q.eat > 0 ? 'happy' : q.shake > 0 ? 'disgusted' : mad ? 'annoyed' : q.left / q.max < 0.6 ? 'bored' : 'hungry', frame: q.eat > 0 || q.happy && q.gone ? 2 : mad ? 0 : undefined, hop: q.happy && q.gone ? Math.abs(Math.sin(q.gone * 9)) * 8 : 0 }); g.restore();
          if (q.in < 1 || q.gone) return; const n = q.need.length, cols = Math.min(2, n), rows = Math.ceil(n / cols), ic = Math.min(17, (s.w - 6) / 2 - 2), bw = Math.max(30, cols * (ic + 2) + 6), bh = rows * (ic + 1) + 10, by = Math.max(R.t + 2, R.counter - 29 * gs - bh + 2), bx = s.x - bw / 2; api.bubble(g, bx, by, bw, bh);
          q.need.forEach((w, j) => { const X = bx + 3 + (j % cols + 0.5) * ((bw - 6) / cols), Y = by + 2.5 + (Math.floor(j / cols) + 0.5) * (ic + 1); if (w.ok) g.globalAlpha = 0.25; put(g, w.d, X, Y, ic); g.globalAlpha = 1; if (w.ok){ px(g, '#3f9f5c', X - 3, Y, 2, 2); px(g, '#3f9f5c', X - 2, Y + 1, 2, 2); px(g, '#3f9f5c', X - 1, Y, 2, 1.5); px(g, '#3f9f5c', X, Y - 1.5, 2, 2); px(g, '#3f9f5c', X + 1.5, Y - 3, 2, 2); } });
          const v = q.left / q.max, c = v > 0.6 ? '#5fbf7a' : v > 0.3 ? '#f0ab1f' : '#e85d75'; px(g, '#4a3540', bx + 3, by + bh - 6, bw - 6, 4); px(g, '#eadfd0', bx + 3.5, by + bh - 5.5, bw - 7, 3); px(g, c, bx + 3.5, by + bh - 5.5, (bw - 7) * Math.max(0, v), 3);
        });
        const cw = wide ? Math.round(W * 0.5) : W; px(g, '#6b3f1c', 0, R.counter - 0.5, cw, 9); px(g, '#d99a55', 0, R.counter, cw, 8); px(g, '#f0c080', 0, R.counter, cw, 2); px(g, '#b97a3c', 0, R.counter + 6, cw, 2);
        // the tray and the bin
        const T = R.tray, sw = Math.min(28, T.w / S.tray); box(g, T.x, T.y, sw * S.tray + 8, T.h, '#c9d2dc'); px(g, '#e8eef4', T.x + 1, T.y + 1, sw * S.tray + 6, 1.5); for (let i = 0; i < S.tray; i++){ const [x, y] = trayAt(i); disc(g, '#a9b6c4', x, y + 0.5, Math.min(12, sw / 2 - 1), Math.min(11, T.h / 2 - 3)); disc(g, '#ffffff', x, y, Math.min(12, sw / 2 - 1), Math.min(11, T.h / 2 - 3)); disc(g, '#eef2f6', x, y, Math.min(9, sw / 2 - 4), Math.min(8, T.h / 2 - 6)); const o = tray[i]; if (o && o.p <= 0){ put(g, o.d, x, y, Math.min(19, T.h - 6)); if (o.q === 2) put(g, 'ringgold', x + 8, y - 7, 7); } }
        const b = R.bin; box(g, b.x, b.y, b.w, b.h, '#b9a7c9'); put(g, 'bin', b.x + b.w / 2, b.y + b.h / 2, Math.min(18, b.h - 5));
        // the stove
        const s = R.stove; R.rings.forEach((r, i) => { const o = rings[i], X = r.x + r.w / 2, Y = r.y + r.h / 2 - 3, st = o ? stage(o) : -1; box(g, r.x, r.y, r.w, r.h, st === 1 ? '#fff0b8' : '#5b5566'); if (st !== 1) px(g, '#716a80', r.x + 1, r.y + 1, r.w - 2, 1.5); const q = Math.min(r.w, r.h) * 0.4; disc(g, '#2e2a38', X, Y + 2, q + 1, q * 0.85 + 1); if (o) for (let j = 0; j < 9; j++){ const a = j / 9 * 6.283; px(g, Math.floor(t * 10 + j) % 2 ? '#ffb347' : '#ff7a3c', X + Math.cos(a) * (q + 1.5) - 1, Y + 2 + Math.sin(a) * (q * 0.85 + 1.5) - 1, 2, 2); } disc(g, '#8d95a6', X, Y + 1, q, q * 0.85); disc(g, '#4b4858', X, Y + 0.5, q - 1.5, q * 0.85 - 1.5);
          if (o){ put(g, o.d, X + (st === 0 && !api.calm ? Math.sin(t * 22) * 0.5 : 0), Y, q * 1.55); if (st >= 2){ g.globalAlpha = st === 3 ? 0.72 : 0.3; disc(g, '#2a1a16', X, Y, q * 0.72, q * 0.62); g.globalAlpha = 1; } if (st === 1){ steam(g, X, Y - 8, t); }
            const D = DISH[o.d], c = D.cook * S.quick, w = D.gold * S.window, full = c + w * 2, L = r.w - 8, by = r.y + r.h - 6; px(g, '#2e2a38', r.x + 4, by, L, 4); px(g, '#8ecae6', r.x + 4.5, by + 0.5, (L - 1) * c / full, 3); px(g, '#ffd23f', r.x + 4.5 + (L - 1) * c / full, by + 0.5, (L - 1) * w / full, 3); px(g, '#e85d75', r.x + 4.5 + (L - 1) * (c + w) / full, by + 0.5, (L - 1) * w / full, 3); const m = r.x + 4 + L * Math.min(1, o.t / full); px(g, '#ffffff', m - 1, by - 1.5, 2, 7); px(g, '#2e2a38', m - 1.5, by - 1.5, 0.5, 7); px(g, '#2e2a38', m + 1, by - 1.5, 0.5, 7); if (st === 3) words(g, 'Burnt', X, Y, 8 * big, '#b0483a'); else if (st === 1 && Math.floor(t * 4) % 2) words(g, 'Now!', X, r.y + 5, 7.5 * big, '#a06a12'); } });
        // what there is to cook with
        for (const b of R.items){ const D = DISH[b.d]; box(g, b.x, b.y, b.w, b.h, D.cook ? '#ffe1cf' : '#fffaf0'); px(g, '#ffffff', b.x + 1, b.y + 1, b.w - 2, 1.5); put(g, b.d, b.x + b.w / 2, b.y + b.h / 2 - (b.h > 30 ? 3 : 0), Math.min(24, b.h - (b.h > 30 ? 13 : 5), b.w - 8)); if (b.h > 30) words(g, D.cook ? 'cook' : 'take', b.x + b.w / 2, b.y + b.h - 6, 6.5 * big, D.cook ? '#b0583a' : '#6b8a5a'); }
        for (const f of fly){ if (f.k < 0) continue; const k = f.k * f.k * (3 - 2 * f.k), X = f.x + (f.to[0] - f.x) * k, Y = f.y + (f.to[1] - f.y) * k - Math.sin(k * 3.14) * 14; put(g, f.coin ? coin() : f.d, X, Y, f.coin ? 8 : 17); }
        // the till, walkouts and how long the queue is
        const tx = wide ? Math.round(W * 0.5) - 26 : W - 26; put(g, coin(), tx - 9, api.top + 7, 9); words(g, String(Math.round(shown)), tx + 8, api.top + 7.5, 10 * big, '#8a5f1c'); for (let i = 0; i < P.angry; i++){ const x = 9 + i * 10; put(g, i < P.angry - cross ? 'plateok' : 'plateno', x, api.top + 7, 9); } if (queue.length) words(g, queue.length + ' to come', wide ? W * 0.25 : W / 2, api.top + (R.seatH > 100 ? 48 : 10), 6.5 * big, '#8a5f3c');
        if (focus >= 0 && state !== 'pick'){ const q = spots()[focus]; if (q){ const b = q.b; for (const [x, y, w, h] of [[b.x - 2, b.y - 2, b.w + 4, 1.5], [b.x - 2, b.y + b.h + 0.5, b.w + 4, 1.5], [b.x - 2, b.y - 2, 1.5, b.h + 4], [b.x + b.w + 0.5, b.y - 2, 1.5, b.h + 4]]) px(g, '#ff5d8f', x, y, w, h); } }
        if (state === 'pick'){ g.globalAlpha = 0.6; px(g, '#3c1e2d', 0, 0, W, H); g.globalAlpha = 1; words(g, 'Pick a helper', W / 2, api.top + (wide ? 14 : 20), 13 * big, '#c2476f'); R.cards.forEach((b, i) => { const [name, what, art] = HELP[picks[i]]; box(g, b.x, b.y, b.w, b.h, focus === i ? '#fff3c4' : '#fffaf0'); px(g, '#ffb3c6', b.x + 1, b.y + 1, b.w - 2, 2.5); const ax = wide ? b.x + b.w / 2 : b.x + 24, ay = wide ? b.y + 24 : b.y + b.h / 2; disc(g, '#ffe5ec', ax, ay, 17); put(g, art, ax, ay, 24); const tx = wide ? b.x + b.w / 2 : b.x + 46 + (b.w - 50) / 2, tw = wide ? b.w - 8 : b.w - 52; words(g, name, tx, wide ? b.y + 50 : b.y + b.h * 0.27, 8.5 * Math.min(1.05, api.big)); wrap(g, what, tx, wide ? b.y + 62 : b.y + b.h * 0.5, tw, 7 * Math.min(1.1, api.big)); }); }
        else if (level === 1 && !api.over && sit === 0){ const p = bot(); if (p) api.hand(g, p[0], p[1]); }
      },
    };
  }
  function wrap(g, text, x, y, w, size){ g.font = `800 ${size}px Geist, system-ui, sans-serif`; const l = []; let s = ''; for (const q of text.split(' ')){ if (s && g.measureText(s + ' ' + q).width > w){ l.push(s); s = q; } else s = s ? s + ' ' + q : q; } l.push(s); l.forEach((q, i) => words(g, q, x, y + i * size * 1.3, size, '#6b5560')); }
  Mi.kit.wrap = wrap; Mi.kit.box = box;
  Mi.add('dinner', { blurb: 'Cook, carry, serve. Mind the stove.', tune: 'mini-dinner', make,
    news: n => n === 1 ? 'The first evening. Berries from the shelf, fish from the stove.' : ({ fruit: 'New on the menu: apples.', tea: 'New on the menu: tea. Quick to make, quick to spoil.', soup: 'New on the menu: soup. Slow, but patient.', honey: 'New on the menu: honey.', cake: 'New on the menu: cake. Slow, dear and easily burnt.' })[plan(n).fresh[0]] || `${plan(n).guests.reduce((a, b) => a + b, 0)} guests tonight, and they are ${n > 20 ? 'in a great hurry' : n > 10 ? 'in a hurry' : 'fairly patient'}.`,
    goals: () => ['Fill the till, and keep the guests', 'A good evening', 'The evening they will talk about'],
    pic(g){ for (let x = 0; x < 48; x += 8){ px(g, '#ffe3c4', x, 0, 8, 20); px(g, '#ffd7b0', x, 0, 3, 20); } px(g, '#d99a55', 0, 18, 48, 4); px(g, '#f0c080', 0, 18, 48, 1); px(g, '#c9e2d9', 0, 22, 48, 10); put(g, 'soup', 12, 11, 15); put(g, 'cake', 36, 10, 15); disc(g, '#4b4858', 24, 25, 9, 6); put(g, 'fish', 24, 24, 13); } });
})(typeof self !== 'undefined' ? self : this);
