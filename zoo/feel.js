// What an animal feels, and why: the rules. Every feeling comes from something true in the zoo (a need, what has just happened, a
// friend, the weather, who it is), several at a time, each with a weight; they fade as time passes, and the strongest shows.
// Pure, like zoo/sim.js, which loads this file. It changes nothing: feelings never touch hearts, health or a save.
//   of(s, a, at, ctx)   {mood, name, why, level: 1 to 3, talk, also: [the next ones]}       all(s, a, at, ctx)   the whole list
//   mood: a face of zoo/hd-face.js. talk: the lines in zoo/talk-words.js that suit it. ctx, from the page only: {dark: 0 to 1, passing: [{mood, why, from, until, w}]}
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooFeelRules = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
  // every face: [what it is called, its lines when it talks, the group, when it happens]
  const MOODS = {
    happy: ['happy', 'happy', 'bright', 'Fed, clean and in good company.'], calm: ['calm', 'calm', 'bright', 'Nothing is wrong anywhere.'], love: ['loved', 'loved', 'bright', 'After a cuddle.'], excited: ['excited', 'excited', 'bright', 'After a game, or before one.'],
    joyful: ['overjoyed', 'excited', 'bright', 'You are back, or lunch was the favourite.'], giggle: ['giggly', 'happy', 'bright', 'Somebody tickled it.'], playful: ['playful', 'happy', 'bright', 'Full of beans, and up to something.'], proud: ['proud', 'proud', 'bright', 'It grew, won, or stood on one leg.'],
    curious: ['curious', 'curious', 'bright', 'Something is new here.'], surprised: ['surprised', 'curious', 'bright', 'That was not there before.'], hopeful: ['hopeful', 'hopeful', 'bright', 'It has a wish.'], touched: ['touched', 'loved', 'bright', 'Somebody was very kind to it.'],
    relieved: ['relieved', 'relieved', 'bright', 'It is over, and it went well.'], determined: ['determined', 'proud', 'bright', 'It has a plan.'], smug: ['smug', 'proud', 'bright', 'It knows something.'],
    shy: ['shy', 'shy', 'quiet', 'New faces, or too many of them.'], sleepy: ['sleepy', 'sleepy', 'quiet', 'Nearly nap time.'], asleep: ['asleep', 'sleepy', 'quiet', 'Shh.'], bored: ['bored', 'bored', 'quiet', 'Nothing has happened for ages.'], confused: ['confused', 'confused', 'quiet', 'It has thought about it, and it still does not know.'],
    embarrassed: ['embarrassed', 'embarrassed', 'quiet', 'Everybody saw.'], suspicious: ['suspicious', 'curious', 'quiet', 'Something is going on.'], guilty: ['guilty', 'guilty', 'quiet', 'There were biscuits. Now there are not.'], restless: ['restless', 'excited', 'quiet', 'It cannot sit still.'],
    sad: ['sad', 'lonely', 'dark', 'Too little joy lately.'], lonely: ['lonely', 'lonely', 'dark', 'Its friends are somewhere else.'], crying: ['heartbroken', 'missing', 'dark', 'It misses somebody very much.'], low: ['low', 'lonely', 'dark', 'Sad for so long that everything is heavy.'], numb: ['numb', 'lonely', 'dark', 'Nothing feels like much.'],
    worried: ['worried', 'worried', 'dark', 'A friend is not well.'], anxious: ['anxious', 'worried', 'dark', 'It keeps thinking about what might happen.'], scared: ['scared', 'scared', 'dark', 'The dark, or one large moth.'], panic: ['in a panic', 'scared', 'dark', 'Far too much, all at once.'],
    jealous: ['jealous', 'jealous', 'dark', 'You played with somebody else.'], sulky: ['sulky', 'grumpy', 'dark', 'Teens.'], annoyed: ['annoyed', 'grumpy', 'dark', 'Rain, mostly.'], angry: ['angry', 'grumpy', 'dark', 'It is not fair.'], mean: ['cross', 'grumpy', 'dark', 'Best to wait a minute.'], disgusted: ['disgusted', 'messy', 'dark', 'There is mud between its toes.'],
    hungry: ['hungry', 'hungry', 'body', 'It would like its lunch.'], tired: ['worn out', 'sleepy', 'body', 'It needs a nap.'], cold: ['cold', 'cold', 'body', 'Snow is fun until it is not.'], hot: ['too warm', 'hot', 'body', 'A thick coat and a summer day.'],
    sick: ['poorly', 'poorly', 'body', 'It needs a doctor.'], fever: ['feverish', 'poorly', 'body', 'Warm as toast. Too warm.'], pain: ['sore', 'poorly', 'body', 'Something hurts.'], dizzy: ['dizzy', 'poorly', 'body', 'The ground will not hold still.'], queasy: ['queasy', 'poorly', 'body', 'One treat too many.'],
  };
  const GROUPS = { bright: 'Good feelings', quiet: 'Somewhere in between', dark: 'Hard feelings', body: 'What the body says' };
  // what an illness of the vet corner (zoo/things.js) feels like. Others may be added by the file that brings them
  const ILL = { sniffles: ['sick', 'its nose is running'], fever: ['fever', 'it is far too warm'], tummy: ['queasy', 'its tummy aches'], scrape: ['pain', 'it scraped its paw'], itches: ['restless', 'it itches where it cannot reach'], hiccups: ['dizzy', 'the hiccups will not stop'] };
  // small things on its mind, by the kind of animal it is: [mood, why]. One at a time, and another after a while
  const MIND = {
    baby: [['curious', 'everything is new'], ['surprised', 'it has just found its own foot'], ['giggle', 'something tickles, and nobody knows what'], ['confused', 'where does the sun go?'], ['playful', 'its tail is right there, and it moves']],
    teen: [['annoyed', 'everybody keeps saying how tall it is'], ['bored', 'nothing ever happens here'], ['embarrassed', 'its voice did something new'], ['confused', 'its legs are longer than yesterday'], ['determined', 'it is going to be the fastest one here']],
    adult: [['calm', 'the day is going well'], ['happy', 'it likes it here'], ['hopeful', 'it has a good feeling about tomorrow'], ['playful', 'you are never too old for puddles']],
    shy: [['shy', 'you looked at it'], ['calm', 'it found a quiet corner'], ['touched', 'you said hello, and not loudly'], ['anxious', 'somebody might ask it something']],
    greedy: [['hopeful', 'it can hear a spoon'], ['guilty', 'there were biscuits, and now there are not'], ['suspicious', 'somebody has eaten its snack. It was it'], ['smug', 'it had breakfast twice']],
    sleepy: [['sleepy', 'it is that time of day. It always is'], ['calm', 'the ground is just right'], ['annoyed', 'somebody was being awake very loudly'], ['relieved', 'nobody asked it to race']],
    showoff: [['proud', 'it stood on one leg for a whole second'], ['smug', 'it saw itself in the pond'], ['embarrassed', 'it did a flip, and landed on its face'], ['jealous', 'somebody else got the applause']],
    clingy: [['love', 'you are here'], ['anxious', 'you might go'], ['hopeful', 'you might stay all day'], ['jealous', 'your shoes go everywhere with you']],
    brave: [['determined', 'it is on guard'], ['proud', 'it chased a shadow away'], ['scared', 'of one moth. Do not tell anybody'], ['curious', 'there was a noise behind the shed']],
    raccoon: [['guilty', 'it knows what happened to your sandwich'], ['suspicious', 'that bin is watching it']], owl: [['suspicious', 'who? Exactly. Who?'], ['smug', 'it knows the answer, and is waiting to be asked']], skunk: [['embarrassed', 'it sneezed, and everybody ran']], sloth: [['relieved', 'it arrived. It set off on Tuesday']],
    chameleon: [['confused', 'it forgot what colour it was'], ['smug', 'nobody can see it. It thinks']], hedgehog: [['touched', 'somebody hugged it anyway']], elephant: [['touched', 'it remembered something nice']], bat: [['confused', 'everyone else is upside down']], mole: [['surprised', 'it came up in the wrong garden']], puffin: [['proud', 'have you seen its beak?']],
    flamingo: [['determined', 'it will not put the other foot down']], hippo: [['embarrassed', 'it yawned, and a duck fell in']], capybara: [['calm', 'it is a capybara']], frog: [['excited', 'a fly']], narwhal: [['proud', 'it is real, whatever they say']], platypus: [['confused', 'it has read about itself']], quokka: [['joyful', 'no reason']], monkey: [['playful', 'your hat looks very easy to reach']],
  };
  const COATS = { cold: ['seal', 'penguin', 'narwhal', 'bear', 'puffin', 'owl', 'redpanda', 'alpaca'], thin: ['fennec', 'monkey', 'chameleon', 'flamingo', 'frog', 'hippo', 'elephant', 'giraffe', 'sloth', 'axolotl', 'turtle', 'bat', 'lion', 'zebra', 'kangaroo', 'piglet'], thick: ['penguin', 'seal', 'bear', 'redpanda', 'lamb', 'alpaca', 'narwhal', 'puffin', 'panda', 'owl'], night: ['owl', 'bat', 'raccoon', 'hedgehog', 'mole', 'skunk'] };

  function make(Z){
    const { rng, mood, likesOf, PL, liv, lovesWater, Things } = Z, cap = v => Math.max(0, v);
    function all(s, a, at, ctx = {}){
      const L = [], put = (m, w, why, o) => { if (w > 4 && MOODS[m]) L.push(Object.assign({ mood: m, w, why }, o)); };
      const M = a.mem || {}, last = M.last || {}, T = s.talk || {}, n = a.nature, age = a.stage || 0, kinds = a.genes.kind && a.genes.kind.length ? a.genes.kind : [a.genes.sp], is = l => kinds.some(k => COATS[l].includes(k)), nm = x => x.name || 'its friend';
      const since = t => t ? at - t : 1e15, fade = (t, span, w) => { const d = since(t); return d < 0 || d > span ? 0 : w * (1 - 0.6 * d / span); }; // strong at first, then weaker
      const glass = a.where === 'greenhouse', inside = PL.indoors(a.where) || glass, // the greenhouse is under glass: no snow gets in
         need = mood(a), friends = liv.friendsOf(s, a), near = friends.filter(f => f.near), others = s.animals.filter(x => x !== a && x.alive), here = others.filter(x => x.where === a.where);
      // ----- its body
      if (a.sick){ const [m, why] = ILL[Things && Things.illOf ? Things.illOf(s, a) : a.ill] || ILL.sniffles; put(m, 96, why); if (age === 0 || n === 'clingy') put('sad', 60, 'it wants you close by'); else if (n === 'brave') put('determined', 60, 'it hardly hurts. It hurts a bit'); }
      if (!a.sick && a.health < 70) put('tired', 58, 'it is still getting its strength back');
      if (a.food < 25) put('hungry', 90, a.food < 8 ? 'its tummy is very, very empty' : 'its tummy is empty'); else if (a.food < (n === 'greedy' ? 58 : 42)) put('hungry', 34, 'it could eat');
      if (a.clean < 25){ const m = { showoff: ['embarrassed', 'it is covered in mud, and people can see'], shy: ['embarrassed', 'it is all muddy, and you are looking'], greedy: ['guilty', 'that is not all mud'], brave: ['disgusted', 'even battle stains itch'], sleepy: ['disgusted', 'it slept in a puddle'] }[n] || ['disgusted', 'there is mud between its toes']; put(m[0], 82, m[1]); }
      if (a.joy < 25){ const deep = a.joy < 9; put(age === 1 ? deep ? 'angry' : 'sulky' : deep ? age === 0 ? 'crying' : 'low' : n === 'clingy' || n === 'shy' ? 'lonely' : 'sad', deep ? 88 : 80, age === 1 ? 'being a teen is a lot' : deep ? 'it could really use a game and a long hug' : 'a game or a cuddle would be nice'); }
      else if (a.joy < 45) put(n === 'clingy' || n === 'shy' ? 'lonely' : 'bored', 42, n === 'clingy' ? 'it would like to be near you' : 'it is waiting for something to happen');
      if (liv.napping(a, at)) put('asleep', 99.5, 'it is nap time'); else if (a.rest != null && a.rest < 25) put(a.rest < 14 ? 'tired' : 'sleepy', a.rest < 14 ? 72 : 52, 'it has been a long day');
      if (last.food && since(last.fed) < 12 * MIN && a.food >= 97) put('queasy', fade(last.fed, 12 * MIN, 66), 'that was one treat too many');
      // ----- what has just happened
      const hug = fade(last.hug, 25 * MIN, 78); put(n === 'shy' ? 'touched' : n === 'clingy' ? 'joyful' : 'love', hug, 'you just had a cuddle', { talk: 'loved' });
      put(n === 'sleepy' ? 'happy' : age === 0 ? 'giggle' : 'excited', fade(last.play, 25 * MIN, 74), 'you just played', { talk: 'excited' }); if (since(last.play) < 50 * MIN && a.rest < 45) put('tired', 40, 'it played until it could not');
      if (s.hall && s.hall.at && (a.born || 0) <= s.hall.at) put(n === 'shy' || n === 'greedy' ? 'touched' : 'joyful', fade(s.hall.at, 40 * MIN, 64), 'everybody had supper together', { talk: 'glad' });
      if (last.food && since(last.fed) < 25 * MIN){ const likes = likesOf(a).has(last.food); put(likes ? n === 'greedy' ? 'touched' : 'joyful' : 'disgusted', likes ? fade(last.fed, 25 * MIN, 70) : fade(last.fed, 5 * MIN, 48), likes ? 'lunch was its favourite' : 'that was not its favourite, and it is trying to be polite'); }
      put('relieved', fade(last.well, 4 * HOUR, 68), 'it feels well again'); put('touched', fade(last.wish, HOUR, 70), 'you granted its wish');
      if (T.gap >= 12 * HOUR) put(n === 'shy' ? 'touched' : 'joyful', fade(T.back, 40 * MIN, 76), 'you are back', { talk: 'glad' });
      const grew = M.grew && M.grew[M.grew.length - 1]; if (grew && grew.at) put(age === 1 ? 'embarrassed' : 'proud', fade(grew.at, DAY, 60), age === 1 ? 'its legs grew before the rest of it' : 'it is all grown up', { talk: 'proud' });
      if (M.met && M.met.at) put({ shy: 'anxious', clingy: 'anxious', sleepy: 'shy' }[n] || 'curious', fade(M.met.at, DAY / 2, 56), 'it is still new here');
      if (last.child) put('hopeful', fade(last.child, 4 * HOUR, 58), 'there is an egg in the nest');
      const child = others.find(x => (x.parents || []).includes(a.id) && since(x.born) < DAY); if (child) put('proud', 62, 'it has a little one');
      // ----- somebody else
      const gone = (s.memorial || []).filter(m => since(m.at) < 2 * DAY).pop(); if (gone) put(age === 0 || n === 'clingy' ? 'crying' : 'sad', fade(gone.at, 2 * DAY, 72), 'it misses ' + gone.name);
      const left = (M.friends || []).find(f => f.home && f.v), lastHome = (s.homes || [])[(s.homes || []).length - 1]; if (left && lastHome && since(lastHome.at) < 2 * DAY && lastHome.name === left.v) put('crying', fade(lastHome.at, 2 * DAY, 66), left.v + ' has moved to a forever home');
      const ill = friends.find(f => f.a.sick); if (ill) put('worried', 60, nm(ill.a) + ' is not well');
      const blue = !ill && friends.find(f => f.near && f.a.joy < 25); if (blue) put('worried', 38, nm(blue.a) + ' is sad');
      if (friends.length && !near.length) put('lonely', n === 'clingy' ? 48 : 32, 'it misses ' + nm(friends[0].a)); else if (near.length) put(near[0].best ? 'love' : 'happy', 30, nm(near[0].a) + ' is close by');
      if (!others.length || !here.length && !friends.length) put('lonely', 30, 'nobody else is here');
      if (n === 'shy' && here.length > 6) put('anxious', 40, 'there are so many of them');
      const mine = Math.min(since(last.hug), since(last.play)), pet = others.map(x => { const q = (x.mem || {}).last || {}; return { x, t: Math.max(q.hug || 0, q.play || 0) }; }).sort((x, y) => y.t - x.t)[0];
      if (pet && since(pet.t) < 30 * MIN && mine > 20 * HOUR && a.joy < 75 && pet.x.where === a.where) put('jealous', fade(pet.t, 30 * MIN, n === 'clingy' || n === 'showoff' ? 64 : 46), 'you played with ' + (pet.x.name || 'somebody else') + ', and it saw');
      const wish = liv.wishOf(s, a.id); if (wish) put('hopeful', 36, 'it has a wish');
      // ----- the place and the sky
      const sky = PL.weather(at), wet = !inside && sky === 'rain', summer = PL.season(at) === 'summer';
      if (wet) put(lovesWater(a) ? 'joyful' : n === 'brave' ? 'determined' : 'annoyed', lovesWater(a) ? 40 : 36, lovesWater(a) ? 'rain! Lovely, lovely rain' : n === 'brave' ? 'a bit of rain will not stop it' : 'its ears are wet');
      if (!inside && sky === 'snow') put(is('cold') ? 'joyful' : is('thin') || age === 0 ? 'cold' : 'surprised', is('thin') && !is('cold') ? 54 : 40, is('cold') ? 'SNOW' : is('thin') || age === 0 ? 'the snow is up to its knees' : 'the sky is falling in small pieces');
      if (!inside && summer && sky === 'clear' && !(ctx.dark > 0.4) && is('thick')) put('hot', 46, 'it cannot take its coat off');
      if (glass && is('thick')) put('hot', 40, 'it is very warm among the plants');
      if (!inside && (sky === 'leaves' || sky === 'petals')) put(age < 2 ? 'playful' : 'curious', 28, sky === 'leaves' ? 'the leaves are moving, and must be caught' : 'the air is full of petals');
      if (inside && sky !== 'clear') put('calm', 28, 'it is warm in here, and not out there');
      if (ctx.dark > 0.55 && !inside && !liv.napping(a, at)) is('night') ? put('excited', 34, 'it is night, at last') : (age === 0 || n === 'shy') && put('scared', 40, 'it is dark, and something rustled');
      const home = liv.habitatOf(s, a); put(home.ok ? 'calm' : 'bored', home.ok ? 24 : 27, home.ok ? 'it has ' + home.name : 'it misses ' + home.name);
      if (need === 'happy') put('happy', 33, 'it has all it needs');
      // ----- who it is: one small thing on its mind, for half an hour or so
      const r = rng('mind:' + a.id + ':' + Math.floor(at / (35 * MIN)) + ':' + (s.created || 0)), pools = [MIND[['baby', 'teen', 'adult'][age]], MIND[n], ...kinds.map(k => MIND[k])].filter(Boolean), pool = pools[Math.floor(r() * pools.length)], [m, why] = pool[Math.floor(r() * pool.length)]; put(m, 22 + r() * 18, why, { mind: 1 });
      if (Z.tale && !a.sick && need !== 'hungry'){ const k = Z.tale(s, a); if (k) put({ jumpy: 'anxious', owing: 'worried', itchy: 'restless', mending: 'relieved' }[k] || 'worried', 66, { jumpy: 'it is probably nothing', owing: 'there is something to pay back', itchy: 'old habits are loud today', mending: 'every day is a little easier' }[k] || 'something is on its mind', { talk: k }); }
      for (const p of ctx.passing || []) if (at >= p.from && at < p.until) put(p.mood, p.w * (1 - 0.4 * (at - p.from) / (p.until - p.from)), p.why, { passing: 1 });
      return L.sort((x, y) => y.w - x.w);
    }
    // the strongest, with the next ones that are nearly as strong
    function of(s, a, at, ctx){
      const L = all(s, a, at, ctx), top = L[0] || { mood: 'calm', w: 20, why: 'nothing is wrong' }, seen = new Set([top.mood]), also = [];
      for (const x of L.slice(1)) if (!seen.has(x.mood) && also.length < 2 && x.w > Math.max(24, top.w * 0.42) && top.mood !== 'asleep'){ seen.add(x.mood); also.push(shape(x)); }
      return Object.assign(shape(top), { also });
    }
    const shape = x => ({ mood: x.mood, name: MOODS[x.mood][0], why: x.why, level: x.w >= 70 ? 3 : x.w >= 38 ? 2 : 1, w: Math.round(x.w), talk: x.talk || MOODS[x.mood][1] });
    return { all, of };
  }
  return { make, MOODS, GROUPS, ILL, MIND };
});
