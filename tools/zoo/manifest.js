#!/usr/bin/env node
// What to paint: one portrait for every species at every stage, read from zoo/sim.js each time it runs, so new species
// are in it by themselves. Used by tools/zoo/studio-batch.py.
//   node tools/zoo/manifest.js                  every species: {negative, items: [{id, prompt, seed, w, h}]}
//   node tools/zoo/manifest.js hybrid <file>    the three stages of each look in a JSON file of genes (one, or a list; - reads
//                                               standard input). ZooSim.hybridGenes(a, b, seed) makes such genes.
'use strict';
const Z = require('../../zoo/sim.js');
const P = require('../../zoo/portraits.js');

const STYLE = 'Soft gouache storybook illustration, original character design, one animal alone, head and shoulders, facing the viewer, big shiny friendly eyes, rosy cheeks, gentle smile, soft rounded shapes, warm daylight, plain pale pastel background, centred, square picture';
const NEGATIVE = 'text, letters, watermark, logo, signature, frame, border, person, human, hands, clothes, collar, two animals, extra limbs, deformed, scary, sharp teeth, blood, injury, crying, dark, horror, photo, 3d render, pixel art, existing cartoon character';
const AGE = [
  'a tiny newborn with an oversized round head, a small body and huge curious eyes',
  'a gangly awkward teenager with a scruffy tuft sticking up on its head, slightly too big for its own legs, one eyebrow raised and a lopsided shy grin',
  'a healthy calm grown-up, neat and well cared for, with a proud kind look',
];

// ---------- words for the genes ----------
function colour([h, s, l]){
  const light = l >= 92 ? 'very pale ' : l >= 68 ? 'light ' : l <= 14 ? 'near-black ' : l <= 32 ? 'dark ' : '';
  if (s <= 12 || l >= 95) return l >= 88 ? 'white' : l >= 68 ? 'light grey' : l >= 34 ? 'grey' : l >= 16 ? 'dark grey' : 'black';
  const name = h < 12 || h >= 352 ? (l > 70 ? 'pink' : 'red') : h < 45 ? (s < 60 || l < 40 ? (l > 72 ? 'cream' : 'brown') : l > 74 ? 'peach' : 'orange') : h < 66 ? (s < 45 ? (l > 72 ? 'cream' : 'olive brown') : 'golden yellow')
    : h < 160 ? 'green' : h < 195 ? 'teal' : h < 250 ? (s < 30 ? 'slate blue' : 'blue') : h < 292 ? 'purple' : 'pink';
  return (name === 'cream' || name === 'peach' ? '' : light) + name;
}
const WORDS = {
  body: { round: 'a chubby round body', long: 'a long sleek body', bird: 'a plump bird body', stand: '', low: '', wader: '', squat: '', whale: '' },
  ears: { round: 'round ears', fluffy: 'big fluffy ears', point: 'pointed ears', huge: 'enormous tall ears', long: 'long upright ears', flop: 'floppy ears', tiny: 'tiny ears', nub: 'small stubby ears', tufts: 'feathery ear tufts', gills: 'feathery pink gills on the sides of its head', big: 'huge fan-shaped ears', bat: 'big pointed bat ears', dark: 'round black ears', leaf: 'leaf-shaped ears', spear: 'tall upright ears', casque: 'a small crest on its head', button: 'little round ears', perk: 'perky upright ears', none: '' },
  snout: { muzzle: 'a soft short muzzle', big: 'a wide soft nose', point: 'a small pointed snout', tiny: 'a tiny pink nose', pig: 'a round pink pig snout', bill: 'an orange duck bill', beak: 'a little orange beak', trunk: 'a short curly trunk', wide: 'a wide smiling mouth', soft: 'a soft muzzle', flatbill: 'a broad flat bill', hook: 'a curved beak with a dark tip', clownbill: 'a big colourful orange beak', star: 'a little pink star-shaped nose', lobes: 'a big soft whiskery muzzle', grin: 'a small dark nose and a happy grin', none: '' },
  tail: { curl: 'a curly tail', long: 'a long thick tail', stub: 'a stubby tail', feather: 'tail feathers', ringed: 'a fluffy ringed tail', fluff: 'a bushy tail', puff: 'a white puff tail', flipper: 'a flipper tail', tuft: 'a tail with a tuft', tabby: 'a striped tail', prop: 'a strong tail', paddle: 'a flat paddle tail', bushy: 'a bushy ringed tail', plume: 'a big fluffy plume of a tail', spiral: 'a spiral tail', fluke: 'a whale tail', spoon: 'a round flat tail', thin: 'a thin tail', none: '' },
  mark: { belly: 'a paler tummy', tux: 'a white face and chest', face: 'a paler face', snout: 'a paler muzzle', cheeks: 'pink cheeks', mask: 'a mask-like patch round each eye', wool: 'curly wool', spots: 'small pale spots', stars: 'little star-shaped spots', hearts: 'little heart-shaped spots', stripes: 'dark stripes', tiger: 'dark tiger stripes', panda: 'black patches round the eyes', patches: 'brown patches', zebra: 'black and white stripes', bandit: 'a dark mask round the eyes', skunk: 'a white stripe over the head', throat: 'a pale throat', bands: 'soft yellow bands', speckle: 'small speckles', fleece: 'thick curly fleece', none: '' },
  extra: { whiskers: 'long whiskers', wings: 'small wings', flippers: 'flippers', quills: 'soft rounded quills on its back', teeth: 'two small front teeth', nostrils: 'two big nostrils', claws: 'long gentle claws', nubs: 'two tiny horn nubs', shell: 'a rounded patterned shell', batwings: 'soft folded bat wings', mane: 'a fluffy mane', horns: 'two short soft knobs on its head', mohawk: 'a short upright mane', pouch: 'a cosy pouch', diggers: 'big pink digging paws', horn: 'one long spiral horn', leaf: 'a small green leaf held in its paws', none: '' },
};
// a part this file has no words for yet (a new species) is named as it is: "a shell", "stripes"
const word = (k, v) => Object.prototype.hasOwnProperty.call(WORDS[k], v) ? WORDS[k][v] : String(v).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^a-zA-Z ]+/g, ' ').toLowerCase().trim();
const looks = (g, keys) => keys.map(k => word(k, g[k])).filter(Boolean).join(', ');

