// site/characters.js: Board Buddies, the little characters that stand beside the board while you play.
// One module for the server (validation, simulated players' looks) and every page (the creator, the game page):
// UMD, window.ChessTwoCharacters in a browser, module.exports in Node. Pure data and Canvas 2D drawing, no DOM.
//
//   PARTS                     every customisation option, by field
//   EMOTES                    every emote: id, label, pose, the perk that unlocks it ('' = comes with Board Buddy)
//   COSTUMES                  the parody characters (fixed looks, bought as perks)
//   sanitize(spec)            a clean spec from anything (unknown fields and values dropped, defaults filled in)
//   specFor(seed)             a stable random look from a string (simulated players, the computer)
//   resolve(spec)             the look to draw: a costume's own parts when spec.costume is set
//   draw(ctx, spec, x, y, h, anim)   draws the character standing on (x, y), h pixels tall.
//                             anim: {pose, t (seconds into the pose), face (1 right, -1 left), time (clock for idling)}
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoCharacters = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';

  var PARTS = {
    skin: ['#ffdfc4', '#f0c8a0', '#e0ac7e', '#c68b59', '#a5694f', '#8d5524', '#5c3a21', '#b6e3c8', '#c9d4ff'],
    hair: ['short', 'spiky', 'long', 'bun', 'curly', 'mohawk', 'sidepart', 'none'],
    hairColor: ['#1d1a17', '#4a3020', '#8a5a2b', '#d8b46a', '#e8e2d4', '#b23a2a', '#e07a3a', '#3f6fd6', '#d65ab0', '#3fbf8f'],
    eyes: ['dots', 'happy', 'wide', 'sleepy', 'determined'],
    mouth: ['smile', 'grin', 'flat', 'open', 'smirk'],
    outfit: ['tee', 'hoodie', 'polo', 'suit', 'jersey', 'robe'],
    outfitColor: ['#d1a23a', '#2fb3a0', '#3a6ed6', '#c8433a', '#7a4fd0', '#2b2f36', '#f2eee2', '#3f9a4a', '#e07a3a', '#e05a9a'],
    legs: ['pants', 'shorts', 'skirt'],
    legColor: ['#2b2f36', '#3a4e78', '#6b5a44', '#c9b48a', '#1f3b2e', '#8a2f2a', '#e8e2d4'],
    hat: ['none', 'cap', 'beanie', 'crown', 'tophat', 'wizard', 'headband', 'headset', 'bucket', 'party', 'pirate'],
    acc: ['none', 'glasses', 'shades', 'mustache', 'beard', 'bowtie', 'scarf', 'monocle', 'earrings']
  };
  var LABELS = {
    skin: 'Skin', hair: 'Hair', hairColor: 'Hair colour', eyes: 'Eyes', mouth: 'Mouth', outfit: 'Top', outfitColor: 'Top colour',
    legs: 'Bottoms', legColor: 'Bottoms colour', hat: 'Hat', acc: 'Extra'
  };
  var DEFAULT = { skin: '#f0c8a0', hair: 'short', hairColor: '#4a3020', eyes: 'dots', mouth: 'smile', outfit: 'tee',
    outfitColor: '#d1a23a', legs: 'pants', legColor: '#2b2f36', hat: 'none', acc: 'none', costume: '' };

  // Emotes. perk '' comes with Board Buddy; the rest come with an emote pack. Costumes add their own lines (see parody-lines.js).
  var EMOTES = [
    { id: 'wave', label: 'Wave', pose: 'wave', perk: '', icon: '\u{1F44B}' },
    { id: 'gg', label: 'Good game', pose: 'thumbs', perk: '', icon: '\u{1F44D}', say: 'GG!' },
    { id: 'think', label: 'Hmm', pose: 'think', perk: '', icon: '\u{1F914}' },
    { id: 'cheer', label: 'Cheer', pose: 'cheer', perk: '', icon: '\u{1F389}' },
    { id: 'dance', label: 'Dance', pose: 'dance', perk: 'emotes-hype', icon: '\u{1F57A}' },
    { id: 'flex', label: 'Flex', pose: 'flex', perk: 'emotes-hype', icon: '\u{1F4AA}' },
    { id: 'clap', label: 'Clap', pose: 'clap', perk: 'emotes-hype', icon: '\u{1F44F}' },
    { id: 'point', label: 'Your move', pose: 'point', perk: 'emotes-hype', icon: '\u{1F449}', say: 'Your move.' },
    { id: 'facepalm', label: 'Facepalm', pose: 'facepalm', perk: 'emotes-salty', icon: '\u{1F926}' },
    { id: 'shrug', label: 'Shrug', pose: 'shrug', perk: 'emotes-salty', icon: '\u{1F937}' },
    { id: 'stomp', label: 'Stomp', pose: 'stomp', perk: 'emotes-salty', icon: '\u{1F4A2}' },
    { id: 'sweat', label: 'Nervous', pose: 'sweat', perk: 'emotes-salty', icon: '\u{1F605}' },
    // the costume's signature move: a catchphrase from that character's lines
    { id: 'catchphrase', label: 'Catchphrase', pose: 'point', perk: 'costume', icon: '\u{1F4AC}' }
  ];
  var POSE_SECONDS = 2.4;

  // Parody characters. Invented names and cartoon looks drawn here; jokes about public personas only.
  var PARODY_NOTE = 'Parody characters for fun. Not affiliated with, endorsed by, or depicting any real person.';
  var COSTUMES = [
    { id: 'magnum', name: 'Magnum Carlton', perk: 'costume-magnum', blurb: 'Wears shorts to every tournament and will tell you it is his right. Suspicious of every good move you make.',
      look: { skin: '#ffdfc4', hair: 'sidepart', hairColor: '#d8b46a', eyes: 'determined', mouth: 'flat', outfit: 'polo', outfitColor: '#3a6ed6',
        legs: 'shorts', legColor: '#c9b48a', hat: 'none', acc: 'none' } },
    { id: 'checkcaru', name: 'Checkcaru Nikimura', perk: 'costume-checkcaru', blurb: 'Insists it is a real rivalry. Number two overall, number one in bullet, and he will stand on business about it.',
      look: { skin: '#f0c8a0', hair: 'short', hairColor: '#1d1a17', eyes: 'wide', mouth: 'open', outfit: 'hoodie', outfitColor: '#c8433a',
        legs: 'pants', legColor: '#2b2f36', hat: 'headset', acc: 'none' } },
    { id: 'danny', name: 'Danny Hammer', perk: 'costume-danny', blurb: 'An obviously fake mustache and one question: how much for the website? Wants to own all of chess.',
      look: { skin: '#e0ac7e', hair: 'none', hairColor: '#1d1a17', eyes: 'sleepy', mouth: 'smirk', outfit: 'suit', outfitColor: '#2b2f36',
        legs: 'pants', legColor: '#2b2f36', hat: 'tophat', acc: 'fakestache' } }
  ];
  var costumeMap = {};
  COSTUMES.forEach(function(c){ costumeMap[c.id] = c; });

  function sanitize(spec){
    var s = {}, src = spec && typeof spec === 'object' ? spec : {};
    for (var k in PARTS){
      var v = src[k];
      s[k] = typeof v === 'string' && PARTS[k].indexOf(v) >= 0 ? v : DEFAULT[k];
    }
    s.costume = typeof src.costume === 'string' && costumeMap[src.costume] ? src.costume : '';
    return s;
  }
  function resolve(spec){
    var s = sanitize(spec);
    if (s.costume){ var c = costumeMap[s.costume].look, o = {}; for (var k in c) o[k] = c[k]; o.costume = s.costume; return o; }
    return s;
  }
  function hash(str){ var h = 2166136261 >>> 0; str = String(str); for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function specFor(seed){
    var h = hash(seed), s = {}, n = 0;
    var next = function(){ h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 + (n++)) >>> 0; return h / 4294967296; };
    for (var k in PARTS) s[k] = PARTS[k][Math.floor(next() * PARTS[k].length)];
    if (next() < 0.55) s.hat = 'none';
    if (next() < 0.6) s.acc = 'none';
    if (s.skin === '#b6e3c8' || s.skin === '#c9d4ff') s.skin = PARTS.skin[Math.floor(next() * 7)]; // simulated players look human-coloured
    if (s.outfit === 'robe' || s.hat === 'wizard' || s.hat === 'crown') { s.outfit = 'tee'; s.hat = 'none'; }
    if (s.hat === 'pirate' || s.hat === 'party') s.hat = 'none';
    s.costume = '';
    return s;
  }

  // ---- poses: arm angles (0 = hanging down, + = raised forward/out) and body motion over the pose's time ----
  // each arm: [shoulder angle, elbow bend]. Angles in radians, measured from straight down, outward positive.
  function pose(name, t, time){
    var idle = Math.sin(time * 2.2) * 0.02;
    var p = { L: [0.18 + idle, 0.15], R: [0.18 - idle, 0.15], bob: Math.sin(time * 2.2) * 0.6, tilt: 0, lean: 0, squash: 0, legs: 0, hand: null, fx: null };
    var k = Math.min(1, t / 0.25), out = Math.max(0, 1 - Math.max(0, t - (POSE_SECONDS - 0.35)) / 0.35), w = k * out;
    var mix = function(a, b){ return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };
    switch (name){
      case 'wave': p.R = mix(p.R, [2.7, 0.5 + Math.sin(t * 14) * 0.45]); p.tilt = 0.06 * w; break;
      case 'thumbs': p.R = mix(p.R, [1.4, 1.6]); p.hand = { R: 'thumb' }; p.bob += Math.abs(Math.sin(t * 6)) * 2 * w; break;
      case 'think': p.R = mix(p.R, [0.9, 2.5]); p.L = mix(p.L, [0.6, 1.7]); p.tilt = -0.12 * w; p.fx = 'dots'; break;
      case 'cheer': p.L = mix(p.L, [2.9, 0.2]); p.R = mix(p.R, [2.9, 0.2]); p.bob += Math.abs(Math.sin(t * 9)) * 7 * w; p.fx = 'confetti'; break;
      case 'dance': p.L = mix(p.L, [1.6 + Math.sin(t * 8) * 0.9, 1.0]); p.R = mix(p.R, [1.6 - Math.sin(t * 8) * 0.9, 1.0]);
        p.lean = Math.sin(t * 8) * 0.18 * w; p.bob += Math.abs(Math.sin(t * 8)) * 4 * w; p.legs = Math.sin(t * 8) * w; p.fx = 'notes'; break;
      case 'flex': p.L = mix(p.L, [1.7, 2.6]); p.R = mix(p.R, [1.7, 2.6]); p.squash = 0.04 * Math.abs(Math.sin(t * 5)) * w; p.fx = 'sparkle'; break;
      case 'clap': { var c = Math.abs(Math.sin(t * 11)); p.L = mix(p.L, [1.1, 1.9 - c * 0.3]); p.R = mix(p.R, [1.1, 1.9 - c * 0.3]); p.fx = c > 0.9 ? 'clap' : null; break; }
      case 'point': p.R = mix(p.R, [1.6, 0.05]); p.lean = 0.08 * w; p.hand = { R: 'point' }; break;
      case 'facepalm': p.R = mix(p.R, [1.2, 2.75]); p.tilt = 0.18 * w; p.bob -= 2 * w; break;
      case 'shrug': p.L = mix(p.L, [0.5, 1.7]); p.R = mix(p.R, [0.5, 1.7]); p.bob += Math.sin(Math.min(1, t * 3) * Math.PI) * 3 * w; p.tilt = 0.1 * Math.sin(t * 2) * w; break;
      case 'stomp': p.L = mix(p.L, [0.7, 1.9]); p.R = mix(p.R, [0.7, 1.9]); p.legs = (Math.sin(t * 13) > 0 ? 1 : -1) * 0.6 * w; p.bob -= Math.abs(Math.sin(t * 13)) * 2 * w; p.fx = 'steam'; break;
      case 'sweat': p.L = mix(p.L, [0.4, 1.0]); p.R = mix(p.R, [1.3, 2.4]); p.lean = Math.sin(t * 20) * 0.02 * w; p.fx = 'sweat'; break;
    }
    return p;
  }

  // ---- drawing ----
  function shade(hex, f){ // f < 0 darker, > 0 lighter
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var m = function(c){ return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); };
    return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
  }
  function rr(ctx, x, y, w, h, r){
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function arm(ctx, sx, sy, side, a, sleeve, skin, u, hand){
    // side: -1 left, +1 right (in the figure's own frame, before facing)
    var up = 15 * u, lo = 14 * u;
    var a1 = a[0], ex = sx + Math.sin(a1) * up * side, ey = sy + Math.cos(a1) * up;
    var a2 = a1 + a[1], hx = ex + Math.sin(a2) * lo * side, hy = ey + Math.cos(a2) * lo;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = shade(sleeve, -0.25); ctx.lineWidth = 8.5 * u;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = sleeve; ctx.lineWidth = 6.5 * u;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.5 * u;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, 3.6 * u, 0, Math.PI * 2); ctx.fill();
    if (hand === 'thumb'){ ctx.strokeStyle = skin; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy - 5.5 * u); ctx.stroke(); }
    if (hand === 'point'){ ctx.strokeStyle = skin; ctx.lineWidth = 2.4 * u; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.sin(a2) * 6 * u * side, hy + Math.cos(a2) * 6 * u); ctx.stroke(); }
    return { x: hx, y: hy };
  }

  function draw(ctx, spec, x, y, h, anim){
    anim = anim || {};
    var s = resolve(spec), u = h / 100, time = anim.time || 0;
    var P = pose(anim.pose || 'idle', anim.t || 0, time);
    var face = anim.face === -1 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    // shadow on the floor
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 20 * u, 4.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(face, 1);
    ctx.translate(0, -P.bob * u);
    ctx.rotate(P.lean);
    ctx.scale(1 + P.squash, 1 - P.squash);
    var skin = s.skin, top = s.outfitColor, bot = s.legColor;

    // legs: two capsules, or shorts showing the knees, or a skirt
    var lx = 6 * u, legTop = -32 * u, lsw = P.legs * 4 * u;
    ctx.lineCap = 'round';
    for (var i = -1; i <= 1; i += 2){
      var lift = (i === 1 ? Math.max(0, P.legs) : Math.max(0, -P.legs)) * 4 * u;
      var fx = i * lx + (i === 1 ? lsw : -lsw) * 0.3, fy = -3 * u - lift;
      if (s.legs === 'shorts'){
        ctx.strokeStyle = skin; ctx.lineWidth = 6.5 * u; ctx.beginPath(); ctx.moveTo(i * lx, legTop + 14 * u); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.strokeStyle = bot; ctx.lineWidth = 9.5 * u; ctx.beginPath(); ctx.moveTo(i * lx, legTop); ctx.lineTo(i * lx * 1.05, legTop + 13 * u); ctx.stroke();
      } else if (s.legs === 'skirt'){
        ctx.strokeStyle = skin; ctx.lineWidth = 5.5 * u; ctx.beginPath(); ctx.moveTo(i * lx * .8, legTop + 8 * u); ctx.lineTo(fx, fy); ctx.stroke();
      } else {
        ctx.strokeStyle = bot; ctx.lineWidth = 8.5 * u; ctx.beginPath(); ctx.moveTo(i * lx, legTop); ctx.lineTo(fx, fy); ctx.stroke();
      }
      ctx.fillStyle = '#1d1a17'; rr(ctx, fx - 5 * u + (i > 0 ? 1 * u : -1 * u), fy - 1 * u, 10 * u, 5 * u, 2.4 * u); ctx.fill(); // shoes
    }
    if (s.legs === 'skirt'){ ctx.fillStyle = bot; ctx.beginPath(); ctx.moveTo(-11 * u, legTop - 1 * u); ctx.lineTo(11 * u, legTop - 1 * u); ctx.lineTo(15 * u, legTop + 14 * u); ctx.lineTo(-15 * u, legTop + 14 * u); ctx.closePath(); ctx.fill(); }

    // body and tilt pivot (the head tilts on the neck)
    var sy = -58 * u, bodyTop = -63 * u;
    var arms = function(behind){
      var hands = {};
      if (behind){ hands.L = arm(ctx, -12 * u, sy, -1, P.L, top, skin, u, P.hand && P.hand.L); }
      else hands.R = arm(ctx, 12 * u, sy, 1, P.R, top, skin, u, P.hand && P.hand.R);
      return hands;
    };
    arms(true);
    // torso
    var g = ctx.createLinearGradient(0, bodyTop, 0, legTop);
    g.addColorStop(0, shade(top, 0.12)); g.addColorStop(1, shade(top, -0.18));
    ctx.fillStyle = g;
    if (s.outfit === 'robe'){
      ctx.beginPath(); ctx.moveTo(-13 * u, bodyTop + 3 * u); ctx.lineTo(13 * u, bodyTop + 3 * u); ctx.lineTo(18 * u, -6 * u); ctx.lineTo(-18 * u, -6 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f1c96a'; for (var st = 0; st < 3; st++){ ctx.beginPath(); ctx.arc(-6 * u + st * 7 * u, -26 * u + st * 6 * u, 1.6 * u, 0, Math.PI * 2); ctx.fill(); }
    } else {
      rr(ctx, -14 * u, bodyTop, 28 * u, 34 * u, 8 * u); ctx.fill();
    }
    if (s.outfit === 'suit'){
      ctx.fillStyle = '#f2eee2'; ctx.beginPath(); ctx.moveTo(-5 * u, bodyTop + 1 * u); ctx.lineTo(5 * u, bodyTop + 1 * u); ctx.lineTo(0, bodyTop + 16 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b8352c'; ctx.beginPath(); ctx.moveTo(-1.6 * u, bodyTop + 3 * u); ctx.lineTo(1.6 * u, bodyTop + 3 * u); ctx.lineTo(2.4 * u, bodyTop + 14 * u); ctx.lineTo(0, bodyTop + 17 * u); ctx.lineTo(-2.4 * u, bodyTop + 14 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(top, -0.4); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(-5 * u, bodyTop + 1 * u); ctx.lineTo(-2 * u, bodyTop + 22 * u); ctx.moveTo(5 * u, bodyTop + 1 * u); ctx.lineTo(2 * u, bodyTop + 22 * u); ctx.stroke();
    } else if (s.outfit === 'polo'){
      ctx.fillStyle = shade(top, 0.35); ctx.beginPath(); ctx.moveTo(-7 * u, bodyTop + 0.5 * u); ctx.lineTo(0, bodyTop + 6 * u); ctx.lineTo(7 * u, bodyTop + 0.5 * u); ctx.lineTo(4 * u, bodyTop + 3 * u); ctx.lineTo(-4 * u, bodyTop + 3 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(top, -0.35); ctx.beginPath(); ctx.arc(0, bodyTop + 9 * u, 0.9 * u, 0, Math.PI * 2); ctx.arc(0, bodyTop + 13 * u, 0.9 * u, 0, Math.PI * 2); ctx.fill();
    } else if (s.outfit === 'hoodie'){
      ctx.strokeStyle = shade(top, -0.3); ctx.lineWidth = 1.2 * u; rr(ctx, -8 * u, bodyTop + 18 * u, 16 * u, 8 * u, 3 * u); ctx.stroke();
      ctx.strokeStyle = '#f2eee2'; ctx.beginPath(); ctx.moveTo(-3 * u, bodyTop + 2 * u); ctx.lineTo(-3.5 * u, bodyTop + 11 * u); ctx.moveTo(3 * u, bodyTop + 2 * u); ctx.lineTo(3.5 * u, bodyTop + 11 * u); ctx.stroke();
    } else if (s.outfit === 'jersey'){
      ctx.fillStyle = '#f2eee2'; ctx.font = '700 ' + Math.round(12 * u) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.costume === 'checkcaru' ? '2' : '8', 0, bodyTop + 16 * u);
    } else if (s.outfit === 'tee'){
      ctx.strokeStyle = shade(top, -0.3); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(0, bodyTop, 5 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    if (s.costume === 'checkcaru'){ // a "#2" badge he did not choose
      ctx.fillStyle = '#f1c96a'; ctx.beginPath(); ctx.arc(-7 * u, bodyTop + 11 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2f36'; ctx.font = '700 ' + Math.round(5 * u) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('#2', -7 * u, bodyTop + 11.3 * u);
    }
    if (s.costume === 'danny'){ // a bag of money, of course
      ctx.fillStyle = '#c9b48a'; ctx.beginPath(); ctx.ellipse(-19 * u, -12 * u, 6 * u, 7 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f9a4a'; ctx.font = '700 ' + Math.round(7 * u) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', -19 * u, -11.5 * u);
    }
    if (s.acc === 'scarf'){ ctx.fillStyle = '#c8433a'; rr(ctx, -10 * u, bodyTop - 2 * u, 20 * u, 5 * u, 2.5 * u); ctx.fill(); rr(ctx, 4 * u, bodyTop + 1 * u, 5 * u, 13 * u, 2 * u); ctx.fill(); }
    if (s.acc === 'bowtie'){ ctx.fillStyle = '#c8433a'; ctx.beginPath(); ctx.moveTo(0, bodyTop + 2 * u); ctx.lineTo(-5 * u, bodyTop - 1 * u); ctx.lineTo(-5 * u, bodyTop + 5 * u); ctx.closePath(); ctx.moveTo(0, bodyTop + 2 * u); ctx.lineTo(5 * u, bodyTop - 1 * u); ctx.lineTo(5 * u, bodyTop + 5 * u); ctx.closePath(); ctx.fill(); }

    // head
    var hy = -80 * u, hr = 17 * u;
    ctx.save();
    ctx.translate(0, bodyTop); ctx.rotate(P.tilt); ctx.translate(0, -bodyTop);
    ctx.fillStyle = skin; rr(ctx, -4 * u, bodyTop - 5 * u, 8 * u, 7 * u, 2 * u); ctx.fill(); // neck
    // long hair and bun sit behind the head
    if (s.hair === 'long'){ ctx.fillStyle = s.hairColor; rr(ctx, -18 * u, hy - 8 * u, 36 * u, 30 * u, 10 * u); ctx.fill(); }
    if (s.hair === 'bun'){ ctx.fillStyle = s.hairColor; ctx.beginPath(); ctx.arc(0, hy - hr - 4 * u, 7 * u, 0, Math.PI * 2); ctx.fill(); }
    var hg = ctx.createRadialGradient(-5 * u, hy - 6 * u, 2 * u, 0, hy, hr * 1.1);
    hg.addColorStop(0, shade(skin, 0.15)); hg.addColorStop(1, shade(skin, -0.12));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, hy, hr, hr * 1.02, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-hr + 1 * u, hy + 2 * u, 3.5 * u, 0, Math.PI * 2); ctx.arc(hr - 1 * u, hy + 2 * u, 3.5 * u, 0, Math.PI * 2); ctx.fill(); // ears
    // hair on top
    ctx.fillStyle = s.hairColor;
    var H = s.hair;
    if (H === 'short' || H === 'long' || H === 'bun'){ ctx.beginPath(); ctx.ellipse(0, hy - 7 * u, hr * 1.02, hr * 0.62, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-hr * 1.02, hy - 7.5 * u, 4 * u, 8 * u); ctx.fillRect(hr * 1.02 - 4 * u, hy - 7.5 * u, 4 * u, 8 * u); }
    else if (H === 'spiky'){ ctx.beginPath(); ctx.moveTo(-hr, hy - 3 * u); for (var sp = 0; sp <= 6; sp++){ var ax = -hr + sp * hr / 3; ctx.lineTo(ax - hr / 6, hy - hr - (sp % 2 ? 1 : 9) * u); ctx.lineTo(ax, hy - hr + 3 * u); } ctx.lineTo(hr, hy - 3 * u); ctx.closePath(); ctx.fill(); }
    else if (H === 'curly'){ for (var cu = 0; cu < 9; cu++){ var ca = Math.PI + cu / 8 * Math.PI; ctx.beginPath(); ctx.arc(Math.cos(ca) * hr * 0.9, hy - 3 * u + Math.sin(ca) * hr * 0.9, 6 * u, 0, Math.PI * 2); ctx.fill(); } }
    else if (H === 'mohawk'){ rr(ctx, -3.5 * u, hy - hr - 9 * u, 7 * u, 17 * u, 3 * u); ctx.fill(); }
    else if (H === 'sidepart'){ ctx.beginPath(); ctx.ellipse(1 * u, hy - 8 * u, hr * 1.04, hr * 0.6, -0.12, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(-hr, hy - 6 * u); ctx.quadraticCurveTo(-4 * u, hy - 3 * u, 4 * u, hy - 12 * u); ctx.lineTo(-hr, hy - 12 * u); ctx.closePath(); ctx.fill(); }
    // face
    var ex = 6 * u, ey = hy + 1 * u;
    ctx.fillStyle = '#1d1a17'; ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1.6 * u; ctx.lineCap = 'round';
    var E = s.eyes;
    for (var e = -1; e <= 1; e += 2){
      var exx = e * ex;
      if (E === 'happy'){ ctx.beginPath(); ctx.arc(exx, ey + 1 * u, 2.6 * u, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else if (E === 'wide'){ ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(exx, ey, 3.4 * u, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1d1a17'; ctx.beginPath(); ctx.arc(exx + 0.6 * u, ey, 1.8 * u, 0, Math.PI * 2); ctx.fill(); }
      else if (E === 'sleepy'){ ctx.beginPath(); ctx.moveTo(exx - 2.6 * u, ey); ctx.lineTo(exx + 2.6 * u, ey); ctx.stroke(); ctx.beginPath(); ctx.arc(exx, ey, 2.2 * u, 0, Math.PI); ctx.fill(); }
      else if (E === 'determined'){ ctx.beginPath(); ctx.arc(exx, ey + 0.5 * u, 2 * u, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(exx - 3 * u * e, ey - 5 * u); ctx.lineTo(exx + 3 * u * e, ey - 3 * u); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(exx, ey, 2.1 * u, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(230,110,100,.28)'; ctx.beginPath(); ctx.arc(-10 * u, hy + 7 * u, 3 * u, 0, Math.PI * 2); ctx.arc(10 * u, hy + 7 * u, 3 * u, 0, Math.PI * 2); ctx.fill();
    var my = hy + 9 * u, M = s.mouth;
    ctx.strokeStyle = '#5a2a22'; ctx.lineWidth = 1.6 * u;
    if (M === 'grin'){ ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, my - 1 * u, 5 * u, 0.1 * Math.PI, 0.9 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (M === 'flat'){ ctx.beginPath(); ctx.moveTo(-4 * u, my); ctx.lineTo(4 * u, my); ctx.stroke(); }
    else if (M === 'open'){ ctx.fillStyle = '#5a2a22'; ctx.beginPath(); ctx.ellipse(0, my, 3.4 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (M === 'smirk'){ ctx.beginPath(); ctx.moveTo(-4 * u, my); ctx.quadraticCurveTo(1 * u, my + 2 * u, 5 * u, my - 2.5 * u); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(0, my - 2 * u, 4 * u, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
    // accessories on the face
    var A = s.acc;
    if (A === 'glasses' || A === 'shades'){
      ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1.4 * u; ctx.fillStyle = A === 'shades' ? '#1d1a17' : 'rgba(180,220,255,.25)';
      for (var gl = -1; gl <= 1; gl += 2){ rr(ctx, gl * ex - 4.5 * u, ey - 3.5 * u, 9 * u, 7 * u, 2.5 * u); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-1.5 * u, ey); ctx.lineTo(1.5 * u, ey); ctx.stroke();
    }
    if (A === 'mustache' || A === 'fakestache'){
      ctx.fillStyle = A === 'fakestache' ? '#111' : s.hairColor;
      ctx.beginPath(); ctx.moveTo(0, my - 3.5 * u);
      ctx.bezierCurveTo(-4 * u, my - 6 * u, -9 * u, my - 4 * u, -10 * u, my - 0.5 * u); ctx.bezierCurveTo(-7 * u, my - 2 * u, -3 * u, my - 1.8 * u, 0, my - 2 * u);
      ctx.bezierCurveTo(3 * u, my - 1.8 * u, 7 * u, my - 2 * u, 10 * u, my - 0.5 * u); ctx.bezierCurveTo(9 * u, my - 4 * u, 4 * u, my - 6 * u, 0, my - 3.5 * u); ctx.fill();
      if (A === 'fakestache'){ // the string that holds it on, and a corner peeling off
        ctx.strokeStyle = 'rgba(240,240,240,.85)'; ctx.lineWidth = 0.7 * u;
        ctx.beginPath(); ctx.moveTo(-10 * u, my - 1 * u); ctx.lineTo(-hr + 1 * u, hy + 2 * u); ctx.moveTo(10 * u, my - 1 * u); ctx.lineTo(hr - 1 * u, hy + 2 * u); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(10 * u, my - 0.5 * u); ctx.lineTo(12.5 * u, my + 2.5 * u); ctx.lineTo(9 * u, my + 0.5 * u); ctx.closePath(); ctx.fill();
      }
    }
    if (A === 'beard'){ ctx.fillStyle = s.hairColor; ctx.beginPath(); ctx.moveTo(-hr + 2 * u, hy + 2 * u); ctx.quadraticCurveTo(0, hy + hr + 9 * u, hr - 2 * u, hy + 2 * u); ctx.quadraticCurveTo(0, hy + 13 * u, -hr + 2 * u, hy + 2 * u); ctx.fill(); }
    if (A === 'monocle'){ ctx.strokeStyle = '#f1c96a'; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.arc(ex + 1 * u, ey + 1 * u, 3.8 * u, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(180,220,255,.18)'; ctx.beginPath(); ctx.arc(ex + 1 * u, ey + 1 * u, 3.4 * u, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#f1c96a'; ctx.lineWidth = 0.7 * u; ctx.beginPath(); ctx.moveTo(ex + 1 * u, ey + 4.5 * u); ctx.quadraticCurveTo(ex + 5 * u, ey + 14 * u, 2 * u, hy + 12 * u); ctx.stroke(); }
    if (A === 'earrings'){ ctx.fillStyle = '#f1c96a'; ctx.strokeStyle = shade('#f1c96a', -0.2); ctx.lineWidth = 0.8 * u; for (var ei = -1; ei <= 1; ei += 2){ ctx.beginPath(); ctx.arc(ei * (hr - 1 * u), hy + 5 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(ei * (hr - 1 * u), hy + 5 * u, 1.2 * u, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill(); ctx.fillStyle = '#f1c96a'; } }
    // hats
    var T = s.hat;
    if (T === 'cap'){ ctx.fillStyle = top; ctx.beginPath(); ctx.ellipse(0, hy - 8 * u, hr * 1.04, hr * 0.7, 0, Math.PI, 0); ctx.fill(); rr(ctx, 0, hy - 9 * u, hr + 9 * u, 4 * u, 2 * u); ctx.fill(); }
    else if (T === 'beanie'){ ctx.fillStyle = '#c8433a'; ctx.beginPath(); ctx.ellipse(0, hy - 7 * u, hr * 1.05, hr * 0.85, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f2eee2'; rr(ctx, -hr * 1.05, hy - 9 * u, hr * 2.1, 5 * u, 2 * u); ctx.fill(); ctx.beginPath(); ctx.arc(0, hy - hr - 6 * u, 4 * u, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'crown'){ ctx.fillStyle = '#f1c96a'; ctx.beginPath(); ctx.moveTo(-11 * u, hy - 11 * u); ctx.lineTo(-12 * u, hy - 25 * u); ctx.lineTo(-5 * u, hy - 17 * u); ctx.lineTo(0, hy - 28 * u); ctx.lineTo(5 * u, hy - 17 * u); ctx.lineTo(12 * u, hy - 25 * u); ctx.lineTo(11 * u, hy - 11 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c8433a'; ctx.beginPath(); ctx.arc(0, hy - 15 * u, 2 * u, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'tophat'){ ctx.fillStyle = '#16181c'; rr(ctx, -hr - 3 * u, hy - 14 * u, (hr + 3 * u) * 2, 4.5 * u, 2 * u); ctx.fill(); rr(ctx, -11 * u, hy - 37 * u, 22 * u, 24 * u, 2 * u); ctx.fill(); ctx.fillStyle = '#b8352c'; ctx.fillRect(-11 * u, hy - 19 * u, 22 * u, 4 * u); }
    else if (T === 'wizard'){ ctx.fillStyle = '#5a3fb0'; ctx.beginPath(); ctx.moveTo(-hr - 3 * u, hy - 9 * u); ctx.lineTo(hr + 3 * u, hy - 9 * u); ctx.lineTo(6 * u, hy - 46 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f1c96a'; ctx.beginPath(); ctx.arc(-2 * u, hy - 22 * u, 2 * u, 0, Math.PI * 2); ctx.arc(4 * u, hy - 31 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'headband'){ ctx.fillStyle = '#f2eee2'; rr(ctx, -hr, hy - 9 * u, hr * 2, 4.5 * u, 2 * u); ctx.fill(); ctx.fillStyle = '#c8433a'; ctx.fillRect(-hr, hy - 7.5 * u, hr * 2, 1.4 * u); }
    else if (T === 'headset'){ ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.arc(0, hy - 2 * u, hr + 1.5 * u, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); ctx.fillStyle = '#2b2f36'; rr(ctx, -hr - 4 * u, hy - 4 * u, 6 * u, 10 * u, 2.5 * u); ctx.fill(); rr(ctx, hr - 2 * u, hy - 4 * u, 6 * u, 10 * u, 2.5 * u); ctx.fill(); ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(hr + 1 * u, hy + 5 * u); ctx.quadraticCurveTo(hr - 1 * u, hy + 13 * u, 5 * u, my + 1 * u); ctx.stroke();       ctx.fillStyle = '#c8433a'; ctx.beginPath(); ctx.arc(5 * u, my + 1 * u, 1.6 * u, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'bucket'){ ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(-hr * 1.05, hy - 5 * u); ctx.quadraticCurveTo(-hr * 1.1, hy - 20 * u, 0, hy - 22 * u); ctx.quadraticCurveTo(hr * 1.1, hy - 20 * u, hr * 1.05, hy - 5 * u); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, hy - 22 * u, 11 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'party'){ ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(-7 * u, hy - 10 * u); ctx.lineTo(0, hy - 40 * u); ctx.lineTo(7 * u, hy - 10 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(top, -0.3); ctx.beginPath(); ctx.moveTo(-7 * u, hy - 15 * u); ctx.lineTo(0, hy - 22 * u); ctx.lineTo(7 * u, hy - 15 * u); ctx.lineTo(0, hy - 10 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f2eee2'; ctx.beginPath(); ctx.arc(0, hy - 40 * u, 3.5 * u, 0, Math.PI * 2); ctx.fill(); }
    else if (T === 'pirate'){ ctx.fillStyle = '#1d1a17'; ctx.beginPath(); ctx.moveTo(-hr - 4 * u, hy - 8 * u); ctx.quadraticCurveTo(-hr - 6 * u, hy - 22 * u, 0, hy - 14 * u); ctx.quadraticCurveTo(hr + 6 * u, hy - 22 * u, hr + 4 * u, hy - 8 * u); ctx.lineTo(hr + 4 * u, hy - 4 * u); ctx.lineTo(-hr - 4 * u, hy - 4 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f1c96a'; ctx.beginPath(); ctx.moveTo(0, hy - 19 * u); ctx.lineTo(1.5 * u, hy - 15 * u); ctx.lineTo(5 * u, hy - 15 * u); ctx.lineTo(2.2 * u, hy -12.5 * u); ctx.lineTo(3.2 * u, hy - 9 * u); ctx.lineTo(0, hy - 11.5 * u); ctx.lineTo(-3.2 * u, hy - 9 * u); ctx.lineTo(-2.2 * u, hy - 12.5 * u); ctx.lineTo(-5 * u, hy - 15 * u); ctx.lineTo(-1.5 * u, hy - 15 * u); ctx.closePath(); ctx.fill(); }
    ctx.restore(); // head tilt
    arms(false);

    // pose effects
    var t = anim.t || 0;
    if (P.fx === 'dots'){ ctx.fillStyle = 'rgba(255,255,255,.85)'; for (var d = 0; d < 3; d++) if ((t * 3 % 3) > d){ ctx.beginPath(); ctx.arc(14 * u + d * 6 * u, hy - hr - 4 * u - d * 3 * u, (1.6 + d * .6) * u, 0, Math.PI * 2); ctx.fill(); } }
    if (P.fx === 'confetti'){ var cc = ['#f1c96a', '#2fd3b4', '#e05a9a', '#3a6ed6']; for (var q = 0; q < 14; q++){ var qa = q * 2.4 + t * 2, qr = 12 * u + ((t * 40 + q * 9) % 26) * u; ctx.fillStyle = cc[q % 4]; ctx.fillRect(Math.cos(qa) * qr * .9, hy - 14 * u - Math.abs(Math.sin(qa)) * qr * .8 + (t * 30 % 10) * u, 2.6 * u, 1.6 * u); } }
    if (P.fx === 'notes'){ ctx.fillStyle = '#f1c96a'; ctx.font = Math.round(11 * u) + 'px sans-serif'; ctx.textAlign = 'center'; for (var nn = 0; nn < 2; nn++){ var ny = ((t * 22 + nn * 13) % 26) * u; ctx.globalAlpha = 1 - ny / (26 * u); ctx.fillText(nn ? '\u266B' : '\u266A', (nn ? 18 : -18) * u, hy - 10 * u - ny); } ctx.globalAlpha = 1; }
    if (P.fx === 'sparkle'){ ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 1.3 * u; for (var sk = 0; sk < 4; sk++){ var sa = sk * Math.PI / 2 + t * 3, sx2 = Math.cos(sa) * 26 * u, sy2 = -55 * u + Math.sin(sa) * 18 * u; ctx.beginPath(); ctx.moveTo(sx2 - 3 * u, sy2); ctx.lineTo(sx2 + 3 * u, sy2); ctx.moveTo(sx2, sy2 - 3 * u); ctx.lineTo(sx2, sy2 + 3 * u); ctx.stroke(); } }
    if (P.fx === 'clap'){ ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 1.2 * u; for (var cl = 0; cl < 5; cl++){ var ca2 = -Math.PI / 2 + (cl - 2) * 0.4; ctx.beginPath(); ctx.moveTo(14 * u + Math.cos(ca2) * 6 * u, -52 * u + Math.sin(ca2) * 6 * u); ctx.lineTo(14 * u + Math.cos(ca2) * 10 * u, -52 * u + Math.sin(ca2) * 10 * u); ctx.stroke(); } }
    if (P.fx === 'steam'){ ctx.fillStyle = 'rgba(230,230,230,.7)'; for (var sm = 0; sm < 2; sm++){ var smy = ((t * 30 + sm * 12) % 22) * u; ctx.beginPath(); ctx.arc((sm ? 12 : -12) * u, hy - hr - smy, (3 + smy / u / 8) * u, 0, Math.PI * 2); ctx.fill(); } ctx.strokeStyle = '#d6452f'; ctx.lineWidth = 2 * u; for (var an = 0; an < 4; an++){ var aa = an * Math.PI / 2 + Math.PI / 4, ax2 = 17 * u, ay2 = hy - 12 * u; ctx.beginPath(); ctx.moveTo(ax2 + Math.cos(aa) * 2 * u, ay2 + Math.sin(aa) * 2 * u); ctx.quadraticCurveTo(ax2 + Math.cos(aa + .5) * 3 * u, ay2 + Math.sin(aa + .5) * 3 * u, ax2 + Math.cos(aa) * 5 * u, ay2 + Math.sin(aa) * 5 * u); ctx.stroke(); } }
    if (P.fx === 'sweat'){ ctx.fillStyle = '#8fd0ff'; var sw = (t * 20 % 14) * u; ctx.beginPath(); ctx.moveTo(hr - 2 * u, hy - 8 * u + sw); ctx.quadraticCurveTo(hr + 3 * u, hy - 2 * u + sw, hr - 2 * u, hy + 1 * u + sw); ctx.quadraticCurveTo(hr - 6 * u, hy - 2 * u + sw, hr - 2 * u, hy - 8 * u + sw); ctx.fill(); }
    ctx.restore();
  }

  function emoteMap(){ var m = {}; EMOTES.forEach(function(e){ m[e.id] = e; }); return m; }
  // which emotes a player may use, from the perk ids they own and the costume they wear
  function allowedEmotes(perks, costume){
    perks = perks || [];
    if (perks.indexOf('buddy') < 0) return [];
    return EMOTES.filter(function(e){
      if (e.perk === '') return true;
      if (e.perk === 'costume') return !!(costume && costumeMap[costume]);
      return perks.indexOf(e.perk) >= 0;
    }).map(function(e){ return e.id; });
  }

  return { PARTS: PARTS, LABELS: LABELS, DEFAULT: DEFAULT, EMOTES: EMOTES, EMOTE: emoteMap(), POSE_SECONDS: POSE_SECONDS,
    COSTUMES: COSTUMES, costumeMap: costumeMap, PARODY_NOTE: PARODY_NOTE,
    sanitize: sanitize, resolve: resolve, specFor: specFor, draw: draw, allowedEmotes: allowedEmotes, pose: pose };
});
