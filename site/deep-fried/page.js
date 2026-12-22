// site/deep-fried/page.js: the page around Deep Fried Chess: the menu, the loop, the input, the sound cues and everything
// written over the picture. The rules are rules.js, the pictures are the other files (README.md). Nothing here is rated,
// saved on the server or sent anywhere. Low graphics (C2LITE) or no WebGL: flat.js draws the board, and the rest stays.
// window.DFPage is for tests and for filming: { D, start(opts), step(dt), at(x, y, z): where a spot is on the stage, film: true stops the clock and the speakers, log, big: true shows the fighters large }
;(function () {
  'use strict';
  const $ = s => document.querySelector(s), R = window.DFRules, L = window.DFLore, E = window.ChessTwoEngine, AI = window.ChessTwoAI, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let gl = $('#gl'); const stage = $('#stage'), flatCv = $('#flat'), hud = $('#hud'), A = window.DFPage = { D: null, film: false, log: [], errors: [], t: 0 };
  const store = { get: (k, d) => { try { const v = localStorage.getItem('df-' + k); return v === null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('df-' + k, v); } catch (e) {} } };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, q0 = new URLSearchParams(location.search);
  const O = { mode: store.get('mode', 'cpu'), side: 'w', level: store.get('level', 'normal'), kitw: store.get('kitw', 'montage'), kitb: store.get('kitb', 'quant'), era: 0, vol: +store.get('vol', 60), calm: store.get('calm', still() ? '1' : '0') === '1', auto: store.get('auto', '0') === '1', speak: store.get('speak', '1') === '1' };
  let D = null, G3 = null, flat = null, SC = null, pics = [], gun = false, sel = null, drag = null, hover = null, box = {}, going = false, loading = null, over = 0;

  // ---------- sound ----------
  let ac = null, snd = null;
  function wake() { if (A.film) return; if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); snd = DFSound.create(ac); snd.volume(O.vol / 100); } if (ac.state !== 'running' && ac.resume) ac.resume().catch(() => {}); }
  const sfx = (n, o) => { if (A.film) { A.log.push({ t: A.t, n, o: o || {} }); return; } if (snd && ac.state === 'running' && O.vol > 0) snd.play(n, o); };
  const song = id => { if (A.film) A.log.push({ t: A.t, music: id }); else if (snd) snd.music(id); };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); if (document.hidden) hush(); }); addEventListener('pagehide', () => { hush(); if (ac) ac.close().catch(() => {}); ac = snd = null; });
  const hush = () => { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} };
  function shout(text, rate, pitch) { if (A.film || !O.speak || !O.vol || !window.speechSynthesis) return; try { if (speechSynthesis.speaking) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.toLowerCase()); u.rate = rate || 1.15; u.pitch = pitch === undefined ? .35 : pitch; u.volume = Math.min(1, O.vol / 80); speechSynthesis.speak(u); } catch (e) {} }

  // ---------- words over the picture ----------
  const calls = [], pops = []; let toastT = 0, tickX = 0, tickW = 1, loreT = 6, loreI = Math.floor(Math.random() * 9), hitT = 0;
  function call(text, small, l, say) { const n = document.createElement('div'); n.innerHTML = `<span>${esc(text)}</span>${small ? `<small>${esc(small)}</small>` : ''}`; const box = $('#call'); while (calls.length) calls.pop().n.remove(); box.append(n); calls.push({ n, t: 0, l: l || 1.5, r: (Math.random() - .5) * (O.calm ? 0 : 7) }); if (say !== false) shout(text); }
  function feed(text, c) { const li = document.createElement('li'); li.textContent = text; if (c) li.className = c; const f = $('#feed'); f.append(li); while (f.children.length > 9) f.firstChild.remove(); }
  function pop(i) { if (!pics.length || window.C2LITE || O.calm && Math.random() < .6) return; if (pops.length > 1) pops.shift().n.remove(); const n = new Image(); n.alt = ''; n.src = pics[(i === undefined ? Math.floor(Math.random() * 99) : i) % pics.length]; const b = box.board; n.style.left = (b.x + (Math.random() < .5 ? .03 : .72) * b.w + Math.random() * .05 * b.w) + 'px'; n.style.top = (b.y + b.h * (.16 + Math.random() * .3)) + 'px'; $('#pops').append(n); pops.push({ n, t: 0, r: (Math.random() - .5) * 26 }); }
  function toast(t) { $('#toast').textContent = t; toastT = 1.8; }
  function words(dt) {
    for (let i = calls.length - 1; i >= 0; i--) { const c = calls[i]; c.t += dt; if (c.t > c.l) { c.n.remove(); calls.splice(i, 1); continue; } const z = O.calm ? 1 : 1 + .9 * Math.max(0, 1 - c.t * 7) + .02 * Math.sin(c.t * 9); c.n.style.transform = `rotate(${c.r}deg) scale(${z})`; c.n.style.opacity = Math.min(1, (c.l - c.t) * 5); }
    for (let i = pops.length - 1; i >= 0; i--) { const c = pops[i]; c.t += dt; if (c.t > 1.9) { c.n.remove(); pops.splice(i, 1); continue; } c.n.style.transform = `rotate(${c.r + (O.calm ? 0 : Math.sin(c.t * 21) * 2.5)}deg) scale(${Math.min(1, c.t * 9) * (c.t > 1.7 ? Math.max(0, (1.9 - c.t) * 5) : 1)})`; }
    toastT -= dt; $('#toast').style.opacity = Math.max(0, Math.min(1, toastT * 4)); hitT = Math.max(0, hitT - dt * 5); $('#hitx').style.opacity = hitT;
    const s = $('#tick span'); tickX += dt * 62; if (!s.textContent || tickX > tickW) { const l = L.ERA[R.ERAS[Math.max(0, D.era)].id].lines.concat(L.GENERAL), i = Math.floor(Math.random() * l.length); s.textContent = [0, 1, 2, 3].map(k => l[(i + k * 5) % l.length]).join('   ///   '); tickX = 0; tickW = s.scrollWidth; } s.style.transform = `translateX(${-tickX}px)`;
    if ((loreT -= dt) <= 0) { loreT = 11; const l = L.ERA[R.ERAS[Math.max(0, D.era)].id].lines; feed(l[loreI++ % l.length], 'lore'); }
  }
  const who = s => D.mode === 'cpu' ? s === D.side ? 'You' : 'Computer' : s === 'w' ? 'White' : 'Black', nm = p => (p.side === 'w' ? 'White ' : 'Black ') + R.NAME[p.type], pick = l => l[Math.floor(Math.random() * l.length)];

  // ---------- where things go ----------
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight, tall = w / h < 1.05, big = !!(G3 && G3.side && (G3.side.big || A.big)), low = !G3; if (!w || !h) return; box.w = w; box.h = h; box.tall = tall;
    if (tall) { const s = low ? 0 : Math.round(h * .2), foot = 118; box.sideR = { x: 0, y: 0, w, h: s }; box.board = { x: 0, y: s, w, h: h - s - foot }; box.dom = { x: 0, y: h - foot, w, h: foot - 24 }; }
    else { const s = Math.round(Math.max(270, Math.min(w * .27, 460))); box.board = { x: 0, y: 0, w: w - s, h: h - 24 }; box.sideR = { x: w - s, y: 0, w: s, h: low ? 0 : Math.round((h - 24) * .52) }; box.dom = { x: w - s, y: box.sideR.h, w: s, h: h - 24 - box.sideR.h }; }
    box.show = big ? { side: tall ? { x: 0, y: 0, w, h: Math.round((h - 118) * .62) } : { x: 0, y: 0, w: Math.round(w * .68), h: h - 24 }, board: tall ? { x: 0, y: Math.round((h - 118) * .62), w, h: Math.round((h - 118) * .38) } : { x: Math.round(w * .68), y: 0, w: w - Math.round(w * .68), h: Math.round((h - 24) * .52) } } : { side: box.sideR, board: box.board };
    const at = (e, o) => { for (const k in o) e.style[k] = o[k] === null ? '' : o[k] + 'px'; }, sd = box.show.side, b = box.show.board, dm = big && !tall ? { x: b.x, y: b.h, w: b.w, h: h - 24 - b.h } : box.dom;
    at($('#side-head'), { left: sd.x, top: sd.y, width: sd.w }); $('#side-head').hidden = low || tall && !!D.contest; at($('#era'), low && !tall ? { left: dm.x + 14, top: dm.y + 92 } : { left: 14, top: 10 }); $('#era').hidden = big || !!D.contest || tall && !low;
    if (tall) { at($('#score'), { left: 0, top: null, bottom: 28, width: Math.min(230, w * .5) }); at($('#guns'), { left: null, right: 8, top: null, bottom: 32 }); at($('#feed'), { left: 8, top: box.board.y + 44, width: w * .5, height: 60, bottom: null }); }
    else { at($('#score'), { left: dm.x, top: dm.y + 6, bottom: null, width: dm.w }); at($('#guns'), { left: 14, right: null, top: null, bottom: 36 }); at($('#feed'), { left: dm.x + 8, top: dm.y + (low ? 150 : 96), width: dm.w - 16, height: Math.max(0, dm.h - (low ? 158 : 104)), bottom: null }); }
    $('#feed').style.display = tall ? 'none' : ''; at($('#call'), { top: box.board.y + box.board.h * (tall ? .3 : .24), right: tall ? 0 : w - box.board.w }); at($('#toast'), { top: box.board.y + 74 });
    const lanes = document.querySelectorAll('.lane'); const foot = tall ? 96 : 38, one = !D || D.mode !== 'two'; at(lanes[1], { bottom: foot, top: null }); at(lanes[0], one ? { bottom: foot, top: null } : { top: tall ? 92 : 104, bottom: null });
    if (G3) { const d = G3.dpr = Math.min(window.devicePixelRatio || 1, G3.q > 1 ? 1.5 : 1) * G3.scale; if (gl.dataset.s !== w + 'x' + h + 'x' + d) { gl.dataset.s = w + 'x' + h + 'x' + d; G3.r.setSize(Math.round(w * d), Math.round(h * d), false); G3.fry.size(Math.round(w * d), Math.round(h * d)); } G3.world.margin.bottom = tall ? 0 : .03; G3.world.resize(b.w / b.h, b.h * d); if (sd.h) G3.side.resize(sd.w / sd.h); }
    if (SC && SC.resize) SC.resize(w / h); if (flat) flat.size(box.board.w, box.board.h, Math.min(2, window.devicePixelRatio || 1)), Object.assign(flatCv.style, { left: box.board.x + 'px', top: box.board.y + 'px', width: box.board.w + 'px', height: box.board.h + 'px', right: 'auto', bottom: 'auto' });
    const ct = $('#c-top'); ct.style.left = (big ? sd.x + sd.w / 2 : box.board.w / 2) + 'px'; ct.style.width = Math.min(560, (big ? sd.w : box.board.w) - 20) + 'px'; for (const l of lanes) l.style.left = tall ? '' : (big ? sd.w : box.board.w) / 2 + 'px';
    box.big = big;
  }
  addEventListener('resize', () => { if (D) layout(); });

  // ---------- 3D: loaded only when it is wanted ----------
  const PARTS = ['/vendor/three.min.js', '/avatars.js', '/avatar3d.js', '/deep-fried/fry.js', '/deep-fried/mobs.js', '/deep-fried/world.js', '/deep-fried/hands.js', '/deep-fried/moves.js', '/deep-fried/side.js'], url = u => window.C2V ? window.C2V(u) : u;
  const has = {}; async function script(u) { if (has[u]) return; const s = url(u); if (window.C2Lite && C2Lite.get) await C2Lite.get(s); await new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => no(new Error(u + ' did not load')); document.head.append(e); }); has[u] = 1; }
  async function load3d(note) { let i = 0; for (const p of PARTS) { if (window.C2LITE) throw new Error('low graphics'); await script(p); note && note(++i / PARTS.length * .5); } if (window.ChessTwoAvatar3D && ChessTwoAvatar3D.lite) throw new Error('low graphics'); }
  const breathe = () => new Promise(r => A.film ? r() : setTimeout(r, 0));
  async function build3d(note) {
    const T = window.THREE, phone = Math.min(screen.width, screen.height) < 600, q = q0.has('q') ? +q0.get('q') : phone || (navigator.deviceMemory && navigator.deviceMemory <= 4) ? 1 : 2;
    let r; try { r = new T.WebGLRenderer({ canvas: gl, antialias: false, powerPreference: 'high-performance' }); } catch (e) { throw new Error('no WebGL'); } r.shadowMap.enabled = q > 0; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false;
    const ctx = { T, D, R, q, renderer: r, sfx, say: () => {}, rnd: Math.random, get calm() { return O.calm; } }, g = { r, ctx, q, scale: 1, slow: 0, n: 0 };
    g.fry = DFFry.create(T, r, ctx); g.world = DFWorld.create(ctx); note(.56); await breathe(); for (let i = 0; i < 5; i++) { g.world.era.warm(i); note(.56 + i * .05); await breathe(); }
    DFMobs.warm(T, ['raptor', 'trex', 'ptero']); await breathe(); g.hands = DFHands.create(ctx, g.world); g.side = DFSide.create(ctx); note(.85); await Promise.race([Promise.all([g.hands.ready, g.side.ready]).catch(() => {}), new Promise(r => setTimeout(r, 20000))]); note(1);
    const du = DFMobs.make(T, 'duck'); du.root.visible = false; du.root.scale.setScalar(1.3); g.duck = du; g.world.scene.add(du.root); g.later = ['saber', 'mammoth', 'grey', 'witch', 'knight', 'peasant', 'ufo', 'drone', 'scooter', 'car']; return g;
  }
  function drop3d() { if (!G3) return; const g = G3; G3 = null; gl.hidden = true; try { g.fry.dispose(); g.side.dispose && g.side.dispose(); g.r.dispose(); g.r.forceContextLoss(); } catch (e) {} const n = gl.cloneNode(); delete n.dataset.s; delete n.dataset.on; gl.replaceWith(n); gl = n; }
  function useFlat() { flat = DFFlat.create(flatCv, D, R); flatCv.hidden = false; if (SC && SC.active) SC.skip(); SC = DFScenes.create({ D, R, sfx, textOnly: true, calm: true }); layout(); }
  addEventListener('c2lite', async e => {
    if (!D) return; if (e.detail) { sel = null; drop3d(); relink(); useFlat(); return; }
    try { await load3d(); const d = D; await new Promise(ok => { const w = () => D !== d || !D.contest && !D.scene ? ok() : setTimeout(w, 300); w(); }); if (D !== d || window.C2LITE) return; const g = await build3d(() => {}); if (window.C2LITE || D !== d) { return; } G3 = g; flat = null; flatCv.hidden = true; relink(); $('#gl').hidden = false; SC = DFScenes.create(g.ctx); layout(); } catch (x) {}
  });
  const relink = () => { sel = hover = drag = null; bind(); };

  // ---------- starting ----------
  A.start = async function (o) {
    Object.assign(O, o || {}); if (going) return; going = true; wake(); $('#start').disabled = true; const note = k => { $('#load').textContent = `Frying the board: ${Math.round(k * 100)}%`; }; note(0); hush();
    drop3d(); flat = SC = null; for (const c of calls.splice(0).concat(pops.splice(0))) c.n.remove(); $('#feed').textContent = ''; gun = false; sel = drag = hover = null; over = 0;
    const flip = O.side === 'b' && O.mode === 'cpu', kits = flip ? { w: O.kitb, b: O.kitw } : { w: O.kitw, b: O.kitb };
    D = A.D = R.create({ E, AI, seed: O.seed || Math.floor(Math.random() * 1e9), mode: O.mode, side: O.mode === 'cpu' ? O.side : 'w', level: O.level, kits, auto: O.auto });
    let g = null; if (!window.C2LITE) try { await load3d(note); g = await build3d(note); } catch (e) { if (!/low graphics|WebGL/.test(e.message)) { A.errors.push(e.message); console.error(e); } }
    if (window.C2LITE) g = null; if (O.era) D.goEra(O.era); $('#menu').hidden = true; $('#over').hidden = true; hud.hidden = false; $('#start').disabled = false; $('#load').textContent = ''; document.body.classList.add('on');
    D.on(event); if (g) { G3 = g; $('#gl').hidden = false; flatCv.hidden = true; SC = DFScenes.create(g.ctx); } else useFlat(); bind(); layout(); guns(); score(); feed('Kits: ' + D.kits.w.name + ' (White) against ' + D.kits.b.name + ' (Black).'); going = false; last = 0;
  };

  // ---------- what happens, and what it looks and sounds like ----------
  const MOBSAY = { raptor: 'screech', trex: 'roar', ptero: 'screech', saber: 'growl', mammoth: 'trumpet', witch: 'cackle', knight: 'horse', peasant: 'mumble', grey: 'theremin', ufo: 'theremin', drone: 'boing', scooter: 'scoot' }, GUN = { snipe: 'snipe', spray: 'spray', boom: 'shotgun', bell: 'kettle', cloud: 'fog', mortar: 'mortar' };
  const fry = k => { if (G3) G3.fry.hit(k); }, warp = (x, y, k) => { if (!G3) return; const p = G3.world.project(x, y, .7), b = box.show.board; G3.fry.bulge((b.x + (p.x + 1) / 2 * b.w) / box.w, 1 - (b.y + (1 - p.y) / 2 * b.h) / box.h, k); };
  function mark(x, y) { hitT = 1; let a, b; const r = box.show.board; if (G3) { const p = G3.world.project(x, y, .7); a = r.x + (p.x + 1) / 2 * r.w; b = r.y + (1 - p.y) / 2 * r.h; } else return; $('#hitx').style.left = a + 'px'; $('#hitx').style.top = b + 'px'; }
  function event(e) {
    if (G3) { G3.world.on(e); G3.hands.on(e); G3.side.on(e); } if (flat) flat.on(e); if (SC) SC.on(e); const pan = e.p ? (e.p.x - 4) / 6 : e.m ? (e.m.x - 4) / 6 : 0;
    switch (e.type) {
      case 'era': { const r = L.ERA[e.id]; $('#era b').textContent = r.card; $('#era span').textContent = r.sub; call(r.card, r.sub, 3.2); feed(r.card + ', ' + e.year, 'big'); song(e.id); fry(.7); sfx('wub', { k: .6 }); if (G3) G3.want = { ice: ['saber', 'mammoth', 'grey'], medieval: ['witch', 'knight', 'peasant'], modern: ['drone', 'scooter', 'car', 'ufo'] }[e.id]; break; }
      case 'asteroid': if (e.phase === 'warn') { call('Asteroid', '10 km wide. 20 km/s. 0 chill.', 2.6); sfx('siren'); sfx('rumble'); feed('Kinetic energy: 4.2 × 10²³ joules. Insurance: no.', 'lore'); } else { sfx('explosion', { k: 1 }); fry(1); feed('The dinosaurs have left the lobby.', 'big'); } break;
      case 'spawn': if (Math.random() < .7) sfx(MOBSAY[e.m.kind], { k: .55, pan }); break;
      case 'extralife': call('Extra life', `${who(e.side)}: the king respawned. That was the only one.`, 2.4); sfx('revive'); sfx('airhorn', { k: .5 }); fry(.6); pop(); score(); break;
      case 'invasion': call(e.scouts ? 'Visitors' : 'Alien invasion', e.scouts ? 'They are early. By about 20,000 years.' : 'They come in peace. They leave with your bishop.', 2.4); sfx('siren', { k: .7 }); fry(.5); break;
      case 'mobhit': if (e.m.hp > 0) { sfx('hitmarker', { k: .7, pan }); mark(e.m.x, e.m.y); } break;
      case 'mobdie': sfx('hitmarker', { pan }); sfx(e.how === 'an asteroid' ? 'thud' : 'poof', { k: .7, pan }); if (e.side) { mark(e.m.x, e.m.y); feed(`${e.m.K.name}: deleted by ${who(e.side).toLowerCase() === 'you' ? 'you' : who(e.side)} (${e.how})`); if (e.m.K.hp > 6) call('Unalived', e.m.K.name, 1.4); } break;
      case 'mobact': sfx(MOBSAY[e.m.kind], { k: .75, pan }); break;
      case 'shove': sfx('thud', { k: .6, pan }); break; case 'beam': sfx(e.m.kind === 'grey' ? 'beamup' : 'screech', { k: .6, pan }); break;
      case 'abduct': feed(nm(e.p) + ' was abducted. Back in 14 seconds, different.'); sfx('theremin', { pan }); break; case 'return': feed(nm(e.p) + ' is back and will not talk about it.'); sfx('drop', { pan }); break;
      case 'spell': sfx('spell', { pan }); feed({ frog: nm(e.p) + ' is a frog for a turn.', newt: nm(e.p) + ' was turned into a newt. It will get better.', tiny: nm(e.p) + ' has been compressed (lossy).', swap: nm(e.p) + ' swapped places without consent.', sleep: nm(e.p) + ' is asleep. Do not perceive it.' }[e.kind] || ''); break;
      case 'turn': if (!D.isCpu(e.side)) sfx('select', { k: .4 }); score(); break;
      case 'reach': sfx('select', { k: .5, pan }); break; case 'launch': sfx(e.jump ? 'boing' : 'whoosh', { k: .7, pan }); break; case 'land': sfx('drop', { k: .8, pan }); break;
      case 'capture': { const s = e.streak; sfx('capture', { pan }); fry(.25 + e.power * .13); warp(e.p.x, e.p.y, .6 + e.power * .1); feed(`${nm(e.p)} ${L.HOW[e.how] || pick(L.KILL)}`); if (e.side && s > 1) { const t = L.STREAK[Math.min(7, s)]; call(t, `${who(e.side)}: ${s} in a row`, 1.4); sfx('airhorn', { k: .55 }); pop(); } else if (e.power >= 3) { call(pick(['Clean', 'Deleted', '#MLG', 'Get rotated', 'Certified']), nm(e.p) + ' has been removed from the narrative', 1.3); sfx('vinethud'); pop(); } score(); break; }
      case 'check': call('Check', who(e.side) === 'You' ? 'Your king is being perceived' : who(e.side) + '’s king is being perceived', 1.3); sfx('check'); fry(.35); break;
      case 'shot': if (e.first) { sfx(GUN[e.s.kind] || 'snipe', { k: .8, pan: e.side === 'w' ? .3 : -.3 }); fry(e.s.kind === 'snipe' ? .45 : .2); if (e.s.kind === 'snipe' && Math.random() < .5) call(pick(L.LINES.shot), '', .7, false); guns(); } break;
      case 'impact': { const k = e.kind; sfx(k === 'mortar' ? 'boom' : k === 'boom' ? 'thud' : k === 'bell' ? 'clang' : k === 'laser' ? 'laser' : k === 'cloud' ? 'poof' : 'thud', { k: .8, pan: (e.x - 4) / 6 }); if (k === 'mortar') { warp(e.x, e.y, .8); fry(.4); } break; }
      case 'hurt': sfx('hitmarker', { k: .8, pan }); mark(e.p.x, e.p.y); if (!e.n && Math.random() < .5) toast(pick(L.LINES.armour)); break;
      case 'noammo': sfx('noammo'); toast('Out of ammo. You get one every other turn.'); break; case 'ammo': guns(); break;
      case 'bounty': feed(`Wanted: ${nm(e.p)}. ${e.n} aura, dead or alive.`, 'big'); sfx('coin', { k: .5 }); break; case 'claimed': call('Bounty claimed', `${who(e.side)}: +${e.n} aura, 3 shots`, 1.7); sfx('cashregister'); break;
      case 'ctf': if (e.on) { call('Capture the flag', 'Land on theirs. Bring it to your own three rows.', 2.8); sfx('siren', { k: .6 }); feed('Flag round: 12 launches.', 'big'); } else if (!e.winner) feed('Flag round over, 0 to 0. Certified snoozefest.'); break;
      case 'flagtake': call('Flag stolen', who(e.side) + ' has it', 1.3); sfx('flag'); break; case 'flagdrop': feed('Flag dropped. Finders keepers.'); sfx('thud'); break; case 'flagscore': call('Flag captured', `${who(e.side)}: +1000 aura`, 2); sfx('airhorn', { k: .6 }); fry(.5); pop(); break;
      case 'revive': feed(nm(e.p) + ' has respawned.'); sfx('revive', { pan }); break; case 'eaten': sfx('roar'); break;
      case 'contest': sel = null; gun = false; startContest(e.c); break;
      case 'press': if (e.q > 0) sfx('good', { k: .4 + e.q * .4 }); else sfx('bad', { k: .7 }); { const i = $(`.lane[data-s=${e.side}] .q [data-i="${e.i}"]`); if (i) i.className = e.q > 0 ? 'ok' : 'no'; } if (e.q > .8 && !D.isCpu(e.side)) call(pick(['Perfect', 'Locked in', 'Tuff']), '', .5, false); break;
      case 'beat': if (D.contest && D.contest.kind === 'grapple') sfx('thud', { k: .4 }); break;
      case 'contestend': if (e.c.kind === 'grapple') { call(e.c.up ? 'Tapped' : 'Escaped', e.c.up ? `${nm(e.c.q)} submits to the ${e.c.sub}` : `${nm(e.c.q)} said no. The launch is spent.`, 2.2); sfx(e.c.up ? 'tap' : 'whoosh'); sfx('cheer', { k: .6 }); fry(.5); } break;
      case 'jfk': call('Motorcade', 'White: save him. Black: do not.', 2.6); sfx('siren'); sfx('engine', { k: .5 }); break; case 'jfkend': call(e.result === 'saved' ? 'Saved' : e.result === 'launched' ? 'Launched' : 'He drove past', L.LINES.jfk[e.result], 3.2); sfx(e.result === 'drove past' ? 'sadhorn' : 'airhorn', { k: .7 }); fry(.6); if (e.result !== 'drove past') pop(); break;
      case 'scene': sel = null; gun = false; if (snd) snd.duck(.25); song(null); feed(e.id === 'trial' ? 'The duck has been noticed.' : 'A stream has started.', 'big'); break;
      case 'aura': if (e.n >= 400) feed(`+${e.n} aura, ${who(e.side)}: ${e.why}`); score(); break;
      case 'over': over = .01; sfx('mate'); fry(1); call(e.winner === 'draw' ? 'Draw' : who(e.winner) + (who(e.winner) === 'You' ? ' win' : ' wins'), e.reason, 3.4); song(null); break;
    }
  }
  function report() { const o = D.over, s = D.stats, w = $('#over'); w.hidden = false; $('#over h2').textContent = o.winner === 'draw' ? 'Nobody wins' : who(o.winner) + (who(o.winner) === 'You' ? ' win' : ' wins'); $('#o-why').textContent = o.reason;
    const rows = [['Launches', D.plies], ['Aura, White', D.aura.w.toLocaleString('en-US')], ['Aura, Black', D.aura.b.toLocaleString('en-US')], ['Era reached', R.ERAS[Math.max(0, D.era)].name], ['Mobs removed', s.mobs], ['Shots fired', s.shots], ['Grapples', s.grapples], ['Flags', s.flags.w + ' to ' + s.flags.b], ['The motorcade', s.jfk || 'never came'], ['The trial', s.trial || 'the duck went unnoticed']]; $('#over dl').innerHTML = rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join(''); if (!A.film) $('#o-again').focus(); }

  // ---------- the panels ----------
  const human = s => !D.isCpu(s), pips = n => '●'.repeat(n) + '○'.repeat(Math.max(0, 6 - n)), kingly = s => D.lives[s] ? ' ♥' : '';
  function score() { for (const s of ['w', 'b']) { const n = $(`#score [data-s=${s}]`); n.className = D.G.st.turn === s ? 'on' : ''; n.children[0].textContent = who(s) + kingly(s); n.children[1].textContent = D.aura[s].toLocaleString('en-US'); n.children[2].textContent = pips(D.ammo[s]); } $('#turn').textContent = D.over ? '' : (who(D.G.st.turn) === 'You' ? 'Your turn' : who(D.G.st.turn) + ' to launch'); }
  function guns() { const g = $('#guns'), ss = ['w', 'b'].filter(s => human(s) && (!box.tall || D.mode !== 'two' || s === D.G.st.turn)); if (g.children.length !== ss.length || g.dataset.k !== ss.join()) { g.dataset.k = ss.join(); g.innerHTML = ss.map(s => `<button type="button" data-gun="${s}"><b></b><span></span></button>`).join(''); }
    for (const b of g.children) { const s = b.dataset.gun; b.children[0].textContent = (ss.length > 1 ? (s === 'w' ? 'White: ' : 'Black: ') : '') + D.kits[s].weapon + (box.tall ? '' : ss.length > 1 ? '' : ' (F)'); b.children[1].textContent = pips(D.ammo[s]); b.className = gun === s ? 'on' : ''; b.setAttribute('aria-pressed', gun === s); } score(); }
  $('#guns').addEventListener('click', e => { const b = e.target.closest('[data-gun]'); if (b) { gun = gun === b.dataset.gun ? false : b.dataset.gun; sel = null; if (gun) toast('Pick a target'); guns(); } });

  // ---------- grapple and motorcade prompts ----------
  const ARROW = ['←', '↑', '→', '↓']; let CC = null;
  function startContest(c) { CC = c; const jfk = c.kind === 'jfk', n = jfk ? 4 : 3; $('#contest').hidden = false; $('#c-top b').textContent = jfk ? 'The motorcade' : c.sub === 'choke' ? 'Rear naked choke' : c.sub[0].toUpperCase() + c.sub.slice(1);
    $('#c-top span').textContent = jfk ? 'White saves. Black attacks. Press the arrow as the ring closes.' : `${nm(c.p)} grapples ${nm(c.q)}. Press the arrow as the ring closes.`;
    for (const s of ['w', 'b']) { const l = $(`.lane[data-s=${s}]`); l.hidden = !human(s) || O.auto && !jfk; l.innerHTML = '<div class="q"></div><div class="pad">' + Array.from({ length: n }, (_, d) => `<button type="button" data-d="${d}" aria-label="${['Left', 'Up', 'Right', 'Down'][d]}">${ARROW[d]}</button>`).join('') + '</div><div class="who"></div>'; l.querySelector('.who').textContent = D.mode === 'two' ? s === 'w' ? 'White: W A S D' : 'Black: arrow keys' : 'Arrow keys, W A S D or the buttons'; }
    if (!jfk) { sfx('bell'); call('Grapple', 'It goes to the ground', 1.1); } layout(); }
  $('#contest').addEventListener('pointerdown', e => { const b = e.target.closest('[data-d]'); if (!b) return; e.preventDefault(); D.press(b.closest('.lane').dataset.s, +b.dataset.d); });
  function contestUi() { const c = D.contest; if (!c) { if (CC) { CC = null; $('#contest').hidden = true; layout(); } return; }
    const w = c.kind === 'jfk' ? c.bar : c.att === 'w' ? c.bar : -c.bar; $('#c-bar i').style.left = 50 + w * 48 + '%';
    for (const s of ['w', 'b']) { const l = $(`.lane[data-s=${s}]`); if (l.hidden) continue; const q = l.firstChild; c.beats.forEach((b, i) => { let n = q.querySelector(`[data-i="${i}"]`); const d = b.at - c.t; if (d > 1.7 || d < -.55 || c.done) { if (n) n.remove(); return; } if (!n) { n = document.createElement('i'); n.dataset.i = i; n.textContent = ARROW[b.dir[s]]; q.append(n); } n.style.transform = `translateX(${Math.max(0, d) * 105}px) scale(${d < 0 ? 1 + d * .5 : 1})`; n.style.setProperty('--r', 1 + Math.max(0, d) * 1.6); n.style.setProperty('--o', d < .9 && d > 0 ? 1 : 0); }); } }

  // ---------- scenes ----------
  let shown = '', asked = '';
  function sceneUi() { const on = SC && SC.active, n = $('#line'); if (!on) { if (!n.hidden) { n.hidden = true; hush(); shown = asked = ''; $('#opts').textContent = ''; if (snd) snd.duck(1); if (!D.over && D.era >= 0) song(R.ERAS[D.era].id); layout(); } return; }
    if (n.hidden) { n.hidden = false; SC.resize && SC.resize(box.w / box.h); } const l = SC.line, k = l ? l.who + l.text : ''; if (k !== shown) { shown = k; n.querySelector('b').textContent = l ? l.who : ''; n.querySelector('p').textContent = l ? l.text : ''; if (l && l.text) { const h = l.who.length * 37 % 9 / 10; shout(l.text, /Dexter/.test(l.who) ? 1.9 : 1.15, .5 + h); } }
    const p = SC.prompt, a = p ? p.text : ''; if (a !== asked) { asked = a; $('#opts').innerHTML = p ? p.options.map((o, i) => `<button type="button" data-o="${i}">${esc(o)}</button>`).join('') : ''; if (p) { n.querySelector('b').textContent = 'Your move, counsel'; n.querySelector('p').textContent = p.text; shown = ''; } } if (p) n.querySelector('p').textContent = `${p.text}${p.left ? ` (${Math.ceil(p.left)})` : ''}`; }
  $('#opts').addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (b) SC.press(+b.dataset.o); }); $('#skip').addEventListener('click', () => SC && SC.skip());

  // ---------- input ----------
  const live = () => D && !D.over && !D.contest && !D.scene && !D.pending;
  function where(e) { const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = box.show.board; if (flat) { const p = flat.pick(x - box.board.x, y - box.board.y); return { x: p.x, y: p.y, px: x, py: y }; } const nx = (x - b.x) / b.w * 2 - 1, ny = 1 - (y - b.y) / b.h * 2; if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return null; const p = G3.world.pick(nx, ny); return p && { x: p.x, y: p.y, px: x, py: y }; }
  function under(w, all) { // the piece under the pointer: in 3D a figure stands up from its spot, so the nearest on the screen
    let best = null, bd = flat ? .5 : 1e9; const b = box.show.board; for (const p of D.G.pieces) { if (!p.alive || !all && (p.side !== D.G.st.turn || !human(p.side))) continue; let d; if (flat) d = Math.hypot(p.x - w.x, p.y - w.y); else { d = 1e9; const s = G3.world.project(p.x, p.y, 0), t = G3.world.project(p.x + .5, p.y, 0), r = Math.abs(t.x - s.x) / 2 * b.w; for (const h of [.1, .5, .9, 1.25]) { if (h > 1 && p.type === 'p') continue; const a = G3.world.project(p.x, p.y, h); d = Math.min(d, Math.hypot(b.x + (a.x + 1) / 2 * b.w - w.px, b.y + (1 - a.y) / 2 * b.h - w.py)); } if (d > r) continue; } if (!all && D.G.candidates(p).length === 0) d += flat ? .4 : 60; if (d < bd) { bd = d; best = p; } } return best; }
  const view = () => G3 ? G3.world : flat; function showAim(w) { if (!sel) { view().setAim(null); return; } const t = w && under(w, true); let x = w && w.x, y = w && w.y; if (t && t.side !== sel.side) { x = t.x; y = t.y; } const a = w && Math.hypot(x - sel.x, y - sel.y) > .35 ? D.G.aimAt(sel, x, y) : null; if (a) { const er = D.G.launchError(sel, a); a.valid = a.valid && !er; } view().setAim({ p: sel, a }); return a && { x, y }; }
  function tryLaunch(w) { const to = showAim(w); if (!to) return false; const er = D.launch(sel, to.x, to.y); if (er) { toast(er); sfx('bad', { k: .5 }); return false; } sel = null; view().setAim(null); return true; }
  const shooter = () => gun || (human(D.G.st.turn) ? D.G.st.turn : D.side);
  function shoot(w, s) { const t = under(w, true); D.fire(s, t && t.side !== s ? t.x : w.x, t && t.side !== s ? t.y : w.y); gun = false; guns(); view().setAim(null); }
  function duckHit(w) { if (!D.duckOut) return false; if (flat) return flat.duck && Math.hypot(flat.duck[0] + box.board.x - w.px, flat.duck[1] + box.board.y - w.py) < 26; const b = box.show.board, r = G3.duck.root.position, p = G3.world.project(r.x + 4, r.z + 4, r.y + .4); return Math.hypot(b.x + (p.x + 1) / 2 * b.w - w.px, b.y + (1 - p.y) / 2 * b.h - w.py) < 44; }
  function bind() { const c = G3 ? $('#gl') : flatCv; if (c.dataset.on) return; c.dataset.on = 1;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => { wake(); if (!live()) return; const w = where(e); if (!w) return; if (e.button === 2) { shoot(w, shooter()); return; } if (gun) { shoot(w, gun); return; } if (duckHit(w)) { sfx('quack'); if (G3 && G3.duck.wobble) G3.duck.wobble(); D.duck() || toast('Quack.'); return; }
      const p = under(w); if (p && p !== sel) { sel = p; drag = { id: e.pointerId, x: w.px, y: w.py, moved: false }; try { c.setPointerCapture(e.pointerId); } catch (x) {} sfx('select'); showAim(null); return; } if (sel) { if (p === sel) { drag = { id: e.pointerId, x: w.px, y: w.py, moved: false, again: true }; return; } if (!tryLaunch(w)) { sel = null; view().setAim(null); } } });
    c.addEventListener('pointermove', e => { if (!D || D.contest || D.scene) return; const w = where(e); if (!w) return; if (drag && Math.hypot(w.px - drag.x, w.py - drag.y) > 9) drag.moved = true; if (gun && G3) G3.hands.setAimAt(gun, w.x, w.y); if (sel) { if (!sel.alive) { sel = null; view().setAim(null); } else if (!drag || drag.moved) showAim(w); } else { const h = live() ? under(w) : null; if (h !== hover) { hover = h; view().setHover(h); } } c.style.cursor = gun ? 'crosshair' : hover || sel ? 'pointer' : ''; });
    const up = e => { if (!drag) return; const d = drag; drag = null; if (!sel) return; if (d.moved) { const w = where(e); if (!w || !live() || !tryLaunch(w)) { sel = null; view().setAim(null); } } else if (d.again) { sel = null; view().setAim(null); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { drag = sel = null; view().setAim(null); }); }
  addEventListener('keydown', e => {
    if (!D || $('#menu').hidden === false || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (SC && SC.active) { if ('123'.includes(k) && SC.prompt) SC.press(+k - 1); if (k === 'escape') SC.skip(); return; }
    if (D.contest) { const wasd = { a: 0, w: 1, d: 2, s: 3 }[k], arr = { arrowleft: 0, arrowup: 1, arrowright: 2, arrowdown: 3 }[k]; if (wasd === undefined && arr === undefined) return; e.preventDefault(); if (e.repeat) return; if (D.mode === 'two') wasd !== undefined ? D.press('w', wasd) : D.press('b', arr); else if (D.mode === 'cpu') D.press(D.side, wasd === undefined ? arr : wasd); return; }
    if (k === 'escape') { gun = false; sel = null; view().setAim(null); $('#settings').hidden = true; guns(); } if (k === 'f' && live() && !e.repeat) { const s = D.mode === 'two' ? D.G.st.turn : D.side; if (human(s)) { gun = gun ? false : s; sel = null; view().setAim(null); if (gun) toast('Pick a target'); guns(); } } });

  // ---------- the loop ----------
  let last = 0, sideT = '';
  function step(dt) {
    A.t += dt; if (over && (over += dt) > 3.6 && over < 90) { over = 99; report(); }
    for (let r = dt; r > 1e-6; r -= 1 / 30) D.update(Math.min(r, 1 / 30)); if (SC) SC.update(dt); sceneUi(); const cut = SC && SC.active;
    if (G3) { const g = G3; if (!cut) { g.world.update(dt); g.hands.update(dt); } if (!D.scene) g.side.update(dt); g.fry.update(dt); if (g.want && g.want.length) { const k = g.want.shift(); try { DFMobs.warm(g.ctx.T, [k]); } catch (e) {} }
      const d = g.duck; d.root.visible = !!D.duckOut; if (D.duckOut) { const f = D.side === 'b' ? -1 : 1; d.root.position.set(-4.75 * f, -.1, 2.1 * f); d.root.rotation.y = .9 * f; d.update(dt, { state: 'walk', st: 0, hit: 0 }, D); }
      if ((g.side.big || !!A.big) !== box.big) layout(); const t = g.side.title + '|' + (g.side.info || []).join('|'); if (t !== sideT) { sideT = t; $('#s-title').textContent = g.side.title || ''; $('#s-info').innerHTML = (g.side.info || []).slice(0, box.tall ? 3 : 6).map(x => `<li>${esc(x)}</li>`).join(''); } }
    if (flat) flat.update(dt); contestUi(); words(dt); if (snd) snd.run();
  }
  function draw() { if (flat) { flat.draw(); return; } if (!G3) return; const g = G3, v = (s, b) => ({ scene: s.scene, camera: s.camera, x: b.x / box.w, y: 1 - (b.y + b.h) / box.h, w: b.w / box.w, h: b.h / box.h }); g.r.info.reset(); if (SC && SC.active && SC.scene) g.fry.render([{ scene: SC.scene, camera: SC.camera, x: 0, y: 0, w: 1, h: 1 }]); else { const l = [v(g.world, box.show.board)]; if (box.show.side.h) l.push(v(g.side, box.show.side)); g.fry.render(l); } hud.classList.toggle('cut', !!(SC && SC.active)); }
  A.step = (dt, nodraw) => { step(dt); if (!nodraw) draw(); }; A.draw = draw; A.box = box; A.g3 = () => G3; A.sc = () => SC; A.at = (x, y, z) => { const b = box.show.board; if (flat) { const a = flat.at(x, y); return [b.x + a[0], b.y + a[1]]; } const a = G3.world.project(x, y, z || 0); return [b.x + (a.x + 1) / 2 * b.w, b.y + (1 - a.y) / 2 * b.h]; };
  function frame(t) { requestAnimationFrame(frame); if (!D || A.film || going || hud.hidden || document.hidden) { last = 0; return; } const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; const late = last ? t - last : 0; last = t;
    try { step(dt); draw(); } catch (e) { if (A.errors.length < 5) { A.errors.push(e.message); console.error(e); } }
    if (G3) { const g = G3; g.n++; if (g.n > 40 && late > 0 && late < 400) { g.slow = g.slow * .95 + late * .05; if (g.slow > 30 && g.n > 90 && g.scale > .45) { g.scale *= .8; g.n = 20; g.slow = 16; layout(); } } } } // late frames: fewer dots
  requestAnimationFrame(frame);

  // ---------- the menu and the settings ----------
  for (const k of ['kitw', 'kitb']) $(`[data-k=${k}]`).innerHTML = R.KITS.map(x => `<button type="button" data-v="${x.id}"><b>${esc(x.name)}</b><em>${esc(x.weapon)}</em><small>${esc(x.about)}</small></button>`).join('');
  function menu() { for (const g of document.querySelectorAll('[data-k]')) for (const b of g.children) b.setAttribute('aria-pressed', String(O[g.dataset.k] === b.dataset.v)); $('#sidebox').hidden = O.mode !== 'cpu'; $('#lvlbox').hidden = O.mode === 'two'; $('#k1').textContent = O.mode === 'cpu' ? 'Your kit' : 'White’s kit'; $('#k2').textContent = O.mode === 'cpu' ? 'Computer’s kit' : 'Black’s kit'; }
  $('#menu').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const k = b.parentNode.dataset.k; O[k] = b.dataset.v; store.set(k, O[k]); menu(); wake(); sfx('pick', { k: .4 }); });
  $('#menu').addEventListener('submit', e => { e.preventDefault(); O.era = +$('#era0').value; A.start(); });
  const setCalm = v => { O.calm = v; store.set('calm', v ? '1' : '0'); $('#calm').checked = $('#calm0').checked = v; }; for (const i of ['#calm', '#calm0']) $(i).addEventListener('change', e => setCalm(e.target.checked)); setCalm(O.calm);
  $('#vol').value = O.vol; $('#vol').addEventListener('input', e => { O.vol = +e.target.value; store.set('vol', O.vol); wake(); if (snd) snd.volume(O.vol / 100); if (!O.vol) hush(); }); for (const k of ['auto', 'speak']) { $('#' + k).checked = O[k]; $('#' + k).addEventListener('change', e => { O[k] = e.target.checked; store.set(k, O[k] ? '1' : '0'); if (D) D.auto = O.auto; if (!O.speak) hush(); }); }
  $('#b-set').addEventListener('click', () => { const s = $('#settings'); s.hidden = !s.hidden; $('#b-set').setAttribute('aria-expanded', String(!s.hidden)); });
  const back = () => { hush(); song(null); if (snd) snd.music(null); D = A.D = null; drop3d(); flat = SC = null; hud.hidden = true; flatCv.hidden = true; $('#over').hidden = $('#settings').hidden = true; $('#contest').hidden = $('#line').hidden = true; CC = null; $('#menu').hidden = false; $('#turn').textContent = ''; $('#menu').scrollTop = 0; }; $('#again').addEventListener('click', back); $('#o-again').addEventListener('click', back); A.menu = back;
  menu(); if (q0.has('era')) $('#era0').value = q0.get('era');
  A.pics = window.C2LITE ? Promise.resolve([]) : L.pictures(14).then(p => { pics = p; const f = $('#fries'); f.innerHTML = p.slice(0, 10).map((s, i) => `<img alt="" src="${s}" style="${i % 2 ? 'right' : 'left'}:${-3 + (i * 37) % 9}%;top:${(i >> 1) * 21 - 3}%;transform:rotate(${(i * 47) % 30 - 15}deg)">`).join(''); return p; });
})();
