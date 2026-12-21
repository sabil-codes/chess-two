#!/usr/bin/env node
// tools/art/build-prompts.mjs: writes tools/art/studio-art.json, the list of site graphics for Imagination Studio
// (tools/art/studio-art.py renders them). Keeps any prompt already edited by hand in that file (edited: true).
// Every design is original: friendly caricatures, no likeness of a real person, no brands or logos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'tools', 'art', 'studio-art.json');
const S = require(path.join(ROOT, 'site', 'story.js')), K = require(path.join(ROOT, 'site', 'kits.js'));
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { assets: [] };
const kept = Object.fromEntries(prev.assets.filter(a => a.edited).map(a => [a.id, a]));
const style = 'friendly stylized 3D cartoon illustration, soft studio lighting, rounded shapes, warm inviting colors, clean simple background, high detail, cheerful game art';
const negative = 'photo, photorealistic, realistic face, scary, creepy, horror, uncanny, angry, dark, gore, text, letters, words, watermark, signature, logo, brand, celebrity, real person likeness';
const h = s => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const RIVALS = {
  magnum: 'a young man with swept blond hair and a small gold crown, light blue polo shirt with a tiny chess knight emblem, khaki shorts, arms crossed, deadpan suspicious smirk',
  checkcaru: 'a cheerful man with short black hair and a neat beard, wearing a teal Hawaiian shirt covered in hibiscus flowers and pineapples, a red gaming headset with a microphone, excited grin, pointing at the viewer',
  danny: 'a bald man with an obviously fake stick-on black mustache, tall top hat, dark pinstripe suit, sly salesman smile, holding a tiny price tag',
  ray: 'a young man with slicked blond hair wearing huge goofy glasses with blinking lights and a little antenna, dark suit, cocky grin',
};
const assets = [];
const add = a => assets.push(kept[a.id] || a);
// character portraits: the rivals and every story opponent (story cards, the story scene, the shop)
for (const [who, look] of Object.entries(RIVALS)) add({ id: 'portraits/' + who, kind: 'portrait', w: 768, h: 1024, seed: 5000 + h(who) % 4000,
  prompt: `${style}, waist-up character portrait of ${look}, playful parody game character, facing the viewer` });
for (const x of S.ladder()){
  const o = x.o; if (RIVALS[o.id]) continue;
  const L = o.look || {}, f = L.body === 'f';
  const hair = L.hair ? `${L.hair} ${L.hair_color && /^#/.test(L.hair_color) ? 'dark' : ''} hair`.replace(/\s+/g, ' ') : '';
  add({ id: 'portraits/' + o.id, kind: 'portrait', w: 768, h: 1024, seed: 5000 + h(o.id) % 4000,
    prompt: `${style}, waist-up character portrait of a friendly cartoon ${f ? 'woman' : 'gentleman'} chess player from the ${x.ch.era}, ${hair}, ${(L.outfit || '').replace(/\.$/, '').toLowerCase()}, holding ${(L.prop || 'a chess piece').replace(/^An? /, 'a ').toLowerCase()}, warm smile, big expressive eyes, invented character, not a real person` });
}
// chapter banners (story page chapter headers)
for (const ch of S.pack().story.chapters) add({ id: 'chapters/' + ch.id, kind: 'banner', w: 1536, h: 512, seed: 9000 + h(ch.id) % 900,
  prompt: `${style}, wide panoramic scene with no people, ${ch.title}, ${ch.era}, ${ch.blurb.replace(/\.$/, '')}, a chessboard without squares and round chess pucks, cozy atmosphere` });
// kit banners (Shop kit cards)
for (const k of K.kits){
  const n = k.pieceNames;
  add({ id: 'kits/' + k.id, kind: 'banner', w: 1024, h: 512, seed: 7000 + h(k.id) % 900,
    prompt: `${style}, product showcase of a themed set of round chess pucks with a ${k.name} theme` + (n ? `: ${n.p} pawns, ${n.n} knights, ${n.b} bishops, ${n.r} rooks, a ${n.q} queen and a ${n.k} king` : `, ${k.id.replace(/_/g, ' ')} theme`) + ', arranged on a smooth board without squares, soft shadows' });
}
const out = { about: 'Site graphics made with Imagination Studio (tools/art/studio-art.py). Each asset: id (its path under site/art/), prompt, seed, size. Set "edited": true on an asset you change by hand so build-prompts.mjs keeps it; change a prompt and run studio-art.py all again: only that asset is made again. Every design is original: friendly caricatures, never a real person\'s likeness, no brands or logos.', style, negative, assets };
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(assets.length, 'assets:', Object.entries(assets.reduce((m, a) => (m[a.id.split('/')[0]] = (m[a.id.split('/')[0]] || 0) + 1, m), {})).map(([k, v]) => k + ' ' + v).join(', '));
