// The zoo's rules: animals, their needs, growing up, pairing, the rescue board, the house and the story.
// One copy, used by the server (server/zoo.js decides every change) and by the page (names, numbers and the story text).
// Pure: no DOM, no Date.now(), no Math.random(). Every call gets the time from its caller, and chance comes from seeded
// numbers, so the server and the tests see the same thing.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooSim = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR;
  const RESET_MS = 5 * HOUR; // the site's day starts at 05:00 UTC (server/quests.js siteDay)
  const dayOf = t => Math.floor((t - RESET_MS) / DAY);

  // ---------- numbers ----------
  function hash(s){ let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed){ let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

  // ---------- the animals ----------
  // Looks are genes that zoo/sprites.js draws: body shape, ears, snout, tail, markings, extras, and colours as [hue, sat, light].
  // names: baby, awkward teen, grown-up. pre/suf make hybrid names (pre of one parent + suf of the other).
  const SPECIES = [
    { id: 'monkey', name: 'Spider monkey', names: ['Monkeybean', 'Gangleroo', 'Spider monkey'], pre: 'Mon', suf: 'onkey', likes: ['berries', 'fruit'],
      g: { body: 'stand', ears: 'round', snout: 'muzzle', tail: 'curl', mark: 'face', extra: 'none', fur: [28, 45, 42], belly: [32, 50, 72], dark: [20, 40, 22] }, home: 'Found up a lamp post, too small to climb down.' },
    { id: 'otter', name: 'Otter', names: ['Otterpup', 'Gawkotter', 'River otter'], pre: 'Ot', suf: 'otter', likes: ['fish', 'bugs'],
      g: { body: 'long', ears: 'tiny', snout: 'muzzle', tail: 'long', mark: 'belly', extra: 'whiskers', fur: [25, 40, 38], belly: [35, 45, 70], dark: [20, 30, 18] }, home: 'Floating on a leaf, looking for its mum.' },
    { id: 'hippo', name: 'Hippo', names: ['Hippobean', 'Chonkapotamus', 'Hippo'], pre: 'Hip', suf: 'ippo', likes: ['greens', 'fruit'],
      g: { body: 'round', ears: 'nub', snout: 'big', tail: 'stub', mark: 'cheeks', extra: 'nostrils', fur: [270, 18, 66], belly: [340, 50, 80], dark: [270, 20, 35] }, home: 'Stuck in the mud and very hungry.' },
    { id: 'duck', name: 'Duck', names: ['Ducky', 'Fluffquack', 'Duck'], pre: 'Duck', suf: 'uck', likes: ['bugs', 'greens'],
      g: { body: 'bird', ears: 'none', snout: 'bill', tail: 'feather', mark: 'none', extra: 'wings', fur: [50, 90, 64], belly: [48, 95, 80], dark: [30, 90, 50] }, home: 'Lost on its very first walk.' },
    { id: 'bear', name: 'Bear', names: ['Bear cub', 'Lumberling', 'Bear'], pre: 'Bear', suf: 'ear', likes: ['honey', 'fish', 'berries'],
      g: { body: 'stand', ears: 'round', snout: 'muzzle', tail: 'stub', mark: 'snout', extra: 'none', fur: [24, 38, 34], belly: [30, 40, 58], dark: [18, 35, 16] }, home: 'Looking for honey in a bin.' },
    { id: 'redpanda', name: 'Red panda', names: ['Red pandling', 'Scruffpanda', 'Red panda'], pre: 'Pan', suf: 'anda', likes: ['fruit', 'greens'],
      g: { body: 'stand', ears: 'point', snout: 'muzzle', tail: 'ringed', mark: 'mask', extra: 'none', fur: [14, 70, 46], belly: [10, 40, 18], dark: [10, 50, 14] }, home: 'Wrapped in its own tail, shivering.' },
    { id: 'penguin', name: 'Penguin', names: ['Penguling', 'Flappenstein', 'Penguin'], pre: 'Pen', suf: 'guin', likes: ['fish'],
      g: { body: 'bird', ears: 'none', snout: 'beak', tail: 'stub', mark: 'tux', extra: 'flippers', fur: [220, 20, 26], belly: [210, 20, 92], dark: [35, 95, 55] }, home: 'Waddled out of a delivery van by mistake.' },
    { id: 'fennec', name: 'Fennec fox', names: ['Fennec kit', 'Earsworth', 'Fennec fox'], pre: 'Fen', suf: 'ennec', likes: ['bugs', 'fruit'],
      g: { body: 'stand', ears: 'huge', snout: 'point', tail: 'fluff', mark: 'belly', extra: 'none', fur: [36, 60, 70], belly: [40, 50, 88], dark: [25, 40, 30] }, home: 'Hiding in a sandbox, ears first.' },
    { id: 'bunny', name: 'Bunny', names: ['Bunbun', 'Lankbunny', 'Rabbit'], pre: 'Bun', suf: 'unny', likes: ['greens'],
      g: { body: 'stand', ears: 'long', snout: 'tiny', tail: 'puff', mark: 'belly', extra: 'teeth', fur: [30, 20, 86], belly: [0, 0, 97], dark: [350, 30, 40] }, home: 'Under a hedge, nose twitching with worry.' },
    { id: 'hedgehog', name: 'Hedgehog', names: ['Hoglet', 'Spikeby', 'Hedgehog'], pre: 'Hedge', suf: 'hog', likes: ['bugs', 'fruit'],
      g: { body: 'round', ears: 'tiny', snout: 'point', tail: 'none', mark: 'face', extra: 'quills', fur: [28, 30, 40], belly: [35, 45, 78], dark: [20, 30, 14] }, home: 'Curled up in a garden glove.' },
    { id: 'koala', name: 'Koala', names: ['Joey', 'Gumbling', 'Koala'], pre: 'Ko', suf: 'ala', likes: ['greens'],
      g: { body: 'stand', ears: 'fluffy', snout: 'big', tail: 'none', mark: 'belly', extra: 'none', fur: [210, 8, 64], belly: [0, 0, 90], dark: [220, 15, 22] }, home: 'Clinging to a broom like it was a tree.' },
    { id: 'capybara', name: 'Capybara', names: ['Capybabe', 'Capysnoot', 'Capybara'], pre: 'Capy', suf: 'bara', likes: ['greens', 'fruit'],
      g: { body: 'round', ears: 'nub', snout: 'big', tail: 'none', mark: 'none', extra: 'none', fur: [28, 40, 46], belly: [30, 40, 58], dark: [22, 40, 22] }, home: 'Sitting calmly in a puddle. Very calmly.' },
    { id: 'axolotl', name: 'Axolotl', names: ['Axolittle', 'Gillbert', 'Axolotl'], pre: 'Axo', suf: 'lotl', likes: ['bugs', 'fish'],
      g: { body: 'long', ears: 'gills', snout: 'tiny', tail: 'long', mark: 'none', extra: 'none', fur: [340, 70, 82], belly: [345, 60, 90], dark: [330, 60, 50] }, home: 'Rescued from a fountain. It was smiling the whole time.' },
    { id: 'sloth', name: 'Sloth', names: ['Slothlet', 'Droopsy', 'Sloth'], pre: 'Slo', suf: 'oth', likes: ['greens', 'fruit'],
      g: { body: 'stand', ears: 'none', snout: 'tiny', tail: 'none', mark: 'mask', extra: 'claws', fur: [35, 25, 58], belly: [38, 30, 75], dark: [25, 30, 26] }, home: 'Hanging from a swing. Since Tuesday.' },
    { id: 'owl', name: 'Owl', names: ['Owlet', 'Hootenanny', 'Owl'], pre: 'Ow', suf: 'owl', likes: ['bugs'],
      g: { body: 'bird', ears: 'tufts', snout: 'beak', tail: 'feather', mark: 'face', extra: 'wings', fur: [30, 35, 52], belly: [38, 45, 82], dark: [40, 90, 55] }, home: 'Fell out of a nest during a storm.' },
    { id: 'seal', name: 'Seal pup', names: ['Pupkin', 'Blubberly', 'Seal'], pre: 'Se', suf: 'eal', likes: ['fish'],
      g: { body: 'round', ears: 'none', snout: 'muzzle', tail: 'flipper', mark: 'none', extra: 'whiskers', fur: [200, 15, 88], belly: [0, 0, 96], dark: [210, 20, 30] }, home: 'Washed up on the beach, blinking.' },
    { id: 'piglet', name: 'Piglet', names: ['Piglet', 'Snorkwell', 'Pig'], pre: 'Pig', suf: 'iggy', likes: ['fruit', 'greens', 'berries'],
      g: { body: 'round', ears: 'flop', snout: 'pig', tail: 'curl', mark: 'none', extra: 'none', fur: [350, 70, 84], belly: [350, 70, 90], dark: [345, 50, 52] }, home: 'Ran away from a petting farm to see the world.' },
    { id: 'lamb', name: 'Lamb', names: ['Lambkin', 'Woolywonk', 'Sheep'], pre: 'Lam', suf: 'amb', likes: ['greens'],
      g: { body: 'stand', ears: 'flop', snout: 'tiny', tail: 'puff', mark: 'wool', extra: 'none', fur: [40, 30, 94], belly: [30, 20, 60], dark: [20, 20, 25] }, home: 'Followed a cloud too far from home.' },
    { id: 'fawn', name: 'Fawn', names: ['Fawnlet', 'Wobblehoof', 'Deer'], pre: 'Fawn', suf: 'awn', likes: ['greens', 'berries'],
      g: { body: 'stand', ears: 'point', snout: 'point', tail: 'puff', mark: 'spots', extra: 'nubs', fur: [26, 55, 50], belly: [34, 50, 82], dark: [20, 40, 18] }, home: 'Wobbling on brand-new legs by the road.' },
    { id: 'elephant', name: 'Elephant', names: ['Ellie calf', 'Trunkle', 'Elephant'], pre: 'Ele', suf: 'phant', likes: ['fruit', 'greens'],
      g: { body: 'round', ears: 'big', snout: 'trunk', tail: 'stub', mark: 'none', extra: 'none', fur: [215, 12, 64], belly: [215, 12, 74], dark: [215, 15, 32] }, home: 'Too big for its blanket, too small for the world.' },
  ];
  const BY_SP = Object.fromEntries(SPECIES.map(s => [s.id, s]));
  const STARTERS = ['otter', 'monkey', 'hippo', 'duck', 'bear'];
  const STAGES = ['Baby', 'Teen', 'Grown-up'];

  const FOODS = [
    { id: 'milk', name: 'Warm milk', note: 'Every baby loves it.' },
    { id: 'berries', name: 'Berries' }, { id: 'fruit', name: 'Fruit' }, { id: 'greens', name: 'Greens' },
    { id: 'fish', name: 'Fish' }, { id: 'bugs', name: 'Crunchy bugs' }, { id: 'honey', name: 'Honey', note: 'A treat.' },
  ];
  const FOOD_IDS = new Set(FOODS.map(f => f.id));
  const WATER = new Set(['otter', 'duck', 'hippo', 'penguin', 'axolotl', 'seal', 'capybara']);

  // ---------- the house ----------
  // w, h: tiles it covers. wall: hangs on the wall (rows 0 and 1), else it stands on the floor (rows 2 to 8).
  // cozy: counts for the storm chapter. nest: where pairs make an egg.
  const ROOM = { w: 12, h: 9, wall: 2 };
  const DECOR = [
    { id: 'bed', name: 'Pet bed', price: 0, w: 1, h: 1, cozy: 1 },
    { id: 'basket', name: 'Snuggle basket', price: 20, w: 1, h: 1, cozy: 1 },
    { id: 'rug', name: 'Round rug', price: 25, w: 2, h: 2, cozy: 1 },
    { id: 'heartrug', name: 'Heart rug', price: 40, w: 2, h: 2, cozy: 1 },
    { id: 'blanket', name: 'Fluffy blanket', price: 30, w: 2, h: 1, cozy: 1 },
    { id: 'beanbag', name: 'Beanbag', price: 35, w: 1, h: 1, cozy: 1 },
    { id: 'sofa', name: 'Little sofa', price: 70, w: 2, h: 1, cozy: 1 },
    { id: 'lamp', name: 'Floor lamp', price: 30, w: 1, h: 1, cozy: 1 },
    { id: 'lantern', name: 'Paper lantern', price: 25, w: 1, h: 1, cozy: 1 },
    { id: 'fern', name: 'Fern', price: 15, w: 1, h: 1 },
    { id: 'monstera', name: 'Big leafy plant', price: 30, w: 1, h: 1 },
    { id: 'cactus', name: 'Tiny cactus', price: 10, w: 1, h: 1 },
    { id: 'ball', name: 'Bouncy ball', price: 10, w: 1, h: 1, toy: 1 },
    { id: 'yarn', name: 'Yarn ball', price: 10, w: 1, h: 1, toy: 1 },
    { id: 'slide', name: 'Little slide', price: 60, w: 2, h: 1, toy: 1 },
    { id: 'tub', name: 'Splash tub', price: 45, w: 2, h: 1, toy: 1 },
    { id: 'tank', name: 'Fish tank', price: 55, w: 2, h: 1 },
    { id: 'shelf', name: 'Bookshelf', price: 40, w: 2, h: 1 },
    { id: 'fireplace', name: 'Fireplace', price: 90, w: 2, h: 1, cozy: 1 },
    { id: 'fort', name: 'Blanket fort', price: 80, w: 2, h: 2, cozy: 1 },
    { id: 'nest', name: 'Love nest', price: 50, w: 2, h: 1, nest: 1 },
    { id: 'window', name: 'Window', price: 30, w: 2, h: 1, wall: 1 },
    { id: 'lights', name: 'String lights', price: 20, w: 3, h: 1, wall: 1, cozy: 1 },
    { id: 'frame', name: 'Picture frame', price: 15, w: 1, h: 1, wall: 1 },
    { id: 'clock', name: 'Wall clock', price: 20, w: 1, h: 1, wall: 1 },
    { id: 'garland', name: 'Leaf garland', price: 15, w: 2, h: 1, wall: 1 },
  ];
  const BY_DECOR = Object.fromEntries(DECOR.map(d => [d.id, d]));
  const WALLS = [
    { id: 'cream', name: 'Cream stripes', price: 0 }, { id: 'mint', name: 'Mint dots', price: 30 }, { id: 'peach', name: 'Peach hearts', price: 30 },
    { id: 'sky', name: 'Sky clouds', price: 40 }, { id: 'lilac', name: 'Lilac stars', price: 40 }, { id: 'wood', name: 'Log cabin', price: 50 },
  ];
  const FLOORS = [
    { id: 'oak', name: 'Oak boards', price: 0 }, { id: 'checker', name: 'Checker tiles', price: 30 }, { id: 'moss', name: 'Moss carpet', price: 35 },
    { id: 'rose', name: 'Rose carpet', price: 35 }, { id: 'stone', name: 'Garden stone', price: 40 },
  ];

  // ---------- rules of care ----------
  const MAX_ANIMALS = 20, MAX_DECOR = 80, NAME_MAX = 16;
  const DECAY = { food: 3.5, joy: 3, clean: 2.5 };        // per hour: a full animal is hungry after about a day
  const GROW = [{ xp: 30, age: DAY }, { xp: 80, age: 3 * DAY }]; // baby -> teen, teen -> grown-up
  const PAIR_REST = 3 * DAY, EGG_TIME = 4 * HOUR, CUDDLE_REST = HOUR;

  // a fresh animal; v: a small colour shift so no two look exactly the same
  function makeAnimal(state, genes, opts){
    const id = state.nextId++;
    return Object.assign({ id, sp: genes.sp, genes, name: '', stage: 0, born: opts.at, xp: 0,
      food: 60, joy: 60, clean: 60, health: 100, sick: false, where: 'yard', cuddled: 0, paired: 0, parents: [], alive: true }, opts.extra || {});
  }
  function speciesGenes(sp, seed){
    const s = BY_SP[sp], r = rng(seed), shift = c => [(c[0] + Math.round((r() - 0.5) * 12) + 360) % 360, clamp(c[1] + Math.round((r() - 0.5) * 10), 0, 100), clamp(c[2] + Math.round((r() - 0.5) * 6), 6, 97)];
    return Object.assign({}, s.g, { sp, kind: [sp], pre: s.pre, suf: s.suf, fur: shift(s.g.fur), belly: shift(s.g.belly), dark: s.g.dark.slice() });
  }
  // a hybrid: each part comes from one parent or the other; the coat may be a blend of both
  const PARTS = ['body', 'ears', 'snout', 'tail', 'mark', 'extra'];
  function hybridGenes(a, b, seed){
    const r = rng(seed), g = {};
    for (const k of PARTS) g[k] = r() < 0.5 ? a[k] : b[k];
    const mix = (x, y, t) => { let dh = ((y[0] - x[0] + 540) % 360) - 180; return [Math.round((x[0] + dh * t + 360) % 360), Math.round(x[1] + (y[1] - x[1]) * t), Math.round(x[2] + (y[2] - x[2]) * t)]; };
    const furFrom = r() < 0.5 ? [a, b] : [b, a];
    g.fur = r() < 0.4 ? mix(a.fur, b.fur, 0.5) : furFrom[0].fur.slice();
    g.belly = furFrom[1].belly.slice();
    g.dark = mix(a.dark, b.dark, 0.5);
    const first = r() < 0.5 ? [a, b] : [b, a];
    g.pre = first[0].pre; g.suf = first[1].suf;
    g.kind = [...new Set([...(a.kind || [a.sp]), ...(b.kind || [b.sp])])].slice(0, 6);
    g.sp = g.kind.length > 1 ? 'hybrid' : g.kind[0];
    // a mark or extra from neither parent, now and then: a surprise
    if (r() < 0.2) g.mark = pick(r, ['spots', 'stripes', 'stars', 'hearts']);
    return g;
  }
  function hybridName(g){
    if (g.sp !== 'hybrid') return BY_SP[g.sp].names[2];
    const pre = g.pre, suf = g.suf;
    // skip a doubled letter where the two halves meet: Hip + ippo -> Hippo, not Hipippo
    let out = pre + suf;
    for (let k = Math.min(pre.length, suf.length); k >= 1; k--) if (pre.slice(-k).toLowerCase() === suf.slice(0, k).toLowerCase()){ out = pre + suf.slice(k); break; }
    return out.charAt(0).toUpperCase() + out.slice(1).toLowerCase();
  }
  // what to call this animal's kind at its stage
  function kindName(a){
    if (a.genes.sp === 'hybrid'){ const n = hybridName(a.genes); return a.stage === 0 ? 'Baby ' + n.toLowerCase() : a.stage === 1 ? 'Teen ' + n.toLowerCase() : n; }
    return BY_SP[a.genes.sp].names[a.stage];
  }
  const likesOf = a => { const out = new Set(['milk']); for (const k of a.genes.kind || [a.sp]) for (const f of (BY_SP[k] ? BY_SP[k].likes : [])) out.add(f); if (a.stage > 0) out.delete('milk'); return out; };
  const lovesWater = a => (a.genes.kind || [a.sp]).some(k => WATER.has(k));

  // ---------- a new zoo ----------
  function newState(at, keeper){
    const s = { v: 1, created: at, last: at, keeper: String(keeper || '').slice(0, 24), hearts: 40, nextId: 1, animals: [], eggs: [], memorial: [], homes: [],
      decor: { owned: { bed: 1 }, placed: [], wall: 'cream', floor: 'oak', walls: ['cream'], floors: ['oak'] },
      story: { arc: 0, step: 0, done: [], base: {}, seen: {} }, stats: {}, gift: -1, streak: 0, rescue: { day: -1, taken: [] }, events: [], log: [] };
    // the five from the opening: each needs something different, as in the film
    const need = { otter: { food: 30 }, monkey: { sick: true, health: 80 }, hippo: { food: 22, joy: 45 }, duck: { clean: 22 }, bear: { joy: 18 } };
    for (const sp of STARTERS) s.animals.push(makeAnimal(s, speciesGenes(sp, 'start:' + sp + ':' + at), { at, extra: need[sp] }));
    s.story.base = Object.assign({}, s.stats);
    return s;
  }

  // ---------- time passing ----------
  // Steps the zoo from s.last to `at`, an hour at a time, so getting sick and growing up happen in order.
  function tick(s, at){
    const span = Math.min(at - s.last, 14 * DAY);
    if (!(span > 0)){ s.last = Math.max(s.last, at); return s; }
    let t = at - span;
    while (t < at){
      const dt = Math.min(HOUR, at - t), h = dt / HOUR;
      t += dt;
      for (const a of s.animals){
        if (!a.alive) continue;
        const moody = a.stage === 1 ? 1.3 : 1; // teens: moody
        a.food = clamp(a.food - DECAY.food * h, 0, 100);
        a.joy = clamp(a.joy - DECAY.joy * h * moody * (a.sick ? 1.5 : 1), 0, 100);
        a.clean = clamp(a.clean - DECAY.clean * h, 0, 100);
        // a dirty animal can catch a cold: the chance is the same on the server and in the tests
        if (!a.sick && a.clean < 25 && dt === HOUR && rng('sick:' + a.id + ':' + Math.floor(t / HOUR))() < 0.04) a.sick = true;
        // neglect hurts slowly: a well-fed animal left alone lasts about two days, so a missed day is a scare, not a loss
        const hurt = (a.food < 10 ? 2 : 0) + (a.clean < 10 ? 1 : 0) + (a.sick ? 1 : 0) + (a.joy < 5 ? 0.5 : 0);
        a.health = clamp(a.health + (hurt ? -hurt : 2) * h, 0, 100);
        if (a.health <= 0) farewell(s, a, t);
      }
      for (const e of s.eggs.slice()) if (e.hatch <= t) hatch(s, e, t);
    }
    s.last = at;
    for (const a of s.animals) if (a.alive) grow(s, a, at);
    return s;
  }
  function farewell(s, a, at){
    a.alive = false;
    s.animals = s.animals.filter(x => x !== a);
    s.memorial.push({ name: a.name || kindName(a), kind: kindName(a), genes: a.genes, stage: a.stage, at });
    if (s.memorial.length > 60) s.memorial.shift();
    event(s, { k: 'farewell', name: a.name || kindName(a), genes: a.genes, stage: a.stage });
  }
  function hatch(s, e, at){
    s.eggs = s.eggs.filter(x => x !== e);
    if (living(s) >= MAX_ANIMALS + 2) return; // a full zoo still takes its own babies, up to two over
    const a = makeAnimal(s, e.genes, { at, extra: { parents: e.parents, where: 'house', food: 70, joy: 80, clean: 80 } });
    s.animals.push(a);
    count(s, 'hatch'); if (e.genes.sp === 'hybrid') count(s, 'hybrid');
    event(s, { k: 'hatch', id: a.id, genes: a.genes, kind: kindName(a) });
  }
  // growing up needs care (xp), time and a happy, healthy animal
  function grow(s, a, at){
    if (a.stage >= 2) return;
    const need = GROW[a.stage];
    if (a.xp >= need.xp && at - a.born >= need.age && a.health >= 50 && a.joy >= 40){
      const from = kindName(a);
      a.stage++;
      s.hearts += 20;
      count(s, 'grow'); count(s, 'grow' + a.stage);
      event(s, { k: 'grow', id: a.id, stage: a.stage, from, to: kindName(a), genes: a.genes, name: a.name });
    }
  }
  const living = s => s.animals.filter(a => a.alive).length;
  function event(s, e){ s.events.push(e); if (s.events.length > 20) s.events.shift(); }
  function count(s, k, n = 1){ s.stats[k] = (s.stats[k] || 0) + n; }

  // ---------- the rescue board ----------
  // Each site day, two animals somewhere need a home. The same day shows the same two to everyone who looks.
  function rescueBoard(s, at){
    const d = dayOf(at), r = rng('rescue:' + d + ':' + s.created);
    const pool = SPECIES.map(x => x.id).filter(id => !STARTERS.includes(id) || d % 3 === 0);
    const out = [];
    while (out.length < 2){
      const sp = pick(r, pool);
      if (out.some(x => x.sp === sp)) continue;
      const trouble = pick(r, [{ food: 20, need: 'very hungry' }, { sick: true, health: 75, need: 'has a cold' }, { clean: 15, need: 'covered in mud' }, { joy: 20, need: 'lonely' }]);
      out.push({ id: d * 10 + out.length, sp, name: BY_SP[sp].names[0], story: BY_SP[sp].home, need: trouble.need, trouble, taken: s.rescue.day === d && s.rescue.taken.includes(d * 10 + out.length) });
    }
    return out;
  }

  // ---------- the story ----------
  // Guided chapters beside free play. A step is a count of something done since the step began (do), or a state to reach.
  const ARCS = [
    { id: 'home', name: 'A Home for Everyone', intro: 'opening', steps: [
      { text: 'Give the baby otter a name.', do: 'name', sp: 'otter' },
      { text: 'Feed the hungry baby hippo.', do: 'feed', sp: 'hippo' },
      { text: 'Give the poorly monkey its medicine.', do: 'medicine', sp: 'monkey' },
      { text: 'Give the muddy duckling a bath.', do: 'bathe', sp: 'duck' },
      { text: 'Cuddle the lonely bear cub.', do: 'cuddle', sp: 'bear' },
      { text: 'Go inside and put the pet bed down.', has: 'decor', item: 'bed' },
    ], end: { title: 'The zoo is open!', text: 'Five little lives, one big promise. Every day, someone new will need you.', hearts: 50 } },
    { id: 'rescue', name: 'Someone New', steps: [
      { text: 'Open the rescue board and welcome a new baby.', do: 'adopt' },
      { text: 'Feed the newcomer its favourite food.', do: 'favourite' },
      { text: 'Play with any three animals.', do: 'play', n: 3 },
    ], end: { title: 'Room for one more', text: 'There is always room for one more. That is the whole idea.', hearts: 40 } },
    { id: 'teen', name: 'Growing Pains', steps: [
      { text: 'Care for your babies until one grows into a teen.', has: 'stage', stage: 1 },
      { text: 'Teens are moody. Play with a teen three times.', do: 'play', teen: 1, n: 3 },
      { text: 'Help a teen grow all the way up.', has: 'stage', stage: 2 },
    ], end: { title: 'All grown up', text: 'The awkward phase is over. It was a lot. Everyone survived.', hearts: 60 } },
    { id: 'nest', name: 'Two Hearts, One Nest', steps: [
      { text: 'Raise a second animal to grown-up.', has: 'grownups', n: 2 },
      { text: 'Buy a love nest and put it in the house.', has: 'decor', item: 'nest' },
      { text: 'Pair two grown-ups. They can be different kinds!', do: 'pair' },
      { text: 'Wait for the egg to hatch.', do: 'hatch' },
    ], end: { title: 'A brand new kind of animal', text: 'Nobody has ever seen one of these before. Nobody but you.', hearts: 80 } },
    { id: 'storm', name: 'The Big Storm', steps: [
      { text: 'A storm is coming. Make the house cozy: four cozy things.', has: 'cozy', n: 4 },
      { text: 'Bring at least six animals inside.', has: 'inside', n: 6 },
      { text: 'Get everyone fed, clean and happy at the same time.', has: 'allwell' },
    ], end: { title: 'Safe and warm', text: 'The wind howled all night. Inside, nobody even noticed.', hearts: 80 } },
    { id: 'forever', name: 'Forever Homes', steps: [
      { text: 'Save up 300 hearts.', has: 'hearts', n: 300 },
      { text: 'Find a grown-up a forever home.', do: 'rehome' },
      { text: 'Welcome three more babies from the rescue board.', do: 'adopt', n: 3 },
    ], end: { title: 'The heart of the zoo', text: 'Some stay, some go on to new homes. All of them were loved here first.', hearts: 100 } },
  ];
  function stepDone(s, st){
    const delta = k => (s.stats[k] || 0) - (s.story.base[k] || 0);
    if (st.do){
      const k = st.do + (st.sp ? ':' + st.sp : '') + (st.teen ? ':teen' : '');
      return delta(k) >= (st.n || 1);
    }
    const alive = s.animals.filter(a => a.alive);
    switch (st.has){
      case 'decor': return s.decor.placed.some(p => p.item === st.item);
      case 'stage': return alive.some(a => a.stage >= st.stage);
      case 'grownups': return alive.filter(a => a.stage === 2).length >= st.n;
      case 'cozy': return s.decor.placed.filter(p => BY_DECOR[p.item] && BY_DECOR[p.item].cozy).length >= st.n;
      case 'inside': return alive.filter(a => a.where === 'house').length >= st.n;
      case 'allwell': return alive.length >= 3 && alive.every(a => a.food >= 60 && a.clean >= 60 && a.joy >= 60 && !a.sick);
      case 'hearts': return s.hearts >= st.n;
    }
    return false;
  }
  function advance(s){
    for (let guard = 0; guard < 20; guard++){
      const arc = ARCS[s.story.arc];
      if (!arc) return;
      const st = arc.steps[s.story.step];
      if (!st){
        s.story.done.push(arc.id); s.hearts += arc.end.hearts;
        event(s, { k: 'arc', arc: arc.id, title: arc.end.title, text: arc.end.text });
        s.story.arc++; s.story.step = 0; s.story.base = Object.assign({}, s.stats);
        continue;
      }
      if (!stepDone(s, st)) return;
      s.story.step++; s.story.base = Object.assign({}, s.stats);
    }
  }
  function storyView(s){
    const arc = ARCS[s.story.arc];
    return { arc: arc ? arc.id : null, name: arc ? arc.name : 'Free roam', chapter: s.story.arc + 1, chapters: ARCS.length, step: s.story.step,
      steps: arc ? arc.steps.map(x => x.text) : [], done: s.story.done.slice(), finished: !arc };
  }

  // ---------- what the keeper does ----------
  const fail = error => ({ ok: false, error });
  const okay = (extra) => Object.assign({ ok: true }, extra);
  function animal(s, id){ return s.animals.find(a => a.alive && a.id === id); }
  function care(s, a, kind, xp, hearts = 1){
    a.xp += xp; s.hearts += hearts;
    count(s, kind); count(s, kind + ':' + a.sp); for (const k of a.genes.kind || []) if (k !== a.sp) count(s, kind + ':' + k);
    if (a.stage === 1) count(s, kind + ':teen');
  }
  const cleanName = n => String(n).replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

  // a: {type, ...}. Returns {ok} or {ok:false, error}; changes s in place only when ok.
  function act(s, a, at, opts = {}){
    if (!a || typeof a.type !== 'string') return fail('That did not make sense.');
    tick(s, at);
    const res = apply(s, a, at, opts);
    if (res.ok){ advance(s); for (const x of s.animals) if (x.alive) grow(s, x, at); advance(s); }
    return res;
  }
  function apply(s, a, at, opts){
    const one = () => isInt(a.id, 1, 1e9) ? animal(s, a.id) : null;
    switch (a.type){
      case 'feed': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (typeof a.food !== 'string' || !FOOD_IDS.has(a.food)) return fail('That is not a food we have.');
        if (x.food >= 95) return fail((x.name || 'They') + ' is full!');
        const loves = likesOf(x).has(a.food);
        if (a.food === 'milk' && x.stage > 0) return fail('Milk is for babies. Try something crunchier.');
        x.food = clamp(x.food + (loves ? 40 : 18), 0, 100);
        x.joy = clamp(x.joy + (loves ? 10 : -4), 0, 100);
        if (a.food === 'honey') x.joy = clamp(x.joy + 8, 0, 100);
        care(s, x, 'feed', loves ? 3 : 1);
        if (loves && a.food !== 'milk') count(s, 'favourite');
        return okay({ said: loves ? 'yum' : 'meh' });
      }
      case 'play': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (x.joy >= 95) return fail((x.name || 'They') + ' is all played out. Try a cuddle.');
        if (x.food < 10) return fail('Too hungry to play. Food first!');
        x.joy = clamp(x.joy + 30, 0, 100); x.clean = clamp(x.clean - 6, 0, 100); x.food = clamp(x.food - 4, 0, 100);
        care(s, x, 'play', 3);
        return okay({ said: 'play' });
      }
      case 'bathe': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (x.clean >= 95) return fail('Already squeaky clean.');
        x.clean = 100; x.joy = clamp(x.joy + (lovesWater(x) ? 15 : -2), 0, 100);
        care(s, x, 'bathe', 2);
        return okay({ said: lovesWater(x) ? 'splash' : 'shiver' });
      }
      case 'medicine': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (!x.sick && x.health >= 90) return fail((x.name || 'They') + ' is not poorly. No medicine needed.');
        x.sick = false; x.health = clamp(x.health + 25, 0, 100); x.joy = clamp(x.joy - 3, 0, 100);
        care(s, x, 'medicine', 4);
        return okay({ said: 'better' });
      }
      case 'cuddle': {
        const x = one(); if (!x) return fail('That animal is not here.');
        x.joy = clamp(x.joy + 14, 0, 100);
        const counts = at - (x.cuddled || 0) >= CUDDLE_REST;
        if (counts){ x.cuddled = at; care(s, x, 'cuddle', 1); }
        return okay({ said: 'love' });
      }
      case 'name': {
        const x = one(); if (!x) return fail('That animal is not here.');
        const n = typeof a.name === 'string' ? cleanName(a.name) : '';
        if (!n) return fail('A name needs at least one letter.');
        const first = !x.name; x.name = n;
        if (first){ count(s, 'name'); count(s, 'name:' + x.sp); for (const k of x.genes.kind || []) if (k !== x.sp) count(s, 'name:' + k); }
        return okay();
      }
      case 'move': { // inside or out in the yard
        const x = one(); if (!x) return fail('That animal is not here.');
        if (a.where !== 'yard' && a.where !== 'house') return fail('There is no such place.');
        x.where = a.where; return okay();
      }
      case 'adopt': {
        const board = rescueBoard(s, at), r = board.find(b => b.id === a.rescue);
        if (!r) return fail('That animal has already found a home.');
        if (r.taken) return fail('You already welcomed that one today.');
        if (living(s) >= MAX_ANIMALS) return fail('The zoo is full. A grown-up could go to a forever home to make room.');
        const d = dayOf(at);
        if (s.rescue.day !== d){ s.rescue.day = d; s.rescue.taken = []; }
        s.rescue.taken.push(r.id);
        const t = Object.assign({}, r.trouble); delete t.need;
        const x = makeAnimal(s, speciesGenes(r.sp, 'rescue:' + r.id + ':' + s.created), { at, extra: t });
        s.animals.push(x); s.hearts += 5;
        count(s, 'adopt'); count(s, 'adopt:' + r.sp);
        event(s, { k: 'arrive', id: x.id, kind: kindName(x), genes: x.genes, need: r.need });
        return okay({ id: x.id });
      }
      case 'pair': {
        const x = isInt(a.a, 1, 1e9) && animal(s, a.a), y = isInt(a.b, 1, 1e9) && animal(s, a.b);
        if (!x || !y || x === y) return fail('Pick two different grown-ups.');
        if (x.stage < 2 || y.stage < 2) return fail('Only grown-ups can pair up.');
        if (!s.decor.placed.some(p => p.item === 'nest')) return fail('They need a love nest in the house first.');
        for (const z of [x, y]){
          if (at - (z.paired || -1e15) < PAIR_REST) return fail((z.name || kindName(z)) + ' needs a few days of rest first.');
          if (z.health < 50 || z.joy < 50) return fail((z.name || kindName(z)) + ' is not feeling up to it. Some care first.');
        }
        if (s.eggs.length >= 3) return fail('The nest already has three eggs in it.');
        x.paired = y.paired = at;
        const genes = hybridGenes(x.genes, y.genes, 'egg:' + x.id + ':' + y.id + ':' + at);
        s.eggs.push({ id: s.nextId++, genes, parents: [x.id, y.id], laid: at, hatch: at + EGG_TIME });
        count(s, 'pair');
        event(s, { k: 'egg', parents: [x.name || kindName(x), y.name || kindName(y)] });
        return okay();
      }
      case 'rehome': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (x.stage < 2) return fail('Only grown-ups are ready for a forever home.');
        if (x.health < 60 || x.joy < 60) return fail('Help them feel their best before they go.');
        s.animals = s.animals.filter(z => z !== x);
        s.homes.push({ name: x.name || kindName(x), kind: kindName(x), genes: x.genes, at }); if (s.homes.length > 60) s.homes.shift();
        s.hearts += 40; count(s, 'rehome');
        event(s, { k: 'rehome', name: x.name || kindName(x), genes: x.genes });
        return okay();
      }
      case 'buy': {
        const d = BY_DECOR[a.item], w = WALLS.find(x => x.id === a.item), f = FLOORS.find(x => x.id === a.item);
        const it = d || w || f; if (!it || typeof a.item !== 'string') return fail('The shop does not have that.');
        if (w && s.decor.walls.includes(w.id) || f && s.decor.floors.includes(f.id)) return fail('You already have that.');
        if (s.hearts < it.price) return fail('That needs ' + it.price + ' hearts.');
        const owned = Object.values(s.decor.owned).reduce((x, y) => x + y, 0);
        if (d && owned >= MAX_DECOR) return fail('The storeroom is full.');
        s.hearts -= it.price;
        if (d) s.decor.owned[d.id] = (s.decor.owned[d.id] || 0) + 1; else if (w) s.decor.walls.push(w.id); else s.decor.floors.push(f.id);
        count(s, 'buy');
        return okay();
      }
      case 'place': {
        const d = typeof a.item === 'string' && BY_DECOR[a.item]; if (!d) return fail('There is no such thing.');
        if (!isInt(a.x, 0, ROOM.w - 1) || !isInt(a.y, 0, ROOM.h - 1)) return fail('That spot is outside the room.');
        const free = (s.decor.owned[d.id] || 0) - s.decor.placed.filter(p => p.item === d.id).length;
        if (free <= 0) return fail('You need to buy another one first.');
        if (!fits(s, d, a.x, a.y, -1)) return fail(d.wall ? 'That goes on the wall, in a clear spot.' : 'That does not fit there.');
        s.decor.placed.push({ uid: s.nextId++, item: d.id, x: a.x, y: a.y });
        count(s, 'place');
        return okay();
      }
      case 'shift': { // move a placed thing
        const p = s.decor.placed.find(q => q.uid === a.uid); if (!p) return fail('That is not in the room.');
        if (!isInt(a.x, 0, ROOM.w - 1) || !isInt(a.y, 0, ROOM.h - 1)) return fail('That spot is outside the room.');
        if (!fits(s, BY_DECOR[p.item], a.x, a.y, p.uid)) return fail('That does not fit there.');
        p.x = a.x; p.y = a.y; return okay();
      }
      case 'stow': {
        const p = s.decor.placed.find(q => q.uid === a.uid); if (!p) return fail('That is not in the room.');
        s.decor.placed = s.decor.placed.filter(q => q !== p); return okay();
      }
      case 'wall': if (!s.decor.walls.includes(a.id)) return fail('Buy that wallpaper first.'); s.decor.wall = a.id; return okay();
      case 'floor': if (!s.decor.floors.includes(a.id)) return fail('Buy that floor first.'); s.decor.floor = a.id; return okay();
      case 'gift': {
        const d = dayOf(at);
        if (s.gift === d) return fail('Today\u2019s gift is already open. See you tomorrow!');
        s.streak = s.gift === d - 1 ? s.streak + 1 : 1; s.gift = d;
        const n = 15 + Math.min(s.streak, 7) * 5; s.hearts += n;
        count(s, 'gift');
        return okay({ hearts: n, streak: s.streak });
      }
      case 'seen': { // the page has shown these events (cutscenes): clear them
        s.events = []; if (typeof a.scene === 'string' && /^[a-z]{1,20}$/.test(a.scene)) s.story.seen[a.scene] = true;
        return okay();
      }
      case 'skip': { // the admin's test button: as if `hours` had passed
        if (!opts.admin) return fail('That did not make sense.');
        if (!isInt(a.hours, 1, 72)) return fail('Between 1 and 72 hours.');
        const dt = a.hours * HOUR;
        // move everything back in time instead of forward, then tick to now
        s.last -= dt;
        for (const x of s.animals){ x.born -= dt; if (x.cuddled) x.cuddled -= dt; if (x.paired) x.paired -= dt; }
        for (const e of s.eggs){ e.hatch -= dt; e.laid -= dt; }
        tick(s, at);
        return okay();
      }
    }
    return fail('That did not make sense.');
  }
  function covers(d, x, y){ const out = []; for (let i = 0; i < d.w; i++) for (let j = 0; j < d.h; j++) out.push((x + i) + ',' + (y + j)); return out; }
  function fits(s, d, x, y, skip){
    if (x + d.w > ROOM.w || y + d.h > ROOM.h) return false;
    if (d.wall ? y + d.h > ROOM.wall : y < ROOM.wall) return false;
    const used = new Set();
    for (const p of s.decor.placed) if (p.uid !== skip) for (const k of covers(BY_DECOR[p.item], p.x, p.y)) used.add(k);
    return covers(d, x, y).every(k => !used.has(k));
  }

  // a sad or happy face for an animal, worst need first
  function mood(a){
    if (a.sick) return 'sick';
    if (a.health < 35) return 'wilting';
    if (a.food < 25) return 'hungry';
    if (a.clean < 25) return 'dirty';
    if (a.joy < 25) return a.stage === 1 ? 'sulky' : 'sad';
    if (a.food > 70 && a.joy > 70 && a.clean > 70) return 'happy';
    return 'ok';
  }
  // a light check of a saved zoo read back from the database: wrong shapes start over rather than break the page
  function valid(s){ return s && s.v === 1 && Array.isArray(s.animals) && s.decor && Array.isArray(s.decor.placed) && s.story && s.stats; }

  return { HOUR, DAY, dayOf, rng, hash, SPECIES, BY_SP, STARTERS, STAGES, FOODS, DECOR, BY_DECOR, WALLS, FLOORS, ROOM, ARCS, GROW, EGG_TIME, PAIR_REST, MAX_ANIMALS,
    newState, tick, act, rescueBoard, storyView, kindName, hybridName, hybridGenes, speciesGenes, likesOf, mood, fits, valid, stepDone };
});
