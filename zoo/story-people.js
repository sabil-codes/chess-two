// The people of the story, drawn in code: painted portraits on the cutscene stage (as the keeper's in scenes.js) and
// 16 x 24 pixel figures for the yard. Dr. Moss the vet, Wren who brings the post, Olive from next door, and the visitors.
// window.ZooPeople: portrait(g, who, x, y, size, expr, t), pixel(who, step), visitor ids work in both.
(function (root){
  'use strict';
  const P = {}, TAU = Math.PI * 2;

  // ---------- small painting tools ----------
  const oval = (g, c, x, y, rx, ry, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); g.fill(); };
  const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(g); g.stroke(); };
  const shape = (g, c, f) => { g.fillStyle = c; g.beginPath(); f(g); g.closePath(); g.fill(); };
  const both = f => { f(-1); f(1); };
  // a head of soft curls or fluff: many small circles, a lit one on each
  const curls = (g, list, base, lit) => { for (const [x, y, r] of list) oval(g, base, x, y, r, r); for (const [x, y, r] of list) oval(g, lit, x - r * 0.25, y - r * 0.3, r * 0.42, r * 0.36, -0.5); };

  // ---------- who they are ----------
  // skin: [plain, shade, light]. face: [half width at the cheeks, chin, jaw width]. eye: iris colours. eyeR: iris size.
  const LOOKS = {
    vet: { skin: ['#e9b792', '#cf9570', '#f8d5b4'], face: [92, 104, 60], eye: ['#8fb8d8', '#4f7ea6', '#36597c'], brow: '#f4f1ea', browW: 11, eyeR: 8.5, eyeY: -4, blush: 0.32, lip: '#b9696a', wrinkles: 1 },
    post: { skin: ['#b57b55', '#93603f', '#d39c74'], face: [84, 106, 50], eye: ['#b98a4a', '#7a5126', '#4d3216'], brow: '#3a2620', browW: 6, eyeR: 10, eyeY: -8, blush: 0.26, freckles: '#7d4c30', lip: '#a64f52', lashes: 1 },
    kid: { skin: ['#f3cba6', '#dba67f', '#ffe3c6'], face: [92, 88, 64], eye: ['#a8d08a', '#5f9a58', '#3c6a40'], brow: '#7b4327', browW: 6, eyeR: 12, eyeY: 2, blush: 0.38, freckles: '#d08a5c', lip: '#c9646b', gap: 1, plaster: 1 },
    bea: { skin: ['#8d5a3c', '#6f4329', '#ae7a58'], face: [92, 88, 64], eye: ['#9a6a3a', '#5e3b1c', '#3a2412'], brow: '#2b1b16', browW: 5, eyeR: 12, eyeY: 4, blush: 0.25, lip: '#a04a50', gap: 1, lashes: 1 },
    joe: { skin: ['#d9a27c', '#ba7f5a', '#efc4a0'], face: [90, 108, 62], eye: ['#9fc4cf', '#4d8594', '#2e5a66'], brow: '#c9c4ba', browW: 9, eyeR: 8, eyeY: -4, blush: 0.4, lip: '#a65c58', wrinkles: 1 },
    ada: { skin: ['#efc3a2', '#d39c7a', '#fcdfc6'], face: [88, 100, 56], eye: ['#b59ad0', '#7a5c9c', '#523c70'], brow: '#8d7a86', browW: 5, eyeR: 9, eyeY: -6, blush: 0.36, lip: '#c2485e', wrinkles: 1, lashes: 1 },
    max: { skin: ['#e2b48c', '#c18f66', '#f5d2ae'], face: [78, 108, 46], eye: ['#93a86a', '#5b7040', '#3a4a28'], brow: '#2c2a38', browW: 6, eyeR: 9, eyeY: -6, blush: 0.22, lip: '#b0676a', spots: 1 },
    ida: { skin: ['#c98f63', '#a87048', '#e3b189'], face: [82, 106, 48], eye: ['#a87c4a', '#6b4826', '#452c14'], brow: '#5c5560', browW: 5, eyeR: 9, eyeY: -6, blush: 0.22, lip: '#a4525a', wrinkles: 1, lashes: 1 },
  };

  // what is behind the head, the clothes, and what goes on top of the face; each its own small drawing
  const jacket = (g, c, lit, shade) => {
    shape(g, c, () => { g.moveTo(-176, 340); g.bezierCurveTo(-164, 214, -112, 184, -50, 164); g.lineTo(50, 164); g.bezierCurveTo(112, 184, 164, 214, 176, 340); });
    shape(g, lit, () => { g.moveTo(-154, 340); g.bezierCurveTo(-142, 236, -112, 204, -72, 192); g.lineTo(-64, 340); });
    line(g, shade, 3, () => { g.moveTo(-122, 262); g.quadraticCurveTo(-116, 300, -120, 340); g.moveTo(122, 262); g.quadraticCurveTo(116, 300, 120, 340); });
  };
  const EXTRA = {
    vet: {
      back(g){ curls(g, [[-94, -30, 26], [-100, 0, 24], [-92, 26, 20], [94, -30, 26], [100, 0, 24], [92, 26, 20], [-82, -58, 20], [82, -58, 20]], '#efece4', '#ffffff'); },
      body(g){
        jacket(g, '#8a7a4f', '#9c8b5d', '#6d5f3b');
        for (let i = -7; i <= 7; i++) line(g, 'rgba(90,74,40,0.25)', 1.5, () => { g.moveTo(i * 22, 190 + Math.abs(i) * 5); g.lineTo(i * 24, 340); });
        shape(g, '#fdf7ea', () => { g.moveTo(-40, 160); g.lineTo(40, 160); g.lineTo(20, 340); g.lineTo(-20, 340); });
        both(s => shape(g, '#75663f', () => { g.moveTo(s * 44, 156); g.lineTo(s * 84, 182); g.lineTo(s * 22, 282); g.lineTo(s * 16, 214); }));
        // the stethoscope, and a bow tie that was ironed specially
        line(g, '#4c5a6b', 6, () => { g.moveTo(-58, 168); g.bezierCurveTo(-60, 250, -34, 276, -30, 296); g.moveTo(58, 168); g.bezierCurveTo(64, 240, 58, 262, 56, 276); });
        oval(g, '#c9d1da', -30, 304, 13, 13); oval(g, '#8e9aa8', -30, 304, 7, 7);
        both(s => shape(g, '#d99a2b', () => { g.moveTo(0, 170); g.lineTo(s * 34, 152); g.quadraticCurveTo(s * 41, 171, s * 34, 190); })); oval(g, '#b67c1c', 0, 171, 9, 10);
      },
      top(g, expr, t){
        // a shiny head with three brave hairs, and glasses pushed up where he will never find them
        oval(g, 'rgba(255,255,255,0.4)', -28, -88, 20, 8, -0.4);
        line(g, '#f4f1ea', 3, () => { g.moveTo(-6, -114); g.quadraticCurveTo(-14, -134, -2, -138); g.moveTo(4, -115); g.quadraticCurveTo(6, -136, 20, -134); });
        const gy = expr === 'reading' ? -2 : -74;
        both(s => { g.fillStyle = 'rgba(220,240,255,0.35)'; g.beginPath(); g.ellipse(s * 34, gy, 25, 18, 0, 0, TAU); g.fill(); line(g, '#a9803a', 4, () => g.ellipse(s * 34, gy, 25, 18, 0, 0, TAU)); });
        line(g, '#a9803a', 4, () => { g.moveTo(-9, gy - 2); g.quadraticCurveTo(0, gy - 8, 9, gy - 2); });
        line(g, 'rgba(255,255,255,0.8)', 3, () => { g.moveTo(-44, gy - 7); g.lineTo(-36, gy - 11); g.moveTo(24, gy - 7); g.lineTo(32, gy - 11); });
        // the moustache
        const lift = Math.sin(t * 5) * (expr === 'talk' ? 2 : 0.4);
        both(s => shape(g, '#e2ddd1', () => { g.moveTo(0, 42); g.bezierCurveTo(s * 20, 28 + lift, s * 58, 40 + lift, s * 74, 62 + lift); g.bezierCurveTo(s * 52, 80, s * 18, 78, 0, 62); }));
        both(s => shape(g, '#fbf9f3', () => { g.moveTo(0, 41); g.bezierCurveTo(s * 20, 27 + lift, s * 54, 38 + lift, s * 68, 56 + lift); g.bezierCurveTo(s * 46, 66, s * 18, 66, 0, 54); }));
      },
    },
    post: {
      back(g){ curls(g, [[-78, -44, 30], [-96, -10, 30], [-102, 26, 30], [-94, 62, 28], [-78, 92, 24], [78, -44, 30], [96, -10, 30], [102, 26, 30], [94, 62, 28], [78, 92, 24]], '#33211c', '#5b3d31'); },
      body(g){
        jacket(g, '#3f6fa8', '#5385bf', '#2c5383');
        line(g, '#2c5383', 4, () => { g.moveTo(0, 206); g.lineTo(0, 340); }); for (const y of [240, 280, 320]) oval(g, '#ffd166', 14, y, 6, 6);
        shape(g, '#7a5232', () => { g.moveTo(-104, 184); g.lineTo(-78, 172); g.lineTo(120, 340); g.lineTo(84, 340); }); // the strap of the bag
        // a red scarf, wound twice
        shape(g, '#c9424b', () => { g.moveTo(-60, 144); g.bezierCurveTo(-30, 176, 30, 176, 60, 144); g.bezierCurveTo(74, 170, 66, 196, 40, 206); g.bezierCurveTo(14, 214, -20, 214, -44, 204); g.bezierCurveTo(-70, 192, -74, 168, -60, 144); });
        shape(g, '#dd5a60', () => { g.moveTo(-60, 146); g.bezierCurveTo(-30, 176, 30, 176, 60, 146); g.bezierCurveTo(62, 158, 60, 164, 54, 170); g.bezierCurveTo(20, 192, -24, 192, -56, 168); });
        shape(g, '#c9424b', () => { g.moveTo(26, 196); g.lineTo(60, 190); g.lineTo(70, 268); g.lineTo(36, 274); }); for (let i = 0; i < 4; i++) line(g, '#a8323c', 3, () => { g.moveTo(40 + i * 9, 266); g.lineTo(42 + i * 9, 284); });
      },
      top(g){
        curls(g, [[-66, -58, 20], [-40, -70, 18], [-80, -34, 16], [66, -58, 20], [42, -70, 18], [80, -34, 16]], '#33211c', '#5b3d31');
        // the cap, a little too big, with an envelope badge
        shape(g, '#35608f', () => { g.moveTo(-94, -66); g.bezierCurveTo(-116, -128, -62, -166, 0, -164); g.bezierCurveTo(64, -166, 118, -128, 94, -66); g.bezierCurveTo(40, -88, -40, -88, -94, -66); });
        shape(g, '#4a7cb4', () => { g.moveTo(-84, -88); g.bezierCurveTo(-92, -130, -46, -156, 0, -154); g.bezierCurveTo(-34, -138, -52, -116, -52, -92); });
        shape(g, '#22405f', () => { g.moveTo(-96, -68); g.bezierCurveTo(-40, -92, 40, -92, 96, -68); g.bezierCurveTo(104, -52, 98, -44, 84, -46); g.bezierCurveTo(40, -64, -40, -64, -84, -46); g.bezierCurveTo(-98, -44, -104, -52, -96, -68); });
        g.fillStyle = '#fff7e6'; g.fillRect(-20, -128, 40, 27); line(g, '#d98a94', 2.5, () => { g.moveTo(-20, -128); g.lineTo(0, -112); g.lineTo(20, -128); }); oval(g, '#e0566f', 0, -110, 4, 4);
      },
    },
    kid: {
      back(g, t){
        const sw = Math.sin(t * 2) * 0.05;
        both(s => { g.save(); g.translate(s * 88, -58); g.rotate(s * (0.5 + sw)); shape(g, '#8a4526', () => { g.moveTo(0, -20); g.bezierCurveTo(s * 50, -34, s * 74, 20, s * 46, 76); g.bezierCurveTo(s * 20, 66, s * -6, 34, 0, -20); }); shape(g, '#a85a33', () => { g.moveTo(s * 8, -12); g.bezierCurveTo(s * 40, -20, s * 56, 16, s * 40, 54); g.bezierCurveTo(s * 34, 24, s * 24, 4, s * 8, -12); }); oval(g, '#ffd166', 0, -6, 12, 12); g.restore(); });
        oval(g, '#8a4526', 0, -34, 102, 88);
      },
      body(g){
        jacket(g, '#f2b92f', '#ffd05a', '#c98f17');
        both(s => shape(g, '#d99f1f', () => { g.moveTo(0, 168); g.lineTo(s * 56, 150); g.lineTo(s * 66, 176); g.lineTo(s * 20, 212); })); // the raincoat's collar
        line(g, '#c98f17', 4, () => { g.moveTo(0, 200); g.lineTo(0, 340); });
        for (const y of [232, 276, 320]) line(g, '#7a5232', 6, () => { g.moveTo(-12, y); g.lineTo(12, y); });
        // a magnifying glass on a string
        line(g, '#6a8f7a', 3, () => { g.moveTo(-44, 170); g.quadraticCurveTo(-70, 240, -62, 270); }); line(g, '#8a5a40', 9, () => { g.moveTo(-54, 300); g.lineTo(-44, 326); }); oval(g, 'rgba(214,240,255,0.85)', -62, 284, 20, 20); line(g, '#8a5a40', 5, () => g.arc(-62, 284, 20, 0, TAU));
      },
      top(g){
        // a wonky fringe she cut herself
        shape(g, '#a85a33', () => { g.moveTo(-94, -20); g.bezierCurveTo(-104, -100, -50, -128, 0, -128); g.bezierCurveTo(52, -128, 104, -98, 94, -20); g.bezierCurveTo(90, -40, 84, -52, 74, -58); g.lineTo(60, -34); g.lineTo(44, -58); g.lineTo(22, -40); g.lineTo(8, -62); g.lineTo(-18, -38); g.lineTo(-34, -60); g.lineTo(-58, -30); g.lineTo(-74, -56); g.bezierCurveTo(-86, -48, -90, -36, -94, -20); });
        line(g, '#c2774c', 4, () => { g.moveTo(-60, -92); g.quadraticCurveTo(-34, -112, -4, -112); g.moveTo(24, -108); g.quadraticCurveTo(54, -100, 68, -78); });
      },
    },
    bea: {
      back(g){ both(s => curls(g, [[s * 84, -84, 34], [s * 100, -66, 24], [s * 70, -104, 24]], '#2a1a17', '#4d3329')); oval(g, '#2a1a17', 0, -34, 98, 84); },
      body(g){ jacket(g, '#e58ab0', '#f2a9c6', '#c46a92'); for (const [x, y] of [[-90, 250], [-30, 220], [40, 260], [96, 240], [0, 310], [-70, 320], [70, 320]]) oval(g, '#fff3f7', x, y, 7, 7); shape(g, '#fff3f7', () => { g.moveTo(-54, 150); g.quadraticCurveTo(0, 214, 54, 150); g.quadraticCurveTo(60, 200, 0, 214); g.quadraticCurveTo(-60, 200, -54, 150); }); },
      top(g){ shape(g, '#2a1a17', () => { g.moveTo(-92, -18); g.bezierCurveTo(-100, -96, -50, -124, 0, -124); g.bezierCurveTo(50, -124, 100, -96, 92, -18); g.bezierCurveTo(76, -62, 40, -78, 0, -78); g.bezierCurveTo(-40, -78, -76, -62, -92, -18); }); both(s => oval(g, '#ffd166', s * 66, -92, 9, 9)); },
    },
    joe: {
      back(g){ curls(g, [[-90, -16, 18], [90, -16, 18], [-88, 10, 16], [88, 10, 16]], '#d8d3c8', '#f2efe8'); },
      body(g){ jacket(g, '#33507a', '#42649a', '#223a5c'); shape(g, '#f4efe2', () => { g.moveTo(-46, 156); g.lineTo(46, 156); g.lineTo(38, 340); g.lineTo(-38, 340); }); for (let y = 200; y < 340; y += 26) { g.fillStyle = '#5d86b8'; g.fillRect(-40, y, 80, 10); } },
      top(g){ // a ferryman's cap and a short white beard
        shape(g, '#e9e5da', () => { g.moveTo(-88, 22); g.bezierCurveTo(-84, 84, -40, 126, 0, 128); g.bezierCurveTo(40, 126, 84, 84, 88, 22); g.bezierCurveTo(66, 52, 40, 48, 26, 48); g.bezierCurveTo(10, 40, -10, 40, -26, 48); g.bezierCurveTo(-40, 48, -66, 52, -88, 22); });
        shape(g, '#b86a66', () => { g.moveTo(-18, 66); g.quadraticCurveTo(0, 82, 18, 66); g.quadraticCurveTo(0, 70, -18, 66); });
        shape(g, '#2a4266', () => { g.moveTo(-90, -62); g.bezierCurveTo(-106, -120, -52, -140, 0, -140); g.bezierCurveTo(52, -140, 106, -120, 90, -62); }); shape(g, '#1a2b45', () => { g.moveTo(-94, -64); g.bezierCurveTo(-40, -82, 40, -82, 94, -64); g.bezierCurveTo(92, -42, 40, -52, 0, -54); g.bezierCurveTo(-40, -52, -92, -42, -94, -64); }); oval(g, '#ffd166', 0, -98, 10, 10);
      },
    },
    ada: {
      back(g){ curls(g, [[-86, -50, 32], [-98, -14, 28], [86, -50, 32], [98, -14, 28], [-58, -96, 32], [58, -96, 32], [0, -112, 36]], '#cbb8d6', '#eee4f4'); },
      body(g){ jacket(g, '#7d4d86', '#9764a1', '#5d3565'); for (let i = 0; i < 9; i++){ const a = Math.PI * (0.15 + i * 0.0875); oval(g, '#fff8ec', Math.cos(a) * 62, 142 + Math.sin(a) * 60, 8, 8); } },
      top(g){ curls(g, [[-70, -66, 22], [-40, -84, 22], [-4, -90, 22], [34, -84, 22], [68, -66, 22]], '#cbb8d6', '#eee4f4'); both(s => oval(g, '#ffd166', s * 88, 30, 6, 9)); },
    },
    max: {
      back(g){ oval(g, '#3b3850', 0, -30, 94, 92); both(s => shape(g, '#3b3850', () => { g.moveTo(s * 60, -20); g.quadraticCurveTo(s * 104, 30, s * 78, 76); g.lineTo(s * 56, 40); })); },
      body(g){ oval(g, '#54705f', 0, 168, 100, 36); jacket(g, '#6b8b78', '#7fa08c', '#4d6757'); line(g, '#f4f1ea', 5, () => { g.moveTo(-26, 196); g.lineTo(-30, 262); g.moveTo(26, 196); g.lineTo(28, 250); }); shape(g, '#5b7867', () => { g.moveTo(-70, 340); g.lineTo(-54, 290); g.lineTo(54, 290); g.lineTo(70, 340); }); },
      top(g){ // hair over one eye, on purpose
        shape(g, '#3b3850', () => { g.moveTo(-86, 14); g.bezierCurveTo(-104, -100, -40, -136, 10, -130); g.bezierCurveTo(80, -126, 98, -70, 84, 0); g.bezierCurveTo(74, -48, 58, -70, 40, -78); g.bezierCurveTo(24, -40, -12, -14, -62, -8); g.bezierCurveTo(-74, -4, -82, 4, -86, 14); });
        line(g, '#5d5a7a', 4, () => { g.moveTo(24, -118); g.quadraticCurveTo(0, -60, -52, -30); g.moveTo(-6, -116); g.quadraticCurveTo(-30, -70, -64, -46); });
      },
    },
    ida: {
      back(g){ oval(g, '#4a4453', 0, -40, 92, 84); oval(g, '#4a4453', 0, -134, 36, 32); oval(g, '#6b6476', -8, -142, 16, 12); },
      body(g){ jacket(g, '#2f7d6d', '#3f9684', '#1f5a4e'); both(s => shape(g, '#e8dcc2', () => { g.moveTo(0, 176); g.lineTo(s * 50, 150); g.lineTo(s * 58, 184); g.lineTo(s * 8, 206); })); line(g, '#7a4a2c', 7, () => { g.moveTo(-108, 330); g.lineTo(-20, 330); }); shape(g, '#9c3f4f', () => { g.moveTo(-120, 270); g.lineTo(-24, 262); g.lineTo(-18, 340); g.lineTo(-120, 340); }); g.fillStyle = '#ffd9a0'; g.fillRect(-96, 288, 52, 8); },
      top(g){ shape(g, '#4a4453', () => { g.moveTo(-88, -14); g.bezierCurveTo(-98, -100, -48, -124, 0, -122); g.bezierCurveTo(48, -124, 98, -100, 88, -14); g.bezierCurveTo(74, -60, 34, -86, 0, -98); g.bezierCurveTo(-34, -86, -74, -60, -88, -14); }); line(g, '#a7a0b2', 5, () => { g.moveTo(-6, -98); g.bezierCurveTo(-44, -84, -70, -60, -82, -28); });
        both(s => { g.fillStyle = 'rgba(230,245,255,0.28)'; g.beginPath(); g.arc(s * 36, -6, 27, 0, TAU); g.fill(); line(g, '#b8433f', 5, () => g.arc(s * 36, -6, 27, 0, TAU)); }); line(g, '#b8433f', 5, () => { g.moveTo(-9, -8); g.quadraticCurveTo(0, -14, 9, -8); }); },
    },
  };

  // ---------- a portrait ----------
  // Head and shoulders, about 230 tall from hair to chin at size 1, with (x, y) just above the nose.
  // expr: smile, talk, wow, worry, asleep, proud, reading (the vet's glasses come down).
  P.portrait = function (g, who, x, y, size, expr, t){
    const L = LOOKS[who], X = EXTRA[who]; if (!L) return;
    const [skin, shade, light] = L.skin, [fw, chin, jaw] = L.face, ey = L.eyeY, breathe = Math.sin(t * 1.7) * 1.6;
    g.save(); g.translate(x, y + breathe); g.scale(size, size);
    X.back(g, t);
    g.fillStyle = shade; g.fillRect(-25, 80, 50, 92); g.fillStyle = skin; g.fillRect(-21, 86, 42, 80);
    g.save(); g.translate(0, who === 'kid' || who === 'bea' ? -46 : -32); X.body(g, t); g.restore();
    g.save(); const tilt = expr === 'asleep' ? 0.12 : expr === 'proud' ? -0.03 : Math.sin(t * 0.9) * 0.014; g.translate(0, 90); g.rotate(tilt); g.translate(0, -90 + (expr === 'talk' ? Math.sin(t * 7) * 0.8 : 0));
    // ears, then the face
    both(s => { oval(g, shade, s * (fw - 2), ey + 14, 13, 19); oval(g, skin, s * (fw - 4), ey + 13, 10, 15); });
    shape(g, skin, () => { g.moveTo(0, -116); g.bezierCurveTo(-fw * 0.72, -116, -fw, -74, -fw, -18); g.bezierCurveTo(-fw, 24, -fw * 0.86, 50, -jaw, chin * 0.72); g.bezierCurveTo(-jaw * 0.6, chin, -jaw * 0.3, chin + 4, 0, chin + 4); g.bezierCurveTo(jaw * 0.3, chin + 4, jaw * 0.6, chin, jaw, chin * 0.72); g.bezierCurveTo(fw * 0.86, 50, fw, 24, fw, -18); g.bezierCurveTo(fw, -74, fw * 0.72, -116, 0, -116); });
    g.globalAlpha = 0.32; both(s => oval(g, light, s * fw * 0.5, ey + 24, 20, 7, s * -0.3)); g.globalAlpha = L.blush; both(s => oval(g, '#ee6f6c', s * fw * 0.6, ey + 36, 19, 11)); g.globalAlpha = 1;
    if (L.wrinkles) line(g, shade, 2.4, () => both(s => { g.moveTo(s * 66, ey - 4); g.lineTo(s * 76, ey - 9); g.moveTo(s * 67, ey + 4); g.lineTo(s * 78, ey + 4); g.moveTo(s * 24, ey + 25); g.quadraticCurveTo(s * 38, ey + 31, s * 50, ey + 24); }));
    if (L.freckles) for (const [a, b] of [[30, 26], [42, 32], [52, 24], [38, 40], [22, 34], [60, 34]]) both(s => { g.globalAlpha = 0.6; oval(g, L.freckles, s * a, ey + b - 2, 2.2, 1.8); g.globalAlpha = 1; });
    if (L.spots) for (const [a, b] of [[-46, 44], [52, 36], [40, 52]]) { g.globalAlpha = 0.5; oval(g, '#d0605c', a, b, 3, 3); g.globalAlpha = 1; }
    // brows
    const up = expr === 'wow' ? -10 : expr === 'proud' ? -4 : 0, inner = expr === 'worry' ? -9 : expr === 'proud' ? 2 : 0;
    line(g, L.brow, L.browW, () => both(s => { g.moveTo(s * 19, ey - 29 + up + inner); g.quadraticCurveTo(s * 38, ey - 38 + up, s * 58, ey - 28 + up); }));
    // eyes
    const blink = expr === 'asleep' || (t + who.length * 1.7) % 4.6 > 4.45, happy = expr === 'proud';
    both(s => {
      const ex = s * 36, k = L.eyeR / 10;
      if (blink || happy){ line(g, '#33222a', 4, () => { g.moveTo(ex - 17 * k, ey + (happy ? 5 : 0)); g.quadraticCurveTo(ex, ey + (happy ? -13 : 9), ex + 17 * k, ey + (happy ? 5 : 0)); }); return; }
      shape(g, '#ffffff', () => { g.moveTo(ex - 19 * k, ey + 1); g.quadraticCurveTo(ex, ey - 20 * k, ex + 19 * k, ey + 1); g.quadraticCurveTo(ex, ey + 15 * k, ex - 19 * k, ey + 1); });
      const look = Math.sin(t * 0.6) * 1.5, gr = g.createRadialGradient(ex + look, ey - 1, 1, ex + look, ey - 1, L.eyeR + 1); L.eye.forEach((c, i) => gr.addColorStop(i / 2, c));
      g.fillStyle = gr; g.beginPath(); g.arc(ex + look, ey - 1, L.eyeR * (expr === 'wow' ? 1.08 : 1), 0, TAU); g.fill();
      oval(g, '#1b141c', ex + look, ey - 1, L.eyeR * 0.45, L.eyeR * 0.45); oval(g, '#ffffff', ex + look - 3.4 * k, ey - 5 * k, 3 * k, 3 * k); oval(g, '#ffffff', ex + look + 3 * k, ey + 3 * k, 1.4 * k, 1.4 * k);
      line(g, '#33222a', 3.6, () => { g.moveTo(ex - 20 * k, ey + 1); g.quadraticCurveTo(ex, ey - 21 * k, ex + 20 * k, ey + 1); if (L.lashes){ g.moveTo(ex + s * 19 * k, ey - 1); g.lineTo(ex + s * 25 * k, ey - 6); } });
    });
    // nose
    if (L.wrinkles) { oval(g, shade, 1, ey + 30, 14, 11); oval(g, skin, 0, ey + 27, 13, 10); oval(g, light, -4, ey + 24, 5, 3.5); } else line(g, shade, 3.4, () => { g.moveTo(-6, ey + 28); g.quadraticCurveTo(0, ey + 34, 7, ey + 27); });
    // mouth (a moustache or beard may cover it)
    const my = Math.min(chin - 34, ey + 62), open = expr === 'talk' ? Math.abs(Math.sin(t * 8)) * 9 + 3 : 0;
    if (expr === 'wow') oval(g, '#7c343d', 0, my + 6, 10, 13);
    else if (expr === 'asleep') oval(g, '#7c343d', 3, my + 4, 5 + Math.sin(t * 1.7) * 1.5, 4 + Math.sin(t * 1.7) * 2);
    else if (expr === 'worry') line(g, L.lip, 4.5, () => { g.moveTo(-14, my + 7); g.quadraticCurveTo(-4, my - 2, 4, my + 4); g.quadraticCurveTo(9, my + 7, 14, my + 3); });
    else {
      const w = 21, d = expr === 'smile' || expr === 'proud' ? 16 : 6 + open;
      shape(g, '#7c343d', () => { g.moveTo(-w, my); g.quadraticCurveTo(0, my + d * 1.9, w, my); g.quadraticCurveTo(0, my + 5, -w, my); });
      if (expr === 'smile' || expr === 'proud'){ shape(g, '#ffffff', () => { g.moveTo(-w + 4, my + 2); g.quadraticCurveTo(0, my + 15, w - 4, my + 2); g.quadraticCurveTo(0, my + 6, -w + 4, my + 2); }); if (L.gap){ g.fillStyle = '#7c343d'; g.fillRect(3, my + 3, 6, 8); } }
      line(g, L.lip, 3.4, () => { g.moveTo(-w, my); g.quadraticCurveTo(0, my + 5, w, my); });
    }
    if (L.plaster){ g.save(); g.translate(58, ey + 44); g.rotate(-0.5); g.fillStyle = '#f7b7a0'; g.fillRect(-15, -6, 30, 12); g.fillStyle = '#fbd3c3'; g.fillRect(-5, -6, 10, 12); g.restore(); }
    X.top(g, expr, t);
    g.restore(); g.restore();
  };

  // ---------- the pixel figures ----------
  // 16 x 24, by hand, in the same hand as the keeper. o is the outline.
  const legs = { long: ['...oLLLLLLLLo...', '...oLLLllLLLo...', '...oLLLooLLLo...', '...oLLLooLLLo...', '...oBBBooBBBo...', '..oBBBBooBBBBo..'],
    step: ['...oLLLLLLLLo...', '...oLLLllLLLo...', '...oLLLooLLLo...', '...oBBBooLLLo...', '..oBBBBooBBBo...', '.......oBBBBo...'] };
  const FIG = {
    vet: { c: { o: '#33262b', s: '#e9b792', S: '#cf9570', w: '#fbf9f3', W: '#d9d4c8', e: '#36597c', g: '#a9803a', j: '#8a7a4f', J: '#6d5f3b', k: '#a89766', b: '#d99a2b', c: '#fdf7ea', L: '#5a4a3e', l: '#463930', B: '#3a2a24', t: '#c9d1da', H: '#a8683f', h: '#7a4a2c' },
      rows: ['................', '.....oooooo.....', '....osssssso....', '...osssssssso...', '..owggsggsggwo..', '.owwssssssSswwo.', '.owwsessssesWwo.', '..owsssssssSwo..', '..oosSwwwwSsoo..', '...owwwwwwwwo...', '...oowwoowwoo...', '....ooSssSoo....', '...ojkcbbckjo...', '..ojkjcbbcjjjo..', '.ojjjjctccjjJjo.', '.ojJjjcctcjjJjo.', '.osojjccccjjoso.', '..oojJJJJJJJoo..'] },
    post: { c: { o: '#2a1d22', s: '#b57b55', S: '#93603f', h: '#33211c', H: '#5b3d31', e: '#2b1a12', n: '#22405f', p: '#3f6fa8', P: '#2c5383', k: '#5385bf', w: '#fff7e6', r: '#c9424b', R: '#dd5a60', y: '#ffd166', g: '#7a5232', G: '#9a6a3e', L: '#2f4a6b', l: '#22374f', B: '#3a2a24', m: '#a64f52' },
      rows: ['....oooooooo....', '...opkkppppPo...', '..opkkpwwpppPo..', '..oppppwwpppPo..', '..onnnnnnnnnno..', '.ohhnnnnnnnnhho.', '.ohHhssssssHhho.', 'ohhhsesssseshhho', 'ohHhssssssssHhho', 'ohhhSssmmssShhho', '.ohhoSssssSohho.', '..ooRRRRRRRRoo..', '..oprRRRRRRrpo..', '.opgpprrrrppkpo.', '.oppgpprRppkkpo.', '.opPpgpprpyGGGo.', '.osoppgpppyGwGo.', '..ooPPPPPPPGGGo.'] },
    kid: { c: { o: '#33232a', s: '#f3cba6', S: '#dba67f', h: '#a85a33', H: '#c2774c', d: '#8a4526', e: '#3c6a40', y: '#f2b92f', Y: '#c98f17', k: '#ffd86e', m: '#c9646b', L: '#5f7ba8', l: '#47608a', B: '#d9434b', p: '#ee9c8c', b: '#ffd166' },
      rows: ['................', '................', '................', '................', '.....oooooo.....', '..ooohhHHhhooo..', '.odbhhHhhhhhbdo.', 'oddohhhhhhhhoddo', 'odohshhshhshhodo', '.oohssssssssho..', '..ohsesssseso...', '..oSpssssspSo...', '...ossSmmsso....', '....oosssoo.....', '...oykyyyyyo....', '..oykyyYyyyyo...', '..oyyyyYyyyYo...', '..osoyyYyyoso...', '...oyyyYyyyo....', '...oYYYYYYYo....'],
      legs: [['...oLLLooLLo....', '...oLLLooLLo....', '...oBBBooBBo....', '..oBBBBoBBBBo...'], ['...oLLLooLLo....', '...oBBBooLLo....', '..oBBBBoBBBo....', '.......oBBBBo...']] },
  };
  // visitors share one figure in their own colours
  const GUEST = ['................', '.....oooooo.....', '....ohhhhhho....', '...ohHHhhhhho...', '...ohhhhhhhho...', '..ohhsssssshho..', '..ohssssssssho..', '..ohsessssesho..', '..oospssssspoo..', '...osssmmsso....', '....oSssssSo....', '.....oosSoo.....', '...oojkjjjJoo...', '..ojkjjjjjjJjo..', '.ojjjjjjjjjJjjo.', '.ojJjjjjjjjJJjo.', '.osojjjjjjjJoso.', '..oojJJJJJJJoo..'];
  const guest = (skin, sh, hair, lit, coat, dark, coatLit, trousers) => ({ c: { o: '#33232a', s: skin, S: sh, h: hair, H: lit, e: '#2b1f26', p: '#ee9c8c', m: '#b0676a', j: coat, J: dark, k: coatLit, L: trousers, l: '#33303f', B: '#4a3a33' }, rows: GUEST });
  Object.assign(FIG, {
    bea: guest('#8d5a3c', '#6f4329', '#2a1a17', '#4d3329', '#e58ab0', '#c46a92', '#f2a9c6', '#fff3f7'), joe: guest('#d9a27c', '#ba7f5a', '#2a4266', '#42649a', '#33507a', '#223a5c', '#42649a', '#4a4a55'),
    ada: guest('#efc3a2', '#d39c7a', '#cbb8d6', '#eee4f4', '#7d4d86', '#5d3565', '#9764a1', '#4b3a52'), max: guest('#e2b48c', '#c18f66', '#3b3850', '#5d5a7a', '#6b8b78', '#4d6757', '#7fa08c', '#3c4157'),
    ida: guest('#c98f63', '#a87048', '#4a4453', '#6b6476', '#2f7d6d', '#1f5a4e', '#3f9684', '#5c4a3a'),
  });
  P.FIGURES = FIG;
  const kept = new Map();
  P.pixel = function (who, step = 0){
    const key = who + step; if (kept.has(key)) return kept.get(key);
    const f = FIG[who]; if (!f) return null;
    const rows = f.rows.concat(f.legs ? f.legs[step ? 1 : 0] : step ? legs.step : legs.long), c = document.createElement('canvas'); c.width = 16; c.height = 24;
    const g = c.getContext('2d'); rows.forEach((r, y) => { for (let x = 0; x < 16; x++) if (f.c[r[x]]){ g.fillStyle = f.c[r[x]]; g.fillRect(x, y, 1, 1); } });
    kept.set(key, c); return c;
  };
  P.oval = oval; P.line = line; P.shape = shape;
  root.ZooPeople = P;
})(typeof self !== 'undefined' ? self : this);
