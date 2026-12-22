// The strategy guide: every answer works, every wrong try fails, and every number in the texts is the official one.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine/engine.js'), P = require('../engine/puzzles.js'), R = require('../site/record.js'), L = require('../site/lessons.js');

function run(l, m){
  const g = R.gameAt(E, P, L.position(l)), was = g.pieces.map(p => p.alive), type = g.pieces[m.i].type, r = P.play(E, g, 'w', m);
  if (!r.ok) return { refused: r.error };
  P.runToRest(E, g);
  return L.judge(R, l, g, m.i, was, type);
}
for (const l of L.list.filter(q => q.pieces)) test('lesson: ' + l.title, () => {
  assert.equal(R.posError(E, P, L.position(l)), '');
  const a = run(l, l.answer); assert.ok(a.ok, 'the answer works: ' + JSON.stringify(a));
  for (const w of l.wrong){ const r = run(l, w); assert.ok(!r.ok && !r.refused && r.text, 'a wrong try plays and fails: ' + JSON.stringify(r)); }
});
test('the lessons say what the rules are', () => {
  const D = E.DEFAULTS, text = Object.fromEntries(L.list.map(l => [l.id, l.text.join(' ')])), has = (id, ...n) => { for (const x of n) assert.ok(new RegExp(`(^|[^\\d.])${String(x).replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(text[id]), `${id} says ${x}`); };
  has('width', +(D.captureLine * 2 * D.radius).toFixed(2), .6); has('knight', 2 * D.radius);
  has('energy', D.costP, D.costK, D.costN, D.costR, D.costQ, D.distCost, D.energyStart, D.energyRegen, D.energyMax); assert.equal(D.costN, D.costB);
  has('tempo', D.cooldown, D.captureRefund); assert.equal(D.headOn, 'second'); has('check', D.checkSlow, D.checkTime);
  // "a queen across the board costs almost seven seconds": seven squares
  const s = (D.costQ + 7 * D.distCost) / D.energyRegen; assert.ok(s > 6.5 && s < 7, String(s));
  // the king's band and the last row, asked from the engine
  const hit = off => R.gameAt(E, P, { turn: 'w', pieces: [['r', 'w', 1, 4, 1, 1], ['k', 'b', 6, 4 + off, 1, 1], ['k', 'w', 1, 7, 1, 1]] }).kingThreat('b');
  assert.ok(hit(.59) && !hit(.61));
});
