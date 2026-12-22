#!/usr/bin/env node
// tools/voices/collect.mjs: every fixed line a character speaks on the site, as [{who, text, key}], for
// tools/voices/render.py to record with a neural voice. who is the id site/voices.js is called with.
// key = site/voices.js clipKey(who, text), so the page finds the recording for exactly that line.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const V = require(path.join(ROOT, 'site', 'voices.js'));
const PL = require(path.join(ROOT, 'site', 'parody-lines.js')).LINES;
const PACK = require(path.join(ROOT, 'site', 'content-pack.js'));
const S = require(path.join(ROOT, 'site', 'story.js'));
const out = new Map();
const add = (who, text) => { if (!text) return; const key = V.clipKey(who, text); if (!out.has(key)) out.set(key, { who, text: V.clean(text), key }); };
// the parody rivals: every moment (game page, shop spotlight, story Boss round)
for (const who of Object.keys(PL)) for (const m of Object.keys(PL[who])) PL[who][m].forEach(t => add(who, t));
// the opening welcome
const W = fs.readFileSync(path.join(ROOT, 'site', 'welcome.js'), 'utf8'), arr = W.slice(W.indexOf('var LINES = ['), W.indexOf('];', W.indexOf('var LINES = [')) + 2);
const LINES = vm.runInNewContext(arr + '; LINES');
LINES.forEach(L => add(L.who || 'magnum', L.say));
// story mode: each opponent's lines, and what they say in their chapter's scenes
for (const x of S.ladder()){
  const who = S.register(x.o);
  for (const m of Object.keys(x.o.lines || {})) x.o.lines[m].forEach(t => add(who, t));
}
for (const [ch, list] of Object.entries(PACK.scenes || {})) for (const sc of list) for (const l of sc.lines || []){
  const x = S.find(l.who); if (x) add(S.register(x.o), l.text);
  else if (l.who === 'narrator' || l.who === 'pada') add(l.who, l.text); // (v4.6) the story's narrator speaks too, and Pada the pawn
}
// (v4.6) the factory's jokes the game page reads out under its overlay (victory, defeat, waiting)
for (const set of ['victory', 'defeat', 'waiting']) for (const t of (PACK.bits && PACK.bits[set]) || []) add('narrator', t);
const list = [...out.values()];
fs.writeFileSync(process.argv[2] || '/tmp/voice-lines.json', JSON.stringify(list));
console.log(list.length, 'lines,', new Set(list.map(l => l.who)).size, 'speakers');
