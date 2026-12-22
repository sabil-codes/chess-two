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
  // which opponents can be played, from the ones already beaten. A chapter marked always (the Boss round) is open from
  // the start. Any other opens when one of the chapters in its after list is finished, or once one of its own opponents
  // has been beaten (so nobody who was here before the road grew loses their place). Inside it: one at a time.
  function openOf(beaten){
    var P = pack(), set = {}, open = [], done = {}; (beaten || []).forEach(function(id){ set[id] = 1; });
    if (!P || !P.story) return open;
    P.story.chapters.forEach(function(ch){ done[ch.id] = ch.opponents.length > 0 && ch.opponents.every(function(o){ return set[o.id]; }); });
    P.story.chapters.forEach(function(ch){
      if (ch.always){ ch.opponents.forEach(function(o){ open.push(o.id); }); return; }
      var after = ch.after || [], ok = !after.length || after.some(function(a){ return done[a]; }) || ch.opponents.some(function(o){ return set[o.id]; });
      ch.opponents.forEach(function(o, i){ if (set[o.id] || (ok && (i === 0 || set[ch.opponents[i - 1].id]))) open.push(o.id); });
    });
    return open;
  }
  // the opponent to play next: the first open one not beaten, on the main road before a side road
  function nextOf(beaten, afterId){
    var set = {}, open = {}, L = ladder().filter(function(x){ return !x.ch.always; }); (beaten || []).forEach(function(id){ set[id] = 1; }); openOf(beaten).forEach(function(id){ open[id] = 1; });
    var here = afterId && find(afterId), can = L.filter(function(x){ return open[x.o.id] && !set[x.o.id]; });
    var same = here && can.filter(function(x){ return x.ch.id === here.ch.id; })[0], later = here && can.filter(function(x){ return !x.ch.side && x.ch.n > here.ch.n; })[0];
    return same || later || can.filter(function(x){ return !x.ch.side; })[0] || can[0] || null;
  }
  // a normal chess position ("rnb1kbnr/pppppppp/8/...") as pieces on the open board: [type, side, x, y]
  function pieces(fen){
    var out = []; String(fen || '').split('/').forEach(function(row, y){ var x = 0; row.split('').forEach(function(c){ if (/[1-8]/.test(c)){ x += +c; return; } out.push([c.toLowerCase(), c === c.toLowerCase() ? 'b' : 'w', x + .5, y + .5]); x++; }); });
    return out;
  }
  // how the match against this opponent is set up: { mode, params, timing, turn, pieces, note }
  function match(o){ var m = o.place && o.place.match || {}; return { mode: m.mode || mode(o.rating), params: m.params || {}, timing: m.timing || 'turns', turn: m.turn || 'w', pieces: m.fen ? pieces(m.fen) : null, note: m.note || '' }; }
  function figure(id){ var P = pack(); return P && P.figures && P.figures[id] || null; }
  // the music for a chapter's matches: the five battle themes, by era
  var TRACK = { 'romantic-cafe': 1, 'hypermodern-salon': 2, 'cold-war-clock': 3, 'swindlers-hall': 4, 'grand-tour': 5, 'first-board': 5, 'shah-of-shahs': 2, 'caliphs-court': 2, 'silk-road-cousins': 5, 'castles-and-monks': 1, 'mad-queen': 4, 'soul-of-chess': 1, 'thinking-machines': 3, 'everybodys-game': 4, 'the-vault': 3 };
  function track(ch){ return TRACK[ch.id] || ch.n; }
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
  // Pada the pawn (the guide), the player and anyone else who is not on the ladder
  var CAST = { pada: { langs: ['en-IN', 'en'], pitch: 1.35, rate: .98 } };
  function sayAs(who, text){
    var V = typeof globalThis !== 'undefined' && globalThis.SquarelessVoices, x = find(who); if (x) return say(x.o, text);
    if (!V || who === 'player') return Promise.resolve(false);
    if (CAST[who] && V.PROFILES && !V.PROFILES[who]) V.PROFILES[who] = CAST[who];
    return V.say(who, text);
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
  return { pack: pack, ladder: ladder, find: find, openOf: openOf, nextOf: nextOf, match: match, figure: figure, track: track, mode: mode, look: look, voice: voice, register: register, say: say, sayAs: sayAs, line: line, scene: scene };
});
