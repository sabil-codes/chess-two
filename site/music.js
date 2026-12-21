// site/music.js: the 8-bit music for Squareless Chess. Tracks are listed in site/music/index.js (made by
// tools/music/studio-music.py): each has the synthesizer version (tools/music/chiptune.py, with its exact loop length)
// and, when the overnight run made one, an Imagination Studio version. The Studio one opens the first time, and the two
// take turns: while a theme plays (each hands over to the other) and from one game to the next. A Studio song fades out
// at its end, so its loop points and level come from tools/music/loops.py and the turn is blended into the sound itself.
// window.SquarelessMusic.play(id) loops a theme, .jingle(id) plays a short one once, .stop(), .duck(bool),
// .on() / .setOn(bool) / .toggle() (remembered), .sync() after the Sound button. Silent while the site's sound is off.
// Browsers only allow sound after the first click or key press, so a theme asked for earlier starts then.
;(function(root){
  'use strict';
  var KEY = 'squareless-music', BASE = '/music/', VOL = .42;
  var ctx = null, out = null, cur = null, want = null, on = true, list = null, cache = {}, ducked = false, talk = 0, loading = false, FADE = .35;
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
    try { ctx = new A(); out = ctx.createGain(); out.gain.value = VOL;
      var lim = ctx.createDynamicsCompressor && ctx.createDynamicsCompressor();      // holds back the peaks where two versions overlap
      if (lim){ lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2; out.connect(lim); lim.connect(ctx.destination); } else out.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  function unlocked(){ return ctx && ctx.state !== 'suspended' && ctx.state !== 'interrupted'; }
  // phones do not count the start of a touch as permission to play sound, only its end, so this listens to both and keeps
  // listening (a phone call or a headset change can stop the sound again)
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function(t){
    root.addEventListener && root.addEventListener(t, function(){
      if (ctx && ctx.state === 'running' && (cur || loading || !want)) return;
      var c = ac(); if (!c) return;
      var go = function(){ if (want && !cur && !loading) start(want.id, want.loop); };
      if (c.state !== 'running'){ var r = c.resume(); if (r && r.then) r.then(go, function(){}); } else go();
    }, { passive: true });
  });
  // a character speaking (site/voices.js) pulls the music down under the voice
  if (root.addEventListener) root.addEventListener('squareless-say', function(e){
    var d = e.detail || {}; if (d.end && d.last === false) return;   // an older line ended while a newer one is being said
    clearTimeout(talk); talk = 0;
    if (!d.end) talk = setTimeout(function(){ talk = 0; level(.6); }, (d.ms || 2000) + 4000);
    level(d.end ? .6 : .2);
  });
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function(){
    if (!ctx) return; if (root.document.hidden) ctx.suspend && ctx.suspend(); else ctx.resume && ctx.resume();
  });
  // the file to play: kind 'studio' or 'synth', or their turns (remembered; the Studio one goes first)
  function pick(id, kind){
    var e = list && list[id]; if (!e) return null;
    if (e.synth && e.studio && !kind){
      var n = 0; try { n = +(localStorage.getItem('squareless-music-turn-' + id) || 0); localStorage.setItem('squareless-music-turn-' + id, n + 1); } catch (x) {}
      kind = n % 2 ? 'synth' : 'studio';
    }
    var both = !!(e.synth && e.studio), p = e.points || {};
    if (e.studio && (kind === 'studio' || !e.synth)) return { url: BASE + id + '.studio.' + e.studio, kind: 'studio', both: both, from: p.from || 0, loop: p.to || 0, blend: p.loops, gain: p.gain || 1 };
    return e.synth ? { url: BASE + id + '.' + e.synth, kind: 'synth', both: both, from: 0, loop: e.loop || 0, gain: 1 } : null;
  }
  // the seconds before the jump back become a blend into the seconds before the place it jumps to, so the turn has no seam
  function seamless(b, p){
    if (!p.blend || !ctx.createBuffer || p.from < FADE || p.loop > b.duration) return b;
    var sr = b.sampleRate, from = Math.round(p.from * sr), to = Math.round(p.loop * sr), w = Math.round(FADE * sr), o = ctx.createBuffer(b.numberOfChannels, to, sr);
    for (var c = 0; c < b.numberOfChannels; c++){
      var d = b.getChannelData(c), x = o.getChannelData(c); x.set(d.subarray(0, to));
      for (var i = 0; i < w; i++){ var k = i / w * Math.PI / 2; x[to - w + i] = d[to - w + i] * Math.cos(k) + d[from - w + i] * Math.sin(k); }
    }
    return o;
  }
  function buffer(p){
    var url = p.url;
    if (!cache[url]) cache[url] = root.fetch(url).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function(ab){ return new Promise(function(ok, no){ ctx.decodeAudioData(ab, ok, no); }); })
      .then(function(b){ return seamless(b, p); })
      .catch(function(e){ delete cache[url]; throw e; });
    return cache[url];
  }
  function volume(){ return ducked ? .35 : talk ? .45 : 1; }
  function level(secs){
    if (!cur || !ctx || !cur.loop) return;
    try { var t = ctx.currentTime, g = cur.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(volume() * cur.gain, t + secs); } catch (e) {}
  }
  function fadeOut(node, secs){
    if (!node) return;
    try { var t = ctx.currentTime; node.g.gain.cancelScheduledValues(t); node.g.gain.setValueAtTime(node.g.gain.value, t); node.g.gain.linearRampToValueAtTime(0, t + secs); node.s.stop(t + secs + .05); } catch (e) {}
  }
  var seq = 0;
  function start(id, loop, kind, fade){
    if (!allowed() || !unlocked() || !root.fetch) return;
    var my = ++seq; loading = true;
    loadList(function(){
      if (my !== seq) return;
      var p = pick(id, kind); if (!p){ loading = false; return; }
      buffer(p).then(function(b){
        if (my !== seq) return;
        loading = false; if (!allowed()) return;
        fadeOut(cur, fade || .5);
        var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b;
        var end = p.loop && p.loop <= b.duration + .01 ? Math.min(p.loop, b.duration) : 0;   // (a blended buffer ends within a sample of its loop point)
        if (loop){ s.loop = true; if (end && (p.kind === 'synth' || p.blend)){ s.loopStart = p.from; s.loopEnd = end; } }   // a song that cannot loop fades out by itself under the other version
        var t = ctx.currentTime, node = { id: id, s: s, g: g, loop: loop, gain: p.gain }; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume() * p.gain, t + (loop ? .6 : .05));
        s.connect(g); g.connect(out); s.start(t); cur = node;
        if (!loop) s.onended = function(){ if (cur === node) cur = null; };
        else if (p.both) handOver(node, p, t, end || b.duration - 1.5);
      }).catch(function(){ if (my === seq) loading = false; });
    });
  }
  // after about a minute (one play of a song that cannot loop) the theme's other version takes over, on the beat of the turn
  function handOver(node, p, t, end){
    var len = end - p.from, turns = p.kind === 'studio' && p.blend ? Math.max(1, Math.round(50 / len)) : 1;
    var at = t + end + (turns - 1) * len, other = p.kind === 'studio' ? 'synth' : 'studio', ready = false;
    (function wait(){
      if (cur !== node) return;
      var left = at - ctx.currentTime;      // the sound's own clock: it stands still while the tab is hidden
      if (left < 8 && !ready){ ready = true; var q = pick(node.id, other); if (q) buffer(q).catch(function(){}); }
      if (left > .06){ setTimeout(wait, Math.max(20, Math.min(1000, left * 500))); return; }
      if (want && want.id === node.id) start(node.id, true, other, 1.2);
    })();
  }
  function play(id){
    if (cur && cur.id === id && cur.loop) return;
    if (loading && want && want.id === id && want.loop) return;
    want = { id: id, loop: true }; start(id, true);
  }
  function jingle(id){
    want = null; seq++; loading = false;
    fadeOut(cur, .25); cur = null;
    if (allowed() && unlocked()) start(id, false);
  }
  function stop(secs){ want = null; seq++; loading = false; fadeOut(cur, secs === undefined ? .6 : secs); cur = null; }
  function duck(d){
    ducked = !!d; level(.3);
  }
  function sync(){
    if (!allowed()){ var w = want; stop(.2); want = w; return; }
    if (want && !cur && !loading && unlocked()) start(want.id, want.loop);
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