const a = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const coat = g => g.body === 'bird' ? 'feathers' : 'colouring';

const seedOf = id => { let h = 2166136261 >>> 0; for (const c of id){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483647; };
const item = (id, prompt) => ({ id, prompt, seed: seedOf(id), w: 1024, h: 1024 });

const cap = w => w[0].toUpperCase() + w.slice(1);
function speciesPrompt(s, stage){
  const kind = (stage === 0 ? s.name : s.names[2]).toLowerCase();
  const who = ['a baby ', 'a teenage ', 'a grown-up '][stage] + kind;
  return `Portrait of ${who}, very cute: ${AGE[stage]}. ${cap(colour(s.g.fur))} ${coat(s.g)} with ${colour(s.g.belly)} markings, ${looks(s.g, ['ears', 'snout', 'mark', 'extra'])}. Clearly recognisable as ${a(kind)}. ${STYLE}.`;
}
// any look at all: which animals it is a mix of, then every part in words
function genesPrompt(g, stage){
  const kinds = (g.kind || [g.sp]).filter(k => Z.BY_SP[k]).map(k => Z.BY_SP[k].name.toLowerCase());
  const who = kinds.length > 1 ? `an imaginary animal, one gentle natural blend of ${kinds.slice(0, -1).map(a).join(', ')} and ${a(kinds[kinds.length - 1])}` : `${a(kinds[0] || 'small animal')} with an unusual coat`;
  return `Portrait of ${who}, very cute: ${AGE[stage]}. ${cap(colour(g.fur))} ${coat(g)} with ${colour(g.belly)} markings and ${colour(g.dark)} details, ${looks(g, P.PARTS)}. One head, one body. ${STYLE}.`;
}
// babies first, then grown-ups, then teens: a run that stops early has made the most useful ones
function manifest(){ return { negative: NEGATIVE, items: [0, 2, 1].flatMap(st => Z.SPECIES.map(s => item(s.id + '-' + st, speciesPrompt(s, st)))) }; }
function hybrids(list){
  const ok = g => g && typeof g === 'object' && P.PARTS.every(k => typeof g[k] === 'string') && P.COATS.every(k => Array.isArray(g[k]) && g[k].length === 3 && g[k].every(Number.isFinite));
  return { negative: NEGATIVE, items: (Array.isArray(list) ? list : [list]).map(g => g && g.genes || g).flatMap(g => { if (!ok(g)) throw new Error('these are not an animal\'s genes: ' + JSON.stringify(g).slice(0, 200)); return [0, 2, 1].map(st => item(P.idOf(g, st), genesPrompt(g, st))); }) };
}
module.exports = { manifest, hybrids, genesPrompt, speciesPrompt, colour, STYLE, NEGATIVE };

if (require.main === module){
  const [mode, file] = process.argv.slice(2);
  try { process.stdout.write(JSON.stringify(mode === 'hybrid' ? hybrids(JSON.parse(require('node:fs').readFileSync(file === '-' || !file ? 0 : file, 'utf8'))) : manifest(), null, 1) + '\n'); }
  catch (e) { console.error(e.message); process.exit(1); }
}
