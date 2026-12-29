// Tunes for the six little games: mini-bath, mini-dinner, mini-fetch, mini-medicine, mini-lullaby, mini-hide. They loop with little or no gap.
// Written here as notes; music.js says how to read them and plays them. The lullaby is tapped along to: see M.beats and M.clock in music.js.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "Bubbles": bath time. Short, dry notes with holes in between, B flat.
  const bath = { drums: { kick: 'x - - - - - o -', clack: '- - - x - - - - | - - - x - - x -', tick: '- - o - - - o -' }, voice: 'wood', melVol: 0.12, pad: 0.03, low: 'A3', bass: 0.075, bassPat: '0 - - - 0 - 2 -', arp: 0.026, arpPat: '- - 1 - - 2 - -', arpVoice: 'pluck' };
  P['mini-bath'] = { title: 'Bubbles', echo: [0.75, 0.26], again: [{ voice: 'box', duet: 0.4 }, { voice: 'toy', counter: 0.035, counterVoice: 'reed' }], bpm: 112, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Bb', 'Gm', 'Eb', 'F', 'Bb', 'Gm', 'Cm7', 'F7'],
      mel: 'D5 - - Bb4 - - F4 - | G4 - Bb4 - D5 - - - | Eb5 - - Bb4 - - G4 - | A4 - C5 - F4 - - - | F4 - Bb4 - D5 - - F5 | D5 - Bb4 - G4 - - - | Eb4 - G4 - Bb4 - C5 - | A4 - F4 - - - - -' }, bath),
    Object.assign({ chords: ['Eb', 'Bb/D', 'Cm7', 'F', 'Eb', 'Dm7', 'Cm7', 'F7'],
      mel: 'G4 _ G4 - Bb4 _ - - | F4 _ F4 - D4 _ - - | Eb4 - G4 - C5 - Bb4 - | A4 _ _ _ - - - - | Bb4 _ Bb4 - Eb5 _ - - | D5 _ C5 - A4 _ - - | G4 - Bb4 - Eb5 - C5 - | A4 - - C5 - - Eb5 -' }, bath),
  ] };

  // "Supper Shuffle": dinner. A lazy shuffle over a walking bass, C with sixths.
  const supper = { voice: 'reed', drums: { kick: 'x - - - o - - -', snap: '- - x - - - x -', tick: 'x - o x x - o x' }, swing: 0.3, melVol: 0.07, pad: 0.03, low: 'A3', bass: 0.085, bassPat: '0 - 1 - 2 - 1 -', arp: 0.02, arpPat: '- - - 2 - - - 1', arpVoice: 'ep' };
  P['mini-dinner'] = { title: 'Supper Shuffle', echo: [0.67, 0.12], again: [{ voice: 'horn', melVol: 0.08 }, { duet: 0.4, voice: 'ep' }], bpm: 108, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['C6', 'F6', 'C6', 'G7', 'C6', 'A7', 'Dm7', 'G7'],
      mel: 'E4 _ G4 A4 - G4 - - | A4 _ C5 A4 - F4 - - | G4 - E4 G4 - C5 - - | B4 _ _ - D4 - F4 - | E4 _ G4 A4 - C5 - - | C#5 _ _ A4 - E4 - - | F4 - A4 - D5 C5 - A4 | B4 - G4 - - - - -' }, supper),
    Object.assign({ chords: ['F6', 'F6', 'C', 'C', 'D7', 'D7', 'Gsus', 'G7'],
      mel: 'A4 - - C5 - - D5 - | C5 _ A4 - F4 - - - | G4 - - E4 - - G4 - | C4 _ _ - - - - - | F#4 - - A4 - - C5 - | D5 _ C5 - A4 - - - | C5 _ _ - G4 - - - | B4 - D5 - G4 - - -' }, supper),
  ] };

  // "Go Get It": fetch. A light trot in G with a flat seventh, the quickest of them all.
  const trot = { voice: 'toy', drums: { kick: 'x - - x - - x -', snap: '- - - - x - - - | - - - - x - o o', clack: 'o - x - o - x -' }, melVol: 0.08, pad: 0.03, low: 'G3', bass: 0.075, bassPat: '0 - - 0 2 - - -', arp: 0.024, arpPat: '- - 2 - - 1 2 -', arpVoice: 'pluck' };
  P['mini-fetch'] = { title: 'Go Get It', echo: [0.75, 0.14], again: [{ duet: 0.45 }, { voice: 'reed', counter: 0.035 }], bpm: 136, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['G', 'F', 'C', 'G', 'G', 'Dm7', 'C', 'D'],
      mel: 'D4 - G4 A4 B4 - D5 - | C5 _ A4 - F4 - A4 - | E4 - G4 E4 C5 - G4 - | B4 _ _ - G4 - - - | D4 - G4 A4 B4 - D5 - | F5 _ D5 - C5 - A4 - | G4 - C5 - E5 - C5 - | D5 _ _ - A4 - - -' }, trot),
    Object.assign({ chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am7', 'D7'],
      mel: 'B4 - - B4 - - G4 - | E4 - G4 - C5 - - - | D5 - - D5 - - B4 - | A4 _ _ - - - - - | B4 - - B4 - - G4 - | C5 - E5 - G5 - E5 - | C5 _ B4 - A4 - G4 - | A4 _ F#4 - D4 - - -' }, trot),
  ] };

  // "Honey Spoon": medicine. A small, kind waltz in E.
  const spoon = { bassVoice: 'round', counter: 0.03, counterVoice: 'ep', meter: 3, voice: 'flute', melVol: 0.07, pad: 0.04, low: 'G#3', bass: 0.07, bassPat: '0 _ - - - -', arp: 0.03, arpPat: '- - 1 - 2 -', arpVoice: 'box' };
  P['mini-medicine'] = { title: 'Honey Spoon', echo: [1, 0.2], again: [{ voice: 'box', duet: 0.35 }, { voice: 'reed' }], bpm: 96, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['E', 'C#m7', 'A', 'B7', 'E', 'G#m7', 'A', 'B7'],
      mel: 'B4 _ _ _ G#4 _ | E4 _ _ _ - - | C#5 _ B4 _ A4 _ | F#4 _ _ _ - - | G#4 _ A4 _ B4 _ | D#5 _ _ _ B4 _ | C#5 _ _ _ E5 _ | B4 _ _ _ - -' }, spoon),
    Object.assign({ chords: ['A', 'E/G#', 'F#m7', 'B7', 'A', 'G#m7', 'B7', 'E'],
      mel: 'C#5 _ E5 _ C#5 _ | B4 _ _ _ G#4 _ | A4 _ F#4 _ C#4 _ | D#4 _ _ _ - - | E4 _ A4 _ C#5 _ | B4 _ _ _ D#5 _ | A4 _ G#4 _ F#4 _ | E4 _ _ _ _ -' }, spoon),
  ] };

  // "Eyes Closed Now": the lullaby. Every melody note falls on a beat, so that it can be tapped; D flat, slow.
  const hush = { padVoice: 'choir', bassVoice: 'round', voice: 'glass', melVol: 0.085, pad: 0.05, low: 'Ab3', bass: 0.06, bassPat: '0 _ _ _ 2 _ _ _', arp: 0.018, arpPat: '- 1 - 2 - 1 - 2', arpOct: 3, arpVoice: 'box' };
  P['mini-lullaby'] = { title: 'Eyes Closed Now', echo: [1.5, 0.28], feel: 0, again: [{ duet: 0.35 }, { voice: 'box', counter: 0.03 }], bpm: 63, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Db', 'Bbm7', 'Gbmaj7', 'Ab7sus', 'Db/F', 'Gb', 'Ebm7', 'Ab'],
      mel: 'F4 _ Ab4 _ F4 _ Eb4 _ | Db4 _ _ _ F4 _ _ _ | Bb4 _ Ab4 _ F4 _ Gb4 _ | Eb4 _ _ _ - - - - | F4 _ Ab4 _ Db5 _ C5 _ | Bb4 _ _ _ Gb4 _ _ _ | Ab4 _ Gb4 _ F4 _ Eb4 _ | C4 _ _ _ - - - -' }, hush),
    Object.assign({ chords: ['Gb', 'Db/F', 'Ebm7', 'Db', 'Gb', 'Fm7', 'Ab7', 'Db'],
      mel: 'Bb4 _ _ _ Db5 _ Bb4 _ | Ab4 _ _ _ F4 _ _ _ | Gb4 _ Bb4 _ Ab4 _ Gb4 _ | F4 _ _ _ - - - - | Bb4 _ _ _ Db5 _ Bb4 _ | C5 _ _ _ Ab4 _ _ _ | Gb4 _ F4 _ Eb4 _ C4 _ | Db4 _ _ _ _ _ _ _' }, hush),
  ] };

  // "Where Did You Go": hide and seek. Tiptoes in C minor, with a friendly look round the corner in E flat.
  const tiptoe = { voice: 'string', drums: { clack: '- - - x - - - - | - - - x - - o -', tick: 'o - - - o - - -' }, melVol: 0.12, pad: 0.025, low: 'G3', bass: 0.08, bassPat: '0 - - - 2 - - -', arp: 0.02, arpPat: '- - - 1 - - - 2', arpVoice: 'wood' };
  P['mini-hide'] = { title: 'Where Did You Go', echo: [1.5, 0.3], again: [{ voice: 'wood', melVol: 0.12, duet: 0.4 }, { voice: 'reed', counter: 0.03, counterVoice: 'string' }], bpm: 100, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['Cm', 'Cm', 'Fm', 'G7', 'Cm', 'Ab', 'G7', 'Cm'],
      mel: 'C4 - Eb4 - G4 - - - | D4 - Eb4 - - - - - | Ab4 - F4 - C4 - - - | B3 - D4 - - - - - | C4 - Eb4 - G4 - C5 - | Ab4 _ _ - Eb4 - - - | F4 - D4 - B3 - D4 - | C4 - - - G4 - C4 -' }, tiptoe),
    Object.assign({}, tiptoe, { chords: ['Eb', 'Bb', 'Fm7', 'Cm', 'Ab', 'Eb/G', 'Fm7', 'G7'], voice: 'warm', melVol: 0.07,
      mel: 'Bb4 _ G4 - Eb4 - G4 - | F4 _ _ - D4 - - - | Ab4 _ F4 - C5 - Ab4 - | G4 _ _ - - - - - | C5 _ Ab4 - Eb4 - Ab4 - | G4 _ _ - Bb4 - - - | Ab4 - - F4 - - C4 - | D4 - - - G4 - - -' }),
  ] };

  // "One Big Pot": cooking in the mess hall. An easy walk in D with spoons on the edge of the pot.
  const pot = { voice: 'pluck', drums: { kick: 'x - - - - o - -', clack: '- - x - - - x o', tick: '- o - - - o - -' }, swing: 0.2, melVol: 0.11, pad: 0.03, low: 'A3', bass: 0.08, bassPat: '0 - - 2 - - 1 -', arp: 0.022, arpPat: '- - 1 - - 2 - -', arpVoice: 'wood' };
  P.hall = { title: 'One Big Pot', echo: [0.75, 0.16], again: [{ voice: 'reed', melVol: 0.07, duet: 0.35 }, { voice: 'box', counter: 0.03, counterVoice: 'reed' }], bpm: 100, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['D', 'G', 'Bm7', 'A', 'D/F#', 'G', 'Em7', 'A7'],
      mel: 'F#4 - A4 - D5 - C#5 - | B4 _ - G4 - - F#4 - | F#4 - D4 F#4 - A4 B4 - | E4 _ _ - - C#4 - - | A4 - - D5 F#5 - E5 - | D5 - B4 G4 - - - - | G4 - F#4 E4 - B3 - E4 | C#4 _ - E4 - A4 - -' }, pot),
    Object.assign({ chords: ['G', 'D/F#', 'Em7', 'Bm', 'G', 'A', 'F#m7', 'A7sus'],
      mel: 'D5 _ - B4 - G4 - B4 | A4 _ - F#4 - - D4 - | E4 - G4 - B4 A4 - G4 | F#4 _ _ - - - B3 - | D4 - G4 - D5 - B4 - | C#5 - A4 - E5 - - - | E5 _ C#5 - A4 - C#5 - | D5 - B4 - E4 - - -' }, pot),
  ] };

  // "Everybody Sit Down": the supper itself. Slow, in three, warm all through.
  const sit = { meter: 3, voice: 'flute', bassVoice: 'round', padVoice: 'choir', melVol: 0.075, pad: 0.045, low: 'F3', bass: 0.075, bassPat: '0 _ _ - 2 -', arp: 0.03, arpPat: '- - 1 - 2 -', arpVoice: 'ep' };
  P['hall-table'] = { title: 'Everybody Sit Down', echo: [1, 0.22], again: [{ voice: 'reed', duet: 0.4 }, { voice: 'box' }], bpm: 88, loop: true, gap: 0, parts: [
    Object.assign({ chords: ['F', 'Am7', 'Bb', 'F/A', 'Gm7', 'C7', 'F', 'C7'],
      mel: 'C4 _ F4 _ A4 _ | C5 _ _ A4 G4 _ | F4 _ D4 _ Bb4 _ | A4 _ _ _ - - | Bb4 _ A4 G4 F4 _ | G4 _ _ C5 _ _ | A4 _ F4 _ C4 _ | E4 _ _ _ - -' }, sit),
    Object.assign({ chords: ['Dm7', 'Bb', 'F', 'C', 'Dm7', 'Bb', 'Gm7', 'C7sus'],
      mel: 'F4 _ A4 _ D5 _ | D5 _ C5 Bb4 _ _ | A4 _ C5 _ F5 _ | E5 _ _ C5 _ _ | D5 _ A4 _ F4 _ | F4 _ G4 Bb4 _ _ | D5 _ Bb4 _ G4 _ | C5 _ _ _ G4 _' }, sit),
  ] };
})(typeof self !== 'undefined' ? self : this);
