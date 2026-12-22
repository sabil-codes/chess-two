// site/bosses.js: the weekly bosses. Every week one of them takes on the whole site (server/boss.js, site/boss.html).
// All of them are made up for this game: no real people, no characters from anywhere else.
// Shared by the server and the pages. UMD: window.SquarelessBosses / module.exports.
//
// A boss differs from the ordinary computer player in two ways only: its starting position and which of the computer's
// existing levels plays it. The rules are the official ones, and you always have the normal army as White.
//   mode      'turns' or 'realtime'
//   phases    three, worst first: the boss changes its line-up when a third and two thirds of its health are gone.
//             {name, note, level, army}: army is the boss's side as 'type x y' in board squares (Black, at the top)
//   look      its 3D fighter: a body, a colour for its clothes and the head from site/boss3d.js
//   board     the board theme (site/boards.js) it leaves behind when the site beats it
//   voice     how the browser's own voice reads its lines (site/voices.js)
//   lines     what it says; test/boss.test.js checks them. arrive has one line per phase; beaten and escaped are for the
//             whole site; honest is the answer to "are you a bot?" and always says it is the computer
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.SquarelessBosses = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  // a row of the same piece: row('p', 1.5, [0.5, 1.5])
  function row(type, y, xs){ return xs.map(function(x){ return type + ' ' + x + ' ' + y; }); }
  var ALL = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5];
  function army(){ return Array.prototype.concat.apply([], arguments); }

  var BOSSES = [
    { id: 'thicket', name: 'Granny Thicket', title: 'Head Gardener of Nowhere', mode: 'turns', color: '#83bd62', board: 'hedge',
      blurb: 'A hedge that was clipped into somebody’s grandmother and took the job seriously. She grows pawns, two rows deep, and she has opinions about your lawn.',
      look: { body: 'f', tier: 1, dye: '#6f9a58' }, voice: { langs: ['en-GB', 'en'], pitch: .8, rate: .86 },
      lines: {
        arrive: ['Wipe your feet. Then we can talk about what you have done to this lawn.', 'You have knocked my corners off. I shall simply grow new ones.', 'I am down to the twigs, dear, and twigs are pointy.'],
        opening: ['Mind the seedlings.', 'Sit up straight. Now, launch something.'],
        capture: ['Weeds go on the heap.', 'Snip.', 'That one was overgrown.'],
        hurt: ['That was a prize-winner!', 'You will replant that.'],
        queen_loss: ['My best rose! You little greenfly.'],
        multi_capture: ['Two at once? Were you raised in a car park?'],
        chat: ['Less talking, more weeding.', 'Speak up, I have ivy in my ears.'],
        win: ['There. Much tidier.', 'Go home and water something.'],
        lose: ['Hmph. A decent bit of pruning.', 'You cut like a professional.'],
        beaten: 'All of you, over one old hedge. Take the garden, then. Water it on Tuesdays.',
        escaped: 'Off home, are you? I will still be here. I am planted.',
        honest: ['I am the computer, dear, dressed as a hedge.'] },
      phases: [
        { name: 'The Overgrowth', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 1.5 0.5', 'n 6.5 0.5', 'b 2.5 0.5', 'b 5.5 0.5'], row('p', 1.5, ALL), row('p', 2.5, [0.5, 1.5, 2.5, 5.5, 6.5, 7.5])) },
        { name: 'Pruned', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 1.5 0.5', 'n 6.5 0.5', 'b 2.5 0.5'], row('p', 1.5, ALL), row('p', 2.5, [0.5, 1.5, 6.5, 7.5])) },
        { name: 'Down to the Roots', level: 'normal', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 1.5 0.5', 'n 6.5 0.5'], row('p', 1.5, ALL), row('p', 2.5, [2.5, 5.5])) } ] },
    { id: 'gatehouse', name: 'Old Portcullis', title: 'Closed Since the Year Dot', mode: 'turns', color: '#c7ccd6', board: 'drawbridge',
      blurb: 'A castle gate that stayed shut for so long it grew a face. Its rooks are already on open ground, and it has not let anybody through yet.',
      look: { body: 'm', tier: 1, dye: '#9aa0ab' }, voice: { langs: ['en-GB', 'en'], pitch: .55, rate: .8 },
      lines: {
        arrive: ['Closed. Come back never.', 'One hinge is loose. That proves nothing.', 'Fine. It is ajar. That is not the same as open.'],
        opening: ['State your business. Then leave.', 'Nobody gets in on my shift.'],
        capture: ['Denied entry.', 'Not on the list.', 'Clang.'],
        hurt: ['That was load-bearing!', 'Mind the masonry.'],
        queen_loss: ['She had the only key!'],
        multi_capture: ['One at a time! There is a queue!'],
        chat: ['Visiting hours are over.', 'Talk to the moat.'],
        win: ['Still shut.', 'Turn around. Mind the drawbridge.'],
        lose: ['You may pass. This once.', 'I was going to open anyway.'],
        beaten: 'Open. After all this time. It is rather nice out there, actually.',
        escaped: 'Still shut. Best week of my career.',
        honest: ['I am the computer, running a gate.'] },
      phases: [
        { name: 'Gate Shut', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'r 0.5 0.5', 'r 1.5 0.5', 'r 6.5 0.5', 'r 7.5 0.5', 'b 2.5 0.5', 'n 5.5 0.5'], row('p', 1.5, [1.5, 2.5, 3.5, 4.5, 5.5, 6.5])) },
        { name: 'Hinges Loose', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'r 0.5 0.5', 'r 1.5 0.5', 'r 7.5 0.5', 'b 2.5 0.5'], row('p', 1.5, [1.5, 2.5, 3.5, 4.5, 5.5, 6.5])) },
        { name: 'Off the Chain', level: 'normal', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'r 0.5 0.5', 'r 7.5 0.5', 'b 2.5 0.5'], row('p', 1.5, [1.5, 2.5, 3.5, 4.5, 5.5, 6.5])) } ] },
    { id: 'carousel', name: 'Merrigold', title: 'The Horse Who Got Off', mode: 'turns', color: '#ffc14d', board: 'fairground',
      blurb: 'She went round in circles for ninety summers, then jumped the rail. She brought every other horse with her, and knights fly over whatever you put in the way.',
      look: { body: 'nb', tier: 1, dye: '#f2b45c' }, voice: { langs: ['en-US', 'en'], pitch: 1.25, rate: 1.1 },
      lines: {
        arrive: ['Straight lines! You have no idea how good straight lines are!', 'So I lost the pole. I never liked the pole.', 'I am dizzy, I am chipped, and I am not going back on the ride.'],
        opening: ['Hold on tight!', 'No refunds once we start moving!'],
        capture: ['Hup!', 'Right over the top!', 'Did you see that jump?'],
        hurt: ['Watch the paintwork!', 'That was hand carved!'],
        queen_loss: ['She had the best seat on the ride!'],
        multi_capture: ['Whoa! Whoa! Both of them?'],
        chat: ['Cannot talk, galloping!', 'Is that organ music, or is it just me?'],
        win: ['Another lap? I could go all day!', 'You must be this tall to beat me.'],
        lose: ['Oh, that was a good ride.', 'Again! Again!'],
        beaten: 'You caught me! All of you! Fine, everybody gets a turn on the fairground.',
        escaped: 'Seven days and nobody caught me! Off I go!',
        honest: ['I am the computer. The horse part is paint.'] },
      phases: [
        { name: 'Full Gallop', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 0.5 0.5', 'n 1.5 0.5', 'n 2.5 0.5', 'n 5.5 0.5', 'n 6.5 0.5', 'n 7.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Broken Pole', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 1.5 0.5', 'n 2.5 0.5', 'n 5.5 0.5', 'n 6.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Last Ride', level: 'normal', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'n 1.5 0.5', 'n 2.5 0.5', 'n 6.5 0.5'], row('p', 1.5, ALL)) } ] },
    { id: 'rosewing', name: 'Lady Leadlight', title: 'Moth of the West Window', mode: 'turns', color: '#8fb8ff', board: 'window',
      blurb: 'A moth who slept so long in a church window that the glass took. Her bishops come in every colour and they see all the way across the board.',
      look: { body: 'f', tier: 1, dye: '#7f9ae6' }, voice: { langs: ['en-IE', 'en-GB', 'en'], pitch: 1.1, rate: .84 },
      lines: {
        arrive: ['Stand in the light, please. I like to see who I am about to defeat.', 'A crack. It lets in a different sort of light.', 'Careful. I am mostly edges now.'],
        opening: ['Slowly. Beautifully. Diagonally.', 'Do not touch the glass.'],
        capture: ['Shhh.', 'You were standing in my light.', 'Corner to corner.'],
        hurt: ['That pane was older than your town.', 'Oh. That one was the blue.'],
        queen_loss: ['The rose window! Do you know what that costs?'],
        multi_capture: ['Two panes. One stone. How rude.'],
        chat: ['Whisper, please. It echoes.', 'I only came for the lamp.'],
        win: ['The light goes on without you.', 'Come back at sunset. I am better at sunset.'],
        lose: ['You have let the weather in.', 'A clean break. I admire that.'],
        beaten: 'So many of you, and all so bright. I should have known a moth would lose to that.',
        escaped: 'The candles are out. Good night, everyone.',
        honest: ['I am the computer, behind coloured glass.'] },
      phases: [
        { name: 'All the Colours', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'b 0.5 0.5', 'b 1.5 0.5', 'b 2.5 0.5', 'b 5.5 0.5', 'b 6.5 0.5', 'b 7.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'First Crack', level: 'hard', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'b 1.5 0.5', 'b 2.5 0.5', 'b 5.5 0.5', 'b 6.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Shards', level: 'normal', army: army(['k 4.5 0.5', 'q 3.5 0.5', 'b 1.5 0.5', 'b 2.5 0.5', 'b 5.5 0.5'], row('p', 1.5, ALL)) } ] },
    { id: 'encore', name: 'Madame Encore', title: 'Two Queens, One Stage', mode: 'turns', color: '#ff8fa0', board: 'velvet',
      blurb: 'A theatre curtain with two masks and only one opinion, which is that she should get another bow. Expect a queen from the left and another from the right.',
      look: { body: 'f', tier: 1, dye: '#c4475c' }, voice: { langs: ['en-GB', 'en'], pitch: 1.2, rate: .92 },
      lines: {
        arrive: ['Take your seats. The part of the loser will be played by you.', 'The tragic one is sulking. I shall do both voices.', 'This is my final performance. The first of several.'],
        opening: ['Lights! Me! Action!', 'Silence your phones and your bishops.'],
        capture: ['Exit, stage left.', 'And the crowd goes quiet.', 'You were only an understudy.'],
        hurt: ['Who let the critics in?', 'That was a speaking part!'],
        queen_loss: ['One of me is down! The other is furious!'],
        multi_capture: ['Two exits in one scene? Who wrote this?'],
        chat: ['No talking in the stalls.', 'Autographs afterwards.'],
        win: ['Encore? Oh, if you insist.', 'Flowers go to the left mask.'],
        lose: ['A standing defeat. Bravo.', 'I shall be writing about this.'],
        beaten: 'A full house, and every one of you against me. What an audience! Curtain.',
        escaped: 'Seven nights, sold out, undefeated. Thank you, thank you.',
        honest: ['I am the computer. The drama is real.'] },
      phases: [
        { name: 'Curtain Up', level: 'hard', army: army(['k 4.5 0.5', 'q 2.5 0.5', 'q 6.5 0.5', 'n 1.5 0.5', 'b 3.5 0.5', 'b 5.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Second Act', level: 'hard', army: army(['k 4.5 0.5', 'q 2.5 0.5', 'q 6.5 0.5', 'n 1.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Final Bow', level: 'normal', army: army(['k 4.5 0.5', 'q 2.5 0.5', 'q 6.5 0.5'], row('p', 1.5, [0.5, 2.5, 3.5, 4.5, 5.5, 7.5])) } ] },
    { id: 'ding', name: 'Dame Ding', title: 'Everybody Is Late', mode: 'realtime', color: '#ff9a86', board: 'kitchen',
      blurb: 'A wind-up kitchen timer with a hen on top. She does not wait for turns, so this one is played in real time, both sides at once, until something goes ding.',
      look: { body: 'f', tier: 1, dye: '#e07a66' }, voice: { langs: ['en-US', 'en'], pitch: 1.4, rate: 1.25 },
      lines: {
        arrive: ['You are late. Never mind how I know. Tick tick tick.', 'I have lost a few minutes. You will give them back.', 'Nearly zero. Everything is best when it is nearly zero.'],
        opening: ['Tick tick tick! Go!', 'I started before you sat down!'],
        capture: ['Done!', 'Out of the oven!', 'Overcooked.'],
        hurt: ['Who touched my dial?', 'I was still using that!'],
        queen_loss: ['She had four minutes left!'],
        multi_capture: ['Two at once! The soup! The soup!'],
        chat: ['No time!', 'Type faster!'],
        win: ['Ding! You are done.', 'Next!'],
        lose: ['Oh. Is that the time?', 'Ding. That was me.'],
        beaten: 'Ding ding ding! Time is up, and it was mine. The kitchen is yours. Do not burn it.',
        escaped: 'Seven days exactly. Told you I was accurate.',
        honest: ['I am the computer. The hen is for show.'] },
      phases: [
        { name: 'Wound Tight', level: 'hard', army: army(['r 0.5 0.5', 'n 1.5 0.5', 'b 2.5 0.5', 'q 3.5 0.5', 'k 4.5 0.5', 'b 5.5 0.5', 'n 6.5 0.5', 'r 7.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Ticking Down', level: 'normal', army: army(['r 0.5 0.5', 'n 1.5 0.5', 'b 2.5 0.5', 'q 3.5 0.5', 'k 4.5 0.5', 'n 6.5 0.5', 'r 7.5 0.5'], row('p', 1.5, ALL)) },
        { name: 'Almost Zero', level: 'normal', army: army(['r 0.5 0.5', 'n 1.5 0.5', 'q 3.5 0.5', 'k 4.5 0.5', 'n 6.5 0.5'], row('p', 1.5, ALL)) } ] }
  ];
  var map = {}; BOSSES.forEach(function(b){ map[b.id] = b; });

  // Puts a boss's line-up on a fresh game: White as always, the boss's pieces instead of Black's. Kings and rooks of the
  // boss count as moved (it never castles); a pawn past its own row has used its long first push.
  function place(g, boss, phase){
    g.setup();
    var white = g.pieces.filter(function(p){ return p.side === 'w'; });
    g.pieces.length = 0;
    boss.phases[phase].army.forEach(function(s){
      var a = s.split(' '); g.add(a[0], 'b', +a[1], +a[2]);
      g.pieces[g.pieces.length - 1].moved = a[0] === 'k' || a[0] === 'r' || (a[0] === 'p' && Math.abs(+a[2] - 1.5) > .01);
    });
    white.forEach(function(p){ g.pieces.push(p); });
  }
  // one of its lines for a moment; n picks the same one every time
  function line(id, moment, n){ var b = map[id], a = b && b.lines[moment]; return !a ? '' : typeof a === 'string' ? a : a[(n === undefined ? Math.floor(Math.random() * a.length) : n) % a.length]; }
  return { BOSSES: BOSSES, map: map, place: place, line: line };
});
