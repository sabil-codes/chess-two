// site/film-play.js: the player for the films that are only video, with or without games between their parts (v4.18): the short films
// and Why We Play. It uses the same framework as Homecoming and Without End (site/film-video.js): the cut is picked for the screen
// (big screens get 1920 by 1080, phones and weak devices 1280 by 720; a phone held upright gets the 1280 by 720 cut fitted to its width),
// every part is loaded whole before the film starts, with the share loaded shown, and the video plays at 60 pictures a second. A game
// stops the film and draws on a canvas over it, sized to keep 60 a second (SqFilmVideo.gameFit), and the film goes on when you are done.
// window.SqFilmPlay = { play(spec), playing() }
//   spec = { title, steps: [{ video: '/films/x/film' } | { game: i }], end: 'line for the end screen', game(i) -> { draw, down, move, up, over },
//            bed(i) -> sound url for game i, files: [scripts and pictures to have before the start, each { src, test } or { img, key }] }
;(function(root){
  'use strict';
  var doc = root.document, cur = null;
  function el(tag, cls, text){ var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function css(){ if (doc.getElementById('fp-css')) return; var s = el('style'); s.id = 'fp-css'; s.textContent =
    '.fp{position:fixed;inset:0;z-index:9999;background:#000;color:#fff;font:15px/1.4 Geist,system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.fp video,.fp canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}.fp .off{display:none}' +
    '.fp-top{position:absolute;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));display:flex;gap:8px;z-index:3}' +
    '.fp-b{border:0;border-radius:999px;padding:9px 16px;font:inherit;font-weight:600;color:#fff;background:rgba(10,14,22,.6);cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
    '.fp-b:hover{background:rgba(30,36,50,.8)}.fp-b.main{background:#f2e6c9;color:#141824;padding:12px 26px;font-size:17px}' +
    '.fp-mid{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;text-align:center;padding:24px;z-index:2;pointer-events:none}.fp-mid>*{pointer-events:auto}' +
    '.fp-mid h2{font-size:clamp(22px,4vw,34px);font-weight:600}.fp-mid p{opacity:.8;max-width:34em}' +
    '.fp-bar{width:min(320px,70vw);height:4px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden}.fp-bar i{display:block;height:100%;width:0;background:#f2e6c9;transition:width .2s}' +
    '.fp-low{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:0;right:0;display:flex;justify-content:center;gap:10px;z-index:3;pointer-events:none}.fp-low>*{pointer-events:auto}';
    doc.head.appendChild(s); }
  function get1(f){ return new Promise(function(ok, no){
    if (f.img){ var im = new Image(); im.onload = function(){ ok(im); }; im.onerror = no; im.src = f.img; return; }
    if (f.test && f.test()) return ok(); var s = el('script'); s.src = root.C2V ? root.C2V(f.src) : f.src; s.onload = function(){ ok(); }; s.onerror = no; doc.head.appendChild(s); }); }

  function play(spec){
    if (cur) stop(cur); css();
    var c = { spec: spec, i: -1, mute: false, urls: [], images: {}, abort: root.AbortController ? new AbortController() : null, raf: 0 };
    var box = c.box = el('div', 'fp'), v = c.v = el('video', 'off'), cv = el('canvas', 'off'), top = el('div', 'fp-top'), mid = c.mid = el('div', 'fp-mid'), low = c.low = el('div', 'fp-low');
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; c.cv = [cv]; c.ctx = cv.getContext('2d'); c.gs = 1;
    var snd = el('button', 'fp-b', 'Sound on'), close = el('button', 'fp-b', 'Close');
    snd.onclick = function(){ c.mute = !c.mute; v.muted = c.mute; if (c.bed) c.bed.muted = c.mute; snd.textContent = c.mute ? 'Sound off' : 'Sound on'; };
    close.onclick = function(){ stop(c); }; top.append(snd, close); box.append(v, cv, mid, low, top); doc.body.appendChild(box); cur = c;
    c.key = function(e){ if (e.key === 'Escape'){ if (!doc.fullscreenElement) stop(c); } else if (e.key === ' ' && !c.game && c.i >= 0){ e.preventDefault(); if (v.paused) v.play(); else v.pause(); } };
    doc.addEventListener('keydown', c.key);
    v.addEventListener('ended', function(){ if (c === cur && !c.game) next(c); });
    v.addEventListener('error', function(){ if (c === cur && c.i >= 0) say(c, 'This film could not play in this browser.', 'Close', function(){ stop(c); }); });
    // which cut: an upright phone gets the small cut, fitted to its width
    var cut = root.SqFilmVideo ? root.SqFilmVideo.pick(box) : ''; if (cut !== 'wide') cut = 'small';
    var vids = spec.steps.filter(function(s){ return s.video; }).map(function(s){ return s.video + '-' + cut + '.mp4'; });
    var bar = el('div', 'fp-bar'), fill = el('i'), line = el('p', '', 'Loading the film · 0%'); bar.appendChild(fill);
    mid.replaceChildren(el('h2', '', spec.title), bar, line);
    var files = (spec.files || []).reduce(function(p, f){ return p.then(function(){ return get1(f).then(function(im){ if (f.key) c.images[f.key] = im; }); }); }, Promise.resolve());
    Promise.all([root.SqFilmVideo.preloadAll(vids, function(s){ var n = Math.floor(s * 100); fill.style.width = n + '%'; line.textContent = 'Loading the film · ' + n + '%'; }, c.abort && c.abort.signal), files])
      .then(function(r){ if (c !== cur) return r[0].forEach(free); c.urls = r[0]; fill.style.width = '100%'; line.textContent = 'Ready';
        var go = el('button', 'fp-b main', 'Play'); go.onclick = function(){ try { if (box.requestFullscreen) box.requestFullscreen().catch(function(){}); } catch (e) {} c.i = -1; c.vi = 0; next(c); };
        mid.replaceChildren(el('h2', '', spec.title), go); go.focus(); })
      .catch(function(e){ if (c !== cur || (e && e.name === 'AbortError')) return; say(c, 'The film could not load. Check the connection and try again.', 'Close', function(){ stop(c); }); });
    return c;
  }
  function free(u){ if (u && u.indexOf('blob:') === 0) URL.revokeObjectURL(u); }
  function say(c, text, label, fn, label2, fn2){ var b = el('button', 'fp-b main', label); b.onclick = fn; var kids = [el('h2', '', text), b];
    if (label2){ var b2 = el('button', 'fp-b', label2); b2.onclick = fn2; kids.push(b2); } c.mid.replaceChildren.apply(c.mid, kids); c.low.replaceChildren(); }
  function next(c){
    if (c !== cur) return; endGame(c); c.i++; var s = c.spec.steps[c.i]; c.mid.replaceChildren(); c.low.replaceChildren();
    if (!s){ c.v.pause(); return say(c, c.spec.end || c.spec.title, 'Watch again', function(){ c.i = -1; c.vi = 0; next(c); }, 'Close', function(){ stop(c); }); }
    if (s.video){ var v = c.v, u = c.urls[c.vi++]; c.cv[0].classList.add('off'); v.classList.remove('off'); if (v.src !== u) v.src = u; v.muted = c.mute; try { v.currentTime = 0; } catch (e) {}
      var p = v.play(); if (p && p.catch) p.catch(function(){ if (c === cur) say(c, c.spec.title, 'Play', function(){ c.mid.replaceChildren(); v.play(); }); });
      var after = c.spec.steps[c.i + 1]; if (after && after.game !== undefined){ var sk = el('button', 'fp-b', 'Skip to the game'); sk.onclick = function(){ v.pause(); next(c); }; c.low.replaceChildren(sk); }
      return; }
    startGame(c, s.game);
  }
  function startGame(c, i){
    var G = c.spec.game(i, c.images); if (!G){ return next(c); } c.game = G; c.v.pause(); c.v.classList.add('off'); var cv = c.cv[0]; cv.classList.remove('off');
    var bu = c.spec.bed && c.spec.bed(i); if (bu){ var a = c.bed = new Audio(bu); a.loop = true; a.volume = .7; a.muted = c.mute; var p = a.play(); if (p && p.catch) p.catch(function(){}); }
    var go = el('button', 'fp-b', 'Skip the game'); go.onclick = function(){ next(c); }; c.low.replaceChildren(go); c.done = false;
    var at = function(e){ var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = function(e){ var p = at(e); if (G.down(p[0], p[1])){ try { cv.setPointerCapture(e.pointerId); } catch (x) {} } };
    cv.onpointermove = function(e){ var p = at(e); G.move(p[0], p[1]); };
    cv.onpointerup = cv.onpointercancel = function(e){ var p = at(e); G.up(p[0], p[1]); };
    var last = 0, F = root.SqFilmVideo;
    (function frame(t){ if (c !== cur || c.game !== G) return; c.raf = root.requestAnimationFrame(frame); var dt = last ? (t - last) / 1000 : 0; last = t;
      var t0 = root.performance ? performance.now() : Date.now(); F.gameFit(c); G.draw(c.ctx, cv.width, cv.height, dt);
      // the cost of a picture is what drawing took, or how late this frame came (a browser may draw the canvas after this code has run)
      var ms = (root.performance ? performance.now() : Date.now()) - t0; if (dt > 0 && dt < .5) ms = Math.max(ms, dt * 1000 - 17); F.gameFit(c, ms);
      if (G.over && !c.done){ c.done = true; go.textContent = 'Continue the film'; go.className = 'fp-b main'; } })(0);
  }
  function endGame(c){ if (!c.game) return; c.game = null; root.cancelAnimationFrame(c.raf); var cv = c.cv[0]; cv.onpointerdown = cv.onpointermove = cv.onpointerup = cv.onpointercancel = null;
    if (c.bed){ c.bed.pause(); c.bed = null; } }
  function stop(c){ if (!c) return; if (c.abort) c.abort.abort(); endGame(c); c.v.pause(); c.v.removeAttribute('src'); try { c.v.load(); } catch (e) {} c.urls.forEach(free); c.urls = [];
    doc.removeEventListener('keydown', c.key); if (doc.fullscreenElement && doc.exitFullscreen) doc.exitFullscreen().catch(function(){}); c.box.remove(); if (cur === c) cur = null; }
  root.SqFilmPlay = { play: play, playing: function(){ return !!cur; } };
})(window);
