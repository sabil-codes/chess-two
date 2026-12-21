// site/music.js: the 8-bit music for Squareless Chess. Tracks are listed in site/music/index.js (made by
// tools/music/studio-music.py): each has the synthesizer version (tools/music/chiptune.py, with its exact loop length)
// and, when the overnight run made one, an Imagination Studio version; the two take turns.
// window.SquarelessMusic.play(id) loops a theme, .jingle(id) plays a short one once, .stop(), .duck(bool),
// .on() / .setOn(bool) / .toggle() (remembered), .sync() after the Sound button. Silent while the site's sound is off.
// Browsers only allow sound after the first click or key press, so a theme asked for earlier starts then.
;(function(root){
  'use strict';
  var KEY = 'squareless-music', BASE = '/music/', VOL = .42;
  var ctx = null, out = null, cur = null, want = null, on = true, list = null, cache = {}, ducked = false;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  function soundOff(){ var S = root.SquarelessSfx; return !!(S && S.muted && S.muted()); }
  function allowed(){ return on && !soundOff(); }
  function loadList(cb){
    if (list) return cb(list);
    if (root.SquarelessMusicTracks){ list = root.SquarelessMusicTracks; return cb(list); }
    var d = root.document; if (!d || !d.createElement || !d.head) return cb({});
    var sc = d.createElement('script'); sc.src = root.C2V ? root.C2V(BASE + 'index.js') : BASE + 'index.js'; sc.async = true;
    sc.onload = function(){ list = root.SquarelessMusicTracks || {}; cb(list); };
    sc.onerror = function(){ list = {}; cb(list); };
    d.head.appendChild(sc);
  }
  function ac(){
    if (ctx) return ctx;
    var A = root.AudioContext || root.webkitAudioContext; if (!A) return null;
    try { ctx = new A(); out = ctx.createGain(); out.gain.value = VOL; out.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  function unlocked(){ return ctx && ctx.state !== 'suspended'; }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function(t){
    root.addEventListener && root.addEventListener(t, function(){
      var c = ac(); if (!c) return;
      var go = function(){ if (want && !cur) start(want.id, want.loop); };
      if (c.state === 'suspended') c.resume().then(go, function(){}); else go();
    }, { once: true, passive: true });
  });
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function(){
    if (!ctx) return; if (root.document.hidden) ctx.suspend && ctx.suspend(); else ctx.resume && ctx.resume();
  });
  function pick(id){       // the synthesizer version or the Studio one, taking turns
    var e = list && list[id]; if (!e) return null;
    if (e.synth && e.studio){
      var n = 0; try { n = +(localStorage.getItem('squareless-music-turn-' + id) || 0); localStorage.setItem('squareless-music-turn-' + id, n + 1); } catch (x) {}
      return n % 2 ? { url: BASE + id + '.studio.' + e.studio, loop: 0 } : { url: BASE + id + '.' + e.synth, loop: e.loop || 0 };
    }
    return e.synth ? { url: BASE + id + '.' + e.synth, loop: e.loop || 0 } : e.studio ? { url: BASE + id + '.studio.' + e.studio, loop: 0 } : null;
  }
  function buffer(url){
    if (!cache[url]) cache[url] = root.fetch(url).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function(ab){ return new Promise(function(ok, no){ ctx.decodeAudioData(ab, ok, no); }); })
      .catch(function(e){ delete cache[url]; throw e; });
    return cache[url];
  }
  function fadeOut(node, secs){
    if (!node) return;
    try { var t = ctx.currentTime; node.g.gain.cancelScheduledValues(t); node.g.gain.setValueAtTime(node.g.gain.value, t); node.g.gain.linearRampToValueAtTime(0, t + secs); node.s.stop(t + secs + .05); } catch (e) {}
  }
  var seq = 0;
  function start(id, loop){
    if (!allowed() || !unlocked() || !root.fetch) return;
    var my = ++seq;
    loadList(function(){
      var p = pick(id); if (!p || my !== seq) return;
      buffer(p.url).then(function(b){
        if (my !== seq || !allowed()) return;
        fadeOut(cur, .5);
        var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b;
        if (loop){ s.loop = true; if (p.loop && p.loop < b.duration){ s.loopStart = 0; s.loopEnd = p.loop; } }
        var t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(ducked ? .35 : 1, t + (loop ? .6 : .05));
        s.connect(g); g.connect(out); s.start(t);
        var node = { id: id, s: s, g: g, loop: loop }; cur = node;
        if (!loop) s.onended = function(){ if (cur === node) cur = null; };
      }).catch(function(){});
    });
  }
  function play(id){
    if (cur && cur.id === id && cur.loop) return;
    want = { id: id, loop: true }; start(id, true);
  }
  function jingle(id){
    want = null; seq++;
    fadeOut(cur, .25); cur = null;
    if (allowed() && unlocked()) start(id, false);
  }
  function stop(secs){ want = null; seq++; fadeOut(cur, secs === undefined ? .6 : secs); cur = null; }
  function duck(d){
    ducked = !!d; if (!cur || !ctx) return;
    try { var t = ctx.currentTime; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(ducked ? .35 : 1, t + .3); } catch (e) {}
  }
  function sync(){
    if (!allowed()){ var w = want; stop(.2); want = w; return; }
    if (want && !cur && unlocked()) start(want.id, want.loop);
  }
  function setOn(v){ on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} sync(); }
  root.SquarelessMusic = { play: play, jingle: jingle, stop: stop, duck: duck, sync: sync, setOn: setOn,
    on: function(){ return on; }, toggle: function(){ setOn(!on); return on; }, playing: function(){ return cur ? cur.id : null; },
    wanted: function(){ return want ? want.id : null; },
    tracks: function(cb){ loadList(function(l){ cb(Object.keys(l)); }); },
    // for story mode and quick games: which theme fits
    pickFor: function(o){
      o = o || {};
      if (o.opponent === 'checkcaru' || o.opponent === 'magnum') return 'boss-' + o.opponent;
      if (o.chapter >= 1 && o.chapter <= 5) return 'battle-ch' + o.chapter;
      if (o.online) return 'battle-hard';
      return { easy: 'battle-easy', normal: 'battle-normal', hard: 'battle-hard', master: 'battle-master' }[o.mode] || 'battle-normal';
    } };
})(typeof window !== 'undefined' ? window : globalThis);
