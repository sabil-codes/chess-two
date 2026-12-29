// What keeps the picture quick on an older phone (zoo/game.js draws through this). Three things, none of which changes how it looks:
//  1. The still part of the place (the ground, the room, the paths) is kept at screen size and laid down in one piece for as
//     long as the camera rests. While it moves, everything is drawn afresh.
//  2. The dark of night is mixed into every colour and picture as it is drawn, instead of one more sheet over the whole
//     screen: ZooLayers.night(g, dark) gives a drawing context that does this by itself. Pictures drawn through it must be ones
//     that never change after they are made (all of ZooArt's, ZooKeeper's and ZooThings' are).
//  3. pace: when a device can't keep up all the same, the picture gets fewer dots, so it stays smooth.
(function (root){
  'use strict';
  const CR = root.ZooCrisp; // crisp
  const Y = {}, make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- night, mixed into the paint ----------
  const TINT = [0x74, 0x80, 0xc8]; // what moonlight leaves of white
  const STEPS = 32; // evening falls in this many steps, about one in three minutes: a new set of pictures for each
  Y.step = dark => Math.round(dark * STEPS) / STEPS;
  const nights = new Map(); // dark -> {m, colours, pictures}, the last few
  const plain = new WeakMap(); // a small picture's own dots, so the next step of the evening need not read them again
  const pen = make(1, 1).getContext('2d');
  function nightOf(dark){
    let n = nights.get(dark); if (n) return n;
    n = { m: TINT.map(c => 1 - dark + dark * c / 255), colours: new Map(), pictures: new WeakMap() };
    if (nights.size > 3) nights.delete(nights.keys().next().value);
    nights.set(dark, n); return n;
  }
  function colour(n, c){
    if (typeof c !== 'string') return c;
    let out = n.colours.get(c); if (out) return out;
    pen.fillStyle = '#000'; pen.fillStyle = c; const s = pen.fillStyle;
    if (s[0] === '#') out = 'rgb(' + [1, 3, 5].map((i, k) => Math.round(parseInt(s.slice(i, i + 2), 16) * n.m[k])).join() + ')';
    else { const v = s.slice(s.indexOf('(') + 1, -1).split(',').map(Number); out = 'rgba(' + v.slice(0, 3).map((x, k) => Math.round(x * n.m[k])).join() + ',' + v[3] + ')'; }
    if (n.colours.size > 1500) n.colours.clear();
    n.colours.set(c, out); return out;
  }
  function picture(n, img){
    let out = n.pictures.get(img); if (out) return out;
    const w = img.width, h = img.height;
    if (img.opaque){ out = make(w, h); const g = out.getContext('2d', { alpha: false }); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(' + n.m.map(m => Math.round(m * 255)).join() + ')'; g.fillRect(0, 0, w, h); return tell(n, img, out); } // a whole place: no dot of it is see-through
    let d = plain.get(img);
    if (!d){ d = img.getContext('2d').getImageData(0, 0, w, h).data; if (w * h <= 4096) plain.set(img, d); }
    out = make(w, h); const g = out.getContext('2d'), im = g.createImageData(w, h), o = im.data, [r, gr, b] = [0, 1, 2].map(k => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = i * n.m[k]; return t; });
    for (let i = 0; i < d.length; i += 4){ o[i] = r[d[i]]; o[i + 1] = gr[d[i + 1]]; o[i + 2] = b[d[i + 2]]; o[i + 3] = d[i + 3]; }
    g.putImageData(im, 0, 0); return tell(n, img, out);
  }
  function tell(n, img, out){ if (img.lw){ out.lw = img.lw; out.lh = img.lh; } n.pictures.set(img, out); return out; } // crisp: its size in units goes along
  // a context that hands everything on to the real one, darker
  function Night(g, n){ this.g = g; this.n = n; }
  const C = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
  if (C) for (const k of Object.getOwnPropertyNames(C)){
    if (k === 'constructor') continue;
    const d = Object.getOwnPropertyDescriptor(C, k);
    if (d.get) Object.defineProperty(Night.prototype, k, { get(){ return this.g[k]; }, set(v){ this.g[k] = this.n && (k === 'fillStyle' || k === 'strokeStyle') ? colour(this.n, v) : v; } });
    else if (typeof d.value === 'function') Night.prototype[k] = k === 'drawImage' ? function (img, ...a){ if (CR) img = CR.look(img); if (this.n) img = picture(this.n, img); CR ? CR.put(this.g, img, a) : this.g.drawImage(img, ...a); } : function (...a){ return this.g[k](...a); };
  }
  // by day too (zoo/crisp.js): pictures are drawn by their size in units, and old blocky ones smoothed
  Y.night = (g, dark) => g instanceof Night ? g : new Night(g, dark > 0 ? nightOf(dark) : null);

  // ---------- the still part, kept ----------
  let kept = null, keptKey = '', lastKey = '';
  // paints `f(context)` onto g: afresh the first time a key is seen, from the kept copy after that. f must cover every dot.
  Y.still = function (g, key, f){
    const { width, height } = g.canvas; key = width + 'x' + height + '|' + key;
    if (key !== keptKey){
      if (key !== lastKey){ lastKey = key; return f(g); } // the camera is moving, or something has just changed
      if (!kept) kept = make(1, 1).getContext('2d', { alpha: false }); if (kept.canvas.width !== width || kept.canvas.height !== height){ kept.canvas.width = width; kept.canvas.height = height; }
      kept.setTransform(1, 0, 0, 1, 0, 0); kept.globalAlpha = 1; kept.imageSmoothingEnabled = false; f(kept); keptKey = key;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(kept.canvas, 0, 0);
  };
  Y.forget = () => { keptKey = lastKey = ''; if (kept) kept.canvas.width = kept.canvas.height = 1; };

  // ---------- made ahead ----------
  // Pictures of the places next door, made one at a time while nothing else is going on, so that a door opens at once. quiet: nothing
  // moves that a hitch would spoil. jobs(): the list, asked for when the last one is done and `key` has changed. A slow picture is
  // followed by a long rest: at most a twentieth of the time goes into this.
  let todo = [], todoKey = null, rest = 0;
  Y.idle = function (quiet, key, jobs){
    const t = root.performance.now(); if (!quiet){ rest = Math.max(rest, t + 700); return; } if (t < rest) return;
    if (!todo.length){ if (key === todoKey) return; todoKey = key; todo = jobs(); rest = t + 100; return; }
    try { todo.shift()(); } catch (e) { todo = []; } const ms = root.performance.now() - t; rest = t + ms + Math.min(4000, ms * 20);
  };

  // ---------- keeping up ----------
  // Called with the time between two frames. Two bad seconds in a row (under 45 frames a second), and most (3) dots to a CSS
  // pixel become 2: under half the work, on a screen so fine that it is hard to see. It stays that way until the page is opened again.
  Y.most = 3; let sum = 0, n = 0, bad = 0;
  Y.pace = function (ms){
    if (Y.most < 3 || (root.devicePixelRatio || 1) <= 2 || ms > 250) return false; // over a quarter of a second is a pause, not a slow phone
    sum += ms; n++; if (sum < 1000) return false;
    bad = sum / n > 22 ? bad + 1 : 0; sum = n = 0;
    if (bad < 2) return false;
    Y.most = 2; return true;
  };
  root.ZooLayers = Y;
})(typeof self !== 'undefined' ? self : this);
