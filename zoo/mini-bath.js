// Bath time: rub the mud off with a sponge, then pop the bubbles. Nothing runs out and nothing goes wrong.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, tone, icon, keep } = Mi.kit;
  const sponge = () => keep('sponge', () => icon(22, 16, { y: tone(46, 92, 66), g: tone(150, 45, 58), h: tone(40, 80, 50) }, '#7a5a1c', b => { b.rect(1, 5, 20, 7, 'y', 1); b.rect(2, 4, 18, 1, 'y', 0); b.rect(1, 11, 20, 4, 'g', 1); b.rect(2, 14, 18, 1, 'g', 2); for (const [x, y] of [[4, 7], [9, 6], [14, 8], [18, 6], [7, 9], [12, 10]]) b.set(x, y, 'h', 2); }));
  const duck = () => keep('rubberduck', () => icon(18, 16, { y: tone(48, 95, 64), o: tone(24, 95, 60), e: '#241a2a' }, '#8a5a10', b => { b.oval(8, 11, 7, 4, 'y'); b.oval(12, 5.5, 3.6, 3.6, 'y'); b.rect(15, 5, 3, 2, 'o', 1); b.set(13, 4, 'e'); b.tri(1, 5, 4, 10, 1, 11, 'y'); }));
  function bubble(g, x, y, r){
    g.globalAlpha = 0.3; disc(g, '#dff6ff', x, y, r); g.globalAlpha = 1;
    g.fillStyle = '#ffffff'; const n = Math.round(r * 5); for (let i = 0; i < n; i++){ const a = i / n * 6.283; px(g, i % 7 === 0 ? '#ffc8dd' : '#ffffff', x + Math.cos(a) * r - 0.5, y + Math.sin(a) * r - 0.5); }
    px(g, '#ffffff', x - r * 0.5, y - r * 0.5, Math.max(1, r / 4), Math.max(1, r / 4));
  }
  function make(api){
    const { rng, pet } = api, MUD = 9, POP = 12;
    let back = null, front = null, s = 4, cx = 0, feet = 0, water = 0, left = 0, topY = 0, stage = 'scrub', mud = [], foam = [], bubbles = [], popped = 0, hand = null, happy = 0, wiggle = 0;
    // mud sits on the animal itself: points picked from its own picture, spread out, above the water
    const data = api.mask(pet), WL = 25 + Math.min(4, api.lift(pet, 9)); // WL: the picture's row where the water starts (a low-headed animal sits higher)
    const solid = (x, y) => data[(y * 32 + x) * 4 + 3] > 0 && data[((y - 1) * 32 + x) * 4 + 3] > 0 && data[((y + 1) * 32 + x) * 4 + 3] > 0;
    for (let i = 0, gap = 6; mud.length < MUD && i < 1500; i++){
      if (i % 150 === 149) gap *= 0.8;
      const x = 3 + Math.floor(rng() * 26), y = 4 + Math.floor(rng() * (WL - 6));
      if (solid(x, y) && mud.every(m => Math.hypot(m.x - x, m.y - y) > gap)) mud.push({ x, y, d: 1, r: 1.1 + rng() * 0.7, bits: [0, 1, 2, 3].map(() => [(rng() - 0.5) * 2.6, (rng() - 0.5) * 2, 0.7 + rng() * 0.7]) });
    }
    const total = mud.length || 1;
    const at = m => [left + (m.x + 0.5) * s, topY + (m.y + 0.5) * s];
    function blot(m, i, j, z){
      const inR = r => Math.hypot(i, j) <= r * z || m.bits.some(([dx, dy, q]) => Math.hypot(i - dx * z, j - dy * z) <= r * q * 0.75 * z);
      return !inR(m.r) ? null : i <= -1 && j <= -1 ? '#a87a55' : i >= 1 && j >= 1 ? '#6f4a30' : '#8a6040';
    }
    function resize(){
      const W = api.W, H = api.H, tall = H - api.top;
      s = Math.max(2, Math.min(7, Math.floor(Math.min((W - 40) / 30, (tall - 66) / 30))));
      cx = Math.round(W / 2); water = Math.min(H - 62, Math.round(api.top + (tall - 34 * s - 62) * 0.62 + 6 + WL * s + 3 * s)); topY = water - WL * s; left = cx - 16 * s; feet = topY + 31 * s;
      const half = Math.min(W / 2 - 8, 21 * s);
      back = api.layer(g => {
        for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16){ px(g, (x + y) / 16 % 2 ? '#cfeaf5' : '#c3e3f1', x, y, 16, 16); px(g, '#e4f5fb', x, y, 16, 1); px(g, '#e4f5fb', x, y, 1, 16); }
        // a round window with a cloud, and a shelf with bottles
        const wx = Math.round(W * 0.8), wy = api.top + 26; if (W > 260){ disc(g, '#ffffff', wx, wy, 19); disc(g, '#8fd0f0', wx, wy, 16); disc(g, '#ffffff', wx - 3, wy + 4, 8, 4); disc(g, '#ffffff', wx + 4, wy + 2, 6, 4); px(g, '#ffffff', wx - 1, wy - 16, 2, 32); }
        const fy = water + 34; for (let y = fy; y < H; y += 8) for (let x = 0; x < W + 24; x += 24){ const o = (y - fy) / 8 % 2 * 12; px(g, '#e8c9a0', x - o, y, 24, 8); px(g, '#d9b588', x - o, y + 7, 24, 1); px(g, '#d9b588', x - o + 23, y, 1, 8); }
        px(g, '#b98c5e', 0, fy, W, 2);
        disc(g, '#ffb3c6', cx, water + 50, half + 10, 9); disc(g, '#ffd0dc', cx, water + 49, half + 4, 7);
        px(g, '#f0f4f8', cx - half, water - 8, half * 2, 8); px(g, '#c9d6e2', cx - half, water - 8, half * 2, 1); // the far rim
      });
      front = api.layer(g => {
        const h = 42; for (let j = 0; j < h; j++){ const inset = Math.round(j < 4 ? 0 : Math.pow((j - 4) / (h - 4), 2.4) * 16); px(g, j < 5 ? '#ffffff' : j > h - 8 ? '#cfdbe6' : '#eef3f8', cx - half + inset, water + 4 + j, (half - inset) * 2, 1); }
        px(g, '#c9d6e2', cx - half, water + 9, half * 2, 1); px(g, '#ffffff', cx - half + 7, water + 14, 5, 14);
        for (const sx of [-1, 1]){ disc(g, '#ffcf5c', cx + sx * (half - 22), water + 48, 6, 4); px(g, '#e0a93a', cx + sx * (half - 22) - 5, water + 49, 10, 2); }
        for (let i = 0; i < 3; i++){ const hx = cx - 24 + i * 24, hy = water + 23; for (const d of [-2, 2]) disc(g, '#ffb3c6', hx + d, hy, 3); for (let j = 0; j < 5; j++) px(g, '#ffb3c6', hx - 5 + j, hy + 1 + j, 10 - j * 2, 1); }
      });
    }
    function rub(x, y){
      if (stage !== 'scrub') return pop(x, y);
      const moved = hand && hand.on ? Math.hypot(x - hand.x, y - hand.y) : 6;
      if (moved < 0.5) return;
      for (const m of mud){
        if (m.d <= 0) continue; const [mx, my] = at(m);
        if (Math.hypot(mx - x, my - y) > 13 + s * 1.5) continue;
        m.d -= Math.min(moved, 14) / 85; wiggle = 0.25; api.sfx('step', 0.12);
        if (foam.length < 46 && Math.random() < 0.3) foam.push({ x: mx + (Math.random() - 0.5) * 6 * s, y: my + (Math.random() - 0.5) * 4 * s, r: 2 + Math.random() * 3, t: 0 });
        if (m.d <= 0){ api.burst(mx, my, 'spark', 7); api.sfx('splash', 0.25); happy = 1.2; const n = mud.filter(q => q.d <= 0).length; api.progress(n / total * 0.6); if (n === mud.length) toBubbles(); }
      }
    }
    function toBubbles(){ stage = 'pop'; api.hint('So clean! Now pop the bubbles.'); for (let i = 0; i < POP; i++) bubbles.push(fresh(i)); }
    const fresh = i => ({ x: cx + (rng() - 0.5) * Math.min(api.W - 30, 40 * s), y: water + 4 + rng() * 10, r: 8 + rng() * 5, vy: 13 + rng() * 11, ph: rng() * 6, wait: i * 0.35 });
    function pop(x, y){
      for (const b of bubbles){
        if (b.gone || b.wait > 0 || Math.hypot(b.x - x, b.y - y) > b.r + 7) continue;
        b.gone = true; popped++; api.burst(b.x, b.y, 'drop', 8); api.sfx(popped % 2 ? 'tap' : 'place', 0.03); happy = 1; api.progress(0.6 + popped / POP * 0.4);
        if (popped === POP){ stage = 'done'; api.hint('Squeaky clean!'); api.burst(cx, topY + 12 * s, 'heart', 12); api.finish('Squeaky clean!'); }
      }
    }
    return {
      resize,
      aid(){ const m = mud.find(q => q.d > 0), b = bubbles.find(q => !q.gone && q.wait <= 0 && q.y < water - 4); return stage === 'scrub' ? m && at(m) : b && [b.x, b.y]; },
      down(x, y){ hand = { x, y, on: false }; rub(x, y); hand = { x, y, on: true }; },
      move(x, y, id, type){ if (hand && hand.on) rub(x, y); if (hand && hand.on || type === 'mouse') hand = { x, y, on: !!(hand && hand.on) }; },
      up(x, y, id, type){ hand = type === 'mouse' ? { x, y, on: false } : null; },
      update(dt){
        happy = Math.max(0, happy - dt); wiggle = Math.max(0, wiggle - dt);
        for (const f of foam){ f.t += dt; if (stage !== 'scrub') f.y += dt * 26; } foam = foam.filter(f => f.y < water + 2);
        for (const b of bubbles){ if (b.gone) continue; if (b.wait > 0){ b.wait -= dt; continue; } b.y -= b.vy * dt; b.x += Math.sin(api.t * 1.6 + b.ph) * 9 * dt; if (b.y < api.top - 6) Object.assign(b, fresh(0), { wait: 0.1 }); }
      },
      draw(g){
        const t = api.t, W = api.W, H = api.H;
        g.drawImage(back, 0, 0);
        const turn = wiggle > 0 && !api.calm ? Math.sin(t * 30) * 0.03 : 0, hop = stage === 'done' ? Math.abs(Math.sin(t * 7)) * 3 : 0;
        g.save(); g.beginPath(); g.rect(0, 0, W, water + 2); g.clip();
        api.animal(g, pet, cx, feet + 1 * s, { s, shadow: false, turn, hop, frame: happy > 0 ? 2 : undefined });
        g.restore();
        for (const m of mud){ // brown blots that shrink and fade
          if (m.d <= 0) continue; const [x, y] = at(m), z = 0.55 + m.d * 0.45; g.globalAlpha = 0.45 + m.d * 0.55;
          for (const [c, o, q] of [['#6f4a30', 0.25, 1], ['#8a6040', 0, 0.94], ['#a87a55', -0.3, 0.5]]) for (const [dx, dy, r] of [[0, 0, 1], ...m.bits]){ g.fillStyle = c; g.beginPath(); g.ellipse(x + (dx * z * q + o) * s, y + (dy * z * q + o) * s, m.r * (r === 1 ? 1 : r * 0.75) * z * q * s, m.r * (r === 1 ? 0.92 : r * 0.7) * z * q * s, 0, 0, 7); g.fill(); }
          g.globalAlpha = 1;
        }
        for (const f of foam){ const r = Math.min(f.r, f.t * 20); disc(g, '#dcecf5', f.x + 1, f.y + 1, r); disc(g, '#ffffff', f.x, f.y, r); }
        // the water, with foam along it and a rubber duck
        const half = Math.min(W / 2 - 8, 21 * s);
        g.globalAlpha = 0.85; px(g, '#8ed3f0', cx - half + 2, water - 2, half * 2 - 4, 8); g.globalAlpha = 1;
        for (let i = 0; i < half / 5; i++){ const x = cx - half + 8 + i * 10; if (x > cx + half - 6) break; disc(g, '#ffffff', x, water + 1 + Math.sin(t * 2 + i * 1.3) * 1.2, 5 + (i * 7) % 4, 4); }
        g.drawImage(duck(), Math.round(cx + half - 30 + Math.sin(t * 0.8) * 4), Math.round(water - 13 + Math.sin(t * 2) * 1.2));
        g.drawImage(front, 0, 0);
        for (const b of bubbles) if (!b.gone && b.wait <= 0) bubble(g, b.x, b.y, b.r);
        if (stage === 'scrub'){
          if (hand) g.drawImage(sponge(), Math.round(hand.x - 11), Math.round(hand.y - 9));
          else { const m = mud.find(q => q.d > 0); if (m){ const [x, y] = at(m), dx = Math.sin(t * 5) * 8; g.drawImage(sponge(), Math.round(x - 11 + dx), Math.round(y - 9)); api.hand(g, x + dx, y + 5); } }
        }
      },
    };
  }
  Mi.add('bath', { blurb: 'Rub the mud away with the sponge.', tune: 'mini-bath', make,
    pic(g){ px(g, '#c3e3f1', 0, 0, 48, 32); bubble(g, 10, 10, 6); bubble(g, 38, 8, 5); bubble(g, 27, 6, 3); px(g, '#ffffff', 6, 17, 36, 3); px(g, '#eef3f8', 8, 20, 32, 9); for (let i = 0; i < 6; i++) disc(g, '#ffffff', 10 + i * 6, 16, 4); g.drawImage(duck(), 15, 3); } });
})(typeof self !== 'undefined' ? self : this);
