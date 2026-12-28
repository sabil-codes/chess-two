// Tunes for the monkey's side story. Written here as notes; music.js says how to read them and plays them.
// One small shape goes through all of it, three notes that climb and one that falls short: hopeful in "Number Go Up", bent in "House Rules",
// and at last allowed to land in "Somebody Looked Up".
(function (root){
  'use strict';
  const P = root.ZooMusic && root.ZooMusic.PIECES; if (!P) return;
  const part = (base, chords, mel, more) => Object.assign({}, base, { chords: chords.split(' '), mel }, more);

  // "One Board Short": the pacing. Seven to a bar, so every time round it turns a step too early. D minor
  const pace = { meter: 3.5, voice: 'string', melVol: 0.1, pad: 0.026, low: 'A3', bass: 0.085, bassPat: '0 - 2 - 0 - - | 0 - 2 - 0 2 -', arp: 0.022, arpPat: '- 1 - 2 - 1 2', arpVoice: 'wood', drums: { kick: 'x - - - x - -', clack: '- - o - - x -', tick: 'x o x o x o o' } };
  P['monk-worry'] = { title: 'One Board Short', bpm: 128, loop: true, gap: 0, echo: [0.5, 0.18], again: [{ voice: 'reed', melVol: 0.08, counter: 0.03, counterVoice: 'horn' }, { duet: 0.5, arpPat: '- 2 3 2 - 3 2' }], parts: [
    part(pace, 'Dm Dm Eb/D Dm Gm6 Gm6 A7b9 A7b9', 'D4 - F4 - E4 D4 - | A4 - - - G#4 A4 - | Bb4 - G4 - Eb4 G4 - | F4 - - - - E4 F4 | G4 - Bb4 - A4 G4 - | E4 - - - D4 E4 - | C#4 - E4 - G4 Bb4 - | A4 - - - - - -'),
    part(pace, 'Dm Dm Eb/D Dm Gm6 Dm/A A7 Dm', 'D4 - F4 - E4 D4 - | D5 - - - C5 A4 - | Bb4 - G4 - Bb4 Eb5 - | D5 - - - - C#5 D5 | Bb4 - G4 - Bb4 A4 - | F4 - A4 - G4 F4 - | E4 - C#4 - E4 G4 - | F4 - D4 - - - -'),
    part(pace, 'Bbmaj7 C6 Am7 Dm Bbmaj7 Em7b5 A7b9 A7', 'D5 _ _ - A4 - - | E5 _ _ - G4 - - | C5 _ - G4 E4 - - | F4 _ _ _ - - - | G4 - Bb4 - D5 F5 - | E5 - - - D5 Bb4 - | C#5 - Bb4 - G4 E4 - | C#4 - - - - - -', { voice: 'warm', melVol: 0.08, pad: 0.036, drums: { kick: 'x - - - - - -', tick: '- - o - o - -' } }),
    part(pace, 'Dm Dm Eb/D Dm Gm6 Dm/A A7 Dm', 'D4 - F4 - E4 D4 - | D5 - - - C5 A4 - | Bb4 - G4 - Bb4 Eb5 - | D5 - - - - C#5 D5 | Bb4 - G4 - Bb4 A4 - | F4 - A4 - G4 F4 - | E4 - C#4 - E4 G4 - | D4 - - - - - -')] };

  // "House Rules": the back room. A muted horn that has all night, a walking bass that doesn't trust anybody, G minor on a lazy swing
  const smoke = { swing: 0.32, voice: 'horn', melVol: 0.085, pad: 0.03, padVoice: 'choir', low: 'G3', bass: 0.1, bassPat: '0 - 1 - 2 - 3 - | 3 - 2 - 1 - 0 1', arp: 0.03, arpPat: '- - - 2 - - 1 - | - 1 - - - 3 - -', arpVoice: 'ep', drums: { kick: 'x - - - o - - -', snap: '- - x - - - x - | - - x - - - x o', tick: 'x - o x x - o x' } };
  P['monk-room'] = { title: 'House Rules', bpm: 92, loop: true, gap: 0, echo: [1, 0.2], again: [{ voice: 'reed', melVol: 0.08 }, { voice: 'horn', duet: 0.45, duetVoice: 'reed' }], parts: [
    part(smoke, 'Gm6 Ab7 Gm6 D7b9 Cm7 F9 Eb7 D7', '- - D4 _ G4 _ Bb4 _ | C5 _ Bb4 Ab4 - - Gb4 - | G4 _ _ _ - - E4 G4 | F#4 _ Eb4 _ D4 _ - - | - - Eb4 _ G4 _ C5 _ | A4 _ G4 F4 - - Eb4 - | G4 _ Bb4 _ Db5 _ - Bb4 | A4 _ F#4 _ - - - -'),
    part(smoke, 'Gm6 Ab7 Gm6 Em7b5 Cm7 D7b9 Gm6 Gm6', '- D4 G4 Bb4 D5 _ _ - | Eb5 _ C5 _ - Gb4 Ab4 - | Bb4 _ G4 _ - - - - | - - G4 _ Bb4 _ E5 _ | Eb5 _ D5 C5 - - G4 - | F#4 _ A4 _ C5 _ Eb5 _ | D5 _ Bb4 _ G4 _ - - | - - - - - - - -'),
    part(smoke, 'Cm7 F9 Bbmaj7 Ebmaj7 Am7b5 D7b9 Gm6 Ab7', 'Eb5 _ - D5 C5 _ G4 _ | A4 _ C5 _ G4 _ - - | D5 _ - C5 A4 _ F4 _ | Bb4 _ G4 _ D4 _ - - | C5 _ - Bb4 A4 _ Eb4 _ | F#4 _ A4 _ Eb5 _ D5 _ | Bb4 _ _ _ - - E4 _ | Gb4 _ Ab4 _ C5 _ Eb5 _', { voice: 'reed', melVol: 0.08, arpPat: '- - 1 - - - 2 -' }),
    part(smoke, 'Gm6 Ab7 Gm6 D7b9 Cm7 D7b9 Gm6 Gm6', '- - D4 _ G4 _ Bb4 _ | C5 _ Bb4 Ab4 - - Gb4 - | G4 _ _ _ - - E4 G4 | F#4 _ Eb4 _ D4 _ - - | - - Eb4 _ G4 _ C5 _ | Eb5 _ - D5 C5 _ F#4 _ | G4 _ _ _ _ _ - - | - - - - - D4 E4 F#4')] };

  // "Somebody Looked Up": the heart of it. Three to a bar, D major, and time to breathe
  const heart = { meter: 3, voice: 'ep', melVol: 0.09, pad: 0.045, padVoice: 'choir', low: 'G3', bass: 0.055, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0.022, arpPat: '- - 1 2 3 2 | - - 2 3 2 1', arpVoice: 'box' };
  P['monk-heart'] = { title: 'Somebody Looked Up', bpm: 84, loop: true, gap: 1, echo: [1.5, 0.26], again: [{ voice: 'flute', melVol: 0.075, counter: 0.03, counterVoice: 'string' }, { voice: 'reed', melVol: 0.075, duet: 0.35, duetVoice: 'warm' }], parts: [
    part(heart, 'Dmaj7 Bm7 Gmaj7 A7sus F#m7 Bm7 Em7 A7', '- - F#4 _ A4 _ | D5 _ _ _ C#5 _ | B4 _ _ _ - - | A4 _ G4 _ D4 _ | E4 _ _ _ C#4 _ | F#4 _ _ _ - - | - - G4 _ B4 _ | A4 _ _ _ G4 _'),
    part(heart, 'Dmaj7 D7 Gmaj7 Gm6 D/A A7 D D', '- - F#4 _ A4 _ | C5 _ _ _ A4 _ | B4 _ D5 _ F#5 _ | E5 _ _ _ D5 _ | F#4 _ _ _ A4 _ | G4 _ E4 _ C#4 _ | D4 _ _ _ _ _ | - - - - - -'),
    part(heart, 'Bm7 F#m7 Gmaj7 D/F# Em7 F#7 Bm7 E7', 'D5 _ _ C#5 D5 _ | A4 _ _ _ _ _ | B4 _ _ A4 B4 _ | F#4 _ _ _ _ _ | G4 _ _ F#4 G4 _ | C#5 _ _ _ A#4 _ | B4 _ _ _ D5 _ | G#4 _ _ _ - -', { voice: 'flute', melVol: 0.075, counter: 0.03, counterVoice: 'warm' }),
    part(heart, 'Gmaj7 A7 F#m7 Bm7 Em7 Gm6 A7sus A7', '- - B4 _ D5 _ | E5 _ _ _ C#5 _ | - - A4 _ C#5 _ | D5 _ _ _ B4 _ | - - G4 _ B4 _ | Bb4 _ _ _ E4 _ | D4 _ E4 _ G4 _ | E4 _ _ _ - -', { voice: 'flute', melVol: 0.075, counter: 0.03, counterVoice: 'warm' })] };

  // "The Odd Door": five to a bar, and the ground moves by thirds, so that home keeps being somewhere else
  const drift = { meter: 5, voice: 'box', melVol: 0.085, pad: 0.05, padVoice: 'choir', low: 'F3', bass: 0.05, bassVoice: 'round', bassPat: '0 - - - - - 2 - - -', arp: 0.024, arpPat: '0 1 2 3 2 1 2 3 2 1 | 3 2 1 2 3 4 3 2 1 2', arpVoice: 'glass' };
  P['monk-trip'] = { title: 'The Odd Door', bpm: 100, loop: true, gap: 0, echo: [1.5, 0.5], again: [{ voice: 'flute', melVol: 0.07, arpVoice: 'box' }, { voice: 'glass', duet: 0.5, bassPat: '0 - - 2 - - 3 - 2 -' }], parts: [
    part(drift, 'Cmaj7 Cmaj7 Abmaj7 Abmaj7 Emaj7 Emaj7 Gsus G7', 'E4 _ G4 _ B4 _ _ _ - - | D5 _ B4 _ G4 _ - - E4 _ | Eb4 _ G4 _ C5 _ _ _ - - | Bb4 _ G4 _ Eb4 _ - - C4 _ | D#4 _ G#4 _ B4 _ _ _ - - | C#5 _ B4 _ G#4 _ - - F#4 _ | G4 _ C5 _ D5 _ _ _ - - | F5 _ D5 _ B4 _ - - - -'),
    part(drift, 'Fmaj7 Fmaj7 Dbmaj7 Dbmaj7 Amaj7 Amaj7 Dm7 G7sus', 'A4 _ C5 _ E5 _ - C5 A4 _ | G4 _ _ _ - - E4 _ F4 _ | Ab4 _ C5 _ F5 _ - C5 Ab4 _ | Eb4 _ _ _ - - F4 _ Ab4 _ | G#4 _ C#5 _ E5 _ - C#5 A4 _ | B4 _ _ _ - - E4 _ G#4 _ | F4 _ A4 _ C5 _ - D5 _ _ | C5 _ _ _ G4 _ - - - -')] };

  // "Odd Jobs Only": honest work, badly dressed. F major; in the middle the floor drops a step at a time and everybody pretends it didn't
  const job = { voice: 'toy', melVol: 0.085, pad: 0.022, low: 'A3', bass: 0.09, bassPat: '0 - - 2 - - 0 - | 0 - - 2 - 3 2 -', arp: 0.026, arpPat: '- - 1 - - 1 - 2', arpVoice: 'pluck', drums: { kick: 'x - - x - - x -', snap: '- - x - - - x -', clack: '- o - - - o - o', tick: 'x o x o x o x o' } };
  const stop = { bassPat: '0 0 - - - - - -', arp: 0, pad: 0, drums: { kick: 'x x - - - - - -', clack: '- - - - x - x o' } };
  P['monk-job'] = { title: 'Odd Jobs Only', bpm: 124, loop: true, gap: 0, echo: [0.75, 0.14], again: [{ voice: 'reed', melVol: 0.08, keep: [0, 1] }, { duet: 0.5, duetVoice: 'horn', keep: [0, 1] }], parts: [
    part(job, 'F D7 G7 C7 F Bb C7 F', 'A4 - C5 A4 - F4 A4 - | - F#4 - A4 C5 - A4 - | B4 - D5 B4 - G4 B4 - | - Bb4 - G4 E4 - - - | A4 - C5 A4 - F4 C4 - | - D4 F4 - Bb4 - D5 - | E5 - D5 - C5 Bb4 - G4 | F4 - - F4 - - - -'),
    part(job, 'Dm A7 Dm G7 Bb F/A G7 C7', 'D5 - - C#5 D5 - A4 - | - G4 - E4 C#4 - E4 - | F4 - - E4 F4 - A4 - | - B4 - D5 F5 - D5 - | D5 - Bb4 D5 - F5 D5 - | C5 - A4 C5 - F4 A4 - | B4 - G4 B4 - D5 - F5 | E5 - C5 - - - - -'),
    part(job, 'F Eb Db C7 F Eb Db C7', 'F4 F4 - C5 - - - - | Eb4 Eb4 - Bb4 - - - - | Db4 Db4 - Ab4 - - F4 - | E4 - G4 - Bb4 - C5 - | A4 A4 - F5 - - - - | G4 G4 - Eb5 - - - - | F4 F4 - Db5 - - Ab4 - | G4 - Bb4 - E5 - - -', Object.assign({ voice: 'horn', melVol: 0.095 }, stop)),
    part(job, 'F D7 G7 C7 F Bb C7 F', 'A4 - C5 A4 - F4 A4 - | - F#4 - A4 C5 - A4 - | B4 - D5 B4 - G4 B4 - | - Bb4 - G4 E4 - - - | A4 - C5 A4 - F4 C4 - | - D4 F4 - Bb4 - D5 - | E5 - D5 - C5 Bb4 - G4 | F4 - - F5 - - F4 -', { voice: 'wood', melVol: 0.12, duet: 0.4, duetVoice: 'pluck' })] };

  // "Two Drums and a Borrowed Hat": bongo night, A in the Dorian mode, hands and wood
  const night = { voice: 'reed', melVol: 0.085, pad: 0.03, low: 'G3', bass: 0.1, bassPat: '0 - - 0 - 2 3 - | 0 - - 0 - - 2 -', arp: 0.026, arpPat: '- 1 - 2 - 1 - 2', arpVoice: 'pluck', drums: { tom: 'x - o x - o x o | x - o x - x o o', clack: '- - x - - - x -', tick: 'o x o x o x o x', kick: 'x - - - x - - -' } };
  P['monk-bongo'] = { title: 'Two Drums and a Borrowed Hat', bpm: 117, loop: true, gap: 0, echo: [0.75, 0.18], again: [{ voice: 'wood', melVol: 0.12, duet: 0.5 }, { voice: 'horn', melVol: 0.09, counter: 0.03 }], parts: [
    part(night, 'Am D Am D F G Am Am', 'A4 - - C5 - A4 E4 - | F#4 - A4 - - - - - | A4 - - C5 - E5 D5 - | C5 - A4 - - - - - | A4 - C5 - F5 - - E5 | - D5 - B4 - G4 - - | A4 - - E4 - G4 A4 - | - - - - - - - -'),
    part(night, 'Dm7 G Cmaj7 Fmaj7 Dm7 E7 Am Am', 'A4 - F4 C5 - - D5 - | B4 - - G4 - - F4 - | E4 - G4 C5 - - B4 - | A4 - - - - - - - | F5 - - E5 D5 - A4 - | G#4 - D5 - B4 - E5 - | C5 - A4 - - E4 - - | A4 - - - - - - -')] };

  // "Number Go Up": coins that aren't there. The same happy four bars, a step higher every time, until it is a long way down
  const up = { voice: 'toy', melVol: 0.085, pad: 0.03, low: 'A3', bass: 0.085, bassPat: '0 - 0 3 - 0 3 -', arp: 0.03, arpPat: '0 1 2 3 2 1 2 1', arpVoice: 'toy', drums: { kick: 'x - - - x - - -', snap: '- - x - - - x -', tick: 'o x o x o x o x' } };
  P['monk-coin'] = { title: 'Number Go Up', bpm: 126, loop: true, gap: 0, echo: [0.75, 0.2], again: [{ duet: 0.5, duetVoice: 'horn', keep: [0, 1, 2] }, { voice: 'box', counter: 0.035, keep: [0, 1, 2] }], parts: [
    part(up, 'C G/B Am7 F', 'E4 G4 C5 - B4 - G4 - | D4 G4 B4 - A4 - G4 - | C4 E4 A4 - G4 - E4 - | F4 A4 C5 - D5 - - -'),
    part(up, 'D A/C# Bm7 G', 'F#4 A4 D5 - C#5 - A4 - | E4 A4 C#5 - B4 - A4 - | D4 F#4 B4 - A4 - F#4 - | G4 B4 D5 - E5 - - -', { duet: 0.3 }),
    part(up, 'E B/D# C#m7 A', 'G#4 B4 E5 - D#5 - B4 - | F#4 B4 D#5 - C#5 - B4 - | E4 G#4 C#5 - B4 - G#4 - | A4 C#5 E5 - F#5 - - -', { duet: 0.45, arp: 0.036 }),
    part(up, 'F# F# F7 E7 Eb7 D7 Db7 C7', 'A#4 C#5 F#5 - - - F#5 - | F#5 - - - - - - - | F5 - - C5 - - A4 - | E5 - - B4 - - G#4 - | Eb5 - - Bb4 - - G4 - | D5 - - A4 - - F#4 - | Db4 - - - - - - - | - - - - C4 - E4 -', { voice: 'horn', melVol: 0.095, arp: 0, bassPat: '0 - - 0 - - 0 -', drums: { kick: 'x - - x - - x -', tom: '- - - - - - x x' } })] };

  // "Thorough": the threat, and it has nice manners. A tango for somebody else's kneecaps, E minor
  const tango = { voice: 'string', melVol: 0.105, pad: 0.03, low: 'G3', bass: 0.1, bassPat: '0 - - 2 3 - 2 -', arp: 0.03, arpPat: '- - - - 1 - 2 - | - - - - 1 2 1 -', arpVoice: 'string', drums: { kick: 'x - - x x - - -', snap: '- - - - x - - - | - - - - x - o x', tick: 'o - o - o - o -' } };
  P['monk-gun'] = { title: 'Thorough', bpm: 104, loop: true, gap: 0, echo: [1, 0.24], again: [{ voice: 'reed', melVol: 0.085, counter: 0.035, counterVoice: 'horn' }, { voice: 'horn', melVol: 0.09, duet: 0.4, duetVoice: 'string' }], parts: [
    part(tango, 'Em Em Am6 B7 Em C7 F#m7b5 B7', 'B4 _ _ A#4 B4 - G4 - | E4 - - - - - F#4 G4 | A4 _ _ G#4 A4 - F#4 - | D#4 - - - - - - - | E4 - G4 - B4 - E5 - | D5 _ _ C5 Bb4 - G4 - | A4 _ _ G4 E4 - C4 - | D#4 - F#4 - A4 - B4 -'),
    part(tango, 'Am6 D7 Gmaj7 Cmaj7 F#m7b5 B7 Em Em', 'C5 _ - E5 C5 - A4 - | F#4 _ - A4 C5 - - - | B4 _ - D5 B4 - G4 - | E4 _ - G4 B4 - - - | A4 _ - C5 E5 - C5 - | D#5 _ - C5 B4 - A4 - | G4 - F#4 - E4 - - - | - - - - - - B3 -', { voice: 'warm', melVol: 0.085 })] };

  // "One Window Left": the lamp post. Hardly anything: somebody small, high up, at night. F sharp minor
  const lamp = { voice: 'box', melVol: 0.09, pad: 0.05, padVoice: 'choir', low: 'G#3', bass: 0.05, bassVoice: 'round', bassPat: '0 - - - - - - -', arp: 0.014, arpPat: '- - - - - - - 2 | - - - 3 - - - -', arpVoice: 'glass' };
  P['monk-lamp'] = { title: 'One Window Left', bpm: 60, loop: true, gap: 2, echo: [1.5, 0.42], again: [{ voice: 'ep' }, { voice: 'glass', duet: 0.35 }], parts: [
    part(lamp, 'F#m D A/C# E F#m D Bm7 C#7', '- - C#5 _ _ _ A4 _ | F#4 _ _ _ - - - - | - - E5 _ _ _ C#5 _ | B4 _ _ _ - - - - | - - C#5 _ _ _ F#5 _ | E5 _ D5 _ A4 _ - - | - - F#4 _ B4 _ D5 _ | C#5 _ _ _ G#4 _ F4 _'),
    part(lamp, 'D E F#m F#m', '- - A4 _ F#4 _ A4 _ | G#4 _ _ _ B4 _ - - | A4 _ _ _ _ _ C#4 _ | F#4 _ _ _ - - - -')] };

  // "Early, for Her": Dr. Slowe on her way. It sets out in G and gets there when it gets there
  const slow = { meter: 3, voice: 'reed', melVol: 0.08, pad: 0.035, low: 'G3', bass: 0.085, bassVoice: 'round', bassPat: '0 - - 2 - - | 0 - - 3 - -', arp: 0.022, arpPat: '- - 1 - 2 -', arpVoice: 'ep', drums: { tom: 'o - - o - -' } };
  P['monk-slow'] = { title: 'Early, for Her', bpm: 72, loop: true, gap: 1, echo: [1, 0.18], again: [{ voice: 'ep', melVol: 0.09 }, { duet: 0.4, duetVoice: 'warm' }], parts: [
    part(slow, 'G F C/E G Em7 C D7sus D7', 'D4 _ _ G4 _ _ | A4 _ _ _ F4 _ | G4 _ _ E4 _ _ | D4 _ _ _ - - | E4 _ _ B4 _ _ | C5 _ _ _ G4 _ | A4 _ G4 _ C4 _ | D4 _ _ _ - -'),
    part(slow, 'Cmaj7 Bm7 Am7 G/B C A7 D7sus G', 'E4 _ G4 _ B4 _ | A4 _ _ _ F#4 _ | C4 _ E4 _ G4 _ | D4 _ _ _ B4 _ | C5 _ B4 _ G4 _ | C#5 _ _ _ E4 _ | C5 _ A4 _ G4 _ | G4 _ _ _ - -')] };

  // ---------- "What She Hummed" ----------
  // His mother's song, and everything that is made of it. It starts with the two notes she hums, a step down that is too wide to be a step, and it always stops
  // before its last note: she never got that far, he was asleep by then. The first machine climbs the same three notes the other way (sounds.js, press), and
  // that is why he stayed with it. Only the last version says the last note.
  const hers = 'G4 _ _ _ E4 _ | E4 _ D4 _ E4 _ | A4 _ _ _ G4 _ | E4 _ _ _ _ _ | F4 _ G4 _ C5 _ | B4 _ G4 _ E4 _ | F4 _ _ E4 D4 _', open = ' | D4 _ _ _ - -', home = ' | C4 _ _ _ _ _';
  const more = 'C5 _ _ _ B4 _ | G4 _ _ _ E4 _ | A4 _ B4 _ C5 _ | E5 _ _ _ D5 _ | C5 _ _ _ Ab4 _ | G4 _ _ _ E4 _ | D4 _ _ E4 D4 _';
  const A1 = 'C Am7 F C/E F Em7 Dm7 G7sus', B1 = 'Am7 Em7 F C/E Fm6 C/G G7sus', her = { meter: 3, low: 'G3' };
  // she herself, up in the leaves: a mouth that is shut, and one low string
  P['her-song'] = { title: 'What She Hummed', bpm: 66, loop: true, gap: 3, echo: [1.5, 0.3], again: [{ duet: 0.3, duetVoice: 'warm' }, { voice: 'warm', melVol: 0.08 }], parts: [
    part(Object.assign({ voice: 'mum', melVol: 0.105, pad: 0.03, padVoice: 'choir', bass: 0.04, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0 }, her), A1, hers + open)] };
  // from the van, and at night: a few of the notes, a long way off
  P['her-far'] = { title: 'A Long Way Off', bpm: 50, loop: true, gap: 4, echo: [2, 0.5], again: [{ voice: 'box', melVol: 0.07 }, { voice: 'glass' }], parts: [
    part(Object.assign({ voice: 'glass', melVol: 0.13, pad: 0.026, padVoice: 'choir', bass: 0.03, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0 }, her), 'Am7 Am7 F F Am7 Em7 Dm7 Dm7', 'G4 _ _ _ E4 _ | - - - - - - | G4 _ _ _ E4 _ | - - - - - - | - - G4 _ E4 _ | D4 _ _ _ _ _ | - - - - - - | - - - - - -')] };
  // the laboratory: one held note, a clock that isn't quite in it, and the two notes when nobody is listening
  P['her-lab'] = { title: 'Room Nine', bpm: 60, loop: true, gap: 0, echo: [1, 0.24], again: [{ arpVoice: 'glass' }, { voice: 'glass' }], parts: [
    part({ meter: 4, voice: 'ep', melVol: 0.065, pad: 0.046, padVoice: 'pad', low: 'E3', bass: 0.045, bassVoice: 'round', bassPat: '0 - - - - - - -', arp: 0.02, arpPat: '- - - - 1 - - - | - - - - - - 2 -', arpVoice: 'wood' }, 'Am9 Am9 Fmaj7 Fmaj7 Am9 Am9 Em7 Em7', '- - - - - - - - | - - E4 _ _ _ _ _ | - - - - - - - - | - - C4 _ _ _ B3 _ | - - - - - - - - | - - G4 _ _ _ E4 _ | - - - - - - - - | - - - - - - - -')] };
  // what the machine made of it: the same tune with lights on. Too quick, a grin in it, and it never ends because it isn't allowed to
  P['her-wheels'] = { title: 'So Close, Sir', bpm: 132, loop: true, gap: 0, echo: [0.75, 0.2], again: [{ duet: 0.5, duetVoice: 'horn' }, { voice: 'box', counter: 0.03 }], parts: [
    part({ meter: 3, voice: 'toy', melVol: 0.08, pad: 0.024, low: 'G3', bass: 0.085, bassPat: '0 - 2 - 2 -', arp: 0.026, arpPat: '- 1 2 1 2 1', arpVoice: 'toy', drums: { kick: 'x - - - - -', tick: '- - x - x -' } }, 'C Am7 F C/E F Em7 Dm7 G7b9 C Am7 F C/E Ab7 Ab7 G7b9 G7b9', 'G4 G4 - G4 E4 - | E4 - D4 - E4 - | A4 A4 - A4 G4 - | E4 - - - - - | F4 - G4 - C5 - | B4 - G4 - E4 - | F4 F4 - E4 D4 - | F4 - Ab4 - B4 - | G4 G4 - G4 E4 - | E4 - D4 - E4 - | A4 A4 - A4 G4 - | E4 - G4 - C5 - | Eb5 - C5 - Ab4 - | Eb5 - C5 - Gb4 - | F4 - Ab4 - B4 - | D5 - B4 - F4 -')] };
  // nobody but him: a piano in another room, slowly, looking for how it went on
  P['her-alone'] = { title: 'How Did It Go On', bpm: 56, loop: true, gap: 3, echo: [1.5, 0.3], again: [{ voice: 'box', melVol: 0.08 }, { counter: 0.026, counterVoice: 'string' }], parts: [
    part(Object.assign({ voice: 'ep', melVol: 0.1, pad: 0.024, bass: 0.045, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0 }, her), 'Am7 F C/E G7sus Am7 F Dm7 E7', 'G4 _ _ _ E4 _ | - - G4 _ E4 _ | - - - - D4 _ | E4 _ _ _ _ _ | A4 _ _ _ G4 _ | - - A4 _ G4 _ | F4 _ _ _ _ _ | - - - - - -')] };
  // and all of it, with the last note
  P['her-home'] = { title: 'The Last Note', bpm: 63, loop: true, gap: 5, echo: [1.5, 0.28], again: [{ counter: 0.035, counterVoice: 'string' }, { voice: 'flute', duet: 0.3, duetVoice: 'warm' }], parts: [
    part(Object.assign({ voice: 'ep', melVol: 0.095, pad: 0.036, padVoice: 'choir', bass: 0.055, bassVoice: 'round', bassPat: '0 - - - - -', arp: 0.018, arpPat: '- - 1 - 2 -', arpVoice: 'glass' }, her), A1, hers + open),
    part(Object.assign({ voice: 'warm', melVol: 0.08, duet: 0.3, duetVoice: 'mum', pad: 0.048, padVoice: 'choir', bass: 0.07, bassVoice: 'round', bassPat: '0 - - - 2 -', arp: 0.024, arpPat: '- 1 2 3 2 1', arpVoice: 'box' }, her), B1 + ' C', more + home)] };
})(typeof self !== 'undefined' ? self : this);
