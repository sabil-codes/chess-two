// Dinner time: food falls, the animal runs under what it likes. Its favourites (sim.js likesOf) are in the thought
// bubble. A wrong bite only gets a funny face; what lands on the grass is fine, there is always more.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, food } = Mi.kit, Z = root.ZooSim;
  function make(api){
    const { rng, pet } = api, NEED = 10, likes = [...Z.likesOf(pet)].filter(f => Z.FOODS.some(x => x.id === f)), other = Z.FOODS.map(f => f.id).filter(f => !likes.includes(f)).concat('sock');
    let back = null, x = api.W / 2, goal = x, floor = 0, s = 2, items = [], next = 0.4, got = 0, mouth = 0, yuck = 0, face = 1, bag = [], tried = '', keyT = 0;
    // three wanted for every two not, shuffled, so there is never a long wait for a good one
    function pick(){ if (!bag.length){ for (let i = 0; i < 3; i++) bag.push(likes[Math.floor(rng() * likes.length)]); for (let i = 0; i < 2; i++) bag.push(other[Math.floor(rng() * other.length)]); for (let i = bag.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }
    function resize(){
      const W = api.W, H = api.H; s = H > 300 || W > 300 ? 2 : 1.5; floor = H - Math.max(34, Math.round(H * 0.12)); x = Math.min(W - 24, Math.max(24, x));
      back = api.layer(g => {
        const sky = ['#bfe6fb', '#cdecfb', '#dcf2fa', '#ecf7f4', '#fbf3df']; sky.forEach((c, i) => px(g, c, 0, Math.round(floor * i / 5), W, Math.ceil(floor / 5)));
        const hill = (c, y, a, w, o) => { for (let i = 0; i < W; i++){ const h = Math.round(Math.sin((i + o) / w) * a); px(g, c, i, y + h, 1, floor - y - h + 2); } };
        hill('#b5dfa6', floor - 46, 10, 46, 20); hill('#98d089', floor - 26, 7, 33, 90);
        px(g, '#7cc36a', 0, floor - 4, W, H); for (let i = 0; i < W * 0.9; i++){ const a = Math.floor(rng() * W), b = floor - 2 + Math.floor(rng() * (H - floor)); px(g, '#5fa556', a, b, 1, 2); px(g, '#5fa556', a + 2, b + 1, 1, 1); }
        for (let i = 0; i < W / 14; i++){ const a = Math.floor(rng() * W), b = floor + 4 + Math.floor(rng() * (H - floor)), c = ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][i % 4]; px(g, c, a - 1, b, 3, 1); px(g, c, a, b - 1, 1, 3); }
        // a picnic blanket, for the occasion
        const bw = Math.min(W * 0.8, 200), bx = (W - bw) / 2; for (let j = 0; j < 14; j++) for (let i = 0; i < bw; i += 8) px(g, (Math.floor(i / 8) + Math.floor(j / 5)) % 2 ? '#ffffff' : '#ff9fb5', bx + i + (14 - j) * 0.6, floor + 6 + j, 8, 1);
      });
    }
    const top = () => api.top + 30;
    return {
      resize,
      aid(){ const f = items.filter(q => q.gone == null && likes.includes(q.id) && q.y < floor - 6 * s && Math.abs(q.x - x) / 150 < (floor - 6 * s - q.y) / q.vy + 0.1).sort((a, b) => b.y - a.y)[0]; return f && [f.x, floor]; },
      down(px_){ goal = px_; }, move(px_, y, id, type){ if (type === 'mouse' || api.t > 0) goal = px_; },
      key(k){ if (k === 'ArrowLeft') goal = x - 46; if (k === 'ArrowRight') goal = x + 46; },
      update(dt){
        const W = api.W, to = Math.max(16 * s * 0.7, Math.min(W - 16 * s * 0.7, goal)), d = to - x, v = 150 * dt;
        yuck = Math.max(0, yuck - dt); mouth = Math.max(0, mouth - dt);
        if (Math.abs(d) > 1.5){ x += Math.sign(d) * Math.min(Math.abs(d), yuck > 0 ? v * 0.4 : v); face = d > 0 ? 1 : -1; keyT += dt; }
        next -= dt;
        if (next <= 0 && !api.over && items.length < 7){ next = Math.max(0.62, 1.05 - got * 0.03); const lane = Math.min(150, W * 0.5), lo = Math.max(18, x - lane), nx = lo + rng() * (Math.min(W - 18, x + lane) - lo); /* always within reach */ items.push({ id: pick(), x: nx, y: top() - 6, vy: 40 + got * 1.6 + rng() * 8, ph: rng() * 6, t: 0 }); }
        for (const f of items){
          f.t += dt;
          if (f.gone != null){ f.gone += dt; continue; }
          f.y += f.vy * dt;
          if (!api.over && f.y > floor - 25 * s && f.y < floor - 5 * s && Math.abs(f.x - x) < 11 * s){
            f.gone = 9; const good = likes.includes(f.id);
            if (good){ got++; mouth = 0.5; api.sfx('yum', 0.1); api.burst(x, floor - 30 * s, 'heart', 3); api.progress(got / NEED); if (got === NEED){ api.hint('All full!'); api.burst(x, floor - 24 * s, 'heart', 12); api.finish('Full and happy!'); } }
            else { yuck = 0.9; tried = f.id; api.sfx('meh', 0.2); api.burst(f.x, f.y, 'drop', 4); api.hint(f.id === 'sock' ? 'That is a sock.' : 'Not that one! Look in the bubble.'); setTimeout(() => { if (!api.over) api.hint('Catch the food in the bubble.'); }, 1600); }
          } else if (f.y > floor + 6){ f.y = floor + 6; f.gone = 0; }
        }
        items = items.filter(f => f.gone == null || f.gone < 1.2);
      },
      draw(g){
        const t = api.t; g.drawImage(back, 0, 0);
        for (const f of items){ if (f.gone > 5) continue; g.globalAlpha = f.gone != null ? Math.max(0, 1 - f.gone / 1.2) : 1; if (f.gone == null){ g.globalAlpha = 0.14; disc(g, '#000', f.x, floor + 3, 6 + (f.y / floor) * 4, 2); g.globalAlpha = 1; } const w = 16 * s, sway = f.gone == null ? Math.sin(f.t * 3 + f.ph) * 1.5 : 0; g.drawImage(food(f.id), Math.round(f.x - w / 2 + sway), Math.round(f.y - w), w, w); g.globalAlpha = 1; }
        const moving = Math.abs(goal - x) > 3 && !api.over;
        api.animal(g, pet, x, floor + 4, { s, flip: face < 0, hop: api.over ? Math.abs(Math.sin(t * 7)) * 6 : moving ? Math.abs(Math.sin(keyT * 14)) * 3 : 0, frame: mouth > 0 || yuck > 0 ? 2 : moving ? (Math.floor(t * 9) % 2 ? 3 : 0) : undefined, turn: yuck > 0 && !api.calm ? Math.sin(t * 34) * 0.05 : 0 });
        // what it wants, in a bubble that stays at the top so the falling food never hides it
        const n = likes.length, bw = n * 20 + 8, bx = Math.round(api.W / 2 - bw / 2), by = api.top + 2;
        api.bubble(g, bx, by, bw, 22); likes.forEach((f, i) => g.drawImage(food(f), bx + 6 + i * 20, by + 3));
        disc(g, '#4a3540', x + (bx + bw / 2 - x) * 0.12, floor - 34 * s, 3); disc(g, '#fffaf0', x + (bx + bw / 2 - x) * 0.12, floor - 34 * s, 2);
        api.hand(g, x + Math.sin(t * 2) * 30, floor + 6);
      },
    };
  }
  Mi.add('dinner', { blurb: 'Catch the food in the bubble.', tune: 'mini-dinner', make,
    pic(g){ px(g, '#cdecfb', 0, 0, 48, 32); px(g, '#7cc36a', 0, 26, 48, 6); g.drawImage(food('berries'), 4, 2); g.drawImage(food('fish'), 17, 11); g.drawImage(food('honey'), 30, 4); } });
})(typeof self !== 'undefined' ? self : this);
