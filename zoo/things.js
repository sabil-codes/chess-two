// Things to spend hearts on, and the vet: the keeper's wardrobe, what the animals can wear, the pantry with its recipes,
// and the vet corner's gentle illnesses and cures. Lists and rules only, part of zoo/sim.js, which calls in here:
//   upgrade(s) and settle(s) when time passes, hunger and guarded inside an hour, act(...) for every 'things-' action.
// The server checks every purchase and every use. Pure like sim.js: no DOM, no clock, no Math.random.
// New save fields, all made by upgrade: s.things {have, on, acc, goods, recipes, dishes}; on an animal: genes.wear
// (goods and learn cost nothing any more: the pantry is everybody's. What was once paid for them comes back, zoo/share.js)
// {head, neck, face, patch} (in the genes so every picture of it shows them; children never inherit it), ill (which
// illness, only while sick), snug and guard (times: slower hunger until, no colds until), exam (time of the last check-up).
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooThings = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR;
  const by = list => Object.assign(Object.create(null), Object.fromEntries(list.map(x => [x.id, x])));

  // ---------- the keeper's wardrobe ----------
  // price: hearts. need: earned instead of bought, once the count in s.stats is reached.
  const CLOTHES = [
    { id: 'shell', slot: 'jacket', name: 'Teal shell jacket', price: 0, note: 'The one from the very first night.' },
    { id: 'blossom', slot: 'jacket', name: 'Blossom jacket', price: 40, note: 'For spring. Petals included.' },
    { id: 'linen', slot: 'jacket', name: 'Sunny stripes', price: 40, note: 'For summer. Light as lemonade.' },
    { id: 'flannel', slot: 'jacket', name: 'Harvest flannel', price: 50, note: 'For autumn. Smells of leaves.' },
    { id: 'parka', slot: 'jacket', name: 'Snowy-day parka', price: 70, note: 'For winter. The collar is a hug.' },
    { id: 'raincoat', slot: 'jacket', name: 'Yellow raincoat', price: 45, note: 'Ducks approve.' },
    { id: 'vetcoat', slot: 'jacket', name: 'Little vet coat', price: 0, need: { stat: 'cured', n: 5, text: 'Find the right cure five times' }, note: 'With a pocket for biscuits.' },
    { id: 'stars', slot: 'jacket', name: 'Starry cardigan', price: 0, need: { stat: 'grow2', n: 3, text: 'Raise three grown-ups' }, note: 'Knitted from one whole evening.' },
    { id: 'burnous', slot: 'jacket', name: 'Wool burnous', price: 45, note: 'A cloak with a hood. Woven by hand, and room for a duckling.' },
    { id: 'taqendurt', slot: 'jacket', name: 'Kabyle dress', price: 45, note: 'Yellow like broom in May, with bands in every colour.' },
    { id: 'karakou', slot: 'jacket', name: 'Karakou from Algiers', price: 60, note: 'Velvet and gold thread. For weddings, and for Tuesdays.' },
    { id: 'maillot', slot: 'jacket', name: 'Football shirt', price: 25, note: 'Green and white. For the game in the street.' },
    { id: 'beanie', slot: 'hat', name: 'Coral beanie', price: 25, note: 'Matches the trail shoes.' },
    { id: 'sunhat', slot: 'hat', name: 'Straw sun hat', price: 35, note: 'Shade for one. Two, if one is a duckling.' },
    { id: 'rainhat', slot: 'hat', name: 'Rain hat', price: 25, note: 'Drip, drip, not on you.' },
    { id: 'bobble', slot: 'hat', name: 'Bobble hat', price: 35, note: 'The bobble is not a toy. They all think it is.' },
    { id: 'muffs', slot: 'hat', name: 'Fluffy earmuffs', price: 30, note: 'For loud mornings.' },
    { id: 'daisies', slot: 'hat', name: 'Daisy crown', price: 0, need: { stat: 'adopt', n: 8, text: 'Welcome eight rescues' }, note: 'Made by many small paws.' },
    { id: 'chef', slot: 'hat', name: 'Baker\u2019s hat', price: 0, need: { stat: 'cook', n: 10, text: 'Cook ten times' }, note: 'Tall enough to hide a biscuit.' },
    { id: 'cheche', slot: 'hat', name: 'Indigo ch\u00e8che', price: 30, note: 'Five metres of cotton against the sand. It takes practice.' },
    { id: 'amendil', slot: 'hat', name: 'Amendil headscarf', price: 25, note: 'A flowered scarf from the mountains, tied at the back.' },
    { id: 'trail', slot: 'shoes', name: 'Trail shoes', price: 0, note: 'They know every path here.' },
    { id: 'rainboots', slot: 'shoes', name: 'Red rain boots', price: 30, note: 'Puddles are now a plan.' },
    { id: 'snowboots', slot: 'shoes', name: 'Snow boots', price: 35, note: 'Warm to the last toe.' },
    { id: 'clogs', slot: 'shoes', name: 'Garden clogs', price: 20, note: 'Clip, clop.' },
    { id: 'belgha', slot: 'shoes', name: 'Yellow belgha', price: 20, note: 'Soft leather, no laces, no hurry.' },
  ];
  const BY_CLOTHES = by(CLOTHES), KEEPER_SLOTS = ['jacket', 'hat', 'shoes'], PLAIN = { jacket: 'shell', hat: null, shoes: 'trail' };

  // ---------- what the animals can wear ----------
  const EXTRAS = [
    { id: 'bow', slot: 'head', name: 'Pink bow', price: 15 }, { id: 'bluebow', slot: 'head', name: 'Blue bow', price: 15 },
    { id: 'party', slot: 'head', name: 'Party hat', price: 20 }, { id: 'cap', slot: 'head', name: 'Tiny beanie', price: 25 },
    { id: 'straw', slot: 'head', name: 'Little sun hat', price: 25 }, { id: 'flowers', slot: 'head', name: 'Flower crown', price: 30 },
    { id: 'tophat', slot: 'head', name: 'Top hat', price: 40 }, { id: 'gold', slot: 'head', name: 'Golden crown', price: 80 },
    { id: 'scarf', slot: 'neck', name: 'Red scarf', price: 20 }, { id: 'stripy', slot: 'neck', name: 'Stripy scarf', price: 25 },
    { id: 'bowtie', slot: 'neck', name: 'Bow tie', price: 20 }, { id: 'bell', slot: 'neck', name: 'Bell collar', price: 20 },
    { id: 'garland', slot: 'neck', name: 'Daisy chain', price: 30 },
    { id: 'specs', slot: 'face', name: 'Round glasses', price: 25 }, { id: 'shades', slot: 'face', name: 'Sunglasses', price: 30 },
    { id: 'hearts', slot: 'face', name: 'Heart glasses', price: 35 },
    { id: 'chechia', slot: 'head', name: 'Red chechia', price: 20 }, { id: 'jasminechain', slot: 'neck', name: 'Jasmine garland', price: 15 },
    { id: 'brooch', slot: 'neck', name: 'Silver brooch', price: 30 }, { id: 'kerchief', slot: 'neck', name: 'Flowered kerchief', price: 15 },
  ];
  const BY_EXTRA = by(EXTRAS), SLOTS = ['head', 'neck', 'face'], MAX_EACH = 20;

  // ---------- the pantry ----------
  // The common pantry (the owner, Dec 29): staples are everybody's and never run out, and recipes are asked for, not paid for. was: what each
  // cost up to 4.30, so that zoo/share.js can give it back, once. goods in a save are what stood on her own shelf then: they are used up first.
  const GOODS = [
    { id: 'oats', name: 'Oats', price: 0, was: 3 }, { id: 'flour', name: 'Flour', price: 0, was: 3 }, { id: 'sugar', name: 'Sugar', price: 0, was: 3 },
    { id: 'butter', name: 'Butter', price: 0, was: 4 }, { id: 'cream', name: 'Cream', price: 0, was: 4 }, { id: 'semolina', name: 'Semolina', price: 0, was: 0 },
  ];
  const BY_GOOD = by(GOODS), MAX_GOODS = 50, MAX_DISH = 40, PORTIONS = 4;
  // tastes: whoever likes one of these foods loves the dish. all: everybody does. by: who tells her how, when she asks (days-words.js spells the names).
  const RECIPES = [
    { id: 'porridge', name: 'Berry porridge', price: 0, was: 0, uses: { oats: 2 }, fresh: 'berries', tastes: ['berries'], note: 'Warm, purple, and gone in a minute.' },
    { id: 'soup', name: 'Garden soup', price: 0, was: 15, by: 'Wren had it from a cook on a boat. The boat sank. The soup did not.', uses: { cream: 1 }, fresh: 'greens', tastes: ['greens'], note: 'Everything green, in a good mood.' },
    { id: 'fishcakes', name: 'Fish cakes', price: 0, was: 20, by: 'Dr. Moss wrote it down. Nobody can read it. Olive guessed.', uses: { flour: 1, butter: 1 }, fresh: 'fish', tastes: ['fish'], note: 'Shaped like fish, so there is no confusion.' },
    { id: 'crunch', name: 'Cricket crunch', price: 0, was: 20, by: 'The crickets have asked us not to say.', uses: { oats: 1, sugar: 1 }, fresh: 'crunchy bugs', tastes: ['bugs'], note: 'Do not ask. They love it.' },
    { id: 'smoothie', name: 'Sunrise smoothie', price: 0, was: 20, by: 'Olive made it up. There were no clean bowls.', uses: { cream: 1, sugar: 1 }, fresh: 'fruit and warm milk', tastes: ['milk', 'fruit'], note: 'Every baby\u2019s favourite. With a moustache.' },
    { id: 'biscuits', name: 'Honey biscuits', price: 0, was: 25, by: 'Wren swapped it for a story, and kept the story.', uses: { flour: 1, butter: 1, sugar: 1 }, fresh: 'honey', tastes: ['honey'], note: 'Golden outside, sticky inside.' },
    { id: 'crumble', name: 'Fruit crumble', price: 0, was: 25, by: 'It was on the back of a letter. The letter was about something else.', uses: { flour: 1, butter: 1, oats: 1 }, fresh: 'fruit', tastes: ['fruit'], note: 'The crumbly bit is the best bit.' },
    { id: 'cake', name: 'Celebration cake', price: 0, was: 60, by: 'Lalla Zohra said: a bit of this, a bit of that, until it is right.', uses: { flour: 2, butter: 2, sugar: 2, cream: 1 }, fresh: 'berries and honey', tastes: [], all: true, joy: 12, note: 'Nobody needs a reason.' },
    // from Lalla Zohra's kitchen, and other kitchens in Algeria
    { id: 'couscous', name: 'Friday couscous', price: 0, was: 0, by: 'Lalla Zohra. She says that the seventh vegetable is the one that you argue about.', uses: { semolina: 2, butter: 1 }, fresh: 'seven vegetables', tastes: [], all: true, joy: 12, note: 'One big dish in the middle, and everybody around it.' },
    { id: 'mhadjeb', name: 'Mhadjeb', price: 0, was: 0, by: 'Wren ate one on a stair in Algiers, and went back up to ask.', uses: { semolina: 2 }, fresh: 'onions and tomatoes', tastes: ['greens'], note: 'A flat bread folded round its own surprise. Eat it before you get home.' },
    { id: 'baghrir', name: 'Baghrir', price: 0, was: 0, by: 'Lalla Zohra. She has counted the holes. It is a thousand, more or less.', uses: { semolina: 1, flour: 1, butter: 1 }, fresh: 'honey', tastes: ['honey'], note: 'A pancake with a thousand holes. The honey finds every one.' },
    { id: 'makrout', name: 'Makrout', price: 0, was: 0, by: 'Dr. Slowe\u2019s aunt. It took all afternoon. It always takes all afternoon.', uses: { semolina: 2, butter: 1 }, fresh: 'dates', tastes: ['fruit'], note: 'Little semolina cakes with dates inside. You take one. Then you take the others.' },
  ];
  const BY_RECIPE = by(RECIPES);
  const SNUG = 12 * HOUR, SNUG_RATE = 0.6; // a home-cooked meal: hungry again more slowly, for half a day

  // ---------- the vet corner ----------
  // An illness is only a name for the one kind of poorly the zoo always had: each is as mild as the others, medicine from the
  // care panel still helps with all of them, and the right cure helps a little more. The clues are what each tool finds.
  const ILLS = [
    { id: 'sniffles', name: 'The sniffles', cure: 'syrup', warm: 'Just a little warm. The thermometer got sneezed on.', listen: 'Sniff. Sniff. Achoo!', look: 'A runny nose, and very shiny eyes.' },
    { id: 'fever', name: 'A little fever', cure: 'cloth', warm: 'Warm as toast! That is a bit too warm.', listen: 'A quick little heartbeat, and a big sigh.', look: 'Rosy cheeks and a sleepy face.' },
    { id: 'tummy', name: 'A tummy ache', cure: 'tea', warm: 'Not too warm, not too cold.', listen: 'Gurgle. Blorp. Gurgle.', look: 'A round tummy, and crumbs. So many crumbs.' },
    { id: 'scrape', name: 'A small scrape', cure: 'plaster', warm: 'Not too warm, not too cold.', listen: 'A strong heart, and one very small ow.', look: 'A tiny scrape. It would like you to know it was very brave.' },
    { id: 'itches', name: 'Itchy spots', cure: 'lotion', warm: 'Not too warm, not too cold.', listen: 'Scritch. Scritch. Scritch.', look: 'Three small pink spots, just out of reach.' },
    { id: 'hiccups', name: 'The hiccups', cure: 'mint', warm: 'Hard to say. It keeps bouncing.', listen: 'Hic. (A long pause.) Hic!', look: 'Looks fine. Then jumps. Looks fine again.' },
  ];
  const CURES = [
    { id: 'syrup', name: 'Honey syrup' }, { id: 'cloth', name: 'Cool cloth' }, { id: 'tea', name: 'Ginger tea' },
    { id: 'plaster', name: 'A plaster' }, { id: 'lotion', name: 'Oat lotion' }, { id: 'mint', name: 'Peppermint' },
  ];
  const BY_ILL = by(ILLS), BY_CURE = by(CURES);
  const WELL = { warm: ['Exactly as warm as a hug.', 'Perfectly toasty.', 'Just right.'], listen: ['Thump, thump, thump. Strong and steady.', 'A happy heart, and a small giggle.', 'Somebody in there is humming.'], look: ['Shiny nose, clean ears, bright eyes.', 'All toes counted. All toes present.', 'Very handsome. That is the medical word.'] };
  const EXAM_REST = 20 * HOUR, EXAM_GUARD = DAY, CURE_GUARD = 2 * DAY, PATCH = DAY;

  function hash(x){ let h = 2166136261 >>> 0; for (let i = 0; i < x.length; i++){ h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; }
  // which illness: a newcomer has the cold its card on the rescue board speaks of; after that any, the same for the page and the server
  function illOf(s, a){ if (!a.sick) return null; if (BY_ILL[a.ill]) return a.ill; return a.xp === 0 ? 'sniffles' : ILLS[hash('ill:' + a.id + ':' + a.xp + ':' + s.created) % ILLS.length].id; }

  // ---------- as time passes ----------
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  function upgrade(s){
    const t = s.things = obj(s.things);
    if (!Array.isArray(t.have)) t.have = ['shell', 'trail'];
    t.on = Object.assign({}, PLAIN, obj(t.on));
    for (const k of ['acc', 'goods', 'dishes']) t[k] = obj(t[k]);
    if (!Array.isArray(t.recipes)) t.recipes = ['porridge'];
    if (!t.moved){ t.moved = 1; for (const id of ['kitchen', 'vetdesk']) if (!s.decor.owned[id]) s.decor.owned[id] = 1; } // both corners are a present, to put where you like
    settle(s, s.last);
  }
  // names the illness of whoever is sick, forgets it when they are well, and takes a day-old plaster off
  function settle(s, at){
    for (const a of s.animals){
      if (a.sick) a.ill = illOf(s, a); else if (a.ill) delete a.ill;
      const w = a.genes.wear; if (w && w.patch && w.patch <= at){ delete w.patch; tidy(a); }
    }
  }
  const tidy = a => { const w = a.genes.wear; if (w && !SLOTS.some(k => w[k]) && !w.patch) delete a.genes.wear; };
  const hunger = (a, t) => a.snug > t ? SNUG_RATE : 1; // never faster than usual
  const guarded = (a, t) => a.guard > t;
  // the admin's test button moves the whole zoo back in time
  function back(s, dt){ for (const a of s.animals){ for (const k of ['snug', 'guard', 'exam']) if (a[k]) a[k] -= dt; const w = a.genes.wear; if (w && w.patch) w.patch -= dt; } }

  // ---------- what the page may ask ----------
  const total = (s, id) => s.things.acc[id] || 0;
  const free = (s, id) => total(s, id) - s.animals.filter(a => a.genes.wear && SLOTS.some(k => a.genes.wear[k] === id)).length;
  const earned = (s, c) => !c.need || (s.stats[c.need.stat] || 0) >= c.need.n;
  const loves = (likes, r) => !!r.all || r.tastes.some(f => likes.has(f));
  const examDue = (a, at) => !(at - (a.exam || -1e15) < EXAM_REST);

  // k: sim.js's own helpers {animal, care, count, fail, okay, clamp, isInt, likesOf, natureOf}
  function act(s, a, at, k){
    const t = s.things, { fail, okay, clamp } = k, get = (list, id) => typeof id === 'string' ? list[id] : undefined;
    const pay = n => { if (s.hearts < n) return false; s.hearts -= n; return true; };
    const poor = n => fail('That needs ' + n + ' hearts.');
    const pet = () => k.isInt(a.id, 1, 1e9) ? k.animal(s, a.id) : null, gone = () => fail('That animal is not here.');
    switch (a.type){
      case 'things-clothes': { // buy it, or take what was earned
        const c = get(BY_CLOTHES, a.item); if (!c) return fail('The wardrobe does not have that.');
        if (t.have.includes(c.id)) return fail('You already have that.');
        if (!earned(s, c)) return fail(c.need.text + ' to get this one.');
        if (!pay(c.price)) return poor(c.price);
        t.have.push(c.id); k.count(s, 'clothes'); return okay();
      }
      case 'things-dress': { // item null: the usual one, or no hat
        if (!KEEPER_SLOTS.includes(a.slot)) return fail('That cannot be worn there.');
        if (a.item == null){ t.on[a.slot] = PLAIN[a.slot]; return okay(); }
        const c = get(BY_CLOTHES, a.item); if (!c || c.slot !== a.slot) return fail('That cannot be worn there.');
        if (!t.have.includes(c.id)) return fail('That is not in your wardrobe yet.');
        t.on[a.slot] = c.id; return okay();
      }
      case 'things-extra': {
        const e = get(BY_EXTRA, a.item); if (!e) return fail('Nobody here has that.');
        if (total(s, e.id) >= MAX_EACH) return fail('That is enough of those for one zoo.');
        if (!pay(e.price)) return poor(e.price);
        t.acc[e.id] = total(s, e.id) + 1; k.count(s, 'extra'); return okay();
      }
      case 'things-wear': { // item null: take it off
        const x = pet(); if (!x) return gone();
        if (!SLOTS.includes(a.slot)) return fail('That cannot be worn there.');
        if (a.item == null){ if (x.genes.wear){ delete x.genes.wear[a.slot]; tidy(x); } return okay(); }
        const e = get(BY_EXTRA, a.item); if (!e || e.slot !== a.slot) return fail('That cannot be worn there.');
        const w = x.genes.wear || {}; if (w[a.slot] === e.id) return okay();
        if (free(s, e.id) < 1) return fail('Somebody else is wearing it. The drawer has another.');
        x.genes.wear = w; w[a.slot] = e.id; return okay({ said: 'love' });
      }
      case 'things-stock': { // from before the pantry was common: an open page may still ask
        const g = get(BY_GOOD, a.item); if (!g) return fail('Nobody here has that.');
        if (!k.isInt(a.n, 1, 10)) return fail('Between 1 and 10 at a time.');
        if ((t.goods[g.id] || 0) + a.n > MAX_GOODS) return fail('The shelf is full.');
        t.goods[g.id] = (t.goods[g.id] || 0) + a.n; return okay();
      }
      case 'things-learn': {
        const r = get(BY_RECIPE, a.item); if (!r) return fail('Nobody knows that recipe.');
        if (t.recipes.includes(r.id)) return fail('You already know that one.');
        t.recipes.push(r.id); return okay({ by: r.by });
      }
      case 'things-cook': {
        const r = get(BY_RECIPE, a.item); if (!r) return fail('Nobody knows that recipe.');
        if (!t.recipes.includes(r.id)) return fail('Ask for that recipe first.');
        if ((t.dishes[r.id] || 0) + PORTIONS > MAX_DISH) return fail('There is plenty of that already. Share it out first!');
        for (const g in r.uses) if (t.goods[g] > 0) t.goods[g] = Math.max(0, t.goods[g] - r.uses[g]); // her own shelf first, the common one for the rest
        t.dishes[r.id] = (t.dishes[r.id] || 0) + PORTIONS; k.count(s, 'cook'); return okay({ portions: PORTIONS });
      }
      case 'things-serve': {
        const x = pet(); if (!x) return gone();
        const r = get(BY_RECIPE, a.dish); if (!r || !((t.dishes[r.id] || 0) > 0)) return fail('There is none of that left. Time to cook!');
        if (x.food >= 95) return fail((x.name || 'They') + ' is full!');
        const yum = loves(k.likesOf(x), r), p = k.natureOf(x);
        t.dishes[r.id]--;
        x.food = clamp(x.food + (yum ? 55 : 32) + (p.meal || 0), 0, 100);
        x.joy = clamp(x.joy + (yum ? 16 : 4) + (r.joy || 0) + (p.mealJoy || 0), 0, 100);
        x.snug = at + SNUG;
        k.care(s, x, 'feed', yum ? 4 : 2); k.count(s, 'dish'); if (yum) k.count(s, 'favourite');
        if (k.fed){ // a dish is a treat, and grants a wish for the food it is made of
          const w = s.asks && (s.asks.list || []).find(q => q.id === x.id && q.k === 'food' && !q.done && r.tastes.includes(q.food));
          k.fed(s, x, w ? w.food : r.tastes.find(f => f !== 'milk' && k.likesOf(x).has(f)) || r.tastes[0] || 'honey', yum);
        }
        return okay({ said: 'yum', loved: yum });
      }
      case 'things-exam': { // a check-up for somebody who is well: once a day each
        const x = pet(); if (!x) return gone();
        if (x.sick) return fail('Not well today. Find the right cure first.');
        if (!examDue(x, at)) return fail((x.name || 'They') + ' had a check-up already. Tomorrow again!');
        x.exam = at; x.guard = Math.max(x.guard || 0, at + EXAM_GUARD);
        x.joy = clamp(x.joy + 6, 0, 100); k.care(s, x, 'exam', 2); return okay({ said: 'better' });
      }
      case 'things-cure': { // the wrong one does no harm and costs nothing
        const x = pet(); if (!x) return gone();
        const c = get(BY_CURE, a.cure); if (!c) return fail('That is not in the cabinet.');
        if (!x.sick) return fail((x.name || 'They') + ' is not poorly. No cure needed.');
        const ill = BY_ILL[illOf(s, x)];
        if (ill.cure !== c.id) return okay({ said: 'meh', cured: false });
        x.sick = false; delete x.ill;
        x.health = clamp(x.health + Math.max(35, k.natureOf(x).cure || 0), 0, 100); x.joy = clamp(x.joy + 6, 0, 100);
        x.guard = Math.max(x.guard || 0, at + CURE_GUARD); x.exam = at;
        if (c.id === 'plaster') (x.genes.wear = x.genes.wear || {}).patch = at + PATCH;
        k.care(s, x, 'medicine', 5, 2); k.count(s, 'cured');
        return okay({ said: 'better', cured: true, ill: ill.id });
      }
    }
    return fail('That did not make sense.');
  }

  return { CLOTHES, BY_CLOTHES, KEEPER_SLOTS, PLAIN, EXTRAS, BY_EXTRA, SLOTS, GOODS, BY_GOOD, RECIPES, BY_RECIPE, PORTIONS, MAX_DISH, ILLS, BY_ILL, CURES, BY_CURE, WELL,
    upgrade, settle, hunger, guarded, back, act, illOf, free, total, earned, loves, examDue };
});
