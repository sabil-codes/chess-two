#!/usr/bin/env node
// tools/v4-smoke.js: draw every intro on a fake canvas and verify correctness.
// Prints only "ok" lines on success.
'use strict';

var hh = function(a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

var N = 8;
var U = 64;
var S = U * N;

var pieces = [];
var types = ['r','n','b','q','k','b','n','r'];
for (var col = 0; col < 8; col++) {
  pieces.push({p: types[col], x: col + 0.5, y: 7.5, side: 'w'});
  pieces.push({p: 'p', x: col + 0.5, y: 6.5, side: 'w'});
  types = ['r','n','b','q','k','b','n','r'];
}
for (var col = 0; col < 8; col++) {
  pieces.push({p: 'p', x: col + 0.5, y: 1.5, side: 'b'});
  types = ['r','n','b','q','k','b','n','r'];
  pieces.push({p: types[col], x: col + 0.5, y: 0.5, side: 'b'});
}

var intros = require('../site/intros.js');

var PASS = 0;
var fail = function(msg) { console.error('FAIL: ' + msg); process.exitCode = 1; };

function testIntro(id, three) {
  var intro = intros.introMap[id];
  if (!intro) { fail('unknown intro ' + id); return; }

  var boardCalls = [];
  var pieceCalls = [];
  var ctxCalls = 0;

  var mockCtx = {
    beginPath: function() { ctxCalls++; },
    arc: function() { ctxCalls++; },
    fill: function() { ctxCalls++; },
    stroke: function() { ctxCalls++; },
    createRadialGradient: function() {
      return { addColorStop: function() {} };
    },
    createLinearGradient: function() {
      return { addColorStop: function() {} };
    },
    fillRect: function() { ctxCalls++; },
    save: function() {},
    restore: function() {},
    ellipse: function() { ctxCalls++; },
    setLineCap: function() {},
    setLineDash: function() {},
    moveTo: function() { ctxCalls++; },
    lineTo: function() { ctxCalls++; },
    get globalAlpha() { return 1; },
    set globalAlpha(v) {}
  };

  var mockEnv = {
    U: U, N: N, pieces: pieces.slice(),
    board: function(sc) { boardCalls.push(sc); },
    piece: function(t, x, y, sc, al) { pieceCalls.push({t: t, x: x, y: y, sc: sc, al: al}); },
    three: three,
    dino: function() {},
    kits: function() {}
  };

  // draw at k = 0, 0.3, 0.6, 1.0 to make sure it never throws
  var ks = [0, 0.3, 0.6, 1.0];
  for (var ki = 0; ki < ks.length; ki++) {
    intro.draw(mockCtx, ks[ki], mockEnv);
  }

  // For the last frame check, collect calls from the k=1 draw only
  // Clear and replay the final frame
  boardCalls = [];
  pieceCalls = [];
  ctxCalls = 0;
  intro.draw(mockCtx, 1.0, mockEnv);

  if (three) {
    if (boardCalls.length > 0) {
      fail(id + ' 3D drew board (' + boardCalls.length + ' calls)');
    }
    if (pieceCalls.length > 0) {
      fail(id + ' 3D drew ' + pieceCalls.length + ' pieces');
    }

  } else {
    // Non-3D: board should have been called
    if (boardCalls.length === 0) {
      fail(id + ' 2D drew no board');
    }
    // Board at k=1 should be at scale 1
    var boardLast = boardCalls[boardCalls.length - 1];
    if (boardLast < 0.99) {
      fail(id + ' 2D board scale at k=1 is ' + boardLast + ' (expected >= 0.99)');
    }
    // Pieces should have been drawn
    if (pieceCalls.length === 0) {
      fail(id + ' 2D drew no pieces');
    }
    // All pieces should be at full scale at k=1
    for (var pc = 0; pc < pieceCalls.length; pc++) {
      if (pieceCalls[pc].sc < 0.99) {
        fail(id + ' piece ' + pc + ' scale is ' + pieceCalls[pc].sc + ' (expected 1)');
      }
      if (pieceCalls[pc].al < 0.99) {
        fail(id + ' piece ' + pc + ' alpha is ' + pieceCalls[pc].al + ' (expected 1)');
      }
    }
  }
}

// Test every intro in 2D and 3D
var ids = intros.INTROS.map(function(v) { return v.id; });
for (var i = 0; i < ids.length; i++) {
  testIntro(ids[i], false);
  testIntro(ids[i], true);
}

if (PASS === 0 && !process.exitCode) {
  console.log('ok v4-smoke');
}
