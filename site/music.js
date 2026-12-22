// site/music.js: the quiet piano music of Squareless Chess. The pieces and which ones each theme draws from are listed in
// site/music/index.js (made by tools/music/calm.py). A theme is a few pieces, one at a time: each plays to its end, then
// there is a good while of nothing before the next, so it never nags. Going from page to page carries on where it was.
// window.SquarelessMusic: .play(theme or piece), .jingle(id) plays the end of a game once, .stop(secs), .duck(bool) while
// paused, .hush(bool) while a film is muted, .on() / .setOn(bool) / .toggle() and .volume() / .setVolume(0..1), both
// remembered. Music has its own switch and level: the sound effects (site/sfx.js) and voices have theirs.
// Browsers only allow sound after the first click or key press, so a theme asked for earlier starts then.
;(function(root){
  'use strict';
  var KEY = 'squareless-music', VOLKEY = 'squareless-music-vol', PLACE = 'squareless-music-place', LAST = 'squareless-music-last', BASE = '/music/';
  var GAP = [16, 30];       // seconds of nothing between two pieces
  var ctx = null, out = null, cur = null, want = null, on = true, vol = .6, list = null, held = null, ducked = false, hushed = false, talk = 0, loading = false, rest = 0, first = true;
  function get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  // music used to be silent whenever the sound effects were off. Whoever had turned them off for quiet keeps the quiet
  if (get(KEY) === null) put(KEY, get('squareless-sound') === 'off' || get('chess-two-sound') === 'off' ? 'off' : 'on');
  on = get(KEY) !== 'off';
  { var v0 = parseFloat(get(VOLKEY)); if (v0 >= 0 && v0 <= 1) vol = v0; }
  var gainOf = function(v){ return Math.pow(v, 1.6); };   // a slider that feels even to the ear
  function allowed(){ return on && !hushed && vol > 0; }
  function tell(){ try { root.dispatchEvent && root.CustomEvent && root.dispatchEvent(new root.CustomEvent('squareless-audio')); } catch (e) {} }
  function loadList(cb){
    if (list) return cb(list);
    var ok = function(){ list = root.SquarelessMusicTracks && root.SquarelessMusicTracks.pieces ? root.SquarelessMusicTracks : { pieces: {}, themes: {} }; cb(list); };
    if (root.SquarelessMusicTracks) return ok();
    var d = root.document; if (!d || !d.createElement || !d.head) return cb({ pieces: {}, themes: {} });
    var sc = d.createElement('script'); sc.src = root.C2V ? root.C2V(BASE + 'index.js') : BASE + 'index.js'; sc.async = true; sc.onload = sc.onerror = ok;
    d.head.appendChild(sc);
  }
  function ac(){
    if (ctx) return ctx;
    var A = root.AudioContext || root.webkitAudioContext; if (!A) return null;
    try { ctx = new A(); out = ctx.createGain(); out.gain.value = gainOf(vol); out.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  function unlocked(){ return ctx && ctx.state !== 'suspended' && ctx.state !== 'interrupted'; }
  function idle(){ return want && !cur && !loading && !rest; }
  function go(){ if (idle() && unlocked()) start(want); }
  // phones do not count the start of a touch as permission to play sound, only its end, so this listens to both and keeps
  // listening (a phone call or a headset change can stop the sound again)
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function(t){
    root.addEventListener && root.addEventListener(t, function(){
      if (!want || !allowed() || (ctx && ctx.state === 'running' && !idle())) return;
      var c = ac(); if (!c) return;
      if (c.state !== 'running'){ var r = c.resume(); if (r && r.then) r.then(go, function(){}); } else go();
    }, { passive: true });
  });
  // a character speaking (site/voices.js) pulls the music down under the voice
  if (root.addEventListener) root.addEventListener('squareless-say', function(e){
    var d = e.detail || {}; if (d.end && d.last === false) return;   // an older line ended while a newer one is being said
    clearTimeout(talk); talk = 0;
    if (!d.end) talk = setTimeout(function(){ talk = 0; level(1.2); }, (d.ms || 2000) + 4000);
    level(d.end ? 1.2 : .4);
  });
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function(){
    if (!ctx) return; if (root.document.hidden){ ctx.suspend && ctx.suspend(); return; }
    var r = ctx.resume && ctx.resume(); if (r && r.then) r.then(go, function(){}); else go();
  });
  // the next page takes the piece up where this one leaves it
  if (root.addEventListener) root.addEventListener('pagehide', function(){
    try { if (cur && cur.theme) sessionStorage.setItem(PLACE, JSON.stringify({ piece: cur.piece, at: cur.from + ctx.currentTime - cur.t, t: Date.now() })); else sessionStorage.removeItem(PLACE); } catch (e) {}
  });
  function left(){ try { var p = JSON.parse(sessionStorage.getItem(PLACE)); return p && Date.now() - p.t < 15000 ? p : null; } catch (e) { return null; } }

  function choose(id){       // the piece in the theme after the one heard last
    var set = list.themes[id] || (list.pieces[id] ? [id] : []), last = get(LAST), i = set.indexOf(last);
    return set.length ? set[(i + 1) % set.length] : null;
  }
  function buffer(piece){    // one piece is kept open at a time: open sound takes a lot of memory
    if (held && held.piece === piece) return held.p;
    var h = held = { piece: piece }, no = function(e){ if (held === h) held = null; throw e; };
    return h.p = root.fetch(BASE + list.pieces[piece].file).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function(ab){ return new Promise(function(ok, bad){ ctx.decodeAudioData(ab, ok, bad); }); }).catch(no);
  }
  function under(){ return ducked ? .3 : talk ? .45 : 1; }
  function ramp(p, to, secs){ var t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + secs); }
  function level(secs){ if (cur && ctx && cur.theme) try { ramp(cur.g.gain, under(), secs); } catch (e) {} }
  function fadeOut(node, secs){
    if (!node) return; node.over = true;
    try { ramp(node.g.gain, 0, secs); node.s.stop(ctx.currentTime + secs + .05); } catch (e) {}
  }
  var seq = 0;
  function quiet(){ seq++; loading = false; clearTimeout(rest); rest = 0; }
  function start(id, once){
    if (!allowed() || !unlocked() || !root.fetch) return;
    quiet(); var my = seq; loading = true;
    loadList(function(){
      if (my !== seq) return;
      var was = first && !once ? left() : null, piece = choose(id), from = 0; first = false;
      if (was && (list.themes[id] || []).indexOf(was.piece) >= 0 && was.at < list.pieces[was.piece].secs - 12){ piece = was.piece; from = was.at; }
      if (!piece){ loading = false; return; }
      buffer(piece).then(function(b){
        if (my !== seq) return;
        loading = false; if (!allowed()) return;
        fadeOut(cur, 1.5);
        var s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, node = { id: id, piece: piece, s: s, g: g, t: t, from: from, theme: !once }; s.buffer = b;
        g.gain.setValueAtTime(from ? 0 : under(), t); if (from) g.gain.linearRampToValueAtTime(under(), t + 2.5);
        s.connect(g); g.connect(out); s.start(t, from); cur = node; if (!once) put(LAST, piece);
        s.onended = function(){ if (cur !== node) return; cur = null; held = null; if (!once && want === id) breathe(); };
      }).catch(function(){ if (my !== seq) return; loading = false; if (!once) breathe(); });
    });
  }
  function breathe(){ clearTimeout(rest); rest = setTimeout(function(){ rest = 0; go(); }, (GAP[0] + Math.random() * (GAP[1] - GAP[0])) * 1000); }
  function play(id){
    if (want === id && (cur || loading || rest)) return;
    // the same piece can belong to both: let it play on
    if (cur && cur.theme && list && (list.themes[id] || []).indexOf(cur.piece) >= 0){ want = cur.id = id; return; }
    want = id; clearTimeout(rest); rest = 0; start(id);
  }
  function jingle(id){ want = null; quiet(); fadeOut(cur, .8); cur = null; start(id, true); }
  function stop(secs){ want = null; quiet(); fadeOut(cur, secs === undefined ? 1.5 : secs); cur = null; }
  function sync(){
    if (!allowed()){ var w = want; stop(.4); want = w; return; }
    if (!want) return; var c = ac(); if (!c) return;
    if (c.state !== 'running' && c.resume){ var r = c.resume(); if (r && r.then) r.then(go, function(){}); } else go();
  }
  function setOn(v){ on = !!v; if (on && vol <= 0) setVolume(.6); put(KEY, on ? 'on' : 'off'); sync(); tell(); }
  function setVolume(v){ vol = Math.max(0, Math.min(1, +v || 0)); put(VOLKEY, String(vol)); if (out) try { ramp(out.gain, gainOf(vol), .15); } catch (e) {} sync(); tell(); }
  root.SquarelessMusic = { play: play, jingle: jingle, stop: stop, duck: function(d){ ducked = !!d; level(.6); }, hush: function(h){ if (hushed !== !!h){ hushed = !!h; sync(); } }, sync: sync,
    setOn: setOn, on: function(){ return on; }, toggle: function(){ setOn(!on); return on; }, volume: function(){ return vol; }, setVolume: setVolume,
    playing: function(){ return cur ? cur.id : null; }, piece: function(){ return cur ? cur.piece : null; }, wanted: function(){ return want; },
    tracks: function(cb){ loadList(function(l){ cb(Object.keys(l.themes)); }); },
    // the file of a theme's first piece, for a clip of the game (site/clip.js)
    file: function(id){ var L = list || root.SquarelessMusicTracks, p = L && L.themes && L.pieces[(L.themes[id] || [])[0]]; return 'music/' + (p ? p.file : 'open-file.mp3'); },
    // for story mode and quick games: which theme fits
    pickFor: function(o){
      o = o || {};
      if (o.opponent === 'checkcaru' || o.opponent === 'magnum') return 'boss-' + o.opponent;
      if (o.chapter >= 1) return 'battle-ch' + ((o.chapter - 1) % 5 + 1);
      if (o.online) return 'battle-hard';
      return { easy: 'battle-easy', normal: 'battle-normal', hard: 'battle-hard', master: 'battle-master' }[o.mode] || 'battle-normal';
    } };
})(typeof window !== 'undefined' ? window : globalThis);
