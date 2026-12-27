// Visiting: looking round the other keeper's zoo when they have opened their gate. Read only: the server sends a copy to
// look at, the page's own actions are off (zoo/game.js act), and the gate is asked again every few seconds, so a visit ends
// when it closes.
//   ZooVisit.init(tools)  .section(el, post) the part in the postbox panel  .go(id, name)  .home()  .pet(animal)
(function (root){
  'use strict';
  const V = {}, Z = root.ZooSim, M = root.ZooMusic, AGAIN = 8000;
  let H = null, at = null, bar = null, timer = 0, sync = 0, missed = 0;
  V.init = function (tools){
    H = tools;
    document.addEventListener('visibilitychange', () => { if (at && !document.hidden) look(); });
  };

  V.section = function (el, p){
    const e = H.esc, who = p.people.length === 1 ? p.people[0].name : 'The people you let in';
    if (!p.people.length){ el.remove(); return; }
    el.innerHTML = `<h3>Visiting</h3>
      <button class="gate" type="button" role="switch" aria-checked="${p.open}" id="gateBtn"><span class="t"><b>Open my gate</b><span>${e(who)} can look round your zoo. Looking changes nothing.</span></span><i></i></button>
      <div class="gift-to">${p.people.map(o => o.open ? `<button class="btn mint" type="button" data-visit="${o.id}">&#127795; Visit ${e(o.name)}\u2019s zoo</button>` : `<p class="muted">${e(o.name)}\u2019s gate is closed just now.</p>`).join('')}</div>`;
    const g = el.querySelector('#gateBtn');
    g.onclick = async () => {
      g.disabled = true;
      try { const j = await H.api('/api/zoo/gate', { open: !p.open }); p.open = j.open; g.setAttribute('aria-checked', String(j.open)); M.sfx(j.open ? 'open' : 'close'); H.toast(j.open ? 'Your gate is open.' : 'Your gate is closed. Nobody can look in.'); } catch (er) { H.toast(er.message); }
      g.disabled = false;
    };
    el.querySelectorAll('[data-visit]').forEach(b => b.onclick = () => { b.disabled = true; V.go(+b.dataset.visit); });
  };

  // {state, keeper}, or {closed: words} when the server says no, or null when it could not be reached
  async function ask(id){
    try { const r = await fetch('/api/zoo/visit/' + id, { credentials: 'same-origin' }), j = await r.json(); return r.ok ? j : r.status >= 500 || r.status === 429 ? null : { closed: j.error || 'Their gate is closed just now.' }; } catch (e) { return null; }
  }
  V.go = async function (id){
    if (at) return;
    const j = await ask(id); if (at) return;
    if (!j || j.closed) return H.toast(j ? j.closed : 'Something went wrong. Try again.');
    at = { id, name: j.keeper }; missed = 0;
    M.sfx('open'); document.body.classList.add('visiting'); H.lookAt(j.state);
    bar = document.createElement('div'); bar.className = 'visit-bar';
    bar.innerHTML = `<span class="t"><b>${H.esc(at.name)}\u2019s zoo</b><span>Just looking. Tap an animal to say hello.</span></span><button class="btn sm" type="button" id="visitMap" aria-label="Map">&#128506;</button><button class="btn sm" type="button" id="visitIn"></button><button class="btn primary sm" type="button" id="visitHome">Go home</button>`;
    document.body.appendChild(bar);
    const side = bar.querySelector('#visitIn'), label = () => { const w = { yard: 'Go inside', house: 'Go outside', nursery: 'Downstairs' }[H.view()] || 'To the yard'; if (side.textContent !== w) side.textContent = w; };
    side.onclick = () => { H.close(); H.leave(); label(); }; label(); bar.querySelector('#visitMap').onclick = () => H.map();
    bar.querySelector('#visitHome').onclick = () => V.home();
    sync = setInterval(label, 300); timer = setInterval(() => { if (!document.hidden) look(); }, AGAIN);
  };
  async function look(){
    const was = at, j = await ask(was.id); if (at !== was) return;
    if (j && j.closed) return V.home(was.name + '\u2019s gate has closed. Time to go home.');
    if (!j){ if (++missed >= 3) V.home('The way there is lost. Back home for now.'); return; }
    missed = 0; H.lookAt(j.state);
  }
  V.home = async function (why){
    if (!at) return;
    clearInterval(timer); clearInterval(sync); at = null; bar.remove(); document.body.classList.remove('visiting');
    H.lookAt(null); if (why) H.toast(why);
    try { H.take(await H.api('/api/zoo/state')); await H.events(); } catch (e) {} // what happened at home meanwhile
  };
  V.pet = function (a){
    const e = H.esc, m = Z.mood(a), n = V.pet.n = (V.pet.n || 0) + 1;
    const AL = root.ZooAlbum; if (AL){ const el = H.sheet(AL.top(a, { mood: e(H.moods[m] || ''), good: ['happy', 'ok'].includes(m), line: Z.lineOf(a, n) }), 'visit'); AL.mount(el, a, false); return; }
    const el = H.sheet(`<div class="head"><span class="muted">${e(Z.kindName(a))}</span><button class="x" data-close aria-label="Close">&times;</button></div>
      <div class="pet"><div class="pic" id="visitPic"></div><div class="who"><div class="name"><span>${e(a.name || 'No name yet')}</span></div><span class="mood ${['happy', 'ok'].includes(m) ? '' : 'bad'}">${e(H.moods[m] || '')}</span>
      <p class="muted">${Z.STAGES[a.stage]} \u00B7 <b>${e(Z.natureOf(a).name || '')}</b></p><p>\u201C${e(Z.lineOf(a, n))}\u201D</p></div></div>`, 'visit');
    el.querySelector('#visitPic').appendChild(H.pic(a.genes, a.stage, 112, m === 'wilting'));
  };
  V.active = () => !!at;
  root.ZooVisit = V;
})(window);
