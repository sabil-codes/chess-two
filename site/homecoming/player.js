// site/homecoming/player.js: plays the homecoming scene (film.js) over the page: a canvas, two sound files, the words, and
// three small buttons that hide themselves. Loaded by the story page only when somebody asks for the scene.
// Weak computers, low graphics and "reduce motion" get the same scene as held pictures that dissolve into each other:
// wantsStill() is the one place that decides, and a film that runs too slowly turns into the still one by itself.
// window.SqHomecoming = { play({ still?, onDone(skipped) }), playing(), stop(), get mode() }
;(function(root){
  'use strict';
  var PIX = [2.3e6, 3.7e6]; // how many pixels the film may draw: about 1080p for everyone, 1440p for screens and computers that keep up. Not 4K: each chessman has only 3,000 stars, and spread over 4K they look thin
  var F = root.SqHomecomingFilm, VIDEO = '/homecoming/film-', LIVE_END = 91.4, D = root.document, BASE = '/homecoming/art/', cur = null, WORDS = 'squareless-homecoming-words';
  function wantsStill(){ try { return root.C2LITE === true || !!(root.SquarelessLite && root.SquarelessLite.on) || root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  var CSS = '.hc{position:fixed;inset:0;z-index:90;background:#000;cursor:none;overflow:hidden;outline:0;-webkit-user-select:none;user-select:none}.hc.ui{cursor:default}'
    + '.hc .prog{position:absolute;left:0;right:0;top:calc(50% + 24px);text-align:center;font:500 14px/1.4 inherit;font-family:inherit;color:#cfe0ff;opacity:.85;font-variant-numeric:tabular-nums}'
    + '.hc.vid canvas:not(.on){visibility:hidden}'
    + '.hc video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s}.hc video.on{opacity:1}'
    + '.hc canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s}.hc canvas.on{opacity:1}.hc.still canvas{transition:opacity 1.6s linear}'
    + '.hc p{position:absolute;left:50%;bottom:max(7vh,calc(env(safe-area-inset-bottom) + 34px));transform:translateX(-50%);width:min(760px,calc(100% - 44px));margin:0;text-align:center;font:400 clamp(18px,2vw,27px)/1.4 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;color:#f4f1ea;text-shadow:0 1px 2px #000,0 0 14px rgba(0,0,0,.95),0 0 34px rgba(0,0,0,.8);pointer-events:none}.hc p.off,.hc p.hint{font-style:italic}.hc p.hint{font-size:clamp(15px,1.5vw,20px);color:#cfd8ea}.hc button[hidden]{display:none}.hc.nowords p{visibility:hidden}'
    + '.hc div{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));display:flex;gap:6px;opacity:0;transition:opacity .7s}.hc.ui div,.hc div:focus-within{opacity:1}'
    + '.hc button{font:500 14px/1 inherit;font-family:inherit;color:#dfe4ee;background:rgba(6,10,20,.42);border:0;border-radius:999px;min-height:40px;padding:0 16px;cursor:pointer}.hc button:hover{background:rgba(40,54,86,.6)}.hc button:focus-visible{outline:2px solid #cfe0ff;outline-offset:2px}'
    + '.hc .wait{position:absolute;inset:0;margin:auto;width:9px;height:9px;border-radius:50%;background:#cfe0ff;opacity:0;animation:hcw 2.6s ease-in-out infinite .8s}@keyframes hcw{50%{opacity:.55}}@media (prefers-reduced-motion:reduce){.hc .wait{animation:none;opacity:.4}}'
    + 'body.hc-on{overflow:hidden}';
  var AUDIO = function(c){ return [c.music, c.voices, c.air]; };
  var el = function(t, a){ var e = D.createElement(t); for (var k in a) e[k] = a[k]; return e; };
  // how loud each part may be right now: the Sound button silences the film, music and voices keep their own switches and levels
  function levels(c){
    var X = root.SquarelessSfx, M = root.SquarelessMusic, V = root.SquarelessVoices, off = !!(X && X.muted && X.muted());
    var m = off || M && M.on && !M.on() ? 0 : Math.min(1, Math.pow(M && M.volume ? M.volume() : .6, 1.6) * 2), v = off || V && V.on && !V.on() ? 0 : Math.min(1, (V && V.volume ? V.volume() : .7) * 1.25);
    [[c.music, m], [c.voices, v], [c.air, m * .8]].forEach(function(a){ a[0].volume = a[1]; a[0].muted = !c.started || a[1] <= 0; });
    c.sound.textContent = off ? 'Sound off' : 'Sound on'; c.sound.setAttribute('aria-pressed', String(!off));
  }
  function load(c, on){
    c.loading = true;
    var left = F.ART.length + 1, all = left, bad = 0;
    return new Promise(function(ok){
      var done = function(){ if (on) on(1 - (left - 1) / all); if (--left <= 0) ok(bad); };
      F.ART.concat(['grain']).forEach(function(n){ var im = new root.Image(); im.onload = function(){ c.images[n] = im; if (im.decode) im.decode().then(done, done); else done(); }; im.onerror = function(){ bad++; done(); }; im.src = BASE + n + (n === 'grain' ? '.png' : '.webp'); });
      setTimeout(function(){ ok(bad + left); }, 30000);
    });
  }
  function size(c){
    if ((c.game || c.g && c.g.on) && root.SqFilmVideo) return root.SqFilmVideo.gameFit(c);   // the game: as many pixels as keep it at 60 a second
    var w = Math.max(2, c.box.clientWidth), h = Math.max(2, c.box.clientHeight), d = Math.min(root.devicePixelRatio || 1, 3) * c.scale, k = Math.min(d, Math.sqrt(PIX[c.tier] / (w * h))); w = Math.round(w * k); h = Math.round(h * k);
    c.cv.forEach(function(v){ if (v.width !== w || v.height !== h){ v.width = w; v.height = h; c.shown = -1; } });
  }
  var now = function(){ return root.performance.now() / 1000; };
  function time(c){ return !c.started ? 0 : c.g && c.g.on ? F.PLAY.at : c.paused ? c.at : c.v && !c.live ? Math.min(F.DUR, c.v.currentTime) : c.at + now() - c.from; }
  function hold(c, p){ if (c.paused === p || !c.started) return; if (p){ c.at = time(c); c.paused = true; c.music.pause(); c.voices.pause(); c.air.pause(); if (c.v) c.v.pause(); } else { c.paused = false; c.w0 = 0; c.from = now(); if (c.v && !c.live) vgo(c, c.at); sync(c, true); } }
  // the pictures lead and the sound follows; a browser that would not start the sound yet is asked again after the next tap
  function sync(c, hard){ if (!c.started || c.paused || c.g && c.g.on) return; var t = time(c); [c.music, c.voices, c.air].forEach(function(a){ if (a.ended || t > F.DUR - .2) return; if (a.paused){ var p = a.play(); if (p && p.catch) p.catch(function(){}); } if (hard || Math.abs(a.currentTime - t) > .22) try { a.currentTime = t; } catch (e) {} }); }
  function words(c, t){ if (c.g && c.g.on) return; var w = F.caption(t), s = w ? w.text : ''; if (s !== c.said){ c.said = s; c.cap.textContent = s; c.cap.className = w && w.who === 'her' && t > F.POV && t < 90 ? 'off' : ''; } var o = w ? w.a.toFixed(2) : '0'; if (c.cap.style.opacity !== o) c.cap.style.opacity = o; }
  function held(c){ c.still = true; c.shown = -1; c.box.classList.add('still'); }
  // ---- the video (v4.17), on the framework both films share (site/film-video.js): the film made ahead of time by tools/films/video.mjs
  // from this film.js, 60 pictures a second, loaded whole before it starts. The words, the two sound files and the game stay live on top;
  // the game is a cut to the live canvas and back. A browser without H.264, a video that fails or a load that stalls get the live canvas.
  function videoFor(c){ var k = root.SqFilmVideo && root.SqFilmVideo.pick(c.box); return k ? VIDEO + k + '.mp4' : ''; }
  function vgo(c, t){ var v = c.v; if (!v) return; try { if (Math.abs(v.currentTime - t) > .1) v.currentTime = t; } catch (e) {} var p = v.play(); if (p && p.catch) p.catch(function(e){ if (e && (e.name === 'NotAllowedError' || e.name === 'NotSupportedError')) toLive(c); }); }
  function toLive(c){ var v = c.v; if (!v) return; var t = c.started ? time(c) : 0; c.v = null; clearTimeout(c.vto); if (c.abort) c.abort.abort(); if (c.prog){ c.prog.remove(); c.prog = null; } try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} v.remove();
    if (c.started){ c.at = t; c.from = now(); c.w0 = 0; c.shown = -1; if (c.film && !c.still) measure(c); } else if (c.film) startLive(c); if (!c.loading) load(c).then(c.ready); }
  function videoStart(c, src){
    var v = c.v = el('video', { muted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true }); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); c.box.insertBefore(v, c.box.firstChild);
    c.prog = el('span', { className: 'prog', textContent: 'Loading the film' }); c.box.appendChild(c.prog); c.abort = root.AbortController ? new root.AbortController() : null;
    var share = [0, 0], shown = function(){ if (c.prog) c.prog.textContent = 'Loading the film \u00b7 ' + Math.floor((share[0] * .85 + share[1] * .15) * 100) + '%'; };
    var stall = function(){ clearTimeout(c.vto); c.vto = setTimeout(function(){ if (c === cur && !c.started) toLive(c); }, 20000); }; stall();   // nothing new for 20 seconds: draw it live instead
    var go = function(){ if (c !== cur || c.started || c.v !== v) return; clearTimeout(c.vto); if (c.prog){ c.prog.remove(); c.prog = null; } c.wait.remove(); c.started = true; c.at = 0; c.from = now(); levels(c); vgo(c, 0); sync(c, true); frame(c); };
    var pics = load(c, function(k){ share[1] = k; shown(); stall(); }).then(c.ready);
    var film = root.SqFilmVideo.preload(src, function(k){ share[0] = k; shown(); stall(); }, c.abort && c.abort.signal).then(function(u){
      if (c !== cur || c.v !== v){ if (u !== src) URL.revokeObjectURL(u); return; } c.url = u; v.src = u;
      return new Promise(function(ok){ if (v.readyState >= 3) return ok(); v.addEventListener('canplaythrough', ok, { once: true }); setTimeout(ok, 6000); }); });
    Promise.all([film, pics]).then(go, function(){ if (c === cur && c.v === v) toLive(c); });
    v.addEventListener('error', function(){ if (c === cur && c.v === v && v.getAttribute('src')) toLive(c); });
    v.addEventListener('waiting', function(){ if (c.v !== v) return; c.vwait = now(); AUDIO(c).forEach(function(a){ a.pause(); }); });
    v.addEventListener('playing', function(){ if (c.v !== v) return; c.vwait = 0; v.className = 'on'; c.box.classList.add('vid'); sync(c, true); });
  }
  // before the first picture: three moments drawn on the spare canvas and read back, so the time is the real one. A computer that needs
  // too long for them gets fewer pixels or the held pictures from the start, instead of a film that freezes
  function measure(c){
    var v = c.cv[1], x = v.getContext('2d'), at = [.07, .3, .6], run = function(){ at.forEach(function(k){ c.film.draw(x, v.width, v.height, F.DUR * k); }); x.getImageData(0, 0, 1, 1); };
    // a computer quick enough for sixty pictures a second at one size gets the next size up, as far as its screen has pixels for
    try { size(c); run(); var t = now(); run(); var each = (now() - t) / at.length; if (each > .1) held(c); else if (each > .05) c.scale = .6;
      else while (each < .012 && c.tier < PIX.length - 1 && c.box.clientWidth * c.box.clientHeight * Math.pow(Math.min(root.devicePixelRatio || 1, 3), 2) > PIX[c.tier] * 1.15){ c.tier++; size(c); run(); t = now(); run(); each = (now() - t) / at.length; if (each > .016){ c.tier--; size(c); break; } }
      x.clearRect(0, 0, v.width, v.height); } catch (e) {}
  }
  function frame(c){
    if (c !== cur) return; root.requestAnimationFrame(function(){ frame(c); }); if (!c.started || D.hidden) return;
    var t = time(c); if (t >= F.DUR){ stop(false); return; }
    if (c.g && c.g.on){ gameStep(c); if (c.g.on){ var key = c.still && JSON.stringify([c.g.sel, c.g.cur, c.g.kb, c.g.phase, c.g.pieces.map(function(m){ return [m.f, m.r, m.type]; })]); if (!c.still && now() - (c.glast || 0) < 1 / 62) return; if (!c.still || key !== c.g.key){ c.g.key = key; c.glast = now(); drawGame(c); if (root.SqFilmVideo) root.SqFilmVideo.gameFit(c, (now() - c.glast) * 1000); } return; } t = time(c); }   // held pictures: the board is drawn again only when something on it changes
    if (!c.g && !c.o.noGame && t >= F.PLAY.at && t < F.PLAY.at + .5 && c.film && c.film.game && root.RegularChess && root.RegularChessAI){ startGame(c); drawGame(c); return; }
    if (now() - c.synced > 1){ c.synced = now(); sync(c); } words(c, t); size(c);
    if (c.v && c.live && t >= LIVE_END - 1.5 && !c.preseek){ c.preseek = true; try { c.v.currentTime = LIVE_END; } catch (e) {} }   // after the game, the sky that holds your position is live; the video waits at its end
    if (c.v && c.live && t >= LIVE_END){ c.live = false; c.preseek = false; vgo(c, t); }
    if (c.v && !c.live){ if (c.v.ended){ stop(false); return; } if (c.vwait && now() - c.vwait > 6 && c.film) toLive(c); else { if (c.cv[0].className) c.cv[0].className = ''; return; } }
    if (!c.film) return;
    if (c.still){
      var i = 0; while (i + 1 < F.STILLS.length && t >= F.STILLS[i + 1][0]) i++; if (i === c.shown) return; c.shown = i;
      var a = c.cv[c.front ^= 1], b = c.cv[c.front ^ 1]; c.film.draw(a.getContext('2d'), a.width, a.height, F.STILLS[i][1]); a.className = 'on'; b.className = ''; return;
    }
    // the live film draws on a steady grid of 30 pictures a second, whatever the screen's own rate: no work wasted on a 120 Hz screen, and even steps
    var tq = Math.floor(t * 30) / 30; if (c.paused && c.shown === tq){ c.w0 = 0; return; } if (tq === c.shown) return; c.shown = tq;
    var t0 = now(); c.film.draw(c.cv[0].getContext('2d'), c.cv[0].width, c.cv[0].height, tq); c.cv[0].className = 'on';
    // too slow: first fewer pixels, then held pictures. Counted in pictures a second over three seconds, since a computer without a
    // graphics card draws a few quickly and then stands still. The first moments do not count
    if (t < 2 || !c.w0){ c.w0 = t0; c.n = 0; return; } c.n++; if (t0 - c.w0 < 3) return;
    var fps = c.n / (t0 - c.w0); c.w0 = 0; if (c.tier > 0 && fps < 26){ c.tier--; return; } /* fewer pixels before fewer pictures a second */ if (fps < 7 || fps < 16 && c.scale <= .55) held(c); else if (fps < 16) c.scale *= .7;
  }
  // ---------------- the game in the sky (Dec 23). The film stops before the queen moves (F.PLAY.at) and the board is yours, as White, against Maya.
  // Tap a white piece, then where it goes (or arrows and Enter). The film goes on when the game ends, after F.PLAY.moves moves, at "Back to her",
  // or by itself if nobody touches the board for F.PLAY.idle seconds; then the position you left stays in the sky while she asks her question.
  var FILES = 'abcdefgh', sq = function(n){ return { f: FILES.indexOf(n[0]) + 1, r: +n[1] }; }, nm = function(p){ return FILES[p.f - 1] + p.r; };
  function engine(){ if (root.RegularChess && root.RegularChessAI) return; [['/engine/chess.js', 'RegularChess'], ['/engine/chess-ai.js', 'RegularChessAI']].reduce(function(p, s){ return p.then(function(){ return new Promise(function(ok){ if (root[s[1]]) return ok(); var e = el('script', { src: s[0], async: false }); e.onload = e.onerror = function(){ ok(); }; D.head.appendChild(e); }); }); }, Promise.resolve()); }
  function pieces(fen){ var out = []; fen.split(' ')[0].split('/').forEach(function(row, i){ var f = 1; row.split('').forEach(function(ch){ if (/\d/.test(ch)){ f += +ch; return; } out.push({ type: ch.toLowerCase(), white: ch === ch.toUpperCase() ? 1 : 0, f: f, r: 8 - i, seed: out.length }); f++; }); }); return out; }
  function at(g, p){ return g.pieces.filter(function(m){ return !m.gone && m.f === p.f && m.r === p.r; })[0]; }
  function startGame(c){
    var G = root.RegularChess.create(F.PLAY.fen), list = pieces(F.PLAY.fen);
    list.forEach(function(m){ if (m.white && m.type !== 'q' && m.type !== 'n') m.fadeIn = 1; });   // the film never shows White's king and pawns: they come with the rest of the board
    c.g = { on: true, game: G, pieces: list, sel: null, targets: [], cur: { f: 3, r: 4 }, last: [], t0: now(), touched: 0, moved: 0, phase: 'into', end: 0 };
    [c.music, c.voices, c.air].forEach(function(a){ a.pause(); }); if (c.v) c.v.pause(); c.back.hidden = false; c.said = ''; c.cap.className = 'hint'; c.cap.textContent = 'Your move. You are White: tap a piece, then where it goes.'; c.cap.style.opacity = 1;
  }
  function endGame(c){
    var g = c.g, st = g.game.status(); g.on = false; c.back.hidden = true; c.cap.className = ''; c.said = '';
    if (g.moved) c.film.hold({ pieces: g.pieces.filter(function(m){ return !m.gone; }).map(function(m){ return { type: m.type, white: m.white, f: m.f, r: m.r, seed: m.seed }; }), mated: st.code === 'checkmate' ? (st.winner === 'w' ? 'b' : 'w') : null });
    c.at = g.moved ? F.PLAY.back : F.PLAY.at; c.from = now(); c.paused = false; c.shown = -1; c.w0 = 0;
    if (c.v){ if (g.moved){ c.live = true; c.preseek = false; } else vgo(c, c.at); } sync(c, true);
  }
  function play1(c, rec){ var g = c.g, t = now(), a = sq(rec.from), b = sq(rec.to), m = at(g, a), cap = rec.ep ? at(g, { f: b.f, r: a.r }) : at(g, b);
    if (cap){ cap.gone = .001; cap.goneAt = t; }
    if (m){ m.from = { f: a.f, r: a.r }; m.f = b.f; m.r = b.r; m.k = 0; m.at = t; m.hop = m.type === 'n'; if (rec.promo) m.type = rec.promo; }
    if (rec.castle){ var right = b.f > a.f, rk = at(g, { f: right ? 8 : 1, r: a.r }); if (rk){ rk.from = { f: rk.f, r: rk.r }; rk.f = right ? 6 : 4; rk.k = 0; rk.at = t; } }
    g.last = [a, b]; g.sel = null; g.targets = []; g.busy = t + (c.still ? 0 : .65); }
  function tap(c, p){ var g = c.g; if (!g || !g.on || g.phase !== 'you' || !p) return; g.touched = now(); c.cap.style.opacity = 0;
    var hit = function(q){ return q && g.targets.some(function(x){ return x.f === q.f && x.r === q.r; }) ? q : null; }, to = hit(p) || hit(p.ground);
    if (g.sel && to){ var mv = g.game.moves(nm(g.sel)).filter(function(m){ return m.to === nm(to) && (!m.promo || m.promo === 'q'); }), rec = mv.length && g.game.move(mv[0].uci); if (rec){ g.moved++; play1(c, rec); g.phase = 'maya'; g.think = now() + (c.still ? .4 : 1.1 + Math.random() * .7); } return; }
    var own = at(g, p); if (own && own.white && g.game.moves(nm(p)).length){ g.sel = { f: p.f, r: p.r }; g.targets = g.game.moves(nm(p)).map(function(m){ return sq(m.to); }); g.cur = { f: p.f, r: p.r }; }
    else { g.sel = null; g.targets = []; } }
  function gameStep(c){ var g = c.g, t = now(), st;
    g.pieces.forEach(function(m){ if (m.from){ m.k = c.still ? 1 : Math.min(1, (t - m.at) / .6); if (m.k >= 1) m.from = null; } if (m.goneAt) m.gone = c.still ? 1 : Math.min(1, (t - m.goneAt) / .9); });
    g.pieces = g.pieces.filter(function(m){ return !(m.gone >= 1); });
    if (g.phase === 'into' && t - g.t0 > (c.still ? 0 : 1.6)){ g.phase = 'you'; g.touched = t; }
    if (g.busy && t < g.busy) return; g.busy = 0; st = g.game.status();
    if (g.phase !== 'end' && (st.over || g.moved >= F.PLAY.moves && g.phase === 'you')){ g.phase = 'end'; g.end = t + (c.still ? 1.2 : 2.4); if (st.code === 'checkmate'){ c.cap.className = 'hint'; c.cap.textContent = st.winner === 'w' ? 'Checkmate.' : 'Maya wins.'; c.cap.style.opacity = 1; } }
    if (g.phase === 'maya' && t >= g.think){ var r = root.RegularChessAI.think(g.game.pos.fen(), [], { level: 1, book: false }), rec = r && r.move && g.game.move(r.move); if (rec) play1(c, rec); g.phase = 'you'; g.touched = t; }
    if (g.phase === 'you' && t - g.touched > F.PLAY.idle){ g.phase = 'end'; g.end = t; }
    if (g.phase === 'end' && t >= g.end) endGame(c); }
  function lit(g){ return function(u, v){ var k = 0, is = function(x){ return x.f === u && x.r === v; }; if (g.sel && is(g.sel)) k = 1; if (g.targets.some(is)) k = Math.max(k, .7); if (g.kb && is(g.cur)) k = Math.max(k, .5); if (g.last.some(is)) k = Math.max(k, .22); return k; }; }
  function drawGame(c){ var g = c.g, v = c.cv[0], into = c.still ? 1.5 : Math.min(1.5, (now() - g.t0) / 2.2 * 1.5), fi = Math.min(1, into / 1.2);
    size(c); c.film.game(v.getContext('2d'), v.width, v.height, F.PLAY.at + now() - g.t0, { into: into, lit: lit(g), maya: g.phase === 'maya' ? 1.25 : undefined, pieces: g.pieces.map(function(m){ return { type: m.type, white: m.white, f: m.f, r: m.r, from: m.from, k: m.k, hop: m.hop, gone: m.gone, seed: m.seed, sel: !!(g.sel && g.sel.f === m.f && g.sel.r === m.r && !m.from), a: m.fadeIn ? fi : 1 }; }) });
    v.className = 'on'; c.cv[1].className = ''; }
  function point(c, e){ var v = c.cv[0], R = v.getBoundingClientRect ? v.getBoundingClientRect() : { left: 0, top: 0, width: c.box.clientWidth, height: c.box.clientHeight }; return c.film.pick(v.width, v.height, (e.clientX - R.left) * v.width / R.width, (e.clientY - R.top) * v.height / R.height, c.g.pieces); }
  function show(c){ c.box.classList.add('ui'); clearTimeout(c.hide); c.hide = setTimeout(function(){ c.box.classList.remove('ui'); }, 2600); }
  function play(o){
    o = o || {}; if (cur) stop(true);
    if (!D.getElementById('hc-css')) D.head.appendChild(el('style', { id: 'hc-css', textContent: CSS }));
    var c = cur = { o: o, images: {}, still: o.still === undefined ? wantsStill() : !!o.still, scale: 1, gs: 1, tier: 0, front: 1, shown: -1, at: 0, from: 0, started: false, paused: false, synced: 0, w0: 0, n: 0, said: '', back: D.activeElement };
    var b = c.box = el('section', { className: 'hc ui' + (c.still ? ' still' : '') + (get(WORDS) === 'off' ? ' nowords' : ''), tabIndex: -1 }); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', 'Homecoming, a short scene');
    c.cv = [el('canvas', {}), el('canvas', {})]; c.cv.forEach(function(v){ v.setAttribute('aria-hidden', 'true'); b.appendChild(v); });
    c.cap = el('p', {}); c.cap.setAttribute('aria-live', 'polite'); b.appendChild(c.cap); c.wait = el('span', { className: 'wait' }); b.appendChild(c.wait);
    var bar = el('div', {}), W = el('button', { type: 'button', textContent: 'Subtitles' }); c.sound = el('button', { type: 'button' }); c.skip = el('button', { type: 'button', textContent: 'Skip' }); c.skip.setAttribute('data-homecoming', 'skip');
    c.back = el('button', { type: 'button', textContent: 'Back to her' }); c.back.hidden = true; c.back.setAttribute('data-homecoming', 'back'); c.back.onclick = function(){ if (c.g && c.g.on){ c.g.phase = 'end'; c.g.end = 0; c.g.busy = 0; } };
    [c.back, W, c.sound, c.skip].forEach(function(x){ bar.appendChild(x); }); b.appendChild(bar);
    var wordsUI = function(){ var on = !b.classList.contains('nowords'); W.setAttribute('aria-pressed', String(on)); W.textContent = on ? 'Subtitles on' : 'Subtitles off'; }; wordsUI();
    W.onclick = function(){ b.classList.toggle('nowords'); put(WORDS, b.classList.contains('nowords') ? 'off' : 'on'); wordsUI(); show(c); };
    c.sound.onclick = function(){ if (root.SquarelessSfx && root.SquarelessSfx.toggle) root.SquarelessSfx.toggle(); levels(c); sync(c); show(c); };
    c.skip.onclick = function(){ stop(true); };
    b.addEventListener('pointermove', function(){ show(c); }); b.addEventListener('pointerup', function(e){ show(c); if (c.g && c.g.on){ if (!(e.target && e.target.tagName === 'BUTTON')) tap(c, point(c, e)); return; } sync(c); });
    c.key = function(e){ if (c !== cur) return; var k = e.key, onButton = e.target && e.target.tagName === 'BUTTON' && b.contains(e.target); e.stopPropagation();
      if (c.g && c.g.on && !onButton){ var g = c.g, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k]; if (d){ e.preventDefault(); g.kb = true; g.cur = { f: Math.max(1, Math.min(8, g.cur.f + d[0])), r: Math.max(1, Math.min(8, g.cur.r + d[1])) }; return; } if (k === 'Enter' || k === ' '){ e.preventDefault(); g.kb = true; tap(c, { f: g.cur.f, r: g.cur.r, ground: { f: g.cur.f, r: g.cur.r } }); return; } } if (k === 'Escape'){ e.preventDefault(); stop(true); } else if (k === ' ' && !onButton){ e.preventDefault(); hold(c, !c.paused); show(c); } else if (k === 'Tab'){ show(c); var B = (c.back.hidden ? [] : [c.back]).concat([W, c.sound, c.skip]), i = B.indexOf(D.activeElement); e.preventDefault(); B[(i + (e.shiftKey ? B.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % B.length].focus(); } };
    root.addEventListener('keydown', c.key, true);
    c.vis = function(){ if (D.hidden){ c.was = c.paused; hold(c, true); } else if (!c.was) hold(c, false); }; D.addEventListener('visibilitychange', c.vis);
    c.lev = function(){ if (c === cur) levels(c); }; root.addEventListener('squareless-audio', c.lev);
    // the sound has to be started by the same tap that opened the film, so it starts silent here and is rewound at the first picture
    c.music = new root.Audio('/homecoming/music.mp3'); c.voices = new root.Audio('/homecoming/' + F.VOICES); c.air = new root.Audio('/scene-audio/homecoming-night.mp3'); [c.music, c.voices, c.air].forEach(function(a){ a.preload = 'auto'; a.muted = true; var p = a.play(); if (p && p.catch) p.catch(function(){}); });
    if (!o.noGame) engine(c);
    try { root.SquarelessMusic.hush(true); } catch (e) {} try { root.SquarelessVoices.stop(); } catch (e) {}
    D.body.classList.add('hc-on'); D.body.appendChild(b); levels(c); show(c); b.focus({ preventScroll: true });
    c.ready = function(bad){
      if (c !== cur) return; if (bad > F.ART.length / 2){ if (!c.v) stop(true); return; }
      c.film = F.create({ images: c.images, canvas: function(w, h){ return el('canvas', { width: w, height: h }); } }); if (!c.started && !c.v) startLive(c);
    };
    var src = !c.still && videoFor(c); if (src) videoStart(c, src); else load(c).then(c.ready);
  }
  function startLive(c){ if (c.started) return; c.wait.remove(); c.started = true; c.at = 0; if (!c.still) measure(c); c.from = now(); levels(c); sync(c, true); frame(c); }
  function stop(skipped){
    var c = cur; if (!c) return; cur = null; clearTimeout(c.hide); clearTimeout(c.vto); if (c.abort) c.abort.abort(); if (c.v) try { c.v.pause(); c.v.removeAttribute('src'); c.v.load(); } catch (e) {} if (c.url && c.url.indexOf('blob:') === 0) URL.revokeObjectURL(c.url); [c.music, c.voices, c.air].forEach(function(a){ try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} });
    root.removeEventListener('keydown', c.key, true); D.removeEventListener('visibilitychange', c.vis); root.removeEventListener('squareless-audio', c.lev); c.box.remove(); D.body.classList.remove('hc-on');
    try { root.SquarelessMusic.hush(false); } catch (e) {} put('squareless-film-homecoming', '1'); if (c.back && c.back.focus && D.contains(c.back)) c.back.focus({ preventScroll: true }); if (c.o.onDone) c.o.onDone(!!skipped);
  }
  root.SqHomecoming = { play: play, stop: function(){ stop(true); }, playing: function(){ return !!cur; }, get mode(){ return cur ? (cur.v && !cur.live ? 'video' : cur.still ? 'still' : 'film') : ''; }, get second(){ return cur ? time(cur) : 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
