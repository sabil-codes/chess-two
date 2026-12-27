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
  };
  // why it feels that way: said after the feeling's name on the animal's page, and told to the model
  const WHY = { sick: 'there is a sniffle to look after', hungry: 'it is time for something to eat', dirty: 'there is mud in all the wrong places', sad: 'a game or a cuddle would be nice', teen: 'being a teen is a lot',
    nap: 'it is nap time', tired: 'it has been a long day', grew: 'I have just grown bigger', back: 'you are here', hug: 'we just had a cuddle', play: 'we just played', yum: 'lunch was my favourite', fresh: 'everything here is new',
    friend: '{friend} is close by', rain: 'rain sounds nice from in here', wet: 'the rain is tickling my nose', snow: 'there is snow to look at', petals: 'the air is full of petals', leaves: 'the leaves are falling', home: 'I have {v}', well: 'everything is just right', self: 'that is how I am' };

  // what a line about one of these has to be about, whoever words it: a need must be heard
  const ABOUT = { hungry: ['hungry', 'tummy', 'eat', 'food', 'lunch', 'snack', 'yum', 'dinner'], poorly: ['poorly', 'medicine', 'well', 'wobbly', 'sniffle', 'tired', 'better', 'achoo', 'sick'], messy: ['mud', 'bath', 'sticky', 'dirty', 'wash', 'clean', 'puddle'], lonely: ['company', 'play', 'cuddle', 'sit', 'together', 'hug', 'quiet', 'paws'], grumpy: ['grump', 'grumbl', 'cross', 'mood', 'hmph', 'annoy'], sleepy: ['sleep', 'nap', 'eyes', 'yawn', 'doze', 'dream', 'bed', 'rest', 'tired'] };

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
    has: { any: ['You have {v}. You told me. I would like to say hello one day.', 'I remember that you have {v}.'], baby: ['You have {v}!'] },
  };
  const HEARD = { likes: ['You like {v}? I will remember that.', '{v}! I am going to think about that all day.'], fav: ['Your favourite {of} is {v}. I will keep that safe.'], did: ['You {v}? That is wonderful. Tell me more!'], has: ['You have {v}? I will remember. Say hello from me!'], baby: ['Ooh! Me remember!', 'Nice! Nice!'] };

  // the questions to tap
  const ASKS = {
    feel: 'How are you feeling?', remember: 'What do you remember?', friends: 'Who are your friends?', food: 'What do you like to eat?', wish: 'What would you like to do?', dream: 'What did you dream about?', muse: 'Tell me something!',
  };
  const ANSWERS = {
    friends: { some: ['{friend} is my friend. We share the good patch of sun.', 'I like {friend} best. After you.'], none: ['I am still choosing. You are my friend already, though.', 'I have you. The others are getting to know me.'], baby: ['{friend}!'], babyNone: ['You! You friend!'] },
    food: { any: ['{food}, please. And then some more {food}.', 'I like {food} best. It tastes like a good idea.'], baby: ['{food}! Yum yum!'] },
    wish: { any: ['I would like a game. You can pick which one.', 'Could we go for a walk and look at everything twice?', 'A cuddle first. Then a snack. Then we will see.'], baby: ['Play! Play!', 'Up! Cuddle!'] },
    dream: { any: ['I dreamed that the moon came down to play, and it was shy.', 'I dreamed I could fly, but only up to the shelf.', 'I dreamed about a cloud that was made of soup.', 'I dreamed that all the flowers knew my name.', 'I dreamed that you and I had a tiny boat.'], baby: ['Big moon! Soft moon!', 'Dream of you.'] },
    muse: { any: ['I think puddles are just the sky, resting.', 'A bee flew past. We nodded at each other.', 'I have counted my feet. The number is still right.', 'If I sit very still, the grass thinks that I am grass.', 'Today I will be kind to one snail. Maybe two.', 'I like how the morning smells before anyone uses it.', 'Do trees know that they are tall?', 'I made up a song. It only has one word so far.', 'My shadow follows me everywhere. I think it likes me.', 'I found a very good stick. I put it back for the next one.'], baby: ['Bug! Hello, bug!', 'La la la.', 'Big sky!', 'My foot!'] },
  };
  // the small things said without being asked, by personality
  const MUSINGS = {
    shy: ['I practised saying hello. To a flower.', 'I found a quiet spot. I will show only you.'], greedy: ['Do clouds taste of anything?', 'I am only looking at the berries. With my mouth.'], sleepy: ['I am resting before my rest.', 'That is a nice patch of sun. It is mine now.'],
    showoff: ['Is anyone looking? No? I will wait.', 'I just did the best jump of my life.'], clingy: ['I can see you! Can you see me?', 'I will follow you. Slowly, but I will.'], brave: ['I am on guard. All is well.', 'A leaf fell on me. I was very brave about it.'],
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
    plain: { any: ['I like it when you tell me things.', 'Oh! Go on. I am all ears.', 'I listened to every word. I liked the middle best.'], baby: ['Ooh! More!', 'You talk nice.'] },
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

  return { FEELINGS, ABOUT, WHY, MEMORY, HEARD, ASKS, ANSWERS, MUSINGS, REPLIES, FIXED, HELP };
});
