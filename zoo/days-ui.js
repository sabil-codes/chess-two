// The page's side of zoo/days.js: a mark over whoever has something to say, the box they say it in, the morning, the soft patch,
// Wren's barrow, Olive's show and tell and the fire in the yard. window.ZooDays. The rules and what is given are the server's.
//   attach(tools)  once, from game.js        sync()  after every answer from the server     arrive()  in a new place
//   mark(id)       has it something to say?  tap(a)  an animal was tapped: true when it speaks first, before its sheet
//   things(list, g, view, t) and touch(x, y, view)  what stands outdoors      over(g, a, p, t, size)  the mark over its head
//   morning()      the first look of the day  near(a)  how close it is to her, for its sheet        active(), close()
// Calm on purpose: one box, one voice at a time, and nothing here opens by itself but the morning, once a day.
(function (root){
  'use strict';
  const U = {}, Z = root.ZooSim, DY = Z.days, W = root.ZooDaysWords, M = root.ZooMusic, PL = root.ZooPlaces, C = root.ZooCrisp, T = 16, TAU = Math.PI * 2;
  let G = null, el = null, marked = {}, came = new Set(), here = 0, talking = null, tapped = null, S = () => G.state();
  const doc = root.document, q = s => el.querySelector(s), calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), wait = ms => new Promise(r => root.setTimeout(r, ms));
  const animal = id => S().animals.find(a => a.alive && a.id === id), nameOf = a => a ? a.name || 'The ' + Z.kindName(a).toLowerCase() : '', live = () => root.ZooLivingView && root.ZooLivingView.live;
  const ready = () => !!G && !!S() && !G.away() && DY.open(S()) && !(root.ZooFirst && root.ZooFirst.on && root.ZooFirst.on()), hour = () => new Date(G.now()).getHours();
  const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, f) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
  const x = '<button class="x" data-close aria-label="Close">&times;</button>';

  // ---------- pictures ----------
  // of anything the zoo can give: {kind, id}
  // something to wear is shown on somebody: a bow on one of them, a coat on the keeper
  function picture(o, px = 72){
    const H = Z.Things, e = o.kind === 'extra' && H.EXTRAS.find(q => q.id === o.id), c_ = o.kind === 'clothes' && H.CLOTHES.find(q => q.id === o.id), l = S().animals, a = e && (talking && animal(talking.a) || l[(day() + e.id.length) % l.length]);
    if (e) return G.pic(Object.assign({}, a.genes, { wear: { [e.slot]: e.id } }), a.stage, px * 1.25); if (c_) return root.ZooThingsUI.keeper(Object.assign({}, S().things.on, { [c_.slot]: c_.id }), px * 1.1);
    if (o.kind === 'decor') return root.ZooBuildArt.icon(o.id, px); if (o.kind === 'treasure') return root.ZooWorldLife.treasure(o.id, px);
    const c = o.kind === 'outdoor' ? C.fit(root.ZooThings.picture(o.id), px) : C.fit(root.ZooThingsArt.pic(o.id), px); return c;
  }
  const BANG = ['...hhh...', '...hhh...', '...hhh...', '...hhh...', '...hhh...', '.........', '...hhh...', '...hhh...', '.........']; let bang = null;
  const mark = () => { if (!bang){ bang = doc.createElement('canvas'); bang.width = bang.height = 9; const g = bang.getContext('2d'); g.fillStyle = '#ff5d8f'; BANG.forEach((r, y) => [...r].forEach((c, i) => { if (c === 'h') g.fillRect(i, y, 1, 1); })); } return bang; };

  // ---------- who has something to say ----------
  U.mark = id => !!marked[id];
  U.over = function (g, a, p, t, size){ if (marked[a.id] && !talking) root.ZooNeeds.cloud(g, mark(), p.x + 4, p.y - size - 9 + (calm() ? 0 : Math.sin(t * 3) * 1.2)); };
  U.tap = function (a){ if (!ready() || !marked[a.id] || talking) return false; talk(a.id); return true; };
  U.arrive = () => { here = 0; };
  U.sync = function (){
    marked = ready() ? DY.marks(S(), G.now()) : {}; if (!G || !S()) return;
    const dot = doc.getElementById('daysDot'); if (dot) dot.hidden = !Object.keys(marked).length;
  };
  // when every chapter is done the bar at the top says what today brings
  U.rest = () => { if (!ready()) marked = {}; else marked = DY.marks(S(), G.now()); doc.getElementById('goalArc').textContent = 'Today'; doc.getElementById('goalText').textContent = first() || 'All quiet. Enjoy it.'; };
  const first = () => { const id = Object.keys(marked)[0]; return id ? nameOf(animal(+id)) + ' has news.' : ''; };
  // now and then one of them does not wait to be noticed, and comes over
  function visit(dt){
    here += dt; if (here < 5 || talking || G.open() || G.deco() || !live() || !live().come) return; here = -9;
    for (const id of Object.keys(marked)){ const p = G.pets.get(+id), a = animal(+id), m = marked[id]; if (!p || !a || p.where !== G.view() || came.has(m.u) || live().asleep(+id) || !['ok', 'happy'].includes(Z.mood(a))) continue;
      came.add(m.u); if (Math.hypot(p.x - G.me.x, p.y - G.me.y) > 26) live().come(+id, G.me.x + (p.x < G.me.x ? -18 : 18), G.me.y + 2); return; }
  }

  // ---------- the box they speak in ----------
  function box(){
    if (el) return; el = make('div'); el.id = 'days'; el.hidden = true;
    el.innerHTML = '<div class="dy-box" role="dialog" aria-modal="true" aria-label="Talking"><span class="dy-face-of" aria-hidden="true"></span><b class="dy-who"></b><button class="x dy-x" type="button" aria-label="Leave">&times;</button><div class="dy-in"></div><p class="dy-say" aria-live="polite"></p><div class="dy-asks"></div><button class="dy-next" type="button" aria-label="Go on">&#9662;</button></div>';
    doc.body.appendChild(el); q('.dy-x').onclick = e => { e.stopPropagation(); U.close(); };
    el.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.dy-asks, .dy-x')) onward(); });
    root.addEventListener('keydown', e => { if (!talking || root.ZooScenes && root.ZooScenes.active() || e.target.tagName === 'INPUT') return; if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); U.close(); } else if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('.dy-asks'))){ e.preventDefault(); onward(); } }, true);
  }
  const typing = () => { const s = q('.dy-say').zooSays; return s && !s.gone ? s : null; };
  function onward(){ const s = typing(); if (s) return s.end(); if (tapped){ const f = tapped; tapped = null; M.sfx('tap'); f(true); } }
  const next = me => new Promise(r => { tapped = r; me.stop = () => { tapped = null; r(false); }; q('.dy-next').hidden = false; });
  // who speaks: a and b are animals, w Wren, o Olive, z Lalla Zohra, n nobody
  const WHO = { w: ['Wren', 'post'], o: ['Olive', 'kid'], z: ['Lalla Zohra', 'zohra'], n: ['', 'tell'] };
  async function line(me, [who, text]){
    const a = who === 'a' ? animal(me.a) : who === 'b' ? animal(me.b) : null, w = WHO[who] || WHO.n; q('.dy-who').textContent = (a ? nameOf(a) : w[0]) + (a && me.part ? ' \u00B7 part ' + me.part[0] + ' of ' + me.part[1] : ''); q('.dy-who').hidden = !a && !w[0]; q('.dy-box').classList.toggle('told', !a && !w[0]); q('.dy-asks').replaceChildren(); q('.dy-in').replaceChildren(); face(a);
    me.says = a ? a.id : null; if (a && root.ZooVoice && !me.spoke){ me.spoke = true; root.ZooVoice.play(a, 'hello'); }
    if (root.ZooChat) root.ZooChat.say(q('.dy-say'), text, a || w[1]); else q('.dy-say').textContent = text; return next(me);
  }
  // whoever speaks looks over the edge of the box, because there may be a crowd round her
  let shown = ''; function face(a){ const k = a ? a.id + '|' + a.stage : ''; if (k === shown) return; shown = k; q('.dy-face-of').replaceChildren(...(a ? [G.pic(a.genes, a.stage, 92)] : [])); q('.dy-box').classList.toggle('faced', !!a); }
  // her answers. A saying of her own can be typed where one is asked for
  function ask(me, v){
    q('.dy-next').hidden = true; return new Promise(r => {
      me.stop = () => r(null); const done = (c, text) => { M.sfx('tap'); r({ c, text }); }, asks = q('.dy-asks'); asks.replaceChildren(...v.ask.map((t, i) => button('btn' + (i || v.t !== 'errand' ? '' : ' primary'), t, () => done(i))));
      if (v.own) asks.append(button('btn', 'Something else', () => {
        const f = make('form', 'field'), i = make('input'); i.maxLength = root.ZooDays_.OWN_MAX; i.placeholder = 'Up to ' + root.ZooDays_.OWN_MAX + ' letters'; i.autocomplete = 'off'; const b = make('button', 'btn primary', 'That one'); f.append(i, b); f.onsubmit = e => { e.preventDefault(); if (i.value.trim()) done(-1, i.value.trim()); }; asks.replaceChildren(f); i.focus(); }));
    });
  }
  // what she is given: the picture, its name, and the hearts
  async function gift(me, r){
    if (me.a && live() && r.hearts) live().hearts(me.a, 6); if (!r.got){ if (r.hearts) M.sfx('coin'); return true; } const o = r.got; face(null); // hearts alone fly up by themselves and need no page of their own
    q('.dy-who').hidden = true; q('.dy-box').classList.add('told'); q('.dy-asks').replaceChildren(); q('.dy-in').replaceChildren(); if (o) q('.dy-in').append(picture(o));
    M.sfx(o ? 'stars' : 'coin'); const t = made(o, r.hearts), s = q('.dy-say'); if (s.zooSays) s.zooSays.end(); s.textContent = t; return next(me);
  }
  const lower = t => t.charAt(0).toLowerCase() + t.slice(1), WHERE = { decor: 'It is in your things, for the house.', outdoor: 'It can stand outdoors.', extra: 'It is in the cupboard.', clothes: 'It is in your wardrobe.', recipe: 'A new recipe for the kitchen.', goods: 'It is on the pantry shelf.', dish: 'Still warm, and waiting in the kitchen.', treasure: 'It is in your treasure jar.' };
  function made(o, n){ const h = n ? n + ' hearts' : ''; if (!o) return h ? '+' + h : ''; return (o.n > 1 ? o.n + ' \u00D7 ' + lower(o.name) : o.name) + (h ? ', and ' + h : '') + '. ' + WHERE[o.kind]; }

  function start(o){ box(); U.close(); G.close(); const me = talking = Object.assign({ stop: null }, o); el.hidden = false; doc.body.classList.add('days-on'); hold(me); return me; }
  function hold(me){ for (const id of [me.a, me.b]) if (id != null){ const p = G.pets.get(id), o = G.pets.get(id === me.a ? me.b : me.a); if (p && p.where === G.view() && !(p.act && p.act.k === 'talked')) p.act = { k: 'talked', key: 'talk' + id, x: p.x, y: p.y, dur: 9999, t0: 0, face: 0 }; if (p){ p.path = null; const to = o && o.where === p.where && me.says !== me.a ? o : G.me; if (Math.abs(to.x - p.x) > 3) p.face = to.x < p.x ? -1 : 1; } } }
  const over = me => talking !== me;
  function end(me){ if (over(me)) return; for (const id of [me.a, me.b]){ const p = G.pets.get(id); if (p && p.act && p.act.k === 'talked'){ p.act = null; p.wait = 2; } } talking = null; tapped = null; el.hidden = true; doc.body.classList.remove('days-on'); if (root.ZooChat) root.ZooChat.hush(); U.sync(); }
  U.active = () => !!talking; U.close = function (){ const me = talking; if (!me) return; const f = me.stop; end(me); if (f) f(); };
  const act = async a => { for (let i = 0; i < 20 && G.busy(); i++) await wait(100); return G.act(a, true); };
  // a few lines and a present, for anything that is not a meeting
  async function tell(lines, r, o = {}){ const me = start(o); for (const l of lines) if (!await line(me, l) || over(me)) return end(me); if (r) await gift(me, r); end(me); }

  async function talk(id){
    let m = DY.now(S(), G.now()).find(x => x === marked[id] || marked[id] && x.u === marked[id].u) || DY.now(S(), G.now()).find(x => x.id === id && x.st === 1); if (!m) return;
    const me = start({ a: m.id, b: m.to }), u = m.u; let how = null;
    while (m && !over(me)){
      const v = DY.view(S(), m); me.part = v.part; for (const l of v.say) if (!await line(me, l) || over(me)) return end(me);
      const c = await ask(me, v); if (!c || over(me)) return end(me);
      const r = await act(Object.assign({ type: 'days-answer', u, c: c.c }, c.text ? { text: c.text } : {})); if (over(me)) return; if (!r){ if (c.text) continue; return end(me); }
      for (const l of r.reply || []) if (!await line(me, l) || over(me)) return end(me);
      if ((r.got || r.hearts) && !await gift(me, r) || over(me)) return end(me);
      if (r.step && !await line(me, ['n', W.STEPS[r.step - 1].replace(/\{a\}/g, nameOf(animal(id)))]) || over(me)) return end(me);
      if (r.more && !await line(me, ['n', 'To be continued tomorrow.']) || over(me)) return end(me);
      if (r.go) how = r; m = r.next ? DY.now(S(), G.now()).find(x => x.u === u) : null;
    }
    end(me); if (how) go(how, animal(id));
  }

  // ---------- off to do what was asked ----------
  async function go(r, a){
    if (!a) return; const P = G.PANELS;
    switch (r.go){
      case 'find': if (r.place !== G.view()) G.go(r.place); return G.toast('Look for a small glint ' + DY.placeName(r.place) + '.');
      case 'carry': { const b = animal(r.to); if (b) G.find(b); return b && G.toast('It is for ' + nameOf(b) + '.'); }
      case 'go': if (await act({ type: 'move', id: a.id, where: r.place })) G.go(r.place); return;
      case 'meet': { const b = animal(r.to); if (b && await act({ type: 'move', id: b.id, where: a.where }) && G.view() !== a.where) G.go(a.where); return; }
      case 'game': M.unlock(); return root.ZooMini.start(r.x, a.id);
      case 'wear': return P.dressup(false, a.id);
      case 'photo': if (a.where !== G.view()) G.go(a.where); return root.ZooPhoto.open();
      case 'put': G.decorate(); return G.toast('Your ' + Z.BY_DECOR[r.x].name.toLowerCase() + ' is in the row below.');
      case 'word': return root.ZooPuzzles.show();
      case 'cook': return P.kitchen(); case 'share': return P.shelf();
      case 'doctor': return root.ZooDocUI.open();
      case 'plant': if (G.view() !== 'yard') G.go('yard'); { const p = spot('patch'); return G.walkTo(p.x, p.y + 12, patch); }
      default: return G.toast('No hurry. It waits for as long as you like.');
    }
  }

  // ---------- what stands in the yard ----------
  // each has a place it likes, and takes the nearest free one, so it never stands on anything of hers
  const LIKES = { patch: [3, 12, 2, 1], barrow: [22, 12, 3, 1], olive: [18, 8, 1, 1], fire: [15, 14, 2, 1] }; let spots = {}, spotsFor = '';
  function spot(k){
    const s = S(), key = JSON.stringify(s.outdoor.placed.filter(p => p.at === 'yard').map(p => [p.item, p.x, p.y])); if (key !== spotsFor){ spotsFor = key; spots = {}; }
    if (spots[k]) return spots[k]; const m = PL.mapOf('yard'), taken = new Set(); for (const p of PL.outAt(s, 'yard')) for (const [a, b] of PL.tiles(PL.BY_OUT[p.item] || { w: 1, h: 1 }, p.x, p.y)) taken.add(a + ',' + b);
    const [lx, ly, w, h] = LIKES[k]; let best = null, bd = 1e9;
    for (let y = 8; y < m.h - 2; y++) for (let i = 1; i < m.w - w - 1; i++){ const d = Math.hypot(i - lx, y - ly); if (d >= bd) continue; let ok = Math.hypot(i * T - 4.6 * T, y * T - 10.2 * T) > 40 && !(Math.abs(i - 9) < 3 && y > 9 && y < 13); for (let a = 0; a < w && ok; a++) for (let b = 0; b < h; b++) if (m.solid(i + a, y + b) || m.over.has((i + a) + ',' + (y + b)) || taken.has((i + a) + ',' + (y + b))) ok = false; for (const o of Object.values(spots)) if (Math.hypot(o.tx - i, o.ty - y) < 4) ok = false; if (ok){ bd = d; best = { tx: i, ty: y, x: (i + w / 2) * T, y: (y + 1) * T - 3 }; } }
    return spots[k] = best || { tx: lx, ty: ly, x: (lx + w / 2) * T, y: (ly + 1) * T - 3 };
  }
  const evening = () => { const d = new Date(G.now()).getDay(), h = hour(); return (d === 5 || d === 6) && h >= 18 && h < 23; };
  const day = () => Z.dayOf(G.now());
  // who is there now: {patch, barrow, olive, fire}
  U.now = () => { const s = S(), at = G.now(), b = DY.barrow(s, at), o = DY.olive(s, at); return { patch: true, barrow: b, olive: o, fire: evening() }; };
  let nowKey = '', nowIs = {}; const yard = () => { const k = Math.floor(G.now() / 6e4) + '|' + S().hearts + JSON.stringify(S().days.barrow) + S().days.show; if (k !== nowKey){ nowKey = k; nowIs = U.now(); } return nowIs; };
  const kit = () => root.ZooWorldArt.kit;
  const ART = {
    present(g){ const { box, solid, ell } = kit(); g.translate(13, 24); box(g, -9, -13, 18, 13, 1.4, '#ffb3c8', 0.7); g.fillStyle = '#ffd3df'; g.fillRect(-8, -12, 4, 11); g.fillStyle = '#ffd76a'; g.fillRect(-2, -13, 4, 12.6); box(g, -10.5, -17, 21, 5, 1.2, '#ff8aa8', 0.7); g.fillStyle = '#ffd76a'; g.fillRect(-2, -16.6, 4, 4.4); for (const s of [-1, 1]) solid(g, () => g.ellipse(s * 4, -19, 3.8, 2.3, s * -0.4, 0, TAU), '#ffd76a', '#a8703a', 0.6); ell(g, 0, -18, 1.6, 1.6, '#fff3b0'); },
    soil(g){ const { ell, shadow } = kit(); shadow(g, 0, 1, 14, 4.4); ell(g, 0, 0, 13, 5, '#6b4630'); ell(g, 0, -0.8, 12, 4.2, '#8f6243'); ell(g, -3, -1.6, 7, 2, '#a87a56'); for (const [a, b] of [[-8, 0], [6, 1], [1, 2], [9, -1]]) ell(g, a, b, 1, 0.7, '#6b4630'); for (const [a, b] of [[-12, 1], [-7, 3.6], [0, 4.6], [7, 3.6], [12, 1]]) ell(g, a, b, 1.7, 1.3, '#d9cfc4'); },
    mound(g){ const { ell, stroke } = kit(); ell(g, 0, -1.4, 5, 3, '#6b4630'); ell(g, 0, -2, 4.4, 2.6, '#a87a56'); stroke(g, '#8a6a4a', 1, () => { g.moveTo(7, 0); g.lineTo(7, -8); }); ell(g, 7, -8.6, 3.2, 2.2, '#fffaf0'); ell(g, 7, -8.6, 1, 0.8, '#ff8aa8'); },
    sprout(g){ const { ell, stroke, solid, heart } = kit(); ell(g, 0, -1, 5, 2.6, '#6b4630'); stroke(g, '#4c9a54', 1.4, () => { g.moveTo(0, -1); g.quadraticCurveTo(-1.4, -7, 0, -12); }); solid(g, () => g.ellipse(-4, -8, 4, 2, 0.5, 0, TAU), '#8bd17c', '#3f8f55', 0.6); solid(g, () => g.ellipse(4, -6, 4, 2, -0.5, 0, TAU), '#8bd17c', '#3f8f55', 0.6); solid(g, () => g.ellipse(0, -15.4, 4.6, 5.2, 0, 0, TAU), '#ffb3c8', '#b9506e', 0.7); heart(g, 0, -15, 2, '#ffffff'); },
    barrow(g){ const { ell, shadow, box, solid, stroke, poly } = kit(); shadow(g, 0, 0, 20, 5); solid(g, () => g.arc(-9, -4, 5, 0, TAU), '#c98455', '#6b4430', 0.8); ell(g, -9, -4, 1.5, 1.5, '#ffd76a'); solid(g, () => g.arc(9, -4, 5, 0, TAU), '#c98455', '#6b4430', 0.8); ell(g, 9, -4, 1.5, 1.5, '#ffd76a'); solid(g, poly([[-17, -15], [17, -15], [13, -6], [-13, -6]]), '#7fb8e6', '#44688f', 0.8); stroke(g, '#b5dcf5', 1, () => { g.moveTo(-15, -13); g.lineTo(15, -13); });
      box(g, -13, -21, 7, 7, 1, '#ff9fb5', 0.6); solid(g, () => g.arc(-1, -18, 4, 0, TAU), '#ffd76a', '#a8703a', 0.6); box(g, 5, -23, 4, 9, 1, '#8bd17c', 0.6); solid(g, () => g.ellipse(12, -17, 3, 3.6, 0, 0, TAU), '#cbb9ff', '#6d5a9c', 0.6); for (const i of [-15, 15]) box(g, i - 0.8, -36, 1.6, 22, 0.4, '#b58560', 0.4); for (let i = 0; i < 6; i++) solid(g, poly([[-18 + i * 6, -38], [-12 + i * 6, -38], [-12 + i * 6, -31], [-15 + i * 6, -29], [-18 + i * 6, -31]]), i % 2 ? '#fffaf0' : '#ff8aa8', '#8c3a56', 0.5); },
    logs(g){ const { ell, shadow, solid } = kit(); shadow(g, 0, 1, 13, 4); for (const [a, b] of [[-11, 0], [-7, 3], [0, 4.4], [7, 3], [11, 0], [7, -3], [-7, -3]]) solid(g, () => g.ellipse(a, b, 2.4, 1.8, 0, 0, TAU), '#d3c9be', '#8a8294', 0.5); for (const r of [-0.4, 0.4]){ g.save(); g.translate(0, -1); g.rotate(r); solid(g, () => g.rect(-8, -1.6, 16, 3.2), '#a3603f', '#5d3d29', 0.6); g.restore(); } },
  };
  const FLAME = i => g => { const { solid } = kit(), h = [15, 17, 14, 16][i], s = [-1, 1.4, 0.8, -1.6][i]; for (const [k, c, l] of [[1, '#ff8a4c', '#d9603a'], [0.68, '#ffc45c', null], [0.36, '#fff3b0', null]]) solid(g, () => { g.moveTo(-6 * k, 0); g.quadraticCurveTo(-7 * k, -h * 0.5 * k, s * k, -h * k); g.quadraticCurveTo(7 * k, -h * 0.5 * k, 6 * k, 0); g.quadraticCurveTo(0, 2 * k, -6 * k, 0); }, c, l || c, 0.5); };
  const put = (g, k, x, y, f = ART[k]) => C.stamp(g, 'days:' + k, x, y, 48, 52, 24, 44, f);
  const twinkle = (g, i, x, y, t) => { const k = calm() ? 0.7 : 0.5 + 0.5 * Math.sin(t * 2.4 + i * 2); root.ZooWorldArt.twinkle(g, x, y, 1.5 + k * 2.6, '#fff6cc'); };
  let was = 0;
  U.things = function (list, g, view, t){
    if (!ready()) return; const s = S(), dt = Math.min(0.1, Math.max(0, t - was)); was = t; visit(dt); if (talking) hold(talking);
    for (const m of lost()) if (m.place === view) list.push({ y: (m.ty + 1) * T, f(){ const px = (m.tx + 0.5) * T, py = (m.ty + 0.7) * T; root.ZooWorldLife.trinket(g, m.x, px, py); twinkle(g, m.u, px + 3, py - 5, t); twinkle(g, m.u + 1, px - 5, py - 9, t * 0.8); } });
    if (view !== 'yard') return; const n = yard(), p = spot('patch'), pl = s.days.plant, up = pl && pl.day < day();
    list.push({ y: p.y, f(){ put(g, 'soil', p.x, p.y); if (pl) put(g, up ? 'sprout' : 'mound', p.x, p.y); if (up) twinkle(g, 1, p.x + 6, p.y - 20, t); } });
    if (n.barrow){ const b = spot('barrow'); list.push({ y: b.y, f(){ put(g, 'barrow', b.x, b.y); person(g, 'post', b.x + 27, b.y + 1, t); } }); }
    if (n.olive){ const o = spot('olive'); list.push({ y: o.y, f(){ person(g, 'kid', o.x, o.y, t); if (!n.olive.done) root.ZooNeeds.cloud(g, mark(), o.x + 3, o.y - 34 + (calm() ? 0 : Math.sin(t * 3) * 1.2)); } }); }
    if (n.fire){ const f = spot('fire'); list.push({ y: f.y, f(){ put(g, 'logs', f.x, f.y); put(g, 'flame' + (calm() ? 0 : Math.floor(t * 7) % 4), f.x, f.y - 1, FLAME(calm() ? 0 : Math.floor(t * 7) % 4)); } }); }
  };
  U.light = view => view === 'yard' && ready() && evening() ? [spot('fire').x, spot('fire').y - 8, 58] : null; // for the night (zoo/places-page.js)
  function person(g, who, px, py, t){ const im = root.ZooPeople && root.ZooPeople.pixel(who, 0); if (!im) return; g.fillStyle = 'rgba(38,44,74,0.22)'; g.beginPath(); g.ellipse(px, py, 6, 2.4, 0, 0, 7); g.fill(); g.drawImage(im, Math.round(px - 8), Math.round(py - 23) + (!calm() && Math.sin(t * 2.2) > 0.6 ? 1 : 0)); }
  const lost = () => S().days.list.filter(m => m.st === 1 && m.tx != null);
  U.touch = function (wx, wy, view){
    if (!ready()) return false; const near = (px, py, r) => Math.hypot(wx - px, wy - py) < r;
    const m = lost().find(m => m.place === view && near((m.tx + 0.5) * T, (m.ty + 0.6) * T, 13)); if (m){ G.walkTo((m.tx + 0.5) * T, (m.ty + 0.9) * T, () => found(m.u)); return true; }
    if (view !== 'yard') return false; const n = yard(), go = (k, dx, f) => { const p = spot(k); M.sfx('tap'); G.walkTo(p.x + dx, p.y + 10, f); return true; };
    let p = spot('patch'); if (near(p.x, p.y - 4, 15)) return go('patch', 0, patch); p = n.barrow && spot('barrow'); if (p && (near(p.x, p.y - 14, 22) || near(p.x + 27, p.y - 12, 13))) return go('barrow', 8, barrow);
    p = n.olive && spot('olive'); if (p && near(p.x, p.y - 12, 15)) return go('olive', 14, olive); p = n.fire && spot('fire'); if (p && near(p.x, p.y - 6, 16)) return go('fire', 0, fire); return false;
  };
  async function found(u){ const r = await act({ type: 'days-find', u }); if (!r) return; M.sfx('stars'); G.toast('You found the ' + r.name.toLowerCase() + '! ' + nameOf(animal(r.id)) + ' will be so happy.'); }

  // ---------- the soft patch ----------
  function patch(){
    const s = S(), pl = s.days.plant; if (pl && pl.day < day()) return pick();
    const kinds = root.ZooWorld.KINDS.filter(k => s.world.jar[k.id] > 0);
    const p = G.sheet(`<div class="head"><h2>The soft patch</h2>${x}</div>${pl ? `<div class="dy-one"><span id="dyPic"></span><p>The ${G.esc(lower(root.ZooWorld.BY_KIND[pl.kind].name))} is fast asleep down there.<br>Look again tomorrow. It keeps for as long as you like.</p></div>` : `<p>Plant a small treasure, and by tomorrow it has turned into something else.</p>${kinds.length ? `<div class="grid dy-grid">${kinds.map(k => `<button class="card" type="button" data-plant="${k.id}"><span></span><b>${G.esc(k.name)}</b><span class="muted">${s.world.jar[k.id]}</span></button>`).join('')}</div>` : '<p class="muted">You have none just now. Look for a glint in the grass outdoors.</p>'}`}`, 'patch');
    if (pl) p.querySelector('#dyPic').replaceWith(picture({ kind: 'treasure', id: pl.kind }, 72));
    p.querySelectorAll('[data-plant]').forEach(b => { b.querySelector('span').replaceWith(picture({ kind: 'treasure', id: b.dataset.plant }, 52)); b.onclick = async () => { b.disabled = true; if (await act({ type: 'days-plant', kind: b.dataset.plant })){ G.close(); M.sfx('love'); G.toast('Good night, little ' + lower(root.ZooWorld.BY_KIND[b.dataset.plant].name) + '.'); } }; });
  }
  async function pick(){ const r = await act({ type: 'days-pick' }); if (r) tell([['n', 'Something has come up in the soft patch overnight.']], r); }

  // ---------- Wren's barrow, and Olive ----------
  function barrow(){
    const b = DY.barrow(S(), G.now()); if (!b) return; const n = b.have;
    const p = G.sheet(`<div class="head"><h2>Wren\u2019s barrow</h2>${x}</div><p>\u201C${G.esc(b.hello)}\u201D</p><div class="grid dy-three">${b.offers.map((o, i) => `<div class="card"><span data-o="${i}"></span><b>${G.esc(o.name)}</b>${o.got ? '<span class="mood">Yours</span>' : `<button class="btn" type="button" data-swap="${i}" ${n >= o.price || b.free ? '' : 'disabled'}>${n < o.price && b.free ? 'Take it' : 'Swap ' + o.price}</button>`}</div>`).join('')}</div><p class="muted">You have ${n} small treasure${n === 1 ? '' : 's'}. Swap some for a thing; what you have most of goes first. If you are short, one thing is yours anyway.</p>`, 'barrow');
    p.querySelectorAll('[data-o]').forEach(e => e.replaceWith(picture(b.offers[+e.dataset.o], 72))); p.querySelectorAll('[data-swap]').forEach(e => e.onclick = async () => { e.disabled = true; const r = await act({ type: 'days-swap', i: +e.dataset.swap }); if (r) tell([['w', r.line]], r); });
  }
  function olive(){
    const o = DY.olive(S(), G.now()); if (!o) return; if (o.done) return tell([['o', 'My notebook is full. I will need a bigger notebook, or smaller animals.'], ['o', 'See you next Sunday!']]);
    const p = G.sheet(`<div class="head"><h2>Show and tell</h2>${x}</div><p>\u201C${G.esc(o.ask)}\u201D</p><div class="grid dy-grid">${S().animals.map(a => `<button class="card" type="button" data-show="${a.id}"><span></span><b>${G.esc(nameOf(a))}</b></button>`).join('')}</div>`, 'olive');
    p.querySelectorAll('[data-show]').forEach(b => { const a = animal(+b.dataset.show); b.querySelector('span').replaceWith(G.pic(a.genes, a.stage, 64)); b.onclick = async () => { b.disabled = true; const r = await act({ type: 'days-show', id: a.id }); if (r) tell([['n', nameOf(a) + ' stands very still, and is looked at from all sides.'], ['o', r.line]], r); }; });
  }

  // ---------- the fire: everybody sits round it and sings ----------
  let fireOn = null;
  if (M && M.PIECES) M.PIECES.campfire = { title: 'Half of Us Asleep', bpm: 96, echo: [1, 0.2], level: 1, parts: ['warm', 'flute'].map((voice, i) => ({ chords: ['G', 'D', 'C', 'G', 'G', 'C', 'D7', 'G'], voice, melVol: 0.08, duet: i ? 0.45 : 0, duetVoice: 'warm', pad: 0.035, padVoice: 'choir', low: 'G3', bass: 0.07, bassVoice: 'round', bassPat: '0 - - - 2 - - -', arp: 0.034, arpPat: '0 - 1 2 - 1 3 1', arpVoice: 'pluck', drums: { tom: 'o - - - - - - -', clack: '- - - - o - - -' },
    mel: 'D4 - G4 - B4 _ A4 G4 | A4 _ _ _ D4 _ - - | E4 - G4 - C5 _ B4 A4 | B4 _ _ _ _ _ - - | D4 - G4 - B4 _ A4 G4 | E4 _ _ _ C5 _ - - | B4 - A4 - G4 _ F#4 A4 | G4 _ _ _ _ _ - -' })) };
  function fire(){
    if (fireOn) return; G.close(); const e = make('div'), cv = make('canvas'), t0 = root.performance.now(), VERSE = 20; e.id = 'fire'; const cap = make('p', 'fire-say'); e.append(cv, button('round fire-x', '\u00D7', () => stop()), cap); e.children[1].setAttribute('aria-label', 'Good night'); cap.setAttribute('aria-live', 'polite'); doc.body.append(e); doc.body.classList.add('days-on');
    const l = S().animals.slice().sort((a, b) => (b.fond || 0) - (a.fond || 0)).slice(0, 9), k = Math.max(2, Math.round(Math.min(root.innerWidth / 190, root.innerHeight / 250))), w = Math.ceil(root.innerWidth / k), h = Math.ceil(root.innerHeight / k), g = cv.getContext('2d'); cv.width = w * 2; cv.height = h * 2;
    const V = W.SONG, d = day(), song = [V[d % V.length], V[(d + 1) % V.length]].flat(); let raf = 0, said = -1, over_ = false; M.stop(); M.play('campfire'); fireOn = { stop };
    act({ type: 'days-fire' }).then(r => { if (fireOn) fireOn.r = r; });
    const place = i => { const n = l.length, a = Math.PI * (0.06 + 0.88 * (n > 1 ? i / (n - 1) : 0.5)); return [w / 2 - Math.cos(a) * Math.min(w * 0.4, 92), h * 0.6 - Math.sin(a) * 40]; };
    function frame(now){
      if (over_) return; const t = (now - t0) / 1000, still = calm(), beat = t * 1.6; raf = root.requestAnimationFrame(frame); g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false;
      ['#1c2044', '#20254b', '#242952', '#282e59', '#2d3361', '#323868', '#383e70', '#3f4478'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Math.round(i * h * 0.052), w, h); }); for (let i = 0; i < 46; i++){ g.fillStyle = still || Math.sin(t * 1.3 + i * 1.7) > -0.6 ? '#fff3c4' : '#8a86b8'; g.fillRect((i * 73) % w, (i * 41) % Math.floor(h * 0.36), i % 7 ? 0.5 : 1, i % 7 ? 0.5 : 1); }
      g.fillStyle = '#232a4a'; for (let i = -1; i < w / 14 + 1; i++){ const y = h * 0.4 - 10 - (i * 7 % 5) * 3; g.beginPath(); g.moveTo(i * 14 - 4, h * 0.42); g.lineTo(i * 14 + 7, y); g.lineTo(i * 14 + 18, h * 0.42); g.fill(); } g.fillStyle = '#2f4a4a'; g.fillRect(0, h * 0.41, w, h);
      const fl = still ? 0 : Math.round(Math.sin(t * 5) * 1.5), cy = h * 0.6; for (const [r, c] of [[118, '#345348'], [100, '#3e5f4b'], [82, '#4b6c4d'], [64, '#5e7b4f'], [47, '#778c52'], [31, '#98a058']]){ g.fillStyle = c; g.beginPath(); g.ellipse(w / 2, cy + 4, r + fl, (r + fl) * 0.44, 0, 0, TAU); g.fill(); }
      const put_ = (a, i) => { const [px, py] = place(i), sz = [40, 46, 52][a.stage], up = still ? 0 : Math.abs(Math.sin(beat * Math.PI / 2 + i * 0.4)) * 2, sing = Math.floor(beat + i) % 2, im = root.ZooHD.canvas(a.genes, a.stage, sz, { px: sz * 2, mood: sing ? 'love' : 'happy', pose: 'front', frame: 0 }); g.fillStyle = 'rgba(20,24,40,0.35)'; g.beginPath(); g.ellipse(px, py, sz * 0.3, 3, 0, 0, TAU); g.fill(); g.save(); g.translate(Math.round(px * 2) / 2, Math.round((py - up) * 2) / 2); if (px > w / 2) g.scale(-1, 1); g.drawImage(im, -sz / 2, -sz * 0.93, sz, sz); g.restore();
        if (!still && i % 3 === Math.floor(beat / 2) % 3){ const q_ = beat / 2 % 1; g.globalAlpha = 1 - q_; g.fillStyle = '#ffe594'; const nx = Math.round(px + 8), ny = Math.round(py - sz - q_ * 14); g.fillRect(nx, ny, 1, 6); g.fillRect(nx, ny, 3, 1); g.fillRect(nx - 2, ny + 5, 3, 2); g.globalAlpha = 1; } };
      l.map((a, i) => [a, i]).sort((a, b) => place(a[1])[1] - place(b[1])[1]).forEach(([a, i]) => put_(a, i));
      const fi = still ? 0 : Math.floor(t * 7) % 4; g.save(); g.translate(w / 2, cy + 12); g.scale(1.6, 1.6); for (const [k_, f, y] of [['logs', ART.logs, 0], ['flame' + fi, FLAME(fi), -1]]) g.drawImage(C.kept('days:' + k_, 48, 52, q_ => { q_.translate(24, 44); f(q_); }), -24, y - 44, 48, 52); g.restore(); if (!still) for (let i = 0; i < 7; i++){ const p = (t * 0.3 + i / 7) % 1; g.fillStyle = p < 0.5 ? '#ffd76a' : '#ff9d5c'; g.fillRect(Math.round(w / 2 + Math.sin(i * 5 + p * 4) * 9), Math.round(cy - 8 - p * 60), 1, 1); }
      const n = Math.floor(t / (VERSE / 4)); if (n !== said && n < song.length){ said = n; cap.textContent = song[n]; } else if (n >= song.length + 0) stop(true);
    }
    raf = root.requestAnimationFrame(frame);
    function stop(sung){ if (over_) return; over_ = true; root.cancelAnimationFrame(raf); e.remove(); doc.body.classList.remove('days-on'); const r = fireOn.r; fireOn = null; M.stop(); G.placeTune(); if (r && r.line) tell([['n', r.line]], r.hearts ? r : null); else if (sung) G.toast('Good night, everybody.'); }
  }
  U.fire = fire; U.singing = () => !!fireOn;

  // ---------- the morning: today's present, the paper, and who is waiting ----------
  let opened = null;
  const waiting = () => Object.keys(marked).map(id => ({ a: animal(+id), m: marked[id] })).filter(w => w.a);
  function faces(list){ const d = make('div', 'dy-faces'); for (const w of list){ const b = button('dy-face', '', () => { M.sfx('tap'); see(w.a); }); b.append(G.pic(w.a.genes, w.a.stage, 64), make('b', '', nameOf(w.a))); d.append(b); } return d; }
  function see(a){ G.close(); if (a.where !== G.view()) G.go(a.where); const p = G.pets.get(a.id); if (p){ p.wait = 4; G.walkTo(p.x + (G.me.x < p.x ? -16 : 16), p.y, () => { if (marked[a.id]) talk(a.id); else G.pet(a.id); }); } else G.pet(a.id); }
  function morning(again){
    const s = S(), h = hour(), got = s.gift === day(); if (!again) opened = null;
    const p = G.sheet(`<div class="head"><h2>${h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Hello' : 'Good evening'}, ${G.esc(G.keeper())}</h2>${x}</div><p class="dy-paper"><small>The Zoo Paper</small>${G.esc(DY.paper(s, G.now()))}</p><div class="dy-one"></div>`, 'morning'), one = p.querySelector('.dy-one');
    if (!got){ const b = button('dy-present', '', async () => { b.disabled = true; const r = await act({ type: 'gift' }); if (!r) return; M.sfx('coin'); opened = r; morning(true); }); b.append(C.fit(C.kept('days:present', 26, 26, ART.present), 112), make('span', '', 'Open today\u2019s present')); one.append(b); return; }
    if (opened){ if (opened.got) one.append(picture(opened.got, 84)); one.append(make('p', '', made(opened.got, opened.hearts))); }
    const l = waiting().slice(0, 3); if (l.length) one.append(make('h3', '', l.length > 1 ? 'They have something to tell you' : 'Somebody has something to tell you'), faces(l));
    const a = DY.ahead(s, G.now(), 2); if (a.length) one.append(make('p', 'muted dy-ahead', a.join(' ')));
  }
  U.morning = () => { if (ready() && S().gift !== day() && !G.open()) morning(); };
  // on the story page: who is waiting, what she has said yes to, what is there today and tomorrow
  function today(p){
    const s = S(), at = G.now(), box = make('section', 'dy-today'), n = yard(), row = (pic, name, text, f) => { const b = button('row', '', f), t = make('span', 't'); t.append(make('b', '', name), make('span', '', text)); if (pic) b.append(pic); b.append(t); box.append(b); };
    box.append(make('h3', '', 'Today')); const face = a => G.pic(a.genes, a.stage, 52), to = (k, f) => () => { G.close(); if (G.view() !== 'yard') G.go('yard'); const q_ = spot(k); G.walkTo(q_.x, q_.y + 10, f); };
    if (s.gift !== day()) row(null, 'Today\u2019s present', 'It has not been opened yet.', () => morning());
    for (const w of waiting()) row(face(w.a), nameOf(w.a), 'has something to tell you, ' + DY.placeName(w.a.where), () => see(w.a));
    for (const m of DY.now(s, at)) if (m.st === 1 && !marked[m.id]){ const a = animal(m.id); if (a && DY.view(s, m).kind !== 'carry') row(face(a), nameOf(a), DY.view(s, m).say[0][1], () => { G.close(); go({ go: DY.view(s, m).kind, x: m.x, place: m.place, to: m.to }, a); }); }
    if (s.days.plant && s.days.plant.day < day()) row(picture({ kind: 'treasure', id: s.days.plant.kind }, 44), 'The soft patch', 'Something has come up.', to('patch', patch));
    if (n.barrow && n.barrow.offers.some(o => !o.got)) row(null, 'Wren\u2019s barrow', 'In the yard today. It takes small treasures.', to('barrow', barrow)); if (n.olive && !n.olive.done) row(null, 'Olive', 'It is show and tell day, in the yard.', to('olive', olive)); if (n.fire) row(null, 'The fire', 'It is lit, in the yard. Everybody will come.', to('fire', fire));
    if (box.children.length < 2) box.append(make('p', '', 'Nothing is waiting. Enjoy the yard.')); const a = DY.ahead(s, at, 3).filter(l => !n.fire || !l.includes('fire')); if (a.length) box.append(make('p', 'muted', a.join(' ')));
    // where things are going: the few that are on their way, each with what it leads to
    const w = root.ZooWay.along(s, at), c = root.ZooWay.chapter(s, at); if (w.length) box.append(make('h3', '', 'On its way')); for (const r of w){ const b = button('dy-way', '', () => { if (r.k === 'best') return; if (r.k === 'wild'){ if (root.ZooWild) root.ZooWild.open(); return; } const a = animal(r.id); if (!a) return; if (r.k === 'tale') G.pet(a.id); else see(a); }), t = make('span', 'dy-wt'), iv = root.ZooInventorUI, his = r.k === 'inventor' && iv && iv.fill; if (his) b.onclick = () => iv.panel(); t.append(make('b', '', his ? iv.fill(r.name) : r.name), make('span', '', r.text), root.ZooWay.bar(r.part), make('small', '', 'Then: ' + r.next + '.')); if (r.id) b.append(face(animal(r.id))); b.append(t); box.append(b); }
    if (c){ const now_ = p.querySelector('.steps .now'), l = make('p', 'dy-leads'); if (now_ && c.count) now_.append(make('span', 'dy-count', c.count[0] + ' of ' + c.count[1])); l.append(root.ZooWay.bar(c.part), make('small', '', 'Then: ' + c.leads)); const ol = p.querySelector('ol.steps'); if (ol) ol.after(l); }
    const d = p.querySelector('details'); if (d) p.insertBefore(box, d); else p.append(box);
  }
  // everybody at once: one button in place of three for each animal
  function rounds(p){
    const l = S().animals, box = make('div', 'chips dy-round'), add = (n, text, f) => { if (n >= 3) box.append(button('btn', text, async e => { const b = e.currentTarget; if (b) b.disabled = true; await f(); })); };
    const all = (what, sfx) => async () => { const r = await act({ type: 'days-round', do: what }); if (!r) return; M.sfx(sfx); G.close(); if (live()) for (const id of r.ids.slice(0, 12)) live().hearts(id, 2); G.toast(r.line + (r.hearts ? ' +' + r.hearts + ' hearts' : '')); };
    add(l.filter(a => a.clean < 50).length, '\u{1F6C1} Wash all', all('splash', 'splash')); add(l.filter(a => a.joy < 50).length, '\u{1F3BE} Play with all', all('play', 'play')); if (root.ZooHall) add(l.filter(a => a.food < 50).length, '\u{1F372} Cook for all', async () => { G.close(); root.ZooHall.open(); });
    if (box.children.length){ const h = p.querySelector('.head'); if (h) h.after(box); }
  }

  // ---------- on its own sheet ----------
  U.near = function (a){
    if (!ready()) return null; const n = DY.close(a), d = make('div', 'dy-near'), h = make('span', 'dy-hearts'); h.setAttribute('role', 'img'); h.setAttribute('aria-label', n + ' of 4'); for (let i = 0; i < 4; i++) h.append(make('i', i < n ? 'on' : '', '\u2665'));
    d.append(h, make('span', '', [a.calls ? 'Calls you ' + a.calls + '.' : '', a.saying ? 'Always says \u201C' + a.saying + '\u201D.' : '', n > 3 ? 'Your best friend.' : ''].filter(Boolean).join(' ') || 'Still getting to know you.')); return d;
  };

  U.attach = function (tools){
    G = tools; box(); const P = G.PANELS, story = P.story, animals = P.animals; Object.assign(P, { morning, patch, barrow, olive });
    P.story = function (...a){ const r = story.apply(P, a), p = doc.getElementById('panel'); if (ready() && p) today(p); return r; };
    P.animals = function (...a){ const r = animals.apply(P, a), p = doc.getElementById('panel'); if (ready() && p) rounds(p); return r; };
    const b = doc.querySelector('#dock [data-open="story"]'); if (b){ const d = make('em', 'dot'); d.id = 'daysDot'; d.hidden = true; b.append(d); }
  };
  U.made = made; U.talk = talk; U.spot = spot; U.picture = picture; U.tell = tell; // for tests and the films
  root.ZooDays = U;
})(window);
