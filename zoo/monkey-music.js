// Tunes for the monkey's side story: worry, the back room, a heart opening, the odd door, an honest job, and bongo night.
// Written here as notes; music.js says how to read them and plays them.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;
  // "Pacing": up and down the same few boards, D minor, with holes where the breath should be
  const pace = { voice: 'wood', melVol: 0.11, pad: 0.034, low: 'A3', bass: 0.08, bassPat: '0 - 2 - 0 - 2 -', arp: 0.02, arpPat: '- 1 - - - 1 - -', arpVoice: 'pluck' };
  P['monk-worry'] = { title: 'Pacing', bpm: 92, level: 1.25, loop: true, gap: 0, parts: [Object.assign({ chords: ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7'],
    mel: 'D4 - E4 F4 - - A4 - | G#4 - A4 - - - - - | G4 - Bb4 A4 - - G4 - | E4 - C#4 - - - - - | A4 - F4 A4 - - D5 - | D5 - Bb4 - F4 - - - | G4 - D4 G4 - - Bb4 - | A4 - - E4 - C#4 - -' }, pace)] };
  // "Never Washed Anything": the back room, slow and smoky, C minor on a lazy swing
  const smoke = { swing: 0.34, voice: 'warm', melVol: 0.075, pad: 0.034, low: 'G3', bass: 0.095, bassPat: '0 - 1 - 2 - 1 -', arp: 0.018, arpPat: '- - - 2 - - 1 -', arpVoice: 'glass', tap: 'x - - o - - x o' };
  P['monk-room'] = { title: 'Never Washed Anything', bpm: 88, level: 1.1, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Cm', 'Fm', 'Cm', 'G7', 'Ab', 'Fm', 'G7', 'Cm'], mel: 'G4 _ _ F#4 G4 - Eb4 - | C5 _ Ab4 - - - F4 - | Eb4 _ _ D4 Eb4 - C4 - | B3 _ _ _ - - - - | C5 _ _ B4 C5 - Eb5 - | Ab4 _ F4 - C5 - - - | B4 _ G4 - F4 - D4 - | C4 _ _ _ - - G3 -' }, smoke),
    Object.assign({ chords: ['Fm', 'Cm', 'Fm', 'Cm', 'Ab', 'Eb', 'D7', 'G7'], mel: 'F4 - Ab4 - C5 _ - Ab4 | G4 _ - Eb4 - - C4 - | F4 - Ab4 - Eb5 _ - C5 | G4 _ _ _ - - - - | Eb5 _ C5 - Ab4 - C5 - | Bb4 _ G4 - Eb4 - - - | F#4 _ A4 - C5 - A4 - | G4 _ - B4 - D5 - -' }, smoke)] };
  // "Somebody Looked Up": the heart of it, E flat, unhurried
  const heart = { voice: 'flute', melVol: 0.085, pad: 0.045, low: 'G3', bass: 0.055, bassPat: '0 - - - - - - -', arp: 0.024, arpPat: '- 0 1 2 - 1 2 1', arpVoice: 'pluck' };
  P['monk-heart'] = { title: 'Somebody Looked Up', bpm: 70, level: 1.05, loop: true, gap: 1, parts: [
    Object.assign({ chords: ['Eb', 'Bb/D', 'Cm', 'Ab', 'Eb', 'Bb', 'Ab', 'Bb'], mel: 'G4 _ _ _ Bb4 _ - - | F4 _ _ _ D4 _ - - | Eb4 _ _ _ G4 _ C5 _ | C5 _ Bb4 _ Ab4 _ - - | G4 _ _ _ Eb5 _ - - | D5 _ _ _ Bb4 _ F4 _ | Ab4 _ C5 _ _ _ - - | Bb4 _ _ _ - - - -' }, heart),
    Object.assign({ chords: ['Cm', 'Gm', 'Ab', 'Eb', 'Fm', 'Cm', 'Bb', 'Eb'], mel: 'Eb5 _ _ _ D5 _ C5 _ | D5 _ _ _ Bb4 _ - - | C5 _ _ _ Eb4 _ Ab4 _ | G4 _ _ _ _ _ - - | Ab4 _ _ _ F4 _ Ab4 _ | G4 _ _ _ C4 _ Eb4 _ | F4 _ G4 _ F4 _ D4 _ | Eb4 _ _ _ - - - -' }, heart)] };
  // "The Odd Door": three to a bar and nothing underfoot; chords that never quite land
  const drift = { meter: 3, voice: 'glass', melVol: 0.07, pad: 0.05, low: 'F3', bass: 0.045, bassPat: '0 - - - - -', arp: 0.03, arpPat: '0 1 2 1 2 1', arpVoice: 'glass' };
  P['monk-trip'] = { title: 'The Odd Door', bpm: 78, level: 1.15, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Fmaj7', 'G', 'Emaj7', 'F#m7', 'Abmaj7', 'Bb', 'Gmaj7', 'Am7'], mel: 'A4 _ - E4 _ - | B4 _ - D5 _ - | G#4 _ - B4 _ D#5 | C#5 _ - A4 _ - | C5 _ - Eb5 _ - | D5 _ - F4 _ Bb4 | B4 _ - F#4 _ - | E4 _ - C5 _ -' }, drift),
    Object.assign({ chords: ['Dbmaj7', 'Eb', 'Cmaj7', 'Dm7', 'Emaj7', 'F#', 'Fmaj7', 'Gsus'], mel: 'F4 _ Ab4 _ C5 _ | Bb4 _ - G4 _ - | E4 _ G4 _ B4 _ | A4 _ - F4 _ - | D#5 _ B4 _ G#4 _ | A#4 _ - C#5 _ - | C5 _ A4 _ E5 _ | D5 _ _ - - -' }, drift)] };
  // "Honest Work": ragtime for a monkey with a tray
  const rag = { voice: 'bell', melVol: 0.075, pad: 0.026, low: 'A3', bass: 0.08, bassPat: '0 - - - 2 - - -', arp: 0.024, arpPat: '- - 1 - - - 2 -', arpVoice: 'wood', tap: '- - x - - - x -' };
  P['monk-job'] = { title: 'Honest Work', bpm: 122, level: 1.35, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['A', 'A', 'D', 'A', 'B7', 'B7', 'E7', 'E7'], mel: 'C#4 E4 - A4 - E4 C#5 - | - B4 A4 - E4 - - - | D4 F#4 - A4 - B4 D5 - | - C#5 A4 - E4 - - - | D#4 F#4 - A4 - B4 D#5 - | - C#5 B4 - A4 - F#4 - | G#4 - B4 G#4 - E4 - D5 | - B4 - G#4 - - - -' }, rag),
    Object.assign({ chords: ['F#m', 'F#m', 'C#7', 'C#7', 'D', 'A', 'E7', 'A'], mel: 'F#4 - - A4 C#5 - A4 - | F#4 - C#4 - - - - - | G#4 - - B4 C#5 - F4 - | G#4 - - - - - C#5 - | D5 - C#5 D5 - A4 - F#4 | E4 - A4 - E5 - - - | D5 - B4 - G#4 - E4 F#4 | - A4 - - - - - -' }, rag)] };
  // "Everybody Looks at You": bongo night
  const night = { voice: 'pluck', melVol: 0.1, pad: 0.03, low: 'G3', bass: 0.09, bassPat: '0 - - 0 - 2 - -', arp: 0.022, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'wood', tap: 'x - o x - o x o' };
  P['monk-bongo'] = { title: 'Everybody Looks at You', bpm: 116, level: 1.3, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Bb', 'Eb', 'Bb', 'F7', 'Bb', 'Eb', 'F7', 'Bb'], mel: 'Bb4 - D5 Bb4 - F4 - Ab4 | - Bb4 - G4 - Eb4 - - | F4 - Bb4 D5 - F5 - D5 | - Eb5 - A4 - - - - | D5 - Bb4 D5 - G4 - F4 | - G4 - Bb4 - Eb5 - - | C5 - A4 F4 - Eb4 - A4 | - Bb4 - - Bb4 - - -' }, night)] };
})(typeof self !== 'undefined' ? self : this);
