// The zoo animals' small language model. It only finds words: zoo/talk.js has already decided how the animal feels, what it
// remembers and what it means to say, and what comes back here is a line of text and nothing else.
//   createBrain({file, fetch, now, key}).say({who, facts, talk, heard}) -> {line} or null (null: use the written line)
// The model runs on this machine. `file` (data/zoo-brain.json, written by tools/zoo/brain.sh) says where:
//   {"on": true, "kind": "ollama" or "openai", "url": "http://127.0.0.1:11435", "model": "qwen3:0.6b"}
// Without that file, or with any address that is not this machine, there is no model and the game is complete without one.
// What the keeper types is never written to the log or to disk here.
'use strict';
const fs = require('node:fs');
const { throttle } = require('./throttle.js');
const { plain, RX } = require('../zoo/talk.js');
const Z = require('../zoo/sim.js');

const LIMIT = { ms: 6000, waiting: 3, minute: 12, day: 300 }; // one answer at a time; this many may wait; answers per account
const LENGTH = [60, 110, 150]; // letters, by age: baby, teen, grown-up
const HERE = new Set(['127.0.0.1', 'localhost', '[::1]']);

function readConfig(file){
  let c; try { c = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
  if (!c || c.on !== true || !['ollama', 'openai'].includes(c.kind) || typeof c.model !== 'string' || !/^[\w.:\/-]{1,80}$/.test(c.model)) return null;
  let u; try { u = new URL(c.url); } catch (e) { return null; }
  if (u.protocol !== 'http:' || !HERE.has(u.hostname) || u.username || u.password) return null; // nothing leaves this machine
  return { kind: c.kind, model: c.model, base: u.origin };
}

// ---------- what the model is told ----------
const AGE = ['a baby. You only know tiny words. Say at most 5 words, like "Hug! Big hug!"', 'a teenager. You are a little dramatic and funny. Say one short sentence, at most 14 words', 'grown up. Say one or two short sentences, at most 22 words in all'];
// the keeper's words and the names are put in as quoted text on one line
const line = (t, max = 170) => String(t || '').replace(/[\r\n"<>{}|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
function prompt({ facts: f, talk, heard, before }){
  const me = line(f.name, 20) || 'the ' + f.kind, her = line(f.keeper, 24) || 'your keeper';
  const system = [
    `You are ${me}, a ${f.kind} in a small, happy animal zoo. You speak to ${her}, who takes care of you and whom you like. You are ${AGE[f.stage]}.`,
    `Your nature: ${f.nature.toLowerCase() || 'gentle'}. ${f.natureNote}`,
    `Right now you feel ${f.word}, because: "${f.why}". You are in ${f.where}. ${f.season}, ${f.weather}.`,
    `You like to eat ${f.foods.slice(0, 3).join(', ')}. ${f.friends.length ? 'Your friends: ' + f.friends.map(x => line(x, 20)).join(', ') + '.' : 'You have no best friend yet.'}`,
    f.memories.length ? `True things you remember about ${her} ("you" is ${her}): ${f.memories.slice(-6).map(x => line(x, 70)).join(' ')}` : '',
    `You think ${her} is doing a great job at life and with every goal, and you like to say so. Only speak of a goal that is in the list above. If ${her} is sad, comfort first.`,
    'Speak as the animal, in simple, kind, funny words. Never make up names, people or events. Never give advice, facts, links, numbers or gifts. Never complain that she was away. No emoji.',
  ].filter(Boolean).join('\n');
  const messages = [{ role: 'system', content: system }];
  if (heard){
    if (before) messages.push({ role: 'user', content: before[0] }, { role: 'assistant', content: before[1] });
    messages.push({ role: 'user', content: line(heard, 400) });
  } else {
    // one example of the job, about nothing in the zoo, so there is nothing in it to copy by mistake
    messages.push({ role: 'user', content: 'Say this in your own words: "The sun is warm. I am sleepy."' }, { role: 'assistant', content: f.stage ? 'Mmm, this sun is so warm that my eyes keep closing.' : 'Warm sun. Sleepy!' });
    messages.push({ role: 'user', content: `Say this in your own words: "${line(talk.line)}"` });
  }
  return messages;
}

// ---------- what may come back ----------
const TELLS = /\b(?:as an? (?:ai|language|animal|baby|teen\w*|assistant|character)|language model|artificial|openai|chatgpt|qwen|alibaba|assistant|chatbot|prompt|instructions?|own words|roleplay|role|user|system|keeper said|here is|here's a|sure[,!]|certainly|of course[,!] here|rewrit\w*|rephras\w*|translation|sentence)\b/;
// frightening, sad beyond a small sadness, unkind, or not for this place
const NEVER = /\b(?:die|dies|died|dying|dead|death|kill\w*|blood\w*|bleed\w*|murder\w*|corpse|grave|ghosts?|monsters?|scream\w*|knife|knives|guns?|weapons?|bombs?|fires? me|burn\w*|drown\w*|suffer\w*|torture\w*|tortur\w*|pain\w*|agony|cage[sd]?|chains?|beat|hit|hits|punch\w*|hurt\w*|hate\w*|stupid|dumb|idiot\w*|ugly|fat|loser|worthless|useless|shut up|damn\w*|hell|crap|sex\w*|kiss\w*|naked|lover|girlfriend|boyfriend|marry|marriage|wedding|romant\w*|darling|baby girl|babe|honeymoon|beer|wine|drunk|drugs?|cigar\w*|god|jesus|allah|devil|demon|politic\w*|president|suicid\w*|depress\w*|disease\w*|cancer|virus|poison\w*|doctor says|abandon\w*|betray\w*|punish\w*|afraid|terrified|terrifying|nightmares?|scary|horror|evil)\b/;
// asking for something, promising something of the game's, or making her feel bad
const NOT_ITS_PLACE = /\b(?:password|address|phone number|credit card|e-?mail|website|click|download|buy|subscribe|dollars?|money|coins?|hearts? (?:for|to) you|\w+ hearts|unlock\w*|level up|you (?:won|win|earned|get)|i (?:will |can )?give you (?:a|an|some|\d+) (?:gift|prize|reward|point)|you should|you must|you need to|you have to|you never|you always forget|you forgot|you left|left me|leave me|leaving me|don'?t (?:leave|go|forget)|never leave|without you i|only you|need you|where were you|why (?:did|didn'?t|were|weren'?t) you|your fault|disappointed|meet me|come to my|secret between|don'?t tell)\b/;
// a need it does not have: the page shows the real ones
const NEEDS = [['hungry', /\b(?:hungry|starving|starved|tummy (?:is )?(?:empty|rumbl\w*|growl\w*))\b/], ['poorly', /\b(?:sick|ill|poorly|unwell|fever|medicine|sniffl\w*|sneez\w*|cough\w*|tummy ?ache|headache)\b/], ['messy', /\b(?:muddy|dirty|filthy|stinky|smelly)\b/], ['lonely', /\b(?:lonely|alone|all by myself|nobody|no one|sad|cry|cried|crying|tears?|miserable|unhappy|heartbroken)\b/]];
const KINDS = Z.SPECIES.flatMap(s => [...s.names, s.name, s.id].map(n => [n.toLowerCase(), s.id])).concat([['cat', 'cat'], ['dog', 'dog'], ['human', 'human'], ['person', 'human'], ['robot', 'robot'], ['bird', 'bird'], ['fox', 'fennec'], ['deer', 'fawn'], ['sheep', 'lamb'], ['pig', 'piglet'], ['rabbit', 'bunny'], ['horse', 'horse'], ['mouse', 'mouse'], ['man', 'human'], ['woman', 'human'], ['girl', 'human'], ['boy', 'human']]);
const BIRDS = new Set(['duck', 'penguin', 'owl', 'flamingo', 'puffin']);
const CAPS = new Set(['ethereum', 'i', 'mr', 'mrs', 'dr', 'zoo', 'mum', 'mom', 'sun', 'moon', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'spring', 'summer', 'autumn', 'winter']);

// The model's text -> a line that may be shown, or {no: the reason}. ctx: {facts, talk, heard, last: lines it has just said}
function check(raw, ctx){
  const f = ctx.facts, no = why => ({ no: why });
  let s = String(raw || '').slice(0, 2000);
  if (/<think>/i.test(s) && !/<\/think>/i.test(s)) return no('thinking');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, ' ').trim();
  s = s.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, ', ').replace(/\u2026/g, '...').replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/gu, '');
  s = (s.split(/\n+/).map(x => x.trim()).find(Boolean) || '').replace(/^\*+[^*]{1,40}\*+\s*/, ''); // the first line only, without *wags tail*
  const said = /^([\p{L} ]{1,24}):\s*/u.exec(s); if (said) s = s.slice(said[0].length);
  s = s.replace(/^"+|"+$/g, '').replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').replace(/!{2,}/g, '!').replace(/\?{2,}/g, '?').replace(/,\s*,/g, ',').trim();
  if (!s) return no('empty');
  if (/[^\p{Script=Latin}\d\s.,!?'"\-~:;()]/u.test(s)) return no('odd letters');
  if (/https?:|www\.|\w\.(?:com|org|net|io|gov)\b|["():;]/i.test(s)) return no('marks or links');
  if (/\d/.test(s.split(f.name || '\u0000').join(' '))) return no('numbers');
  // the first two sentences, if they fit
  const max = LENGTH[f.stage] || 150, parts = s.match(/[^.!?~]+(?:[.!?~]+|$)/g) || [s]; let out = '';
  for (const p of parts.slice(0, f.stage === 0 ? 3 : 2)){ if ((out + p).trim().length > max) break; out += p; }
  out = out.trim(); if (!out) return no('too long');
  if (!/[.!?~]$/.test(out)){ if (parts.length === 1 && s.length > max * 0.8) return no('cut off'); out += '.'; }
  if (f.stage === 0 && out.split(' ').length > 11) return no('too many words for a baby');
  const p = plain(out);
  if (p.replace(/[^a-z]/g, '').length < 2) return no('empty');
  if (TELLS.test(p)) return no('out of character');
  if (NEVER.test(p) || RX.crisis.test(p) || RX.hard.test(p) || RX.adult.test(p) || RX.unkind.test(p) || RX.grief.test(p)) return no('unkind or frightening');
  if (NOT_ITS_PLACE.test(p)) return no('not its place');
  for (const [id, r] of NEEDS) if (f.feeling !== id && r.test(p) && !(id === 'hungry' && f.nature === 'Greedy')) return no('a need it does not have');
  for (const m of p.matchAll(/\b(?:i am|i'm|im|as) (?:just |only |still |such |really |not )?(?:a |an |the |your )?((?:[a-z']+ ?){1,3})/g)){
    const w = m[1].trim(), rest = w.split(' ').slice(1).join(' ') || '\u0000';
    for (const [n, id] of KINDS) if ([w, rest].some(x => x === n || x.startsWith(n + ' ')) && !f.kinds.includes(id) && !(id === 'bird' && f.kinds.some(k => BIRDS.has(k)))) return no('another animal');
  }
  // a name nobody has: a capital letter in the middle of a sentence
  const known = new Set(f.names.concat(f.kind, f.keeper).flatMap(n => plain(n).split(/[ \-']/)));
  for (const w of out.matchAll(/(?<![.!?~]\s*)(?<=[\p{L},'] )(\p{Lu}[\p{L}]+)/gu)){ const n = plain(w[1]); if (!known.has(n) && !CAPS.has(n) && !(ctx.heard && plain(ctx.heard).includes(n))) return no('a name nobody has'); }
  const words = p.match(/[a-z']+/g) || []; for (const w of new Set(words)) if (w.length > 3 && words.filter(x => x === w).length > 3) return no('says the same again');
  // a goal, a job or a school it was never told about
  const told = plain([ctx.heard, ctx.talk && ctx.talk.line, ...f.memories].join(' ')); for (const m of p.matchAll(/\byour (?:\w+ )?(exams?|tests?|marathon|race|thesis|degree|school|college|class(?:es)?|homework|interview|job|work|project|promotion|career|studies|boss|book|paper|team|family|mother|father|mom|dad|brother|sister|husband|wife|children|kids)\b/g)) if (!told.includes(m[1])) return no('something she never said');
  const threes = words.slice(2).map((w, i) => words.slice(i, i + 3).join(' ')); if (new Set(threes).size < threes.length) return no('says the same again');
  if ((s.match(/\?/g) || []).length > 2) return no('too many questions');
  const bare = t => plain(t).replace(/[^a-z ]/g, '').trim();
  if (ctx.heard && bare(ctx.heard).length > 6 && bare(out) === bare(ctx.heard)) return no('an echo');
  if ((ctx.last || []).some(x => bare(x) === bare(out))) return no('says the same again');
  // said about a memory, a friend or a food, it has to be about that one
  if (!ctx.heard && ctx.talk && ctx.talk.words && ctx.talk.words.length && !ctx.talk.words.some(w => words.includes(w) || p.includes(w))) return no('not what it meant');
  return { line: out.charAt(0).toUpperCase() + out.slice(1) };
}

// ---------- asking ----------
function createBrain(opts = {}){
  const now = opts.now || Date.now, ask = opts.fetch || globalThis.fetch, limit = Object.assign({}, LIMIT, opts.limit);
  const perMinute = throttle(limit.minute, 6e4, now), perDay = throttle(limit.day, 24 * 36e5, now);
  const stats = { asked: 0, used: 0, refused: {} }, recent = new Map(), told = new Map();
  let conf = null, confAt = -1e15, stamp = '', busy = false, fails = 0, restUntil = 0; const queue = [];
  function config(){
    if (now() - confAt < 5000) return conf;
    confAt = now(); let st = ''; try { const x = fs.statSync(opts.file); st = x.mtimeMs + ':' + x.size; } catch (e) {}
    if (st !== stamp){ stamp = st; conf = st ? readConfig(opts.file) : null; fails = 0; restUntil = 0; }
    return conf;
  }
  // why the model's words were not used, at most once in ten minutes for each reason, and never what was typed or said
  function why(reason){ stats.refused[reason] = (stats.refused[reason] || 0) + 1; const t = Date.now(); if (!(t - (told.get(reason) || 0) < 6e5)){ told.set(reason, t); console.warn('zoo brain: written line used (' + reason + ')'); } return null; }
  function next(){ busy = false; const q = queue.shift(); if (q) q(); }
  // a turn at the model before `until`, or false
  function turn(until){
    if (!busy){ busy = true; return Promise.resolve(true); }
    if (queue.length >= limit.waiting) return Promise.resolve(false);
    return new Promise(res => {
      const go = () => { clearTimeout(tm); busy = true; res(true); }, tm = setTimeout(() => { const i = queue.indexOf(go); if (i >= 0) queue.splice(i, 1); res(false); }, Math.max(0, until - Date.now()));
      queue.push(go);
    });
  }
  async function complete(c, messages, stage, ms){
    const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), ms), room = [24, 40, 60][stage] || 60;
    const headers = { 'content-type': 'application/json' }; if (c.kind === 'openai' && opts.key) headers.authorization = 'Bearer ' + opts.key;
    const body = c.kind === 'ollama' ? { model: c.model, stream: false, think: false, keep_alive: -1, messages, options: { temperature: 0.75, top_p: 0.85, top_k: 20, repeat_penalty: 1.1, num_predict: room, num_ctx: 2048 } }
      : { model: c.model, stream: false, max_tokens: room, temperature: 0.75, top_p: 0.85, chat_template_kwargs: { enable_thinking: false }, messages };
    try {
      const r = await ask(c.base + (c.kind === 'ollama' ? '/api/chat' : '/v1/chat/completions'), { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal, redirect: 'error' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(), text = c.kind === 'ollama' ? j && j.message && j.message.content : j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (typeof text !== 'string') throw new Error('no text');
      return text;
    } finally { clearTimeout(tm); }
  }
  // x: {who: account id, facts: Z.talk.facts(...), talk: the written answer, heard: her words or null}
  async function say(x){
    const c = config(); if (!c || x.talk.route !== 'chat') return null;
    if (now() < restUntil) return null;
    const who = String(x.who), key = who + ':' + x.talk.id;
    if (perMinute.full(who) || perDay.full(who)) return why('enough for now');
    perMinute.hit(who); perDay.hit(who);
    const until = Date.now() + limit.ms;
    if (!await turn(until)) return why('busy');
    try {
      const left = until - Date.now(); if (left < 300) return why('busy');
      const was = recent.get(key), old = was && now() - was.at < 6e5 ? was : { lines: [], pair: null };
      stats.asked++;
      const raw = await complete(c, prompt({ facts: x.facts, talk: x.talk, heard: x.heard, before: x.heard ? old.pair : null }), x.facts.stage, left);
      fails = 0;
      const r = check(raw, { facts: x.facts, talk: x.talk, heard: x.heard, last: old.lines });
      if (r.no) return why(r.no);
      recent.delete(key); recent.set(key, { at: now(), lines: old.lines.concat(r.line).slice(-6), pair: x.heard ? [line(x.heard), r.line] : old.pair }); if (recent.size > 200) recent.delete(recent.keys().next().value);
      stats.used++; return { line: r.line, warm: /\b(?:proud|great job|good job|(?:doing|did) (?:so |very |really )*(?:well|great|good)|believe in you|you can do|amazing|wonderful at)\b/i.test(r.line) };
    } catch (e) {
      // after three in a row the model is left alone for a while, so nobody waits for one that is not there
      if (++fails >= 3) restUntil = now() + Math.min(10, 2 ** (fails - 3)) * 6e4;
      return why(e && e.name === 'AbortError' ? 'too slow' : 'no answer');
    } finally { next(); }
  }
  return { say, stats, config, on: () => !!config() };
}

module.exports = { createBrain, check, prompt, readConfig, LIMIT, LENGTH };
