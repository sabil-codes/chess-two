// The big picture of an animal, alive: it breathes, blinks, wags, looks at your finger, and does something silly when tapped.
//   ZooHD.portrait(genes, stage, size, {mood, wilt, mud, on})   a canvas element, `size` CSS px across. on(): it was tapped
//     .show(genes, stage, {mood, wilt, mud})  the same element, another look      .react('love' | 'yum' | 'play' | 'splash' | 'better' | 'tap')
// It is kept as three pictures (what is behind, the body, the head) and only those are moved, dot by dot, so a frame costs next to
// nothing. It stops by itself when it is taken off the page. With less movement chosen it holds still and only its face changes.
(function (root){
  'use strict';
  const D = root.ZooHD, H = root.ZooHDParts, PI = Math.PI; if (!D) return;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), dpr = () => Math.min(3, Math.max(1, root.devicePixelRatio || 1));
  const FACE = { love: 'love', yum: 'joyful', play: 'excited', splash: 'giggle', better: 'relieved', tap: 'giggle', meh: 'disgusted' }, HARD = /^(sick|fever|pain|queasy|low|crying|numb|dizzy|tired|panic|scared|cold|angry)$/; // these are not tickled away: it only looks up for a moment
  const BITS = { love: 'heart', yum: 'crumb', play: 'star', splash: 'bubble', better: 'star', tap: 'heart' };
  // small things that fly up, dot by dot: # its colour, + its light
  const ART = { heart: ['.##.##.', '#+#####', '#######', '.#####.', '..###..', '...#...'], star: ['...#...', '...#...', '.#####.', '..+##..', '.##.##.', '.#...#.'], crumb: ['##', '#+'], bubble: ['.###.', '#+..#', '#...#', '#...#', '.###.'] };
  const INK = { heart: ['#f0608c', '#ffd3e0'], star: ['#f6c445', '#fff3c0'], crumb: ['#c98d55', '#ecc592'], bubble: ['#7cc3e6', '#ffffff'] };
  function bit(g, k, x, y){ const a = ART[k], w = a[0].length; x = Math.round(x - w / 2); y = Math.round(y - a.length / 2); a.forEach((r, j) => { for (let i = 0; i < w; i++) if (r[i] !== '.'){ g.fillStyle = INK[k][r[i] === '+' ? 1 : 0]; g.fillRect(x + i, y + j, 1, 1); } }); }
  D.portrait = function (genes, stage, size, o = {}){
    const c = document.createElement('canvas'), born = Math.random() * 9; c.className = 'hdlive'; c.style.width = c.style.height = size + 'px'; c.style.touchAction = 'manipulation';
    c.style.imageRendering = 'pixelated'; c.setAttribute('role', 'img');
    const me = { genes, stage, mood: o.mood || 'happy', wilt: !!o.wilt, mud: !!o.mud }; let re = null, bits = [], raf = 0, last = 0, look = 0, lookTo = 0, next = 2 + Math.random() * 2, turn = 0, sig = '';
    const dots = () => D.gridOf(Math.min(1100, Math.round(size * dpr())), size), small = document.createElement('canvas'), q = small.getContext('2d'); // the picture itself, one dot to a dot
    // In frames, as on a handheld: everything moves by whole dots, twelve times a second, and nothing is turned or stretched
    function paint(now){
      const t = Math.floor((now / 1000 + born) * 12) / 12, still = calm(), [N, K] = dots(), n = Math.round(N * 0.9 / 2) * 2; if (c.height !== N * K){ /* not the width: a new canvas is 300 wide already */ c.width = c.height = N * K; c.style.width = c.style.height = N * K / dpr() + 'px'; } if (small.width !== N) small.width = small.height = N;
      const u = N / 100, age = re ? Math.max(0, now / 1000 + born - re.t) : 9; if (re && age > 1.7) re = null;
      const asleep = me.mood === 'asleep', mood = me.wilt ? 'sick' : re ? re.k === 'tap' && HARD.test(me.mood) ? age < 0.9 ? 'touched' : me.mood : FACE[re.k] || 'giggle' : me.mood, FX = H.MOODS[mood] || {};
      if (t > next + 0.14) next = t + (Math.random() < 0.18 ? 0.17 : 2 + Math.random() * 3.4);
      const blink = !still && !asleep && t > next && t < next + 0.17, base = { grid: n, mood, wilt: me.wilt, mud: me.mud, plain: true };
      const munch = re && re.k === 'yum' && Math.floor(age * 7) % 2; if (munch) base.mood = 'happy';
      const L = l => D.canvas(me.genes, me.stage, 0, Object.assign({}, base, { layer: l, blink: l === 'head' && blink }));
      const back = L('back'), body = L('body'), head = L('head'), R = head.rig, live = !still && !me.wilt, slow = me.wilt || asleep ? 0.55 : 1, one = R.plan === 'whale', D1 = v => Math.round(v * u);
      const br = still ? 0 : Math.sin(t * 2.1 * slow) > 0.1 ? 1 : 0; look += (lookTo - look) * 0.25; let hop = 0, sx = 0, hx = live ? Math.round(Math.sin(t * 0.8) * 0.8) : 0, dip = 0; hx += D1(look * 1.6);
      if (re && !still){ const e = age;
        if (re.v === 0){ if (e < 0.12) dip = 1; else if (e < 1.02){ const w = (e - 0.12) / 0.45; hop = D1(Math.sin((w % 1) * PI) * (w < 1 ? 11 : 6)); } }
        else if (re.v === 1) sx = e < 1 ? D1(Math.sin(e * 15) * 2.4 * (1 - e)) : 0; else hx += e < 1.1 ? D1(2.4 * re.s) : 0; }
      const wag = !live || asleep || R.plan === 'bird' || me.genes.extra === 'batwings' ? 0 : Math.round(Math.sin(t * (re ? 13 : 3.2)) * (re ? 1.6 : 1)), x0 = (N - n) / 2 + sx, y0 = Math.round(N * 0.92 - n * 0.93) - hop;
      q.clearRect(0, 0, N, N); q.fillStyle = 'rgba(70,40,70,0.2)'; { const w = Math.round(Math.max(12, R.b.rx * R.k * 1.12) * 0.9 * u * (1 - hop / u * 0.018)), y = Math.round(N * 0.92), cx = Math.round((50 + (R.b.x - 50) * R.k + R.dx - 50) * 0.9 * u + N / 2), h = Math.max(1, D1(1.6)); for (let j = -h; j <= h; j++){ const k = Math.round(w * Math.sqrt(1 - Math.pow(j / (h + 1), 2))); q.fillRect(cx - k, y + j, k * 2, 1); } }
      if (!still && !re){ if (/^(cold|scared|panic|anxious|fever)$/.test(mood)) hx += Math.floor(t * 12) % 2; else if (mood === 'dizzy') hx += Math.round(Math.sin(t * 2.4) * 2); else if (mood === 'angry' && t % 2.6 < 0.5) hx += Math.floor(t * 12) % 2 * 2 - 1; else if (mood === 'crying') dip = Math.floor(t * 6) % 2; }
      if (one){ q.drawImage(back, x0 - wag, y0); q.drawImage(body, x0, y0); q.drawImage(head, x0 + Math.round(hx / 2), y0 + (munch ? 1 : 0)); }
      else { q.drawImage(back, x0, y0 + wag); q.drawImage(body, x0, y0 + dip); q.drawImage(head, x0 + hx, y0 + br + dip * 2 - (munch ? 1 : 0)); }
      if (FX.mark && !(re && age < 1.2) && H.markPicture){ const s = H.markPicture(FX.mark), z = N >= 104 ? 2 : 1, tall = { long: 0.5, spear: 0.6, big: 0.2, huge: 0.5 }[me.genes.ears] || 0, hd = R.h, X = (50 + (hd.x + hd.rx * (1.02 + (me.genes.ears === 'big' ? 0.5 : 0)) - 50) * R.k + R.dx) / 100 * n + (N - n) / 2, Y = (93 + (hd.y - hd.ry * (1 - tall) - 93) * R.k) / 100 * n + y0; q.imageSmoothingEnabled = false; q.drawImage(s, Math.round(H.cl(X, 0, N - s.width * z)), Math.round(H.cl(Y - s.height * z * 0.7, 0, N)) + (still ? 0 : Math.round(Math.sin(t * 3))), s.width * z, s.height * z); } // the mark of the feeling, bobbing
      for (const b of bits){ const e = now / 1000 + born - b.t; if (e < 0 || e > b.l || e / b.l > 0.8 && Math.floor(e * 14) % 2) continue; bit(q, b.k, (b.x + b.vx * e + Math.sin(e * 3 + b.x) * 1.4) * u, (b.y + b.vy * e + (b.g || 0) * e * e) * u); } // they flicker out
      bits = bits.filter(b => now / 1000 + born - b.t < b.l);
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, N * K, N * K); g.drawImage(small, 0, 0, N * K, N * K);
    }
    // with less movement, only when something is different
    function frame(now){
      raf = 0; if (!c.isConnected){ sig = ''; return; }
      raf = root.requestAnimationFrame(frame); if (now - last < 40) return; last = now;
      if (calm() && !re && !bits.length){ const s = [dots().join(), me.mood, me.wilt, me.mud, me.stage, JSON.stringify(me.genes.wear || 0)].join(); if (s === sig) return; sig = s; } else sig = '';
      paint(now);
    }
    const wake = () => { if (!raf) raf = root.requestAnimationFrame(frame); };
    c.react = function (k = 'tap'){
      const t = performance.now() / 1000 + born, kind = BITS[k]; if (me.wilt && k === 'tap') k = 'meh'; re = { k, t, v: k === 'tap' ? turn++ % 3 : k === 'yum' ? 3 : k === 'love' ? 2 : 0, s: Math.random() < 0.5 ? -1 : 1 };
      if (kind && !me.wilt){ const n = k === 'tap' ? 4 : 8; for (let i = 0; i < n; i++) bits.push(kind === 'crumb' ? { k: kind, t: t + i * 0.12, l: 0.8, x: 50 + (Math.random() - 0.5) * 16, y: 56, vx: (Math.random() - 0.5) * 26, vy: -14, g: 62, r: 3 } : { k: kind, t: t + i * 0.09, l: 1.25, x: 18 + Math.random() * 64, y: 46 + Math.random() * 16, vx: (Math.random() - 0.5) * 7, vy: -22 - Math.random() * 12, r: 2.4 + Math.random() * 1.8 }); }
      wake();
    };
    c.show = function (genes, stage, o = {}){ Object.assign(me, { genes, stage, mood: o.mood || 'happy', wilt: !!o.wilt, mud: !!o.mud }); wake(); return c; };
    c.size = s => { size = s; sig = ''; wake(); };
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); lookTo = H.cl((e.clientX - r.left) / r.width * 2 - 1, -1, 1); }); c.addEventListener('pointerleave', () => { lookTo = 0; });
    c.addEventListener('click', () => { c.react('tap'); if (o.on) o.on(); });
    paint(performance.now()); wake(); setTimeout(wake, 60); // again, for a page that puts it in place a moment later
    return c;
  };
})(typeof self !== 'undefined' ? self : this);
