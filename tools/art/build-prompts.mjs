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
  magnum: 'a young man with swept-up brown hair and a small gold crown, light blue polo shirt with a tiny chess knight emblem, khaki shorts, arms crossed, deadpan suspicious smirk',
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
// ---- the overnight expansion: poses, expressions, story scenes, shop items, battle pass rewards, page backdrops ----
const A = require(path.join(ROOT, 'site', 'avatars.js')), P = require(path.join(ROOT, 'site', 'content-pack.js'));
const looks = {};   // id -> {who, era} for every character, rivals included
for (const [who, look] of Object.entries(RIVALS)) looks[who] = { who: look, era: '' };
for (const x of S.ladder()){
  const o = x.o; if (RIVALS[o.id]) continue;
  const L = o.look || {}, f = L.body === 'f';
  looks[o.id] = { who: `a friendly cartoon ${f ? 'woman' : 'gentleman'} chess player from the ${x.ch.era}, ${L.hair ? L.hair + ' hair, ' : ''}${(L.outfit || '').replace(/\.$/, '').toLowerCase()}`, prop: (L.prop || 'a chess piece').replace(/^An? /, 'a ').toLowerCase() };
}
// three poses per character: a full-body entrance (the story scene and the game's intro), a win and a loss (game over)
const POSES = {
  intro: ['full-body heroic entrance pose, one hand raised, dynamic camera angle, dramatic rim light, confetti of tiny chess pucks', 768, 1024],
  win: ['full-body victory celebration, jumping with joy, fists in the air, sparkles and stars', 768, 1024],
  lose: ['full-body comic defeat pose, hand on forehead, exaggerated cartoon sigh, small storm cloud above, still friendly and funny', 768, 1024],
};
for (const [id, L] of Object.entries(looks)) for (const [pose, [desc, w, hh]] of Object.entries(POSES))
  add({ id: `poses/${id}-${pose}`, kind: 'pose', w, h: hh, seed: 11000 + h(id + pose) % 6000,
    prompt: `${style}, ${desc}, ${L.who}${L.prop ? ', with ' + L.prop : ''}, invented character, not a real person, plain soft gradient background` });
// expressions for the two rivals (the welcome, the Boss round, the shop pop-up)
const FACES = { suspicious: 'narrowed suspicious eyes, one eyebrow raised', laughing: 'laughing out loud, eyes closed with joy', shocked: 'cartoon shocked face, jaw dropped, eyes wide', thinking: 'thinking hard, hand on chin, looking up' };
for (const who of ['magnum', 'checkcaru']) for (const [f, d] of Object.entries(FACES))
  add({ id: `faces/${who}-${f}`, kind: 'face', w: 768, h: 768, seed: 15000 + h(who + f) % 3000,
    prompt: `${style}, head-and-shoulders close-up of ${RIVALS[who]}, ${d}, playful parody game character, plain colored background` });
// a still for every story scene (the story cutscenes), drawn from its narration
const chOf = Object.fromEntries(S.pack().story.chapters.map(c => [c.id, c]));
for (const [chid, list] of Object.entries(P.scenes || {})) for (const sc of list){
  const nar = sc.lines.filter(l => l.who === 'narrator').map(l => l.text).join(' ').replace(/\s+/g, ' ').slice(0, 320);
  const ch = chOf[chid] || { title: chid, era: '' };
  const who = sc.opponent && looks[sc.opponent] ? `, featuring ${looks[sc.opponent].who}` : '';
  add({ id: `scenes/${sc.id}`, kind: 'scene', w: 1536, h: 864, seed: 20000 + h(sc.id) % 9000,
    prompt: `${style}, cinematic wide story illustration, storybook comic panel, ${ch.title}${ch.era ? ', ' + ch.era : ''}: ${nar || ch.blurb}${who}, a chessboard without squares and round chess pucks, rich background detail, depth and atmosphere` });
}
// shop item art: every skin and gear item (Shop cards)
for (const sk of A.SKINS || []) add({ id: `items/skin-${sk.id}`, kind: 'item', w: 768, h: 768, seed: 30000 + h(sk.id) % 3000,
  prompt: `${style}, full-body character outfit showcase on a small round pedestal, ${sk.id === 'checkcaru' ? RIVALS.checkcaru : sk.id === 'magnum' ? RIVALS.magnum : sk.id === 'danny' ? RIVALS.danny : sk.id === 'ray' ? RIVALS.ray : 'a cheerful cartoon person wearing ' + sk.blurb.replace(/\.$/, '').toLowerCase()}, game shop item card art` });
for (const g of A.GEAR || []) add({ id: `items/gear-${g.id}`, kind: 'item', w: 768, h: 768, seed: 31000 + h(g.id) % 3000,
  prompt: `${style}, a single collectible game item floating with a soft glow ring under it: ${g.name}, ${g.blurb.replace(/\.$/, '').toLowerCase()}, game shop item icon, centered, plain gradient background` });
// battle pass rewards that have no picture yet (Battle Pass tiers)
const seen = new Set();
for (const [sea, v] of Object.entries(P.battlepass || {})) for (const t of v.tiers) for (const r of [t.free, t.premium]){
  const rid = r && (r.id || String(r.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  if (!r || r.type === 'coins' || r.existing !== false || !rid || seen.has(rid)) continue; seen.add(rid);
  add({ id: `rewards/${rid}`, kind: 'reward', w: 512, h: 512, seed: 33000 + h(rid) % 3000,
    prompt: `${style}, a single game reward icon for a ${r.type}: ${r.name}${r.pitch ? ', ' + r.pitch.replace(/\.$/, '').toLowerCase() : ''}, centered, bold silhouette, plain gradient background` });
}
// page backdrops (soft, low-contrast, behind each page's content)
const BACK = { home: 'a magical chess park at golden hour with floating round chess pucks', story: 'an old library of chess history with portraits on the walls and a winding path through eras', shop: 'a cozy shop full of shelves of chess pucks, outfits and trophies', battlepass: 'a festival stage with banners, ribbons and a long staircase of reward chests', about: 'a sunny workshop where little robots carve round chess pucks', game: 'a grand arena with a soft spotlight on a chessboard without squares' };
for (const [pg, d] of Object.entries(BACK)) add({ id: `backdrops/${pg}`, kind: 'backdrop', w: 1920, h: 1080, seed: 36000 + h(pg) % 3000,
  prompt: `${style}, wide soft background painting, ${d}, no people, low contrast, gentle blur toward the edges, plenty of empty space in the middle` });
const out = { about: 'Site graphics made with Imagination Studio (tools/art/studio-art.py). Each asset: id (its path under site/art/), prompt, seed, size. Set "edited": true on an asset you change by hand so build-prompts.mjs keeps it; change a prompt and run studio-art.py all again: only that asset is made again. Every design is original: friendly caricatures, never a real person\'s likeness, no brands or logos.', style, negative, assets };
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(assets.length, 'assets:', Object.entries(assets.reduce((m, a) => (m[a.id.split('/')[0]] = (m[a.id.split('/')[0]] || 0) + 1, m), {})).map(([k, v]) => k + ' ' + v).join(', '));
