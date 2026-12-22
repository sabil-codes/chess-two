#!/usr/bin/env node
// tools/content-check.mjs: checks the creative content in content/ (story-mode opponents, bits, ideas, piece kits,
// intros, battle pass). Node built-ins only, no npm install, no browser: drawing code runs against a recording
// stand-in for a canvas, so a broken draw function, a NaN coordinate or a drawing far off its spot fails here.
//
//   node tools/content-check.mjs                       check everything under content/
//   node tools/content-check.mjs content/story/opponents/morphy.json content/bits/loading.json
//                                                      check just these files (or folders)
//
// Prints one "ok" or "FAIL" line per file and exits 1 if anything failed. content/README.md has the formats.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const require = createRequire(import.meta.url);

// ------------------------------------------------------------------------------------------------ shared rules
const MOMENTS = ['start', 'capture', 'captured', 'check', 'win', 'lose', 'idle', 'catchphrase'];
const MIN_LINES = { start: 3, capture: 2, captured: 2, check: 2, win: 2, lose: 2, idle: 2, catchphrase: 2 };
const PIECES = ['p', 'n', 'b', 'r', 'q', 'k'];
const UNLOCK_TYPES = ['skin', 'gear', 'intro', 'board', 'emote', 'kit', 'title'];
const REWARD_TYPES = [...UNLOCK_TYPES, 'coins', 'xp-boost'];
const BANNED = [/\bpiercings?\b/i, /\bearrings?\b/i, /\bnose ?rings?\b/i, /\blip ?rings?\b/i, /https?:\/\//i, /www\./i,
  /<\s*\/?\s*[a-z][^>]*>/i];
const HUMAN_CLAIM = [/\b(i am|i'm|im)\s+(a\s+|an\s+)?(real\s+|actual\s+)?(human|person|man|woman)\b/i, /\bnot\s+a\s+bot\b/i,
  /\bnot\s+an?\s+(ai|computer|program)\b/i];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const lc = s => String(s || '').toLowerCase();
// the real person's surname, from based_on "First Last (1837-1884)"; a parody name may keep the first name
function realNameWords(basedOn){
  if (/\((?:imagined|legend)\)/.test(basedOn || '')) return []; // nobody to name: an invented character or a figure from a tale
  const words = String(basedOn || '').replace(/\(.*?\)/g, ' ').trim().split(/\s+/);
  return [plain(words[words.length - 1] || '')].filter(Boolean);
}
// a surname of 5+ letters must not appear anywhere (Morphyesque); a short one (Tal) only as a whole word
const usesName = (s, words) => words.some(w => w.length >= 5 ? plain(s).includes(w) : new RegExp(`\\b${w}\\b`).test(plain(s)));
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function textProblems(where, s, max){
  const out = [];
  if (typeof s !== 'string' || !s.trim()) return [`${where}: must be non-empty text`];
  if (s.length > max) out.push(`${where}: ${s.length} characters, at most ${max}`);
  for (const re of BANNED) if (re.test(s)) out.push(`${where}: not allowed (${re.source})`);
  return out;
}

// ------------------------------------------------------------------------------------------------ canvas stand-in
// Records every call; fails on non-finite numbers; tracks the bounding box of drawn coordinates (after translate/scale).
function recorder(){
  const calls = [];
  const problems = [];
  let tx = [1, 0, 0, 1, 0, 0];            // current transform a b c d e f
  const stack = [];
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, n: 0 };
  const mul = (m, n) => [m[0]*n[0] + m[2]*n[1], m[1]*n[0] + m[3]*n[1], m[0]*n[2] + m[2]*n[3], m[1]*n[2] + m[3]*n[3],
    m[0]*n[4] + m[2]*n[5] + m[4], m[1]*n[4] + m[3]*n[5] + m[5]];
  const pt = (x, y) => { const X = tx[0]*x + tx[2]*y + tx[4], Y = tx[1]*x + tx[3]*y + tx[5];
    box.minX = Math.min(box.minX, X); box.maxX = Math.max(box.maxX, X); box.minY = Math.min(box.minY, Y); box.maxY = Math.max(box.maxY, Y); box.n++; };
  const POINT_ARGS = { moveTo: [[0, 1]], lineTo: [[0, 1]], arc: [[0, 1]], arcTo: [[0, 1], [2, 3]], ellipse: [[0, 1]],
    quadraticCurveTo: [[0, 1], [2, 3]], bezierCurveTo: [[0, 1], [2, 3], [4, 5]], rect: [[0, 1]], fillRect: [[0, 1]],
    strokeRect: [[0, 1]], fillText: [[1, 2]], strokeText: [[1, 2]], roundRect: [[0, 1]] };
  const gradient = () => ({ addColorStop(o, c){ if (!Number.isFinite(o) || o < 0 || o > 1) problems.push(`addColorStop offset ${o}`);
    if (typeof c !== 'string') problems.push('addColorStop colour must be a string'); } });
  const state = { canvas: { width: 800, height: 800 }, globalAlpha: 1, lineWidth: 1, font: '10px sans-serif' };
  const fns = {
    save(){ stack.push(tx.slice()); }, restore(){ tx = stack.pop() || [1, 0, 0, 1, 0, 0]; },
    translate(x, y){ tx = mul(tx, [1, 0, 0, 1, x, y]); }, scale(x, y){ tx = mul(tx, [x, 0, 0, y, 0, 0]); },
    rotate(a){ const c = Math.cos(a), s = Math.sin(a); tx = mul(tx, [c, s, -s, c, 0, 0]); },
    transform(a, b, c, d, e, f){ tx = mul(tx, [a, b, c, d, e, f]); }, setTransform(a, b, c, d, e, f){ tx = typeof a === 'object' ? [1, 0, 0, 1, 0, 0] : [a, b, c, d, e, f]; },
    resetTransform(){ tx = [1, 0, 0, 1, 0, 0]; },
    createLinearGradient: gradient, createRadialGradient: gradient, createConicGradient: gradient,
    createPattern: () => ({}), measureText: s => ({ width: String(s).length * 6 }), getTransform: () => ({ a: tx[0], b: tx[1], c: tx[2], d: tx[3], e: tx[4], f: tx[5] }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4) | 0) }),
    isPointInPath: () => false, setLineDash(){}, getLineDash: () => [],
  };
  const ctx = new Proxy(state, {
    get(t, k){
      if (k in fns || k in POINT_ARGS) return (...a) => {
        for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) problems.push(`${String(k)}(${a.join(', ')}): not a finite number`);
        calls.push(String(k));
        for (const [i, j] of POINT_ARGS[k] || []) if (Number.isFinite(a[i]) && Number.isFinite(a[j])) pt(a[i], a[j]);
        if (k === 'rect' || k === 'fillRect' || k === 'strokeRect' || k === 'roundRect') pt(a[0] + a[2], a[1] + a[3]);
        if (k === 'arc' && Number.isFinite(a[2])) { pt(a[0] - a[2], a[1] - a[2]); pt(a[0] + a[2], a[1] + a[2]); }
        if (k === 'ellipse' && Number.isFinite(a[2]) && Number.isFinite(a[3])) { const m = Math.max(a[2], a[3]); pt(a[0] - m, a[1] - m); pt(a[0] + m, a[1] + m); }
        return fns[k] ? fns[k](...a) : undefined;
      };
      if (k in t) return t[k];
      // any other drawing call (beginPath, fill, stroke, clip, closePath, ...) is accepted and recorded
      return (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) problems.push(`${String(k)}: not a finite number`); calls.push(String(k)); };
    },
    set(t, k, v){
      if (typeof v === 'number' && !Number.isFinite(v)) problems.push(`${String(k)} = ${v}: not a finite number`);
      if ((k === 'fillStyle' || k === 'strokeStyle') && v == null) problems.push(`${String(k)} set to ${v}`);
      t[k] = v; return true;
    },
  });
  return { ctx, calls, problems, box };
}

