// What the animals do with themselves on the page: sleeping in the beds and curling up at night, using the things in the
// house, paddling, sitting with friends, and asking for today's wishes. The rules are in zoo/living.js and the server keeps
// them; everything here is only shown. zoo/game.js makes one of these (ZooLivingView.make) and calls it once a frame.
(function (root){
  'use strict';
  const V = {}, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), big = () => root.ZooSettings ? root.ZooSettings.big() : 1; // less movement, larger text (settings.js)
  const NIGHT_OWLS = new Set(['owl', 'bat', 'hedgehog', 'raccoon', 'skunk', 'mole']); // up at night, dozing after lunch
  const DIGGERS = new Set(['mole', 'bunny', 'fennec', 'skunk']);
  V.hour = null; // tests can set the time of day here; otherwise it is the keeper's own clock

  // small pictures for the wish bubbles: one letter, one colour
  const INK = { r: '#ff5d6c', R: '#c93a4c', g: '#4db160', G: '#2f8a4a', y: '#ffd166', o: '#ff9f43', b: '#5bb6e6', B: '#2f87c4', w: '#ffffff', n: '#8a5a40', p: '#ff8fb0', v: '#9d8df1', k: '#4a3540' };
  const ICONS = {
    berries: ['...g.....', '..gG.....', '.rr.vv...', 'rwrrvwv..', 'rrrvvvv..', '.rr.vv...', '...rr....', '..rwrr...', '...rr....'],
    fruit: ['....G....', '...Gg....', '.rrnrr...', 'rwrrrrr..', 'rwrrrrR..', 'rrrrrrR..', 'rrrrrRR..', '.rrrRR...', '..r.R....'],
    greens: ['...g.g...', '..ggggg..', '.ggwgggg.', '.gggggwg.', '.gGgggGg.', '..gGgGg..', '...www...', '...www...', '....w....'],
    fish: ['.........', '...bb....', '.bbbbb..b', 'bkbbbbbbb', 'bbbbBbbb.', 'bbbBbbbbb', '.bbbbb..b', '...BB....', '.........'],
    bugs: ['.k.....k.', '..k...k..', '..ggGgg..', '.gggGggg.', 'kgwgGgwgk', '.gggGggg.', 'kgggGgggk', '..ggGgg..', '.k.....k.'],
    honey: ['..nnnnn..', '..nnnnn..', '.ooooooo.', '.oyyyyyo.', '.oywwwyo.', '.oywwwyo.', '.oyyyyyo.', '.oyyyyyo.', '..ooooo..'],
    milk: ['...pp....', '..pppp...', '...nn....', '..wwww...', '..wbbw...', '..wwww...', '..wbbw...', '..wwww...', '..wwww...'],
    pond: ['....b....', '....b....', '...bbb...', '..bwbbb..', '..bwbbb..', '..bbbbB..', '...bBB...', '.........', 'bb.bbb.bb'],
    walk: ['..n......', '.nnn..n..', '.nnn.nnn.', '..n..nnn.', '......n..', '..nn.....', '.nnnn....', '.nnnn....', '..nn.....'],
    cuddle: ['.........', '.pp...pp.', 'pwpp.pppp', 'pwppppppp', 'ppppppppp', '.ppppppp.', '..ppppp..', '...ppp...', '....p....'],
    game: ['....y....', '....y....', '...yyy...', 'yyyywyyyy', '.yywyyyy.', '..yyyyy..', '..yyyyy..', '.yyy.yyy.', '.y.....y.'],
    nap: ['vvvv.....', '...v.....', '..v......', '.v.......', 'vvvv.vvv.', '.......v.', '......v..', '.....vvv.', '.........'],
    slide: ['yy.......', 'yygg.....', 'nyygg....', 'n.ngg....', 'nnngggg..', 'n.n.gggg.', 'nnn...ggg', 'n.n....gg', 'n.n......'],
    tub: ['...ww....', '.w.wwbw..', 'wwb.w.ww.', '.........', 'nnnnnnnnn', '.wwwwwww.', '.wwwwwww.', '..wwwww..', '..n...n..'],
    ball: ['..rrrr...', '.rrwwrr..', 'rrwwwwrr.', 'rrwwwwrr.', 'wwrrrrww.', 'wwrrrrww.', '.wwrrww..', '..wwww...', '.........'],
    fire: ['....o....', '...oo....', '...ooo.o.', '.o.oyoo..', '.oooyyoo.', '.ooyyyoo.', '.ooywyoo.', '..oywyo..', '...oyo...'],
    fishes: ['wwwwwwwww', 'wbbbbbbbw', 'wboobbbbw', 'wbooobybw', 'wboobbbbw', 'wbbbbyybw', 'wgbbbbbgw', 'wgbbbbbgw', 'nnnnnnnnn'],
    pal: ['.pp...bb.', 'pppp.bbbb', 'pkpk.kbkb', 'pppp.bbbb', '.pp.r.bb.', 'ppprrrbbb', 'pppprbbbb', 'ppp...bbb', '.........'],
  };
  const made = {};
  V.icon = function (id){
    if (made[id]) return made[id];
    const c = document.createElement('canvas'); c.width = c.height = 9; const g = c.getContext('2d');
    (ICONS[id] || ICONS.cuddle).forEach((row, y) => { for (let x = 0; x < 9; x++) if (INK[row[x]]){ g.fillStyle = INK[row[x]]; g.fillRect(x, y, 1, 1); } });
    return made[id] = c;
  };
  V.ICONS = ICONS;

  // How the things in the house are used. at: places on it, in pixels from its top left corner (feet). z: drawn after the
  // thing (0.5) or before it, so it hides the feet (-0.5). front: beside it on the floor below instead. pose: 4 asleep, 5 sitting.
  const USES = {
    bed: { at: [[8, 12]], z: 0.5, pose: 5, sleep: 1 }, basket: { at: [[8, 12]], z: 0.5, pose: 5, sleep: 1 }, beanbag: { at: [[8, 12]], z: 0.5, pose: 5, sleep: 1 },
    sofa: { at: [[9, 12], [23, 12]], z: 0.5, pose: 5, sleep: 1 }, blanket: { at: [[8, 13], [24, 13]], z: 0, pose: 5, sleep: 1 }, fort: { at: [[11, 31], [23, 31]], z: 0.5, pose: 5, sleep: 1 },
    rug: { at: [[9, 13], [23, 17], [14, 28]], z: 0, pose: 5, sleep: 2 }, heartrug: { at: [[10, 13], [22, 13], [16, 25]], z: 0, pose: 5, sleep: 2 },
    fireplace: { front: 1, pose: 5, sleep: 3, say: 'warm' }, tank: { front: 1, pose: 5, look: 1 }, shelf: { front: 1, pose: 5, book: 1 }, window: { front: 1, pose: 5, look: 1 }, nest: { front: 1, pose: 5, eggs: 1 },
    tub: { at: [[10, 12], [22, 12]], z: -0.5, pose: 0, splash: 1 }, clawtub: { at: [[10, 12], [22, 12]], z: -0.5, pose: 0, splash: 1 }, // house: from here on, the new furniture
    bigbed: { at: [[10, 24], [22, 24]], z: 0.5, pose: 5, sleep: 1 }, canopy: { at: [[10, 24], [22, 24]], z: 0.5, pose: 5, sleep: 1 }, cloudbed: { at: [[9, 12], [23, 12]], z: 0.5, pose: 5, sleep: 1 }, tent: { at: [[16, 29]], z: 0.5, pose: 5, sleep: 1 },
    bigsofa: { at: [[10, 12], [24, 12], [38, 12]], z: 0.5, pose: 5, sleep: 1 }, armchair: { at: [[8, 12]], z: 0.5, pose: 5, sleep: 1 }, pouf: { at: [[8, 12]], z: 0.5, pose: 5, sleep: 1 }, chair: { at: [[8, 12]], z: 0.5, pose: 5 }, stool: { at: [[8, 12]], z: 0.5, pose: 5 }, rockhorse: { at: [[8, 12]], z: 0.5, pose: 5, swing: 1 },
    ballpit: { at: [[10, 22], [22, 24]], z: -0.5, pose: 0, splash: 1 }, bookcase: { front: 1, pose: 5, book: 1 }, telescope: { front: 1, pose: 5, look: 1 }, sash: { front: 1, pose: 5, look: 1 }, bigwindow: { front: 1, pose: 5, look: 1 }, archwindow: { front: 1, pose: 5, look: 1 }, porthole: { front: 1, pose: 5, look: 1 }, mirror: { front: 1, pose: 5, look: 1 },
    ...Object.fromEntries(['plainrug', 'stripedrug', 'flowerrug', 'starrug', 'pawrug', 'rainbowrug', 'bigrug', 'sheepskin'].map(id => [id, { at: id === 'sheepskin' ? [[16, 13]] : [[10, 14], [24, 26]], z: 0, pose: 5, sleep: 2 }])), slide: { at: [[4, 15]], z: 0.5, pose: 0, slide: 1 },
    ball: { at: [[8, 14]], z: 0.5, pose: 0, ball: 1 }, yarn: { at: [[8, 14]], z: 0.5, pose: 0, ball: 1 }, cactus: { front: 1, pose: 0, boop: 1 },
    // outdoors (zoo/places.js), when there are any
    swings: { at: [[9, 13], [23, 13]], z: 0.5, pose: 5, swing: 1 }, sandbox: { at: [[10, 15], [22, 26]], z: 0, pose: 5, dig: 1 }, bench: { at: [[9, 12], [23, 12]], z: 0.5, pose: 5 }, lovebench: { at: [[9, 12], [23, 12]], z: 0.5, pose: 5 }, haybales: { at: [[9, 11], [23, 11]], z: 0.5, pose: 5, sleep: 2 },
  };

  V.make = function (C){
    const Z = root.ZooSim, A = root.ZooArt, L = Z.living, LV = Z.LV, T = C.T, pets = C.pets, me = C.me, $ = s => document.querySelector(s);
    const rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
    const S = () => C.state(), nameOf = a => a.name || Z.kindName(a), animal = id => S().animals.find(a => a.id === id);
    const fine = a => { const m = Z.mood(a); return m === 'ok' || m === 'happy'; };

    // ---------- the time of day where the keeper is ----------
    const hour = () => { if (V.hour != null) return V.hour; const d = new Date(C.now()); return d.getHours() + d.getMinutes() / 60; };
    // 0 by day, 1 at night, in between at dusk and dawn
    const night = () => { const h = hour(), pp = root.ZooPlacesPage; if (pp && pp.darkAt) return pp.darkAt(h); return h >= 21 || h < 5.5 ? 1 : h >= 19 ? (h - 19) / 2 : h < 7 ? (7 - h) / 1.5 : 0; };
    function bedtime(a){ // nobody goes to bed at quite the same time, so an evening visit still finds someone up
      const h = hour();
      if ((a.genes.kind || [a.sp]).some(k => NIGHT_OWLS.has(k))) return h >= 12 + (a.id % 3) * 0.5 && h < 15;
      const to = 21 + (a.id * 7 % 6) * 0.5 + (a.nature === 'sleepy' ? -1 : a.nature === 'showoff' || a.nature === 'brave' ? 0.5 : 0), up = 6 + (a.id * 5 % 5) * 0.4 + (a.nature === 'sleepy' ? 1 : 0);
      return h >= to || h < up;
    }
    const asleep = (a, p, t) => !(p && p.up > t) && (L.napping(a, C.now()) || bedtime(a) && fine(a));

    // ---------- finding the way ----------
    const BH = root.ZooBuild, X = root.ZooBuildArt; // house: rooms, turned furniture (zoo/build.js)
    // the other places (zoo/places.js, zoo/places-page.js), when the game has them
    const PL = root.ZooPlaces, PP = root.ZooPlacesPage, ground = () => PP ? PP.ground(C.view()) : A.yard();
    const size = () => { if (C.view() === 'house'){ const d = BH.dims(); return [d.w, d.h]; } /* house */ const d = PP ? PP.dims(C.view()) : A.YARD; return [d.w, d.h]; };
    let wetFor = null, wetNow = null;
    const wetTiles = () => { const y = ground().water; if (y !== wetFor){ wetFor = y; wetNow = new Set(y.map(w => w[0] + ',' + w[1])); } return wetNow; };
    const wet = (x, y) => C.view() !== 'house' && wetTiles().has(x + ',' + y);
    const walk = (x, y, a) => C.walkable(x, y) || !!a && Z.swims(a) && wet(x, y);
    const tile = (x, y) => [Math.floor(x / T), Math.floor(y / T)];
    // over tiles, breadth first; the last one may be taken up by the thing it is going to
    function way(fx, fy, tx, ty, a){
      const [W, H] = size(), s = tile(fx, fy), e = tile(tx, ty), key = (x, y) => y * W + x, prev = new Map([[key(s[0], s[1]), null]]), q = [s];
      for (let i = 0; i < q.length; i++){
        const [x, y] = q[i]; if (x === e[0] && y === e[1]) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(k) || !(nx === e[0] && ny === e[1]) && !walk(nx, ny, a)) continue;
          prev.set(k, [x, y]); q.push([nx, ny]);
        }
      }
      if (!prev.has(key(e[0], e[1]))) return null;
      const out = []; let c = e; while (c){ out.unshift([(c[0] + 0.5) * T, (c[1] + 0.8) * T]); c = prev.get(key(c[0], c[1])); }
      out.shift(); out.pop(); out.push([tx, ty]); return out;
    }

    // ---------- things to do ----------
    // p.act: {k, key, x, y, z, pose, dur, use, uid, face, t0}: t0 is set on arrival. One animal to a spot (key).
    const taken = key => { for (const p of pets.values()) if (p.act && p.act.key === key) return true; return false; };
    // what stands in the place on the screen: the house's things, or the outdoor ones that are here
    const thingsHere = () => C.view() === 'house' ? BH.things() : (S().outdoor && S().outdoor.placed || []).filter(q => q.at === C.view());
    function spotsOn(q){ // the free spots of one placed thing
      const u = USES[q.item], d = Z.BY_DECOR[q.item] || PL && PL.BY_OUT && PL.BY_OUT[q.item]; if (!u || !d) return [];
      const inn = !!q.room, qw = inn ? q.w : d.w, qh = inn ? q.h : d.h; // house: q is a thing in a room, maybe turned
      const at = u.front ? Array.from({ length: qw }, (_, i) => [i * T + 8, (d.wall ? q.room.y + 2 - q.y : qh) * T + 12]).filter(([x, y]) => C.walkable(...tile(q.x * T + x, q.y * T + y))) : inn && q.f ? u.at.map(([x, y]) => X.spot(q.item, q.f, x, y)) : u.at;
      return at.map(([x, y], i) => ({ key: q.uid + ':' + i, uid: q.uid, use: q.item, x: q.x * T + x, y: q.y * T + y, z: u.front ? 0 : u.z > 0 ? (q.y + qh) * T - (q.y * T + y) + u.z : u.z < 0 ? (q.y + qh) * T - 1 - (q.y * T + y) + u.z : 0, pose: u.pose })).filter(o => !taken(o.key) && ![...pets.values()].some(q => q.where === C.view() && q.act && q.act.t0 != null && q.act.uid !== o.uid && Math.hypot(q.x - o.x, q.y - o.y) < 12));
    }
    const useSpots = ids => thingsHere().filter(q => ids.includes(q.item)).flatMap(spotsOn);
    function start(a, p, act, now){
      const path = now ? [] : way(p.x, p.y, act.x, act.y, a);
      if (!path) { if (!act.must) return false; } // walled in: it simply hops over
      p.act = Object.assign({ dur: 8, t0: null }, act); p.path = path || [[act.x, act.y]]; p.wait = 0;
      if (now){ p.x = act.x; p.y = act.y; p.path = []; }
      return true;
    }
    const stop = (p, wait = 1) => { p.act = null; p.path = null; p.wait = wait; };
    const free = (x, y, a) => walk(...tile(x, y), a);
    // somewhere to lie down: its own bed, a free one, a rug, the fire, then next to somebody it likes
    function bedFor(a, p){
      if (C.view() === 'house'){
        const own = a.bed && BH.things().find(q => q.uid === a.bed), mine = own ? spotsOn(own) : [];
        if (mine.length) return mine[0];
        for (const n of [1, 2, 3]){ const l = useSpots(Object.keys(USES).filter(k => USES[k].sleep === n)); if (l.length) return any(l); }
      }
      if (C.view() === 'nursery' && PL){ const l = PL.mapOf('nursery').things.filter(q => q.k === 'C').map((q, i) => ({ key: 'crib' + i, x: q.x * T + 16, y: q.y * T + 12, z: 6 })).filter(o => !taken(o.key)); if (l.length) return any(l); }
      const hay = C.view() === 'house' ? [] : useSpots(['haybales']); if (hay.length) return any(hay);
      for (const f of L.friendsOf(S(), a)){ const o = pets.get(f.a.id); if (o && o.where === p.where && o.act && o.act.k === 'sleep') for (const s of [18, -18]) if (free(o.x + s, o.y, a) && !crowded(o.x + s, o.y, p)) return { key: 'by:' + f.a.id + s, x: o.x + s, y: o.y }; }
      if (wet(...tile(p.x, p.y))) return { key: 'at:' + a.id, x: p.x, y: p.y };
      for (let i = 0; i < 12; i++){ const s = C.randomSpot(a.where, a); if (Math.hypot(s.x - p.x, s.y - p.y) < 6 * T && !crowded(s.x, s.y, p)) return { key: 'at:' + a.id, x: s.x, y: s.y }; }
      return { key: 'at:' + a.id, x: p.x, y: p.y };
    }
    const crowded = (x, y, me_) => { for (const o of pets.values()) if (o !== me_ && o.where === C.view() && Math.hypot(o.x - x, o.y - y) < 15) return true; return false; };
    // what an animal with nothing to do does next
    function idea(a, p, t){
      if (!fine(a)) return null; // hungry, poorly or sad ones wander slowly, as before
      const r = Math.random(), house = C.view() === 'house', kinds = a.genes.kind || [a.sp];
      const pals = L.friendsOf(S(), a).filter(f => { const o = pets.get(f.a.id); return f.near && o && !o.act && fine(f.a) && !(o.up > t); });
      if (r < 0.3 && pals.length){
        const f = any(pals), o = pets.get(f.a.id);
        if (!house && Math.random() < 0.45 && !wet(...tile(o.x, o.y))) return () => chase(a, p, f.a, o);
        const s = [14, -14].find(d => free(o.x + d, o.y, a)); if (s) return () => sit(a, p, f.a, o, s);
      }
      if (house && r < 0.8){
        const l = useSpots(Object.keys(USES).filter(k => k !== 'nest' || S().eggs.length)); if (l.length) return () => { const s = any(l), u = USES[s.use]; return start(a, p, Object.assign({ k: 'use', dur: u.slide ? 10 : u.boop ? 2.4 : rnd(8, 16) }, s)); };
      }
      const out = house || r > 0.5 ? [] : useSpots(['swings', 'sandbox', 'bench', 'lovebench', 'haybales']);
      if (out.length) return () => start(a, p, Object.assign({ k: 'use', dur: rnd(8, 16) }, any(out)));
      if (!house && r < 0.62){
        if (Z.swims(a) && ground().water.length && Math.random() < 0.6){ const w = any(ground().water); return () => start(a, p, { k: 'paddle', key: 'w' + w, x: (w[0] + 0.5) * T, y: (w[1] + 0.8) * T, dur: rnd(4, 9) }); }
        if (kinds.some(k => DIGGERS.has(k)) && Math.random() < 0.5 && !wet(...tile(p.x, p.y))) return () => start(a, p, { k: 'dig', key: 'dig' + a.id, x: p.x, y: p.y, dur: 5 });
        return () => start(a, p, { k: 'rest', key: 'rest' + a.id, x: p.x, y: p.y, dur: rnd(4, 9), pose: 5 });
      }
      return null;
    }
    function sit(a, p, b, o, s){
      if (!start(a, p, { k: 'pal', key: 'pal' + a.id, x: o.x + s, y: o.y, dur: 9, pose: 5, face: s > 0 ? -1 : 1, with: b.id })) return false;
      o.act = { k: 'pal', key: 'pal' + b.id, x: o.x, y: o.y, dur: 16, pose: 5, face: s > 0 ? 1 : -1, t0: C.t(), with: a.id }; o.path = null; return true;
    }
    function chase(a, p, b, o){
      const s = C.randomSpot(a.where); if (!start(a, p, { k: 'chase', key: 'ch' + a.id, x: s.x, y: s.y, dur: 0.6, with: b.id })) return false;
      o.act = { k: 'follow', key: 'fo' + b.id, x: o.x, y: o.y, dur: 7, t0: C.t(), with: a.id }; o.path = null; return true;
    }

    // ---------- one frame ----------
    let clockT = 0;
    function update(dt, t){
      clockT = t;
      for (const a of S().animals){
        const p = pets.get(a.id); if (!p || p.where !== C.view() || p.held) continue; // held: the monkey's side story has it (zoo/monkey-view.js)
        const slow = Z.mood(a) === 'wilting' || a.sick ? 0.4 : root.ZooFeel ? root.ZooFeel.slow(a) : 1; // feelings: the sad ones trail along
        if (C.open() === 'pet:' + a.id && !(p.act && p.act.t0 != null)){ p.path = null; p.act = null; p.wait = 1; p.going = false; continue; } // being looked at
        const act = p.act, sleepy = asleep(a, p, t);
        if (act && act.uid && !thingsHere().some(q => q.uid === act.uid)){ stop(p); continue; } // it was put away
        if (sleepy && !(act && act.k === 'sleep') && !(act && act.must)){ const s = bedFor(a, p); start(a, p, Object.assign({}, s, { k: 'sleep', pose: 4, must: true, dur: 1e9 }), p.fresh !== false); p.fresh = false; continue; }
        p.fresh = false;
        if (act && act.k === 'follow'){
          const o = pets.get(act.with); if (!o || !o.act || t - act.t0 > act.dur){ stop(p); continue; }
          const d = Math.hypot(o.x - p.x, o.y - p.y); p.going = d > 13;
          if (p.going){ const w = p.trail = (p.trail || []); if (!w.length || Math.hypot(w[w.length - 1][0] - o.x, w[w.length - 1][1] - o.y) > 10) w.push([o.x, o.y]); go(p, w, 42 * slow * dt); }
          continue;
        }
        p.trail = null;
        if (p.path && p.path.length){
          p.going = true; go(p, p.path, (act && act.k === 'chase' ? 44 : a.stage === 0 ? 16 : 22) * (act && act.must && act.k !== 'sleep' ? 1.7 : 1) * slow * dt);
          if (!p.path.length && act) { act.t0 = t; if (act.face) p.face = act.face; }
          continue;
        }
        p.going = false;
        if (act){
          if (act.t0 == null) act.t0 = t;
          if (act.k === 'sleep' ? !sleepy : t - act.t0 > act.dur) { settleOff(p, act); if (p.act === act) stop(p, act.k === 'sleep' ? 2 : rnd(0.5, 2)); }
          continue;
        }
        if (p.wait > 0){ p.wait -= dt; continue; }
        const f = idea(a, p, t); if (f && f()) continue;
        const s = C.randomSpot(a.where, a); p.wait = rnd(0.5, 2);
        if (Math.hypot(s.x - p.x, s.y - p.y) < 7 * T){ const w = way(p.x, p.y, s.x, s.y, a); if (w) { p.path = w; p.act = null; p.wait = rnd(1.5, 5); } }
      }
      walkies(t);
      effects(dt);
    }
    function go(p, path, step){
      while (path.length && step > 0){
        const [x, y] = path[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.5) p.face = dx < 0 ? -1 : 1;
        if (d <= step){ p.x = x; p.y = y; path.shift(); step -= d; } else { p.x += dx / d * step; p.y += dy / d * step; step = 0; }
      }
    }
    // down from the slide: it is at the bottom now, not at the steps
    function settleOff(p, act){ const u = USES[act.use]; if (u && u.slide){ const q = tile(act.x + 24, act.y + 8); if (C.walkable(q[0], q[1])){ p.x = act.x + 24; p.y = (q[1] + 0.8) * T; } } }

    // ---------- how it looks while it does it ----------
    // for drawPet in game.js: the frame to draw, a shift in pixels, a lean, and whether there is a shadow
    function pose(a, p, t){
      const act = p.act, on = act && act.t0 != null && !p.going; if (!on) return p.going ? { moving: true } : null;
      const still = calm(); if (still) t = act.t0; // less movement (settings.js): it sits at its place and plays quietly
      const k = t - act.t0, u = USES[act.use] || {}, out = { still: true, fr: act.pose >= 4 ? act.pose : undefined, dx: 0, dy: 0 };
      const inPond = wet(...tile(p.x, p.y));
      if (act.k === 'sleep'){ out.dy = Math.sin(t * 1.4 + a.id) > 0.3 ? 0 : 0.5; out.shade = !act.uid; if (inPond) out.fr = 2; return out; }
      if (inPond && out.fr === 5) out.fr = undefined;
      if (act.k === 'pal') out.rot = (p.face > 0 ? 1 : -1) * (0.05 + Math.max(0, Math.sin(k * 2.2)) * 0.09);
      if (act.k === 'dig'){ out.fr = Math.floor(t * 9) % 2 ? 3 : 1; out.dy = 2; out.rot = 0.18 * p.face; if (Math.random() < 0.3) puff(p.x + p.face * 8, p.y - 1, ['#8a5a40', '#a8734f', '#6b4a3a'], -p.face * rnd(8, 24), -rnd(14, 34)); }
      if (act.k === 'hug') out.dy = -Math.abs(Math.sin(k * 5)) * 2;
      if (u.splash){ out.fr = Math.floor(t * 3) % 2 ? 1 : 0; out.dy = Math.sin(t * 5 + a.id) * 1; if (Math.random() < 0.12) puff(p.x + rnd(-9, 9), p.y - 8, ['#bfe7ff', '#ffffff', '#8ecae6'], rnd(-10, 10), -rnd(12, 30)); if (Math.random() < 0.03) bubble(p.x + rnd(-8, 8), p.y - 10); }
      if (u.swing){ const q = Math.sin(k * 2.4); out.dx = q * 3; out.dy = -5 - Math.abs(q) * 2; out.rot = -q * 0.22; }
      if (u.dig && Math.random() < 0.06) puff(p.x + rnd(-6, 6), p.y - 1, ['#f2d9a0', '#e8c784'], rnd(-14, 14), -rnd(12, 26));
      if (u.slide){ // up the steps, a wobble at the top, down, and round again
        const c = k % 3.4; p.face = c < 2.4 ? 1 : -1;
        if (c < 0.9){ out.dy = -12 * Math.floor(c / 0.9 * 4) / 4; out.fr = Math.floor(t * 8) % 2 ? 3 : 0; }
        else if (c < 1.4){ out.dy = -12; out.rot = Math.sin(c * 22) * 0.07; out.fr = 5; }
        else if (c < 2.1){ const q = (c - 1.4) / 0.7; out.dx = 24 * q * q; out.dy = -12 + 12 * q * q; out.fr = 5; out.rot = 0.22; }
        else if (c < 2.4){ out.dx = 24; out.fr = 1; }
        else { out.dx = 24 * (1 - (c - 2.4)); out.dy = 2; out.fr = Math.floor(t * 8) % 2 ? 3 : 0; }
      }
      if (u.ball){ const b = roll(act.uid, t), back = roll(act.uid, t - 0.22); out.dx = back[0] * 0.8 + (b[0] > back[0] ? -7 : 7); p.face = b[0] >= back[0] ? 1 : -1; out.fr = Math.floor(t * 8) % 2 ? 3 : 0; out.dy = -Math.max(0, Math.sin(t * 6)) * 3; }
      if (u.boop){ if (k < 1){ out.dx = Math.max(0, Math.sin(k * 3.1)) * 2; } else if (k < 1.5) out.dy = -Math.sin((k - 1) * 6.28) * 9; else out.fr = 2; } // a cactus is a lesson learned once a day
      if (u.look) out.dx = Math.round(Math.sin(k * 0.8) * 2);
      if (act.pose === 5 && (t + a.id) % 5 < 0.16) out.dy = 0.6;
      return out;
    }
    // a ball somebody is playing with rolls to and fro as far as there is floor
    function roll(uid, t){
      if (calm()) return [0, 0];
      const q = BH.things().find(x => x.uid === uid); if (!q) return [0, 0];
      const l = C.walkable(q.x - 1, q.y) ? 15 : 2, r = C.walkable(q.x + 1, q.y) ? 15 : 2, s = Math.sin(t * 1.7);
      return [s > 0 ? s * r : s * l, -Math.abs(Math.sin(t * 5.1)) * 4];
    }
    function nudge(uid, t){ for (const p of pets.values()) if (p.act && p.act.uid === uid && p.act.t0 != null && !p.going && USES[p.act.use].ball) return roll(uid, t); return [0, 0]; }
    const depth = p => p.act && p.act.t0 != null && !p.going ? p.y + (p.act.z || 0) : p.y;
    const quiet = (a, p, t) => fine(a) && (p.act && p.act.k === 'sleep' || !!L.wishOf(S(), a.id));

    function cloud(g, x, y, img){ if (root.ZooWorldArt && root.ZooNeeds) return root.ZooNeeds.cloud(g, img, x - 2, y - 2); g.fillStyle = '#4a3540'; g.fillRect(x - 2, y - 1, 13, 11); g.fillRect(x - 1, y - 2, 11, 13); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 11, 11); g.drawImage(img, x, y); g.fillStyle = '#4a3540'; g.fillRect(x - 3, y + 11, 3, 3); g.fillStyle = '#fff'; g.fillRect(x - 2, y + 12, 1, 1); }
    function over(g, a, p, t, size){
      const x = Math.round(p.x), y = Math.round(p.y);
      if (p.act && p.act.k === 'sleep' && p.act.t0 != null){ // z z z
        const k = calm() ? 0.3 : (t * 0.45 + a.id * 0.37) % 1; g.globalAlpha = k < 0.2 ? k * 5 : 1 - (k - 0.2) / 0.8; g.drawImage(A.icon('zzz'), x - 12 + Math.sin(k * 6) * 2, y - 22 - k * 13); g.globalAlpha = 1; return;
      }
      const w = L.wishOf(S(), a.id); if (w && fine(a)) cloud(g, x + 6, Math.round(y - size - 9 + (calm() ? 0 : Math.sin(t * 2 + a.id) * 1.2)), V.icon(w.k === 'food' ? w.food : w.k));
      const u = p.act && p.act.t0 != null && USES[p.act.use];
      if (u && u.book){ g.fillStyle = '#8a3a5a'; g.fillRect(x - 5, y - 6, 10, 6); g.fillStyle = '#fff8e7'; g.fillRect(x - 4, y - 7, 4, 5); g.fillRect(x + 1, y - 7, 4, 5); }
      if (p.act && p.act.k === 'pal' && p.act.t0 != null){ const o = pets.get(p.act.with); if (o && o.act && o.act.with === a.id && o.act.t0 != null && !o.going && p.x < o.x && Math.abs(o.x - p.x) < 24){ const b = 1 + (Math.sin(t * 5) > 0.5 ? 1 : 0), hx = Math.round((p.x + o.x) / 2), hy = Math.round(Math.min(p.y, o.y) - 32 + Math.sin(t * 2)); g.drawImage(A.icon('happy'), hx - 4 - b / 2, hy - b, 9 + b, 9 + b); } }
    }

    // ---------- little bits in the air ----------
    const bits = [];
    function puff(x, y, cols, vx, vy){ if (!calm() && bits.length < 90) bits.push({ x, y, vx, vy, c: any(cols), t: 0, d: 0.6, g: 90 }); }
    function bubble(x, y){ if (!calm() && bits.length < 90) bits.push({ x, y, vx: rnd(-3, 3), vy: -9, c: '#ffffff', t: 0, d: 2, g: 0, ring: 1 }); }
    function hearts(id, n = 6){ const p = pets.get(id); if (p) for (let i = 0; i < n; i++) bits.push({ x: p.x + rnd(-10, 10), y: p.y - rnd(14, 26), vx: rnd(-6, 6), vy: -rnd(10, 22), c: 'heart', t: -i * 0.09, d: 1.3, g: 0 }); }
    function effects(dt){ for (let i = bits.length - 1; i >= 0; i--){ const b = bits[i]; b.t += dt; if (b.t > b.d){ bits.splice(i, 1); continue; } if (b.t > 0){ b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; } } }
    let warm = null;
    function halo(){
      if (warm) return warm; const col = '255,186,110';
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(0.4, `rgba(${col},0.45)`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
      return warm = c;
    }
    // after everything else in the world: bits, then the night
    function after(g, t){
      for (const b of bits){ if (b.t < 0) continue; g.globalAlpha = Math.min(1, (b.d - b.t) * 2.5);
        if (b.c === 'heart') g.drawImage(A.icon('happy'), b.x - 4, b.y - 4); else if (b.ring){ g.fillStyle = b.c; g.fillRect(b.x - 1, b.y - 2, 3, 1); g.fillRect(b.x - 1, b.y + 2, 3, 1); g.fillRect(b.x - 2, b.y - 1, 1, 3); g.fillRect(b.x + 2, b.y - 1, 1, 3); } else { g.fillStyle = b.c; g.fillRect(b.x, b.y, 2, 2); } }
      g.globalAlpha = 1;
      dusk(g);
    }
    // Evening in the house: a see-through picture of soft light over the room, made once and laid over each frame in one piece
    // until the hour or a lamp changes. The plain wall of dark round the room is part of the still ground (duskRound). Outdoors
    // zoo/places-page.js has the night.
    let sky = null, seen = '';
    const DARK = n => `rgba(34,22,70,${0.36 * n})`;
    const evening = () => C.view() === 'house' ? Math.round(night() * 32) / 32 : 0;
    // house: the light is painted for the whole house at once, however many rooms, and only its place on the screen follows the camera
    const FINE = 1.5, ROUND = 24;
    function roomBox(cv, c){ const k = cv.width / c.w, d = BH.dims(), x = Math.floor((-ROUND - c.x) * k), y = Math.floor((-ROUND - c.y) * k); return { x, y, w: Math.ceil((d.w * T + ROUND - c.x) * k) - x, h: Math.ceil((d.h * T + ROUND - c.y) * k) - y, d }; }
    function duskRound(g){
      const n = evening(); if (!n) return; const cv = g.canvas, b = roomBox(cv, C.cam()), cl = (v, m) => Math.max(0, Math.min(m, v)), x0 = cl(b.x, cv.width), x1 = cl(b.x + b.w, cv.width), y0 = cl(b.y, cv.height), y1 = cl(b.y + b.h, cv.height);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = DARK(n); g.fillRect(0, 0, cv.width, y0); g.fillRect(0, y1, cv.width, cv.height - y1); g.fillRect(0, y0, x0, y1 - y0); g.fillRect(x1, y0, cv.width - x1, y1 - y0); g.restore();
    }
    function dusk(g){
      const n = evening(); if (!n) return;
      const lamps = BH.things().filter(q => q.d.lamp && !q.off), b = roomBox(g.canvas, C.cam()), now = [b.d.w, b.d.h, n, lamps.map(q => q.item + q.x + ',' + q.y + ',' + q.lift)].join();
      if (now !== seen){
        seen = now; if (!sky) sky = document.createElement('canvas'); sky.width = Math.ceil((b.d.w * T + ROUND * 2) * FINE); sky.height = Math.ceil((b.d.h * T + ROUND * 2) * FINE);
        const x = sky.getContext('2d'); x.fillStyle = DARK(n); x.fillRect(0, 0, sky.width, sky.height); x.setTransform(FINE, 0, 0, FINE, ROUND * FINE, ROUND * FINE);
        // a light takes the dark away first, then warms what is under it
        for (const q of lamps){ const r = q.d.lamp, lx = (q.x + q.w / 2) * T - r, ly = (q.y + 0.6) * T - q.lift - r;
          x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.88; x.drawImage(halo(), lx, ly, r * 2, r * 2); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.2475 * n; x.drawImage(halo(), lx, ly, r * 2, r * 2); }
      }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(sky, b.x, b.y, b.w, b.h); g.restore();
    }

    // ---------- tapped, moved, or a new view ----------
    function poke(id){ const p = pets.get(id); if (!p) return; if (p.act && p.act.k === 'sleep'){ p.up = clockT + 45; stop(p, 3); } else if (!(p.act && p.act.t0 != null)) stop(p, 2.5); }
    // whoever is asleep when the keeper comes in is already in bed
    function enter(){ for (const p of pets.values()){ p.act = null; p.path = null; p.fresh = true; } }

    // ---------- wishes ----------
    let btn = null, had = null;
    if (root.ZooSettings) root.ZooSettings.on(() => { if (btn) take(); }); // larger text moves the buttons above it
    root.addEventListener('resize', () => { if (btn) take(); }); // and so does turning the phone
    function take(){
      const s = S(), asks = s.asks && s.asks.list || [], open = asks.filter(w => !w.done).length;
      if (!btn){ btn = document.createElement('button'); btn.type = 'button'; btn.id = 'wishBtn'; btn.className = 'livepill home-only'; document.body.appendChild(btn); btn.addEventListener('click', () => { C.sfx('open'); wishes(); }); }
      // under whatever other buttons are on the left (the places, the cupboard)
      const above = [...document.querySelectorAll('#placesBar, .th-open')].map(b => b.getBoundingClientRect()).filter(b => b.height && b.left < 60).map(b => b.bottom); btn.style.top = above.length ? Math.round((Math.max(...above) + 8) / big()) + 'px' : '';
      const cup = document.querySelector('.th-open'), cr = cup && cup.getBoundingClientRect(), beside = cr && cr.height && cr.left < 60 && root.innerHeight > 520 && root.innerWidth - cr.right > 245 * big(); // where there is room it stands beside the cupboard, and a row less lies over the zoo
      if (beside) btn.style.top = Math.round(cr.top / big()) + 'px'; btn.style.left = beside ? Math.round((cr.right + 8) / big()) + 'px' : '';
      btn.hidden = !asks.length; btn.innerHTML = `<i>&#128173;</i><span>${open ? open + (open > 1 ? ' wishes' : ' wish') : 'All granted'}</span>`;
      const done = asks.filter(w => w.done).map(w => w.id).join(), day = s.asks && s.asks.day;
      if (had && had.day === day && had.done !== done){
        for (const w of asks) if (w.done && !had.done.split(',').includes(String(w.id))) hearts(w.id, 8);
        const all = !open; if (C.sfx) C.sfx(all ? 'stars' : 'love'); C.toast(all ? 'Every wish granted! +' + (LV.WISH_HEARTS + LV.ALL_HEARTS) + ' hearts' : 'Wish granted! +' + LV.WISH_HEARTS + ' hearts');
      }
      had = { day, done };
    }
    const missing = w => { const k = LV.WISHES[w.k]; return k.item && !S().decor.placed.some(p => k.item.includes(p.item)) ? Z.BY_DECOR[k.item[0]].name.toLowerCase() : null; };
    const label = w => w.k === 'food' ? 'Give ' + (w.food === 'milk' ? 'milk' : Z.FOODS.find(f => f.id === w.food).name.toLowerCase().replace('crunchy ', '')) : LV.WISHES[w.k].button;
    function wishes(){
      const list = S().asks && S().asks.list || [];
      C.sheet(`<div class="head"><h2>Today\u2019s wishes</h2><button class="x" data-close>&times;</button></div>
        <p class="muted">Small things that would make someone\u2019s day. Each one is worth ${LV.WISH_HEARTS} hearts, and there are ${LV.ALL_HEARTS} more when nobody has a wish left. No rush, and no harm done if one is missed.</p>
        <div class="list">${list.map(w => { const a = animal(w.id), m = missing(w); return `<div class="row wish"><span data-wp="${w.id}"></span><span class="t"><b>${C.esc(nameOf(a))}</b><span>${w.done ? 'Wish granted. Look at that face.' : '\u201C' + C.esc(L.wishText(S(), w)) + '\u201D'}${m && !w.done ? ' <i>Needs a ' + C.esc(m) + ' in the house.</i>' : ''}</span></span>${w.done ? '<span class="mood">&#10084;</span>' : `<button class="btn sm primary" data-wish="${w.id}" ${m ? 'disabled' : ''}>${C.esc(label(w))}</button>`}</div>`; }).join('') || '<p class="muted">Nobody needs anything special today.</p>'}</div>`, 'wishes');
      document.querySelectorAll('[data-wp]').forEach(s => { const a = animal(+s.dataset.wp); s.replaceWith(C.pic(a.genes, a.stage, 52)); });
      document.querySelectorAll('[data-wish]').forEach(b => b.onclick = () => { b.disabled = true; grant(+b.dataset.wish); });
    }
    async function grant(id){
      const w = L.wishOf(S(), id); if (!w) return;
      const k = LV.WISHES[w.k], a = animal(id), to = w.k === 'pal' ? animal(w.to).where : k.where || a.where;
      if (a.where !== to && !await C.act({ type: 'move', id, where: to }, true)) return;
      C.close(); if (C.view() !== to) C.go(to);
      const r = await C.act({ type: 'favor', id }); if (r) perform(id, r.act, w);
    }
    // show it: the animal goes and does what it wished for, and the keeper goes along
    let stroll = null;
    function perform(id, what, w = {}){
      const a = animal(id), p = a && pets.get(id); if (!p || p.where !== C.view()) return;
      p.up = clockT + 40; stop(p, 0.2);
      const use = { slide: ['slide'], tub: ['tub', 'clawtub'], ball: ['ball', 'yarn'], fire: ['fireplace'], fishes: ['tank'] }[what];
      if (use){
        let l = useSpots(use);
        if (!l.length) for (const o of pets.values()) if (o.act && use.includes(o.act.use)) { stop(o, 1); l = useSpots(use); break; }
        if (l.length){ start(a, p, Object.assign({}, l[0], { k: 'use', must: true, dur: 14 })); C.walkTo(l[0].x + 20, l[0].y + 14); }
      } else if (what === 'nap'){ p.up = 0; C.walkTo(p.x + 12, p.y); }
      else if (what === 'pond'){ const wt = A.yard().water.slice().sort((x, y) => Math.hypot(x[0] * T - p.x, x[1] * T - p.y) - Math.hypot(y[0] * T - p.x, y[1] * T - p.y)), q = wt[Math.min(6, wt.length - 1)]; start(a, p, { k: 'paddle', key: 'w' + id, x: (q[0] + 0.5) * T, y: (q[1] + 0.8) * T, dur: 14, must: true }); C.walkTo((q[0] + 0.5) * T, (q[1] + 0.8) * T); }
      else if (what === 'walk'){ stroll = { id, until: clockT + 16 }; }
      else if (what === 'pal'){ const o = pets.get(w.to), b = animal(w.to); if (o && b){ o.up = clockT + 40; stop(o, 0); const s = [14, -14].find(d => free(o.x + d, o.y, a)) || 14; sit(a, p, b, o, s); p.act.must = true; o.act.dur = 22; C.walkTo(o.x, o.y + 18); hearts(w.to); } }
      else { p.act = { k: 'hug', key: 'hug' + id, x: p.x, y: p.y, dur: 2.5, t0: clockT }; C.walkTo(p.x + 13, p.y); }
    }
    // a walk: the keeper strolls about and the animal trots after
    function walkies(t){
      if (!stroll) return; const p = pets.get(stroll.id);
      if (!p || p.where !== C.view() || t > stroll.until){ if (p) stop(p, 1); stroll = null; return; }
      if (!me.path.length){ const s = C.randomSpot(p.where); if (Math.hypot(s.x - me.x, s.y - me.y) < 9 * T) C.walkTo(s.x, s.y); }
      p.act = null; p.wait = 1; const d = Math.hypot(me.x - p.x, me.y - p.y); p.going = d > 15;
      const w = p.stroll = p.stroll && d < 15 * T ? p.stroll : (way(p.x, p.y, me.x, me.y, animal(stroll.id)) || []);
      if (!w.length || Math.hypot(w[w.length - 1][0] - me.x, w[w.length - 1][1] - me.y) > 9) w.push([me.x, me.y]);
      if (p.going) go(p, w, (d > 40 ? 95 : 60) / 60);
    }

    // ---------- on an animal's card ----------
    function panel(a, p){
      const now = C.now(), nap = L.napping(a, now), pp = pets.get(a.id), dozing = nap || pp && pp.act && pp.act.k === 'sleep', rest = a.rest == null ? 80 : a.rest;
      const bars = p.querySelector('.bars'), acts = p.querySelector('.acts'); if (!bars || !acts) return;
      if (dozing && fine(a)){ const m = p.querySelector('.mood'); if (m) m.textContent = 'Fast asleep'; const l = p.querySelector('#petLine'); if (l) l.textContent = 'Zzz. (It is dreaming of ' + (L.friendsOf(S(), a)[0] ? nameOf(L.friendsOf(S(), a)[0].a) : 'you') + '.)'; }
      const b = L.buildOf(a); if (b) p.querySelector('.name span').insertAdjacentHTML('beforeend', ` <small class="livetitle">${C.esc(b.title)}</small>`);
      bars.insertAdjacentHTML('beforeend', C.bar('Rest', rest));
      const t = document.createElement('button'); t.type = 'button'; t.className = 'btn livetuck' + (rest < 30 && !nap ? ' need' : ''); t.id = 'tuck'; t.disabled = nap || rest >= LV.DROWSY;
      t.innerHTML = '<i>&#127769;</i>' + (nap ? 'Napping' : rest >= LV.DROWSY ? 'Not sleepy yet' : 'Tuck in for a nap'); acts.appendChild(t);
      t.onclick = async () => { const r = await C.act({ type: 'nap', id: a.id }); if (r){ C.close(); hearts(a.id, 3); const q = pets.get(a.id); if (q){ q.up = 0; stop(q, 0); } } };
      const w = L.wishOf(S(), a.id);
      if (w){ const m = missing(w), d = document.createElement('div'); d.className = 'row wish livewish'; d.innerHTML = `<span class="t"><b>Today\u2019s wish</b><span>\u201C${C.esc(L.wishText(S(), w))}\u201D${m ? ' <i>Needs a ' + C.esc(m) + ' in the house.</i>' : ''}</span></span><button class="btn sm primary" ${m ? 'disabled' : ''}>${C.esc(label(w))}</button>`; const ic = document.createElement('canvas'); ic.width = ic.height = 9; ic.getContext('2d').drawImage(V.icon(w.k === 'food' ? w.food : w.k), 0, 0); d.prepend(ic); d.querySelector('button').onclick = e => { e.target.disabled = true; grant(a.id); }; bars.before(d); }
      const h = L.habitatOf(S(), a), fr = L.friendsOf(S(), a), lean = a.stage < 2 && L.leaning(a), box = document.createElement('div'); box.className = 'living';
      box.innerHTML = `<h3>A good life</h3><p>${h.ok ? '<b>&#10003; At home.</b> Loves ' + C.esc(h.name) + ', and has it here.' : '<b>Dreams of ' + C.esc(h.name) + '.</b> Try ' + C.esc(h.tip) + (h.have ? ' (' + h.have + ' of ' + h.need + ' so far).' : '.')}</p>
        ${b ? `<p><b>${C.esc(b.name)}.</b> ${C.esc(b.note)}</p>` : lean ? `<p class="muted">${C.esc(lean.hint)}</p>` : a.stage < 2 ? '<p class="muted">What you do most (play, treats, cuddles or baths) will show when it grows up.</p>' : ''}
        <div class="friends">${fr.length ? fr.map(f => `<button type="button" class="friend" data-f="${f.a.id}"><span></span><b>${C.esc(nameOf(f.a))}</b><small>${f.best ? 'Best friends' : 'Friends'}${f.near ? '' : ', missing each other'}</small></button>`).join('') : '<p class="muted">No close friends yet. Animals that spend time in the same place find each other.</p>'}</div>`;
      acts.after(box);
      box.querySelectorAll('[data-f]').forEach(x => { const o = animal(+x.dataset.f); x.querySelector('span').replaceWith(C.pic(o.genes, o.stage, 48)); x.onclick = () => C.showPet(o.id); });
    }
    // news from the server that needs no film
    function news(list){
      const f = list.filter(e => e.k === 'friends'); if (!f.length) return;
      C.toast(f.length === 1 ? f[0].names[0] + ' and ' + f[0].names[1] + ' are friends now!' : f.length + ' new friendships while you were away!');
      for (const e of f.slice(0, 3)) for (const id of e.ids) hearts(id, 3);
    }

    C.PANELS.wishes = wishes;
    V.live = { perform, enter, night, asleep: id => asleep(animal(id), pets.get(id), clockT), hearts, start: (id, item) => { const a = animal(id), p = pets.get(id), l = useSpots([item]); return !!l.length && start(a, p, Object.assign({ k: 'use', dur: 30 }, l[0]), true); }, pals: (x, y) => { const p = pets.get(x), o = pets.get(y), s = [14, -14].find(d => free(o.x + d, o.y)); if (!s) return false; stop(p); stop(o); p.x = o.x + s; p.y = o.y; return sit(animal(x), p, animal(y), o, s); }, pet: id => pets.get(id) };
    return { update, pose, nudge, depth, quiet, over, after, evening, duskRound, poke, enter, take, panel, news };
  };
  root.ZooLivingView = V;
})(window);
