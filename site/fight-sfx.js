// site/fight-sfx.js: the sound of the boxing match beside the board: gloves, blocks, swings, feet, the floor, the bell
// and a crowd that reacts. It listens to the page's 'squareless-fight' events (site/fight3d.js) and plays pieces of one
// file, site/sounds/fight.mp3, made in code by tools/music/fight-sounds.mjs (no recordings, so nothing to credit).
// It has no switch and no sound context of its own: site/sfx.js lends both (audio()), so the Sound button, the
// remembered choice and the first tap on a phone all work here too. It only listens, and never changes the match.
//
// window.SquarelessFightOpts, set by the page, all optional:
//   live()  false while nothing should be heard (paused, or no game yet)
//   home()  false when the crowd has no favourite (two players on one screen); else it is on the side of 'near', you
// window.SquarelessFightSfx = {handle(event), ready(), heat(), LEVEL, SHEET}
;(function(root){
  'use strict';
  // where each sound is in the file: name: [start, length] in seconds. Rewritten by the tool, never by hand
  var SHEET = {"file":"fight.mp3?v=c4695326","at":{"light0":[0.12,0.4],"light1":[0.64,0.4],"light2":[1.16,0.4],"heavy0":[1.68,0.5],"heavy1":[2.3,0.5],"heavy2":[2.92,0.5],"body0":[3.54,0.4],"body1":[4.06,0.4],"block0":[4.58,0.32],"block1":[5.02,0.32],"block2":[5.46,0.32],"swish0":[5.9,0.2],"swish1":[6.22,0.22],"swish2":[6.56,0.24],"step0":[6.92,0.22],"step1":[7.26,0.22],"step2":[7.6,0.22],"step3":[7.94,0.22],"squeak0":[8.28,0.22],"squeak1":[8.62,0.25],"fall0":[8.99,1.15],"fall1":[10.26,1.15],"bell":[11.53,2.2],"murmur":[14,8],"cheer0":[22.27,2.2],"cheer1":[24.59,2.4],"ooh0":[27.11,2],"ooh1":[29.23,2.15],"roar":[31.5,4.5],"aww":[36.12,2.7],"applause":[38.94,3.8]}}; // GENERATED
  // how loud each thing is, before the site's own effects level. A capture on the board peaks near 1: the match stays under it
  var LEVEL = { light: .5, heavy: .72, body: .62, block: .3, swish: .13, step: .075, squeak: .022, fall: .7, bell: .17, murmur: .34, crowd: 1.1 };
  var MAX = 14, QUIET = 4;   // sounds at once; seconds without a move before the crowd's murmur fades
  var buf = null, bytes = null, loading = false, fails = 0, shift = 0, bus = null, live = [], lastPick = {}, bed = null, heat = 0, heatAt = 0, said = null, over = false, stepAt = 0, talk = 0, held = null;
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
    try { a.ctx.decodeAudioData(ab, function(b){ loading = false; shift = lag(b); buf = b; var e = held; held = null; if (e && a.ctx.currentTime - e.t < 2) handle(e.e); }, bad); } catch (e) { bad(); }
  }
  // decoders put a little silence in front of an .mp3, not all the same: see where the first glove really lands
  function lag(b){
    var p = SHEET.at.light0, d = b.getChannelData(0), sr = b.sampleRate; if (!p) return 0;
    for (var i = Math.max(0, Math.floor((p[0] - .08) * sr)), n = Math.min(d.length, Math.floor((p[0] + .09) * sr)); i < n; i++) if (Math.abs(d[i]) > .12) return i / sr - p[0];
    return 0;
  }

  // ---------- playing ----------
  function wires(a){
    if (bus && bus.ctx === a.ctx) return bus;
    var g = function(to){ var n = a.ctx.createGain(); n.gain.value = 1; n.connect(to); return n; };
    return bus = { ctx: a.ctx, ring: g(a.out), crowd: g(a.out) };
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
    s.connect(g); out.connect(o.crowd ? w.crowd : w.ring); s.start(t, Math.max(0, at[0] + shift), at[1]);
    live.push(v); s.onended = function(){ var i = live.indexOf(v); if (i >= 0) live.splice(i, 1); try { out.disconnect(); } catch (e) {} };
    return v;
  }
  function ramp(p, to, secs, t){ p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + secs); }
  function hush(v, secs){ if (!v || !bus) return; try { var t = bus.ctx.currentTime; ramp(v.g.gain, 0, secs, t); v.s.stop(t + secs + .02); } catch (e) {} }

  // ---------- the crowd ----------
  function warm(){ var a = audio(); if (!a) return heat; var t = a.ctx.currentTime; heat *= Math.exp(-Math.max(0, t - heatAt) / 7); heatAt = t; return heat; } // it calms down by itself
  function excite(k){ heat = Math.min(1, warm() + k); }
  // the murmur runs only while the match does: each move keeps it going for a few seconds more
  function murmur(){
    var a = audio(), at = SHEET.at.murmur; if (!a || !buf || !at) return; var c = a.ctx, w = wires(a), t = c.currentTime;
    if (!bed || t > bed.until){
      if (bed) try { bed.s.stop(); } catch (e) {}
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = true; s.loopStart = at[0] + shift; s.loopEnd = at[0] + at[1] + shift; g.gain.value = 0;
      s.connect(g); g.connect(w.crowd); s.start(t, at[0] + shift + Math.random() * at[1]); bed = { s: s, g: g, at: -9, until: 0 };
    }
    if (t - bed.at < .25) return; bed.at = t; bed.until = t + QUIET + 2;
    var p = bed.g.gain; ramp(p, LEVEL.murmur * (.55 + .9 * warm()), .5, t); p.setValueAtTime(LEVEL.murmur * (.55 + .9 * heat), t + QUIET); p.linearRampToValueAtTime(0, bed.until); bed.s.stop(bed.until + .1);
  }
  // one reaction at a time: a stronger one takes over, a weaker one waits its turn and is dropped
  function react(kind, k, rank, delay){
    var a = audio(); if (!a || !buf) return; var t = a.ctx.currentTime;
    if (said && t - said.t < (rank > said.rank ? .12 : rank === said.rank ? 1.3 : 2.4)) return;
    if (said) hush(said.v, .35);
    said = { v: play(pick(kind), LEVEL.crowd * k, { crowd: 1, delay: delay || 0, rate: .96 + Math.random() * .08, must: 1 }), t: t, rank: rank };
  }
  function stopAll(secs){ live.slice().forEach(function(v){ hush(v, secs); }); if (bed) { hush(bed, secs); bed = null; } said = null; heat = 0; }

  // ---------- what happens in the ring ----------
  function handle(e){
    if (!e || !e.type) return;
    if (muted()){ if (bed || live.length) stopAll(.05); return; }
    load();
    if (e.type === 'start') over = false;
    if (!opt('live')){ if (bed || live.length) stopAll(.25); return; }
    var a = audio(); if (!a) return;
    if (!buf){ if (e.type === 'start') held = { e: e, t: a.ctx.currentTime }; return; } // the bell may ring a little late, the rest is dropped
    var p = Math.max(0, e.power || 0), pan = (e.x || 0) * .7, tune = .95 + Math.random() * .1, favourite = opt('home'), good = !favourite || e.by === 'near';
    if (e.type === 'swing') play(pick('swish'), LEVEL.swish * (.5 + Math.min(2.2, p) * .6), { pan: pan, rate: tune * (p > 1.6 ? .82 : 1) });
    else if (e.type === 'block') play(pick('block'), LEVEL.block * (.6 + Math.min(1.5, p) * .55), { pan: pan, rate: tune });
    else if (e.type === 'hit'){
      var kind = e.y < .62 ? 'body' : p >= 1.6 ? 'heavy' : 'light';
      play(pick(kind), LEVEL[kind] * Math.min(1.15, .6 + p * .3), { pan: pan, rate: tune, must: 1 });
      if (kind === 'body' && p >= 1.6) play(pick('heavy'), LEVEL.heavy * .5, { pan: pan, rate: .9 });
      excite(.12 + p * .16);
      if (over || p < .9){} else if (p >= 1.6) react(good ? 'roar' : 'ooh', good ? .85 : 1, 3, .09); else react(good ? 'cheer' : 'ooh', .5 + p * .15, 1, .12);
    }
    else if (e.type === 'fall'){
      play(pick('fall'), LEVEL.fall * Math.min(1.2, .6 + p * .4), { pan: pan, rate: tune, must: 1 }); excite(.35);
      if (!over) react(!favourite || e.by === 'far' ? 'roar' : 'ooh', .85, 3, .1);  // by: who went down
    }
    else if (e.type === 'step'){
      var t = a.ctx.currentTime; if (t - stepAt < .09 || live.length > 7) return; stepAt = t;
      play(pick('step'), LEVEL.step * (.7 + Math.random() * .6), { pan: pan, rate: tune }); if (Math.random() < .04) play(pick('squeak'), LEVEL.squeak, { pan: pan, rate: tune, delay: .03 });
    }
    else if (e.type === 'start'){ heat = .45; heatAt = a.ctx.currentTime; react('cheer', .55, 2, .1); play('bell', LEVEL.bell, { delay: 1.2, must: 1 }); }
    else if (e.type === 'check'){ excite(.15); react('ooh', .42, 1, .1); }
    else if (e.type === 'over'){
      over = true; heat = 1; heatAt = a.ctx.currentTime; if (said) { hush(said.v, .3); said = null; }
      var won = e.by === 'near' || (e.by && !favourite);
      if (won) react('roar', .95, 5, .3); else if (e.by) react('aww', .8, 5, .4);
      play('applause', LEVEL.crowd * (won ? .5 : .4), { crowd: 1, delay: e.by ? 1.9 : .2, must: 1 });
    }
    murmur();
  }
  // a character speaking comes first: the crowd drops well under the voice, the gloves a little (music.js does the same)
  function duck(on, secs){ if (!bus) return; try { var t = bus.ctx.currentTime; ramp(bus.crowd.gain, on ? .3 : 1, secs, t); ramp(bus.ring.gain, on ? .6 : 1, secs, t); } catch (e) {} }
  if (root.addEventListener){
    root.addEventListener('squareless-fight', function(ev){ try { handle(ev.detail); } catch (e) {} }); // sound is never a reason to stop the show
    root.addEventListener('squareless-say', function(ev){
      var d = ev.detail || {}; if (d.end && d.last === false) return;
      clearTimeout(talk); if (!d.end) talk = setTimeout(function(){ duck(false, .6); }, (d.ms || 2000) + 4000);
      duck(!d.end, d.end ? .6 : .2);
    });
  }
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function(){ if (root.document.hidden) stopAll(.15); });
  root.SquarelessFightSfx = { handle: handle, ready: function(){ return !!buf; }, heat: warm, LEVEL: LEVEL, SHEET: SHEET };
})(typeof window !== 'undefined' ? window : globalThis);