// ------------------------------------------------------------------------------------------------ loaders
function readJSON(file){
  const text = fs.readFileSync(file, 'utf8');
  try { return JSON.parse(text); } catch (e) { throw new Error(`not valid JSON: ${e.message}`); }
}
function loadJS(file){
  delete require.cache[require.resolve(file)];
  const v = require(file);
  if (!Array.isArray(v)) throw new Error('the file must export a list (see content/README.md for the wrapper)');
  return v;
}
let chaptersCache;
function chapters(){
  if (!chaptersCache) chaptersCache = readJSON(path.join(CONTENT, 'story', 'chapters.json'));
  return chaptersCache;
}
function shopIds(){
  const ids = new Set();
  for (const p of require(path.join(ROOT, 'site', 'perks.js')).PERKS) ids.add(p.id);
  const A = require(path.join(ROOT, 'site', 'avatars.js'));
  for (const s of Object.keys(A.skinMap || {})) ids.add('skin-' + s);
  for (const g of Object.keys(A.gearMap || {})) ids.add('gear-' + g);
  return ids;
}

// ------------------------------------------------------------------------------------------------ checkers
const BASED_ON = /\((?:c\. ?|fl\. c\. ?)?\d{3,4}(?:[–-]\d{3,4})?\)$|\((?:imagined|legend)\)$|\(machine, \d{4}\)$/;
function checkChapters(file){
  const d = readJSON(file), out = [];
  if (!Array.isArray(d.chapters) || !d.chapters.length) return ['chapters: must be a non-empty list'];
  const ids = new Set(), chs = new Set(); let lastRating = 0;
  d.chapters.forEach((c, i) => {
    if (!Array.isArray(c.after) || c.after.some(a => !chs.has(a)) || (i && !c.after.length)) out.push(`chapter ${i + 1}: after must list earlier chapters (empty only for the first)`);
    chs.add(c.id);
    if (c.n !== i + 1) out.push(`chapter ${i + 1}: n must be ${i + 1}`);
    for (const k of ['id', 'title', 'era', 'blurb']) if (!c[k]) out.push(`chapter ${i + 1}: needs ${k}`);
    for (const o of c.opponents || []){
      if (!SLUG.test(o.id || '')) out.push(`chapter ${c.n}: bad opponent id ${o.id}`);
      if (ids.has(o.id)) out.push(`opponent ${o.id} listed twice`);
      ids.add(o.id);
      if (!BASED_ON.test(o.based_on || '')) out.push(`${o.id}: based_on must read "Name (born-died)", or end in (imagined), (legend) or (machine, year)`);
      if (!(o.rating > lastRating)) out.push(`${o.id}: ratings must rise along the ladder`);
      lastRating = o.rating;
    }
  });
  return out;
}

