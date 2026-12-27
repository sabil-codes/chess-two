// The yard's tune in other weather: "Biscuit Weather" slower for rain, on a flute among the blossoms, on wood under falling leaves.
// Only the voices and the pace change, so it is always the same place. music.js says how a piece is written.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P || !P.yard) return;
  const vary = (title, bpm, echo, part, again) => ({ title, bpm, echo, loop: true, gap: 4, again, parts: P.yard.parts.map(q => Object.assign({}, q, part)) });
  P['yard-rain'] = vary('Biscuit Weather, by the window', 78, [1.5, 0.36], { voice: 'ep', melVol: 0.085, pad: 0.05, padVoice: 'choir', low: 'A3', bassVoice: 'round', arp: 0.022, arpPat: '- - 2 - - - 1 - | - 3 - - - 2 - -', arpVoice: 'box', drums: { tick: 'o - - o - - o -' } }, [{ voice: 'warm' }, { voice: 'glass', duet: 0.35 }]);
  P['yard-petals'] = vary('Biscuit Weather, in blossom', 94, [0.75, 0.24], { voice: 'flute', melVol: 0.075, pad: 0.045, low: 'A3', arp: 0.026, arpPat: '0 - 1 - 2 - 1 - | 0 - 2 - 3 - 2 -', arpVoice: 'box', drums: { kick: 'o - - - - - o -', tick: '- o - o - o - o' } }, [{ voice: 'reed', counter: 0.035, counterVoice: 'flute' }, { duet: 0.4 }]);
  P['yard-leaves'] = vary('Biscuit Weather, among leaves', 86, [1, 0.2], { voice: 'wood', melVol: 0.12, pad: 0.04, low: 'G3', swing: 0.2, arp: 0.024, arpPat: '- - 1 - - - 2 -', arpVoice: 'string', drums: { tom: 'x - - - o - - -', clack: '- - o - - - o o' } }, [{ voice: 'reed', melVol: 0.075 }, { voice: 'pluck', duet: 0.45 }]);
})(typeof self !== 'undefined' ? self : this);
