// Tunes for the places outside the yard: beach, forest, night, snow. Written here as notes; music.js says how to read them and plays them.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "Tide Pools": the beach. Two slow swings to a bar, in and out like small waves, D major.
  const wave = { bassVoice: 'round', drums: { tick: 'x - - o - -' }, step: 3, meter: 2, voice: 'flute', melVol: 0.07, pad: 0.05, bass: 0.07, bassPat: '0 _ _ _ _ _', low: 'A3', arp: 0.03, arpPat: '0 - 1 2 - 1', arpVoice: 'box', arpOct: 4 };
  const beachA2 = Object.assign({ chords: ['D', 'D', 'Gmaj7', 'Gmaj7', 'G', 'D/F#', 'A7', 'D'],
    mel: 'D4 _ E4 A4 _ G4 | F#4 _ _ _ _ - | B4 _ A4 D4 _ F#4 | G4 _ _ _ _ - | G4 _ B4 D5 _ B4 | A4 _ F#4 D4 _ - | E4 _ F#4 G4 _ C#4 | D4 _ _ _ _ _' }, wave);
  P.beach = { title: 'Tide Pools', echo: [1, 0.3], again: [{ voice: 'ep', duet: 0.35 }, { counter: 0.035, counterVoice: 'warm' }], bpm: 54, loop: true, gap: 5, parts: [
    Object.assign({ chords: ['D', 'D', 'Gmaj7', 'Gmaj7', 'D/F#', 'Em7', 'A7sus', 'A'],
      mel: 'D4 _ E4 A4 _ G4 | F#4 _ _ _ _ - | B4 _ A4 D4 _ F#4 | G4 _ _ _ _ - | F#4 _ A4 D5 _ C#5 | B4 _ _ G4 _ - | E4 _ D4 G4 _ E4 | C#4 _ _ _ _ -' }, wave),
    beachA2,
    Object.assign({ chords: ['Bm', 'F#m', 'G', 'D', 'Em7', 'A', 'G', 'A7'],
      mel: 'D5 _ _ C#5 _ B4 | A4 _ _ F#4 _ - | B4 _ _ A4 _ G4 | F#4 _ _ _ _ - | G4 _ F#4 E4 _ G4 | A4 _ _ E4 _ - | B4 _ A4 G4 _ D4 | E4 _ _ _ _ -' }, wave),
    beachA2,
  ] };

  // "Under the Ferns": the forest path. A curious walk in the Dorian mode on D, off-beats a little late.
  const walk = { drums: { tom: 'x - - o - - o -', clack: '- - o - - - - o', tick: 'o - o - o - o -' }, swing: 0.14, voice: 'wood', melVol: 0.115, pad: 0.04, low: 'A3', bass: 0.075, bassPat: '0 - - - 2 - - -', arp: 0.028, arpPat: '- - 1 - - - 2 -', arpVoice: 'pluck' };
  const fernA = Object.assign({ chords: ['Dm', 'G', 'Dm', 'C', 'F', 'G', 'Am', 'Dm'],
    mel: 'D4 - A4 - G4 _ F4 - | B4 _ A4 _ G4 - - - | F4 - G4 F4 D4 _ - - | E4 _ _ _ - - D4 E4 | F4 - C5 - A4 _ G4 - | B4 _ G4 _ D4 - - - | E4 - G4 E4 C4 _ E4 - | D4 _ _ _ - - - -' }, walk);
  P.forest = { title: 'Under the Ferns', echo: [1.5, 0.24], again: [{ voice: 'reed', melVol: 0.075 }, { voice: 'pluck', duet: 0.4 }], bpm: 92, loop: true, gap: 4, parts: [
    fernA,
    Object.assign({}, walk, { chords: ['F', 'C', 'G', 'Dm', 'F', 'C', 'Em7', 'A7sus'], voice: 'warm', melVol: 0.07,
      mel: 'C5 _ _ A4 F4 _ - - | G4 _ _ E4 C4 _ - - | D5 _ B4 _ G4 _ B4 - | A4 _ _ _ - - - - | A4 - C5 A4 F4 - A4 - | G4 - E4 - C5 _ - - | B4 _ G4 - E4 _ G4 - | A4 _ _ _ E4 - - -' }),
    fernA,
  ] };

  // "Moon Window": night. Three slow beats, mostly silence, A flat with a raised fourth.
  const moon = { padVoice: 'choir', bassVoice: 'round', meter: 3, voice: 'glass', melVol: 0.075, pad: 0.05, low: 'G3', bass: 0.055, bassPat: '0 _ _ _ _ _', arp: 0.02, arpPat: '- - 2 _ 1 _', arpOct: 3, arpVoice: 'box' };
  P.night = { title: 'Moon Window', echo: [2, 0.4], again: [{ voice: 'flute', melVol: 0.06 }, { voice: 'box', duet: 0.35 }], bpm: 56, loop: true, gap: 8, parts: [
    Object.assign({ chords: ['Abmaj7', 'Bb/Ab', 'Abmaj7', 'Eb/G', 'Fm7', 'Gm7', 'Abmaj7', 'Bbsus'],
      mel: 'C5 _ _ _ Bb4 _ | F4 _ _ _ - - | Eb4 _ G4 _ C5 _ | Bb4 _ _ _ _ _ | Ab4 _ _ _ G4 _ | F4 _ D4 _ - - | Eb4 _ _ _ G4 _ | F4 _ _ _ _ _' }, moon),
    Object.assign({ chords: ['Cm7', 'Gm7', 'Abmaj7', 'Eb', 'Fm7', 'Cm7', 'Abmaj7', 'Bbsus'],
      mel: 'Eb5 _ _ _ D5 _ | Bb4 _ _ _ - - | C5 _ Ab4 _ Eb4 _ | G4 _ _ _ _ _ | Ab4 _ C5 _ Eb5 _ | D5 _ C5 _ G4 _ | Ab4 _ _ _ Bb4 _ | F4 _ _ _ - -' }, moon),
    Object.assign({ chords: ['Abmaj7', 'Bb/Ab', 'Eb', 'Eb'], mel: 'C5 _ _ _ Bb4 _ | F4 _ _ _ Bb4 _ | G4 _ _ _ _ _ | - - - - - -' }, moon),
  ] };

  // "First Flakes": snow. Every phrase drifts down and settles, A major.
  const flake = { voice: 'box', padVoice: 'choir', bassVoice: 'round', melVol: 0.07, pad: 0.05, low: 'G#3', bass: 0.06, bassPat: '0 _ _ _ _ _ - -', arp: 0.022, arpPat: '- 2 - 1 - 2 - 1', arpVoice: 'wood', arpOct: 4 };
  P.snow = { title: 'First Flakes', echo: [1.5, 0.34], again: [{ voice: 'glass', duet: 0.35 }, { voice: 'flute', melVol: 0.06, counter: 0.03 }], bpm: 66, loop: true, gap: 6, parts: [
    Object.assign({ chords: ['A', 'E/G#', 'F#m7', 'Dmaj7', 'A/C#', 'Bm7', 'Dmaj7', 'Esus'],
      mel: 'E5 _ C#5 _ B4 _ - - | B4 _ G#4 _ E4 _ - - | A4 _ _ _ E5 _ C#5 _ | A4 _ F#4 _ _ _ - - | E4 _ A4 _ C#5 _ E5 _ | D5 _ _ _ B4 _ - - | C#5 _ A4 _ F#4 _ A4 _ | B4 _ _ _ _ _ - -' }, flake),
    Object.assign({ chords: ['F#m', 'C#m7', 'D', 'A', 'Bm7', 'C#m7', 'D', 'E'],
      mel: 'F#4 _ _ _ A4 _ G#4 _ | E4 _ _ _ - - - - | F#4 _ A4 _ D5 _ C#5 _ | A4 _ _ _ - - - - | B4 _ D5 _ F#5 _ D5 _ | E5 _ _ _ G#4 _ - - | A4 _ F#4 _ D4 _ F#4 _ | G#4 _ _ _ _ _ - -' }, flake),
    Object.assign({ chords: ['A', 'E/G#', 'F#m7', 'Dmaj7', 'D', 'E', 'A', 'A'],
      mel: 'E5 _ C#5 _ B4 _ - - | B4 _ G#4 _ E4 _ - - | A4 _ _ _ E5 _ C#5 _ | A4 _ F#4 _ _ _ - - | F#4 _ A4 _ D5 _ _ _ | B4 _ _ _ G#4 _ - - | A4 _ _ _ _ _ _ _ | - - - - - - - -' }, flake),
  ] };
})(typeof self !== 'undefined' ? self : this);
