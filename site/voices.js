// site/voices.js: the characters' voices, spoken by the browser's own text-to-speech (no recordings, no cloned voices).
// Each character has a stock voice picked by language and tuned by pitch and speed. Magnum Carlton asks for a Swedish
// voice reading English on purpose (he is a parody of a Norwegian player; the wrong accent is the joke). If a device
// has no voice for a language, an English voice stands in. Voices are off whenever sound is off (site/sfx.js).
// window.SquarelessVoices.say(characterId, text, opts?) -> Promise that settles when the line ends (or at once).
;(function(root){
  'use strict';
  var S = root.speechSynthesis;
  var PROFILES = {
    magnum:    { langs: ['sv-SE', 'sv'], pitch: .95, rate: .95 },
    checkcaru: { langs: ['en-US'], pitch: 1.15, rate: 1.2 },  // fast: he is better in bullet
    danny:     { langs: ['en-US', 'en-GB'], pitch: .75, rate: .9, prefer: /daniel|fred|male|david|alex/i },
    ray:       { langs: ['en-US'], pitch: 1.05, rate: 1.05, prefer: /tom|male|aaron|alex/i },
    chud:      { langs: ['en-US', 'en-GB'], pitch: 1.3, rate: 1.1 },
    normie:    { langs: ['en-US', 'en-GB'], pitch: 1, rate: 1 },
    narrator:  { langs: ['en-US', 'en-GB'], pitch: .9, rate: .92 }
  };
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
  function muted(){ return root.SquarelessSfx ? root.SquarelessSfx.muted() : false; }
  function say(who, text, opts){
    opts = opts || {};
    if (!S || !root.SpeechSynthesisUtterance || muted() || !text) return Promise.resolve(false);
    var p = PROFILES[who] || PROFILES.normie, u = new root.SpeechSynthesisUtterance(String(text).replace(/[*_#]/g, ''));
    var v = pick(p); if (v){ u.voice = v; u.lang = v.lang; } else u.lang = p.langs[0];
    u.pitch = opts.pitch || p.pitch; u.rate = opts.rate || p.rate; u.volume = opts.volume === undefined ? 1 : opts.volume;
    if (!opts.queue) S.cancel();
    return new Promise(function(ok){
      var done = false, end = function(){ if (!done){ done = true; ok(true); } };
      u.onend = end; u.onerror = end;
      setTimeout(end, 1200 + String(text).length * 110); // never wait forever on a device that stays silent
      try { S.speak(u); } catch (e) { end(); }
    });
  }
  root.SquarelessVoices = { say: say, PROFILES: PROFILES, stop: function(){ if (S) S.cancel(); }, voiceFor: function(who){ return pick(PROFILES[who] || PROFILES.normie); } };
})(typeof window !== 'undefined' ? window : globalThis);
