// Hide and seek: the animal is behind one of the things in the garden. It peeks out now and then, and each try says
// warmer or colder. Three times round, a little harder each time.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, tone, icon, keep } = Mi.kit;
  // things to hide behind, 48 x 40, standing on the bottom edge and wide enough for any animal
  const THINGS = {
    bush: () => icon(48, 40, { d: tone(140, 48, 36), g: tone(125, 45, 48), f: tone(345, 85, 74) }, '#1f4a2c', b => { b.oval(12, 27, 11, 11, 'd'); b.oval(36, 27, 11, 11, 'd'); b.oval(24, 21, 15, 16, 'g'); b.oval(13, 25, 8, 7, 'g'); b.oval(36, 25, 8, 7, 'g'); b.rect(6, 32, 36, 6, 'd', 2); for (const [x, y] of [[15, 14], [28, 11], [34, 22], [10, 25], [22, 24]]){ b.set(x, y, 'f', 0); b.set(x + 1, y, 'f', 1); b.set(x, y + 1, 'f', 1); } }),
    barrel: () => icon(48, 40, { w: tone(28, 48, 48), i: tone(215, 12, 50) }, '#3f2616', b => { b.oval(24, 20, 17, 21, 'w'); b.rect(9, 4, 30, 3, 'w', 0); for (let x = 12; x < 38; x += 6) b.rect(x, 5, 1, 34, 'w', 2); b.rect(8, 11, 32, 3, 'i', 1); b.rect(8, 28, 32, 3, 'i', 1); }),
    crate: () => icon(48, 40, { w: tone(36, 58, 64), d: tone(30, 48, 46) }, '#5a3a1c', b => { b.rect(6, 5, 36, 34, 'w', 1); for (let y = 5; y < 39; y += 8) b.rect(6, y, 36, 1, 'd', 1); for (let i = 0; i < 28; i++) b.rect(9 + i, 8 + i, 3, 1, 'd', 0); b.rect(6, 5, 4, 34, 'd', 1); b.rect(38, 5, 4, 34, 'd', 1); }),
    hay: () => icon(48, 40, { h: tone(46, 75, 60), s: tone(38, 65, 48), r: tone(0, 55, 56) }, '#7a5317', b => { b.oval(24, 22, 21, 17, 'h'); b.rect(4, 24, 40, 15, 'h', 1); for (let i = 0; i < 34; i++) b.rect(6 + (i * 13) % 36, 10 + (i * 7) % 27, 4, 1, 's', i % 2); b.rect(15, 6, 2, 33, 'r', 1); b.rect(32, 6, 2, 33, 'r', 1); }),
    pots: () => icon(48, 40, { p: tone(16, 58, 54), g: tone(130, 45, 44), y: tone(48, 95, 64), v: tone(275, 60, 74) }, '#5a2a1c', b => { for (const [x, c] of [[12, 'y'], [35, 'v'], [24, 'y']]){ b.oval(x, 14, 8, 8, 'g'); for (const [dx, dy] of [[-4, -3], [3, -5], [0, 1], [5, 1]]) b.oval(x + dx, 12 + dy, 1.8, 1.8, c, true); } b.rect(3, 21, 18, 18, 'p', 1); b.rect(27, 21, 18, 18, 'p', 1); b.rect(14, 23, 20, 16, 'p', 1); b.rect(2, 20, 20, 3, 'p', 0); b.rect(26, 20, 20, 3, 'p', 0); b.rect(13, 23, 22, 3, 'p', 0); b.rect(30, 26, 3, 13, 'p', 2); }),
    grass: () => icon(48, 40, { g: tone(100, 48, 48), l: tone(85, 55, 60), d: tone(125, 45, 36) }, '#2a5a26', b => { b.oval(24, 34, 21, 8, 'd'); for (let i = 0; i < 17; i++){ const x = 4 + i * 2.5, h = 20 + (i * 7) % 15; b.tri(x - 1.5, 39, x + 3, 39, x + (i % 2 ? 3 : -2), 39 - h, i % 3 === 0 ? 'l' : i % 3 === 1 ? 'g' : 'd', 1); } }),
    log: () => icon(48, 40, { b: tone(24, 40, 38), r: tone(34, 55, 68), m: tone(110, 45, 46) }, '#2f1c10', b => { b.rect(5, 12, 34, 27, 'b', 1); b.oval(6, 25.5, 4, 13.5, 'b'); b.oval(38, 25.5, 7, 13.5, 'r'); b.oval(38, 25.5, 4.4, 9, 'b', true); b.oval(38, 25.5, 3, 6, 'r', true); b.oval(16, 12, 9, 3.6, 'm'); b.oval(28, 12, 6, 2.6, 'm'); for (let i = 0; i < 8; i++) b.rect(8 + (i * 11) % 22, 18 + i * 2.4, 6, 1, 'b', 2); }),
  };
  const thing = id => keep('hide:' + id, THINGS[id]), KINDS = Object.keys(THINGS), TW = 48, TH = 40;
  function make(api){
    const { rng, pet } = api, ROUNDS = 3, flower = Mi.kit.flower, tuft = Mi.kit.tuft;
    let back = null, spots = [], at = -1, round = 0, state = 'count', k = 0, tries = 0, last = null, clue = 1.4, peek = 0, wig = [], bugs = [], sel = -1, ps = 2;
    const kinds = []; for (let i = 0; i < 12; i++) kinds.push(KINDS[(i + Math.floor(rng() * 2)) % KINDS.length]); for (let i = 11; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const jig = kinds.map(() => [rng() - 0.5, rng() - 0.5]);
    function resize(){
      const W = api.W, H = api.H, top = api.top + 16, cols = Math.min(6, Math.floor((W - 6) / 58)), rows = Math.max(2, Math.min(Math.ceil(12 / cols), Math.floor((H - top - 6) / 56))), n = Math.min(12, cols * rows), cw = (W - 6) / cols, ch = Math.min(84, (H - top - 6) / rows), y0 = top + (H - top - 6 - ch * rows) / 2;
      spots = []; for (let i = 0; i < n; i++){ const c = i % cols, r = Math.floor(i / cols); spots.push({ kind: kinds[i], x: Math.round(3 + (c + 0.5) * cw + jig[i][0] * Math.min(cw - 50, 24)), y: Math.round(y0 + (r + 1) * ch - 3 + jig[i][1] * Math.min(ch - 50, 18)) }); }
      wig = spots.map(() => 0); if (at >= n) at = n - 1; // a turned phone may show fewer things
      back = api.layer(g => {
        for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) px(g, (x + y) / 16 % 2 ? '#7cc36a' : '#79bf66', x, y, 16, 16);
        for (let i = 0; i < W * H / 420; i++) tuft(g, Math.floor(rng() * W), Math.floor(rng() * H));
        for (let i = 0; i < W * H / 2200; i++) flower(g, Math.floor(rng() * W), Math.floor(rng() * H), ['#ffffff', '#ff9fb5', '#c9a7ff'][i % 3]);
        for (let i = 0; i < W * H / 5200; i++){ const x = rng() * W, y = rng() * H; disc(g, '#d9bb80', x, y + 1, 5, 3); disc(g, '#e8cf9a', x, y, 5, 3); }
      });
    }
    function hide(){ let n; do n = Math.floor(rng() * spots.length); while (n === at && spots.length > 1); at = n; tries = 0; last = null; clue = 1.6 + round; peek = 0; state = 'seek'; api.hint(round ? 'Again! Where now?' : 'Where is ' + api.name + '?'); }
    function look(i){
      if (state !== 'seek' || i < 0) return; wig[i] = 0.5;
      if (i === at){ state = 'found'; k = 0; round++; api.progress(round / ROUNDS); api.sfx('love'); api.burst(spots[i].x, spots[i].y - 30, 'heart', 9); api.hint(tries ? 'Found you!' : 'First try! Found you!'); if (round === ROUNDS) api.finish('Found every time!'); return; }
      tries++; api.sfx('tap'); bugs.push({ x: spots[i].x, y: spots[i].y - 30, t: 0, d: rng() < 0.5 ? -1 : 1 });
      const d = Math.hypot(spots[i].x - spots[at].x, spots[i].y - spots[at].y), who = 'Only a butterfly. ';
      api.hint(who + (d < 75 ? 'But very close!' : last == null ? (d < 140 ? 'Warm!' : 'Cold.') : d < last - 4 ? 'Warmer!' : d > last + 4 ? 'Colder.' : 'Just as far.')); last = d;
      if (tries >= 4) clue = Math.min(clue, 0.6); // stuck? it cannot help giggling
    }
    return {
      resize,
      aid(){ return state === 'seek' && tries < (round === 1 ? 1 : 0) ? [spots[(at + 1) % spots.length].x, spots[(at + 1) % spots.length].y - 18] : state === 'seek' ? [spots[at].x, spots[at].y - 18] : null; },
      down(x, y){ sel = -1; let best = -1, bd = 1e9; spots.forEach((s, i) => { const dx = Math.abs(x - s.x), dy = Math.abs(y - (s.y - 20)); if (dx < 30 && dy < 28 && dx + dy < bd){ bd = dx + dy; best = i; } }); look(best); },
      key(c){ const n = spots.length, cols = Math.max(1, spots.findIndex((s, i) => i && s.x < spots[i - 1].x)); if (sel < 0){ sel = 0; return; } if (c === 'ArrowLeft') sel = (sel + n - 1) % n; else if (c === 'ArrowRight') sel = (sel + 1) % n; else if (c === 'ArrowUp') sel = (sel + n - cols) % n; else if (c === 'ArrowDown') sel = (sel + cols) % n; else look(sel); },
      update(dt){
        k += dt; for (let i = 0; i < wig.length; i++) wig[i] = Math.max(0, wig[i] - dt);
        for (const b of bugs){ b.t += dt; b.x += (b.d * 20 + Math.sin(b.t * 7) * 14) * dt; b.y -= 24 * dt; } bugs = bugs.filter(b => b.t < 3);
        if (state === 'count' && k > 1.5) hide();
        else if (state === 'found' && !api.over && k > 1.9){ state = 'count'; k = 0; api.hint('No peeking...'); }
        else if (state === 'seek'){
          peek = Math.max(0, peek - dt); clue -= dt;
          if (clue <= 0){ clue = 3.2 + round * 0.9 + rng(); peek = 1.3 - round * 0.2; wig[at] = 0.35; api.sfx('step', 0.5); if (round) wig[Math.floor(rng() * spots.length)] = 0.35; } // later on, something else rustles too
        }
      },
      draw(g){
        const t = api.t; g.drawImage(back, 0, 0);
        spots.forEach((s, i) => {
          const w = wig[i] > 0 ? Math.round(Math.sin(wig[i] * 40) * 1.6) : 0;
          if (i === at && state === 'seek' && peek > 0){ const len = 1.3 - round * 0.2, q = Math.sin(Math.min(1, (len - peek) / len) * 3.14); api.animal(g, pet, s.x + (i % 2 ? 7 : -7), s.y - 5 - q * (21 - round * 3) - q * Math.min(5, api.lift(pet, 8)), { s: 1, shadow: false, frame: 0 }); }
          g.globalAlpha = 0.16; disc(g, '#000', s.x, s.y, 23, 4); g.globalAlpha = 1;
          g.drawImage(thing(s.kind), s.x - TW / 2 + w, s.y - TH + 1);
          if (i === sel && state === 'seek'){ g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(s.x - 26, s.y - 43, 52, 46); }
        });
        if (state === 'found'){ const s = spots[at], q = Math.min(1, k * 3), x = Math.max(34, Math.min(api.W - 34, s.x)); api.animal(g, pet, x, Math.min(api.H - 4, s.y + 8 * q), { s: ps, hop: 26 * Math.sin(q * 3.14) + (q >= 1 ? Math.abs(Math.sin(t * 8)) * 7 : 0), frame: q >= 1 ? 2 : 0 }); }
        for (const b of bugs){ g.globalAlpha = Math.min(1, 3 - b.t); Mi.kit.butterfly(g, Math.round(b.x), Math.round(b.y), t); } g.globalAlpha = 1;
        if (state === 'count'){ // eyes shut while it runs off to hide
          g.globalAlpha = 0.92 * Math.min(1, k * 5, (1.5 - k) * 5); px(g, '#4a3560', 0, 0, api.W, api.H); const cy = api.H / 2; for (const d of [-26, 26]){ px(g, '#ffe5ec', api.W / 2 + d - 12, cy, 24, 2); for (const e of [-9, 0, 9]) px(g, '#ffe5ec', api.W / 2 + d + e - 1, cy + 2, 2, 5); } const n = Math.min(3, 1 + Math.floor(k * 2)); for (let i = 0; i < n; i++) disc(g, '#ff9fb5', api.W / 2 + (i - 1) * 14, cy + 26, 4); g.globalAlpha = 1;
        } else if (state === 'seek' && spots.length) api.hand(g, spots[Math.floor(t / 1.5) % spots.length].x, spots[Math.floor(t / 1.5) % spots.length].y - 16);
      },
    };
  }
  Mi.add('hide', { blurb: 'Close your eyes and count to three...', tune: 'mini-hide', make,
    pic(g){ px(g, '#7cc36a', 0, 0, 48, 32); const A = root.ZooArt; A.put(g, A.look(root.ZooSim.speciesGenes('bunny', 'pic'), 0, 0, false, 160), 8, -6, 32); g.drawImage(thing('bush'), 0, 0, 48, 28, 0, 13, 48, 28); } });
})(typeof self !== 'undefined' ? self : this);
