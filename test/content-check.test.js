// Tests for tools/content-check.mjs, the check every factory content task runs. Seed files in content/ are meant to
// fail until their task fills them, so these tests write their own small files and remove them afterwards.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const tag = 'zz' + process.pid;
const made = [];
function put(rel, text){ const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); made.push(f); return f; }
let checkFile;
test.before(async () => { ({ checkFile } = await import('../tools/content-check.mjs')); });
test.after(() => { for (const f of made) fs.rmSync(f, { force: true }); });

const wrap = items => `;(function(root, list){ if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list); })(typeof globalThis !== 'undefined' ? globalThis : this, [${items}]);`;

test('the ladder and the seed opponent pass', () => {
  assert.deepEqual(checkFile(path.join(ROOT, 'content/story/chapters.json')), []);
  assert.deepEqual(checkFile(path.join(ROOT, 'content/story/opponents/nimzowitsch.json')), []);
});

test('an opponent fails on the real surname, a human claim, a long line or a bad unlock id', () => {
  const o = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/story/opponents/nimzowitsch.json'), 'utf8'));
  o.lines.win[0] = 'Nimzowitsch wins again.';
  o.lines.idle[0] = 'I am a real human, I promise.';
  o.lines.check[0] = 'x'.repeat(91);
  o.unlock.id = 'table-stand';
  // written under the slot's own name, then restored, so the slot lookup works
  const f = path.join(ROOT, 'content/story/opponents/nimzowitsch.json'), orig = fs.readFileSync(f, 'utf8');
  try {
    fs.writeFileSync(f, JSON.stringify(o));
    const p = checkFile(f).join('\n');
    assert.match(p, /lines\.win\[0\] uses the real name/);
    assert.match(p, /claims to be human/);
    assert.match(p, /91 characters/);
    assert.match(p, /unlock\.id must start with "nimzowitsch-"/);
  } finally { fs.writeFileSync(f, orig); }
});

test('an opponent that is not a slot in the ladder fails', () => {
  const f = put(`content/story/opponents/${tag}.json`, JSON.stringify({ id: tag }));
  assert.match(checkFile(f).join('\n'), /not a slot/);
});

const examplePiece = fs.readFileSync(path.join(ROOT, 'content/kits/_example.js'), 'utf8')
  .match(/draw: (function\(ctx, x, y, r, side\)\{[\s\S]*?\n {4}\})/)[1];

test('a kit of six drawn pieces passes; a NaN, a stray stroke or a missing piece fails', () => {
  const pieces = ['p', 'n', 'b', 'r', 'q', 'k'].map(t => `{ id: '${tag}-${t}', moves_like: '${t}', name: 'Pot ${t}', concept: 'A pot.',
    rule_idea: 'It pours.', draw: ${examplePiece} }`);
  assert.deepEqual(checkFile(put(`content/kits/${tag}.js`, wrap(pieces.join(',')))), []);
  const bad = pieces.slice(0, 5);
  bad[0] = bad[0].replace('ctx.translate(x, y);', 'ctx.translate(x, y); ctx.arc(NaN, 0, 1, 0, 1);');
  bad[1] = bad[1].replace('ctx.translate(x, y);', 'ctx.translate(x, y); ctx.moveTo(0, 0); ctx.lineTo(r * 4, 0); ctx.stroke();');
  const p = checkFile(put(`content/kits/${tag}b.js`, wrap(bad.join(',').replace(new RegExp(tag + '-', 'g'), tag + 'b-')))).join('\n');
  assert.match(p, /exactly 6 pieces/);
  assert.match(p, /not a finite number/);
  assert.match(p, /draws outside its spot/);
});

test('an intro must end with the board and every piece in place, and draw no pieces in 3D', () => {
  const ex = fs.readFileSync(path.join(ROOT, 'content/intros/_example.js'), 'utf8');
  assert.deepEqual(checkFile(put(`content/intros/${tag}.js`, ex.replace("id: '_example'", `id: '${tag}'`))), []);
  const lazy = wrap(`{ id: '${tag}c', name: 'Lazy', pitch: 'Nothing happens.', dur: 2, draw: function(ctx, k, env){ env.board(k); env.piece(env.pieces[0].p, 1, 1, 1, 1); } }`);
  const p = checkFile(put(`content/intros/${tag}c.js`, lazy)).join('\n');
  assert.match(p, /every piece must stand in place/);
  assert.match(p, /draw effects only/);
});

