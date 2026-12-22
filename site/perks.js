// site/perks.js: everything in the Shop besides piece kits (kits.js), all bought with Coins. Shared by the server
// and the pages. UMD: window.ChessTwoPerks / module.exports. In a browser, load avatars.js and boards.js first.
//   kind 'emotes'   an emote pack for your avatar
//   kind 'intro'    a game-start animation that ends on your own board; equip one at a time
//   kind 'board'    a board theme (boards.js); equip one at a time
//   kind 'skin'     an avatar outfit skin (avatars.js SKINS); parody characters are skins
//   kind 'gear'     an item for one avatar slot (avatars.js GEAR)
//   kind 'bundle'   a board + piece kit + intro (+ skin) at a lower price; items: perk ids, or 'kit:<id>' for a kit
// Everyone starts with an avatar (the Chud set), the four basic emotes, the Midnight Felt board and the Classic kit.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory(require('./avatars.js'), require('./boards.js'));
  else root.ChessTwoPerks = factory(root.ChessTwoAvatars, root.ChessTwoBoards);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(A, B){
  'use strict';
  var PERKS = [
    { id: 'emotes-hype', kind: 'emotes', name: 'Hype Emotes', price: 250, icon: '\u{1F57A}', blurb: 'Dance, Flex, Clap and Your move. For when the knight fork lands.' },
    { id: 'emotes-salty', kind: 'emotes', name: 'Salty Emotes', price: 250, icon: '\u{1F926}', blurb: 'Facepalm, Shrug, Stomp and Nervous. For everything else.' },
    { id: 'emotes-dance', kind: 'emotes', name: 'Dance Floor', price: 350, icon: '\u{1F483}', blurb: 'Pawn Shuffle, Rook Robot, Knight Hop and Checkmate Groove: big full-body dances.' },
    { id: 'intro-curtain', kind: 'intro', name: 'Grand Curtain', price: 300, icon: '\u{1F3AD}', blurb: 'Velvet curtains part, a spotlight sweeps the stage, and your pieces take a bow on your board.' },
    { id: 'intro-meteor', kind: 'intro', name: 'Meteor Drop', price: 350, icon: '\u2604\uFE0F', blurb: 'Your pieces streak down from the sky and slam onto your board in a ring of sparks.' },
    { id: 'intro-portal', kind: 'intro', name: 'Summoning Portal', price: 350, icon: '\u{1F300}', blurb: 'A portal opens in the middle of the board and your pieces spiral out to their spots.' },
    { id: 'intro-stampede', kind: 'intro', name: 'Dino Stampede', price: 450, icon: '\u{1F996}', blurb: 'A herd of dinosaurs thunders across the board, row by row, and your pieces are left standing.' },
    { id: 'intro-bloom', kind: 'intro', name: 'Bloom', price: 350, icon: '\u{1F331}', blurb: 'Vines creep across the board, leaves unfurl, and your pieces sprout up where they land.' },
    { id: 'intro-blizzard', kind: 'intro', name: 'Blizzard', price: 350, icon: '\u2744\uFE0F', blurb: 'A snowstorm sweeps over the board and clears to show your pieces frozen in place.' }
  ];
  (B ? B.BOARDS : []).forEach(function(b){ if (b.price > 0 || b.boss) PERKS.push({ id: 'board-' + b.id, kind: 'board', name: b.name, price: b.price, icon: '\u{1F7EB}', blurb: b.blurb, board: b.id, boss: b.boss || '' }); });
  (A ? A.SKINS : []).forEach(function(s){ PERKS.push({ id: 'skin-' + s.id, kind: 'skin', name: s.name, price: s.price, icon: s.parody ? '\u{1F3AD}' : '\u{1F455}', blurb: s.blurb, skin: s.id, parody: !!s.parody }); });
  (A ? A.GEAR : []).forEach(function(g){ PERKS.push({ id: 'gear-' + g.id, kind: 'gear', name: g.name, price: g.price, icon: '\u{1F392}', blurb: g.blurb, gear: g.id, slot: g.slot, pass: g.pass || '' }); });
  PERKS.push(
    { id: 'bundle-jurassic', kind: 'bundle', name: 'Jurassic Bundle', price: 1300, icon: '\u{1F995}', items: ['kit:dinosaurs', 'board-dig', 'intro-stampede', 'skin-paleo'],
      blurb: 'The Dinosaurs kit, the Fossil Dig Site board, the Dino Stampede intro and the Paleontologist skin.' },
    { id: 'bundle-arctic', kind: 'bundle', name: 'Arctic Bundle', price: 1000, icon: '\u{1F427}', items: ['kit:arctic', 'board-arctic', 'intro-blizzard'],
      blurb: 'The Arctic kit, the Ice Floe board and the Blizzard intro.' },
    { id: 'bundle-grove', kind: 'bundle', name: 'Grove Bundle', price: 950, icon: '\u{1F333}', items: ['kit:grove', 'board-grove', 'intro-bloom'],
      blurb: 'The Grove kit, the Grove board and the Bloom intro.' },
    { id: 'bundle-neon', kind: 'bundle', name: 'Neon Night Bundle', price: 800, icon: '\u{1F303}', items: ['kit:neon_grid', 'board-neon', 'intro-portal'],
      blurb: 'The Neon Grid kit, the Neon Arcade board and the Summoning Portal intro.' }
  );
  var perkMap = {};
  PERKS.forEach(function(p){ perkMap[p.id] = p; });
  // the factory's intros (site/content-pack.js) are sold like the others, at the price content/site.json gives them
  function adopt(pack){
    if (!pack || !pack.introArt || !pack.site) return;
    var set = pack.site.intros || {};
    pack.introArt.forEach(function(i){
      var meta = set[i.id], id = 'intro-' + i.id;
      if (!meta || perkMap[id]) return;
      var p = { id: id, kind: 'intro', name: i.name, price: meta.price, icon: meta.icon || '\u2728', blurb: i.pitch || '' };
      PERKS.push(p); perkMap[id] = p;
    });
  }
  (function(){
    var R = typeof globalThis !== 'undefined' ? globalThis : this;
    if (typeof module === 'object' && module.exports && typeof require === 'function'){ try { adopt(require('./content-pack.js')); } catch (e) {} }
    else if (R.SquarelessContent) adopt(R.SquarelessContent);
    else (R.SquarelessContentHooks = R.SquarelessContentHooks || []).push(adopt);
  })();
  var introId = function(perkId){ return perkMap[perkId] && perkMap[perkId].kind === 'intro' ? perkId.slice(6) : ''; };
  // old perk ids from before avatars: the parody costumes became skins, and Board Buddy is free for everyone now
  var LEGACY = { 'costume-magnum': 'skin-magnum', 'costume-checkcaru': 'skin-checkcaru', 'costume-danny': 'skin-danny' };
  return { PERKS: PERKS, perkMap: perkMap, introId: introId, LEGACY: LEGACY, adopt: adopt };
});
