// site/film-video.js: the one framework both films play on (site/homecoming and site/origins, v4.17). Each film is a video made ahead of
// time from its own film.js (tools/films/video.mjs), 60 pictures a second, in three cuts: wide (1920 by 1080, big screens), small
// (1280 by 720: phones on their side, weak devices, data saver) and tall (720 by 1280: phones held upright). The whole video is loaded
// before the film starts, with the share loaded shown, and the players lay the words and the sound over it and cut to the live game
// and back. A browser that can't play H.264 gets '' from pick() and the player draws the film live, as before.
// The short films and Why We Play (v4.18) use the same pieces through site/film-play.js.
// window.SqFilmVideo = { pick(box) -> 'wide' | 'small' | 'tall' | '', preload(url, onShare(0-1), signal) -> Promise(object URL),
//   preloadAll(urls, onShare, signal) -> Promise([object URLs]), gameFit(c, t0) }
;(function(root){
  'use strict';
  function pick(box){
    try { var v = root.document.createElement('video'); if (!v.canPlayType || !v.canPlayType('video/mp4; codecs="avc1.640028"')) return ''; } catch (e) { return ''; }
    var w = box.clientWidth || root.innerWidth || 0, h = box.clientHeight || root.innerHeight || 0, d = Math.min(root.devicePixelRatio || 1, 3), N = root.navigator || {}, C = N.connection || {};
    if (h > w * 1.15) return 'tall';
    var weak = !!(C.saveData || (N.deviceMemory && N.deviceMemory <= 4) || (N.hardwareConcurrency && N.hardwareConcurrency <= 4));
    return !weak && Math.max(w, h) * d >= 1600 ? 'wide' : 'small';
  }
  // the whole file, read as it comes so the share can be shown; if the browser can't stream it, the address itself (it then plays while loading)
  function preload(url, onShare, signal){
    if (!root.fetch || !root.URL || !URL.createObjectURL) return Promise.resolve(url);
    return fetch(url, { signal: signal }).then(function(r){
      if (!r.ok) throw new Error('film video ' + r.status);
      var n = +r.headers.get('content-length') || 0, body = r.body;
      if (!body || !body.getReader || !n) return r.blob().then(function(b){ onShare && onShare(1); return URL.createObjectURL(b); });
      var reader = body.getReader(), parts = [], got = 0;
      return (function next(){ return reader.read().then(function(x){ if (x.done) return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' })); parts.push(x.value); got += x.value.length; if (onShare) onShare(Math.min(1, got / n)); return next(); }); })();
    });
  }
  // the game cut: as many pixels as keep it at 60 pictures a second on this device. c.gs (1 at first) shrinks when a picture takes too long
  // and grows back when there is room; the canvas is only resized when that changes by a tenth
  function gameFit(c, ms){
    if (ms !== undefined){ c.gms = c.gms ? c.gms * .8 + ms * .2 : ms; if (c.gms > 13 && c.gs > .3){ c.gs *= .85; c.gms = 0; } else if (c.gms < 6 && c.gs < 1){ c.gs = Math.min(1, c.gs * 1.08); c.gms = 0; } return; }
    var v = c.cv[0], w = Math.max(2, c.box.clientWidth), h = Math.max(2, c.box.clientHeight), d = Math.min(root.devicePixelRatio || 1, 2), k = Math.min(d, Math.sqrt(1.6e6 * (c.gs || 1) / (w * h)));
    var W = Math.round(w * k), H = Math.round(h * k); if (!v.width || Math.abs(W - v.width) / v.width > .1 || Math.abs(H - v.height) / v.height > .1){ v.width = W; v.height = H; }
  }
  // several files at once (a film in parts), the share counted in bytes across all of them; resolves to their object URLs in order
  function preloadAll(urls, onShare, signal){
    if (!root.fetch || !root.URL || !URL.createObjectURL) return Promise.resolve(urls.slice());
    var got = urls.map(function(){ return 0; }), size = urls.map(function(){ return 0; }), tell = function(){ var a = 0, b = 0; for (var i = 0; i < urls.length; i++){ a += got[i]; b += size[i] || 4e7; } if (onShare) onShare(Math.min(1, a / b)); };
    return Promise.all(urls.map(function(u, i){ return fetch(u, { signal: signal }).then(function(r){
      if (!r.ok) throw new Error('film video ' + r.status); size[i] = +r.headers.get('content-length') || 0; var body = r.body;
      if (!body || !body.getReader) return r.blob().then(function(b){ got[i] = size[i] = b.size; tell(); return URL.createObjectURL(b); });
      var reader = body.getReader(), parts = [];
      return (function next(){ return reader.read().then(function(x){ if (x.done){ size[i] = got[i]; tell(); return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' })); } parts.push(x.value); got[i] += x.value.length; tell(); return next(); }); })();
    }); }));
  }
  root.SqFilmVideo = { pick: pick, preload: preload, preloadAll: preloadAll, gameFit: gameFit };
})(typeof window !== 'undefined' ? window : globalThis);
