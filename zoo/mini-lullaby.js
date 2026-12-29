// Starlight lullaby: three babies who will not sleep, and a tune. Stars fall down three strings in time with the melody; tap a string
// as its star meets the ring, hold the long ones until their tail is through. How exact she is, is what the points are for; every star
// that is missed wakes them a little, and when the lamp is full of light they are all wide awake and the round is over. Each level has
// a tune of its own from the zoo's own music, with more of its notes to play and less time to see them coming.
// The stars follow ZooMusic.beats(name), note for note, and ZooMusic.clock(). Without a tune the player's own taps play the little
// melody below, so the game works either way, and with the sound off too. If she is always a little early or late, it leans that way.
(function (root){
  'use strict';
  const Mi = root.ZooMini; if (!Mi) return;
  const { px, disc, put, spr, keep, words } = Mi.kit, M = root.ZooMusic;
  const OWN = [['E4', 1], ['G4', 1], ['C5', 2], ['B4', 1], ['A4', 1], ['G4', 2], ['F4', 1], ['A4', 1], ['G4', 2], ['E4', 1], ['D4', 1], ['C4', 2], ['D4', 1], ['F4', 1], ['A4', 2], ['G4', 1], ['E4', 1], ['G4', 2], ['F4', 1], ['D4', 1], ['E4', 2], ['D4', 1], ['B3', 1], ['C4', 3]];
  const GAP = 0.62, NEED = 16; // closest two notes of the plain chart, in seconds; stars in a picture in the sky
  // the times and names of the notes to tap, and how long until the tune comes round again
  function chart(piece, beats){
    const out = []; let end = 0;
    if (beats && beats.length > 0 && Array.isArray(beats.tune)){ for (const b of beats.tune) out.push({ t: b.t, n: b.note }); end = beats.length + (beats.gap || 0); }
    else if (piece && piece.bpm > 0 && Array.isArray(piece.parts) && piece.parts.every(p => p && typeof p.mel === 'string' && Array.isArray(p.chords))){
      const eighth = 30 / piece.bpm;
      for (const p of piece.parts){ p.mel.replace(/\|/g, ' ').trim().split(/\s+/).forEach((n, i) => { if (/^[A-G][#b]?\d$/.test(n)) out.push({ t: end + i * eighth, n }); }); end += p.chords.length * 8 * eighth; }
      end += 4; // ZooMusic takes a breath of four seconds between rounds
    }
    if (out.length < 6){ out.length = 0; end = 0; for (const [n, d] of OWN){ out.push({ t: end, n }); end += d * 0.8; } end += 0.8; }
    const thin = []; for (const o of out) if (!thin.length || o.t - thin[thin.length - 1].t >= GAP) thin.push(o);
    return { notes: thin, period: end };
  }
  Mi.lullabyChart = chart; // for tests
  // which tune a level has, calm ones first, and what it is called on the card
  const SONGS = [['mini-lullaby', 'The zoo\u2019s own lullaby'], ['house', 'Home, with the kettle on'], ['night', 'The yard at night'], ['mini-medicine', 'The clinic waltz'], ['beach', 'The beach, late'], ['holiday-valentine', 'A card in the post'], ['yard', 'Morning in the yard'], ['snow', 'First snow'], ['forest', 'The forest path'], ['mini-bath', 'Bubbles'], ['holiday-winter', 'The winter lights'], ['ch7', 'The vet\u2019s visit'], ['mini-hide', 'Tiptoe'], ['holiday-spring', 'Baby week'], ['ch9', 'Three eggs'], ['mini-dinner', 'Supper shuffle'], ['holiday-autumn', 'The harvest'], ['ch12', 'Open day'], ['holiday-summer', 'The fifth of July'], ['mini-fetch', 'Go get it']];
  const songOf = level => { const l = SONGS.filter(q => !M || !M.PIECES || M.PIECES[q[0]]); return l.length ? l[(level - 1) % l.length] : SONGS[0]; };
  const plan = level => { const l = Math.min(level, 60); return { gap: Math.max(0.17, 0.84 - l * 0.034), rate: Math.min(3.8, 0.75 + l * 0.075), hold: l >= 3, two: l < 8 ? 0 : Math.min(0.4, (l - 7) * 0.025), lead: Math.max(0.95, 2.1 - l * 0.05), cost: Math.min(0.15, 0.085 + l * 0.002), look: level % 4 === 1 ? '' : level % 4 === 2 ? 'clouds' : level % 4 === 3 ? 'lights' : 'snow', veil: l >= 5 && level % 4 === 2 }; };
  // the stars of a level: [{t, lane, n, long, gold}]. A string to the right when the tune goes up, to the left when it goes down
  function stars_(level, rng, beats){
    const P = plan(level), out = [], src = []; let period = 0, beat = 0.6;
    if (beats && beats.length > 0 && Array.isArray(beats.tune) && beats.tune.length > 5){ for (const b of beats.tune) src.push({ t: b.t, n: b.note, d: b.dur || 0 }); period = beats.length + (beats.gap || 0); beat = beats.beat > 0.1 && beats.beat < 3 ? beats.beat : 0.6; } else { const c = chart(null); for (const q of c.notes) src.push({ t: q.t, n: q.n, d: 0 }); period = c.period; }
    const semi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return m ? { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + m[3] * 12 : 60; }, want = 58 + Math.min(20, level), end = Math.min(want, period * Math.ceil(want / period)); let lane = 1, was = null, free = 1.2;
    for (let r = 0; r * period < end; r++) for (let i = 0; i < src.length; i++){
      const q = src[i], t = r * period + q.t, next = i + 1 < src.length ? r * period + src[i + 1].t : (r + 1) * period + src[0].t; if (t > end) break; const p = semi(q.n);
      const add = (at, n, o = {}) => { if (at < free) return null; const s = Object.assign({ t: at, n, lane, long: 0, gold: false }, o); out.push(s); free = at + P.gap; return s; };
      if (t >= free){ if (was != null) lane = p === was ? lane : p > was ? (lane === 2 ? 1 : lane + 1) : lane === 0 ? 1 : lane - 1; was = p; const s = add(t, q.n), room = next - t; if (s && P.hold && room > beat * 1.6 && room > 0.9 && rng() < 0.75){ s.long = Math.min(room - Math.max(0.35, P.gap * 0.7), beat * 3); if (s.long < 0.45) s.long = 0; else free = t + s.long + Math.max(0.3, P.gap * 0.7); } else if (s && P.two && rng() < P.two){ out.push({ t, n: q.n, lane: (lane + 1 + Math.floor(rng() * 2)) % 3, long: 0, gold: false, pair: true }); } }
    }
    // a tune has only so many notes: taps on the beat between them, then on the half beat and the quarter, until there are enough
    const near = at => out.some(o => at > o.t - P.gap && at < o.t + (o.long ? o.long + Math.max(0.28, P.gap * 0.7) : P.gap));
    for (const [step, from] of [[1, 2], [0.5, 6], [0.25, 18]]){ if (level < from) break; const at = []; for (let r = 0; r * period < end; r++) for (let m = 0; m * beat * step < period - 0.3; m++){ const t = r * period + m * beat * step; if (t > 1.5 && t < end - 0.4) at.push(t); } while (at.length && out.length < P.rate * end){ const t = at.splice(Math.floor(rng() * at.length), 1)[0]; if (!near(t)) out.push({ t, n: '', lane: -1, long: 0, gold: false, soft: true }); } }
    out.sort((a, b) => a.t - b.t); out.forEach((o, i) => { if (o.lane < 0){ const l = out[i - 1], q = out[i + 1], free = [0, 1, 2].filter(k => !(l && l.lane === k && o.t - l.t < 0.45) && !(q && q.lane === k && q.t - o.t < 0.45)); o.lane = (free.length ? free : [0, 1, 2])[Math.floor(rng() * (free.length || 3))]; o.n = l ? l.n : 'C4'; } });
    for (let i = 12; i < out.length; i += 16 + Math.floor(rng() * 8)) if (!out[i].long && !out[i].pair) out[i].gold = true; return { stars: out, period, end: end + 1.2, beat };
  }
  Mi.lullabyStars = stars_; Mi.lullabyPlan = plan; Mi.lullabySong = songOf;
  const CORD = ['#ffb3c6', '#ffe07a', '#9fd8f5'];
  // the pictures in the sky, from the little puzzles' own drawings: sixteen places round the edge, and the picture that fades in
  const SKY = { bunny: 'a bunny', heart: 'a heart', fish: 'a fish', bear: 'a bear', boat: 'a little boat', butterfly: 'a butterfly', cat: 'a cat', teapot: 'a teapot', whale: 'a whale', cupcake: 'a cupcake' };
  const drawing = id => keep('skypic:' + id, () => {
    const n = 48, d = root.ZooPuzPics.paint({ t: id, s: 5, m: 0, x: 0, y: 0, z: 1 }, n), c = document.createElement('canvas'), g = c.getContext('2d'), edge = []; c.width = c.height = n; c.lw = c.lh = 24;
    // the picture itself, without loose sparks round it
    const piece = new Array(n * n).fill(0), size = [0]; for (let i = 0; i < n * n; i++) if (d[i] && !piece[i]){ const q = [i], id = size.length; piece[i] = id; for (const a of q) for (const b of [a % n ? a - 1 : -1, a % n < n - 1 ? a + 1 : -1, a - n, a + n]) if (d[b] && !piece[b]){ piece[b] = id; q.push(b); } size.push(q.length); } const main = size.indexOf(Math.max(...size));
    d.forEach((v, i) => { if (!v || piece[i] !== main) return; const x = i % n, y = Math.floor(i / n); g.fillStyle = v; g.fillRect(x, y, 1, 1); if (!d[i - 1] || !d[i + 1] || !d[i - n] || !d[i + n] || !x || x === n - 1) edge.push([x / n, y / n]); });
    const pts = [edge.reduce((a, b) => (b[1] < a[1] ? b : a))]; while (pts.length < NEED){ let best = null, far = -1; for (const e of edge){ const q = Math.min(...pts.map(o => Math.hypot(o[0] - e[0], o[1] - e[1]))); if (q > far){ far = q; best = e; } } pts.push(best); }
    return { c, pts: pts.sort((a, b) => Math.atan2(a[1] - 0.5, a[0] - 0.5) - Math.atan2(b[1] - 0.5, b[0] - 0.5)) };
  });
  // the basket, seen from the front; its rim is at the second unit from the top
  const crib_ = s => { const w = 15 * s, h = 9 * s; return spr('crib:' + s, w * 2 + 4, h + 4, g => { g.translate(w + 2, 2); for (let j = 0; j < h; j += 0.5){ const q = w - j * 0.35; px(g, '#6b4426', -q - 0.5, j, q * 2 + 1, 0.5); px(g, '#b98556', -q, j, q * 2, 0.5); } for (let j = 2; j < h - 1; j += 4) for (let q = -w + 3; q < w - 4; q += 6){ const o = (j >> 2) % 2; px(g, o ? '#d9a873' : '#9c6b42', q + o * 3, j, 3, 2); px(g, o ? '#efc896' : '#b98556', q + o * 3, j, 3, 0.5); } px(g, '#6b4426', -w - 1.5, -1.5, w * 2 + 3, 4); px(g, '#e3b682', -w - 1, -1, w * 2 + 2, 1.5); px(g, '#c08f5e', -w - 1, 0.5, w * 2 + 2, 1.5); }); };
  const glowStar = (key, c, r) => spr('sky:' + key, r * 4 + 1, r * 4 + 1, g => { const m = r * 2; g.globalAlpha = 0.22; disc(g, c, m + 0.25, m + 0.25, r * 1.7); g.globalAlpha = 1; for (let i = 0; i < r * 4; i++){ const k = i / 2, w = Math.max(0.5, (r - Math.abs(k - r)) * 0.5); px(g, c, m - w / 2 + 0.25, m - r + k, w, 0.5); px(g, c, m - r + k, m - w / 2 + 0.25, 0.5, w); } px(g, '#ffffff', m - 0.75, m - 0.75, 2, 2); });
  function make(api){
    const { pet, level } = api, P = plan(level), name = songOf(level)[0], tuneOf = M && M.beats ? M.beats(name) : null, song = stars_(level, api.course, tuneOf), list = song.stars, total = list.length;
    const mates = api.others().sort((a, b) => a.stage - b.stage).slice(0, 2), crib = [mates[0] || pet, pet, mates[1] || pet], solo = !mates.length, names = Object.keys(SKY), what = names[(level - 1) % names.length];
    let back = null, W = 0, H = 0, wide = false, s = 1.5, floor = 0, line = 0, lw = 50, lx = 0, top = 0, begun = performance.now() / 1000 + 0.15, heard = -1, at0 = 0, awake = 0.3, combo = 0, best = 0, score = 0, pts = 0, done = 0, held = [null, null, null], down = [null, null, null], flash = [0, 0, 0], doze = [0.3, 0.3, 0.3], sky = { x: 0, y: 0, w: 0 }, flakes = [], errs = [], verdict = null, ended = false, whole = 0, cloud = 0, zz = 0, perfects = 0, first = true;
    const clock = () => performance.now() / 1000 - begun, lag = () => Mi.lag || 0, laneX = i => lx + (i + 0.5) * lw;
    // keep in step with the tune as it is heard. With the sound asleep its clock stands still, and the stars go on alone
    function listen(){ const m = M.clock && M.clock(); if (!m || m.name !== name) return; const now = m.t + m.round * song.period, off = now - clock(); if (heard >= 0 && now > heard && now - heard < 1) begun -= Math.abs(off) > 0.2 ? off : off * 0.1; heard = now; }
    const place = i => { const p = drawing(what).pts[i]; return [sky.x + p[0] * sky.w, sky.y + p[1] * sky.w]; };
    function resize(){
      W = api.W; H = api.H; top = api.top; const tall = H - top; wide = W > H * 1.1; lw = wide ? Math.min(62, W / 6) : W / 3 - 1; lx = Math.round((W - lw * 3) / 2); s = Math.max(1, Math.min(2, Math.floor(Math.min(lw / 30, tall / 95) * 2) / 2)); floor = H - Math.max(9, Math.round(tall * 0.03)); line = Math.round(floor - 25 * s - 24);
      sky.w = wide ? Math.min(lx - 26, tall * 0.62) : Math.min(W * 0.62, (line - top) * 0.6); sky.x = wide ? Math.round((lx - sky.w) / 2) : (W - sky.w) / 2; sky.y = top + (wide ? 18 : 24);
      back = api.layer(g => {
        const r = root.ZooSim.rng(level), C = ['#1b2049', '#222a59', '#2a3266', '#333c73', '#3d4681', '#49538e']; C.forEach((c, i) => { const y = Math.round(floor * i / 6); px(g, c, 0, y, W, Math.ceil(floor / 6) + 1); if (i) for (let a = 0; a < W; a += 1){ px(g, C[i - 1], a, y, 0.5, 0.5); px(g, C[i - 1], a + 0.5, y + 0.5, 0.5, 0.5); if (a % 2) px(g, C[i - 1], a, y + 1.5, 0.5, 0.5); } });
        for (let i = 0; i < W * H / 500; i++){ g.globalAlpha = 0.2 + r() * 0.45; const z = r() < 0.12 ? 1 : 0.5; px(g, i % 5 ? '#ffffff' : '#ffe9c0', r() * W, r() * floor * 0.86, z, z); } g.globalAlpha = 1;
        for (let i = 0; i < W; i += 0.5){ const a = floor - 26 * s - Math.sin((i + 30) / 38) * 9, b = floor - 16 * s - Math.sin(i / 27) * 6; px(g, '#4a5a86', i, a - 0.5, 0.5, 1); px(g, '#2c3a5e', i, a, 0.5, H); px(g, '#3a4a72', i, b - 0.5, 0.5, 1); px(g, '#26324f', i, b, 0.5, H); }
        for (let i = 6; i < W; i += 23){ const y = floor - 26 * s - Math.sin((i + 30) / 38) * 9, h = 9 + (i * 7) % 7; px(g, '#1f2a49', i - 0.5, y - 1, 1.5, 4); for (let j = 0; j < h; j += 0.5){ const w = (j / h) * 6 * (0.7 + ((j * 2) % 6) / 14); px(g, '#22304f', i - w / 2, y - h - 1 + j, w + 0.5, 0.5); } if (P.look === 'snow') for (let j = 0; j < h; j += 3) px(g, '#c9d6f0', i - j / h * 2.4, y - h - 1 + j, j / h * 4 + 0.5, 0.5); }
        px(g, '#574a72', 0, floor - 5, W, H); for (let x = 0; x < W; x += 18){ px(g, '#4c4066', x, floor - 5, 1, H); px(g, '#625482', x + 1, floor - 5, 0.5, H); } px(g, '#7a6a99', 0, floor - 5, W, 1);
        for (let i = 0; i < 3; i++){ g.globalAlpha = 0.13; px(g, CORD[i], lx + i * lw + 2, top, lw - 4, line - top + 8); g.globalAlpha = 0.5; px(g, CORD[i], laneX(i) - 0.5, top, 1, line - top); g.globalAlpha = 1; }
      });
    }
    const yOf = t => { const k = 1 - (t - clock() - lag()) / P.lead; return top - 8 + (line - top + 8) * k; };
    function judge(kind, i, x){ const v = { perfect: ['Perfect', 100, 1, -0.026, '#fff3b0'], good: ['Good', 60, 0.7, -0.016, '#c8ffe6'], ok: ['Okay', 30, 0.4, -0.004, '#c8d8ff'], miss: ['Missed', 0, 0, P.cost * (api.ease ? 0.7 : 1), '#ffb0b0'] }[kind]; done++; pts += v[2]; if (kind === 'miss'){ combo = 0; api.miss(); doze[i] = Math.max(0, doze[i] - 0.3); if (awake > 0.6) api.sfx('nope', 0.6); } else { combo++; if (kind === 'perfect') perfects++; best = Math.max(best, combo); api.keep(best); score += v[1] * Math.min(4, 1 + Math.floor(combo / 10)); doze[i] = Math.min(1, doze[i] + 0.06); flash[i] = 1; } awake = Math.max(0, Math.min(1, awake + v[3])); verdict = { text: v[0], t: 0, c: v[4], x: laneX(i), combo }; if (combo && combo % 25 === 0){ api.say(combo + ' in a row!', W / 2, line - 60, { c: '#c2476f', size: 13 }); api.burst(W / 2, line - 40, 'spark', 14); } if (awake >= 1 && !api.gentle) stop(false); }
    function hit(i){
      if (ended || api.over) return; const c = clock() + lag(); let b = null; for (const o of list) if (!o.done && o.lane === i && Math.abs(o.t - c) < 0.17 && (!b || Math.abs(o.t - c) < Math.abs(b.t - c))) b = o;
      if (!b){ flash[i] = Math.max(flash[i], 0.35); if (list.some(o => !o.done && Math.abs(o.t - c) < 0.5)) awake = Math.min(0.98, awake + 0.008); return; }
      b.done = true; const e = c - b.t, a = Math.abs(e); errs.push(e); if (errs.length > 14) errs.shift(); if (errs.length > 9 && errs.length % 5 === 0){ const m = errs.slice().sort((x, y) => x - y)[errs.length >> 1]; if (Math.abs(m) > 0.022) Mi.lag = Math.max(-0.14, Math.min(0.14, lag() - m * 0.5)); }
      if (M.note) M.note(b.n, b.long ? 1.1 : 0.7, b.soft ? 0.05 : 0.09); else api.sfx('tap'); const y = line; api.pop(laneX(i), y, [CORD[i], '#ffffff', '#fff3c4'], b.gold ? 22 : 8, b.gold ? 90 : 55); if (b.gold){ score += 300; api.say('A wish! +300', laneX(i), line - 30, { c: '#c2476f' }); api.sfx('coin'); }
      judge(a < 0.055 ? 'perfect' : a < 0.1 ? 'good' : 'ok', i); if (b.long){ held[i] = b; b.from = c; }
    }
    function letGo(i, full){ const o = held[i]; if (!o) return; held[i] = null; const q = full ? 1 : Math.max(0, Math.min(1, (clock() + lag() - o.t) / o.long)); o.over = true; score += Math.round(120 * q); if (q > 0.86){ api.pop(laneX(i), line, [CORD[i], '#ffffff'], 10, 60); doze[i] = Math.min(1, doze[i] + 0.12); awake = Math.max(0, awake - 0.02); } else { combo = Math.floor(combo / 2); verdict = { text: 'Let go', t: 0, c: '#ffd0a8', x: laneX(i), combo }; } }
    function stop(won){ if (ended) return; ended = true; const acc = total ? pts / total : 0; if (won){ whole = 0.01; if (best === total) score += 1000; api.hint('Look, ' + SKY[what] + ' in the stars!'); } api.finish({ won, stars: acc >= 0.9 ? 3 : acc >= 0.74 ? 2 : 1, score, line: won ? (best === total ? 'Not one star missed!' : 'Sweet dreams') : 'Wide awake!', tip: 'Listen more than you look: the stars land on the notes. ' + Math.round(100 * pts / Math.max(1, done)) + '% so far.' }); }
    const laneAt = x => Math.max(0, Math.min(2, Math.floor((x - lx) / lw))), KEY = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ' ': 1, ArrowRight: 2, a: 0, s: 1, d: 2, j: 0, k: 1, l: 2, f: 1 };
    let mine = null;
    return {
      resize, keys: 'asdfjkl', taps: () => !held.some(Boolean), look: () => ({ total, done, acc: Math.round(100 * pts / Math.max(1, done)), left: Math.round(100 * pts / Math.max(1, done)) + '% of ' + total }),
      restart(){ begun = performance.now() / 1000 + 0.15 - 0; heard = -1; for (const o of list) if (!o.done && o.t < clock() + 0.2) o.done = true; },
      aid(){ if (ended) return null; const i = held.findIndex(Boolean); if (i >= 0) return [laneX(i), line, true]; const c = clock() + lag(); if (mine && !mine.done) mine = null; const o = list.find(q => { if (q.done) return false; if (q.j == null) q.j = (Mi.sloppy || 0) * (Math.random() * 2 - 1); return Math.abs(q.t + q.j - c) < 0.02; }); return o ? [laneX(o.lane), line, !!o.long] : null; },
      down(x, y, id){ const i = laneAt(x); down[i] = id; hit(i); }, up(x, y, id){ const i = down.indexOf(id); if (i >= 0){ down[i] = null; letGo(i); } },
      key(c, again){ if (again || KEY[c] == null) return; down[KEY[c]] = c; hit(KEY[c]); }, keyUp(c){ const i = KEY[c]; if (i != null && down[i] === c){ down[i] = null; letGo(i); } },
      update(dt){
        listen(); const c = clock() + lag(); for (let i = 0; i < 3; i++) flash[i] = Math.max(0, flash[i] - dt * 4); if (verdict){ verdict.t += dt; if (verdict.t > 0.6) verdict = null; } if (whole) whole = Math.min(1, whole + dt * 0.8);
        if (first){ first = false; api.hint(songOf(level)[1]); }
        if (ended) return; for (let i = 0; i < 3; i++) if (held[i] && c > held[i].t + held[i].long) letGo(i, true);
        for (const o of list) if (!o.done && o.t < c - 0.17){ o.done = true; o.lost = true; judge('miss', o.lane); if (ended) return; }
        api.progress(done / total); if (awake < 0.2) { zz -= dt; if (zz <= 0){ zz = 1.4; const i = Math.floor(Math.random() * 3); api.burst(laneX(i) + 8, floor - 26 * s, 'zzz', 1); } }
        if (P.look === 'snow' && !api.calm && flakes.length < 60 && Math.random() < 0.35) flakes.push({ x: Math.random() * W, y: top - 6, v: 9 + Math.random() * 12, p: Math.random() * 6, z: Math.random() < 0.3 ? 1.5 : 1 }); for (const f of flakes){ f.y += f.v * dt; f.x += Math.sin(api.t * 1.2 + f.p) * 5 * dt; } flakes = flakes.filter(f => f.y < floor - 4); cloud += dt;
        if (done >= total && !held.some(Boolean) || clock() > song.end + 3) stop(true);
      },
      draw(g){
        const t = api.t, c = clock() + lag(), big = Math.min(1.2, api.big); api.lay(g, back);
        if (P.look === 'lights') for (let i = 0; i < W; i += 2){ const a = top + 26 + Math.sin(i / 31 + t * 0.25) * 12 + Math.sin(i / 13 - t * 0.17) * 5, h = 30 + Math.sin(i / 19 + t * 0.4) * 14; g.globalAlpha = 0.12; px(g, '#7cf0c0', i, a, 2, h); g.globalAlpha = 0.09; px(g, '#b79cff', i, a - 12, 2, h * 0.6); g.globalAlpha = 1; }
        const lit = Math.floor(done / total * NEED * (done ? Math.min(1, pts / done + 0.15) : 0)); if (whole || wide){ if (whole){ g.globalAlpha = whole * 0.85; put(g, drawing(what).c, sky.x + sky.w / 2, sky.y + sky.w / 2, sky.w); } g.globalAlpha = 1; } for (let i = 0; i < NEED; i++){ const [x, y] = place(i); if (i < lit || whole && !(!ended)) put(g, glowStar(whole ? 'b' : 'a', whole ? '#fff6c9' : '#ffe9a8', whole ? 4 : 2.5), x, y); else { g.globalAlpha = 0.25; px(g, '#cfd8ff', x - 0.5, y - 0.5, 1, 1); g.globalAlpha = 1; } }
        for (const f of flakes) px(g, '#ffffff', f.x, f.y, f.z, f.z);
        // the strings light up when they are played
        for (let i = 0; i < 3; i++){ if (flash[i] > 0 || held[i]){ g.globalAlpha = 0.28 * Math.max(flash[i], held[i] ? 0.8 : 0); px(g, CORD[i], lx + i * lw + 2, top, lw - 4, line - top + 8); g.globalAlpha = 1; } const X = laneX(i), R = 11 + flash[i] * 3, pulse = 1 - ((c / song.beat) % 1 + 1) % 1; g.globalAlpha = 0.25 + pulse * 0.2; disc(g, CORD[i], X, line, R + 3); g.globalAlpha = 1; for (let j = 0; j < 40; j++){ const a = j / 40 * 6.283; px(g, held[i] || down[i] != null ? '#ffffff' : CORD[i], X + Math.cos(a) * R - 0.75, line + Math.sin(a) * R - 0.75, 1.5, 1.5); } disc(g, '#2a3266', X, line, R - 2.5); }
        if (!api.over) for (const o of list){
          if (o.t > c + P.lead + (0.2)) break; if (o.over || o.done && !(o === held[o.lane]) && !o.lost) continue; const X = laneX(o.lane), y = o === held[o.lane] ? line : yOf(o.t); if (y > H + 20) continue; const late = o.lost;
          if (o.long && !late){ const y1 = Math.max(top - 6, yOf(o.t + o.long)); g.globalAlpha = 0.8; px(g, CORD[o.lane], X - 3.5, y1, 7, Math.max(0, y - y1)); g.globalAlpha = 1; px(g, '#ffffff', X - 1, y1, 2, Math.max(0, y - y1)); disc(g, CORD[o.lane], X, y1, 4); }
          g.globalAlpha = late ? Math.max(0, 0.5 - (c - o.t)) : 1; if (o.gold){ g.globalAlpha *= 0.5; disc(g, '#fff3b0', X, y, 13); g.globalAlpha = 1; } put(g, o.long ? 'long' : 'star', X, y, o.gold ? 24 : o.soft ? 16 : 21); if (!late && !api.calm) for (let i = 1; i < 4; i++){ g.globalAlpha = 0.45 - i * 0.11; px(g, CORD[o.lane], X - 1, y - 10 - i * 6, 2, 2); } g.globalAlpha = 1;
        }
        if (P.veil && !api.calm){ const y = top + (line - top) * 0.42; for (let i = 0; i < 9; i++){ const x = ((i * 37 + cloud * 7) % (W + 70)) - 35; g.globalAlpha = 0.92; disc(g, '#5a659c', x, y + (i % 3) * 7 + 1, 24, 10); disc(g, '#6e79b0', x, y + (i % 3) * 7, 23, 9); disc(g, '#8791c4', x - 6, y - 3 + (i % 3) * 7, 11, 5); } g.globalAlpha = 1; }
        if (verdict){ g.globalAlpha = Math.min(1, (0.6 - verdict.t) * 5); words(g, verdict.text, verdict.x, line - 24 - verdict.t * 14, 9.5 * big, verdict.text === 'Missed' ? '#b0483a' : verdict.text === 'Perfect' ? '#c2476f' : '#4a5a9a'); g.globalAlpha = 1; }
        // the babies, more or less asleep
        crib.forEach((a, i) => {
          const x = laneX(i), out = (doze[i] > 0.62 || awake < 0.12) && awake < 0.75, up = awake > 0.72 && !api.calm ? Math.abs(Math.sin(t * 7 + i * 2)) * 3 : 0, br = api.calm ? 0 : Math.sin(t * 1.5 + i) * 0.8, w = Math.min(15 * s, lw * 0.44), y0 = floor - 5 * s; disc(g, '#3c3054', x, y0 + 9 * s, w + 3, 3 * s); disc(g, '#5a3a26', x, y0 + s, w + 0.5, 5 * s); disc(g, '#7a5236', x, y0 + s, w, 5 * s); disc(g, '#f3ead8', x, y0 - 2 * s, 12 * s, 5 * s);
          if (!solo || i === 1) api.animal(g, a, x, floor - s - api.lift(a, 9) * s, { s, shadow: false, mood: out ? 'asleep' : up ? 'crying' : awake > 0.72 ? 'sad' : awake > 0.5 ? 'annoyed' : awake > 0.3 ? 'sleepy' : 'calm', hop: up, frame: out ? 2 : undefined, turn: out ? 0.06 : Math.sin(t * 1.3 + i * 0.6) * 0.045 });
          const bl = [['#c9789a', '#f0a9c4', '#f9cfdf'], ['#b8913c', '#f0cf7a', '#fbe9b8'], ['#6fa3c4', '#9fcbe8', '#c8e4f5']][i], b2 = out ? br : 0; disc(g, bl[0], x, y0 + 1 - b2, 12.5 * s + 0.5, 5 * s + b2 + 0.5); disc(g, bl[1], x, y0 + 1 - b2, 12.5 * s, 5 * s + b2); disc(g, bl[2], x - s, y0 - s - b2, 10 * s, 2.6 * s); put(g, crib_(s), x, y0 - 2 + (9 * s + 4) / 2);
        });
        // the lamp: how awake they are
        const lh = Math.min(90, (line - top) * 0.45), X = wide ? lx + lw * 3 + 16 : W - 9, Y = top + (wide ? 22 : 26); px(g, '#141b33', X - 4, Y - 1, 8, lh + 2); px(g, '#39447c', X - 3, Y, 6, lh); const f = lh * awake; px(g, awake > 0.75 ? Math.floor(t * 6) % 2 ? '#ff9a7a' : '#ff6f61' : awake > 0.45 ? '#ffd166' : '#8fd6c8', X - 3, Y + lh - f, 6, f); put(g, 'lamp', X, Y - 9, 13); put(g, A_zzz(), X, Y + lh + 7);
        const sx = wide ? X + 34 : 30, sy = wide ? top + 34 : top + 9; words(g, String(score), wide ? Math.min(W - 26, sx + 14) : sx, sy, 11 * big, '#c2476f'); if (combo > 4) words(g, combo + (combo >= 10 ? '  x' + Math.min(4, 1 + Math.floor(combo / 10)) : ''), wide ? Math.min(W - 26, sx + 14) : W / 2, wide ? sy + 16 : line + 20 > floor - 20 * s ? top + 12 : top + 12, 11 * big, '#7a5ab0');
        if (level < 3 && done < 3){ const o = list.find(q => !q.done); if (o && o.t - c < 0.9) api.hand(g, laneX(o.lane) + 4, line + 6); }
      },
    };
  }
  const A_zzz = () => { const c = root.ZooArt.icon('zzz'); if (!c.lw){ c.lw = 8; c.lh = 8; } return c; };
  Mi.add('lullaby', { blurb: 'Tap as each star meets its ring.', tune: level => songOf(level)[0], make,
    news: n => songOf(n)[1] + '. ' + ({ 1: 'Tap as each star meets its ring.', 3: 'New: long stars. Hold them.', 6: 'New: clouds. You have to feel the beat.', 8: 'New: two stars at once.' }[n] || ''),
    goals: () => ['They fall asleep', '74% or better', '90% or better'],
    pic(g){ ['#1e2450', '#2d3568', '#404a83'].forEach((c, i) => px(g, c, 0, i * 11, 48, 11)); [10, 24, 38].forEach((x, i) => { g.globalAlpha = 0.25; px(g, CORD[i], x - 6, 0, 12, 32); g.globalAlpha = 1; px(g, CORD[i], x - 0.5, 0, 1, 26); for (let j = 0; j < 24; j++) px(g, CORD[i], x + Math.cos(j / 24 * 6.283) * 5 - 0.5, 26 + Math.sin(j / 24 * 6.283) * 5 - 0.5, 1, 1); }); put(g, 'star', 10, 9, 11); put(g, 'long', 24, 17, 11); put(g, 'star', 38, 26, 11); } });
})(typeof self !== 'undefined' ? self : this);
