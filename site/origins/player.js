// site/origins/player.js: plays the origins film (film.js) over the page: a canvas, two sound files, the words, and
// three small buttons that hide themselves. Loaded by the story page only when somebody asks for the film.
// The same player as site/homecoming/player.js, with this film's names: change both when the player itself changes. Only this one
// has the playable court (court.js): at SqOriginsCourt.AT the film holds, you play Anant's game as the king, and the film goes on.
// Weak computers, low graphics and "reduce motion" get the same scene as held pictures that dissolve into each other:
// wantsStill() is the one place that decides, and a film that runs too slowly turns into the still one by itself.
// window.SqOrigins = { play({ still?, onDone(skipped) }), playing(), stop(), get mode() }
;(function(root){
  'use strict';
  var F = root.SqOriginsFilm, D = root.document, BASE = '/origins/art/', HD = '/origins/art-hd/', cur = null, WORDS = 'squareless-origins-words';
  function wantsStill(){ try { return root.C2LITE === true || !!(root.SquarelessLite && root.SquarelessLite.on) || root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  // big, sharp screens with memory to spare get the 2560 by 1440 pictures (art-hd); everybody else, and anything art-hd lacks, the 1920 by 1080 ones
  function wantsHD(){ try { var N = root.navigator || {}, d = Math.min(root.devicePixelRatio || 1, 2), s = root.screen || {}; return !wantsStill() && !(N.connection && N.connection.saveData) && !(N.deviceMemory && N.deviceMemory < 6) && Math.max((s.width || 0) * d, (root.innerWidth || 0) * d) >= 2200; } catch (e) { return false; } }
  function get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  var CSS = '.og{position:fixed;inset:0;z-index:90;background:#000;cursor:none;overflow:hidden;outline:0;-webkit-user-select:none;user-select:none}.og.ui{cursor:default}'
    + '.og canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s}.og canvas.on{opacity:1}.og.still canvas{transition:opacity 1.6s linear}'
    + '.og p{position:absolute;left:50%;bottom:max(7vh,calc(env(safe-area-inset-bottom) + 34px));transform:translateX(-50%);width:min(760px,calc(100% - 44px));margin:0;text-align:center;font:400 clamp(18px,2vw,27px)/1.4 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;color:#f4f1ea;text-shadow:0 1px 2px #000,0 0 14px rgba(0,0,0,.95),0 0 34px rgba(0,0,0,.8);pointer-events:none}.og p.off{font-style:italic}.og.nowords p{visibility:hidden}'
    + '.og div{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));display:flex;gap:6px;opacity:0;transition:opacity .7s}.og.ui div,.og div:focus-within{opacity:1}'
    + '.og button{font:500 14px/1 inherit;font-family:inherit;color:#dfe4ee;background:rgba(6,10,20,.42);border:0;border-radius:999px;min-height:40px;padding:0 16px;cursor:pointer}.og button:hover{background:rgba(40,54,86,.6)}.og button:focus-visible{outline:2px solid #cfe0ff;outline-offset:2px}'
    + '.og .wait{position:absolute;inset:0;margin:auto;width:9px;height:9px;border-radius:50%;background:#cfe0ff;opacity:0;animation:ogw 2.6s ease-in-out infinite .8s}@keyframes ogw{50%{opacity:.55}}@media (prefers-reduced-motion:reduce){.og .wait{animation:none;opacity:.4}}'
    + '.og.game{cursor:grab;touch-action:none}.og .watch{position:absolute;left:50%;bottom:max(6vh,calc(env(safe-area-inset-bottom) + 26px));transform:translateX(-50%);display:none}.og.game .watch{display:block}.og.game p{visibility:hidden}'
    + 'body.og-on{overflow:hidden}';
  var el = function(t, a){ var e = D.createElement(t); for (var k in a) e[k] = a[k]; return e; };
  // how loud each part may be right now: the Sound button silences the film, music and voices keep their own switches and levels
  function levels(c){
    var X = root.SquarelessSfx, M = root.SquarelessMusic, V = root.SquarelessVoices, off = !!(X && X.muted && X.muted());
    var m = off || M && M.on && !M.on() ? 0 : Math.min(1, Math.pow(M && M.volume ? M.volume() : .6, 1.6) * 2), v = off || V && V.on && !V.on() ? 0 : Math.min(1, (V && V.volume ? V.volume() : .7) * 1.25);
    [[c.music, m], [c.voices, v]].forEach(function(a){ a[0].volume = a[1]; a[0].muted = !c.started || a[1] <= 0; });
    c.sound.textContent = off ? 'Sound off' : 'Sound on'; c.sound.setAttribute('aria-pressed', String(!off));
  }
  function load(c){
    var left = F.ART.length + 1, bad = 0;
    return new Promise(function(ok){
      var done = function(){ if (--left <= 0) ok(bad); };
      F.ART.concat(['grain']).forEach(function(n){ var im = new root.Image(), hd = c.hd && n !== 'grain'; im.onload = function(){ c.images[n] = im; if (im.decode) im.decode().then(done, done); else done(); }; im.onerror = function(){ if (hd){ hd = false; im.src = BASE + n + '.webp'; return; } bad++; done(); }; im.src = (hd ? HD : BASE) + n + (n === 'grain' ? '.png' : '.webp'); });
      setTimeout(function(){ ok(bad + left); }, 30000);
    });
  }
  function size(c){
    var w = Math.max(2, c.box.clientWidth), h = Math.max(2, c.box.clientHeight), d = Math.min(root.devicePixelRatio || 1, 2) * c.scale, k = Math.min(d, Math.sqrt((c.hd ? 3.7e6 : 2.3e6) / (w * h))); w = Math.round(w * k); h = Math.round(h * k);
    c.cv.forEach(function(v){ if (v.width !== w || v.height !== h){ v.width = w; v.height = h; c.shown = -1; } });
  }
  var now = function(){ return root.performance.now() / 1000; };
  function time(c){ return !c.started ? 0 : c.paused ? c.at : c.at + now() - c.from; }
  function hold(c, p){ if (c.paused === p || !c.started) return; if (p){ c.at = time(c); c.paused = true; c.music.pause(); c.voices.pause(); } else { c.paused = false; c.w0 = 0; c.from = now(); sync(c, true); } }
  // the pictures lead and the sound follows; a browser that would not start the sound yet is asked again after the next tap
  function sync(c, hard){ if (!c.started || c.paused) return; var t = time(c); [c.music, c.voices].forEach(function(a){ if (a.ended || t > F.DUR - .2) return; if (a.paused){ var p = a.play(); if (p && p.catch) p.catch(function(){}); } if (hard || Math.abs(a.currentTime - t) > .22) try { a.currentTime = t; } catch (e) {} }); }
  function words(c, t){ var w = F.caption(t), s = w ? w.text : ''; if (s !== c.said){ c.said = s; c.cap.textContent = s; c.cap.className = w && w.who !== 'n' ? '' : 'off'; } c.cap.style.opacity = w ? w.a.toFixed(2) : 0; }
  function held(c){ c.still = true; c.shown = -1; c.box.classList.add('still'); }
  // before the first picture: three moments drawn on the spare canvas and read back, so the time is the real one. A computer that needs
  // too long for them gets fewer pixels or the held pictures from the start, instead of a film that freezes
  function measure(c){
    var v = c.cv[1], x = v.getContext('2d'), at = [.07, .3, .6], run = function(){ at.forEach(function(k){ c.film.draw(x, v.width, v.height, F.DUR * k); }); x.getImageData(0, 0, 1, 1); };
    try { size(c); run(); var t = now(); run(); var each = (now() - t) / at.length; x.clearRect(0, 0, v.width, v.height); if (each > .1) held(c); else if (each > .05) c.scale = .6; } catch (e) {}
  }
  function frame(c){
    if (c !== cur) return; root.requestAnimationFrame(function(){ frame(c); }); if (!c.started || D.hidden) return;
    var t = time(c); if (t >= F.DUR){ stop(false); return; }
    if (now() - c.synced > 1){ c.synced = now(); sync(c); } words(c, t); size(c);
    if (c.game){ var tn = now(), dt = Math.min(.05, tn - (c.gt || tn)), v = c.cv[0]; c.gt = tn; c.game.draw(v.getContext('2d'), v.width, v.height, dt); v.className = 'on'; c.cv[1].className = ''; c.cap.style.opacity = 0; return; }
    if (!c.still && !c.gamed && c.film && root.SqOriginsCourt && t >= root.SqOriginsCourt.AT){ c.gamed = true; court(c); if (c.game) return; }
    if (c.still){
      var i = 0; while (i + 1 < F.STILLS.length && t >= F.STILLS[i + 1][0]) i++; if (i === c.shown) return; c.shown = i;
      var a = c.cv[c.front ^= 1], b = c.cv[c.front ^ 1]; c.film.draw(a.getContext('2d'), a.width, a.height, F.STILLS[i][1]); a.className = 'on'; b.className = ''; return;
    }
    if (c.paused && c.shown === t){ c.w0 = 0; return; } c.shown = t;
    var t0 = now(); c.film.draw(c.cv[0].getContext('2d'), c.cv[0].width, c.cv[0].height, t); c.cv[0].className = 'on';
    // too slow: first fewer pixels, then held pictures. Counted in pictures a second over three seconds, since a computer without a
    // graphics card draws a few quickly and then stands still. The first moments do not count
    if (t < 2 || !c.w0){ c.w0 = t0; c.n = 0; return; } c.n++; if (t0 - c.w0 < 3) return;
    var fps = c.n / (t0 - c.w0); c.w0 = 0; if (fps < 7 || fps < 16 && c.scale <= .55) held(c); else if (fps < 16) c.scale *= .7;
  }
  // the court: the film holds on Anant's board and you play it as the king, until he sweeps the men off the table
  function court(c){
    var G = root.SqOriginsCourt.create({ film: c.film, images: c.images, places: root.SqOriginsPlaces, E: root.ChessTwoEngine, AI: root.ChessTwoAI, onEnd: function(){ if (c !== cur || !c.game) return; c.game = null; c.box.classList.remove('game'); c.watch.remove(); c.shown = -1; c.w0 = 0; hold(c, false); } });
    if (!G) return; hold(c, true); c.game = G; c.gt = 0; c.box.classList.add('game');
    var px = function(e){ var v = c.cv[0], r = v.getBoundingClientRect(); return [(e.clientX - r.left) * v.width / Math.max(1, r.width), (e.clientY - r.top) * v.height / Math.max(1, r.height)]; };
    c.box.onpointerdown = function(e){ if (!c.game) return; var p = px(e); if (c.game.down(p[0], p[1])){ c.drag = true; try { c.box.setPointerCapture(e.pointerId); } catch (x) {} } };
    c.box.onpointermove = function(e){ if (c.game && c.drag){ var p = px(e); c.game.move(p[0], p[1]); } };
    c.box.onpointerup = function(e){ if (c.game && c.drag){ var p = px(e); c.drag = false; c.game.up(p[0], p[1]); } };
    c.watch = el('button', { type: 'button', textContent: 'Watch instead' }); c.watch.className = 'watch'; c.watch.onclick = function(){ if (c.game) c.game.skip(); }; c.box.appendChild(c.watch);
  }
  // Anant's game and the computer that plays it, fetched while the film starts. A film without them simply does not stop
  function rules(){ var get1 = function(u, ok){ if (u.test()) return ok(); var s = el('script', { src: root.C2V ? root.C2V(u.src) : u.src, async: false }); s.onload = ok; s.onerror = function(){}; D.head.appendChild(s); };
    get1({ src: '/engine/engine.js', test: function(){ return !!root.ChessTwoEngine; } }, function(){ get1({ src: '/engine/ai.js', test: function(){ return !!root.ChessTwoAI; } }, function(){ get1({ src: '/origins/court.js', test: function(){ return !!root.SqOriginsCourt; } }, function(){}); }); }); }
  function show(c){ c.box.classList.add('ui'); clearTimeout(c.hide); c.hide = setTimeout(function(){ c.box.classList.remove('ui'); }, 2600); }
  function play(o){
    o = o || {}; if (cur) stop(true);
    if (!D.getElementById('og-css')) D.head.appendChild(el('style', { id: 'og-css', textContent: CSS }));
    var c = cur = { o: o, images: {}, still: o.still === undefined ? wantsStill() : !!o.still, scale: 1, hd: false, front: 1, shown: -1, at: 0, from: 0, started: false, paused: false, synced: 0, w0: 0, n: 0, said: '', back: D.activeElement };
    c.hd = !c.still && wantsHD(); if (!c.still) rules();
    var b = c.box = el('section', { className: 'og ui' + (c.still ? ' still' : '') + (get(WORDS) === 'off' ? ' nowords' : ''), tabIndex: -1 }); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', 'Without End, a legend of two brothers');
    c.cv = [el('canvas', {}), el('canvas', {})]; c.cv.forEach(function(v){ v.setAttribute('aria-hidden', 'true'); b.appendChild(v); });
    c.cap = el('p', {}); c.cap.setAttribute('aria-live', 'polite'); b.appendChild(c.cap); c.wait = el('span', { className: 'wait' }); b.appendChild(c.wait);
    var bar = el('div', {}), W = el('button', { type: 'button', textContent: 'Subtitles' }); c.sound = el('button', { type: 'button' }); c.skip = el('button', { type: 'button', textContent: 'Skip' }); c.skip.setAttribute('data-origins', 'skip');
    [W, c.sound, c.skip].forEach(function(x){ bar.appendChild(x); }); b.appendChild(bar);
    var wordsUI = function(){ var on = !b.classList.contains('nowords'); W.setAttribute('aria-pressed', String(on)); W.textContent = on ? 'Subtitles on' : 'Subtitles off'; }; wordsUI();
    W.onclick = function(){ b.classList.toggle('nowords'); put(WORDS, b.classList.contains('nowords') ? 'off' : 'on'); wordsUI(); show(c); };
    c.sound.onclick = function(){ if (root.SquarelessSfx && root.SquarelessSfx.toggle) root.SquarelessSfx.toggle(); levels(c); sync(c); show(c); };
    c.skip.onclick = function(){ stop(true); };
    b.addEventListener('pointermove', function(){ show(c); }); b.addEventListener('pointerup', function(){ show(c); sync(c); });
    c.key = function(e){ if (c !== cur) return; var k = e.key, onButton = e.target && e.target.tagName === 'BUTTON' && b.contains(e.target); e.stopPropagation(); if (k === 'Escape'){ e.preventDefault(); stop(true); } else if (k === ' ' && !onButton){ e.preventDefault(); if (!c.game) hold(c, !c.paused); show(c); } else if (k === 'Tab'){ show(c); var B = [W, c.sound, c.skip], i = B.indexOf(D.activeElement); e.preventDefault(); B[(i + (e.shiftKey ? B.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % B.length].focus(); } };
    root.addEventListener('keydown', c.key, true);
    c.vis = function(){ if (D.hidden){ c.was = c.paused; hold(c, true); } else if (!c.was) hold(c, false); }; D.addEventListener('visibilitychange', c.vis);
    c.lev = function(){ if (c === cur) levels(c); }; root.addEventListener('squareless-audio', c.lev);
    // the sound has to be started by the same tap that opened the film, so it starts silent here and is rewound at the first picture
    c.music = new root.Audio('/origins/music.mp3'); c.voices = new root.Audio('/origins/' + F.VOICES); [c.music, c.voices].forEach(function(a){ a.preload = 'auto'; a.muted = true; var p = a.play(); if (p && p.catch) p.catch(function(){}); });
    try { root.SquarelessMusic.hush(true); } catch (e) {} try { root.SquarelessVoices.stop(); } catch (e) {}
    D.body.classList.add('og-on'); D.body.appendChild(b); levels(c); show(c); b.focus({ preventScroll: true });
    load(c).then(function(bad){
      if (c !== cur) return; if (bad > F.ART.length / 2){ stop(true); return; }
      c.film = F.create({ images: c.images, places: root.SqOriginsPlaces, canvas: function(w, h){ return el('canvas', { width: w, height: h }); } }); c.wait.remove(); c.started = true; c.at = 0; if (!c.still) measure(c); c.from = now(); levels(c); sync(c, true); frame(c);
    });
  }
  function stop(skipped){
    var c = cur; if (!c) return; cur = null; clearTimeout(c.hide); [c.music, c.voices].forEach(function(a){ try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} });
    root.removeEventListener('keydown', c.key, true); D.removeEventListener('visibilitychange', c.vis); root.removeEventListener('squareless-audio', c.lev); c.box.remove(); D.body.classList.remove('og-on');
    try { root.SquarelessMusic.hush(false); } catch (e) {} put('squareless-film-origins', '1'); if (c.back && c.back.focus && D.contains(c.back)) c.back.focus({ preventScroll: true }); if (c.o.onDone) c.o.onDone(!!skipped);
  }
  root.SqOrigins = { play: play, stop: function(){ stop(true); }, playing: function(){ return !!cur; }, get mode(){ return cur ? (cur.still ? 'still' : 'film') : ''; }, get second(){ return cur ? time(cur) : 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
