// The monkey's side story on the zoo's page: the clues (it bolts), the pacing, what the keeper thinks, the panels and the films.
// zoo/monkey.js has the rules, the server keeps them. zoo/game.js calls attach() once, tick() every frame, card() on an animal's page,
// event() for a film, and asks face() how the monkey looks. A path to discover: until she has seen it bolt there is nothing to see here.
(function (root){
  'use strict';
  const V = {}, Z = root.ZooSim, T = Z.Tale, $ = s => document.querySelector(s), calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  let H = null, run = null, idle = 0, due = 0, thinkT = 0, told = {}, pace = null, films = false, risen = 1.2;
  const S = () => H.state(), m = () => S().monkey, hero = () => T.hero(S()), nm = () => { const a = hero(); return a && a.name || 'the monkey'; }, Nm = () => { const n = nm(); return n[0].toUpperCase() + n.slice(1); };
  const ok = a => !a.sick, /* a hungry or a sad one has its secrets too: only a cold keeps the story waiting */ live = () => !!(H && S() && S().monkey && !H.away());

  V.attach = function (hooks){
    H = hooks; H.PANELS.monkey = again => V.panel(again);
    const HD = root.ZooHD, plain = HD && HD.moodOf; if (plain) HD.moodOf = (a, asleep) => { const m = plain(a, asleep), f = V.face(a); return f ? Object.assign(m, { mood: f }) : m; }; // on the map, on its card, everywhere
    root.ZooMonkStage.init({ state: S, act: H.act, busy: H.busy, toast: H.toast, close: H.close, resume: () => H.placeTune(), done: () => { if (live() && hero()) V.panel(); } });
  };

  // ---------- what the keeper thinks, in a bubble at the bottom ----------
  let bubble = null;
  function think(text, secs = 5.5){ if (!bubble){ bubble = document.createElement('div'); bubble.className = 'tale-think home-only'; bubble.setAttribute('role', 'status'); document.body.appendChild(bubble); } bubble.replaceChildren(Object.assign(document.createElement('i'), { textContent: '\u{1F4AD}' }), Object.assign(document.createElement('span'), { textContent: text })); bubble.hidden = false; if (root.ZooChat) root.ZooChat.say(bubble.lastChild, text, 'keeper'); thinkT = secs; }
  V.thought = () => bubble && !bubble.hidden ? bubble.textContent : '';
  const THINK = [() => 'Huh. Where is ' + nm() + ' off to in such a hurry?', () => 'Again? Something\u2019s not right with ' + nm() + '.', () => 'Something\u2019s really not right with ' + nm() + '. It ran into the house...'];

  // ---------- every frame ----------
  V.tick = function (dt, t){
    if (thinkT > 0 && (thinkT -= dt) <= 0) bubble.hidden = true;
    if (!live() || S().first && S().first.on){ letGo(); return; }
    if (!m().grew && T.ready(S()) && !H.open() && !H.busy() && (risen -= dt) <= 0){ risen = 8; H.act({ type: 'monkey', do: 'rise' }, true); return; } // the first time she opens her zoo with the story in it
    const a = hero(); if (!a){ letGo(); return; } const p = H.pets.get(a.id);
    if (run){ if (run.p !== p || H.view() !== run.view) return letGo(); return step(a, p, dt, t); }
    idle = H.open() || H.deco() ? 0 : idle + dt;
    if (T.clueDue(S(), H.now()) && ok(a)){ due += dt; if (idle > 5) begin(a, p); return; } due = 0;
    if (m().phase === 'pace' && p && p.where === H.view() && ok(a)) pacing(a, p, dt, t); else if (pace) letGo();
  };
  const cam = () => H.cam(), onScreen = p => { const c = cam(); return p.x > c.x + 14 && p.x < c.x + c.w - 14 && p.y > c.y + 66 && p.y < c.y + c.h - 12; };
  function letGo(){ for (const q of [run, pace]) if (q && q.p){ q.p.held = false; q.p.going = false; q.p.act = null; q.p.path = null; q.p.wait = 1; if (q.was) q.p.where = q.was; const h = q.home || q.back; if (h){ q.p.x = h[0]; q.p.y = h[1]; } } run = null; pace = null; }
  const hold = p => { p.held = true; p.act = null; p.path = null; p.wait = 1; };
  function begin(a, p){
    if (!p) return; const v = H.view(), c = cam();
    if (p.where === v && onScreen(p)){ hold(p); p.going = false; run = { p, view: v, k: 'alert', t: 0, home: [p.x, p.y], side: p.x - c.x < c.w / 2 ? -1 : 1 }; H.sfx('shiver'); return; }
    // it is somewhere else: after a while it runs straight through whatever she is looking at
    if (due > 14 && H.outdoor(v)){ hold(p); const side = Math.random() < 0.5 ? -1 : 1, was = p.where, home = [p.x, p.y]; p.where = v; p.x = side > 0 ? c.x - 24 : c.x + c.w + 24; p.y = Math.max(c.y + 60, Math.min(c.y + c.h - 70, H.me.y + 14)); run = { p, view: v, k: 'through', t: 0, side, was, home: null, back: home }; }
  }
  function step(a, p, dt, t){
    const c = cam(); run.t += dt; hold(p);
    if (run.k === 'alert'){ p.going = false; p.jig = calm() ? 0 : Math.sin(t * 46) * 1; if (run.t > 1.3){ p.jig = 0; run.k = 'bolt'; run.t = 0; H.sfx('play'); } return; }
    if (run.k === 'bolt'){ p.going = true; p.face = run.side; p.x += run.side * 128 * dt; if (p.x < c.x - 30 || p.x > c.x + c.w + 30 || run.t > 6){ run.k = 'gone'; run.t = 0; seen(a); } return; }
    if (run.k === 'through'){ p.going = true; p.face = run.side; p.x += run.side * 118 * dt; if (run.t > 0.4 && (p.x < c.x - 30 || p.x > c.x + c.w + 30) || run.t > 9){ letGo(); seen(a); } return; }
    if (run.k === 'gone'){ p.going = false; p.x = run.home[0] + run.side * 9999; if (run.t > 3.4){ run.k = 'back'; run.t = 0; p.x = run.side < 0 ? c.x - 22 : c.x + c.w + 22; p.y = run.home[1]; } return; }
    // and strolls back as if nothing had happened
    p.going = true; p.face = -run.side; p.x += -run.side * 30 * dt; if ((run.home[0] - p.x) * -run.side <= 0 || run.t > 16){ p.x = run.home[0]; run.home = null; letGo(); }
  }
  async function seen(a){ const n = m().clues; if (n < THINK.length) think(THINK[n]()); idle = 0; due = 0; await H.act({ type: 'monkey', do: 'clue' }, true); }
  // up and down the same few boards: a clear stretch of floor, with as few others in front of it as can be
  function boards(a, p){
    let best = null; const free = (x, y) => H.walkable(Math.floor(x / 16), Math.floor(y / 16));
    for (let i = 0; i < 40; i++){ const s = i ? H.randomSpot(a.where, a) : p; let x0 = s.x, x1 = s.x; if (!free(s.x, s.y)) continue; while (s.x - x0 < 44 && free(x0 - 18, s.y)) x0 -= 4; while (x1 - x0 < 80 && free(x1 + 18, s.y)) x1 += 4; if (x1 - x0 < 24) continue;
      let v = (x1 - x0) / 20; for (const [id, q] of H.pets) if (id !== a.id && q.where === p.where && q.y > s.y - 14 && q.y < s.y + 34 && q.x > x0 - 20 && q.x < x1 + 20) v -= 2; if (Math.abs(H.me.y - s.y) < 24 && H.me.x > x0 - 16 && H.me.x < x1 + 16) v -= 3; if (!onScreen(s)) v -= 4; if (!best || v > best.v) best = { v, x0, x1, y: s.y }; }
    return best;
  }
  function pacing(a, p, dt, t){
    if (H.open() === 'pet:' + a.id || H.deco()){ if (pace) letGo(); return; }
    if (!pace || pace.p !== p){ const w = boards(a, p); if (!w) return; p.x = (w.x0 + w.x1) / 2; p.y = w.y; pace = { p, x0: w.x0, x1: w.x1, dir: 1, stop: 0 }; }
    hold(p); if (!told.pace && idle > 1.5){ told.pace = true; think(Nm() + ' is very worried. I should go and ask what is up.', 7); }
    if (pace.stop > 0){ pace.stop -= dt; p.going = false; return; }
    p.going = true; p.face = pace.dir; p.x += pace.dir * 36 * dt; if (pace.dir > 0 ? p.x >= pace.x1 : p.x <= pace.x0){ pace.dir *= -1; pace.stop = Math.random() < 0.4 ? 1.7 : 0.25; }
  }
  // over its head: the exclamation mark, dust, sweat
  V.over = function (g, a, p, t, size){
    if (!live() || !(run && run.p === p || pace && pace.p === p)) return; const x = Math.round(p.x), y = Math.round(p.y), q = (c, u, v, w, h) => { g.fillStyle = c; g.fillRect(u, v, w, h); };
    if (run && (run.k === 'alert' || run.k === 'bolt' || run.k === 'through')){ const up = run.k === 'alert' && !calm() ? Math.max(0, 1 - run.t * 5) * 8 : 0, X = x - 2, Y = y - size - 9 - up; q('#fff8ea', X - 2, Y - 2, 8, 17); q('#3a1626', X - 1, Y - 1, 6, 10); q('#3a1626', X - 1, Y + 9, 6, 5); q('#ff4d5e', X, Y, 4, 8); q('#ff4d5e', X, Y + 10, 4, 3); q('#ffd0d6', X + 0.5, Y + 0.5, 1, 5); }
    if (run && run.k !== 'alert' && p.going && !calm()) for (let i = 0; i < 4; i++){ const k = (t * 3 + i / 4) % 1; g.globalAlpha = 0.6 * (1 - k); q('#e9dcc4', x - p.face * (8 + k * 22), y - 2 - k * 7 + (i % 2) * 2, 3, 2); g.globalAlpha = 1; }
    if (run && run.k === 'back' && Math.floor(t * 1.4) % 3){ const Y = y - size - 6 + (calm() ? 0 : Math.sin(t * 4) * 2); q('#4a3540', x + p.face * 12, Y, 1, 6); q('#4a3540', x + p.face * 12 - 2, Y + 5, 3, 2); q('#4a3540', x + p.face * 12 + 1, Y, 2, 1); } // a very innocent whistle
    if (pace) for (let i = 0; i < 3; i++){ const k = calm() ? 0.4 : (t * 1.3 + i / 3) % 1; g.globalAlpha = 1 - k; const X = x + p.face * 7 + (i - 1) * (8 + k * 6), Y = y - size + 5 + k * k * 10 - k * 8; q('#2f7fb8', X - 1, Y - 1, 4, 5); q('#a9e0ff', X - 0.5, Y - 0.5, 3, 4); g.globalAlpha = 1; }
  };
  // how it looks: null leaves it as it is
  V.face = function (a){ if (!live() || !ok(a)) return null; const h = hero(); if (!h || h.id !== a.id) return null; return run ? run.k === 'back' ? 'embarrassed' : 'panic' : m().phase === 'pace' ? 'anxious' : null; };
  V.busy = () => !!run; V.state = () => run && run.k || pace && 'pace' || null;

  // ---------- films ----------
  const film = id => H.scene(root.ZooMonkFilms.make(id, { keeper: H.keeper(), monkey: hero() ? Object.assign({ from: m().from }, hero()) : { name: '', genes: Z.speciesGenes('monkey', 'film') } }));
  V.event = async function (e){ if (!root.ZooMonkFilms.NAMES[e.scene]) return; if (bubble) bubble.hidden = true; await film(e.scene); films = e.scene !== 'grown'; };
  // after the films of an action: the panel, with what to do now
  V.after = function (){ if (!films) return; films = false; if (live() && hero() && !root.ZooMonkStage.active()) V.panel(); };

  // ---------- the afterglow ----------
  // after the trip the zoo looks odd for a while (zoo/monkey-trip.js). Looks only. She can end it at once, or have it back whenever she likes
  let back = 0, enough = 0; const strength = () => { if (!live() || !hero()) return 0; const n = H.now(), o = Math.max(back, m().odd > enough ? m().odd : 0); return o ? T.oddness({ monkey: { odd: o } }, n) : 0; };
  V.oddness = strength;
  const tops = {}; function topOf(a, pic){ const key = a.id + '.' + a.stage; if (tops[key] != null) return tops[key]; let v = 0.1; try { const w = pic.width, h = pic.height, d = pic.getContext('2d').getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40){ v = Math.floor(i / 4 / w) / h; break; } tops[key] = v; } catch (e) { /* no picture yet */ } return v; } // where the top of its head is
  V.odd = function (cv, cam, t){ const k = strength(); if (!k || !root.ZooMonkTrip) return; const v = H.view(), pets = []; for (const [id, p] of H.pets) if (p.where === v){ const a = S().animals.find(q => q.id === id); if (a && a.alive) { const L = root.ZooLiving, q = L && L.pose ? L.pose(a, p, t) : null; if (q && q.fr === 4 || p.held) continue; const size = [32, 38, 43][a.stage] || 32, on = q && q.still; pets.push({ x: p.x + (on ? q.dx : 0), y: p.y + (on ? q.dy : 0) - size * (0.93 - topOf(a, p.pic)), id }); } }
    root.ZooMonkTrip.odd(cv, cam, k, { t, view: v, pets, spots: () => { const l = []; if (H.outdoor(v)) for (let i = 0; i < 9; i++){ const q = H.randomSpot(v, hero()); if (q && !l.some(o => Math.hypot(o[0] - q.x, o[1] - q.y) < 40)) l.push([q.x, q.y]); } return l; }, say: text => { if (!H.open() && root.ZooChat && root.ZooChat.mutter) root.ZooChat.mutter('flower', text, 0.5); } }); };
  function afterglow(p){ if (m().trip < 2) return; const on = strength() > 0, d = node('div', 'tale'); d.append(node('b', '', on ? 'The zoo looks a little odd' : 'The afterglow'), node('p', '', on ? 'Everything the way ' + nm() + ' sees it, until teatime. It is only looks, and it goes by itself.' : 'See the zoo through ' + nm() + '\u2019s eyes again for a while. It is only looks.')); d.append(btn(on ? 'That is enough colours' : 'Colours, please', () => { if (on){ back = 0; enough = H.now(); } else { back = H.now(); root.ZooMonkTrip && root.ZooMonkTrip.forget(); } H.sfx('open'); if (on) V.panel(); else H.close(); }, 'sm')); p.append(d); }

  // ---------- on its card ----------
  const node = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const btn = (text, f, cls = '') => { const b = node('button', 'btn ' + cls, text); b.type = 'button'; b.onclick = f; return b; };
  const face = mood => { root.ZooMonkArt.cast(hero()); return root.ZooMonkStage.face('hero', mood, 96); };
  // {el, now: it belongs to the first look, not to About}, or null (zoo/card.js puts it there)
  V.card = function (a){
    if (!live()) return null; const h = hero(); if (!h || h.id !== a.id || !T.since(S(), 'clue') || m().phase === 'clue' && !m().clues) return null;
    const k = m().phase, box = node('div', 'tale'), txt = { clue: ['Something\u2019s not right with ' + nm() + '.', 'It keeps looking at the door. When you ask, it says \u201CWhat door?\u201D'], pace: [Nm() + ' is very worried.', 'It has been walking up and down since before it was light.'], debt: ['Three Ethereum', 'There is a debt to pay, one odd job at a time. The people it is owed to are very polite, and they have guns.'], why: ['The debt is paid', 'But why does ' + nm() + ' do it? It is sitting on the step, behind a door it brought itself.'], help: ['Other ways up', 'There is a swing behind the big tree. ' + Nm() + ' has asked how high.'], test: ['One last invitation', 'A card came under the door. It smells of cigars.'], done: ['Drums on Thursdays', Nm() + ' waters the fig every morning. The games are still here whenever you like.'] }[k];
    box.append(node('b', '', txt[0]), node('p', '', txt[1])); if (k === 'pace') box.append(btn('What\u2019s up, ' + nm() + '?', async e => { e.target.disabled = true; H.close(); const r = await H.act({ type: 'monkey', do: 'ask' }, true); if (!r) H.pet(a.id); }, 'primary')); else if (k !== 'clue') box.append(btn('Sit with ' + nm(), () => V.panel(), 'primary'));
    return { el: box, now: k !== 'done' };
  };

  // ---------- the story's own panel ----------
  V.panel = function (){
    if (!live() || !hero()) return; const s = S(), k = m().phase; if (!T.since(s, 'debt')) return H.pet(hero().id);
    const p = H.sheet('<div class="head"><h2></h2><button class="x" data-close aria-label="Close">&times;</button></div>', 'monkey'); p.querySelector('h2').textContent = { debt: 'The debt', why: 'Why, though?', help: 'Other ways up', test: 'One last invitation', done: Nm() + '\u2019s corner' }[k];
    const says = (mood, text, who) => { const d = node('div', 'tale-says'); d.append(who ? root.ZooMonkStage.face(who, mood, 96) : face(mood), node('div', 'bubble', text)); p.append(d); }, act = async (a, quiet = true) => { const r = await H.act(Object.assign({ type: 'monkey' }, a), quiet); if (r && $('#sheet') && !$('#sheet').hidden && H.open() === 'monkey') V.panel(); return r; };
    const game = (id, more) => { const g = T.GAMES[id], b = node('button', 'row'), t = node('span', 't'), n = m().best[id] || 0; b.type = 'button'; const top = m().tops && m().tops[id]; t.append(node('b', '', g.name + (m().dark && m().dark[id] ? ' \u263E' : '')), node('span', '', more + (top ? ' Best: ' + root.ZooMonkStage.digits(top) + '.' : ''))); b.append(t, node('span', 'tick', n ? '\u2605'.repeat(n) + '\u2606'.repeat(3 - n) : '\u25B6\uFE0E')); b.setAttribute('aria-label', g.name + '. ' + more + (n ? ' Best: ' + n + ' of 3 stars.' : '')); b.dataset.game = id; b.onclick = () => { H.sfx('open'); root.ZooMonkStage.play(id); }; if (!T.passable(s, id)) return b;
      const w = node('div', 'tale-game'), sk = btn('Skip', async () => { if (!sk.dataset.sure){ sk.dataset.sure = '1'; sk.textContent = 'Skip it?'; return; } sk.disabled = true; H.sfx('open'); const r = await act({ do: 'pass', game: id }); if (r) H.toast(root.ZooMonkStage.skipped(r)); }, 'sm'); sk.setAttribute('aria-label', 'Skip ' + g.name); w.append(b, sk); return w; };
    const free = t => p.append(node('p', 'muted', t + ' Not your kind of game? Press Skip: the story goes on, and you miss none of it.'));
    const list = (...rows) => { const d = node('div', 'tale-list'); d.append(...rows); p.append(d); }, head = t => p.append(node('h3', '', t)), chips = (...b) => { const d = node('div', 'chips'); d.append(...b); p.append(d); };
    if (k === 'debt'){
      const left = T.left(s), done = m().paid; says(left ? done ? 'hopeful' : 'anxious' : 'proud', left ? m().twiza ? 'They all gave me what they had. I asked when they want it back. They did not understand the question.' : done ? 'It is getting smaller. Gus sent a card. It said well done, and then a date.' : 'I counted it twice. It was the same both times.' : 'That is all of it. It is heavy, for something you cannot see.');
      const bar = node('div', 'tale-pay'), i = node('i'); i.style.width = done / m().owed * 100 + '%'; bar.append(i); p.append(bar, node('p', 'muted', T.eth(done) + ' of ' + T.eth(m().owed) + ' ETH' + (left ? ', ' + T.eth(left) + ' to go' : '. All of it.')));
      if (left){
        head('Odd jobs'); list(game('scoops', 'Stack it, bank it, or get greedy. Up to ' + T.eth(T.wage(3)) + ' ETH.'), game('smoothies', 'A lunch rush, all in your head. ' + Nm() + ' never drinks one. Up to ' + T.eth(T.wage(3)) + ' ETH.'), game('ledger', (m().plays.ledger || 0) < T.PAGES ? 'Audit an armed narwhal. Strikes ' + T.eth(T.STRIKE) + ' ETH off, page ' + ((m().plays.ledger || 0) + 1) + ' of ' + T.PAGES + '.' : 'The books are clean now. Just for fun.')); free('Every round pays, even a bad one.');
        if (!m().twiza && s.animals.some(q => q.alive && q !== hero())){ head('Ask everybody'); p.append(node('p', 'muted', 'When one of them has a job that is too big, they all do it. It is called a twiza. Nobody is paid, and nobody is owed.')); chips(btn('Call a twiza', async e => { e.target.disabled = true; H.sfx('open'); const r = await act({ do: 'twiza' }); if (r){ H.sfx('coin'); H.toast((r.n > 1 ? 'All ' + r.n + ' of them' : 'Somebody') + ' turned out their pockets: +' + T.eth(r.eth) + ' ETH, a button and some fluff.'); } }, 'primary')); }
        const most = T.takes(s); head('Or help out from the hearts jar');
        if (most){ p.append(node('p', 'muted', 'Only if you want to. One heart is ' + T.eth(T.PER_HEART) + ' ETH, and you have ' + s.hearts + ' hearts. ' + Nm() + ' will take ' + most + ' more at most. The rest it wants to earn.'));
          chips(...T.GIVE.filter((n, i, l) => !i || most > l[i - 1]).map(n => { const q = Math.min(n, most), b = btn('\u2764 ' + q, () => { if (b.dataset.sure){ b.disabled = true; H.sfx('coin'); act({ do: 'give', n }); } else { b.dataset.sure = '1'; b.textContent = 'Spend ' + q + ' hearts?'; b.classList.add('primary'); } }); if (s.hearts < q) b.disabled = true; b.setAttribute('aria-label', 'Give ' + q + ' hearts'); return b; }));
        } else p.append(node('p', 'muted', 'You have given plenty. ' + Nm() + ' wants to earn the rest itself.'));
      } else chips(btn('Take it to the back room', e => { e.target.disabled = true; H.sfx('open'); act({ do: 'pay' }); }, 'primary'));
    }
    if (k === 'why'){
      says(['restless', 'lonely', 'touched'][m().talks] || 'calm', ['It is paid. I walked past the laundry twice today. I was not going anywhere.', 'You came back. I had moved the cushion, in case.', 'The door was in the way. I have put it by the shed.'][m().talks]); const L = root.ZooMonkTalk.TALKS; list(...L.map((t, i) => { const d = node('div', 'row'), q = node('span', 't'); q.append(node('b', '', t.name), node('span', '', i < m().talks ? t.done : i === m().talks ? 'Sit on the steps and listen.' : 'Later.')); d.append(q, node('span', 'tick', i < m().talks ? '\u2713' : '')); return d; }));
      chips(btn('Sit down on the step', () => root.ZooMonkTalk.open({ sheet: H.sheet, act: H.act, sfx: H.sfx, name: nm, then: () => { if (m().phase === 'why') V.panel(); } }, m().talks), 'primary'));
    }
    if (k === 'help'){
      const un = T.unlearned(s), th = T.THRILLS.filter(g => m().thrills[g]).length; says(!m().met ? 'curious' : un ? 'relieved' : th ? 'joyful' : 'confused', !m().met ? 'You said that there was a swing. I have been to look at it. I did not go up.' : un ? 'It still comes by. I have started to put the kettle on when it does.' : th ? 'There was nothing under me today, for about a second. It did not cost anything.' : 'We sit. She is good at it. I am getting better.'); if (T.nine(s)) p.append(asked(act));
      head('High up, and nothing under it'); list(game('swing', m().thrills.swing ? 'It went up. It came down. It would like to go again.' : 'Let go of one bar, and catch the next.'), game('bongo', m().thrills.bongo ? 'Everybody looked, and nobody wanted anything for it.' : 'A fire, two drums, and people who came to listen.'), game('bubble', m().thrills.bubble ? 'It held its breath the whole time.' : 'How big can it get before it goes?')); if (!T.thrilled(s)) free('Any ' + ['none', 'one', 'two', 'three'][T.ENOUGH] + ' of these will do, however they go.'); head('And the old way');
      if (!m().met){ p.append(node('p', '', 'There is a turtle two towns over who is good to talk to. She will come, if you write. Allow some time.')); chips(btn('Write to Dr. Slowe', e => { e.target.disabled = true; H.sfx('open'); act({ do: 'slowe' }); }, 'primary')); }
      else slowe(p, game, list, chips, act, un);
    }
    if (k === 'test'){ says('determined', 'It says one hand, on the house. I want to go. I want to stay until it stops, and then I want to come home.'); if (T.nine(s)) p.append(asked(act)); chips(btn('Go with ' + nm(), e => { e.target.disabled = true; H.sfx('open'); act({ do: 'go' }); }, 'primary')); }
    if (k === 'done'){ says('playful', m().films.includes('origin') ? 'The fig has a third leaf. I did not touch it. I only looked.' : 'It is nearly nine. I thought that we might have tea.'); if (T.nine(s)) p.append(asked(act)); if (m().trip === 1) slowe(p, game, list, chips, act, true); }
    if (k === 'test' || k === 'done' || k === 'why'){ if (T.since(s, 'help')){ head('High up'); list(...T.THRILLS.map(g => game(g, m().thrills[g] ? 'Once more.' : 'Not tried yet. It is still there.'))); if (m().met){ head('With Dr. Slowe'); list(game('surf', 'It climbs, and it goes. Stay long enough to see it go.'), ...(m().trip === 2 ? [game('drift', 'Go back in, for a look round.'), game('rewire', 'Look after the paths.')] : [])); if (k !== 'why' && !m().trip) p.append(...odd(act)); } } head('Odd jobs, for fun'); list(game('scoops', 'Table nine still orders nine.'), game('smoothies', 'They still change their minds.'), game('ledger', 'Nana keeps a page for you.')); }
    afterglow(p); if (m().films.length){ head('Watch again'); if (m().tale !== T.TELLING) p.append(node('p', 'muted', 'The story is told anew now, from the first film to the last. Everything you have done is still done.')); chips(...m().films.map(f => btn('\u25B6\uFE0E ' + (root.ZooMonkFilms.NAMES[f] || f), async () => { await film(f); H.placeTune(); V.panel(); }, 'sm'))); }
  };
  // where it all began: the film comes by itself after the last session, and is hers to ask for in every other case
  function asked(act){ const d = node('div', 'tale'); d.append(node('b', '', 'Two taps'), node('p', '', 'Before it answers, ' + nm() + ' taps whatever is under its fingers. Always twice. Dr. Slowe has noticed too.'), btn('Ask about the taps', e => { e.target.disabled = true; H.sfx('open'); act({ do: 'nine' }); }, 'primary')); return d; }
  function slowe(p, game, list, chips, act, un){
    const d = node('div', 'tale-says'); d.append(root.ZooMonkStage.face('slowe', 'calm', 96), node('div', 'bubble', m().trip === 1 ? 'Take as long as you like in there. I\u2019m right here.' : un ? 'You don\u2019t need me now. I\u2019ll set off in the morning, so I\u2019m home by spring.' : 'It climbs for about twenty minutes. Then it goes. We\u2019ll sit here and watch it go.')); p.append(d);
    list(game('surf', un ? 'It climbs, and it goes. Stay long enough to see it go.' : 'A session with Dr. Slowe. ' + Math.min(T.CALM, m().calm) + ' of ' + T.CALM + ' done.'), ...(m().trip ? [game('drift', m().trip === 1 && !m().plays.drift && !m().skips.drift ? 'Step through the odd door together.' : 'Go back in, for a look round.')] : []), ...(T.open(S(), 'rewire') ? [game('rewire', m().trip === 1 ? 'The bottom of everything. Finish what you started.' : 'Look after the paths.')] : [])); if (['surf', 'drift', 'rewire'].some(g => T.passable(S(), g))) p.append(node('p', 'muted', 'A session counts, however it goes. You can skip any of these too.'));
    if (!m().trip) p.append(...odd(act));
  }
  // the other way through: chosen, told plainly what it is, and never needed
  function odd(act){
    const box = node('div', 'tale'); box.append(node('b', '', 'The odd door'), node('p', '', 'Dr. Slowe has another way, if you both want it: one guided trip on LSD, with her sitting beside ' + nm() + ' the whole time. It isn\u2019t gentle, and it goes to the table, and under it. The sessions alone get to the same place.'));
    const b = btn('Open the odd door', () => { box.replaceChildren(node('b', '', 'Are you both sure?'), node('p', '', 'It happens once. There is a film, a wander, and a puzzle at the end. Nothing can go wrong in there. The zoo may look a little odd for a while afterwards.')); const c = node('div', 'chips'); c.append(btn('We are sure', e => { e.target.disabled = true; H.sfx('open'); act({ do: 'trip' }); }, 'primary'), btn('Not today', () => V.panel())); box.append(c); }); box.append(b); return [box];
  }

  // the admin's button: no waiting for clues, and the pacing at once
  V.menu = function (p, admin){ if (!admin) return; const d = node('div', 'chips'); d.append(btn('Monkey story: no waiting', async () => { const r = await H.act({ type: 'monkey', do: 'now' }, true); if (r){ due = 99; told = {}; H.close(); H.toast('The next part of the monkey\u2019s story can start now.'); } }, 'sm')); p.append(d); };
  // on the panel whoever speaks last does it with beeps (chatter.js): Dr. Slowe when she is there, else the monkey
  const silent = V.panel; V.panel = function (...a){
    const St = root.ZooMonkStage, face = St.face, who = []; St.face = (w, ...b) => { who.push(w); return face(w, ...b); }; try { silent(...a); } finally { St.face = face; }
    const l = root.ZooChat && document.querySelectorAll ? [...document.querySelectorAll('#panel .tale-says .bubble')] : [], b = l[l.length - 1]; if (b) root.ZooChat.say(b, b.textContent, who[l.length - 1]);
  };
  root.ZooMonkey = V;
})(typeof self !== 'undefined' ? self : this);
