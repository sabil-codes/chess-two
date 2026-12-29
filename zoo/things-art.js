// The drawings for zoo/things.js: the keeper's jackets, hats and shoes (as pixels for zoo/keeper.js, and painted for the
// portrait in zoo/scenes.js), what the animals wear (fitted to any head sprites.js can draw), and small pictures for the
// pantry and the vet corner. All drawn in code. Loaded after sprites.js and keeper.js.
//   ZooThingsArt.wear(on)          dresses the keeper everywhere: {jacket, hat, shoes} ids; null: as on the first night
//   ZooThingsArt.outfit(on)        the same as an outfit for one ZooKeeper.draw or frame
//   ZooThingsArt.onAnimal(canvas, genes, where)   called by sprites.js for an animal with genes.wear
//   ZooThingsArt.pic(id)           16 x 16 pictures: goods, dishes, cures, tools, the paw sticker
(function (root){
  'use strict';
  const A = root.ZooArt, K = root.ZooKeeper, X = {};

  // ---------- the keeper's clothes ----------
  // j J k z: jacket plain, shaded, lit, zip (letters of ZooKeeper.INK). collar: what the lit rim at the neck turns into.
  // print(x, y, ch): another colour for some jacket pixels. long: the coat covers the hips. paint: the portrait's fabric.
  const JACKETS = {
    shell: {},
    blossom: { ink: { j: '#f29bb4', J: '#d6779a', k: '#ffc9d6', z: '#b85a7e' }, print: (x, y) => (x * 3 + y * 5) % 11 === 0 ? '#fff3f6' : null },
    linen: { ink: { j: '#fff3d9', J: '#e3cfa6', k: '#fffaf0', z: '#d9a441', l: '#6f9bc4', L: '#4f7ba6' }, print: (x, y, c) => y % 2 ? (c === 'J' ? '#e0a63f' : '#ffcf5c') : null },
    flannel: { ink: { j: '#c4552f', J: '#94391f', k: '#e07f4a', z: '#5b2517', l: '#6b4f3a', L: '#4c3729' }, print: (x, y) => x % 4 === 1 && y % 3 === 1 ? '#f2c14e' : x % 4 === 1 || y % 3 === 1 ? '#7d2f1c' : null },
    parka: { ink: { j: '#4a6fa5', J: '#345382', k: '#6d92c7', z: '#e8edf5' }, collar: '#fff6e6', long: true },
    raincoat: { ink: { j: '#ffcf3f', J: '#e0a21f', k: '#ffe58a', z: '#b87a12' }, long: true },
    vetcoat: { ink: { j: '#f7fafc', J: '#cfdbe4', k: '#ffffff', z: '#9fb4c2' }, print: (x, y, c) => c === 'j' && x === 4 && y === 3 ? '#e85d75' : null, long: true },
    stars: { ink: { j: '#3f3a7a', J: '#2b2759', k: '#6a63b5', z: '#ffe08a' }, print: (x, y) => (x * 5 + y * 3) % 13 === 0 ? '#ffe9a8' : null },
    burnous: { ink: { j: '#f6eeda', J: '#d9ccab', k: '#fffaf0', z: '#b99a62', l: '#c98a5a', L: '#a56c42' }, print: x => x % 5 === 2 ? '#e9dfc4' : null, collar: '#fffaf0', long: true },
    taqendurt: { ink: { j: '#ffd45c', J: '#e0a836', k: '#ffe79a', z: '#b8402f', l: '#b8402f', L: '#8f2f24' }, print: (x, y) => y % 4 === 1 ? ['#c9402f', '#3a2a30', '#2f8f6a'][x % 3] : null, long: true },
    karakou: { ink: { j: '#5a2450', J: '#3f1838', k: '#7d3a70', z: '#ffd97a', l: '#f3e6cc', L: '#d9c8a4' }, print: (x, y) => (x * 3 + y * 5) % 9 === 0 ? '#ffd97a' : null },
    maillot: { ink: { j: '#ffffff', J: '#d9e6de', k: '#ffffff', z: '#2f9a5c', l: '#2f9a5c', L: '#23764a' }, print: x => x % 6 < 2 ? '#3aa868' : null },
  };
  // boot: the shaft goes up the leg in this colour [plain, shaded]
  const SHOES = {
    trail: {},
    rainboots: { ink: { t: '#e5484d', T: '#ff8a80', u: '#a92c36' }, boot: ['#e5484d', '#b8323c'] },
    snowboots: { ink: { t: '#b98a5e', T: '#fff6e6', u: '#6b4a34' }, boot: ['#fff6e6', '#dccbb0'] },
    clogs: { ink: { t: '#6cc070', T: '#a5e0a0', u: '#3f8a4c' } },
    belgha: { ink: { t: '#f2c14e', T: '#ffe08a', u: '#b07f22' } },
  };
  // rows of letters over the head (20 wide): dy counts from its top row, dx from its left column. any: the same from every
  // side; side is drawn facing right. ink letters: a A q (plain, shaded, lit), p P (trim), g (a second trim); o is the outline.
  const DOME = ['.....ooqqaaaaoo.....', '....oqqqaaaaaaAo....', '...oqqaaaaaaaaaAo...', '..oqqaaaaaaaaaaaAo..', '.oqaaaaaaaaaaaaaaAo.', '.oqaaaaaaaaaaaaaaAo.'];
  const HATS = {
    beanie: { ink: { a: '#ff8a75', A: '#d9604f', q: '#ffb3a1', p: '#ffd9cc', P: '#f0a494' }, any: { dx: 0, dy: -2, rows: ['.......oooooo.......', ...DOME, 'opppPppPppPppPppPppo', 'opppPppPppPppPppPppo', '.oPPPPPPPPPPPPPPPPo.'] } },
    bobble: { ink: { a: '#5b8fd0', A: '#3f6ba6', q: '#8fb8ea', p: '#fff6e6', P: '#dfe6ee', g: '#ffffff' }, any: { dx: 0, dy: -6, rows: ['........oooo........', '.......oggggo.......', '.......ogggPo.......', '.......oggPPo.......', '.....ooqoooaaoo.....', '....oqqpaaapaaAo....', '...oqqaaaaaaaaaAo...', '..oqpaaapaaapaaaAo..', '.oqaaaaaaaaaaaaaaAo.', '.oqaapaaapaaapaaaAo.', 'opppPpppPpppPpppPppo', 'opppPpppPpppPpppPppo', '.oPPPPPPPPPPPPPPPPo.'] } },
    sunhat: { ink: { a: '#f0cd7e', A: '#cfa050', q: '#fbe6ae', p: '#ff8fa3', P: '#e06c86' }, any: { dx: -3, dy: -3, rows: ['.........oooooooo.........', '.......ooqqaaaaaaoo.......', '......oqqaaqaaqaaaAo......', '.....oqqaaaaaaaaaaaAo.....', '.....oqaaaaqaaaqaaaAo.....', '.....oppppppppppppPPo.....', '..ooooPPPPPPPPPPPPPPoooo..', '.oqqaaqaaaqaaaqaaaqaaaAAo.', 'oqaaaaaaaaaaaaaaaaaaaaaAAo', '.oAAAAAAAAAAAAAAAAAAAAAAo.', '..oooooooooooooooooooooo..'] } },
    rainhat: { ink: { a: '#ffcf3f', A: '#e0a21f', q: '#ffe58a', p: '#e0a21f', P: '#b87a12' },
      any: { dx: -1, dy: -2, rows: ['........oooooo........', '......ooqqaaaaoo......', '.....oqqqaaaaaaAo.....', '....oqqaaaaaaaaaAo....', '...oqqaaaaaaaaaaaAo...', '..oqqaaaaaaaaaaaaaAo..', '..opppppppppppppppPo..', '.oqqaaaaaaaaaaaaaaAAo.', 'oqaaAAAAAAAAAAAAAAAAAo', '.oooo............oooo.'] },
      side: { dx: -3, dy: -2, rows: ['..........oooooo........', '........ooqqaaaaoo......', '.......oqqqaaaaaaAo.....', '......oqqaaaaaaaaaAo....', '.....oqqaaaaaaaaaaaAo...', '....oqqaaaaaaaaaaaaaAo..', '....opppppppppppppppPo..', '...oqqaaaaaaaaaaaaaaaAo.', '..oqaaaAAAAAAAAAAAAAAAAo', '.oqaaAoooooooooooooooooo', '.oooo...................'] } },
    muffs: { ink: { a: '#ffb3c6', A: '#e88aa6', q: '#ffe1ea', p: '#8a6f7c', P: '#6b5360' },
      any: { dx: -2, dy: -1, rows: ['.......oooooooooo.......', '.....oopppppppPPPoo.....', '....opppooooooooPPPo....', '...opPo..........oPPo...', '..opPo............oPPo..', '..opo..............oPo..', '..opo..............oPo..', '.oooo..............oooo.', 'oqqqao............oqqaAo', 'oqqaao............oqaaAo', 'oqaaao............oaaaAo', 'oaaaAo............oaaaAo', 'oaaAAo............oaaAAo', '.oooo..............oooo.'] },
      side: { dx: 0, dy: -1, rows: ['.....oooooo.........', '.....opppPo.........', '.....opppPo.........', '.....opppPo.........', '......opPo..........', '......opPo..........', '......opPo..........', '......opPo..........', '....oooooooo........', '...oqqqqaaaao.......', '...oqqqaaaaAo.......', '...oqqaaaaaAo.......', '...oqaaaaaaAo.......', '...oaaaaaaAAo.......', '....oaaaaAAo........', '.....oooooo.........'] } },
    daisies: { edge: '#7d9a86', ink: { a: '#ffffff', A: '#dfe8f0', q: '#ffd84d', p: '#6bbf6a', P: '#3f8a4c' }, any: { dx: -1, dy: 2, rows: ['.........oaao.........', '....oaaooaqqaooaao....', '..ooaqqaPaqqaPaqqaoo..', '.oaaaqqaPPaaPPaqqaaao.', 'oaqqaaaPp.pp.pPaaaqqao', 'oaqqaoPo......oPoaqqao', '.oaao............oaao.'] } },
    cheche: { ink: { a: '#4a5cb0', A: '#34438a', q: '#7f90d8', p: '#5f72c4', P: '#3b4a94' }, any: { dx: 0, dy: -4, rows: ['......ooooooo.......', '....ooqqqaaaaoo.....', '...oqqaaaaPPPAAo....', '..oqaaaPPPaaaaaAo...', '..oaPPPaaaaaPPPAo...', '.oqqaaaaaPPPaaaaAo..', '.oaaaaPPPaaaaaPPAo..', '.oaPPPaaaaaPPPaaAAo.', 'oqqaaaaaPPPaaaaaaAAo', 'opppPPPpppppPPPppPPo', '.ooooooooooooooooooo'] } },
    amendil: { ink: { a: '#e2503f', A: '#b8382c', q: '#ff8a70', p: '#ffd45c', P: '#3a2a30' }, any: { dx: 0, dy: -2, rows: ['.....ooqqaaaaoo.....', '....oqqpaaapaaAo....', '...oqaaaaaaaaaaAo...', '..oqapaaapaaapaaAo..', '.oqaaaaaaaaaaaaaaAo.', '.oppPppPppPppPppPpo.', 'oqaaaaaaaaaaaaaaaaAo', '.oooooooooooooooooo.'] } },
    chef: { ink: { a: '#ffffff', A: '#d3dbe6', q: '#ffffff', p: '#f3f6fa', P: '#c2ccd8' }, edge: '#7d889c', any: { dx: 0, dy: -7, rows: ['......oooo.ooo......', '....ooaaaaoaaaoo....', '...oaaaaaaaaaaaAo...', '..oaaaaaaaaaaaaaAo..', '..oaaaaaaaaaaaaaAo..', '..oaaaaAaaaaAaaaAo..', '..oAaaaAaaaaAaaAAo..', '...oAaaAaaaaAaAAo...', '...oaaaAaaaaAaaAo...', '..opppppppppppppPo..', '..opppppppppppppPo..', '.oppppppppppppppPPo.', '.oPPPPPPPPPPPPPPPPo.'] } },
  };
  const NONE = { jacket: 'shell', hat: null, shoes: 'trail' }, made = new Map();
  // one outfit object for each combination, so keeper.js can tell pictures apart by its key
  X.outfit = function (on){
    on = Object.assign({}, NONE, on || {}); const key = [on.jacket, on.hat || '', on.shoes].join('+');
    if (key === 'shell++trail') return null;
    let o = made.get(key);
    if (!o){ const j = JACKETS[on.jacket] || {}, s = SHOES[on.shoes] || {}; o = { key, ink: Object.assign({}, j.ink, s.ink), print: j.print, collar: j.collar, long: j.long, boot: s.boot, hat: HATS[on.hat] || null }; made.set(key, o); }
    return o;
  };
  let worn = Object.assign({}, NONE);
  X.wear = function (on){ worn = Object.assign({}, NONE, on || {}); if (K) K.wearing = X.outfit(worn); };
  X.worn = () => worn;

  // ---------- the clothes on the painted portrait ----------
  // scenes.js asks for the colours, then lets print() paint over the jacket (its own shape, clipped) and hat() over the hair
  const TEAL = { hood: '#3a7a70', body: '#4f9e91', lit: '#5cb0a2', collar: '#3f8c80', line: '#2c5a53', seam: '#3a7a70' };
  const CLOTH = {
    blossom: { hood: '#d6779a', body: '#f29bb4', lit: '#f8b3c6', collar: '#dd85a3', line: '#b85a7e', seam: '#d6779a' },
    linen: { hood: '#e3cfa6', body: '#fff3d9', lit: '#fffaf0', collar: '#f3dfb4', line: '#d9a441', seam: '#e3cfa6' },
    flannel: { hood: '#94391f', body: '#c4552f', lit: '#d46a3e', collar: '#a8452a', line: '#5b2517', seam: '#94391f' },
    parka: { hood: '#fff0d8', body: '#4a6fa5', lit: '#5b82ba', collar: '#fff6e6', line: '#e8edf5', seam: '#345382' },
    raincoat: { hood: '#e0a21f', body: '#ffcf3f', lit: '#ffdd70', collar: '#eab02a', line: '#b87a12', seam: '#e0a21f' },
    vetcoat: { hood: '#cfdbe4', body: '#f4f8fb', lit: '#ffffff', collar: '#dfe8ef', line: '#9fb4c2', seam: '#cfdbe4' },
    stars: { hood: '#2b2759', body: '#3f3a7a', lit: '#4f4992', collar: '#353070', line: '#ffe08a', seam: '#2b2759' },
    burnous: { hood: '#e6d9b8', body: '#f6eeda', lit: '#fffaf0', collar: '#fffaf0', line: '#b99a62', seam: '#d9ccab' },
    taqendurt: { hood: '#e0a836', body: '#ffd45c', lit: '#ffe79a', collar: '#c9402f', line: '#8f2f24', seam: '#e0a836' },
    karakou: { hood: '#3f1838', body: '#5a2450', lit: '#7d3a70', collar: '#6b2c60', line: '#ffd97a', seam: '#3f1838' },
    maillot: { hood: '#2f9a5c', body: '#ffffff', lit: '#ffffff', collar: '#3aa868', line: '#23764a', seam: '#d9e6de' },
  };
  const dot = (g, c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
  const star = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  const daisy = (g, x, y, r) => { for (let i = 0; i < 6; i++) dot(g, '#ffffff', x + Math.cos(i * 1.047) * r * 0.62, y + Math.sin(i * 1.047) * r * 0.62, r * 0.42); dot(g, '#ffd84d', x, y, r * 0.36); };
  const PRINT = {
    blossom(g){ for (let i = 0; i < 26; i++){ const x = -160 + (i * 67) % 320, y = 186 + (i * 41) % 150; for (let k = 0; k < 5; k++) dot(g, '#fff3f6', x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 3.6); dot(g, '#ffd166', x, y, 2.4); } },
    linen(g){ g.strokeStyle = '#ffcf5c'; g.lineWidth = 9; for (let y = 180; y < 340; y += 22){ g.beginPath(); g.moveTo(-180, y + 26); g.quadraticCurveTo(0, y - 16, 180, y + 26); g.stroke(); } },
    flannel(g){ g.globalAlpha = 0.55; g.fillStyle = '#7d2f1c'; for (let x = -176; x < 180; x += 44) g.fillRect(x, 160, 15, 190); for (let y = 176; y < 340; y += 40) g.fillRect(-180, y, 360, 13); g.globalAlpha = 0.8; g.fillStyle = '#f2c14e'; for (let x = -152; x < 180; x += 44) g.fillRect(x, 160, 3, 190); for (let y = 199; y < 340; y += 40) g.fillRect(-180, y, 360, 3); g.globalAlpha = 1; },
    parka(g){ g.strokeStyle = '#345382'; g.lineWidth = 3; for (const y of [232, 274, 316]){ g.beginPath(); g.moveTo(-170, y + 10); g.quadraticCurveTo(0, y - 6, 170, y + 10); g.stroke(); } },
    vetcoat(g){ g.strokeStyle = '#cfdbe4'; g.lineWidth = 3; g.strokeRect(50, 262, 46, 60); g.fillStyle = '#e85d75'; g.fillRect(66, 282, 14, 5); g.fillRect(70.5, 277.5, 5, 14); },
    stars(g){ for (let i = 0; i < 20; i++) star(g, i % 3 ? '#ffe9a8' : '#cfd8ff', -160 + (i * 83) % 320, 192 + (i * 47) % 140, 4 + (i % 3) * 2); },
  };
  Object.assign(PRINT, {
    burnous(g){ g.strokeStyle = '#e6dabc'; g.lineWidth = 4; for (let x = -165; x < 175; x += 30){ g.beginPath(); g.moveTo(x, 160); g.quadraticCurveTo(x * 1.06, 250, x * 1.1, 345); g.stroke(); } g.strokeStyle = '#b99a62'; g.lineWidth = 6; g.beginPath(); g.moveTo(-26, 190); g.quadraticCurveTo(-34, 270, -40, 340); g.moveTo(26, 190); g.quadraticCurveTo(34, 270, 40, 340); g.stroke(); dot(g, '#b99a62', 0, 206, 9); },
    taqendurt(g){ for (const [y, h] of [[214, 30], [286, 30]]){ g.fillStyle = '#c9402f'; g.fillRect(-180, y, 360, h); for (let x = -176, i = 0; x < 180; x += 22, i++){ g.fillStyle = ['#ffe79a', '#2f8f6a', '#fff6e0'][i % 3]; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + 9, y + 4); g.lineTo(x + 18, y + h / 2); g.lineTo(x + 9, y + h - 4); g.fill(); } g.fillStyle = '#3a2a30'; g.fillRect(-180, y - 5, 360, 5); g.fillRect(-180, y + h, 360, 5); } },
    karakou(g){ g.strokeStyle = '#ffd97a'; g.lineWidth = 4; for (const s of [-1, 1]){ for (let i = 0; i < 5; i++){ const y = 194 + i * 30; g.beginPath(); g.arc(s * 34, y, 11, 0, 4.7); g.stroke(); dot(g, '#ffd97a', s * 58, y + 10, 4); dot(g, '#ffe9a8', s * 80, y - 6, 3); } g.beginPath(); g.moveTo(s * 14, 178); g.lineTo(s * 14, 340); g.stroke(); } },
    maillot(g){ g.fillStyle = '#3aa868'; for (const x of [-150, -90, -30, 30, 90, 150]) g.fillRect(x - 15, 150, 30, 200); },
  });
  const fluff = (g, c, pts, r) => pts.forEach(([x, y], i) => dot(g, c, x, y, r + (i % 3)));
  function dome(g, c, lit, y0, top){ g.fillStyle = c; g.beginPath(); g.moveTo(-101, y0); g.bezierCurveTo(-108, top + 14, -60, top, 0, top); g.bezierCurveTo(60, top, 108, top + 14, 101, y0); g.quadraticCurveTo(0, y0 - 26, -101, y0); g.fill(); g.fillStyle = lit; g.beginPath(); g.moveTo(-80, y0 - 18); g.bezierCurveTo(-82, top + 34, -46, top + 14, -10, top + 12); g.bezierCurveTo(-46, top + 34, -58, y0 - 50, -56, y0 - 24); g.fill(); }
  function band(g, c, line, y0, w){ g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-98, y0); g.quadraticCurveTo(0, y0 - 30, 98, y0); g.stroke(); if (line){ g.strokeStyle = line; g.lineWidth = 2.5; for (let i = -9; i <= 9; i++){ const x = i * 10.4, y = y0 - 15 + (x * x) / 640; g.beginPath(); g.moveTo(x, y - w * 0.36); g.lineTo(x, y + w * 0.36); g.stroke(); } } }
  const PAINTED = {
    beanie(g){ dome(g, '#ff8a75', '#ffa794', -64, -168); band(g, '#ffd9cc', '#f0a494', -66, 26); },
    bobble(g){ dome(g, '#5b8fd0', '#7dabe0', -64, -166); g.fillStyle = '#fff6e6'; for (let i = -3; i <= 3; i++) dot(g, '#fff6e6', i * 25, -112 + i * i * 2.4, 5); band(g, '#fff6e6', '#d6dee8', -66, 26); fluff(g, '#e4ebf3', [[-16, -172], [14, -170], [0, -162]], 17); fluff(g, '#ffffff', [[-10, -184], [10, -182], [0, -176], [-2, -192]], 15); },
    sunhat(g){ g.fillStyle = '#cfa050'; g.beginPath(); g.ellipse(0, -74, 168, 40, 0, 0, 7); g.fill(); g.fillStyle = '#f0cd7e'; g.beginPath(); g.ellipse(0, -80, 166, 36, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,140,60,0.45)'; g.lineWidth = 2; for (const k of [0.92, 0.8]){ g.beginPath(); g.ellipse(0, -80, 166 * k, 36 * k, 0, 0, 7); g.stroke(); } g.fillStyle = '#f0cd7e'; g.beginPath(); g.moveTo(-88, -86); g.bezierCurveTo(-86, -186, -50, -190, 0, -190); g.bezierCurveTo(50, -190, 86, -186, 88, -86); g.quadraticCurveTo(0, -62, -88, -86); g.fill(); g.fillStyle = 'rgba(255,240,200,0.6)'; g.beginPath(); g.ellipse(-40, -148, 20, 32, 0.3, 0, 7); g.fill(); g.strokeStyle = '#ff8fa3'; g.lineWidth = 20; g.beginPath(); g.moveTo(-87, -104); g.quadraticCurveTo(0, -80, 87, -104); g.stroke(); daisy(g, 62, -98, 20); },
    rainhat(g){ g.fillStyle = '#e0a21f'; g.beginPath(); g.moveTo(-150, -34); g.bezierCurveTo(-120, -88, -90, -92, 0, -94); g.bezierCurveTo(90, -92, 120, -88, 150, -34); g.bezierCurveTo(90, -66, -90, -66, -150, -34); g.fill(); dome(g, '#ffcf3f', '#ffe58a', -72, -172); g.fillStyle = '#ffcf3f'; g.beginPath(); g.moveTo(-148, -42); g.bezierCurveTo(-110, -98, -80, -100, 0, -102); g.bezierCurveTo(80, -100, 110, -98, 148, -42); g.bezierCurveTo(88, -76, -88, -76, -148, -42); g.fill(); g.strokeStyle = '#b87a12'; g.lineWidth = 3; g.beginPath(); g.moveTo(-96, -84); g.quadraticCurveTo(0, -112, 96, -84); g.stroke(); },
    muffs(g){ g.strokeStyle = '#6b5360'; g.lineWidth = 15; g.beginPath(); g.moveTo(-100, -20); g.bezierCurveTo(-112, -172, 112, -172, 100, -20); g.stroke(); g.strokeStyle = '#8a6f7c'; g.lineWidth = 8; g.stroke(); for (const s of [-1, 1]){ fluff(g, '#e88aa6', [[s * 100, -18], [s * 104, 8], [s * 96, 22], [s * 90, -4]], 24); fluff(g, '#ffb3c6', [[s * 98, -16], [s * 100, 6], [s * 94, 14]], 21); fluff(g, '#ffe1ea', [[s * 94, -14], [s * 92, 0]], 9); } },
    daisies(g){ g.strokeStyle = '#4f9a55'; g.lineWidth = 9; g.beginPath(); g.moveTo(-96, -56); g.quadraticCurveTo(0, -132, 96, -56); g.stroke(); for (let i = -4; i <= 4; i++){ const x = i * 23, y = -98 + i * i * 2.5; g.fillStyle = '#6bbf6a'; g.beginPath(); g.ellipse(x + 11, y + 6, 11, 5, 0.7, 0, 7); g.fill(); } for (let i = -4; i <= 4; i++) daisy(g, i * 23, -100 + i * i * 2.5 + (i % 2 ? 5 : 0), i % 2 ? 15 : 19); },
    chef(g){ fluff(g, '#d9e1ea', [[-66, -164], [-30, -186], [10, -190], [48, -182], [72, -160], [0, -150]], 34); fluff(g, '#ffffff', [[-62, -168], [-28, -190], [10, -194], [44, -186], [66, -164], [0, -156], [-34, -154], [36, -154]], 31); g.fillStyle = '#f3f6fa'; g.beginPath(); g.moveTo(-88, -72); g.lineTo(-82, -142); g.quadraticCurveTo(0, -166, 82, -142); g.lineTo(88, -72); g.quadraticCurveTo(0, -104, -88, -72); g.fill(); g.strokeStyle = '#c2ccd8'; g.lineWidth = 3; for (const x of [-48, -16, 16, 48]){ g.beginPath(); g.moveTo(x, -92 + x * x / 260); g.lineTo(x * 0.96, -146 + x * x / 400); g.stroke(); } },
  };
  Object.assign(PAINTED, {
    cheche(g){ dome(g, '#3b4a94', '#5f72c4', -62, -186); g.lineCap = 'round'; for (const [y, d, c] of [[-150, 22, '#5f72c4'], [-126, -20, '#4a5cb0'], [-102, 24, '#6f82d0'], [-78, -14, '#4a5cb0']]){ g.strokeStyle = '#2b3672'; g.lineWidth = 27; const w = 60 + (y + 170) * 0.44; g.beginPath(); g.moveTo(-w, y + d * 0.5); g.quadraticCurveTo(0, y - 24, w, y - d * 0.5); g.stroke(); g.strokeStyle = c; g.lineWidth = 21; g.stroke(); } g.strokeStyle = '#8b9ce2'; g.lineWidth = 4; g.beginPath(); g.moveTo(-54, -140); g.quadraticCurveTo(-10, -160, 40, -160); g.stroke(); },
    amendil(g){ dome(g, '#e2503f', '#f07a62', -58, -166); for (let i = 0; i < 9; i++){ const x = -72 + i * 18, y = -112 - (i % 3) * 16 + Math.abs(i - 4) * 3; daisy(g, x, y, 9); } g.strokeStyle = '#3a2a30'; g.lineWidth = 24; g.lineCap = 'round'; g.beginPath(); g.moveTo(-98, -58); g.quadraticCurveTo(0, -92, 98, -58); g.stroke(); g.strokeStyle = '#ffd45c'; g.lineWidth = 17; g.stroke(); for (let i = -4; i <= 4; i++){ const x = i * 21, y = -75 + x * x / 570; g.fillStyle = i % 2 ? '#c9402f' : '#2f8f6a'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.fill(); } },
  });
  X.cloth = () => CLOTH[worn.jacket] || TEAL;
  X.print = function (g){
    const f = PRINT[worn.jacket]; if (!f) return;
    g.save(); g.beginPath(); g.moveTo(-170, 330); g.bezierCurveTo(-160, 210, -110, 182, -50, 168); g.lineTo(50, 168); g.bezierCurveTo(110, 182, 160, 210, 170, 330); g.clip(); f(g); g.restore();
  };
  // over the finished jacket and collar, under the face
  X.trim = function (g){ if (worn.jacket === 'parka'){ const at = [-72, -58, -40, -20, 0, 20, 40, 58, 72].map(x => [x, 206 - Math.abs(x) * 0.62]); fluff(g, '#ead9bd', at.map(([x, y]) => [x, y + 5]), 14); fluff(g, '#fff6e6', at, 13); } };
  X.paintHat = (g, id) => { if (PAINTED[id]) PAINTED[id](g); }; // world: the small keeper wears them too
  X.hat = function (g){ if (PAINTED[worn.hat]) PAINTED[worn.hat](g); };

  // ---------- on the animals ----------
  // Everything is measured from the head sprites.js has just drawn, so it fits a hoglet, a grown giraffe and any hybrid.
  const tone = (h, s, l) => [A.hsl(h, s, Math.min(97, l + 12)), A.hsl(h, s, l), A.hsl((h + 350) % 360, s, Math.max(4, l - 15))];
  const C = { red: tone(355, 75, 54), pink: tone(342, 88, 72), blue: tone(212, 72, 62), cream: tone(42, 70, 92), coral: tone(10, 90, 70), straw: tone(42, 74, 68), black: tone(255, 14, 24), gold: tone(46, 92, 58), white: tone(210, 30, 97), leaf: tone(125, 40, 48), violet: tone(268, 60, 70), glass: '#d8f1ff', dark: '#2a2433', shine: '#ffffff', beige: tone(28, 62, 76), mint: tone(160, 48, 62) };
  // head: where a hat sits {x, y (its lower edge), w (half its width), room (rows free above)}; a bow has its own spot
  function seat(o, genes, bow){
    const { cx, hy, r } = o; let x = cx, y = hy - r * (o.stage ? 0.64 : 0.54), w = r * 0.74; // clear of glasses
    if (genes.extra === 'mane') y -= r * 0.16;
    if (genes.eyes === 'bulge'){ y = hy - r * 1.04; w = r * 0.56; if (bow){ x += r * 0.56; y = hy - r * 1.06; } }
    else if (genes.extra === 'horn'){ if (bow) y = hy - r * 0.86; else { x += r * 0.5; y = hy - r * 0.6; w = r * 0.42; } }
    else if (bow){ x += r * 0.56; y = hy - r * 0.7; }
    if (genes.ears === 'casque' && !bow){ x -= r * 0.12; w = r * 0.66; }
    return { x, y: Math.round(y), w: Math.max(2.4, w), room: Math.round(y) - 1 };
  }
  // a small overlay with its own outline, drawn onto the animal
  function lay(can, paintInto, line){ const b = new A.Buf(32, 32); paintInto(b); can.getContext('2d').drawImage(A.paint(b, C, line), 0, 0); }
  const bowAt = (b, x, y, c, big) => { x = Math.round(x); y = Math.round(y); const w = big ? 3 : 2; for (const s of [-1, 1]) for (let i = 1; i <= w; i++) b.rect(s < 0 ? x - i - 1 : x + i, y - (i > 1 ? 1 : 0) - (i > 2 ? 0 : 0), 1, i > 1 ? 3 : 1, c, i === w ? 2 : i > 1 ? 0 : 1); b.rect(x - 1, y - (big ? 1 : 0), 2, big ? 3 : 1, c, 2); };
  const HEAD = {
    bow(b, p){ bowAt(b, p.x, Math.max(2, p.y), 'pink', true); }, bluebow(b, p){ bowAt(b, p.x, Math.max(2, p.y), 'blue', true); },
    party(b, p){ const w = Math.min(3.4, p.w), h = Math.min(p.room, 8); b.tri(p.x - w, p.y + 1, p.x + w, p.y + 1, p.x, p.y - h + 1, 'violet', 1); for (let i = 1; i < h; i += 2) b.over(0, p.y - i, 32, 1, ['violet'], i % 4 === 1 ? 'gold' : 'pink', 0); b.rect(Math.round(p.x) - 1, p.y - h, 2, 2, 'gold', 0); },
    cap(b, p){ const h = Math.min(p.room - 1, Math.max(3.6, p.w * 0.8)); b.oval(p.x, p.y - 0.5, p.w, h, 'coral'); b.rect(0, p.y, 32, 32, null); const x0 = Math.round(p.x - p.w - 0.4), n = Math.round(p.w * 2 + 0.8); for (let i = 0; i < n; i++) b.rect(x0 + i, p.y - 1, 1, 2, 'cream', i % 2 ? 1 : 2); b.oval(p.x, p.y - h - 0.2, 1.3, 1.3, 'cream'); },
    straw(b, p){ const h = Math.min(p.room, Math.max(3.4, p.w * 0.75)); b.oval(p.x, p.y - 1, p.w * 0.8, h, 'straw'); b.rect(0, p.y, 32, 32, null); b.over(0, p.y - 2, 32, 1, ['straw'], 'red', 1); const w = Math.round(p.w * 1.35); b.rect(Math.round(p.x) - w, p.y - 1, w * 2, 1, 'straw', 0); b.rect(Math.round(p.x) - w + 1, p.y, w * 2 - 2, 1, 'straw', 2); },
    flowers(b, p){ const w = Math.round(p.w * 0.98), k = p.w > 4 ? 5 : 3; for (let i = -w; i < w; i++) b.set(Math.round(p.x) + i, p.y - Math.round((1 - (i + 0.5) * (i + 0.5) / (w * w)) * 1.6), 'leaf', i % 2 ? 0 : 2); for (let i = 0; i < k; i++){ const u = i / (k - 1) * 2 - 1, x = Math.round(p.x + u * (w - 1) - 0.5), y = p.y - Math.round((1 - u * u) * 1.6); const c = ['pink', 'white', 'violet', 'white', 'pink'][i]; b.rect(x - 1, y, 3, 1, c, 0); b.rect(x, y - 1, 1, 3, c, 1); b.set(x, y, 'gold', 0); } },
    tophat(b, p){ const w = Math.round(Math.min(3.6, p.w * 0.72)), h = Math.min(p.room, 6), B = Math.round(Math.min(6, p.w * 1.02)), x = Math.round(p.x); b.rect(x - w, p.y - h, w * 2, h, 'black', 1); b.rect(x - w + 1, p.y - h, 1, h, 'black', 0); b.rect(x - w, p.y - 2, w * 2, 1, 'red', 1); b.rect(x - B, p.y - 1, B * 2, 1, 'black', 0); },
    gold(b, p){ const w = Math.round(Math.min(4, p.w * 0.74)), x = Math.round(p.x), h = Math.min(4, p.room); b.rect(x - w, p.y - 2, w * 2, 2, 'gold', 1); for (const i of [-w, -1, w - 1]){ b.rect(i === -1 ? x - 1 : x + i, p.y - h - (i === -1 ? 0 : -1), i === -1 ? 2 : 1, h - 2 + 1, 'gold', 0); } b.rect(x - 1, p.y - 2, 2, 1, 'red', 0); b.set(x - w + 1, p.y - 2, 'blue', 0); b.set(x + w - 2, p.y - 2, 'blue', 0); },
  };
  HEAD.chechia = (b, p) => { const w = Math.round(Math.min(4, p.w * 0.8)), h = Math.min(p.room, 4), x = Math.round(p.x); b.rect(x - w, p.y - h, w * 2, h, 'red', 1); b.rect(x - w + 1, p.y - h, 1, h, 'red', 0); b.rect(x - w, p.y - 1, w * 2, 1, 'red', 2); b.rect(x, p.y - h - 1, 1, 1, 'black', 1); b.rect(x + 1, p.y - h, 1, 2, 'black', 1); };
  // neck: {x, y, w} just under the chin, or round a long neck
  function collar(o, genes){
    const { cx, hy, r, P, by } = o;
    if (P.neck) return { x: cx, y: Math.round(hy + r * 0.9 + 1), w: P.thin ? 2 : 3, long: true };
    const y = P.swim ? hy + r * 0.72 : P.side ? hy + r * 0.8 : P.haunch ? hy + r * 0.8 : hy + r * 0.86;
    return { x: cx, y: Math.min(27, Math.round(y)), w: Math.min(r * 0.68, P.side || P.swim ? 9 : P.brx + 1.4) };
  }
  const dip = (n, x) => Math.round((1 - Math.min(1, ((x + 0.5) * (x + 0.5)) / (n.w * n.w))) * (n.long ? 0 : 1.4));
  function wrap(b, n, h, colour){ const w = Math.round(n.w), x0 = Math.round(n.x); for (let i = -w; i < w; i++){ for (let j = 0; j < h; j++){ const [c, t] = colour(i + 40, j, i); b.set(x0 + i, n.y + dip(n, i) + j, c, t); } } return x0; }
  const NECK = {
    scarf(b, n){ const x0 = wrap(b, n, 2, (i, j) => ['red', j ? 2 : i % 5 === 0 ? 0 : 1]), t = Math.round(n.w * 0.4), y = n.y + 2 + dip(n, t); b.rect(x0 + t, y - 1, 2, Math.min(5, 30 - y), 'red', 1); b.rect(x0 + t, Math.min(28, y + 3), 2, 1, 'red', 2); },
    stripy(b, n){ const s = i => Math.floor(i / 2) % 2 ? 'mint' : 'cream', x0 = wrap(b, n, 2, (i, j) => [s(i), j ? 2 : 1]), t = -Math.round(n.w * 0.4) - 2, y = n.y + 2 + dip(n, t); for (let j = -1; j < Math.min(5, 29 - y); j++) b.rect(x0 + t, y + j, 2, 1, Math.floor((j + 1) / 2) % 2 ? 'cream' : 'mint', 1); },
    bowtie(b, n){ bowAt(b, n.x, Math.min(27, n.y + (n.long ? 1 : 2)), 'violet', true); },
    bell(b, n){ const x0 = wrap(b, n, 1, () => ['blue', 1]), y = n.y + dip(n, 0) + 1; b.rect(x0 - 1, y, 2, 2, 'gold', 0); b.set(x0, y + 1, 'gold', 2); },
    garland(b, n){ wrap(b, n, 1, () => ['leaf', 1]); const w = Math.round(n.w), x0 = Math.round(n.x); for (let i = -w + 1; i < w; i += 4){ const y = n.y + dip(n, i); b.rect(x0 + i - 1, y, 3, 1, 'white', 0); b.rect(x0 + i, y - 1, 1, 3, 'white', 1); b.set(x0 + i, y, 'gold', 0); } },
  };
  NECK.jasminechain = (b, n) => { wrap(b, n, 1, i => [i % 2 ? 'white' : 'cream', i % 2 ? 0 : 1]); const x0 = Math.round(n.x), y = n.y + dip(n, 0) + 1; b.rect(x0 - 1, y, 2, 2, 'white', 0); b.set(x0, y + 2, 'leaf', 1); };
  NECK.brooch = (b, n) => { wrap(b, n, 1, () => ['red', 2]); const x0 = Math.round(n.x), y = n.y + dip(n, 0) + 1; b.rect(x0 - 2, y, 4, 1, 'glassy', 1); b.rect(x0 - 1, y + 1, 2, 1, 'red', 0); b.set(x0, y + 2, 'glassy', 2); };
  NECK.kerchief = (b, n) => { wrap(b, n, 2, (i, j) => (i + j) % 4 ? ['red', j ? 2 : 1] : ['gold', 0]); const x0 = Math.round(n.x), y = n.y + 2 + dip(n, 0); b.rect(x0 - 2, y, 4, 1, 'red', 1); b.rect(x0 - 1, y + 1, 2, 1, 'gold', 0); };
  C.glassy = tone(205, 26, 78);
  // glasses: straight onto the picture, round the eyes the face has just drawn. e: {lx, rx, ey, w (2, or 3 for a baby)}
  function glasses(g, id, e){
    const p = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, W = e.w + 2, top = e.ey - 2, mid = e.lx - 1 + W;
    const frame = { specs: '#5a2f1c', shades: '#201c2a', hearts: '#e0436b' }[id];
    p(frame, mid, e.ey - 1, Math.max(1, e.rx - 1 - mid), 1);
    for (const x0 of [e.lx - 1, e.rx - 1]){
      if (id === 'specs'){ g.globalAlpha = 0.5; p(C.glass, x0 + 1, top + 1, W - 2, 3); g.globalAlpha = 1; p(frame, x0 + 1, top, W - 2, 1); p(frame, x0 + 1, top + 4, W - 2, 1); p(frame, x0, top + 1, 1, 3); p(frame, x0 + W - 1, top + 1, 1, 3); }
      else if (id === 'shades'){ p(frame, x0, top + 1, W, 3); p(frame, x0 + 1, top + 4, W - 2, 1); p('#4b5f8f', x0 + 1, top + 2, 1, 1); p('#ffffff', x0 + W - 2, top + 1, 1, 1); }
      else { p(frame, x0, top + 1, W, 2); p(frame, x0, top, 1, 1); p(frame, x0 + 1, top, W > 4 ? 1 : 0, 1); p(frame, x0 + W - 1, top, 1, 1); p(frame, x0 + W - 2, top, W > 4 ? 1 : 0, 1); p(frame, x0 + 1, top + 3, W - 2, 1); p(frame, x0 + (W >> 1), top + 4, 1, 1); if (W === 4) p(frame, x0 + 1, top + 4, 1, 1); p('#ff9db5', x0 + 1, top + 1, 1, 1); }
    }
  }
  X.onAnimal = function (can, genes, o){
    const w = genes.wear; if (!w) return;
    const line = '#2f2436';
    if (NECK[w.neck]) lay(can, b => NECK[w.neck](b, collar(o, genes)), line);
    if (w.patch){ const g = can.getContext('2d'), x = Math.round(o.cx - o.r * 0.72), y = Math.round(o.hy - o.r * (genes.eyes === 'bulge' ? 0.1 : 0.56)); g.fillStyle = '#b98660'; g.fillRect(x, y + 1, 5, 1); g.fillStyle = '#f4cfa8'; g.fillRect(x, y, 5, 1); g.fillRect(x + 1, y + 1, 3, 1); g.fillStyle = '#fff6ea'; g.fillRect(x + 2, y, 1, 2); }
    if (w.face && o.eyes && /^(specs|shades|hearts)$/.test(w.face)) glasses(can.getContext('2d'), w.face, o.eyes);
    if (HEAD[w.head]) lay(can, b => HEAD[w.head](b, seat(o, genes, w.head === 'bow' || w.head === 'bluebow')), line);
  };

  // ---------- small pictures, 16 x 16 ----------
  const P2 = Object.assign({ brown: tone(26, 52, 48), crust: tone(34, 62, 62), purple: tone(285, 42, 50), green: tone(105, 45, 52), orange: tone(28, 90, 62), sack: tone(36, 40, 78), steel: tone(210, 16, 72), yellow: tone(50, 90, 72), rose: tone(350, 80, 82), glassy: tone(195, 55, 84), wood: tone(24, 40, 44) }, C);
  const bowl = (b, fill) => { b.oval(8, 8, 6, 2.6, fill); for (let y = 9; y < 14; y++) b.rect(2 + (y - 9), y, 12 - (y - 9) * 2, 1, 'blue', y > 11 ? 2 : 1); b.rect(1, 8, 14, 1, 'blue', 0); for (const x of [4, 7, 10]) b.rect(x, 10, 2, 1, 'cream', 0); b.rect(3, 7, 10, 1, fill, 0); };
  const DRAW = {
    oats(b){ b.rect(3, 4, 10, 11, 'sack', 1); b.rect(3, 4, 2, 11, 'sack', 0); b.rect(4, 2, 8, 2, 'crust', 1); b.rect(5, 7, 6, 5, 'cream', 1); for (const [x, y] of [[6, 8], [9, 9], [7, 10]]) b.set(x, y, 'crust', 2); },
    flour(b){ b.rect(3, 4, 10, 11, 'white', 1); b.rect(11, 4, 2, 11, 'white', 2); b.rect(4, 2, 8, 2, 'white', 2); b.rect(5, 7, 6, 4, 'blue', 0); b.rect(7, 8, 2, 2, 'white', 0); },
    sugar(b){ b.rect(4, 5, 8, 9, 'glassy', 1); b.rect(5, 7, 6, 7, 'white', 0); b.rect(4, 3, 8, 2, 'pink', 1); b.rect(5, 6, 1, 6, 'glassy', 0); },
    butter(b){ b.rect(2, 11, 12, 2, 'glassy', 2); b.rect(3, 6, 10, 5, 'yellow', 1); b.rect(3, 6, 10, 2, 'yellow', 0); b.rect(9, 6, 1, 5, 'yellow', 2); },
    cream(b){ b.rect(5, 6, 6, 8, 'white', 1); b.rect(6, 3, 4, 3, 'white', 0); b.rect(6, 2, 4, 1, 'pink', 1); b.rect(10, 7, 1, 7, 'white', 2); b.rect(6, 9, 3, 3, 'blue', 0); },
    porridge(b){ bowl(b, 'purple'); for (const [x, y] of [[6, 7], [9, 8], [10, 6]]) b.set(x, y, 'blue', 2); },
    soup(b){ bowl(b, 'green'); b.rect(6, 7, 2, 1, 'cream', 0); b.set(10, 8, 'leaf', 2); },
    fishcakes(b){ b.oval(8, 12.6, 7, 1.8, 'white'); for (const [x, y] of [[5.4, 8], [10.6, 8]]){ b.oval(x, y, 3.6, 3, 'crust'); b.rect(Math.round(x) - 2, y - 1, 1, 1, 'brown', 1); b.rect(Math.round(x), y + 1, 1, 1, 'brown', 1); } b.oval(8, 4.6, 3, 1.6, 'orange'); b.tri(10, 4.6, 13, 2.6, 13, 6.6, 'orange', 1); b.set(6, 4, 'dark'); },
    crunch(b){ b.rect(2, 6, 12, 6, 'crust', 1); b.rect(2, 6, 12, 1, 'crust', 0); b.rect(2, 11, 12, 1, 'crust', 2); for (const [x, y] of [[4, 8], [7, 9], [10, 7], [12, 9], [5, 10]]) b.rect(x, y, 2, 1, 'brown', 2); },
    smoothie(b){ for (let y = 5; y < 14; y++){ const i = Math.floor((y - 5) / 4); b.rect(4 + i, y, 8 - i * 2, 1, y < 8 ? 'yellow' : y < 11 ? 'orange' : 'pink', 1); } b.rect(4, 4, 8, 1, 'white', 0); b.rect(9, 0, 1, 5, 'red', 1); },
    biscuits(b){ for (const [x, y] of [[6, 6], [10, 11]]){ b.oval(x, y, 4.2, 3.8, 'crust'); b.rect(x - 2, y - 1, 1, 1, 'gold', 0); b.rect(x + 1, y, 1, 1, 'brown', 1); b.rect(x - 1, y + 1, 1, 1, 'brown', 1); } b.rect(5, 2, 3, 1, 'gold', 0); },
    crumble(b){ b.rect(2, 9, 12, 5, 'red', 1); b.rect(3, 13, 10, 1, 'red', 2); for (let i = 0; i < 6; i++) b.oval(3.4 + i * 1.9, 8 - (i % 2), 1.8, 1.7, 'crust'); },
    cake(b){ b.rect(2, 7, 12, 7, 'pink', 1); b.rect(2, 10, 12, 1, 'cream', 0); b.rect(2, 6, 12, 2, 'cream', 0); for (const x of [3, 6, 9, 12]) b.set(x, 8, 'cream', 0); b.rect(7, 2, 2, 4, 'blue', 1); b.rect(7, 1, 2, 1, 'gold', 0); },
    // from kitchens in Algeria, and the basket for the neighbours' shelf
    semolina(b){ b.rect(3, 5, 10, 10, 'sack', 1); b.rect(3, 5, 2, 10, 'sack', 0); b.oval(8, 5, 5, 2, 'yellow'); b.rect(6, 3, 4, 2, 'yellow', 0); b.rect(5, 9, 6, 3, 'red', 1); b.rect(7, 10, 2, 1, 'cream', 0); },
    couscous(b){ b.oval(8, 7, 6, 3.6, 'yellow'); b.rect(6, 3, 4, 1, 'yellow', 0); for (const [x, y, c] of [[4, 6, 'orange'], [7, 4, 'green'], [10, 5, 'orange'], [6, 7, 'red'], [9, 7, 'green'], [11, 7, 'purple'], [3, 8, 'green']]) b.rect(x, y, 2, 1, c, 1); b.rect(1, 9, 14, 2, 'red', 1); b.rect(1, 9, 14, 1, 'red', 0); for (const x of [3, 6, 9, 12]) b.set(x, 10, 'gold', 0); b.rect(3, 11, 10, 1, 'red', 2); b.rect(5, 12, 6, 2, 'red', 2); },
    mhadjeb(b){ b.rect(2, 5, 12, 8, 'yellow', 1); b.rect(2, 5, 12, 1, 'yellow', 0); b.rect(2, 12, 12, 1, 'crust', 2); b.rect(8, 6, 1, 6, 'crust', 1); for (const [x, y] of [[4, 7], [11, 8], [5, 10], [10, 11]]) b.rect(x, y, 2, 1, 'crust', 1); b.rect(12, 7, 2, 4, 'red', 1); b.set(13, 8, 'green', 1); },
    baghrir(b){ b.oval(8, 9, 7, 5, 'yellow'); for (const [x, y] of [[5, 7], [8, 6], [11, 7], [3, 9], [6, 9], [9, 9], [12, 9], [5, 11], [8, 12], [11, 11]]) b.set(x, y, 'crust', 2); b.rect(7, 7, 3, 2, 'gold', 0); b.set(10, 8, 'gold', 1); },
    makrout(b){ for (const [x, y] of [[1, 9], [8, 9], [4, 4]]){ b.rect(x + 1, y, 6, 4, 'crust', 1); b.rect(x + 1, y, 6, 1, 'crust', 0); b.rect(x + 3, y + 1, 2, 2, 'brown', 2); b.set(x + 1, y + 3, 'crust', 2); } },
    basket(b){ b.oval(8, 5, 5, 4.4, 'wood', true); b.oval(8, 6, 3.8, 3.8, 'cream', true); b.oval(5, 7, 2.2, 2.2, 'red'); b.oval(9, 6.4, 2.2, 2.2, 'orange'); b.oval(12, 7.4, 1.8, 1.8, 'purple'); b.rect(1, 8, 14, 2, 'crust', 0); b.rect(2, 10, 12, 4, 'crust', 1); for (const x of [4, 7, 10]) b.rect(x, 10, 1, 4, 'crust', 2); },
    syrup(b){ b.rect(4, 6, 8, 8, 'gold', 1); b.rect(4, 6, 2, 8, 'gold', 0); b.rect(6, 3, 4, 3, 'gold', 2); b.rect(5, 1, 6, 2, 'white', 1); b.rect(5, 8, 6, 4, 'white', 0); b.rect(7, 9, 2, 2, 'red', 1); },
    cloth(b){ b.rect(2, 5, 12, 8, 'glassy', 1); b.rect(2, 5, 12, 2, 'glassy', 0); b.rect(2, 9, 12, 1, 'blue', 1); b.rect(12, 5, 2, 8, 'glassy', 2); b.set(4, 14, 'blue', 0); b.set(8, 15, 'blue', 0); },
    tea(b){ b.rect(4, 6, 7, 8, 'glassy', 1); b.rect(5, 8, 5, 6, 'gold', 2); b.rect(4, 6, 1, 8, 'glassy', 0); b.rect(6, 5, 2, 2, 'leaf', 0); b.rect(8, 6, 2, 1, 'leaf', 2); b.rect(3, 14, 9, 1, 'gold', 1); b.rect(5, 2, 1, 3, 'white', 0); b.rect(8, 3, 1, 3, 'white', 0); },
    plaster(b){ b.rect(1, 6, 14, 5, 'beige', 1); b.rect(1, 6, 14, 1, 'beige', 0); b.rect(5, 6, 6, 5, 'cream', 1); for (const [x, y] of [[3, 7], [3, 9], [12, 7], [12, 9]]) b.set(x, y, 'beige', 2); },
    lotion(b){ b.rect(4, 6, 8, 8, 'cream', 1); b.rect(10, 6, 2, 8, 'cream', 2); b.rect(7, 3, 2, 3, 'steel', 1); b.rect(4, 2, 5, 1, 'steel', 1); b.oval(8, 10, 2.2, 2.2, 'crust'); },
    mint(b){ b.oval(8, 8, 4, 4, 'white'); for (const [x, y] of [[6, 5], [10, 6], [9, 10], [5, 9]]) b.rect(x, y, 2, 2, 'mint', 1); b.tri(1, 5, 1, 11, 5, 8, 'mint', 1); b.tri(15, 5, 15, 11, 11, 8, 'mint', 1); },
    warm(b){ b.rect(7, 1, 3, 10, 'white', 1); b.oval(8.5, 12, 2.8, 2.6, 'red'); b.rect(8, 5, 1, 7, 'red', 1); for (const y of [3, 5, 7]) b.set(9, y, 'steel', 2); },
    listen(b){ b.rect(2, 1, 2, 2, 'dark'); b.rect(9, 1, 2, 2, 'dark'); for (const x of [2, 10]) b.rect(x, 3, 1, 3, 'steel', 2); b.rect(3, 6, 1, 1, 'steel', 2); b.rect(9, 6, 1, 1, 'steel', 2); b.rect(4, 7, 5, 1, 'steel', 2); b.rect(6, 8, 1, 4, 'pink', 1); b.rect(7, 12, 4, 1, 'pink', 1); b.rect(11, 9, 1, 3, 'pink', 1); b.oval(12, 7, 2.2, 2.2, 'steel'); b.rect(11, 6, 2, 1, 'white', 0); },
    look(b){ b.oval(7, 6.5, 5, 5, 'wood', true); b.oval(7, 6.5, 3.6, 3.6, 'glassy', true); b.rect(5, 4, 2, 1, 'white', 0); for (let i = 0; i < 4; i++) b.rect(10 + i, 10 + i, 2, 2, 'wood', 1); },
    sticker(b){ b.oval(8, 8, 7, 7, 'gold'); b.oval(8, 8, 5.4, 5.4, 'cream', true); b.oval(8, 10, 2.4, 1.9, 'pink'); for (const [x, y] of [[4.8, 7], [7, 5], [9.4, 5], [11.4, 7]]) b.oval(x, y, 1, 1.2, 'pink'); },
  };
  const kept = new Map();
  X.pic = function (id){ let c = kept.get(id); if (!c){ const b = new A.Buf(16, 16); if (DRAW[id]) DRAW[id](b); c = A.paint(b, P2, '#4a3540'); kept.set(id, c); } return c; };
  X.PICS = Object.keys(DRAW); X.HEAD = Object.keys(HEAD); X.NECK = Object.keys(NECK); X.HATS = Object.keys(HATS); X.PAINTED = Object.keys(PAINTED); X.JACKETS = Object.keys(JACKETS); X.CLOTH = Object.keys(CLOTH); X.SHOES = Object.keys(SHOES);

  // ---------- two corners for the house ----------
  const FURN = {
    kitchen(p){ p('#6b4a3a', 1, 14, 30, 1); p('#f3e2c7', 1, 5, 30, 9); p('#d8bf98', 1, 13, 30, 1); p('#c98a52', 0, 4, 32, 2); p('#e8b27a', 0, 4, 32, 1); p('#8fc7b5', 3, 7, 7, 6); p('#6cab98', 3, 12, 7, 1); p('#fff6e6', 8, 9, 1, 2); p('#4a4f5c', 13, 7, 9, 6); p('#ffb35c', 15, 9, 5, 3); p('#ffe08a', 16, 10, 3, 2); p('#8fc7b5', 25, 7, 5, 6); p('#fff6e6', 26, 9, 1, 2); p('#e5636b', 14, 0, 7, 4); p('#f58d8d', 14, 0, 7, 1); p('#b8434e', 13, 1, 1, 1); p('#b8434e', 21, 1, 1, 1); p('#ffffff', 26, 1, 3, 3); p('#ffb3c6', 26, 1, 3, 1); p('#d9a05b', 4, 2, 5, 2); },
    vetdesk(p){ p('#5b7a8a', 2, 13, 3, 2); p('#5b7a8a', 27, 13, 3, 2); p('#eaf4f7', 1, 7, 30, 6); p('#c4d9e2', 1, 12, 30, 1); p('#ffffff', 1, 7, 30, 1); p('#bfe3d6', 6, 5, 15, 3); p('#dff3ea', 6, 5, 15, 1); p('#ffffff', 22, 0, 9, 7); p('#c4d9e2', 22, 6, 9, 1); p('#e85d75', 26, 1, 1, 5); p('#e85d75', 24, 3, 5, 1); p('#ff9db5', 2, 3, 2, 4); p('#ffffff', 2, 2, 2, 1); p('#ffcf5c', 10, 9, 3, 3); p('#fff3b0', 11, 10, 1, 1); },
  };
  const decor = A.decor, made2 = new Map();
  A.decor = function (item, w = 1, h = 1){
    if (!FURN[item]) return decor.call(A, item, w, h);
    let c = made2.get(item); if (!c){ c = document.createElement('canvas'); c.width = 32; c.height = 16; const g = c.getContext('2d'); FURN[item]((col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); }); made2.set(item, c); }
    return c;
  };
  root.ZooThingsArt = X;
})(typeof self !== 'undefined' ? self : this);
