// site/clip-ui.js: the "Share clip" button and its sheet, on the game page and the review page. One tap makes a short
// vertical video of the moment on this device and opens the phone's share sheet; where there is none, it saves the file.
// Nothing is uploaded: the video goes only where the player sends it. The tape and the plan are in site/clip.js, the
// drawing and encoding in site/clip-video.js (loaded the first time). window.SquarelessClipUI:
//
//   game(o)    -> {tick(dt), tape}   call tick once a frame. o: {pieces(), over() -> null|{winner, reason}, live(), me(),
//                 online() (a running clock we must not cover), pause(on), bar (where the button goes), after (the element
//                 in the game-over card to put the big button after), info() -> the look of the clip, see jobFor()}
//   review(o)  -> {open(i)}          o: {tape, me, info(), button}: a finished game from its record
;(function(root){
  'use strict';
  const BASE = (function(){ try { const s = document.currentScript && document.currentScript.src; if (s) return s.replace(/clip-ui\.js(\?.*)?$/, ''); } catch (e) {} return '/'; })();
  const K = () => root.SquarelessClip, HOME = 'squarelesschess.com';
  const store = { get(k, d){ try { const v = localStorage.getItem('squareless-clip-' + k); return v === null ? d : v === '1'; } catch (e) { return d; } }, set(k, v){ try { localStorage.setItem('squareless-clip-' + k, v ? '1' : '0'); } catch (e) {} } };
  // the address people see: this site's own, or the live site's when the game runs from a file or a test machine
  function site(){ const h = String(location.hostname || '').replace(/^www\./, ''); return !/^https?:$/.test(location.protocol) || !h || h === 'localhost' || /^[\d.]+$|:|\.local$/.test(h) ? HOME : h; }
  const small = () => { try { return matchMedia('(max-width: 860px)').matches || matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory && navigator.deviceMemory <= 4); } catch (e) { return true; } };
  let videoP = null;
  function video(){ return root.SquarelessClipVideo ? Promise.resolve(root.SquarelessClipVideo) : videoP || (videoP = new Promise((ok, bad) => { const s = document.createElement('script'), f = 'clip-video.js'; s.src = root.C2V && /^https?:/.test(BASE) ? root.C2V('/' + f) : BASE + f; s.onload = () => ok(root.SquarelessClipVideo); s.onerror = () => { videoP = null; bad(new Error('Couldn\u2019t load the clip maker. Try again.')); }; document.head.appendChild(s); })); }

  // ---------- one clip at a time ----------
  // choice: {list, game}. names: false hides the other player (both, for someone who wasn't playing)
  function jobFor(src, choice, set){
    const i = src.info(), me = src.me() || 'w', them = me === 'w' ? 'b' : 'w', names = Object.assign({}, i.names);
    if (i.person && !set.names){ names[them] = 'Opponent'; if (!src.me()){ names.w = 'White'; names.b = 'Black'; } }
    return Object.assign({}, i, { tape: src.tape, list: choice.list, game: choice.game, me, names, sound: set.sound, site: site(), phone: small(), ac: src.ac || null });
  }
  function fileName(choice){ const m = choice.list[choice.list.length - 1]; return 'squareless-chess-' + (choice.game ? 'game' : K().label(m)).toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''); }
  function words(choice){ const m = choice.list[choice.list.length - 1]; return (m.kind === 'capture' ? K().label(m) + '.' : K().label(m) + '!') + ' Squareless Chess, chess without squares: https://' + site(); }
  const key = (choice, set) => choice.list.map(m => m.t.toFixed(3)).join() + '|' + choice.game + '|' + set.names + '|' + set.sound;

  function maker(src){
    let run = null; // {key, ctl, promise, done, progress}
    return {
      get run(){ return run; },
      stop(){ if (run && !run.done) run.ctl.aborted = true; run = null; },
      make(choice, set, onProgress){
        const k = key(choice, set);
        if (run && run.key === k && !run.failed){ run.tell = onProgress || run.tell; if (run.tell) run.tell(run.progress); return run.promise; }
        this.stop();
        const r = run = { key: k, ctl: { aborted: false }, tell: onProgress, progress: 0, done: null, failed: false };
        r.promise = video().then(V => V.make(jobFor(src, choice, set), { signal: r.ctl, progress: p => { r.progress = p; if (r.tell) r.tell(p); } }))
          .then(c => { r.done = c; c.file = file(c, fileName(choice)); c.words = words(choice); return c; }, e => { r.failed = true; throw e; });
        r.promise.catch(() => {});
        return r.promise;
      }
    };
  }
  function file(c, name){ try { return new File([c.blob], name + '.' + c.ext, { type: c.type }); } catch (e) { return null; } }
  function canShare(c){ try { return !!(c.file && navigator.share && navigator.canShare && navigator.canShare({ files: [c.file] })); } catch (e) { return false; } }
  // 'shared', 'closed' (they changed their mind), 'tap' (the browser wants a fresh tap first) or 'no'
  async function share(c){
    if (!canShare(c)) return 'no';
    try { await navigator.share({ files: [c.file], title: 'Squareless Chess', text: c.words }); return 'shared'; }
    catch (e) { return e && e.name === 'AbortError' ? 'closed' : e && e.name === 'NotAllowedError' ? 'tap' : 'no'; }
  }
  function save(c, name){ const a = document.createElement('a'), u = URL.createObjectURL(c.blob); a.href = u; a.download = name + '.' + c.ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

  // ---------- the look ----------
  const CSS = `
.clip-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:9px 18px;border-radius:999px;border:1px solid rgba(241,201,106,.55);background:rgba(241,201,106,.1);color:inherit;font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.clip-btn:hover{background:rgba(241,201,106,.18)}.clip-btn[hidden]{display:none!important}
.clip-btn svg{width:18px;height:18px;flex:none}
.arena>.clip-btn{order:4;align-self:center}
.clip-btn.new{animation:clipnew .7s cubic-bezier(.3,1.6,.5,1)}
@keyframes clipnew{0%{transform:scale(.9)}50%{transform:scale(1.07)}}
.card .clip-btn{margin-top:10px;width:100%}
.clip-sheet{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:16px;padding-bottom:max(16px,env(safe-area-inset-bottom,0px));background:rgba(4,8,10,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#e9efec;font-family:"Chakra Petch",system-ui,-apple-system,"Segoe UI",sans-serif}
.clip-card{width:min(420px,100%);max-height:100%;overflow:auto;background:#131c1a;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:16px 18px 18px;display:grid;gap:12px;box-shadow:0 30px 80px -20px #000;box-sizing:border-box}
.clip-card *{box-sizing:border-box}
.clip-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.clip-head h2{margin:0;font-size:20px;line-height:1.2;color:#fff}
.clip-x{width:44px;height:44px;margin:-6px -8px -6px 0;border:0;border-radius:50%;background:transparent;color:#c7d2cd;font-size:26px;line-height:1;cursor:pointer;padding:0}
.clip-view{position:relative;justify-self:center;height:min(46dvh,430px);aspect-ratio:9/16;border-radius:14px;overflow:hidden;background:#070c0e}
.clip-view video,.clip-view img{width:100%;height:100%;object-fit:cover;display:block}
.clip-wait{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:12px;padding:14px;text-align:center;font-size:14px;color:#b9c6c0}
.clip-wait[hidden]{display:none}.clip-bar{width:130px;height:6px;border-radius:9px;background:rgba(255,255,255,.12);overflow:hidden}.clip-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c4952b,#f1c96a);transition:width .2s linear}
.clip-moments{display:flex;gap:8px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:thin}
.clip-moments button{flex:none;min-height:40px;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#dfe8e4;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.clip-moments button[aria-pressed=true]{background:#f1c96a;border-color:#f1c96a;color:#1b1408}
.clip-set{display:flex;flex-wrap:wrap;gap:4px 18px}.clip-set label{display:flex;align-items:center;gap:8px;min-height:40px;font-size:15px;cursor:pointer}.clip-set input{width:20px;height:20px;accent-color:#d4a640;margin:0}.clip-set label[hidden]{display:none}
.clip-do{display:flex;gap:10px}.clip-do button{flex:1;min-height:48px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer;padding:8px 12px}
.clip-do .go{background:linear-gradient(180deg,#f1c96a,#c4952b);border-color:transparent;color:#1b1408}.clip-do button:disabled{opacity:.45;cursor:default}.clip-do button[hidden]{display:none}
.clip-note{margin:0;font-size:13.5px;line-height:1.45;color:#a9b8b1;min-height:1.45em}
.clip-sheet :focus-visible{outline:2px solid #f1c96a;outline-offset:2px}
.clip-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:190;max-width:min(360px,calc(100vw - 32px));padding:11px 16px;border-radius:12px;background:#f6f1e4;color:#1d1a17;font-weight:600;font-size:14px;text-align:center;box-shadow:0 10px 30px -8px rgba(0,0,0,.6);pointer-events:none}
@media (prefers-reduced-motion:reduce){.clip-btn.new{animation:none}}`;
  let styled = false;
  function style(){ if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  function button(text){ style(); const b = document.createElement('button'); b.type = 'button'; b.className = 'clip-btn'; b.innerHTML = ICON + '<span></span>'; b.lastChild.textContent = text; b.hidden = true; return b; }
  function toast(text){ style(); const t = document.createElement('div'); t.className = 'clip-toast'; t.setAttribute('role', 'status'); t.textContent = text; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }

  // ---------- the sheet ----------
  // choices: [{text, list, game}], first: which one. straight: the tap that opened it should go on to the share sheet
  function sheet(src, M, choices, first, onClose){
    style();
    // iPhones only let a sound start from the tap itself, and older ones have to play the clip through to record it
    if (!src.ac && !root.AudioEncoder) try { src.ac = new (root.AudioContext || root.webkitAudioContext)(); if (src.ac.resume) src.ac.resume().catch(() => {}); } catch (e) { src.ac = null; }
    const set = { names: store.get('names', true), sound: store.get('sound', true) }, info = src.info(); let cur = choices[first] || choices[0], clip = null, link = null, straight = true, closed = false, n = 0;
    const box = document.createElement('div'), back = document.activeElement; box.className = 'clip-sheet';
    box.innerHTML = `<div class="clip-card" role="dialog" aria-modal="true" aria-labelledby="clip-h"><div class="clip-head"><h2 id="clip-h">Share a clip</h2><button type="button" class="clip-x" aria-label="Close">\u00d7</button></div>
      <div class="clip-view"><div class="clip-wait"><span>Making your clip</span><div class="clip-bar" role="progressbar" aria-label="Making your clip" aria-valuemin="0" aria-valuemax="100"><i></i></div></div></div>
      <div class="clip-moments" role="group" aria-label="Moment"></div>
      <div class="clip-set"><label><input type="checkbox" data-k="names"><span></span></label><label><input type="checkbox" data-k="sound"><span>Sound</span></label></div>
      <div class="clip-do"><button type="button" class="go" data-do="share" disabled>Share</button><button type="button" data-do="save" disabled>Save</button><button type="button" data-do="copy" hidden>Copy link</button></div>
      <p class="clip-note" role="status"></p></div>`;
    const $ = q => box.querySelector(q), view = $('.clip-view'), waitEl = $('.clip-wait'), bar = $('.clip-bar i'), note = $('.clip-note'), go = $('[data-do=share]'), sv = $('[data-do=save]'), cp = $('[data-do=copy]');
    const nameBox = $('[data-k=names]'); nameBox.nextSibling.textContent = src.me() ? 'Show the other player\u2019s name' : 'Show the players\u2019 names'; nameBox.parentNode.hidden = !info.person;
    for (const i of box.querySelectorAll('.clip-set input')){ i.checked = set[i.dataset.k]; i.onchange = () => { set[i.dataset.k] = i.checked; store.set(i.dataset.k, i.checked); straight = false; build(); }; }
    const row = $('.clip-moments'); row.hidden = choices.length < 2;
    choices.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c.text; b.onclick = () => { if (cur === c) return; cur = c; straight = false; build(); }; c.b = b; row.appendChild(b); });
    function clear(){ const o = view.querySelector('video,img'); if (o) o.remove(); if (link){ URL.revokeObjectURL(link); link = null; } }
    function build(){
      const my = ++n; clip = null; clear(); waitEl.hidden = false; bar.style.width = '0'; go.disabled = sv.disabled = true; note.textContent = '';
      choices.forEach(c => c.b.setAttribute('aria-pressed', String(c === cur)));
      M.make(cur, set, p => { if (my !== n) return; bar.style.width = Math.round(p * 100) + '%'; bar.parentNode.setAttribute('aria-valuenow', Math.round(p * 100)); })
        .then(c => { if (my === n && !closed) ready(c); }, e => { if (my !== n || closed || (e && e.name === 'AbortError')) return; waitEl.hidden = true; note.textContent = e && e.message || 'This clip couldn\u2019t be made. Try another moment.'; });
    }
    async function ready(c){
      clip = c; waitEl.hidden = true; link = URL.createObjectURL(c.blob);
      const v = document.createElement(c.kind === 'video' ? 'video' : 'img'); if (c.kind === 'video'){ v.muted = v.loop = v.playsInline = v.autoplay = true; v.setAttribute('playsinline', ''); v.controls = false; } else v.alt = 'The moment, as a picture'; v.src = link; view.appendChild(v); if (v.play) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      const can = canShare(c), what = c.kind === 'video' ? 'video' : 'picture'; go.hidden = !can; cp.hidden = can; go.disabled = sv.disabled = false; sv.textContent = 'Save ' + what; sv.classList.toggle('go', !can);
      note.textContent = c.note || (can ? '' : 'Save the ' + what + ', then post it anywhere.');
      if (straight && can && (!navigator.userActivation || navigator.userActivation.isActive)) press(); // still the same tap: straight on to the phone's share sheet
      else if (can) go.focus({ preventScroll: true });
      straight = false;
    }
    async function press(){
      if (!clip) return; go.disabled = true; const r = await share(clip); if (closed) return; go.disabled = false;
      if (r === 'shared') close(); else if (r === 'tap'){ note.textContent = (clip.note ? clip.note + ' ' : '') + 'Your clip is ready. Press Share.'; go.focus({ preventScroll: true }); }
      else if (r === 'no') note.textContent = 'Sharing didn\u2019t open here. Save the ' + (clip.kind === 'video' ? 'video' : 'picture') + ' and post it from there.';
    }
    function close(){ if (closed) return; closed = true; n++; document.removeEventListener('keydown', keys, true); clear(); box.remove(); if (M.run && !M.run.done) M.stop(); if (src.ac){ try { src.ac.close().catch(() => {}); } catch (e) {} src.ac = null; } if (back && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {} if (onClose) onClose(); }
    function keys(e){
      e.stopPropagation(); // the game's own keys rest while the sheet is up
      if (e.key === 'Escape'){ e.preventDefault(); close(); }
      else if (e.key === 'Tab'){ const f = [...box.querySelectorAll('button,input')].filter(q => !q.disabled && q.offsetParent !== null); if (!f.length) return; const i = f.indexOf(document.activeElement), last = e.shiftKey ? 0 : f.length - 1; if (i < 0 || i === last){ e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    }
    document.addEventListener('keydown', keys, true);
    box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
    $('.clip-x').onclick = close; go.onclick = press; sv.onclick = () => clip && save(clip, fileName(cur));
    cp.onclick = () => { const u = 'https://' + site(); const ok = () => { note.textContent = 'Link copied: ' + u; }, no = () => { note.textContent = u; }; navigator.clipboard ? navigator.clipboard.writeText(u).then(ok, no) : no(); };
    document.body.appendChild(box); $('.clip-x').focus({ preventScroll: true }); build();
    return { close };
  }
  // what the sheet offers: the whole game once it is over, then the best moments (six at most, the wanted one always)
  function choicesOf(tape, want){
    const all = K().moments(tape), out = []; if (!all.length) return out;
    const best = K().pick(all, 6); if (want && !best.some(m => m.t === want.t)) best[0] = all.find(m => m.t === want.t) || best[0]; best.sort((a, b) => a.t - b.t);
    if (tape.over && all.length > 1) out.push({ text: 'Best of the game', list: K().pick(all, 3), game: true });
    for (const m of best.reverse()) out.push({ text: K().label(m), list: [m], game: !!m.final && all.length === 1 });
    return out;
  }

  // ---------- the game page ----------
  function game(o){
    const tape = K().createTape(), src = { tape, me: o.me, info: o.info }, M = maker(src), b = button('Share clip'), big = button('Share the clip');
    o.bar.appendChild(b); if (o.after) o.after.insertAdjacentElement('afterend', big);
    let seen = 0, first = null, want = null, open = null, overAt = 0, early = false, wasDone = false;
    const wantIndex = cs => { const i = want ? cs.findIndex(c => !c.game && c.list[0].t === want.t) : -1; return i < 0 ? 0 : i; };
    function tap(){
      if (open) return; const list = K().moments(tape); if (!list.length) return;
      if (!tape.over && o.online()){ want = list[list.length - 1]; toast('Saved. Your clip will be ready when the game ends.'); return; } // their clock is running: never cover the board
      if (!tape.over) want = list[list.length - 1];
      const cs = choicesOf(tape, want), paused = !tape.over && o.pause(true);
      open = sheet(src, M, cs, wantIndex(cs), () => { open = null; if (paused) o.pause(false); });
    }
    b.onclick = tap; big.onclick = tap;
    // the game is over and nothing is moving: get the likeliest clip ready, so that one tap goes straight to sharing.
    // Not on small devices or metered connections, and only where the browser can encode without playing the clip through.
    async function ahead(){
      try { const nc = navigator.connection; if (root.C2LITE || document.hidden || (nc && nc.saveData) || (navigator.deviceMemory && navigator.deviceMemory <= 4)) return;
        const V = await video(), c = await V.capabilities(720, 1280), set = { names: store.get('names', true), sound: store.get('sound', true) }; if (V.ways(c, set.sound)[0] !== 'mp4' || !tape.over || open || M.run) return;
        const cs = choicesOf(tape, want); if (cs.length) M.make(cs[wantIndex(cs)], set).catch(() => {}); } catch (e) {}
    }
    return { tape, tick(dt){
      const ps = o.pieces(), over = o.over(); tape.tick(ps, o.live() || over ? dt : 0, over);
      if (tape.first !== first){ first = tape.first; seen = 0; want = null; early = wasDone = false; overAt = 0; b.hidden = big.hidden = true; if (open && o.online()) open.close(); /* a rematch began under the sheet, and its clock runs */ if (!open) M.stop(); }
      if (tape.events.length !== seen){ const n = tape.events.filter(e => e.kind === 'capture').length; seen = tape.events.length; if (n){ b.hidden = false; b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); } }
      const done = !!tape.over && !!over; if (done !== wasDone){ wasDone = done; big.hidden = !done || !K().moments(tape).length; b.hidden = b.hidden || !big.hidden; } // over: one button is enough
      if (done && !early && (overAt += dt) > 2.2){ early = true; ahead(); }
    } };
  }
  // ---------- a finished game, from its record ----------
  function review(o){
    const src = { tape: o.tape, me: o.me, info: o.info }, M = maker(src); let open = null;
    return { any: K().moments(o.tape).length > 0, open(t){ // t: the second being looked at, if any
      if (open) return; const all = K().moments(o.tape), near = t === undefined ? null : all.find(m => Math.abs(m.t - t) < 1.2) || null, cs = choicesOf(o.tape, near); if (!cs.length) return;
      const i = near ? cs.findIndex(c => !c.game && c.list[0].t === near.t) : 0; open = sheet(src, M, cs, Math.max(0, i), () => { open = null; }); } };
  }
  root.SquarelessClipUI = { game, review, button, site, share, canShare, choicesOf, jobFor, words, fileName };
})(typeof window !== 'undefined' ? window : globalThis);