function checkOpponent(file){
  const o = readJSON(file), out = [];
  const id = path.basename(file, '.json');
  if (o.id !== id) out.push(`id must be "${id}" (the file name)`);
  let slot, chapter;
  for (const c of chapters().chapters) for (const s of c.opponents || []) if (s.id === o.id) { slot = s; chapter = c; }
  if (!slot) return [...out, `${o.id} is not a slot in content/story/chapters.json`];
  if (o.based_on !== slot.based_on) out.push(`based_on must be exactly "${slot.based_on}"`);
  if (o.chapter !== chapter.n) out.push(`chapter must be ${chapter.n}`);
  if (o.rating !== slot.rating) out.push(`rating must be ${slot.rating}`);
  out.push(...textProblems('name', o.name, 40), ...textProblems('title', o.title, 40));
  const real = realNameWords(slot.based_on);
  const hasReal = s => usesName(s, real);
  if (hasReal(o.name)) out.push(`name "${o.name}" contains the real name; use a parody name`);
  if (!/parody/i.test(o.parody_note || '') || !/not the real/i.test(o.parody_note || ''))
    out.push('parody_note must say it is a parody and "not the real" person');
  for (const k of ['quirks', 'lore']){
    const a = o[k];
    if (!Array.isArray(a) || a.length < (k === 'quirks' ? 3 : 2) || a.length > 5) out.push(`${k}: ${k === 'quirks' ? 3 : 2} to 5 items`);
    else a.forEach((s, i) => out.push(...textProblems(`${k}[${i}]`, s, k === 'lore' ? 160 : 120)));
  }
  const L = o.look || {};
  if (!['m', 'f', 'nb'].includes(L.body)) out.push('look.body must be m, f or nb');
  for (const k of ['hair', 'outfit', 'prop']) out.push(...textProblems(`look.${k}`, L[k], 120));
  if (!/^#[0-9a-f]{6}$/i.test(L.hair_color || '')) out.push('look.hair_color must be a #rrggbb colour');
  const S = o.style || {};
  for (const k of ['aggression', 'caution', 'trickery']) if (!(S[k] >= 0 && S[k] <= 1)) out.push(`style.${k} must be 0..1`);
  if (!PIECES.includes(S.favourite_piece)) out.push('style.favourite_piece must be one of p n b r q k');
  const lines = o.lines || {};
  for (const m of MOMENTS){
    const a = lines[m];
    if (!Array.isArray(a) || a.length < MIN_LINES[m]) { out.push(`lines.${m}: at least ${MIN_LINES[m]} lines`); continue; }
    const seen = new Set();
    a.forEach((s, i) => {
      out.push(...textProblems(`lines.${m}[${i}]`, s, 90));
      if (hasReal(s)) out.push(`lines.${m}[${i}] uses the real name`);
      for (const re of HUMAN_CLAIM) if (re.test(s)) out.push(`lines.${m}[${i}] claims to be human`);
      if (seen.has(lc(s))) out.push(`lines.${m}[${i}] repeats a line`); seen.add(lc(s));
    });
  }
  for (const k of Object.keys(lines)) if (!MOMENTS.includes(k)) out.push(`lines.${k}: unknown moment (${MOMENTS.join(', ')})`);
  const U = o.unlock || {};
  if (!UNLOCK_TYPES.includes(U.type)) out.push(`unlock.type must be one of ${UNLOCK_TYPES.join(', ')}`);
  if (!String(U.id || '').startsWith(o.id + '-') || !SLUG.test(U.id || '')) out.push(`unlock.id must start with "${o.id}-" (lowercase, dashes)`);
  out.push(...textProblems('unlock.name', U.name, 40), ...textProblems('unlock.pitch', U.pitch, 140));
  return out;
}

// bits and ideas: {"target": N, "<list>": [{id, ...}]}; the list must reach target
function checkList(file, listKey, fields, prefix){
  const d = readJSON(file), out = [];
  const a = d[listKey];
  if (!Array.isArray(a)) return [`${listKey}: must be a list`];
  if (!(d.target > 0)) out.push('target: must be a positive number (set in the seed file; do not lower it)');
  if (a.length < d.target) out.push(`${listKey}: ${a.length} of ${d.target} written`);
  const ids = new Set(), texts = new Set();
  a.forEach((x, i) => {
    const want = `${prefix}-${String(i + 1).padStart(3, '0')}`;
    if (x.id !== want) out.push(`${listKey}[${i}].id must be "${want}"`);
    if (ids.has(x.id)) out.push(`${x.id}: id used twice`); ids.add(x.id);
    for (const [k, max, allowed] of fields){
      if (allowed){ if (!allowed.includes(x[k])) out.push(`${x.id}.${k} must be one of ${allowed.join(', ')}`); continue; }
      out.push(...textProblems(`${x.id}.${k}`, x[k], max));
    }
    const key = lc(x.text || x.title);
    if (texts.has(key)) out.push(`${x.id}: repeats an earlier entry`); texts.add(key);
    for (const re of HUMAN_CLAIM) if (re.test(x.text || '')) out.push(`${x.id}: claims to be human`);
  });
  return out;
}
const checkBits = file => {
  const d = readJSON(file);
  const where = path.basename(file, '.json');
  const out = d.where === where ? [] : [`where must be "${where}" (the file name)`];
  return [...out, ...checkList(file, 'bits', [['text', 140]], where)];
};
const checkIdeas = file => {
  const prefix = path.basename(file, '.json');
  return checkList(file, 'ideas', [['title', 50], ['pitch', 240], ['effort', 0, ['S', 'M', 'L']]], prefix);
};

function checkKit(file){
  const out = [];
  const list = loadJS(file);
  const kit = path.basename(file, '.js');
  if (list.length !== 6) out.push(`a kit has exactly 6 pieces, one per chess piece (found ${list.length})`);
  const covered = new Set();
  for (const [i, p] of list.entries()){
    const at = `piece ${i + 1} (${p && p.id})`;
    if (!p || typeof p !== 'object') { out.push(`${at}: not an object`); continue; }
    if (!SLUG.test(p.id || '') || !p.id.startsWith(kit + '-')) out.push(`${at}: id must start with "${kit}-"`);
    if (!PIECES.includes(p.moves_like)) out.push(`${at}: moves_like must be one of p n b r q k`);
    if (covered.has(p.moves_like)) out.push(`${at}: moves_like ${p.moves_like} used twice`); covered.add(p.moves_like);
    out.push(...textProblems(`${at}.name`, p.name, 30), ...textProblems(`${at}.concept`, p.concept, 200),
      ...textProblems(`${at}.rule_idea`, p.rule_idea, 200));
    if (typeof p.draw !== 'function') { out.push(`${at}: draw(ctx, x, y, r, side) must be a function`); continue; }
    for (const side of ['w', 'b']) for (const [x, y, r] of [[100, 100, 20], [400, 250, 36]]){
      const rec = recorder();
      try { p.draw(rec.ctx, x, y, r, side); } catch (e) { out.push(`${at}: draw threw for ${side} at r=${r}: ${e.message}`); break; }
      out.push(...rec.problems.slice(0, 3).map(s => `${at} ${side}: ${s}`));
      const shapes = rec.calls.filter(c => /^(fill|stroke|fillRect|strokeRect|fillText|strokeText)$/.test(c)).length;
      if (shapes < 4) out.push(`${at} ${side}: only ${shapes} fill/stroke calls; draw a real picture (at least 4)`);
      const b = rec.box, lim = 1.6 * r;
      if (b.n && (b.minX < x - lim || b.maxX > x + lim || b.minY < y - lim || b.maxY > y + lim))
        out.push(`${at} ${side}: draws outside its spot (keep within 1.6 r of x, y; reached ${Math.round(b.minX - x)}..${Math.round(b.maxX - x)}, ${Math.round(b.minY - y)}..${Math.round(b.maxY - y)})`);
      if (rec.calls.filter(c => c === 'save').length !== rec.calls.filter(c => c === 'restore').length)
        out.push(`${at} ${side}: every ctx.save() needs a ctx.restore()`);
    }
  }
  return out;
}

// the standard opening position in board units (x, y = column, row + .5), white at the bottom
function startPieces(){
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'], out = [];
  for (let c = 0; c < 8; c++){
    out.push({ p: { type: back[c], side: 'b' }, x: c + .5, y: .5 }, { p: { type: 'p', side: 'b' }, x: c + .5, y: 1.5 });
    out.push({ p: { type: 'p', side: 'w' }, x: c + .5, y: 6.5 }, { p: { type: back[c], side: 'w' }, x: c + .5, y: 7.5 });
  }
  return out;
}
function checkIntro(file){
  const out = [];
  const list = loadJS(file);
  if (list.length !== 1) return [`an intro file holds exactly one intro (found ${list.length})`];
  const it = list[0], id = path.basename(file, '.js');
  if (it.id !== id) out.push(`id must be "${id}" (the file name)`);
  out.push(...textProblems('name', it.name, 30), ...textProblems('pitch', it.pitch, 200));
  if (!(it.dur >= 1.5 && it.dur <= 5)) out.push('dur must be 1.5 to 5 seconds');
  if (typeof it.draw !== 'function') return [...out, 'draw(ctx, k, env) must be a function'];
  for (const three of [false, true]){
    const tag = three ? ' (3D)' : '';
    for (let i = 0; i <= 40; i++){
      const k = i / 40, rec = recorder(), drawn = [], pieces = startPieces();
      let board = 0;
      const env = { U: 60, N: 8, three, pieces,
        piece: (p, x, y, scale = 1, alpha = 1) => {
          for (const v of [x, y, scale, alpha]) if (!Number.isFinite(v)) rec.problems.push('env.piece got a non-finite number');
          drawn.push({ p, x, y, scale, alpha }); },
        board: (a = 1) => { board = Math.max(board, a); },
        dino: () => {} };
      try { it.draw(rec.ctx, k, env); } catch (e) { out.push(`draw threw at k=${k}${tag}: ${e.message}`); break; }
      out.push(...rec.problems.slice(0, 2).map(s => `k=${k}${tag}: ${s}`));
      if (rec.calls.filter(c => c === 'save').length !== rec.calls.filter(c => c === 'restore').length)
        out.push(`k=${k}${tag}: every ctx.save() needs a ctx.restore()`);
      if (k !== 1) continue;
      if (three) { if (drawn.length) out.push('in 3D (env.three) draw effects only: the 3D board raises its own pieces'); continue; }
      if (board < .99) out.push('at k = 1 the intro must draw the board fully (env.board(1))');
      const missing = pieces.filter(q => !drawn.some(d => d.p === q.p && Math.abs(d.x - q.x) < .02 && Math.abs(d.y - q.y) < .02
        && d.scale > .98 && d.scale < 1.02 && d.alpha > .98));
      if (missing.length) out.push(`at k = 1 every piece must stand in place at full size, full opacity (${missing.length} of 32 are not)`);
    }
  }
  return [...new Set(out)];
}

function checkSeason(file){
  const d = readJSON(file), out = [];
  const S = d.season || {};
  for (const k of ['id', 'name', 'theme']) out.push(...textProblems(`season.${k}`, S[k], 120));
  if (!(S.tiers > 0)) out.push('season.tiers must be a positive number (set in the seed file)');
  const tiers = d.tiers || [];
  if (tiers.length < S.tiers) out.push(`tiers: ${tiers.length} of ${S.tiers} written`);
  const known = shopIds(), used = new Set(); let lastXp = 0;
  tiers.forEach((t, i) => {
    if (t.n !== i + 1) out.push(`tiers[${i}].n must be ${i + 1}`);
    if (!(t.xp > lastXp)) out.push(`tier ${t.n}: xp must be more than the tier before`); lastXp = t.xp;
    for (const track of ['free', 'premium']){
      const r = t[track];
      if (r === null && track === 'free') continue;
      if (!r || !REWARD_TYPES.includes(r.type)) { out.push(`tier ${t.n} ${track}: type must be one of ${REWARD_TYPES.join(', ')}`); continue; }
      out.push(...textProblems(`tier ${t.n} ${track}.name`, r.name, 40));
      if (r.type === 'coins' && r.name !== 'Coins') out.push(`tier ${t.n} ${track}: a coins reward is always named "Coins" (one currency name), not "${r.name}"`);
      if (r.type === 'coins' || r.type === 'xp-boost') { if (!(r.amount > 0)) out.push(`tier ${t.n} ${track}: ${r.type} needs an amount`); continue; }
      if (r.existing) { if (!known.has(r.id)) out.push(`tier ${t.n} ${track}: "${r.id}" is not an item in the shop (site/perks.js, site/avatars.js)`); }
      else {
        if (!String(r.id || '').startsWith((S.id || 's1') + '-') || !SLUG.test(r.id || '')) out.push(`tier ${t.n} ${track}: a new item's id must start with "${S.id}-"`);
        out.push(...textProblems(`tier ${t.n} ${track}.pitch`, r.pitch, 140));
      }
      if (r.id) { if (used.has(r.id)) out.push(`tier ${t.n} ${track}: ${r.id} given twice`); used.add(r.id); }
    }
  });
  const F = d.features || [];
  if (F.length < (d.features_target || 0)) out.push(`features: ${F.length} of ${d.features_target} written`);
  F.forEach((f, i) => {
    for (const [k, max] of [['title', 50], ['how_it_works', 400], ['screen', 300]]) out.push(...textProblems(`features[${i}].${k}`, f[k], max));
  });
  return out;
}

// story scenes: short scripted moments around a chapter's matches
const STORY_CAST = ['narrator', 'player', 'pada', 'curator'];
const CAMS = ['crane', 'reveal', 'wide', 'two', 'close', 'medium', 'ots', 'reverse', 'pada', 'padalow', 'board', 'boardlow', 'top', 'low', 'orbit', 'sky', 'back', 'pull'];
const ACTS = ['nod', 'shake', 'hop', 'bow', 'lean', 'laugh', 'spin', 'shudder', 'turn', 'raise', 'cheer', 'point', 'shrug', 'slam', 'think', 'bite'];
const SCENE_WHEN = ['intro', 'before', 'after-win', 'after-loss', 'outro'];
function checkScenes(file){
  const d = readJSON(file), out = [];
  const cid = path.basename(file, '.json');
  const chapter = chapters().chapters.find(c => c.id === cid);
  if (!chapter) return [`${cid} is not a chapter id in content/story/chapters.json`];
  if (d.chapter !== chapter.n) out.push(`chapter must be ${chapter.n}`);
  const opp = new Set(chapter.opponents.map(o => o.id));
  const real = chapter.opponents.flatMap(o => realNameWords(o.based_on));
  const sc = d.scenes;
  if (!Array.isArray(sc)) return [...out, 'scenes: must be a list'];
  if (!(d.target > 0)) out.push('target: must be a positive number (set in the seed file; do not lower it)');
  if (sc.length < d.target) out.push(`scenes: ${sc.length} of ${d.target} written`);
  const ids = new Set();
  sc.forEach((x, i) => {
    const want = `${cid}-${String(i + 1).padStart(2, '0')}`;
    if (x.id !== want) out.push(`scenes[${i}].id must be "${want}"`);
    if (ids.has(x.id)) out.push(`${x.id}: id used twice`); ids.add(x.id);
    if (!SCENE_WHEN.includes(x.when)) out.push(`${x.id}.when must be one of ${SCENE_WHEN.join(', ')}`);
    const needsOpp = !['intro', 'outro'].includes(x.when);
    if (needsOpp && !opp.has(x.opponent)) out.push(`${x.id}.opponent must be an opponent of this chapter (${[...opp].join(', ')})`);
    if (!needsOpp && x.opponent != null) out.push(`${x.id}: an ${x.when} scene has opponent null`);
    const L = x.lines;
    if (!Array.isArray(L) || L.length < 2 || L.length > 8) { out.push(`${x.id}.lines: 2 to 8 lines`); return; }
    L.forEach((l, j) => {
      const at = `${x.id}.lines[${j}]`;
      if (!(l && (STORY_CAST.includes(l.who) || opp.has(l.who)))) out.push(`${at}.who must be narrator, player or an opponent id of this chapter (or pada, curator)`);
      if (l && l.cam && !CAMS.includes(l.cam)) out.push(`${at}.cam must be one of ${CAMS.join(', ')}`);
      if (l && l.act && !ACTS.includes(l.act)) out.push(`${at}.act must be one of ${ACTS.join(', ')}`);
      out.push(...textProblems(`${at}.text`, l && l.text, 120));
      if (l && usesName(l.text, real)) out.push(`${at} uses a real surname`);
      for (const re of HUMAN_CLAIM) if (l && re.test(l.text || '')) out.push(`${at} claims to be human`);
    });
  });
  return out;
}

// where each opponent stands on the map, their room, their match and the facts a player can check
const FACT_TAGS = ['fact', 'legend', 'debated'];
export function fenProblems(fen){
  const rows = String(fen || '').split('/'), n = { w: { k: 0, p: 0 }, b: { k: 0, p: 0 } }, out = [];
  if (rows.length !== 8) return ['fen: needs 8 rows'];
  rows.forEach((r, i) => { let w = 0; for (const c of r){ if (/[1-8]/.test(c)) w += +c; else if (/[pnbrqk]/i.test(c)){ w++; const s = c === c.toUpperCase() ? 'w' : 'b', t = c.toLowerCase(); n[s][t] = (n[s][t] || 0) + 1; if (t === 'p' && (i === 0 || i === 7)) out.push('fen: a pawn on the last row'); } else out.push(`fen: ${c}`); } if (w !== 8) out.push(`fen row ${i + 1} is ${w} wide`); });
  if (n.w.k !== 1 || n.b.k !== 1) out.push('fen: one king each');
  return out;
}
function checkPlaces(file){
  const d = readJSON(file), out = [], P = d.places || {}, E = require(path.join(ROOT, 'engine', 'engine.js')), ids = chapters().chapters.flatMap(c => c.opponents.map(o => o.id));
  for (const id of ids) if (!P[id]) out.push(`${id}: no place`);
  for (const [id, p] of Object.entries(P)){
    for (const k of ['city', 'country', 'year', 'set', 'piece', 'style']) if (!p[k]) out.push(`${id}: needs ${k}`);
    if (!(p.lat >= -60 && p.lat <= 80) || !(p.lon >= -180 && p.lon <= 180)) out.push(`${id}: lat and lon`);
    if (ids.includes(id) && !(p.facts || []).length) out.push(`${id}: needs facts`);
    for (const f of p.facts || []){ out.push(...textProblems(`${id} fact`, f.text, 200)); if (!FACT_TAGS.includes(f.tag)) out.push(`${id}: fact tag must be one of ${FACT_TAGS.join(', ')}`); if (!/^https:\/\//.test(f.url || '')) out.push(`${id}: a fact needs its source address`); }
    const m = p.match; if (!m) continue;
    if (m.fen) out.push(...fenProblems(m.fen).map(x => `${id}: ${x}`));
    for (const [k, v] of Object.entries(m.params || {})) if (!(k in E.DEFAULTS) || typeof v !== typeof E.DEFAULTS[k]) out.push(`${id}: ${k} is not an engine setting`);
    if (m.timing && !['turns', 'realtime'].includes(m.timing)) out.push(`${id}: timing`);
    if (m.mode && !['easy', 'normal', 'hard', 'master'].includes(m.mode)) out.push(`${id}: mode`);
    out.push(...textProblems(`${id} match note`, m.note, 260));
  }
  return out;
}
function checkFigures(file){
  const F = readJSON(file).figures || {}, out = [];
  for (const id of ['pada', 'player', 'curator', ...chapters().chapters.flatMap(c => c.opponents.map(o => o.id))]) if (!F[id]) out.push(`${id}: no figure`);
  for (const [id, f] of Object.entries(F)) for (const [k, v] of Object.entries(f)) if (/color|robe|trim|skin|inner|tie|jewel|eye$/i.test(k) && k !== 'collar' && typeof v === 'string' && !/^#[0-9a-f]{6}$/i.test(v)) out.push(`${id}.${k} must be a #rrggbb colour`);
  return out;
}

// flavor text: one line for every item in the shop
function checkFlavor(file){
  const d = readJSON(file), out = [];
  const items = d.items || {};
  const ids = [...new Set(require(path.join(ROOT, 'site', 'perks.js')).PERKS.map(p => p.id))];
  const missing = ids.filter(id => !(id in items));
  if (missing.length) out.push(`items: ${ids.length - missing.length} of ${ids.length} written; missing ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', ...' : ''}`);
  for (const k of Object.keys(items)) if (!ids.includes(k)) out.push(`items.${k}: not an item in site/perks.js`);
  const seen = new Set();
  for (const [k, v] of Object.entries(items)){
    out.push(...textProblems(`items.${k}`, v, 120));
    if (seen.has(lc(v))) out.push(`items.${k}: repeats another item's text`); seen.add(lc(v));
  }
  return out;
}


// ------------------------------------------------------------------------------------------------ batch 4 formats
const GEAR_SLOTS = ['head', 'face', 'back', 'hand', 'pet'];
const SET_SLOTS = [...GEAR_SLOTS, 'board', 'emote', 'intro', 'kit', 'skin'];
const SCARY = [/\bblood/i, /\bskull/i, /\bfangs?\b/i, /\bscars?\b/i, /\bhorror/i, /\bcreepy/i, /\bzombie/i, /\bdemon/i, /\bgore\b/i,
  /\bmenacing/i, /\bsinister/i, /\bwounds?\b/i, /\bclaws?\b/i];
const HEX = /^#[0-9a-f]{6}$/i;
function friendlyProblems(where, s){ return SCARY.filter(re => re.test(String(s || ''))).map(re => `${where}: keep looks friendly, not scary (${re.source})`); }

// weekly challenges: what a player does in a week for XP; every challenge uses a track the server can count
const TRACKS = ['online-win', 'online-game', 'story-win', 'puzzle-solve', 'capture', 'checkmate', 'promote', 'castle', 'check'];
const PIECE_TRACKS = ['capture', 'checkmate'];
function checkChallenges(file){
  const d = readJSON(file), out = [];
  if (!SLUG.test(d.season || '')) out.push('season: a season id such as s1 (set in the seed file)');
  if (!(d.first_week >= 1 && d.last_week >= d.first_week)) out.push('first_week and last_week: set in the seed file, do not change');
  const W = d.weeks || [], want = (d.last_week || 0) - (d.first_week || 0) + 1, seen = new Set();
  if (W.length < want) out.push(`weeks: ${W.length} of ${want} written`);
  W.forEach((w, i) => {
    const n = (d.first_week || 1) + i;
    if (w.week !== n) out.push(`weeks[${i}].week must be ${n}`);
    for (const [track, count] of [['free', 3], ['premium', 3]]){
      const list = w[track] || [];
      if (list.length !== count) out.push(`week ${n} ${track}: exactly ${count} challenges`);
      list.forEach((c, j) => {
        const id = `${d.season}-w${n}-${track === 'free' ? 'f' : 'p'}${j + 1}`, at = `week ${n} ${track}[${j}]`;
        if (c.id !== id) out.push(`${at}.id must be "${id}"`);
        out.push(...textProblems(`${at}.title`, c.title, 50), ...textProblems(`${at}.goal`, c.goal, 140));
        if (!TRACKS.includes(c.track)) out.push(`${at}.track must be one of ${TRACKS.join(', ')}`);
        if (!(Number.isInteger(c.count) && c.count >= 1 && c.count <= 20)) out.push(`${at}.count: a whole number from 1 to 20`);
        if (c.piece != null && (!PIECE_TRACKS.includes(c.track) || !PIECES.includes(c.piece))) out.push(`${at}.piece: only for ${PIECE_TRACKS.join(' or ')}, one of ${PIECES.join(' ')}`);
        if (!(Number.isInteger(c.xp) && c.xp >= 25 && c.xp <= 200 && c.xp % 5 === 0)) out.push(`${at}.xp: a multiple of 5 from 25 to 200`);
        const key = lc(c.title); if (seen.has(key)) out.push(`${at}: repeats an earlier title`); seen.add(key);
      });
    }
  });
  return out;
}

// themed sets: matching items sold alone or together, with the set cheaper than the parts
function checkSet(file){
  const d = readJSON(file), out = [], id = path.basename(file, '.json');
  if (d.id !== id) out.push(`id must be "${id}" (the file name)`);
  out.push(...textProblems('name', d.name, 40), ...textProblems('theme', d.theme, 140), ...textProblems('pitch', d.pitch, 240));
  out.push(...friendlyProblems('pitch', d.pitch));
  if (!(Number.isInteger(d.discount_percent) && d.discount_percent >= 10 && d.discount_percent <= 40)) out.push('discount_percent: a whole number from 10 to 40');
  const items = d.items || [], known = shopIds(), slots = new Set(), ids = new Set();
  if (items.length < 3 || items.length > 6) out.push('items: 3 to 6 items');
  items.forEach((x, i) => {
    const at = `items[${i}]`;
    if (!SET_SLOTS.includes(x.slot)) out.push(`${at}.slot must be one of ${SET_SLOTS.join(', ')}`);
    if (GEAR_SLOTS.includes(x.slot)) { if (slots.has(x.slot)) out.push(`${at}: two items for the ${x.slot} slot`); slots.add(x.slot); }
    out.push(...textProblems(`${at}.name`, x.name, 40));
    if (x.existing === true){ if (!known.has(x.id)) out.push(`${at}: "${x.id}" is not an item in the shop (site/perks.js, site/avatars.js)`); }
    else if (x.existing === false){
      if (!String(x.id || '').startsWith(`set-${id}-`) || !SLUG.test(x.id || '')) out.push(`${at}: a new item's id must start with "set-${id}-"`);
      out.push(...textProblems(`${at}.pitch`, x.pitch, 160), ...friendlyProblems(`${at}.pitch`, x.pitch));
    } else out.push(`${at}.existing must be true or false`);
    if (ids.has(x.id)) out.push(`${at}: ${x.id} used twice`); ids.add(x.id);
  });
  if (!items.some(x => x.existing === false)) out.push('items: at least one new item, so the set has something of its own');
  return out;
}

// character design specs: a friendlier, distinct look for one story opponent, in words, for the 3D artist
const HAIR = ['short', 'side-parted', 'swept-back', 'curly', 'wavy', 'bald', 'balding', 'long', 'bun', 'ponytail', 'bob', 'crew-cut', 'tousled'];
function checkDesign(file){
  const d = readJSON(file), out = [], id = path.basename(file, '.json');
  const slot = chapters().chapters.flatMap(c => c.opponents).find(o => o.id === id);
  if (!slot) return [`${id} is not an opponent in content/story/chapters.json`];
  if (d.id !== id) out.push(`id must be "${id}"`);
  const words = realNameWords(slot.based_on);
  for (const k of ['summary', 'silhouette', 'expression', 'avoid']) out.push(...textProblems(k, d[k], k === 'summary' ? 240 : 160));
  if (!Array.isArray(d.palette) || d.palette.length < 3 || d.palette.length > 5 || !d.palette.every(c => HEX.test(c))) out.push('palette: 3 to 5 colours as #rrggbb');
  const o = d.outfit || {};
  for (const k of ['top', 'bottom', 'shoes']) out.push(...textProblems(`outfit.${k}`, o[k], 100));
  if (!HAIR.includes((d.hair || {}).style)) out.push(`hair.style must be one of ${HAIR.join(', ')}`);
  if (!HEX.test((d.hair || {}).color || '')) out.push('hair.color: #rrggbb');
  for (const [k, v] of Object.entries(d.gear || {})){
    if (!GEAR_SLOTS.includes(k)) out.push(`gear.${k}: slots are ${GEAR_SLOTS.join(', ')}`);
    out.push(...textProblems(`gear.${k}`, v, 100));
  }
  const all = JSON.stringify(Object.assign({}, d, { id: '' }));
  if (usesName(all, words)) out.push('uses the real surname; use the parody name or nothing');
  out.push(...friendlyProblems('design', [d.summary, d.silhouette, d.expression, JSON.stringify(o), JSON.stringify(d.gear || {})].join(' ')));
  return out;
}

// feature specs: a feature written down well enough to build and test
function checkSpec(file){
  const d = readJSON(file), out = [];
  out.push(...textProblems('title', d.title, 60), ...textProblems('problem', d.problem, 400), ...textProblems('player_sees', d.player_sees, 500));
  for (const [k, lo, hi] of [['rules', 3, 10], ['edge_cases', 3, 10], ['tests', 4, 12]]){
    const a = d[k];
    if (!Array.isArray(a) || a.length < lo || a.length > hi) { out.push(`${k}: ${lo} to ${hi} items`); continue; }
    a.forEach((s, i) => out.push(...textProblems(`${k}[${i}]`, s, 220)));
  }
  if (!['S', 'M', 'L'].includes(d.effort)) out.push('effort must be S, M or L');
  if (!Array.isArray(d.data) || !d.data.length) out.push('data: list what the server stores (tables or fields), at least one line');
  else d.data.forEach((s, i) => out.push(...textProblems(`data[${i}]`, s, 160)));
  return out;
}

// ------------------------------------------------------------------------------------------------ dispatch
function checkerFor(rel){
  const r = rel.split(path.sep).join('/');
  if (r === 'content/story/chapters.json') return checkChapters;
  if (r === 'content/story/places.json') return checkPlaces;
  if (r === 'content/story/figures.json') return checkFigures;
  if (/^content\/story\/opponents\/[^/]+\.json$/.test(r)) return checkOpponent;
  if (/^content\/story\/scenes\/[^/]+\.json$/.test(r)) return checkScenes;
  if (/^content\/flavor\/[^/]+\.json$/.test(r)) return checkFlavor;
  if (/^content\/bits\/[^/]+\.json$/.test(r)) return checkBits;
  if (/^content\/ideas\/[^/]+\.json$/.test(r)) return checkIdeas;
  if (/^content\/kits\/[^/_][^/]*\.js$/.test(r)) return checkKit;
  if (/^content\/intros\/[^/_][^/]*\.js$/.test(r)) return checkIntro;
  if (/^content\/battlepass\/[^/]+\.json$/.test(r)) return checkSeason;
  if (/^content\/challenges\/[^/]+\.json$/.test(r)) return checkChallenges;
  if (/^content\/sets\/[^/]+\.json$/.test(r)) return checkSet;
  if (/^content\/designs\/opponents\/[^/]+\.json$/.test(r)) return checkDesign;
  if (/^content\/specs\/[^/]+\.json$/.test(r)) return checkSpec;
  return null;
}
function walk(p){
  const st = fs.statSync(p);
  if (!st.isDirectory()) return [p];
  return fs.readdirSync(p).sort().flatMap(n => walk(path.join(p, n)));
}

export function checkFile(file){
  const rel = path.relative(ROOT, path.resolve(file));
  const fn = checkerFor(rel);
  if (!fn) return null;
  try { return fn(path.resolve(file)); } catch (e) { return [e.message]; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const args = process.argv.slice(2);
  const files = (args.length ? args : [CONTENT]).flatMap(a => {
    const p = path.resolve(a);
    if (!fs.existsSync(p)) { console.log(`FAIL ${a}: no such file`); process.exitCode = 1; return []; }
    return walk(p);
  });
  let checked = 0;
  for (const f of files){
    const probs = checkFile(f);
    if (probs === null) continue;
    checked++;
    const rel = path.relative(ROOT, f);
    if (!probs.length) console.log(`ok   ${rel}`);
    else { process.exitCode = 1; console.log(`FAIL ${rel}`); for (const p of probs.slice(0, 25)) console.log(`     - ${p}`); if (probs.length > 25) console.log(`     ... ${probs.length - 25} more`); }
  }
  if (!checked) { console.log('FAIL nothing to check'); process.exitCode = 1; }
}
