// Tunes for the train journeys: the ride out, five places, and the way home. All of them new; zoo/music.js says how to read them. They lean on how music
// goes in each place (a plucked line over a round step in Algiers, a slow courtly one in Constantine, a flute over a frame drum in Kabylia, a flute and a
// low circle of voices in Timimoun, one string in the Tassili), and quote no song.
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;

  // "A Seat for Everyone": the ride. The wheels are in the drums.
  const ride = { voice: 'ep', drums: { tom: 'x - x - - - - - | x - x - - - o -', tick: '- - - - o - o -' }, melVol: 0.085, pad: 0.04, low: 'G3', bass: 0.07, bassPat: '0 - - - 2 - 1 -', arp: 0.024, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'pluck' };
  const rideA = Object.assign({ chords: ['F', 'C/E', 'Dm7', 'Bb', 'F', 'Gm7', 'Bbmaj7', 'C7sus'],
    mel: 'A4 _ - F4 C5 _ - - | G4 _ - A4 E4 _ _ - | F4 - A4 - D5 _ C5 - | Bb4 _ _ _ - - - - | A4 _ - F4 C5 _ D5 - | F5 _ - D5 Bb4 _ - - | G4 - Bb4 - F5 _ D5 - | G4 _ _ _ _ - - -' }, ride);
  P['trains-ride'] = { title: 'A Seat for Everyone', echo: [1, 0.24], again: [{ voice: 'reed', melVol: 0.06, duet: 0.3 }, { voice: 'flute', melVol: 0.07, counter: 0.03 }], bpm: 104, loop: true, gap: 2, parts: [
    rideA,
    Object.assign({}, ride, { chords: ['Bb', 'F/A', 'Gm7', 'Dm', 'Bb', 'Am7', 'Gm7', 'C7'], voice: 'flute', melVol: 0.065,
      mel: 'D5 _ _ F5 _ _ D5 - | C5 _ _ E5 _ _ - - | Bb4 _ G4 - D5 _ Bb4 - | A4 _ _ _ F4 _ - - | D5 _ _ F5 _ _ G5 - | E5 _ _ C5 _ _ - - | G4 _ Bb4 - F4 _ G4 - | C5 _ _ _ E4 _ - -' }),
    rideA,
  ] };

  // "Laundry and Gulls": Algiers. A plucked line that goes up two steps and down one, like the street.
  const stairs = { step: 3, meter: 2, voice: 'pluck', drums: { kick: 'x - - - - o', snap: '- - o x - -', tick: '- o - - o -' }, melVol: 0.12, pad: 0.035, low: 'A3', bass: 0.08, bassPat: '0 - - 2 - -', arp: 0.03, arpPat: '- 1 2 - 1 2', arpVoice: 'string' };
  const stairsA = Object.assign({ chords: ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Gm', 'A7', 'Dm'],
    mel: 'D4 F4 A4 D5 _ C#5 | D5 _ A4 F4 _ - | Bb4 _ G4 Bb4 D5 _ | C#5 _ A4 G4 _ - | D5 _ E5 F5 _ D5 | Bb4 D5 _ G4 _ - | A4 C#5 E5 G4 _ E4 | F4 _ E4 D4 _ -' }, stairs);
  P['trains-algiers'] = { title: 'Laundry and Gulls', echo: [0.67, 0.18], again: [{ voice: 'string', melVol: 0.07, duet: 0.3 }, { voice: 'reed', melVol: 0.055, counter: 0.03 }], bpm: 76, loop: true, gap: 3, parts: [
    stairsA,
    Object.assign({}, stairs, { chords: ['F', 'C', 'Gm', 'Dm', 'Bb', 'F', 'Gm', 'A7'],
      mel: 'F5 _ _ C5 A4 _ | E5 _ C5 G4 _ - | D5 _ Bb4 D5 G5 _ | F5 _ _ D5 _ - | D5 F5 _ Bb4 _ D5 | C5 _ F5 A4 _ - | G4 Bb4 D5 _ Bb4 _ | A4 _ C#5 E5 _ -' }),
    stairsA,
  ] };

  // "The Long Way Over": Constantine. Slow and upright, with the narrow step at the bottom of the scale; every phrase crosses and looks back.
  const bridge = { voice: 'string', drums: { tom: 'x - - - o - x -', clack: '- - o - - - - -' }, melVol: 0.085, pad: 0.045, low: 'E3', bass: 0.075, bassPat: '0 _ _ _ 0 - 2 -', arp: 0.024, arpPat: '- - 2 - 1 - 2 -', arpVoice: 'pluck' };
  const bridgeA = Object.assign({ chords: ['E', 'E', 'Am', 'E', 'F', 'Dm', 'E7', 'E'],
    mel: 'E4 _ G#4 A4 B4 _ _ - | C5 _ B4 _ G#4 _ - - | C5 _ A4 E5 D5 _ C5 - | B4 _ _ _ - - G#4 B4 | C5 _ F4 _ A4 _ C5 - | D5 _ C5 A4 F4 _ - - | G#4 _ F4 E4 G#4 _ B4 - | E4 _ _ _ _ - - -' }, bridge);
  P['trains-constantine'] = { title: 'The Long Way Over', echo: [1, 0.3], again: [{ voice: 'reed', melVol: 0.06 }, { voice: 'warm', melVol: 0.06, duet: 0.3, counter: 0.025 }], bpm: 70, loop: true, gap: 4, parts: [
    bridgeA,
    Object.assign({}, bridge, { chords: ['Am', 'G', 'F', 'E', 'Am', 'Dm', 'F', 'E7'], voice: 'reed', melVol: 0.06,
      mel: 'E5 _ _ C5 A4 _ C5 - | D5 _ B4 _ G4 _ - - | A4 _ F4 _ C5 _ A4 - | B4 _ G#4 _ E4 _ - - | A4 _ E5 _ _ D5 C5 - | F5 _ D5 _ A4 _ - - | C5 _ _ A4 F4 _ E4 - | G#4 _ B4 _ D5 _ - -' }),
    bridgeA,
  ] };

  // "Every Hand": Kabylia. A flute that hops, a frame drum, and room for everybody to come in.
  const olive = { step: 3, meter: 2, voice: 'flute', drums: { tom: 'x - o x - - | x - o x - o', snap: '- - - - o - | - - - - x -', tick: '- o - - o -' }, melVol: 0.085, pad: 0.035, low: 'A3', bass: 0.075, bassPat: '0 - - 0 - 2', arp: 0.024, arpPat: '- 2 - 1 - 2', arpVoice: 'wood' };
  const oliveA = Object.assign({ chords: ['Am', 'Am', 'G', 'Am', 'Am', 'C', 'G', 'Am'],
    mel: 'A4 _ C5 B4 _ A4 | E5 _ E5 D5 _ - | D5 B4 _ G4 _ B4 | A4 _ _ A4 _ - | A4 _ C5 E5 _ F#5 | G5 _ E5 C5 _ - | B4 D5 _ B4 G4 _ | A4 _ _ _ _ -' }, olive);
  P['trains-kabylia'] = { title: 'Every Hand', echo: [0.67, 0.2], again: [{ voice: 'reed', melVol: 0.06, duet: 0.4 }, { voice: 'flute', counter: 0.035, counterVoice: 'warm' }], bpm: 92, loop: true, gap: 2, parts: [
    oliveA,
    Object.assign({}, olive, { chords: ['D', 'Am', 'D', 'Am', 'C', 'G', 'D', 'Am'],
      mel: 'F#5 _ D5 A4 _ D5 | E5 _ C5 A4 _ - | F#5 D5 _ F#5 A4 _ | C5 _ _ E5 _ - | G5 _ E5 _ G4 C5 | D5 _ B4 _ G4 - | A4 D5 _ F#4 A4 _ | B4 _ C5 A4 _ -' }),
    oliveA,
  ] };

  // "What the Water Said": Timimoun. A flute alone, then the low circle, clapping slowly.
  const circle = { voice: 'choir', drums: { snap: '- - - - x - - - | - - - - x - o -', tom: 'x - - - - - o -' }, melVol: 0.1, pad: 0.035, low: 'D3', bass: 0.06, bassPat: '0 _ _ _ - - 0 -', arp: 0.018, arpPat: '- - 2 _ - - 1 _', arpVoice: 'pluck' };
  P['trains-timimoun'] = { title: 'What the Water Said', echo: [1.5, 0.34], again: [{ duet: 0.35 }, { counter: 0.03, counterVoice: 'flute' }], bpm: 63, loop: true, gap: 5, parts: [
    Object.assign({}, circle, { chords: ['Gm', 'Gm', 'Bb', 'F'], voice: 'flute', melVol: 0.07, drums: {},
      mel: 'D5 _ _ _ F5 D5 C5 _ | Bb4 _ G4 _ _ _ - - | D4 _ F4 _ Bb4 _ D5 Bb4 | C5 _ _ _ _ _ - -' }),
    Object.assign({ chords: ['Gm', 'Cm', 'Gm', 'F', 'Bb', 'Cm', 'Gm', 'Gm'],
      mel: 'G4 _ G4 Bb4 _ - G4 _ | C5 _ Bb4 G4 _ _ - - | D4 _ G4 G4 _ - Bb4 _ | C5 _ A4 F4 _ _ - - | Bb4 _ D5 _ Bb4 _ F4 - | Eb4 _ G4 _ C5 _ - - | Bb4 _ G4 F4 D4 _ F4 - | G4 _ _ _ _ _ - -' }, circle),
  ] };

  // "As Far as the Well": the Tassili. Long notes that lean into each other, and a great deal of nothing.
  const string = { meter: 3, voice: 'warm', padVoice: 'choir', bassVoice: 'round', melVol: 0.085, pad: 0.045, low: 'D3', bass: 0.05, bassPat: '0 _ _ _ _ _', arp: 0.016, arpPat: '- - - - 2 _', arpVoice: 'glass' };
  P['trains-tassili'] = { title: 'As Far as the Well', echo: [2, 0.42], again: [{ voice: 'flute', melVol: 0.07 }, { voice: 'reed', melVol: 0.055, counter: 0.022 }], bpm: 52, loop: true, gap: 8, parts: [
    Object.assign({ chords: ['Dm', 'Dm', 'C', 'Dm', 'F', 'C', 'Am', 'Dm'],
      mel: 'D4 _ _ F4 _ G4 | A4 _ _ _ _ - | G4 _ C5 _ G4 _ | F4 _ D4 _ - - | A4 _ C5 _ _ D5 | C5 _ G4 _ _ - | A4 _ G4 E4 _ C4 | D4 _ _ _ _ -' }, string),
    Object.assign({ chords: ['Dm', 'F', 'C', 'Dm'], mel: 'D5 _ _ _ E5 _ | A4 _ F4 _ _ - | G4 _ _ E4 _ G4 | A4 _ _ D4 _ -' }, string),
  ] };

  // "Everybody Is Asleep but Us": the way home.
  const home = { meter: 3, voice: 'box', padVoice: 'choir', bassVoice: 'round', drums: { tom: 'o - o - - -' }, melVol: 0.08, pad: 0.05, low: 'G3', bass: 0.055, bassPat: '0 _ _ _ 2 _', arp: 0.022, arpPat: '- 1 - 2 - 1', arpVoice: 'ep' };
  P['trains-home'] = { title: 'Everybody Is Asleep but Us', echo: [1.5, 0.3], again: [{ voice: 'ep', duet: 0.3 }, { voice: 'flute', melVol: 0.06 }], bpm: 72, loop: true, gap: 4, parts: [
    Object.assign({ chords: ['F', 'Am7', 'Bb', 'F/A', 'Gm7', 'Dm7', 'Bb', 'C7sus'],
      mel: 'C5 _ _ _ A4 _ | E4 _ G4 _ - - | D5 _ Bb4 _ _ F4 | A4 _ _ _ - - | Bb4 _ _ A4 G4 _ | F4 _ C5 _ - - | D5 _ _ Bb4 F5 _ | C5 _ _ _ _ -' }, home),
    Object.assign({ chords: ['Bb', 'C', 'Am7', 'Dm', 'Gm7', 'C7', 'F', 'F'],
      mel: 'F5 _ _ D5 Bb4 _ | G4 _ E5 _ _ - | C5 _ A4 _ E4 _ | F4 _ A4 _ - - | D5 _ Bb4 _ G4 A4 | Bb4 _ _ E4 _ - | F4 _ _ C5 _ _ | A4 _ _ _ _ -' }, home),
  ] };
})(typeof self !== 'undefined' ? self : this);
