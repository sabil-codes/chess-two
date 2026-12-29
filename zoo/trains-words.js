// What is said on the train journeys: on the way, in each place, and going home. Only words; the page (zoo/trains-ui.js) says who stands where.
//   A talk is a list of lines [who, text], or {ask: [[answer, [lines...]], ...]}: two answers she can give, both of them fine.
//   who: a person's id; 'a' one of the animals along; 'n' nobody, the story itself. {a} and {b}: names of two animals along; {k}: the keeper.
//   Every place has talks for the first, second and third visit; after that they come round again.
// The words of Darja, Kabyle and Tamahaq, and the facts, are listed with their sources in the job's notes. A native speaker should read them. The care taken:
// lived in and never a costume; no verse, prayer or name of God as decoration; nobody is poor for show, and nobody explains the world: they are busy.
(function (root){
  'use strict';
  const W = {};
  W.NAMES = { rabah: 'Ammi Rabah', fatiha: 'Khalti Fatiha', lina: 'Lina', idir: 'Idir', nadia: 'Nadia', selma: 'Samia', omar: 'Ammi Omar', yamina: 'Yamina', tahar: 'Si Tahar', nadir: 'Nadir', wardia: 'Na Wardia', tiziri: 'Tiziri', salem: 'Ba Salem', mbarka: 'Mbarka', moussa: 'Moussa', dassine: 'Dassine' };

  // ---------- on the way ----------
  // who sits opposite, and what is seen outside, from the first hill to the last (zoo/trains-land.js, KINDS)
  W.RIDE = {
    algiers: { with: 'fatiha', land: ['hills', 'groves', 'groves', 'coast', 'coast'], talk: [
      [['rabah', "Sit, sit. There is a seat for everyone, and one more for whoever comes running."], ['rabah', "Tickets? No. The line belongs to the people sitting on it. Mind the lemons."], ['fatiha', "The lemons are mine. That is to say, they were on my tree. Take one."],
        { ask: [['Thank you, one', [['fatiha', "One? What will the other lemon think? Take three."]]], ["What do I owe you?", [['fatiha', "Listen to this. Owe! You owe me the news. Start from the beginning."]]]] },
        ['a', "Is that all water? Who left it on?"], ['fatiha', "That is the sea. Nobody left it on. It is just like that."], ['fatiha', "My sister has the top house. A hundred and forty steps. She says it keeps her visitors honest."]],
      [['fatiha', "You again! Good. Hold this bag. No, do not look in it. Fine, look in it."], ['n', "It is lemons."], ['fatiha', "The tree does not know when to stop. So the street does not run out. It is a good arrangement and nobody arranged it."], ['a', "Can I sit by the window? I am sitting by the window."], ['rabah', "Everybody sits by the window. I had them made that way."]],
      [['rabah', "Tea. Careful, it is hot, and it has opinions."], ['fatiha', "He puts in too much sugar."], ['rabah', "I put in the right amount of sugar and then a little for the road."], { ask: [['It is perfect', [['fatiha', "Do not encourage him."], ['rabah', "Encourage me."]]], ['It is quite sweet', [['rabah', "Thank you."], ['fatiha', "That was not praise, Rabah."]]]] }],
    ] },
    constantine: { with: 'lina', land: ['groves', 'hills', 'plains', 'plains', 'gorge'], talk: [
      [['lina', "Is this seat taken? The big case is not luggage. It is a lute, and it gets the window."], ['a', "Does it eat?"], ['lina', "Strings. One a month."], ['n', "Out on the plain a stork stands on a chimney, doing nothing, very well."],
        { ask: [['Will you play?', [['lina', "Two years I have been learning one song. It has a middle now."], ['n', "She plays the middle. It is lovely. It stops as if somebody had come in."]]], ['Where do you study?', [['lina', "With an old man over a bakery. He is paid in bread. So am I, actually."]]]] },
        ['rabah', "We are nearly there. If somebody is afraid of heights, look at your shoes. If somebody has no shoes, look at mine."]],
      [['lina', "The song has an end now. I do not like it. I am thinking of going back to when it was only a middle."], ['a', "I like middles. They are where the jam is."], ['lina', "See, {a} understands music."], ['rabah', "Storks on the left! They own the left."]],
      [['lina', "I taught the first part to three children on my stairs. Now they play it better, and wrong, and I have started to play it wrong too."], { ask: [['Is that bad?', [['lina', "It is how I got it. Somebody played it wrong to me."]]], ['Play it their way', [['n', "It has a hop in it now. {b} hops."]]]] }],
    ] },
    kabylia: { with: 'idir', land: ['coast', 'hills', 'olives', 'olives', 'mountains'], talk: [
      [['idir', "Azul. Are you for olive day? Everybody on this train is for olive day. Look at the shoes."], ['n', "Everybody has terrible shoes on."], ['idir', "My grandmother has a hundred and six trees. My grandmother has two arms. You see how it goes."],
        { ask: [['We have paws', [['idir', "Paws are good. We have never had paws."]]], ['How does it go?', [['idir', "Her trees today, the neighbours' tomorrow, then the man with the bad back. When it is all done, we eat. We also eat before."]]]] },
        ['a', "The mountains have hats on."], ['idir', "That is snow. The real train stops down in the valley, by the way. This one has not been told."]],
      [['idir', "She counts the trees again every year. There are a hundred and seven now."], ['a', "Who made the other one?"], ['idir', "A bird, we think. It has not come forward."], ['rabah', "Tunnel! Whoever wants to howl, now is the time."], ['n', "Everybody howls. Ammi Rabah howls the longest."]],
      [['idir', "I brought gloves for everyone. Then I remembered who everyone was."], ['n', "There are eleven gloves. {a} puts four of them on."], ['idir', "That is better than how I wear them."]],
    ] },
    timimoun: { with: 'nadia', land: ['hills', 'steppe', 'atlas', 'reg', 'dunes'], talk: [
      [['rabah', "On paper the rails stop at Béchar. This train has never read the paper."], ['nadia', "I'm a nurse. I do four villages. In each one they ask how I am, and I have to say, because they check."],
        { ask: [['How are you?', [['nadia', "See? It has begun. I am well. My knee is not. Thank you for asking."]]], ['That is a long way', [['nadia', "It is one road and a great many cups of tea. The tea takes longer."]]]] },
        ['a', "Where did all the trees go?"], ['nadia', "Wait."], ['n', "They wait. For a long time the window has only two colours in it, and both of them are enough."], ['nadia', "There. That dark line. Every bit of that is somebody's water."]],
      [['nadia', "{k}! And the small ones. Sit, tell me what hurts."], ['a', "My name is too short."], ['nadia', "Take it twice a day, with food."], ['n', "{a} is much better."], ['rabah', "Sheep on the line. They have right of way. They told me themselves."]],
      [['nadia', "The clinic roof is finished. Forty people, two Fridays, and one of them could actually do it."], ['nadia', "The rest of us carried. Carrying is most of a roof."], ['a', "I could carry."], ['nadia', "I know. I have put you down for the next one."]],
    ] },
    tassili: { with: 'selma', land: ['steppe', 'palms', 'reg', 'dunes', 'rocks'], talk: [
      [['selma', "I study rivers. No, do not look out yet. They are not there. That is what makes it interesting."], ['a', "I also have a thing that is not there."], ['selma', "Then we are colleagues."], ['rabah', "After Touggourt there are no more rails. I pick up the ones behind us and put them down in front."],
        { ask: [['Really?', [['rabah', "It keeps me fit. {a}, bring me that sleeper."], ['n', "{a} brings it. {a} will never be this proud again."]]], ['Can we help?', [['rabah', "I hoped you would ask. My back has been hoping for years."]]]] },
        ['selma', "The name of the place means plateau of rivers. People do not forget water. They keep it in the name."]],
      [['selma', "I found one! A river. It is five thousand years late."], ['a', "Did it say sorry?"], ['selma', "It left some very nice pebbles. In my subject that counts."], ['n', "She gives {a} a pebble. It is round and has been for a long time."]],
      [['n', "Nobody says much. The dark comes up out of the ground here, and the sky stays light for a while without it."], ['selma', "This is my favourite part. When you can't tell if it is late or only big."], ['rabah', "Tea?"], ['selma', "Now it is my favourite part."]],
    ] },
  };
  // what the animals say at the window, now and then, by nature
  W.WINDOW = { shy: ["If I sit very still, the mountain does not notice us.", "I waved. Then I hid. I think it went well."], greedy: ["Does the tea have a cake?", "I can smell the next place."], sleepy: ["Wake me when it is a place.", "I am watching with my eyes shut."], showoff: ["They are all looking at me. It is a big window.", "I could run faster. I just like sitting."], clingy: ["Is everybody still here? Good. I counted.", "Your side of the seat is warmer."], brave: ["I looked straight down. Twice.", "If the bridge is scared, it can hold on to me."] };

  // ---------- the places ----------
  W.PLACE = {
    algiers: { light: ['Morning', 'Evening'], arrive: ["Up from the harbour the white houses climb over each other to see the sea.", "The lamps are on. Somebody is frying something, and the whole stair knows."],
      thing: { name: 'The baskets', by: 'omar', ask: "Can you help me? My knees have stopped speaking to the stairs.", go: 'Help with the baskets', how: ["Every window lets its basket down on a rope.", "Put in what the picture shows. Tap the thing, then the basket.", "What comes down again is for somebody else."] },
      done: ["Nobody paid, and nobody is short. I have checked twice. I do not know where I went wrong.", "Take this. It was in the last basket, and it says your name. It is spelled {k}, so it must be you."],
      talk: { omar: [
        [['omar', "Marhba! Mind the step. Mind the next one too. There are a good many. I lose count at the top."], ['omar', "No car has ever come up here. The donkey does the rubbish. He is the only one of us with a uniform."]],
        [['omar', "Saha, {k}. You came back! And the stairs did not put you off. They put off my cousin in 1987."], ['a', "Is he still down there?"], ['omar', "He opened a shop."]],
        [['omar', "I had bread left over once. It was a scandal. Now we ask round first."], ['omar', "What is too much for one window is supper for the next."]]],
      yamina: [
        [['yamina', "Up here! No, higher. I would come down, but then who would shout?"], ['yamina', "From the roof you can see the ships. We used to know them all by their coughs."]],
        [['yamina', "The jasmine is for the smell. The smell is for the street. I only hold the pot."], { ask: [['It is beautiful', [['yamina', "Then you must have a cutting. No arguing. It grows better when it is given."]]], ['Does it need much?', [['yamina', "Water, and somebody to say good evening to."]]]] }],
        [['yamina', "At night we take the chairs up to the roof. One brings coffee, one brings the news, and I bring the opinion."]]] },
      touch: { cat: "It belongs to the whole street. It eats at seven houses and has told none of them.", door: "A blue door, a brass hand to knock with. Behind it somebody laughs, and then somebody else does.", sea: "A ship says something long and low. The town says it back.", laundry: "Shirts, a sheet, one very small sock. All of them are pretending to be sails." } },
    constantine: { light: ['Late sun', 'Blue hour'], arrive: ["The town sits on a rock, and all round it there is nothing, going down. So they built bridges.", "The lamps on the bridge come on one after another, as if somebody were walking there with a match."],
      thing: { name: 'The copper tray', by: 'tahar', ask: "A tray is a circle with patience. Sit. I will hold it still.", go: 'Hammer a tray', how: ["Pick a tool, then tap on the copper.", "Every mark goes all the way round by itself: eight of you, hammering.", "There is no wrong one. Press Finished when it looks finished."] },
      done: ["Look at that. No machine made this. A machine would have been worried about it.", "It is yours. What would I do with it? It has your hand in it."],
      talk: { tahar: [
        [['tahar', "Come in, come in. Do not mind the noise. The noise is the shop."], ['tahar', "My grandfather hammered here. You can still hear some of his. It takes copper a long time to be quiet."]],
        [['tahar', "A man wanted two hundred trays, all the same. I said, which one is the same?"], ['a', "What did he say?"], ['tahar', "He sat down. He made one. He comes on Tuesdays now."]],
        [['tahar', "I have an apprentice. I show her how, and she shows me why. We are both paid in lunch."]]],
      nadir: [
        [['nadir', "Careful, it sways. It is meant to. A bridge that does not move is thinking about it too hard."], ['nadir', "A hundred and seventy-five metres down to the river. For seventeen years no bridge in the world was higher. Then somebody built one in Colorado. We do not talk about Colorado."]],
        [['nadir', "I play here because of the echo. I play a line, and the rock plays it back a little better."], { ask: [['Play me a line', [['n', "He plays it. The gorge thinks about it, and plays it back. {b} looks behind the rock for the other one."]]], ['Does it ever get it wrong?', [['nadir', "Once. I use that version now."]]]] }],
        [['nadir', "People ask which side is the better one. I have looked into it. It is the middle."]]] },
      touch: { stork: "A stork comes over the edge, sees how far down it is, and carries on as if it had known.", rope: "The cable hums when you touch it. It has been humming since 1912.", river: "Far below, the Rhumel. It cut all this by itself, and it has never once mentioned it.", kettle: "Coffee with a drop of orange blossom water in it. The whole gorge smells of being welcome." } },
    kabylia: { light: ['Clear and cold', 'First snow'], arrive: ["Red roofs along the ridge, snow behind them, and under every tree a net and an argument about where the net should go.", "It has started to snow, just a little. The olives do not mind, so nobody else is allowed to."],
      thing: { name: 'Olive day', by: 'wardia', ask: "Good, hands. Paws, even better. Take a comb. Be polite to the branch.", go: 'Join in', how: ["Stroke the comb along the branches, and the olives let go.", "The others shake, carry and mostly eat.", "Leave the last few. The birds helped too."] },
      done: ["A hundred and six trees, and not one of us did it. All of us did. Sit, eat, before Idir finds the pot.", "Take the little tree with you. It wants to see something of the world, and it can't, because it is a tree."],
      talk: { wardia: [
        [['wardia', "Azul, azul. You are too thin. All of you. Even that one."], ['wardia', "Today is twiza. Nobody works for anybody. Everybody works for the tree, and the tree works for everybody."]],
        [['wardia', "When we were girls we sang from one hill to the other. They sang back. If they sang badly, we knew their olives were bad too."], { ask: [['Sing me one', [['n', "She sings two lines, low, to the branch. From the next hill somebody answers. It is the postman."]]], ['Do you still sing?', [['wardia', "Only when I work. So yes."]]]] }],
        [['wardia', "They offered to buy the hill. All of it. I asked them what they would do with it. They said, own it."], ['a', "And then?"], ['wardia', "That is what I asked."]]],
      tiziri: [
        [['tiziri', "I am in charge of the net. If you step on it, I have to shout. It is not personal."], ['tiziri', "I'm nine. I have been in charge since I was seven."]],
        [['tiziri', "There is a monkey up in the cedars who steals figs. We leave some out, so that it is not stealing."], ['a', "That is very clever."], ['tiziri', "It was the monkey's idea."]],
        [['tiziri', "My jar won. Well, there was no prize. But everybody put flowers in mine first."]]] },
      touch: { fire: "Bread on the fire, on a clay plate. It is ready when somebody burns their fingers.", jar: "Red clay with black lines, a pattern for every house. This one has a mistake in it, on purpose, so the potter could get out.", goat: "The goat is tied up, because of the tablecloth. It remembers the tablecloth.", peak: "The Djurdjura, with its snow on. The village says good morning to it, and it has never been late." } },
    timimoun: { light: ['Sunset', 'Night'], arrive: ["Everything here is red: the walls, the ground, the evening. In between lie the gardens, so green that it looks like a mistake.", "The walls are still warm from the day. Behind the gardens people stand in a ring, shoulder to shoulder, and begin to sing."],
      thing: { name: 'The water comb', by: 'salem', ask: "The water comes a long way, in the dark, on its own. The least we can do is share it properly.", go: 'Share the water', how: ["The stone comb parts one stream into many.", "Tap a gap to take a pebble out. Tap again to go round.", "More palms need a wider gap. Get every garden to the same line."] },
      done: ["Nobody has the most, and nobody has the least. That is not arithmetic, that is manners.", "Good. Now we can all complain about the heat together, as equals."],
      talk: { salem: [
        [['salem', "Marhba bikum. Listen. Under your feet. No, more quietly."], ['n', "Far down, something is running."], ['salem', "A tunnel, by hand, with a slope so small that only water can feel it. My people measure what comes out. I am the one with the pebbles."]],
        [['salem', "A man came with a pump. Very fast. It drank the well, and then it drank his neighbour's well."], ['salem', "The foggara gives what the ground gives. It is slow, and it is still here."], { ask: [['And the man?', [['salem', "He has a garden on the third channel. He is learning the pebbles."]]], ['Who built it?', [['salem', "Everybody's grandfather. Ask anyone. They will all say it was theirs, and they will all be right."]]]] }],
        [['salem', "When it is a dry year, every gap gets smaller. Mine first. Otherwise, why would they listen to me?"]]],
      mbarka: [
        [['mbarka', "Under the palms the pomegranates, under the pomegranates the beans, under the beans my cat. It is a house with four floors."], ['mbarka', "Take a date. Take one for the walk. The walk is long, take two."]],
        [['mbarka', "Tonight they sing. It starts so softly that you think you made it up."], ['mbarka', "One voice in the middle, everybody round it, and by the morning only the ones who really know it are left. I'm never one of them. I bring the tea."]],
        [['mbarka', "Somebody new has moved in by the wall. So we all moved over a little. You would not even see it."], ['a', "I like it when people move over."]]] },
      touch: { palm: "It leans over to look at you. It has been leaning for sixty years, so it is not about you.", wall: "Red clay, and still warm. You can see the hands of whoever put it on.", dune: "The dune has moved since you got here. Only a little. It is being polite about it.", bird: "A dove drinks from the channel first. Nobody measures that." } },
    tassili: { light: ['Dusk', 'Before sunrise'], arrive: ["The rocks stand together like people who were talking until you came.", "It is still dark. Behind the rocks somebody has begun to paint the edge of the sky."],
      thing: { name: 'The old pictures', by: 'moussa', ask: "Bring the lamp. Hold it low and to the side. They only come out for light that is polite.", go: 'Take the lamp', how: ["Move the lamp slowly along the rock.", "When something shows, stay with it until it is sure of you.", "Look, and draw it in the book. We never touch: a hand is a kind of weather."] },
      done: ["They drew their cows, and their friends, and somebody swimming. They could have drawn anything.", "Keep the page. The wall stays here, that is what it is good at."],
      talk: { moussa: [
        [['moussa', "You are welcome. Sit where the wind is not. I will show you where it is not."], ['moussa', "There are more than fifteen thousand pictures up here. Somebody counted. Then he sat down for a while."]],
        [['moussa', "There is a tree behind that rock that was here before the road, the border and the word for road."], { ask: [['May I see it?', [['n', "It is a cypress, twisted like a wrung cloth, and quite green. {a} says good evening to it. It seems only right."]]], ['How old is it?', [['moussa', "Two thousand years, they say of some of them. I have never asked. It is rude."]]]] }],
        [['moussa', "People come and say: this is the middle of nowhere. I tell them, no. It is the middle. You came from the edge."]]],
      dassine: [
        [['dassine', "One string. People ask me what happened to the others."], ['dassine', "My mother played, and hers. The women play it, and the men sing or try to. There is room on one string for everybody who was ever here."]],
        [['dassine', "It must not be played with a bad heart. It hears. So first we have tea, and then we see."], ['n', "Three glasses, each from higher up than the last. Nobody plays until the third one is empty."]],
        [['dassine', "This tune is about a well. It takes as long as the walk to it."], ['a', "Are we there yet?"], ['dassine', "Listen. There. Now you can drink."]]] },
      touch: { fire: "A small fire, with bread under it, in the sand. You dig out your supper like a treasure.", arch: "The wind made a door here, and then nobody could agree on where it led.", star: "One star is out already. It looks as if it had come to see who was here.", sheep: "Something with curved horns looks down from the ledge. It is on the wall as well, thousands of years ago, looking exactly like that." } },
  };
  // what the animals say in each place, by who comes to them first
  W.THERE = {
    algiers: ["I met a cat. It has seven names. I have one, but I said it seven times.", "So many stairs, and I sat on every one of them.", "There was a smell, and we followed it, and it was sfenj."],
    constantine: ["I looked over the edge. The edge looked back.", "I said hello to the gorge. It is very polite.", "The bridge moved. I moved too, to be friendly."],
    kabylia: ["I found eleven olives. I found them with my mouth.", "The net is not a bed. I asked.", "They let me carry the big basket. It was empty, but it was big."],
    timimoun: ["I stood in the channel. It went round me. Everybody still got some.", "The ground is warm. I'm going to lie here until I am bread.", "They sang, and I sang, and nobody stopped."],
    tassili: ["There was a picture of me. A very old me.", "It is so quiet that I can hear my whiskers.", "I held the lamp. My shadow was a giraffe."],
  };

  // ---------- going home ----------
  W.HOME = [
    [['rabah', "Everybody in? One, two, ... that one is a cushion. Good. Home."], ['n', "{a} is asleep before the first bend."], ['a', "{k}? Next time, can we also go?"], ['n', "It was a very good question, for somebody asleep."]],
    [['n', "The lamps go by outside, slowly, like somebody checking on you."], ['rabah', "I had an engine once that was in a hurry. I let it go. It suited us both."], ['n', "{b} is leaning on {k}. So is {a}. It is not comfortable, and nobody moves."]],
    [['rabah', "What did you bring them?"], ['n', "You show him. He nods for a long time."], ['rabah', "Enough for everyone. That is the only size worth bringing."]],
    [['n', "Somebody has drawn a small animal in the steam on the window. Nobody says who. {a} has a wet paw."], ['rabah', "Leave it there. That is the timetable now."]],
  ];
  W.MORE = ["You may ride as often as you like. Nothing runs out here except the biscuits.", "The train waits for people. That is the difference between a train and a timetable."];

  // ---------- the baskets of Algiers: who lets one down, what they say when it is right, and the goods ----------
  W.WINDOWS = [
    { who: 'The seamstress', thanks: ["Saha! I will send something down, wait.", "Just what I needed. Pull the rope!"] },
    { who: 'The old sailor', thanks: ["Aye. That is the stuff.", "Haul away! Gently. It is only a basket."] },
    { who: 'The student', thanks: ["You have saved my exam. It is not about this, but still.", "Thank you! I was living on chalk."] },
    { who: 'Yamina', thanks: ["Bless your knees, both of them.", "And here is something for the next one."] },
  ];
  W.GOODS = { bread: 'Bread', lemons: 'Lemons', mint: 'Mint', oil: 'Oil', thread: 'Thread', letter: 'A letter', eggs: 'Eggs', coffee: 'Coffee', kite: 'A mended kite', soup: 'Soup', jasmine: 'Jasmine', socks: 'Knitted socks' };
  W.TOOLS = ['Dot', 'Leaf', 'Star', 'Moon'];
  W.FIGURES = { cow: 'A cow, with somebody\'s favourite pattern.', giraffe: 'A giraffe. There was grass here then, and somebody tall enough to reach over it.', swimmer: 'Somebody swimming. In the Sahara.', dancers: 'Three people dancing. The one at the end is a little late.', sheep: 'A sheep with great curved horns. It still lives here.', croc: 'A crocodile. There were some in the pools here until about a hundred years ago.', calf: 'A calf, and next to it the cow it belongs to.', runner: 'Somebody running, with the wind in their hair.' };

  // ---------- helpers ----------
  const curl = W.curl = s => s.replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019');
  // names filled in; who: {a, b, k}
  W.fill = (s, who) => curl(s).replace(/\{([abk])\}/g, (m, k) => who[k] || who.a || 'Somebody');
  // the talk for visit n (from 0): the first three in order, then round again
  W.pick = (list, n) => list[n % list.length];
  // every line there is, for the tests: [where, who, text]
  W.all = function (){
    const out = [], walk = (at, l) => l.forEach(x => Array.isArray(x) ? out.push([at, x[0], x[1]]) : x.ask.forEach(([label, more]) => { out.push([at, 'k', label]); walk(at, more); }));
    for (const [id, r] of Object.entries(W.RIDE)) r.talk.forEach((l, i) => walk('ride ' + id + i, l)); for (const [id, p] of Object.entries(W.PLACE)) for (const [who, t] of Object.entries(p.talk)) t.forEach((l, i) => walk(id + ' ' + who + i, l)); W.HOME.forEach((l, i) => walk('home' + i, l));
    for (const [id, p] of Object.entries(W.PLACE)) for (const t of [...p.arrive, ...p.done, p.thing.ask, ...p.thing.how, ...Object.values(p.touch)]) out.push([id, 'n', t]); for (const l of Object.values(W.WINDOW).concat(Object.values(W.THERE))) for (const t of l) out.push(['animals', 'a', t]); return out;
  };
  if (typeof module === 'object' && module.exports) module.exports = W; else root.ZooTrainWords = W;
})(typeof self !== 'undefined' ? self : this);
