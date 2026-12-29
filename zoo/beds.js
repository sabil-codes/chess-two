// What a place sounds like when nobody does anything: wind, a room, rain, the sea. Very quiet, under everything else, and made of low sines only
// (ZooTones.wash): no hiss. ZooMusic.bed(name) plays one, zoo/cues.js says which. Also here: how the notes lean behind the odd door.
//   ZooBeds.BEDS[name] = { wash: what is always there (see tones.js), vol, now: [[effect, about every so many seconds, loudness, how far to the sides, steady]] }
//   ZooBeds.make(name)            the loop as numbers        ZooBeds.when(name, i, k)   the k-th time effect i of a bed comes: {t, pan}, always the same
//   ZooBeds.roomOf(bed), taps(room)   which room a place is, and its echoes (music.js, M.room)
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
    kitchenrain: { wash: air(90, 330, [1, .2], { hum: [[98, .08]] }), vol: .06, now: [['drops', 3, .5, .8], ['roofrain', 3.7, .4, .5], ['tick', 1, .16, 0, true]] },
    alleyrain: { wash: air(100, 400, [1, .3]), vol: .07, now: [['roofrain', 2.9, .5, .7], ['drip', 2.6, .5, .8], ['passing', 13, .3, .9]] },
    bay:     { wash: air(80, 330, [1, .25], { hum: [[98, .1]] }), vol: .075, now: [['roofrain', 2.7, .6, .8], ['engine', 3.4, .5, .3], ['drip', 4.1, .5, .7]] },
    falling: { wash: air(90, 330, [2, .55], { hum: [[98, .07]] }), vol: .075, now: [['under', 4.4, .5, .3]] },
    van:     { wash: air(48, 190, [2, .25], { hum: [[65.4, .34], [98, .12]] }), vol: .1, now: [['tires', 5.5, .5, .4], ['bump', 4.7, .45, .4], ['roofrain', 3.1, .5, .5], ['wiper', 2.6, .22, 0, true]] },
    corridor:{ wash: air(70, 200, null, { hum: [[98, .16], [147, .05]] }), vol: .05, now: [['striplight', 11, .3, 0], ['farphone', 23, .4, .9], ['soles', 9, .22, .9], ['slowdoor', 17, .22, .9]] },
    labnight:{ wash: air(60, 170, null, { hum: [[98, .26], [98.6, .16]] }), vol: .055, now: [['fridge', 13, .4, .5], ['tap2', 9, .3, .7], ['asleep', 6.4, .28, .3]] },
    nest:    { wash: air(110, 380, [1, .5]), vol: .055, now: [['leaves', 4.2, .5, .9], ['farbirds', 6.5, .6, .9], ['branch', 11, .35, .6], ['troop', 19, .3, .9]] },
    nestrain:{ wash: air(130, 420, [1, .3]), vol: .07, now: [['leafrain', 2.7, .6, .8], ['farthunder', 17, .5, .5], ['leaves', 7, .35, .9]] },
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
  { const more = typeof module === 'object' && module.exports ? require('./trains-sounds.js') : (typeof self !== 'undefined' ? self : globalThis).ZooTrainSounds; if (more) Object.assign(BEDS, more.beds(air)); } // trains
  { const more = typeof module === 'object' && module.exports ? require('./wild-sounds.js') : (typeof self !== 'undefined' ? self : globalThis).ZooWildSounds; if (more) Object.assign(BEDS, more.beds(air)); } // wild
  B.NAMES = Object.keys(BEDS); B.has = k => own(BEDS, k); B.make = name => T.wash(BEDS[name].wash, B.NAMES.indexOf(name) + 1);
  B.when = function (name, i, k){ const [, every, , wide = 0, steady] = BEDS[name].now[i], s = B.NAMES.indexOf(name) + 1; return { t: steady ? (k + .5) * every : (k + .12 + .76 * h(s, i, k)) * every, pan: wide * (h(s, i + 50, k) * 2 - 1) }; };
  // ---------- rooms ----------
  // What a room gives back. taps(name): a few hundred small echoes [[seconds later, how loud], ...], early ones first, always the same; all of them together as
  // loud as what went in. secs: until it is gone; first: how far the nearest wall is; dull: how high it still answers; wet: how much of it is heard
  B.ROOMS = {
    box:    { secs: .14, first: .002, many: 60, dull: 480, wet: .42 },   // a crate, his own breath in it
    van:    { secs: .24, first: .004, many: 90, dull: 520, wet: .3 },
    lab:    { secs: .75, first: .009, many: 280, dull: 1100, wet: .3 },  // tiles
    hall:   { secs: 1.7, first: .02, many: 420, dull: 850, wet: .36 },
    room:   { secs: .4, first: .007, many: 150, dull: 650, wet: .14 },
    street: { secs: 1.2, first: .07, many: 60, dull: 560, wet: .16 },
    trees:  { secs: 1.5, first: .045, many: 320, dull: 480, wet: .2 },
    wide:   { secs: 2.6, first: .03, many: 520, dull: 620, wet: .38 },   // the inside of a head
  };
  const IN = { box: 'box', van: 'van', lab: 'lab', labnight: 'lab', corridor: 'hall', canopy: 'trees', nest: 'trees', nestrain: 'trees', forest: 'trees', room: 'room', table: 'room', laundry: 'room', home: 'room', fire: 'room', alley: 'street', street: 'street', snow: 'trees', kitchenrain: 'room', alleyrain: 'street', bay: 'hall', falling: 'trees', odd: 'trees', odder: 'wide', deep: 'wide', clocks: 'wide', eyes: 'lab', inside: 'wide', machines: 'hall', dark: 'wide' };
  B.roomOf = bed => own(IN, bed) ? IN[bed] : null;
  B.taps = function (name, side = 0){
    const r = B.ROOMS[name], s = Object.keys(B.ROOMS).indexOf(name) * 7 + side * 3 + 1, out = []; let sum = 0;
    for (let k = 0; k < r.many; k++){ const u = (k + h(s, k, 1)) / r.many, t = r.first + (r.secs - r.first) * Math.pow(u, 1.35), v = Math.pow(10, -2.4 * t / r.secs) * (.55 + .45 * h(s, k, 2)) * (h(s, k, 3) < .5 ? -1 : 1); out.push([t, v]); sum += v * v; }
    return out.map(([t, v]) => [t, v / Math.sqrt(sum)]);
  };
  // two slow waves that never line up: nothing jumps, and it is never more than a half step and a half
  B.lean = (t, k) => k * (Math.sin(t * .43) * .85 + Math.sin(t * 1.07 + 1) * .5);
  return B;
});
