// The keeper's own house, the rules: rooms on a plan, the doors between them, what stands and hangs in them, paint, the outside,
// and taking the last thing back. Pure, one copy for the server and the page (zoo/sim.js loads it): no clock, no chance.
//
// s.decor stays what it always was: owned, and ONE list of everything placed in the whole house, so the story, the beds and the
// wishes count things in every room without knowing of rooms. A placed thing: {uid, item, x, y} in tiles from its room's corner, and
// only when they differ from the usual: r (its room; none: room 1), f (quarter turns), c (colour), off (a lamp put out), pic (what a frame shows).
// s.home: {rooms: [{id, x, y, w, h, name?, wall?, floor?}], doors: [{a, b, at, k}], front: {r, at}, out, rights, past, seen}
//   x, y: tiles on the plan; the smallest are always 0. h includes the two rows of the back wall. Beside each other rooms leave one
//   column for the wall between them; one below another touches it. wall, floor: {p: pattern, c: colour}; room 1 without them wears
//   s.decor.wall and s.decor.floor, as before there were rooms.
//   doors: at is counted from the corner of a, the upper or the left one. front: the way out, at the bottom edge of a room.
//   out: null while the house outside is the usual one. rights: how many rooms are paid for. past: what "undo" puts back.
// Nothing here can lose a thing: what no longer fits goes to the storeroom.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZooRooms = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const B = {}, WALL = 2, SIZE = { minW: 4, maxW: 16, minH: 6, maxH: 14 }, PLAN = { w: 44, h: 36 }, MAX_ROOMS = 10, FREE_ROOMS = 4, ROOM_PRICE = [25, 40, 60, 80, 100, 120], PAST = 20, PAST_SIZE = 9000;
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), copy = v => JSON.parse(JSON.stringify(v));

  // ---------- colours ----------
  // one box of paints for walls, floors, furniture and the outside: [hue, saturation, light]. Ids are kept in saves: only ever add
  const COLORS = [
    ['white', 'Milk', 40, 30, 95], ['cream', 'Cream', 40, 80, 89], ['butter', 'Butter', 46, 88, 76], ['honey', 'Honey', 38, 82, 62], ['peach', 'Peach', 22, 88, 82], ['coral', 'Coral', 10, 78, 70],
    ['rose', 'Rose', 350, 72, 80], ['pink', 'Pink', 338, 78, 72], ['berry', 'Berry', 336, 50, 50], ['red', 'Poppy', 356, 62, 58], ['lilac', 'Lilac', 268, 58, 84], ['violet', 'Violet', 262, 44, 64],
    ['sky', 'Sky', 204, 72, 84], ['blue', 'Blue', 210, 52, 62], ['navy', 'Night blue', 226, 38, 38], ['aqua', 'Lagoon', 184, 46, 68], ['mint', 'Mint', 154, 46, 80], ['sage', 'Sage', 132, 22, 66],
    ['leaf', 'Leaf', 112, 38, 54], ['moss', 'Forest', 146, 30, 34], ['oak', 'Oak', 32, 56, 64], ['walnut', 'Walnut', 20, 34, 42], ['stone', 'Pebble', 30, 10, 74], ['slate', 'Slate', 220, 14, 46],
  ].map(([id, name, h, s, l]) => ({ id, name, hsl: [h, s, l] }));
  const BY_COLOR = Object.fromEntries(COLORS.map(c => [c.id, c]));

  // ---------- paper, paint and floors ----------
  // The first six papers and five floors (zoo/sim.js) have their own colours and are bought. These take any colour of the box.
  const WALLS = [
    { id: 'plain', name: 'Plain paint', price: 0, tint: 'cream' }, { id: 'stripe', name: 'Stripes', price: 0, tint: 'rose' }, { id: 'dots', name: 'Polka dots', price: 0, tint: 'butter' }, { id: 'panel', name: 'Wood panels', price: 0, tint: 'sage' },
    { id: 'gingham', name: 'Gingham', price: 0, tint: 'peach' }, { id: 'hearts', name: 'Little hearts', price: 0, tint: 'pink' }, { id: 'brick', name: 'Painted brick', price: 0, tint: 'white' }, { id: 'clouds', name: 'Clouds', price: 0, tint: 'sky' },
    { id: 'daisy', name: 'Daisies', price: 10, tint: 'mint' }, { id: 'leaves', name: 'Leafy vines', price: 10, tint: 'cream' }, { id: 'stars', name: 'Night sky', price: 15, tint: 'navy' }, { id: 'paws', name: 'Paw prints', price: 10, tint: 'lilac' },
    { id: 'waves', name: 'Waves', price: 10, tint: 'aqua' }, { id: 'rainbows', name: 'Rainbows', price: 20, tint: 'white' }, { id: 'strawberry', name: 'Strawberries', price: 15, tint: 'rose' }, { id: 'mountains', name: 'Far hills', price: 20, tint: 'sage' },
    { id: 'zellij', name: 'Tiles and lime wash', price: 0, tint: 'blue' }, { id: 'frieze', name: 'Painted Kabyle band', price: 0, tint: 'red' },
  ];
  const FLOORS = [
    { id: 'boards', name: 'Painted boards', price: 0, tint: 'honey' }, { id: 'tiles', name: 'Tiles', price: 0, tint: 'white' }, { id: 'chess', name: 'Checkered', price: 0, tint: 'rose' }, { id: 'carpet', name: 'Soft carpet', price: 0, tint: 'lilac' },
    { id: 'herring', name: 'Herringbone', price: 0, tint: 'oak' }, { id: 'hexagon', name: 'Honeycomb tiles', price: 10, tint: 'butter' }, { id: 'pebble', name: 'Pebbles', price: 10, tint: 'stone' }, { id: 'meadow', name: 'Grass with daisies', price: 15, tint: 'leaf' },
    { id: 'cloudy', name: 'Cloud carpet', price: 15, tint: 'sky' }, { id: 'parquet', name: 'Star parquet', price: 20, tint: 'walnut' },
    { id: 'carreaux', name: 'Patterned tiles', price: 0, tint: 'blue' },
  ];

  // ---------- furniture ----------
  // free: as many as you like, from the first day. flat: lies on the floor, things stand on it. small: may stand on a thing with a
  // top (its height, for the drawing). wall: hangs, h rows of the two. pic: shows a picture. set: the shelf of the tray it is on.
  // tint: the colour it comes in; without one it cannot be painted.
  const F = 1, DECOR = [
    // free, from the start
    { id: 'chair', name: 'Wooden chair', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'oak' }, { id: 'stool', name: 'Round stool', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'rose' },
    { id: 'table', name: 'Little table', price: 0, free: F, w: 2, h: 1, set: 'basics', tint: 'oak', top: 9 }, { id: 'sidetable', name: 'Side table', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'white', top: 9 },
    { id: 'crate', name: 'Toy crate', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'honey', top: 9 }, { id: 'pouf', name: 'Floor cushion', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'sky', cozy: 1 },
    { id: 'plainrug', name: 'Plain rug', price: 0, free: F, w: 3, h: 2, set: 'basics', tint: 'rose', flat: 1 }, { id: 'mat', name: 'Doormat', price: 0, free: F, w: 2, h: 1, set: 'basics', tint: 'sage', flat: 1 },
    { id: 'potplant', name: 'Potted plant', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'coral' }, { id: 'vase', name: 'Vase of flowers', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'sky', small: 1 },
    { id: 'books', name: 'Pile of books', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'red', small: 1 }, { id: 'glowlamp', name: 'Table lamp', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'butter', small: 1, lamp: 34 },
    { id: 'picture', name: 'Picture', price: 0, free: F, w: 1, h: 1, set: 'basics', tint: 'oak', wall: 1, pic: 1 }, { id: 'sash', name: 'Small window', price: 0, free: F, w: 2, h: 2, set: 'basics', tint: 'white', wall: 1 },
    { id: 'wallshelf', name: 'Wall shelf', price: 0, free: F, w: 2, h: 1, set: 'basics', tint: 'oak', wall: 1 }, { id: 'pennants', name: 'Bunting', price: 0, free: F, w: 3, h: 1, set: 'basics', tint: 'pink', wall: 1, cozy: 1 },
    // bedroom
    { id: 'bigbed', name: 'Big soft bed', price: 40, w: 2, h: 2, set: 'bedroom', tint: 'lilac', cozy: 1 }, { id: 'canopy', name: 'Canopy bed', price: 70, w: 2, h: 2, set: 'bedroom', tint: 'pink', cozy: 1 }, { id: 'cloudbed', name: 'Cloud bed', price: 30, w: 2, h: 1, set: 'bedroom', tint: 'sky', cozy: 1 },
    { id: 'wardrobe', name: 'Wardrobe', price: 35, w: 2, h: 1, set: 'bedroom', tint: 'mint' }, { id: 'drawers', name: 'Chest of drawers', price: 25, w: 2, h: 1, set: 'bedroom', tint: 'white', top: 13 }, { id: 'mirror', name: 'Tall mirror', price: 20, w: 1, h: 2, set: 'bedroom', tint: 'honey', wall: 1 },
    { id: 'moonlamp', name: 'Moon lamp', price: 20, w: 1, h: 1, set: 'bedroom', tint: 'butter', small: 1, cozy: 1, lamp: 42 }, { id: 'teddy', name: 'Old teddy', price: 10, w: 1, h: 1, set: 'bedroom', tint: 'oak', small: 1 },
    // sitting room
    { id: 'armchair', name: 'Armchair', price: 30, w: 1, h: 1, set: 'sitting', tint: 'coral', cozy: 1 }, { id: 'bigsofa', name: 'Big sofa', price: 60, w: 3, h: 1, set: 'sitting', tint: 'sage', cozy: 1 }, { id: 'coffee', name: 'Coffee table', price: 15, w: 2, h: 1, set: 'sitting', tint: 'walnut', top: 7 },
    { id: 'bookcase', name: 'Tall bookcase', price: 40, w: 2, h: 1, set: 'sitting', tint: 'walnut' }, { id: 'piano', name: 'Little piano', price: 80, w: 2, h: 1, set: 'sitting', tint: 'walnut' }, { id: 'gramophone', name: 'Gramophone', price: 45, w: 1, h: 1, set: 'sitting', tint: 'honey' },
    { id: 'grandclock', name: 'Grandfather clock', price: 40, w: 1, h: 1, set: 'sitting', tint: 'walnut' }, { id: 'globe', name: 'Globe', price: 20, w: 1, h: 1, set: 'sitting', tint: 'blue', small: 1 }, { id: 'easel', name: 'Painter\u2019s easel', price: 25, w: 1, h: 1, set: 'sitting', tint: 'oak', pic: 1 },
    // kitchen
    { id: 'counter', name: 'Kitchen counter', price: 15, w: 1, h: 1, set: 'kitchen', tint: 'mint', top: 12 }, { id: 'stove', name: 'Stove', price: 35, w: 1, h: 1, set: 'kitchen', tint: 'red' }, { id: 'fridge', name: 'Round fridge', price: 40, w: 1, h: 1, set: 'kitchen', tint: 'aqua' },
    { id: 'sinkunit', name: 'Kitchen sink', price: 25, w: 2, h: 1, set: 'kitchen', tint: 'mint' }, { id: 'dining', name: 'Dining table', price: 30, w: 2, h: 2, set: 'kitchen', tint: 'white', top: 10 }, { id: 'teapot', name: 'Teapot', price: 5, w: 1, h: 1, set: 'kitchen', tint: 'rose', small: 1 },
    { id: 'cake', name: 'Birthday cake', price: 10, w: 1, h: 1, set: 'kitchen', tint: 'pink', small: 1 }, { id: 'fruitbowl', name: 'Fruit bowl', price: 5, w: 1, h: 1, set: 'kitchen', tint: 'white', small: 1 }, { id: 'pans', name: 'Hanging pans', price: 15, w: 2, h: 1, set: 'kitchen', tint: 'coral', wall: 1 },
    // bathroom
    { id: 'clawtub', name: 'Bathtub', price: 45, w: 2, h: 1, set: 'bathroom', tint: 'pink' }, { id: 'basin', name: 'Washbasin', price: 20, w: 1, h: 1, set: 'bathroom', tint: 'white' }, { id: 'towels', name: 'Towel rail', price: 10, w: 2, h: 1, set: 'bathroom', tint: 'aqua', wall: 1 },
    { id: 'duckie', name: 'Rubber duck', price: 5, w: 1, h: 1, set: 'bathroom', tint: 'butter', small: 1 }, { id: 'bathmat', name: 'Bath mat', price: 10, w: 2, h: 1, set: 'bathroom', tint: 'aqua', flat: 1 }, { id: 'roundmirror', name: 'Round mirror', price: 15, w: 1, h: 1, set: 'bathroom', tint: 'white', wall: 1 },
    // plants
    { id: 'tree', name: 'Indoor tree', price: 25, w: 1, h: 1, set: 'plants', tint: 'white' }, { id: 'sunflowers', name: 'Sunflowers', price: 15, w: 1, h: 1, set: 'plants', tint: 'blue' }, { id: 'planter', name: 'Herb planter', price: 20, w: 2, h: 1, set: 'plants', tint: 'oak' },
    { id: 'terrarium', name: 'Tiny terrarium', price: 15, w: 1, h: 1, set: 'plants', tint: 'aqua', small: 1 }, { id: 'hanging', name: 'Hanging plant', price: 10, w: 1, h: 1, set: 'plants', tint: 'coral', wall: 1 }, { id: 'ivy', name: 'Climbing ivy', price: 15, w: 2, h: 2, set: 'plants', tint: 'leaf', wall: 1 },
    // playroom
    { id: 'tent', name: 'Play tent', price: 50, w: 2, h: 2, set: 'play', tint: 'butter', cozy: 1 }, { id: 'ballpit', name: 'Ball pit', price: 55, w: 2, h: 2, set: 'play', tint: 'aqua', toy: 1 }, { id: 'climber', name: 'Climbing post', price: 35, w: 1, h: 1, set: 'play', tint: 'oak', toy: 1 },
    { id: 'blocks', name: 'Building blocks', price: 10, w: 1, h: 1, set: 'play', tint: 'red', small: 1, toy: 1 }, { id: 'train', name: 'Toy train', price: 40, w: 2, h: 2, set: 'play', tint: 'red', flat: 1, toy: 1 }, { id: 'rockhorse', name: 'Rocking horse', price: 40, w: 1, h: 1, set: 'play', tint: 'rose' }, { id: 'tunnel', name: 'Peekaboo tunnel', price: 30, w: 2, h: 1, set: 'play', tint: 'leaf', toy: 1 },
    // starry
    { id: 'telescope', name: 'Telescope', price: 45, w: 1, h: 1, set: 'starry', tint: 'navy' }, { id: 'rocket', name: 'Cardboard rocket', price: 50, w: 1, h: 1, set: 'starry', tint: 'white' }, { id: 'starrug', name: 'Star rug', price: 25, w: 2, h: 2, set: 'starry', tint: 'navy', flat: 1, cozy: 1 },
    { id: 'planets', name: 'Paper planets', price: 20, w: 3, h: 1, set: 'starry', tint: 'violet', wall: 1 }, { id: 'starlights', name: 'Falling stars', price: 25, w: 2, h: 2, set: 'starry', tint: 'butter', wall: 1, cozy: 1, lamp: 40 },
    // rugs
    { id: 'stripedrug', name: 'Striped rug', price: 20, w: 3, h: 2, set: 'rugs', tint: 'coral', flat: 1, cozy: 1 }, { id: 'bigrug', name: 'Grand rug', price: 35, w: 4, h: 3, set: 'rugs', tint: 'berry', flat: 1, cozy: 1 }, { id: 'flowerrug', name: 'Flower rug', price: 25, w: 2, h: 2, set: 'rugs', tint: 'pink', flat: 1, cozy: 1 },
    { id: 'sheepskin', name: 'Woolly rug', price: 20, w: 2, h: 1, set: 'rugs', tint: 'white', flat: 1, cozy: 1 }, { id: 'pawrug', name: 'Paw rug', price: 25, w: 2, h: 2, set: 'rugs', tint: 'peach', flat: 1, cozy: 1 }, { id: 'rainbowrug', name: 'Rainbow rug', price: 35, w: 3, h: 2, set: 'rugs', flat: 1, cozy: 1 },
    // lights
    { id: 'mushlamp', name: 'Mushroom lamp', price: 25, w: 1, h: 1, set: 'lights', tint: 'red', cozy: 1, lamp: 44 }, { id: 'candles', name: 'Candles', price: 10, w: 1, h: 1, set: 'lights', tint: 'cream', small: 1, cozy: 1, lamp: 34 }, { id: 'paperstar', name: 'Paper star', price: 15, w: 1, h: 1, set: 'lights', tint: 'honey', wall: 1, cozy: 1, lamp: 40 }, { id: 'neonheart', name: 'Heart light', price: 30, w: 2, h: 1, set: 'lights', tint: 'pink', wall: 1, lamp: 40 },
    // windows and pictures
    { id: 'bigwindow', name: 'Wide window', price: 25, w: 3, h: 2, set: 'walls', tint: 'white', wall: 1 }, { id: 'archwindow', name: 'Arched window', price: 25, w: 2, h: 2, set: 'walls', tint: 'oak', wall: 1 }, { id: 'porthole', name: 'Round window', price: 15, w: 1, h: 1, set: 'walls', tint: 'honey', wall: 1 },
    { id: 'widepicture', name: 'Wide picture', price: 10, w: 2, h: 1, set: 'walls', tint: 'white', wall: 1, pic: 1 }, { id: 'grandpicture', name: 'Grand picture', price: 20, w: 2, h: 2, set: 'walls', tint: 'honey', wall: 1, pic: 1 }, { id: 'cuckoo', name: 'Cuckoo clock', price: 25, w: 1, h: 1, set: 'walls', tint: 'walnut', wall: 1 },
    // dar: a house in Algeria (drawn in zoo/alg-house.js)
    { id: 'meida', name: 'Meida, the low table', price: 15, w: 2, h: 2, set: 'dar', tint: 'oak', top: 6 }, { id: 'teaset', name: 'Mint tea for everyone', price: 5, w: 1, h: 1, set: 'dar', tint: 'honey', small: 1, cozy: 1 }, { id: 'brasstray', name: 'Brass tray table', price: 10, w: 1, h: 1, set: 'dar', tint: 'honey', top: 8 },
    { id: 'seddari', name: 'Seddari, the long sofa', price: 40, w: 3, h: 1, set: 'dar', tint: 'red', cozy: 1 }, { id: 'kilim', name: 'Woven rug', price: 25, w: 3, h: 2, set: 'dar', tint: 'coral', flat: 1, cozy: 1 }, { id: 'clayjar', name: 'Painted clay jar', price: 10, w: 1, h: 1, set: 'dar', tint: 'cream' },
    { id: 'brasslamp', name: 'Brass lantern', price: 15, w: 1, h: 1, set: 'dar', tint: 'butter', wall: 1, cozy: 1, lamp: 44 }, { id: 'couscoussier', name: 'Couscous steamer', price: 10, w: 1, h: 1, set: 'dar', tint: 'slate', small: 1 }, { id: 'loom', name: 'Weaving loom', price: 35, w: 2, h: 1, set: 'dar', tint: 'coral' },
    { id: 'mandole', name: 'Mandole on its hook', price: 25, w: 1, h: 2, set: 'dar', tint: 'honey', wall: 1 }, { id: 'tilepanel', name: 'Tile picture', price: 15, w: 2, h: 2, set: 'dar', tint: 'blue', wall: 1 }, { id: 'jasmine', name: 'Pot of jasmine', price: 10, w: 1, h: 1, set: 'dar', tint: 'coral' },
  ];
  // the shelves of the tray, in order. The first things (zoo/sim.js) stand on these too
  const SETS = [['mine', 'Yours'], ['basics', 'Free'], ['dar', 'Dar'], ['bedroom', 'Bedroom'], ['sitting', 'Sitting room'], ['kitchen', 'Kitchen'], ['bathroom', 'Bathroom'], ['play', 'Play'], ['plants', 'Plants'], ['rugs', 'Rugs'], ['lights', 'Lights'], ['walls', 'On the wall'], ['starry', 'Starry']].map(([id, name]) => ({ id, name }));
  // what the first things of the house can do now: painted, turned, stood on, lain on. Nothing they had changes
  const FIRST = {
    bed: { set: 'bedroom', tint: 'violet' }, basket: { set: 'bedroom', tint: 'rose' }, rug: { set: 'rugs', tint: 'coral', flat: 1 }, heartrug: { set: 'rugs', tint: 'pink', flat: 1 }, blanket: { set: 'rugs', tint: 'blue', flat: 1 }, beanbag: { set: 'sitting', tint: 'pink' }, sofa: { set: 'sitting', tint: 'blue' },
    lamp: { set: 'lights', tint: 'butter', lamp: 46 }, lantern: { set: 'lights', tint: 'coral', lamp: 36 }, fern: { set: 'plants', tint: 'coral' }, monstera: { set: 'plants', tint: 'white' }, cactus: { set: 'plants', tint: 'honey' }, ball: { set: 'play', tint: 'red' }, yarn: { set: 'play', tint: 'violet' }, slide: { set: 'play', tint: 'mint' }, tub: { set: 'bathroom', tint: 'stone' },
    tank: { set: 'sitting', tint: 'walnut' }, shelf: { set: 'sitting', tint: 'walnut', top: 15 }, fireplace: { set: 'sitting', tint: 'stone', lamp: 62 }, fort: { set: 'play', tint: 'peach' }, nest: { set: 'bedroom', tint: 'rose' }, window: { set: 'walls', tint: 'rose' }, lights: { set: 'lights', lamp: 44 }, frame: { set: 'walls', tint: 'oak', pic: 1 }, clock: { set: 'walls', tint: 'oak' }, garland: { set: 'plants', tint: 'leaf' }, kitchen: { set: 'kitchen', tint: 'mint' }, vetdesk: { set: 'kitchen', tint: 'white' },
  };
  // what a frame can show without a photo or a portrait
  const ART = [['hearts', 'Hearts'], ['sea', 'The sea'], ['hills', 'Hills'], ['moon', 'Moonlight'], ['bloom', 'A flower'], ['pear', 'A pear'], ['rainbow', 'A rainbow'], ['paw', 'A paw'], ['boat', 'A boat'], ['house', 'Home'], ['casbah', 'The white city'], ['sahara', 'The Sahara'], ['bridge', 'The high bridge']].map(([id, name]) => ({ id, name }));

  // ---------- the outside ----------
  // choices for each part, and the colours that go with it. The first of each is the house as it always was
  const OUT = {
    floors: { name: 'Size', of: [['one', 'Cottage'], ['two', 'Two floors']] },
    roof: { name: 'Roof', color: 'roofc', of: [['gable', 'Tiles'], ['thatch', 'Thatch'], ['round', 'Rounded'], ['steep', 'Pointed'], ['scallop', 'Fish scales'], ['garden', 'Roof garden'], ['terrace', 'Roof terrace']] },
    wall: { name: 'Walls', color: 'wallc', of: [['plaster', 'Plaster'], ['boards', 'Boards'], ['brick', 'Brick'], ['logs', 'Logs'], ['stone', 'Stone'], ['timber', 'Timber frame'], ['tiled', 'Lime and tiles']] },
    door: { name: 'Door', color: 'doorc', of: [['panel', 'Panels'], ['arch', 'Arched'], ['heart', 'Heart window'], ['round', 'Round'], ['stable', 'Stable door'], ['studded', 'Studded arch']] },
    win: { name: 'Windows', color: 'winc', of: [['cross', 'Crossed'], ['arch', 'Arched'], ['round', 'Round'], ['shutters', 'Shutters'], ['lattice', 'Lattice']] },
    box: { name: 'Window boxes', color: 'boxc', of: [['flowers', 'Flowers'], ['none', 'None'], ['herbs', 'Greens'], ['hearts', 'Hearts']] },
    porch: { name: 'Porch', color: 'porchc', of: [['none', 'None'], ['awning', 'Awning'], ['posts', 'Little roof'], ['roses', 'Rose arch'], ['steps', 'Steps and pots']] },
    chimney: { name: 'Chimney', color: 'chimneyc', of: [['brick', 'Brick'], ['none', 'None'], ['stone', 'Stone'], ['hearts', 'Heart smoke']] },
    path: { name: 'Path', color: 'pathc', of: [['sand', 'Sand'], ['stones', 'Stepping stones'], ['bricks', 'Bricks'], ['petals', 'Petals'], ['boards', 'Boards']] },
    sign: { name: 'Name sign', color: 'signc', of: [['none', 'None'], ['board', 'Board'], ['heart', 'Heart'], ['ribbon', 'Ribbon']] },
    extra: { name: 'Extras', of: [['none', 'None'], ['lights', 'Fairy lights'], ['bunting', 'Bunting'], ['vane', 'Weather cat'], ['ivy', 'Ivy'], ['balloons', 'Balloons'], ['laundry', 'Washing line']] },
  };
  const OUT_COLORS = { roofc: 'red', wallc: 'cream', doorc: 'oak', winc: 'walnut', boxc: 'walnut', porchc: 'rose', chimneyc: 'walnut', pathc: 'honey', signc: 'white' };
  const usualOut = () => Object.assign(Object.fromEntries(Object.keys(OUT).map(k => [k, OUT[k].of[0][0]])), OUT_COLORS, { text: '' });

  // ---------- rooms and doors ----------
  const roomOf = (h, id) => h.rooms.find(r => r.id === id), rOf = p => p.r || 1;
  const newHome = () => ({ rooms: [{ id: 1, x: 0, y: 0, w: 12, h: 9 }], doors: [], front: { r: 1, at: 5 }, out: null, rights: FREE_ROOMS, past: [], seen: false });
  // how two rooms touch: null, or {a, b, side: 'v' (a above b) or 'h' (a left of b), lo, hi}: the columns or rows both have, on the plan
  function link(h, p, q){
    if (!p || !q || p === q) return null;
    for (const [a, b] of [[p, q], [q, p]]){
      if (a.y + a.h === b.y){ const lo = Math.max(a.x, b.x), hi = Math.min(a.x + a.w, b.x + b.w); if (hi - lo >= 2) return { a, b, side: 'v', lo, hi }; }
      if (a.x + a.w + 1 === b.x){ const lo = Math.max(a.y, b.y) + WALL, hi = Math.min(a.y + a.h, b.y + b.h); if (hi - lo >= 2) return { a, b, side: 'h', lo, hi }; }
    }
    return null;
  }
  const clash = (a, b) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h && b.y < a.y + a.h;
  // a door as tiles: {a, b, k, side, lo, n, tiles: [[x, y]], front: [[x, y]] the floor on both sides of it}
  function passage(h, d){
    const l = link(h, roomOf(h, d.a), roomOf(h, d.b)); if (!l) return null;
    const open = d.k === 'open', n = open ? l.hi - l.lo : 2, from = l.side === 'v' ? l.a.x : l.a.y, lo = open ? l.lo : clamp(from + (l.a.id === d.a ? d.at : 0), l.lo, l.hi - 2), tiles = [], front = [];
    for (let i = lo; i < lo + n; i++){ if (l.side === 'v'){ tiles.push([i, l.b.y], [i, l.b.y + 1]); front.push([i, l.b.y - 1], [i, l.b.y + 2]); } else { tiles.push([l.a.x + l.a.w, i]); front.push([l.a.x + l.a.w - 1, i], [l.b.x, i]); } }
    return { a: l.a.id, b: l.b.id, k: d.k, side: l.side, lo, n, tiles, front };
  }
  const passages = h => h.doors.map(d => passage(h, d)).filter(Boolean);
  function frontFree(h, r, at){ return !!r && isInt(at, 0, r.w - 2) && !h.rooms.some(q => q !== r && q.y <= r.y + r.h && q.y + q.h > r.y + r.h && q.x < r.x + at + 2 && q.x + q.w > r.x + at); }
  // everything that must be true of a house. Doors that still can stay do; missing ones are made. Null, or why it cannot be
  function mend(s, h){
    const x0 = Math.min(...h.rooms.map(r => r.x)), y0 = Math.min(...h.rooms.map(r => r.y)); for (const r of h.rooms){ r.x -= x0; r.y -= y0; }
    if (Math.max(...h.rooms.map(r => r.x + r.w)) > PLAN.w || Math.max(...h.rooms.map(r => r.y + r.h)) > PLAN.h) return 'The house cannot get any bigger that way.';
    for (const a of h.rooms) for (const b of h.rooms) if (a.id < b.id && clash(a, b)) return 'There is another room in the way.';
    const doors = []; // one to a pair of rooms, written down from the upper or left one
    for (const d of h.doors){ const p = passage(h, d); if (p && !doors.some(q => q.a === p.a && q.b === p.b)) doors.push({ a: p.a, b: p.b, at: p.lo - (p.side === 'v' ? roomOf(h, p.a).x : roomOf(h, p.a).y), k: d.k }); }
    h.doors = doors;
    for (let guard = 0; guard < MAX_ROOMS; guard++){
      const inn = new Set([h.rooms[0].id]); for (let k = 0; k < h.rooms.length; k++) for (const d of h.doors) if (inn.has(d.a) !== inn.has(d.b)){ inn.add(d.a); inn.add(d.b); }
      if (inn.size === h.rooms.length) break;
      let best = null; for (const a of h.rooms) for (const b of h.rooms) if (inn.has(a.id) && !inn.has(b.id)){ const l = link(h, a, b); if (l && (!best || l.hi - l.lo > best.hi - best.lo)) best = l; }
      if (!best) return 'Every room has to touch the rest of the house.';
      h.doors.push(newDoor(s, h, best));
    }
    if (!frontFree(h, roomOf(h, h.front.r), h.front.at)){ // the way out moves along its wall, or to the lowest room
      const at = h.front.at, spots = []; for (const r of h.rooms) for (let i = 0; i <= r.w - 2; i++) if (frontFree(h, r, i)) spots.push([r.id === h.front.r ? Math.abs(i - at) : 1000 - (r.y + r.h) * 10 + Math.abs(i - r.w / 2 + 1), r.id, i]);
      spots.sort((x, y) => x[0] - y[0]); if (!spots.length) return 'There has to be a way out.'; h.front = { r: spots[0][1], at: spots[0][2] };
    }
    return null;
  }
  // in the middle, unless something hangs or stands there and there is a clear spot
  function newDoor(s, h, l){
    const base = l.side === 'v' ? l.a.x : l.a.y, mid = Math.floor((l.lo + l.hi) / 2) - 1, all = []; for (let i = l.lo; i <= l.hi - 2; i++) all.push(i);
    const busy = at => { const p = passage(h, { a: l.a.id, b: l.b.id, at: at - base, k: 'door' }); return s.decor.placed.filter(q => inWay(h, q, [p])).length; };
    all.sort((x, y) => busy(x) - busy(y) || Math.abs(x - mid) - Math.abs(y - mid)); return { a: l.a.id, b: l.b.id, at: all[0] - base, k: 'door' };
  }

  // ---------- things in rooms ----------
  let BY = {}; B.know = by => { BY = by; }; // zoo/sim.js: every thing there is
  const sizeOf = (d, f) => (f || 0) % 2 && !d.wall ? [d.h, d.w] : [d.w, d.h];
  const layer = d => d.wall ? 'wall' : d.flat ? 'flat' : d.small ? 'small' : 'stand';
  const tilesOf = (d, x, y, f) => { const [w, h] = sizeOf(d, f), out = []; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push((x + i) + ',' + (y + j)); return out; };
  // can the two be in the same place? A rug lies under everything; a small thing stands on a table
  const together = (a, b) => { const x = layer(a), y = layer(b); return x === y ? false : x === 'flat' || y === 'flat' || x === 'wall' || y === 'wall' || x === 'small' && !!b.top || y === 'small' && !!a.top; };
  // is this placed thing in the way of one of these doors? On the wall where the opening is, or right before it
  function inWay(h, q, ps){
    const d = BY[q.item], r = roomOf(h, rOf(q)); if (!d || !r || d.flat || d.small && !d.wall) return false;
    const mine = new Set(tilesOf(d, r.x + q.x, r.y + q.y, q.f)); return ps.some(p => (d.wall ? p.tiles : p.front).some(([x, y]) => mine.has(x + ',' + y)));
  }
  const inside = (d, x, y, f, r) => { const [w, h] = sizeOf(d, f); return x >= 0 && y >= 0 && x + w <= r.w && y + h <= (d.wall ? WALL : r.h) && (d.wall || y >= WALL); };
  // why a thing cannot go there; null when it can. skip: the uid of itself
  B.whyNot = function (s, d, x, y, skip, room = 1, f = 0){
    const h = s.home || newHome(), r = roomOf(h, room); if (!r) return 'There is no such room.';
    if (!inside(d, x, y, f, r)) return d.wall ? 'That goes on the wall, in a clear spot.' : 'That does not fit there.';
    const mine = tilesOf(d, x, y, f), used = new Set();
    for (const p of s.decor.placed) if (p.uid !== skip && rOf(p) === room && BY[p.item] && !together(d, BY[p.item])) for (const k of tilesOf(BY[p.item], p.x, p.y, p.f)) used.add(k);
    if (mine.some(k => used.has(k))) return d.wall ? 'That goes on the wall, in a clear spot.' : 'That does not fit there.';
    if (inWay(h, { item: d.id, r: room, x, y, f }, passages(h))) return d.wall ? 'There is a door there.' : 'That would block the door.';
    return null;
  };
  B.fits = (s, d, x, y, skip, room, f) => !B.whyNot(s, d, x, y, skip, room, f);

  // ---------- the house as one map, for walking about and drawing ----------
  B.homeOf = s => s.home || newHome();
  B.dims = s => { const h = B.homeOf(s); return { w: Math.max(...h.rooms.map(r => r.x + r.w)), h: Math.max(...h.rooms.map(r => r.y + r.h)), wall: WALL }; };
  B.exit = s => { const h = B.homeOf(s), r = roomOf(h, h.front.r); return { x: r.x + h.front.at, y: r.y + r.h, r }; }; // the first of its two tiles; y: the row below the floor
  B.roomAt = (s, x, y) => B.homeOf(s).rooms.find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) || null;
  // everything placed, with where it is on the plan (x, y), its size as it stands (w, h), its room and what it is (d)
  B.things = function (s){
    const h = B.homeOf(s), out = [];
    for (const p of s.decor.placed){ const d = BY[p.item], r = roomOf(h, rOf(p)); if (!d || !r) continue; const [w, hh] = sizeOf(d, p.f); out.push(Object.assign({}, p, { lx: p.x, ly: p.y, x: r.x + p.x, y: r.y + p.y, w, h: hh, d, room: r, lift: 0 })); }
    for (const p of out) if (p.d.small) for (const q of out) if (q.d.top && q.room === p.room && p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h){ p.lift = q.d.top; p.base = q.y + q.h; }
    return out;
  };
  // {W, H, walk(x, y)}: floors, less what stands on them, and the doorways
  B.ground = function (s){
    const h = B.homeOf(s), { w: W, h: H } = B.dims(s), ok = new Uint8Array(W * H);
    for (const r of h.rooms) for (let y = r.y + WALL; y < r.y + r.h; y++) ok.fill(1, y * W + r.x, y * W + r.x + r.w);
    for (const p of passages(h)) for (const [x, y] of p.tiles) ok[y * W + x] = 1;
    for (const p of B.things(s)) if (!p.d.wall && !p.d.flat && !(p.d.small && p.lift)) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) ok[(p.y + j) * W + p.x + i] = 0;
    return { W, H, walk: (x, y) => x >= 0 && y >= 0 && x < W && y < H && ok[y * W + x] === 1 };
  };
  // a photo keeps the rooms and what is near the camera; one from before there were rooms has the first room only
  B.forPhoto = function (s, near){
    const h = B.homeOf(s), seen = new Set(B.things(s).filter(p => near(p) || near({ x: p.x + p.w - 1, y: p.y + p.h - 1 })).map(p => p.uid));
    return { room: { wall: s.decor.wall, floor: s.decor.floor, placed: s.decor.placed.filter(p => seen.has(p.uid)).map(p => { const q = copy(p); delete q.uid; return q; }) }, home: { rooms: copy(h.rooms).map(r => { delete r.name; return r; }), doors: copy(h.doors), front: copy(h.front) } };
  };
  B.fromPhoto = function (s, photo){
    s.decor.wall = photo.room.wall; s.decor.floor = photo.room.floor; s.decor.placed = photo.room.placed.map((p, i) => Object.assign({ uid: i + 1 }, copy(p))); if (photo.home) Object.assign(s.home, copy(photo.home));
  };
  // what a room wears: {p, c} of its wall or floor. Papers with their own colours have no c
  B.paint = (s, r, part) => r[part] || (r.id === 1 ? { p: s.decor[part] } : { p: part === 'wall' ? 'plain' : 'boards' });
  // where a new room of this size could go: next to every side of every room, lined up with it
  B.spots = function (s, w, hh, skip){
    const h = B.homeOf(s), rooms = h.rooms.filter(r => r.id !== skip), out = [], seen = new Set();
    for (const r of rooms) for (const [x, y, side] of [[r.x + r.w + 1, r.y, 'right'], [r.x - w - 1, r.y, 'left'], [r.x, r.y + r.h, 'below'], [r.x, r.y - hh, 'above'], [r.x + r.w - w, r.y + r.h, 'below'], [r.x + r.w - w, r.y - hh, 'above'], [r.x + r.w + 1, r.y + r.h - hh, 'right'], [r.x - w - 1, r.y + r.h - hh, 'left']]){
      const k = x + ',' + y; if (seen.has(k)) continue; seen.add(k); if (rooms.some(q => clash(q, { x, y, w, h: hh })) || out.some(o => o.by === r.id && o.side === side)) continue;
      const t = { rooms: copy(rooms).concat({ id: 99, x, y, w, h: hh }), doors: copy(h.doors), front: copy(h.front) }; if (!mend(s, t)) out.push({ x, y, side, by: r.id });
    }
    return out;
  };
  B.roomPrice = s => { const h = B.homeOf(s); return h.rooms.length < h.rights ? 0 : ROOM_PRICE[Math.min(h.rights - FREE_ROOMS, ROOM_PRICE.length - 1)]; };
  // may this pattern be used? The free ones by everybody
  const owns = (s, part, id, list) => { const it = list.find(x => x.id === id); return !!it && (it.price === 0 || s.decor[part + 's'].includes(id)); };
  B.owns = owns;

  // ---------- undo ----------
  const layoutOf = h => JSON.stringify([h.rooms, h.doors, h.front]);
  const before = s => ({ placed: new Map(s.decor.placed.map(p => [p.uid, JSON.stringify(p)])), order: s.decor.placed.map(p => p.uid), layout: layoutOf(s.home), out: JSON.stringify(s.home.out), wall: s.decor.wall, floor: s.decor.floor });
  // what to put back: only what the change touched
  function remember(s, was){
    const e = {}, now = new Map(s.decor.placed.map(p => [p.uid, p])), p = [];
    for (const [uid, t] of was.placed) if (!now.has(uid) || JSON.stringify(now.get(uid)) !== t) p.push([uid, JSON.parse(t), was.order.indexOf(uid)]);
    for (const uid of now.keys()) if (!was.placed.has(uid)) p.push([uid, null]);
    if (p.length) e.p = p; if (layoutOf(s.home) !== was.layout) e.l = JSON.parse(was.layout); if (JSON.stringify(s.home.out) !== was.out) e.o = [JSON.parse(was.out)];
    if (s.decor.wall !== was.wall) e.w = was.wall; if (s.decor.floor !== was.floor) e.f = was.floor;
    if (!Object.keys(e).length) return; const past = s.home.past; past.push(e); while (past.length > PAST || past.length > 1 && JSON.stringify(past).length > PAST_SIZE) past.shift();
  }
  const spare = (s, id) => (s.decor.owned[id] || 0) - s.decor.placed.filter(p => p.item === id).length;
  function undo(s, k){
    const e = s.home.past.pop(); if (!e) return k.fail('There is nothing to take back.');
    let short = 0;
    if (e.p){
      for (const [uid, old] of e.p) if (!old || s.decor.placed.some(p => p.uid === uid)){ const i = s.decor.placed.findIndex(p => p.uid === uid); if (i >= 0) old ? s.decor.placed[i] = old : s.decor.placed.splice(i, 1); }
      for (const [uid, old, at] of e.p) if (old && !s.decor.placed.some(p => p.uid === uid)){ if (spare(s, old.item) > 0) s.decor.placed.splice(Math.min(at, s.decor.placed.length), 0, old); else short++; } // given away since
    }
    if (e.l) [s.home.rooms, s.home.doors, s.home.front] = e.l; if (e.o) s.home.out = e.o[0]; if (e.w) s.decor.wall = e.w; if (e.f) s.decor.floor = e.f;
    return k.okay({ short });
  }

  // ---------- old saves ----------
  B.upgrade = function (s){ const h = s.home; if (!h || typeof h !== 'object' || !Array.isArray(h.rooms) || !h.rooms.length){ s.home = newHome(); return; } for (const [k, v] of Object.entries(newHome())) if (h[k] === undefined) h[k] = v; };

  // ---------- what the keeper does ----------
  const MINE = new Set(['place', 'shift', 'stow', 'wall', 'floor']);
  B.isMine = t => MINE.has(t) || t.startsWith('home-');
  // k: {fail, okay, count, animal, cleanName, WALLS, FLOORS, MAX}, from zoo/sim.js
  B.act = function (s, a, k, opts){
    if (a.type === 'home-undo') return undo(s, k);
    if (a.type === 'home-seen'){ s.home.seen = true; return k.okay(); }
    const was = before(s), res = change(s, a, k, opts); if (res.ok) remember(s, was); return res;
  };
  function change(s, a, k, opts){
    const { fail, okay } = k, h = s.home, thing = () => isInt(a.uid, 1, 1e9) ? s.decor.placed.find(q => q.uid === a.uid) : null, turn = v => v === undefined ? 0 : isInt(v, 0, 3) ? v : null;
    const room = (v, usual) => { const id = v === undefined ? usual : v; return isInt(id, 1, 1e6) ? roomOf(h, id) : null; };
    switch (a.type){
      case 'place': {
        const d = has(BY, a.item) ? BY[a.item] : null, r = room(a.r, 1), f = turn(a.f); if (!d) return fail('There is no such thing.'); if (!r) return fail('There is no such room.');
        if (f === null || a.c !== undefined && !(has(BY_COLOR, a.c) && d.tint)) return fail('That did not make sense.');
        if (!isInt(a.x, 0, r.w - 1) || !isInt(a.y, 0, r.h - 1)) return fail('That spot is outside the room.');
        const buy = spare(s, d.id) <= 0; if (buy && !d.free) return fail('You need to get another one first.');
        if (s.decor.placed.length >= k.MAX || buy && Object.values(s.decor.owned).reduce((x, y) => x + y, 0) >= k.MAX) return fail('The house is full to the roof! Put something away first.');
        const why = B.whyNot(s, d, a.x, a.y, -1, r.id, f); if (why) return fail(why);
        if (buy) s.decor.owned[d.id] = (s.decor.owned[d.id] || 0) + 1;
        const p = { uid: s.nextId++, item: d.id, x: a.x, y: a.y }; if (r.id !== 1) p.r = r.id; if (f && !d.wall) p.f = f; if (a.c && a.c !== d.tint) p.c = a.c;
        s.decor.placed.push(p); k.count(s, 'place'); return okay({ uid: p.uid });
      }
      case 'shift': {
        const p = thing(); if (!p) return fail('That is not in the room.'); const r = room(a.r, rOf(p)), d = BY[p.item], f = a.f === undefined ? p.f || 0 : turn(a.f); if (!r) return fail('There is no such room.'); if (!d || f === null) return fail('That did not make sense.');
        if (!isInt(a.x, 0, r.w - 1) || !isInt(a.y, 0, r.h - 1)) return fail('That spot is outside the room.');
        const why = B.whyNot(s, d, a.x, a.y, p.uid, r.id, f); if (why) return fail(why);
        p.x = a.x; p.y = a.y; if (r.id !== 1) p.r = r.id; else delete p.r; if (f && !d.wall) p.f = f; else delete p.f; return okay();
      }
      case 'stow': { const p = thing(); if (!p) return fail('That is not in the room.'); s.decor.placed = s.decor.placed.filter(q => q !== p); return okay(); }
      case 'wall': case 'floor': { // room 1 in a paper with its own colours
        const list = a.type === 'wall' ? k.WALLS : k.FLOORS, it = list.find(x => x.id === a.id); if (!it || it.tint || !s.decor[a.type + 's'].includes(a.id)) return fail(a.type === 'wall' ? 'Get that wallpaper first.' : 'Get that floor first.');
        s.decor[a.type] = a.id; delete roomOf(h, 1)[a.type]; return okay();
      }
      case 'home-look': { // turned, painted, a light put on or out
        const p = thing(); if (!p) return fail('That is not in the room.'); const d = BY[p.item]; if (!d) return fail('That did not make sense.');
        if (a.f !== undefined){
          const f = turn(a.f); if (f === null || d.wall) return fail('That one cannot be turned.');
          let at = B.whyNot(s, d, p.x, p.y, p.uid, rOf(p), f) ? null : [0, 0]; // it may step aside a little to make the turn
          for (const m of [[-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, 0], [0, -2]]) if (!at && !B.whyNot(s, d, p.x + m[0], p.y + m[1], p.uid, rOf(p), f)) at = m;
          if (!at) return fail('There is no room to turn it here.'); p.x += at[0]; p.y += at[1]; if (f) p.f = f; else delete p.f;
        }
        if (a.c !== undefined){ if (!has(BY_COLOR, a.c) || !d.tint) return fail('That one stays as it is.'); if (a.c === d.tint) delete p.c; else p.c = a.c; }
        if (a.off !== undefined){ if (!d.lamp || typeof a.off !== 'boolean') return fail('That is not a light.'); if (a.off) p.off = 1; else delete p.off; }
        return okay();
      }
      case 'home-hang': { // a picture in a frame: one of ours, a portrait as somebody looks today, or one of the keeper's own photos
        const p = thing(), d = p && BY[p.item]; if (!d || !d.pic) return fail('That is not a picture frame.');
        if (a.k === 'art' && ART.some(x => x.id === a.pic)) p.pic = { k: 'art', id: a.pic };
        else if (a.k === 'pet'){ const x = isInt(a.pic, 1, 1e9) && k.animal(s, a.pic); if (!x) return fail('That animal is not here.'); p.pic = { k: 'pet', genes: copy(x.genes), stage: x.stage }; }
        else if (a.k === 'photo'){ if (typeof a.pic !== 'string' || !/^[0-9a-f]{6,40}$/.test(a.pic) || opts.photo !== a.pic) return fail('That photo is not in the scrapbook.'); p.pic = { k: 'photo', id: a.pic }; }
        else return fail('There is no such picture.');
        return okay();
      }
      case 'home-paint': {
        const r = room(a.r, 1), part = a.part; if (!r) return fail('There is no such room.'); if (part !== 'wall' && part !== 'floor') return fail('That did not make sense.');
        const list = part === 'wall' ? k.WALLS : k.FLOORS, it = list.find(x => x.id === a.p); if (!it) return fail('There is no such ' + (part === 'wall' ? 'wallpaper.' : 'floor.'));
        if (!owns(s, part, a.p, list)) return fail(part === 'wall' ? 'Get that wallpaper first.' : 'Get that floor first.');
        if (it.tint ? a.c !== undefined && !has(BY_COLOR, a.c) : a.c !== undefined) return fail('That one has its own colours.');
        r[part] = it.tint ? { p: it.id, c: a.c || it.tint } : { p: it.id }; return okay();
      }
      case 'home-name': { const r = room(a.r, 1), n = typeof a.name === 'string' ? k.cleanName(a.name) : ''; if (!r) return fail('There is no such room.'); if (n) r.name = n; else delete r.name; return okay(); }
      case 'home-out': {
        if (a.set === null){ h.out = null; return okay(); }
        if (!a.set || typeof a.set !== 'object' || Array.isArray(a.set)) return fail('That did not make sense.');
        const o = Object.assign(usualOut(), h.out || {}); let n = 0;
        for (const [key, v] of Object.entries(a.set)){
          if (has(OUT, key)){ if (!OUT[key].of.some(x => x[0] === v)) return fail('That did not make sense.'); } else if (has(OUT_COLORS, key)){ if (!has(BY_COLOR, v)) return fail('That did not make sense.'); }
          else if (key === 'text'){ if (typeof v !== 'string') return fail('That did not make sense.'); o.text = k.cleanName(v); n++; continue; } else return fail('That did not make sense.');
          o[key] = v; n++;
        }
        if (!n) return fail('That did not make sense.'); h.out = o; return okay();
      }
    }
    // the plan: tried on a copy first, so a refusal changes nothing
    const t = { rooms: copy(h.rooms), doors: copy(h.doors), front: copy(h.front) }, r = room(a.r, 0) && roomOf(t, a.r); let cost = 0, made = 0, tries = null;
    const size = () => isInt(a.w, SIZE.minW, SIZE.maxW) && isInt(a.h, SIZE.minH, SIZE.maxH), spot = () => isInt(a.x, -PLAN.w, PLAN.w * 2) && isInt(a.y, -PLAN.h, PLAN.h * 2);
    switch (a.type){
      case 'home-add': {
        if (!size() || !spot()) return fail('That did not make sense.'); if (t.rooms.length >= MAX_ROOMS) return fail('Ten rooms! That is as big as a house can be.');
        cost = B.roomPrice(s); if (s.hearts < cost) return fail('That needs ' + cost + ' hearts.');
        made = Math.max(...t.rooms.map(q => q.id), ...s.decor.placed.map(rOf), h.lastRoom || 1) + 1; t.rooms.push({ id: made, x: a.x, y: a.y, w: a.w, h: a.h, wall: { p: 'plain', c: ['mint', 'peach', 'sky', 'lilac', 'butter'][made % 5] }, floor: { p: 'boards', c: 'honey' } }); break;
      }
      case 'home-move': if (!r || !spot()) return fail('That did not make sense.'); r.x = a.x; r.y = a.y; break;
      case 'home-size': {
        if (!r || !size()) return fail('Rooms can be ' + SIZE.minW + ' to ' + SIZE.maxW + ' wide and ' + (SIZE.minH - WALL) + ' to ' + (SIZE.maxH - WALL) + ' deep.');
        const dx = a.w - r.w, dy = a.h - r.h, right = r.x + r.w, low = r.y + r.h, grow = (pushX, pushY) => { const c = copy(t), q = roomOf(c, r.id); for (const o of c.rooms) if (o !== q){ if (pushX && o.x >= right) o.x += dx; if (pushY && o.y >= low) o.y += dy; } q.w = a.w; q.h = a.h; return c; };
        tries = [grow(1, 1), grow(0, 1), grow(1, 0), grow(0, 0)]; break; // the neighbours make way, or stay where that works better
      }
      case 'home-drop': if (!r) return fail('There is no such room.'); if (r.id === 1) return fail('The first room stays. It is where everything began.'); t.rooms = t.rooms.filter(q => q !== r); t.doors = t.doors.filter(d => d.a !== r.id && d.b !== r.id); break;
      case 'home-door': {
        const p = room(a.a, 0), q = room(a.b, 0), l = p && q && link(t, roomOf(t, p.id), roomOf(t, q.id)); if (!l) return fail('Those rooms do not touch.');
        t.doors = t.doors.filter(d => !(d.a === l.a.id && d.b === l.b.id));
        if (a.k === 'none'){ const n = t.doors.length, why = mend(s, t); if (why) return fail(why); if (t.doors.length > n) return fail('That is the only way into that room.'); break; }
        if (!['door', 'arch', 'open'].includes(a.k)) return fail('That did not make sense.');
        if (a.at === undefined){ t.doors.push(Object.assign(newDoor(s, t, l), { k: a.k })); break; }
        const base = l.side === 'v' ? l.a.x : l.a.y; if (!isInt(a.at, l.lo - base, l.hi - 2 - base)) return fail('A door does not fit there.'); t.doors.push({ a: l.a.id, b: l.b.id, at: a.at, k: a.k }); break;
      }
      case 'home-front': if (!r || !frontFree(t, r, a.at)) return fail('The front door needs open ground before it.'); t.front = { r: r.id, at: a.at }; break;
      default: return fail('That did not make sense.');
    }
    let good = null, why = null; for (const c of tries || [t]){ why = mend(s, c); if (!why){ good = c; break; } } if (!good) return fail(why);
    h.rooms = good.rooms; h.doors = good.doors; h.front = good.front; if (made){ h.lastRoom = made; if (h.rooms.length > h.rights) h.rights = h.rooms.length; s.hearts -= cost; }
    // what no longer has a place goes to the storeroom
    const ps = passages(h), n = s.decor.placed.length;
    s.decor.placed = s.decor.placed.filter(q => { const rr = roomOf(h, rOf(q)), d = BY[q.item]; if (!rr) return false; if (!d) return true; return inside(d, q.x, q.y, q.f, rr) && !inWay(h, q, ps); });
    return okay({ room: made || undefined, stowed: n - s.decor.placed.length });
  }

  Object.assign(B, { WALL, SIZE, PLAN, MAX_ROOMS, FREE_ROOMS, COLORS, BY_COLOR, WALLS, FLOORS, DECOR, SETS, FIRST, ART, OUT, OUT_COLORS, usualOut, newHome, roomOf, rOf, link, passages, passage, frontFree, sizeOf, layer, spare, clash, mend });
  return B;
});
