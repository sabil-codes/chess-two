// Talking with an animal: its picture, a speech bubble that types itself out, questions to tap, a box for her own words, and
// what it remembers. Also the small things animals say by themselves. What is said comes from the server (POST /api/zoo/talk):
// the rules in zoo/talk.js, sometimes in the words of the small model there. This file only shows it.
//   ZooTalk.button(pet)   the Talk button for an animal's page (null on a visit)      ZooTalk.feeling(pet)   "Feeling cosy: ..."
//   ZooTalk.card(panel, pet)   puts both on the old card, unless they are there already   ZooTalk.open(id)   ZooTalk.muse(id?)   one says something now
(function (root){
  'use strict';
  const V = {}, Z = root.ZooSim, TK = Z.talk, W = Z.TK.W, calm = () => root.ZooSettings.calm();
  const FACES = { happy: '\u{1F60A}', sleepy: '\u{1F634}', sad: '\u{1F97A}', hungry: '\u{1F924}', sick: '\u{1F912}', excited: '\u{1F929}', shy: '\u263A\uFE0F', love: '\u{1F970}', worried: '\u{1F61F}', calm: '\u{1F60C}' };
  const ASKS = Object.keys(W.ASKS), HEAVY = ['crisis', 'hard', 'grief'], MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3M8.5 21.5h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  let H = null, at = null, typing = 0, ears = false, softUntil = 0, ear = null; const born = Date.now(), lately = [];
  const soft = () => Date.now() < softUntil, hints = () => ({ mins: Math.floor((Date.now() - born) / 6e4), hour: new Date(H.now()).getHours(), soft: soft() });
  const pet = id => { const s = H.state(); return s && s.animals.find(a => a.id === id); }, nameOf = a => a.name || Z.kindName(a), el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };

  V.attach = function (tools){ H = tools; clearTimeout(V.timer); V.timer = setTimeout(round, 15000); };
  V.feeling = a => H && a ? root.ZooFeel ? root.ZooFeel.line(a) : TK.shortFeeling(H.state(), a, H.now()) : '';
  V.button = function (a){
    if (!H || H.away()) return null;
    const b = el('button', 'btn mint talk-btn'); b.type = 'button'; b.innerHTML = '<i aria-hidden="true">&#128172;</i>Talk'; b.setAttribute('aria-label', 'Talk with ' + nameOf(a));
    b.onclick = () => V.open(a.id); return b;
  };
  V.card = function (p, a){
    if (!H || H.away() || p.querySelector('.talk-btn')) return;
    const acts = p.querySelector('.acts'), line = p.querySelector('#petLine'); if (!acts) return;
    const b = V.button(a); b.classList.add('talk-wide'); acts.before(b);
    if (line && !root.ZooFeel && !p.querySelector('.talk-feels')) line.before(el('p', 'muted talk-feels', V.feeling(a)));
  };

  // the high definition picture when it is there, with the face of the feeling; the old one otherwise
  function picture(a, mood, want){
    const size = want || Math.min(190, Math.round(root.innerHeight * 0.24)), c = root.ZooHD ? root.ZooHD.canvas(a.genes, a.stage, size, { mood, pose: 'front' }) : H.pic(a.genes, a.stage, size);
    let x = c; if (root.ZooHD){ x = document.createElement('canvas'); x.width = c.width; x.height = c.height; x.getContext('2d').drawImage(c, 0, 0); } // a kept canvas may be on the page behind this one too
    x.style.width = x.style.height = (c.hd ? c.width / Math.min(3, Math.max(1, root.devicePixelRatio || 1)) : size) + 'px'; // whole dots, never stretched
     x.setAttribute('role', 'img'); x.setAttribute('aria-label', nameOf(a)); return x;
  }

  // ---------- the page ----------
  V.open = function (id){
    const a = pet(id); if (!a || H.away()) return;
    hearNoMore(); const p = H.sheet('', 'talk'); p.classList.add('talk'); at = { id, wait: false, turn: 0, asked: [] };
    const f = feelNow(a);
    p.innerHTML = `<div class="head"><button class="btn sm talk-back" type="button">&#8592; Back</button><h2></h2><button class="x" type="button" aria-label="Close">&times;</button></div>
      <p class="talk-you" hidden></p><div class="talk-say" aria-hidden="true"><span></span></div><p class="talk-live" role="status" aria-live="polite"></p>
      <div class="talk-pic"></div><p class="talk-mood"></p><div class="talk-help" hidden></div><div class="talk-rest" hidden></div>
      <div class="talk-ear" hidden><button class="talk-mic" type="button"><s></s>${MIC}</button><p class="talk-hear" role="status"></p><button class="btn sm talk-stop" type="button" hidden>Never mind</button><div class="talk-ok" hidden></div></div>
      <div class="talk-asks"></div>
      <form class="field talk-form"><input id="talkSay" maxlength="${Z.TK.SAY_MAX}" autocomplete="off" enterkeyhint="send"><button class="btn primary" type="submit">Send</button></form><button class="chip talk-rose" type="button">&#127801; A quiet moment by the roses</button>
      <details class="talk-mem"><summary></summary><ul></ul><p class="muted">It only keeps small, happy things you tell it, like a favourite colour. The cross makes it forget one.</p></details>`;
    p.querySelector('h2').textContent = nameOf(a); p.querySelector('.talk-back').onclick = () => { H.sfx('tap'); H.pet(id); }; p.querySelector('.x').onclick = () => H.close();
    const input = p.querySelector('#talkSay'); input.placeholder = 'Write to ' + nameOf(a); input.setAttribute('aria-label', input.placeholder);
    input.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); input.addEventListener('input', () => { if (root.ZooChat) root.ZooChat.key(); }); // letters are letters here, not the game's keys
    p.querySelector('form').onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t && !at.wait){ input.value = ''; send(p, { say: t }); } };
    p.querySelector('.talk-say').onclick = () => { typing = 0; }; p.querySelector('.talk-rose').onclick = () => roses(id); p.querySelector('.talk-mic').onclick = () => ear ? ear.finish() : hear(p); p.querySelector('.talk-stop').onclick = hearNoMore;
    face(p, a, f); asks(p); album(p, a, TK.album(H.state(), a, H.now()));
    mic(p); send(p, { open: true }); // it begins with a warm word for her
  };
  const feelNow = a => { const f = TK.feel(H.state(), a, H.now()), x = root.ZooFeel && root.ZooFeel.of(a); return x ? Object.assign({}, f, { word: x.name, mood: x.mood, why: x.why }) : f; }; // feelings: the same face here as in the zoo
  const here = (p, turn) => at && at.turn === turn && p.isConnected && p.querySelector('.talk-say');
  function face(p, a, f){ p.querySelector('.talk-pic').replaceChildren(picture(a, f.mood)); const m = p.querySelector('.talk-mood'); m.replaceChildren(root.ZooFeel && root.ZooFeel.markOf(f.mood) || el('span', '', FACES[f.mood] || ''), document.createTextNode(['crisis', 'hard', 'grief'].includes(f.route) ? ' Right here with you' : f.id === 'ears' ? ' All ears' : ' Feeling ' + f.word)); m.firstChild.setAttribute('aria-hidden', 'true'); }
  // three questions at a time: how it feels, what it remembers, and a third that changes
  function asks(p){
    const box = p.querySelector('.talk-asks'), rest = ASKS.filter(k => k !== 'feel' && k !== 'remember'), third = rest[(at.asked.length + at.id) % rest.length];
    box.replaceChildren(...['feel', 'remember', third].map(k => { const b = el('button', 'chip', W.ASKS[k]); b.type = 'button'; b.dataset.ask = k; b.onclick = () => { if (!at.wait){ at.asked.push(k); send(p, { ask: k }); } }; return b; }));
  }
  function album(p, a, list){
    const d = p.querySelector('.talk-mem'), ul = d.querySelector('ul'); d.querySelector('summary').textContent = 'What ' + nameOf(a) + ' remembers (' + list.length + ')';
    ul.replaceChildren(...list.map(x => {
      const li = el('li'), t = el('span', 't', x.text); li.append(t); if (x.when) t.append(el('small', '', x.when));
      if (x.told){ const b = el('button', 'talk-forget', '\u00D7'); b.type = 'button'; b.setAttribute('aria-label', 'Forget: ' + x.text); b.onclick = async () => { b.disabled = true; const r = await H.act({ type: 'talk-forget', id: a.id, v: x.told }, true); if (r && at && p.isConnected) album(p, a, r.album); else b.disabled = false; }; li.append(b); }
      return li;
    }));
  }
  // letter by letter, or all at once for somebody who wants less movement; a tap on the bubble finishes it
  function speak(p, text){
    const box = p.querySelector('.talk-say'), out = box.firstElementChild, mine = ++typing + Math.random(); typing = mine; box.classList.remove('think');
    p.querySelector('.talk-live').textContent = text;
    const Chat = root.ZooChat, line = { text, who: at && pet(at.id) || 'tell' };
    if (calm()){ out.textContent = text; if (Chat) Chat.follow(line, text.length); return; }
    const letters = [...text], t0 = performance.now(), show = el('b'), rest = el('i'); out.replaceChildren(show, rest); // the rest is there but not seen, so the bubble never changes size
    const step = now => { const n = typing === mine && p.isConnected ? Chat ? [...text.slice(0, Chat.shown(text, (now - t0) / 1000))].length : Math.floor((now - t0) / 28) + 1 : letters.length; if (Chat) Chat.follow(line, letters.slice(0, n).join('').length); show.textContent = letters.slice(0, n).join(''); rest.textContent = letters.slice(n).join(''); if (n < letters.length) requestAnimationFrame(step); }; step(t0);
  }
  async function send(p, q){
    const id = at.id, turn = ++at.turn; p.scrollTop = 0; at.wait = true; p.classList.add('talk-wait');
    const box = p.querySelector('.talk-say'); typing = 0; box.classList.add('think'); box.firstElementChild.innerHTML = '<em></em><em></em><em></em>'; p.querySelector('.talk-help').hidden = p.querySelector('.talk-rest').hidden = true; if (!q.open) H.sfx('tap');
    const you = p.querySelector('.talk-you'); you.hidden = !q.say; you.textContent = q.say || ''; if (q.say) you.prepend(el('b', '', 'You: '));
    let j = null, bad = ''; const t0 = performance.now(); try { j = await H.api('/api/zoo/talk', Object.assign({ id }, q, hints())); } catch (e) { bad = e.message; }
    if (!calm()) await new Promise(r => setTimeout(r, Math.max(0, 450 - (performance.now() - t0)))); // a moment to think, even when it knows at once
    if (!here(p, turn)) return;
    at.wait = false; p.classList.remove('talk-wait'); const a = pet(id);
    if (!j || !j.ok || !a){ speak(p, a ? '...' : 'Zzz.'); if (q.say) p.querySelector('#talkSay').value = q.say; H.toast(bad || 'It did not quite hear that. Try again.'); return; }
    if (HEAVY.includes(j.talk.route) || j.talk.soft) softUntil = Date.now() + 18e5; // gentle words for the next half hour
    if (!!j.ears !== ears){ ears = !!j.ears; mic(p); }
    speak(p, j.talk.line); face(p, a, j.talk); album(p, a, j.album); asks(p); warm(p, id, j.talk);
    const help = p.querySelector('.talk-help'); help.hidden = !j.talk.help; help.textContent = j.talk.help || '';
    if (j.talk.route === 'chat' || j.talk.route === 'cheer') H.voice(a, ['happy', 'excited', 'love'].includes(j.talk.mood) ? 'happy' : 'hello');
  }

  // under the answer: a warm word for her, or an offer to smell the roses
  function warm(p, id, t){
    const box = p.querySelector('.talk-rest'); box.replaceChildren(); box.hidden = !(t.cheer || t.rest); if (box.hidden) return;
    remember(t.cheer || t.rest); box.append(el('p', '', t.cheer || t.rest)); box.classList.toggle('rosy', !!t.rest);
    if (t.rest){ const b = el('button', 'btn sm', 'Smell the roses'); b.type = 'button'; b.onclick = () => roses(id); box.append(b); }
  }
  const remember = l => { lately.push(l); if (lately.length > 14) lately.shift(); };
  function roses(id){
    const a = pet(id); if (!a || !root.ZooRoses) return; hearNoMore(); if (at) at.turn++; const p = H.sheet('', 'talk'); p.classList.add('talk'); H.sfx('open');
    p.innerHTML = `<div class="head"><h2>By the roses</h2><button class="x" type="button" aria-label="Close">&times;</button></div><div class="roses-box"></div>`; p.querySelector('.x').onclick = () => H.close();
    root.ZooRoses.show(p.querySelector('.roses-box'), { picture: picture(a, 'happy', 158), name: nameOf(a), back: () => V.open(id) });
  }

  // ---------- talking out loud ----------
  // The button is there only when something here can hear (zoo/talk-ear.js). What was heard shows as her own words, and goes the way typed words go.
  let deaf = false; const wayNow = () => root.ZooEar ? root.ZooEar.way(ears && !deaf) : null, OKED = 'zoo-voice-ok';
  function mic(p, say){
    const box = p.querySelector('.talk-ear'), way = wayNow(); if (!box) return; box.hidden = !way && !say; box.className = 'talk-ear'; box.querySelector('.talk-mic').hidden = !way; box.querySelector('.talk-stop').hidden = box.querySelector('.talk-ok').hidden = true;
    box.querySelector('.talk-mic').setAttribute('aria-label', 'Talk out loud'); box.querySelector('.talk-hear').textContent = say || 'Tap and talk';
  }
  function hearNoMore(){ if (ear){ const e = ear; ear = null; clearInterval(e.watch); H.hush(false); e.cancel(); if (e.p.isConnected) mic(e.p); } }
  async function hear(p){
    const way = wayNow(), a = at && pet(at.id); if (!way || !a || at.wait || ear) return; const box = p.querySelector('.talk-ear'), line = box.querySelector('.talk-hear'), turn = at.turn;
    if (way === 'device'){ // somebody else's servers may hear this: she is told first, once on each device
      let ok = false; try { ok = localStorage.getItem(OKED) === '1'; } catch (e) {}
      if (!ok){ const q = box.querySelector('.talk-ok'); q.hidden = false; q.replaceChildren(el('p', '', W.EARS.ask)); const y = el('button', 'btn sm mint', 'That is fine'), n = el('button', 'btn sm', 'I will type'); y.type = n.type = 'button'; q.append(y, n);
        n.onclick = () => { q.hidden = true; p.querySelector('#talkSay').focus(); }; y.onclick = () => { try { localStorage.setItem(OKED, '1'); } catch (e) {} q.hidden = true; V.okay = true; hear(p); }; if (!V.okay) return; }
    }
    H.hush(true); box.classList.add('asks'); line.textContent = 'May I use the microphone?'; const ring = box.querySelector('.talk-mic');
    const e = ear = root.ZooEar.listen({ way, post: body => H.api('/api/zoo/hear', body), alive: () => ear === e && H.open() === 'talk' && box.isConnected,
      on: () => { if (ear !== e) return; box.className = 'talk-ear on'; line.textContent = nameOf(a) + ' is listening. Tap when you have finished.'; box.querySelector('.talk-stop').hidden = false; ring.setAttribute('aria-label', 'I have finished talking'); face(p, a, { id: 'ears', mood: 'excited' }); },
      level: v => ring.style.setProperty('--loud', (calm() ? 0.3 : v).toFixed(2)), heard: t => { line.textContent = t; }, thinking: () => { if (ear === e){ box.className = 'talk-ear thinks'; line.textContent = 'Hmm...'; box.querySelector('.talk-stop').hidden = true; } } });
    e.p = p; e.watch = setInterval(() => { if (H.open() !== 'talk' || !p.isConnected || !box.isConnected) hearNoMore(); }, 250); // the page was closed: the microphone goes off with it
    const r = await e.done; if (ear !== e) return; clearInterval(e.watch); ear = null; H.hush(false); if (!at || at.turn !== turn || !box.isConnected) return;
    if (r.text){ mic(p); return send(p, { say: [...r.text].slice(0, Z.TK.SAY_MAX).join('') }); }
    if (r.none === 'gone' && way === 'here') deaf = true; // until the page is opened again; the browser's own way may still be there
    if (r.none === 'quiet'){ mic(p); const l = W.EARS.quiet[a.stage ? 'any' : 'baby']; speak(p, l[turn % l.length]); face(p, a, feelNow(a)); }
    else { mic(p, W.EARS[r.none] || (r.none === 'cancel' ? '' : W.EARS.gone)); face(p, a, feelNow(a)); }
  }

  // ---------- the small things they say by themselves ----------
  // One bubble at a time, over somebody on the screen who is awake, and only while nothing else is going on.
  let bubble = null, count = Math.floor(Date.now() / 6e4);
  const free = () => H.ready() && !H.away() && !H.open() && !H.deco() && H.quiet() && !document.hidden && !document.body.classList.contains('fd') && !document.querySelector('#photo:not([hidden]), #mini:not([hidden]), #title');
  function where(id){ // the top of its head, in the page's own pixels
    const p = H.pets.get(id), a = pet(id); if (!p || !a || p.where !== H.view()) return null;
    const c = H.cam(), k = c.s / H.dpr(), tall = [26, 30, 32][a.stage] + (['ok', 'happy'].includes(Z.mood(a)) ? 0 : 14); return { x: (p.x - c.x) * k, y: (p.y - tall - c.y) * k };
  }
  V.muse = function (id){
    if (!H || bubble) return false;
    const s = H.state(), on = s.animals.filter(a => { const q = where(a.id); return q && q.x > 50 && q.x < root.innerWidth - 50 && q.y > 130 && q.y < root.innerHeight - 120 && !H.asleep(a.id); });
    const a = id ? on.find(x => x.id === id) : on[Math.floor(Math.random() * on.length)]; if (!a) return false;
    let words = ''; for (let i = 0; i < 6 && (!words || lately.includes(words)); i++) words = TK.musing(s, a, H.now(), ++count, { avoid: lately, soft: soft() }); remember(words);
    const b = bubble = el('div', 'talk-pop'); const said = el('span', '', words); b.append(said); document.body.append(b); if (root.ZooChat) root.ZooChat.say(said, words, a, { vol: 0.85 });
    const zoom = parseFloat(getComputedStyle(b).zoom) || 1, end = performance.now() + 5200;
    const step = now => { const q = where(a.id); if (now > end || !q || !free()){ b.classList.add('gone'); setTimeout(() => { b.remove(); if (bubble === b) bubble = null; }, 250); return; }
      const w = b.offsetWidth * zoom / 2 + 8, x = Math.max(w, Math.min(root.innerWidth - w, q.x)); b.style.transform = `translate(${x / zoom}px, ${q.y / zoom}px) translate(-50%, -100%)`; b.style.setProperty('--tip', (q.x - x) / zoom + 'px'); requestAnimationFrame(step); };
    requestAnimationFrame(step); return true;
  };
  function round(){ V.timer = setTimeout(round, 32000 + Math.random() * 30000); try { if (free()) V.muse(); } catch (e) {} }

  root.ZooTalk = V;
})(window);
