// Lullaby: stars drift down to the moon in time with a soft tune; tap as each one touches it and the babies fall asleep. Every
// star caught flies up and takes its place in a picture in the night sky. Now and then a shooting star goes by: tap it for a wish.
// Later on there are long stars to hold until their tail is through, snow, and northern lights. A miss does no harm at all.
// The stars follow the melody of the piece 'mini-lullaby' in ZooMusic when it is there, note for note, and its clock
// (ZooMusic.beats and ZooMusic.clock, or the piece's own notes where those are missing). Without a tune the
// player's own taps play the little melody below, so the game works either way, and with the sound off too.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, spr, keep } = Mi.kit, M = root.ZooMusic;
  const OWN = [['E4', 1], ['G4', 1], ['C5', 2], ['B4', 1], ['A4', 1], ['G4', 2], ['F4', 1], ['A4', 1], ['G4', 2], ['E4', 1], ['D4', 1], ['C4', 2], ['D4', 1], ['F4', 1], ['A4', 2], ['G4', 1], ['E4', 1], ['G4', 2], ['F4', 1], ['D4', 1], ['E4', 2], ['D4', 1], ['B3', 1], ['C4', 3]];
  const GAP = 0.62, LEAD = 2.1, NEAR = 0.32, NEED = 16, HOLD = 1.25; // seconds: closest two stars, a star's flight, how exact a tap must be, and how long after a long star the next one comes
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
  // the pictures in the sky, from the little puzzles' own drawings: sixteen places round the edge, and the picture that fades in
  const SKY = { bunny: 'a bunny', heart: 'a heart', fish: 'a fish', bear: 'a bear', boat: 'a little boat', butterfly: 'a butterfly', cat: 'a cat', teapot: 'a teapot', whale: 'a whale', cupcake: 'a cupcake' };
  const drawing = id => keep('skypic:' + id, () => {
    const n = 48, d = root.ZooPuzPics.paint({ t: id, s: 5, m: 0, x: 0, y: 0, z: 1 }, n), c = document.createElement('canvas'), g = c.getContext('2d'), edge = []; c.width = c.height = n; c.lw = c.lh = 24;
    // the picture itself, without loose sparks round it
    const piece = new Array(n * n).fill(0), size = [0]; for (let i = 0; i < n * n; i++) if (d[i] && !piece[i]){ const q = [i], id = size.length; piece[i] = id; for (const a of q) for (const b of [a % n ? a - 1 : -1, a % n < n - 1 ? a + 1 : -1, a - n, a + n]) if (d[b] && !piece[b]){ piece[b] = id; q.push(b); } size.push(q.length); } const main = size.indexOf(Math.max(...size));
    d.forEach((v, i) => { if (!v || piece[i] !== main) return; const x = i % n, y = Math.floor(i / n); g.fillStyle = v; g.fillRect(x, y, 1, 1); if (!d[i - 1] || !d[i + 1] || !d[i - n] || !d[i + n] || !x || x === n - 1) edge.push([x / n, y / n]); });
    const pts = [edge.reduce((a, b) => (b[1] < a[1] ? b : a))]; while (pts.length < NEED){ let best = null, far = -1; for (const e of edge){ const q = Math.min(...pts.map(o => Math.hypot(o[0] - e[0], o[1] - e[1]))); if (q > far){ far = q; best = e; } } pts.push(best); }
    return { c, pts: pts.sort((a, b) => Math.atan2(a[1] - 0.5, a[0] - 0.5) - Math.atan2(b[1] - 0.5, b[0] - 0.5)) };
  });
  // the basket, seen from the front; its rim is at the second unit from the top
  const crib_ = s => { const w = 15 * s, h = 9 * s; return spr('crib:' + s, w * 2 + 4, h + 4, g => { g.translate(w + 2, 2); for (let j = 0; j < h; j += 0.5){ const q = w - j * 0.35; px(g, '#6b4426', -q - 0.5, j, q * 2 + 1, 0.5); px(g, '#b98556', -q, j, q * 2, 0.5); } for (let j = 2; j < h - 1; j += 4) for (let q = -w + 3; q < w - 4; q += 6){ const o = (j >> 2) % 2; px(g, o ? '#d9a873' : '#9c6b42', q + o * 3, j, 3, 2); px(g, o ? '#efc896' : '#b98556', q + o * 3, j, 3, 0.5); } px(g, '#6b4426', -w - 1.5, -1.5, w * 2 + 3, 4); px(g, '#e3b682', -w - 1, -1, w * 2 + 2, 1.5); px(g, '#c08f5e', -w - 1, 0.5, w * 2 + 2, 1.5); }); };
  const glowStar = (key, c, r) => spr('sky:' + key, r * 4 + 1, r * 4 + 1, g => { const m = r * 2; g.globalAlpha = 0.22; disc(g, c, m + 0.25, m + 0.25, r * 1.7); g.globalAlpha = 1; for (let i = 0; i < r * 4; i++){ const k = i / 2, w = Math.max(0.5, (r - Math.abs(k - r)) * 0.5); px(g, c, m - w / 2 + 0.25, m - r + k, w, 0.5); px(g, c, m - r + k, m - w / 2 + 0.25, 0.5, w); } px(g, '#ffffff', m - 0.75, m - 0.75, 2, 2); });
  function make(api){
    const { rng, pet } = api, piece = M.PIECES && M.PIECES['mini-lullaby'], song = chart(piece, M.beats && M.beats('mini-lullaby'));
    const twist = api.twist([['long', 1, 'Long stars: hold them!'], ['lights', 3, 'Northern lights!'], ['snow', 5, 'A snowy night!']], 0.2), names = Object.keys(SKY), what = names[(api.rounds + Math.floor(rng() * 2)) % names.length];
    // up to three in bed: the one who was chosen in the middle, then the youngest
    const mates = api.state().animals.filter(a => a.alive && a.id !== pet.id).sort((a, b) => a.stage - b.stage).slice(0, 2), crib = mates.length ? [mates[0], pet, ...mates.slice(1)] : [pet];
    const order = [crib.indexOf(pet), ...crib.map((_, i) => i).filter(i => crib[i] !== pet)].reverse(); // the chosen one nods off last
    let back = null, mx = 0, my = 0, s = 2, floor = 0, begun = performance.now() / 1000 + 0.1, stars = [], upto = LEAD, good = 0, lit = [], glow = 0, soft = 0, asleep = 0, zz = 0, comet = null, nextComet = 7 + rng() * 5, holding = null, down = false, sky = { x: 0, y: 0, w: 0 }, flakes = [], moved = [0, 0, 0], shown = 0, streak = 0;
    const clock = () => performance.now() / 1000 - begun, nameOf = a => a.name || root.ZooSim.kindName(a);
    // keep in step with the tune as it is heard. With the sound asleep its clock stands still, and the stars go on alone
    let heard = -1;
    function listen(){ const m = M.clock && M.clock(); if (!m || m.name !== 'mini-lullaby') return; const at = m.t + m.round * song.period, off = at - clock(); if (heard >= 0 && at > heard && at - heard < 1) begun -= Math.abs(off) > 0.2 ? off : off * 0.1; heard = at; }
    const place = i => { const p = drawing(what).pts[i]; return [sky.x + p[0] * sky.w, sky.y + p[1] * sky.w]; };
    function resize(){
      const W = api.W, H = api.H, tall = H - api.top; s = W / crib.length > 100 && tall > 200 ? 2 : W / crib.length > 60 && tall > 170 ? 2 : 1; if (crib.length * 32 * s > W + 8) s = 1.5; if (tall < 170) s = 1;
      floor = H - Math.max(16, Math.round(tall * 0.08)); const room = floor - 38 * s - api.top, wide = room < 130; my = Math.round(wide ? api.top + room * 0.5 : floor - 38 * s - 34); mx = Math.round(W / 2);
      sky.w = wide ? Math.min(W * 0.3, room - 8) : Math.min(W - 40, my - 40 - api.top, 150); sky.x = wide ? 14 : (W - sky.w) / 2; sky.y = wide ? api.top + 6 : api.top + 8;
      lit.forEach((o, i) => { [o.x, o.y] = place(i); });
      back = api.layer(g => {
        const C = ['#1e2450', '#252c5c', '#2d3568', '#363f75', '#404a83', '#4b5690']; C.forEach((c, i) => { const y = Math.round(floor * i / 6); px(g, c, 0, y, W, Math.ceil(floor / 6) + 1); if (i) for (let a = 0; a < W; a += 1){ px(g, C[i - 1], a, y, 0.5, 0.5); px(g, C[i - 1], a + 0.5, y + 0.5, 0.5, 0.5); if (a % 2) px(g, C[i - 1], a, y + 1.5, 0.5, 0.5); } });
        for (let i = 0; i < W * H / 500; i++){ g.globalAlpha = 0.2 + rng() * 0.45; const z = rng() < 0.12 ? 1 : 0.5; px(g, i % 5 ? '#ffffff' : '#ffe9c0', rng() * W, rng() * floor * 0.86, z, z); } g.globalAlpha = 1;
        for (let i = 0; i < W; i += 0.5){ const a = floor - 26 * s - Math.sin((i + 30) / 38) * 9, b = floor - 16 * s - Math.sin(i / 27) * 6; px(g, '#4a5a86', i, a - 0.5, 0.5, 1); px(g, '#2c3a5e', i, a, 0.5, H); px(g, '#3a4a72', i, b - 0.5, 0.5, 1); px(g, '#26324f', i, b, 0.5, H); }
        for (let i = 6; i < W; i += 23){ const y = floor - 26 * s - Math.sin((i + 30) / 38) * 9, h = 9 + (i * 7) % 7; px(g, '#1f2a49', i - 0.5, y - 1, 1.5, 4); for (let j = 0; j < h; j += 0.5){ const w = (j / h) * 6 * (0.7 + ((j * 2) % 6) / 14); px(g, '#22304f', i - w / 2, y - h - 1 + j, w + 0.5, 0.5); } if (twist === 'snow') for (let j = 0; j < h; j += 3) px(g, '#c9d6f0', i - j / h * 2.4, y - h - 1 + j, j / h * 4 + 0.5, 0.5); }
        const lx = W * (crib.length === 3 ? 0.665 : 0.86), ly = floor - 27 * s - Math.sin((lx + 30) / 38) * 9; px(g, '#1b2440', lx - 8, ly - 7, 16, 14); for (let j = 0; j < 7; j += 0.5) px(g, '#141b33', lx - j * 1.5, ly - 14 + j, j * 3, 0.5); px(g, '#ffd98a', lx - 4, ly - 4, 3, 4); px(g, '#ffd98a', lx + 1.5, ly - 4, 3, 4); // a small house, still awake
        px(g, '#574a72', 0, floor - 5, W, H); for (let x = 0; x < W; x += 18){ px(g, '#4c4066', x, floor - 5, 1, H); px(g, '#625482', x + 1, floor - 5, 0.5, H); px(g, '#4c4066', x + 6, floor + 3 + (x * 5) % 9, 6, 0.5); } px(g, '#7a6a99', 0, floor - 5, W, 1); px(g, '#6b5c88', 0, floor - 4, W, 1);
      });
    }
    const slot = i => Math.round(api.W / 2 + (i - (crib.length - 1) / 2) * Math.min(api.W / crib.length, 44 * s));
    const curve = (o, at = o.t) => { const k = Math.max(0, Math.min(1, 1 - (at - clock()) / LEAD)); return [o.x + (mx - o.x) * k, api.top - 12 + (my - api.top + 12) * k * (0.6 + 0.4 * k), k]; };
    function light(n = 1){
      for (let i = 0; i < n && lit.length < NEED; i++){ const [x, y] = place(lit.length); lit.push({ x, y, t: 0, fx: mx, fy: my }); }
      good = lit.length; api.progress(good / NEED); const now = Math.min(crib.length, Math.floor(good / NEED * crib.length + 0.001));
      if (now > asleep){ asleep = now; const a = crib[order[now - 1]]; api.hint(nameOf(a) + ' is asleep. Shhh...'); api.burst(slot(order[now - 1]), floor - 30 * s, 'zzz', 4); }
      if (good === NEED && !api.over){ shown = 0.01; api.hint('Look, ' + SKY[what] + ' in the stars!'); api.finish('Sweet dreams'); }
    }
    function tap(x, y){
      if (api.over) return; if (comet && x != null && Math.hypot(comet.x - x, comet.y - y) < 22){ api.burst(comet.x, comet.y, 'spark', 14); api.sfx('sparkle'); api.say('Make a wish!', comet.x, comet.y - 8, { c: '#c2476f', life: 1.8 }); comet = null; light(); return; }
      const c = clock(); let best = null; for (const o of stars) if (!o.hit && Math.abs(o.t - c) < NEAR && (!best || Math.abs(o.t - c) < Math.abs(best.t - c))) best = o;
      if (!best){ soft = 0.25; const i = crib.findIndex((_, j) => x != null && Math.abs(slot(j) - x) < 16 * s && y > floor - 34 * s); if (i >= 0){ moved[i] = 1; api.burst(x, y - 8, 'heart', 1); } return; }
      best.hit = true; glow = 0.5; if (M.note) M.note(best.n, 0.9, 0.1); else api.sfx('tap');
      api.burst(mx, my, 'spark', 6); const close = Math.abs(best.t - c) < 0.11; streak++; if (streak % 4 === 0) api.say(streak + ' in a row', mx, my - 34, { c: '#c2476f' }); else if (close) api.say('Perfect', mx, my - 34); api.keep(streak);
      if (best.long){ holding = best; best.held = 0; } else light();
    }

    return {
      aid(){ const c = clock(); if (holding) return clock() < holding.t + holding.long - 0.05 ? [mx, my] : null; return stars.some(o => !o.hit && Math.abs(o.t - c) < 0.12) ? [mx, my] : null; }, taps: () => !holding,
      resize, down(x, y){ down = true; tap(x, y); }, up(){ down = false; if (holding) let_(); }, key(k){ if (k === ' ' || k === 'Enter') tap(); },
      restart(){ begun = performance.now() / 1000 + 0.1; stars = []; upto = LEAD; heard = -1; holding = null; },
      update(dt){
        listen(); const c = clock(); glow = Math.max(0, glow - dt); soft = Math.max(0, soft - dt); for (const o of lit) o.t += dt; moved = moved.map(v => Math.max(0, v - dt)); if (shown) shown += dt;
        // send out every star due within the next flight time; the tune goes round until the babies sleep
        for (let round = Math.floor(upto / song.period); round * song.period < c + LEAD; round++) song.notes.forEach((o, i) => { const at = round * song.period + o.t, gap = (i + 1 < song.notes.length ? song.notes[i + 1].t : song.period) - o.t; if (at >= upto && at < c + LEAD) stars.push({ t: at, n: o.n, x: api.W * (0.12 + rng() * 0.76), long: twist === 'long' && gap >= HOLD ? Math.min(1.5, gap - 0.6) : 0 }); });
        upto = Math.max(upto, c + LEAD);
        if (stars.some(o => !o.hit && !o.gone && o.t < c - NEAR)){ for (const o of stars) if (!o.hit && o.t < c - NEAR) o.gone = true; streak = 0; }
        stars = stars.filter(o => (!o.hit || o === holding) && o.t > c - 0.8 - (o.long || 0));
        if (holding){ glow = Math.max(glow, 0.2); if (Math.random() < 0.2) api.burst(mx, my - 14, 'spark', 1); if (c >= holding.t + holding.long) let_(true); }
        if (comet){ comet.t += dt; comet.x += comet.v * dt; comet.y += Math.abs(comet.v) * 0.28 * dt; if (comet.x < -20 || comet.x > api.W + 20) comet = null; } else { nextComet -= dt; if (nextComet <= 0 && !api.over){ nextComet = 9 + rng() * 6; const d = rng() < 0.5 ? 1 : -1; comet = { x: d > 0 ? -10 : api.W + 10, y: api.top + 14 + rng() * Math.max(10, (my - api.top) * 0.4), v: d * (api.calm ? 30 : 46), t: 0 }; } }
        if (twist === 'snow' && !api.calm && flakes.length < 60 && Math.random() < 0.35) flakes.push({ x: Math.random() * api.W, y: api.top - 6, v: 9 + Math.random() * 12, p: Math.random() * 6, z: Math.random() < 0.3 ? 1.5 : 1 }); for (const f of flakes){ f.y += f.v * dt; f.x += Math.sin(api.t * 1.2 + f.p) * 5 * dt; } flakes = flakes.filter(f => f.y < floor - 4);
        zz -= dt; if (zz <= 0 && asleep){ zz = 1.6; const i = order[Math.floor(Math.random() * asleep)]; api.burst(slot(i) + 8, floor - 28 * s, 'zzz', 1); }
      },
      draw(g){
        const t = api.t, c = clock(); api.lay(g, back);
        if (twist === 'lights') for (let i = 0; i < api.W; i += 2){ const a = api.top + 26 + Math.sin(i / 31 + t * 0.25) * 12 + Math.sin(i / 13 - t * 0.17) * 5, h = 30 + Math.sin(i / 19 + t * 0.4) * 14; g.globalAlpha = 0.13; px(g, '#7cf0c0', i, a, 2, h); g.globalAlpha = 0.1; px(g, '#b79cff', i, a - 12, 2, h * 0.6); g.globalAlpha = 0.16; px(g, '#c8ffe6', i, a + h - 3, 2, 2); g.globalAlpha = 1; }
        // the places still empty are faint dots; when the picture is whole it glows
        const whole = Math.min(1, shown); for (let i = lit.length; i < NEED; i++){ const [x, y] = place(i); g.globalAlpha = 0.3; px(g, '#cfd8ff', x - 0.5, y - 0.5, 1, 1); } g.globalAlpha = 1;
        if (whole){ g.globalAlpha = whole * 0.8; put(g, drawing(what).c, sky.x + sky.w / 2, sky.y + sky.w / 2, sky.w); g.globalAlpha = 1; }
        lit.forEach((o, i) => { const q = Math.min(1, o.t / 0.8), e = q * q * (3 - 2 * q), x = o.fx + (o.x - o.fx) * e, y = o.fy + (o.y - o.fy) * e - Math.sin(q * 3.14) * 12; g.globalAlpha = api.calm ? 1 : 0.8 + Math.sin(t * 2 + i) * 0.2; put(g, glowStar(whole ? 'b' : 'a', whole ? '#fff6c9' : '#ffe9a8', whole ? 4 : 3), x, y); }); g.globalAlpha = 1;
        if (comet){ for (let i = 14; i > 0; i--){ g.globalAlpha = (1 - i / 15) * 0.8; px(g, i % 2 ? '#fff3c4' : '#bfe7ff', comet.x - Math.sign(comet.v) * i * 2.6, comet.y - i * 0.73, 2, 1); } g.globalAlpha = 1; put(g, 'long', comet.x, comet.y, 13); }
        for (const f of flakes) px(g, '#ffffff', f.x, f.y, f.z, f.z);
        // the moon: a halo that swells as a star comes near shows when to tap
        const next = stars.find(o => !o.hit && o.t > c - NEAR), near = next ? Math.max(0, 1 - Math.abs(next.t - c) / 0.7) : 0;
        g.globalAlpha = 0.14 + near * 0.2; disc(g, '#fff3c4', mx, my, 34 + near * 5 + glow * 14); g.globalAlpha = 0.18; disc(g, '#fff3c4', mx, my, 28); g.globalAlpha = 1;
        if (next && next.t > c && next.t - c < 0.9){ const r = 24 + (next.t - c) * 34; g.globalAlpha = 0.9 - (next.t - c) * 0.8; for (let i = 0; i < 40; i++){ const a = i / 40 * 6.283; px(g, '#ffffff', mx + Math.cos(a) * r - 0.5, my + Math.sin(a) * r - 0.5, 1, 1); } g.globalAlpha = 1; } // a ring that closes on the moon
        put(g, 'moon', mx, my - glow * 5 + (soft > 0 ? 1 : 0), 48);
        if (holding){ const q = Math.max(0, 1 - (c - holding.t) / holding.long), n = 36; for (let i = 0; i < n * q; i++){ const a = i / n * 6.283 - 1.571; px(g, '#bfe7ff', mx + Math.cos(a) * 28 - 1, my + Math.sin(a) * 28 - 1, 2, 2); } }
        if (!api.over) for (const o of stars){
          if (o.long){ const n = 12; for (let i = n; i > 0; i--){ const at = o.t + o.long * i / n; if (o === holding && at < c || at - c > LEAD) continue; const [x, y] = curve(o, at); g.globalAlpha = o.gone ? 0.15 : 0.75; px(g, i % 2 ? '#bfe7ff' : '#8fc4f5', x - 2, y - 2, 4, 4); } g.globalAlpha = 1; }
          if (o.hit) continue; const [x, y, k] = curve(o), late = o.t < c; g.globalAlpha = late ? Math.max(0, 1 - (c - o.t) / 0.7) : Math.min(1, k * 5); const yy = late ? y + (c - o.t) * 34 : y; put(g, o.long ? 'long' : 'star', x, yy, 22); if (!late && k > 0.1 && !o.long) for (let i = 1; i < 4; i++){ g.globalAlpha = 0.5 - i * 0.12; px(g, '#ffe9a8', x + (o.x - mx) * 0.045 * i, yy - 9 - i * 6, 2, 2); }
        } g.globalAlpha = 1;
        // the babies on their cushions, under one long blanket each
        crib.forEach((a, i) => {
          const x = slot(i), out = order.indexOf(i) < asleep, br = api.calm ? 0 : Math.sin(t * 1.5 + i) * 0.8, lull = moved[i] > 0 ? Math.sin(t * 14) * 0.06 : Math.sin(t * 1.3 + i * 0.6) * 0.045;
          const w = 15 * s, h = 9 * s, y0 = floor - 5 * s; disc(g, '#3c3054', x, y0 + h, w + 3, 3 * s); disc(g, '#5a3a26', x, y0 + s, w + 0.5, 5 * s); disc(g, '#7a5236', x, y0 + s, w, 5 * s); disc(g, '#cfc6b8', x, y0 - 1.6 * s, 12.4 * s, 5 * s); disc(g, '#f3ead8', x, y0 - 2 * s, 12 * s, 5 * s); // a basket with a pillow
          api.animal(g, a, x, floor - s - api.lift(a, 9) * s, { s, shadow: false, frame: out || moved[i] > 0 ? 2 : t % 5 > 5 - 1.4 * (good / NEED + 0.2) ? 2 : undefined, turn: out ? 0.06 : lull });
          const bl = [['#8f80c4', '#b7a9e6', '#cfc4f2'], ['#c9789a', '#f0a9c4', '#f9cfdf'], ['#6fa3c4', '#9fcbe8', '#c8e4f5']][i], up = out ? br : 0;
          disc(g, bl[0], x, y0 + 1 - up, 12.5 * s + 0.5, 5 * s + up + 0.5); disc(g, bl[1], x, y0 + 1 - up, 12.5 * s, 5 * s + up); disc(g, bl[2], x - s, y0 - s - up, 10 * s, 2.6 * s); for (const [dx, dy] of [[-6, 0], [0, 1], [6, 0], [-3, 2], [3, 2]]){ px(g, '#ffffff', x + dx * s - 1, y0 + dy * s, 2.5, 0.5); px(g, '#ffffff', x + dx * s, y0 + dy * s - 1, 0.5, 2.5); }
          put(g, crib_(s), x, y0 - 2 + (h + 4) / 2);
        });
        if (near > 0.5) api.hand(g, mx + 8, my + 8);
      },
    };
    // a long star let go: at the end of its tail it lights two, earlier just the one
    function let_(full){ const o = holding; if (!o) return; holding = null; const q = Math.min(1, (clock() - o.t) / o.long), all = full && down || q > 0.7; light(all ? 2 : 1); if (all){ api.say('Lovely and long', mx, my - 34, { c: '#c2476f' }); if (M.note) M.note(o.n, 1.2, 0.07); api.burst(mx, my, 'spark', 10); } stars = stars.filter(q => q !== o); }
  }
  Mi.add('lullaby', { blurb: 'Tap when a star touches the moon.', tune: 'mini-lullaby', make,
    pic(g){ ['#1e2450', '#2d3568', '#404a83'].forEach((c, i) => px(g, c, 0, i * 11, 48, 11)); put(g, 'moon', 25, 17, 27); put(g, 'star', 7, 8, 12); put(g, 'long', 42, 7, 12); for (const [x, y] of [[6, 24], [42, 20], [22, 2], [35, 27]]) px(g, '#ffffff', x, y, 1, 1); } });
})(typeof self !== 'undefined' ? self : this);
