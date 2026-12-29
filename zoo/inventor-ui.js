// The page's side of the inventor (zoo/inventor.js): who stands in the yard, the box he speaks in, his page, and the fennec's made leg on the map:
// its own soft step, and now and then a small trick. window.ZooInventorUI:
//   attach(tools)  once, from game.js      sync(answer)  after every answer (his shown name comes with it)      name(), fill(text)
//   things(list, g, view, t) and tap(x, y, view)  the yard      event(e)  a film      panel()  his page       card(a)  on the fennec's sheet
// Calm on purpose: nothing here opens by itself. He waits by the path, with a mark over his head.
(function (root){
  'use strict';
  const U = {}, Z = root.ZooSim, R = Z && Z.Inventor, A = root.ZooInventorArt, M = root.ZooMusic, C = root.ZooCrisp, PL = root.ZooPlaces, T = 16, doc = root.document; root.ZooInventorUI = U; if (!R || !A || !A.picture) return;
  let G = null, el = null, shown = '', talking = null, tapped = null, was = 0, chick = null, steps = { x: 0, y: 0, far: 0, side: 0 }, trick = null, idle = 0; const S = () => G.state(), W = R.W, q = s => el.querySelector(s), calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), wait = ms => new Promise(r => root.setTimeout(r, ms));
  const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, button = (cls, text, f) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
  U.name = () => shown || 'the inventor'; U.fill = text => R.fill(String(text), { i: U.name() }); const Name = () => { const n = U.name(); return n.charAt(0).toUpperCase() + n.slice(1); };
  const ready = () => !!G && !!S() && !!S().inventor && !G.away(), now = () => ready() ? R.now(S(), G.now()) : null, fox = () => ready() ? R.fox(S()) : null, foxName = () => { const a = fox(); return a && a.name || 'the fennec'; };
  U.sync = function (j){ if (j && typeof j.inventor === 'string') shown = j.inventor.slice(0, 24); key = ''; };

  // ---------- in the yard ----------
  // a free place by the path, off anything of hers. Worked out again only when something was moved or somebody else has come
  let key = '', here = null, spot = null; const LIKES = { him: [7, 13], fox: [7, 14], plane: [7, 14], chick: [7, 14] }; // left of the well, whose roof is tall
  function free(lx, ly){
    const s = S(), m = PL.mapOf('yard'), taken = new Set(); for (const p of PL.outAt(s, 'yard')) for (const [a, b] of PL.tiles(PL.BY_OUT[p.item] || { w: 1, h: 1 }, p.x, p.y)) taken.add(a + ',' + b); let best = null, bd = 1e9;
    for (let y = 9; y < m.h - 3; y++) for (let x = 2; x < m.w - 3; x++){ const d = Math.hypot(x - lx, y - ly); if (d >= bd || m.solid(x, y) || m.over.has(x + ',' + y) || taken.has(x + ',' + y) || m.water && m.water.some && m.water.some(w => w[0] === x && w[1] === y)) continue; bd = d; best = { x: (x + 0.5) * T, y: (y + 0.85) * T }; } return best || { x: lx * T, y: ly * T };
  }
  function look(){ const k = Math.floor(G.now() / 3e4) + '|' + S().inventor.n + '|' + S().inventor.drops + '|' + S().outdoor.placed.length; if (k === key) return; key = k; here = now(); spot = here ? free(...LIKES[R.who(here)]) : null; if (!here || R.who(here) !== 'chick') chick = null; }
  let bang = null; const mark = () => { if (!bang){ bang = doc.createElement('canvas'); bang.width = bang.height = 9; const g = bang.getContext('2d'); g.fillStyle = '#4f76b5'; ['..hhhh...', '.hh..hh..', '.....hh..', '....hh...', '...hh....', '...hh....', '.........', '...hh....', '...hh....'].forEach((r, y) => [...r].forEach((c, i) => { if (c === 'h') g.fillRect(i, y, 1, 1); })); } return bang; };
  const kit = () => root.ZooWorldArt.kit, ART = {
    plane(g){ const { poly, solid, stroke, shadow } = kit(); shadow(g, 0, 1, 9, 2.6); solid(g, poly([[-10, -4], [10, -7.6], [-3, -0.6]]), '#fffaf0', '#8a93b0', 0.6); solid(g, poly([[-3, -0.6], [10, -7.6], [0.4, 1]]), '#d5dcec', '#8a93b0', 0.5); stroke(g, '#4f76b5', 0.5, () => { g.moveTo(-6, -3.6); g.lineTo(2, -5); }); },
    chick(g, k){ const { ell, solid, stroke, poly, shadow } = kit(); shadow(g, 0, 0.6, 5, 1.8); const s = k ? 1.4 : -1.4; stroke(g, '#c9803c', 0.8, () => { g.moveTo(-1, -2); g.lineTo(-1 + s, 0); g.moveTo(1.2, -2); g.lineTo(1.2 - s, 0); }); ell(g, 0, -4.4, 4.4, 3.7, '#a8703a'); ell(g, 0, -4.4, 3.8, 3.1, '#ffd35a'); ell(g, 2.4, -7.8, 2.8, 2.6, '#a8703a'); ell(g, 2.4, -7.8, 2.2, 2, '#ffe07a'); solid(g, poly([[4.4, -8.4], [7, -7.4], [4.4, -6.8]]), '#ff8f5a', '#a8542c', 0.4); ell(g, 3.2, -8.3, 0.55, 0.65, '#3a2630'); stroke(g, '#aab6c8', 1, () => { g.moveTo(-3.6, -5); g.lineTo(-6, -5.6); }); const r = k ? 2 : 0.8; ell(g, -6.6, -5.6 - r, 1, r, '#aab6c8'); ell(g, -6.6, -5.6 + r, 1, r, '#aab6c8'); },
  };
  const put = (g, k, x, y, f, flip) => { g.save(); g.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2); if (flip) g.scale(-1, 1); g.drawImage(C.kept('inv:' + k, 32, 28, h => { h.translate(16, 22); f(h); }), -16, -22); g.restore(); };
  // the wind-up chick: round and round, a little faster than one can think
  function run(dt, t){ if (!chick) chick = { x: spot.x, y: spot.y, tx: spot.x, ty: spot.y, n: 0 }; const d = Math.hypot(chick.tx - chick.x, chick.ty - chick.y), v = calm() ? 14 : 34; if (d < 2){ chick.n++; const a = chick.n * 2.4, f = free((spot.x + Math.cos(a) * 58) / T, (spot.y + Math.sin(a) * 30) / T); chick.tx = f.x; chick.ty = f.y; return; } chick.face = chick.tx < chick.x ? -1 : 1; chick.x += (chick.tx - chick.x) / d * Math.min(d, v * dt); chick.y += (chick.ty - chick.y) / d * Math.min(d, v * dt); if (Math.floor(t * 4) !== Math.floor((t - dt) * 4) && inSight(chick.x, chick.y) && !G.open()) M.sfx('tick', 0.18); }
  const inSight = (x, y) => Math.hypot(x - G.me.x, y - G.me.y) < 110;
  U.things = function (list, g, view, t){
    if (!ready()) return; const dt = Math.min(0.1, Math.max(0, t - was)); was = t; leg(list, g, view, t, dt); if (view !== 'yard') return; look(); if (!here || !spot || talking && talking.gone) return; const who = R.who(here), say = (x, y) => { if (!talking) root.ZooNeeds.cloud(g, mark(), x, y + (calm() ? 0 : Math.sin(t * 3) * 1.2)); };
    if (who === 'chick'){ run(dt, t); const c = chick; list.push({ y: c.y, f(){ put(g, 'chick' + (Math.floor(t * 10) % 2), c.x, c.y, h => ART.chick(h, Math.floor(t * 10) % 2), c.face < 0); say(c.x + 3, c.y - 18); } }); return; }
    list.push({ y: spot.y, f(){ const { x, y } = spot;
      if (who === 'plane'){ put(g, 'plane', x, y, ART.plane); say(x + 3, y - 16); }
      else if (who === 'fox'){ const gs = genes(), im = root.ZooHD.canvas(gs, 0, 0, { grid: 64, pose: 'front', mood: 'curious', plain: true, blink: t % 3.7 < 0.14 }); g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(x, y, 9, 2.5, 0, 0, 7); g.fill(); root.ZooHD.put(g, im, x - 16, y - 32 * 0.93, 32); say(x + 4, y - 38); }
      else { const near = Math.hypot(G.me.x - x, G.me.y - y) < 50; A.yard(g, x, y, t, { mood: talking ? talking.mood || 'smile' : near ? 'beam' : ['calm', 'think', 'focus', 'lost'][Math.floor(t / 7) % 4], pose: talking ? null : near ? 'wave' : ['rest', 'scratch', 'write', 'hips'][Math.floor(t / 7) % 4], flip: G.me.x < x }); say(x + 5, y - 46); } } });
  };
  let kit3 = null; const genes = () => kit3 || (kit3 = Object.assign(Z.speciesGenes('fennec', 'inventor:' + S().created), { leg: 'three' }));
  U.tap = function (wx, wy, view){
    if (!ready() || talking || view !== 'yard') return false; look(); if (!here || !spot) return played(wx, wy, view); const p = chick || spot, tall = R.who(here) === 'him' ? 18 : 8; if (Math.hypot(wx - p.x, (wy - (p.y - tall)) * (tall > 10 ? 0.7 : 1)) > 17) return played(wx, wy, view);
    M.sfx('tap'); const v = here; G.walkTo(p.x + (G.me.x < p.x ? -15 : 15), p.y + 3, () => begin(v)); return true;
  };
  // his machines do what they do when she taps them
  function played(wx, wy, view){ for (const p of S().outdoor.placed){ if (p.at !== view || !DOES[p.item]) continue; const d = PL.BY_OUT[p.item], x = (p.x + d.w / 2) * T, y = (p.y + 1) * T; if (Math.abs(wx - x) > d.w * 8 || wy > y || wy < y - 30) continue; const n = (played.n = (played.n || 0) + 1); DOES[p.item](n); return true; } return false; }
  const DOES = U.DOES = { teapourer: n => { M.sfx('pour'); G.toast(['One glass, and one for the table.', 'It is hot, sweet, and mostly in the glass.', 'It bows. That was not planned.'][n % 3]); }, scratcher: () => { M.sfx('groom'); G.toast('It finds the exact place. How does it know?'); }, rainorgan: () => M.sfx('gutters'), sunjar: () => { M.sfx('shine'); G.toast('About half past four, in there.'); }, jasmine: () => { M.sfx('leaves'); G.toast('You smell it before you see it.'); } };

  // ---------- the leg on the map ----------
  function leg(list, g, view, t, dt){
    const a = fox(), p = a && G.pets.get(a.id); if (!p || p.where !== view){ steps.far = 0; trick = null; return; } const on = R.wears(S()), d = Math.hypot(p.x - steps.x, p.y - steps.y), awake = !(p.act && p.act.k === 'sleep'), quiet = G.open() || G.deco() || talking; steps.x = p.x; steps.y = p.y;
    if (d > 0.01 && d < 8){ idle = 0; steps.far += d; if (steps.far > 11){ steps.far = 0; if (on && !quiet && inSight(p.x, p.y)) M.sfx('legstep', 0.3); } } else idle += dt;
    if (!on || !awake){ trick = null; return; }
    if (!trick && !quiet && idle > 3 && inSight(p.x, p.y)){ trick = { t: 0, wait: 0, n: (trick0 = (trick0 * 31 + 17) % 101) }; trick.wait = 14 + trick.n % 30; } if (!trick) return;
    if (d > 0.01 && trick.t < trick.wait) return; trick.t += dt; const u = trick.t - trick.wait; if (u < 0) return; if (u - dt < 0 && !quiet) M.sfx({ lamp: 'leglamp', notes: 'legnotes', bubbles: 'bubble' }[S().inventor.trick] || 'leglamp', 0.6); if (u > 4.5){ trick = null; idle = -20; return; }
    list.push({ y: p.y + 0.2, f: () => U.trick(g, S().inventor.trick, p.x + (p.face < 0 ? 7 : -7), p.y - 5, u) });
  }
  let trick0 = 7;
  // k: lamp, notes or bubbles, from the shin at x, y, u seconds in
  U.trick = function (g, k, x, y, u){
    const { ell, stroke } = kit(), fade = Math.min(1, u * 2, (4.5 - u) * 1.5), still = calm(); g.save(); if (fade <= 0) return g.restore();
    if (k === 'notes'){ for (let i = 0; i < 4; i++){ const q = u - i * 0.32; if (q < 0) continue; const up = still ? 14 : Math.min(26, q * 9), X = x + (i - 1.5) * 7 + (still ? 0 : Math.sin(q * 2 + i) * 2), Y = y - 6 - up - i * 2; g.globalAlpha = Math.max(0, Math.min(1, 3.6 - q)); const c = ['#4f76b5', '#d1637c', '#3f8f7a', '#b9792e'][i]; ell(g, X, Y, 1.7, 1.3, c, -0.4); stroke(g, c, 0.7, () => { g.moveTo(X + 1.5, Y); g.lineTo(X + 1.5, Y - 5); g.lineTo(X + 3.4, Y - 4); }); } }
    else if (k === 'bubbles'){ for (let i = 0; i < 7; i++){ const q = u - i * 0.36; if (q < 0 || q > 2.6) continue; const X = x + Math.sin(i * 2.3) * 5 + (still ? 0 : Math.sin(q * 2.4 + i) * 3), Y = y - q * 13, r = 1.4 + (i % 3) * 0.7 + q * 0.3; g.globalAlpha = 0.85 * Math.min(1, (2.6 - q) * 3); stroke(g, '#8fc6e6', 0.6, () => g.arc(X, Y, r, 0, 7)); ell(g, X - r * 0.35, Y - r * 0.35, r * 0.28, r * 0.28, '#ffffff'); } }
    else { for (let i = 0; i < 4; i++){ g.globalAlpha = 0.13 * fade; ell(g, x, y + 2, 17 - i * 4, 8 - i * 1.8, '#ffd76a'); } g.globalAlpha = fade; ell(g, x, y, 1.3, 1.3, '#fff6cc'); }
    g.restore();
  };

  // ---------- the box he speaks in ----------
  function box(){
    if (el) return; el = make('div'); el.id = 'inv'; el.hidden = true; el.innerHTML = '<div class="dy-box" role="dialog" aria-modal="true" aria-label="Talking"><span class="iv-face" aria-hidden="true"></span><b class="dy-who"></b><button class="x dy-x" type="button" aria-label="Leave">&times;</button><div class="dy-in"></div><p class="dy-say" aria-live="polite"></p><div class="dy-asks"></div><button class="dy-next" type="button" aria-label="Go on">&#9662;</button></div>';
    doc.body.appendChild(el); q('.dy-x').onclick = e => { e.stopPropagation(); U.close(); }; el.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.dy-asks, .dy-x')) onward(); });
    root.addEventListener('keydown', e => { if (!talking || root.ZooScenes && root.ZooScenes.active()) return; if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); U.close(); } else if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('.dy-asks'))){ e.preventDefault(); onward(); } }, true);
  }
  function onward(){ const s = q('.dy-say').zooSays; if (s && !s.gone) return s.end(); if (tapped){ const f = tapped; tapped = null; M.sfx('tap'); f(true); } }
  const next = me => new Promise(r => { tapped = r; me.stop = () => { tapped = null; r(false); }; q('.dy-next').hidden = false; }), over = me => talking !== me;
  function face(who, mood, a){ const k = who + mood + (a ? a.id + '|' + a.stage + a.genes.leg : ''); if (el.look === k) return; el.look = k; const f = q('.iv-face'); if (who === 'i') f.replaceChildren(A.face(mood, 104)); else if (a) f.replaceChildren(G.pic(a.genes, a.stage, 92)); else f.replaceChildren(); q('.dy-box').classList.toggle('faced', !!(who === 'i' || a)); }
  async function line(me, [who, text, mood]){
    const a = who === 'f' ? fox() : who === 'a' ? S().animals.find(x => x.id === me.a) : null; text = U.fill(text); if (who === 'i'){ me.mood = mood || me.base; } const name = who === 'i' ? Name() : a ? a.name || (who === 'f' ? 'The fennec' : 'The ' + Z.kindName(a).toLowerCase()) : '';
    q('.dy-who').textContent = name; q('.dy-who').hidden = !name; q('.dy-box').classList.toggle('told', !name); q('.dy-asks').replaceChildren(); q('.dy-in').replaceChildren(); face(name ? who : 'n', who === 'i' ? me.mood : '', a);
    if (root.ZooChat) root.ZooChat.say(q('.dy-say'), text, who === 'i' ? 'inventor' : a || 'tell'); else q('.dy-say').textContent = text; return next(me);
  }
  const lines = async (me, l) => { for (const x of l || []) if (!await line(me, x) || over(me)) return false; return true; };
  function ask(me, v){ q('.dy-next').hidden = true; return new Promise(r => { me.stop = () => r(null); q('.dy-asks').replaceChildren(...v.ask.map((t, i) => { const b = button('btn', U.fill(t), () => { M.sfx('tap'); r({ c: i }); }); if (v.pick === 'paint') b.prepend(swatch(Object.keys(W.PAINTS)[i])); return b; })); }); }
  const swatch = p => { const [h, s, l] = root.ZooHD.PAINT[p], e = make('i', 'iv-paint'); e.style.background = `hsl(${h} ${s}% ${l}%)`; return e; };
  const picture = (o, px) => o.kind === 'decor' ? root.ZooBuildArt.icon(o.id, px) : C.fit(root.ZooThings.picture(o.id), px), called = o => o.kind === 'decor' ? Z.BY_DECOR[o.id].name : PL.BY_OUT[o.id].name;
  async function gift(me, o, hearts){ face('n', ''); q('.dy-who').hidden = true; q('.dy-box').classList.add('told'); q('.dy-asks').replaceChildren(); q('.dy-in').replaceChildren(picture(o, 96)); M.sfx('stars'); const s = q('.dy-say'); if (s.zooSays) s.zooSays.end(); s.textContent = called(o) + (hearts ? ', and ' + hearts + ' hearts' : '') + '. ' + (o.kind === 'decor' ? 'It is in your things, for the house.' : 'It can stand outdoors.'); return next(me); }
  function end(me){ if (over(me)) return; talking = null; tapped = null; el.hidden = true; doc.body.classList.remove('days-on'); if (root.ZooChat) root.ZooChat.hush(); key = ''; }
  U.active = () => !!talking; U.close = function (){ const me = talking; if (!me) return; const f = me.stop; end(me); if (f) f(); };
  const act = async a => { for (let i = 0; i < 20 && G.busy(); i++) await wait(100); return G.act(Object.assign({ type: 'inventor' }, a), true); };
  function start(v){ box(); G.close(); const me = talking = { a: v.a, base: v.face || 'smile', mood: v.face || 'smile', stop: null }; el.look = ''; el.hidden = false; doc.body.classList.add('days-on'); return me; }

  async function begin(v0){
    const me0 = talking = { gone: v0.who === 'fox' }; let r = null; try { r = await act({ do: 'open' }); } finally { if (talking === me0) talking = null; } if (!r) return; key = '';
    if (r.join){ G.close(); return G.pet(r.join); } let v = r.view; if (v.letter) return letter(v.id, true); if (v0.who === 'chick') M.sfx('caught'); const me = start(v);
    while (v && !over(me)){
      if (!await lines(me, v.say)) return end(me); if (!v.ask.length) break; const c = await ask(me, v); if (!c || over(me)) return end(me); q('.dy-asks').replaceChildren(); el.hidden = true;
      const x = await act({ do: 'answer', c: c.c }); if (over(me)) return; el.hidden = false; if (!x) return end(me); if (x.a) me.a = x.a; if (!await lines(me, x.reply)) return end(me); if (x.film){ await U.event({ scene: x.film }); if (over(me)) return; } if (x.got && !await gift(me, x.got, x.hearts) || over(me)) return end(me); if (!x.got && x.hearts) M.sfx('coin'); if (!await lines(me, x.after)) return end(me); v = x.next || null;
    }
    end(me);
  }
  U.onward = onward; // for the tests
  U.begin = () => { look(); if (here && !talking) return begin(here); };

  // ---------- films ----------
  U.event = async function (e){ const F = root.ZooInventorFilms; if (!F || !F.NAMES[e.scene]) return; const m = S().inventor, f = fox(), others = S().animals.filter(a => a.alive && a !== f).slice(0, 5); const shown_ = el && !el.hidden; if (shown_) el.hidden = true; await G.scene(F.make(e.scene, { name: Name(), low: U.name(), fox: f ? { name: f.name, genes: f.genes, stage: f.stage } : null, paint: m.paint || 'brass', others: others.map(a => ({ genes: a.genes, stage: a.stage })) })); if (shown_ && talking) el.hidden = false; };

  // ---------- his page ----------
  const X = '<button class="x" data-close aria-label="Close">&times;</button>', head = t => `<div class="head"><h2>${G.esc(t)}</h2>${X}</div>`;
  function letter(id, fresh){ const v = W.VISITS.find(x => x.id === id), t = R.view(S(), v).letter, p = G.sheet(head(t.title) + '<div class="iv-letter"></div><div class="chips"></div>', 'inventor-letter'), b = p.querySelector('.iv-letter'); M.sfx('paper'); for (const l of t.text) b.append(make('p', '', U.fill(l))); b.append(make('p', 'iv-sign', Name())); p.querySelector('.chips').append(button('btn primary', fresh ? 'Fold it up again' : 'Back', () => fresh ? G.close() : U.panel())); }
  const row = (name, text, f, pic) => { const b = button('row', '', f), t = make('span', 't'); t.append(make('b', '', name), make('span', '', text)); if (pic) b.append(pic); b.append(t); return b; };
  U.panel = function (){
    if (!ready()) return; const m = S().inventor, w = R.along(S(), G.now()), v = now(), p = G.sheet(head(Name()) + '<div class="iv-top"></div><div class="list"></div>', 'inventor'), top = p.querySelector('.iv-top'), l = p.querySelector('.list'), a = fox();
    top.append(A.face(v ? 'beam' : 'calm', 120), make('p', '', w ? w.text : 'He mends things.')); if (v) top.append(button('btn primary', v.who === 'fox' ? 'Go and look' : v.letter ? 'Pick it up' : 'Go and say hello', () => { G.close(); if (G.view() !== 'yard') G.go('yard'); look(); if (spot) G.walkTo(spot.x - 16, spot.y + 4, () => begin(here)); }));
    if (a && m.size >= 0) l.append(row(R.fill('{f}\u2019s leg', { f: foxName() }), R.wears(S()) ? 'Its paint, its trick, on and off' : 'On three today', () => legPanel(), G.pic(a.genes, a.stage, 52)));
    if (m.asked) l.append(row(W.TONES[m.tone || 'later'][0], W.TONES[m.tone || 'later'][1], tonePanel)); for (const x of m.letters.slice().reverse()){ const v_ = W.VISITS.find(q_ => q_.id === x.id); if (v_) l.append(row(v_.title, 'A paper plane', () => letter(x.id))); }
  };
  // how he comes by is hers to say, whenever she likes
  function tonePanel(){ const p = G.sheet(head('Him and you') + '<p>It is yours to say, and yours to change. Nothing else changes with it.</p><div class="list"></div>', 'inventor-tone'), l = p.querySelector('.list'), t = S().inventor.tone || 'later'; for (const k of Object.keys(W.TONES)){ const b = row(W.TONES[k][0], W.TONES[k][1], async () => { if (await act({ do: 'tone', tone: k })){ M.sfx('tap'); tonePanel(); } }); b.classList.toggle('on', k === t); b.setAttribute('aria-pressed', String(k === t)); l.append(b); } }
  function legPanel(){
    const a = fox(), m = S().inventor; if (!a || m.size < 0) return; const on = R.wears(S()), p = G.sheet(head(R.fill('{f}\u2019s leg', { f: foxName() })) + '<div class="iv-top"></div><div class="chips"></div><h3>Paint</h3><div class="chips"></div><h3>What is in the shin</h3><div class="chips"></div>', 'inventor-leg'), [c0, c1, c2] = p.querySelectorAll('.chips');
    p.querySelector('.iv-top').append(G.pic(a.genes, a.stage, 132), make('p', '', R.fill(W.LEG_LINES[on ? 'on' : 'off'], { f: foxName() }))); const go = x => async () => { if (await act(Object.assign({ do: 'leg' }, x))){ M.sfx(x.on != null ? 'ratchet' : 'tap'); legPanel(); } };
    c0.append(button('btn primary', on ? 'Take it off for now' : 'Put it on', go({ on: !on }))); for (const k of Object.keys(W.PAINTS)){ const b = button('btn' + (m.paint === k ? ' on' : ''), { brass: 'Brass', sea: 'Sea', poppy: 'Poppy' }[k], go({ paint: k })); b.prepend(swatch(k)); c1.append(b); } for (const k of Object.keys(W.TRICKS)) c2.append(button('btn' + (m.trick === k ? ' on' : ''), W.TRICKS[k][0], go({ trick: k })));
  }
  // on the fennec's own sheet, under About (zoo/card.js)
  U.card = function (a){ const f = fox(); if (!f || f.id !== a.id || S().inventor.size < 0) return null; const d = make('div', 'tale'), on = R.wears(S()); d.append(make('b', '', on ? 'A leg of its own' : 'On three today'), make('p', '', R.fill(W.LEG_LINES[on ? 'on' : 'off'], { f: foxName() }))); d.append(button('btn sm', 'The leg', legPanel)); return d; };
  U.attach = function (tools){ G = tools; G.PANELS.inventor = () => U.panel(); };
})(typeof self !== 'undefined' ? self : this);
