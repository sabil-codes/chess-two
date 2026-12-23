// Playing with no connection, on every page. Registers the service worker (/sw.js, server/offline-worker.js), asks it to save the
// board, regular chess and the puzzles once the page is quiet, says so when the player is offline or on a saved copy, judges
// puzzles on the device meanwhile, and offers "Install the app".
//   window.C2SAVED {why: 'away' | 'slow' | 'down', at}: put into a page by the worker when it is the saved copy.
//   window.SquarelessOffline: answer(url, body) for C2.api when the server can't be reached; check(), sync() for tests.
(function (root) {
  'use strict';
  var d = root.document, nav = root.navigator, SAVED = root.C2SAVED || null, QUEUE = 'squareless-offline-solves', html = d.documentElement;
  var installed = function () { return nav.standalone === true || !!(root.matchMedia && root.matchMedia('(display-mode: standalone)').matches); };

  // ---------- the bar at the top ----------
  var css = d.createElement('style');
  css.textContent = '.c2off{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:8px 14px;padding-top:max(8px,env(safe-area-inset-top));background:#2a2210;color:#f4e3b5;border-bottom:1px solid rgba(241,201,106,.35);'
    + 'font:500 14px/1.4 "Chakra Petch",system-ui,sans-serif;text-align:center}.c2off button{font:inherit;font-weight:700;color:#1a1405;background:#f1c96a;border:0;border-radius:9px;min-height:34px;padding:4px 14px;cursor:pointer}'
    // what needs the server is put away while it can't be reached
    + 'html.c2away .topbar .account,html.c2away #online-pill,html.c2away [data-today],html.c2away #sitebar-me,html.c2away #ranked,html.c2away .rc-lobby>.stack{display:none!important}'
    + '.c2ins{max-width:420px;border:1px solid rgba(255,255,255,.16);border-radius:16px;background:#14201d;color:#e3eae6;padding:22px;font:500 15px/1.5 "Chakra Petch",system-ui,sans-serif}.c2ins::backdrop{background:rgba(5,10,8,.7)}.c2ins ol{padding-left:20px}';
  d.head.appendChild(css);
  var GONE = 'You\u2019re offline. Anything online waits until you\u2019re connected again.';
  var WORDS = { away: 'You\u2019re offline. The computer, two-player games and puzzles still work.', down: 'The site can\u2019t be reached right now. The computer, two-player games and puzzles still work.',
    slow: 'Your connection is very slow, so this is the copy saved on this device.', back: 'You\u2019re back online. This page is the copy saved on this device.' };
  var bar = null, state = '';
  function show(s) {
    if (s === state) return; state = s; html.classList.toggle('c2away', !!s && s !== 'back');
    if (!s) { if (bar) bar.remove(); bar = null; return; }
    if (!bar) { bar = d.createElement('div'); bar.className = 'c2off'; bar.setAttribute('role', 'status'); d.body.insertBefore(bar, d.body.firstChild); }
    bar.textContent = ''; var t = d.createElement('span'); t.textContent = SAVED || s === 'back' ? WORDS[s] : GONE; bar.appendChild(t);
    if (s === 'back' || s === 'slow') { var b = d.createElement('button'); b.type = 'button'; b.textContent = 'Load the newest version'; b.addEventListener('click', function () { root.location.reload(); }); bar.appendChild(b); }
    root.dispatchEvent(new root.Event('resize')); // the board fits itself to the space that is left
  }

  // ---------- is the site there? ----------
  var timer = 0;
  function reach() {
    var c = root.AbortController ? new root.AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 6000);
    return root.fetch('/api/health', { cache: 'no-store', signal: c ? c.signal : undefined }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return !!(j && j.ok); }, function () { return false; })
      .then(function (ok) { clearTimeout(t); return ok; });
  }
  function check() {
    clearTimeout(timer);
    return reach().then(function (ok) {
      if (ok) {
        // the "you're offline" page has nothing to lose, so it turns into the page that was asked for; a game is never cut off
        if (SAVED && d.querySelector('[data-offline-home]')) { root.location.reload(); return ok; }
        show(SAVED ? 'back' : ''); sync();
      } else { show(SAVED && SAVED.why !== 'slow' ? SAVED.why : nav.onLine === false ? 'away' : 'down'); timer = setTimeout(check, 15000); }
      return ok;
    });
  }
  root.addEventListener('offline', function () { show('away'); clearTimeout(timer); timer = setTimeout(check, 15000); });
  root.addEventListener('online', check);

  // ---------- saving the pages, once this one is quiet ----------
  var MEDIA = /^\/(?:avatars3d|sounds|music|art|icons)\//;
  function used() { // what this visit has loaded: the worker keeps the 3D files, music and sounds among them
    if (!root.performance || !root.performance.getEntriesByType) return [];
    return root.performance.getEntriesByType('resource').map(function (x) { try { var u = new root.URL(x.name); return u.origin === root.location.origin && (u.searchParams.has('v') || MEDIA.test(u.pathname)) ? u.pathname : ''; } catch (e) { return ''; } })
      .filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  }
  function save() {
    return nav.serviceWorker.ready.then(function (reg) {
      return new Promise(function (ok) {
        var ch = new root.MessageChannel(); ch.port1.onmessage = function (e) { root.SquarelessOffline.saved = e.data; ok(e.data); };
        reg.active.postMessage({ t: 'save', used: used() }, [ch.port2]);
      });
    });
  }
  function start() {
    if (!nav.serviceWorker || root.isSecureContext === false || SAVED) return;
    root.fetch('/offline.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (list) {
      if (!list) return;
      if (list.off) return nav.serviceWorker.getRegistration('/').then(function (reg) { // switched off: go at once
        return reg && Promise.all([reg.unregister(), root.caches && root.caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('squareless-') === 0; }).map(function (k) { return root.caches.delete(k); })); })]);
      });
      return nav.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function () {
        if (nav.connection && nav.connection.saveData && !installed()) return; // asked to save data: only for the installed app
        return save();
      });
    }).catch(function () {}); // no offline play is never a reason to trouble the player
  }
  function whenQuiet(f) {
    var go = function () { setTimeout(function () { root.requestIdleCallback ? root.requestIdleCallback(f, { timeout: 5000 }) : f(); }, 5000); };
    if (d.readyState === 'complete') go(); else root.addEventListener('load', go);
  }

  // ---------- puzzles with no server ----------
  // The same judge as the server's, minus the written answers (server/offline.js). The server has the last word: solves wait
  // here and are sent, launch by launch, once it can be reached.
  var LATER = 'You\u2019re offline, so this has to wait until you\u2019re connected.';
  var list = function () { try { var q = JSON.parse(root.localStorage.getItem(QUEUE)); return Array.isArray(q) ? q : []; } catch (e) { return []; } };
  var keep = function (q) { try { q.length ? root.localStorage.setItem(QUEUE, JSON.stringify(q.slice(-60))) : root.localStorage.removeItem(QUEUE); } catch (e) {} };
  var data = null, judge = null;
  function puzzles() { return data || (data = root.fetch('/offline/puzzles.json').then(function (r) { if (!r.ok) throw new Error(LATER); return r.json(); }).catch(function (e) { data = null; throw new Error(LATER); })); }
  function judging() {
    if (root.SquarelessPuzzleJudge) return Promise.resolve(root.SquarelessPuzzleJudge);
    return judge || (judge = root.caches.match('/offline/judge.js', { ignoreSearch: true, ignoreVary: true }).then(function (r) { if (!r) throw new Error(LATER); return r.url || '/offline/judge.js'; }).then(function (url) { // its exact saved address: the worker answers it
      return new Promise(function (ok, no) { var s = d.createElement('script'); s.src = url; s.onerror = function () { no(new Error(LATER)); }; s.onload = function () { root.SquarelessPuzzleJudge ? ok(root.SquarelessPuzzleJudge) : s.onerror(); }; d.head.appendChild(s); });
    }).catch(function (e) { judge = null; throw e; }));
  }
  function answer(url, body) {
    if (!state) check();
    if (url === '/api/puzzles' && !body) return puzzles().then(function (p) {
      return { tiers: p.tiers, puzzles: p.puzzles, solved: list().map(function (x) { return x.id; }), points: 0, retired: 0, away: true };
    });
    var m = /^\/api\/puzzles\/([^/]+)\/(try|hint|solution)$/.exec(url);
    if (!m) return Promise.reject(new Error(LATER));
    if (m[2] !== 'try') return Promise.reject(new Error(m[2] === 'hint' ? 'Hints need a connection.' : 'The solution needs a connection.'));
    return Promise.all([puzzles(), judging()]).then(function (a) {
      var pz = a[0].puzzles.filter(function (p) { return p.id === decodeURIComponent(m[1]); })[0]; if (!pz) throw new Error('No such puzzle.');
      var r = a[1].judge({ pieces: pz.pieces, params: pz.params, moves: pz.moves, goal: { type: pz.goalType } }, body.moves);
      if (r.status === 'solved') keep(list().filter(function (x) { return x.id !== pz.id; }).concat({ id: pz.id, moves: body.moves, at: Date.now() }));
      return { status: r.status, reason: r.reason, error: r.error || null, steps: r.steps, close: !!r.close, awarded: 0, points: 0, away: true,
        why: 'The explanation needs a connection. Open this puzzle again once you\u2019re back online.', tries: [] };
    });
  }
  var syncing = false;
  function sync() {
    var q = list(); if (!q.length || syncing) return Promise.resolve(null);
    syncing = true;
    var out = { counted: 0, points: 0, again: 0 }, post = function (x) {
      return root.fetch('/api/puzzles/' + encodeURIComponent(x.id) + '/try', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ moves: x.moves }) });
    };
    return root.fetch('/api/session').then(function (r) { return r.json(); }).then(function (s) {
      if (!s || !s.user) return null; // nobody is signed in: they wait for the next visit
      return q.reduce(function (p, x) {
        return p.then(function () { return post(x); }).then(function (r) {
          // today's daily puzzle (409), too fast (429) or a server in trouble: next time, for up to a month
          if (r.status === 409 || r.status === 429 || r.status >= 500) { if (Date.now() - x.at > 30 * 864e5) keep(list().filter(function (y) { return y.id !== x.id; })); return; }
          return r.json().then(function (j) {
            keep(list().filter(function (y) { return y.id !== x.id || y.at !== x.at; }));
            if (r.ok && j.status === 'solved') { out.counted++; out.points += j.awarded || 0; } else if (r.ok) out.again++;
          });
        });
      }, Promise.resolve()).then(function () {
        var t = out.counted ? out.counted + (out.counted === 1 ? ' puzzle' : ' puzzles') + ' you solved offline now ' + (out.counted === 1 ? 'counts' : 'count') + (out.points ? ': +' + out.points + ' points.' : '.') : '';
        if (out.again) t += (t ? ' ' : '') + out.again + (out.again === 1 ? ' needs' : ' need') + ' solving once more online, against Black\u2019s best reply.';
        if (t && root.C2 && root.C2.toast) root.C2.toast(t);
        return out;
      });
    }).catch(function () { return null; }).then(function (r) { syncing = false; return r; });
  }

  // ---------- "Install the app", in the footer and wherever a page has [data-install] ----------
  var ask = null, ios = /iPhone|iPad|iPod/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  function install() {
    if (ask) { ask.prompt(); ask = null; offer(); return; }
    var x = d.createElement('dialog'); x.className = 'c2ins';
    x.innerHTML = '<h3 style="margin:0 0 8px">Put Squareless Chess on your home screen</h3><ol><li>Open this site in Safari.</li><li>Tap <b>Share</b>.</li><li>Tap <b>Add to Home Screen</b>.</li></ol><form method="dialog"><button class="btn primary">OK</button></form>';
    x.addEventListener('close', function () { x.remove(); }); d.body.appendChild(x); x.showModal();
  }
  function offer() {
    var can = !installed() && (!!ask || ios), f = d.querySelector('footer.footer nav');
    if (f && !f.querySelector('[data-install]')) { var a = d.createElement('a'); a.href = '#'; a.textContent = 'Install the app'; a.setAttribute('data-install', ''); a.hidden = true; f.appendChild(a); }
    [].forEach.call(d.querySelectorAll('[data-install]'), function (e) { e.hidden = !can; });
  }
  root.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; offer(); });
  root.addEventListener('appinstalled', function () { ask = null; offer(); });
  d.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-install]'); if (b) { e.preventDefault(); install(); } });

  root.SquarelessOffline = { answer: answer, check: check, sync: sync, save: save, used: used, get state() { return state; }, saved: null };
  function begin() {
    if (SAVED) { show(SAVED.why); timer = setTimeout(check, SAVED.why === 'slow' ? 15000 : 3000); }
    else if (nav.onLine === false) show('away');
    else if (list().length) setTimeout(sync, 3000);
    if (root.C2 && root.C2.ready) root.C2.ready(function () { setTimeout(offer, 0); });
  }
  if (d.body) begin(); else d.addEventListener('DOMContentLoaded', begin);
  whenQuiet(start);
})(window);
