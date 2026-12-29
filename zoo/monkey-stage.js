// The stage for the games of the monkey's side story: one full-screen canvas of whole dots, a bar at the top, how-to-play, and the
// card at the end. Each game is in monkey-games.js or monkey-thrills.js and only draws and listens; the rules are in zoo/monkey.js.
//   ZooMonkStage.init(hooks)       {state, act, busy, toast, resume, close, done(result)}: once, from monkey-view.js
//   ZooMonkStage.play(id)          how to play the first time, then a round
//   ZooMonkStage.add(id, {how: [three lines], tune, who, make(api)})   make returns {update(dt), draw(g), down/move/up(x, y), key(code, on), aid(), stop()}
// Points (api.points(n)) are for beating her own best. After one star a game can be played after dark: api.hard, faster and with less help.
// A game never costs anything to lose, and a lost round moves the story on too. One that the story waits for can be passed: St.pass. Every time in a row that one goes wrong, api.slips goes up and the game lets a little more pass.
(function (root){
  'use strict';
  const St = {}, games = {}, Z = root.ZooSim, M = root.ZooMusic, X = root.ZooMonkArt, B = X.B, T = Z.Tale, R = Math.round;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), big = () => root.ZooSettings ? root.ZooSettings.big() : 1, wait = ms => new Promise(r => setTimeout(r, ms));
  let H = null, el = null, cv = null, g = null, run = null, raf = 0, W = 290, Hh = 600, q = 4, dpr = 1, starting = false;
  const $ = s => el.querySelector(s), node = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  St.add = (id, def) => { games[id] = Object.assign({ id }, def); }; St.games = games;
  St.active = () => !!el && !el.hidden; St.run = () => run;
  const paused = () => !!(root.ZooScenes && root.ZooScenes.active()) || !!(run && run.wait);

  St.init = function (hooks){
    H = hooks; if (el) return;
    el = node('div'); el.id = 'monk'; el.hidden = true;
    el.innerHTML = `<canvas id="monkCv" aria-label="Game"></canvas><div id="monkDom" hidden></div>
      <header class="mini-top"><button class="round" id="monkX" type="button" aria-label="Stop playing">&times;</button><div class="mini-info"><b id="monkName"></b><span id="monkHint" role="status"></span><div class="progress"><div id="monkBar"></div></div></div><button class="round" id="monkHow" type="button" aria-label="How to play">?</button></header>
      <div class="mini-sheet" id="monkSheet" hidden><div class="panel" role="dialog" aria-modal="true"></div></div>`;
    document.body.appendChild(el); cv = $('#monkCv'); g = cv.getContext('2d');
    $('#monkX').onclick = () => { M.sfx('close'); St.close(); }; $('#monkHow').onclick = () => { if (run && !run.over){ run.wait = true; how(run.id, () => { run.wait = false; run.last = performance.now(); }); } };
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * dpr / q, (e.clientY - r.top) * dpr / q]; };
    const pass = (name, first) => e => { if (!run || run.over || !run.game || paused()) return; e.preventDefault(); if (first){ M.unlock(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} } const f = run.game[name]; if (f) f(...at(e)); };
    if (root.ZooPhone) root.ZooPhone.hold(cv); cv.addEventListener('pointerdown', pass('down', true)); cv.addEventListener('pointermove', pass('move')); cv.addEventListener('pointerup', pass('up')); cv.addEventListener('pointercancel', pass('up'));
    const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'];
    const key = on => e => { if (!St.active() || root.ZooScenes && root.ZooScenes.active()) return; if (e.key === 'Escape'){ if (on){ e.preventDefault(); e.stopImmediatePropagation(); St.close(); } return; } if (run && !run.over && !run.wait && run.game && run.game.key && KEYS.includes(e.key) && e.target.tagName !== 'BUTTON'){ e.preventDefault(); if (!e.repeat) run.game.key(e.key, on); } };
    addEventListener('keydown', key(true), true); addEventListener('keyup', key(false), true);
    addEventListener('resize', () => { if (St.active()) size(); });
  };
  function size(){
    dpr = Math.min(3, root.devicePixelRatio || 1); const w = root.innerWidth, h = root.innerHeight;
    q = Math.max(1, R(Math.min(w * dpr / 270, h * dpr / 290))); W = Math.ceil(w * dpr / q); Hh = Math.ceil(h * dpr / q);
    cv.width = W; cv.height = Hh; cv.style.width = W * q / dpr + 'px'; cv.style.height = Hh * q / dpr + 'px';
    if (run && run.game && run.game.resize) run.game.resize();
  }
  function sheet(cls){ const s = $('#monkSheet'), p = s.querySelector('.panel'); s.className = 'mini-sheet ' + (cls || ''); p.innerHTML = ''; s.hidden = false; return p; }
  function button(text, f, cls = ''){ const b = node('button', 'btn ' + cls, text); b.type = 'button'; b.onclick = f; return b; }
  function face(who, mood, px = 112){ const s = X.picture(who, { n: px, mood }), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.className = 'monk-pic'; c.setAttribute('aria-hidden', 'true'); return c; }
  St.face = face; St.digits = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

  // ---------- how to play ----------
  function how(id, go, first){
    const d = games[id], p = sheet('how'); p.append(face(d.who || 'hero', d.mood || 'happy'), node('h2', '', T.GAMES[id].name));
    const ol = node('ol', 'monk-how'); for (const t of d.how) ol.append(node('li', '', t)); p.append(ol);
    const row = node('div', 'chips'); row.append(button(first ? 'Start' : 'Carry on', () => { M.unlock(); M.sfx('open'); $('#monkSheet').hidden = true; go(); }, 'primary')); if (T.passable(H.state(), id)) row.append(button('Skip this game', e => { e.target.disabled = true; St.pass(id); })); if (first) row.append(button('Not now', () => St.close())); p.append(row);
    if (T.passable(H.state(), id)) p.append(node('p', 'muted', 'Skipping is fine. The story goes on, and you miss none of it.'));
  }
  // not her kind of game: the story goes on as if it had been played (zoo/monkey.js, pass)
  St.pass = async function (id){ if (starting) return; starting = true; stop(); const r = await ask({ type: 'monkey', do: 'pass', game: id }); starting = false; if (r){ M.sfx(r.eth ? 'coin' : 'better'); H.toast(skipped(r)); } St.close(); };
  const skipped = St.skipped = r => { const h = T.hero(H.state()), n = h && h.name || 'The monkey'; return r.eth ? n + ' did that one alone: +' + T.eth(r.eth) + ' ETH.' : 'Skipped. The story goes on.'; };

  // ---------- what a game gets ----------
  const called = {}, SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5'];
  const digits = St.digits;
  function makeApi(me, seed, slips){
    return {
      get W(){ return W; }, get H(){ return Hh; }, get t(){ return me.t; }, get over(){ return me.over; }, get top(){ return Math.ceil($('.mini-top').getBoundingClientRect().bottom * dpr / q) + 4; },
      seed, slips: me.hard ? 0 : slips, hard: me.hard, plays: H.state().monkey.plays[me.id] || 0, rng: Z.rng(seed), calm: calm(), big: big(), X, B, dom: () => { const d = $('#monkDom'); d.hidden = false; d.innerHTML = ''; return d; }, node, button, face, el,
      name: me.name, hint(t){ const h = $('#monkHint'); if (h.textContent !== t) h.textContent = t; }, progress(v){ $('#monkBar').style.width = R(Math.max(0, Math.min(1, v)) * 100) + '%'; },
      points(n, x, y, c){ me.points = Math.max(0, Math.min(99999, R(me.points + n))); $('#monkName').textContent = T.GAMES[me.id].name + ': ' + digits(me.points); if (n > 0 && x != null) this.say('+' + R(n), x, y, { c: c || '#ffd35a' }); return me.points; }, get score(){ return me.points; },
      sfx(n, gap = 0.05){ const t = performance.now(); if (t - (called[n] || 0) < gap * 1000) return; called[n] = t; M.sfx(n); },
      note(n, dur = 0.4, vol = 0.08){ if (M.note) M.note(n, dur, vol); }, step(i, vol){ if (M.note) M.note(SCALE[Math.min(SCALE.length - 1, Math.max(0, i))], 0.35, vol || 0.07); }, drum(k){ if (M.drum) M.drum(k); },
      actor(who, x, y, o = {}){ return X.actor(g, who, x, y, Object.assign({ t: me.t }, o)); },
      // pixel words that rise and go
      say(text, x, y, o = {}){ me.says = me.says.filter(s => Math.abs(s.y - y) > 9); me.says.push({ text, x, y, t: 0, life: o.life || 1.2, k: o.k || 2, c: o.c || '#fff8ea' }); },
      burst(x, y, c = '#ffd35a', n = 10){ if (calm()) n = Math.min(n, 3); for (let i = 0; i < n && me.bits.length < 140; i++){ const a = Math.random() * 6.28, v = 20 + Math.random() * 60; me.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, life: 0.5 + Math.random() * 0.6, c: Array.isArray(c) ? c[i % c.length] : c }); } },
      words(text, x, y, k, c, edge = '#24162e'){ for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) X.text(g, edge, text, x + a, y + b, k); X.text(g, c, text, x, y, k); },
      // a button made of dots; returns whether x, y is on it
      pill(text, x, y, w, h, c = '#ff7aa2', ink = '#fff8ea', k = 2){ B.box(g, '#24162e', x - 1, y - 1, w + 2, h + 4); B.box(g, 'rgba(36,22,46,.4)', x, y + h, w, 2); B.box(g, c, x, y, w, h); B.box(g, 'rgba(255,255,255,.35)', x, y, w, 2); X.text(g, ink, text, x + w / 2, y + (h - 5 * k) / 2, k); },
      finish(stars, line){ if (!me.over){ me.over = true; me.stars = Math.max(0, Math.min(3, Math.floor(stars))); me.line = line || ''; end(me); } },
    };
  }
  function extras(dt){
    for (const b of run.bits){ b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 120 * dt; if (b.t < b.life) B.box(g, b.c, b.x, b.y, 2, 2); } run.bits = run.bits.filter(b => b.t < b.life);
    for (const s of run.says){ s.t += dt; if (s.t > s.life) continue; const w = s.text.length * 4 * s.k / 2 + 3, x = Math.max(w, Math.min(W - w, s.x)), y = s.y - (calm() ? 0 : (1 - (1 - s.t / s.life) ** 2) * 14); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) X.text(g, '#24162e', s.text, x + a, y + b, s.k); X.text(g, s.c, s.text, x, y, s.k); } run.says = run.says.filter(s => s.t < s.life);
  }

  // ---------- a round ----------
  async function ask(a){ for (let i = 0; i < 40 && H.busy(); i++) await wait(150); return H.act(a, true); }
  St.play = async function (id, sure, dark){
    if (!el || !games[id] || starting) return; const m = H.state().monkey; X.cast(T.hero(H.state()));
    H.close(); el.hidden = false; el.classList.toggle('dark', !!dark); document.body.classList.add('mini-on');
    if (!sure && !m.plays[id] && !m.slips[id]){ stop(); size(); backdrop(); $('#monkName').textContent = T.GAMES[id].name; $('#monkHint').textContent = 'How to play'; return how(id, () => St.play(id, true), true); }
    starting = true; const r = await ask({ type: 'monkey', do: 'start', game: id, hard: !!dark }); starting = false; if (!r) return St.close();
    stop(); $('#monkSheet').hidden = true; $('#monkName').textContent = T.GAMES[id].name; $('#monkBar').style.width = '0';
    const h = T.hero(H.state()), me = run = { id, round: r.round, t: 0, began: performance.now(), over: false, bits: [], says: [], points: 0, hard: !!dark, last: performance.now(), wait: false, name: h && h.name || 'The monkey', game: null };
    size(); M.stop(); M.play(games[id].tune || 'monk-job'); me.game = games[id].make(makeApi(me, r.seed, r.slips || 0)); if (me.game.resize) me.game.resize();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  };
  function backdrop(){ B.bands(g, ['#2a1c44', '#35265a', '#43316c', '#523c7c'], 0, Hh, 0, W); }
  function loop(now){
    raf = 0; if (!run) return; const dt = Math.min(0.04, Math.max(0, (now - run.last) / 1000)); run.last = now;
    if (!paused()){ run.t += dt; if (run.game.update) run.game.update(dt); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; if (run.game.draw) run.game.draw(g); extras(dt); X.pace(); }
    raf = requestAnimationFrame(loop);
  }
  function stop(){ cancelAnimationFrame(raf); if (run && run.game && run.game.stop) run.game.stop(); run = null; if (el){ $('#monkDom').hidden = true; $('#monkDom').innerHTML = ''; } }
  St.close = function (){ if (!St.active()) return; const was = run; stop(); el.hidden = true; document.body.classList.remove('mini-on'); if (was) M.stop(); H.resume(); if (H.done) H.done(); };
  const LINES = [['Not this time.', 'Nothing is lost. The next go is a little kinder.', 'It counts all the same. The story goes on.'], ['Good enough!', ''], ['Nicely done!', ''], ['Magnificent!', '']];
  async function end(me){
    M.sfx(me.stars ? 'sparkle' : 'meh'); $('#monkBar').style.width = '100%';
    await wait(Math.max(1300, T.GAMES[me.id].min + 400 - (performance.now() - me.began))); if (run !== me) return;
    let r = await ask({ type: 'monkey', do: 'end', round: me.round, stars: me.stars, score: me.points }); const mine = () => { const o = H.state().monkey.open; return o && o.round === me.round; };
    if (!r && run === me && mine()){ await wait(2000); r = await ask({ type: 'monkey', do: 'end', round: me.round, stars: me.stars, score: me.points }); } if (run !== me) return;
    const p = sheet('end'), d = games[me.id], row = node('p', 'monk-stars'); row.setAttribute('role', 'img'); row.setAttribute('aria-label', me.stars + ' of 3 stars'); for (let i = 0; i < 3; i++) row.append(node('span', i < me.stars ? 'on' : '', '\u2605'));
    p.append(face(d.who || 'hero', me.stars ? 'love' : 'worried'), node('h2', '', me.line || LINES[me.stars][0]), row);
    if (r && r.eth) p.append(node('p', 'won', '+' + T.eth(r.eth) + ' ETH toward the debt')); if (!me.stars) p.append(node('p', 'muted', LINES[0][r && r.on ? 2 : 1])); if (!r) p.append(node('p', 'muted', 'That round could not be saved.'));
    if (me.points) p.append(node('p', r && r.record ? 'won' : 'muted', digits(me.points) + ' points' + (r && r.record ? '. A new best!' : r && r.top > me.points ? '. Your best is ' + digits(r.top) + '.' : '.')));
    const c = node('div', 'chips'), on = me.stars || r && r.on; c.append(button(me.stars ? 'Play again' : 'Try again', () => St.play(me.id, true, me.hard), on ? '' : 'primary')); if (H.state().monkey.best[me.id] >= 1) c.append(button(me.hard ? 'By daylight' : 'After dark', () => St.play(me.id, true, !me.hard))); c.append(button('Done', () => St.close(), on ? 'primary' : '')); p.append(c);
  }
  // for tests: what a finger should do now, in page pixels: [x, y, pressed]
  St.aid = () => { const a = run && !run.over && run.game && run.game.aid ? run.game.aid() : null; return a && [a[0] * q / dpr, a[1] * q / dpr, a[2]]; };
  root.ZooMonkStage = St;
})(typeof self !== 'undefined' ? self : this);
