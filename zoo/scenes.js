// Cutscenes: the opening film, growing up, hatching, chapter endings and goodbyes. Drawn at a higher resolution than the
// game (a 960 x 540 stage, letterboxed), with the keeper's portrait painted in code and the animals as big pixel art.
(function (root){
  'use strict';
  const A = root.ZooArt, M = root.ZooMusic;
  const W = 960, H = 540;
  const Sc = {};

  // ---------- painting helpers ----------
  function grad(g, y0, y1, stops){ const l = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), c)); return l; }
  function sky(g, stops){ g.fillStyle = grad(g, 0, H, stops); g.fillRect(0, 0, W, H); }
  function sprite(g, img, x, y, size, alpha = 1){ g.save(); g.globalAlpha = alpha; g.imageSmoothingEnabled = false; if (img.core) root.ZooKeeper.put(g, img, Math.round(x - size / 3), Math.round(y - size), size * 2 / 3, size); else g.drawImage(img, Math.round(x - size / 2), Math.round(y - size), size, size); g.restore(); }
  // a white silhouette of a picture (for the growing-up flash)
  function whiteOf(img){ const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); return c; }
  function rain(g, t, n, alpha){
    g.save(); g.strokeStyle = 'rgba(200,220,255,' + alpha + ')'; g.lineWidth = 1.5;
    for (let i = 0; i < n; i++){ const sx = (i * 97.3) % W, sp = 520 + (i % 7) * 40, y = ((t * sp + i * 53) % (H + 40)) - 40, x = (sx + t * 60) % W; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke(); }
    g.restore();
  }
  function bokeh(g, t, cols){
    g.save();
    for (let i = 0; i < 26; i++){ const x = (i * 151 + Math.sin(t * 0.2 + i) * 20) % W, y = 60 + (i * 89) % 300, r = 10 + (i % 5) * 7; g.globalAlpha = 0.12 + 0.06 * Math.sin(t + i); g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.restore();
  }
  function sparkles(g, t, cx, cy, n, spread, col = '#fff6c8'){
    g.save();
    for (let i = 0; i < n; i++){
      const a = i * 2.39996 + t * 0.6, d = (i / n) * spread + Math.sin(t * 2 + i) * 6, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8, s = 2 + (i % 3) + Math.sin(t * 5 + i) * 1.5;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.3); g.fillStyle = col; g.fillRect(x - s / 2, y - s * 1.5, s, s * 3); g.fillRect(x - s * 1.5, y - s / 2, s * 3, s);
    }
    g.restore();
  }
  function hills(g, y, col, amp, ph){ g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x / 140 + ph) * amp + Math.sin(x / 57 + ph * 2) * amp * 0.3); g.lineTo(W, H); g.fill(); }

  // ---------- the keeper's portrait ----------
  // Painted in code: a petite blonde woman with Mediterranean features, blue-green eyes, an angular face with high
  // cheekbones, in a teal technical shell jacket (no logos). expr: smile, sad, determined, wow.
  Sc.portrait = function (g, x, y, s, expr, t){
    g.save(); g.translate(x, y); g.scale(s, s);
    const skin = '#ecc39b', skinShade = '#d6a47d', skinLight = '#f7d8b6', hair = '#f1cf78', hairShade = '#c99f4c', hairLight = '#fff0b8';
    const blink = (t % 4.3) > 4.15;
    // hair behind
    g.fillStyle = hairShade; g.beginPath(); g.moveTo(-104, -40); g.bezierCurveTo(-130, 60, -120, 150, -96, 196); g.lineTo(96, 196); g.bezierCurveTo(124, 140, 132, 50, 104, -40); g.bezierCurveTo(90, -150, -90, -150, -104, -40); g.fill();
    g.fillStyle = hair; g.beginPath(); g.moveTo(-96, -40); g.bezierCurveTo(-118, 50, -110, 140, -88, 186); g.lineTo(-40, 186); g.bezierCurveTo(-60, 120, -70, 40, -60, -20); g.fill();
    g.beginPath(); g.moveTo(96, -40); g.bezierCurveTo(118, 50, 112, 140, 90, 186); g.lineTo(42, 186); g.bezierCurveTo(62, 120, 70, 40, 60, -20); g.fill();
    // jacket: a hood bunched behind the neck, a standing collar, a zip. Its colours, print and trim come from the wardrobe (zoo/things-art.js)
    const Fit = root.ZooThingsArt, Co = Fit ? Fit.cloth() : { hood: '#3a7a70', body: '#4f9e91', lit: '#5cb0a2', collar: '#3f8c80', line: '#2c5a53', seam: '#3a7a70' };
    g.fillStyle = Co.hood; g.beginPath(); g.ellipse(0, 168, 92, 34, 0, 0, 7); g.fill();
    g.fillStyle = Co.body; g.beginPath(); g.moveTo(-170, 330); g.bezierCurveTo(-160, 210, -110, 182, -50, 168); g.lineTo(50, 168); g.bezierCurveTo(110, 182, 160, 210, 170, 330); g.fill();
    g.fillStyle = Co.lit; g.beginPath(); g.moveTo(-150, 330); g.bezierCurveTo(-140, 230, -110, 200, -70, 190); g.lineTo(-60, 330); g.fill();
    if (Fit) Fit.print(g);
    // neck
    g.fillStyle = skinShade; g.fillRect(-24, 92, 48, 80); g.fillStyle = skin; g.fillRect(-20, 92, 40, 70);
    // collar
    g.fillStyle = Co.collar; g.beginPath(); g.moveTo(-58, 150); g.lineTo(-34, 196); g.lineTo(0, 210); g.lineTo(34, 196); g.lineTo(58, 150); g.lineTo(36, 172); g.lineTo(0, 182); g.lineTo(-36, 172); g.closePath(); g.fill();
    g.strokeStyle = Co.line; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 200); g.lineTo(10, 330); g.stroke();
    g.strokeStyle = Co.seam; g.lineWidth = 2; g.beginPath(); g.moveTo(-120, 260); g.lineTo(-70, 250); g.stroke(); g.beginPath(); g.moveTo(60, 250); g.lineTo(118, 262); g.stroke(); // seams
    if (Fit) Fit.trim(g);
    // face: wide at the cheekbones, narrowing to a pointed chin
    g.fillStyle = skin; g.beginPath(); g.moveTo(0, -116);
    g.bezierCurveTo(-58, -116, -86, -78, -86, -24); g.bezierCurveTo(-86, 10, -78, 34, -60, 62); g.bezierCurveTo(-44, 86, -20, 106, 0, 110);
    g.bezierCurveTo(20, 106, 44, 86, 60, 62); g.bezierCurveTo(78, 34, 86, 10, 86, -24); g.bezierCurveTo(86, -78, 58, -116, 0, -116); g.fill();
    // cheekbones: light on top, a soft hollow below
    g.fillStyle = 'rgba(255,236,214,0.35)'; for (const sx of [-1, 1]){ g.beginPath(); g.ellipse(sx * 50, 8, 22, 8, sx * -0.35, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(190,130,100,0.18)'; for (const sx of [-1, 1]){ g.beginPath(); g.ellipse(sx * 52, 34, 20, 8, sx * -0.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(240,130,120,0.12)'; for (const sx of [-1, 1]){ g.beginPath(); g.ellipse(sx * 46, 22, 14, 7, 0, 0, 7); g.fill(); }
    // brows
    const browLift = expr === 'sad' ? 1 : expr === 'wow' ? -8 : expr === 'determined' ? 4 : 0;
    g.strokeStyle = '#b48a45'; g.lineWidth = 5; g.lineCap = 'round';
    for (const sx of [-1, 1]){ g.beginPath(); const inner = expr === 'sad' ? -8 : expr === 'determined' ? 6 : 0; g.moveTo(sx * 18, -38 + browLift + inner); g.quadraticCurveTo(sx * 40, -48 + browLift, sx * 62, -38 + browLift); g.stroke(); }
    // eyes: almond, blue-green
    for (const sx of [-1, 1]){
      const ex = sx * 38, ey = -10;
      if (blink){ g.strokeStyle = '#3b2a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 18, ey); g.quadraticCurveTo(ex, ey + 6, ex + 18, ey); g.stroke(); continue; }
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(ex - 20, ey); g.quadraticCurveTo(ex, ey - 15, ex + 20, ey - 2); g.quadraticCurveTo(ex, ey + 11, ex - 20, ey); g.fill();
      const ir = g.createRadialGradient(ex, ey - 2, 1, ex, ey - 1, 10); ir.addColorStop(0, '#5fd0bd'); ir.addColorStop(0.6, '#2c9a95'); ir.addColorStop(1, '#2a6f98');
      g.fillStyle = ir; g.beginPath(); g.arc(ex + sx * 1, ey - 2, 9.5, 0, 7); g.fill();
      g.fillStyle = '#1c2630'; g.beginPath(); g.arc(ex + sx * 1, ey - 2, 4, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex + sx * 1 - 3, ey - 6, 2.6, 0, 7); g.fill(); g.beginPath(); g.arc(ex + sx * 1 + 3, ey + 1, 1.2, 0, 7); g.fill();
      g.strokeStyle = '#3b2a2a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(ex - 21, ey + 1); g.quadraticCurveTo(ex, ey - 16, ex + 21, ey - 3); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(ex + sx * 20, ey - 2); g.lineTo(ex + sx * 25, ey - 6); g.stroke(); // a flick of lashes
    }
    // nose
    g.strokeStyle = skinShade; g.lineWidth = 2.5; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(10, 22, 4, 34); g.stroke();
    g.fillStyle = 'rgba(180,120,95,0.35)'; g.beginPath(); g.ellipse(-4, 36, 5, 2.5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(7, 36, 5, 2.5, 0, 0, 7); g.fill();
    // mouth
    g.lineCap = 'round';
    if (expr === 'wow'){ g.fillStyle = '#a8505a'; g.beginPath(); g.ellipse(0, 64, 9, 11, 0, 0, 7); g.fill(); }
    else if (expr === 'sad'){ g.strokeStyle = '#c0646a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-14, 66); g.quadraticCurveTo(0, 58, 14, 66); g.stroke(); }
    else { const big = expr === 'smile' ? 10 : 6; g.fillStyle = '#d4737a'; g.beginPath(); g.moveTo(-18, 60); g.quadraticCurveTo(0, 60 + big + 6, 18, 60); g.quadraticCurveTo(0, 60 + 3, -18, 60); g.fill();
      if (expr === 'smile'){ g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-12, 62); g.quadraticCurveTo(0, 68, 12, 62); g.quadraticCurveTo(0, 64, -12, 62); g.fill(); } }
    // hair in front: side-swept, falling past the cheekbones
    g.fillStyle = hair; g.beginPath(); g.moveTo(-92, -10); g.bezierCurveTo(-100, -100, -40, -140, 20, -130); g.bezierCurveTo(80, -124, 104, -80, 94, -20);
    g.bezierCurveTo(84, -70, 50, -96, 10, -92); g.bezierCurveTo(-20, -70, -50, -60, -70, -40); g.bezierCurveTo(-80, -20, -82, 10, -76, 40); g.closePath(); g.fill();
    g.strokeStyle = hairLight; g.lineWidth = 3; for (const k of [0, 1, 2]){ g.beginPath(); g.moveTo(-40 + k * 30, -120 + k * 4); g.quadraticCurveTo(-10 + k * 26, -100, -30 + k * 40, -78 - k * 2); g.stroke(); }
    g.strokeStyle = hairShade; g.lineWidth = 2; g.beginPath(); g.moveTo(8, -92); g.quadraticCurveTo(-30, -70, -66, -38); g.stroke();
    if (Fit) Fit.hat(g);
    g.restore();
  };

  // ---------- the player ----------
  // A scene is a list of shots. Each shot: {draw(g, t, shot), lines: [{who, text}], music}. Tap moves the text on, then the shot.
  let cur = null, next = 0; // next: the frame asked for; there is never more than one, or films one after another would each add a loop
  Sc.active = () => !!cur;
  Sc.play = function (canvas, shots, opts = {}){
    return new Promise(done => {
      const g = canvas.getContext('2d');
      cur = { shots, i: 0, line: 0, t0: performance.now(), lt0: performance.now(), done, canvas, g, opts, skip: opts.skip !== false };
      canvas.hidden = false; canvas.classList.add('on');
      const pr = shots[0].music; if (pr) M.play(pr);
      frame();
    });
  };
  function finish(){
    const c = cur; if (!c) return; cur = null;
    c.canvas.classList.remove('on'); c.canvas.hidden = true; c.done();
  }
  // a tap on the screen (CSS pixels): the skip button, else the next line or shot
  Sc.tapAt = function (cx, cy){
    const c = cur; if (!c) return false;
    const r = c.skipCss;
    if (c.skip && r && cx >= r.x && cx <= r.x + r.w && cy >= r.y - 10 && cy <= r.y + r.h + 10){ finish(); return true; }
    return Sc.next();
  };
  Sc.skip = function (){ if (cur) finish(); };
  Sc.next = function (){
    const c = cur; if (!c) return false;
    const shot = c.shots[c.i], lines = shot.lines || [], el = (performance.now() - c.lt0) / 1000, full = calm() ? 0 : lineLen(lines[c.line]) / 38;
    if (lines[c.line] && el < full){ c.lt0 -= full * 1000; return true; } // show the whole line first
    if (c.line < lines.length - 1){ c.line++; c.lt0 = performance.now(); M.sfx('tap'); return true; }
    c.i++; c.line = 0; c.t0 = c.lt0 = performance.now();
    if (c.i >= c.shots.length){ finish(); return true; }
    if (c.shots[c.i].music) M.play(c.shots[c.i].music);
    if (c.shots[c.i].sfx) M.sfx(c.shots[c.i].sfx);
    return true;
  };
  const lineLen = l => l ? l.text.length : 0;
  // Less movement (zoo/settings.js): a shot is a few still pictures that melt into each other, and its words come all at
  // once. The moments are after the flashes of growing up and hatching, and late enough for what walks in to have arrived.
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), bigger = () => root.ZooSettings ? root.ZooSettings.big() : 1;
  const STILLS = [0.6, 4.3, 9, 16], MELT = 0.7;
  const stillAt = t => { let v = STILLS[0]; for (const s of STILLS) if (t >= s - STILLS[0]) v = s; return v; };
  // Wide screens: the 960 x 540 stage, letterboxed, text inside it. Tall phones: the picture a little larger than the
  // width (the sides cropped), a dimmed copy behind it, and the text in a bigger box below the picture.
  function frame(){
    root.cancelAnimationFrame(next); const c = cur; if (!c) return;
    const g = c.g, cv = c.canvas, dpr = Math.min(2, root.devicePixelRatio || 1);
    const cw = cv.clientWidth || W, ch = cv.clientHeight || H;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)){ cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    const shot = c.shots[c.i], real = (performance.now() - c.t0) / 1000, still = calm(), t = still ? stillAt(real) : real, line = shot.lines && shot.lines[c.line], el = (performance.now() - c.lt0) / 1000;
    const tall = ch > cw * 1.15, big = bigger();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
    const paintAt = (k, ox, oy) => {
      g.setTransform(k, 0, 0, k, ox, oy);
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
      const Fit = shot.asWas && root.ZooThingsArt, on = Fit && Fit.worn(); if (Fit) Fit.wear(null); // the first night: the clothes of that night
      try { shot.draw(g, t, shot, c.line); } catch (e) { console.warn(e); }
      if (Fit) Fit.wear(on);
      if (t < 0.5 && !still){ g.fillStyle = 'rgba(0,0,0,' + (1 - t / 0.5) + ')'; g.fillRect(0, 0, W, H); }
      g.restore();
    };
    // the picture alone, on the whole canvas; the words go over it
    const k = tall ? cv.width / W * (shot.zoom || 1.45) : Math.min(cv.width / W, cv.height / H), boxH = 170 * big;
    const ox = (cv.width - W * k) / 2, oy = tall ? Math.max(60 * dpr, (cv.height - H * k - (boxH + 60) * dpr) * 0.42) : (cv.height - H * k) / 2;
    const picture = () => {
      if (tall){ // the backdrop, only where the picture will not cover it
        const kb = cv.height / H, top = Math.ceil(oy) + 1, end = Math.floor(oy + H * k) - 1; g.save(); g.beginPath(); g.rect(0, 0, cv.width, top); g.rect(0, end, cv.width, cv.height - end); g.clip();
        paintAt(kb, (cv.width - W * kb) / 2, 0);
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(10,6,20,0.62)'; g.fillRect(0, 0, cv.width, cv.height); g.restore(); }
      paintAt(k, ox, oy); g.setTransform(1, 0, 0, 1, 0, 0);
    };
    if (still) melt(c, [c.i, c.line, t, cv.width, cv.height].join(), picture); else { c.now = null; picture(); }
    if (!tall){
      g.setTransform(k, 0, 0, k, ox, oy);
      const bh = 100 * (1 + (big - 1) * 1.4); textBox(g, line, still ? 1e3 : el, still ? 0.2 : t, { x: 40, y: H - 18 - bh, w: W - 80, h: bh, f: big });
      skipButton(g, W - 108, 14, 1);
      c.skipCss = { x: (ox + (W - 108) * k) / dpr, y: (oy + 14 * k) / dpr, w: 92 * k / dpr, h: 34 * k / dpr };
    } else {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const top = (oy + H * k) / dpr + 18;
      textBox(g, line, still ? 1e3 : el, still ? 0.2 : t, { x: 14, y: Math.min(top, ch - boxH - 20), w: cw - 28, h: boxH, f: 0.82 * big });
      skipButton(g, cw - 104, 14, 1);
      c.skipCss = { x: cw - 104, y: 14, w: 92, h: 34 };
    }
    next = root.requestAnimationFrame(frame);
  }
  // still pictures: painted once each, then shown; a new one melts in over the last
  function melt(c, key, picture){
    const cv = c.canvas, g = c.g, now = performance.now();
    if (!c.now || c.key !== key){
      picture();
      const n = document.createElement('canvas'); n.width = cv.width; n.height = cv.height; n.getContext('2d').drawImage(cv, 0, 0);
      c.was = c.now; c.now = n; c.key = key; c.melt0 = now;
    }
    const v = c.was ? Math.min(1, (now - c.melt0) / 1000 / MELT) : 1;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (v < 1) g.drawImage(c.was, 0, 0, cv.width, cv.height); else c.was = null;
    g.globalAlpha = v; g.drawImage(c.now, 0, 0); g.globalAlpha = 1;
  }
  function skipButton(g, x, y){
    if (!cur || !cur.skip) return;
    g.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(g, x, y, 92, 34, 17); g.fill(); g.fillStyle = '#fff'; g.font = '600 16px Geist, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Skip \u25B8\u25B8', x + 46, y + 23);
  }
  function roundRect(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function textBox(g, line, el, t, b){
    if (!line) return;
    const n = Math.min(line.text.length, Math.floor(el * 38)), text = line.text.slice(0, n), f = b.f;
    const { x, y, w, h } = b;
    g.fillStyle = 'rgba(255,250,240,0.95)'; roundRect(g, x, y, w, h, 18 * f); g.fill();
    g.strokeStyle = '#e8a0b4'; g.lineWidth = 4 * f; roundRect(g, x + 4 * f, y + 4 * f, w - 8 * f, h - 8 * f, 14 * f); g.stroke();
    if (line.who){ g.font = '700 ' + Math.round(19 * f) + 'px Geist, system-ui, sans-serif'; const tw = g.measureText(line.who).width; g.fillStyle = '#ff7aa2'; roundRect(g, x + 22 * f, y - 16 * f, tw + 36 * f, 32 * f, 16 * f); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(line.who, x + 40 * f, y + 6 * f); }
    g.fillStyle = '#4a3540'; g.font = (line.big ? '600 ' + Math.round(30 * f) : '500 ' + Math.round(24 * f)) + 'px Geist, system-ui, sans-serif'; g.textAlign = 'left';
    wrap(g, text, x + 28 * f, y + (line.who ? 48 : 42) * f, w - 56 * f, (line.big ? 36 : 30) * f);
    if (n >= line.text.length && Math.sin(t * 6) > 0){ g.fillStyle = '#ff7aa2'; g.beginPath(); g.moveTo(x + w - 40 * f, y + h - 28 * f); g.lineTo(x + w - 26 * f, y + h - 28 * f); g.lineTo(x + w - 33 * f, y + h - 18 * f); g.fill(); }
  }
  function wrap(g, text, x, y, maxW, lh){
    const words = text.split(' '); let line = '', yy = y;
    for (const w of words){ const test = line ? line + ' ' + w : w; if (g.measureText(test).width > maxW && line){ g.fillText(line, x, yy); line = w; yy += lh; } else line = test; }
    if (line) g.fillText(line, x, yy);
  }

  // ---------- the opening ----------
  // The keeper, walking home in the rain, finds five baby animals under a bridge and decides to make them a home.
  Sc.opening = function (keeper, starters){
    const name = keeper || 'Hanan', at = (i, st) => A.animal(starters[i].genes, 0, st);
    const kid = t => A.keeper(Math.floor(t * 4) % 2 ? 'right' : 'right', 1 + Math.floor(t * 4) % 2);
    const nightSky = g => sky(g, ['#1b2340', '#2c3561', '#45457a']);
    const city = (g, t) => {
      g.fillStyle = '#20284a'; for (let i = 0; i < 18; i++){ const bw = 40 + (i * 37) % 50, bh = 80 + (i * 53) % 140, bx = i * 56 - 20; g.fillRect(bx, 330 - bh, bw, bh); g.fillStyle = 'rgba(255,214,120,0.55)'; for (let k = 0; k < 6; k++) if ((i * 7 + k * 3) % 5 < 2) g.fillRect(bx + 6 + (k % 3) * 12, 330 - bh + 12 + Math.floor(k / 3) * 22, 6, 9); g.fillStyle = '#20284a'; }
      g.fillStyle = '#2b3a5c'; g.fillRect(0, 330, W, 60); // the river
      g.fillStyle = 'rgba(255,214,120,0.18)'; for (let i = 0; i < 12; i++) g.fillRect((i * 83 + t * 8) % W, 340 + (i % 3) * 14, 30, 2);
    };
    const bridge = g => { g.fillStyle = '#3b3550'; g.beginPath(); g.moveTo(560, 260); g.lineTo(W, 240); g.lineTo(W, 420); g.lineTo(560, 420); g.closePath(); g.fill(); g.fillStyle = '#1e1a2c'; g.beginPath(); g.ellipse(780, 420, 170, 140, 0, Math.PI, 0); g.fill(); };
    const ground = g => { g.fillStyle = '#3f4a46'; g.fillRect(0, 390, W, H - 390); g.fillStyle = '#4a5752'; for (let i = 0; i < 30; i++) g.fillRect((i * 67) % W, 400 + (i * 29) % 120, 18, 3); };
    const box = (g, t, shiver) => {
      const bx = 480, by = 200;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(bx, by + 150, 260, 26, 0, 0, 7); g.fill();
      g.fillStyle = '#b07a48'; g.fillRect(bx - 230, by + 40, 460, 110); g.fillStyle = '#9a6a3e'; g.fillRect(bx - 230, by + 40, 460, 14);
      g.fillStyle = '#c48a55'; g.beginPath(); g.moveTo(bx - 230, by + 40); g.lineTo(bx - 280, by - 10); g.lineTo(bx - 180, by + 40); g.fill(); g.beginPath(); g.moveTo(bx + 230, by + 40); g.lineTo(bx + 290, by + 4); g.lineTo(bx + 190, by + 40); g.fill();
      for (let i = 0; i < 5; i++){ const j = shiver ? Math.sin(t * 40 + i * 2) * 2 : 0; sprite(g, at(i, Math.floor(t * 1.5 + i) % 3 === 2 ? 2 : 0), bx - 180 + i * 90 + j, by + 72 + Math.sin(t * 2 + i) * 2, 120); }
      g.fillStyle = '#b07a48'; g.fillRect(bx - 230, by + 92, 460, 58);
      // drips
      g.fillStyle = 'rgba(190,220,255,0.7)'; for (let i = 0; i < 6; i++){ const y = (t * 120 + i * 50) % 160; g.fillRect(bx - 200 + i * 80, by - 120 + y, 3, 8); }
    };
    return [
      { music: 'opening', draw(g, t){ nightSky(g); bokeh(g, t, ['#ffd27a', '#ff9fb5', '#9fc7ff']); city(g, t); bridge(g); ground(g); const x = -40 + t * 70; sprite(g, kid(t), Math.min(x, 520), 400, 96); rain(g, t, 160, 0.45); },
        lines: [{ text: 'It was the coldest, wettest night of the year.' }, { text: name + ' was walking home along the river, hood up, thinking about nothing much.' }] },
      { draw(g, t){ sky(g, ['#141a30', '#1e2340']); bokeh(g, t * 0.5, ['#ffd27a', '#9fc7ff']); g.fillStyle = '#1e1a2c'; g.fillRect(0, 0, W, 120); box(g, t, true); rain(g, t, 60, 0.25); },
        lines: [{ text: 'Then, from under the old bridge, came the tiniest sound.' }, { text: '...squeak.', big: true }] },
      { draw(g, t){ sky(g, ['#1b2340', '#33305c']); bokeh(g, t, ['#ffd27a', '#ff9fb5']); Sc.portrait(g, 300, 250, 1.05, 'sad', t); rain(g, t, 90, 0.3); for (let i = 0; i < 5; i++) sprite(g, at(i, 0), 640 + (i % 3) * 90, 250 + Math.floor(i / 3) * 110, 110); },
        lines: [{ who: name, text: 'Oh no. Oh no no no.' }, { who: name, text: 'Who left you all out here in the rain?' }] },
      ...[['otter', 'This one hadn\u2019t eaten in days.'], ['hippo', 'This one was so hungry it had tried to eat the box.'], ['monkey', 'This one had a little cough, and a little fever.'], ['duck', 'This one was covered head to feet in mud.'], ['bear', 'And this one was the loneliest of all. It just wanted a hug.']].map(([sp, text], n) => ({
        draw(g, t){ sky(g, ['#252a4a', '#3d3a6a']); bokeh(g, t, ['#ffd27a', '#ff9fb5', '#9fc7ff']); const i = starters.findIndex(a => a.sp === sp); const s = 260 + Math.sin(t * 2) * 4; g.fillStyle = 'rgba(255,240,220,0.12)'; g.beginPath(); g.arc(W / 2, 270, 170, 0, 7); g.fill(); sprite(g, at(i < 0 ? n : i, Math.floor(t * 2) % 5 === 4 ? 2 : 0), W / 2, 400, s); rain(g, t, 50, 0.2); },
        lines: [{ text }] })),
      { music: 'opening', draw(g, t){ sky(g, ['#2c3561', '#5a4a7a', '#8a6a8a']); bokeh(g, t, ['#ffd27a', '#ffb3c6']); Sc.portrait(g, 480, 250, 1.1, 'determined', t); rain(g, t, Math.max(0, 80 - t * 20), 0.25); },
        lines: [{ who: name, text: 'Okay. Okay. Don\u2019t worry, little ones.' }, { who: name, text: 'You\u2019re coming home with me.' }, { who: name, text: 'And not just you. Every little animal who needs help, anywhere...' }, { who: name, text: 'I\u2019m going to make a zoo. A real home, for all of you.', big: true }] },
      { draw(g, t){
          const up = Math.min(1, t / 6);
          sky(g, ['#ffb3a7', '#ffd6a5', '#fff1c1']);
          g.fillStyle = 'rgba(255,230,140,0.9)'; g.beginPath(); g.arc(W / 2, 330 - up * 140, 70, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,240,180,0.35)'; g.beginPath(); g.arc(W / 2, 330 - up * 140, 120 + Math.sin(t * 2) * 6, 0, 7); g.fill();
          hills(g, 330, '#9ed98c', 18, 0.5); hills(g, 380, '#7cc36a', 14, 2);
          // the little house on the hill
          g.save(); g.translate(640, 300); g.fillStyle = '#fbe7c6'; g.fillRect(0, 0, 90, 60); g.fillStyle = '#e36d6d'; g.beginPath(); g.moveTo(-12, 2); g.lineTo(45, -38); g.lineTo(102, 2); g.fill(); g.fillStyle = '#a8683f'; g.fillRect(36, 26, 18, 34); g.fillStyle = '#bfe7ff'; g.fillRect(10, 16, 16, 14); g.fillRect(64, 16, 16, 14); g.restore();
          for (let i = 0; i < 5; i++) sprite(g, at(i, 0), 220 + i * 130, 410 - Math.abs(Math.sin(t * 3 + i)) * 26, 100);
          sparkles(g, t, W / 2, 200, 40, 360);
          const k = Math.min(1, Math.max(0, (t - 1) / 1.2));
          g.save(); g.globalAlpha = k; g.translate(W / 2, 140); g.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k);
          g.textAlign = 'center'; g.font = '800 82px Geist, system-ui, sans-serif'; g.lineJoin = 'round';
          g.strokeStyle = '#8a3a5a'; g.lineWidth = 14; g.strokeText(name + '\u2019s Zoo', 0, 0);
          const tg = g.createLinearGradient(0, -60, 0, 10); tg.addColorStop(0, '#fff6d6'); tg.addColorStop(1, '#ffb3c6'); g.fillStyle = tg; g.fillText(name + '\u2019s Zoo', 0, 0);
          g.font = '600 26px Geist, system-ui, sans-serif'; g.fillStyle = '#8a3a5a'; g.fillText('a home for everyone', 0, 44);
          g.restore();
        }, sfx: 'sparkle', lines: [{ text: 'And that is how it began.' }] },
    ];
  };

  // ---------- growing up ----------
  Sc.grow = function (e){
    const from = A.animal(e.genes, e.stage - 1, 0), to = A.animal(e.genes, e.stage, 0), fw = whiteOf(from), tw = whiteOf(to);
    const who = e.name || 'Your baby';
    return [{ music: 'fanfare', draw(g, t){
      const bg = g.createRadialGradient(W / 2, 260, 20, W / 2, 260, 520); bg.addColorStop(0, '#5b3a7a'); bg.addColorStop(1, '#1b1630'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      sparkles(g, t, W / 2, 250, 50, 330, '#ffe9a8');
      const flip = t < 3.6 ? Math.floor(t * (2 + t * 2.2)) % 2 : 2;
      if (t < 0.8) sprite(g, from, W / 2, 400, 300);
      else if (flip < 2) sprite(g, flip ? tw : fw, W / 2, 400, 300);
      else { sprite(g, to, W / 2, 400, 300 + Math.max(0, 1 - (t - 3.6) * 3) * 30); if (t < 4.2){ g.fillStyle = 'rgba(255,255,255,' + (1 - (t - 3.6) / 0.6) + ')'; g.fillRect(0, 0, W, H); } }
    }, lines: [{ text: 'Huh? ' + who + ' is...' }, { text: who + ' is growing up!', big: true },
      { text: who + ' became a ' + e.to + '!' }, { text: e.stage === 1 ? 'It\u2019s going through a bit of a phase. Teens are moody: extra playtime helps.' : (e.genes.build && A && root.ZooLiving ? root.ZooLiving.BY_BUILD[e.genes.build].note + ' ' : '') + 'All grown up, and grown-ups can pair up in a love nest.' }] }];
  };

  // ---------- hatching ----------
  Sc.hatch = function (e){
    const baby = A.animal(e.genes, 0, 0), egg = A.egg(e.genes);
    return [{ music: 'fanfare', draw(g, t){
      sky(g, ['#ffe5ec', '#ffd6e0', '#fff1d6']); sparkles(g, t, W / 2, 250, 30, 320, '#ffffff');
      g.fillStyle = '#a36b3f'; g.beginPath(); g.ellipse(W / 2, 400, 200, 50, 0, 0, 7); g.fill(); g.fillStyle = '#c98a52'; g.beginPath(); g.ellipse(W / 2, 390, 180, 36, 0, 0, 7); g.fill();
      if (t < 3){ const wob = Math.sin(t * (6 + t * 6)) * (0.05 + t * 0.05); g.save(); g.translate(W / 2, 400); g.rotate(wob); g.imageSmoothingEnabled = false; g.drawImage(egg, -96, -200, 192, 192); g.restore();
        if (t > 1.6){ g.strokeStyle = '#5b4a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2 - 40, 280); g.lineTo(W / 2 - 15, 300); g.lineTo(W / 2 + 5, 280); g.lineTo(W / 2 + 30, 300); g.stroke(); } }
      else { sprite(g, baby, W / 2, 410, 260 + Math.max(0, 1 - (t - 3) * 3) * 40); if (t < 3.5){ g.fillStyle = 'rgba(255,255,255,' + (1 - (t - 3) / 0.5) + ')'; g.fillRect(0, 0, W, H); } }
    }, lines: [{ text: 'The egg in the nest is wobbling...' }, { text: 'Crack!', big: true }, { text: 'Say hello to a brand new baby: a ' + e.kind.toLowerCase() + '!' }, { text: 'Give it a name when you say hello.' }] }];
  };

  // ---------- a chapter done ----------
  Sc.arc = function (e, keeper){
    return [{ music: 'fanfare', draw(g, t){
      sky(g, ['#c9f2e7', '#fef6e4', '#ffe1ea']); sparkles(g, t, 700, 200, 30, 260, '#ffd166');
      hills(g, 420, '#9ed98c', 10, 1); Sc.portrait(g, 260, 260, 0.95, 'smile', t);
      g.textAlign = 'center'; g.fillStyle = '#8a3a5a'; g.font = '700 22px Geist, system-ui, sans-serif'; g.fillText('CHAPTER COMPLETE', 690, 150);
      g.font = '800 46px Geist, system-ui, sans-serif'; g.fillStyle = '#4a3540'; g.fillText(e.title, 690, 205);
    }, lines: [{ who: keeper, text: e.text }] }];
  };

  // ---------- goodbye ----------
  Sc.farewell = function (e){
    const img = A.animal(e.genes, e.stage || 0, 0);
    return [{ music: 'farewell', draw(g, t){
      sky(g, ['#3d3a6a', '#7a6a9a', '#e8b4bc']);
      const cols = ['#ff8fa3', '#ffd166', '#fff3b0', '#b9fbc0', '#8ecae6', '#c3b8ff'];
      g.save(); g.globalAlpha = Math.min(0.7, t / 3); g.lineWidth = 16; cols.forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(W / 2, 520, 360 - i * 16, Math.PI, 0); g.stroke(); }); g.restore();
      hills(g, 440, '#6a8f7a', 10, 1);
      sprite(g, img, W / 2, 380 - Math.min(120, t * 18), 200, Math.max(0.15, 1 - t / 10));
      sparkles(g, t, W / 2, 260 - t * 10, 18, 140, '#ffffff');
    }, lines: [{ text: e.name + ' has gone to the Rainbow Meadow.' }, { text: 'Animals there never get hungry, never get cold, and never forget who loved them.' }, { text: 'Look in on the others often. They need you.' }] }];
  };

  const firstNight = Sc.opening; Sc.opening = (...a) => firstNight(...a).map(shot => Object.assign(shot, { asWas: true }));

  Sc.W = W; Sc.H = H;
  Sc.kit = { grad, sky, sprite, rain, bokeh, sparkles, hills, roundRect, wrap }; // for the chapters in story-scenes.js, and for places-scenes.js
  root.ZooScenes = Sc;
})(typeof self !== 'undefined' ? self : this);
