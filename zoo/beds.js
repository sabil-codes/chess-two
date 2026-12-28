// What a place sounds like when nobody does anything: wind, a room, rain, the sea. Very quiet, under everything else, and made of low sines only
// (ZooTones.wash): no hiss. ZooMusic.bed(name) plays one, zoo/cues.js says which. Also here: how the notes lean behind the odd door.
//   ZooBeds.BEDS[name] = { wash: what is always there (see tones.js), vol, now: [[effect, about every so many seconds, loudness, how far to the sides, steady]] }
//   ZooBeds.make(name)            the loop as numbers        ZooBeds.when(name, i, k)   the k-th time effect i of a bed comes: {t, pan}, always the same
//   ZooBeds.lean(t, strength)     by how many half steps every note is off at second t while things are odd
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(require('./tones.js')); else root.ZooBeds = make(root.ZooTones); })(typeof self !== 'undefined' ? self : this, function (T){
  'use strict';
  const air = (lo, hi, swell, more) => Object.assign({ lo, hi, many: 90, tilt: .5, swell }, more), B = {}, BEDS = B.BEDS = {
    // the zoo and round about
    day:     { wash: air(130, 460, [1, .45]), vol: .05, now: [['bird', 5, .5, .8], ['rustle', 9, .4, .7], ['dove', 17, .4, .6]] },
    dusk:    { wash: air(110, 380, [1, .4]), vol: .05, now: [['cricket', 2.3, .45, .8], ['frog', 11, .35, .7], ['owl', 19, .35, .6]] },
    moon:    { wash: air(100, 340, [1, .5]), vol: .045, now: [['cricket', 2, .4, .9], ['owl', 14, .45, .7], ['shine', 12, .3, .5]] },
    home:    { wash: air(70, 210, null, { hum: [[98, .1]] }), vol: .05, now: [['tick', 1, .2, 0, true], ['board', 13, .3, .6], ['owl', 23, .25, .8]] },
    fire:    { wash: air(70, 240, [2, .3]), vol: .07, now: [['crackle', 1.5, .6, .25], ['board', 17, .25, .5]] },
    storm:   { wash: air(95, 360, [1, .6]), vol: .09, now: [['gust', 4.2, .8, .7]] },
    snow:    { wash: air(90, 280, [1, .5]), vol: .05, now: [['gust', 7, .5, .7]] },
    rain:    { wash: air(190, 640, [1, .12], { many: 150, tilt: .3 }), vol: .11, now: [['drops', .9, .5, .9], ['drip', 3.4, .5, .5]] },
    sea:     { wash: air(85, 400, [1, .85], { many: 130 }), vol: .13, now: [['wave', 8, .5, .4], ['gull', 11, .45, .8]] },
    forest:  { wash: air(120, 420, [1, .4]), vol: .05, now: [['bird', 4, .5, .9], ['rustle', 6, .5, .8], ['frog', 13, .3, .6], ['dove', 15, .4, .7]] },
    glass:   { wash: air(120, 300, null, { hum: [[98, .16], [147, .1]] }), vol: .055, now: [['drip', 2.8, .5, .7], ['bird', 10, .3, .8], ['rustle', 9, .3, .5]] },
    crib:    { wash: air(80, 220, [1, .3]), vol: .04, now: [['lantern', 5, .35, .5], ['creak', 9, .25, .4]] },
    fair:    { wash: air(130, 420, [2, .3]), vol: .06, now: [['murmur', 1.3, .5, .9], ['laugh', 6, .3, .8], ['clap', 7, .35, .7], ['flags', 8, .4, .6]] },
    petals:  { wash: air(130, 460, [1, .45]), vol: .05, now: [['bird', 3.4, .5, .9], ['rustle', 7, .4, .7], ['peep', 8, .25, .8]] },
    pool:    { wash: air(150, 500, [2, .4]), vol: .06, now: [['splashes', 4.6, .45, .8], ['bubble', 3, .4, .7], ['laugh', 8, .3, .7]] },
    leaves:  { wash: air(120, 420, [1, .55]), vol: .06, now: [['rustle', 3, .6, .9], ['gust', 9, .4, .7], ['dove', 14, .35, .6]] },
    // the monkey's story
    room:    { wash: air(55, 230, [1, .2], { hum: [[110, .12]] }), vol: .075, now: [['murmur', 3.4, .55, .8], ['clink', 7, .5, .7], ['neon', 6, .6, .6], ['chip', 5, .3, .5], ['puff', 9, .5, .4]] },
    // the same room with a game going on in it: a pack shuffled, chips played with, dice at the next table
    table:   { wash: air(55, 230, [1, .2], { hum: [[110, .12]] }), vol: .075, now: [['murmur', 3.4, .5, .8], ['chiprun', 5.2, .34, .6], ['slidecard', 3.7, .4, .5], ['riffle', 13, .4, .5], ['dice', 17, .28, .8], ['clink', 9, .4, .7]] },
    alley:   { wash: air(75, 300, [1, .5]), vol: .065, now: [['drip', 3.2, .7, .6], ['neon', 6, .5, .5], ['gust', 12, .4, .8]] },
    street:  { wash: air(80, 300, [1, .5], { hum: [[100, .1]] }), vol: .06, now: [['gust', 9, .45, .8], ['neon', 8, .3, 0], ['heel', 11, .25, .9]] },
    laundry: { wash: air(60, 200, [2, .3]), vol: .07, now: [['washer', 1.56, .4, 0, true], ['bubble', 2.4, .5, .6], ['murmur', 4, .4, .8]] },
    dark:    { wash: { lo: 60, hi: 160, many: 30, tilt: .5, hum: [[73.4, .3], [110, .22]], swell: null }, vol: .05, now: [['shine', 13, .2, .5]] },
    tide:    { wash: air(70, 330, [1, .8], { many: 130, hum: [[110, .06]] }), vol: .12, now: [['wave', 6, .4, .5]] },
    // where the monkey comes from: high up in warm trees, a box on a van, and a very tidy room
    canopy:  { wash: air(120, 420, [1, .5]), vol: .055, now: [['bird', 3.6, .5, .9], ['rustle', 4.4, .5, .8], ['cricket', 6, .3, .9], ['dove', 12, .35, .6]] },
    box:     { wash: air(55, 170, [3, .3], { hum: [[73.4, .3], [98, .14]] }), vol: .09, now: [['board', 4.6, .5, .5], ['creak', 7, .3, .5]] },
    lab:     { wash: air(80, 220, null, { hum: [[98, .22], [196, .05]] }), vol: .055, now: [['tick', 1, .3, .4, true], ['scribble', 7, .3, .7], ['striplight', 13, .3, 0]] },
    // rows of machines that want something back
    machines:{ wash: air(60, 240, [2, .2], { hum: [[98, .14], [147, .07]] }), vol: .075, now: [['spinning', 4.3, .32, .9], ['reelstop', 3.1, .3, .8], ['smallwin', 11, .3, .9], ['payout', 14, .26, .9], ['murmur', 5, .4, .7], ['clink', 8, .4, .6]] },
    // behind the odd door. The deeper, the less it keeps to a rhythm
    odd:     { wash: air(90, 380, [1, .8], { hum: [[73.4, .12], [110.4, .1]] }), vol: .07, now: [['cricket', 2.4, .35, 1], ['flowertalk', 6, .5, .9], ['breathe', 7, .45, .3]] },
    odder:   { wash: air(70, 300, [1, .7], { hum: [[73.4, .2], [110.6, .16], [147.4, .1]] }), vol: .08, now: [['lean', 5, .4, .9], ['bloom', 9, .35, .7], ['trail', 7, .35, 1]] },
    deep:    { wash: { lo: 50, hi: 200, many: 60, tilt: .5, swell: [1, .6], hum: [[73.4, .3], [73.9, .24], [110.1, .2], [146.5, .1]] }, vol: .085, now: [['droop', 7, .4, .7], ['prism', 9, .35, .9], ['breathe', 6, .4, .2]] },
    clocks:  { wash: air(70, 230, [1, .5], { hum: [[98, .16]] }), vol: .06, now: [['oddclock', 3.7, .55, .8], ['tick', 1.31, .3, 1], ['clockvoice', 11, .4, .5]] },
    eyes:    { wash: air(60, 200, [1, .6], { hum: [[82.4, .2], [123.5, .1]] }), vol: .07, now: [['looking', 2.1, .6, 1], ['tick', 1.7, .2, 1]] },
    inside:  { wash: air(100, 330, [1, .6], { hum: [[73.4, .16], [110, .14], [146.8, .1]] }), vol: .06, now: [['shine', 6, .4, .7], ['gust', 7, .4, .8]] },
  };
  const h = (a, b, c) => { let x = Math.imul(a * 73 + b * 151 + c * 31 + 7, 0x9E3779B1); x ^= x >>> 15; x = Math.imul(x, 0x85EBCA6B); x ^= x >>> 13; return (x >>> 0) / 4294967296; }, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  B.NAMES = Object.keys(BEDS); B.has = k => own(BEDS, k); B.make = name => T.wash(BEDS[name].wash, B.NAMES.indexOf(name) + 1);
  B.when = function (name, i, k){ const [, every, , wide = 0, steady] = BEDS[name].now[i], s = B.NAMES.indexOf(name) + 1; return { t: steady ? (k + .5) * every : (k + .12 + .76 * h(s, i, k)) * every, pan: wide * (h(s, i + 50, k) * 2 - 1) }; };
  // two slow waves that never line up: nothing jumps, and it is never more than a half step and a half
  B.lean = (t, k) => k * (Math.sin(t * .43) * .85 + Math.sin(t * 1.07 + 1) * .5);
  return B;
});
