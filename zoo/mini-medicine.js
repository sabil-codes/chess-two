// Medicine match: turn two cards at a time and find the pairs. Each pair is something kind (tea, a scarf, a plaster),
// and goes straight to the animal in bed. Wrong pairs just turn back.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, tone, icon, keep, food } = Mi.kit, A = root.ZooArt;
  const THINGS = {
    tea: () => icon(16, 16, { c: tone(190, 45, 66), t: tone(28, 65, 48), s: '#ffffff' }, '#2f5a63', b => { b.oval(13, 9, 2.4, 2.8, 'c'); b.rect(3, 6, 9, 7, 'c', 1); b.rect(3, 6, 9, 2, 't', 1); b.rect(4, 13, 7, 1, 'c', 2); b.rect(4, 9, 1, 3, 'c', 0); b.set(5, 3, 's'); b.set(6, 2, 's'); b.set(9, 3, 's'); b.set(8, 2, 's'); }),
    scarf: () => icon(16, 16, { r: tone(350, 70, 64), w: tone(40, 60, 92) }, '#7a2338', b => { b.oval(8, 5, 6, 3, 'r'); b.rect(9, 6, 4, 8, 'r', 1); b.rect(9, 9, 4, 1, 'w', 1); b.rect(9, 12, 4, 1, 'w', 1); b.rect(4, 4, 1, 3, 'w', 1); b.rect(8, 3, 1, 4, 'w', 1); }),
    plaster: () => icon(16, 16, { p: tone(24, 70, 78), h: tone(350, 80, 66) }, '#8a5a40', b => { b.rect(1, 5, 14, 6, 'p', 1); b.rect(5, 5, 6, 6, 'p', 0); b.set(6, 6, 'h', 1); b.set(7, 6, 'h', 1); b.set(9, 6, 'h', 1); b.rect(6, 7, 4, 1, 'h', 1); b.rect(7, 8, 2, 1, 'h', 1); b.set(3, 7, 'p', 2); b.set(3, 9, 'p', 2); b.set(13, 7, 'p', 2); b.set(13, 9, 'p', 2); }),
    leaf: () => icon(16, 16, { g: tone(130, 45, 50), v: tone(110, 50, 74) }, '#1f4a2c', b => { b.oval(6, 7, 4, 5, 'g'); b.oval(10.5, 6, 3.6, 4.4, 'g'); b.rect(8, 8, 1, 6, 'v', 1); b.set(6, 6, 'v', 0); b.set(5, 8, 'v', 0); b.set(11, 5, 'v', 0); b.set(10, 7, 'v', 0); }),
    teddy: () => icon(16, 16, { b: tone(30, 50, 58), l: tone(36, 60, 80), e: '#241a2a' }, '#4a2f1c', b => { b.oval(4, 4, 2, 2, 'b'); b.oval(12, 4, 2, 2, 'b'); b.oval(8, 11.5, 4.6, 3.4, 'b'); b.oval(8, 6.5, 4.6, 4, 'b'); b.oval(8, 8, 2, 1.6, 'l'); b.set(6, 6, 'e'); b.set(9, 6, 'e'); b.set(8, 7, 'e'); b.oval(8, 12, 2, 2, 'l'); }),
    honey: () => food('honey'),
  };
  const thing = id => keep('med:' + id, THINGS[id]), SAY = { tea: 'Warm tea. Sip, sip.', scarf: 'A soft scarf. So cosy!', plaster: 'A plaster with a heart on it.', leaf: 'Mint leaves. Fresh!', teddy: 'A teddy to hold on to.', honey: 'A spoon of honey. Yum!' };
  function make(api){
    const { rng, pet } = api, ids = Object.keys(THINGS), poorly = pet.sick || pet.health < 90;
    const deck = ids.concat(ids); for (let i = deck.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const cards = deck.map(id => ({ id, f: 0, up: true, done: false, x: 0, y: 0 })); // f: how far turned, 0 back to 1 face
    let back = null, cw = 40, bx = 0, by = 0, s = 3, open = [], lock = 0, peek = 2.6, pairs = 0, flying = [], given = [], happy = 0, sel = -1;
    function resize(){
      const W = api.W, H = api.H, top = api.top, wide = W > H * 1.15, cols = wide ? 4 : H - top > 260 ? 3 : 4, rows = 12 / cols, gap = 5;
      const areaW = wide ? W * 0.56 : W - 14, areaH = wide ? H - top - 12 : (H - top) * 0.6;
      cw = Math.floor(Math.min(50, (areaW - gap * (cols - 1)) / cols, (areaH - gap * (rows - 1)) / rows));
      const gw = cols * cw + (cols - 1) * gap, gh = rows * cw + (rows - 1) * gap, x0 = Math.round(wide ? W - 12 - (areaW + gw) / 2 : (W - gw) / 2), y0 = Math.round(wide ? top + 4 + (areaH - gh) / 2 : H - gh - Math.max(14, (H - top) * 0.05));
      cards.forEach((c, i) => { c.x = x0 + (i % cols) * (cw + gap); c.y = y0 + Math.floor(i / cols) * (cw + gap); });
      const roomH = wide ? H - top : y0 - top; s = Math.max(1, Math.min(3, Math.floor((roomH - 24) / 34)));
      bx = Math.round(wide ? Math.max(24 * s, (W - areaW) / 2 - 4) : W / 2); by = Math.round(wide ? top + roomH * 0.72 : y0 - 16);
      back = api.layer(g => {
        for (let x = 0; x < W; x += 16){ px(g, '#dff3ea', x, 0, 16, H); px(g, '#d0ebdf', x, 0, 6, H); }
        const fy = wide ? by - 4 : by - 6; px(g, '#ffffff', 0, fy - 3, W, 3); for (let y = fy; y < H; y += 10){ px(g, '#e5bd8c', 0, y, W, 10); px(g, '#d3a873', 0, y + 9, W, 1); for (let x = (y - fy) % 20 ? 20 : 0; x < W; x += 40) px(g, '#d3a873', x, y, 1, 9); }
        const hw = 19 * s, top_ = by - 27 * s; // the bed: headboard, pillow
        disc(g, '#a9745a', bx, top_ + 14 * s, hw + 5, 16 * s); disc(g, '#c98f6e', bx, top_ + 14 * s, hw + 1, 14 * s); px(g, '#a9745a', bx - hw - 5, top_ + 14 * s, hw * 2 + 10, 12 * s); px(g, '#c98f6e', bx - hw - 1, top_ + 14 * s, hw * 2 + 2, 12 * s);
        disc(g, '#e6ecf5', bx, by - 13 * s, 16 * s, 8 * s); disc(g, '#ffffff', bx, by - 14 * s, 15 * s, 7 * s);
      });
    }
    function flip(c){
      if (peek > 0 || lock > 0 || c.up || c.done || open.length > 1 || api.over) return;
      c.up = true; open.push(c); api.sfx('tap', 0.03);
      if (open.length < 2) return;
      const [a, b] = open;
      if (a.id === b.id){
        lock = 0.35; pairs++; api.progress(pairs / ids.length); a.done = b.done = true; open = [];
        for (const q of [a, b]) flying.push({ id: q.id, x: q.x + cw / 2, y: q.y + cw / 2, k: q === a ? -0.35 : -0.5, first: q === a });
      } else lock = 0.95;
    }
    return {
      resize,
      aid(){ if (peek > 0 || lock > 0 || open.length > 1) return null; const c = open.length ? cards.find(q => q !== open[0] && q.id === open[0].id) : cards.find(q => !q.done); return c && [c.x + cw / 2, c.y + cw / 2]; },
      down(x, y){ sel = -1; const c = cards.find(q => x >= q.x - 2 && x <= q.x + cw + 2 && y >= q.y - 2 && y <= q.y + cw + 2); if (c) flip(c); },
      key(k){ const cols = cards.findIndex((c, i) => i && c.y !== cards[0].y); if (sel < 0){ sel = 0; return; } if (k === 'ArrowLeft') sel = (sel + 11) % 12; else if (k === 'ArrowRight') sel = (sel + 1) % 12; else if (k === 'ArrowUp') sel = (sel + 12 - cols) % 12; else if (k === 'ArrowDown') sel = (sel + cols) % 12; else flip(cards[sel]); },
      update(dt){
        happy = Math.max(0, happy - dt);
        if (peek > 0){ peek -= dt; if (peek <= 0){ cards.forEach(c => { c.up = false; }); api.hint('Now find two that match.'); } }
        if (lock > 0){ lock -= dt; if (lock <= 0 && open.length === 2){ open.forEach(c => { c.up = false; }); open = []; } }
        for (const c of cards) c.f += Math.max(-dt * 6, Math.min(dt * 6, (c.up ? 1 : 0) - c.f));
        for (const f of flying){ f.k += dt * 1.5; if (f.k >= 1 && !f.in){ f.in = true; if (f.first){ given.push(f.id); happy = 1.3; api.hint(SAY[f.id]); api.sfx('better'); api.burst(bx, by - 26 * s, 'heart', 5); if (given.length === ids.length){ api.burst(bx, by - 20 * s, 'spark', 16); api.finish(poorly ? 'All better!' : 'Cosy and well!'); } } } }
        flying = flying.filter(f => !f.in);
      },
      draw(g){
        const t = api.t; g.drawImage(back, 0, 0);
        const has = id => given.includes(id), pale = poorly && given.length < 4;
        api.animal(g, pet, bx, by - s - api.lift(pet, 8) * s, { s, shadow: false, frame: happy > 0 || (pale && t % 3 < 1.2) ? 2 : undefined, hop: api.over ? Math.abs(Math.sin(t * 7)) * 5 : 0 });
        // the quilt over its legs, with what it was given lying on it
        const q = 19 * s, qy = by - 9 * s; for (let j = 0; j < 13 * s; j += 6) for (let i = -q; i < q; i += 8) px(g, ((i + q) / 8 + j / 6) % 2 ? '#ffc2d1' : '#fff0c9', bx + i, qy + j, Math.min(8, q - i), Math.min(6, 13 * s - j)); px(g, '#ffffff', bx - q, qy - 2, q * 2, 4); px(g, '#e59bb0', bx - q, qy + 13 * s - 1, q * 2, 2);
        if (has('scarf')){ px(g, '#e8607e', bx - 7 * s, qy - 4, 14 * s, 4); px(g, '#ffffff', bx - 2 * s, qy - 4, 2, 4); px(g, '#ffffff', bx + 4 * s, qy - 4, 2, 4); }
        given.filter(id => id !== 'scarf').forEach((id, i) => g.drawImage(thing(id), Math.round(bx - q + 3 + i * (q * 2 - 22) / 4), Math.round(qy + 6 + (i % 2) * 3)));
        if (pale){ const ic = A.icon('sick'), ix = bx + 11 * s, iy = by - 30 * s + Math.sin(t * 3); api.bubble(g, Math.round(ix), Math.round(iy), 13, 13); g.drawImage(ic, Math.round(ix + 2), Math.round(iy + 2)); }
        cards.forEach((c, i) => {
          if (c.done && c.f >= 1 && !(lock > 0)){ g.globalAlpha = 0.35; px(g, '#ffffff', c.x + 4, c.y + 4, cw - 8, cw - 8); g.globalAlpha = 1; return; }
          const face = c.f > 0.5, w = Math.max(2, Math.round(cw * Math.abs(c.f * 2 - 1))), x = Math.round(c.x + (cw - w) / 2);
          px(g, 'rgba(90,50,30,0.25)', x + 1, c.y + 3, w, cw); px(g, face ? '#4a3540' : '#c2476f', x, c.y, w, cw); px(g, face ? '#fffaf0' : '#ff8fb0', x + 1, c.y + 1, Math.max(0, w - 2), cw - 2);
          if (w < cw * 0.7) return;
          if (face){ const z = cw >= 38 ? 32 : 16; g.drawImage(thing(c.id), Math.round(c.x + (cw - z) / 2), Math.round(c.y + (cw - z) / 2), z, z); }
          else { px(g, '#ffb3c6', x + 4, c.y + 4, w - 8, 1); px(g, '#ffb3c6', x + 4, c.y + cw - 5, w - 8, 1); px(g, '#ffb3c6', x + 4, c.y + 4, 1, cw - 8); px(g, '#ffb3c6', x + w - 5, c.y + 4, 1, cw - 8); const h = A.icon('happy'); g.globalAlpha = 0.9; g.drawImage(h, Math.round(c.x + cw / 2 - 9), Math.round(c.y + cw / 2 - 9), 18, 18); g.globalAlpha = 1; }
          if (i === sel){ g.strokeStyle = '#4a3540'; g.lineWidth = 2; g.strokeRect(c.x - 2, c.y - 2, cw + 4, cw + 4); }
        });
        for (const f of flying){ if (f.k < 0) continue; const k = f.k * f.k * (3 - 2 * f.k), x = f.x + (bx - f.x) * k, y = f.y + (by - 14 * s - f.y) * k - Math.sin(k * 3.14) * 24; g.drawImage(thing(f.id), Math.round(x - 16), Math.round(y - 16), 32, 32); }
        if (peek <= 0 && !api.over){ const c = cards.find(q => !q.done && !q.up); if (c) api.hand(g, c.x + cw / 2, c.y + cw / 2); }
      },
    };
  }
  Mi.add('medicine', { blurb: 'Have a good look at the cards...', tune: 'mini-medicine', make,
    pic(g){ px(g, '#d0ebdf', 0, 0, 48, 32); [['tea', 3], ['teddy', 26]].forEach(([id, x]) => { px(g, '#4a3540', x, 6, 20, 20); px(g, '#fffaf0', x + 1, 7, 18, 18); g.drawImage(thing(id), x + 2, 8); }); } });
})(typeof self !== 'undefined' ? self : this);
