// site/clip-video.js: turns a clip's plan (site/clip.js) into a vertical video on this device. It draws every frame with
// the site's own 3D board (board3d.js) and the two players' boxing match (arena3d.js when it is there, else avatar3d.js),
// adds the captions and the site's address, mixes the sound, and encodes the lot. Nothing is sent anywhere.
// Loaded the first time a clip is made (site/clip-ui.js). window.SquarelessClipVideo:
//
//   make(job, {progress(0..1), signal}) -> Promise<{blob, type, ext, kind: 'video'|'picture', way, note}>
//     job: {tape, list, game, me, names: {w, b}, looks: {w, b}, kit, kitDef, theme, rad, small, site, sound, music, phone,
//           ac: a sound context opened by the tap, for browsers that must record in real time}
//   ways(caps, sound)  the order in which to try the ways of making the file, from what the browser can do (see capabilities)
;(function(root){
  'use strict';
  const FPS = 30, RATE = 48000, FONT = '"Geist",system-ui,-apple-system,"Segoe UI",sans-serif';
  const GL = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  const GFONT = '"Segoe UI Symbol","Apple Symbols","DejaVu Sans","Noto Sans Symbols 2",serif';
  const BASE = (function(){ try { const s = document.currentScript && document.currentScript.src; if (s) return s.replace(/clip-video\.js(\?.*)?$/, ''); } catch (e) {} return '/'; })();
  const url = f => { const u = BASE + f; return root.C2V && BASE.endsWith(location.host + '/') ? root.C2V('/' + f) : u; }; // C2V: the versioned address, when the server gives one
  const C = () => root.SquarelessClip, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = k => C().smooth(k);
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const aborted = s => { if (s && s.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' }); };
  const loads = {};
  function script(f){ return loads[f] || (loads[f] = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = url(f); s.onload = ok; s.onerror = () => { delete loads[f]; bad(new Error('could not load ' + f)); }; document.head.appendChild(s); })); }
  const need = (name, f) => root[name] ? Promise.resolve() : script(f);
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const within = (p, ms) => Promise.race([p, wait(ms)]);

  // ================= what this browser can make =================
  const H264 = small => small ? ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f', 'avc1.42001f'] : ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028'];
  const RECORD = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  async function capabilities(W, H){
    const c = { h264: null, aac: false, opus: false, record: null };
    if (root.VideoEncoder && root.VideoFrame) for (const codec of H264(W * H <= 1280 * 720)){
      const cfg = { codec, width: W, height: H, bitrate: W * H * 7, framerate: FPS, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported){ c.h264 = cfg; break; } } catch (e) {}
    }
    if (root.AudioEncoder && root.AudioData) for (const [k, codec] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]){
      try { if ((await AudioEncoder.isConfigSupported({ codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 128000 })).supported) c[k] = true; } catch (e) {}
    }
    if (root.MediaRecorder && MediaRecorder.isTypeSupported && document.createElement('canvas').captureStream) c.record = RECORD.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || null;
    return c;
  }
  // Best first. An MP4 with H.264 and AAC opens everywhere, so every way to one comes before the rest.
  function ways(c, sound){
    const out = [], mp4 = !!c.record && /mp4/.test(c.record);
    if (c.h264 && (!sound || c.aac)) out.push('mp4');                       // our own MP4, made as fast as the device can
    if (sound && mp4) out.push('record');                                   // Safari before 26: record it in real time
    if (sound && c.h264 && c.opus && !c.aac) out.push('mp4-opus');          // Firefox, Chrome on Linux: no AAC encoder
    if (!sound && mp4) out.push('record');
    if (c.record && !mp4) out.push('record');                               // WebM: older Chrome
    if (sound && c.h264) out.push('mp4-silent');
    out.push('picture');
    return out;
  }
  const NOTE = { 'mp4-opus': 'Some apps may play this one without sound. That\u2019s this browser\u2019s sound format.', 'mp4-silent': 'This browser can\u2019t add sound to a video, so the clip is silent.',
    webm: 'This browser makes WebM videos, which iPhones and some apps can\u2019t open.', picture: 'This browser can\u2019t make videos, so here\u2019s a picture of the moment.' };

  // ================= the picture =================
  function rounded(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function fit(x, text, weight, size, max){ // the font size at which the text fits, never smaller than half
    let s = size; do { x.font = weight + ' ' + s + 'px ' + FONT; if (x.measureText(text).width <= max) break; s *= .94; } while (s > size * .5); return s; }
  function clip(x, text, max){ if (x.measureText(text).width <= max) return text; let t = [...text]; while (t.length > 1 && x.measureText(t.join('') + '\u2026').width > max) t.pop(); return t.join('') + '\u2026'; }

  async function scene(job, W, H){
    const K = C(), P = K.plan(job.tape, job.list, { me: job.me, game: job.game, fight: 1.8 }), out = canvasOf(W, H), x = out.getContext('2d', { alpha: false }), S = W / 720;
    const them = job.me === 'w' ? 'b' : 'w';
    try { await within(document.fonts.load('700 40px "Geist"'), 1500); } catch (e) {}
    if (!root.C2LITE) try { await need('THREE', 'vendor/three.min.js'); await need('ChessTwoBoard3D', 'board3d.js'); } catch (e) {}
    let view = null; const T = root.THREE;
    if (T && root.ChessTwoBoard3D && root.ChessTwoBoard3D.clips) try { view = root.ChessTwoBoard3D.create(document.createElement('div'), { size: { width: W, height: H }, surface: 1024 }); } catch (e) { view = null; }
    let ring = null; try { ring = await fighters(job, P, W, H); } catch (e) { ring = null; }
    if (!ring){ // nobody to box: go straight from the blow to the end card
      const i = P.shots.findIndex(s => s.kind === 'fight'); if (i >= 0){ const d = P.shots[i].dur, at = P.shots[i].from; P.shots.splice(i, 1); P.shots[i].from -= d; P.dur -= d;
        P.cues = P.cues.filter(c => c.t < at - .2 || c.t >= at + d).map(c => c.t >= at + d ? Object.assign({}, c, { t: c.t - d }) : c); }
    }
    let icon = null; try { icon = new Image(); icon.src = url('icons/icon-192.png'); await within(icon.decode ? icon.decode() : new Promise(ok => { icon.onload = ok; icon.onerror = ok; }), 1500); if (!icon.naturalWidth) icon = null; } catch (e) { icon = null; }

    let objs = null, here = null, cur = null, lastU = 0, still = null;
    const themeOf = job.theme || { felt: '#3a5675', felt2: '#1d2b40', b3: null }, rad = job.rad || (() => .342);

    function board(f, dt){
      const s = f.shot, m = s.m, now = K.at(job.tape, f.t);
      if (cur !== s){ objs = now; cur = s; dt = 0; here = objs.filter(p => p.alive); } else now.forEach((p, i) => Object.assign(objs[i], p));
      const fl = s.cam.fl, by = m.by >= 0 ? objs[m.by] : null, target = objs[m.i], before = f.k < s.hit, shake = before ? 0 : Math.max(0, .07 - (f.k - s.hit) * .1) * (m.kind === 'capture' ? 1 : 1.4);
      if (!view) return flat(f, objs, by, target, before);
      const g = view.surfaceCtx, U = view.surface.width / 8, px = q => (fl ? 8 - q : q) * U;
      g.clearRect(0, 0, 8 * U, 8 * U);
      if (by){ // the line it flew along, drawn as it goes, and the ring where it lands
        const a = clamp((f.k - s.lead * .5) / .3, 0, 1); g.lineCap = 'round'; g.globalAlpha = .85 * a;
        const gr = g.createLinearGradient(px(m.sx), px(m.sy), px(by.x), px(by.y)); gr.addColorStop(0, 'rgba(241,201,106,0)'); gr.addColorStop(1, '#f1c96a'); g.strokeStyle = gr; g.lineWidth = U * .16; g.beginPath(); g.moveTo(px(m.sx), px(m.sy)); g.lineTo(px(by.x), px(by.y)); g.stroke();
        if (!before && m.kind === 'mate' && m.kx !== undefined){ g.strokeStyle = '#ff4a35'; g.lineWidth = U * .12; g.beginPath(); g.moveTo(px(m.x), px(m.y)); g.lineTo(px(m.kx), px(m.ky)); g.stroke(); }
        g.globalAlpha = 1;
        if (!before){ const r = (f.k - s.hit) * 2.2; if (r < 1.6){ g.strokeStyle = 'rgba(255,214,140,' + (1 - r / 1.6) + ')'; g.lineWidth = U * .1; g.beginPath(); g.arc(px(m.x), px(m.y), U * (.4 + r), 0, 7); g.stroke(); } }
      }
      view.render({ pieces: here, flip: fl, sel: null, hover: null, rad, look: () => ({ dim: 1, ready: 0, cd: -1 }), dt, cam: f.cam, shake, kit: job.kit || '', kitDef: job.kitDef || null, board3d: themeOf.b3 || null,
        aim: null, caps: before && f.k > s.lead * .3 && target.alive && m.kind !== 'mate' ? [target] : null, checks: m.kind === 'mate' && !before ? [target] : null });
      x.drawImage(view.canvas, 0, 0, W, H);
    }
    // no WebGL: the flat board, turned so the piece flies up the picture
    function flat(f, ps, by, target, before){
      const c = f.cam, m = f.shot.m, fl = f.shot.cam.fl, hx = c.look[0] - c.pos[0], hz = c.look[2] - c.pos[2], a = Math.atan2(hx, -hz), z = W / 5.4 * clamp(7 / Math.max(3, Math.hypot(hx, hz) + c.pos[1] * .5), .72, 1.35), cs = Math.cos(-a), sn = Math.sin(-a);
      const at = (px, py) => { const wx = (fl ? 8 - px : px) - 4 - c.look[0], wz = (fl ? 8 - py : py) - 4 - c.look[2]; return [W / 2 + (wx * cs - wz * sn) * z, H * .52 + (wx * sn + wz * cs) * z]; };
      x.fillStyle = '#0a1110'; x.fillRect(0, 0, W, H);
      const q = [[0, 0], [8, 0], [8, 8], [0, 8]].map(p => at(p[0], p[1])), g = x.createRadialGradient(W / 2, H * .5, W * .1, W / 2, H * .5, H * .6); g.addColorStop(0, themeOf.felt); g.addColorStop(1, themeOf.felt2);
      x.beginPath(); q.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = g; x.fill(); x.strokeStyle = '#d4a640'; x.lineWidth = 6 * S; x.stroke();
      x.fillStyle = 'rgba(240,236,220,.16)'; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++){ const p = at(i, j); x.beginPath(); x.arc(p[0], p[1], 3 * S, 0, 7); x.fill(); }
      if (by){ const p = at(m.sx, m.sy), e = at(by.x, by.y); x.strokeStyle = 'rgba(241,201,106,.6)'; x.lineWidth = z * .12; x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]); x.stroke(); }
      if (!before){ const p = at(m.x, m.y), r = (f.k - f.shot.hit) * 2; if (r < 1.5){ x.strokeStyle = 'rgba(255,120,80,' + (1 - r / 1.5) + ')'; x.lineWidth = z * .09; x.beginPath(); x.arc(p[0], p[1], z * (.4 + r), 0, 7); x.stroke(); } }
      const KL = root.ChessTwoKits, kit = job.kit && KL && KL.kitMap[job.kit];
      ps.map(p => [p, at(p.x, p.y)]).sort((a, b) => a[1][1] - b[1][1]).forEach(([p, w]) => {
        if (!p.alive) return; const r = rad(p) * z * (1 + .3 * p.h), X = w[0], Y = w[1] - p.h * z * .6;
        if (kit) try { KL.drawKitPiece(x, p, X, Y, r, job.kit, {}); return; } catch (e) {}
        const wh = p.side === 'w'; x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(w[0], w[1] + r * .3, r, r * .8, 0, 0, 7); x.fill();
        const gr = x.createRadialGradient(X - r * .35, Y - r * .4, r * .1, X, Y, r); gr.addColorStop(0, wh ? '#fff' : '#4a4038'); gr.addColorStop(1, wh ? '#d9d1bb' : '#1c1814'); x.fillStyle = gr; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill();
        x.strokeStyle = p === target ? '#e0533d' : '#d4a640'; x.lineWidth = (p === target ? 5 : 2) * S; x.stroke();
        x.fillStyle = wh ? '#2a2521' : '#f2eee2'; x.font = r * 1.35 + 'px ' + GFONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(GL[p.type] + '\uFE0E', X, Y + r * .06);
      });
    }

    // ---- words on top. Kept out of the bottom fifth and the right edge, where phones' apps put their own buttons ----
    function plate(side, X, w, right){
      const n = job.names[side] || '', h = 58 * S, Y = H * .085; x.save(); rounded(x, X, Y, w, h, h / 2); x.fillStyle = 'rgba(8,14,18,.72)'; x.fill(); x.strokeStyle = side === job.me ? 'rgba(241,201,106,.8)' : 'rgba(255,255,255,.22)'; x.lineWidth = 2 * S; x.stroke();
      const cx = right ? X + w - h / 2 : X + h / 2; x.beginPath(); x.arc(cx, Y + h / 2, h * .28, 0, 7); x.fillStyle = side === 'w' ? '#f2eee2' : '#2a2521'; x.fill(); x.strokeStyle = '#d4a640'; x.lineWidth = 3 * S; x.stroke();
      const max = w - h * 1.35; fit(x, n, 700, 27 * S, max); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = right ? 'right' : 'left'; x.fillText(clip(x, n, max), right ? X + w - h * .95 : X + h * .95, Y + h / 2 + 1 * S); x.restore();
    }
    function words(u, f){
      const top = x.createLinearGradient(0, 0, 0, H * .2); top.addColorStop(0, 'rgba(4,8,10,.75)'); top.addColorStop(1, 'rgba(4,8,10,0)'); x.fillStyle = top; x.fillRect(0, 0, W, H * .2);
      const low = x.createLinearGradient(0, H * .6, 0, H); low.addColorStop(0, 'rgba(4,8,10,0)'); low.addColorStop(1, 'rgba(4,8,10,.8)'); x.fillStyle = low; x.fillRect(0, H * .6, W, H * .4);
      const m = 34 * S, gap = 62 * S, w = (W - 2 * m - gap) / 2; plate(job.me, m, w, false); plate(them, m + w + gap, w, true);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + 24 * S + 'px ' + FONT; x.fillStyle = '#f1c96a'; x.fillText('VS', W / 2, H * .085 + 30 * S);
      for (const c of P.captions) if (u >= c.from && u < c.to + (f.shot.kind === 'fight' ? f.shot.dur : 0)){
        const k = clamp((u - c.from) / .16, 0, 1), sc = 1.7 - .7 * smooth(k), size = fit(x, c.text.toUpperCase(), 700, (c.big ? 84 : 66) * S, W * .86);
        x.save(); x.translate(W / 2, H * .7); x.rotate(-.035); x.scale(sc, sc); x.globalAlpha = k; x.font = '700 ' + size + 'px ' + FONT; x.lineJoin = 'round'; x.lineWidth = size * .2; x.strokeStyle = 'rgba(8,10,14,.92)'; x.strokeText(c.text.toUpperCase(), 0, 0);
        const g = x.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#fff3cf'); g.addColorStop(1, '#f1b93a'); x.fillStyle = g; x.fillText(c.text.toUpperCase(), 0, 0); x.restore();
      }
      x.font = '700 ' + 30 * S + 'px ' + FONT; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.92)'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 8 * S; x.fillText(job.site, W / 2, H * .785); x.shadowBlur = 0;
      small(); }
    function small(){ if (!job.small) return; x.font = '500 ' + 18 * S + 'px ' + FONT; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.62)'; const w = W * .86, line = []; let l = ''; for (const t of String(job.small).split(' ')){ if (l && x.measureText(l + ' ' + t).width > w){ line.push(l); l = t; } else l = l ? l + ' ' + t : t; } line.push(l); line.slice(0, 3).forEach((t, i) => x.fillText(t, W / 2, H * .82 + i * 23 * S)); }
    function endCard(k, f){
      if (!still){ still = canvasOf(W >> 3, H >> 3); still.getContext('2d').drawImage(out, 0, 0, W >> 3, H >> 3); } // the last picture, soft and dark
      x.imageSmoothingEnabled = true; x.drawImage(still, 0, 0, W, H); x.fillStyle = 'rgba(7,12,14,' + (.55 + .27 * smooth(k / .3)) + ')'; x.fillRect(0, 0, W, H);
      const a = smooth(k / .25), up = (1 - a) * 40 * S; x.save(); x.globalAlpha = a; x.translate(0, up); x.textAlign = 'center'; x.textBaseline = 'middle';
      const win = job.game && P.winner && P.winner !== 'draw' ? job.names[P.winner] : null;
      if (win){ const t = win + (win === 'You' ? ' win' : ' wins'); const s = fit(x, t, 700, 50 * S, W * .84); x.font = '700 ' + s + 'px ' + FONT; x.fillStyle = '#fff'; x.fillText(clip(x, t, W * .84), W / 2, H * .25); }
      if (icon){ const s = 150 * S; x.save(); rounded(x, W / 2 - s / 2, H * .315, s, s, 32 * S); x.clip(); x.drawImage(icon, W / 2 - s / 2, H * .315, s, s); x.restore(); }
      x.fillStyle = '#f7efdc'; let s = fit(x, 'Squareless Chess', 700, 76 * S, W * .86); x.font = '700 ' + s + 'px ' + FONT; x.fillText('Squareless Chess', W / 2, H * .49);
      x.fillStyle = 'rgba(255,255,255,.78)'; x.font = '500 ' + 32 * S + 'px ' + FONT; x.fillText('Chess without squares', W / 2, H * .54);
      const t = job.site, pulse = 1 + .025 * Math.sin(k * 7); x.translate(W / 2, H * .625); x.scale(pulse, pulse); s = fit(x, t, 700, 42 * S, W * .72); x.font = '700 ' + s + 'px ' + FONT; const w = x.measureText(t).width + 70 * S, h = 92 * S; rounded(x, -w / 2, -h / 2, w, h, h / 2);
      const g = x.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#f8d989'); g.addColorStop(1, '#c4952b'); x.fillStyle = g; x.fill(); x.fillStyle = '#1b1408'; x.fillText(t, 0, 2 * S); x.restore(); small();
    }

    function draw(u){
      const f = K.frame(P, clamp(u, 0, P.dur - 1e-3), job.tape), dt = clamp(u - lastU, 0, .1); lastU = u; const s = f.shot;
      if (s.kind === 'end') return endCard(f.k, f);
      if (s.kind === 'board') board(f, dt); else ring.draw(x, f.k, dt, s);
      const since = f.k - s.hit; if (since >= 0 && since < .09){ x.fillStyle = 'rgba(255,248,230,' + .55 * (1 - since / .09) + ')'; x.fillRect(0, 0, W, H); } // the blow's flash
      if (s.kind === 'fight' && f.k < .09){ x.fillStyle = 'rgba(255,255,255,' + .5 * (1 - f.k / .09) + ')'; x.fillRect(0, 0, W, H); } // the cut to the ring
      words(u, f);
    }
    const best = () => { const s = P.shots.filter(q => q.kind === 'board').pop(); return s.from + s.hit + .28; }; // the picture that tells the story
    return { canvas: out, plan: P, draw, best, three: !!view, fight: ring && ring.how, dispose(){ if (view) try { view.dispose(); } catch (e) {} if (ring) try { ring.dispose(); } catch (e) {} } };
  }

  // ================= the two players =================
  async function fighters(job, P, W, H){
    const shot = P.shots.find(s => s.kind === 'fight'); if (root.C2LITE || !shot || !job.looks || !job.looks.w || !job.looks.b) return null;
    await need('ChessTwoAvatars', 'avatars.js'); await need('ChessTwoAvatar3D', 'avatar3d.js');
    const T = root.THREE, A = root.ChessTwoAvatars, A3 = root.ChessTwoAvatar3D, them = job.me === 'w' ? 'b' : 'w'; if (!T) return null;
    const look = s => { const l = job.looks[s]; return l.username ? A.specFor(l.username) : l; }; // only a name: that player's own generated look
    const av = { near: A3.build(T, look(job.me), A), far: A3.build(T, look(them), A) };
    await within(Promise.all([av.near.whenReady, av.far.whenReady]), 9000);
    const lose = shot.by === 'near' ? 'far' : 'near', free = () => { for (const k in av) try { av[k].dispose(); } catch (e) {} };
    const box = av.near.ready && av.far.ready ? await arena(T, av, W, H, job).catch(() => null) : null;
    if (box) return { how: 'arena', dispose(){ box.dispose(); free(); }, sent: 0, draw(x, k, dt, s){
      if (this.sent < 1){ this.sent = 1; box.fight.event('launch', { by: s.by, eta: s.hit, power: s.power }); }
      if (this.sent < 2 && k >= s.hit - .15){ this.sent = 2; /* their fist needs about this long to arrive */ if (s.ko) box.fight.event('over', { winner: s.by }); else box.fight.event('capture', { by: s.by, power: s.power, streak: 1 }); }
      box.arena.render(W, H, Math.min(.05, dt)); x.drawImage(box.canvas, 0, 0, W, H); } };
    const stage = A3.createStage(T, { now: true }) || A3.pictureStage(); if (!stage || !stage.drawBattle){ free(); return null; }
    if (stage.picture){ stage.drawBattle(canvasOf(90, 160).getContext('2d'), 90, 160, { near: { av: av.near }, far: { av: av.far } }); await wait(900); } // its pictures load when first drawn
    const has = (n, or) => A3.POSES.indexOf(n) >= 0 ? n : or, dpr = stage.renderer ? stage.renderer.domElement && Math.min(2, root.devicePixelRatio || 1) : 1, sc = Math.max(1, dpr), t0 = 3;
    const win = has(shot.ko ? 'win' : 'flex', 'cheer'), sad = has(shot.ko ? 'lose' : 'facepalm', 'think');
    return { how: 'stage', dispose(){ try { stage.dispose(); if (stage.renderer) stage.renderer.forceContextLoss(); } catch (e) {} free(); }, draw(x, k, dt, s){
      // squared up, a straight arm at the blow (these players have no punch of their own), then one celebrates and one does not
      const after = k - s.hit, jab = after > -.2 && after < .3, side = n => ({ av: av[n], name: n === s.by && jab ? has('point', 'stance') : after < 0 ? 'stance' : n === s.by ? win : sad, t: n === s.by && jab ? after + .3 : after < 0 ? 1 : after + (n === s.by ? -.2 : .12), time: t0 + k + (n === 'far' ? 1.3 : 0) });
      const top = Math.round(H * .11); x.fillStyle = '#0a0f1a'; x.fillRect(0, 0, W, H); // room for the names above their heads
      x.save(); x.translate(0, top); x.scale(sc, sc); try { stage.drawBattle(x, W / sc, (H - top) / sc, { [s.by]: side(s.by), [lose]: side(lose), kick: after < 0 ? 0 : Math.max(0, 1 - after * 2.2) }); } finally { x.restore(); } } };
  }
  // the boxing ring (site/arena3d.js, fight3d.js, motion3d.js), when this version of the site has it
  async function arena(T, av, W, H, job){
    const A3 = root.ChessTwoAvatar3D, pack = A3.loadMotion ? await within(A3.loadMotion(), 9000) : null; // brings the ring's files too
    if (!pack || !root.ChessTwoArena3D || !root.ChessTwoFight3D || !root.ChessTwoMotion3D) return null;
    const canvas = canvasOf(W, H), renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    const stop = () => { try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} };
    try {
      let lit = null; renderer.setPixelRatio(1); renderer.setSize(W, H, false);
      const a = root.ChessTwoArena3D.createArena(T, renderer, { fight: root.ChessTwoFight3D, motion: root.ChessTwoMotion3D, pack, quality: job.phone ? 1 : 3, env: sc => { lit = A3.roomEnv(T, renderer, sc); } }); await within(lit, 3000);
      if (!a.setSide('near', av.near) || !a.setSide('far', av.far)){ a.dispose(); stop(); return null; }
      a.fight.event('start', {}); for (let i = 0; i < 70; i++) a.step(1 / 30); // they are already squared up when we cut to them
      return { arena: a, fight: a.fight, canvas, dispose(){ try { a.dispose(); } catch (e) {} stop(); } };
    } catch (e) { stop(); throw e; }
  }

  // ================= the sound =================
  async function sound(job, P){
    const O = root.OfflineAudioContext || root.webkitOfflineAudioContext; if (!O) return null;
    const c = new O(2, Math.ceil(P.dur * RATE), RATE), out = c.createDynamicsCompressor(), end = c.createGain(); out.connect(end); end.connect(c.destination); // the compressor keeps the blows from clipping
    end.gain.setValueAtTime(1, Math.max(0, P.dur - .35)); end.gain.linearRampToValueAtTime(0, P.dur);
    const load = async f => { try { const r = await fetch(url(f)); if (!r.ok) return null; const ab = await r.arrayBuffer(); return await new Promise((ok, bad) => { const p = c.decodeAudioData(ab, ok, bad); if (p && p.then) p.then(ok, bad); }); } catch (e) { return null; } };
    const names = [...new Set(P.cues.map(q => q.name))], buf = {}; const music = job.music ? load(job.music) : null;
    await Promise.all(names.map(async n => { buf[n] = await load('sounds/' + n + '.' + ((root.SquarelessSounds || {})[n] || 'mp3')); }));
    for (const q of P.cues){ const t = Math.max(0, q.t);
      if (buf[q.name]){ const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[q.name]; g.gain.value = clamp(q.k, .1, 1.4); s.connect(g); g.connect(out); s.start(t); } else beep(c, out, q, t); }
    const b = music && await music;
    if (b){ const s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(); s.buffer = b; s.loop = b.duration < P.dur + 1; lp.type = 'lowpass'; lp.frequency.setValueAtTime(16000, 0); g.gain.setValueAtTime(.34, 0);
      // the music sinks under water while the blow plays slowly, and comes back with it
      for (const h of P.shots) if (h.kind === 'board'){ const a = h.from + h.fly, z = h.from + h.hit; lp.frequency.setValueAtTime(16000, a); lp.frequency.exponentialRampToValueAtTime(500, a + .12); lp.frequency.setValueAtTime(500, Math.max(a + .13, z)); lp.frequency.exponentialRampToValueAtTime(16000, Math.max(a + .13, z) + .25); }
      s.connect(lp); lp.connect(g); g.connect(out); s.start(0); }
    return c.startRendering ? await new Promise((ok, bad) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); if (p && p.then) p.then(ok, bad); }) : null;
  }
  function beep(c, out, q, t){ // the recordings are missing: a soft low tone or two
    return; // (Dec 23) no synthetic tones in clips any more: a sound without a recording stays silent
    const tone = (a, b, d, type, v, at) => { const o = c.createOscillator(), g = c.createGain(), T = t + (at || 0); o.type = type; o.frequency.setValueAtTime(a, T); o.frequency.exponentialRampToValueAtTime(b, T + d); g.gain.setValueAtTime(v * q.k, T); g.gain.exponentialRampToValueAtTime(.001, T + d); o.connect(g); g.connect(out); o.start(T); o.stop(T + d + .02); };
    if (q.name === 'whoosh' || q.name === 'dash') tone(150, 130, .22, 'sine', .06); else if (q.name === 'capture' || q.name === 'hit' || q.name === 'checkmate'){ tone(120, 50, .3, 'sine', .35); } else [147, 220, 294].forEach((f, i) => tone(f, f, .5, 'sine', .1, i * .1));
  }

  // ================= the file =================
  async function encode(S, audio, caps, codec, o){ // our own MP4, frame by frame, as fast as the device goes
    await need('SquarelessMP4', 'mp4.js');
    const W = S.canvas.width, H = S.canvas.height, n = Math.round(S.plan.dur * FPS), V = [], A = []; let avcC = null, cfgA = null, bad = null;
    const bytes = d => new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
    const take = list => ch => { const data = new Uint8Array(ch.byteLength); ch.copyTo(data); list.push({ data, ts: ch.timestamp, dur: ch.duration || 0, key: ch.type === 'key' }); };
    const tv = take(V), ta = take(A), ve = new VideoEncoder({ output: (ch, meta) => { const d = meta && meta.decoderConfig && meta.decoderConfig.description; if (d) avcC = bytes(d); tv(ch); }, error: e => { bad = e; } });
    let ae = null;
    try {
      ve.configure(caps.h264); let breath = performance.now();
      for (let i = 0; i < n; i++){
        aborted(o.signal); if (bad) throw bad;
        S.draw(i / FPS); const f = new VideoFrame(S.canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
        if (o.progress) o.progress((i + 1) / n * .95);
        while (ve.encodeQueueSize > 4 && !bad) await wait(4);
        if (performance.now() - breath > 24){ await wait(0); breath = performance.now(); } // let the page answer a tap
      }
      await ve.flush(); if (bad) throw bad;
      if (audio && codec){
        ae = new AudioEncoder({ output: (ch, meta) => { const d = meta && meta.decoderConfig && meta.decoderConfig.description; if (d) cfgA = bytes(d); ta(ch); }, error: e => { bad = e; } });
        ae.configure({ codec: codec === 'aac' ? 'mp4a.40.2' : 'opus', sampleRate: RATE, numberOfChannels: 2, bitrate: 128000 });
        const L = audio.getChannelData(0), R = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0), step = 9600;
        for (let i = 0; i < L.length; i += step){ const m = Math.min(step, L.length - i), d = new Float32Array(m * 2); d.set(L.subarray(i, i + m), 0); d.set(R.subarray(i, i + m), m);
          const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / RATE), data: d }); ae.encode(a); a.close(); }
        await ae.flush(); if (bad) throw bad;
      }
    } finally { for (const e of [ve, ae]) try { if (e && e.state !== 'closed') e.close(); } catch (x) {} }
    if (!V.length || !avcC) throw new Error('the encoder made nothing');
    const file = root.SquarelessMP4.mux({ video: { width: W, height: H, avcC, chunks: V }, audio: A.length ? { codec, rate: RATE, channels: 2, config: cfgA, chunks: A } : null });
    return new Blob([file], { type: 'video/mp4' });
  }
  async function record(S, audio, type, o, ready){ // the browser's recorder: the clip plays once in real time while it records
    if (document.hidden) throw new Error('hidden');
    S.draw(0); const stream = S.canvas.captureStream(FPS), parts = []; let ac = null, src = null, rec;
    try {
      if (audio){ ac = ready || new (root.AudioContext || root.webkitAudioContext)(); if (ac.state !== 'running') await within(ac.resume(), 800); if (ac.state !== 'running') throw new Error('no sound yet'); const d = ac.createMediaStreamDestination(); src = ac.createBufferSource(); src.buffer = audio; src.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7e6, audioBitsPerSecond: 128000 }); rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      const done = new Promise((ok, bad) => { rec.onstop = ok; rec.onerror = e => bad(e.error || new Error('recorder')); });
      rec.start(); if (src) src.start(); const t0 = performance.now(), dur = S.plan.dur;
      await Promise.race([done, (async () => { for (;;){ aborted(o.signal); if (document.hidden) throw new Error('hidden'); const u = (performance.now() - t0) / 1000; if (u >= dur) break; S.draw(u); if (o.progress) o.progress(u / dur * .97); await new Promise(ok => requestAnimationFrame(ok)); } })()]);
      if (rec.state !== 'inactive') rec.stop(); await done;
    } finally { try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {} stream.getTracks().forEach(t => t.stop()); if (ac && !ready) try { ac.close(); } catch (e) {} }
    const b = new Blob(parts, { type: type.split(';')[0] }); if (!b.size) throw new Error('the recorder made nothing'); return b;
  }
  const still = S => { const u = S.best(); for (let t = Math.max(0, u - .6); t < u; t += 1 / FPS) S.draw(t); S.draw(u); return new Promise((ok, bad) => S.canvas.toBlob(b => b ? ok(b) : bad(new Error('no picture')), 'image/jpeg', .92)); };

  async function make(job, o){
    o = o || {}; await need('SquarelessClip', 'clip.js');
    const big = !job.phone, W = big ? 1080 : 720, H = big ? 1920 : 1280; let caps = await capabilities(W, H), w = W, h = H;
    if (big && !caps.h264){ const c2 = await capabilities(720, 1280); if (c2.h264 || caps.record){ caps = c2; w = 720; h = 1280; } } // no big encoder, or recording in real time: the lighter size
    if (caps.record && (!caps.h264 || (job.sound && !caps.aac && /mp4/.test(caps.record)))){ if (w !== 720) caps = await capabilities(720, 1280); w = 720; h = 1280; }
    let S = null, audio; const tried = [];
    try {
      for (const way of ways(caps, !!job.sound)){
        aborted(o.signal); if (S){ S.dispose(); S = null; } S = await scene(job, w, h); aborted(o.signal); // a fresh scene each time: the effects have a past
        if (audio === undefined) audio = job.sound ? await sound(job, S.plan).catch(() => null) : null;
        try {
          const done = (blob, kind, ext, note) => { if (o.progress) o.progress(1); return { blob, type: blob.type, ext, kind, way, note: note || '', dur: S.plan.dur, fight: S.fight, three: S.three, tried }; };
          if (way === 'mp4') return done(await encode(S, audio, caps, audio ? 'aac' : null, o), 'video', 'mp4');
          if (way === 'mp4-opus') return done(await encode(S, audio, caps, audio ? 'opus' : null, o), 'video', 'mp4', audio ? NOTE['mp4-opus'] : '');
          if (way === 'mp4-silent') return done(await encode(S, null, caps, null, o), 'video', 'mp4', NOTE['mp4-silent']);
          if (way === 'record'){ const webm = !/mp4/.test(caps.record); return done(await record(S, audio, caps.record, o, job.ac), 'video', webm ? 'webm' : 'mp4', webm ? NOTE.webm : ''); }
          return done(await still(S), 'picture', 'jpg', NOTE.picture);
        } catch (e) { if (e && e.name === 'AbortError') throw e; tried.push(way + ': ' + (e && e.message)); }
      }
      throw new Error('This clip couldn\u2019t be made here.');
    } finally { if (S) S.dispose(); }
  }
  root.SquarelessClipVideo = { make, ways, capabilities, scene, sound, FPS, RATE };
})(typeof window !== 'undefined' ? window : globalThis);
