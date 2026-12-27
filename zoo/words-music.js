// The tune of the Puzzles stage: "Pencil and Tea". Slow and sparse, so that it stays out of the way of thinking. Notes as in music.js.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;
  const soft = { voice: 'ep', bassVoice: 'round', drums: { tick: '- - o - - - - -' }, melVol: 0.05, pad: 0.028, low: 'A3', bass: 0.05, bassPat: '0 - - - 2 - - -', arp: 0.016, arpPat: '- - 1 - - - 2 -', arpVoice: 'box' };
  P.puzzle = { title: 'Pencil and Tea', bpm: 72, echo: [1, 0.22], loop: true, gap: 0, again: [{ voice: 'warm', counter: 0.02, counterVoice: 'ep' }, { voice: 'box' }], parts: [
    Object.assign({ chords: ['F', 'Dm7', 'Bb', 'C', 'F', 'Am', 'Bb', 'C7sus'],
      mel: 'A4 - - - C5 - - - | A4 - - - _ _ _ _ | D5 - - - Bb4 - - - | G4 - - - _ _ _ _ | A4 - - - C5 - F5 - | E5 - - - A4 - - - | D5 - - - F4 - Bb4 - | G4 - - - _ _ _ _' }, soft),
    Object.assign({ chords: ['Bb', 'F/A', 'Gm7', 'C', 'Dm', 'Bb', 'Gm7', 'C'],
      mel: '_ _ D5 - F5 - - - | C5 - - - A4 - - - | _ _ Bb4 - D5 - - - | C5 - - - _ _ _ _ | _ _ A4 - D5 - F5 - | D5 - - - Bb4 - - - | A4 - Bb4 - D5 - Bb4 - | G4 - - - _ _ _ _' }, soft),
    Object.assign({ chords: ['F', 'Dm7', 'Bb', 'C', 'F', 'Am', 'Bb', 'F'],
      mel: '_ _ _ _ _ _ _ _ | _ _ F4 - A4 - - - | _ _ _ _ _ _ _ _ | _ _ E4 - G4 - - - | A4 - - - C5 - - - | _ _ _ _ E5 - C5 - | D5 - - - Bb4 - G4 - | F4 - - - - - _ _' }, soft),
  ] };
})(typeof self !== 'undefined' ? self : this);
