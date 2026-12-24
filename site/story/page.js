// site/story/page.js: the story page. A 3D map of the history of chess to travel over, a panel for each stop, and the
// films (site/story/film.js). Without WebGL it falls back to a drawn map and the comic-strip cutscenes, so nobody is
// left out; every opponent is also in the list below the map. Progress comes from the server when signed in, else it is
// kept on this device. window.SqStoryPage.start(user)
;(function(root){
  'use strict';
  async function start(user){
    const C2 = root.C2, esc = C2.esc, S = root.SquarelessStory, $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
    const P = S && S.pack(), L = S ? S.ladder() : [];
    if (!L.length){ $('chapters').innerHTML = '<p class="muted">The story could not load. Reload the page to try again.</p>'; $('atlas').hidden = true; return; }
    const K2 = root.ChessTwoKits, PK = root.ChessTwoPerks, rewardsOf = P.site.chapterRewards || {}, CH = P.story.chapters.filter(c => !c.always || (root.C2 && root.C2.extra('rivals')) || root.location.hash === '#' + c.id), ROAD = CH.filter(c => !c.always);
    const STILL = matchMedia('(prefers-reduced-motion: reduce)'), put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const artURL = id => { const A = root.SquarelessArt, e = A && A[id]; return e ? '/art/' + id + '.' + e : ''; };
    const face = id => artURL('portraits/' + id) || '/story/faces/' + id + '.webp', name = who => who === 'pada' ? 'Pada' : who === 'curator' ? S.find('curator').o.name : who === 'narrator' ? '' : who === 'player' ? (user ? user.username : 'You') : S.find(who) ? S.find(who).o.name : who;
    const chOf = id => CH.find(c => c.id === id), placeOf = id => { const x = S.find(id); return x && x.o.place; };
    // ---------------------------------------------------------------- progress
    const LOCAL = 'squareless-story'; let state = { beaten: [], open: [], coins: {} };
    const localBeaten = () => { try { const v = JSON.parse(localStorage.getItem(LOCAL) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
    async function load(){ try { state = await C2.api('/api/story'); } catch (e) { state = { beaten: user ? [] : localBeaten(), open: [], coins: {} }; } if (!user) state.beaten = localBeaten(); if (!user || !state.open.length) state.open = S.openOf(state.beaten); }
    await load();
    const isBeaten = id => state.beaten.includes(id), isOpen = id => state.open.includes(id), finished = c => c.opponents.every(o => isBeaten(o.id)), chOpen = c => c.opponents.some(o => isOpen(o.id));
    const nextUp = after => S.nextOf(state.beaten, after), roadIds = ROAD.flatMap(c => c.opponents.map(o => o.id)), wins = () => roadIds.filter(isBeaten).length;
    const standing = id => { const x = S.find(id); if (isBeaten(id)) return 'beaten'; if (!isOpen(id)) return 'locked'; const n = nextUp(); return x.ch.always || !n || n.o.id !== id ? 'open' : 'next'; };
    $('who-note').hidden = !!user;
    if (!user) $('who-note').innerHTML = 'You can play the story without an account, and your progress stays on this device. <a href="/signup">Sign up</a> or <button class="btn ghost sm" data-guest="/story">play as a guest</button> to earn Coins and Battle Pass XP for each win.';
    // ---------------------------------------------------------------- the list of everyone
    const LV = { easy: 'Easy', normal: 'Normal', hard: 'Hard', master: 'Master' };
    function gifts(ch){ const rw = rewardsOf[ch.id] || {}, kit = rw.kit && K2 && K2.kitMap[rw.kit], intro = rw.intro && PK && PK.perkMap['intro-' + rw.intro]; return [kit ? `the ${esc(kit.name)} kit` : '', intro ? `the ${esc(intro.name)} intro` : ''].filter(Boolean).join(' and '); }
    function chapterHTML(ch){
      const got = gifts(ch), won = ch.opponents.filter(o => isBeaten(o.id)).length, was = document.getElementById('ch-' + ch.id), nx = nextUp();
      const open = was ? was.open : nx ? nx.ch.id === ch.id : false; // one chapter open to start with: the one you are on
      return `<details class="chapter" id="ch-${esc(ch.id)}"${open ? ' open' : ''}><summary><span class="c-t"><span class="eyebrow">${esc(ch.label || 'Chapter ' + ch.n)} \u00B7 ${esc(ch.era)}</span><span class="c-n">${esc(ch.title)}</span></span><span class="c-w${finished(ch) ? ' all' : ''}">${finished(ch) ? 'Finished' : `${won} of ${ch.opponents.length} won`}</span></summary>
        <div class="c-about"><p class="muted">${esc(ch.blurb)}</p>${got ? `<p class="reward">Finish it for ${got}.</p>` : ''}${(P.scenes || {})[ch.id] ? `<button type="button" class="btn sm" data-watch="${esc(ch.id)}">Watch the story</button>` : ''}</div>
        <div class="ladder">${ch.opponents.map(o => { const st = standing(o.id), md = S.match(o).mode, open = st !== 'locked';
          return `<button type="button" class="card opp ${st}" data-id="${esc(o.id)}" ${open ? '' : 'aria-disabled="true"'}><span class="lv lv-${md}">${LV[md]}</span>
            <img class="face" data-portrait="${esc(o.id)}" src="${face(o.id)}" alt="" loading="lazy" width="240" height="300"><h4>${esc(o.name)}</h4><span class="t">${esc(o.title)}${o.place ? '<br>' + esc(o.place.city) + ', ' + esc(o.place.year) : ''}</span>
            <span class="row"><span class="muted">Rating ${o.rating}</span>${st === 'beaten' ? '<span class="pill win">Beaten</span>' : st === 'next' ? '<span class="pill gold">Next</span>' : open ? '' : '<span class="pill">Locked</span>'}</span></button>`; }).join('')}</div></details>`;
    }
    function render(){ $('chapters').innerHTML = ROAD.concat(CH.filter(c => c.always)).map(chapterHTML).join(''); rail(); if (map) map.setState(standing); progress(); }
    function progress(){ const n = wins(), nx = nextUp(); $('at-count').textContent = `${n} of ${roadIds.length} won`; $('at-bar').style.width = n / roadIds.length * 100 + '%'; const b = $('at-go'); b.hidden = !nx; if (nx) b.textContent = n ? `Continue: ${nx.o.place ? nx.o.place.city : nx.o.name}` : 'Begin the journey'; }
    // ---------------------------------------------------------------- the row of chapters under the map
    let sel = { ch: null, id: null };
    function rail(){
      $('rail').innerHTML = '<button type="button" class="stopch prologue" data-homecoming="play"><i>Prologue</i><b>Homecoming</b><span>A quiet scene, two minutes</span></button><button type="button" class="stopch prologue legend" data-origins="play"><i>A legend</i><b>Without End</b><span>Two brothers, two games, under four minutes</span></button>' + CH.slice().sort((a, b) => (a.always ? 99 : a.n) - (b.always ? 99 : b.n)).map(c => { const done = finished(c), open = chOpen(c), k = c.opponents.filter(o => isBeaten(o.id)).length;
        return `<button type="button" class="stopch ${done ? 'done' : open ? 'open' : 'shut'}${sel.ch === c.id ? ' sel' : ''}" data-ch="${esc(c.id)}"><i>${esc(c.always ? 'An extra' : c.era)}</i><b>${esc(c.title)}</b><span>${c.opponents.map((o, i) => `<u class="${isBeaten(o.id) ? 'y' : isOpen(o.id) ? 'o' : ''}"></u>`).join('')}</span></button>`; }).join('');
      const s = $('rail').querySelector('.sel') || $('rail').querySelector('.open'); if (s) $('rail').scrollTo({ left: s.offsetLeft - $('rail').clientWidth / 2 + s.offsetWidth / 2, behavior: STILL.matches ? 'auto' : 'smooth' });
    }
    // ---------------------------------------------------------------- the 3D world, or a drawn one
    let map = null, film = null, W = null, glCanvas = $('st-canvas');
    const stops = L.filter(x => x.o.place).map(x => ({ id: x.o.id, ch: x.ch.id, lat: x.o.place.lat, lon: x.o.place.lon, piece: x.o.place.piece, style: x.o.place.style, big: x.last })), roads = [];
    ROAD.forEach(c => { const ids = c.opponents.map(o => o.id); for (let i = 1; i < ids.length; i++) roads.push([ids[i - 1], ids[i]]); (c.after || []).slice(0, 1).forEach(a => { const f = chOf(a); roads.push([f.opponents[f.opponents.length - 1].id, ids[0], c.side]); }); });
    const hot = id => { if (map && map.pos(id)) for (const s of stops) map.pos(s.id).hot = s.id === id; labels(true); };
    // the list, the chapters and your progress are up first; the world's scripts come after them (C2.later in site.js).
    // A button pressed in between is pressed again once everything is there.
    let tapped = ''; const early = e => { const b = e.target.closest('#chapters button, #rail button, #at-go'), d = b && b.dataset; if (b) tapped = b.id ? '#' + b.id : d.watch ? `[data-watch="${d.watch}"]` : d.ch ? `#rail [data-ch="${d.ch}"]` : `.opp[data-id="${d.id}"]`; };
    document.addEventListener('click', early); render(); await C2.later; document.removeEventListener('click', early);
    const T = root.THREE;
    if (T && root.SqStage && qs.get('flat') !== '1') try {
      const st = root.SqStage.create(T, glCanvas, qs.has('fixed') ? { fixed: true } : {});
      if (st){ const K = root.SqKit.make(T, { low: st.low }), figs = root.SqFigures.make(K), pcs = root.SqPieces.make(K); K.figs = figs; K.pcs = pcs; W = { T, S: st, K, figs, pcs, sets: root.SqSets.make(K), ui: filmUI() };
        map = root.SqMap.create(W, { stops, roads, input: $('st-touch'), still: STILL.matches, onPick: id => pick(id), onHover: id => { over = id; labels(true); }, onFrame: () => labels() }); W.map = map; film = root.SqFilm.create(W); }
    } catch (e) { console.warn('story: the 3D map could not start, using the drawn one', e); map = film = null; }
    $('atlas').classList.toggle('flat', !map);
    if (!map) map = flatMap();
    // names on the map: the stop you are on, the next one, whatever you point at, then as many as fit
    let over = null, lastL = 0; const tags = {};
    for (const s of stops){ const x = S.find(s.id), b = document.createElement('button'); b.type = 'button'; b.className = 'tag'; b.tabIndex = -1; b.dataset.id = s.id; b.innerHTML = `<b>${esc(x.o.place.city)}</b><i>${esc(x.o.place.year)}</i>`; $('labels').append(b); tags[s.id] = b; }
    $('labels').addEventListener('click', e => { const b = e.target.closest('.tag'); if (b) pick(b.dataset.id); });
    $('labels').addEventListener('pointerover', e => { const b = e.target.closest('.tag'); if (b) hot(b.dataset.id); });
    function labels(now){
      const t = performance.now(); if (!now && t - lastL < 30 || !map || !map.project) return; lastL = t; const w = $('labels').clientWidth, h = $('labels').clientHeight, boxes = [], nx = nextUp(), d = map.V ? map.V.d : 30, ph = $('panel').hidden ? null : $('panel').getBoundingClientRect(), base = $('labels').getBoundingClientRect(); for (const e of document.querySelectorAll('.at-top,.zoom')){ const r = e.getBoundingClientRect(); if (r.width) boxes.push([r.left - base.left, r.top - base.top, r.right - base.left, r.bottom - base.top]); }
      const rank = s => s.id === sel.id ? 0 : s.id === over ? 1 : nx && nx.o.id === s.id ? 2 : s.ch === sel.ch ? 3 : isBeaten(s.id) ? 5 : isOpen(s.id) ? 4 : 6;
      stops.map(s => [rank(s), s]).sort((a, b) => a[0] - b[0]).forEach(([r, s]) => { const b = tags[s.id], p = map.project(s.id); let on = p && p.on && (r < 4 || d < 17 || (r < 6 && d < 34)); if (on){ const x = p.x * w, y = p.y * h, bw = b._w || (b._w = b.offsetWidth || 90), box = [x - bw / 2 - 3, y - 2, x + bw / 2 + 3, y + 34]; on = box[0] > 2 && box[2] < w - 2 && box[1] > 60 && box[3] < h - 4 && !boxes.some(q => q[0] < box[2] && q[2] > box[0] && q[1] < box[3] && q[3] > box[1]) && !(ph && innerWidth > 860 && x + bw / 2 > ph.left - base.left - 6); if (on){ boxes.push(box); b.style.transform = `translate(${(x - bw / 2).toFixed(1)}px,${y.toFixed(1)}px)`; } } b.classList.toggle('on', !!on); b.dataset.st = standing2[s.id] || 'locked'; b.classList.toggle('sel', s.id === sel.id); });
    }
    const standing2 = {}, keep = () => stops.forEach(s => { standing2[s.id] = standing(s.id); });
    // a flat map drawn from the same coastlines, for browsers with no 3D
    function flatMap(){
      const X = lon => (lon + 170) / 360 * 1000, Y = lat => 400 - 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * lat * Math.PI / 180)) * 180 / Math.PI * 2.6;
      const svg = `<svg viewBox="0 100 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-500" y="-300" width="2000" height="1500" fill="#0d1520"/>${(root.SquarelessLand || []).map(p => `<path fill="#2a394b" stroke="#46596f" stroke-width=".6" d="${p.map(q => { let d = ''; for (let i = 0; i < q.length; i += 2) d += (i ? (Math.abs(q[i] - q[i - 2]) > 9000 ? 'M' : 'L') : 'M') + X(q[i] / 50).toFixed(1) + ' ' + Y(q[i + 1] / 50).toFixed(1); return d; }).join('')}"/>`).join('')}<g fill="none" stroke="#ffcf6a" stroke-opacity=".5" stroke-dasharray="3 3">${roads.map(r => { const a = placeOf(r[0]), b = placeOf(r[1]); return a && b ? `<path d="M${X(a.lon)} ${Y(a.lat)}Q${(X(a.lon) + X(b.lon)) / 2} ${(Y(a.lat) + Y(b.lat)) / 2 - 18} ${X(b.lon)} ${Y(b.lat)}"/>` : ''; }).join('')}</g><g id="pins">${stops.map(s => `<circle data-id="${s.id}" cx="${X(s.lon)}" cy="${Y(s.lat)}" r="4" fill="#5a4a34" stroke="#d9a441"/>`).join('')}</g></svg>`;
      $('flatmap').innerHTML = svg; const el = $('flatmap').firstChild; el.addEventListener('click', e => { const c = e.target.closest('circle'); if (c) pick(c.dataset.id); });
      return { flat: true, V: { d: 20 }, pos: () => ({}), focus(ids){ const a = (Array.isArray(ids) ? ids : [ids]).map(placeOf).filter(Boolean), r = $('labels').clientWidth / Math.max(1, $('labels').clientHeight) || 1, n = nextUp(), z = innerWidth < 861; if (!a.length && z && n && n.o.place) a.push(n.o.place); let H = a.length ? (z ? 300 : 260) : 480, cx = 500, cy = 340; if (a.length){ const xs = a.map(p => X(p.lon)), ys = a.map(p => Y(p.lat)); cx = (Math.min(...xs) + Math.max(...xs)) / 2; cy = (Math.min(...ys) + Math.max(...ys)) / 2; H = Math.max(H, (Math.max(...xs) - Math.min(...xs)) / r * 1.4, (Math.max(...ys) - Math.min(...ys)) * 1.6); if (z && !panel.hidden) cy += H * .28; else if (!z && !panel.hidden) cx += H * r * .14; } el.setAttribute('viewBox', `${cx - H * r / 2} ${cy - H / 2} ${H * r} ${H}`); labels(true); }, stand(){}, jump(){}, setState(fn){ el.querySelectorAll('circle').forEach(c => { const s = fn(c.dataset.id); c.setAttribute('fill', s === 'beaten' ? '#ffcf6a' : s === 'next' ? '#ff7a3a' : s === 'open' ? '#e8dcc0' : '#3a3024'); c.setAttribute('r', s === 'next' ? 6 : 4); }); }, zoom(){}, project(id){ const c = el.querySelector(`circle[data-id="${id}"]`), a = c && c.getBoundingClientRect(), b = $('labels').getBoundingClientRect(); return a ? { x: (a.left + a.width / 2 - b.left) / b.width, y: (a.top + a.height / 2 - b.top) / b.height, on: true } : null; } };
    }
    // ---------------------------------------------------------------- the panel: a chapter, a stop, or how a match went
    const panel = $('panel'), body = $('panel-body'); let opened = null;
    function show(html, kind){ body.innerHTML = html; panel.hidden = false; panel.dataset.kind = kind; body.scrollTop = 0; $('atlas').classList.add('has-panel'); labels(true); }
    function hide(){ panel.hidden = true; sel = { ch: null, id: null }; $('atlas').classList.remove('has-panel'); rail(); if (root.SquarelessVoices) root.SquarelessVoices.stop(); if (map) map.focus(null); if (opened && opened.focus && document.contains(opened)) opened.focus({ preventScroll: true }); opened = null; }
    const factsHTML = o => (o.place && o.place.facts || []).length ? `<div class="facts"><h5>What really happened</h5>${o.place.facts.map(f => `<p><span class="ft ft-${f.tag}">${f.tag}</span>${esc(f.text)} <a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">source</a></p>`).join('')}</div>` : '';
    const seenKey = id => 'squareless-film-' + id, seen = id => get(seenKey(id)) === '1';
    function stopHTML(x, extra){
      const o = x.o, q = o.place, st = standing(o.id), m = S.match(o), pay = user && st !== 'beaten' && state.coins[o.id] ? `<span class="pill">First win: ${state.coins[o.id]} Coins</span>` : '';
      return `<span class="eyebrow">${esc(x.ch.label || 'Chapter ' + x.ch.n)} · ${esc(x.ch.title)}</span>${q ? `<h3 id="sc-name">${esc(q.city)} <em>${esc(q.year)}</em></h3><p class="where">${esc(q.country)}</p>` : `<h3 id="sc-name">${esc(o.name)}</h3>`}
        <div class="who"><img class="face" src="${face(o.id)}" alt="" width="240" height="300"><div><b>${esc(o.name)}</b><i>${esc(o.title)}</i><span class="lv2 lv-${m.mode}">${({ easy: 'Easy', normal: 'Normal', hard: 'Hard', master: 'Master' })[m.mode]} · ${o.rating}</span></div></div>
        ${extra || ''}${st === 'locked' ? `<p class="lockmsg">Locked. ${lockWhy(x)}</p>` : `<div class="acts"><button class="btn primary" data-act="play" data-id="${esc(o.id)}">${st === 'beaten' ? 'Play again' : 'Play the match'}</button>${S.scene(x.ch.id, 'before', o.id) ? `<button class="btn ghost" data-act="film" data-id="${esc(o.id)}">\u25B6 ${seen(o.id) ? 'Watch again' : 'Watch the scene'}</button>` : ''}${pay}</div>`}
        ${m.note ? `<p class="house"><b>House note</b>${esc(m.note)}</p>` : ''}${factsHTML(o)}<ul class="quirks">${o.quirks.slice(0, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="parody">${esc(o.parody_note)}</p>`;
    }
    function lockWhy(x){ const i = x.i, prev = i > 0 && x.ch.opponents[i - 1]; if (prev && chOpen(x.ch)) return `Beat ${esc(prev.name)} first.`; const a = (x.ch.after || []).map(chOf).filter(Boolean); return a.length ? `Finish ${a.map(c => '\u201C' + esc(c.title) + '\u201D').join(' or ')} to open this chapter.` : 'Beat the opponents before this one first.'; }
    function pick(id, o2){
      const x = S.find(id); if (!x) return; o2 = o2 || {}; opened = opened || document.activeElement; sel = { ch: x.ch.id, id };
      show(stopHTML(x, o2.extra), 'stop'); rail(); if (map && x.o.place){ map.focus(id, { d: 7.5, up: innerWidth > 860 ? .06 : .3 }); nudge(); } if (o2.scroll !== false && root.scrollY > 20) root.scrollTo({ top: 0, behavior: STILL.matches ? 'auto' : 'smooth' });
      if (!o2.quiet) try { root.SquarelessSfx.play('select'); } catch (e) {} const b = body.querySelector('[data-act]'); if (b && !o2.nofocus) b.focus({ preventScroll: true });
    }
    // the panel covers the right side of a wide screen, so the map slides over to keep the stop in view
    function nudge(){ if (map && map.C && innerWidth > 860) map.C.x += map.C.d * .16; }
    function chapter(id){
      const c = chOf(id); if (!c) return; opened = opened || document.activeElement; sel = { ch: id, id: null }; const got = gifts(c), any = chOpen(c), nx = c.opponents.find(o => isOpen(o.id) && !isBeaten(o.id));
      show(`<span class="eyebrow">${esc(c.label || 'Chapter ' + c.n)} · ${esc(c.era)}</span><h3 id="sc-name">${esc(c.title)}</h3><p>${esc(c.blurb)}</p>${c.relic ? `<p class="relic${finished(c) ? ' got' : ''}"><i>\u25C6</i>${finished(c) ? 'Won back' : 'Behind glass'}: ${esc(c.relic)}</p>` : ''}
        <div class="acts">${nx ? `<button class="btn primary" data-act="stop" data-id="${esc(nx.id)}">Go to ${esc(nx.place ? nx.place.city : nx.name)}</button>` : ''}${any ? `<button class="btn ghost" data-act="watch" data-ch="${esc(id)}">\u25B6 Watch the story</button>` : `<p class="lockmsg">Locked. ${lockWhy({ ch: c, i: 0 })}</p>`}</div>
        <div class="crew">${c.opponents.map(o => `<button type="button" class="mate ${standing(o.id)}" data-act="stop" data-id="${esc(o.id)}"><img class="face" src="${face(o.id)}" alt="" loading="lazy" width="240" height="300"><span><b>${esc(o.name)}</b><i>${o.place ? esc(o.place.city) + ', ' + esc(o.place.year) : esc(o.title)}</i></span>${isBeaten(o.id) ? '<u>\u2714</u>' : ''}</button>`).join('')}</div>${got ? `<p class="reward">Finish it for ${got}.</p>` : ''}`, 'chapter');
      rail(); if (map){ map.focus(c.opponents.map(o => o.id)); nudge(); } if (root.scrollY > 20) root.scrollTo({ top: 0, behavior: STILL.matches ? 'auto' : 'smooth' });
    }
    // ---------------------------------------------------------------- films
    const yearNum = y => { const m = String(y).match(/\d{3,4}/); return m ? +m[0] : /online|tonight|today|now/i.test(y) ? new Date().getFullYear() : null; };
    const speak = (who, text) => S.sayAs(who, text), music = t => { try { root.SquarelessMusic.play(t); } catch (e) {} };
    // a scene from the pack, staged: which room, who is in it, where and when
    function staged(ch, sc){
      const at = sc.opponent || sc.at, q = at && placeOf(at), s = sc.stage || {};
      return { set: s.set || q && q.set || 'club', opts: s.opts || q && q.opts || {}, place: s.place || q && q.city, year: s.year || q && q.year, sub: q && !s.place ? q.country : '', opponent: at || s.cast || null, lines: sc.lines, id: sc.id };
    }
    function play(ch, scenes, o2){
      o2 = o2 || {}; const done = sk => { still(false); music('story'); document.body.classList.remove('filming'); if (o2.onDone) o2.onDone(sk); };
      if (!scenes.length){ done(); return; } document.body.classList.add('filming'); still(silent()); music('story');
      if (film){ film.play({ label: ch.label || 'Chapter ' + ch.n, title: ch.title, scenes: scenes.map(sc => staged(ch, sc)), cast: id => S.figure(id), nameOf: name, speak, travel: o2.travel, onDone: done }); $('film-next').focus({ preventScroll: true }); return; }
      const CS = root.SquarelessCutscene; if (!CS){ done(); return; }
      CS.play({ label: ch.label || 'Chapter ' + ch.n, title: ch.title, era: ch.era, scenes, banner: artURL('chapters/' + ch.id), art: artURL, nameOf: name, speak, portrait: who => { if (who === 'narrator' || who === 'player') return null; const im = new Image(); im.src = face(who); im.alt = ''; return im; }, music: 'story', musicAfter: 'story', onDone: done });
    }
    const scenesOf = (ch, when, id) => ((P.scenes || {})[ch.id] || []).filter(s => s.when === when && (id === undefined || s.opponent === id));
    const comeFrom = id => { const i = roadIds.indexOf(id), x = S.find(id), a = i > 0 && x.i > 0 ? roadIds[i - 1] : x.i === 0 && x.ch.after && x.ch.after[0] ? chOf(x.ch.after[0]).opponents.slice(-1)[0].id : null; return a; };
    const trip = id => { const f = comeFrom(id), a = f && placeOf(f), b = placeOf(id); return b ? { from: f || id, to: id, fromName: a ? a.city : '', toName: b.city, y0: a ? yearNum(a.year) : null, y1: yearNum(b.year) } : null; };
    function filmFor(x, onDone){ const list = []; if (x.i === 0 && !seen('ch-' + x.ch.id)){ list.push(...scenesOf(x.ch, 'intro')); put(seenKey('ch-' + x.ch.id), '1'); } list.push(...scenesOf(x.ch, 'before', x.o.id)); put(seenKey(x.o.id), '1'); play(x.ch, list, { travel: trip(x.o.id), onDone }); }
    function watch(ch){ const all = (P.scenes || {})[ch.id] || []; play(ch, all.filter(s => s.when === 'intro' || (s.when === 'before' && (isOpen(s.opponent) || isBeaten(s.opponent))) || (s.when === 'outro' && finished(ch))), { travel: trip(ch.opponents[0].id), onDone: () => chapter(ch.id) }); put(seenKey('ch-' + ch.id), '1'); }
    const toMatch = id => { location.href = '/chess-two/?story=' + encodeURIComponent(id); };
    function go(id){ const x = S.find(id); if (!x || !isOpen(id)) return; if (!seen(id) && !isBeaten(id) && S.scene(x.ch.id, 'before', id)) filmFor(x, () => pick(id, { quiet: true, extra: `<div class="ready-line">Ready when you are.</div>` })); else toMatch(id); }
    // the frame of the film: bars, title card, captions, the journey counter
    function filmUI(){
      const F = $('film'), cap = $('film-text'), who = $('film-who'), box = $('film-cap'), card = $('film-card'), jr = $('film-trip'); let timer = 0, full = '', cb = null, trip = null;
      const stop = () => { clearInterval(timer); timer = 0; };
      return {
        open(){ F.hidden = false; box.hidden = true; card.hidden = true; jr.hidden = true; $('film-pos').textContent = ''; }, close(){ stop(); F.hidden = true; },
        title(label, place, year, sub){ if (label === null){ card.classList.remove('in'); return; } box.hidden = true; card.hidden = false; card.innerHTML = `${label ? `<span>${esc(label)}</span>` : ''}<h2>${esc(place)}</h2><b>${esc(year || '')}</b>${sub ? `<i>${esc(sub)}</i>` : ''}`; void card.offsetWidth; card.classList.add('in'); },
        line(w, n, text, pos){ card.hidden = true; box.hidden = false; box.dataset.who = w; who.textContent = n || ''; who.hidden = !n; box.classList.remove('ready'); $('film-pos').textContent = pos.n + ' / ' + pos.of; },
        reveal(text, done){ stop(); full = text; cb = done; cap.setAttribute('aria-label', text); if (STILL.matches){ cap.textContent = text; const d = cb; cb = null; d(); return; } let i = 0; cap.textContent = ''; timer = setInterval(() => { i += 1; cap.textContent = full.slice(0, i); if (i >= full.length){ stop(); const d = cb; cb = null; if (d) d(); } }, 26); },
        full(){ stop(); cap.textContent = full; const d = cb; cb = null; if (d) d(); }, ready(){ box.classList.add('ready'); },
        journey(t){ trip = t; jr.hidden = !t; box.hidden = true; if (t){ jr.innerHTML = `<b id="film-year">${t.y0 || t.y1 || ''}</b><span>${t.fromName && t.from !== t.to ? esc(t.fromName) + ' <i>to</i> ' : ''}${esc(t.toName)}</span>`; } },
        year(k){ const e = $('film-year'); if (e && trip && trip.y0 && trip.y1) e.textContent = Math.round(trip.y0 + (trip.y1 - trip.y0) * k); }
      };
    }
    $('film').addEventListener('click', e => { if (!film) return; const b = e.target.closest('button'); if (b && b.id === 'film-skip') film.skip(); else if (b && b.id === 'film-mute') mute(); else film.advance(); });
    // the film's one Sound button is for everything in it; outside a film the music, the sounds and the voices each keep their own setting
    function silent(){ const X = root.SquarelessSfx; return !!(X && X.muted()); }
    function still(h){ for (const x of [root.SquarelessMusic, root.SquarelessVoices]) if (x && x.hush) x.hush(h); }
    function mute(){ const X = root.SquarelessSfx; if (!X) return; X.toggle(); muteUI(); still(silent()); }
    function muteUI(){ const m = silent(); $('film-mute').textContent = m ? 'Sound off' : 'Sound on'; } muteUI();
    // ---------------------------------------------------------------- hands
    addEventListener('keydown', e => {
      if (film && film.playing()){ if (e.key === 'Escape'){ e.preventDefault(); film.skip(); } else if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') && !(e.target.closest && e.target.closest('#film-skip,#film-mute'))){ e.preventDefault(); film.advance(); } return; }
      if (e.key === 'Escape' && !panel.hidden) hide();
    });
    $('panel-x').addEventListener('click', hide);
    panel.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id; if (a === 'play') go(id); else if (a === 'film') filmFor(S.find(id), () => pick(id, { quiet: true })); else if (a === 'stop') pick(id); else if (a === 'watch') watch(chOf(b.dataset.ch)); else if (a === 'close') hide(); });
    $('rail').addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (b) chapter(b.dataset.ch); });
    $('chapters').addEventListener('click', e => { const w = e.target.closest('[data-watch]'); if (w){ const c = chOf(w.dataset.watch); if (!chOpen(c)){ C2.toast('This chapter is still locked.'); return; } root.scrollTo(0, 0); watch(c); return; } const b = e.target.closest('.opp'); if (b) pick(b.dataset.id); });
    // the prologue: a filmed scene with its own files (site/homecoming), fetched only when somebody asks for it
    const script = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = root.C2V ? root.C2V(u) : u; e.onload = ok; e.onerror = no; document.head.append(e); });
    let hcFiles = null; const hcLoad = () => hcFiles || (hcFiles = script('/film-video.js').then(() => script('/homecoming/men.js')).then(() => script('/homecoming/film.js')).then(() => script('/homecoming/player.js')).catch(e => { hcFiles = null; throw e; }));
    async function homecoming(){ try { await hcLoad(); } catch (e) { C2.toast('The scene could not load. Try again in a moment.'); return; } if (!root.SqHomecoming.playing()) root.SqHomecoming.play(); }
    document.querySelector('.atlas').addEventListener('click', e => { if (e.target.closest('[data-homecoming=play]')) homecoming(); });
    document.querySelector('.atlas').addEventListener('pointerdown', e => { if (e.target.closest('[data-homecoming=play]')) hcLoad().catch(() => {}); }); // a head start, so the tap may still start the sound
    // and the legend of the two brothers (site/origins), the same way
    let ogFiles = null; const ogLoad = () => ogFiles || (ogFiles = script('/film-video.js').then(() => script('/origins/places.js')).then(() => script('/origins/film.js')).then(() => script('/origins/player.js')).catch(e => { ogFiles = null; throw e; }));
    async function origins(){ try { await ogLoad(); } catch (e) { C2.toast('The film could not load. Try again in a moment.'); return; } if (!root.SqOrigins.playing()) root.SqOrigins.play(); }
    document.querySelector('.atlas').addEventListener('click', e => { if (e.target.closest('[data-origins=play]')) origins(); });
    document.querySelector('.atlas').addEventListener('pointerdown', e => { if (e.target.closest('[data-origins=play]')) ogLoad().catch(() => {}); });
    $('at-go').addEventListener('click', () => { const n = nextUp(); if (!n) return; if (wins()) pick(n.o.id); else go(n.o.id); });
    $('at-in').addEventListener('click', () => map.zoom(.7)); $('at-out').addEventListener('click', () => map.zoom(1.4)); $('at-all').addEventListener('click', () => { hide(); });
    // ---------------------------------------------------------------- the picture, frame by frame
    if (W){ let last = performance.now(), seenT = 0, vis = true; if ('IntersectionObserver' in root) new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: .02 }).observe($('atlas'));
      const draw = dt => { seenT += dt; W.S.size(); const a = glCanvas.clientWidth / Math.max(1, glCanvas.clientHeight); if (Math.abs(map.cam.aspect - a) > .001){ map.cam.aspect = film.cam.aspect = a; map.cam.updateProjectionMatrix(); } if (film.cam.aspect !== a) film.cam.aspect = a; if (!film.draw(seenT, dt)){ W.S.look.fade = 0; map.draw(seenT, dt); } };
      const covered = () => !!(root.SqHomecoming && root.SqHomecoming.playing() || root.SqOrigins && root.SqOrigins.playing()); // the prologue or the legend fills the screen: the map behind it rests
      const frame = now => { if (!W) return; if (root.C2LITE && !film.playing()) return flatten(); const dt = Math.min(.05, (now - last) / 1000); last = now; requestAnimationFrame(frame); if (document.hidden || (!film.playing() && !vis) || covered()) return; draw(dt); };
      root.SqStoryPage.draw = draw; if (!qs.has('hold')) requestAnimationFrame(frame); } // ?hold=1: a test draws the frames itself
    else follow();
    function follow(){ addEventListener('resize', () => labels(true)); addEventListener('scroll', () => labels(true), { passive: true }); }
    // low graphics came on: the drawn map takes the 3D one's place, with the same stop open (a film plays to its end first)
    function flatten(){ if (!W) return; const id = sel.id || sel.ch && chOf(sel.ch).opponents.map(o => o.id); try { W.S.dispose(); } catch (e) {} W = film = null; root.SqStoryPage.draw = null; $('atlas').classList.add('flat'); map = flatMap(); follow(); render(); map.focus(id || null); }
    // and off again: the 3D world has eight files and a start of its own, so the page opens again at the same place
    addEventListener('c2lite', () => { if (!root.C2LITE && map.flat){ if (sel.id || sel.ch) try { history.replaceState(null, '', '#' + (sel.id || sel.ch)); } catch (e) {} location.reload(); } else if (root.C2LITE && W && !film.playing()) flatten(); });
    // ---------------------------------------------------------------- where to begin
    const rr = render; render = () => { keep(); rr(); }; // eslint-disable-line no-func-assign
    render(); $('atlas').classList.add('ready');
    const after = qs.get('after'), won = qs.get('won') === '1', ax = after && S.find(after), hash = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } })();
    if (ax){
      try { history.replaceState(null, '', '/story'); } catch (e) {} let got = null; try { got = JSON.parse(sessionStorage.getItem('squareless-story-result') || 'null'); sessionStorage.removeItem('squareless-story-result'); } catch (e) {}
      if (won && !user){ const b = localBeaten(); if (!b.includes(ax.o.id)){ b.push(ax.o.id); put(LOCAL, JSON.stringify(b)); } await load(); render(); }
      if (ax.o.place && map.stand) map.stand(ax.o.id); result(ax, won, got);
    } else {
      const n = nextUp(), lastWon = roadIds.filter(isBeaten).pop(); if (n && map.stand) map.stand(lastWon || n.o.id); if (hash === 'homecoming') homecoming(); if (hash === 'origins') origins(); if (hash && chOf(hash)) chapter(hash); else if (hash && S.find(hash)) pick(hash, { nofocus: true, quiet: true }); else if (map.flat) map.focus(null); else if (n && !wins() && innerWidth < 861 && map.C){ map.focus(n.o.id, { d: 17, up: .1 }); map.jump(); } else if (n && wins()) { map.focus(null); map.jump(); map.focus([lastWon, n.o.id].filter(Boolean), { speed: .7 }); }
    }
    function result(x, won, got){
      const o = x.o, n = won ? nextUp(o.id) : null, line = S.line(o, won ? 'lose' : 'win'), pills = got && got.first ? [got.coins ? `+${got.coins} Coins` : '', got.xp ? `+${got.xp} Battle Pass XP` : '', got.kit ? `${got.kit.name} kit` : '', got.intro ? `${got.intro.name} intro` : ''].filter(Boolean).map(t => `<span class="pill win">${esc(t)}</span>`).join('') : '';
      const card = () => { sel = { ch: x.ch.id, id: o.id }; show(`<span class="eyebrow">${won ? 'You won' : 'Not this time'}</span><h3 id="sc-name">${esc(o.place ? o.place.city : o.name)} <em>${esc(o.place ? o.place.year : '')}</em></h3><div class="who"><img class="face" src="${face(o.id)}" alt="" width="240" height="300"><div><b>${esc(o.name)}</b><i>\u201C${esc(line)}\u201D</i></div></div>
        ${won && x.last && x.ch.relic ? `<p class="relic got"><i>\u25C6</i>Won back: ${esc(x.ch.relic)}</p>` : ''}${won ? `<div class="got">${pills || (user ? '' : '<span class="muted">Sign in to earn Coins and XP for wins.</span>')}</div>` : ''}<div class="acts">${won ? (n ? `<button class="btn primary" data-act="play" data-id="${esc(n.o.id)}">Travel to ${esc(n.o.place ? n.o.place.city : n.o.name)}</button>` : `<span class="pill win">You finished the story</span>`) : `<button class="btn primary" data-act="play" data-id="${esc(o.id)}">Rematch</button>`}<button class="btn ghost" data-act="close">Back to the map</button></div>${forks(x, won, n)}${factsHTML(o)}`, 'result'); if (map && o.place){ map.focus(o.id, { d: 7.5 }); nudge(); } S.say(o, line); };
      if (won && x.last){ const out = scenesOf(x.ch, 'outro'); if (out.length){ play(x.ch, out, { onDone: card }); return; } } card();
    }
    function forks(x, won, n){ if (!won || !x.last) return ''; const o = ROAD.filter(c => (c.after || []).includes(x.ch.id) && chOpen(c) && !finished(c) && (!n || c.id !== n.ch.id)); return o.length ? `<p class="muted">Another road opened too: ${o.map(c => `<button type="button" class="btn ghost sm" data-act="stop" data-id="${esc(c.opponents[0].id)}">${esc(c.title)}</button>`).join(' ')}</p>` : ''; }
    if (tapped){ const b = document.querySelector(tapped); if (b) b.click(); }
    root.SqStoryPage.live = { map, film, pick, chapter, watch, play, hide, get state(){ return state; }, W };
  }
  root.SqStoryPage = { start };
})(window);
