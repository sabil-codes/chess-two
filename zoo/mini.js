// The minigames' shared stage: the Games button, the chooser, one full-screen canvas, the bar at the top, sparkles, and
// the card at the end. Each game is its own file (zoo/mini-*.js) and only draws and listens; this file opens it, talks to
// the server and closes it. Every game has 99 levels, one to three stars a level and a best score (s.play in the save, zoo/sim.js). A
// round can be lost; that costs nothing she has, and pays its hearts all the same. After a lost round the next try at that level is a
// little kinder (api.ease, 0 to 3), and the Easy-going switch (api.gentle) means a round is always won.
//   ZooMini.init(hooks)        called once by zoo/game.js: {state, act, busy, now, close, toast, resume}
//   ZooMini.open(petId?)       the chooser          ZooMini.start(game, petId?)   straight into one game
//   ZooMini.petButton(panel, petId)   adds "Games" to an animal's card
//   ZooMini.lobby(game, petId?)   the card before a round: which level, what is new there, what the stars ask for
//   ZooMini.add(id, {blurb, tune, pic, news(level), goals(level), make})   a game registers itself; tune is a name or f(level). make(api)
//     returns {update(dt), draw(g), down/move/up(x, y, id), key(code), keyUp(code), resize(), restart(), done(), bot()}, all but draw optional.
//     restart: a cutscene came in between, and the game's tune has just begun again.
// Everything a game draws lies on one grid of half units: the size of the animals' own dots. Pictures of things are in
// zoo/mini-art.js: kit.art(name), kit.put(g, name, x, y). api.level says how hard. A game calls api.good(x, y) for each thing done well
// (a streak, a rising note, a word now and then), api.miss() to end the streak, and api.finish({won, stars, score, line, tip}) once.
// aid() says where a finger should go now, for the tests and the check in Chrome: each game has a player of its own in there.
// Rewards are decided in zoo/sim.js (the minigames block): this page only says "started" and "finished".
(function (root){
  'use strict';
  const Mi = {}, games = {}, ORDER = ['bath', 'dinner', 'fetch', 'medicine', 'lullaby', 'hide'], slips = {}; // slips: rounds lost in a row, by game and level
  const Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()); // less movement: the player's choice, or the system's
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let H = null, el = null, cv = null, g = null, run = null, raf = 0, W = 195, Hh = 422, k = 2, dpr = 1, chosen = 0;

  // ---------- drawing help for the games ----------
  let U = 0.5; // one dot, in units: half a unit, or the nearest whole number of screen dots to it
  const snap = v => Math.round(v / U) * U;
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(snap(x), snap(y), snap(w), snap(h)); };
  const disc = (g, c, x, y, rx, ry = rx) => { g.fillStyle = c; x = snap(x); y = snap(y); for (let j = -Math.ceil(ry / U); j < ry / U; j++){ const t = (j + 0.5) * U / ry; if (Math.abs(t) >= 1) continue; const w = snap(rx * Math.sqrt(1 - t * t)); if (w > 0) g.fillRect(x - w, y + j * U, w * 2, U); } };
  const kept = new Map();
  const keep = (key, f) => { let c = kept.get(key); if (!c){ c = f(); kept.set(key, c); } return c; };
  // a small picture made once: w x h units, two dots to a unit, drawn by f(g) in units
  const spr = (key, w, h, f) => keep('spr:' + key, () => { const c = document.createElement('canvas'), u = U; c.width = Math.ceil(w * 2); c.height = Math.ceil(h * 2); c.lw = w; c.lh = h; const g = c.getContext('2d'); g.scale(2, 2); U = 0.5; f(g); U = u; return c; });
  const art = id => keep('art:' + id, () => { const [n, list] = root.ZooMiniArt.ART[id], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; c.lw = c.lh = n / 2; root.ZooPuzPics.paintList(list, n).forEach((v, i) => { if (v){ g.fillStyle = v; g.fillRect(i % n, Math.floor(i / n), 1, 1); } }); return c; });
  // the same picture set on n dots instead of its own number, for something that comes in many sizes; still whole dots
  const artAt = (id, n) => keep('art:' + id + ':' + n, () => { const list = root.ZooMiniArt.ART[id][1], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; c.lw = c.lh = n / 2; root.ZooPuzPics.paintList(list, n).forEach((v, i) => { if (v){ g.fillStyle = v; g.fillRect(i % n, Math.floor(i / n), 1, 1); } }); return c; });
  // a picture (its name, or a canvas) with its middle at x, y, w units wide; foot: with its bottom edge at y
  const put = (g, what, x, y, w, foot) => { const c = typeof what === 'string' ? art(what) : what, W = w || c.lw, H = W * c.lh / c.lw; g.drawImage(c, snap(x - W / 2), snap(foot ? y - H : y - H / 2), snap(W), snap(H)); };
  const food = id => art(root.ZooMiniArt.ART[id] ? id : 'bowl'); // a food added later is a filled bowl until it has its own
  function tuft(g, x, y){ px(g, '#5fa556', x, y - 0.5, 0.5, 3.5); px(g, '#8fd07c', x + 0.5, y + 0.5, 0.5, 2.5); px(g, '#5fa556', x + 1.5, y + 1, 0.5, 2); px(g, '#5fa556', x - 1.5, y + 1, 0.5, 2); }
  function flower(g, x, y, c){ px(g, '#5fa556', x, y + 1.5, 0.5, 1.5); px(g, c, x - 1.5, y, 3.5, 1.5); px(g, c, x - 0.5, y - 1, 1.5, 3.5); px(g, '#ffd166', x - 0.5, y, 1.5, 1.5); }
  // a lawn in two greens with tufts and flowers, for the games in the garden
  function lawn(g, rng, W, H){ for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) px(g, (x + y) / 16 % 2 ? '#7cc36a' : '#78bd65', x, y, 16, 16); for (let i = 0; i < W * H / 90; i++) px(g, i % 2 ? '#8ad077' : '#6fb35d', rng() * W, rng() * H, 1, 0.5); for (let i = 0; i < W * H / 420; i++) tuft(g, rng() * W, rng() * H); for (let i = 0; i < W * H / 2400; i++) flower(g, rng() * W, rng() * H, ['#ffffff', '#ff9fb5', '#c9a7ff', '#ffe07a'][i % 4]); }
  const butterfly = (g, x, y, t) => put(g, Math.floor(t * 8) % 2 ? 'butterfly' : 'butterfly2', x, y);
  Mi.kit = { artAt, tuft, flower, lawn, butterfly, px, disc, keep, spr, art, put, food, esc, wait, calm };

  // ---------- sparkles over any game ----------
  function burst(x, y, kind = 'spark', n = 8){
    if (!run) return;
    if (calm()) n = Math.min(n, 3);
    for (let i = 0; i < n && run.bits.length < 160; i++){ const a = Math.random() * 6.28, v = 14 + Math.random() * 34; run.bits.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'drop' ? 30 : 14), t: 0, life: 0.6 + Math.random() * 0.7, c: ['#ffd166', '#ffffff', '#ff9fb5', '#bfe7ff'][i % 4] }); }
  }
  function drawBits(dt){
    for (const b of run.bits){
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.kind === 'drop' || b.kind === 'dot' ? 160 : b.kind === 'leaf' ? 60 : b.kind === 'heart' || b.kind === 'zzz' ? -16 : 30) * dt; b.vx *= 0.98;
      g.globalAlpha = Math.max(0, Math.min(1, (1 - b.t / b.life) * 1.6));
      if (b.kind === 'heart') put(g, HEART(), b.x, b.y);
      else if (b.kind === 'zzz') g.drawImage(A.icon('zzz'), Math.round(b.x - 4), Math.round(b.y - 4));
      else if (b.kind === 'drop'){ px(g, '#7fc8ea', b.x - 0.5, b.y, 2, 1.5); px(g, '#dff6ff', b.x, b.y - 0.5, 1, 1.5); }
      else if (b.kind === 'dot') px(g, b.c, b.x, b.y, b.z, b.z);
      else if (b.kind === 'leaf') px(g, ['#f0a23c', '#e0703c', '#e8c84a', '#8fbf4a'][b.c.charCodeAt(1) % 4], b.x, b.y, 2.5, 1.5);
      else { px(g, b.c, b.x - 1.5, b.y, 3.5, 0.5); px(g, b.c, b.x, b.y - 1.5, 0.5, 3.5); px(g, b.c, b.x - 0.5, b.y - 0.5, 1.5, 1.5); }
    }
    g.globalAlpha = 1; run.bits = run.bits.filter(b => b.t < b.life);
  }
  // dots of these colours, thrown out from a place
  function pop(x, y, colours, n = 10, v = 60){ if (!run) return; if (calm()) n = Math.min(n, 3); for (let i = 0; i < n && run.bits.length < 200; i++){ const a = Math.random() * 6.28, q = v * (0.4 + Math.random() * 0.8); run.bits.push({ kind: 'dot', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * 0.3, t: 0, life: 0.4 + Math.random() * 0.5, c: colours[i % colours.length], z: 1 + Math.floor(Math.random() * 3) * 0.5 }); } }
  const HEART = () => spr('heart', 8, 7.5, g => { for (const [c, d] of [['#a8325c', 0], ['#ff5d8f', 0.5]]){ px(g, c, 1 + d, d, 2 - d, 1); px(g, c, 5, d, 2 - d, 1); px(g, c, 0.5 + d / 2, 0.5 + d / 2, 3.5 - d / 2, 3); px(g, c, 4, 0.5 + d / 2, 3.5 - d, 3); for (let i = 0; i < 7; i++) px(g, c, 0.5 + d + i * 0.5, 3 + i * 0.5, 7 - d * 2 - i, 1); } px(g, '#ffd0dc', 1.5, 1.5, 1, 1); });
  // words that rise from where something happened, sharp at any size
  const PRAISE = ['Nice!', 'Lovely!', 'So good!', 'Wow!', 'Amazing!'], SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5'];
  const big = () => root.ZooSettings && root.ZooSettings.big ? root.ZooSettings.big() : 1;
  function words(g, text, x, y, size, c = '#4a3540'){ g.font = `800 ${size}px Geist, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#fffaf0'; g.lineWidth = size * 0.34; g.strokeText(text, x, y); g.fillStyle = c; g.fillText(text, x, y); }
  function drawSays(dt){
    for (const o of run.says){ o.t += dt; const q = o.t / o.life, up = calm() ? 0 : o.banner ? 0 : 12 * (1 - (1 - q) * (1 - q)); g.globalAlpha = Math.max(0, Math.min(1, o.t * 12, (1 - q) * 4)); g.font = `800 ${o.size}px Geist, system-ui, sans-serif`; const half = Math.min(W / 2 - 2, g.measureText(o.text).width / 2 + 4); words(g, o.text, Math.max(half, Math.min(W - half, o.x)), o.y - up, o.size * (calm() ? 1 : 1 + Math.max(0, 0.12 - o.t) * 3), o.c); }
    g.globalAlpha = 1; run.says = run.says.filter(o => o.t < o.life);
  }
  Mi.kit.words = words;

  // ---------- what a game gets ----------
  const called = {};
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
  // a sound that may not be there yet: its own name when ZooMusic.knows it, else the nearest of the old ones
  const NEAR = { merge: 'place', bigmerge: 'better', drop: 'step', kick: 'splash', danger: 'nope', sizzle: 'step', ding: 'coin', burnt: 'meh', serve: 'yum', doorbell: 'open', angry: 'nope', pickup: 'coin', throw: 'open', bounce: 'step', caught: 'love', inhole: 'sparkle', exam: 'tap', cure: 'better', wrong: 'nope', spotted: 'nope', huh: 'meh', squeak: 'play', hidein: 'step', win: 'sparkle', lose: 'meh', starup: 'coin', card: 'open', talk: 'step' };
  const sound = n => { M.sfx(M.knows && M.knows(n) ? n : NEAR[n] || n); };
  function makeApi(pet, seed, level){
    const api = {
      px, disc, pet, seed, food, burst, pop, rng: Z.rng(seed), calm: calm(),
      level, course: Z.rng(hash('level:' + run.id + ':' + level)), gentle: gentle(), ease: gentle() ? 3 : Math.min(3, slips[run.id + level] || 0), // course: chance that is the same every time this level is played
      shake(n = 2){ if (!calm()) run.shake = Math.max(run.shake, n); }, hold(s){ if (!calm()) run.hold = Math.max(run.hold, s); }, // a jolt of the picture; a breath in which nothing moves
      get W(){ return W; }, get H(){ return Hh; }, get t(){ return run ? run.t : 0; }, get over(){ return !!(run && run.over); },
      get top(){ return Math.ceil(el.querySelector('.mini-top').getBoundingClientRect().bottom / k) + 2; }, // first free row under the bar
      art, put, spr, big: big(), rounds: (H.state().stats || {})['mini:' + run.id] || 0, // how often she has played this one through
      say(text, x, y, o = {}){ if (!run) return; run.says = run.says.filter(q => Math.abs(q.y - y) > 13 || q.banner); run.says.push({ text, x, y, t: 0, life: o.life || 1.1, size: (o.size || 9) * big(), c: o.c || '#4a3540', banner: o.banner }); },
      // something done well: a note a step higher each time, and a word every few
      good(x, y, word){ if (api.gap && run.t - (run.did || 0) > api.gap) run.streak = 0; run.did = run.t; const n = ++run.streak; run.best = Math.max(run.best, n); if (M.note) M.note(SCALE[Math.min(SCALE.length - 1, (n - 1) % 10)], 0.4, 0.07); if (word) api.say(word, x, y, { c: '#c2476f' }); else if (n >= 3 && n % 3 === 0) api.say(n % 6 ? n + ' in a row!' : PRAISE[(n / 6 - 1) % PRAISE.length], x, y, { c: '#c2476f' }); if (n % 5 === 0) api.giggle(); return n; },
      miss(){ run.streak = 0; }, gap: 0, // gap: a streak also ends after this many seconds
      get streak(){ return run ? run.streak : 0; }, keep(n){ run.best = Math.max(run.best, n); }, // keep: a streak the game counts itself
      giggle(who = pet){ const n = performance.now(); if (root.ZooVoice && n - (called.giggle || 0) > 3500){ called.giggle = n; root.ZooVoice.play(who, 'happy'); } },
      // her other animals, in an order of their own each round
      others(){ const l = H.state().animals.filter(a => a.alive && a.id !== pet.id).map(a => [api.rng(), a]); return l.sort((a, b) => a[0] - b[0]).map(q => q[1]); },
      // another of her animals that drops by, or null when there is nobody else
      guest(){ const l = H.state().animals.filter(a => a.alive && a.id !== pet.id); return l.length ? l[Math.floor(api.rng() * l.length)] : null; },
      state: () => H.state(), name: pet.name || Z.kindName(pet),
      hint(text){ const h = el.querySelector('#miniHint'); if (h.textContent !== text) h.textContent = text; },
      progress(v){ el.querySelector('#miniBar').style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; },
      // a sound, at most once every `gap` seconds: a finger scrubbing should not rattle
      sfx(name, gap = 0.05){ const n = performance.now(); if (n - (called[name] || 0) < gap * 1000) return; called[name] = n; sound(name); },
      // an animal, feet at (x, y). s: whole-number size; frame: 0 to 3 (sprites.js), or left out for breathing and blinking; mood: its face (zoo/hd-face.js)
      animal(g, a, x, y, o = {}){
        const s = o.s || 1, t = run ? run.t : 0, i = a.id || 0;
        const fr = o.frame != null ? o.frame : (t + i * 0.7) % 4 < 0.15 ? 2 : Math.floor(t * 1.6 + i) % 2;
        const im = A.look(a.genes, a.stage, fr, false, Math.min(720, 32 * s * k * dpr), o.mood), w = 32 * s;
        if (o.shadow !== false){ g.globalAlpha = 0.16; disc(g, '#000', x, y, 9 * s, 2 * s); g.globalAlpha = 1; }
        g.save(); g.translate(snap(x), snap(y - (api.calm ? 0 : o.hop || 0))); if (o.flip) g.scale(-1, 1); if (o.sq && !api.calm) g.scale(1 + o.sq, 1 - o.sq); if (o.turn && !api.calm) { g.translate(0, -14 * s); g.rotate(o.turn); g.translate(0, 14 * s); }
        A.put(g, im, -w / 2, -w + (im.hd ? 1.6 * s : s), w); g.restore();
      },
      // for an animal tucked in up to its chin: how many of its own pixels to raise a low-headed one (an otter, a seal), so its
      // face shows. row: where the top of the head should be in the 32 x 32 picture
      lift(a, row){ return keep('top:' + a.id + ':' + a.stage, () => { const d = api.mask(a); let y = 0; while (y < 31){ let n = 0; for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3]) n++; if (n >= 7) break; y++; } return y; }) > row ? kept.get('top:' + a.id + ':' + a.stage) - row : 0; },
      // the dots of a 32 x 32 picture that are the animal (every fourth number is above 0)
      mask: a => root.ZooHD ? root.ZooHD.mask(a.genes, a.stage) : A.animal(a.genes, a.stage, 0, false).getContext('2d').getImageData(0, 0, 32, 32).data,
      // a picture kept until the window changes size, as large as the stage: for backgrounds. lay(g, it) puts it down
      layer(f){ const c = document.createElement('canvas'), g = c.getContext('2d'), u = U; c.width = W * 2; c.height = Hh * 2; c.lw = W; c.lh = Hh; g.scale(2, 2); U = 0.5; f(g); U = u; return c; },
      lay(g, c){ g.drawImage(c, 0, 0, c.lw, c.lh); },
      // a pointing hand, until the player has touched the game once
      hand(g, x, y){ if (run.touched) return; const b = Math.sin(run.t * 5) * 2; g.drawImage(keep('hand', HAND), snap(x - 3), snap(y + b)); },
      bubble(g, x, y, w, h){ px(g, '#4a3540', x + 1.5, y - 0.5, w - 3, h + 1); px(g, '#4a3540', x + 0.5, y, w - 1, h); px(g, '#4a3540', x, y + 0.5, w, h - 1); px(g, '#4a3540', x - 0.5, y + 1.5, w + 1, h - 3); px(g, '#fffaf0', x + 1.5, y, w - 3, h); px(g, '#fffaf0', x + 0.5, y + 0.5, w - 1, h - 1); px(g, '#fffaf0', x, y + 1.5, w, h - 3); px(g, '#eadfd0', x + 1.5, y + h - 1, w - 3, 1); },
      // o: {won, stars 0 to 3, score, line, tip}. tip: one thing to try, for a lost round
      finish(o){ if (run.over) return; run.over = true; const won = !!(o.won || api.gentle), stars = won ? api.gentle ? 1 : Math.max(1, Math.min(3, Math.floor(o.stars || 1))) : 0; run.end = { won, stars, score: Math.max(0, Math.round(o.score || 0)), line: o.line || '', tip: o.tip || '' }; end(run); },
    };
    return api;
  }
  const HAND = () => { const c = document.createElement('canvas'); c.width = 13; c.height = 15; const g = c.getContext('2d');
    ['..oo.........', '.owwo........', '.owwo........', '.owwo........', '.owwooo......', '.owwowwooo...', 'oowwowwowwoo.', 'owowwwwwwwwwo', 'owwwwwwwwwwwo', '.owwwwwwwwwwo', '.owwwwwwwwwwo', '..owwwwwwwwo.', '...owwwwwwo..', '...oppppppo..', '....oooooo...'].forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') px(g, ch === 'o' ? '#4a3540' : ch === 'p' ? '#ff9fb5' : '#ffffff', x, y); })); return c; };

  // ---------- the page ----------
  const gentle = () => !!(H && H.state().play && H.state().play.gentle), best = id => Z.playOf(H.state(), id), sum = l => l.reduce((a, b) => a + b, 0);
  const starRow = n => `<span class="mini-stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">&#9733;</i>`).join('')}</span>`;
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
      if (run && !run.over && run.game && run.game.key && (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key) || run.game.keys && run.game.keys.includes(e.key.toLowerCase()) && !e.ctrlKey && !e.metaKey && !e.altKey) && e.target.tagName !== 'BUTTON'){ e.preventDefault(); run.touched = true; run.game.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, e.repeat); }
    }, true);
    addEventListener('keyup', e => { if (Mi.active() && run && !run.over && run.game && run.game.keyUp) run.game.keyUp(e.key.length === 1 ? e.key.toLowerCase() : e.key); }, true);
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
  function pic(a, size, mood){ if (root.ZooHD) return root.ZooHD.pic(a.genes, a.stage, size, { plain: !mood, mood: mood || (root.ZooFeel ? root.ZooFeel.face(a) : 'happy') }); const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').drawImage(A.animal(a.genes, a.stage, 0, false), 0, 0); c.style.width = c.style.height = size + 'px'; return c; }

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
      ${easySwitch()}
      <div class="mini-who" role="group" aria-label="Who plays"><button type="button" data-w="0"><span class="any">?</span><span>Anyone</span></button>${pets.map(a => `<button type="button" data-w="${a.id}"><span data-pic="${a.id}"></span><span>${esc(a.name || Z.kindName(a))}</span></button>`).join('')}</div>
      <div class="mini-games">${ready().map(id => { const d = games[id]; return `<button type="button" class="mini-card" data-g="${id}"><span data-gpic="${id}"></span><b>${esc(Z.MINI.games[id].name)}</b><span class="lvl">Level ${best(id).lv} &middot; &#9733; ${sum(best(id).stars)}</span><span class="with" data-with="${id}"></span><span class="pay">${Z.miniPays(S, id, now) ? '&#10084; ' + Z.miniPays(S, id, now) : 'just for fun'}</span></button>`; }).join('')}</div>`, 'pick');
    p.querySelectorAll('[data-pic]').forEach(s => s.replaceWith(pic(pets.find(a => a.id === +s.dataset.pic), 48)));
    p.querySelectorAll('[data-gpic]').forEach(s => { const c = document.createElement('canvas'); Mi.picture(s.dataset.gpic, c); s.replaceWith(c); });
    if (root.ZooPuzzles) root.ZooPuzzles.tabs(p, petId); // puzzles: the second tab, with the word games
    if (root.ZooNeeds) root.ZooNeeds.list(p, pets, 'w', 20);
    const mark = () => { p.querySelectorAll('[data-w]').forEach(b => { const on = +b.dataset.w === chosen; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); p.querySelectorAll('[data-with]').forEach(s => { const a = chosen ? pets.find(x => x.id === chosen) : neediest(s.dataset.with); s.textContent = 'with ' + (a.name || Z.kindName(a)); }); };
    mark();
    p.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { chosen = +b.dataset.w; M.sfx('tap'); mark(); });
    if (chosen){ const b = p.querySelector(`[data-w="${chosen}"]`), row = b.parentNode; row.scrollLeft = b.offsetLeft - row.clientWidth / 2 + 36; }
    easyTap(p); p.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { M.unlock(); M.sfx('open'); Mi.lobby(b.dataset.g, chosen); });
    p.querySelector('[data-shut]').onclick = Mi.close;
  };
  const easySwitch = () => `<button type="button" class="mini-easy" data-easy role="switch" aria-checked="${gentle()}"><span class="knob"></span><span><b>Easy-going</b><small>${gentle() ? 'No round can be lost. One star each.' : 'Off: rounds can be lost, and up to three stars.'}</small></span></button>`;
  function easyTap(p, after){ const b = p.querySelector('[data-easy]'); b.onclick = async () => { b.disabled = true; M.sfx('tap'); await ask({ type: 'mini-gentle', on: !gentle() }); if (!b.isConnected) return; b.outerHTML = easySwitch(); easyTap(p, after); if (after) after(); }; }
  // the card before a round: which level, what is new there and what the stars ask for
  Mi.lobby = function (id, petId, at){
    if (!el || !games[id]) return; if (run) M.stop(); stop(); el.hidden = false; document.body.classList.add('mini-on'); el.querySelector('#miniName').textContent = Z.MINI.games[id].name; el.querySelector('#miniHint').textContent = '';
    const d = games[id], b = best(id), pet = H.state().animals.find(a => a.alive && a.id === petId) || neediest(id); if (!pet) return Mi.open(); let level = Math.max(1, Math.min(b.lv, at || b.lv));
    const p = sheet(`<div class="head"><h2>${esc(Z.MINI.games[id].name)}</h2><button class="x" data-back aria-label="Back to the games">&times;</button></div><div class="mini-lobby"><div class="face"></div>
      <div class="mini-lv"><button type="button" class="round" data-d="-1" aria-label="The level before">&#8249;</button><div><b data-lv></b><span data-st></span></div><button type="button" class="round" data-d="1" aria-label="The next level">&#8250;</button></div><p data-news></p><ul data-goals></ul>${easySwitch()}
      <div class="chips"><button class="btn primary" data-go type="button">Play</button><button class="btn" data-how type="button">How to play</button></div></div>`, 'pick');
    p.querySelector('.face').appendChild(pic(pet, 96)); const q = s => p.querySelector(s);
    const show = () => { q('[data-lv]').textContent = 'Level ' + level; q('[data-st]').innerHTML = starRow(b.stars[level - 1] || 0) + (b.best[level - 1] ? ' best ' + b.best[level - 1].toLocaleString('en') : ''); q('[data-news]').textContent = d.news ? d.news(level) : ''; q('[data-goals]').innerHTML = gentle() ? '<li>&#9733; Play it to the end</li>' : (d.goals ? d.goals(level) : []).map((t, i) => `<li>${'&#9733;'.repeat(i + 1)} ${esc(t)}</li>`).join(''); q('[data-d="-1"]').disabled = level <= 1; q('[data-d="1"]').disabled = level >= b.lv; };
    show(); easyTap(p, show); p.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { level = Math.max(1, Math.min(b.lv, level + +x.dataset.d)); M.sfx('tap'); show(); });
    q('[data-back]').onclick = () => { M.sfx('close'); Mi.open(chosen); }; q('[data-go]').onclick = () => { M.unlock(); Mi.start(id, pet.id, level); }; q('[data-how]').onclick = () => { if (root.ZooHow) root.ZooHow.show(id, { pet }); };
  };
  Mi.close = function (){ if (!Mi.active()) return; if (run) M.stop(); stop(); el.hidden = true; document.body.classList.remove('mini-on'); M.sfx('close'); H.resume(); };
  function stop(){ cancelAnimationFrame(raf); if (run && run.game && run.game.done) run.game.done(); run = null; if (g) g.clearRect(0, 0, cv.width, cv.height); }

  // a game's small picture, 48 x 32 units, on this canvas
  Mi.picture = (id, c) => { c.width = 96; c.height = 64; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(2, 2); games[id].pic(g, Mi.kit); };
  Mi.kit.hand = () => keep('hand', HAND); Mi.games = games; // first day: for how-to-play (zoo/first-how.js)
  // the page sends one thing at a time (game.js `busy`): wait for the line to be free, then ask
  async function ask(a){ for (let i = 0; i < 40 && H.busy(); i++) await wait(150); return H.act(a, true); }

  // ---------- playing ----------
  let starting = false;
  Mi.start = async function (id, petId, at){
    if (!el || !games[id] || starting) return;
    const pet = H.state().animals.find(a => a.alive && a.id === petId) || neediest(id); if (!pet) return Mi.open();
    if (root.ZooHow && root.ZooHow.first(id)) return root.ZooHow.show(id, { pet, play: () => Mi.start(id, petId, at) }); // first day: how to play, the first time
    starting = true; const r = await ask({ type: 'mini-start', game: id, id: pet.id }); starting = false;
    if (!r) return; // the reason is already on screen as a toast
    stop(); el.hidden = false; document.body.classList.add('mini-on');
    el.querySelector('#miniSheet').hidden = true;
    const def = games[id]; const lv = best(id).lv, level = Math.max(1, Math.min(lv, at || lv));
    el.querySelector('#miniName').textContent = Z.MINI.games[id].name + ', level ' + level;
    const me = run = { id, def, pet, round: r.round, t: 0, began: performance.now(), over: false, level, shake: 0, hold: 0, end: null, bits: [], says: [], streak: 0, best: 0, touched: false, game: null, last: performance.now(), scene: false };
    size();
    const api = makeApi(H.state().animals.find(a => a.id === pet.id) || pet, r.seed, level);
    api.progress(0); api.hint(def.blurb);
    me.tune = typeof def.tune === 'function' ? def.tune(level) : def.tune; M.stop(); if (me.tune) M.play(me.tune); // silent when the tune is not there
    me.game = def.make(api);
    if (me.game.resize) me.game.resize();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  };
  function loop(now){
    raf = 0; if (!run) return;
    const dt = Math.min(0.05, (now - run.last) / 1000); run.last = now;
    if (paused()) run.scene = true;
    else {
      if (run.scene){ run.scene = false; if (!run.over){ M.stop(); if (run.tune) M.play(run.tune); if (run.game.restart) run.game.restart(); } }
      if (run.hold > 0) run.hold -= dt; else { run.t += dt; if (run.game.update) run.game.update(dt); }
      run.shake = Math.max(0, run.shake - dt * 14);
      g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
      U = Math.max(1, Math.round(k * dpr / 2)) / (k * dpr); if (run.shake > 0.3) g.translate(snap(Math.sin(run.last * 0.09) * run.shake), snap(Math.cos(run.last * 0.11) * run.shake)); run.game.draw(g); drawBits(dt); drawSays(dt); U = 0.5;
    }
    raf = requestAnimationFrame(loop);
  }
  // the round is played through: a moment to enjoy it, then the server is told, then the card
  async function end(me){
    const e = me.end, slip = me.id + me.level; if (e.won) delete slips[slip]; else slips[slip] = (slips[slip] || 0) + 1; sound(e.won ? 'win' : 'lose'); el.querySelector('#miniBar').style.width = '100%';
    await wait(Math.max(1500, Z.MINI.games[me.id].min + 500 - (performance.now() - me.began)));
    if (run !== me) return;
    let r = await ask({ type: 'mini-end', round: me.round, level: me.level, stars: e.stars, score: e.score });
    const mine = () => { const m = H.state().mini; return m && m.open && m.open.round === me.round; };
    if (!r && run === me && mine()){ await wait(2000); r = await ask({ type: 'mini-end', round: me.round, level: me.level, stars: e.stars, score: e.score }); } // a dropped connection: once more
    if (run !== me) return;
    const a = H.state().animals.find(x => x.id === me.pet.id) || me.pet, name = esc(a.name || Z.kindName(a)), id = me.id;
    const next = e.won && best(id).lv > me.level, helped = !e.won && !gentle() && (slips[slip] || 0) <= 3;
    const p = sheet(`<div class="mini-done"><div class="pic"></div><h2>${esc(e.line || (e.won ? 'Well played!' : 'So close!'))}</h2>${starRow(e.stars)}
      <p class="score">Level ${me.level} &middot; <b>${e.score.toLocaleString('en')}</b>${r && r.record ? ' <em>New best!</em>' : r && r.best > e.score ? ` <small>best ${r.best.toLocaleString('en')}</small>` : ''}</p>
      ${!e.won ? `<p class="muted">${esc(e.tip || 'Nothing is lost.')}${helped ? ' The next try is a little kinder.' : ''}</p>` : ''}
      ${r ? `<p class="won">${r.hearts ? `<span class="heart">&#10084;</span> +${r.hearts}` : `${name} loved it`}</p>` : '<p class="muted">That round could not be saved, so it paid no hearts.</p>'}
      <div class="chips">${next ? '<button class="btn primary" data-next type="button">Next level</button>' : ''}<button class="btn ${next ? '' : 'primary'}" data-again type="button">${e.won ? 'Play again' : 'Try again'}</button><button class="btn" data-more type="button">Other games</button><button class="btn" data-shut type="button">Done</button></div></div>`, 'end');
    if (root.ZooFeel) root.ZooFeel.played(a, e.won, e.stars, id); // feelings
    p.querySelector('.pic').appendChild(pic(a, 112, !e.won ? { showoff: 'embarrassed', brave: 'determined', shy: 'shy', clingy: 'touched' }[a.nature] || 'annoyed' : e.stars >= 3 ? 'joyful' : 'proud'));
    if (e.stars) [0, 1, 2].slice(0, e.stars).forEach(i => setTimeout(() => sound('starup'), 250 + i * 220));
    if (root.ZooVoice) root.ZooVoice.play(a, e.won ? 'happy' : 'hello', { wait: 0.4 }); // voices
    if (e.won) burst(W / 2, Hh / 3, 'heart', 10);
    p.querySelector('[data-again]').onclick = () => Mi.start(id, me.pet.id, me.level);
    if (next) p.querySelector('[data-next]').onclick = () => Mi.start(id, me.pet.id, me.level + 1);
    p.querySelector('[data-more]').onclick = () => { M.sfx('open'); Mi.open(chosen); };
    p.querySelector('[data-shut]').onclick = Mi.close;
  }
  // for tests: the round that is on, and where a player should touch next, in page pixels (each game's aid())
  Mi.run = () => run; Mi._cv = () => cv;
  Mi.aid = () => { const p = run && !run.over && run.game && run.game.aid ? run.game.aid() : null; return p && [p[0] * k, p[1] * k, p[2] === true]; }; // a third value: keep the finger down there
  root.ZooMini = Mi;
})(typeof self !== 'undefined' ? self : this);
