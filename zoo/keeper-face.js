// The keeper's painted portrait, for the films, the story and the wardrobe mirror. Painted in code on the stage of
// zoo/scenes.js, soft and round like the baby animals: a big head, long side-swept wavy blonde hair, large
// blue-green eyes full of light, rosy cheeks, and a teal shell jacket (no logos) on small shoulders.
//   ZooScenes.portrait(g, x, y, s, expr, t)   expr: smile, sad, determined, wow, or anything else for a quiet smile
// The face is about 200 wide and high round 0, 0; the jacket runs down to y = 330. Clothes and hats: zoo/things-art.js.
(function (root){
  'use strict';
  const Sc = root.ZooScenes; if (!Sc) return;
  const HAIR = '#f8da86', LIT = '#fff0b9', SHADE = '#e3b45f', DEEP = '#c8944a', SKIN = '#fcdcbf', SKIN2 = '#f0bd98', LASH = '#4a3140', LIP = '#d9666f';
  const TEAL = { hood: '#3a7a70', body: '#4f9e91', lit: '#5cb0a2', collar: '#3f8c80', line: '#2c5a53', seam: '#3a7a70' };
  const oval = (g, c, x, y, rx, ry, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fill(); };
  const shape = (g, c, f) => { g.fillStyle = c; g.beginPath(); f(); g.closePath(); g.fill(); };
  const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };
  const both = f => { f(-1); f(1); };
  const cloth = g => { g.moveTo(-136, 332); g.bezierCurveTo(-134, 236, -104, 194, -50, 176); g.lineTo(50, 176); g.bezierCurveTo(104, 194, 134, 236, 136, 332); };

  function eye(g, sx, expr, shut){
    const x = sx * 45, y = 12, wide = expr === 'wow' ? 1.08 : 1;
    if (shut){ line(g, LASH, 5, () => { g.moveTo(x - 20, y + 4); g.quadraticCurveTo(x, y + 18, x + 20, y + 4); }); return; }
    g.save(); g.translate(x, y); g.scale(wide, wide);
    oval(g, '#ffffff', 0, 0, 22, 27);
    g.save(); g.beginPath(); g.ellipse(0, 0, 22, 27, 0, 0, 7); g.clip();
    const c = g.createLinearGradient(0, -24, 0, 26); c.addColorStop(0, '#1d5f6b'); c.addColorStop(0.45, '#2fa79f'); c.addColorStop(1, '#8ff0dc');
    g.fillStyle = c; g.beginPath(); g.ellipse(-sx * 1.5, 1, 20, 25, 0, 0, 7); g.fill();
    oval(g, '#1b2c3b', -sx * 1.5, 0, 10, 13);
    oval(g, 'rgba(255,255,255,0.4)', -sx * 1.5, 18, 11, 5);
    oval(g, 'rgba(60,40,60,0.22)', 0, -27, 26, 13); // the lid's shade
    g.restore();
    oval(g, '#ffffff', -8, -9, 7.5, 8.5); oval(g, '#ffffff', 7, 9, 3.6, 4);
    if (expr === 'sad' || expr === 'wow') oval(g, '#ffffff', -7, 13, 2.6, 2.6);
    // the upper lashes, thicker outside, with two soft flicks
    line(g, LASH, 5.5, () => { g.moveTo(-sx * 21, -10); g.bezierCurveTo(-sx * 16, -29, sx * 14, -33, sx * 24, -9); });
    line(g, LASH, 4, () => { g.moveTo(sx * 22, -14); g.lineTo(sx * 28, -18); g.moveTo(sx * 24, -7); g.lineTo(sx * 29, -9); });
    g.restore();
  }
  // a long lock with a wave in it, from the temple to below the shoulder
  const lock = (g, s, w, c, x) => shape(g, c, () => {
    g.moveTo(s * (72 + x), -72); g.bezierCurveTo(s * (122 + x), -40, s * (112 + x), 34, s * (104 + x), 70);
    g.bezierCurveTo(s * (98 + x), 100, s * (124 + x) + w, 126, s * (116 + x) + w, 164); g.bezierCurveTo(s * (112 + x) + w, 190, s * (92 + x) + w, 204, s * (70 + x) + w, 206);
    g.bezierCurveTo(s * (84 + x) + w, 186, s * (84 + x) + w, 168, s * (76 + x) + w, 146); g.bezierCurveTo(s * (66 + x), 116, s * (76 + x), 84, s * (84 + x), 52); g.bezierCurveTo(s * (94 + x), 10, s * (90 + x), -30, s * (72 + x), -72);
  });

  Sc.portrait = function (g, x, y, s, expr, t){
    t = t || 0;
    const Fit = root.ZooThingsArt, Co = Fit ? Fit.cloth() : TEAL, shut = t % 4.3 > 4.15, w = Math.sin(t * 1.3) * 2.5, rise = Math.sin(t * 1.7) * 1.6;
    const tilt = (expr === 'sad' ? -0.035 : expr === 'smile' ? 0.03 : 0) + Math.sin(t * 0.8) * 0.008;
    const head = f => { g.save(); g.translate(0, 132 + rise); g.rotate(tilt); g.translate(0, -110); f(); g.restore(); };
    g.save(); g.translate(x, y); g.scale(s, s);
    // the hair behind
    head(() => { shape(g, SHADE, () => {
      g.moveTo(-108, -34); g.bezierCurveTo(-122, 40, -96, 80, -112, 128); g.bezierCurveTo(-122, 164, -104, 198, -64, 206); g.lineTo(64, 206); g.bezierCurveTo(104, 198, 122, 164, 112, 128); g.bezierCurveTo(96, 80, 122, 40, 108, -34); g.bezierCurveTo(98, -160, -98, -160, -108, -34); });
      shape(g, DEEP, () => { g.moveTo(-70, 40); g.lineTo(70, 40); g.bezierCurveTo(78, 120, 62, 160, 56, 190); g.lineTo(-56, 190); g.bezierCurveTo(-62, 160, -78, 120, -70, 40); }); });
    // the jacket: a soft hood behind the neck, small round shoulders, a zip; print and trim from the wardrobe
    oval(g, Co.hood, 0, 172, 78, 30);
    shape(g, Co.body, () => cloth(g));
    g.save(); g.beginPath(); cloth(g); g.clip();
    shape(g, Co.lit, () => { g.moveTo(-140, 332); g.bezierCurveTo(-128, 240, -104, 208, -62, 194); g.bezierCurveTo(-86, 236, -92, 280, -92, 332); });
    if (Fit) Fit.print(g);
    both(k => line(g, Co.seam, 3, () => { g.moveTo(k * 98, 262); g.quadraticCurveTo(k * 90, 296, k * 94, 332); })); // the sleeves
    g.restore();
    // neck, collar, zip
    shape(g, SKIN2, () => { g.moveTo(-24, 86); g.lineTo(24, 86); g.lineTo(27, 172); g.quadraticCurveTo(0, 196, -27, 172); });
    both(k => shape(g, Co.collar, () => { g.moveTo(k * 30, 146); g.quadraticCurveTo(k * 58, 152, k * 60, 176); g.quadraticCurveTo(k * 44, 208, k * 6, 214); g.quadraticCurveTo(0, 196, k * 2, 190); g.quadraticCurveTo(k * 26, 178, k * 30, 146); }));
    line(g, Co.line, 3.5, () => { g.moveTo(0, 206); g.lineTo(0, 332); }); oval(g, Co.line, 0, 216, 4.5, 6);
    if (Fit) Fit.trim(g);
    head(() => {
      // a round face with soft cheeks and a small chin
      shape(g, SKIN, () => { g.moveTo(0, -112); g.bezierCurveTo(-62, -112, -96, -70, -96, -8); g.bezierCurveTo(-96, 52, -58, 104, 0, 108); g.bezierCurveTo(58, 104, 96, 52, 96, -8); g.bezierCurveTo(96, -70, 62, -112, 0, -112); });
      both(k => { const b = g.createRadialGradient(k * 66, 48, 2, k * 66, 48, 25); b.addColorStop(0, 'rgba(255,120,125,0.5)'); b.addColorStop(1, 'rgba(255,120,125,0)'); g.fillStyle = b; g.beginPath(); g.ellipse(k * 66, 48, 25, 18, 0, 0, 7); g.fill(); });
      both(k => eye(g, k, expr, shut));
      const up = expr === 'wow' ? -9 : expr === 'sad' ? -2 : 0, inner = expr === 'sad' ? -9 : expr === 'determined' ? 6 : 0;
      both(k => line(g, '#c08d48', 5, () => { g.moveTo(k * 28, -36 + up + inner); g.quadraticCurveTo(k * 45, -45 + up + (expr === 'determined' ? 2 : 0), k * 62, -35 + up); }));
      line(g, '#e59f80', 4, () => { g.moveTo(-4, 41); g.quadraticCurveTo(0, 45, 4, 41); }); // a button nose
      if (expr === 'wow') oval(g, '#b84f5c', 0, 66, 8, 10);
      else if (expr === 'sad') line(g, LIP, 4.5, () => { g.moveTo(-11, 69); g.quadraticCurveTo(0, 60, 11, 69); });
      else if (expr === 'smile'){
        shape(g, '#b84f5c', () => { g.moveTo(-17, 58); g.quadraticCurveTo(0, 64, 17, 58); g.bezierCurveTo(15, 82, -15, 82, -17, 58); });
        g.save(); g.beginPath(); g.moveTo(-17, 58); g.quadraticCurveTo(0, 64, 17, 58); g.bezierCurveTo(15, 82, -15, 82, -17, 58); g.clip(); oval(g, '#ff9aa2', 0, 78, 10, 7); g.restore();
      } else line(g, LIP, 4.5, () => { g.moveTo(-14, 60); g.quadraticCurveTo(0, 73, 14, 60); });
      // the long locks in front
      both(k => { lock(g, k, w, HAIR, 0); line(g, LIT, 4, () => { g.moveTo(k * 101, -8); g.bezierCurveTo(k * 104, 40, k * 88, 80, k * 98 + w * 0.5, 122); }); line(g, SHADE, 3, () => { g.moveTo(k * 90, 74); g.bezierCurveTo(k * 86, 108, k * 104 + w * 0.6, 130, k * 98 + w, 172); }); });
      // the crown, swept to one side from a parting
      shape(g, HAIR, () => { g.moveTo(-101, 22); g.bezierCurveTo(-126, -92, -76, -152, 0, -152); g.bezierCurveTo(76, -152, 126, -92, 101, 22);
          g.bezierCurveTo(100, -22, 88, -62, 48, -98); g.bezierCurveTo(36, -66, 8, -44, -22, -34); g.quadraticCurveTo(-8, -48, -4, -60); g.bezierCurveTo(-26, -34, -52, -26, -74, -18); g.quadraticCurveTo(-62, -30, -58, -42); g.bezierCurveTo(-82, -26, -98, -4, -101, 22); });
      line(g, SHADE, 3, () => { g.moveTo(46, -100); g.quadraticCurveTo(44, -120, 34, -134); g.moveTo(30, -100); g.bezierCurveTo(12, -76, -8, -66, -30, -58); g.moveTo(14, -112); g.bezierCurveTo(-14, -88, -44, -78, -70, -48); g.moveTo(62, -100); g.quadraticCurveTo(82, -76, 90, -44); });
      // the light on the hair
      g.save(); g.globalAlpha = 0.85; line(g, LIT, 11, () => { g.moveTo(-74, -92); g.quadraticCurveTo(-56, -118, -28, -128); }); line(g, LIT, 9, () => { g.moveTo(-10, -132); g.lineTo(-6, -132.5); }); line(g, LIT, 7, () => { g.moveTo(58, -112); g.quadraticCurveTo(72, -100, 78, -86); }); g.restore();
      if (Fit){ g.scale(1.13, 1.1); Fit.hat(g); }
    });
    g.restore();
  };
})(typeof self !== 'undefined' ? self : this);
