// Feelings on the page: which face each animal wears now, the small mark that floats beside it, the line that says why, and the
// page with all of its faces. The rules are in zoo/feel.js, the drawing in zoo/hd-face.js.
//   ZooFeel.of(pet)     {mood, name, why, level, also}      .face(pet)   the mood to draw (a second feeling shows through now and then)
//   ZooFeel.set(pet, mood, seconds, why, w)   a passing feeling, on this page only: a test result, good news, a lost game. w: how strong, up to 100
//   ZooFeel.name(mood)  'Embarrassed'    .line(pet)  'Feeling jealous: you played with Olive, and it saw.'    .faces(pet)  its faces, all of them
(function (root){
  'use strict';
  const V = {}, Z = root.ZooSim, FE = root.ZooFeelRules, HP = root.ZooHDParts, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  let H = null; const passing = new Map(), kept = new Map(), SHOW = 9000; // SHOW: how long the first feeling shows before the second has its turn
  V.attach = tools => { H = tools; }; V.MOODS = FE.MOODS; V.GROUPS = FE.GROUPS;
  const now = () => H ? H.now() : Date.now(), known = m => m && HP.MOODS[m] ? m : 'happy';
  V.name = m => FE.MOODS[m] ? cap(FE.MOODS[m][0]) : 'Fine';
  V.set = function (a, mood, secs = 300, why = '', w = 85){ if (!a || !FE.MOODS[mood]) return; const t = now(), l = (passing.get(a.id) || []).filter(p => p.until > t && p.mood !== mood).slice(-3); l.push({ mood, why: why || 'of something that just happened', from: t, until: t + secs * 1000, w: Math.max(0, Math.min(100, w)) }); passing.set(a.id, l); kept.delete(a.id); };
  V.of = function (a){
    const t = now(), s = H && H.state(), mk = root.ZooMonkey && root.ZooMonkey.face ? root.ZooMonkey.face(a) : null; if (!s) return { mood: 'happy', name: 'happy', why: 'you are here', level: 1, also: [] };
    const k = kept.get(a.id); if (k && k.s === s && k.a === a && t - k.t < 900 && t >= k.t && k.mk === mk) return k.f; // twenty animals, sixty times a second: worked out once a second
    let f; try { f = Z.feels.of(s, a, t, { dark: H.dark ? H.dark(a.where) : 0, passing: H.away && H.away() ? [] : passing.get(a.id) }); } catch (e) { console.warn(e); f = { mood: 'calm', name: 'calm', why: 'the day is going well', level: 1, also: [] }; }
    if (mk) f = Object.assign({}, f, { mood: mk, name: FE.MOODS[mk] ? FE.MOODS[mk][0] : f.name, level: 3, also: [], own: 1 }); // the monkey's side story chooses its face
    kept.set(a.id, { s, a, t, mk, f }); return f;
  };
  // feelings blend: most of the time the strongest, and for a few seconds the next one, unless the first is too strong for that
  V.now = function (a){ const f = V.of(a), x = f.also[0]; return !x || f.w >= 80 || calm() || (now() + a.id * 3700) % (SHOW + 4500) < SHOW ? f : x; };
  V.face = a => known(V.now(a).mood);
  const dot = why => /[.?!]$/.test(why) ? why : why + '.'; // some reasons are questions already
  V.bright = m => !FE.MOODS[m] || FE.MOODS[m][2] === 'bright'; // a heart over a sad face would be odd
  V.line = a => { const f = V.of(a); return 'Feeling ' + f.name + ': ' + dot(f.why); };
  V.more = a => { const x = V.of(a).also[0]; return x ? 'And a little ' + x.name + ': ' + dot(x.why) : ''; };
  V.slow = a => /^(low|tired|numb|sad|lonely|fever|sick|pain|queasy|crying|dizzy)$/.test(V.of(a).mood) ? 0.6 : /^(joyful|excited|restless|panic)$/.test(V.of(a).mood) ? 1.2 : 1;

  // ---------- in the zoo ----------
  // what it shows for a moment when something is done for it
  const REACT = { love: 'love', yum: 'joyful', play: 'excited', splash: 'giggle', better: 'relieved', meh: 'disgusted' }, DOING = { pal: 'happy', hug: 'love', chase: 'excited', follow: 'playful', dig: 'determined', paddle: 'calm' };
  const HEAVY = /^(sick|fever|pain|queasy|hungry|low|crying|embarrassed|disgusted|angry|sulky|sad|lonely|cold|scared|dizzy|tired)$/;
  V.look = function (a, p, t){ // for drawPet in game.js: {mood, blink: it changes its face behind a blink, dx, hop}
    let m = V.face(a); const act = p.act && p.act.t0 != null ? p.act.k === 'use' ? 'joyful' : DOING[p.act.k] : null; if (act && HP.MOODS[act] && !HEAVY.test(m)) m = act;
    if (p.said && t - p.saidT < 1.9 && t >= p.saidT) m = REACT[p.said] || m;
    if (p.feel !== m){ p.felt = p.feel; p.feel = m; p.feelT = t; }
    const e = t - p.feelT, still = calm(), shake = !still && /^(cold|scared|panic|anxious|fever)$/.test(m) ? Math.floor(t * 14 + a.id) % 2 * 0.5 : !still && m === 'angry' && t % 2.4 < 0.5 ? Math.floor(t * 18) % 2 : 0, jump = still ? 0 : m === 'surprised' && e < 0.35 ? Math.sin(e / 0.35 * 3.14) * 5 : /^(joyful|excited|restless)$/.test(m) && (t + a.id) % 3.6 < 0.8 ? Math.abs(Math.sin((t + a.id) % 3.6 / 0.8 * 6.28)) * 3 : 0;
    return { mood: m, blink: p.felt != null && e < 0.13, dx: shake, hop: jump };
  };
  // how much of its picture is empty above its head, so that the mark sits by a low one (a hippo, a seal) too. Measured once, one animal a frame
  const tops = new Map(); let topT = -1;
  function above(a, t){ const k = a.id + ':' + a.stage; if (tops.has(k)) return tops.get(k); if (topT === t || !root.ZooHD) return 0; topT = t; let v = 0; try { const c = root.ZooHD.canvas(a.genes, a.stage, 0, { grid: 64, plain: true }), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let i = 3; while (i < d.length && d[i] < 9) i += 4; v = Math.max(0, Math.floor(i / 4 / c.width) / c.height - 0.07); if (v > 0.8) v = 0; } catch (e) {} if (tops.size > 200) tops.clear(); tops.set(k, v); return v; }
  // the mark over its head: when the feeling comes, and every little while after that
  V.over = function (g, a, p, t, size){
    const m = p.feel, k = m && HP.MOODS[m] && HP.MOODS[m].mark; if (!k) return; const e = t - p.feelT, on = e < 3.4 || (e + a.id * 1.7) % 11 < 2.6; if (!on) return;
    const im = HP.markPicture(k), w = im.width / 2, h = im.height / 2, bob = calm() ? 0 : Math.round(Math.sin(t * 4 + a.id)) / 2, x = Math.round((p.x + (p.face < 0 ? -1 : 1) * size * 0.2) * 2) / 2; g.imageSmoothingEnabled = false; g.drawImage(im, x - (p.face < 0 ? w : 0), Math.round((p.y - size * (0.92 - above(a, t)) - h) * 2) / 2 + bob, w, h);
  };

  // ---------- on the panels ----------
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  V.markOf = function (m, k = 2){ const n = HP.MOODS[m] && HP.MOODS[m].mark; if (!n) return null; const s = HP.markPicture(n), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.className = 'feel-mark'; c.style.width = s.width * k + 'px'; c.style.height = s.height * k + 'px'; c.setAttribute('aria-hidden', 'true'); return c; };
  // on an animal's page: the feeling with its reason, the one beneath it, and the way to all its faces
  V.card = function (p, a){
    if (!H || p.querySelector('.feel')) return; const f = V.of(a), at = p.querySelector('.alb-pet') || p.querySelector('.pet'); if (!at) return;
    const b = el('button', 'feel feel-' + (FE.MOODS[f.mood] || ['', '', 'bright'])[2]); b.type = 'button'; const mark = V.markOf(f.mood), w = el('span', 't'); if (mark) b.append(mark);
    const l = el('span'); l.append('Feeling ', el('b', '', f.name), ': ' + dot(f.why)); w.append(l); if (V.more(a)) w.append(el('small', '', V.more(a))); b.append(w, el('i', '', 'Faces')); b.setAttribute('aria-label', V.line(a) + ' ' + V.more(a) + ' See all its faces.'); b.onclick = () => V.faces(a); at.after(b);
  };
  V.faces = function (a, first){
    const D = root.ZooHD, name = a.name || Z.kindName(a), size = root.innerHeight < 560 ? 130 : 190; if (!D) return; if (H.sfx) H.sfx('open'); const f = V.of(a);
    const p = H.sheet(`<div class="head"><h2></h2><button class="x" data-close aria-label="Close">&times;</button></div><div class="feel-big"><div class="feel-pic"></div><div><h3></h3><p></p></div></div><div class="feel-all"></div><div class="chips"><button class="btn" type="button" id="feelBack"></button></div>`, 'faces');
    p.querySelector('h2').textContent = 'The faces of ' + name; const back = p.querySelector('#feelBack'); back.textContent = 'Back to ' + name; back.onclick = () => H.pet(a.id);
    const pic = D.portrait(a.genes, a.stage, size, { mood: known(first || f.mood) }); p.querySelector('.feel-pic').append(pic); const all = p.querySelector('.feel-all'), todo = [];
    const show = m => { pic.show(a.genes, a.stage, { mood: m }); p.querySelector('h3').textContent = V.name(m); p.querySelector('.feel-big p').textContent = m === f.mood && !f.own ? 'Right now: ' + dot(f.why) : FE.MOODS[m][3]; all.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m))); };
    for (const k in FE.GROUPS){ all.append(el('h3', '', FE.GROUPS[k])); const box = el('div', 'feel-grid'); for (const m in FE.MOODS) if (FE.MOODS[m][2] === k){ const b = el('button'); b.type = 'button'; b.dataset.m = m; const s = el('span'); b.append(s, el('b', '', V.name(m))); b.onclick = () => { if (H.sfx) H.sfx('tap'); show(m); p.scrollTop = 0; }; box.append(b); todo.push([s, m]); } all.append(box); }
    show(known(first || f.mood));
    const some = () => { for (let i = 0; i < 4 && todo.length; i++){ const [s, m] = todo.shift(); s.append(D.pic(a.genes, a.stage, 72, { mood: m })); } if (todo.length && p.contains(all)) requestAnimationFrame(some); }; some(); // a few at a time, so the page opens at once
  };
  // after a minigame: how it went shows for a while
  V.played = function (a, won, stars, game){
    if (!a) return; const n = a.nature; if (won) V.set(a, stars >= 3 ? 'joyful' : n === 'showoff' ? 'smug' : 'proud', 600, stars >= 3 ? 'you two won with three stars' : 'you two won a game', 82);
    else { const [m, why] = { showoff: ['embarrassed', 'it lost a game, and people were watching'], brave: ['determined', 'it lost a game, and wants to go again'], shy: ['relieved', 'the game is over, and nobody laughed'], greedy: ['hungry', 'losing makes it peckish'], sleepy: ['tired', 'that was a lot of game'], clingy: ['touched', 'you lost together, which is also together'] }[n] || ['annoyed', 'it nearly won that game']; V.set(a, m, 420, why, 78); }
  };
  root.ZooFeel = V;
})(typeof self !== 'undefined' ? self : this);
