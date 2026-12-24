// The keeper, redrawn: a real four-step walk in every direction, a breathing, blinking, swaying idle, and poses for
// holding a baby animal, watering with a can and giving a bottle. Drawn by hand below as rows of letters, one letter a
// pixel; nothing is loaded. sprites.js keeps its old keeper, which is still drawn if this file is missing.
//   ZooKeeper.draw(g, x, y, {dir, moving, step, t, pose, genes, outfit})   the keeper with their feet at x, y (yard pixels)
//   ZooKeeper.frame(dir, key, opts)                                        one still picture (44 x 32, feet at ZooKeeper.AX, AY)
// dir: down, up, left, right. pose: null, 'baby', 'can', 'bottle'. genes: the animal held (for 'baby' and 'bottle').
// outfit: colours to change, by letter (see INK), or a whole one from the wardrobe (zoo/things-art.js outfit): {key, ink, print,
// collar, long, boot, hat}. K.wearing: the one worn everywhere, by every pose, when the caller names none.
(function (root){
  'use strict';
  const K = {}, W = 44, H = 32, AX = 22, AY = 30; // the feet stand on row AY - 1
  const INK = {
    o: '#2b2233', // outline
    h: '#f3d47c', H: '#fcecb2', y: '#d2a552', Y: '#a97f3d', // hair: plain, lit, shaded, deep
    s: '#f0c9a4', S: '#d3a07c', b: '#f2a08f', m: '#cf6f72', // skin, its shadow, blush, mouth
    e: '#2f9e95', E: '#23303f', w: '#ffffff', // eyes: blue-green, lashes, shine
    j: '#4f9e91', J: '#3a7a70', k: '#86cdbd', z: '#2c5a53', // jacket: plain, shaded, lit, zip
    l: '#454b66', L: '#31364b', // trousers
    t: '#a7afb8', T: '#ff7f6b', u: '#efe8dc', // trail shoes: body, accent, sole
    c: '#7fb7d8', C: '#5a90b5', d: '#b9dff2', // the watering can
    g: '#fffaf0', G: '#ffb3c6', n: '#e8dccb', // the bottle: milk, teat, glass
  };

  // ---------- heads (16 wide; the chin is row 11, long hair falls past it) ----------
  const HEAD = {
    down: [
      '.....oooooo.....',
      '...oohHHHhhoo...',
      '..ohhHHHhhhhho..',
      '.ohhHHhhhhhhhyo.',
      '.ohhhhhhhyhhhyo.',
      'ohhhhhyhsyhyhhyo',
      'ohhhyssssssshhyo',
      'ohhysEEssEEsyhyo',
      'ohhyswEsswEsyhyo',
      'ohhyseesseesyyyo',
      '.ohybssmmssbyyo.',
      '.ohhySSSSSSyyho.',
      '.oyhyo....oyhyo.',
      '..oyo......oyo..',
    ],
    up: [
      '.....oooooo.....',
      '...oohHHHhhoo...',
      '..ohhHHHhhhhho..',
      '.ohhHHhhhhhhhyo.',
      '.ohhHhhhhhhhhyo.',
      'ohhhhhhhhhhhhhyo',
      'ohhhhhhhyhhhhhyo',
      'ohhhyhhhhhhyhhyo',
      'ohhhyhhhhhhyhhyo',
      'ohhhyhhyhhhyhyyo',
      '.ohhyhhyhhhyhyo.',
      '.ohhyyhyhhyyhyo.',
      '.oyhhyhyyhyhyyo.',
      '..oyhyyhyyhyyo..',
      '...ooyyyyyyoo...',
      '.....oooooo.....',
    ],
    side: [ // facing right
      '.....oooooo.....',
      '...oohHHHhhoo...',
      '..ohhHHHhhhhho..',
      '.ohhHHhhhhhhhyo.',
      '.ohhHhhhhhhyhyo.',
      '.ohhhhhhhyhyssyo',
      '.ohhhhhhyhyssso.',
      '.ohhhhhyyssEEso.',
      '.ohhyhhysssEwsso',
      '.ohhyhhyssseeso.',
      '.ohhyhhyySbssmo.',
      '.ohhyyhyySSSSo..',
      '.oyhhyhyooooo...',
      '..oyhyyo........',
      '...oooo.........',
    ],
  };
  // rows that change when the eyes close
  const SHUT = { down: { 7: 'ohhysssssssshhyo', 8: 'ohhysEEssEEsyhyo', 9: 'ohhysssssssyyyyo' }, side: { 7: '.ohhhhhyyssssso.', 8: '.ohhyhhysssEEsso', 9: '.ohhyhhysssssso.' } };

  // ---------- bodies (12 wide, 7 rows; arms are separate) ----------
  const BODY = {
    down: ['...kkSSSkk..', '..ojjkzkjjo.', '..ojjjzjjjo.', '..ojjjzjjJo.', '..ojJjzjJJo.', '..oJjjzjjJo.', '..oJJJzJJJo.'],
    up: ['..okjjjjjko.', '..ojJkkkJjo.', '..ojjJJJjjo.', '..ojjjjjjjo.', '..ojjjjjjJo.', '..oJjjjjJJo.', '..oJJJJJJJo.'],
    side: ['..okkjjko...', '..okjjjjjo..', '.oJjjjjjzko.', '.oJjjjjjzjo.', '.oJjjjjjzjo.', '.oJjjjjjzjo.', '.oJJJJJJzJo.'],
  };
  // ---------- legs (16 wide, 6 rows). Walk: 0 one foot out, 1 passing, 2 the other foot out, 3 passing ----------
  const LEGS = {
    front: {
      stand: ['...ollllllllo...', '...olllLLlllo...', '...ollLooLllo...', '...ollLooLllo...', '..otTttoottTto..', '..ouuuuoouuuuo..'],
      0: ['...ollllllllo...', '...olllLLlllo...', '...ollLooLLLo...', '...ollLootttto..', '..otTttoouuuuo..', '..ouuuuo.oooo...'],
      1: ['...ollllllllo...', '...olllLLlllo...', '...ollLooLllo...', '...ollLooLllo...', '...otTtoottTo...', '...ouuuoouuuo...'],
      2: ['...ollllllllo...', '...olllLLlllo...', '...oLLLooLllo...', '..ottttooLllo...', '..ouuuuoottTto..', '...oooo.ouuuuo..'],
    },
    side: {
      stand: ['....olllllo.....', '....olllLLo.....', '....olllLLo.....', '....olllLLo.....', '....otttTttoo...', '....ouuuuuuuo...'],
      0: ['....ollllLo.....', '...oLLllllLo....', '..oLLLoolllLo...', '.oLLLo..ollloo..', '.otTo...ottTtto.', '..uuo...ouuuuuo.'],
      1: ['....olllllo.....', '....olllLLo.....', '...oLolllo......', '..otLolllo......', '..uuootttTtoo...', '...o.ouuuuuuo...'],
      2: ['....oLLLllo.....', '...ollLLLLLo....', '..olllooLLLLo...', '.olllo..oLLLoo..', '.ottTo..ottTtto.', '..uuuo..ouuuuuo.'],
      3: ['....olllllo.....', '....oLLlllo.....', '...olloLLLo.....', '..otllooLLo.....', '..uuuootttTtoo..', '...oo.ouuuuuuo..'],
    },
  };
  for (const k of ['front', 'side']) if (!LEGS[k][3]) LEGS[k][3] = LEGS[k][1];

  // ---------- arms (left of the picture; the other side is the mirror image) ----------
  const ARM = {
    hang: ['.oo.', 'ojjo', 'ojjo', 'ojJo', 'oJJo', '.sSo', '.oo.'],
    fore: ['.oo.', 'ojjo', 'ojjo', 'oJJo', 'ossS', '.oo.'], // swung forward: shorter, the hand higher
    side: ['.oo.', 'okjo', 'ojjo', 'ojJo', 'oJJo', 'osso', '.oo.'],
    sideF: ['.oo...', 'okjo..', 'ojjjo.', '.oJjjo', '..oJss', '...oso', '....o.'],
    sideB: ['...oo.', '..okjo', '.ojjjo', 'ojjJo.', 'ssJo..', 'oso...', '.o....'],
    out: ['.ooo....', 'okjjooo.', 'ojjjjjss', '.oJJJJss', '..ooooo.'], // held out in front, or to the side
    up: ['....oo', '...oss', '.oojso', 'okjjo.', 'ojjJo.', '.oJo..', '..o...'], // hand up at the chest
    hold: ['.oo...........', 'okjo..........', 'ojjo..........', 'ojjjo.........', '.oJjjooooooo..', '..oJJjjjjjjsso', '...oooooJJJsso', '........oooo..'], // across the front, a baby on the hip
    holdS: ['.oo........', 'okjo.......', 'ojjjo......', '.oJjjoooo..', '..oJJjjjsso', '...oooJJsso', '......oooo.'],
  };
  // ---------- things in hand ----------
  const CAN = ['...oooo.......', '..oC..Co......', '..o....o...oo.', '.oooooooo.oddo', 'oddccccccooCo.', 'odccccccCcCo..', 'occccccCCoo...', 'occccccCCo....', '.oooooooo.....'];
  const BOTTLE = ['.oo.', 'oGGo', 'onno', 'oggo', 'oggo', 'oggn', '.oo.'], TIPPED = ['.ooo...', 'oggnoo.', 'ogggnGo', '.ogggGo', '..oooo.'];

  // ---------- putting one picture together ----------
  const flip = rows => rows.map(r => [...r].reverse().join(''));
  const dim = r => r.replace(/[jk]/g, 'J').replace(/s/g, 'S'); // the far arm sits in shade
  // key: 'stand', 'breath' (sunk a pixel) or a walk step 0 to 3
  // o: {pose, blink, lean (-1, 0, 1: the upper body, over still feet), tips (the hair ends), pour, outfit, part}
  // part: 'under' and 'over' split the picture so an animal can be drawn between the body and the arms; else everything
  function make(dir, key, o){
    o = o || {};
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), fit = o.outfit || {}, ink = Object.assign({}, INK, fit.ink || (fit.key ? {} : fit));
    const put = (rows, x, y, tilt) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++){ const ch = row[i]; if (ch !== '.' && ink[ch]){ g.fillStyle = fit.print && (ch === 'j' || ch === 'J' || ch === 'k') && fit.print(i, j, ch) || ink[ch]; g.fillRect(x + i, y + j + (tilt ? Math.floor((i - 4) * tilt) : 0), 1, 1); } } });
    const put2 = (rows, from, to, cols, x, y) => { for (let j = from; j < to; j++) [...rows[j]].forEach((ch, i) => { if (cols[ch]){ g.fillStyle = cols[ch]; g.fillRect(x + i, y + j, 1, 1); } }); };
    const left = dir === 'left', side = left || dir === 'right', d = side ? 'side' : dir === 'up' ? 'up' : 'down';
    const walk = typeof key === 'number' ? key & 3 : -1, passing = walk === 1 || walk === 3;
    const top = AY - 24 + (passing ? -1 : key === 'breath' ? 1 : 0), by = top + 12, x0 = AX - 8, ux = x0 + (o.lean || 0);
    if (left){ g.translate(W, 0); g.scale(-1, 1); }
    const pose = o.pose || null, under = o.part !== 'over', over = o.part !== 'under';
    if (under){
      if (side && !pose){ if (walk === 0) put(ARM.sideB.map(dim), x0 + 2, by + 1); else if (walk === 2) put(ARM.sideF.map(dim), x0 + 7, by + 1); }
      const legs = LEGS[side ? 'side' : 'front'][walk < 0 ? 'stand' : walk];
      if (passing) put([legs[0]], x0, AY - 7);
      put(legs, x0, AY - 6);
      if (fit.boot) put2(legs, 3, 5, { l: fit.boot[0], L: fit.boot[1] }, x0, AY - 6); // the wardrobe: boots up the leg
      if (fit.long) put2(legs, 0, 1, { l: ink.j, L: ink.J }, x0, AY - 6); // and coats over the hips
      if (d === 'up' && pose) hands(true);
      put(BODY[d], ux + 2, side ? by - 1 : by);
      if (fit.collar) put2(BODY[d], 0, d === 'up' ? 2 : 1, { k: fit.collar }, ux + 2, side ? by - 1 : by);
      if (!side){
        if (pose !== 'baby' && pose !== 'nurse') put(walk === 0 ? ARM.fore : ARM.hang, ux + 1, by + 1);
        if (!pose) put(flip(walk === 2 ? ARM.fore : ARM.hang), ux + 11, by + 1);
      }
      const head = HEAD[d].slice(), shut = o.blink && SHUT[d]; if (shut) for (const r in shut) head[r] = shut[r];
      put(head.slice(0, 12), ux, top); put(head.slice(12), ux + (o.tips || 0), top + 12);
      if (fit.hat){ const h = fit.hat[d] || fit.hat.any; Object.assign(ink, fit.hat.ink); put(h.rows, ux + h.dx, top + h.dy); Object.assign(ink, INK, fit.ink); }
    }
    if (over){
      if (side && !pose) put(walk === 0 ? ARM.sideF : walk === 2 ? ARM.sideB : ARM.side, x0 + (walk === 0 ? 6 : walk === 2 ? 2 : 5), by + 1);
      if (pose && d !== 'up') hands(false);
    }
    // what the hands do in a pose; from behind only what sticks out past the body shows
    function hands(back){
      if (pose === 'baby' || pose === 'nurse'){
        if (back){ put(ARM.hang.slice(0, 5), ux + 1, by + 1); put(flip(ARM.hang.slice(0, 5)), ux + 11, by + 1); return; }
        if (side) put(ARM.holdS, ux + 5, by + 1); else put(ARM.hold, ux + 1, by + 1);
        if (pose === 'nurse'){ put(TIPPED, ux + (side ? 7 : 5), by); put(['oss', 'osS', '.oo'], ux + (side ? 6 : 4), by + 2); }
      } else if (pose === 'can'){
        put(CAN, ux + (side ? 12 : 15), by + (side ? 1 : 0), o.pour ? 0.5 : 0);
        put(ARM.out, ux + (side ? 6 : 11), by + 1);
      } else if (pose === 'bottle'){
        if (side){ put(TIPPED, ux + 13, by + 2); put(ARM.out, ux + 6, by + 1); }
        else { put(BOTTLE, ux + 14, by - 4); put(ARM.up, ux + 11, by + 1); }
      }
    }
    return c;
  }
  const kept = new Map();
  K.frame = function (dir, key, o){
    o = o || {};
    const id = [dir, key, o.pose || '', o.blink ? 1 : 0, o.lean || 0, o.tips || 0, o.pour ? 1 : 0, o.part || '', o.outfit ? o.outfit.key || JSON.stringify(o.outfit) : ''].join('|');
    let c = kept.get(id);
    if (!c){ c = make(dir, key, o); if (kept.size > 600) kept.clear(); kept.set(id, c); }
    return c;
  };

  // which picture belongs to this moment (no canvas needed, so the tests can ask)
  K.moment = function (o){
    const t = o.t || 0;
    if (o.moving){ const key = Math.floor((o.step || 0) * 1.35) & 3; return { key, blink: t % 3.7 < 0.13, lean: 0, tips: key === 0 ? -1 : key === 2 ? 1 : 0 }; }
    const slow = (t / 1.6) % 6, lean = o.pose === 'can' ? 0 : slow < 1 ? -1 : slow >= 3 && slow < 4 ? 1 : 0;
    const b = t % 5.3;
    return { key: t % 2 < 1 ? 'stand' : 'breath', blink: b < 0.14 || (b > 0.3 && b < 0.42), lean: o.dir === 'left' || o.dir === 'right' ? 0 : lean, tips: Math.floor(t / 1.6 + 0.5) % 6 === 1 ? -1 : Math.floor(t / 1.6 + 0.5) % 6 === 4 ? 1 : 0 };
  };
  // the keeper in the world. The shadow is the caller's.
  K.draw = function (g, x, y, o){
    const dir = o.dir || 'down', m = K.moment(o), art = o.art || (root && root.ZooArt), baby = o.genes && art && art.animal;
    let pose = o.pose || null; if (pose === 'bottle' && baby) pose = 'nurse'; else if (pose === 'baby' && !baby) pose = null;
    const px = Math.round(x) - AX, py = Math.round(y) - AY + 1, pour = pose === 'can' && !o.moving && (o.t || 0) % 3 > 0.7;
    const f = part => K.frame(dir, m.key, { pose, blink: m.blink, lean: m.lean, tips: m.tips, pour, part, outfit: o.outfit !== undefined ? o.outfit : K.wearing });
    if (pose !== 'baby' && pose !== 'nurse') g.drawImage(f(''), px, py);
    else {
      const lift = m.key === 1 || m.key === 3 ? -1 : m.key === 'breath' ? 1 : 0, s = 17, sgn = dir === 'left' ? -1 : 1;
      const img = art.animal(o.genes, 0, (o.t || 0) % 4 < 0.2 ? 2 : 0, false), side = dir === 'left' || dir === 'right';
      const bx = Math.round(x) + (side ? sgn * 10 : dir === 'up' ? -8 : 7) + m.lean, foot = Math.round(y) - (dir === 'up' ? 4 : side ? 2 : 3) + lift;
      const held = () => { g.save(); g.translate(bx, foot); if (sgn < 0) g.scale(-1, 1); g.drawImage(img, -s / 2, -s, s, s); g.restore(); };
      if (dir === 'up') held();
      g.drawImage(f('under'), px, py);
      if (dir !== 'up'){ held(); g.drawImage(f('over'), px, py); }
    }
    if (pour){ // drops from the rose
      const sgn = dir === 'left' ? -1 : 1, side = dir === 'left' || dir === 'right', rx = Math.round(x) + sgn * (side ? 17 : 20), ry = Math.round(y) - 4;
      g.fillStyle = '#7fcff2';
      for (let i = 0; i < 5; i++){ const k = ((o.t || 0) * 1.8 + i * 0.37) % 1; g.fillRect(rx + sgn * Math.round(k * 3 + (i % 3)), ry + Math.round(k * 5), 1, 2); }
    }
  };
  // the old way to ask for the keeper (sprites.js: 16 x 24, step 0 to 2), still used by the cutscenes, in the new drawing.
  // The whole picture comes back, with `core` saying where the old 16 x 24 sits in it: ZooKeeper.put() draws the core at
  // w x h with its left top at x, y, and lets tall hats and wide brims stick out of it.
  if (root && root.ZooArt && root.document) root.ZooArt.keeper = function (dir, step){
    const c = K.frame(dir || 'down', !step ? 'stand' : step === 1 ? 0 : 2, { outfit: K.wearing }); c.core = { x: AX - 8, y: AY - 24, w: 16, h: 24 };
    return c;
  };
  K.put = function (g, img, x, y, w, h){
    const k = img.core; if (!k) return g.drawImage(img, x, y, w, h);
    const sx = w / k.w, sy = h / k.h; g.drawImage(img, x - k.x * sx, y - k.y * sy, img.width * sx, img.height * sy);
  };
  K.INK = INK; K.AX = AX; K.AY = AY; K.W = W; K.H = H;
  K.parts = { HEAD, SHUT, BODY, LEGS, ARM, CAN, BOTTLE, TIPPED };
  if (typeof module === 'object' && module.exports) module.exports = K; else root.ZooKeeper = K;
})(typeof self !== 'undefined' ? self : this);
