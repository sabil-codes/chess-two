// The sheet of one animal (zoo/card.js) and the drawer in the yard (zoo/side.js): the first look offers one thing, the right one, and
// everything that used to lie on it is still there, one tap away. The page itself is run by test/zoo-page.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DIR = path.join(__dirname, '..', 'zoo'), Z = require('../zoo/sim.js'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8');
function card(first){ const win = { ZooSim: Z, ZooFirst: first, document: { createElement: () => ({}) } }; win.self = win; vm.createContext(win); for (const f of ['needs.js', 'card.js']) vm.runInContext(read(f), win); return win.ZooCard; }
const pet = o => Object.assign({ id: 1, sp: 'otter', genes: Z.speciesGenes('otter', 'x'), nature: 'brave', name: 'Bo', stage: 1, food: 80, joy: 80, clean: 80, health: 100, sick: false, alive: true }, o), life = o => Object.assign({ rest: 80, wish: null, dozing: false, dream: 'you' }, o);
const pick = (c, a, l) => { const m = c.main(a, life(l)); return m && m.do; };

test('one button: the first need, then a wish, then what runs low, then a cuddle', () => {
  const c = card();
  assert.equal(pick(c, pet({ food: 5 })), 'feed'); assert.equal(pick(c, pet({ clean: 5 })), 'bathe'); assert.equal(pick(c, pet({ joy: 5 })), 'play'); assert.equal(pick(c, pet({ sick: true })), 'medicine'); assert.equal(pick(c, pet({ sick: true, food: 5, name: '' })), 'medicine', 'medicine before all else');
  assert.equal(pick(c, pet({ name: '' })), 'name'); assert.equal(pick(c, pet(), { wish: {} }), 'wish'); assert.equal(pick(c, pet({ food: 5 }), { wish: {} }), 'feed'); assert.equal(pick(c, pet({ joy: 35, clean: 30 })), 'bathe'); assert.equal(pick(c, pet(), { rest: 10 }), 'tuck'); assert.equal(pick(c, pet(), { rest: 10, dozing: true }), 'cuddle'); assert.equal(pick(c, pet()), 'cuddle');
  // whatever state it is in there is one, and the words fit the button
  const SAYS = { feed: /tummy/, bathe: /bath/, medicine: /Medicine/, play: /play|game/ }; for (const food of [0, 30, 90]) for (const joy of [0, 30, 90]) for (const clean of [0, 30, 90]) for (const sick of [true, false]) for (const stage of [0, 1, 2]){ const a = pet({ food, joy, clean, sick, stage }), m = c.main(a, life()), s = c.state(a, life()); assert.ok(m); if (m.why === 'need') assert.match(s.why, SAYS[m.do]); }
});
test('the first day: what the lesson is about comes first, and only what has been handed over', () => {
  const lets = l => d => l.includes(d); let c = card({ wants: () => 'cuddle', lets: lets(['cuddle', 'feed']) }); assert.equal(pick(c, pet({ food: 5, joy: 5 })), 'cuddle');
  c = card({ wants: () => null, lets: lets([]) }); assert.equal(c.main(pet({ sick: true }), life()), null); assert.equal(c.main(pet(), life()), null); c = card({ wants: () => null, lets: lets(['cuddle']) }); assert.equal(pick(c, pet({ joy: 5 })), 'cuddle', 'lonely before there are games');
});
test('nothing is lost: every button there was has its place', () => {
  const s = read('card.js'), things = read('things-ui.js'); for (const id of ['feed', 'play', 'bathe', 'medicine', 'tuck']) assert.match(s, new RegExp(`row\\([^;]*'${id}'`), id); for (const id of ['cuddle', 'find', 'move', 'rename', 'pair', 'rehome']) assert.match(s, new RegExp(`'${id}'`), id);
  for (const t of ['care', 'games', 'talk', 'about']) assert.match(s, new RegExp(`\\['${t}', `)); assert.match(things, /Check-up/); assert.match(things, /Dress up/); for (const x of ['ZooFeel.card', 'ZooAlbum.rest', 'ZooMonkey.card', 'ZooDocUI.card', 'ZooThingsUI.dishes', 'life.living', 'wishCard']) assert.ok(s.includes(x), x);
  const side = read('side.js'), all = fs.readdirSync(DIR).filter(f => f.endsWith('.js')).map(read).join('\n'); for (const id of ['miniOpen', 'wishBtn', 'photoOpen', 'thOpen', 'docOpen', 'outBtn', 'festBtn']){ assert.ok(side.includes(`'${id}'`), id); assert.ok(new RegExp(`\\.id = '${id}'|id="${id}"`).test(all), id + ' is made somewhere'); }
  // the hands of the first day point through the sheet and the drawer
  const first = read('first.js'); assert.doesNotMatch(first, /at: \(\) => '#(miniOpen|thOpen|photoOpen)'/); assert.doesNotMatch(first, /'#(rename|feed|cuddle|bathe|medicine)'/);
  assert.ok(read('index.html').indexOf('calm.css') > read('index.html').indexOf('build.css'), 'the calm styles have the last word');
});
