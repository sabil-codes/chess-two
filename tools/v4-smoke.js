#!/usr/bin/env node
// tools/v4-smoke.js: draws every intro frame on a fake canvas and verifies:
//   1) the last frame (k near 1) shows every piece at full scale in 2D mode
//   2) 3D frames draw no env.piece or env.board calls
//   3) every intro has the required fields
'use strict';
var fs = require('fs');
var path = require('path');
var introsPath = path.join(__dirname, '..', 'site', 'intros.js');
var code = fs.readFileSync(introsPath, 'utf8');

// Evaluate the UMD module in Node
try {
  eval(code);
} catch (e) {
  console.error('FAIL: could not evaluate intros.js: ' + e.message);
  process.exit(1);
}
var ChessTwoIntros = global.ChessTwoIntros || module.exports;
if (!ChessTwoIntros || !ChessTwoIntros.INTROS) {
  console.error('FAIL: intros.js did not export INTROS');
  process.exit(1);
}
var INTROS = ChessTwoIntros.INTROS;

// Fake canvas context that records all calls
function makeCtx() {
  var calls = [];
  return {
    _calls: calls,
    fillStyle: '#000',
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: 'butt',
    strokeStyle: '#000',
    fillRect: function(x,y,w,h){ calls.push({f:'fillRect',a:[x,y,w,h]}); },
    fill: function(){ calls.push({f:'fill'}); },
    stroke: function(){ calls.push({f:'stroke'}); },
    beginPath: function(){ calls.push({f:'beginPath'}); },
    arc: function(x,y,r,s,e){ calls.push({f:'arc',a:[x,y,r,s,e]}); },
    rect: function(x,y,w,h){ calls.push({f:'rect',a:[x,y,w,h]}); },
    closePath: function(){ calls.push({f:'closePath'}); },
    save: function(){ calls.push({f:'save'}); },
    restore: function(){ calls.push({f:'restore'}); },
    translate: function(x,y){ calls.push({f:'translate',a:[x,y]}); },
    rotate: function(a){ calls.push({f:'rotate',a:[a]}); },
    scale: function(x,y){ calls.push({f:'scale',a:[x,y]}); },
    clip: function(){ calls.push({f:'clip'}); },
    setLineDash: function(){ calls.push({f:'setLineDash'}); },
    moveTo: function(x,y){ calls.push({f:'moveTo',a:[x,y]}); },
    lineTo: function(x,y){ calls.push({f:'lineTo',a:[x,y]}); },
    quadraticCurveTo: function(){ calls.push({f:'quadraticCurveTo'}); },
    bezierCurveTo: function(){ calls.push({f:'bezierCurveTo'}); },
    createRadialGradient: function(){ return {addColorStop:function(){}}; },
    createLinearGradient: function(){ return {addColorStop:function(){}}; },
    measureText: function(){ return {width: 0}; },
  };
}

// Build a mock env and track piece/board canvas calls (not generic canvas drawing)
function makeEnv(pieces, three) {
  var pCalls = [], bCalls = [];
  var ctx = makeCtx();
  var env = {
    U: 48,
    N: 8,
    pieces: pieces,
    three: !!three,
    board: function(sc){ bCalls.push({f:'board',a:[sc]}); },
    piece: function(type,x,y,sc,al){ pCalls.push({f:'piece',a:[type,x,y,sc,al]}); }
  };
  return {env: env, ctx: ctx, pCalls: pCalls, bCalls: bCalls};
}

// Generate a minimal piece set (all 16 starting pieces for one side)
function makePieces() {
  var types = ['r','n','b','q','k','b','n','r'];
  var p = [];
  for (var i = 0; i < 8; i++) p.push({p: types[i], x: i + 0.5, y: 0.5});
  for (var j = 0; j < 8; j++) p.push({p: 'p', x: j + 0.5, y: 1.5});
  return p;
}

// Step 1: validate intro structure
for (var idx = 0; idx < INTROS.length; idx++) {
  var intro = INTROS[idx];
  if (!intro.id || typeof intro.id !== 'string') {
    console.error('FAIL: intro['+idx+'] missing or invalid id');
    process.exit(1);
  }
  if (!intro.name || typeof intro.name !== 'string') {
    console.error('FAIL: intro['+idx+'] missing or invalid name');
    process.exit(1);
  }
  if (typeof intro.dur !== 'number' || intro.dur <= 0) {
    console.error('FAIL: intro['+idx+'] invalid dur');
    process.exit(1);
  }
  if (typeof intro.draw !== 'function') {
    console.error('FAIL: intro['+idx+'] missing draw');
    process.exit(1);
  }
}

// Step 2: draw each intro in 2D mode and verify last frame shows all pieces at full scale
var pieces = makePieces();
for (var i = 0; i < INTROS.length; i++) {
  var intro = INTROS[i];
  var {env: env2, ctx: ctx2, pCalls: p2, bCalls: b2} = makeEnv(pieces, false);
  var kEnd = 0.99;
  try {
    intro.draw(ctx2, kEnd, env2);
  } catch (e) {
    console.error('FAIL: ' + intro.id + ' draw threw: ' + e.message);
    process.exit(1);
  }
  // Check that every piece was drawn
  var pieceCalls = p2.filter(function(c){ return c.f === 'piece'; });
  if (pieceCalls.length !== pieces.length) {
    console.error('FAIL: ' + intro.id + ' at k=' + kEnd + ' drew ' + pieceCalls.length + ' pieces, expected ' + pieces.length);
    process.exit(1);
  }
  // Check all at full scale (sc should be >= 0.99 to count as full)
  for (var j = 0; j < pieceCalls.length; j++) {
    if (pieceCalls[j].a[3] < 0.99) {
      console.error('FAIL: ' + intro.id + ' piece at (' + pieceCalls[j].a[1] + ',' + pieceCalls[j].a[2] + ') scale=' + pieceCalls[j].a[3] + ' at k=' + kEnd);
      process.exit(1);
    }
  }
  // 2D should call env.board
  if (b2.length === 0) {
    console.error('FAIL: ' + intro.id + ' did not call env.board in 2D mode');
    process.exit(1);
  }
}

// Step 3: draw each intro in 3D mode and verify NO pieces or board
for (var i = 0; i < INTROS.length; i++) {
  var intro = INTROS[i];
  var {env: env3, ctx: ctx3, pCalls: p3, bCalls: b3} = makeEnv(pieces, true);
  var kEnd = 0.99;
  try {
    intro.draw(ctx3, kEnd, env3);
  } catch (e) {
    console.error('FAIL: ' + intro.id + ' 3D draw threw: ' + e.message);
    process.exit(1);
  }
  var pieceCalls3 = p3.filter(function(c){ return c.f === 'piece'; });
  if (pieceCalls3.length > 0) {
    console.error('FAIL: ' + intro.id + ' 3D: called env.piece (' + pieceCalls3.length + ' times)');
    process.exit(1);
  }
  if (b3.length > 0) {
    console.error('FAIL: ' + intro.id + ' 3D: called env.board');
    process.exit(1);
  }
}

console.log('ok');