test('bits must reach their target with ids counting up', () => {
  const f = put(`content/bits/${tag}.json`, JSON.stringify({ where: tag, target: 2, bits: [{ id: `${tag}-001`, text: 'One.' }, { id: `${tag}-003`, text: 'Two.' }] }));
  assert.match(checkFile(f).join('\n'), new RegExp(`bits\\[1\\]\\.id must be "${tag}-002"`));
  const g = put(`content/bits/${tag}g.json`, JSON.stringify({ where: `${tag}g`, target: 1, bits: [{ id: `${tag}g-001`, text: 'Removing the squares.' }] }));
  assert.deepEqual(checkFile(g), []);
});

test('battle pass rewards: shop items must exist, new items need the season prefix', () => {
  const season = tiers => JSON.stringify({ season: { id: 's1', name: 'S1', theme: 'History', tiers: 2 }, tiers, features_target: 0, features: [] });
  const ok = [
    { n: 1, xp: 100, free: { type: 'coins', name: 'Coins', amount: 50 }, premium: { type: 'gear', id: 'gear-crown', name: 'Gold Crown', existing: true } },
    { n: 2, xp: 250, free: null, premium: { type: 'emote', id: 's1-bow', name: 'Gentleman Bow', existing: false, pitch: 'A deep bow.' } },
  ];
  assert.deepEqual(checkFile(put(`content/battlepass/${tag}.json`, season(ok))), []);
  const bad = JSON.parse(JSON.stringify(ok));
  bad[0].premium.id = 'gear-laser-sword'; bad[1].premium.id = 'bow'; bad[1].xp = 50;
  const p = checkFile(put(`content/battlepass/${tag}b.json`, season(bad))).join('\n');
  assert.match(p, /not an item in the shop/);
  assert.match(p, /must start with "s1-"/);
  assert.match(p, /xp must be more/);
});

test('story scenes: known speakers, real ids, no real surnames', () => {
  const f = path.join(ROOT, 'content/story/scenes/hypermodern-salon.json'), orig = fs.readFileSync(f, 'utf8');
  const scene = (i, extra) => ({ id: `hypermodern-salon-0${i}`, when: 'before', opponent: 'nimzowitsch',
    lines: [{ who: 'narrator', text: 'A man guards an empty chair.' }, { who: 'nimzowitsch', text: 'Sit. Slowly.' }], ...extra });
  try {
    fs.writeFileSync(f, JSON.stringify({ chapter: 10, target: 2, scenes: [scene(1, { when: 'intro', opponent: null }), scene(2)] }));
    assert.deepEqual(checkFile(f), []);
    fs.writeFileSync(f, JSON.stringify({ chapter: 10, target: 3, scenes: [scene(1, { opponent: 'morphy' }),
      scene(2, { lines: [{ who: 'morphy', text: 'Hi.' }, { who: 'narrator', text: 'Nimzowitsch sits down.' }] })] }));
    const p = checkFile(f).join('\n');
    assert.match(p, /2 of 3 written/);
    assert.match(p, /opponent must be an opponent of this chapter/);
    assert.match(p, /who must be narrator, player or an opponent/);
    assert.match(p, /uses a real surname/);
  } finally { fs.writeFileSync(f, orig); }
});

test('shop flavour text covers every shop item and nothing else', () => {
  const ids = require('../site/perks.js').PERKS.map(p => p.id);
  const f = path.join(ROOT, 'content/flavor/shop.json'), orig = fs.readFileSync(f, 'utf8');
  try {
    fs.writeFileSync(f, JSON.stringify({ items: Object.fromEntries(ids.map((id, i) => [id, `Line number ${i}.`])) }));
    assert.deepEqual(checkFile(f), []);
    const items = Object.fromEntries(ids.slice(1).map((id, i) => [id, 'Same line.']));
    items['gear-laser'] = 'New.';
    fs.writeFileSync(f, JSON.stringify({ items }));
    const p = checkFile(f).join('\n');
    assert.match(p, new RegExp(`missing ${ids[0]}`));
    assert.match(p, /gear-laser: not an item/);
    assert.match(p, /repeats another item/);
  } finally { fs.writeFileSync(f, orig); }
});

test('battle pass: every coins reward is named Coins', () => {
  const s = JSON.stringify({ season: { id: 's9', name: 'S9', theme: 'Space', tiers: 1 }, features_target: 0, features: [],
    tiers: [{ n: 1, xp: 100, free: { type: 'coins', name: 'Star Dust', amount: 50 }, premium: { type: 'coins', name: 'Coins', amount: 80 } }] });
  const p = checkFile(put(`content/battlepass/${tag}c.json`, s)).join('\n');
  assert.match(p, /always named "Coins"/); assert.doesNotMatch(p, /premium/);
});

