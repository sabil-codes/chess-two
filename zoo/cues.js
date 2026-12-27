// What is heard in every scene, shot by shot: steps, doors, cards, weather, and now and then nothing at all. The films themselves (scenes.js, story-scenes.js,
// places-scenes.js, monkey-films.js) hold only the pictures and the words; this table is matched to them by a piece of what is said, so that a shot
// can move or be redrawn and keep its sounds. test/zoo-cues.test.js looks for shots without an entry, and for entries without a shot.
//   TABLE = { film: [[words that only this shot has, bed (beds.js; null: silence), odd (0 to 1, music.js), ...cues], ...] }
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
    'monk-grown': [
      ['Something happened in the night', 'home', 0, [.3, 'grow', .9], [2.4, 'sparkle', .7]],
      ['You were THIS big', 'day', 0, [.2, 'gasp', .8, { p: Rt }], ['L1', 'yawn', .9, { p: L }]],
      ['grown-up things to see to', 'day', 0, [.2, 'stomp', .5], ['L1+.6', 'shoe', .5], ['L1+1.8', 'drip', .9]],
    ],
    'monk-arrives': [
      ['somebody at the gate', 'day', 0, [.1, 'grass', .9, { every: .5, n: 5, p: [.8, .15], go }], [2.65, 'shoe', .9, { p: .3 }], [3, 'lock', .4, { p: .3 }]],
      ['Are you lost?', 'day', 0, [.2, 'hop', .7, { p: Rt }], ['L1+1.1', 'lock', .7, { p: L }], ['L2', 'rustle', .8, { p: .8 }], ['L2+1.3', 'drip', .9, { p: L }]],
      ['It would like a name', 'day', 0, [.4, 'love', .8], [1.4, 'sparkle', .5]],
    ],
    'monk-confess': [
      ['you cannot tell the duck', 'home', 0, [.2, 'chair', .7, { p: L }], [1.6, 'drip', .8, { every: 2.4, p: L }], ['L1', 'patter', .8, { p: [L, .1] }]],
      ['Behind the laundry', 'alley', 0, [.1, 'heel', 1, { every: .4, n: 8, p: [.7, .2], go }], ['L1+.2', 'washer', .5, { p: Rt }]],
      ['Password?', 'alley', 0, [.05, 'knock', 1], [.88, 'drawer', 1], ['L1+.7', 'gulp', .8], ['L2+.3', 'huh', .5], ['L2+1.8', 'creak', .7]],
      ['brought GUNS', 'room', 0, [.1, 'door', .7], [.9, 'chair', .7, { p: L }], [1.5, 'chips', .8], ['L1+1.3', 'cock', .8, { p: -.6 }], ['L1+1.6', 'cock', .8, { p: .6 }], ['L1+1.9', 'cock', .8]],
      ['Duchess has never lost', 'room', 0, [.05, 'chair', .9, { p: L }], [.5, 'thud', .6], [2.2, 'card', .9], ['L0+4.2', 'holster', .8]],
      ['owns a violin case', 'room', 0, [.05, 'chair', .8, { p: L }], [.8, 'lock', 1], [1.5, 'creak', .6], [2.4, 'cock', .8]],
      ['a cosy for her shotgun', 'room', 0, [.05, 'chair', .7, { p: L }], [.6, 'knit', .9, { every: .7 }], ['L0+2.6', 'shiver', .5]],
      ['lends you Ethereum', 'room', 0, [.05, 'stomp', .8, { p: L }], [1, 'coins', .8], ['L1+.9', 'splash', .7]],
      ['What IS Ethereum', 'dark', 0, [.2, 'mint', .8], ['L1', 'card', .6, { every: .8, n: 6, p: [-.7, .7] }], ['L1+2.2', 'pump', .4], ['L2', 'dump', .5]],
      ['a smart contract', 'room', 0, [.1, 'paper', 1], [1.5, 'scribble', .9], ['L1+.7', 'huh', .8], ['L2+.6', 'cock', .7, { p: Rt }]],
      ['best there ever was', 'room', 0, [.15, 'chips', 1], [.8, 'jackpot', .7], [2.1, 'cheer', .7], [2.4, 'chips', .8], [3.6, 'puff', 1, { every: 4 }]],
      // the moment before the card turns: the room is gone, and only a heart is left
      ['before the card turns over', null, 0, [.2, 'hold', .9], [1, 'heart', .7, { every: 1.35 }], ['L1+.4', 'hold', 1], ['L1+3', 'hold', .8]],
      ['That\u2019s a coaster', 'room', 0, [.05, 'flip', 1], [.62, 'putdown', 1], [.8, 'lose', .7], ['L1+.6', 'gulp', .6], ['L2', 'clink', 1]],
      ['Then there\u2019s gas', 'room', 0, [.05, 'paper', 1], [.9, 'chalk', .8, { every: 1.1, n: 3 }], ['L0+2.4', 'gas', .8], ['L1', 'scribble', .9, { every: 1.2, n: 3 }], ['L2+.25', 'stamp', 1]],
      ['We want our money', 'room', 0, [.05, 'chair', 1, { p: -.6 }], [.2, 'chair', .9, { p: .6 }], [.4, 'gunclick', 1], ['L1', 'gunclick', .8, { p: .3 }], ['L2', 'gulp', .9], ['L2+.7', 'heart', .6, { every: .9 }], ['L3', 'stomp', .9], ['L4', 'paper', .8, { p: .5 }]],
      // the elephant: a big step, the snatch, and then it hangs there, to and fro
      ['I SWEAR TO GOD', 'room', 0, [0, 'stomp', 1, { p: L }], [.12, 'grab', 1.1, { p: .2 }], [.75, 'spill', 1, { every: 1.7, n: 3, p: .2 }], [1.1, 'swing', 1, { every: 1.013, p: .2 }], [1.4, 'bonk', .4, { p: .3 }], ['L1+.3', 'sigh', .5, { p: L }], ['L2', 'crumbs', .5, { p: .2 }]],
      ['then Fingers sneezed', 'room', 0, [.35, 'breathin', 1], [.95, 'sneeze', 1.2], [1.3, 'clink', .5, { p: L }]],
      // the shot, and then the room holds its breath while the ceiling comes down
      ['BANG!', null, 0, [0, 'gunshot', 1.1], [.4, 'ricochet', .3, { p: Rt }], [.6, 'crumbs', 1, { p: .2 }], [1.3, 'crumbs', .8, { p: .3 }], ['L1', 'puff', 1], ['L1+.9', 'crumbs', .5], ['L2+.3', 'scribble', .9, { p: Rt }]],
      ['looking under things', 'home', 0, [.3, 'sigh', .9], [2.1, 'rustle', .8, { every: .8, n: 2 }], ['L1+.4', 'shoe', .4], ['L2', 'hush', .8]],
      ['You bet the DUCK', 'home', 0, [.2, 'sit', .7, { p: Rt }], ['L1+.3', 'chair', .7, { p: L }], ['L1+1.9', 'meh', .6, { p: L }], ['L2', 'gasp', 1, { p: Rt }], ['L3+1.6', 'peep', .5, { p: .8 }]],
      ['Together together', 'home', 0, [.3, 'coin', .3], ['L1', 'huh', .6, { p: L }], ['L2+.3', 'love', .8]],
    ],
    'monk-paid': [
      ['Nana bit every coin', 'room', 0, [.25, 'whoosh', .6], [.69, 'thud', .9], [.72, 'coins', 1], [1.9, 'bite', 1, { every: .45, n: 4, p: -.3 }], ['L1+.3', 'sigh', .5, { p: -.3 }]],
      ['Nobody moves until it confirms', 'room', 0, [.05, 'gunclick', 1], [.8, 'pending', .8, { every: 1.4 }], ['L1', 'gulp', .6], ['L3', 'tick', .7, { every: 1 }], ['L3+1.2', 'yawn', .5, { p: L }], ['L4+.2', 'sigh', .8, { p: Rt }], ['L4+1.2', 'holster', .8, { p: Rt }]],
      ['rate today\u2019s threats', 'room', 0, [.3, 'knit', .7, { every: 1.1, n: 3, p: L }], ['L1+.2', 'stars', 1], ['L2+.6', 'puff', .8]],
      ['brought your shoe back', 'room', 0, [.1, 'stomp', .8, { p: L }], [.9, 'shoe', 1], ['L1+.3', 'huh', .5, { p: Rt }], ['L2+.6', 'hush', .8]],
      ['Pleasure doing business', 'room', 0, [.3, 'chips', .8], [1.5, 'deal', .6]],
      ['The cards were only lying there', 'dark', 0, [.3, 'cards', .7], [1.6, 'card', .6, { every: 1.3, p: [-.7, .7] }], ['L1', 'heart', .7, { every: 1.05 }], ['L1+.5', 'hold', .7]],
      ['It\u2019s paid. You\u2019re free', 'alley', 0, [.05, 'door', .7], ['L1+.3', 'sigh', .7, { p: L }], ['L2', 'heart', .6, { every: 1.3, p: L }], ['L2+1', 'chips', .2, { p: .8 }]],
      ['never about the money', 'alley', 0, [.4, 'gust', .9], [1.2, 'heel', .4, { every: .7, n: 4, p: [.3, .9] }]],
    ],
    'monk-lamp': [
      ['there was a lamp post', 'street', 0, [.4, 'gust', .9], ['L1+.4', 'shiver', .6], ['L1+2', 'squeak', .25]],
      ['They went out one by one', 'street', 0, [1.2, 'lampoff', 1, { every: 1.55, n: 6, p: [.7, .1] }], [2.6, 'gust', .6]],
      ['going to look up', 'street', 0, [.2, 'heel', .9, { every: .56, p: -.6 }], [.45, 'heel', .7, { every: .62, p: .1 }], [1.8, 'heel', .8, { every: .53, p: .7 }]],
      ['one second when they still might', null, 0, [.6, 'cards', .5], [1, 'hold', 1], [2.8, 'heart', .5, { every: 1.3, n: 3 }], ['L1+.5', 'coin', .6], ['L1+1.4', 'hold', .7]],
      ['somebody did look up', 'street', 0, [.1, 'heel', 1, { every: .4, n: 10, p: [.8, .1], go }], [4.15, 'shine', 1], [4.9, 'heart', .5]],
      ['You don\u2019t have to bet anything', 'home', 0, [.3, 'sit', .6, { p: Rt }], ['L1+.2', 'breathin', .8, { p: L }], ['L1+1.4', 'breathout', .9, { p: L }]],
      ['a flutter, and a maybe', 'dusk', 0, [.3, 'grass', .8], [1, 'rustle', .7], ['L1+.4', 'sparkle', .6]],
    ],
    'monk-slowe': [
      ['therapist was on her way', 'day', 0, [.2, 'bell', .6, { p: Rt }], [1.2, 'slither', .9, { every: 2, p: -.7 }]],
      ['Twenty to ten', 'day', 0, [.3, 'tick', .7, { every: 1, n: 3, p: Rt }], [.6, 'slither', 1, { every: 2, p: -.4 }], [1.7, 'yawn', .6, { p: Rt }]],
      ['A quarter past eleven', 'day', 0, [.2, 'slither', 1, { every: 2 }], ['L1+.4', 'sit', .7]],
      ['is that tea?', 'day', 0, [.3, 'sit', .7, { p: L }], ['L1+2.2', 'clink', 1, { p: L }], ['L2+.3', 'pour', 1, { p: L }], ['L2+2', 'gulp', .5, { p: Rt }]],
      ['Here is how wanting works', 'tide', 0, [0, 'wave', 1, { every: 7.854 }], [2, 'breathin', .6, { every: 7.854 }], [4.6, 'breathout', .8, { every: 7.854 }], ['L2+.3', 'gulp', .5], ['L3+.2', 'bubble', .9]],
      ['There is also another door', 'dusk', 0, [.8, 'creak', 1, { p: Rt }], [2.2, 'bloom', .4, { p: Rt }], ['L1+.6', 'sit', .7, { p: L }], ['L1+2', 'shine', .6]],
    ],
    'monk-landed': [
      ['It snowed all night, on the inside', 'inside', .3, [.2, 'gust', .8], [1.2, 'prism', .5], [2.4, 'shine', .8]],
      ['Did you look up', 'snow', .12, [.4, 'gust', .8], ['L1+.2', 'shiver', .5, { p: .2 }], ['L2+.3', 'shine', .9]],
      ['Come on down', 'snow', 0, [.5, 'patter', 1, { p: Rt }], [1, 'crunch', 1, { n: 2, every: .3 }], [2, 'love', .7], ['L1+1', 'laugh', .6]],
      ['As if somebody had tidied up', 'day', .06, [.2, 'yawn', .8, { p: Rt }], ['L1+.3', 'sweep', .8], ['L2+.5', 'card', .4], ['L2+1.6', 'breathout', .8]],
      ['flower just winked', 'day', .2, [.5, 'flowertalk', 1, { p: .6 }], ['L1+.8', 'bloom', .4], ['L1+3', 'unwind', .5]],
      ['Fresh snow doesn', 'day', 0, [.4, 'crunch', .9, { every: .55, n: 4 }], [2.8, 'shine', .8]],
    ],
    'monk-walk': [
      ['came in under the door', 'home', 0, [.05, 'slither', 1, { p: [.8, .2] }], [.35, 'paper', .6, { p: Rt }], [1.5, 'gasp', .7, { p: L }], ['L1', 'flip', 1], ['L1+.4', 'stamp', .8]],
      ['?|Oh no.', 'home', 0, [.2, 'board', 1, { every: .6, n: 2 }], [1.4, 'hush', .6], ['L1', 'gasp', 1]],
      ['Where\u2019s the harm', 'room', 0, [.1, 'chair', 1], [1.2, 'card', .9], ['L1', 'heart', .8, { every: 1 }], ['L1+.2', 'hold', 1]],
      ['And over. And home', 'tide', 0, [0, 'wave', 1], [.6, 'heart', .7, { every: 1, n: 3 }], ['L1', 'wave', 1.1], ['L1+.1', 'breathin', 1], ['L1+1.1', 'hold', .7], ['L2', 'breathout', 1.1]],
      ['No, thank you', null, 0, [.9, 'putdown', .5], [1.5, 'hush', .7]],
      ['safety catches went click', 'room', 0, [.1, 'click', 1.2, { p: -.7 }], [.4, 'click', 1.2, { p: .7 }], [.7, 'click', 1.2, { p: -.3 }], [1.05, 'gunclick', 1, { p: .3 }], ['L1+.4', 'gulp', .8], ['L2', 'heart', .6, { every: 1.1 }]],
      ['The Duchess blinked', null, 0, [.5, 'tick', 1], [.72, 'tick', .7], ['L1', 'murmur', 1], ['L1+1', 'paper', .7]],
      ['BONGO NIGHT', 'room', 0, [.4, 'paper', 1], ['L1', 'flip', 1], ['L1+.8', 'bongo', .8], ['L2', 'stomp', .8, { p: L }], ['L2+.6', 'bongo', .9]],
      ['I brought a turtle', 'room', 0, [0, 'slam', 1.1], [.25, 'door', .6], ['L1', 'slither', 1, { every: 1.1, n: 3, p: .7 }], ['L2', 'gasp', .7], ['L3+.4', 'love', .8]],
      ['The laundry washes clothes now', 'laundry', 0, [.2, 'splash', .6], [1.2, 'holster', .5], [2, 'cheer', .7], ['L1', 'bongo', 1.1, { every: 1.7 }], ['L1+1.4', 'clap', .9, { every: .6, n: 4 }]],
      ['still get the flutter', 'dusk', 0, [.3, 'heart', .7, { every: 1.2, n: 2 }], ['L1', 'grass', .8, { every: .5, n: 4 }], ['L1+2', 'door', .5], ['L2+.3', 'sparkle', .8]],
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
    'fest-valentine': [
      ['card on the doormat', 'day', 0, [.1, 'flip', .8], [.7, 'paper', .8], [2.6, 'munch', .6], ['L1+.2', 'love', .8], ['L2+.3', 'scribble', .8, { every: .8, n: 3 }]],
      ['Every valentine has been delivered', 'dusk', 0, [.2, 'paper', .7, { every: .6, n: 3 }], [1.6, 'love', .8], ['L1+.3', 'chair', .7], ['L1+1.4', 'stomp', .7]],
    ],
    'fest-spring': [
      ['all knees and noise', 'petals', 0, [.2, 'rustle', .9], [.8, 'hop', .9, { every: .6 }], [1.4, 'peep', .8, { every: 1.3, n: 5, p: .4 }], ['L1+.6', 'flags', 1], ['L2+.3', 'laugh', .5]],
      ['Nobody fell over today', 'petals', 0, [1.4, 'shoe', .9, { every: .45, n: 2 }], [2.2, 'laugh', .6], ['L1+.3', 'rustle', 1], ['L1+.9', 'shine', .8]],
    ],
    'fest-summer': [
      ['too hot to do anything sensible', 'pool', 0, [.3, 'sigh', .8], [1.4, 'splashes', .8], ['L1+.4', 'splash', 1.1], ['L1+.9', 'cheer', .6], ['L2', 'splashes', 1, { every: 1.8 }]],
      ['Everyone is clean', 'pool', 0, [.2, 'splash', 1.1], [1.2, 'drip', .9, { every: .5, n: 4 }], ['L1+.2', 'bell', .6, { p: .6 }], ['L1+1', 'yum', .7]],
    ],
    'fest-autumn': [
      ['pumpkins have been growing', 'leaves', 0, [.3, 'rustle', 1], [1.5, 'creak', .8, { p: L }], [2.4, 'thud', .7], ['L1+.4', 'wobble', .8], ['L2+.6', 'munch', 1, { every: 1.1, n: 2 }]],
      ['sleep inside a pumpkin', 'leaves', 0, [.2, 'gulp', .6], [1, 'snore', .9, { every: 3, p: .4 }], ['L1+.4', 'creak', .7], ['L1+1.4', 'bird', 1]],
    ],
    'fest-winter': [
      ['The nights are long now', 'snow', 0, [.3, 'gust', .8], ['L1+.4', 'lantern', .9, { every: .55, n: 5, p: [-.7, .4] }], ['L2+.2', 'lantern', .8], ['L2+1.2', 'shine', .8]],
      ['Every window is lit', 'snow', 0, [.3, 'lantern', .9, { every: .4, n: 4, p: [.6, -.3] }], ['L1+.2', 'lantern', .8, { every: .25, n: 6 }], ['L2', 'bell', .6], ['L2+.6', 'cheer', .7]],
    ],
  };
  // ---------- finding the entry of a shot ----------
  const ALL = C.ALL = Object.entries(TABLE).flatMap(([film, l]) => l.map(([says, bed, odd, ...cues]) => ({ film, says, bed, odd, cues: cues.map(([when, fx, vol = 1, o = {}]) => { const m = /^L(\d+)(?:\+([\d.]+))?$/.exec(when); return { line: m ? +m[1] : -1, at: m ? +(m[2] || 0) : when, fx, vol, o, many: o.n || (o.every ? Infinity : 1) }; }) })));
  const words = C.words = shot => (shot.cue ? '~' + shot.cue + '|' : '') + (shot.lines || []).map(l => l.text).join('|'), found = new WeakMap();
  C.matches = shot => { const w = words(shot); return ALL.filter(e => w.includes(e.says)); };
  C.of = shot => { if (!shot) return null; if (!found.has(shot)) found.set(shot, C.matches(shot)[0] || null); return found.get(shot); };
  // what an entry plays between two moments of its shot; t: seconds into the shot, line: which line is up, el: seconds into it. state remembers how far each cue has got
  C.due = function (entry, state, t, line, el, still){
    const out = []; if (state.line !== line){ entry.cues.forEach((c, i) => { if (c.line >= 0) state.k[i] = 0; }); state.line = line; }
    entry.cues.forEach((c, i) => {
      if (c.line >= 0 && c.line !== line || still && c.o.go) return; const now = c.line < 0 ? t : el, many = still ? Math.min(c.many, 2) : c.many;
      while ((state.k[i] || 0) < many){ const k = state.k[i] || 0, at = c.at + k * (c.o.every || 0); if (at > now) break; state.k[i] = k + 1; if (now - at < .4) out.push([c.fx, c.vol, Object.assign({}, c.o.r ? { rate: c.o.r } : null, c.o.p ? { pan: at_(c.o.p, k, c.o) } : null)]); } // a page that slept doesn't catch up
    }); return out;
  };
  // several steps on the way from one side to the other each stand where the walker is; one long sound travels by itself
  const at_ = (p, k, o) => !Array.isArray(p) || !o.every ? p : p[0] + (p[1] - p[0]) * Math.min(1, k / Math.max(1, (o.n || 8) - 1));

  // ---------- playing them ----------
  let now = null, state = null, before = null; const M = () => root.ZooMusic, calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  C.frame = function (shot, t, line, el){
    const m = M(); if (!m || !m.bed) return; if (shot !== now){ if (!state) before = m.bedNow(); now = shot; state = { k: [], line: -1 }; const e = C.of(shot); if (e){ m.bed(e.bed); m.odd(e.odd * (calm() ? .4 : 1)); } }
    const e = C.of(shot); if (e) for (const [fx, vol, o] of C.due(e, state, t, line, el, calm())) m.sfx(fx, vol, o);
  };
  C.end = function (){ const m = M(); now = null; state = null; if (m && m.bed){ m.bed(before); m.odd(0); if (root.ZooPlaceSounds) root.ZooPlaceSounds.again(); } before = null; };
  return C;
});
