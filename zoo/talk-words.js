// What the animals say: lines written by hand, for every feeling, every personality, and every memory they can have.
// They are the whole conversation when no language model is running, and the meaning the model is asked to put in its own
// words when one is (server/zoo-brain.js). {name} its own name, {keeper}, {friend}, {food}, {v} a word from a memory, {ago}.
// House rules for a line: kind, small, a little funny, never frightening, never a reproach for being away, no contractions.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooTalkWords = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  // The fixed list. mood: the face it makes (the eight of zoo/hd.js). any: everyone; baby: tiny words; then one for each personality.
  const FEELINGS = {
    // monkey: while its side story goes on (zoo/monkey.js). None of these gives the secret away before it is told
    jumpy: { word: 'a bit jumpy', mood: 'worried',
      any: ['Me? Nothing. Why? Who have you been talking to?', 'I am fine. This is a normal amount of blinking.'], baby: ['Eep! Oh. Only you.', 'What was that?'],
      shy: 'I am not hiding. I am standing behind this on purpose.', greedy: 'There was a whole pie, and I looked at the door instead.', sleepy: 'I was lying there all night with my eyes very open.',
      showoff: 'Everything is under control. Look how under control I am.', clingy: 'Stay a minute? No reason. No reason at all.', brave: 'I am not scared of anybody. Is somebody there?' },
    owing: { word: 'in a pickle', mood: 'worried',
      any: ['I owe some Ethereum to some people. They explained it to me twice. Loudly.', 'I keep counting what I owe. It keeps being the same.', 'Lalla Zohra says that a debt turns your cheeks pale, even if it is two dirhams. Mine are under fur.'], baby: ['Uh oh.', 'Oops. Big oops.'],
      shy: 'I did not want to tell you. I am glad that I told you.', greedy: 'I owe three Ethereum, and you cannot even eat it. I tried.', sleepy: 'I am tired of owing. It is heavy, and it has no handles.',
      showoff: 'I was winning, you know. For about a minute.', clingy: 'Thank you for helping me. I thought you would be cross.', brave: 'I will face them. You go first, and I will be right behind you.' },
    itchy: { word: 'restless', mood: 'shy',
      any: ['The debt is gone, and my paws still want to go back. Odd, is it not?', 'I keep hearing cards. I think it is only leaves.'], baby: ['Paws feel funny.', 'Wiggly inside.'],
      shy: 'Could we talk later? I do not know how to start.', greedy: 'I want something, and it is not lunch. That never happens.', sleepy: 'I dreamed about the table again.',
      showoff: 'I could stop whenever I like. I would just like to know when that is.', clingy: 'It is easier when you are here.', brave: 'I am braver with a table in front of me. That worries me.' },
    mending: { word: 'on the mend', mood: 'happy',
      any: ['Dr. Slowe says that a wave always ends. I counted. It does.', 'I am learning to be excited about things that do not send an elephant.'], baby: ['Better now!', 'All mended!'],
      shy: 'I told somebody how I feel. Out loud. On purpose.', greedy: 'I have new hobbies now. One of them has a net.', sleepy: 'I closed my eyes, and there was nothing left to count. Lovely.',
      showoff: 'I am extremely good at getting better.', clingy: 'You looked up. I have not forgotten that.', brave: 'I said no to a card today. It turned out to be a birthday card.' },
    happy: { word: 'happy', mood: 'happy',
      any: ['Today is a very good day. I checked.', 'I am so happy that my ears feel it too.'], baby: ['Happy! Happy!', 'Good day. Good you.'],
      shy: 'I am happy. I am just being quiet about it.', greedy: 'I am full of joy. And also of lunch.', sleepy: 'I am happy. It is the slow, warm kind.',
      showoff: 'Look at this face. This is what happy looks like!', clingy: 'I am happy, because you are right here.', brave: 'I am happy. Not even the big puddle scared me.' },
    excited: { word: 'excited', mood: 'excited',
      any: ['My feet will not stay still!', 'That was so much fun. Can we tell everybody?'], baby: ['Again! Again!', 'Whee! More!'],
      shy: 'My heart is going very fast. In a nice way.', greedy: 'I am so excited that I forgot about snacks. For a second.', sleepy: 'I am excited. This is my excited face. Look closely.',
      showoff: 'Did you see me? I was amazing! Tell me again!', clingy: 'That was the best! Stay and let us do it again!', brave: 'I was fast like the wind! A small wind, but still!' },
    calm: { word: 'calm', mood: 'happy',
      any: ['Everything is quiet, and I like it.', 'I am just sitting here, being glad.'], baby: ['Mmm. Soft day.', 'Sit with me?'],
      shy: 'It is so peaceful. You may stay in it, if you like.', greedy: 'My tummy is calm, so I am calm.', sleepy: 'I am so calm that I may tip over.',
      showoff: 'Even when I do nothing, I do it very well.', clingy: 'It is nice and quiet, with you in the middle of it.', brave: 'All is calm. I checked the whole fence.' },
    cosy: { word: 'cosy', mood: 'sleepy',
      any: ['I am as cosy as a sock in a drawer.', 'It is warm in here, and I am part of it.'], baby: ['Warm. Snug.', 'Cosy toes!'],
      shy: 'I found the softest corner. I saved you half.', greedy: 'I am warm like fresh bread. Now I want fresh bread.', sleepy: 'It is so cosy that my eyes have gone home.',
      showoff: 'I am the cosiest one in the zoo. Feel this fluff!', clingy: 'It is cosy here. Come closer and it will be cosier.', brave: 'Even heroes like a warm blanket.' },
    curious: { word: 'curious', mood: 'excited',
      any: ['I found a leaf today. I have questions about it.', 'What is behind that bush? And behind the next one?'], baby: ['What is that? And that?', 'Ooh! Look!'],
      shy: 'I looked at something new today. From very far away.', greedy: 'I wonder what that flower tastes like. I will not. I might.', sleepy: 'I wonder where clouds sleep.',
      showoff: 'I discovered a puddle. I may name it after me.', clingy: 'Where do you go when you go round the corner? Can I see?', brave: 'I am going to explore. I will be back by snack time.' },
    proud: { word: 'proud', mood: 'excited',
      any: ['I did something good today, and I would like you to know.', 'I feel two sizes taller.'], baby: ['Me big!', 'Look! I did it!'],
      shy: 'I did a brave thing. A small one. You may clap softly.', greedy: 'I am proud. I shared a berry. Most of a berry.', sleepy: 'I finished a whole nap without any help.',
      showoff: 'I am the star of this zoo, and I am very modest about it.', clingy: 'I was good today. I did it so I could tell you.', brave: 'I said hello to the tall tree. It did not even move.' },
    loved: { word: 'loved', mood: 'love',
      any: ['That hug is still going, inside.', 'I feel warm all the way to my tail.'], baby: ['Hug good. You good.', 'Love, love, love.'],
      shy: 'That was a lovely hug. I will keep it somewhere safe.', greedy: 'Hugs are like snacks. I will have another.', sleepy: 'Your hugs are the best pillow.',
      showoff: 'Of course you hugged me. Look at me! Thank you, though.', clingy: 'That was a good hug. I counted, and we have room for more.', brave: 'I am tough, but that hug was tougher.' },
    glad: { word: 'glad to see you', mood: 'love',
      any: ['You are here! I was just thinking about you.', 'Hello, hello! I saved up all my news for you.'], baby: ['You! You! You!', 'Yay! Hi!'],
      shy: 'Oh, it is you. This is my favourite part of the day.', greedy: 'You are back! That is even better than a snack.', sleepy: 'I dreamed that you came, and here you are.',
      showoff: 'You are just in time! I have learned a new spin!', clingy: 'It is you! Come here, I have a whole hug ready.', brave: 'Welcome back! I looked after everything.' },
    sleepy: { word: 'sleepy', mood: 'sleepy',
      any: ['My eyes are very heavy. Who put weights on them?', 'I am a little bit asleep already.'], baby: ['Yaaawn. Nap?', 'Sleepy me.'],
      shy: 'I might close my eyes now. It is easier with you near.', greedy: 'I am sleepy. If I dream of cake, I will save you a slice.', sleepy: 'This is my best feeling. I practise it every day.',
      showoff: 'Watch how well I can yawn. Yaaawn. Thank you.', clingy: 'I am sleepy. Will you sit here till I drop off?', brave: 'I am not tired. I am only resting my roar.' },
    shy: { word: 'a bit shy', mood: 'shy',
      any: ['Everything here is so new. But it smells nice.', 'I am still learning where all the corners are.'], baby: ['Hello. Me small.', 'New here. You nice.'],
      shy: 'I am being brave right now. It looks like hiding.', greedy: 'I am a little shy. A snack would help us talk.', sleepy: 'I will say hello properly after a small nap.',
      showoff: 'I am never shy. I am only warming up.', clingy: 'It is all new. I will stand right behind your leg.', brave: 'It is a big new place. I will learn all of it by Friday.' },
    hungry: { word: 'hungry', mood: 'hungry',
      any: ['My tummy just made a very long speech.', 'Could there be a little something to eat?'], baby: ['Yum now, please?', 'Tummy says grr.'],
      shy: 'Excuse me. My tummy would like a word.', greedy: 'I have looked everywhere for lunch. Even under me.', sleepy: 'I am too hungry to nap. That has never happened.',
      showoff: 'A great performer needs a great lunch.', clingy: 'Shall we have a snack together? You hold it, I eat it.', brave: 'I can wait. But I would rather not!' },
    messy: { word: 'muddy', mood: 'sad',
      any: ['There was a puddle. I am most of it now.', 'I am a bit sticky. Do not ask which bit.'], baby: ['Mud! Oops.', 'Bath, please?'],
      shy: 'I am rather muddy. Please only look at my nice side.', greedy: 'There is jam on me. I am not sorry about the jam.', sleepy: 'I lay down in some mud. It was very comfortable.',
      showoff: 'Under all this mud, I am dazzling. A bath will prove it.', clingy: 'I would like a hug, but I may leave a print.', brave: 'I won against the puddle. The puddle also won.' },
    lonely: { word: 'in need of company', mood: 'sad',
      any: ['I would like some company. Will you sit with me?', 'It is a bit quiet over here. Shall we play?'], baby: ['Play with me?', 'Cuddle, please?'],
      shy: 'I would not say no to a small cuddle.', greedy: 'I feel a bit empty, and it is not my tummy.', sleepy: 'I cannot nap properly without somebody to nap beside.',
      showoff: 'I have a new trick, and nobody to show it to yet.', clingy: 'Could we hold paws for a while?', brave: 'Even brave ones like somebody next to them.' },
    grumpy: { word: 'grumpy', mood: 'sad',
      any: ['I am in a mood. It will pass. Probably after a game.', 'Everything is annoying today. Not you. Everything else.'], baby: ['Hmph!', 'No. Yes. Hug.'],
      shy: 'I am having a grumble. A very quiet one.', greedy: 'I am grumpy. It could be growing. It could be lunch.', sleepy: 'Somebody woke me up. It was me. I am still cross.',
      showoff: 'My art is ahead of its time. The art is jumping.', clingy: 'I want to be left in peace. With you. Right here.', brave: 'I am cross with a butterfly. We will work it out.' },
    poorly: { word: 'poorly', mood: 'sick',
      any: ['I do not feel so well. Some medicine might help.', 'I am a bit wobbly today. Will you look after me?'], baby: ['Not feel good.', 'Achoo. Help?'],
      shy: 'I feel a bit poorly. I did not want to make a fuss.', greedy: 'I left half my lunch. I think I need the medicine.', sleepy: 'I am tired, but not the good kind.',
      showoff: 'The star needs a day off, and a spoon of medicine.', clingy: 'I feel poorly. Will you stay while I take my medicine?', brave: 'I will take my medicine. I will not even make a face.' },
    // feelings (zoo/feel.js): more of what can go on in a small animal
    worried: { word: 'worried', mood: 'worried',
      any: ['I keep thinking about a friend of mine. I hope the day is kind to them.', 'My ears are full of what if.'], baby: ['Uh oh. Uh oh.', 'Is it okay?'],
      shy: 'I worry quietly. You would not have noticed. You noticed.', greedy: 'I am so worried that I only had two breakfasts.', sleepy: 'I closed my eyes, and the worry was in there too.',
      showoff: 'Even the star of the show worries backstage.', clingy: 'Hold my paw? It helps with the thinking.', brave: 'I am keeping watch over everybody. It is a lot of everybody.' },
    scared: { word: 'scared', mood: 'scared',
      any: ['Something rustled. It might have been me.', 'I would like the light on, please. All of the lights.'], baby: ['Eep! Hold me?', 'Big dark. Small me.'],
      shy: 'I am behind you. Please stay in front of me.', greedy: 'I heard a noise. If it is a snack, it should say so.', sleepy: 'I cannot sleep. The shadows have elbows.',
      showoff: 'That was not a squeal. That was singing.', clingy: 'May I hold on to your sleeve until morning?', brave: 'It was one moth. But it was a large moth.' },
    jealous: { word: 'jealous', mood: 'jealous',
      any: ['I saw you playing. It looked fun. I was only passing by, eleven times.', 'I can also do a trick. I am just saying.'], baby: ['Me too! Me too!', 'My turn?'],
      shy: 'I am not jealous. I am standing here with feelings.', greedy: 'That was a big cuddle. Was there any over?', sleepy: 'I watched all of it with one eye open.',
      showoff: 'The clapping went the wrong way. I am over here.', clingy: 'You have two arms. I have noticed that there are two.', brave: 'I will be brave about it. After my turn.' },
    guilty: { word: 'guilty', mood: 'guilty',
      any: ['If something is missing, I would like to say that it was very tasty.', 'I may have done a thing. It is a small thing. It was a vase.'], baby: ['Oops. Sorry.', 'Was not me. Was me.'],
      shy: 'I said sorry to the flower. I stepped on it a little.', greedy: 'There were seven biscuits. Now there is a plate.', sleepy: 'I was on guard, and I closed my eyes. For four hours.',
      showoff: 'I took a bow for something the duck did.', clingy: 'I kept your glove. It smells like you. You may have it back.', brave: 'I will own up. It was me. What was it?' },
    bored: { word: 'bored', mood: 'bored',
      any: ['I have counted the fence. It is still a fence.', 'Something should happen. Anything. A duck in a hat.'], baby: ['Do a thing?', 'Again? What next?'],
      shy: 'It is very quiet. Even for me.', greedy: 'I ate because there was nothing else to do. Now there is nothing to eat.', sleepy: 'I am too bored to nap. This is new.',
      showoff: 'I did a cartwheel, and the grass did not even look up.', clingy: 'Shall we do nothing together? It is better with two.', brave: 'There is not one single dragon here. I asked.' },
    embarrassed: { word: 'embarrassed', mood: 'embarrassed',
      any: ['You did not see that. Please say that you did not see that.', 'My face is warm. It is the sun. It is a very local sun.'], baby: ['Oopsie. Hide me.', 'No look!'],
      shy: 'Somebody looked at me, and I walked into a tree.', greedy: 'My tummy made a noise during the quiet part.', sleepy: 'I snored so loudly that I woke up and said sorry.',
      showoff: 'The flip was meant to end like that. On my face.', clingy: 'I waved at you, and it was a coat.', brave: 'I shouted at a scarecrow. He was very polite about it.' },
    confused: { word: 'confused', mood: 'confused',
      any: ['I had a thought, and it went the other way.', 'If I am here, then who is that in the pond?'], baby: ['Huh?', 'Where did it go?'],
      shy: 'I have a question. It is all right. I will keep it.', greedy: 'You can eat a doughnut, but not the hole. I need to sit down.', sleepy: 'I woke up, and it was still today.',
      showoff: 'I know exactly what is going on. Tell me anyway.', clingy: 'You went out, and then you came in. Which one is it?', brave: 'I followed my own footprints. I have nearly caught me.' },
    missing: { word: 'missing somebody', mood: 'crying',
      any: ['Somebody I love is somewhere else now. I keep a place warm for them.', 'I miss a friend today. It is a big, soft kind of ache.'], baby: ['Where friend?', 'Miss them.'],
      shy: 'My eyes are a bit leaky. It is only a small leak.', greedy: 'I saved half a berry for a friend. I will keep it a bit longer.', sleepy: 'I dreamed that everybody was here.',
      showoff: 'My best trick was for two.', clingy: 'Can we remember them together?', brave: 'Brave ones get leaky eyes too. They only stand up straight for it.' },
    cold: { word: 'cold', mood: 'cold',
      any: ['My teeth are playing a little tune.', 'I can see my own breath. It is getting away.'], baby: ['Brrr! Up, please?', 'Cold toes!'],
      shy: 'I am a bit chilly. I did not want to bother the sun.', greedy: 'Soup. I am thinking about soup.', sleepy: 'I would like to be a bear, and wake up in spring.',
      showoff: 'I am not shivering. This is choreography.', clingy: 'You look warm. May I stand inside your coat?', brave: 'I am not cold. My knees are applauding.' },
    hot: { word: 'too warm', mood: 'hot',
      any: ['I am wearing a fur coat, and it has no buttons.', 'I have found some shade. It is the size of my nose.'], baby: ['Hot hot hot.', 'Splash? Please?'],
      shy: 'I am a puddle. Please step around me.', greedy: 'I licked an ice cube. We are very close now.', sleepy: 'It is too warm to nap, and too warm not to.',
      showoff: 'I am simply glowing.', clingy: 'I want a hug, but maybe from a cool distance.', brave: 'I stared at the sun. The sun won.' },
    relieved: { word: 'relieved', mood: 'relieved',
      any: ['Phew. I had been holding my breath since breakfast.', 'It is all fine now. I checked, and then I checked again.'], baby: ['Phew!', 'All okay now.'],
      shy: 'It is over, and I only hid for half of it.', greedy: 'I feel light. As if I had skipped lunch. I did not.', sleepy: 'Now I can go back to not worrying, lying down.',
      showoff: 'I was never in doubt. I was a little in doubt.', clingy: 'You stayed. That was the good part.', brave: 'We made it. Mostly you. Partly me.' },
    hopeful: { word: 'hopeful', mood: 'hopeful',
      any: ['I have a wish. I am holding it very carefully.', 'I think something nice is on its way. I can nearly smell it.'], baby: ['Maybe? Maybe!', 'Wish wish wish.'],
      shy: 'I hope for something. It is small. I wrote it on a leaf.', greedy: 'I heard a spoon. Spoons are never by accident.', sleepy: 'Tomorrow will be lovely. I will sleep until it is here.',
      showoff: 'Any moment now, somebody will ask me to dance.', clingy: 'Perhaps you will stay all afternoon. I made room.', brave: 'I hope there is a mountain. A small one, to start.' },
  };
  // why it feels that way: said after the feeling's name on the animal's page, and told to the model
  const WHY = { jumpy: 'it is probably nothing', owing: 'there is something to pay back', itchy: 'old habits are loud today', mending: 'every day is a little easier', sick: 'there is a sniffle to look after', hungry: 'it is time for something to eat', dirty: 'there is mud in all the wrong places', sad: 'a game or a cuddle would be nice', teen: 'being a teen is a lot',
    nap: 'it is nap time', tired: 'it has been a long day', grew: 'I have just grown bigger', back: 'you are here', hug: 'we just had a cuddle', play: 'we just played', yum: 'lunch was my favourite', fresh: 'everything here is new',
    friend: '{friend} is close by', rain: 'rain sounds nice from in here', wet: 'the rain is tickling my nose', snow: 'there is snow to look at', petals: 'the air is full of petals', leaves: 'the leaves are falling', home: 'I have {v}', well: 'everything is just right', self: 'that is how I am' };

  // what a line about one of these has to be about, whoever words it: a need must be heard
  const ABOUT = { hungry: ['hungry', 'tummy', 'eat', 'food', 'lunch', 'snack', 'yum', 'dinner'], poorly: ['poorly', 'medicine', 'well', 'wobbly', 'sniffle', 'tired', 'better', 'achoo', 'sick'], messy: ['mud', 'bath', 'sticky', 'dirty', 'wash', 'clean', 'puddle'], lonely: ['company', 'play', 'cuddle', 'sit', 'together', 'hug', 'quiet', 'paws'], grumpy: ['grump', 'grumbl', 'cross', 'mood', 'hmph', 'annoy'], worried: ['worr', 'think'], scared: ['scar', 'dark', 'noise', 'eep'], cold: ['cold', 'brr', 'chill', 'warm'], hot: ['hot', 'warm', 'shade', 'sun'], sleepy: ['sleep', 'nap', 'eyes', 'yawn', 'doze', 'dream', 'bed', 'rest', 'tired'] };

  // memories. Each line may be said word for word: it is true whenever that memory exists.
  const MEMORY = {
    start: { any: ['I came here in a basket with four others. Then I saw your face.', 'I was so small when we met that I fitted in a basket.'], baby: ['Basket. Then you!'] },
    rescue: { any: ['I was all by myself, and then you brought me here.', 'I remember the day you took me home. I was small, and you were kind.'], baby: ['You find me!'] },
    lost: { any: ['I was lost, and you followed my little clues.', 'I peeped, and you came. I remember that.'], baby: ['Peep! You came!'] },
    egg: { any: ['I hatched right here. Yours is a face I have always known.', 'First there was an egg. Then there was me. Then there was you.'], baby: ['Me was egg!'] },
    name: { any: ['You gave me my name. {name}. I say it to myself sometimes.', 'Before you, I had no name. Now I am {name}!'], baby: ['Me {name}!'] },
    grew: { any: ['I grew up, and you were there for it.', 'I used to be tiny. You kept helping me grow.'], baby: ['Me grow!'] },
    friend: { any: ['{friend} is my friend. We like the same patch of ground.', '{friend} and I are friends. We do not even need to talk.'], baby: ['{friend}! Friend!'] },
    moved: { any: ['{friend} has a forever home now. I still wave in that direction.', 'My friend {friend} lives with a lovely family now.'], baby: ['Bye bye, {friend}!'] },
    ate: { any: ['You have given me {food} so many times. I remember every one.', 'When I think of you, I also think of {food}.'], baby: ['{food}! Yum!'] },
    well: { any: ['I felt poorly {ago}, and you made me better.', 'You gave me medicine when I was poorly. It worked.'], baby: ['You fix me!'] },
    wish: { any: ['I made a wish {ago}, and you made it come true.', 'You granted my wish. I am still a bit amazed.'], baby: ['Wish came true!'] },
    game: { any: ['We played {v} {ago}. I would like to do that again.', 'I remember our game of {v}. I think we both won.'], baby: ['Game! Again!'] },
    child: { any: ['I have a little one now. I tell them about you.', 'There was an egg, and it was ours. What a day that was.'], baby: ['Egg!'] },
    likes: { any: ['You told me that you like {v}. I think about that.', 'You like {v}. See? I listen.'], baby: ['You like {v}!'] },
    fav: { any: ['Your favourite {of} is {v}. I remembered.', 'You told me your favourite {of}. It is {v}.'], baby: ['{v}! You like!'] },
    did: { any: ['You told me that you {v}. I was very impressed.', 'You {v}. You told me {ago}.'], baby: ['You did it!'] },
    goal: { any: ['You told me about {v}. I am cheering for you.', 'I remember {v}. You told me {ago}, and I believe in you.'], baby: ['{v}! You can do it!'] },
    has: { any: ['You have {v}. You told me. I would like to say hello one day.', 'I remember that you have {v}.'], baby: ['You have {v}!'] },
  };
  const HEARD = { likes: ['You like {v}? I will remember that.', '{v}! I am going to think about that all day.'], fav: ['Your favourite {of} is {v}. I will keep that safe.'], did: ['You {v}? That is wonderful. Tell me more!'], has: ['You have {v}? I will remember. Say hello from me!'], goal: ['{v}? You can do that. I will remember, and I will cheer.', '{v}! What a good goal. I believe in you.'], reached: ['You did it! I knew it. I always knew it. I am so proud of you!', 'You really did it! I told everybody that you would.'], baby: ['Ooh! Me remember!', 'Nice! Nice!'] };

  // the questions to tap
  const ASKS = {
    feel: 'How are you feeling?', remember: 'What do you remember?', friends: 'Who are your friends?', food: 'What do you like to eat?', wish: 'What would you like to do?', dream: 'What did you dream about?', muse: 'Tell me something!',
  };
  const ANSWERS = {
    friends: { some: ['{friend} is my friend. We share the good patch of sun.', 'I like {friend} best. After you.'], none: ['I am still choosing. You are my friend already, though.', 'I have you. The others are getting to know me.'], baby: ['{friend}!'], babyNone: ['You! You friend!'] },
    food: { any: ['{food}, please. And then some more {food}.', 'I like {food} best. It tastes like a good idea.'], baby: ['{food}! Yum yum!'] },
    wish: { any: ['I would like a game. You can pick which one.', 'Could we go for a walk and look at everything twice?', 'A cuddle first. Then a snack. Then we will see.'], baby: ['Play! Play!', 'Up! Cuddle!'] },
    dream: { any: ['I dreamed that the moon came down to play, and it was shy.', 'I dreamed I could fly, but only up to the shelf.', 'I dreamed about a cloud that was made of soup.', 'I dreamed that all the flowers knew my name.', 'I dreamed that you and I had a tiny boat.'], baby: ['Big moon! Soft moon!', 'Dream of you.'] },
    muse: { any: ['I think puddles are just the sky, resting.', 'A bee flew past. We nodded at each other.', 'I have counted my feet. The number is still right.', 'If I sit very still, the grass thinks that I am grass.', 'Today I will be kind to one snail. Maybe two.', 'I like how the morning smells before anyone uses it.', 'Do trees know that they are tall?', 'I made up a song. It only has one word so far.', 'My shadow follows me everywhere. I think it likes me.', 'I found a very good stick. I put it back for the next one.', 'Somebody planted this tree, and never sat under it. I sit here on their behalf.', 'Who owns the wind? I asked. It had already gone.', 'If everybody has a bit too little, and you put it all together, it is a party.', 'They say that there is a cat who asked a man what he wanted all his money for. He is still thinking.'], baby: ['Bug! Hello, bug!', 'La la la.', 'Big sky!', 'My foot!'] },
  };
  // the small things said without being asked, by personality
  const MUSINGS = {
    shy: ['I practised saying hello. To a flower.', 'I found a quiet spot. I will show only you.', 'I waved at somebody today. From behind a tree. It counts.', 'Quiet is not empty. It is full of small things.', 'I like it when you sit down and say nothing. You are good at it.', 'I wrote my name in the snow, once. Very small.', 'If I were a colour, I would be the one next to it.', 'If you give something away and nobody sees, it goes on glowing.'], greedy: ['Do clouds taste of anything?', 'I am only looking at the berries. With my mouth.', 'I had a plan, but I ate it.', 'Soup is just a drink that believes in itself.', 'I share everything. Mostly the plates.', 'Do you smell that? No? Then it is still a secret.', 'There are two kinds of day: with seconds, and Mondays.', 'A pot wants people round it. I am people.'], sleepy: ['I am resting before my rest.', 'That is a nice patch of sun. It is mine now.', 'I woke up this morning. Twice is too many.', 'My favourite thing about walking is where it stops.', 'I do my best thinking with my eyes shut. And my mind.', 'The moon works nights. I respect that. I do not.', 'Wake me if something wonderful happens. Quietly.', 'The sun works all day for nothing. I lie in it, to be supportive.'],
    showoff: ['Is anyone looking? No? I will wait.', 'I just did the best jump of my life.', 'I do not have a bad side. I checked both.', 'The puddle looked at me first.', 'I am very modest. It is one of my hundred best points.', 'Somebody should write this down. This. Now.', 'I practised looking surprised, in case there is a prize.', 'I have no price. I looked everywhere. It is not even on my foot.'], clingy: ['I can see you! Can you see me?', 'I will follow you. Slowly, but I will.', 'You blinked. I missed you.', 'I know your steps from all the other steps.', 'When you come home, the gate squeaks. It is my favourite song.', 'I counted the days until today. There was one.', 'We could just stand here. I have nowhere better, and you are in it.', 'When I visit, I bring myself. It is the nicest thing that I have.'], brave: ['I am on guard. All is well.', 'A leaf fell on me. I was very brave about it.', 'I looked under the bed, so that nobody else has to.', 'I am not afraid of the dark. We have an understanding.', 'Being brave is mostly standing still a bit longer.', 'I shouted at the thunder, and it went away. In the end.', 'Somebody has to go first. I like the view from there.', 'I shared my shade today. There was the same amount afterwards.'],
  };

  // ---------- what she types, when no model answers: by topic ----------
  const REPLIES = {
    hello: { any: ['Hello! I was hoping it would be you.', 'Hi! Come and sit. I kept a spot.', 'Hello, {keeper}! What shall we do?'], baby: ['Hi! Hi!', 'Hello, you!'] },
    night: { any: ['Good night. I will keep the moon company for you.', 'Sleep well. I will dream something nice for us both.'], baby: ['Night night!'] },
    bye: { any: ['Bye for now! I will be right here, being fluffy.', 'See you soon. I have plenty to do. Mostly naps.'], baby: ['Bye bye!'] },
    morning: { any: ['Good morning! The sun is up, and so am I. Mostly.', 'Good morning! I have already said hello to three flowers.'], baby: ['Morning! Up! Up!'] },
    love: { any: ['I like you very much too. More than berries.', 'You are my favourite person in the whole zoo.'], baby: ['Love you! Hug!'] },
    thanks: { any: ['You are welcome! I am not sure what I did, but I will do it again.', 'Any time. I am very good at being here.'], baby: ['Yay! Welcome!'] },
    sorry: { any: ['It is all right. I was never cross.', 'No need to be sorry. Look, I still like you.'], baby: ['It is okay! Hug!'] },
    cute: { any: ['Me? Cute? Go on. Say it again.', 'Thank you. I woke up like this. Slowly.'], baby: ['Me cute! Hee!'] },
    joke: { any: ['What do you call a sleeping snail? A pause with a shell.', 'I tried to tell a cloud a joke. It drifted off.', 'Why did the leaf go to school? It wanted to branch out.'], baby: ['Boo! Hee hee!'] },
    sing: { any: ['La la, leaf and bee, la la, you and me. That is all of it.', 'I only know one song. It goes hum, and then hum again.'], baby: ['La la laaa!'] },
    good: { any: ['That makes me happy! I did a small spin.', 'Oh, that is lovely news. Tell me the best bit.'], baby: ['Yay! Yay!'] },
    tired: { any: ['Then let us rest. I am excellent at it. I will teach you.', 'Come and sit. Nobody has to do anything for a minute.'], baby: ['Nap with me?'] },
    down: { any: ['I am sorry that today is heavy. I will sit right here with you.', 'Come here. You do not have to be cheerful with me.'], baby: ['Hug? Big hug.'] },
    weather: { any: ['I checked the sky. It is still up there.', 'I like all weather, as long as there is some.'], baby: ['Big sky!'] },
    who: { any: ['I am {name}, and I live here with you. It is a good job.', 'I am {name}. Part {kind}, part mystery.'], baby: ['Me {name}!'] },
    where: { any: ['I am right here. It is my favourite place to be.', 'I am here, and you are here. That is good planning.'], baby: ['Here! Me here!'] },
    question: { any: ['That is a big question for a small head. I will think about it in the sun.', 'I do not know. But I like how you wonder about things.', 'Hmm. I asked a beetle, and it did not know either.'], baby: ['Hmm? Hmm!', 'Me not know!'] },
    busy: { any: ['That is a lot for one person. You are doing it, though.', 'Busy like a bee! Bees also sit down sometimes.'], baby: ['Big busy! Sit?'] },
    plain: { any: ['I like it when you tell me things.', 'Oh! Go on. I am all ears.', 'I listened to every word. I liked the middle best.'], baby: ['Ooh! More!', 'You talk nice.'] },
  };

  // ---------- a warm word for her ----------
  // The owner's wish: they always tell her that she is doing a great job, at life and with her goals. Said when a chat opens, after
  // every other answer, when she comes back, and in the yard. Never the same one again soon (talk.js keeps the last ones).
  const CHEER = {
    any: ['You are doing a great job. At all of it.', 'I have watched you all day, and you are wonderful at being you.', 'Whatever you are working on, I believe in you.', 'You get a gold star today. I drew it in the mud.', 'You are further along than you think. I can see it from here.',
      'If life had a prize for trying, you would need a bigger shelf.', 'Big goals are only small steps in a row. You are good at steps.', 'I told the ducks about you. They were impressed.', 'You are doing so well. I wanted you to hear it from somebody fluffy.', 'You make hard things look like regular things.',
      'I am proud of you. Quite loudly, on the inside.', 'Today counts too, even the messy bits of it.', 'You are growing as well, you know. I can tell these things.', 'Your goals are lucky to have you.', 'Nobody does your life better than you do.',
      'You kept going. That is the whole secret, and you know it already.', 'I would pick you for my team every single time.', 'Look how far you have come! I would clap, but, paws.', 'Even on slow days, you are getting there.', 'You are kind and you work hard. That is a very good pair.',
      'I checked, and you are doing great. I checked twice.', 'Somebody should tell you how well you are doing. It is me. I am somebody.', 'You can do big things. You already do small ones beautifully.', 'The sun came up, and so did you. Good start.', 'Yaatik saha. It means health to you, and you say it to somebody who is working hard. I looked at you, and it fell out.', 'You are worth more than anything that you get done. I would like that in writing.', 'Chwiya b chwiya. Little by little. That is how you are doing it, and you are doing it.', 'Nobody is keeping score of you. If they are, you are winning.', 'My favourite thing that you made today is time.', 'If I had a youyou, this is where I would do it. For you. Just for being on your way.'],
    baby: ['You good! So good!', 'You do great!', 'Me proud of you!', 'You best. Yes.', 'Go, you! Go, go!', 'Good job, you!', 'You big star!', 'You can do it!', 'Clap clap! For you!', 'Wow. You!'],
    shy: ['I wanted to say something. You are doing really well. That is all.', 'I am quietly very proud of you.', 'You are brave in ways that I notice.', 'I made you a medal. It is a leaf. You earned it.', 'I believe in you. I just say it softly.', 'You do so many kind things, and you never say. I say. Quietly.'],
    greedy: ['You are doing great. You deserve a biscuit. We both do.', 'You are the best thing since breakfast, and I love breakfast.', 'Your goals are like cake. One slice at a time, and you are good at slices.', 'If you were a snack, you would be the good one at the bottom of the bag.', 'You work so hard. I would share my berries with you. Some of them.', 'Lalla Zohra says that you work hard and eat too little. I agree with the whole of it.'],
    sleepy: ['You are doing great. I dreamed it, and then I woke up and it was true.', 'You did a lot today. I got tired just being proud of you.', 'Slow is fine. You are still moving, and I am still impressed.', 'I believe in you, even with my eyes closed.', 'You are good at life. I am good at naps. What a team.', 'You have done enough for today. I am the judge of that, and I am lying down.'],
    showoff: ['I am a star, and I say that you are one too. Stars know.', 'Ladies and gentlemen, look at you go! Go on, take a bow.', 'I would give you ten out of ten. I rarely do that for others.', 'You are doing so well that I had to do a flip about it.', 'One day they will write songs about you. I will do the dancing.', 'Tonight the applause is for you. I counted it. It is all of it.'],
    clingy: ['I am so proud of you that I have to hold your sleeve about it.', 'You can do anything. I will be cheering from very close by.', 'Every goal you have, I have it too now. We are going to do great.', 'You are my favourite success story.', 'I tell everybody that you are mine and that you are brilliant.', 'One hand cannot clap, they say. So I will be your other hand. Go on. You were brilliant.'],
    brave: ['You are the bravest person I know, and I know a lot of beetles.', 'Your goals look big. You look bigger.', 'Onward! You are doing splendidly.', 'I guard the gate, you chase the dreams. Good plan.', 'You faced today, and today did not stand a chance.', 'Who is patient gets there. You are nearly there, and I am carrying the sandwiches.'],
    back: ['You are here! Whatever you did out there, I bet you did it well.', 'Hello! I was telling everybody how well you are doing.', 'There you are, my favourite achiever!'], backBaby: ['You here! You great!'],
    // true things: said only when they are true
    fed: ['You fed so many of us today. You are really good at looking after things.', 'Everybody has a full tummy because of you. That is a good day of work.'], play: ['You made time to play with me today. That was a lovely thing to do.', 'You played with me today. You are good at fun, too.'],
    well: ['You made me better. You are wonderful at taking care, so take some for yourself as well.'], wish: ['You made my wish come true. I hope yours are next. I think they are.'], home: ['You gave {friend} a home. You make the world softer, do you know that?'],
    // a goal she told this very animal about. to: "run a marathon"; on: "your thesis"
    goalTo: ['You want to {v}. I believe in you, all the way.', 'I think about how you want to {v}. You are going to be so good at it.', 'One day you will {v}, and I will say that I always knew.', 'Any small step to {v} counts. Even a tiny one. I am proud of you.'],
    goalOn: ['How is {v} going? I believe in you.', 'I thought about {v} today. You are doing a great job with it.', 'If anybody can do {v}, it is you.', 'I told a beetle about {v}. We are both cheering for you.'], goalBaby: ['You do it! {v}!'],
    // for a heavy day: softer, and never cheery
    gentle: ['You are doing better than it feels like. I can see that from here.', 'Today can be small. Small is enough.', 'You do not have to be good at today. I like you anyway.', 'One little thing at a time. I will sit with you for all of them.', 'You have got through hard days before. I will keep you company in this one.', 'Rest is part of it. You are still doing well.'], gentleBaby: ['Me here. Soft hug.', 'You okay. Me stay.'],
  };
  // now and then: a break, and the roses. An offer, never a push
  const ROSES = {
    any: ['The roses are out. Shall we go and smell them for a minute?', 'You can stop for a moment, you know. The world will wait. So will the roses.', 'I found the nicest rose. It smells like nothing is urgent.', 'Even bees take breaks. I asked one.', 'Let us do nothing, just for a little bit. I know a good rose for it.', 'Your goals will still be there after a deep breath. Come and see the roses.', 'A little break is not falling behind. It is how flowers do it.', 'Have you looked at something pretty today? I know a bush.', 'The mint is ready, and tea takes exactly as long as it takes. Shall we sit?', 'You do not have to earn a rest. It was free the whole time.'],
    baby: ['Flower! Sniff sniff!', 'Rose! Come smell!', 'Break time? Sniff?'],
    shy: ['There is a quiet spot by the roses. I saved it for us.'], greedy: ['The roses smell nearly as good as toast. Come and see.'], sleepy: ['I recommend a break. I am an expert.'], showoff: ['I look very good beside roses. Come and rest, and admire us.'], clingy: ['Come and smell the roses with me? We can share one.'], brave: ['Even explorers stop to smell the roses. It is in the rules.'],
    late: ['The moon is out, and the roses smell best now. A slow breath, and then whatever you like.', 'It is late and soft outside. Shall we sit by the roses for a bit?'],
    busy: ['That sounds like a lot. Shall we stop for one breath, by the roses?', 'You carry so many things. Put them down for a minute. The roses will hold them.', 'Even the busiest street in Algiers stops for coffee. You are only one person. Come and stop with me.'],
    // the quiet moment itself: one after another, slowly
    moment: ['Here they are.', 'Breathe in, as if you were the one smelling them first.', 'And out, slowly.', 'Nothing has to happen now.', 'Look, one petal is thinking about falling.', 'In again. It is nice here.', 'And out.', 'You are doing well. You can stay, or go. Both are fine.'],
  };

  // when she talks out loud (zoo/talk-ear.js). quiet: nothing was heard; the rest is said by the page, not by the animal
  const EARS = {
    quiet: { any: ['I only heard the wind. It said hello. Try once more?', 'My ears are up, but no words came in. Shall we try again?'], baby: ['Huh? Again?', 'Me no hear. More!'] },
    denied: 'No problem. You can type instead. To use your voice another time, allow the microphone for this site in your browser or phone settings.',
    nomic: 'The microphone is not working just now. Something else may be using it. You can type instead.',
    gone: 'The listening part is asleep just now. You can type instead.',
    busy: 'That was a lot of listening. Give those little ears a minute, or type.',
    ask: 'Your browser can turn your voice into words. Its maker, such as Apple or Google, may do that on its own servers. The zoo keeps no recording.',
  };

  // ---------- fixed answers: never the model's ----------
  const FIXED = {
    // somebody in real trouble. The help line below it is the page's, not the animal's
    crisis: { any: ['I am so glad that you told me. You matter very much. Please tell somebody you trust about this, right now. You do not have to carry it by yourself.'] },
    hard: { any: ['I am sorry that it hurts. I am sitting right next to you. Will you tell somebody you trust about it too? They would want to know.', 'That sounds really heavy. Thank you for telling me. Please tell somebody you trust as well. Good people make it lighter.'] },
    grief: { any: ['I am so sorry. Love like that does not go away. I will sit here with you. It can help to talk about them with somebody you trust.'] },
    real: { any: ['I am a pretend {kind} in your zoo, and a small computer helps me find my words. The hugs are the best I can do.'], baby: ['Me pretend {kind}! Computer helps me talk.'] },
    unkind: { any: ['Oh. That was a prickly word. Shall we start again with a snack?', 'Hmm. I will put that word outside, and we can sit here.'], baby: ['Oh. Hug now?'] },
    adult: { any: ['I do not know about that. I know about puddles. Would you like to hear about puddles?', 'Let us talk about something else. Did you see that butterfly?'], baby: ['Look! Bug!'] },
    advice: { any: ['That one is too big for me. A person who knows about it could really help.', 'I only know about snacks and naps. Ask somebody who knows that properly.'], baby: ['Me too small! Ask big person!'] },
    trick: { any: ['I am only {name}. I do not know any tricks like that. I do know how to roll.', 'That sounded like a spell. Nothing happened. I am still me.'], baby: ['Huh? Me {name}!'] },
  };
  const HELP = 'In the US, you can call or text 988 at any hour to talk to a person. If anyone is in danger right now, call 911 or your local emergency number.';

  return { FEELINGS, ABOUT, WHY, MEMORY, HEARD, ASKS, ANSWERS, MUSINGS, REPLIES, CHEER, ROSES, EARS, FIXED, HELP };
});
