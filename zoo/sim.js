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
  const PL = typeof module === 'object' && module.exports ? require('./places.js') : (typeof self !== 'undefined' ? self : this).ZooPlaces; // areas, outdoor things, weather, holidays
  const LV = typeof module === 'object' && module.exports ? require('./living.js') : self.ZooLiving; // living: friends, rest, wishes, habitats
  const Things = typeof module === 'object' && module.exports ? require('./things.js') : self.ZooThings; // things: the wardrobe, the pantry, the vet corner (zoo/things.js)
  const World = typeof module === 'object' && module.exports ? require('./world.js') : self.ZooWorld; // world: the wishing well and the small finds (zoo/world.js)
  const HB = typeof module === 'object' && module.exports ? require('./build-rules.js') : self.ZooRooms; // house: rooms, doors, paint, furniture, the outside (zoo/build-rules.js)
  const Tale = typeof module === 'object' && module.exports ? require('./monkey.js') : self.ZooTale || null; // monkey: its side story (zoo/monkey.js). A page without that file simply has no story
  const Inventor = typeof module === 'object' && module.exports ? require('./inventor.js') : self.ZooInventor || null; // the inventor (zoo/inventor.js)
  const Doc = typeof module === 'object' && module.exports ? require('./doc-all.js') : self.ZooDoc || null; // doctor: Dr. Hanan's office (zoo/doc.js). A page without that file simply has no office
  const Mind = typeof module === 'object' && module.exports ? require('./mind-all.js') : self.ZooMind || null; // mind: the listening room (zoo/mind.js). A page without that file simply has no such room
  const Hall = typeof module === 'object' && module.exports ? require('./hall.js') : self.ZooHallRules || null; // hall: the mess hall, one pot for everybody (zoo/hall.js)
  const Trains = typeof module === 'object' && module.exports ? require('./trains.js') : self.ZooTrainRules || null; // trains: journeys to other places (zoo/trains.js)
  const Wild = typeof module === 'object' && module.exports ? require('./wild.js') : self.ZooWildRules || null; // wild: the mountain and who lives on it (zoo/wild.js)
  const TK = typeof module === 'object' && module.exports ? require('./talk.js') : self.ZooTalkRules; // talk: feelings, memories, what they say
  const DY = typeof module === 'object' && module.exports ? require('./days.js') : self.ZooDays_; // days: what happens from day to day (zoo/days.js)
  const SH = typeof module === 'object' && module.exports ? require('./share.js') : self.ZooShare_; // share: the exchange and the neighbours' shelf (zoo/share.js)
  const FE = typeof module === 'object' && module.exports ? require('./feel.js') : self.ZooFeelRules; // feelings: what each one feels, and why (zoo/feel.js)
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
    { id: 'piglet', name: 'Piglet', names: ['Piglet', 'Snorkwell', 'Pig'], pre: 'Pig', suf: 'piggy', likes: ['fruit', 'greens', 'berries'],
      g: { body: 'round', ears: 'flop', snout: 'pig', tail: 'curl', mark: 'none', extra: 'none', fur: [350, 70, 84], belly: [350, 70, 90], dark: [345, 50, 52] }, home: 'Ran away from a petting farm to see the world.' },
    { id: 'lamb', name: 'Lamb', names: ['Lambkin', 'Woolywonk', 'Sheep'], pre: 'Lam', suf: 'amb', likes: ['greens'],
      g: { body: 'stand', ears: 'flop', snout: 'tiny', tail: 'puff', mark: 'wool', extra: 'none', fur: [40, 30, 94], belly: [30, 20, 60], dark: [20, 20, 25] }, home: 'Followed a cloud too far from home.' },
    { id: 'fawn', name: 'Fawn', names: ['Fawnlet', 'Wobblehoof', 'Deer'], pre: 'Fawn', suf: 'awn', likes: ['greens', 'berries'],
      g: { body: 'stand', ears: 'point', snout: 'point', tail: 'puff', mark: 'spots', extra: 'nubs', fur: [26, 55, 50], belly: [34, 50, 82], dark: [20, 40, 18] }, home: 'Wobbling on brand-new legs by the road.' },
    { id: 'elephant', name: 'Elephant', names: ['Ellie calf', 'Trunkle', 'Elephant'], pre: 'Ele', suf: 'phant', likes: ['fruit', 'greens'],
      g: { body: 'round', ears: 'big', snout: 'trunk', tail: 'stub', mark: 'none', extra: 'none', fur: [215, 12, 64], belly: [215, 12, 74], dark: [215, 15, 32] }, home: 'Too big for its blanket, too small for the world.' },
    // the second twenty. Newer looks may also carry neck and eyes; animals without them have the plain kind.
    { id: 'turtle', name: 'Turtle', names: ['Turtlet', 'Shellbert', 'Turtle'], pre: 'Tur', suf: 'urtle', likes: ['greens', 'berries'],
      g: { body: 'low', ears: 'none', snout: 'wide', tail: 'none', mark: 'none', extra: 'shell', fur: [100, 42, 58], belly: [50, 60, 80], dark: [28, 48, 38] }, home: 'Crossing a very wide road, very slowly.' },
    { id: 'bat', name: 'Fruit bat', names: ['Batling', 'Flapjack', 'Fruit bat'], pre: 'Bat', suf: 'bat', likes: ['fruit', 'bugs'],
      g: { body: 'stand', ears: 'bat', snout: 'tiny', tail: 'none', mark: 'face', extra: 'batwings', fur: [268, 26, 46], belly: [28, 50, 76], dark: [262, 32, 28] }, home: 'Asleep upside down in an umbrella.' },
    { id: 'lion', name: 'Lion', names: ['Lion cub', 'Scruffmane', 'Lion'], pre: 'Leo', suf: 'lion', likes: ['fish', 'honey'],
      g: { body: 'stand', ears: 'round', snout: 'soft', tail: 'tuft', mark: 'belly', extra: 'mane', fur: [40, 74, 62], belly: [44, 70, 84], dark: [22, 62, 38] }, home: 'Practising its roar behind a bus stop. It came out as a squeak.' },
    { id: 'tiger', name: 'Tiger', names: ['Tiger cub', 'Pouncelot', 'Tiger'], pre: 'Tig', suf: 'tiger', likes: ['fish', 'berries'],
      g: { body: 'stand', ears: 'round', snout: 'soft', tail: 'tabby', mark: 'tiger', extra: 'none', fur: [27, 88, 56], belly: [38, 60, 92], dark: [18, 35, 17] }, home: 'Stalking its own shadow round a car park.' },
    { id: 'panda', name: 'Panda', names: ['Pandakin', 'Bamboozler', 'Panda'], pre: 'Panda', suf: 'panda', likes: ['greens', 'honey'],
      g: { body: 'round', ears: 'dark', snout: 'tiny', tail: 'none', mark: 'panda', extra: 'none', fur: [40, 20, 94], belly: [40, 15, 95], dark: [235, 12, 22] }, home: 'Rolled down a hill and did not stop to ask where.' },
    { id: 'giraffe', name: 'Giraffe', names: ['Giraffelet', 'Neckalot', 'Giraffe'], pre: 'Gira', suf: 'iraffe', likes: ['greens', 'fruit'],
      g: { body: 'stand', ears: 'leaf', snout: 'soft', tail: 'tuft', mark: 'patches', extra: 'horns', neck: 'long', fur: [44, 80, 66], belly: [42, 60, 84], dark: [26, 58, 38] }, home: 'Peeking over a fence, hoping someone would peek back.' },
    { id: 'zebra', name: 'Zebra', names: ['Zebralet', 'Barcodey', 'Zebra'], pre: 'Zeb', suf: 'ebra', likes: ['greens', 'fruit'],
      g: { body: 'stand', ears: 'point', snout: 'soft', tail: 'tuft', mark: 'zebra', extra: 'mohawk', fur: [40, 12, 94], belly: [250, 8, 62], dark: [250, 16, 20] }, home: 'Lying on a crossing, sure it had found its family.' },
    { id: 'kangaroo', name: 'Kangaroo', names: ['Roolet', 'Boingus', 'Kangaroo'], pre: 'Kang', suf: 'aroo', likes: ['greens', 'berries'],
      g: { body: 'stand', ears: 'spear', snout: 'soft', tail: 'prop', mark: 'belly', extra: 'pouch', fur: [20, 48, 52], belly: [32, 52, 80], dark: [14, 40, 24] }, home: 'Tucked itself into a lost shopping bag.' },
    { id: 'platypus', name: 'Platypus', names: ['Platypup', 'Whatypus', 'Platypus'], pre: 'Platy', suf: 'typus', likes: ['bugs', 'fish'],
      g: { body: 'long', ears: 'none', snout: 'flatbill', tail: 'paddle', mark: 'belly', extra: 'none', fur: [22, 42, 38], belly: [34, 48, 74], dark: [212, 26, 36] }, home: 'The ducks sent it to the beavers. The beavers sent it here.' },
    { id: 'flamingo', name: 'Flamingo', names: ['Flaminglet', 'Wobbleshanks', 'Flamingo'], pre: 'Flam', suf: 'ingo', likes: ['bugs', 'fish'],
      g: { body: 'wader', ears: 'none', snout: 'hook', tail: 'feather', mark: 'none', extra: 'wings', neck: 'long', fur: [346, 82, 76], belly: [348, 80, 88], dark: [340, 60, 45] }, home: 'Standing on one leg among the garden ornaments.' },
    { id: 'puffin', name: 'Puffin', names: ['Puffling', 'Clownbeak', 'Puffin'], pre: 'Puffi', suf: 'uffin', likes: ['fish'],
      g: { body: 'bird', ears: 'none', snout: 'clownbill', tail: 'none', mark: 'tux', extra: 'flippers', fur: [232, 14, 22], belly: [40, 20, 95], dark: [20, 90, 50] }, home: 'Followed the street lights instead of the moon.' },
    { id: 'raccoon', name: 'Raccoon', names: ['Little bandit', 'Trashley', 'Raccoon'], pre: 'Racc', suf: 'bandit', likes: ['berries', 'fish', 'honey'],
      g: { body: 'stand', ears: 'round', snout: 'soft', tail: 'bushy', mark: 'bandit', extra: 'none', fur: [215, 10, 56], belly: [40, 15, 88], dark: [235, 16, 22] }, home: 'Found in a picnic basket. The picnic was not.' },
    { id: 'skunk', name: 'Skunk', names: ['Skunklet', 'Fluffunk', 'Skunk'], pre: 'Sku', suf: 'unk', likes: ['berries', 'bugs'],
      g: { body: 'stand', ears: 'tiny', snout: 'soft', tail: 'plume', mark: 'skunk', extra: 'none', fur: [262, 18, 25], belly: [330, 30, 84], dark: [330, 40, 24] }, home: 'Everyone ran away. It only wanted to share its flowers.' },
    { id: 'mole', name: 'Mole', names: ['Molekin', 'Digmund', 'Mole'], pre: 'Mo', suf: 'ole', likes: ['bugs'],
      g: { body: 'round', ears: 'none', snout: 'star', tail: 'none', mark: 'none', extra: 'diggers', eyes: 'tiny', fur: [245, 14, 36], belly: [345, 50, 82], dark: [245, 18, 20] }, home: 'Popped up in the middle of a football match.' },
    { id: 'frog', name: 'Frog', names: ['Froglet', 'Ribbert', 'Frog'], pre: 'Fro', suf: 'frog', likes: ['bugs'],
      g: { body: 'squat', ears: 'none', snout: 'wide', tail: 'none', mark: 'throat', extra: 'none', eyes: 'bulge', fur: [112, 55, 50], belly: [75, 65, 82], dark: [130, 50, 26] }, home: 'Sitting in a teacup, waiting for rain.' },
    { id: 'chameleon', name: 'Chameleon', names: ['Chamelet', 'Huebert', 'Chameleon'], pre: 'Cham', suf: 'eleon', likes: ['bugs', 'fruit'],
      g: { body: 'low', ears: 'casque', snout: 'wide', tail: 'spiral', mark: 'bands', extra: 'none', eyes: 'turret', fur: [158, 55, 48], belly: [60, 85, 70], dark: [185, 60, 34] }, home: 'It was on the sofa for three days before anyone noticed.' },
    { id: 'narwhal', name: 'Narwhal', names: ['Narwhalet', 'Pointdexter', 'Narwhal'], pre: 'Nar', suf: 'whal', likes: ['fish'],
      g: { body: 'whale', ears: 'none', snout: 'none', tail: 'fluke', mark: 'speckle', extra: 'horn', fur: [205, 42, 64], belly: [200, 40, 92], dark: [212, 40, 42] }, home: 'Swam up the river to see if unicorns were real.' },
    { id: 'manatee', name: 'Manatee', names: ['Manateeny', 'Floatato', 'Manatee'], pre: 'Mana', suf: 'atee', likes: ['greens'],
      g: { body: 'whale', ears: 'none', snout: 'lobes', tail: 'spoon', mark: 'none', extra: 'whiskers', fur: [212, 14, 60], belly: [205, 14, 76], dark: [215, 18, 34] }, home: 'Drifted into the harbour, hugging a buoy.' },
    { id: 'quokka', name: 'Quokka', names: ['Quokkalet', 'Grinsley', 'Quokka'], pre: 'Quo', suf: 'okka', likes: ['greens', 'berries'],
      g: { body: 'round', ears: 'button', snout: 'grin', tail: 'thin', mark: 'cheeks', extra: 'leaf', fur: [30, 34, 52], belly: [34, 48, 74], dark: [18, 40, 22] }, home: 'Smiled its way onto the wrong ferry.' },
    { id: 'alpaca', name: 'Alpaca', names: ['Alpacalet', 'Alpacalypse', 'Alpaca'], pre: 'Al', suf: 'paca', likes: ['greens', 'fruit'],
      g: { body: 'stand', ears: 'perk', snout: 'soft', tail: 'puff', mark: 'fleece', extra: 'none', neck: 'long', fur: [38, 40, 91], belly: [28, 48, 72], dark: [16, 35, 28] }, home: 'Queued politely at a hairdresser until closing time.' },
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
  const WATER = new Set(['otter', 'duck', 'hippo', 'penguin', 'axolotl', 'seal', 'capybara',
    'turtle', 'platypus', 'flamingo', 'puffin', 'frog', 'narwhal', 'manatee']);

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
    { id: 'kitchen', name: 'Little kitchen', price: 0, w: 2, h: 1 }, { id: 'vetdesk', name: 'Vet corner', price: 0, w: 2, h: 1 }, // things: everyone gets one of each; a tap opens it
    ...HB.DECOR, // house
    ...(Trains ? Trains.DECOR : []), // trains: brought home, never sold
    ...(Wild ? Wild.DECOR : []), // wild: from the mountain
    { id: 'goldframe', name: 'Golden frame', price: 0, keep: 1, w: 1, h: 1, wall: 1, pic: 1, set: 'walls', tint: 'honey' }, // days: only a best friend gives one
    // the inventor's (zoo/inventor.js): given, never sold
    { id: 'nicehours', name: 'Clock of nice hours', price: 0, keep: 1, w: 1, h: 1, wall: 1, set: 'walls', tint: 'butter', cozy: 1 },
    { id: 'legsketch', name: 'The first drawing', price: 0, keep: 1, w: 1, h: 1, wall: 1, set: 'walls', tint: 'oak' },
    { id: 'pageturner', name: 'Page turner', price: 0, keep: 1, w: 1, h: 1, small: 1, set: 'sitting', tint: 'coral' },
  ];
  for (const d of DECOR) if (HB.FIRST[d.id]) Object.assign(d, HB.FIRST[d.id]); // house: they can be painted and turned too
  const BY_DECOR = Object.fromEntries(DECOR.map(d => [d.id, d])); HB.know(BY_DECOR);
  const WALLS = [
    { id: 'cream', name: 'Cream stripes', price: 0 }, { id: 'mint', name: 'Mint dots', price: 30 }, { id: 'peach', name: 'Peach hearts', price: 30 },
    { id: 'sky', name: 'Sky clouds', price: 40 }, { id: 'lilac', name: 'Lilac stars', price: 40 }, { id: 'wood', name: 'Log cabin', price: 50 },
    ...HB.WALLS, // house
  ];
  const FLOORS = [
    { id: 'oak', name: 'Oak boards', price: 0 }, { id: 'checker', name: 'Checker tiles', price: 30 }, { id: 'moss', name: 'Moss carpet', price: 35 },
    { id: 'rose', name: 'Rose carpet', price: 35 }, { id: 'stone', name: 'Garden stone', price: 40 },
    ...HB.FLOORS, // house
  ];

  // ---------- rare coats ----------
  // About one rescue in forty has one. The colours replace the animal's own (kept in genes.plain, so its children can still
  // take after its family), and genes.morph tells zoo/sprites.js to add the sparkle.
  const MORPH_ODDS = 1 / 40, MORPH_KEEP = 0.25; // a rare parent passes its coat on to one child in four
  const MORPHS = [
    { id: 'pastel', name: 'Pastel', note: 'Soft as sherbet. Nobody knows why.' },
    { id: 'golden', name: 'Golden', note: 'Shines a little, even at night.' },
    { id: 'starry', name: 'Starry', note: 'A whole night sky, in one small coat.' },
    { id: 'twotone', name: 'Two-tone', note: 'One half of each. It could not decide.' },
  ];
  const BY_MORPH = Object.fromEntries(MORPHS.map(m => [m.id, m]));
  function paintCoat(g, id, r){
    g.plain = { fur: g.fur, belly: g.belly, dark: g.dark }; g.morph = id;
    const h = pick(r, [340, 22, 155, 200, 265]);
    if (id === 'pastel'){ g.fur = [h, 62, 83]; g.belly = [(h + 40) % 360, 60, 93]; g.dark = [h, 38, 58]; }
    if (id === 'golden'){ g.fur = [46, 88, 58]; g.belly = [50, 92, 86]; g.dark = [36, 78, 38]; }
    if (id === 'starry'){ g.fur = [248, 44, 38]; g.belly = [232, 55, 78]; g.dark = [255, 48, 18]; }
    if (id === 'twotone') g.fur2 = g.fur[2] > 50 ? [(g.fur[0] + 200) % 360, 26, 34] : [38, 55, 86];
    return g;
  }
  const plainOf = g => g.morph && g.plain ? Object.assign({}, g, g.plain) : g;

  // ---------- personalities ----------
  // Each changes a few numbers. food, joy, clean: how fast that need goes down (never faster than for anyone else, so no
  // personality makes a missed day harder). The rest are what an action gives, always the usual or a little
  // better, for the same reason.
  const NATURES = [
    { id: 'shy', name: 'Shy', note: 'Blooms with a quiet cuddle, and stays content for longer.', joy: 0.85, cuddle: 24,
      lines: ['Oh! Hello. It is you.', 'I made you a leaf. You do not have to keep it.', 'Can we sit here and say nothing?', 'I waved at someone today. From behind a bush.', 'You are my favourite loud thing.'],
      hungry: 'Um. If there is any food. No rush.', dirty: 'Please do not look at me. I am all muddy.', sad: 'I hid so well that I got a bit lonely.', sick: 'I did not want to bother you, but my tummy hurts.' },
    { id: 'greedy', name: 'Greedy', note: 'Every meal is the best meal. Even the wrong one.', meal: 8, mealJoy: 6,
      lines: ['Is that a snack? Is that? What about that?', 'I dreamed about breakfast. Twice.', 'I am not begging. This is just my face.', 'I saved you a bite. Then I ate it.', 'My favourite food is the next one.'],
      hungry: 'It has been a thousand years since lunch.', dirty: 'That is not mud. That is for later.', sad: 'I am so sad I could only eat four things.', sick: 'I do not even want seconds. It is serious.' },
    { id: 'sleepy', name: 'Sleepy', note: 'Uses very little energy. On purpose.', food: 0.8, clean: 0.9, playFood: 2,
      lines: ['Five more minutes.', 'I was not asleep. I was checking the ground.', 'Let us race. You go first. I will watch.', 'I had a nap to get ready for my nap.', 'Your lap looks very well made.'],
      hungry: 'Could someone chew it for me?', dirty: 'I slept in a puddle. No regrets.', sad: 'Even my dreams are boring today.', sick: 'I am tired, but the bad kind.' },
    { id: 'showoff', name: 'Show-off', note: 'Lives for playtime and a good bath.', play: 40, bath: 10,
      lines: ['Watch this! Were you watching? I will do it again.', 'I am the fastest one here. I asked everybody.', 'Which side is my best side? Correct. All of them.', 'I can stand on one leg! Nearly.', 'Please hold your applause. No, do not hold it.'],
      hungry: 'A star cannot perform on an empty tummy.', dirty: 'Nobody may see me like this!', sad: 'I have a flip ready. Would you like to see it?', sick: 'The show is off today.' },
    { id: 'clingy', name: 'Clingy', note: 'Happiest indoors, and ready for the next cuddle in half the time.', cuddle: 20, cuddleRest: 0.5, homeJoy: 0.8,
      lines: ['You were gone for four whole minutes!', 'I will just hold on to your shoe.', 'Where are we going? I am coming too.', 'I counted your footsteps. There were not enough.', 'If you blink, blink near me.'],
      hungry: 'Feed me, and then stay. Mostly stay.', dirty: 'Hug me anyway?', sad: 'I would like to hold on to your shoe for a while.', sick: 'I feel poorly. Hold my paw.' },
    { id: 'brave', name: 'Brave', note: 'Takes its medicine without a fuss and gets well faster.', sickJoy: 1.1, cure: 35, cureJoy: 0, play: 34,
      lines: ['I barked at the thunder. It stopped.', 'I guarded the gate all night. Nothing got in. One moth.', 'I am not scared of baths. I am only careful.', 'Stand behind me. I will handle this butterfly.', 'One day I will climb the big tree. Today I climbed the step.'],
      hungry: 'Heroes need lunch too.', dirty: 'These are battle stains.', sad: 'Even brave ones get lonely.', sick: 'It hardly hurts. It hurts a bit.' },
  ];
  const BY_NATURE = Object.fromEntries(NATURES.map(n => [n.id, n]));
  const START_NATURE = { otter: 'showoff', monkey: 'brave', hippo: 'greedy', duck: 'clingy', bear: 'shy' };
  // the same animal in the same zoo always gets the same one, so a zoo saved before personalities gets them once and keeps them
  const natureFor = (state, id, sp) => id <= STARTERS.length && START_NATURE[sp] || pick(rng('nature:' + state.created + ':' + id), NATURES).id;
  const natureOf = a => BY_NATURE[a.nature] || {};
  // what it says when tapped: its worst need first, else one of its own lines (n: any whole number, to go through them)
  // with the zoo and the time it knows more: the weather, its friends, its own saying (zoo/days.js)
  function lineOf(a, n = 0, s, at, o){
    const p = natureOf(a), m = mood(a), need = m === 'sulky' ? 'sad' : m;
    if (typeof p[need] === 'string') return p[need];
    if (s) return days.line(s, a, at, n, o);
    return p.lines ? p.lines[(Math.abs(Math.floor(n)) + (a.id || 0)) % p.lines.length] : '';
  }

  // ---------- rules of care ----------
  const MAX_ANIMALS = 20, MAX_DECOR = 260, NAME_MAX = 16;
  const HALE = 60, POORLY = 70; // no animal's health is ever below the first; a cold lets it sink to the second
  const DECAY = { food: 3.5, joy: 3, clean: 2.5 };        // per hour: a full animal is hungry after about a day
  const GROWN_NEEDS = 0.5; // how fast a grown-up gets hungry, muddy and bored, next to a baby. Twenty of them were 150 taps a day
  const GROW = [{ xp: 30, age: DAY }, { xp: 80, age: 3 * DAY }]; // baby -> teen, teen -> grown-up
  const PAIR_REST = 3 * DAY, EGG_TIME = 4 * HOUR, CUDDLE_REST = HOUR;

  // a fresh animal; v: a small colour shift so no two look exactly the same
  function makeAnimal(state, genes, opts){
    const id = state.nextId++;
    if (genes.morph){ (state.coats = state.coats || []).push({ morph: genes.morph, sp: genes.sp, genes, stage: 0, at: opts.at }); if (state.coats.length > 60) state.coats.shift(); }
    return Object.assign({ id, sp: genes.sp, genes, nature: natureFor(state, id, genes.sp), name: '', stage: 0, born: opts.at, xp: 0,
      food: 60, joy: 60, clean: 60, health: 100, sick: false, where: 'yard', cuddled: 0, paired: 0, parents: [], alive: true }, liv.fresh(), opts.extra || {});
  }
  function speciesGenes(sp, seed){
    const s = BY_SP[sp], r = rng(seed), shift = c => [(c[0] + Math.round((r() - 0.5) * 12) + 360) % 360, clamp(c[1] + Math.round((r() - 0.5) * 10), 0, 100), clamp(c[2] + Math.round((r() - 0.5) * 6), 6, 97)];
    const g = Object.assign({}, s.g, { sp, kind: [sp], pre: s.pre, suf: s.suf, fur: shift(s.g.fur), belly: shift(s.g.belly), dark: s.g.dark.slice() });
    // rescues only (their seeds start with rescue:, on the server and on the page's board alike): now and then a rare coat
    if (/^rescue:/.test(String(seed))){ const m = rng('morph:' + seed); if (m() < MORPH_ODDS) paintCoat(g, pick(m, MORPHS).id, m); }
    return g;
  }
  // a hybrid: each part comes from one parent or the other; the coat may be a blend of both
  const PARTS = ['body', 'ears', 'snout', 'tail', 'mark', 'extra'];
  const MORE_PARTS = ['neck', 'eyes']; // newer parts: most animals have neither, so they are only written down when there is one
  function hybridGenes(ga, gb, seed){
    const a = plainOf(ga), b = plainOf(gb);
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
    const r2 = rng('more:' + seed);
    for (const k of MORE_PARTS){ const v = r2() < 0.5 ? a[k] : b[k]; if (v) g[k] = v; }
    for (const p of [ga, gb]) if (p.morph && !g.morph && r2() < MORPH_KEEP) paintCoat(g, p.morph, r2);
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
    const n = plainName(a), m = BY_MORPH[a.genes.morph];
    return m ? m.name + ' ' + (a.genes.sp === 'hybrid' ? n.toLowerCase() : n) : n;
  }
  function plainName(a){
    if (a.genes.sp === 'hybrid'){ const n = hybridName(a.genes); return a.stage === 0 ? 'Baby ' + n.toLowerCase() : a.stage === 1 ? 'Teen ' + n.toLowerCase() : n; }
    return BY_SP[a.genes.sp].names[a.stage];
  }
  const likesOf = a => { const out = new Set(['milk']); for (const k of a.genes.kind || [a.sp]) for (const f of (BY_SP[k] ? BY_SP[k].likes : [])) out.add(f); if (a.stage > 0) out.delete('milk'); return out; };
  const lovesWater = a => (a.genes.kind || [a.sp]).some(k => WATER.has(k));

  // ---------- a new zoo ----------
  // opts.first: a player who has never been here. The five wait in their basket and come out one at a time (the block FIRST DAY)
  function newState(at, keeper, opts = {}){
    const s = { v: 1, created: at, last: at, keeper: String(keeper || '').slice(0, 24), hearts: 40, nextId: 1, animals: [], eggs: [], memorial: [], homes: [],
      decor: { owned: { bed: 1 }, placed: [], wall: 'cream', floor: 'oak', walls: ['cream'], floors: ['oak'] },
      story: { arc: 0, step: 0, done: [], base: {}, seen: {} }, stats: {}, gift: -1, streak: 0, rescue: { day: -1, taken: [] }, events: [], log: [], coats: [] };
    // the five from the opening: each needs something different, as in the film
    const need = { otter: { food: 30 }, monkey: { sick: true, health: 80 }, hippo: { food: 22, joy: 45 }, duck: { clean: 22 }, bear: { joy: 18 } };
    for (const sp of STARTERS) s.animals.push(makeAnimal(s, speciesGenes(sp, 'start:' + sp + ':' + at), { at, extra: need[sp] }));
    s.story.base = Object.assign({}, s.stats);
    if (opts.first){ s.animals = []; s.nextId = 1; s.first = { on: true, met: [], seen: {} }; } // first day
    return s;
  }

  // ---------- time passing ----------
  // Steps the zoo from s.last to `at`, an hour at a time, so getting sick and growing up happen in order.
  // A zoo saved by an older version gets what newer rules need. Safe to run every time; nothing already there changes.
  function upgrade(s){
    if (!Number.isFinite(s.hearts)) s.hearts = 0;
    if (!Array.isArray(s.coats)) s.coats = []; // rare coats seen here, for the book
    for (const a of s.animals) if (!BY_NATURE[a.nature]) a.nature = natureFor(s, a.id, a.sp);
    for (const a of s.animals) if (a.alive && !(a.health >= HALE)) a.health = HALE; // whoever was fading in an older version is safe the moment this one loads
    if (!Array.isArray(s.letters)) s.letters = []; // story part two: letters from forever homes
    PL.upgrade(s); // places: outdoor things, areas seen, holidays
    liv.upgrade(s); // living
    Things.upgrade(s); // things: clothes, pantry, illnesses
    World.upgrade(s); // world
    HB.upgrade(s); // house: the one room becomes room 1 of a house
    if (!s.puz || typeof s.puz !== 'object' || Array.isArray(s.puz)) s.puz = { day: -1, hearts: 0, best: {} }; // puzzles: the day's hearts from word games and puzzles
    if (!s.words || typeof s.words !== 'object' || Array.isArray(s.words)) s.words = {}; // word games: server/zoo-words.js
    if (!s.play || typeof s.play !== 'object' || !s.play.games) s.play = playNew(); // levels, stars and best scores of the animal games
    if (!s.puzzles || typeof s.puzzles !== 'object' || Array.isArray(s.puzzles)) s.puzzles = { n: 0, on: {}, got: {}, days: {}, pics: [], row: 0, last: -1 }; // little puzzles: zoo/puz-make.js
    if (!s.first || typeof s.first !== 'object') s.first = { on: false, met: [], seen: {} }; // first day: a zoo from before it has every button already
    if (Tale) Tale.upgrade(s); // monkey: its side story
    if (Inventor) Inventor.upgrade(s); // the inventor
    if (Doc) Doc.upgrade(s); // doctor
    if (Mind) Mind.upgrade(s); // mind
    if (Hall) Hall.upgrade(s); // hall
    if (Trains) Trains.upgrade(s); // trains
    if (Wild) Wild.upgrade(s); // wild
    talk.upgrade(s); // talk: memories
    days.upgrade(s); // days
    share.upgrade(s); // share
    return s;
  }
  function tick(s, at){
    upgrade(s);
    talk.arrive(s, at); // talk: how long the keeper was away
    storyTick(s, at); if (Tale) Tale.tick(s, at); // monkey
    if (!(s.first.on && !s.first.seen.daily)) PL.tick(s, at, placesKit(s)); // places: a holiday may have begun (it waits until a new player knows the way round)
    const span = Math.min(at - s.last, 14 * DAY);
    if (!(span > 0)){ s.last = Math.max(s.last, at); liv.settle(s, at); days.settle(s, at); return s; }
    const from = at - span; let t = from;
    while (t < at){
      const dt = Math.min(HOUR, at - t), h = dt / HOUR;
      t += dt;
      const ease = liv.step(s, t, h); // living: friends, naps and nice surroundings, never above 1
      for (const a of s.animals){
        if (!a.alive) continue;
        const moody = a.stage === 1 ? 1.3 : 1; // teens: moody
        const p = natureOf(a), own = a.stage === 2 ? GROWN_NEEDS : 1; // days: a grown-up looks after itself, mostly
        a.food = clamp(a.food - DECAY.food * h * own * (p.food || 1) * Things.hunger(a, t), 0, 100);
        a.joy = clamp(a.joy - DECAY.joy * h * own * moody * (p.joy || 1) * ease(a) * (PL.indoors(a.where) && p.homeJoy || 1) * (a.sick ? p.sickJoy || 1.5 : 1), 0, 100);
        a.clean = clamp(a.clean - DECAY.clean * h * own * (p.clean || 1), 0, 100);
        // a dirty animal can catch a cold: the chance is the same on the server and in the tests. Only in the first day of
        // an absence: a week away brings no more colds than a day does
        if (!a.sick && a.clean < 25 && dt === HOUR && t - from <= DAY && !Things.guarded(a, t) && rng('sick:' + a.id + ':' + Math.floor(t / HOUR))() < 0.04) a.sick = true;
        // Nobody is ever lost (the owner, Dec 28): however long nobody looks in, they get hungry, muddy and sad, and that is all.
        // Hunger and sadness never touch health. A cold takes the edge off it, down to POORLY and no further; without one it comes back
        const rest = a.sick ? POORLY : 100; a.health = a.health > rest ? Math.max(rest, a.health - h) : Math.min(rest, a.health + 2 * h);
      }
      for (const e of s.eggs.slice()) if (e.hatch <= t) hatch(s, e, t);
    }
    s.last = at;
    comeHome(s, at);
    Things.settle(s, at); // things: a name for each illness
    for (const a of s.animals) if (a.alive) grow(s, a, at);
    liv.settle(s, at); // living
    talk.settle(s, at); // talk: new friends, growing up
    days.settle(s, at); // days: who has something to tell her
    return s;
  }
  // s.memorial holds whoever an older version of the zoo let go, before 4.26. They come home, the first time this
  // code moves that zoo on: the same name, looks and age, well fed and well. Their nature, memories and friendships were never kept,
  // so those begin anew, under a new id. The list is emptied as they come, so nobody comes twice; one who is somehow here already is
  // not made again. They only take free places (the same limit as for the zoo's own babies, a place kept for every egg): the others
  // wait in the list, which the book shows as being on their way, and come as soon as there is room. Nothing that is there changes.
  function comeHome(s, at){
    s.events = s.events.filter(e => e.k !== 'farewell'); // a goodbye nobody has seen yet is not shown any more
    if (!Array.isArray(s.memorial) || !s.memorial.length || s.first.on) return; // a new player finds their way round first
    const same = (a, m) => looks(a.genes) === looks(m.genes) && (!a.name || a.name === m.name || m.name === kindName(m)), ids = [], wait = [];
    for (const m of s.memorial){
      if (!m || !m.genes || !(m.genes.sp === 'hybrid' || BY_SP[m.genes.sp])){ if (m) wait.push(m); continue; } // cannot be drawn: kept as it is
      if (s.animals.some(a => a.alive && same(a, m))) continue;
      if (living(s) + s.eggs.length >= MAX_ANIMALS + 2){ wait.push(m); continue; }
      const stage = [0, 1, 2].includes(m.stage) ? m.stage : 0, was = stage ? GROW[stage - 1] : { xp: 0, age: 0 }, genes = copy(m.genes), coats = s.coats.slice(), name = cleanText(m.name || '', NAME_MAX);
      const a = makeAnimal(s, genes, { at, extra: { stage, xp: was.xp, name: name === kindName({ genes, stage }) ? '' : name, food: 90, joy: 90, clean: 90 } }); s.coats = coats; // its coat is in the book already
      a.born = Math.max(Math.min(s.created, at), Math.min(at, m.at || at) - was.age);
      if (genes.wear){ delete genes.wear.patch; for (const k of Object.keys(genes.wear)) if (Things.free(s, genes.wear[k]) < 1) delete genes.wear[k]; if (!Object.keys(genes.wear).length) delete genes.wear; } // its bow, unless somebody else wears that now
      s.animals.push(a); ids.push(a.id);
    }
    s.memorial = wait; if (ids.length) event(s, { k: 'home', ids });
  }
  const looks = g => JSON.stringify([g.sp, g.kind, g.fur, g.belly, g.dark, g.body, g.ears, g.snout, g.tail, g.mark, g.extra, g.morph || '']);
  function hatch(s, e, at){
    if (living(s) >= MAX_ANIMALS + 2 && !e.boom) return; // a full zoo still takes its own babies, up to two over; the next egg waits until there is room
    s.eggs = s.eggs.filter(x => x !== e);
    const a = makeAnimal(s, e.genes, { at, extra: { parents: e.parents, where: 'house', food: 70, joy: 80, clean: 80 } });
    if (e.boom) a.boom = 1; // one of the three from chapter nine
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
      liv.grown(a); // living: the way it was raised shows
      s.hearts += 20;
      count(s, 'grow'); count(s, 'grow' + a.stage);
      event(s, { k: 'grow', id: a.id, stage: a.stage, from, to: kindName(a), genes: a.genes, name: a.name });
    }
  }
  const placesKit = s => ({ event: e => event(s, e), count: (k, n) => count(s, k, n) }); // what zoo/places.js may do to a zoo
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
      const morph = speciesGenes(sp, 'rescue:' + (d * 10 + out.length) + ':' + s.created).morph;
      out.push({ id: d * 10 + out.length, sp, morph: morph || null, name: (morph ? BY_MORPH[morph].name + ' ' : '') + BY_SP[sp].names[0], story: BY_SP[sp].home, need: trouble.need, trouble, taken: s.rescue.day === d && s.rescue.taken.includes(d * 10 + out.length) });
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
      { text: 'Get a love nest, or borrow one, and put it in the house.', has: 'decor', item: 'nest' },
      { text: 'Pair two grown-ups. They can be different kinds!', do: 'pair' },
      { text: 'Wait for the egg to hatch.', do: 'hatch' },
    ], end: { title: 'A brand new kind of animal', text: 'Nobody has ever seen one of these before. Nobody but you.', hearts: 80 } },
    { id: 'storm', name: 'The Big Storm', steps: [
      { text: 'A storm is coming. Make the house cozy: four cozy things.', has: 'cozy', n: 4 },
      { text: 'Bring at least six animals inside.', has: 'inside', n: 6 },
      { text: 'Get everyone fed, clean and happy at the same time.', has: 'allwell' },
    ], end: { title: 'Safe and warm', text: 'The wind howled all night. Inside, nobody even noticed.', hearts: 80 } },
    { id: 'forever', name: 'Forever Homes', steps: [
      { text: 'Leave something on the neighbours\u2019 shelf.', do: 'share' },
      { text: 'Find a grown-up a forever home.', do: 'rehome' },
      { text: 'Welcome three more babies from the rescue board.', do: 'adopt', n: 3 },
    ], end: { title: 'The heart of the zoo', text: 'Some stay, some go on to new homes. All of them were loved here first. It turns out that love is the one thing that you can give away and still have.', hearts: 100 } },
  ];

  // ===== STORY, PART TWO: chapters 7 to 12, the people in them, and letters from forever homes =====
  // Everything here is appended: the first six chapters are untouched, and a save that finished them moves on to chapter 7.
  // New save fields, each made when first needed (an old save simply lacks them; letters comes from upgrade): letters, post, and in story: opened, films,
  // patient, trail, hunt, lost, dug, tour. film: true gives a chapter a cutscene at its start and its end; after: one in between.
  const PEOPLE = {
    vet: { name: 'Dr. Moss', note: 'The vet from down the hill. His grandmother\u2019s village is in the mountains of Kabylia, so he says "azul" for hello. Has looked after everything from ants to elephants. The ants pay in crumbs.' },
    post: { name: 'Wren', note: 'Learned to carry the post on the stairs of the Casbah of Algiers. Brings letters, and quite often someone small in the bicycle basket.' },
    kid: { name: 'Olive', note: 'Lives next door, with boots, a notebook, a magnifying glass and a grandmother, Lalla Zohra. Named after a very old tree.' },
  };
  ARCS.push(
    { id: 'vet', name: 'The Vet\u2019s Visit', film: true, who: 'vet', steps: [
      { text: 'Dr. Moss is here. Bring him three animals for a check-up.', do: 'checkup', n: 3 },
      { text: 'He heard a tiny sniffle. Give the poorly one its medicine.', has: 'patientwell', enter: 'sniffle' },
      { text: 'Doctor\u2019s orders: play three times.', do: 'play', n: 3 },
    ], end: { title: 'Fit as a fiddle', text: 'Shiny noses, full tummies, and one doctor who has promised to come back for the biscuits.', hearts: 90 } },
    { id: 'duckling', name: 'The Lost Duckling', film: true, who: 'kid', steps: [
      { text: 'A duckling is lost in the yard. Follow three clues.', do: 'clue', n: 3, enter: 'trail' },
      { text: 'Shh. Something is peeping. Find its hiding place.', do: 'found', after: 'duckling-found' },
      { text: 'Give the duckling a name.', has: 'lostnamed' },
      { text: 'It has had a long day. Feed the duckling.', has: 'lostfed' },
    ], end: { title: 'Case closed', text: 'One lost duckling, found. It follows you everywhere now. That seems fair.', hearts: 90 } },
    { id: 'boom', name: 'Baby Boom', film: true, who: 'post', steps: [
      { text: 'Three eggs need somewhere soft. Have a love nest in the house.', has: 'decor', item: 'nest' },
      { text: 'Tuck all three eggs into the nest.', do: 'tuck' },
      { text: 'Keep busy until all three hatch. It takes a few hours.', do: 'hatch', n: 3 },
      { text: 'Give all three babies a name.', has: 'boomnamed' },
      { text: 'Three times the hugs: cuddle three times.', do: 'cuddle', n: 3 },
    ], end: { title: 'One, two, three', text: 'Three new voices at breakfast. The house has never been louder, or happier.', hearts: 100 } },
    { id: 'snow', name: 'The Big Snow', film: true, who: 'vet', steps: [
      { text: 'Snow is coming. Make the house extra cozy: six cozy things.', has: 'cozy', n: 6 },
      { text: 'Bring everyone in from the cold. Eight inside will do.', has: 'tuckedin', n: 8 },
      { text: 'Dig out the three snowdrifts in the yard.', do: 'dig', n: 3, enter: 'drifts', after: 'snow-dug' },
      { text: 'Everyone is hungry after a snow day. Serve five meals.', do: 'feed', n: 5 },
    ], end: { title: 'Snowed in, together', text: 'The road will be clear tomorrow. Nobody is in any hurry.', hearts: 100 } },
    { id: 'letters', name: 'Letters from Forever Homes', film: true, who: 'post', steps: [
      { text: 'Wren has a sack of post for you. Read three letters.', do: 'letter', n: 3, enter: 'sack' },
      { text: 'Write back to one of them.', do: 'reply' },
      { text: 'Hang up a picture frame for your favourite drawing.', has: 'decor', item: 'frame' },
    ], end: { title: 'Still family', text: 'They grew up, they moved out, and they wrote home. That is more than most people manage.', hearts: 110 } },
    { id: 'openday', name: 'Open Day', film: true, who: 'kid', steps: [
      { text: 'Visitors are coming! Have ten things out in the house.', has: 'placed', n: 10 },
      { text: 'Get six animals fed, clean and happy.', has: 'shining', n: 6 },
      { text: 'Open the gate.', do: 'open', after: 'openday-open' },
      { text: 'Introduce five visitors to an animal they will love.', do: 'tour', n: 5 },
      { text: 'Gather everybody for one big photo.', do: 'photo' },
    ], end: { title: 'A home for everyone', text: 'Every chapter is done, and the gate stays open. There is always someone out there who needs a zoo.', hearts: 200 } },
  );

  // what a step can ask for beyond the first six chapters. Each one can always be reached: an animal that has left
  // the zoo never blocks a step, and counts bend to how many animals there are
  const wellKept = a => a.food >= 60 && a.clean >= 60 && a.joy >= 60 && !a.sick;
  const STORY_HAS = {
    patientwell: s => { const a = animal(s, s.story.patient); return !a || !a.sick; },
    lostnamed: s => { const a = animal(s, s.story.lost); return !a || !!a.name; },
    lostfed: s => { const a = animal(s, s.story.lost); return !a || a.food >= 60; },
    boomnamed: (s, st, alive) => alive.every(a => !a.boom || !!a.name),
    tuckedin: (s, st, alive) => alive.length > 0 && alive.filter(a => PL.indoors(a.where)).length >= Math.min(st.n, alive.length),
    placed: (s, st) => s.decor.placed.length >= st.n,
    shining: (s, st, alive) => alive.length > 0 && alive.filter(wellKept).length >= Math.min(st.n, alive.length),
  };

  // places in the yard, in tiles. clue: what points there; find: what is there; dud: what is there when it is the wrong place
  const SPOTS = [
    { id: 'pond', name: 'the pond', x: 21, y: 8, clue: 'Wet footprints. Very small ones. They go toward the water.', find: 'Ripples, and one yellow feather going round and round.', dud: 'Only a frog. It would like some privacy.' },
    { id: 'sign', name: 'the signpost', x: 8, y: 10, clue: 'A trail of crumbs leads to the thing with a heart on it.', find: 'Somebody has been nibbling the corner of the sign.', dud: 'It says WELCOME. It has not seen anything.' },
    { id: 'gate', name: 'the gate', x: 15, y: 17, clue: 'A tiny scrap of fluff, blowing down the path to the way out.', find: 'Muddy webbed prints. They stop, turn round, and come back.', dud: 'Shut tight. Good. Nobody left this way.' },
    { id: 'oak', name: 'the old tree', x: 13, y: 18, clue: 'Something went where the shade is widest and the path runs beside it.', find: 'A dropped berry with one very small bite in it.', dud: 'A squirrel gives you a look. You were not invited.' },
    { id: 'hedge', name: 'the far hedge', x: 4, y: 13, clue: 'A peep, a long way off to the west, near the leaves.', find: 'The leaves are still wobbling. You just missed it!', dud: 'A hedge. A very good hedge. Just a hedge.' },
    { id: 'berries', name: 'the berry bush', x: 23, y: 11, clue: 'There is berry juice on the grass, over past the pond.', find: 'Half the low berries are gone. All the high ones are fine.', dud: 'Three berries and a snail. The snail got here first.' },
  ];
  const BY_SPOT = Object.fromEntries(SPOTS.map(x => [x.id, x]));
  const DRIFTS = [{ id: 'door', name: 'the front step', x: 7, y: 9 }, { id: 'path', name: 'the long path', x: 18, y: 12 }, { id: 'gate', name: 'the gate', x: 15, y: 16 }];

  // the five who come on Open Day. likes(a): the animal they are hoping for (anyone will do; the right one is worth more)
  const VISITORS = [
    { id: 'bea', name: 'Bea, aged five', wish: 'I want to meet somebody smaller than me.', yes: 'It IS smaller than me! I am the big one now.', no: 'That one is quite big. I like it. I will stand over here.', likes: a => a.stage === 0 },
    { id: 'joe', name: 'Grandpa Joe', wish: 'I was a ferryman for forty years. Got anyone who likes the water?', yes: 'Look at that. A born sailor. Better than me, and I had a boat.', no: 'Not a swimmer, eh? Never mind. Neither was my first mate.', likes: a => lovesWater(a) },
    { id: 'ada', name: 'Ada from the choir', wish: 'I would love a good listener. You know. Ears.', yes: 'Oh, those EARS. I sang it a whole verse and it heard every word.', no: 'Small ears, big heart. It hummed along at the end.', likes: a => ['big', 'huge', 'long', 'fluffy', 'bat', 'spear', 'leaf'].includes(a.genes.ears) },
    { id: 'max', name: 'Max, who is thirteen', wish: 'Is there anyone here who is, like, also having a weird year?', yes: 'It tripped over its own feet and pretended it meant to. I feel so seen.', no: 'It just sat with me for a bit. That was good, actually.', likes: a => a.stage === 1 },
    { id: 'ida', name: 'Professor Ida', wish: 'I have a book of every animal there is. Show me one that is not in it.', yes: 'Not on page one. Not on ANY page. I shall need a bigger book!', no: 'Page forty-one! Though the picture does not do it justice at all.', likes: a => a.genes.sp === 'hybrid' },
  ];

  const CHECKUPS = [
    'Heartbeat: thumpy. Ears: the usual number. Splendid.', 'Says "aah" beautifully. Tried to eat the little torch.', 'Knees: bouncy. Toes: all present. Very good toes.',
    'Weighs exactly as much as it should, plus one biscuit.', 'Nose: cold. Mood: warm. That is the right way round.', 'Ticklish. Extremely ticklish. We had to stop for a moment.',
    'Eyes bright as buttons. Followed my finger, then licked it.', 'Fell asleep halfway through. I take that as a compliment.', 'A model patient. It held my hand, not the other way about.',
  ];

  // ---------- letters ----------
  // A family writes three times: soon after, when things have settled, and much later. {n} is the animal's name.
  const LETTER_AFTER = [DAY, 6 * DAY, 20 * DAY], POST_GAP = 6 * HOUR, MAX_LETTERS = 80;
  const FAMILIES = [
    { id: 'lighthouse', from: 'The lighthouse keepers', bodies: [
      '{n} has arrived! We showed {n} the big lamp, and {n} showed us how to sleep right underneath it.',
      '{n} has learned when the boats come in, and waits on the rocks to say hello. The captains all wave back.',
      'There was a thick fog last week. {n} sat up with us all night. Every single boat got home.'] },
    { id: 'bakery', from: 'Everyone at the corner bakery', bodies: [
      '{n} is settling in well. We have moved the buns to a higher shelf. We will be moving them again.',
      '{n} has a favourite spot by the oven and a favourite customer, who is anyone holding a bag.',
      'We named a bun after {n}. It is round and a bit lopsided, and it sells out by nine every morning.'] },
    { id: 'farm', from: 'The family at Buttercup Farm', bodies: [
      'We gave {n} the best stall. {n} prefers the wheelbarrow. So the wheelbarrow has a pillow in it now.',
      '{n} has made friends with the hens. They have meetings. We are not told what about.',
      'It is harvest time, and {n} helped by sitting on every single hay bale to check it. All good, apparently.'] },
    { id: 'treehouse', from: 'Sam and both dads, up the tree', bodies: [
      'We built a little lift so {n} can get up to the treehouse. {n} goes up and down all day just for fun.',
      '{n} and I have a club. The password is a secret, but {n} says it to everyone.',
      'I had to do a talk at school about my hero. I did mine about {n}. I got a star, so I gave {n} half.'] },
    { id: 'boat', from: 'All aboard the Marmalade', bodies: [
      '{n} was not sure about living on a boat. Then we passed some ducks. {n} is now very sure.',
      '{n} has a tiny life jacket and takes the job of lookout seriously. Yesterday we were warned about a leaf.',
      'We have been down the whole river and back. At every bridge {n} looks up, and then looks at us. We are still here, {n}.'] },
    { id: 'flat', from: 'Mrs. Bell, flat 12', bodies: [
      'It was a quiet flat before {n} came. I had forgotten how nice it is to say good morning to somebody.',
      '{n} has met all the neighbours now. We have tea on the stairs on Sundays. That was never a thing before {n}.',
      'I knitted {n} a scarf. {n} brought me my slippers. I believe we are even, and I believe we are very happy.'] },
    { id: 'library', from: 'Your friends at the little library', bodies: [
      '{n} came to story time and sat in the front row. Nobody minded that {n} snored at the exciting part.',
      '{n} has a library card. The photo is mostly nose.',
      'A very shy boy read a whole book out loud today, to {n}. He is coming back tomorrow. So are we all.'] },
    { id: 'garden', from: 'The Rosewoods, with muddy hands', bodies: [
      '{n} helped with the planting. {n} also helped with the digging up. We are calling it teamwork.',
      'The sunflowers are taller than the shed. {n} sits underneath and looks extremely proud.',
      'We saved the first strawberry of the year for {n}. {n} carried it round for an hour, then gave it back to us.'] },
    // new ones only ever go at the end, and a home that has written before keeps its family (homeLetter)
    { id: 'terrace', from: 'Yamina and the whole house, Casbah of Algiers', bodies: [
      '{n} is here! Our house has a hundred steps, and then a roof with the sea at the end of it. {n} looked at the steps, looked at the sea, and has decided to live on the roof.',
      'The neighbours hang out their washing on the next roof, and {n} helps. There is one sock that we have all agreed not to talk about.',
      'On summer nights everybody comes up here with a melon and a chair. Nobody is invited. Nobody ever was. {n} goes round and sits with each of them for a while, like a host.'] },
    { id: 'palms', from: 'The gardeners under the palms, Touat', bodies: [
      '{n} has arrived, after a very long road. We gave {n} dates. {n} gave us back the stones, in a very neat row.',
      'Our water walks for miles in the dark, under the sand, before it comes up here. Then it is measured, so that every garden gets its share. {n} watches the measuring each time, and has not found a mistake yet.',
      'It was a hot year. No garden went dry, because no garden drank first. {n} sleeps in the shade of a palm that my grandfather planted. He never sat under it. I think of him, and I move over for {n}.'] },
    { id: 'press', from: 'Everybody at the olive press, up the mountain', bodies: [
      'Azul from Kabylia! {n} came on the same day as the olives. So {n} has met the whole village, and the whole village was carrying something.',
      'We pick together, and we begin with the trees of whoever has the fewest hands. Nobody is paid, and everybody is fed. {n} does not pick. {n} lies down in the net, and we work around {n}.',
      'It snowed up here. Somebody had cleared our step before we woke up, so we cleared the next one. {n} walked down the whole street, to make sure that it was joined up.'] },
  ];
  // the people of the story write too, so there is always something in the sack
  const FRIENDS = [
    { who: 'post', from: 'Wren', body: 'This is me writing to say there is a letter for you. It is this one. I carried it up my own stairs and back down again, so that it would feel like a real one.' },
    { who: 'vet', from: 'Dr. Moss', body: 'A follow-up on my last visit: everyone is well. I left my hat. Please tell whoever is sleeping in it that they may keep it. My grandmother would say that it was theirs all along, and I was only bringing it.' },
    { who: 'kid', from: 'Olive', body: 'I live next door, so I could have just told you this. But letters are better. You are my favourite zoo. I have been to one zoo.' },
  ];
  // Olive's grandmother writes as well, now and then, once chapter eleven has begun. In this order: they grow on each other
  const ZOHRA = [
    'I am Olive\u2019s grandmother. This plate is yours. It came to me full, so it cannot go home empty: that is the law where I come from, and nobody ever had to write it down. There are dates on it. Now it is your turn. I am sorry. It never ends. That is what it is for.',
    'When I was small, all the roofs in our street in Algiers touched. You could visit everybody and never once come down. My mother went out for salt and came back with salt, news, and somebody else\u2019s baby. People think that a city is walls. It is who you can ask for salt.',
    'I am mending a coat. It was my brother\u2019s, then my son\u2019s, and now it is Olive\u2019s. They tell me that a new one is cheaper. I am sure. But a new one has never met any of us. There is still sand in the left pocket, from a day at the sea in 1971. I sew around it.',
    'At home they say that a debt turns your cheeks pale, even if it is only two dirhams. So in our street nobody lent anything. They forgot it. Every winter our neighbour forgot a sack of flour at our door, and my mother forgot her jam at theirs. Terrible memories, all of them. I have never known such kind people.',
    'In July 1962 I was seven, and Algeria was free. Everybody came out to sing. It went on for days. Nobody could find their shoes, or their own children, and nobody minded whose they were feeding. My aunt made the youyou until her voice was gone, and then she clapped. They had told me that freedom was a very big thing. It was. It was everybody, outside, at the same time.',
    'Olive asked me how long an olive tree takes. I said that you plant one for your grandchildren. Olive was quiet for a long time, and then asked who had planted ours. I did not know the name. So we opened the window and said thank you anyway, in the direction of the mountains.',
  ], ZOHRA_GAP = 5 * DAY;
  const REPLIES = [
    'Thank you for loving them. Give them a kiss on the nose from me.',
    'I read this one out loud to everybody here. We all cheered.',
    'There is always a bed here if you want to visit. And cake.',
  ];
  function letterText(l){
    if (l.who === 'zohra') return { from: 'Lalla Zohra', body: ZOHRA[l.n % ZOHRA.length], place: ['desk', 'terrace', 'desk', 'desk', 'terrace', 'press'][l.n % ZOHRA.length] };
    const f = l.who ? FRIENDS.find(x => x.who === l.who) : FAMILIES[l.fam % FAMILIES.length];
    if (!f) return { from: 'A friend', body: 'Hello from all of us.', place: 'garden' };
    return { from: f.from, body: (l.who ? f.body : f.bodies[l.n % f.bodies.length]).split('{n}').join(l.name), place: l.who ? 'desk' : f.id };
  }
  function addLetter(s, l, at){
    s.letters.push(Object.assign({ id: s.nextId++, at, read: false, reply: -1 }, l));
    while (s.letters.length > MAX_LETTERS){ const i = s.letters.findIndex(x => x.read); s.letters.splice(i < 0 ? 0 : i, 1); }
  }
  function homeLetter(s, h, at){
    addLetter(s, { name: h.name, kind: h.kind, genes: h.genes, fam: h.fam = Number.isInteger(h.fam) ? h.fam : hash(h.name + ':' + h.at) % (h.sent ? 8 : FAMILIES.length) /* there were eight up to 4.30 */, n: h.sent || 0 }, at);
    h.sent = (h.sent || 0) + 1;
  }
  // after chapter eleven begins, the post keeps coming: one letter at a time, never a flood
  function postRound(s, at){
    if (!s.post || at - s.post < POST_GAP) return;
    const h = s.homes.find(x => (x.sent || 0) < LETTER_AFTER.length && at - x.at >= LETTER_AFTER[x.sent || 0]);
    if (!h){ // a quiet day for the families: Lalla Zohra's turn
      const n = s.story.zohra || 0, last = s.story.zohraAt || s.post; if (n >= ZOHRA.length || at - last < ZOHRA_GAP || !s.animals.some(a => a.alive)) return;
      s.story.zohra = n + 1; s.story.zohraAt = at; const a = s.animals.filter(x => x.alive)[n % s.animals.filter(x => x.alive).length]; addLetter(s, { who: 'zohra', name: 'Lalla Zohra', kind: '', genes: a.genes, fam: 0, n }, at); event(s, { k: 'letter', name: 'Lalla Zohra', who: 'zohra' }); return;
    }
    s.post = at; homeLetter(s, h, at);
    event(s, { k: 'letter', name: h.name });
  }

  // ---------- chapters beginning and steps changing ----------
  function film(s, id, extra){
    const e = Object.assign({ k: 'story', scene: id }, extra);
    event(s, e);
    s.story.films = (s.story.films || []).filter(x => x.scene !== id).concat([Object.assign({}, e, { k: undefined })]);
  }
  // a chapter with a film begins once. An old save that had finished chapter six begins chapter seven here, and what was done
  // in free play since then does not count toward it
  function begin(s, at){
    const arc = ARCS[s.story.arc];
    if (!arc || !arc.film || s.story.opened === arc.id) return;
    s.story.opened = arc.id; s.story.step = 0; s.story.base = Object.assign({}, s.stats);
    film(s, arc.id + '-start');
    enter(s, arc.steps[0], at);
  }
  function stepped(s, was, next){
    if (was.after) film(s, was.after, was.after === 'duckling-found' ? { genes: (animal(s, s.story.lost) || {}).genes } : null);
    if (next) enter(s, next, s.last);
  }
  function enter(s, st, at){
    const r = rng('story:' + st.enter + ':' + s.created), alive = s.animals.filter(a => a.alive);
    if (st.enter === 'sniffle'){ // somebody sturdy: a sniffle is a sniffle, never a danger
      const best = alive.slice().sort((x, y) => (y.sick - x.sick) || y.health - x.health || x.id - y.id)[0];
      if (best){ best.sick = true; best.health = Math.max(best.health, 80); s.story.patient = best.id; }
    }
    if (st.enter === 'trail'){
      const left = SPOTS.map(x => x.id), out = [];
      while (out.length < 4) out.push(left.splice(Math.floor(r() * left.length), 1)[0]);
      s.story.trail = out; s.story.hunt = 0;
    }
    if (st.enter === 'drifts') s.story.dug = [];
    if (st.enter === 'sack'){
      s.post = at;
      for (const h of s.homes.slice(-5)) if ((h.sent || 0) < LETTER_AFTER.length) homeLetter(s, h, at);
      const some = alive[0], genes = some ? some.genes : speciesGenes('bear', 'letter');
      for (const f of FRIENDS) if (s.letters.filter(l => !l.read).length < 3 || f.who === 'post') addLetter(s, { who: f.who, name: f.from, kind: '', genes, fam: 0, n: 0 }, at);
    }
  }
  function storyTick(s, at){ begin(s, at); postRound(s, at); }
  // the admin's test button moves these back with everything else
  function storySkip(s, dt){ if (s.post) s.post -= dt; if (s.story.zohraAt) s.story.zohraAt -= dt; for (const h of s.homes) h.at -= dt; }

  // what the page may show of the search: the clue for the next place, not the whole trail
  function huntView(s){
    const st = nowDoing(s); if (st !== 'clue' && st !== 'found') return null;
    const i = s.story.hunt || 0, next = BY_SPOT[(s.story.trail || [])[i]];
    return { found: i, clue: next ? next.clue : '', last: st === 'found' };
  }
  function tourView(s){ return nowDoing(s) === 'tour' ? VISITORS[(s.story.tour || 0) % VISITORS.length] : null; }
  const nowDoing = s => { const arc = ARCS[s.story.arc], st = arc && arc.steps[s.story.step]; return st ? st.do || st.has : null; };

  // ---------- what the keeper does in these chapters: {type: 'story', do, ...} ----------
  // Each only works while its step is the one to do, so nothing can be claimed early or twice.
  function storyAct(s, a, at){
    if (typeof a.do !== 'string') return fail('That did not make sense.');
    const now = nowDoing(s), one = () => isInt(a.id, 1, 1e9) ? animal(s, a.id) : null;
    if (a.do === 'letter' || a.do === 'reply'){
      const l = isInt(a.id, 1, 1e9) && s.letters.find(x => x.id === a.id); if (!l) return fail('That letter is not here.');
      if (a.do === 'letter'){
        if (!l.read){ l.read = true; s.hearts += 4; count(s, 'letter'); }
        return okay();
      }
      if (!l.read) return fail('Read it first!');
      if (l.reply >= 0) return fail('You already wrote back.');
      if (!isInt(a.reply, 0, REPLIES.length - 1)) return fail('That did not make sense.');
      l.reply = a.reply; s.hearts += 3; count(s, 'reply');
      return okay();
    }
    if (a.do === 'search'){
      if (now !== 'clue' && now !== 'found') return fail('Nobody is hiding just now.');
      const spot = typeof a.spot === 'string' && SPOTS.find(x => x.id === a.spot); if (!spot) return fail('There is no such place.');
      if (spot.id !== s.story.trail[s.story.hunt]) return okay({ hit: false, note: spot.dud });
      s.story.hunt++;
      if (now === 'clue'){ count(s, 'clue'); return okay({ hit: true, note: spot.find }); }
      // found: it joins the zoo even when the zoo is full, since it was addressed to you
      const x = makeAnimal(s, speciesGenes('duck', 'lost:' + s.created), { at, extra: { food: 30, joy: 45, clean: 40, health: 100 } });
      s.animals.push(x); s.story.lost = x.id; count(s, 'found');
      return okay({ hit: true, note: 'Peep!', id: x.id });
    }
    if (now !== a.do) return fail('Not just now. The story will get there.');
    switch (a.do){
      case 'checkup': {
        const x = one(); if (!x) return fail('That animal is not here.');
        const d = dayOf(at); if (x.seen === d) return fail((x.name || 'That one') + ' has been seen today. Who is next?');
        x.seen = d; x.health = clamp(x.health + 10, 0, 100); x.joy = clamp(x.joy + 5, 0, 100); s.hearts += 2; count(s, 'checkup');
        return okay({ note: CHECKUPS[(x.id + s.stats.checkup) % CHECKUPS.length] });
      }
      case 'tuck': {
        if (!s.decor.placed.some(p => p.item === 'nest')) return fail('Put the love nest out first.');
        if (s.eggs.length) return fail('The nest is busy. Let the egg in it hatch first.');
        const r = rng('boom:' + s.created), ids = SPECIES.map(x => x.id);
        for (let i = 0; i < 3; i++){
          const p = ids.splice(Math.floor(r() * ids.length), 1)[0], q = ids.splice(Math.floor(r() * ids.length), 1)[0];
          s.eggs.push({ id: s.nextId++, genes: hybridGenes(speciesGenes(p, 'boom:p' + i + s.created), speciesGenes(q, 'boom:q' + i + s.created), 'boom:' + i + ':' + s.created), parents: [], laid: at, hatch: at + EGG_TIME + i * 6e5, boom: 1 });
        }
        count(s, 'tuck'); return okay();
      }
      case 'dig': {
        const d = typeof a.spot === 'string' && DRIFTS.find(x => x.id === a.spot); if (!d) return fail('There is no snow there.');
        s.story.dug = s.story.dug || [];
        if (s.story.dug.includes(d.id)) return fail('That one is clear already.');
        s.story.dug.push(d.id); count(s, 'dig');
        return okay({ note: ['One down. Your nose is pink.', 'Two! Somebody small is making a snow angel.', 'Clunk. That is not snow. That is a van!'][s.story.dug.length - 1] });
      }
      case 'open': s.story.tour = 0; count(s, 'open'); return okay();
      case 'tour': {
        const x = one(); if (!x) return fail('That animal is not here.');
        const v = tourView(s), hit = !!v.likes(x);
        s.story.tour = (s.story.tour || 0) + 1; s.hearts += hit ? 12 : 5; x.joy = clamp(x.joy + 10, 0, 100); count(s, 'tour');
        return okay({ hit, who: v.name, note: hit ? v.yes : v.no });
      }
      case 'photo': count(s, 'photo'); return okay();
    }
    return fail('That did not make sense.');
  }
  // ===== end of STORY, PART TWO =====

  function stepDone(s, st){
    const delta = k => (s.stats[k] || 0) - (s.story.base[k] || 0);
    if (st.do){
      const k = st.do + (st.sp ? ':' + st.sp : '') + (st.teen ? ':teen' : '');
      // chapter one names five animals. What was done for one of them before its step came counts too, and so does one that is no
      // longer here: else a keeper who gave the medicine first, or who lost the hippo, could never go on
      if (st.sp && s.story.arc === 0) return (s.stats[k] || 0) >= 1 || !s.animals.some(a => a.alive && !(Tale && s.monkey && s.monkey.grew === 3 && s.monkey.id === a.id) && (a.sp === st.sp || (a.genes.kind || []).includes(st.sp)));
      return delta(k) >= (st.n || 1);
    }
    const alive = s.animals.filter(a => a.alive);
    switch (st.has){
      case 'decor': return s.decor.placed.some(p => p.item === st.item);
      case 'stage': return alive.some(a => (Tale ? Tale.ageOf(s, a) : a.stage) >= st.stage);
      case 'grownups': return alive.filter(a => (Tale ? Tale.ageOf(s, a) : a.stage) === 2).length >= st.n;
      case 'cozy': return s.decor.placed.filter(p => BY_DECOR[p.item] && BY_DECOR[p.item].cozy).length >= st.n;
      case 'inside': return alive.filter(a => PL.indoors(a.where)).length >= st.n;
      case 'allwell': return alive.length >= 3 && alive.every(a => a.food >= 60 && a.clean >= 60 && a.joy >= 60 && !a.sick);
      case 'hearts': return s.hearts >= st.n;
    }
    if (Object.prototype.hasOwnProperty.call(STORY_HAS, st.has)) return STORY_HAS[st.has](s, st, alive);
    return false;
  }
  function advance(s){
    for (let guard = 0; guard < 20; guard++){
      const arc = ARCS[s.story.arc];
      if (!arc) return;
      const st = arc.steps[s.story.step];
      if (!st){
        s.story.done.push(arc.id); s.hearts += arc.end.hearts;
        if (arc.film) film(s, arc.id + '-end');
        event(s, { k: 'arc', arc: arc.id, title: arc.end.title, text: arc.end.text });
        PL.opened(s, arc.id, placesKit(s)); // places: an area may open with it
        s.story.arc++; s.story.step = 0; s.story.base = Object.assign({}, s.stats);
        begin(s, s.last);
        continue;
      }
      if (waiting(s)) return; // first day: whoever this step is about is still in the basket
      if (!stepDone(s, st)) return;
      s.story.step++; s.story.base = Object.assign({}, s.stats);
      stepped(s, st, arc.steps[s.story.step]);
    }
  }
  function storyView(s){
    const arc = ARCS[s.story.arc];
    return { arc: arc ? arc.id : null, name: arc ? arc.name : 'Free roam', chapter: s.story.arc + 1, chapters: ARCS.length, step: s.story.step,
      steps: arc ? arc.steps.map(x => x.text) : [], done: s.story.done.slice(), finished: !arc };
  }

  // ---------- BEGIN first day (zoo/first.js) ----------
  // A new player meets the five one at a time: each comes out of the basket when chapter one gets to it, and is made at that
  // moment, so nobody goes hungry unseen. s.first: {on: still being shown round, met: [species], seen: {what was explained: true}}.
  // seen also remembers which minigames were explained (how-bath, ...), for every player, old zoos included.
  const FIRST_NEED = { otter: { food: 55, joy: 45 }, monkey: { sick: true, health: 80 }, hippo: { food: 22, joy: 45 }, duck: { clean: 22 }, bear: { joy: 18 } };
  // the one in the basket whose turn it is, or null
  function waiting(s){ const st = s.first && s.first.on && s.story.arc === 0 && ARCS[0].steps[s.story.step]; return st && st.sp && !s.first.met.includes(st.sp) ? st.sp : null; }
  function outOfBasket(s, sp, at){
    const x = makeAnimal(s, speciesGenes(sp, 'start:' + sp + ':' + s.created), { at, extra: Object.assign({ nature: START_NATURE[sp] }, FIRST_NEED[sp]) });
    s.animals.push(x); s.first.met.push(sp); return x;
  }
  function firstAct(s, a, at){
    if (a.do === 'meet'){ const sp = waiting(s); return sp ? okay({ id: outOfBasket(s, sp, at).id }) : fail('Nobody is waiting in the basket just now.'); }
    if (a.do === 'seen'){
      if (typeof a.what !== 'string' || !/^(how-)?[a-z]{1,16}$/.test(a.what)) return fail('That did not make sense.');
      if (Object.keys(s.first.seen).length < 60) s.first.seen[a.what] = true;
      return okay();
    }
    if (a.do === 'done'){ // shown round, or no wish to be: everyone comes out and every button is there
      if (s.first.on) for (const sp of STARTERS) if (!s.first.met.includes(sp)) outOfBasket(s, sp, at);
      s.first.on = false; return okay();
    }
    return fail('That did not make sense.');
  }
  // a zoo that was opened by an older version and never touched: it may as well begin with the first day
  const untouched = s => !s.first && s.story.arc === 0 && s.story.step === 0 && !Object.keys(s.stats).length && !s.decor.placed.length && !s.homes.length
    && s.animals.every(a => !a.name && STARTERS.includes(a.sp));
  // ---------- END first day ----------

  // ---------- what the keeper does ----------
  const fail = error => ({ ok: false, error });
  const okay = (extra) => Object.assign({ ok: true }, extra);
  function animal(s, id){ return s.animals.find(a => a.alive && a.id === id); }
  function care(s, a, kind, xp, hearts = 1){
    a.xp += xp; s.hearts += hearts;
    count(s, kind); count(s, kind + ':' + a.sp); for (const k of a.genes.kind || []) if (k !== a.sp) count(s, kind + ':' + k);
    if (a.stage === 1) count(s, kind + ':teen');
    liv.cared(s, a, kind); // living
  }
  const cleanName = n => String(n).replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const decorOf = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(BY_DECOR, id) ? BY_DECOR[id] : null; // 'constructor' is not a thing in the shop

  // a: {type, ...}. Returns {ok} or {ok:false, error}; changes s in place only when ok.
  function act(s, a, at, opts = {}){
    if (!a || typeof a.type !== 'string') return fail('That did not make sense.');
    tick(s, at); const poorly = talk.before(s); // talk
    const res = apply(s, a, at, opts);
    if (res.ok){ advance(s); for (const x of s.animals) if (x.alive) grow(s, x, at); advance(s); PL.advance(s, at, placesKit(s)); talk.did(s, a, at, poorly, res); days.did(s, a, at, res); }
    return res;
  }
  function apply(s, a, at, opts){
    if (a.type.startsWith('mini-')) return mini(s, a, at, opts); // the minigames: see their block below
    if (a.type.startsWith('word-')) return opts.words ? opts.words(s, a, at, { fail, okay, count, pay: puzPay, dayOf, rng, hash }) : fail('Puzzles are resting just now.'); // word games: the server has the words and the answers
    if (a.type.startsWith('puz-')) return opts.puz ? opts.puz(s, a, at, { fail, okay, count, pay: puzPay, dayOf }) : fail('Puzzles are resting just now.'); // little puzzles: zoo/puz-make.js, called by the server
    const placed = PL.act(s, a, at, placesKit(s)); if (placed) return placed; // places: visit, outbuy, outplace, outshift, outstow
    if (a.type.startsWith('world-')) return World.act(s, a, { day: dayOf(at), rng, count: n => count(s, n), fail }) || fail('That did not make sense.'); // world: wish, find
    if (a.type === 'inventor' && Inventor) return Inventor.act(s, a, at, { fail, okay, count, event, make: babyOne }); // the inventor
    if (a.type === 'monkey' && Tale) return Tale.act(s, a, at, { fail, okay, count, event, hash, make: grownOne }, opts); // monkey: its side story
    if (a.type === 'doc' && Doc) return Doc.act(s, a, at, { fail, okay, count, dayOf, SPECIES, kindOf: x => kindName(x).toLowerCase(), animal: (z, id) => isInt(id, 1, 1e9) ? animal(z, id) : null, // doctor: her office
      cure(z, x, stars){ x.sick = false; x.health = clamp(x.health + 25 + stars * 5, 0, 100); x.joy = clamp(x.joy + 6, 0, 100); care(z, x, 'medicine', 4 + stars * 2, 0); } });
    if (a.type.startsWith('hall-') && Hall) return Hall.act(s, a, at, { fail, okay, count, care, likesOf, dayOf }); // hall: the mess hall
    if (a.type.startsWith('trains-') && Trains) return Trains.act(s, a, at, { fail, okay, count, thing }); // trains: journeys to other places
    if (a.type.startsWith('wild-') && Wild) return Wild.act(s, a, at, { fail, okay, count, thing, day: dayOf(at) }); // wild: the mountain
    if (a.type === 'mind' && Mind) return Mind.act(s, a, at, { fail, okay, count }); // mind: the listening room
    if (a.type.startsWith('desk-')) return together(s, a, at, opts); // gifts and photos: see their block below
    if (a.type.startsWith('things-')) return Things.act(s, a, at, { animal, care, count, fail, okay, clamp, isInt, likesOf, natureOf, fed: liv.fed }); // things
    if (a.type.startsWith('share-')) return share.act(s, a, at); // share
    if (HB.isMine(a.type)) return HB.act(s, a, { fail, okay, count, animal, cleanName, WALLS, FLOORS, MAX: MAX_DECOR }, opts); // house: place, shift, stow, wall, floor, home-...
    const one = () => isInt(a.id, 1, 1e9) ? animal(s, a.id) : null;
    switch (a.type){
      case 'feed': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (typeof a.food !== 'string' || !FOOD_IDS.has(a.food)) return fail('That is not a food we have.');
        if (x.food >= 95) return fail((x.name || 'They') + ' is full!');
        const loves = likesOf(x).has(a.food);
        if (a.food === 'milk' && x.stage > 0) return fail('Milk is for babies. Try something crunchier.');
        const p = natureOf(x);
        x.food = clamp(x.food + (loves ? 40 : 18) + (p.meal || 0), 0, 100);
        x.joy = clamp(x.joy + (loves ? 10 : -4) + (p.mealJoy || 0), 0, 100);
        if (a.food === 'honey') x.joy = clamp(x.joy + 8, 0, 100);
        liv.fed(s, x, a.food, loves); // living
        care(s, x, 'feed', loves ? 3 : 1);
        if (loves && a.food !== 'milk') count(s, 'favourite');
        return okay({ said: loves ? 'yum' : 'meh' });
      }
      case 'play': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (x.joy >= 95) return fail((x.name || 'They') + ' is all played out. Try a cuddle.');
        if (x.food < 10) return fail('Too hungry to play. Food first!');
        const p = natureOf(x);
        x.joy = clamp(x.joy + (p.play || 30), 0, 100); x.clean = clamp(x.clean - 6, 0, 100); x.food = clamp(x.food - (p.playFood || 4), 0, 100);
        care(s, x, 'play', 3);
        return okay({ said: 'play' });
      }
      case 'bathe': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (x.clean >= 95) return fail('Already squeaky clean.');
        x.clean = 100; x.joy = clamp(x.joy + (lovesWater(x) ? 15 : -2) + (natureOf(x).bath || 0), 0, 100);
        care(s, x, 'bathe', 2);
        return okay({ said: lovesWater(x) ? 'splash' : 'shiver' });
      }
      case 'medicine': {
        const x = one(); if (!x) return fail('That animal is not here.');
        if (!x.sick && x.health >= 90) return fail((x.name || 'They') + ' is not poorly. No medicine needed.');
        x.sick = false; x.health = clamp(x.health + (natureOf(x).cure || 25), 0, 100); x.joy = clamp(x.joy - (natureOf(x).cureJoy == null ? 3 : natureOf(x).cureJoy), 0, 100);
        care(s, x, 'medicine', 4);
        return okay({ said: 'better' });
      }
      case 'cuddle': {
        const x = one(); if (!x) return fail('That animal is not here.');
        x.joy = clamp(x.joy + (natureOf(x).cuddle || 14), 0, 100);
        const counts = at - (x.cuddled || 0) >= CUDDLE_REST * (natureOf(x).cuddleRest || 1);
        if (counts){ x.cuddled = at; care(s, x, 'cuddle', 1); }
        liv.hugged(s, x); // living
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
        if (typeof a.where !== 'string' || !PL.NAMES[a.where] || !Object.prototype.hasOwnProperty.call(PL.NAMES, a.where)) return fail('There is no such place.');
        if (!PL.isOpen(s, a.where)) return fail('That place is not open yet.');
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
        const d = decorOf(a.item), w = WALLS.find(x => x.id === a.item), f = FLOORS.find(x => x.id === a.item);
        const it = d || w || f; if (!it || d && d.keep || !d && !it.price && it.tint) return fail('The exchange does not have that.');
        if (w && s.decor.walls.includes(w.id) || f && s.decor.floors.includes(f.id)) return fail('You already have that.');
        if (s.hearts < it.price) return fail('That needs ' + it.price + ' hearts.');
        const owned = Object.values(s.decor.owned).reduce((x, y) => x + y, 0);
        if (d && owned >= MAX_DECOR) return fail('The storeroom is full.');
        s.hearts -= it.price;
        if (d) s.decor.owned[d.id] = (s.decor.owned[d.id] || 0) + 1; else if (w) s.decor.walls.push(w.id); else s.decor.floors.push(f.id);
        count(s, 'buy');
        return okay();
      }
      case 'gift': {
        const d = dayOf(at);
        if (s.gift === d) return fail('Today\u2019s gift is already open. See you tomorrow!');
        s.streak++; s.gift = d; // days: it counts the gifts opened, and a day away takes nothing back
        const n = 15 + Math.min(s.streak, 7) * 5; s.hearts += n;
        count(s, 'gift');
        const got = days.open(s) ? days.gives(s, s.streak % 7 ? s.streak % 2 ? 'small' : 'treasure' : 'best', rng('gift:' + d + ':' + s.created)) : null; // days: something is in it, too
        return okay({ hearts: n, streak: s.streak, got });
      }
      case 'seen': { // the page has shown these events (cutscenes): clear them
        s.events = []; if (typeof a.scene === 'string' && /^[a-z]{1,20}$/.test(a.scene)) s.story.seen[a.scene] = true;
        return okay();
      }
      case 'story': return storyAct(s, a, at);
      case 'first': return firstAct(s, a, at); // first day
      case 'skip': { // the admin's test button: as if `hours` had passed
        if (!opts.admin) return fail('That did not make sense.');
        if (!isInt(a.hours, 1, 72)) return fail('Between 1 and 72 hours.');
        const dt = a.hours * HOUR;
        // move everything back in time instead of forward, then tick to now
        s.last -= dt;
        for (const x of s.animals){ x.born -= dt; if (x.cuddled) x.cuddled -= dt; if (x.paired) x.paired -= dt; }
        for (const e of s.eggs){ e.hatch -= dt; e.laid -= dt; }
        storySkip(s, dt); if (Tale) Tale.skip(s, dt); if (Inventor) Inventor.skip(s, dt); if (Doc) Doc.skip(s, dt); // monkey, doctor
        if (Mind) Mind.skip(s, dt); // mind
        if (Hall) Hall.skip(s, dt); // hall
        if (Trains) Trains.skip(s, dt); // trains
        if (Wild) Wild.skip(s, dt); // wild
        liv.shift(s, dt); // living
        Things.back(s, dt); // things
        days.back(s, dt, at); // days
        share.back(s, dayOf(at) - dayOf(at - dt)); // share
        tick(s, at);
        return okay();
      }
    }
    return days.act(s, a, at) || liv.apply(s, a, at) || talk.act(s, a, at) || fail('That did not make sense.'); // living: nap, favor; talk: talk, talk-forget
  }
  // ---------- BEGIN minigames (zoo/mini*.js) ----------
  // The page plays; the server only hears "start" and "finished". It gets no score, because a page can claim any score:
  // a finished round pays the same small amount, a round pays once, not before `min` has passed, and only so much a day.
  // does: the ordinary kind of care the game stands for, given by the ordinary rules (and only when it is needed).
  const MINI = { hearts: 5, rounds: 3, cap: 40, joy: 5, stale: 2 * HOUR, games: {
    bath: { name: 'Bubble bath', min: 8000, does: 'bathe' }, dinner: { name: 'Kitchen rush', min: 10000, does: 'feed' }, fetch: { name: 'Fetch golf', min: 10000, does: 'play' },
    medicine: { name: 'The little clinic', min: 8000, does: 'medicine' }, lullaby: { name: 'Starlight lullaby', min: 12000, does: 'cuddle' }, hide: { name: 'Hide and sneak', min: 4000, does: 'play' },
  } };
  const isGame = g => typeof g === 'string' && Object.prototype.hasOwnProperty.call(MINI.games, g);
  // saves from before the games have no s.mini: it starts empty, and the day's part starts over each site day
  function miniOf(s, at){
    const d = dayOf(at), m = s.mini && s.mini.paid ? s.mini : (s.mini = { day: d, paid: {}, hearts: 0, round: 0, open: null });
    if (m.day !== d){ m.day = d; m.paid = {}; m.hearts = 0; }
    return m;
  }
  // the hearts the next finished round of this game pays; changes nothing, so the page can ask too
  function miniPays(s, game, at){
    const m = s.mini && s.mini.day === dayOf(at) ? s.mini : { paid: {}, hearts: 0 };
    return !isGame(game) || (m.paid[game] || 0) >= MINI.rounds ? 0 : clamp(MINI.cap - m.hearts, 0, MINI.hearts);
  }
  // How good she has become (s.play): for each game the level that is open, stars and best score by level. The page's word is
  // taken for these, since they pay nothing: hearts never look at them, and a lost round pays like a won one.
  const PLAY = { levels: 99, score: 999999 };
  const playNew = () => ({ gentle: false, games: {} });
  function playOf(s, game){ const p = s.play && s.play.games && s.play.games[game]; return p ? { lv: p.lv, stars: p.stars.slice(), best: p.best.slice() } : { lv: 1, stars: [], best: [] }; }
  function playKept(s, game, a){
    if (!isInt(a.level, 1, PLAY.levels) || !isInt(a.stars, 0, 3) || !isInt(a.score, 0, PLAY.score)) return {};
    const p = playOf(s, game); if (a.level > p.lv) return {};
    const i = a.level - 1, was = p.best[i] || 0, opened = a.stars > 0 && a.level === p.lv && p.lv < PLAY.levels;
    while (p.stars.length <= i){ p.stars.push(0); p.best.push(0); }
    p.stars[i] = Math.max(p.stars[i], a.stars); p.best[i] = Math.max(was, a.score); if (opened) p.lv++;
    if (!s.play) s.play = playNew(); s.play.games[game] = p; return { best: p.best[i], record: a.score > was && was > 0, opened };
  }
  function mini(s, a, at, opts){
    const m = miniOf(s, at);
    if (a.type === 'mini-start'){
      if (!isGame(a.game)) return fail('There is no such game.');
      const x = isInt(a.id, 1, 1e9) ? animal(s, a.id) : null; if (!x) return fail('That animal is not here.');
      if (MINI.games[a.game].does === 'play' && x.food < 10) return fail('Too hungry to play. Food first!');
      m.round++; m.open = { round: m.round, game: a.game, id: x.id, at }; // one round at a time: a new one replaces the last
      return okay({ round: m.round, seed: hash('mini:' + s.created + ':' + m.round + ':' + a.game) });
    }
    if (a.type === 'mini-end'){
      const o = m.open;
      if (!o || !Number.isInteger(a.round) || a.round !== o.round) return fail('That game is already over.');
      if (at - o.at < MINI.games[o.game].min) return fail('That was too quick. Play it to the end!');
      m.open = null;
      const x = animal(s, o.id); if (!x) return fail('That animal is not here.');
      if (at - o.at > MINI.stale) return fail('That game was a long time ago. Start a new one!');
      const before = s.hearts, pays = miniPays(s, o.game, at);
      // the care itself; it answers "not needed" for a clean, full or healthy animal, which is fine here
      const does = MINI.games[o.game].does, fav = [...likesOf(x)].find(f => f !== 'milk') || 'milk';
      const cared = apply(s, { type: does, id: x.id, food: fav }, at, opts).ok;
      x.joy = clamp(x.joy + MINI.joy, 0, 100);
      if (o.game === 'lullaby') liv.doze(s, x, at); // living: sung to sleep
      if (pays){ m.paid[o.game] = (m.paid[o.game] || 0) + 1; m.hearts += pays; s.hearts += pays; }
      count(s, 'mini'); count(s, 'mini:' + o.game);
      const kept = playKept(s, o.game, a);
      return okay({ said: 'love', hearts: s.hearts - before, bonus: pays, cared, game: o.game, pet: o.id, ...kept });
    }
    if (a.type === 'mini-gentle'){ if (typeof a.on !== 'boolean') return fail('That did not make sense.'); if (!s.play) s.play = playNew(); s.play.gentle = a.on; return okay(); }
    return fail('That did not make sense.');
  }
  // ---------- END minigames ----------
  // ---------- BEGIN puzzles: hearts (word games, and every other puzzle on the Puzzles shelf) ----------
  // All of them share one amount a day. Call puzPay only where the SERVER has just seen a puzzle solved; it answers what was
  // really paid, 0 once the day's hearts are used up (the games go on for fun). puzLeft changes nothing, so the page may ask.
  const PUZ = { cap: 30 };
  const puzLeft = (s, at) => PUZ.cap - (s.puz && s.puz.day === dayOf(at) && s.puz.hearts > 0 ? Math.min(PUZ.cap, Math.floor(s.puz.hearts)) : 0);
  function puzPay(s, at, n){
    const left = puzLeft(s, at), pays = Number.isFinite(n) ? clamp(Math.floor(n), 0, left) : 0;
    if (!s.puz || typeof s.puz !== 'object') s.puz = { day: -1, hearts: 0, best: {} };
    s.puz.day = dayOf(at); s.puz.hearts = PUZ.cap - left + pays; s.hearts += pays;
    return pays;
  }
  // ---------- END puzzles ----------
  // ---------- BEGIN together: gifts, visits and photos (zoo/gifts.js, visit.js, photo.js) ----------
  // server/zoo.js calls these with opts.desk: they touch another zoo or its own tables, so POST /api/zoo/act refuses them.
  // A note or a caption: any letters, marks and pictures, on one line. Control characters, text-direction tricks and piled-up
  // accents go. It is only ever shown as text. Returns null when it is not text or is too long.
  function cleanText(t, max){
    if (t == null) return '';
    if (typeof t !== 'string' || t.length > max * 8) return null;
    const out = t.normalize('NFC').replace(/\s/gu, ' ').replace(/[\p{Cc}\p{Cs}\p{Co}]/gu, '').replace(/\p{Cf}/gu, c => c === '\u200d' ? c : '').replace(/ +/g, ' ').replace(/(\p{M}{3})\p{M}+/gu, '$1').trim();
    return [...out].length > max ? null : out;
  }
  // What can be given. A thing or hearts leave the giver's zoo; the everyday foods never run out, so a basket of one costs
  // nothing. A food that has to be made or bought is not on this list: it needs its own line here and in give() first.
  const GIFT = { note: 140, hearts: 50, basket: ['milk', 'berries', 'fruit', 'greens', 'fish', 'bugs', 'honey'], bite: 15 };
  // how many of a thing are in the storeroom, not standing anywhere
  // kind: 'decor' (the house's things) or 'outdoor' (zoo/places.js)
  const LIST = { decor: BY_DECOR, outdoor: PL.BY_OUT }, thing = (kind, id) => Object.prototype.hasOwnProperty.call(LIST, kind) && Object.prototype.hasOwnProperty.call(LIST[kind], id) ? LIST[kind][id] : null;
  const spare = (s, id, kind = 'decor') => (s[kind].owned[id] || 0) - s[kind].placed.filter(p => p.item === id).length;
  // what costs nothing stays: the pet bed of chapter one, and the prizes of the holidays
  const canGive = (s, id, kind = 'decor') => !!thing(kind, id) && thing(kind, id).price > 0 && share.own(s, id, kind) > 0; // what is on loan is not hers to give
  function give(s, a){
    const note = cleanText(a.note, GIFT.note);
    if (note === null) return fail('A note can have up to ' + GIFT.note + ' letters.');
    if (a.kind === 'hearts'){
      if (!isInt(a.n, 1, GIFT.hearts)) return fail('Between 1 and ' + GIFT.hearts + ' hearts fit in one parcel.');
      if (s.hearts < a.n) return fail('You do not have that many hearts.');
      s.hearts -= a.n; count(s, 'sendgift');
      return okay({ gift: { kind: 'hearts', item: '', n: a.n, note } });
    }
    if (typeof a.item !== 'string') return fail('Pick something to send.');
    if (a.kind === 'food'){
      if (!GIFT.basket.includes(a.item) || !FOOD_IDS.has(a.item)) return fail('That does not fit in a basket.');
      count(s, 'sendgift');
      return okay({ gift: { kind: 'food', item: a.item, n: 1, note } });
    }
    if (a.kind === 'decor' || a.kind === 'outdoor'){
      if (!canGive(s, a.item, a.kind)) return fail('You need a spare one in the storeroom to give away.');
      const own = s[a.kind].owned; if (--own[a.item] <= 0) delete own[a.item];
      count(s, 'sendgift');
      return okay({ gift: { kind: a.kind, item: a.item, n: 1, note } });
    }
    return fail('Pick something to send.');
  }
  // the parcel opened at the other end. A gift goes in even when the storeroom is full
  function unwrap(s, gift){
    if (!gift || typeof gift !== 'object') return fail('That parcel cannot be opened yet.');
    if (gift.kind === 'hearts') s.hearts += gift.n;
    else if (thing(gift.kind, gift.item)) s[gift.kind].owned[gift.item] = (s[gift.kind].owned[gift.item] || 0) + 1;
    else if (gift.kind === 'food' && FOOD_IDS.has(gift.item)){ // a basket is shared: everyone who eats it gets a bite
      const who = s.animals.filter(x => x.alive && (gift.item !== 'milk' || x.stage === 0));
      if (!who.length) return fail(gift.item === 'milk' ? 'There is no baby here to drink it yet. It will keep.' : 'There is nobody here to share it with yet. It will keep.');
      for (const x of who){ x.food = clamp(x.food + GIFT.bite, 0, 100); x.joy = clamp(x.joy + (likesOf(x).has(gift.item) ? 10 : 4), 0, 100); }
      count(s, 'opengift'); return okay({ fed: who.length });
    } else return fail('That parcel cannot be opened yet.');
    count(s, 'opengift'); return okay();
  }

  // Who sees what of a saved zoo. 'visit': shown to a visitor; anything else stays private, a field nobody has thought about
  // included. test/zoo-together.test.js fails when a new zoo has a field that is missing here.
  const SAVE_FIELDS = { v: 'visit', created: 'visit', last: 'visit', animals: 'visit', eggs: 'visit', decor: 'visit', outdoor: 'visit', bonds: 'visit',
    keeper: 'own', hearts: 'own', nextId: 'own', memorial: 'own', homes: 'own', story: 'own', stats: 'own', gift: 'own', streak: 'own', rescue: 'own', events: 'own', log: 'own', coats: 'own', mini: 'own', play: 'own', letters: 'own', post: 'own', places: 'own', fest: 'own', fests: 'own', asks: 'own', things: 'own', first: 'own', world: 'own', home: 'visit', puz: 'own', puzzles: 'own', words: 'own' };
  const PET_FIELDS = { id: 'look', sp: 'look', genes: 'look', name: 'look', stage: 'look', nature: 'visit', where: 'visit', born: 'visit', food: 'visit', joy: 'visit', clean: 'visit', health: 'visit', sick: 'visit', alive: 'visit', nap: 'visit', bed: 'visit',
    xp: 'own', cuddled: 'own', paired: 'own', parents: 'own', boom: 'own', rest: 'own', care: 'own', ill: 'own', snug: 'own', guard: 'own', exam: 'own', mem: 'own' }; // look: also kept in a photo
  SAVE_FIELDS.talk = 'own'; // talk
  SAVE_FIELDS.doc = 'own'; // doctor
  SAVE_FIELDS.mind = 'own'; // mind
  SAVE_FIELDS.hall = 'own'; // hall
  SAVE_FIELDS.trains = 'own'; // trains
  SAVE_FIELDS.wild = 'own'; // wild
  SAVE_FIELDS.days = 'own'; for (const k of ['fond', 'near', 'saying', 'calls', 'fd']) PET_FIELDS[k] = 'own'; // days
  SAVE_FIELDS.share = 'own'; // share
  SAVE_FIELDS.monkey = 'own'; // monkey: nobody else's business
  SAVE_FIELDS.inventor = 'own'; // the inventor: what she told him is hers
  const copy = v => JSON.parse(JSON.stringify(v));
  const fieldsOf = (x, table, ...kinds) => { const out = {}; for (const k of Object.keys(x)) if (Object.prototype.hasOwnProperty.call(table, k) && kinds.includes(table[k])) out[k] = copy(x[k]); return out; };
  // an empty zoo in the shape the page draws: no animals, no history
  function bareZoo(at){ const s = upgrade(newState(at, '')); s.animals = []; s.hearts = 0; s.story.seen = { opening: true }; return s; }
  // the zoo as its keeper left it, for somebody looking round. Never ticked: a visit must not be where bad news is first seen
  function visitView(saved){
    const s = upgrade(copy(saved)), out = Object.assign(bareZoo(s.created), fieldsOf(s, SAVE_FIELDS, 'visit'));
    out.animals = s.animals.filter(x => x.alive).map(x => fieldsOf(x, PET_FIELDS, 'visit', 'look'));
    for (const e of out.eggs) delete e.parents;
    out.home.past = []; // house: what was taken back is nobody else's
    out.story.done = s.story.done.slice(); // which places are open
    for (const a of PL.AREAS) out.places.seen[a.id] = true; // nothing to tick off for a visitor
    return out;
  }

  // Photos: a description, not a picture. The page says where the camera, the animals and the stickers are; who the animals
  // are and what the room looks like is copied from the zoo itself, so a photo stays as it was when everything has changed.
  const PHOTO = { w: 192, h: 144, max: 40, pets: 12, stickers: 12, caption: 60, bytes: 16000, places: ['yard', 'house', ...PL.AREAS.map(a => a.id)],
    frames: ['none', 'white', 'wood', 'hearts', 'leaves', 'stars', 'lights'],
    kinds: ['heart', 'star', 'flower', 'bow', 'crown', 'paw', 'sun', 'cloud', 'note', 'berry', 'rainbow', 'sparkle'] };
  function snap(s, a, at){
    if (!PHOTO.places.includes(a.place)) return fail('There is no such place.');
    if (!PL.isOpen(s, a.place)) return fail('That place is not open yet.');
    if (!isInt(a.x, 0, 4000) || !isInt(a.y, 0, 4000)) return fail('The camera is pointing at nothing.');
    if (!PHOTO.frames.includes(a.frame)) return fail('There is no such frame.');
    const caption = cleanText(a.caption, PHOTO.caption); if (caption === null) return fail('A caption can have up to ' + PHOTO.caption + ' letters.');
    const pets = [], seen = new Set(), stickers = [], spot = p => !!p && typeof p === 'object' && isInt(p.x, a.x - 64, a.x + PHOTO.w + 64) && isInt(p.y, a.y - 64, a.y + PHOTO.h + 64);
    if (!Array.isArray(a.pets) || a.pets.length > PHOTO.pets) return fail('Only ' + PHOTO.pets + ' animals fit in one photo.');
    for (const p of a.pets){
      if (!spot(p) || !isInt(p.id, 1, 1e9)) return fail('Somebody is standing in an odd place.');
      const x = seen.has(p.id) ? null : animal(s, p.id); seen.add(p.id);
      if (x && x.where === a.place) // one that has just left the zoo or the room is left out
        pets.push(Object.assign(fieldsOf(x, PET_FIELDS, 'look'), { x: p.x, y: p.y, f: p.f === -1 ? -1 : 1 }));
    }
    let me = null;
    if (a.me != null){ if (!spot(a.me) || !['down', 'up', 'left', 'right'].includes(a.me.dir)) return fail('The keeper is standing in an odd place.'); me = { x: a.me.x, y: a.me.y, dir: a.me.dir, on: copy(s.things.on) }; }
    if (!Array.isArray(a.stickers) || a.stickers.length > PHOTO.stickers) return fail('Up to ' + PHOTO.stickers + ' stickers fit on a photo.');
    for (const k of a.stickers){
      if (!k || typeof k !== 'object' || !PHOTO.kinds.includes(k.k) || !isInt(k.x, 0, PHOTO.w) || !isInt(k.y, 0, PHOTO.h) || !isInt(k.s, 1, 3)) return fail('That sticker does not stick.');
      stickers.push({ k: k.k, x: k.x, y: k.y, s: k.s });
    }
    // the light of that moment: the season, weather and holiday by the server's clock, how dark it is (0 to 10) by the keeper's own
    if (a.dark != null && !isInt(a.dark, 0, 10)) return fail('It cannot be that dark.');
    const f = PL.festival(at), sky = { season: PL.season(at), weather: PL.weather(at), fest: f && s.story.done.includes('home') ? f.id : null, dark: (a.dark || 0) / 10 };
    const photo = { v: 1, place: a.place, x: a.x, y: a.y, frame: a.frame, caption, pets, me, stickers, sky };
    const T = 16, near = p => (p.x + 4) * T > a.x && p.x * T < a.x + PHOTO.w + T && (p.y + 3) * T > a.y && (p.y - 3) * T < a.y + PHOTO.h;
    const out = PL.outAt(s, a.place).filter(near).map(p => ({ item: p.item, x: p.x, y: p.y })); if (out.length) photo.out = out;
    if (a.place === 'house') Object.assign(photo, HB.forPhoto(s, near)); // house
    if (a.place === 'yard' && s.home.out) photo.outside = copy(s.home.out); // house: as she built it
    return okay({ photo });
  }
  // the zoo a photo shows, for the game's own drawing: everyone calm, nothing asking for care
  function photoState(photo, at){
    const s = bareZoo(at || 0);
    s.animals = (photo.pets || []).map((p, i) => { const x = Object.assign({ nature: 'shy', born: 0 }, copy(p), { id: i + 1, where: photo.place, food: 60, joy: 60, clean: 60, health: 100, sick: false, alive: true }); delete x.x; delete x.y; delete x.f; return x; });
    for (const a of PL.AREAS) s.places.seen[a.id] = true;
    if (photo.out) s.outdoor.placed = photo.out.map((p, i) => Object.assign({ uid: i + 1, at: photo.place }, p));
    if (photo.room) HB.fromPhoto(s, photo); // house
    if (photo.outside) s.home.out = copy(photo.outside); // house
    return s;
  }
  function together(s, a, at, opts){
    if (!opts.desk) return fail('That did not make sense.');
    if (a.type === 'desk-give') return give(s, a);
    if (a.type === 'desk-open') return unwrap(s, a.gift);
    if (a.type === 'desk-photo'){ const r = snap(s, a, at); if (r.ok) count(s, 'snap'); return r; }
    return fail('That did not make sense.');
  }
  // ---------- END together ----------
  const fits = HB.fits; // house: (s, thing, x, y, its own uid, room, turn)

  // a sad or happy face for an animal, worst need first
  function mood(a){
    if (a.sick) return 'sick';
    if (a.food < 25) return 'hungry';
    if (a.clean < 25) return 'dirty';
    if (a.joy < 25) return a.stage === 1 ? 'sulky' : 'sad';
    if (a.food > 70 && a.joy > 70 && a.clean > 70) return 'happy';
    return 'ok';
  }
  // a grown-up of a kind, out of nowhere: for the admin's practice zoo and the tests only
  if (Inventor) Inventor.clock(dayOf);
  function babyOne(s, sp, at){ const x = makeAnimal(s, speciesGenes(sp, 'inventor:' + s.created), { at, extra: { food: 70, joy: 80, clean: 70, health: 100 } }); s.animals.push(x); return x; } // the inventor's story: there is always room for one more
  function grownOne(s, sp, at){ const x = makeAnimal(s, speciesGenes(sp, 'grown:' + s.nextId + ':' + s.created), { at, extra: { stage: 2, food: 90, joy: 80, clean: 90, health: 100, xp: 200 } }); s.animals.push(x); return x; }
  // a light check of a saved zoo read back from the database: wrong shapes start over rather than break the page
  function valid(s){ return s && s.v === 1 && Array.isArray(s.animals) && s.decor && Array.isArray(s.decor.placed) && s.story && s.stats; }

  // living (zoo/living.js): given what it needs from here
  const liv = LV.make({ clamp, rng, dayOf, care, count, event, likesOf, lovesWater, kindName, fail, okay, BY_DECOR });
  const feels = FE && FE.make({ rng, mood, likesOf, PL, liv, lovesWater, Things, tale: Tale && Tale.mindOf }); // feelings
  // talk (zoo/talk.js): the animals' feelings, memories and words
  const talk = TK.make({ feels, tale: Tale && Tale.mindOf, rng, kindName, likesOf, natureOf, mood, fail, okay, PL, liv, STARTERS, cleanText, foods: FOODS, games: MINI.games, nounOf: a => a.genes.sp === 'hybrid' ? hybridName(a.genes) : BY_SP[a.genes.sp].name });

  // days (zoo/days.js): what happens in the zoo from day to day
  const days = DY.make({ rng, dayOf, count, fail, okay, clamp, event, likesOf, kindName, natureOf, PL, liv, Things, World, BY_DECOR, DECOR, MAX_DECOR, games: MINI.games, cleanText, mood, lovesWater, tale: Tale && Tale.mindOf, doctor: !!Doc,
    homeOf: a => a.parents && a.parents.length || a.boom || !BY_SP[a.sp] ? 'It was an egg. Quite a small one, under a very large blanket.' : BY_SP[a.sp].home, nearly: (a, at) => a.stage > 1 ? 0 : Math.min(1, a.xp / GROW[a.stage].xp, (at - a.born) / GROW[a.stage].age) });
  const share = SH.make({ rng, dayOf, count, fail, okay, thing, spare, Things, World, PL, FOODS, DECOR, MAX_DECOR, BASKET: GIFT.basket, days: () => days }); // share

  return { HOUR, DAY, dayOf, rng, hash, SPECIES, BY_SP, STARTERS, STAGES, FOODS, DECOR, BY_DECOR, WALLS, FLOORS, ROOM, ARCS, GROW, EGG_TIME, PAIR_REST, MAX_ANIMALS,
    MORPHS, BY_MORPH, NATURES, BY_NATURE, natureOf, lineOf, swims: lovesWater, upgrade,
    newState, tick, act, rescueBoard, storyView, kindName, hybridName, hybridGenes, speciesGenes, likesOf, mood, fits, valid, stepDone,
    MINI, miniPays, PLAY, playOf, PUZ, puzLeft, puzPay, Things, waiting, untouched,
    PEOPLE, SPOTS, DRIFTS, VISITORS, FAMILIES, ZOHRA, REPLIES, letterText, huntView, tourView,
    days, share, PL, LV, living: liv, HB, TK, talk, FE, feels,
    GIFT, PHOTO, SAVE_FIELDS, PET_FIELDS, cleanText, thing, canGive, spare, visitView, snap, photoState, World, Tale, Doc, Mind, Hall, Inventor, Trains, Wild };
});
