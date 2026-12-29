// The postbox: a little box by the house that lights up when a parcel is waiting, its panel, choosing a gift and a note,
// and opening one. The server decides everything (server/zoo.js: one parcel a day each way, taken from the giver's zoo);
// notes are shown as text and never as markup.
//   ZooGifts.init(tools)  .count(n) parcels waiting  .things(list, g, view, t, live)  .tap(x, y, view)  .menu(panel)  .open()
(function (root){
  'use strict';
  const G = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, T = A.T;
  const BOX = { x: 9, y: 6 }; // its tile, right of the front door; not for walking in sprites.js and places.js
  let H = null, waiting = 0, post = null;
  const $ = s => document.querySelector(s);
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const day = at => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  G.init = function (tools){ H = tools; };
  G.count = n => { if (Number.isInteger(n)) waiting = n; };

  // ---------- in the yard ----------
  function box(g, x, y, t, lit){
    if (lit){ // a warm glow that breathes slowly
      const k = 0.5 + 0.5 * Math.sin(t * 2);
      for (const [r, a] of [[15, 0.1], [11, 0.14], [8, 0.18]]){ g.fillStyle = `rgba(255,221,130,${(a + k * 0.08).toFixed(3)})`; g.beginPath(); g.arc(x + 8, y - 1, r + k * 1.5, 0, 7); g.fill(); }
    }
    if (root.ZooWorldArt) return g.drawImage(root.ZooWorldArt.postbox(lit), x - 8, y - 16); // world
    px(g, 'rgba(0,0,0,0.16)', x + 3, y + 14, 11, 2);
    px(g, '#5b3d2e', x + 6, y + 5, 4, 10); px(g, '#8a5a40', x + 7, y + 5, 2, 10);
    px(g, '#4a2f45', x + 1, y - 7, 14, 13); px(g, '#4a2f45', x + 2, y - 8, 12, 1); // outline
    px(g, '#ef7f9d', x + 2, y - 6, 12, 11); px(g, '#f8a8bd', x + 2, y - 7, 12, 3); px(g, '#d4607f', x + 2, y + 3, 12, 2);
    px(g, '#4a2f45', x + 4, y - 2, 8, 2); // the slot
    px(g, '#fff3d6', x + 6, y + 1, 2, 1); px(g, '#fff3d6', x + 9, y + 1, 2, 1); px(g, '#fff3d6', x + 6, y + 2, 5, 1); px(g, '#fff3d6', x + 7, y + 3, 3, 1); // a heart
    if (lit){ px(g, '#4a2f45', x + 5, y - 6, 8, 4); px(g, '#fffaf0', x + 6, y - 5, 6, 3); px(g, '#ff7aa2', x + 8, y - 4, 2, 1); px(g, '#4a2f45', x + 15, y - 8, 1, 8); px(g, '#ffcf5c', x + 16, y - 8, 4, 3); } // a letter showing, flag up
    else { px(g, '#4a2f45', x + 15, y - 1, 1, 4); px(g, '#ffcf5c', x + 15, y - 1, 4, 2); }
  }
  G.things = function (list, g, view, t, live){ if (view === 'yard') list.push({ y: (BOX.y + 1) * T - 1, f: () => box(g, BOX.x * T, BOX.y * T, t, live && waiting > 0) }); };
  G.tap = function (wx, wy, view){
    if (!H || view !== 'yard' || wx < BOX.x * T - 3 || wx > (BOX.x + 1) * T + 4 || wy < BOX.y * T - 12 || wy > (BOX.y + 1) * T + 2) return false;
    H.walk((BOX.x + 0.5) * T, (BOX.y + 1.5) * T, () => { H.me.dir = 'up'; G.open(); });
    return true;
  };
  G.menu = function (panel){
    const c = panel.querySelector('.chips'); if (!c) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (waiting ? ' primary' : ''); b.id = 'postBtn'; b.textContent = '\u{1F48C} ' + (waiting ? `Postbox: ${waiting} waiting` : 'Postbox');
    b.onclick = () => G.open(); c.appendChild(b);
  };

  // ---------- pictures ----------
  function picture(kind, item, size){
    const c = document.createElement('canvas'); let src;
    if (kind === 'decor' && Z.BY_DECOR[item]){ const q = root.ZooBuildArt.icon(item, size); q.classList.add('gift-pic'); return q; } // house
    else if (kind === 'outdoor' && Z.thing(kind, item)) { src = root.ZooThings.picture(item); if (src && src.lw) src = root.ZooCrisp.copy(src, 3); }
    else if (kind === 'food' && root.ZooMini && ZooMini.kit) src = ZooMini.kit.food(item);
    else if (kind === 'parcel'){ c.width = c.height = 16; const g = c.getContext('2d'); px(g, '#4a2f45', 1, 4, 14, 11); px(g, '#f2c48d', 2, 5, 12, 9); px(g, '#dca86c', 2, 12, 12, 2); px(g, '#ff7aa2', 7, 5, 2, 9); px(g, '#ff7aa2', 2, 8, 12, 1); px(g, '#d9567f', 4, 2, 3, 3); px(g, '#d9567f', 9, 2, 3, 3); px(g, '#ff9fbd', 5, 3, 1, 1); px(g, '#ff9fbd', 10, 3, 1, 1); px(g, '#d9567f', 7, 4, 2, 2); }
    else src = A.icon('happy');
    if (src){ c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); }
    const k = size / Math.max(c.width, c.height); c.className = 'gift-pic'; c.style.width = Math.round(c.width * k) + 'px'; c.style.height = Math.round(c.height * k) + 'px';
    return c;
  }
  const an = n => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n;
  function nameOf(g){
    if (g.kind === 'hearts') return g.n + (g.n === 1 ? ' heart' : ' hearts');
    if (g.kind === 'food'){ const f = Z.FOODS.find(x => x.id === g.item); return 'a basket of ' + (f ? f.name.toLowerCase() : 'something tasty'); }
    const d = Z.thing(g.kind, g.item); return d ? (/s$/.test(d.name) ? d.name.toLowerCase() : an(d.name.toLowerCase())) : 'a surprise';
  }

  // ---------- the panel ----------
  async function load(){ post = await H.api('/api/zoo/post'); waiting = post.inbox.length; return post; }
  G.open = async function (){
    let p; try { p = await load(); } catch (e) { return H.toast(e.message); }
    const e = H.esc, tx = o => o.sent ? `<p class="muted">You sent ${e(o.name)} ${e(nameOf(o.sent))} today. The next parcel can go tomorrow.</p>` : `<button class="btn primary" data-give="${o.id}">&#127873; Send ${e(o.name)} a gift</button>`;
    const el = H.sheet(`<div class="head"><h2>The postbox</h2><button class="x" data-close aria-label="Close">&times;</button></div>
      ${p.inbox.length ? `<h3>Waiting for you</h3><div class="list">${p.inbox.map(g => `<div class="row"><span data-parcel></span><span class="t"><b>A parcel from ${e(g.from)}</b><span>${day(g.at)}</span></span><button class="btn primary sm" data-unwrap="${e(g.id)}">Open</button></div>`).join('')}</div>` : '<p class="muted">No parcels just now. The box lights up when one comes.</p>'}
      <h3>Send something</h3>${p.people.length ? `<div class="gift-to">${p.people.map(tx).join('')}</div>` : '<p class="muted">There is nobody at the other end yet.</p>'}
      <div id="visits"></div>
      ${p.opened.length ? `<h3>Kept notes</h3><div class="list">${p.opened.map((g, i) => `<div class="row"><span data-kept="${i}"></span><span class="t"><b>${e(cap(nameOf(g)))}</b><span>From ${e(g.from)}, ${day(g.at)}</span>${g.note ? `<q class="gift-note">${e(g.note)}</q>` : ''}</span></div>`).join('')}</div>` : ''}`, 'post');
    el.querySelectorAll('[data-parcel]').forEach(s => s.replaceWith(picture('parcel', '', 44)));
    el.querySelectorAll('[data-kept]').forEach(s => { const g = p.opened[+s.dataset.kept]; s.replaceWith(picture(g.kind, g.item, 40)); });
    el.querySelectorAll('[data-give]').forEach(b => b.onclick = () => choose(p.people.find(o => o.id === +b.dataset.give)));
    el.querySelectorAll('[data-unwrap]').forEach(b => b.onclick = () => { b.disabled = true; unwrap(b.dataset.unwrap); });
    if (root.ZooVisit) ZooVisit.section(el.querySelector('#visits'), p);
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  async function unwrap(id){
    let j; try { j = await H.api('/api/zoo/post/open', { id }); } catch (e) { H.toast(e.message); return G.open(); }
    H.take(j);
    if (!j.ok){ H.toast(j.error); M.sfx('nope'); return G.open(); }
    const g = j.parcel, e = H.esc; M.sfx('love');
    const where = g.kind === 'decor' ? 'It is in your storeroom. Go inside and tap Decorate to put it out.' : g.kind === 'outdoor' ? 'It is in the shed. Out in the yard, open Things to do and tap Decorate to put it out.' : g.kind === 'food' ? `Shared out: ${g.fed} ${g.fed === 1 ? 'animal' : 'animals'} had a bite.` : 'Added to your hearts.';
    const back = post && post.people.find(o => o.name === g.from && !o.sent);
    const el = H.sheet(`<div class="gift-open"><div class="gift-big" id="giftBig"></div><h2>${e(g.from)} sent you ${e(nameOf(g))}!</h2>${g.note ? `<p class="gift-paper">${e(g.note)}</p>` : ''}<p class="muted">${where}</p>
      <div class="chips">${back ? '<button class="btn primary" id="giveBack">Send something back</button>' : ''}<button class="btn" id="giftDone">Thank you!</button></div></div>`, 'parcel');
    el.querySelector('#giftBig').appendChild(picture(g.kind, g.item, 96));
    el.querySelector('#giftDone').onclick = () => waiting ? G.open() : H.close();
    if (back) el.querySelector('#giveBack').onclick = () => choose(back);
    if (H.state().events.length) H.events(); // a gift can finish a step of the story
  }

  // ---------- choosing one ----------
  function choose(to, was = { kind: 'hearts', item: '', n: 10, note: '' }){
    const S = H.state(), e = H.esc, pick = Object.assign({}, was);
    const sheds = [['decor', Z.DECOR], ['outdoor', root.ZooPlaces.OUTDOOR]], things = sheds.flatMap(([kind, list]) => list.filter(d => Z.canGive(S, d.id, kind)).map(d => ({ kind, d, left: Z.spare(S, d.id, kind) }))), foods = Z.FOODS.filter(f => Z.GIFT.basket.includes(f.id));
    const el = H.sheet(`<div class="head"><h2>A gift for ${e(to.name)}</h2><button class="x" data-close aria-label="Close">&times;</button></div>
      <div class="tabs"><button type="button" data-kind="hearts">Hearts</button><button type="button" data-kind="food">Food</button><button type="button" data-kind="decor">Things</button></div>
      <div id="giftList"></div>
      <h3><label for="giftNote">A note</label></h3><textarea id="giftNote" class="gift-write" rows="3" maxlength="${Z.GIFT.note}" placeholder="Something short and kind (you can leave it empty)"></textarea>
      <div class="gift-foot"><span class="muted" id="giftLeft"></span><button class="btn primary" id="giftSend" type="button">Send</button></div>`, 'give');
    const note = el.querySelector('#giftNote'), left = el.querySelector('#giftLeft'), send = el.querySelector('#giftSend'), list = el.querySelector('#giftList');
    const count = () => { left.textContent = (Z.GIFT.note - note.value.length) + ' letters left'; };
    note.value = pick.note; note.oninput = count; count();
    let tab = pick.kind; const chosen = it => (it.kind || tab) === pick.kind && (tab === 'hearts' ? it.n === pick.n : it.item === pick.item);
    function show(){
      el.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === tab));
      list.innerHTML = '';
      const p = document.createElement('p'); p.className = 'muted';
      p.textContent = tab === 'hearts' ? `You have ${S.hearts}. They come out of your own.` : tab === 'food' ? 'Everyone in their zoo gets a bite.' : things.length ? 'From your storeroom. It moves to theirs.' : 'You have nothing spare in the storeroom. Put something away, or find something at the exchange, and it can go in a parcel.';
      const grid = document.createElement('div'); grid.className = 'gift-grid';
      const items = tab === 'hearts' ? [5, 10, 25, Z.GIFT.hearts].map(n => ({ n, item: '', label: String(n), off: S.hearts < n })) : tab === 'food' ? foods.map(f => ({ n: 1, item: f.id, label: f.name })) : things.map(({ kind, d, left }) => ({ n: 1, kind, item: d.id, label: d.name + (left > 1 ? ' \u00D7' + left : '') }));
      for (const it of items){
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gift-item'; b.disabled = !!it.off;
        const on = chosen(it); b.classList.toggle('on', on && !it.off); b.setAttribute('aria-pressed', on && !it.off);
        const s = document.createElement('span'); s.textContent = it.label; b.append(picture(it.kind || tab, it.item, 44), s);
        b.onclick = () => { pick.kind = it.kind || tab; pick.n = it.n; pick.item = it.item; M.sfx('tap'); show(); }; grid.appendChild(b);
      }
      list.append(p, grid);
      const ready = items.some(it => !it.off && chosen(it));
      send.disabled = !ready; send.textContent = ready ? 'Send ' + nameOf(pick) : 'Pick something first';
    }
    el.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { tab = pick.kind = b.dataset.kind; pick.item = ''; pick.n = pick.kind === 'hearts' ? 10 : 1; show(); });
    show();
    send.onclick = async () => {
      send.disabled = true;
      const body = { to: to.id, kind: pick.kind, note: note.value }; if (pick.kind === 'hearts') body.n = pick.n; else body.item = pick.item;
      let j; try { j = await H.api('/api/zoo/post/send', body); } catch (er) { H.toast(er.message); send.disabled = false; return; }
      H.take(j);
      if (!j.ok){ H.toast(j.error); M.sfx('nope'); send.disabled = false; return; }
      M.sfx('sparkle'); H.toast('Off it goes! ' + to.name + ' will see the postbox light up.'); G.open();
    };
  }
  root.ZooGifts = G;
})(window);
