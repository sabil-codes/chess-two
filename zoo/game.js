// The zoo page: the yard and the house, the keeper walking about, the animals wandering, the panels, and the server.
// The server (server/zoo.js) decides every change with zoo/sim.js; this page shows the answer and plays the cutscenes.
(function (){
  'use strict';
  const Z = window.ZooSim, A = window.ZooArt, M = window.ZooMusic, Sc = window.ZooScenes, T = A.T;
  const $ = s => document.querySelector(s);
  const world = $('#world'), sceneCv = $('#scene');
  let g = world.getContext('2d', { alpha: false }); // what draw() paints on: the screen, or a photo (still, below)
  let S = null, keeper = 'Hanan', admin = false, board = [], view = 'yard', last = performance.now(), busy = false, ready = false;
  // the tune of where the keeper is: everything that hands the sound back to the place calls this
  const LY = window.ZooLayers; // layers: what keeps drawing quick (zoo/layers.js)
  const PP = window.ZooPlacesPage; // the other places, seasons, weather, holidays (zoo/places-page.js)
  const placeTune = (where = view) => M.play(PP.tune(where));
  const me = { x: 7.5 * T, y: 8.5 * T, dir: 'down', path: [], moving: false, after: null, step: 0, on: undefined }; // on: the clothes in a photo; undefined: what the keeper wears now
  const pets = new Map(); // id -> where the animal is on screen (the page's own; the server does not know)
  let LVW = null; // living: made further down
  let deco = null; // decorating: {pick: item id or {uid}, moving}
  let cam = { x: 0, y: 0, s: 3 }, open = null, panelTimer = 0;
  const VO = window.ZooVoice || { play(){}, tap(){}, greet(){}, after(){}, around(){} }; // voices: what the animals sound like (zoo/voices.js)
  let away = null, shot = false; // away: this keeper's own zoo, kept while S is somebody else's (zoo/visit.js); shot: drawing a photo

  // ---------- talking to the server ----------
  // first day: every call says who this page belongs to, and whether it is the admin's practice zoo (/zoo#try)
  const TRY = /^#try\b/.test(location.hash); let who = '', tried = false;
  async function api(url, body){
    const says = Object.assign({}, body ? { 'content-type': 'application/json' } : {}, who ? { 'x-zoo-who': who } : {}, TRY ? { 'x-zoo-try': tried ? 'on' : 'new' } : {});
    const r = await fetch(url, body ? { method: 'POST', headers: says, body: JSON.stringify(body), credentials: 'same-origin' } : { headers: says, credentials: 'same-origin' });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 409 && j && j.other){ location.reload(); return new Promise(() => {}); }
    if (j && j.who) who = String(j.who); tried = true;
    if (!r.ok && !(j && j.state)) throw new Error((j && j.error) || 'Something went wrong. Try again.');
    return j;
  }
  async function act(a, quiet){
    if (away){ toast('You are only visiting. Nothing here can be changed.'); return null; }
    if (busy) return null;
    busy = true; const was = S;
    try {
      const j = await api('/api/zoo/act', a);
      take(j);
      if (j.ok && window.ZooFirst) ZooFirst.did(a, was); // first day
      if (j.ok) holding(a);
      if (!j.ok){ toast(j.error); M.sfx('nope'); return null; }
      if (!quiet && j.said) M.sfx(j.said);
      VO.after(a, j); // voices
      await events();
      return j;
    } catch (e) { toast(e.message); return null; } finally { busy = false; }
  }
  // first day: the keeper is seen doing it: the baby in her arms, the bottle, the watering can. It lasts until the card is closed, and a moment more
  function holding(a){
    const x = S.animals.find(q => q.id === a.id), grows = a.type === 'outplace' && ['hedge', 'daisies', 'tulips', 'roses', 'archway', 'blossomtree'].includes(a.item);
    const pose = a.type === 'cuddle' && x && x.stage === 0 ? 'baby' : a.type === 'feed' && a.food === 'milk' ? 'bottle' : grows ? 'can' : null;
    if (pose) Object.assign(me, { pose, held: pose === 'baby' ? x.id : 0, genes: x ? x.genes : undefined, holds: 2.4 });
  }
  function take(j){
    if (!j || !j.state) return;
    if (window.ZooGifts) ZooGifts.count(j.post);
    if (away){ away = j.state; return; }
    S = j.state; board = j.board || board; if (j.keeper) keeper = j.keeper; admin = !!j.admin;
    $('#heartN').textContent = S.hearts;
    const st = Z.storyView(S);
    $('#goalArc').textContent = st.finished ? 'Free roam' : 'Chapter ' + st.chapter + ': ' + st.name;
    $('#goalText').textContent = st.finished ? 'Every chapter done. The zoo is yours.' : st.steps[st.step] || '';
    $('#rescueDot').hidden = !board.some(b => !b.taken);
    syncPets(); PP.refresh();
    if (LVW) LVW.take(); // living: today's wishes
    if (window.ZooFirst) ZooFirst.sync(); // first day: what to do now, and which buttons there are
    if (window.ZooThingsUI) window.ZooThingsUI.sync(); // things: what the keeper wears
    if (open) refreshPanel();
  }
  // cutscenes for what just happened, one after another, then tell the server they were seen
  async function events(){
    if (!S || away || !S.events.length || Sc.active()) return;
    const list = S.events.slice();
    for (const e of list){
      if (e.k === 'grow'){ VO.play(e, 'happy', { wait: 4 }); await scene(Sc.grow(e)); } // voices: as the picture clears
      else if (e.k === 'hatch'){ VO.play(e, 'hello', { wait: 3.3 }); await scene(Sc.hatch(e)); }
      else if (e.k === 'arc') await scene(Sc.arc(e, keeper));
      else if (e.k === 'farewell') await scene(Sc.farewell(e));
      else if (e.k === 'area' || e.k === 'fest') await scene(PP.event(e)); // a new place, a holiday
      else if (e.k === 'arrive' && window.ZooFirst) ZooFirst.arrived(e); // first day: everyone gets an introduction
      else if (e.k === 'arrive') toast(e.kind + ' is here! It is ' + e.need + '.');
      else if (e.k === 'egg') toast(e.parents[0] + ' and ' + e.parents[1] + ' made an egg! It will hatch in the nest.');
      else if (e.k === 'rehome') toast(e.name + ' went to a forever home. Thank you for loving them.');
      else if (window.ZooStory){ const shots = window.ZooStory.event(e); if (shots) await scene(shots); } // chapters 7 to 12, letters
    }
    if (LVW) LVW.news(list); // living: new friends
    busy = false;
    const j = await api('/api/zoo/act', { type: 'seen' }).catch(() => null);
    if (j) take(j);
    placeTune();
    if (window.ZooStory) window.ZooStory.after(list); // a new chapter shows what to do first
  }
  async function scene(shots){ closePanel(); await Sc.play(sceneCv, shots); }

  // ---------- where the animals are ----------
  function syncPets(){
    const alive = new Set();
    for (const a of S.animals){
      alive.add(a.id);
      let p = pets.get(a.id);
      if (!p || p.where !== a.where){ const spot = randomSpot(a.where, a); p = { x: spot.x, y: spot.y, tx: spot.x, ty: spot.y, wait: Math.random() * 3, face: 1, where: a.where, hop: 0, said: null, saidT: 0 }; pets.set(a.id, p); }
    }
    for (const id of [...pets.keys()]) if (!alive.has(id)) pets.delete(id);
  }
  function randomSpot(where, a){
    for (let k = 0; k < 60; k++){
      if (where === 'house'){
        const x = 1 + Math.floor(Math.random() * (Z.ROOM.w - 2)), y = Z.ROOM.wall + 1 + Math.floor(Math.random() * (Z.ROOM.h - Z.ROOM.wall - 2));
        if (houseWalk(x, y)) return { x: (x + 0.5) * T, y: (y + 0.8) * T };
      } else {
        const y = PP.ground(where), x = 1 + Math.floor(Math.random() * (y.W - 2)), yy = 2 + Math.floor(Math.random() * (y.H - 4));
        const wet = y.water.some(w => w[0] === x && w[1] === yy);
        if (y.walk(x, yy) || (wet && a && swims(a))) return { x: (x + 0.5) * T, y: (yy + 0.8) * T };
      }
    }
    return { x: 10 * T, y: 10 * T };
  }
  const swims = Z.swims;
  function houseWalk(x, y){
    if (x < 0 || y < Z.ROOM.wall || x >= Z.ROOM.w || y >= Z.ROOM.h) return false;
    for (const p of S ? S.decor.placed : []){
      const d = Z.BY_DECOR[p.item]; if (!d || d.wall || ['rug', 'heartrug', 'blanket'].includes(d.id)) continue;
      if (x >= p.x && x < p.x + d.w && y >= p.y && y < p.y + d.h) return false;
    }
    return true;
  }
  function walkable(x, y){ return view === 'house' ? houseWalk(x, y) : PP.ground(view).walk(x, y); }

  // ---------- moving the keeper ----------
  // the shortest way over tiles (breadth first: the maps are small)
  function route(fx, fy, tx, ty){
    const map = view === 'house' ? Z.ROOM : PP.dims(view), W = map.w, H = map.h;
    const start = [Math.floor(fx / T), Math.floor(fy / T)], goal = [Math.floor(tx / T), Math.floor(ty / T)];
    if (!walkable(goal[0], goal[1])){ // walk next to it instead
      let best = null, bd = 1e9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++){ const x = goal[0] + dx, y = goal[1] + dy; if (walkable(x, y)){ const d = dx * dx + dy * dy; if (d < bd){ bd = d; best = [x, y]; } } }
      if (!best) return [];
      goal[0] = best[0]; goal[1] = best[1];
    }
    const key = (x, y) => y * W + x, prev = new Map([[key(start[0], start[1]), null]]), q = [start];
    while (q.length){
      const [x, y] = q.shift();
      if (x === goal[0] && y === goal[1]) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(k) || !walkable(nx, ny)) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(key(goal[0], goal[1]))) return [];
    const out = []; let c = goal;
    while (c){ out.unshift([(c[0] + 0.5) * T, (c[1] + 0.7) * T]); c = prev.get(key(c[0], c[1])); }
    out.shift();
    return out;
  }
  function walkTo(x, y, after){ me.path = route(me.x, me.y, x, y); me.after = after || null; if (!me.path.length && after){ me.after = null; after(); } }

  // ---------- the frame ----------
  function frame(now){
    const gone = now - last, dt = Math.min(0.05, gone / 1000); last = now;
    if (ready && !Sc.active() && !(window.ZooMini && ZooMini.active())){ update(dt, now / 1000); if (!(window.ZooPhoto && ZooPhoto.active())){ draw(now / 1000); if (LY.pace(gone)) resize(); } }
    if (!document.hidden) next = requestAnimationFrame(frame);
  }
  // nobody is looking: no frames and no music. Both go on where they were
  let next = 0;
  document.addEventListener('visibilitychange', () => { M.rest(document.hidden); cancelAnimationFrame(next); if (!document.hidden && ready){ last = performance.now(); next = requestAnimationFrame(frame); } });
  function update(dt, t){
    if (me.pose && me.holds != null && !open && (me.holds -= dt) <= 0) me.pose = me.holds = me.held = null; // first day: hands free again
    // the keeper
    if (me.path.length){
      const [tx, ty] = me.path[0], dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy), sp = 62 * dt;
      if (Math.abs(dx) > Math.abs(dy)) me.dir = dx > 0 ? 'right' : 'left'; else me.dir = dy > 0 ? 'down' : 'up';
      if (d <= sp){ me.x = tx; me.y = ty; me.path.shift(); if (!me.path.length && me.after){ const f = me.after; me.after = null; f(); } }
      else { me.x += dx / d * sp; me.y += dy / d * sp; }
      me.moving = true; me.step += dt * 6;
    } else me.moving = false;
    // the animals wander about their side
    if (LVW) LVW.update(dt, t); else for (const a of S.animals){
      const p = pets.get(a.id); if (!p || p.where !== view) continue;
      const slow = Z.mood(a) === 'wilting' || a.sick ? 0.4 : 1;
      if (p.wait > 0){ p.wait -= dt; continue; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), sp = (a.stage === 0 ? 16 : 22) * slow * dt;
      if (d < 1){ p.wait = 1.5 + Math.random() * 4; const s = randomSpot(a.where, a); if (Math.hypot(s.x - p.x, s.y - p.y) < 7 * T){ p.tx = s.x; p.ty = s.y; } continue; }
      p.x += dx / d * Math.min(sp, d); p.y += dy / d * Math.min(sp, d); p.face = dx < 0 ? -1 : 1; p.hop += dt;
    }
    // voices: now and then one of those on the screen calls
    if (!open && !deco) VO.around(S.animals, a => { const p = pets.get(a.id); if (!p || p.where !== view || p.act && p.act.k === 'sleep') return null; const x = ((p.x - cam.x) * cam.s / world.width) * 2 - 1, y = (p.y - cam.y) * cam.s / world.height; return Math.abs(x) > 1 || y < 0 || y > 1 ? null : x; });
    // the camera follows the keeper in the yard; the house fits the screen
    const cw = world.width, ch = world.height;
    if (PP.outdoor(view)){
      // about 18 tiles across on a wide screen, 12 on a phone held upright
      const across = ch > cw * 1.15 ? 12 : 18;
      cam.s = Math.max(2, 2 * Math.round(Math.min(cw / (across * T), ch / (11 * T)) / 2)); // world: even, for there are two pixels to a unit
      const vw = cw / cam.s, vh = ch / cam.s, Y = PP.dims(view);
      cam.x = Math.max(0, Math.min(Y.w * T - vw, me.x - vw / 2)); 
      // world: a little of the country above and below the map is seen too, so a tall phone shows the house clear of the buttons at the top, and the last rows and the railway clear of the dock
      const lo = ch > cw * 1.15 ? -60 : -44, hi = Y.h * T - vh + 86 * dpr() / cam.s + (view === 'yard' ? 30 : 4);
      cam.y = hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, me.y - vh * 0.52));
      if (vw > Y.w * T) cam.x = (Y.w * T - vw) / 2;
    } else {
      const R = view === 'house' ? Z.ROOM : PP.dims(view), room = { w: R.w * T, h: (R.h + 1) * T };
      // world: an even number, as outdoors; the nearest one, so on some screens a room is a little larger than the space and the camera follows the keeper in it. While decorating all of it shows
      const bars = Math.min(150 * dpr(), ch * 0.2), fit = Math.min(cw / (room.w + 2), (ch - bars) / room.h) / 2; cam.s = Math.max(2, 2 * (deco ? Math.floor(fit) : Math.round(fit)));
      const vw = cw / cam.s, vh = ch / cam.s, bar = bars / 2 / cam.s, in_ = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      cam.x = room.w + 2 <= vw ? -(vw - room.w) / 2 : in_(me.x - vw / 2, -4, room.w + 4 - vw); cam.y = room.h <= vh - bar * 2 + 1 ? -(vh - room.h) / 2 + 8 : in_(me.y - vh / 2, -bar, room.h + bar - vh);
    }
  }
  const dpr = () => Math.min(LY.most, window.devicePixelRatio || 1);
  function resize(){ const k = dpr(); world.width = Math.round(innerWidth * k); world.height = Math.round(innerHeight * k); LY.forget(); }

  const lowCv = document.createElement('canvas'), lowShot = document.createElement('canvas'); let lowCam = null; // world: the small picture, on screen and for photos
  let signs = []; // polish: speech bubbles, drawn last of all
  function draw(t){
    signs = [];
    // world: painted small, two pixels to a unit, and laid down whole at the end, each pixel cam.s / 2 dots of the screen
    const real = g, P = cam.s / 2, X0 = Math.floor(cam.x * 2 + 0.001), Y0 = Math.floor(cam.y * 2 + 0.001), dark = PP.nightIn(view), at = [2, 0, 0, 2, -X0, -Y0], things = [], low = shot ? lowShot : lowCv, lw = Math.ceil(real.canvas.width / P) + 1, lh = Math.ceil(real.canvas.height / P) + 1;
    if (low.width !== lw || low.height !== lh){ low.width = lw; low.height = lh; } g = low.getContext('2d', { alpha: false }); g.globalAlpha = 1; lowCam = { x: X0 / 2, y: Y0 / 2, w: lw / 2, h: lh / 2 };
    // the still part of the place: the same picture until the camera or something in it moves (layers.js)
    const ground = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = PP.beyond(view); c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(...at); const n = LY.night(c, dark); if (!PP.outdoor(view)) PP.around(n, view, c.canvas.width / 2, c.canvas.height / 2, cam); /* world */ if (view === 'house'){ room(n); if (LVW && !shot) LVW.duskRound(c); } else PP.ground0(n, view); };
    g.imageSmoothingEnabled = false;
    if (shot) ground(g); else LY.still(g, [view, dark, at, view === 'house' ? roomKey() : PP.groundKey(view)].join('|'), ground);
    g.setTransform(...at);
    const lowG = g; g = LY.night(lowG, dark); // from here to the lights, everything is painted in the colours of the hour
    if (view !== 'house') PP.draw(g, view, t, things); else drawRoom(g, t, things);
    for (const a of S.animals){ const p = pets.get(a.id); if (p && p.where === view && !(me.held === a.id && me.pose && !shot)) things.push({ y: LVW ? LVW.depth(p) : p.y, f: () => drawPet(a, p, t) }); }
    if (window.ZooGifts) ZooGifts.things(things, g, view, t, !shot && !away);
    things.push({ y: me.y, f: () => drawKeeper(t) });
    if (window.ZooStory) window.ZooStory.things(things, g, view, t);
    if (window.ZooFirst && !shot && !away) ZooFirst.things(things, g, view, t); // first day: the basket
    things.sort((x, y) => x.y - y.y).forEach(x => x.f());
    if (view !== 'house') PP.weather(g, view, t);
    g = LY.night(lowG, 0);
    if (view !== 'house') PP.over(g, view, t); // the lights of the night
    if (LVW && !shot) LVW.after(g, t); // living: hearts in the air, and the night
    signs.forEach(f => f());
    if (view === 'house' && deco) drawGrid(t);
    if (view === 'yard' && !shot && Math.floor(t * 2) % 2 === 0 && Math.hypot(me.x - (A.YARD.door.x + 0.5) * T, me.y - (A.YARD.door.y + 0.5) * T) < 3 * T){
      const ax = (A.YARD.door.x + 0.5) * T, ay = (A.YARD.door.y - 0.5) * T; g.fillStyle = '#8a5a7a'; g.fillRect(ax - 3.5, ay - 0.5, 7, 2); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) g.fillRect(ax - 3 + i / 2, ay + i / 2, 6 - i, 0.5); // world
    }
    lowCam = null; g = real; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(low, X0 * P - Math.round(cam.x * cam.s), Y0 * P - Math.round(cam.y * cam.s), lw * P, lh * P);
  }
  // A described place painted on another canvas (zoo/photo.js) by the game's own drawing, so whatever draw() learns to show
  // is in photos too. st: a zoo to draw, spots: animal id -> {x, y, f}, who: the keeper's {x, y, dir} or null.
  function still(cv, st, place, spots, who, cx, cy, k, t, sky){
    const was = [S, g, view, cam, deco], my = Object.assign({}, me), had = [...pets];
    try {
      if (window.ZooWorldLife) ZooWorldLife.photo = true; // world: nothing to find in a photo
      shot = true; S = st; g = cv.getContext('2d'); view = place; cam = { x: cx, y: cy, s: k }; deco = null;
      Object.assign(me, { moving: false, step: 0, pose: null, on: undefined }, who || { x: -999, y: -999 });
      pets.clear(); for (const [id, p] of spots) pets.set(id, { x: p.x, y: p.y, tx: p.x, ty: p.y, wait: 9, face: p.f, where: place, hop: 0, said: null, saidT: 0 });
      PP.under(sky, () => draw(t));
    } finally { shot = false; if (window.ZooWorldLife) ZooWorldLife.photo = false; [S, g, view, cam, deco] = was; Object.assign(me, my); pets.clear(); for (const [id, p] of had) pets.set(id, p); }
  }
  // somebody else's zoo on the screen, to look at (zoo/visit.js); null comes home
  function lookAt(st){
    if (!st && !away) return;
    const first = !away || !st;
    if (st){ if (!away) away = S; S = st; } else { S = away; away = null; }
    if (first){ closePanel(); pets.clear(); me.after = null; go('yard'); }
    syncPets(); PP.refresh();
  }
  function drawKeeper(t){
    if (window.ZooKeeper){ g.fillStyle = 'rgba(38,44,74,0.22)'; g.beginPath(); g.ellipse(me.x, me.y, 7, 2.4, 0, 0, 7); g.fill(); return window.ZooKeeper.draw(g, me.x, me.y, { dir: me.dir, moving: me.moving, step: me.step, t, pose: me.pose, genes: me.genes, outfit: me.on && window.ZooThingsArt ? window.ZooThingsArt.outfit(me.on) : undefined }); }
    const step = me.moving ? 1 + (Math.floor(me.step) % 2) : 0;
    const img = A.keeper(me.dir, step);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(me.x, me.y, 6, 2.5, 0, 0, 7); g.fill();
    g.drawImage(img, Math.round(me.x - 8), Math.round(me.y - 23));
  }
  function drawPet(a, p, t){
    const m = Z.mood(a), wilt = m === 'wilting', lp = LVW && LVW.pose(a, p, t), moving = LVW ? !!(lp && lp.moving) : p.wait <= 0 && Math.hypot(p.tx - p.x, p.ty - p.y) > 1; // lp: living, what it is doing
    const blink = (t + a.id * 0.7) % 4 < 0.15, fr = blink ? 2 : moving ? (Math.floor(t * 6) % 2 ? 3 : 0) : Math.floor(t * 1.6 + a.id) % 2;
    // hd: walking from the side, else facing the keeper; curled up asleep. A new picture may come a frame late (HD.soon)
    const HD = window.ZooHD, calm = window.ZooSettings.calm(), lies = lp && lp.fr === 4, sits = lp && lp.fr === 5, look = HD && HD.moodOf(a, lies), glad = p.said && p.said !== 'meh' && t - p.saidT < 1.6;
    const size = HD ? [32, 38, 43][a.stage] || 32 : a.stage === 0 ? 26 : a.stage === 1 ? 30 : 32;
    const k = Math.max(1, Math.round(cam.s / 2)), grid = Math.round(size * cam.s / k / 2) * 2; // hd: two of its dots to a unit, each k dots of the screen
    const img = HD ? (p.pic = HD.soon(a.genes, a.stage, { grid, pose: lies ? 'curl' : moving && !sits ? 'side' : 'front', frame: moving ? Math.floor(t * (a.stage === 0 ? 15 : 12) + a.id) % 8 : Math.floor(t * 1.6) % 2, blink: blink && !lies, breath: !moving && !calm && Math.sin(t * (lies ? 1.3 : 2.1) + a.id) > 0.2, wilt, mud: look.mud, mood: glad && !lies ? 'love' : look.mood, plain: true }, p.pic, shot)) : A.animal(a.genes, a.stage, lp && lp.fr != null && !(blink && lp.fr < 4) ? lp.fr : fr, wilt);
    const hop = moving && !calm ? Math.abs(Math.sin(t * 9)) * (HD ? 0.8 : 2) : 0, dot = v => HD ? Math.round(v * 2) / 2 : Math.round(v); // whole pixels, two to a unit
    const tile = [Math.floor(p.x / T), Math.floor(p.y / T)], wet = view !== 'house' && PP.ground(view).water.some(w => w[0] === tile[0] && w[1] === tile[1]);
    g.save();
    if (!wet && !(lp && lp.still && p.act.uid)){ g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(p.x, p.y, size * 0.28, 2.5, 0, 0, 7); g.fill(); }
    g.translate(dot(p.x), dot(p.y - hop)); if (lp && lp.still){ g.translate(dot(lp.dx), dot(lp.dy)); if (lp.rot) g.rotate(lp.rot); } if (p.face < 0) g.scale(-1, 1);
    if (wet){ g.beginPath(); g.rect(-size, -size, size * 2, size - 7); g.clip(); }
    if (HD) HD.put(g, img, -grid * k / cam.s / 2, -grid * k / cam.s * 0.93, grid * k / cam.s); else g.drawImage(img, -size / 2, -size + 2, size, size);
    g.restore();
    if (wet){ g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1; g.beginPath(); g.ellipse(p.x, p.y - 7, size * 0.35 + Math.sin(t * 3) * 1.5, 2, 0, 0, 7); g.stroke(); }
    // a bubble with the worst need, or a heart now and then when all is well
    const icon = LVW && LVW.quiet(a, p, t) ? null : m === 'happy' ? ((t + a.id) % 6 < 1.2 ? 'happy' : null) : m === 'ok' ? null : m;
    if (icon){
      signs.push(() => window.ZooNeeds.bubble(g, icon, p.x + 4, p.y - size - 9, t)); // polish: over the night and the weather, where it can be read
    }
    if (LVW) LVW.over(g, a, p, t, size); // living: wishes, dreams
    if (p.said && t - p.saidT < 1.2){ const ic = A.icon(p.said === 'love' || p.said === 'yum' || p.said === 'play' || p.said === 'better' || p.said === 'splash' ? 'happy' : 'sulky'); g.globalAlpha = 1 - (t - p.saidT) / 1.2; g.drawImage(ic, p.x - 4, p.y - size - 12 - (t - p.saidT) * 12); g.globalAlpha = 1; }
  }
  const flatDecor = d => d.wall || ['rug', 'heartrug', 'blanket'].includes(d.id);
  const roomKey = () => (LVW ? LVW.evening() : '') + S.decor.wall + S.decor.floor + (deco ? deco.moving : '') + S.decor.placed.map(p => p.item + p.x + ',' + p.y).join();
  // the room itself with what lies or hangs flat in it
  function room(g){
    const R = Z.ROOM;
    for (let y = 0; y < R.wall; y++) for (let x = 0; x < R.w; x++) g.drawImage(A.wallTile(S.decor.wall), x * T, y * T);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, R.wall * T - 2, R.w * T, 2);
    for (let y = R.wall; y < R.h; y++) for (let x = 0; x < R.w; x++) g.drawImage(A.floorTile(S.decor.floor, x, y), x * T, y * T);
    // walls round the room and the door at the bottom
    g.fillStyle = '#6b4a3a'; g.fillRect(-4, -4, R.w * T + 8, 4); g.fillRect(-4, 0, 4, R.h * T + 4); g.fillRect(R.w * T, 0, 4, R.h * T + 4);
    g.fillRect(-4, R.h * T, (R.w / 2 - 1) * T + 4, 4); g.fillRect((R.w / 2 + 1) * T, R.h * T, (R.w / 2 - 1) * T + 4, 4);
    g.fillStyle = '#e8a87c'; g.fillRect((R.w / 2 - 1) * T, R.h * T, 2 * T, T * 0.6); g.fillStyle = '#d98a5f'; for (let i = 0; i < 4; i++) g.fillRect((R.w / 2 - 1) * T + 3 + i * 7, R.h * T + 3, 3, 4);
    for (const p of S.decor.placed){ const d = Z.BY_DECOR[p.item]; if (!d || !flatDecor(d)) continue; if (deco && deco.moving === p.uid) g.globalAlpha = 0.5; g.drawImage(A.decor(d.id, d.w, d.h), p.x * T, p.y * T); g.globalAlpha = 1; }
  }
  // what stands in it, in the line-up by its bottom edge
  function drawRoom(g, t, things){
    for (const p of S.decor.placed){
      const d = Z.BY_DECOR[p.item]; if (!d || flatDecor(d)) continue;
      const img = A.decor(d.id, d.w, d.h);
      const f = () => { if (deco && deco.moving === p.uid) g.globalAlpha = 0.5; const nd = LVW && d.toy ? LVW.nudge(p.uid, t) : [0, 0]; g.drawImage(img, p.x * T + Math.round(nd[0]), p.y * T + Math.round(nd[1])); g.globalAlpha = 1; if (d.nest) S.eggs.forEach((e, i) => g.drawImage(A.egg(e.genes), p.x * T + 2 + i * 9, p.y * T - 4 + Math.sin(t * 4 + i) * 0.6, 12, 12)); };
      things.push({ y: (p.y + d.h) * T - 1, f });
    }
  }
  function drawGrid(t){
    const R = Z.ROOM; g.strokeStyle = 'rgba(255,122,162,0.35)'; g.lineWidth = 0.5;
    for (let x = 0; x <= R.w; x++){ g.beginPath(); g.moveTo(x * T, 0); g.lineTo(x * T, R.h * T); g.stroke(); }
    for (let y = 0; y <= R.h; y++){ g.beginPath(); g.moveTo(0, y * T); g.lineTo(R.w * T, y * T); g.stroke(); }
    if (deco.hover){ const d = deco.hover.d, ok = Z.fits(S, d, deco.hover.x, deco.hover.y, deco.moving || -1); g.fillStyle = ok ? 'rgba(108,199,168,0.45)' : 'rgba(232,93,117,0.45)'; g.fillRect(deco.hover.x * T, deco.hover.y * T, d.w * T, d.h * T); }
  }

  // ---------- taps on the world ----------
  function toWorld(e){ const k = dpr(); return [(e.clientX * k) / cam.s + cam.x, (e.clientY * k) / cam.s + cam.y]; }
  function onTap(e){
    M.unlock();
    if (Sc.active()) return;
    if (!ready) return;
    const [wx, wy] = toWorld(e);
    if (view === 'house' && deco) return decoTap(wx, wy);
    if (PP.decoTap(wx, wy)) return;
    if (window.ZooStory && window.ZooStory.tap(wx, wy, view)) return;
    if (window.ZooFirst && !away && ZooFirst.tap(wx, wy, view)) return; // first day
    if (window.ZooWorldLife && ZooWorldLife.first(wx, wy, view)) return; // world: a small find
    // an animal?
    let hit = null, hd = 1e9;
    for (const a of S.animals){ const p = pets.get(a.id); if (!p || p.where !== view) continue; const d = Math.hypot(wx - p.x, wy - (p.y - 10)); if (d < 14 && d < hd){ hd = d; hit = a; } }
    if (hit){ const p = pets.get(hit.id); p.wait = 2.5; if (LVW) LVW.poke(hit.id); M.sfx('tap'); VO.tap(hit); /* voices */ walkTo(p.x + (me.x < p.x ? -12 : 12), p.y, () => { me.dir = me.x < p.x ? 'right' : 'left'; showPet(hit.id); }); return; }
    if (PP.tapGate(wx, wy)) return;
    if (window.ZooGifts && !away && ZooGifts.tap(wx, wy, view)) return;
    if (window.ZooWorldLife && view !== 'house' && ZooWorldLife.tap(wx, wy, view)) return; // world: what answers a tap
    if (view === 'yard'){
      const D = A.YARD.door, tx = Math.floor(wx / T), ty = Math.floor(wy / T);
      if (tx >= D.x - 1 && tx <= D.x + 1 && ty >= D.y - 2 && ty <= D.y) return walkTo((D.x + 0.5) * T, (D.y + 0.5) * T, () => go('house'));
    } else if (view === 'house'){
      const R = Z.ROOM, tx = Math.floor(wx / T), ty = Math.floor(wy / T);
      if (ty >= R.h - 1 && (tx === R.w / 2 - 1 || tx === R.w / 2)) return walkTo((R.w / 2) * T, (R.h - 0.4) * T, () => go('yard'));
    }
    if (window.ZooThingsUI && window.ZooThingsUI.tap(wx, wy, Math.floor(wx / T), Math.floor(wy / T), me)) return; // things: the kitchen, the vet corner, the keeper
    walkTo(wx, wy);
  }
  world.addEventListener('pointerup', onTap);
  world.addEventListener('pointermove', e => { if (view !== 'house') PP.hover(...toWorld(e)); if (deco && view === 'house'){ const [wx, wy] = toWorld(e), d = pickDef(); if (d) deco.hover = { d, x: Math.floor(wx / T), y: Math.floor(wy / T) }; } });
  sceneCv.addEventListener('pointerup', e => { M.unlock(); Sc.tapAt(e.clientX, e.clientY); });
  addEventListener('keydown', e => { if (Sc.active() && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')){ e.preventDefault(); if (e.key === 'Escape') Sc.skip(); else Sc.next(); } else if (e.key === 'Escape') closePanel(); });

  function go(where){
    const from = view; view = where; me.path = []; me.after = null; if (where !== 'house') endDeco();
    if (where === 'house'){ me.x = (Z.ROOM.w / 2) * T; me.y = (Z.ROOM.h - 0.5) * T; me.dir = 'up'; }
    else if (where === 'yard'){ const D = A.YARD.door; me.x = (D.x + 0.5) * T; me.y = (D.y + 0.7) * T; me.dir = 'down'; endDeco(); }
    if (LVW) LVW.enter(); // living: whoever sleeps is in bed already
    $('#placeLabel').textContent = where === 'house' ? 'Decorate' : 'Go inside';
    PP.arrive(where, from);
    M.sfx('open'); placeTune(where);
  }
  $('#placeBtn').addEventListener('click', () => { M.unlock(); if (PP.placeBtn()) return; if (view === 'yard') go('house'); else if (deco) endDeco(); else startDeco(); });

  // ---------- decorating ----------
  function pickDef(){ if (!deco || !deco.pick) return null; if (deco.moving){ const p = S.decor.placed.find(q => q.uid === deco.moving); return p && Z.BY_DECOR[p.item]; } return Z.BY_DECOR[deco.pick]; }
  function startDeco(){ deco = { pick: null, moving: null, hover: null }; closePanel(); tray(); $('#placeBtn').classList.add('on'); if (!(window.ZooFirst && ZooFirst.on() && !S.story.arc)) toast('Pick something below, then tap where it goes. Tap a placed thing to move it or put it away.'); }
  function endDeco(){ if (!deco) return; deco = null; $('#tray').hidden = true; $('#placeBtn').classList.remove('on'); $('#toast').classList.remove('on'); }
  function tray(){
    const t = $('#tray'); t.hidden = false; t.innerHTML = '';
    const counts = {};
    for (const [id, n] of Object.entries(S.decor.owned)) counts[id] = n - S.decor.placed.filter(p => p.item === id).length;
    const items = Object.entries(counts).filter(([, n]) => n > 0);
    if (!items.length){ const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'Everything you own is out. The shop has more.'; t.appendChild(h); }
    for (const [id, n] of items){
      const d = Z.BY_DECOR[id], b = document.createElement('button'); b.type = 'button'; b.className = 'item' + (deco.pick === id && !deco.moving ? ' on' : '');
      const c = A.decor(id, d.w, d.h), cc = document.createElement('canvas'); cc.width = c.width; cc.height = c.height; cc.getContext('2d').drawImage(c, 0, 0);
      b.append(cc, document.createTextNode(d.name + (n > 1 ? ' \u00D7' + n : '')));
      b.addEventListener('click', () => { deco.pick = id; deco.moving = null; tray(); });
      t.appendChild(b);
    }
    for (const kind of ['wall', 'floor']){
      const list = kind === 'wall' ? S.decor.walls : S.decor.floors; if (list.length < 2) continue;
      for (const id of list){ const b = document.createElement('button'); b.type = 'button'; b.className = 'item' + (S.decor[kind] === id ? ' on' : ''); const c = kind === 'wall' ? A.wallTile(id) : A.floorTile(id, 0, 0), cc = document.createElement('canvas'); cc.width = cc.height = 16; cc.getContext('2d').drawImage(c, 0, 0); b.append(cc, document.createTextNode((kind === 'wall' ? Z.WALLS : Z.FLOORS).find(x => x.id === id).name)); b.addEventListener('click', async () => { await act({ type: kind, id }, true); tray(); }); t.appendChild(b); }
    }
    const done = document.createElement('button'); done.type = 'button'; done.className = 'item done'; done.textContent = 'Done'; done.addEventListener('click', endDeco); t.appendChild(done);
  }
  async function decoTap(wx, wy){
    const x = Math.floor(wx / T), y = Math.floor(wy / T);
    if (deco.moving){ const uid = deco.moving; const r = await act({ type: 'shift', uid, x, y }, true); if (r){ M.sfx('place'); deco.moving = null; deco.pick = null; tray(); } return; }
    if (deco.pick){ const r = await act({ type: 'place', item: deco.pick, x, y }, true); if (r){ M.sfx('place'); deco.pick = null; tray(); } return; }
    // a placed thing: move it or put it away
    const p = S.decor.placed.slice().reverse().find(q => { const d = Z.BY_DECOR[q.item]; return x >= q.x && x < q.x + d.w && y >= q.y && y < q.y + d.h; });
    if (!p) return;
    const d = Z.BY_DECOR[p.item];
    sheet(`<div class="head"><h2>${esc(d.name)}</h2><button class="x" data-close>&times;</button></div><div class="chips"><button class="btn primary" id="mv">Move it</button><button class="btn" id="st">Put it away</button></div>`);
    $('#mv').onclick = () => { closePanel(); deco.moving = p.uid; deco.pick = p.item; toast('Tap where it should go.'); };
    $('#st').onclick = async () => { closePanel(); await act({ type: 'stow', uid: p.uid }, true); tray(); };
  }

  // ---------- panels ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function sheet(html, name){ open = name || 'misc'; const p = $('#panel'); p.innerHTML = html; $('#sheet').hidden = false; p.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closePanel)); return p; }
  function closePanel(){ $('#sheet').hidden = true; open = null; clearInterval(panelTimer); }
  $('#sheet').addEventListener('pointerup', e => { if (e.target.id === 'sheet') closePanel(); });
  function refreshPanel(){ if (!open) return; if (open.startsWith('pet:')) showPet(+open.slice(4), true); else if (PANELS[open]) PANELS[open](true); }
  function pic(genes, stage, size = 112, wilt = false){ if (window.ZooHD) return window.ZooHD.pic(genes, stage, size, { wilt, plain: true }); const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').drawImage(A.animal(genes, stage, 0, wilt), 0, 0); c.style.width = c.style.height = size + 'px'; return window.ZooPortraits ? window.ZooPortraits.dress(c, genes, stage, size, wilt) : c; }
  const MOODS = { happy: 'Happy as can be', ok: 'Doing fine', hungry: 'Hungry', dirty: 'Needs a bath', sad: 'Feeling lonely', sulky: 'Sulking (teens!)', sick: 'Poorly: needs medicine', wilting: 'Wilting! Needs care now' };
  function bar(label, v){ const c = v < 25 ? 'low' : v < 55 ? 'mid' : ''; return `<div class="bar"><span>${label}</span><div class="track"><div class="fill ${c}" style="width:${Math.round(v)}%"></div></div><span>${Math.round(v)}</span></div>`; }

  function showPet(id, again){
    const a = S.animals.find(x => x.id === id); if (!a){ closePanel(); return; }
    if (!again) VO.greet(a); // voices
    if (away) return ZooVisit.pet(a);
    open = 'pet:' + id;
    const m = Z.mood(a), likes = Z.likesOf(a), need = Z.GROW[a.stage];
    const AL = window.ZooAlbum, growHtml = AL ? '' : need ? (() => { const xpK = Math.min(1, a.xp / need.xp), ageK = Math.min(1, (S.last - a.born) / need.age); return `<h3>Growing up</h3><div class="progress"><div style="width:${Math.round(Math.min(xpK, ageK) * 100)}%"></div></div><p class="muted">${xpK < 1 ? 'More care helps them grow.' : ageK < 1 ? 'Well cared for. Growing takes a little more time.' : 'Ready to grow when happy and healthy!'}</p>`; })() : '';
    const adult = a.stage === 2;
    const line = Z.lineOf(a, showPet.n = (showPet.n || 0) + (again ? 0 : 1));
    const html = (AL ? AL.top(a, { rename: true, mood: MOODS[m], good: ['happy', 'ok'].includes(m), line, where: PP.where(a) }) : `<div class="head"><span class="muted">${esc(Z.kindName(a))}</span><button class="x" data-close>&times;</button></div>
      <div class="pet"><div class="pic" id="petPic"></div><div class="who"><div class="name"><span>${esc(a.name || 'No name yet')}</span><button id="rename" aria-label="Rename">&#9998;</button></div>
      <span class="mood ${['happy', 'ok'].includes(m) ? '' : 'bad'}">${MOODS[m]}</span>
      <p class="muted">${PP.where(a)} \u00B7 ${Z.STAGES[a.stage]} \u00B7 <b>${esc(Z.natureOf(a).name || '')}</b></p><p id="petLine">\u201C${esc(line)}\u201D</p></div></div>`) + `
      <div class="bars">${bar('Food', a.food)}${bar('Joy', a.joy)}${bar('Clean', a.clean)}${bar('Health', a.health)}</div>
      <div class="acts">
        <button class="btn ${a.food < 40 ? 'need' : ''}" id="feed"><i>&#127827;</i>Feed</button>
        <button class="btn ${a.joy < 40 ? 'need' : ''}" id="play"><i>&#127934;</i>Play</button>
        <button class="btn ${a.clean < 40 ? 'need' : ''}" id="bathe"><i>&#129532;</i>Bath</button>
        <button class="btn ${a.sick || a.health < 60 ? 'need' : ''}" id="medicine"><i>&#128138;</i>Medicine</button>
        <button class="btn" id="cuddle"><i>&#129303;</i>Cuddle</button>
        <button class="btn" id="move"><i>${a.where === 'house' ? '&#127795;' : '&#127968;'}</i>${PP.moveLabel(a)}</button>
      </div>
      <div id="foods" hidden><h3>What to feed</h3><div class="chips">${Z.FOODS.filter(f => f.id !== 'milk' || a.stage === 0).map(f => `<button class="chip ${likes.has(f.id) ? 'fav' : ''}" data-food="${f.id}">${likes.has(f.id) ? '&#9733; ' : ''}${esc(f.name)}</button>`).join('')}</div><p class="muted">&#9733; marks favourites.</p></div>
      ${AL ? AL.rest(a) : growHtml}
      ${adult ? `<h3>Grown-up things</h3><div class="chips"><button class="btn" id="pair">&#128149; Pair up</button><button class="btn" id="rehome">&#127969; Forever home</button></div>` : ''}`;
    const p = sheet(html, 'pet:' + id);
    if (AL) AL.mount(p, a, again); else $('#petPic').appendChild(pic(a.genes, a.stage, 112, m === 'wilting'));
    const say = r => { if (AL && r) AL.said(id, r.said); const pp = pets.get(id); if (pp && r){ pp.said = r.said; pp.saidT = performance.now() / 1000; } };
    $('#feed').onclick = () => { const f = $('#foods'); f.hidden = !f.hidden; };
    p.querySelectorAll('[data-food]').forEach(b => b.onclick = async () => say(await act({ type: 'feed', id, food: b.dataset.food })));
    for (const k of ['play', 'bathe', 'medicine', 'cuddle']) $('#' + k).onclick = async () => say(await act({ type: k, id }));
    $('#move').onclick = async () => { if (PP.choosePlace(a)) return; await act({ type: 'move', id, where: a.where === 'house' ? 'yard' : 'house' }, true); toast(a.where === 'house' ? 'Off to the yard!' : 'Inside it goes. Find them in the house.'); };
    $('#rename').onclick = () => rename(a);
    if (window.ZooMini) ZooMini.petButton(p, id);
    if (LVW) LVW.panel(a, p); // living: rest, wish, friends, surroundings
    if (window.ZooThingsUI) window.ZooThingsUI.pet(a, p); // things: the vet, dressing up, home cooking
    window.ZooNeeds.card(p, a); // polish: what it needs, as pictures
    if (AL){ p.querySelector('.acts').after($('#foods')); if (a.where){ const f = document.createElement('button'); f.type = 'button'; f.className = 'btn sm alb-find'; f.id = 'find'; f.innerHTML = '&#128205; Go to it'; f.onclick = () => { if (a.where !== view) go(a.where); closePanel(); const q = pets.get(a.id); if (q){ q.wait = 3; walkTo(q.x - 12, q.y); } }; p.querySelector('.alb-pet .name').appendChild(f); } } // album
    if (adult){ $('#pair').onclick = () => pairPanel(a); $('#rehome').onclick = () => rehomePanel(a); }
    if (window.ZooFirst) ZooFirst.card(p, a); // first day
    if (!a.name && !again && !(window.ZooFirst && ZooFirst.nameLater(a))) setTimeout(() => open === 'pet:' + id && rename(a), 300);
  }
  function rename(a){
    sheet(`<div class="head"><h2>A name for this ${esc(Z.kindName(a).toLowerCase())}</h2><button class="x" data-close>&times;</button></div><div class="pet"><div class="pic" id="nPic"></div></div>
      <form class="field" id="nf"><input id="nm" maxlength="16" placeholder="Name" value="${esc(a.name)}" autocomplete="off"><button class="btn primary">Save</button></form>`, 'name');
    $('#nPic').appendChild(pic(a.genes, a.stage));
    const inp = $('#nm'); setTimeout(() => inp.focus(), 50);
    $('#nf').onsubmit = async e => { e.preventDefault(); const r = await act({ type: 'name', id: a.id, name: inp.value }, true); if (r){ M.sfx('love'); showPet(a.id, true); } };
  }
  function pairPanel(a){
    const others = S.animals.filter(x => x.id !== a.id && x.stage === 2);
    const hasNest = S.decor.placed.some(p => p.item === 'nest');
    sheet(`<div class="head"><h2>Who should ${esc(a.name || 'they')} pair with?</h2><button class="x" data-close>&times;</button></div>
      <p class="muted">${hasNest ? 'Any two grown-ups can pair, even different kinds. Their egg hatches in the love nest a few hours later, and the baby takes after both.' : 'You need a love nest in the house first. The shop has one.'}</p>
      <div class="list">${others.length ? others.map(o => `<button class="row" data-p="${o.id}"><span data-pic="${o.id}"></span><span class="t"><b>${esc(o.name || Z.kindName(o))}</b><span>${esc(Z.kindName(o))}</span></span></button>`).join('') : '<p class="muted">No other grown-ups yet.</p>'}</div>`, 'pair');
    document.querySelectorAll('[data-pic]').forEach(s => { const o = S.animals.find(x => x.id === +s.dataset.pic); s.replaceWith(pic(o.genes, o.stage, 52)); });
    document.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { const r = await act({ type: 'pair', a: a.id, b: +b.dataset.p }); if (r){ M.sfx('love'); closePanel(); } });
  }
  function rehomePanel(a){
    sheet(`<div class="head"><h2>A forever home for ${esc(a.name || Z.kindName(a))}?</h2><button class="x" data-close>&times;</button></div>
      <p>A kind family is looking for a ${esc(Z.kindName(a).toLowerCase())}. ${esc(a.name || 'They')} will leave the zoo and live with them, happily ever after. It makes room for someone new.</p>
      <p class="muted">This can't be undone. You get 40 hearts and they go in your book of forever homes.</p>
      <div class="chips"><button class="btn primary" id="yes">Say goodbye</button><button class="btn" data-close>Keep them</button></div>`, 'rehome');
    $('#yes').onclick = async () => { if (await act({ type: 'rehome', id: a.id })) closePanel(); };
  }

  const PANELS = {
    kinds: () => window.ZooAlbum.kinds(),
    animals(again){
      if (window.ZooAlbum) return window.ZooAlbum.menu({ moods: MOODS }); // album
      const list = S.animals.slice().sort((x, y) => (Z.mood(x) === 'ok' || Z.mood(x) === 'happy') - (Z.mood(y) === 'ok' || Z.mood(y) === 'happy'));
      sheet(`<div class="head"><h2>Your animals <span class="muted">${S.animals.length}/${Z.MAX_ANIMALS}</span></h2><button class="x" data-close>&times;</button></div>
        <div class="list">${list.map(a => `<button class="row" data-a="${a.id}"><span data-pic="${a.id}"></span><span class="t"><b>${esc(a.name || 'No name yet')}</b><span>${esc(Z.kindName(a))} \u00B7 ${MOODS[Z.mood(a)]} \u00B7 ${PP.name(a.where)}</span></span></button>`).join('')}</div>
        ${S.eggs.length ? `<h3>In the nest</h3><p>${S.eggs.length} egg${S.eggs.length > 1 ? 's' : ''}, hatching ${S.eggs.map(e => 'in ' + Math.max(1, Math.ceil((e.hatch - S.last) / 6e4)) + ' min').join(', ')}.</p>` : ''}
        <h3>Your book</h3><div class="chips"><button class="btn" id="book">&#128214; Forever homes and the Rainbow Meadow</button></div>`, 'animals');
      document.querySelectorAll('[data-pic]').forEach(s => { const a = S.animals.find(x => x.id === +s.dataset.pic); s.replaceWith(pic(a.genes, a.stage, 52, Z.mood(a) === 'wilting')); });
      document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = S.animals.find(x => x.id === +b.dataset.a); if (a.where !== view) go(a.where); closePanel(); const p = pets.get(a.id); if (p){ p.wait = 3; walkTo(p.x - 12, p.y, () => showPet(a.id)); } });
      $('#book').onclick = () => PANELS.book();
      window.ZooNeeds.list($('#panel'), S.animals); // polish
    },
    book(){
      const row = (x, note) => `<div class="row"><span data-g='${esc(JSON.stringify([x.genes, x.stage == null ? 2 : x.stage]))}'></span><span class="t"><b>${esc(x.name)}</b><span>${esc(x.kind || '')} \u00B7 ${note}</span></span></div>`;
      sheet(`<div class="head"><h2>Your book</h2><button class="x" data-close>&times;</button></div>
        <h3>Forever homes</h3><div class="list">${S.homes.length ? S.homes.slice().reverse().map(x => row(x, 'living happily with a family')).join('') : '<p class="muted">Grown-ups you send to forever homes are remembered here.</p>'}</div>
        <h3>The Rainbow Meadow</h3><div class="list">${S.memorial.length ? S.memorial.slice().reverse().map(x => row(x, 'forever loved')).join('') : '<p class="muted">Nobody here. Keep it that way: check in every day.</p>'}</div>
        <h3>Rare coats</h3><div class="list">${S.coats && S.coats.length ? S.coats.slice().reverse().map(c => row({ genes: c.genes, stage: 0, name: Z.kindName({ genes: c.genes, stage: 0 }), kind: 'Rare coat' }, esc(Z.BY_MORPH[c.morph].note))).join('') : '<p class="muted">About one rescue in forty has a very special coat. Look for the sparkle on the rescue board.</p>'}</div>`, 'book');
      document.querySelectorAll('[data-g]').forEach(s => { const [ge, st] = JSON.parse(s.dataset.g); s.replaceWith(pic(ge, st, 52)); });
    },
    rescue(){
      sheet(`<div class="head"><h2>The rescue board</h2><button class="x" data-close>&times;</button></div><p class="muted">Every day, two little ones somewhere need a home. Tomorrow there will be two more.</p>
        <div class="grid">${board.map(b => `<div class="card"><span data-r="${b.id}"></span><b>${esc(b.name)}</b><span class="muted">${esc(b.story)}</span><span class="mood bad">${esc(b.need)}</span>${b.taken ? '<span class="mood">Home now!</span>' : `<button class="btn primary" data-take="${b.id}">Welcome home</button>`}</div>`).join('')}</div>`, 'rescue');
      document.querySelectorAll('[data-r]').forEach(s => { const b = board.find(x => x.id === +s.dataset.r); s.replaceWith(pic(Z.speciesGenes(b.sp, 'rescue:' + b.id + ':' + S.created), 0, 96)); });
      document.querySelectorAll('[data-take]').forEach(b => b.onclick = async () => { const r = await act({ type: 'adopt', rescue: +b.dataset.take }); if (r){ M.sfx('love'); PANELS.rescue(); } });
      window.ZooNeeds.board($('#panel'), board); // polish
    },
    shop(again, tab){
      tab = tab || PANELS.shop.tab || 'decor'; PANELS.shop.tab = tab;
      const owned = id => (S.decor.owned[id] || 0);
      const items = tab === 'decor' ? Z.DECOR.filter(d => d.price > 0 || !owned(d.id)) : tab === 'wall' ? Z.WALLS : Z.FLOORS;
      const has = it => tab === 'wall' ? S.decor.walls.includes(it.id) : tab === 'floor' ? S.decor.floors.includes(it.id) : false;
      sheet(`<div class="head"><h2>The shop</h2><span class="hearts"><span class="heart">&#10084;</span> ${S.hearts}</span><button class="x" data-close>&times;</button></div>
        <div class="tabs"><button data-tab="decor" class="${tab === 'decor' ? 'on' : ''}">Things</button><button data-tab="wall" class="${tab === 'wall' ? 'on' : ''}">Wallpaper</button><button data-tab="floor" class="${tab === 'floor' ? 'on' : ''}">Floors</button></div>
        <div class="grid">${items.map(it => `<div class="card"><span data-d="${it.id}"></span><b>${esc(it.name)}</b>${tab === 'decor' && owned(it.id) ? `<span class="muted">You have ${owned(it.id)}</span>` : ''}${has(it) ? '<span class="mood">Yours</span>' : `<button class="btn ${S.hearts >= it.price ? 'primary' : ''}" data-buy="${it.id}" ${S.hearts >= it.price ? '' : 'disabled'}>&#10084; ${it.price}</button>`}</div>`).join('')}</div>
        <p class="muted">Earn hearts by caring for the animals, opening the daily gift and finishing chapters. Clothes, bows and baking things are in the cupboard.</p>`, 'shop');
      document.querySelectorAll('[data-d]').forEach(s => { const id = s.dataset.d, c = document.createElement('canvas'); let src; if (tab === 'decor'){ const d = Z.BY_DECOR[id]; src = A.decor(id, d.w, d.h); } else { src = document.createElement('canvas'); src.width = src.height = 32; const x = src.getContext('2d'); for (let i = 0; i < 4; i++) x.drawImage(tab === 'wall' ? A.wallTile(id) : A.floorTile(id, i % 2, i >> 1), (i % 2) * 16, (i >> 1) * 16); } c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); s.replaceWith(c); });
      document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => PANELS.shop(false, b.dataset.tab));
      document.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => { if (await act({ type: 'buy', item: b.dataset.buy }, true)){ M.sfx('coin'); toast(tab === 'decor' ? 'Bought! Go inside and tap Decorate to put it out.' : 'Bought! Choose it while decorating.'); } });
    },
    story(){
      const st = Z.storyView(S);
      sheet(`<div class="head"><h2>${st.finished ? 'Free roam' : 'Chapter ' + st.chapter + ': ' + esc(st.name)}</h2><button class="x" data-close>&times;</button></div>
        ${st.finished ? '<p>Every chapter is done. The zoo is yours: keep rescuing, raising and decorating.</p>' : `<ol class="steps">${st.steps.map((s, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'now' : ''}">${esc(s)}</li>`).join('')}</ol><p class="muted">The story is a guide. You can do anything else at any time.</p>`}
        <h3>Chapters</h3><ol class="steps">${Z.ARCS.map((a, i) => `<li class="${st.done.includes(a.id) ? 'done' : i === st.chapter - 1 ? 'now' : ''}">${esc(a.name)}</li>`).join('')}</ol>
        <div class="chips"><button class="btn" id="replay">&#127916; Watch the opening again</button></div>`, 'story');
      $('#replay').onclick = async () => { await scene(Sc.opening(keeper, openingCast())); placeTune(); };
    },
    menu(){
      const giftDay = S.gift === Z.dayOf(serverNow());
      sheet(`<div class="head"><h2>${esc(keeper)}\u2019s Zoo</h2><button class="x" data-close>&times;</button></div>
        <div class="chips"><button class="btn ${giftDay ? '' : 'primary'}" id="gift" ${giftDay ? 'disabled' : ''}>&#127873; ${giftDay ? 'Gift opened today' : 'Open today\u2019s gift'}</button>
        <button class="btn" id="snd">${M.muted() ? '&#128263; Sound off' : '&#128264; Sound on'}</button><button class="btn" id="book2">&#128214; Your book</button></div>
        <p class="muted">${S.streak > 1 ? S.streak + ' days in a row. ' : ''}Animals get hungry, muddy and lonely while you are away. Check in every day so nobody wilts.</p>
        <p><a href="/" class="muted">Back to Squareless Chess</a></p>
        ${admin ? `<h3>Admin</h3><p class="muted">Only you see this. Give someone the zoo by their username: it stays hidden from everyone else.</p>
          <form class="field" id="grant"><input id="gu" placeholder="Username" autocomplete="off"><input id="gn" placeholder="Another name in the title (optional)" autocomplete="off"><button class="btn primary">Give access</button></form>
          <div id="who" class="list" style="margin-top:10px"></div>
          <h3>Test time</h3><div class="chips"><button class="btn sm" data-skip="1">+1 hour</button><button class="btn sm" data-skip="6">+6 hours</button><button class="btn sm" data-skip="24">+1 day</button><button class="btn sm warn" data-skip="72">+3 days</button></div><p class="muted">Moves your own zoo forward in time to test growing up, hatching and neglect.</p>` : ''}`, 'menu');
      if (window.ZooFirst) ZooFirst.menu($('#panel'), admin, TRY);
      if (window.ZooGifts) ZooGifts.menu($('#panel')); if (window.ZooPhoto) ZooPhoto.menu($('#panel'));
      $('#gift').onclick = async () => { const r = await act({ type: 'gift' }, true); if (r){ M.sfx('coin'); toast('+' + r.hearts + ' hearts' + (r.streak > 1 ? ', ' + r.streak + ' days in a row!' : '!')); PANELS.menu(); } };
      $('#snd').onclick = () => { M.setMuted(!M.muted()); if (!M.muted()) placeTune(); PANELS.menu(); };
      $('#book2').onclick = () => PANELS.book();
      if (admin){
        const who = async () => { try { const j = await api('/api/zoo/access'); $('#who').innerHTML = j.people.map(p => `<div class="row"><span class="t"><b>${esc(p.username)}</b><span>${esc(p.keeper_name ? p.keeper_name + ', ' : '')}${p.chapter ? 'has begun: ' + (p.chapter > Z.ARCS.length ? 'every chapter done' : 'chapter ' + p.chapter) + ', ' + p.animals + (p.animals === 1 ? ' animal' : ' animals') : 'not opened yet, so it starts fresh'}</span></span>${p.chapter ? `<button class="btn sm" data-fresh="${p.user_id}">Start fresh</button>` : ''}<button class="btn sm warn" data-rm="${p.user_id}">Remove</button></div>`).join('') || '<p class="muted">Nobody else has it yet.</p>'; document.querySelectorAll('[data-fresh]').forEach(b => b.onclick = async () => { if (!b.dataset.sure){ b.dataset.sure = 1; b.classList.add('warn'); b.textContent = 'Erase their zoo?'; toast('This erases their animals, hearts and photos for good. Tap again to do it.'); return; } try { await api('/api/zoo/access/fresh', { user_id: +b.dataset.fresh }); toast('Done. They start as a new player.'); who(); } catch (e) { toast(e.message); } }); document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { try { await api('/api/zoo/access/remove', { user_id: +b.dataset.rm }); who(); } catch (e) { toast(e.message); } }); } catch (e) { toast(e.message); } };
        who();
        $('#grant').onsubmit = async e => { e.preventDefault(); try { await api('/api/zoo/access', { username: $('#gu').value, name: $('#gn').value }); toast('Done. They can open the zoo now.'); $('#gu').value = $('#gn').value = ''; who(); } catch (er) { toast(er.message); } };
        document.querySelectorAll('[data-skip]').forEach(b => b.onclick = async () => { if (await act({ type: 'skip', hours: +b.dataset.skip }, true)) toast('Moved ' + b.dataset.skip + ' hours on.'); });
      }
    },
  };
  // living (zoo/living-view.js): what the animals do with themselves
  LVW = window.ZooLivingView ? window.ZooLivingView.make({ T, pets, me, PANELS, state: () => S, view: () => view, open: () => open, t: () => last / 1000, now: () => serverNow(), cam: () => lowCam || ({ x: cam.x, y: cam.y, w: world.width / cam.s, h: world.height / cam.s }),
    walkable, randomSpot, walkTo, go, act, toast, sheet, close: closePanel, showPet: id => showPet(id), pic, bar, esc, sfx: k => M.sfx(k) }) : null;
  if (window.ZooAlbum) window.ZooAlbum.attach({ state: () => S, away: () => !!away, now: () => serverNow(), sheet: (h, n) => sheet(h, n), esc, toast, PANELS, pet: id => showPet(id) }); // album
  let skew = 0; const serverNow = () => Date.now() + skew;
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { M.unlock(); M.sfx('open'); PANELS[b.dataset.open](); }));
  $('#menuBtn').addEventListener('click', () => { M.unlock(); M.sfx('open'); PANELS.menu(); });
  $('#goal').addEventListener('click', () => { M.unlock(); PANELS.story(); });

  let toastT = 0;
  function toast(text){ const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

  // the five from the film, for the opening (the zoo's own five if they are still here)
  function openingCast(){ return Z.STARTERS.map(sp => S.animals.find(a => a.sp === sp && a.stage === 0) || { sp, genes: Z.speciesGenes(sp, 'film:' + sp) }); }

  PP.attach({ state: () => S, ready: () => ready && !Sc.active(), view: () => view, now: () => serverNow(), size: () => lowCam ? [lowCam.w * cam.s, lowCam.h * cam.s] : [g.canvas.width, g.canvas.height], act, toast, sheet, closePanel, placeTune, walkTo, go, me, pets, get cam(){ return cam; }, PANELS });

  if (window.ZooWorldLife) ZooWorldLife.attach({ state: () => S, live: () => !!S && !away, now: () => serverNow(), me, pets, view: () => ({ x: cam.x, y: cam.y, w: world.width / cam.s, h: world.height / cam.s }), walkTo, act, toast, sheet, PANELS }); // world

  // ---------- start ----------
  async function boot(){
    resize(); addEventListener('resize', resize);
    let j;
    try { j = await api('/api/zoo/state'); } catch (e) { $('#loading').innerHTML = '<p>' + esc(e.message) + '</p>'; return; }
    skew = j.now - Date.now();
    take(j);
    $('#loading').hidden = true;
    // polish: the title screen (zoo/title.js). Its button is the tap that phones need before they allow sound
    const came = Date.now(), first = !S.story.seen.opening;
    await window.ZooTitle.show({ name: keeper, state: S, season: PP.sky().season, first, settings: () => { M.sfx('open'); PANELS.settings(); } });
    M.unlock(); closePanel();
    if (Date.now() - came > 60000) try { take(await api('/api/zoo/state')); } catch (e) {}
    ready = true; last = performance.now(); cancelAnimationFrame(next); next = requestAnimationFrame(frame);
    if (first){
      await scene(Sc.opening(keeper, openingCast()));
      const r = await api('/api/zoo/act', { type: 'seen', scene: 'opening' }).catch(() => null); if (r) take(r);
      placeTune(); // the film's tune ends with the film
      if (!window.ZooFirst) toast('Tap an animal to look after it. Your first job is at the top.');
    } else {
      placeTune(); document.addEventListener('pointerup', () => { M.unlock(); placeTune(); }, { once: true });
      if (S.gift !== Z.dayOf(serverNow()) && !(window.ZooFirst && ZooFirst.on())) setTimeout(() => toast('Today\u2019s gift is waiting in the menu \u2630'), 1200);
    }
    await events();
    // a fresh look every minute: needs go down while the page is open too
    setInterval(async () => { if (busy || away || Sc.active() || document.hidden) return; try { take(await api('/api/zoo/state')); await events(); } catch (e) {} }, 60000);
  }
  // for tests and the console
  window.ZooGame = { state: () => S, view: () => view, cam: () => cam, open: name => PANELS[name](), pet: id => showPet(id), go, deco: () => (go('house'), startDeco()), close: closePanel, me };
  window.ZooSettings.attach({ sheet: (h, n) => sheet(h, n), PANELS, placeTune: () => { if (!Sc.active() && ready) placeTune(); }, isOpen: () => open }); // polish
  // the minigames (zoo/mini.js): the Games button, and Games on an animal's card
  if (window.ZooMini) ZooMini.init({ state: () => S, act, busy: () => busy, now: () => serverNow(), close: closePanel, toast, resume: () => placeTune() });
  if (window.ZooStory) window.ZooStory.attach({ state: () => S, keeper: () => keeper, view: () => view, act, toast, sheet: (h, n) => sheet(h, n), closePanel, scene, placeTune, pic, walkTo, go, deco: () => { go('house'); startDeco(); }, pet: id => showPet(id), PANELS });
  // gifts, visits and photos (zoo/gifts.js, visit.js, photo.js)
  const tools = { state: () => S, away: () => !!away, view: () => view, me, pets, api, take, events, sheet, close: closePanel, toast, esc, pic, still, lookAt, go, now: () => serverNow(),
    walk: (x, y, f) => walkTo(x, y, f), quiet: () => !busy && !Sc.active() && !(window.ZooMini && ZooMini.active()), moods: MOODS, map: () => PANELS.map(), leave: () => PP.placeBtn() || go(view === 'house' ? 'yard' : 'house') };
  for (const x of [window.ZooGifts, window.ZooVisit, window.ZooPhoto]) if (x) x.init(tools);
  // first day: being shown round, and how to play (zoo/first.js, first-how.js)
  if (window.ZooHow) ZooHow.init({ state: () => S, act, busy: () => busy });
  if (window.ZooFirst) ZooFirst.attach({ state: () => S, act, busy: () => busy, ready: () => ready, away: () => !!away, view: () => view, deco: () => deco, open: () => open, sheet: (h, n) => sheet(h, n), close: closePanel, toast, esc, pic, bar, me, pets, walkTo, go, pet: id => showPet(id), PANELS, api, cam: () => cam, dpr, board: () => board, now: () => serverNow() });
  if (window.ZooThingsUI) window.ZooThingsUI.attach({ state: () => S, act, toast, sheet: (h, n) => sheet(h, n), esc, pet: id => showPet(id), close: closePanel, PANELS, view: () => view });
  boot();
})();
