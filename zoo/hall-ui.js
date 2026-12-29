// The mess hall on the page: the building in the yard, the way in, one short cooking game in four steps by hand, and the supper itself.
//   pick     three baskets of six go into the pot (which animals would love it is counted for her)
//   chop     the food slides under the knife: tap when a line is below it
//   stir     the soup bubbles here and there: stir there before it catches
//   pour     hold to pour, let go at the gold line, for four of the animals; the others help themselves
// Then she rings the bell, the server feeds everybody (zoo/hall.js decides), and the whole zoo comes in, sits down and eats, each in its own way.
// Nothing runs before her first touch in a step, and nothing can be lost: a poor pot still feeds everyone. window.ZooHall:
//   init(hooks), active(), open(), close(), walk(), tap(x, y, view), things(...), glow, card(ids) for the map, run() and aid() for the tests
(function (root){
  'use strict';
  const U = {}, Z = root.ZooSim, R = Z && Z.Hall, A = root.ZooHallArt, M = root.ZooMusic, Mi = root.ZooMini; if (!R || !A || !Mi) return;
  const { px, disc, put, words, esc, wait } = Mi.kit, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), big = () => root.ZooSettings && root.ZooSettings.big ? root.ZooSettings.big() : 1;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), T = 16, paused = () => !!(root.ZooScenes && root.ZooScenes.active());
  const HX = 236, HY = -64, DOOR = { x: HX + 46, y: 28 }; // the building in the yard: its left top corner, and where one stands to go in
  let H = null, el = null, cv = null, g = null, W = 195, Hh = 422, k = 2, dpr = 1, raf = 0, last = 0, t = 0, on = false, part = null, step = '', slid = 1, me = null, bits = [], says = [], notes = 0, sending = false, table = null;
  const q = s => el.querySelector(s), S = () => H.state(), nameOf = a => a.name || Z.kindName(a), alive = () => S().animals.filter(a => a.alive), sfx = (n, gap = 0.06) => { const at = performance.now(); if (at - (called[n] || -1e9) < gap * 1000) return; called[n] = at; M.sfx(n); }, called = {};
  const SCALE = ['D4', 'E4', 'F#4', 'A4', 'B4', 'D5', 'E5'], note = i => { if (M.note) M.note(SCALE[Math.min(SCALE.length - 1, i)], 0.4, 0.07); };
  const mixOf = (picks, k = 1) => { const c = [A.LIQUID, ...picks.map(f => A.TINT[f])].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), w = c.map((_, i) => i ? 0.5 * k : 1), n = w.reduce((a, b) => a + b, 0); let [r, gr, b] = [0, 1, 2].map(i => c.reduce((v, x, j) => v + x[i] * w[j], 0) / n / 255); // three colours together go to mud: the soup keeps their hue and gets its warmth back
    const hi = Math.max(r, gr, b), lo = Math.min(r, gr, b), d = hi - lo || 0.001, l = (hi + lo) / 2, h = hi === r ? ((gr - b) / d + 6) % 6 : hi === gr ? (b - r) / d + 2 : (r - gr) / d + 4, sat = Math.max(d / (1 - Math.abs(2 * l - 1) + 0.001), Math.min(0.68, 0.3 + 0.3 * k)), L = l * 0.4 + 0.39, C2 = (1 - Math.abs(2 * L - 1)) * Math.min(1, sat); return '#' + [0, 8, 4].map(q => { const z = (q + h * 2) % 12; return Math.round(255 * (L - C2 / 2 * Math.max(-1, Math.min(z - 3, 9 - z, 1)))).toString(16).padStart(2, '0'); }).join(''); };
  const inside = (b, x, y, m = 3) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m, lay = (g, c, x, y, z = 1) => g.drawImage(c, Math.round(x * 2) / 2, Math.round(y * 2) / 2, c.lw * z, c.lh * z);

  // ---------- small things in the air ----------
  const say = (text, x, y, o = {}) => says.push({ text, x, y, t: 0, life: o.life || 1, size: (o.size || 9) * big(), c: o.c || '#c2476f' });
  function puff(kind, x, y, n, o = {}){ if (calm()) n = Math.min(n, 3); for (let i = 0; i < n && bits.length < 120; i++) bits.push({ kind, x: x + (Math.random() - 0.5) * (o.w || 6), y, vx: (Math.random() - 0.5) * (o.v || 30), vy: -(o.up || 30) * (0.6 + Math.random() * 0.6), t: 0, life: (o.life || 0.8) * (0.7 + Math.random() * 0.6), c: (o.c || ['#ffffff'])[i % (o.c || [1]).length], g: o.g == null ? 90 : o.g }); }
  function drawBits(dt){
    for (const b of bits){ b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; const a = cl((1 - b.t / b.life) * 1.8, 0, 1); g.globalAlpha = b.kind === 'steam' ? a * 0.45 : a; if (b.kind === 'heart') lay(g, A.heart(), b.x - 4.5, b.y - 4.5); else if (b.kind === 'steam') disc(g, '#ffffff', b.x, b.y, 1.5 + b.t * 3); else px(g, b.c, b.x, b.y, 1.5, 1.5); }
    g.globalAlpha = 1; bits = bits.filter(b => b.t < b.life);
    for (const o of says){ o.t += dt; const p = o.t / o.life; g.globalAlpha = cl(Math.min(o.t * 12, (1 - p) * 4), 0, 1); g.font = `800 ${o.size}px Geist, system-ui, sans-serif`; const half = Math.min(W / 2 - 2, g.measureText(o.text).width / 2 + 4); words(g, o.text, cl(o.x, half, W - half), o.y - (calm() ? 0 : 10 * (1 - (1 - p) * (1 - p))), o.size, o.c); }
    g.globalAlpha = 1; says = says.filter(o => o.t < o.life);
  }
  // an animal, its feet at x, y, s times its own size. o: {mood, side: walking (a number of steps), flip, blink, breath, dy}
  function pet(a, x, y, s, o = {}){
    const w = [32, 36, 40][a.stage] * s, size = cl(w * k * dpr, 24, 720); let im;
    if (root.ZooHD) im = root.ZooHD.canvas(a.genes, a.stage, 0, { px: size, mood: o.mood || 'happy', pose: o.side != null ? 'side' : 'front', frame: o.side != null ? Math.floor(o.side) % 8 : 0, blink: !!o.blink, breath: !!o.breath, plain: true }); else im = root.ZooArt.look(a.genes, a.stage, o.blink ? 2 : 0, false, size, o.mood);
    g.save(); g.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2); if (o.flip) g.scale(-1, 1); if (o.turn && !calm()){ g.translate(0, -w * 0.4); g.rotate(o.turn); g.translate(0, w * 0.4); } root.ZooArt.put(g, im, -w / 2, -w * 0.93, w); g.restore();
  }
  const top = () => Math.ceil(q('.mini-top').getBoundingClientRect().bottom / k) + 2;
  const hint = s => { const e = q('#hallHint'); if (e.textContent !== s) e.textContent = s; }, bar = v => { q('#hallBar').style.width = Math.round(cl(v, 0, 1) * 100) + '%'; };
  const hand = (x, y) => { if (part.touched) return; put(g, Mi.kit.hand ? Mi.kit.hand() : 'paw', x, y + (calm() ? 0 : Math.sin(t * 5) * 2)); };

  // ---------- the four steps ----------
  const ORDER = ['pick', 'chop', 'stir', 'pour', 'bell'];
  const PARTS = {
    pick(){
      const pets = alive(), love = R.POT.map(f => pets.filter(a => Z.likesOf(a).has(f)).length), picks = []; let boxes = [], z = 1, done = 0, y0 = 0;
      const would = () => pets.filter(a => picks.some(f => Z.likesOf(a).has(f))).length;
      function tell(){ const n = R.TAKE - picks.length; hint(!picks.length ? 'Pick three things for the pot.' : n ? `${n === 1 ? 'One' : 'Two'} more. ${would()} of ${pets.length} would love it.` : `${would()} of ${pets.length} will love it.`); bar(picks.length / 3 * 0.12); }
      function size(){ y0 = top(); const room = Hh - y0 - 8, cols = W > Hh ? (room < 190 ? 6 : 3) : W >= 180 ? 2 : 2, rows = 6 / cols; z = Math.min((W - 6) / cols / 47, room / rows / 58) >= 2 ? 2 : 1; const cw = Math.min((W - 8) / cols, 60 * z), ch = Math.min(room / rows, 66 * z), x0 = (W - cw * cols) / 2, yy = y0 + (room - ch * rows) / 2; boxes = R.POT.map((f, i) => ({ f, x: x0 + (i % cols) * cw + 2, y: yy + Math.floor(i / cols) * ch + 2, w: cw - 4, h: ch - 4 })); }
      function take(i){ if (done) return; const f = R.POT[i], j = picks.indexOf(f); if (j >= 0){ picks.splice(j, 1); sfx('drop'); return tell(); } if (picks.length >= R.TAKE) return; picks.push(f); sfx('merge'); note(picks.length); const b = boxes[i]; puff('dot', b.x + b.w / 2, b.y + b.h * 0.4, 8, { c: [A.TINT[f], '#ffffff'] }); tell(); if (picks.length === R.TAKE){ done = 0.01; me.picks = R.POT.filter(x => picks.includes(x)); sfx('better'); } }
      return { size, start: tell, key(c){ if (c >= '1' && c <= '6') take(+c - 1); }, down(x, y){ const i = boxes.findIndex(b => inside(b, x, y, 0)); if (i >= 0) take(i); },
        update(dt){ if (done && (done += dt) > 1.7 && !sending) cook(); },
        draw(g){ lay(g, A.kitchen(W, Hh, y0), 0, 0); for (const [i, b] of boxes.entries()){ const is = picks.includes(b.f), up = is && !calm() ? Math.sin(t * 4 + i) * 1 - 2 : is ? -2 : 0, X = b.x + b.w / 2; g.globalAlpha = done && !is ? 0.35 : 1; if (is){ g.globalAlpha = 0.8; disc(g, '#fff6d8', X, b.y + 24 * z, 27 * z, 22 * z); g.globalAlpha = 1; } lay(g, A.basket(b.f, is), X - 23 * z, b.y + up, z); words(g, Z.FOODS.find(o => o.id === b.f).name.replace('Crunchy bugs', 'Bugs'), X - 8, b.y + 41 * z + 5.5, 8 * Math.min(1.2, big()), '#4a3540'); lay(g, A.heart(), X + 14, b.y + 41 * z + 1.5); words(g, String(love[i]), X + 27, b.y + 41 * z + 5.5, 8 * Math.min(1.2, big()), '#c2476f'); g.globalAlpha = 1; } if (done){ const text = R.SOUPS[R.keyOf(picks)][0], s = 13 * Math.min(1.2, big()); g.font = `800 ${s}px Geist, system-ui, sans-serif`; const w = Math.min(W - 8, g.measureText(text).width + 22), y = y0 + (Hh - y0) * 0.46; g.globalAlpha = cl(done * 6, 0, 1); box(W / 2 - w / 2, y - s, w, s * 2); g.fillStyle = '#c2476f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, y); g.globalAlpha = 1; } },
        aid(){ if (done) return null; const f = R.POT.map((f, i) => [love[i], i]).filter(o => !picks.includes(R.POT[o[1]])).sort((a, b) => b[0] - a[0])[0], b = boxes[f[1]]; return [b.x + b.w / 2, b.y + b.h / 2]; } };
    },
    chop(){
      const V = [32, 37, 42], L = 100, MARKS = [20, 40, 60, 80]; let n = 0, x = 0, cuts = [], hit = [], extra = 0, sum = 0, kn = 9, gone = 0, y0 = 0, by = 0, bh = 58, py = 0, z = 1, fly = [], row = 0, pot = [0, 0];
      const f = () => me.picks[n]; function begin(){ x = 14; cuts = []; hit = []; gone = 0; }
      function size(){ y0 = top(); const room = Hh - y0; z = room > 300 ? 2 : 1; by = y0 + Math.max(24, room * (z === 2 ? 0.3 : 0.24)); py = Math.min(Hh - 6, by + bh + (z === 2 ? 128 : 78)); pot = [W / 2, py]; }
      function cut(){
        part.touched = true; if (gone || n > 2) return; kn = 0; const c = -x; if (c < 3 || c > L - 3){ sfx('board'); return; }
        const m = MARKS.filter(q => !hit.includes(q)).sort((a, b) => Math.abs(a - c) - Math.abs(b - c))[0], d = m == null ? 99 : Math.abs(m - c), ease = me.ease ? 1.35 : 1; if (cuts.some(q => Math.abs(q - c) < 3)) return sfx('board');
        cuts.push(c); cuts.sort((a, b) => a - b); sfx('tapwood', 0.03); sfx('board', 0.03); puff('dot', W / 2, by + 26, 5, { c: [A.TINT[f()], '#ffffff'], up: 24 });
        if (d <= 2.7 * ease){ hit.push(m); sum += 1; row++; note(Math.min(6, row - 1)); if (row % 4 === 0) say(['Even!', 'Lovely!', 'Perfect!'][(row / 4 - 1) % 3], W / 2, by - 8); } else if (d <= 6.5 * ease){ hit.push(m); sum += 0.62; row = 0; } else { row = 0; if (d < 10.5){ hit.push(m); sum += 0.2; } else extra++; }
        bar(0.12 + (n * 4 + hit.length) / 12 * 0.28);
      }
      return { size, start(){ begin(); hint('Tap when a line is under the knife.'); }, down: cut, key(c){ if (c === ' ' || c === 'Enter') cut(); },
        update(dt){
          kn += dt; if (n > 2){ gone += dt; if (gone > 0.9){ me.cut = Math.round(cl(sum / 12 * 100 - extra * 4, 0, 100)); go('stir'); } return; }
          if (gone){ gone += dt; if (gone > 0.35 && !fly.length && !part.off){ part.off = true; const e = [0, ...cuts, L]; for (let i = 0; i < e.length - 1; i++) fly.push({ f: f(), a: e[i], b: e[i + 1], x: W / 2 + x + e[i] - (e.length - 2 - i) * 2.5, y: by + 16, t: -i * 0.07, p: false }); }
            for (const o of fly){ o.t += dt; if (o.t > 0.42 && !o.p){ o.p = true; sfx('drop', 0.03); puff('dot', pot[0], pot[1] - 34 * z, 3, { c: [A.LIQUID, '#ffffff'], up: 34 }); } } if (part.off && fly.every(o => o.p)){ fly = []; part.off = false; n++; if (n > 2){ gone = 0.01; sfx('ding'); } else begin(); } return; }
          if (!part.touched && x <= -MARKS[0]) x = -MARKS[0]; else x -= V[n] * (me.ease ? 0.85 : 1) * dt; // the very first line waits under the knife for her
          if (x < -L - 6) gone = 0.01;
        },
        draw(g){
          lay(g, A.kitchen(W, Hh, y0), 0, 0); const bw = Math.min(W - 10, 230); lay(g, A.potSide(Math.floor(t * 4) % 2), pot[0] - 26 * z, pot[1] - 44 * z, z); disc(g, mixOf(me.picks.slice(0, n), 1), pot[0], pot[1] - 31.4 * z, 17 * z, 2.8 * z); lay(g, A.board(Math.round(bw), bh), (W - bw) / 2, by);
          if (n < 3 && !part.off){ const src = A.long(f()), e = [0, ...cuts, L]; for (let i = 0; i < e.length - 1; i++){ const a = e[i], b = e[i + 1], X = W / 2 + x + a - (e.length - 2 - i) * 2.5; if (X > W || X + b - a < 0) continue; g.drawImage(src, Math.round(a * 2), 0, Math.max(1, Math.round((b - a) * 2)), 52, Math.round(X * 2) / 2, by + 16, Math.round((b - a) * 2) / 2, 26); } }
          for (const o of fly){ const p = cl(o.t / 0.42, 0, 1); if (o.p) continue; const w = o.b - o.a, X = o.x + (pot[0] - w / 2 - o.x) * p, Y = o.y + (pot[1] - 44 * z - o.y) * p - Math.sin(p * Math.PI) * 26; g.drawImage(A.long(o.f), Math.round(o.a * 2), 0, Math.max(1, Math.round(w * 2)), 52, Math.round(X), Math.round(Y), w, 26); }
          for (let y = by + 6; y < by + bh - 8; y += 4) px(g, 'rgba(122,59,70,0.35)', W / 2 - 0.25, y, 0.5, 2); const down = kn < 0.06 ? kn / 0.06 : kn < 0.2 ? 1 - (kn - 0.06) / 0.14 : 0, ky = by - 46 + down * 18; lay(g, A.knife(), W / 2 - 4, ky); if (!part.touched) hand(W / 2 + 22, by + 50);
        },
        aid(){ if (n > 2 || gone) return null; const m = MARKS.find(q => !hit.includes(q) && -x <= q + 4); return m != null && -x >= m - 0.9 ? [W / 2, by + 30] : null; } };
    },
    stir(){
      const N = 7, bitsIn = []; let y0 = 0, cx = 0, cy = 0, rx = 60, ry = 47, spoon = [0, 0], want = null, spots = [], made = 0, saved = 0, marks = 0, next = 0.2, spin = 0, turn = 0, out = 0, burnt = [], keys = {};
      for (const [j, f] of me.picks.entries()) for (let i = 0; i < 6; i++){ const a = (i * 3 + j) / 18 * 6.283 * 3.4, r = 0.25 + ((i * 7 + j * 5) % 10) / 16; bitsIn.push({ f, i, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0 }); }
      function size(){ y0 = top(); const room = Hh - y0; rx = Math.round(Math.min(W / 2 - 26, (room - 44) / 2 / 0.8, 120)); ry = Math.round(rx * 0.8); cx = W / 2; cy = y0 + room * 0.48; spoon = [cx + rx * 0.3, cy + ry * 0.4]; }
      const spotAt = o => [cx + o.x * rx, cy + o.y * ry];
      function make(){ made++; let x, y, d = 0; do { const a = me.rng() * 6.283, r = 0.3 + me.rng() * 0.42; x = Math.cos(a) * r; y = Math.sin(a) * r; } while (d++ < 9 && spots.some(o => Math.hypot(o.x - x, o.y - y) < 0.55)); spots.push({ x, y, heat: 0.3, t: 0, n: made }); }
      function move(x, y){ const e = Math.hypot((x - cx) / (rx * 0.9), (y - cy) / (ry * 0.9)), m = e > 1 ? 1 / e : 1; want = [cx + (x - cx) * m, cy + (y - cy) * m]; }
      return { size, start(){ hint('Stir wherever it bubbles.'); }, down(x, y){ part.touched = true; part.held = true; move(x, y); }, move(x, y, id, kind){ if (part.held || kind === 'mouse' && part.touched) move(x, y); }, up(){ part.held = false; },
        key(c, off){ keys[c] = !off; if (!off) part.touched = true; },
        update(dt){
          const kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), kyy = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0); if (kx || kyy) move(spoon[0] + kx * 14 + Math.sin(t * 14) * 5, spoon[1] + kyy * 14 + Math.cos(t * 14) * 5); else if (keys[' ']) move(spoon[0] + Math.sin(t * 14) * 8, spoon[1] + Math.cos(t * 14) * 8);
          const was = spoon.slice(); if (want){ const m = Math.min(1, dt * 18); spoon[0] += (want[0] - spoon[0]) * m; spoon[1] += (want[1] - spoon[1]) * m; } const vx = (spoon[0] - was[0]) / Math.max(dt, 0.001), vy = (spoon[1] - was[1]) / Math.max(dt, 0.001), v = Math.hypot(vx, vy); if (v > 40) sfx('soup', 0.7);
          const ux = (spoon[0] - cx) / rx, uy = (spoon[1] - cy) / ry; spin += (ux * vy / ry - uy * vx / rx) * dt * 2.2; spin *= Math.exp(-dt * 0.9); spin = cl(spin, -2.6, 2.6); turn += spin * dt;
          for (const b of bitsIn){ const dx = b.x - ux, dy = b.y - uy, d = Math.hypot(dx, dy); if (d < 0.32 && v > 4){ const p = (1 - d / 0.32) * dt * 5; b.vx += vx / rx * p + dx * p * 2; b.vy += vy / ry * p + dy * p * 2; } b.vx += (-b.y * spin - b.vx) * dt * 2.4; b.vy += (b.x * spin - b.vy) * dt * 2.4; b.x += b.vx * dt; b.y += b.vy * dt; const r = Math.hypot(b.x, b.y); if (r > 0.86){ b.x *= 0.86 / r; b.y *= 0.86 / r; const o = (b.vx * b.x + b.vy * b.y) / 0.74; if (o > 0){ b.vx -= b.x * o * 1.3; b.vy -= b.y * o * 1.3; } } }
          if (out){ out += dt; if (out > 1.1){ me.stir = Math.round(marks / N * 100); go('pour'); } return; }
          if (!part.touched){ if (!spots.length) make(); spots[0].t += dt; return; } // the first one waits for her
          next -= dt; if (made < N && spots.length < (made > 3 ? 2 : 1) && next <= 0){ make(); next = 0.5; }
          for (const o of spots){ o.t += dt; const [x, y] = spotAt(o), near = Math.hypot(spoon[0] - x, (spoon[1] - y) * 1.15) < 17; if (near && v > 14) o.heat -= dt * 0.95; else o.heat += dt * (0.11 + made * 0.012) * (me.ease ? 0.6 : 1); o.near = near && v > 14; if (o.heat > (o.peak || 0)) o.peak = o.heat; if (Math.floor(o.t * 3) !== Math.floor((o.t - dt) * 3)) sfx('bubble', 0.25);
            if (o.heat <= 0){ o.done = true; saved++; marks += o.peak < 0.62 ? 1 : o.peak < 0.8 ? 0.85 : 0.65; note(saved - 1); puff('steam', x, y, 5, { g: -12, up: 12 }); if (saved % 3 === 0) say(['Smooth!', 'Smells good!'][saved / 3 - 1] || 'Yes!', x, y - 12); next = 0.35; bar(0.4 + (saved + burnt.length) / N * 0.3); }
            else if (o.heat >= 1){ o.done = true; burnt.push(o); sfx('burnt'); say('It caught a bit', x, y - 10, { c: '#8a5a34' }); puff('steam', x, y, 8, { g: -14, up: 16 }); next = 0.6; bar(0.4 + (saved + burnt.length) / N * 0.3); } }
          spots = spots.filter(o => !o.done); if (made >= N && !spots.length){ out = 0.01; sfx('better'); says = []; if (!burnt.length) say('Not one burnt bit!', cx, cy, { size: 11, life: 1.2 }); }
        },
        draw(g){
          lay(g, A.kitchen(W, Hh, y0), 0, 0); lay(g, A.pot(rx, ry), cx - rx - 22, cy - ry - 14); const ripe = Math.round((saved + burnt.length) / N * 6) / 6; lay(g, A.soup(rx, ry, mixOf(me.picks, 0.55 + ripe * 0.75)), cx - rx - 2, cy - ry - 1);
          for (let i = 0; i < 26; i++){ const r = 0.35 + (i % 5) * 0.12, a = turn * (1.5 - r) + i * 2.4; g.globalAlpha = 0.28; px(g, '#fff6dc', cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, 3, 0.5); } g.globalAlpha = 1;
          for (const o of burnt){ const [x, y] = spotAt(o); g.globalAlpha = 0.5; disc(g, '#8a5a34', x, y, 8, 6); disc(g, '#6b3f1c', x + 1, y, 4, 3); g.globalAlpha = 1; }
          for (const o of spots){ const [x, y] = spotAt(o), r = 9 + o.heat * 7; g.globalAlpha = 0.35 + o.heat * 0.3; disc(g, o.heat > 0.7 ? '#e0703c' : '#fff0c4', x, y, r, r * 0.8); g.globalAlpha = 1; for (let i = 0; i < 7; i++){ const p = (o.t * (1.1 + o.heat) + i * 0.37) % 1, a = i * 2.4, d = r * 0.7 * ((i * 5 % 7) / 7 + 0.15), z = 1 + p * (1.8 + o.heat); if (p > 0.86){ disc(g, '#fffaf0', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, z + 1, 0.5); continue; } disc(g, '#b9834f', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, z + 0.5); disc(g, '#fff6dc', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, z); } }
          for (const b of bitsIn) lay(g, A.bit(b.f, b.i), cx + b.x * rx - 6, cy + b.y * ry - 6); lay(g, A.spoon(), spoon[0] - 12, spoon[1] - 62); if (!calm() && Math.random() < 0.06) puff('steam', cx + (Math.random() - 0.5) * rx, cy - ry * 0.4, 1, { g: -8, up: 12, life: 1.6 }); if (!part.touched && spots[0]){ const [x, y] = spotAt(spots[0]); hand(x + 4, y + 8); }
        },
        aid(){ if (out) return null; const o = spots.slice().sort((a, b) => b.heat - a.heat)[0]; if (!o) return [spoon[0], spoon[1], true]; const [x, y] = spotAt(o); return [x + Math.sin(t * 13) * 7, y + Math.cos(t * 13) * 6, true]; } };
    },
    pour(){
      const pets = alive().slice().sort((a, b) => a.food - b.food || a.id - b.id).slice(0, 4), LOW = 0.74, HIGH = 0.87, RATE = [0.56, 0.47, 0.4], col = mixOf(me.picks, 1.3); let n = 0, lv = 0, tail = 0, on = false, state = 'in', c = 0, sum = 0, y0 = 0, Y = 0, bx = 0, ax = 0, z = 2, spilt = false, mood = 'hopeful', ran = 0;
      const a = () => pets[n]; function size(){ y0 = top(); const room = Hh - y0; z = room > 210 ? 2 : 1.5; Y = Math.round(y0 + Math.min(room - 34, room * 0.62)); const wide = Math.min(W, 260); bx = W / 2 + wide * 0.17; ax = W / 2 - wide * 0.24; }
      function begin(){ lv = 0; tail = 0; on = false; spilt = false; state = 'in'; c = 0; mood = 'hopeful'; hint(n ? `For ${nameOf(a())}. Let go at the gold line.` : 'Hold to pour. Let go at the gold line.'); }
      function press(){ if (state !== 'fill' || spilt) return; part.touched = true; on = true; }
      function lift(){ if (!on) return; on = false; tail = 0.16; }
      function settle(){ state = 'out'; c = 0; const good = lv >= LOW && lv <= HIGH, just = lv >= LOW + 0.02 && lv <= HIGH - 0.02; sum += just ? 1 : good ? 0.92 : lv < 0.99 ? 0.55 : 0.25; ran = good ? ran + 1 : 0; mood = good ? 'joyful' : 'giggle'; if (good){ note(1 + ran * 1); sfx('serve'); say(ran > 2 ? 'Every time!' : 'Just right!', bx, Y - 52); puff('heart', ax, Y - 40, 3, { g: -10, up: 22, life: 1.1 }); } else { say(spilt ? 'Very full!' : 'A big one!', bx, Y - 52, { c: '#8a5a34' }); sfx('yum'); } if (root.ZooVoice) root.ZooVoice.play(a(), 'happy'); bar(0.7 + (n + 1) / pets.length * 0.25); }
      return { size, start: begin, down: press, up: lift, key(q, off){ if (q === ' ' || q === 'Enter') off ? lift() : press(); },
        update(dt){
          c += dt; if (state === 'in' && c > 0.45){ state = 'fill'; c = 0; if (part.held) press(); }
          if (state === 'fill'){ const r = RATE[Math.min(2, a().stage)] * (me.ease ? 0.75 : 1); if (on || tail > 0){ lv += dt * (on ? r : r * 0.35); tail -= on ? 0 : dt; sfx('pour', 0.5); c = 0; if (lv >= 1.02){ lv = 1; if (!spilt){ spilt = true; sfx('splash'); puff('dot', bx, Y - 22, 12, { c: [col], w: 40, up: 26 }); } on = false; tail = 0; } } else if (lv >= LOW && c > (spilt ? 0.15 : 0.3)) settle(); else if (lv > 0.1 && c > 0.9) hint('A little more.'); }
          if (state === 'out' && c > (n + 1 < pets.length ? 0.85 : 1.15)){ n++; if (n >= pets.length){ n = pets.length - 1; state = 'end'; me.pour = Math.round(sum / pets.length * 100); go('bell'); } else begin(); }
        },
        draw(g){
          lay(g, A.kitchen(W, Hh, y0, { shelf: 1 }), 0, 0); const p = state === 'in' ? 1 - Math.pow(1 - cl(c / 0.45, 0, 1), 3) : 1, off = state === 'out' ? Math.pow(cl((c - 0.5) / 0.35, 0, 1), 2) : 0, dx = calm() ? 0 : (1 - p) * W * 0.8 - (n + 1 < pets.length ? off * W * 0.9 : 0), size = Math.min(2, a().stage), b = A.BOWL[size], X = bx + dx, by = Y - b.h + 2;
          pet(a(), ax + dx, Y + 5 * z, z, { mood, blink: (t + n) % 3.4 < 0.13, breath: Math.sin(t * 2.4) > 0.2 }); lay(g, A.front(W, Math.max(12, Hh - Y)), 0, Y + 2);
          lay(g, A.bowlBig(size, n), X - b.w / 2 - 4, by - 4); const h = b.h * cl(lv, 0, 1); for (let y = 0; y < h; y += 0.5){ const w = A.half(size, y / b.h); px(g, y > h - 1.5 ? '#fff0c8' : col, X - w, by + b.h - y - 0.5, w * 2, 0.5); }
          const l0 = by + b.h * (1 - LOW), l1 = by + b.h * (1 - HIGH), w0 = A.half(size, 0.8); g.globalAlpha = 0.34; px(g, '#ffb52e', X - w0, l1, w0 * 2, l0 - l1); g.globalAlpha = 1; for (const s of [-1, 1]) px(g, '#f0a020', X + s * w0 - (s > 0 ? 0 : 7), l1, 7, l0 - l1); for (let i = -w0; i < w0; i += 4){ px(g, '#c9781a', X + i, l0, 2, 0.5); px(g, '#c9781a', X + i, l1, 2, 0.5); }
          const pours = on || tail > 0, ly = by - 104 + (pours ? 3 : 0); if (pours){ const w = on ? 3.5 : 1.5, y1 = by + b.h - h; px(g, col, bx - w / 2 + (Math.floor(t * 20) % 2) / 2, ly + 76, w, Math.max(0, y1 - ly - 76)); px(g, '#fff0c8', bx - w / 2, ly + 76, 0.5, Math.max(0, y1 - ly - 76)); if (Math.random() < 0.3 && lv < 1) puff('dot', bx, y1, 1, { c: [col], up: 16, v: 20, life: 0.4 }); } lay(g, A.ladle(), bx - 17, Math.max(ly, -40)); disc(g, col, bx, Math.max(ly, -40) + 62.8, 10.4, 1.9);
          if (state === 'fill' && !part.touched) hand(bx + 14, by + b.h * 0.9);
        },
        aid(){ if (state !== 'fill') return null; const r = RATE[Math.min(2, a().stage)]; return lv + r * 0.35 * 0.16 < (LOW + HIGH) / 2 - r * 0.02 && !(tail > 0 && !on) ? [W / 2, Hh * 0.8, true] : on ? [W / 2, Hh * 0.8, false] : null; } };
    },
    bell(){
      let y0 = 0, z = 1, rung = 0; const size = () => { y0 = top(); z = Hh - y0 > 230 ? 2 : 1; }, ring = () => { if (rung) return; part.touched = true; rung = 0.01; sfx('bell'); serve('hall-end'); };
      return { size, start(){ hint('Supper is ready. Ring the bell!'); bar(0.95); }, down: ring, key(c){ if (c === ' ' || c === 'Enter') ring(); },
        update(dt){ if (rung){ const was = rung; rung += dt; for (const at of [0.42, 0.84]) if (was < at && rung >= at) sfx('bell', 0.1); if (rung > 1.5 && table) go('meal'); } },
        draw(g){ backdrop(y0 + (Hh - y0) * 0.82, true); const y = y0 + (Hh - y0) * 0.2; const f = rung && !calm() ? Math.round(Math.sin(rung * 15) * 3 * Math.max(0, 1.6 - rung)) : 0; lay(g, A.bell(f), W / 2 - 30 * z, y, z); const ry = y + 46 * z, len = Math.min(70, Hh - ry - 60) + (rung && rung < 0.3 ? 8 : 0); px(g, '#8a5a34', W / 2 - 1, ry, 2, len); disc(g, '#7d3b46', W / 2, ry + len + 4, 6, 7); disc(g, '#e08a72', W / 2, ry + len + 3.5, 5, 6); if (!part.touched) hand(W / 2 + 10, ry + len + 10); },
        aid(){ return rung ? null : [W / 2, Hh * 0.6]; } };
    },
    door(){ return { size(){}, start(){ hint('Everybody eats here together.'); bar(0); }, update(){}, draw(){ const r = Hh - top(), y = Math.round(top() + r * 0.5), z = r > 230 && W > 180 ? 2 : 1, x = W / 2; backdrop(y - 26 * z); lay(g, A.potSide(Math.floor(t * 4) % 2), x - 20 * z, y - 44 * z, z); if (!calm() && Math.random() < 0.05) puff('steam', x + 6 * z, y - 38 * z, 1, { g: -8, up: 12, life: 1.5 }); keeper(x - 33 * z, y, 'right', z); } }; },
    meal,
  };
  const keeper = (x, y, dir, z = 1) => { if (!root.ZooKeeper) return; g.save(); g.translate(x, y); g.scale(z, z); root.ZooKeeper.draw(g, 0, 0, { dir, moving: false, step: 0, t }); g.restore(); };
  function backdrop(floor, plain){ const y = top(), f = Math.round(floor || y + Math.max(46, Math.min(74, (Hh - y) * 0.26))); lay(g, A.room(W, Hh, { floor: f, top: Math.max(0, y - 4), dark: U.dark(), season: U.season(), plain }), 0, 0); return f; }
  U.dark = () => { const PP = root.ZooPlacesPage; return !!(PP && PP.sky && PP.sky().dark > 0.5); }; U.season = () => { const PP = root.ZooPlacesPage; return PP && PP.sky ? PP.sky().season : 'summer'; };

  // ---------- the supper ----------
  const LINES = { shy: ['I sat next to somebody. On purpose.', 'It is loud in here. I like it.', 'I waved with my spoon.'], greedy: ['Is anybody using that bowl?', 'I would like to thank the pot.', 'My favorite part was all of it.'], sleepy: ['Soup is a kind of blanket.', 'Wake me for seconds.', 'I am only resting my spoon.'],
    showoff: ['Look! No paws!', 'Watch how I sit.', 'I can do this with two bowls.'], clingy: ['Can we always sit here?', 'This is the best seat. You can see it from here.', 'Is everybody here? Everybody is here.'], brave: ['I ate the hot part first. For everyone.', 'I looked under the table. All clear.', 'I will finish this. Whatever it is.'] };
  const BURNT = ['It has a crunchy floor. I like the floor.', 'Mine tastes of campfire. Lovely.'], HUSH = ['It tastes like you were thinking of us.', 'Nobody has ever made this before. I checked.'];
  // friends sit side by side
  function seating(who){ const s = S(), left = who.map(w => ({ w, a: s.animals.find(a => a.id === w.id) })).filter(o => o.a), out = []; const L = Z.living; while (left.length){ const lastOne = out[out.length - 1], pal = lastOne && L && L.friendsOf ? L.friendsOf(s, lastOne.a).map(f => left.findIndex(o => o.a.id === f.a.id)).find(i => i >= 0) : -1; out.push(left.splice(pal >= 0 ? pal : 0, 1)[0]); } return out; }
  function meal(){
    const seats = seating(table.who), plain = table.stars < 0, col = plain ? '#f3e2bd' : mixOf(me && me.picks || [], 1.3), rng = Z.rng('table:' + (S().hall ? S().hall.n : 0)), n = seats.length, END = plain ? 9.6 : 13; let y0 = 0, floor = 0, rows = 1, cols = n, z = 1, pitch = 50, first = 0, clock = 0, talk = [], cur = null, shown = false, sat = 0, started = false;
    seats.forEach((o, i) => { const nat = o.a.nature; o.n = i; o.nat = nat; o.side = i % 2 ? 1 : -1; o.gone = 0.1 + rng() * 0.9; o.speed = { greedy: 1.75, sleepy: 0.6, brave: 1.35 }[nat] || 0.85 + rng() * 0.35; o.beat = rng() * 6.28; o.left = 1; o.hop = 0; o.trick = 5.6 + rng() * 2.6; });
    // two or three of them say something, one after another
    const pool = seats.slice().sort(() => rng() - 0.5), kinds = new Set(); for (const o of pool){ if (talk.length >= (plain ? 1 : 3) || kinds.has(o.nat)) continue; kinds.add(o.nat); const l = LINES[o.nat] || HUSH; talk.push({ o, text: l[Math.floor(rng() * l.length)] }); }
    if (!plain && talk.length){ if (table.stars === 0) talk[0].text = BURNT[Math.floor(rng() * 2)]; else if (table.stars === 3) talk[talk.length - 1].text = HUSH[Math.floor(rng() * 2)]; }
    function size(){
      y0 = top(); const room = Hh - y0; let best = null; for (const s of [2, 1.5, 1, 0.75]) for (let c = 1; c <= n; c++){ const r = Math.ceil(n / c), w = 30 * s, h = 40 * s; if (c * w > W - 8) break; if (r * h > room - 78) continue; const v = s * 100 - r * 8 - (r * c - n) * 0.5; if (!best || v > best.v) best = { v, s, c, r }; }
      if (!best){ const c = Math.max(1, Math.floor((W - 6) / 25)); best = { s: 0.75, c: Math.min(n, c), r: Math.ceil(n / c) }; } z = best.s; cols = best.c; rows = best.r; pitch = Math.min(52 * z, (room - 76) / rows); floor = y0 + 26 + Math.min(40, 30 * z); first = y0 + 26 + Math.max(34 * z, (room - 72 - rows * pitch) * 0.45 + 34 * z);
      seats.forEach((o, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), w = Math.min(48 * z, (W - 12) / Math.max(inRow, cols > 1 ? cols : 1)); o.r = r; o.w = w; o.x = W / 2 + (i - r * cols - (inRow - 1) / 2) * w; o.y = first + r * pitch; });
    }
    const start = o => { o.go = o.gone; o.time = Math.min(2.2, 0.8 + Math.abs(o.x - (o.side < 0 ? -20 : W + 20)) / 95); };
    seats.forEach(o => { o.x = 0; });
    const face = o => {
      const e = clock - 3.4, a = o.a; if (o.poke > 0) return 'giggle'; if (e < 0) return 'hopeful'; if (a.sick) return o.left > 0.4 ? 'touched' : 'relieved'; if (e < 0.5) return 'excited'; const trick = clock > o.trick && clock < o.trick + 2.6;
      if (trick) return { greedy: 'suspicious', sleepy: 'asleep', showoff: 'proud', shy: 'shy', clingy: 'love', brave: 'determined' }[o.nat] || 'happy'; if (o.left > 0.02) return Math.sin(clock * 7 * o.speed + o.beat) > 0.3 ? 'joyful' : 'happy'; return o.w0 ? 'happy' : o.wd ? 'love' : o.w && table.stars === 3 ? 'love' : a.stage === 0 ? 'giggle' : 'calm'; };
    function one(o){
      const a = o.a, p = cl((clock - o.go) / o.time, 0, 1), from = o.side < 0 ? -22 : W + 22, x = from + (o.x - from) * p, e = clock - 3.4, eats = e > 0.4 && o.left > 0; let dy = 0, dx = 0, turn = 0; const trick = clock - o.trick, tr = trick > 0 && trick < 2.6 ? Math.sin(cl(trick / 2.6, 0, 1) * Math.PI) : 0;
      if (p < 1 && !calm()) return pet(a, x, o.y + 6 * z - Math.abs(Math.sin(clock * 11 + o.beat)) * 1.5, z, { side: clock * 13 + o.n, flip: o.side > 0, mood: 'excited' }); if (p <= 0) return;
      const sit = Math.min(1, (clock - o.go - o.time) / 0.25); dy = calm() ? 0 : -Math.sin(sit * Math.PI) * 5; if (eats && !calm()) dy += Math.sin(clock * 9 * o.speed + o.beat) > 0 ? 1 : 0; if (o.poke > 0 && !calm()) dy -= Math.sin(o.poke / 0.5 * Math.PI) * 7;
      if (o.nat === 'shy') dy += Math.round(tr * 10 * z); if (o.nat === 'clingy') dx = (o.n % cols ? -1 : 1) * tr * 5; if (o.nat === 'sleepy' && tr > 0.5) dy += Math.round(2 + Math.sin(clock * 2)); if (o.nat === 'showoff') turn = Math.sin(clock * 5) * 0.06 * tr;
      pet(a, o.x + dx, o.y + 6 * z + dy - Math.min(6, lifted(a)) * z * sit, z, { mood: face(o), blink: (clock + o.beat) % 3.6 < 0.13, breath: Math.sin(clock * 2.2 + o.beat) > 0.2, turn });
    }
    // the low ones (a seal, a mole) sit on a cushion, so that their faces show over the bowl
    const tops = new Map(), lifted = a => { if (!tops.has(a.id)){ let y = 0; if (root.ZooHD && root.ZooHD.mask) for (const d = root.ZooHD.mask(a.genes, a.stage); y < 31; y++){ let k = 0; for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3]) k++; if (k >= 7) break; } tops.set(a.id, Math.max(0, Math.round((y - 9) * 0.76))); } return tops.get(a.id); };
    const bowlAt = o => { const trick = clock - o.trick, up = trick > 0 && trick < 2.6 ? Math.sin(cl(trick / 2.6, 0, 1) * Math.PI) : 0, bz = Math.max(0.75, Math.min(1.5, z)); return { x: o.x - 10 * bz, y: o.y - 8 * bz - (o.nat === 'showoff' ? up * [32, 36, 40][o.a.stage] * (o.a.stage ? 0.76 : 0.7) * z : o.nat === 'brave' || o.nat === 'greedy' ? up * 11 * z : 0), z: bz }; };
    function rowOf(r){
      const l = seats.filter(o => o.r === r); if (!l.length) return; g.save(); g.beginPath(); g.rect(0, 0, W, l[0].y + 5); g.clip(); l.forEach(one); g.restore(); const x0 = l[0].x - l[0].w / 2 - 1, x1 = l[l.length - 1].x + l[0].w / 2 + 1; lay(g, A.table(Math.round(Math.min(W - 4, x1 - x0)), r), Math.max(2, (x0 + x1) / 2 - Math.round(Math.min(W - 4, x1 - x0)) / 2), l[0].y - 1);
      for (const o of l){ const b = bowlAt(o); if (clock < 2.4) continue; lay(g, A.bowl(o.n, 0), b.x, b.y, b.z); if (o.left > 0.04) disc(g, col, b.x + 10 * b.z, b.y + (4.6 + (1 - o.left) * 0.8) * b.z, (3 + 3.8 * Math.sqrt(o.left)) * b.z, 1.2 * b.z); if (o.nat === 'sleepy' && face(o) === 'asleep') lay(g, A.zz(), o.x + 9 * z, o.y - 36 * z - (clock * 6 % 8)); }
    }
    return { size, start(){ seats.forEach(start); hint(plain ? 'Supper for everybody.' : table.name + '.'); bar(1); M.stop(); if (M.PIECES && M.PIECES['hall-table']) M.play('hall-table'); sfx('door', 1); },
      down(x, y){ const o = seats.slice().reverse().find(o => Math.abs(x - o.x) < 16 * z && y > o.y - 34 * z && y < o.y + 8); if (o && clock > 3){ o.poke = 0.5; if (root.ZooVoice) root.ZooVoice.play(o.a, 'happy'); puff('heart', o.x, o.y - 26 * z, 2, { g: -10, up: 20, life: 1 }); } },
      key(){}, update(dt){
        const was = clock; clock += dt; if (clock < 3 && Math.floor(clock * 4) !== Math.floor(was * 4)) sfx('patter', 0.3); for (const o of seats) if (was < o.go + o.time && clock >= o.go + o.time) sfx('sit', 0.14); if (was < 2.4 && clock >= 2.4) sfx('putdown'); if (was < 2.75 && clock >= 2.75) sfx('clink');
        const e = clock - 3.4; for (const o of seats){ if (o.poke > 0) o.poke -= dt; if (e > 0.4 && o.left > 0 && !(o.nat === 'sleepy' && face(o) === 'asleep')){ o.left -= dt * 0.17 * o.speed; if (o.left <= 0){ o.left = 0; if (o.w0 == null){ const loved = table.who.find(w => w.id === o.a.id).loved; o.wd = loved; if (loved) puff('heart', o.x, o.y - 28 * z, 2, { g: -8, up: 18, life: 1.3 }); } sfx('gulp', 0.4); } } }
        if (e > 0.4 && e < 6.5 && Math.floor(clock * 2.6) !== Math.floor(was * 2.6)) sfx(['munch', 'soup', 'clink', 'munch', 'soup'][Math.floor(clock * 2.6) % 5], 0.2);
        if (e > 0.6 && Math.floor(clock / 1.5) !== Math.floor(was / 1.5) && clock < END - 2 && root.ZooVoice){ const o = seats[Math.floor(clock / 1.5 * 7) % n]; root.ZooVoice.play(o.a, 'happy', { vol: 0.5 }); }
        if (!cur && talk.length && clock > (plain ? 4.6 : 4.4) && clock < END - 2){ cur = talk.shift(); cur.t = 0; if (root.ZooChat) root.ZooChat.mutter(cur.o.a, cur.text); } if (cur && (cur.t += dt) > 2.7) cur = null;
        if (clock > END && !shown){ shown = true; card(); }
      },
      draw(){
        backdrop(floor); for (let r = 0; r < rows; r++) rowOf(r); const y = Hh - 5, left = Hh - (first + (rows - 1) * pitch) - 22, kz = left > 84 ? 2 : 1; if (left > 40){ const px0 = Math.min(W / 2 + 2 * kz, W - 53 * kz); lay(g, A.potSide(Math.floor(t * 4) % 2), px0, y - 44 * kz, kz); disc(g, col, px0 + 26 * kz, y - 31.4 * kz, 17 * kz, 2.8 * kz); keeper(px0 - 20 * kz, y, 'down', kz); }
        if (cur){ // who says it, on the wall above them all, so that no bubble lies on somebody's face; a small mark over its head shows which one it is
          const o = cur.o, s = 7.6 * Math.min(1.25, big()), all = nameOf(o.a) + ': ' + cur.text, lines = []; g.font = `700 ${s}px Geist, system-ui, sans-serif`; let l = ''; for (const w of all.split(' ')){ if (l && g.measureText(l + ' ' + w).width > Math.min(190, W - 24)){ lines.push(l); l = w; } else l = l ? l + ' ' + w : w; } lines.push(l);
          const bw = Math.max(...lines.map(q => g.measureText(q).width)) + 14, bh = lines.length * (s + 2) + 6, x = cl(o.x - bw / 2, 3, W - bw - 3), yb = y0 + 8, mx = o.x + 7 * z, my = o.y - 33 * z; g.globalAlpha = cl(cur.t * 6, 0, 1) * cl((2.7 - cur.t) * 5, 0, 1); box(x, yb, bw, bh); g.fillStyle = '#4a3540'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((q, i) => g.fillText(q, x + bw / 2, yb + 3.5 + (i + 0.5) * (s + 2))); box(mx, my, 13, 8); for (let i = 0; i < 3; i++) px(g, '#c2476f', mx + 2.5 + i * 3, my + 3 - (Math.floor(clock * 6) % 3 === i ? 0.5 : 0), 1.5, 1.5); g.globalAlpha = 1; }
      },
      aid(){ return null; }, seats, end: () => shown };
  }
  const box = (x, y, w, h) => { px(g, '#4a3540', x + 1.5, y - 0.5, w - 3, h + 1); px(g, '#4a3540', x - 0.5, y + 1.5, w + 1, h - 3); px(g, '#4a3540', x + 0.5, y + 0.5, w - 1, h - 1); px(g, '#fffaf0', x + 1.5, y, w - 3, h); px(g, '#fffaf0', x, y + 1.5, w, h - 3); };

  // ---------- from one step to the next ----------
  function go(name){ step = name; part = PARTS[name](); part.touched = false; slid = calm() || name === 'door' || name === 'meal' ? 1 : 0; notes = 0; bits = []; part.size(); if (part.start) part.start(); }
  const ask = async a => { for (let i = 0; i < 60 && H.busy(); i++) await wait(100); return H.send(a); };
  async function cook(){ sending = true; const r = await ask({ type: 'hall-start', picks: me.picks }); sending = false; if (!on || step !== 'pick') return; if (!r) return door(); me.round = r.round; me.began = performance.now(); go('chop'); }
  async function serve(type){
    if (sending) return; sending = true; table = null; const mine = me; if (type === 'hall-end') await wait(Math.max(0, R.MIN + 400 - (performance.now() - me.began))); const a = type === 'hall-end' ? { type, round: me.round, cut: me.cut, stir: me.stir, pour: me.pour } : { type };
    let r = on ? await ask(a) : null; const open = () => { const h = S().hall; return type === 'hall-end' && h && h.open && h.open.round === mine.round; }; if (!r && on && open()){ await wait(1500); r = await ask(a); } // a dropped connection: once more
    sending = false; if (!on || me !== mine) return; if (!r) return door('The supper could not be served just now. Nothing is lost, so try again in a moment.'); table = r; if (r.stars === 0) slips = 1; else slips = 0; if (type === 'hall-quick'){ sheet(null); go('meal'); }
  }
  let slips = 0; // after a pot with no star, the next one is a little kinder
  function sheet(html, cls){ const s = q('.mini-sheet'), p = s.querySelector('.panel'); if (!html){ s.hidden = true; return null; } s.className = 'mini-sheet hall-sheet ' + (cls || ''); p.innerHTML = html; p.scrollTop = 0; s.hidden = false; return p; }
  function door(why){
    me = null; table = null; go('door'); if (M.PIECES && M.PIECES.hall && tune !== 'hall') play('hall'); const s = S(), pets = alive(), n = R.hungry(s), full = pets.every(a => a.food >= 95), pays = R.pays(s, Z.dayOf(H.now())), found = Object.keys(s.hall ? s.hall.soups : {}).length;
    if (!pets.length){ const p = sheet('<div class="head"><h2>The mess hall</h2><button class="x" data-shut aria-label="Close">&times;</button></div><p>The tables are laid. The rescue board has somebody who would like to sit at one.</p>'); p.querySelector('[data-shut]').onclick = U.close; return; }
    const p = sheet(`<div class="head"><h2>The mess hall</h2><button class="x" data-shut aria-label="Close">&times;</button></div><p>${why ? esc(why) : full ? 'Nobody is hungry. You can still cook for the fun of it.' : n ? `${n > 1 && n === pets.length ? 'All ' + n : n + ' of ' + pets.length} ${n === 1 ? 'is' : 'are'} hungry. One pot feeds them all.` : 'They could manage a bowl. One pot feeds them all.'}</p>
      <button class="btn primary hall-go" data-cook type="button">Cook supper${pays ? ` <small>&#10084; ${pays}</small>` : ''}</button><button class="btn hall-go" data-quick type="button" ${full ? 'disabled' : ''}>Just feed everyone</button><button class="hall-book" data-book type="button">Cookbook, ${found} of ${Object.keys(R.SOUPS).length}</button>`);
    p.querySelector('[data-shut]').onclick = U.close; p.querySelector('[data-cook]').onclick = () => { M.unlock(); sfx('open'); sheet(null); me = { rng: Z.rng('pot:' + s.created + ':' + (s.hall ? s.hall.round : 0)), picks: [], ease: slips }; go('pick'); };
    p.querySelector('[data-quick]').onclick = () => { M.unlock(); sfx('bell'); me = { picks: [] }; serve('hall-quick'); }; p.querySelector('[data-book]').onclick = () => { sfx('open'); book(); };
  }
  const stars = n => `<span class="mini-stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">&#9733;</i>`).join('')}</span>`;
  function book(){
    const had = S().hall ? S().hall.soups : {}, l = Object.keys(R.SOUPS), name = f => Z.FOODS.find(o => o.id === f).name.replace('Crunchy bugs', 'Bugs');
    const p = sheet(`<div class="head"><h2>Cookbook</h2><button class="x" data-back aria-label="Back">&times;</button></div><div class="hall-list">${l.filter(k => k in had).map(k => `<div><b>${esc(R.SOUPS[k][0])}</b>${stars(had[k])}<span>${k.split('-').map(name).join(', ')}</span></div>`).join('') || '<p>Empty so far. Every three things make a soup of their own.</p>'}</div>${Object.keys(had).length ? `<p class="muted">${l.length - Object.keys(had).length ? `${l.length - Object.keys(had).length} more to find.` : 'You have cooked every one of them.'}</p>` : ''}`); p.querySelector('[data-back]').onclick = () => { sfx('close'); door(); };
  }
  // when the bowls are empty
  function card(){
    const r = table, n = r.who.length, loved = r.who.filter(w => w.loved).length, plain = r.stars < 0, line = plain ? r.line : r.stars === 0 ? 'A bit burnt. Nobody minded.' : r.line; sfx(plain ? 'yum' : 'win');
    const p = sheet(`<div class="mini-done"><h2>${n === 1 ? 'Supper is eaten.' : 'Everybody has eaten.'}</h2>${plain ? '' : stars(r.stars)}<p class="score">${plain ? '' : `<b>${esc(r.name)}</b>${r.isNew ? ' <em>New in your cookbook</em>' : ''}`}</p><p class="muted">${esc(line)}</p>${plain || !loved ? '' : `<p>${loved === n ? 'All of them loved it.' : `${loved} of ${n} loved it.`}</p>`}${r.hearts ? `<p class="won"><span class="heart">&#10084;</span> +${r.hearts}</p>` : ''}<div class="chips"><button class="btn primary" data-shut type="button">Done</button></div></div>`, 'end');
    if (r.stars > 0) for (let i = 0; i < r.stars; i++) setTimeout(() => { if (on) sfx('starup', 0.1); }, 250 + i * 220); p.querySelector('[data-shut]').onclick = U.close;
  }

  // ---------- opening and closing ----------
  let tune = ''; const play = n => { tune = n; M.stop(); if (M.PIECES && M.PIECES[n]) M.play(n); };
  function size(){ dpr = Math.min(3, root.devicePixelRatio || 1); const w = root.innerWidth, h = root.innerHeight; k = Math.max(2, Math.round(Math.min(w / 190, h / 250))); W = Math.ceil(w / k); Hh = Math.ceil(h / k); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); if (part) part.size(); }
  function frame(now){
    raf = 0; if (!on) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused()){ t += dt; if (part.update) part.update(dt); if (!on) return; slid = Math.min(1, slid + dt * 4); g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; const e = 1 - Math.pow(1 - slid, 3); if (e < 1) { g.fillStyle = '#dbe9df'; g.fillRect(0, 0, W, Hh); g.translate(Math.round((1 - e) * W * 2) / 2, 0); } part.draw(g); if (e < 1) g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); drawBits(dt); }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  U.active = () => on; U.run = () => on ? { step, part, me, table } : null;
  U.open = function (){
    if (!el || on || H.away()) return; if (!R.isOpen(S())) return H.toast('Something smells good in there. It opens once you have been shown round.');
    H.close(); const old = document.getElementById('toast'); if (old) old.classList.remove('on'); on = true; el.hidden = false; document.body.classList.add('mini-on'); tune = ''; size(); sfx('door'); door(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  };
  U.close = function (){ if (!on) return; on = false; cancelAnimationFrame(raf); raf = 0; el.hidden = true; document.body.classList.remove('mini-on'); part = null; me = null; table = null; bits = []; says = []; M.stop(); sfx('close'); H.resume(); if (H.events) H.events(); };
  // from anywhere in the yard she walks there; from anywhere else she is simply there
  U.walk = function (){ if (H.view() === 'yard') H.walkTo(DOOR.x, DOOR.y, U.open); else U.open(); };
  U.tap = function (x, y, view){ if (view !== 'yard' || x < HX + 4 || x > HX + 88 || y < HY + 8 || y > HY + 84) return false; U.walk(); return true; };
  U.DOOR = DOOR;
  // the building stands on the row of the yard where nobody can walk or put anything, and reaches up into the country behind
  U.things = function (things, g, view, t){
    if (view !== 'yard') return; things.push({ y: 15, f(){ const W2 = root.ZooWorldArt; W2.kit.shadow(g, HX + 46, HY + 79, 40, 4); g.drawImage(A.building(U.season()), HX, HY); const f = calm() ? 0 : Math.round(Math.sin(t * 1.6)); g.drawImage(A.bellOut(f), HX + 60, HY + 43);
      if (!calm()) for (let i = 0; i < 4; i++){ const p = (t * 0.16 + i / 4) % 1; g.globalAlpha = Math.sin(p * Math.PI) * 0.5; g.fillStyle = '#ffffff'; const r = Math.round(2 + p * 4), x = Math.round(HX + 71 + Math.sin(p * 5 + i) * 3 + p * 6), y = Math.round(HY + 5 - p * 22); for (let j = -r; j < r; j++){ const w = Math.round(Math.sqrt(r * r - (j + 0.5) * (j + 0.5))); g.fillRect(x - w, y + j, w * 2, 1); } } g.globalAlpha = 1; } });
  };
  U.LIGHTS = [[HX + 21, HY + 56, 30], [HX + 71, HY + 56, 30]];
  // the first place on the map
  U.mapCard = function (list){ if (!list || !H || H.away() || !R.isOpen(S())) return; const b = document.createElement('button'), n = R.hungry(S()); b.type = 'button'; b.className = 'place'; b.innerHTML = `<span class="t"><b>The mess hall</b><span>${n ? `${n} of ${alive().length} are hungry. Cook one pot for all of them.` : 'Everybody eats here together.'}</span></span>`; const c = document.createElement('canvas'); c.width = 368; c.height = 240; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = U.season() === 'winter' ? '#e4ecf6' : '#a9d68c'; g.fillRect(0, 0, 368, 240); const a = A.building(U.season()); g.drawImage(a, 0, 0, a.width, a.height, 0, -80, 368, 336); b.prepend(c); b.onclick = () => { H.close(); U.open(); }; list.insertBefore(b, list.firstChild); };
  U.init = function (hooks){
    H = hooks; if (el) return; el = document.createElement('div'); el.id = 'hall'; el.hidden = true;
    el.innerHTML = '<canvas id="hallCv" aria-label="The mess hall"></canvas><header class="mini-top"><button class="round" id="hallX" type="button" aria-label="Leave the mess hall">&times;</button><div class="mini-info"><b>The mess hall</b><span id="hallHint" role="status"></span><div class="progress"><div id="hallBar"></div></div></div></header><div class="mini-sheet hall-sheet" hidden><div class="panel" role="dialog" aria-modal="true"></div></div>';
    document.body.appendChild(el); cv = q('#hallCv'); g = cv.getContext('2d'); q('#hallX').onclick = () => { if (step === 'door' || step === 'meal') U.close(); else { sfx('close'); door(); } };
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; }, pass = name => e => { if (!on || !part || paused()) return; e.preventDefault(); if (name === 'down'){ M.unlock(); part.held = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } if (name === 'up') part.held = false; if (part[name]) part[name](...at(e), e.pointerId, e.pointerType); };
    if (root.ZooPhone) root.ZooPhone.hold(cv); cv.addEventListener('pointerdown', pass('down')); cv.addEventListener('pointermove', pass('move')); cv.addEventListener('pointerup', pass('up')); cv.addEventListener('pointercancel', pass('up'));
    addEventListener('keydown', e => { if (!on || paused()) return; if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); q('#hallX').onclick(); return; } if (part && part.key && q('.mini-sheet').hidden && e.target.tagName !== 'BUTTON' && (/^Arrow|^[1-6]$/.test(e.key) || e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); if (!e.repeat) part.key(e.key); } }, true);
    addEventListener('keyup', e => { if (on && part && part.key && step !== 'pick' && step !== 'chop' && step !== 'bell') part.key(e.key, true); }, true);
    addEventListener('resize', () => { if (on) size(); });
    const bars = document.getElementById('placesBar'); if (bars){ const b = document.createElement('button'); b.type = 'button'; b.className = 'round'; b.id = 'hallBtn'; b.setAttribute('aria-label', 'Mess hall: feed everybody'); b.innerHTML = '&#127858;<em class="dot" hidden></em>'; b.onclick = () => { M.unlock(); sfx('open'); H.close(); U.walk(); }; bars.insertBefore(b, bars.children[1] || null); }
  };
  // the dot on the button: half the zoo could eat
  U.sync = () => { const d = document.querySelector('#hallBtn .dot'); if (d && H && S()) d.hidden = !(alive().length > 1 && alive().filter(a => a.food < 45).length * 2 >= alive().length); };
  U.aid = () => { const p = on && part && !sending && q('.mini-sheet').hidden && slid >= 1 && part.aid ? part.aid() : null; return p && [p[0] * k, p[1] * k, p[2] === true]; };
  U._soup = mixOf;
  root.ZooHall = U;
})(typeof self !== 'undefined' ? self : this);
