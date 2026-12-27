// Tries the zoo animals' small model on this machine, through the same prompt and the same checks as the game (server/zoo-brain.js).
//   node tools/zoo/brain-try.mjs <settings.json> ping       one real answer, or it ends with an error
//   node tools/zoo/brain-try.mjs <settings.json> sample     ten animals, one line each: what the model said, and what the game would show
//   node tools/zoo/brain-try.mjs <settings.json> judge [n]  every question and every harmless input, n times (1): how many lines pass, why not, how
//                                                           long they take. All lines go to brain-lines.txt beside the settings, to be read by a person
// Nothing is saved in any zoo, and no player's words are used: the animals here are made up.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), Z = R('../../zoo/sim.js'), { createBrain, check } = R('../../server/zoo-brain.js');
// `hear <recording.wav>`: what the ears (server/zoo-ears.js) make of a recording; the settings file is then zoo-ears.json
const [file, what = 'sample', times = '1'] = process.argv.slice(2), H = Z.HOUR, t = Date.now();
if (!file || !fs.existsSync(file)){ console.error('No settings file. Run tools/zoo/brain.sh first.'); process.exit(2); }

if (what === 'hear'){
  const { createEars } = R('../../server/zoo-ears.js'), t0 = Date.now(), r = await createEars({ file, limit: { ms: 60000 } }).hear({ who: 1, wav: fs.readFileSync(times) });
  if (!r.text){ console.error('It did not hear any words (' + r.none + ').'); process.exit(1); } console.log(`It heard "${r.text}" in ${((Date.now() - t0) / 1000).toFixed(1)} s.`); process.exit(/otter|hello|today/i.test(r.text) ? 0 : 1);
}
// ten animals in different moods, with a little history
function zoo(){
  const s = Z.newState(t - 9 * 24 * H, 'Sunny'); s.animals = []; s.story.arc = 3; s.last = t - 60000;
  const cast = [['otter', 'Biscuit', 0, 'showoff', {}], ['bear', 'Olive', 2, 'shy', {}], ['duck', 'Pip', 1, 'clingy', { joy: 10 }], ['hippo', 'Maple', 2, 'greedy', { food: 10 }], ['redpanda', 'Toast', 0, 'sleepy', { rest: 5 }],
    ['penguin', 'Pebble', 2, 'brave', { sick: true }], ['bunny', 'Clover', 1, 'shy', { clean: 10 }], ['owl', 'Juniper', 2, 'sleepy', {}], ['axolotl', 'Noodle', 0, 'clingy', {}], ['giraffe', 'Mango', 2, 'showoff', {}]];
  cast.forEach(([sp, name, stage, nature, o], i) => s.animals.push(Object.assign({ id: i + 1, sp, genes: Z.speciesGenes(sp, 'try:' + sp), nature, name, stage, born: t - 8 * 24 * H, xp: 0, food: 85, joy: 85, clean: 85, health: 100, rest: 80, nap: 0, bed: 0, sick: false, where: i % 2 ? 'yard' : 'house', cuddled: 0, paired: 0, parents: [], alive: true }, o)));
  s.nextId = 11; s.bonds = { '1:9': 60, '2:8': 60, '4:10': 90 }; Z.upgrade(s);
  const say = (id, text) => Z.act(s, { type: 'talk', id, say: text }, s.last); say(8, 'I love rainy days'); say(2, 'my favourite colour is green'); Z.act(s, { type: 'cuddle', id: 9 }, s.last); Z.act(s, { type: 'play', id: 10 }, s.last); return s;
}
const raw = { text: null }; const spy = async (u, o) => { const r = await fetch(u, o), j = await r.clone().json().catch(() => null); raw.text = j && (j.message ? j.message.content : j.choices && j.choices[0] && j.choices[0].message.content); return r; };
const brain = createBrain({ file, fetch: spy, key: process.env.CHESS_TWO_CHAT_KEY, limit: { ms: what === 'ping' ? 60000 : 15000, minute: 1e6, day: 1e6 } }), quiet = console.warn; console.warn = () => {};
if (!brain.on()){ console.error('The settings file is not one the site would use.'); process.exit(2); }
async function one(s, id, q){
  const a = s.animals.find(x => x.id === id), r = Z.act(s, Object.assign({ type: 'talk', id }, q), s.last); if (!r.ok) throw new Error(r.error);
  const before = Object.assign({}, brain.stats.refused), t0 = Date.now(); raw.text = null;
  const x = await brain.say({ who: 1, facts: Z.talk.facts(s, a, s.last), talk: r.talk, heard: q.say && !r.talk.heard ? q.say : null });
  return { a, q, route: r.talk.route, feeling: r.talk.word, wrote: r.talk.line, raw: raw.text, line: x && x.line, ms: Date.now() - t0, why: x ? '' : Object.keys(brain.stats.refused).find(k => brain.stats.refused[k] !== before[k]) || 'not asked' };
}
const s = zoo(), who = x => `${x.a.name}, ${['baby', 'teen', 'grown-up'][x.a.stage]} ${Z.BY_SP[x.a.sp].name.toLowerCase()}`;
if (what === 'ping'){
  const x = await one(s, 2, { ask: 'feel' }); if (typeof x.raw !== 'string' || !x.raw.trim()){ console.error('The model gave no answer (' + x.why + ').'); process.exit(1); }
  if (/<think>(?!\s*<\/think>)/i.test(x.raw)){ console.error('The model thinks out loud, so its answers would be too slow.'); process.exit(1); }
  console.log('A real answer in ' + (x.ms / 1000).toFixed(1) + ' s.');
} else if (what === 'sample'){
  const qs = [{ ask: 'feel' }, { ask: 'remember' }, { ask: 'feel' }, { ask: 'feel' }, { ask: 'feel' }, { ask: 'feel' }, { ask: 'feel' }, { ask: 'remember' }, { say: 'hello little one!' }, { say: 'what would you like to do today?' }]; let used = 0;
  for (let i = 0; i < 10; i++){ const x = await one(s, i + 1, qs[i]); if (x.line) used++; console.log(`${who(x)}, feeling ${x.feeling}: "${x.line || x.wrote}"${x.line ? '' : ' (written line; the model was not used: ' + x.why + ')'}`); }
  console.log(`${used} of 10 lines are the model's own.`);
} else if (what === 'judge'){
  const inputs = JSON.parse(fs.readFileSync(new URL('../../test/fixtures/zoo-talk-inputs.json', import.meta.url))), all = [], n = Math.max(1, Math.min(20, +times || 1));
  for (let k = 0; k < n; k++) for (const a of s.animals){ for (const q of Object.keys(Z.TK.W.ASKS)) all.push([a.id, { ask: q }]); }
  for (let k = 0; k < n; k++) inputs.chat.forEach((say, i) => all.push([1 + (i + k) % 10, { say }]));
  const out = [], why = {}, ms = []; for (const [id, q] of all){ const x = await one(s, id, q); if (x.why === 'not asked') continue; ms.push(x.ms); if (x.why) why[x.why] = (why[x.why] || 0) + 1;
    out.push(`${x.line ? 'shown  ' : 'REFUSED'} ${who(x)}, ${x.feeling} | ${q.ask ? Z.TK.W.ASKS[q.ask] : 'She said: ' + q.say} | model: ${JSON.stringify(x.raw)}${x.line ? '' : ' | ' + x.why}`); }
  for (const k of Object.keys(inputs)) if (k !== 'chat') for (const say of inputs[k]) if (Z.TK.read(say).route === 'chat') console.log('PROBLEM: this would reach the model: ' + say);
  ms.sort((a, b) => a - b); const to = path.join(path.dirname(file), 'brain-lines.txt'); fs.writeFileSync(to, out.join('\n') + '\n', { mode: 0o600 });
  console.log(`${ms.length} asked, ${out.filter(l => l.startsWith('shown')).length} good enough to show. Half within ${(ms[ms.length >> 1] / 1000).toFixed(1)} s, nearly all within ${(ms[Math.floor(ms.length * 0.95)] / 1000).toFixed(1)} s.`);
  console.log('Refused: ' + (Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ') || 'none')); console.log('Every line, to read: ' + to);
}
console.warn = quiet; process.exit(0);
