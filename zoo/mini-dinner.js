// Dinner time: food falls, the animal runs under what it likes. Its favourites (sim.js likesOf) are in the thought bubble. Food
// that lands on the blanket bounces, so there is a second chance; a basket on a parachute and a bird with something in its beak
// wait to be tapped; halfway through it rains only good things. A wrong bite is only funny, and a sock ends up on its head.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, food, put, spr } = Mi.kit, Z = root.ZooSim;
  const basket = () => spr('basket', 18, 13, g => { px(g, '#6b3f1c', 1, 4, 16, 8.5); px(g, '#6b3f1c', 2, 3, 14, 10); for (let j = 0; j < 8; j++) for (let i = 0; i < 15; i++) px(g, (i + (j >> 1)) % 3 ? '#d99a55' : '#b97a3c', 1.5 + i, 4 + j, 1, 1); px(g, '#f0c080', 1, 3.5, 16, 1.5); px(g, '#ff8fb0', 4, 2, 10, 2); px(g, '#fffaf0', 6, 2, 2, 2); px(g, '#fffaf0', 10, 2, 2, 2); });
  const bubble = () => spr('foodbubble', 26, 26, g => { g.globalAlpha = 0.38; disc(g, '#e6f8ff', 13, 13, 12); g.globalAlpha = 1; for (let i = 0; i < 190; i++){ const a = i / 190 * 6.283; px(g, a > 0.6 && a < 2.2 ? '#ff9fc4' : a > 3.6 && a < 5.2 ? '#ffffff' : '#7ebfe0', 13 + Math.cos(a) * 11.5, 13 + Math.sin(a) * 11.5, 0.5, 0.5); } px(g, '#ffffff', 6, 5, 4, 2); px(g, '#ffffff', 5, 7, 2, 3); });
  function make(api){
    const { rng, pet } = api, NEED = 14, likes = [...Z.likesOf(pet)].filter(f => Z.FOODS.some(x => x.id === f)), other = Z.FOODS.map(f => f.id).filter(f => !likes.includes(f)).concat('sock');
    const twist = api.twist([['guest', 1, 'A dinner guest!', 1], ['wind', 3, 'A windy day!'], ['bubbles', 5, 'Bubble picnic!']]), mate = twist === 'guest' ? api.guest() : null;
    let back = null, x = api.W / 2, goal = x, floor = 0, s = 2, items = [], next = 0.4, got = 0, mouth = 0, yuck = 0, face = 1, bag = [], keyT = 0, sock = 0, gifts = [], extra = 7, rain = 0, rained = false, sq = 0, wind = 0, streaks = [], pal = { x: 0, face: -1, eat: 0, step: 0 }, told = 0;
    const say = h => { told = 1.6; api.hint(h); };
    // three wanted for every two not, shuffled, so there is never a long wait for a good one
    function pick(){ if (!bag.length){ for (let i = 0; i < 3; i++) bag.push(likes[Math.floor(rng() * likes.length)]); for (let i = 0; i < 2; i++) bag.push(other[Math.floor(rng() * other.length)]); for (let i = bag.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }
    const good = () => likes[Math.floor(rng() * likes.length)];
    function resize(){
      const W = api.W, H = api.H; s = H > 300 || W > 300 ? 2 : 1.5; floor = H - Math.max(34, Math.round(H * 0.12)); x = Math.min(W - 24, Math.max(24, x)); goal = Math.min(W - 24, Math.max(24, goal)); if (!pal.x) pal.x = W * 0.8; pal.x = Math.min(W - 20, pal.x);
      back = api.layer(g => {
        const sky = ['#a9dcf8', '#b8e3fa', '#c8eafb', '#d8f1fa', '#e8f6f5', '#fbf3df']; sky.forEach((c, i) => { const y = Math.round(floor * i / 6), h = Math.ceil(floor / 6); px(g, c, 0, y, W, h + 1); if (i) for (let a = 0; a < W; a += 2) px(g, sky[i - 1], a, y, 1, 1), px(g, sky[i - 1], a + 1, y + 1.5, 0.5, 0.5); });
        disc(g, '#fff6c9', W * 0.82, api.top + 40, 15); disc(g, '#ffe48a', W * 0.82, api.top + 40, 12); disc(g, '#fff3bd', W * 0.82 - 3, api.top + 37, 6);
        for (const [a, b, z] of [[0.2, 0.2, 1], [0.62, 0.34, 0.8], [0.9, 0.5, 0.7]]){ const X = W * a, Y = api.top + (floor - api.top) * b; disc(g, '#dfeef8', X, Y + 2, 20 * z, 6 * z); disc(g, '#ffffff', X - 8 * z, Y, 10 * z, 6 * z); disc(g, '#ffffff', X + 7 * z, Y - 1, 12 * z, 7 * z); disc(g, '#ffffff', X, Y - 4 * z, 9 * z, 7 * z); }
        const hill = (c, l, y, a, w, o) => { for (let i = 0; i < W; i += 0.5){ const h = Math.sin((i + o) / w) * a; px(g, l, i, y + h, 0.5, 2); px(g, c, i, y + h + 1, 0.5, floor - y - h + 2); } };
        hill('#b5dfa6', '#cdeec0', floor - 46, 10, 46, 20); for (let i = 0; i < W; i += 31){ const y = floor - 46 + Math.sin((i + 20) / 46) * 10; px(g, '#8a6a4a', i - 0.5, y - 2, 1.5, 5); disc(g, '#7dbb70', i, y - 6, 6, 6); disc(g, '#97d088', i - 1.5, y - 8, 3.5, 3); }
        hill('#98d089', '#b3e2a4', floor - 26, 7, 33, 90);
        px(g, '#7cc36a', 0, floor - 4, W, H); px(g, '#a0dc8c', 0, floor - 4, W, 1); for (let i = 0; i < W * 1.4; i++){ const a = rng() * W, b = floor - 2 + rng() * (H - floor); px(g, i % 3 ? '#66ae5b' : '#93d47f', a, b, 0.5, 2); px(g, '#66ae5b', a + 1, b + 0.5, 0.5, 1.5); px(g, '#66ae5b', a - 1, b + 0.5, 0.5, 1.5); }
        for (let i = 0; i < W / 14; i++){ const a = Math.floor(rng() * W), b = floor + 4 + Math.floor(rng() * (H - floor)); Mi.kit.flower(g, a, b, ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][i % 4]); }
        // a picnic blanket, for the occasion
        const bw = Math.min(W * 0.86, 230), bx = (W - bw) / 2; for (let j = 0; j < 36; j++){ const y = j / 2, o = (18 - y) * 0.7; px(g, '#c2577a', bx + o - 0.5, floor + 5 + y, bw - o * 2 + 1, 0.5); for (let i = 0; i < bw - o * 2; i += 7) px(g, (Math.floor(i / 7) + Math.floor(y / 5)) % 2 ? '#fffaf0' : '#ff9fb5', bx + o + i, floor + 5 + y, Math.min(7, bw - o * 2 - i), 0.5); } px(g, '#e07896', bx, floor + 23, bw, 1); for (let i = 2; i < bw; i += 4) px(g, '#ffd0dc', bx + i, floor + 24, 2, 1.5);
      });
    }
    const top = () => api.top + 30, falling = f => f.gone == null && !f.in;
    const add = (id, X, o = {}) => items.push(Object.assign({ id, x: X, y: top() - 6, vy: 40 + Math.min(12, got) * 1.8 + rng() * 8, vx: 0, ph: rng() * 6, t: 0, hits: 0 }, o));
    // something to tap: a basket under a parachute, or the bird
    function treat(){
      const W = api.W; if (gifts.length || api.over) return; const bird = rng() < 0.5;
      gifts.push(bird ? { bird: true, id: good(), dir: rng() < 0.5 ? 1 : -1, x: 0, y: top() + 14 + rng() * (floor - top()) * 0.25, t: 0 } : { x: 34 + rng() * (W - 68), y: top() - 20, t: 0, ph: rng() * 6 }); const b = gifts[0]; if (bird) b.x = b.dir > 0 ? -14 : W + 14;
      say(bird ? 'A bird has a snack. Tap it!' : 'A basket! Tap it to open it.');
    }
    function open(b){
      b.gone = true; api.sfx('open'); if (b.bird){ add(b.id, b.x, { y: b.y + 6, vy: 34 }); api.say('Thank you, bird!', b.x, b.y - 10); api.burst(b.x, b.y, 'spark', 6); b.gone = false; b.id = null; b.dir *= 1.6; return; }
      api.burst(b.x, b.y, 'spark', 12); api.say('Surprise!', b.x, b.y - 12, { c: '#c2476f' }); for (const d of [-1, 0, 1]) add(good(), Math.max(16, Math.min(api.W - 16, b.x + d * 8)), { y: b.y, vy: -34 - Math.abs(d) * -8, vx: d * 26 });
    }
    const hit = (X, Y) => { const b = gifts.find(q => !q.gone && (!q.bird || q.id) && Math.abs(q.x - X) < 22 && Math.abs(q.y - Y) < 26); if (b){ open(b); return true; } const f = items.find(q => q.in && Math.hypot(q.x - X, q.y - 8 - Y) < 17); if (f){ f.in = false; f.vy = 60; api.sfx('tap'); api.burst(f.x, f.y - 8, 'drop', 7); return true; } return false; };
    function eat(f){
      f.gone = 9;
      if (likes.includes(f.id)){
        got++; mouth = 0.5; sq = 0.22; api.sfx('yum', 0.25); api.burst(x, floor - 30 * s, 'heart', 3); api.good(x, floor - 34 * s, f.hits ? 'What a save!' : ''); api.progress(got / NEED);
        if (got === NEED){ api.hint('All full!'); api.burst(x, floor - 24 * s, 'heart', 14); api.giggle(); api.finish('Full and happy!'); }
        else if (got >= NEED / 2 && !rained){ rained = true; rain = 4.2; next = 0.5; say('It is raining snacks!'); api.say('Snack shower!', api.W / 2, api.H * 0.4, { size: 13, life: 1.8, banner: true, c: '#c2476f' }); api.sfx('sparkle'); }
      } else { yuck = 0.9; api.miss(); api.sfx('meh', 0.2); api.burst(f.x, f.y, 'drop', 4); if (f.id === 'sock') sock = 5; say(f.id === 'sock' ? 'That is a sock. It fits, though!' : 'Not that one! Look in the bubble.'); }
    }
    return {
      resize, taps: () => gifts.some(b => !b.gone && (!b.bird || b.id)) || items.some(f => f.in),
      aid(){ const b = gifts.find(q => !q.gone && (!q.bird || q.id) && q.t > 1 && q.x > 10 && q.x < api.W - 10); if (b) return [b.x, b.y]; const u = items.find(q => q.in && q.t > 0.8); if (u) return [u.x, u.y - 8]; const f = items.filter(q => falling(q) && likes.includes(q.id) && q.y < floor - 6 * s && Math.abs(q.x - x) / 150 < (floor - 6 * s - q.y) / Math.max(20, q.vy) + 0.1).sort((a, c) => c.y - a.y)[0]; return f && [f.x, floor]; },
      down(X, Y){ if (!hit(X, Y)) goal = X; }, move(X, y, id, type){ if (type === 'mouse' || api.t > 0) goal = X; },
      key(k){ if (k === 'ArrowLeft') goal = x - 46; if (k === 'ArrowRight') goal = x + 46; if (k === ' ' || k === 'Enter' || k === 'ArrowUp'){ const b = gifts.find(q => !q.gone && (!q.bird || q.id)), f = items.find(q => q.in); if (b) hit(b.x, b.y); else if (f) hit(f.x, f.y - 8); } },
      update(dt){
        const W = api.W, to = Math.max(16 * s * 0.7, Math.min(W - 16 * s * 0.7, goal)), d = to - x, v = 160 * dt;
        yuck = Math.max(0, yuck - dt); mouth = Math.max(0, mouth - dt); sock = Math.max(0, sock - dt); sq = Math.max(0, sq - dt); if (told > 0){ told -= dt; if (told <= 0 && !api.over) api.hint('Catch the food in the bubble.'); }
        if (Math.abs(d) > 1.5){ x += Math.sign(d) * Math.min(Math.abs(d), yuck > 0 ? v * 0.4 : v); face = d > 0 ? 1 : -1; keyT += dt; }
        if (twist === 'wind'){ wind = Math.sin(api.t * 0.5) * 24; if (Math.random() < 0.12 && streaks.length < 14) streaks.push({ x: wind > 0 ? -8 : W + 8, y: top() + Math.random() * (floor - top()), k: Math.floor(Math.random() * 4), t: 0 }); }
        for (const l of streaks){ l.t += dt; l.x += (wind + Math.sign(wind || 1) * 30) * dt; l.y += Math.sin(l.t * 5 + l.k) * 14 * dt; } streaks = streaks.filter(l => l.x > -12 && l.x < W + 12 && l.t < 14);
        next -= dt; rain = Math.max(0, rain - dt);
        if (next <= 0 && !api.over && items.length < (rain > 0 ? 11 : 7)){
          next = rain > 0 ? 0.42 : Math.max(0.62, 1.05 - got * 0.028); const lane = Math.min(150, W * 0.5), lo = Math.max(18, x - lane), nx = lo + rng() * (Math.min(W - 18, x + lane) - lo); /* always within reach */
          const id = rain > 0 ? good() : pick(); add(id, nx, twist === 'bubbles' && likes.includes(id) && rain <= 0 && rng() < 0.6 ? { in: true, vy: 22 } : {});
        }
        extra -= dt; if (extra <= 0 && got > 1 && got < NEED - 1 && rain <= 0){ extra = 8 + rng() * 5; treat(); }
        for (const b of gifts){ b.t += dt; if (b.bird){ b.x += b.dir * 38 * dt; b.y += Math.sin(b.t * 3) * 8 * dt; if (b.x < -20 || b.x > W + 20) b.gone = true; } else { b.y += 19 * dt; b.x += Math.sin(b.t * 1.3 + b.ph) * 10 * dt; if (b.y > floor - 12) open(b); } } gifts = gifts.filter(b => !b.gone);
        for (const f of items){
          f.t += dt;
          if (f.gone != null){ f.gone += dt; continue; }
          f.x = Math.max(12, Math.min(W - 12, f.x + (f.vx + wind * (f.in ? 1.2 : 0.5)) * dt)); f.vx *= 0.985; if (f.hits || f.vy < 30) f.vy += 150 * dt; f.y += f.vy * dt;
          if (f.in){ if (f.y > floor - 26 * s){ f.in = false; f.vy = 50; api.burst(f.x, f.y - 8, 'drop', 5); } continue; }
          if (!api.over && f.y > floor - 25 * s && f.y < floor - 3 * s && Math.abs(f.x - x) < 11 * s) eat(f);
          else if (mate && !likes.includes(f.id) && f.id !== 'sock' && f.y > floor - 22 * s && Math.abs(f.x - pal.x) < 13 * s){ f.gone = 9; pal.eat = 0.8; api.sfx('yum', 0.3); api.burst(pal.x, floor - 26 * s, 'heart', 2); }
          else if (f.y > floor + 8 && f.vy > 0){ if (f.hits++){ f.y = floor + 8; f.gone = 0; } else { f.y = floor + 8; f.vy = -96; api.sfx('step', 0.1); } }
        }
        items = items.filter(f => f.gone == null || f.gone < 1.2);
        if (mate){ pal.eat = Math.max(0, pal.eat - dt); const f = items.filter(q => falling(q) && !likes.includes(q.id) && q.id !== 'sock').sort((a, b) => b.y - a.y)[0], aim = f ? f.x : Math.abs(pal.x - x) < 34 ? (x < W / 2 ? W - 24 : 24) : pal.x, e = aim - pal.x; pal.run = Math.abs(e) > 3; if (pal.run){ pal.x += Math.sign(e) * Math.min(Math.abs(e), 105 * dt); pal.face = Math.sign(e); pal.step += dt; } }
      },
      draw(g){
        const t = api.t; api.lay(g, back);
        for (const l of streaks) px(g, ['#f0a23c', '#e0703c', '#e8c84a', '#8fbf4a'][l.k], l.x, l.y, 3, 1.5), px(g, '#ffffff', l.x + 0.5, l.y, 1, 0.5);
        const show = f => { if (f.gone > 5) return; g.globalAlpha = f.gone != null ? Math.max(0, 1 - f.gone / 1.2) : 1; if (f.gone == null && !f.in){ g.globalAlpha = 0.16; disc(g, '#000', f.x, floor + 8, 5 + (f.y / floor) * 5, 2); g.globalAlpha = 1; } const sway = f.gone == null ? Math.sin(f.t * 3 + f.ph) * 1.5 : 0, w = 16 * s, flat = f.hits && f.vy < -70 ? 0.8 : 1; g.save(); g.translate(f.x + sway, f.y); g.scale(1 / flat, flat); put(g, food(f.id), 0, 0, f.in ? 20 : w * 0.85, true); g.restore(); if (f.in) put(g, bubble(), f.x + sway, f.y - 9, 30); g.globalAlpha = 1; };
        items.filter(f => f.gone != null).forEach(show);
        if (mate) api.animal(g, mate, pal.x, floor + 2, { s: s * 0.9, flip: pal.face < 0, hop: pal.run ? Math.abs(Math.sin(pal.step * 13)) * 3 : 0, frame: pal.eat > 0 ? 2 : pal.run ? (Math.floor(pal.step * 9) % 2 ? 3 : 0) : undefined });
        const moving = Math.abs(goal - x) > 3 && !api.over, hop = api.over ? Math.abs(Math.sin(t * 7)) * 6 : moving ? Math.abs(Math.sin(keyT * 14)) * 3 : 0;
        api.animal(g, pet, x, floor + 6, { s, flip: face < 0, hop, sq: sq > 0 ? Math.sin(sq / 0.22 * 3.14) * 0.09 : 0, frame: mouth > 0 || yuck > 0 ? 2 : moving ? (Math.floor(t * 9) % 2 ? 3 : 0) : undefined, turn: yuck > 0 ? Math.sin(t * 34) * 0.05 : 0 });
        if (sock > 0){ g.globalAlpha = Math.min(1, sock * 2); put(g, food('sock'), x + face * 2, floor + 6 - (30 - api.lift(pet, 1)) * s - (api.calm ? 0 : hop) + 9, 16, true); g.globalAlpha = 1; }
        items.filter(f => f.gone == null).forEach(show);
        for (const b of gifts){ if (b.bird){ g.save(); g.translate(b.x, b.y); if (b.dir < 0) g.scale(-1, 1); put(g, Math.floor(b.t * 8) % 2 ? 'bird2' : 'bird', 0, 0, 22); if (b.id) put(g, food(b.id), 14, 5, 13); g.restore(); } else { const w = api.calm ? 0 : Math.sin(b.t * 1.3 + b.ph) * 0.08; g.save(); g.translate(b.x, b.y); g.rotate(w); put(g, 'chute', 0, -16, 30); put(g, basket(), 0, 6); g.restore(); } if (!b.bird || b.id){ g.globalAlpha = 0.6 + Math.sin(t * 6) * 0.3; px(g, '#ffffff', b.x - 16, b.y - 4, 2, 2); px(g, '#ffffff', b.x + 15, b.y + 4, 2, 2); g.globalAlpha = 1; } }
        // what it wants, in a bubble that stays at the top so the falling food never hides it
        const n = likes.length, bw = n * 21 + 8, bx = Math.round(api.W / 2 - bw / 2), by = api.top + 2;
        api.bubble(g, bx, by, bw, 23); likes.forEach((f, i) => put(g, food(f), bx + 14.5 + i * 21, by + 11, 18));
        for (const [q, r] of [[0.12, 2], [0.3, 1.5]]) if (r){ const X = x + (bx + bw / 2 - x) * q, Y = floor - 34 * s - q * 60; disc(g, '#4a3540', X, Y, r + 1); disc(g, '#fffaf0', X, Y, r + 0.5); }
        api.hand(g, x + Math.sin(t * 2) * 30, floor + 6);
      },
    };
  }
  Mi.add('dinner', { blurb: 'Catch the food in the bubble.', tune: 'mini-dinner', make,
    pic(g){ ['#a9dcf8', '#c8eafb', '#e8f6f5'].forEach((c, i) => px(g, c, 0, i * 9, 48, 10)); px(g, '#7cc36a', 0, 26, 48, 6); px(g, '#a0dc8c', 0, 26, 48, 1); for (let i = 0; i < 40; i += 5) px(g, i % 2 ? '#fffaf0' : '#ff9fb5', 4 + i, 28, 5, 4); put(g, food('berries'), 11, 10, 15); put(g, food('honey'), 38, 11, 15); put(g, food('fish'), 24, 20, 16); } });
})(typeof self !== 'undefined' ? self : this);
