// The zoo's music and sounds, made in the browser from soft sine tones (Web Audio). All pieces are written here as notes.
// The instruments are in tones.js (stacks of sines, worked out as numbers), the effects in sounds.js, the talking beeps in chatter.js.
// Kept gentle, as on the rest of the site: sines only, a low-pass over everything, little above 1 kHz, no hiss.
(function (root){
  'use strict';
  const M = {};
  let ctx = null, master = null, musicOut = null, musicBus = null, sfxBus = null, bedBus = null, petBus = null, lull = null, hold = null, hall = null, asked = -1e9, levels = [1, 1, 1], playing = null, timer = 0, muted = false;
  const PAGE = typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset || {}, SOUND = 'zoo-sound' + (PAGE.who ? ':' + PAGE.who : ''); // each player on this device has their own
  try { muted = (localStorage.getItem(SOUND) || (PAGE.back != null && localStorage.getItem('zoo-sound'))) === 'off'; } catch (e) {}

  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const freq = n => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return m ? 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12) : 0; };
  const CHORD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], 9: [0, 4, 10, 14], '7b9': [0, 4, 10, 13], m9: [0, 3, 10, 14], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10], dim: [0, 3, 6, 9], aug: [0, 4, 8], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus: [0, 5, 7], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9], '7sus': [0, 5, 7, 10] };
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
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.4;
    master.connect(lp); lp.connect(ctx.destination);
    musicOut = ctx.createGain(); musicOut.gain.value = loud(levels[0]); lull = ctx.createGain(); musicOut.connect(lull); lull.connect(master); // the player's own level, under every piece
    musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(musicOut);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.6 * loud(levels[1]); sfxBus.connect(master);
    bedBus = ctx.createGain(); bedBus.gain.value = 0.6 * loud(levels[1]); hold = ctx.createGain(); bedBus.connect(hold); hold.connect(master); // what a place sounds like (beds.js)
    // voices: the animals (zoo/voices.js) go past the low-pass above, which would take the mouth out of a quack, and through a wider one of their own
    petBus = ctx.createGain(); petBus.gain.value = petGain(); const wide = ctx.createBiquadFilter(); wide.type = 'lowpass'; wide.frequency.value = 2600; wide.Q.value = 0.4; petBus.connect(wide); wide.connect(ctx.destination);
    return ctx;
  }
  // phones allow sound only from the end of a touch: the page calls M.unlock() from a tap
  M.unlock = function (){ start(); asked = Date.now(); if (ctx && ctx.state !== 'running' && !(root.document && root.document.hidden)) go(ctx); }; // a phone call leaves an iPhone's sound 'interrupted'
  // quiet while nobody is looking (another tab, a locked phone), and on again where it was
  M.rest = off => { if (!ctx) return; if (off) ctx.suspend().catch(() => {}); else { go(ctx); listen(); } };
  // phone: Safari sometimes stays silent after a call or a locked screen: it says 'interrupted' for good, or 'running' while its clock stands still.
  // M.wake() comes with every tap (zoo/phone.js) and does nothing while all is well. If not, each tap tries a little more: go on; stop and go on; and a
  // new sound part, half a minute apart at least, with the tune, the place and the room that were there.
  const go = c => { const p = c.resume(); if (p && p.catch) p.catch(() => {}); };
  let ill = 0, look = 0, lastNew = -1e9;
  function listen(){ // half a second later: does the clock go?
    const c = ctx, t = c.currentTime; clearTimeout(look); look = setTimeout(() => { if (c !== ctx || root.document && root.document.hidden) return; ill = c.state === 'running' && c.currentTime > t ? 0 : ill + 1; }, 600);
  }
  M.wake = function (){
    if (!ctx || root.document && root.document.hidden || ctx.state === 'running' && !ill) return;
    if (ill > 1 && Date.now() - lastNew > 30000){ lastNew = Date.now(); ill = 0; anew(); } else if (ill){ const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); go(ctx); } else go(ctx);
    listen();
  };
  function anew(){
    const was = ctx, tune = playing, place = bed, room = hall && hall.name, lean = odd; clearTimeout(timer); if (bed) bed.timers.forEach(clearTimeout);
    ctx = playing = run = ring = bed = hall = maze = null; odd = 0; const p = was.close && was.close(); if (p && p.catch) p.catch(() => {});
    if (!start()) return; go(ctx); if (room) M.room(room); if (place) M.bed(place.name, place.vol); if (lean) M.odd(lean); if (tune) M.play(tune);
  }
  M.muted = () => muted;
  // talk: quiet while the keeper speaks to an animal, and back again
  M.hush = on => { if (!ctx) return; master.gain.setTargetAtTime(on || muted ? 0 : 0.55, ctx.currentTime, 0.08); petBus.gain.setTargetAtTime(on ? 0 : petGain(), ctx.currentTime, 0.08); if (!on){ M.unlock(); listen(); } }; // phone: the microphone may have taken the sound away
  M.setMuted = function (v){
    muted = !!v; try { localStorage.setItem(SOUND, muted ? 'off' : 'on'); } catch (e) {}
    if (master){ master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.1); petBus.gain.setTargetAtTime(petGain(), ctx.currentTime, 0.1); }
  };

  // the two sliders in the settings: 1 is as loud as the pieces were made, 0 is silence (settings.js)
  const loud = v => v <= 0 ? 0 : Math.pow(v, 1.6);
  M.setLevels = function (music, sounds, animals = sounds){
    levels = [music, sounds, animals]; if (!ctx) return; petBus.gain.setTargetAtTime(petGain(), ctx.currentTime, 0.05);
    musicOut.gain.setTargetAtTime(loud(music), ctx.currentTime, 0.05); for (const b of [sfxBus, bedBus]) b.gain.setTargetAtTime(0.6 * loud(sounds), ctx.currentTime, 0.05);
  };

  // voices: where the animals' sounds go in, or null while they can't be heard: sound off, their slider at 0, or no tap yet
  const petGain = () => muted ? 0 : 0.6 * loud(levels[2]);
  M.voices = () => ctx && petGain() > 0 && (ctx.state === 'running' || Date.now() - asked < 1500) ? { ctx, out: petBus } : null;

  // ---------- playing a note ----------
  // Every note is worked out once (tones.js) and kept while there is room: a tune asks for the same few dozen again and again.
  const Tones = () => root.ZooTones, kept = new Map(), ROOM = 22050 * 150; let held_ = 0; // about 2.5 minutes of notes, 13 MB
  // how much each instrument is turned up or down, so that the same number sounds about equally loud on all of them (measured by tools/zoo/hear.mjs)
  const EVEN = M.EVEN = { bell: 0.98, pluck: 0.99, wood: 1.16, glass: 0.68, box: 0.98, ep: 1.08, flute: 0.91, warm: 0.88, reed: 0.90, horn: 1.46, toy: 1.06, string: 1.80, mandole: 1.58, gasba: 0.83, imzad: 0.97, mum: 1, ah: 0.8, oh: 0.8, eh: 0.95, pad: 0.70, choir: 0.73, bass: 1.01, round: 1.06 };
  const nameOf = (kind, f, dur) => kind + '|' + f.toFixed(1) + '|' + (Tones().KINDS[kind].fix ? 0 : Math.round(Tones().KINDS[kind].ring ? Math.min(dur, Tones().KINDS[kind].ring * 5) * 25 : dur * 50));
  function buffer(key, make){
    let b = kept.get(key); if (b){ kept.delete(key); kept.set(key, b); return b; }
    const d = make(); b = ctx.createBuffer(1, d.length, Tones().RATE); b.getChannelData(0).set(d); kept.set(key, b); held_ += d.length;
    while (held_ > ROOM && kept.size > 1){ const [k, old] = kept.entries().next().value; kept.delete(k); held_ -= old.length; }
    return b;
  }
  // ---------- where it is ----------
  // room(name): everything that makes a noise, and the beeps, are in that room from now on (ZooBeds.ROOMS): tiles answer, a crate is close, trees are soft
  M.room = function (name){
    const B = root.ZooBeds; if (!B || !B.ROOMS || !Object.prototype.hasOwnProperty.call(B.ROOMS, name || '')) name = null; if (hall ? hall.name === name : !name) return; if (name && (!start() || !ctx.createConvolver)) return;
    if (hall){ const o = hall; hall = null; o.into.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { try { sfxBus.disconnect(o.into); bedBus.disconnect(o.into); } catch (e) { /* gone already */ } o.out.disconnect(); }, 4200); }
    if (!name) return; const r = B.ROOMS[name], c = ctx.createConvolver(), into = ctx.createGain(), out = ctx.createGain(), dull = ctx.createBiquadFilter(), rate = ctx.sampleRate || 44100, b = ctx.createBuffer(2, Math.ceil((r.secs + 0.05) * rate), rate);
    for (const side of [0, 1]){ const d = b.getChannelData(side); for (const [t, v] of B.taps(name, side)) d[Math.round(t * rate)] += v; } c.normalize = false; c.buffer = b;
    dull.type = 'lowpass'; dull.frequency.value = r.dull; into.gain.value = 0; into.gain.setTargetAtTime(1, ctx.currentTime, 0.08); out.gain.value = r.wet; sfxBus.connect(into); bedBus.connect(into); into.connect(dull); dull.connect(c); c.connect(out); out.connect(master); hall = { name, into, out };
  };
  M.roomNow = () => hall && hall.name;
  // quiet on purpose: the music (lull) or the place (still) goes down to k, 0 to 1, over so many seconds, and stays there until it is told otherwise
  M.lull = (k = 1, secs = 1.2) => { if (ctx && lull) lull.gain.setTargetAtTime(k, ctx.currentTime, secs / 3); };
  M.still = (k = 1, secs = 1.2) => { if (ctx && hold) hold.gain.setTargetAtTime(k, ctx.currentTime, secs / 3); };
  // how a thing sounds from there: far 0 is here, 1 is the other end of the valley, or behind two doors: softer and duller
  const FAR = M.FAR = far => ({ vol: 1 - 0.68 * far, hz: 2200 * Math.pow(0.13, far) });

  const note = (kind, f, dur) => buffer(nameOf(kind, f, dur), () => Tones().make(kind, f, dur));
  function voice(out, f, t, dur, kind, vol){
    if (!f || !Tones() || !Tones().KINDS[kind]) return null;
    return sound(out, note(kind, f, dur), t, vol * (EVEN[kind] || 1));
  }
  // o: far: 0 to 1, see FAR; pan: from -1, left, to 1, right, or [from, to] for something that goes by; rate: slower than it was made (below 1) or faster
  function sound(out, buf, t, vol, o){
    const src = ctx.createBufferSource(), g = ctx.createGain(); let last = g; src.buffer = buf; g.gain.value = vol; t = Math.max(t, ctx.currentTime);
    if (o && o.far){ const q = FAR(o.far), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = q.hz; g.gain.value = vol * q.vol; src.connect(lp); lp.connect(g); } else src.connect(g);
    if (o && o.pan && ctx.createStereoPanner){ const p = last = ctx.createStereoPanner(), [a, b] = [].concat(o.pan); g.connect(p); p.pan.value = a; if (b !== undefined && p.pan.linearRampToValueAtTime){ p.pan.setValueAtTime(a, t); p.pan.linearRampToValueAtTime(b, t + buf.duration); } }
    last.connect(out); if (o && o.rate && src.playbackRate) src.playbackRate.value = o.rate;
    if (odd && !(o && o.still)) bendy(src, t, buf.duration, o && o.rate || 1);
    src.onended = () => last.disconnect(); src.start(t); return { src, g };
  }

  // ---------- while things are odd (behind the odd door, and for a while afterwards) ----------
  // k from 0 to 1: every note of the music, the effects and the beeps leans a little off its pitch and back, all of them together, and what is said
  // or falls comes back from the other side, lower each time. At 0 everything is as it was. With less movement it stays faint.
  let odd = 0, maze = null;
  function bendy(src, t, dur, rate){ const B = root.ZooBeds, p = src.playbackRate; if (!B || !p || !p.setValueAtTime) return; const at = q => rate * Math.pow(2, B.lean(q, odd) / 12); p.setValueAtTime(at(t), t); for (let q = 0.25; q < Math.min(dur + 0.25, 6); q += 0.25) p.linearRampToValueAtTime(at(t + q), t + q); }
  M.odd = function (k){
    k = Math.max(0, Math.min(1, k || 0)); if (Math.abs(k - odd) < 0.02 && (k || !odd)) return; odd = k; if (!start() || !ctx.createDelay || !ctx.createStereoPanner) return;
    if (!maze){ if (!k) return; // two echoes that pass a sound from side to side; the length of each sways, so what comes back is never quite in tune
      maze = ctx.createGain(); maze.gain.value = 0; const dull = ctx.createBiquadFilter(), into = [], gone = [0.31, 0.47]; dull.type = 'lowpass'; dull.frequency.value = 900; sfxBus.connect(maze); maze.connect(dull);
      gone.forEach((late, i) => { const d = into[i] = ctx.createDelay(1), p = ctx.createStereoPanner(), g = ctx.createGain(), sway = ctx.createBufferSource(), by = ctx.createGain(); d.delayTime.value = late; sway.buffer = buffer('sway', () => Float32Array.from({ length: 44100 }, (_, n) => Math.sin(Math.PI * 2 * n / 44100))); sway.loop = true; sway.playbackRate.value = [0.42, 0.68][i]; by.gain.value = 0.007; sway.connect(by); by.connect(d.delayTime); sway.start(); p.pan.value = i ? 0.75 : -0.75; g.gain.value = 0.42; d.connect(p); p.connect(master); d.connect(g); into[i].back = g; });
      dull.connect(into[0]); into[0].back.connect(into[1]); into[1].back.connect(into[0]); }
    maze.gain.setTargetAtTime(k * 0.42, ctx.currentTime, 0.5);
  };
  M.oddness = () => odd;

  // ---------- what a place sounds like ----------
  // bed(name): the quiet sound of a place comes up slowly and the last one goes; bed() goes back to none
  let bed = null;
  M.bed = function (name, vol = 1){
    const B = root.ZooBeds; if (!B || !B.has(name)) name = null; if (bed ? bed.name === name : !name) return; if (name && !start()) return;
    if (bed){ const b = bed; bed = null; b.timers.forEach(clearTimeout); b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.35); setTimeout(() => { try { b.src.stop(); } catch (e) { /* gone already */ } b.g.disconnect(); }, 2200); }
    if (!name) return; const def = B.BEDS[name], src = ctx.createBufferSource(), g = ctx.createGain(), me = bed = { name, src, g, vol, timers: [], t0: ctx.currentTime };
    src.buffer = buffer('bed|' + name, () => B.make(name)); src.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(def.vol * vol, ctx.currentTime, 0.7); src.connect(g); g.connect(bedBus); src.start();
    def.now.forEach(([fx, , v], i) => { let k = 0; const next = () => { const w = B.when(name, i, k++); me.timers[i] = setTimeout(() => { if (bed !== me) return; const late = ctx.currentTime - me.t0 - w.t; if (ctx.state === 'running' && Math.abs(late) < 1) M.sfx(fx, v * vol, { pan: w.pan, bed: true }); else me.t0 += late; next(); }, Math.max(20, (w.t - (ctx.currentTime - me.t0)) * 1000)); }; next(); });
  };
  M.bedNow = () => bed && bed.name;

  // ---------- the pieces ----------
  // mel: one token per eighth note (a note, '-' rest, '_' hold). chords: one per bar (4 beats). Played once or looped.
  // More pieces live in music-places.js, music-minis.js, music-holidays.js and music-chapters.js, which add to M.PIECES. A part there may also have:
  //   meter (beats in a bar, 4), step (tokens in a beat, 2), swing (how late the off-beats come, as a share of a token)
  //   voice, melVol: how the melody sounds; and: [{mel, voice, vol}], more lines at the same time
  //   low: the note the pad's chords are folded above, so that they move little; bassPat, arpPat: one bar of tokens (a chord note 0, 1, 2..., '-' or '_'),
  //   arpVoice, arpOct; tap: one bar of tokens, x a soft low tap and o a softer one. gap: seconds of quiet before a loop starts again (4)
  //   drums: {kick, tom, snap, tick, clack}, each a bar of tokens (x loud, o soft); duet and counter: how loud a second voice under the melody is,
  //   and a slow line of its own under the chords, both found from the chords; counterVoice. Any one-bar pattern may be several bars, split by |.
  // A piece may have: echo [beats late, how loud], feel (how loosely it is played, 1), and again: what changes in the second round, the third and so
  // on (part fields laid over every part; keep: [numbers of the parts it is for]), so that a tune that goes round doesn't come back the same.
  // level: turns a whole piece up or down. Without one, LEVEL below says it: measured, so that the tunes are about equally loud (node tools/zoo/hear.mjs level)
  const PIECES = {
    // "Tiny Lights": the opening. Rain in A minor, then the decision, then the sunrise in C.
    opening: { bpm: 72, echo: [1.5, 0.3], parts: [
      { chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm9', 'E'], voice: 'box', melVol: 0.085, pad: 0.05, low: 'G3', bass: 0.06, bassVoice: 'round', arp: 0.018, arpPat: '- - - 2 - - 1 - | - - 2 - - - - 1', arpVoice: 'glass',
        mel: 'E4 _ _ - C4 _ D4 _ | E4 _ _ _ - - - - | G4 _ _ - E4 _ D4 _ | D4 _ _ _ - - - - | E4 _ _ - A4 _ G4 _ | F4 _ _ _ A3 _ C4 _ | D4 _ _ - F4 _ A4 _ | G#4 _ _ _ _ _ - -' },
      { chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'Csus', 'C'], voice: 'ep', pad: 0.055, padVoice: 'choir', low: 'G3', bass: 0.075, arp: 0.03, arpPat: '0 1 2 1 3 1 2 1', counter: 0.035, counterVoice: 'string', drums: { kick: 'o - - - o - - -' },
        mel: 'A4 _ _ _ C5 _ B4 _ | G4 _ _ _ D4 _ E4 _ | G4 _ _ _ E5 _ D5 _ | C5 _ _ _ _ _ - - | A4 _ C5 _ D5 _ E5 _ | D5 _ _ _ B4 _ G4 _ | F4 _ E4 _ F4 _ G4 _ | E4 _ _ _ _ _ _ _' },
      { chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Fmaj7', 'Cadd9'], voice: 'flute', duet: 0.4, duetVoice: 'warm', pad: 0.06, padVoice: 'choir', low: 'A3', bass: 0.085, arp: 0.034, arpPat: '0 2 1 3 2 4 3 2', arpVoice: 'box', drums: { kick: 'x - - - o - - o', snap: '- - o - - - x -' },
        mel: 'G4 _ C5 _ E5 _ D5 _ | D5 _ _ _ B4 _ G4 _ | A4 _ C5 _ E5 _ G5 _ | F5 _ _ _ E5 _ C5 _ | C5 _ E5 _ G5 _ A5 _ | G5 _ _ _ D5 _ E5 _ | F5 _ E5 _ D5 _ C5 _ | C5 _ _ _ _ _ _ _' },
    ] },
    // "Biscuit Weather": the yard. A walk with small hops in it, G major; near the end it looks over the fence into another key and comes home.
    yard: { bpm: 100, loop: true, gap: 3, echo: [0.75, 0.14], again: [{ voice: 'flute', arpVoice: 'wood', counter: 0.04 }, { voice: 'ep', duet: 0.45, drums: { kick: 'x - - - - - o -' } }], parts: YARD() },
    // "Kettle On": the house. An old electric piano, a kettle, and somebody humming in the next room, E flat.
    house: { bpm: 76, loop: true, gap: 2, echo: [1, 0.2], again: [{ voice: 'warm', arp: 0.03 }, { voice: 'box', duet: 0.35, duetVoice: 'warm' }], parts: HOUSE() },
    // "Rainbow Meadow": goodbye, D minor, very slow
    farewell: { bpm: 60, echo: [1.5, 0.34], parts: [
      { chords: ['Dm9', 'Bbmaj7', 'F', 'C', 'Dm', 'Bbmaj7', 'Gm7', 'A'], voice: 'box', duet: 0.4, duetVoice: 'glass', pad: 0.055, padVoice: 'choir', low: 'G3', bass: 0.055, bassVoice: 'round', arp: 0.016, arpPat: '- - 1 - 2 - 1 -', arpVoice: 'glass',
        mel: 'A4 _ _ _ F4 _ _ _ | D4 _ _ _ - - - - | C4 _ F4 _ A4 _ _ _ | G4 _ _ _ - - - - | A4 _ _ _ D5 _ _ _ | C5 _ Bb4 _ A4 _ _ _ | G4 _ F4 _ E4 _ _ _ | E4 _ _ _ _ _ _ _' },
    ] },
    // a short fanfare: growing up, hatching, a chapter done
    fanfare: { bpm: 112, echo: [0.75, 0.24], parts: [
      { chords: ['C', 'F', 'G', 'C'], voice: 'toy', duet: 0.55, duetVoice: 'horn', pad: 0.05, padVoice: 'choir', low: 'G3', bass: 0.08, arp: 0.036, arpPat: '0 1 2 3 2 3 4 3', arpVoice: 'box', drums: { kick: 'x - - x x - - - | x - - x x - - - | x - - x x - x - | x - - - - - - -', snap: '- - x - - - x - | - - x - - - x - | - - x - - x x x | x - - - - - - -' },
        mel: 'C4 _ E4 _ G4 _ C5 _ | A4 _ _ _ C5 _ _ _ | B4 _ D5 _ G4 _ B4 _ | C5 _ _ _ _ _ _ _' },
    ] },
  };
  function YARD(){
    const walk = { voice: 'toy', melVol: 0.085, swing: 0.12, pad: 0.03, low: 'G3', bass: 0.075, bassPat: '0 - - - 2 - 0 - | 0 - - 2 - - 3 -', arp: 0.026, arpPat: '- 1 - 2 - 1 - 2 | - 1 - 2 - 3 - 2', arpVoice: 'pluck', drums: { kick: 'x - - - o - - -', snap: '- - x - - - x - | - - x - - o x -', tick: 'x o x o x o x o' } };
    const first = 'B4 - - G4 A4 _ D4 - | F#4 - - - - - D4 E4 | G4 - - E4 G4 _ B4 - | A4 _ _ _ - - - -';
    const back = Object.assign({}, walk, { chords: ['G', 'Bm7', 'Cmaj7', 'D', 'Em7', 'C', 'D7', 'G'], mel: first + ' | G4 - - A4 E5 _ D5 - | C5 - - - - - G4 A4 | F#4 - A4 - C5 - A4 - | G4 _ _ _ - - - -' });
    return [
      Object.assign({}, walk, { chords: ['G', 'Bm7', 'Cmaj7', 'D', 'G/B', 'C', 'Am7', 'D7sus'], mel: first + ' | B4 - - G4 D5 _ B4 - | E5 - - - - - D5 C5 | B4 - A4 - E4 - G4 - | A4 _ _ _ - - - -' }), back,
      Object.assign({}, walk, { voice: 'ep', pad: 0.042, drums: { kick: 'x - - - - - o -', tick: '- - o - - - o -' }, chords: ['Cmaj7', 'Bm7', 'Cmaj7', 'Bm7', 'Am7', 'G/B', 'A7', 'D7sus'],
        mel: '- - E4 G4 C5 - B4 - | D5 _ _ - F#4 - - - | - - E4 G4 B4 - A4 - | D4 _ _ - - - - - | - - C4 E4 A4 - G4 - | B4 _ _ - D4 - - - | C#5 - - A4 G4 - E4 - | G4 _ A4 _ - - - -' }), Object.assign({}, back, { voice: 'wood', melVol: 0.11, counter: 0.03, counterVoice: 'flute' }),
      Object.assign({}, walk, { voice: 'reed', melVol: 0.075, counter: 0.035, chords: ['Em', 'Bm7', 'C', 'G', 'Em', 'Bm7', 'Ebmaj7', 'F6'],
        mel: 'E5 - D5 - B4 - G4 - | A4 - - B4 A4 - F#4 - | G4 - - - E4 - G4 - | D4 _ _ _ - - - - | E5 - D5 - B4 - D5 - | F#5 - - E5 D5 - A4 - | Bb4 _ _ _ G4 _ - - | A4 _ _ _ C5 _ - -' }), Object.assign({}, back, { duet: 0.42, arpPat: '0 1 2 1 3 2 1 2' }),
    ];
  }
  function HOUSE(){
    const slow = { voice: 'ep', melVol: 0.085, pad: 0.04, padVoice: 'pad', low: 'G3', bass: 0.065, bassVoice: 'round', bassPat: '0 - - - 2 - - - | 0 - - - - - 2 -', arp: 0.02, arpPat: '- - 2 - - 3 - - | - - - 3 - - 2 -', arpVoice: 'glass', drums: { kick: 'o - - - - - - -', tick: '- - o - - - o -' } };
    return [
      Object.assign({}, slow, { chords: ['Ebmaj7', 'Cm7', 'Fm7', 'Bb7sus', 'Gm7', 'C7', 'Fm7', 'Bb7'], mel: '- - G4 _ Bb4 _ D5 _ | C5 _ _ _ Eb4 _ - - | - - Ab4 _ C5 _ Eb5 _ | Bb4 _ _ _ Ab4 _ - - | - - Bb4 _ F4 _ D4 _ | E4 _ _ _ G4 _ - - | Ab4 _ G4 _ F4 _ C5 _ | D4 _ _ _ - - - -' }),
      Object.assign({}, slow, { voice: 'warm', melVol: 0.07, counter: 0.035, counterVoice: 'ep', chords: ['Abmaj7', 'Gm7', 'Fm7', 'Ebmaj7', 'Abmaj7', 'Abm6', 'Ebmaj7/G', 'Bb7sus'], mel: 'C5 _ - Bb4 C5 _ Eb5 _ | D5 _ _ _ Bb4 _ - - | Ab4 _ - G4 Ab4 _ C5 _ | Bb4 _ _ _ G4 _ - - | Eb4 _ G4 _ C5 _ G4 _ | B4 _ _ _ Ab4 _ F4 _ | G4 _ _ _ Bb4 _ - - | Eb5 _ C5 _ Ab4 _ - -' }),
      Object.assign({}, slow, { chords: ['Ebmaj7', 'Cm7', 'Fm7', 'Bb7', 'Abmaj7', 'Gm7', 'Fm7', 'Eb'], mel: '- - G4 _ Bb4 _ D5 _ | C5 _ _ _ G4 _ - - | - - C5 _ Ab4 _ F4 _ | Ab4 _ _ _ F4 _ - - | Eb4 _ _ _ C5 _ Bb4 _ | D4 _ _ _ Bb4 _ - - | Ab4 _ G4 _ F4 _ D4 _ | Eb4 _ _ _ _ _ - -' }),
    ];
  }
  M.PIECES = PIECES;
  const LEVEL = M.LEVEL = { opening: 1.97, yard: 2.54, house: 2.56, farewell: 2.40, fanfare: 1.83, beach: 2.11, forest: 2.53, night: 2.69, snow: 3.09, 'mini-bath': 2.47, 'mini-dinner': 2.46, 'mini-fetch': 2.27, 'mini-medicine': 2.11, 'mini-lullaby': 2.39, 'mini-hide': 2.67, hall: 2.35, 'hall-table': 1.98, 'holiday-valentine': 2.07, 'holiday-spring': 2.56, 'holiday-autumn': 2.18, 'holiday-winter': 2.72, 'alg-yard': 2.07, 'alg-beach': 2.17, 'alg-forest': 2.14, 'alg-night': 2.47, 'alg-house': 2.27, 'alg-evening': 2.72, 'holiday-yennayer': 2.11, 'holiday-eid': 2.03, 'holiday-summer': 2.29, ch7: 2.23, ch8: 2.69, ch9: 2.13, ch10: 2.04, ch11: 2.27, ch12: 2.07, 'yard-rain': 2.44, 'yard-petals': 2.37, 'yard-leaves': 2.58, 'monk-worry': 2.05, 'monk-room': 1.95, 'monk-heart': 2.31, 'monk-trip': 2.43, 'monk-job': 2.09, 'monk-bongo': 1.99, 'monk-coin': 2.04, 'monk-gun': 1.93, 'monk-lamp': 2.51, 'monk-slow': 1.99, 'her-song': 1.50, 'her-far': 2.90, 'her-lab': 3.24, 'her-wheels': 2.30, 'her-alone': 2.93, 'her-home': 2.09, 'inv-him': 1.92, 'inv-leg': 2.20, 'inv-wall': 1.96, puzzle: 3.69, 'trains-ride': 2.34, 'trains-algiers': 1.85, 'trains-constantine': 2.49, 'trains-kabylia': 1.80, 'trains-timimoun': 2.51, 'trains-tassili': 1.97, 'trains-home': 2.60, 'wild-day': 1.86, 'wild-work': 2.33, 'wild-night': 2.53, 'wild-ash': 2.34, 'wild-free': 1.66 };


  function parse(mel){ return mel.replace(/\|/g, ' ').trim().split(/\s+/); }
  const held = (toks, i) => { let n = 1; while (toks[i + n] === '_') n++; return n; };
  // small, always the same unevenness: a player, not a machine
  const loose = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const FIXED = { dum: 92, tak: 330, kick: 74, tom: 128, snap: 345, tick: 700, clack: 590 }, DRUM = { dum: 0.16, tak: 0.06, kick: 0.2, tom: 0.12, snap: 0.07, tick: 0.028, clack: 0.06 };
  // the piece as it sounds in its k-th round
  const ROUNDS = [{ duet: 0.42 }, { counter: 0.045 }];
  function partsOf(piece, k){
    const more = piece.loop ? piece.again || ROUNDS : [], v = k ? more[(k - 1) % (more.length + 1)] : null; if (!v) return piece.parts;
    return piece.parts.map((q, i) => v.keep && !v.keep.includes(i) ? q : Object.assign({}, q, v, v.mel ? {} : { mel: q.mel }));
  }
  const roundsOf = piece => piece.loop ? (piece.again || ROUNDS).length + 1 : 1;
  // a piece as plain numbers: its length in seconds and, bar by bar, what sounds when {f, t, dur, kind, vol, lane} (t from the start of the piece)
  function plan(piece, k = 0){
    k %= roundsOf(piece); if (!piece.plans) Object.defineProperty(piece, 'plans', { value: [] }); if (piece.plans[k]) return piece.plans[k];
    const beat = 60 / piece.bpm, bars = [], tune = [], feel = piece.feel === undefined ? 1 : piece.feel; let t = 0, many = 0;
    for (const part of partsOf(piece, k)){
      const step = part.step || 2, meter = part.meter || 4, perBar = step * meter, tok = beat / step, barLen = meter * beat;
      const at = i => i * tok + (part.swing && i % 2 ? part.swing * tok : 0);
      const mine = part.chords.map((ch, b) => ({ t: t + b * barLen, dur: barLen, ev: [] }));
      const add = (bar, lane, f, bt, dur, kind, vol, steady) => { many++; const u = steady ? 0 : feel; bar.ev.push({ f, t: Math.max(bar.t, bt + loose(many) * 0.007 * u), dur, kind, vol: vol * (1 + loose(many + 0.5) * 0.12 * u), lane }); };
      const pattern = (pat, b, play) => { const all = pat.split('|'), p = parse(all[b % all.length]); p.forEach((x, i) => { if (x !== '-' && x !== '_') play(x, mine[b].t + at(i), held(p, i) * tok, i); }); };
      let was = freq(part.counterLow || 'C4') * 1.12;
      part.chords.forEach((ch, b) => {
        const bar = mine[b], cn = part.low ? fold(ch, part.low) : chordNotes(ch, 3);
        if (part.pad) for (const f of cn) add(bar, 'pad', f, bar.t, barLen - 0.05, part.padVoice || 'pad', part.pad / cn.length * 2, true);
        const low = midiHz(bassRoot(ch) + 36), bv = part.bassVoice || 'bass';
        if (part.bassPat) pattern(part.bassPat, b, (x, bt, dur) => add(bar, 'bass', x === '0' ? low : tone(ch, +x, 2), bt, dur, bv, part.bass * (bt > bar.t ? 0.8 : 1)));
        else if (part.bass){
          add(bar, 'bass', low, bar.t, beat * 1.5, bv, part.bass);
          if (meter > 3) add(bar, 'bass', low, bar.t + 2 * beat, beat * 1.5, bv, part.bass * 0.8);
        }
        if (part.arpPat && part.arp) pattern(part.arpPat, b, (x, bt, dur, i) => add(bar, 'arp', tone(ch, +x, part.arpOct || 4), bt, dur, part.arpVoice || 'pluck', part.arp * (i % step ? 0.85 : 1)));
        else if (part.arp) for (let q = 0; q < perBar; q++) add(bar, 'arp', chordNotes(ch, 4)[q % 3], bar.t + q * tok, tok, 'pluck', part.arp * (q % 2 ? 0.7 : 1));
        if (part.tap) pattern(part.tap, b, (x, bt) => add(bar, 'drums', FIXED.tom * 0.8, bt, 0.1, 'tom', x === 'x' ? 0.11 : 0.06));
        for (const d in part.drums || {}) pattern(part.drums[d], b, (x, bt) => add(bar, 'drums', FIXED[d], bt, 0.1, d, DRUM[d] * (part.drumVol || 1) * (x === 'x' ? 1 : 0.55)));
        // a slow line under the chords: every half bar the nearest chord note that is not the last one
        if (part.counter) for (const [o, len] of meter > 3 ? [[0, 0.5], [0.5, 0.5]] : [[0, 1]]){
          const l = []; for (let q = 0; q < 9; q++){ const f = tone(ch, q, 3); if (f >= freq(part.counterLow || 'C4') * 0.74 && f <= freq(part.counterLow || 'C4') * 1.7) l.push(f); }
          const next = l.filter(f => Math.abs(f - was) > 1).sort((x, y) => Math.abs(Math.log(x / was)) - Math.abs(Math.log(y / was)))[0]; if (next){ was = next; add(bar, 'counter', next, bar.t + o * barLen, len * barLen * 0.94, part.counterVoice || 'warm', part.counter); }
        }
      });
      const line = (mel, kind, vol, main, lane) => {
        const n = parse(mel);
        n.forEach((x, i) => {
          if (x === '-' || x === '_') return;
          const bi = Math.floor(i / perBar), bar = mine[bi], q = i % perBar, f = freq(x), bt = bar.t + at(q), dur = held(n, i) * tok, v = vol * (q === 0 ? 1.06 : i % step ? 0.9 : 1);
          add(bar, lane, f, bt, dur, kind, v, !feel); if (main) tune.push({ t: bt, dur, note: x, beat: i % step === 0 });
          if (main && part.duet){ const under = under_(part.chords[bi], f); if (under) add(bar, 'duet', under, bt, dur, part.duetVoice || kind, v * part.duet); }
        });
      };
      line(part.mel, part.voice || 'bell', part.melVol || 0.09, true, 'mel');
      for (const l of part.and || []) line(l.mel, l.voice || 'bell', l.vol || 0.05, false, 'counter');
      bars.push(...mine); t += part.chords.length * barLen;
    }
    const level = piece.level || LEVEL[Object.keys(PIECES).find(n => PIECES[n] === piece)] || 1; for (const bar of bars) for (const e of bar.ev) e.vol *= level;
    return piece.plans[k] = { length: t, gap: piece.loop ? (piece.gap === undefined ? 4 : piece.gap) : 0, bars, tune, beat };
  }
  // the chord note that sits a third to a sixth under a melody note
  function under_(ch, f){ for (let q = 14; q >= 0; q--){ const u = tone(ch, q, 2), s = 12 * Math.log2(f / u); if (s > 2.5 && s < 9.6) return u; } return 0; }
  // chord note k, counting up through the octaves
  function tone(ch, k, oct){ const c = chordNotes(ch, oct); return c[k % c.length] * Math.pow(2, Math.floor(k / c.length)); }
  function fold(ch, low){ const lo = freq(low); return chordNotes(ch, 3).map(f => { while (f < lo * 0.999) f *= 2; while (f >= lo * 1.999) f /= 2; return f; }); }
  M.plan = (name, round = 0) => PIECES[name] ? plan(PIECES[name], round) : null; M.rounds = name => PIECES[name] ? roundsOf(PIECES[name]) : 0;

  // plays a piece; a looped one goes round with a breath between (piece.gap); a new piece fades out the old.
  // Bars are handed to the browser a few seconds ahead, timed by the sound's own clock, so a loop joins on the beat and a long piece doesn't
  // load a phone with every note at once. After a pause (a hidden tab) it carries on from the next bar and never plays a pile of late ones.
  const AHEAD = 3; let run = null, ring = null; // ring: the echo's way back into itself, cut when the piece ends
  M.play = function (name){
    if (!start() || playing === name) return;
    stopMusic();
    const piece = PIECES[name]; if (!piece) return;
    playing = name;
    run = { piece, plan: plan(piece), loop: !!piece.loop, round: 0, bar: 0, t0: ctx.currentTime + 0.1, lanes: lanesFor(piece) };
    pump(); warm(run, 0);
  };
  // where each line sits from left to right, and how much of it goes into the echo
  const PLACE = M.PLACE = { mel: [0, 0.8], duet: [-0.12, 0.6], counter: [-0.35, 0.5], arp: [0.35, 0.7], pad: [0, 0.2], bass: [0, 0], drums: [0.12, 0.08] };
  function lanesFor(piece){
    const [late, loudness] = piece.echo || [0.75, 0.16], lanes = {}; let wet = null; ring = null;
    if (ctx.createDelay && loudness > 0){
      const d = ctx.createDelay(2), back = ctx.createGain(), out = ctx.createGain(), dull = ctx.createBiquadFilter(); wet = ctx.createGain(); wet.gain.value = 1;
      d.delayTime.value = Math.min(1.9, late * 60 / piece.bpm); back.gain.value = 0.34; out.gain.value = loudness; dull.type = 'lowpass'; dull.frequency.value = 1100;
      ring = back; wet.connect(d); d.connect(dull); dull.connect(back); back.connect(d); dull.connect(out); out.connect(musicBus);
    }
    for (const k in PLACE){
      const g = lanes[k] = ctx.createGain(), [pan, send] = PLACE[k];
      if (pan && ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(musicBus); } else g.connect(musicBus);
      if (wet && send){ const w = ctx.createGain(); w.gain.value = send; g.connect(w); w.connect(wet); }
    }
    return lanes;
  }
  // the notes of the round to come are worked out one at a time, so that no frame of the game waits for them
  function warm(r, i){
    if (run !== r || !Tones()) return; if (!i) r.todo = r.plan.bars.flatMap(b => b.ev);
    while (i < r.todo.length && kept.has(nameOf(r.todo[i].kind, r.todo[i].f, r.todo[i].dur))) i++;
    if (i < r.todo.length){ const e = r.todo[i]; note(e.kind, e.f, e.dur); setTimeout(warm, 24, r, i + 1); }
  }
  function pump(){
    const r = run; if (!r) return;
    for (;;){
      if (r.bar >= r.plan.bars.length){
        if (!r.loop) return;
        r.bar = 0; r.round++; r.t0 += r.plan.length + r.plan.gap; r.plan = plan(r.piece, r.round); warm(r, 0);
      }
      const bar = r.plan.bars[r.bar], late = ctx.currentTime - (r.t0 + bar.t);
      if (late > 0.02) r.t0 += late + 0.1;
      if (r.t0 + bar.t > ctx.currentTime + AHEAD) break;
      for (const e of bar.ev) voice(r.lanes[e.lane] || musicBus, e.f, r.t0 + e.t, e.dur, e.kind, e.vol);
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
  function stopMusic(){ clearTimeout(timer); playing = null; run = null; if (musicBus && ctx){ const b = musicBus, loop = ring; ring = null; b.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => { b.disconnect(); if (loop) loop.disconnect(); }, 2500); musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(musicOut); } }
  M.stop = stopMusic;
  M.now = () => playing;

  // ---------- sounds ----------
  // The effects are in sounds.js, each in a few takes, so that a sound that comes often doesn't come back exactly the same. An unknown name is silent.
  const turn = {};
  M.knows = name => !!(root.ZooSounds && root.ZooSounds.has(name));
  M.sfx = function (name, vol = 1, o = null){
    const S = root.ZooSounds; if (!start() || muted || !S || !S.has(name)) return;
    const take = turn[name] = ((turn[name] === undefined ? -1 : turn[name]) + 1) % S.TAKES;
    sound(sfxBus, buffer('sfx|' + name + take, () => S.make(name, take)), ctx.currentTime + 0.01, vol, o);
  };
  // one soft note by name, for games where a tap plays the tune (zoo/mini-lullaby.js)
  M.note = (n, dur = 0.6, vol = 0.1, kind = 'bell') => { if (start() && !muted) voice(sfxBus, freq(n), ctx.currentTime + 0.01, dur, kind, vol); };
  // a soft hand drum, 0 low and 1 high (zoo/monkey-thrills.js)
  M.drum = k => { if (start() && !muted) voice(sfxBus, k ? 236 : 148, ctx.currentTime + 0.005, 0.1, 'tom', 0.22); };
  M.TALK = 1.9; M.ASIDE = 0.4; // how much louder the beeps are than they were written, and how far the rest steps back
  // while somebody talks, the music and the place step back a little, so that the beeps stay clear above them
  function aside(){ const t = ctx.currentTime; for (const [g, v] of [[musicOut.gain, loud(levels[0])], [bedBus.gain, 0.6 * loud(levels[1])]]){ if (!g.cancelScheduledValues) return; g.cancelScheduledValues(t); g.setTargetAtTime(v * M.ASIDE, t, 0.06); g.setTargetAtTime(v, t + 0.5, 0.3); } }
  // one short tone on any instrument, for the talking beeps (chatter.js); returns what stops it. Null while sounds can't be heard
  M.blip = function (kind, hz, dur, vol){
    if (!ctx || muted || !(levels[1] > 0) || ctx.state !== 'running' && Date.now() - asked > 1500) return null;
    if (kind !== 'tick') vol *= M.TALK; const v = voice(sfxBus, hz, ctx.currentTime + 0.005, dur, kind, vol); if (!v) return null; if (kind !== 'tick') aside();
    if (odd > 0.45 && kind !== 'tick') sound(sfxBus, note(kind, hz, dur * 1.6), ctx.currentTime + 0.09 + odd * 0.05, vol * odd * 0.4, { rate: 0.94, pan: 0.5 }); // a second mouth, a little late and a little lower
    return () => { v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.008); };
  };
  // a sound that comes as numbers, once or again and again (the stethoscope, zoo/doc-sound.js); returns what stops it, null while sounds can't be heard
  M.raw = function (d, rate, vol = 1, loop = false){
    if (!start() || muted || !(levels[1] > 0)) return null; const b = ctx.createBuffer(1, d.length, rate); b.getChannelData(0).set(d); const q = sound(sfxBus, b, ctx.currentTime + 0.02, vol); q.src.loop = loop;
    return () => { try { q.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); q.src.stop(ctx.currentTime + 0.12); } catch (e) {} };
  };
  root.ZooMusic = M;
})(typeof self !== 'undefined' ? self : this);
