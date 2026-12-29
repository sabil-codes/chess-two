// The heart-to-hearts of the monkey's side story: three small talks on the steps, to find out why it gambles.
// The monkey answers from behind a door. A good question opens it a little; a lecture gets a dry answer. Nothing here can go wrong for good.
// ZooMonkTalk.TALKS is the script: each step has the line it says and three things to say back, [words, how open it makes the door 0 to 2, its answer].
(function (root){
  'use strict';
  const V = {}, E = (w, k, r) => ({ w, k, r });
  V.TALKS = [
    { name: 'The second before', done: 'The door stays. The cushion is on your side.', steps: [
      { m: 'I have brought a door. I would like to be behind it.', asks: [
        E('Gambling ruins lives, you know.', 0, 'Yes. Fingers says so too, while he deals.'),
        E('Can I sit on this side of it?', 2, '...The step is cold there. I will push the cushion under.'),
        E('Is it locked?', 1, 'It is not attached to anything.')] },
      { m: 'Everybody asks how much I won.', asks: [
        E('How much did you win?', 1, 'I bought everybody a drink with it. It did not cover the drinks. Mostly the table wins, and it never even looks pleased.'),
        E('What was it like, winning?', 2, 'Short. And then I had to find my coat.'),
        E('The odds are against you.', 0, 'I know about odds. I was very good at odds when I was small.')] },
      { m: 'There is one part of it that I would miss.', asks: [
        E('You\u2019ll find something else.', 0, 'You sound like the leaflet.'),
        E('The company?', 1, 'They have never once asked me how my day was. It is restful.'),
        E('Tell me about that part.', 2, 'It is before the card turns over. Nobody is breathing. I tap it twice. I do not know why I like it.')] },
    ] },
    { name: 'Counting windows', done: 'Before the zoo there was a lamp post. Before that there was a room.', steps: [
      { m: 'I have opened the door as wide as a hand. Please do not say anything about it.', asks: [
        E('(Say nothing.)', 2, '...Thank you.'),
        E('Well done!', 0, 'That was something.'),
        E('Is that a big hand or a small one?', 1, 'It is my hand.')] },
      { m: 'When I cannot sleep, I count windows.', asks: [
        E('Have you tried sheep?', 1, 'I have met sheep.'),
        E('Which windows?', 2, 'Yellow ones, seen from above. They went out one at a time, and I used to guess which would be last.'),
        E('You should sleep more.', 0, 'Yes. That is what the counting is for.')] },
      { m: 'I was never right. I still think about the one on the third floor.', asks: [
        E('Where were you, to see them from above?', 2, 'On a lamp post. I was small. Before that there was a room, and I do not talk about the room.'),
        E('So it was always gambling, with you.', 0, '...The door is closing a little. It does that.'),
        E('Who lived there?', 1, 'Somebody who read until late. I never saw what.')] },
    ] },
    { name: 'The second chair', done: 'Two chairs. Bring a cushion.', steps: [
      { m: 'You may come in. There are two chairs. I do not know why I brought two.', asks: [
        E('I\u2019m so proud of you.', 1, 'Please sit down before I put one back.'),
        E('(Sit down.)', 2, '...It looked silly, empty.'),
        E('Promise me you\u2019ll stop.', 0, 'I promise. I have promised before. I was very good at it.')] },
      { m: 'Tiny gave me this back. It was in my pocket.', asks: [
        E('What is it?', 2, 'It is a leaf. From very high up.'),
        E('It\u2019s a bit broken.', 0, 'It is nearly as old as I am. Nobody ever offered me anything for it. That is how I know that it is mine.'),
        E('Shall we press it in a book?', 1, 'It has been in a book. It has been in a coat, and once in a shoe.')] },
      { m: 'If I do not go there on Tuesday, I do not know where I would feel it.', asks: [
        E('You could take up swimming.', 0, 'I have watched swimming. They go to the other end, and then they come back.'),
        E('Do you have to feel it?', 1, 'I have tried being a monkey who sits. I lasted until lunch.'),
        E('Feel what?', 2, 'High up. Nothing under me. And somebody has got me.')] },
    ] },
  ];
  // the door, in whole dots: open 0 to 6
  V.door = function (c, open, t = 0, mood){
    const X = root.ZooMonkArt, B = X.B, g = c.getContext('2d'); c.width = 48; c.height = 64; B.box(g, '#4a3540', 2, 2, 44, 62); B.box(g, '#2b1d3a', 6, 6, 36, 58); B.box(g, '#ffd98a', 6, 6, 36, 58); B.box(g, '#f0b96a', 6, 52, 36, 12);
    if (open > 0){ const s = X.picture('hero', { n: 44, mood: mood || (open > 4 ? 'hopeful' : open > 2 ? 'shy' : 'anxious') }); g.drawImage(s, 0, 0, s.width, s.height, 4, 20, 44, 44); }
    const w = Math.round(36 * (1 - Math.min(1, open / 6) * 0.86)); B.box(g, '#5a3630', 6, 6, w, 58); B.box(g, '#8a5a42', 7, 7, w - 2, 56); if (w > 14){ B.box(g, '#74493a', 10, 11, w - 8, 18); B.box(g, '#74493a', 10, 34, w - 8, 24); B.box(g, '#a06b4e', 10, 11, w - 8, 1); B.box(g, '#a06b4e', 10, 34, w - 8, 1); } B.box(g, '#ffd35a', 6 + w - 5, 34, 3, 3); B.box(g, '#8a7a9a', 0, 62, 48, 2);
  };
  // H: {sheet, act, state, close, sfx, name, then}
  V.open = function (H, n){
    const T = V.TALKS[n], p = H.sheet('<div class="head"><h2></h2><button class="x" data-close aria-label="Close">&times;</button></div><div class="tale-says"><canvas class="tale-door" aria-hidden="true"></canvas><div class="bubble" role="status"></div></div><div class="tale-asks"></div>', 'monkeytalk');
    const $ = s => p.querySelector(s), box = $('.tale-asks'), says = $('.bubble'), door = $('.tale-door'); let i = 0, open = n * 2, left = [], sent = false; $('h2').textContent = T.name; says.dataset.who = 'hero'; // whose voice it is
    const el = (cls, text, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text; b.onclick = f; box.append(b); return b; };
    const tell = text => root.ZooChat ? root.ZooChat.say(says, text, 'hero') : says.textContent = text; // with its beeps (chatter.js)
    let feel = ''; const paint = () => V.door(door, Math.min(6, open), 0, feel), choices = () => { box.replaceChildren(); for (const a of left) el('', a.w, () => pick(a)); };
    const step = () => { left = T.steps[i].asks.slice(); tell(T.steps[i].m); feel = ''; paint(); choices(); };
    const pick = a => {
      tell(a.r); feel = ['annoyed', 'playful', 'touched'][a.k]; if (a.k < 2){ H.sfx(a.k ? 'tap' : 'meh'); left = left.filter(x => x !== a); if (!a.k) open = Math.max(0, open - 0.5); paint(); return choices(); }
      H.sfx('better'); open += 0.9; paint(); box.replaceChildren(); i++;
      if (i < T.steps.length) return el('primary', 'Go on', step);
      const q = document.createElement('p'); q.className = 'tale'; q.textContent = T.done; box.append(q); el('primary', n < V.TALKS.length - 1 ? 'Sit with ' + H.name() + ' a little longer' : 'Listen', async () => { if (sent) return; sent = true; const r = await H.act({ type: 'monkey', do: 'talk', n: n + 1 }, true); if (r){ H.sfx('love'); H.then(); } else sent = false; });
    };
    step(); return { pick, step: () => i };
  };
  root.ZooMonkTalk = V;
})(typeof self !== 'undefined' ? self : this);
