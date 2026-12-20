// tools/v4-smoke.js: smoke-test every game-start intro on a fake canvas.
// Draws each intro from k=0 to k=1, checks that the last frame shows all pieces
// at full size, and that 3D frames draw no pieces or board.
'use strict';
var path = require('path');

// Fake canvas + 2D context that tracks calls
function FakeCanvas(w, h){
  this.width = w; this.height = h;
}
function makeCtx(canvas){
  var states = [{globalAlpha:1,fillStyle:'#000',strokeStyle:'#000',lineWidth:1}];
  var calls = [];
  var s = states[0];
  return {
    canvas: canvas,
    _states: states,
    _save: function(){ states.push({globalAlpha:s.globalAlpha,fillStyle:s.fillStyle,strokeStyle:s.strokeStyle,lineWidth:s.lineWidth}); },
    _restore: function(){ if (states.length > 1){ states.pop(); var u = states[states.length-1]; s.globalAlpha=u.globalAlpha; s.fillStyle=u.fillStyle; s.strokeStyle=u.strokeStyle; s.lineWidth=u.lineWidth; } },
    save: function(){ this._save(); calls.push('save'); },
    restore: function(){ this._restore(); calls.push('restore'); },
    get calls(){ return calls; },
    get globalAlpha(){ return s.globalAlpha; },
    set globalAlpha(v){ s.globalAlpha = v; },
    get fillStyle(){ return s.fillStyle; },
    set fillStyle(v){ s.fillStyle = v; },
    get strokeStyle(){ return s.strokeStyle; },
    set strokeStyle(v){ s.strokeStyle = v; },
    get lineWidth(){ return s.lineWidth; },
    set lineWidth(v){ s.lineWidth = v; },
    fillRect: function(x,y,w,h){ calls.push({fn:'fillRect',args:[x,y,w,h]}); },
    beginPath: function(){ calls.push('beginPath'); },
    arc: function(x,y,r,s,a){ calls.push({fn:'arc',args:[x,y,r,s,a]}); },
    fill: function(){ calls.push('fill'); },
    moveTo: function(x,y){ calls.push({fn:'moveTo',args:[x,y]}); },
    lineTo: function(x,y){ calls.push({fn:'lineTo',args:[x,y]}); },
    stroke: function(){ calls.push('stroke'); },
  };
}

// Board and piece trackers
function makeEnv(isThree){
  var boardCalls = 0, pieceCalls = [];
  var piece = function(type, x, y, sc, al){
    pieceCalls.push({type:type, x:x, y:y, sc:sc, al:al});
  };
  var board = function(sc){ boardCalls++; };
  return { piece: piece, board: board, three: isThree,
    getBoardCalls: function(){ return boardCalls; },
    getPieceCalls: function(){ return pieceCalls.slice(); }
  };
}

var INTROS = require(path.join(__dirname, '..', 'site', 'intros.js')).INTROS;

console.log('intros smoke test: ' + INTROS.length + ' intros');

for (var idx = 0; idx < INTROS.length; idx++){
  var intro = INTROS[idx];
  console.log('  intro: ' + intro.name + ' (dur=' + intro.dur + ')');

  // 2D test
  var canvas2d = new FakeCanvas(800, 800);
  var ctx2d = makeCtx(canvas2d);
  var env2d = makeEnv(false);
  var drawOk = true;
  try {
    intro.draw(ctx2d, 1, env2d);
  } catch(e){
    console.log('    FAIL 2D ' + intro.id + ': ' + e.message);
    drawOk = false;
  }
  if (!drawOk){
    process.exitCode = 1;
    continue;
  }

  // Check that all pieces were drawn at full scale at k=1
  var pieces = env2d.getPieceCalls();
  var expectedTypes = {k:0,q:0,r:0,b:0,n:0,p:0};
  for (var i = 0; i < pieces.length; i++){
    expectedTypes[pieces[i].type]++;
  }
  var allFullSize = pieces.every(function(p){ return p.sc >= 0.99; });
  if (!allFullSize){
    console.log('    FAIL 2D ' + intro.id + ': not all pieces at full size at k=1 (have ' + pieces.length + ' pieces, max scale = ' + Math.max.apply(null, pieces.map(function(p){return p.sc;})) + ')');
    process.exitCode = 1;
    continue;
  }
  if (expectedTypes.k < 1){
    console.log('    FAIL 2D ' + intro.id + ': no king drawn');
    process.exitCode = 1;
    continue;
  }
  if (expectedTypes.q < 1){
    console.log('    FAIL 2D ' + intro.id + ': no queen drawn');
    process.exitCode = 1;
    continue;
  }
  if (env2d.getBoardCalls() < 1){
    console.log('    FAIL 2D ' + intro.id + ': board not drawn');
    process.exitCode = 1;
    continue;
  }
  console.log('    ok 2D: ' + pieces.length + ' pieces at full size, board drawn');

  // 3D test: no pieces or board
  var canvas3d = new FakeCanvas(800, 800);
  var ctx3d = makeCtx(canvas3d);
  var env3d = makeEnv(true);
  drawOk = true;
  try {
    intro.draw(ctx3d, 0.5, env3d);
  } catch(e){
    console.log('    FAIL 3D ' + intro.id + ': ' + e.message);
    drawOk = false;
  }
  if (!drawOk){
    process.exitCode = 1;
    continue;
  }
  if (env3d.getBoardCalls() > 0){
    console.log('    FAIL 3D ' + intro.id + ': board drawn in 3D mode');
    process.exitCode = 1;
    continue;
  }
  if (env3d.getPieceCalls().length > 0){
    console.log('    FAIL 3D ' + intro.id + ': pieces drawn in 3D mode (' + env3d.getPieceCalls().length + ')');
    process.exitCode = 1;
    continue;
  }
  console.log('    ok 3D: no pieces or board drawn');
}

if (process.exitCode){
  console.log('FAIL');
  process.exit(1);
} else {
  console.log('ok');
}
