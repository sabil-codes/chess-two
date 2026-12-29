// The keeper in the storybook look: the same small blonde woman in her teal jacket, long side-swept hair and blue-green eyes,
// as her painted portrait (keeper-face.js), now round and smooth in the world too. Takes over ZooKeeper.frame and draw with the
// same calls and measures (pictures of 48 x 38 units, feet at AX, AY): every direction, eight steps to a stride, breathing,
// blinking, the baby in her arms, the bottle, the watering can, and everything in the wardrobe.
(function (root){
  'use strict';
  const K = root.ZooKeeper, C = root.ZooCrisp, WA = root.ZooWorldArt, X = root.ZooThingsArt; if (!K || !WA || !root.document) return;
  const { mix, dark, light, ell, lin, stroke, solid, rr, box, heart, star, flower } = WA.kit, TAU = Math.PI * 2;
  const HAIR = '#f9dc8a', LIT = '#fff3c4', SHADE = '#e8bd68', DEEP = '#d3a052', HLINE = '#a9763a', SKIN = '#fde0c6', SKIN2 = '#f3bf9c', SLINE = '#c98a6c', LASH = '#5a3a4a';
  // what each piece of the wardrobe looks like, by the ids in an outfit's key (jacket+hat+shoes)
  const JACKET = { shell: ['#5bb3a4', '#3f8c80'], blossom: ['#f7a3bb', '#d6779a'], linen: ['#fff3d9', '#e0c48c'], flannel: ['#d2643c', '#94391f'], parka: ['#5b82ba', '#3a5b8c'], raincoat: ['#ffd44f', '#d99c1c'], vetcoat: ['#ffffff', '#b9c9d6'], stars: ['#4f4992', '#2b2759'], burnous: ['#f8f0de', '#cdbd97'], taqendurt: ['#ffd45c', '#d99a2c'], karakou: ['#6b2c60', '#3f1838'], maillot: ['#ffffff', '#b5cdbf'] };
  const LONG = { parka: 1, raincoat: 1, vetcoat: 1, burnous: 1, taqendurt: 1 }, SHOE = { trail: ['#fff4e4', '#ff9a86'], rainboots: ['#f0646a', '#ffb0b0'], snowboots: ['#c79a6e', '#fff6e6'], clogs: ['#7ccb80', '#b4e6ae'], belgha: ['#f2c14e', '#ffe59a'] }, BOOT = { rainboots: 1, snowboots: 1 };
  const LEGS = { shell: '#6675a8', linen: '#86b0d8', flannel: '#8a6a50', burnous: '#c98a5a', taqendurt: '#b8402f', karakou: '#f3e6cc', maillot: '#2f9a5c' };
  function wear(o){ const f = o && o.outfit, key = f && f.key ? f.key.split('+') : ['shell', '', 'trail']; return { jacket: key[0] || 'shell', hat: key[1] || '', shoes: key[2] || 'trail' }; }
  const PRINT = {
    blossom(g){ for (let i = 0; i < 9; i++) flower(g, -6 + (i * 5.3) % 12, -9.6 + (i * 3.1) % 8, 1.1, '#fff6f9', '#ffd166'); },
    linen(g){ stroke(g, '#ffd264', 0.9, () => { for (let y = -9.4; y < 0; y += 2.1){ g.moveTo(-8, y + 0.6); g.quadraticCurveTo(0, y - 0.5, 8, y + 0.6); } }); },
    flannel(g){ g.globalAlpha = 0.45; g.fillStyle = '#7d2f1c'; for (let x = -7; x < 8; x += 3.2) g.fillRect(x, -12, 1.2, 14); for (let y = -10; y < 0; y += 3) g.fillRect(-8, y, 16, 1.1); g.globalAlpha = 0.8; g.fillStyle = '#ffd98a'; for (let x = -5.2; x < 8; x += 3.2) g.fillRect(x, -12, 0.35, 14); g.globalAlpha = 1; },
    parka(g){ stroke(g, '#3a5b8c', 0.5, () => { for (const y of [-6.4, -3.6]){ g.moveTo(-8, y + 0.5); g.quadraticCurveTo(0, y - 0.4, 8, y + 0.5); } }); },
    vetcoat(g){ heart(g, 3.2, -5.4, 1.1, '#f0647a'); },
    burnous(g){ stroke(g, '#ddd0ae', 0.5, () => { for (const x of [-4.6, -2.4, 2.4, 4.6]){ g.moveTo(x, -10); g.lineTo(x * 1.2, 0); } }); stroke(g, '#b99a62', 0.7, () => { g.moveTo(-1.1, -9.6); g.lineTo(-1.5, 0); g.moveTo(1.1, -9.6); g.lineTo(1.5, 0); }); },
    taqendurt(g){ for (const y of [-7.4, -2.6]){ g.fillStyle = '#c9402f'; g.fillRect(-8, y, 16, 2.2); for (let x = -7, i = 0; x < 8; x += 1.9, i++) ell(g, x, y + 1.1, 0.6, 0.7, ['#ffe79a', '#2f8f6a', '#fff6e0'][i % 3]); g.fillStyle = '#3a2a30'; g.fillRect(-8, y - 0.5, 16, 0.5); } },
    karakou(g){ stroke(g, '#ffd97a', 0.55, () => { for (const s of [-1, 1]){ g.moveTo(s * 1.1, -9.4); g.lineTo(s * 1.1, 0); for (const y of [-7.6, -4.6]){ g.moveTo(s * 3.8, y); g.arc(s * 2.8, y, 1, 0, 5); } } }); },
    maillot(g){ g.fillStyle = '#3aa868'; for (const x of [-5.8, -1.2, 3.4]) g.fillRect(x, -12, 2.4, 14); },
    stars(g){ for (let i = 0; i < 9; i++) star(g, -6 + (i * 5.3) % 12, -9.4 + (i * 3.7) % 9, i % 3 ? 0.9 : 0.6, i % 2 ? '#ffe9a8' : '#cfd8ff'); },
  };
  const limb = (g, c, w, pts, line) => { const go = () => { g.moveTo(...pts[0]); pts.length > 2 ? g.quadraticCurveTo(...pts[1], ...pts[2]) : g.lineTo(...pts[1]); }; stroke(g, line, w + 1.1, go); stroke(g, c, w, go); };
  function shoe(g, x, y, d, W){ const [c, t] = SHOE[W.shoes] || SHOE.trail, l = dark(c, 0.45); solid(g, () => { g.moveTo(x - 1.7, y - 2.4); g.lineTo(x + 1.5, y - 2.4); g.quadraticCurveTo(x + 1.7 + d * 0.9, y - 1.9, x + 1.9 + Math.max(0, d) * 1.2, y - 0.5); g.quadraticCurveTo(x + 1.9 + Math.max(0, d) * 1.2, y + 0.3, x + 1, y + 0.3); g.lineTo(x - 1.6 - Math.max(0, -d) * 1.2, y + 0.3); g.quadraticCurveTo(x - 2.2, y - 0.4, x - 1.7, y - 2.4); }, c, l, 0.45, () => { g.fillStyle = t; g.fillRect(x - 3, y - 0.5, 8, 1); }); }
  function leg(g, x, foot, fy, d, W, far){ const c = far ? dark(LEGS[W.jacket] || '#5d6a99', 0.14) : LEGS[W.jacket] || '#5d6a99'; limb(g, c, 2.7, [[x, -5.4], [(x + foot) / 2 + d * 0.5, -2.8 + fy * 0.4], [foot, fy - 1.6]], dark(c, 0.45)); if (BOOT[W.shoes]){ const b = SHOE[W.shoes]; limb(g, b[W.shoes === 'snowboots' ? 1 : 0], 2.9, [[foot - (foot - x) * 0.25, fy - 2.8], [foot, fy - 1.4]], dark(b[0], 0.45)); } shoe(g, foot, fy - 0.3, d, W); }
  function arm(g, sx, sy, hx, hy, W, far){ const [c, d] = JACKET[W.jacket] || JACKET.shell, col = far ? mix(c, d, 0.5) : c, ex = (sx + hx) / 2 + (hx - sx) * 0.1 + (Math.abs(hx - sx) < 2 ? Math.sign(sx) * 1 : 0), ey = (sy + hy) / 2 + 0.7; ell(g, hx, hy, 1.65, 1.65, SLINE); ell(g, hx, hy, 1.25, 1.25, far ? SKIN2 : SKIN); const l = Math.hypot(hx - sx, hy - sy) || 1, q = 1 - 1.2 / l; limb(g, col, 2.6, [[sx, sy], [ex, ey], [sx + (hx - sx) * q, sy + (hy - sy) * q]], dark(d, 0.35)); }
  function torso(g, W, dir){
    const [c, d] = JACKET[W.jacket] || JACKET.shell, long = LONG[W.jacket] ? 1.5 : 0, w = dir === 'side' ? 4.2 : 5, line = dark(d, 0.35);
    solid(g, () => { g.moveTo(-w + 1.2, -10.6); g.lineTo(w - 1.2, -10.6); g.quadraticCurveTo(w + 0.2, -9.6, w + 0.5 + long * 0.4, -3.6 + long); g.quadraticCurveTo(0, -2.4 + long, -w - 0.5 - long * 0.4, -3.6 + long); g.quadraticCurveTo(-w - 0.2, -9.6, -w + 1.2, -10.6); }, lin(g, -w, 0, w, 0, light(c, 0.16), c, mix(c, d, 0.55)), line, 0.55, () => { if (PRINT[W.jacket]) PRINT[W.jacket](g); g.fillStyle = 'rgba(60,40,80,0.10)'; g.fillRect(-9, -4.6 + long, 18, 2); });
    if (dir !== 'up') stroke(g, W.jacket === 'parka' ? '#ffffff' : d, 0.55, () => { const x = dir === 'side' ? 2.6 : 0; g.moveTo(x, -8.6); g.lineTo(x, -3.1 + long); });
    if (W.jacket === 'raincoat' && dir === 'down') for (const y of [-7, -4.6]) ell(g, 1.1, y, 0.45, 0.45, '#fffbe8');
    const fur = W.jacket === 'parka'; if (dir === 'up') solid(g, () => { g.moveTo(-4, -10.8); g.lineTo(4, -10.8); g.quadraticCurveTo(3.6, -6.6, 0, -6.4); g.quadraticCurveTo(-3.6, -6.6, -4, -10.8); }, fur ? '#fff6e6' : mix(c, d, 0.35), line, 0.4); else for (const s of [-1, 1]) solid(g, () => { const o = dir === 'side' ? 1.4 : 0; g.moveTo(o, -8.2); g.quadraticCurveTo(o + s * 1.4, -8, o + s * 3.6, -9.6); g.quadraticCurveTo(o + s * 3.8, -11.4, o + s * 2, -11); g.quadraticCurveTo(o + s * 1.2, -9.4, o, -8.8); }, fur ? '#fff6e6' : light(c, 0.12), line, 0.35);
  }
  const EYES = ['#1f6470', '#2fa99f', '#7fe3d0', '#1b2c3b', '#ffffff', '#f7a3a0', '#ffe0c4'];
  function eye(g, x, y, s, shut, dir){
    if (shut) return stroke(g, LASH, 0.75, () => { g.moveTo(x - 1.6 * s, y + 0.2); g.quadraticCurveTo(x, y + 1.5, x + 1.6 * s, y + 0.2); });
    ell(g, x, y, 1.75 * s, 2.3, '#ffffff'); g.save(); g.beginPath(); g.ellipse(x, y, 1.75 * s, 2.3, 0, 0, TAU); g.clip(); g.fillStyle = lin(g, 0, y - 2.2, 0, y + 2.2, '#1f6470', '#2fa99f', '#93f3de'); g.beginPath(); g.ellipse(x + dir * 0.2, y + 0.1, 1.65 * s, 2.2, 0, 0, TAU); g.fill(); ell(g, x + dir * 0.2, y + 0.1, 0.85 * s, 1.15, '#1b2c3b'); g.restore();
    ell(g, x - 0.55 * s, y - 0.8, 0.66 * s, 0.74, '#ffffff'); ell(g, x + 0.6 * s, y + 0.9, 0.32 * s, 0.36, '#ffffff'); const o = Math.sign(x - dir * 2.2) || 1; stroke(g, LASH, 0.62, () => { g.moveTo(x - 1.75 * s, y - 1.1); g.quadraticCurveTo(x, y - 3.1, x + 1.75 * s, y - 1.1); }); stroke(g, LASH, 0.45, () => { g.moveTo(x + o * 1.7 * s, y - 1.4); g.lineTo(x + o * 2.4 * s, y - 1.9); });
  }
  const face = (g, x, shut) => {
    const side = x !== 0; solid(g, () => g.ellipse(x * 0.55, -15.6, 7.7, 6.9, 0, 0, TAU), SKIN, SLINE, 0.4, () => { ell(g, x * 0.55, -8.8, 5, 1, 'rgba(238,170,135,0.3)'); });
    const e = side ? [[x - 2.6, 0.95], [x + 2.9, 0.78]] : [[-3.55, 1], [3.55, 1]]; for (const [ex, s] of e){ const b = ex + (side ? (ex < x ? -1.6 : 1.1) : Math.sign(ex) * 1.7); g.globalAlpha = 0.55; ell(g, b, -12.7, 1.5 * s, 0.95, '#ff9a9f'); g.globalAlpha = 1; eye(g, ex, -15.2, s, shut, side ? 1 : 0); }
    stroke(g, '#c99a55', 0.5, () => { for (const [ex, s] of e){ g.moveTo(ex - 1.3 * s, -18.4); g.quadraticCurveTo(ex, -18.9, ex + 1.3 * s, -18.4); } });
    const m = side ? x + 0.7 : 0; ell(g, m, -13.3, 0.35, 0.22, '#eba27f'); if (shut) stroke(g, '#c9565f', 0.55, () => { g.moveTo(m - 1.2, -11.8); g.quadraticCurveTo(m, -10.7, m + 1.2, -11.8); }); else solid(g, () => { g.moveTo(m - 1.2, -12.1); g.quadraticCurveTo(m, -11.7, m + 1.2, -12.1); g.quadraticCurveTo(m + 0.9, -10.3, m, -10.3); g.quadraticCurveTo(m - 0.9, -10.3, m - 1.2, -12.1); }, '#c9565f', null, 0, () => ell(g, m, -10.5, 0.8, 0.5, '#ff9aa2'));
  };
  const hairFill = g => lin(g, 0, -28, 0, -6, LIT, HAIR, HAIR, SHADE);
  // the hair behind her: long, with a wave at the ends that swings with sw
  const mane = (g, dir, sw) => solid(g, () => {
    if (dir === 'side'){ g.moveTo(-1, -27); g.bezierCurveTo(-11.5, -27, -12, -17, -10.4, -12); g.bezierCurveTo(-10, -9, -12.6 + sw, -7.4, -10.6 + sw, -4.6); g.quadraticCurveTo(-8 + sw, -5.6, -6.6 + sw, -4); g.quadraticCurveTo(-4.4 + sw, -5.8, -2.6 + sw * 0.6, -5); g.quadraticCurveTo(-1, -9, 1.4, -13); g.lineTo(3, -26); }
    else { g.moveTo(0, -27.6); g.bezierCurveTo(-11.6, -27.6, -11.4, -17, -10, -12.4); g.bezierCurveTo(-9.6, -9.4, -11.8 + sw, -7.8, -9.8 + sw, -5); g.quadraticCurveTo(-7.4 + sw, -5.8, -6 + sw, -4.4); g.lineTo(6 + sw, -4.4); g.quadraticCurveTo(7.4 + sw, -5.8, 9.8 + sw, -5); g.bezierCurveTo(11.8 + sw, -7.8, 9.6, -9.4, 10, -12.4); g.bezierCurveTo(11.4, -17, 11.6, -27.6, 0, -27.6); }
  }, dir === 'up' ? hairFill(g) : SHADE, HLINE, 0.6, () => { if (dir !== 'up') ell(g, 0, -8, 6.4, 6, DEEP); });
  function front(g, dir, sw){ // crown, fringe and the two locks before the shoulders
    const s = dir === 'side' ? 1.6 : 0;
    for (const k of dir === 'side' ? [-1] : [-1, 1]) solid(g, () => { const x = k * 8.2 + s * 0.2; g.moveTo(x - k * 0.6, -21); g.bezierCurveTo(x + k * 2.2, -18, x + k * 1.6, -13, x + k * 1.2, -11); g.bezierCurveTo(x + k * 0.8, -8.6, x + k * 2.2 + sw, -7.6, x + k * 0.9 + sw, -5); g.quadraticCurveTo(x - k * 1.2 + sw, -5, x - k * 1.7 + sw, -6.6); g.bezierCurveTo(x - k * 1.5, -9.6, x - k * 0.4, -11.6, x - k * 0.9, -14); g.quadraticCurveTo(x - k * 1.4, -18, x - k * 0.6, -21); }, lin(g, 0, -20, 0, -5, HAIR, HAIR, SHADE), HLINE, 0.5, () => stroke(g, LIT, 0.7, () => { const x = k * 8.6; g.moveTo(x + k * 0.6, -18); g.quadraticCurveTo(x + k * 1.2, -13, x + k * 0.2, -10); }));
    solid(g, () => {
      if (dir === 'side'){ g.moveTo(-9.6, -13); g.bezierCurveTo(-13, -24, -6.6, -28.2, 0.4, -28.2); g.bezierCurveTo(8, -28.2, 12, -23, 10.4, -15.4); g.quadraticCurveTo(9.6, -19.6, 7, -21.6); g.quadraticCurveTo(4, -18.6, -0.6, -17.6); g.quadraticCurveTo(0.8, -18.8, 1.4, -20); g.quadraticCurveTo(-2, -17.4, -4, -14.6); g.quadraticCurveTo(-5.6, -11.6, -5.2, -8.4); g.quadraticCurveTo(-8.4, -9.4, -9.6, -13); }
      else { g.moveTo(-9.9, -14.6); g.bezierCurveTo(-11.8, -24.4, -7.4, -28.2, 0, -28.2); g.bezierCurveTo(7.4, -28.2, 11.8, -24.4, 9.9, -14.6); g.bezierCurveTo(9.6, -18, 7.8, -21, 4.4, -23.2); g.quadraticCurveTo(2.4, -19.4, -2.2, -17.9); g.quadraticCurveTo(-0.6, -19.2, -0.4, -20.4); g.quadraticCurveTo(-3.2, -17.9, -7, -16.7); g.quadraticCurveTo(-5.8, -17.8, -5.5, -18.8); g.quadraticCurveTo(-8.6, -17.4, -9.9, -14.6); }
    }, lin(g, -6, -28, 6, -15, LIT, HAIR, HAIR), HLINE, 0.6, () => { stroke(g, SHADE, 0.5, () => { if (dir === 'side'){ g.moveTo(6.6, -22); g.quadraticCurveTo(5.8, -25, 3.4, -27); g.moveTo(3.6, -23); g.quadraticCurveTo(-1, -20.8, -4.6, -16); g.moveTo(-8, -20); g.quadraticCurveTo(-8.6, -14, -7, -10); } else { g.moveTo(4.4, -23.2); g.quadraticCurveTo(4.2, -25.6, 3, -27.2); g.moveTo(2.8, -23.6); g.bezierCurveTo(0.6, -21, -2, -20, -4.6, -19.2); g.moveTo(6, -23); g.quadraticCurveTo(8.2, -21, 9, -17.4); } }); g.globalAlpha = 0.8; stroke(g, '#fffbe6', 1.2, () => { g.moveTo(-7.4, -22.4); g.quadraticCurveTo(-5.8, -25.4, -2.6, -26.4); }); stroke(g, '#fffbe6', 0.9, () => { g.moveTo(-0.6, -26.8); g.lineTo(-0.2, -26.85); }); g.globalAlpha = 1; });
  }
  const back = g => { stroke(g, DEEP, 0.55, () => { for (const [x, y, q] of [[-3.8, -9.5, -4.4], [0.4, -10.5, 0], [4.4, -9.5, 5]]){ g.moveTo(x, y); g.quadraticCurveTo(q, -7, x * 1.1, -5.2); } }); stroke(g, SHADE, 0.6, () => { for (const [x, y, q] of [[-5.4, -20, -6], [-1.8, -22, -2.4], [2.2, -21, 2.6], [5.8, -19, 6.4]]){ g.moveTo(x, y); g.quadraticCurveTo(q, -13, x * 1.06, -6); } }); g.globalAlpha = 0.8; stroke(g, '#fffbe6', 1.3, () => { g.moveTo(-7.2, -21.4); g.quadraticCurveTo(-3.6, -25, 1.6, -24.6); }); g.globalAlpha = 1; };
  const hat = (g, W, dir, sw) => { if (!W.hat || !X || !X.paintHat) return; g.save(); g.translate(dir === 'side' ? 0.4 : 0, -14.4); g.scale(W.hat === 'muffs' || W.hat === 'daisies' ? 0.096 : 0.102, W.hat === 'chef' ? 0.088 : 0.0935); if (dir === 'up' && W.hat === 'daisies') g.translate(0, 18); X.paintHat(g, W.hat); g.restore(); };
  const CAN = g => { stroke(g, '#4a7f9f', 2.1, () => { g.moveTo(3, -1.4); g.lineTo(8, -5); }); stroke(g, '#8fcfe8', 1.1, () => { g.moveTo(3, -1.4); g.lineTo(8, -5); }); solid(g, () => g.ellipse(8.6, -5.4, 1, 2, -0.75, 0, TAU), '#b9e6f5', '#4a7f9f', 0.4); stroke(g, '#4a7f9f', 1.9, () => { g.arc(-3.2, -1.4, 2.6, 1.4, 4.9); }); stroke(g, '#b9e6f5', 0.9, () => { g.arc(-3.2, -1.4, 2.6, 1.4, 4.9); }); solid(g, rr(-3.4, -4, 7, 6.2, 1.4), lin(g, -3, 0, 4, 0, '#c4ecf8', '#8fcfe8', '#6fb4d3'), '#4a7f9f', 0.5, () => heart(g, 0, -1, 1.2, '#ffffff')); };
  const BOTTLE = g => { solid(g, rr(-1.7, -2, 3.4, 5.2, 1.3), '#fffdf6', '#a893a6', 0.4, () => { g.fillStyle = '#ffe6ee'; g.fillRect(-2, 1.6, 4, 2); }); solid(g, rr(-1.4, -3.2, 2.8, 1.4, 0.5), '#ff9fb8', '#b5607c', 0.35); ell(g, 0, -4, 0.8, 1, '#ffd3a8'); };

  // key: 'stand', 'breath', a step 0 to 3, or 'w0' to 'w7' for the eight in between
  function paint(g, dir, key, o){
    const W = wear(o), left = dir === 'left', side = left || dir === 'right', d = side ? 'side' : dir === 'up' ? 'up' : 'down', walk = typeof key === 'number' ? (key & 3) * 2 : key[0] === 'w' ? +key[1] : -1;
    const a = walk < 0 ? 0 : walk / 8 * TAU, swing = walk < 0 ? 0 : Math.cos(a), lift = walk < 0 ? 0 : Math.abs(Math.sin(a)), sw = walk < 0 ? (o.tips || 0) * 0.3 : -swing * 0.8, up = -1 - (walk < 0 ? 0 : lift * 0.9);
    const pose = o.pose || null, under = o.part !== 'over', over = o.part !== 'under', hug = pose === 'baby' || pose === 'nurse';
    g.save(); g.translate(K.AX, K.AY); if (left) g.scale(-1, 1);
    const fA = Math.max(0, Math.sin(a)) * 1.6, fB = Math.max(0, -Math.sin(a)) * 1.6; // which foot is off the ground
    if (under){
      if (side){ leg(g, 0.6, 0.4 - swing * 3, -fB, 1, W, 1); if (!pose){ g.save(); g.translate(0, up); arm(g, 1.6, -9, 2 + swing * 3.4, -4.6 - Math.abs(swing) * 0.6, W, 1); g.restore(); } leg(g, -0.4, 0.2 + swing * 3, -fA, 1, W); }
      else { leg(g, -2.1, -2.4, -fA, -0.4, W); leg(g, 2.1, 2.4, -fB, 0.4, W); }
      g.translate(0, up);
      if (d !== 'up') mane(g, d, sw);
      if (side) torso(g, W, 'side'); else { if (d === 'up' && pose === 'can') { g.save(); g.translate(11, -5); CAN(g); g.restore(); } torso(g, W, d); if (!hug){ arm(g, -4.6, -9, -5.9 - (walk < 0 ? 0 : 0.2), -4.4 - swing * 1, W); if (pose !== 'can' && pose !== 'bottle') arm(g, 4.6, -9, 5.9, -4.4 + swing * 1, W); } else if (d === 'up'){ arm(g, -4.6, -9, -4.4, -6, W); arm(g, 4.6, -9, 4.4, -6, W); } }
      if (d === 'up'){ mane(g, 'up', sw); back(g); } else { face(g, side ? 2.4 : 0, o.blink); front(g, d, sw); }
      hat(g, W, d, sw);
    } else g.translate(0, up);
    if (over){
      if (side && !pose) arm(g, -0.8, -9, -0.6 - swing * 3.8, -4.2 - Math.abs(swing) * 0.6, W);
      if (hug && d === 'down'){ arm(g, -4.7, -9, -2.6, -3.4, W); if (pose === 'nurse'){ g.save(); g.translate(5, -8.4); g.rotate(-0.9); BOTTLE(g); g.restore(); arm(g, 4.7, -9, 6.2, -7.4, W); } else arm(g, 4.7, -9, 6.6, -3.6, W); }
      if (hug && side){ if (pose === 'nurse'){ g.save(); g.translate(6.6, -9.6); g.rotate(1.5); BOTTLE(g); g.restore(); arm(g, 0, -9, 5, -8.6, W); } else arm(g, -0.4, -9, 7, -4.4, W); }
      if (pose === 'can' && d !== 'up'){ g.save(); g.translate(side ? 10 : 11.6, -6); if (o.pour) g.rotate(0.32); CAN(g); g.restore(); arm(g, side ? 0 : 4.6, -9, side ? 6.6 : 8.2, -6.4, W); }
      if (pose === 'bottle' && d !== 'up'){ g.save(); g.translate(side ? 8 : 7.6, -9.4); BOTTLE(g); g.restore(); arm(g, side ? 0 : 4.6, -9, side ? 7.4 : 7, -7.6, W); }
    }
    g.restore();
  }
  const kept = new Map(); let rev = -1;
  K.frame = function (dir, key, o){
    o = o || {}; if (rev !== C.rev){ rev = C.rev; kept.clear(); } const W = wear(o), id = [dir, key, o.pose || '', o.blink ? 1 : 0, o.tips || 0, o.pour ? 1 : 0, o.part || '', W.jacket, W.hat, W.shoes].join('|');
    let c = kept.get(id); if (!c){ c = C.make(K.W, K.H, g => paint(g, dir, key, o), 2, { colours: 24, apart: 20, keep: EYES }); if (kept.size > 260) kept.clear(); kept.set(id, c); } return c;
  };
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  K.draw = function (g, x, y, o){
    const dir = o.dir || 'down', t = o.t || 0, m = K.moment(o), art = o.art || root.ZooArt, baby = o.genes && art && art.animal, W0 = { outfit: o.outfit !== undefined ? o.outfit : K.wearing };
    let pose = o.pose || null; if (pose === 'bottle' && baby) pose = 'nurse'; else if (pose === 'baby' && !baby) pose = null;
    const key = o.moving ? 'w' + (Math.floor((o.step || 0) * 2.7) & 7) : 'stand', pour = pose === 'can' && !o.moving && t % 3 > 0.7, f = part => K.frame(dir, key, Object.assign({ pose, blink: m.blink, tips: o.moving ? 0 : m.tips, pour, part }, W0));
    // breathing: everything above her belt sinks by one pixel and comes up again
    const sink = !o.moving && !calm() && Math.sin(t * 2.4) > 0.3 ? 0.5 : 0, belt = K.AY - 6; g.save(); g.translate(x, y);
    const lay = (c, ...a) => g.g ? g.drawImage(c, ...a) : C.put(g, c, a), put = c => { if (!g.g) g.imageSmoothingEnabled = false; if (!sink) return lay(c, -K.AX, -K.AY); lay(c, 0, belt, K.W, K.H - belt, -K.AX, belt - K.AY, K.W, K.H - belt); lay(c, 0, 0, K.W, belt, -K.AX, sink - K.AY, K.W, belt); };
    if (pose !== 'baby' && pose !== 'nurse') put(f(''));
    else {
      const side = dir === 'left' || dir === 'right', sgn = dir === 'left' ? -1 : 1, s = 15.5, HD = root.ZooHD; let img = null; if (HD && HD.canvas) try { img = HD.canvas(o.genes, 0, 48, { mood: 'happy', pose: 'front', frame: 0 }); } catch (e) { img = null; } if (!img) img = art.animal(o.genes, 0, t % 4 < 0.2 ? 2 : 0, false);
      const held = () => { g.save(); g.translate(side ? sgn * 7.4 : dir === 'up' ? -4 : 2.2, dir === 'up' ? -3 : 0.4); if (sgn < 0) g.scale(-1, 1); g.drawImage(img, -s / 2, -s, s, s); g.restore(); };
      if (dir === 'up') held(); put(f('under')); if (dir !== 'up'){ held(); put(f('over')); }
    }
    g.restore();
    if (pour){ const sgn = dir === 'left' ? -1 : 1, side = dir === 'left' || dir === 'right', rx = x + sgn * (side ? 19.4 : 21), ry = y - 8.4; g.fillStyle = '#8fdcf4'; g.beginPath(); for (let i = 0; i < 9; i++){ const k = (t * 1.6 + i * 0.37) % 1, X0 = rx + sgn * (k * 3 + (i % 3) * 0.9), Y = ry + k * k * 9; g.moveTo(X0 + 0.6, Y); g.ellipse(X0, Y, 0.55, 0.85, 0, 0, TAU); } g.fill(); }
  };
  K.put = function (g, img, x, y, w, h){ const k = img.core; if (!k) return g.drawImage(img, x, y, w, h); const sx = w / k.w, sy = h / k.h; g.save(); g.imageSmoothingEnabled = false; g.drawImage(img, x - k.x * sx, y - k.y * sy, (img.lw || img.width) * sx, (img.lh || img.height) * sy); g.restore(); };
})(typeof self !== 'undefined' ? self : this);
