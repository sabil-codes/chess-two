// How to play: a small moving picture and two or three short lines before each minigame, the first time. Again any time:
// the "?" in a game, or How to play in the menu.
//   ZooHow.first(game)            has this player still to see it? (remembered in the saved zoo: first.seen['how-<game>two']; two: the games were made anew for 4.23, so everybody sees the new cards once)
//   ZooHow.show(game, {pet, play})   play: called by the button; left out, the button only closes the card
//   ZooHow.active()               the card is up (a game under it waits)
(function (root){
  'use strict';
  const Ho = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, lawn } = Mi.kit, hand = Mi.kit.hand, W = 120, H = 70;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), esc = Mi.kit.esc, ease = q => q * q * (3 - 2 * q), clamp = v => Math.max(0, Math.min(1, v));
  const who = (g, a, x, y, s, f = 0, flip) => { g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); A.put(g, A.look(a.genes, a.stage, f, false, 32 * s * 4), -16 * s, -31 * s, 32 * s); g.restore(); };
  const point = (g, x, y, down) => g.drawImage(hand(), Math.round(x - 3), Math.round(y + (down ? 0 : 3)));
  const heart = (g, x, y) => g.drawImage(A.icon('happy'), Math.round(x - 4), Math.round(y - 4));
  const grass = g => { let a = 7; lawn(g, () => (a = (a * 16807) % 2147483647) / 2147483647, W, H); };
  const drops = (g, x, y, t) => { for (let i = 0; i < 9; i++) px(g, '#8fd3f0', x - 8 + i * 2, y + (t * 220 + i * 11) % 34, 1, 3); };
  // each picture: draw(g, t from 0 to 1 over `dur` seconds, the animal). They show the finger, and what it does
  const plate = Mi.kit.box, words = Mi.kit.words, ball = (g, id, x, y, r, a, b) => { disc(g, b, x, y, r); disc(g, a, x, y, r - 0.5); put(g, id, x, y, r * 1.25); px(g, '#ffffff', x - r * 0.6, y - r * 0.6, r * 0.3, 1); };
  const GAMES = {
    bath: { dur: 6, lines: ['Slide to aim, let go to drop a bubble.', 'Two of a kind that touch become the next kind.', 'Keep below the line. Swap one, or slosh the tub.'], draw(g, t, a){
      for (let y = 0; y < H; y += 14) for (let x = 0; x < W; x += 14){ px(g, '#cbe8f3', x, y, 14, 14); px(g, '#e2f4fb', x, y, 14, 0.5); px(g, '#e2f4fb', x, y, 0.5, 14); } who(g, a, 18, 66, 1, t > 0.5 && t < 0.7 || t > 0.86 ? 2 : 0); px(g, '#7d93a8', 37, 15, 72, 55); px(g, '#f0f5f9', 38, 15, 70, 54); px(g, '#93d2ee', 41, 15, 64, 52); for (let i = 0; i < 64; i += 6) px(g, '#ffffff', 41 + i, 20, 3.5, 1);
      const F = ['froggy', '#cdf3c8', '#6cb45f'], S = ['starfish', '#fff0a8', '#d9ab3a'], C = ['crab', '#ffc0b8', '#d9604f'], one = t < 0.46, x1 = 52 + 34 * ease(clamp(t / 0.25)), fall = clamp((t - 0.28) / 0.16), f2 = clamp((t - 0.62) / 0.16), two = t < 0.8; if (two) ball(g, F[0], 52, 58, 9, F[1], F[2]);
      if (one){ ball(g, S[0], 88, 60, 7, S[1], S[2]); ball(g, S[0], x1, 8 + 38 * fall * fall, 7, S[1], S[2]); point(g, x1, 12, t > 0.05 && t < 0.28); } else { const x = 86 - 17 * ease(clamp((t - 0.5) / 0.28)); if (two) ball(g, F[0], x, 58, 9, F[1], F[2]); else { const q = clamp((t - 0.8) / 0.05); ball(g, C[0], 61, 56, 9 + 2.5 * q, C[1], C[2]); heart(g, 61, 34 - (t - 0.8) * 30); heart(g, 76, 40 - (t - 0.8) * 24); } if (t < 0.56) for (let i = 0; i < 8; i++) px(g, '#ffffff', 86 + Math.cos(i * 0.785) * (t - 0.44) * 130, 58 + Math.sin(i * 0.785) * (t - 0.44) * 130, 1.5, 1.5); } } },
    dinner: { dur: 7, lines: ['Shelf food goes on the tray, the rest on the stove.', 'Lift it while the bar is gold, then tap the guest.', 'Three who leave cross and the evening is over.'], draw(g, t, a){
      for (let x = 0; x < W; x += 12){ px(g, '#ffe3c4', x, 0, 12, 40); px(g, '#ffd7b0', x, 0, 5, 40); } who(g, a, 32, 41, 1, t > 0.84 ? 2 : 0); px(g, '#6b3f1c', 0, 38, W, 7); px(g, '#d99a55', 0, 38.5, W, 6); px(g, '#f0c080', 0, 38.5, W, 1.5); px(g, '#c9e2d9', 0, 45, W, 25); if (t < 0.84){ plate(g, 50, 4, 26, 21, '#fffaf0'); put(g, 'fish', 63, 13, 15); px(g, '#eadfd0', 53, 21, 20, 2); px(g, '#5fbf7a', 53, 21, 20 * (1 - t * 0.6), 2); } else { heart(g, 54, 20); heart(g, 14, 14); }
      plate(g, 6, 48, 30, 19, '#ffe1cf'); put(g, 'fish', 21, 57, 15); const on = t > 0.16 && t < 0.6, q = clamp((t - 0.16) / 0.56), gold = q > 0.5; plate(g, 44, 47, 32, 21, on && gold ? '#fff0b8' : '#5b5566'); disc(g, '#2e2a38', 60, 56, 10, 8); disc(g, '#8d95a6', 60, 55.5, 9, 7); disc(g, '#4b4858', 60, 55.5, 8, 6); if (on) put(g, 'fish', 60, 55, 13); px(g, '#8ecae6', 47, 64, 13, 3); px(g, '#ffd23f', 60, 64, 7, 3); px(g, '#e85d75', 67, 64, 6, 3); if (on) px(g, '#ffffff', 46 + 26 * q, 62.5, 2, 6);
      plate(g, 84, 48, 30, 19, '#c9d2dc'); disc(g, '#ffffff', 99, 57.5, 9, 7); if (t >= 0.6 && t < 0.84) put(g, 'fish', 99, 57, 13); if (t < 0.24) point(g, 24, 58, t > 0.1 && t < 0.18); else if (t < 0.64) point(g, 63, 58, t > 0.55); else if (t < 0.9) point(g, 38, 28, t > 0.78); } },
    fetch: { dur: 6, lines: ['Pull back, aim along the dots, let go.', 'Tap to leap: caught in the air, it stops right there.', 'High clears hedges, low runs on. Mind wind and ponds.'], draw(g, t, a){
      grass(g); disc(g, '#4f96c4', 60, 54, 12, 7); disc(g, '#8fd0ea', 60, 54.5, 10, 5.5); for (let i = 0; i < 8; i++){ const v = i / 8 * 6.28; Mi.kit.flower(g, 96 + Math.cos(v) * 11, 36 + Math.sin(v) * 8, i % 2 ? '#ffffff' : '#ff9fb5'); } px(g, '#6b3f1c', 96, 14, 1, 22); px(g, '#ff5d8f', 97, 14, 9, 6);
      const pull = clamp(t / 0.25), f = clamp((t - 0.32) / 0.36), at = q => [22 + 80 * q, 52 - 14 * q - Math.sin(q * 3.14) * 38]; if (t < 0.32) for (let i = 1; i < 14; i++) if (i / 13 < pull * 0.75){ const [x, y] = at(i / 13); px(g, '#4a3540', x - 1.5, y - 1.5, 3, 3); px(g, '#ffffff', x - 1, y - 1, 2, 2); }
      const got = t > 0.66, run = clamp((t - 0.36) / 0.24), ax = 34 + 61 * run, ay = 64 - 20 * run, up = t > 0.62 && t < 0.74 ? Math.sin((t - 0.62) / 0.12 * 3.14) * 10 : 0; who(g, a, ax, ay - up, 1, up || t > 0.8 ? 2 : run > 0 && run < 1 ? (Math.floor(t * 40) % 2 ? 3 : 0) : 0); const [bx, by] = got ? [ax + 5, ay - 12 - up] : at(f); put(g, 'ball', bx, by, 10); if (t < 0.32) point(g, 22 - 14 * pull, 52 + 10 * pull, true); else if (t > 0.56 && t < 0.74) point(g, 104, 40, t > 0.62); if (t > 0.76){ heart(g, 82, 20); heart(g, 110, 24); } } },
    medicine: { dur: 7, lines: ['Each look answers one question, and takes time.', 'In the handbook, a dot means yes. Rule them out.', 'One left? Tap it and give the cure.'], draw(g, t, a){
      for (let x = 0; x < W; x += 12){ px(g, '#dff3ea', x, 0, 12, H); px(g, '#d0ebdf', x, 0, 5, H); } who(g, a, 22, 62, 1.3, t > 0.86 ? 2 : 0); px(g, '#3f7d99', 2, 50, 40, 20); px(g, '#8ed3f0', 2.5, 50.5, 39, 20); px(g, '#ffffff', 2.5, 50.5, 39, 4); plate(g, 47, 3, 70, 64, '#fff6e2', '#8a6a4a'); const L = ['ear', 'nose', 'thermo'], M_ = [['tea', [1, 0, 1]], ['scarf', [0, 1, 1]], ['honey', [1, 1, 0]]], f1 = t > 0.26, f2 = t > 0.54, out = i => i === 1 && f1 || i === 0 && f2; L.forEach((q, i) => { const yes = i === 0 && f1 || i === 1 && f2; plate(g, 67 + i * 16, 5, 14, 17, yes ? '#ffd0dc' : '#ffffff'); put(g, q, 74 + i * 16, 11.5, 11); if (yes) words(g, 'yes', 74 + i * 16, 19, 5.5, '#c2476f'); });
      M_.forEach(([id, s], j) => { const y = 31 + j * 13; if (j === 2 && t > 0.72) plate(g, 49, y - 6, 66, 12, t > 0.86 ? '#c9f0d0' : '#ffe89a', '#d9862f'); g.globalAlpha = out(j) ? 0.25 : 1; put(g, id, 56, y, 10); s.forEach((v, i) => { if (v) disc(g, '#ff5d8f', 74 + i * 16, y, 3); else px(g, '#9fb0bc', 71 + i * 16, y - 0.5, 6, 1.5); }); if (out(j)) px(g, '#4a3540', 50, y, 64, 1); g.globalAlpha = 1; }); if (t < 0.34) point(g, 74, 14, t > 0.18 && t < 0.27); else if (t < 0.62) point(g, 90, 14, t > 0.46 && t < 0.55); else if (t < 0.9) point(g, 58, 58, t > 0.7 && t < 0.8); if (t > 0.86){ heart(g, 10, 14); heart(g, 34, 10); } } },
    lullaby: { dur: 5, lines: ['Tap a string when its star meets the ring.', 'Hold the long ones until the tail is through.', 'Missed stars wake them. Fill the lamp and it is over.'], draw(g, t, a){
      px(g, '#222a59', 0, 0, W, 36); px(g, '#333c73', 0, 36, W, 34); for (let i = 0; i < 24; i++) px(g, '#ffffff', (i * 43) % W, (i * 17) % 56, 0.5, 0.5); const C = ['#ffb3c6', '#ffe07a', '#9fd8f5']; C.forEach((c, i) => { const x = 22 + i * 30; g.globalAlpha = 0.2; px(g, c, x - 13, 0, 26, 56); g.globalAlpha = 1; px(g, c, x - 0.5, 0, 1, 46); for (let j = 0; j < 30; j++) px(g, c, x + Math.cos(j / 30 * 6.283) * 8 - 0.5, 50 + Math.sin(j / 30 * 6.283) * 8 - 0.5, 1.5, 1.5); });
      let now = null; for (const [at, i, long] of [[0.2, 0, 0], [0.4, 1, 0], [0.6, 2, 0.2]]){ const x = 22 + i * 30, y = 50 - (at - t) * 160; if (t < at + long){ const Y = Math.min(50, y); if (long){ const y1 = y - long * 160; px(g, C[i], x - 3, Math.max(0, y1), 6, Math.max(0, Y - Math.max(0, y1))); px(g, '#ffffff', x - 0.5, Math.max(0, y1), 1, Math.max(0, Y - Math.max(0, y1))); } if (Y > -6) put(g, long ? 'long' : 'star', x, Y, 13); } if (t > at - 0.14 && t < at + long + 0.05 && !now) now = [x, t > at - 0.02]; if (t > at && t < at + 0.12) words(g, 'Perfect', x, 34 - (t - at) * 40, 6.5, '#c2476f'); }
      if (now) point(g, now[0] + 2, 52, now[1]); else if (t > 0.86) g.drawImage(A.icon('zzz'), 106, 24); who(g, a, 104, 68, 1, t > 0.5 ? 2 : 0); } },
    hide: { dur: 7, lines: ['Tap to walk. Two quick taps run, but running is heard.', 'Stay out of the light. Long grass hides you.', 'Take the berries, then get to the basket.'], draw(g, t, a){
      grass(g); const x = t < 0.3 ? 12 + 34 * ease(clamp(t / 0.25)) : t < 0.62 ? 46 : 46 + 60 * ease(clamp((t - 0.62) / 0.3)), in_ = x > 40 && x < 52, sx = 96 - 26 * ease(clamp((t - 0.1) / 0.3)) + 40 * ease(clamp((t - 0.52) / 0.2)), left = t < 0.52;
      g.globalAlpha = 0.45; for (let i = 0; i < 44; i++) px(g, '#fff3a0', left ? sx - 6 - i : sx + 6 + i, 42 - i * 0.32, 1, 4 + i * 0.64); g.globalAlpha = 1; const k = A.keeper(left ? 'left' : 'right', Math.floor(t * 30) % 2 + 1); if (k.core && root.ZooKeeper) root.ZooKeeper.put(g, k, sx - 10, 24, 20, 30); else g.drawImage(k, sx - 10, 24, 20, 30);
      for (const [X, Y, w, h] of [[0, 0, 36, 20], [62, 0, 30, 18]]){ px(g, '#2f7d46', X, Y, w, h); px(g, '#46a05c', X + 0.5, Y, w - 1, h - 5); px(g, '#74c884', X + 0.5, Y, w - 1, 1); } if (t < 0.8) put(g, 'berries', 84, 58, 11); put(g, 'basketbed', 110, 58, 17); if (!in_) who(g, a, x, 66, 1, t > 0.92 ? 2 : Math.floor(t * 40) % 2 ? 3 : 0); else { g.globalAlpha = 0.9; who(g, a, x, 66, 1, 0); g.globalAlpha = 1; } for (let i = 0; i < 16; i++){ const h = 14 + (i * 5) % 9; px(g, i % 2 ? '#3f8f4c' : '#5fae58', 34 + i * 1.6, 68 - h, 1.5, h); } if (t < 0.3) point(g, 48, 56, t > 0.06 && t < 0.16); else if (t > 0.56 && t < 0.92) point(g, 108, 56, t > 0.6 && t < 0.68); if (t > 0.92) heart(g, 110, 34); } },
  };
  let G = null, el = null, raf = 0;
  Ho.init = hooks => { G = hooks; };
  Ho.active = () => !!el && !el.hidden;
  Ho.games = GAMES;
  const fallback = () => ({ genes: Z.speciesGenes('bunny', 'how'), stage: 0 });
  Ho.first = id => { const s = G && G.state(); return !!(s && s.first && GAMES[id] && !s.first.seen['how-' + id + 'two']); };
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
    p.querySelector('#howGo').onclick = async e => { e.currentTarget.disabled = true; M.unlock(); await Ho.tell('how-' + id + 'two'); Ho.close(); if (o.play) o.play(); };
  };
  root.ZooHow = Ho;
})(typeof self !== 'undefined' ? self : this);
