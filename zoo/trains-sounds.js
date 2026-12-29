// What the train journeys sound like: wheels, a kettle, stairs, copper, olives, water, wind over rock. zoo/sounds.js and zoo/beds.js take these in
// among their own (S.make, B.make), so the same rule holds: sines only, soft and low. A line is written as sounds.js says.
(function (root, factory){ const T = factory(); if (typeof module === 'object' && module.exports) module.exports = T; else root.ZooTrainSounds = T; })(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  return {
    sounds: ({ n, run, seq, drop }) => ({
      // the train: two axles over a joint in the rail, a low two-note whistle, steam let go, the brake
      railjoint: (r, d) => [['tom', 0, 98 * d, .06, .2], ['clack', .004, 290 * d, .03, .08], ['tom', .13, 92 * d, .06, .17], ['clack', .134, 270 * d, .03, .06]],
      whistlelow: () => [['flute', 0, n('G3'), .5, .13], ['flute', 0, n('B3'), .5, .09], ['flute', .62, n('G3'), .9, .15], ['flute', .62, n('D4'), .9, .08]],
      steam: () => [['air', 0, 180, 1.1, .5, 620, { a: .08, r: .9, grain: .2 }]],
      trainbrake: (r, d) => [...seq(5, i => [['reed', i * .07, (128 - i * 5) * d, .06, .05]]), ['air', .1, 120, .8, .3, 420, { a: .1, r: .6 }], ['tom', .62, 84, .12, .22]],
      // tea: from high up, so it sings; and glasses that touch
      teapour: r => [...seq(20, i => [drop(i * .05 + r() * .02, 300 + i * 11 + r() * 70, .11, .05)]), ['air', 0, 260, 1, .12, 620, { a: .1, r: .3, grain: .5 }]],
      glasses: (r, d) => [['glass', 0, n('A4') * d, .5, .09], ['glass', .07, n('D5') * d, .5, .06]],
      // the stairs of the Casbah
      ropeup: (r, d) => [...seq(6, i => [['reed', i * .13, (112 + i * 7) * d, .04, .07]]), ...seq(3, i => [['tick', .1 + i * .26, 330 + i * 30, .03, .12]])],
      basketland: (r, d) => [['tom', 0, 150 * d, .08, .24], ...seq(4, i => [['tick', .02 + i * .03, 300 + r() * 120, .02, .09]])],
      windowboard: (r, d) => [['reed', 0, 138 * d, .06, .06], ['clack', .1, 330 * d, .05, .24], ['tom', .1, 170 * d, .06, .16]],
      // the coppersmith: four marks, four notes, all of them round
      copperlow: (r, d) => [['bell', 0, n('E4') * d, .5, .15], ['clack', 0, 420, .03, .13], ['tom', 0, 150, .05, .1]],
      coppermid: (r, d) => [['bell', 0, n('G#4') * d, .45, .13], ['clack', 0, 450, .03, .13], ['tom', 0, 160, .05, .1]],
      copperhigh: (r, d) => [['bell', 0, n('B4') * d, .4, .12], ['clack', 0, 480, .03, .13], ['tom', 0, 170, .05, .1]],
      copperedge: (r, d) => [['bell', 0, n('E5') * d, .36, .1], ['clack', 0, 500, .03, .12], ['tom', 0, 180, .05, .1]],
      farhammer: (r, d) => seq(4, i => [['bell', i * .29 + r() * .02, n(i % 2 ? 'G#4' : 'E4') * d, .2, .05], ['clack', i * .29, 430, .02, .04]]),
      // the olive trees
      combing: r => seq(9, i => [['tick', i * .035 + r() * .012, 300 + r() * 200, .02, .07 + r() * .05], ['snap', i * .035 + .01, 210 + r() * 80, .02, .03]]),
      olive: r => [['tom', 0, 210 + r() * 90, .04, .13], ['tick', .004, 380 + r() * 90, .02, .06]],
      olives: r => seq(14, i => [['tom', r() * .9, 190 + r() * 130, .04, .1], ['tick', r() * .9, 340 + r() * 120, .02, .05]]),
      // the water comb: a pebble taken out or put in, and a channel that runs
      pebble: (r, d) => [['clack', 0, 350 * d, .04, .24], ['tom', .004, 190 * d, .05, .16], drop(.08, 260 * d, .2, .07)],
      channel: r => seq(12, i => [drop(i * .08 + r() * .05, 230 + r() * 190, .1, .06)]),
      gardenfull: () => [...run('glass', 'D4 G4 A4', .16, .6, .08), drop(.1, 300, .14, .07), drop(.34, 360, .1, .07)],
      handclaps: r => seq(2, k => seq(4, i => [['snap', k * .62 + i * .013 + r() * .008, 220 + r() * 60, .03, .09], ['tom', k * .62 + i * .012, 150 + r() * 30, .04, .05]])),
      // the Tassili: a lamp set down, a picture found, one string far away
      lampdown: (r, d) => [['tom', 0, 126 * d, .08, .2], ['glass', .02, n('D4') * d, .5, .06]],
      seen: () => [['choir', 0, n('D3'), 1, .07], ['glass', .08, n('A4'), .9, .07], ['glass', .3, n('D5'), .9, .05]],
      onestring: () => [['bend', 0, n('D4') * .5, 1.7, .12, [0, 2.8, 5, 4.6, 2.8, 0], { bright: .7, wob: [.18, 5], a: .12, r: .5 }]],
      wideair: () => [['air', 0, 90, 1.8, .5, 330, { a: .7, r: 1, move: 3 }]],
      bookleaf: r => seq(5, i => [['tick', i * .05 + r() * .02, 340 + r() * 160, .02, .17]]),
      stork: r => seq(11, i => [['clack', i * .062 - Math.sin(i * .5) * .008, 350 + (i % 2) * 40 + r() * 20, .025, .12 - i * .004]]),
      sheepbell: (r, d) => [['bell', 0, n('A3') * d, .3, .1], ['bell', .22 + r() * .08, n('A3') * d * 1.02, .3, .07]],
    }),
    beds: air => ({
      'trains-wheels':   { wash: air(60, 230, [2, .3], { hum: [[73.4, .2], [98, .1]] }), vol: .08, now: [['railjoint', 1.15, .5, .2, true], ['creak', 9, .22, .6], ['glasses', 11, .28, .3]] },
      'trains-algiers':  { wash: air(95, 420, [1, .6], { many: 120 }), vol: .07, now: [['gull', 7, .4, .9], ['murmur', 4, .4, .8], ['windowboard', 13, .3, .8], ['laugh', 15, .25, .8], ['wave', 11, .25, .6]] },
      'trains-constantine': { wash: air(80, 330, [1, .6]), vol: .07, now: [['farhammer', 5.5, .5, .7], ['gust', 9, .4, .8], ['dove', 12, .4, .7], ['murmur', 7, .3, .8]] },
      'trains-kabylia':  { wash: air(120, 420, [1, .5]), vol: .055, now: [['bird', 4, .45, .9], ['rustle', 5, .5, .8], ['sheepbell', 8, .35, .9], ['laugh', 12, .25, .7]] },
      'trains-timimoun': { wash: air(90, 330, [1, .5]), vol: .055, now: [['channel', 2.6, .4, .5], ['dove', 7, .45, .8], ['rustle', 8, .4, .7], ['handclaps', 17, .25, .7]] },
      'trains-tassili':  { wash: air(70, 280, [1, .75]), vol: .075, now: [['wideair', 7, .5, .8], ['onestring', 12, .4, .7], ['crackle', 3.4, .3, .4]] },
    }),
  };
});
