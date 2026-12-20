// tools/v4-smoke.js: smoke test for intros (site/intros.js) and their perks (site/perks.js).
// Draws every intro frame on a fake canvas and checks that the last frame shows every piece at its
// spot at full size, and that the 3D frames draw no pieces.
'use strict';

var INTROS = require('../site/intros.js').INTROS;
var PERKS = require('../site/perks.js').PERKS;

var PW = [
  {t:'k',x:3.5,y:7.5},{t:'q',x:3.5,y:6.5},
  {t:'r',x:0.5,y:7.5},{t:'r',x:7.5,y:7.5},
  {t:'b',x:2.5,y:7.5},{t:'b',x:5.5,y:7.5},
  {t:'n',x:1.5,y:7.5},{t:'n',x:6.5,y:7.5},
  {t:'p',x:0.5,y:6.5},{t:'p',x:1.5,y:6.5},{t:'p',x:2.5,y:6.5},{t:'p',x:3.5,y:6.5},
  {t:'p',x:4.5,y:6.5},{t:'p',x:5.5,y:6.5},{t:'p',x:6.5,y:6.5},{t:'p',x:7.5,y:6.5}
];

function mkCtx(pc, bc) {
  pc = pc || []; bc = bc || [];
  var o = {
    canvas: {width:1280, height:900},
    save: function(){}, restore: function(){},
    translate: function(){}, rotate: function(){}, scale: function(){},
    beginPath: function(){}, closePath: function(){},
    moveTo: function(){}, lineTo: function(){},
    arc: function(x,y,r,s,e){},
    fillRect: function(){}, strokeRect: function(){},
    fillText: function(){}, strokeText: function(){},
    clearRect: function(){},
    fill: function(){}, stroke: function(){},
    drawImage: function(){}, drawImageN: function(){},
    isPointInPath: function(){return false;}, isPointInStroke: function(){return false;},
    clip: function(){},
    createLinearGradient: function(){return {addColorStop:function(){}};},
    createRadialGradient: function(){return {addColorStop:function(){}};},
    createPattern: function(){return null;},
    measureText: function(){return {width:0};},
    setTransform: function(){}, transform: function(){}, resetTransform: function(){},
    setImageSmoothing: function(){},
    get getImageSmoothingEnabled(){ return true; }, set setImageSmoothingEnabled(v){},
    set fillStyle(v){},
    get fillStyle(){ return '#000'; },
    set strokeStyle(v){},
    get strokeStyle(){ return '#000'; },
    set globalAlpha(v){},
    get globalAlpha(){ return 1; },
    set lineWidth(v){},
    get lineWidth(){ return 1; },
    set font(v){},
    get font(){ return '12px sans-serif'; },
    set textAlign(v){},
    get textAlign(){ return 'start'; },
    set textBaseline(v){},
    get textBaseline(){ return 'alphabetic'; },
    set shadowColor(v){},
    get shadowColor(){ return 'rgba(0,0,0,0)'; },
    set shadowBlur(v){},
    get shadowBlur(){ return 0; },
    set shadowOffsetX(v){},
    get shadowOffsetX(){ return 0; },
    set shadowOffsetY(v){},
    get shadowOffsetY(){ return 0; },
    set lineCap(v){},
    get lineCap(){ return 'butt'; },
    set lineJoin(v){},
    get lineJoin(){ return 'miter'; },
    set miterLimit(v){},
    get miterLimit(){ return 10; },
    arcN: function(x,y,r,s,e,cw){
      bc.push({fn:'arc',args:[x,y,r,s,e,cw]});
      if(r===1 && !cw) bc.push({fn:'boardArc',args:[x,y,r,s,e,cw]});
    }
  };
  o.pieceCalls = pc; o.boardCalls = bc;
  return o;
}

