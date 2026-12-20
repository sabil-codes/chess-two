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
        'Before we start: show me both of your hands.', 'Shorts first, chess second. No excuses for losing.',
        'Your moves are good. Are you playing with an engine? I am asking as a precaution.'],
      capture: ['Thank you. I will be taking that.', 'Obvious. Even in shorts.', 'Down goes another piece. How embarrassing for you.',
        'I take with my left hand and my shorts still look great.', 'Another piece vanishes. Your setup is getting thinner.'],
      captured: ['Hmm. That move was a little too good.', 'Interesting. Very interesting. Where did you learn that?',
        'Are you getting help right now? I am just asking.', 'Did you call a grandmaster between moves? Don\'t answer.',
        'My shorts are intact but my pride is wounded. Suspiciously wounded.'],
      check: ['Check. My knees are free and so is my king.', 'Check. Nothing suspicious about my moves.',
        'Check. Can you feel the shorts of justice pressing down on your king?', 'Check. Your king is trapped. Like a fish in shorts.',
        'Check. Every safe square feels wrong. Are you getting signals?'],
      win: ['Good game. The shorts stay undefeated.', 'As expected. I will be wearing shorts to the ceremony.',
        'Victory for the shorts. Your game was... acceptable.', 'I told you. Shorts and skill. A dangerous combination.',
        'Shorts won. Your tactics were impressive, which is making me suspicious.'],
      lose: ['I am not saying you cheated. I am just looking at you.', 'I would like to see your other tab.',
        'That is fine. You can keep this win. I know what you are doing.', 'Nice trick. Not cheating. Not yet.',
        'You played like someone with an engine behind you. A friendly one?'],
      idle: ['Comfort is a strategy.', 'I am watching your eyes. They moved.',
        'Why do you keep looking away from the board? Something to hide?', 'Keyboard shortcuts on this one? Or just good?',
        'Do you have a grandmaster looking over your shoulder?', 'Let me see your browser history real quick.',
        'Is there a chess engine in that other room? Asking for the record.', 'You paused right before that move. What were you doing?'],
      catchphrase: ['It is my RIGHT to wear shorts.', 'Suspicious. Extremely suspicious.', 'Hands where I can see them.',
        'Are you sure you are playing alone in this room?', 'Those shorts are my tactical advantage. I can feel it.'],
    },
    checkcaru: {
      start: ['Chat, this is a real rivalry. Do not let anyone tell you different.', 'Number two? In bullet I am number one. Facts.',
        'Chat, this game is going to be legendary. Or I will cry about it.', 'A real rivalry does not need fancy openings. Just skill.',
        'Number two is a typo. Chat, we all know the truth.'],
      capture: ['Chat, did you see that? DID YOU SEE THAT?', 'Standing on business.',
        'Chat, clip that capture. That is chess for you.', 'I take with respect. Chat, are you respecting this?',
        'That piece was never safe. You should have seen it. Chat saw it.'],
      captured: ['Okay, okay. That is fine. That is totally fine.', 'Mouse slip. Chat, it was a mouse slip.',
        'Chat, we all lose sometimes. Right, chat?', 'Okay. Pieces leave and return. That is chess.',
        'Chat, that piece is gone. But my rating is still number one.'],
      check: ['Check! Clip that, chat.', 'Check. This is why I am better in bullet.',
        'Check. This is what bullet greatness looks like.', 'Check. Chat, send the highlight reel to the opponent.',
        'Check. Feel the bullet energy, opponent. Chat is feeling it too.'],
      win: ['Rivalry won. Write it down, chat.', 'Better in bullet, better in this. Standing on business.',
        'Chat, the rivalry is mine tonight.', 'Victory. The bullet king claims another throne.',
        'Another rivalry win. Chat is carrying my legacy now.'],
      lose: ['That one does not count. It was not bullet.', 'We run it back. Real rivalry. Real rematch.',
        'Chat, we reset. The rivalry does not end here.', 'A setback. The bullet king does not quit. We bounce back.',
        'Chat, this does not define us. Bullet does. Always bullet.'],
      idle: ['Chat, someone is saying I am number two again.', 'Faster. Play faster. This is what bullet is about.',
        'Chat, rate this board from one to ten.', 'You think I do not see that little move? Chat saw it first.',
        'Every position is bullet in my head. The rest is just lag.', 'Chat, tell them I did not blink.',
        'Chat, if I play this fast in bullet, this game ends now.'],
      catchphrase: ['It is a REAL rivalry!', 'Better in bullet. Standing on business.', 'Chat, are you seeing this?',
        'Rivalry. Not second place. Real rivalry. Chat knows.', 'Chat, they call me number two. The chat knows better.']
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
      start: ['Lovely board. How much do you want for it?', 'Quick question: who owns this website, and are they selling?',
        'Before we play: tell me the cost of this whole setup.', 'I am not here to play chess. I am here to acquire it.',
        'Tell me: is chess also available for bulk purchase?'],
      capture: ['Mine now. I will be buying the rest shortly.', 'Acquired.',
        'That piece just changed ownership. Welcome to my portfolio.', 'I take it. Because I will own it anyway soon.',
        'Another asset acquired. The empire grows.'],
      captured: ['Name your price for that piece back.', 'Every piece has a price. Even that one.',
        'Fine. You keep it. I have better pieces at home.', 'A small loss. Every investor takes losses.',
        'I will bill you for my emotional distress.'],
      check: ['Check. And also: will you sell me your king?', 'Check. My lawyers will contact your king.',
        'Check. Your king is under my control now. And I buy everything.', 'Check. I will accept payment in pieces.',
        'Check. Your king has excellent brand value. I want him.'],
      win: ['I win. I will now buy the trophy, the hall and the chess.', 'One more step toward owning all of chess.',
        'I win. Another acquisition for the monopoly.', 'Victory. Chess is looking more like mine every day.',
        'I win. Time to increase the toll on all chess games.'],
      lose: ['Fine. I will simply buy the rematch.', 'You won this one. I will buy the next one.',
        'This loss is deductible. I checked.', 'Fine. But I still own the board.',
        'You won. I will put it on my credit card and settle later.'],
      idle: ['This mustache is completely real. Do not touch it.', 'Imagine one chess. Owned by one guy. Me.',
        'The pawn belongs to me. The bishop too. Actually everything.', 'I already bought the domain. You just play on my site.',
        'This mustache is the real deal. Can I touch yours?'],
      catchphrase: ['How much for the WEBSITE?', 'Everything is for sale. Especially chess.', 'Monopoly is just chess with better margins.',
        'I want to buy everything. Starting with this game.', 'This mustache is real. I would not lie to you about that.']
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
