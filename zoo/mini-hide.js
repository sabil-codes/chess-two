// Hide and seek: the animal is behind one of the things in the garden. Its paw prints show which way it went, it peeks out now and
// then, and each try says warmer or colder. Whoever else is behind something says hello. Three times round, a little harder each
// time; later on two hide at once, it creeps to another place, or it is dusk and she looks with a lantern.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, lawn, butterfly } = Mi.kit;
  const KINDS = ['bush', 'barrel', 'crate', 'hay', 'pots', 'grass', 'log', 'gnome'], TW = 48;
  // who turns up in the wrong place: a picture, how it moves, and what is said
  const OTHERS = [['butterfly', 'fly', 'Only a butterfly.'], ['froggy', 'hop', 'Ribbit! Just a frog.'], ['ladybird', 'fly', 'A ladybird, half asleep.'], ['bird', 'fly', 'A bird! Off it goes.'], ['duckling', 'hop', 'A lost duckling.'], ['ball', 'hop', 'The lost ball!'], ['sock', 'hop', 'So that is where the sock went.']];
  function make(api){
    const { rng, pet } = api, ROUNDS = 3;
    let back = null, spots = [], at = [], got = [], round = 0, state = 'count', k = 0, tries = 0, last = null, clue = 1.4, peek = 0, peeker = 0, wig = [], bugs = [], sel = -1, ps = 2, paws = [], seen = [], light = null, creep = 7, cuddles = 0, who = [];
    const twist = api.twist([['two', 1, 'Two are hiding!', 1], ['dusk', 3, 'It is getting dark!'], ['creep', 5, 'Sneaky feet!']]), mate = twist === 'two' ? api.guest() : null, dark = twist === 'dusk';
    const kinds = []; for (let i = 0; i < 12; i++) kinds.push(KINDS[(i + Math.floor(rng() * 2)) % KINDS.length]); for (let i = 11; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const jig = kinds.map(() => [rng() - 0.5, rng() - 0.5]), bag = [], other = () => { if (!bag.length) bag.push(...OTHERS.slice().sort(() => rng() - 0.5)); return bag.pop(); };
    const nameOf = a => a.name || root.ZooSim.kindName(a), across = () => Math.max(1, spots.findIndex((s, i) => i && s.x < spots[i - 1].x));
    function resize(){
      const W = api.W, H = api.H, top = api.top + 16, cols = Math.min(6, Math.floor((W - 6) / 58)), rows = Math.max(2, Math.min(Math.ceil(12 / cols), Math.floor((H - top - 6) / 56))), n = Math.min(12, cols * rows), cw = (W - 6) / cols, ch = Math.min(84, (H - top - 6) / rows), y0 = top + (H - top - 6 - ch * rows) / 2;
      spots = []; for (let i = 0; i < n; i++){ const c = i % cols, r = Math.floor(i / cols); spots.push({ kind: kinds[i], x: Math.round(3 + (c + 0.5) * cw + jig[i][0] * Math.min(cw - 50, 24)), y: Math.round(y0 + (r + 1) * ch - 3 + jig[i][1] * Math.min(ch - 50, 18)) }); }
      wig = spots.map(() => 0); at = at.map(i => Math.min(i, n - 1)); if (at.length > 1 && at[0] === at[1]) at[1] = (at[0] + 1) % n; paws = []; // a turned phone may show fewer things
      back = api.layer(g => {
        lawn(g, rng, W, H);
        for (let i = 0; i < W * H / 5200; i++){ const x = rng() * W, y = rng() * H; disc(g, '#a9884f', x, y + 1.5, 5.5, 3.5); disc(g, '#d9bb80', x, y + 1, 5, 3); disc(g, '#eed9ab', x, y, 4.5, 2.5); px(g, '#ffffff', x - 2, y - 1.5, 2, 0.5); }
        for (const s of spots){ g.globalAlpha = 0.5; disc(g, '#6fb35d', s.x, s.y + 1, 27, 6); g.globalAlpha = 1; }
      });
    }
    // prints on the grass, from where she stands towards the place, only part of the way
    function tracks(){ const s = spots[at[0]], x0 = api.W / 2, y0 = api.H - 6, d = Math.hypot(s.x - x0, s.y - y0), far = [0.72, 0.5, 0.32][round] * d, n = Math.floor(far / 13); paws = []; for (let i = 1; i <= n; i++){ const q = i * 13 / d, a = Math.atan2(s.y - y0, s.x - x0); paws.push({ x: x0 + (s.x - x0) * q + Math.cos(a + 1.57) * (i % 2 ? 3 : -3) + Math.sin(i * 1.7) * round * 2, y: y0 + (s.y - y0) * q + Math.sin(a + 1.57) * (i % 2 ? 3 : -3), a: a + 1.57 }); } }
    function hide(){ who = mate && round > 0 ? [pet, mate] : [pet]; const old = at; at = []; got = []; for (const _ of who){ let n; do n = Math.floor(rng() * spots.length); while (at.includes(n) || old.includes(n) && spots.length > 3); at.push(n); } tries = 0; last = null; clue = 1.6 + round; creep = 6; peek = 0; seen = []; state = 'seek'; tracks(); api.hint(who.length > 1 ? api.name + ' and ' + nameOf(mate) + ' are hiding!' : round ? 'Again! Where now?' : 'Where is ' + api.name + '?'); }
    function look(i){
      if (state !== 'seek' || i < 0) return; wig[i] = 0.5; const w = at.findIndex((a, j) => a === i && !got.includes(j)), s = spots[i];
      if (w >= 0){
        got.push(w); api.burst(s.x, s.y - 30, 'heart', 9); api.good(s.x, s.y - 44, tries ? 'Found you!' : 'First try!'); if (got.length < at.length){ api.sfx('love'); api.hint('One found! Where is ' + nameOf(who[at.findIndex((_, j) => !got.includes(j))]) + '?'); last = null; tries = 0; return; }
        state = 'found'; k = 0; cuddles = 0; round++; api.progress(round / ROUNDS); api.sfx('love'); api.hint(tries ? 'Found you!' : 'First try! Found you!'); if (round === ROUNDS){ api.giggle(); api.finish('Found every time!'); } return;
      }
      tries++; api.miss(); const o = other(); api.sfx(seen.includes(i) ? 'step' : 'tap'); if (!seen.includes(i)){ bugs.push({ id: o[0], how: o[1], x: s.x, y: s.y - 24, y0: s.y, t: 0, d: rng() < 0.5 ? -1 : 1 }); seen.push(i); } else o[2] = 'Still nobody there.'; api.burst(s.x, s.y - 26, 'leaf', 5);
      const left = at.filter((_, j) => !got.includes(j)), d = Math.min(...left.map(a => Math.hypot(s.x - spots[a].x, s.y - spots[a].y))), say = d < 75 ? 'Very warm!' : last == null ? (d < 140 ? 'Warm!' : 'Cold.') : d < last - 4 ? 'Warmer!' : d > last + 4 ? 'Colder.' : 'Just as far.';
      api.hint(o[2] + ' ' + say); api.say(say, s.x, s.y - 40, { c: /^C|far/.test(say) ? '#4a7fb0' : '#c2476f', life: 1.4 }); last = d;
      if (tries >= 4) clue = Math.min(clue, 0.6); // stuck? it cannot help giggling
    }
    // it tiptoes to a place next door, and the grass between moves
    function sneak(){ const j = at.findIndex((_, q) => !got.includes(q)), from = at[j], near = spots.map((s, i) => i).filter(i => !at.includes(i) && Math.hypot(spots[i].x - spots[from].x, spots[i].y - spots[from].y) < 110); if (!near.length) return; const to = near[Math.floor(rng() * near.length)]; at[j] = to; seen = seen.filter(i => i !== to); last = null; wig[from] = wig[to] = 0.6; peek = 0; bugs.push({ id: 'steps', x: spots[from].x, y: spots[from].y, x1: spots[to].x, y1: spots[to].y, t: 0 }); api.hint('Shh... tiptoe, tiptoe. It moved!'); api.sfx('step'); paws = []; }
    return {
      resize, taps: () => true,
      aid(){ if (state === 'found') return cuddles < 2 && k > 0.5 ? [Math.max(34, Math.min(api.W - 34, spots[at[at.length - 1]].x)), spots[at[at.length - 1]].y - 20] : null; if (state !== 'seek' || k < 0.4) return null; k = 0; const t = at.find((_, j) => !got.includes(j)), i = tries < (round === 1 ? 2 : 0) ? spots.findIndex((_, q) => !at.includes(q) && !seen.includes(q)) : t; return [spots[i].x, spots[i].y - 18]; },
      down(x, y, id, type){ sel = -1; light = [x, y]; if (state === 'found' && !api.over){ const s = spots[at[at.length - 1]]; if (Math.abs(x - s.x) < 40 && Math.abs(y - s.y + 24) < 44 && cuddles < 4){ cuddles++; api.burst(x, y - 6, 'heart', 3); api.good(x, y - 20, cuddles === 1 ? 'Hee hee!' : ''); api.giggle(who[0]); k = Math.min(k, 1.3); } return; } if (dark && state === 'seek' && type !== 'mouse') light = [x, y]; let best = -1, bd = 1e9; spots.forEach((s, i) => { const dx = Math.abs(x - s.x), dy = Math.abs(y - (s.y - 20)); if (dx < 30 && dy < 28 && dx + dy < bd){ bd = dx + dy; best = i; } }); if (!dark) look(best); else { light[2] = best; light[3] = 0; } },
      move(x, y){ if (dark && light){ if (light[2] != null && Math.hypot(x - light[0], y - light[1]) > 1) light[3] += Math.hypot(x - light[0], y - light[1]); light[0] = x; light[1] = y; } else if (dark) light = [x, y]; },
      up(){ if (dark && light && light[2] != null){ if (light[3] < 14) look(light[2]); light[2] = null; } }, // by lantern light a finger may wander first: only a tap looks
      key(c){ const n = spots.length, cols = across(); if (sel < 0){ sel = 0; if (dark) light = [spots[0].x, spots[0].y - 20]; return; } if (c === 'ArrowLeft') sel = (sel + n - 1) % n; else if (c === 'ArrowRight') sel = (sel + 1) % n; else if (c === 'ArrowUp') sel = (sel + n - cols) % n; else if (c === 'ArrowDown') sel = (sel + cols) % n; else look(sel); if (dark) light = [spots[sel].x, spots[sel].y - 20]; },
      update(dt){
        k += dt; for (let i = 0; i < wig.length; i++) wig[i] = Math.max(0, wig[i] - dt);
        for (const b of bugs){ b.t += dt; if (b.id === 'steps') continue; b.x += b.d * (b.how === 'fly' ? 20 + Math.sin(b.t * 7) * 14 : 26) * dt; if (b.how === 'fly') b.y -= 24 * dt; else b.y = b.y0 + 6 - Math.abs(Math.sin(b.t * 5)) * 16; } bugs = bugs.filter(b => b.t < 3);
        if (state === 'count' && k > 1.7) hide();
        else if (state === 'found' && !api.over && k > 2.2){ state = 'count'; k = 0; api.hint('No peeking...'); paws = []; }
        else if (state === 'seek'){
          peek = Math.max(0, peek - dt); clue -= dt; const left = at.filter((_, j) => !got.includes(j));
          if (twist === 'creep' && round > 0){ creep -= dt; if (creep <= 0){ creep = 9 + rng() * 3; sneak(); } }
          if (clue <= 0){ clue = 3 + round * 0.8 + rng(); peek = 1.3 - round * 0.2; peeker = left[Math.floor(rng() * left.length)]; wig[peeker] = 0.35; api.sfx('step', 0.5); if (round) wig[Math.floor(rng() * spots.length)] = 0.35; } // later on, something else rustles too
        }
      },
      draw(g){
        const t = api.t; api.lay(g, back);
        for (const p of paws){ g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = 0.75; put(g, 'paw', 0, 0, 7); g.restore(); } g.globalAlpha = 1;
        const eyes = [];
        spots.forEach((s, i) => {
          const w = wig[i] > 0 && !api.calm ? Math.sin(wig[i] * 40) * 1.6 : 0, j = at.indexOf(i);
          if (i === peeker && j >= 0 && state === 'seek' && peek > 0 && !got.includes(j)){ const len = 1.3 - round * 0.2, q = Math.sin(Math.min(1, (len - peek) / len) * 3.14), a = who[j]; api.animal(g, a, s.x + (i % 2 ? 7 : -7), s.y - 5 - q * (21 - round * 3) - q * Math.min(5, api.lift(a, 8)), { s: 1, shadow: false, frame: 0 }); if (q > 0.3) eyes.push([s.x + (i % 2 ? 7 : -7), s.y - 24 - q * (14 - round * 3)]); }
          g.globalAlpha = 0.16; disc(g, '#000', s.x, s.y, 23, 4); g.globalAlpha = 1; put(g, s.kind, s.x + w, s.y + 1, TW, true);
          if (seen.includes(i)) px(g, '#ffffff', s.x - 3, s.y + 3, 6, 0.5);
          if (j >= 0 && got.includes(j) && state === 'seek') api.animal(g, who[j], s.x, s.y + 6, { s: 1.4, hop: Math.abs(Math.sin(t * 8)) * 6, frame: 2 });
          if (i === sel && state === 'seek'){ g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(s.x - 26, s.y - 46, 52, 50); }
        });
        if (state === 'found') at.forEach((a, j) => { const s = spots[a], q = Math.min(1, k * 3), x = Math.max(34, Math.min(api.W - 34, s.x)); api.animal(g, who[j], x, Math.min(api.H - 4, s.y + 8 * q), { s: ps, hop: 26 * Math.sin(q * 3.14) + (q >= 1 ? Math.abs(Math.sin(t * 8 + j)) * 7 : 0), frame: q >= 1 ? 2 : 0 }); });
        for (const b of bugs){ if (b.id === 'steps'){ for (let i = 1; i < 6; i++){ const q = b.t * 2.4 - i * 0.7; if (q < 0 || q > 2) continue; const f = i / 6, x = b.x + (b.x1 - b.x) * f, y = b.y + (b.y1 - b.y) * f + 4; g.globalAlpha = 1 - q / 2; Mi.kit.tuft(g, x + Math.sin(q * 20), y); put(g, 'paw', x, y, 7); } g.globalAlpha = 1; continue; } g.globalAlpha = Math.min(1, 3 - b.t); g.save(); g.translate(b.x, b.y); if (b.d < 0 && b.id !== 'ball') g.scale(-1, 1); if (b.id === 'butterfly') butterfly(g, 0, 0, t); else put(g, b.id === 'bird' && Math.floor(t * 8) % 2 ? 'bird2' : b.id, 0, 0, b.id === 'ladybird' ? 9 : 15); g.restore(); } g.globalAlpha = 1;
        // dusk: all dark but for the circle of the lantern, in steps, and two bright eyes when someone peeks
        if (dark && state === 'seek'){
          const [lx, ly] = light || [api.W / 2, api.H * 0.6], flick = api.calm ? 0 : Math.sin(t * 9) * 0.8;
          for (const [r, a] of [[62 + flick, 0.42], [50 + flick, 0.38], [40 + flick, 0.3]]){ g.globalAlpha = a; for (let y = 0; y < api.H; y += 2){ const d = Math.abs(y + 1 - ly), w = d < r ? Math.sqrt(r * r - d * d) : 0; if (!w) px(g, '#1c2048', 0, y, api.W, 2); else { if (lx - w > 0) px(g, '#1c2048', 0, y, lx - w, 2); if (lx + w < api.W) px(g, '#1c2048', lx + w, y, api.W - lx - w, 2); } } } g.globalAlpha = 1;
          for (const [x, y] of eyes) for (const d of [-5, 3]){ px(g, '#fff3b0', x + d, y, 2.5, 3); px(g, '#4a3540', x + d + 1, y + 0.5, 0.5, 2); }
          for (let i = 0; i < 9; i++){ const x = (i * 61 + Math.sin(t * 0.5 + i) * 18 + 400) % api.W, y = api.top + 20 + (i * 47) % Math.max(1, api.H - api.top - 40) + Math.cos(t * 0.6 + i * 2) * 10; g.globalAlpha = 0.5 + Math.sin(t * 2.5 + i * 1.7) * 0.5; px(g, '#f6ff9a', x, y, 1.5, 1.5); } g.globalAlpha = 1; put(g, 'lantern', lx, ly - 2, 17);
        }
        if (state === 'count'){ // eyes shut while it runs off to hide
          g.globalAlpha = 0.93 * Math.min(1, k * 5, (1.7 - k) * 5); px(g, '#4a3560', 0, 0, api.W, api.H); const cy = api.H / 2; for (const d of [-26, 26]){ for (let i = -12; i <= 12; i += 0.5) px(g, '#ffe5ec', api.W / 2 + d + i, cy + (1 - i * i / 144) * 4, 0.5, 2); for (const e of [-9, 0, 9]) px(g, '#ffe5ec', api.W / 2 + d + e - 1, cy + 4 + (1 - e * e / 144) * 2, 2, 4.5); disc(g, '#ff9fb5', api.W / 2 + d * 1.25, cy + 14, 5, 3); }
          const n = Math.min(3, 1 + Math.floor(k * 1.9)); Mi.kit.words(g, n + '...', api.W / 2, cy + 34, 16 * api.big, '#c2476f'); g.globalAlpha = 1;
        } else if (state === 'seek' && spots.length && !dark) api.hand(g, spots[Math.floor(t / 1.5) % spots.length].x, spots[Math.floor(t / 1.5) % spots.length].y - 16);
        if (state === 'found' && !api.over && !cuddles && k > 0.7) api.hand(g, spots[at[0]].x + 6, spots[at[0]].y - 24);
      },
    };
  }
  Mi.add('hide', { blurb: 'Close your eyes and count to three...', tune: 'mini-hide', make,
    pic(g){ let a = 11; const r = () => (a = (a * 16807) % 2147483647) / 2147483647; lawn(g, r, 48, 32); const A = root.ZooArt; A.put(g, A.look(root.ZooSim.speciesGenes('bunny', 'pic'), 0, 0, false, 160), 8, -4, 32); put(g, 'bush', 24, 37, 46, true); butterfly(g, 42, 7, 0); } });
})(typeof self !== 'undefined' ? self : this);
