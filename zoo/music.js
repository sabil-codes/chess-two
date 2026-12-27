// The zoo's music and sounds, made in the browser from soft sine tones (Web Audio). All pieces are written here as notes.
// Kept gentle, as on the rest of the site: sine voices only, a low-pass over everything, nothing strong above about 1 kHz.
(function (root){
  'use strict';
  const M = {};
  let ctx = null, master = null, musicOut = null, musicBus = null, sfxBus = null, petBus = null, asked = -1e9, levels = [1, 1, 1], playing = null, timer = 0, muted = false;
  const PAGE = typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset || {}, SOUND = 'zoo-sound' + (PAGE.who ? ':' + PAGE.who : ''); // each player on this device has their own
  try { muted = (localStorage.getItem(SOUND) || (PAGE.back != null && localStorage.getItem('zoo-sound'))) === 'off'; } catch (e) {}

  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const freq = n => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return m ? 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12) : 0; };
  const CHORD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus: [0, 5, 7], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9], '7sus': [0, 5, 7, 10] };
  const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);
  function chordNotes(name, oct){
    const m = /^([A-G][#b]?)([^/]*)/.exec(name), root = NOTE[m[1]], q = CHORD[m[2]] || CHORD[''];
    return q.map(i => midiHz(root + i + (oct + 1) * 12));
  }
  // the lowest note of a chord: 'D/F#' stands on F#
  const bassRoot = name => { const m = /\/([A-G][#b]?)$/.exec(name); return NOTE[m ? m[1] : /^[A-G][#b]?/.exec(name)[0]]; };

  function start(){
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.4;
    master.connect(lp); lp.connect(ctx.destination);
    musicOut = ctx.createGain(); musicOut.gain.value = loud(levels[0]); musicOut.connect(master); // the player's own level, under every piece
    musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(musicOut);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.6 * loud(levels[1]); sfxBus.connect(master);
    // voices: the animals (zoo/voices.js) go past the low-pass above, which would take the mouth out of a quack, and through a wider one of their own
    petBus = ctx.createGain(); petBus.gain.value = petGain(); const wide = ctx.createBiquadFilter(); wide.type = 'lowpass'; wide.frequency.value = 2600; wide.Q.value = 0.4; petBus.connect(wide); wide.connect(ctx.destination);
    return ctx;
  }
  // phones allow sound only from the end of a touch: the page calls M.unlock() from a tap
  M.unlock = function (){ start(); asked = Date.now(); if (ctx && ctx.state !== 'running' && !(root.document && root.document.hidden)) ctx.resume(); }; // a phone call leaves an iPhone's sound 'interrupted'
  // quiet while nobody is looking (another tab, a locked phone), and on again where it was
  M.rest = off => { if (ctx) (off ? ctx.suspend() : ctx.resume()).catch(() => {}); };
  M.muted = () => muted;
  // talk: quiet while the keeper speaks to an animal, and back again
  M.hush = on => { if (!ctx) return; master.gain.setTargetAtTime(on || muted ? 0 : 0.55, ctx.currentTime, 0.08); petBus.gain.setTargetAtTime(on ? 0 : petGain(), ctx.currentTime, 0.08); if (!on) M.unlock(); };
  M.setMuted = function (v){
    muted = !!v; try { localStorage.setItem(SOUND, muted ? 'off' : 'on'); } catch (e) {}
    if (master){ master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.1); petBus.gain.setTargetAtTime(petGain(), ctx.currentTime, 0.1); }
  };

  // the two sliders in the settings: 1 is as loud as the pieces were made, 0 is silence (settings.js)
  const loud = v => v <= 0 ? 0 : Math.pow(v, 1.6);
  M.setLevels = function (music, sounds, animals = sounds){
    levels = [music, sounds, animals]; if (!ctx) return; petBus.gain.setTargetAtTime(petGain(), ctx.currentTime, 0.05);
    musicOut.gain.setTargetAtTime(loud(music), ctx.currentTime, 0.05); sfxBus.gain.setTargetAtTime(0.6 * loud(sounds), ctx.currentTime, 0.05);
  };

  // voices: where the animals' sounds go in, or null while they can't be heard: sound off, their slider at 0, or no tap yet
  const petGain = () => muted ? 0 : 0.6 * loud(levels[2]);
  M.voices = () => ctx && petGain() > 0 && (ctx.state === 'running' || Date.now() - asked < 1500) ? { ctx, out: petBus } : null;

  // one soft voice: a sine, an octave sine very quietly on top for bells, a gentle envelope
  function voice(bus, f, t, dur, kind, vol){
    if (!f) return;
    if (SOFT[kind]) return softVoice(bus, f, t, dur, SOFT[kind], vol);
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

  // more ways to sound, still sines only. a: attack, r: release, held: stays level while the key is down, over: [times the note, how loud, how long]
  const SOFT = {
    flute: { a: 0.07, r: 0.28, held: true, over: [[2, 0.07, 0]] },     // breathy without breath: a slow start and a level tone
    warm: { a: 0.04, r: 0.35, held: true, over: [[0.5, 0.22, 0]] },    // a second sine an octave below: a round, low voice
    wood: { a: 0.006, r: 0.34, over: [[2, 0.12, 0.07]] },              // short and dry, like a wooden bar
    glass: { a: 0.02, r: 1.7, over: [[1.003, 0.5, 1.4]] },             // rings on for a while
    thump: { a: 0.008, r: 0.16, over: [] },                            // a soft low tap in place of drums
  };
  function softVoice(bus, f, t, dur, k, vol){
    const line = (hz, v, len) => {
      if (hz > 1100) return; // overtones never go into the shrill part
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz;
      const end = len ? t + k.a + len : k.held ? t + Math.max(dur, k.a) + k.r : t + k.a + k.r;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + k.a);
      if (k.held && !len) g.gain.setValueAtTime(v, t + Math.max(dur, k.a));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g); g.connect(bus); o.start(t); o.stop(end + 0.05);
    };
    line(f, vol, 0);
    for (const [times, v, len] of k.over) line(f * times, vol * v, len);
  }

  // ---------- the pieces ----------
  // mel: one token per eighth note (a note, '-' rest, '_' hold). chords: one per bar (4 beats). Played once or looped.
  // More pieces live in music-places.js, music-minis.js, music-holidays.js and music-chapters.js, which add to M.PIECES. A part there may also have:
  //   meter (beats in a bar, 4), step (tokens in a beat, 2), swing (how late the off-beats come, as a share of a token)
  //   voice, melVol: how the melody sounds; and: [{mel, voice, vol}], more lines at the same time
  //   low: the note the pad's chords are folded above, so that they move little; bassPat, arpPat: one bar of tokens (a chord note 0, 1, 2..., '-' or '_'),
  //   arpVoice, arpOct; tap: one bar of tokens, x a soft low tap and o a softer one. gap: seconds of quiet before a loop starts again (4)
  // level: turns a whole piece up or down; set by measuring, so that the tunes are about equally loud (-32 LUFS, night and lullaby a little less)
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
  const held = (toks, i) => { let n = 1; while (toks[i + n] === '_') n++; return n; };
  // a piece as plain numbers: its length in seconds and, bar by bar, what sounds when {f, t, dur, kind, vol} (t from the start of the piece)
  function plan(piece){
    if (piece.plan) return piece.plan;
    const beat = 60 / piece.bpm, bars = [], tune = []; let t = 0;
    for (const part of piece.parts){
      const step = part.step || 2, meter = part.meter || 4, perBar = step * meter, tok = beat / step, barLen = meter * beat;
      const at = i => i * tok + (part.swing && i % 2 ? part.swing * tok : 0);
      const mine = part.chords.map((ch, b) => ({ t: t + b * barLen, dur: barLen, ev: [] }));
      const pattern = (pat, bar, play) => { const p = parse(pat); p.forEach((x, i) => { if (x !== '-' && x !== '_') play(x, bar.t + at(i), held(p, i) * tok); }); };
      part.chords.forEach((ch, b) => {
        const bar = mine[b], put = (f, bt, dur, kind, vol) => bar.ev.push({ f, t: bt, dur, kind, vol });
        const cn = part.low ? fold(ch, part.low) : chordNotes(ch, 3);
        if (part.pad) for (const f of cn) put(f, bar.t, barLen - 0.05, 'pad', part.pad / cn.length * 2);
        const low = midiHz(bassRoot(ch) + 36);
        if (part.bassPat) pattern(part.bassPat, bar, (x, bt, dur) => put(x === '0' ? low : tone(ch, +x, 2), bt, dur, 'bass', part.bass * (bt > bar.t ? 0.8 : 1)));
        else if (part.bass){
          put(low, bar.t, beat * 1.5, 'bass', part.bass);
          if (meter > 3) put(low, bar.t + 2 * beat, beat * 1.5, 'bass', part.bass * 0.8);
        }
        if (part.arpPat) pattern(part.arpPat, bar, (x, bt, dur) => put(tone(ch, +x, part.arpOct || 4), bt, dur, part.arpVoice || 'pluck', part.arp));
        else if (part.arp) for (let k = 0; k < perBar; k++) put(chordNotes(ch, 4)[k % 3], bar.t + k * tok, tok, 'pluck', part.arp * (k % 2 ? 0.7 : 1));
        if (part.tap) pattern(part.tap, bar, (x, bt) => put(98, bt, 0.1, 'thump', x === 'x' ? 0.11 : 0.06));
      });
      const line = (mel, kind, vol, main) => {
        const n = parse(mel);
        n.forEach((x, i) => {
          if (x === '-' || x === '_') return;
          const bar = mine[Math.floor(i / perBar)], ev = { f: freq(x), t: t + at(i), dur: held(n, i) * tok, kind, vol };
          bar.ev.push(ev); if (main) tune.push({ t: ev.t, dur: ev.dur, note: x, beat: i % step === 0 });
        });
      };
      line(part.mel, part.voice || 'bell', part.melVol || 0.09, true);
      for (const l of part.and || []) line(l.mel, l.voice || 'bell', l.vol || 0.05);
      bars.push(...mine); t += part.chords.length * barLen;
    }
    if (piece.level) for (const bar of bars) for (const e of bar.ev) e.vol *= piece.level;
    const out = { length: t, gap: piece.loop ? (piece.gap === undefined ? 4 : piece.gap) : 0, bars, tune, beat };
    Object.defineProperty(piece, 'plan', { value: out });
    return out;
  }
  // chord note k, counting up through the octaves
  function tone(ch, k, oct){ const c = chordNotes(ch, oct); return c[k % c.length] * Math.pow(2, Math.floor(k / c.length)); }
  function fold(ch, low){ const lo = freq(low); return chordNotes(ch, 3).map(f => { while (f < lo * 0.999) f *= 2; while (f >= lo * 1.999) f /= 2; return f; }); }
  M.plan = name => PIECES[name] ? plan(PIECES[name]) : null;

  // plays a piece; a looped one goes round with a breath between (piece.gap); a new piece fades out the old.
  // Bars are handed to the browser a few seconds ahead, timed by the sound's own clock, so a loop joins on the beat and a long piece doesn't
  // load a phone with every note at once. After a pause (a hidden tab) it carries on from the next bar and never plays a pile of late ones.
  const AHEAD = 3; let run = null;
  M.play = function (name){
    if (!start() || playing === name) return;
    stopMusic();
    const piece = PIECES[name]; if (!piece) return;
    playing = name;
    run = { plan: plan(piece), loop: !!piece.loop, round: 0, bar: 0, t0: ctx.currentTime + 0.1 };
    pump();
  };
  function pump(){
    const r = run; if (!r) return;
    for (;;){
      if (r.bar >= r.plan.bars.length){
        if (!r.loop) return;
        r.bar = 0; r.round++; r.t0 += r.plan.length + r.plan.gap;
      }
      const bar = r.plan.bars[r.bar], late = ctx.currentTime - (r.t0 + bar.t);
      if (late > 0.02) r.t0 += late + 0.1;
      if (r.t0 + bar.t > ctx.currentTime + AHEAD) break;
      for (const e of bar.ev) voice(musicBus, e.f, r.t0 + e.t, e.dur, e.kind, e.vol);
      r.bar++;
    }
    timer = setTimeout(pump, 700);
  }
  // for a game that follows the tune. beats(name): {length, gap, beat, tune: [{t, dur, note, beat}]}, all in seconds from the start of the piece;
  // every melody note is there, and beat says whether it falls on a beat. clock(): where the playing piece is now, as heard: {name, t, round},
  // t below 0 just before the start and past length in the quiet before the next round; null when nothing plays.
  M.beats = name => { const p = M.plan(name); return p && { length: p.length, gap: p.gap, beat: p.beat, tune: p.tune.map(n => Object.assign({}, n)) }; };
  M.clock = function (){
    if (!run || !ctx) return null;
    const whole = run.plan.length + run.plan.gap; let t = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - run.t0, round = run.round;
    if (t < 0 && round > 0){ t += whole; round--; } // the next round is lined up already
    return { name: playing, t, round };
  };
  function stopMusic(){ clearTimeout(timer); playing = null; run = null; if (musicBus && ctx){ musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4); const b = musicBus; setTimeout(() => b.disconnect(), 2500); musicBus = ctx.createGain(); musicBus.connect(musicOut); } }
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
  // one soft note by name, for games where a tap plays the tune (zoo/mini-lullaby.js)
  M.note = (n, dur = 0.6, vol = 0.1) => { if (start() && !muted) voice(sfxBus, freq(n), ctx.currentTime + 0.01, dur, 'bell', vol); };
  // a soft hand drum, 0 low and 1 high (zoo/monkey-thrills.js)
  M.drum = k => { if (!start() || muted) return; const t = ctx.currentTime + 0.005, f = k ? 262 : 165; voice(sfxBus, f, t, 0.1, 'thump', 0.2); voice(sfxBus, f * 1.5, t, 0.06, 'thump', 0.05); };
  root.ZooMusic = M;
})(typeof self !== 'undefined' ? self : this);
