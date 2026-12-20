#!/usr/bin/env node
// tools/content-gallery.mjs: one self-contained HTML page showing everything in content/, for review.
//   node tools/content-gallery.mjs gallery.html
// Opponents with their lines, bits, ideas, every kit piece drawn on both sides, every intro playing on a loop,
// and the battle pass. Each file shows whether tools/content-check.mjs passes it. No npm install.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkFile } from './content-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = path.join(ROOT, 'content');
const require = createRequire(import.meta.url);
const out = process.argv[2] || 'content-gallery.html';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const files = dir => fs.existsSync(path.join(C, dir)) ? fs.readdirSync(path.join(C, dir)).filter(n => !n.startsWith('_')).sort().map(n => path.join(C, dir, n)) : [];
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const status = f => { const p = checkFile(f); return p === null ? '' : p.length ? `<span class="bad" title="${esc(p.join('\n'))}">check fails (${p.length})</span>` : '<span class="good">check ok</span>'; };
const js = src => src.replace(/<\//g, '<\\/');

const parts = [];
// ---- story
const ch = json(path.join(C, 'story', 'chapters.json')) || { chapters: [] };
parts.push('<h2>Story mode</h2>');
for (const c of ch.chapters){
  parts.push(`<h3>Chapter ${c.n}: ${esc(c.title)} <small>${esc(c.era)}</small></h3><p class="muted">${esc(c.blurb)}</p>`);
  for (const slot of c.opponents){
    const f = path.join(C, 'story', 'opponents', slot.id + '.json');
    const o = fs.existsSync(f) && json(f);
    if (!o){ parts.push(`<div class="card dim"><b>${esc(slot.based_on)}</b> · ${slot.rating} · not written yet</div>`); continue; }
    const lines = Object.entries(o.lines || {}).map(([m, a]) => `<tr><th>${esc(m)}</th><td>${(a || []).map(esc).join('<br>')}</td></tr>`).join('');
    parts.push(`<div class="card"><div class="row"><b class="big">${esc(o.name)}</b> <i>${esc(o.title)}</i> ${status(f)}</div>
      <div class="muted">Parody of ${esc(o.based_on)} · rating ${o.rating} · ${esc(o.parody_note)}</div>
      <p><b>Quirks:</b> ${(o.quirks || []).map(esc).join(' · ')}</p><p><b>Lore:</b> ${(o.lore || []).map(esc).join(' · ')}</p>
      <p><b>Look:</b> ${esc(o.look?.outfit)}; prop: ${esc(o.look?.prop)}; hair ${esc(o.look?.hair)} <span class="sw" style="background:${esc(o.look?.hair_color)}"></span></p>
      <p><b>Style:</b> ${esc(JSON.stringify(o.style || {}))}</p><table class="lines">${lines}</table>
      <p><b>Unlock (${esc(o.unlock?.type)}):</b> ${esc(o.unlock?.name)}: ${esc(o.unlock?.pitch)}</p></div>`);
  }
}
// ---- scenes and flavour text
for (const f of files(path.join('story', 'scenes'))){
  const d = json(f) || {};
  parts.push(`<h3>Scenes: ${esc(path.basename(f))} ${status(f)}</h3>${(d.scenes || []).map(sc => `<div class="card"><small>${esc(sc.id)} · ${esc(sc.when)}${sc.opponent ? ' · ' + esc(sc.opponent) : ''}</small>${(sc.lines || []).map(l => `<div><b>${esc(l.who)}:</b> ${esc(l.text)}</div>`).join('')}</div>`).join('')}`);
}
for (const f of files('flavor')){
  const d = json(f) || {};
  parts.push(`<h3>Flavour text: ${esc(path.basename(f))} ${status(f)}</h3><table>${Object.entries(d.items || {}).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`);
}
// ---- bits and ideas
parts.push('<h2>Bits</h2>');
for (const f of files('bits')){ const d = json(f) || {}; parts.push(`<h3>${esc(path.basename(f))} ${status(f)}</h3><ol>${(d.bits || []).map(b => `<li>${esc(b.text)}</li>`).join('')}</ol>`); }
parts.push('<h2>Ideas</h2>');
for (const f of files('ideas')){ const d = json(f) || {}; parts.push(`<h3>${esc(path.basename(f))} ${status(f)}</h3><ol>${(d.ideas || []).map(b => `<li><b>${esc(b.title)}</b> (${esc(b.effort)}): ${esc(b.pitch)}</li>`).join('')}</ol>`); }
// ---- kits
parts.push('<h2>Piece kits</h2>');
const kitData = [];
for (const f of files('kits')){
  let list = [];
  try { delete require.cache[require.resolve(f)]; list = require(f); } catch (e) { parts.push(`<p class="bad">${esc(path.basename(f))}: ${esc(e.message)}</p>`); continue; }
  const k = kitData.length;
  kitData.push(fs.readFileSync(f, 'utf8'));
  parts.push(`<h3>${esc(path.basename(f))} ${status(f)}</h3><div class="kit">${list.map((p, i) =>
    `<figure><canvas width="170" height="90" data-kit="${k}" data-i="${i}"></canvas><figcaption><b>${esc(p.name)}</b> (moves like ${esc(p.moves_like)})<br>${esc(p.concept)}<br><i>Rule idea: ${esc(p.rule_idea)}</i></figcaption></figure>`).join('')}</div>`);
}
// ---- intros
parts.push('<h2>Intros</h2>');
const introData = [];
for (const f of files('intros')){
  let it;
  try { delete require.cache[require.resolve(f)]; it = require(f)[0]; } catch (e) { parts.push(`<p class="bad">${esc(path.basename(f))}: ${esc(e.message)}</p>`); continue; }
  introData.push(fs.readFileSync(f, 'utf8'));
  parts.push(`<figure class="intro"><canvas width="360" height="360" data-intro="${introData.length - 1}"></canvas><figcaption><b>${esc(it.name)}</b> ${status(f)}<br>${esc(it.pitch)}</figcaption></figure>`);
}
// ---- battle pass
parts.push('<h2>Battle pass</h2>');
for (const f of files('battlepass')){
  const d = json(f) || {}, rw = r => !r ? '-' : r.amount ? `${esc(r.name)} (${esc(r.type)} ${r.amount})` : `${esc(r.name)} <small>${esc(r.type)}${r.existing ? ', in shop' : ', new'}</small>${r.pitch ? `<br><small>${esc(r.pitch)}</small>` : ''}`;
  parts.push(`<h3>${esc(d.season?.name)} ${status(f)}</h3><p class="muted">${esc(d.season?.theme)}</p>
    <table class="bp"><tr><th>Tier</th><th>XP</th><th>Free</th><th>Premium</th></tr>${(d.tiers || []).map(t => `<tr><td>${t.n}</td><td>${t.xp}</td><td>${rw(t.free)}</td><td>${rw(t.premium)}</td></tr>`).join('')}</table>
    ${(d.features || []).map(x => `<div class="card"><b>${esc(x.title)}</b><p>${esc(x.how_it_works)}</p><p class="muted">Screen: ${esc(x.screen)}</p></div>`).join('')}`);
}

const html = `<!doctype html><meta charset="utf-8"><title>Squareless Chess content gallery</title>
<meta name="claude:search" content="A review gallery of creative content for a chess website: story-mode opponents with their lines, scripted scenes, jokes, idea lists, drawn piece kits, looping intro animations and battle pass tiers. Each file shows whether its automatic check passes.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.45 system-ui,sans-serif;max-width:1100px;margin:24px auto;padding:0 16px;background:#14161c;color:#e8e6e1}
h2{border-bottom:1px solid #333;padding-bottom:4px;margin-top:40px}.muted,small{color:#9a9890}.card{background:#1d2029;border-radius:10px;padding:12px 14px;margin:10px 0}
.dim{opacity:.5}.big{font-size:18px}.good{color:#7bd389;font-size:12px}.bad{color:#ff7a6b;font-size:12px;cursor:help}
table{border-collapse:collapse}td,th{border-top:1px solid #2c303b;padding:4px 8px;text-align:left;vertical-align:top}.lines th{width:90px;color:#9a9890}
.sw{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:middle}.kit{display:flex;flex-wrap:wrap;gap:10px}
figure{margin:0;background:#1d2029;border-radius:10px;padding:8px;width:250px}figure canvas{background:#c9a66b;border-radius:6px;display:block}
.intro{width:380px;display:inline-block;margin:6px;vertical-align:top}</style>
<h1>Squareless Chess content gallery</h1><p class="muted">Made ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC from content/. Hover a failing check to see why.</p>
${parts.join('\n')}
${[...kitData, ...introData].map(src => `<script>window.ChessTwoContent = window.ChessTwoContent || []; window.__n = ChessTwoContent.length;</script>
<script>${js(src)}</script>
<script>if (ChessTwoContent.length === __n) ChessTwoContent.push([]);</script>`).join('\n')}
<script>
var KITS = ChessTwoContent.slice(0, ${kitData.length}), INTROS = ChessTwoContent.slice(${kitData.length}).map(function(l){ return l[0] || { dur: 1, draw: function(){ throw new Error('did not load'); } }; });
document.querySelectorAll('canvas[data-kit]').forEach(function(cv){
  var p = KITS[+cv.dataset.kit][+cv.dataset.i], ctx = cv.getContext('2d');
  try { p.draw(ctx, 45, 45, 26, 'w'); p.draw(ctx, 125, 45, 26, 'b'); } catch (e) { ctx.fillStyle = 'red'; ctx.fillText(e.message, 4, 80); }
});
function startPieces(){ var back = 'rnbqkbnr', out = [];
  for (var c = 0; c < 8; c++){ out.push({p:{type:back[c],side:'b'},x:c+.5,y:.5},{p:{type:'p',side:'b'},x:c+.5,y:1.5},{p:{type:'p',side:'w'},x:c+.5,y:6.5},{p:{type:back[c],side:'w'},x:c+.5,y:7.5}); }
  return out; }
var GL = {p:'\\u265F',n:'\\u265E',b:'\\u265D',r:'\\u265C',q:'\\u265B',k:'\\u265A'};
var players = [].map.call(document.querySelectorAll('canvas[data-intro]'), function(cv){
  var ctx = cv.getContext('2d'), U = cv.width / 8, pieces = startPieces();
  var env = { U: U, N: 8, three: false, pieces: pieces, dino: function(){},
    board: function(a){ ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillStyle = '#c9a66b'; ctx.fillRect(0, 0, U * 8, U * 8); ctx.restore(); },
    piece: function(p, x, y, s, a){ s = s == null ? 1 : s; a = a == null ? 1 : a; ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.fillStyle = p.side === 'w' ? '#f6f1e6' : '#24232b'; ctx.beginPath(); ctx.arc(x * U, y * U, U * .4 * s, 0, 7); ctx.fill();
      ctx.fillStyle = p.side === 'w' ? '#222' : '#f1c96a'; ctx.font = Math.round(U * .5 * s) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(GL[p.type], x * U, y * U + 1); ctx.restore(); } };
  return { cv: cv, ctx: ctx, env: env, it: INTROS[+cv.dataset.intro] };
});
var t0 = performance.now();
(function frame(now){
  players.forEach(function(P){ var total = P.it.dur + 1.2, t = ((now - t0) / 1000) % total, k = Math.min(1, t / P.it.dur);
    P.ctx.setTransform(1, 0, 0, 1, 0, 0); P.ctx.fillStyle = '#101216'; P.ctx.fillRect(0, 0, P.cv.width, P.cv.height);
    try { P.it.draw(P.ctx, k, P.env); } catch (e) { P.ctx.fillStyle = 'red'; P.ctx.fillText(e.message, 6, 20); } });
  requestAnimationFrame(frame);
})(t0);
</script>`;
fs.writeFileSync(out, html);
console.log(`wrote ${out}`);
