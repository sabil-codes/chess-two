// How to play: a small moving picture and two or three short lines before each minigame, the first time. Again any time:
// the "?" in a game, or How to play in the menu.
//   ZooHow.first(game)            has this player still to see it? (remembered in the saved zoo: first.seen['how-<game>'])
//   ZooHow.show(game, {pet, play})   play: called by the button; left out, the button only closes the card
//   ZooHow.active()               the card is up (a game under it waits)
(function (root){
  'use strict';
  const Ho = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, food, hand } = Mi.kit, W = 120, H = 70;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), esc = Mi.kit.esc, ease = q => q * q * (3 - 2 * q), clamp = v => Math.max(0, Math.min(1, v));
  const who = (g, a, x, y, s, f = 0, flip) => { g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(A.animal(a.genes, a.stage, f, false), -16 * s, -31 * s, 32 * s, 32 * s); g.restore(); };
  const point = (g, x, y, down) => g.drawImage(hand(), Math.round(x - 3), Math.round(y + (down ? 0 : 3)));
  const heart = (g, x, y) => g.drawImage(A.icon('happy'), Math.round(x - 4), Math.round(y - 4));
  const grass = g => { px(g, '#7cc36a', 0, 0, W, H); for (let i = 0; i < 26; i++) Mi.kit.tuft(g, (i * 37) % W, (i * 23) % H); };
  const ball = (g, x, y) => { disc(g, '#7a2338', x, y, 5); disc(g, '#f0607e', x, y, 4); px(g, '#fff0dc', x - 3, y - 1, 6, 2); };
  const STAR = ['.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.##.....##.'];
  const star = (g, x, y) => STAR.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') px(g, j > 5 || i > 7 ? '#f0c24a' : '#ffe07a', x - 5 + i, y - 4 + j); }));
  // each picture: draw(g, t from 0 to 1 over `dur` seconds, the animal). They show the finger, and what it does
  const GAMES = {
    bath: { dur: 5, lines: ['Rub the mud with your finger until it is gone.', 'Then pop all the bubbles.'], draw(g, t, a){
      px(g, '#cfeaf5', 0, 0, W, H); for (let x = 0; x < W; x += 16) px(g, '#e4f5fb', x, 0, 1, H); who(g, a, 60, 60, 1.8, t > 0.55 ? 2 : 0);
      const rub = clamp(t / 0.5), spots = [[50, 22], [68, 30], [56, 40]]; spots.forEach(([x, y], i) => { const v = clamp((i + 1) - rub * 3); if (v > 0){ g.globalAlpha = Math.min(1, v + 0.1); disc(g, '#7a5236', x, y, 4 * (0.5 + v / 2), 3); g.globalAlpha = 1; } });
      disc(g, '#ffffff', 60, 58, 36, 5); px(g, '#eef3f8', 24, 57, 72, 13); px(g, '#ffffff', 22, 55, 76, 3);
      if (t < 0.5){ const s = spots[Math.min(2, Math.floor(rub * 3))], dx = Math.sin(t * 90) * 6; px(g, '#7a5a1c', s[0] - 8 + dx, s[1] - 5, 16, 10); px(g, '#ffe07a', s[0] - 7 + dx, s[1] - 4, 14, 5); px(g, '#6fcf97', s[0] - 7 + dx, s[1] + 1, 14, 3); point(g, s[0] + dx, s[1] + 2, true); }
      else { const pops = [[26, 0.66], [94, 0.8], [40, 0.93]]; for (const [x, at] of pops){ const y = 60 - (t - 0.5) * 80; if (t < at){ g.globalAlpha = 0.5; disc(g, '#ffffff', x, y, 7); g.globalAlpha = 1; disc(g, '#bfe7ff', x, y, 5); px(g, '#ffffff', x - 3, y - 3, 2, 2); } else if (t < at + 0.05) heart(g, x, y); } const n = pops.find(q => t < q[1] + 0.03); if (n) point(g, n[0], 60 - (t - 0.5) * 80, t > n[1] - 0.03); } } },
    dinner: { dur: 5, lines: ['The bubble shows what they like.', 'Slide your finger. They run to where it is.', 'A wrong bite is only funny.'], draw(g, t, a){
      px(g, '#cdecfb', 0, 0, W, H); px(g, '#7cc36a', 0, 56, W, 14); const like = [...Z.likesOf(a)].filter(f => f !== 'milk' && Z.FOODS.some(x => x.id === f))[0] || 'berries', no = like === 'fish' ? 'greens' : 'fish';
      px(g, '#4a3540', 49, 1, 22, 20); px(g, '#fffaf0', 50, 2, 20, 18); g.drawImage(food(like), 52, 3);
      const x = t < 0.5 ? 30 + 60 * ease(clamp((t - 0.1) / 0.3)) : 90 - 58 * ease(clamp((t - 0.55) / 0.3));
      const drop = (id, fx, t0) => { const q = (t - t0) / 0.42; if (q > 0 && q < 1) g.drawImage(food(id), fx - 8, -10 + q * 52); else if (q >= 1 && q < 1.25 && id === like) heart(g, fx, 24 - (q - 1) * 30); };
      drop(like, 90, 0.02); drop(no, 60, 0.3); drop(like, 32, 0.5); who(g, a, x, 64, 1, Math.floor(t * 40) % 2 ? 3 : 0, t > 0.5); point(g, x, 57, true); } },
    fetch: { dur: 5, lines: ['Hold your finger where the ball should go.', 'Let go to throw it.', 'If they stop to look at a butterfly, tap to call them.'], draw(g, t, a){
      grass(g); const q = clamp((t - 0.35) / 0.2), back = clamp((t - 0.6) / 0.3), x = 24 + 66 * q, bx = back > 0 ? 90 - 60 * back : 22 + 68 * q, by = back > 0 ? 40 : 52 - 24 * q - Math.sin(q * 3.14) * 22;
      for (let i = 0; i < 8; i++){ const v = i / 8 * 6.28; Mi.kit.flower(g, Math.round(90 + Math.cos(v) * 14), Math.round(30 + Math.sin(v) * 9), i % 2 ? '#ffffff' : '#ff9fb5'); }
      if (t < 0.35) for (let i = 1; i < 9; i++){ const v = i / 9; px(g, '#ffffff', 22 + 68 * v, 52 - 24 * v - Math.sin(v * 3.14) * 22, 2, 2); }
      const ax = t < 0.4 ? 36 : t < 0.6 ? 36 + 52 * clamp((t - 0.4) / 0.2) : 88 - 60 * back; who(g, a, ax, t < 0.4 ? 62 : 62 - 24 * (back > 0 ? 1 - back : clamp((t - 0.4) / 0.2)), 1, Math.floor(t * 40) % 2 ? 3 : 0, back > 0); ball(g, bx, back > 0 ? 40 + 14 * back : by); if (t < 0.42) point(g, 90, 30, t > 0.08 && t < 0.35); if (t > 0.92) heart(g, 28, 24); } },
    medicine: { dur: 6, lines: ['Look at the cards before they turn over.', 'Then turn two at a time, and find the pairs.', 'Every pair is something kind for your friend.'], draw(g, t, a){
      px(g, '#dff3ea', 0, 0, W, H); const deck = ['honey', 'berries', 'berries', 'honey'], show = i => t < 0.25 || (i === 0 && t > 0.42) || (i === 3 && t > 0.62), gone = t > 0.8;
      who(g, a, 98, 64, 1.2, gone ? 2 : 0); if (gone) heart(g, 98, 20 - (t - 0.8) * 20); else g.drawImage(A.icon('sick'), 94, 12);
      deck.forEach((id, i) => { const x = 8 + (i % 2) * 34, y = 5 + (i >> 1) * 32; if (gone && (i === 0 || i === 3)) return; const up = show(i); px(g, '#4a3540', x, y, 29, 28); px(g, up ? '#fffaf0' : '#ff8fb0', x + 1, y + 1, 27, 26); if (up) g.drawImage(food(id), x + 6, y + 6); else heart(g, x + 14, y + 14); });
      if (t > 0.28 && t < 0.55) point(g, 22, 20, t > 0.4 && t < 0.48); else if (t >= 0.55 && t < 0.8) point(g, 56, 52, t > 0.6 && t < 0.68); } },
    lullaby: { dur: 4, lines: ['Stars float down to the moon.', 'Tap when a star touches it.', 'A miss does no harm. Sound on makes it easier.'], draw(g, t, a){
      px(g, '#2a3263', 0, 0, W, H); for (let i = 0; i < 20; i++) px(g, '#ffffff', (i * 43) % W, (i * 17) % 50); const q = (t * 2) % 1, hit = q > 0.62 && q < 0.8, i = Math.floor(t * 2);
      if (hit){ g.globalAlpha = 0.35; disc(g, '#fff3c4', 60, 38, 24); g.globalAlpha = 1; } disc(g, '#c9a95c', 60, 38, 16); disc(g, '#ffe9a8', 60, 38, 15); px(g, '#8a6a3a', 53, 37, 5, 1); px(g, '#8a6a3a', 62, 37, 5, 1); px(g, '#8a6a3a', 58, 43, 4, 1);
      if (q < 0.66){ const k = q / 0.66; star(g, Math.round((i ? 100 : 18) + (60 - (i ? 100 : 18)) * k), Math.round(-4 + 40 * k)); } point(g, 66, 42, hit); who(g, a, 102, 69, 1, 2); if (t > 0.7) g.drawImage(A.icon('zzz'), 106, 26); } },
    hide: { dur: 5, lines: ['Watch for a wiggle or a little peek.', 'Tap where you think they are.', 'Warmer means closer. Colder means further away.'], draw(g, t, a){
      grass(g); const peek = t < 0.45 ? Math.max(0, Math.sin(clamp((t - 0.12) / 0.28) * 3.14)) : 0, found = t > 0.66;
      const bush = (x, y, w) => { disc(g, '#1f4a2c', x + w, y - 10, 19, 14); disc(g, '#4fae5e', x + w, y - 10, 18, 13); disc(g, '#74c97a', x + w - 4, y - 15, 9, 6); px(g, '#ff9fb5', x + w + 6, y - 14, 2, 2); px(g, '#ff9fb5', x + w - 10, y - 8, 2, 2); };
      bush(24, 60, 0); if (!found) who(g, a, 92, 62 - 20 * peek, 1, 0); bush(92, 64, peek > 0 ? Math.round(Math.sin(t * 120)) : 0); bush(60, 34, 0);
      if (found){ who(g, a, 92, 60 - Math.abs(Math.sin((t - 0.66) * 24)) * 10, 1.2, 2); heart(g, 74, 22); heart(g, 110, 18); } else if (t > 0.42) point(g, 92 - 40 * (1 - ease(clamp((t - 0.42) / 0.16))), 50, t > 0.6); } },
  };
  let G = null, el = null, raf = 0;
  Ho.init = hooks => { G = hooks; };
  Ho.active = () => !!el && !el.hidden;
  Ho.games = GAMES;
  const fallback = () => ({ genes: Z.speciesGenes('bunny', 'how'), stage: 0 });
  Ho.first = id => { const s = G && G.state(); return !!(s && s.first && GAMES[id] && !s.first.seen['how-' + id]); };
  function box(html){
    if (!el){ el = document.createElement('div'); el.id = 'how'; document.body.appendChild(el); root.addEventListener('keydown', e => { if (Ho.active() && e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); Ho.close(); } }, true); }
    el.hidden = false; el.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}</div>`; el.onclick = e => { if (e.target === el || e.target.closest('[data-shut]')) Ho.close(); }; return el.firstChild;
  }
  Ho.box = box;
  Ho.close = () => { if (!el) return; cancelAnimationFrame(raf); el.hidden = true; el.innerHTML = ''; M.sfx('close'); };
  // the page sends one thing at a time: wait for the line to be free
  Ho.tell = async function (what){ for (let i = 0; i < 40 && G.busy(); i++) await Mi.kit.wait(150); const s = G.state(); if (s.first && !s.first.seen[what]){ s.first.seen[what] = true; await G.act({ type: 'first', do: 'seen', what }, true); } };
  Ho.show = function (id, o = {}){
    const d = GAMES[id]; if (!d) return; const a = o.pet || (G && G.state().animals[0]) || fallback();
    const p = box(`<div class="head"><h2>${esc(Z.MINI.games[id].name)}</h2><button class="x" type="button" data-shut aria-label="Close">&times;</button></div><canvas class="demo" width="${W * 2}" height="${H * 2}" aria-hidden="true"></canvas>
      <ol class="howsteps">${d.lines.map((l, i) => `<li><b>${i + 1}</b><span>${esc(l)}</span></li>`).join('')}</ol><button class="btn primary" type="button" id="howGo">${o.play ? 'Play' : 'Got it'}</button>`);
    const g = p.querySelector('.demo').getContext('2d'), t0 = performance.now(); g.imageSmoothingEnabled = false; g.scale(2, 2);
    const draw = now => { if (!Ho.active() || !g.canvas.isConnected) return; const s = (now - t0) / 1000; g.globalAlpha = 1; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); d.draw(g, calm() ? [0.2, 0.47, 0.9][Math.floor(s / 2) % 3] : (s / d.dur) % 1, a); g.restore(); raf = requestAnimationFrame(draw); };
    cancelAnimationFrame(raf); draw(t0);
    p.querySelector('#howGo').onclick = async e => { e.currentTarget.disabled = true; M.unlock(); await Ho.tell('how-' + id); Ho.close(); if (o.play) o.play(); };
  };
  root.ZooHow = Ho;
})(typeof self !== 'undefined' ? self : this);
