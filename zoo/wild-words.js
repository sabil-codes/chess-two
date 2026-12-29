// What is said on the mountain behind the zoo's woods (zoo/wild.js says in what order, zoo/wild-ui.js shows it). Only words.
//   A talk is a list of lines [who, text], or {ask: [[answer, [lines...]], ...]}: two answers she can give, both of them fine.
//   who: tasadit, hectare, tiziri, a kind of animal (it speaks for itself), 'n' nobody: the story. {k}: the keeper.
//   PAGE: what is written on the back of the Company's ledger after each part. All of it is history; `src` says where it stands, and every name, date and
//   number is in the job's notes with its source. Made up are Na Tasadit, Monsieur Hectare, his Company, its ledger and the statue: nobody real is mocked.
// The care taken: it takes sides, against colonial rule and those who ran it, by name, and never against a people. Cruelty is said and not shown, and never
// a joke, a game or a prize; the jokes are on the paper, the helmet and the desk. No animal dies here. No faith is preached, and nobody is told what to feel.
(function (root, factory){ const W = factory(); if (typeof module === 'object' && module.exports) module.exports = W; else root.ZooWildWords = W; })(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const W = {};
  W.NAMES = { tasadit: 'Na Tasadit', hectare: 'Monsieur Hectare', tiziri: 'Tiziri', porcupine: 'Porcupette', wolf: 'The pup', macaque: 'The macaque', hyena: 'The hyena', partridge: 'The smallest chick', nuthatch: 'The nuthatch', eagle: 'The eagle', gazelle: 'The gazelle', cheetah: 'The cheetah', genet: 'The genet', boar: 'The littlest boar', stag: 'The stag' };

  W.PART = {
    // ---------- 1. the way up ----------
    wire: { name: 'The way up', light: 'day', go: 'Free the little one',
      how: ["Lift the strand that lies on top of all the others.", "A strand that is still under another only creaks. Nothing hurts.", "Slowly is quick enough."],
      before: [
        ['n', "Behind the last tree of the zoo a path goes up. It has always been there. Somebody hung a sign on it."],
        ['n', "STATE FOREST. KEEP OUT. The letters are French, and older than anybody who could have agreed to them."],
        ['tasadit', "You read the sign and came in anyway. Good. Sit. We are going to get along."],
        ['tasadit', "Azul. I am Tasadit. They say Na Tasadit here, because I am old and I shout. I look after the mountain."],
        { ask: [['Who hung up the sign?', [['tasadit', "France did. They took Algiers in 1830, and they needed twenty-seven more years to get up here. Then they hung up a sign."]]], ['Whose forest is it?', [['tasadit', "That is the right question. They brought cannon up here for twenty-seven years to give it the wrong answer."]]]] },
        ['tasadit', "They burned the villages and cut the fruit trees. A house takes you one summer. An olive tree takes you your grandfather."],
        ['tasadit', "And then came the wire. Round the forest, so that the people who had always lived from it would be thieves in it."],
        ['porcupine', "Excuse me. I am attached to something. I did not choose it."],
        ['tasadit', "There. Every spring it catches somebody. My hands shake now. Yours do not."]],
      after: [
        ['porcupine', "I am loose! I am going to be loose all night!"],
        ['porcupine', "You can have this one. It came out by itself. It is my best one."],
        ['n', "A quill, black and white, as long as a pen. Na Tasadit looks at it as if it had said something."],
        ['tasadit', "The Company that had this forest kept a ledger. Every tree, every animal, every fine. We are in it too, as numbers. I have it. I stole it."],
        ['tasadit', "In July 1962. I was fifteen, the whole country was dancing, and nobody was watching the office."],
        ['tasadit', "All those pages, {k}, and it never crossed their minds that paper has another side."],
        { ask: [['What goes on the other side?', [['tasadit', "What happened."]]], ['I have a pen now', [['tasadit', "So you have. Then I will talk, and you will write, and he can go and be prickly somewhere."]]]] }],
      page: { title: 'How they got up here', text: ["France invaded Algeria in June 1830. Algiers fell on July 5.", "General Bugeaud told the people of these mountains what he would do: \u201CI will burn your villages and your harvests, I will cut down your fruit trees.\u201D He did.", "Kabylia held out until 1857. Then Marshal Randon came up with an army of more than 25,000 men.", "Lalla Fatma N\u2019Soumer had helped to lead the defence of the Djurdjura. She was captured on July 11, 1857, and died a prisoner six years later, at about 33.", "One of the last places to fall is called Aguemoun Izem. It means the lion\u2019s hill."], src: ['Insaniyat: the French campaigns in the Djurdjura, 1844 to 1857', 'Baudicour, 1853'] } },

    // ---------- 2. the price list ----------
    price: { name: 'The price list', light: 'day', go: 'Cross it out',
      how: ["Draw the quill through a line of the list.", "All the way across. It is a satisfying pen.", "Every one of them."],
      before: [
        ['n', "There is a folding desk on the path. Behind the desk is a helmet. Under the helmet, somewhere, is a man."],
        ['hectare', "Halt! You are standing on the Forest Company. Nine thousand hectares of it. I have a paper."],
        ['tasadit', "Here he is. His great-grandfather had the cork off these oaks. Now he has come back for the rest."],
        ['hectare', "Hectare. Monsieur Hectare. This mountain was granted to us in 1863, with everything on it."],
        { ask: [['Granted by whom?', [['hectare', "By the government!"], ['tasadit', "Whose?"], ['hectare', "...Ours."]]], ['With the animals too?', [['hectare', "The animals above all. There is a price list."]]]] },
        ['hectare', "Lion, forty francs. Panther, forty. Lion cub, fifteen. Hyena, five. Jackal, one franc fifty. Dead, of course. We are not a charity."],
        ['wolf', "One franc fifty. I know what I cost. I would like to know who was selling."],
        ['tasadit', "That list was the law, {k}. 1852. In the year 1880 alone they paid for sixteen lions, a hundred and twelve panthers, a hundred and forty-one hyenas and two thousand nine hundred jackals."],
        ['n', "The pup has a tag in its ear, with a number. It has been trying to look as if it were jewellery."],
        ['tasadit', "Here is the ledger. There is your pen. Do what the list deserves."]],
      after: [
        ['hectare', "You cannot do that! Those are official prices!"],
        ['wolf', "What do I cost now?"],
        ['tasadit', "Nothing. You were never for sale."],
        ['wolf', "Nothing! Then I will take two of me."],
        ['tasadit', "Harmful animals, they called them. We had a list of our own. One law for the French, and a special one for natives, for things that were no crime if a Frenchman did them."],
        { ask: [['For how long?', [['tasadit', "From 1881, by that name, and most of my father's life. He could be fined for being rude. He was very often fined."]]], ['What was that called?', [['tasadit', "The Code of the Native. They were not even ashamed enough to find a nicer name."]]]] },
        ['wolf', "My real name is uccen. In the stories I am extremely clever, and it always goes wrong."],
        ['tasadit', "Hang the list on your wall. Crossed out is how I like it best."]],
      page: { title: 'What a lion cost', text: ["In 1852 the French administration set a bounty on Algeria\u2019s wild animals: 40 francs for a lion or a panther, 15 for a cub, 5 for a hyena, 1.50 for a jackal.", "In 1880 it paid for 3,169 of them: 16 lions, 112 panthers, 141 hyenas and 2,900 jackals.", "The lions are gone from Algeria. So are the panthers, as far as anybody knows. The jackal, whom science now calls the African wolf, is still here, and still laughing."], src: ['Sautayra, Législation de l\u2019Algérie, 1884, as quoted by MaghNord'] } },

    // ---------- 3. one fig ----------
    fig: { name: 'The case of the fig', light: 'day', go: 'Write him ours',
      how: ["Choose what goes on the bill. Four lines at least.", "Press the stamp when it is right.", "It will not be paid today. It will be owed today."],
      before: [
        ['n', "Monsieur Hectare has set up a court. It is the folding desk, with a cloth on it."],
        ['hectare', "The accused took one fig. From a tree. In a forest. In broad daylight."],
        ['macaque', "It was ripe."],
        ['hectare', "Article one! The forest is closed to whoever lives in it."],
        ['tasadit', "He is not making that up. Your goat ate grass in your own forest: a crime. If a forest burned, the whole tribe paid, guilty or not, and then it was shut to them for six years."],
        ['tasadit', "Ninety thousand charges, in 1883 and 1890. It was Jules Ferry who read that number out, in Paris, and he was no friend of ours."],
        ['hectare', "That will be sixteen francs. Per fig."],
        { ask: [['One fig, against a country?', [['tasadit', "Say that again, louder. He has the helmet on."]]], ['Give me the paper', [['hectare', "At last! Somebody who respects a form."]]]] },
        ['tasadit', "Turn it over, {k}. And now write him ours."]],
      after: [
        ['hectare', "This is absurd! One cannot simply send a bill for a hundred and thirty-two years!"],
        ['macaque', "Plus figs."],
        ['tasadit', "He is right about one thing. There is no number for it. That was never a reason to write nothing."],
        ['hectare', "I shall... have it looked at."],
        ['n', "He folds it very small."],
        ['tasadit', "They all fold it very small. That is why we made a copy."],
        ['macaque', "Case dismissed. I am the judge now. I have the cloth."]],
      page: { title: 'Thieves in their own forest', text: ["The French forest code of 1827 was applied in Algeria to the letter. Grazing, clearing and burning a field, which had fed people here for centuries, became crimes.", "A law of 1874 punished whole tribes for forest fires, whoever had lit them. A burned forest was closed for six years, even to those who had the right to use it.", "Nearly 800,000 people who lived from the forests came under the foresters\u2019 rule. In one single year the fines came to 1,600,000 francs."], src: ['Rouire, Les Indigènes algériens, Revue des Deux Mondes', 'Fredj on Diana K. Davis, La Vie des idées, 2013'] } },

    // ---------- 4. the oldest lie ----------
    lie: { name: 'What they say about her', light: 'dusk', go: 'Go to her slowly',
      how: ["Hold to walk. Let go to stand still.", "Walk while she looks away. Stand when she looks at you.", "If she is startled she only steps back a little. There is no hurry."],
      before: [
        ['tasadit', "There is somebody behind that rock. She will not come out. She has heard what people say about her."],
        ['hectare', "Hyena. Harmful. Cowardly. Digs things up. Five francs."],
        ['hyena', "I clean. Somebody has to."],
        ['tasadit', "Even we say it. That is the trouble with a lie. It moves into everybody's house."],
        ['hectare', "And look at this slope! Bare! That is you people, with your goats. We had to come and teach you trees."],
        ['tasadit', "There it is. The big one. This was a garden under the Romans, they said, and then we came and turned it into dust. They taught it in school. I had to learn it by heart."],
        { ask: [['Is any of it true?', [['tasadit', "A historian spent years checking. It was put together from old books and wishful thinking. But it was very useful. You can take a lot of land from people if it is for the land's own good."]]], ['Who cut down the trees, then?', [['tasadit', "Between 1890 and 1940 the forests shrank as never before. And who had the axes, and the railway, and the cork, and the law?"], ['hectare', "I would have to look that up."], ['tasadit', "Look it up."]]]] },
        ['tasadit', "She half believes it herself by now. So go slowly. There has been a price on her head since 1844."]],
      after: [
        ['hyena', "You smell of ink and porcupine. That is a good smell."],
        ['hyena', "They say that I laugh at people. That is another hyena. I don't laugh. It is just my face."],
        { ask: [['You are not harmful', [['hyena', "Say that once more. Slower."]]], ['Thank you for cleaning', [['hyena', "Nobody has ever... Excuse me. There is something in my mane."]]]] },
        ['hectare', "Sentiment!"],
        ['n', "She looks at him. She doesn't do anything else."],
        ['hectare', "I said nothing."],
        ['tasadit', "Here, {k}. A cork oak, one hand high. Take the bark off a grown one the right way and it lives on, and does it again, for two hundred years. The Company never had the patience."]],
      page: { title: 'The story they told about the land', text: ["French officials, scholars and schoolbooks said that North Africa had been a fertile garden under Rome, and that its own people had ruined it.", "The historian Diana K. Davis has followed that story back to its sources. It was a legend, and it did a job: it made it look right to take land and forests away from the people who lived there.", "Between 1890 and 1940, under colonial rule, the forests of Algeria shrank steeply."], src: ['Diana K. Davis, Resurrecting the Granary of Rome, 2007', 'Fredj, La Vie des idées, 2013'] } },

    // ---------- 5. the stick ----------
    stick: { name: 'Ten steps home', light: 'day', go: 'Lead them home',
      how: ["Draw a way for the chicks with your finger.", "They follow one another. Keep them out of the thorns and the wire.", "The one at the end always catches up."],
      before: [
        ['partridge', "This morning we were one family. Then there was a fence, and I am on the wrong side of it, and so are they."],
        ['n', "Behind the smallest chick stand five more, in a row, according to how worried they are."],
        ['tasadit', "That is how it was done to us too. After 1871."],
        ['tasadit', "A third of the country rose that year. First Cheikh Mokrani. Then Cheikh Aheddad, eighty years old, in the market at Seddouk."],
        ['tasadit', "He threw his stick on the ground and said: we will throw them into the sea, the way I throw down this stick."],
        ['hectare', "An insurrection. It was put down. Correctly, with receipts."],
        ['tasadit', "Receipts! A fine of thirty-six million francs, for minding. Four hundred and fifty thousand hectares taken. And people put on ships to New Caledonia, at the other end of the world."],
        { ask: [['Did they come back?', [['tasadit', "Some, after thirty years. Some are buried out there. Their great-grandchildren still have our names. One of them became the mayor."]]], ['What happened here?', [['tasadit', "The poet Si Mohand lost his father, his uncle and every field that way. He worked in other people's gardens after that, and made poems. Nobody ever managed to confiscate one."]]]] },
        ['partridge', "Are they going to put us on a ship?"],
        ['tasadit', "No, little one. You are going ten steps. {k} will show you the way."]],
      after: [
        ['n', "The mother counts. One, two, three, many. That is all of them. She counts again, because it is so nice."],
        ['partridge', "I was the last. That is the important one."],
        ['hectare', "Those birds have crossed a boundary!"],
        ['partridge', "Where? I only saw a hole."],
        ['tasadit', "My mother called us that. Tasekkurt, partridge. She meant pretty. She also meant: small, brown, and quite impossible to keep in one place."]],
      page: { title: '1871', text: ["On March 16, 1871 Cheikh El Mokrani led the rising that carries his name. About a third of the people of Algeria joined it. Cheikh Aheddad called on his brotherhood to rise on April 8, when he was about eighty.", "It was crushed. Kabylia was fined 36 million francs, and 450,000 hectares were taken and given to settlers.", "Cheikh Aheddad died in prison in 1873. Others were deported to New Caledonia. When the French Communards out there were pardoned in 1879, the Algerians were not. They had to wait until 1895."], src: ['Wikipedia: Mokrani Revolt; Cheikh El Haddad; Algerians of the Pacific; Si Mohand'] } },

    // ---------- 6. what was counted ----------
    count: { name: 'What they never counted', light: 'day', go: 'Listen for her',
      how: ["Stand still. She calls every few moments.", "Tap a tree to put your ear to it. The louder she is, the wider the rings.", "When it is the right one, she comes out by herself."],
      before: [
        ['hectare', "I will have you know that everything is in the register. Every species! We had scholars. A hundred and thirty-two years of scholars."],
        ['tasadit', "Every one?"],
        ['hectare', "Every one."],
        ['n', "Somewhere above his helmet something says: tsiit."],
        ['tasadit', "That is a bird the size of a fig. She lives in five of our woods and nowhere else on Earth. Science first heard of her in October 1975."],
        { ask: [['After they had left?', [['tasadit', "Thirteen years after. It was a young Belgian who saw her, up on Mount Babor. He had the good manners to look up."]]], ['Did you know about her?', [['tasadit', "Of course we knew about her. Nobody had asked."]]]] },
        ['nuthatch', "Tsiit. I was here the whole time. The whole time!"],
        ['tasadit', "Now she has lost herself among the oaks. Do not look in his book, {k}. Listen."]],
      after: [
        ['nuthatch', "You found me! It took you two minutes. It took them a hundred and thirty-two years and they did not."],
        ['hectare', "I shall add it to the list."],
        ['nuthatch', "No, thank you."],
        ['tasadit', "Under Mount Babor there is something else that they did not count. I have to tell you that too. Leave a line empty first."],
        ['tasadit', "On May 8, 1945 the war in Europe was over. In S\u00e9tif people marched, and some carried our flag, because they wanted to be free as well. The police fired."],
        ['tasadit', "People killed about a hundred Europeans in their rage. And then came the army, and settlers with guns. Village after village, around Kherrata, for weeks. From planes. From ships."],
        { ask: [['How many people?', [['tasadit', "The French state said about a thousand. Historians say many thousands. Here we say forty-five thousand. Nobody can tell you, because nobody wrote it down."]]], ['Stay beside her', [['n', "You sit next to her for a while. The bird has gone quiet as well."]]]] },
        ['tasadit', "They could tell you how many jackals they had killed in 1880. Two thousand nine hundred. They knew that to the last jackal."]],
      page: { title: 'Counted, and not counted', text: ["The Kabyle nuthatch lives in Kabylia and nowhere else in the world. Jean-Paul Ledant saw it on Mount Babor on October 5, 1975. No colonial scholar had ever noticed it.", "On May 8, 1945 police fired on a march for Algerian freedom in S\u00e9tif. About a hundred Europeans were killed in the rising that followed. The army and settlers\u2019 militias answered with weeks of killing around S\u00e9tif, Kherrata and Guelma.", "How many Algerians died is still not known. The official French figure was 1,165. Estimates by historians go from 6,000 to 30,000. Algeria remembers 45,000."], src: ['BirdLife; Wikipedia: Algerian nuthatch', 'Jean-Pierre Peyroulou, Sciences Po, 2008'] } },

    // ---------- 7. the forbidden zone ----------
    zone: { name: 'The forbidden zone', light: 'late', go: 'Mend the wing', film: 'zone',
      how: ["Take out the wire, one piece at a time. Pull along it, not across.", "Then wind the bandage round.", "She will tell you that it does not hurt."],
      before: [
        ['eagle', "I do not need help. I am sitting here on purpose."],
        ['tasadit', "My father used to say that."],
        ['tasadit', "An eagle sees everything, {k}. So let me tell you what this one's grandmother saw, in 1957."]],
      between: [
        ['n', "Monsieur Hectare says nothing. He looks at his shoes. They are good shoes."],
        ['tasadit', "The wire in her wing is from there. It is still lying about. Nobody came back for it."]],
      after: [
        ['eagle', "It was on purpose. But thank you."],
        { ask: [['What did you do then?', [['tasadit', "I got out under the wire, and after that I carried bread up here, at night, without a lantern. Nobody looks twice at a girl with a basket. They should have."]]], ['How did you bear it?', [['tasadit', "I was angry. It keeps you warm. I recommend it: a little every day, for life. And then you go and water something."]]]] },
        ['eagle', "I can see your zoo from up there. I can see the small one stealing biscuits. I will not say who."]],
      page: { title: 'Behind wire', text: ["The war for independence lasted from 1954 to 1962. To cut the fighters off from the villages, the French army emptied the mountains.", "By the end of 1960 more than two million Algerians were held in over a thousand camps. That was nearly one in four.", "What lay outside was declared a forbidden zone. Whoever was seen there could be shot. Villages were razed, and forests were bombed with napalm.", "The historian Fabien Sacriste reckons that almost 200,000 people died in the camps, many of them babies."], src: ['Wikipedia: Regroupement camps in the Algerian War', 'Fabien Sacriste, Les camps de regroupement en Alg\u00e9rie, 2022'] } },

    // ---------- 8. the line ----------
    line: { name: 'Five thousand volts', light: 'dusk', go: 'Take off the wire',
      how: ["The strand on top comes first.", "This one is older, and there is more of it.", "She is trying very hard to stand still."],
      before: [
        ['gazelle', "Excuse me. Is this where it is being written down? I have come from the Aur\u00e8s. I ran most of it."],
        ['tasadit', "The Aur\u00e8s! Come in, come in. {k}, that is where the war for our freedom was at home from its first night. November 1, 1954. Seventy places at once."],
        ['gazelle', "They said it was a few bandits. Then they sent four hundred thousand soldiers. It seems a great many, for a few."],
        ['gazelle', "I am sorry about my leg. This is from the border. It was electric once. Five thousand volts, all the way down to the sand, with mines on both sides."],
        { ask: [['When was that taken away?', [['gazelle', "The last mines were cleared in 2017. We used to find them before that. We did not mean to."]]], ['Who was it meant for?', [['gazelle', "Everybody. That is how a fence thinks."]]]] },
        ['tasadit', "Fifty-five years after they left, their mines were still at work. Hold her still, {k}."]],
      after: [
        ['gazelle', "Oh. It weighs nothing at all. My leg, I mean."],
        ['gazelle', "Would you write that we were there too? The gazelles. We do not need much room. One line."],
        { ask: [['Two lines', [['n', "She reads them both. Then she reads them again, moving her lips."]]], ['A line of your own', [['n', "She watches the quill all the way to the full stop. Then she breathes."]]]] },
        ['tasadit', "Stay the winter. The Aur\u00e8s will wait. It is good at that."]],
      page: { title: 'The line', text: ["In the first hours of November 1, 1954 the National Liberation Front struck in about seventy places. By 1956 France had more than 400,000 soldiers in Algeria.", "In 1957 the French army closed the borders with the Morice Line: an electric fence of 5,000 volts, with barbed wire and minefields along it, 460 kilometres of it on the Tunisian side.", "People and animals went on dying on those mines long after independence. Algeria declared the last known fields cleared in 2017. France had handed over its maps of them fifty years late."], src: ['Wikipedia: Toussaint Rouge; Algerian War; Morice Line', 'New Lines Magazine, on the maps'] } },

    // ---------- 9. jewels ----------
    jewels: { name: 'Names of jewels', light: 'night', go: 'Let her come nearer',
      how: ["Hold to walk. Let go to stand still.", "She has walked fifteen hundred kilometres. Let her have the last ten.", "She only trusts what does not hurry."],
      before: [
        ['n', "Two eyes stand in the dark, a long way apart from anything."],
        ['cheetah', "Do not get up. I have come from the Ahaggar. I have one thing for your book, and then I will go home."],
        ['cheetah', "They let off bombs in my mountains. The large kind. The kind that has a cloud."],
        ['hectare', "That was science."],
        ['cheetah', "Seventeen of them. The first four in the open air, and then inside the mountain."],
        ['cheetah', "They gave them the names of jewels. Emerald. Ruby. Sapphire. That is how you can tell that somebody is hiding something."],
        ['tasadit', "From 1960 until 1966. Now do the sum, {k}. We were free from 1962."],
        { ask: [['They went on after that?', [['tasadit', "Eleven times. It was in the small print of the peace."]]], ['Were there people there?', [['cheetah', "There were always people there. It was called empty by somebody who had not said good morning to them."]]]] },
        ['cheetah', "On the first of May 1962 the mountain cracked open. The cloud went east. Two ministers had come to watch, and they were in it. So were the tents, and the goats, and we."],
        ['tasadit', "Come nearer to the fire. Nobody here will jump up."]],
      after: [
        ['cheetah', "There are so few of us left that each of us has a whole country. It is too much country."],
        ['cheetah', "What they buried there is still there. People have asked for the maps. Write that down twice."],
        { ask: [['It is written twice', [['cheetah', "Good. Then I did not walk here for nothing."]]], ['Stay a while', [['cheetah', "Until it gets warm. I am told that you have a fire, and somebody who shouts. It sounds like home."]]]] }],
      page: { title: 'The bombs in the desert', text: ["Between 1960 and 1966 France let off seventeen nuclear bombs in the Algerian Sahara: four in the air near Reggane, thirteen inside a mountain of the Ahaggar, at In Ekker. Eleven of them came after independence.", "The test of May 1, 1962 was called B\u00e9ryl. The mountain did not hold, and a radioactive cloud drifted over soldiers, two ministers and the people who lived there.", "Where all the waste was left has never been fully told. People there are still asking."], src: ['Wikipedia: In Ekker series; B\u00e9ryl incident', 'The Conversation, 2022; New Lines Magazine'] } },

    // ---------- 10. the lion's rock ----------
    rock: { name: 'The Lion\u2019s Rock', light: 'night', go: 'Follow the genet', film: 'izem', filmAfter: true,
      how: ["The genet goes ahead. Its eyes shine when the lantern finds them.", "Hold the light where you want to go.", "There is no wrong way up. Some are only longer."],
      before: [
        ['tasadit', "Leave the book shut tonight. Take the lantern. There is a name up here that has nobody in it."],
        ['genet', "I know the way. I know every way. Keep up."],
        ['hectare', "At this hour? There is nothing up there. It is not even on the plan."],
        ['tasadit', "Then stay here with the plan."]],
      after: [
        ['genet', "I'm only small. But I sit up here most nights, so that somebody does."],
        { ask: [['So will I, sometimes', [['tasadit', "Good. It does not have to be every night. Only never nobody."]]], ['Leave the lantern burning', [['tasadit', "Take it with you. I have hung up another one. There is always another one."]]]] }],
      page: { title: 'Izem', text: ["The lion was izem in Kabyle. An older word, war, lives on only in the names of places, like Azru bbwar, a rock near Mizrana: the lion\u2019s rock.", "After a century of bounties and cleared forests a few lions were still hiding in Kabylia. People on a bus saw one near Beni Ourtilane in 1956.", "In 1958 the forest north of S\u00e9tif was destroyed in the French-Algerian war. No wild lion has been seen in Algeria since. Scientists think that this is where the last ones were lost."], src: ['Black, Fellous, Yamaguchi and Roberts, PLOS ONE, 2013', 'La D\u00e9p\u00eache de Kabylie, on the names of animals'] } },

    // ---------- 11. pulling ----------
    pull: { name: 'Everybody pulls', light: 'day', go: 'Pull',
      how: ["Everybody pulls on the same beat.", "Press when the ring closes on the hand.", "If you miss, they wait for you. That is the whole idea."],
      before: [
        ['boar', "We dig. It is what we do. We have dug out nine of these posts by accident."],
        ['boar', "Would you like us to do it on purpose?"],
        ['tasadit', "Listen to that! A whole mountain, and it had to be somebody that size. Call them, {k}. All of them. This is a twiza."],
        ['tiziri', "I'm in charge of the pulling. I have done nets, but it is the same thing with more swearing. Grandmother says that I may not do the swearing."],
        ['hectare', "That wire is the property of the Company!"],
        ['tiziri', "You can have it. Hold out your arms."],
        { ask: [['On three', [['tiziri', "I say the three!"]]], ['For the partridges', [['partridge', "For me! She said it is for me!"]]]] }],
      after: [
        ['n', "The last post comes out with the sign still on it. STATE FOREST. KEEP OUT. The goat from down the road eats KEEP."],
        ['boar', "Where was the line?"],
        ['n', "Everybody looks. There is grass, and a row of small holes, and the ants have already moved in."],
        ['tasadit', "A hundred and sixty years. And look how fast."],
        ['tiziri', "I made you a bird out of the wire. It can stand up. It can't fly, it's wire. But it has the right idea."]],
      page: { title: 'The day the wire came out', text: ["Written by many hands, some of them with hooves.", "Present: one porcupine, one wolf, one macaque with a tablecloth, one hyena, a great many partridges, one nuthatch, one eagle, one gazelle, one cheetah, one genet, nine boars, Tiziri, Na Tasadit, and {k}.", "Twiza is an old word for work that everybody does together and nobody is paid for. No company has ever found out how to own one."], src: ['The New Arab, on twiza'] } },

    // ---------- 12. the general ----------
    general: { name: 'The General', light: 'late', go: 'Take him down', film: 'other', filmAfter: true,
      how: ["All together, on the beat.", "He is hollow. They usually are.", "Mind your toes."],
      before: [
        ['n', "In the clearing stands a general, made of bronze. Nobody remembers which one. There were so many."],
        ['tasadit', "In 1962 their own army came to fetch the generals home, and the angels, and the marble. This one they forgot. He had ivy on."],
        ['stag', "Good evening. I was gone from this forest for nearly a hundred years. In 2005 people brought five of us home. I have come up to see the view."],
        ['stag', "He is standing in it."],
        ['hectare', "I must protest! I have a deed! Signed! Stamped! In three..."],
        ['n', "The stag leans over, and eats the deed."],
        ['stag', "A little dry."],
        ['hectare', "You hate us. You hate the French."],
        ['tasadit', "Listen, because I say it once. Maurice Audin taught mathematics in Algiers. He was twenty-five, and he stood with us. The French army tortured him to death for it."],
        ['tasadit', "Him I know by name. That one up there I don't."],
        ['tasadit', "I have no quarrel with a people. I have a quarrel with whoever takes a country and calls it a favour."],
        { ask: [['Shall we?', [['tasadit', "We shall."]]], ['He is blocking the view', [['tasadit', "He has been blocking it since before I was born."]]]] }],
      after: [
        ['n', "He goes over slowly, like somebody who has just been told. A cloud of dust, one clang, and a great deal of sky."],
        ['tasadit', "Good bronze. That will make a pot."],
        ['hectare', "And what am I to put in the register?"],
        { ask: [['Write: it was never ours', [['n', "He writes it. It takes him a long time. He spells it right."]]], ['Nothing. Go home', [['n', "He closes the register. It is a small sound. He seems to have expected a larger one."]]]] },
        ['tasadit', "Here. Bread, and oil, for the road. Nobody goes hungry from my mountain. Not even you. And now go."],
        ['hectare', "This is... very good oil."],
        ['tasadit', "Yes. It always was."]],
      page: { title: 'July 5', text: ["On July 5, 1962 Algeria was free, a hundred and thirty-two years to the day after the fall of Algiers.", "French historians have put the Algerian dead of the war at 350,000 and more. Algeria counts a million and a half.", "In 2018 the French state admitted that Maurice Audin had died under torture, and that the torture had been a system. For most of what is in this book it has never said sorry.", "In 2005 the Barbary stag was brought back to the forest of Akfadou, in Kabylia. The first ones were a stag, a young male, a doe, a young female and a fawn."], src: ['Wikipedia: Algerian War', 'Al Jazeera, September 13, 2018', 'Les amis du Djurdjura, on the stag', 'Susan Slyomovics, Monuments Decolonized'] } },
  };

  // ---------- the bill: what can go on it ----------
  W.BILL = ['One country, used without asking, 132 years', '450,000 hectares, taken after 1871', '36,000,000 francs, the fine for minding', 'Olive trees, fig trees, cut', 'Lions: all of them', 'Forests, burned', 'Two million people, moved behind wire', 'Everybody sent across the sea, and the years until they came home', '17 bombs, never invited', 'One fig'];
  W.PRICES = [['Lion or lioness', '40 fr.'], ['Lion cub', '15 fr.'], ['Panther', '40 fr.'], ['Panther cub', '15 fr.'], ['Hyena', '5 fr.'], ['Hyena cub', '1.50 fr.'], ['Jackal', '1.50 fr.']];

  // ---------- the three films ----------
  W.FILM = {
    zone: { title: 'What the eagle saw', lines: ["I was ten. The soldiers gave us until noon.", "My mother took the bread out of the oven. It was not done. She took it anyway.", "They burned the village, so that nobody would have anywhere to come back to.", "They put us in a camp down on the plain, in rows, behind wire. Two million of us, in the end. One in four.", "Up here they called it a forbidden zone. Then they dropped fire on the forest, so that nobody could hide in it.", "Fire does not ask who you are. It took the oaks, and the bees, and whoever was asleep.", "I looked up every day. You could still see her, round and round, over the smoke. They could not put wire round that."] },
    izem: { title: 'Izem', lines: ["Azru bbwar. The lion's rock.", "The last ones hid up here. In 1956 people on a bus saw one, down by the road, looking at them.", "Two years later the forest burned, in the war. Nobody has seen a lion since.", "Forty francs, they had paid for each. And in the end they burned the house.", "My grandmother said that you did not hear him with your ears. The plates heard him.", "Izem.", "And the mountain says it back, a little late, as if it had been waiting for somebody to ask."] },
    other: { title: 'The other side', lines: ["On July 5, 1962 I danced until my shoes gave up. Then I went and stole a ledger.", "It took me sixty years to find somebody to write in it.", "The general did not feed anybody for a hundred and sixty years. Tonight he feeds a village.", "Nobody was invited. Everybody came. That is how you know.", "There is one page left, {k}. That one is yours, and I will not read it.", "Do you know the word for it? What there is up here now, where the wire was?", "Tilelli. It means freedom. It is also a girl's name."] },
  };

  // ---------- afterwards: what Na Tasadit says when there is nothing to undo ----------
  W.TASADIT = [
    [['tasadit', "Azul, {k}. Sit. There is nothing to do. It is wonderful, I hate it."]],
    [['tasadit', "The boars have dug up my onions. I shouted at them. They brought me an acorn. How can one work like this?"]],
    [['tasadit', "Somebody asked me if I forgive. I said: nobody has asked me for it yet. Let them start with that."]],
    [['tasadit', "I planted a fig where the desk used to be. It is doing very well. It must be all the paper."]],
    [['tasadit', "People say, it was long ago. I say, I still have the shoes."]],
    [['tasadit', "Listen. No, listen. That is the sound of nobody owning anything."], ['n', "It is mostly crickets."]],
    [['tasadit', "Tiziri wants to know why we lost so often before we won. I told her: count again. We are still here, and so is the language."]],
    [['tasadit', "The hyena came by. We had a very good silence together."]],
    [['tasadit', "When I was small they made us stand in school and say: our ancestors the Gauls. In Kabylia! I had an ancestor, and he had a goat, and neither of them was a Gaul."]],
    [['tasadit', "You look tired. The mountain does not need you today. Lie down on it."]],
  ];
  W.TIZIRI = ["I'm nine. When I'm ten I am going to read the whole ledger, both sides.", "I counted the holes where the posts were. A hundred and four. I put a bean in each one.", "The stag let me touch his nose. It is a serious nose."];
  // between two parts, while somebody waits for her
  W.WAIT = ["Whenever you are ready. The wire has been there for a hundred and sixty years. It can wait for you to finish your tea.", "Somebody over there needs a pair of hands. I will put the kettle on."];
  W.HECTARE = ["I am counting the trees. Please do not move the trees.", "This desk is Company property. So is its shadow, until six o'clock.", "The macaque has my second-best helmet. I have written to it.", "Is that ink? Is that ink on the *back*?"];

  // what there is to look at up there, before and after
  W.TOUCH = {
    sign: ["The paint has come off in places. Somebody has scratched a small bird into the corner, with a nail, a long time ago.", "Two short stumps, sawn off neatly. A snail lives on the left one."],
    spring: ["It comes straight out of the rock, and so cold that it hurts in your teeth. Everybody up here drinks from it. It has never asked who."],
    rock: ["A great bare rock over the cedars. It isn't on the plan. When you ask about it, Na Tasadit says: later.", "Azru bbwar, the lion's rock. Up on top there is a small light."],
    wire: ["Three strands and a barb every hand's width. Something has left a tuft of wool on it. Something else has left a hole.", "A row of beans, where the posts were. They are doing well."],
    general: ["A general, twice as large as life, with his arm out. The ivy has got as far as his chin.", "Only the stone is left. A partridge is standing on it, looking very much like somebody."],
  };

  // ---------- the animals, once they live up there: three things each says, by how well it knows her ----------
  W.SAY = {
    porcupine: ["I walk backwards when I'm angry. So if you see my face, all is well.", "I found a root as long as me. I am not going to say where. It is by the spring.", "Listen, I can rattle. That was me! That was not a snake. You can come back."],
    wolf: ["They say I trick everybody. I tricked a hedgehog once. No, that is not quite how it went.", "When it rains and the sun shines, one of us is getting married. I am always invited and never told.", "I sang last night. Eleven others answered. We were four."],
    macaque: ["The fathers here carry the babies about, and show them to each other. It is how we say hello.", "In snow we all sit in one ball. I am in the middle. I worked on that for years.", "You may comb my back. No, up. Up. There."],
    hyena: ["I walk all night and I'm home before anybody can have an opinion.", "My mane goes up when I am frightened. It isn't rude. It's my hat.", "You came back. I had not planned for that. Good."],
    partridge: ["Now I'm the one who goes first. Everybody follows me. I have no idea where we are going.", "We can fly. We don't like to talk about it. It's so sudden.", "I told the little ones about the hole in the fence. In my story it is much bigger."],
    nuthatch: ["I can walk down a tree with my head first. The woodpecker says it is showing off. Yes.", "I live in five woods, and I'm the only bird of my kind in the world, and I still can't find my nut.", "Tsiit! That was hello. Tsiit! That was also hello."],
    eagle: ["I have one nest for every mood.", "From up there you can't see a single border. I have looked.", "I am not lonely. I am high up. ...You could wave, though."],
    gazelle: ["I still jump at noises. But now I look back to see if it was worth it.", "The lines you wrote. I tell everybody about them. Nobody believes that they are about me.", "When I'm happy I jump straight up, with all four feet. It serves no purpose. I recommend it."],
    cheetah: ["I went home, and I came back. That is how you know that it was not politeness.", "I can run faster than anything alive, for about as long as it takes to say so.", "At night it is so quiet at home that you can hear the stars being far away. Here there are frogs. I am getting used to the frogs."],
    genet: ["I'm not a cat. The cat and I have discussed it.", "I went through your kitchen last night. Everything is in order. You are out of figs.", "My tail has more rings than I have years. I am looking forward to it."],
    boar: ["I had stripes when I was small. I'm told I was delicious-looking. Nobody will say what that means.", "We plough. For nothing! And then flowers come up, and the flowers get all the credit.", "I found something hard and round and shiny. Tasadit says it's a button from a general. I ate it."],
    stag: ["Every winter I put my antlers down somewhere, and every spring I grow better ones. You should try it with worries.", "In autumn I shout across the valley. It means: I am here. It is a very long word for that.", "I keep the white spots all my life. The other deer say it's childish. I am a king. I have spots."],
  };
  W.FOOD = { roots: 'some roots', figs: 'a few figs', bones: 'a good bone', grain: 'a handful of barley', seeds: 'some seeds', acorns: 'a heap of acorns' };
  W.LEFT = ["You put it down and go a few steps away. It takes a while. Then it is gone.", "This time it doesn't wait until you have turned round.", "It eats beside you, and looks at the view, as if you had both come for that."];
  W.TAME = "It has decided something. From now on it may come down to the zoo's woods, when the light is right, and see how you are.";
  // the page about each in the field book: what is so about the real animal, and was: what stands in the Company's ledger, which is made up but for the prices
  W.FACT = {
    porcupine: { is: "Rolls out of its burrow after dark and digs for roots and bulbs. It cannot shoot its quills. They only come loose, usually in somebody else.", was: "Not on the price list. Nobody had asked it for the time." },
    wolf: { is: "Long taken for a golden jackal. In 2015 its genes showed that it is a wolf of its own. In Kabyle stories it is uccen, too clever by half.", was: "1.50 francs, dead." },
    macaque: { is: "The only monkey of North Africa, and the only macaque outside Asia. No tail. The cedars and cliffs of the Djurdjura are one of its last great homes. It is endangered.", was: "Fined, in our story, for one fig." },
    hyena: { is: "Shy, solitary and mostly silent. It eats what others leave, bones and all, which keeps a mountain clean.", was: "5 francs, dead. A cub, 1.50." },
    partridge: { is: "Lives on dry slopes from Morocco to Libya. The chicks leave the nest almost as soon as they are out of the egg and follow their mother on foot.", was: "Game. It was not asked." },
    nuthatch: { is: "Eleven centimetres of bird that live in five oak and fir woods of Kabylia, and nowhere else on Earth. There may be fewer than 1,500 left.", was: "Not in the register at all." },
    eagle: { is: "Holds the same cliffs for years, with the same mate. Its eaglets are white and look very surprised.", was: "Harmful. It looked down on people." },
    gazelle: { is: "Cuvier's gazelle lives only in the mountains of Morocco, Algeria and Tunisia. There are about two thousand. When alarmed it bounces, stiff-legged, on all four feet.", was: "A trophy." },
    cheetah: { is: "Fewer than 250 Saharan cheetahs are thought to be left. In the Ahaggar they walk at night and need more than a thousand square kilometres each.", was: "Nobody told them about the bombs." },
    genet: { is: "Not a cat, though it climbs like one. It lives in the hollows of old trees, so it needs somebody to leave old trees alone.", was: "Vermin." },
    boar: { is: "Families of mothers and striped young that turn the ground over for roots and acorns. Oaks come up behind them.", was: "Sport." },
    stag: { is: "Africa's only deer. It was gone from Akfadou for nearly a century. Since 2005 it is being brought back.", was: "Hunted, and its forest sold as cork." },
  };

  // ---------- helpers ----------
  const curl = W.curl = s => s.replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/\*(\w+)\*/g, '$1');
  W.fill = (s, who) => curl(s).replace(/\{k\}/g, () => who && who.k || 'you');
  // every line there is, for the tests: [where, who, text]
  W.all = function (){
    const out = [], walk = (at, l) => l.forEach(x => Array.isArray(x) ? out.push([at, x[0], x[1]]) : x.ask.forEach(([label, more]) => { out.push([at, 'k', label]); walk(at, more); }));
    for (const [id, p] of Object.entries(W.PART)){ walk(id + ' before', p.before); if (p.between) walk(id + ' between', p.between); walk(id + ' after', p.after); for (const t of p.how) out.push([id, 'n', t]); }
    W.TASADIT.forEach((l, i) => walk('tasadit' + i, l)); for (const [who, l] of [['tiziri', W.TIZIRI], ['tasadit', W.WAIT], ['hectare', W.HECTARE], ...Object.values(W.TOUCH).map(l => ['n', l]), ['n', W.LEFT], ['n', [W.TAME]]]) for (const t of l) out.push(['by the way', who, t]);
    for (const [k, l] of Object.entries(W.SAY)) for (const t of l) out.push(['says', k, t]); for (const [k, f] of Object.entries(W.FILM)) for (const t of f.lines) out.push(['film ' + k, 'tasadit', t]); return out;
  };
  return W;
});
