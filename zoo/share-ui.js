// The page's side of zoo/share.js: borrowing at the exchange, what is on loan, and the neighbours' shelf. window.ZooShareUI.
//   attach(tools)   once, from game.js: {state, act, now, toast, sheet, esc, PANELS, pic}. Adds the panel 'shelf' (the errand 'share' opens it too)
//   strip(kind, again)   for the top of the exchange: the shelf, and whatever is on loan. again(): draws the exchange anew
//   lend(kind, id)       the small button under a thing, or null when it is not lent out
// The server decides everything; this asks and shows. Calm on purpose: two rows and one small button, nothing blinks and nothing counts down.
(function (root){
  'use strict';
  const U = {}, Z = root.ZooSim, SH = Z.share, M = root.ZooMusic; let G = null, more = false;
  const doc = root.document, S = () => G.state(), make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, f) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = f; return b; }, picture = (o, px) => root.ZooDays.picture({ kind: o.kind, id: o.item || o.id }, px);
  const WHO = { z: ['Lalla Zohra', 'zohra'], w: ['Wren', 'post'], o: ['Olive', 'kid'], n: ['', 'tell'] };

  // ---------- at the exchange ----------
  U.lend = function (kind, id, again){
    if (!SH.lendable(kind, id)) return null; const b = button('btn sm', 'Borrow', async () => { b.disabled = true; if (await G.act({ type: 'share-borrow', kind, item: id }, true)){ M.sfx('love'); G.toast('It is yours for as long as you like. Nobody is counting.'); again(); } else b.disabled = false; });
    b.disabled = S().share.loans.length >= SH.LOANS; return b;
  };
  U.strip = function (again){
    const s = S(), box = make('div', 'sh-top'), row = button('row', '', () => { M.sfx('open'); shelf(); }), t = make('span', 't');
    t.append(make('b', '', 'The neighbours\u2019 shelf'), make('span', '', SH.parcel(s, G.now()) ? 'Somebody left something for you.' : 'Leave what you can spare. Take what you need.')); row.append(root.ZooDays.picture({ kind: 'dish', id: 'couscous' }, 44), t); box.append(row);
    for (const l of s.share.loans){
      const d = Z.thing(l.kind, l.item), r = make('div', 'row sh-loan'), w = make('span', 't'); w.append(make('b', '', d.name), make('span', '', 'On loan. Keep it as long as you like.'));
      const keep = button('btn sm', '', async () => { if (await G.act({ type: 'share-keep', u: l.u }, true)){ M.sfx('coin'); G.toast('Bsaha! It is yours now.'); again(); } }); keep.innerHTML = '&#10084; ' + d.price; keep.disabled = s.hearts < d.price; keep.setAttribute('aria-label', 'Make it yours for ' + d.price + ' hearts');
      r.append(picture(l, 40), w, keep, button('btn sm', 'Return', async () => { if (await G.act({ type: 'share-return', u: l.u })){ M.sfx('tap'); G.toast('Back it goes. Somebody else will be glad.'); again(); } })); box.append(r);
    }
    return box;
  };

  // ---------- the neighbours' shelf ----------
  let said = null;
  function shelf(again){
    if (!again){ said = null; more = false; } const s = S(), at = G.now(), p = SH.parcel(s, at), left = SH.left(s, at);
    const el = G.sheet('<div class="head"><h2>The neighbours\u2019 shelf</h2><button class="x" data-close aria-label="Close">&times;</button></div>', 'shelf');
    if (said){ const q = make('div', 'sh-said'), w = WHO[said.who], l = make('p'); q.setAttribute('role', 'status'); if (w[0]) q.append(make('b', '', w[0])); q.append(l); if (said.got) q.append(said.got); if (said.hearts) q.append(make('small', 'muted', said.hearts)); el.append(q);
      if (root.ZooChat && !said.read && !said.got) root.ZooChat.say(l, said.text, w[1]); else l.textContent = said.text; root.setTimeout(() => { if (said) said.read = true; }, 400); }
    if (p && !said){ const c = make('div', 'sh-parcel'); c.append(make('p', '', '\u201C' + p.note + '\u201D'), button('btn primary', 'Take it', async () => { const r = await G.act({ type: 'share-take' }, true); if (r){ M.sfx('stars'); const g = make('div', 'sh-got'); g.append(picture(r.got, 72)); said = { who: 'n', text: root.ZooDays.made(r.got), got: g }; shelf(true); } })); el.append(c); }
    el.append(make('h3', '', 'Leave something'));
    const leave = (o, hearts) => async () => { const r = await G.act({ type: 'share-leave', kind: o.kind, item: o.item }, true); if (r){ M.sfx('love'); said = { who: r.line[0], text: r.line[1], hearts: !r.hearts ? '' : r.own ? 'The ' + r.hearts + ' hearts in it come back to you.' : '+' + r.hearts + ' hearts.' }; shelf(true); } };
    const list = make('div', 'list'), all = [{ kind: 'food', item: 'fruit', name: 'A basket from the garden' }].concat(SH.leavable(s)), shown = more ? all : all.slice(0, 5);
    for (const o of shown){ const b = button('row', '', leave(o)), t = make('span', 't'); t.append(make('b', '', o.name + (o.n > 1 ? ' \u00D7' + o.n : '')), make('span', '', o.hearts ? 'You have one to spare. The ' + o.hearts + ' hearts in it come back to you.' : o.kind === 'food' ? 'There is always enough in the garden.' : o.kind === 'dish' ? 'One portion, still warm.' : 'Somebody will be so pleased.')); b.append(o.kind === 'food' ? root.ZooDays.picture({ kind: 'dish', id: 'basket' }, 44) : picture(o, 44), t); list.append(b); }
    el.append(list); if (all.length > shown.length) el.append(button('btn', 'Show all', () => { more = true; shelf(true); }));
    el.append(make('p', 'muted', left ? 'Whoever needs it takes it. Nobody writes it down.' : 'You have had all of today\u2019s hearts for this. The shelf is still glad of anything.'));
  }
  U.attach = function (tools){ G = tools; G.PANELS.shelf = shelf; };
  root.ZooShareUI = U;
})(typeof self !== 'undefined' ? self : this);
