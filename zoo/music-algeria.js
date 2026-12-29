// The country's own tunes: alg-yard, alg-beach, alg-forest, alg-night, alg-house, alg-evening, holiday-yennayer, holiday-eid, holiday-summer.
// All new. Each only leans on how a kind of music there moves: the chaabi of Algiers with its walking mandole, the harbour songs of Oran, the 6/8 of
// Kabyle flutes, the imzad (a fiddle with one string) of the south, the unhurried modes of Tlemcen and Algiers. None is a song that exists, none
// is or sounds like a prayer. Twelve notes to the octave, so the quarter tones of the real thing are missing. Sources: the notes of zoo update 4.31.
// Written here as notes; music.js says how to read them and plays them.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "Three Hundred Stairs": the yard on a clear day. A mandole walks up and down the old city, A minor with a bright step before home.
  const walk = { voice: 'mandole', melVol: 0.09, swing: 0.1, pad: 0.032, low: 'G3', bass: 0.075, bassPat: '0 - - 2 0 - 2 -', arp: 0.022, arpPat: '- - 1 2 - - 1 -', arpVoice: 'pluck', drums: { dum: 'x - - - o x - -', tak: '- - x - - - x o', tick: '- o - o - o - o' } };
  const stairs = Object.assign({ chords: ['Am', 'Am', 'Dm', 'Am', 'G', 'F', 'E', 'E'],
    mel: 'A4 - C5 B4 A4 - E4 - | A4 _ _ - - - B4 C5 | D5 - C5 D5 F5 - D5 - | C5 _ _ - A4 - - - | B4 - D5 C5 B4 - G4 - | A4 - C5 B4 A4 - F4 - | G#4 - B4 A4 G#4 - F4 - | E4 _ _ _ - - - -' }, walk);
  P['alg-yard'] = { title: 'Three Hundred Stairs', echo: [0.75, 0.14], bpm: 96, loop: true, gap: 4, again: [{ voice: 'reed', melVol: 0.07 }, { voice: 'mandole', duet: 0.4, duetVoice: 'ep' }], parts: [
    stairs,
    Object.assign({}, walk, { chords: ['Dm', 'G', 'C', 'F', 'Dm', 'E', 'Am', 'Am'], counter: 0.03, counterVoice: 'warm',
      mel: 'F5 - F5 E5 D5 - A4 - | D5 - C5 B4 - - G4 - | E5 - E5 D5 C5 - G4 - | A4 _ _ - C5 D5 C5 - | F4 - G4 A4 D5 - C5 - | B4 - G#4 - E4 - G#4 B4 | C5 - B4 C5 A4 - E4 - | A4 _ _ _ - - - -' }),
    stairs,
  ] };

  // "The Blue Boat": the beach by day. A soft reed over a harbour beat that rocks more than it dances, D minor.
  const boat = { voice: 'reed', melVol: 0.065, pad: 0.045, low: 'A3', bass: 0.07, bassVoice: 'round', bassPat: '0 - - 0 - - 2 -', arp: 0.024, arpPat: '- - 1 - - 2 - 1', arpVoice: 'mandole', drums: { dum: 'x - - o - - o -', tak: '- - - - x - - -', tick: 'o - o - o - o -' } };
  const boatA = Object.assign({ chords: ['Dm', 'Dm', 'Gm', 'Dm', 'C', 'Bb', 'Am', 'Dm'],
    mel: '- - A4 _ Bb4 A4 G4 _ | A4 _ _ _ - - F4 G4 | Bb4 _ A4 G4 _ F4 D4 _ | F4 _ _ _ _ - - - | E4 _ G4 _ C5 _ Bb4 A4 | Bb4 _ _ A4 G4 _ F4 _ | E4 _ F4 _ G4 _ E4 _ | D4 _ _ _ - - - -' }, boat);
  P['alg-beach'] = { title: 'The Blue Boat', echo: [1, 0.22], bpm: 80, loop: true, gap: 5, again: [{ voice: 'gasba' }, { voice: 'ep', melVol: 0.08, duet: 0.35 }], parts: [
    boatA,
    Object.assign({}, boat, { chords: ['F', 'C', 'Gm', 'Dm', 'Bb', 'C', 'Dm', 'Dm'], voice: 'warm', counter: 0.03, counterVoice: 'string',
      mel: 'C5 _ _ A4 F4 _ - - | E4 _ G4 _ C5 _ - - | D5 _ _ Bb4 G4 _ - - | A4 _ _ _ F4 _ D4 _ | F4 _ D4 _ Bb4 _ A4 _ | G4 _ E4 _ C4 _ E4 _ | F4 _ E4 _ D4 _ _ _ | D4 _ _ _ - - - -' }),
    boatA,
  ] };

  // "Broom and Cedar": the forest. A reed flute and a frame drum on a mountain path, six quick beats, G Dorian.
  const path = { voice: 'gasba', melVol: 0.07, step: 3, meter: 2, pad: 0.035, low: 'G3', bass: 0.07, bassPat: '0 - - 0 - 2', arp: 0.024, arpPat: '- 1 - - 2 1', arpVoice: 'mandole', drums: { dum: 'x - - o - -', tak: '- - o - x -' } };
  const pathA = Object.assign({ chords: ['Gm', 'F', 'Gm', 'Dm', 'Gm', 'F', 'C', 'Gm'],
    mel: 'G4 _ A4 Bb4 _ A4 | C5 _ A4 F4 _ - | D5 _ C5 Bb4 A4 G4 | A4 _ _ D4 _ - | G4 A4 Bb4 D5 _ Bb4 | C5 Bb4 A4 F4 _ A4 | E4 _ G4 C5 _ E4 | G4 _ _ _ _ -' }, path);
  P['alg-forest'] = { title: 'Broom and Cedar', echo: [1.33, 0.2], bpm: 66, loop: true, gap: 5, again: [{ voice: 'mandole', melVol: 0.085 }, { voice: 'gasba', duet: 0.3, duetVoice: 'warm' }], parts: [
    pathA,
    Object.assign({}, path, { chords: ['Bb', 'F', 'C', 'Dm', 'Gm', 'F', 'C', 'Gm'], voice: 'mandole', melVol: 0.085,
      mel: 'F5 _ D5 C5 _ Bb4 | A4 _ C5 F4 _ - | E5 _ C5 G4 _ C5 | D5 _ _ A4 _ - | Bb4 _ D5 C5 Bb4 A4 | F4 G4 F4 A4 _ C5 | G4 _ E4 C4 _ E4 | G4 _ _ _ _ -' }),
    pathA,
  ] };

  // "One String": the oasis under the stars. A fiddle with a single string, a far drum, and a great deal of room. Five notes on D.
  const star = { voice: 'imzad', melVol: 0.06, meter: 3, pad: 0.05, low: 'A3', bass: 0.06, bassVoice: 'round', bassPat: '0 _ _ _ _ _', arp: 0.016, arpPat: '- - - 2 - 1', arpVoice: 'glass', drums: { dum: 'o - - - - -', tak: '- - - - o -' }, drumVol: 0.7 };
  P['alg-night'] = { title: 'One String', echo: [1.5, 0.3], bpm: 52, loop: true, gap: 6, again: [{ voice: 'gasba', melVol: 0.055 }, { arpVoice: 'mandole', arp: 0.022 }], parts: [
    Object.assign({ chords: ['Dm', 'Dm', 'C', 'Dm', 'F', 'C', 'Dm', 'Dm'],
      mel: 'A4 _ _ G4 A4 _ | F4 _ D4 _ - - | G4 _ _ F4 G4 C4 | D4 _ _ _ - - | C5 _ _ A4 G4 _ | G4 _ F4 G4 C4 _ | F4 _ D4 _ C4 _ | D4 _ _ _ _ -' }, star),
    Object.assign({ chords: ['F', 'F', 'C', 'Dm', 'Gm', 'F', 'C', 'Dm'],
      mel: 'D5 _ _ C5 A4 _ | C5 _ A4 _ - - | G4 _ A4 _ F4 _ | D4 _ _ _ - - | D4 _ G4 _ _ - | A4 _ F4 _ C4 _ | G4 _ F4 _ C4 _ | D4 _ _ _ _ -' }, star),
  ] };

  // "The Courtyard": the house by day. Three easy beats round a fountain, G with its seventh let down.
  const court = { voice: 'mandole', melVol: 0.08, meter: 3, pad: 0.045, low: 'G3', bass: 0.065, bassVoice: 'round', bassPat: '0 - - - 2 -', arp: 0.022, arpPat: '- - 1 - 2 -', arpVoice: 'box', drums: { dum: 'o - - - - -', tick: '- - o - o -' } };
  const courtA = Object.assign({ chords: ['G', 'F', 'G', 'C', 'G', 'Am', 'F', 'G'],
    mel: 'D4 _ G4 _ B4 A4 | C5 _ A4 _ F4 _ | D5 _ B4 D5 C5 G4 | E4 _ G4 _ C5 _ | B4 _ G4 A4 _ D4 | C5 _ A4 B4 E4 _ | F4 _ A4 _ C5 A4 | G4 _ _ _ - -' }, court);
  P['alg-house'] = { title: 'The Courtyard', echo: [1, 0.22], bpm: 84, loop: true, gap: 5, again: [{ voice: 'flute', melVol: 0.06 }, { voice: 'ep', duet: 0.35 }], parts: [
    courtA,
    Object.assign({}, court, { chords: ['Em', 'C', 'F', 'G', 'Am', 'C', 'F', 'G'], voice: 'string', melVol: 0.07, counter: 0.03, counterVoice: 'warm',
      mel: 'G4 _ E4 _ B4 _ | C5 _ G4 E4 G4 _ | A4 _ C5 _ F5 _ | D5 _ B4 G4 D5 _ | E5 _ D5 B4 C5 A4 | G4 _ E4 _ C5 _ | A4 _ F4 A4 C5 _ | D5 _ _ G4 - -' }),
    courtA,
  ] };

  // "Lanterns on the Steps": the yard on an evening in Ramadan, when supper is over and nobody goes home. Plucked and quiet, the mode called Zidane, on D.
  const steps = { voice: 'mandole', melVol: 0.08, swing: 0.12, pad: 0.036, low: 'G3', bass: 0.065, bassVoice: 'round', bassPat: '0 - - - 0 - 2 -', arp: 0.02, arpPat: '- - 2 - - 1 - 2', arpVoice: 'box', drums: { dum: 'x - - o - - - -', tak: '- - - - x - - o' }, drumVol: 0.8 };
  P['alg-evening'] = { title: 'Lanterns on the Steps', echo: [1.5, 0.24], bpm: 74, loop: true, gap: 5, again: [{ voice: 'string', melVol: 0.07 }, { duet: 0.35, duetVoice: 'warm' }], parts: [
    Object.assign({ chords: ['D', 'Gm', 'Cm', 'D', 'Gm', 'Eb', 'Cm', 'D'],
      mel: 'A4 - F#4 - G4 A4 - - | Bb4 - G4 A4 - - D4 - | Eb4 - G4 - C5 - Bb4 - | A4 _ _ - - - - - | D5 - C5 Bb4 A4 - G4 - | G4 - Bb4 - Eb4 - - - | C4 - Eb4 - G4 F#4 Eb4 - | D4 _ _ _ - - - -' }, steps),
    Object.assign({ chords: ['Gm', 'F', 'Eb', 'D', 'Gm', 'Cm', 'D', 'D'],
      mel: 'Bb4 - D5 - G4 - - - | A4 - C5 - F4 - - - | G4 - Bb4 - Eb5 - D5 - | C5 - Bb4 A4 F#4 - - - | G4 - A4 Bb4 D5 - Bb4 - | C5 - A4 - Eb4 - G4 - | F#4 - G4 - Eb4 - - - | D4 _ _ _ - - - -' }, steps),
  ] };

  // "The Big Dish": Yennayer. Everybody claps and somebody has a flute, D minor with a sunny sixth now and then.
  const dish = { voice: 'gasba', melVol: 0.075, pad: 0.03, low: 'A3', bass: 0.075, bassPat: '0 - 0 - 2 - 0 -', arp: 0.026, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'mandole', drums: { dum: 'x - - x - - x -', tak: '- - x - - - x -', clack: '- - - - o - - o' } };
  const dishA = Object.assign({ chords: ['Dm', 'C', 'Dm', 'Am', 'Dm', 'C', 'G', 'Dm'],
    mel: 'D4 F4 A4 - A4 G4 F4 - | G4 - E4 G4 C5 - G4 - | A4 F4 D4 F4 A4 - D5 - | C5 _ A4 _ E4 - - - | D5 - C5 A4 F4 - A4 - | G4 - C5 - E4 F4 G4 - | B4 A4 G4 - D4 - G4 - | D4 _ _ _ - - - -' }, dish);
  P['holiday-yennayer'] = { title: 'The Big Dish', echo: [0.75, 0.16], bpm: 106, loop: true, gap: 3, again: [{ voice: 'mandole', melVol: 0.09 }, { voice: 'gasba', duet: 0.35, duetVoice: 'reed' }], parts: [
    dishA,
    Object.assign({}, dish, { chords: ['F', 'C', 'Gm', 'Dm', 'F', 'C', 'Am', 'Dm'], voice: 'mandole', melVol: 0.09,
      mel: 'A4 - C5 - F5 _ C5 - | E5 D5 C5 - G4 - - - | Bb4 - D5 - G4 A4 Bb4 - | A4 _ F4 _ D4 - - - | C5 C5 A4 - F4 - A4 C5 | G4 - E4 - C4 D4 E4 - | A4 - C5 B4 A4 - E4 - | D4 _ _ _ - - - -' }),
    dishA,
  ] };

  // "New Socks": Eid. Up early, going from door to door with a plate, C major in six.
  const socks = { voice: 'box', melVol: 0.085, step: 3, meter: 2, pad: 0.036, low: 'G3', bass: 0.07, bassPat: '0 - - 2 - -', arp: 0.026, arpPat: '- - 1 - 1 2', arpVoice: 'mandole', drums: { dum: 'x - - o - -', tak: '- - o - - x', tick: '- o - - o -' } };
  P['holiday-eid'] = { title: 'New Socks', echo: [0.67, 0.18], bpm: 82, loop: true, gap: 4, again: [{ voice: 'flute', melVol: 0.065 }, { duet: 0.4, duetVoice: 'glass' }], parts: [
    Object.assign({ chords: ['C', 'F', 'C', 'G', 'Am', 'F', 'G', 'C'],
      mel: 'E4 _ G4 C5 _ E5 | C5 A4 _ F4 _ A4 | G4 _ C5 G4 E4 _ | B4 _ D5 G4 _ - | A4 B4 C5 E5 _ C5 | A4 _ C5 F4 A4 _ | D5 _ B4 G4 A4 B4 | C5 _ _ _ _ -' }, socks),
    Object.assign({ chords: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'G', 'G'],
      mel: 'F5 _ E5 C5 _ A4 | G4 _ C5 E4 _ G4 | F4 _ A4 D5 _ F4 | E4 _ _ A4 _ - | C5 _ D5 F5 _ C5 | E5 _ D5 C5 G4 _ | D5 C5 B4 G4 _ D4 | G4 _ _ _ _ -' }, socks),
  ] };

  // "The Whole Street": the fifth of July. A small band that learned one tune this morning and is very proud of it, F major.
  const street = { voice: 'horn', melVol: 0.065, pad: 0.032, low: 'A3', bass: 0.08, bassPat: '0 - 2 - 0 - 2 -', arp: 0.024, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'mandole', drums: { dum: 'x - - - x - - -', snap: '- - x - - - x o', tick: 'o x o x o x o x' } };
  const streetA = Object.assign({ chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C7', 'C', 'F'],
    mel: 'C4 - F4 - A4 - G4 A4 | C5 - G4 - E4 _ - - | D5 - C5 A4 F4 - D4 - | Bb4 _ A4 G4 F4 - - - | A4 - C5 - F5 - C5 A4 | Bb4 - G4 - E4 - C4 - | A4 - G4 E4 C4 - E4 - | F4 _ _ _ - - - -' }, street);
  P['holiday-summer'] = { title: 'The Whole Street', echo: [0.75, 0.15], bpm: 108, loop: true, gap: 3, again: [{ voice: 'reed', melVol: 0.07 }, { voice: 'mandole', melVol: 0.09, duet: 0.35, duetVoice: 'horn' }], parts: [
    streetA,
    Object.assign({}, street, { chords: ['Bb', 'F', 'Gm', 'C', 'Dm', 'A', 'Bb', 'C'], voice: 'warm', melVol: 0.07,
      mel: 'D5 - D5 - Bb4 - F4 - | C5 _ A4 - F4 - - - | Bb4 - A4 G4 D4 - G4 - | C5 - E4 - G4 _ - - | A4 - D5 - F5 E5 D5 - | C#5 - E5 - A4 _ - - | D5 C5 Bb4 - F4 - Bb4 - | C5 _ G4 _ E4 - - -' }),
    streetA,
  ] };
})(typeof self !== 'undefined' ? self : this);
