// Tunes for the holidays: holiday-valentine, holiday-spring, holiday-summer, holiday-autumn, holiday-winter. All new: none quotes a carol or a song.
// Written here as notes; music.js says how to read them and plays them.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "Paper Hearts": Valentine's. Unhurried, leaning on the off-beats, E flat with sevenths.
  const hearts = { voice: 'reed', counter: 0.03, counterVoice: 'warm', bassVoice: 'round', melVol: 0.07, pad: 0.05, low: 'G3', bass: 0.07, bassPat: '0 _ _ 2 _ _ 0 -', arp: 0.022, arpPat: '- - 1 - - 2 - 3', arpOct: 3, arpVoice: 'ep' };
  P['holiday-valentine'] = { title: 'Paper Hearts', echo: [0.75, 0.2], bpm: 84, loop: true, gap: 4, parts: [
    Object.assign({ chords: ['Ebmaj7', 'Cm7', 'Fm7', 'Bb7', 'Gm7', 'C7', 'Fm7', 'Bb7sus'],
      mel: 'G4 _ _ Bb4 _ _ D5 _ | C5 _ _ _ G4 _ - - | Ab4 _ _ C5 _ _ Eb5 _ | D5 _ _ _ Bb4 _ - - | Bb4 _ _ D5 _ _ F5 _ | E5 _ _ _ C5 _ - - | Eb5 _ _ C5 _ _ Ab4 _ | F4 _ _ _ - - - -' }, hearts),
    Object.assign({ chords: ['Abmaj7', 'Gm7', 'Fm7', 'Ebmaj7', 'Abmaj7', 'Bb7', 'Eb6', 'Eb6'],
      mel: 'C5 _ Eb5 _ C5 _ Ab4 _ | Bb4 _ _ _ G4 _ - - | Ab4 _ C5 _ Ab4 _ F4 _ | G4 _ _ _ _ _ - - | C5 _ Eb5 _ G5 _ Eb5 _ | D5 _ _ F5 _ _ D5 _ | Eb5 _ _ _ Bb4 _ G4 _ | Eb4 _ _ _ - - - -' }, hearts),
  ] };

  // "Little Hooves": spring baby week. A skip on wobbly legs, two beats of three, A major.
  const hoof = { voice: 'toy', drums: { clack: 'x - o x - o', tick: '- o - - o -' }, step: 3, meter: 2, melVol: 0.08, pad: 0.035, low: 'G#3', bass: 0.075, bassPat: '0 - - 2 - -', arp: 0.028, arpPat: '- - 1 - - 2', arpVoice: 'wood' };
  const hoofA = Object.assign({ chords: ['A', 'D', 'A', 'E', 'A', 'D', 'E', 'A'],
    mel: 'C#5 _ A4 E4 _ A4 | F#4 _ A4 D5 _ - | C#5 _ B4 A4 _ C#5 | B4 _ _ E4 _ - | A4 B4 C#5 E5 _ C#5 | D5 _ F#5 D5 _ A4 | B4 _ G#4 E4 _ G#4 | A4 _ _ _ _ -' }, hoof);
  P['holiday-spring'] = { title: 'Little Hooves', echo: [0.67, 0.16], bpm: 84, loop: true, gap: 3, parts: [
    hoofA,
    Object.assign({}, hoof, { chords: ['F#m', 'D', 'A/C#', 'Bm7', 'D', 'C#m7', 'Bm7', 'E'], voice: 'flute', melVol: 0.065,
      mel: 'A4 _ F#4 A4 _ C#5 | D5 _ _ A4 _ - | E5 _ C#5 A4 _ E4 | F#4 _ _ B4 _ - | D5 _ C#5 B4 _ A4 | G#4 _ _ E4 _ - | F#4 _ B4 D5 _ C#5 | B4 _ _ _ _ -' }),
    hoofA,
  ] };

  // "Splash Day": summer. Three, three and two, on wooden bars, G major.
  const splash = { drums: { kick: 'x - - x - - x -', snap: '- - x - - - x -', tick: 'o x o x o x o x' }, voice: 'wood', melVol: 0.125, pad: 0.03, low: 'G3', bass: 0.08, bassPat: '0 - - 2 - - 0 -', arp: 0.024, arpPat: '- 1 2 - 1 - - 2', arpVoice: 'toy' };
  P['holiday-summer'] = { title: 'Splash Day', echo: [0.75, 0.15], bpm: 116, loop: true, gap: 3, parts: [
    Object.assign({ chords: ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'D'],
      mel: 'B4 _ - D5 - - B4 - | G4 - - E4 - - G4 - | A4 _ - F#4 - - A4 - | B4 _ _ - - - D4 E4 | G4 - - B4 - - E5 - | E5 _ C5 - G4 - - - | F#4 - A4 - - A4 C5 - | D5 _ _ - - - - -' }, splash),
    Object.assign({ chords: ['C', 'G/B', 'Am7', 'G', 'C', 'Bm7', 'Am7', 'D7'],
      mel: 'E5 - E5 D5 - C5 - - | D5 - D5 B4 - G4 - - | C5 - C5 B4 - A4 - - | B4 - - G4 - - - - | E5 - E5 D5 - C5 - - | D5 - - F#5 - - D5 - | C5 _ A4 - E4 - G4 - | F#4 _ A4 - D4 - - -' }, splash),
  ] };

  // "Leaf Pile": autumn harvest. Five beats to a bar, so that it never quite lands, E minor.
  const leaf = { bassVoice: 'round', drums: { tom: 'x - - - - - o - - -', tick: '- - o - o - - - o -' }, meter: 5, voice: 'flute', melVol: 0.07, pad: 0.045, low: 'G3', bass: 0.07, bassPat: '0 _ _ - - - 2 _ - -', arp: 0.028, arpPat: '- - 1 - 2 - - - 1 -', arpVoice: 'wood' };
  P['holiday-autumn'] = { title: 'Leaf Pile', echo: [1, 0.2], bpm: 104, loop: true, gap: 4, parts: [
    Object.assign({ chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am7', 'Bm7'],
      mel: 'B4 _ _ A4 G4 _ E4 _ G4 _ | G4 _ _ _ _ _ E4 _ - - | D4 _ G4 _ B4 _ D5 _ B4 _ | A4 _ _ _ _ _ F#4 _ - - | B4 _ _ A4 G4 _ E4 _ G4 _ | C5 _ _ _ _ _ G4 _ - - | A4 _ C5 _ B4 _ A4 _ G4 _ | F#4 _ _ _ _ _ _ _ - -' }, leaf),
    Object.assign({ chords: ['G', 'D/F#', 'Em', 'Bm7', 'C', 'G/B', 'Am7', 'D'],
      mel: 'B4 _ D5 _ D5 _ B4 _ G4 _ | A4 _ _ _ D4 _ - - - - | G4 _ B4 _ B4 _ G4 _ E4 _ | F#4 _ _ _ B3 _ - - - - | E4 _ G4 _ C5 _ E5 _ D5 _ | B4 _ _ _ _ _ G4 _ - - | C5 _ B4 _ A4 _ G4 _ E4 _ | A4 _ _ _ F#4 _ - - - -' }, leaf),
    Object.assign({ chords: ['Em', 'C', 'Bm7', 'Em'], mel: 'B4 _ _ A4 G4 _ E4 _ G4 _ | C5 _ _ _ _ _ G4 _ - - | F#4 _ _ _ D4 _ F#4 _ - - | E4 _ _ _ _ _ _ _ - -' }, leaf),
  ] };

  // "A Thousand Little Lamps": the winter lights festival. Lamps lit one by one: slow threes under wide, warm steps, F major.
  const lamp = { voice: 'box', padVoice: 'choir', drums: { tick: '- - - o - - - - - o - -' }, step: 3, melVol: 0.085, pad: 0.05, low: 'A3', bass: 0.065, bassPat: '0 _ _ _ _ _ 2 _ _ - - -', arp: 0.024, arpPat: '- 1 2 - 1 2 - 1 2 - 1 2', arpOct: 3, arpVoice: 'box' };
  P['holiday-winter'] = { title: 'A Thousand Little Lamps', echo: [1.33, 0.3], bpm: 72, loop: true, gap: 5, parts: [
    Object.assign({ chords: ['Fmaj7', 'Am7', 'Bbmaj7', 'C', 'Fmaj7', 'Dm7', 'Gm7', 'C7sus'],
      mel: 'A4 _ _ _ _ C5 E5 _ _ _ _ - | C5 _ _ G4 _ _ _ _ _ - - - | D5 _ _ _ _ C5 A4 _ _ F4 _ _ | G4 _ _ _ _ _ - - - - - - | A4 _ _ _ _ C5 E5 _ _ _ _ - | F5 _ _ D5 _ _ A4 _ _ - - - | Bb4 _ _ _ _ A4 G4 _ _ D4 _ _ | G4 _ _ _ _ _ _ _ _ - - -' }, lamp),
    Object.assign({ chords: ['Dm7', 'Am7', 'Bbmaj7', 'F/A', 'Gm7', 'C7', 'Fmaj7', 'Fmaj7'],
      mel: 'F4 _ _ A4 _ _ D5 _ _ C5 _ _ | E5 _ _ _ _ _ C5 _ _ - - - | D5 _ _ Bb4 _ _ F4 _ _ A4 _ _ | C5 _ _ _ _ _ A4 _ _ - - - | Bb4 _ _ D5 _ _ F5 _ _ D5 _ _ | E5 _ _ _ _ D5 C5 _ _ Bb4 _ _ | A4 _ _ _ _ _ _ _ _ - - - | - - - - - - - - - - - -',
      and: [{ voice: 'glass', vol: 0.045, mel: '- - - - - - - - - - - - | - - - - - - - - - - - - | - - - - - - - - - - - - | - - - - - - - - - - - - | - - - - - - - - - - - - | - - - - - - - - - - - - | - - - E4 _ _ C4 _ _ - - - | F4 _ _ _ _ _ _ _ _ - - -' }] }, lamp),
  ] };
})(typeof self !== 'undefined' ? self : this);
