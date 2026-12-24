// Lullaby: stars drift down to the moon in time with a soft tune; tap as each one touches it and the babies fall asleep.
// The stars follow the melody of the piece 'mini-lullaby' in ZooMusic when it is there, note for note, and its clock
// (ZooMusic.beats and ZooMusic.clock, or the piece's own notes where those are missing). Without a tune the
// player's own taps play the little melody below, so the game works either way, and with the sound off too.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, tone, icon, keep } = Mi.kit, M = root.ZooMusic;
  const OWN = [['E4', 1], ['G4', 1], ['C5', 2], ['B4', 1], ['A4', 1], ['G4', 2], ['F4', 1], ['A4', 1], ['G4', 2], ['E4', 1], ['D4', 1], ['C4', 2], ['D4', 1], ['F4', 1], ['A4', 2], ['G4', 1], ['E4', 1], ['G4', 2], ['F4', 1], ['D4', 1], ['E4', 2], ['D4', 1], ['B3', 1], ['C4', 3]];
  const GAP = 0.62, LEAD = 2.1, NEAR = 0.32, NEED = 14; // seconds: closest two stars, a star's flight, how exact a tap must be
  // the times and names of the notes to tap, and how long until the tune comes round again
  function chart(piece, beats){
    const out = []; let end = 0;
    if (beats && beats.length > 0 && Array.isArray(beats.tune)){ for (const b of beats.tune) out.push({ t: b.t, n: b.note }); end = beats.length + (beats.gap || 0); }
    else if (piece && piece.bpm > 0 && Array.isArray(piece.parts) && piece.parts.every(p => p && typeof p.mel === 'string' && Array.isArray(p.chords))){
      const eighth = 30 / piece.bpm;
      for (const p of piece.parts){ p.mel.replace(/\|/g, ' ').trim().split(/\s+/).forEach((n, i) => { if (/^[A-G][#b]?\d$/.test(n)) out.push({ t: end + i * eighth, n }); }); end += p.chords.length * 8 * eighth; }
      end += 4; // ZooMusic takes a breath of four seconds between rounds
    }
    if (out.length < 6){ out.length = 0; end = 0; for (const [n, d] of OWN){ out.push({ t: end, n }); end += d * 0.8; } end += 0.8; }
    const thin = []; for (const o of out) if (!thin.length || o.t - thin[thin.length - 1].t >= GAP) thin.push(o);
    return { notes: thin, period: end };
  }
  Mi.lullabyChart = chart; // for tests
  const starPic = () => keep('star', () => icon(14, 14, { y: tone(48, 95, 72) }, '#a8742a', b => { b.tri(7, 1, 4.6, 7, 9.4, 7, 'y'); b.tri(1, 5, 13, 5, 7, 9.6, 'y'); b.tri(3, 13, 7, 4, 9, 9.5, 'y'); b.tri(11, 13, 7, 4, 5, 9.5, 'y'); }));
  function moonPic(){ return keep('moon', () => { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); disc(g, '#c9a95c', 24, 24, 22); disc(g, '#ffe9a8', 24, 24, 20.5); disc(g, '#fff6d2', 21, 21, 15); for (const [x, y, r] of [[13, 30, 3], [33, 14, 3], [36, 27, 2]]) disc(g, '#f3d78a', x, y, r); px(g, '#8a6a3a', 14, 22, 6, 1); px(g, '#8a6a3a', 13, 21, 1, 1); px(g, '#8a6a3a', 20, 21, 1, 1); px(g, '#8a6a3a', 28, 22, 6, 1); px(g, '#8a6a3a', 27, 21, 1, 1); px(g, '#8a6a3a', 34, 21, 1, 1); px(g, '#8a6a3a', 22, 29, 4, 1); px(g, '#8a6a3a', 21, 28, 1, 1); px(g, '#8a6a3a', 26, 28, 1, 1); disc(g, '#ffc0a0', 14, 26, 2, 1.5); disc(g, '#ffc0a0', 34, 26, 2, 1.5); return c; }); }
  function make(api){
    const { rng, pet } = api, piece = M.PIECES && M.PIECES['mini-lullaby'], song = chart(piece, M.beats && M.beats('mini-lullaby'));
    // up to three in bed: the one who was chosen in the middle, then the youngest
    const mates = api.state().animals.filter(a => a.alive && a.id !== pet.id).sort((a, b) => a.stage - b.stage).slice(0, 2), crib = mates.length ? [mates[0], pet, ...mates.slice(1)] : [pet];
    const order = [crib.indexOf(pet), ...crib.map((_, i) => i).filter(i => crib[i] !== pet)].reverse(); // the chosen one nods off last
    let back = null, mx = 0, my = 0, s = 2, floor = 0, begun = performance.now() / 1000 + 0.1, stars = [], upto = LEAD, good = 0, lit = [], glow = 0, soft = 0, asleep = 0, zz = 0;
    const clock = () => performance.now() / 1000 - begun;
    // keep in step with the tune as it is heard. With the sound asleep its clock stands still, and the stars go on alone
    let heard = -1;
    function listen(){ const m = M.clock && M.clock(); if (!m || m.name !== 'mini-lullaby') return; const at = m.t + m.round * song.period, off = at - clock(); if (heard >= 0 && at > heard && at - heard < 1) begun -= Math.abs(off) > 0.2 ? off : off * 0.1; heard = at; }
    function resize(){
      const W = api.W, H = api.H, tall = H - api.top; s = W / crib.length > 100 && tall > 200 ? 2 : W / crib.length > 60 && tall > 170 ? 2 : 1; if (crib.length * 32 * s > W + 8) s = 1.5; if (tall < 170) s = 1;
      floor = H - Math.max(16, Math.round(tall * 0.08)); mx = Math.round(W / 2); my = Math.round(api.top + (floor - 40 * s - api.top) * 0.58);
      back = api.layer(g => {
        ['#232a56', '#2a3263', '#323b70', '#3c467e', '#48528b'].forEach((c, i) => px(g, c, 0, Math.round(floor * i / 5), W, Math.ceil(floor / 5) + 1));
        for (let i = 0; i < W * H / 900; i++){ g.globalAlpha = 0.25 + rng() * 0.5; px(g, '#ffffff', rng() * W, rng() * floor * 0.8); } g.globalAlpha = 1;
        for (let i = 0; i < W; i++){ px(g, '#2c3a5e', i, floor - 26 * s - Math.sin((i + 30) / 38) * 9, 1, H); px(g, '#26324f', i, floor - 16 * s - Math.sin(i / 27) * 6, 1, H); }
        px(g, '#574a72', 0, floor - 5, W, H); for (let x = 0; x < W; x += 18) px(g, '#4c4066', x, floor - 5, 1, H); px(g, '#6b5c88', 0, floor - 5, W, 2);
      });
    }
    const slot = i => Math.round(api.W / 2 + (i - (crib.length - 1) / 2) * Math.min(api.W / crib.length, 44 * s));
    const curve = o => { const k = Math.max(0, Math.min(1, 1 - (o.t - clock()) / LEAD)); return [o.x + (mx - o.x) * k, api.top - 12 + (my - api.top + 12) * k * (0.6 + 0.4 * k), k]; };
    function tap(){
      const c = clock(); let best = null; for (const o of stars) if (!o.hit && Math.abs(o.t - c) < NEAR && (!best || Math.abs(o.t - c) < Math.abs(best.t - c))) best = o;
      if (!best || api.over){ soft = 0.25; return; }
      best.hit = true; good++; glow = 0.5; if (M.note) M.note(best.n, 0.9, 0.1); else api.sfx('tap');
      api.burst(mx, my, 'spark', 7); lit.push({ x: 8 + rng() * (api.W - 16), y: api.top + 6 + rng() * Math.max(10, my - api.top - 34), t: 0 }); api.progress(good / NEED);
      const now = Math.min(crib.length, Math.floor(good / NEED * crib.length + 0.001));
      if (now > asleep){ asleep = now; const a = crib[order[now - 1]]; api.hint((a.name || root.ZooSim.kindName(a)) + ' is asleep. Shhh...'); api.burst(slot(order[now - 1]), floor - 30 * s, 'zzz', 4); }
      if (good === NEED){ api.hint('Everyone is asleep.'); api.finish('Sweet dreams'); }
    }
    return {
      aid(){ const c = clock(); return stars.some(o => !o.hit && Math.abs(o.t - c) < 0.12) ? [mx, my] : null; },
      resize, down: tap, key(k){ if (k === ' ' || k === 'Enter') tap(); },
      restart(){ begun = performance.now() / 1000 + 0.1; stars = []; upto = LEAD; heard = -1; },
      update(dt){
        listen(); const c = clock(); glow = Math.max(0, glow - dt); soft = Math.max(0, soft - dt); for (const o of lit) o.t += dt;
        // send out every star due within the next flight time; the tune goes round until the babies sleep
        for (let round = Math.floor(upto / song.period); round * song.period < c + LEAD; round++) for (const o of song.notes){ const at = round * song.period + o.t; if (at >= upto && at < c + LEAD) stars.push({ t: at, n: o.n, x: api.W * (0.12 + rng() * 0.76) }); }
        upto = Math.max(upto, c + LEAD);
        stars = stars.filter(o => !o.hit && o.t > c - 0.8);
        zz -= dt; if (zz <= 0 && asleep){ zz = 1.6; const i = order[Math.floor(Math.random() * asleep)]; api.burst(slot(i) + 8, floor - 28 * s, 'zzz', 1); }
      },
      draw(g){
        const t = api.t, c = clock(); g.drawImage(back, 0, 0);
        for (const o of lit){ g.globalAlpha = 0.65 + Math.sin(t * 2 + o.x) * 0.3; px(g, '#ffe9a8', o.x - 2, o.y, 5, 1); px(g, '#ffe9a8', o.x, o.y - 2, 1, 5); px(g, '#ffffff', o.x - 1, o.y - 1, 3, 3); } g.globalAlpha = 1;
        // the moon: a halo that swells as a star comes near shows when to tap
        const next = stars.find(o => o.t > c - NEAR), near = next ? Math.max(0, 1 - Math.abs(next.t - c) / 0.7) : 0;
        g.globalAlpha = 0.14 + near * 0.2; disc(g, '#fff3c4', mx, my, 34 + near * 5 + glow * 14); g.globalAlpha = 0.18; disc(g, '#fff3c4', mx, my, 28); g.globalAlpha = 1;
        g.drawImage(moonPic(), mx - 24, Math.round(my - 24 - glow * 6 + (soft > 0 ? 1 : 0)));
        for (const o of stars){ const [x, y, k] = curve(o); const late = o.t < c; g.globalAlpha = late ? Math.max(0, 1 - (c - o.t) / 0.7) : Math.min(1, k * 5); const yy = late ? y + (c - o.t) * 34 : y, z = 21; g.drawImage(starPic(), Math.round(x - z / 2), Math.round(yy - z / 2), z, z); if (!late && k > 0.1) for (let i = 1; i < 4; i++){ g.globalAlpha = 0.35 - i * 0.09; px(g, '#ffe9a8', x + (o.x - mx) * 0.045 * i, yy - 9 - i * 6, 2, 2); } } g.globalAlpha = 1;
        // the babies on their cushions, under one long blanket each
        crib.forEach((a, i) => {
          const x = slot(i), out = order.indexOf(i) < asleep, br = Math.sin(t * 1.5 + i) * 0.8, lull = Math.sin(t * 1.3 + i * 0.6) * (api.calm ? 0 : 0.045);
          const w = 15 * s, h = 9 * s, y0 = floor - 5 * s; disc(g, '#3c3054', x, y0 + h, w + 3, 3 * s); disc(g, '#7a5236', x, y0 + s, w, 5 * s); disc(g, '#f3ead8', x, y0 - 2 * s, 12 * s, 5 * s); // a basket with a pillow
          api.animal(g, a, x, floor - s - api.lift(a, 9) * s, { s, shadow: false, frame: out ? 2 : t % 5 > 5 - 1.4 * (good / NEED + 0.2) ? 2 : undefined, turn: out ? 0.06 : lull });
          const bl = [['#b7a9e6', '#cfc4f2'], ['#f0a9c4', '#f9cfdf'], ['#9fcbe8', '#c8e4f5']][i], up = out ? br : 0;
          disc(g, bl[0], x, y0 + 1 - up, 12.5 * s, 5 * s + up); disc(g, bl[1], x - s, y0 - s - up, 10 * s, 2.6 * s); for (const [dx, dy] of [[-6, 0], [0, 1], [6, 0]]) px(g, '#ffffff', x + dx * s, y0 + dy * s, s, s);
          for (let j = 0; j < h; j++){ const q = w - Math.round(j * 0.35); px(g, '#b98556', x - q, y0 + j, q * 2, 1); } for (let j = 2; j < h - 1; j += 4) for (let q = -w + 3; q < w - 4; q += 6) px(g, (j >> 2) % 2 ? '#d9a873' : '#9c6b42', x + q + (j >> 2) % 2 * 3, y0 + j, 3, 2); px(g, '#d9a873', x - w - 1, y0 - 1, w * 2 + 2, 3); px(g, '#7a5236', x - w - 1, y0 + 2, w * 2 + 2, 1);
        });
        if (near > 0.5) api.hand(g, mx + 8, my + 8);
      },
    };
  }
  Mi.add('lullaby', { blurb: 'Tap when a star touches the moon.', tune: 'mini-lullaby', make,
    pic(g){ px(g, '#2a3263', 0, 0, 48, 32); px(g, '#3c467e', 0, 20, 48, 12); g.drawImage(moonPic(), 10, 3, 28, 28); g.drawImage(starPic(), 1, 2); g.drawImage(starPic(), 34, 0); for (const [x, y] of [[6, 24], [42, 20], [22, 2]]) px(g, '#ffffff', x, y); } });
})(typeof self !== 'undefined' ? self : this);
