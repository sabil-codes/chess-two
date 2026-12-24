// The yard's tune in other weather: "Sunny Paws" slower and lower for rain, on a flute among the blossoms, on wood under falling leaves.
// Only the voices and the pace change, so it is always the same place. music.js says how a piece is written.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P || !P.yard) return;
  const vary = (title, bpm, level, part) => ({ title, bpm, level, loop: true, gap: 5, parts: P.yard.parts.map(q => Object.assign({}, q, part)) });
  P['yard-rain'] = vary('Sunny Paws, by the window', 80, 0.74, { voice: 'warm', melVol: 0.085, pad: 0.05, low: 'A3', arp: 0.02, arpPat: '- - 2 - - - 1 -', arpVoice: 'glass' });
  P['yard-petals'] = vary('Sunny Paws, in blossom', 96, 0.8, { voice: 'flute', melVol: 0.075, pad: 0.045, low: 'A3', arp: 0.026, arpPat: '0 - 1 - 2 - 1 -', arpVoice: 'pluck' });
  P['yard-leaves'] = vary('Sunny Paws, among leaves', 88, 1, { voice: 'wood', melVol: 0.12, pad: 0.04, low: 'G3', swing: 0.12, arp: 0.024, arpPat: '- - 1 - - - 2 -', arpVoice: 'wood' });
})(typeof self !== 'undefined' ? self : this);