function run() {
  var fail = false, msg = '';

  // === 2D: every intro, k = 1 → all pieces at full size ===
  for(var idx = 0; idx < INTROS.length; idx++){
    var intro = INTROS[idx];
    var pc = [], bc = [];
    var ctx = mkCtx(pc, bc);
    var env = {
      piece: function(type,x,y,sc,al){
        pc.push({fn:'piece',args:[type,x,y,sc,al]});
      },
      board: function(s){
        bc.push({fn:'board',args:[s]});
      },
      three: false,
      W: 1280, H: 900
    };
    var k = 1;
    intro.draw(ctx, k, env);
    // check board was drawn
    var hasBoard = false;
    for(var i=0; i<bc.length; i++) if(bc[i].fn==='board') { hasBoard=true; break; }
    if(!hasBoard){
      fail = true; msg = intro.id + ' at k=1 did not draw the board';
      console.log('FAIL ' + msg); return;
    }
    // check all pieces at full scale
    for(var j=0; j<PW.length; j++){
      var pw = PW[j], found = false;
      for(var l=0; l<pc.length; l++){
        var p = pc[l];
        if(p.fn==='piece' && p.args[0]===pw.t
            && p.args[1]===pw.x && p.args[2]===pw.y
            && p.args[3]===1 && p.args[4]===1){
          found = true; break;
        }
      }
      if(!found){
        fail = true; msg = intro.id + ': piece '+pw.t+' at ('+pw.x+','+pw.y+') not at full scale at k=1';
        console.log('FAIL ' + msg); return;
      }
    }
  }
  console.log('ok 2D intros: all pieces at full size at k=1');

  // === 3D: every intro, k = 1 → no pieces or board ===
  for(var idx2 = 0; idx2 < INTROS.length; idx2++){
    var intro2 = INTROS[idx2];
    var pc2 = [], bc2 = [];
    var ctx2 = mkCtx(pc2, bc2);
    var env2 = {
      piece: function(type,x,y,sc,al){
        pc2.push({fn:'piece',args:[type,x,y,sc,al]});
      },
      board: function(s){
        bc2.push({fn:'board',args:[s]});
      },
      three: true,
      W: 1280, H: 900
    };
    var k2 = 1;
    intro2.draw(ctx2, k2, env2);
    var hasPiece = false, hasBoard2 = false;
    for(var m=0; m<pc2.length; m++) if(pc2[m].fn==='piece') hasPiece=true;
    for(var n=0; n<bc2.length; n++) if(bc2[n].fn==='board') hasBoard2=true;
    if(hasPiece){
      fail = true; msg = intro2.id + ' 3D k=1: drew a piece';
      console.log('FAIL ' + msg); return;
    }
    if(hasBoard2){
      fail = true; msg = intro2.id + ' 3D k=1: drew the board';
      console.log('FAIL ' + msg); return;
    }
  }
  console.log('ok 3D intros: no pieces or board drawn');

  // === Perk ===
  var fw = null;
  for(var i3=0; i3<PERKS.length; i3++){
    if(PERKS[i3].id==='intro-fireworks'){ fw = PERKS[i3]; break; }
  }
  if(!fw){
    fail = true; msg = 'perk intro-fireworks not found';
    console.log('FAIL ' + msg); return;
  }
  if(fw.kind!=='intro'){
    fail = true; msg = 'perk intro-fireworks kind is '+fw.kind;
    console.log('FAIL ' + msg); return;
  }
  if(fw.name!=='Fireworks Finale'){
    fail = true; msg = 'perk name is '+fw.name;
    console.log('FAIL ' + msg); return;
  }
  if(fw.price!==350){
    fail = true; msg = 'perk price is '+fw.price;
    console.log('FAIL ' + msg); return;
  }

  // === Intro registration ===
  var fwIntro = null;
  for(var i4=0; i4<INTROS.length; i4++){
    if(INTROS[i4].id==='fireworks'){ fwIntro = INTROS[i4]; break; }
  }
  if(!fwIntro){
    fail = true; msg = 'intro fireworks not found in INTROS';
    console.log('FAIL ' + msg); return;
  }
  if(fwIntro.dur!==3.0){
    fail = true; msg = 'intro dur is '+fwIntro.dur;
    console.log('FAIL ' + msg); return;
  }

  if(fail) process.exit(1);
  console.log('ok  perk intro-fireworks: name, price, kind');
  console.log('ok  intros: 2D and 3D checks pass');
}

run();
