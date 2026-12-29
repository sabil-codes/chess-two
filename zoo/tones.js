// What the zoo's music, sounds and talking beeps are played on: small instruments built from stacked sine tones, worked out as plain numbers
// by pure functions, so that the tests can measure exactly what the page plays.
//   ZooTones.make(kind, hz, dur, take)   one note as numbers (Float32Array at ZooTones.RATE). KINDS lists the instruments
//   ZooTones.bend(hz, dur, path, o)      one voice whose note leans and sways: path in half steps, evenly spread over dur. For what is dizzy or asleep
//   ZooTones.wash(o)                     a loop without a seam of many low sines side by side: wind, sea, rain, a room (beds.js)
//   ZooTones.mix(list)                   many notes in one: [[kind, at, hz, dur, vol], ...], for the effects (sounds.js)
// The sound rule: sines only, round and low. Every partial is made softer the higher it lies (soft() below), and none is above TOP.
(function (root, make){ const T = make(); if (typeof module === 'object' && module.exports) module.exports = T; else root.ZooTones = T; })(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const T = {}, RATE = T.RATE = 22050, TAU = Math.PI * 2, TOP = 2600, SIZE = 8192, WAVE = new Float32Array(SIZE + 1);
  for (let i = 0; i <= SIZE; i++) WAVE[i] = Math.sin(TAU * i / SIZE);
  // full up to 750 Hz, then falling away by about 11 dB an octave: a sound can have an edge, never a sting
  const soft = T.soft = hz => hz > TOP ? 0 : hz <= 750 ? 1 : Math.pow(750 / hz, 1.8);

  // a: attack; ring: how fast it dies away by itself (0: held level while the key is down); r: how long the end takes, all in seconds
  // over: [times the note, how loud, how much faster it dies]; fm: [ratio, depth, how fast the depth goes]: one sine bending another, for wood, brass and bells
  // vib: [semitones, times a second, starts after]; pair: [a second voice this many times the note, how loud]; dip: [semitones, how fast]: starts higher and falls (drums)
  const KINDS = T.KINDS = {
    // melody
    bell:   { a: .004, ring: .75, r: .25, over: [[1, 1, 1], [2, .2, 1.8], [3.01, .07, 3]] },
    pluck:  { a: .003, ring: .42, r: .12, over: [[1, 1, 1], [2, .42, 1.7], [3, .2, 2.6], [4, .08, 4]] },
    wood:   { a: .002, ring: .2, r: .1, over: [[1, 1, 1], [3.9, .22, 5], [.5, .12, 1]] },
    glass:  { a: .012, ring: 1.3, r: .6, over: [[1, 1, 1], [2.76, .1, 3], [1.003, .5, 1]] },
    box:    { a: .002, ring: .8, r: .4, over: [[1, 1, 1], [2, .12, 2], [4.2, .14, 6]] },                         // a music box
    ep:     { a: .003, ring: .95, r: .14, over: [[1, 1, 1], [.5, .1, 1]], fm: [1, .95, .35], tine: [7, .12, .05] }, // an old electric piano
    flute:  { a: .06, ring: 0, r: .16, over: [[1, 1, 0], [2, .16, 0], [3, .04, 0]], vib: [.16, 5, .25] },
    warm:   { a: .035, ring: 0, r: .2, over: [[1, 1, 0], [.5, .22, 0], [2, .2, 0], [3, .06, 0]], vib: [.1, 4.6, .3] },
    reed:   { a: .022, ring: 0, r: .1, over: [[1, 1, 0], [3, .34, 0], [5, .16, 0], [2, .05, 0]], vib: [.13, 5.2, .22] },   // a clarinet: only odd overtones
    horn:   { a: .045, ring: 0, r: .12, over: [[1, 1, 0]], fm: [1, 1.15, 0], vib: [.16, 5, .3], pair: [1.0015, .3] },        // a muted trumpet, far away
    toy:    { a: .003, ring: .34, r: .06, over: [[1, 1, 1], [3, .3, 1.2], [5, .15, 1.6], [7, .07, 2]] },          // a handheld game's lead, rounded off
    string: { a: .014, ring: .3, r: .09, over: [[1, 1, 1], [2, .5, 1.2], [3, .28, 1.6], [4, .14, 2]], pair: [1.004, .5] },   // short bows
    // from Algeria: the mandole's round double strings, a long reed flute with breath in it, a fiddle of one string
    mandole: { a: .003, ring: .5, r: .14, over: [[1, 1, 1], [2, .5, 1.5], [3, .24, 2.3], [4, .1, 3.4]], pair: [1.0035, .45] },
    gasba:  { a: .07, ring: 0, r: .18, over: [[1, 1, 0], [2, .3, 0], [3, .1, 0], [1.012, .12, 0]], vib: [.2, 4.7, .22], dip: [-.35, .05] },
    imzad:  { a: .09, ring: 0, r: .22, over: [[1, .85, 0], [2, .5, 0], [3, .3, 0], [4, .12, 0]], vib: [.24, 4.4, .16], dip: [-.5, .07] },
    // people: a vowel each, low, with the two places where a mouth is loudest. Not a character out of a game: somebody talking in the next room
    ah:     { a: .018, ring: 0, r: .06, over: [[1, .72, 0], [2, .6, 0], [3, .5, 0], [4, .42, 0], [5, .22, 0], [6, .1, 0]], dip: [.7, .05], vib: [.07, 4.7, .12] },
    oh:     { a: .022, ring: 0, r: .07, over: [[1, .85, 0], [2, .75, 0], [3, .42, 0], [4, .14, 0], [5, .05, 0]], dip: [.5, .06], vib: [.06, 4.4, .12] },
    eh:     { a: .016, ring: 0, r: .055, over: [[1, .6, 0], [2, .7, 0], [3, .34, 0], [4, .1, 0], [6, .12, 0], [7, .1, 0]], dip: [.6, .05], vib: [.06, 5, .12] },
    // under the melody
    pad:    { a: .4, ring: 0, r: .6, over: [[1, 1, 0], [2, .22, 0], [3, .06, 0]], pair: [1.0045, .7] },
    choir:  { a: .3, ring: 0, r: .5, over: [[1, .8, 0], [2, .5, 0], [3, .12, 0]], pair: [1.006, .7], vib: [.14, 4.3, .1] },
    bass:   { a: .006, ring: .42, r: .07, over: [[1, 1, 1], [2, .55, 1.3], [3, .3, 1.9], [4, .12, 3]] },
    round:  { a: .012, ring: .8, r: .12, over: [[1, 1, 1], [2, .35, 1.4], [3, .1, 2]] },
    // drums, all of them tones
    kick:   { a: .002, ring: .085, r: .05, fix: 1, over: [[1, 1, 1], [2, .3, 1.6]], dip: [9, .02] },
    tom:    { a: .002, ring: .13, r: .06, fix: 1, over: [[1, 1, 1], [1.59, .3, 1.8], [2.14, .12, 2.5]], dip: [3, .03] },
    snap:   { a: .0015, ring: .035, r: .03, fix: 1, over: [[1, 1, .8], [1.47, .8, 1], [2.09, .6, 1.2], [2.56, .4, 1.4]] },    // brushed rim
    dum:    { a: .002, ring: .15, r: .07, fix: 1, over: [[1, 1, 1], [1.5, .22, 1.8], [2.3, .1, 3]], dip: [4, .03] },          // a clay drum, the middle of the skin
    tak:    { a: .001, ring: .04, r: .03, fix: 1, over: [[1, 1, 1], [1.8, .5, 1.3], [2.6, .25, 1.8]] },                          // and its rim
    tick:   { a: .001, ring: .014, r: .014, fix: 1, over: [[1, 1, 1], [1.31, .8, 1], [1.73, .6, 1.2]] },
    clack:  { a: .001, ring: .03, r: .025, fix: 1, over: [[1, 1, 1], [2.4, .35, 1.7]] },
    // the talking beeps (chatter.js)
    blip:   { a: .004, ring: 0, r: .022, over: [[1, 1, 0], [3, .3, 0], [5, .1, 0]] },
    mum:    { a: .008, ring: 0, r: .03, over: [[1, .8, 0], [2, .6, 0], [3, .3, 0], [4, .15, 0]] },
    brass:  { a: .009, ring: 0, r: .028, over: [[1, 1, 0]], fm: [1, 2, .09] },
    dew:    { a: .003, ring: .05, r: .04, over: [[1, 1, 1], [2, .18, 1.5]] },
  };
  T.length = (kind, dur) => { const k = KINDS[kind]; return k.ring ? k.fix ? k.a + k.ring * 5 + k.r : Math.min(k.a + k.ring * 5, Math.max(dur, k.a + .03)) + k.r : Math.max(dur, k.a) + k.r; };

  const sin = p => { const x = p * SIZE, i = Math.floor(x); return WAVE[i & 8191] + (WAVE[(i & 8191) + 1] - WAVE[i & 8191]) * (x - i); }; // p in turns, never below 0
  T.make = function (kind, hz, dur = .3, take = 0){
    const k = KINDS[kind]; if (!k || !(hz > 0)) return new Float32Array(1);
    const long = T.length(kind, dur), n = Math.ceil(long * RATE), out = new Float32Array(n), down = Math.max(0, long - k.r), voices = [[1, 1]].concat(k.pair ? [k.pair] : []);
    // the ends are straight lines squared, so nothing clicks
    const env = t => { const up = t < k.a ? t / k.a : 1, left = t > down ? Math.max(0, 1 - (t - down) / k.r) : 1; return up * up * (3 - 2 * up) * left * left; };
    voices.forEach(([times, loud], v) => {
      const lines = k.over.map(([m, a, fast]) => [m, a * loud * soft(hz * m * times) / Math.max(.45, voices.length > 1 ? 1.25 : 1), k.ring && fast ? Math.exp(-fast / k.ring / RATE) : 1]).filter(l => l[1] > .001);
      let ph = v * .37 + take * .13, bend = k.fm ? k.fm[1] * Math.sqrt(soft(hz * 2)) : 0; const cool = k.fm && k.fm[2] ? Math.exp(-1 / k.fm[2] / RATE) : 1, step = hz * times / RATE;
      let tine = k.tine ? k.tine[1] * soft(hz * k.tine[0]) : 0; const tcool = k.tine ? Math.exp(-1 / k.tine[2] / RATE) : 1;
      for (let i = 0; i < n; i++){
        const t = i / RATE; let s = step;
        if (k.vib && t > k.vib[2]) s *= 1 + .0578 * k.vib[0] * Math.min(1, (t - k.vib[2]) * 3) * sin((t - k.vib[2]) * k.vib[1]);
        if (k.dip) s *= Math.pow(2, k.dip[0] / 12 * Math.exp(-t / k.dip[1]));
        ph += s; const m = bend ? bend * sin(ph * k.fm[0]) / TAU + 8 : 0; bend *= cool; let y = 0;
        for (const l of lines){ y += l[1] * sin(ph * l[0] + m); l[1] *= l[2]; }
        if (tine > 1e-4){ y += tine * sin(ph * k.tine[0]); tine *= tcool; }
        out[i] += y * env(t);
      }
    });
    return out;
  };
  // a slide: one tone that goes from one note to another; for falling sounds, and for drops of water that turn up a little at the end
  T.slide = function (from, to, dur, bright = .25){
    const n = Math.ceil(dur * RATE), out = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++){ const x = i / n, hz = from * Math.pow(to / from, x), e = Math.min(1, x * 14) * Math.pow(1 - x, 1.6); ph += hz / RATE; out[i] = e * (soft(hz) * sin(ph) + bright * soft(hz * 2) * sin(ph * 2)); }
    return out;
  };
  // o: bright: how much of the octave above; wob: [half steps, times a second]: a sway on top of the path; a, r: how long the start and the end take
  T.bend = function (hz, dur, path = [0], o = {}){
    const n = Math.ceil(dur * RATE), out = new Float32Array(n), a = o.a || .04, r = o.r || Math.min(.5, dur * .4), [by, fast] = o.wob || [0, 1], b = o.bright == null ? .2 : o.bright; let ph = 0;
    for (let i = 0; i < n; i++){ const t = i / RATE, x = i / n * (path.length - 1), k = Math.floor(x), u = x - k, e = u * u * (3 - 2 * u), semi = path[k] + ((path[k + 1] === undefined ? path[k] : path[k + 1]) - path[k]) * e + by * sin(t * fast), f = hz * Math.pow(2, semi / 12), up = Math.min(1, t / a), left = Math.min(1, (dur - t) / r); ph += f / RATE; out[i] = up * up * (3 - 2 * up) * left * left * (soft(f) * sin(ph) + b * soft(f * 2) * sin(ph * 2)); }
    return out;
  };
  // o: lo, hi: the lowest and the highest; many: how many sines; secs: how long the loop is; swell: [times it comes and goes in the loop, how deep, 0 to 1];
  // tilt: how much softer the high ones are; hum: [[Hz, how loud]], steady tones under it. Every sine fits the loop a whole number of times: no seam
  T.wash = function (o, seed = 1){
    const secs = o.secs || 8, low = RATE / 2, n = Math.round(secs * low), half = new Float64Array(n), out = new Float32Array(n * 2), used = new Set(); let q = seed * 7919 + 13; const r = () => { q = q + 0x6D2B79F5 | 0; let t = Math.imul(q ^ q >>> 15, 1 | q); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const add = (cycles, loud, ph) => { const w = TAU * cycles / n, c = 2 * Math.cos(w); let y1 = Math.sin(ph - w) * loud, y2 = Math.sin(ph - 2 * w) * loud; for (let i = 0; i < n; i++){ const y = c * y1 - y2; half[i] += y; y2 = y1; y1 = y; } };
    const many = o.many || 0; for (let k = 0; k < many; k++){ const hz = o.lo * Math.pow(o.hi / o.lo, r()); let c = Math.round(hz * secs); while (used.has(c)) c++; used.add(c); add(c, soft(c / secs) * Math.pow(o.lo * secs / c, o.tilt || 0) / Math.sqrt(many), r() * TAU); }
    if (o.swell) for (let i = 0; i < n; i++){ const s = .5 - .5 * Math.cos(TAU * o.swell[0] * i / n); half[i] *= 1 - o.swell[1] + o.swell[1] * s * s; }
    for (const [hz, loud] of o.hum || []) add(Math.round(hz * secs), loud * soft(hz), r() * TAU);
    for (let i = 0; i < n; i++){ out[i * 2] = half[i]; out[i * 2 + 1] = (half[i] + half[(i + 1) % n]) / 2; } return out;
  };
  // [kind, at, hz, dur, vol], ['slide', at, from, dur, vol, to, bright] or ['bend', at, hz, dur, vol, path, o]
  // air: what is neither a note nor a knock: breath, cloth, a wheel on a wet road, a page. A handful of low sines from lo to hi, side by side, each fading in
  // and out by itself a little earlier or later. o: a, r: how long it takes to come and to go; grain: how rough (0 to 1); move: how far it all moves in half steps
  T.air = function (lo, hi, dur, o = {}, seed = 1){
    const n = Math.ceil(dur * RATE), out = new Float32Array(n), many = o.many || 34, a = o.a || dur * .4, r = o.r || dur * .5, grain = o.grain || 0; let q = seed * 7919 + 17; const rnd = () => { q = q + 0x6D2B79F5 | 0; let t = Math.imul(q ^ q >>> 15, 1 | q); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    for (let k = 0; k < many; k++){ const hz = lo * Math.pow(hi / lo, (k + rnd()) / many), v = soft(hz) * Math.pow(lo / hz, o.tilt == null ? .4 : o.tilt) / Math.sqrt(many), wob = 3 + rnd() * 8, w0 = rnd(); let ph = rnd();
      for (let i = 0; i < n; i++){ ph += hz * (o.move ? Math.pow(2, o.move * (i / n - .5) / 12) : 1) / RATE; out[i] += v * sin(ph) * (1 - grain * (.5 + .5 * sin(w0 + i / RATE * wob))); } }
    for (let i = 0; i < n; i++){ const t = i / RATE, up = Math.min(1, t / a), left = Math.min(1, (dur - t) / r); out[i] *= up * up * (3 - 2 * up) * left * left * (3 - 2 * left); }
    return out;
  };
  T.mix = function (list){
    const parts = list.map(([kind, at, hz, dur, vol, to, bright], i) => [Math.round(at * RATE), kind === 'slide' ? T.slide(hz, to, dur, bright) : kind === 'bend' ? T.bend(hz, dur, to, bright) : kind === 'air' ? T.air(hz, to, dur, bright, i + 1) : T.make(kind, hz, dur, i), vol]);
    const out = new Float32Array(Math.max(1, ...parts.map(([at, d]) => at + d.length))); for (const [at, d, vol] of parts) for (let i = 0; i < d.length; i++) out[at + i] += d[i] * vol; return out;
  };
  return T;
});
