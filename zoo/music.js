// The zoo's music and sounds, made in the browser from soft sine tones (Web Audio). All pieces are written here as notes.
// Kept gentle, as on the rest of the site: sine voices only, a low-pass over everything, nothing strong above about 1 kHz.
(function (root){
  'use strict';
  const M = {};
  let ctx = null, master = null, musicBus = null, sfxBus = null, playing = null, timer = 0, muted = false;
  try { muted = localStorage.getItem('zoo-sound') === 'off'; } catch (e) {}

  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const freq = n => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return m ? 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12) : 0; };
  const CHORD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus: [0, 5, 7], add9: [0, 4, 7, 14] };
  function chordNotes(name, oct){
    const m = /^([A-G][#b]?)(.*)$/.exec(name), root = NOTE[m[1]], q = CHORD[m[2]] || CHORD[''];
    return q.map(i => 440 * Math.pow(2, (root + i + (oct + 1) * 12 - 69) / 12));
  }

  function start(){
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.4;
    master.connect(lp); lp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.6; sfxBus.connect(master);
    return ctx;
  }
  // phones allow sound only from the end of a touch: the page calls M.unlock() from a tap
  M.unlock = function (){ start(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
  M.muted = () => muted;
  M.setMuted = function (v){
    muted = !!v; try { localStorage.setItem('zoo-sound', muted ? 'off' : 'on'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.1);
  };

  // one soft voice: a sine, an octave sine very quietly on top for bells, a gentle envelope
  function voice(bus, f, t, dur, kind, vol){
    if (!f) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    const a = kind === 'pad' ? Math.min(0.6, dur * 0.4) : 0.012, rel = kind === 'pad' ? 0.8 : kind === 'bass' ? 0.25 : Math.min(1.6, dur * 1.4 + 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
    if (kind === 'pad'){ g.gain.setValueAtTime(vol, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + rel + 0.1);
    if (kind === 'bell' && f < 700){
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2;
      g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(vol * 0.18, t + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o2.connect(g2); g2.connect(bus); o2.start(t); o2.stop(t + 0.6);
    }
    if (kind === 'pad'){ // a second sine a hair out of tune: warmth, not wobble
      const o3 = ctx.createOscillator(), g3 = ctx.createGain(); o3.type = 'sine'; o3.frequency.value = f * 1.004;
      g3.gain.setValueAtTime(0.0001, t); g3.gain.linearRampToValueAtTime(vol * 0.7, t + a); g3.gain.setValueAtTime(vol * 0.7, t + dur); g3.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
      o3.connect(g3); g3.connect(bus); o3.start(t); o3.stop(t + dur + rel + 0.1);
    }
  }

  // ---------- the pieces ----------
  // mel: one token per eighth note (a note, '-' rest, '_' hold). chords: one per bar (4 beats). Played once or looped.
  const PIECES = {
    // "Tiny Lights": the opening. Rain in A minor, then the decision, then the sunrise in C.
    opening: { bpm: 72, parts: [
      { chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'], pad: 0.05, bass: 0.07,
        mel: 'E4 _ _ - C4 _ D4 _ | E4 _ _ _ - - - - | G4 _ _ - E4 _ D4 _ | D4 _ _ _ - - - - | E4 _ _ - C4 _ A3 _ | C4 _ _ _ D4 _ E4 _ | F4 _ E4 _ D4 _ C4 _ | B3 _ _ _ _ _ - -' },
      { chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'Csus', 'C'], pad: 0.06, bass: 0.08, arp: 0.035,
        mel: 'A4 _ _ _ C5 _ B4 _ | G4 _ _ _ D4 _ E4 _ | G4 _ _ _ E5 _ D5 _ | C5 _ _ _ _ _ - - | A4 _ C5 _ D5 _ E5 _ | D5 _ _ _ B4 _ G4 _ | F4 _ E4 _ F4 _ G4 _ | E4 _ _ _ _ _ _ _' },
      { chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Fmaj7', 'Cadd9'], pad: 0.065, bass: 0.09, arp: 0.04,
        mel: 'G4 _ C5 _ E5 _ D5 _ | D5 _ _ _ B4 _ G4 _ | A4 _ C5 _ E5 _ G5 _ | F5 _ _ _ E5 _ C5 _ | C5 _ E5 _ G5 _ A5 _ | G5 _ _ _ D5 _ E5 _ | F5 _ E5 _ D5 _ C5 _ | C5 _ _ _ _ _ _ _' },
    ] },
    // "Sunny Paws": the yard, bouncy and light, F major
    yard: { bpm: 104, loop: true, parts: [
      { chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'], pad: 0.035, bass: 0.07, arp: 0.03,
        mel: 'C5 _ A4 _ F4 _ A4 _ | G4 _ _ _ E4 _ G4 _ | A4 _ F4 _ D4 _ F4 _ | D4 _ _ _ - - - - | C5 _ A4 _ F4 _ A4 _ | G4 _ _ _ C5 _ D5 _ | D5 _ C5 _ Bb4 _ A4 _ | G4 _ _ _ - - - -' },
      { chords: ['Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'F', 'F'], pad: 0.035, bass: 0.07, arp: 0.03,
        mel: 'D5 _ D5 _ C5 _ Bb4 _ | C5 _ _ _ G4 _ - - | C5 _ C5 _ A4 _ F4 _ | A4 _ _ _ - - - - | Bb4 _ D5 _ F5 _ D5 _ | E5 _ _ _ C5 _ - - | A4 _ G4 _ F4 _ G4 _ | F4 _ _ _ - - - -' },
    ] },
    // "Cozy Den": the house, slow and warm, G major
    house: { bpm: 80, loop: true, parts: [
      { chords: ['Gmaj7', 'Em7', 'Cmaj7', 'D', 'Gmaj7', 'Em7', 'Am7', 'D'], pad: 0.05, bass: 0.07,
        mel: 'B4 _ _ _ D5 _ B4 _ | G4 _ _ _ - - - - | E4 _ G4 _ B4 _ A4 _ | F#4 _ _ _ - - - - | B4 _ _ _ D5 _ E5 _ | D5 _ _ _ B4 _ - - | C5 _ B4 _ A4 _ G4 _ | A4 _ _ _ - - - -' },
    ] },
    // "Rainbow Meadow": goodbye, D minor, very slow
    farewell: { bpm: 60, parts: [
      { chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'], pad: 0.05, bass: 0.06,
        mel: 'A4 _ _ _ F4 _ _ _ | D4 _ _ _ - - - - | C4 _ F4 _ A4 _ _ _ | G4 _ _ _ - - - - | A4 _ _ _ D5 _ _ _ | C5 _ Bb4 _ A4 _ _ _ | G4 _ F4 _ E4 _ _ _ | E4 _ _ _ _ _ _ _' },
    ] },
    // a short fanfare: growing up, hatching, a chapter done
    fanfare: { bpm: 112, parts: [
      { chords: ['C', 'F', 'G', 'C'], pad: 0.05, bass: 0.07, arp: 0.045,
        mel: 'C4 _ E4 _ G4 _ C5 _ | A4 _ _ _ C5 _ _ _ | B4 _ D5 _ G4 _ B4 _ | C5 _ _ _ _ _ _ _' },
    ] },
  };
  M.PIECES = PIECES;

  function parse(mel){ return mel.replace(/\|/g, ' ').trim().split(/\s+/); }
  // schedules a piece from t0; returns its length in seconds
  function schedule(piece, t0){
    const beat = 60 / piece.bpm, eighth = beat / 2; let t = t0;
    for (const part of piece.parts){
      const notes = parse(part.mel);
      part.chords.forEach((ch, bar) => {
        const bt = t + bar * 4 * beat;
        const cn = chordNotes(ch, 3);
        for (const f of cn) voice(musicBus, f, bt, 4 * beat - 0.05, 'pad', part.pad / cn.length * 2);
        voice(musicBus, chordNotes(ch, 2)[0], bt, beat * 1.5, 'bass', part.bass);
        voice(musicBus, chordNotes(ch, 2)[0], bt + 2 * beat, beat * 1.5, 'bass', part.bass * 0.8);
        if (part.arp) for (let k = 0; k < 8; k++) voice(musicBus, chordNotes(ch, 4)[k % 3 === 2 ? 2 : k % 3], bt + k * eighth, eighth, 'pluck', part.arp * (k % 2 ? 0.7 : 1));
      });
      for (let i = 0; i < notes.length; i++){
        const n = notes[i]; if (n === '-' || n === '_') continue;
        let len = 1; while (notes[i + len] === '_') len++;
        voice(musicBus, freq(n), t + i * eighth, len * eighth, 'bell', 0.09);
      }
      t += part.chords.length * 4 * beat;
    }
    return t - t0;
  }
  // plays a piece; a looped one goes round with a breath between; a new piece fades out the old
  M.play = function (name){
    if (!start() || playing === name) return;
    stopMusic();
    const piece = PIECES[name]; if (!piece) return;
    playing = name;
    const go = () => {
      if (playing !== name) return;
      const len = schedule(piece, ctx.currentTime + 0.1);
      if (piece.loop) timer = setTimeout(go, (len + 4) * 1000);
    };
    go();
  };
  function stopMusic(){ clearTimeout(timer); playing = null; if (musicBus && ctx){ musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4); const b = musicBus; setTimeout(() => b.disconnect(), 2500); musicBus = ctx.createGain(); musicBus.connect(master); } }
  M.stop = stopMusic;
  M.now = () => playing;

  // ---------- sounds ----------
  const SFX = {
    tap: [[660, 0, 0.08]], open: [[523, 0, 0.1], [784, 0.07, 0.12]], close: [[784, 0, 0.08], [523, 0.06, 0.1]],
    yum: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.16]], meh: [[392, 0, 0.14], [349, 0.14, 0.2]],
    splash: [[880, 0, 0.06], [740, 0.05, 0.06], [622, 0.1, 0.06], [523, 0.15, 0.08], [659, 0.24, 0.1]],
    love: [[587, 0, 0.1], [740, 0.08, 0.1], [880, 0.16, 0.2]], better: [[440, 0, 0.12], [554, 0.12, 0.12], [659, 0.24, 0.2]],
    play: [[523, 0, 0.07], [659, 0.07, 0.07], [523, 0.14, 0.07], [784, 0.21, 0.14]], shiver: [[466, 0, 0.06], [440, 0.06, 0.06], [466, 0.12, 0.06]],
    coin: [[784, 0, 0.06], [988, 0.06, 0.14]], place: [[392, 0, 0.06], [523, 0.05, 0.1]], nope: [[330, 0, 0.12], [294, 0.1, 0.16]],
    step: [[220, 0, 0.03]], sparkle: [[880, 0, 0.08], [988, 0.08, 0.08], [880, 0.16, 0.08], [1047, 0.24, 0.18]],
  };
  M.sfx = function (name){
    if (!start() || muted) return;
    const list = SFX[name]; if (!list) return;
    const t = ctx.currentTime + 0.01;
    for (const [f, at, dur] of list) voice(sfxBus, f, t + at, dur, 'bell', name === 'step' ? 0.03 : 0.12);
  };
  root.ZooMusic = M;
})(typeof self !== 'undefined' ? self : this);
