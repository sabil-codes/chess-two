// The zoo's effects: taps, meals, splashes, coins, cards, doors, and the back room's own noises. Each is a few short tones on the instruments of
// tones.js, in TAKES slightly different takes. ZooMusic.sfx(name) plays one. Soft and low by rule: no noise, no hiss, nothing shrill.
//   ZooSounds.make(name, take)   the sound as numbers (Float32Array at ZooTones.RATE)      NAMES, has(name)
// A line in a sound: [instrument, at, Hz, lasts, loudness], or ['slide', at, from Hz, lasts, loudness, to Hz, brightness].
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(require('./tones.js')); else root.ZooSounds = make(root.ZooTones); })(typeof self !== 'undefined' ? self : this, function (T){
  'use strict';
  const S = { TAKES: 4 }, dice = seed => { let a = seed * 7919 + 13; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // notes by number: n('C4')
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, n = s => 440 * Math.pow(2, (N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s.slice(-1) + 1) - 69) / 12);
  const run = (kind, notes, gap, dur, vol, at = 0) => notes.split(' ').map((q, i) => [kind, at + i * gap, n(q), dur, vol]);
  const seq = (k, f) => Array.from({ length: k }, (_, i) => f(i)).flat();
  // water: a drop turns up a little as it closes (four half steps at most, and very short), as real drops do
  const drop = (at, hz, vol, dur = .07) => ['slide', at, hz, dur, vol, hz * 1.24, .1];
  // r: a number from 0 to 1, new each time; d: a little higher or lower, the same for the whole take
  const SOUND = {
    // ---- the page ----
    tap: (r, d) => [['clack', 0, 520 * d, .05, .34], ['dew', .004, n('A4') * d, .06, .16]],
    open: (r, d) => [['clack', 0, 390 * d, .05, .2], ['ep', .01, n('G4'), .16, .15], ['ep', .075, n('D5'), .24, .15]],
    close: (r, d) => [['ep', 0, n('D5'), .12, .13], ['ep', .065, n('G4'), .2, .14], ['clack', .13, 330 * d, .05, .2]],
    step: (r, d) => [['tick', 0, 300 * d, .03, .13], ['kick', 0, 96, .04, .07]],
    place: (r, d) => [['tom', 0, 150 * d, .1, .26], ['clack', .012, 420 * d, .05, .2], ['box', .05, n('G4'), .2, .08]],
    nope: (r, d) => [['reed', 0, n('Eb4') * d, .09, .11], ['reed', .13, n('B3') * d, .17, .13], ['tom', .13, 110, .1, .1]],
    sparkle: () => [...run('box', 'G4 B4 D5 G5 D5 A5', .07, .4, .1), ['glass', .3, n('B4'), .7, .05], ['glass', .3, n('D5'), .7, .05]],
    coin: (r, d) => [['box', 0, n('B4') * d, .1, .15], ['box', .065, n('E5') * d, .4, .17], ['glass', .065, n('E4') * d, .3, .05]],
    // ---- looking after somebody ----
    yum: (r, d) => [['slide', 0, 300 * d, .07, .24, 215 * d, .5], ['slide', .1, 330 * d, .07, .24, 235 * d, .5], ['slide', .2, 290 * d, .08, .2, 200 * d, .5], ...run('ep', 'C4 E4 A4', .09, .2, .13, .3)],
    munch: (r, d) => seq(3, i => [['snap', i * .13, 250 * d * (1 - i * .06), .04, .15], ['slide', i * .13 + .01, 260 * d, .06, .2, 180 * d, .5]]),
    gulp: (r, d) => [['slide', 0, 210 * d, .1, .3, 130 * d, .3], drop(.1, 230 * d, .3, .09)],
    meh: (r, d) => [['mum', 0, n('E4') * d, .12, .12], ['mum', .15, n('C4') * d, .22, .12], ['mum', .15, n('Eb3') * d, .22, .06]],
    splash: r => [['tom', 0, 120, .12, .2], ...seq(9, i => [drop(i * .035 + r() * .03, 260 + r() * 420, .2 - i * .012, .05 + r() * .05)])],
    bubble: r => [drop(0, 260 + r() * 160, .3, .08), drop(.06 + r() * .04, 380 + r() * 200, .16, .05)],
    drip: r => [drop(0, 480 + r() * 160, .28, .06), ['dew', .05, 560, .05, .06]],
    pour: r => seq(16, i => [drop(i * .042 + r() * .02, 220 + i * 13 + r() * 90, .15, .06)]),
    love: () => [...run('ep', 'D4 F#4 A4 C#5', .075, .4, .11), ['warm', .22, n('D4'), .4, .06], ['box', .32, n('F#5'), .5, .07]],
    better: () => [...run('flute', 'G4 A4', .13, .11, .1), ['flute', .26, n('D5'), .34, .1], ['pad', .1, n('G3'), .45, .05], ['pad', .1, n('B3'), .45, .05]],
    play: (r, d) => [['toy', 0, n('C4') * d, .06, .13], ['toy', .08, n('E4') * d, .06, .13], ['tom', .08, 170, .1, .1], ['toy', .16, n('C4') * d, .06, .12], ['toy', .24, n('A4') * d, .13, .15], ['tom', .24, 210, .1, .12]],
    shiver: (r, d) => seq(6, i => [['wood', i * .048, (i % 2 ? n('B3') : n('C4')) * d, .05, .17 - i * .012]]),
    gasp: (r, d) => [['mum', 0, n('A3') * d, .06, .09], ['mum', .07, n('D4') * d, .16, .15]],
    squeak: (r, d) => [['slide', 0, 620 * d, .09, .2, 700 * d, .15], ['slide', .08, 690 * d, .08, .16, 590 * d, .15]],
    coo: (r, d) => [['flute', 0, n('A3') * d, .1, .13], ['flute', .13, n('B3') * d, .26, .16], ['slide', .38, n('B3') * d, .14, .12, n('G3') * d, .2]],
    clap: r => seq(3, i => [['snap', i * .011 + r() * .004, 300 + r() * 60, .03, .17], ['clack', i * .011, 420 + r() * 60, .03, .1]]),
    cheer: r => seq(16, i => [['mum', r() * .5, n(['G3', 'B3', 'D4', 'G4'][i % 4]) * (.97 + r() * .06), .1 + r() * .16, .06], ['snap', r() * .7, 280 + r() * 120, .03, .06]]),
    crowd: r => seq(18, i => [['mum', r() * .8, 130 + r() * 120, .07 + r() * .12, .055]]),
    shaker: (r, d) => [['tick', 0, 560 * d, .02, .13], ['tick', .03, 610 * d, .02, .17], ['tick', .055, 540 * d, .02, .08]],
    buzz: (r, d) => seq(9, i => [['reed', i * .03, 98 * d, .024, .11]]),
    laugh: (r, d) => seq(4, i => [['mum', i * .12, n(['E4', 'D4', 'C4', 'B3'][i]) * d, .06, .14 - i * .015]]),
    punch: (r, d) => [['kick', 0, 70 * d, .12, .42], ['snap', 0, 220 * d, .04, .22], ['tom', .01, 125 * d, .1, .24]],
    // ---- things ----
    pop: (r, d) => [['slide', 0, 520 * d, .045, .36, 330 * d, .4], ['tick', 0, 420, .03, .2]],
    cork: (r, d) => [['slide', 0, 300 * d, .06, .42, 380 * d, .3], ['tom', .01, 190 * d, .1, .26]],
    bonk: (r, d) => [['tom', 0, 230 * d, .12, .36], ['wood', 0, 330 * d, .1, .2], ['slide', .02, 300 * d, .12, .14, 200 * d, .3]],
    boing: (r, d) => seq(7, i => [['slide', i * .06, 190 * d * (i % 2 ? 1.3 : 1), .08, .24 - i * .03, 190 * d * (i % 2 ? 1 : 1.3), .5]]),
    thud: (r, d) => [['kick', 0, 66 * d, .15, .5], ['tom', 0, 105 * d, .14, .3]],
    splat: r => [['tom', 0, 135, .1, .32], ['slide', 0, 420, .12, .24, 120, .5], ...seq(5, i => [drop(.06 + i * .04 + r() * .03, 200 + r() * 200, .13, .05)])],
    whoosh: (r, d) => seq(8, i => [['slide', i * .022, (430 - i * 22) * d, .2, .06, (230 - i * 12) * d, .3]]),
    blend: r => seq(26, i => [['reed', i * .035, 92 + (i % 3) * 7 + r() * 5, .04, .1 * Math.min(1, (26 - i) / 8, (i + 2) / 5)]]),
    knock: (r, d) => seq(3, i => [['tom', i * .17, 205 * d, .1, .32], ['clack', i * .17, 380 * d, .05, .26]]),
    door: (r, d) => [['tick', 0, 420, .03, .16], ['slide', .06, 150 * d, .28, .16, 118 * d, .9], ['kick', .36, 72, .12, .4], ['clack', .37, 300, .05, .2]],
    creak: (r, d) => seq(11, i => [['reed', i * .045 + r() * .012, (150 + Math.sin(i * .7) * 26) * d, .022, .1]]),
    lock: (r, d) => [['clack', 0, 560 * d, .04, .24], ['clack', .09, 400 * d, .04, .3], ['kick', .1, 100, .06, .16]],
    bell: () => [['glass', 0, n('E5'), 1.1, .12], ['glass', 0, n('B4'), 1.1, .07], ['box', 0, n('E4'), .9, .1]],
    phone: () => seq(2, k => seq(8, i => [['box', k * .55 + i * .045, i % 2 ? n('A4') : n('F#4'), .06, .12]])),
    tick: (r, d) => [['clack', 0, 640 * d, .03, .24]],
    scribble: r => seq(8, i => [['tick', i * .05 + r() * .02, 480 + r() * 200, .02, .13 + r() * .05]]),
    paper: r => [...seq(9, i => [['tick', i * .022 + r() * .012, 360 + r() * 260, .02, .1 + r() * .05]]), ['snap', .22, 240, .04, .12]],
    sneeze: (r, d) => [['mum', 0, n('G3') * d, .1, .08], ['mum', .13, n('B3') * d, .12, .11], ['snap', .3, 260, .05, .26], ['slide', .3, 420 * d, .16, .34, 170 * d, .6], ['clack', .5, 320, .03, .06]],
    stamp: (r, d) => [['kick', 0, 84, .1, .44], ['snap', .004, 260 * d, .04, .2], ['clack', .12, 340, .04, .1]],
    heart: () => [['kick', 0, 62, .1, .5], ['tom', 0, 98, .1, .14], ['kick', .2, 56, .1, .4], ['tom', .2, 88, .1, .1]],
    alarm: () => seq(3, i => [['horn', i * .36, n('A3'), .13, .12], ['horn', i * .36 + .16, n('E3'), .15, .12]]),
    // ---- the back room ----
    card: (r, d) => [['tick', 0, 560 * d, .02, .2], ['snap', .028, 300 * d, .03, .17]],
    cards: r => [...seq(14, i => [['tick', i * .026 + r() * .006, 380 + i * 14 + r() * 60, .02, .09 + i * .004]]), ['snap', .4, 270, .04, .2], ['kick', .4, 96, .06, .14]],
    deal: (r, d) => seq(3, i => [['tick', i * .15, (520 + i * 30) * d, .02, .18], ['snap', i * .15 + .03, 290 * d, .03, .15]]),
    chip: (r, d) => [['clack', 0, 610 * d, .03, .26], ['clack', .034, 730 * d, .03, .16]],
    chips: r => seq(9, i => [['clack', i * .042 + r() * .014, 520 + r() * 300, .03, .21 - i * .013]]),
    jackpot: () => [...run('toy', 'C4 E4 G4 C5 E4 G4 C5 E5', .075, .1, .11), ...seq(10, i => [['box', .6 + i * .055, n(['E5', 'C5', 'G4', 'A4', 'D5'][i % 5]), .15, .09]]), ['horn', .6, n('C4'), .5, .08], ['horn', .6, n('G4'), .5, .07]],
    lose: () => [['horn', 0, n('Eb4'), .2, .14], ['horn', .24, n('D4'), .2, .14], ['horn', .48, n('Db4'), .2, .14], ['horn', .72, n('C4'), .55, .16], ['tom', .72, 100, .14, .16]],
    coins: r => seq(8, i => [['box', i * .055 + r() * .02, n(['B4', 'E5', 'G4', 'D5'][Math.floor(r() * 4)]), .16, .13 - i * .008], ['clack', i * .055, 560 + r() * 160, .02, .08]]),
    slam: (r, d) => [['kick', 0, 60 * d, .18, .5], ['tom', 0, 112 * d, .16, .34], ['snap', 0, 230 * d, .05, .24], ['clack', .11, 330, .04, .1], ['clack', .19, 300, .03, .06]],
    // ---- imaginary money ----
    mint: () => [['clack', 0, 480, .04, .2], ...run('toy', 'E4 B4', .06, .08, .12, .03), ['box', .15, n('G#4'), .4, .12], ['glass', .15, n('B4'), .6, .06]],
    pump: () => [...run('toy', 'C4 D4 E4 F#4 G#4 A#4', .062, .06, .12), ['box', .39, n('C5'), .3, .14]],
    dump: () => [...run('toy', 'C5 A#4 G#4 F#4 E4 D4 C4 A#3', .055, .06, .12), ['kick', .45, 64, .14, .44], ['tom', .45, 96, .14, .2]],
    gas: (r, d) => [...seq(4, i => [['reed', i * .06, 104 * d, .035, .1]]), ['box', .27, n('D4'), .2, .1]],
    rug: () => [['slide', 0, 330, .34, .26, 90, .6], ['kick', .38, 58, .16, .5], ['tom', .38, 92, .14, .26], ['clack', .56, 330, .04, .1], ['clack', .68, 300, .04, .07]],
    // ---- the six animal games ----
    merge: (r, d) => [['slide', 0, 300 * d, .06, .28, 370 * d, .3], ['box', .04, n('D5') * d, .22, .12]],
    bigmerge: () => [['tom', 0, 150, .12, .24], ...run('box', 'G4 B4 D5 G5', .06, .3, .12, .02), ['glass', .2, n('G4'), .7, .07]],
    drop: (r, d) => [drop(0, 240 * d, .3, .08), ['tom', .02, 130 * d, .08, .14]],
    kick: (r, d) => [['tom', 0, 140 * d, .1, .28], ...seq(4, i => [drop(.02 + i * .03 + r() * .02, 240 + r() * 260, .17, .05)])],
    danger: () => [['reed', 0, n('F3'), .1, .12], ['reed', .16, n('F3'), .1, .12], ['reed', .32, n('Gb3'), .2, .13]],
    sizzle: r => seq(20, i => [['tick', i * .036 + r() * .02, 340 + r() * 300, .02, (.09 + r() * .09) * Math.min(1, (21 - i) / 8)]]),
    ding: () => [['box', 0, n('G5'), .7, .13], ['glass', 0, n('G4'), .8, .08]],
    burnt: () => [...seq(6, i => [['tick', i * .05, 420 - i * 20, .02, .09]]), ['mum', .3, n('D3'), .28, .15], ['mum', .3, n('Ab3'), .28, .08]],
    serve: (r, d) => [['clack', 0, 460 * d, .05, .2], ['box', .05, n('A4') * d, .12, .12], ['box', .13, n('E5') * d, .34, .14]],
    doorbell: () => [['box', 0, n('E5'), .6, .14], ['glass', 0, n('E4'), .6, .07], ['box', .32, n('C5'), .8, .14], ['glass', .32, n('C4'), .8, .07]],
    angry: (r, d) => [['brass', 0, 131 * d, .09, .16], ['brass', .12, 131 * d, .09, .16], ['brass', .24, 110 * d, .2, .18]],
    'throw': (r, d) => seq(5, i => [['slide', i * .02, (420 - i * 24) * d, .16, .085, (250 - i * 14) * d, .3]]),
    bounce: (r, d) => [['slide', 0, 260 * d, .07, .34, 180 * d, .4], ['clack', 0, 390 * d, .03, .12]],
    caught: (r, d) => [['tom', 0, 185 * d, .09, .28], ['toy', .05, n('D5') * d, .1, .1], ['toy', .12, n('A5') * d, .14, .09]],
    inhole: () => [['clack', 0, 430, .05, .26], ['clack', .09, 360, .05, .2], ['clack', .16, 310, .05, .15], ...run('box', 'E4 A4 C#5 E5', .08, .3, .12, .24)],
    exam: (r, d) => [['clack', 0, 500 * d, .04, .18], ['ep', .03, n('A4') * d, .2, .13]],
    cure: () => [...run('ep', 'C4 F4 A4 C5', .07, .3, .11), ['flute', .26, n('F5'), .3, .06], ['pad', .1, n('F3'), .5, .05]],
    wrong: () => [['reed', 0, n('D4'), .1, .12], ['reed', .13, n('Ab3'), .24, .14]],
    talk: (r, d) => [['blip', 0, 330 * d, .04, .13]],
    pickup: (r, d) => [['slide', 0, 330 * d, .05, .2, 400 * d, .3], ['toy', .035, n('E5') * d, .12, .1]],
    spotted: () => [['toy', 0, n('B4'), .07, .15], ['toy', .08, n('F5'), .26, .15], ['tom', .08, 150, .1, .2]],
    huh: (r, d) => [['mum', 0, n('D4') * d, .08, .13], ['mum', .11, n('G4') * d, .14, .14]],
    hidein: r => [...seq(7, i => [['tick', i * .03 + r() * .015, 330 + r() * 160, .02, .1]]), ['tom', .22, 120, .08, .14]],
    win: () => [...run('toy', 'G4 G4 G4 B4', .09, .07, .13), ['horn', .36, n('D4'), .4, .1], ['toy', .36, n('D5'), .4, .13], ['toy', .36, n('G4'), .4, .08], ['kick', .36, 78, .1, .3]],
    starup: (r, d) => [['box', 0, n('B4') * d, .1, .13], ['box', .07, n('F5') * d, .5, .13], ['glass', .07, n('B4') * d, .6, .06]],
    // ---- toy guns: more cork than crime ----
    click: (r, d) => [['clack', 0, 520 * d, .025, .28], ['tick', .02, 380 * d, .02, .14]],
    gunclick: (r, d) => SOUND.cock(r, d),
    cock: (r, d) => [['clack', 0, 340 * d, .04, .28], ['snap', .006, 240 * d, .03, .16], ['clack', .12, 470 * d, .04, .32], ['kick', .12, 110, .05, .16]],
    reload: r => [...seq(4, i => [['clack', i * .14, 430 + i * 25 + r() * 20, .03, .2]]), ['clack', .62, 320, .05, .3], ['snap', .63, 230, .03, .16], ['kick', .63, 104, .05, .18]],
    holster: (r, d) => [['slide', 0, 230 * d, .1, .14, 160 * d, .7], ['tom', .09, 140 * d, .1, .2]],
    bang: (r, d) => [['kick', 0, 54 * d, .2, .44], ['tom', 0, 92 * d, .18, .36], ['snap', 0, 215 * d, .06, .34], ['slide', 0, 420, .1, .3, 70, .9], ['tom', .16, 80, .14, .14], ['tom', .34, 74, .14, .07]],
    gunshot: (r, d) => SOUND.bang(r, d * .94).concat([['tom', .55, 66, .14, .04]]),
    pew: (r, d) => [['slide', 0, 760 * d, .15, .24, 190 * d, .5], ['dew', .13, 210, .06, .08]],
    ricochet: (r, d) => [['kick', 0, 80, .06, .24], ['slide', .02, 720 * d, .34, .15, 470 * d, .12], ['clack', .4, 540, .03, .1]],
  };
  S.NAMES = Object.keys(SOUND); S.has = k => Object.prototype.hasOwnProperty.call(SOUND, k);
  S.make = function (name, take = 0){ const r = dice(take + 1 + name.length * 31), d = take ? 0.955 + r() * 0.09 : 1; return T.mix(SOUND[name](r, d).filter(l => l[2] > 0)); };
  return S;
});
