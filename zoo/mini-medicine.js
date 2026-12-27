// Medicine match: turn two cards at a time and find the pairs. Each pair is something kind (tea, a scarf, a plaster), and goes
// straight to the animal in bed, who wishes for one of them in its bubble. Then two small things to do by hand: plasters on the
// sore spots, blowing the tea cool, the thermometer, or a gentle stroke. Wrong pairs just turn back.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, spr } = Mi.kit;
  const SAY = { tea: 'Warm tea. Sip, sip.', scarf: 'A soft scarf. So cosy!', plaster: 'A plaster with a heart on it.', leaf: 'Mint leaves. Fresh!', teddy: 'A teddy to hold on to.', honey: 'A spoon of honey. Yum!', soup: 'Hot soup. Slurp!', book: 'A story for later.', lamp: 'A little light. Not so dark now.', blanket: 'One more blanket. Snug!', flowers: 'Flowers! They smell of spring.' };
  const ALL = Object.keys(SAY), NEED = 6;
  const back_ = w => spr('cardback:' + w, w, w, g => { const h = '#ff8fb0'; px(g, '#a8325c', 0.5, 0, w - 1, w); px(g, '#a8325c', 0, 0.5, w, w - 1); px(g, h, 1, 0.5, w - 2, w - 1.5); px(g, h, 0.5, 1, w - 1, w - 2.5); px(g, '#ffb3c6', 1, 0.5, w - 2, 1); px(g, '#e06a90', 1, w - 2, w - 2, 1); for (let y = 5; y < w - 5; y += 5) for (let x = 5 + (y % 2) * 2.5; x < w - 5; x += 5) px(g, '#ff9fbd', x, y, 1, 1); const c = w / 2; disc(g, '#ffd0dc', c, c, w * 0.27); for (const s of [-1, 1]) disc(g, '#e8507e', c + s * 2.4, c - 1.5, 3); for (let i = 0; i < 12; i++) px(g, '#e8507e', c - 5.2 + i * 0.45, c - 0.8 + i * 0.5, 10.4 - i * 0.9, 0.5); px(g, '#ffd0dc', c - 3.5, c - 3, 1.5, 1); });
  const face_ = w => spr('cardface:' + w, w, w, g => { px(g, '#4a3540', 0.5, 0, w - 1, w); px(g, '#4a3540', 0, 0.5, w, w - 1); px(g, '#fffaf0', 1, 0.5, w - 2, w - 1.5); px(g, '#fffaf0', 0.5, 1, w - 1, w - 2.5); px(g, '#eadfd0', 1, w - 2, w - 2, 1); });
  const sore = () => spr('sore', 9, 9, g => { for (const [c, r] of [['#c2476f', 1], ['#ff7aa2', 0]]) for (let i = 0; i < 4; i++){ const a = i * 0.785; for (let k = -8; k <= 8; k++) px(g, c, 4.5 + Math.cos(a) * k * 0.45 - 0.5 - r * 0.5, 4.5 + Math.sin(a) * k * 0.45 - 0.5 - r * 0.5, 1 + r, 1 + r); } px(g, '#ffffff', 4, 4, 1, 1); });
  const steam = () => spr('steam', 22, 14, g => { g.globalAlpha = 0.9; for (const [c, d] of [['#c9d8e2', 1], ['#ffffff', 0]]) for (const [x, y, r] of [[7, 8, 5], [14, 7, 5.5], [11, 5, 4.5]]) disc(g, c, x, y + d, r, r * 0.9); });
  function make(api){
    const { rng, pet } = api, poorly = pet.sick || pet.health < 90, twist = api.twist([['friend', 1, 'A visitor!', 1], ['swap', 3, 'Sleepy cards!']], 0.17), mate = twist === 'friend' ? api.guest() : null;
    const mix = l => { for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const ids = api.rounds ? mix(ALL.slice(0, Math.min(ALL.length, 6 + api.rounds * 2))).slice(0, NEED) : ALL.slice(0, NEED), deck = mix(ids.concat(ids));
    const cards = deck.map((id, i) => ({ id, i, f: 0, up: true, done: false, x: 0, y: 0, ax: null, ay: 0, wig: 0 })); // f: how far turned, 0 back to 1 face; ax, ay: where it is on its way to x, y
    const acts = mix(['plaster', 'tea', 'temp', 'stroke']).slice(0, 2), data = api.mask(pet);
    let back = null, cw = 40, bx = 0, by = 0, s = 3, tx = 0, ty = 0, open = [], lock = 0, peek = 2.6, pairs = 0, flying = [], given = [], happy = 0, sel = -1, wish = null, miss = 0, act = null, sq = 0, did = 0, cols = 3;
    const wants = () => { const l = ids.filter(id => !given.includes(id) && !flying.some(f => f.id === id)); wish = l.length ? l[Math.floor(rng() * l.length)] : null; };
    const spot = p => [bx + (p[0] - 15.5) * s, by - s - api.lift(pet, 8) * s - (31 - p[1]) * s]; // a dot of its picture, on the screen
    function resize(){
      const W = api.W, H = api.H, top = api.top, wide = W > H * 1.15; cols = wide ? 4 : H - top > 260 ? 3 : 4; const rows = 12 / cols, gap = 5;
      const areaW = wide ? W * 0.56 : W - 14, areaH = wide ? H - top - 12 : (H - top) * 0.6;
      cw = Math.floor(Math.min(50, (areaW - gap * (cols - 1)) / cols, (areaH - gap * (rows - 1)) / rows));
      const gw = cols * cw + (cols - 1) * gap, gh = rows * cw + (rows - 1) * gap, x0 = Math.round(wide ? W - 12 - (areaW + gw) / 2 : (W - gw) / 2), y0 = Math.round(wide ? top + 4 + (areaH - gh) / 2 : H - gh - Math.max(14, (H - top) * 0.05));
      cards.forEach(c => { c.x = x0 + (c.i % cols) * (cw + gap); c.y = y0 + Math.floor(c.i / cols) * (cw + gap); c.ax = c.x; c.ay = c.y; }); tx = x0 + gw / 2; ty = y0 + gh / 2;
      const roomH = wide ? H - top : y0 - top; s = Math.max(1, Math.min(3, Math.floor((roomH - 24) / 34 * 2) / 2));
      bx = Math.round(wide ? Math.max(24 * s, (W - areaW) / 2 - 4) : W / 2); by = Math.round(wide ? top + roomH * 0.72 : y0 - 16);
      back = api.layer(g => {
        const fy = wide ? by - 4 : by - 6;
        for (let x = 0; x < W; x += 16){ px(g, '#dff3ea', x, 0, 16, H); px(g, '#d0ebdf', x, 0, 6, H); px(g, '#eefaf4', x + 6, 0, 0.5, H); for (let y = 8 + (x / 16 % 2) * 9; y < fy; y += 18){ px(g, '#ffb3c6', x + 10, y, 3, 1.5); px(g, '#ffb3c6', x + 10.5, y + 1.5, 2, 1); px(g, '#ffb3c6', x + 11, y + 2.5, 1, 0.5); } }
        px(g, '#c9b79c', 0, fy - 4.5, W, 0.5); px(g, '#ffffff', 0, fy - 4, W, 4); px(g, '#e6eee9', 0, fy - 1.5, W, 1.5); for (let y = fy; y < H; y += 10){ px(g, '#e5bd8c', 0, y, W, 10); px(g, '#f0cfa4', 0, y, W, 0.5); px(g, '#c99c69', 0, y + 9.5, W, 0.5); for (let x = (y - fy) % 20 ? 20 : 0; x < W; x += 40){ px(g, '#c99c69', x, y, 0.5, 9); px(g, '#d9ae7c', x + 9, y + 4, 11, 0.5); } }
        // a window with the evening outside, where there is room
        const wx = wide ? bx - 21 * s : 0; if (wx > 20 || !wide && W > 150 && roomH > 110){ const X = wide ? wx : 28, Y = top + 34; px(g, '#a47447', X - 17, Y - 21, 34, 42); px(g, '#ffffff', X - 16, Y - 20, 32, 40); px(g, '#ffd9b0', X - 13, Y - 17, 26, 34); px(g, '#ffc0b0', X - 13, Y - 17, 26, 12); disc(g, '#fff1c4', X + 5, Y - 5, 4); px(g, '#8fc48a', X - 13, Y + 9, 26, 8); px(g, '#ffffff', X - 1, Y - 17, 2, 34); px(g, '#ffffff', X - 13, Y - 1, 26, 2); for (const d of [-1, 1]) for (let j = 0; j < 40; j++) px(g, j % 6 < 3 ? '#ff9fb5' : '#ffb8c9', d < 0 ? X - 18 : X + 18 - 7 + j * 0.06, Y - 22 + j, 7 - j * 0.06, 1); px(g, '#8a5a34', X - 20, Y - 23, 40, 2); }
        // a soft rug where the cards lie
        const rw = Math.min(W - 6, gw + 14), rh = gh + 14, X0 = tx - rw / 2, Y0 = ty - rh / 2; for (const [c, o] of [['#6fae96', 0], ['#a9dcc6', 1], ['#c9eedd', 3]]){ px(g, c, X0 + o + 3, Y0 + o, rw - o * 2 - 6, rh - o * 2); px(g, c, X0 + o, Y0 + o + 3, rw - o * 2, rh - o * 2 - 6); px(g, c, X0 + o + 1.5, Y0 + o + 1, rw - o * 2 - 3, rh - o * 2 - 2); } for (let i = 8; i < rw - 8; i += 9) for (const q of [Y0 + 5, Y0 + rh - 7]) px(g, '#fffaf0', X0 + i, q, 4, 2); for (let i = 6; i < rh - 6; i += 5) for (const q of [X0 - 2.5, X0 + rw]) px(g, '#a9dcc6', q, Y0 + i, 2.5, 1.5);
        const hw = 19 * s, top_ = by - 27 * s, Y = top_ + 14 * s; // the bed: headboard, pillow
        disc(g, '#7a4a34', bx, Y, hw + 5.5, 16 * s + 0.5); disc(g, '#a9745a', bx, Y, hw + 5, 16 * s); disc(g, '#c98f6e', bx, Y, hw + 1, 14 * s); px(g, '#7a4a34', bx - hw - 5.5, Y, hw * 2 + 11, 12 * s); px(g, '#a9745a', bx - hw - 5, Y, hw * 2 + 10, 12 * s); px(g, '#c98f6e', bx - hw - 1, Y, hw * 2 + 2, 12 * s); for (let i = -3; i <= 3; i++) px(g, '#b87d5e', bx + i * hw / 3.4, top_ + 4 * s, 0.5, 20 * s);
        disc(g, '#b9c6d9', bx, by - 12.5 * s, 16.5 * s, 8.5 * s); disc(g, '#e6ecf5', bx, by - 13 * s, 16 * s, 8 * s); disc(g, '#ffffff', bx, by - 14 * s, 15 * s, 7 * s);
      });
    }
    function flip(c){
      if (peek > 0 || lock > 0 || c.up || c.done || open.length > 1 || act || api.over) return;
      c.up = true; open.push(c); api.sfx('tap', 0.03);
      if (open.length < 2) return;
      const [a, b] = open;
      if (a.id === b.id){
        lock = 0.35; pairs++; miss = 0; api.progress(pairs / NEED * 0.7); a.done = b.done = true; open = [];
        const wished = a.id === wish; api.good((a.x + b.x + cw) / 2, Math.min(a.y, b.y) + 6, wished ? 'Just what they wanted!' : ''); if (wished){ api.sfx('coin'); did++; }
        for (const q of [a, b]) flying.push({ id: q.id, x: q.x + cw / 2, y: q.y + cw / 2, k: q === a ? -0.35 : -0.5, first: q === a, wished });
        if (wished) wants();
      } else { lock = 0.95; miss++; api.miss(); }
    }
    function after(){ // a wrong pair is back: a nudge for someone who is stuck, or two cards that swap
      const l = cards.filter(c => !c.done);
      if (miss >= (mate ? 2 : 4)){ miss = 0; const id = l[Math.floor(rng() * l.length)].id; l.filter(c => c.id === id).forEach(c => { c.wig = 1.6; }); if (mate){ api.hint((mate.name || root.ZooSim.kindName(mate)) + ' points at two cards.'); api.sfx('play', 0.3); } }
    }
    function swap(){ const l = cards.filter(c => !c.done && !c.up); if (l.length < 4) return; const [a, b] = mix(l.slice()); [a.i, b.i] = [b.i, a.i]; [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y]; api.sfx('step'); api.hint('Two cards rolled over in their sleep.'); }
    const HINT = { plaster: () => 'Tap the sore spots.', tea: () => 'Too hot! Swipe the steam away.', temp: () => 'Hold, and let go at the heart.', stroke: () => 'Now a gentle stroke for ' + api.name + '.' };
    function begin(){
      const id = acts.shift(); if (!id){ act = { id: 'end' }; api.burst(bx, by - 20 * s, 'spark', 18); api.burst(bx, by - 24 * s, 'heart', 10); api.giggle(); api.hint('Sleep well!'); return api.finish(poorly ? 'All better!' : 'Cosy and well!'); }
      act = { id, t: 0, n: 0, end: 0 }; api.hint(HINT[id]());
      if (id === 'plaster'){ const l = []; for (let i = 0; l.length < 3 && i < 900; i++){ const x = 5 + Math.floor(rng() * 22), y = 5 + Math.floor(rng() * 15); if ([[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]].every(([a, b]) => data[((y + b) * 32 + x + a) * 4 + 3]) && l.every(q => Math.hypot(q.p[0] - x, q.p[1] - y) > (i > 500 ? 5 : 9))) l.push({ p: [x, y], done: false }); } act.spots = l; }
      if (id === 'tea') act.puffs = Array.from({ length: 6 }, (_, i) => ({ x: tx + ((i % 3) - 1) * 21 + (rng() - 0.5) * 8, y: ty - 26 - Math.floor(i / 3) * 13, vx: 0, a: 1, ph: rng() * 6 }));
    }
    function good(x, y, word){ api.good(x, y, word); happy = 1.2; sq = 0.25; act.n++; api.sfx('better', 0.2); api.burst(bx, by - 26 * s, 'heart', 3); }
    function finishAct(){ act.end = 0.9; api.progress(1 - acts.length * 0.15); }
    function handle(x, y, moved, start){
      if (!act || act.end) return;
      if (act.id === 'plaster' && start){ let b = null, d = Math.max(16, 7 * s); for (const q of act.spots){ const p = spot(q.p), e = Math.hypot(p[0] - x, p[1] - y); if (!q.done && e < d){ d = e; b = q; } } if (b){ b.done = true; b.t = act.t; good(...spot(b.p), ['There!', 'Kiss it better!', 'All patched up!'][act.n]); if (act.spots.every(q => q.done)) finishAct(); } }
      if (act.id === 'tea' && moved > 0.5) for (const q of act.puffs) if (!q.vx && Math.hypot(q.x - x, (q.y - y) * 1.2) < 17){ q.vx = (act.dir || 1) * (50 + Math.random() * 40); api.sfx('step', 0.08); api.good(q.x, q.y - 8); if (act.puffs.every(o => o.vx)){ finishAct(); act.end = 1.6; api.say('Just right. Sip!', tx, ty - 34, { c: '#c2476f' }); flying.push({ id: 'tea', x: tx, y: ty, k: -0.5, sip: true }); } }
      if (act.id === 'stroke' && Math.abs(x - bx) < 20 * s && y < by && y > by - 36 * s){ act.n += Math.min(moved, 14) / 260; happy = 0.4; api.sfx('step', 0.18); if (Math.random() < 0.08) api.burst(x, y, 'heart', 1); if (act.n >= (act.m || 0) + 0.34){ act.m = (act.m || 0) + 0.34; api.good(x, y - 14, ['Mmm...', 'So nice...', 'Purrrr!'][Math.round(act.m / 0.34) - 1]); sq = 0.25; } if (act.n >= 1) finishAct(); }
    }
    const bar = () => ({ x: tx - 62, y: ty - 8, w: 124 }), HIT = [0.62, 0.86];
    let last = null;
    return {
      resize, taps: () => !act || act.id === 'plaster' || act.id === 'temp' && act.hold && act.v > 0.72,
      aid(){
        if (act){ if (act.end || act.id === 'end') return null; if (act.id === 'plaster'){ const q = act.spots.find(o => !o.done); return q && spot(q.p); } if (act.id === 'tea'){ const q = act.puffs.find(o => !o.vx); return q && [q.x, q.y]; } if (act.id === 'temp') return [tx, ty]; return [bx + Math.sin(api.t * 6) * 10 * s, by - 22 * s]; }
        if (peek > 0 || lock > 0 || open.length > 1 || flying.length) return null; const c = open.length ? cards.find(q => q !== open[0] && q.id === open[0].id) : cards.find(q => !q.done); return c && [c.x + cw / 2, c.y + cw / 2];
      },
      down(x, y){ sel = -1; last = [x, y]; if (act){ if (act.id === 'temp' && !act.end) act.hold = true; return handle(x, y, 0, true); } const c = cards.find(q => x >= q.x - 2 && x <= q.x + cw + 2 && y >= q.y - 2 && y <= q.y + cw + 2); if (c) flip(c); },
      move(x, y){ if (last && act){ const d = Math.hypot(x - last[0], y - last[1]); if (Math.abs(x - last[0]) > 0.5) act.dir = Math.sign(x - last[0]); handle(x, y, d, false); last = [x, y]; } },
      up(){ last = null; if (act && act.id === 'temp' && act.hold && !act.end){ act.hold = false; if (act.v >= HIT[0] && act.v <= HIT[1]){ good(tx, ty - 24, 'Just right!'); finishAct(); act.end = 1.2; } else if (act.v > 0.1) api.hint('Nearly! Let go at the heart.'); } },
      key(c){
        if (act){ if (act.end) return; if (act.id === 'plaster'){ const q = act.spots.find(o => !o.done); if (q) handle(...spot(q.p), 0, true); } else if (act.id === 'tea'){ const q = act.puffs.find(o => !o.vx); if (q) handle(q.x, q.y, 5); } else if (act.id === 'stroke') handle(bx, by - 20 * s, 14); else if (!act.hold) act.hold = true; else this.up(); return; }
        if (sel < 0){ sel = 0; return; } if (c === 'ArrowLeft') sel = (sel + 11) % 12; else if (c === 'ArrowRight') sel = (sel + 1) % 12; else if (c === 'ArrowUp') sel = (sel + 12 - cols) % 12; else if (c === 'ArrowDown') sel = (sel + cols) % 12; else flip(cards.find(q => q.i === sel));
      },
      update(dt){
        happy = Math.max(0, happy - dt); sq = Math.max(0, sq - dt);
        if (peek > 0){ peek -= dt; if (peek <= 0){ cards.forEach(c => { c.up = false; }); wants(); api.hint('Now find two that match.'); } }
        if (lock > 0){ lock -= dt; if (lock <= 0 && open.length === 2){ open.forEach(c => { c.up = false; }); open = []; after(); } }
        for (const c of cards){ c.f += Math.max(-dt * 6, Math.min(dt * 6, (c.up ? 1 : 0) - c.f)); c.wig = Math.max(0, c.wig - dt); const q = Math.min(1, dt * 5); c.ax += (c.x - c.ax) * q; c.ay += (c.y - c.ay) * q; }
        for (const f of flying){ f.k += dt * 1.5; if (f.k >= 1 && !f.in){ f.in = true; if (f.sip){ happy = 1.4; sq = 0.25; api.sfx('yum'); api.burst(bx, by - 26 * s, 'heart', 5); } else if (f.first){ given.push(f.id); happy = 1.3; sq = 0.25; api.hint(SAY[f.id]); api.sfx('better'); api.burst(bx, by - 26 * s, 'heart', f.wished ? 9 : 4); if (!f.wished && f.id === wish) wants(); if (twist === 'swap' && given.length % 2 === 0) swap(); if (given.length === NEED){ act = { id: 'wait', end: 1.3 }; } } } }
        flying = flying.filter(f => !f.in);
        if (act && act.id !== 'end'){
          act.t = (act.t || 0) + dt; if (act.end){ act.end -= dt; if (act.end <= 0) begin(); }
          if (act.id === 'temp'){ if (act.v == null){ act.v = 0; act.up = 1; } if (act.hold){ act.v += act.up * dt * 0.55; if (act.v >= 1){ act.v = 1; act.up = -1; } else if (act.v <= 0){ act.v = 0; act.up = 1; } } else if (!act.end){ act.v = Math.max(0, act.v - dt * 0.9); act.up = 1; } }
          if (act.puffs) for (const q of act.puffs){ q.x += q.vx * dt; if (q.vx) q.a = Math.max(0, q.a - dt * 1.4); }
        }
      },
      draw(g){
        const t = api.t; api.lay(g, back);
        const has = id => given.includes(id), pale = poorly && given.length < 4, w = 32 * s;
        if (has('lamp')){ g.globalAlpha = 0.18; disc(g, '#fff3b0', bx + 20 * s, by - 24 * s, 13 * s); g.globalAlpha = 1; put(g, 'lamp', bx + 21 * s, by - 8 * s, 9 * s, true); }
        if (mate) api.animal(g, mate, Math.max(18, bx - 28 * s), by + 6, { s: Math.max(1, Math.min(2, s * 0.6)), frame: happy > 0.6 ? 2 : undefined, hop: happy > 0.6 ? Math.abs(Math.sin(t * 8)) * 3 : 0 });
        api.animal(g, pet, bx, by - s - api.lift(pet, 8) * s, { s, shadow: false, sq: sq > 0 ? Math.sin(sq / 0.25 * 3.14) * 0.05 : 0, frame: happy > 0 || (pale && t % 3 < 1.2) ? 2 : undefined, hop: api.over ? Math.abs(Math.sin(t * 7)) * 5 : 0, turn: act && act.id === 'stroke' && happy > 0 ? Math.sin(t * 4) * 0.03 : 0 });
        if (act && act.spots) for (const q of act.spots){ const [x, y] = spot(q.p); if (q.done) put(g, 'plaster', x, y, 7 * Math.max(1.4, s) * (1 + Math.max(0, 0.25 - (act.t - q.t)) * 2)); else { const z = api.calm ? 1 : 1 + Math.sin(t * 5) * 0.12; put(g, sore(), x, y, Math.max(9, 3.6 * s) * z); } }
        if (has('leaf')) put(g, 'leaf', bx + 9 * s, by - 26 * s, 6 * s);
        // the quilt over its legs, with what it was given lying on it
        const q = 19 * s, qy = by - 9 * s, C = has('blanket') ? ['#bcdcf5', '#e6f3fc', '#8fb8dc'] : ['#ffc2d1', '#fff0c9', '#e59bb0']; px(g, C[2], bx - q - 0.5, qy, q * 2 + 1, 13 * s + 0.5); for (let j = 0; j < 13 * s; j += 6) for (let i = -q; i < q; i += 8){ const o = ((i + q) / 8 + j / 6) % 2, a = Math.min(8, q - i), b = Math.min(6, 13 * s - j); px(g, C[o ? 0 : 1], bx + i, qy + j, a, b); px(g, C[2], bx + i, qy + j, a, 0.5); if (a > 5 && b > 4) px(g, o ? '#ffffff' : C[0], bx + i + 3.5, qy + j + 2.5, 1.5, 1.5); } px(g, '#ffffff', bx - q, qy - 2, q * 2, 4); px(g, '#e6ecf5', bx - q, qy + 1, q * 2, 1);
        if (has('scarf')){ px(g, '#8a2c44', bx - 7 * s, qy - 4.5, 14 * s, 5); px(g, '#e8607e', bx - 7 * s, qy - 4, 14 * s, 4); for (const d of [-4, 1, 5]) px(g, '#ffffff', bx + d * s, qy - 4, 2, 4); }
        given.filter(id => !['scarf', 'leaf', 'lamp', 'blanket'].includes(id)).forEach((id, i) => put(g, id, bx - q + 9 * Math.min(1.4, s) + i * (q * 2 - 16) / 5, qy + 5 * s + (i % 2) * 2, Math.min(17, 8 * s)));
        if (!act && (pale || wish)){ const a = t < 4 || pale && !wish, ix = Math.min(api.W - 26, bx + 14 * s), iy = Math.max(api.top + 3, by - 32 * s) + (api.calm ? 0 : Math.sin(t * 3)); api.bubble(g, ix, iy, 21, 20); disc(g, '#4a3540', ix + 1, iy + 22, 2); disc(g, '#fffaf0', ix + 1, iy + 22, 1.5); if (wish && !a) put(g, wish, ix + 10.5, iy + 10, 16); else g.drawImage(root.ZooArt.icon('sick'), ix + 4, iy + 4, 13.5, 13.5); }
        cards.forEach(c => {
          const x0 = c.ax + (c.wig > 0 ? Math.sin(t * 26) * 1.5 : 0), y0 = c.ay;
          if (c.done && c.f >= 1 && !(lock > 0)) return;
          const face = c.f > 0.5, w = Math.max(2, cw * Math.abs(c.f * 2 - 1)), x = x0 + (cw - w) / 2;
          g.globalAlpha = 0.22; px(g, '#5a321e', x + 1, y0 + 3, w, cw); g.globalAlpha = 1; g.drawImage(face ? face_(cw) : back_(cw), x, y0, w, cw);
          if (face && w > cw * 0.4){ g.save(); g.translate(x + w / 2, 0); g.scale(w / cw, 1); put(g, c.id, 0, y0 + cw / 2, Math.min(cw - 6, 36)); g.restore(); }
          if (c.i === sel){ g.strokeStyle = '#4a3540'; g.lineWidth = 2; g.strokeRect(x0 - 2, y0 - 2, cw + 4, cw + 4); }
        });
        // the thing in hand, on the table where the cards were
        if (act && act.id === 'tea'){ if (!act.end) put(g, 'tea', tx, ty + 8, 56); for (const o of act.puffs) if (o.a > 0){ g.globalAlpha = o.a; put(g, steam(), o.x, o.y + (api.calm ? 0 : Math.sin(t * 2 + o.ph) * 2), 26); g.globalAlpha = 1; } if (act.puffs.every(o => !o.vx)) api.hand(g, tx + Math.sin(t * 4) * 24, ty - 28); }
        if (act && act.id === 'temp'){ const b = bar(), v = act.v || 0, inside = v >= HIT[0] && v <= HIT[1], r = 9; for (const [c, o] of [['#4a3540', 1], ['#ffffff', 0]]){ px(g, c, b.x - o, b.y - o, b.w + o * 2, 16 + o * 2); disc(g, c, b.x, b.y + 8, 13 + o); disc(g, c, b.x + b.w, b.y + 8, 8 + o); } px(g, '#ffe5ec', b.x, b.y + 4, b.w, 8); px(g, '#d9f2e3', b.x + b.w * HIT[0], b.y, b.w * (HIT[1] - HIT[0]), 16); disc(g, '#ff5d8f', b.x, b.y + 8, 10); px(g, '#ff5d8f', b.x, b.y + 4.5, b.w * v, 7); px(g, '#ffc2d1', b.x, b.y + 5.5, b.w * v, 1); disc(g, '#ffb3c6', b.x - 3, b.y + 5, 2.5); for (let i = 1; i < 10; i++) px(g, '#b08a9a', b.x + b.w * i / 10, b.y + 13, 0.5, 3);
          const hx = b.x + b.w * (HIT[0] + HIT[1]) / 2, z = inside ? 1.5 : 1; g.drawImage(root.ZooArt.icon('happy'), hx - 7 * z, b.y - 17 - (z - 1) * 7, 14 * z, 14 * z); api.hand(g, tx, ty + 14); if (act.hold){ g.globalAlpha = 0.4; disc(g, '#ff9fb5', tx, ty + 34, 12, 6); g.globalAlpha = 1; } }
        if (act && act.id === 'stroke' && !act.end) api.hand(g, bx + Math.sin(t * 3) * 10 * s, by - 22 * s);
        for (const f of flying){ if (f.k < 0) continue; const k = f.k * f.k * (3 - 2 * f.k), x = f.x + (bx - f.x) * k, y = f.y + (by - 14 * s - f.y) * k - Math.sin(k * 3.14) * 24; put(g, f.id, x, y, 34 - k * 10); }
        if (peek <= 0 && !act){ const c = cards.find(q => !q.done && !q.up); if (c) api.hand(g, c.x + cw / 2, c.y + cw / 2); }
      },
    };
  }
  Mi.add('medicine', { blurb: 'Have a good look at the cards...', tune: 'mini-medicine', make,
    pic(g){ for (let x = 0; x < 48; x += 8){ px(g, '#dff3ea', x, 0, 8, 32); px(g, '#d0ebdf', x, 0, 3, 32); } [['tea', 13], ['teddy', 35]].forEach(([id, x]) => { put(g, face_(20), x, 16); put(g, id, x, 16, 17); }); } });
})(typeof self !== 'undefined' ? self : this);
