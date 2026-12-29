// The house on the page: drawing its rooms, the camera indoors, and "Decorate": things, paint, and the ways to the plan (build-plan.js)
// and the outside (build-out.js). The rules are zoo/build-rules.js, the drawings zoo/build-art.js; the server decides every change.
//   ZooBuild.attach(tools) from game.js; the rest is called by game.js where the house matters. window.ZooBuild.
(function (root){
  'use strict';
  const B = {}, R = root.ZooRooms, Z = root.ZooSim, X = root.ZooBuildArt, A = root.ZooArt, M = root.ZooMusic, LY = root.ZooLayers, P = X.P, T = A.T, tone = X.tone;
  const $ = s => document.querySelector(s), calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), big = () => root.ZooSettings ? root.ZooSettings.big() : 1;
  let C = null, ed = null, zoom = 'near', eye = null, asked = 0;
  const S = () => C.state(), home = () => R.homeOf(S()), wait = ms => new Promise(r => setTimeout(r, ms));
  const nameOf = r => r.name || (r.id === 1 ? 'The first room' : 'Room ' + (home().rooms.findIndex(q => q.id === r.id) + 1));
  B.nameOf = nameOf; B.get = () => C;

  // ---------- what the house is just now ----------
  // worked out once for each answer of the server
  const live = () => C.shot() ? null : ed; // a photo has no tools in it
  const known = new WeakMap(), of = s => { let k = known.get(s); if (!k || k.placed !== s.decor.placed || k.rooms !== R.homeOf(s).rooms){ k = { placed: s.decor.placed, rooms: R.homeOf(s).rooms, things: R.things(s), ground: R.ground(s), dims: R.dims(s), exit: R.exit(s), ways: R.passages(R.homeOf(s)) }; known.set(s, k); } return k; };
  B.of = of; B.things = (s = S()) => of(s).things; B.walk = (x, y) => of(S()).ground.walk(x, y); B.dims = (s = S()) => of(s).dims; B.exit = () => of(S()).exit;
  // any free tile of the house: {x, y}, or null
  B.anywhere = function (){ const k = of(S()), g = k.ground; for (let i = 0; i < 80; i++){ const r = k.rooms[Math.floor(Math.random() * k.rooms.length)], x = r.x + Math.floor(Math.random() * r.w), y = r.y + 2 + Math.floor(Math.random() * (r.h - 2)); if (g.walk(x, y)) return { x, y }; } return null; };
  const nearest = (x, y) => { const g = of(S()).ground; let best = null, bd = 1e9; for (let j = 0; j < g.H; j++) for (let i = 0; i < g.W; i++) if (g.walk(i, j)){ const d = (i - x) * (i - x) + (j - y) * (j - y); if (d < bd){ bd = d; best = [i, j]; } } return best; };
  // a tap somewhere there is no way to (a room walled off by a wardrobe): the keeper is simply there
  B.hop = function (wx, wy){ const x = Math.floor(wx / T), y = Math.floor(wy / T); if (B.walk(x, y) && Math.hypot(wx - C.me.x, wy - C.me.y) > 1.5 * T){ C.me.x = (x + 0.5) * T; C.me.y = (y + 0.7) * T; } };
  // the first room small, for the map: one dot to a unit and up
  B.mini = function (g, w, h){ const s = S(), r = home().rooms[0], k = Math.max(1, Math.ceil(Math.max(w / (r.w * T), h / (r.h * T)) - 0.05)), was = ed; ed = null; g.save(); g.scale(k, k); g.translate(-r.x * T, -r.y * T); B.ground(g, { x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T }); const l = []; B.stand(g, 0, l, { x: r.x * T, y: r.y * T, s: 3 }, r.w * T * 3, r.h * T * 3); l.sort((a, b) => a.y - b.y).forEach(q => q.f()); g.restore(); ed = was; };
  // the server's answer may have moved rooms about on the plan: whoever is in one goes along with it
  B.sync = function (was, now){
    if (!was || was.decor.placed !== now.decor.placed && C.view() !== 'house') for (const p of B.things(now)) X.soon(() => piece(p)); // ready before the door opens
    for (const [id, p] of Object.entries((now.home && now.home.hung) || {})) X.photos.set(id, { photo: p, at: 0 });
    if (!was || !was.home || C.view() !== 'house' || was === now) return;
    const a = R.homeOf(was).rooms, b = R.homeOf(now).rooms, go = o => { const r = a.find(q => o.x >= (q.x - 0.5) * T && o.x < (q.x + q.w + 0.5) * T && o.y >= q.y * T && o.y < (q.y + q.h + 0.3) * T), n = r && b.find(q => q.id === r.id), dx = n ? (n.x - r.x) * T : 0, dy = n ? (n.y - r.y) * T : 0; o.x += dx; o.y += dy; return [dx, dy, !!n]; };
    const free = o => { const x = Math.floor(o.x / T), y = Math.floor(o.y / T); if (B.walk(x, y)) return; const n = nearest(x, y); if (n){ o.x = (n[0] + 0.5) * T; o.y = (n[1] + 0.75) * T; } };
    const [dx, dy] = go(C.me); if (dx || dy){ C.me.path = []; if (eye){ eye.x += dx; eye.y += dy; } if (ed && ed.look){ ed.look[0] += dx; ed.look[1] += dy; } } if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) free(C.me);
    if (dx || dy || a.length !== b.length) for (const p of C.pets.values()) if (p.where === 'house'){ go(p); p.tx = p.x; p.ty = p.y; p.path = null; p.act = null; free(p); }
    photos();
  };
  // the keeper's own photos that hang here are fetched when one does
  async function photos(force){
    if (C.away() || !force && !S().decor.placed.some(p => p.pic && p.pic.k === 'photo' && !X.photos.has(p.pic.id)) || !force && performance.now() - asked < 20000) return; asked = performance.now();
    try { const j = await C.api('/api/zoo/photos'); for (const p of j.photos) X.photos.set(p.id, p); LY.forget(); return j.photos; } catch (e) { return []; }
  }

  // ---------- the camera ----------
  // Near enough to see everybody's face; the keeper is followed from room to room. Decorating, a finger moves it.
  B.zoom = () => zoom;
  const room = () => (ed && ed.room && R.roomOf(home(), ed.room)) || R.roomAt(S(), Math.floor(C.me.x / T), Math.floor(C.me.y / T)) || home().rooms[0];
  B.room = room;
  B.camera = function (cam, cw, ch, dt){
    const dpr = C.dpr(), D = B.dims(), top = 72 * dpr, tray = $('#tray'), low = (ed && !tray.hidden ? tray.offsetHeight * big() + 18 : 96) * dpr, H = Math.max(120, ch - top - low);
    const tall = ch > cw * 1.15, r = room(), near = Math.min(cw / ((tall ? 9 : 14) * T), H / ((tall ? 8 : ch < 520 * dpr && !ed ? 6.4 : 9.6) * T)), whole = Math.min(cw / (r.w * T + 3), H / (r.h * T + 10));
    const even = v => Math.max(2, Math.round(v / 2) * 2), s = zoom === 'near' ? even(Math.max(near, Math.min(whole, near * 1.25))) : Math.max(2, Math.floor(whole / 2 + 0.02) * 2); // two dots of the picture to a unit: whole dots of the screen for each
    const vw = cw / s, vh = H / s, want = ed ? ed.look || (ed.look = [(r.x + r.w / 2) * T, (r.y + r.h / 2) * T]) : [C.me.x, C.me.y - 10], all = [-0.5 * T, -0.8 * T, (D.w + 0.5) * T, (D.h + 1.1) * T];
    // the room we are in, when it fits; otherwise as far as its walls (a little further while decorating)
    const box = zoom === 'near' && !ed ? all : ed ? [r.x * T - 2.5 * T, r.y * T - 2.5 * T, (r.x + r.w) * T + 2.5 * T, (r.y + r.h) * T + 2.5 * T] : [(r.x - 0.5) * T, (r.y - 0.6) * T, (r.x + r.w + 0.5) * T, (r.y + r.h + 0.8) * T];
    const put = (v, lo, hi, size) => hi - lo <= size ? (lo + hi) / 2 : Math.max(lo + size / 2, Math.min(hi - size / 2, v)), x = put(want[0], box[0], box[2], vw), y = put(want[1], box[1], box[3], vh);
    if (ed && ed.look && !ed.pan){ ed.look[0] = x; ed.look[1] = y; }
    const k = !eye || eye.s !== s || Math.hypot(eye.x - x, eye.y - y) > 14 * T || calm() || ed && ed.pan ? 1 : Math.min(1, dt * 7); eye = eye && eye.s === s ? { x: eye.x + (x - eye.x) * k, y: eye.y + (y - eye.y) * k, s } : { x, y, s }; if (Math.abs(eye.x - x) + Math.abs(eye.y - y) < 0.15){ eye.x = x; eye.y = y; }
    cam.s = s; cam.x = Math.round((eye.x - vw / 2) * s) / s; cam.y = Math.round((eye.y - vh / 2 - top / s) * s) / s;
  };
  B.enter = () => { eye = null; if (ed) ed.look = null; photos(); const E = B.exit(), x = [E.x + 1, E.x].find(q => B.walk(q, E.y - 1)); if (x == null){ const n = nearest(E.x, E.y - 1); if (n){ C.me.x = (n[0] + 0.5) * T; C.me.y = (n[1] + 0.75) * T; } } else if (!B.walk(E.x, E.y - 1) || !B.walk(E.x + 1, E.y - 1)) C.me.x = (x + 0.5) * T; }; // something may stand before the door

  // ---------- drawing ----------
  const CAP = [34, 46, 88], LAWN = { spring: [102, 42, 66], summer: [106, 38, 60], autumn: [62, 36, 60], winter: [206, 36, 94] };
  const tileOver = (g, img, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let j = 0; j < h; j += 32) for (let i = 0; i < w; i += 32) g.drawImage(img, x + i, y + j, 32, 32); g.restore(); };
  const flat = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, shade = (g, x, y, w, steps, up) => { for (const [h, a] of steps) flat(g, 'rgba(70,40,66,' + a + ')', x, up ? y - h : y, w, h); };
  B.key = () => { const h = home(), s = S(); return [JSON.stringify([h.rooms, h.doors, h.front]), s.decor.wall, s.decor.floor, ed ? ed.moving : '', X.photos.size, C.shot(), season(), s.decor.placed.map(p => lies(p) ? [p.uid, p.x, p.y, p.r, p.f, p.c, p.off, p.pic && (p.pic.id || p.pic.k + p.pic.stage)].join() : '').join('')].join('|'); };
  const lies = p => { const d = Z.BY_DECOR[p.item]; return !!d && !!(d.wall || d.flat); };
  const season = () => { const p = root.ZooPlacesPage; return p ? p.sky().season : 'summer'; };
  function piece(p){ const key = (p.off ? 'o' : '') + (p.pic && p.pic.k === 'photo' ? X.photos.size : ''); if (p.kept && p.keptAt === key && p.fresh === X.age) return p.kept; p.kept = X.thing(p.item, { f: p.f, c: p.c, pic: p.pic, off: p.off }); p.keptAt = key; p.fresh = X.age; return p.kept; }
  // speed: the same for the house: its papers, floors and things (ZooLayers.idle)
  B.jobs = () => { const s = S(); return R.homeOf(s).rooms.flatMap(r => [() => X.paper(R.paint(s, r, 'wall')), () => X.floor(R.paint(s, r, 'floor'))]).concat(of(s).things.map(p => () => piece(p))); };
  const lay = (g, t, x, y) => { g.imageSmoothingEnabled = false; g.drawImage(t.cv, x - t.ox, y - t.oy, t.w, t.h); };
  // the rooms with what lies or hangs flat in them: the still part of the picture. v: the part to paint {x, y, w, h}; bare: no lawn
  B.ground = function (g, v, s = S(), bare){
    g.imageSmoothingEnabled = false; if (!bare){ const l = lawn(season()); for (let y = Math.floor(v.y / 32) * 32; y < v.y + v.h; y += 32) for (let x = Math.floor(v.x / 32) * 32; x < v.x + v.w; x += 32) g.drawImage(l, x, y, 32, 32); }
    const c = rooms(s), D = of(s).dims; g.drawImage(c, -T, -T, (D.w + 2) * T, (D.h + 3) * T);
  };
  const lawn = B.lawn = q => X.own('lawn' + q, 32, 32, g => { const t = tone(LAWN[q]); flat(g, t.a, 0, 0, 32, 32); [[4, 6], [19, 3], [11, 15], [27, 13], [5, 25], [21, 23], [30, 29], [14, 29]].forEach(([x, y], i) => { const c = i % 3 ? t.lo : t.hi; flat(g, c, x, y, 0.5, 1.5); flat(g, c, x + 1, y - 0.5, 0.5, 2); flat(g, c, x + 2, y + 0.5, 0.5, 1); }); if (q === 'spring' || q === 'summer') [[9, 9, '#fff'], [25, 20, tone('pink').hi], [16, 26, '#fff']].forEach(([x, y, c]) => { flat(g, c, x - 0.5, y, 1.5, 0.5); flat(g, c, x, y - 0.5, 0.5, 1.5); flat(g, '#ffd45e', x, y, 0.5, 0.5); }); if (q === 'autumn') [[8, 11], [24, 6], [18, 27]].forEach(([x, y], i) => { flat(g, tone(i % 2 ? 'coral' : 'honey').a, x, y, 1.5, 1); flat(g, tone(i % 2 ? 'coral' : 'honey').a, x + 0.5, y - 0.5, 1, 2); }); }, { tile: 1 });
  // on the animals' grid, kept for as long as nothing in it changes
  const plans = new Map();
  function rooms(s){ const key = B.key() + X.age; let c = plans.get(key); if (c) return c; if (plans.size > 2) plans.clear(); const D = of(s).dims; c = document.createElement('canvas'); c.width = (D.w + 2) * T * X.G; c.height = (D.h + 3) * T * X.G; const g = c.getContext('2d'); g.scale(X.G, X.G); g.translate(T, T); g.imageSmoothingEnabled = false; paintRooms(g, s); plans.set(B.key() + X.age, c); return c; }
  function paintRooms(g, s){
    const o = of(s), h = R.homeOf(s), list = h.rooms.slice().sort((a, b) => a.y - b.y || a.x - b.x), cap = tone(CAP);
    // the walls from above: an edge round every room, joined where rooms touch
    const E = 5, plates = list.map(r => [r.x * T - E, r.y * T - E, r.w * T + E * 2, r.h * T + E * 2]);
    for (const a of list) for (const b of list) if (a.x + a.w + 1 === b.x && a.y < b.y + b.h && b.y < a.y + a.h){ const y0 = Math.max(a.y, b.y) * T - E, y1 = Math.min(a.y + a.h, b.y + b.h) * T + E; plates.push([(a.x + a.w) * T - 1, y0, T + 2, y1 - y0]); }
    g.fillStyle = 'rgba(60,35,55,0.16)'; g.beginPath(); for (const [x, y, w, q] of plates) g.rect(x - 1, y + 4, w + 2, q); g.fill(); for (const [x, y, w, q] of plates){ flat(g, cap.line, x, y - 0.5, w, q + 1); flat(g, cap.line, x - 0.5, y, w + 1, q); } for (const p of plates) flat(g, cap.a, ...p); for (const [x, y, w] of plates) flat(g, cap.hi, x, y, w, 1); for (const [x, y, w, q] of plates) flat(g, cap.lo, x, y + q - 1, w, 1);
    for (const r of list){
      const x = r.x * T, y = r.y * T, w = r.w * T, q = r.h * T, wl = 2 * T; flat(g, cap.line, x - 0.5, y - 0.5, w + 1, q + 1); tileOver(g, X.paper(R.paint(s, r, 'wall')), x, y, w, wl); tileOver(g, X.floor(R.paint(s, r, 'floor')), x, y + wl, w, q - wl);
      shade(g, x, y, w, [[2, 0.1], [5, 0.08]]); X.block(g, x - 0.5, y + wl - 3.5, w + 1, 4, CAP, { square: 1 }); shade(g, x, y + wl + 0.5, w, [[2, 0.12], [5, 0.08]]); // the skirting board and the shade under it
      for (const k of [1.5, 3]){ flat(g, 'rgba(70,40,66,0.06)', x, y, k, q); flat(g, 'rgba(70,40,66,0.06)', x + w - k, y, k, q); }
    }
    for (const a of list){ // the top of a wall between a room and those below it, in one piece
      const spans = []; for (const b of list) if (a.y + a.h === b.y && b.x < a.x + a.w && a.x < b.x + b.w){ const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), last = spans[spans.length - 1]; if (last && x0 - last[1] <= 1) last[1] = x1; else spans.push([x0, x1]); }
      for (const [x0, x1] of spans){ const x = x0 * T, w = (x1 - x0) * T, y = (a.y + a.h) * T; flat(g, 'rgba(70,40,66,0.1)', x, y - 6, w, 1); flat(g, cap.line, x, y - 5, w, 5); flat(g, cap.a, x, y - 4.5, w, 4); flat(g, cap.hi, x, y - 4.5, w, 1); }
    }
    for (const p of o.ways) way(g, s, h, p);
    const e = o.exit, ex = e.x * T, ey = e.y * T, wood = tone('walnut'); // the way out: the gap, its step and the mat
    flat(g, wood.a, ex, ey - 0.5, 2 * T, E + 1); flat(g, wood.hi, ex, ey - 0.5, 2 * T, 0.5); flat(g, wood.lo, ex, ey + E, 2 * T, 0.5); for (const q of [ex - 1.5, ex + 2 * T - 1.5]) X.block(g, q, ey - 3, 3, E + 4, 'walnut');
    g.drawImage(X.own('mat', 32, 10, m => { P.plate(m, 1, 0.5, 30, 8.5, 1.5, 'coral', { flat: 1 }); for (const q of [8.5, 16, 23.5]) P.paw(m, q, 4.6, 2, tone('coral').hi); }), ex, ey + E + 1, 32, 10);
    for (const lying of [1, 0]) for (const p of o.things) if (lying ? p.d.flat : p.d.wall){ if (live() && ed.moving === p.uid) continue; lay(g, piece(p), p.x * T, p.y * T); }
  }
  function way(g, s, h, p){
    const a = R.roomOf(h, p.a), fl = X.floor(R.paint(s, a, 'floor')), xs = p.tiles.map(q => q[0]), ys = p.tiles.map(q => q[1]), x = Math.min(...xs) * T, y = Math.min(...ys) * T, w = (Math.max(...xs) + 1) * T - x, hh = (Math.max(...ys) + 1) * T - y, wide = p.k === 'open', c = wide ? CAP : 'oak', cap = tone(CAP);
    if (p.side === 'v'){
      tileOver(g, fl, x, y - 5.5, w, hh + 6); shade(g, x, y + hh + 0.5, w, [[6, 0.06], [14, 0.05]], 1); for (const q of [x - 1.5, x + w - 1.5]) X.block(g, q, y - 6, 3, hh + 6, c); if (wide) return;
      if (p.k === 'arch'){ for (let i = 0; i < 9; i++) for (const [q, d] of [[x + 1.5, 1], [x + w - 1.5, -1]]){ const n = Math.round((9 - Math.sqrt(81 - (9 - i) * (9 - i))) * 2) / 2; if (n > 0){ flat(g, cap.a, d > 0 ? q : q - n, y - 5.5 + i, n, 1); flat(g, cap.line, d > 0 ? q + n : q - n - 0.5, y - 5.5 + i, 0.5, 1); } } flat(g, cap.line, x, y - 6, w, 0.5); } else X.block(g, x - 2.5, y - 7.5, w + 5, 3.5, c);
    } else {
      tileOver(g, fl, x - 5.5, y, w + 11, hh); flat(g, 'rgba(70,40,66,0.08)', x, y, w, hh); shade(g, x - 5, y, w + 10, [[2, 0.12], [5, 0.08]]); X.block(g, x - 2, y - 4.5, w + 4, 5, c); X.block(g, x - 2, y + hh - 1, w + 4, 3, c); if (p.k === 'arch') for (const q of [x + 3, x + 7.5, x + 12]) flat(g, tone('oak').hi, q, y - 3, 1, 1);
    }
  }
  const eggs = (g, p, t) => S().eggs.forEach((e, i) => { const at = X.spot('nest', p.f || 0, 8 + i * 8, 9.6, 6); g.drawImage(A.egg(e.genes), p.x * T + at[0] - 6, p.y * T + at[1] - 10 + (calm() ? 0 : Math.sin(t * 4 + i) * 0.5), 12, 12); });
  // what stands in the rooms, handed over to be lined up with the animals by its lower edge
  B.stand = function (g, t, list, cam, W, H, nudge){
    const x0 = cam.x - 6, y0 = cam.y - 6, x1 = cam.x + W / cam.s + 6, y1 = cam.y + H / cam.s + 34;
    for (const p of of(S()).things){
      if (p.d.wall || p.d.flat || (p.x + p.w) * T < x0 || p.x * T > x1 || (p.y + p.h) * T < y0 || p.y * T > y1) continue;
      list.push({ y: p.lift ? p.base * T - 0.5 + p.y * 0.01 : (p.y + p.h) * T - 1, f: () => { const own = live() && ed.moving === p.uid, n = nudge && p.d.toy ? nudge(p.uid, t) : [0, 0]; if (own) g.globalAlpha = 0.25; lay(g, piece(p), p.x * T + n[0], p.y * T - p.lift + n[1]); if (p.d.nest) eggs(g, p, t); g.globalAlpha = 1; } });
    }
  };
  // over everything while decorating: the grid of the room, what is held, and what is chosen
  B.over = function (g, t){
    if (!ed) return; const r = room(), held = holding(), pulse = calm() ? 0.5 : 0.5 + Math.sin(t * 4) * 0.5;
    if (held && ed.at){
      const d = held.d, [w, h] = R.sizeOf(d, held.f), rr = R.roomOf(home(), ed.at.r), ok = !ed.at.why;
      g.fillStyle = 'rgba(255,255,255,0.5)'; for (let y = d.wall ? 0 : 2; y < (d.wall ? 2 : rr.h); y++) for (let x = 0; x < rr.w; x++) P.dot(g, (rr.x + x + 0.5) * T, (rr.y + y + 0.5) * T, 0.8, 'rgba(255,255,255,0.75)');
      const x = (rr.x + ed.at.x) * T, y = (rr.y + ed.at.y) * T; P.rr(g, x + 0.6, y + 0.6, w * T - 1.2, h * T - 1.2, 3); g.fillStyle = ok ? 'rgba(108,199,168,0.45)' : 'rgba(232,93,117,0.45)'; g.fill(); g.strokeStyle = ok ? '#3f9c7e' : '#c93a57'; g.lineWidth = 1; g.stroke();
      g.globalAlpha = 0.85; lay(g, X.thing(d.id, { f: held.f, c: held.c, pic: held.pic }), x, y - (ed.drag && ed.drag.on ? 3 : 0)); g.globalAlpha = 1;
    }
    const p = !held && ed.sel && B.things().find(q => q.uid === ed.sel); if (p){ const y = p.y * T - p.lift; g.setLineDash([3, 2]); g.lineDashOffset = calm() ? 0 : -t * 5; P.rr(g, p.x * T - 1, y - 1, p.w * T + 2, p.h * T + 2, 4); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = '#ff7aa2'; g.lineWidth = 1.1; g.stroke(); g.setLineDash([]); }
    if (ed.mode === 'paint' && home().rooms.length > 1){ P.rr(g, r.x * T - 2, r.y * T - 2, r.w * T + 4, r.h * T + 4, 5); g.strokeStyle = 'rgba(255,122,162,' + (0.45 + pulse * 0.4) + ')'; g.lineWidth = 2; g.stroke(); }
  };

  // ---------- decorating ----------
  // ed: {mode: 'things' | 'paint', set, pick: item id, moving: uid, f, c, sel: uid, room, look: [x, y] of the camera, at: where the held thing would go, drag, tint: the colours are open, buy}
  B.editor = () => ed; B.busy = async a => { for (let i = 0; i < 60 && C.busy(); i++) await wait(50); return C.act(a, true); };
  const act = B.busy, holding = () => { if (!ed) return null; if (ed.moving){ const p = S().decor.placed.find(q => q.uid === ed.moving); return p ? { d: Z.BY_DECOR[p.item], f: ed.f == null ? p.f || 0 : ed.f, c: p.c, pic: p.pic, uid: p.uid } : null; } return ed.pick ? { d: Z.BY_DECOR[ed.pick], f: ed.f || 0, c: ed.c } : null; };
  B.start = function (mode){ if (C.away()) return null;
    ed = { mode: mode || 'things', set: ed ? ed.set : 'basics', pick: null, moving: null, sel: null, room: room().id, look: null, f: 0 }; const spare = S().decor.placed.length ? null : Object.keys(S().decor.owned).some(id => R.spare(S(), id) > 0 && !Z.BY_DECOR[id].free); if (spare || lesson()) ed.set = 'mine';
    document.body.classList.add('building'); tray(); if (!home().seen && !lesson()) setTimeout(() => { if (ed && !C.open()) B.guide(); }, 250); return ed;
  };
  B.end = function (){ if (!ed) return; ed = null; document.body.classList.remove('building'); $('#tray').hidden = true; $('#tray').innerHTML = ''; $('#tray').className = ''; eye = eye && Object.assign({}, eye); };
  const lesson = () => !!(root.ZooFirst && root.ZooFirst.on() && !S().story.arc);
  // the nearest clear spot to where a finger is: {r, x, y, why?}
  function spotFor(held, wx, wy, exact){
    const tx = wx / T, ty = wy / T, h = home(), [w, hh] = R.sizeOf(held.d, held.f); let r = R.roomAt(S(), Math.floor(tx), Math.floor(ty)); if (!r){ let bd = 1e9; for (const q of h.rooms){ const d = Math.max(q.x - tx, 0, tx - q.x - q.w) + Math.max(q.y - ty, 0, ty - q.y - q.h); if (d < bd){ bd = d; r = q; } } }
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), x = cl(Math.round(tx - r.x - w / 2), 0, r.w - w), y = held.d.wall ? cl(Math.round(ty - r.y - hh / 2), 0, 2 - hh) : cl(Math.round(ty - r.y - hh / 2), 2, r.h - hh), uid = held.uid || -1, why = R.whyNot(S(), held.d, x, y, uid, r.id, held.f);
    if (!why || exact) return { r: r.id, x, y, why };
    let best = null; for (let j = held.d.wall ? 0 : 2; j <= (held.d.wall ? 2 : r.h) - hh; j++) for (let i = 0; i <= r.w - w; i++){ const d = (i - x) * (i - x) + (j - y) * (j - y); if (d <= 9 && (!best || d < best.d) && !R.whyNot(S(), held.d, i, j, uid, r.id, held.f)) best = { d, r: r.id, x: i, y: j }; }
    return best || { r: r.id, x, y, why };
  }
  const under = (wx, wy) => { const l = B.things(), hit = (p, up) => wx >= p.x * T && wx < (p.x + p.w) * T && wy >= p.y * T - p.lift - up && wy < (p.y + p.h) * T - p.lift; const small = l.filter(p => p.d.small && hit(p, 5)), stand = l.filter(p => !p.d.small && !p.d.flat && !p.d.wall && hit(p, 6)).sort((a, b) => b.y + b.h - a.y - a.h); return small[0] || stand.find(p => hit(p, 0)) || stand[0] || l.find(p => p.d.wall && hit(p, 0)) || l.find(p => p.d.flat && hit(p, 0)) || null; };
  // a finger or the mouse on the picture. True: it is ours
  B.down = function (wx, wy, e){
    if (C.view() !== 'house') return false;
    const held = holding(), p = ed && ed.mode === 'things' && !held ? under(wx, wy) : null; drag = { x: e.clientX, y: e.clientY, wx, wy, cx: 0, cy: 0, uid: p ? p.uid : 0, off: p ? [wx - (p.x + p.w / 2) * T, wy - (p.y + p.h / 2) * T] : [0, 0], on: false, id: e.pointerId, held: !!held, look: ed && ed.look ? ed.look.slice() : null }; return true;
  };
  let drag = null;
  B.move = function (wx, wy, e, cam){
    if (C.view() !== 'house') return; const held = holding();
    if (!drag || drag.id !== e.pointerId){ if (held && e.pointerType === 'mouse') ed.at = spotFor(held, wx, wy, true); return; }
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return; if (!ed) return; // walking about, the camera goes with the keeper
    if (!drag.on){ drag.on = true; if (drag.uid && (ed.sel === drag.uid || !scrolls())){ ed.moving = drag.uid; ed.pick = null; ed.f = null; ed.sel = null; drag.held = true; M.sfx('tap'); } }
    ed.drag = drag; if (drag.held){ const h = holding(); if (h) ed.at = spotFor(h, wx - drag.off[0], wy - drag.off[1], true); return; }
    const k = C.dpr() / cam.s; ed.pan = true; ed.look = [drag.look[0] - (e.clientX - drag.x) * k, drag.look[1] - (e.clientY - drag.y) * k];
  };
  const scrolls = () => false; // a thing under the finger always comes along
  B.up = function (wx, wy, e, cam){ // true: it was a drag, not a tap
    const d = drag; drag = null; if (!d || !ed || !d.on){ if (ed) ed.drag = null; return false; }
    ed.drag = null; if (ed.pan){ ed.pan = false; const near = R.roomAt(S(), Math.floor(ed.look[0] / T), Math.floor(ed.look[1] / T)); if (near && near.id !== ed.room){ ed.room = near.id; if (ed.mode === 'paint') tray(); } return true; }
    if (d.held && holding()) drop(spotFor(holding(), wx - d.off[0], wy - d.off[1])); return true;
  };
  B.drop = () => { drag = null; if (ed){ ed.drag = null; ed.pan = false; } };
  async function drop(at){
    const h = holding(); if (!h) return; if (at.why){ C.toast(at.why); M.sfx('nope'); ed.at = h.uid ? null : at; if (h.uid){ ed.moving = null; ed.sel = h.uid; tray(); } return; }
    ed.at = at; const a = h.uid ? { type: 'shift', uid: h.uid, x: at.x, y: at.y, r: at.r } : { type: 'place', item: h.d.id, x: at.x, y: at.y, r: at.r }; if (h.f) a.f = h.f; else if (h.uid && ed.f === 0) a.f = 0; if (!h.uid && h.c) a.c = h.c;
    const r = await act(a); if (!ed) return; if (r){ M.sfx('place'); ed.sel = h.uid || r.uid; } ed.pick = ed.moving = ed.at = null; ed.f = 0; ed.c = undefined; ed.room = at.r; tray();
  }
  B.tap = function (wx, wy){
    if (!ed) return; const h = holding(); if (h) return drop(spotFor(h, wx, wy));
    const r = R.roomAt(S(), Math.floor(wx / T), Math.floor(wy / T)); if (r && r.id !== ed.room){ ed.room = r.id; }
    if (ed.mode === 'paint'){ if (r){ M.sfx('tap'); ed.part = wy < (r.y + 2) * T ? 'wall' : 'floor'; } return tray(); }
    const p = under(wx, wy); ed.sel = p ? p.uid : null; ed.tint = false; if (p) M.sfx('tap'); tray();
  };

  // ---------- the tray ----------
  const el = (tag, cls, html) => { const x = document.createElement(tag); if (tag === 'button') x.type = 'button'; if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; };
  const btn = (cls, html, f, label) => { const b = el('button', cls, html); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', () => { M.unlock(); f(b); }); return b; };
  const row = (cls, ...kids) => { const r = el('div', cls); r.append(...kids.filter(Boolean)); return r; };
  let scrolled = {};
  function tray(){
    if (!ed) return; const t = $('#tray'); for (const r of t.querySelectorAll('[data-scroll]')) scrolled[r.dataset.scroll] = r.scrollLeft;
    t.hidden = false; t.className = 'bd'; t.innerHTML = ''; const first = lesson();
    const tab = (id, icon, word, f) => { const b = btn('bd-tab' + (ed.mode === id ? ' on' : ''), `<i>${icon}</i>${word}`, f); return b; }, mode = m => () => { ed.mode = m; ed.pick = ed.moving = ed.sel = ed.at = null; ed.tint = false; M.sfx('tap'); tray(); };
    t.append(row('bd-top', first ? null : tab('things', '&#129681;', 'Things', mode('things')), first ? null : tab('paint', '&#127912;', 'Paint', mode('paint')), first ? null : tab('plan', '&#128207;', 'Rooms', () => { M.sfx('open'); root.ZooBuildPlan.open(); }), first ? null : tab('out', '&#127969;', 'Outside', () => { M.sfx('open'); root.ZooBuildOut.open(); }), el('span', 'bd-gap'),
      first ? null : btn('bd-ico', '&#8630;', undo, 'Take back the last change'), first ? null : btn('bd-ico' + (zoom === 'room' ? ' on' : ''), zoom === 'near' ? '&#8722;' : '&#43;', () => { zoom = zoom === 'near' ? 'room' : 'near'; ed.look = null; M.sfx('tap'); tray(); }, zoom === 'near' ? 'See the whole room' : 'Look closer'), btn('done', 'Done', () => C.endDeco())));
    if (!first){ t.querySelector('.bd-ico').disabled = !home().past.length; }
    if (ed.mode === 'paint') paintTray(t); else thingTray(t);
    for (const r of t.querySelectorAll('[data-scroll]')) r.scrollLeft = scrolled[r.dataset.scroll] || 0;
  }
  B.tray = tray;
  async function undo(){ const r = await act({ type: 'home-undo' }); if (!ed) return r; if (r){ M.sfx('close'); ed.sel = ed.moving = ed.pick = ed.at = null; if (r.short) C.toast('Something was given away, so it stays away.'); } tray(); return r; }
  B.undo = undo;
  const scroller = (name, ...kids) => { const r = row('bd-row', ...kids); r.dataset.scroll = name; return r; };
  function thingTray(t){
    const s = S(), sel = ed.sel && B.things().find(p => p.uid === ed.sel), held = holding();
    if (sel){ t.append(chosen(sel)); if (ed.tint) t.append(colours(sel.c || sel.d.tint, c => look(sel.uid, { c }))); if (ed.tint) return; }
    if (held){
      t.append(row('bd-bar', el('b', '', C.esc(held.d.name)), held.d.wall ? null : btn('btn sm', '&#8635; Turn', () => { ed.f = (held.f + 1) % 4; if (ed.at) ed.at = spotFor(holding(), (R.roomOf(home(), ed.at.r).x + ed.at.x + 0.5) * T, (R.roomOf(home(), ed.at.r).y + ed.at.y + 0.5) * T, true); M.sfx('tap'); tray(); }), !held.uid && held.d.tint ? btn('btn sm', '&#127912; Colour', () => { ed.tint = !ed.tint; tray(); }) : null, btn('btn sm', 'Cancel', () => { ed.pick = ed.moving = ed.at = null; ed.tint = false; tray(); }), el('span', 'bd-hint', held.d.wall ? 'Tap the wall where it goes.' : 'Tap where it goes.')));
      if (ed.tint) t.append(colours(ed.c || held.d.tint, c => { ed.c = c; tray(); }));
    }
    if (ed.buy){ const d = Z.BY_DECOR[ed.buy], can = s.hearts >= d.price; t.append(row('bd-bar', el('b', '', C.esc(d.name)), can ? btn('btn sm primary', `Get it for &#10084; ${d.price}`, async () => { const r = await act({ type: 'buy', item: d.id }); if (!ed) return; if (r){ M.sfx('coin'); ed.pick = d.id; ed.f = 0; ed.c = undefined; } ed.buy = null; tray(); }) : null, root.ZooShareUI && !lesson() ? root.ZooShareUI.lend('decor', d.id, () => { if (!ed) return; ed.pick = d.id; ed.f = 0; ed.c = undefined; ed.buy = null; tray(); }) : null, btn('btn sm', 'Not now', () => { ed.buy = null; tray(); }), el('span', 'bd-hint', can ? `You have ${s.hearts}.` : `It costs &#10084; ${d.price}, and you have ${s.hearts}. The free shelf has plenty.`))); }
    if (sel || held) return; // one thing in hand: the shelves make way, so the room shows
    const mine = Object.entries(s.decor.owned).filter(([id]) => Z.BY_DECOR[id] && R.spare(s, id) > 0 && !(Z.BY_DECOR[id].free));
    if (!lesson()) t.append(scroller('sets', ...R.SETS.map(q => btn('chip' + (ed.set === q.id ? ' fav' : ''), C.esc(q.name) + (q.id === 'mine' && mine.length ? ' ' + mine.reduce((n, [id]) => n + R.spare(s, id), 0) : ''), () => { ed.set = q.id; ed.buy = null; scrolled.items = 0; M.sfx('tap'); tray(); }))));
    const list = ed.set === 'mine' ? mine.map(([id]) => Z.BY_DECOR[id]) : Z.DECOR.filter(d => d.set === ed.set && (d.price > 0 || d.free || R.spare(s, d.id) > 0)), items = [];
    for (const d of list){
      const n = R.spare(s, d.id), have = d.free || n > 0, b = btn('item' + (ed.pick === d.id ? ' on' : '') + (have ? '' : ' cost'), '', () => { M.sfx('tap'); ed.sel = ed.moving = ed.at = null; ed.tint = false; if (have){ ed.buy = null; ed.pick = d.id; ed.f = 0; ed.c = undefined; } else { ed.pick = null; ed.buy = d.id; } tray(); });
      b.dataset.id = d.id; b.append(X.icon(d.id, 46), el('span', '', C.esc(d.name)), el('small', '', d.free ? 'Free' : n > 0 ? (n > 1 ? '&times;' + n : 'Yours') : '&#10084; ' + d.price)); items.push(b);
    }
    t.append(items.length ? scroller('items', ...items) : row('bd-row', el('p', 'bd-hint', 'Everything you own is out. The other shelves have more.')));
  }
  function chosen(p){
    const can = p.d, b = [];
    b.push(el('b', '', C.esc(can.name)));
    if (!can.wall) b.push(btn('btn sm', '&#8635; Turn', async () => { if (await look(p.uid, { f: ((p.f || 0) + 1) % 4 })) M.sfx('tap'); }));
    if (can.tint) b.push(btn('btn sm' + (ed.tint ? ' primary' : ''), '&#127912; Colour', () => { ed.tint = !ed.tint; tray(); }));
    if (can.pic) b.push(btn('btn sm', '&#128444; Picture', () => pictures(p)));
    if (can.lamp) b.push(btn('btn sm', p.off ? '&#128161; Light it' : 'Put it out', () => look(p.uid, { off: !p.off })));
    b.push(btn('btn sm', 'Put away', async () => { if (await act({ type: 'stow', uid: p.uid })){ M.sfx('close'); C.toast('In the storeroom, under Yours.'); } if (ed){ ed.sel = null; tray(); } }), btn('bd-ico', '&times;', () => { ed.sel = null; ed.tint = false; tray(); }, 'Let go'));
    if (!ed.hinted){ ed.hinted = 1; b.push(el('span', 'bd-hint', 'Drag it to move it.')); } return row('bd-bar', ...b);
  }
  async function look(uid, o){ const r = await act(Object.assign({ type: 'home-look', uid }, o)); if (ed) tray(); return r; }
  function colours(now, f){ return scroller('tints', ...R.COLORS.map(c => { const b = btn('bd-dot' + (now === c.id ? ' on' : ''), '', () => { M.sfx('tap'); f(c.id); }, c.name); b.style.background = tone(c.id).a; b.style.borderColor = now === c.id ? '' : tone(c.id).lo; return b; })); }
  B.colours = colours;

  // ---------- paint ----------
  function paintTray(t){
    const s = S(), r = room(), part = ed.part || (ed.part = 'wall'), now = R.paint(s, r, part), list = part === 'wall' ? Z.WALLS : Z.FLOORS, it = list.find(x => x.id === now.p);
    const put = async o => { const q = await act(Object.assign({ type: 'home-paint', r: r.id, part }, o)); if (q) M.sfx('place'); if (ed) tray(); };
    t.append(row('bd-bar', el('b', '', C.esc(nameOf(r))), btn('chip' + (part === 'wall' ? ' fav' : ''), 'Walls', () => { ed.part = 'wall'; scrolled.papers = 0; tray(); }), btn('chip' + (part === 'floor' ? ' fav' : ''), 'Floor', () => { ed.part = 'floor'; scrolled.papers = 0; tray(); }), home().rooms.length > 1 ? el('span', 'bd-hint', 'Tap another room to paint it.') : null));
    if (ed.buy && list.some(x => x.id === ed.buy)){ const d = list.find(x => x.id === ed.buy), can = s.hearts >= d.price; t.append(row('bd-bar', el('b', '', C.esc(d.name)), can ? btn('btn sm primary', `Get it for &#10084; ${d.price}`, async () => { ed.buy = null; if (await act({ type: 'buy', item: d.id })){ M.sfx('coin'); await put(d.tint ? { p: d.id, c: keepColour(d) } : { p: d.id }); } else tray(); }) : null, btn('btn sm', 'Not now', () => { ed.buy = null; tray(); }), el('span', 'bd-hint', can ? `You have ${s.hearts}. It is yours for every room.` : `It costs &#10084; ${d.price}, and you have ${s.hearts}.`))); }
    const keepColour = d => now.c && it && it.tint ? now.c : d.tint;
    if (it && it.tint) t.append(colours(now.c || it.tint, c => put({ p: now.p, c })));
    t.append(scroller('papers', ...list.slice().sort((a, b) => R.owns(s, part, b.id, list) - R.owns(s, part, a.id, list)).map(d => { const have = R.owns(s, part, d.id, list), b = btn('item' + (now.p === d.id ? ' on' : '') + (have ? '' : ' cost'), '', () => { M.sfx('tap'); if (!have){ ed.buy = d.id; return tray(); } ed.buy = null; put(d.tint ? { p: d.id, c: keepColour(d) } : { p: d.id }); }); b.dataset.id = d.id; b.append(X.swatch(part, d.tint ? { p: d.id, c: keepColour(d) } : { p: d.id }, 46), el('span', '', C.esc(d.name)), el('small', '', have ? (d.price ? 'Yours' : 'Free') : '&#10084; ' + d.price)); return b; })));
  }
  B.paintRoom = id => { if (!ed) C.startDeco('paint'); if (!ed) return; ed.mode = 'paint'; ed.room = id; ed.look = null; ed.sel = null; tray(); };

  // ---------- pictures for the frames ----------
  async function pictures(p){
    const s = S(), panel = C.sheet(`<div class="head"><h2>What should hang here?</h2><button class="x" data-close aria-label="Close">&times;</button></div>
      <h3>Drawings</h3><div class="bd-pics" id="bdArt"></div><h3>Portraits</h3><div class="bd-pics" id="bdPets">${s.animals.length ? '' : '<p class="muted">Nobody to paint yet.</p>'}</div><h3>Your photos</h3><div class="bd-pics" id="bdPhotos"><p class="muted">Looking through the scrapbook...</p></div>`, 'pictures');
    const hang = (k, pic) => async () => { const r = await act({ type: 'home-hang', uid: p.uid, k, pic }); if (r){ M.sfx('place'); LY.forget(); C.closePanel(); if (ed) tray(); } };
    const card = (pic, name, f, w = 74, h = 74) => { const dpr = C.dpr(), c = el('canvas'); c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); X.picture(g, pic, 0, 0, w * dpr, h * dpr, 1); const b = btn('bd-pic', '', f); b.append(c, el('span', '', C.esc(name))); return b; };
    for (const a of R.ART) panel.querySelector('#bdArt').append(card({ k: 'art', id: a.id }, a.name, hang('art', a.id)));
    for (const a of s.animals) panel.querySelector('#bdPets').append(card({ k: 'pet', genes: a.genes, stage: a.stage }, a.name || Z.kindName(a), hang('pet', a.id)));
    const list = await photos(true), box = panel.querySelector('#bdPhotos'); if (!box || !box.isConnected) return; box.innerHTML = list && list.length ? '' : '<p class="muted">No photos yet. The camera button takes one, and it can hang here afterwards.</p>';
    for (const f of list || []) box.append(card({ k: 'photo', id: f.id }, f.photo.caption || new Date(f.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), hang('photo', f.id), 98, 74));
  }

  // ---------- the first time: how it goes ----------
  const GUIDE = [
    ['Put things where you like', 'Pick something from a shelf, then tap where it goes. Drag it to move it. The Free shelf never runs out.', (g, w, h) => { room3(g, w, h); X.put(g, 'plainrug', 40, 34); X.put(g, 'armchair', 30, 32); X.put(g, 'table', 60, 36); X.put(g, 'vase', 68, 27); }],
    ['Make them yours', 'Tap a thing to turn it, or give it another colour. Frames can show your animals and your photos.', (g, w, h) => { room3(g, w, h); [['sofa', 6, 'blue', 0], ['armchair', 46, 'butter', 1], ['stool', 68, 'mint', 0], ['armchair', 90, 'lilac', 3]].forEach(([i, x, c, f]) => X.put(g, i, x, 40, { c, f })); }],
    ['Paint every room', 'Under Paint are papers and floors, each in twenty-four colours.', (g, w, h) => { [['stripe', 'rose', 'chess'], ['clouds', 'sky', 'boards'], ['daisy', 'mint', 'herring']].forEach(([p, c, f], i) => { room3(g, w / 3, h, p, c, f, i * w / 3); }); }],
    ['Build more rooms', 'Rooms opens the plan of your house. Add a room, drag it, make it larger. Outside is yours to design too. The curved arrow takes anything back.', (g, w, h) => { g.fillStyle = tone('leaf').hi; g.fillRect(0, 0, w, h); [[14, 14, 40, 30, 'peach'], [56, 14, 28, 24, 'sky'], [14, 46, 30, 18, 'mint']].forEach(([x, y, a, b, c]) => P.plate(g, x, y, a, b, 2, c, { flat: 1 })); P.rr(g, 88, 16, 20, 20, 2); g.setLineDash([2, 2]); g.strokeStyle = '#ff7aa2'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); P.line(g, '#ff7aa2', 2, [98, 21], [98, 31]); P.line(g, '#ff7aa2', 2, [93, 26], [103, 26]); }],
  ];
  function room3(g, w, h, p = 'dots', c = 'peach', f = 'boards', x = 0){ g.save(); g.beginPath(); g.rect(x, 0, w, h); g.clip(); g.imageSmoothingEnabled = false; const a = X.paper({ p, c }), b = X.floor({ p: f, c: f === 'chess' ? 'rose' : 'honey' }); for (let i = 0; i < w; i += 32){ g.drawImage(a, x + i, 0, 32, 32); for (let j = 30; j < h; j += 32) g.drawImage(b, x + i, j, 32, 32); } X.block(g, x - 1, 27, w + 2, 3, CAP); g.restore(); }
  B.guide = function (at = 0){
    const [title, text, draw] = GUIDE[at], last = at === GUIDE.length - 1, p = C.sheet(`<div class="bd-guide"><div class="head"><h2>${title}</h2><button class="x" data-close aria-label="Close">&times;</button></div><canvas></canvas><p>${text}</p><div class="bd-steps" aria-label="Step ${at + 1} of ${GUIDE.length}">${GUIDE.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')}</div><div class="chips">${at ? '<button class="btn" type="button" id="bdBack">Back</button>' : ''}<button class="btn primary" type="button" id="bdNext" style="flex:1">${last ? 'Start building' : 'Next'}</button></div></div>`, 'buildguide');
    const c = p.querySelector('canvas'), W = 116, H = 68; c.width = W * 4; c.height = H * 4; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(4, 4); if (at === 3) g.drawImage(X.own('guide', W, H, q => draw(q, W, H), { bare: 1 }), 0, 0, W, H); else draw(g, W, H);
    if (!home().seen) act({ type: 'home-seen' });
    if (at) p.querySelector('#bdBack').onclick = () => { M.sfx('tap'); B.guide(at - 1); }; p.querySelector('#bdNext').onclick = () => { M.sfx(last ? 'sparkle' : 'tap'); if (last) C.closePanel(); else B.guide(at + 1); };
  };

  B.attach = tools => { C = tools; };
  root.ZooBuild = B;
})(typeof self !== 'undefined' ? self : this);
