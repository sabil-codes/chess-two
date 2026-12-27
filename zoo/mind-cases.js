// The listening room: the first patients, levels 1 and 2. The shape of a case is told in zoo/mind.js, the conditions are in zoo/mind-dsm.js.
// Every patient is a somebody with a life. What is funny is the life, never the illness.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./mind.js')); else make(root.ZooMind); })(typeof self === 'undefined' ? this : self, function (M){
  'use strict';
  // the eight parts of the mental state in one line, in the order of M.MSE, several accepted words with a space between
  const mse = l => { const o = {}; Object.keys(M.MSE).forEach((k, i) => { o[k] = l.split('|')[i].trim().split(' '); }); return o; }, add = c => M.add(Object.assign(c, { mse: mse(c.mse) }));

  add({
    id: 'juniper', level: 1, dx: 'mdd', dxs: ['pdd', 'adjust', 'grief'], who: { sp: 'hedgehog', name: 'Juniper', is: 'repairs clocks', age: 41 }, face: 'low', friend: 'Juniper\u2019s sister', love: 'k', hate: 's', safe: 1,
    door: 'Sent by a sister. \u201CForty clocks in that shop, and not one of them is ticking.\u201D',
    open: ['My sister made the appointment. I would have canceled it, but that is also a phone call.', 'I do not want to waste your time. You could be seeing somebody with a real problem.'],
    look: 'Sits down slowly. The scarf is on inside out. Long gaps before each answer, and the eyes stay on the floor.',
    mse: 'slowed neglected|quiet|low tearful|slow clear|guilt|none|poor|good part',
    ask: {
      story: ['The clocks stopped. I wind them, that is my job. I look at them and I cannot see why I should.', 'joyless', { feel: 1, see: 'The voice gets smaller toward the end.' }],
      since: ['Seven weeks. Every day. I know because a customer asked for her watch seven weeks ago.', '', { days: 49 }], begin: 'Nothing happened. That is the silly part. Everybody asks, and I have nothing to show.', course: 'Always there. Mornings are the worst. Evenings are only bad.', before: 'No. I used to whistle. It annoyed people.',
      low: ['Gray. As if somebody had turned the color down. Most of the day.', 'low', { feel: 1 }], joy: ['I had tickets for the Grand Pendulum in the city. I gave them away. I did not even mind.', 'joyless'],
      guilt: ['I have let everybody down. The customers, my sister. I am a waste of a chair.', 'guilt', { need: 5, dodge: 'Oh, never mind me. How are you? You look busy.', feel: 1, see: 'Juniper\u2019s spines lie quite flat.' }], hope: 'I do not look ahead much. It is foggy.',
      sleep: ['I wake at four. All the clocks in the shop would say four too, if they were going.', 'sleepless'], energy: ['Tying the apron takes the morning. Then I need to sit down from the apron.', 'tired'], food: ['Soup, when my sister brings it. My belt has moved two holes, and I did not do it on purpose.', 'appetite'], focus: ['I read the same line of the manual again and again. It is a very short manual.', 'unfocused'],
      worry: 'I do not worry. I would need more energy.', work: ['The shop has been closed for five weeks. There is a note on the door. The note says ten minutes.', 'harm'], friends: ['They knock. I sit very still until they go.', 'harm'],
      loss: 'No, nobody has died. I keep checking if I am allowed to feel like this.', drink: ['Nothing. Not even cider. It all tastes of cardboard.', 'nosub'], family: 'My mother had a gray year once. We called it her winter.',
      safe: ['No, not that. I have thought that everybody would have less trouble without me, and that frightened me. I would like help. I have not said that aloud before.', '', { feel: 1, see: 'For the first time Juniper looks up.' }],
      other: ['She says: \u201CJuniper hums. Always has. The house has been silent for weeks. And so slow, it takes a minute to cross the kitchen.\u201D', 'slowed harm'],
    },
    must: ['thy', 'cbc'], fine: ['bmp', 'vits', 'tox', 'lft'], key: ['since', 'low', 'joy', 'sleep', 'energy', 'guilt', 'high', 'voices', 'drink', 'work'],
    spec: { q: 'How severe is this episode?', of: [{ t: 'Mild: just over the count, life goes on with effort', ok: 0, why: 'The shop has been shut for five weeks. That is not mild.' }, { t: 'Moderate to severe: far more signs than needed, and work has stopped', ok: 1, why: 'More than the five signs that are needed, and Juniper can no longer work.' }, { t: 'With psychosis', ok: 0, why: 'Juniper is hard on Juniper, but there is no fixed false belief and no voice.' }] },
    next: { q: 'What do you do first?', of: [{ t: 'Talk about safety and make a plan together, then offer talking therapy with an antidepressant, and see Juniper again soon', ok: 1, why: 'Safety first. For this severity, both together work better than one, and an early second visit matters.' }, { t: 'Suggest a holiday and a hobby', ok: 0, why: 'Kind, but Juniper has no energy for the hobby Juniper already has.' }, { t: 'Start an antidepressant and see Juniper in six months', ok: 0, why: 'The first weeks are when somebody should look in.' }, { t: 'Talking therapy alone, starting next week', ok: 0.5, why: 'Good for milder episodes. At this severity, a medicine is usually offered as well.' }] },
    back: 'Dr. Slowe has read your notes. \u201CCount the signs, dear. How many of the nine, and for how long? And two years is a very long time.\u201D',
    why: { pdd: 'It needs two years. Juniper has had seven weeks, but with nearly every sign at once.', adjust: 'Nothing set it off, and the full count of a depression is reached.', grief: 'Nobody has died, and nothing gets the light in.' },
    learn: 'Count the nine signs, and check that one of them is low mood or lost interest. Then ask the three questions that change everything: any past highs, any substances, any illness. Asking about suicide does not put the idea into anybody\u2019s head. It is often a relief.', point: 'Five of nine, for two weeks, with low mood or lost interest among them.',
    later: 'Dear Dr. Hanan, eleven clocks are going. They disagree with each other. It is lovely. Yours, Juniper', src: ['dep', 'mddsp', 'griefdep'],
  });

  add({
    id: 'fenwick', level: 1, dx: 'gad', dxs: ['panic', 'mdd', 'phobia', 'anxthy'], who: { sp: 'fennec', name: 'Fenwick', is: 'keeps a small lighthouse', age: 33 }, face: 'worried', friend: 'The relief keeper', love: 'k',
    door: 'Came alone, forty minutes early, in case there was traffic. There is one road and no traffic.',
    open: ['Hello. Sorry. Is this chair all right? Is it somebody\u2019s chair?', 'I made a list of what to tell you. Then I worried about the list.'],
    look: 'Perched on the edge of the chair, ears turning at each sound, shoulders up. A long list, folded very small.',
    mse: 'tense restless|normal fast|anxious|clear around|worry|none|clear poor|good',
    ask: {
      story: ['The lamp, mostly. And ships. And my mother\u2019s knee, the roof, the price of oil, and whether I locked the door just now.', 'manyworries', { feel: 1 }], since: ['Always a bit. But this bad, more days than not? Since last winter. Ten months.', '', { days: 300 }], begin: 'Nothing special. It was a mild winter. I worried about that too.', course: 'It moves. If the lamp is fine, it goes to the roof.', before: 'I was a worried kit. They called me the Alarm.',
      worry: ['I tell myself to stop. Then I worry that I stopped too early. I cannot switch it off.', 'manyworries nocontrol'], panic: 'A storm of fear? No. Mine is more of a drizzle. It never quite stops.', fear: 'I do not avoid the lamp. I check it, I climb up, it is burning, I climb down.', judge: 'They can think what they like. As long as they steer.', low: 'Not sad. Tired of my own head.', joy: ['I love the sea when it is flat. And card games. I win, because I expect the worst.', 'lightgets notfull'],
      sleep: ['I lie there and go through the ships by name.', 'sleepless'], energy: ['Worn out by noon. And I have only been thinking.', 'tired'], focus: ['My mind goes white in the middle of a form.', 'unfocused'], tense: ['My shoulders live up here now, by the ears. I am always on the edge of getting up.', 'tense edgy', { see: 'Fenwick notices the shoulders and lowers them. They come back up.' }], anger: ['I snapped at a seagull. It was only standing there.', 'irritable'], ache: 'Sore neck. Nothing else. No racing heart, no sweating.',
      ritual: 'I look at the lamp more often than I need to. But if somebody says it is fine, that is fine. For a while.', loops: ['They are ordinary worries. Just a great many of them.', 'noobsession'], trauma: 'No ship was ever lost. That is what I am waiting for.',
      work: ['I do my job, but it takes twice as long. And I have not had a day off since spring, because who would worry then?', 'harm'], drink: ['No. What if a ship came?', 'nosub'], coffee: 'I stopped coffee in the summer to see if it was that. It was not.', safe: 'No, never. I am far too worried about everybody.',
      other: ['She says: \u201CFenwick rings me at night to ask if I am worried.\u201D', 'manyworries'],
    },
    must: ['thy'], fine: ['cbc', 'bmp', 'ecg', 'tox'], key: ['since', 'worry', 'sleep', 'energy', 'tense', 'panic', 'drink', 'work', 'coffee'],
    next: { q: 'What would you offer first?', of: [{ t: 'Explain what this is, then cognitive behavioral therapy, an SSRI or SNRI, or both, as Fenwick prefers', ok: 1, why: 'All are first choices. What Fenwick wants matters.' }, { t: 'A benzodiazepine to take every evening', ok: 0, why: 'Quick calm, but not a first step, because of dependence.' }, { t: 'Tell Fenwick that there is nothing to worry about', ok: 0, why: 'Fenwick has been told. It worked for four minutes.' }, { t: 'Relaxation and a self-help book, and a new look in some weeks', ok: 0.5, why: 'A fair first step for milder worry. After ten months of it at work, offer more.' }] },
    back: 'Dr. Slowe turns a page. \u201CIs it one fear, dear, or all of them? Does it come in storms, or does it rain all day?\u201D',
    why: { panic: 'No sudden attacks. This is drizzle, not lightning.', mdd: 'The mood is not low, and pleasure is still there.', phobia: 'It is not one thing. It is everything in turn.', anxthy: 'The thyroid test is normal, and there are no signs of it in the body.' },
    learn: 'Six months, more days than not, about many things, and three of six companions: on edge, tired, blank mind, irritable, tense, poor sleep. Look at the thyroid and the coffee before you give the name.', point: 'Many worries, six months, three of six companions.',
    later: 'Dear Dr. Hanan, I took a whole Sunday off. Nothing sank. I have written that on the wall. Fenwick', src: ['gad', 'gadfp', 'trlist'],
  });

  add({
    id: 'bodil', level: 1, dx: 'panic', dxs: ['gad', 'phobia', 'agora', 'anxthy'], who: { sp: 'kangaroo', name: 'Bodil', is: 'delivers the mail', age: 27 }, face: 'anxious', friend: 'A colleague at the post office', love: 's',
    door: 'Three times in the emergency room this spring. Heart fine, three times.',
    open: ['My heart is broken. Not in the romantic way.', 'I hop for a living. If my heart stops, the mail stops.'],
    look: 'Fit, dressed for work, one paw on the chest to feel the pulse. Looks for the door and the defibrillator on the way in.',
    mse: 'tense|normal fast|anxious|clear|fear illness|none|clear|good part',
    ask: {
      story: ['It comes from nowhere. My heart bangs, I cannot get air, my paws tingle, the street goes far away, and I am certain that I am dying. Ten minutes later I am standing there with somebody\u2019s newspaper.', 'surge', { feel: 1 }], since: ['The first was in March, so three months. Seven of them since then.', 'repeated', { days: 95 }], begin: 'I was sorting letters. Birthday cards, even.', course: 'In between I am all right. No, in between I am waiting.',
      panic: ['From nothing to the worst in about five minutes. Heart, breath, sweat, shaking, tingling, and I think: this is it.', 'surge repeated', { see: 'Bodil counts the pulse again while telling it.' }], worry: ['Only about the next one. The rest of life I handle.', 'monthafter'],
      fear: ['I do not run anymore, because then my heart beats. For a kangaroo that is quite a change. I have done it like this since March.', 'monthafter harm'], judge: 'People may look. I am the mail. They are glad to see me.', ache: ['Once out of my sleep. Once at the counter. Once in the bath. There is no pattern.', 'unexpected nocue', { need: 5, dodge: 'My heart. It is my heart. Can you listen to it again?' }],
      sleep: 'Fine, unless one wakes me.', low: 'I am not sad. I am scared.', trauma: 'No. The worst was a dog, and we are friends now.', health: 'They did an ECG each time. They said it was lovely.', work: ['I swapped my long round for the short one, near the hospital.', 'harm'], friends: ['I still take the bus, I still go to the market. I just sit near the exit.', ''],
      drink: ['One beer on Friday. Nothing else.', 'nosub'], coffee: 'Peppermint tea. I gave up coffee when it began.', safe: 'No. The opposite. I very much want to live.', other: 'He says: \u201CGoes white, holds the counter, and then it is over. We bring a chair now.\u201D', family: 'My aunt had turns. They said it was her corset.',
    },
    must: ['ecg', 'thy'], fine: ['cbc', 'bmp', 'tox', 'sugar'], key: ['since', 'panic', 'ache', 'fear', 'worry', 'drink', 'coffee'],
    next: { q: 'What helps Bodil most?', of: [{ t: 'Explain what an attack is, then cognitive behavioral therapy that practices the feared feelings, such as hopping until the heart pounds', ok: 1, why: 'The body learns that a pounding heart is only a pounding heart. An SSRI is another good choice.' }, { t: 'A fourth ECG, and a fifth if needed', ok: 0, why: 'Each new test says: you were right to be afraid.' }, { t: 'Advise Bodil to avoid sport for now', ok: 0, why: 'Avoiding is what keeps it alive.' }, { t: 'An SSRI, and explain what an attack is', ok: 0.5, why: 'Also a first choice. The therapy tends to hold for longer after it ends.' }] },
    back: 'Dr. Slowe hums. \u201CWhat sets them off, dear? And if the answer is nothing at all, what does that tell you?\u201D',
    why: { gad: 'The worry is about one thing only, the next attack, and it comes in storms.', phobia: 'No single thing sets the attacks off.', agora: 'Bus and market still happen. Only running is avoided.', anxthy: 'Thyroid and heart are normal.' },
    learn: 'An attack peaks within minutes and brings four or more of thirteen signs. Panic disorder is more than attacks: they come back, some of them out of nowhere, and for a month or longer there is fear of the next one or a life built around it.', point: 'Out of the blue, again, and then a month of fear of the fear.',
    later: 'Dear Dr. Hanan, I did the long round. Up the hill. My heart banged like a drum, and I said hello to it. Bodil', src: ['pan', 'pansp', 'gadfp'],
  });

  add({
    id: 'stilton', level: 1, dx: 'phobia', dxs: ['panic', 'agora', 'social', 'ptsd'], who: { sp: 'giraffe', name: 'Stilton', is: 'cleans windows', age: 36 }, face: 'embarrassed', friend: 'Stilton\u2019s spouse', love: 'k',
    door: 'Wants to live on the sixth floor. The elevator is in the way.',
    open: ['It is a silly thing, doctor. You will laugh.', 'I walked up. All of the stairs. In a building like this, with this neck.'],
    look: 'Friendly, well groomed, out of breath from the stairs. Relaxed until the word elevator is spoken.',
    mse: 'calm|normal|even anxious|clear|fear|none|clear|good',
    ask: {
      story: ['Elevators. The doors close and my neck goes cold. I have to get out.', 'onething'], since: ['Since school. Twenty years at least.', '', { days: 7300 }], begin: 'I got a bit stuck in one when I was small. Two minutes, with a teacher who sang. Nobody was hurt.', course: 'Only then. The rest of the time I do not think about it.',
      fear: ['Elevators, all of them. I take the stairs, always. I once climbed thirty floors for a birthday party. I arrived for the cake.', 'onething avoids', { see: 'Laughs, then looks at the floor indicator in the hall.' }], panic: ['If I must get in: at once, every time. Heart, sweat, everything. Never anywhere else.', 'always'], ache: 'Only in the elevator.', judge: 'No, they may look. I am a giraffe who cleans windows. Everybody looks.', friends: 'Crowds, buses, trains, the open field: all fine. I love a train.',
      guilt: ['I know they are safe. I know the numbers. It is far bigger than it should be. My knees do not read.', 'outsize'], worry: 'Nothing much. Bird droppings, professionally.', low: 'Happy, on the whole.', echo: 'I never dream of it. It is only the box itself.', trauma: 'The two minutes? I got a sticker for it.',
      work: ['I turned down the best job in the city: the glass tower. And we lost two apartments because of me.', 'harm', { feel: 1 }], drink: ['A glass of wine at weddings.', 'nosub'], other: 'She says: \u201CNothing scares Stilton. Spiders, thunder, my mother. Only that.\u201D',
    },
    must: [], fine: [], key: ['fear', 'panic', 'since', 'guilt', 'work', 'friends', 'echo'],
    spec: { q: 'Which kind of phobia is it?', of: [{ t: 'Situational', ok: 1, why: 'Elevators, planes, closed places: situations.' }, { t: 'Natural environment', ok: 0, why: 'That is storms, water and heights.' }, { t: 'Blood, injection, injury', ok: 0, why: 'No blood anywhere in this story.' }] },
    next: { q: 'What do you suggest?', of: [{ t: 'Gradual exposure: look at one, stand in one with the doors open, ride one floor together, and so on', ok: 1, why: 'Small steps, repeated until each is boring. Often nothing else is needed.' }, { t: 'A ground-floor apartment', ok: 0, why: 'It solves the move and feeds the fear.' }, { t: 'A daily medicine', ok: 0, why: 'It has little place in a single phobia.' }, { t: 'Take the elevator to the top right now, alone', ok: 0.5, why: 'Exposure is right, but it goes better in steps Stilton agrees to.' }] },
    back: 'Dr. Slowe looks up at Stilton, for quite some time. \u201COne thing, or many places? And what exactly is the fear about?\u201D',
    why: { panic: 'The attacks never come without an elevator.', agora: 'It needs two kinds of places. Buses, crowds and fields are fine.', social: 'It is not about being judged.', ptsd: 'Two minutes with a singing teacher were no danger to life, and nothing comes back.' },
    learn: 'One object or situation, fear nearly every time, avoided, much larger than the danger, for about six months or more, and it costs something. If two or more kinds of places are feared because getting out would be hard, think of agoraphobia.', point: 'One thing. Every time. Out of proportion.',
    later: 'Dear Dr. Hanan, sixth floor. I pressed the button myself. The view is mostly my own reflection, but I did a good job on the glass. Stilton', src: ['pho', 'amb', 'trlist'],
  });

  add({
    id: 'spoons', level: 1, dx: 'keeper', dxs: ['hoard', 'ocd', 'ocpd'], who: { sp: 'raccoon', name: 'Rosalind', is: 'runs a flea market stall', age: 52 }, face: 'proud', friend: 'The neighbor', love: 'o',
    door: 'Sent by a neighbor, who looked through the window. \u201CIt is spoons. It is ALL spoons.\u201D',
    open: ['I have two thousand and eleven spoons, and I hear you want to know why.', 'I brought you one. It is from a railway that no longer exists.'],
    look: 'Bright, neat, a small brass spoon as a brooch. Makes a joke while sitting down. Opens an album.',
    mse: 'calm|normal detailed|even|clear|none interest|none|clear|good',
    ask: {
      story: ['The neighbor is worried about my spoons. I am worried about the neighbor.', ''], since: ['Since my grandmother left me six. So, forty years.', '', { days: 14600 }], keep: ['Spoons only. By country, then by year, on racks. There is an index. I sold thirty last month to a nice otter, and I have a rule: one in, one out.', 'sorted canpart', { see: 'Turns the album around for you. The labels are straight.' }], joy: ['Finding one! And showing them. And soup.', 'noharm lightgets notfull'],
      worry: 'Moths, if I collected sweaters. I do not collect sweaters.', loops: ['Nothing bad happens without them. I just like them.', 'noobsession'], ritual: 'I dust on Saturdays.', order: 'The spoons, yes. You should see the rest of me.',
      work: ['Work is fine. The spoons pay for the stall, in fact. I sleep in my bed, I cook in my kitchen, I had fourteen for dinner on Sunday. Everybody got a spoon.', 'roomsfree noharm'], friends: ['The Spoon Circle meets on Thursdays. There are five of us. It gets quite loud.', 'noharm'], low: 'I am a cheerful animal.', loss: 'My grandmother, long ago. I stir my tea with her.', memory: 'Ask me about any one of them.', anger: 'Only when somebody says \u201Cit is just cutlery.\u201D',
      other: ['The neighbor says: \u201CI went in for tea. It is very tidy, actually. I may have been hasty. Rosalind gave me a spoon.\u201D', 'roomsfree sorted'],
    },
    must: [], fine: [], key: ['keep', 'work', 'joy', 'loops', 'other'],
    next: { q: 'What do you do?', of: [{ t: 'Tell Rosalind that nothing is wrong, and ask to see the railway spoon', ok: 1, why: 'Saying that somebody is well is also a diagnosis, and a kind one.' }, { t: 'Ask Rosalind to sell half of them, just in case', ok: 0, why: 'A treatment without an illness.' }, { t: 'Therapy made for hoarding', ok: 0, why: 'It is very good for hoarding. There is none here.' }] },
    back: 'Dr. Slowe stirs a cup of tea. \u201CCan the rooms be used, dear? Has anybody suffered? Then what is it that we are treating?\u201D',
    why: { hoard: 'The rooms can be used, things are sorted, and Rosalind can part with them.', ocd: 'No unwanted thoughts, no dread, no ritual that must be done.', ocpd: 'One loved hobby, not a life ruled by rules.' },
    learn: 'Most people save something, and many collect. It becomes a disorder when parting hurts whatever the thing is worth, when the rooms can no longer be used, and when somebody suffers or is in danger. Not everything unusual is ill.', point: 'Ask whether the rooms can still be used.',
    later: 'Dear Dr. Hanan, please find enclosed number two thousand and twelve. It has a stethoscope on the handle. Rosalind', src: ['hoa', 'hoaapa'],
  });

  add({
    id: 'marzipan', level: 1, dx: 'ocd', dxs: ['gad', 'ocpd', 'illness', 'phobia'], who: { sp: 'otter', name: 'Marzipan', is: 'bakes wedding cakes', age: 29 }, face: 'guilty', friend: 'Marzipan\u2019s apprentice', love: 'k', hate: 's',
    door: 'The skin on both paws is cracked. The skin doctor wrote: \u201CPlease ask about washing.\u201D',
    open: ['It is only dry skin. From the flour, I expect.', 'Please do not shake my paw. It is not you. It is a bit you.'],
    look: 'Kind, neat, sleeves pulled over red and cracked paws. Has not touched the armrests.',
    mse: 'tense shy calm|normal|anxious|clear|obsession|none|clear|good',
    ask: {
      story: ['I wash a lot. For work, you see. Cakes.', '', { see: 'Holds the paws in the air, like a surgeon.' }], since: ['Two years. It was ten minutes a day at first.', '', { days: 730 }],
      loops: ['A picture jumps into my head: a whole wedding falls ill, and it is my fault. I do not want it there. I push it away, and it comes straight back.', 'obsession resists', { need: 5, dodge: 'Thoughts? No. Just a clean kitchen. Shall we talk about cream?', feel: 1, see: 'Marzipan whispers this part.', face: 'guilty' }],
      ritual: ['I wash seven times, in sevens. If I lose count, I begin again. Then the picture is quiet. For a bit.', 'compulsion nolink', { need: 5, dodge: 'I wash. Everybody washes. How often do you wash?' }], guilt: ['I know it makes no sense. Nobody ever fell ill. My head knows. My paws do not.', 'nolink'], worry: 'Only this. The bills do not bother me at all. They should.', order: 'You should see my sock drawer. Chaos. I love it.', fear: 'Door handles. Money. Hugs, which is a pity.', ache: 'Sore paws. I am not afraid of being ill myself. I am afraid of doing it to others.',
      low: 'Sad about it, sometimes. Not all day.', joy: ['Sugar roses. When my paws let me.', 'lightgets notfull'], voices: 'No. It is my own thought. I just did not order it.', belief: 'No. I know it is my own head.', child: 'I blinked a lot at school. They called it a tic, and it went away.',
      work: ['Three hours a day at the sink. Last month a cake was late for its own wedding.', 'hourplus harm', { feel: 1 }], drink: ['No. I would have to wash the glass.', 'nosub'], safe: 'No. Thank you for asking it so plainly.', other: ['The apprentice says: \u201CI timed it once. Three hours. And if I speak, it starts again from one.\u201D', 'compulsion hourplus'],
    },
    must: [], fine: ['thy'], key: ['loops', 'ritual', 'work', 'since', 'order', 'worry', 'drink', 'body'],
    spec: { q: 'How good is Marzipan\u2019s insight?', of: [{ t: 'Good: knows that the fear is probably not true', ok: 1, why: '\u201CMy head knows.\u201D That is good insight.' }, { t: 'Poor: thinks it is probably true', ok: 0, why: 'Marzipan says plainly that it makes no sense.' }, { t: 'Absent: is sure that it is true', ok: 0, why: 'Then Marzipan would not call it a trick of the head.' }] },
    next: { q: 'What do you offer?', of: [{ t: 'Exposure and response prevention: touch the door handle, let the picture come, and do not wash. An SSRI if Marzipan wants it, or if this is not enough', ok: 1, why: 'The thought loses its power when the ritual stays away.' }, { t: 'Ask Marzipan to think about something else', ok: 0, why: 'Pushing it away is what brings it back.' }, { t: 'Reassure Marzipan each day that nobody is ill', ok: 0, why: 'Being reassured quickly becomes one more ritual.' }, { t: 'An SSRI alone', ok: 0.5, why: 'It helps many. The therapy is the other first choice, and the two go well together.' }] },
    back: 'Dr. Slowe closes the tap in the corner. \u201CWhich comes first, dear, the thought or the washing? Does it feel right to Marzipan, or foreign?\u201D',
    why: { gad: 'Not many everyday worries. One picture that nobody asked for, and a ritual.', ocpd: 'Here the thoughts are unwanted. And the sock drawer is chaos.', illness: 'The fear is of harming others, not of being ill, and it comes with a ritual.', phobia: 'It is not the handle that is feared, but the picture in the head.' },
    learn: 'An obsession comes uninvited and upsets. A compulsion makes it quiet for a moment. More than an hour a day, or real distress, makes it a disorder. Ask gently and make it ordinary: many wait for years before they tell anybody.', point: 'An unwanted thought, a ritual to quiet it, more than an hour.',
    later: 'Dear Dr. Hanan, I washed once. ONCE. Then I shook paws with a bride. Everybody lived and danced. Marzipan', src: ['ocd', 'ocdsp', 'trlist'],
  });

  add({
    id: 'pim', level: 1, dx: 'adjust', dxs: ['mdd', 'gad', 'ptsd'], who: { sp: 'penguin', name: 'Pim', is: 'was an ice skating teacher', age: 38 }, face: 'sad', friend: 'Pim\u2019s brother', love: 'o', safe: 1,
    door: 'The ice rink closed seven weeks ago. It is a parking lot now.',
    open: ['I teach children to fall down properly. Taught.', 'My brother says it is just a rink. My brother cannot skate.'],
    look: 'Tidy, a whistle still around the neck. Teary when the rink comes up, lively about the children.',
    mse: 'calm|normal|tearful low|clear|worry|none|clear|good',
    ask: {
      story: ['They closed the rink. Nineteen years. I cannot walk down that street. I go all the way around the hospital.', 'stressor', { feel: 1, see: 'Pim\u2019s eyes fill, and Pim laughs about it.' }], since: ['Six weeks or so. It began about a week after the closing.', '', { days: 42, after: 7 }], begin: ['The letter came on a Tuesday. By the next Tuesday I was crying in the bakery.', 'stressor', { after: 7 }], course: 'Bad when I pass the place. Better when the children call.', before: 'Never. I am known for my mood. It is on my badge.',
      low: ['Weepy, on and off. Not all day. I still sing in the shower.', '', { see: 'A small smile at the shower.' }], joy: ['Oh yes. My niece came and we slid down the hallway in socks. I forgot everything for an hour.', 'lightgets notfull'], guilt: ['It is not my fault. It is the parking.', 'selfworth'], hope: 'I cannot see what comes next. But I am looking, so there must be something.', worry: 'Rent. Only rent. It is a fair worry.',
      sleep: ['I lie awake over it, two or three nights a week.', 'sleepless'], energy: 'All right, once I am up.', food: 'I eat. My brother cooks, sadly.', focus: 'Fine. I did the crossword.', trauma: 'No, nobody was in danger. It is only that I loved it.', echo: 'I dream of the ice. Nice dreams. Then I wake up.',
      work: ['I have not opened one job letter. I cry at the word \u201Cskills\u201D. My brother says anybody else would be over it by now.', 'harm outsize', { feel: 1 }], friends: ['I told the other teachers I was busy. I was not busy.', 'harm'], drink: ['A beer with my brother. One.', 'nosub'], safe: 'No. Nothing like that. I just want my rink.', other: ['He says: \u201CPim cries at parking lots. All of them. But Pim is still Pim.\u201D', 'outsize'],
    },
    must: [], fine: ['thy', 'cbc'], key: ['begin', 'low', 'joy', 'work', 'loss', 'trauma', 'high'],
    spec: { q: 'Which kind is it?', of: [{ t: 'With depressed mood', ok: 1, why: 'Tears and sadness stand in front.' }, { t: 'With anxiety', ok: 0, why: 'There is one fair worry, about rent. The sadness is much louder.' }, { t: 'With disturbed conduct', ok: 0, why: 'Pim has broken no rules. Not even in the parking lot.' }] },
    next: { q: 'What helps Pim?', of: [{ t: 'A few talks about the loss and the next step, practical help with the letters, company, and another look in some weeks', ok: 1, why: 'Support and a plan. And a second look, in case it turns into a depression.' }, { t: 'An antidepressant for at least a year', ok: 0, why: 'No depression is there, and most of these pass once life has settled.' }, { t: 'Nothing. It will pass', ok: 0.5, why: 'It may. But Pim has stopped opening letters, and a little help goes far.' }] },
    back: 'Dr. Slowe nods at the whistle. \u201CCount the nine first, dear. If they are not there, what is? And what happened just before?\u201D',
    why: { mdd: 'Joy gets in, self-worth is intact, and only one or two of the nine are there.', gad: 'One worry, a fair one, and only six weeks.', ptsd: 'Nobody was in danger. A great loss is not the same as a threat to life.' },
    learn: 'Something happened, the reaction began within three months, and it is more than expected or life suffers. It is given only if no other condition reaches its full count. If the nine signs reach five, it is a depression, event or no event.', point: 'An event, within three months, and no full count of anything else.',
    later: 'Dear Dr. Hanan, the town pond froze. Fourteen children, one whistle, no parking. Pim', src: ['adj', 'adjpmc', 'trlist'],
  });

  // ---------- level 2: they start to look alike ----------
  add({
    id: 'orla', level: 2, dx: 'grief', dxs: ['mdd', 'pgd', 'adjust'], both: [], who: { sp: 'owl', name: 'Orla', is: 'a retired night watch', age: 74 }, face: 'sad', friend: 'Orla\u2019s daughter', love: 'o', safe: 1,
    door: 'The daughter asks: \u201CIs Mother depressed? Father died in the autumn.\u201D',
    open: ['My daughter thinks that I am ill. I think that I am a widow.', 'He made the tea for forty-six years. I do not know how he made it.'],
    look: 'Well dressed, a second scarf over the arm that is not Orla\u2019s own. Cries, then tells a story and laughs out loud.',
    mse: 'calm|normal|tearful|clear|longing|none|clear|good',
    ask: {
      story: ['My Edmund died. Eleven weeks ago. I keep setting out two cups.', 'loss stressor', { feel: 1, see: 'Orla folds the second scarf.' }], since: ['Since the day he died. Eleven weeks on Thursday.', '', { days: 77, after: 77 }], course: ['In waves. I am buying carrots and it knocks me down, because he hated carrots. An hour later I am all right.', 'waves', { feel: 1 }], begin: ['He was ill for a long time. We had said everything. And still.', 'loss'],
      loss: ['Edmund. He snored like a gate.', 'loss waves'], low: ['When the wave comes, yes. In between, no.', 'waves'], joy: ['My grandson does Edmund\u2019s walk. We laughed until we had to sit down.', 'lightgets notfull'], guilt: ['Guilty? No. We were good to each other. I was a fine wife and a better card player.', 'selfworth'],
      hope: 'I am planting bulbs. That is either hope or habit.', sleep: ['Badly. The bed is too wide.', 'sleepless'], energy: 'Slower. But I get there.', food: 'I forget lunch. Then I remember it.', focus: 'I read. I lose my place when it is a love story.', voices: 'Now and then I hear him cough in the hall. I know that he is not there. I say good night anyway.', belief: 'He is dead, dear. I was there.',
      work: ['I went back to the choir last week. I cried through the alto part, and it was marked piano anyway.', 'resuming'], friends: ['The choir brought eleven casseroles. I answer the door again now.', 'resuming'], drink: ['A small sherry on Sunday. As always.', 'nosub'], safe: 'No. I miss him. I do not want to go after him. He would be furious about the bulbs.',
      other: ['She says: \u201CShe cries, and then she beats me at cards. She has started to cook again. Is that normal?\u201D', 'resuming lightgets'],
    },
    must: [], fine: ['thy', 'cbc', 'vits'], key: ['course', 'loss', 'joy', 'guilt', 'work', 'since'],
    next: { q: 'What do you tell Orla\u2019s daughter?', of: [{ t: 'That this is grief, that it comes in waves and softens, and that they can both come back at any time', ok: 1, why: 'Naming it as grief is the help. The open door stays, because a depression can still grow beside it.' }, { t: 'That an antidepressant will shorten it', ok: 0, why: 'Medicine does not treat grief itself.' }, { t: 'That Orla should put the second cup away', ok: 0, why: 'That is Orla\u2019s to decide, in her own time.' }] },
    back: 'Dr. Slowe is quiet for a while. \u201CDoes the light still get in, dear? Does she still like herself? Then what are we looking at?\u201D',
    why: { mdd: 'The pain comes in waves, laughter gets in, and self-worth is whole. The nine do not reach five.', pgd: 'It needs a year at least. And Orla\u2019s grief is moving.', adjust: 'Ordinary grief is left out of adjustment disorder on purpose.' },
    learn: 'Grief comes in waves tied to memories, leaves room for laughter, and keeps self-worth. Depression is constant, joyless and hard on oneself. Both can be there at once, so count the nine signs anyway. Hearing the one who died for a moment, and knowing it is not real, is common and no sign of illness.', point: 'Waves, light, and self-worth kept: grief, not depression.',
    later: 'Dear Dr. Hanan, I have worked out the tea. He was putting sugar in it. Forty-six years! Orla', src: ['griefdep', 'dep', 'pgdnews'],
  });

  add({
    id: 'clover', level: 2, dx: 'social', dxs: ['autism', 'panic', 'agora', 'phobia'], who: { sp: 'bunny', name: 'Clover', is: 'works in the cellar of the library', age: 24 }, face: 'embarrassed', friend: 'The head librarian', love: 'k', hate: 's',
    door: 'Offered a promotion to the front desk. Handed in a resignation instead.',
    open: ['Sorry. I practiced what to say. It is gone.', 'I like the cellar. Books do not look back.'],
    look: 'Blushes, voice hardly there, sleeves over the paws. Warms up when the talk turns to books, and then makes a very good joke.',
    mse: 'shy tense|quiet|anxious|clear|fear|none|clear|good',
    ask: {
      story: ['They want me at the front desk. With people. All day. Looking.', 'judged'], since: ['Since I was thirteen. Before that I was in the school play. I was a very loud turnip.', '', { days: 4000 }], begin: 'I read a poem in class, and my voice shook, and somebody laughed.',
      judge: ['I will blush, or shake, and they will see it and think that I am stupid. I go over every word at night, afterward.', 'judged shame', { need: 5, dodge: 'I just prefer books. Is that not allowed?', feel: 1, see: 'Clover\u2019s ears cover most of the face.' }], fear: ['Meetings, phone calls, eating where somebody can see. I say that I have a cold. I have had a cold for eleven years.', 'avoids'], panic: ['My heart goes, yes. Every time I have to speak. Never when I am alone.', 'always'], worry: 'Only people. I am not afraid of spiders or taxes.', guilt: ['I know that nobody really cares what I say about the coffee. But it feels like a court. It is far too big, I know that.', 'outsize'],
      friends: ['I would love more friends. I have one. We write letters, and I am very funny in letters.', '', { feel: 1 }], child: ['I had lots of friends when I was little. We ran a newspaper. I understood them all too well.', 'notelse'], patterns: ['Noise is fine. Changes are fine. I like all sorts of books, and I am no expert in anything.', 'notelse'], low: 'Lonely, sometimes. Not gray.', joy: ['Books, tea, letters. A good pun.', 'lightgets notfull'],
      work: ['I will lose a job that I love, because of a desk.', 'harm', { feel: 1 }], drink: ['Nothing. I tried wine before a party once. I gave a speech. Never again.', 'nosub'], ache: 'I blush. You may have noticed. Please do not have noticed.', safe: 'No. I would not do that.', other: ['She says: \u201CThe cleverest one here. If I say good morning, Clover walks into a shelf.\u201D', 'judged'],
    },
    must: [], fine: ['thy'], key: ['judge', 'fear', 'panic', 'guilt', 'since', 'child', 'work', 'drink'],
    next: { q: 'What do you offer Clover?', of: [{ t: 'Cognitive behavioral therapy with exposure, in steps: first one good morning, then five minutes at the desk', ok: 1, why: 'It lets Clover find out what really happens when others look. An SSRI or SNRI is the other first choice.' }, { t: 'Help Clover find a job without people', ok: 0, why: 'It would make life smaller, and Clover wants it larger.' }, { t: 'A large front desk', ok: 0, why: 'To hide behind. We thought about it.' }, { t: 'An SSRI, and a talk about what this is', ok: 0.5, why: 'Also a first choice. The steps are still needed.' }] },
    back: 'Dr. Slowe waves from far away, so as not to disturb. \u201CDoes Clover not know the rules of talking, dear, or know them far too well?\u201D',
    why: { autism: 'Clover reads others well, had many friends when small, and has no repeating patterns.', panic: 'The fear never comes when Clover is alone.', agora: 'It is about being judged, not about getting out.', phobia: 'Being watched is a fear with a name of its own.' },
    learn: 'The heart of it is the fear of being judged and of showing it. Six months or more, nearly every time, avoided or suffered through. In autism the social rules themselves are puzzling and the patterns have been there since early childhood. In social anxiety the rules are known, and feared.', point: 'Not \u201CI do not understand them\u201D, but \u201Cwhat will they think of me\u201D.',
    later: 'Dear Dr. Hanan, I said good morning to forty-one people. One said it was not a good morning. I said \u201Cwell, it is a morning\u201D. HE LAUGHED. Clover', src: ['soc', 'can', 'aut'],
  });

  add({
    id: 'barnaby', level: 2, dx: 'caff', dxs: ['gad', 'panic', 'anxthy', 'bp2'], who: { sp: 'quokka', name: 'Barnaby', is: 'tastes coffee for a roastery', age: 31 }, face: 'restless', friend: 'The roaster', love: 's',
    door: '\u201CI have never been anxious in my life. I got promoted in May.\u201D',
    open: ['Hello! Hi. Good to see you. Is it warm in here? It is not warm in here.', 'I am a very relaxed animal. Ask anybody. Ask them quickly.'],
    look: 'Smiles, taps a foot at great speed, stands up twice. A small tremor in the paws. Smells wonderful.',
    mse: 'restless tense|fast|anxious|clear racing|worry|none|clear|good part',
    ask: {
      story: ['My heart races, I shake, I cannot sit. I think that something dreadful is about to happen, and then it is only lunch.', 'surge edgy', { feel: 1 }], since: ['Since May. Three months.', '', { days: 90 }], begin: ['I was made head taster in May. It began that very week.', 'aftercup'], course: ['Funny thing. In July I had a week at my mother\u2019s. By the fourth day I was calm as a pillow. Then Monday came.', 'clears', { see: 'Barnaby stops tapping while thinking about it.' }],
      before: ['Never. I slept through a ship\u2019s horn once.', 'notbefore'], worry: ['About anything that is near me. At work, by ten in the morning.', 'manyworries edgy'], panic: ['Two at work. Both after the eleven o\u2019clock tasting.', 'surge aftercup'], sleep: ['Three hours. I hear my eyelids.', 'sleepless'], tense: ['I am a spring.', 'edgy tense'], ache: 'Stomach. And I run to the bathroom all day.', high: ['No, I do not feel good. I feel like a doorbell.', 'nohigh'], low: 'Not low. Loud.', joy: ['I love my job. I do. It just does not let me sit down.', 'lightgets notfull'], energy: 'Buzzing, and worn out. Both.',
      work: ['I dropped a tray of cups. Then I cried about the cups. They have taken me off the big orders.', 'harm'], drink: ['Alcohol? No, it spoils the tongue. Nothing else either.', ''],
      coffee: ['For work? You spit it out, mostly. Mostly. So, fourteen cups. And an espresso to wake up for it.', 'caffeine', { need: 5, dodge: 'Coffee? That is not drinking, that is work.', see: 'You both look at the thermos.' }], health: 'Never ill.', family: 'All asleep, mostly. We are a sleepy family.', meds: 'No. Oh, a cold powder in the morning. It says \u201Cnon-drowsy\u201D.', safe: 'No, no. I am only very, very awake.', other: ['He says: \u201CThe best nose we have. In June it started to vibrate.\u201D', 'aftercup'],
    },
    must: ['thy'], fine: ['ecg', 'tox', 'bmp'], key: ['coffee', 'begin', 'course', 'before', 'work', 'story'],
    next: { q: 'What now?', of: [{ t: 'Cut the caffeine down step by step over some weeks, and look again when it has cleared', ok: 1, why: 'Step by step, because stopping at once brings headaches. If the anxiety stays for about a month without it, think again.' }, { t: 'An SSRI', ok: 0, why: 'First take away what is making it.' }, { t: 'Something to sleep, so that Barnaby is fresh for the tasting', ok: 0, why: 'One substance to repair another. The circle goes on.' }, { t: 'Stop every drop today', ok: 0.5, why: 'Right idea. Expect a few days of headache and a very sad quokka.' }] },
    back: 'Dr. Slowe sniffs the air. \u201CWhen is Barnaby well, dear? And what is in the cup there, and not here?\u201D',
    why: { gad: 'Three months, not six, and it is gone after four days at Mother\u2019s.', panic: 'The two attacks came right after the tasting, not out of the blue.', anxthy: 'The thyroid is normal.', bp2: 'Awake, but not happy or grand, and only with coffee.' },
    learn: 'Ask everybody about coffee, tea, energy drinks and cold medicines. Plain jitters after too much coffee are called intoxication. When anxiety stands in front and needs care of its own, it is caffeine-induced anxiety disorder. The proof is in the calendar: when did it start, and what happens without it?', point: 'Anxious? Ask what is in the cup.',
    later: 'Dear Dr. Hanan, I now taste twice a week and SPIT. I slept nine hours. I had a dream with a plot. Barnaby', src: ['subst', 'substdb', 'anx'],
  });

  add({
    id: 'fiamma', level: 2, dx: 'anxthy', dxs: ['gad', 'panic', 'bp2', 'caff'], who: { sp: 'flamingo', name: 'Fiamma', is: 'dances in a revue', age: 34 }, face: 'anxious', friend: 'Fiamma\u2019s dance partner', love: 'o',
    door: 'The theater says: stage fright, after fourteen years on stage.',
    open: ['I have danced on one leg for fourteen years. Now I shake on two.', 'They say it is nerves. I have never had nerves. I have knees.'],
    look: 'Thin costume in a cold room, fanning with the program. A fine tremor in the feathers. Eyes wide.',
    mse: 'restless tense|fast normal|anxious|clear|worry|none|clear|good',
    ask: {
      story: ['My heart gallops while I sit. I am nervous all day, about nothing. I cry at the lighting.', 'edgy surge', { feel: 1 }], since: ['Ten weeks.', '', { days: 70 }], begin: ['Nothing happened. My shoes got loose, and I was always warm, and then the nerves came.', 'medlink'], before: 'Never. I used to nap in the wings.', worry: 'About everything and nothing. It has no subject.', panic: ['Not in storms. It is there from morning to night.', 'edgy'],
      sleep: ['Four hours. I lie on top of the blanket.', 'sleepless'], energy: 'I am tired and cannot stop. It is very odd.', food: ['I eat like a hippo. The costumes had to be taken in twice.', 'fastthyroid', { see: 'Fiamma holds the waistband out. There is room for a program in it.' }], ache: ['Hot, always. Sweaty. My heart at night, like a train. And the bathroom, more often than I would like to say.', 'fastthyroid'], judge: 'I love being looked at. It is my profession.', high: ['Not good, no. I feel hunted, not happy.', 'nohigh'], low: 'I cry fast. I also stop fast.', joy: ['Dancing. When my legs listen.', 'lightgets notfull'],
      family: 'My mother and my aunt had something at the neck. They wore scarves.', health: 'Healthy as a pink horse.', meds: 'None.', coffee: 'One in the morning. I stopped it for a month. No difference.', drink: ['Champagne at the premiere. One glass.', 'nosub'], work: ['I fell out of the pyramid on Saturday. I am at the TOP of the pyramid.', 'harm'], safe: 'No, darling. The show goes on.', other: ['He says: \u201CI lift Fiamma every night. Lighter and lighter, and hot as a lamp. It all came at once.\u201D', 'fastthyroid medlink'],
      body: ['Pulse 112 at rest, skin warm and damp, a fine tremor, brisk reflexes. The thyroid is a little enlarged and smooth.', 'fastthyroid', { see: 'The program on Fiamma\u2019s outstretched wing trembles.' }],
    },
    test: { thy: { tsh: [0.01, 0.01], ft4: [3.4, 3.8], tags: 'hyperlab' }, ecg: { say: 'Sinus tachycardia. Otherwise normal.' } },
    must: ['thy'], fine: ['ecg', 'cbc', 'bmp', 'tox', 'lft'], key: ['begin', 'food', 'ache', 'body', 'work', 'drink', 'story'],
    next: { q: 'Who helps Fiamma?', of: [{ t: 'Treat the thyroid, a beta-blocker for pulse and tremor meanwhile, and look at the anxiety again once the levels are normal', ok: 1, why: 'The cause first. The nerves usually settle with it.' }, { t: 'Therapy for stage fright', ok: 0, why: 'Fiamma adores the stage. The body is the problem.' }, { t: 'An SSRI for six months', ok: 0, why: 'The engine is running too fast. Fix the engine.' }] },
    back: 'Dr. Slowe holds up a thermometer. \u201CHungry, hot, thinner and shaky. Is that a worry, dear, or a gland?\u201D',
    why: { gad: 'Ten weeks, not six months, and the blood test explains it.', panic: 'It is there all day, not in sudden storms, and the test explains it.', bp2: 'Fast, but hunted, not high. And the test explains it.', caff: 'A month without coffee changed nothing.' },
    learn: 'An overactive thyroid makes a mind look anxious: racing heart, heat, tremor, hunger with weight loss, poor sleep. A low TSH with a high free T4 proves it. A first anxiety in somebody who was always calm deserves a look at the body.', point: 'Hot, hungry, thinner and shaky: ask for a TSH.',
    later: 'Dear Dr. Hanan, I stood on one leg for the whole second act. Then on the other, to show off. Kisses, Fiamma', src: ['anxmed', 'hyper', 'hypersp', 'anx'],
  });

  add({
    id: 'digby', level: 2, dx: 'pdd', dxs: ['mdd', 'bp2', 'depthy', 'adjust'], who: { sp: 'mole', name: 'Digby', is: 'digs subway tunnels', age: 45 }, face: 'low', friend: 'The foreman', love: 'o', safe: 1,
    door: 'Reason for the visit, in Digby\u2019s own paw: \u201CNothing new.\u201D',
    open: ['I am not here because it got worse. It did not. That is rather the point.', 'I assumed everybody felt like this. Then I asked somebody at lunch.'],
    look: 'Plain, clean, polite. Low, even voice. A dry joke every few minutes, told without a smile.',
    mse: 'calm|quiet normal flatvoice|low|clear|guilt none|none|clear poor|good',
    ask: {
      story: ['It is a bit gray, and it has always been a bit gray. Like the tunnel. You stop seeing it.', 'low', { feel: 1 }], since: ['Since I started on the Green Line. That is seven years.', '', { days: 2555 }], begin: 'I could not point to a day.', course: ['A good week here and there. Never a good month. Not once in all those years.', 'nogap'], before: 'There is no before. That is the trouble.',
      low: ['Most days. Not crying. Just the color of cement.', 'low'], joy: ['I still like pie. And finishing a tunnel, when the light comes in. I like it quietly.', 'lightgets notfull'], guilt: ['I have never thought much of myself. Somebody has to be the other ones.', 'lowself', { need: 5, dodge: 'I am an ordinary mole. Next question.', feel: 1 }], hope: ['I do not expect things. Then nothing is a surprise.', 'hopeless'],
      sleep: 'Fine. Seven hours. It is dark in there, and dark out here.', energy: ['Low. Like a lamp on its last battery that never quite goes out.', 'tired'], food: 'I eat my lunch. On time.', focus: ['Deciding is hard. I stood in front of the pies for twenty minutes.', 'unfocused'], tense: 'No. I am a calm animal.', loss: 'My father, when I was a boy. Not lately.',
      work: ['I never asked to be foreman. They offered it twice. I said that I would only disappoint them.', 'harm', { feel: 1 }], friends: ['I stopped going to the darts. I did not think they would notice. They sent a card.', 'harm'], drink: ['Half a pint on Friday. I do not finish it.', 'nosub'], safe: 'No. Never that. I just would like to know what the fuss is about.', family: 'We are all like that. We thought it was the soil.', other: ['He says: \u201CThe best digger I have had, and the only one who does not know it.\u201D', 'lowself'],
    },
    must: ['thy'], fine: ['cbc', 'vits', 'bmp'], key: ['since', 'course', 'low', 'guilt', 'energy', 'joy', 'high', 'drink', 'work'],
    next: { q: 'What do you say to Digby?', of: [{ t: 'That this has a name and a treatment, and that it is not Digby\u2019s character. Talking therapy together with an antidepressant', ok: 1, why: 'Together they do better here than either alone. And the first sentence alone is worth the visit.' }, { t: 'That some animals are just gloomy', ok: 0, why: 'That is what Digby has heard for seven years.' }, { t: 'Wait and see whether it passes', ok: 0, why: 'We have waited seven years.' }, { t: 'Talking therapy alone', ok: 0.5, why: 'It helps. Together with a medicine it helps more.' }] },
    back: 'Dr. Slowe looks at the calendar, and turns back a great many pages. \u201CHow long, dear? And how many signs at once?\u201D',
    why: { mdd: 'Pleasure and appetite are there and sleep is good. The nine do not reach five.', bp2: 'No highs, ever. Not even a good month.', depthy: 'The thyroid is normal.', adjust: 'Nothing set it off, and it has lasted seven years.' },
    learn: 'Low mood, more days than not, for two years or longer, with two of six companions, and never more than two months free of it. Those who have it often think it is simply who they are. If the full count for major depression is reached as well, the text revision gives both names.', point: 'Two years, never two good months in a row.',
    later: 'Dear Dr. Hanan, I am foreman now. I have been told that I smile. I am having it looked into. Digby', src: ['dep', 'pddsp', 'trlist'],
  });

  add({
    id: 'tansy', level: 2, dx: 'adhd', dxs: ['gad', 'mdd', 'bp2', 'autism'], who: { sp: 'duck', name: 'Tansy', is: 'a landscape gardener', age: 28 }, face: 'curious', friend: 'Tansy\u2019s old teacher', love: 'k',
    door: 'Appointment on Tuesday. Came on Wednesday. Also came on Monday.',
    open: ['I had a list for you. It is in my other bag. I have eleven other bags.', 'Is that a real skeleton? Sorry. You were saying?'],
    look: 'Warm, quick, one sock. Looks at the window, the lamp, the skeleton. Loses the question halfway, and asks for it again, politely.',
    mse: 'calm restless|normal fast|even|clear around|none|none|poor|good',
    ask: {
      story: ['My partner says that I live in a drawer. I start everything. I have nine half gardens.', 'unfinished disorderly'], since: ['Always. It got worse when I began to work for myself, and nobody told me what day it was.', 'beforetwelve', { days: 7000 }], begin: 'There was no beginning. I was born looking out of the window.', course: 'The same all year. It does not come and go. I come and go.',
      child: ['My report said: \u201CTansy is a delight, when present.\u201D I sat right there! I was seven. I had lost three coats by winter.', 'beforetwelve loses', { see: 'Tansy finds the report in a pocket, with some seeds.' }], focus: ['I am there for two minutes. Then a bee goes by, and I am the bee.', 'unfocused distractible'], memory: ['Birthdays, the oven, where I parked. I once forgot a dentist while I sat in the waiting room.', 'forgets'], order: ['I plan to plan. The invoices are in the wheelbarrow.', 'disorderly putsoff'], keep: ['Keys. Phone. Shovels. How does anybody lose a shovel?', 'loses'],
      worry: 'Only about what I have forgotten. And then I forget that.', high: ['No. I am always about this much.', 'nohigh'], low: 'I feel stupid sometimes. Then I see a tree.', joy: ['Everything! That is rather the trouble.', 'lightgets notfull'], guilt: 'People think that I do not care. I care so much. I just was not there when it was said.', sleep: ['I sleep well, when I remember to go to bed.', 'notelse'], patterns: 'I like change. I like everything new. I have never finished a jigsaw.', judge: 'People are easy. I talk to everyone, I forget their names, and they forgive me.', friends: 'Many! I am late for all of them.',
      work: ['At home the bath ran over. At work I planted the wrong hedge. A whole street of it. I nearly lost the job over it.', 'twosettings harm slips', { feel: 1 }], drink: ['No. I put a glass down and never see it again.', 'nosub'], coffee: 'It makes me sleepy, strangely.', health: 'I hear well and see well. I was tested. Twice, by accident.', safe: 'No. I am all right. Mostly late.', other: ['The teacher says: \u201CTansy from the window seat! Clever. The slips! The mittens! Every year the same.\u201D', 'beforetwelve slips loses'],
    },
    must: [], fine: ['thy', 'cbc'], key: ['child', 'focus', 'memory', 'order', 'work', 'since', 'sleep', 'high'],
    next: { q: 'What do you offer Tansy?', of: [{ t: 'Explain it, check hearing, sight and sleep, teach ways to keep order, and offer a medicine such as a stimulant', ok: 1, why: 'Skills and medicine together. Tansy chooses.' }, { t: 'A stricter calendar, and more willpower', ok: 0, why: 'Tansy has four calendars. Willpower was never the problem.' }, { t: 'Nothing. ADHD ends with childhood', ok: 0, why: 'For many it goes on. It just looks quieter.' }] },
    back: 'Dr. Slowe waits until everybody is looking. \u201CSince when, dear? And everywhere, or only when the heart is heavy?\u201D',
    why: { gad: 'Tansy is pulled away by everything outside, not by worries inside.', mdd: 'The mood is good, and it did not start with a low time.', bp2: 'It is the same all year, not in episodes.', autism: 'Talking and friendships are easy, and change is welcome.' },
    learn: 'From age 17, five signs from one list are enough, before that six. They last six months or longer, several were there before age twelve, and they show in more than one part of life. Always ask for the old school reports. Anxiety, a low mood and bad sleep can all look like this.', point: 'Before twelve, in two places, and not only when life is hard.',
    later: 'Dear Dr. Hanan, I finished a garden. All of it. I am writing this ON TIME. (I hope that it is still March.) Tansy', src: ['adhd', 'adhdm'],
  });
});
