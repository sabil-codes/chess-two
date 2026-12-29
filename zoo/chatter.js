// The talking beeps: while somebody's words type themselves out, small soft notes follow them, each character with a voice of its own.
//   ZooChat.shown(text, secs)        how many letters are there after so many seconds: steady, with a breath at commas and full stops
//   ZooChat.time(text)               how long that takes
//   ZooChat.follow(line, n)          called every frame with a line {who, text, big} and the letters shown so far: beeps for the new ones.
//                                    A jump (a tap that shows the whole line, less movement, a page that slept) is silent and stops what still sounds
//   ZooChat.say(el, text, who, o)    types words into an element, with beeps; a tap on it shows them all. With less movement: all at once and one
//                                    small murmur. The same words from the same mouth again within a minute and a half are just there. o: {vol}
//   ZooChat.mutter(who, text)        only the beeps, for words that are shown some other way
//   ZooChat.key()                    a very small tick for a letter she types herself
//   ZooChat.hush()                   stops whatever is talking
// who is a name as it stands in a film ('Gus'), a short name below ('gus'), an animal's kind, or an animal itself ({genes, stage}).
// They go through the Sounds slider and the sound switch, and have a switch of their own in the settings (ZooSettings.get('beeps')).
(function (root, make){ const C = make(root); if (typeof module === 'object' && module.exports) module.exports = C; else root.ZooChat = C; })(typeof self !== 'undefined' ? self : this, function (root){
  'use strict';
  const C = {}, RATE = 38, HOLD = { ',': .1, ';': .12, ':': .14, '.': .2, '!': .2, '?': .22, '\u2026': .3 };
  // on: the instrument (tones.js); hz: the note it talks around; every: letters from one beep to the next; len: how long a beep is;
  // steps: the notes it uses, in half steps, low to high; lilt: how far it wanders; vol; end: what the voice does at a full stop
  const CAST = C.CAST = {
    tell:    { on: 'dew', hz: 220, every: 4, len: .05, steps: [0, 2, 0, 5], lilt: 0, vol: .127 },                  // the story itself: a soft pen
    keeper:  { on: 'mum', hz: 330, every: 3, len: .055, steps: [-3, 0, 2, 4, 7], lilt: 1, vol: .126, end: -3 },
    hero:    { on: 'blip', hz: 370, every: 3, len: .045, steps: [-5, -2, 0, 3, 5, 7, 10], lilt: 2, vol: .137, end: 3 },   // the monkey: quick, all over the place
    gus:     { on: 'brass', hz: 116, every: 4, len: .08, steps: [-2, 0, 1, 3], lilt: 1, vol: .166, end: -5 },     // from under water
    tiny:    { on: 'mum', hz: 92, every: 6, len: .12, steps: [0, 0, 2, -1], lilt: 1, vol: .129, end: -4 },          // enormous, and in no hurry
    nana:    { on: 'clack', hz: 392, every: 3, len: .04, steps: [0, 5, 0, 7], lilt: 1, vol: .249, end: -5 },         // two knitting needles
    duchess: { on: 'reed', hz: 196, every: 4, len: .07, steps: [0], lilt: 0, vol: .127, end: 0 },                  // one note. She does not blink either
    fingers: { on: 'string', hz: 247, every: 3, len: .04, steps: [7, 5, 3, 1, 0], lilt: 1, vol: .202, end: -7, down: true }, // always sliding away from you
    slowe:   { on: 'warm', hz: 156, every: 7, len: .14, steps: [0, 3, 5, 3], lilt: 1, vol: .108, end: 0 },
    door:    { on: 'tom', hz: 139, every: 5, len: .08, steps: [0, 0, 3], lilt: 1, vol: .168, end: -3 },
    small:   { on: 'dew', hz: 494, every: 4, len: .05, steps: [0, 2, -3], lilt: 1, vol: .226, end: 2 },
    mother:  { on: 'mum', hz: 196, every: 2, len: .3, steps: [0, -3], lilt: 0, vol: .07, end: -3 },                // somebody big. She hums
    // people. They don't beep like the animals: a note to a syllable, on the vowel that is written there, loud where the word is, and the breath runs out toward the full stop
    woman:   { human: 1, on: 'eh', hz: 208, every: 4, len: .07, steps: [-3, 0, 2, 4], lilt: 1, vol: .15, end: -4 },
    man:     { human: 1, on: 'ah', hz: 124, every: 4, len: .075, steps: [-3, 0, 2, 3], lilt: 1, vol: .19, end: -4 },
    young:   { human: 1, on: 'eh', hz: 240, every: 4, len: .06, steps: [-2, 0, 3, 5], lilt: 1, vol: .14, end: -2 },    // the one who is new here
    old:     { human: 1, on: 'oh', hz: 104, every: 5, len: .1, steps: [-3, -1, 0, 2], lilt: 1, vol: .21, end: -5 },
    tired:   { human: 1, on: 'oh', hz: 175, every: 5, len: .09, steps: [-2, -1, 0, 1], lilt: 1, vol: .15, end: -3 },
    flower:  { on: 'box', hz: 440, every: 4, len: .06, steps: [0, 4, 7, 11], lilt: 2, vol: .093, end: 7 },
    inventor: { human: 1, on: 'oh', hz: 138, every: 3, len: .06, steps: [-2, 0, 3, 5, 2, 7], lilt: 2, vol: .18, end: 3 },   // the inventor: quick and warm, and most of his sentences end a little higher, as if one more thing had come to him
    vet:     { on: 'ep', hz: 175, every: 4, len: .07, steps: [-3, 0, 2, 5], lilt: 1, vol: .148, end: -3 },           // Dr. Moss
    post:    { on: 'toy', hz: 294, every: 3, len: .05, steps: [0, 2, 4, 7, 9], lilt: 2, vol: .139, end: 5 },       // Wren
    kid:     { on: 'blip', hz: 440, every: 3, len: .04, steps: [0, 2, 5, 7], lilt: 1, vol: .142, end: 4 },         // Olive
    zohra:   { on: 'ep', hz: 233, every: 4, len: .08, steps: [0, 3, 5, 8, 5], lilt: 2, vol: .148, end: -2 },       // Lalla Zohra: low, warm and in no hurry
    // the mountain: Na Tasadit, warm and rough, and never in doubt; Monsieur Hectare, a clarinet that has been sat on
    tasadit: { human: 1, on: 'eh', hz: 172, every: 4, len: .07, steps: [-3, 0, 2, 4], lilt: 1, vol: .17, end: -6 },
    hectare: { on: 'reed', hz: 233, every: 3, len: .05, steps: [0, 1, 0, 6, 1], lilt: 1, vol: .11, end: -1 },
    tiziri: { human: 1, on: 'eh', hz: 268, every: 3, len: .05, steps: [-2, 0, 3, 5], lilt: 1, vol: .13, end: 1 },
    // behind the odd door, where the furniture talks too
    lamp:    { on: 'glass', hz: 330, every: 5, len: .12, steps: [0, 1, 0, -1], lilt: 1, vol: .15, end: 0 },         // it hums
    shelf:   { on: 'bass', hz: 123, every: 5, len: .1, steps: [0, 2, 3, 0], lilt: 1, vol: .19, end: -5 },         // dusty and slow
    clock:   { on: 'clack', hz: 294, every: 4, len: .04, steps: [0, 7, 0, 5], lilt: 0, vol: .25, end: -7 },
    chair:   { on: 'reed', hz: 131, every: 5, len: .09, steps: [0, -2, 3], lilt: 1, vol: .13, end: -4 },
    kettle:  { on: 'flute', hz: 392, every: 4, len: .08, steps: [0, 2, 4, 5], lilt: 1, vol: .13, end: 4 },
    plant:   { on: 'warm', hz: 247, every: 6, len: .13, steps: [0, 3, 7, 5], lilt: 1, vol: .1, end: 3 },
    machine: { on: 'toy', hz: 262, every: 3, len: .05, steps: [0, 4, 7, 12, 7, 4], lilt: 0, vol: .14, end: 1 },       // cheerful, and one note off at the end
    card:    { on: 'pluck', hz: 349, every: 4, len: .06, steps: [0, 1, 4, 5], lilt: 1, vol: .2, end: 7 },          // it would like to be turned over
    debt:    { on: 'brass', hz: 110, every: 5, len: .13, steps: [0, -1, 0, -3], lilt: 1, vol: .2, end: -7 },         // round, and hungry
    dealer:  { on: 'blip', hz: 185, every: 5, len: .1, steps: [-5, -2, 0, 3, 5], lilt: 1, vol: .17, end: -5 },      // the monkey's own voice, an octave down
  };
  const NAMES = { 'gus': 'gus', 'na tasadit': 'tasadit', 'tiny': 'tiny', 'nana spikes': 'nana', 'the duchess': 'duchess', 'fingers': 'fingers', 'dr. slowe': 'slowe', 'the door': 'door', 'somebody small': 'small', 'somebody big': 'mother', 'a white coat': 'man', 'a man': 'man', 'a woman': 'woman', 'a voice': 'tired', 'ruth': 'woman', 'weir': 'man', 'dr. weir': 'man', 'ines': 'young', 'the driver': 'old', 'a daisy': 'flower', 'dr. moss': 'vet', 'the inventor': 'inventor', 'wren': 'post', 'olive': 'kid', 'the monkey': 'hero', 'the lamp': 'lamp', 'the bookcase': 'shelf', 'the clock': 'clock', 'the machine': 'machine', 'the debt': 'debt', 'the dealer': 'dealer', 'book': 'shelf' };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // an animal talks around its own note (voices.js), brought into the soft range; its kind decides the rest
  const made = new Map(), WAYS = [[0, 2, 4, 7], [-3, 0, 2, 5], [0, 3, 5, 7], [-5, 0, 2, 4], [0, 1, 5, 7]], REEDS = ['blip', 'mum', 'toy', 'reed', 'ep', 'string'], EVEN = { blip: .118, mum: .117, toy: .138, reed: .107, ep: .134, string: .180 };
  function animal(sp, stage){
    const key = sp + stage; if (made.has(key)) return made.get(key);
    const v = root.ZooVoice && root.ZooVoice.SOUND && own(root.ZooVoice.SOUND, sp) ? root.ZooVoice.SOUND[sp] : { lo: 180 + hash(sp) % 160, hi: 380 }, h = hash('talk:' + sp);
    let hz = [Math.min(v.hi, v.lo * 2.2), Math.sqrt(v.lo * Math.min(v.hi, v.lo * 2.2)), v.lo][stage]; while (hz > 430) hz *= .75; hz = Math.max(98, hz);
    const on = REEDS[h % REEDS.length], slow = hz < 150 ? 2 : hz < 230 ? 1 : 0, c = { on, hz, every: 3 + slow, len: .045 + slow * .02, steps: WAYS[(h >>> 4) % WAYS.length], lilt: 1 + (h >>> 8) % 2, vol: EVEN[on] * (hz < 150 ? 1.5 : hz < 230 ? 1.2 : 1), end: [-3, 2, 4, -5][(h >>> 11) % 4] };
    made.set(key, c); return c;
  }
  // somebody without a line of their own still has their own voice, always the same
  const stranger = name => { const c = animal('?' + name, 2); return c; };
  C.voiceOf = function (who){
    if (!who) return CAST.tell; if (typeof who === 'object') return animal((who.genes && who.genes.sp) || who.sp || 'bunny', Math.max(0, Math.min(2, who.stage | 0)));
    if (own(CAST, who)) return CAST[who]; const low = String(who).toLowerCase(); if (own(NAMES, low)) return CAST[NAMES[low]];
    if (root.ZooVoice && root.ZooVoice.SOUND && own(root.ZooVoice.SOUND, who)) return animal(who, 2);
    const s = state(); if (s){ if (who === s.keeper) return CAST.keeper; const T = root.ZooSim && root.ZooSim.Tale, h = T && T.hero && T.hero(s); if (h && h.name === who) return CAST.hero; const a = (s.animals || []).find(x => x.name === who); if (a) return C.voiceOf(a); }
    if (keeper && low === keeper.toLowerCase()) return CAST.keeper;
    return stranger(who);
  };
  let keeper = ''; C.keeper = n => { keeper = n || ''; };
  const state = () => { try { return root.ZooGame && root.ZooGame.state && root.ZooGame.state(); } catch (e) { return null; } };

  // ---------- the pace ----------
  // [seconds at which each letter is there]; the last sign adds no wait
  const paces = new Map(), pace = text => {
    let p = paces.get(text); if (p) return p; p = new Float32Array(text.length + 1); let t = 0;
    for (let i = 0; i < text.length; i++){ t += 1 / RATE; p[i] = t; if (own(HOLD, text[i]) && i < text.length - 1 && !/[\w'\u2019.!?]/.test(text[i + 1])) t += HOLD[text[i]]; else if (text[i] === '.' && text[i + 1] === '.') t += .09; }
    p[text.length] = t; if (paces.size > 60) paces.clear(); paces.set(text, p); return p;
  };
  C.time = text => text ? pace(text)[text.length] : 0;
  C.shown = function (text, secs){ const p = pace(text); if (secs >= p[text.length]) return text.length; let a = 0, b = text.length; while (a < b){ const m = (a + b) >> 1; if (p[m] <= secs) a = m + 1; else b = m; } return a; };

  // ---------- the notes ----------
  // which letters beep and on what note: worked out from the words alone, so the same line is always said the same way
  C.notes = function (text, who, big){
    const v = C.voiceOf(who); if (v.human) return { v, out: spoken(text, v, big) }; const out = [], ends = /[.!?\u2026]/, S = v.steps; let last = -99, at = Math.floor(S.length / 2), k = 0;
    for (let i = 0; i < text.length; i++){
      if (!/[\p{L}\p{N}]/u.test(text[i])) continue; const fresh = i === 0 || !/[\p{L}\p{N}'\u2019]/u.test(text[i - 1]);
      if (i - last < v.every - (fresh && v.every > 3 ? 1 : 0)) continue; last = i;
      const c = text.charCodeAt(i) * 7 + k * 5 + text.length; if (v.down) at = k % S.length; else { const by = ((c % (v.lilt * 2 + 1)) + v.lilt * 2 + 1) % (v.lilt * 2 + 1) - v.lilt; at += by; if (at < 0) at = Math.min(S.length - 1, 1); if (at >= S.length) at = Math.max(0, S.length - 2); }
      // the tail of a sentence: a question climbs a little, the rest closes the way this voice closes
      let j = i; while (j < text.length && !ends.test(text[j])) j++; const tail = j - i, asks = text[j] === '?', word = /[\p{L}\p{N}'\u2019]*$/u.exec(text.slice(0, i))[0] + /^[\p{L}\p{N}'\u2019]*/u.exec(text.slice(i))[0], loud = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
      let semi = S[at]; if (tail <= v.every + 1) semi = asks ? S[S.length - 1] + 3 : (v.end || 0); else if (asks && tail <= v.every * 2 + 1) semi = S[S.length - 1];
      if (loud || big) semi += 2; out.push({ i, hz: Math.min(720, v.hz * Math.pow(2, semi / 12)), vol: v.vol * (loud || big ? 1.3 : 1) * (k ? 1 : 1.08), dur: v.len * (tail <= v.every ? 1.5 : 1) }); k++;
    }
    return { v, out };
  };

  // somebody human: [{i, on, hz, vol, dur}], one to a syllable. In every sentence the voice starts a little up and comes down; the first beat of a real word stands out,
  // small words are swallowed, a question goes up at the very end
  const SMALL = /^(a|an|the|of|to|in|on|at|it|is|and|or|but|he|she|we|i|you|that|this|for|with|was|as|be|are|his|her|my|our|so|if|by|do|did)$/i, MOUTH = { a: 'ah', o: 'oh', u: 'oh', e: 'eh', i: 'eh', y: 'eh' };
  function spoken(text, v, big){
    const out = []; let last = -9; const parts = [...text.matchAll(/[^.!?\u2026]+[.!?\u2026]*/g)];
    for (const p of parts){ const asks = p[0].includes('?'), long = Math.max(1, p[0].length), words = [...p[0].matchAll(/[\p{L}\p{N}'\u2019]+/gu)];
      words.forEach((q, w) => { const word = q[0], tail = w === words.length - 1, small = SMALL.test(word) && !tail, groups = [...word.matchAll(/[aeiouy]+/gi)].filter((g, k, l) => !(k && k === l.length - 1 && g[0].toLowerCase() === 'e' && g.index === word.length - 1)), beats = groups.length ? groups : [{ 0: 'a', index: 0 }];
        beats.forEach((g, k) => { const i = p.index + q.index + g.index, close = tail && k === beats.length - 1; if (i - last < (k || small ? v.every : 3) && !close || i <= last) return; last = i;
          const c = (word.charCodeAt(0) * 7 + word.length * 5 + k * 3) % 3 - 1, at = (p.index === undefined ? 0 : (q.index + g.index) / long); let semi = 2.2 - 4 * at + (small ? -1.5 : k ? -.5 : 1.6) + c * .6; if (close) semi = asks ? 5 : v.end; else if (big) semi += 1.5;
          out.push({ i, on: MOUTH[g[0][0].toLowerCase()] || v.on, hz: v.hz * Math.pow(2, semi / 12), vol: v.vol * (small ? .62 : k ? .8 : 1) * (close && !asks ? .8 : 1) * (big ? 1.25 : 1), dur: v.len * (small ? .8 : close ? 1.9 : g[0].length > 1 ? 1.35 : 1.1) }); }); }); }
    return out;
  }

  const M = () => root.ZooMusic, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), on = () => !(root.ZooSettings && root.ZooSettings.get && root.ZooSettings.get('beeps') === false) && !(root.document && root.document.hidden);
  let stop = null, now = null; const lately = new Map();
  const beep = (v, q, vol = 1) => { const m = M(); if (!m || !m.blip) return; stop = m.blip(q.on || v.on, q.hz, q.dur, q.vol * vol); };
  C.hush = function (){ if (stop) stop(); stop = null; if (now) now.over = true; for (const t of typing) t.end(); };
  const quiet = () => { if (stop) stop(); stop = null; };
  const cut = new WeakSet(); // lines somebody else spoke over: they go on in silence
  C.follow = function (line, n, vol = 1){
    if (!line || !line.text || cut.has(line) && n > 3) return;
    if (!now || now.line !== line || n < now.n){ if (now && !now.over){ quiet(); cut.add(now.line); } cut.delete(line); now = { line, n: 0, k: 0, over: false, notes: on() ? C.notes(line.text, line.as || line.who, line.big) : null }; if (n >= line.text.length && calm() && now.notes){ murmur(now.notes, vol); now.over = true; } }
    if (now.over || !now.notes || n === now.n) return;
    if (n - now.n > 14){ now.over = true; quiet(); now.n = n; return; } // shown all at once
    now.n = n; const l = now.notes.out; let q = null; while (now.k < l.length && l[now.k].i < n) q = l[now.k++]; if (q && on() && !(root.ZooVoice && root.ZooVoice.sounding && root.ZooVoice.sounding())) beep(now.notes.v, q, vol);
  };
  // less movement: the words are there at once, and one low pair of notes says who spoke
  function murmur(p, vol){ const l = p.out; if (!l.length) return; beep(p.v, l[0], vol * .8); if (l.length > 1 && root.setTimeout) root.setTimeout(() => { if (on()) beep(p.v, l[l.length - 1], vol * .7); }, 110); }

  // ---------- words on the page ----------
  const typing = new Set(), clock = () => root.performance.now();
  function each(text, who, vol, show){
    const line = { text, who }, t0 = clock(), me = { gone: false, end(){ if (me.gone) return; me.gone = true; typing.delete(me); show(text.length); if (now && now.line === line && !now.over){ now.over = true; quiet(); } } }; typing.add(me);
    const step = t => { if (me.gone) return; const n = C.shown(text, Math.max(0, t - t0) / 1000); if (show(n) === false) return me.end(); C.follow(line, n, vol); if (n >= text.length){ me.gone = true; typing.delete(me); } else root.requestAnimationFrame(step); }; step(t0); return me;
  }
  C.say = function (el, text, who, o = {}){
    if (!el) return null; if (el.zooSays) el.zooSays.end(); const key = (typeof who === 'object' && who ? who.id : who) + '|' + text, was = lately.get(key), t = clock(); lately.set(key, t); if (lately.size > 40) lately.delete(lately.keys().next().value);
    if (!root.requestAnimationFrame || !text || was !== undefined && t - was < 90000 || calm()){ el.textContent = text; if (calm() && !(was !== undefined && t - was < 90000) && on()) murmur(C.notes(text, who), o.vol || 1); return null; }
    // all the words are there from the start, the rest unseen, so nothing jumps and the text is always whole for whoever reads it another way
    const a = root.document.createElement('span'), b = root.document.createElement('span'), letters = text; b.style.visibility = 'hidden'; el.replaceChildren(a, b); let shown = -1;
    const me = el.zooSays = each(text, who, o.vol || 1, n => { if (n !== shown){ shown = n; if (n >= letters.length) el.textContent = text; else { a.textContent = letters.slice(0, n); b.textContent = letters.slice(n); } } return n >= letters.length || el.isConnected !== false && !(el.closest && el.closest('[hidden]')); });
    if (el.addEventListener && !el.zooTap){ el.zooTap = true; el.addEventListener('click', () => { if (el.zooSays) el.zooSays.end(); }); } return me;
  };
  C.mutter = (who, text, vol = 1) => { if (!text || !root.requestAnimationFrame) return null; if (calm()){ if (on()) murmur(C.notes(text, who), vol); return null; } return each(String(text), who, vol, () => true); };
  let lastKey = 0; C.key = function (){ const t = clock(); if (t - lastKey < 45 || !on()) return; lastKey = t; beep({ on: 'tick' }, { hz: 420 + (hash(t | 0) % 90), dur: .03, vol: .13 }); };
  return C;
});
