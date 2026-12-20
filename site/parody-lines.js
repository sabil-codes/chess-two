// site/parody-lines.js: what the parody characters say, by moment. Shared by the game page (the computer "Rivals"
// and the costumes' catchphrase emote) and the server (a costume's catchphrase in online games).
// UMD: window.ChessTwoParodyLines in a browser, module.exports in Node.
//
// Rules for every line (test/parody-lines.test.js checks them):
//   - comic parody of a public persona only: no real names, no claims of real crimes, cheating or private matters
//   - jokes about the character's own quirks; accusations are his paranoia about the opponent in this game, as a gag
//   - 90 characters at most, plain text, no links
//   - never claims to be a human being
// Moments: start, capture (he took a piece), captured (he lost one), check (he gives check), win, lose, idle, catchphrase.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoParodyLines = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  var LINES = {
    magnum: {
      start: ['Yes, these are shorts. It is my right to wear them.', 'Dress code? I am the dress code.',
        'Before we start: show me both of your hands.'],
      capture: ['Thank you. I will be taking that.', 'Obvious. Even in shorts.'],
      captured: ['Hmm. That move was a little too good.', 'Interesting. Very interesting. Where did you learn that?',
        'Are you getting help right now? I am just asking.'],
      check: ['Check. My knees are free and so is my king.', 'Check. Nothing suspicious about my moves.'],
      win: ['Good game. The shorts stay undefeated.', 'As expected. I will be wearing shorts to the ceremony.'],
      lose: ['I am not saying you cheated. I am just looking at you.', 'I would like to see your other tab.'],
      idle: ['Comfort is a strategy.', 'I am watching your eyes. They moved.'],
      catchphrase: ['It is my RIGHT to wear shorts.', 'Suspicious. Extremely suspicious.', 'Hands where I can see them.']
    },
    checkcaru: {
      start: ['Chat, this is a real rivalry. Do not let anyone tell you different.', 'Number two? In bullet I am number one. Facts.'],
      capture: ['Chat, did you see that? DID YOU SEE THAT?', 'Standing on business.'],
      captured: ['Okay, okay. That is fine. That is totally fine.', 'Mouse slip. Chat, it was a mouse slip.'],
      check: ['Check! Clip that, chat.', 'Check. This is why I am better in bullet.'],
      win: ['Rivalry won. Write it down, chat.', 'Better in bullet, better in this. Standing on business.'],
      lose: ['That one does not count. It was not bullet.', 'We run it back. Real rivalry. Real rematch.'],
      idle: ['Chat, someone is saying I am number two again.', 'Faster. Play faster. This is what bullet is about.'],
      catchphrase: ['It is a REAL rivalry!', 'Better in bullet. Standing on business.', 'Chat, are you seeing this?']
    },
    ray: {
      start: ['These glasses? Totally normal glasses. Next question.', 'Greatest player in the world, reporting for duty.'],
      capture: ['Saw that coming. With my eyes. My regular eyes.', 'The greatest in the world does that.'],
      captured: ['The blinking is a style choice.', 'Fine. Even the greatest drops a pawn.'],
      check: ['Check. The antenna had nothing to do with it.', 'Check. Greatest in the world, folks.'],
      win: ['Greatest in the world. I have said it before.', 'Good game. The glasses are just for the sun.'],
      lose: ['Rematch. The greatest always gets a rematch.', 'The lighting in here is bad for my glasses.'],
      idle: ['The antenna is decorative.', 'Beep? No. That was not a beep.'],
      catchphrase: ['These are NOT transmitting.', 'Greatest in the world. Write it down.', 'Totally normal glasses.']
    },
    danny: {
      start: ['Lovely board. How much do you want for it?', 'Quick question: who owns this website, and are they selling?'],
      capture: ['Mine now. I will be buying the rest shortly.', 'Acquired.'],
      captured: ['Name your price for that piece back.', 'Every piece has a price. Even that one.'],
      check: ['Check. And also: will you sell me your king?', 'Check. My lawyers will contact your king.'],
      win: ['I win. I will now buy the trophy, the hall and the chess.', 'One more step toward owning all of chess.'],
      lose: ['Fine. I will simply buy the rematch.', 'You won this one. I will buy the next one.'],
      idle: ['This mustache is completely real. Do not touch it.', 'Imagine one chess. Owned by one guy. Me.'],
      catchphrase: ['How much for the WEBSITE?', 'Everything is for sale. Especially chess.', 'Monopoly is just chess with better margins.']
    }
  };
  var MOMENTS = ['start', 'capture', 'captured', 'check', 'win', 'lose', 'idle', 'catchphrase'];
  // a line for the moment: deterministic when given a number, so tests and replays can pick the same one
  function line(id, moment, n){
    var c = LINES[id], a = c && c[moment];
    if (!a || !a.length) return '';
    var i = typeof n === 'number' ? Math.abs(Math.floor(n)) % a.length : Math.floor(Math.random() * a.length);
    return a[i];
  }
  return { LINES: LINES, MOMENTS: MOMENTS, line: line };
});
