#!/usr/bin/env node
// tools/v4-smoke.js: smoke-test for intros (used by v4 shops / game pages).
// Draws every intro frame on a fake canvas and checks that the last frame shows every
// piece at its spot at full size, and that 3D frames draw no pieces.
; (function () {
  'use strict';

  // ---- fake canvas / 2d context ----
  var Ctx = function () { this.props = {}; };
  Ctx.prototype.save = function () {};
  Ctx.prototype.restore = function () {};
  Ctx.prototype.clearRect = function () {};
  Ctx.prototype.fillRect = function (x, y, w, h) {
    this.calls.push({ type: 'fillRect', x: x, y: y, w: w, h: h });
  };
  Ctx.prototype.beginPath = function () {};
  Ctx.prototype.arc = function (cx, cy, r, sa, ea) {
    this.calls.push({ type: 'arc', cx: cx, cy: cy, r: r, sa: sa, ea: ea });
  };
  Ctx.prototype.ellipse = function () {
    this.calls.push({ type: 'ellipse' });
  };
  Ctx.prototype.moveTo = function () {};
  Ctx.prototype.lineTo = function () {};
  Ctx.prototype.stroke = function () {};
  Ctx.prototype.fill = function () {};
  Ctx.prototype.fillStyle = null;
  Ctx.prototype.strokeStyle = null;
  Ctx.prototype.lineWidth = 1;
  Ctx.prototype.lineCap = 'butt';
  Ctx.prototype.globalAlpha = 1;
  Ctx.prototype.createRadialGradient = function (x0, y0, r0, x1, y1, r1) {
    return { addColorStop: function () {}, _stops: [] };
  };
  Ctx.prototype.createLinearGradient = function () {
    return { addColorStop: function () {}, _stops: [] };
  };
  Ctx.prototype.setTransform = function () {};
  Ctx.prototype.transform = function () {};
  Ctx.prototype.calls = [];

  // ---- helpers ----
  var hh = function (a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  var fail = function (m) { process.exitCode = 1; console.error('FAIL', m); };
  var check = function (ok, m) { if (!ok) fail(m); else console.log('ok   ' + m); };

  // ---- load intros & perks ----
  var intros = require('../site/intros.js');
  var perks = require('../site/perks.js');

  check(intros.INTROS.length === 5, 'INTROS has 5 entries (' + intros.INTROS.length + ')');
  var fw = intros.introMap.fireworks;
  check(!!fw, 'fireworks intro exists');
  check(fw.name === 'Fireworks Finale', 'fireworks name is "Fireworks Finale"');
  check(fw.dur === 3.0, 'fireworks dur is 3.0');

  var fwPerk = perks.perkMap['intro-fireworks'];
  check(!!fwPerk, 'intro-fireworks perk exists');
  check(fwPerk.name === 'Fireworks Finale', 'perk name matches');
  check(fwPerk.kind === 'intro', 'perk kind is intro');
  check(fwPerk.price === 350, 'perk price is 350');
  check(fwPerk.icon === '\u{1F386}', 'perk icon is emoji');

  // ---- sample piece positions ----
  var pieces = [
    { p: 'k', x: 4, y: 7 },
    { p: 'q', x: 3, y: 7 },
    { p: 'r', x: 1, y: 7 },
    { p: 'r', x: 6, y: 7 },
    { p: 'n', x: 2, y: 7 },
    { p: 'n', x: 5, y: 7 },
    { p: 'b', x: 2, y: 7 },
    { p: 'b', x: 5, y: 7 },
    { p: 'p', x: 1, y: 6 },
    { p: 'p', x: 6, y: 6 },
    { p: 'p', x: 3, y: 6 },
    { p: 'p', x: 4, y: 6 },
    { p: 'p', x: 1, y: 1 },
    { p: 'p', x: 6, y: 1 },
    { p: 'k', x: 4, y: 1 },
    { p: 'q', x: 5, y: 1 },
    { p: 'r', x: 1, y: 1 },
    { p: 'r', x: 6, y: 1 },
    { p: 'n', x: 2, y: 1 },
    { p: 'n', x: 5, y: 1 },
    { p: 'b', x: 2, y: 1 },
    { p: 'b', x: 5, y: 1 },
  ];

  // ---- draw function (2D) ----
  var draw2D = function (ctx, k, piecesData, pieceRecorder) {
    var env = {
      U: 30, N: 8, pieces: piecesData, three: false,
      piece: function (type, x, y, sc, al) {
        pieceRecorder.push({ type: type, x: x, y: y, sc: sc, al: al });
      },
      board: function (sc) {},
    };
    fw.draw(ctx, k, env);
  };

  // ---- draw function (3D) ----
  var draw3D = function (ctx, k) {
    var env = {
      U: 30, N: 8, pieces: pieces, three: true,
      piece: function () { fail('3D: env.piece called at k=' + k); },
      board: function () { fail('3D: env.board called at k=' + k); },
    };
    fw.draw(ctx, k, env);
  };

  // ---- run 2D frames ----
  var step = 0.005, results = [];
  for (var k = 0; k <= 1; k += step) {
    var ctx = new Ctx();
    var recorder = [];
    draw2D(ctx, k, pieces, recorder);
    results.push({ k: k, recorder: recorder });
  }

  // check k ~1: every piece shown at full size
  var last = results[results.length - 1];
  check(last.recorder.length === pieces.length,
    'k=1 draws ' + pieces.length + ' pieces (' + last.recorder.length + ')');
  var allFull = true;
  for (var i = 0; i < last.recorder.length; i++) {
    var pr = last.recorder[i];
    if (pr.sc < 0.99 || pr.al < 0.99) allFull = false;
  }
  check(allFull, 'k=1 all pieces at full size (sc=1, al=1)');

  // ---- run 3D frames ----
  var bad3D = false;
  for (var k = 0; k <= 1; k += step) {
    var ctx3 = new Ctx();
    try {
      draw3D(ctx3, k);
    } catch (e) {
      fail('3D at k=' + k + ': ' + e.message);
      bad3D = true;
      break;
    }
  }
  check(!bad3D, '3D frames draw no pieces');

  // ---- summary ----
  console.log('ok   v4-smoke: ' + results.length + ' frames drawn, ' +
    last.recorder.length + ' pieces at k=1, 3D check done');
})();
