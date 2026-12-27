// How to play: a small moving picture and two or three short lines before each minigame, the first time. Again any time:
// the "?" in a game, or How to play in the menu.
//   ZooHow.first(game)            has this player still to see it? (remembered in the saved zoo: first.seen['how-<game>'])
//   ZooHow.show(game, {pet, play})   play: called by the button; left out, the button only closes the card
//   ZooHow.active()               the card is up (a game under it waits)
(function (root){
  'use strict';
  const Ho = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, food, lawn } = Mi.kit, hand = Mi.kit.hand, W = 120, H = 70;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), esc = Mi.kit.esc, ease = q => q * q * (3 - 2 * q), clamp = v => Math.max(0, Math.min(1, v));
  const who = (g, a, x, y, s, f = 0, flip) => { g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); A.put(g, A.look(a.genes, a.stage, f, false, 32 * s * 4), -16 * s, -31 * s, 32 * s); g.restore(); };
  const point = (g, x, y, down) => g.drawImage(hand(), Math.round(x - 3), Math.round(y + (down ? 0 : 3)));
  const heart = (g, x, y) => g.drawImage(A.icon('happy'), Math.round(x - 4), Math.round(y - 4));
  const grass = g => { let a = 7; lawn(g, () => (a = (a * 16807) % 2147483647) / 2147483647, W, H); };
  const drops = (g, x, y, t) => { for (let i = 0; i < 9; i++) px(g, '#8fd3f0', x - 8 + i * 2, y + (t * 220 + i * 11) % 34, 1, 3); };
  // each picture: draw(g, t from 0 to 1 over `dur` seconds, the animal). They show the finger, and what it does
  const GAMES = {
    bath: { dur: 6, lines: ['Rub the mud away, then rinse with the shower.', 'Pop the bubbles. Close ones pop together.', 'Rub with the towel until it is fluffy.'], draw(g, t, a){
      for (let y = 0; y < H; y += 14) for (let x = 0; x < W; x += 14){ px(g, '#d2edf7', x, y, 14, 14); px(g, '#eaf8fd', x, y, 14, 0.5); px(g, '#eaf8fd', x, y, 0.5, 14); } who(g, a, 60, 60, 1.8, t > 0.3 ? 2 : 0);
      const rub = clamp(t / 0.28), spots = [[50, 22], [68, 30], [56, 40]]; spots.forEach(([x, y], i) => { const v = clamp((i + 1) - rub * 3); if (v > 0){ g.globalAlpha = Math.min(1, v + 0.1); disc(g, '#7a5236', x, y, 4 * (0.5 + v / 2), 3); disc(g, '#a87a55', x - 1, y - 1, 1.5, 1); g.globalAlpha = 1; } else if (t < 0.4) { disc(g, '#b9d3e4', x, y + 0.5, 4); disc(g, '#ffffff', x, y, 4); } });
      for (let i = 0; i < 12; i++) disc(g, '#ffffff', 28 + i * 6, 57, 4); px(g, '#9fb4c6', 21.5, 56.5, 77, 14); px(g, '#ffffff', 22, 57, 76, 3); px(g, '#eef3f8', 24, 60, 72, 10);
      if (t < 0.28){ const s = spots[Math.min(2, Math.floor(rub * 3))], dx = Math.sin(t * 90) * 6; put(g, 'sponge', s[0] + dx, s[1], 20); point(g, s[0] + dx, s[1] + 2, true); }
      else if (t < 0.44){ const x = 44 + (t - 0.28) * 200; drops(g, x, 18, t); put(g, 'shower', x, 12, 20); point(g, x + 6, 14, true); }
      else if (t < 0.8){ for (const [x, at] of [[24, 0.58], [36, 0.6], [96, 0.74]]){ const y = 58 - (t - 0.44) * 110; if (t < at){ g.globalAlpha = 0.5; disc(g, '#c4ebfa', x, y, 8); g.globalAlpha = 1; for (let i = 0; i < 44; i++) px(g, i % 9 ? '#7ebfe0' : '#ff9fc4', x + Math.cos(i / 7) * 7.5, y + Math.sin(i / 7) * 7.5, 0.5, 0.5); px(g, '#ffffff', x - 4, y - 4, 3, 1.5); } else if (t < at + 0.06) heart(g, x, y); } const n = t < 0.62 ? [24, 0.58] : [96, 0.74]; point(g, n[0], 58 - (t - 0.44) * 110, t > n[1] - 0.03); }
      else { const dx = Math.sin(t * 70) * 16; put(g, 'towel', 60 + dx, 34, 24); point(g, 60 + dx, 38, true); if (t > 0.9) heart(g, 92, 20); } } },
    dinner: { dur: 5, lines: ['The bubble shows what they like. They run to your finger.', 'Tap baskets, birds and bubbles for more.', 'A wrong bite is only funny.'], draw(g, t, a){
      px(g, '#c8eafb', 0, 0, W, H); px(g, '#e8f6f5', 0, 34, W, 24); px(g, '#7cc36a', 0, 56, W, 14); px(g, '#a0dc8c', 0, 56, W, 1); const like = [...Z.likesOf(a)].filter(f => f !== 'milk' && Z.FOODS.some(x => x.id === f))[0] || 'berries', no = like === 'fish' ? 'greens' : 'fish';
      px(g, '#4a3540', 49, 1, 22, 20); px(g, '#fffaf0', 49.5, 1.5, 21, 19); put(g, food(like), 60, 11, 15);
      const x = t < 0.5 ? 30 + 60 * ease(clamp((t - 0.1) / 0.3)) : 90 - 58 * ease(clamp((t - 0.72) / 0.18));
      const drop = (id, fx, t0, y0 = -10) => { const q = (t - t0) / 0.42; if (q > 0 && q < 1) put(g, food(id), fx, y0 + 8 + q * (42 - y0), 14); else if (q >= 1 && q < 1.25 && id === like) heart(g, fx, 24 - (q - 1) * 30); };
      drop(like, 90, 0.02); drop(no, 60, 0.3); if (t > 0.4 && t < 0.62){ put(g, 'chute', 32, 12, 22); px(g, '#6b3f1c', 25.5, 23.5, 13, 9); px(g, '#d99a55', 26, 24, 12, 8); px(g, '#f0c080', 26, 24, 12, 1.5); } drop(like, 32, 0.6, 20); who(g, a, x, 64, 1, Math.floor(t * 40) % 2 ? 3 : 0, t > 0.72); if (t > 0.48 && t < 0.66) point(g, 33, 26, t > 0.58); else point(g, x, 57, true); } },
    fetch: { dur: 5, lines: ['Hold where the toy should go, then let go.', 'Tap as it comes down for a catch in the air.', 'Tap again on the way back to hop the puddle.'], draw(g, t, a){
      grass(g); const q = clamp((t - 0.3) / 0.25), back = clamp((t - 0.6) / 0.3), x = 24 + 66 * q, by = 52 - 24 * q - Math.sin(q * 3.14) * 22;
      disc(g, '#5a9a52', 58, 52, 11, 5.5); disc(g, '#6fb8dc', 58, 51.5, 10, 4.5); disc(g, '#9bd6ee', 57, 51, 8, 3);
      for (let i = 0; i < 8; i++){ const v = i / 8 * 6.28; Mi.kit.flower(g, 90 + Math.cos(v) * 14, 30 + Math.sin(v) * 9, i % 2 ? '#ffffff' : '#ff9fb5'); }
      if (t < 0.3) for (let i = 1; i < 9; i++){ const v = i / 9; px(g, '#4a3540', 21.5 + 68 * v, 51.5 - 24 * v - Math.sin(v * 3.14) * 22, 3, 3); px(g, '#ffffff', 22 + 68 * v, 52 - 24 * v - Math.sin(v * 3.14) * 22, 2, 2); }
      const run = clamp((t - 0.34) / 0.18), up = t > 0.5 && t < 0.62 ? Math.sin((t - 0.5) / 0.12 * 3.14) * 12 : t > 0.68 && t < 0.8 ? Math.sin((t - 0.68) / 0.12 * 3.14) * 12 : 0, ax = 36 + 52 * run - 60 * back, ay = 64 - 22 * run + 20 * back;
      who(g, a, ax, ay - up, 1, up ? 2 : Math.floor(t * 40) % 2 ? 3 : 0, back > 0); if (t < 0.54) put(g, 'ball', x, by, 10); else put(g, 'ball', ax + (back > 0 ? -7 : 7), ay - 13 - up, 10);
      if (t > 0.4 && t < 0.54) for (let i = 0; i < 20; i++) px(g, '#fff07a', x + Math.cos(i / 3.18) * (6 + (0.54 - t) * 90), by + Math.sin(i / 3.18) * (6 + (0.54 - t) * 90), 1.5, 1.5);
      if (t < 0.36) point(g, 90, 30, t > 0.06 && t < 0.3); else if (t < 0.62) point(g, 100, 36, t > 0.5 && t < 0.56); else if (t < 0.84) point(g, ax + 6, ay - 8, t > 0.68 && t < 0.74); if (t > 0.92) heart(g, 28, 24); } },
    medicine: { dur: 6, lines: ['Look at the cards before they turn over.', 'Find the pairs. The bubble shows a wish.', 'Then help by hand: plasters, tea or a stroke.'], draw(g, t, a){
      for (let x = 0; x < W; x += 12){ px(g, '#dff3ea', x, 0, 12, H); px(g, '#d0ebdf', x, 0, 5, H); } const deck = ['tea', 'teddy', 'teddy', 'tea'], show = i => t < 0.22 || (i === 0 && t > 0.36) || (i === 3 && t > 0.5), gone = t > 0.64;
      who(g, a, 96, 66, 1.4, gone ? 2 : 0); if (!gone){ px(g, '#4a3540', 79.5, 3.5, 17, 16); px(g, '#fffaf0', 80, 4, 16, 15); put(g, 'tea', 88, 11, 13); } else if (t > 0.8){ put(g, 'plaster', 96, 34, 12); heart(g, 112, 20 - (t - 0.8) * 30); point(g, 97, 36, t < 0.9); } else { px(g, '#ff7aa2', 95, 31, 2, 7); px(g, '#ff7aa2', 92.5, 33.5, 7, 2); point(g, 104 - (t - 0.64) * 50, 44); }
      deck.forEach((id, i) => { const x = 8 + (i % 2) * 34, y = 5 + (i >> 1) * 32; if (gone && (i === 0 || i === 3)) return; const up = show(i); px(g, '#4a3540', x, y, 29, 28); px(g, up ? '#fffaf0' : '#ff8fb0', x + 0.5, y + 0.5, 28, 27); if (up) put(g, id, x + 14.5, y + 14, 20); else { disc(g, '#ffd0dc', x + 14.5, y + 14, 8); heart(g, x + 14, y + 14); } });
      if (t > 0.24 && t < 0.44) point(g, 22, 20, t > 0.34 && t < 0.4); else if (t >= 0.44 && t < 0.64) point(g, 56, 52, t > 0.48 && t < 0.55); } },
    lullaby: { dur: 5, lines: ['Tap when a star touches the moon.', 'Every star joins a picture in the sky.', 'Tap a shooting star for a wish. A miss is no harm.'], draw(g, t, a){
      px(g, '#252c5c', 0, 0, W, 34); px(g, '#363f75', 0, 34, W, 36); for (let i = 0; i < 24; i++) px(g, '#ffffff', (i * 43) % W, (i * 17) % 56, 0.5, 0.5); const q = (t * 2) % 1, hit = q > 0.62 && q < 0.8, i = Math.floor(t * 2);
      if (hit){ g.globalAlpha = 0.35; disc(g, '#fff3c4', 60, 44, 24); g.globalAlpha = 1; } put(g, 'moon', 60, 44, 34);
      const sky = [[14, 10], [20, 6], [26, 9], [32, 6], [38, 10], [35, 18], [26, 26], [17, 18]]; sky.forEach(([x, y], j) => { const on = j < 5 + (t > 0.36) + (t > 0.86); px(g, on ? '#ffe9a8' : '#6a76ad', x - 1.5, y, 3.5, 0.5); px(g, on ? '#ffe9a8' : '#6a76ad', x, y - 1.5, 0.5, 3.5); if (on) px(g, '#ffffff', x - 0.5, y - 0.5, 1.5, 1.5); });
      if (q < 0.66){ const k = q / 0.66; put(g, 'star', (i ? 100 : 44) + (60 - (i ? 100 : 44)) * k, -4 + 44 * k, 14); } point(g, 66, 48, hit); who(g, a, 102, 69, 1, 2); if (t > 0.7) g.drawImage(A.icon('zzz'), 106, 26); } },
    hide: { dur: 5, lines: ['Follow the paw prints, and watch for a little peek.', 'Tap where you think they are.', 'Warmer means closer. Colder means further away.'], draw(g, t, a){
      grass(g); const peek = t < 0.45 ? Math.max(0, Math.sin(clamp((t - 0.12) / 0.28) * 3.14)) : 0, found = t > 0.66;
      put(g, 'crate', 22, 63, 34, true); put(g, 'barrel', 56, 36, 32, true); for (let i = 0; i < 4; i++){ g.globalAlpha = 0.8; put(g, 'paw', 50 + i * 8, 66 - i * 3.5, 6); g.globalAlpha = 1; } if (!found) who(g, a, 92, 60 - 20 * peek, 1, 0); put(g, 'bush', 92 + (peek > 0 ? Math.sin(t * 120) : 0), 66, 44, true);
      if (found){ who(g, a, 92, 62 - Math.abs(Math.sin((t - 0.66) * 24)) * 10, 1.2, 2); heart(g, 74, 22); heart(g, 110, 18); } else if (t > 0.42) point(g, 92 - 40 * (1 - ease(clamp((t - 0.42) / 0.16))), 50, t > 0.6); } },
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