test('weekly challenges: 3 free and 3 premium a week, countable tracks, sane XP', () => {
  const ch = (n, k) => ({ id: `s1-w1-${k}${n}`, title: `Win ${k}${n}`, goal: 'Win online games.', track: 'online-win', count: 2, xp: 50 });
  const week = { week: 1, free: [1, 2, 3].map(n => ch(n, 'f')), premium: [1, 2, 3].map(n => ch(n, 'p')) };
  const d = { season: 's1', about: 'x', first_week: 1, last_week: 1, weeks: [week] };
  assert.deepEqual(checkFile(put(`content/challenges/${tag}.json`, JSON.stringify(d))), []);
  week.free[0].track = 'win-with-style'; week.free[1].xp = 999; week.premium[0].piece = 'n'; week.premium.pop();
  const p = checkFile(put(`content/challenges/${tag}b.json`, JSON.stringify(d))).join('\n');
  assert.match(p, /track must be one of/); assert.match(p, /xp: a multiple of 5/); assert.match(p, /piece: only for/); assert.match(p, /exactly 3/);
});

test('themed sets: shop items exist, new items use the set prefix, a discount, nothing scary', () => {
  const id = `${tag}set`;
  const d = { id, name: 'Cafe Set', theme: 'A cafe.', pitch: 'Coffee and croissants.', discount_percent: 25, items: [
    { slot: 'head', existing: true, id: 'gear-crown', name: 'Crown' },
    { slot: 'board', existing: false, id: `set-${id}-table`, name: 'Cafe Table', pitch: 'A round marble table.' },
    { slot: 'pet', existing: false, id: `set-${id}-cup`, name: 'Cup Pet', pitch: 'A small cup that hops.' } ] };
  assert.deepEqual(checkFile(put(`content/sets/${id}.json`, JSON.stringify(d))), []);
  d.items[0].id = 'gear-laser'; d.items[1].id = 'table'; d.items[2].pitch = 'A creepy cup with fangs.'; d.discount_percent = 90;
  const p = checkFile(put(`content/sets/${id}.json`, JSON.stringify(d))).join('\n');
  assert.match(p, /not an item in the shop/); assert.match(p, /must start with "set-/); assert.match(p, /not scary/); assert.match(p, /discount_percent/);
});

test('design specs: a real opponent, colours as hex, no real surname, friendly', () => {
  const d = { id: 'nimzowitsch', summary: 'A tidy, cheerful theory fan.', silhouette: 'Round and buttoned up.', expression: 'A smug little smile.',
    avoid: 'Anything gloomy.', palette: ['#334455', '#aabbcc', '#ffcc00'], outfit: { top: 'Tweed jacket', bottom: 'Grey trousers', shoes: 'Brogues' },
    hair: { style: 'side-parted', color: '#222222' }, gear: { hand: 'A thick theory book' } };
  fs.mkdirSync(path.join(ROOT, 'content/designs/opponents'), { recursive: true });
  const f = put('content/designs/opponents/nimzowitsch.json', JSON.stringify(d));
  assert.deepEqual(checkFile(f), []);
  d.summary = 'Nimzowitsch, with a skull on his tie.'; d.palette = ['red']; d.hair.style = 'mohawk';
  const p = checkFile(put('content/designs/opponents/nimzowitsch.json', JSON.stringify(d))).join('\n');
  assert.match(p, /real surname/); assert.match(p, /not scary/); assert.match(p, /palette/); assert.match(p, /hair.style/);
  assert.match(checkFile(put(`content/designs/opponents/${tag}.json`, JSON.stringify(d))).join('\n'), /not an opponent/);
});

test('feature specs need rules, edge cases, tests and the data stored', () => {
  const d = { title: 'Daily challenge', problem: 'Players want a reason to come back.', player_sees: 'A card on the home page.',
    rules: ['One a day.', 'Resets at midnight UTC.', 'Coins once.'], edge_cases: ['Played at midnight.', 'Two tabs.', 'Signed out.'],
    tests: ['Gives Coins once.', 'Resets.', 'Signed out sees it.', 'Two tabs count once.'], effort: 'M', data: ['daily_claims (user_id, day)'] };
  assert.deepEqual(checkFile(put(`content/specs/${tag}.json`, JSON.stringify(d))), []);
  d.tests = ['One.']; d.effort = 'XL'; delete d.data;
  const p = checkFile(put(`content/specs/${tag}b.json`, JSON.stringify(d))).join('\n');
  assert.match(p, /tests: 4 to 12/); assert.match(p, /effort/); assert.match(p, /data:/);
});
