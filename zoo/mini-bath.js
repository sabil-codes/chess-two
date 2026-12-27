// Bath time: rub the mud into foam, rinse it off with the shower, pop the bubbles (big ones split, close ones go off together, a
// golden one has something in it) and rub the animal dry until it is all fluff. From the second bath on she picks a bath bomb for
// the water. Nothing runs out and nothing goes wrong.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, spr, put } = Mi.kit;
  // the water and the bubbles: plain, or as the bath bomb makes them
  const WATER = { plain: ['#8ed3f0', '#c4ebfa', '#ffffff', '#ff9fc4'], bombpink: ['#f7a8c4', '#ffd3e1', '#fff2f7', '#ff8fb5'], bombblue: ['#79b8ee', '#c9e4ff', '#ffffff', '#ffe07a'], bombgreen: ['#86d8b4', '#cdf3e0', '#f5fff9', '#7cc36a'] };
  const TOYS = ['duckling', 'boat', 'froggy', 'duckling'];
  const ball = (r, w, gold) => { r = Math.round(r); return spr('bubble:' + r + w[0] + !!gold, r * 2 + 2, r * 2 + 2, g => { const c = r + 1; g.globalAlpha = gold ? 0.75 : 0.55; disc(g, gold ? '#ffd55e' : w[1], c, c, r); g.globalAlpha = 1; const n = Math.round(r * 16); for (let i = 0; i < n; i++){ const a = i / n * 6.283; px(g, gold ? (a > 0.4 && a < 2.6 ? '#d9902a' : '#fff0b0') : a > 0.6 && a < 2.2 ? w[3] : a > 3.6 && a < 5.2 ? w[2] : '#7ebfe0', c + Math.cos(a) * (r - 0.5) - 0.25, c + Math.sin(a) * (r - 0.5) - 0.25, 0.5, 0.5); } px(g, '#ffffff', c - r * 0.55, c - r * 0.6, r * 0.3, r * 0.18); px(g, '#ffffff', c - r * 0.65, c - r * 0.4, r * 0.16, r * 0.28); px(g, '#ffffff', c + r * 0.4, c + r * 0.45, 1, 1); }); };
  const suds = r => { r = Math.max(1, Math.round(r * 2) / 2); return spr('suds:' + r, r * 2 + 2, r * 2 + 2, g => { disc(g, '#b9d3e4', r + 1, r + 1.5, r); disc(g, '#ffffff', r + 1, r + 0.8, r - 0.2); disc(g, '#e3f1fa', r + 1.6, r + 1.8, r * 0.5); px(g, '#ffffff', r * 0.6 + 0.5, r * 0.6 + 0.5, 1, 1); }); };
  function make(api){
    const { rng, pet } = api, MUD = 9, POP = 16; api.gap = 2;
    let back = null, front = null, s = 4, cx = 0, feet = 0, water = 0, left = 0, topY = 0, stage = 'scrub', mud = [], foam = [], bubbles = [], chain = [], popped = 0, hand = null, happy = 0, wiggle = 0, shake = 0, tint = 'plain', dry = 0, fluff = 0, toys = [], streams = [], quiet = 0, wave = 0, tickled = 0, puffed = 0;
    const twist = api.twist([['race', 2, 'Extra bubbly!'], ['big', 4, 'Giant bubbles!'], ['spin', 6, 'Whirlpool!']]);
    // mud sits on the animal itself: points picked from its own picture, spread out, above the water
    const data = api.mask(pet), WL = 25 + Math.min(4, api.lift(pet, 9)); // WL: the picture's row where the water starts (a low-headed animal sits higher)
    const inside = (x, y) => x >= 0 && x < 32 && y > 0 && y < 31 && data[(y * 32 + x) * 4 + 3] > 0, solid = (x, y) => inside(x, y) && inside(x, y - 1) && inside(x, y + 1);
    for (let i = 0, gap = 6; mud.length < MUD && i < 1500; i++){
      if (i % 150 === 149) gap *= 0.8;
      const x = 3 + Math.floor(rng() * 26), y = 4 + Math.floor(rng() * (WL - 6));
      if (solid(x, y) && mud.every(m => Math.hypot(m.x - x, m.y - y) > gap)) mud.push({ x, y, d: 1, r: 1.1 + rng() * 0.7, bits: [0, 1, 2, 3].map(() => [(rng() - 0.5) * 2.6, (rng() - 0.5) * 2, 0.7 + rng() * 0.7]) });
    }
    const total = mud.length || 1, tickle = mud.length ? mud[Math.floor(rng() * mud.length)] : null; // one place is ticklish
    const at = m => [left + (m.x + 0.5) * s, topY + (m.y + 0.5) * s], onPet = (x, y) => y < water && inside(Math.floor((x - left) / s), Math.floor((y - topY) / s));
    function blot(m, i, j, z){
      const inR = r => Math.hypot(i, j) <= r * z || m.bits.some(([dx, dy, q]) => Math.hypot(i - dx * z, j - dy * z) <= r * q * 0.75 * z);
      return !inR(m.r) ? null : i <= -1 && j <= -1 ? '#a87a55' : i >= 1 && j >= 1 ? '#6f4a30' : '#8a6040';
    }
    function resize(){
      const W = api.W, H = api.H, tall = H - api.top, was = foam.map(f => [(f.x - left) / s, (f.y - topY) / s]);
      s = Math.max(2, Math.min(7, Math.floor(Math.min((W - 40) / 30, (tall - 66) / 30))));
      cx = Math.round(W / 2); water = Math.min(H - 62, Math.round(api.top + (tall - 34 * s - 62) * 0.62 + 6 + WL * s + 3 * s)); topY = water - WL * s; left = cx - 16 * s; feet = topY + 31 * s;
      foam.forEach((f, i) => { f.x = left + was[i][0] * s; f.y = topY + was[i][1] * s; });
      const half = Math.min(W / 2 - 8, 21 * s);
      back = api.layer(g => {
        const wall = water + 34;
        for (let y = 0; y < wall; y += 14) for (let x = 0; x < W; x += 14){ const o = (x * 7 + y * 13) % 11; px(g, o < 3 ? '#c6e6f3' : '#d2edf7', x, y, 14, 14); px(g, '#eaf8fd', x, y, 14, 0.5); px(g, '#eaf8fd', x, y, 0.5, 14); px(g, '#b7dcec', x, y + 13.5, 14, 0.5); px(g, '#b7dcec', x + 13.5, y, 0.5, 14); if (o === 0){ px(g, '#ffffff', x + 6, y + 4, 2, 6); px(g, '#ffffff', x + 4, y + 6, 6, 2); px(g, '#ffd166', x + 6, y + 6, 2, 2); } }
        px(g, '#a9d6ea', 0, wall - 6, W, 2); px(g, '#8cc4dd', 0, wall - 4, W, 4);
        // a round window with a hill outside, and a shelf with bottles
        const window_ = (wx, wy) => { disc(g, '#7fb4cc', wx, wy + 1, 20); disc(g, '#ffffff', wx, wy, 19); disc(g, '#a9dcf5', wx, wy, 16); g.save(); g.beginPath(); g.arc(wx, wy, 16, 0, 7); g.clip(); disc(g, '#8fcf7a', wx - 6, wy + 18, 16, 12); disc(g, '#6fb964', wx + 10, wy + 20, 14, 12); disc(g, '#ffffff', wx - 4, wy - 5, 7, 3); disc(g, '#ffffff', wx + 1, wy - 7, 5, 3); g.restore(); px(g, '#ffffff', wx - 1, wy - 16, 2, 32); px(g, '#ffffff', wx - 16, wy - 1, 32, 2); };
        const shelf = (x, y) => { px(g, '#a47447', x, y, 38, 1); px(g, '#d9ab78', x, y - 2, 38, 2); [['#ff8fb0', 9], ['#7cc3e8', 12], ['#ffd166', 8], ['#8fd6a8', 11]].forEach(([c, h], i) => { const a = x + 3 + i * 9; px(g, '#6b4a5a', a - 0.5, y - 2.5 - h, 7, h + 0.5); px(g, c, a, y - 2 - h, 6, h); px(g, '#ffffff', a + 1, y - h, 1, h - 4); px(g, '#fffaf0', a, y - h + 2, 6, 3); px(g, '#6b4a5a', a + 1.5, y - 5 - h, 3, 2.5); }); };
        if (W > 260){ window_(Math.round(W * 0.84), api.top + 30); shelf(Math.round(W * 0.08), api.top + 44); } else if (topY - api.top > 34) shelf(Math.round(W * 0.06), api.top + 22);
        for (let y = wall; y < H; y += 8) for (let x = 0; x < W + 24; x += 24){ const o = (y - wall) / 8 % 2 * 12; px(g, (x + y) % 5 < 2 ? '#e2c092' : '#e8c9a0', x - o, y, 24, 8); px(g, '#f2dbb8', x - o, y, 24, 0.5); px(g, '#cfa877', x - o, y + 7.5, 24, 0.5); px(g, '#cfa877', x - o + 23.5, y, 0.5, 8); px(g, '#d9b588', x - o + 5, y + 3, 7, 0.5); }
        px(g, '#b98c5e', 0, wall, W, 1.5);
        disc(g, '#e58aa6', cx, water + 51, half + 10, 9); disc(g, '#ffb3c6', cx, water + 50, half + 10, 9); disc(g, '#ffd0dc', cx, water + 49, half + 4, 7); for (let i = -half; i < half; i += 7) px(g, '#ffe5ec', cx + i, water + 53, 3, 1);
        px(g, '#9fb4c6', cx - half - 0.5, water - 8.5, half * 2 + 1, 8.5); px(g, '#f0f4f8', cx - half, water - 8, half * 2, 8); px(g, '#ffffff', cx - half, water - 8, half * 2, 1.5); px(g, '#d5e0ea', cx - half, water - 5, half * 2, 5); // the far rim
      });
      front = api.layer(g => {
        const h = 42; for (let j = -1; j < h * 2; j++){ const y = j / 2, inset = y < 4 ? 0 : Math.pow((y - 4) / (h - 4), 2.4) * 16, w = half - inset; px(g, '#8fa6ba', cx - w - 0.5, water + 4 + y, w * 2 + 1, 0.5); if (j < 0) continue; px(g, y < 5 ? '#ffffff' : y > h - 8 ? '#cddae6' : y > h - 16 ? '#dfe8f0' : '#eef3f8', cx - w, water + 4 + y, w * 2, 0.5); if (y >= 6){ px(g, '#ffffff', cx - w + 5, water + 4 + y, y < 26 ? 4 : 0, 0.5); px(g, '#d3dfea', cx + w - 7, water + 4 + y, 7, 0.5); } }
        px(g, '#8fa6ba', cx - half + 14, water + 46, half * 2 - 28, 0.5); px(g, '#c9d6e2', cx - half, water + 9, half * 2, 1);
        for (const sx of [-1, 1]){ disc(g, '#8a5f1c', cx + sx * (half - 22), water + 49, 6.5, 4.5); disc(g, '#ffcf5c', cx + sx * (half - 22), water + 48.5, 6, 4); disc(g, '#ffe9a8', cx + sx * (half - 22) - 2, water + 47.5, 2, 1); }
        for (let i = 0; i < 3; i++) put(g, spr('tubheart', 12, 11, q => { for (const [c, o] of [['#e58aa6', 1], ['#ffb3c6', 0]]){ disc(q, c, 3.5, 3.5 + o, 3); disc(q, c, 8.5, 3.5 + o, 3); for (let j = 0; j < 12; j++) px(q, c, 0.5 + j * 0.45, 4 + o + j * 0.5, 11 - j * 0.9, 0.5); } px(q, '#ffffff', 2, 2, 1.5, 1); }), cx - 24 + i * 24, water + 26);
      });
      if (stage === 'bomb') bombs();
    }
    const puff = (x, y, r) => { foam.push({ x, y, r, t: 0, vx: 0, vy: 0 }); if (foam.length > 90) foam.shift(); };
    let bombAt = [];
    function bombs(){ bombAt = ['bombpink', 'bombblue', 'bombgreen'].map((id, i) => ({ id, x: cx + (i - 1) * 30, y: water + 24 })); }
    function next(){
      if (stage === 'scrub'){ stage = 'rinse'; api.hint('Now rinse! Move the shower over the foam.'); api.say('All soapy!', cx, topY + 2 * s); for (let i = foam.length; i < 26; i++) puff(left + (6 + rng() * 20) * s, topY + (6 + rng() * (WL - 9)) * s, 3 + rng() * 3); }
      else if (stage === 'rinse' && api.rounds >= 1){ stage = 'bomb'; bombs(); api.hint('Pick a bath bomb for the water.'); }
      else if (stage === 'rinse' || stage === 'bomb'){ stage = 'pop'; api.hint('Pop the bubbles! Close ones pop together.'); for (let i = 0; i < 12; i++) bubbles.push(fresh(i)); const gold = bubbles[4 + Math.floor(rng() * 4)]; gold.gold = TOYS[Math.floor(rng() * TOYS.length)]; gold.r = 11; }
      else if (stage === 'pop'){ stage = 'dry'; dry = 0; api.hint('Wet through! Rub with the towel.'); shake = 0.9; for (let i = 0; i < 14; i++) api.burst(cx + (rng() - 0.5) * 20 * s, topY + rng() * 14 * s, 'drop', 1); api.sfx('splash'); }
    }
    function scrub(x, y, moved){
      let near = false;
      for (const m of mud){
        if (m.d <= 0) continue; const [mx, my] = at(m); if (Math.hypot(mx - x, my - y) > 13 + s * 1.5) continue; near = true;
        m.d -= Math.min(moved, 14) / 80; wiggle = 0.25; api.sfx('step', 0.12);
        if (m === tickle && !tickled && m.d < 0.6){ tickled = 1; happy = 1.4; shake = 0.7; api.giggle(); api.say('That tickles!', mx, my - 12); api.burst(mx, my - 6, 'heart', 4); }
        if (m.d <= 0){ api.burst(mx, my, 'spark', 7); api.good(mx, my - 6); happy = 0.9; for (let i = 0; i < 4; i++) puff(mx + (rng() - 0.5) * 5 * s, my + (rng() - 0.5) * 4 * s, 3 + rng() * 3); const n = mud.filter(q => q.d <= 0).length; api.progress(n / total * 0.38); if (n === mud.length) return next(); }
      }
      // foam stays wherever the sponge goes: hats and beards welcome
      if (onPet(x, y) && foam.length < 70 && moved > 1 && Math.random() < (near ? 0.35 : 0.22)) puff(x + (Math.random() - 0.5) * 3 * s, y + (Math.random() - 0.5) * 2 * s, 2.5 + Math.random() * 3);
    }
    function pop(b, by){
      if (b.gone) return; b.gone = true; popped++; api.burst(b.x, b.y, 'drop', b.r > 12 ? 12 : 7); api.good(b.x, b.y - 8, by === 'chain' && chain.length === 0 ? '' : ''); happy = 0.8;
      if (b.gold){ toys.push({ id: b.gold, x: b.x, y: b.y, vy: 0 }); api.sfx('coin'); api.burst(b.x, b.y, 'spark', 12); api.say(b.gold === 'boat' ? 'A little boat!' : b.gold === 'froggy' ? 'A frog!' : 'A duckling!', b.x, b.y - 14, { c: '#c2476f' }); }
      if (b.r > 13) for (const d of [-1, 0, 1]) bubbles.push(Object.assign(fresh(0), { x: b.x + d * 11, y: b.y - 3, r: 7, wait: 0, vx: d * 34, vy: 12 + Math.abs(d) * 4, safe: 0.35 }));
      for (const o of bubbles) if (!o.gone && !(o.wait > 0) && !(o.safe > 0) && !chain.some(c => c.b === o) && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 5) chain.push({ b: o, t: 0.13 });
      api.progress(0.55 + Math.min(1, popped / POP) * 0.3);
      if (popped >= POP && stage === 'pop') quiet = 0.7;
    }
    const fresh = i => { const heart = i / 12 * 6.283; return { x: twist === 'spin' ? cx + Math.cos(heart) * 60 : cx + (rng() - 0.5) * Math.min(api.W - 30, 44 * s), y: water + 4 + rng() * 10, r: (twist === 'big' ? rng() < 0.55 : rng() < 0.22) ? 15 : 8 + rng() * 4, vx: 0, vy: (twist === 'race' ? 24 : 14) + rng() * 11, ph: rng() * 6, wait: i * (twist === 'race' ? 0.2 : 0.3), safe: 0 }; };
    function rub(x, y){
      const moved = hand && hand.on ? Math.hypot(x - hand.x, y - hand.y) : 6; if (moved < 0.5) return;
      if (stage === 'scrub') scrub(x, y, moved);
      else if (stage === 'pop'){ for (const b of bubbles.slice()) if (!b.gone && !(b.wait > 0) && !(b.safe > 0) && Math.hypot(b.x - x, b.y - y) <= b.r + 7) pop(b); }
      else if (stage === 'dry' && Math.abs(x - cx) < 17 * s && y > topY - 10 && y < water + 14){ dry += Math.min(moved, 16) / (300 + s * 40); wiggle = 0.25; api.sfx('step', 0.12); if (Math.random() < 0.12) api.burst(x, y, 'drop', 1); if (Math.floor(dry * 4) > fluff){ fluff++; puffed = 0.3; api.good(x, y - 10, ['Fluffy...', 'Fluffier...', 'So fluffy!'][fluff - 1]); happy = 1; } api.progress(0.85 + Math.min(1, dry) * 0.15); if (dry >= 1){ stage = 'done'; shake = 0.4; api.hint('Squeaky clean!'); api.burst(cx, topY + 12 * s, 'heart', 14); api.burst(cx, topY + 8 * s, 'spark', 16); api.giggle(); api.finish('Squeaky clean!'); } }
    }
    function tap(x, y){ // a toy in the water squeaks, a bomb drops in
      if (stage === 'bomb'){ const b = bombAt.find(q => Math.hypot(q.x - x, q.y - y) < 16); if (b){ tint = b.id; api.sfx('splash'); for (const d of [-1, 0, 1]) api.burst(cx + d * 20, water, 'spark', 8); api.good(cx, water - 20, 'Fizzzz!'); wave = 1.2; next(); return true; } }
      const t = toys.find(q => Math.hypot(q.x - x, q.y - 6 - y) < 13); if (t && t.in){ t.vy = -46; t.in = false; api.sfx('play', 0.2); api.burst(t.x, t.y - 8, 'heart', 2); return true; }
    }
    return {
      resize,
      aid(){
        if (stage === 'scrub'){ const m = mud.find(q => q.d > 0); return m && at(m); }
        if (stage === 'rinse'){ const f = foam.find(q => !q.off); return f && [f.x, f.y - 8]; }
        if (stage === 'bomb') return [bombAt[1].x, bombAt[1].y];
        if (stage === 'pop'){ const b = bubbles.filter(q => !q.gone && !(q.wait > 0) && !(q.safe > 0) && q.y < water - 4).sort((p, q) => p.y - q.y)[0]; return b && [b.x, b.y]; }
        return stage === 'dry' ? [cx + Math.sin(api.t * 9) * 8 * s, topY + 14 * s] : null;
      },
      down(x, y){ if (tap(x, y)) return; hand = { x, y, on: false }; rub(x, y); hand = { x, y, on: true }; },
      move(x, y, id, type){ if (hand && hand.on) rub(x, y); if (hand && hand.on || type === 'mouse') hand = { x, y, on: !!(hand && hand.on) }; },
      up(x, y, id, type){ hand = type === 'mouse' ? { x, y, on: false } : null; },
      update(dt){
        happy = Math.max(0, happy - dt); wiggle = Math.max(0, wiggle - dt); shake = Math.max(0, shake - dt); wave = Math.max(0, wave - dt); puffed = Math.max(0, puffed - dt);
        for (const f of foam){ f.t += dt; if (f.off){ f.vy += 160 * dt; f.y += f.vy * dt; f.x += f.vx * dt; } }
        foam = foam.filter(f => f.y < water + 2);
        if (stage === 'rinse' && hand && hand.on){
          api.sfx('step', 0.2); for (let i = 0; i < 2; i++) streams.push({ x: hand.x + (Math.random() - 0.5) * 18, y: hand.y + 8, vy: 120 });
          for (const f of foam) if (!f.off && Math.abs(f.x - hand.x) < 13 && f.y > hand.y - 4 && f.y < hand.y + 70){ f.off = true; f.vx = (Math.random() - 0.5) * 40; f.vy = 20; api.sfx('tap', 0.15); }
          if (onPet(hand.x, hand.y + 14)) happy = 0.3;
          const l = foam.filter(f => !f.off).length; api.progress(0.38 + 0.17 * (1 - Math.min(1, l / 26))); if (!l){ api.good(cx, topY + 4 * s, 'All rinsed!'); shake = 0.8; for (let i = 0; i < 12; i++) api.burst(cx + (rng() - 0.5) * 22 * s, topY + 6 * s, 'drop', 1); next(); }
        }
        for (const d of streams){ d.vy += 200 * dt; d.y += d.vy * dt; } streams = streams.filter(d => d.y < water && streams.length < 200);
        for (const c of chain) c.t -= dt; const due = chain.filter(c => c.t <= 0); chain = chain.filter(c => c.t > 0); for (const c of due) if (stage === 'pop') pop(c.b, 'chain');
        for (const b of bubbles){ if (b.gone) continue; if (b.wait > 0){ b.wait -= dt; continue; } b.safe = Math.max(0, b.safe - dt); b.y -= b.vy * dt; b.x += (b.vx + (twist === 'spin' ? Math.cos(api.t * 1.3 + b.ph) * 46 : Math.sin(api.t * 1.6 + b.ph) * 9)) * dt; b.vx *= 0.96; b.x = Math.max(b.r, Math.min(api.W - b.r, b.x)); if (b.y < api.top - 6 || stage === 'dry') Object.assign(b, stage === 'dry' ? { gone: true } : Object.assign(fresh(0), { wait: 0.1, gold: b.gold, r: b.gold ? 11 : b.r }))}
        if (stage === 'pop' && popped < POP && bubbles.filter(b => !b.gone).length < 7) bubbles.push(Object.assign(fresh(0), { wait: 0.2 }));
        if (quiet > 0){ quiet -= dt; if (quiet <= 0) next(); }
        for (const t of toys){ if (t.in) continue; t.vy += 150 * dt; t.y += t.vy * dt; if (t.y > water + 2 && t.vy > 0){ t.y = water + 2; t.in = true; api.burst(t.x, water, 'drop', 5); } }
      },
      draw(g){
        const t = api.t, W = api.W, w = WATER[tint], half = Math.min(W / 2 - 8, 21 * s), wet = stage === 'dry' || stage === 'done';
        api.lay(g, back);
        const turn = shake > 0 ? Math.sin(t * 38) * 0.07 * Math.min(1, shake * 3) : wiggle > 0 ? Math.sin(t * 30) * 0.03 : 0, hop = stage === 'done' ? Math.abs(Math.sin(t * 7)) * 3 : 0;
        g.save(); g.beginPath(); g.rect(0, 0, W, water + 2); g.clip();
        api.animal(g, pet, cx, feet + 1 * s, { s, shadow: false, turn: api.calm ? 0 : turn, hop, sq: puffed > 0 ? -Math.sin(puffed / 0.3 * 3.14) * 0.07 : 0, frame: happy > 0 ? 2 : undefined });
        g.restore();
        for (const m of mud){ // brown blots that shrink and fade, in dots as small as the animal's own, so they look stuck on
          if (m.d <= 0) continue; const [x, y] = at(m), z = 0.55 + m.d * 0.45, q = s / 2; g.globalAlpha = 0.45 + m.d * 0.55;
          for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++){ const v = blot(m, i / 2, j / 2, z); if (v) px(g, v, Math.round(x / q + i - 0.5) * q, Math.round(y / q + j - 0.5) * q, q, q); }
          g.globalAlpha = 1;
        }
        for (const f of foam) put(g, suds(Math.min(f.r, 1 + f.t * 22)), f.x, f.y);
        if (wet && dry < 1){ for (let i = 0; i < 7 * (1 - dry); i++){ const q = (t * 0.7 + i * 0.37) % 1, a = mud[i % mud.length]; if (a){ const [x, y] = at(a); px(g, '#8fd3f0', x + i, y + q * 9 * s * 0.5, 1.5, 2.5); px(g, '#e6f8ff', x + i, y + q * 9 * s * 0.5, 0.5, 1); } } }
        // the water, with foam along it
        g.globalAlpha = 0.88; px(g, w[0], cx - half + 2, water - 2, half * 2 - 4, 8); g.globalAlpha = 1; for (let i = 0; i < half / 6; i++) px(g, w[1], cx - half + 8 + (i * 23 + t * 6) % (half * 2 - 20), water + (i % 3), 5, 0.5);
        for (let i = 0; i < half / 5; i++){ const x = cx - half + 8 + i * 10; if (x > cx + half - 6) break; put(g, suds(3.5 + (i * 7) % 4 / 2), x, water + 2 + Math.sin(t * (wave > 0 ? 9 : 2) + i * 1.3) * (wave > 0 && !api.calm ? 3 : 1.2)); }
        if (tint !== 'plain') for (let i = 0; i < 6; i++){ const q = (t * 0.6 + i / 6) % 1; px(g, w[3], cx - half + 14 + i * (half * 2 - 28) / 5, water - q * 16, 1.5, 1.5); }
        put(g, 'duckling', cx + half - 20 + Math.sin(t * 0.8) * 4, water - 4 + Math.sin(t * 2) * 1.2);
        for (const o of toys){ if (o.in){ o.x += Math.sin(t * 0.7 + o.x) * 0.04; o.y = water + 2; } put(g, o.id, o.x, o.y - 7 + (o.in ? Math.sin(t * 2.2 + 1) * 1.2 : 0)); }
        api.lay(g, front);
        for (const b of bubbles) if (!b.gone && !(b.wait > 0)){ const z = api.calm ? 0 : Math.sin(t * 5 + b.ph) * 0.4; if (b.gold) put(g, b.gold, b.x, b.y, 11); put(g, ball(b.r + z, w, b.gold), b.x, b.y); }
        for (const d of streams){ px(g, '#8fd3f0', d.x, d.y, 1, 4); px(g, '#e6f8ff', d.x, d.y, 0.5, 2); }
        if (stage === 'bomb') bombAt.forEach((b, i) => { const up = api.calm ? 0 : Math.abs(Math.sin(t * 3 + i)) * 3; g.globalAlpha = 0.2; disc(g, '#4a3540', b.x, b.y + 11, 9, 2.5); g.globalAlpha = 1; put(g, b.id, b.x, b.y - up, 20); });
        const tool = { scrub: 'sponge', rinse: 'shower', dry: 'towel' }[stage];
        if (tool){ if (hand) put(g, tool, hand.x, hand.y - (stage === 'rinse' ? 2 : 0), stage === 'dry' ? 26 : 24); else { const p = this.aid(); if (p){ const dx = stage === 'dry' ? 0 : Math.sin(t * 5) * 8; put(g, tool, p[0] + dx, p[1] - (stage === 'rinse' ? 8 : 0), stage === 'dry' ? 26 : 24); api.hand(g, p[0] + dx, p[1] + 5); } } }
      },
    };
  }
  Mi.add('bath', { blurb: 'Rub the mud away with the sponge.', tune: 'mini-bath', make,
    pic(g){ for (let y = 0; y < 32; y += 8) for (let x = 0; x < 48; x += 8){ px(g, '#cdebf6', x, y, 8, 8); px(g, '#e9f8fd', x, y, 8, 0.5); px(g, '#e9f8fd', x, y, 0.5, 8); } const w = WATER.plain; put(g, 'duckling', 24, 11, 15); px(g, '#9fb4c6', 5.5, 17.5, 37, 3); px(g, '#ffffff', 6, 18, 36, 3); px(g, '#eef3f8', 8, 21, 32, 8); px(g, '#cddae6', 9, 27, 30, 2); for (let i = 0; i < 6; i++) put(g, suds(4), 10 + i * 5.6, 17); put(g, ball(6, w), 9, 8); put(g, ball(5, w), 39, 7); put(g, ball(3, w), 33, 14); } });
})(typeof self !== 'undefined' ? self : this);
