// Photo mode and the scrapbook. A photo is a small description (where the camera, the animals and the stickers are) that
// the server fills in from the zoo itself and keeps; nothing is uploaded, and the page draws every photo again with the
// game's own drawing (zoo/game.js still, zoo/sim.js snap and photoState).
//   ZooPhoto.init(tools)  .open() the camera  .book() the scrapbook  .menu(panel)  .active()  .render(canvas, photo, k, at)
(function (root){
  'use strict';
  const P = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, T = A.T, D = Z.PHOTO, W = D.w, Hh = D.h;
  let H = null, el = null, cv = null, raf = 0, mode = '', cam = { x: 0, y: 0 }, withMe = true, shotOf = null, look = null, chosen = -1, k = 2, saving = false;
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---------- stickers: 16 x 16, one for each of PHOTO.kinds in zoo/sim.js ----------
  const tone = (h, s, l) => [A.hsl(h, s, Math.min(97, l + 12)), A.hsl(h, s, l), A.hsl((h + 8) % 360, s, Math.max(4, l - 14))];
  const ART = {
    heart: [{ a: tone(345, 90, 66) }, b => { b.oval(5.2, 6, 3.6, 3.6, 'a'); b.oval(10.8, 6, 3.6, 3.6, 'a'); b.tri(1.8, 7.5, 14.2, 7.5, 8, 14.5, 'a', 1); b.rect(4, 4, 2, 1, 'a', 0); }],
    star: [{ a: tone(45, 95, 62) }, b => { b.tri(8, 1, 5, 7, 11, 7, 'a', 0); b.tri(1, 6, 15, 6, 8, 11, 'a', 1); b.tri(3, 14.5, 6, 7, 10, 10, 'a', 1); b.tri(13, 14.5, 10, 7, 6, 10, 'a', 1); }],
    flower: [{ p: tone(330, 80, 80), c: tone(45, 90, 60) }, b => { for (let i = 0; i < 5; i++){ const a = i * 1.2566 - 1.57; b.oval(8 + Math.cos(a) * 4.2, 8 + Math.sin(a) * 4.2, 2.9, 2.9, 'p'); } b.oval(8, 8, 2.3, 2.3, 'c'); }],
    bow: [{ a: tone(345, 80, 70) }, b => { b.tri(1.5, 3, 1.5, 12, 8, 7.5, 'a', 1); b.tri(14.5, 3, 14.5, 12, 8, 7.5, 'a', 1); b.rect(2, 4, 1, 3, 'a', 0); b.rect(13, 4, 1, 3, 'a', 0); b.oval(8, 7.5, 2, 2.2, 'a', true); b.rect(7, 6, 1, 1, 'a', 0); b.rect(5, 10, 2, 4, 'a', 2); b.rect(9, 10, 2, 4, 'a', 2); }],
    crown: [{ a: tone(44, 92, 60), r: tone(345, 80, 62) }, b => { b.rect(2, 8, 12, 5, 'a', 1); b.tri(2, 8, 5.5, 8, 2, 3, 'a', 0); b.tri(5, 8, 11, 8, 8, 2, 'a', 0); b.tri(10.5, 8, 14, 8, 14, 3, 'a', 0); b.rect(2, 12, 12, 1, 'a', 2); b.rect(4, 9, 2, 2, 'r', 1); b.rect(7, 9, 2, 2, 'r', 0); b.rect(10, 9, 2, 2, 'r', 1); }],
    paw: [{ a: tone(20, 45, 45) }, b => { b.oval(8, 10.6, 4, 3.4, 'a'); b.oval(3, 7.2, 1.6, 2, 'a'); b.oval(6.2, 4.2, 1.6, 2.1, 'a'); b.oval(9.8, 4.2, 1.6, 2.1, 'a'); b.oval(13, 7.2, 1.6, 2, 'a'); }],
    sun: [{ a: tone(42, 95, 62), f: '#7a4a1e', c: '#ff9f8a' }, b => { b.oval(8, 8, 4.4, 4.4, 'a'); for (const [x, y, w, h] of [[7, 1, 2, 2], [7, 13, 2, 2], [1, 7, 2, 2], [13, 7, 2, 2], [3, 3, 1, 1], [12, 3, 1, 1], [3, 12, 1, 1], [12, 12, 1, 1]]) b.rect(x, y, w, h, 'a', 0); b.set(6, 7, 'f'); b.set(9, 7, 'f'); b.rect(7, 9, 2, 1, 'f'); b.set(5, 9, 'c'); b.set(10, 9, 'c'); }],
    cloud: [{ a: tone(210, 45, 88) }, b => { b.oval(5, 9, 3.6, 3, 'a'); b.oval(8.6, 6.8, 3.8, 3.8, 'a'); b.oval(12, 9.3, 2.8, 2.6, 'a'); b.rect(4, 9, 9, 3, 'a', 1); }],
    note: [{ a: tone(265, 55, 58) }, b => { b.rect(6, 2, 8, 2, 'a', 0); b.rect(6, 2, 1, 10, 'a', 1); b.rect(13, 2, 1, 8, 'a', 1); b.oval(5, 12, 2.4, 1.9, 'a'); b.oval(12, 10, 2.4, 1.9, 'a'); }],
    berry: [{ a: tone(350, 78, 56), l: tone(120, 45, 45), s: '#ffe3a8' }, b => { b.oval(8, 8, 5, 4.6, 'a'); b.tri(3.4, 9, 12.6, 9, 8, 15, 'a', 1); b.oval(8, 3.6, 4, 1.5, 'l'); b.rect(8, 1, 1, 2, 'l', 2); for (const [x, y] of [[6, 7], [10, 7], [8, 9], [6, 11], [10, 11]]) b.set(x, y, 's'); }],
    rainbow: [{ r: '#ff8fa3', y: '#ffd166', g: '#8fd6a8', b: '#8ecae6', w: '#ffffff' }, b => { for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++){ const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 11.5); const c = d < 3 ? null : d < 4.3 ? 'b' : d < 5.5 ? 'g' : d < 6.6 ? 'y' : d < 7.6 ? 'r' : null; if (c) b.set(x, y, c); } b.oval(3, 11.5, 2.4, 1.8, 'w'); b.oval(13, 11.5, 2.4, 1.8, 'w'); }],
    sparkle: [{ a: '#fff6cf', c: '#ffffff' }, b => { b.tri(8, 1, 6.5, 8, 9.5, 8, 'a'); b.tri(8, 15, 6.5, 8, 9.5, 8, 'a'); b.tri(1, 8, 8, 6.5, 8, 9.5, 'a'); b.tri(15, 8, 8, 6.5, 8, 9.5, 'a'); b.rect(7, 7, 2, 2, 'c'); b.set(3, 3, 'a'); b.set(12, 12, 'a'); }],
  };
  const INK = { heart: '#7d2242', star: '#8a5a12', flower: '#8a3a5e', bow: '#7d2242', crown: '#7a4f10', paw: '#fffaf0', sun: '#8a5a12', cloud: '#5f7f9c', note: '#fffaf0', berry: '#5f1626', rainbow: '#5f6f8c', sparkle: '#c99a3a' };
  const made = new Map();
  function sticker(id){ let c = made.get(id); if (!c && ART[id]){ const b = new A.Buf(16, 16); ART[id][1](b); c = A.paint(b, ART[id][0], INK[id]); made.set(id, c); } return c; }

  // ---------- frames, drawn over the edge of the picture ----------
  const NAMES = { none: 'No frame', white: 'White', wood: 'Wood', hearts: 'Hearts', leaves: 'Leaves', stars: 'Night sky', lights: 'Fairy lights' };
  const edge = (g, c, n) => { px(g, c, 0, 0, W, n); px(g, c, 0, Hh - n, W, n); px(g, c, 0, n, n, Hh - n * 2); px(g, c, W - n, n, n, Hh - n * 2); };
  const line = (g, c, at) => { px(g, c, at, at, W - at * 2, 1); px(g, c, at, Hh - at - 1, W - at * 2, 1); px(g, c, at, at, 1, Hh - at * 2); px(g, c, W - at - 1, at, 1, Hh - at * 2); };
  // evenly spaced spots all round, corners included
  function round(gap, inset, f){ const w = W - inset * 2, h = Hh - inset * 2, nx = Math.round(w / gap), ny = Math.round(h / gap); let i = 0;
    for (let a = 0; a < nx; a++) f(inset + a * w / nx, inset, i++); for (let a = 0; a < ny; a++) f(W - inset, inset + a * h / ny, i++); for (let a = 0; a < nx; a++) f(W - inset - a * w / nx, Hh - inset, i++); for (let a = 0; a < ny; a++) f(inset, Hh - inset - a * h / ny, i++); }
  const FRAMES = {
    none(){},
    white(g){ edge(g, '#fffdf7', 7); line(g, '#e6dccb', 7); line(g, '#f1e8d8', 0); },
    wood(g){ edge(g, '#b97f4e', 8); for (let i = 0; i < W; i += 23){ px(g, '#a56d3f', i, 2, 14, 1); px(g, '#a56d3f', i + 8, 5, 12, 1); px(g, '#a56d3f', i + 4, Hh - 3, 14, 1); px(g, '#a56d3f', i + 12, Hh - 6, 10, 1); } for (let i = 10; i < Hh; i += 23){ px(g, '#a56d3f', 2, i, 1, 13); px(g, '#a56d3f', 5, i + 8, 1, 10); px(g, '#a56d3f', W - 3, i, 1, 13); px(g, '#a56d3f', W - 6, i + 8, 1, 10); } line(g, '#d9a46c', 0); line(g, '#7a4f30', 8); for (const [x, y] of [[3, 3], [W - 5, 3], [3, Hh - 5], [W - 5, Hh - 5]]) px(g, '#f2cf8a', x, y, 2, 2); },
    hearts(g){ edge(g, '#ffdbe4', 8); line(g, '#f29bb2', 8); round(15, 4, (x, y, i) => { x = Math.round(x) - 2; y = Math.round(y) - 2; const c = i % 2 ? '#ff7aa2' : '#ffffff'; px(g, c, x, y, 2, 1); px(g, c, x + 3, y, 2, 1); px(g, c, x, y + 1, 5, 1); px(g, c, x + 1, y + 2, 3, 1); px(g, c, x + 2, y + 3, 1, 1); }); },
    leaves(g){ line(g, '#5b8c51', 3); round(8, 3, (x, y, i) => { x = Math.round(x); y = Math.round(y); const c = ['#3d9c53', '#62c06d', '#4db160'][i % 3], a = i % 2 ? 1 : -1; px(g, c, x - 2, y - 1 + a, 4, 2); px(g, c, x - 1, y - 2 + a, 2, 4); if (i % 7 === 0){ px(g, '#ffffff', x - 2, y - 1, 5, 2); px(g, '#ffffff', x - 1, y - 2, 3, 4); px(g, '#ffcf5c', x, y - 1, 1, 2); } }); },
    stars(g){ edge(g, '#2f2b57', 8); line(g, '#6a62a8', 8); round(11, 4, (x, y, i) => { x = Math.round(x); y = Math.round(y); const c = i % 3 ? '#fff1b8' : '#ffcf5c'; px(g, c, x, y, 1, 1); if (i % 2 === 0){ px(g, c, x - 1, y, 3, 1); px(g, c, x, y - 1, 1, 3); } }); },
    lights(g){ line(g, '#3f5b45', 3); round(12, 3, (x, y, i) => { x = Math.round(x); y = Math.round(y); const c = ['#ffd166', '#ff8fa3', '#8ecae6', '#b9fbc0'][i % 4]; g.globalAlpha = 0.3; px(g, c, x - 3, y - 3, 7, 7); g.globalAlpha = 1; px(g, c, x - 1, y - 1, 3, 4); px(g, '#ffffff', x - 1, y - 1, 1, 1); }); },
  };
  P.ART = ART; P.FRAMES = FRAMES; P.NAMES = NAMES;

  // ---------- drawing a photo: k screen pixels to one of its own ----------
  const EYES = 0.2; // a moment when neither the keeper nor any of twelve animals blinks
  P.render = function (c, photo, k, at, t = EYES, pick = -1){
    if (c.width !== W * k || c.height !== Hh * k){ c.width = W * k; c.height = Hh * k; }
    const g = c.getContext('2d');
    try {
      const st = Z.photoState(photo, at), spots = new Map(photo.pets.map((p, i) => [i + 1, p]));
      // an animal whose kind this version of the game does not know is left out
      st.animals = st.animals.filter(a => (a.genes.kind || [a.sp]).every(s => Z.BY_SP[s]));
      H.still(c, st, photo.place, spots.size ? [...spots].filter(([id]) => st.animals.some(a => a.id === id)) : [], photo.me, photo.x, photo.y, k, t, photo.sky);
    } catch (e) { g.setTransform(1, 0, 0, 1, 0, 0); px(g, '#cfe8c6', 0, 0, c.width, c.height); }
    g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
    (FRAMES[photo.frame] || FRAMES.none)(g);
    photo.stickers.forEach((s, i) => {
      const img = sticker(s.k); if (!img) return;
      const n = 16 * s.s; g.drawImage(img, Math.round(s.x - n / 2), Math.round(s.y - n / 2), n, n);
      if (i === pick){ g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.setLineDash([3, 2]); g.strokeRect(Math.round(s.x - n / 2) - 1.5, Math.round(s.y - n / 2) - 1.5, n + 3, n + 3); g.setLineDash([]); }
    });
  };

  // ---------- the camera ----------
  const PP = root.ZooPlacesPage, bounds = () => { const m = H.view() === 'house' ? root.ZooBuild.dims() : PP.dims(H.view()); return [Math.max(0, m.w * T - W), Math.max(0, m.h * T - Hh)]; };
  function aim(x, y){ const [bx, by] = bounds(); cam.x = clamp(Math.round(x), 0, bx); cam.y = clamp(Math.round(y), 0, by); }
  // what the camera sees now, as the page would send it
  function frameUp(){
    const place = H.view(), S = H.state(), inside = p => p.x > cam.x - 8 && p.x < cam.x + W + 8 && p.y > cam.y + 2 && p.y < cam.y + Hh + 22, near = p => Math.hypot(p.x - cam.x - W / 2, p.y - cam.y - Hh / 2);
    const pets = S.animals.filter(a => a.where === place && H.pets.has(a.id)).map(a => { const p = H.pets.get(a.id); return { id: a.id, x: Math.round(p.x), y: Math.round(p.y), f: p.face < 0 ? -1 : 1 }; }).filter(inside).sort((a, b) => near(a) - near(b)).slice(0, D.pets);
    const me = { x: Math.round(H.me.x), y: Math.round(H.me.y), dir: H.me.dir };
    return { place, x: cam.x, y: cam.y, frame: 'none', caption: '', pets, me: withMe && inside(me) ? me : null, stickers: [], dark: Math.round(PP.sky().dark * 10) };
  }
  const describe = b => { const r = Z.snap(H.state(), b, H.now()); return r.ok ? r.photo : null; };

  P.active = () => !!el && !el.hidden;
  P.init = function (tools){
    H = tools;
    el = document.createElement('div'); el.id = 'photo'; el.hidden = true;
    el.innerHTML = `<header><h2 id="phTitle"></h2><button class="round" type="button" id="phX" aria-label="Close the camera">&times;</button></header>
      <div class="ph-stage"><canvas id="phCv" tabindex="0" aria-label="The picture"></canvas></div><div class="ph-tools" id="phTools"></div>`;
    document.body.appendChild(el); cv = el.querySelector('#phCv');
    el.querySelector('#phX').onclick = () => { M.sfx('close'); P.close(); };
    // a drag here is ours alone: without this, Chrome takes it for a scroll and swallows the next tap (the shutter)
    for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, e => e.preventDefault(), { passive: false });
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { grab = null; });
    addEventListener('resize', () => { if (P.active()) size(); });
    addEventListener('keydown', e => {
      if (!P.active() || (root.ZooScenes && ZooScenes.active())) return;
      if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); if (mode === 'edit') start(); else P.close(); return; }
      const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
      if (!d || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      e.preventDefault(); if (mode === 'aim') aim(cam.x + d[0], cam.y + d[1]); else if (shotOf.stickers[chosen]) put(shotOf.stickers[chosen], shotOf.stickers[chosen].x + d[0] / 4, shotOf.stickers[chosen].y + d[1] / 4);
    }, true);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'photo-open'; b.id = 'photoOpen'; b.innerHTML = '<i>&#128247;</i><span>Photo</span>';
    b.onclick = () => { M.unlock(); P.open(); }; document.body.appendChild(b);
  };
  P.menu = function (panel){ const c = panel.querySelector('.chips'); if (!c) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = 'bookBtn'; b.textContent = '\u{1F4F7} Scrapbook'; b.onclick = () => P.book(); c.appendChild(b); };

  function size(){
    const dpr = Math.min(3, root.devicePixelRatio || 1), wide = Math.min(innerWidth, 900) - 16, tall = innerHeight * (innerHeight > innerWidth ? 0.52 : 0.46) / (root.ZooSettings ? root.ZooSettings.big() ** 1.4 : 1);
    const css = Math.min(wide / W, tall / Hh); k = Math.max(2, Math.min(6, 2 * Math.round(css * dpr / 2))); // even: two pixels to a unit
    cv.style.width = Math.floor(W * css) + 'px'; cv.style.height = Math.floor(Hh * css) + 'px';
  }
  P.open = function (){
    if (!H || !H.state() || H.away() || !H.quiet() || P.active()) return;
    H.close(); PP.endDeco(); document.getElementById('toast').classList.remove('on'); el.hidden = false; document.body.classList.add('photo-on'); size(); start(); M.sfx('open');
    aim(H.me.x - W / 2, H.me.y - Hh / 2 - 8); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  };
  P.close = function (){ if (!P.active()) return; cancelAnimationFrame(raf); el.hidden = true; mode = ''; shotOf = look = null; document.body.classList.remove('photo-on'); };
  function loop(now){
    if (!P.active()) return;
    raf = requestAnimationFrame(loop);
    if (root.ZooScenes && ZooScenes.active()) return;
    if (mode === 'aim'){ const p = describe(frameUp()); if (p) P.render(cv, p, k, H.now(), now / 1000); }
    else if (look){ look.frame = shotOf.frame; look.stickers = shotOf.stickers; P.render(cv, look, k, H.now(), EYES, chosen); }
  }
  function start(){
    mode = 'aim'; shotOf = look = null; chosen = -1; saving = false;
    el.querySelector('#phTitle').textContent = H.view() === 'house' ? 'A picture of the house' : 'Drag to aim';
    const t = el.querySelector('#phTools');
    t.innerHTML = `<div class="ph-row"><button class="btn" type="button" id="phMe" aria-pressed="${withMe}"></button><button class="ph-shoot" type="button" id="phShoot" aria-label="Take the picture"></button><button class="btn" type="button" id="phBook">Scrapbook</button></div>`;
    const m = t.querySelector('#phMe'), word = () => { m.textContent = withMe ? 'You: in' : 'You: out'; m.setAttribute('aria-pressed', String(withMe)); }; word();
    m.onclick = () => { withMe = !withMe; word(); };
    t.querySelector('#phBook').onclick = () => { P.close(); P.book(); };
    t.querySelector('#phShoot').onclick = () => {
      const b = frameUp(), p = describe(b); if (!p) return H.toast('Try that again.');
      shotOf = b; look = p; M.sfx('sparkle'); const f = document.createElement('div'); f.className = 'ph-flash'; el.appendChild(f); setTimeout(() => f.remove(), 350); edit();
    };
  }

  // ---------- frames, stickers, a caption ----------
  function edit(){
    mode = 'edit'; chosen = -1;
    el.querySelector('#phTitle').textContent = 'Make it yours';
    const t = el.querySelector('#phTools');
    t.innerHTML = `<div class="ph-strip" id="phFrames" role="group" aria-label="Frames">${D.frames.map(f => `<button type="button" class="chip" data-frame="${f}">${NAMES[f] || f}</button>`).join('')}</div>
      <div class="ph-strip" id="phStickers" role="group" aria-label="Stickers">${D.kinds.map(s => `<button type="button" class="ph-stick" data-stick="${s}" aria-label="Add a ${s}"></button>`).join('')}</div>
      <div class="ph-row small" id="phPick"></div>
      <div class="field"><input id="phCap" maxlength="${D.caption}" placeholder="A caption (optional)" autocomplete="off" aria-label="Caption"></div>
      <div class="ph-row"><button class="btn" type="button" id="phAgain">Take another</button><button class="btn primary" type="button" id="phSave">Keep it</button></div>`;
    t.querySelectorAll('[data-stick]').forEach(b => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(sticker(b.dataset.stick), 0, 0); b.appendChild(c); b.onclick = () => add(b.dataset.stick); });
    const mark = () => t.querySelectorAll('[data-frame]').forEach(b => { const on = b.dataset.frame === shotOf.frame; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    t.querySelectorAll('[data-frame]').forEach(b => b.onclick = () => { shotOf.frame = b.dataset.frame; M.sfx('tap'); mark(); }); shotOf.frame = 'white'; mark();
    t.querySelector('#phAgain').onclick = start; t.querySelector('#phSave').onclick = save; picked();
  }
  function add(kind){
    if (shotOf.stickers.length >= D.stickers) return H.toast('That is as many as one photo can hold.');
    const n = shotOf.stickers.length; shotOf.stickers.push({ k: kind, x: 40 + (n * 37) % 112, y: 32 + (n * 23) % 80, s: 2 }); chosen = n; M.sfx('place'); picked();
  }
  function picked(){
    const r = el.querySelector('#phPick'); if (!r) return; const s = shotOf.stickers[chosen];
    r.innerHTML = s ? '<button class="btn sm" type="button" id="phSize">Change size</button><button class="btn sm warn" type="button" id="phOff">Take off</button>' : `<span class="muted">${shotOf.stickers.length ? 'Tap a sticker on the picture to move it.' : 'Tap a sticker to add it.'}</span>`;
    if (!s) return;
    r.querySelector('#phSize').onclick = () => { s.s = s.s % 3 + 1; M.sfx('tap'); };
    r.querySelector('#phOff').onclick = () => { shotOf.stickers.splice(chosen, 1); chosen = -1; M.sfx('close'); picked(); };
  }
  const put = (s, x, y) => { s.x = clamp(Math.round(x), 0, W); s.y = clamp(Math.round(y), 0, Hh); };
  let grab = null;
  const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * Hh]; };
  function down(e){
    M.unlock(); e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    const [x, y] = spot(e);
    if (mode === 'aim'){ grab = { x, y, cx: cam.x, cy: cam.y }; return; }
    let hit = -1; shotOf.stickers.forEach((s, i) => { const r = Math.max(12, 8 * s.s); if (Math.abs(x - s.x) <= r && Math.abs(y - s.y) <= r) hit = i; });
    chosen = hit; picked(); if (hit >= 0){ const s = shotOf.stickers[hit]; grab = { s, dx: s.x - x, dy: s.y - y }; }
  }
  function move(e){ if (!grab) return; const [x, y] = spot(e); if (grab.s) put(grab.s, x + grab.dx, y + grab.dy); else aim(grab.cx + grab.x - x, grab.cy + grab.y - y); }
  async function save(){
    if (saving) return; saving = true;
    const b = el.querySelector('#phSave'); b.disabled = true;
    shotOf.caption = el.querySelector('#phCap').value;
    let j = null; try { j = await H.api('/api/zoo/photos', shotOf); } catch (e) { H.toast(e.message); }
    saving = false; if (b.isConnected) b.disabled = false;
    if (!j) return;
    H.take(j);
    if (!j.ok){ H.toast(j.error); M.sfx('nope'); return; }
    M.sfx('love'); P.close(); H.toast('In the scrapbook!'); await P.book(); H.events();
  }

  // ---------- the scrapbook ----------
  const day = at => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  P.book = async function (){
    let j; try { j = await H.api('/api/zoo/photos'); } catch (e) { return H.toast(e.message); }
    const e = H.esc, p = H.sheet(`<div class="head"><h2>The scrapbook <span class="muted">${j.photos.length}/${j.max}</span></h2><button class="x" data-close aria-label="Close">&times;</button></div>
      ${j.photos.length ? `<div class="ph-grid">${j.photos.map((x, i) => `<button type="button" class="ph-print" data-photo="${i}"><span data-draw></span><b>${e(x.photo.caption || ' ')}</b><small>${day(x.at)}</small></button>`).join('')}</div>` : '<p class="muted">No photos yet. Take one in the yard or in the house, and it stays just as it was that day.</p>'}
      <div class="chips"><button class="btn primary" type="button" id="phNew">&#128247; Take a photo</button></div>`, 'scrapbook');
    p.querySelector('#phNew').onclick = () => P.open();
    p.querySelectorAll('[data-photo]').forEach(b => { const x = j.photos[+b.dataset.photo], c = document.createElement('canvas'); P.render(c, x.photo, 2, x.at); b.querySelector('[data-draw]').replaceWith(c); b.onclick = () => big(x); });
  };
  function big(x){
    const p = H.sheet(`<div class="head"><button class="btn sm" type="button" id="phBack">Back</button><button class="x" data-close aria-label="Close">&times;</button></div>
      <div class="ph-print one"><canvas id="phBig"></canvas><b>${H.esc(x.photo.caption || ' ')}</b><small>${day(x.at)}</small></div><div class="chips"><button class="btn warn" type="button" id="phRm">Take it out</button></div>`, 'photo');
    P.render(p.querySelector('#phBig'), x.photo, 4, x.at);
    p.querySelector('#phBack').onclick = () => P.book();
    const rm = p.querySelector('#phRm'); let sure = false;
    rm.onclick = async () => { if (!sure){ sure = true; rm.textContent = 'Really? It cannot come back'; return; } rm.disabled = true; try { await H.api('/api/zoo/photos/remove', { id: x.id }); M.sfx('close'); } catch (e) { H.toast(e.message); } P.book(); };
  }
  root.ZooPhoto = P;
})(window);
