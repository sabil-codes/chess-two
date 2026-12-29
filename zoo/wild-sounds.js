// What the mountain sounds like: wire that gives way, a pen, bark with somebody small inside it, a rope, bronze. zoo/sounds.js and zoo/beds.js take these in
// among their own, and zoo/voices.js the voices of the twelve kinds. The same rule holds as everywhere: sines only, soft and low.
(function (root, factory){ const T = factory(); if (typeof module === 'object' && module.exports) module.exports = T; else root.ZooWildSounds = T; })(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  return {
    sounds: ({ n, run, seq, drop }) => ({
      // the wire: a strand that comes off sings once and is quiet; one that is held down only creaks
      wireoff: (r, d) => [['string', 0, n('D3') * d, .5, .16], ['bell', .03, n('A3') * d, .4, .07], ...seq(4, i => [['tick', .05 + i * .045, 420 - i * 40 + r() * 40, .02, .1 - i * .018]]), ['tom', .24, 130, .07, .14]],
      creakwire: (r, d) => seq(4, i => [['reed', i * .06, (132 + i * 9) * d, .05, .055], ['tick', i * .06 + .02, 300 + r() * 80, .02, .05]]),
      postout: (r, d) => [['reed', 0, 104 * d, .16, .06], ['tom', .14, 92 * d, .16, .3], ['tom', .2, 140 * d, .08, .16], ...seq(7, i => [['tick', .22 + i * .04 + r() * .02, 220 + r() * 160, .02, .09]])],
      // the quill, and a leaf of the ledger that is being filled
      strikeout: r => [...seq(9, i => [['tick', i * .022, 250 + i * 12 + r() * 60, .02, .1]]), ['clack', .21, 300, .04, .2], ['glass', .23, n('A4'), .5, .05]],
      // coming nearer
      softstep: (r, d) => [['tom', 0, 118 * d, .05, .1], ['tick', .02, 240 + r() * 60, .02, .035]],
      earturn: () => [['ep', 0, n('A4'), .12, .07], ['ep', .1, n('D5'), .14, .05]],
      startled: r => [...seq(4, i => [['tom', i * .055, 150 + r() * 40, .04, .13]]), ['air', 0, 180, .3, .14, 420, { a: .02, r: .2 }]],
      peepstep: r => [['tick', 0, 380 + r() * 60, .02, .06], ['ep', .05, n('E5') * (.94 + r() * .05), .05, .06], ['tom', 0, 190, .03, .05]],
      // the nuthatch: from the wood itself, a hill away, two trees away, and out in the open. Two notes, the second drawn out
      tsiitfar: () => [['flute', 0, n('E5'), .09, .046], ['flute', .13, n('F#5'), .2, .05]],
      tsiitmid: () => [['flute', 0, n('E5'), .09, .06], ['flute', .13, n('F#5'), .22, .066], ['tick', .4, 260, .02, .05]],
      tsiitnear: () => [['flute', 0, n('E5'), .1, .09], ['flute', .13, n('F#5'), .24, .1], ['tick', .42, 260, .02, .1], ['tick', .5, 280, .02, .1]],
      tsiit: () => [...seq(3, i => [['flute', i * .3, n('E5'), .09, .09], ['flute', i * .3 + .12, n('F#5'), .15, .1]]), ['glass', .86, n('B4'), .4, .05]],
      unroll: r => seq(8, i => [['tick', i * .05 + r() * .02, 210 + r() * 90, .02, .1], ['tom', i * .05, 160, .03, .05]]),
      // everybody pulls: a frame drum, a breath, the rope; and what came down
      drumone: (r, d) => [['tom', 0, 104 * d, .16, .22], ['snap', .004, 190, .03, .06]],
      heave: (r, d) => [['oh', 0, 128 * d, .22, .13], ['oh', .015, 190 * d, .2, .08], ['eh', .03, 238 * d, .18, .05], ['tom', .02, 98, .12, .2]],
      creakbig: (r, d) => [...seq(9, i => [['reed', i * .13, (74 + i * 4) * d, .11, .07]]), ...seq(5, i => [['tick', .1 + i * .25, 250 + r() * 90, .02, .12]])],
      clang: (r, d) => [['tom', 0, 66 * d, .3, .4], ['bell', 0, n('E3') * d, 1.4, .2], ['bell', .01, n('B3') * 1.02 * d, 1.1, .1], ['bell', .02, n('A#4') * .99 * d, .6, .04], ['tom', .3, 82, .14, .16], ['tom', .52, 90, .1, .09], ...seq(8, i => [['tick', .16 + r() * .6, 200 + r() * 200, .02, .07]])],
      // the films
      loudspeaker: r => seq(6, i => [['reed', i * .17 + r() * .03, 172 + (i % 3) * 14 + r() * 12, .11, .06]]),
      boots: (r, d) => seq(4, i => [['tom', i * .31, (i % 2 ? 92 : 98) * d, .06, .2], ['clack', i * .31 + .012, 260 + r() * 30, .02, .07]]),
      farplanes: () => [['bend', 0, 73, 3, .12, [0, .5, .6, 0, -2], { bright: .5, wob: [.12, 9], a: .8, r: 1.2 }], ['bend', .2, 78, 2.8, .08, [0, .4, .5, 0, -2], { bright: .4, wob: [.14, 11], a: .8, r: 1.2 }]],
      farboom: (r, d) => [['tom', 0, 52 * d, .4, .3], ['air', .05, 60, 1.3, .4, 190, { a: .05, r: 1.1 }]],
      burning: r => [['air', 0, 80, 1.6, .5, 300, { a: .4, r: .8, move: 3, grain: .3 }], ...seq(9, i => [['tick', r() * 1.5, 200 + r() * 260, .02, .1]])],
      eaglecall: () => [['bend', 0, n('D5'), .34, .07, [0, 1, -3], { bright: .5, a: .03, r: .12 }], ['bend', .42, n('C#5'), .3, .06, [0, .6, -3], { bright: .5, a: .03, r: .12 }], ['bend', .8, n('C5'), .4, .05, [0, .4, -4], { bright: .5, a: .03, r: .2 }]],
      // the plates on the shelf heard him first
      plates: r => [['bend', 0, 58, 1.5, .1, [0, 1, 1, -1], { bright: .3, a: .4, r: .6 }], ...seq(20, i => [['glass', .1 + i * .06 + r() * .02, n(['A4', 'B4', 'D5', 'G4'][i % 4]) * (.99 + r() * .02), .09, .026]])],
      izem: () => [['bend', 0, 82, 1.5, .24, [-2, 2, 3, 0, -4], { bright: .9, wob: [.3, 21], a: .12, r: .5 }], ['bend', .02, 123, 1.3, .1, [-2, 2, 3, 0, -4], { bright: .7, wob: [.3, 23], a: .12, r: .5 }]],
      izemfar: () => [['bend', 0, 80, 1.8, .11, [-2, 2, 2, 0, -4], { bright: .5, wob: [.2, 19], a: .4, r: .9 }], ['air', .1, 70, 1.8, .2, 220, { a: .6, r: 1 }]],
      // the ululation of the women, kept low: a trill on two neighbouring notes, once, and once more from somewhere else
      youyous: r => seq(26, i => [['eh', i * .062, n(i % 2 ? 'D4' : 'E4') * (.995 + r() * .01), .055, .09 * Math.sin((i + 1) / 27 * Math.PI)]]),
      oldbus: r => [...seq(12, i => [['tom', i * .13 + r() * .015, 74 + (i % 2) * 7, .07, .13]]), ['air', 0, 70, 1.7, .25, 210, { a: .2, r: .6 }], ['reed', 1.1, 146, .16, .04]],
    }),
    beds: air => ({
      'wild-day':   { wash: air(120, 430, [1, .55]), vol: .055, now: [['bird', 4.4, .45, .9], ['rustle', 5, .5, .8], ['drip', 3.1, .3, .4], ['sheepbell', 11, .25, .9], ['tsiitfar', 14, .8, .9]] },
      'wild-night': { wash: air(90, 330, [1, .5]), vol: .05, now: [['cricket', 2.2, .42, .9], ['owl', 13, .4, .8], ['crackle', 2.6, .25, .3], ['frog', 9, .3, .8]] },
      'wild-camp':  { wash: air(80, 300, [1, .7]), vol: .06, now: [['gust', 6, .5, .8], ['creakwire', 7, .4, .8]] },
      'wild-burnt': { wash: air(60, 240, [2, .5]), vol: .08, now: [['burning', 3.4, .5, .7], ['crackle', 1.7, .4, .8]] },
    }),
    // hello, happy and need for each of the twelve, as zoo/voices.js reads them. After how each one really sounds, brought down and made small
    voices: {
      porcupine: { lo: 210, hi: 400, size: 1.3, tilt: 1, rough: [.35, 22], says: 'a dry rattle and a grunt', hello: [['k', 0, 300, .04, .5], ['k', .06, 330, .04, .55], ['k', .12, 300, .04, .5], ['k', .18, 340, .04, .55], [.26, .16, [0, 1, -1], 'mu', 1]], happy: [['k', 0, 320, .04, .5], ['k', .05, 340, .04, .5], ['k', .1, 320, .04, .5], [.17, .12, [0, 2], 'mu', .9], ['k', .32, 340, .04, .5], ['k', .37, 320, .04, .5], [.44, .18, [2, 3, 0], 'uo', 1]], need: [[0, .3, [1, 1, -2], 'num', 1], ['k', .34, 280, .05, .5], ['k', .42, 260, .05, .5], [.5, .28, [0, -4], 'um', .8]] },
      wolf: { lo: 250, hi: 470, size: 1.1, tilt: 1.2, says: 'a howl with a yip on the end', hello: [[0, .42, [-3, 0, 2, 2], 'uo', 1, { wob: [.2, 5] }], [.48, .1, [3, 1], 'oa', .8]], happy: [[0, .09, [1, 3], 'oa', .85], [.13, .09, [1, 3], 'oa', .9], [.28, .4, [0, 3, 4, 1], 'uou', 1, { wob: [.25, 6] }]], need: [[0, .6, [2, 3, 0, -4], 'uou', 1, { wob: [.3, 5] }], [.7, .2, [0, -4], 'u', .7]] },
      macaque: { lo: 290, hi: 500, size: 1.3, tilt: .9, says: 'a soft coo, then teeth: tk-tk-tk', hello: [[0, .22, [0, 3, 1], 'ou', 1], ['k', .28, 480, .03, .45], ['k', .34, 480, .03, .45], ['k', .4, 480, .03, .45]], happy: [['k', 0, 470, .03, .45], ['k', .06, 490, .03, .45], ['k', .12, 470, .03, .45], ['k', .18, 490, .03, .45], [.26, .16, [1, 4], 'ou', .9], [.46, .2, [4, 3, 0], 'oau', 1]], need: [[0, .34, [3, 3, -1], 'ao', 1, { shake: [.3, 12] }], [.44, .3, [0, -1, -5], 'ou', .8]] },
      hyena: { lo: 160, hi: 340, size: 1, tilt: .9, rough: [.25, 18], says: 'hardly anything: a low, shy hoo', hello: [['p', 0, .1, 380, .4], [.12, .36, [-1, 1, 0], 'mu', 1, { soft: .08 }]], happy: [[0, .26, [0, 1, 0], 'mum', .85, { rough: [.4, 16], soft: .06 }], [.34, .34, [1, 3, 0], 'mou', 1, { rough: [.3, 16], soft: .06 }]], need: [[0, .5, [2, 2, -1, -3], 'uom', 1, { soft: .06 }], ['p', .58, .16, 340, .4]] },
      partridge: { lo: 340, hi: 700, size: 1.4, tilt: .9, says: 'kutchuk, kutchuk, chuk', hello: [['k', 0, 420, .04, .5], [.05, .1, [0, 2, 0], 'uA', 1], ['k', .22, 420, .04, .5], [.27, .1, [0, 2, 0], 'uA', .9]], happy: [['k', 0, 430, .04, .45], [.05, .08, [0, 2], 'uA', .85], ['k', .17, 430, .04, .45], [.22, .08, [1, 3], 'uA', .9], ['k', .34, 430, .04, .45], [.39, .08, [1, 3], 'uA', .95], [.52, .2, [3, 2, 0], 'Au', 1]], need: [[0, .24, [2, 1, -2], 'eu', 1], [.34, .24, [0, -1, -5], 'eu', .8]], chick: { says: 'peep-ip, peep-ip', hi: 690, size: 1.5, tilt: 1.6, hello: [[0, .1, [-2, 1], 'ui', 1], [.13, .07, [0, -2], 'i', .8], [.27, .12, [-1, 2, 0], 'ui', 1]], happy: [[0, .08, [0, 2], 'ui', .9], [.11, .07, [1, 0], 'i', .8], [.22, .08, [1, 3], 'ui', 1], [.33, .07, [2, 0], 'i', .8], [.44, .14, [0, 2, -1], 'ui', 1]], need: [[0, .2, [1, 1, -3], 'iu', 1], [.28, .2, [0, 0, -4], 'iu', .9], [.56, .22, [-1, -5], 'iu', .8]] } },
      nuthatch: { lo: 560, hi: 700, size: 1.6, tilt: 1.7, says: 'tsiit', hello: [[0, .08, [0, 1], 'i', .8], [.11, .24, [2, 2, 1], 'i', 1]], happy: [[0, .06, [0, 1], 'i', .8], [.09, .12, [2, 1], 'i', 1], [.27, .06, [0, 1], 'i', .8], [.36, .12, [2, 1], 'i', 1], [.54, .06, [1, 2], 'i', .8], [.63, .16, [3, 1], 'i', 1]], need: [[0, .22, [2, 1, -2], 'iu', 1], [.32, .24, [0, -4], 'iu', .8]] },
      eagle: { lo: 400, hi: 600, size: 1.2, tilt: 1, says: 'a thin kyew, for so large a bird', hello: [[0, .22, [3, 3, -1], 'ieu', 1]], happy: [[0, .14, [3, 0], 'iu', .85], [.2, .14, [4, 1], 'iu', .95], [.4, .28, [5, 4, 0], 'ieu', 1]], need: [[0, .32, [3, 2, -2], 'ieu', 1], [.42, .3, [1, 0, -4], 'ieu', .8]] },
      gazelle: { lo: 300, hi: 480, size: 1.2, tilt: 1, rough: [.2, 24], says: 'a small sneeze of alarm: fffp', hello: [['p', 0, .09, 560, .7], [.11, .22, [0, 1, -1], 'nu', 1]], happy: [['p', 0, .06, 560, .55], [.08, .1, [0, 2], 'nu', .85], ['p', .24, .06, 600, .55], [.32, .24, [2, 3, 0], 'neu', 1]], need: [['p', 0, .1, 520, .7], [.14, .36, [2, 1, -3], 'neu', 1, { shake: [.3, 10] }]] },
      cheetah: { lo: 340, hi: 560, size: 1.2, tilt: 1.2, says: 'she chirps. Nobody expects it', hello: [[0, .09, [0, 3], 'iA', .95], [.16, .1, [1, 3, 0], 'iA', 1]], happy: [[0, .4, [-5, -4, -5], 'mum', .85, { rough: [.6, 24] }], [.46, .09, [1, 3], 'iA', .95], [.6, .12, [2, 4, 1], 'iA', 1]], need: [[0, .3, [2, 2, -2], 'iau', 1], [.4, .3, [0, -5], 'iu', .8]] },
      genet: { lo: 380, hi: 560, size: 1.35, tilt: 1.4, rough: [.2, 30], says: 'huff-huff-huff, and a tiny mew', hello: [['p', 0, .05, 480, .55], ['p', .08, .05, 480, .55], ['p', .16, .05, 480, .55], [.24, .18, [0, 2, 0], 'mi', 1]], happy: [[0, .34, [-2, -1, -2], 'mu', .85, { shake: [.6, 20] }], [.4, .12, [2, 3], 'mi', .95], [.56, .16, [3, 1], 'iu', 1]], need: [[0, .3, [2, 1, -3], 'miu', 1], [.4, .26, [0, -5], 'iu', .8]] },
      boar: { lo: 150, hi: 380, size: 1.1, tilt: .6, rough: [.55, 27], says: 'grumf', hello: [[0, .14, [0, -1], 'n', .9], [.18, .18, [1, 2, -1], 'nu', 1]], happy: [[0, .08, [0, 1], 'n', .85], [.1, .08, [1, 0], 'n', .85], [.2, .08, [0, 1], 'n', .9], [.32, .1, [1, 0], 'n', .9], [.46, .24, [2, 3, -1], 'nou', 1]], need: [[0, .36, [4, 5, 2, -1], 'uie', 1, { rough: [.15, 24] }], [.46, .18, [0, -4], 'n', .8]] },
      stag: { lo: 120, hi: 460, size: .85, tilt: .6, rough: [.3, 20], says: 'a long bell across the valley', hello: [[0, .55, [-3, 1, 2, -1], 'oao', 1, { soft: .06 }]], happy: [[0, .2, [0, 1], 'mo', .85], [.26, .5, [0, 4, 3, -1], 'oaou', 1, { soft: .05 }]], need: [[0, .6, [2, 3, 0, -4], 'aou', 1, { soft: .06 }]], chick: { says: 'a thin eep', hi: 520, size: 1.35, tilt: 1.3, rough: null, hello: [[0, .18, [-1, 1, -1], 'ie', 1]], happy: [[0, .1, [0, 2], 'ie', .85], [.16, .1, [1, 3], 'ie', .9], [.34, .16, [3, 1], 'ie', 1]], need: [[0, .28, [2, 2, -2], 'ieA', 1], [.38, .28, [1, 0, -4], 'ie', .85]] } },
    },
  };
});
