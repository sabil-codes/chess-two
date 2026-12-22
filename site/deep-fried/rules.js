// site/deep-fried/rules.js: everything Deep Fried Chess adds on top of Squareless Chess, with no DOM and no drawing.
// The board itself is a normal turn-based game of engine/engine.js, which is used as it is and never changed. This file
// watches it, runs the eras, mobs, weapons, bounties, flags, grapples and events around it, and touches the pieces only
// through safe(): a change that would put a king in check, or leave the side to move with no launch, is taken back.
// So the chess stays legal whatever a mammoth does to it. Kings can't be hurt by anything but chess.
// UMD: window.DFRules / module.exports.
//
//   const D = create({E, AI, seed, mode: 'cpu'|'two'|'watch', side, level, kits: {w, b}, auto, start})
//     D.G  the engine's game        D.on(fn)  fn(event) for each thing that happens (the names are in EVENTS)
//     D.update(dt)                  run the world; stops by itself during contests and scenes
//     D.launch(p, x, y)             a player's launch: null when it was accepted, else why not
//     D.fire(side, x, y)            the kit's weapon, a free action
//     D.press(side, dir)            an answer in a grapple or the motorcade event. dir: 0 left, 1 up, 2 right, 3 down
//     D.duck()                      somebody pressed the duck       D.sceneDone(result)   the scene on screen has ended
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DFRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N = 8, other = s => s === 'w' ? 'b' : 'w', clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 40 }, HP = { p: 1, n: 2, b: 2, r: 3, q: 4, k: 99 }, POWER = { p: 1, n: 2, b: 2, r: 3, q: 4, k: 4 };
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const EVENTS = ['era', 'asteroid', 'spawn', 'mobhit', 'mobdie', 'mobact', 'shove', 'eaten', 'beam', 'abduct', 'return', 'spell', 'turn', 'reach', 'launch', 'land', 'capture', 'check',
    'shot', 'impact', 'hurt', 'noammo', 'bounty', 'claimed', 'ctf', 'flagtake', 'flagdrop', 'flagscore', 'flagtouch', 'contest', 'beat', 'press', 'contestend', 'jfk', 'jfkend', 'scene', 'aura', 'ammo', 'revive', 'over', 'extralife', 'invasion'];

  // The eras, in order. at: the progress they begin at. Progress is one per launch plus one for every 9 seconds, so a
  // slow thinker meets the dinosaurs too.
  const ERAS = [
    { id: 'dino', name: 'The Late Cretaceous', at: 0, year: '66,000,000 BC' },
    { id: 'ice', name: 'The Ice Age', at: 11, year: '20,000 BC' },
    { id: 'medieval', name: 'The Middle Ages', at: 21, year: '1348 AD' },
    { id: 'modern', name: 'The Present Day', at: 33, year: 'Now' },
    { id: 'heat', name: 'The Heat Death of the Server', at: 52, year: '10^100 AD' },
  ];
  // Mobs. r: size in squares. act: seconds between attacks.
  const MOBS = {
    raptor: { hp: 2, speed: 1.1, r: .3, act: 5, name: 'Velociraptor' },
    trex: { hp: 7, speed: .5, r: .62, act: 9, name: 'Tyrannosaurus Rekt' },
    ptero: { hp: 1, speed: 1.6, r: .4, act: 7, fly: 1, name: 'Pteranodon' },
    saber: { hp: 3, speed: 1.4, r: .4, act: 6, name: 'Saber-toothed cat' },
    mammoth: { hp: 9, speed: .55, r: .7, act: 9, name: 'Woolly mammoth' },
    witch: { hp: 3, speed: 1.2, r: .38, act: 6, fly: 1, name: 'Witch' },
    knight: { hp: 5, speed: .8, r: .4, act: 7, name: 'Sir Cumference' },
    peasant: { hp: 1, speed: .7, r: .26, act: 8, name: 'Peasant with a pitchfork' },
    grey: { hp: 2, speed: .9, r: .28, act: 7, name: 'Grey alien' },
    ufo: { hp: 10, speed: .9, r: .75, act: 5, fly: 1, name: 'Mothership' },
    drone: { hp: 1, speed: 1.7, r: .3, act: 6, fly: 1, name: 'Delivery drone' },
    scooter: { hp: 2, speed: 2.4, r: .34, act: 4, name: 'Rental scooter guy' },
  };
  const DINO = { raptor: 1, trex: 1, ptero: 1 };

  const KITS = [
    { id: 'montage', name: 'The Montage', weapon: 'No-Scope .420', kind: 'snipe', dmg: 2, blast: .34, shots: 1, spread: .1, eta: .12, grap: 0, about: 'One bullet. Three sixties. Zero scopes. Two damage.' },
    { id: 'basement', name: 'Basement Dweller', weapon: 'Lag Hose', kind: 'spray', dmg: .5, blast: .3, shots: 7, spread: .55, eta: .3, grap: -.12, about: 'Seven small bullets with 400 ms of ping. Bruises easily.' },
    { id: 'boomer', name: 'Weekend Dad', weapon: 'Boomer Stick', kind: 'boom', dmg: 1, blast: .95, shots: 1, spread: .25, eta: .2, grap: .06, about: 'Hits everything within a square. Asks who touched the thermostat.' },
    { id: 'gym', name: 'Leg Day Skipper', weapon: 'Thrown Kettlebell', kind: 'bell', dmg: 1, blast: .5, shots: 1, spread: .15, eta: .8, grap: .3, about: 'Best grappler in the game. Shoves what it hits.' },
    { id: 'vape', name: 'Cloud Wizard 420', weapon: 'Fog Machine', kind: 'cloud', dmg: 0, blast: 1.25, shots: 1, spread: .2, eta: .9, grap: 0, about: 'Everyone in the cloud forgets what they were doing. Sleeps a turn.' },
    { id: 'quant', name: 'The Quant', weapon: 'Closed-Form Mortar', kind: 'mortar', dmg: 2, blast: 1.05, shots: 1, spread: .3, eta: 2.1, grap: -.05, about: 'Solves the trajectory analytically. Forgets the wind.' },
  ];
  const kitOf = id => KITS.find(k => k.id === id) || KITS[0];
  const SUBS = ['armbar', 'triangle', 'choke', 'kimura', 'guillotine'];

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function create(o) {
    const E = o.E, AI = o.AI, rng = mulberry(o.seed || 420), rnd = (a, b) => a + rng() * (b - a), pick = l => l[Math.floor(rng() * l.length)];
    const subs = []; let bursts = 0;
    const emit = (type, d) => { const ev = Object.assign({ type, t: D.t }, d); for (const f of subs) f(ev); return ev; };
    const P = E.cleanParams({ timing: 'turns', clockMin: 30, increment: 10 });
    const G = E.createGame({ params: P, seed: o.seed || 420, hooks: { over: (winner, reason) => { if (/^Checkmate/.test(reason) && D.lives[other(winner)] > 0 && !D.last) { D.last = { side: other(winner), winner, reason }; return; } D.over = { winner, reason }; emit('over', { winner, reason }); } } });
    const st = G.st; 
    const D = { G, t: 0, plies: 0, era: -1, eraT: 0, pending: null, mobs: [], shots: [], away: [], bounty: { w: null, b: null }, ctf: null, contest: null, scene: null, over: null, asteroid: 0,
      ammo: { w: 3, b: 3 }, cool: { w: 0, b: 0 }, lives: { w: 1, b: 1 }, last: null, skip: 0, aura: { w: 0, b: 0 }, streak: { w: 0, b: 0 }, kits: { w: kitOf(o.kits && o.kits.w), b: kitOf(o.kits && o.kits.b) }, mode: o.mode || 'cpu', side: o.side || 'w',
      level: o.level || 'normal', auto: !!o.auto, stats: { mobs: 0, shots: 0, grapples: 0, jfk: '', trial: '', flags: { w: 0, b: 0 } }, seen: {}, flying: null, duckOut: false };
    D.on = f => { subs.push(f); return D; };
    D.isCpu = s => D.mode === 'watch' || D.mode === 'cpu' && s !== D.side;
    D.progress = () => D.plies + D.t / 9;
    G.setup();
    G.pieces.forEach((p, i) => { p.df = { id: i, hp: HP[p.type], max: HP[p.type], grappled: false, frog: 0, sleep: 0, bounty: 0, flag: false, x: p.x, y: p.y }; });
    if (o.start) D.t = o.start * 9;
    const aiState = { recent: [], idle: 0 }; let think = 1.2, gunT = 6, lastContest = -9, wasCheck = { w: false, b: false };

    const alive = s => G.pieces.filter(p => p.alive && (!s || p.side === s));
    const calm = () => !D.pending && st.phase === 'aim' && !G.anyMoving() && !st.over;
    const free = (x, y, r, but) => x > .5 && x < 7.5 && y > .5 && y < 7.5 && !G.pieces.some(q => q.alive && q !== but && hyp(q.x - x, q.y - y) < (r || .92));

    // A change to the pieces from outside the chess. Taken back (false) if it breaks the chess.
    function safe(fn) {
      if (!calm()) return false;
      const was = G.pieces.map(p => [p.x, p.y, p.alive, p.rest]), a = !!G.kingThreat('w'), b = !!G.kingThreat('b');
      fn();
      const w2 = !!G.kingThreat('w'), b2 = !!G.kingThreat('b');
      if (w2 !== a && w2 || b2 !== b && b2 || !G.canMove(st.turn)) { G.pieces.forEach((p, i) => { [p.x, p.y, p.alive, p.rest] = was[i]; }); return false; }
      if (st.sel && !st.sel.alive) { st.sel = null; st.aim = null; }
      G.scanCheck(); return true;
    }
    D.safe = safe;
    const gain = (side, n, why) => { D.aura[side] += n; emit('aura', { side, n, why }); };
    const load = (side, n) => { D.ammo[side] = Math.min(6, D.ammo[side] + n); emit('ammo', { side, n }); };
    D.award = (side, n, why) => { gain(side, n, why); if (n > 0) load(side, 1); };

    function shove(p, dx, dy, k, by) {
      if (p.type === 'k') return false; const l = hyp(dx, dy) || 1;
      for (const s of [k, k * .6, k * .3]) { const x = clamp(p.x + dx / l * s, .46, 7.54), y = clamp(p.y + dy / l * s, .46, 7.54);
        if (free(x, y, .9, p) && safe(() => { p.x = x; p.y = y; })) { emit('shove', { p, by }); return true; } }
      return false;
    }
    // Damage to a piece from a weapon or a claw. A piece out of health leaves the board; a king has plot armour.
    function hurt(p, n, side, how) {
      if (!p.alive || p.type === 'k') { if (p.alive) emit('hurt', { p, n: 0, how: 'plot armour' }); return false; }
      if (p.df.hp - n > .01) { p.df.hp -= n; emit('hurt', { p, n, how }); return false; }
      if (!safe(() => { p.alive = false; })) { p.df.hp = .5; emit('hurt', { p, n: 0, how: 'plot armour' }); return false; }
      G.captured[other(p.side)].push(p.type); p.df.hp = 0;
      gone(p, side, how); return true;
    }
    function gone(p, side, how) {
      if (p.df.flag) dropFlag(p);
      emit('capture', { p, by: null, side, how, power: POWER[p.type], streak: side ? ++D.streak[side] : 0 }); if (side) D.streak[other(side)] = 0;
      if (side) gain(side, VAL[p.type] * 100, 'deleted a ' + NAME[p.type]);
      claim(p, side);
    }
    function claim(p, side) { if (D.bounty[p.side] !== p) return; D.bounty[p.side] = null; if (side && side !== p.side) { gain(side, p.df.bounty, 'bounty'); load(side, 3); emit('claimed', { p, side, n: p.df.bounty }); } }
    function revive(side, why) { // the newest lost piece that isn't a queen comes back in its own half
      const list = G.captured[other(side)], i = Math.max(list.lastIndexOf('n'), list.lastIndexOf('b'), list.lastIndexOf('p'), list.lastIndexOf('r')); if (i < 0) return null;
      const p = G.pieces.find(q => !q.alive && q.side === side && q.type === list[i] && !D.away.some(a => a.p === q)); if (!p) return null;
      return place(p, side) ? (list.splice(i, 1), p.df.hp = p.df.max, p.df.grappled = false, emit('revive', { p, why }), p) : null;
    }
    // Each king has one extra life: the first checkmate moves it somewhere it can't be taken. If there is no such place, it is over.
    function extraLife() {
      const { side, winner, reason } = D.last, k = G.pieces.find(p => p.type === 'k' && p.side === side); D.last = null; D.lives[side] = 0; const x0 = k.x, y0 = k.y; st.over = null; st.reason = '';
      for (let i = 0; i < 160; i++) { const x = rnd(.6, 7.4), y = rnd(.6, 7.4); if (!free(x, y, .95, k)) continue; k.x = x; k.y = y; if (!G.kingThreat(side) && G.canMove(side)) { k.moved = true; st.check[side] = null; wasCheck[side] = false; G.beginTurn(side); emit('extralife', { p: k, side }); turned(); return; } }
      k.x = x0; k.y = y0; G.endGame(winner, reason);
    }
    function place(p, side) {
      for (let k = 0; k < 40; k++) { const x = rnd(.6, 7.4), y = side === 'w' ? rnd(4.6, 7.3) : rnd(.7, 3.4); if (free(x, y, .95) && safe(() => { p.alive = true; p.x = x; p.y = y; p.mv = null; p.rest = 0; })) return true; }
      return false;
    }

    // ---------- mobs ----------
    let mobId = 0;
    function spawn(kind, x, y) {
      const K = MOBS[kind], edge = rng() < .5 ? -.9 : 8.9;
      const m = { id: ++mobId, kind, K, hp: K.hp, x: x === undefined ? edge : x, y: y === undefined ? rnd(2, 6) : y, a: 0, state: 'walk', st: 0, act: rnd(2.5, K.act), tx: rnd(1, 7), ty: rnd(2, 6), eaten: 0, hit: 0, born: D.t };
      D.mobs.push(m); emit('spawn', { m }); return m;
    }
    D.spawn = spawn;
    function hitMob(m, n, side, how) {
      if (m.hp <= 0) return; m.hp -= n; m.hit = 1; emit('mobhit', { m, n, side, how });
      if (m.hp <= .01) { m.hp = 0; m.state = 'die'; m.st = 0; D.stats.mobs++; emit('mobdie', { m, side, how }); if (side) { gain(side, 50 * m.K.hp, m.K.name); if (m.K.hp >= 2) load(side, 1); }
        for (const a of D.away) if (a.m === m) a.back = 0; }
    }
    const near = (m, f) => { let b = null, d = 99; for (const p of G.pieces) if (p.alive && p.type !== 'k' && (!f || f(p))) { const e = hyp(p.x - m.x, p.y - m.y); if (e < d) { d = e; b = p; } } return [b, d]; };
    function mobTick(m, dt) {
      m.st += dt; m.hit = Math.max(0, m.hit - dt * 4); if (m.state === 'die') return m.st < 1.2;
      if (m.state !== 'walk') { // an attack under way
        if (m.state === 'charge') { m.x += Math.sin(m.a) * 4.2 * dt; m.y += Math.cos(m.a) * 4.2 * dt;
          for (const p of alive()) if (hyp(p.x - m.x, p.y - m.y) < m.K.r + .42 && !m.done.has(p)) { m.done.add(p); const s = Math.sign((p.x - m.x) * Math.cos(m.a) - (p.y - m.y) * Math.sin(m.a)) || 1; shove(p, Math.cos(m.a) * s, -Math.sin(m.a) * s, .7, m); }
          if (m.x < -1.4 || m.x > 9.4 || m.y < -1.4 || m.y > 9.4) { m.state = 'walk'; m.tx = rnd(1, 7); m.ty = rnd(2, 6); m.act = m.K.act; } return true; }
        if (m.st > (m.state === 'beam' ? 3.2 : .7) && !m.fired) { m.fired = true; strike(m); }
        if (m.st > (m.state === 'beam' ? 3.6 : 1.3)) { m.state = 'walk'; m.act = m.K.act * rnd(.8, 1.3); m.tx = rnd(1, 7); m.ty = rnd(1.5, 6.5); }
        return true;
      }
      m.act -= dt;
      let [p, d] = near(m); if (m.act < 2 && p) { m.tx = p.x; m.ty = p.y; }
      const dx = m.tx - m.x, dy = m.ty - m.y, l = hyp(dx, dy) || 1;
      if (l > .1) { const want = Math.atan2(dx, dy); let e = want - m.a; e = Math.atan2(Math.sin(e), Math.cos(e)); m.a += clamp(e, -5 * dt, 5 * dt); const v = m.K.speed * Math.min(1, l) * dt; if (m.act > 2 || l > m.K.r + .35) { m.x += dx / l * v; m.y += dy / l * v; } }
      else { m.tx = rnd(1, 7); m.ty = rnd(1.5, 6.5); }
      if (m.act <= 0 && calm()) { begin(m, p, d); }
      return true;
    }
    function begin(m, p, d) {
      m.fired = false; m.st = 0; m.p = p; if (!p) { m.act = 3; return; }
      if (m.kind === 'mammoth' || m.kind === 'scooter' || m.kind === 'knight') { m.state = 'charge'; m.done = new Set(); m.a = Math.atan2(p.x - m.x, p.y - m.y); emit('mobact', { m, p, kind: 'charge' }); return; }
      if (m.kind === 'grey' || m.kind === 'ptero') { const [q, e] = near(m, z => z.type !== 'q'); if (!q || e > 2.6) { m.act = 1; return; } m.p = q; m.state = 'beam'; if (m.kind === 'ptero') m.st = 2.3; emit('beam', { m, p: q }); return; }
      if (!m.K.fly && d > m.K.r + 1.1) { m.act = 1.2; return; }
      m.state = 'attack'; if (m.kind === 'witch') m.p = pick(alive().filter(q => q.type !== 'k')); m.a = Math.atan2(m.p.x - m.x, m.p.y - m.y); emit('mobact', { m, p: m.p, kind: m.kind });
    }
    function strike(m) {
      const p = m.p; if (!p || !p.alive || !calm()) return;
      const dx = p.x - m.x, dy = p.y - m.y;
      if (m.kind === 'trex') { if ((p.type === 'p' || p.type === 'n') && m.eaten < 2 && safe(() => { p.alive = false; })) { m.eaten++; G.captured[other(p.side)].push(p.type); emit('eaten', { p, m }); gone(p, null, 'eaten'); } else shove(p, dx, dy, .7, m); }
      else if (m.kind === 'grey') { if (safe(() => { p.alive = false; })) { if (p.df.flag) dropFlag(p); D.away.push({ p, m, back: 14 }); emit('abduct', { p, m }); } }
      else if (m.kind === 'ptero') { for (let k = 0; k < 12; k++) { const x = clamp(p.x + rnd(-1.6, 1.6), .5, 7.5), y = clamp(p.y + rnd(-1.6, 1.6), .5, 7.5); if (free(x, y, .95, p) && safe(() => { p.x = x; p.y = y; })) { emit('shove', { p, by: m }); break; } } }
      else if (m.kind === 'witch') { const kind = pick(['frog', 'swap', 'frog', 'tiny']);
        if (kind === 'swap') { const q = pick(alive(p.side).filter(z => z !== p && z.type !== 'k')); if (q && safe(() => { const a = [p.x, p.y]; p.x = q.x; p.y = q.y; q.x = a[0]; q.y = a[1]; })) emit('spell', { m, p, q, kind }); }
        else if (p.type !== 'q' && safe(() => { p.rest = Math.max(p.rest, 2); })) { p.df.frog = kind === 'frog' ? 2 : 0; p.df.tiny = kind === 'tiny' ? 2 : 0; emit('spell', { m, p, kind }); } }
      else if (m.kind === 'saber') { shove(p, dx, dy, .5, m); hurt(p, 1, null, 'mauled'); }
      else if (m.kind === 'ufo') { emit('impact', { x: p.x, y: p.y, kind: 'laser', r: .4 }); hurt(p, 1, null, 'zapped'); }
      else if (m.kind === 'drone') { emit('impact', { x: p.x, y: p.y, kind: 'parcel', r: .4 }); shove(p, rnd(-1, 1), rnd(-1, 1), .5, m); }
      else shove(p, dx, dy, .4, m);
    }
    function wipe(test, how) { for (const m of D.mobs.slice()) if (!test || test(m)) hitMob(m, 99, null, how); }

    // ---------- the weapon ----------
    D.canFire = side => !D.over && !D.contest && !D.scene && D.ammo[side] > 0 && D.cool[side] <= 0;
    D.fire = function (side, x, y) {
      if (!D.canFire(side)) { if (D.ammo[side] <= 0) emit('noammo', { side }); return false; }
      const K = D.kits[side]; D.ammo[side]--; D.cool[side] = 1.1; D.stats.shots++;
      const from = { x: 4 + (side === D.side ? 1.2 : -1.2), y: side === 'w' ? 9 : -1 };
      for (let i = 0; i < K.shots; i++) { const a = rng() * 6.283, r = K.spread * Math.sqrt(rng()), s = { side, K, kind: K.kind, from, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, t: 0, eta: K.eta + i * .07, i }; D.shots.push(s); emit('shot', { s, side, first: !i }); }
      return true;
    };
    function shotTick(s, dt) {
      s.t += dt; if (s.t < s.eta) return true; const { K, x, y, side } = s; emit('impact', { x, y, kind: K.kind, r: K.blast, side });
      for (const m of D.mobs) if (m.state !== 'die' && hyp(m.x - x, m.y - y) < K.blast + m.K.r) hitMob(m, Math.max(.5, K.dmg * 1.5), side, K.weapon);
      for (const p of alive(other(side))) { const d = hyp(p.x - x, p.y - y); if (d > K.blast + .3) continue;
        if (K.kind === 'cloud') { if (p.type !== 'k' && safe(() => { p.rest = Math.max(p.rest, 2); })) { p.df.sleep = 2; emit('spell', { p, kind: 'sleep' }); } continue; }
        const dead = hurt(p, K.dmg, side, K.weapon); if (!dead && (K.kind === 'bell' || K.kind === 'boom')) shove(p, p.x - x || rnd(-1, 1), p.y - y || (side === 'w' ? -1 : 1), .6, null); }
      return false;
    }

    // ---------- grapples and the motorcade: answer the prompts in time ----------
    // Each beat asks each side for a direction. An answer counts from 0 to 1 by how close to the middle of its window it
    // was; a wrong or missing one counts nothing. The bar moves by the difference: +1 is the attacker (or White) all the way.
    function contest(kind, d) {
      const n = kind === 'jfk' ? 9 : 6, gap = kind === 'jfk' ? .95 : 1.15, beats = [];
      for (let i = 0; i < n; i++) beats.push({ at: 1.5 + gap * i, dir: { w: Math.floor(rng() * (kind === 'jfk' ? 4 : 3)), b: Math.floor(rng() * (kind === 'jfk' ? 4 : 3)) }, q: { w: null, b: null }, shut: false });
      const c = D.contest = Object.assign({ kind, t: 0, beats, win: .42, bar: 0, beat: -1, end: 1.5 + gap * n + .1, sub: pick(SUBS), plan: { w: [], b: [] }, done: false }, d);
      const skill = { easy: .4, normal: .6, hard: .78, master: .9 }[D.level] || .6;
      for (const s of ['w', 'b']) if (D.isCpu(s)) c.plan[s] = beats.map(b => rng() < skill ? b.at + (rng() - .5) * (1.05 - skill) * .8 : null);
      emit('contest', { c }); return c;
    }
    D.press = function (side, dir) {
      const c = D.contest; if (!c || c.done) return 0; let b = null; for (const x of c.beats) if (x.q[side] === null && Math.abs(c.t - x.at) <= c.win && (!b || Math.abs(c.t - x.at) < Math.abs(c.t - b.at))) b = x;
      if (!b) return 0; const q = b.dir[side] === dir ? Math.max(.25, 1 - Math.abs(c.t - b.at) / c.win) : 0; b.q[side] = q; emit('press', { side, q, dir, i: c.beats.indexOf(b) }); return q;
    };
    function contestTick(dt) {
      const c = D.contest; c.t += dt;
      if (D.auto && c.kind === 'grapple') c.t = Math.max(c.t, c.end - .5);
      for (const s of ['w', 'b']) c.plan[s].forEach((t, i) => { if (t !== null && c.t >= t) { c.plan[s][i] = null; if (!D.auto) D.press(s, c.beats[i].dir[s]); } });
      c.beats.forEach((b, i) => { if (b.shut || c.t < b.at + c.win) return; b.shut = true; const up = c.kind === 'jfk' ? 'w' : c.att, a = b.q[up] || 0, e = b.q[other(up)] || 0;
        c.bar = clamp(c.bar + (a - e) * (c.kind === 'jfk' ? .22 : .3), -1, 1); c.beat = i; emit('beat', { i, a, e, bar: c.bar, c }); });
      if (!c.done && (c.t >= c.end + .3 || Math.abs(c.bar) >= 1)) { c.done = true; c.t2 = 0; c.up = c.bar >= (c.kind === 'jfk' ? 0 : -.02); c.quiet = c.beats.every(b => !b.q.w && !b.q.b); emit('contestend', { c }); }
      if (c.done) { c.t2 += dt; if (c.t2 > 2.6) { D.contest = null; (c.kind === 'jfk' ? jfkOver : grappleOver)(c); } }
    }
    function grappleOver(c) {
      const { p, a, q } = c; lastContest = D.plies; D.stats.grapples++; q.df.grappled = true;
      if (c.up) { gain(p.side, 250, 'submission: ' + c.sub); go(p, a); }
      else { gain(q.side, 400, 'escaped the ' + c.sub); D.plies++; G.afterLaunch(); turned(); }
    }
    function jfkOver(c) {
      const r = c.quiet ? 'drove past' : c.up ? 'saved' : 'launched'; D.stats.jfk = r; emit('jfkend', { result: r });
      if (c.quiet) return; const s = c.up ? 'w' : 'b'; gain(s, 1963, c.up ? 'saved the motorcade' : 'motorcade disrupted'); load(s, 2); revive(s, 'jfk');
    }
    D.jfk = () => { if (D.seen.jfk || D.contest || D.scene || D.over) return false; D.seen.jfk = 1; emit('jfk', {}); contest('jfk', {}); return true; };

    // ---------- launches ----------
    const why = (p, a) => { const e = G.launchError(p, a); return e ? e.text : null; };
    D.launch = function (p, x, y) { if (D.contest || D.scene || D.over || D.pending) return 'Busy'; const a = G.aimAt(p, x, y), e = why(p, a); if (e) return e; request(p, a); return null; };
    function request(p, a) {
      const q = a.caps[0];
      if (q && !q.df.grappled && p.type !== 'k' && q.type !== 'k' && !st.check[p.side] && !G.kingThreat(p.side) && D.plies - lastContest > 4 && rng() < (q.type === 'p' ? .3 : .85)) {
        const c = contest('grapple', { p, a, q, att: p.side }), g = D.kits[p.side].grap - D.kits[q.side].grap + (VAL[p.type] - VAL[q.type]) * .02; c.bar = clamp(g, -.45, .45); return; }
      go(p, a);
    }
    // a player's hand has to reach the piece first (site/deep-fried/hands.js): 'reach' now, the launch itself REACH later
    const REACH = o.reach === undefined ? .55 : o.reach;
    function go(p, a) {
      const q = a.caps[0]; D.pending = { p, a, t: REACH }; emit('reach', { p, q, ranged: !!q && hyp(q.x - p.x, q.y - p.y) > 2.4, x: a.ex, y: a.ey, t: REACH, jump: a.mode === 'jump' });
      if (REACH <= 0) start();
    }
    function start() {
      const { p, a } = D.pending; D.pending = null;
      D.flying = { p, a, hit: new Set(), caps: G.pieces.filter(q => q.alive).length, x: p.x, y: p.y };
      const q = a.caps[0], far = q ? hyp(q.x - p.x, q.y - p.y) : 0;
      emit('launch', { p, q, ranged: !!q && far > 2.4, x: a.ex, y: a.ey, d: a.dist, jump: a.mode === 'jump' }); G.launch(p, a); D.plies++;
    }
    function flight() {
      const f = D.flying; if (!f) return; const p = f.p;
      for (const m of D.mobs) if (m.state !== 'die' && !f.hit.has(m) && !(p.h > .5) && hyp(m.x - p.x, m.y - p.y) < m.K.r + .34) { f.hit.add(m); hitMob(m, { p: 2, n: 3, b: 3, r: 5, q: 9, k: 4 }[p.type], p.side, NAME[p.type]); if (m.kind === 'witch' && p.type === 'b' && !D.seen.trial) D.seen.want = 1; }
      for (const q of G.pieces) if (!q.alive && q.df.live && !D.away.some(a => a.p === q)) { q.df.live = false; if (q.df.flag) dropFlag(q);
        const s = p.side; emit('capture', { p: q, by: p, side: s, how: 'chess', power: POWER[q.type], streak: ++D.streak[s] }); D.streak[other(s)] = 0; gain(s, VAL[q.type] * 100, 'took a ' + NAME[q.type]); claim(q, s); }
      if (st.phase !== 'moving' || st.over) { D.flying = null; emit('land', { p }); landed(p); turned(); }
    }
    function turned() {
      if (st.over) return; const s = st.turn; think = rnd(.7, 1.5);
      for (const p of alive(s)) { if (p.df.frog) p.df.frog--; if (p.df.tiny) p.df.tiny--; if (p.df.sleep) p.df.sleep--; }
      if (D.plies % 4 < 2) load(s, 1);
      emit('turn', { side: s }); const c = !!st.check[s]; if (c && !wasCheck[s]) emit('check', { side: s }); wasCheck[s] = c; wasCheck[other(s)] = false;
      const m = z => alive(z).reduce((a, p) => a + (p.type === 'k' ? 0 : VAL[p.type]), 0), w = m('w'), b = m('b');
      if (!w && !b) G.endGame('draw', 'Two kings, no pieces. They went for brunch.');
      else if (D.plies >= 200) G.endGame(w === b ? 'draw' : w > b ? 'w' : 'b', 'The server closed. The side with more material keeps the lobby.');
    }

    // ---------- capture the flag and bounties ----------
    function startCtf() { D.ctf = { w: { x: 7.3, y: 4.75, by: null }, b: { x: .7, y: 3.25, by: null }, until: D.plies + 12, t: 100, score: { w: 0, b: 0 } }; emit('ctf', { on: true }); }
    D.startCtf = startCtf;
    function landed(p) {
      const c = D.ctf; if (!c || !p.alive) return; const mine = c[p.side], f = c[other(p.side)];
      if (!f.by && hyp(p.x - f.x, p.y - f.y) < .62) { f.by = p; p.df.flag = true; emit('flagtake', { p, side: p.side }); gain(p.side, 150, 'stole the flag'); }
      else if (!mine.by && hyp(p.x - mine.x, p.y - mine.y) < .5) emit('flagtouch', { p });
      if (p.df.flag && (p.side === 'w' ? p.y >= 5.4 : p.y <= 2.6)) { p.df.flag = false; D.stats.flags[p.side]++; c.score[p.side]++; emit('flagscore', { p, side: p.side }); gain(p.side, 1000, 'flag captured'); load(p.side, 3); revive(p.side, 'flag'); endCtf(p.side); }
    }
    function dropFlag(p) { p.df.flag = false; if (!D.ctf) return; const f = D.ctf[other(p.side)]; f.by = null; f.x = clamp(p.x, .6, 7.4); f.y = clamp(p.y, .6, 7.4); emit('flagdrop', { p, x: f.x, y: f.y }); }
    function endCtf(winner) { for (const p of G.pieces) p.df.flag = false; D.ctf = null; emit('ctf', { on: false, winner: winner || null }); }
    function bounty() { for (const s of ['w', 'b']) { const l = alive(s).filter(p => p.type !== 'k' && p.type !== 'p'); if (!l.length || D.bounty[s] && D.bounty[s].alive) continue; const p = pick(l); D.bounty[s] = p; p.df.bounty = pick([420, 690, 1337, 6700, 4100]); emit('bounty', { p, n: p.df.bounty }); } }

    // ---------- the show, in order ----------
    const once = (k, at, f) => { if (!D.seen[k] && D.progress() >= at) { D.seen[k] = 1; if (at < D.skip) return false; f(); return true; } return false; };
    const wave = l => { for (const [k, n] of l) for (let i = 0; i < n; i++) spawn(k); };
    function setEra(i) { const from = D.era; D.era = i; D.eraT = 0; emit('era', { i, id: ERAS[i].id, name: ERAS[i].name, year: ERAS[i].year, from }); D.duckOut = ERAS[i].id === 'medieval'; }
    function scene(id, d) { D.scene = Object.assign({ id, t: 0 }, d); emit('scene', D.scene); }
    D.sceneDone = function (r) { const s = D.scene; if (!s) return; D.scene = null; if (s.id === 'trial') verdict(s, r || 'acquitted'); };
    D.duck = function () { if (!D.duckOut || D.seen.trial || D.contest || D.scene || D.over || !calm()) return false; return trial(); };
    function trial() { const l = alive(st.turn).filter(p => p.type !== 'k' && p.type !== 'p'); if (!l.length) return false; D.seen.trial = 1; D.duckOut = false; scene('trial', { p: pick(l) }); return true; }
    function verdict(s, r) { const p = s.p; D.stats.trial = r; if (!p.alive) return;
      if (r === 'guilty') { if (safe(() => { p.rest = Math.max(p.rest, 2); })) { p.df.frog = 3; emit('spell', { p, kind: 'newt' }); } } else { p.df.hp = p.df.max += 1; gain(p.side, 1692, 'not a witch'); } }
    function timeline() {
      const g = D.progress();
      if (D.era < 0 || D.skip && ERAS[D.era].at < D.skip) { setEra(Math.max(0, ERAS.findIndex(e => e.at === D.skip))); return; }
      once('d1', 1, () => wave([['raptor', 3]])); once('b1', 3, bounty); once('d2', 4, () => wave([['trex', 1], ['ptero', 1]])); once('d3', 7, () => wave([['raptor', 2], ['ptero', 1]]));
      if (D.era === 0 && !D.asteroid && g >= 9.4) { D.asteroid = 7; emit('asteroid', { phase: 'warn', eta: 7 }); }
      once('i1', 12, () => wave([['saber', 2]])); once('i2', 14, () => wave([['mammoth', 1]])); once('c0', 15, () => { emit('invasion', { n: 2, scouts: true }); wave([['grey', 2]]); }); once('i3', 17, () => { wave([['mammoth', 1], ['saber', 1]]); bounty(); });
      if (D.era === 1 && g >= ERAS[2].at) { wipe(m => m.K && (m.kind === 'saber' || m.kind === 'mammoth'), 'the thaw'); setEra(2); }
      once('m1', 22, () => wave([['witch', 2], ['peasant', 3]])); once('ctf', 23.5, startCtf); once('m2', 26, () => wave([['knight', 1], ['witch', 1]])); once('m3', 29, () => { bounty(); wave([['peasant', 3], ['knight', 1]]); });
      if (D.seen.want && !D.seen.trial && calm() && D.era === 2) { D.seen.want = 0; trial(); return; }
      if (D.era === 2 && g >= ERAS[3].at) { wipe(m => m.kind === 'witch' || m.kind === 'knight' || m.kind === 'peasant', 'the Enlightenment'); setEra(3); }
      if (D.era >= 3 && calm() && once('pundit', 34, () => scene('pundit', {}))) return;
      once('o1', 36, () => wave([['drone', 2], ['scooter', 1]]));
      if (D.era >= 3 && !D.seen.jfk && g >= 38 && calm()) { D.jfk(); return; }
      once('a1', 41, () => { emit('invasion', { n: 5 }); wave([['ufo', 1], ['grey', 4]]); }); once('ctf2', 45, () => { startCtf(); bounty(); }); once('o2', 47, () => wave([['scooter', 2], ['drone', 2]]));
      if (D.era === 3 && g >= ERAS[4].at) setEra(4);
      if (D.era === 4 && D.mobs.length < 5 && D.eraT > (D.next || 3)) { D.next = D.eraT + 14; wave([[pick(Object.keys(MOBS)), 1], [pick(Object.keys(MOBS)), 1], [pick(['grey', 'raptor', 'witch']), 1]]); bounty(); }
    }
    D.setEra = setEra; // straight to an era: what belongs before it is left out
    D.goEra = i => { D.t = Math.max(D.t, (ERAS[i].at - D.plies) * 9); D.skip = ERAS[i].at; };

    // ---------- the computer ----------
    function flagMove(side) { // it plays for the flag too, when a launch gets there and the piece is not simply lost
      const c = D.ctf; if (!c || rng() < .35) return null; const f = c[other(side)], out = [];
      for (const p of alive(side)) { if (p.rest || p.type === 'k') continue; const goal = p.df.flag ? null : f.by ? undefined : f; if (goal === undefined) continue;
        for (const a of G.candidates(p).concat(goal ? [G.aimAt(p, goal.x, goal.y)] : [])) { if (!a || G.launchError(p, a)) continue; const ok = goal ? hyp(a.ex - goal.x, a.ey - goal.y) < .6 : side === 'w' ? a.ey >= 5.4 : a.ey <= 2.6; if (ok) out.push([a, VAL[p.type]]); } }
      out.sort((u, v) => u[1] - v[1]); return out.length ? out[0][0] : null;
    }
    function cpu(dt) {
      if (!calm()) return;
      for (const s of ['w', 'b']) if (D.isCpu(s)) { gunT -= dt; if (gunT <= 0 && D.canFire(s)) { gunT = rnd(6, 13) * (D.mode === 'watch' ? .6 : 1); const ms = D.mobs.filter(m => m.state !== 'die'), ps = alive(other(s)).filter(p => p.type !== 'k'); const t = ms.length && rng() < .6 ? pick(ms) : ps.length ? pick(ps) : null; if (t) D.fire(s, t.x + rnd(-.2, .2), t.y + rnd(-.2, .2)); } }
      if (!D.isCpu(st.turn)) return; think -= dt; if (think > 0) return;
      const best = !st.check[st.turn] && flagMove(st.turn) || AI.chooseBestTurnMove(E, G, st.turn, D.level, aiState).best;
      if (best) { aiState.recent = [G.pieces.indexOf(best.p) + ':' + best.ex.toFixed(1)].concat(aiState.recent).slice(0, 6); request(best.p, best); } else { D.plies++; G.afterLaunch(); turned(); }
    }

    // ---------- one step ----------
    D.update = function (dt) {
      if (D.last) extraLife();
      if (D.over) { D.mobs = D.mobs.filter(m => mobTick(m, dt)); return; }
      if (D.scene) { D.scene.t += dt; return; }
      if (D.contest) { contestTick(dt); return; }
      D.t += dt; D.eraT += dt; for (const s of ['w', 'b']) D.cool[s] = Math.max(0, D.cool[s] - dt);
      for (const p of G.pieces) if (p.alive) p.df.live = true;
      if (D.pending && (D.pending.t -= dt) <= 0) start();
      G.update(dt); flight(); if (D.over || D.last) return;
      D.shots = D.shots.filter(s => calm() || s.t + dt < s.eta ? shotTick(s, dt) : true);
      D.mobs = D.mobs.filter(m => mobTick(m, dt));
      if (D.asteroid > 0) { D.asteroid -= dt; if (D.asteroid <= 0) { D.asteroid = -1; emit('asteroid', { phase: 'impact' }); wipe(m => DINO[m.kind], 'an asteroid'); setEra(1); } }
      for (const a of D.away.slice()) { a.back -= dt; if (a.back <= 0 && calm() && place(a.p, a.p.side)) { D.away.splice(D.away.indexOf(a), 1); emit('return', { p: a.p }); } else if (a.back < -1) a.back = -.2; }
      if (D.ctf) { D.ctf.t -= dt; if (D.ctf.t <= 0 || D.plies >= D.ctf.until) endCtf(null); }
      timeline(); if (!D.contest && !D.scene) cpu(dt);
    };
    return D;
  }
  return { create, ERAS, MOBS, KITS, kitOf, VAL, NAME, EVENTS, SUBS };
});
