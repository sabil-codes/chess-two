// Places, weather and holidays: which areas there are and when they open, the outdoor things and where they fit, what the
// season and the weather are, and the five holidays. Used by zoo/sim.js on the server and on the page alike.
// Pure, like sim.js: no DOM, no Date.now(), no Math.random(). Every question about the calendar gets the time as an input.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooPlaces = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR;
  const RESET_MS = 5 * HOUR; // the site's day starts at 05:00 UTC, as in sim.js: a holiday starts and ends with the site's day
  function hash(s){ let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return h >>> 0; }
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  // ---------- the areas ----------
  // after: the id of the chapter (sim.js ARCS) whose end opens it. room: indoors, drawn like the house. decorate: outdoor things may stand there.
  const AREAS = [
    { id: 'beach', name: 'The beach', after: 'rescue', w: 22, h: 26, decorate: 1, note: 'Warm sand, small waves and a tide pool. Seals, penguins and turtles feel at home here.' },
    { id: 'forest', name: 'The forest path', after: 'teen', w: 22, h: 26, decorate: 1, note: 'Ferns, tall trees and a stream with a little bridge.' },
    { id: 'nursery', name: 'The nursery', after: 'nest', w: 12, h: 11, room: 1, note: 'A quiet room upstairs, with cribs, a rocking horse and a moon in the window.' },
    { id: 'greenhouse', name: 'The greenhouse', after: 'storm', w: 12, h: 11, room: 1, note: 'Warm and green, whatever the weather is doing outside.' },
    { id: 'meadow', name: 'The moonlit meadow', after: 'forever', w: 22, h: 26, decorate: 1, note: 'It is always night here. The fireflies have been expecting you.' },
  ];
  const BY_AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));
  const NAMES = { yard: 'the yard', house: 'the house', beach: 'the beach', forest: 'the forest path', nursery: 'the nursery', greenhouse: 'the greenhouse', meadow: 'the moonlit meadow' };
  const isOpen = (s, id) => id === 'yard' || id === 'house' || has(BY_AREA, id) && s.story.done.includes(BY_AREA[id].after);
  const indoors = id => id === 'house' || id === 'nursery'; // under the zoo's own roof: counts as inside for the story

  // ---------- the maps ----------
  // One letter to a tile; zoo/places-art.js draws them and the server checks against them, so the two cannot disagree.
  //   . ground   , path   ~ water (swimmers only)   # not for walking   > the way back
  // The rest are things that stand there; SOLID says which ones are in the way.
  const SOLID = new Set('~#TPrhUqFVGcCxRKMEOLWDuB'.split(''));
  function rand(seed){ let a = hash(seed); return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasOf(w, h){
    const rows = Array.from({ length: h }, () => new Array(w).fill('.'));
    const m = {
      get: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? '#' : rows[y][x],
      put(x, y, c){ if (x >= 0 && y >= 0 && x < w && y < h) rows[y][x] = c; },
      rect(x, y, ww, hh, c){ for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) m.put(i, j, c); },
      // a big thing: its letter at the top left, the rest of its foot not for walking. top: rows above the foot that one can walk behind
      big(x, y, ww, hh, c, top = 0){ for (let j = y + top; j < y + hh; j++) for (let i = x; i < x + ww; i++) m.put(i, j, '#'); for (let j = y; j < y + top; j++) for (let i = x; i < x + ww; i++) m.over.push([i, j]); m.things.push({ k: c, x, y, w: ww, h: hh }); },
      free: (x, y, ww = 1, hh = 1) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (m.get(i, j) !== '.') return false; return true; },
      things: [], over: [], rows, // over: tiles under a crown or a roof, to walk behind but not to put things on
    };
    return m;
  }
  const BUILD = {
    beach(m){
      const r = rand('beach');
      for (let x = 0; x < 22; x++){ const d = 7 + Math.round(Math.sin(x / 3.1) * 1.2); m.rect(x, 0, 1, d, '~'); } // the sea along the top
      for (const [x, y] of [[4, 13], [5, 13], [3, 14], [4, 14], [5, 14], [6, 14], [4, 15], [5, 15]]) m.put(x, y, '~'); // a tide pool
      m.rect(10, 9, 2, 17, ','); m.rect(3, 19, 16, 1, ','); // boards
      m.rect(10, 4, 2, 5, ','); // a small pier
      m.put(10, 25, '>'); m.put(11, 25, '>');
      m.big(15, 15, 3, 3, 'h', 1); // a beach hut
      m.big(1, 20, 2, 3, 'P', 2); m.big(18, 20, 2, 3, 'P', 2); m.big(7, 21, 2, 3, 'P', 2); m.big(19, 10, 2, 3, 'P', 2);
      m.big(14, 11, 2, 2, 'U', 1); m.big(6, 9, 2, 2, 'U', 1);
      for (const [x, y] of [[2, 11], [3, 16], [7, 13], [20, 17], [13, 22]]) m.put(x, y, 'r');
      m.put(16, 12, 't'); m.put(8, 10, 't');
      m.big(14, 23, 2, 2, 'K', 1); // a sandcastle
      for (let k = 0; k < 20; k++){ const x = Math.floor(r() * 22), y = 9 + Math.floor(r() * 16); if (m.free(x, y)) m.put(x, y, 's'); } // shells and starfish
    },
    forest(m){
      const r = rand('forest');
      for (let y = 25; y >= 0; y--){ const x = 10 + Math.round(Math.sin(y / 4) * 3.2); m.rect(x, y, 2, 1, ','); if (y < 25) for (let i = Math.min(x, 10 + Math.round(Math.sin((y + 1) / 4) * 3.2)); i <= Math.max(x, 10 + Math.round(Math.sin((y + 1) / 4) * 3.2)); i++) m.put(i, y, ','); }
      for (let x = 0; x < 22; x++){ const y = 11 + Math.round(Math.sin(x / 2.6 + 1)); for (const j of [y, y + 1]) m.put(x, j, m.get(x, j) === ',' ? 'B' : '~'); } // a stream, a bridge
      for (let y = 9; y < 15; y++) for (let x = 0; x < 22; x++) if (m.get(x, y) === 'B') m.put(x, y, '=');
      m.put(m.rows[25].indexOf(','), 25, '>'); m.put(m.rows[25].indexOf(','), 25, '>');
      m.big(15, 17, 2, 1, 'q'); m.big(3, 6, 2, 1, 'q'); // fallen logs
      m.big(3, 16, 3, 3, 'O', 1); // the old hollow tree
      for (const [x, y] of [[0, 0], [2, 1], [5, 0], [15, 0], [18, 1], [20, 0], [0, 4], [19, 5], [16, 6], [0, 7], [20, 8], [0, 14], [19, 14], [0, 18], [20, 17], [18, 20], [0, 21], [3, 22], [6, 20], [15, 22], [20, 22], [13, 18]]) if (m.free(x, y, 2, 3)) m.big(x, y, 2, 3, 'T', 2);
      for (let k = 0; k < 90; k++){ const x = Math.floor(r() * 21), y = Math.floor(r() * 23); if (m.free(x - (x > 0), y, x > 0 ? 4 : 3, 4)) m.big(x, y, 2, 3, 'T', 2); } // more trees, never two in a clump
      for (let k = 0; k < 60; k++){ const x = Math.floor(r() * 22), y = Math.floor(r() * 26); if (m.free(x, y)) m.put(x, y, 'omoow'[Math.floor(r() * 5)]); } // ferns, mushrooms, small flowers
    },
    meadow(m){
      const r = rand('meadow');
      for (let y = 7; y < 14; y++) for (let x = 5; x < 17; x++){ const dx = (x - 10.5) / 5.6, dy = (y - 10) / 3.4; if (dx * dx + dy * dy <= 1) m.put(x, y, '~'); } // the moon's pond
      for (let y = 15; y < 26; y++) m.rect(10 + Math.round(Math.sin(y / 3) * 1.4), y, 2, 1, ',');
      for (let x = 3; x < 19; x++) m.put(x, 15, ','); for (let y = 5; y < 16; y++){ m.put(3, y, ','); m.put(18, y, ','); } for (let x = 3; x < 19; x++) m.put(x, 5, ',');
      const gx = m.rows[25].indexOf(','); m.put(gx, 25, '>'); m.put(gx + 1, 25, '>');
      m.big(9, 1, 4, 4, 'M', 3); // the silver tree
      for (const [x, y] of [[4, 18], [6, 17], [8, 19], [7, 21], [4, 21], [3, 19]]) m.put(x, y, 'R'); // a ring of stones
      for (const [x, y] of [[0, 0], [3, 1], [17, 0], [20, 1], [0, 6], [20, 7], [0, 12], [20, 13], [0, 17], [19, 18], [16, 21], [0, 22], [20, 22]]) if (m.free(x, y, 2, 3)) m.big(x, y, 2, 3, 'T', 2);
      m.big(14, 17, 2, 1, 'q');
      for (let k = 0; k < 90; k++){ const x = Math.floor(r() * 22), y = Math.floor(r() * 26); if (m.free(x, y)) m.put(x, y, 'wwgwo'[Math.floor(r() * 5)]); } // moon flowers and glowing mushrooms
    },
    greenhouse(m){
      m.rect(0, 0, 12, 2, '#');
      m.big(5, 5, 2, 2, 'F'); // a fountain
      m.big(0, 2, 2, 2, 'V', 1); m.big(10, 2, 2, 2, 'V', 1); m.big(0, 8, 2, 2, 'V', 1); m.big(10, 8, 2, 2, 'V', 1);
      for (const y of [4, 7]){ m.big(2, y, 2, 1, 'G'); m.big(8, y, 2, 1, 'G'); }
      m.put(3, 2, 'c'); m.put(5, 2, 'c'); m.put(6, 2, 'c'); m.put(8, 2, 'c');
      m.rect(5, 7, 2, 4, ','); m.rect(5, 3, 2, 2, ','); m.rect(4, 5, 1, 2, ','); m.rect(7, 5, 1, 2, ',');
      m.put(5, 10, '>'); m.put(6, 10, '>');
    },
    nursery(m){
      m.rect(0, 0, 12, 2, '#');
      for (const x of [1, 4, 7]) m.big(x, 2, 2, 1, 'C'); // cribs along the wall
      m.big(10, 2, 2, 1, 'D'); // a chest of drawers
      m.big(0, 5, 1, 1, 'x'); m.big(10, 5, 2, 1, 'H'); m.big(0, 8, 2, 1, 'L'); m.put(11, 8, 'c');
      m.things.push({ k: 'g', x: 4, y: 5, w: 4, h: 3 }); // a round rug, flat
      m.put(3, 8, 'y'); m.put(8, 6, 'y'); m.put(9, 9, 'y'); // blocks and a ball: flat enough to step over
      m.put(5, 10, '>'); m.put(6, 10, '>');
    },
  };
  // the yard is painted in sprites.js; this is the same map in numbers (test/zoo-places.test.js compares the two)
  function yardMap(){
    const m = canvasOf(30, 20);
    for (let y = 3; y < 8; y++) for (let x = 19; x < 26; x++){ const dx = (x + 0.5 - 22.5) / 3.5, dy = (y + 0.5 - 5.5) / 2.5; if (dx * dx + dy * dy <= 1.05) m.put(x, y, '~'); }
    m.rect(4, 2, 5, 4, '#'); m.put(6, 5, '.');
    for (const [x, y] of [[0, 0], [2, 0], [10, 0], [13, 1], [27, 0], [28, 3], [0, 8], [1, 15], [0, 18], [27, 16], [26, 9], [12, 16], [21, 15], [10, 7]]){ m.rect(x, y + 1, 2, 1, '#'); m.over.push([x, y], [x + 1, y]); }
    for (const [x, y] of [[17, 9], [23, 10], [3, 13], [9, 15], [18, 18], [24, 13], [12, 4]]) m.put(x, y, '#');
    m.rect(0, 0, 30, 1, '#'); m.put(8, 9, '#'); m.put(9, 6, '#'); m.rect(0, 19, 30, 1, '#'); m.put(15, 19, '>');
    return m;
  }
  const maps = {};
  // {id, w, h, rows, things, water: [[x, y]], exit: {x, y}, solid(x, y)}
  function mapOf(id){
    if (maps[id]) return maps[id];
    if (id !== 'yard' && !has(BUILD, id)) return null;
    let m; if (id === 'yard') m = yardMap(); else { const a = BY_AREA[id]; m = canvasOf(a.w, a.h); BUILD[id](m); }
    const h = m.rows.length, w = m.rows[0].length, block = new Uint8Array(w * h), water = [];
    let exit = null;
    m.rows.forEach((row, y) => row.forEach((c, x) => { if (SOLID.has(c)) block[y * w + x] = 1; if (c === '~') water.push([x, y]); if (c === '>' && !exit) exit = { x, y }; }));
    const out = { id, w, h, rows: m.rows, things: m.things, over: new Set(m.over.map(String)), water, exit, block, solid: (x, y) => x < 0 || y < 0 || x >= w || y >= h || !!block[y * w + x] };
    if (id !== 'yard'){ // a pocket nobody can reach is not for standing in either
      const ok = reach(out, [], exit); for (let i = 0; i < block.length; i++) if (!ok[i]) block[i] = 1;
    }
    return maps[id] = out;
  }
  // every tile the keeper can get to from `from`, with these things standing about
  function reach(map, placed, from){
    const { w, h } = map, seen = new Uint8Array(w * h), shut = map.block.slice();
    for (const p of placed){ const d = BY_OUT[p.item]; if (d && !d.flat) for (const [x, y] of tiles(d, p.x, p.y)) if (x < w && y < h) shut[y * w + x] = 1; }
    const q = [[from.x, from.y]]; if (shut[from.y * w + from.x]) return seen; seen[from.y * w + from.x] = 1;
    while (q.length){ const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const i = x + dx, j = y + dy; if (i < 0 || j < 0 || i >= w || j >= h || seen[j * w + i] || shut[j * w + i]) continue; seen[j * w + i] = 1; q.push([i, j]); } }
    return seen;
  }

  const TRAINS = typeof module === 'object' && module.exports ? require('./trains.js') : (typeof self !== 'undefined' ? self : this).ZooTrainRules; // trains: what comes home from a journey
  const WILD = typeof module === 'object' && module.exports ? require('./wild.js') : (typeof self !== 'undefined' ? self : this).ZooWildRules; // wild: what comes down from the mountain
  // ---------- outdoor things ----------
  // w, h: tiles it covers. flat: walked over. wet: swimmers may get in. tall: rows the picture reaches above its foot.
  // light: glows after dark. fest: sold during that holiday only (what you own stays yours). gift: earned, never sold.
  const OUTDOOR = [
    { id: 'stones', name: 'Stepping stones', price: 3, w: 1, h: 1, flat: 1 },
    { id: 'brick', name: 'Brick path', price: 4, w: 1, h: 1, flat: 1 },
    { id: 'fence', name: 'White fence', price: 5, w: 1, h: 1 },
    { id: 'hedge', name: 'Little hedge', price: 8, w: 1, h: 1 },
    { id: 'daisies', name: 'Daisy patch', price: 10, w: 1, h: 1, flat: 1 },
    { id: 'tulips', name: 'Tulip bed', price: 18, w: 2, h: 1 },
    { id: 'roses', name: 'Rose bed', price: 22, w: 2, h: 1 },
    { id: 'lamppost', name: 'Lamp post', price: 30, w: 1, h: 1, tall: 1, light: 1 },
    { id: 'bench', name: 'Garden bench', price: 30, w: 2, h: 1 },
    { id: 'birdbath', name: 'Bird bath', price: 35, w: 1, h: 1 },
    { id: 'sandbox', name: 'Sandbox', price: 45, w: 2, h: 2, flat: 1 },
    { id: 'archway', name: 'Flower arch', price: 45, w: 2, h: 1, tall: 1, flat: 1, stand: 1 },
    { id: 'swings', name: 'Swings', price: 60, w: 2, h: 1, tall: 1 },
    { id: 'zellige', name: 'Tiled path', price: 4, w: 1, h: 1, flat: 1 },
    { id: 'jars', name: 'Clay jars', price: 10, w: 1, h: 1 },
    { id: 'teatable', name: 'Tea for whoever comes by', price: 15, w: 2, h: 1 },
    { id: 'sebil', name: 'Street fountain', price: 30, w: 1, h: 1, tall: 1 },
    { id: 'olivetree', name: 'Olive tree', price: 25, w: 2, h: 1, tall: 1 },
    { id: 'orangetree', name: 'Orange tree', price: 25, w: 2, h: 1, tall: 1 },
    { id: 'goalpost', name: 'Goal for the football', price: 20, w: 2, h: 1, tall: 1 },
    { id: 'blueboat', name: 'Blue fishing boat', price: 35, w: 2, h: 1 },
    { id: 'pondlet', name: 'Little pond', price: 80, w: 3, h: 2, wet: 1 },
    { id: 'heartarch', name: 'Heart arch', price: 40, w: 2, h: 1, tall: 1, flat: 1, stand: 1, fest: 'valentine' },
    { id: 'balloons', name: 'Heart balloons', price: 20, w: 1, h: 1, tall: 1, fest: 'valentine' },
    { id: 'lovebench', name: 'Bench for two', price: 0, w: 2, h: 1, fest: 'valentine', gift: 1 },
    { id: 'bunting', name: 'Spring bunting', price: 25, w: 3, h: 1, tall: 1, flat: 1, stand: 1, fest: 'spring' },
    { id: 'pram', name: 'Baby pram', price: 30, w: 1, h: 1, fest: 'spring' },
    { id: 'blossomtree', name: 'Orange blossom tree', price: 0, w: 2, h: 1, tall: 1, fest: 'spring', gift: 1 },
    { id: 'sprinkler', name: 'Sprinkler', price: 25, w: 1, h: 1, fest: 'summer' },
    { id: 'paddling', name: 'Paddling pool', price: 45, w: 2, h: 2, wet: 1, fest: 'summer' },
    { id: 'icecart', name: 'Lemon ice cart', price: 0, w: 2, h: 1, tall: 1, fest: 'summer', gift: 1 },
    { id: 'pumpkin', name: 'Big pumpkin', price: 15, w: 1, h: 1, fest: 'autumn' },
    { id: 'haybales', name: 'Hay bales', price: 25, w: 2, h: 1, fest: 'autumn' },
    { id: 'scarecrow', name: 'Friendly scarecrow', price: 0, w: 1, h: 1, tall: 1, fest: 'autumn', gift: 1 },
    { id: 'bigdish', name: 'The big dish', price: 20, w: 2, h: 1, fest: 'yennayer' },
    { id: 'almondtree', name: 'Almond tree in bloom', price: 0, w: 2, h: 1, tall: 1, fest: 'yennayer', gift: 1 },
    { id: 'sweettray', name: 'Tray of sweets', price: 20, w: 2, h: 1, fest: 'eid' },
    { id: 'moonlamps', name: 'Brass lanterns', price: 0, w: 3, h: 1, tall: 1, flat: 1, stand: 1, light: 1, fest: 'eid', gift: 1 },
    { id: 'flagrow', name: 'Paper flags', price: 20, w: 3, h: 1, tall: 1, flat: 1, stand: 1, fest: 'summer' },
    { id: 'olivebaskets', name: 'Olive baskets', price: 20, w: 2, h: 1, fest: 'autumn' },
    { id: 'lanternrow', name: 'Lantern row', price: 25, w: 3, h: 1, tall: 1, flat: 1, stand: 1, light: 1, fest: 'winter' },
    { id: 'snowfriend', name: 'Snow friend', price: 25, w: 1, h: 1, tall: 1, fest: 'winter' },
    { id: 'lighttree', name: 'Tree of lights', price: 0, w: 2, h: 1, tall: 2, light: 1, fest: 'winter', gift: 1 },
    // the inventor's (zoo/inventor.js): given, never sold
    { id: 'sunjar', name: 'Jar of afternoon', price: 0, w: 1, h: 1, tall: 1, light: 1, gift: 1 },
    { id: 'teapourer', name: 'Tall tea machine', price: 0, w: 2, h: 1, tall: 2, gift: 1 },
    { id: 'scratcher', name: 'Post that scratches back', price: 0, w: 1, h: 1, tall: 1, gift: 1 },
    { id: 'rainorgan', name: 'Rain organ', price: 0, w: 2, h: 1, tall: 1, gift: 1 },
    { id: 'jasmine', name: 'Jasmine on a ladder', price: 0, w: 1, h: 1, tall: 2, gift: 1 },
    ...(TRAINS ? TRAINS.OUTDOOR : []),
    ...(WILD ? WILD.OUTDOOR : []),
  ];
  const BY_OUT = Object.fromEntries(OUTDOOR.map(d => [d.id, d]));
  const MAX_OUT = 150;
  function tiles(d, x, y){ const out = []; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) out.push([x + i, y + j]); return out; }
  // spots that stay clear in the yard: the door, where the keeper starts, the gate, and the places the story uses (clues, snowdrifts)
  const KEEP = { yard: [[6, 6], [6, 7], [7, 8], [7, 9], [15, 16], [15, 17], [15, 18], [18, 12], [21, 8], [8, 10], [13, 18], [4, 13], [23, 11]] };
  const keepOf = map => (KEEP[map.id] || []).concat(map.rows.flatMap((r, y) => r.flatMap((c, x) => c === '>' ? [[x, y], ...(map.id === 'yard' ? [] : [[x, y - 1]])] : [])));
  const canDecorate = id => id === 'yard' || has(BY_AREA, id) && !!BY_AREA[id].decorate;
  const outAt = (s, id) => (s.outdoor ? s.outdoor.placed : []).filter(p => p.at === id);
  // may this thing stand there? Returns '' when it may, else why not, in words for the keeper
  function whyNot(s, d, at, x, y, skip = -1){
    const map = mapOf(at); if (!map || !canDecorate(at)) return 'Nothing can be put out there.';
    const spots = tiles(d, x, y), others = outAt(s, at).filter(p => p.uid !== skip);
    if (spots.some(([i, j]) => map.solid(i, j) || map.over.has(i + ',' + j))) return 'That does not fit there.';
    const taken = new Set(others.flatMap(p => tiles(BY_OUT[p.item], p.x, p.y).map(String)));
    if (spots.some(t => taken.has(String(t)))) return 'Something is already there.';
    if (d.flat) return '';
    const keep = keepOf(map); if (spots.some(([i, j]) => keep.some(k => k[0] === i && k[1] === j))) return 'That spot has to stay clear to walk through.';
    const from = at === 'yard' ? { x: 6, y: 6 } : map.exit, ok = reach(map, others.concat([{ item: d.id, x, y }]), from);
    if (keep.some(([i, j]) => !map.solid(i, j) && !ok[j * map.w + i])) return 'That would block the way.';
    return '';
  }

  // ---------- the calendar ----------
  // the day on the site's calendar: {y, m (1 to 12), d}
  const dateOf = at => { const t = new Date(at - RESET_MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const season = at => { const m = dateOf(at).m; return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; };
  // the weather holds for three hours at a time and is the same for everyone: clear, rain, petals, leaves or snow
  const SKIES = { spring: [['petals', 40], ['rain', 22], ['clear', 38]], summer: [['clear', 84], ['rain', 16]], autumn: [['leaves', 45], ['rain', 22], ['clear', 33]], winter: [['snow', 60], ['clear', 40]] };
  function weather(at){
    let n = hash('weather:' + Math.floor(at / (3 * HOUR))) % 100;
    for (const [k, w] of SKIES[season(at)]){ if (n < w) return k; n -= w; }
    return 'clear';
  }

  // ---------- the holidays ----------
  // from, to: [month, day], both days included, by the site's day (05:00 UTC). Winter runs over the new year.
  // gives: put in the outdoor storeroom when it starts, so that the first step never costs anything. prize: for finishing.
  // A step counts something done since it began (do, n), or asks for a thing to stand somewhere outdoors (out).
  // moves: it goes by the moon (see eidOf), and takes its turn before the others
  const FESTIVALS = [
    { id: 'eid', name: 'Eid', moves: true, tune: 'holiday-eid', gives: 'sweettray', prize: 'moonlamps', hearts: 60, steps: [
      { text: 'Put the tray of sweets out, for whoever comes by.', out: 'sweettray' },
      { text: 'Share it round: serve four meals.', do: 'feed', n: 4 },
      { text: 'Everybody gets a hug today. Cuddle four animals.', do: 'cuddle', n: 4 } ] },
    { id: 'yennayer', name: 'Yennayer', from: [1, 10], to: [1, 14], tune: 'holiday-yennayer', gives: 'bigdish', prize: 'almondtree', hearts: 60, steps: [
      { text: 'Put the big dish out. Everyone eats from the same one.', out: 'bigdish' },
      { text: 'A full table for a good year: serve five meals.', do: 'feed', n: 5 },
      { text: 'The little ones are the guests of honour. Play four times.', do: 'play', n: 4 } ] },
    { id: 'valentine', name: 'Paper Hearts Week', from: [2, 10], to: [2, 16], tune: 'holiday-valentine', gives: 'heartarch', prize: 'lovebench', hearts: 60, steps: [
      { text: 'Put the heart arch up outdoors.', out: 'heartarch' },
      { text: 'Deliver four valentines. They are cuddles.', do: 'cuddle', n: 4 },
      { text: 'Serve three favourite meals.', do: 'favourite', n: 3 } ] },
    { id: 'spring', name: 'Tafsut', from: [3, 20], to: [3, 26], tune: 'holiday-spring', gives: 'bunting', prize: 'blossomtree', hearts: 60, steps: [
      { text: 'Hang the spring bunting outdoors.', out: 'bunting' },
      { text: 'Picnic in the grass: serve five meals.', do: 'feed', n: 5 },
      { text: 'Play four times. New legs need practice.', do: 'play', n: 4 } ] },
    { id: 'summer', name: 'The Fifth of July', from: [7, 3], to: [7, 9], tune: 'holiday-summer', gives: 'flagrow', prize: 'icecart', hearts: 60, steps: [
      { text: 'Hang the paper flags outdoors.', out: 'flagrow' },
      { text: 'It is hot. Give three baths, and splash.', do: 'bathe', n: 3 },
      { text: 'The whole street is outside. Play four times.', do: 'play', n: 4 } ] },
    { id: 'autumn', name: 'Twiza Days', from: [10, 10], to: [10, 16], tune: 'holiday-autumn', gives: 'olivebaskets', prize: 'scarecrow', hearts: 60, steps: [
      { text: 'Put the olive baskets out.', out: 'olivebaskets' },
      { text: 'Everyone picked, so everyone eats: serve four favourite meals.', do: 'favourite', n: 4 },
      { text: 'It is getting chilly. Cuddle three animals.', do: 'cuddle', n: 3 } ] },
    { id: 'winter', name: 'Festival of Little Lights', from: [12, 15], to: [1, 2], tune: 'holiday-winter', gives: 'lanternrow', prize: 'lighttree', hearts: 80, steps: [
      { text: 'Put the lantern row out, so nobody gets lost.', out: 'lanternrow' },
      { text: 'Something warm for everyone: serve five meals.', do: 'feed', n: 5 },
      { text: 'Share the glow: cuddle four animals.', do: 'cuddle', n: 4 } ] },
  ];
  const BY_FEST = Object.fromEntries(FESTIVALS.map(f => [f.id, f]));
  // ---- the moon's calendar ----
  // The months of the Islamic year, counted by the usual table of 30 years. The real ones begin when the new moon is seen, so any day here can
  // be off by one, and on the page it is only ever used with room on both sides. 1 is Muharram, 9 Ramadan, 10 Shawwal (Eid is its first day)
  const moonDay = (y, m, d) => (d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439.5 - 1 - 2440587.5) * DAY; // that day in Greenwich, in ms
  const dayOf = at => { const { y, m, d } = dateOf(at); return Date.UTC(y, m - 1, d); }, moonYear = day => { let y = Math.floor((day / DAY + 2440587.5 - 1948439.5) / 354.367) + 1; while (moonDay(y, 1, 1) > day) y--; while (moonDay(y + 1, 1, 1) <= day) y++; return y; };
  // the first and the last day the Eid of that moon year is kept here: from the day before the table's to two days after
  const eidOf = y => [moonDay(y, 10, 1) - DAY, moonDay(y, 10, 1) + 2 * DAY];
  // the quiet mood of the evenings, apart from any holiday: 'ramadan' in that month, 'eid' during Eid, 'adha' on the days of the second Eid, or ''. No steps and nothing to win
  function mood(at){ const day = dayOf(at), y = moonYear(day), [a, b] = eidOf(y); return day >= a && day <= b ? 'eid' : Math.abs(day - moonDay(y, 12, 10)) <= DAY ? 'adha' : day >= moonDay(y, 9, 1) && day < a ? 'ramadan' : ''; }
  // the holiday on at this moment, or null: {id, name, key ('winter-2026', the year it began), last: is it the last day, days: days left with today}
  function festival(at){
    const { y, m, d } = dateOf(at), n = m * 100 + d, today = Date.UTC(y, m - 1, d);
    for (const f of FESTIVALS){
      let year = y, end;
      if (f.moves){ const [a, b] = eidOf(moonYear(today)); if (today < a || today > b) continue; year = new Date(a).getUTCFullYear(); end = b; if (new Date(a).getUTCMonth() === 11) year += 'b'; } // two in one year: the later one has a key of its own
      else {
        const a = f.from[0] * 100 + f.from[1], b = f.to[0] * 100 + f.to[1], over = a > b;
        if (over ? n < a && n > b : n < a || n > b) continue;
        year = over && n <= b ? y - 1 : y; end = Date.UTC(over && n >= a ? y + 1 : y, f.to[0] - 1, f.to[1]);
      }
      const days = Math.round((end - today) / DAY) + 1; return { id: f.id, name: f.name, key: f.id + '-' + year, days, last: days === 1 };
    }
    return null;
  }

  // ---------- inside a saved zoo ----------
  // outdoor: {owned: {id: how many}, placed: [{uid, item, at, x, y}]}; places: {seen: {id: true}} areas the keeper has been to;
  // fest: the holiday under way {key, id, step, base, done}; fests: finished ones, for the book [{id, key, at}]
  function upgrade(s){
    if (!s.outdoor || !Array.isArray(s.outdoor.placed) || !s.outdoor.owned) s.outdoor = { owned: {}, placed: [] };
    if (!s.places || !s.places.seen) s.places = { seen: {} };
    if (!Array.isArray(s.fests)) s.fests = [];
    if (s.fest === undefined) s.fest = null;
    return s;
  }
  // k: {count, event} from sim.js. A holiday begins on the first visit during it, once chapter one is behind the keeper
  function tick(s, at, k){
    const f = festival(at);
    if (!f || !s.story.done.includes('home') || s.fest && s.fest.key === f.key) return;
    const F = BY_FEST[f.id];
    s.fest = { key: f.key, id: f.id, step: 0, base: Object.assign({}, s.stats), done: false };
    s.outdoor.owned[F.gives] = (s.outdoor.owned[F.gives] || 0) + 1;
    k.event({ k: 'fest', id: f.id, part: 'start' });
  }
  function stepDone(s, st){
    if (st.out) return s.outdoor.placed.some(p => p.item === st.out);
    return (s.stats[st.do] || 0) - (s.fest.base[st.do] || 0) >= st.n;
  }
  function advance(s, at, k){
    const f = festival(at); if (!f || !s.fest || s.fest.key !== f.key || s.fest.done) return;
    const F = BY_FEST[f.id];
    while (s.fest.step < F.steps.length && stepDone(s, F.steps[s.fest.step])){ s.fest.step++; s.fest.base = Object.assign({}, s.stats); }
    if (s.fest.step < F.steps.length) return;
    s.fest.done = true; s.hearts += F.hearts; s.outdoor.owned[F.prize] = (s.outdoor.owned[F.prize] || 0) + 1;
    s.fests.push({ id: f.id, key: f.key, at }); if (s.fests.length > 60) s.fests.shift();
    k.event({ k: 'fest', id: f.id, part: 'end' });
  }
  // for the page: the holiday under way with its steps, or null
  function festView(s, at){
    const f = festival(at); if (!f || !s.fest || s.fest.key !== f.key) return null;
    const F = BY_FEST[f.id], st = F.steps[s.fest.step];
    return Object.assign({ steps: F.steps.map(x => x.text), step: s.fest.step, done: s.fest.done, prize: F.prize, hearts: F.hearts, did: st && st.do ? Math.min(st.n, (s.stats[st.do] || 0) - (s.fest.base[st.do] || 0)) : 0, of: st && st.n || 0 }, f);
  }
  // a chapter ended: the area that opens with it, if any
  function opened(s, arc, k){ const a = AREAS.find(x => x.after === arc); if (a) k.event({ k: 'area', id: a.id }); }

  // the keeper's actions of this file; null for one that is not ours
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const fail = error => ({ ok: false, error });
  function act(s, a, at, k){
    switch (a.type){
      case 'visit': {
        if (!has(BY_AREA, a.at)) return fail('There is no such place.');
        if (!isOpen(s, a.at)) return fail('That place is not open yet. The story leads there.');
        if (!s.places.seen[a.at]) s.places.seen[a.at] = true;
        k.count('visit'); return { ok: true };
      }
      case 'outbuy': {
        const d = has(BY_OUT, a.item) && BY_OUT[a.item]; if (!d) return fail('The exchange does not have that.');
        const f = festival(at);
        if (d.gift) return fail(d.fest ? 'That one cannot be bought. It is a thank-you for a holiday well spent.' : 'That one cannot be bought. Somebody made it for you.');
        if (d.fest && (!f || f.id !== d.fest)) return fail('The exchange only has that during ' + BY_FEST[d.fest].name + '.');
        if (s.hearts < d.price) return fail('That needs ' + d.price + ' hearts.');
        if (Object.values(s.outdoor.owned).reduce((x, y) => x + y, 0) >= MAX_OUT) return fail('The shed is full.');
        s.hearts -= d.price; s.outdoor.owned[d.id] = (s.outdoor.owned[d.id] || 0) + 1; k.count('outbuy');
        return { ok: true };
      }
      case 'outplace': {
        const d = has(BY_OUT, a.item) && BY_OUT[a.item]; if (!d) return fail('There is no such thing.');
        if (typeof a.at !== 'string' || !isOpen(s, a.at) || !canDecorate(a.at)) return fail('Nothing can be put out there.');
        if (!isInt(a.x, 0, 63) || !isInt(a.y, 0, 63)) return fail('That spot is too far away.');
        if ((s.outdoor.owned[d.id] || 0) <= s.outdoor.placed.filter(p => p.item === d.id).length) return fail('You need another one first.');
        const no = whyNot(s, d, a.at, a.x, a.y); if (no) return fail(no);
        const uid = s.nextId++; s.outdoor.placed.push({ uid, item: d.id, at: a.at, x: a.x, y: a.y }); k.count('outplace');
        return { ok: true, uid };
      }
      case 'outshift': {
        const p = s.outdoor.placed.find(q => q.uid === a.uid); if (!p) return fail('That is not out here.');
        if (!isInt(a.x, 0, 63) || !isInt(a.y, 0, 63)) return fail('That spot is too far away.');
        const no = whyNot(s, BY_OUT[p.item], p.at, a.x, a.y, p.uid); if (no) return fail(no);
        p.x = a.x; p.y = a.y; return { ok: true };
      }
      case 'outstow': {
        const p = s.outdoor.placed.find(q => q.uid === a.uid); if (!p) return fail('That is not out here.');
        s.outdoor.placed = s.outdoor.placed.filter(q => q !== p); return { ok: true };
      }
    }
    return null;
  }

  return { AREAS, BY_AREA, NAMES, isOpen, indoors, mapOf, reach, OUTDOOR, BY_OUT, MAX_OUT, KEEP, tiles, outAt, canDecorate, whyNot,
    dateOf, SEASONS, season, weather, FESTIVALS, BY_FEST, festival, mood, eidOf, moonDay, moonYear, festView, upgrade, tick, advance, opened, act };
});
