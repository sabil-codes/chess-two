// Bubble bath: every bubble has something in it. Let them drop into the tub; two of a kind that touch become the next kind, from a
// speck of soap up to a whale. The foam may not stay above the red line, and most levels give only so many bubbles. She may swap the
// next bubble with the one on the shelf, and slosh the tub twice a round. Mud balls sit in the way until something bursts beside them;
// later the animal kicks its feet now and then. Every fifth level is a long soak: no end, only the line.
// The tub is worked out in numbers of its own (100 wide, 118 deep), the same on every screen, and only drawn to fit.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, spr, put, artAt, words } = Mi.kit, TW = 100, TH = 118;
  // what is in the bubble, its colour, light and dark, and how big: half its width
  const KIND = [['speck', '#dff3fb', '#8fc4de', 4.4], ['pearl', '#ffd3e1', '#e58aa9', 6], ['shell', '#ffd9b0', '#dd9550', 7.9], ['starfish', '#fff0a8', '#d9ab3a', 10], ['froggy', '#cdf3c8', '#6cb45f', 12.3], ['crab', '#ffc0b8', '#d9604f', 14.8], ['duckling', '#fff4b8', '#e0b52f', 17.6], ['octopus', '#e2ccff', '#9468cf', 20.6], ['boat', '#c4e4ff', '#4f8fcb', 24], ['turtlet', '#c0f0dc', '#3f9f7c', 27.6], ['whale', '#b9c9ff', '#4c63c2', 31.5]];
  const WORTH = i => (i + 1) * (i + 2) / 2, NAMES = ['a speck', 'a pearl', 'a shell', 'a starfish', 'a frog', 'a crab', 'a duckling', 'an octopus', 'a boat', 'a turtle', 'a whale'];
  // a level: want [kind, how many], drops (0: no end), mud balls, how often the animal kicks, how many kinds fall, stars by bubbles left or by points
  function plan(level){
    if (level % 5 === 0){ const h = Math.min(6, level / 5); return { soak: true, want: null, drops: 0, mud: Math.min(5, Math.floor(level / 10)), kick: level >= 10 ? Math.max(6, 13 - h) : 0, kinds: 5, marks: [900 + h * 100, 1900 + h * 120, 3000 + h * 150] }; }
    const T = [[5, 1, 26], [6, 1, 36], [5, 2, 40], [6, 1, 34], 0, [7, 1, 58], [6, 2, 62], [6, 1, 33], [7, 1, 56], 0, [7, 1, 54], [8, 1, 100], [6, 3, 86], [7, 2, 100], 0, [8, 1, 98], [7, 1, 52], [8, 1, 96], [7, 2, 98]], q = T[level - 1] || [[8, 1, 95], [7, 2, 97], [8, 1, 94], [7, 1, 51]][level % 4], late = Math.max(0, level - 19);
    return { soak: false, want: [q[0], q[1]], drops: q[2] - Math.min(8, Math.floor(late / 6)), mud: level < 3 ? 0 : Math.min(6, 1 + Math.floor(level / 4)), kick: level < 6 ? 0 : Math.max(7, 14 - Math.floor(level / 5)), kinds: 5 };
  }
  Mi.bathPlan = plan;
  const SHAPE = { speck: null };
  function ball(i, r){ // r: units on the screen
    const n = Math.max(4, Math.round(r * 2)), [id, light, dark] = KIND[i];
    return spr('soap:' + i + ':' + n, n + 2, n + 2, g => {
      const c = n / 2 + 1, R = n / 2; disc(g, dark, c, c, R); disc(g, light, c, c, R - 0.5); g.globalAlpha = 0.5; disc(g, '#ffffff', c, c - R * 0.12, R * 0.8, R * 0.74); g.globalAlpha = 1; disc(g, light, c, c + R * 0.06, R * 0.78, R * 0.72);
      const m = Math.round(R * 1.24) * 2 / 2; if (id === 'speck'){ px(g, '#ffffff', c - R * 0.3, c - R * 0.3, R * 0.6, R * 0.6); } else { const a = artAt(id, Math.round(m * 2)); g.drawImage(a, Math.round((c - m / 2) * 2) / 2, Math.round((c - m / 2 + R * 0.05) * 2) / 2, a.lw, a.lh); }
      px(g, '#ffffff', c - R * 0.62, c - R * 0.62, Math.max(1, R * 0.3), Math.max(0.5, R * 0.16)); px(g, '#ffffff', c - R * 0.7, c - R * 0.46, Math.max(0.5, R * 0.14), Math.max(0.5, R * 0.2)); if (R > 6) px(g, '#ffffff', c + R * 0.52, c + R * 0.56, 1, 1);
    });
  }
  const mudball = r => { const n = Math.round(r * 2); return spr('mudball:' + n, n + 2, n + 2, g => { const c = n / 2 + 1, R = n / 2; disc(g, '#4f3420', c, c, R); disc(g, '#7a5236', c, c, R - 0.5); disc(g, '#96694a', c - R * 0.2, c - R * 0.25, R * 0.6, R * 0.5); for (const s of [-1, 1]){ px(g, '#2f1e12', c + s * R * 0.32 - 0.5, c - R * 0.12, 1, 1.5); } px(g, '#2f1e12', c - 1, c + R * 0.35, 2, 0.5); px(g, '#4f3420', c + R * 0.3, c + R * 0.45, 1.5, 1); }); };

  // ---------- the tub: circles that fall, push and rest ----------
  function Tub(rng){
    const T = { b: [], id: 1, hits: [], calm: 0 };
    T.add = (k, x, y, o = {}) => { const r = k < 0 ? o.r : KIND[k][3], q = Object.assign({ id: T.id++, k, x, y, px: x, py: y, r, m: r * r, t: 0, up: 0, r0: 0.55 }, o); T.b.push(q); return q; };
    T.step = dt => { // one fixed step, 1/120 s
      const B = T.b, g = 330 * dt * dt;
      for (const q of B){ const vx = Math.max(-2.2, Math.min(2.2, (q.x - q.px) * 0.996)), vy = Math.max(-2.6, Math.min(2.6, (q.y - q.py) * 0.996)); q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g; q.t += dt; q.r0 = Math.min(1, q.r0 + dt * 5); }
      T.hits.length = 0;
      for (let it = 0; it < 4; it++){
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++){
          const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, R = a.r * a.r0 + b.r * b.r0; if (dx > R + 0.4 || dx < -R - 0.4 || dy > R + 0.4 || dy < -R - 0.4) continue; const d = Math.hypot(dx, dy) || 0.01; if (d > R + 0.35) continue;
          if (!it && a.k >= 0 && a.k === b.k && !a.dead && !b.dead){ T.hits.push([a, b]); a.dead = b.dead = true; }
          if (d < R){ const w = (R - d) / d / (a.m + b.m), nx = dx * w, ny = dy * w; a.x -= nx * b.m; a.y -= ny * b.m; b.x += nx * a.m; b.y += ny * a.m; }
        }
        for (const q of B){ const r = q.r * q.r0; if (q.x < r) q.x = r; if (q.x > TW - r) q.x = TW - r; if (q.y > TH - r){ q.y = TH - r; q.px += (q.x - q.px) * 0.1; } }
      }
      // soap is slippery, but it does not jump
      for (const q of B){ const vx = q.x - q.px, vy = q.y - q.py; if (vy < -0.9 && !(q.free > 0)) q.py = q.y + 0.9; if (Math.abs(vx) < 0.004) q.px = q.x; if (Math.abs(vy) < 0.004) q.py = q.y; if (q.free > 0) q.free -= dt; }
      return T.hits;
    };
    T.push = (f) => { for (const q of T.b){ const [vx, vy] = f(q); q.px = q.x - vx; q.py = q.y - vy; q.free = 0.4; } };
    T.moving = () => T.b.some(q => Math.hypot(q.x - q.px, q.y - q.py) > 0.07 || q.r0 < 1);
    return T;
  }
  Mi.bathTub = Tub;

  function make(api){
    const { rng, pet, level } = api, P = plan(level), drops = P.drops && P.drops + api.ease * 5, name = api.name, tub = Tub(rng);
    let back = null, front = null, z = 1.5, x0 = 0, y0 = 0, wide = false, aim = TW / 2, now = 0, next = 0, shelf = -1, swapped = false, left = drops, cool = 0, score = 0, made = 0, combo = 0, comboT = 0, over = 0, slosh = 2, kickT = 0, acc = 0, wave = 0, happy = 0, hat = 0, sel = false, floats = [], ended = false, dropped = 0, top = 0, big = 0, petX = 0, petY = 0, ps = 2, warned = 0, rest = 0, shelfAt = null, sloshAt = null, nextAt = null, first = true;
    const bag = [], draw1 = () => { if (!bag.length){ for (const [k, n] of [[0, 3], [1, 3], [2, 3], [3, 2], [4, 1]]) for (let i = 0; i < n; i++) bag.push(k); for (let i = bag.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
    now = draw1(); next = draw1();
    const c0 = api.course; for (let i = 0; i < P.mud; i++) tub.add(-1, 14 + c0() * 72, TH - 8 - c0() * 24, { r: 6 + c0() * 2.5, r0: 1, hp: 2 }); for (let i = 0; i < 400; i++) tub.step(1 / 120);
    const X = v => x0 + v * z, Y = v => y0 + v * z;
    function resize(){
      const W = api.W, H = api.H, t = api.top; wide = W > H * 1.1;
      if (wide){ z = Math.min((H - t - 26 - 8) / TH, W * 0.42 / TW); x0 = Math.round(W / 2 - TW * z / 2); y0 = Math.round(H - 8 - TH * z); }
      else { z = Math.min((W - 26) / TW, (H - t - 66 - 34) / TH); x0 = Math.round((W - TW * z) / 2); y0 = Math.round(H - 40 - TH * z); }
      ps = Math.max(1, Math.floor(Math.min(wide ? (x0 - 6) / 26 : (y0 - t) / 26, 4) * 2) / 2); if (wide) ps = Math.min(ps, Math.floor((H - t - 40) / 34 * 2) / 2);
      petX = wide ? Math.round(x0 / 2) : Math.round(W * 0.5); petY = wide ? H - 16 : y0 + 9 * ps;
      const bx = wide ? Math.round(x0 + TW * z + (W - x0 - TW * z) / 2) : 0; nextAt = wide ? [bx - 26, t + 36] : [24, t + 24]; shelfAt = wide ? [bx + 26, t + 36] : [W - 26, t + 24]; sloshAt = wide ? [bx, H - 26, 44] : [W / 2, H - 17, 44];
      back = api.layer(g => {
        const wall = wide ? H - 22 : y0 + TH * z * 0.62;
        for (let y = 0; y < wall; y += 14) for (let x = 0; x < W; x += 14){ const o = (x * 7 + y * 13) % 11; px(g, o < 3 ? '#bfe0ee' : '#cbe8f3', x, y, 14, 14); px(g, '#e2f4fb', x, y, 14, 0.5); px(g, '#e2f4fb', x, y, 0.5, 14); px(g, '#b0d6e7', x, y + 13.5, 14, 0.5); px(g, '#b0d6e7', x + 13.5, y, 0.5, 14); if (o === 0){ px(g, '#ffffff', x + 6, y + 4, 2, 6); px(g, '#ffffff', x + 4, y + 6, 6, 2); px(g, '#ffd166', x + 6, y + 6, 2, 2); } }
        px(g, '#8cc4dd', 0, wall - 4, W, 4); for (let y = wall; y < H; y += 8) for (let x = 0; x < W + 24; x += 24){ const o = (y - wall) / 8 % 2 * 12; px(g, (x + y) % 5 < 2 ? '#dcb888' : '#e4c397', x - o, y, 24, 8); px(g, '#f2dbb8', x - o, y, 24, 0.5); px(g, '#cfa877', x - o, y + 7.5, 24, 0.5); px(g, '#cfa877', x - o + 23.5, y, 0.5, 8); } px(g, '#b98c5e', 0, wall, W, 1);
        if (wide){ disc(g, '#e58aa6', petX, petY + 2, 20 * ps * 0.8, 6); disc(g, '#ffb3c6', petX, petY + 1, 20 * ps * 0.8, 5.5); }
      });
      // the glass: the water behind the bubbles, and the tub's rim and feet round it
      front = api.layer(g => {
        const w = TW * z, h = TH * z; for (const [d, c] of [[5.5, '#7d93a8'], [5, '#f0f5f9'], [2.5, '#d5e0ea'], [0.5, '#7d93a8']]) for (let j = 0; j < (h + d) * 2; j++){ const y = j / 2, inset = y > h + d - 6 ? Math.pow((y - h - d + 6) / 6, 2) * 5 : 0; px(g, c, x0 - d + inset, y0 - 4 + y, d * 2 + w - inset * 2, 0.5); }
        const wa = ['#a5dcf2', '#93d2ee', '#82c7e8', '#72bbe1']; wa.forEach((c, i) => { const y = y0 + h * i / 4; px(g, c, x0, y, w, h / 4 + 0.5); if (i) for (let a = 0; a < w; a += 1.5) px(g, wa[i - 1], x0 + a, y + (a % 3 ? 0 : 1), 0.5, 0.5); }); for (let i = 0; i < 26; i++) px(g, '#c8ecfa', x0 + ((i * 37) % 97) / 100 * w, y0 + ((i * 53) % 95) / 100 * h + 3, 2 + i % 3, 0.5);
        px(g, '#a5dcf2', x0, y0 - 4, w, 4.5); // open at the top
        px(g, '#f0f5f9', x0 - 8, y0 - 6, 8, 4); px(g, '#7d93a8', x0 - 8, y0 - 6.5, 8, 0.5); px(g, '#7d93a8', x0 - 8, y0 - 2, 8, 0.5); px(g, '#f0f5f9', x0 + w, y0 - 6, 8, 4); px(g, '#7d93a8', x0 + w, y0 - 6.5, 8, 0.5); px(g, '#7d93a8', x0 + w, y0 - 2, 8, 0.5);
        for (const s of [0.16, 0.84]){ disc(g, '#8a5f1c', x0 + w * s, y0 + h + 4.5, 7, 4); disc(g, '#ffcf5c', x0 + w * s, y0 + h + 4, 6.5, 3.5); disc(g, '#ffe9a8', x0 + w * s - 2, y0 + h + 3, 2, 1); }
      });
      // cut the water out of the wall behind: nothing to do, the glass is drawn over the animal's feet
    }
    const goal = () => P.soak ? score >= P.marks[0] : made >= P.want[1];
    function tell(){ api.hint(P.soak ? 'A long soak: ' + (score < P.marks[0] ? P.marks[0] : score < P.marks[1] ? P.marks[1] : P.marks[2]) + ' points for the next star' : 'Make ' + (P.want[1] > 1 ? P.want[1] + ' times ' + NAMES[P.want[0]] + ': ' + made + ' done' : NAMES[P.want[0]]) + '. ' + left + ' left'); api.progress(P.soak ? score / P.marks[2] : Math.max(made / P.want[1], Math.max(0, top) / P.want[0] * 0.9 / P.want[1])); }
    const clampX = x => { const r = KIND[now][3]; return Math.max(r, Math.min(TW - r, x)); };
    function let_go(){
      if (cool > 0 || ended || api.over || drops && left <= 0) return; const x = clampX(aim) + (rng() - 0.5) * 0.3; tub.add(now, x, -KIND[now][3] - 4, { r0: 1, t: 0 }); api.sfx('drop'); dropped++; comboT = combo = 0; if (drops) left--; now = next; next = draw1(); swapped = false; cool = 0.42; tell(); first = false;
      if (P.kick && dropped % P.kick === P.kick - 1) kickT = 1.6;
    }
    function swap(){ if (swapped || ended || drops && left <= 1 && shelf < 0) return; api.sfx('card'); swapped = true; if (shelf < 0){ shelf = now; now = next; next = draw1(); } else [shelf, now] = [now, shelf]; }
    function splash(){ if (!slosh || ended) return; slosh--; const d = rng() < 0.5 ? -1 : 1; tub.push(q => [d * (0.9 + rng() * 0.7) * (q.k < 0 ? 0.6 : 1), -(0.8 + rng() * 0.9) * Math.min(1, 12 / q.r + 0.35)]); wave = 1; api.sfx('kick'); api.shake(3); api.pop(X(TW / 2), Y(0), ['#dff6ff', '#7fc8ea', '#ffffff'], 26, 80); api.say('Slosh!', X(50), Y(20), { c: '#2f7fae', size: 12 }); }
    function kick(){ const s = rng() < 0.5 ? 0 : TW; tub.push(q => { const d = Math.hypot(q.x - s, q.y - TH), f = Math.max(0, 1 - d / 75); return [(s ? -1 : 1) * f * 1.7, -f * 2.1]; }); api.sfx('kick'); api.shake(2.5); wave = 0.7; api.pop(X(s), Y(TH - 8), ['#dff6ff', '#7fc8ea', '#ffffff'], 16, 70); api.say(name + ' kicks!', X(50), Y(30), { c: '#2f7fae' }); }
    function merged(a, b){
      const k = a.k, x = (a.x * a.m + b.x * b.m) / (a.m + b.m), y = (a.y + b.y) / 2; tub.b = tub.b.filter(q => q !== a && q !== b); combo = comboT > 0 ? combo + 1 : 1; comboT = 1; big = Math.max(big, combo);
      const pts = WORTH(k + 1) * Math.min(5, combo) * (k === 10 ? 3 : 1); score += pts; happy = 0.8; hat = Math.min(9, hat + 0.12);
      api.pop(X(x), Y(y), [KIND[k][1], KIND[k][2], '#ffffff'], 7 + k * 2, 34 + k * 7); if (k < 10){ const n = tub.add(k + 1, x, y, { r0: 0.62 }); n.glow = 0.4; top = Math.max(top, k + 1); if (!P.soak && k + 1 === P.want[0]){ made++; api.say(NAMES[k + 1].replace(/^an? /, '').replace(/^./, c => c.toUpperCase()) + '!', X(x), Y(y), { size: 14, c: '#c2476f', life: 1.6 }); api.burst(X(x), Y(y), 'spark', 16); api.giggle(); } } else { api.say('Two whales!', X(x), Y(y), { size: 15, life: 2, c: '#4c63c2' }); }
      api.sfx(k > 5 ? 'bigmerge' : 'merge', 0.02); api.good(X(x), Y(y) - 8, combo > 1 ? combo + ' at once! x' + Math.min(5, combo) : ' '); if (k > 5){ api.shake(k - 3); api.hold(0.05); }
      for (const m of tub.b) if (m.k < 0 && Math.hypot(m.x - x, m.y - y) < m.r + KIND[Math.min(10, k + 1)][3] + 4){ m.hp--; api.pop(X(m.x), Y(m.y), ['#7a5236', '#96694a'], 8, 40); m.r *= 0.8; m.m = m.r * m.r; if (m.hp <= 0){ m.gone = true; score += 25; api.say('Clean!', X(m.x), Y(m.y), { c: '#7a5236' }); } } tub.b = tub.b.filter(m => !m.gone); tell();
    }
    function stop(won, why){
      if (ended) return; ended = true; if (won && drops) score += left * 15; const s = P.soak ? (score >= P.marks[2] ? 3 : score >= P.marks[1] ? 2 : 1) : left >= drops * 0.25 ? 3 : left >= drops * 0.1 ? 2 : 1;
      api.hint(won ? 'What a bath!' : why); if (!won) api.shake(3); else api.burst(X(50), Y(10), 'heart', 12);
      api.finish({ won, stars: s, score, line: won ? (P.soak ? 'Squeaky clean!' : 'Out of the tub!') : why, tip: why === 'The tub ran over!' ? 'Keep the big ones low and at one side, and slosh when it gets high.' : 'Big ones need to touch: build from one side to the other.' });
    }
    // ---------- her helper in the tests: where would this bubble do most good? ----------
    function surface(x, r){ let y = TH - r; for (const q of tub.b){ const d = Math.abs(q.x - x), R = q.r + r; if (d < R) y = Math.min(y, q.y - Math.sqrt(R * R - d * d)); } return y; }
    function think(k){ const r = KIND[k][3]; let best = null, bs = -1e9; for (let x = r; x <= TW - r; x += 2){ const y = surface(x, r); let v = y * 0.8 + (TW - x) * 0.02 * 0; let on = null, od = 9; for (const q of tub.b){ const d = Math.hypot(q.x - x, q.y - y) - q.r - r; if (d < od){ od = d; on = q; } if (d < 0.8 && q.k === k) v += 120 + (surface(q.x, 1) < q.y - q.r - 3 ? -20 : 0); else if (d < 0.8 && q.k >= 0) v -= q.k < k ? 26 + (k - q.k) * 5 : Math.min(10, (q.k - k) * 2 - 2); } if (y < 14) v -= 200; v += (k >= 3 ? TW - x : x) * 0.12; if (v > bs){ bs = v; best = x; } } return [best, bs]; }
    let plan_ = null;
    return {
      resize, taps: () => true, keys: ['s', 'x'], look: () => ({ score, left, made, n: tub.b.length, top }),
      aid(){ if (cool > 0 || ended || tub.moving() && rest < 0.8) return null; if (over > 0.9 && slosh) return sloshAt.slice(0, 2); const a = think(now); if (!swapped && !(drops && left <= 1)){ const b = think(shelf < 0 ? next : shelf); if (b[1] > a[1] + 45) return shelfAt.slice(0, 2); } return [X(a[0]), Y(20)]; },
      down(x, y){ if (Math.hypot(x - shelfAt[0], y - shelfAt[1]) < 22) return swap(); if (Math.abs(x - sloshAt[0]) < 26 && Math.abs(y - sloshAt[1]) < 13) return splash(); sel = true; aim = (x - x0) / z; },
      move(x, y, id, type){ if (sel || type === 'mouse') aim = (x - x0) / z; }, up(){ if (sel){ sel = false; let_go(); } },
      key(c){ if (c === 'ArrowLeft') aim = clampX(clampX(aim) - 4); else if (c === 'ArrowRight') aim = clampX(clampX(aim) + 4); else if (c === 'ArrowUp' || c === 'x') swap(); else if (c === 's') splash(); else let_go(); },
      update(dt){
        cool = Math.max(0, cool - dt); comboT = Math.max(0, comboT - dt); wave = Math.max(0, wave - dt); happy = Math.max(0, happy - dt); warned = Math.max(0, warned - dt);
        if (kickT > 0){ kickT -= dt; if (kickT <= 0) kick(); }
        acc = Math.min(acc + dt, 0.05); while (acc >= 1 / 120){ acc -= 1 / 120; for (const [a, b] of tub.step(1 / 120).slice()) merged(a, b); }
        for (const q of tub.b) if (q.glow) q.glow = Math.max(0, q.glow - dt); rest = tub.moving() ? rest + dt : 9;
        if (ended) return;
        const high = tub.b.some(q => q.t > 1.2 && q.y - q.r < 0 && Math.abs(q.y - q.py) < 0.35); over = high ? over + dt : Math.max(0, over - dt * 2); if (over > 0.5 && !warned){ warned = 1; api.sfx('danger'); }
        if (over > 2.6 + (api.ease ? 0.8 : 0)){ if (api.gentle){ over = 0; const l = tub.b.filter(q => q.y < TH * 0.5); for (const q of l) api.pop(X(q.x), Y(q.y), ['#ffffff', '#c4ebfa'], 6); tub.b = tub.b.filter(q => !l.includes(q)); api.say('The plug! Room again.', X(50), Y(40)); if (P.soak && dropped > 60) stop(true); } else stop(P.soak && goal(), 'The tub ran over!'); return; }
        if (!P.soak && goal() && !comboT) return stop(true);
        if (P.soak && api.gentle && score >= P.marks[0]) return stop(true);
        if (drops && left <= 0 && cool <= 0 && !comboT && (rest > 3 && rest < 9 || !tub.moving())){ if (api.gentle){ left += 10; api.say('Ten more bubbles!', X(50), Y(30)); tell(); } else stop(goal(), 'Out of bubbles!'); }
      },
      draw(g){
        const t = api.t, w = TW * z; api.lay(g, back); const mood = over > 0.4 || kickT > 0 ? 3 : happy > 0 ? 2 : undefined;
        api.animal(g, pet, petX, petY, { s: ps, shadow: wide, frame: mood, mood: kickT > 0 ? 'annoyed' : over > 0.4 ? 'panic' : happy > 0 ? 'joyful' : over > 0.05 ? 'worried' : 'playful', hop: happy > 0 ? Math.abs(Math.sin(t * 12)) * 3 : 0, turn: kickT > 0 ? Math.sin(t * 30) * 0.04 : 0 });
        if (hat > 0.6){ const n = Math.floor(hat), hy = petY - (31 - api.lift(pet, 1) * 0) * ps + 4; for (let i = 0; i < n; i++){ const a = i * 2.4, r = 2 + (i % 3); disc(g, '#b9d3e4', petX + Math.cos(a) * i * 0.9, hy - i * 0.8 + 0.5, r); disc(g, '#ffffff', petX + Math.cos(a) * i * 0.9, hy - i * 0.8, r); } }
        api.lay(g, front);
        // the line that may not be crossed
        const red = over > 0.3 && Math.floor(t * 8) % 2; for (let i = 0; i < w; i += 6) px(g, over > 0.05 || tub.b.some(q => q.y - q.r < 14 && q.t > 1.2) ? red ? '#ffffff' : '#ff5d7a' : '#ffffff', X(0) + i, Y(0) - 0.5, 3.5, 1);
        const wy = Y(0) + 5; for (let i = 0; i < w; i += 1){ const y = wy + Math.sin(i / 9 + t * 2) * (1 + wave * 5); px(g, '#e4f7ff', X(0) + i, y, 1, 0.5); }
        if (!ended && !api.over){ // the one in hand, and where it will land
          const r = KIND[now][3], a = clampX(aim), ready = cool <= 0, y = surface(a, r); if (ready){ for (let q = 4; q < y - r; q += 6) px(g, '#ffffff', X(a) - 0.5, Y(q), 1, 2.5); g.globalAlpha = 0.35; put(g, ball(now, r * z), X(a), Y(y)); g.globalAlpha = 1; } const hy = Y(-r - 4) + (ready ? 0 : -8 * cool / 0.42);
          put(g, ball(now, r * z), X(a), hy);
        }
        for (const q of tub.b){ const r = q.r * q.r0 * z; put(g, q.k < 0 ? mudball(r) : ball(q.k, r), X(q.x), Y(q.y)); if (q.glow > 0){ g.globalAlpha = q.glow; disc(g, '#ffffff', X(q.x), Y(q.y), r); g.globalAlpha = 1; } }
        // next, the shelf, the slosh button
        const box = (at, k, text, on) => { px(g, '#4a3540', at[0] - 17, at[1] - 15.5, 34, 33); px(g, '#4a3540', at[0] - 17.5, at[1] - 15, 35, 32); px(g, on ? '#fff3c4' : '#fffaf0', at[0] - 17, at[1] - 15, 34, 32); if (k >= 0) put(g, ball(k, Math.min(11, 3 + k * 1.9)), at[0], at[1] - 3); words(g, text, at[0], at[1] + 12.5, 6.5 * Math.min(1.2, api.big)); };
        box(nextAt, next, 'next'); box(shelfAt, shelf, swapped ? 'used' : 'swap', !swapped);
        const [bx, by, bw] = sloshAt; px(g, '#4a3540', bx - bw / 2, by - 11, bw, 22); px(g, '#4a3540', bx - bw / 2 - 0.5, by - 10.5, bw + 1, 21); px(g, slosh ? '#8ed3f0' : '#d8dde2', bx - bw / 2, by - 10.5, bw, 20); px(g, slosh ? '#c4ebfa' : '#e8ecef', bx - bw / 2, by - 10.5, bw, 2); words(g, 'Slosh ' + slosh, bx, by, 8.5 * Math.min(1.15, api.big));
        const sx = wide ? shelfAt[0] - 26 : X(6), sy = wide ? api.top + 68 : api.H - 17; words(g, String(score), sx, sy, 11, '#c2476f'); if (drops){ const lx = wide ? sx : X(94); words(g, left + ' left', lx, wide ? sy + 14 : sy, 9.5, left < 6 ? '#e0405f' : '#4a3540'); }
        if (first) api.hand(g, X(clampX(aim + Math.sin(t * 2) * 16)), Y(34));
      },
    };
  }
  Mi.add('bath', { blurb: 'Two of a kind make the next kind.', tune: 'mini-bath', make,
    news: n => n === 1 ? 'Drop bubbles into the tub. Two of a kind become the next kind.' : n === 3 ? 'New: mud balls. Burst something beside them, twice.' : n === 6 ? 'New: somebody kicks their feet now and then.' : n % 5 === 0 ? 'A long soak: as many bubbles as you like, until the tub runs over.' : `Make ${plan(n).want[1] > 1 ? plan(n).want[1] + ' times ' : ''}${NAMES[plan(n).want[0]]} with ${plan(n).drops} bubbles.`,
    goals: n => { const p = plan(n); return p.soak ? p.marks.map(m => m + ' points') : ['Make it in time', Math.ceil(p.drops * 0.1) + ' bubbles left over', Math.ceil(p.drops * 0.25) + ' bubbles left over']; },
    pic(g){ for (let y = 0; y < 32; y += 8) for (let x = 0; x < 48; x += 8){ px(g, '#cbe8f3', x, y, 8, 8); px(g, '#e2f4fb', x, y, 8, 0.5); px(g, '#e2f4fb', x, y, 0.5, 8); } px(g, '#7d93a8', 5, 9, 38, 23); px(g, '#f0f5f9', 5.5, 9, 37, 23); px(g, '#93d2ee', 8, 9, 32, 21); put(g, ball(6, 8), 17, 22); put(g, ball(4, 5.5), 30, 24); put(g, ball(3, 4), 36, 17); put(g, ball(1, 3), 27, 15); put(g, ball(3, 4), 24, 5); } });
})(typeof self !== 'undefined' ? self : this);
