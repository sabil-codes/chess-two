// Fetch: hold a finger where the toy should go and let go. Five throws, always brought back. Three rings of flowers to aim at, a
// tap at the right moment for a catch in the air, a puddle to hop over (or splash through), sometimes a butterfly that is more
// interesting than the ball, and at the end the zoomies. A stick, a flying disc and a squeaky toy join the ball as she plays.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, spr, flower, tuft, lawn, butterfly } = Mi.kit, A = root.ZooArt;
  const TOYS = [['ball', 0, 12], ['stick', 1, 15], ['disc', 2, 16], ['squeaky', 3, 14]]; // from which round on, how wide
  const pile = () => spr('leafpile', 34, 18, g => { const C = ['#c25a2c', '#e0703c', '#f0a23c', '#e8c84a', '#8fbf4a', '#d9862f']; disc(g, '#7a3f1c', 17, 12.5, 16.5, 5.5); for (let i = 0; i < 90; i++){ const a = (i * 2.4) % 6.283, r = Math.sqrt((i * 37 % 100) / 100), x = 17 + Math.cos(a) * r * 15, y = 11 - Math.max(0, (1 - r)) * 6 + Math.sin(a) * r * 5; px(g, C[i % 6], x - 1.5, y, 3, 1.5); px(g, C[(i + 2) % 6], x - 0.5, y - 0.5, 1.5, 2.5); } });
  function make(api){
    const { rng, pet } = api, THROWS = 5, PATS = 5, s = 2, toys = TOYS.filter(q => api.rounds >= q[1]);
    const twist = api.twist([['race', 1, 'A friend joins in!', 1], ['leaves', 3, 'Leaf piles!'], ['puddles', 5, 'After the rain!']]), mate = twist === 'race' ? api.guest() : null;
    let back = null, W = 0, H = 0, hx = 0, hy = 0, state = 'ready', aim = null, held = false, ball = { x: 0, y: 0, z: 0 }, from = null, to = null, k = 0, p = { x: 0, y: 0, face: 1 }, n = 0, stars = 0, rings = [], spotsWet = [], piles = [], fly = null, distract = 0, step = 0, swing = 0, cheer = 0, toy = toys[0], jump = 0, wet = 0, shake = 0, far = 0, startX = 0, startY = 0, air = false, pats = 0, zoom = 0, aimAt = null, m = { x: 0, y: 0, face: 1, step: 0 }, leapt = false, dust = 0;
    const field = () => ({ x0: 22, x1: W - 22, y0: api.top + 36, y1: Math.max(api.top + 70, hy - 66) });
    const inField = (x, y) => { const f = field(); return [Math.max(f.x0, Math.min(f.x1, x)), Math.max(f.y0, Math.min(f.y1, y))]; };
    function setRings(){ // three rings, apart: a wide one, a middling one, and a small golden one that will not sit still
      const f = field(), was = [...spotsWet, ...piles.filter(l => !l.gone)]; rings = [[21, 14, 1], [15, 10, 2], [10, 7, 3]].map(([rx, ry, worth]) => { let b = null, far = -1; for (let i = 0; i < 24; i++){ const x = f.x0 + rx + rng() * Math.max(1, f.x1 - f.x0 - rx * 2), y = f.y0 + ry + rng() * Math.max(1, f.y1 - f.y0 - ry * 2), d = was.length ? Math.min(...was.map(q => Math.hypot(q.x - x, (q.y - y) * 1.3))) : 99; if (d > far){ far = d; b = { x, y }; } } was.push(b); return { x: b.x, y: b.y, rx, ry, worth, hit: 0, ph: rng() * 6, x0: b.x }; });
    }
    function setYard(){
      const f = field(), wetN = twist === 'puddles' ? 3 : 1; spotsWet = Array.from({ length: wetN }, (_, i) => ({ x: Math.max(26, Math.min(W - 26, W * (0.5 + (i - (wetN - 1) / 2) * 0.3) + (rng() - 0.5) * 26)), y: Math.min(hy - 52, f.y1 - 8 - (i % 2) * 34), r: 15 + rng() * 4, last: -9 }));
      piles = twist === 'leaves' ? [0, 1, 2].map(i => ({ x: W * (0.22 + i * 0.28), y: f.y0 + (f.y1 - f.y0) * (0.25 + (i * 0.37) % 0.6), gone: 0 })) : [];
    }
    function resize(){
      const first = !W, ox = hx, oy = hy; W = api.W; H = api.H; hx = Math.round(W / 2 - 14); hy = H - Math.max(24, Math.round(H * 0.07));
      if (first){ p.x = hx + 40; p.y = hy; m.x = hx - 44; m.y = hy + 4; } else { p.x += hx - ox; p.y += hy - oy; m.x = hx - 44; m.y = hy + 4; if (to) [to.x, to.y] = inField(to.x, to.y); if (aim) aim = null; }
      setYard(); setRings();
      back = api.layer(g => {
        lawn(g, rng, W, H);
        for (let x = 0; x < W; x += 0.5){ const y = hy - 30 + Math.sin(x / 23) * 3; px(g, '#c9a869', x, y - 0.5, 0.5, 41); px(g, '#e8cf9a', x, y, 0.5, 40); px(g, '#f5e2b8', x, y, 0.5, 1.5); } for (let i = 0; i < W / 3; i++) px(g, i % 2 ? '#d9bb80' : '#f5e2b8', rng() * W, hy - 24 + rng() * 28, 2, 1);
        const fy = api.top + 4; for (let x = 0; x < W; x += 16){ for (const y of [6, 11]){ px(g, '#8a5a34', x, fy + y - 0.5, 16, 3); px(g, '#d3a878', x, fy + y, 16, 1); px(g, '#c08f5e', x, fy + y + 1, 16, 1); } for (const a of [2, 10]){ px(g, '#8a5a34', x + a - 0.5, fy + 2, 4, 13.5); px(g, '#8a5a34', x + a + 0.5, fy + 1.5, 2, 1); px(g, '#e8bd8e', x + a, fy + 2.5, 3, 12.5); px(g, '#c08f5e', x + a + 2, fy + 3, 1, 12); } }
        g.globalAlpha = 0.12; px(g, '#1f3a1a', 0, fy + 15.5, W, 2.5); g.globalAlpha = 1; px(g, '#4f9a48', 0, 0, W, fy + 2);
        for (let x = -6; x < W + 10; x += 22){ disc(g, '#1f6a38', x + 6, fy - 7.5, 13.5, 11.5); disc(g, '#2f8a4a', x + 6, fy - 8, 13, 11); disc(g, '#45a85a', x + 3, fy - 11, 8, 6); disc(g, '#66c274', x + 1, fy - 13, 3.5, 2.5); if ((x + 6) % 3 === 0) flower(g, x + 10, fy - 6, '#ff9fb5'); }
      });
    }
    function toss(x, y){ if (state !== 'ready' || api.over) return; [x, y] = inField(x, y); aim = null; state = 'fly'; k = 0; air = leapt = false; swing = 0.3; from = { x: hx + 10, y: hy - 22 }; to = { x, y }; startX = p.x; startY = p.y; api.sfx('open', 0.1); api.hint('Go! Tap as it comes down: catch!'); }
    function calling(){ if (state === 'look'){ state = 'back'; fly = null; api.sfx('play', 0.2); api.hint('Good, back you come!'); } }
    const last = () => toy[0] === 'disc' ? 1.75 : 1.3, WIN = [0.7, 0.99]; // seconds in the air, and the part of it in which a leap catches
    const run = (o, tx, ty, v, dt) => { const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy); if (d < v * dt + 0.5){ o.x = tx; o.y = ty; return true; } o.x += dx / d * v * dt; o.y += dy / d * v * dt; if (Math.abs(dx) > 1) o.face = dx > 0 ? 1 : -1; step += dt; return false; };
    function land(){
      const r = rings.slice().reverse().find(q => Math.hypot((to.x - q.x) / (q.rx + 5), (to.y - q.y) / (q.ry + 5)) < 1), l = piles.find(q => !q.gone && Math.hypot(q.x - to.x, q.y - to.y) < 20);
      if (r){ r.hit = 1; stars += r.worth; api.burst(to.x, to.y, 'spark', 8 + r.worth * 5); if (r.worth > 1) api.sfx('coin'); api.good(to.x, to.y - 16, ['In the flowers!', 'Great throw!', 'The golden ring!'][r.worth - 1]); }
      else { api.burst(to.x, to.y, 'spark', 3); if (!air) api.miss(); }
      if (l) scatter(l);
      if (toy[0] === 'squeaky') api.sfx('play', 0.2);
    }
    const scatter = l => { l.gone = 1; api.burst(l.x, l.y - 4, 'leaf', 24); api.sfx('step'); api.say('Crunch!', l.x, l.y - 16); };
    function leap(){ // a tap while it runs: over the puddle, or up to the toy
      if (jump > 0) return; jump = 0.5; api.sfx('tap');
      if (state === 'fly' && k > WIN[0] && k < WIN[1] && !air){ air = true; api.good(to.x, to.y - 34, 'Air catch!'); api.burst(to.x, to.y - 26, 'spark', 12); api.giggle(); }
    }
    function pat(x, y){ if (Math.abs(x - p.x) > 26 || y > p.y + 12 || y < p.y - 62) return; pats++; api.good(p.x, p.y - 50); api.burst(p.x, p.y - 36, 'heart', 4); jump = 0.4; api.progress(0.85 + 0.15 * pats / PATS); if (pats >= PATS) over(); }
    function over(){ state = 'end'; p.face = -1; cheer = 2; api.hint('What a team!'); api.burst(p.x, p.y - 36, 'heart', 10); api.finish(stars ? stars + (stars === 1 ? ' flower star!' : ' flower stars!') : 'What a good fetcher!'); }
    function home(){
      n++; p.face = -1; cheer = 1; api.burst(p.x, p.y - 40, 'heart', 5); api.sfx('love'); api.progress(n / THROWS * 0.85); held = false; aim = null; if (wet){ shake = 0.9; wet = 0; for (let i = 0; i < 12; i++) api.burst(p.x, p.y - 20, 'drop', 1); api.giggle(); api.say('Brrrr!', p.x, p.y - 50); }
      if (n === THROWS){ state = 'zoom'; zoom = 8; aimAt = null; api.hint('Zoomies! Tap them for a pat.'); api.say('Zoomies!', W / 2, H * 0.42, { size: 13, life: 1.6, banner: true, c: '#c2476f' }); return; }
      state = 'ready'; toy = toys[n % toys.length]; setRings(); api.hint(THROWS - n === 1 ? 'Last one! Make it a good one.' : 'Again! ' + (THROWS - n) + ' more throws.');
    }
    return {
      resize, taps: () => ['fly', 'back', 'zoom', 'look'].includes(state),
      aid(){ return state === 'ready' ? [rings[2].x, rings[2].y] : state === 'look' ? [p.x, p.y - 20] : state === 'fly' && k > 0.8 && !leapt ? [ball.x, ball.y] : state === 'zoom' ? [p.x, p.y - 24] : state === 'back' && jump <= 0 && spotsWet.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 34 && q.y > p.y) ? [p.x, p.y] : null; },
      down(x, y){ if (state === 'look') return calling(); if (state === 'zoom') return pat(x, y); if (state === 'ready'){ held = true; aim = inField(x, y); } else if (state !== 'end') leap(); },
      move(x, y, id, type){ if (state === 'ready' && (held || type === 'mouse')) aim = inField(x, y); },
      up(){ if (held && aim){ held = false; toss(aim[0], aim[1]); } held = false; },
      key(c){ if (state === 'look') return calling(); if (state === 'zoom') return pat(p.x, p.y - 20); if (state !== 'ready') return leap(); if (!aim) aim = [W / 2, (field().y0 + field().y1) / 2]; const q = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[c]; if (q) aim = inField(aim[0] + q[0], aim[1] + q[1]); else toss(aim[0], aim[1]); },
      update(dt){
        swing = Math.max(0, swing - dt); cheer = Math.max(0, cheer - dt); jump = Math.max(0, jump - dt); shake = Math.max(0, shake - dt);
        const speed = 100 + H * 0.28, f = field(); for (const r of rings) if (r.worth === 3 && state === 'ready' && !api.calm) r.x = Math.max(f.x0 + 10, Math.min(f.x1 - 10, r.x0 + Math.sin(api.t * 0.9 + r.ph) * 20));
        if (state === 'fly'){
          k += dt / last(); const q = Math.min(1, k), d = toy[0] === 'disc'; ball = { x: from.x + (to.x - from.x) * q + (d ? Math.sin(q * Math.PI) * (to.x > W / 2 ? 26 : -26) : 0), y: from.y + (to.y - from.y) * q, z: Math.sin(q * Math.PI) * (d ? 26 : 50) + (d ? 8 * (1 - q) : 0) };
          const e = Math.max(0, Math.min(1, (q - 0.15) / 0.7)), x0 = p.x; p.x = startX + (to.x - startX) * e; p.y = startY + (to.y + 4 - startY) * e; if (Math.abs(p.x - x0) > 0.2) p.face = p.x > x0 ? 1 : -1; if (e > 0 && e < 1) step += dt;
          if (air && k > 0.9 || q >= 1){ ball.z = 0; api.sfx('place'); land(); state = air ? 'back' : 'chase'; if (air) begin(); }
        } else if (state === 'chase'){ if (run(p, to.x, to.y + 3, speed, dt)){ api.sfx('yum'); state = 'back'; begin(); } }
        else if (state === 'back'){
          const there = run(p, hx + 34, hy, speed * (wet ? 0.8 : 1), dt), left = Math.hypot(hx + 34 - p.x, hy - p.y);
          for (const q of spotsWet) if (Math.hypot(q.x - p.x, (q.y - p.y) * 1.6) < q.r && api.t - q.last > 2){ q.last = api.t; if (jump > 0.02) api.good(p.x, p.y - 44, 'Hop!'); else { wet = 1; api.sfx('splash', 0.2); api.burst(p.x, p.y - 4, 'drop', 14); api.say('Splash!', p.x, p.y - 46); } }
          for (const l of piles) if (!l.gone && Math.hypot(l.x - p.x, l.y - p.y) < 16) scatter(l);
          if (distract && left < far * (1 - distract)){ distract = 0; state = 'look'; fly = { t: 0 }; api.hint(api.name + ' saw a butterfly. Tap to call!'); }
          else if (there) home();
        } else if (state === 'look'){ fly.t += dt; if (fly.t > 5) calling(); }
        else if (state === 'zoom'){ zoom -= dt; if (!aimAt || run(p, aimAt[0], aimAt[1], speed * (api.calm ? 0.6 : 0.95), dt)){ aimAt = [f.x0 + 14 + rng() * (f.x1 - f.x0 - 28), f.y0 + 30 + rng() * (hy - f.y0 - 40)]; } dust -= dt; if (dust <= 0){ dust = 0.14; api.burst(p.x - p.face * 8, p.y, 'spark', 1); } if (zoom <= 0) over(); }
        if (mate){ const busy = state === 'fly' && k > 0.3 || state === 'chase', t2 = busy ? [to.x - 22, to.y + 9] : state === 'zoom' && aimAt ? [p.x - 26, p.y + 8] : [hx - 44, hy + 4], x0 = m.x, dd = Math.hypot(t2[0] - m.x, t2[1] - m.y); m.run = dd > 3; if (m.run){ const v = Math.min(dd, speed * 0.9 * dt); m.x += (t2[0] - m.x) / dd * v; m.y += (t2[1] - m.y) / dd * v; m.step += dt; if (Math.abs(m.x - x0) > 0.2) m.face = m.x > x0 ? 1 : -1; } else m.face = 1; }
      },
      draw(g){
        const t = api.t; api.lay(g, back);
        for (const q of spotsWet){ const r = q.r, w = t - q.last; disc(g, '#5a9a52', q.x, q.y + 0.5, r + 1.5, r * 0.5 + 1.5); disc(g, '#6fb8dc', q.x, q.y, r, r * 0.5); disc(g, '#9bd6ee', q.x - 1, q.y - 1, r * 0.8, r * 0.34); px(g, '#ffffff', q.x - r * 0.5, q.y - 2, 5, 0.5); px(g, '#ffffff', q.x + 1 + Math.sin(t) * 2, q.y + 1, 4, 0.5); if (w < 1){ g.globalAlpha = 1 - w; for (let i = 0; i < 24; i++){ const a = i / 24 * 6.283; px(g, '#ffffff', q.x + Math.cos(a) * r * w, q.y + Math.sin(a) * r * 0.5 * w, 1, 0.5); } g.globalAlpha = 1; } }
        // the rings of flowers
        for (const r of rings){ const gold = r.worth === 3, N = r.worth === 1 ? 12 : r.worth === 2 ? 9 : 7; if (state !== 'ready' && !r.hit) g.globalAlpha = 0.75; if (gold){ g.globalAlpha *= 0.35 + Math.sin(t * 5) * 0.12; disc(g, '#fff3b0', r.x, r.y, r.rx, r.ry); g.globalAlpha = 1; } for (let i = 0; i < N; i++){ const a = i / N * 6.283 + (api.calm ? 0 : t * 0.15 * (gold ? 3 : 1)), fx = r.x + Math.cos(a) * r.rx, fy = r.y + Math.sin(a) * r.ry - (r.hit && !api.calm ? Math.abs(Math.sin(t * 9 + i)) * 4 : 0), c = gold ? '#ffd44f' : ['#ffffff', '#ff9fb5', '#c9a7ff'][i % 3]; px(g, '#4f9a48', fx - 2.5, fy + 0.5, 6, 2.5); px(g, c, fx - 2, fy - 1.5, 4.5, 2.5); px(g, c, fx - 1, fy - 2.5, 2.5, 4.5); px(g, gold ? '#ffffff' : '#ffd166', fx - 0.5, fy - 1, 1.5, 1.5); } g.globalAlpha = 1; if (gold && state === 'ready') put(g, 'ringgold', r.x, r.y - 1, 9); }
        const things = piles.filter(l => !l.gone).map(l => ({ y: l.y, f(){ put(g, pile(), l.x, l.y + 5, 34, true); } }));
        if (state === 'ready' && aim && !api.over){ const fx = hx + 10, fy = hy - 22; for (let i = 1; i < 15; i++){ const q = (i + (api.calm ? 0 : t * 2) % 1) / 15; if (q > 1) continue; g.globalAlpha = 0.5 + q * 0.5; px(g, '#4a3540', fx + (aim[0] - fx) * q - 1.5, fy + (aim[1] - fy) * q - Math.sin(q * Math.PI) * 50 - 1.5, 3, 3); px(g, '#ffffff', fx + (aim[0] - fx) * q - 1, fy + (aim[1] - fy) * q - Math.sin(q * Math.PI) * 50 - 1, 2, 2); } g.globalAlpha = 0.5 + Math.sin(t * 6) * 0.15; disc(g, '#ffffff', aim[0], aim[1], 9, 5); g.globalAlpha = 1; }
        const has = state === 'back' || state === 'look', moving = state === 'chase' || state === 'back' || state === 'zoom' || (state === 'fly' && k > 0.15 && k < 0.85), up = jump > 0 ? Math.sin(jump / 0.5 * 3.14) * 22 : 0, hop = up + (moving && !up ? Math.abs(Math.sin(step * 13)) * 7 : cheer > 0 || api.over ? Math.abs(Math.sin(t * 9)) * 8 : 0);
        const spin = c => { const z = toy[2]; put(g, toy[0], 0, 0, z); };
        if (mate) things.push({ y: m.y, f(){ api.animal(g, mate, m.x, m.y, { s, flip: m.face < 0, hop: m.run ? Math.abs(Math.sin(m.step * 12)) * 7 : 0, frame: m.run ? (Math.floor(m.step * 11) % 2 ? 3 : 0) : undefined }); } });
        things.push({ y: p.y, f(){
          api.animal(g, pet, p.x, p.y, { s, flip: p.face < 0, hop, turn: shake > 0 ? Math.sin(t * 40) * 0.09 : 0, frame: moving && !up ? (Math.floor(step * 11) % 2 ? 3 : 0) : cheer > 0 || up ? 2 : undefined });
          if (has || air && state === 'fly') put(g, toy[0], p.x + p.face * 7, p.y - 14 - (api.calm ? 0 : hop), toy[2]);
        } });
        things.push({ y: hy, f(){ g.globalAlpha = 0.16; disc(g, '#000', hx, hy, 13, 4); g.globalAlpha = 1; const me = A.keeper('up', 0), top = hy - 46 - (swing > 0 ? 3 : 0); if (me.core) root.ZooKeeper.put(g, me, hx - 16, top, 32, 48); else g.drawImage(me, hx - 16, top, 32, 48); if (state === 'ready' && !api.over) put(g, toy[0], hx + 16, hy - 16, toy[2]); } });
        if (state === 'fly' && !air || state === 'chase') things.push({ y: ball.y + 2, f(){ g.globalAlpha = 0.2; disc(g, '#000', ball.x, ball.y + 1, 5 - ball.z / 20, 2); g.globalAlpha = 1; const z = state === 'chase' ? 0 : ball.z; g.save(); g.translate(ball.x, ball.y - 4 - z); if (toy[0] !== 'disc' && state === 'fly' && !api.calm) g.rotate(Math.round(k * 16) * 0.785); spin(); g.restore();
          if (state === 'fly' && k > 0.4){ const q = Math.max(0, (0.84 - k) / 0.44), r = 10 + q * 22, on = k > WIN[0]; for (let i = 0; i < 28; i++){ const a = i / 28 * 6.283; px(g, on ? '#fff07a' : '#ffffff', ball.x + Math.cos(a) * r - 0.75, ball.y - 4 - z + Math.sin(a) * r - 0.75, on ? 2 : 1.5, on ? 2 : 1.5); } } } });
        things.sort((a, b) => a.y - b.y).forEach(o => o.f());
        if (fly) butterfly(g, p.x + p.face * 24 + Math.sin(fly.t * 3) * 8, p.y - 52 + Math.cos(fly.t * 4) * 5, t);
        for (let i = 0; i < stars && i < 15; i++) put(g, 'ringgold', 10 + i * 9, api.top + 24, 8); // what she has won so far
        if (state === 'look') api.hand(g, p.x, p.y - 20);
        if (state === 'ready' && rings.length) api.hand(g, rings[0].x, rings[0].y + 2);
      },
    };
    function begin(){ distract = n === 1 || n === 3 ? 0.35 + rng() * 0.25 : 0; far = Math.hypot(hx + 34 - p.x, hy - p.y); api.hint('Back again! Tap to hop.'); }
  }
  Mi.add('fetch', { blurb: 'Hold on a spot, let go to throw.', tune: 'mini-fetch', make,
    pic(g){ let a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647; lawn(g, r, 48, 32); for (let i = 0; i < 9; i++){ const q = i / 8; px(g, '#4a3540', 6.5 + q * 24, 24.5 - Math.sin(q * 3.14) * 16 - q * 3, 2, 2); px(g, '#ffffff', 7 + q * 24, 25 - Math.sin(q * 3.14) * 16 - q * 3, 1, 1); } for (let i = 0; i < 8; i++){ const v = i / 8 * 6.283; flower(g, 35 + Math.cos(v) * 10, 21 + Math.sin(v) * 7, i % 2 ? '#ffffff' : '#ff9fb5'); } put(g, 'ball', 35, 20, 11); put(g, 'butterfly', 10, 8, 9); } });
})(typeof self !== 'undefined' ? self : this);
