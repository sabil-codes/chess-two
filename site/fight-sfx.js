// site/fight-sfx.js: the sound of the boxing match beside the board: padded gloves, blocks, swings, feet and the floor,
// all low and soft. No crowd, no bell, nothing that runs on by itself. It listens to the page's 'squareless-fight' events (site/fight3d.js) and plays pieces of one
// file, site/sounds/fight.mp3, made in code by tools/music/fight-sounds.mjs (no recordings, so nothing to credit).
// It has no switch and no sound context of its own: site/sfx.js lends both (audio()), so the Sound button, the
// remembered choice and the first tap on a phone all work here too. It only listens, and never changes the match.
//
// window.SquarelessFightOpts, set by the page, all optional:
//   live()  false while nothing should be heard (paused, or no game yet)
// window.SquarelessFightSfx = {handle(event), ready(), LEVEL, SHEET}
;(function(root){
  'use strict';
  // where each sound is in the file: name: [start, length] in seconds. Rewritten by the tool, never by hand
  var SHEET = {"file":"fight.mp3?v=35bb5fb9","at":{"light0":[0.12,0.4],"light1":[0.64,0.4],"light2":[1.16,0.4],"heavy0":[1.68,0.5],"heavy1":[2.3,0.5],"heavy2":[2.92,0.5],"body0":[3.54,0.4],"body1":[4.06,0.4],"block0":[4.58,0.32],"block1":[5.02,0.32],"block2":[5.46,0.32],"swish0":[5.9,0.2],"swish1":[6.22,0.22],"swish2":[6.56,0.24],"step0":[6.92,0.22],"step1":[7.26,0.22],"step2":[7.6,0.22],"step3":[7.94,0.22],"fall0":[8.28,1.15],"fall1":[9.55,1.15]}}; // GENERATED
  // how loud each thing is, before the site's own effects level: under the pieces on the board
  var LEVEL = { light: .2, heavy: .28, body: .26, block: .12, swish: .06, step: .03, fall: .32 };
  var MAX = 6;   // sounds at once
  var buf = null, bytes = null, loading = false, fails = 0, shift = 0, bus = null, live = [], lastPick = {}, stepAt = 0, hitAt = 0, talk = 0;
  function opt(k){ var o = root.SquarelessFightOpts; try { return !(o && typeof o[k] === 'function' && o[k]() === false); } catch (e) { return true; } }
  function audio(){ var S = root.SquarelessSfx; return S && S.audio ? S.audio() : null; }
  function muted(){ var S = root.SquarelessSfx; return !S || !S.audio || S.muted(); }

  // ---------- the file: fetched when the ring first moves with the sound on, opened once a tap has allowed sound ----------
  function load(){
    if (buf || loading || fails > 2 || !SHEET.file || !root.fetch) return;
    if (!bytes){
      loading = true;
      root.fetch('/sounds/' + SHEET.file).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function(ab){ bytes = ab; loading = false; load(); }).catch(function(){ loading = false; fails++; });
      return;
    }
    var a = audio(); if (!a) return; loading = true; var ab = bytes; bytes = null;
    var bad = function(){ loading = false; fails = 9; };
    try { a.ctx.decodeAudioData(ab, function(b){ loading = false; shift = lag(b); buf = b; }, bad); } catch (e) { bad(); }
  }
  // decoders put a little silence in front of an .mp3, not all the same: see where the first glove really lands
  function lag(b){
    var p = SHEET.at.light0, d = b.getChannelData(0), sr = b.sampleRate; if (!p) return 0;
    for (var i = Math.max(0, Math.floor((p[0] - .08) * sr)), n = Math.min(d.length, Math.floor((p[0] + .09) * sr)); i < n; i++) if (Math.abs(d[i]) > .05) return i / sr - p[0];
    return 0;
  }

  // ---------- playing ----------
  function wires(a){
    if (bus && bus.ctx === a.ctx) return bus;
    var g = function(to){ var n = a.ctx.createGain(); n.gain.value = 1; n.connect(to); return n; };
    return bus = { ctx: a.ctx, ring: g(a.out) };
  }
  function pick(kind){ // never the same take twice in a row
    var n = 0; while (SHEET.at[kind + n]) n++;
    if (!n) return kind; var i = Math.floor(Math.random() * n); if (i === lastPick[kind]) i = (i + 1) % n; lastPick[kind] = i; return kind + i;
  }
  function play(name, vol, o){
    var a = audio(), at = SHEET.at[name]; if (!a || !buf || !at || vol <= 0) return null; o = o || {};
    if (live.length >= MAX && !o.must) return null;
    var c = a.ctx, w = wires(a), t = c.currentTime + (o.delay || 0), s = c.createBufferSource(), g = c.createGain(), out = g, v = { s: s, g: g, name: name, t: t };
    s.buffer = buf; s.playbackRate.value = o.rate || 1; g.gain.value = vol;
    if (o.pan && c.createStereoPanner){ out = c.createStereoPanner(); out.pan.value = Math.max(-.6, Math.min(.6, o.pan)); g.connect(out); }
    s.connect(g); out.connect(w.ring); s.start(t, Math.max(0, at[0] + shift), at[1]);
    live.push(v); s.onended = function(){ var i = live.indexOf(v); if (i >= 0) live.splice(i, 1); try { out.disconnect(); } catch (e) {} };
    return v;
  }
  function ramp(p, to, secs, t){ p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + secs); }
  function hush(v, secs){ if (!v || !bus) return; try { var t = bus.ctx.currentTime; ramp(v.g.gain, 0, secs, t); v.s.stop(t + secs + .02); } catch (e) {} }

  function stopAll(secs){ live.slice().forEach(function(v){ hush(v, secs); }); }

  // ---------- what happens in the ring ----------
  function handle(e){
    if (!e || !e.type) return;
    if (muted()){ if (live.length) stopAll(.05); return; }
    load();
    if (!opt('live')){ if (live.length) stopAll(.25); return; }
    var a = audio(); if (!a || !buf) return;
    var t = a.ctx.currentTime, p = Math.max(0, e.power || 0), pan = (e.x || 0) * .5, tune = .94 + Math.random() * .1;
    if (e.type === 'swing') play(pick('swish'), LEVEL.swish * (.5 + Math.min(2.2, p) * .4), { pan: pan, rate: tune });
    else if (e.type === 'block') play(pick('block'), LEVEL.block * (.6 + Math.min(1.5, p) * .4), { pan: pan, rate: tune });
    else if (e.type === 'hit'){
      var kind = e.y < .62 ? 'body' : p >= 1.6 ? 'heavy' : 'light', again = t - hitAt < .6 ? .6 : 1; hitAt = t;   // a flurry gets quieter, not louder
      play(pick(kind), LEVEL[kind] * Math.min(1.1, .6 + p * .25) * again, { pan: pan, rate: tune, must: 1 });
    }
    else if (e.type === 'fall') play(pick('fall'), LEVEL.fall * Math.min(1.1, .6 + p * .3), { pan: pan, rate: tune, must: 1 });
    else if (e.type === 'step'){ if (t - stepAt < .16 || live.length > 3) return; stepAt = t; play(pick('step'), LEVEL.step * (.7 + Math.random() * .5), { pan: pan, rate: tune }); }
  }
  // a character speaking comes first: the gloves drop under the voice (music.js does the same)
  function duck(on, secs){ if (!bus) return; try { var t = bus.ctx.currentTime; ramp(bus.ring.gain, on ? .5 : 1, secs, t); } catch (e) {} }
  if (root.addEventListener){
    root.addEventListener('squareless-fight', function(ev){ try { handle(ev.detail); } catch (e) {} }); // sound is never a reason to stop the show
    root.addEventListener('squareless-say', function(ev){
      var d = ev.detail || {}; if (d.end && d.last === false) return;
      clearTimeout(talk); if (!d.end) talk = setTimeout(function(){ duck(false, .6); }, (d.ms || 2000) + 4000);
      duck(!d.end, d.end ? .6 : .2);
    });
  }
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function(){ if (root.document.hidden) stopAll(.15); });
  root.SquarelessFightSfx = { handle: handle, ready: function(){ return !!buf; }, LEVEL: LEVEL, SHEET: SHEET };
})(typeof window !== 'undefined' ? window : globalThis);
