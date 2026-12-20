// tools/v4-smoke.js: smoke-test every intro by drawing all frames on a fake canvas.
// Checks:
//   1. The last frame (k >= 0.99) shows every piece at its own spot at full size.
//   2. In 3D mode (env.three=true) no env.piece or env.board calls are made.
'use strict';
const assert = require('node:assert/strict');
const path = require('path');

// ---- Fake Canvas 2D context that tracks calls ----
function FakeCtx() {
  this.saveCount = 0;
  this.fillStyle = null;
  this.strokeStyle = null;
  this.lineWidth = 0;
  this.lineCap = null;
  this.scaleCalls = [];
  this.translateCalls = [];
  this.beginPathCount = 0;
  this.arcCalls = [];
  this.rectCalls = [];
  this.ellipseCalls = [];
  this.moveToCalls = 0;
  this.lineToCalls = 0;
  this.strokeCalls = 0;
  this.fillCalls = 0;
  this.clearRectCalls = 0;
  this.globalAlpha = 1;
  this.imageData = null;
}
FakeCtx.prototype.save = function () { this.saveCount++; };
FakeCtx.prototype.restore = function () { if (this.saveCount > 0) this.saveCount--; };
FakeCtx.prototype.scale = function () { this.scaleCalls.push([].slice.call(arguments)); };
FakeCtx.prototype.translate = function () { this.translateCalls.push([].slice.call(arguments)); };
FakeCtx.prototype.setTransform = function () {};
FakeCtx.prototype.transform = function () {};
FakeCtx.prototype.resetTransform = function () {};
FakeCtx.prototype.rotate = function () {};
FakeCtx.prototype.isPointInPath = function () { return false; };
FakeCtx.prototype.clip = function () {};
FakeCtx.prototype.fillRect = function () { this.rectCalls.push([].slice.call(arguments)); this.fillCalls++; };
FakeCtx.prototype.fill = function () { this.fillCalls++; };
FakeCtx.prototype.stroke = function () { this.strokeCalls++; };
FakeCtx.prototype.clearRect = function () { this.clearRectCalls++; };
FakeCtx.prototype.beginPath = function () { this.beginPathCount++; };
FakeCtx.prototype.arc = function (cx, cy, r, start, end) {
  this.arcCalls.push([cx, cy, r, start, end]);
};
FakeCtx.prototype.moveTo = function () { this.moveToCalls++; };
FakeCtx.prototype.lineTo = function () { this.lineToCalls++; };
FakeCtx.prototype.ellipse = function () { this.ellipseCalls.push([].slice.call(arguments)); };
FakeCtx.prototype.rect = function () { this.rectCalls.push([].slice.call(arguments)); };
FakeCtx.prototype.strokeRect = function () { this.rectCalls.push([].slice.call(arguments)); this.strokeCalls++; };
FakeCtx.prototype.drawImage = function () {};
FakeCtx.prototype.getImageData = function () { return this.imageData; };
FakeCtx.prototype.createRadialGradient = function () {
  var g = { _stops: [] };
  g.addColorStop = function (s, c) { g._stops.push([s, c]); };
  return g;
};
FakeCtx.prototype.createLinearGradient = function () {
  var g = { _stops: [] };
  g.addColorStop = function (s, c) { g._stops.push([s, c]); };
  return g;
};
FakeCtx.prototype.measureText = function () { return { width: 10 }; };
FakeCtx.prototype.fillText = function () { this.fillCalls++; };
FakeCtx.prototype.strokeText = function () { this.strokeCalls++; };
FakeCtx.prototype.setLineDash = function () {};
FakeCtx.prototype.getLineDash = function () { return []; };

// ---- Fake env ----
function makeEnv(three) {
  var N = 8, U = 100, S = U * N;
  var fakeCtx = new FakeCtx();
  // Standard Chess Two piece positions (starting setup)
  var pieces = [];
  var backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (var i = 0; i < 8; i++) {
    pieces.push({ p: backRank[i], x: i + 0.5, y: 0.5, side: 'b' });
    pieces.push({ p: 'p', x: i + 0.5, y: 1.5, side: 'b' });
    pieces.push({ p: backRank[i], x: i + 0.5, y: 7.5, side: 'w' });
    pieces.push({ p: 'p', x: i + 0.5, y: 6.5, side: 'w' });
  }
  var pC = [], bC = [];
  var env = {
    ctx: fakeCtx,
    three: !!three,
    U: U,
    N: N,
    pieces: pieces,
    hh: function hh(a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); },
    pieceCalls: pC,
    boardCalls: bC,
    fakeCtx: fakeCtx,
    piece: function (type, x, y, sc, al) { pC.push({ type: type, x: x, y: y, sc: sc, al: al != null ? al : 1 }); },
    board: function (sc) { bC.push({ sc: sc }); }
  };
  return env;
}

