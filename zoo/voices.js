// The animals' voices: a hello, a happy sound and a "please help me" for every kind, at every age, made here from numbers.
//   ZooVoice.play(animal, 'hello' | 'happy' | 'need')   safe at any time: before the first tap, with sound off or the page hidden it does nothing.
//                          animal: one from the zoo ({genes, stage, id}), or a kind's id ('otter'). True when it was heard
//   ZooVoice.tap(animal)   hello, or the need sound when it needs something; ZooVoice.greet(animal) is the same, but not if it has only just spoken
//   ZooVoice.render(genes, stage, kind, take)   the sound itself as numbers (Float32Array at ZooVoice.RATE), for tests and samples
// How one is made: every syllable is a stack of soft sine tones over a gliding note, and a mouth shape decides which of them are strong, as in a
// real throat. A few have a low puff of breath (a snort, a chuff) or a soft knock (a cluck). Everything stays low, round and short: no note above
// about 900 Hz, little over 2 kHz, no long upward slides, every sound equally loud. Babies are higher and quicker, teens crack, grown-ups are lower.
(function (root, make){ const V = make(root); if (typeof module === 'object' && module.exports) module.exports = V; else root.ZooVoice = V; })(typeof self !== 'undefined' ? self : this, function (root){
  'use strict';
  const V = {}, RATE = V.RATE = 22050, TAU = Math.PI * 2, KINDS = V.KINDS = ['hello', 'happy', 'need'], TAKES = 3;

  // mouth shapes: [where the throat rings, how wide, how strong] three times. m is a closed mouth, n a nose or a bill
  const MOUTH = {
    u: [[330, 90, 1], [760, 110, 0.35], [2200, 200, 0.03]], o: [[460, 100, 1], [880, 120, 0.55], [2300, 200, 0.04]], a: [[720, 130, 1], [1180, 150, 0.7], [2400, 220, 0.12]],
    A: [[640, 130, 1], [1500, 180, 0.75], [2400, 220, 0.16]], e: [[480, 110, 1], [1600, 200, 0.6], [2300, 220, 0.16]], i: [[330, 90, 1], [1750, 220, 0.45], [2400, 240, 0.12]],
    m: [[300, 110, 0.75], [850, 170, 0.2], [2100, 240, 0.02]], n: [[560, 140, 0.8], [1080, 170, 0.9], [1800, 240, 0.3]],
  };
  // One kind of animal. lo, hi: the grown-up's and the baby's note in Hz; size: throat (1 is a person's; small animals more).
  // rough: [how much, times a second] a growl; shake: the same but smooth, a bleat; wob: [semitones, times a second]; tilt: higher is rounder.
  // hello, happy, need: syllables [starts at, lasts, [the note's path in semitones], mouth shapes in turn, loudness, {changes}],
  // knocks ['k', at, Hz, lasts, loudness] and puffs ['p', at, lasts, Hz, loudness]. Seconds, for a grown-up.
  // chick: what the little one says when it says something else entirely.
  const peeps = { says: 'peep, peep', hi: 760, size: 1.5, tilt: 1.6, hello: [[0, .13, [-3, 1, -1], 'ui', 1], [.2, .15, [-2, 2, -1], 'ui', 1]], happy: [[0, .09, [0, 2, 0], 'ui', .9], [.13, .09, [0, 2, 0], 'ui', 1], [.26, .09, [1, 3, 1], 'ui', 1], [.4, .15, [0, 1, -2], 'uiu', .9]], need: [[0, .24, [0, 1, -4], 'iu', 1], [.36, .3, [-1, 0, -6], 'iu', .85]] };
  const SOUND = V.SOUND = {
    monkey: { lo: 300, hi: 480, size: 1.25, says: 'ooh-ooh, ah-ah', hello: [[0, .16, [-2, 1, 0], 'u', .9], [.23, .2, [0, 3, 1], 'uo', 1]], happy: [[0, .1, [0, 1], 'u', .8], [.14, .1, [2, 3], 'a', .9], [.28, .1, [0, 1], 'u', .8], [.42, .1, [3, 4], 'a', 1], [.55, .16, [4, 3, 1], 'a', .9]], need: [[0, .5, [3, 3, 0, -3], 'ou', 1, { wob: [.35, 6] }], [.62, .3, [0, -1, -4], 'u', .75]] },
    otter: { lo: 480, hi: 640, size: 1.45, tilt: 1.4, says: 'squeaky wee-ah', hello: [[0, .12, [-1, 2], 'ui', .9], [.17, .2, [3, 1, -2], 'ia', 1]], happy: [[0, .07, [0, 2], 'e', .8], [.1, .07, [1, 3], 'e', .9], [.2, .07, [0, 2], 'e', .9], [.3, .07, [2, 4], 'e', 1], [.4, .18, [4, 2, -1], 'ea', .9]], need: [[0, .36, [1, 2, 0, -4], 'iea', 1, { wob: [.4, 7] }], [.48, .32, [0, 0, -5], 'ie', .8]] },
    hippo: { lo: 105, hi: 200, size: .8, tilt: .7, rough: [.3, 24], says: 'a wheezy honk and hu-hu-hu', hello: [[0, .3, [4, 5, 2], 'on', 1], [.38, .12, [0, -1], 'o', .8], [.54, .12, [-1, -2], 'o', .7]], happy: [[0, .12, [1, 0], 'o', .8], [.16, .12, [1, 0], 'o', .9], [.32, .12, [2, 1], 'o', 1], [.48, .12, [1, 0], 'o', .9], [.64, .22, [3, 1, -2], 'ou', .9]], need: [[0, .6, [4, 4, 1, -3], 'nom', 1], ['p', .68, .28, 330, .35]] },
    duck: { lo: 230, hi: 700, size: 1.35, tilt: .45, rough: [.45, 42], says: 'quack-ack-ack', hello: [[0, .16, [2, 3, 0], 'nAn', 1], [.23, .14, [1, 1, -1], 'nA', .85]], happy: [[0, .15, [4, 4, 1], 'nA', 1], [.2, .11, [2, 0], 'nA', .9], [.35, .1, [1, -1], 'nA', .8], [.49, .1, [0, -2], 'nA', .7]], need: [[0, .34, [3, 3, 0, -3], 'nAn', 1], [.46, .28, [0, -1, -5], 'nAn', .75]], chick: Object.assign({ rough: null }, peeps, { hi: 700 }) },
    bear: { lo: 120, hi: 270, size: .9, tilt: .8, rough: [.35, 26], says: 'a humming mrrr', hello: [[0, .42, [-1, 1, 1, -2], 'moam', 1]], happy: [[0, .2, [0, 1, 0], 'mum', .85, { rough: [.5, 28] }], [.23, .2, [1, 2, 1], 'mum', .95, { rough: [.5, 28] }], [.46, .34, [1, 1, -2], 'moum', 1, { rough: [.5, 28] }]], need: [[0, .62, [2, 3, 2, -3], 'maoum', 1, { rough: [.15, 22] }]] },
    redpanda: { lo: 420, hi: 600, size: 1.4, tilt: 1.1, says: 'a twittering huff-quack', hello: [[0, .08, [0, 1], 'e', .8], [.12, .08, [1, 2], 'e', .9], [.24, .18, [2, 1, -2], 'eA', 1]], happy: [[0, .07, [1, 2], 'e', .8], [.1, .07, [2, 1], 'i', .9], [.2, .07, [2, 3], 'e', .9], [.3, .07, [3, 2], 'i', 1], [.4, .07, [2, 1], 'e', .9], [.5, .14, [2, 0, -2], 'eu', .8]], need: [[0, .4, [1, 1, -1, -4], 'eAu', 1, { shake: [.3, 11] }], [.52, .24, [-1, -5], 'eu', .75]] },
    penguin: { lo: 260, hi: 680, size: 1.15, tilt: .55, rough: [.35, 34], says: 'a small bray, ah-haa', hello: [[0, .13, [-2, 0], 'o', .75], [.17, .32, [2, 3, 2, 0], 'nan', 1]], happy: [[0, .09, [-1, 0], 'o', .7], [.13, .17, [2, 3, 1], 'na', 1], [.36, .09, [-1, 0], 'o', .7], [.49, .26, [3, 4, 3, 0], 'na', 1]], need: [[0, .55, [2, 2, 0, -4], 'nano', 1], [.65, .2, [-2, -5], 'o', .6]], chick: Object.assign({ rough: null }, peeps, { hi: 610, hello: [[0, .28, [-1, 1, 0, 1, -1], 'ui', 1, { wob: [.6, 11] }]], happy: [[0, .16, [0, 1, 0], 'ui', .9, { wob: [.6, 12] }], [.22, .3, [2, 3, 2, 0], 'uiu', 1, { wob: [.7, 12] }]] }) },
    fennec: { lo: 520, hi: 680, size: 1.5, tilt: 1.5, says: 'yip, and a purry eeh-hee', hello: [[0, .09, [0, 2, 0], 'e', .9], [.15, .15, [1, 3, -1], 'eA', 1]], happy: [[0, .34, [0, 2, 3, 3], 'i', .85, { shake: [.55, 15] }], [.4, .24, [3, 2, -1], 'ia', .95, { shake: [.4, 14] }]], need: [[0, .26, [2, 1, -3], 'iu', 1], [.36, .2, [0, -4], 'iu', .8], [.64, .24, [-1, -5], 'iu', .7]] },
    bunny: { lo: 330, hi: 520, size: 1.5, tilt: 1.3, says: 'soft nose honks, tiny tooth-purrs', hello: [[0, .08, [0, 1], 'n', .9], [.13, .1, [1, 0], 'nu', 1]], happy: [['k', 0, 420, .05, .5], ['k', .07, 440, .05, .55], ['k', .14, 420, .05, .6], [.2, .11, [0, 2], 'nu', .9], ['k', .36, 440, .05, .55], ['k', .43, 420, .05, .55], [.5, .15, [2, 0], 'nu', 1]], need: [['k', 0, 150, .1, .8], ['k', .18, 150, .1, .8], [.36, .34, [2, 1, -4], 'iu', 1]] },
    hedgehog: { lo: 380, hi: 560, size: 1.5, tilt: 1.2, says: 'snuffle, snuffle, pip', hello: [['p', 0, .1, 620, .8], ['p', .14, .1, 700, .8], [.29, .12, [0, 2, 0], 'u', 1]], happy: [[0, .3, [0, 1, 0], 'mu', .9, { shake: [.6, 19] }], ['p', .33, .08, 700, .7], [.44, .1, [1, 3], 'u', .9], [.58, .14, [3, 1], 'u', 1]], need: [['p', 0, .14, 560, .7], [.18, .28, [1, 1, -4], 'iu', 1], [.56, .24, [-1, -5], 'iu', .75]] },
    koala: { lo: 130, hi: 380, size: 1, tilt: .7, rough: [.45, 25], says: 'a sleepy snore, hrr-oo', hello: [[0, .26, [0, 1, 0], 'mo', .85], [.33, .28, [4, 3, 0], 'ou', 1, { rough: [.1, 25] }]], happy: [[0, .18, [1, 2], 'mo', .8], [.21, .16, [5, 4], 'u', .9, { rough: null }], [.42, .18, [1, 2], 'mo', .85], [.63, .24, [5, 5, 2], 'ou', 1, { rough: null }]], need: [[0, .6, [5, 5, 2, -2], 'aou', 1, { rough: [.12, 14] }]] },
    capybara: { lo: 270, hi: 480, size: 1.1, tilt: 1.1, says: 'calm clucks and a purr', hello: [['k', 0, 330, .06, .6], ['k', .09, 350, .06, .6], [.18, .26, [0, 2, 0], 'uo', 1]], happy: [[0, .5, [0, 1, 1, 0], 'mu', 1, { shake: [.65, 17] }], ['k', .54, 350, .06, .55], ['k', .62, 380, .06, .6]], need: [[0, .3, [1, 3, -1], 'ui', 1], [.42, .32, [1, 1, -4], 'iu', .85]] },
    axolotl: { lo: 420, hi: 560, size: 1.3, tilt: 2, says: 'bubbles: bloop, blip', hello: [[0, .08, [-5, 0], 'u', .9], [.15, .11, [-3, 2], 'u', 1]], happy: [[0, .07, [-4, 1], 'u', .8], [.11, .07, [-2, 3], 'u', .9], [.22, .07, [-5, 0], 'u', .9], [.33, .07, [-1, 4], 'u', 1], [.45, .14, [3, 1, 0], 'uo', .8]], need: [[0, .16, [1, -4], 'ou', 1], [.26, .16, [0, -5], 'ou', .85], [.52, .22, [-2, -7], 'ou', .75]] },
    sloth: { lo: 260, hi: 420, size: 1.2, tilt: 1.3, says: 'one very slow aaah', hello: [[0, .8, [-1, 1, 1, 0, -2], 'uaao', 1, { soft: .16 }]], happy: [[0, .55, [0, 2, 1], 'mae', .9, { soft: .14 }], [.66, .45, [3, 2, 0], 'eam', 1, { soft: .1 }]], need: [[0, .9, [2, 2, 0, -2, -4], 'eaou', 1, { soft: .14, wob: [.25, 4] }]] },
    owl: { lo: 330, hi: 640, size: 1, tilt: 2.4, says: 'hoo, hoo-hoo', hello: [[0, .2, [0, .6, 0], 'u', .85], [.32, .3, [0, 1, 0, -1], 'u', 1]], happy: [[0, .12, [0, .5], 'u', .8], [.18, .12, [1, 1.5], 'u', .9], [.36, .12, [2, 2.5], 'u', .9], [.54, .3, [1, 1.5, -1], 'u', 1, { shake: [.4, 12] }]], need: [[0, .4, [0, 0, -2], 'u', 1], [.55, .45, [-2, -2, -5], 'u', .85, { wob: [.3, 5] }]], chick: Object.assign({}, peeps, { hi: 570, tilt: 1.8, hello: [[0, .14, [0, 1, 0], 'u', .9], [.2, .22, [0, 1, -1], 'u', 1, { shake: [.4, 16] }]], happy: [[0, .24, [0, 1, 1], 'u', .9, { shake: [.6, 17] }], [.32, .1, [2, 3], 'u', .9], [.46, .16, [4, 2, 1], 'u', 1]] }) },
    seal: { lo: 210, hi: 390, size: 1.1, tilt: .55, rough: [.3, 30], says: 'arf, arf', hello: [[0, .16, [0, 2, -1], 'oa', 1], [.25, .18, [0, 2, -2], 'oa', .95]], happy: [[0, .12, [1, 3, 0], 'oa', .9], [.18, .12, [1, 3, 0], 'oa', .95], [.36, .12, [2, 4, 1], 'oa', 1], [.54, .16, [2, 3, -1], 'oa', .9]], need: [[0, .62, [1, 2, 1, -3], 'maao', 1, { rough: [.1, 20], shake: [.2, 8] }]] },
    piglet: { lo: 170, hi: 360, size: 1.25, tilt: .5, rough: [.6, 32], says: 'oink', hello: [[0, .11, [-1, 0], 'n', .9], [.13, .15, [3, 5, 2], 'oi', 1, { rough: [.2, 32] }]], happy: [[0, .08, [0, 1], 'n', .85], [.11, .08, [0, 1], 'n', .85], [.22, .08, [1, 2], 'n', .9], [.33, .11, [0, 0], 'n', .9], [.46, .18, [4, 6, 2], 'oi', 1, { rough: [.15, 32] }]], need: [[0, .42, [5, 6, 3, -1], 'uie', 1, { rough: [.12, 26] }], [.52, .16, [0, -3], 'n', .8]] },
    lamb: { lo: 270, hi: 430, size: 1.2, tilt: .7, shake: [.5, 9], says: 'baa-aa', hello: [[0, .5, [0, 1, 0, -1], 'mAAA', 1]], happy: [[0, .22, [1, 2, 1], 'mA', .9], [.3, .36, [3, 3, 1], 'mAe', 1]], need: [[0, .72, [2, 2, 0, -3], 'mAAe', 1, { shake: [.6, 7.5] }]] },
    fawn: { lo: 340, hi: 560, size: 1.35, tilt: 1.2, says: 'a small meh', hello: [[0, .24, [-1, 1, -1], 'meA', 1]], happy: [[0, .12, [0, 2], 'me', .85], [.17, .12, [1, 3], 'me', .9], [.35, .2, [3, 2, 0], 'me', 1]], need: [[0, .32, [2, 2, -2], 'meA', 1], [.45, .36, [1, 0, -5], 'meA', .85]] },
    elephant: { lo: 190, hi: 330, size: .85, tilt: .35, says: 'a toy trumpet, prrt-toot', hello: [[0, .1, [-5, -3], 'u', .7, { rough: [.7, 34] }], [.12, .32, [2, 4, 4, 1], 'non', 1, { rough: [.15, 40] }]], happy: [[0, .13, [2, 3], 'no', .85], [.18, .13, [2, 3], 'no', .9], [.36, .36, [4, 6, 5, 2], 'nan', 1, { wob: [.35, 9] }]], need: [[0, .34, [1, 1, -1], 'nu', .9], [.44, .5, [0, 0, -3, -6], 'num', 1, { rough: [.3, 18] }]] },
    turtle: { lo: 270, hi: 400, size: 1.2, tilt: 1.5, says: 'a slow, shy mip', hello: [[0, .16, [-2, 0], 'mu', .85, { soft: .05 }], [.36, .3, [0, 1, -1], 'uom', 1, { soft: .06 }]], happy: [['k', 0, 260, .08, .6], ['k', .16, 290, .08, .65], [.32, .18, [0, 2], 'mu', .9], [.6, .3, [3, 2, 0], 'uom', 1]], need: [[0, .4, [1, 1, -2], 'omu', 1, { soft: .06 }], [.6, .4, [-1, -2, -5], 'um', .8, { soft: .06 }]] },
    bat: { lo: 580, hi: 700, size: 1.6, tilt: 1.8, says: 'chirrups and a wing flutter', hello: [['p', 0, .06, 420, .5], ['p', .08, .06, 420, .5], [.17, .07, [2, 0], 'i', .9], [.27, .1, [3, 0], 'i', 1]], happy: [[0, .05, [2, 0], 'i', .8], [.08, .05, [3, 1], 'i', .9], [.16, .05, [2, 0], 'i', .9], [.24, .05, [4, 2], 'i', 1], ['p', .32, .06, 420, .5], ['p', .4, .06, 420, .5], [.5, .12, [3, 0], 'iu', 1]], need: [[0, .2, [1, -3], 'iu', 1], [.3, .2, [0, -4], 'iu', .9], [.6, .24, [-1, -6], 'iu', .75]] },
    lion: { lo: 110, hi: 300, size: .85, tilt: .45, rough: [.5, 25], says: 'a roar the size of a biscuit, rrow', hello: [[0, .5, [-1, 3, 2, -2], 'maoo', 1]], happy: [[0, .16, [0, 1], 'mo', .8, { rough: [.65, 24] }], [.2, .16, [0, 1], 'mo', .85, { rough: [.65, 24] }], [.42, .36, [2, 4, 0], 'mao', 1]], need: [[0, .56, [4, 4, 1, -3], 'maom', 1, { rough: [.12, 18] }], [.66, .22, [0, -4], 'om', .7]] },
    tiger: { lo: 125, hi: 320, size: .9, tilt: .5, rough: [.45, 27], says: 'a friendly chuff, pfrr-pfrr', hello: [['p', 0, .09, 480, .8], [.02, .13, [0, 0], 'n', .8, { rough: [.85, 27] }], ['p', .18, .09, 480, .8], [.2, .16, [1, 0], 'n', .9, { rough: [.85, 27] }]], happy: [['p', 0, .07, 480, .7], [.02, .11, [0, 1], 'n', .8, { rough: [.85, 27] }], ['p', .16, .07, 480, .7], [.18, .11, [1, 1], 'n', .85, { rough: [.85, 27] }], [.36, .36, [3, 4, 2, -1], 'mAo', 1, { rough: [.2, 27] }]], need: [[0, .6, [3, 4, 1, -3], 'mAou', 1, { rough: [.12, 20] }]] },
    panda: { lo: 240, hi: 440, size: 1.05, tilt: .9, shake: [.4, 12], says: 'a wobbly little bleat, meh-eh-eh', hello: [[0, .34, [0, 1, 0], 'mee', 1]], happy: [[0, .1, [0, 1], 'me', .85], [.14, .1, [1, 2], 'e', .9], [.28, .1, [2, 3], 'e', .95], [.42, .28, [3, 2, 0], 'eam', 1]], need: [[0, .5, [2, 2, 0, -3], 'eAo', 1], [.6, .24, [-1, -4], 'om', .75]] },
    giraffe: { lo: 130, hi: 250, size: .85, tilt: .8, says: 'a long, low hum', hello: [[0, .55, [-1, 0, 1, 0], 'mum', 1, { soft: .1 }]], happy: [[0, .3, [0, 2], 'mu', .9, { soft: .07 }], [.38, .42, [4, 4, 2], 'mum', 1, { soft: .07, wob: [.2, 5] }]], need: [['p', 0, .14, 420, .7], [.2, .6, [2, 1, -2, -4], 'umm', 1, { soft: .08 }]] },
    zebra: { lo: 300, hi: 440, size: 1.1, tilt: .8, says: 'kwa-ha, kwa-ha', hello: [[0, .12, [3, 4], 'oa', 1], [.15, .12, [-1, -2], 'a', .75], [.34, .12, [3, 4], 'oa', .95], [.49, .13, [-1, -2], 'a', .7]], happy: [[0, .1, [3, 5], 'oa', .9], [.12, .09, [0, -1], 'a', .7], [.27, .1, [4, 5], 'oa', .95], [.39, .09, [0, -1], 'a', .7], [.54, .12, [5, 5], 'oa', 1], [.68, .14, [1, -1], 'a', .75]], need: [['p', 0, .14, 460, .7], [.18, .5, [3, 3, 0, -4], 'eao', 1, { shake: [.3, 9] }]] },
    kangaroo: { lo: 220, hi: 400, size: 1.1, tilt: .8, says: 'tch-tch, and a bounce', hello: [['k', 0, 380, .05, .6], ['k', .1, 380, .05, .6], [.2, .15, [0, 2, 0], 'ou', 1]], happy: [['k', 0, 130, .14, .9], [.03, .1, [0, 3], 'u', .8], ['k', .24, 130, .14, .9], [.27, .1, [1, 4], 'u', .9], ['k', .48, 130, .14, .9], [.51, .18, [4, 2, 0], 'uo', 1]], need: [[0, .13, [1, -1], 'o', .8, { rough: [.4, 26] }], [.2, .13, [1, -1], 'o', .8, { rough: [.4, 26] }], [.42, .4, [2, 1, -4], 'eou', 1]] },
    platypus: { lo: 190, hi: 370, size: 1.25, tilt: .8, says: 'a bubbly brrr', hello: [[0, .3, [0, 1, 0], 'mu', 1, { rough: [.75, 21] }], [.36, .1, [-3, 2], 'u', .9]], happy: [[0, .16, [1, 2], 'mu', .9, { rough: [.75, 21] }], [.2, .08, [-3, 2], 'u', .85], [.32, .16, [2, 3], 'mu', .95, { rough: [.75, 21] }], [.52, .08, [-2, 3], 'u', .9], [.63, .14, [3, 1], 'uo', .9]], need: [[0, .5, [2, 1, -1, -3], 'num', 1, { rough: [.35, 15] }], [.6, .16, [-1, -5], 'u', .75]] },
    flamingo: { lo: 250, hi: 640, size: 1.1, tilt: .5, rough: [.3, 36], says: 'a gentle ka-honk', hello: [[0, .09, [-2, -1], 'n', .75], [.12, .24, [1, 2, 0], 'no', 1]], happy: [[0, .08, [-2, 0], 'n', .75], [.11, .15, [2, 1], 'no', .95], [.32, .08, [-2, 0], 'n', .75], [.43, .15, [3, 2], 'no', 1], [.62, .16, [1, -1], 'no', .85]], need: [[0, .46, [2, 2, 0, -4], 'noun', 1], [.56, .24, [-1, -5], 'no', .75]], chick: Object.assign({ rough: null }, peeps, { hi: 650, hello: [[0, .12, [0, 1], 'ui', .9], [.17, .2, [2, 2, -1], 'iu', 1]], happy: [[0, .08, [0, 1], 'n', .85], [.12, .14, [3, 2], 'i', 1], [.32, .08, [0, 1], 'n', .85], [.44, .2, [4, 3, 0], 'iu', 1]] }) },
    puffin: { lo: 160, hi: 600, size: .95, tilt: .6, rough: [.4, 23], says: 'a creaky little arr-oo', hello: [[0, .3, [0, 1, 2], 'oa', .9], [.34, .28, [4, 3, 0], 'aou', 1]], happy: [[0, .14, [0, 2], 'oa', .85], [.18, .14, [3, 1], 'au', .9], [.38, .14, [0, 2], 'oa', .9], [.56, .28, [4, 3, 0], 'aou', 1]], need: [[0, .7, [3, 3, 0, -4], 'aooum', 1]], chick: Object.assign({ rough: null }, peeps, { hi: 540, happy: [[0, .3, [0, 1, 1], 'u', .9, { shake: [.6, 16] }], [.36, .16, [2, 0], 'ui', 1]] }) },
    raccoon: { lo: 360, hi: 520, size: 1.35, tilt: 1, says: 'a chittering trill, trrrr', hello: [[0, .32, [0, 1, 2], 'eu', 1, { shake: [.8, 19] }]], happy: [[0, .2, [1, 2], 'e', .85, { shake: [.8, 20] }], [.25, .2, [2, 3], 'e', .95, { shake: [.8, 20] }], [.5, .24, [4, 3, 0], 'eu', 1, { shake: [.7, 18] }]], need: [[0, .4, [2, 2, -2], 'eou', 1, { shake: [.35, 10] }], [.52, .28, [0, -5], 'eu', .8, { shake: [.3, 9] }]] },
    skunk: { lo: 340, hi: 520, size: 1.4, tilt: 1.1, says: 'stamp-stamp, and a grumbly squeak', hello: [['k', 0, 170, .08, .7], ['k', .11, 170, .08, .7], [.23, .22, [0, 2, 0], 'mue', 1, { rough: [.3, 24] }]], happy: [[0, .12, [0, 1], 'mu', .85, { rough: [.5, 24] }], [.16, .12, [1, 2], 'mu', .9, { rough: [.5, 24] }], [.33, .1, [3, 4], 'e', .95], [.46, .16, [4, 1], 'eu', 1]], need: [['k', 0, 160, .08, .6], [.12, .36, [2, 2, -3], 'ieu', 1], [.58, .24, [-1, -5], 'iu', .75]] },
    mole: { lo: 460, hi: 600, size: 1.55, tilt: 1.6, says: 'dig, dig, eep', hello: [['p', 0, .07, 380, .75], ['p', .1, .07, 380, .75], [.22, .14, [0, 2, 0], 'iu', 1]], happy: [[0, .07, [0, 2], 'u', .85], [.1, .07, [2, 3], 'i', .9], ['p', .2, .06, 380, .65], ['p', .29, .06, 380, .65], [.39, .07, [1, 3], 'u', .9], [.5, .15, [4, 1], 'iu', 1]], need: [[0, .24, [1, 1, -3], 'iu', 1], [.34, .3, [0, -1, -5], 'iu', .85]] },
    frog: { lo: 165, hi: 330, size: 1.2, tilt: .4, rough: [.7, 38], says: 'rib-bit', hello: [[0, .13, [0, -1], 'n', .85], [.16, .14, [4, 6], 'Ae', 1]], happy: [[0, .09, [0, -1], 'n', .8], [.11, .1, [4, 6], 'Ae', .95], [.29, .09, [1, 0], 'n', .8], [.4, .1, [5, 7], 'Ae', 1], [.6, .16, [2, 0], 'on', .85]], need: [[0, .34, [1, 1, -2], 'on', 1, { rough: [.6, 24] }], [.44, .32, [-1, -1, -5], 'om', .8, { rough: [.6, 20] }]] },
    chameleon: { lo: 230, hi: 360, size: 1.3, tilt: 1.2, says: 'a pop and a tiny hum', hello: [['k', 0, 460, .05, .8], [.12, .3, [0, 1, 0], 'mu', 1, { rough: [.35, 30] }]], happy: [['k', 0, 420, .05, .7], ['k', .12, 500, .05, .75], [.24, .16, [0, 2], 'mu', .9, { rough: [.3, 30] }], [.46, .26, [4, 3, 1], 'uom', 1, { rough: [.3, 30] }]], need: [[0, .42, [1, 0, -3], 'num', 1, { rough: [.5, 19] }], ['k', .52, 330, .06, .6], ['k', .7, 280, .07, .5]] },
    narwhal: { lo: 340, hi: 540, size: 1.1, tilt: 2, says: 'click-click, woo-oo', hello: [['k', 0, 520, .04, .5], ['k', .06, 520, .04, .5], ['k', .12, 520, .04, .5], [.2, .42, [0, 3, 3, 1], 'uo', 1, { wob: [.3, 6] }]], happy: [[0, .2, [0, 3], 'u', .85], ['k', .24, 520, .04, .5], ['k', .3, 560, .04, .5], [.38, .4, [5, 4, 2, 3], 'uou', 1, { wob: [.5, 7] }]], need: [[0, .75, [3, 3, 1, -2, -4], 'ouu', 1, { wob: [.35, 5], soft: .08 }]] },
    manatee: { lo: 420, hi: 560, size: 1, tilt: 1.7, says: 'a small, round ee-uh', hello: [[0, .16, [1, 2, 0], 'iu', .9], [.23, .18, [0, 1, -2], 'uo', 1]], happy: [[0, .12, [1, 2], 'iu', .85], [.17, .12, [2, 3], 'iu', .9], [.34, .12, [1, 2], 'iu', .9], [.51, .22, [4, 2, 0], 'iuo', 1]], need: [[0, .34, [1, 1, -3], 'iu', 1, { wob: [.3, 6] }], [.46, .4, [-1, -2, -6], 'uo', .85]] },
    quokka: { lo: 440, hi: 580, size: 1.4, tilt: 1.3, says: 'a giggle, heh-heh', hello: [[0, .08, [0, 1], 'e', .85], [.13, .08, [1, 0], 'e', .9], [.26, .14, [3, 1], 'eA', 1]], happy: [[0, .07, [4, 3], 'e', .9], [.11, .07, [3, 2], 'e', .9], [.22, .07, [4, 3], 'e', .95], [.33, .07, [3, 2], 'e', .95], [.44, .07, [2, 1], 'e', .9], [.56, .18, [5, 3, 0], 'eA', 1]], need: [[0, .28, [1, 1, -3], 'eu', 1], [.4, .34, [0, -1, -5], 'eu', .85, { wob: [.3, 7] }]] },
    alpaca: { lo: 230, hi: 400, size: 1.1, tilt: 1, says: 'a questioning hmmm?', hello: [[0, .46, [0, 0, 1, 4], 'mum', 1, { soft: .05 }]], happy: [[0, .2, [1, 3], 'mu', .9], [.26, .2, [2, 4], 'mu', .95], [.52, .32, [5, 4, 2], 'mum', 1]], need: [[0, .8, [2, 2, 1, -1, -3], 'umum', 1, { soft: .07, wob: [.35, 6] }]] },
  };

  // wild: the twelve of the mountain (zoo/wild-sounds.js), as wild-wolf and so on. Not enumerable: whoever lists the zoo's own kinds here does not get them
  { const more = typeof module === 'object' && module.exports ? require('./wild-sounds.js') : (typeof self !== 'undefined' ? self : globalThis).ZooWildSounds; if (more) for (const [k, v] of Object.entries(more.voices)) Object.defineProperty(SOUND, 'wild-' + k, { value: v }); }
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const dice = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // a value along a list of points, x from 0 to 1, with soft corners
  const along = (l, x) => { if (l.length < 2) return l[0]; const p = Math.min(0.9999, Math.max(0, x)) * (l.length - 1), i = Math.floor(p), k = p - i, s = k * k * (3 - 2 * k); return l[i] + (l[i + 1] - l[i]) * s; };

  // the voice of a kind at an age: its note, its throat, how quick it is, and what it says
  function voiceOf(sp, stage){
    const s = SOUND[sp] || SOUND.bunny, v = stage === 0 && s.chick ? Object.assign({}, s, s.chick) : s;
    const base = [v.hi, Math.exp(Math.log(s.lo) * 0.62 + Math.log(Math.min(s.hi, s.lo * 2)) * 0.38), s.lo][stage];
    return { v, base, size: v.size * [stage === 0 && s.chick ? 1 : 1.22, 1.1, 1][stage], pace: [0.86, 1, 1.05][stage] };
  }
  const lastOf = ev => ev.reduce((m, e) => Math.max(m, e[0] === 'k' || e[0] === 'p' ? e[1] + e[e[0] === 'k' ? 3 : 2] : e[0] + e[1]), 0);
  const moved = (e, by) => { const c = e.slice(); c[typeof e[0] === 'string' ? 1 : 0] += by; return c; };
  // whose voices are in it: its kind, or for a mix the two its name comes from
  function parents(genes){
    const own = k => Object.prototype.hasOwnProperty.call(SOUND, k), kinds = (genes.kind || [genes.sp]).filter(own);
    if (kinds.length < 2) return kinds.length ? kinds : [own(genes.sp) ? genes.sp : 'bunny'];
    const Z = root.ZooSim, by = (key, but) => Z && kinds.find(k => k !== but && Z.BY_SP[k] && Z.BY_SP[k][key] === genes[key]);
    const first = by('pre') || kinds[0], second = by('suf', first) || kinds.find(k => k !== first);
    return [first, second];
  }
  // everything to be sung, as plain parts. A mix starts like one parent and ends like the other, both in one voice between the two
  function score(genes, stage, kind){
    const who = parents(genes), [a, b] = who.map(k => voiceOf(k, stage));
    if (!b) return { base: a.base, size: a.size, pace: a.pace, parts: a.v[kind].map(e => [e, a.v]) };
    // the first half of one, then the second half of the other; one long call simply comes shorter
    const half = (v, end) => { let l = v[kind]; if (l.length > 1){ const n = Math.ceil(l.length / 2); l = end ? l.slice(-n) : l.slice(0, n); } else l = [[l[0][0], l[0][1] * 0.6].concat(l[0].slice(2))]; const from = l.reduce((m, e) => Math.min(m, typeof e[0] === 'string' ? e[1] : e[0]), 9); return l.map(e => moved(e, -from)); };
    const one = half(a.v, false), two = half(b.v, true), gap = lastOf(one) + 0.05;
    return { base: Math.sqrt(a.base * b.base), size: Math.sqrt(a.size * b.size), pace: (a.pace + b.pace) / 2, parts: one.map(e => [e, a.v]).concat(two.map(e => [moved(e, gap), b.v])) };
  }

  const BLOCK = 32, TOP = 3000; // the tones' loudness is worked out every 32 samples; no tone above TOP
  function mouthAt(shapes, x, f, size){
    const p = Math.min(0.9999, Math.max(0, x)) * (shapes.length - 1 || 1), i = Math.min(shapes.length - 1, Math.floor(p)), k = p - i, A = MOUTH[shapes[i]], B = MOUTH[shapes[Math.min(shapes.length - 1, i + 1)]];
    let g = 0.03; for (let q = 0; q < 3; q++){ const c = (A[q][0] + (B[q][0] - A[q][0]) * k) * size, w = (A[q][1] + (B[q][1] - A[q][1]) * k) * size, s = A[q][2] + (B[q][2] - A[q][2]) * k, d = (f - c) / w; g += s / (1 + d * d); }
    return g * (f > 1500 ? Math.pow(1500 / f, 1.5) : 1); // soft on top, whatever the shape
  }
  function syllable(out, at, dur, bend, shapes, loud, o, base, size, crack, r){
    const n = Math.floor(dur * RATE), from = Math.floor(at * RATE), soft = Math.min(o.soft || 0.018, dur * 0.4), rel = Math.min(0.09, dur * 0.45), most = Math.min(24, Math.floor(TOP / (base * 0.8)));
    const ph = r() * TAU, sway = 0.12 + r() * 0.1, amp = new Float32Array(most + 1), to = new Float32Array(most + 1); let phase = 0, buzz = 0, first = true;
    for (let i = 0; i < n; i += BLOCK){
      const t = i / RATE, x = t / dur;
      let semi = along(bend, x) + sway * Math.sin(TAU * 5.3 * t + ph); if (o.wob) semi += o.wob[0] * Math.sin(TAU * o.wob[1] * t) * Math.min(1, t * 6);
      if (crack && x > 0.42 && x < 0.62) semi += 4;
      const f = Math.min(900, base * Math.pow(2, semi / 12));
      let e = Math.min(1, t / soft); e = e * e * (3 - 2 * e); const left = (dur - t) / rel; if (left < 1) e *= Math.max(0, left) * Math.max(0, left) * (3 - 2 * Math.max(0, left)); e *= 1 - 0.25 * x;
      if (o.rough){ buzz += TAU * o.rough[1] * (1 + 0.12 * Math.sin(t * 31 + ph)) * BLOCK / RATE; e *= 1 - o.rough[0] * (0.5 + 0.5 * Math.cos(buzz)); }
      if (o.shake) e *= 1 - o.shake[0] * (0.5 - 0.5 * Math.cos(TAU * o.shake[1] * t));
      for (let h = 1; h <= most; h++){ const hz = f * h; to[h] = hz > TOP ? 0 : loud * e * Math.pow(h, -0.85 * (o.tilt || 1)) * mouthAt(shapes, x, hz, size); }
      const step = TAU * f / RATE, m = Math.min(BLOCK, n - i);
      if (first){ amp.fill(0); first = false; }
      for (let j = 0; j < m; j++){
        phase += step; let y = 0; const k = j / BLOCK;
        for (let h = 1; h <= most; h++){ const g = amp[h] + (to[h] - amp[h]) * k; if (g > 1e-4) y += g * Math.sin(phase * h); }
        const q = from + i + j; if (q < out.length) out[q] += y;
      }
      amp.set(to); if (phase > 1e4) phase %= TAU;
    }
  }
  function knock(out, at, hz, dur, loud){
    const from = Math.floor(at * RATE), n = Math.floor(dur * 2.5 * RATE);
    for (let i = 0; i < n && from + i < out.length; i++){ const t = i / RATE, e = Math.min(1, t / 0.003) * Math.exp(-t / (dur * 0.4)) * Math.min(1, (n - i) / 60); out[from + i] += loud * 0.55 * e * (Math.sin(TAU * hz * t) + 0.25 * Math.sin(TAU * hz * 2.1 * t)); }
  }
  // a puff of breath: random, but only a narrow, low band of it, so it is a "hff" and never a hiss
  function puff(out, at, dur, hz, loud, r){
    const from = Math.floor(at * RATE), n = Math.floor(dur * RATE), w = TAU * hz / RATE, q = 0.985, a1 = 2 * q * Math.cos(w), a2 = -q * q; let y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < n && from + i < out.length; i++){ const y = (r() * 2 - 1) * 0.03 + a1 * y1 + a2 * y2; y2 = y1; y1 = y; const z = y * 0.03 + a1 * z1 + a2 * z2; z2 = z1; z1 = z; const s = Math.sin(Math.PI * i / n); out[from + i] += loud * 0.42 * s * s * z; }
  }

  // about as loud as each other to the ear: the loudest 0.3 s, with the deepest tones counted less, as an ear (and a small speaker) does
  const LEVEL = 0.085, PEAK = 0.4;
  function even(out){
    const k = 1 - Math.exp(-TAU * 180 / RATE), w = Math.floor(0.3 * RATE), sq = new Float32Array(out.length); let lp = 0, sum = 0, top = 0, peak = 0;
    for (let i = 0; i < out.length; i++){ lp += k * (out[i] - lp); const y = out[i] - lp; sq[i] = y * y; sum += sq[i] - (i >= w ? sq[i - w] : 0); if (sum > top) top = sum; peak = Math.max(peak, Math.abs(out[i])); }
    const g = Math.min(LEVEL / Math.sqrt(top / w || 1), PEAK / (peak || 1)); for (let i = 0; i < out.length; i++) out[i] *= g;
    return out;
  }
  V.render = function (genes, stage = 0, kind = 'hello', take = 0){
    if (typeof genes === 'string') genes = { sp: genes, kind: [genes] };
    const s = score(genes, stage, kind), r = dice([parents(genes), stage, kind, take].join('|')), end = Math.max(...s.parts.map(([e]) => typeof e[0] === 'string' ? e[1] + (e[0] === 'k' ? e[3] * 2.5 : e[2]) : e[0] + e[1]));
    const pace = s.pace * (take ? 0.95 + r() * 0.12 : 1), tune = take ? (r() - 0.5) * 1.2 : 0, out = new Float32Array(Math.ceil((end * pace + 0.08) * RATE));
    let longest = null; for (const [e] of s.parts) if (typeof e[0] === 'number' && (!longest || e[1] > longest[1])) longest = e;
    for (const [e, v] of s.parts){
      if (e[0] === 'k'){ knock(out, e[1] * pace + 0.005, e[2] * [1.2, 1.08, 1][stage], e[3], e[4]); continue; }
      if (e[0] === 'p'){ puff(out, e[1] * pace + 0.005, e[2] * pace, e[3], e[4], r); continue; }
      const late = take && e[0] ? (r() - 0.5) * 0.016 : 0;
      syllable(out, Math.max(0, e[0] * pace + late) + 0.005, e[1] * pace, e[2].map(q => q + tune), e[3], e[4], Object.assign({}, v, e[5]), s.base, s.size, stage === 1 && e === longest, r);
    }
    return even(out);
  };

  // ---------- on the page ----------
  const kept = new Map(), spoke = new Map(), on = []; let lastAt = -9, next = 0, box = null;
  const M = () => root.ZooMusic, now = () => (root.performance ? performance.now() : Date.now()) / 1000;
  const needy = V.needy = a => !!(root.ZooSim && a && a.food != null && !['happy', 'ok'].includes(root.ZooSim.mood(a)));
  const genesOf = a => typeof a === 'string' ? { sp: a, kind: [a] } : a.genes || { sp: a.sp, kind: [a.sp] };
  const keyOf = (genes, stage, kind, take) => parents(genes).join('+') + stage + kind + take;
  function sound(ctx, genes, stage, kind, take){
    const key = keyOf(genes, stage, kind, take); let b = kept.get(key);
    if (b) kept.delete(key); else { const d = V.render(genes, stage, kind, take); b = ctx.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); if (kept.size > 89) kept.delete(kept.keys().next().value); }
    kept.set(key, b); return b;
  }
  // Recorded voices: when somebody recorded a kind (server/zoo.js /zoo/voices/), its own sounds are heard instead of the made ones.
  // They are recorded as the baby; a teen and a grown-up play them lower and slower. Mixed kinds and missing sounds keep the made voice.
  const own = V.own = new Map(), GROWN = [1, 0.87, 0.76]; let asked = false;
  function fetchOwn(ctx){
    if (asked || !root.fetch) return; asked = true;
    root.fetch('/zoo/voices/list.json').then(r => r.ok ? r.json() : []).then(l => l.forEach(f => {
      const m = /^([a-z0-9]+-(?:hello|happy|need))-\d\.m4a$/.exec(f); if (!m) return;
      root.fetch('/zoo/voices/' + f).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(b => own.set(m[1], (own.get(m[1]) || []).concat(b))).catch(() => {});
    })).catch(() => { asked = false; });
  }
  const recorded = (genes, kind) => (genes.kind || [genes.sp]).length < 2 && own.get(genes.sp + '-' + kind) || null;
  // o: {vol, pan (-1 to 1), wait (seconds)}
  V.play = function (animal, kind = 'hello', o = {}){
    try {
      const m = M(); if (!animal || !KINDS.includes(kind) || !m || !m.voices || m.muted() || root.document && root.document.hidden) return false;
      box = m.voices(); if (!box) return false; // no tap yet
      fetchOwn(box.ctx);
      const { ctx, out } = box, id = animal.id != null ? animal.id : genesOf(animal).sp, t = now(), genes = genesOf(animal), stage = Math.max(0, Math.min(2, animal.stage | 0));
      const was = spoke.get(id); if (was && t - was.t < 0.9 && (was.kind === kind || kind === 'hello')) return false; // the same tap, asked twice
      if (t - lastAt < 0.12) return false;
      // one at a time: whoever is still speaking makes room
      while (on.length){ const x = on.pop(); try { x.g.gain.cancelScheduledValues(ctx.currentTime); x.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); x.s.stop(ctx.currentTime + 0.2); } catch (e) {} }
      const src = ctx.createBufferSource(), g = ctx.createGain(); const rec = recorded(genes, kind);
      src.buffer = rec ? rec[Math.floor(Math.random() * rec.length)] : sound(ctx, genes, stage, kind, Math.floor(Math.random() * TAKES));
      src.playbackRate.value = 0.955 + (hash('own:' + id) % 1000) / 1000 * 0.09; if (rec) src.playbackRate.value *= GROWN[stage]; // every animal has its own voice, a little higher or lower than the next
      g.gain.value = o.vol == null ? 1 : o.vol; src.connect(g);
      if (o.pan && ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.6, Math.min(0.6, o.pan)); g.connect(p); p.connect(out); } else g.connect(out);
      const me = { s: src, g }; on.push(me); src.onended = () => { const i = on.indexOf(me); if (i >= 0) on.splice(i, 1); g.disconnect(); };
      src.start(ctx.currentTime + 0.01 + (o.wait || 0));
      spoke.set(id, { t: t + (o.wait || 0), kind }); lastAt = t; next = t + 14 + Math.random() * 12;
      return true;
    } catch (e) { return false; }
  };
  V.sounding = () => on.length > 0; // the talking beeps wait for it (chatter.js)
  V.greet = function (a, o){ const was = a && spoke.get(a.id); if (!a || was && now() - was.t < 6) return false; return V.play(a, needy(a) ? 'need' : 'hello', o); };
  // a tap on the animal itself: it always answers
  V.tap = (a, o) => V.play(a, needy(a) ? 'need' : 'hello', o);
  // after something was done for an animal: what it thinks of it (a: what was asked of the server, j: its answer)
  const DONE = { yum: 'happy', play: 'happy', splash: 'happy', love: 'happy', better: 'happy', shiver: 'hello', meh: 'hello' };
  V.after = function (a, j){
    const id = a && a.id, S = j && j.state; if (!S || !S.animals) return false;
    if (a.type === 'adopt'){ const x = S.animals.reduce((m, y) => !m || y.id > m.id ? y : m, null); return V.play(x, 'hello', { wait: 0.45 }); }
    const pet = S.animals.find(x => x.id === id); return !!pet && !!DONE[j.said] && V.play(pet, DONE[j.said], { wait: 0.35 });
  };
  // Now and then somebody on the screen calls by itself, softly: those who need something first. Called every frame, does its work rarely.
  // see(animal): where it is across the screen, from -1 to 1, or null when it can't be seen or is asleep
  V.around = function (animals, see){
    const t = now(); if (!next) next = t + 6; if (t < next) return;
    next = t + 14 + Math.random() * 12;
    const here = animals.map(a => ({ a, x: see(a) })).filter(q => q.x != null); if (!here.length) return;
    const sad = here.filter(q => needy(q.a)), l = sad.length ? sad : here, q = l[Math.floor(Math.random() * l.length)];
    V.play(q.a, sad.length ? 'need' : Math.random() < 0.4 ? 'happy' : 'hello', { vol: sad.length ? 0.6 : 0.4, pan: q.x * 0.6 });
  };
  return V;
});
