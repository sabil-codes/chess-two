// site/sfx.js: sound effects for Squareless Chess. The 8-bit recordings in site/sounds/ (made by
// tools/music/chiptune.py, listed in site/sounds/index.js) play when they have loaded; until then, and for any name
// without a recording, the same sound is made live with the Web Audio API.
// window.SquarelessSfx.play(name, strength?) where name is one of SOUNDS; .muted() / .setMuted(bool) / .toggle().
// Sound is on by default and the choice is remembered. Browsers only allow sound after the first click or key
// press, so nothing plays until then.
;(function(root){
  'use strict';
  var KEY = 'squareless-sound', ctx = null, master = null, muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) {}
  function ac(){
    if (ctx) return ctx;
    var A = root.AudioContext || root.webkitAudioContext; if (!A) return null;
    try { ctx = new A(); master = ctx.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  // the 8-bit recordings: the list loads with the page, the files after the first gesture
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
  function tone(f0, f1, dur, type, vol, delay, out){
    var c = ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .3, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, freq, q, vol, delay, sweep){
    var c = ctx, t = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur); f.Q.value = q || 1;
    g.gain.setValueAtTime(vol || .3, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .05);
  }
  var SOUNDS = {
    move: function(){ noise(.07, 1800, 2, .18); tone(320, 260, .06, 'triangle', .08); },                 // a piece sliding off
    land: function(k){ tone(150, 90, .09, 'sine', .22 * (k || 1)); noise(.05, 900, 1.5, .1); },          // a soft wooden landing
    capture: function(k){ k = k || 1; tone(120, 50, .25, 'sine', .45 * k); noise(.18, 600, .8, .35 * k, 0, 200); tone(900, 400, .08, 'square', .05, .01); },
    check: function(){ tone(880, 0, .18, 'triangle', .22); tone(1175, 0, .26, 'triangle', .2, .12); },
    win: function(){ [523, 659, 784, 1047].forEach(function(f, i){ tone(f, 0, .32, 'triangle', .2, i * .11); }); },
    lose: function(){ [392, 330, 262].forEach(function(f, i){ tone(f, f * .97, .38, 'sine', .2, i * .16); }); },
    draw: function(){ tone(440, 0, .3, 'sine', .18); tone(440, 0, .3, 'sine', .18, .2); },
    emote: function(){ tone(600, 1200, .09, 'sine', .18); tone(1200, 900, .08, 'sine', .12, .07); },
    coin: function(){ tone(988, 0, .08, 'square', .08); tone(1319, 0, .3, 'square', .08, .07); },
    click: function(){ tone(700, 500, .04, 'triangle', .1); },
    whoosh: function(){ noise(.55, 300, .6, .35, 0, 3500); },
    sus: function(){ tone(220, 180, .5, 'sawtooth', .07); tone(233, 190, .5, 'sawtooth', .05, .02); },  // a suspicious "hmmm" sting
    boing: function(){ tone(180, 520, .18, 'sine', .25); tone(520, 300, .2, 'sine', .15, .16); },
    drum: function(){ for (var i = 0; i < 10; i++) noise(.07, 220, .7, .1 + i * .03, i * .09); tone(70, 40, .6, 'sine', .5, .92); }, // a drum roll and a boom
    ding: function(){ tone(1568, 0, .5, 'sine', .18); tone(2093, 0, .4, 'sine', .08, .01); },
    // live stand-ins for the newer 8-bit sounds, used only until their recordings load
    hit: function(){ noise(.12, 1500, 1, .35); tone(140, 50, .12, 'square', .12); },
    checkmate: function(){ noise(.7, 400, .6, .4, 0, 120); [523, 659, 784, 1047].forEach(function(f, i){ tone(f, 0, .18, 'square', .07, .35 + i * .09); }); },
    select: function(){ tone(784, 0, .04, 'square', .07); tone(1568, 0, .05, 'square', .06, .04); },
    dash: function(){ tone(300, 1800, .12, 'square', .06); noise(.1, 6000, 1, .12); },
    levelup: function(){ [523, 659, 784, 1047, 1319, 1568].forEach(function(f, i){ tone(f, 0, .09, 'square', .07, i * .045); }); },
    powerup: function(){ tone(200, 4000, .7, 'square', .06); },
    intro: function(){ noise(.6, 800, .6, .3, 0, 9000); tone(147, 0, .12, 'square', .1, .6); tone(147, 0, .12, 'square', .1, .78); tone(220, 0, .5, 'square', .1, .96); }
  };
  function playFile(name, k){
    var b = BUF[name]; if (!b || b === 'loading') return false;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = Math.max(.15, Math.min(1.4, k || 1)) * .9;
    s.connect(g); g.connect(master); s.start(); return true;
  }
  function play(name, k){
    if (muted || !SOUNDS[name]) return;
    var c = ac(); if (!c) return;
    if (c.state !== 'running'){   // the first tap wakes the sound a moment after it asks for one: play it then, unless it is late
      var t0 = Date.now(), r = wake(); if (r && r.then) r.then(function(){ if (c.state === 'running' && Date.now() - t0 < 400) play(name, k); }, function(){}); return;
    }
    try { if (!playFile(name, k)) SOUNDS[name](k); } catch (e) {}
  }
  function setMuted(m){ muted = !!m; if (master) master.gain.value = muted ? 0 : .5; try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) {} }
  root.SquarelessSfx = { play: play, recorded: function(){ return Object.keys(BUF).filter(function(n){ return BUF[n] && BUF[n] !== 'loading'; }); }, muted: function(){ return muted; }, setMuted: setMuted, toggle: function(){ setMuted(!muted); return muted; }, SOUNDS: Object.keys(SOUNDS),
    // for longer sounds made elsewhere (site/fight-sfx.js): the running sound context and where to connect, or null while muted or not yet allowed
    audio: function(){ return !muted && ctx && ctx.state === 'running' ? { ctx: ctx, out: master } : null; },
    // for the browser checks: build every sound once, muted or not, and list any that throw
    selfTest: function(){ var c = ac(); if (!c) return ['no AudioContext']; var bad = [];
      Object.keys(SOUNDS).forEach(function(n){ try { SOUNDS[n](1); } catch (e) { bad.push(n + ': ' + (e && e.message)); } }); return bad; } };
})(typeof window !== 'undefined' ? window : globalThis);
