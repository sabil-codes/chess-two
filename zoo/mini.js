// The minigames' shared stage: the Games button, the chooser, one full-screen canvas, the bar at the top, sparkles, and
// the card at the end. Each game is its own file (zoo/mini-*.js) and only draws and listens; this file opens it, talks to
// the server and closes it. There is no losing: every game ends when it is played through.
//   ZooMini.init(hooks)        called once by zoo/game.js: {state, act, busy, now, close, toast, resume}
//   ZooMini.open(petId?)       the chooser          ZooMini.start(game, petId?)   straight into one game
//   ZooMini.petButton(panel, petId)   adds "Games" to an animal's card
//   ZooMini.add(id, {name, blurb, tune, pic, make})   a game registers itself; make(api) returns
//     {update(dt), draw(g), down/move/up(x, y, id), key(code), resize(), restart(), done()}, all but draw optional.
//     restart: a cutscene came in between, and the game's tune has just begun again.
// Rewards are decided in zoo/sim.js (the minigames block): this page only says "started" and "finished".
(function (root){
  'use strict';
  const Mi = {}, games = {}, ORDER = ['bath', 'dinner', 'fetch', 'medicine', 'lullaby', 'hide'];
  const Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()); // less movement: the player's choice, or the system's
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let H = null, el = null, cv = null, g = null, run = null, raf = 0, W = 195, Hh = 422, k = 2, dpr = 1, chosen = 0;

  // ---------- drawing help for the games ----------
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (g, c, x, y, rx, ry = rx) => { g.fillStyle = c; for (let j = -Math.ceil(ry); j < ry; j++){ const t = (j + 0.5) / ry; if (Math.abs(t) >= 1) continue; const w = Math.round(rx * Math.sqrt(1 - t * t)); if (w > 0) g.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); } };
  const tone = (h, s, l) => [A.hsl(h, s, Math.min(96, l + 12)), A.hsl(h, s, l), A.hsl((h + 12) % 360, s, Math.max(4, l - 14))];
  // a small shaded, outlined picture from ZooArt's pixel buffer
  function icon(w, h, pal, outline, f){ const b = new A.Buf(w, h); f(b); return A.paint(b, pal, outline); }
  const kept = new Map();
  const keep = (key, f) => { let c = kept.get(key); if (!c){ c = f(); kept.set(key, c); } return c; };
  // food pictures, 16 x 16, in the order of sim.js FOODS; a food added later gets a filled bowl until it has its own
  const FOOD = {
    milk: () => icon(16, 16, { w: tone(45, 60, 92), g: tone(200, 40, 82), c: tone(350, 80, 74) }, '#5b4a5a', b => { b.rect(6, 1, 4, 2, 'c'); b.rect(6, 3, 4, 2, 'g'); b.oval(8, 9.5, 4.4, 5.6, 'w'); b.rect(5, 8, 6, 3, 'c', 1); b.set(6, 6, 'w', 0); }),
    berries: () => icon(16, 16, { b: tone(262, 55, 52), r: tone(338, 75, 58), l: tone(130, 45, 42) }, '#3a2350', b => { b.oval(5.5, 7, 3.2, 3.2, 'b'); b.oval(10.8, 7.5, 3.2, 3.2, 'r'); b.oval(8, 11.4, 3.2, 3.2, 'b'); b.oval(8.5, 2.8, 3, 1.4, 'l'); b.set(4, 6, 'b', 0); b.set(9, 6, 'r', 0); }),
    fruit: () => icon(16, 16, { r: tone(2, 78, 58), l: tone(120, 45, 42), s: tone(25, 45, 32) }, '#5a1f2a', b => { b.oval(6.3, 9, 4, 5, 'r'); b.oval(9.8, 9, 4, 5, 'r'); b.rect(8, 2, 1, 3, 's'); b.oval(11, 2.8, 2.4, 1.3, 'l'); b.rect(5, 6, 1, 2, 'r', 0); }),
    greens: () => icon(16, 16, { g: tone(105, 50, 46), l: tone(85, 60, 66) }, '#27512c', b => { b.oval(5, 7, 4, 4.6, 'g'); b.oval(11, 7, 4, 4.6, 'g'); b.oval(8, 5, 4, 4, 'l'); b.oval(8, 11, 4.4, 3.6, 'g'); b.rect(7, 6, 2, 8, 'l', 0); }),
    fish: () => icon(16, 16, { f: tone(205, 60, 62), b: tone(200, 50, 86), e: '#241a2a' }, '#264a66', b => { b.tri(10, 8, 15, 3, 15, 13, 'f'); b.oval(7, 8, 6, 3.8, 'f'); b.oval(6, 9.6, 4, 1.8, 'b'); b.set(3, 7, 'e'); b.set(8, 5, 'f', 0); }),
    bugs: () => icon(16, 16, { b: tone(20, 60, 44), d: tone(20, 45, 26), y: tone(44, 90, 64) }, '#3b2115', b => { b.oval(8, 9.5, 5, 5, 'b'); b.oval(8, 4.6, 2.8, 2.2, 'd'); b.rect(8, 5, 1, 9, 'd', 1); b.set(5, 8, 'y', 0); b.set(11, 8, 'y', 0); b.set(6, 11, 'y', 0); b.set(10, 11, 'y', 0); b.set(5, 1, 'd'); b.set(11, 1, 'd'); }),
    honey: () => icon(16, 16, { a: tone(40, 92, 58), w: tone(40, 60, 90), l: tone(25, 50, 46) }, '#6b3f17', b => { b.oval(8, 9.5, 5.4, 5.4, 'a'); b.rect(4, 2, 8, 2, 'l'); b.rect(5, 8, 6, 4, 'w', 1); b.rect(7, 9, 2, 2, 'a', 1); }),
    sock: () => icon(16, 16, { s: tone(265, 45, 74), w: tone(330, 60, 82) }, '#4b3a66', b => { b.rect(6, 1, 5, 9, 's', 1); b.oval(6, 11, 4.6, 3, 's'); b.rect(6, 1, 5, 2, 'w', 0); b.rect(6, 5, 5, 1, 'w', 1); b.rect(6, 8, 5, 1, 'w', 1); }),
    bowl: () => icon(16, 16, { b: tone(200, 45, 62), f: tone(28, 60, 58) }, '#2f4a5c', b => { b.oval(8, 7, 5, 3, 'f'); b.oval(8, 10.5, 6, 4, 'b'); }),
  };
  const food = id => keep('food:' + id, FOOD[id] || FOOD.bowl);
  Mi.kit = { px, disc, tone, icon, keep, food, esc, wait, calm };

  // ---------- sparkles over any game ----------
  function burst(x, y, kind = 'spark', n = 8){
    if (!run) return;
    if (calm()) n = Math.min(n, 3);
    for (let i = 0; i < n && run.bits.length < 160; i++){ const a = Math.random() * 6.28, v = 14 + Math.random() * 34; run.bits.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'drop' ? 30 : 14), t: 0, life: 0.6 + Math.random() * 0.7, c: ['#ffd166', '#ffffff', '#ff9fb5', '#bfe7ff'][i % 4] }); }
  }
  function drawBits(dt){
    for (const b of run.bits){
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.kind === 'drop' ? 160 : b.kind === 'heart' || b.kind === 'zzz' ? -16 : 30) * dt; b.vx *= 0.98;
      g.globalAlpha = Math.max(0, Math.min(1, (1 - b.t / b.life) * 1.6));
      if (b.kind === 'heart') g.drawImage(A.icon('happy'), Math.round(b.x - 4), Math.round(b.y - 4));
      else if (b.kind === 'zzz') g.drawImage(A.icon('zzz'), Math.round(b.x - 4), Math.round(b.y - 4));
      else if (b.kind === 'drop') px(g, '#a8e0f7', b.x, b.y, 2, 2);
      else { px(g, b.c, b.x - 1, b.y, 3, 1); px(g, b.c, b.x, b.y - 1, 1, 3); }
    }
    g.globalAlpha = 1; run.bits = run.bits.filter(b => b.t < b.life);
  }

  // ---------- what a game gets ----------
  const called = {};
  function makeApi(pet, seed){
    const api = {
      px, disc, pet, seed, food, burst, rng: Z.rng(seed), calm: calm(),
      get W(){ return W; }, get H(){ return Hh; }, get t(){ return run ? run.t : 0; }, get over(){ return !!(run && run.over); },
      get top(){ return Math.ceil(el.querySelector('.mini-top').getBoundingClientRect().bottom / k) + 2; }, // first free row under the bar
      state: () => H.state(), name: pet.name || Z.kindName(pet),
      hint(text){ const h = el.querySelector('#miniHint'); if (h.textContent !== text) h.textContent = text; },
      progress(v){ el.querySelector('#miniBar').style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; },
      // a sound, at most once every `gap` seconds: a finger scrubbing should not rattle
      sfx(name, gap = 0.05){ const n = performance.now(); if (n - (called[name] || 0) < gap * 1000) return; called[name] = n; M.sfx(name); },
      // an animal, feet at (x, y). s: whole-number size; frame: 0 to 3 (sprites.js), or left out for breathing and blinking
      animal(g, a, x, y, o = {}){
        const s = o.s || 1, t = run ? run.t : 0, i = a.id || 0;
        const fr = o.frame != null ? o.frame : (t + i * 0.7) % 4 < 0.15 ? 2 : Math.floor(t * 1.6 + i) % 2;
        const im = A.look(a.genes, a.stage, fr, false, Math.min(720, 32 * s * k * dpr)), w = 32 * s;
        if (o.shadow !== false){ g.globalAlpha = 0.16; disc(g, '#000', x, y, 9 * s, 2 * s); g.globalAlpha = 1; }
        g.save(); g.translate(Math.round(x), Math.round(y - (api.calm ? 0 : o.hop || 0))); if (o.flip) g.scale(-1, 1); if (o.turn && !api.calm) { g.translate(0, -14 * s); g.rotate(o.turn); g.translate(0, 14 * s); }
        A.put(g, im, -w / 2, -w + (im.hd ? 1.6 * s : s), w); g.restore();
      },
      // for an animal tucked in up to its chin: how many of its own pixels to raise a low-headed one (an otter, a seal), so its
      // face shows. row: where the top of the head should be in the 32 x 32 picture
      lift(a, row){ return keep('top:' + a.id + ':' + a.stage, () => { const d = api.mask(a); let y = 0; while (y < 31){ let n = 0; for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3]) n++; if (n >= 7) break; y++; } return y; }) > row ? kept.get('top:' + a.id + ':' + a.stage) - row : 0; },
      // the dots of a 32 x 32 picture that are the animal (every fourth number is above 0)
      mask: a => root.ZooHD ? root.ZooHD.mask(a.genes, a.stage) : A.animal(a.genes, a.stage, 0, false).getContext('2d').getImageData(0, 0, 32, 32).data,
      // a picture kept until the window changes size, W x H pixels: for backgrounds
      layer(f){ const c = document.createElement('canvas'); c.width = W; c.height = Hh; f(c.getContext('2d')); return c; },
      // a pointing hand, until the player has touched the game once
      hand(g, x, y){ if (run.touched) return; const b = Math.sin(run.t * 5) * 2; g.drawImage(keep('hand', HAND), Math.round(x - 3), Math.round(y + b)); },
      bubble(g, x, y, w, h){ px(g, '#4a3540', x + 1, y - 1, w - 2, h + 2); px(g, '#4a3540', x - 1, y + 1, w + 2, h - 2); px(g, '#fffaf0', x, y, w, h); },
      finish(line){ if (!run.over){ run.over = true; run.line = line || ''; end(run); } },
    };
    return api;
  }
  const HAND = () => { const c = document.createElement('canvas'); c.width = 13; c.height = 15; const g = c.getContext('2d');
    ['..oo.........', '.owwo........', '.owwo........', '.owwo........', '.owwooo......', '.owwowwooo...', 'oowwowwowwoo.', 'owowwwwwwwwwo', 'owwwwwwwwwwwo', '.owwwwwwwwwwo', '.owwwwwwwwwwo', '..owwwwwwwwo.', '...owwwwwwo..', '...oppppppo..', '....oooooo...'].forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') px(g, ch === 'o' ? '#4a3540' : ch === 'p' ? '#ff9fb5' : '#ffffff', x, y); })); return c; };

  // ---------- the page ----------
  Mi.add = (id, def) => { games[id] = Object.assign({ id }, def); };
  const ready = () => ORDER.filter(id => games[id] && Z.MINI && Z.MINI.games[id]);
  Mi.active = () => !!el && !el.hidden;
  Mi.init = function (hooks){
    H = hooks; if (el || !ready().length) return;
    el = document.createElement('div'); el.id = 'mini'; el.hidden = true;
    el.innerHTML = `<canvas id="miniCv" aria-label="Minigame"></canvas>
      <header class="mini-top"><button class="round" id="miniX" type="button" aria-label="Stop playing">&times;</button><div class="mini-info"><b id="miniName"></b><span id="miniHint" role="status"></span><div class="progress"><div id="miniBar"></div></div></div><button class="round" id="miniHow" type="button" aria-label="How to play">?</button></header>
      <div class="mini-sheet" id="miniSheet" hidden><div class="panel" role="dialog" aria-modal="true"></div></div>`;
    document.body.appendChild(el);
    cv = el.querySelector('#miniCv'); g = cv.getContext('2d');
    el.querySelector('#miniX').onclick = () => { M.sfx('close'); Mi.open(chosen); };
    el.querySelector('#miniHow').onclick = () => { if (run && !run.over && root.ZooHow){ M.sfx('open'); root.ZooHow.show(run.id, { pet: run.pet }); } }; // first day
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
    const pass = (name, touch) => e => { if (!run || run.over || !run.game) return; e.preventDefault(); if (touch){ M.unlock(); run.touched = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } const f = run.game[name], [x, y] = at(e); if (f) f(x, y, e.pointerId, e.pointerType); };
    cv.addEventListener('pointerdown', pass('down', true)); cv.addEventListener('pointermove', pass('move')); cv.addEventListener('pointerup', pass('up')); cv.addEventListener('pointercancel', pass('up'));
    addEventListener('keydown', e => {
      if (!Mi.active() || paused()) return;
      if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); if (el.querySelector('#miniSheet').hidden) Mi.open(chosen); else Mi.close(); return; }
      if (run && !run.over && run.game && run.game.key && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key) && e.target.tagName !== 'BUTTON'){ e.preventDefault(); run.touched = true; run.game.key(e.key); }
    }, true);
    addEventListener('resize', () => { if (Mi.active()) size(); });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mini-open'; b.id = 'miniOpen'; b.innerHTML = '<i>&#127880;</i><span>Games</span>';
    b.onclick = () => { M.unlock(); M.sfx('open'); H.close(); Mi.open(); };
    document.body.appendChild(b);
  };
  Mi.petButton = function (panel, id){
    const acts = panel.querySelector('.acts'); if (!acts || !ready().length) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn mini-pet'; b.innerHTML = '<i>&#127880;</i>Games'; b.onclick = () => { M.unlock(); H.close(); Mi.open(id); };
    acts.appendChild(b);
  };
  const paused = () => !!(root.ZooScenes && root.ZooScenes.active() || root.ZooHow && root.ZooHow.active()); // a cutscene is playing over the game
  function size(){
    dpr = Math.min(3, root.devicePixelRatio || 1); const w = root.innerWidth, h = root.innerHeight;
    k = Math.max(2, Math.round(Math.min(w / 190, h / 250))); W = Math.ceil(w / k); Hh = Math.ceil(h / k);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    if (run && run.game && run.game.resize) run.game.resize();
  }
  function sheet(html, cls){ const s = el.querySelector('#miniSheet'), p = s.querySelector('.panel'); s.className = 'mini-sheet ' + (cls || ''); p.innerHTML = html; p.scrollTop = 0; s.hidden = false; return p; }
  function pic(a, size){ if (root.ZooHD) return root.ZooHD.pic(a.genes, a.stage, size, { plain: true }); const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').drawImage(A.animal(a.genes, a.stage, 0, false), 0, 0); c.style.width = c.style.height = size + 'px'; return c; }

  // ---------- choosing ----------
  // who needs this game most: the dirtiest for a bath, the hungriest for dinner, a poorly one for medicine
  function neediest(id){
    const list = H.state().animals.filter(a => a.alive); if (!list.length) return null;
    const score = { bath: a => a.clean, dinner: a => a.food, medicine: a => (a.sick ? -100 : 0) + a.health, lullaby: a => a.stage * 200 + a.joy, fetch: a => (a.food < 10 ? 500 : 0) + a.joy, hide: a => (a.food < 10 ? 500 : 0) + a.joy }[id];
    return list.slice().sort((x, y) => score(x) - score(y))[0];
  }
  Mi.open = function (petId){
    if (!el) return;
    if (run){ M.stop(); H.resume(); } // back from a game: its tune ends, the zoo's returns
    const old = document.getElementById('toast'); if (old) old.classList.remove('on');
    stop(); el.hidden = false; document.body.classList.add('mini-on');
    const S = H.state(), pets = S.animals.filter(a => a.alive); chosen = pets.some(a => a.id === petId) ? petId : 0;
    if (!pets.length){ const p = sheet('<div class="head"><h2>Games</h2><button class="x" data-shut>&times;</button></div><p>There is nobody to play with yet. The rescue board has someone who needs a home.</p>', 'pick'); if (root.ZooPuzzles) root.ZooPuzzles.tabs(p, 0); p.querySelector('[data-shut]').onclick = Mi.close; return; }
    const now = H.now(), today = Z.MINI.cap - (S.mini && S.mini.day === Z.dayOf(now) ? S.mini.hearts : 0);
    const p = sheet(`<div class="head"><h2>Games</h2><button class="x" data-shut aria-label="Close">&times;</button></div>
      <p class="muted" id="miniLeft">${today > 0 ? `Up to ${today} more hearts from games today.` : 'All of today\u2019s game hearts are yours. Playing still makes them happy.'}</p>
      <div class="mini-who" role="group" aria-label="Who plays"><button type="button" data-w="0"><span class="any">?</span><span>Anyone</span></button>${pets.map(a => `<button type="button" data-w="${a.id}"><span data-pic="${a.id}"></span><span>${esc(a.name || Z.kindName(a))}</span></button>`).join('')}</div>
      <div class="mini-games">${ready().map(id => { const d = games[id]; return `<button type="button" class="mini-card" data-g="${id}"><span data-gpic="${id}"></span><b>${esc(Z.MINI.games[id].name)}</b><span class="with" data-with="${id}"></span><span class="pay">${Z.miniPays(S, id, now) ? '&#10084; ' + Z.miniPays(S, id, now) : 'just for fun'}</span></button>`; }).join('')}</div>`, 'pick');
    p.querySelectorAll('[data-pic]').forEach(s => s.replaceWith(pic(pets.find(a => a.id === +s.dataset.pic), 48)));
    p.querySelectorAll('[data-gpic]').forEach(s => { const c = document.createElement('canvas'); c.width = 48; c.height = 32; games[s.dataset.gpic].pic(c.getContext('2d'), Mi.kit); s.replaceWith(c); });
    if (root.ZooPuzzles) root.ZooPuzzles.tabs(p, petId); // puzzles: the second tab, with the word games
    if (root.ZooNeeds) root.ZooNeeds.list(p, pets, 'w', 20);
    const mark = () => { p.querySelectorAll('[data-w]').forEach(b => { const on = +b.dataset.w === chosen; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); p.querySelectorAll('[data-with]').forEach(s => { const a = chosen ? pets.find(x => x.id === chosen) : neediest(s.dataset.with); s.textContent = 'with ' + (a.name || Z.kindName(a)); }); };
    mark();
    p.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { chosen = +b.dataset.w; M.sfx('tap'); mark(); });
    if (chosen){ const b = p.querySelector(`[data-w="${chosen}"]`), row = b.parentNode; row.scrollLeft = b.offsetLeft - row.clientWidth / 2 + 36; }
    p.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { M.unlock(); Mi.start(b.dataset.g, chosen); });
    p.querySelector('[data-shut]').onclick = Mi.close;
  };
  Mi.close = function (){ if (!Mi.active()) return; if (run) M.stop(); stop(); el.hidden = true; document.body.classList.remove('mini-on'); M.sfx('close'); H.resume(); };
  function stop(){ cancelAnimationFrame(raf); if (run && run.game && run.game.done) run.game.done(); run = null; if (g) g.clearRect(0, 0, cv.width, cv.height); }

  Mi.kit.hand = () => keep('hand', HAND); Mi.games = games; // first day: for how-to-play (zoo/first-how.js)
  // the page sends one thing at a time (game.js `busy`): wait for the line to be free, then ask
  async function ask(a){ for (let i = 0; i < 40 && H.busy(); i++) await wait(150); return H.act(a, true); }

  // ---------- playing ----------
  let starting = false;
  Mi.start = async function (id, petId){
    if (!el || !games[id] || starting) return;
    const pet = H.state().animals.find(a => a.alive && a.id === petId) || neediest(id); if (!pet) return Mi.open();
    if (root.ZooHow && root.ZooHow.first(id)) return root.ZooHow.show(id, { pet, play: () => Mi.start(id, petId) }); // first day: how to play, the first time
    starting = true; const r = await ask({ type: 'mini-start', game: id, id: pet.id }); starting = false;
    if (!r) return; // the reason is already on screen as a toast
    stop(); el.hidden = false; document.body.classList.add('mini-on');
    el.querySelector('#miniSheet').hidden = true;
    const def = games[id]; el.querySelector('#miniName').textContent = Z.MINI.games[id].name;
    const me = run = { id, def, pet, round: r.round, t: 0, began: performance.now(), over: false, bits: [], touched: false, game: null, last: performance.now(), scene: false };
    size();
    const api = makeApi(H.state().animals.find(a => a.id === pet.id) || pet, r.seed);
    api.progress(0); api.hint(def.blurb);
    M.stop(); if (def.tune) M.play(def.tune); // silent when the tune is not there
    me.game = def.make(api);
    if (me.game.resize) me.game.resize();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  };
  function loop(now){
    raf = 0; if (!run) return;
    const dt = Math.min(0.05, (now - run.last) / 1000); run.last = now;
    if (paused()) run.scene = true;
    else {
      if (run.scene){ run.scene = false; if (!run.over){ M.stop(); if (run.def.tune) M.play(run.def.tune); if (run.game.restart) run.game.restart(); } }
      run.t += dt;
      if (run.game.update) run.game.update(dt);
      g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
      run.game.draw(g); drawBits(dt);
    }
    raf = requestAnimationFrame(loop);
  }
  // the round is played through: a moment to enjoy it, then the server is told, then the card
  async function end(me){
    M.sfx('sparkle'); el.querySelector('#miniBar').style.width = '100%';
    await wait(Math.max(1500, Z.MINI.games[me.id].min + 500 - (performance.now() - me.began)));
    if (run !== me) return;
    let r = await ask({ type: 'mini-end', round: me.round });
    const mine = () => { const m = H.state().mini; return m && m.open && m.open.round === me.round; };
    if (!r && run === me && mine()){ await wait(2000); r = await ask({ type: 'mini-end', round: me.round }); } // a dropped connection: once more
    if (run !== me) return;
    const a = H.state().animals.find(x => x.id === me.pet.id) || me.pet, name = esc(a.name || Z.kindName(a)), id = me.id;
    const p = sheet(`<div class="mini-done"><div class="pic"></div><h2>${esc(me.line || 'Well played!')}</h2>
      ${r ? `<p class="won">${r.hearts ? `<span class="heart">&#10084;</span> +${r.hearts}` : `${name} loved it`}</p><p class="muted">${r.bonus ? `${name} is happier now.` : 'You have today\u2019s hearts from this one. It counts again tomorrow.'}</p>` : '<p class="muted">That round could not be saved, so it paid no hearts.</p>'}
      <div class="chips"><button class="btn primary" data-again type="button">Play again</button><button class="btn" data-more type="button">Other games</button><button class="btn" data-shut type="button">Done</button></div></div>`, 'end');
    p.querySelector('.pic').appendChild(pic(a, 112));
    if (r) M.sfx('love');
    if (root.ZooVoice) root.ZooVoice.play(a, 'happy', { wait: 0.4 }); // voices
    burst(W / 2, Hh / 3, 'heart', 10);
    p.querySelector('[data-again]').onclick = () => Mi.start(id, me.pet.id);
    p.querySelector('[data-more]').onclick = () => { M.sfx('open'); Mi.open(chosen); };
    p.querySelector('[data-shut]').onclick = Mi.close;
  }
  // for tests: the round that is on, and where a player should touch next, in page pixels (each game's aid())
  Mi.run = () => run;
  Mi.aid = () => { const p = run && !run.over && run.game && run.game.aid ? run.game.aid() : null; return p && [p[0] * k, p[1] * k]; };
  root.ZooMini = Mi;
})(typeof self !== 'undefined' ? self : this);
