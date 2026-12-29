// The inventor's three tunes, written here as notes; music.js says how to read them and plays them. The first is his: plucked like the Algerian mandole
// of a neighbourhood wedding, in six, and it keeps losing its place and finding it again. The leg's has a shape of three notes that stops short, and at
// last a fourth one comes to stand beside them. The third is for the evenings on the wall. All three were made up for this; none is an old song.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;
  const part = (base, chords, mel, more) => Object.assign({}, base, { chords: chords.split(' '), mel }, more);
  // "Three Screws Left Over"
  const him = { meter: 3, voice: 'pluck', melVol: 0.12, pad: 0.026, padVoice: 'warm', low: 'A3', bass: 0.075, bassPat: '0 - - 2 - - | 0 - - 1 - 2', arp: 0.026, arpPat: '- 1 2 - 1 2', arpVoice: 'string', drums: { kick: 'x - - o - -', tom: '- - o - - o', clack: '- - - - o -' } };
  P['inv-him'] = { title: 'Three Screws Left Over', bpm: 104, loop: true, gap: 2, echo: [0.75, 0.16], again: [{ counter: 0.026, counterVoice: 'reed' }, { voice: 'reed', melVol: 0.075, duet: 0.4, duetVoice: 'pluck' }], parts: [
    part(him, 'F C7 F Bb F Gm C7 F', 'A4 - C5 A4 - F4 | G4 - E4 G4 Bb4 - | A4 F4 A4 C5 - - | D5 - C5 Bb4 - G4 | A4 - F4 A4 - C5 | Bb4 - A4 G4 - - | E4 G4 Bb4 A4 G4 E4 | F4 - - - - -'),
    part(him, 'Dm A7 Dm Gm Dm Bb A7 A7', 'D5 - C#5 D5 - A4 | Bb4 - A4 G4 - A4 | F4 A4 D5 F5 - E5 | D5 - Bb4 D5 - - | A4 - F4 D4 - F4 | G4 F4 G4 Bb4 - - | A4 - - Bb4 - A4 | C#5 - - - E4 -', { arpPat: '- 2 1 - 2 1' }),
    part(him, 'F Dm Gm C7 Am Bb C7 F', 'C5 - F5 E5 - C5 | D5 - A4 D5 - - | Bb4 D5 C5 Bb4 - G4 | E5 - D5 C5 - - | C5 E5 C5 A4 - C5 | D5 - Bb4 F4 - G4 | Bb4 A4 G4 E4 - G4 | F4 - A4 F4 - -')] };
  // "Three, and Then One"
  const step = { voice: 'ep', melVol: 0.09, pad: 0.044, padVoice: 'choir', low: 'G3', bass: 0.06, bassVoice: 'round', arp: 0.02, arpPat: '- - - - 1 - 2 -', arpVoice: 'box' };
  P['inv-leg'] = { title: 'Three, and Then One', bpm: 76, loop: true, gap: 1, echo: [1.5, 0.24], again: [{ voice: 'flute', melVol: 0.07, counter: 0.03, counterVoice: 'string' }], parts: [
    part(step, 'G Em Cadd9 D G Bm C Dsus', 'D4 G4 B4 - - - - - | E4 G4 B4 - - - - - | E4 G4 D5 - - - C5 - | A4 _ _ _ - - - - | D4 G4 B4 - - - A4 - | F#4 A4 D5 - - - - - | C5 _ B4 _ G4 _ E4 _ | G4 _ _ _ A4 _ _ _', { drums: { tom: 'o o o - - - - -' } }),
    part(step, 'G Em Cadd9 D Em C G/D D', 'D4 G4 B4 D5 _ _ - - | B4 _ G4 _ E4 _ - - | E4 G4 C5 E5 _ _ D5 _ | A4 _ _ _ F#4 _ A4 _ | G4 B4 E5 D5 _ _ B4 _ | C5 _ G4 _ E4 _ G4 _ | B4 _ _ A4 G4 _ D4 _ | A4 _ _ _ - - - -', { drums: { tom: 'o o o x - - - -', tick: '- - - - o - o -' }, arpPat: '- 1 2 1 3 1 2 1' }),
    part(step, 'C D Bm Em C D G G', 'E5 _ C5 _ G4 _ C5 _ | D5 _ A4 _ F#4 _ A4 _ | B4 _ D5 _ F#5 _ D5 _ | E5 _ _ _ B4 _ - - | C5 D5 E5 G5 _ _ E5 _ | D5 _ C5 _ A4 _ F#4 _ | G4 _ _ B4 D5 _ B4 _ | G4 _ _ _ _ _ - -', { drums: { tom: 'x - o - x - o -', tick: '- o - o - o - o' }, arpPat: '0 1 2 1 3 1 2 1', voice: 'warm', melVol: 0.08 })] };
  // "The Long Way Home, by the Wall"
  const wall = { meter: 3, voice: 'warm', melVol: 0.085, pad: 0.042, padVoice: 'pad', low: 'G3', bass: 0.05, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0.02, arpPat: '- - 1 - 2 - | - - 2 - 3 -', arpVoice: 'glass' };
  P['inv-wall'] = { title: 'The Long Way Home, by the Wall', bpm: 72, loop: true, gap: 2, echo: [1.5, 0.3], again: [{ voice: 'flute', melVol: 0.07 }, { voice: 'ep', duet: 0.35, duetVoice: 'glass' }], parts: [
    part(wall, 'Am7 Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7 Am', 'C5 _ _ B4 A4 _ | F4 _ A4 _ _ _ | B4 _ _ A4 G4 _ | E4 _ _ _ - - | A4 _ _ G4 F4 _ | D4 _ F4 _ A4 _ | G#4 _ _ _ B4 _ | A4 _ _ _ - -'),
    part(wall, 'Fmaj7 G C/E Am7 Dm7 G7sus C C', 'A4 _ C5 _ E5 _ | D5 _ _ B4 G4 _ | C5 _ _ _ G4 _ | A4 _ E4 _ - - | F4 _ A4 _ D5 _ | C5 _ _ _ D5 _ | E5 _ _ _ C5 _ | G4 _ _ _ - -')] };
})(typeof self !== 'undefined' ? self : this);
