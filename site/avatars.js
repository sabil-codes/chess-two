// site/avatars.js: the data behind 3D avatars (site/avatar3d.js draws them): body types, skin tones, hair, the
// tier ladder earned by winning online games, outfit skins and gear sold in the Shop, and spec validation.
// Shared by the server (what a player may wear) and every page. UMD: window.ChessTwoAvatars / module.exports.
//
// A spec: { body: 'm'|'f'|'nb', tone, hair, hairColor, eyes, tier, skin, gear: {head, face, back, hand, pet} }
//   tier    the outfit tier shown (0 Novice .. 6); the server never lets it pass the tier the player has earned
//   skin    an outfit skin they own ('' = the tier's outfit); parody costumes are skins too
//   gear    one item per slot, each one they own ('' = none)
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoAvatars = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var BODIES = [{ id: 'm', name: 'Male' }, { id: 'f', name: 'Female' }, { id: 'nb', name: 'Non-binary' }];
  // Skin tones. Only the first OPEN_TONES are offered for now; the rest are ready to switch on.
  var TONES = [
    { id: 'porcelain', hex: '#f4d6c3' }, { id: 'light', hex: '#eac0a0' }, { id: 'warm', hex: '#d9a27a' }, { id: 'olive', hex: '#c08a5c' },
    { id: 'tan', hex: '#a86f48' }, { id: 'brown', hex: '#8a5634' }, { id: 'deep', hex: '#6a3f26' }, { id: 'ebony', hex: '#4a2b1b' }
  ];
  var OPEN_TONES = 8;
  var HAIR = ['natural', 'messy', 'short', 'crop', 'swept', 'spiky', 'curly', 'buzz', 'mohawk', 'ponytail', 'bun', 'bob', 'long'];
  var HAIR_COLORS = ['', '#3b2a1e', '#1d1a17', '#6b4326', '#8a5a2b', '#d8b46a', '#b23a2a', '#8f9196', '#e8e2d4', '#3f6fd6', '#2fb3a0', '#7d4fd6', '#d65ab0'];
  var IRISES = [{ id: '', name: 'Natural', hex: '' }, { id: 'brown', name: 'Brown', hex: '#5a341c' }, { id: 'hazel', name: 'Hazel', hex: '#8a6a34' }, { id: 'green', name: 'Green', hex: '#4c8a4e' }, { id: 'blue', name: 'Blue', hex: '#3f78c8' }, { id: 'grey', name: 'Grey', hex: '#8a9aa6' }, { id: 'amber', name: 'Amber', hex: '#c98a24' }, { id: 'violet', name: 'Violet', hex: '#7a4fc0' }];
  var BEARDS = ['none', 'stubble', 'moustache', 'goatee', 'full'];
  var BUILDS = [{ id: '', name: 'Average' }, { id: 'slim', name: 'Slim' }, { id: 'athletic', name: 'Athletic' }, { id: 'heavy', name: 'Heavy' }, { id: 'mighty', name: 'Mighty' }];
  // the face: seven settings, each -2 .. 2, and ready-made faces that set them all
  var FACE_AXES = [{ id: 'eyes', name: 'Eyes', lo: 'Small', hi: 'Big' }, { id: 'brow', name: 'Brows', lo: 'Stern', hi: 'Raised' }, { id: 'nose', name: 'Nose', lo: 'Small', hi: 'Big' }, { id: 'cheeks', name: 'Cheeks', lo: 'Hollow', hi: 'Full' }, { id: 'lips', name: 'Lips', lo: 'Thin', hi: 'Full' }, { id: 'jaw', name: 'Jaw', lo: 'Narrow', hi: 'Wide' }, { id: 'chin', name: 'Chin', lo: 'Short', hi: 'Long' }];
  var FACES = [
    { id: 'natural', name: 'Natural', face: {} }, { id: 'soft', name: 'Soft', face: { eyes: 1, brow: 1, nose: -1, cheeks: 1, lips: 1, jaw: -1, chin: -1 } },
    { id: 'sharp', name: 'Sharp', face: { eyes: -1, brow: -2, nose: 1, cheeks: -2, lips: -1, jaw: -1, chin: 1 } }, { id: 'square', name: 'Square', face: { brow: -1, nose: 1, jaw: 2, chin: 1 } },
    { id: 'round', name: 'Round', face: { eyes: 1, cheeks: 2, jaw: 1, chin: -2 } }, { id: 'hawk', name: 'Hawk', face: { eyes: -1, brow: -2, nose: 2, cheeks: -1, chin: 1 } },
    { id: 'wide', name: 'Wide-eyed', face: { eyes: 2, brow: 2, nose: -1, lips: 1, chin: -1 } }, { id: 'long', name: 'Long', face: { nose: 1, cheeks: -1, jaw: -2, chin: 2 } }
  ];
  var EYES = ['round', 'sharp', 'sleepy'];
  var SLOTS = ['head', 'face', 'back', 'hand', 'pet'];

  // The tier ladder: online arena wins unlock a better outfit and a braver stance.
  // posture: 0 = hunched and trembling (a nervous beginner) .. 1 = upright and confident.
  var TIERS = [
    { id: 0, name: 'Novice', wins: 0, posture: .4, piece: 'pawn', blurb: 'Where everyone starts: a plain sweatshirt, dark trousers and everything still to win.' },
    { id: 1, name: 'Club Player', wins: 1, posture: .3, piece: 'pawn', blurb: 'Your first online win. A clean tee, jeans and new sneakers.' },
    { id: 2, name: 'Challenger', wins: 5, posture: .5, piece: 'knight', blurb: 'Five wins. A varsity bomber with a knight on the back, a cap, and a bounce in your step.' },
    { id: 3, name: 'Master', wins: 15, posture: .75, piece: 'bishop', blurb: 'Fifteen wins. A pinstripe suit cut for you, a silk tie and a gold watch chain.' },
    { id: 4, name: 'Grandmaster', wins: 40, posture: .88, piece: 'rook', blurb: 'Forty wins. A greatcoat frogged in gold, epaulettes, medals and tall boots.' },
    { id: 5, name: 'Legend', wins: 100, posture: 1, piece: 'queen', blurb: 'A hundred wins. Plate armour, rook-tower shoulders and a chequered cape to the ankles.' },
    { id: 6, name: 'Immortal', wins: 250, posture: 1, piece: 'king', blurb: 'Two hundred and fifty wins. A robe with a living chessboard in it, a crown that floats, and feet that no longer touch the floor.' }
  ];
  // Each tier's colours. Every tier has three sets: the first comes with the tier, the others with its divisions II and I.
  // top [main, second, badge, lapel or shirt, metal, -], legs [main, stripe, edge], feet [main, sole or trim, cuff]
  var COLORS = {
    0: [{ name: 'Slate', top: ['#5d6b7a', '#4c5866', '#c9d2da'], legs: ['#2b3038', '#3a414b'], feet: ['#e6e4de', '#cfccc3', '#5d6b7a'], back: ['#5d6b7a', '#4c5866', '#c9d2da'], hat: ['#4c5866', '#5d6b7a'] }, { name: 'Worn', top: ['#8d8168', '#5f553f', '#6d4a3a'], legs: ['#6f6654', '#4b4336'], feet: ['#4a4036', '#2e2822'], back: ['#6a5f55', '#4c423b', '#8c3b32'], hat: ['#4b4a50', '#3b3a40'] }],
    1: [{ name: 'Plain white', top: ['#eceae4', '#d9d6cc', '#8b9390'] }, { name: 'Sky', top: ['#7fb2d9', '#e9eef2', '#f4f6f7'] }, { name: 'Charcoal', top: ['#3a3f45', '#c9cdd0', '#e4b84f'] }],
    2: [{ name: 'Emerald', top: ['#0f6b57', '#efe6d2', '#f1c96a'], legs: ['#20262e', '#efe6d2', '#0f6b57'], feet: ['#f3f1ea', '#d7d2c4', '#0f6b57'], hat: ['#0f6b57', '#efe6d2'] },
      { name: 'Crimson', top: ['#9c2030', '#f0ece2', '#f0ece2'], legs: ['#1c1d22', '#9c2030', '#f0ece2'], feet: ['#1d1d20', '#f0ece2', '#9c2030'], hat: ['#1d1d20', '#9c2030'] },
      { name: 'Midnight', top: ['#23305e', '#f2b33d', '#f2b33d'], legs: ['#2b2f38', '#f2b33d', '#23305e'], feet: ['#f2b33d', '#f3f1ea', '#23305e'], hat: ['#23305e', '#f2b33d'] }],
    3: [{ name: 'Midnight wool', top: ['#1d2438', '#f4f1ea', '#8e1f2e', '#121726', '#d9b25a'], legs: ['#1d2438', '#d9b25a'], feet: ['#2a1a12', '#4a3020', '#2a1a12'], gloves: ['#17120f', '#d9b25a'] },
      { name: 'Charcoal', top: ['#34363b', '#eef0f2', '#1f6f63', '#222327', '#d5d9de'], legs: ['#34363b', '#d5d9de'], feet: ['#151313', '#2a2726', '#151313'], gloves: ['#151313', '#d5d9de'] },
      { name: 'Oxblood', top: ['#4b1420', '#f4efe6', '#1b1b1f', '#2c0b13', '#e0bb66'], legs: ['#1b1b1f', '#e0bb66'], feet: ['#1a1111', '#3a2222', '#1a1111'], gloves: ['#1a1111', '#e0bb66'] }],
    4: [{ name: 'Imperial', top: ['#7c1522', '#e2b85c', '#f2eddf'], legs: ['#f0ead9', '#e2b85c'], feet: ['#17120f', '#e2b85c', '#5a3a24'], accent: '#1f4f9a', hat: ['#7c1522', '#e2b85c', '#17120f'], gloves: ['#f4f0e6', '#e2b85c'] },
      { name: 'Admiral', top: ['#14264f', '#e8c46d', '#f2eddf'], legs: ['#f0ead9', '#e8c46d'], feet: ['#14110f', '#e8c46d', '#14264f'], accent: '#a3202f', hat: ['#f2eddf', '#e8c46d', '#14264f'], gloves: ['#f4f0e6', '#e8c46d'] },
      { name: 'Winter court', top: ['#e9e6de', '#d3a94c', '#1c4a43'], legs: ['#1c4a43', '#d3a94c'], feet: ['#2b1d14', '#d3a94c', '#1c4a43'], accent: '#1c4a43', hat: ['#e9e6de', '#d3a94c', '#1c4a43'], gloves: ['#2b1d14', '#d3a94c'] }],
    5: [{ name: 'Ivory king', top: ['#d9dce2', '#e8bd58', '#3a1d5c'], legs: ['#2b1a44', '#e8bd58'], feet: ['#d9dce2', '#e8bd58', '#3a1d5c'], back: ['#4a2278', '#e8bd58', '#e9e2d2', '#efe9da'], hat: ['#e8bd58', '#7a3fd0'], gloves: ['#c6cad2', '#e8bd58'] },
      { name: 'Black queen', top: ['#4a4d57', '#e8bd58', '#5c1220'], legs: ['#1c1a20', '#e8bd58'], feet: ['#4a4d57', '#e8bd58', '#5c1220'], back: ['#7d1626', '#e8bd58', '#1c1a20', '#1c1a20'], hat: ['#e8bd58', '#d02a3c'], gloves: ['#3e414a', '#e8bd58'] },
      { name: 'Rose gold', top: ['#e6c0ae', '#f6e6d0', '#1d4d57'], legs: ['#173a42', '#f0c9a8'], feet: ['#e6c0ae', '#f6e6d0', '#1d4d57'], back: ['#1d5f6b', '#f0c9a8', '#f3e8dc', '#f3e8dc'], hat: ['#f0c9a8', '#2ec4b6'], gloves: ['#d9b09c', '#f6e6d0'] }],
    6: [{ name: 'Eclipse', top: ['#0c0b14', '#f5c65a', '#241a3e', '#cfe4ff'], legs: ['#0e0d16', '#f5c65a'], feet: ['#14121c', '#f5c65a'], back: ['#0f0c1c', '#f5c65a', '#2a1c52', '#cfe4ff'], hat: ['#f5c65a', '#ffffff'], gloves: ['#12101a', '#f5c65a'] },
      { name: 'Aurora', top: ['#071318', '#4ff0c8', '#0f3a44', '#d8fff5'], legs: ['#081418', '#4ff0c8'], feet: ['#0c1a1f', '#4ff0c8'], back: ['#07161b', '#4ff0c8', '#12505a', '#d8fff5'], hat: ['#c9fff0', '#4ff0c8'], gloves: ['#0b181c', '#4ff0c8'] },
      { name: 'Daybreak', top: ['#efe9dc', '#e8a33a', '#fff6e0', '#e8a33a'], legs: ['#e6dfcf', '#e8a33a'], feet: ['#f2ecdf', '#e8a33a'], back: ['#f4eee1', '#e8a33a', '#ffd98a', '#ff9d5c'], hat: ['#f0b64a', '#ffffff'], gloves: ['#efe9dc', '#e8a33a'] }]
  };
  // How a player stands, each earned with a tier. The first one of a tier is what it wears unless the player picks another.
  var IDLES = [
    { id: 'easy', name: 'Relaxed', tier: 0 }, { id: 'shiver', name: 'Huddled', tier: 0 }, { id: 'slouch', name: 'Slouch', tier: 1 }, { id: 'bounce', name: 'Warm up', tier: 2 }, { id: 'crossed', name: 'Arms crossed', tier: 3 },
    { id: 'think', name: 'Calculating', tier: 3 }, { id: 'parade', name: 'At ease', tier: 4 }, { id: 'hips', name: 'Heroic', tier: 5 }, { id: 'float', name: 'Levitate', tier: 6 }
  ];
  var idleOf = function(tier){ for (var i = 0; i < IDLES.length; i++) if (IDLES[i].tier === tier) return IDLES[i].id; return 'slouch'; };
  function lookColors(tier, i){ var c = COLORS[tier] || COLORS[1]; return c[i] || c[0]; }
  // which tier's piece is worn on each part of the body: the outfit tier's own, unless the player mixed one in (spec.mix)
  var PARTS = ['top', 'legs', 'feet', 'hat', 'back'];
  var HAS = { hat: [0, 2, 4, 5, 6], back: [0, 5, 6] }; // the tiers that have a hat, and something on the back
  function wearOf(spec){
    var m = (spec && spec.mix) || {}, t = (spec && spec.tier) || 0, w = {};
    PARTS.forEach(function(p){ var v = typeof m[p] === 'number' ? m[p] : t;
      if (!t && typeof m[p] !== 'number' && (p === 'hat' || p === 'back') && spec.color !== 1) v = -1; // the starter's plain clothes: the ragged set (colour 1) keeps its hat and blanket
      if (v === -1){ w[p] = -1; return; } w[p] = HAS[p] ? (HAS[p].indexOf(v) >= 0 ? v : -1) : v; });
    return w;
  }
  // The first two tiers were once called Chud and Normie. A player who misses that turns it on at /extras: it changes the
  // words on their own device and nothing else. The server and everyone else keep the names above.
  var OLD_NAMES = { Novice: 'Chud', 'Club Player': 'Normie' }, oldNames = false;
  try { oldNames = typeof document !== 'undefined' && !!JSON.parse(localStorage.getItem('squareless-extras') || '{}').tiers; } catch (e) {}
  // a tier or division as this player wants to read it, also for one the server sent ('Club Player II')
  function tierLabel(text){ if (oldNames) for (var k in OLD_NAMES) if (String(text).indexOf(k) === 0) return OLD_NAMES[k] + String(text).slice(k.length); return text; }
  TIERS.forEach(function(t){ t.name = tierLabel(t.name); });
  // Titles: a line under the name, each won by one feat (server/tiers.js checks them). They change nothing in the game.
  var TITLES = [
    { id: 'first-blood', name: 'First Blood', how: 'Win an online game.' },
    { id: 'hot-streak', name: 'Hot Streak', how: 'Win 5 online games in a row.' },
    { id: 'unstoppable', name: 'Unstoppable', how: 'Win 10 online games in a row.' },
    { id: 'giant-slayer', name: 'Giant Slayer', how: 'Beat someone rated 200 above you in a rated game.' },
    { id: 'speed-demon', name: 'Speed Demon', how: 'Win 25 real-time games.' },
    { id: 'deep-thinker', name: 'Deep Thinker', how: 'Win 25 turn-based games.' },
    { id: 'puzzler', name: 'The Puzzler', how: 'Solve 10 puzzles.' },
    { id: 'storyteller', name: 'The Storyteller', how: 'Beat 5 story opponents.' },
    { id: 'veteran', name: 'The Veteran', how: 'Finish 100 online games.' },
    { id: 'regular', name: 'The Regular', how: 'Play online on 7 different days.' },
    { id: 'never-gives-up', name: 'Never Gives Up', how: 'Lose 25 online games and keep playing.' },
    { id: 'well-travelled', name: 'Well Travelled', how: 'Beat 20 different players.' }
  ], titleMap = {};
  TITLES.forEach(function(t){ titleMap[t.id] = t; });
  // Inside a tier there are three divisions, III, II and I (the first tier has none: one win and you are past it). Steps count every
  // division from the bottom: 0 Novice, 1 Club Player III, 2 Club Player II ... A step up is a promotion; nothing ever moves you down.
  var STEPS = (function(){
    var out = [{ step: 0, tier: 0, division: 0, wins: 0, label: TIERS[0].name }];
    for (var t = 1; t < TIERS.length; t++){
      var a = TIERS[t].wins, b = t + 1 < TIERS.length ? TIERS[t + 1].wins : 1000;
      for (var d = 0; d < 3; d++) out.push({ step: out.length, tier: t, division: 3 - d, wins: Math.round(a + (b - a) * d / 3), label: TIERS[t].name + ' ' + ['III', 'II', 'I'][d] });
    }
    return out;
  })();
  function rankOf(wins){
    wins = wins || 0; var k = 0; for (var i = 0; i < STEPS.length; i++) if (wins >= STEPS[i].wins) k = i;
    var s = STEPS[k], n = STEPS[k + 1] || null;
    return { step: k, tier: s.tier, division: s.division, label: s.label, from: s.wins, next: n ? { step: n.step, label: n.label, wins: n.wins, tier: n.tier } : null };
  }
  // the colour sets a player may wear of a tier: one for reaching it, one more for each division climbed, all once past it
  function colorsOpen(tier, wins){ var k = rankOf(wins); return tier < k.tier ? 3 : tier > k.tier ? 0 : Math.max(1, 4 - (k.division || 3)); }
  function tierFor(wins){ var t = 0; for (var i = 0; i < TIERS.length; i++) if ((wins || 0) >= TIERS[i].wins) t = i; return t; }

  // Outfit skins sold in the Shop (perk id 'skin-<id>'). parody: one of the parody characters (site/parody-lines.js).
  var SKINS = [
    { id: 'paleo', name: 'Paleontologist', price: 500, blurb: 'Khaki field vest, rolled sleeves and dusty boots, ready for a dig.' },
    { id: 'labcoat', name: 'Lab Coat', price: 450, blurb: 'A crisp lab coat with a pocket full of pens.' },
    { id: 'astro', name: 'Astronaut', price: 700, blurb: 'A white flight suit with an orange stripe and a mission patch.' },
    { id: 'knight', name: 'Knight', price: 650, blurb: 'Steel plates and a blue tabard.' },
    { id: 'racer', name: 'Neon Racer', price: 550, blurb: 'A black racing suit with glowing teal stripes.' },
    { id: 'magnum', name: 'Magnum Carlton', price: 600, parody: true, blurb: 'Polo shirt and shorts: it is his right. Parody character.' },
    { id: 'checkcaru', name: 'Checkcaru Nikimura', price: 600, parody: true, blurb: 'A Hawaiian shirt full of flowers and pineapples, and a streaming headset. A real rivalry. Parody character.' },
    { id: 'danny', name: 'Danny Hammer', price: 600, parody: true, blurb: 'Pinstripe suit, top hat and a mustache that is definitely real. Parody character.' },
    { id: 'ray', name: 'Ray Bans-Niemann', price: 600, parody: true, blurb: 'A black suit and huge glasses with blinking lights and an antenna. Totally normal glasses, he says. Parody character.' }
  ];
  // Gear sold in the Shop (perk id 'gear-<id>'), one per slot.
  var GEAR = [
    { id: 'explorer', slot: 'head', name: 'Explorer Hat', price: 200, blurb: 'A wide-brimmed field hat.' },
    { id: 'crown', slot: 'head', name: 'Gold Crown', price: 900, blurb: 'A plain gold band with five points.' },
    { id: 'headphones', slot: 'head', name: 'Headphones', price: 250, blurb: 'Big over-ear cans in teal.' },
    { id: 'shades', slot: 'face', name: 'Shades', price: 150, blurb: 'Dark glasses.' },
    { id: 'monocle', slot: 'face', name: 'Monocle', price: 300, blurb: 'One round lens on a fine chain.' },
    { id: 'backpack', slot: 'back', name: 'Field Backpack', price: 250, blurb: 'A canvas pack with a bedroll.' },
    { id: 'cape', slot: 'back', name: 'Royal Cape', price: 600, blurb: 'A red cape that sways as you move.' },
    { id: 'jetpack', slot: 'back', name: 'Jetpack', price: 800, blurb: 'Twin thrusters with a little flame.' },
    { id: 'hammer', slot: 'hand', name: 'Fossil Hammer', price: 300, blurb: 'A rock hammer for digging up dinosaurs.' },
    { id: 'trophy', slot: 'hand', name: 'Trophy', price: 700, blurb: 'A gold cup, held high.' },
    { id: 'raptor', slot: 'pet', name: 'Baby Raptor', price: 800, blurb: 'A tiny raptor that follows you around.' },
    { id: 'ankylo', slot: 'pet', name: 'Mini Ankylo', price: 800, blurb: 'A pocket-sized armoured friend.' },
    // battle pass season 1 rewards (content/battlepass/season-1.json): earned in the pass, never sold
    { id: 's1-victorian-top-hat', slot: 'head', name: 'Victorian Top Hat', price: 0, pass: 's1', blurb: 'A tall black top hat with a gold band, straight out of an 1850s chess cafe.' },
    { id: 's1-vintage-glasses', slot: 'face', name: 'Vintage Pince-Nez', price: 0, pass: 's1', blurb: 'Small round glasses that clip to the nose, with a fine gold frame.' },
    { id: 's1-golden-pawn', slot: 'hand', name: 'Golden Pawn Trophy', price: 0, pass: 's1', blurb: 'A solid-gold pawn on a marble base.' },
    { id: 's1-hypermodern-book', slot: 'hand', name: 'Hypermodern Theory Book', price: 0, pass: 's1', blurb: 'A leather-bound theory book with a bookmark in the Nimzo-Indian.' },
    { id: 's1-cold-war-clock', slot: 'hand', name: 'Antique Tournament Clock', price: 0, pass: 's1', blurb: 'A wooden chess clock with two faces.' },
    { id: 's1-cafe-chair', slot: 'pet', name: 'Cafe Chair Pet', price: 0, pass: 's1', blurb: 'A tiny wooden cafe chair that hops along behind you.' },
    { id: 's1-castle-tower', slot: 'pet', name: 'Castle Tower Pet', price: 0, pass: 's1', blurb: 'A miniature stone tower that waddles behind you.' }
  ];
  var skinMap = {}, gearMap = {};
  SKINS.forEach(function(s){ skinMap[s.id] = s; });
  GEAR.forEach(function(g){ gearMap[g.id] = g; });

  var DEFAULT = { body: 'nb', tone: 'porcelain', hair: 'natural', hairColor: '', eyes: 'round', iris: '', beard: 'none', build: '', face: {}, tier: 0, color: 0, idle: '', mix: {}, title: '', skin: '', gear: { head: '', face: '', back: '', hand: '', pet: '' } };
  var openTone = function(id){ for (var i = 0; i < OPEN_TONES; i++) if (TONES[i].id === id) return true; return false; };
  // a clean spec from anything; owned: optional list of perk ids (skins and gear are dropped when not owned)
  // wins: optional; when given, colour sets not yet earned fall back to the tier's first
  function sanitize(spec, owned, maxTier, wins){
    var src = spec && typeof spec === 'object' ? spec : {}, s = {};
    s.body = BODIES.some(function(b){ return b.id === src.body; }) ? src.body : DEFAULT.body;
    s.tone = typeof src.tone === 'string' && openTone(src.tone) ? src.tone : TONES[0].id;
    s.hair = HAIR.indexOf(src.hair) >= 0 ? src.hair : DEFAULT.hair;
    s.hairColor = HAIR_COLORS.indexOf(src.hairColor) >= 0 ? src.hairColor : DEFAULT.hairColor;
    s.eyes = EYES.indexOf(src.eyes) >= 0 ? src.eyes : DEFAULT.eyes;
    var top = typeof maxTier === 'number' ? maxTier : TIERS.length - 1;
    s.tier = Math.max(0, Math.min(top, Math.floor(Number(src.tier)) || 0));
    s.iris = IRISES.some(function(i){ return i.id === src.iris; }) ? src.iris : '';
    s.beard = BEARDS.indexOf(src.beard) >= 0 ? src.beard : 'none';
    s.build = BUILDS.some(function(b){ return b.id === src.build; }) ? src.build : '';
    s.face = {}; var f = src.face && typeof src.face === 'object' ? src.face : {};
    FACE_AXES.forEach(function(a){ var v = Math.max(-2, Math.min(2, Math.round(Number(f[a.id])) || 0)); if (v) s.face[a.id] = v; });
    // the outfit: its colours, the way it stands, and single pieces swapped in from other tiers, none above the top one
    var sets = Math.min((COLORS[s.tier] || [1]).length, typeof wins === 'number' ? Math.max(1, colorsOpen(s.tier, wins)) : 3);
    s.color = Math.max(0, Math.min(sets - 1, Math.floor(Number(src.color)) || 0));
    var idle = IDLES.filter(function(i){ return i.id === src.idle; })[0]; s.idle = idle && idle.tier <= top ? idle.id : '';
    s.mix = {}; var mx = src.mix && typeof src.mix === 'object' ? src.mix : {};
    PARTS.forEach(function(p){ var v = mx[p]; if (typeof v === 'number' && v >= 0 && v <= top && v % 1 === 0 && (!HAS[p] || HAS[p].indexOf(v) >= 0)) s.mix[p] = v; else if (HAS[p] && v === -1) s.mix[p] = -1; });
    s.title = typeof src.title === 'string' && /^[a-z0-9-]{0,24}$/.test(src.title) && (!src.title || titleMap[src.title]) ? src.title : '';
    s.follow = src.follow === true; // always wear the newest outfit, promotion after promotion
    var rk = Math.floor(Number(src.rank)); s.rank = rk > 0 && STEPS[rk] ? rk : 0; // the step shown on the name plate (set by the server)
    var skin = typeof src.skin === 'string' ? src.skin : (typeof src.costume === 'string' ? src.costume : ''); // old Board Buddy costumes carry over
    s.skin = skinMap[skin] && (!owned || owned.indexOf('skin-' + skin) >= 0 || owned.indexOf('costume-' + skin) >= 0) ? skin : '';
    s.gear = {};
    var g = src.gear && typeof src.gear === 'object' ? src.gear : {};
    SLOTS.forEach(function(slot){
      var id = g[slot], it = typeof id === 'string' && gearMap[id];
      s.gear[slot] = it && it.slot === slot && (!owned || owned.indexOf('gear-' + id) >= 0) ? id : '';
    });
    return s;
  }
  function hash(str){ var h = 2166136261 >>> 0; str = String(str); for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  // a stable starting look from a name: everyone starts in the first tier; body, hair and eyes vary
  function specFor(seed, tier){
    var h = hash(seed), r = function(n){ h = (Math.imul(h ^ (h >>> 13), 2246822507) + 0x9e3779b9) >>> 0; return h % n; };
    return sanitize({ body: BODIES[r(3)].id, tone: TONES[0].id, hair: HAIR[r(HAIR.length)], hairColor: HAIR_COLORS[r(8)], eyes: EYES[r(EYES.length)], iris: IRISES[r(IRISES.length)].id, face: FACES[r(FACES.length)].face, tier: tier || 0 });
  }
  // a parody rival's look, for the computer opponents
  // the parody characters' own looks: Magnum swept-back blond, Checkcaru black spikes, Danny under his top hat
  function rival(id){ return sanitize({ body: 'm', hair: id === 'danny' ? 'buzz' : id === 'magnum' ? 'swept' : 'spiky', hairColor: id === 'magnum' ? '#d8b46a' : '#1d1a17', eyes: id === 'checkcaru' ? 'round' : 'sharp', tier: 3, skin: id }); }
  return { BODIES: BODIES, TONES: TONES, OPEN_TONES: OPEN_TONES, IRISES: IRISES, BEARDS: BEARDS, BUILDS: BUILDS, FACE_AXES: FACE_AXES, FACES: FACES, TITLES: TITLES, titleMap: titleMap, HAIR: HAIR, HAIR_COLORS: HAIR_COLORS, EYES: EYES, SLOTS: SLOTS,
    tierLabel: tierLabel, TIERS: TIERS, COLORS: COLORS, PARTS: PARTS, HAS: HAS, lookColors: lookColors, wearOf: wearOf, IDLES: IDLES, idleOf: idleOf, SKINS: SKINS, GEAR: GEAR, skinMap: skinMap, gearMap: gearMap, DEFAULT: DEFAULT,
    tierFor: tierFor, STEPS: STEPS, rankOf: rankOf, colorsOpen: colorsOpen, sanitize: sanitize, specFor: specFor, rival: rival, toneHex: function(id){ for (var i = 0; i < TONES.length; i++) if (TONES[i].id === id) return TONES[i].hex; return TONES[0].hex; } };
});
