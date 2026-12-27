// The title screen: a pixel-art hill at the hour it really is, the zoo's name in big soft letters, the keeper with the
// animals that live here, and one button to go in. A tap there also lets the phone play sound.
//   await ZooTitle.show({name, state, season, first, settings})   first: nobody has seen the opening yet; settings: opens the sheet
// Adding #play to the address goes straight in (for scripts that test the game).
(function (root){
  'use strict';
  const Ti = {}, Z = root.ZooSim, A = root.ZooArt, N = root.ZooNeeds;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  let on = null;
  Ti.active = () => !!on;

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (g, c, x, y, rx, ry = rx) => { g.fillStyle = c; for (let j = -Math.ceil(ry); j < ry; j++){ const t = (j + 0.5) / ry; if (Math.abs(t) >= 1) continue; const w = Math.round(rx * Math.sqrt(1 - t * t)); if (w > 0) g.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); } };

  // sky (top to bottom), far hill, near hill and its light edge, sun or moon, and how much of the night lies over it all
  const HOURS = {
    dawn: { sky: ['#8fb2e8', '#c3b9ec', '#f7bcd0', '#ffd9b8', '#ffeec9'], far: '#a5cfa8', near: '#8ccf79', edge: '#a9e08f', disc: '#fff3c4', low: true, dim: 0 },
    day: { sky: ['#6fc0ee', '#8ed1f2', '#b0e0f5', '#cfeef8', '#e9f8f4'], far: '#93d2a0', near: '#79c867', edge: '#9ade7f', disc: '#fff1a8', low: false, dim: 0 },
    dusk: { sky: ['#5f5aa8', '#9a6bb5', '#dc7fa6', '#ff9f8c', '#ffcf9a'], far: '#8a8fb0', near: '#6fa974', edge: '#8fc487', disc: '#ffe08a', low: true, dim: 0.16 },
    night: { sky: ['#1a2148', '#232c5c', '#303a72', '#434a88', '#5b5b9a'], far: '#38507a', near: '#3f7660', edge: '#548f70', disc: '#fdf3cf', low: false, dim: 0.34 },
  };
  // what the season does to the land: hills, their light edge, the trees (dark to light) and the flowers
  const SEASONS = {
    spring: { leaf: ['#d9799f', '#f3a3bf', '#ffcbdc'], bloom: ['#ffb3c9', '#ffffff', '#fff3b0', '#c3b8ff'] },
    summer: { leaf: ['#3f8f55', '#58ad66', '#7cc97a'], bloom: ['#ff9fb5', '#fff3b0', '#ffffff', '#c3b8ff'] },
    autumn: { far: '#c9b98a', near: '#b9b85a', edge: '#d8d07c', leaf: ['#b5562c', '#d97b36', '#f2a950'], bloom: ['#e07b3a', '#c9502f', '#f2c14e', '#a8683f'] },
    winter: { far: '#c3d3e8', near: '#eaf1f9', edge: '#ffffff', leaf: ['#8fa9bf', '#c9d9e8', '#ffffff'], bloom: ['#c9d9ec', '#d8e5f3', '#c9d9ec', '#ffffff'], roof: '#f4f8fd', path: ['#cdd3df', '#b3bccd'] },
  };
  Ti.hour = h => h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk';

  // ---------- the place, painted once for a window size ----------
  function backdrop(W, H, ground, hour, season){
    const Y = SEASONS[season] || SEASONS.summer, H0 = Object.assign({}, hour, Y.near ? { far: Y.far, near: Y.near, edge: Y.edge } : {}), road = Y.path || ['#e9cf9c', '#d8b880'];
    const r = Z.rng('title'), c = canvas(W, H), n = H0.sky.length, top = ground - 34; let g = c.getContext('2d');
    // bands of colour that dissolve into each other in dots
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){ if (y > ground + 6) break; const v = Math.min(n - 1.001, y / (top + 30) * (n - 1)), i = Math.floor(v), f = v - i, d = [[0.1, 0.6], [0.85, 0.35]][y % 2][x % 2]; g.fillStyle = H0.sky[f > d * 0.7 + 0.15 ? i + 1 : i]; g.fillRect(x, y, 1, 1); }
    if (hour === HOURS.night) for (let i = 0; i < W * top / 520; i++){ const x = r() * W, y = r() * (top - 4); px(g, i % 4 ? '#c9d2ff' : '#fff7d8', x, y); }
    const sx = W * (H0.low ? 0.4 : W > 260 ? 0.86 : 0.84), sy = H0.low ? ground - 34 : 18; // the sun, or the moon
    g.globalAlpha = 0.22; disc(g, H0.disc, sx, sy, 17); g.globalAlpha = 1; disc(g, H0.disc, sx, sy, 11); if (hour === HOURS.night){ disc(g, '#e6d9b0', sx - 3, sy - 3, 2); disc(g, '#e6d9b0', sx + 4, sy + 3, 1.6); }
    // the land is painted by itself, so that the evening can lie over it and not over the sky
    const sky = g, land = canvas(W, H); g = land.getContext('2d');
    const hill = (col, y0, amp, ph, len) => { g.fillStyle = col; for (let x = 0; x < W; x++){ const y = Math.round(y0 + Math.sin(x / len + ph) * amp + Math.sin(x / (len * 0.37) + ph * 2) * amp * 0.25); g.fillRect(x, y, 1, H - y); } };
    hill(H0.far, ground - 26, 9, 0.6, 46);
    const crest = x => Math.round(ground - 8 - Math.exp(-(((x - W * 0.5) / (W * 0.42)) ** 2)) * 12 + Math.sin(x / 31) * 2);
    for (let x = 0; x < W; x++){ const y = crest(x); px(g, H0.edge, x, y, 1, 3); px(g, H0.near, x, y + 3, 1, H - y); }
    // trees, the house, a fence, the path down to you
    const tree = (x, s) => { const y = crest(x) + 3; px(g, '#7a5236', x - 2, y - 12 * s, 4, 12 * s); disc(g, Y.leaf[0], x, y - 18 * s, 11 * s, 10 * s); disc(g, Y.leaf[1], x - 2, y - 20 * s, 8 * s, 7 * s); disc(g, Y.leaf[2], x - 4, y - 23 * s, 4 * s, 3 * s); };
    tree(W * 0.12, 1.1); tree(W * 0.25, 0.8); if (W > 260){ tree(W * 0.93, 1); tree(W * 0.68, 0.75); }
    const hx = Math.round(W * (W > 260 ? 0.8 : 0.78)), hy = crest(hx) + 4, lit = hour === HOURS.night || hour === HOURS.dusk ? '#ffd97a' : '#bfe7ff';
    px(g, '#5b3a34', hx - 17, hy - 23, 34, 23); px(g, '#fbe7c6', hx - 16, hy - 22, 32, 22); px(g, '#e9cfa6', hx - 16, hy - 4, 32, 4);
    for (let j = 0; j < 15; j++){ px(g, '#5b3a34', hx - 21 + j * 1.4 - 1, hy - 21 - j, 42 - j * 2.8 + 2, 1); px(g, Y.roof && j > 3 ? Y.roof : j % 4 === 3 ? '#c85560' : '#e36d6d', hx - 21 + j * 1.4, hy - 21 - j, 42 - j * 2.8, 1); }
    px(g, '#5b3a34', hx + 7, hy - 38, 6, 9); px(g, '#c9a184', hx + 8, hy - 37, 4, 8);
    px(g, '#5b3a34', hx - 5, hy - 14, 10, 14); px(g, '#a8683f', hx - 4, hy - 13, 8, 13); px(g, '#ffd166', hx + 1, hy - 7, 1, 2);
    for (const wx of [-13, 7]){ px(g, '#5b3a34', hx + wx - 1, hy - 17, 8, 8); px(g, lit, hx + wx, hy - 16, 6, 6); px(g, '#fff', hx + wx, hy - 13, 6, 1); px(g, '#fff', hx + wx + 3, hy - 16, 1, 6); }
    disc(g, '#ff7aa2', hx, hy - 27, 2.4, 2); px(g, '#ff7aa2', hx - 1, hy - 26, 2, 2);
    for (let j = 0; hy + j < H; j++){ const w = 4 + j * 0.16, x = hx - (hx - W / 2) * Math.min(1, j / 46) ** 0.8; px(g, road[0], x - w, hy + j, w * 2, 1); px(g, road[1], x - w, hy + j, 1, 1); px(g, road[1], x + w - 1, hy + j, 1, 1); }
    // tufts and flowers, always in the same places
    for (let i = 0; i < W * (H - ground) / 190; i++){ const x = r() * W, y = ground + 6 + r() * (H - ground - 6), k = r(); if (Math.abs(x - W / 2) < 12 + (y - ground) * 0.12) continue;
      if (k < 0.62){ px(g, H0.edge, x, y, 1, 3); px(g, H0.edge, x + 2, y + 1, 1, 2); px(g, H0.edge, x - 2, y + 1, 1, 2); }
      else { const f = Y.bloom[Math.floor(r() * 4)]; px(g, f, x - 1, y, 3, 1); px(g, f, x, y - 1, 1, 3); if (season !== 'winter') px(g, '#ffb03a', x, y); } }
    if (H0.dim){ g.fillStyle = 'rgba(24,22,70,' + H0.dim + ')'; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; for (const wx of [-13, 7]){ px(g, lit, hx + wx, hy - 16, 6, 6); px(g, '#a8683f', hx + wx + 3, hy - 16, 1, 6); } }
    sky.drawImage(land, 0, 0);
    return c;
  }

  // ---------- the name ----------
  // Any name at all, turned into pixels: written small, every dot either on or off, then an outline, a shadow and a soft
  // two-colour fill. Returns a canvas.
  function logo(name, maxW, wide){
    const lines = wide ? [name + '\u2019s Zoo'] : [name + '\u2019s', 'Zoo'], font = s => '800 ' + s + 'px Geist, system-ui, sans-serif', m = canvas(1, 1).getContext('2d');
    const size = lines.map((l, i) => { let s = wide ? 46 : i ? 58 : 46; for (;; s--){ m.font = font(s); if (s <= 14 || m.measureText(l).width <= maxW - 10) return s; } });
    if (!wide && size[1] > size[0] * 1.5) size[1] = Math.round(size[0] * 1.5);
    const gap = size.map((s, i) => Math.round(s * (i ? 0.86 : 1))), W = maxW, H = Math.round(gap.reduce((a, b) => a + b, 0) + 14), t = canvas(W, H), g = t.getContext('2d', { willReadFrequently: true });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; let y = 4; const spans = [];
    lines.forEach((l, i) => { g.font = font(size[i]); const base = y + Math.round(size[i] * 0.8); spans.push([base - size[i] * 0.74, base]); g.fillText(l, W / 2, base); y += gap[i]; });
    const d = g.getImageData(0, 0, W, H).data, has = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 110;
    const out = canvas(W, H + 3), o = out.getContext('2d');
    for (const [col, dy, rad] of [['#6d2746', 3, 2], ['#8a3a5a', 0, 2]]){ o.fillStyle = col; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(x, y)) { o.fillRect(x - rad, y + dy - rad + 1, rad * 2 + 1, rad * 2 - 1); o.fillRect(x - rad + 1, y + dy - rad, rad * 2 - 1, rad * 2 + 1); } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(x, y)){
      const [a, b] = spans.find(s => y <= s[1] + size[0] * 0.24) || spans[spans.length - 1], v = (y - a) / (b - a);
      o.fillStyle = !has(x, y - 1) ? '#ffffff' : v < 0.42 ? '#fff6d6' : v < 0.56 ? ((x + y) % 2 ? '#fff6d6' : '#ffd3de') : v < 0.84 ? '#ffd3de' : (x + y) % 2 ? '#ffd3de' : '#ffb0c6'; o.fillRect(x, y, 1, 1);
    }
    return out;
  }

  // who stands where round the keeper: across, and a little nearer or further away. Whoever needs something stands at the
  // back on the outside, where a speech bubble covers nobody; the rest fill the other places
  const ASK = [[-54, -4], [54, -4], [-82, 7], [82, 7]], REST = [[-27, 6], [27, 6], [-15, 27], [17, 28], [-45, 23], [46, 22], [-74, 30], [75, 30], [-108, -3], [108, -3], [-110, 24], [110, 24]];

  // ---------- on the screen ----------
  Ti.show = function (o){
    if (/^#play\b/.test(root.location.hash)) return Promise.resolve();
    return new Promise(done => {
      const el = document.createElement('div'); el.id = 'title';
      const list = o.first ? [] : o.state.animals.filter(a => a.alive), want = list.filter(a => N && N.of(a).length), st = Z.storyView(o.state);
      const first = want.length === 1 ? want[0].name || Z.kindName(want[0]) : '';
      const news = o.first ? 'Turn your sound on' : !list.length ? 'Someone on the rescue board needs a home' : !want.length ? 'Everyone is doing fine' : want.length === 1 ? first + ' needs you' : want.length + ' little ones need you';
      el.innerHTML = `<canvas class="view" aria-hidden="true"></canvas><h1></h1><div class="tcard"><p class="tnote"><span class="tw"></span></p><button class="btn primary" id="titlePlay" type="button">${o.first ? 'Begin' : 'Come in'}</button><button class="btn" id="titleSet" type="button">Settings</button></div>`;
      el.querySelector('h1').textContent = o.name + '\u2019s Zoo';
      const w = el.querySelector('.tw'); w.textContent = news;
      if (!o.first){ const s = document.createElement('small'); s.textContent = st.finished ? 'Every chapter done' : 'Chapter ' + st.chapter + ': ' + st.name; w.appendChild(s); }
      if (N && want.length) w.parentNode.prepend(N.tag(N.of(want.find(a => N.of(a)[0] === 'wilting') || want[0])[0], 28));
      document.body.appendChild(el); document.body.classList.add('title-on');
      const cv = el.querySelector('canvas'), g = cv.getContext('2d'); let W, H, k, back, name, ground, cast = [], raf = 0, alive = true, size = '';
      const H0 = HOURS[Ti.hour(new Date().getHours())];
      function fit(){
        const w = root.innerWidth, h = root.innerHeight; if (size === w + 'x' + h) return; size = w + 'x' + h;
        k = Math.max(1, Math.round(Math.min(w / 190, h / 270))); W = Math.ceil(w / k); H = Math.ceil(h / k);
        const fine = Math.min(3, root.devicePixelRatio || 1) * k; cv.width = Math.round(W * fine); cv.height = Math.round(H * fine); g.setTransform(fine, 0, 0, fine, 0, 0); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px';
        const wide = W > H, card = el.querySelector('.tcard').getBoundingClientRect().top / k;
        ground = Math.round(Math.min(card - (wide ? 48 : 40), H * (wide ? 0.6 : 0.58)));
        name = logo(o.name, Math.min(W - 8, wide ? 330 : 230), wide); if (name.height > ground - 40) name = logo(o.name, Math.min(W - 8, 330), true);
        back = backdrop(W, H, ground, H0, o.season);
        const fits = q => Math.abs(q[0]) < W / 2 - 12, a = ASK.filter(fits), b = REST.filter(fits), urgent = want.slice().sort((x, y) => (N.of(y)[0] === 'wilting') - (N.of(x)[0] === 'wilting') || N.of(y).length - N.of(x).length).slice(0, a.length);
        cast = urgent.map((x, i) => [x, a[i], true]).concat(list.filter(x => !urgent.includes(x)).slice(0, b.length + a.length - urgent.length).map((x, i) => [x, b.concat(a.slice(urgent.length))[i], false]));
      }
      const start = performance.now();
      function paint(now){
        const still = calm(), t = still ? 0 : (now - start) / 1000;
        g.imageSmoothingEnabled = false; g.drawImage(back, 0, 0);
        const dark = H0 === HOURS.night;
        if (!dark) for (let i = 0; i < 4; i++){ const x = ((i * 83 + t * (2 + i % 2)) % (W + 60)) - 30, y = 12 + (i * 37) % Math.max(20, ground - 70); g.globalAlpha = 0.75; disc(g, '#ffffff', x, y, 9, 4); disc(g, '#ffffff', x + 9, y + 1, 7, 3); disc(g, '#ffffff', x - 2, y - 3, 5, 4); g.globalAlpha = 1; }
        else for (let i = 0; i < 9; i++){ const a = Math.max(0, Math.sin(t * 1.3 + i * 1.9 + 1)); g.globalAlpha = a * 0.9; px(g, '#fff2a0', (i * 47 + Math.sin(t * 0.4 + i) * 8) % W, ground + 4 + (i * 29) % 50 + Math.cos(t * 0.5 + i) * 5, 1, 1); g.globalAlpha = 1; }
        if (o.season === 'winter') for (let i = 0; i < W * H / 1500; i++){ const v = 7 + i % 4 * 3; px(g, '#ffffff', (i * 61.8 + Math.sin(t * 0.6 + i) * 6 + W) % W, (i * 97.3 + t * v) % H, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
        const rise = still ? 1 : Math.min(1, t / 0.9), ease = 1 - (1 - rise) ** 3, room = ground - 34;
        const mid = W / 2, feet = ground + 12, things = [{ y: feet, f(){ shade(mid, feet, 7); if (root.ZooKeeper) root.ZooKeeper.draw(g, mid, feet, { dir: 'down', moving: false, step: 0, t: still ? 0.5 : t }); else g.drawImage(A.keeper('down', 0), mid - 8, feet - 23); } }];
        for (const [a, [dx, dy], ask] of cast){
          const s = a.stage === 0 ? 26 : a.stage === 1 ? 30 : 32, x = Math.round(mid + dx), y = feet + dy, u = t + a.id * 0.7, needs = N ? N.of(a) : [];
          const beat = (t * 0.9 + a.id * 0.37) % 7, hop = !still && !needs.length && beat < 0.9 ? Math.abs(Math.sin(beat / 0.9 * Math.PI * 2)) * 5 : 0;
          things.push({ y, f(){ shade(x, y, s * 0.28); g.save(); g.translate(x, Math.round(y - hop)); if (dx > 0) g.scale(-1, 1); const im = A.look(a.genes, a.stage, still ? 0 : u % 4 < 0.15 ? 2 : Math.floor(u * 1.6) % 2, Z.mood(a) === 'wilting', s * Math.abs(g.getTransform().a)), z = s * (im.hd ? 1.16 : 1); A.put(g, im, -z / 2, -z * (im.hd ? 0.93 : 0.94), z); g.restore(); if (ask) N.bubble(g, needs[0], x + (dx > 70 && W < 260 ? -13 : 2), y - s - 12, u); } });
        }
        things.sort((a, b) => a.y - b.y).forEach(q => q.f());
        g.drawImage(name, Math.round((W - name.width) / 2), Math.round(Math.max(4, (room - name.height) * 0.55) - (1 - ease) * (name.height + 30)));
      }
      const shade = (x, y, w) => { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x, y, w, 2.5, 0, 0, 7); g.fill(); };
      let last = 0;
      function frame(now){
        if (!alive) return;
        raf = root.requestAnimationFrame(frame);
        if (now - last < (calm() ? 400 : 30)) return; last = now; // pixels this size need no more than 30 a second
        fit(); paint(now);
      }
      const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 40px Geist'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
      fonts.catch(() => {}).then(() => { if (alive) frame(performance.now()); });
      const off = root.ZooSettings ? root.ZooSettings.on(() => { size = ''; }) : () => {};
      on = { redraw(){ size = ''; } };
      el.querySelector('#titleSet').onclick = () => o.settings();
      const enter = e => { if (e.key === 'Enter' && (e.target === document.body || e.target === document.documentElement)) el.querySelector('#titlePlay').click(); };
      root.addEventListener('keydown', enter);
      el.querySelector('#titlePlay').onclick = () => { alive = false; root.removeEventListener('keydown', enter); root.cancelAnimationFrame(raf); off(); on = null; document.body.classList.remove('title-on'); el.remove(); done(); };
    });
  };
  root.ZooTitle = Ti;
})(typeof self !== 'undefined' ? self : this);