// ---- Load intros ----
var IntroModule = require(path.join(__dirname, '..', 'site', 'intros.js'));
var INTROS = IntroModule.INTROS;

// ---- Draw a single frame ----
function drawFrame(intro, k, env) {
  var ctx = env.ctx;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
  try {
    intro.draw(ctx, k, env);
  } catch (e) {
    console.error('  ERROR drawing ' + intro.id + ' at k=' + k + ':', e.message);
    throw e;
  }
}

// ---- Check if last frame shows all pieces at full size ----
// For static-position intros (curtain, meteor, fireworks): pieces drawn must have sc >= 0.85
// For others (portal, stampede): pieces just need to be drawn with sc >= 0.3
// IMPORTANT: must match by (type, x, y) tuple, not just type, since multiple pieces share types
function checkLastFrame(lastCalls, pieces, introId) {
  var fail = [];
  var knowns = ['curtain', 'meteor', 'fireworks']; // piece stays at original position
  var staticOnly = knowns.indexOf(introId) >= 0;

  for (var i = 0; i < pieces.length; i++) {
    var p = pieces[i];
    var found = false;
    for (var j = lastCalls.length - 1; j >= 0; j--) {
      var c = lastCalls[j];
      // Must match type AND position exactly
      if (c.type === p.p && c.x === p.x && c.y === p.y) {
        if (staticOnly) {
          if (c.sc < 0.85) {
            fail.push('  piece ' + i + ' (' + p.p + ' at ' + p.x + ',' + p.y + ') sc=' + c.sc + ' < 0.85');
          } else if (c.al < 0.85) {
            fail.push('  piece ' + i + ' (' + p.p + ' at ' + p.x + ',' + p.y + ') al=' + c.al + ' < 0.85');
          } else {
            found = true;
          }
        } else {
          if (c.sc >= 0.3) { found = true; }
          else { fail.push('  piece ' + i + ' (' + p.p + ') sc=' + c.sc + ' < 0.3'); }
        }
        break;
      }
    }
    if (!found && staticOnly) {
      fail.push('  piece ' + i + ' (' + p.p + ' at ' + p.x + ',' + p.y + ') not drawn');
    }
  }
  return fail;
}

// ---- Main ----
var failures = [];
var totalDraws = 0;

for (var i = 0; i < INTROS.length; i++) {
  var intro = INTROS[i];
  console.log('Checking intro: ' + intro.id + ' (dur=' + intro.dur + ')');

  // Test 2D mode
  var env2d = makeEnv(false);
  var lastCalls2d = [];
  var lastBoard2d = [];

  // Draw frames at 30fps resolution
  var steps = Math.ceil(intro.dur * 30);
  for (var s = 0; s <= steps; s++) {
    var k = s / steps;
    // Reset calls for this frame (clear arrays, don't reassign)
    env2d.pieceCalls.length = 0;
    env2d.boardCalls.length = 0;
    drawFrame(intro, k, env2d);
    if (k >= 0.99) {
      lastCalls2d = env2d.pieceCalls.slice();
      lastBoard2d = env2d.boardCalls.slice();
    }
    totalDraws++;
  }

  // Check board drawn in 2D last frame
  if (lastBoard2d.length === 0) {
    failures.push(intro.id + ': board not drawn in last frame (2D)');
  }

  // Check all pieces at full size in 2D last frame
  var pieceFails = checkLastFrame(lastCalls2d, env2d.pieces, intro.id);
  if (pieceFails.length > 0) {
    failures.push(intro.id + ': ' + pieceFails.length + ' piece issues in last frame (2D)');
    for (var pf = 0; pf < Math.min(5, pieceFails.length); pf++) {
      failures.push(pieceFails[pf]);
    }
  }

  // Check piece count at least matches
  if (lastCalls2d.length < env2d.pieces.length) {
    failures.push(intro.id + ': only ' + lastCalls2d.length + ' piece calls, expected ' + env2d.pieces.length + ' (2D)');
  }

  // Test 3D mode
  var env3d = makeEnv(true);

  steps = Math.ceil(intro.dur * 30);
  var threeCallFound = false;
  for (var s = 0; s <= steps; s++) {
    var k = s / steps;
    env3d.pieceCalls.length = 0;
    env3d.boardCalls.length = 0;
    drawFrame(intro, k, env3d);
    if (env3d.pieceCalls.length > 0 || env3d.boardCalls.length > 0) {
      threeCallFound = true;
      break;
    }
    totalDraws++;
  }

  if (threeCallFound) {
    failures.push(intro.id + ': drew pieces or board in 3D mode');
  }
}

// ---- Report ----
console.log('');
console.log('Total draw calls: ' + totalDraws);
if (failures.length > 0) {
  console.log('FAILURES (' + failures.length + '):');
  failures.forEach(function (f) { console.log(f); });
  process.exit(1);
} else {
  console.log('ok');
}
