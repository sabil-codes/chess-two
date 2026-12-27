// The big picture of an animal, alive: it breathes, blinks, wags, looks at your finger, and does something silly when tapped.
//   ZooHD.portrait(genes, stage, size, {mood, wilt, mud, on})   a canvas element, `size` CSS px across. on(): it was tapped
//     .show(genes, stage, {mood, wilt, mud})  the same element, another look      .react('love' | 'yum' | 'play' | 'splash' | 'better' | 'tap')
// The animal is kept as three pictures (what is behind, the body, the head) and only those are moved, so a frame costs next to
// nothing. It stops by itself when it is taken off the page. With less movement chosen it holds still and only its face changes.
(function (root){
  'use strict';
  const D = root.ZooHD, H = root.ZooHDParts, PI = Math.PI; if (!D) return;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), dpr = () => Math.min(3, Math.max(1, root.devicePixelRatio || 1));
  const FACE = { love: 'love', yum: 'giggle', play: 'excited', splash: 'giggle', better: 'love', tap: 'giggle', meh: 'sad' };
  const BITS = { love: 'heart', yum: 'crumb', play: 'star', splash: 'bubble', better: 'star', tap: 'heart' };
  const pink = H.tone([345, 90, 70]), gold = H.tone([46, 95, 66]), crust = H.tone([32, 62, 62]);
  function bit(g, k, x, y, r, a){
    g.globalAlpha = a;
    if (k === 'heart') H.fill(g, H.heart(x, y, r), pink, { x, y, r: r * 1.4 }, { lw: 0.8 }); else if (k === 'star') H.fill(g, H.star(x, y, r * 1.15, 0.5), gold, { x, y, r: r * 1.4 }, { lw: 0.8 });
    else if (k === 'crumb') H.ball(g, x, y, r * 0.42, r * 0.36, crust, { lw: 0.6 });
    else { g.strokeStyle = 'rgba(120,190,225,0.9)'; g.lineWidth = 0.7; g.fillStyle = 'rgba(210,240,255,0.45)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.24, r * 0.16, -0.6, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  D.portrait = function (genes, stage, size, o = {}){
    const c = document.createElement('canvas'), g = c.getContext('2d'), born = Math.random() * 9; c.className = 'hdlive'; c.style.width = c.style.height = size + 'px'; c.style.touchAction = 'manipulation';
    c.setAttribute('role', 'img');
    const me = { genes, stage, mood: o.mood || 'happy', wilt: !!o.wilt, mud: !!o.mud }; let re = null, bits = [], raf = 0, last = 0, look = 0, lookTo = 0, next = 2 + Math.random() * 2, turn = 0, sig = '';
    const px = () => Math.round(Math.min(760, size * dpr()));
    function paint(now){
      const t = now / 1000 + born, still = calm(), P = px(); if (c.width !== P) c.width = c.height = P;
      const k = 0.9, u = P / 100, age = re ? t - re.t : 9; if (re && age > 1.7) re = null;
      const asleep = me.mood === 'asleep', mood = me.wilt ? 'sick' : re ? FACE[re.k] || 'giggle' : me.mood;
      if (t > next + 0.14) next = t + (Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.4);
      const blink = !still && !asleep && t > next && t < next + 0.14, base = { px: Math.ceil(P * k / 8) * 8, mood, wilt: me.wilt, mud: me.mud, plain: true };
      const munch = re && re.k === 'yum' && Math.floor(age * 7) % 2; if (munch) base.mood = 'happy';
      const L = l => D.canvas(me.genes, me.stage, 0, Object.assign({}, base, { layer: l, blink: l === 'head' && blink }));
      const back = L('back'), body = L('body'), head = L('head'), R = head.rig, X = x => 50 + R.dx + (x - 50) * R.k, Y = y => 93 + (y - 93) * R.k;
      const slow = me.wilt || asleep ? 0.55 : 1, br = still ? 0 : Math.sin(t * 2.1 * slow), live = still ? 0 : me.wilt ? 0.4 : 1;
      look += (lookTo - look) * 0.08; let hop = 0, sq = 1 + br * 0.011, tilt = Math.sin(t * 0.8) * 0.018 * live + look * 0.07, roll = 0;
      if (re && !still){ const e = age;
        if (re.v === 0){ const q = e < 0.12 ? e / 0.12 : 0; if (q) sq = 1 - 0.09 * q; else if (e < 1.02){ const w = (e - 0.12) / 0.45, z = w % 1; hop = Math.sin(z * PI) * (w < 1 ? 11 : 6); sq = 1 + Math.cos(z * PI * 2) * -0.035; } }
        else if (re.v === 1) roll = Math.sin(e * 15) * 0.075 * Math.max(0, 1 - e / 1.1); else tilt += Math.sin(Math.min(1, e / 0.25) * PI / 2) * 0.17 * (e < 1 ? 1 : Math.max(0, 1 - (e - 1) / 0.4)) * re.s; }
      g.setTransform(u, 0, 0, u, 0, 0); g.clearRect(0, 0, 100, 100); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      const G = 92; g.fillStyle = 'rgba(70,40,70,' + (0.17 - hop * 0.006) + ')'; g.beginPath(); g.ellipse(50 + (X(R.b.x) - 50) * k, G + 0.6, Math.max(12, R.b.rx * R.k * 1.12) * k * (1 - hop * 0.018), 3, 0, 0, 7); g.fill();
      g.translate(50, G - hop); if (roll) g.rotate(roll); g.scale(k * (2 - sq), k * sq); g.translate(-50, -93); // from here in the animal's own square
      const wag = still || me.wilt || asleep ? 0 : Math.sin(t * (re ? 13 : 3.2)) * (re ? 0.13 : 0.05), tx = X(R.b.x - R.b.rx * 0.7), ty = Y(Math.min(88, R.b.y + R.b.ry * 0.3));
      g.save(); g.translate(tx, ty); g.rotate(R.plan === 'bird' || genes.extra === 'batwings' ? 0 : wag); g.translate(-tx, -ty); g.drawImage(back, 0, 0, 100, 100); g.restore();
      g.drawImage(body, 0, 0, 100, 100);
      const one = R.plan === 'whale', nx = X(R.h.x), ny = Y(R.h.y + R.h.ry * 0.75); g.save(); g.translate(nx + look * (one ? 0.3 : 1), ny - br * (one ? 0.15 : 0.45) - (munch ? 0.7 : 0)); g.rotate(one ? tilt * 0.25 : tilt); g.translate(-nx, -ny); g.drawImage(head, 0, 0, 100, 100); g.restore();
      // hearts, crumbs, bubbles
      g.setTransform(u, 0, 0, u, 0, 0); for (const b of bits){ const e = t - b.t; if (e < 0 || e > b.l) continue; const q = e / b.l; bit(g, b.k, b.x + b.vx * e + Math.sin(e * 3 + b.x) * 1.4, b.y + b.vy * e + (b.g || 0) * e * e, b.r * Math.min(1, e * 7), q < 0.7 ? 1 : (1 - q) / 0.3); }
      bits = bits.filter(b => t - b.t < b.l);
    }
    // with less movement, only when something is different
    function frame(now){
      raf = 0; if (!c.isConnected){ sig = ''; return; }
      raf = root.requestAnimationFrame(frame); if (now - last < 15) return; last = now;
      if (calm() && !re && !bits.length){ const s = [px(), me.mood, me.wilt, me.mud, me.stage, JSON.stringify(me.genes.wear || 0)].join(); if (s === sig) return; sig = s; } else sig = '';
      paint(now);
    }
    const wake = () => { if (!raf) raf = root.requestAnimationFrame(frame); };
    c.react = function (k = 'tap'){
      const t = performance.now() / 1000 + born, kind = BITS[k]; if (me.wilt && k === 'tap') k = 'meh'; re = { k, t, v: k === 'tap' ? turn++ % 3 : k === 'yum' ? 3 : k === 'love' ? 2 : 0, s: Math.random() < 0.5 ? -1 : 1 };
      if (kind && !me.wilt){ const n = k === 'tap' ? 4 : 8; for (let i = 0; i < n; i++) bits.push(kind === 'crumb' ? { k: kind, t: t + i * 0.12, l: 0.8, x: 50 + (Math.random() - 0.5) * 16, y: 56, vx: (Math.random() - 0.5) * 26, vy: -14, g: 62, r: 3 } : { k: kind, t: t + i * 0.09, l: 1.25, x: 18 + Math.random() * 64, y: 46 + Math.random() * 16, vx: (Math.random() - 0.5) * 7, vy: -22 - Math.random() * 12, r: 2.4 + Math.random() * 1.8 }); }
      wake();
    };
    c.show = function (genes, stage, o = {}){ Object.assign(me, { genes, stage, mood: o.mood || 'happy', wilt: !!o.wilt, mud: !!o.mud }); wake(); return c; };
    c.size = s => { size = s; c.style.width = c.style.height = s + 'px'; sig = ''; wake(); };
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); lookTo = H.cl((e.clientX - r.left) / r.width * 2 - 1, -1, 1); }); c.addEventListener('pointerleave', () => { lookTo = 0; });
    c.addEventListener('click', () => { c.react('tap'); if (o.on) o.on(); });
    paint(performance.now()); wake(); setTimeout(wake, 60); // again, for a page that puts it in place a moment later
    return c;
  };
})(typeof self !== 'undefined' ? self : this);
