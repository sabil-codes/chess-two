// The card after a game: what it changed on the ladder, one true thing worth remembering, quests it finished, the
// score between you, and a one-tap rematch. Loaded by the game page (chess-two/index.html), which calls:
//   SquarelessAfterGame.over({G, side, online: {id, mode, rated, opponent, arena} | null, story, rematch(challengeId, mode), again()})
//   SquarelessAfterGame.clear()   when a new game starts
//   SquarelessAfterGame.asked(c)  the player you just played has an open challenge to you (null: not any more)
// Everything it says comes from the server's record of the game (server/quests.js), or for games against the computer
// from the board itself. It only draws; it never changes a game.
(() => {
  'use strict';
  const A = window.SquarelessAfterGame = {}, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = `
.ag{display:grid;gap:9px;margin:10px 0 12px;text-align:left}
.ag:empty,.ag-act:empty{display:none}
.ag-l{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:3px 10px;align-items:center}
.ag-l .gl{grid-area:1/1/3/2;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;font-size:23px;line-height:1;color:var(--c);background:rgba(255,255,255,.06);border:1px solid var(--c)}
.ag-l b{font-size:15px}.ag-l .d{font-weight:700;font-variant-numeric:tabular-nums}.ag-l .d.up{color:#5cc28f}.ag-l .d.dn{color:var(--muted)}
.ag-l .n{grid-column:2/4;font-size:12px;color:var(--muted)}
.ag-bar{grid-column:1/4;height:7px;border-radius:9px;background:rgba(0,0,0,.35);overflow:hidden}.ag-bar i{display:block;height:100%;background:var(--c);border-radius:9px;transition:width .9s cubic-bezier(.2,.8,.2,1)}
.ag-m{font-size:14px;font-weight:600;line-height:1.35}.ag-m.good{color:#f1c96a}
.ag-q{display:flex;flex-wrap:wrap;gap:6px}.ag-q span{font-size:12px;font-weight:600;padding:4px 9px;border-radius:99px;border:1px solid rgba(92,194,143,.4);color:#5cc28f}
.ag-s{font-size:12px;color:var(--muted);line-height:1.4}
.ag-up{animation:agup .7s cubic-bezier(.3,1.6,.5,1)}@keyframes agup{0%{transform:scale(.6);opacity:0}}
.ag-act{display:inline-block;margin:0 0 0 8px}
.overlay.has-ag>.card{max-height:calc(100% - 4px);overflow:auto;width:330px;max-width:100%}
@container (max-height:460px){.has-ag .ov-pose,.has-ag .quip,.has-ag .ov-word{display:none}.overlay.has-ag>.card{padding:14px 16px}.has-ag #ov-text{margin:4px 0;font-size:14px}.has-ag h2{font-size:20px;margin:0}}
@media (prefers-reduced-motion:reduce){.ag-bar i{transition:none}.ag-up{animation:none}}`;
  const el = id => document.getElementById(id), POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let token = 0, low = 0, high = 0;

  function boxes(){
    if (el('ag')) return;
    const s = document.createElement('style'); s.textContent = css; document.head.append(s);
    const d = document.createElement('div'); d.className = 'ag'; d.id = 'ag'; d.setAttribute('aria-live', 'polite');
    el('ov-btn').before(d);
    const a = document.createElement('div'); a.className = 'ag-act'; a.id = 'ag-act'; el('ov-btn').after(a);
  }
  A.clear = () => { token++; low = high = 0; if (el('ag-asked')) el('ag-asked').remove(); const o = el('overlay'); if (o) o.classList.remove('has-ag'); if (el('ag')){ el('ag').innerHTML = ''; el('ag-act').innerHTML = ''; } };
  // White's best and worst material balance, watched twice a second for games against the computer
  A.watch = G => { let v = 0; for (const p of G.pieces) if (p.alive) v += p.side === 'w' ? POINTS[p.type] : -POINTS[p.type]; low = Math.min(low, v); high = Math.max(high, v); };
  setInterval(() => { const C = window.ChessTwo; if (C && C.G && C.G.st.running && !C.G.st.over) A.watch(C.G); }, 500);

  const WHY = { half: 'Three losses in a row, so this one cost half.', floor: 'You keep your tier.', pawn: 'Pawns never lose points.', run: '+5 for your winning run.', repeat: 'Only the first 5 games a day against the same person count here.' };
  function ladder(l){
    const r = l.after, up = l.up, sign = l.delta > 0 ? '+' + l.delta : String(l.delta).replace('-', '\u2212');
    const near = r.need && r.need <= 25 && !up ? `Just ${r.need} points from ${r.next}.` : r.need ? `${r.need} points to ${r.next}` : `${r.into} points into King`;
    const why = l.why.map(w => WHY[w]).filter(Boolean)[0];
    const from = l.after.label === l.before.label && r.need ? l.before.into : 0;
    return `<div class="ag-l${up ? ' ag-up' : ''}" style="--c:${esc(r.color)}"><span class="gl" aria-hidden="true">${r.glyph}</span><b>${up ? (l.tierUp ? 'New tier: ' : 'Promoted to ') : ''}${esc(r.label)}</b>
      <span class="d ${l.delta > 0 ? 'up' : 'dn'}">${sign}</span><span class="n">${esc(why || near)}</span><span class="ag-bar" aria-hidden="true"><i data-w="${r.need ? r.into : 100}" style="width:${from}%"></i></span></div>`;
  }
  const GOOD = new Set(['comeback', 'upset', 'run', 'save']);
  function show(n, o){
    const me = n.score, left = n.today ? n.today.quests.filter(q => !q.done).length : 0, bits = [];
    if (n.ladder) bits.push(ladder(n.ladder));
    if (n.moment) bits.push(`<div class="ag-m${GOOD.has(n.moment.type) ? ' good' : ''}">${esc(n.moment.text)}</div>`);
    if (n.quests && n.quests.length) bits.push(`<div class="ag-q">${n.quests.map(q => `<span>\u2713 ${esc(q.text)} ${q.coins ? '+' + q.coins + ' Coins' : '+' + q.xp + ' XP'}</span>`).join('')}</div>`);
    const small = [];
    if (me && me.w + me.l + me.d > 1) small.push(`You ${me.w} \u2013 ${me.l} ${esc(n.opponent)}${me.d ? `, ${me.d} drawn` : ''}.`);
    if (n.breakMin) small.push(`You have played for ${n.breakMin} minutes. A good spot for a break: everything here is saved.`);
    else if (n.ladder && n.ladder.run <= -3) small.push('A tough run. The next loss costs half, or the <a href="/daily">daily puzzle</a> is a nice change.');
    else if (n.today && !n.quests.length && left) small.push(`${left} ${left === 1 ? 'quest' : 'quests'} left today, if you like.`);
    if (small.length) bits.push(`<div class="ag-s">${small.join(' ')}</div>`);
    addFriend(n);
    el('ag').innerHTML = bits.join(''); el('overlay').classList.add('has-ag');
    requestAnimationFrame(() => requestAnimationFrame(() => { for (const i of document.querySelectorAll('#ag [data-w]')) i.style.width = i.dataset.w + '%'; }));
    if (n.ladder && n.ladder.tierUp && window.SquarelessSfx) try { SquarelessSfx.play('levelup'); } catch (e) {}
  }
  function rematch(o){
    const b = document.createElement('button'); b.id = 'ag-rematch'; b.textContent = 'Rematch'; el('ag-act').append(b);
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const r = await fetch('/api/rematch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: o.online.opponent, mode: o.online.mode, rated: o.online.rated }) });
        const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Couldn\u2019t ask for a rematch.');
        o.rematch(d.id, o.online.mode);
      } catch (e) { b.textContent = e.message; }
    });
  }
  // someone you played and don't know yet (n.stranger, server/quests.js): one press sends them a friend request
  function addFriend(n){
    if (!n.stranger || el('ag-add')) return;
    const b = document.createElement('button'); b.id = 'ag-add'; b.textContent = 'Add friend'; b.title = 'Send ' + n.opponent + ' a friend request'; el('ag-act').append(b);
    b.addEventListener('click', async () => { b.disabled = true;
      try { const r = await fetch('/api/friends/' + encodeURIComponent(n.opponent), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), d = await r.json(); b.textContent = !r.ok ? 'Not possible' : d.status === 'friends' ? 'Friends now' : 'Request sent'; if (!r.ok) b.title = d.error || ''; }
      catch (e) { b.disabled = false; } });
  }
  // the player you just played asked for a rematch first (c: their open challenge, or null when it is gone)
  let askedBy = '';
  A.asked = c => {
    const b = el('ag-rematch'); if (!b || b.disabled) return;
    const who = c ? c.from.username : ''; if (who === askedBy) return;
    askedBy = who; b.textContent = who ? 'Accept rematch' : 'Rematch';
    let p = el('ag-asked'); if (!p){ p = document.createElement('div'); p.id = 'ag-asked'; p.className = 'ag-m good'; p.setAttribute('role', 'status'); el('ov-btn').before(p); }
    p.textContent = who ? who + ' wants a rematch.' : ''; p.hidden = !who;
    if (who && window.SquarelessSfx) try { SquarelessSfx.play('select'); } catch (e) {}
  };
  // trophies this game (or anything since) just earned, as one more line on the card (server/trophies.js)
  async function trophies(mine){
    try {
      const r = await fetch('/api/trophies/seen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); if (!r.ok || mine !== token) return;
      const got = (await r.json()).seen || []; if (!got.length) return;
      const d = document.createElement('div'); d.className = 'ag-m good ag-up';
      d.innerHTML = `New trophy: ${got.slice(0, 3).map(t => esc(t.name)).join(', ')}${got.length > 3 ? ` and ${got.length - 3} more` : ''}. <a href="/trophies">See them</a>`;
      el('ag').append(d);
    } catch (e) {}
  }
  A.over = async o => {
    boxes(); const mine = ++token; askedBy = '';
    el('ag').innerHTML = ''; el('ag-act').innerHTML = '';
    if (!o.online){ // against the computer: only what the board showed
      if (!o.side) return;
      const st = o.G.st, res = st.over === 'draw' ? .5 : st.over === o.side ? 1 : 0, lo = o.side === 'w' ? low : -high, hi = o.side === 'w' ? high : -low;
      const text = res === 1 && lo <= -4 ? `Comeback! You were ${-lo} points of material down and still won.` : res === 0 && hi >= 4 ? `So close: you were ${hi} points of material ahead at one point.` : '';
      if (text){ el('ag').innerHTML = `<div class="ag-m${res ? ' good' : ''}" style="text-align:center">${text}</div>`; el('overlay').classList.add('has-ag'); }
      return;
    }
    if (!o.online.arena) rematch(o); // a tournament picks the next opponent (site/tournament-play.js)
    // the server saves the game just after it says the game is over, so ask again if it isn't there yet
    for (const wait of [150, 500, 1200, 2500]){
      await new Promise(r => setTimeout(r, wait)); if (mine !== token) return;
      try { const r = await fetch('/api/after-game?id=' + encodeURIComponent(o.online.id)); if (r.ok){ const n = await r.json(); if (mine === token){ show(n, o); trophies(mine); } return; } if (r.status !== 404) return; } catch (e) { return; }
    }
  };
  // R: straight into the next game from the result card
  addEventListener('keydown', e => {
    if ((e.key !== 'r' && e.key !== 'R') || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const o = el('overlay'), C = window.ChessTwo; if (!o || o.hidden || !C || !C.G || !C.G.st.over || el('ov-btn').hidden) return;
    e.preventDefault(); el('ov-btn').click();
  });
})();
