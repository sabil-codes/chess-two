// What is heard in every scene, shot by shot: steps, doors, cards, weather, and now and then nothing at all. The films themselves (scenes.js, story-scenes.js,
// places-scenes.js, monkey-films.js) hold only the pictures and the words; this table is matched to them by a piece of what is said, so that a shot
// can move or be redrawn and keep its sounds. test/zoo-cues.test.js looks for shots without an entry, and for entries without a shot.
//   TABLE = { film: [[words that only this shot has, bed (beds.js; null: silence), odd (0 to 1, music.js; or one number for each line), ...cues], ...] }
//   a cue: [when, effect, loudness, {n, every, p, r, go}]   when: seconds into the shot, or 'L1' as line 1 begins, or 'L1+.4'
//     n, every: so many times (without n: as long as the shot or the line lasts), so many seconds apart; p: from -1, left, to 1, right, or [from, to];
//     r: slower than it was made (below 1); go: belongs to a movement, so it is left out with less movement
// scenes.js calls ZooCues.frame() for every picture and ZooCues.end() when a film is over. A shot with an entry doesn't play its own sfx.
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(root); else root.ZooCues = make(root); })(typeof self !== 'undefined' ? self : this, function (root){
  'use strict';
  const C = {}, go = true, L = -.45, Rt = .45; // left and right, no further than a picture is wide
  const TABLE = C.TABLE = {
    // ---------- how it began ----------
    opening: [
      ['coldest, wettest night', 'rain', 0, [.3, 'grass', .7, { every: .5, n: 16, p: [-.7, .1], go }], [1.6, 'gust', .7, { p: [.6, -.4] }], ['L1+.6', 'gust', .5]],
      ['from under the old bridge', 'rain', 0, [.4, 'drip', .8, { every: .85, p: .5 }], ['L0+1.4', 'squeak', .35], ['L1', 'shiver', .7, { every: 1.6 }], ['L1+.7', 'squeak', .5, { p: .3 }]],
      ['Oh no no no.', 'rain', 0, [.1, 'gasp', .9, { p: L }], ['L1+.5', 'shiver', .6, { p: Rt, every: 2.2 }]],
      ['eaten in days', 'rain', 0, [.5, 'gulp', .6], [1.5, 'sigh', .6]],
      ['tried to eat the box', 'rain', 0, [.4, 'munch', .8], [1.7, 'paper', .5]],
      ['little cough', 'rain', 0, [.6, 'sneeze', .6], [2.1, 'shiver', .6]],
      ['feet in mud', 'rain', 0, [.3, 'splat', .6], [1.4, 'drip', .8, { every: .7, n: 3 }]],
      ['loneliest of all', 'rain', 0, [.7, 'sigh', .8], [2.4, 'heart', .5]],
      ['Don\u2019t worry, little ones', 'rain', 0, [.2, 'sit', .7], ['L1+.4', 'coo', .6], ['L2', 'gust', .4], ['L3+.3', 'heart', .7], ['L3+1.4', 'better', .6]],
      ['that is how it began', 'day', 0, [.5, 'hop', .7, { every: 1.047, n: 8, go }], [.9, 'sparkle', .8], [2, 'bird', .8, { p: L }], [2.6, 'cheer', .5]],
    ],
    grow: [['Huh? ', 'dark', 0, [.8, 'heart', .6, { every: .7, n: 4 }], [1.1, 'grow', .8], [3.6, 'starup', 1], [3.7, 'cheer', .8], [4.6, 'sparkle', .5]]],
    hatch: [['egg in the nest', 'crib', 0, [.3, 'wobble', .8, { every: .75, n: 2 }], [1.6, 'crackegg', .8], [1.95, 'wobble', 1], [2.5, 'wobble', 1], [3, 'crackegg', 1], [3.2, 'peep', .9], [3.8, 'sparkle', .7]]],
    arc: [['~arc', 'fair', 0, [.3, 'cheer', .9], [.9, 'sparkle', .8], [1.7, 'clap', .8, { every: .5, n: 3 }]]],
    farewell: [['Rainbow Meadow', 'dusk', 0, [.6, 'goodbye', .8], [2.6, 'gust', .5], ['L1+.5', 'shine', .8], ['L2+.4', 'hush', .8]]],

    // ---------- the monkey's story ----------
    // ---- the monkey's story ----
    // What holds it together is two taps of a finger (taptap and its sisters): it is never explained by the sound, only always the same. Where there is nothing under
    // somebody, the place and the music go away. f: how far off; '*music' and '*place': quiet on purpose
    'monk-grown': [
      ['must have happened in the night', 'home', 0, [.3, 'farbirds', .7, { p: Rt, f: .5 }], [1.1, 'board', .7, { p: L }], [.6, 'asleep', .6], [1.7, 'cloth', .7]],
      ['only got longer', 'home', 0, [.2, 'sit', .6, { p: Rt }], ['L1+.2', 'cloth', .7], ['L1+1', 'board', .6]],
      ['where you kept the biscuits', 'home', 0, [.3, 'cloth', .5], [.9, 'clink', .9, { p: .3 }], [1.41, 'crackegg', .9, { p: .3 }], [3, 'munch', .7, { p: .2 }]],
    ],
    'monk-arrives': [
      ['at the gate in the morning', 'nest', 0, [.3, 'bare', .9, { every: .45, n: 7, p: [.8, .15], go }], [3.5, 'board', .7, { p: .2 }], [1.2, 'farbirds', .6, { p: L, f: .6 }]],
      ['You said that I could wait at yours', 'day', 0, [.2, 'latch', .7, { p: L }], ['L1+.3', 'leaves', .4, { f: .4 }]],
      ['It would like a room with a door', 'day', 0, [.3, 'thud', .5, { p: .2 }], [.45, 'lock', .4, { p: .2 }], [1.5, 'creak', .5, { p: Rt }], [2.6, 'exhale', .5, { p: .1 }]],
    ],
    'monk-confess': [
      ['you will want to sit further away', 'kitchenrain', 0, [.2, '*music', .5], [.4, 'chair', .6, { p: L }], [1.4, 'inhale', .6, { p: L }], ['L1+.2', 'cupdown', .7, { p: Rt }], ['L2', 'exhale', .7, { p: L }]],
      ['because it was raining', 'alleyrain', 0, [.2, 'puddles', .9, { every: 2.1, n: 2, p: [.7, .1] }], [2.5, 'neon', .6, { p: Rt }], ['L1+.3', 'washer', .4, { p: Rt, f: .5 }], ['L1+1.5', 'crowd', .35, { p: Rt, f: .8 }]],
      ['Password?', 'alleyrain', 0, [1.4, 'neon', .3], [.12, 'drawer', 1], ['L1+.4', 'gulp', .5], ['L2+.5', 'latch', 1], ['L2+1.1', 'slowdoor', .8]],
      ['they had brought guns', 'table', 0, [.1, 'slowdoor', .5, { f: .3 }], [.9, 'chair', .7, { p: L }], [1.5, 'chiprun', .6, { p: -.2 }], [2, 'cock', .7, { p: -.6 }], [2.35, 'cock', .7, { p: .6 }], [2.7, 'putdown', .6]],
      ['The Duchess has never once', 'table', 0, [.2, 'puff', .7], [1.2, '*place', .3, { s: 1.5 }], [2.6, 'exhale', .6, { p: L }], [3.6, 'heart', .5, { every: 1.1, n: 2 }]],
      ['He came back as staff', 'table', 0, [.1, 'riffle', .8], [1.8, 'deal', .9, { p: [L, Rt] }], [2.7, 'slidecard', .8, { p: .3 }]],
      ['She is very patient. She has wool', 'table', 0, [.3, 'knit', .9, { every: .7, n: 7 }], [2.9, 'page', .5, { p: .3 }]],
      ['He asks after your family first', 'table', 0, [.2, 'stomp', .5, { p: L }], [1, 'coatoff', .8], ['L1+.3', 'chair', .5], ['L2', '*music', .05, { s: .6 }], ['L2', '*place', .1, { s: .6 }], ['L2+.9', 'exhale', .7, { p: L }]],
      ['What is Ethereum', 'dark', 0, [.2, 'mint', .7], ['L1', 'coin', .4, { f: .5 }], ['L2+.3', 'cloth', .6], ['L3+.4', 'pending', .6]],
      ['Where you sleep, dear', 'room', 0, [.1, 'page', .9], [.9, 'penclick', .9, { p: .2 }], [1.4, 'pen', .7, { p: .2 }], ['L1+.7', 'stamp', .7]],
      ['By ten I had given most of it back', 'table', 0, [.1, 'slidecard', .9], [.4, 'card', .9], [.7, 'smallwin', .8], [1.4, 'cheer', .4, { f: .4 }], [2, 'bet', .7], ['L1+.2', 'chip', .8, { every: .5, n: 4, r: .84 }], ['L1+2', 'exhale', .5]],
      // the second before: everything goes, and there is a card, two taps, and then not even that
      ['There is a second, before the card turns over', 'dark', 0, [.1, '*music', .06, { s: 2 }], [.2, '*place', .1, { s: 2 }], [.9, 'slidecard', .6], [2, 'inhale', .8], ['L1+.6', 'tapcard', 1.1], ['L2', '*music', .001, { s: .3 }], ['L2+.1', 'under', 1]],
      ['a coaster', 'table', 0, [.3, 'flip', 1], [.7, 'putdown', 1], [1.3, 'chair', .4, { p: Rt }], ['L1+.7', 'exhale', .6, { p: L }]],
      ['With the interest', 'room', 0, [.05, 'paper', .9], [.8, 'page', .7], [1.5, 'pen', .7, { every: 1.4, n: 2 }], ['L1+.5', 'gulp', .5], ['L2+.6', 'knit', .8, { every: .7, n: 3 }]],
      ['Friday.', 'room', 0, [.05, '*music', .3], [.1, 'chair', .8, { p: -.6 }], [.3, 'cock', .9, { every: .32, n: 4, p: [-.6, .6] }], ['L1+.9', 'heart', .6, { every: .95, n: 3 }], ['L2+.3', 'gulp', .6], ['L3+.8', 'putdown', .5, { p: Rt }]],
      ['I SWEAR TO GOD', 'room', 0, [0, 'stomp', 1, { p: L }], [.12, 'grab', 1, { p: .2 }], [.4, 'spill', .9, { every: 1.7, n: 2, p: .2 }], [.95, 'diceland', .8, { p: .3 }], [1.1, 'swing', .9, { every: 1.013, p: .2 }], [2.1, 'leaves', .25, { p: .2 }], ['L1+.3', 'sigh', .5, { p: L }]],
      ['Then Fingers sneezed', 'room', 0, [.1, '*music', .2], [.4, 'inhale', .7], [1, 'inhale', .8], [1.45, '*place', .05, { s: .2 }], [1.7, 'sneeze', 1]],
      ['BANG!', null, 0, [0, 'gunshot', .9], [.05, '*music', .001, { s: .15 }], [.5, 'ricochet', .25, { p: Rt }], [.7, 'crumbs', .9, { p: .2 }], [1.4, 'crumbs', .6, { p: .3 }], ['L1+.2', 'puff', .7], ['L1+1', 'crumbs', .3]],
      ['where I have been running to', 'moon', 0, [1, 'dig', .8], [2.2, 'dig', .6], [2.7, 'leaves', .5, { p: .5 }], [4.4, 'bare', .8], [3.4, 'dig', .5, { f: .3 }]],
      ['What else did you bet', 'kitchenrain', 0, [.2, 'chair', .6, { p: Rt }], ['L1+.3', 'cupdown', .6, { p: L }], ['L1+1.5', 'gulp', .4, { p: L }], ['L3+.8', 'coo', .4, { p: .7, f: .4 }]],
      ['ll pay it back', 'home', 0, [.2, '*music', .4], [.4, 'drip', .5, { every: 1.7, n: 3, f: .3 }], ['L1+.2', 'exhale', .4, { p: L }], ['L2+.1', 'cupdown', .7, { p: Rt }], ['L2+.9', 'home', .4]],
    ],
    'monk-paid': [
      ['knitted you something for the hospital', 'room', 0, [.66, 'thud', .8], [.72, 'coins', .8], [1.7, 'bite', 1, { every: .6, n: 2, p: -.3 }], [2.6, 'cloth', .7, { p: -.3 }]],
      ['Nobody moves till', 'room', 0, [.05, 'gunclick', .9], [.8, 'coin', .5, { every: .8 }], ['L1+.3', 'coins', .4], ['L1+1.4', 'chair', .5, { p: Rt }], ['L2+.3', 'sigh', .6, { p: Rt }], ['L2+1', 'holster', .7, { p: Rt }]],
      // the leaf
      ['This fell out of your pocket', 'room', 0, [.1, '*music', .25, { s: 2 }], [.2, 'stomp', .4, { p: L }], [1.1, 'leaves', .5], ['L1', '*place', .3], ['L1+.4', 'inhale', .6, { p: Rt }], ['L3+.1', 'leaves', .6, { p: .2 }], ['L3+.9', 'heart', .4]],
      ['Same time Tuesday', 'table', 0, [.1, 'coatoff', .7], [.9, 'riffle', .8, { p: .3 }]],
      ['One hand is barely a hand', 'dark', 0, [.1, '*music', .2, { s: 1.5 }], [.2, '*place', .4], [.6, 'murmur', .4, { f: .7 }], [2, 'slidecard', .6, { p: .1 }], [2.8, 'heart', .6, { every: 1.1, n: 3 }]],
      ['s paid.|I know.', 'alleyrain', 0, [.05, 'slowdoor', .6, { p: Rt }], [.8, 'umbrella', .8], ['L1+.2', 'exhale', .6, { p: L }]],
      ['~paid-home', 'alleyrain', 0, [.1, '*tune:her-alone', 1], [.2, 'umbrella', .8, { every: 2.5 }], [.4, 'puddles', .7, { every: 2.1, n: 3, p: [-.5, .3] }], [4, 'passing', .5, { p: [-.8, .8], f: .3 }]],
    ],
    'monk-lamp': [
      ['I do not talk about climbing up', 'street', 0, [.1, '*tune:her-far', 1], [.4, 'gust', .8], [1.6, 'creak', .3], ['L1+.4', 'passing', .5, { p: [-.8, .8], f: .6 }], ['L1+2.2', 'tremble', .5]],
      ['When they were all dark I tried the stars', 'street', 0, [1.1, 'lampoff', .9, { every: 1.1, n: 7, p: [.7, .1], f: .4 }], [2.6, 'slowdoor', .3, { p: .6, f: .8 }], ['L1+.6', 'shine', .5, { f: .4 }]],
      ['I thought: this one', 'street', 0, [.2, 'heel', 1, { every: .54, n: 8, p: [-.8, .5], f: .3 }], [1.9, 'heel', .8, { every: .6, n: 8, p: [.8, -.6], f: .4 }], ['L1+.2', 'heel', .8, { every: .5, n: 7, p: [-.3, .9], f: .35 }], ['L1+1.6', '*place', .3]],
      ['a quarter to four when you looked up', 'street', 0, [.1, 'heel', 1, { every: .5, n: 8, p: [.7, .1] }], [4, '*place', .15, { s: .8 }], [4, '*music', .3, { s: .8 }], [4.3, 'cloth', .5], [4.5, 'heart', .4]],
      ['The view is very good', 'street', 0, [.2, 'exhale', .6, { p: .1 }], ['L1+.2', 'tremble', .6, { f: .2 }], ['L3+.1', 'gulp', .4], ['L3+1', 'gust', .4], ['L4+.4', 'cloth', .6, { p: .1 }], ['L4+1.2', 'armful', .8]],
      ['You never asked me again who it was', 'dusk', 0, [.3, 'sit', .5, { p: Rt }], [1.4, 'cricket', .6], ['L1+.2', 'cupdown', .5, { p: Rt }], ['L2', '*music', .3], ['L2+.3', 'exhale', .6, { p: L }], ['L3+.3', 'board', .4]],
      ['There\u2019s a swing, behind the big tree', 'dusk', 0, [.3, 'grass', .7], [1.2, 'creak', .5, { every: 1.7, n: 2, p: .6, f: .6 }], [2.2, 'under', .4, { f: .3 }], ['L1+.3', 'farbirds', .6, { p: .6, f: .5 }]],
    ],
    'monk-slowe': [
      ['could be seen from the gate', 'day', 0, [.3, 'bell', .5, { p: Rt, f: .7 }], [1.6, 'slither', .5, { every: 2, n: 2, p: -.6, f: .5 }]],
      ['At twenty to ten', 'day', 0, [.2, 'slither', .9, { every: 2, n: 2, p: -.4, f: .2 }], [2, 'yawn', .6, { p: Rt }]],
      ['I do not need a therapist', 'day', 0, [.2, 'slither', .7, { p: -.2 }], ['L0+1.6', 'sit', .7, { p: L }], ['L2+.3', 'sit', .8, { p: L }], ['L2+1.4', 'grass', .5], ['L3+.1', 'pour', .9, { p: L }], ['L4+.4', 'hop', .5, { p: Rt }]],
      ['It climbs for about twenty minutes', 'dusk', 0, [.4, 'cricket', .6], ['L1+.5', 'taptap', .7, { p: Rt }], ['L2', 'wave', .7, { f: .3 }], ['L2+2.4', 'exhale', .7, { p: L }], ['L4+.4', 'cupdown', .8, { p: L }], ['L4+1.2', 'gulp', .5, { p: Rt }]],
      ['something stronger than tea', 'dusk', 0, [.6, 'creak', .8, { p: Rt }], [1.8, 'under', .4, { p: Rt, f: .6 }], ['L1+.4', 'sit', .6, { p: L }]],
    ],
    // where it comes from. Warm, open and never quite still at the top; tiles, one hum and a clock at the bottom
    'monk-origin': [
      ['You do that with your fingers', 'dusk', 0, [.1, '*music', .2, { s: .4 }], [.8, 'tapcup', 1.1, { p: .2 }], ['L1+.2', 'cricket', .5], ['L2+.3', 'cupdown', .5, { p: L }], ['L3', '*music', .001], ['L3', '*place', .3], ['L3+.5', 'exhale', .7, { p: Rt }]],
      ['the tops of the fig trees', 'nest', 0, [.05, '*tune:her-song', 1], [.4, 'leaves', .8], [1.6, 'farbirds', .8, { p: .5, f: .4 }], ['L1+.2', 'river', .4, { f: .6 }], ['L1+1.8', 'troop', .5, { p: -.6, f: .6 }]],
      ['She did not mention it', 'nest', 0, [.2, 'branch', .7, { every: 2.1, n: 3 }], [.3, 'bare', .9, { every: .77, n: 14, p: [-.4, .3], go }], [2.2, 'answer', .5, { f: .1 }], [3.6, 'groom', .4]],
      ['she would reach round and tap me twice', 'nest', 0, [.4, '*place', .35, { s: 1 }], [1.6, 'taptap', 1.2], [2.5, 'armful', .6], [3.3, 'twohearts', .7]],
      ['And then there was nothing under us', 'falling', 0, [.2, 'branch', .7], [.25, '*music', .12, { s: .5 }], [.35, 'under', 1.1, { every: 3.3, n: 2 }], [1.8, 'river', .35, { f: .7 }]],
      ['~origin-land', 'nest', 0, [.48, 'landing', 1.1], [1.1, 'leaves', 1, { every: 1.5, n: 2 }], [2.2, 'answer', .7], [3.4, 'calling', .5, { p: .2 }]],
      ['That morning she tapped twice', 'nestrain', 0, [.1, '*music', .35, { s: 2 }], [.7, 'farbirds', .4, { p: .6, f: .7 }], [1.2, 'taptap', 1.1]],
      ['~origin-net', 'falling', 0, [.2, 'branch', .7], [.25, '*music', .001, { s: .4 }], [.3, 'under', 1], [1.6, 'rope', 1, { every: .7, n: 2, p: [-.3, .3] }], [2.95, 'netfall', 1.1], [3.4, '*place', .001, { s: .25 }]],
      ['^I held on.', 'van', 0, [0, '*music', .001, { s: .2 }], [.3, 'vandoor', .7, { f: .3 }], [.9, 'engine', .9], [1.2, 'tremble', .8], [2.2, 'tires', .6]],
      // the lab: its people are people. Tired, tidy, not cruel
      ['Then change the form', 'bay', 0, [.1, '*tune:her-lab', 1], [.15, 'roofrain', .5, { p: Rt }], [.6, 'soles', .5, { p: L }], ['L1+.2', 'clipboard', .8, { p: L }], ['L2+.7', 'penclick', .7, { p: L }], ['L2+1.2', 'pen', .9, { p: L }]],
      ['a leaf come in with it', 'bay', 0, [.05, 'penclick', .6, { p: .2 }], [.3, 'pen', .7, { every: .85, n: 4, p: .1 }], [4.6, 'leaves', .7, { p: .2 }], ['L1+.4', 'clipboard', .5, { p: L }], ['L1+1.5', 'cloth', .8, { p: .3 }], ['L1+1.7', 'leaves', .4, { p: .3 }]],
      ['Her name was Ruth', 'corridor', 0, [.1, 'trolley', .5, { f: .6 }], [.3, 'soles', .5, { every: 2.6, n: 2, f: .4 }], [3, 'trolley', .9, { f: .2 }], ['L1', '*place', .5], ['L1+.8', 'tapsteel', 1.2], ['L1+2.2', 'exhale', .6, { p: -.5 }]],
      ['~origin-pipe', 'labnight', 0, [.1, '*music', .05], [.4, 'fridge', .8], [1.6, 'tremble', .7, { p: -.6 }], [2.5, 'tap2', .5, { p: -.6 }], [3.4, 'cloth', .6, { p: .2 }], [5.6, 'pen', .7, { p: .2 }]],
      ['Trial one.', 'lab', 0, [.1, 'striplight', .7], [1.2, 'lightswitch', 1, { p: L }], ['L1+2', 'press', 1, { p: -.3 }], ['L1+2.45', 'presspour', 1, { p: -.2 }], ['L1+3', 'cupdown', .9, { p: -.2 }], ['L2+.4', 'pen', .6, { p: .3 }], ['L3+.3', 'straw', .9, { p: L }], ['L3+1.6', 'leaves', .4, { f: .5 }]],
      ['Two hundred out of two hundred', 'lab', 0, [.1, 'counter', .8, { p: .3 }], ['L1+.3', 'coatoff', .6, { p: Rt }], ['L1+1.6', 'cupdown', .6, { p: Rt }], ['L2+.2', 'chair', .5, { p: L }], ['L3+.3', 'lightswitch', .6, { every: .5, n: 4, p: .2 }]],
      ['now it gets less', 'lab', 0, [.1, 'counter', .5, { every: 2.1, p: L }], [.02, 'press', 1, { every: .8, n: 8, p: L }], [.32, 'pressnothing', .9, { every: .8, n: 2, p: L }], [1.92, 'presspour', .9, { p: L }], [2.72, 'pressnothing', .9, { every: .8, n: 4, p: L }], [5.92, 'presspour', .9, { p: L }], ['L1+.02', 'press', .9, { every: .8, n: 8, p: L }], ['L1+.32', 'pressnothing', .8, { every: .8, n: 2, p: L }], ['L1+1.92', 'presspour', .8, { p: L }], ['L2+.02', 'press', .8, { every: .8, n: 5, p: L }], ['L2+.6', 'cupdown', .5, { p: Rt }], ['L2+2.72', 'pressnothing', .8, { every: .8, n: 2, p: L }]],
      ['I made it some lights', 'home', 0, [.05, '*tune:her-wheels', 1], [.1, '*music', .25], [.3, 'fridge', .4, { f: .4 }], [.6, 'solder', 1], [1.4, 'bulbs', .9], ['L1+.3', 'cupdown', .6, { p: L }], ['L1+1.2', 'solder', .7], ['L2', '*music', .001, { s: .3 }], ['L2+.2', 'almost', .9]],
      ['It taps it first. Twice', 'lab', 0, [0, '*music', .001, { s: .3 }], [0, '*place', .3], [.8, 'tapglass', 1.2], [1.8, 'press', 1], [2.1, 'pressnothing', .7], [4.8, 'tapglass', .9], [5.8, 'press', .8], ['L1+.3', 'page', .5, { p: Rt }], ['L3+.6', 'page', .8, { p: Rt }], ['L3+1.6', 'penclick', .8, { p: Rt }]],
      ['While it went round', 'labnight', 0, [.1, '*tune:her-wheels', 1], [.1, '*music', .55], [.2, 'spinning', .8, { every: 1.75, n: 4 }], [.6, 'under', .7], ['L1', '*music', .001, { s: .15 }], ['L1+.05', 'reelstop', 1, { every: .3, n: 3, p: [-.2, .2] }], ['L1+1.4', 'fridge', .7], ['L2', 'tick', .8, { every: 1, n: 2 }], ['L2+.5', 'rowoff', 1.1, { p: [.6, -.2] }]],
      // the glove
      ['One night Ruth took off her glove', 'labnight', 0, [.1, '*tune:her-alone', 1], [.1, '*music', .5], [.3, 'glove', .9, { p: Rt }], [1.4, 'cloth', .5, { p: [.6, .1] }], [2.6, 'bars', .35, { p: .2 }], [4, '*place', .2], [4.6, 'pawglass', .5], [4.9, 'heart', .5, { every: 1.1, n: 3 }], ['L1', '*music', .15], ['L1+2.2', 'passing', .7, { p: [.8, -.6], f: .5 }]],
      ['Good clean data', 'lab', 0, [.05, '*tune:her-lab', 1], [.1, 'counter', .7, { p: .2 }], [.5, 'tape', .7, { p: L }], [2.2, 'label', .7, { p: Rt }], ['L1+.4', 'exhale', .5, { p: L }], ['L1+1.4', '*place', .2, { s: .5 }], ['L2+1.1', 'keys', .9, { p: Rt }]],
      ['That night she checked it once', 'labnight', 0, [0, '*music', .001, { s: .5 }], [.2, 'soles', .5, { p: [.6, .1] }], [1.2, 'latch', 1], [1.9, 'latch', .9], ['L1+.15', 'keys', .6], ['L1+.6', 'latch', 1.1], ['L1+1.8', 'leaves', .7, { p: .4 }], ['L1+2.1', 'slowdoor', .7, { p: -.1 }], ['L1+3', '*place', .15, { s: 1 }]],
      ['~origin-away', 'labnight', 0, [0, '*music', .001, { s: .2 }], [.2, 'leaving', 1.1], [3.2, 'leaving', .7, { f: .4 }], [1.9, 'lampoff', 1, { every: 1.87, n: 3 }], [7.5, 'slowdoor', .7, { f: .5 }], [7.6, 'leafrain', .5, { f: .5 }]],
      ['I went out under the towels', 'alleyrain', 0, [.1, '*tune:her-far', 1], [.2, 'trolley', .8, { p: [L, Rt] }], [2.9, 'trolley', .8, { p: [0, .5] }], [1.6, 'cloth', .7], ['L1+.1', 'bare', .9, { every: .25, n: 6, p: .05 }], ['L1+1.6', 'gust', .7], ['L1+3', 'calling', .8, { f: .15 }]],
      // nobody answers; here neither
      ['she is not still in the air', 'dusk', 0, [.1, '*music', .001, { s: 1 }], [.3, 'leaves', .4], ['L0+1.4', 'exhale', .5, { p: Rt }], ['L1+.3', 'cricket', .5, { p: L }], ['L2+.7', 'tapcup', .9, { p: Rt }], ['L3+.4', 'exhale', .7, { p: L }]],
      ['You could put the kettle on', 'dusk', 0, [.1, '*tune:her-alone', 1], [.3, 'cloth', .5, { p: L }], [1.5, 'shine', .4, { f: .3 }], ['L1+.3', 'sit', .5, { p: L }], ['L1+1.2', 'grass', .5]],
    ],
    // behind the odd door. It comes on line by line: [how odd on line 0, on line 1, ...]
    'monk-trip': [
      ['We go in together, and we come back together', 'dusk', 0, [.5, 'creak', .9, { p: .3 }], [1.9, 'farthunder', .5, { f: .5 }], ['L1+.3', 'gulp', .5, { p: Rt }], ['L2+.3', 'hush', .6]],
      ['What if I say something stupid', 'dusk', 0, [.2, 'cloth', .6], [.9, 'heart', .5], ['L1+.1', 'cloth', .7], ['L1+.6', 'leafrain', .5]],
      ['For an hour it rained', 'nestrain', [.02, .06, .26], [.2, 'leafrain', .8], [2, 'umbrella', .4], ['L1+.4', 'exhale', .5], ['L2+.05', 'unwind', .8], ['L2+1.6', 'leafrain', .7, { r: .75 }]],
      ['There are people in it', 'odd', [.32, .38], [.2, 'settle', .8], [1, 'prism', .7], [1.8, 'heel', .5, { every: .5, n: 5, p: [-.8, .8], f: .6 }], ['L1+.2', 'heel', .5, { every: .56, n: 6, p: [.8, -.8], f: .7 }]],
      ['A lemon', 'machines', [.4, .45, .45], [0, 'lever', 1], [.3, 'spinning', .9, { every: 1.75, n: 3 }], ['L1', 'stopone', .9, { p: -.2 }], ['L1+.3', 'stoptwo', .9], ['L1+.9', 'reel', .7, { r: .8 }], ['L1+2.4', 'reelstop', .9, { p: .2 }], ['L2', 'almost', .9]],
      ['It bet nine o', 'clocks', [.45, .55, .5], [1.4, 'bet', .7, { every: .79, n: 7, p: [-.6, .6] }], [2.4, 'clockvoice', .5], ['L1+.3', 'cupdown', .7], ['L1+.7', 'chip', .5], ['L1+1.1', 'inhale', .5], ['L1+1.6', 'puff', .7], ['L1+1.7', '*music', .15, { s: 1 }], ['L2+.3', 'exhale', .6], ['L2+1.2', 'tick', .6, { every: 1, n: 2 }]],
      ['You have got very big', 'deep', [.5, .5, .5, .35, .35, .4, .45, .5], [.3, 'gulp', .9, { p: Rt, r: .7 }], [1.2, 'huge', .7, { p: .3 }], ['L1+.2', 'munch', .8, { every: .63, n: 3, p: Rt, r: .8 }], ['L3', '*music', .2], ['L3+.4', 'tiny', .7, { p: Rt }], ['L3+1.4', 'exhale', .6, { p: Rt }], ['L7+.5', 'board', .6, { f: .4 }], ['L7+1.3', 'board', .5, { f: .7 }]],
      ['The usual?', 'dark', [.4, .35, .35], [.2, 'riffle', .7, { r: .75 }], [1.2, 'deal', .5, { r: .8 }], ['L1+.3', 'heart', .6, { every: 1.3, n: 2 }], ['L2+.2', 'leafrain', .7]],
      ['Why do we do that', 'dark', [.3, .3, .2], [0, '*music', .1, { s: .4 }], [.8, 'tapcard', 1.1], ['L1+.3', 'chair', .3, { r: .8 }], ['L2', '*place', .1, { s: .3 }], ['L2+.9', 'tapwood', 1.1, { f: .3 }]],
      ['~trip-under', 'deep', .3, [.1, '*music', .001], [.3, 'stairdrawers', 1], [2.8, 'stairdrawers', .8, { r: .8 }], [2, 'under', .5], [5, 'striplight', .7], [5.2, 'soles', .5, { f: .6 }]],
      ['Trial forty-one thousand', 'lab', [.35, .3, .3], [.1, 'striplight', .9], [.8, 'pen', .7, { p: L, r: .75 }], [1.7, 'page', .7, { p: Rt, r: .75 }], ['L1+.3', 'heart', .6, { every: 1.1, n: 2 }], ['L2+.4', 'counter', .7, { r: .8 }]],
      ['How long have you been here', 'lab', [.22, .2, .2, .18], [.2, 'spinning', .4, { r: .75, p: .4 }], [.8, 'tapglass', 1.1], [1.8, 'press', 1], [2.1, 'pressnothing', .7], ['L1+.2', 'patter', .4], ['L2+.3', 'tick', .7], ['L3+.4', 'fridge', .6]],
      ['They said one in four', 'lab', [.18, .15, .05], [.1, '*music', .001], [.2, 'spinning', .35, { r: .7, p: .7, f: .4 }], [.9, 'press', .4, { p: .6, f: .4 }], ['L1+.3', 'exhale', .5], ['L2', '*place', .12, { s: .6 }]],
      ['~trip-sit', 'labnight', .05, [.1, 'bare', .7, { every: .4, n: 3, p: [-.4, -.1] }], [.3, 'spinning', .5, { r: .8, p: .4 }], [1.6, 'sit', .8], [2.6, 'reelstop', .9, { every: .7, n: 3, p: [.3, .6] }], [4.2, '*place', .1], [4.8, 'asleep', .5]],
      ['I have not let go', 'box', .05, [.2, 'tremble', .7, { p: .2 }], [.6, 'engine', .6, { f: .4 }], ['L1+.4', '*place', .1, { s: .6 }], ['L1+1.6', 'armful', 1], ['L1+2.5', 'exhale', .7], ['L1+3.2', 'gust', .5]],
      ['~trip-hand', 'nestrain', 0, [.1, '*tune:her-song', 1], [.2, '*music', .4], [.4, 'leaves', .6], [1, '*place', .3, { s: .6 }], [1.6, 'taptap', 1.2]],
      ['I remember this part', 'falling', .08, [0, 'branch', .6], [.1, '*music', .25, { s: .8 }], [.3, 'under', 1.1], [.9, 'coin', .6, { p: -.6, f: .3, r: .8 }], [1.5, 'slidecard', .8, { p: .5, f: .3 }], [2.1, 'clockvoice', .9, { p: .3, f: .3 }]],
      ['~trip-fall', 'falling', .04, [.1, '*tune:her-home', 1], [.2, 'under', .7, { every: 4 }], [1.6, 'twohearts', .5], [3, 'leaves', .7, { p: -.3 }], [4.8, 'leaves', .6, { p: .4 }], [6.6, 'leaves', .4], [8.2, 'landing', .8]],
      ['Were you holding my hand', 'nestrain', .02, [.2, 'leafrain', .7], ['L0+.4', 'inhale', .5], ['L1+.3', 'cloth', .5], ['L2+.3', 'grass', .5], ['L3+.2', 'exhale', .4, { p: Rt }], ['L4+.4', 'heart', .5, { every: 1.1, n: 2 }]],
    ],
    'monk-landed': [
      ['How\u2019s the ground', 'dusk', 0, [.3, 'drip', .7, { every: 1.3, n: 3, p: [-.6, .6] }], [1, 'farbirds', .6, { p: .6, f: .4 }], ['L1+.2', 'tapearth', .7]],
      ['Has it been here the whole time', 'nest', 0, [.5, 'taponce', .7], [.85, 'taponce', .6], [1.6, 'drip', .5, { p: .5 }], ['L1+.2', 'exhale', .6, { p: Rt }], ['L1+1.4', 'leaves', .5]],
      ['That flower is looking at me', 'day', .15, [.5, 'flowertalk', .8, { p: .5 }], ['L1+.4', 'sit', .5, { p: L }], ['L1+2', 'unwind', .4]],
    ],
    'monk-walk': [
      ['LOVE, GUS', 'home', 0, [.05, 'slidecard', 1, { p: [.8, .2] }], [.6, 'page', .6, { p: .3 }], [1.6, 'creak', .5, { every: .9, n: 3, p: L }], ['L1+.2', 'board', .8, { p: Rt }]],
      ['Sit down, kid', 'table', 0, [.2, 'chair', .8], [1.4, 'tapcard', 1.1], ['L1+.1', '*music', .15, { s: .6 }], ['L1+1.8', 'inhale', .7]],
      // twenty minutes. The room gets out of the way, and there is a clock
      ['I need twenty minutes', 'dark', 0, [0, '*music', .001, { s: 1.5 }], [.1, 'tick', .9, { every: 1 }], ['L1+.2', 'heart', .7, { every: .85, n: 5 }], ['L2+.2', 'chair', .4, { p: Rt }]],
      ['~walk-clock', 'dark', 0, [0, '*music', .001, { s: .3 }], [0, 'tick', .8, { every: .5, n: 15 }], [.3, 'heart', .8, { every: .72, n: 7 }], [1.2, 'wave', .5], [4.2, 'puff', .5, { p: -.6 }], [5.4, 'heart', .6, { every: 1, n: 3 }], [8, 'tick', .8, { every: 1, n: 2 }], [8.4, 'exhale', .9]],
      ['There.|No, thank you', null, 0, [.1, '*music', .001, { s: .1 }], [.5, 'exhale', 1], ['L1+1.2', 'putdown', .6]],
      ['Four safety catches', 'room', 0, [0, '*music', .001, { s: .1 }], [.2, 'click', 1.1, { p: -.7 }], [.5, 'click', 1.1, { p: .7 }], [.8, 'click', 1.1, { p: -.3 }], [1.3, 'click', 1.1, { p: .3 }], ['L1+.3', 'chair', .7], ['L1+2.2', 'heart', .5, { every: 1.1, n: 2 }]],
      ['Open the door for the kid', 'room', 0, [0, '*music', .001, { s: .1 }], [.8, 'slidecard', .6], [1.4, 'card', .5], [4.2, 'card', .7], ['L1+.1', 'exhale', .8], ['L1+1.6', 'latch', .9, { p: Rt }], ['L1+2', 'slowdoor', .6, { p: Rt }]],
      ['ve got a shift', 'room', 0, [.2, 'gust', .4, { p: .7 }], [.9, 'washer', .3, { p: .7, f: .4 }], ['L1+.4', 'riffle', .5, { p: L }], ['L2+.3', 'stomp', .4], ['L2+1.3', 'chair', .5, { p: L }]],
      ['Nobody move! I brought a turtle', 'room', 0, [0, 'slam', .8], [.5, 'gust', .5], ['L1+.2', 'slither', .6, { p: Rt, f: .4 }], ['L2+.2', 'inhale', .5], ['L3+.4', 'keys', .4, { p: Rt }]],
      ['Then he came in', 'fire', 0, [.2, 'bongo', .8, { every: 1.55, n: 4 }], [2, 'latch', .6, { p: .7, f: .3 }], [2.6, 'grass', .6, { p: [.8, .2] }], ['L1+.2', 'bongo', 1, { every: 1.4, n: 2, r: .7 }], ['L1+3.2', 'bongo', 1, { r: .7 }], ['L1+2.1', 'cheer', .5]],
      ['They get very tall', 'glass', 0, [.2, '*music', .4], [.4, 'drip', .5, { every: 1.7, n: 2, p: .5 }], ['L1+.3', 'leaves', .5], ['L2+.6', 'pour', .9, { p: Rt }]],
      ['I am too big to be carried', 'dusk', 0, [.1, '*tune:her-alone', 1], [.3, 'puddles', .5], [1.8, 'settle', .6], ['L1+.4', 'cricket', .5], ['L2+.4', 'cloth', .5]],
      ['~walk-climb', 'dusk', 0, [.1, '*music', .1, { s: 1 }], [.4, 'cloth', .7], [.9, 'armful', .9], [1.8, '*place', .1, { s: .6 }], [2.6, 'taptap', 1.2]],
      ['~walk-air', 'falling', 0, [0, '*tune:her-home', 1], [.05, 'puddles', .6, { n: 1 }], [.2, 'under', .9, { every: 4 }], [2, 'twohearts', .5], [3, 'shine', .35, { f: .3 }]],
      ['~walk-land', 'dusk', 0, [.3, 'puddles', .9, { n: 1 }], [.32, 'landing', .5], [1.1, 'settle', .9], [2.8, 'laugh', .35], [3.8, 'exhale', .5], [6, 'latch', .5, { p: .7, f: .3 }]],
    ],

    // ---------- chapters 7 to 12 ----------
    'vet-start': [
      ['a very small car came up the hill', 'day', 0, [0, 'putt', .9, { every: .95, n: 7, p: [-.8, 0], go }], [2.2, 'hop', .6, { every: 1.3, p: .5 }], [6.7, 'brake', .8]],
      ['Doctor Moss. I look after', 'day', 0, [.2, 'lock', .8], [1, 'creak', .4], ['L1+.8', 'stomp', .3, { p: .8 }]],
      ['Shiny noses. Full tummies', 'day', 0, [.3, 'sigh', .5, { p: L }], ['L1+.2', 'scribble', .8, { p: Rt }], ['L1+1.6', 'snore', .9, { every: 2.6 }], ['L2+.5', 'lock', .7, { p: Rt }]],
    ],
    'vet-end': [
      ['Heartbeat... yes', 'fire', 0, [.2, 'stethoscope', 1], [2.6, 'stethoscope', .9], ['L1', 'heart', 1, { every: .56 }]],
      ['one is just love', 'day', 0, [.3, 'gulp', .5, { p: L }], ['L1+.6', 'heart', .8, { every: .8, n: 3 }], ['L2+.2', 'patter', .8, { p: Rt }], ['L2+1.2', 'rustle', .8, { p: Rt }]],
      ['the heart to tell him', 'dusk', 0, [0, 'putt', .8, { every: .95, p: [.1, .8], go }], [1.6, 'laugh', .4, { p: L }]],
    ],
    'duckling-start': [
      ['A small problem', 'day', 0, [0, 'bike', 1, { p: [-.8, -.3], go }], [1.3, 'bike', .8, { p: [-.4, 0], go }], [3.1, 'brake', .8], [1, 'hop', .5, { every: 1.4, p: .6 }]],
      ['a duckling in my basket', 'day', 0, [.4, 'creak', .5, { p: L }], ['L1+.7', 'bell', .5, { p: L }], ['L1+1.6', 'feather', 1], ['L2', 'sit', .5, { p: Rt }]],
      ['I heard everything', 'day', 0, [.1, 'rustle', .9], [.6, 'grass', .9, { n: 2, every: .4 }], ['L1', 'stomp', .3], ['L1+.7', 'paper', .8], ['L1+1.8', 'clink', .6]],
      ['Case number one', 'day', 0, [.3, 'clap', .6], ['L1+.1', 'stamp', .9], ['L1+.7', 'sparkle', .5]],
    ],
    'duckling-found': [['leaves gave a tiny shake', 'forest', 0, [.1, 'rustle', 1, { every: 3.14, n: 3, go }], ['L1', 'rustle', .9], ['L1+.15', 'peep', 1.1], ['L2+.3', 'huh', .5, { p: .7 }], ['L2+1.4', 'peep', .7], ['L3', 'love', .7], ['L3+.9', 'peep', .8, { every: 1.1, n: 3 }]]],
    'duckling-end': [
      ['decided who its family was', 'dusk', 0, [.2, 'grass', .8, { every: .5, go }], [.9, 'peep', .7, { every: 1.7, p: .2 }], ['L1+1.6', 'clink', .8, { p: L }], ['L1+2.2', 'drops', .8, { p: L }]],
      ['Case closed', 'dusk', 0, [.1, 'place', 1], ['L1', 'scribble', .8, { p: L }], ['L2+.8', 'peep', .6, { p: Rt }]],
    ],
    'boom-start': [
      ['And it\u2019s... warm', 'day', 0, [.2, 'shoe', .8, { p: L }], [1.3, 'wobble', .6, { p: L }], ['L1+.2', 'paper', 1, { p: L }], ['L2', 'huh', .9, { p: Rt }]],
      ['were three eggs', 'crib', 0, [.2, 'rustle', .9], [1.4, 'wobble', .9, { every: 2.1 }], ['L1+.4', 'tap', .7, { every: .4, n: 3 }], ['L1+2.2', 'wobble', 1]],
      ['Nobody panic', 'day', 0, [.1, 'stomp', .5], ['L1', 'patter', 1, { every: .6, p: -.6 }], ['L1+.3', 'patter', 1, { every: .6, p: .6 }], ['L1+.9', 'squeak', .4]],
    ],
    'boom-end': [
      ['Nobody slept at all', 'fire', 0, [.2, 'peep', .8, { every: .7, n: 6 }], [.5, 'patter', .7, { every: .9, n: 4 }], ['L1', 'yawn', .9], ['L1+1.5', 'snore', .8, { every: 2.9, p: .4 }], ['L1+2.8', 'snore', .6, { every: 2.9, p: -.5, r: 1.2 }]],
      ['one very tired keeper', 'dusk', 0, [.4, 'peep', .6, { every: .5, n: 3 }], [2.2, 'yawn', .6, { p: L }], ['L1', 'lock', .6]],
      ['stopped asking what', 'day', 0, [.4, 'shoe', .7], [1.8, 'paper', .7], [2.6, 'hop', .7, { every: 1.4, p: .6 }]],
    ],
    'snow-start': [
      ['My knee says snow', 'snow', 0, [.3, 'creak', .7, { p: L }], ['L1+.3', 'hush', .4], ['L1+1.4', 'clink', .8, { p: Rt }]],
      ['the road had gone', 'storm', 0, [.1, 'gust', 1.1, { p: [-.7, .6] }], [1.7, 'gust', .9, { p: [.6, -.5] }], ['L1+.4', 'creak', .8, { p: L }], ['L1+1.2', 'gust', 1]],
      ['Everyone inside', 'fire', 0, [.05, 'door', .9], [.2, 'gust', .6], [.7, 'patter', 1, { every: .55, n: 6, p: [.7, .1] }], [2.6, 'stomp', .5, { p: .7 }], [3.4, 'slam', .4, { p: .8 }]],
    ],
    'snow-dug': [
      ['Under the last drift', 'snow', 0, [.2, 'dig', 1, { p: L }], [1.8, 'dig', .9, { p: L }], [3, 'lantern', .9, { p: .2 }]],
      ['living on peppermints', 'snow', 0, [.1, 'door', .8, { p: L }], [1.6, 'munch', .7, { p: L }], ['L1+.3', 'letters', .8, { p: L }], ['L2+.2', 'crunch', .9, { every: .4, n: 3 }], ['L2+1.2', 'soup', .9, { p: Rt }]],
    ],
    'snow-end': [
      ['white and quiet', 'snow', 0, [.5, 'hush', .9], [2.6, 'gust', .5]],
      ['a good deal of snoring', 'fire', 0, [.3, 'soup', .9, { p: L }], [1.2, 'snore', .6, { every: 3.1, p: L }], ['L1', 'snore', 1.1, { every: 2.7, p: .7 }]],
    ],
    'letters-start': [
      ['The road\u2019s open', 'day', 0, [0, 'bike', 1, { p: [-.8, -.2], go }], [1.4, 'bike', .7, { p: [-.3, 0], go }], [3.05, 'brake', .8], [3.7, 'thud', .6]],
      ['two people to tip it out', 'fire', 0, [.05, 'stomp', .5], [.25, 'letters', 1.1], [1.4, 'letters', .9], [2.6, 'rustle', .8]],
      ['They wrote?', 'day', 0, [.3, 'paper', .8, { p: L }], ['L1', 'gasp', .9, { p: Rt }], ['L2+.1', 'flip', .9, { p: L }], ['L2+.7', 'love', .8]],
    ],
    'letters-end': [
      ['not much wall left', 'fire', 0, [.4, 'paper', .7, { p: L }], [1.1, 'tap', .7, { every: .5, n: 3, p: L }], [3, 'board', .8]],
      ['goodbye was the sad part', 'fire', 0, [.3, 'sigh', .7, { p: L }], ['L1+.2', 'board', .7, { p: Rt }], ['L2+.6', 'shine', .8]],
    ],
    'openday-start': [
      ['I\u2019ve made a plan', 'day', 0, [.1, 'paper', .9, { p: L }], ['L1+.2', 'stamp', .7, { p: L }], ['L2', 'sigh', .5, { p: Rt }], ['L3+.4', 'munch', .9, { p: L }]],
      ['they swept the path', 'day', 0, [.1, 'sweep', 1, { every: 1.3, p: -.4 }], [1.5, 'flags', 1], [2.6, 'splash', .6, { p: .6 }], [3.4, 'hop', .5, { every: 1.2, n: 4 }]],
    ],
    'openday-open': [
      ['the gate opened', 'fair', 0, [.1, 'bell', .6], [1, 'gate', 1.1], ['L1', 'cheer', 1], ['L1+.3', 'crowd', .9, { every: 1.1 }], ['L1+.6', 'patter', .8, { every: .8, p: [-.5, .5] }]],
      ['every single letterbox', 'fair', 0, [.3, 'letters', .8, { p: L }], ['L1', 'gasp', .8, { p: Rt }], ['L2+.2', 'bike', .5, { p: L }]],
    ],
    'openday-end': [
      ['Everybody say "cheese"', 'fair', 0, [.3, 'patter', .7], [1.6, 'shutter', 1.1], [1.7, 'sparkle', .5], ['L1+.3', 'laugh', .8], ['L1+1.2', 'cheer', .7]],
      ['How do you get a zoo', 'dusk', 0, [.3, 'flags', .6], [1.4, 'patter', .7, { p: [.1, -.2] }], ['L1', 'hush', .6]],
      ['somebody out in the rain', 'rain', 0, [.2, 'grass', .7, { every: .5, n: 10, p: [-.7, -.1], go }], [2.4, 'squeak', .35, { p: .5 }], [3, 'drip', .8, { p: .4, every: .9 }]],
      ['you don\u2019t walk past', 'dusk', 0, [.3, 'heart', .8, { every: .9, n: 3 }], [1.2, 'shine', .8]],
      ['the end of the story', 'moon', 0, [.4, 'lantern', .8, { every: .5, n: 4, p: [-.6, .6] }], [1, 'hop', .5, { every: 1.5 }], ['L1+.2', 'shine', 1], ['L1+1', 'cheer', .5]],
    ],

    // ---------- new places and holidays ----------
    'place-beach': [['path turns to sand', 'sea', 0, [.2, 'crunch', .9, { every: .5, n: 4 }], ['L1', 'wave', 1.1], ['L1+.9', 'gull', .8, { p: [.7, .1] }], ['L2+.3', 'splash', .7]]],
    'place-forest': [['gap in the hedge', 'forest', 0, [.2, 'rustle', 1], [.9, 'grass', .8, { every: .5, n: 3 }], ['L1+1.4', 'frog', .9, { p: .3 }], ['L2+.3', 'bird', 1]]],
    'place-nursery': [['Up the narrow stairs', 'crib', 0, [.1, 'board', 1, { every: .45, n: 5, p: [-.4, 0] }], [2.6, 'door', .8], ['L1+1.2', 'creak', .8, { every: 1.6, n: 2, p: Rt }], ['L2+.2', 'lantern', .9], ['L2+1.4', 'snore', .4, { p: L }]]],
    'place-greenhouse': [['ivy off something made of glass', 'glass', 0, [.1, 'gust', .8], [1.2, 'rustle', .9], ['L1+.3', 'drip', 1, { every: .8, n: 4 }], ['L2+.2', 'clink', .8]]],
    'place-meadow': [['through the little gate, it is night', 'moon', 0, [.4, 'bird', .6], [1.8, 'gate', .8], ['L1', 'cricket', 1, { every: .9, n: 3, p: .5 }], ['L1+.8', 'shine', .8], ['L2+.4', 'owl', .9]]],
    'fest-eid': [
      ['up since before the birds', 'fair', 0, [.2, 'hop', .7, { every: .6, n: 4, p: .4 }], [1.8, 'bird', .7], ['L1+.3', 'lantern', .9, { every: .5, n: 4, p: [-.6, .5] }], ['L2+.3', 'munch', .8, { every: 1.1, n: 3 }]],
      ['Every door was open', 'dusk', 0, [.2, 'door', .7], [1, 'laugh', .7], ['L1+.2', 'lantern', .9, { every: .4, n: 4, p: [-.5, .5] }]],
    ],
    'fest-yennayer': [
      ['one tree has decided', 'petals', 0, [.3, 'rustle', .9], [1.6, 'bird', .7], ['L1+.4', 'thud', .7], ['L1+1.1', 'cheer', .6], ['L2+.4', 'munch', .9, { every: 1, n: 3 }]],
      ['The dish is empty', 'petals', 0, [.2, 'gulp', .6], [1.1, 'snore', .7, { every: 3, p: .4 }], ['L1+.4', 'rustle', 1], ['L1+1', 'shine', .8]],
    ],
    'fest-valentine': [
      ['card on the doormat', 'day', 0, [.1, 'flip', .8], [.7, 'paper', .8], [2.6, 'munch', .6], ['L1+.2', 'love', .8], ['L2+.3', 'scribble', .8, { every: .8, n: 3 }]],
      ['Every valentine has been delivered', 'dusk', 0, [.2, 'paper', .7, { every: .6, n: 3 }], [1.6, 'love', .8], ['L1+.3', 'chair', .7], ['L1+1.4', 'stomp', .7]],
    ],
    'fest-spring': [
      ['all knees and noise', 'petals', 0, [.2, 'rustle', .9], [.8, 'hop', .9, { every: .6 }], [1.4, 'peep', .8, { every: 1.3, n: 5, p: .4 }], ['L1+.6', 'flags', 1], ['L2+.3', 'laugh', .5]],
      ['Nobody fell over today', 'petals', 0, [1.4, 'shoe', .9, { every: .45, n: 2 }], [2.2, 'laugh', .6], ['L1+.3', 'rustle', 1], ['L1+.9', 'shine', .8]],
    ],
    'fest-summer': [
      ['too hot to do anything sensible', 'pool', 0, [.3, 'sigh', .8], [1.4, 'splashes', .8], ['L1+.6', 'flags', 1], ['L1+1.4', 'cheer', .6], ['L2', 'splashes', 1, { every: 1.8 }]],
      ['Everyone is clean', 'pool', 0, [.2, 'splash', 1.1], [1.2, 'drip', .9, { every: .5, n: 4 }], ['L1+.2', 'bell', .6, { p: .6 }], ['L1+1', 'yum', .7]],
    ],
    'fest-autumn': [
      ['far too many for two hands', 'leaves', 0, [.3, 'rustle', 1], [1.5, 'creak', .8, { p: L }], [2.4, 'patter', .7], ['L1+.4', 'hop', .7, { every: .5, n: 4 }], ['L2+.6', 'munch', 1, { every: 1.1, n: 2 }]],
      ['sleep inside a basket', 'leaves', 0, [.2, 'gulp', .6], [1, 'snore', .9, { every: 3, p: .4 }], ['L1+.4', 'creak', .7], ['L1+1.4', 'bird', 1]],
    ],
    'fest-winter': [
      ['The nights are long now', 'snow', 0, [.3, 'gust', .8], ['L1+.4', 'lantern', .9, { every: .55, n: 5, p: [-.7, .4] }], ['L2+.2', 'lantern', .8], ['L2+1.2', 'shine', .8]],
      ['Every window is lit', 'snow', 0, [.3, 'lantern', .9, { every: .4, n: 4, p: [.6, -.3] }], ['L1+.2', 'lantern', .8, { every: .25, n: 6 }], ['L2', 'bell', .6], ['L2+.6', 'cheer', .7]],
    ],
    // ---------- the inventor (inventor-films.js) ----------
    // The leg has a voice of its own from the first film it is in: a small click and a breath of air (legstep), never the thud of something heavy.
    'inv-hello': [
      ['Then a wheelbarrow came through the gate', 'day', 0, [.1, 'gate', .6, { p: L }], [.4, 'putter', .8, { every: 1.5, n: 3, p: [-.4, .6] }], [1.3, 'bird', .6, { p: Rt }], [2.2, 'roll', .5, { p: Rt }]],
      ['Stop! Please!', 'day', 0, [.1, 'grass', .8, { every: .3, n: 9, p: [-.6, .1], go }], [.3, 'putter', .5, { p: Rt }]],
      ['It comes when it is called', 'day', 0, [.5, 'putter', .5, { every: 3, p: [-.6, .6] }], ['L0+1.6', 'roll', .4, { p: L }], ['L1+.3', 'bonk', .3, { p: Rt }]],
      ['It stopped at the tulips', 'day', 0, [.1, 'putter', .6, { p: L }], [1.3, 'creak', .6, { p: -.2 }], [2, 'puff', .6, { p: -.2 }], [2.8, 'sparkle', .5]],
      ['I mend things. Some of them on purpose', 'day', 0, [.5, 'clink', .5], [1.8, 'coo', .4, { p: Rt }], ['L1+.5', 'cloth', .6], ['L1+1.6', 'paper', .5]],
    ],
    'inv-fox': [
      ['It was mostly ears', 'dusk', 0, [.4, 'dig', .5, { n: 2, every: .5 }], [1.6, 'frog', .4, { p: Rt }], [2.4, 'squeak', .6]],
      ['ever told it that this was a number', 'dusk', 0, [.3, 'bare', .8, { every: .42, n: 12, p: [-.6, .3], go }], [3, 'gate', .4, { p: L }]],
      ['Is this bowl anybody', 'home', 0, [.3, 'bare', .6, { every: .3, n: 3 }], ['L1+.4', 'heart', .5], ['L2+.3', 'munch', 1, { every: .7, n: 4, p: .2 }]],
      ['a bed, a bowl and a favourite stone', 'home', 0, [.3, 'putdown', .5, { p: .3 }], [1.2, 'cloth', .5], [2, 'asleep', .7, { every: 3.2 }]],
    ],
    'inv-measure': [
      ['Hold still, please', 'day', 0, [.3, 'tape', .8], ['L1+.4', 'patter', .5, { p: Rt }], ['L2+.1', 'boing', .5, { p: L }], ['L2+.7', 'grass', .6]],
      ['Then he measured the ears', 'room', 0, [.2, 'scribble', .8, { every: 1.1, n: 5 }], [2.9, 'cupdown', .5, { p: Rt }]],
      ['And you say when it is wrong', 'room', 0, [.3, 'pen', .7, { every: 1.3, n: 3 }], ['L1+.45', 'splat', .8, { p: .2 }], ['L1+1.1', 'leglamp', .4]],
      ['Now, where is my', 'day', 0, [.3, 'cloth', .6, { every: .9, n: 3 }], [.6, 'bare', .6, { every: .3, n: 10, p: [0, .6], go }], ['L1+.8', 'coo', .5, { p: Rt }]],
    ],
    'inv-tries': [
      ['The first one had a spring in it', 'day', 0, [.26, 'springup', 1, { every: 2.2, n: 2 }], [2.1, 'landing', .5], ['L1+.2', 'springup', 1, { every: 2.2, n: 2 }], ['L1+1', 'cheer', .5]],
      ['The second one had a wheel', 'day', 0, [.1, 'roll', .9, { every: 1.7 }], [.4, 'grass', .7, { every: .3, n: 8, p: L, go }], [1.4, 'gasp', .6], ['L1+.4', 'whoosh', .5, { p: [.5, -.5] }]],
      ['The third one could think for itself', 'day', 0, [.3, 'legstep', .9, { every: .45, n: 7, p: [0, .5] }], [1.2, 'tick', .5], ['L1+.2', 'legstep', .7, { every: .45, n: 6, p: .5 }], ['L2+.2', 'legstep', .4, { every: .45, n: 5, p: .7 }]],
      ['Three legs, and all of them wrong', 'room', 0, [.4, 'exhale', .7], [1.6, 'putdown', .5], ['L1+.2', 'patter', .5], ['L2+.3', 'lightswitch', .7], ['L2+1', 'scribble', .8]],
    ],
    'inv-twiza': [
      ['And something soft to stand on', 'room', 0, [.3, 'drawer', .8, { p: Rt }], [1.4, 'crumbs', .5], ['L1+.3', 'thud', .7], ['L1+.7', 'clink', .8]],
      ['Wren brought the ribs of an umbrella', 'room', 0, [.1, 'knock', .8, { p: L }], [.9, 'door', .7, { p: L }], [1.8, 'clink', .6, { every: .3, n: 3, p: L }], [3, 'cloth', .7, { p: Rt }], [4, 'lightswitch', .6, { p: Rt }]],
      ['her second-best scooter', 'room', 0, [.3, 'boing', .5, { every: 1.05, n: 3, p: -.3 }], [2.6, 'putdown', .8, { p: .1 }], [3.3, 'yum', .6], [4, 'bubble', .4, { p: .1 }]],
      ['Nobody asked what it cost', 'room', 0, [.3, 'ratchet', .8, { every: 1.7, n: 3, p: -.1 }], [1.2, 'solder', .6, { every: 2.4, n: 2, p: -.1 }], ['L1+1.4', 'laugh', .4, { p: Rt }], ['L1+3', 'munch', .5, { p: L }]],
      ['when the birds began', 'room', 0, [.3, 'farbirds', .8, { p: .2 }], [1.4, 'leglamp', .7], ['L1+.3', 'squeak', .5, { p: Rt }], ['L2+.3', 'snore', .7, { p: L, every: 2.6 }]],
    ],
    'inv-steps': [
      ['It goes on like a sock', 'day', 0, [.5, 'cloth', .6], [2.3, 'ratchet', .9, { p: .1 }], [2.9, 'better', .6]],
      ['somebody at the end of my leg', 'day', 0, [.4, 'legstep', .7], [1.3, 'legstep', .8], [2.1, 'coo', .5]],
      ['One.|T...', 'day', 0, [.5, 'legstep', 1], [1, 'bare', .6], ['L1+.15', 'whoosh', .4], ['L1+.55', 'thud', .7], ['L1+.9', '*music', .25, { s: .5 }]],
      ['put them back in his pockets', 'day', 0, [.2, '*music', .35], [.5, 'inhale', .7], [2.4, 'cloth', .6], ['L1+.5', 'exhale', .7]],
      ['The ground came up', 'day', 0, [.1, '*music', .4], [.9, 'farbirds', .6, { p: Rt }], ['L1+.3', 'grass', .4], ['L2+.6', 'exhale', .4, { p: .1 }]],
      ['What comes after three?', 'day', 0, [.1, 'bare', .8, { every: 1, n: 3, p: [-.3, .1] }], [.45, 'legstep', 1, { every: 1, n: 3, p: [-.3, .1] }], ['L1', '*music', .3, { s: .4 }], ['L2+.1', 'legstep', 1.1], ['L2+.3', '*music', 1, { s: .5 }], ['L2+.5', 'cheer', .7], ['L2+.8', 'sparkle', .7]],
    ],
    'inv-run': [
      ['After breakfast it ran', 'day', 0, [.1, 'bare', .7, { every: .5, n: 12 }], [.35, 'legstep', .9, { every: .5, n: 12 }], [1.4, 'gust', .5, { p: [.6, -.6] }], [2.6, 'laugh', .4]],
      ['Nobody asked where to', 'day', 0, [.1, 'patter', .9, { every: .5, n: 12, p: [-.6, .2] }], [.35, 'legstep', .7, { every: .5, n: 12, p: .3 }], [1, 'cheer', .7], [2, 'paper', .5, { p: L, every: .8, n: 3 }], [3, 'laugh', .5, { p: L }]],
      ['one hole, as big as the idea', 'day', 0, [.1, 'dig', 1, { every: .6, n: 5 }], [.8, 'cheer', .5], ['L1+.1', 'dig', .8, { every: .8, n: 4 }], ['L1+1.5', 'laugh', .5, { p: L }]],
      ['He nailed the drawing to the gate', 'day', 0, [.3, 'paper', .7, { p: L }], [.9, 'knock', .8, { p: L }], ['L1+.4', 'tapwood', .8, { p: L }], ['L1+2.6', 'cloth', .5], ['L1+3.4', 'coo', .4, { p: Rt }]],
      ['with all of its paws in a row', 'home', 0, [.5, 'leglamp', .4], [1.4, 'asleep', .7, { every: 3.2 }], [2.6, 'shine', .4, { p: L }]],
    ],
    'inv-refit': [
      ['The leg had not', 'day', 0, [.2, 'bare', .7, { every: .5, n: 6 }], [1.4, 'coo', .5], ['L1+.2', 'patter', .6]],
      ['Click. How is that?', 'day', 0, [.2, 'ratchet', .9], ['L1+.1', 'legstep', 1], ['L1+.4', 'grow', .6], ['L1+.9', 'better', .6]],
    ],
    'inv-lantern': [
      ['It has taken me eleven nights', 'room', 0, [.3, 'windup', .8, { p: .2 }], [1.8, 'tick', .5, { every: .5, n: 5, p: .2 }], ['L1+.2', '*music', .1, { s: .6 }], ['L1+.4', 'inhale', .7], ['L1+1.1', 'tick', .6, { every: .5, n: 3, p: .2 }]],
      ['for one whole second', 'dark', 0, [.05, 'shine', 1], [1.15, 'pop', .9, { p: .2 }], [1.4, '*music', .001, { s: .2 }], [1.7, 'puff', .7, { p: .2 }]],
      ['That was the fuse', 'dark', 0, [.3, 'lightswitch', .7, { n: 2, every: .6 }], [1.6, 'coo', .3, { p: Rt }], ['L1+.2', 'bonk', .5, { p: L }], ['L1+1', 'door', .8, { p: Rt }], ['L1+1.6', 'gust', .4, { p: Rt }]],
      ['one for everybody', 'dusk', 0, [.2, 'gust', .5], ['L0+.6', 'exhale', .6], ['L1+.3', '*music', 1, { s: 2 }], ['L1+1.4', 'shine', .6], ['L1+3', 'cricket', .5, { every: 1.6 }]],
    ],
    'inv-evening': [
      ['It went on for hours', 'dusk', 0, [.6, 'cricket', .5, { every: 1.7, p: Rt }], [1.3, 'shine', .4]],
      ['The tea poured itself', 'dusk', 0, [.3, 'pour', .9], [1.9, 'drip', .6, { every: .6, n: 2 }], [2.8, 'cupdown', .5], [3.6, 'yum', .5, { p: L }]],
      ['one behind his ear', 'dusk', 0, [.8, 'snore', .6, { every: 2.8 }], [1.5, 'dove', .4, { p: Rt }], ['L1+.7', 'legstep', .5, { p: .2 }], ['L1+1.6', 'cloth', .4], ['L1+2.4', 'heart', .4]],
    ],
    // ---------- the mountain (wild-films.js) ----------
    // The war is heard from where a child stands: boots, a crackling loudspeaker, a far thud. Nothing is loud, and after the last planes there is no music.
    'wild-zone': [
      ['The soldiers gave us until noon', 'wild-day', 0, [.5, 'boots', .7, { every: 1.35, n: 4, p: Rt }], [1.6, 'loudspeaker', .6, { p: Rt }], [3.4, 'hush', .5]],
      ['She took it anyway', 'fire', 0, [.8, 'board', .5, { p: .2 }], [2.2, 'cloth', .6], [3.1, 'sigh', .5, { p: L }]],
      ['anywhere to come back to', 'wild-burnt', 0, [.4, 'softstep', .8, { every: .55, n: 14, p: [L, .3], go }], [1.8, 'burning', .6, { p: -.2 }], [4, 'gust', .4]],
      ['in rows, behind wire', 'wild-camp', 0, [.6, 'creakwire', .8], [2.2, 'gust', .7, { p: L }], [4.4, 'creakwire', .6, { p: Rt }]],
      ['they dropped fire on the forest', 'wild-day', 0, [.1, 'farplanes', 1, { p: [L, Rt] }], [3, 'farboom', .8, { p: L }], [3.9, 'farboom', 1], [4.9, 'farboom', .7, { p: Rt }], [3.4, '*music', .15, { s: 1.5 }]],
      ['Fire does not ask who you are', 'wild-burnt', 0, [.3, 'burning', .9, { every: 2.4, n: 3 }], [.5, '*music', .001, { s: .5 }]],
      ['They could not put wire round that', 'wild-camp', 0, [.8, 'eaglecall', .9, { p: Rt }], [1.2, '*music', 1, { s: 2.5 }], [3.6, 'eaglecall', .5, { p: L }]],
    ],
    'wild-izem': [
      ['The lion\u2019s rock.', 'wild-night', 0, [.5, 'gust', .5], [1.4, 'lantern', .7]],
      ['down by the road, looking at them', 'dusk', 0, [.1, 'oldbus', .9, { p: L }], [1.9, 'steam', .4, { p: L }], [3, 'hush', .6, { p: Rt }], [4.6, 'laugh', .15, { p: L }]],
      ['Nobody has seen a lion since', 'wild-burnt', 0, [.4, 'farboom', .7, { p: L }], [1.3, 'burning', .8], [3.4, 'farboom', .4, { p: Rt }]],
      ['in the end they burned the house', 'dark', 0, [.3, 'bookleaf', .6], [1.3, 'burning', .8, { every: 2.2, n: 2 }]],
      ['The plates heard him', 'home', 0, [.1, 'plates', 1, { every: 3.4 }], [2, 'gasp', .4]],
      ['^Izem.', 'wild-night', 0, [.2, '*music', .1, { s: .4 }], [.5, 'izem', 1]],
      ['as if it had been waiting for somebody to ask', 'wild-night', 0, [.4, 'izemfar', 1, { p: [L, Rt] }], [2.6, '*music', 1, { s: 3 }], [3, 'shine', .8], [5, 'cricket', .5, { every: 1.8, n: 4 }]],
    ],
    'wild-other': [
      ['I danced until my shoes gave up', 'fair', 0, [.2, 'youyous', .9, { p: L }], [.4, 'handclaps', .8, { every: 1.3, n: 5 }], [2.2, 'youyous', .7, { p: Rt }], [3.6, 'cheer', .7]],
      ['It took me sixty years', 'fire', 0, [.3, 'bookleaf', .8], [.9, 'pen', .8, { every: .7, n: 6, p: L }]],
      ['Tonight he feeds a village', 'fire', 0, [.4, 'pour', .7], [1.2, 'laugh', .6, { p: L }], [2.2, 'glasses', .7, { p: Rt }], ['L1+.3', 'yum', .6, { p: L }], ['L1+1.4', 'munch', .6, { p: Rt }]],
      ['There is one page left', 'home', 0, [.3, 'bookleaf', .9], [2, 'hush', .5]],
      ['where the wire was?', 'dusk', 0, [.4, 'grass', .6, { every: .5, n: 6 }], [2.4, 'tsiit', .5, { p: Rt }]],
      ['It means freedom', 'wild-day', 0, [.3, 'shine', .8], [1.4, 'peepstep', .6, { every: .34, n: 12, p: [L, 0], go }], [3, 'eaglecall', .5, { p: Rt }], [4.6, 'youyous', .5, { p: L }]],
    ],
  };
  // ---------- finding the entry of a shot ----------
  const ALL = C.ALL = Object.entries(TABLE).flatMap(([film, l]) => l.map(([says, bed, odd, ...cues]) => ({ film, says, bed, odd, cues: cues.map(([when, fx, vol = 1, o = {}]) => { const m = /^L(\d+)(?:\+([\d.]+))?$/.exec(when); return { line: m ? +m[1] : -1, at: m ? +(m[2] || 0) : when, fx, vol, o, many: o.n || (o.every ? Infinity : 1) }; }) })));
  const words = C.words = shot => (shot.cue ? '~' + shot.cue + '|' : '') + (shot.lines || []).map(l => l.text).join('|'), found = new WeakMap();
  C.matches = shot => { const w = words(shot); return ALL.filter(e => e.says.startsWith('^') ? w === e.says.slice(1) : w.includes(e.says)); }; // '^...': all of the shot's words, not a piece
  C.of = shot => { if (!shot) return null; if (!found.has(shot)) found.set(shot, C.matches(shot)[0] || null); return found.get(shot); };
  C.oddAt = (e, line) => Array.isArray(e.odd) ? e.odd[Math.min(line, e.odd.length - 1)] : e.odd;
  // what an entry plays between two moments of its shot; t: seconds into the shot, line: which line is up, el: seconds into it. state remembers how far each cue has got
  C.due = function (entry, state, t, line, el, still){
    const out = []; if (state.line !== line){ entry.cues.forEach((c, i) => { if (c.line >= 0) state.k[i] = 0; }); state.line = line; }
    entry.cues.forEach((c, i) => {
      if (c.line >= 0 && c.line !== line || still && c.o.go) return; const now = c.line < 0 ? t : el, many = still ? Math.min(c.many, 2) : c.many;
      while ((state.k[i] || 0) < many){ const k = state.k[i] || 0, at = c.at + k * (c.o.every || 0); if (at > now) break; state.k[i] = k + 1; if (now - at < .4) out.push([c.fx, c.vol, Object.assign({}, c.o.r ? { rate: c.o.r } : null, c.o.f ? { far: c.o.f } : null, c.o.s ? { secs: c.o.s } : null, c.o.p ? { pan: at_(c.o.p, k, c.o) } : null)]); } // a page that slept doesn't catch up
    }); return out;
  };
  // several steps on the way from one side to the other each stand where the walker is; one long sound travels by itself
  const at_ = (p, k, o) => !Array.isArray(p) || !o.every ? p : p[0] + (p[1] - p[0]) * Math.min(1, k / Math.max(1, (o.n || 8) - 1));

  // ---------- A Wander Inside (monkey-trip.js), which she plays ----------
  // The game says how things stand, {room, out, odd, pull, lv, swell, long, door, size, home}, and this hears what changed. Its own effects are the game's.
  C.AIR = [['machines', .35, .3], ['tide', .35, .25], ['odder', .5, .2], ['room', .5, -.4], ['nest', .06, .3]];
  C.air = h => { const [bed, from, more] = C.AIR[Math.min(4, h.room)]; return [bed, Math.max(.06, from + more * (h.room === 3 ? h.home / 8 : h.room === 4 ? 1 - Math.min(1, (h.held || 0) / 11) : h.odd))]; };
  C.wander = function (h, was, t){
    const out = [], say = (fx, vol = 1, o = {}) => out.push([fx, vol, o]), crossed = (now, then, at) => now != null && now >= at && (then == null || then < at); if (!was) was = {};
    if (h.out && !was.out) say(['unwind', 'breathout', 'bloom', 'home', 'humsmall'][Math.min(4, h.room)], .9); if (h.out || h.room > 4) return out;
    if (h.room === 0){ if (crossed(h.pull, was.pull, .12)) say('spinning', .9); if (crossed(h.pull, was.pull, .9)) say('stopone', .9, { pan: -.3 }); if (crossed(h.pull, was.pull, 1.5)) say('stoptwo', .9); if (crossed(h.pull, was.pull, 1.6)) say('reel', .8, { rate: .84 }); if (crossed(h.pull, was.pull, 2.35)) say('almost', .8, { pan: .3 }); if (h.lv >= 0 && Math.floor(t / 2.6) !== Math.floor((was.t || t) / 2.6)) say('reel', .4, { rate: .8 + .1 * (Math.floor(t / 2.6) % 3), pan: [-.6, .2, .6][Math.floor(t / 2.6) % 3] }); }
    // the wave of wanting: in, the heart quicker near the top, and out
    if (h.room === 1){ const k = h.swell / h.long, p = (was.swell || 0) / h.long; if (h.swell && !was.swell) say('wave', 1); for (const [at, fx, vol] of [[.02, 'breathin', 1], [.2, 'wave', .9], [.24, 'breathin', 1], [.47, 'hold', 1], [.6, 'breathout', 1.1], [.68, 'wave', .8], [.8, 'breathout', 1], [.97, 'home', .55]]) if (p < at && k >= at) say(fx, vol); const beat = k > .3 && k < .7 ? k > .4 && k < .6 ? .95 : 1.3 : 0; if (beat && Math.floor(h.swell / beat) !== Math.floor((was.swell || 0) / beat)) say('heart', .7); }
    if (h.room === 2){ if (h.door && h.door !== was.door){ say('creak', .8, { rate: h.gold ? .8 : 1 }); if (h.gold) say(['riffle', 'chiprun', 'spinning'][(h.door.length + +h.door.slice(-1)) % 3], .5, { rate: .84 }); } /* what waits behind the gold ones */ if (h.size > 1.55 && was.size <= 1.55) say('huge', .7); if (h.size < .62 && was.size >= .62) say('tiny', .9); if (h.size > .8 && h.size < 1.25 && was.size && (was.size <= .8 || was.size >= 1.25)) say('lean', .5); }
    if (h.room === 3 && h.home < 8 && Math.floor(t / 4.6) !== Math.floor((was.t || t) / 4.6)) say(['slidecard', 'chiprun', 'dice', 'bet'][Math.floor(t / 4.6) % 4], .5 - h.home * .05, { pan: .3 - (Math.floor(t / 4.6) % 3) * .3 }); /* the game goes on, quieter for everybody who gets up */ if (h.room === 3 && h.home !== was.home && h.home){ say('chair', .6, { pan: h.home % 2 ? -.5 : .5 }); if (h.home === 7) say('hush', .9); if (h.home === 8) say('shine', 1); }
    // the last one, HOLD ON: two taps, and then there is only air for as long as she holds; let go, and they land
    if (h.room === 4){ if (h.near && !was.near) say('taptap', 1.1); if (h.near && was.near){ if (crossed(h.held, was.held, .8)) say('under', .9); if (h.held > 1.5 && Math.floor(h.held / 3.6) !== Math.floor((was.held || 0) / 3.6)) say(Math.floor(h.held / 3.6) % 2 ? 'under' : 'leaves', .7); if (crossed(h.held, was.held, 7)) say('twohearts', .5); } if (!h.near && was.near && was.held > .8) say('landing', .8); }
    return out;
  };

  // ---------- playing them ----------
  let now = null, state = null, before = null; const M = () => root.ZooMusic, calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  C.frame = function (shot, t, line, el){
    const m = M(); if (!m || !m.bed) return; if (shot !== now){ if (!state) before = m.bedNow(); now = shot; state = { k: [], line: -1 }; const q = C.of(shot); if (q){ m.bed(q.bed); if (m.room) m.room(root.ZooBeds.roomOf(q.bed)); } if (m.lull){ m.lull(1, 1.5); m.still(1, 1.5); } }
    const e = C.of(shot); if (e) m.odd(C.oddAt(e, line) * (calm() ? .4 : 1)); if (e) for (const [fx, vol, o] of C.due(e, state, t, line, el, calm())) if (fx[0] === '*') C.ways(m, fx, vol, o); else m.sfx(fx, vol, o);
  };
  // what isn't a sound: '*music' and '*place' bring the music or the place down to vol (0.001 is silence) over o.s seconds, for this shot; '*tune:name' starts a tune
  C.WAYS = ['*music', '*place', '*tune'];
  C.ways = function (m, fx, vol, o){ if (fx === '*music' && m.lull) m.lull(vol, o.secs || 1.2); else if (fx === '*place' && m.still) m.still(vol, o.secs || 1.2); else if (fx.startsWith('*tune:') && m.play && !(m.now && m.now() === fx.slice(6))) m.play(fx.slice(6)); };
  C.end = function (){ const m = M(); now = null; state = null; if (m && m.lull){ m.lull(1); m.still(1); m.room(null); } if (m && m.bed){ m.bed(before); m.odd(0); if (root.ZooPlaceSounds) root.ZooPlaceSounds.again(); } before = null; };
  return C;
});
