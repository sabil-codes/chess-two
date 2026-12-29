// The wild ones of the mountain: who they are and what they look like, as genes (zoo/hd.js draws them, zoo/wild-beasts.js adds what only they have).
// They are neighbours and not zoo animals: they are not in Z.SPECIES, never in the rescue pool, never in a pen, and the animal book does not count them.
// Real animals of Algeria, most of them of Kabylia and the Djurdjura. id, name, kab: the Kabyle name (sources in the job's notes), own: what its
// young, half grown and grown ones are called, likes: what she can leave out for it, when: day, dusk or night, from: where it lives.
(function (root, factory){ const K = factory(); if (typeof module === 'object' && module.exports) module.exports = K; else root.ZooWildKinds = K; })(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const KINDS = [
    { id: 'porcupine', name: 'Crested porcupine', short: 'Porcupine', kab: 'aruy', own: ['Porcupette', 'Young porcupine', 'Porcupine'], likes: 'roots', when: 'night', from: 'The oak woods',
      g: { body: 'round', ears: 'tiny', snout: 'big', tail: 'none', mark: 'none', extra: 'none', fur: [22, 20, 30], belly: [28, 20, 50], dark: [24, 18, 18] } },
    { id: 'wolf', name: 'African wolf', short: 'Wolf', kab: 'uccen', own: ['Pup', 'Lanky one', 'Wolf'], likes: 'figs', when: 'dusk', from: 'Everywhere, usually just leaving',
      g: { body: 'stand', ears: 'point', snout: 'point', tail: 'fluff', mark: 'belly', extra: 'none', fur: [33, 38, 55], belly: [40, 42, 86], dark: [22, 26, 22] } },
    { id: 'macaque', name: 'Barbary macaque', short: 'Macaque', kab: 'ibki', own: ['Infant', 'Young macaque', 'Macaque'], likes: 'figs', when: 'day', from: 'The cedars of the Djurdjura',
      g: { body: 'stand', ears: 'round', snout: 'muzzle', tail: 'none', mark: 'face', extra: 'none', fur: [38, 38, 55], belly: [22, 38, 74], dark: [24, 34, 30] } },
    { id: 'hyena', name: 'Striped hyena', short: 'Hyena', kab: 'ifis', own: ['Cub', 'Young hyena', 'Hyena'], likes: 'bones', when: 'night', from: 'The gorges, after dark',
      g: { body: 'stand', ears: 'point', snout: 'muzzle', tail: 'fluff', mark: 'wild', extra: 'none', fur: [40, 24, 68], belly: [30, 12, 42], dark: [262, 10, 20] } },
    { id: 'partridge', name: 'Barbary partridge', short: 'Partridge', kab: 'tasekkurt', own: ['Chick', 'Young partridge', 'Partridge'], likes: 'grain', when: 'day', from: 'The stony slopes under the villages',
      g: { body: 'bird', ears: 'none', snout: 'beak', tail: 'stub', mark: 'wild', extra: 'wings', fur: [26, 20, 58], belly: [26, 50, 74], dark: [12, 58, 32], beak: [8, 78, 54] }, baby: { fur: [36, 46, 68], belly: [42, 54, 86] } },
    { id: 'nuthatch', name: 'Kabyle nuthatch', short: 'Nuthatch', kab: null, own: ['Fledgling', 'Young nuthatch', 'Nuthatch'], likes: 'seeds', when: 'day', from: 'Mount Babor and four other woods, and nowhere else on Earth',
      g: { body: 'bird', ears: 'none', snout: 'beak', tail: 'stub', mark: 'wild', extra: 'wings', fur: [212, 26, 60], belly: [24, 58, 82], dark: [225, 22, 18], beak: [216, 16, 40] } },
    { id: 'eagle', name: 'Golden eagle', short: 'Eagle', kab: 'igider', own: ['Eaglet', 'Young eagle', 'Eagle'], likes: 'bones', when: 'day', from: 'The cliffs over Tala Guilef',
      g: { body: 'bird', ears: 'none', snout: 'beak', tail: 'feather', mark: 'wild', extra: 'wings', fur: [24, 40, 28], belly: [26, 36, 38], dark: [38, 66, 52], beak: [42, 86, 56] }, baby: { fur: [40, 16, 94], belly: [40, 20, 97] } },
    { id: 'gazelle', name: 'Cuvier\u2019s gazelle', short: 'Gazelle', kab: 'taɣzalt', own: ['Fawn', 'Young gazelle', 'Gazelle'], likes: 'grain', when: 'dusk', from: 'The Aur\u00e8s, two hundred kilometres to the south-east',
      g: { body: 'stand', ears: 'leaf', snout: 'soft', tail: 'puff', mark: 'wild', extra: 'none', fur: [26, 38, 48], belly: [38, 40, 92], dark: [22, 34, 22] } },
    { id: 'cheetah', name: 'Saharan cheetah', short: 'Cheetah', kab: null, own: ['Cub', 'Lanky one', 'Cheetah'], likes: 'bones', when: 'night', from: 'The Ahaggar, at the other end of the country',
      g: { body: 'stand', ears: 'round', snout: 'soft', tail: 'tabby', mark: 'wild', extra: 'none', fur: [38, 44, 76], belly: [42, 46, 92], dark: [26, 32, 26] } },
    { id: 'genet', name: 'Common genet', short: 'Genet', kab: null, own: ['Kit', 'Young genet', 'Genet'], likes: 'figs', when: 'night', from: 'The oldest oaks',
      g: { body: 'stand', ears: 'point', snout: 'point', tail: 'ringed', mark: 'wild', extra: 'none', fur: [40, 26, 72], belly: [42, 24, 88], dark: [28, 20, 22] } },
    { id: 'boar', name: 'Wild boar', short: 'Boar', kab: 'ilef', own: ['Humbug', 'Young boar', 'Boar'], likes: 'acorns', when: 'dusk', from: 'Under the cork oaks',
      g: { body: 'round', ears: 'leaf', snout: 'pig', tail: 'thin', mark: 'wild', extra: 'none', fur: [24, 20, 32], belly: [26, 22, 46], dark: [22, 24, 18] }, baby: { fur: [26, 46, 46], belly: [40, 62, 78] } },
    { id: 'stag', name: 'Barbary stag', short: 'Stag', kab: 'izerzer', own: ['Fawn', 'Spike', 'Stag'], likes: 'acorns', when: 'dusk', from: 'The forest of Akfadou',
      g: { body: 'stand', ears: 'leaf', snout: 'soft', tail: 'puff', mark: 'wild', extra: 'none', fur: [18, 44, 40], belly: [32, 34, 74], dark: [22, 32, 30] } },
  ];
  const BY = Object.fromEntries(KINDS.map(k => [k.id, k])), made = {};
  // the genes of a kind at an age: always the same object, so its pictures are kept
  function genes(id, stage = 2){ const key = id + (stage ? 1 : 0), k = BY[id]; return made[key] || (made[key] = Object.assign({ sp: 'wild-' + id, wild: id }, k.g, !stage && k.baby || {})); }
  return { KINDS, BY, genes };
});
