// Tunes for the mountain: the day, work, the night, the war, and afterwards. All of them new; zoo/music.js says how to read them. They lean on how music goes
// in Kabylia: a line of few notes close together, a reed flute, a frame drum in six or in two and three, and a bright step now and then. No song is quoted,
// neither a real one of the resistance nor a hymn. Twelve notes to the octave, so the in-between notes of the real flute are missing.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "Nobody's Mountain": by day. A mandole over a drum in six that walks uphill.
  const day = { step: 3, meter: 2, voice: 'mandole', drums: { dum: 'x - - - x -', tak: '- - x - - o', tick: '- o - o - -' }, melVol: 0.09, pad: 0.034, low: 'G3', bass: 0.075, bassPat: '0 - - 0 - 2', arp: 0.022, arpPat: '- 1 - - 2 1', arpVoice: 'pluck' };
  const dayA = Object.assign({ chords: ['Em', 'Em', 'D', 'Em', 'G', 'Am', 'B7', 'Em'],
    mel: 'E4 _ G4 F#4 E4 - | B4 _ _ A4 G4 - | F#4 _ A4 G4 F#4 E4 | D4 _ E4 _ - - | G4 A4 B4 D5 _ B4 | C5 _ B4 A4 _ - | F#4 A4 B4 _ A4 F#4 | E4 _ _ _ - -' }, day);
  P['wild-day'] = { title: 'Nobody\u2019s Mountain', echo: [0.75, 0.18], bpm: 84, loop: true, gap: 4, again: [{ voice: 'gasba', melVol: 0.075 }, { voice: 'string', melVol: 0.075, duet: 0.35 }], parts: [
    dayA,
    Object.assign({}, day, { chords: ['G', 'D', 'Am', 'Em', 'C', 'G', 'Am', 'B7'], voice: 'gasba', melVol: 0.07, counter: 0.03, counterVoice: 'mandole',
      mel: 'D5 _ _ B4 A4 _ | G4 _ F#4 D4 _ - | C5 _ E5 D5 C5 _ | B4 _ _ G4 _ - | E5 _ D5 C5 _ G4 | B4 _ D5 _ - - | C5 B4 A4 _ E4 _ | D#4 _ F#4 B4 _ -' }),
    dayA,
  ] };

  // "On Three": while there is something to do. Hands, a drum, and a line that goes round until the thing is done.
  const work = { step: 2, meter: 5, voice: 'string', drums: { dum: 'x - - x - - x - - -', tak: '- - o - - o - - x o', tick: '- o - - o - - o - -' }, melVol: 0.07, pad: 0.028, low: 'A3', bass: 0.075, bassPat: '0 - - 0 - - 2 - 1 -', arp: 0.022, arpPat: '- 1 - - 2 - - 1 - 2', arpVoice: 'mandole' };
  const workA = Object.assign({ chords: ['Am', 'G', 'Am', 'E', 'F', 'G'],
    mel: 'A4 - C5 B4 - A4 G4 - A4 - | B4 - D5 B4 - G4 A4 _ - - | C5 - A4 B4 - D5 E5 _ D5 - | B4 - G#4 B4 - A4 E4 _ - - | F4 - A4 C5 - A4 F4 - G4 - | G4 - B4 A4 - G4 E4 _ - -' }, work);
  P['wild-work'] = { title: 'On Three', echo: [0.5, 0.14], bpm: 108, loop: true, gap: 2, again: [{ voice: 'reed', melVol: 0.06 }, { voice: 'mandole', melVol: 0.085, duet: 0.3 }], parts: [
    workA,
    Object.assign({}, work, { chords: ['Dm', 'Am', 'F', 'E'], voice: 'mandole', melVol: 0.085,
      mel: 'F5 - D5 F5 - E5 D5 - C5 - | E5 - C5 A4 - B4 C5 _ - - | A4 - F4 A4 - C5 D5 - C5 - | B4 - E4 G#4 - B4 D5 _ B4 -' }),
    workA,
  ] };

  // "A Name with Nobody in It": at night, up at the Lion's Rock. Hardly anything: a flute, and a long way down.
  const night = { voice: 'gasba', drums: { dum: 'x - - - - - - -', tick: '- - - - - - o -' }, melVol: 0.062, pad: 0.05, low: 'D3', bass: 0.07, bassVoice: 'round', bassPat: '0 _ _ _ _ _ 2 -', arp: 0.018, arpPat: '- - 1 - - 2 - -', arpVoice: 'glass' };
  const nightA = Object.assign({ chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'C', 'Bb', 'Dm'],
    mel: '- - D4 _ _ E4 F4 _ | D4 _ _ _ - - - - | - - Bb4 _ A4 _ G4 _ | A4 _ _ _ _ - - - | - - F4 _ G4 _ A4 _ | E4 _ _ _ - - C4 _ | D4 _ F4 _ _ E4 D4 _ | D4 _ _ _ _ - - -' }, night);
  P['wild-night'] = { title: 'A Name with Nobody in It', echo: [1.5, 0.3], bpm: 58, loop: true, gap: 6, again: [{ voice: 'imzad', melVol: 0.06 }, { voice: 'flute', melVol: 0.07, counter: 0.024 }], parts: [
    nightA,
    Object.assign({}, night, { chords: ['Gm', 'F', 'Bb', 'A'], voice: 'imzad', melVol: 0.058, mel: 'Bb4 _ _ D5 _ _ C5 _ | A4 _ _ G4 F4 _ - - | D4 _ F4 _ _ Bb4 _ _ | C#5 _ _ A4 _ _ - -' }),
    nightA,
  ] };

  // "Bread, Not Done": 1957. One string, and room around it.
  const ash = { voice: 'imzad', drums: { tom: 'x - - - - - - -' }, melVol: 0.066, pad: 0.05, low: 'C3', bass: 0.07, bassVoice: 'round', bassPat: '0 _ _ _ _ _ _ _', arp: 0, arpPat: '- - - - - - - -' };
  const ashA = Object.assign({ chords: ['Cm', 'Cm', 'Fm', 'G', 'Ab', 'Fm', 'G', 'Cm'],
    mel: 'C4 _ _ Eb4 _ _ D4 _ | C4 _ _ _ _ _ - - | F4 _ _ Ab4 _ _ G4 _ | G4 _ _ F4 _ _ Eb4 _ | C5 _ _ _ Ab4 _ _ _ | F4 _ _ Eb4 _ F4 _ _ | D4 _ _ _ B3 _ _ _ | C4 _ _ _ _ - - -' }, ash);
  P['wild-ash'] = { title: 'Bread, Not Done', echo: [1.2, 0.26], bpm: 50, loop: true, gap: 5, again: [{ voice: 'gasba', melVol: 0.055 }, { voice: 'warm', melVol: 0.06, counter: 0.022 }], parts: [
    ashA,
    Object.assign({}, ash, { chords: ['Eb', 'Bb', 'Fm', 'G'], voice: 'warm', melVol: 0.058, mel: 'G4 _ _ Bb4 _ _ Eb5 _ | D5 _ _ _ Bb4 _ _ _ | C5 _ _ Ab4 _ _ F4 _ | G4 _ _ _ _ _ - -' }),
    ashA,
  ] };

  // "What Grows Where the Posts Were": afterwards, and on July 5, 1962. The same mountain, dancing.
  const free = { step: 3, meter: 2, voice: 'gasba', drums: { dum: 'x - o x - -', tak: '- o - - x o', tick: 'o - o o - o' }, melVol: 0.075, pad: 0.034, low: 'A3', bass: 0.08, bassPat: '0 - 2 0 - 1', arp: 0.026, arpPat: '1 - 2 1 2 -', arpVoice: 'mandole' };
  const freeA = Object.assign({ chords: ['A', 'D', 'A', 'E', 'A', 'D', 'E', 'A'],
    mel: 'A4 _ C#5 B4 C#5 E5 | F#5 _ D5 A4 _ - | C#5 E5 _ B4 C#5 A4 | G#4 _ B4 E4 _ - | E5 _ F#5 E5 C#5 A4 | D5 F#5 _ E5 D5 _ | B4 C#5 D5 B4 _ G#4 | A4 _ _ _ - -' }, free);
  P['wild-free'] = { title: 'What Grows Where the Posts Were', echo: [0.5, 0.16], bpm: 116, loop: true, gap: 3, again: [{ voice: 'mandole', melVol: 0.095, duet: 0.35 }, { voice: 'reed', melVol: 0.062, counter: 0.03 }], parts: [
    freeA,
    Object.assign({}, free, { chords: ['F#m', 'D', 'Bm', 'E', 'F#m', 'D', 'Bm', 'E7'], voice: 'mandole', melVol: 0.095,
      mel: 'F#5 _ E5 C#5 _ A4 | D5 _ _ A4 F#4 - | B4 _ D5 F#5 _ D5 | E5 _ B4 G#4 _ - | C#5 F#5 _ C#5 A4 _ | F#4 A4 D5 _ - - | D5 _ B4 F#4 _ B4 | G#4 B4 E5 _ D5 -' }),
    freeA,
  ] };
})(typeof self !== 'undefined' ? self : this);
