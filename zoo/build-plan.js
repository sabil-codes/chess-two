// The plan of the house: every room seen from above, small. Tap a room to choose it, drag it to move it, drag its corner to size it, tap a door to
// change it, tap a plus to add a room or a door. The rules (what fits where) are zoo/build-rules.js; the server has the last word. window.ZooBuildPlan.
(function (root){
  'use strict';
  const P = {}, B = root.ZooBuild, R = root.ZooRooms, X = root.ZooBuildArt, M = root.ZooMusic, Q = X.P, T = 16, tone = X.tone;
  const SIZES = [['Small', 6, 6], ['Medium', 8, 8], ['Long', 14, 7], ['Tall', 7, 11], ['Large', 12, 9]];
  let el = null, cv = null, g = null, sel = null, add = null, drag = null, view = null, pic = null, picOf = null, raf = 0, warned = 0; // sel: {k: 'room', id} | {k: 'door', a, b} | {k: 'front'}; add: {w, h, name}
  const C = () => B.get(), S = () => C().state(), home = () => R.homeOf(S()), copy = o => JSON.parse(JSON.stringify(o)), nameOf = B.nameOf;
  const mk = (tag, cls, html) => { const x = document.createElement(tag); if (tag === 'button') x.type = 'button'; if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; };
  const btn = (cls, html, f, label) => { const b = mk('button', cls, html); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', () => { M.unlock(); f(b); }); return b; };

  P.open = function (){
    if (el) return; sel = add = drag = null; el = mk('div', 'bp'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'The plan of the house');
    const top = mk('div', 'bp-top'); top.append(mk('h2', '', 'Your house'), mk('span', 'bd-gap'), btn('bd-ico', '&#8630;', undo, 'Take back the last change'), btn('btn primary', 'Done', P.close)); top.children[2].id = 'bpUndo';
    cv = mk('canvas'); cv.setAttribute('aria-label', 'The rooms from above'); const low = mk('div', 'bp-low'); low.id = 'bpLow'; el.append(top, cv, low); document.body.appendChild(el); g = cv.getContext('2d');
    if (root.ZooPhone) root.ZooPhone.hold(cv); cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; paint(); });
    root.addEventListener('resize', size); root.addEventListener('keydown', key, true); tools(); size(); el.querySelector('.btn.primary').focus({ preventScroll: true });
  };
  const key = e => { if (e.key === 'Escape' && !C().open()){ e.stopPropagation(); P.close(); } };
  P.close = function (){ if (!el) return; root.removeEventListener('resize', size); root.removeEventListener('keydown', key, true); cancelAnimationFrame(raf); raf = 0; const id = sel && sel.k === 'room' ? sel.id : 0; el.remove(); el = null; pic = picOf = null; M.sfx('close'); const e = B.editor(); if (e){ if (id && R.roomOf(home(), id)){ e.room = id; e.look = null; } B.tray(); } };
  P.isOpen = () => !!el;

  // ---------- the picture ----------
  // the whole house painted once, two dots to a unit, for as long as it stays as it is
  function picture(){
    const s = S(), at = B.key() + s.decor.placed.map(p => [p.uid, p.x, p.y, p.r, p.f, p.c].join()).join('.') + X.age; if (at === picOf) return pic; const D = B.dims(), k = 2, w = (D.w + 1) * T, h = (D.h + 2) * T;
    if (!pic) pic = document.createElement('canvas'); pic.width = w * k; pic.height = h * k; const c = pic.getContext('2d'); c.imageSmoothingEnabled = false; c.setTransform(k, 0, 0, k, T / 2 * k, T / 2 * k);
    B.ground(c, { x: 0, y: 0, w, h }, s, true); const l = []; B.stand(c, 0, l, { x: -T, y: -T, s: k }, w * k * 2, h * k * 2); l.sort((a, b) => a.y - b.y).forEach(q => q.f()); picOf = B.key() + s.decor.placed.map(p => [p.uid, p.x, p.y, p.r, p.f, p.c].join()).join('.') + X.age; return pic;
  }
  function size(){ if (!el) return; const k = Math.min(3, root.devicePixelRatio || 1), b = cv.getBoundingClientRect(); cv.width = Math.max(1, Math.round((b.width || root.innerWidth) * k)); cv.height = Math.max(1, Math.round((b.height || root.innerHeight * 0.6) * k)); view = null; paint(); }
  // the house in the middle, with room round it for one more
  function fit(){
    const h = home(), w = cv.width, hh = cv.height, sp = add ? R.spots(S(), add.w, add.h) : [], xs = h.rooms.flatMap(r => [r.x, r.x + r.w]).concat(sp.flatMap(q => [q.x, q.x + add.w])), ys = h.rooms.flatMap(r => [r.y, r.y + r.h]).concat(sp.flatMap(q => [q.y, q.y + add.h]));
    const pad = add ? 1 : 3, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad, k0 = Math.min(w / (x1 - x0), hh / (y1 - y0), 4 * T * Math.min(3, root.devicePixelRatio || 1) / 2), n = k0 / T / 2, k = n >= 1 ? Math.floor(n) * T * 2 : k0; return { k, x: (w - k * (x1 + x0)) / 2, y: (hh - k * (y1 + y0)) / 2, spots: sp };
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (el) draw(); }); };
  function paint(){ if (!drag || !view) view = null; later(); }
  const PX = () => Math.min(3, root.devicePixelRatio || 1); // dots to a css pixel
  function draw(){
    if (!view) view = fit(); const v = view, u = PX(), h = home(), p = picture(), at = (x, y) => [v.x + x * v.k, v.y + y * v.k], t = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = v.k < T * 2; g.imageSmoothingQuality = 'high'; // whole dots, unless the house is too large for that
    { const n = Math.max(1, Math.round(u)) * 64, l = B.lawn(root.ZooPlacesPage ? root.ZooPlacesPage.sky().season : 'summer'); g.imageSmoothingEnabled = false; for (let y = 0; y < cv.height; y += n) for (let x = 0; x < cv.width; x += n) g.drawImage(l, x, y, n, n); g.imageSmoothingEnabled = v.k < T * 2; } g.fillStyle = 'rgba(255,255,255,0.28)'; const [gx, gy] = at(0, 0); for (let x = ((gx % v.k) + v.k) % v.k; x < cv.width; x += v.k) for (let y = ((gy % v.k) + v.k) % v.k; y < cv.height; y += v.k) g.fillRect(x - u / 2, y - u / 2, u, u);
    const k = v.k / T; if (drag && drag.on && drag.k !== 'mark') g.globalAlpha = 0.45; const [px, py] = at(-0.5, -0.5); g.drawImage(p, px, py, p.width / 2 * k, p.height / 2 * k); g.globalAlpha = 1;
    const box = (x, y, w, hh, c, lw, dash) => { const [a, b] = at(x, y); Q.rr(g, a, b, w * v.k, hh * v.k, 8 * u); if (dash) g.setLineDash([7 * u, 5 * u]); g.strokeStyle = c; g.lineWidth = lw * u; g.stroke(); g.setLineDash([]); };
    if (sel && sel.k === 'room' && !(drag && drag.on)){ const r = R.roomOf(h, sel.id); if (r){ box(r.x - 0.15, r.y - 0.15, r.w + 0.3, r.h + 0.3, '#fff', 6); box(r.x - 0.15, r.y - 0.15, r.w + 0.3, r.h + 0.3, '#ff7aa2', 3.4); if (!add){ const [a, b] = at(r.x + r.w, r.y + r.h); Q.dot(g, a, b, 15 * u, '#ff7aa2'); Q.dot(g, a, b, 12.4 * u, '#fff'); Q.line(g, '#ff7aa2', 2.4 * u, [a - 5 * u, b - 5 * u], [a + 5 * u, b + 5 * u]); Q.line(g, '#ff7aa2', 2.4 * u, [a + 5 * u, b + 0.5 * u], [a + 5 * u, b + 5 * u], [a + 0.5 * u, b + 5 * u]); Q.line(g, '#ff7aa2', 2.4 * u, [a - 5 * u, b - 0.5 * u], [a - 5 * u, b - 5 * u], [a - 0.5 * u, b - 5 * u]); } } }
    if (drag && drag.on && drag.at){ // where it would be
      const r = R.roomOf(h, drag.id), q = drag.at, [a, b] = at(q.x, q.y), sx = (r.x + 0.5) * T * 2, sy = (r.y + 0.5) * T * 2; if (drag.k === 'room') g.drawImage(p, sx, sy, r.w * T * 2, r.h * T * 2, a, b, r.w * v.k, r.h * v.k);
      Q.rr(g, a, b, q.w * v.k, q.h * v.k, 6 * u); g.fillStyle = q.why ? 'rgba(232,93,117,0.35)' : drag.k === 'room' ? 'rgba(108,199,168,0.2)' : 'rgba(108,199,168,0.45)'; g.fill(); box(q.x, q.y, q.w, q.h, q.why ? '#c93a57' : '#3f9c7e', 3); label(a + q.w * v.k / 2, b + q.h * v.k / 2, q.w + ' \u00d7 ' + (q.h - 2), u);
    } else if (!add) for (const r of h.rooms) if (h.rooms.length > 1 || r.name){ const [a, b] = at(r.x + r.w / 2, r.y + 1 + r.h / 2); label(a, b, nameOf(r), u, r.w * v.k - 8 * u); }
    if (add) v.spots.forEach(q => { const [a, b] = at(q.x, q.y); Q.rr(g, a + 3 * u, b + 3 * u, add.w * v.k - 6 * u, add.h * v.k - 6 * u, 10 * u); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); g.setLineDash([7 * u, 5 * u]); g.strokeStyle = '#ff7aa2'; g.lineWidth = 2.4 * u; g.stroke(); g.setLineDash([]); plus(a + add.w * v.k / 2, b + add.h * v.k / 2, 17 * u, u); });
    else if (!(drag && drag.on && drag.k !== 'mark')) for (const m of marks()){ if (drag && drag.on && drag.to && m.k === drag.m.k && m.a === drag.m.a && m.b === drag.m.b){ const q = drag.to; if (m.k === 'front'){ const r = R.roomOf(h, q.r); m.x = r.x + q.at + 1; m.y = r.y + r.h; } else { const r = R.roomOf(h, m.a); if (m.p.side === 'v') m.x = r.x + q.at + 1; else m.y = r.y + q.at + 1; } } /* a door under the finger is where it would go */ const [a, b] = at(m.x, m.y), on = sel && sel.k === m.k && (m.k === 'front' || sel.a === m.a && sel.b === m.b); if (m.k === 'gap'){ g.globalAlpha = 0.9; plus(a, b, 11 * u, u); g.globalAlpha = 1; } else { Q.dot(g, a, b, (on ? 17 : 14) * u, on ? '#ff7aa2' : '#fff'); door(a, b, 8 * u, m.k === 'front' ? 'coral' : 'oak', m.d && m.d.k); if (m.k === 'front') Q.heart(g, a, b - 1.5 * u, 3 * u, '#fff'); } }
  }
  const plus = (x, y, r, u) => { Q.dot(g, x, y, r, '#fff'); Q.dot(g, x, y, r - 2 * u, '#ff7aa2'); Q.line(g, '#fff', r * 0.24, [x - r * 0.45, y], [x + r * 0.45, y]); Q.line(g, '#fff', r * 0.24, [x, y - r * 0.45], [x, y + r * 0.45]); };
  function door(x, y, r, c, k){ if (k === 'open'){ Q.line(g, tone(c).lo, r * 0.3, [x - r * 0.9, y], [x + r * 0.9, y]); Q.line(g, tone(c).lo, r * 0.3, [x - r * 0.5, y - r * 0.4], [x - r * 0.9, y], [x - r * 0.5, y + r * 0.4]); Q.line(g, tone(c).lo, r * 0.3, [x + r * 0.5, y - r * 0.4], [x + r * 0.9, y], [x + r * 0.5, y + r * 0.4]); return; } const t = tone(c); g.beginPath(); if (k === 'arch'){ g.moveTo(x - r * 0.6, y + r); g.lineTo(x - r * 0.6, y - r * 0.3); g.arc(x, y - r * 0.3, r * 0.6, Math.PI, 0); g.lineTo(x + r * 0.6, y + r); } else g.rect(x - r * 0.6, y - r, r * 1.2, r * 2); g.closePath(); g.fillStyle = k === 'arch' ? '#5b3b40' : t.a; g.fill(); g.strokeStyle = t.line; g.lineWidth = r * 0.16; g.stroke(); if (k !== 'arch') Q.dot(g, x + r * 0.3, y + r * 0.15, r * 0.14, '#fff1b8'); }
  function label(x, y, text, u, most){ g.font = '700 ' + 12 * u + 'px Geist, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; let t = text; while (most && t.length > 3 && g.measureText(t).width > most - 14 * u) t = t.slice(0, -2).trim() + '\u2026'; const w = g.measureText(t).width + 14 * u; if (most && w > most) return; if (most && t.length < 4 && t !== text) return; Q.rr(g, x - w / 2, y - 10 * u, w, 20 * u, 10 * u); g.fillStyle = 'rgba(255,250,240,0.92)'; g.fill(); g.fillStyle = '#4a3540'; g.fillText(t, x, y + 0.5 * u); }
  // doors there are, doors there could be, and the front door: {k, x, y} in tiles
  function marks(){
    const h = home(), out = []; for (const d of h.doors){ const p = R.passage(h, d); if (!p) continue; const mid = p.lo + p.n / 2; out.push(Object.assign({ k: 'door', a: d.a, b: d.b, d, p }, p.side === 'v' ? { x: mid, y: p.tiles[0][1] } : { x: p.tiles[0][0] + 0.5, y: mid })); }
    for (let i = 0; i < h.rooms.length; i++) for (let j = i + 1; j < h.rooms.length; j++){ const l = R.link(h, h.rooms[i], h.rooms[j]); if (!l || h.doors.some(d => d.a === l.a.id && d.b === l.b.id)) continue; out.push(Object.assign({ k: 'gap', a: l.a.id, b: l.b.id }, l.side === 'v' ? { x: (l.lo + l.hi) / 2, y: l.b.y } : { x: l.b.x - 0.5, y: (l.lo + l.hi) / 2 })); }
    const e = B.exit(); out.push({ k: 'front', x: e.x + 1, y: e.y }); return out;
  }

  // ---------- fingers ----------
  const where = e => { const b = cv.getBoundingClientRect(), k = cv.width / (b.width || 1); if (!view) view = fit(); return [((e.clientX - b.left) * k - view.x) / view.k, ((e.clientY - b.top) * k - view.y) / view.k]; };
  const near = (m, x, y, r) => Math.hypot(m.x - x, m.y - y) * view.k < r * PX();
  function down(e){
    if (drag) return; const [x, y] = where(e), h = home(); if (add){ drag = { k: 'add', x, y }; return; } try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    const s = sel && sel.k === 'room' && R.roomOf(h, sel.id); if (s && near({ x: s.x + s.w, y: s.y + s.h }, x, y, 26)){ drag = { k: 'size', id: s.id, x, y, w: s.w, h: s.h, px: e.clientX, py: e.clientY }; return; }
    const m = marks().filter(q => near(q, x, y, 22)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (m){ drag = { k: 'mark', m, px: e.clientX, py: e.clientY }; return; }
    const r = R.roomAt(S(), Math.floor(x), Math.floor(y)); drag = { k: r ? 'room' : 'none', id: r && r.id, x, y, px: e.clientX, py: e.clientY };
  }
  // would the house still hold together? The same rules as the server's, on a copy
  function tried(id, o){ const h = home(), t = { rooms: copy(h.rooms), doors: copy(h.doors), front: copy(h.front) }, r = R.roomOf(t, id); Object.assign(r, o); return R.mend(S(), t); }
  function move(e){
    if (!drag || drag.k === 'none' || drag.k === 'add') return; if (!drag.on && Math.hypot(e.clientX - drag.px, e.clientY - drag.py) < 8) return; const [x, y] = where(e), h = home(), r = R.roomOf(h, drag.id);
    if (drag.k === 'mark'){ if (drag.m.k === 'gap') return; drag.on = true; drag.to = slideTo(drag.m, x, y); return later(); }
    if (!drag.on){ drag.on = true; sel = { k: 'room', id: r.id }; if (drag.k === 'room') drag.spots = R.spots(S(), r.w, r.h, r.id); tools(); }
    if (drag.k === 'size'){ const w = cl(Math.round(drag.w + x - drag.x), R.SIZE.minW, R.SIZE.maxW), hh = cl(Math.round(drag.h + y - drag.y), R.SIZE.minH, R.SIZE.maxH); drag.at = { x: r.x, y: r.y, w, h: hh }; return later(); }
    const wx = r.x + x - drag.x, wy = r.y + y - drag.y; let best = { x: Math.round(wx), y: Math.round(wy), w: r.w, h: r.h, why: 'x' }, bd = 6; // the nearest place where it holds
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++){ const u = Math.round(wx) + i, v = Math.round(wy) + j, d = Math.hypot(u - wx, v - wy); if (d < bd && !tried(r.id, { x: u, y: v })){ bd = d; best = { x: u, y: v, w: r.w, h: r.h }; } }
    drag.at = best; later();
  }
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // a door dragged along its wall
  function slideTo(m, x, y){ const h = home(); if (m.k === 'front'){ let best = null, bd = 1e9; for (const r of h.rooms) for (let i = 0; i <= r.w - 2; i++) if (R.frontFree(h, r, i)){ const d = Math.hypot(r.x + i + 1 - x, r.y + r.h - y); if (d < bd){ bd = d; best = { r: r.id, at: i }; } } return best; } const l = R.link(h, R.roomOf(h, m.a), R.roomOf(h, m.b)), v = l.side === 'v', base = v ? l.a.x : l.a.y; return { at: cl(Math.round((v ? x : y) - 1), l.lo, l.hi - 2) - base }; }
  async function up(e){
    const d = drag; if (!d) return; const [x, y] = where(e);
    if (d.k === 'add'){ drag = null; const q = view.spots.find(o => x >= o.x && y >= o.y && x < o.x + add.w && y < o.y + add.h); if (q) await build(q); return; }
    if (!d.on){ drag = null; M.sfx('tap'); if (d.k === 'mark'){ if (d.m.k === 'gap'){ const r = await go({ type: 'home-door', a: d.m.a, b: d.m.b, k: 'door' }); if (r) sel = { k: 'door', a: d.m.a, b: d.m.b }; } else sel = d.m.k === 'front' ? { k: 'front' } : { k: 'door', a: d.m.a, b: d.m.b }; } else sel = d.k === 'none' ? null : d.k === 'room' ? { k: 'room', id: d.id } : sel; tools(); return paint(); }
    if (d.k === 'mark'){ drag = null; const to = d.to; if (to){ if (d.m.k === 'front'){ sel = { k: 'front' }; await go({ type: 'home-front', r: to.r, at: to.at }); } else { sel = { k: 'door', a: d.m.a, b: d.m.b }; await go({ type: 'home-door', a: d.m.a, b: d.m.b, at: to.at, k: d.m.d.k }); } } return; }
    const r = R.roomOf(home(), d.id), q = d.at; drag = null; if (!q || !r) return paint(); if (q.why){ C().toast('A room needs a wall in common with another one.'); M.sfx('nope'); return paint(); }
    if (d.k === 'room' ? q.x !== r.x || q.y !== r.y : q.w !== r.w || q.h !== r.h) await go(d.k === 'room' ? { type: 'home-move', r: r.id, x: q.x, y: q.y } : { type: 'home-size', r: r.id, w: q.w, h: q.h }); else paint();
  }

  // ---------- the buttons ----------
  async function go(a){
    const r = await B.busy(a); if (r){ M.sfx(a.type === 'home-undo' ? 'close' : 'place'); if (r.stowed) C().toast(r.stowed === 1 ? 'One thing had to move. It waits in the storeroom, under Yours.' : r.stowed + ' things had to move. They wait in the storeroom, under Yours.'); if (r.short) C().toast('Something was given away, so it stays away.'); }
    if (el){ tools(); paint(); } return r;
  }
  const undo = async () => { sel = add = null; await go({ type: 'home-undo' }); };
  async function build(q){ const was = add; add = null; const r = await go({ type: 'home-add', w: was.w, h: was.h, x: q.x, y: q.y }); if (r){ M.sfx('sparkle'); sel = { k: 'room', id: r.room }; } else add = was; tools(); paint(); }
  function tools(){
    if (!el) return; const low = el.querySelector('#bpLow'), h = home(), s = S(), row = (...k) => { const r = mk('div', 'bd-bar'); r.append(...k.filter(Boolean)); return r; }; low.innerHTML = ''; el.querySelector('#bpUndo').disabled = !h.past.length;
    if (add){
      const price = R.roomPrice(s), sizes = mk('div', 'bd-row'); for (const [n, w, hh] of SIZES) sizes.append(btn('chip' + (add.w === w && add.h === hh ? ' fav' : ''), n + ' <small>' + w + ' \u00d7 ' + (hh - 2) + '</small>', () => { add = { w, h: hh }; M.sfx('tap'); tools(); paint(); }));
      low.append(row(mk('b', '', 'A new room'), mk('span', 'bd-hint', price ? `It costs &#10084; ${price}. You have ${s.hearts}.` : 'This one is free.')), sizes, row(mk('span', 'bd-hint', fitSpots() ? 'Tap a plus where it should go. You can change its size and place later.' : 'There is no space left for this size.'), mk('span', 'bd-gap'), btn('btn sm', 'Cancel', () => { add = null; tools(); paint(); }))); return;
    }
    const more = h.rooms.length < R.MAX_ROOMS ? btn('btn sm primary', '&#43; Add a room', () => { add = { w: 8, h: 8 }; sel = null; M.sfx('tap'); const cost = R.roomPrice(s); if (cost > s.hearts) { add = null; return C().toast('The next room costs ' + cost + ' hearts. You have ' + s.hearts + '.'); } tools(); paint(); }) : null;
    if (!sel || sel.k === 'room' && !R.roomOf(h, sel.id)){ sel = null; low.append(row(mk('span', 'bd-hint', h.rooms.length > 1 ? 'Tap a room to change it, or drag it somewhere else.' : 'This is your house from above. Add a room and see it grow.'), mk('span', 'bd-gap'), more)); return; }
    if (sel.k === 'room'){
      const r = R.roomOf(h, sel.id), step = (lab, val, lo, hi, f) => { const q = mk('span', 'bp-step'); q.append(btn('bd-ico', '&#8722;', () => f(-1), 'Less ' + lab), mk('span', '', `<b>${val}</b><small>${lab}</small>`), btn('bd-ico', '&#43;', () => f(1), 'More ' + lab)); q.firstChild.disabled = lo; q.lastChild.disabled = hi; return q; }, sz = (w, hh) => go({ type: 'home-size', r: r.id, w, h: hh }), front = h.front.r !== r.id && [...Array(r.w - 1).keys()].filter(i => R.frontFree(h, r, i));
      low.append(row(mk('b', '', C().esc(nameOf(r))), btn('btn sm', '&#9998; Name', () => rename(r)), btn('btn sm', '&#127912; Paint', () => { const id = r.id; P.close(); B.paintRoom(id); }), front && front.length ? btn('btn sm', 'Front door here', () => go({ type: 'home-front', r: r.id, at: front[Math.floor(front.length / 2)] })) : null, r.id === 1 ? null : btn('btn sm warn', 'Take away', () => away(r))),
        row(step('wide', r.w, r.w <= R.SIZE.minW, r.w >= R.SIZE.maxW, d => sz(r.w + d, r.h)), step('deep', r.h - 2, r.h <= R.SIZE.minH, r.h >= R.SIZE.maxH, d => sz(r.w, r.h + d)), mk('span', 'bd-gap'), more)); return;
    }
    if (sel.k === 'front'){ const f = h.front, r = R.roomOf(h, f.r), can = d => R.frontFree(h, r, f.at + d), side = (d, c, n) => { const b = btn('bd-ico', c, () => go({ type: 'home-front', r: f.r, at: f.at + d }), n); b.disabled = !can(d); return b; }; low.append(row(mk('b', '', 'The front door'), side(-1, '&#9664;&#xFE0E;', 'Move it left'), side(1, '&#9654;&#xFE0E;', 'Move it right'), mk('span', 'bd-hint', 'Drag it along any wall at the front.'))); return; }
    const d = h.doors.find(q => q.a === sel.a && q.b === sel.b), l = d && R.link(h, R.roomOf(h, d.a), R.roomOf(h, d.b)); if (!l){ sel = null; return tools(); }
    const base = l.side === 'v' ? l.a.x : l.a.y, kind = (k, n) => btn('chip' + (d.k === k ? ' fav' : ''), n, () => go({ type: 'home-door', a: d.a, b: d.b, k, at: d.at })), side = (q, c, n) => { const b = btn('bd-ico', c, () => go({ type: 'home-door', a: d.a, b: d.b, k: d.k, at: d.at + q }), n); b.disabled = d.k === 'open' || d.at + q + base < l.lo || d.at + q + base > l.hi - 2; return b; };
    low.append(row(mk('b', '', 'Between two rooms'), kind('door', 'Door'), kind('arch', 'Arch'), kind('open', 'No wall')), row(side(-1, l.side === 'v' ? '&#9664;&#xFE0E;' : '&#9650;', 'Move it back'), side(1, l.side === 'v' ? '&#9654;&#xFE0E;' : '&#9660;', 'Move it on'), btn('btn sm warn', 'Close it up', async () => { if (await go({ type: 'home-door', a: d.a, b: d.b, k: 'none' })) { sel = null; tools(); paint(); } })));
  }
  const fitSpots = () => R.spots(S(), add.w, add.h).length;
  function rename(r){
    const p = C().sheet(`<div class="head"><h2>A name for this room</h2><button class="x" data-close aria-label="Close">&times;</button></div><form class="field" id="bpName"><input id="bpNm" maxlength="16" placeholder="${C().esc(nameOf(Object.assign({}, r, { name: '' })))}" value="${C().esc(r.name || '')}" autocomplete="off"><button class="btn primary">Save</button></form><div class="chips">${['Kitchen', 'Bedroom', 'Playroom', 'Bathroom', 'Library', 'Garden room'].map(n => `<button class="chip" type="button" data-n="${n}">${n}</button>`).join('')}</div>`, 'roomname');
    const set = async name => { C().closePanel(); await go({ type: 'home-name', r: r.id, name }); }; p.querySelector('#bpName').onsubmit = e => { e.preventDefault(); set(p.querySelector('#bpNm').value); }; p.querySelectorAll('[data-n]').forEach(b => b.onclick = () => set(b.dataset.n));
  }
  async function away(r){ const n = S().decor.placed.filter(p => R.rOf(p) === r.id).length; sel = null; const q = await go({ type: 'home-drop', r: r.id }); if (q && !n) C().toast('Taken away. The curved arrow brings it back.'); if (!q) sel = { k: 'room', id: r.id }; tools(); paint(); }
  P.act = go; P.view = () => view; P.sel = v => { if (v !== undefined){ sel = v; tools(); paint(); } return sel; };
  root.ZooBuildPlan = P;
})(typeof self !== 'undefined' ? self : this);
