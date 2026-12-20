#!/usr/bin/env node
// Smoke test for the v4 drawing code with no browser and no npm install: every game-start intro (site/intros.js) and
// every Board Buddy part, pose and costume (site/characters.js) draws on a recording fake Canvas 2D context without
// throwing, with only finite numbers, balanced save/restore, and an intro's last frame showing every piece.
//   node tools/v4-smoke.js        prints "ok ..." lines, exits 1 on any failure
'use strict';
const CH = require('../site/characters.js'), IN = require('../site/intros.js'), K = require('../site/kits.js'), PK = require('../site/perks.js');
let failed = 0;
const fail = m => { failed++; console.log('FAIL ' + m); };
function fakeCtx(){
  const calls = [], grad = { addColorStop(){} };
  const ctx = { calls, depth: 0, bad: [], fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: t => ({ width: String(t).length * 7 }) };
  for (const m of ['translate', 'rotate', 'scale', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'quadraticCurveTo',
    'bezierCurveTo', 'fill', 'stroke', 'fillRect', 'fillText', 'rect', 'clip', 'setTransform', 'clearRect', 'drawImage', 'setLineDash', 'strokeRect', 'strokeText', 'roundRect', 'resetTransform', 'transform'])
    ctx[m] = (...a) => { calls.push(m); for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) ctx.bad.push(m); };
  ctx.save = () => { ctx.depth++; calls.push('save'); };
  ctx.restore = () => { ctx.depth--; calls.push('restore'); };
  return ctx;
}
const check = (name, ctx) => {
  if (ctx.bad.length) fail(`${name}: non-finite numbers passed to ${[...new Set(ctx.bad)].join(', ')}`);
  if (ctx.depth !== 0) fail(`${name}: save/restore off by ${ctx.depth}`);
};

// Board Buddies: every value of every part, every pose, every costume
const poses = ['idle'].concat([...new Set(CH.EMOTES.map(e => e.pose))]);
let draws = 0;
for (const k of Object.keys(CH.PARTS)) for (const v of CH.PARTS[k]) for (const pose of poses) for (const t of [0, 0.6, 2.2]){
  const ctx = fakeCtx();
  try { CH.draw(ctx, Object.assign({}, CH.DEFAULT, { [k]: v }), 60, 160, 150, { pose, t, time: 1.7 }); } catch (e) { fail(`buddy ${k}=${v} ${pose}: ${e.message}`); continue; }
  check(`buddy ${k}=${v} ${pose}`, ctx); draws++;
  if (ctx.calls.filter(c => c === 'fill').length < 10) fail(`buddy ${k}=${v} ${pose}: drew almost nothing`);
}
for (const c of CH.COSTUMES) for (const pose of poses){ const ctx = fakeCtx(); try { CH.draw(ctx, { costume: c.id }, 60, 160, 150, { pose, t: .8 }); check(`costume ${c.id} ${pose}`, ctx); draws++; } catch (e) { fail(`costume ${c.id}: ${e.message}`); } }
for (const e of CH.EMOTES) if (e.perk && e.perk !== 'costume' && !PK.perkMap[e.perk]) fail(`emote ${e.id} needs unknown perk ${e.perk}`);
if (!failed) console.log(`ok   Board Buddies: ${draws} drawings (every part, ${poses.length} poses, ${CH.COSTUMES.length} costumes)`);

// intros: every frame draws; the last frame shows every piece at its own spot at full size
const pieces = [], back = 'rnbqkbnr';
for (let i = 0; i < 8; i++) pieces.push({ type: back[i], side: 'b', x: i + .5, y: .5 }, { type: 'p', side: 'b', x: i + .5, y: 1.5 }, { type: 'p', side: 'w', x: i + .5, y: 6.5 }, { type: back[i], side: 'w', x: i + .5, y: 7.5 });
const before = failed;
for (const I of IN.INTROS){
  if (!PK.perkMap['intro-' + I.id]) fail(`intro ${I.id} has no perk intro-${I.id} in site/perks.js`);
  if (!(I.dur > 1 && I.dur <= 4)) fail(`intro ${I.id}: dur ${I.dur} s (keep it between 1 and 4 seconds)`);
  for (const three of [false, true]) for (let f = 0; f <= 40; f++){
    const k = f / 40, ctx = fakeCtx(), seen = new Map();
    const env = { U: 60, N: 8, three, pieces: pieces.map(p => ({ p, x: p.x, y: p.y })), board(){},
      piece(p, x, y, s, a){ if (![x, y, s, a].every(Number.isFinite)) ctx.bad.push('env.piece'); seen.set(p, { x, y, s, a }); }, dino: K.drawDino };
    try { I.draw(ctx, k, env); } catch (e) { fail(`intro ${I.id} k=${k}: ${e.message}`); break; }
    check(`intro ${I.id} k=${k}${three ? ' (3D)' : ''}`, ctx);
    if (three && seen.size) fail(`intro ${I.id}: draws pieces in the 3D view, where the board raises its own`);
    if (!three && k === 1) for (const p of pieces){
      const q = seen.get(p);
      if (!q) { fail(`intro ${I.id}: the last frame leaves out a piece`); break; }
      if (Math.hypot(q.x - p.x, q.y - p.y) > .02 || Math.abs(q.s - 1) > .03 || q.a < .97) { fail(`intro ${I.id}: the last frame shows a piece off its spot (${JSON.stringify(q)})`); break; }
    }
  }
}
if (failed === before) console.log(`ok   intros: ${IN.INTROS.length} intros draw every frame in 2D and 3D and end on the board`);
process.exit(failed ? 1 : 0);
