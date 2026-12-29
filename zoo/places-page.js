// The page's side of the places: going there, the map, decorating outdoors, the season, the weather and the light, the holidays.
// zoo/game.js calls it where a place matters; the server decides every change with zoo/places.js. window.ZooPlacesPage.
(function (root){
  'use strict';
  const PL = root.ZooPlaces, P = root.ZooPlacesArt, TH = root.ZooThings, PS = root.ZooPlacesScenes, A = root.ZooArt, M = root.ZooMusic, LY = root.ZooLayers, T = A.T;
  const U = {}, $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = { yard: '&#127795;', house: '&#127968;', beach: '&#127958;', forest: '&#127794;', nursery: '&#127772;', greenhouse: '&#127807;', meadow: '&#127769;' };
  const FEST_ICON = { valentine: '&#128140;', spring: '&#127804;', summer: '&#127881;', autumn: '&#129746;', winter: '&#127982;', eid: '&#127769;', yennayer: '&#127858;' };
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()); // less movement: the player's choice, or the system's
  let G = null, now = { at: -1 }, deco = null, fade = { kind: 'clear', amount: 0 };

  // api from game.js: state(), keeper(), view(), act, toast, sheet, closePanel, scene, placeTune, walkTo, go, me, pets, cam, now(), size(), PANELS
  U.attach = function (api){
    G = api;
    const bar = document.createElement('div'); bar.id = 'placesBar';
    bar.innerHTML = '<button class="round" id="mapBtn" type="button" aria-label="Map">&#128506;<em class="dot" hidden></em></button><button class="round" id="outBtn" type="button" aria-label="Decorate outdoors"><i>&#127799;</i><span>Decorate</span></button><button class="fest" id="festBtn" type="button" hidden></button>';
    document.body.appendChild(bar);
    $('#mapBtn').onclick = () => { M.unlock(); M.sfx('open'); endDeco(); mapPanel(); };
    $('#outBtn').onclick = () => { M.unlock(); M.sfx('open'); if (deco) endDeco(); else startDeco(); };
    $('#festBtn').onclick = () => { M.unlock(); M.sfx('open'); festPanel(); };
    G.PANELS.map = mapPanel; G.PANELS.fest = festPanel; G.PANELS.outdoors = shopPanel;
    const shop = G.PANELS.shop, book = G.PANELS.book;
    G.PANELS.shop = Object.assign(function (...a){ shop.apply(G.PANELS, a); const tabs = $('#panel .tabs'); if (!tabs) return; const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Outdoors'; b.onclick = () => shopPanel(); tabs.append(b); }, shop);
    G.PANELS.book = function (...a){
      book.apply(G.PANELS, a); const s = G.state(); if (!s.fests || !s.fests.length) return;
      $('#panel').insertAdjacentHTML('beforeend', `<h3>Holidays</h3><div class="list">${s.fests.slice().reverse().map(f => `<div class="row"><span style="font-size:28px">${FEST_ICON[f.id]}</span><span class="t"><b>${esc(PL.BY_FEST[f.id].name)}</b><span>${new Date(f.at).getFullYear()}</span></span></div>`).join('')}</div>`);
    };
    refresh();
    setInterval(() => { if (!document.hidden){ refresh(); if (G.ready() && !(root.ZooMini && root.ZooMini.active()) && !(root.ZooHall && root.ZooHall.active()) && !(root.ZooTrains && root.ZooTrains.active()) && !(root.ZooWild && root.ZooWild.active())) G.placeTune(); } }, 30000); // the weather turns, night falls
  };

  // ---------- what time it is, and what that means ----------
  // the season, weather and holidays go by the server's clock; day and night by the keeper's own
  let fixed = null; // a photo's own sky, while it is drawn (zoo/photo.js, through still in game.js)
  U.under = function (w, f){ const was = [now, fade]; fixed = w; fade = { kind: w.weather, amount: 1 }; try { return f(); } finally { fixed = null; [now, fade] = was; } };
  function sky(){
    if (fixed) return fixed;
    const at = G ? G.now() : 0, k = Math.floor(at / 10000); if (now.at === k) return now;
    const f = PL.festival(at), d = new Date(at), h = d.getHours() + d.getMinutes() / 60;
    now = { at: k, season: PL.season(at), weather: PL.weather(at), fest: f && G.state() && G.state().story.done.includes('home') ? f.id : null, mood: G && G.state() && G.state().story.done.includes('home') ? PL.mood(at) : '', dark: U.darkAt(h) };
    return now;
  }
  U.sky = sky;
  // 0 by day, 1 at night, with an hour and a half of dusk and dawn
  U.darkAt = h => Math.max(0, Math.min(1, h >= 12 ? (h - 18.5) / 1.5 : (7 - h) / 1.5));
  U.area = id => !!PL.BY_AREA[id];
  U.outdoor = id => id !== 'house' && !(PL.BY_AREA[id] && PL.BY_AREA[id].room); // the camera follows the keeper there
  U.dims = id => { const m = PL.mapOf(id); return { w: m.w, h: m.h }; };
  U.name = id => (PL.NAMES[id] || id).replace(/^the /, '');
  U.where = a => a.where === 'house' ? 'Lives in the house' : a.where === 'yard' ? 'Plays in the yard' : 'Lives ' + (a.where === 'nursery' || a.where === 'greenhouse' ? 'in ' : a.where === 'meadow' || a.where === 'forest' ? 'on ' : 'at ') + PL.NAMES[a.where];
  // the tune of a place: a holiday first, then the area, then night, then snow, then the yard's own in this weather. Indoors stays indoors
  U.tuneFor = function (where, w){
    if (where === 'house') return w.dark >= 1 ? 'house' : 'alg-house'; if (where === 'nursery') return 'house';
    if (w.fest) return PL.BY_FEST[w.fest].tune;
    if (where === 'yard' && w.mood === 'ramadan' && w.dark > 0.3) return 'alg-evening';
    if (where === 'beach' || where === 'forest') return w.dark >= 1 ? where : 'alg-' + where; // by night the quieter ones
    if (where === 'greenhouse') return 'forest';
    if (where === 'meadow') return 'alg-night'; if (w.dark >= 1) return 'night';
    if (w.season === 'winter') return 'snow';
    return { rain: 'yard-rain', petals: 'yard-petals', leaves: 'yard-leaves' }[w.weather] || 'alg-yard';
  };
  U.tune = where => G ? U.tuneFor(where, sky()) : where === 'house' ? 'house' : 'yard';

  // ---------- where one can walk ----------
  const grounds = new Map();
  // {walk(x, y), water: [[x, y]], W, H} of any place but the house, with the keeper's things standing in it
  U.ground = function (id){
    const list = (G.state().outdoor || {}).placed, had = grounds.get(id); if (had && had.list === list) return had; // asked for by every animal in every frame
    const m = PL.mapOf(id), placed = PL.outAt(G.state(), id), key = placed.map(p => p.item + p.x + ',' + p.y).join();
    if (had && had.key === key){ had.list = list; return had; }
    const shut = new Set(), wet = [];
    for (const p of placed){ const d = PL.BY_OUT[p.item]; if (!d || d.flat) continue; for (const [x, y] of PL.tiles(d, p.x, p.y)){ shut.add(y * m.w + x); if (d.wet) wet.push([x, y]); } }
    const out = { key, list, water: m.water.concat(wet), walk: (x, y) => !m.solid(x, y) && !shut.has(y * m.w + x), W: m.w, H: m.h };
    grounds.set(id, out); return out;
  };

  // ---------- drawing ----------
  U.beyond = view => { const c = P.beyond(view, sky().season), dark = U.nightIn(view); return dark ? P.dim(c, dark) : c; };
  // how much of the night lies over a place, 0 to 1, in the steps of zoo/layers.js. Under a roof it is never dark here (the house has its own evening, living-view.js)
  U.nightIn = view => view === 'meadow' ? LY.step(0.9) : U.outdoor(view) ? LY.step(sky().dark * 0.85) : 0;
  const lies = d => d.flat && !d.stand && !d.wet; // paths, flowers: part of the ground
  const faint = (g, p, f) => { if (deco && !fixed && deco.moving === p.uid) g.globalAlpha = 0.45; f(); g.globalAlpha = 1; };
  // the still part of a place, and what it depends on besides the camera
  U.groundKey = view => { const w = sky(); return w.season + w.fest + (deco ? deco.moving : '') + PL.outAt(G.state(), view).map(p => lies(PL.BY_OUT[p.item] || {}) ? p.item + p.x + ',' + p.y : '').join(''); };
  U.ground0 = function (g, view){
    const w = sky(), b = P.base(view, w.season, w.fest); g.drawImage(b, 0, -(b.top || 0)); // world: with the country above and below
    const placed = PL.outAt(G.state(), view); for (const p of placed){ const d = PL.BY_OUT[p.item]; if (d && lies(d)) faint(g, p, () => TH.draw(g, p, 0, placed)); }
  };
  U.draw = function (g, view, t, things){
    const w = sky(); if (view === 'yard') P.dress(g, w.fest || w.mood, t); // world: what the holiday hangs up comes before the house it hangs on
    P.draw(g, view, w.season, t, things); const cloth = root.ZooAlg && root.ZooAlg.CLOTH; // Ramadan evenings: a cloth on the grass and supper for everybody, where nothing stands
    if (cloth && view === 'yard' && w.mood === 'ramadan' && w.dark > 0.3 && !PL.outAt(G.state(), view).some(p => { const d = PL.BY_OUT[p.item]; return d && p.x < cloth.x + cloth.w && p.x + d.w > cloth.x && p.y < cloth.y + cloth.h && p.y + d.h > cloth.y; })) root.ZooAlg.supper(g, cloth.x * T, cloth.y * T);
    const placed = PL.outAt(G.state(), view), one = p => faint(g, p, () => TH.draw(g, p, t, placed));
    for (const p of placed){ const d = PL.BY_OUT[p.item]; if (!d || lies(d)) continue; if (d.wet) one(p); else things.push({ y: (p.y + d.h) * T - 2, f: () => one(p) }); }
  };
  // world: past the walls of a room
  U.around = (g, view, w, h, cam) => { const c = root.ZooWorldArt.around(view, sky().season), M = 128; for (let y = Math.floor(cam.y / M) * M; y < cam.y + h; y += M) for (let x = Math.floor(cam.x / M) * M; x < cam.x + w; x += M) g.drawImage(c, x, y, M + 0.3, M + 0.3); const m = view === 'house' ? null : PL.mapOf(view), W = (m ? m.w : 12) * T, H = (m ? m.h : 11) * T; if (m){ g.fillStyle = 'rgba(40,30,60,0.10)'; for (let k = 1; k < 5; k++) g.fillRect(-k * 1.6, -k * 1.6, W + k * 3.2, H + k * 3.6); g.fillStyle = '#ffffff'; g.fillRect(-2.4, -2.4, W + 4.8, H + 4.8); } };
  // as wide as the map, and as tall as the screen (world-art.js draws the country round a map); not over the plain colour at its sides
  function overMap(view){ const cam = G.cam, [cw, ch] = G.size(), x0 = Math.max(cam.x, 0); return { x: x0, y: cam.y, w: Math.min(cam.x + cw / cam.s, PL.mapOf(view).w * T) - x0, h: ch / cam.s }; }
  const within = (g, r, f) => { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); f(); g.restore(); };
  let was = 0;
  U.weather = function (g, view, t){
    const w = sky(), dt = Math.min(0.1, Math.max(0, t - was)); was = t;
    if (view === 'greenhouse' || view === 'nursery' || view === 'meadow' && w.weather !== 'rain') return; // no snow or petals in the desert
    if (fade.kind !== w.weather){ fade.amount -= dt / 3; if (fade.amount <= 0) fade = { kind: w.weather, amount: 0 }; } else fade.amount = Math.min(1, fade.amount + dt / 3);
    if (!fade.kind || fade.kind === 'clear' || fade.amount <= 0) return;
    const r = overMap(view); within(g, r, () => P.weather(g, r, fade.kind, t, fade.amount, calm()));
  };
  // the lights of the night: the dark itself is in the paint already (ZooLayers.night)
  U.over = function (g, view, t){
    if (view === 'greenhouse' || view === 'nursery') return;
    const w = sky(), r = overMap(view), dark = U.nightIn(view);
    if (dark > 0 || w.dark > 0.5) within(g, r, () => {
    if (dark > 0){
      const lights = PL.outAt(G.state(), view).flatMap(TH.glows);
      if (view === 'yard'){ lights.push([5 * T, 5 * T - 4, 34], [8 * T, 5 * T - 4, 34], ...(root.ZooHall ? root.ZooHall.LIGHTS : [])); const fire = root.ZooDays && root.ZooDays.light(view); if (fire) lights.push(fire); if (w.fest === 'winter' || w.mood && w.mood !== 'adha') for (let i = 1; i < 30; i += 4) lights.push([i * T, 19 * T + 6, 20]); }
      if (view === 'meadow') lights.push([11 * T, 10 * T, 70]);
      if (view === 'beach') lights.push([17 * T, 17 * T, 34]);
      P.lights(g, r, dark, lights, t); if (view === 'yard') P.windows(g, dark);
    }
    if (view === 'meadow' || w.dark > 0.5 && w.season === 'summer') P.fireflies(g, r, t, view === 'meadow' ? 34 : 14, view === 'meadow' ? 1 : w.dark);
    });
    if (view === 'beach' && root.ZooWorldLife) root.ZooWorldLife.beam(g, t, dark); if (view === 'forest' && root.ZooWorldLife) root.ZooWorldLife.light(g, t); if (root.ZooPlay) root.ZooPlay.lights(g, view, t); // world
    if (deco && !fixed) grid(g, view);
  };
  function grid(g, view){
    const m = PL.mapOf(view); g.strokeStyle = 'rgba(255,122,162,0.22)'; g.lineWidth = 0.5;
    for (let x = 0; x <= m.w; x++){ g.beginPath(); g.moveTo(x * T, 0); g.lineTo(x * T, m.h * T); g.stroke(); } for (let y = 0; y <= m.h; y++){ g.beginPath(); g.moveTo(0, y * T); g.lineTo(m.w * T, y * T); g.stroke(); }
    const d = picked(); if (!d || !deco.hover) return;
    const { x, y } = deco.hover, ok = !PL.whyNot(G.state(), d, view, x, y, deco.moving || -1); g.globalAlpha = 0.6; { const pad = TH.PAD || 0; g.drawImage(TH.picture(d.id), x * T - pad, y * T - TH.topOf(d) - pad); } g.globalAlpha = 1;
    g.fillStyle = ok ? 'rgba(108,199,168,0.45)' : 'rgba(232,93,117,0.45)'; g.fillRect(x * T, y * T, d.w * T, d.h * T);
  }

  // ---------- going about ----------
  function refresh(){
    if (!G || !G.state()) return;
    const s = G.state(), view = G.view(), f = PL.festView(s, G.now()), b = $('#festBtn');
    $('#mapBtn .dot').hidden = !PL.AREAS.some(a => PL.isOpen(s, a.id) && !s.places.seen[a.id]);
    $('#outBtn').hidden = !PL.canDecorate(view); $('#outBtn').classList.toggle('on', !!deco);
    b.hidden = !f; if (f) b.innerHTML = `<i>${FEST_ICON[f.id]}</i><span><b>${esc(f.name)}</b><u>${f.done ? 'All done. Enjoy it!' : f.step + ' of ' + f.steps.length + ' done'}</u><s aria-hidden="true">${f.done ? '\u2713' : f.step + '/' + f.steps.length}</s></span>`;
    if (f) b.setAttribute('aria-label', f.name + ', ' + (f.done ? 'all done' : f.step + ' of ' + f.steps.length + ' done'));
    now.at = -1;
  }
  U.refresh = refresh;
  // after game.js has changed the view: put the keeper by the way in, and name the button at the bottom
  U.arrive = function (where, from){
    endDeco(); const me = G.me;
    if (PL.BY_AREA[where]){ const m = PL.mapOf(where); const gr = U.ground(where), in3 = U.outdoor(where) ? 3 : 0; let y = m.exit.y; while (y > m.exit.y - in3 && gr.walk(m.exit.x, y - 1)) y--; me.x = (m.exit.x + (gr.walk(m.exit.x + 1, y) ? 1 : 0.5)) * T; me.y = (y + 0.6) * T; me.dir = 'up'; $('#placeLabel').textContent = where === 'nursery' ? 'Downstairs' : 'To the yard'; }
    else if (where === 'yard' && PL.BY_AREA[from] && from !== 'nursery'){ me.x = 15.5 * T; me.y = 18.6 * T; me.dir = 'up'; }
    refresh();
    if (PL.BY_AREA[where] && !G.state().places.seen[where]) G.act({ type: 'visit', at: where }, true).then(refresh);
  };
  // the button at the bottom, in an area: true when it was ours
  U.placeBtn = function (){ const v = G.view(); if (!PL.BY_AREA[v]){ if (deco) endDeco(); return false; } G.go(v === 'nursery' ? 'house' : 'yard'); return true; };
  // a tap on the way out
  U.tapGate = function (wx, wy){
    const view = G.view(), x = Math.floor(wx / T), y = Math.floor(wy / T);
    if (view === 'yard'){ if (x < 14 || x > 16 || y < 18) return false; G.walkTo(15.5 * T, 18.6 * T, () => mapPanel()); return true; }
    if (!PL.BY_AREA[view]) return false;
    const m = PL.mapOf(view); if (x < m.exit.x || x > m.exit.x + 1 || y < m.exit.y) return false;
    G.walkTo((m.exit.x + 0.5) * T, (m.exit.y + 0.7) * T, () => G.go(view === 'nursery' ? 'house' : 'yard')); return true;
  };
  U.event = function (e){
    if (e.k === 'area') return PS.place(e, G.state());
    if (e.k === 'fest') return PS.fest(e, G.state());
    return null;
  };

  const small = new Map();
  function picture(id){ // a little window onto the place, for the map. world: drawn small on purpose, not cut from the big one
    const season = sky().season, key = id + season + (id === 'house' ? root.ZooBuild.key() : ''); if (small.has(key)) return small.get(key);
    const k = 2, c = document.createElement('canvas'); c.width = 184 * k; c.height = 120 * k; const g = LY.night(c.getContext('2d'), id === 'meadow' ? LY.step(0.85) : 0); g.imageSmoothingEnabled = false; g.scale(k, k);
    if (id === 'house') root.ZooBuild.mini(g, 192, 128); // house: the first room as it is
    else { const [ox, oy] = { yard: [44, 14], beach: [120, 90], forest: [40, 150], nursery: [8, 0], greenhouse: [4, 6], meadow: [86, 6] }[id], things = [], b = P.base(id, season, null, k), life = root.ZooWorldLife || {}; life.small = true; g.save(); g.translate(-ox, -oy); g.drawImage(b, 0, -b.top); P.draw(g, id, season, 0, things); things.sort((a, b) => a.y - b.y).forEach(q => q.f()); if (id === 'meadow') P.lights(g, { x: ox, y: oy, w: 184, h: 120 }, 0.85, [[176, 160, 70]], 0); g.restore(); life.small = false; }
    small.set(key, c); return c;
  }
  const HOW = { yard: 'Where it all began.', house: 'Warm, dry and full of your things.' };
  function mapPanel(){
    const s = G.state(), view = G.view(), ids = ['yard', 'house', ...PL.AREAS.map(a => a.id)];
    const card = id => { const a = PL.BY_AREA[id], shut = !PL.isOpen(s, id), n = s.animals.filter(x => x.where === id).length, chapter = a && root.ZooSim.ARCS.findIndex(x => x.id === a.after) + 1;
      return `<button class="place ${id === view ? 'here' : ''} ${shut ? 'shut' : ''}" data-go="${id}" ${shut ? 'aria-disabled="true"' : ''}><span data-pl="${id}"></span><span class="t"><b>${esc(a ? a.name : id === 'yard' ? 'The yard' : 'The house')}${!shut && a && !s.places.seen[id] ? '<em class="new" style="font-style:normal">New</em>' : ''}</b><span>${shut ? 'Opens when chapter ' + chapter + ' is done.' : esc(a ? a.note : HOW[id])}</span>${!shut && n ? `<span>${n} ${n > 1 ? 'animals' : 'animal'} here</span>` : ''}</span></button>`; };
    G.sheet(`<div class="head"><h2>The map</h2><button class="x" data-close>&times;</button></div><div class="places">${ids.map(card).join('')}</div><p class="muted">To take an animal somewhere, tap it and choose Move.</p>`, 'map');
    document.querySelectorAll('[data-pl]').forEach(x => { const src = picture(x.dataset.pl), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); x.replaceWith(c); });
    if (root.ZooHall) root.ZooHall.mapCard($('#panel .places')); // hall
    document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const id = b.dataset.go; if (!PL.isOpen(s, id)) return G.toast('The story leads there. Keep going!'); G.closePanel(); if (id !== G.view()) G.go(id); });
  }
  // where an animal could live: once there is more than the yard and the house. True when this took over the Move button
  U.choosePlace = function (a){
    const s = G.state(), ids = ['yard', 'house', ...PL.AREAS.map(x => x.id)].filter(id => PL.isOpen(s, id)); if (ids.length < 3) return false;
    G.sheet(`<div class="head"><h2>Where should ${esc(a.name || root.ZooSim.kindName(a))} go?</h2><button class="x" data-close>&times;</button></div><div class="chips">${ids.map(id => `<button class="btn ${id === a.where ? 'primary' : ''}" data-mv="${id}" ${id === a.where ? 'disabled' : ''}>${ICON[id]} ${esc(U.name(id).replace(/^./, c => c.toUpperCase()))}</button>`).join('')}</div>`, 'moveto');
    document.querySelectorAll('[data-mv]').forEach(b => b.onclick = async () => { const to = b.dataset.mv; if (await G.act({ type: 'move', id: a.id, where: to }, true)){ G.closePanel(); G.toast((a.name || 'They') + (to === G.view() ? ' came along!' : ' went to ' + PL.NAMES[to] + '.')); } });
    return true;
  };

  U.moveLabel = a => ['yard', 'house', ...PL.AREAS.map(x => x.id)].filter(id => PL.isOpen(G.state(), id)).length > 2 ? 'Move' : a.where === 'house' ? 'Let out' : 'Bring in';

  // ---------- the holiday ----------
  function festPanel(){
    const s = G.state(), f = PL.festView(s, G.now()); if (!f) return G.closePanel();
    const prize = PL.BY_OUT[f.prize];
    G.sheet(`<div class="head"><h2>${FEST_ICON[f.id]} ${esc(f.name)}</h2><button class="x" data-close>&times;</button></div>
      <p class="muted">${f.last ? 'Today is the last day.' : 'On for ' + f.days + ' days, today included.'}</p>
      <ol class="steps">${f.steps.map((x, i) => `<li class="${f.done || i < f.step ? 'done' : i === f.step ? 'now' : ''}">${esc(x)}${!f.done && i === f.step && f.of > 1 ? ` (${f.did} of ${f.of})` : ''}</li>`).join('')}</ol>
      <div class="pet"><div class="pic" id="prizePic"></div><div class="who"><b>${esc(prize.name)}</b><p class="muted">${f.done ? 'Yours. It is in the shed, or already outside.' : 'For you when all three are done, with ' + f.hearts + ' hearts.'}</p></div></div>
      <div class="chips"><button class="btn primary" id="festDeco">&#127799; Decorate outdoors</button><button class="btn" id="festShop">&#128717; Holiday things</button></div>`, 'fest');
    $('#prizePic').append(thing(f.prize, 84));
    $('#festDeco').onclick = () => { G.closePanel(); if (!PL.canDecorate(G.view())) G.go('yard'); startDeco(); };
    $('#festShop').onclick = () => shopPanel();
  }
  function thing(id, max = 90){ if (TH.PAD){ const src = TH.picture(id), c = root.ZooCrisp.fit(src, Math.min(max, Math.max(src.lw, src.lh) * 3)); c.className = 'thing'; return c; } const src = TH.picture(id), c = document.createElement('canvas'), k = Math.min(3, Math.floor(max / Math.max(src.width, src.height) * 2) / 2 || 1); c.className = 'thing'; c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.style.width = src.width * k + 'px'; c.style.height = src.height * k + 'px'; return c; }

  // ---------- the outdoor shop ----------
  function shopPanel(){
    const s = G.state(), f = PL.festival(G.now()), list = PL.OUTDOOR.filter(d => !d.gift && (!d.fest || f && f.id === d.fest)).sort((a, b) => !!b.fest - !!a.fest);
    G.sheet(`<div class="head"><h2>Outdoor things</h2><span class="hearts"><span class="heart">&#10084;</span> ${s.hearts}</span><button class="x" data-close>&times;</button></div>
      <div class="tabs"><button type="button" id="indoorsTab">Indoors</button><button type="button" class="on">Outdoors</button></div>
      <div class="grid">${list.map(d => `<div class="card"><span data-th="${d.id}"></span><b>${esc(d.name)}</b><span class="muted">${d.fest ? FEST_ICON[d.fest] + ' This holiday only. ' : ''}${s.outdoor.owned[d.id] ? 'You have ' + s.outdoor.owned[d.id] : ''}</span><button class="btn ${s.hearts >= d.price ? 'primary' : ''}" data-ob="${d.id}" ${s.hearts >= d.price ? '' : 'disabled'}>&#10084; ${d.price}</button><i data-lend="${d.id}"></i></div>`).join('')}</div>`, 'outdoors'); if (root.ZooShareUI){ const tabs = $('#indoorsTab').parentElement; tabs.before(root.ZooShareUI.strip(shopPanel)); document.querySelectorAll('[data-lend]').forEach(e => { const b = root.ZooShareUI.lend('outdoor', e.dataset.lend, () => { shopPanel(); if (deco) tray(); }); if (b) e.replaceWith(b); else e.remove(); }); } // share
    document.querySelectorAll('[data-th]').forEach(x => x.replaceWith(thing(x.dataset.th)));
    $('#indoorsTab').onclick = () => G.PANELS.shop(false, 'decor');
    document.querySelectorAll('[data-ob]').forEach(b => b.onclick = async () => { if (await G.act({ type: 'outbuy', item: b.dataset.ob }, true)){ M.sfx('coin'); G.toast('Bsaha! Out in the yard, open Things to do and tap Decorate to put it out.'); if (deco) tray(); } });
  }

  // ---------- decorating outdoors ----------
  const picked = () => { if (!deco) return null; if (deco.moving){ const p = G.state().outdoor.placed.find(q => q.uid === deco.moving); return p ? PL.BY_OUT[p.item] : null; } return deco.pick ? PL.BY_OUT[deco.pick] : null; };
  function startDeco(){ if (!PL.canDecorate(G.view())) return; deco = { pick: null, moving: null, hover: null }; G.closePanel(); tray(); refresh(); G.toast('Pick something below, then tap where it goes. Tap a placed thing to move it or put it away.'); }
  function endDeco(){ if (!deco) return; deco = null; $('#tray').hidden = true; $('#toast').classList.remove('on'); refresh(); }
  U.endDeco = endDeco;
  function tray(){
    const s = G.state(), t = $('#tray'), item = (html, on, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'item' + on; if (html) b.innerHTML = html; b.onclick = f; t.append(b); return b; };
    const at = t.scrollLeft; t.hidden = false; t.innerHTML = '';
    item('<i>&#128717;</i>Get more', ' shop', () => shopPanel());
    let any = false;
    for (const d of PL.OUTDOOR){
      const n = (s.outdoor.owned[d.id] || 0) - s.outdoor.placed.filter(p => p.item === d.id).length; if (n <= 0) continue; any = true;
      const b = item('', deco.pick === d.id && !deco.moving ? ' on' : '', () => { deco.pick = d.id; deco.moving = null; deco.hover = null; tray(); }), c = thing(d.id, 46);
      b.append(c, document.createTextNode(d.name + (n > 1 ? ' \u00D7' + n : '')));
    }
    if (!any){ const h = document.createElement('div'); h.className = 'hint'; h.textContent = s.outdoor.placed.length ? 'Everything you own is out.' : 'The shed is empty. The exchange has fences, flowers, lamps and more.'; t.append(h); }
    item('Done', ' done', endDeco); t.scrollLeft = at;
  }
  U.hover = (wx, wy) => { if (deco && picked()) deco.hover = { x: Math.floor(wx / T), y: Math.floor(wy / T) }; };
  // a tap while decorating outdoors; false when not decorating, or when it is only a walk
  U.decoTap = function (wx, wy){
    if (!deco) return false;
    const s = G.state(), view = G.view(), x = Math.floor(wx / T), y = Math.floor(wy / T);
    if (deco.moving || deco.pick){
      const d = picked(), a = deco.moving ? { type: 'outshift', uid: deco.moving, x, y } : { type: 'outplace', item: deco.pick, at: view, x, y }; if (!d) return true;
      G.act(a, true).then(r => { if (!r) return; M.sfx('place'); const left = (G.state().outdoor.owned[d.id] || 0) - G.state().outdoor.placed.filter(p => p.item === d.id).length; if (!deco) return clear(view); if (deco.moving || left <= 0) deco.pick = null; deco.moving = deco.hover = null; tray(); refresh(); clear(view); });
      return true;
    }
    const hits = PL.outAt(s, view).filter(p => { const d = PL.BY_OUT[p.item]; return x >= p.x && x < p.x + d.w && y >= p.y - (d.tall || 0) && y < p.y + d.h; });
    const p = hits.find(q => y >= q.y) || hits[0]; if (!p) return false;
    const d = PL.BY_OUT[p.item];
    G.sheet(`<div class="head"><h2>${esc(d.name)}</h2><button class="x" data-close>&times;</button></div><div class="chips"><button class="btn primary" id="omv">Move it</button><button class="btn" id="ost">Put it away</button></div>`);
    $('#omv').onclick = () => { G.closePanel(); if (!deco) return; deco.moving = p.uid; deco.pick = null; deco.hover = null; G.toast('Tap where it should go.'); };
    $('#ost').onclick = async () => { G.closePanel(); if (await G.act({ type: 'outstow', uid: p.uid }, true) && deco){ tray(); refresh(); } };
    return true;
  };
  // nobody is left standing inside a thing that has just been put down, and the keeper is never shut in
  function clear(view){
    if (view !== G.view()) return;
    const gr = U.ground(view), m = PL.mapOf(view), seen = PL.reach(m, PL.outAt(G.state(), view), view === 'yard' ? { x: 6, y: 6 } : m.exit);
    const near = (px, py, ok) => { let best = null, bd = 1e9; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (ok(x, y)){ const d = (x + 0.5 - px / T) ** 2 + (y + 0.7 - py / T) ** 2; if (d < bd){ bd = d; best = [(x + 0.5) * T, (y + 0.7) * T]; } } return best; };
    const me = G.me, free = (x, y) => !!seen[y * m.w + x]; if (!free(Math.floor(me.x / T), Math.floor(me.y / T))){ const n = near(me.x, me.y, free); if (n){ me.path = []; [me.x, me.y] = n; } }
    for (const a of G.state().animals){ const p = G.pets.get(a.id); if (!p || p.where !== view) continue; const x = Math.floor(p.x / T), y = Math.floor(p.y / T); if (gr.walk(x, y) || gr.water.some(w => w[0] === x && w[1] === y)) continue; const n = near(p.x, p.y, gr.walk); if (n){ [p.x, p.y] = n; p.tx = p.x; p.ty = p.y; } }
  }
  U.clear = clear;
  U.decorating = () => !!deco;
  root.ZooPlacesPage = U;
})(typeof self !== 'undefined' ? self : this);
