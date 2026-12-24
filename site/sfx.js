// site/sfx.js: sound effects for Squareless Chess: felt, wood and a soft piano, all short and low. The files in
// site/sounds/ (made by tools/music/soft-sounds.py, listed in site/sounds/index.js) play when they have loaded; until
// then, and for any name without a file, a soft low tone stands in.
// window.SquarelessSfx.play(name, strength?) where name is one of SOUNDS; .muted() / .setMuted(bool) / .toggle();
// .volume() / .setVolume(0..1). Sound is on by default and both choices are remembered. Music and voices have their own. Browsers only allow sound after the first click or key
// press, so nothing plays until then.
;(function(root){
  'use strict';
  var KEY = 'squareless-sound', VOLKEY = 'squareless-sound-vol', ctx = null, master = null, muted = false, vol = .6;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) {}
  try { var v0 = parseFloat(localStorage.getItem(VOLKEY)); if (v0 >= 0 && v0 <= 1) vol = v0; } catch (e) {}
  function gain(){ return muted ? 0 : Math.pow(vol, 1.6) * 1.13; }   // .5 where the slider starts
  function tell(){ try { root.dispatchEvent && root.CustomEvent && root.dispatchEvent(new root.CustomEvent('squareless-audio')); } catch (e) {} }
  function ac(){
    if (ctx) return ctx;
    var A = root.AudioContext || root.webkitAudioContext; if (!A) return null;
    try { ctx = new A(); master = ctx.createGain(); master.gain.value = gain(); master.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  // the recordings: the list loads with the page, the files after the first gesture
  var FILES = {}, BUF = {}, BASE = '/sounds/';
  function loadList(){
    if (root.SquarelessSounds){ FILES = root.SquarelessSounds; return; }
    var d = root.document; if (!d || !d.createElement || !d.head) return;
    var sc = d.createElement('script'); sc.src = root.C2V ? root.C2V(BASE + 'index.js') : BASE + 'index.js'; sc.async = true;
    sc.onload = function(){ FILES = root.SquarelessSounds || {}; if (ctx) fetchAll(); };
    d.head.appendChild(sc);
  }
  function fetchAll(){
    if (!root.fetch || !ctx) return;
    Object.keys(FILES).forEach(function(n){
      if (BUF[n]) return; BUF[n] = 'loading';
      root.fetch(BASE + n + '.' + FILES[n]).then(function(r){ return r.ok ? r.arrayBuffer() : null; }).then(function(ab){
        if (!ab) { delete BUF[n]; return; }
        ctx.decodeAudioData(ab, function(b){ BUF[n] = b; }, function(){ delete BUF[n]; });
      }).catch(function(){ delete BUF[n]; });
    });
  }
  loadList();
  // unlock on the first gesture
  // (phones only allow sound from the end of a touch, not its start, so this listens to both and keeps listening)
  var asked = false;
  function wake(){ var c = ac(); if (!c) return null; if (c.state !== 'running'){ try { var r = c.resume(); if (r && r.catch) r.catch(function(){}); return r; } catch (e) {} } return null; }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function(t){
    root.addEventListener && root.addEventListener(t, function(){ if (!ctx || ctx.state !== 'running') wake(); if (!asked){ asked = true; fetchAll(); } }, { capture: true, passive: true });
  });
  // until a recording has loaded (or where there is none, as in a page saved to disk): one or more soft low tones, never a
  // buzz, a sweep up or a hiss. notes: [Hz, seconds from now]
  function soft(notes, dur, vol){
    var c = ctx;
    notes.forEach(function(n){
      var t = c.currentTime + (n[1] || 0), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(n[0], t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
    });
  }
  var D3 = 147, G3 = 196, A3 = 220, D4 = 294;
  var SOUNDS = {};
  [['move', [[170]], .1, .06], ['land', [[125]], .14, .1], ['click', [[210]], .05, .03], ['select', [[235]], .08, .04], ['capture', [[110], [150, .07]], .25, .2], ['hit', [[95]], .2, .12], ['dash', [[150]], .12, .04], ['whoosh', [[140]], .3, .04],
    ['check', [[D4], [A3, .13]], .7, .07], ['checkmate', [[98], [65]], 1.2, .16], ['win', [[98], [D3, .05], [247, .1]], 1.4, .07], ['lose', [[98], [D3, .07], [233, .14]], 1.4, .06], ['draw', [[98], [D3, .05], [A3, .1]], 1.4, .06],
    ['emote', [[262]], .14, .06], ['coin', [[A3], [D4, .09]], .4, .05], ['ding', [[D4]], .8, .06], ['levelup', [[D3], [A3, .11], [D4, .22]], 1.1, .06], ['powerup', [[G3], [D4, .1]], 1, .06], ['sus', [[D3], [139, .28]], .8, .07], ['boing', [[165], [123, .16]], .7, .08],
    ['drum', [[78], [65, .34]], .5, .2], ['intro', [[73], [110, .06], [165, .12]], 1.4, .06], ['notify', [[D4], [392, .2], [D4, .4]], .8, .07], ['turn', [[G3]], .5, .06]
  ].forEach(function(d){ SOUNDS[d[0]] = function(k){ soft(d[1], d[2], d[3] * (k || 1)); }; });
  // the same sound again and again wears thin: each repeat within a moment is quieter, down to a third
  var lastAt = {}, tired = {};
  function fresh(name){ var t = ctx.currentTime, gap = t - (lastAt[name] === undefined ? -9 : lastAt[name]); lastAt[name] = t; tired[name] = gap < .05 ? 9 : gap < 1.2 ? Math.min(3, (tired[name] || 0) + 1) : 0; return tired[name] > 3 ? 0 : 1 - tired[name] * .22; }
  // (Dec 23) a frequent sound has takes (move, move-2, move-3 ...: tools/scene-audio/foley.py): play a different one each time
  var lastTake = {};
  function take(name){
    var got = [], i, n;
    for (i = 1; i <= 8; i++){ n = i === 1 ? name : name + '-' + i; if (BUF[n] && BUF[n] !== 'loading') got.push(n); else if (i > 1 && !FILES[n]) break; }
    if (got.length < 2) return name;
    n = got[Math.floor(Math.random() * (got.length - 1))]; if (n === lastTake[name]) n = got[got.length - 1];
    lastTake[name] = n; return n;
  }
  function playFile(name, k, wear){
    var b = BUF[take(name)]; if (!b || b === 'loading') return false;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = Math.max(.15, Math.min(1.4, k || 1)) * .9 * wear;
    s.connect(g); g.connect(master); s.start(); return true;
  }
  // (Dec 23, Yasseen: remove the sounds that are bad, keep it clean and elegant) these play nothing: game-show jingles and swooshes.
  // The names stay so that pages calling them need no change.
  var OFF = { boing: 1, sus: 1, drum: 1, coin: 1, powerup: 1, intro: 1, whoosh: 1 };
  function play(name, k){
    if (muted || vol <= 0 || !SOUNDS[name] || OFF[name]) return;
    var c = ac(); if (!c) return;
    if (c.state !== 'running'){   // the first tap wakes the sound a moment after it asks for one: play it then, unless it is late
      var t0 = Date.now(), r = wake(); if (r && r.then) r.then(function(){ if (c.state === 'running' && Date.now() - t0 < 400) play(name, k); }, function(){}); return;
    }
    var wear = fresh(name); if (!wear) return;
    try { if (!playFile(name, k, wear)) SOUNDS[name]((k || 1) * wear); } catch (e) {}
  }
  function setMuted(m){ var was = muted; muted = !!m; if (!muted && vol <= 0) setVolume(.6); if (master) master.gain.value = gain(); try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) {} if (was !== muted) tell(); }
  function setVolume(v){ vol = Math.max(0, Math.min(1, +v || 0)); if (master) master.gain.value = gain(); try { localStorage.setItem(VOLKEY, String(vol)); } catch (e) {} tell(); }
  root.SquarelessSfx = { play: play, recorded: function(){ return Object.keys(BUF).filter(function(n){ return BUF[n] && BUF[n] !== 'loading'; }); }, muted: function(){ return muted; }, setMuted: setMuted, volume: function(){ return vol; }, setVolume: setVolume, toggle: function(){ setMuted(!muted); return muted; }, SOUNDS: Object.keys(SOUNDS), OFF: Object.keys(OFF),
    // for longer sounds made elsewhere (site/fight-sfx.js): the running sound context and where to connect, or null while muted or not yet allowed
    audio: function(){ return !muted && vol > 0 && ctx && ctx.state === 'running' ? { ctx: ctx, out: master } : null; },
    // for the browser checks: build every sound once, muted or not, and list any that throw
    selfTest: function(){ var c = ac(); if (!c) return ['no AudioContext']; var bad = [];
      Object.keys(SOUNDS).forEach(function(n){ try { SOUNDS[n](1); } catch (e) { bad.push(n + ': ' + (e && e.message)); } }); return bad; } };
})(typeof window !== 'undefined' ? window : globalThis);
