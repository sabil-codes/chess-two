// site/story.js: story mode helpers shared by the story page (site/story.html) and the game page (?story=<id>).
// The story itself (chapters, satirical opponents, their lines and scenes) is the factory's content in
// site/content-pack.js; content/site.json gives each opponent a look made from the existing 3D players and a voice.
// Load content-pack.js and voices.js first. UMD: window.SquarelessStory / module.exports.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory(require('./content-pack.js'));
  else root.SquarelessStory = factory(root.SquarelessContent);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(PACK){
  'use strict';
  function pack(){ return PACK || (typeof globalThis !== 'undefined' && globalThis.SquarelessContent) || null; }
  function ladder(){
    var P = pack(), out = [];
    if (!P || !P.story) return out;
    P.story.chapters.forEach(function(ch){ ch.opponents.forEach(function(o, i){ out.push({ o: o, ch: ch, i: i, last: i === ch.opponents.length - 1 }); }); });
    return out;
  }
  function find(id){ var L = ladder(); for (var i = 0; i < L.length; i++) if (L[i].o.id === id) return L[i]; return null; }
  // the computer's level for an opponent's rating
  function mode(rating){ return rating < 1000 ? 'easy' : rating < 1700 ? 'normal' : rating < 2300 ? 'hard' : 'master'; }
  // an avatar spec (site/avatars.js) for an opponent: a Normie dyed in their colours with their gear, or an outfit skin
  function look(o){
    var P = pack(), L = (P && P.site && P.site.story && P.site.story.looks || {})[o.id] || {};
    var spec = { body: L.body || (o.look && o.look.body) || 'm', tier: 1, gear: L.gear || {} };
    if (L.skin) spec.skin = L.skin; else if (L.dye) spec.dye = L.dye;
    spec.voice = o.voice || 'story-' + o.id;   // (overnight) the voice whose lines move this opponent's mouth
    return spec;
  }
  // each opponent speaks English with a stock voice from their real player's country (Yasseen's ask), at their own
  // pitch and speed; registered with site/voices.js as 'story-<id>'
  function hash(s){ var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function voice(o){
    var P = pack(), lang = (P && P.site && P.site.story && P.site.story.voices || {})[o.id] || 'en-GB', h = hash(o.id);
    var f = o.look && o.look.body === 'f';
    return { langs: [lang, lang.split('-')[0]], pitch: (f ? 1.15 : .82) + (h % 7) * .03, rate: .9 + (h % 5) * .04 };
  }
  function register(o){
    if (o.voice) return o.voice; // the site's own parody rivals keep their own voices
    var V = typeof globalThis !== 'undefined' && globalThis.SquarelessVoices;
    if (V && V.PROFILES && !V.PROFILES['story-' + o.id]) V.PROFILES['story-' + o.id] = voice(o);
    return 'story-' + o.id;
  }
  function say(o, text){
    var V = typeof globalThis !== 'undefined' && globalThis.SquarelessVoices;
    if (!V) return Promise.resolve(false);
    return V.say(register(o), text);
  }
  // one of the opponent's lines for a moment (start, capture, captured, check, win, lose, idle, catchphrase)
  function line(o, moment){ var a = o && o.lines && o.lines[moment]; return a && a.length ? a[Math.floor(Math.random() * a.length)] : ''; }
  // a chapter's scenes: intro, before (an opponent), after-win, after-loss, outro
  function scene(chId, when, oppId){
    var P = pack(), list = P && P.scenes && P.scenes[chId] || [];
    for (var i = 0; i < list.length; i++) if (list[i].when === when && (oppId === undefined || list[i].opponent === oppId)) return list[i];
    return null;
  }
  return { pack: pack, ladder: ladder, find: find, mode: mode, look: look, voice: voice, register: register, say: say, line: line, scene: scene };
});
