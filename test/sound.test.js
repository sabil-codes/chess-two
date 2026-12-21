// Sound effects (site/sfx.js) and voices (site/voices.js): every sound plays on a stand-in Web Audio context without
// errors, sound can be switched off and stays off, voices stay silent when sound is off, and Magnum asks for a
// Swedish voice (on purpose: the wrong accent is the joke) while nobody uses a recording of a real person.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page(store){
  const node = () => ({ connect(){}, start(){}, stop(){}, frequency: param(), gain: param(), Q: { value: 0 }, type: '' });
  const param = () => ({ value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  let made = 0;
  class AudioContext { constructor(){ made++; this.state = 'running'; this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; }
    createGain(){ return node(); } createOscillator(){ return node(); } createBiquadFilter(){ return node(); }
    createBufferSource(){ return node(); } createBuffer(c, n){ return { getChannelData: () => new Float32Array(n) }; } resume(){} }
  const spoken = [];
  const speechSynthesis = { getVoices: () => [{ name: 'Alva', lang: 'sv-SE' }, { name: 'Samantha', lang: 'en-US' }], speak(u){ spoken.push(u); setTimeout(() => u.onend && u.onend(), 0); }, cancel(){}, addEventListener(){} };
  class SpeechSynthesisUtterance { constructor(t){ this.text = t; } }
  const ctx = { AudioContext, speechSynthesis, SpeechSynthesisUtterance, setTimeout, Promise, String, Math, Object, Float32Array,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener(){} };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['sfx.js', 'voices.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), ctx);
  return { ctx, spoken, made: () => made };
}

test('every sound effect plays, and sound off stays off', () => {
  const store = {}, { ctx } = page(store), S = ctx.SquarelessSfx;
  assert.ok(S.SOUNDS.length >= 10);
  for (const n of S.SOUNDS) assert.doesNotThrow(() => S.play(n, 1), n);
  S.setMuted(true);
  assert.equal(store['squareless-sound'], 'off');
  assert.equal(page(store).ctx.SquarelessSfx.muted(), true, 'the choice is remembered');
});

test('voices: Magnum asks for a Swedish voice, and nobody talks with sound off', async () => {
  const store = {}, P = page(store), V = P.ctx.SquarelessVoices;
  assert.deepEqual([...V.PROFILES.magnum.langs], ['sv-SE', 'sv']);
  assert.equal(V.voiceFor('magnum').lang, 'sv-SE');
  assert.equal(V.voiceFor('checkcaru').lang, 'en-US');
  assert.equal(await V.say('magnum', 'Yes, these are shorts.'), true);
  assert.equal(P.spoken.length, 1);
  P.ctx.SquarelessSfx.setMuted(true);
  assert.equal(await V.say('magnum', 'Hello'), false);
  assert.equal(P.spoken.length, 1, 'muted: nothing spoken');
  // (overnight) sfx.js plays the site's own 8-bit recordings (site/sounds/, made by tools/music/chiptune.py) and nothing else
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'site', 'sfx.js'), 'utf8'), /BASE = '\/sounds\/'/);
  // (v4.6) voices.js plays the site's own recorded lines (site/voices/, made by tools/voices/render.py) and nothing else
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'site', 'voices.js'), 'utf8'), /var BASE = '\/voices\/'/);
});

test('on a phone the end of a tap wakes the sound effects, and that tap is heard', async () => {
  const on = {}; let made = null, started = 0;
  const param = () => ({ value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  const node = () => ({ connect(){}, start(){ started++; }, stop(){}, frequency: param(), gain: param(), Q: {} });
  class AudioContext { constructor(){ made = this; this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8000; } createGain(){ return node(); } createOscillator(){ return node(); }
    resume(){ return new Promise(r => { this.wake = () => { this.state = 'running'; r(); }; }); } }
  const ctx = { AudioContext, Promise, localStorage: { getItem: () => null }, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'sfx.js'), 'utf8'), ctx);
  on.pointerdown[0](); on.click[0]();                    // the start of the touch does nothing; the click asks again
  ctx.SquarelessSfx.play('click'); assert.equal(started, 0);
  made.wake(); await new Promise(r => setTimeout(r, 5));
  assert.equal(started, 1, 'the sound plays as soon as the phone allows it');
});

test('voices: a recording longer than its text suggests is never cut short', async () => {
  const timers = []; let audio = null;
  const ctx = { Promise, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: i => { timers[i - 1].f = null; } };
  ctx.Audio = class { constructor(){ audio = this; } play(){ return Promise.resolve(); } pause(){ this.paused = true; } };
  ctx.window = ctx; vm.createContext(ctx);
  const V = require('../site/voices.js'), text = 'Relax and play.';
  ctx.SquarelessVoiceClips = { [V.clipKey('story-spassky', text)]: 1 }; ctx.document = {};
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'voices.js'), 'utf8'), ctx);
  const said = ctx.SquarelessVoices.say('story-spassky', text);
  audio.duration = 20; audio.onloadedmetadata();
  const live = timers.filter(t => t.f); assert.equal(live.length, 1); assert.ok(live[0].ms > 20000);
  audio.onended(); assert.equal(await said, true);
});
