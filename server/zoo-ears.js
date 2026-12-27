// The zoo animals' ears: a short recording becomes words on this machine, with a small open speech model (whisper.cpp's server).
//   createEars({file, fetch, now}).on()            is there one
//   .hear({who, wav: Buffer}) -> {text} or {none: 'quiet' | 'busy' | 'gone' | 'bad'}
// `file` (data/zoo-ears.json, written by tools/zoo/brain.sh): {"on": true, "url": "http://127.0.0.1:11437"}. Only this machine will do.
// A recording lives in memory while it is being heard and is then let go: it is never written to disk, never logged, and neither
// are the words. The words go back to the page, which sends them as if they had been typed, so every rule for typed words holds.
'use strict';
const fs = require('node:fs');
const { throttle } = require('./throttle.js');

const RATE = 16000, LIMIT = { ms: 12000, waiting: 2, minute: 15, day: 400, secs: 22, bytes: 44 + 22 * RATE * 2 + 4096 };
const HERE = new Set(['127.0.0.1', 'localhost', '[::1]']);

function readConfig(file){
  let c, u; try { c = JSON.parse(fs.readFileSync(file, 'utf8')); u = new URL(c.url); } catch (e) { return null; }
  return c.on === true && u.protocol === 'http:' && HERE.has(u.hostname) && !u.username && !u.password ? { base: u.origin } : null;
}
// A plain wave file, one voice, 16 bits, 16000 a second, as zoo/talk-ear.js makes it: its samples, or null for anything else.
// The file sent on is made anew from the samples, so nothing odd in the one that came in reaches the program that hears it.
function samples(b){
  if (!Buffer.isBuffer(b) || b.length < 44 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null;
  let at = 12, fine = false;
  while (at + 8 <= b.length){
    const id = b.toString('latin1', at, at + 4), n = b.readUInt32LE(at + 4), from = at + 8;
    if (id === 'fmt '){ if (n < 16 || from + 16 > b.length) return null; fine = b.readUInt16LE(from) === 1 && b.readUInt16LE(from + 2) === 1 && b.readUInt32LE(from + 4) === RATE && b.readUInt16LE(from + 14) === 16; }
    if (id === 'data'){ if (!fine || from + n > b.length) return null; const out = new Int16Array(n >> 1); for (let i = 0; i < out.length; i++) out[i] = b.readInt16LE(from + i * 2); return out; }
    at = from + n + (n & 1);
  }
  return null;
}
function wave(x){
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8, 'latin1'); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36, 'latin1'); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(x[i], 44 + i * 2); return b;
}
// seconds in which something was louder than the room. A speech model makes words up out of silence, so silence is not sent to it
function loudFor(x){
  const step = RATE / 50, e = []; for (let i = 0; i + step <= x.length; i += step){ let s = 0; for (let j = i; j < i + step; j++) s += x[j] * x[j]; e.push(Math.sqrt(s / step)); }
  const floor = e.slice().sort((a, b) => a - b)[Math.floor(e.length * 0.1)] || 0; return e.filter(v => v > Math.max(180, Math.min(floor * 2, 2500))).length / 50;
}
// what such models write when nobody spoke, or for sounds: "[BLANK_AUDIO]", "(birds chirping)", "Thanks for watching!"
const NOBODY = /^(?:thank(?:s| you)(?: (?:so |very )?much)?(?: for (?:watching|listening)\b.*)?|you|bye|okay|so|\.+)[.! ]*$/i, NEVER = /\b(?:thanks? (?:you )?for watching|subtitles? by|subscribe to|amara\.org|transcribed by|see you in the next video)\b/i;
function words(j, loud){
  if (!j || typeof j !== 'object' || j.error) return null;
  let t = Array.isArray(j.segments) && j.segments.length ? j.segments.filter(s => s && typeof s.text === 'string' && !(s.no_speech_prob > 0.6 && !(s.avg_logprob > -0.7))).map(s => s.text).join(' ') : j.text;
  if (typeof t !== 'string') return null;
  t = t.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|[\u2669-\u266f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/[\p{L}\p{N}]/u.test(t) || NEVER.test(t) || loud < 0.45 && NOBODY.test(t)) return '';
  const w = t.toLowerCase().split(' '); if (w.length > 11 && new Set(w).size <= 3) return ''; // one word over and over: noise
  return t.slice(0, 400);
}

function createEars(opts = {}){
  const now = opts.now || Date.now, ask = opts.fetch || globalThis.fetch, limit = Object.assign({}, LIMIT, opts.limit), perMinute = throttle(limit.minute, 6e4, now), perDay = throttle(limit.day, 864e5, now), told = new Map();
  let conf = null, confAt = -1e15, stamp = '', tail = Promise.resolve(), inside = 0;
  function config(){
    if (now() - confAt < 5000) return conf; confAt = now(); let st = ''; try { const x = fs.statSync(opts.file); st = x.mtimeMs + ':' + x.size; } catch (e) {}
    if (st !== stamp){ stamp = st; conf = st ? readConfig(opts.file) : null; } return conf;
  }
  function no(none, why){ const t = Date.now(); if (why && !(t - (told.get(why) || 0) < 6e5)){ told.set(why, t); console.warn('zoo ears: ' + why); } return { none }; }
  async function hear({ who, wav }){
    const c = config(); if (!c) return { none: 'gone' };
    const x = samples(wav); if (!x || x.length > limit.secs * RATE) return { none: 'bad' };
    const loud = loudFor(x); if (x.length < RATE * 0.25 || loud < 0.16) return { none: 'quiet' };
    const key = String(who); if (perMinute.full(key) || perDay.full(key) || inside > limit.waiting) return no('busy'); perMinute.hit(key); perDay.hit(key);
    const until = Date.now() + limit.ms; inside++; const before = tail; let done; tail = new Promise(r => done = r);
    try {
      await before; const left = until - Date.now(); if (left < 500) return no('busy', 'too many at once');
      const form = new FormData(); form.set('file', new Blob([wave(x)], { type: 'audio/wav' }), 'a.wav'); for (const [k, v] of [['response_format', 'verbose_json'], ['language', 'en'], ['temperature', '0.0'], ['suppress_nst', 'true']]) form.set(k, v);
      const r = await ask(c.base + '/inference', { method: 'POST', body: form, signal: AbortSignal.timeout(left), redirect: 'error' }); if (!r.ok) return no('gone', 'HTTP ' + r.status);
      const t = words(await r.json(), loud); return t === null ? no('gone', 'an answer without words') : t ? { text: t } : { none: 'quiet' };
    } catch (e) { return no('gone', e && e.name === 'TimeoutError' ? 'too slow' : 'no answer'); } finally { inside--; done(); }
  }
  return { hear, config, on: () => !!config() };
}
module.exports = { createEars, samples, wave, words, loudFor, readConfig, LIMIT, RATE };
