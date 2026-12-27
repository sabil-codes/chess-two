// Cutscenes for the places and the holidays: a first look at each new area, and a small story at the start and the end of each holiday.
// Painted on the same 960 x 540 stage as the others (zoo/scenes.js), with the keeper's own animals in them.
(function (root){
  'use strict';
  const Sc = root.ZooScenes, A = root.ZooArt, TH = root.ZooThings, Z = root.ZooSim, W = 960, H = 540;
  const { grad, sky, sprite, bokeh, sparkles, hills } = Sc.kit;
  const S = {};
  const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const glow = (g, x, y, r, c0, c1) => { const l = g.createRadialGradient(x, y, 1, x, y, r); l.addColorStop(0, c0); l.addColorStop(1, c1); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const stars = (g, t, n, y1) => { for (let i = 0; i < n; i++){ g.globalAlpha = 0.45 + 0.45 * Math.sin(t * 1.2 + i * 1.9); g.fillStyle = i % 5 ? '#ffffff' : '#fff0b8'; const s = i % 7 ? 2 : 3; g.fillRect((i * 173.7) % W, (i * 61.3) % y1, s, s); } g.globalAlpha = 1; };
  const thing = (g, id, x, y, k, t) => { const c = TH.picture(id), w = c.lw || c.width, h = c.lh || c.height, pad = c.lw ? TH.PAD : 0; g.save(); g.imageSmoothingEnabled = false; g.translate(Math.round(x - w * k / 2), Math.round(y - (h - pad) * k)); g.scale(k, k); g.drawImage(c, 0, 0, w, h); g.restore(); };
  const moon = (g, x, y, r) => { glow(g, x, y, r * 3.4, 'rgba(255,246,206,0.55)', 'rgba(255,246,206,0)'); disc(g, x, y, r, '#fff6d6'); disc(g, x - r * 0.3, y - r * 0.2, r * 0.18, '#f0e2b4'); disc(g, x + r * 0.28, y + r * 0.3, r * 0.13, '#f0e2b4'); disc(g, x + r * 0.1, y - r * 0.45, r * 0.1, '#f0e2b4'); };
  const fall = (g, t, n, draw, sp = 46) => { for (let i = 0; i < n; i++){ const x = ((i * 131.3 + Math.sin(t * 0.8 + i) * 34 + t * 12) % (W + 40) + W + 40) % (W + 40) - 20, y = (i * 83.1 + t * (sp + (i % 5) * 9)) % (H + 40) - 20; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.3 + i) * 0.9); draw(g, i); g.restore(); } };
  const heartAt = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.1, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); g.fill(); };
  const house = (g, x, y, k, lit, t) => { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = lit ? '#c9b7b0' : '#fbe7c6'; g.fillRect(-45, -60, 90, 60); poly(g, lit ? '#a94f5b' : '#e36d6d', [[-58, -58], [0, -100], [58, -58]]); g.fillStyle = '#8a5a40'; g.fillRect(-9, -34, 18, 34); g.fillStyle = lit ? '#ffd98a' : '#bfe7ff'; g.fillRect(-35, -44, 16, 15); g.fillRect(19, -44, 16, 15); g.restore(); };
  // the animals in the picture: hers, babies first; before there are enough, the five from the opening
  function cast(state, n, wet){
    const mine = (state ? state.animals : []).slice().sort((a, b) => (wet ? Z.swims(b) - Z.swims(a) : 0) || a.stage - b.stage).slice(0, n).map(a => ({ genes: a.genes, stage: a.stage }));
    for (let i = 0; mine.length < n; i++) mine.push({ genes: Z.speciesGenes(Z.STARTERS[i % 5], 'film:' + i), stage: 0 }); return mine;
  }
  const show = (g, c, x, y, size, t, i, hop = 10, mood) => { g.fillStyle = 'rgba(40,20,40,0.16)'; g.beginPath(); g.ellipse(x, y - 4, size * 0.3, size * 0.06, 0, 0, 7); g.fill(); sprite(g, A.look(c.genes, c.stage, Math.floor(t * 1.6 + i) % 5 === 4 ? 2 : 0, false, undefined, mood && mood[i % mood.length]), x, y - Math.abs(Math.sin(t * 2.6 + i * 1.4)) * hop, size); };

  // ---------- the areas ----------
  const PLACE = {
    beach: { music: 'beach', lines: ['Past the back gate, the path turns to sand.', 'The sea! It has been there the whole time.', 'The beach is open. Find it on the map.'],
      draw(g, t, c){
        sky(g, ['#8fd3f2', '#cdeefa', '#fff3d6']); glow(g, 740, 110, 210, 'rgba(255,244,190,0.95)', 'rgba(255,244,190,0)'); disc(g, 740, 110, 42, '#fff6cf');
        g.fillStyle = grad(g, 230, 380, ['#5bb6e6', '#8fdcf0']); g.fillRect(0, 230, W, 150);
        for (let r = 0; r < 6; r++){ g.fillStyle = 'rgba(255,255,255,' + (0.25 + r * 0.07) + ')'; for (let k = 0; k < 9; k++) g.fillRect((k * 131 + r * 57 + t * (8 + r * 5)) % (W + 90) - 90, 244 + r * 20, 46 + r * 9, 3); }
        g.fillStyle = '#f3dfae'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, 352 + Math.sin(x / 120) * 16 + Math.sin(t * 0.9) * 5); g.lineTo(W, H); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, 350 + Math.sin(x / 120) * 16 + Math.sin(t * 0.9) * 5); g.stroke();
        for (let i = 0; i < 16; i++) disc(g, (i * 113) % W, 400 + (i * 47) % 130, 3, i % 2 ? '#ffd6e0' : '#dcc188');
        for (const [bx, by, s] of [[120, 420, 1], [70, 440, 0.8]]){ g.strokeStyle = '#a8784a'; g.lineWidth = 15 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - 20, by); g.quadraticCurveTo(bx - 10, by - 120 * s, bx + 26, by - 220 * s); g.stroke(); for (let k = 0; k < 7; k++){ const a = -Math.PI + k / 6 * Math.PI + Math.sin(t + k) * 0.04, x = bx + 26, y = by - 220 * s; g.strokeStyle = k % 2 ? '#3d9c53' : '#4fb867'; g.lineWidth = 15 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 70 * s, y + Math.sin(a) * 62 * s, x + Math.cos(a) * 118 * s, y + Math.sin(a) * 34 * s + 44 * s); g.stroke(); } }
        c.forEach((a, i) => show(g, a, 330 + i * 145, 432 + (i % 2) * 24, 112, t, i, 10, ['joyful', 'surprised', 'excited', 'curious']));
      } },
    forest: { music: 'forest', lines: ['Behind the last bush there is a gap in the hedge.', 'It smells of ferns and rain. Something small says hello from a log.', 'The forest path is open. Find it on the map.'],
      draw(g, t, c){
        sky(g, ['#cfeccb', '#9fd4a4', '#6fb07a']); for (let l = 0; l < 3; l++) for (let k = 0; k < 9; k++){ const x = (k * 131 + l * 63) % (W + 60) - 30, w = 20 + l * 13; g.fillStyle = ['#8cc296', '#5d9a6b', '#4a6b48'][l]; g.fillRect(x, 0, w, 400 + l * 20); disc(g, x + w / 2, 34 - l * 12, 74 + l * 14, ['#84bf8f', '#519463', '#37774b'][l]); }
        g.save(); g.globalCompositeOperation = 'screen'; for (let k = 0; k < 5; k++) poly(g, 'rgba(255,248,200,' + (0.13 + 0.05 * Math.sin(t * 0.7 + k)) + ')', [[180 + k * 150, 0], [240 + k * 150, 0], [150 + k * 160, 440], [40 + k * 160, 440]]); g.restore();
        hills(g, 400, '#5fa05a', 10, 1); hills(g, 440, '#74b866', 8, 3); poly(g, '#e8cf9a', [[440, 412], [510, 412], [640, H], [330, H]]);
        for (let k = 0; k < 14; k++){ const x = k * 74 + 10, y = 520 + (k % 3) * 8; if (x > 330 && x < 640) continue; g.strokeStyle = k % 2 ? '#3b8a4b' : '#4da45c'; g.lineWidth = 5; for (let j = -3; j <= 3; j++){ g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + j * 12, y - 54, x + j * 22 + Math.sin(t + k) * 3, y - 40 + Math.abs(j) * 6); g.stroke(); } }
        c.forEach((a, i) => show(g, a, 200 + i * 185, 446 + (i % 2) * 20, 118, t, i, 10, ['curious', 'surprised', 'shy', 'suspicious'])); for (let i = 0; i < 24; i++){ g.fillStyle = 'rgba(255,255,220,0.7)'; g.fillRect((i * 97 + t * 9) % W, 90 + (i * 53 + Math.sin(t + i) * 20) % 330, 3, 3); }
      } },
    nursery: { music: 'house', lines: ['Up the narrow stairs there is a door nobody had opened.', 'Three little cribs. A rocking horse. One very patient moon.', 'The nursery is ready for anyone small. Find it on the map.'],
      draw(g, t, c){
        g.fillStyle = grad(g, 0, 400, ['#8fa3d6', '#c3cdf0']); g.fillRect(0, 0, W, 400); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 50; k++) g.fillRect((k * 173) % W, (k * 71) % 380, 4, 4); g.fillStyle = '#c69a72'; g.fillRect(0, 400, W, 140); g.fillStyle = 'rgba(120,70,40,0.2)'; for (let k = 0; k < 5; k++) g.fillRect(0, 420 + k * 28, W, 3);
        g.fillStyle = '#ffffff'; g.fillRect(360, 46, 240, 210); g.fillStyle = '#26315c'; g.fillRect(372, 58, 216, 186); g.save(); g.beginPath(); g.rect(372, 58, 216, 186); g.clip(); moon(g, 510, 130, 34); g.restore(); g.fillStyle = '#ffffff'; g.fillRect(476, 58, 8, 186); g.fillRect(372, 146, 216, 8);
        for (const [x, d] of [[336, 1], [624, -1]]) poly(g, '#ffc2d6', [[x, 36], [x + d * 62, 36], [x + d * 30, 270], [x - d * 14, 270]]);
        const r = g.createRadialGradient(480, 300, 20, 480, 300, 420); r.addColorStop(0, 'rgba(255,244,200,0.35)'); r.addColorStop(1, 'rgba(255,244,200,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
        c.slice(0, 3).forEach((a, i) => { const x = 190 + i * 290, y = 440; g.strokeStyle = '#7f8fc0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 210); g.stroke(); const s = Math.sin(t * 0.8 + i) * 26; disc(g, x - 44 + s * 0.4, 236, 11, '#ffd166'); heartAt(g, x + s * 0.3, 244, 11, '#ff9fb5'); disc(g, x + 44 + s * 0.4, 236, 11, '#ffffff'); g.fillRect(x - 50, 210, 100, 4);
          g.fillStyle = '#f4ecf2'; g.fillRect(x - 96, y - 96, 192, 20); sprite(g, A.look(a.genes, a.stage, 2, false, undefined, 'asleep'), x, y - 46 + Math.sin(t * 1.2 + i) * 2, 132); g.fillStyle = i % 2 ? '#ffd6e0' : '#b8e0f2'; g.fillRect(x - 86, y - 58, 172, 48); g.fillStyle = '#ffffff'; for (let k = 0; k < 8; k++) g.fillRect(x - 96 + k * 26, y - 70, 8, 74); g.fillRect(x - 100, y - 76, 200, 12); g.fillRect(x - 100, y - 6, 200, 12); });
      } },
    greenhouse: { music: 'forest', lines: ['The storm blew the ivy off something made of glass.', 'Inside it is warm, and green, and it hums a little.', 'The greenhouse is open. Find it on the map.'],
      draw(g, t, c){
        sky(g, ['#bfe6ee', '#e4f6ee', '#fff7dc']); hills(g, 330, '#a8d8a0', 14, 1); g.fillStyle = '#d9cbb2'; g.fillRect(0, 410, W, 130);
        g.strokeStyle = '#ffffff'; g.lineWidth = 9; for (let k = 0; k < 9; k++){ g.beginPath(); g.moveTo(k * 120, 410); g.lineTo(k * 120, 120); g.stroke(); } g.lineWidth = 12; g.beginPath(); g.moveTo(0, 130); g.quadraticCurveTo(W / 2, -70, W, 130); g.stroke(); g.beginPath(); g.moveTo(0, 262); g.lineTo(W, 262); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.28)'; for (let k = 0; k < 8; k++) poly(g, 'rgba(255,255,255,0.26)', [[k * 120 + 20, 240], [k * 120 + 60, 150], [k * 120 + 80, 150], [k * 120 + 40, 240]]);
        for (let k = 0; k < 16; k++){ const x = 24 + k * 61, h = 60 + (k * 37) % 110; g.strokeStyle = '#3f9a55'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + Math.sin(t * 0.7 + k) * 8, h / 2, x + Math.sin(t * 0.7 + k) * 12, h); g.stroke(); disc(g, x + Math.sin(t * 0.7 + k) * 12, h, 9, ['#ffb3c6', '#ffffff', '#ffd166'][k % 3]); for (let j = 1; j < 5; j++) disc(g, x + (j % 2 ? 7 : -5), h * j / 5, 7, '#58b56b'); }
        for (const [x, s] of [[70, 1.2], [890, 1.2], [230, 0.8], [740, 0.8]]){ for (let j = -3; j <= 3; j++){ g.strokeStyle = j % 2 ? '#2f8a4a' : '#45a85a'; g.lineWidth = 20 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 408); g.quadraticCurveTo(x + j * 14 * s, 300, x + j * 34 * s + Math.sin(t * 0.8 + j) * 4, 300 + Math.abs(j) * 18); g.stroke(); } g.fillStyle = '#c0703f'; g.fillRect(x - 34 * s, 390, 68 * s, 48 * s); g.fillStyle = '#d98a5a'; g.fillRect(x - 40 * s, 386, 80 * s, 14 * s); }
        c.forEach((a, i) => show(g, a, 270 + i * 140, 470 + (i % 2) * 22, 112, t, i, 10, ['hot', 'happy', 'curious', 'calm'])); sparkles(g, t, 480, 240, 14, 380, '#ffffff');
      } },
    meadow: { music: 'night', lines: ['It is the middle of the day. But through the little gate, it is night.', 'The grass is silver. The fireflies seem to know your name.', 'The moonlit meadow is open. Find it on the map.'],
      draw(g, t, c){
        sky(g, ['#111738', '#26305e', '#4a5590']); stars(g, t, 130, 320); moon(g, 690, 130, 56); hills(g, 340, '#2d3a68', 20, 0.4); hills(g, 390, '#37497a', 14, 2.2); hills(g, 440, '#415a86', 9, 4);
        g.fillStyle = '#7f86a8'; g.fillRect(214, 270, 26, 160); for (const [x, y, r, q] of [[226, 220, 82, '#6f8fbb'], [160, 254, 54, '#6f8fbb'], [292, 250, 56, '#6f8fbb'], [210, 196, 58, '#97b7da'], [268, 226, 38, '#8aabd0'], [186, 180, 26, '#dcefff']]) disc(g, x, y, r, q); sparkles(g, t, 226, 220, 16, 100, '#ffffff');
        for (let k = 0; k < 60; k++){ const x = (k * 67) % W, y = 430 + (k * 31) % 105; g.fillStyle = ['#c9b8ff', '#ffffff', '#9ad7e8'][k % 3]; g.fillRect(x - 3, y, 7, 2); g.fillRect(x - 1, y - 3, 2, 7); }
        c.forEach((a, i) => show(g, a, 400 + i * 140, 470 + (i % 2) * 20, 116, t, i, 6, ['touched', 'surprised', 'calm', 'love'])); for (let i = 0; i < 34; i++){ const x = (i * 83 + Math.sin(t * 0.5 + i) * 40 + W) % W, y = 250 + (i * 47 + Math.cos(t * 0.4 + i) * 24) % 270, a = Math.max(0, Math.sin(t * 1.3 + i * 2)); glow(g, x, y, 16, 'rgba(255,240,140,' + a * 0.8 + ')', 'rgba(255,240,140,0)'); g.fillStyle = 'rgba(255,252,210,' + a + ')'; g.fillRect(x - 1.5, y - 1.5, 3, 3); }
      } },
  };
  S.place = (e, state) => { const p = PLACE[e.id]; if (!p) return []; const c = cast(state, 4, e.id === 'beach'); return [{ music: p.music, draw: (g, t) => p.draw(g, t, c), lines: p.lines.map(text => ({ text })) }]; };

  // ---------- the holidays ----------
  const FEST = {
    valentine: { tune: 'holiday-valentine',
      draw(g, t, c, end){ sky(g, ['#ffc9d9', '#ffe1e8', '#fff3e4']); bokeh(g, t, ['#ffffff', '#ff9fb5', '#ffd166']);
        for (let k = 0; k < 13; k++){ const x = 30 + k * 76, h = 70 + (k * 53) % 120 + Math.sin(t * 0.8 + k) * 5; g.strokeStyle = 'rgba(180,90,120,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); heartAt(g, x, h + 14, 18 + (k % 3) * 5, ['#ff5d8f', '#ff9fb5', '#ffffff', '#ffb3a7'][k % 4]); }
        hills(g, 410, '#f6b8c8', 10, 1); hills(g, 446, '#f9cdd6', 8, 3); if (end) thing(g, 'lovebench', 480, 440, 8, t); else thing(g, 'heartarch', 480, 446, 6.4, t);
        c.forEach((a, i) => show(g, a, [150, 300, 660, 810][i], 470 + (i % 2) * 18, 122, t, i, 10, end ? ['love', 'love', 'touched', 'joyful'] : ['shy', 'love', 'embarrassed', 'hopeful'])); if (end) for (let k = 0; k < 14; k++) heartAt(g, 480 + Math.sin(k * 2.1 + t * 0.6) * (60 + k * 18), 400 - (t * 40 + k * 37) % 330, 8 + k % 4 * 3, 'rgba(255,93,143,0.75)'); },
      start: ['There is a card on the doormat. It says "To: everyone". It is a bit chewed.', 'It is Paper Hearts Week! A heart arch is waiting in your shed.', 'Four valentines need delivering. They are the kind with arms.'],
      end: ['Every valentine has been delivered. One was delivered twice, on purpose.', 'Somebody has left you a bench for two. Or for one, and a very large animal.'] },
    spring: { tune: 'holiday-spring',
      draw(g, t, c, end){ sky(g, ['#bfe6fa', '#e9f7f5', '#fff6dc']); disc(g, 150, 100, 40, '#fff3b8'); hills(g, 330, '#b9e3a0', 20, 0.6); hills(g, 385, '#9fd98a', 14, 2.4);
        for (const [x, y, s] of [[90, 372, 1.1], [860, 366, 1.2], [270, 346, 0.7], [700, 344, 0.75]]){ g.fillStyle = '#8a5f45'; g.fillRect(x - 8 * s, y - 70 * s, 16 * s, 74 * s); for (const [a, b, r, q] of [[0, -110, 52, '#e796b6'], [-36, -88, 36, '#e796b6'], [36, -88, 36, '#e796b6'], [-12, -122, 34, '#f7bfd4'], [22, -112, 24, '#fbd8e5']]) disc(g, x + a * s, y + b * s, r * s, q); }
        g.strokeStyle = '#b08a9a'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, 60 + Math.sin(x / W * Math.PI * 3) ** 2 * 44); g.stroke(); for (let k = 0; k < 24; k++){ const x = 14 + k * 40, y = 60 + Math.sin(x / W * Math.PI * 3) ** 2 * 44; poly(g, TH.kit.FLAGS[k % 5], [[x - 13, y], [x + 13, y], [x + Math.sin(t * 2 + k) * 3, y + 30]]); }
        if (end) thing(g, 'blossomtree', 480, 440, 6.5, t); c.forEach((a, i) => show(g, a, end ? [140, 290, 670, 820][i] : 180 + i * 200, 478 + (i % 2) * 16, 124, t, i, 26, end ? ['proud', 'joyful', 'touched', 'love'] : ['playful', 'giggle', 'excited', 'curious'])); fall(g, t, 30, (g, i) => { g.fillStyle = i % 2 ? '#ffd6e4' : '#ffffff'; g.fillRect(-4, -3, 8, 6); }); },
      start: ['The whole garden woke up at once, and it is all knees and noise.', 'It is Baby Week! There is spring bunting in your shed.', 'Everyone small is a little bigger than yesterday. They would like you to notice.'],
      end: ['Nobody fell over today. Well. Nobody fell over twice.', 'A tree has bloomed for the occasion. It is yours to plant.'] },
    summer: { tune: 'holiday-summer',
      draw(g, t, c, end){ sky(g, ['#6fc4f0', '#aee3f7', '#e6f8f4']); disc(g, 810, 90, 50, '#fff2a8'); g.save(); g.globalAlpha = 0.55; g.lineWidth = 12; ['#ff8fa3', '#ffd166', '#fff3b0', '#b9fbc0', '#8ecae6', '#c3b8ff'].forEach((q, i) => { g.strokeStyle = q; g.beginPath(); g.arc(480, 470, 330 - i * 12, Math.PI, 0); g.stroke(); }); g.restore();
        hills(g, 390, '#86d07a', 12, 1); hills(g, 440, '#6fc067', 9, 3); g.fillStyle = '#d1637c'; g.beginPath(); g.ellipse(480, 474, 262, 52, 0, 0, 7); g.fill(); g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(480, 462, 262, 50, 0, 0, 7); g.fill(); g.fillStyle = '#7fcff2'; g.beginPath(); g.ellipse(480, 460, 236, 38, 0, 0, 7); g.fill();
        c.forEach((a, i) => { const x = 330 + i * 100, y = 484 + (i % 2) * 6, hop = Math.abs(Math.sin(t * 2.4 + i * 1.5)) * 46; g.save(); g.beginPath(); g.rect(0, 0, W, 462); g.clip(); sprite(g, A.look(a.genes, a.stage, 0, false, undefined, end ? ['joyful', 'love', 'relieved', 'proud'][i % 4] : ['excited', 'hot', 'giggle', 'surprised'][i % 4]), x, y + 4 - hop, 116); g.restore(); if (hop < 14) for (let k = 0; k < 8; k++){ g.fillStyle = '#ffffff'; g.fillRect(x + (k - 3.5) * 12, 462 - (14 - hop) * (1.5 + (k % 3)), 5, 7); } });
        for (let k = 0; k < 60; k++){ const p = (t * 0.7 + k / 60) % 1, s = k % 2 ? 1 : -1; g.fillStyle = 'rgba(235,250,255,0.9)'; g.fillRect((s > 0 ? 80 : W - 80) + s * p * (130 + (k % 7) * 18), 420 - Math.sin(p * Math.PI) * (130 + (k % 5) * 18) + p * 40, 4, 6); } if (end) thing(g, 'icecart', 838, 500, 4.6, t); },
      start: ['It is too hot to do anything sensible.', 'So today is The Big Splash! There is a sprinkler in your shed.', 'Rule one: everybody gets wet. Rule two: see rule one.'],
      end: ['Everyone is clean, and you are soaked. That was always the plan.', 'An ice cream cart has turned up, and it says it lives here now.'] },
    autumn: { tune: 'holiday-autumn',
      draw(g, t, c, end){ sky(g, ['#ffd9a0', '#ffe7c2', '#fff2dc']); disc(g, 480, 210, 74, 'rgba(255,196,110,0.8)'); hills(g, 330, '#d99a52', 22, 1.5); for (let k = 0; k < 11; k++){ const x = k * 96 + 10, y = 330 + (k % 3) * 14, r = 38 + (k * 7) % 18; g.fillStyle = '#7a5236'; g.fillRect(x - 5, y, 10, 50); disc(g, x, y - 12, r, ['#c9562c', '#e0823c', '#f0a848'][k % 3]); disc(g, x - r * 0.3, y - 12 - r * 0.3, r * 0.5, ['#dd6f3c', '#f0994e', '#f8c067'][k % 3]); } hills(g, 404, '#c0a94f', 10, 3); hills(g, 446, '#b2b258', 7, 0);
        for (let k = 0; k < 5; k++){ thing(g, 'pumpkin', [70, 170, 800, 900, 730][k], 462 + (k % 2) * 34, 4.6 + (k % 2), t); } if (end) thing(g, 'scarecrow', 480, 462, 8, t); else thing(g, 'haybales', 480, 456, 7, t);
        c.forEach((a, i) => show(g, a, [270, 370, 590, 690][i], 484 + (i % 2) * 12, 118, t, i, 10, end ? ['proud', 'happy', 'sleepy', 'love'] : ['curious', 'hungry', 'playful', 'giggle'])); fall(g, t, 34, (g, i) => { g.fillStyle = ['#e0823c', '#c9562c', '#f2b04a'][i % 3]; g.beginPath(); g.ellipse(0, 0, 9, 5, 0, 0, 7); g.fill(); g.fillStyle = '#8a4a28'; g.fillRect(8, -1, 5, 2); }); },
      start: ['The pumpkins have been growing in secret. One of them needs a wheelbarrow.', 'It is Harvest Days! The biggest one is waiting in your shed.', 'Put it out, and then share the rest. Harvest is mostly sharing, and crumbs.'],
      end: ['Everybody is full. One animal has gone to sleep inside a pumpkin.', 'A friendly scarecrow has asked to stay. The birds have already made friends with it.'] },
    winter: { tune: 'holiday-winter',
      draw(g, t, c, end){ sky(g, ['#141a3c', '#2b3566', '#5b6296']); stars(g, t, 110, 260); moon(g, 150, 96, 34); hills(g, 320, '#7f90bd', 24, 0.7); hills(g, 372, '#aebcdc', 16, 2.6); house(g, 690, 372, 1.35, true, t); glow(g, 690, 340, 130, 'rgba(255,210,120,0.4)', 'rgba(255,210,120,0)'); hills(g, 430, '#e3ebf7', 10, 4.4);
        for (let k = 0; k < 9; k++){ const q = k / 8, x = 60 + q * 560, y = 500 - q * 118, s = 1.25 - q * 0.75; glow(g, x, y - 34 * s, 66 * s, 'rgba(255,206,110,0.8)', 'rgba(255,206,110,0)'); g.fillStyle = '#4a4468'; g.fillRect(x - 2 * s, y - 26 * s, 4 * s, 30 * s); g.fillStyle = ['#ff8f6b', '#ffd166', '#ff8fa3'][k % 3]; g.fillRect(x - 10 * s, y - 48 * s, 20 * s, 24 * s); g.fillStyle = '#fff6d6'; g.fillRect(x - 4 * s, y - 42 * s, 8 * s, 12 * s); }
        for (let k = 0; k < 16; k++){ const y = 330 - (t * 11 + k * 41) % 330, x = 90 + (k * 197) % 800 + Math.sin(t * 0.5 + k) * 14, s = 0.5 + (k % 3) * 0.22; glow(g, x, y, 30 * s, 'rgba(255,196,110,0.75)', 'rgba(255,196,110,0)'); g.fillStyle = '#ffb066'; g.fillRect(x - 6 * s, y - 8 * s, 12 * s, 15 * s); g.fillStyle = '#fff1c4'; g.fillRect(x - 3 * s, y - 2 * s, 6 * s, 7 * s); }
        if (end) thing(g, 'lighttree', 850, 494, 5, t); c.forEach((a, i) => show(g, a, 300 + i * 118, 500 + (i % 2) * 12, 112, t, i, 5, end ? ['touched', 'love', 'joyful', 'calm'] : ['hopeful', 'cold', 'excited', 'surprised'])); fall(g, t, 60, (g, i) => { g.fillStyle = 'rgba(255,255,255,0.9)'; const s = 2 + i % 4; g.fillRect(-s / 2, -s / 2, s, s); }, 30); },
      start: ['The nights are long now. Somebody small asked if the dark was going to stay.', 'So tonight the Festival of Little Lights begins. There is a row of lanterns in your shed.', 'One light is a lamp. A lot of them is a promise.'],
      end: ['Every window is lit. Nobody has asked about the dark for days.', 'One last light for you: a whole tree of them. It is in the shed.', 'Happy winter, from everyone here.'] },
  };
  S.fest = function (e, state){
    const f = FEST[e.id]; if (!f) return []; const c = cast(state, 4, e.id === 'summer'), end = e.part === 'end';
    return [{ music: f.tune, draw(g, t){ f.draw(g, t, c, end); if (end) sparkles(g, t, 480, 220, 26, 420, '#fff6c8'); }, lines: f[end ? 'end' : 'start'].map(text => ({ text })) }];
  };
  S.lines = () => [...Object.values(PLACE).map(p => p.lines), ...Object.values(FEST).flatMap(f => [f.start, f.end])];
  S.ids = { place: Object.keys(PLACE), fest: Object.keys(FEST) };
  root.ZooPlacesScenes = S;
})(typeof self !== 'undefined' ? self : this);
