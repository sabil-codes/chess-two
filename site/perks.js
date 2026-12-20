// site/perks.js: perks sold in the Shop for Coins (piece kits are in kits.js). Shared by the server and the pages.
// UMD: window.ChessTwoPerks in a browser, module.exports in Node.
//   kind 'buddy'    Board Buddy: your own character beside the board in every game, with four emotes
//   kind 'emotes'   an emote pack (needs Board Buddy to use)
//   kind 'intro'    a game-start animation that ends on your own board; equip one at a time
//   kind 'costume'  a parody character your Board Buddy can dress as, with its catchphrase emote
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoPerks = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var PERKS = [
    { id: 'buddy', kind: 'buddy', name: 'Board Buddy', price: 400, icon: '\u{1F9CD}',
      blurb: 'Make your own character in the Character creator. It stands beside your board in every game, and both players see it. Comes with Wave, Good game, Hmm and Cheer.' },
    { id: 'emotes-hype', kind: 'emotes', name: 'Hype Emotes', price: 250, icon: '\u{1F57A}', needs: 'buddy',
      blurb: 'Dance, Flex, Clap and Your move. For when the knight fork lands.' },
    { id: 'emotes-salty', kind: 'emotes', name: 'Salty Emotes', price: 250, icon: '\u{1F926}', needs: 'buddy',
      blurb: 'Facepalm, Shrug, Stomp and Nervous. For everything else.' },
    { id: 'intro-curtain', kind: 'intro', name: 'Grand Curtain', price: 300, icon: '\u{1F3AD}',
      blurb: 'Velvet curtains part, a spotlight sweeps the stage, and your pieces take a bow on your board.' },
    { id: 'intro-meteor', kind: 'intro', name: 'Meteor Drop', price: 350, icon: '\u2604\uFE0F',
      blurb: 'Your pieces streak down from the sky and slam onto your board in a ring of sparks.' },
    { id: 'intro-portal', kind: 'intro', name: 'Summoning Portal', price: 350, icon: '\u{1F300}',
      blurb: 'A portal opens in the middle of the board and your pieces spiral out to their spots.' },
    { id: 'intro-stampede', kind: 'intro', name: 'Dino Stampede', price: 450, icon: '\u{1F996}',
      blurb: 'A herd of dinosaurs thunders across the board, and your pieces are left standing in the dust.' },
    { id: 'intro-fireworks', kind: 'intro', name: 'Fireworks Finale', price: 350, icon: '\u{1F386}',
      blurb: 'Rockets launch from the edges and burst into rings of gold, teal and pink sparks, revealing your pieces beneath each explosion.' },
    { id: 'costume-magnum', kind: 'costume', name: 'Magnum Carlton', price: 600, icon: '\u{1FA73}', costume: 'magnum', parody: true, needs: 'buddy',
      blurb: 'Shorts are his right. Suspicious of every good move you make. Parody character.' },
    { id: 'costume-checkcaru', kind: 'costume', name: 'Checkcaru Nikimura', price: 600, icon: '\u{1F3A7}', costume: 'checkcaru', parody: true, needs: 'buddy',
      blurb: 'It is a real rivalry, and he is better in bullet. Parody character.' },
    { id: 'costume-danny', kind: 'costume', name: 'Danny Hammer', price: 600, icon: '\u{1F3A9}', costume: 'danny', parody: true, needs: 'buddy',
      blurb: 'Fake mustache, real ambition: he wants to buy the website. Parody character.' }
  ];
  var perkMap = {};
  PERKS.forEach(function(p){ perkMap[p.id] = p; });
  var introId = function(perkId){ return perkMap[perkId] && perkMap[perkId].kind === 'intro' ? perkId.slice(6) : ''; };
  return { PERKS: PERKS, perkMap: perkMap, introId: introId };
});
