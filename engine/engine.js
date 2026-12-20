// Squareless Chess rules engine: the one copy of the game's rules, shared by the game page and the server.
//
// No DOM, no canvas, no sound, no timers. Everything the screen needs (sounds, particle bursts, the
// game-over overlay) goes out through hooks, so the same code runs headless in Node.
//
// Browser: <script src="../engine/engine.js"></script> then window.ChessTwoEngine.
// Node:    const E = require('./engine/engine.js');
//
// One game = one createGame() instance. Its state objects (pieces, energy, clock, captured, st) are
// created once and only ever mutated in place, so callers can keep references to them.
//
// Determinism: given the same params, the same seed and the same inputs at the same ticks, stepping
// with update(TICK) gives the same game in both modes. Only AI decisions use Math.random(), and the AI
// lives outside the engine. Variable-dt stepping (the local game page) is fine but not replayable.
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChessTwoEngine = api;
})(typeof self !== 'undefined' ? self : this, function (){
"use strict";

// ================= TUNABLE PARAMETERS =================
const SCHEMA = [
  {g:'Turns and clock', only:'turns'},
  {k:'clockMin', l:'Clock per side', min:.5, max:30, step:.5, def:5, u:' min', next:true},
  {k:'increment', l:'Increment per turn', min:0, max:30, step:1, def:3, u:' s'},
  {k:'launchesPerTurn', l:'Launches per turn', min:1, max:3, step:1, def:1, h:'Each piece can launch once per turn.'},
  {k:'recoveryTurns', l:'Rest after launching', min:0, max:3, step:1, def:0, u:' turns', h:'A piece that launched sits out this many of your following turns.'},

  {g:'Real-time energy', only:'realtime'},
  {k:'energyMax', l:'Energy cap', min:3, max:20, step:.5, def:10},
  {k:'energyRegen', l:'Energy per second', min:.1, max:3, step:.05, def:.85},
  {k:'energyStart', l:'Starting energy', min:0, max:20, step:.5, def:4, next:true},
  {k:'cooldown', l:'Recovery after landing', min:0, max:5, step:.1, def:1.6, u:' s'},
  {k:'distCost', l:'Cost per square travelled', min:0, max:1, step:.05, def:.25},
  {k:'costP', l:'Pawn launch cost', min:0, max:8, step:.25, def:1},
  {k:'costN', l:'Knight launch cost', min:0, max:8, step:.25, def:2.5},
  {k:'costB', l:'Bishop launch cost', min:0, max:8, step:.25, def:2.5},
  {k:'costR', l:'Rook launch cost', min:0, max:8, step:.25, def:3},
  {k:'costQ', l:'Queen launch cost', min:0, max:8, step:.25, def:4},
  {k:'costK', l:'King launch cost', min:0, max:8, step:.25, def:1.5},
  {k:'suddenDeath', l:'Sudden death starts after', min:0, max:600, step:15, def:120, u:' s', h:'From then on, energy refills faster every second. 0 turns it off.'},
  {k:'headOn', l:'Head-on collision', type:'select', opts:[['second','The one launched second is lost; the first stops where it is'],['both','Both pieces are lost'],['stop','Both pieces stop']], def:'second', h:'When two enemy pieces hit each other while both are moving.'},
  {k:'captureRefund', l:'Energy refund when you lose a piece', min:0, max:10, step:.5, def:4, h:'Lets you strike back right away.'},

  {k:'checkTime', l:'Check: time to escape', min:0, max:10, step:.5, def:5, u:' s', h:'When your king is in check, time slows and you get this long to get it out of danger, or the attacker takes it. 0 turns it off.'},
  {k:'checkSlow', l:'Check: slow motion', min:.1, max:1, step:.05, def:.3, u:'×', h:'How fast pieces move while someone is escaping check.'},
  {k:'qteTime', l:'En passant reaction window', min:0, max:4, step:.1, def:1.6, u:' s', h:'When an enemy pawn double-pushes past your pawn, you get this long to click your pawn and take it en passant. 0 turns it off.'},

  {g:'Hitboxes and movement'},
  {k:'flickMax', l:'Fast flick: top speed', min:1, max:3, step:.1, def:2, u:'×', h:'Drag quickly and let go to launch faster than normal, up to this many times the launch speed. 1 turns it off.'},
  {k:'flickCost', l:'Fast flick: extra energy at top speed', min:0, max:6, step:.25, def:2.5, h:'Real-time only. A flick at half the boost costs half of this.'},
  {k:'radius', l:'Hitbox radius', min:.2, max:.48, step:.01, def:.45, u:' sq', h:'At 0.5, pieces one square apart are touching.'},
  {k:'captureLine', l:'Glancing hits don\u2019t capture', min:.3, max:1, step:.05, def:.6, u:'×', h:'A moving piece only captures what is roughly in its path: the target\u2019s centre must be within this share of a full touch from the line. A glancing touch just stops it. 1: any touch captures.'},
  {k:'turnsEvents', l:'Turn-based: check timer and en passant window', type:'bool', def:false, h:'Off: turn-based games have no check countdown, no slow motion and no en passant quick time event, like ordinary chess. On: the real-time check and en passant events happen in turn-based games too.'},
  {k:'landCapture', l:'Sliders capture only by landing', type:'bool', def:true, h:'Bishops, rooks and queens take a piece only when aimed onto it. Aimed short, they stop pressed against it and take nothing. A shot aimed into the gap beside a piece they only brush stops at the nearest open spot.'},
  {k:'passBy', l:'Pieces slide past what they only brush', type:'bool', def:true, h:'A moving piece ignores pieces that only brush its side (see Glancing hits) and slides on past them. Captures fly straight from piece to piece, so if one piece can take another, the other can take it back the same way.'},
  {k:'slimHitbox', l:'Bishop and queen hitbox', min:.6, max:1, step:.02, def:1, u:'×', h:'Shrinks bishops and queens relative to other pieces so they glide through gaps more easily. At 1 every piece is the same size, keeping cover and captures symmetric.'},
  {k:'speed', l:'Launch speed', min:2, max:16, step:.5, def:6.5, u:' sq/s'},
  {k:'aimSpread', l:'Aim spread', min:0, max:45, step:1, def:0, u:'°', h:'How far off its chess line a piece may be aimed. 0 keeps lines strict.'},
  {k:'sliderRange', l:'Rook, bishop and queen range', min:1, max:12, step:.5, def:12, u:' sq'},
  {k:'slideUntilHit', l:'Rooks, bishops and queens always launch at full range', type:'bool', def:false},
  {k:'wallBounces', l:'Wall bounces', min:0, max:3, step:1, def:0, h:'With bounces on, drag to the board edge (or past it) for longer launches.'},
  {k:'kingRange', l:'King range', min:.6, max:3, step:.05, def:1.5, u:' sq'},
  {k:'kingFreeAim', l:'King aims at any angle', type:'bool', def:true, h:'Off: eight directions, like the queen. Ignored while King steps one square is on.'},
  {k:'kingStep', l:'King steps one square', type:'bool', def:true, h:'The king moves exactly one square in one of the eight chess directions, as in ordinary chess (it may end a little early against the edge or a neighbour, but never moves a sliver). It still takes any enemy whose centre is within King range, at any angle. Off: it slides any distance up to King range.'},
  {k:'kingTouch', l:'Kings can\u2019t hide between attack lines', type:'bool', def:true, h:'An attack hits a king whose centre is within 0.6 of a square of its line (other pieces: see Glancing hits). A king on the square next to a line is safe, as in chess, but it can\u2019t slip into the thin gap between two lines.'},
  {k:'centreReach', l:'Pieces take only what their range reaches', type:'bool', def:true, h:'A capture lands on the victim\u2019s spot, so the victim\u2019s centre must be within the piece\u2019s range (king, pawn strike, short sliders). Off: a touch at the end of the range is enough, so a king takes from two squares away.'},
  {k:'instantMate', l:'Checkmate ends the game at once', type:'bool', def:true, h:'Real-time: when a king is in check and no launch at all could save it, the game ends straight away instead of running out the check countdown. Turn-based games always end at checkmate.'},
  {k:'knightStaysOn', l:'Knight jumps must land on the board', type:'bool', def:true, h:'Off: a jump past the edge lands against the edge.'},
  {k:'knightPicks', l:'A knight takes only the piece you aim at', type:'bool', def:true, h:'When its landing spot touches several enemies, it takes the one nearest where you aimed and pushes the others aside. Off: it takes them all.'},
  {k:'knightFlies', l:'Knights fly over pieces', type:'bool', def:true, h:'Off: knights slide along the L diagonal and can be blocked.'},
  {k:'pawnFirstPush', l:'Pawn first push', min:.5, max:3, step:.05, def:2.05, u:' sq'},
  {k:'pawnPush', l:'Pawn push', min:.5, max:2.5, step:.05, def:1.05, u:' sq'},
  {k:'pawnStrike', l:'Pawn diagonal strike', min:.6, max:2.5, step:.05, def:1.45, u:' sq'},
  {k:'pawnStrikeAngle', l:'Pawn strike: least angle off straight ahead', min:0, max:44, step:1, def:30, u:'°', h:'A pawn can only strike a piece that sits at least this far to its side. 45 is a pure diagonal.'},
  {k:'pawnStrikeClose', l:'Pawn strike: extra angle up close', min:0, max:14, step:1, def:12, u:'°', h:'Added when the target is touching distance away, fading out by full strike range.'},
  {k:'pawnPushCaptures', l:'Pawns capture when pushing forward', type:'bool', def:false},

  {g:'Collisions'},
  {k:'minMove', l:'Shortest launch', min:.1, max:1, step:.05, def:.1, u:' sq', h:'A launch that takes nothing must move at least this far. Larger values stop pieces from creeping a sliver at a time into a line or out of one.'},
  {k:'noSelfCheck', l:'Moves may not leave your king attacked', type:'bool', def:true, h:'A launch is refused if, once it lands, an enemy piece could take your king.'},
];
const PRESETS = {
  default:{},
  standard:{radius:.34},
  classic:{radius:.3, aimSpread:0, wallBounces:0, kingFreeAim:false, slideUntilHit:false},
  large:{radius:.45},
  giant:{radius:.48},
  loose:{radius:.4, aimSpread:18},
  pinball:{wallBounces:2, aimSpread:8, slideUntilHit:true},
  double:{launchesPerTurn:2, recoveryTurns:1, increment:5},
  blitz:{clockMin:1, increment:1},
};
const DEFAULTS = {timing:'turns'};
for (const s of SCHEMA) if (s.k) DEFAULTS[s.k] = s.def;

// Params from anywhere (saved settings, a network peer, the server's official rules): keep only known
// keys whose type matches the default, clamp numbers to the schema's range.
function cleanParams(src){
  const out = Object.assign({}, DEFAULTS);
  if (!src || typeof src !== 'object') return out;
  if (src.timing === 'turns' || src.timing === 'realtime') out.timing = src.timing;
  for (const s of SCHEMA){
    if (!s.k || !(s.k in src) || typeof src[s.k] !== typeof DEFAULTS[s.k]) continue;
    let v = src[s.k];
    if (typeof v === 'number'){ if (!isFinite(v)) continue; if (s.min !== undefined) v = Math.max(s.min,Math.min(s.max,v)); }
    if (s.type === 'select' && !s.opts.some(o => o[0] === v)) continue;
    out[s.k] = v;
  }
  return out;
}

// ================= constants =================
const N = 8, JUMP_T = .6, TICK = 1/60;
// Pucks are drawn smaller than their hitbox (0.76 of it: 0.34 of a square at the default 0.45), so a piece passing
// pieces on the next squares over never looks like it touches them. Drawing only: the rules use the hitbox.
const PUCK_DRAW = .76;
const VAL = {p:1,n:3,b:3,r:5,q:9,k:40};
const COSTKEY = {p:'costP',n:'costN',b:'costB',r:'costR',q:'costQ',k:'costK'};
const S2 = Math.SQRT1_2;
const ORTHO = [[1,0],[-1,0],[0,1],[0,-1]];
const DIAG = [[S2,S2],[S2,-S2],[-S2,S2],[-S2,-S2]];
const KN = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const KSTEPS = ORTHO.concat(DIAG);
const FLICK_SLOW = 10, FLICK_FAST = 34; // drag speed in squares per second
const other = s => s === 'w' ? 'b' : 'w';
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const r3 = v => Math.round(v*1000)/1000;
// small seeded generator, so a server game and its replay make the same rare random choices
function mulberry32(a){
  return function(){ a |= 0; a = a+0x6D2B79F5|0; let t = Math.imul(a^a>>>15,1|a); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
}

// opts: {params, seed, hooks:{sfx(name), burst(x,y,colorKey,n), over(winner,reason), turn(more), qte(Q), isCpu(side)}}
// burst color keys: brass, ivory, ebony, hit, dust, chalk. All hooks are optional.
function createGame(opts){
  opts = opts || {};
  const H = opts.hooks || {};
  const rng = opts.seed !== undefined ? mulberry32(opts.seed) : Math.random;
  let P = opts.params || Object.assign({}, DEFAULTS);
  let R = P.radius;
  const turns = () => st.timing === 'turns';
  const sfx = k => { if (H.sfx) H.sfx(k); };
  const burst = (x, y, col, n) => { if (H.burst) H.burst(x,y,col,n); };

  // ================= state =================
  const pieces = [], energy = {w:0,b:0}, clock = {w:0,b:0}, captured = {w:[],b:[]};
  const st = {timing:P.timing,count:0,over:null,reason:'',sel:null,aim:null,drag:false,msg:null,turn:'w',phase:'aim',left:1,
    check:{w:null,b:null},chkT:0,elapsed:0,sd:false,last:null,qte:null,cq:null,tick:0};
  let launchSeq = 0;

  function setParams(p){ P = p; R = P.radius; }
  function add(type, side, x, y){
    pieces.push({type,side,x,y,mv:null,cd:0,rest:0,moved:false,alive:true,air:false,h:0,trail:[]});
  }
  function setup(){
    st.timing = P.timing; R = P.radius;
    pieces.length = 0; launchSeq = 0; mateSeen = -1;
    const back = 'rnbqkbnr';
    for (let i = 0; i < 8; i++){
      add(back[i],'b',i+.5,.5); add('p','b',i+.5,1.5);
      add('p','w',i+.5,6.5); add(back[i],'w',i+.5,7.5);
    }
    energy.w = energy.b = P.energyStart;
    clock.w = clock.b = P.clockMin*60;
    captured.w = []; captured.b = [];
    Object.assign(st,{over:null,reason:'',sel:null,aim:null,drag:false,msg:null,aiT:1,turn:'w',phase:'aim',left:P.launchesPerTurn,
      check:{w:null,b:null},chkT:0,elapsed:0,sd:false,last:null,qte:null,cq:null,tick:0});
  }

  // ================= geometry =================
  function lanes(p){
    const f = p.side === 'w' ? -1 : 1;
    switch (p.type){
      case 'p': return [
        {d:[0,f],max:p.moved?P.pawnPush:P.pawnFirstPush,mode:P.pawnPushCaptures?'line':'push'},
        {d:[S2,f*S2],max:P.pawnStrike,mode:'strike'},
        {d:[-S2,f*S2],max:P.pawnStrike,mode:'strike'}];
      case 'r': return ORTHO.map(d => ({d,max:P.sliderRange,mode:'line',slider:true}));
      case 'b': return DIAG.map(d => ({d,max:P.sliderRange,mode:'line',slider:true}));
      case 'q': return ORTHO.concat(DIAG).map(d => ({d,max:P.sliderRange,mode:'line',slider:true}));
      case 'k': return P.kingFreeAim || P.kingStep ? null : ORTHO.concat(DIAG).map(d => ({d,max:P.kingRange,mode:'line'}));
      case 'n': return P.knightFlies ? null : KN.map(o => { const l = Math.hypot(o[0],o[1]); return {d:[o[0]/l,o[1]/l],max:l,mode:'line'}; });
    }
    return [];
  }
  function wallDist(x, y, d){
    let t = Infinity;
    if (d[0] > 1e-9) t = Math.min(t,(N-R-x)/d[0]); else if (d[0] < -1e-9) t = Math.min(t,(R-x)/d[0]);
    if (d[1] > 1e-9) t = Math.min(t,(N-R-y)/d[1]); else if (d[1] < -1e-9) t = Math.min(t,(R-y)/d[1]);
    return Math.max(0,t);
  }
  function reflect(x, y, d){
    const e = 1e-4;
    if ((x <= R+e && d[0] < 0) || (x >= N-R-e && d[0] > 0)) d[0] = -d[0];
    if ((y <= R+e && d[1] < 0) || (y >= N-R-e && d[1] > 0)) d[1] = -d[1];
  }
  // first piece along a straight segment; friendly pieces skipped when they don't block
  // a piece's hitbox radius: bishops and queens are a little slimmer
  function rad(q){ return q.type === 'b' || q.type === 'q' ? R*(P.slimHitbox ?? 1) : R; }
  // How far to the side of a mover's line a target's centre may be and still be hit (touch: the two radii added).
  // kingTouch widens it for kings to KING_BAND squares, so a king can't hide between two attack lines one square
  // apart, while a king on the square next to a line (a full square off a rank, 0.71 off a diagonal) stays safe.
  const KING_BAND = .6;
  function band(touch, toKing){
    const b = Math.min(1,P.captureLine ?? 1)*touch;
    return toKing && P.kingTouch ? Math.min(touch,Math.max(b,KING_BAND)) : b;
  }
  const atKing = (a, b) => b.type === 'k' && a.side !== b.side;
  // any king, friend or foe, uses the wider band, so a shot past a king is screened the same way in both directions
  function lim(a, b){ return band(rad(a)+rad(b),b.type === 'k'); }
  // does q only brush the side of a piece moving from (x, y) along d? Then, with passBy, the mover slides past it.
  function brushes(m, q, x, y, d){
    return !!P.passBy && Math.abs((q.x-x)*d[1]-(q.y-y)*d[0]) > lim(m,q)+1e-9;
  }
  const slides = (p, mode) => P.landCapture && mode === 'line' && (p.type === 'b' || p.type === 'r' || p.type === 'q');
  // a hit is glancing when the target's centre is too far to the side of the mover's line (from x, y along d)
  function glancing(p, q, x, y, d){
    const lim = band(rad(p)+rad(q),atKing(p,q));
    return lim < rad(p)+rad(q) && Math.abs((q.x-x)*d[1]-(q.y-y)*d[0]) > lim+1e-9;
  }
  // centreReach: the farthest a capture by piece p may reach, centre to centre (a capture lands on the victim's spot)
  const REACH_SLACK = .06;
  function reachMax(p, max){ return P.centreReach ? (max ?? Infinity)+REACH_SLACK : Infinity; }
  // first piece along a straight segment swept by a disc of radius r0; friendly pieces skipped when they don't block
  // mover: the moving piece, so pieces it only brushes are passed by (passBy)
  function castRay(x, y, d, dist, ign, side, r0 = R, mover = null){
    let best = null;
    for (const q of pieces){
      if (!q.alive || q.air || (ign && ign.has(q))) continue;
      if (mover && brushes(mover,q,x,y,d)) continue;
      const rr = (r0+rad(q))**2;
      const cx = q.x-x, cy = q.y-y, proj = cx*d[0]+cy*d[1];
      if (proj <= 0) continue;
      const perp2 = cx*cx+cy*cy-proj*proj;
      if (perp2 >= rr) continue;
      let t = proj-Math.sqrt(rr-perp2);
      if (t > dist) continue;
      if (t < 0) t = 0;
      if (!best || t < best.t) best = {q,t};
    }
    return best;
  }
  // predicts a launch against the current board: bounces, blockers, the one capture
  function trace(p, d0, dist, mode){
    let x = p.x, y = p.y, rem = dist, b = P.wallBounces;
    const d = [d0[0],d0[1]], pts = [[x,y]], caps = [], ign = new Set([p]);
    let block = null, guard = 0;
    while (rem > 1e-6 && guard++ < 24){
      const seg = Math.min(rem,wallDist(x,y,d));
      const hit = castRay(x,y,d,seg,ign,p.side,rad(p),p);
      if (hit){
        const hx = x+d[0]*hit.t, hy = y+d[1]*hit.t;
        if (mode === 'strike' && hit.q.side !== p.side && !strikeOk(p,hit.q.x,hit.q.y)){ ign.add(hit.q); continue; } // slips past a piece it may not strike
        if (hit.q.side !== p.side && mode !== 'push' && glancing(p,hit.q,x,y,d)){ block = hit.q; x = hx; y = hy; rem = Math.max(0,rem-hit.t); pts.push([x,y]); break; } // brushes it from the side: stops, no capture
        if (hit.q.side !== p.side && mode !== 'push'){
          caps.push(hit.q); ign.add(hit.q); // a launch takes one piece and stops on its spot
          x = hit.q.x; y = hit.q.y; rem = Math.max(0,rem-hit.t); pts.push([hx,hy],[x,y]); break;
        }
        block = hit.q; x = hx; y = hy; rem = Math.max(0,rem-hit.t); pts.push([x,y]); break;
      }
      x += d[0]*seg; y += d[1]*seg; rem -= seg; pts.push([x,y]);
      if (rem > 1e-6){ if (b > 0){ b--; reflect(x,y,d); } else break; }
    }
    // passing pieces by mustn't leave the mover resting on top of one: stop short, just clear of it
    let past = false;
    if (P.passBy && !caps.length && pts.length >= 2){
      const [sx, sy] = pts[pts.length-2], L = Math.hypot(x-sx,y-sy);
      const over = (px, py) => pieces.some(q => q.alive && !q.air && !ign.has(q) && Math.hypot(q.x-px,q.y-py) < rad(p)+rad(q)-1e-6);
      if (L > 1e-6 && over(x,y)){
        const ux = (x-sx)/L, uy = (y-sy)/L;
        let k = L;
        while (k > 0 && over(sx+ux*k,sy+uy*k)) k -= .01;
        k = Math.max(0,k);
        // landCapture: a slider aimed into the gap beside a piece it brushes stops at the nearest open spot,
        // just short of that piece or just past it, whichever is closer to the aim (never on top of it)
        let f = Infinity;
        if (slides(p,mode)){
          f = L+.01;
          const lim = L+Math.min(2*R+.05,wallDist(sx+ux*L,sy+uy*L,[ux,uy]));
          while (f < lim && over(sx+ux*f,sy+uy*f)) f += .01;
          if (f >= lim || castRay(sx+ux*L,sy+uy*L,[ux,uy],f-L,ign,p.side,rad(p),p)) f = Infinity;
        }
        if (f-L < L-k){ x = sx+ux*f; y = sy+uy*f; rem -= f-L; past = true; }
        else { x = sx+ux*k; y = sy+uy*k; rem += L-k; } // the shot is shorter by this much
        pts[pts.length-1] = [x,y];
      }
      return {pts,caps,block,ex:x,ey:y,short:dist-rem,past};
    }
    return {pts,caps,block,ex:x,ey:y};
  }
  // a pawn strike only takes something well off to its side; up close it has to be even further over
  function strikeOk(p, x, y, ox, oy){
    if (ox === undefined){ ox = p.x; oy = p.y; }
    const f = p.side === 'w' ? -1 : 1, dx = x-ox, fwd = (y-oy)*f, L = Math.hypot(dx,fwd);
    if (L < 1e-6 || fwd <= 0) return false;
    const ang = Math.atan2(Math.abs(dx),fwd)*180/Math.PI;
    const close = clamp(1-(L-2*R)/Math.max(.1,P.pawnStrike),0,1);
    return ang >= Math.min(44.5,P.pawnStrikeAngle+P.pawnStrikeClose*close);
  }
  function costOf(p, dist){ return P[COSTKEY[p.type]]+P.distCost*dist; }

  // max: the lane's range, so centreReach can refuse captures beyond it
  function resolveLine(p, mode, d, dist, at, max){
    let t = trace(p,d,dist,mode);
    const far = reachMax(p,max);
    // passBy: a capture flies straight from piece to piece, so if one piece can take another, it can take it back.
    // Targets are the enemies near enough the lane (not just brushing it) that the aim reaches; the one under the
    // pointer, else the nearest, with a clear straight path is taken. If none has one, the shot stops at the first.
    if (P.passBy && mode !== 'push'){
      const cands = [];
      for (const q of pieces){
        if (!q.alive || q.air || q === p || q.side === p.side) continue;
        const cx = q.x-p.x, cy = q.y-p.y, Lq = Math.hypot(cx,cy), proj = cx*d[0]+cy*d[1], perp = Math.abs(cx*d[1]-cy*d[0]);
        if (proj <= 0 || perp > lim(p,q)+1e-9) continue;
        const rqSum = rad(p)+rad(q);
        const touchD = Math.min(proj-Math.sqrt(Math.max(0,rqSum*rqSum-perp*perp)), Lq-rqSum);
        // landCapture: a slider takes a piece only when aimed onto it (the aim reaches inside its hitbox); aimed
        // shorter, it stops pressed against it and takes nothing (below)
        if ((slides(p,mode) ? proj-rad(q) : touchD) > dist+1e-9) continue; // aimed short of it
        if (Lq > far) continue; // out of range: the victim's centre must be within reach
        if (mode === 'strike' && !strikeOk(p,q.x,q.y)) continue;
        cands.push({q,proj});
      }
      cands.sort((u, v) => u.proj-v.proj);
      if (at){ // the piece under the pointer comes first
        const i = cands.findIndex(c => Math.hypot(c.q.x-at[0],c.q.y-at[1]) < rad(c.q)+.1);
        if (i > 0) cands.unshift(cands.splice(i,1)[0]);
      }
      const straight = q => { const L = Math.hypot(q.x-p.x,q.y-p.y), dd = [(q.x-p.x)/L,(q.y-p.y)/L]; return {d:dd,dist:L,t:trace(p,dd,L,mode)}; };
      let pick = null;
      for (const c of cands){ const o = straight(c.q); if (o.t.caps[0] === c.q){ pick = o; break; } }
      if (!pick && t.caps.length){ // the only enemy in reach is screened by another: the shot stops at it, taking nothing
        const t2 = trace(p,d,dist,'push');
        const L2 = Math.max(0,Math.hypot(t2.ex-p.x,t2.ey-p.y)-.01), t3 = trace(p,d,L2,"push"); // just clear of it
        pick = {d,dist:L2,t:t3};
      }
      if (pick){ d = pick.d; dist = pick.dist; t = pick.t; }
    }
    if (P.passBy && t.short !== undefined && !t.caps.length) dist = t.past ? t.short : Math.min(dist,t.short); // a gap aim may land just past the piece it brushes
    const a = {p,mode,d,dist,pts:t.pts,ex:t.ex,ey:t.ey,caps:t.caps,block:t.block,cost:costOf(p,dist),valid:dist >= .1-1e-6};
    if (mode === 'strike' && (!t.caps.length || !strikeOk(p,t.caps[0].x,t.caps[0].y))) a.valid = false;
    if (t.block && Math.hypot(t.ex-p.x,t.ey-p.y) < .05) a.valid = false;
    if (!t.caps.length && Math.hypot(t.ex-p.x,t.ey-p.y) < (P.minMove ?? .1)-1e-6) a.valid = false; // too small a nudge
    return a;
  }
  // pick: the point the player aimed at; when the landing spot touches several enemies, the knight takes the one nearest it
  function resolveJump(p, o, pick){
    const ux = p.x+o[0], uy = p.y+o[1];
    const tx = clamp(ux,R,N-R), ty = clamp(uy,R,N-R);
    let valid = Math.hypot(tx-p.x,ty-p.y) >= 1;
    // Allow jumps whose nominal center lands on the 8x8 board [0, N] (clamped at the cushion [R, N-R]),
    // while refusing jumps that actually leave the board.
    if ((P.knightStaysOn ?? false) && (ux < -.02 || ux > N+.02 || uy < -.02 || uy > N+.02)) valid = false;
    let caps = [];
    for (const q of pieces){
      if (!q.alive || q.air || q === p) continue;
      const dq = Math.hypot(q.x-tx,q.y-ty);
      if (dq < rad(p)+rad(q)){
        if (q.side === p.side) valid = false; // never onto your own piece
        else if (dq < jumpReach(p,q)) caps.push(q);
      }
    }
    if (caps.length > 1 && (P.knightPicks ?? false)){
      const [px, py] = pick || [tx,ty];
      caps = [caps.reduce((b, q) => Math.hypot(q.x-px,q.y-py) < Math.hypot(b.x-px,b.y-py) ? q : b)];
    }
    const dist = Math.hypot(tx-p.x,ty-p.y);
    const ex = caps.length === 1 ? caps[0].x : tx, ey = caps.length === 1 ? caps[0].y : ty;
    return {p,mode:'jump',o,dist,pts:[[p.x,p.y],[ex,ey]],ex,ey,caps,block:null,cost:costOf(p,dist),valid};
  }
  function rotate(d, a){ const c = Math.cos(a), s = Math.sin(a); return [d[0]*c-d[1]*s,d[0]*s+d[1]*c]; }
  function laneDist(p, ln, d, want){
    let dist = Math.max(0,Math.min(want,ln.max));
    const w = wallDist(p.x,p.y,d);
    if (P.wallBounces > 0){ if (want >= w-.25) dist = ln.max; }
    else dist = Math.min(dist,w);
    if (ln.slider && P.slideUntilHit) dist = P.wallBounces > 0 ? ln.max : Math.min(ln.max,w);
    return dist;
  }
  // ---------- castling: an unmoved king launched two squares toward an unmoved rook ----------
  function castleFor(p, s){
    if (p.type !== 'k' || p.moved || p.mv) return null;
    const en = other(p.side);
    const rook = pieces.filter(q => q.alive && !q.mv && !q.moved && q.type === 'r' && q.side === p.side && Math.abs(q.y-p.y) < .2 && Math.sign(q.x-p.x) === s)
      .sort((a,b) => Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
    if (!rook || Math.abs(rook.x-p.x) < 2.5) return null;
    const d = [s,0], hit = castRay(p.x,p.y,d,Math.abs(rook.x-p.x),new Set([p]),null,rad(p));
    if (!hit || hit.q !== rook) return null; // something stands between them
    const ex = p.x+2*s, ey = p.y, rx = p.x+s, ry = rook.y;
    if (attackedBy(p.x,p.y,en,null,rad(p),true) || attackedBy(ex,ey,en,new Set([p]),rad(p),true) || attackedBy(rx,ey,en,new Set([p]),rad(p),true)) return null;
    return {p,mode:'castle',d,dist:2,pts:[[p.x,p.y],[ex,ey]],ex,ey,caps:[],block:null,cost:costOf(p,2),valid:true,rook,rx,ry};
  }
  function _aimRaw(p, mx, my){
    const vx = mx-p.x, vy = my-p.y, L = Math.hypot(vx,vy);
    if (L < .1-1e-6) return null;
    if (p.type === 'k' && !p.moved && Math.abs(vx) >= 1.6 && Math.abs(vy) < .7){
      const c = castleFor(p,Math.sign(vx)); if (c) return c;
    }
    if (p.type === 'k' && P.kingStep) return kingAim(p,mx,my,vx,vy,L);
    const ls = lanes(p);
    if (ls === null && p.type === 'n'){
      let best = null, bd = -2;
      for (const o of KN){ const dot = (vx*o[0]+vy*o[1])/(L*Math.hypot(o[0],o[1])); if (dot > bd){ bd = dot; best = o; } }
      return best ? resolveJump(p,best,[mx,my]) : null;
    }
    if (ls === null){ // free-aim king
      const d = [vx/L,vy/L];
      let dist = Math.min(L,P.kingRange);
      const w = P.wallBounces === 0 ? wallDist(p.x,p.y,d) : Infinity;
      // When aiming across a cushion wall without bounces, slide along the wall instead of stopping dead at distance 0
      if (P.wallBounces === 0 && w < dist-.05){
        const cx = clamp(mx,R,N-R), cy = clamp(my,R,N-R);
        const cvx = cx-p.x, cvy = cy-p.y, cL = Math.hypot(cvx,cvy);
        if (cL >= .1-1e-6){
          const cd = [cvx/cL,cvy/cL], cdist = Math.min(cL,P.kingRange,wallDist(p.x,p.y,cd));
          if (cdist > w+.05) return resolveLine(p,'line',cd,cdist,[cx,cy],P.kingRange);
        }
      }
      if (P.wallBounces === 0) dist = Math.min(dist,w);
      return resolveLine(p,'line',d,dist,[mx,my],P.kingRange);
    }
    let best = null, bd = -Infinity;
    for (const ln of ls){ const dot = (vx*ln.d[0]+vy*ln.d[1])/L; if (dot > bd){ bd = dot; best = ln; } }
    if (!best) return null;
    const spread = P.aimSpread*Math.PI/180;
    const cross = best.d[0]*vy-best.d[1]*vx, dot = best.d[0]*vx+best.d[1]*vy;
    const ang = Math.atan2(cross,dot);
    if (Math.abs(ang) > spread+1.2) return null;
    let clampedAng = clamp(ang,-spread,spread);
    let d = rotate(best.d,clampedAng);
    let want = vx*d[0]+vy*d[1];
    let dist = laneDist(p,best,d,want);
    // With aimSpread > 0 and no wall bounces, pointing slightly into the board edge shouldn't stall against the wall
    // when the lane itself (or an inward-clamped target in [R, N-R]) continues smoothly along the edge.
    if (P.wallBounces === 0 && spread > 0 && (mx < R || mx > N-R || my < R || my > N-R) && dist < Math.min(want,best.max)-.05){
      const cx = clamp(mx,R,N-R), cy = clamp(my,R,N-R);
      const cvx = cx-p.x, cvy = cy-p.y, cL = Math.hypot(cvx,cvy);
      if (cL >= .1-1e-6){
        const cang = clamp(Math.atan2(best.d[0]*cvy-best.d[1]*cvx,best.d[0]*cvx+best.d[1]*cvy),-spread,spread);
        const cd = rotate(best.d,cang), cwant = cvx*cd[0]+cvy*cd[1], cdist = laneDist(p,best,cd,cwant);
        if (cdist > dist+.05) return resolveLine(p,best.mode,cd,cdist,[cx,cy],best.max);
      }
      const bwant = Math.max(0,dot), bdist = laneDist(p,best,best.d,bwant);
      if (bdist > dist+.05){ d = best.d; want = bwant; dist = bdist; }
    }
    return resolveLine(p,best.mode,d,dist,[mx,my],best.max);
  }
  // kingStep: an enemy in range under the pointer is taken straight on; otherwise the king steps one square
  // toward the pointer, in the nearest of the eight chess directions.
  function kingAim(p, mx, my, vx, vy, L){
    for (const q of pieces){
      if (!q.alive || q.air || q.side === p.side || Math.hypot(q.x-mx,q.y-my) >= rad(q)+.14) continue;
      const Lq = Math.hypot(q.x-p.x,q.y-p.y);
      if (Lq < 1e-6 || !kingReaches(p,q.x,q.y)) continue;
      const a = resolveLine(p,'line',[(q.x-p.x)/Lq,(q.y-p.y)/Lq],Lq,[q.x,q.y],Math.max(P.kingRange,Lq));
      if (a.valid && a.caps.includes(q)) return a;
    }
    let best = null, bd = -Infinity;
    for (const d of KSTEPS){ const dot = (vx*d[0]+vy*d[1])/L; if (dot > bd){ bd = dot; best = d; } }
    return kingStepTo(p,best);
  }
  // how far (centre to centre) a stepping king can take q
  function kingReach(k, q){ return P.centreReach ? P.kingRange+REACH_SLACK : P.kingRange+rad(k)+rad(q); }
  // ...or anything on the eight squares around it, as in chess: a diagonal neighbour that has drifted a little
  // (centre up to KING_BOX squares across and along) is still in reach, though it is farther than King range
  const KING_BOX = 1.15;
  function kingReaches(k, x, y){
    const dx = Math.abs(x-k.x), dy = Math.abs(y-k.y);
    return Math.hypot(dx,dy) <= kingReach(k,k) || (!!P.centreReach && Math.max(dx,dy) <= KING_BOX);
  }
  // One square (a diagonal step is one square across and one along). Pieces are rarely exactly on squares, so a
  // step may end a little early, against the board edge or a neighbour, but it must cover most of the square:
  // a step onto a spot a piece already holds is not allowed.
  const KSTEP_MIN = .55;
  function kingStepTo(p, d){
    const full = d[0] && d[1] ? Math.SQRT2 : 1;
    const dist = Math.min(full,wallDist(p.x,p.y,d));
    const a = resolveLine(p,'line',d,dist,[p.x+d[0]*full,p.y+d[1]*full],P.kingRange);
    if (!a.caps.length && Math.hypot(a.ex-p.x,a.ey-p.y) < KSTEP_MIN*full) a.valid = false;
    return a;
  }
  // how close to a knight's landing spot a piece's centre must be for the knight to take it (others are pushed aside)
  function jumpReach(n, q){ return atKing(n,q) && P.kingTouch ? band(rad(n)+rad(q),true) : rad(n)+rad(q); }
  // Clicking/dragging directly onto (or the outer edge rim of) a reachable enemy puck should capture it reliably,
  // even when it rests on a board edge/corner where a slightly skewed cursor would cross into an adjacent wall lane.
  function targetDiscAt(p, mx, my){
    const ecx = clamp(mx,R,N-R), ecy = clamp(my,R,N-R);
    let best = null, bd = Infinity;
    for (const q of pieces){
      if (!q.alive || q.air || q === p || q.side === p.side) continue;
      const dRaw = Math.hypot(q.x-mx,q.y-my);
      const edgeQ = q.x <= R+.3 || q.x >= N-R-.3 || q.y <= R+.3 || q.y >= N-R-.3;
      const dUse = edgeQ && (mx < R || mx > N-R || my < R || my > N-R) ? Math.min(dRaw,Math.hypot(q.x-ecx,q.y-ecy)) : dRaw;
      if (dUse <= rad(q)+.14 && dUse < bd && reaches(p,q.x,q.y,null,rad(q))){ bd = dUse; best = q; }
    }
    return best;
  }
  // the action a pointer at (mx, my) asks of piece p: snaps to the nearest lane, clamps to range
  function aimAt(p, mx, my){
    const q = targetDiscAt(p,mx,my);
    if (q){
      if (p.type === 'n' && lanes(p) === null){
        let best = null, bd = Infinity;
        for (const o of KN){
          const a = resolveJump(p,o,[q.x,q.y]);
          if (a.valid && a.caps.includes(q)){
            const distToTarget = Math.hypot(a.ex-q.x,a.ey-q.y);
            if (distToTarget < bd){ bd = distToTarget; best = a; }
          }
        }
        if (best) return best;
      } else {
        const a = _aimRaw(p,q.x,q.y);
        if (a && a.valid && a.caps.includes(q)) return a;
      }
    }
    return _aimRaw(p,mx,my);
  }

  // ================= simulation =================
  // ---------- fast flicks: release a drag quickly and the piece flies faster, for a little more energy ----------
  function boostOf(v){ return P.flickMax > 1 ? 1+clamp((v-FLICK_SLOW)/(FLICK_FAST-FLICK_SLOW),0,1)*(P.flickMax-1) : 1; }
  function flickExtra(b){ return P.flickMax > 1 ? P.flickCost*(b-1)/(P.flickMax-1) : 0; }
  function applyBoost(a, b){
    if (!a || a.mode === 'castle') return a;
    b = clamp(+b || 1,1,Math.max(1,P.flickMax));
    if (turns()) return a; // throw speed only matters in real-time (energy) games
    if (b > 1.04){ a.boost = b; a.cost += flickExtra(b); }
    return a;
  }
  function launch(p, a){
    if (!turns()) energy[p.side] -= a.cost;
    p.moved = true; p.trail = []; p.seq = ++launchSeq;
    if (a.boost > 1) burst(p.x,p.y,'brass',10);
    st.last = {side:p.side,jump:a.mode === 'jump',pts:a.pts.map(q => q.slice())};
    sfx(a.mode === 'jump' ? 'jump' : 'launch');
    if (turns()) p.rest = P.recoveryTurns+1;
    if (st.qte && ((turns() && st.qte.side === p.side) || st.qte.target === p)) qteEnd(null);
    if (a.mode === 'castle'){
      const k = a.rook; k.moved = true; k.trail = []; k.air = true;
      if (turns()) k.rest = P.recoveryTurns+1;
      k.mv = {mode:'jump',sx:k.x,sy:k.y,tx:a.rx,ty:a.ry,t:0,done:false};
      p.mv = {mode:'line',d:[a.d[0],a.d[1]],rem:a.dist,b:0,caps:0,done:false,sx:p.x,sy:p.y,full:a.dist};
      st.msg = {text:'Castled',x:a.ex,y:a.ey,t:1};
    } else if (a.mode === 'jump'){
      p.mv = {mode:'jump',sx:p.x,sy:p.y,tx:a.ex,ty:a.ey,t:0,done:false}; p.air = true;
      if ((P.knightPicks ?? false) && a.caps.length === 1) p.mv.only = a.caps[0]; // the piece the player chose
    }
    else p.mv = {mode:a.mode,d:[a.d[0],a.d[1]],rem:a.dist,b:P.wallBounces,caps:0,done:false,sx:p.x,sy:p.y,full:a.dist};
    if (a.boost > 1 && p.mv){ p.mv.spd = P.speed*a.boost; p.mv.rate = a.boost; }
    if (st.sel === p){ st.sel = null; st.aim = null; }
    if (turns()) st.phase = 'moving';
  }
  function stop(p){
    if (!p.mv) return;
    const m = p.mv;
    if (m.mode === 'push' && p.alive && Math.hypot(p.x-m.sx,p.y-m.sy) > P.pawnPush+.25) qteCheck(p,m.sx,m.sy);
    p.mv = null; p.air = false; p.h = 0; p.cd = turns() ? 0 : P.cooldown;
    keepIn(p);
    if (p.type === 'p' && ((p.side === 'w' && p.y < .8) || (p.side === 'b' && p.y > N-.8))){
      p.type = 'q'; burst(p.x,p.y,'brass',26); sfx('promote');
    }
  }
  // ---------- en passant quick time event ----------
  function qteCheck(p, sx, sy){
    if (!(P.qteTime > 0) || st.over) return;
    if (turns() && !P.turnsEvents) return;
    const f = p.side === 'w' ? -1 : 1;
    const xx = sx, xy = sy+f*Math.min(1,Math.hypot(p.x-sx,p.y-sy)/2); // the spot it skipped over
    const takers = pieces.filter(q => q.alive && !q.mv && q.type === 'p' && q.side !== p.side &&
      Math.abs(q.y-p.y) < .6 && Math.abs(q.x-p.x) > .3 && Math.abs(q.x-p.x) < 1.6);
    if (!takers.length) return;
    const side = other(p.side), cpu = !!(H.isCpu && H.isCpu(side));
    st.qte = {target:p,takers,x:xx,y:xy,side,t:P.qteTime,max:P.qteTime,cpu};
    if (H.qte) H.qte(st.qte); // the page's computer player decides here when (and whether) it reacts
    st.msg = {text:'En passant! Click your pawn',x:p.x,y:p.y,t:Math.min(1.6,P.qteTime)};
    sfx('qte');
  }
  function qteEnd(text){
    if (text && st.qte) st.msg = {text,x:st.qte.target.x,y:st.qte.target.y,t:1};
    st.qte = null;
  }
  function qteTake(q){
    const Q = st.qte; if (!Q || !Q.target.alive || !q.alive || q.mv) return false;
    if (turns() && (st.turn !== Q.side || st.phase !== 'aim')) return false;
    const vx = Q.x-q.x, vy = Q.y-q.y, L = Math.hypot(vx,vy);
    st.qte = null;
    capture(Q.target,Q.side);
    burst(Q.x,Q.y,'brass',18);
    st.msg = {text:'En passant',x:Q.x,y:Q.y,t:1.1};
    const rest = q.rest; q.rest = 0;
    launch(q,{p:q,mode:'line',d:[vx/L,vy/L],dist:L,pts:[[q.x,q.y],[Q.x,Q.y]],ex:Q.x,ey:Q.y,caps:[],cost:0,valid:true});
    if (!turns()) q.rest = rest;
    return true;
  }
  function qteTick(dt){
    const Q = st.qte; if (!Q) return;
    if (!Q.target.alive || Q.target.mv){ st.qte = null; return; }
    if (turns() && (st.turn !== Q.side || st.phase !== 'aim')) return; // the window opens on the taker's turn
    Q.t -= dt;
    if (Q.cpu && Q.aiGo && Q.t <= Q.aiAt){
      const q = Q.takers.find(z => z.alive && !z.mv);
      if (q && qteTake(q)) return;
    }
    if (Q.t <= 0) qteEnd(Q.cpu ? null : 'Too slow');
  }
  function capture(q, by){
    if (!q.alive) return;
    q.alive = false; q.mv = null;
    captured[by].push(q.type);
    if (!turns() && by !== q.side && P.captureRefund > 0) energy[q.side] = Math.min(P.energyMax,energy[q.side]+P.captureRefund);
    sfx(q.type === 'k' ? 'king' : 'capture');
    burst(q.x,q.y,q.side === 'w' ? 'ivory' : 'ebony',20);
    burst(q.x,q.y,'hit',10);
    if (st.sel === q){ st.sel = null; st.aim = null; }
  }
  function keepIn(p){ p.x = clamp(p.x,R,N-R); p.y = clamp(p.y,R,N-R); }
  function pushOff(a, b, share){
    let dx = a.x-b.x, dy = a.y-b.y, d = Math.hypot(dx,dy);
    if (d < 1e-6){ const ang = rng()*Math.PI*2; dx = Math.cos(ang); dy = Math.sin(ang); d = 1; }
    const need = rad(a)+rad(b)+.002-d;
    if (need <= 0) return;
    if (share){ a.x += dx/d*need/2; a.y += dy/d*need/2; b.x -= dx/d*need/2; b.y -= dy/d*need/2; keepIn(b); }
    else { a.x += dx/d*need; a.y += dy/d*need; }
    keepIn(a);
  }
  function land(p){
    p.x = p.mv.tx; p.y = p.mv.ty; p.air = false; p.h = 0;
    burst(p.x,p.y,'dust',8);
    let hits = pieces.filter(q => q !== p && q.alive && !q.air && q.side !== p.side && Math.hypot(q.x-p.x,q.y-p.y) < jumpReach(p,q));
    if ((P.knightPicks ?? false) && hits.length > 1){ // take one, push the rest aside
      const only = p.mv.only && hits.includes(p.mv.only) ? p.mv.only : hits.reduce((b, q) => Math.hypot(q.x-p.x,q.y-p.y) < Math.hypot(b.x-p.x,b.y-p.y) ? q : b);
      hits = [only];
    }
    for (const q of hits) capture(q,p.side);
    if (hits.length === 1){ p.x = hits[0].x; p.y = hits[0].y; } // a capture takes the victim's exact spot
    for (const q of pieces){
      if (q === p || !q.alive || q.air) continue;
      if (Math.hypot(q.x-p.x,q.y-p.y) < rad(p)+rad(q)) pushOff(q,p,false); // anything still touching the landed piece is nudged aside
    }
  }
  function collide(){
    const L = pieces.filter(p => p.alive && !p.air);
    for (let i = 0; i < L.length; i++){
      for (let j = i+1; j < L.length; j++){
        const a = L[i], b = L[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x-a.x, dy = b.y-a.y;
        if (dx*dx+dy*dy >= (rad(a)+rad(b))**2) continue;
        const am = !!a.mv, bm = !!b.mv;
        if (!am && !bm){ pushOff(a,b,true); continue; }
        if (am && bm){
          if (a.side !== b.side && P.headOn === 'second'){
            const late = (a.seq || 0) > (b.seq || 0) ? a : b, early = late === a ? b : a;
            capture(late,early.side); stop(early); // the first one stays exactly where it was hit
          }
          else if (a.side !== b.side && P.headOn === 'both'){ capture(a,b.side); capture(b,a.side); }
          else { stop(a); stop(b); pushOff(a,b,true); }
          continue;
        }
        const m = am ? a : b, s = am ? b : a;
        if (m.mv.mode !== 'jump' && brushes(m,s,m.x,m.y,m.mv.d)) continue; // only brushing it: slide on past
        if (m.mv.mode === 'strike' && m.side !== s.side && !strikeOk(m,s.x,s.y,m.mv.sx,m.mv.sy)) continue;
        if (m.side !== s.side && m.mv.mode !== 'push' && m.mv.mode !== 'jump' && glancing(m,s,m.mv.sx,m.mv.sy,m.mv.d)){
          stop(m); pushOff(m,s,false); continue;
        }
        if (m.side !== s.side && m.mv.mode !== 'push'){
          capture(s,m.side);
          if (m.mv.mode === 'jump') continue;
          m.mv.caps++;
          m.x = s.x; m.y = s.y; stop(m); // one capture per launch: take the captured piece's exact spot
        } else { stop(m); pushOff(m,s,false); }
      }
    }
  }
  function kingsCheck(){
    const wk = pieces.some(p => p.alive && p.type === 'k' && p.side === 'w');
    const bk = pieces.some(p => p.alive && p.type === 'k' && p.side === 'b');
    if (wk && bk) return;
    endGame((!wk && !bk) ? 'draw' : (wk ? 'w' : 'b'), (!wk && !bk) ? 'Both kings fell in the same instant.' : 'The king has been captured.');
  }
  function endGame(winner, reason){
    if (st.over) return;
    st.over = winner; st.reason = reason; st.sel = null; st.aim = null;
    if (H.over) H.over(winner,reason);
  }
  // a side gives up (resign, or the server ruling on a disconnect)
  function resign(side, reason){ endGame(other(side),reason || (side === 'w' ? 'White' : 'Black')+' resigned.'); }
  function physics(dt){
    let top = P.speed;
    for (const p of pieces) if (p.alive && p.mv && p.mv.spd > top) top = p.mv.spd;
    const sub = Math.max(1,Math.ceil(top*dt/.05)), sdt = dt/sub;
    for (let i = 0; i < sub && !st.over; i++){
      for (const p of pieces){
        if (!p.alive || !p.mv) continue;
        const m = p.mv;
        if (m.mode === 'jump'){
          m.t += sdt/JUMP_T*(m.rate || 1); const k = Math.min(1,m.t);
          p.x = m.sx+(m.tx-m.sx)*k; p.y = m.sy+(m.ty-m.sy)*k; p.h = Math.sin(Math.PI*k);
          if (m.t >= 1) m.done = true;
        } else {
          let s = Math.min((m.spd || P.speed)*sdt,m.rem);
          const w = wallDist(p.x,p.y,m.d);
          if (s >= w){
            s = w; p.x += m.d[0]*s; p.y += m.d[1]*s; m.rem -= s; keepIn(p);
            if (m.rem > 1e-6){
              if (m.b > 0){ m.b--; reflect(p.x,p.y,m.d); m.sx = p.x; m.sy = p.y; burst(p.x,p.y,'chalk',5); }
              else m.done = true;
            }
          } else { p.x += m.d[0]*s; p.y += m.d[1]*s; m.rem -= s; }
          if (m.rem <= 1e-6) m.done = true;
        }
      }
      for (const p of pieces) if (p.alive && p.mv && p.mv.mode === 'jump' && p.mv.done) land(p);
      collide();
      for (const p of pieces) if (p.alive && p.mv && p.mv.done) stop(p);
      kingsCheck();
    }
    for (const p of pieces){
      if (!p.alive) continue;
      if (p.mv){ p.trail.push([p.x,p.y,p.h]); if (p.trail.length > 14) p.trail.shift(); }
      else if (p.trail.length) p.trail.splice(0,2);
    }
  }
  function kingThreat(side){
    const k = pieces.find(p => p.alive && p.type === 'k' && p.side === side);
    if (!k || k.mv) return null;
    return attackedBy(k.x,k.y,other(side),null,rad(k),true);
  }
  function scanCheck(){
    if (turns() && st.cq) st.cq = null;
    for (const s of ['w','b']){
      const t = kingThreat(s), was = st.check[s];
      st.check[s] = t;
      if (t && !was && !st.over){
        const k = pieces.find(p => p.alive && p.type === 'k' && p.side === s);
        if (k){ if (!turns() || P.turnsEvents) st.msg = {text:'Check',x:k.x,y:k.y,t:1.2}; sfx('check'); }
        if (k && !st.cq && P.checkTime > 0 && !turns()) st.cq = {side:s,t:P.checkTime,max:P.checkTime};
      }
    }
    if (turns() && P.turnsEvents && !st.over && !st.cq && P.checkTime > 0 && st.check[st.turn] && st.phase === 'aim') st.cq = {side:st.turn,t:P.checkTime,max:P.checkTime};
    if (!turns()) realtimeMate();
    if (st.cq && !st.check[st.cq.side] && !turns()) checkEscaped();
  }
  // instantMate (real-time): a king in check that no launch at all could save (energy and recovery aside) is
  // checkmated on the spot, so nobody has to sit out the countdown. Judged only once everything has stopped
  // moving, and again only after the next launch.
  let mateSeen = -1;
  function realtimeMate(){
    if (!P.instantMate || !P.noSelfCheck || st.over || anyMoving() || mateSeen === launchSeq) return;
    mateSeen = launchSeq;
    for (const s of ['w','b']){
      if (!st.check[s] || canMove(s)) continue;
      st.cq = null;
      endGame(other(s),'Checkmate: '+(s === 'w' ? 'White' : 'Black')+' has no launch that saves the king.');
      return;
    }
  }
  // ---------- check as a quick time event ----------
  function checkEscaped(){
    st.msg = {text:'Escaped!',x:4,y:4,t:1.2}; st.cq = null; sfx('promote');
  }
  function checkFailed(){
    const s = st.cq.side; st.cq = null;
    const k = pieces.find(p => p.alive && p.type === 'k' && p.side === s);
    if (!k) return;
    const by = kingThreat(s) || st.check[s];
    st.msg = {text:'Too slow: the king falls',x:k.x,y:k.y,t:1.6};
    if (by && by.alive && !by.mv){
      const a = aimAt(by,k.x,k.y);
      if (a && a.caps.includes(k)){ launch(by,a); return; }
    }
    capture(k,other(s)); kingsCheck();
  }
  function checkTick(dt){
    const Q = st.cq; if (!Q || st.over) return;
    if (turns()){ st.cq = null; return; }
    Q.t -= dt;
    if (Q.t <= 0) checkFailed();
  }
  function anyMoving(){ return pieces.some(p => p.alive && p.mv); }
  function actionLegal(p, a){ return a && a.valid && (!P.noSelfCheck || !leavesKingAttacked(p, a)); }
  // Continuous fallback when sparse candidates(p) finds nothing: tests analytical check-ray interpositions
  // and dense steps/angles so turn-based checkmate never false-triggers on off-grid continuous blocks or dodges.
  function hasContinuousLegalMove(side){
    const king = pieces.find(p => p.alive && p.type === 'k' && p.side === side);
    const en = other(side);
    const attackers = king ? pieces.filter(e => e.alive && e.side === en && !e.mv && !(turns() && e.rest > 1) && reaches(e, king.x, king.y, null, rad(king), true)) : [];
    const linesToBlock = attackers.map(e => {
      const dx = king.x-e.x, dy = king.y-e.y, L = Math.hypot(dx,dy);
      return L > 1e-6 ? {e, u:[dx/L,dy/L]} : null;
    }).filter(Boolean);
    const spread = P.aimSpread*Math.PI/180;
    for (const p of pieces){
      if (!p.alive || p.side !== side || p.mv || p.rest !== 0) continue;
      const ls = lanes(p);
      if (ls === null && p.type === 'n') continue; // knight L-jumps are discrete and already checked
      if (p.type === 'k' && P.kingStep) continue; // so are king steps
      if (ls === null){ // free-aim king: 32 angles + 7 radii
        for (let i = 0; i < 32; i++){
          const ang = i*Math.PI/16, d = [Math.cos(ang),Math.sin(ang)];
          const mx = P.wallBounces > 0 ? P.kingRange : Math.min(P.kingRange,wallDist(p.x,p.y,d));
          if (mx < .1) continue;
          for (const dd of [.12, mx*.25, mx*.4, mx*.55, mx*.7, mx*.85, mx]){
            if (dd >= .1 && dd <= mx+1e-6 && actionLegal(p, resolveLine(p,'line',d,Math.min(mx,dd),undefined,P.kingRange))) return true;
          }
        }
        continue;
      }
      for (const ln of ls){
        const dirs = [ln.d];
        if (spread > 0){
          for (let k = 1; k <= 2; k++){ dirs.push(rotate(ln.d,spread*k/2), rotate(ln.d,-spread*k/2)); }
          for (const q of pieces){
            if (!q.alive || q.side === p.side || q.air) continue;
            const cx = q.x-p.x, cy = q.y-p.y, L = Math.hypot(cx,cy);
            if (L > 1e-6 && L <= ln.max+rad(p)+rad(q)){
              const ang = Math.atan2(ln.d[0]*cy-ln.d[1]*cx,ln.d[0]*cx+ln.d[1]*cy);
              if (Math.abs(ang) <= spread) dirs.push([cx/L,cy/L]);
            }
          }
        }
        for (const d of dirs){
          const mx = P.wallBounces > 0 ? ln.max : Math.min(ln.max,wallDist(p.x,p.y,d));
          if (mx < .1) continue;
          const ds = new Set([mx]);
          if (!(ln.slider && P.slideUntilHit)){
            for (let dd = .12; dd < mx; dd += .25) ds.add(dd);
            for (const blk of linesToBlock){
              const det = d[0]*blk.u[1]-d[1]*blk.u[0];
              if (Math.abs(det) > 1e-6){
                const t = ((blk.e.x-p.x)*blk.u[1]-(blk.e.y-p.y)*blk.u[0])/det;
                for (const off of [-R*.35, 0, R*.35]) if (t+off >= .1 && t+off <= mx) ds.add(t+off);
              }
              const pe = (blk.e.x-p.x)*d[0]+(blk.e.y-p.y)*d[1];
              if (pe >= .1 && pe <= mx) ds.add(pe);
            }
          }
          for (const dd of ds) if (actionLegal(p, resolveLine(p,ln.mode,d,dd,undefined,ln.max))) return true;
        }
      }
    }
    return false;
  }
  function canMove(side){
    for (const p of pieces) if (p.alive && p.side === side && !p.mv && p.rest === 0 && legalLaunches(p).length) return true;
    return hasContinuousLegalMove(side);
  }
  function beginTurn(side, guard){
    st.turn = side; st.left = P.launchesPerTurn; st.phase = 'aim';
    if (H.turn) H.turn(false);
    for (const p of pieces) if (p.alive && p.side === side && p.rest > 0) p.rest--;
    scanCheck();
    if (!canMove(side)){
      if (P.noSelfCheck && kingThreat(side)){ endGame(other(side),'Checkmate: '+(side === 'w' ? 'White' : 'Black')+' has no launch that saves the king.'); return; }
      if (guard){ endGame('draw','Neither side has a legal launch.'); return; }
      st.msg = {text:(side === 'w' ? 'White' : 'Black')+' has no launch and passes',x:4,y:4,t:1.6};
      beginTurn(other(side),true);
    }
  }
  function afterLaunch(){
    st.left--;
    const more = st.left > 0 && canMove(st.turn);
    if (st.cq && st.cq.side === st.turn){
      if (kingThreat(st.turn)){ checkFailed(); return; }
      checkEscaped();
    }
    if (more){ st.phase = 'aim'; if (H.turn) H.turn(true); scanCheck(); return; }
    clock[st.turn] += P.increment;
    beginTurn(other(st.turn),false);
  }
  // advances the game by dt seconds: countdown, clocks or energy, check and en passant windows, physics.
  // The computer player is not part of this; the page runs it after update().
  function update(dt){
    st.tick++;
    if (st.count > 0){ st.count -= dt; return; }
    checkTick(dt);
    if (st.over) return;
    const ts = st.cq && !turns() ? P.checkSlow : 1; // everything slows while someone escapes check (real-time only)
    if (turns()){
      if (st.phase === 'aim'){
        clock[st.turn] -= dt;
        if (clock[st.turn] <= 0){
          clock[st.turn] = 0;
          endGame(other(st.turn),(st.turn === 'w' ? 'White' : 'Black')+' ran out of time.');
          return;
        }
      }
      physics(dt*ts);
      if (st.over) return;
      if (st.phase === 'moving' && !anyMoving()) afterLaunch();
      qteTick(dt);
    } else {
      st.elapsed += dt;
      let mult = 1;
      if (P.suddenDeath > 0 && st.elapsed > P.suddenDeath){
        if (!st.sd){ st.sd = true; st.msg = {text:'Sudden death: energy speeds up',x:4,y:4,t:2}; sfx('check'); }
        mult = 1+(st.elapsed-P.suddenDeath)/45;
      }
      for (const s of ['w','b']) energy[s] = Math.min(P.energyMax,energy[s]+P.energyRegen*mult*dt*ts);
      st.chkT -= dt; if (st.chkT <= 0){ st.chkT = .25; scanCheck(); }
      for (const p of pieces) if (p.alive && !p.mv && p.cd > 0) p.cd = Math.max(0,p.cd-dt*ts);
      physics(dt*ts);
      qteTick(dt);
    }
  }
  // on-board messages fade on their own clock; the page calls this every frame, the server every tick
  function fadeMsg(dt){ if (st.msg){ st.msg.t -= dt; if (st.msg.t <= 0) st.msg = null; } }

  // ================= threats and legal launches (also used by the computer player) =================
  // Could piece e, standing where it is, take something at (x, y)? Pieces in ign are not in the way.
  // tr: the target's hitbox radius (default: a normal piece)
  // toKing: the target is a king, so with kingTouch any touch counts
  function reaches(e, x, y, ign, tr = R, toKing = false){
    const spread = P.aimSpread*Math.PI/180;
    const ls = lanes(e), r0 = rad(e);
    const s = new Set(ign || []); s.add(e);
    if (ls === null && e.type === 'n'){ // a jump: lands on the board, not on its own piece, touching the target
      for (const o of KN){
        const ux = e.x+o[0], uy = e.y+o[1];
        const tx = clamp(ux,R,N-R), ty = clamp(uy,R,N-R);
        if (Math.hypot(tx-e.x,ty-e.y) < 1) continue;
        if ((P.knightStaysOn ?? false) && (ux < -.02 || ux > N+.02 || uy < -.02 || uy > N+.02)) continue;
        if (pieces.some(q => q.alive && !q.air && q.side === e.side && !s.has(q) && Math.hypot(q.x-tx,q.y-ty) < r0+rad(q))) continue;
        if (Math.hypot(tx-x,ty-y) < (toKing && P.kingTouch ? band(r0+tr,true) : r0+tr)) return true;
      }
      return false;
    }
    if (ls === null){
      const L = Math.hypot(x-e.x,y-e.y);
      if (L > 1e-6 && (L <= Math.min(P.kingRange+2*R,reachMax(e,P.kingRange)) || (e.type === 'k' && kingReaches(e,x,y)))){
        const h = castRay(e.x,e.y,[(x-e.x)/L,(y-e.y)/L],L,s,e.side,r0,e);
        if (!h || h.t >= L-(P.passBy ? r0+tr : 2*R)-.03) return true;
      }
      return false;
    }
    for (const ln of ls){
      if (ln.mode === 'push') continue;
      if (ln.mode === 'strike' && !strikeOk(e,x,y)) continue;
      const cx = x-e.x, cy = y-e.y, L = Math.hypot(cx,cy);
      if (L < 1e-6) continue;
      const ang = Math.abs(Math.atan2(ln.d[0]*cy-ln.d[1]*cx,ln.d[0]*cx+ln.d[1]*cy));
      let d = ln.d, proj = cx*d[0]+cy*d[1];
      if (ang <= spread){ d = [cx/L,cy/L]; proj = L; }
      else if (proj <= 0 || Math.abs(cx*d[1]-cy*d[0]) > (P.passBy ? band(r0+tr,toKing) : Math.min(2*R*.9,(P.captureLine ?? 1)*(r0+R)))) continue;
      if (P.passBy){ d = [cx/L,cy/L]; proj = L; } // the capture flies straight at the target
      if (proj > Math.min(ln.max+(P.passBy ? r0+tr : 2*R),reachMax(e,ln.max))) continue;
      const h = castRay(e.x,e.y,d,proj,s,e.side,r0,e);
      if (!h || h.t >= proj-(P.passBy ? r0+tr : 2*R)-.03) return true;
    }
    return false;
  }
  // toKing: (x, y) is where a king stands or would stand
  function attackedBy(x, y, side, ign, targetRad = R, toKing = false){
    for (const e of pieces){
      if (!e.alive || e.side !== side || e.mv || (ign && ign.has(e))) continue;
      if (turns() && e.rest > 1) continue;
      if (reaches(e,x,y,ign,targetRad,toKing)) return e;
    }
    return null;
  }
  // Attacks on side's pieces (other than skip): pairs [attacker, target]
  function attacksOn(side, skip){
    const out = [];
    for (const m of pieces){
      if (!m.alive || m.side !== side || m === skip || m.air) continue;
      for (const e of pieces) if (e.alive && e.side !== side && !e.mv && !e.air && reaches(e,m.x,m.y,new Set([m]),rad(m),m.type === 'k')) out.push([e,m]);
    }
    return out;
  }
  // The enemy attacks on your OTHER pieces that action a would newly open up (a discovered attack), as [attacker, target] pairs.
  function exposes(p, a){
    if (!a || !a.valid) return [];
    const before = new Set(attacksOn(p.side,p).map(([e, m]) => pieces.indexOf(e)+'>'+pieces.indexOf(m)));
    const ox = p.x, oy = p.y, rook = a.rook, rx = rook && rook.x, ry = rook && rook.y;
    p.x = a.ex; p.y = a.ey; if (rook){ rook.x = a.rx; rook.y = a.ry; }
    for (const c of a.caps) c.alive = false;
    try { return attacksOn(p.side,p).filter(([e, m]) => !before.has(pieces.indexOf(e)+'>'+pieces.indexOf(m)) && !a.caps.includes(e)); }
    finally { p.x = ox; p.y = oy; if (rook){ rook.x = rx; rook.y = ry; } for (const c of a.caps) c.alive = true; }
  }
  // What piece p would do if it stood at (x, y) (default: where it is): the enemies it could take next,
  // the friendly pieces it would defend there, friendly pieces covering that spot, and enemy attackers threatening it.
  // If launch action act is passed, captured pieces act.caps are temporarily hidden and castling rook is moved.
  function influence(p, x, y, act){
    const ox = p.x, oy = p.y;
    if (x === undefined){ x = ox; y = oy; }
    const rook = act && act.rook, rx = rook && rook.x, ry = rook && rook.y;
    const caps = act && act.caps ? act.caps.filter(c => c.alive) : [];
    const attacks = [], guards = [], threats = [], covers = [];
    p.x = x; p.y = y;
    if (rook){ rook.x = act.rx; rook.y = act.ry; }
    for (const c of caps) c.alive = false;
    try {
      for (const q of pieces){
        if (!q.alive || q === p || q.air) continue;
        if (q.side !== p.side){
          if (reaches(p,q.x,q.y,new Set([q]),rad(q),q.type === 'k')) attacks.push(q);
          if (!q.mv && reaches(q,x,y,new Set([p]),rad(p),p.type === 'k')) threats.push(q);
        }
        else {
          if (!q.mv && reaches(q,x,y,new Set([p]),rad(p))) guards.push(q);
          if (q.type !== 'k' && reaches(p,q.x,q.y,new Set([q]),rad(q))) covers.push(q); // p would protect q from there
        }
      }
    } finally {
      p.x = ox; p.y = oy;
      if (rook){ rook.x = rx; rook.y = ry; }
      for (const c of caps) c.alive = true;
    }
    return {attacks, guards, threats, covers, defends: covers};
  }
  // a discrete set of sensible launches for piece p (every lane at several ranges, shots at enemies, castling)
  function candidates(p){
    const out = [];
    const ls = lanes(p);
    if (ls === null && p.type === 'n'){ for (const o of KN){ const a = resolveJump(p,o); if (a.valid) out.push(a); } return out; }
    if (p.type === 'k') for (const sg of [-1,1]){ const c = castleFor(p,sg); if (c) out.push(c); }
    if (p.type === 'k' && P.kingStep){
      for (const d of KSTEPS){ const a = kingStepTo(p,d); if (a.valid) out.push(a); }
      for (const q of pieces){
        if (!q.alive || q.air || q.side === p.side || !kingReaches(p,q.x,q.y)) continue;
        const a = aimAt(p,q.x,q.y);
        if (a && a.valid && a.caps.includes(q)) out.push(a);
      }
      return out;
    }
    if (ls === null){
      for (let i = 0; i < 16; i++){
        const ang = i*Math.PI/8, d = [Math.cos(ang),Math.sin(ang)];
        const w = P.wallBounces ? P.kingRange : Math.min(P.kingRange,wallDist(p.x,p.y,d));
        for (const f of [.55,1]){ const a = resolveLine(p,'line',d,w*f,undefined,P.kingRange); if (a.valid) out.push(a); }
      }
      for (const q of pieces){
        if (!q.alive || q.air || q.side === p.side) continue;
        if (Math.hypot(q.x-p.x,q.y-p.y) <= P.kingRange+rad(p)+rad(q)+.1){
          const a = aimAt(p,q.x,q.y);
          if (a && a.valid && a.caps.includes(q)) out.push(a);
        }
      }
      return out;
    }
    const spread = P.aimSpread*Math.PI/180;
    for (const ln of ls){
      const dirs = [ln.d];
      if (spread > 0){
        dirs.push(rotate(ln.d,spread),rotate(ln.d,-spread));
        for (const q of pieces){
          if (!q.alive || q.side === p.side || q.air) continue;
          const cx = q.x-p.x, cy = q.y-p.y, L = Math.hypot(cx,cy);
          if (L > ln.max+R) continue;
          const ang = Math.abs(Math.atan2(ln.d[0]*cy-ln.d[1]*cx,ln.d[0]*cx+ln.d[1]*cy));
          if (ang <= spread) dirs.push([cx/L,cy/L]);
        }
      }
      for (const d of dirs){
        const w = wallDist(p.x,p.y,d);
        const mx = P.wallBounces > 0 ? ln.max : Math.min(ln.max,w);
        if (mx < .1) continue;
        const ds = new Set();
        if (ln.slider && P.slideUntilHit) ds.add(mx);
        else {
          const hit = castRay(p.x,p.y,d,Math.min(mx,w),new Set([p]),p.side,rad(p));
          if (hit && hit.q.side !== p.side && ln.mode !== 'push') ds.add(Math.min(mx,hit.t+.5));
          if (ln.mode === 'push') ds.add(mx);
          else if (ln.mode === 'line') for (const f of [.25,.5,.75,1]) ds.add(Math.min(w,ln.max)*f);
          if (ln.mode === 'strike') ds.add(mx);
          if (P.wallBounces > 0 && ln.mode === 'line') ds.add(ln.max);
        }
        for (const dd of ds){ const a = resolveLine(p,ln.mode,d,dd,undefined,ln.max); if (a.valid) out.push(a); }
      }
    }
    return out;
  }

  // ================= player requests (the page's input, a network peer, the server) =================
  // Why action a by piece p can't happen right now, or null if it can. code lets the page react (flash the energy bar).
  function launchError(p, a){
    if (!a) return {code:'aim',text:'Can\u2019t go there'};
    if (!a.valid) return {code:'aim',text:a.mode === 'strike' ? (a.caps.length ? 'Too far in front: pawns strike to the side' : 'Pawns strike only at enemies') : 'Can\u2019t go there'};
    if (turns()){
      if (st.turn !== p.side || st.phase !== 'aim') return {code:'turn',text:'Not your turn'};
      if (p.rest > 0) return {code:'rest',text:'Resting for '+p.rest+(p.rest === 1 ? ' more turn' : ' more turns')};
    } else {
      if (p.cd > 0) return {code:'cooldown',text:'Still recovering'};
      if (energy[p.side] < a.cost) return {code:'energy',text:'Not enough energy'};
    }
    if (P.noSelfCheck && leavesKingAttacked(p, a)) return {code:'check',text:'That leaves your king in danger'};
    return null;
  }
  // noSelfCheck: would your king be attackable once launch a lands? Simulated without physics:
  // the piece (and a castling rook) jumps to its end spot and the pieces it would capture vanish.
  function leavesKingAttacked(p, a){
    const king = p.type === 'k' ? p : pieces.find(q => q.alive && q.type === 'k' && q.side === p.side);
    if (!king) return false;
    const ox = p.x, oy = p.y, r = a.rook, rx = r && r.x, ry = r && r.y;
    const caps = (a.caps || []).filter(c => c.alive);
    try {
      p.x = a.ex; p.y = a.ey;
      if (r){ r.x = a.rx; r.y = a.ry; }
      for (const c of caps) c.alive = false;
      return !!attackedBy(king.x, king.y, other(p.side), null, rad(king), true);
    } finally {
      p.x = ox; p.y = oy;
      if (r){ r.x = rx; r.y = ry; }
      for (const c of caps) c.alive = true;
    }
  }
  function legalLaunches(p){
    const c = candidates(p);
    return P.noSelfCheck ? c.filter(a => !leavesKingAttacked(p, a)) : c;
  }
  // A player's request, as sent over the network: {k:'l', i, x, y, b} launches piece i toward (x, y)
  // with flick boost b; {k:'e', i} takes en passant with pawn i. side is who sent it, as the server
  // knows it. Returns {ok:true} or {ok:false, error}.
  function request(side, it){
    if (!it || typeof it !== 'object') return {ok:false,error:'bad request'};
    if (st.over) return {ok:false,error:'game over'};
    if (st.count > 0) return {ok:false,error:'not started'};
    const p = pieces[it.i|0];
    if (!p || !p.alive || p.mv || p.air || p.side !== side) return {ok:false,error:'not your piece'};
    if (it.k === 'e'){
      if (!(st.qte && st.qte.side === side && st.qte.takers.includes(p))) return {ok:false,error:'no en passant'};
      return qteTake(p) ? {ok:true} : {ok:false,error:'too late'};
    }
    if (it.k !== 'l' || !isFinite(it.x) || !isFinite(it.y)) return {ok:false,error:'bad request'};
    const a = applyBoost(aimAt(p,+it.x,+it.y),it.b);
    const err = launchError(p,a);
    if (err) return {ok:false,error:err.text};
    launch(p,a);
    return {ok:true};
  }

  // ================= snapshots: the whole visible game as plain JSON =================
  function snapshot(){
    const idx = q => q ? pieces.indexOf(q) : -1;
    const Q = st.qte;
    return {
      run:st.running, pa:st.paused, ov:st.over, rs:st.reason, cn:r3(st.count), tm:st.timing, cq:st.cq ? {s:st.cq.side,t:r3(st.cq.t),m:st.cq.max} : null,
      tu:st.turn, ph:st.phase, e:[r3(energy.w),r3(energy.b)], c:[r3(clock.w),r3(clock.b)], sd:st.sd,
      pc:pieces.map(p => [p.type,p.side,r3(p.x),r3(p.y),p.alive?1:0,p.mv?1:0,r3(p.h),p.rest,r3(p.cd),p.air?1:0,p.moved?1:0]),
      cap:[captured.w.join(''),captured.b.join('')], ck:[idx(st.check.w),idx(st.check.b)],
      q:Q ? {t:idx(Q.target),k:Q.takers.map(idx),x:r3(Q.x),y:r3(Q.y),tt:r3(Q.t),mx:Q.max,s:Q.side} : null,
      l:st.last ? {j:st.last.jump,p:st.last.pts.map(v => [r3(v[0]),r3(v[1])])} : null,
      m:st.msg ? {x:st.msg.text,a:r3(st.msg.x),b:r3(st.msg.y),t:r3(st.msg.t)} : null
    };
  }

  return {
    pieces, energy, clock, captured, st,
    get P(){ return P; }, get R(){ return R; }, rad,
    setParams, turns, add, setup,
    lanes, wallDist, reflect, castRay, trace, strikeOk, costOf, resolveLine, resolveJump, rotate, laneDist, castleFor, aimAt,
    boostOf, flickExtra, applyBoost, launch, stop, qteCheck, qteEnd, qteTake, qteTick, capture, keepIn, pushOff, land, collide,
    kingsCheck, endGame, resign, physics, kingThreat, scanCheck, checkEscaped, checkFailed, checkTick, anyMoving, canMove,
    beginTurn, afterLaunch, update, fadeMsg, attackedBy, attacksOn, reaches, influence, exposes, candidates, launchError, request, snapshot,
  };
}

// Rebuilds a recorded server game: record = {params, seed, countdown, ticks, moves:[{t, s, r}]} where r is a
// request ({k:'l'|'e', ...}) or {k:'resign', reason}. onTick(game, movesApplied) runs after every tick.
// Returns the finished game instance. Used by the server's tests and by the review page.
function replay(record, onTick){
  const g = createGame({params:cleanParams(Object.assign({slimHitbox:1, captureLine:1, noSelfCheck:false, knightStaysOn:false, knightPicks:false, passBy:false, landCapture:false, turnsEvents:true, kingStep:false, kingTouch:false, centreReach:false, instantMate:false},record.params)), seed:record.seed});
  g.setup(); g.st.running = true;
  g.st.count = record.countdown ?? 3; // live games start with a countdown, and its ticks count
  let j = 0;
  const apply = () => {
    while (j < record.moves.length && record.moves[j].t === g.st.tick){
      const m = record.moves[j++];
      if (m.r.k === 'resign') g.resign(m.s,m.r.reason || undefined); else g.request(m.s,m.r);
    }
  };
  while (g.st.tick < record.ticks && !g.st.over){
    apply();
    if (g.st.over) break;
    g.update(TICK); g.fadeMsg(TICK);
    if (onTick) onTick(g,j);
  }
  apply();
  return g;
}

return {SCHEMA, PRESETS, DEFAULTS, cleanParams, replay, N, JUMP_T, TICK, PUCK_DRAW, VAL, COSTKEY, S2, ORTHO, DIAG, KN, FLICK_SLOW, FLICK_FAST,
  other, clamp, r3, mulberry32, createGame};
});
