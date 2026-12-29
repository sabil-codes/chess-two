// The cutscenes of chapters 7 to 12: one at the start and one at the end of each, and three in the middle.
// Drawn on the same 960 x 540 stage as the opening (scenes.js plays them), with the people from story-people.js and the
// letter drawings from story-letters.js. Tunes are ch7 to ch12 (music.js or a file beside it); without one a scene is silent.
// window.ZooStoryScenes: make(id, {keeper, state, event}) gives the list of shots, ids is every id there is.
(function (root){
  'use strict';
  const A = root.ZooArt, Z = root.ZooSim, Sc = root.ZooScenes, P = root.ZooPeople, K = Sc.kit, W = Sc.W, H = Sc.H, TAU = Math.PI * 2;
  const { oval, line, shape } = P;
  const N = { vet: Z.PEOPLE.vet.name, post: Z.PEOPLE.post.name, kid: Z.PEOPLE.kid.name };
  // On a wide screen the words sit in a box over the bottom of the stage, so a scene with figures standing on the ground is
  // drawn higher by this much (0 on an upright phone, where scenes.js puts the words underneath). What hangs in the sky adds it back.
  let up = 0; const LIFT = 74, D = H + LIFT + 6; // D: how far down the ground is painted
  const lifted = (g, f) => { up = innerHeight > innerWidth * 1.15 ? 0 : LIFT; g.save(); g.translate(0, -up); try { f(); } finally { g.restore(); up = 0; } };
  const sky = (g, cols) => { K.sky(g, cols); g.fillStyle = cols[cols.length - 1]; g.fillRect(0, H - 1, W, D - H + 1); };
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const px = (g, img, x, y, h, flip) => { if (root.ZooCrisp && !img.core) img = root.ZooCrisp.look(img); /* world */ const k = img.core || img, w = h * (k.w || k.width) / (k.h || k.height); g.save(); g.imageSmoothingEnabled = false; g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); if (img.core) root.ZooKeeper.put(g, img, -w / 2, -h, w, h); else g.drawImage(img, -w / 2, -h, w, h); g.restore(); };
  const shadow = (g, x, y, r, a = 0.16) => oval(g, 'rgba(30,20,50,' + a + ')', x, y, r, r * 0.2);
  const bounce = (t, i, h) => Math.abs(Math.sin(t * 3 + i * 1.3)) * h;

  // ---------- places ----------
  function house(g, x, y, k, o = {}){
    g.save(); g.translate(x, y); g.scale(k, k);
    g.fillStyle = o.snow ? '#e9d9c4' : '#fbe7c6'; g.fillRect(0, 0, 90, 60); shape(g, '#e36d6d', () => { g.moveTo(-12, 2); g.lineTo(45, -38); g.lineTo(102, 2); }); g.fillStyle = '#9c6b5a'; g.fillRect(68, -36, 11, 24);
    if (o.snow){ shape(g, '#ffffff', () => { g.moveTo(-15, 4); g.lineTo(45, -45); g.lineTo(105, 4); g.quadraticCurveTo(92, 8, 84, -4); g.lineTo(45, -30); g.lineTo(6, -4); g.quadraticCurveTo(-4, 8, -15, 4); }); g.fillRect(66, -41, 15, 6); }
    g.fillStyle = '#a8683f'; g.fillRect(36, 26, 18, 34); g.fillStyle = o.lit ? '#ffd97a' : '#bfe7ff'; g.fillRect(10, 16, 16, 14); g.fillRect(64, 16, 16, 14); g.fillStyle = '#6b4a3a'; g.fillRect(17, 16, 1.5, 14); g.fillRect(71, 16, 1.5, 14);
    g.restore();
    if (o.lit) for (const wx of [18, 72]){ const q = g.createRadialGradient(x + wx * k, y + 23 * k, 2, x + wx * k, y + 23 * k, 44 * k); q.addColorStop(0, 'rgba(255,217,122,0.45)'); q.addColorStop(1, 'rgba(255,217,122,0)'); g.fillStyle = q; g.fillRect(x + wx * k - 50 * k, y - 30 * k, 100 * k, 100 * k); }
  }
  const smoke = (g, t, x, y) => { for (let i = 0; i < 5; i++){ const k = (t * 0.22 + i / 5) % 1; g.globalAlpha = 0.4 * (1 - k); oval(g, '#ffffff', x + Math.sin(k * 5 + i) * 12, y - k * 90, 7 + k * 16, 7 + k * 14); } g.globalAlpha = 1; };
  const cloud = (g, x, y, s, a = 0.85) => { g.globalAlpha = a; for (const [dx, dy, r] of [[0, 0, 24], [26, -10, 30], [58, -4, 26], [84, 2, 18]]) oval(g, '#ffffff', x + dx * s, y + dy * s, r * s, r * 0.72 * s); g.globalAlpha = 1; };
  const tree = (g, x, y, s, snow, tone = ['#3b9a50', '#348a48', '#5bb667']) => { g.fillStyle = '#7a5236'; g.fillRect(x - 7 * s, y - 42 * s, 14 * s, 44 * s); for (const [dx, dy, r, c] of [[0, -78, 38, tone[0]], [-24, -58, 26, tone[0]], [25, -58, 26, tone[1]], [-8, -88, 24, tone[2]]]) oval(g, c, x + dx * s, y + dy * s, r * s, r * s * 0.92); if (snow) for (const [dx, dy, r] of [[-6, -104, 26], [-28, -76, 15], [28, -74, 16]]) oval(g, '#ffffff', x + dx * s, y + dy * s, r * s, r * 0.5 * s); };
  const fence = (g, y, c, from = 0, to = W, gap) => { for (let x = from; x < to; x += 44){ if (gap && x > gap[0] - 30 && x < gap[1]) continue; g.fillStyle = c; g.fillRect(x, y - 44, 12, 52); shape(g, c, () => { g.moveTo(x, y - 44); g.lineTo(x + 6, y - 52); g.lineTo(x + 12, y - 44); }); if (!(gap && x + 44 > gap[0] - 30 && x < gap[1])){ g.fillRect(x, y - 34, 46, 7); g.fillRect(x, y - 14, 46, 7); } } };
  // the zoo's yard, on the hill. time: day, dusk, night, snow
  function yard(g, t, time = 'day', o = {}){
    const snow = time === 'snow', night = time === 'night';
    sky(g, { day: ['#8fd3f4', '#c9ecf7', '#fff4d8'], dusk: ['#5d5a9c', '#c98aa8', '#ffc79a'], night: ['#141b3c', '#2b3468', '#4d4c84'], snow: ['#aebfd6', '#d3deea', '#eef2f6'] }[time]);
    if (night) for (let i = 0; i < 60; i++){ g.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.4 + i * 2.1); g.fillStyle = '#fff8dc'; g.fillRect((i * 173.3) % W, (i * 61.7) % 250, 1 + i % 3, 1 + i % 3); } g.globalAlpha = 1;
    if (night){ oval(g, 'rgba(255,246,214,0.16)', 180, 92 + up, 66, 66); oval(g, '#fff6d6', 180, 92 + up, 36, 36); oval(g, '#efe2b4', 170, 84 + up, 8, 6); oval(g, '#efe2b4', 192, 101 + up, 6, 5); }
    if (time === 'dusk'){ oval(g, 'rgba(255,226,150,0.35)', 200, 288, 92, 92); oval(g, '#ffe39a', 200, 288, 48, 48); }
    if (time === 'day'){ oval(g, 'rgba(255,240,180,0.5)', 826, 84 + up, 66, 66); oval(g, '#fff0a8', 826, 84 + up, 40, 40); cloud(g, 120 + (t * 5) % 1100 - 100, 86 + up, 1); cloud(g, 520 + (t * 3) % 700 - 60, 54 + up, 0.7, 0.7); }
    const c = { day: ['#b5e0a0', '#8fd07c', '#79c267'], dusk: ['#a08fa8', '#7d8f78', '#647c62'], night: ['#36446e', '#2f4a5e', '#294352'], snow: ['#dbe5ef', '#eaf0f6', '#f8fafc'] }[time];
    K.hills(g, 292, c[0], 18, 0.7); K.hills(g, 330, c[1], 14, 2.2);
    house(g, 622, 282, 1.12, { lit: night || time === 'dusk' || snow, snow }); if (snow || night || time === 'dusk') smoke(g, t, 706, 240);
    for (const [x, y, k] of [[558, 352, 0.9], [806, 356, 1.05], [66, 372, 1.25]]) tree(g, x, y, k, snow, { night: ['#1f4a52', '#1b414b', '#2b5c60'], dusk: ['#4c7a5c', '#446f55', '#648d66'] }[time]);
    fence(g, 392, { day: '#d9ab79', dusk: '#a87f72', night: '#5a5674', snow: '#b99a80' }[time], 0, W, o.gap);
    if (snow){ g.fillStyle = '#ffffff'; for (let x = 0; x < W; x += 44) g.fillRect(x - 1, 340, 14, 5); }
    g.fillStyle = K.grad(g, 392, H, [c[2], { day: '#64ad56', dusk: '#4d6350', night: '#1d3140', snow: '#dfe8f1' }[time]]); g.beginPath(); g.moveTo(0, 398); g.quadraticCurveTo(W / 2, 382, W, 398); g.lineTo(W, D); g.lineTo(0, D); g.fill();
    if (!snow && !night) for (let i = 0; i < 26; i++){ const x = (i * 137) % W, y = 412 + (i * 53) % 116; g.fillStyle = ['#ffffff', '#ffd166', '#ff9fb5', '#c9a7ff'][i % 4]; g.globalAlpha = time === 'dusk' ? 0.6 : 0.95; g.fillRect(x - 3, y, 8, 3); g.fillRect(x, y - 3, 3, 8); } g.globalAlpha = 1;
  }
  const flakes = (g, t, n, wind = 14, a = 0.9) => { g.fillStyle = '#ffffff'; for (let i = 0; i < n; i++){ const sp = 34 + (i % 5) * 16, y = (t * sp + i * 71.3) % (H + 20) - 10, x = ((i * 127.7 + Math.sin(t * 0.7 + i) * 20 + t * wind) % (W + 20) + W + 20) % (W + 20) - 10, r = 1.6 + (i % 4) * 0.9; g.globalAlpha = a * (0.6 + (i % 3) * 0.2); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1; };
  // the big room: a fire, a window with the weather in it, a round rug
  function room(g, t, o = {}){
    g.fillStyle = K.grad(g, 0, 330, o.night ? ['#5d4560', '#8a6068'] : ['#ffedcb', '#fbdfb8']); g.fillRect(0, 0, W, 330);
    g.fillStyle = o.night ? 'rgba(255,220,170,0.06)' : 'rgba(214,168,110,0.18)'; for (let x = 0; x < W; x += 56) g.fillRect(x, 0, 26, 330);
    g.fillStyle = K.grad(g, 330, H, o.night ? ['#6e4a46', '#4b3140'] : ['#d3a06d', '#b9834f']); g.fillRect(0, 330, W, D - 330); g.fillStyle = 'rgba(60,30,20,0.16)'; for (let y = 362; y < D; y += 38) g.fillRect(0, y, W, 3); g.fillStyle = o.night ? '#46303c' : '#a8683f'; g.fillRect(0, 324, W, 9);
    // the window
    const wx = 96, wy = 70; g.fillStyle = '#7a4a34'; g.fillRect(wx - 12, wy - 12, 214, 174); g.save(); g.beginPath(); g.rect(wx, wy, 190, 150); g.clip();
    g.fillStyle = K.grad(g, wy, wy + 150, o.night ? ['#141b3c', '#3b4478'] : ['#a9defa', '#eaf7ff']); g.fillRect(wx, wy, 190, 150);
    if (o.snow){ g.fillStyle = '#e8eef8'; g.beginPath(); g.moveTo(wx, 200); g.quadraticCurveTo(wx + 90, 172, wx + 190, 196); g.lineTo(wx + 190, 230); g.lineTo(wx, 230); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 34; i++) g.fillRect(wx + (i * 47 + t * 8) % 190, wy + (i * 31 + t * (26 + i % 4 * 9)) % 150, 3, 3); }
    else if (o.night) for (let i = 0; i < 16; i++){ g.fillStyle = '#fff8dc'; g.fillRect(wx + (i * 53) % 190, wy + (i * 37) % 110, 2, 2); }
    g.restore(); g.fillStyle = '#7a4a34'; g.fillRect(wx + 90, wy, 8, 150); g.fillRect(wx, wy + 70, 190, 8); g.fillStyle = '#e98a9a'; for (const cx of [wx - 26, wx + 176]) shape(g, '#e98a9a', () => { g.moveTo(cx, wy - 18); g.lineTo(cx + 40, wy - 18); g.quadraticCurveTo(cx + 26, wy + 80, cx + 44, wy + 172); g.lineTo(cx - 4, wy + 172); g.quadraticCurveTo(cx + 12, wy + 80, cx, wy - 18); });
    // the fire
    const fx = 690, fl = Math.sin(t * 9) * 4 + Math.sin(t * 13.7) * 3; g.fillStyle = '#b8a99a'; g.fillRect(fx - 100, 128, 200, 210); g.fillStyle = '#d9cdbf'; g.fillRect(fx - 116, 112, 232, 22); g.fillStyle = '#a39485'; for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) if (y < 1 || x === 0 || x === 3) g.strokeRect && g.fillRect(fx - 96 + x * 50 + (y % 2) * 8, 142 + y * 38, 38, 4);
    shape(g, '#2b2030', () => { g.moveTo(fx - 64, 338); g.lineTo(fx - 64, 224); g.quadraticCurveTo(fx, 160, fx + 64, 224); g.lineTo(fx + 64, 338); });
    for (const [w, h, c] of [[44, 96, '#f0702e'], [32, 74, '#ffa53b'], [18, 48, '#ffe07a']]) shape(g, c, () => { g.moveTo(fx - w, 334); g.bezierCurveTo(fx - w - 8, 300, fx - w * 0.3 + fl, 300 - h * 0.3, fx + fl * 0.6, 334 - h - fl); g.bezierCurveTo(fx + w * 0.4 + fl, 306 - h * 0.2, fx + w + 8, 304, fx + w, 334); });
    line(g, '#6b4230', 13, () => { g.moveTo(fx - 46, 333); g.lineTo(fx + 44, 326); g.moveTo(fx - 40, 325); g.lineTo(fx + 48, 334); });
    const q = g.createRadialGradient(fx, 300, 20, fx, 300, 420); q.addColorStop(0, 'rgba(255,180,90,' + ((o.night ? 0.42 : 0.16) + fl * 0.006) + ')'); q.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = q; g.fillRect(0, 0, W, D);
    // the rug
    oval(g, o.night ? '#a2606a' : '#e98a9a', 460, 440, 300, 62); oval(g, o.night ? '#c78a72' : '#ffd6a5', 460, 438, 250, 48); oval(g, o.night ? '#a2606a' : '#f3a6ae', 460, 437, 176, 32);
  }
  const plain = (g, t, cols, dots) => { sky(g, cols); K.bokeh(g, t, dots || ['#ffffff', '#ffe3a3', '#ffc4d2']); };

  // ---------- people on the stage ----------
  const side = { left: 270, right: 690, mid: 480 };
  // two people talking: whoever speaks is drawn a little bigger and in front
  function face(g, who, x, expr, t, s = 1){ if (who === 'keeper') Sc.portrait(g, x, 238, s * 0.98, { talk: 'smile', proud: 'smile', worry: 'sad', asleep: 'smile' }[expr] || expr, t); else P.portrait(g, who, x, who === 'kid' ? 258 : 246, s * 0.98, expr, t); }

  Sc.storyCast = function (state, n){
    const list = (state && state.animals || []).filter(a => a.alive).map(a => ({ genes: a.genes, stage: a.stage })), extra = ['otter', 'bear', 'duck', 'hippo', 'monkey', 'bunny', 'redpanda', 'koala', 'owl', 'lamb', 'fawn', 'penguin'];
    for (let i = 0; list.length < n && i < extra.length; i++) list.push({ genes: Z.speciesGenes(extra[i], 'cast:' + i), stage: i % 3 === 0 ? 2 : 0 });
    return list.slice(0, n);
  };

  function make(id, ctx){
    const keeper = ctx.keeper || 'Hanan', S = ctx.state, e = ctx.event || {}, cast = Sc.storyCast(S, 14), first = cast[0];
    // who feels what: a list goes round the cast, so a row of animals is never one face five times
    const GLAD = ['happy', 'curious', 'excited', 'joyful', 'playful', 'giggle', 'proud', 'love', 'hopeful'], pick = (m, i) => Array.isArray(m) ? m[i % m.length] : m;
    const pet = (g, i, x, y, h, t, fr, mood = GLAD) => { const a = cast[i % cast.length]; shadow(g, x, y - 2, h * 0.3); K.sprite(g, A.look(a.genes, a.stage, fr != null ? fr : Math.floor(t * 1.6 + i) % 2, false, undefined, pick(mood, i)), x, y, h); };
    const row = (g, t, n, x0, gap, y, h, jump = 12, from = 0, mood) => { for (let i = 0; i < n; i++) pet(g, i + from, x0 + i * gap, y - bounce(t, i, jump), h, t, null, mood); };
    const say = (who, text, big) => ({ who: who === 'keeper' ? keeper : N[who] || who || undefined, text, big });
    const tell = (text, big) => ({ text, big });
    const me = t => A.keeper('down', 0);
    // one or two faces over a backdrop; lines may switch who is speaking, so the face follows the line
    const talk = (back, cast2, lines, extra) => ({ talking: true, lines: lines.map(([who, text, , big]) => say(who, text, big)), draw(g, t, shot, i = 0){
      back(g, t); if (extra) extra(g, t, i);
      const L = lines[Math.min(i, lines.length - 1)];
      cast2.forEach(([who, at, rest], n) => { if (L[0] !== who) face(g, who, side[at], rest || 'smile', t + n, 0.96); });
      const m = cast2.find(c => c[0] === L[0]); if (m) face(g, m[0], side[m[1]], L[2] || 'talk', t, 1.03);
    } });
    const S7 = { music: 'ch7' }, day = (g, t) => plain(g, t, ['#a9e0f2', '#d8f1e6', '#fff3d6']), rose = (g, t) => plain(g, t, ['#ffd9c9', '#ffe9d2', '#fff6e2']), eve = (g, t) => plain(g, t, ['#4a4a86', '#8a6f9e', '#e0a49a'], ['#ffd98a', '#ffb3c6', '#ffffff']);
    const duck = e.genes || Z.speciesGenes('duck', 'lost:' + (S ? S.created : 0));

    const FILMS = {
      // ---------- 7 ----------
      'vet-start': () => [
        { ...S7, lines: [tell('At nine o\u2019clock on the dot, a very small car came up the hill.'), tell('It was being driven very, very carefully.')], draw(g, t){
          yard(g, t); g.fillStyle = '#e8cf9a'; g.beginPath(); g.moveTo(0, 446); g.quadraticCurveTo(480, 428, W, 446); g.lineTo(W, 500); g.quadraticCurveTo(480, 482, 0, 500); g.fill();
          const x = -140 + ease(t / 7) * 560, y = 474 + Math.sin(t * 11) * 1.4; car(g, x, y, t); row(g, t, 4, 610, 82, 452, 84, 16, 0, ['curious', 'anxious', 'suspicious', 'surprised']); } },
        talk(day, [['vet', 'mid']], [['vet', 'Azul! That\u2019s hello, where my grandmother lives. Doctor Moss. I look after everything from ants to elephants.', 'smile'], ['vet', 'I have not actually met an elephant. I live in hope.', 'talk']]),
        talk(rose, [['keeper', 'left'], ['vet', 'right']], [['keeper', 'They were all strays. I just want to be sure I\u2019m doing it right.', 'sad'], ['vet', 'Shiny noses. Full tummies. And somebody has fallen asleep on my shoe.', 'reading'], ['vet', 'I\u2019d say you are doing it right. But let\u2019s have a proper look, shall we?', 'smile'], ['keeper', 'What do I owe you, Doctor?', 'worry'], ['vet', 'Owe me? There were biscuits. I may have to give you change.', 'smile']], (g, t) => { pet(g, 0, 480, 390, 120, t, 2, 'asleep'); }),
      ],
      'vet-end': () => [
        { ...S7, lines: [say('vet', 'Heartbeat... yes. Good. Oh, that\u2019s interesting.'), say('vet', 'It goes a little faster every time you walk in.')], draw(g, t, s, i = 0){
          room(g, t); shadow(g, 650, 470, 90, 0.2); pet(g, 0, 650, 474, 210, t, 0, i ? 'love' : 'shy'); P.portrait(g, 'vet', 330, 236 + up, 1.02, i ? 'smile' : 'reading', t);
          line(g, '#4c5a6b', 6, () => { g.moveTo(385, 420 + up * 0.5); g.bezierCurveTo(440, 480 + up * 0.2, 540, 452, 612, 408); }); oval(g, '#c9d1da', 616, 404, 14, 14); const b = Math.max(0, Math.sin(t * 6)); heart(g, 730, 250 - b * 4, 15 + b * 5, '#ff6f91'); } },
        talk(rose, [['keeper', 'left'], ['vet', 'right']], [['keeper', 'Is that bad?', 'wow'], ['vet', 'That one isn\u2019t medical, my dear. That one is just love.', 'smile'], ['vet', 'Now then. Has anybody seen my glasses?', 'talk']]),
        { lines: [tell('Nobody had the heart to tell him.')], draw(g, t){ yard(g, t, 'dusk'); g.fillStyle = 'rgba(232,207,154,0.6)'; g.beginPath(); g.moveTo(0, 446); g.quadraticCurveTo(480, 428, W, 446); g.lineTo(W, 500); g.quadraticCurveTo(480, 482, 0, 500); g.fill(); car(g, 520 + t * 24, 474 + Math.sin(t * 11), t); row(g, t, 5, 70, 78, 466, 84, 8, 0, ['surprised', 'giggle', 'smug', 'confused', 'embarrassed']); px(g, me(t), 470, 462, 104); } },
      ],
      // ---------- 8 ----------
      'duckling-start': () => [
        { music: 'ch8', lines: [say('post', 'Post! Parcels! And, um. A small problem.')], draw(g, t){ yard(g, t); const x = -120 + ease(t / 3.2) * 520; bike(g, x, 474, t, t < 3.2); row(g, t, 4, 600, 88, 462, 88, 10, 0, ['curious', 'excited', 'surprised', 'hopeful']); } },
        talk(day, [['post', 'left'], ['keeper', 'right', 'smile']], [['post', 'I had a duckling in my basket, for you. All signed for and everything.', 'talk'], ['post', 'I only stopped to ring the bell. And now there\u2019s just... a bit of fluff.', 'worry'], ['keeper', 'It can\u2019t have gone far. It has very short legs.', 'determined']], (g, t, i) => { if (i === 1) feather(g, 480 + Math.sin(t * 1.4) * 26, 150 + (t * 22) % 170, Math.sin(t * 1.4) * 0.5); }),
        talk(rose, [['kid', 'mid']], [['kid', 'I\u2019m Olive. I live next door. I heard everything.', 'talk'], ['kid', 'I have boots, a notebook and a magnifying glass. And a grandmother who packed lunch for eleven.', 'proud']], (g, t) => { fence(g, 430, '#d9ab79'); }),
        talk(rose, [['keeper', 'left'], ['kid', 'right']], [['keeper', 'Then you\u2019re hired.', 'smile'], ['kid', 'Case number one!', 'wow', true]]),
      ],
      'duckling-found': () => [
        { music: 'ch8', lines: [tell('The leaves gave a tiny shake.'), tell('Peep.', true), say('kid', 'It\u2019s wearing a leaf. Like a hat.'), say('keeper', 'Hello, you. We\u2019ve been looking everywhere.')], draw(g, t, s, i = 0){
          sky(g, ['#cfeec0', '#9fd68c', '#74bf67']); for (let k = 0; k < 5; k++){ g.globalAlpha = 0.1; shape(g, '#fffbe0', () => { g.moveTo(140 + k * 170, 0); g.lineTo(230 + k * 170, 0); g.lineTo(90 + k * 170, H); g.lineTo(-20 + k * 170, H); }); } g.globalAlpha = 1;
          const out = i === 0 ? 0 : 1, sh = i === 0 ? Math.sin(t * 16) * 4 * Math.max(0, Math.sin(t * 2)) : 0;
          for (const [x, y, r] of [[250, 330, 118], [710, 330, 118], [480, 250, 150]]) oval(g, '#3f9a50', x + sh, y, r, r * 0.8); if (out){ shadow(g, 480, 404, 84, 0.25); K.sprite(g, A.look(duck, 0, Math.floor(t * 1.5) % 4 === 3 ? 2 : Math.floor(t * 2) % 2, false, undefined, ['scared', 'shy', 'curious', 'relieved'][Math.min(3, i)]), 480, 408 - bounce(t, 0, i > 2 ? 14 : 4), 232); leafHat(g, 480, 206 - bounce(t, 0, i > 2 ? 14 : 4), t); }
          for (const [x, y, r, c] of [[180, 440, 128, '#4db160'], [392, 486, 96, '#5fbf6c'], [580, 488, 96, '#55b864'], [790, 442, 132, '#4db160']]) oval(g, c, x + sh * 1.4, y, r, r * 0.72); for (let k = 0; k < 14; k++) leaf(g, 60 + k * 66, 408 + (k * 37) % 60, k * 1.3, k % 2 ? '#7fd184' : '#3f9a50');
          if (i >= 2) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); P.portrait(g, 'kid', 850, 300 + up * 0.55, 0.72, i === 2 ? 'wow' : 'smile', t); g.restore(); } if (i === 3) K.sparkles(g, t, 480, 260, 20, 220); } },
      ],
      'duckling-end': () => [
        { music: 'ch8', lines: [tell('By teatime, the duckling had decided who its family was.'), tell('It was you. And Wren. And, for some reason, the watering can.')], draw(g, t){
          yard(g, t, 'dusk'); const x = 560 - Math.min(400, t * 26), st = 1 + Math.floor(t * 4) % 2; px(g, A.keeper('left', st), x, 470, 128); can(g, x - 44, 438, t);
          for (let i = 0; i < 1; i++){ shadow(g, x + 92, 470, 20); K.sprite(g, A.look(duck, 0, Math.floor(t * 6) % 2 ? 3 : 0, false, undefined, 'proud'), x + 92, 472 - bounce(t * 2.4, i, 9), 80); } px(g, P.pixel('post', Math.floor(t * 4) % 2), x + 182, 470, 128); for (let i = 0; i < 3; i++) pet(g, i + 1, x + 276 + i * 86, 470 - bounce(t * 1.6, i, 8), 92, t, null, ['love', 'giggle', 'jealous', 'happy']); } },
        talk(eve, [['kid', 'left'], ['keeper', 'right']], [['kid', 'Case closed.', 'proud'], ['kid', 'I\u2019m going to need more cases.', 'talk'], ['keeper', 'Around here? You won\u2019t have to wait long.', 'smile']]),
      ],
      // ---------- 9 ----------
      'boom-start': () => [
        talk(day, [['post', 'left', 'worry'], ['keeper', 'right']], [['post', 'I\u2019ve got a parcel. And it\u2019s... warm.', 'worry'], ['post', 'No name. No address. Just a note: "Please keep us cozy."', 'talk'], ['keeper', 'Us?', 'wow']]),
        { ...{ music: 'ch9' }, lines: [tell('Inside, wrapped in somebody\u2019s best scarf, were three eggs.'), say('kid', 'There\u2019s three. I counted twice, because one of them moved.')], draw(g, t){ plain(g, t, ['#ffe0cf', '#ffeeda', '#fff8e8']); basket(g, t, W / 2, 400, 1); } },
        talk(rose, [['keeper', 'mid']], [['keeper', 'Right. Nobody panic.', 'determined'], ['keeper', '...Is anybody else panicking?', 'wow']], (g, t, l = 0) => { for (const [x, i] of [[180, 0], [780, 1]]) K.sprite(g, A.look(cast[i].genes, cast[i].stage, Math.floor(t * 2 + i) % 3 === 2 ? 2 : 0, false, undefined, l ? 'panic' : i ? 'surprised' : 'anxious'), x, 410 - bounce(t * 1.7, i, 18), 150); }),
      ],
      'boom-end': () => [
        { music: 'ch9', lines: [tell('Nobody slept at all that night.'), tell('And then, all at once, everybody did.')], draw(g, t, s, i = 0){
          room(g, t, { night: true }); const kids = (S && S.animals || []).filter(a => a.boom), b = kids.concat(cast).slice(0, 3);
          px(g, me(t), 250, 448, 150); px(g, P.pixel('post'), 830, 446, 146, true); px(g, P.pixel('kid'), 140, 470, 136);
          basketBack(g, 520, 462, 1.05); b.forEach((a, k) => K.sprite(g, A.look(a.genes, a.stage || 0, i ? 2 : Math.floor(t * 3 + k) % 2, false, undefined, i ? 'asleep' : ['joyful', 'crying', 'hungry'][k % 3]), 420 + k * 100, 438 - (i ? Math.sin(t * 1.5 + k) * 2 : bounce(t * 2, k, 20)), 128)); basketFront(g, 520, 462, 1.05); if (i) zzz(g, t, [[270, 280], [846, 280], [160, 326], [560, 300]]); } },
        talk(eve, [['vet', 'mid']], [['vet', 'Three healthy babies, and one very tired keeper.', 'smile'], ['vet', 'All perfectly normal.', 'proud']]),
        talk(rose, [['post', 'mid']], [['post', 'You know, I\u2019ve stopped asking what\u2019s in the parcels.', 'talk'], ['post', 'In the Casbah we had a rule. If it\u2019s warm, take the stairs two at a time.', 'smile']], (g, t) => { K.sprite(g, A.look(cast[1].genes, cast[1].stage, 0, false, undefined, 'smug'), 760, 392 - bounce(t, 0, 8), 140); }),
      ],
      // ---------- 10 ----------
      'snow-start': () => [
        talk((g, t) => { yard(g, t, 'snow'); flakes(g, t, 26, 8); }, [['vet', 'left'], ['keeper', 'right']], [['vet', 'My knee says snow. And my knee is never wrong.', 'talk'], ['keeper', 'It\u2019s only a few flakes, Doctor. Stay for a mint tea.', 'smile'], ['vet', 'One glass. My grandmother always said one glass. Then she poured three.', 'smile']]),
        { music: 'ch10', lines: [tell('By teatime, the road had gone.'), tell('By supper, so had the fence.')], draw(g, t){ yard(g, t, 'snow'); const rise = ease(t / 3.6) * 112; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, D); g.lineTo(0, 424 - rise); for (let x = 0; x <= W; x += 30) g.lineTo(x, 424 - rise + Math.sin(x / 90) * 12); g.lineTo(W, D); g.fill(); shape(g, '#e8eef6', () => { g.moveTo(0, 470 - rise * 0.4); for (let x = 0; x <= W; x += 30) g.lineTo(x, 470 - rise * 0.4 + Math.sin(x / 120 + 1) * 14); g.lineTo(W, D); g.lineTo(0, D); }); flakes(g, t, 170, 46); } },
        talk((g, t) => { room(g, t, { snow: true, night: true }); }, [['keeper', 'left']], [['keeper', 'Everyone inside! Yes, everyone. Yes, you too, Doctor.', 'determined']], (g, t) => { for (let i = 0; i < 4; i++) pet(g, i, 520 + i * 100, 470 - bounce(t * 1.6, i, 10), 112, t, null, ['cold', 'relieved', 'anxious', 'determined']); px(g, P.pixel('vet', Math.floor(t * 4) % 2), 850 - Math.min(60, t * 14), 398, 128); }),
      ],
      'snow-dug': () => [
        { music: 'ch10', lines: [tell('Under the last drift there was a van. In the van there was a light.')], draw(g, t){ yard(g, t, 'snow'); van(g, 560, 474, t); px(g, A.keeper('right', 0), 250, 480, 132); px(g, P.pixel('kid'), 170, 486, 124); spade(g, 306, 484); flakes(g, t, 50, 10); } },
        talk((g, t) => plain(g, t, ['#b9cbe2', '#d9e4ef', '#f4f7fa'], ['#ffffff', '#fff3cf']), [['post', 'left'], ['keeper', 'right', 'wow']], [['post', 'Oh, thank goodness. I\u2019ve been living on peppermints.', 'smile'], ['post', 'But I kept all your post dry! I sat on it.', 'proud'], ['keeper', 'Come in, come in. There\u2019s soup.', 'smile'], ['post', 'Saha. That means thank you. It also means health to you. I mean all of it.', 'smile']], (g, t) => flakes(g, t, 30, 8, 0.7)),
      ],
      'snow-end': () => [
        { music: 'ch10', lines: [tell('Outside, the whole world was white and quiet.')], draw(g, t){ yard(g, t, 'night'); g.fillStyle = '#c9d6ee'; g.beginPath(); g.moveTo(0, 410); g.quadraticCurveTo(W / 2, 384, W, 410); g.lineTo(W, D); g.lineTo(0, D); g.fill(); shape(g, '#dfe8f8', () => { g.moveTo(0, 462); g.quadraticCurveTo(300, 420, 620, 466); g.quadraticCurveTo(800, 488, W, 452); g.lineTo(W, D); g.lineTo(0, D); }); flakes(g, t, 60, 5, 0.8); } },
        { lines: [tell('Inside there was soup, and a fire, and a good deal of snoring.'), tell('Most of the snoring was Doctor Moss.')], draw(g, t, s, i = 0){
          room(g, t, { snow: true, night: true }); for (let k = 0; k < 8; k++){ const a = cast[k]; K.sprite(g, A.look(a.genes, a.stage, 2, false, undefined, 'asleep'), 180 + k * 84, 476 - (k % 2) * 34 - Math.sin(t * 1.4 + k) * 1.6, 112); }
          px(g, P.pixel('vet'), 846, 470, 160); px(g, P.pixel('post'), 92, 472, 156); px(g, me(t), 560, 398, 124); px(g, P.pixel('kid'), 440, 398, 112); zzz(g, t, i ? [[866, 290], [886, 330], [846, 306]] : [[866, 290], [240, 370], [420, 350]]); } },
      ],
      // ---------- 11 ----------
      'letters-start': () => [
        { music: 'ch11', lines: [say('post', 'The road\u2019s open! And the post office found a whole sack with your name on it.')], draw(g, t){ yard(g, t); bike(g, Math.min(400, -60 + t * 150), 474, t, t < 3.1, true); px(g, A.keeper('left', 0), 640, 470, 130); row(g, t, 3, 740, 78, 464, 84, 12, 0, ['excited', 'curious', 'joyful']); } },
        { lines: [tell('It took two people to tip it out.')], draw(g, t){ room(g, t); const L = S && S.letters || []; for (let k = 0; k < 24; k++){ const d = Math.min(1, Math.max(0, t * 0.9 - k * 0.07)), x = 480 + Math.sin(k * 2.4) * (60 + k * 11), y = 470 - (k % 5) * 14; envelope(g, x, 100 + (y - 100) * ease(d), Math.sin(k * 3.1) * 0.6 * d, d > 0 ? 1 : 0, k); } px(g, P.pixel('post'), 160, 474, 160); px(g, me(t), 800, 474, 160); } },
        talk(rose, [['post', 'left'], ['keeper', 'right']], [['post', 'They\u2019re from the families. Everyone you ever had to say goodbye to.', 'talk'], ['keeper', 'They wrote?', 'wow'], ['post', 'They drew pictures.', 'proud', true]]),
      ],
      'letters-end': () => [
        { music: 'ch11', lines: [tell('That evening there was not much wall left.')], draw(g, t){ pictures(g, t, S, cast); px(g, me(t), 480, up ? 484 : 476, up ? 128 : 170); } },
        talk((g, t) => { pictures(g, t, S, cast); g.fillStyle = 'rgba(60,34,50,0.42)'; g.fillRect(0, 0, W, H); }, [['keeper', 'left'], ['post', 'right']], [['keeper', 'I used to think goodbye was the sad part.', 'sad'], ['post', 'And now?', 'talk'], ['keeper', 'Now I think it\u2019s the part where the story gets bigger.', 'smile']]),
      ],
      // ---------- 12 ----------
      'openday-start': () => [
        talk(day, [['kid', 'left'], ['keeper', 'right']], [['kid', 'I\u2019ve made a plan. We open the gate, people come in, and they fall in love.', 'proud'], ['kid', 'That\u2019s the whole plan.', 'talk'], ['keeper', 'And what do we charge?', 'wow'], ['kid', 'I asked my grandmother. She laughed so much that she had to sit down.', 'smile'], ['keeper', 'What if nobody comes?', 'sad'], ['kid', 'Then we eat all the couscous. She\u2019s making it for two hundred. It\u2019s a good plan both ways.', 'smile']]),
        { music: 'ch12', lines: [tell('So they swept the path, and hung up the flags, and washed behind a great many ears.')], draw(g, t){ yard(g, t); bunting(g, t, 60, 96 + up, 900, 70 + up); bunting(g, t + 2, -20, 210 + up * 0.5, 520, 186 + up * 0.5); px(g, P.pixel('kid', Math.floor(t * 5) % 2), 210 + Math.sin(t * 0.8) * 60, 474, 130, Math.cos(t * 0.8) < 0); px(g, me(t), 420, 474, 138); px(g, P.pixel('vet'), 560, 472, 138); px(g, P.pixel('post', Math.floor(t * 4) % 2), 720, 474, 138); cake(g, 850, 474); for (let i = 0; i < 3; i++) pet(g, i, 60 + i * 340, 520 - bounce(t, i, 10), 90, t, null, ['embarrassed', 'excited', 'annoyed']); } },
      ],
      'openday-open': () => [
        { music: 'ch12', lines: [tell('At ten o\u2019clock, the gate opened.'), tell('And they came.', true)], draw(g, t, s, i = 0){ yard(g, t, 'day', { gap: [370, 590] }); g.fillStyle = '#e8cf9a'; shape(g, '#e8cf9a', () => { g.moveTo(440, 392); g.lineTo(520, 392); g.lineTo(660, H); g.lineTo(300, H); }); gate(g, i ? 1 : ease((t - 1) / 2)); bunting(g, t, 300, 170, 660, 170); if (i) queue(g, t); px(g, A.keeper('up', 0), 360, 510, 140); px(g, P.pixel('kid'), 250, 512, 126); } },
        talk(rose, [['post', 'left'], ['keeper', 'right', 'wow']], [['post', 'I may have put a leaflet through every single letterbox.', 'proud'], ['keeper', 'Wren. That\u2019s the whole town.', 'wow'], ['post', 'And the next one.', 'smile']]),
      ],
      'openday-end': () => [
        { music: 'ch12', sfx: 'sparkle', lines: [tell('Everybody say "cheese"!'), tell('Somebody blinked. It is still the best photo in the world.')], draw(g, t, s, i = 0){ group(g, t, cast, me(t)); const f = t % 100; if (f > 1.6 && f < 2.3){ g.fillStyle = 'rgba(255,255,255,' + (1 - (f - 1.6) / 0.7) + ')'; g.fillRect(0, 0, W, D); } if (i){ g.strokeStyle = '#fffaf0'; g.lineWidth = 34; g.strokeRect(0, up, W, H); } } },
        { lines: [tell('When the last of the cake was gone, the smallest visitor stayed behind.'), say('Bea', 'How do you get a zoo?')], draw(g, t, s, i = 0){ if (i){ eve(g, t); P.portrait(g, 'bea', 480, 256 + up, 1.05, 'talk', t); return; } yard(g, t, 'dusk'); bunting(g, t, 60, 96 + up, 900, 70 + up); px(g, P.pixel('bea'), 430, 474, 118); px(g, A.keeper('left', 0), 560, 474, 150); pet(g, 0, 660, 474, 100, t, null, 'touched'); } },
        { lines: [say('keeper', 'Well. You find somebody out in the rain.')], draw(g, t){ bridge(g, t); } },
        { lines: [say('keeper', 'And you don\u2019t walk past.', true)], draw(g, t){ eve(g, t); Sc.portrait(g, 480, 238 + up, 1.1, 'smile', t); K.sparkles(g, t, 480, 200 + up, 24, 420, '#ffe9a8'); } },
        { lines: [tell('That is the end of the story.'), tell('It is not the end of the zoo.', true)], draw(g, t){
          yard(g, t, 'night'); bunting(g, t, 60, 200 + up * 0.7, 900, 176 + up * 0.7, true); for (let i = 0; i < 22; i++){ g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7); oval(g, '#fff0a0', (i * 97 + Math.sin(t * 0.5 + i) * 30) % W, 300 + (i * 41) % 190, 3, 3); } g.globalAlpha = 1;
          for (let k = 0; k < 9; k++) pet(g, k, 70 + k * 102, 496 - (k % 2) * 32 - bounce(t * 0.7, k, 7), 98, t, null, ['touched', 'joyful', 'love', 'calm', 'proud', 'happy', 'giggle', 'relieved', 'love']); px(g, me(t), 480, 440, 124); px(g, P.pixel('vet'), 330, 436, 116); px(g, P.pixel('post'), 610, 436, 116); px(g, P.pixel('kid'), 396, 442, 106);
          const k = ease((t - 0.8) / 1.4), name = keeper + '\u2019s Zoo'; g.save(); g.globalAlpha = k; g.translate(W / 2, 112 + up); g.textAlign = 'center'; g.lineJoin = 'round'; g.font = '800 72px Geist, system-ui, sans-serif'; g.strokeStyle = '#3b2450'; g.lineWidth = 14; g.strokeText(name, 0, 0); g.fillStyle = K.grad(g, -58, 8, ['#fff6d6', '#ffb3c6']); g.fillText(name, 0, 0); g.font = '600 24px Geist, system-ui, sans-serif'; g.fillStyle = '#ffe3c2'; g.fillText('a home for everyone', 0, 40); g.restore(); } },
      ],
    };
    const f = FILMS[id]; if (!f) return null;
    // scenes with figures are lifted clear of the words; two people talking (their draw is marked) stay where they are
    return f().map(s => s.talking ? s : Object.assign({}, s, { zoom: 1.12, draw: (g, t, shot, i) => lifted(g, () => s.draw(g, t, shot, i)) }));
  }

  // ---------- things ----------
  function heart(g, x, y, s, c){ shape(g, c, () => { g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.45); g.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s); }); }
  function wheel(g, x, y, r, t, c = '#33303f'){ oval(g, c, x, y, r, r); oval(g, '#cfd6dd', x, y, r * 0.52, r * 0.52); line(g, '#8a94a0', 2, () => { for (let i = 0; i < 3; i++){ const a = t * 5 + i * 1.047; g.moveTo(x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5); g.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); } }); }
  function car(g, x, y, t){
    shadow(g, x, y + 2, 104, 0.2); shape(g, '#7fb8a4', () => { g.moveTo(x - 100, y - 14); g.quadraticCurveTo(x - 104, y - 56, x - 62, y - 58); g.quadraticCurveTo(x - 46, y - 108, x + 2, y - 108); g.quadraticCurveTo(x + 48, y - 106, x + 58, y - 60); g.quadraticCurveTo(x + 104, y - 56, x + 102, y - 14); });
    shape(g, '#9ccfbc', () => { g.moveTo(x - 92, y - 40); g.quadraticCurveTo(x - 86, y - 54, x - 60, y - 54); g.lineTo(x + 58, y - 54); g.quadraticCurveTo(x + 90, y - 52, x + 96, y - 40); }); shape(g, '#dff3fb', () => { g.moveTo(x - 46, y - 60); g.quadraticCurveTo(x - 34, y - 98, x - 2, y - 98); g.lineTo(x - 2, y - 60); }); shape(g, '#dff3fb', () => { g.moveTo(x + 6, y - 60); g.lineTo(x + 6, y - 98); g.quadraticCurveTo(x + 38, y - 96, x + 46, y - 60); });
    g.save(); g.beginPath(); g.rect(x + 5, y - 97, 40, 38); g.clip(); const v = P.pixel('vet'); g.imageSmoothingEnabled = false; g.drawImage(v, 0, 0, 16, 13, x + 4, y - 94, 40, 34); g.restore();
    g.fillStyle = '#8a5a40'; g.fillRect(x - 34, y - 130, 54, 24); g.fillStyle = '#fff7e6'; g.fillRect(x - 14, y - 126, 14, 14); g.fillStyle = '#e0566f'; g.fillRect(x - 9, y - 124, 4, 10); g.fillRect(x - 12, y - 121, 10, 4); g.fillStyle = '#5f4030'; g.fillRect(x - 14, y - 135, 14, 5);
    wheel(g, x - 58, y - 12, 19, t); wheel(g, x + 60, y - 12, 19, t); oval(g, '#fff3b0', x + 96, y - 36, 8, 10);
  }
  function bike(g, x, y, t, ride, sack){
    shadow(g, x, y + 2, 84, 0.18); const s = ride ? t : 0; for (const wx of [x - 50, x + 52]){ line(g, '#33303f', 5, () => g.arc(wx, y - 26, 25, 0, TAU)); line(g, '#a8b0ba', 1.5, () => { for (let i = 0; i < 4; i++){ const a = s * 5 + i * 0.785; g.moveTo(wx - Math.cos(a) * 24, y - 26 - Math.sin(a) * 24); g.lineTo(wx + Math.cos(a) * 24, y - 26 + Math.sin(a) * 24); } }); }
    px(g, P.pixel('post', ride ? Math.floor(t * 5) % 2 : 0), x - 8, y - 18, 132);
    line(g, '#d9434b', 6, () => { g.moveTo(x - 50, y - 26); g.lineTo(x - 22, y - 62); g.lineTo(x + 34, y - 62); g.lineTo(x + 2, y - 24); g.lineTo(x - 50, y - 26); g.moveTo(x - 22, y - 62); g.lineTo(x + 2, y - 24); g.moveTo(x + 52, y - 26); g.lineTo(x + 34, y - 78); g.lineTo(x + 22, y - 84); });
    g.fillStyle = '#c98a52'; g.fillRect(x + 42, y - 88, 46, 32); g.fillStyle = '#a36b3f'; for (let i = 0; i < 4; i++) g.fillRect(x + 42, y - 84 + i * 8, 46, 2.5); g.fillRect(x + 39, y - 91, 52, 6);
    if (sack){ shape(g, '#b99a6b', () => { g.moveTo(x - 92, y - 40); g.quadraticCurveTo(x - 116, y - 100, x - 72, y - 124); g.quadraticCurveTo(x - 28, y - 100, x - 44, y - 40); }); line(g, '#8a6c40', 5, () => { g.moveTo(x - 86, y - 116); g.lineTo(x - 58, y - 116); }); envelope(g, x - 70, y - 126, 0.3, 1, 1); } else feather(g, x + 64, y - 98, 0.3);
  }
  function van(g, x, y, t){
    shape(g, '#d9434b', () => { g.moveTo(x - 160, y - 10); g.lineTo(x - 160, y - 150); g.quadraticCurveTo(x - 158, y - 166, x - 140, y - 166); g.lineTo(x + 70, y - 166); g.quadraticCurveTo(x + 112, y - 160, x + 130, y - 92); g.lineTo(x + 164, y - 80); g.lineTo(x + 166, y - 10); });
    const q = g.createRadialGradient(x + 70, y - 110, 4, x + 70, y - 110, 150); q.addColorStop(0, 'rgba(255,225,140,0.55)'); q.addColorStop(1, 'rgba(255,225,140,0)'); shape(g, '#ffe9a8', () => { g.moveTo(x + 28, y - 146); g.lineTo(x + 66, y - 146); g.quadraticCurveTo(x + 96, y - 140, x + 108, y - 92); g.lineTo(x + 28, y - 92); });
    g.save(); g.beginPath(); g.rect(x + 28, y - 146, 80, 54); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(P.pixel('post'), 0, 0, 16, 14, x + 34 + Math.sin(t * 7) * 2, y - 142, 58, 51); g.restore(); g.fillStyle = q; g.fillRect(x - 90, y - 270, 320, 320);
    g.fillStyle = '#fff7e6'; g.fillRect(x - 110, y - 120, 84, 56); line(g, '#c9424b', 4, () => { g.moveTo(x - 110, y - 120); g.lineTo(x - 68, y - 86); g.lineTo(x - 26, y - 120); }); wheel(g, x + 98, y - 8, 27, 0);
    shape(g, '#ffffff', () => { g.moveTo(x - 172, y - 156); g.quadraticCurveTo(x - 130, y - 206, x - 30, y - 194); g.quadraticCurveTo(x + 60, y - 200, x + 90, y - 158); g.quadraticCurveTo(x + 40, y - 170, x - 20, y - 158); g.quadraticCurveTo(x - 90, y - 148, x - 172, y - 156); });
    shape(g, '#ffffff', () => { g.moveTo(x - 250, y + 40); g.quadraticCurveTo(x - 190, y - 90, x - 90, y - 38); g.quadraticCurveTo(x - 20, y - 4, x + 50, y - 16); g.quadraticCurveTo(x + 80, y + 26, x + 200, y + 40); }); shape(g, '#e3ebf5', () => { g.moveTo(x - 230, y + 40); g.quadraticCurveTo(x - 160, y - 26, x - 60, y + 4); g.quadraticCurveTo(x + 40, y + 24, x + 90, y + 40); });
  }
  const spade = (g, x, y) => { line(g, '#a36b3f', 7, () => { g.moveTo(x, y - 90); g.lineTo(x + 6, y - 28); }); line(g, '#a36b3f', 7, () => { g.moveTo(x - 10, y - 92); g.lineTo(x + 10, y - 94); }); shape(g, '#8e9aa8', () => { g.moveTo(x - 10, y - 32); g.lineTo(x + 22, y - 36); g.lineTo(x + 22, y - 8); g.quadraticCurveTo(x + 10, y + 6, x - 6, y - 4); }); };
  const feather = (g, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); shape(g, '#ffd94a', () => { g.moveTo(0, -20); g.quadraticCurveTo(15, -4, 2, 20); g.quadraticCurveTo(-13, 0, 0, -20); }); line(g, '#e0a81e', 2, () => { g.moveTo(0, -14); g.lineTo(3, 25); }); g.restore(); };
  const leaf = (g, x, y, r, c) => { g.save(); g.translate(x, y); g.rotate(r); shape(g, c, () => { g.moveTo(-15, 0); g.quadraticCurveTo(0, -13, 15, 0); g.quadraticCurveTo(0, 13, -15, 0); }); g.restore(); };
  const leafHat = (g, x, y, t) => { g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2) * 0.05 - 0.12); shape(g, '#2c6b3a', () => { g.moveTo(-62, 11); g.quadraticCurveTo(-8, -50, 64, 1); g.quadraticCurveTo(4, 32, -62, 11); }); shape(g, '#a4e07f', () => { g.moveTo(-56, 8); g.quadraticCurveTo(-8, -42, 58, 0); g.quadraticCurveTo(4, 24, -56, 8); }); line(g, '#5fae58', 3, () => { g.moveTo(-46, 6); g.quadraticCurveTo(0, -12, 48, 0); g.moveTo(-10, -4); g.lineTo(-2, -18); g.moveTo(14, -6); g.lineTo(24, -16); }); g.restore(); };
  const can = (g, x, y, t) => { g.save(); g.translate(x, y); g.fillStyle = '#5fa3c9'; g.fillRect(-14, -8, 28, 28); line(g, '#4a87ab', 5, () => { g.moveTo(-13, 10); g.lineTo(-34, -10); }); line(g, '#4a87ab', 4, () => g.arc(4, -10, 13, Math.PI, TAU)); g.restore(); };
  function egg(g, x, y, s, c, t, i){ const w = Math.max(0, Math.sin(t * 1.3 + i * 2.1)) * Math.sin(t * 17) * 0.07; g.save(); g.translate(x, y); g.rotate(w); g.scale(s, s); shape(g, '#fff6e4', () => { g.moveTo(0, -78); g.bezierCurveTo(44, -78, 62, 8, 0, 14); g.bezierCurveTo(-62, 8, -44, -78, 0, -78); }); g.globalAlpha = 0.75; for (const [a, b, r] of [[-16, -40, 9], [14, -22, 11], [-10, -8, 7], [10, -56, 6]]) oval(g, c, a, b, r, r * 0.9); g.globalAlpha = 0.7; oval(g, '#ffffff', -16, -58, 7, 11, 0.5); g.restore(); g.globalAlpha = 1; }
  function basketBack(g, x, y, k){ oval(g, 'rgba(60,30,30,0.2)', x, y + 6, 210 * k, 26 * k); oval(g, '#8f5a34', x, y - 62 * k, 200 * k, 34 * k); oval(g, '#c9424b', x, y - 62 * k, 182 * k, 27 * k); }
  function basketFront(g, x, y, k){ shape(g, '#c98a52', () => { g.moveTo(x - 200 * k, y - 62 * k); g.quadraticCurveTo(x, y - 6 * k, x + 200 * k, y - 62 * k); g.quadraticCurveTo(x + 186 * k, y + 6 * k, x + 120 * k, y + 8 * k); g.lineTo(x - 120 * k, y + 8 * k); g.quadraticCurveTo(x - 186 * k, y + 6 * k, x - 200 * k, y - 62 * k); }); g.save(); g.globalAlpha = 0.5; line(g, '#94603a', 4, () => { for (let i = -4; i <= 4; i++){ g.moveTo(x + i * 38 * k, y - (34 - Math.abs(i) * 7) * k); g.lineTo(x + i * 32 * k, y + 4 * k); } g.moveTo(x - 188 * k, y - 34 * k); g.quadraticCurveTo(x, y + 14 * k, x + 188 * k, y - 34 * k); }); g.restore(); }
  function basket(g, t, x, y, k){ basketBack(g, x, y, k); egg(g, x - 100 * k, y - 34 * k, 1.5 * k, '#f29aae', t, 0); egg(g, x + 100 * k, y - 34 * k, 1.5 * k, '#8fc9e8', t, 1); egg(g, x, y - 24 * k, 1.75 * k, '#a8d58f', t, 2); basketFront(g, x, y, k); K.sparkles(g, t, x, y - 130, 16, 260); }
  const zzz = (g, t, at) => { g.font = '800 28px Geist, system-ui, sans-serif'; g.textAlign = 'center'; at.forEach(([x, y], i) => { for (let k = 0; k < 3; k++){ const q = (t * 0.35 + k / 3 + i * 0.21) % 1; g.globalAlpha = Math.sin(q * Math.PI) * 0.9; g.fillStyle = '#fff3d6'; g.font = '800 ' + (16 + q * 18) + 'px Geist, system-ui, sans-serif'; g.fillText('z', x + q * 22, y - q * 56); } }); g.globalAlpha = 1; };
  function envelope(g, x, y, r, a, i){ if (!a) return; g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = ['#fff7e6', '#ffe5ec', '#e4f3fb', '#eef7dc'][i % 4]; g.fillRect(-32, -21, 64, 42); g.strokeStyle = 'rgba(120,80,80,0.35)'; g.lineWidth = 2; g.strokeRect(-32, -21, 64, 42); g.beginPath(); g.moveTo(-32, -21); g.lineTo(0, 5); g.lineTo(32, -21); g.stroke(); heart(g, 0, 4, 6, '#e0566f'); g.restore(); }
  function pictures(g, t, S, cast){
    g.fillStyle = K.grad(g, 0, H, ['#8a5f62', '#b98068']); g.fillRect(0, 0, W, D); const own = (S && S.letters || []).filter(l => l.read && l.genes).slice(-10), L = own.slice();
    for (let i = 0; L.length < 10; i++) L.push({ id: 900 + i, name: 'Pip', genes: cast[i % cast.length].genes, fam: i, n: i % 3 });
    L.forEach((l, i) => { const x = 104 + (i % 5) * 188, y = 98 + up * 0.85 + Math.floor(i / 5) * (up ? 132 : 146); g.save(); g.translate(x, y); g.rotate(Math.sin(i * 2.7) * 0.06); g.fillStyle = 'rgba(40,20,30,0.25)'; g.fillRect(-82, -52, 170, 116); g.drawImage(root.ZooLetters.picture(l), -86, -58, 172, 115); g.fillStyle = 'rgba(255,214,140,0.85)'; g.fillRect(-16, -66, 34, 14); g.restore(); });
    g.fillStyle = '#7a4a3c'; g.fillRect(0, 414 + up * 0.4, W, D - 414); g.fillStyle = '#5f3a32'; g.fillRect(0, 408 + up * 0.4, W, 9);
    const q = g.createRadialGradient(480, 130, 30, 480, 130, 560); q.addColorStop(0, 'rgba(255,215,140,' + (0.3 + Math.sin(t * 2) * 0.02) + ')'); q.addColorStop(1, 'rgba(30,10,40,0.42)'); g.fillStyle = q; g.fillRect(0, 0, W, D);
  }
  function bunting(g, t, x0, y0, x1, y1, lit){
    const at = k => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 52 + Math.sin(t * 1.5 + k * 9) * 2]; line(g, lit ? '#6a6488' : '#a88a6a', 3, () => { for (let i = 0; i <= 24; i++){ const [x, y] = at(i / 24); i ? g.lineTo(x, y) : g.moveTo(x, y); } });
    const n = Math.max(6, Math.round(Math.abs(x1 - x0) / 48)), C = ['#ff7a9a', '#ffd166', '#6cc7a8', '#7fb8e8', '#c3a4f0']; for (let i = 0; i < n; i++){ const [x, y] = at((i + 0.5) / n); if (lit){ const a = 0.7 + 0.3 * Math.sin(t * 3 + i * 1.9); g.globalAlpha = 0.25 * a; oval(g, C[i % 5], x, y + 12, 19, 19); g.globalAlpha = a; oval(g, C[i % 5], x, y + 11, 7, 9); g.globalAlpha = 1; } else shape(g, C[i % 5], () => { g.moveTo(x - 15, y); g.lineTo(x + 15, y); g.lineTo(x + Math.sin(t * 2.4 + i) * 3, y + 31); }); }
  }
  const cake = (g, x, y) => { shadow(g, x, y + 2, 66); g.fillStyle = '#a36b3f'; g.fillRect(x - 58, y - 44, 116, 8); g.fillRect(x - 48, y - 38, 8, 40); g.fillRect(x + 40, y - 38, 8, 40); g.fillStyle = '#ffd6a5'; g.fillRect(x - 40, y - 76, 80, 32); g.fillStyle = '#ff9fb5'; g.fillRect(x - 40, y - 80, 80, 12); for (let i = 0; i < 5; i++) oval(g, '#ff9fb5', x - 32 + i * 16, y - 68, 7, 9); oval(g, '#e0364f', x, y - 86, 8, 8); };
  function gate(g, open){ for (const s of [-1, 1]){ const hx = 480 + s * 104, w = 100 * (1 - open * 0.72); g.fillStyle = '#a3734c'; g.fillRect(hx - 9, 322, 18, 86); oval(g, '#ffd166', hx, 318, 11, 11); for (let i = 0; i < 4; i++){ g.fillStyle = '#e0b585'; const x = hx - s * (10 + i * w / 4); g.fillRect(x - (s > 0 ? 11 : 0), 346 - open * i * 3, Math.max(5, 13 * (1 - open * 0.4)), 54 + open * i * 4); } line(g, '#c99b6b', 7, () => { g.moveTo(hx - s * 8, 358); g.lineTo(hx - s * w, 358 - open * 6); g.moveTo(hx - s * 8, 388); g.lineTo(hx - s * w, 388 + open * 6); }); } }
  const GUESTS = ['bea', 'joe', 'ada', 'max', 'ida'];
  function queue(g, t){ for (let i = 15; i >= 0; i--){ const k = 1 - i / 16, w = 46 + k * k * 96, y = 382 + k * k * 118, x = 480 + Math.sin(i * 2.6) * w * 0.8 + Math.sin(t * 2 + i) * 3; px(g, P.pixel(GUESTS[i % 5], Math.floor(t * 4 + i) % 2), x, y - bounce(t * 1.4, i, 3), 38 + k * k * 84, i % 2); } }
  function group(g, t, cast, me){
    yard(g, t); bunting(g, t, 40, 80 + up, 920, 64 + up); GUESTS.forEach((w, i) => px(g, P.pixel(w), 190 + i * 145, 408 - bounce(t, i, 4), 122)); px(g, P.pixel('vet'), 300, 438, 138); px(g, me, 480, 446, 150); px(g, P.pixel('post'), 660, 440, 140); px(g, P.pixel('kid'), 398, 450, 130);
    for (let k = 0; k < 14; k++){ const a = cast[k % cast.length], back = k < 6, x = back ? 80 + k * 160 : 60 + (k - 6) * 120; if (back && (k === 2 || k === 3)) continue; K.sprite(g, A.look(a.genes, a.stage, k === 9 ? 2 : Math.floor(t * 1.5 + k) % 2, false, undefined, ['proud', 'happy', 'joyful', 'giggle', 'surprised', 'smug', 'love', 'excited', 'playful', 'happy', 'shy', 'joyful', 'proud', 'embarrassed'][k]), x, back ? 468 : 524 - bounce(t, k, 6), 104); }
  }
  // where it began: the bridge, the rain, and a box
  function bridge(g, t){
    sky(g, ['#1b2340', '#2c3561', '#45457a']); K.bokeh(g, t, ['#ffd27a', '#ff9fb5', '#9fc7ff']); g.fillStyle = '#2b3a5c'; g.fillRect(0, 330, W, 70); shape(g, '#3b3550', () => { g.moveTo(420, 210); g.lineTo(W, 186); g.lineTo(W, 440); g.lineTo(420, 440); }); g.fillStyle = '#1e1a2c'; g.beginPath(); g.ellipse(700, 440, 210, 170, 0, Math.PI, 0); g.fill(); g.fillStyle = '#3f4a46'; g.fillRect(0, 410, W, D - 410);
    const q = g.createRadialGradient(690, 410, 10, 690, 410, 200); q.addColorStop(0, 'rgba(255,214,140,0.5)'); q.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = q; g.fillRect(480, 200, 440, 320);
    ['otter', 'monkey', 'hippo', 'duck', 'bear'].forEach((s, i) => K.sprite(g, A.look(Z.speciesGenes(s, 'film:' + s), 0, Math.floor(t * 1.5 + i) % 4 === 3 ? 2 : 0, false, undefined, ['cold', 'scared', 'sick', 'low', 'lonely'][i]), 612 + i * 40, 436, 62)); g.fillStyle = '#b07a48'; g.fillRect(580, 420, 224, 48); g.fillStyle = '#9a6a3e'; g.fillRect(580, 420, 224, 7); px(g, A.keeper('right', 0), Math.min(480, 120 + t * 70), 474, 132); K.rain(g, t, 130, 0.4);
  }

  root.ZooStoryScenes = { make, group, heart, ids: ['vet-start', 'vet-end', 'duckling-start', 'duckling-found', 'duckling-end', 'boom-start', 'boom-end', 'snow-start', 'snow-dug', 'snow-end', 'letters-start', 'letters-end', 'openday-start', 'openday-open', 'openday-end'] };
})(typeof self !== 'undefined' ? self : this);
