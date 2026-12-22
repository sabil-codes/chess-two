// site/voices.js: the characters' voices: recordings made ahead of time with a neural voice (no cloned voices), and
// for anything not recorded, the browser's own text-to-speech.
// Each character has a stock voice picked by language and tuned by pitch and speed. Magnum Carlton asks for a Swedish
// voice reading English on purpose (he is a parody of a Norwegian player; the wrong accent is the joke). If a device
// has no voice for a language, an English voice stands in. Voices have their own switch and level.
// window.SquarelessVoices.say(characterId, text, opts?) -> Promise that settles when the line ends (or at once).
;(function(root){
  'use strict';
  var S = root.speechSynthesis;
  var PROFILES = {
    magnum:    { langs: ['sv-SE', 'sv'], pitch: .95, rate: .95 },
    checkcaru: { langs: ['en-US'], pitch: 1.05, rate: 1.15 },  // fast: he is better in bullet
    danny:     { langs: ['en-US', 'en-GB'], pitch: .75, rate: .9, prefer: /daniel|fred|male|david|alex/i },
    ray:       { langs: ['en-US'], pitch: 1.05, rate: 1.05, prefer: /tom|male|aaron|alex/i },
    chud:      { langs: ['en-US', 'en-GB'], pitch: 1.05, rate: 1.05 },
    normie:    { langs: ['en-US', 'en-GB'], pitch: 1, rate: 1 },
    narrator:  { langs: ['en-US', 'en-GB'], pitch: .9, rate: .92 }
  };
  // (v4.6) recorded lines: every fixed line is recorded ahead of time with a neural voice (Piper, LibriTTS model,
  // CC BY 4.0; tools/voices/), much less robotic than the browser's own voices. site/voices/index.js lists them;
  // a line without a recording falls back to the browser voice below.
  function clean(text){ return String(text).replace(/[*_#]/g, '').replace(/\s+/g, ' ').trim(); }
  function clipKey(who, text){ var s = who + '|' + clean(text), h = 2166136261; for (var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  var BASE = '/voices/', clips = null, playing = null;
  function loadClips(){
    if (clips || !root.document) return;
    clips = root.SquarelessVoiceClips || {};
    if (root.SquarelessVoiceClips) return;
    var sc = root.document.createElement('script'); sc.src = root.C2V ? root.C2V(BASE + 'index.js') : BASE + 'index.js'; sc.async = true;
    sc.onload = function(){ clips = root.SquarelessVoiceClips || {}; };
    (root.document.head || root.document.documentElement).appendChild(sc);
  }
  function stopClip(){ if (playing){ try { playing.pause(); } catch (e) {} playing = null; } }
  function playClip(who, text, opts){
    loadClips();
    var k = clipKey(who, text);
    if (!clips || !clips[k] || !root.Audio) return null;
    return new Promise(function(ok){
      var a = new root.Audio(BASE + k + '.' + (clips[k] === 1 ? 'mp3' : clips[k])), done = false, end = function(v){ if (!done){ done = true; if (playing === a) playing = null; ok(v); } };
      a.volume = (opts.volume === undefined ? 1 : opts.volume) * vol;
      a.onended = function(){ end(true); };
      a.onerror = function(){ end(null); };
      if (!opts.queue){ stopClip(); if (S) try { S.cancel(); } catch (e) {} }
      playing = a;
      var p = a.play(); if (p && p.catch) p.catch(function(){ end(false); }); // false: the browser blocked sound until a click
      // never wait forever, but never cut a line short either: once the length is known, wait that long
      var late = function(){ if (playing === a) stopClip(); end(true); }, lim = setTimeout(late, 1500 + String(text).length * 120);
      a.onloadedmetadata = function(){ if (a.duration > 0 && isFinite(a.duration)){ clearTimeout(lim); lim = setTimeout(late, a.duration * 1000 + 1500); } };
    });
  }
  if (root.document) loadClips();
  var voices = [];
  function load(){ try { voices = S ? S.getVoices() : []; } catch (e) { voices = []; } }
  if (S){ load(); if (S.addEventListener) S.addEventListener('voiceschanged', load); else S.onvoiceschanged = load; }
  function pick(p){
    if (!voices.length) load();
    for (var i = 0; i < p.langs.length; i++){
      var L = p.langs[i].toLowerCase(), m = voices.filter(function(v){ return String(v.lang).toLowerCase().replace('_', '-').indexOf(L) === 0; });
      if (p.prefer){ var pr = m.filter(function(v){ return p.prefer.test(v.name); }); if (pr.length) return pr[0]; }
      if (m.length) return m[0];
    }
    var en = voices.filter(function(v){ return /^en/i.test(v.lang); });
    return en[0] || voices[0] || null;
  }
  // voices have their own switch and level. Until somebody touches that switch, turning the sound effects off turns them off too
  var KEY = 'squareless-voices', VOLKEY = 'squareless-voices-vol', on = null, vol = .7, hushed = false;
  try { var o0 = localStorage.getItem(KEY); if (o0) on = o0 === 'on'; var v0 = parseFloat(localStorage.getItem(VOLKEY)); if (v0 >= 0 && v0 <= 1) vol = v0; } catch (e) {}
  function isOn(){ return on === null ? !(root.SquarelessSfx && root.SquarelessSfx.muted()) : on; }
  function muted(){ return hushed || !isOn() || vol <= 0; }
  function tell(){ try { root.dispatchEvent && root.CustomEvent && root.dispatchEvent(new root.CustomEvent('squareless-audio')); } catch (e) {} }
  function hushAll(){ stopClip(); if (S) try { S.cancel(); } catch (e) {} }
  function setOn(v){ on = !!v; if (on && vol <= 0) setVolume(.7); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} if (!on) hushAll(); tell(); }
  function setVolume(v){ vol = Math.max(0, Math.min(1, +v || 0)); try { localStorage.setItem(VOLKEY, String(vol)); } catch (e) {} if (playing) playing.volume = vol; if (!vol) hushAll(); tell(); }
  // (overnight) tell the 3D players who is talking, so the right mouth moves (site/avatar3d.js listens)
  var turn = 0;
  function talking(who, text, end, last){
    try { if (root.dispatchEvent && root.CustomEvent) root.dispatchEvent(new root.CustomEvent('squareless-say', { detail: { who: who, ms: 700 + String(text || '').length * 62, end: !!end, last: last } })); } catch (e) {}
  }
  function say(who, text, opts){
    opts = opts || {};
    if (muted() || !text) return Promise.resolve(false);
    talking(who, text); var my = ++turn;
    return sayNow(who, text, opts).then(function(v){ talking(who, text, true, my === turn); return v; });
  }
  function sayNow(who, text, opts){
    var rec = playClip(who, text, opts);
    if (rec) return rec.then(function(v){ return v === null ? speak(who, text, opts) : v; }); // a missing file: the browser voice
    return speak(who, text, opts);
  }
  function speak(who, text, opts){
    if (!S || !root.SpeechSynthesisUtterance) return Promise.resolve(false);
    var p = PROFILES[who] || PROFILES.normie, u = new root.SpeechSynthesisUtterance(String(text).replace(/[*_#]/g, ''));
    var v = pick(p); if (v){ u.voice = v; u.lang = v.lang; } else u.lang = p.langs[0];
    u.pitch = opts.pitch || p.pitch; u.rate = opts.rate || p.rate; u.volume = (opts.volume === undefined ? 1 : opts.volume) * vol;
    if (!opts.queue) S.cancel();
    return new Promise(function(ok){
      var done = false, end = function(){ if (!done){ done = true; ok(true); } };
      u.onend = end; u.onerror = end;
      setTimeout(end, 1200 + String(text).length * 110); // never wait forever on a device that stays silent
      try { S.speak(u); } catch (e) { end(); }
    });
  }
  root.SquarelessVoices = { say: say, on: isOn, setOn: setOn, volume: function(){ return vol; }, setVolume: setVolume, hush: function(h){ hushed = !!h; if (h) hushAll(); }, PROFILES: PROFILES, clipKey: clipKey, clean: clean, stop: function(){ stopClip(); if (S) S.cancel(); }, voiceFor: function(who){ return pick(PROFILES[who] || PROFILES.normie); } };
  if (typeof module === 'object' && module.exports) module.exports = root.SquarelessVoices;
})(typeof window !== 'undefined' ? window : globalThis);
