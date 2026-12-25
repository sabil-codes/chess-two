// Fetch: hold a finger where the ball should go and let go. Five throws, always brought back. A ring of flowers moves
// about for anyone who wants something to aim at, and now and then a butterfly is more interesting than the ball.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, tone, icon, keep } = Mi.kit, A = root.ZooArt;
  const ballPic = () => keep('ball', () => icon(10, 10, { r: tone(350, 85, 64), w: tone(45, 60, 92) }, '#7a2338', b => { b.oval(5, 5, 3.6, 3.6, 'r'); b.rect(2, 4, 6, 2, 'w', 1); }));
  function butterfly(g, x, y, t){ const o = Math.floor(t * 9) % 2; for (const s of [-1, 1]){ px(g, '#c9a7ff', x + (s < 0 ? -4 + o : 1), y - 3, 4 - o, 4); px(g, '#ffd166', x + (s < 0 ? -3 + o : 1), y + 1, 3 - o, 2); } px(g, '#4a3540', x, y - 3, 1, 6); }
  Mi.kit.butterfly = butterfly;
  function tuft(g, x, y){ px(g, '#5fa556', x, y, 1, 3); px(g, '#5fa556', x + 2, y + 1, 1, 2); px(g, '#5fa556', x - 2, y + 1, 1, 2); }
  function flower(g, x, y, c){ px(g, c, x - 1, y, 3, 1); px(g, c, x, y - 1, 1, 3); px(g, '#ffd166', x, y); }
  Mi.kit.flower = flower; Mi.kit.tuft = tuft;
  function make(api){
    const { rng, pet } = api, THROWS = 5, s = 2;
    let back = null, W = 0, H = 0, hx = 0, hy = 0, state = 'ready', aim = null, held = false, ball = { x: 0, y: 0, z: 0 }, from = null, to = null, k = 0, p = { x: 0, y: 0, face: 1 }, n = 0, ringed = 0, ring = { x: 0, y: 0 }, fly = null, distract = 0, step = 0, swing = 0, cheer = 0;
    const field = () => ({ x0: 22, x1: W - 22, y0: api.top + 34, y1: hy - 62 });
    const inField = (x, y) => { const f = field(); return [Math.max(f.x0, Math.min(f.x1, x)), Math.max(f.y0, Math.min(f.y1, y))]; };
    function moveRing(){ const f = field(); ring = { x: f.x0 + 14 + rng() * (f.x1 - f.x0 - 28), y: f.y0 + 12 + rng() * (f.y1 - f.y0 - 24) }; }
    function resize(){
      const first = !W, ox = hx, oy = hy; W = api.W; H = api.H; hx = Math.round(W / 2 - 14); hy = H - Math.max(24, Math.round(H * 0.07));
      if (first){ p.x = hx + 40; p.y = hy; moveRing(); } else { p.x += hx - ox; p.y += hy - oy; [ring.x, ring.y] = inField(ring.x, ring.y); if (to) [to.x, to.y] = inField(to.x, to.y); if (aim) aim = null; }
      back = api.layer(g => {
        for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) px(g, (x + y) / 16 % 2 ? '#7cc36a' : '#79bf66', x, y, 16, 16);
        for (let i = 0; i < W * H / 420; i++) tuft(g, Math.floor(rng() * W), Math.floor(rng() * H));
        for (let i = 0; i < W * H / 2600; i++) flower(g, Math.floor(rng() * W), Math.floor(rng() * H), ['#ffffff', '#ff9fb5', '#c9a7ff'][i % 3]);
        for (let x = 0; x < W; x += 1){ const y = hy - 30 + Math.sin(x / 23) * 3; px(g, '#e8cf9a', x, y, 1, 40); px(g, '#d9bb80', x, y, 1, 1); px(g, '#d9bb80', x, y + 39, 1, 1); }
        const fy = api.top + 4; for (let x = 0; x < W; x += 16){ px(g, '#c99b6b', x, fy + 6, 16, 2); px(g, '#c99b6b', x, fy + 11, 16, 2); for (const a of [2, 10]){ px(g, '#e0b585', x + a, fy + 3, 3, 12); px(g, '#a47447', x + a + 2, fy + 3, 1, 12); } }
        px(g, 'rgba(0,0,0,0.10)', 0, fy + 15, W, 2); px(g, '#5fa556', 0, 0, W, fy + 2);
        for (let x = -6; x < W + 10; x += 22){ disc(g, '#2f8a4a', x + 6, fy - 8, 13, 11); disc(g, '#45a85a', x + 3, fy - 11, 8, 6); }
      });
    }
    function toss(x, y){ if (state !== 'ready' || api.over) return; [x, y] = inField(x, y); aim = null; state = 'fly'; k = 0; swing = 0.3; from = { x: hx + 10, y: hy - 22 }; to = { x, y }; api.sfx('open', 0.1); api.hint('Go, go, go!'); }
    function calling(){ if (state === 'look'){ state = 'back'; fly = null; api.sfx('play', 0.2); api.hint('Good, back you come!'); } }
    const run = (tx, ty, v, dt) => { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d < v * dt + 0.5){ p.x = tx; p.y = ty; return true; } p.x += dx / d * v * dt; p.y += dy / d * v * dt; if (Math.abs(dx) > 1) p.face = dx > 0 ? 1 : -1; step += dt; return false; };
    return {
      resize,
      aid(){ return state === 'ready' ? [ring.x, ring.y] : state === 'look' ? [p.x, p.y - 20] : null; },
      down(x, y){ if (state === 'look') return calling(); if (state === 'ready'){ held = true; aim = inField(x, y); } },
      move(x, y, id, type){ if (state === 'ready' && (held || type === 'mouse')) aim = inField(x, y); },
      up(x, y){ if (held && aim){ held = false; toss(aim[0], aim[1]); } held = false; },
      key(c){ if (state === 'look') return calling(); if (state !== 'ready') return; if (!aim) aim = [W / 2, (field().y0 + field().y1) / 2]; const m = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[c]; if (m) aim = inField(aim[0] + m[0], aim[1] + m[1]); else toss(aim[0], aim[1]); },
      update(dt){
        swing = Math.max(0, swing - dt); cheer = Math.max(0, cheer - dt);
        const speed = 90 + H * 0.28;
        if (state === 'fly'){
          k += dt / 0.95; const q = Math.min(1, k); ball = { x: from.x + (to.x - from.x) * q, y: from.y + (to.y - from.y) * q, z: Math.sin(q * Math.PI) * 46 };
          if (q > 0.25) run(to.x + 8, to.y + 4, speed * 0.8, dt);
          if (q >= 1){ state = 'chase'; ball.z = 0; api.sfx('place'); if (Math.hypot(to.x - ring.x, to.y - ring.y) < 20){ ringed++; api.burst(to.x, to.y, 'spark', 14); api.sfx('coin'); api.hint('Right in the flowers!'); } else api.burst(to.x, to.y, 'drop', 3); }
        } else if (state === 'chase'){
          if (run(to.x, to.y + 3, speed, dt)){ state = 'back'; api.sfx('yum'); distract = n === 1 || n === 3 ? 0.35 + rng() * 0.25 : 0; k = Math.hypot(hx + 34 - p.x, hy - p.y); }
        } else if (state === 'back'){
          const home = run(hx + 34, hy, speed, dt), leftTo = Math.hypot(hx + 34 - p.x, hy - p.y);
          if (distract && leftTo < k * (1 - distract)){ distract = 0; state = 'look'; fly = { t: 0 }; api.hint(api.name + ' saw a butterfly. Tap to call!'); }
          else if (home){ n++; p.face = -1; cheer = 1; api.burst(p.x, p.y - 40, 'heart', 5); api.sfx('love'); api.progress(n / THROWS); state = 'ready'; moveRing(); held = false; aim = null;
            if (n === THROWS){ api.hint('What a team!'); api.finish(ringed ? ringed + (ringed === 1 ? ' throw' : ' throws') + ' in the flowers!' : 'What a good fetcher!'); } else api.hint(THROWS - n === 1 ? 'Last one! Make it a good one.' : 'Again! ' + (THROWS - n) + ' more throws.'); }
        } else if (state === 'look'){ fly.t += dt; if (fly.t > 5) calling(); }
      },
      draw(g){
        const t = api.t; g.drawImage(back, 0, 0);
        // the ring of flowers
        for (let i = 0; i < 12; i++){ const a = i / 12 * 6.283 + t * 0.15; const fx = Math.round(ring.x + Math.cos(a) * 20), fy = Math.round(ring.y + Math.sin(a) * 13), c = ['#ffffff', '#ff9fb5', '#c9a7ff'][i % 3]; px(g, '#4f9a48', fx - 3, fy, 7, 3); px(g, c, fx - 2, fy - 2, 5, 3); px(g, c, fx - 1, fy - 3, 3, 5); px(g, '#ffd166', fx, fy - 1); }
        const things = [];
        if (state === 'ready' && aim && !api.over){ const fx = hx + 10, fy = hy - 22; for (let i = 1; i < 13; i++){ const q = i / 13; g.globalAlpha = 0.5 + q * 0.5; px(g, '#ffffff', fx + (aim[0] - fx) * q - 1, fy + (aim[1] - fy) * q - Math.sin(q * Math.PI) * 46 - 1, 2, 2); } g.globalAlpha = 0.45 + Math.sin(t * 6) * 0.15; disc(g, '#ffffff', aim[0], aim[1], 9, 5); g.globalAlpha = 1; }
        const has = state === 'back' || state === 'look', moving = state === 'chase' || state === 'back' || (state === 'fly' && k > 0.25);
        things.push({ y: p.y, f(){
          api.animal(g, pet, p.x, p.y, { s, flip: p.face < 0, hop: moving ? Math.abs(Math.sin(step * 13)) * 7 : cheer > 0 || api.over ? Math.abs(Math.sin(t * 9)) * 8 : 0, frame: moving ? (Math.floor(step * 11) % 2 ? 3 : 0) : cheer > 0 ? 2 : undefined });
          if (has) g.drawImage(ballPic(), Math.round(p.x + p.face * 7 - 5), Math.round(p.y - 19 - (moving ? Math.abs(Math.sin(step * 13)) * 7 : 0)));
        } });
        things.push({ y: hy, f(){ g.globalAlpha = 0.16; disc(g, '#000', hx, hy, 13, 4); g.globalAlpha = 1; const me = A.keeper('up', 0), top = hy - 46 - (swing > 0 ? 3 : 0); if (me.core) root.ZooKeeper.put(g, me, hx - 16, top, 32, 48); else g.drawImage(me, hx - 16, top, 32, 48); if (state === 'ready' && !api.over) g.drawImage(ballPic(), hx + 11, Math.round(hy - 20)); } });
        if (state === 'fly' || state === 'chase') things.push({ y: ball.y, f(){ g.globalAlpha = 0.2; disc(g, '#000', ball.x, ball.y + 1, 5 - ball.z / 20, 2); g.globalAlpha = 1; const b = state === 'chase' ? 0 : ball.z; g.drawImage(ballPic(), Math.round(ball.x - 5), Math.round(ball.y - 8 - b)); } });
        things.sort((a, b) => a.y - b.y).forEach(o => o.f());
        if (fly) butterfly(g, Math.round(p.x + p.face * 24 + Math.sin(fly.t * 3) * 8), Math.round(p.y - 52 + Math.cos(fly.t * 4) * 5), t);
        if (state === 'look') api.hand(g, p.x, p.y - 20);
        if (state === 'ready') api.hand(g, ring.x, ring.y + 2);
      },
    };
  }
  Mi.add('fetch', { blurb: 'Hold on a spot, let go to throw.', tune: 'mini-fetch', make,
    pic(g){ px(g, '#7cc36a', 0, 0, 48, 32); for (const [x, y] of [[6, 26], [40, 7], [28, 27], [16, 5]]) tuft(g, x, y); for (let i = 0; i < 9; i++){ const q = i / 8; px(g, '#ffffff', 7 + q * 26, 25 - Math.sin(q * 3.14) * 16 - q * 3, 1, 1); } g.drawImage(ballPic(), 31, 15); flower(g, 42, 25, '#ff9fb5'); flower(g, 5, 9, '#ffffff'); } });
})(typeof self !== 'undefined' ? self : this);
