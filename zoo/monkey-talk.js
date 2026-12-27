// The heart-to-hearts of the monkey's side story: three small talks on the steps, to find out why it gambles.
// The monkey answers from behind a door. A good question opens it a little; a lecture gets a joke. Nothing here can go wrong for good.
// ZooMonkTalk.TALKS is the script: each step has the line it says and three things to say back, [words, how open it makes the door 0 to 2, its answer].
(function (root){
  'use strict';
  const V = {}, E = (w, k, r) => ({ w, k, r });
  V.TALKS = [
    { name: 'What it feels like', done: 'It is not the winning. It is the second before the card turns over.', steps: [
      { m: 'I am behind a door. You cannot see me. I am a very private animal.', asks: [
        E('You know gambling is bad for you.', 0, 'Is it? Goodness. Nobody ever said. I will write that on the door.'),
        E('Can I sit on this side of it?', 2, '...You may. It is a good door. The step is cold, I will push a cushion under.'),
        E('I have a banana.', 1, 'I know. I can smell it. This is a very low trick and I respect it.')] },
      { m: 'You are going to ask about the winning. Everybody asks about the winning.', asks: [
        E('How much did you win?', 1, 'A tenth of an Ethereum, once. I bought everybody a round. It cost two tenths.'),
        E('Was it ever about the winning?', 2, 'Huh. No. When I won, I mostly just felt... finished. Like the end of a crisp packet.'),
        E('The odds are always against you, you know.', 0, 'I am a monkey. You are doing sums at a monkey.')] },
      { m: 'There is one bit that is better than all of it. It only lasts a second.', asks: [
        E('Then just stop having it.', 0, 'Oh! Stop! Why did I not think of stopping. Dr. Obvious is here, everybody.'),
        E('Is it the snacks?', 1, 'The snacks are three olives, and one of them is Gus\u2019s eye exercise. It is not the snacks.'),
        E('What happens in that second?', 2, 'The card is still face down. Everybody has gone quiet. And they are all looking at me, and nobody knows yet, and it could be ANYTHING.')] },
    ] },
    { name: 'When it began', done: 'There was a time before the zoo, and it was high up, and it was dark.', steps: [
      { m: 'Today I have opened the door by one banana. That is a unit. I invented it.', asks: [
        E('Thank you. That is a big banana.', 2, 'It is, is it not? I nearly did half. I am glad that I did a whole one.'),
        E('Open it properly, please.', 0, 'And now it is half a banana. Look what you did.'),
        E('Is it a metric banana?', 1, 'It is a plantain. I did not want to say.')] },
      { m: 'When I cannot sleep I count windows. Some animals count sheep. Sheep are busy.', asks: [
        E('That is a strange thing to count.', 0, 'You have a favourite spoon. I have seen you choose it. Let us not.'),
        E('Whose windows are they?', 2, 'Nobody\u2019s. Other people\u2019s. They were yellow. They went out one at a time, and I always bet on which one would be last.'),
        E('How many do you get to?', 1, 'Four. I can only count to four. After that it is just feelings.')] },
      { m: 'I bet on the windows, and I was never right, and it did not matter. It was something to do up there.', asks: [
        E('Up where?', 2, '...On a lamp post. I was small. That is all that I am saying about the lamp post.'),
        E('So you were always a gambler.', 0, 'That is going on a mug. Thank you. I will drink from it sadly.'),
        E('Did you win any windows?', 1, 'They would not let me keep one. Apparently they are attached to the houses.')] },
    ] },
    { name: 'What it needs', done: 'A flutter, a maybe, and somebody looking.', steps: [
      { m: 'The door is open. It was making the room stuffy. Do not make it into a thing.', asks: [
        E('I am so proud of you!', 1, 'You are making it into a thing.'),
        E('I like this room.', 2, 'Me too. It is better with two. I never noticed that it had a second chair.'),
        E('So will you promise never to bet again?', 0, 'I promise! See, I am VERY good at promising. That was never the problem.')] },
      { m: 'If I stop going there, what if I am just ordinary? What if I am a monkey who sits?', asks: [
        E('Then who looks at you?', 2, '...Yes. That is the question. That is the whole question, with its hat on.'),
        E('Sitting is nice.', 1, 'For a turtle. I have a tail. It wants things.'),
        E('You could take up filing.', 0, 'I did. I filed Tiny under T. He is still cross.')] },
      { m: 'On the lamp post, whenever somebody walked by, my tummy did a thing. The card does the same thing. Is that stupid?', asks: [
        E('A little bit.', 0, 'I KNOW. Ha ha. Ha. ...Ask me again, though.'),
        E('What did your tummy think would happen?', 2, 'It thought that somebody might look up.'),
        E('Mine does it on stairs.', 1, 'When there is one stair more than you thought? YES. Nobody talks about that.')] },
    ] },
  ];
  // the door, in whole dots: open 0 to 6
  V.door = function (c, open, t = 0){
    const X = root.ZooMonkArt, B = X.B, g = c.getContext('2d'); c.width = 48; c.height = 64; B.box(g, '#4a3540', 2, 2, 44, 62); B.box(g, '#2b1d3a', 6, 6, 36, 58); B.box(g, '#ffd98a', 6, 6, 36, 58); B.box(g, '#f0b96a', 6, 52, 36, 12);
    if (open > 0){ const s = X.picture('hero', { n: 44, mood: open > 4 ? 'happy' : open > 2 ? 'calm' : 'worried' }); g.drawImage(s, 0, 0, s.width, s.height, 4, 20, 44, 44); }
    const w = Math.round(36 * (1 - Math.min(1, open / 6) * 0.86)); B.box(g, '#5a3630', 6, 6, w, 58); B.box(g, '#8a5a42', 7, 7, w - 2, 56); if (w > 14){ B.box(g, '#74493a', 10, 11, w - 8, 18); B.box(g, '#74493a', 10, 34, w - 8, 24); B.box(g, '#a06b4e', 10, 11, w - 8, 1); B.box(g, '#a06b4e', 10, 34, w - 8, 1); } B.box(g, '#ffd35a', 6 + w - 5, 34, 3, 3); B.box(g, '#8a7a9a', 0, 62, 48, 2);
  };
  // H: {sheet, act, state, close, sfx, name, then}
  V.open = function (H, n){
    const T = V.TALKS[n], p = H.sheet('<div class="head"><h2></h2><button class="x" data-close aria-label="Close">&times;</button></div><div class="tale-says"><canvas class="tale-door" aria-hidden="true"></canvas><div class="bubble" role="status"></div></div><div class="tale-asks"></div>', 'monkeytalk');
    const $ = s => p.querySelector(s), box = $('.tale-asks'), says = $('.bubble'), door = $('.tale-door'); let i = 0, open = n * 2, left = [], sent = false; $('h2').textContent = T.name; says.dataset.who = 'hero'; // whose voice it is
    const el = (cls, text, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text; b.onclick = f; box.append(b); return b; };
    const tell = text => root.ZooChat ? root.ZooChat.say(says, text, 'hero') : says.textContent = text; // with its beeps (chatter.js)
    const paint = () => V.door(door, Math.min(6, open)), choices = () => { box.replaceChildren(); for (const a of left) el('', a.w, () => pick(a)); };
    const step = () => { left = T.steps[i].asks.slice(); tell(T.steps[i].m); paint(); choices(); };
    const pick = a => {
      tell(a.r); if (a.k < 2){ H.sfx(a.k ? 'tap' : 'meh'); left = left.filter(x => x !== a); if (!a.k){ open = Math.max(0, open - 0.5); paint(); } return choices(); }
      H.sfx('better'); open += 0.9; paint(); box.replaceChildren(); i++;
      if (i < T.steps.length) return el('primary', 'Go on', step);
      const q = document.createElement('p'); q.className = 'tale'; q.textContent = T.done; box.append(q); el('primary', n < V.TALKS.length - 1 ? 'Sit with ' + H.name() + ' a little longer' : 'Listen', async () => { if (sent) return; sent = true; const r = await H.act({ type: 'monkey', do: 'talk', n: n + 1 }, true); if (r){ H.sfx('love'); H.then(); } else sent = false; });
    };
    step(); return { pick, step: () => i };
  };
  root.ZooMonkTalk = V;
})(typeof self !== 'undefined' ? self : this);
