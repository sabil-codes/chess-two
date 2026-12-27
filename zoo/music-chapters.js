// Tunes for story chapters 7 to 12, ch7 to ch12. They loop, because a scene waits for a tap and nobody knows how long it lasts.
// Written here as notes; music.js says how to read them and plays them.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // Chapter 7, The Vet's Visit: "Warm Hands". An old, kind walk with a bag in one hand, A flat.
  const vet = { voice: 'reed', counter: 0.03, counterVoice: 'ep', bassVoice: 'round', drums: { tick: '- - o - - - o -' }, melVol: 0.075, pad: 0.04, low: 'G3', bass: 0.08, bassPat: '0 - - - 2 - - -', arp: 0.028, arpPat: '- - 1 - - - 1 -', arpVoice: 'ep' };
  const vetA = Object.assign({ chords: ['Ab', 'Fm', 'Bbm7', 'Eb7', 'Ab', 'Db', 'Eb7', 'Ab'],
    mel: 'Eb4 _ - C4 Eb4 _ Ab4 _ | G4 _ Ab4 _ F4 _ - - | Db4 _ - F4 Bb4 _ Ab4 _ | G4 _ _ _ Eb4 _ - - | C5 _ - Ab4 C5 _ Eb5 _ | Db5 _ Bb4 _ Ab4 _ - - | G4 _ - Bb4 Eb4 _ G4 _ | Ab4 _ _ _ - - - -' }, vet);
  P.ch7 = { title: 'Warm Hands', echo: [1, 0.16], bpm: 88, loop: true, gap: 4, parts: [
    vetA,
    Object.assign({ chords: ['Fm', 'C7', 'Fm', 'Bb7', 'Eb', 'Cm7', 'Bbm7', 'Eb7'],
      mel: 'Ab4 _ G4 _ F4 _ C4 _ | E4 _ _ _ G4 _ - - | Ab4 _ Bb4 _ C5 _ Ab4 _ | D5 _ _ _ Bb4 _ - - | Eb5 _ - D5 Bb4 _ G4 _ | C5 _ _ _ Eb4 _ - - | F4 _ Ab4 _ Db5 _ Bb4 _ | G4 _ _ _ Bb4 _ - -' }, vet),
    vetA,
  ] };

  // Chapter 8, The Lost Duckling: "Did You Hear That". A call, then only its echo, B minor; at last an answer, in D.
  const lost = { voice: 'box', padVoice: 'choir', bassVoice: 'round', melVol: 0.09, pad: 0.05, low: 'G3', bass: 0.06, bassPat: '0 _ _ _ _ _ - -' };
  P.ch8 = { title: 'Did You Hear That', echo: [2, 0.42], again: [{ voice: 'flute', arp: 0.022, arpPat: '- - 1 - - - 2 -', arpVoice: 'glass' }, { duet: 0.4 }], bpm: 70, loop: true, gap: 5, parts: [
    Object.assign({ chords: ['Bm', 'G', 'Em7', 'F#sus', 'Bm', 'G', 'A', 'F#'],
      mel: 'F#4 _ B4 _ _ _ - - | - - - - - - - - | E4 _ B4 _ A4 _ - - | - - - - - - - - | F#4 _ B4 _ D5 _ C#5 _ | B4 _ _ _ G4 _ - - | A4 _ C#5 _ E4 _ _ _ | F#4 _ _ _ _ _ - -',
      and: [{ voice: 'flute', vol: 0.035, mel: '- - - - - - - - | F#4 _ B4 _ _ _ - - | - - - - - - - - | C#4 _ F#4 _ _ _ - - | - - - - - - - - | - - - - - - - - | - - - - - - - - | - - - - - - - -' }] }, lost),
    Object.assign({ chords: ['D', 'A/C#', 'G', 'D/F#', 'Em7', 'A7', 'D', 'D'], arp: 0.024, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'pluck', arpOct: 3,
      mel: 'A4 _ D5 _ _ _ E5 _ | C#5 _ _ _ A4 _ - - | B4 _ D5 _ G4 _ B4 _ | A4 _ _ _ - - - - | G4 _ B4 _ E5 _ D5 _ | C#5 _ _ _ E4 _ G4 _ | F#4 _ _ _ D4 _ _ _ | - - - - - - - -',
      and: [{ voice: 'flute', vol: 0.04, mel: '- - - - - - - - | - - - - - - - - | - - - - - - - - | - - F#4 _ A4 _ - - | - - - - - - - - | - - - - - - - - | - - - - - - - - | A4 _ D5 _ _ _ - -' }] }, lost),
  ] };

  // Chapter 9, Baby Boom: "One, Two, Three". One small tune, then a second on top of it, then a third: three eggs. D major.
  const egg = { drums: { kick: 'x - - - x - - -', snap: '- - x - - - x -', tick: 'o x o x o x o x' }, pad: 0.03, low: 'A3', bass: 0.075, bassPat: '0 - - - 0 - - -', chords: ['D', 'Bm', 'G', 'A'], voice: 'wood', melVol: 0.115,
    mel: 'F#4 - A4 - D4 - - - | F#4 - B4 - D4 - - - | G4 - B4 - D5 - B4 - | A4 - E4 - - - - -' };
  const second = { voice: 'warm', vol: 0.055, mel: 'A3 _ D4 _ F#4 _ _ - | B3 _ D4 _ F#4 _ _ - | B3 _ D4 _ G4 _ _ - | C#4 _ E4 _ A4 _ _ -' };
  const third = { voice: 'bell', vol: 0.065, mel: 'A4 _ _ _ D5 _ _ _ | D5 _ _ _ C#5 _ B4 _ | B4 _ _ _ D5 _ E5 _ | C#5 _ _ _ _ _ - -' };
  P.ch9 = { title: 'One, Two, Three', echo: [0.75, 0.14], again: [{ duet: 0.4 }], bpm: 120, loop: true, gap: 2, parts: [
    egg, Object.assign({}, egg, { and: [second] }), Object.assign({}, egg, { and: [second, third] }),
    Object.assign({}, egg, { chords: ['Em7', 'A7', 'F#m7', 'Bm7', 'Em7', 'A7', 'D', 'D'],
      mel: 'G4 - B4 - E5 - D5 - | C#5 - - A4 - - E4 - | A4 - C#5 - E5 - C#5 - | D5 - - B4 - - F#4 - | G4 - B4 - E5 - G5 - | E5 - - C#5 - - A4 - | F#4 - A4 - D5 - - - | - - - - - - - -' }),
  ] };

  // Chapter 10, The Big Snow: "All of Us in One Room". Long, slow notes for the white outside, F minor; then the warm room, A flat.
  const deep = { padVoice: 'choir', bassVoice: 'round', arp: 0.014, arpPat: '- - - 2 - - - - | - - - - - 3 - -', arpVoice: 'box', voice: 'flute', melVol: 0.07, pad: 0.06, low: 'G3', bass: 0.07, bassPat: '0 _ _ _ _ _ _ _' };
  P.ch10 = { title: 'All of Us in One Room', echo: [1.5, 0.3], again: [{ voice: 'reed', counter: 0.03 }, { duet: 0.4 }], bpm: 60, loop: true, gap: 5, parts: [
    Object.assign({ chords: ['Fm', 'Dbmaj7', 'Ab', 'Eb', 'Fm', 'Dbmaj7', 'Bbm7', 'C7sus'],
      mel: 'C5 _ _ _ _ _ Ab4 _ | F4 _ _ _ _ _ _ _ | Eb4 _ _ _ C5 _ Bb4 _ | G4 _ _ _ _ _ - - | C5 _ _ _ _ _ Eb5 _ | F4 _ Ab4 _ C5 _ _ _ | Db5 _ _ _ Bb4 _ F4 _ | G4 _ _ _ _ _ - -' }, deep),
    Object.assign({}, deep, { chords: ['Ab', 'Eb/G', 'Fm7', 'Db', 'Ab/C', 'Bbm7', 'Eb7sus', 'Ab'], voice: 'warm', arp: 0.026, arpPat: '- 1 2 1 - 1 2 1', arpOct: 3, arpVoice: 'pluck',
      mel: 'Eb4 _ Ab4 _ Bb4 _ C5 _ | Bb4 _ _ _ _ _ - - | Ab4 _ C5 _ Eb5 _ C5 _ | Db5 _ _ _ Ab4 _ - - | Eb5 _ _ _ C5 _ Ab4 _ | F4 _ Bb4 _ Db5 _ _ _ | Bb4 _ _ _ Eb4 _ Bb4 _ | Ab4 _ _ _ _ _ _ _' }),
  ] };

  // Chapter 11, Letters from Forever Homes: "With Love From". Three beats, a page turned slowly, B flat.
  const letter = { voice: 'ep', bassVoice: 'round', counter: 0.03, counterVoice: 'string', meter: 3, melVol: 0.085, pad: 0.045, low: 'A3', bass: 0.065, bassPat: '0 _ _ _ - -', arp: 0.026, arpPat: '- 1 2 3 2 1', arpOct: 3, arpVoice: 'box' };
  const letterEnd = Object.assign({ chords: ['Bb', 'F/A', 'Gm7', 'Ebmaj7', 'Gm7', 'Ebmaj7', 'F7', 'Bb'],
    mel: 'F4 _ Bb4 _ C5 _ | A4 _ _ _ C5 _ | D5 _ _ _ C5 _ | Bb4 _ G4 _ _ _ | D5 _ F5 _ D5 _ | Bb4 _ _ _ G4 _ | A4 _ C5 _ Eb4 _ | D4 _ _ _ - -' }, letter);
  P.ch11 = { title: 'With Love From', echo: [1, 0.2], bpm: 84, loop: true, gap: 5, parts: [
    Object.assign({ chords: ['Bb', 'F/A', 'Gm7', 'Ebmaj7', 'Bb/D', 'Cm7', 'F7sus', 'F'],
      mel: 'F4 _ Bb4 _ C5 _ | A4 _ _ _ C5 _ | D5 _ _ _ C5 _ | Bb4 _ G4 _ _ _ | F4 _ Bb4 _ D5 _ | Eb5 _ _ _ C5 _ | Bb4 _ _ _ C5 _ | A4 _ _ _ - -' }, letter),
    letterEnd,
    Object.assign({}, letter, { chords: ['Ebmaj7', 'Dm7', 'Cm7', 'Bb', 'Ebmaj7', 'Dm7', 'Cm7', 'F7'], voice: 'warm', melVol: 0.065,
      mel: 'G4 _ Bb4 _ D5 _ | F5 _ _ _ C5 _ | Eb5 _ D5 _ C5 _ | D5 _ _ _ Bb4 _ | G4 _ C5 _ D5 _ | C5 _ A4 _ F4 _ | Eb4 _ G4 _ Bb4 _ | A4 _ _ _ - -' }),
    letterEnd,
  ] };

  // Chapter 12, Open Day: "Everyone Is Here". Doors open, two voices side by side, D major.
  const day = { voice: 'toy', drums: { kick: 'x - - - x - - -', snap: '- - x - - - x - | - - x - - o x o', tick: '- x - x - x - x' }, melVol: 0.085, pad: 0.045, low: 'A3', bass: 0.08, bassPat: '0 - 0 - 2 - 0 -', arp: 0.024, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'pluck' };
  const dayA = Object.assign({ chords: ['D', 'A/C#', 'Bm', 'G', 'D', 'A', 'G', 'A'],
    mel: 'D4 _ F#4 _ A4 _ _ F#4 | E4 _ A4 _ C#5 _ _ _ | D5 _ _ C#5 B4 _ F#4 _ | G4 _ _ _ B4 _ - - | D5 _ _ D5 F#5 _ D5 _ | E5 _ C#5 _ A4 _ - - | B4 _ D5 _ G5 _ F#5 _ | E5 _ _ _ _ _ - -' }, day);
  P.ch12 = { title: 'Everyone Is Here', echo: [0.75, 0.15], bpm: 108, loop: true, gap: 3, parts: [
    dayA,
    Object.assign({}, day, { chords: ['G', 'A', 'F#m7', 'Bm', 'G', 'Em7', 'A7sus', 'A7'], voice: 'warm', melVol: 0.065,
      mel: 'B4 _ _ B4 D5 _ B4 _ | C#5 _ _ _ E5 _ - - | C#5 _ _ B4 A4 _ F#4 _ | B4 _ _ _ - - F#4 _ | B4 _ _ D5 G5 _ D5 _ | E5 _ B4 _ G4 _ B4 _ | A4 _ D5 _ E5 _ D5 _ | C#5 _ _ _ - - - -' }),
    Object.assign({}, day, { chords: ['D', 'A/C#', 'Bm', 'G', 'G', 'A', 'D', 'D'],
      mel: 'D4 _ F#4 _ A4 _ _ F#4 | E4 _ A4 _ C#5 _ _ _ | D5 _ _ C#5 B4 _ F#4 _ | G4 _ _ _ B4 _ - - | B4 _ D5 _ B4 _ G4 _ | A4 _ C#5 _ E5 _ C#5 _ | D5 _ _ _ _ _ A4 _ | D5 _ _ _ - - - -',
      and: [{ voice: 'flute', vol: 0.045, mel: 'A3 _ D4 _ F#4 _ _ D4 | C#4 _ E4 _ A4 _ _ _ | B4 _ _ A4 F#4 _ D4 _ | D4 _ _ _ G4 _ - - | G4 _ B4 _ G4 _ D4 _ | E4 _ A4 _ C#5 _ A4 _ | F#4 _ _ _ _ _ F#4 _ | F#4 _ _ _ - - - -' }] }),
  ] };
})(typeof self !== 'undefined' ? self : this);
