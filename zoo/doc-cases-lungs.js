// Dr. Hanan's office: cases, lungs. The shape is told in doc.js; every case is checked by D.wrong and by the tests.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({
    pe: 'Pulmonary embolism', pericard: 'Acute pericarditis', msk: 'Chest wall pain', pneumonia: 'Community-acquired pneumonia', asthma: 'Asthma attack', hf: 'Worsening heart failure',
    ptx: 'Pneumothorax', tensptx: 'Tension pneumothorax', bronchitis: 'Acute bronchitis', lungca: 'Lung cancer', anaphylaxis: 'Anaphylaxis', foreign: 'Something breathed in',
    panic: 'Panic attack', myocard: 'Myocarditis', cellulitis: 'Cellulitis', vasovagal: 'Simple faint (vasovagal)', urticaria: 'Hives alone (acute urticaria)', angioedema: 'Angioedema without allergy',
    dvt: 'Deep vein thrombosis', baker: 'Ruptured Baker cyst', stp: 'Superficial vein thrombosis', calfstrain: 'Torn calf muscle', necfasc: 'Necrotizing fasciitis',
  });
  D.add({
    id: 'cap', kind: 'body', sys: 'lungs', level: 1, complaint: 'breath', dx: 'pneumonia', who: { age: [67, 78], sex: 'any' }, triage: 1,
    open: ['I cough so hard that my hat falls off.', 'It started with the shivers. My teeth played the castanets.', 'The stairs have grown. I have to rest halfway.'],
    v: { t: [38.6, 39.3], hr: [102, 114], bp: [[110, 124], [66, 76]], rr: [23, 27], sat: [88, 90] }, num: { days: [2, 3, 0] },
    ask: {
      onset: '{days} days ago, quite suddenly. I shook so much that the bed rattled.', course: 'Worse every day.', where: 'Low down on the right, at the side.', feel: 'A stitch when I breathe in or cough.', worse: 'Coughing and deep breaths hurt. Small breaths are better.', bad: 'The stitch is a five. The coughing is worse than that.',
      fever: 'Yes. Hot, then freezing, then hot again.', weight: 'I have no appetite. Even my soup got cold.', tired: 'Very. I am worn out from sitting.', sleep: 'Badly. The cough keeps waking me.', chest: 'On the right side, when I breathe in.', breath: 'Yes. On the stairs, and now also when I dress.', cough: 'Yes, with thick stuff the color of rust.', beat: 'It goes quickly today.', thirst: 'Not enough, I think. A cup of tea since yesterday.',
      past: 'High blood pressure. Nothing with my lungs.', meds: 'One tablet for the blood pressure.', habits: 'I smoked a little when I was young. I stopped at thirty.', around: 'My grandchild had a runny nose last week.', shots: 'The flu one, yes. The one against pneumonia I kept putting off.',
    },
    exam: {
      look: 'Flushed and tired. Breathes fast and shallow, and holds the right side when coughing.', skin: { a: 'Hot and dry. No rash.', nopic: 1 }, mouth: 'The tongue is dry. The throat is pink, the tonsils are small.',
      heart: { a: 'Two sounds a beat, quick and even.', snd: 'heart-fast' }, lungs: { a: 'Clear on the left. Low on the right the breathing sounds loud and hollow, with small pops.', snd: 'lung-bron' }, tap: 'Low on the right it sounds dull, like tapping a full barrel. Hollow everywhere else.', stand: 'The upper number falls by about ten on standing, with no dizziness.', gait: 'Slow and straight. Stops after ten steps to catch a breath.',
    },
    test: {
      ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, cxr: { say: 'Chest, from the front.', pic: 'cxr-pna' }, cbc: { wbc: [14.5, 19], neut: [83, 90] }, sugar: { glu: [115, 150] }, osm: { uosm: [600, 800], una: [8, 18] }, bmp: { na: [134, 136], cl: [100, 102], hco3: [22, 23], bun: [24, 31], cr: [1.1, 1.3], glu: [115, 150] }, crp: { crp: [140, 240], esr: [50, 80] },
      gas: { ph: [7.45, 7.47], pco2: [31, 32], ghco3: [22, 22], po2: [54, 59], lac: [1.1, 1.7] }, ddimer: { ddimer: [650, 1400] }, lft: { alb: [3.2, 3.6] }, cult: { say: 'Two sets drawn. No growth so far. Results take a day or more.' }, dip: { say: 'A trace of protein. No blood, glucose, ketones, nitrite or leukocyte esterase.' }, pef: { pef: [62, 76] },
      iron: { fer: [260, 450], iron: [30, 38], tibc: [225, 240], tsat: [13, 17] }, spiro: { say: 'Every blow ends in a cough. The volumes are a little small.' }, cta: { say: 'No clot in the lung arteries. The aorta is normal. The right lower lobe is dense, with open air tubes running through it.' }, ctb: { say: 'Nothing abnormal in the belly or pelvis. On the highest slices the bottom of the right lung is dense.' },
    },
    key: ['ask:onset', 'ask:cough', 'ask:fever', 'v', 'exam:alert', 'exam:lungs', 'test:cxr', 'test:bmp'], ok: ['test:cbc', 'test:crp', 'test:cult', 'test:virus', 'test:gas', 'test:ecg', 'test:lft'], skip: { 'test:cta': 'The plain X-ray and the story already agree. A contrast CT is for when they do not.' },
    now: { good: ['oxygen', 'antibiotic'], bad: { diuretic: 'This patient has been drinking too little, and the kidneys show it. A diuretic dries them further.' } },
    dxs: [
      { id: 'pe', yes: ['ask:chest', 'ask:breath', 'test:ddimer'], no: ['ask:cough', 'exam:legs', 'test:cxr'], why: 'It can also stab on breathing in. But high fever, rusty phlegm and a dense lobe tell of infection, and a D-dimer rises with that too.' },
      { id: 'hf', yes: ['ask:breath', 'exam:lungs'], no: ['ask:fever', 'exam:jvp', 'exam:legs'], why: 'It gives crackles on both sides, swollen legs and full neck veins, not one hot, dense lobe.' },
      { id: 'bronchitis', yes: ['ask:cough', 'ask:around'], no: ['v', 'exam:lungs', 'test:cxr'], why: 'A cough with clear lungs and a clear X-ray. The low oxygen and the dull patch do not fit.' },
      { id: 'lungca', yes: ['test:cxr', 'ask:weight'], no: ['ask:onset', 'ask:fever'], why: 'Three days of shivers are not its pace. Think of it if the cough or the shadow does not go away as it should.' },
      { id: 'pericard', yes: ['ask:worse', 'ask:fever'], no: ['exam:heart', 'test:ecg'], why: 'The pain would sit in the middle and ease on leaning forward, with a different ECG.' },
    ], miss: ['pe', 'hf'],
    sev: { q: 'How many CURB-65 points does {name} have?', of: [{ t: 'None or one', why: 'Age 65 or more is one point. Now look at the urea nitrogen.' }, { t: 'Two', ok: 1, why: 'Age and a raised urea nitrogen. The mind is clear, breaths are under 30, and the pressure holds.' }, { t: 'Three or more', why: 'Not confused, under 30 breaths a minute, and the pressure is not low. That leaves age and urea nitrogen.' }] },
    next: { q: 'Where and how should {name} be treated?', of: [{ t: 'In the hospital: antibiotics now, oxygen, fluids', ok: 1, why: 'Two points are a reason to think of the hospital, and the low oxygen settles it. The first antibiotic belongs within four hours of arrival.' }, { t: 'At home with tablets, back in a week', ok: 0, why: 'Good for a young patient with no points and normal oxygen. Not with this saturation.' }, { t: 'Wait for the cultures, then choose the antibiotic', ok: 0, why: 'Cultures take days and are often negative. If you want them, draw them first and start right after.' }, { t: 'Cough syrup and rest', ok: 0, why: 'This is an infection of the lung itself. It needs an antibiotic.' }] },
    back: '{name} is back, still hot and breathing faster. Listen low on the right side, then look at the lung bases on the X-ray.',
    best: ['Oxygen level and breaths first', 'Listen and tap: one side is different', 'Chest X-ray and urea nitrogen', 'Oxygen and antibiotics soon', 'Count CURB-65, choose the place'],
    learn: 'Cough, fever, signs over one lobe and a new shadow on the X-ray make pneumonia. CURB-65 counts Confusion, Urea nitrogen above about 19 mg/dL, Respiratory rate of 30 or more, low Blood pressure, and age 65 or more. It guides the place of care and never replaces judgment: low oxygen is not even in it. American guidelines prefer a longer score, the Pneumonia Severity Index. Older patients may have no fever and only be confused.',
    point: 'CURB-65 does not count oxygen. You have to.',
    checked: { y: 2026, by: 2, note: 'Confirmed CURB-65 and four hours. Softened two points means hospital; added severity index, matching sugar and dry urine.' },
    src: [{ t: 'Pneumonia: diagnosis and management (NG250), recommendations', by: 'NICE', y: 2025, u: 'https://www.nice.org.uk/guidance/ng250/chapter/Recommendations' }, { t: 'Community-Acquired Pneumonia', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/professional/pulmonary-disorders/pneumonia/community-acquired-pneumonia' }, { t: 'Community-Acquired Pneumonia', by: 'StatPearls, NCBI Bookshelf', u: 'https://www.ncbi.nlm.nih.gov/books/NBK430749/' }, { t: 'Community-Acquired Pneumonia: Updated Recommendations from the ATS and IDSA', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/afp/2020/0715/p121' }],
  });

  D.add({
    id: 'asthma', kind: 'body', sys: 'lungs', level: 1, complaint: 'breath', dx: 'asthma', who: { age: [14, 17], sex: 'any' }, triage: 1,
    open: ['Can\u2019t. Talk. Much.', 'Air goes in. It does not. Want out.'],
    v: { t: [36.6, 37.1], hr: [127, 137], bp: [[112, 124], [68, 78]], rr: [31, 36], sat: [92, 93] }, num: { puffs: [10, 14, 0] },
    ask: {
      onset: 'Pillow fight. Old pillows. Three hours ago.', course: 'Worse. Every hour.', where: 'My whole chest.', feel: 'Tight. Like a vest that shrank.', worse: 'Moving. Lying down. Sitting forward helps.', bad: 'Eight. It is scary.', again: 'Yes. In spring. One night in the hospital.',
      tired: 'Yes. Breathing is hard work.', sleep: 'Coughing woke me. Three nights.', chest: 'Tight. No stabbing.', breath: 'Yes. That.', cough: 'Dry. All week. Mostly at night.', beat: 'It is racing.', throat: 'Runny nose. My throat is fine.', skin: 'Old itchy patches. In my elbows. Nothing new.',
      past: 'A whistling chest since I was five. And eczema.', meds: 'The rescue puffer. {puffs} puffs today. The daily one, I stopped. I felt fine.', allergy: 'Dust. And birch trees.', family: 'Mom sneezes all spring.', habits: 'No. Smoke makes me cough.', around: 'My brother has a cold.', life: 'School. Drums. And pillow fights.',
    },
    exam: {
      look: 'Sits bent forward, paws on the knees. The skin pulls in between the ribs. Three or four words, then a breath.', skin: { a: 'Warm and a little sweaty. Dry, rough patches in the elbow creases. No hives.', nopic: 1 }, mouth: 'Pink. Lips and tongue are not swollen. The tonsils are small.',
      heart: { a: 'Two sounds a beat, fast and even.', snd: 'heart-fast' }, lungs: { a: 'Air moves on both sides. Breathing out takes very long, and it whistles everywhere.', snd: 'lung-wheeze' }, tap: 'Very hollow, the same on both sides.', gait: 'Three steps, then has to stop and lean on the table.',
    },
    test: {
      pef: { say: 'Best of three tries.', pef: [34, 39] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, cxr: { say: 'Chest, from the front.', pic: 'cxr-copd' }, cbc: { eos: [6, 9] }, sugar: { glu: [112, 150] }, bmp: { na: [138, 140], k: [3.3, 3.7], cl: [104, 106], hco3: [21, 23], glu: [112, 150] },
      gas: { ph: [7.46, 7.48], pco2: [30, 32], ghco3: [22, 22], po2: [62, 68], lac: [1.6, 2.5] }, spiro: { say: 'Hard to do in this state. The air comes out very slowly.', fev: [45, 56] }, cta: { say: 'No clot in the lung arteries. The aorta is normal. The lungs are large, and the walls of the small air tubes are thick.' },
    },
    key: ['ask:meds', 'ask:past', 'ask:again', 'v', 'exam:look', 'exam:lungs', 'test:pef'], ok: ['test:gas', 'test:virus'], skip: { 'test:cxr': 'Both sides sound alike and there is no fever. In such an attack an X-ray rarely changes anything, and it costs time.' },
    now: { good: ['nebs', 'steroid', 'oxygen'], bad: { needle: 'Air moves on both sides. The needle would make the very hole that it is meant to treat.' } },
    late: { stop: ['nebs'], at: 35, say: 'Without treatment the attack tightened, and the oxygen fell.', v: { hr: [140, 150], rr: [36, 40], sat: [87, 90] } },
    dxs: [
      { id: 'ptx', yes: ['ask:breath'], no: ['exam:lungs', 'exam:tap'], why: 'It can come with an attack, so always compare the two sides. Here both sound the same.' },
      { id: 'anaphylaxis', yes: ['ask:allergy', 'exam:lungs'], no: ['exam:skin', 'exam:mouth', 'v'], why: 'It also makes a chest whistle. Look for hives, a swollen tongue, vomiting or a falling pressure. None is here.' },
      { id: 'foreign', yes: ['ask:onset'], no: ['ask:past', 'exam:lungs'], why: 'It starts with choking, and the whistling is often on one side only.' },
      { id: 'panic', yes: ['ask:beat', 'ask:bad'], no: ['exam:lungs', 'test:pef'], why: 'Fear is real here, but fear does not whistle and does not lower the peak flow and the oxygen like this.' },
      { id: 'pneumonia', yes: ['ask:cough'], no: ['ask:fever', 'exam:tap'], why: 'No fever, and no single patch that sounds different.' },
    ], miss: ['ptx', 'anaphylaxis'],
    sev: { q: 'How bad is this attack?', of: [{ t: 'Moderate', why: 'Whole sentences and a peak flow above half of the best would be moderate.' }, { t: 'Severe', ok: 1, why: 'No full sentences, a very fast pulse and breath, and a peak flow well under half.' }, { t: 'Life-threatening', why: 'Close. That would be a silent chest, confusion, exhaustion, blue lips, or a peak flow under a third.' }] },
    next: { q: 'What comes next for {name}?', of: [{ t: 'Repeat bronchodilators with ipratropium, a steroid early, and check again within the hour', ok: 1, why: 'Open the airways, calm the swelling, and measure again. If it stays severe: magnesium, and a hospital bed.' }, { t: 'Something calming for the fear', ok: 0, why: 'Sedatives slow the breathing. Better air is the best comfort, and a steady voice.' }, { t: 'An antibiotic, and home', ok: 0, why: 'Most attacks are set off by viruses or allergens. No sign of a bacterial infection here.' }, { t: 'One more puff, and home', ok: 0, why: 'So many puffs already did not hold. A steroid is needed, and watching.' }] },
    back: '{name} is back and can hardly speak. The whistling is on both sides. Have {name} blow into the peak flow meter, and ask about the puffers.',
    best: ['Look and count: words, breaths, pulse', 'Listen on both sides', 'Peak flow', 'Bronchodilator, steroid, oxygen at once', 'Measure again within the hour'],
    learn: 'Judge an attack by speech, pulse, breaths, oxygen and peak flow, and let the worst one count. In an attack a patient breathes fast, so the carbon dioxide should be low. A normal or rising value means that they are tiring. A chest that falls silent is not better: hardly any air is moving. Afterward talk about the daily inhaler, because stopping it is a common road to this day.',
    point: 'In an asthma attack a normal carbon dioxide is bad news.',
    checked: { y: 2026, by: 2, note: 'Confirmed severity limits, X-ray and carbon dioxide advice. Added a fingerstick that fits the lab glucose.' },
    src: [{ t: 'Acute asthma in children (BTS, NICE and SIGN asthma pathway)', by: 'SIGN, Right Decisions', u: 'https://rightdecisions.scot.nhs.uk/asthma-pathway-bts-nice-sign-sign-244/managing-acute-asthma/management-of-acute-asthma-in-children/acute-asthma-in-children' }, { t: 'Acute Asthma Exacerbations: Management Strategies', by: 'American Family Physician', y: 2024, u: 'https://www.aafp.org/pubs/afp/issues/2024/0100/acute-asthma-exacerbations.pdf' }, { t: 'Treatment of Acute Asthma Exacerbations', by: 'MSD Manual Professional', y: 2026, u: 'https://msdmanuals.com/professional/pulmonary-disorders/asthma-and-related-disorders/treatment-of-acute-asthma-exacerbations' }, { t: 'Acute asthma in adults (BTS, NICE and SIGN asthma pathway)', by: 'SIGN, Right Decisions', u: 'https://rightdecisions.scot.nhs.uk/asthma-pathway-bts-nice-sign-sign-244/managing-acute-asthma/management-of-acute-asthma-in-adults/acute-asthma-in-adults' }],
  });

  D.add({
    id: 'pneumothorax', kind: 'body', sys: 'lungs', level: 2, complaint: 'chest', dx: 'ptx', who: { age: [18, 28], sex: 'any' }, triage: 1,
    open: ['I reached for the cereal, and something went pop. It was not the cereal.', 'Now it pokes me every time I breathe in.'],
    v: { t: [36.4, 37], hr: [86, 98], bp: [[112, 126], [68, 80]], rr: [20, 24], sat: [94, 95] }, num: { hrs: [3, 6, 0] },
    ask: {
      onset: '{hrs} hours ago, from one second to the next. I was only standing in the kitchen.', course: 'The poke is a little softer. The short breath stayed.', where: 'On the right side, high up.', feel: 'A stab, and then a pulling.', spread: 'A bit to the tip of the right shoulder.', worse: 'Breathing in. Small breaths are fine.', bad: 'It was a seven. Now it is a four.',
      chest: 'Yes, on the right.', breath: 'Yes. One flight of stairs, and I have to stop.', cough: 'A few dry ones, because it tickles.', habits: 'Half a pack a day, since I was sixteen.', life: 'I play the tuba. And I fly to a concert in three days.', family: 'My uncle once had the same sort of pop, I think.',
    },
    exam: {
      look: 'Tall and very slim for this kind of animal. A good color. Breathes a little fast, and leans to the right.', neck: 'No swollen glands. The thyroid is not enlarged. The windpipe sits in the middle.', lungs: { a: 'A soft rustle on the left. On the right you hear next to nothing.', snd: 'lung-quiet' }, tap: 'The right side sounds like a drum, much more hollow than the left. It also moves less.',
    },
    test: {
      cxr: { say: 'Chest, from the front, standing.', pic: 'cxr-ptx' }, gas: { ph: [7.45, 7.47], pco2: [32, 34], ghco3: [23, 23], po2: [71, 77] }, bmp: { na: [138, 140], cl: [103, 105], hco3: [22, 24] }, pef: { pef: [58, 72] }, spiro: { say: 'The volumes are small, because deep breaths hurt.' },
      cta: { say: 'No clot in the lung arteries. The aorta is normal. Air lies between the right lung and the chest wall. A few small blisters at the tip of the lung. The heart is in its place.' }, ctb: { say: 'Nothing abnormal in the belly or pelvis. On the highest slices there is air around the bottom of the right lung.' }, echo: { say: 'Normal chambers and valves. The left ventricle pumps well. No fluid around the heart. The view from the right side is blocked by air.' },
    },
    key: ['ask:onset', 'ask:breath', 'ask:habits', 'v', 'exam:lungs', 'exam:tap', 'exam:neck|exam:jvp', 'test:cxr'], ok: ['test:ecg'], skip: { 'test:cta': 'The plain X-ray shows it. A CT is for when the X-ray leaves doubt.', 'test:ddimer': 'One side is silent. Look at it before looking for clots.' },
    now: { good: ['monitor', 'pain'], bad: { needle: 'The pressure, the pulse and the neck veins are calm. The emergency needle is for a chest under tension.', thinner: 'Nothing here is a clot, and a chest that may need a drain should not bleed.' } },
    dxs: [
      { id: 'pe', yes: ['ask:onset', 'ask:worse', 'ask:breath'], no: ['exam:lungs', 'exam:legs', 'test:cxr'], why: 'It is just as sudden and stabs as well. But a clot does not silence a whole side.' },
      { id: 'tensptx', yes: ['exam:lungs', 'exam:tap'], no: ['v', 'exam:neck', 'exam:jvp'], why: 'The same air, but under pressure: a racing pulse, a falling pressure, sometimes a windpipe pushed aside. Then there is no time for an X-ray.' },
      { id: 'msk', yes: ['ask:onset', 'ask:worse'], no: ['ask:breath', 'exam:lungs'], why: 'Reaching up can strain a muscle. It does not take the breath sounds away.' },
      { id: 'pericard', yes: ['ask:feel', 'ask:worse'], no: ['ask:where', 'test:ecg'], why: 'The pain would sit in the middle and change with posture, and the ECG would change.' },
      { id: 'asthma', yes: ['ask:breath'], no: ['exam:lungs', 'ask:past'], why: 'It whistles on both sides. Silence on one side is something else.' },
    ], miss: ['pe', 'tensptx'],
    sev: { q: 'How dangerous is it at this moment?', of: [{ t: 'Steady: the lung is down, but the heart is not under pressure', ok: 1, why: 'Normal pressure, a windpipe in the middle, flat neck veins.' }, { t: 'Under tension', why: 'Then the pressure would fall, and the windpipe might move to the other side.' }, { t: 'Harmless, nothing to watch', why: 'It can grow, and {name} is short of breath. It has to be watched.' }] },
    next: { q: 'What do you offer {name}?', of: [{ t: 'Draw off the air, or a small drain with a one-way valve, and watch', ok: 1, why: 'It fits someone with symptoms. With hardly any, watching alone is a good choice too. Decide it together.' }, { t: 'An emergency needle right away', ok: 0, why: 'That is for tension, and nothing here looks like it.' }, { t: 'Home without a check, and have a good flight', ok: 0, why: 'Trapped air expands in a plane. No flight until about a week after an X-ray shows the lung is fully back.' }, { t: 'Lung surgery today', ok: 0, why: 'That is for one that comes back, will not close, or for pilots and divers.' }] },
    back: '{name} is back, and cannot climb the stairs. Listen on the left, then on the right, and compare. Then look for a thin line on the X-ray.',
    best: ['Compare both sides: listen and tap', 'Pressure, pulse, windpipe: tension?', 'A standing chest X-ray', 'Relieve the pain, watch closely', 'Choose the treatment together'],
    learn: 'In a tall, slim, young patient a small blister at the top of the lung can burst while they do nothing at all. Smoking makes it more likely, so stopping is part of the treatment. Today symptoms count more than size on the X-ray. Tension is a diagnosis made at the bedside, never one to wait for on film. Up to about one in three comes back, mostly in the first year.',
    point: 'Sudden stab, one silent side, a drum when tapped.',
    checked: { y: 2026, by: 2, note: 'Confirmed symptoms before size, flying, surgery. Return risk now up to one in three; shifted windpipe is not a must.' },
    src: [{ t: 'Pneumothorax', by: 'MSD Manual Professional', y: 2026, u: 'https://msdmanuals.com/professional/pulmonary-disorders/mediastinal-and-pleural-disorders/pneumothorax' }, { t: 'The contemporary management of spontaneous pneumothorax in adults', by: 'Breathe', y: 2024, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10790175' }, { t: 'Spontaneous Pneumothorax', by: 'StatPearls, NCBI Bookshelf', u: 'https://www.ncbi.nlm.nih.gov/books/NBK459302/' }],
  });

  D.add({
    id: 'embolism', kind: 'body', sys: 'lungs', level: 3, complaint: 'breath', dx: 'pe', who: { age: [24, 36], sex: 'any' }, triage: 1,
    open: ['It is probably only my nerves. I have a big exam next week.', 'I cannot get a proper breath, and my heart plays the drums.', 'My roommate says to breathe into my paws. It does not help.'],
    v: { t: [37.4, 37.8], hr: [103, 109], bp: [[112, 124], [70, 80]], rr: [23, 27], sat: [92, 94] }, num: { cm: [3, 4, 0] },
    ask: {
      onset: 'The day before yesterday, all at once, on the way to the mailbox.', course: 'It has not stopped since. Today it is a little worse.', where: 'Low on the left, at the side.', feel: 'A small stab on top of every breath.', worse: 'Breathing in deeply. Walking makes me puff.', bad: 'The stab is a four. The breath scares me more.', again: 'I had a panic attack before my driving test. That was over in twenty minutes. This is two days.',
      fever: 'A bit warm, maybe. No shivers.', tired: 'Yes, but I also study at night.', sleep: 'Badly. I think about the exam.', chest: 'A stab low on the left, when I breathe in.', breath: 'Yes, even when I sit still.', cough: 'A dry one. This morning there was a pink streak in the tissue.', beat: 'It races, also when I am calm.', faint: 'Nearly, on the stairs yesterday. Everything went gray.', weak: 'My lips and fingertips tingle when I breathe fast.', dizzy: 'On the stairs, a little.', swell: 'My left calf is a bit thick. I thought that was from the ankle.', joints: 'The left ankle, but it is healing.',
      past: 'I cracked my left ankle. Three weeks in a boot. It came off five days ago.', meds: 'Nothing now. Pain pills in the first week.', family: 'My mother once had a clot in her leg.', life: 'Three weeks on the couch with my foot up, and a pile of books.',
    },
    exam: {
      look: 'Worried, breathing quickly. Speaks in whole sentences and keeps looking at the clock.', heart: { a: 'Two sounds a beat, quick and even.', snd: 'heart-fast' }, lungs: { a: 'Air moves on both sides, quick and shallow. No whistling, no pops.' }, legs: 'The left calf is {cm} cm thicker than the right, and sore when pressed along the back. The right one is normal.', joints: 'The left ankle is a little stiff, cool, not red. The others move freely.', gait: 'Walks with a slight limp on the left. Steady with closed eyes.',
    },
    test: {
      ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, cbc: { wbc: [9.4, 11.8] }, crp: { crp: [14, 38], esr: [18, 34] }, ddimer: { ddimer: [1900, 4300] }, trop: { trop: [4, 11] }, bnp: { bnp: [30, 80] }, bmp: { na: [138, 140], cl: [105, 107], hco3: [21, 22] }, gas: { ph: [7.45, 7.47], pco2: [29, 31], ghco3: [21, 21], po2: [62, 69] }, pef: { pef: [74, 88] },
      cta: { say: 'Gaps in the contrast in the arteries to both lower lobes: clots. A small wedge-shaped shadow at the edge of the left lung. The right side of the heart is not enlarged. The aorta is normal.' }, usl: { say: 'The deep vein behind the left knee does not squeeze flat, and there is something solid in it. The right leg is normal.' }, echo: { say: 'Normal chambers and valves. The right ventricle is not enlarged and pumps well. No fluid around the heart.' }, xray: { say: 'Left ankle: a healing crack in the outer ankle bone, in good position.' }, ctb: { say: 'Nothing abnormal in the belly or pelvis. On the highest slices a small wedge-shaped shadow at the edge of the left lung.' },
    },
    key: ['ask:onset', 'ask:past', 'ask:again', 'ask:cough', 'v', 'exam:legs', 'test:cta'], ok: ['test:ecg', 'test:cxr', 'test:trop', 'test:bnp', 'test:echo', 'test:usl', 'test:cbc', 'test:bmp', 'test:coag', 'test:gas', 'test:preg'], skip: { 'test:ddimer': 'With this leg, this pulse and three weeks of rest, a clot is likely. Then a D-dimer cannot settle it: go to the CT.' },
    now: { good: ['thinner', 'monitor'], bad: { fluids: 'If a clot blocks the way, the right heart is already loaded. More fluid can stretch it further.' } },
    late: { stop: ['thinner'], at: 110, say: 'More came loose while nothing held it back. The pulse rose and the oxygen fell.', v: { hr: [116, 126], rr: [28, 32], sat: [88, 90] } },
    dxs: [
      { id: 'panic', yes: ['ask:life', 'ask:weak', 'ask:again'], no: ['v', 'exam:legs', 'ask:course'], why: 'Fast breathing makes lips tingle whatever drives it. Fear alone does not lower the oxygen, thicken a calf or last two days.' },
      { id: 'pneumonia', yes: ['ask:cough', 'v'], no: ['exam:lungs', 'exam:tap', 'test:cxr'], why: 'A cough and a little fever fit. But the lungs are clear to the ear and on the X-ray.' },
      { id: 'pericard', yes: ['ask:worse'], no: ['ask:where', 'exam:heart', 'test:ecg'], why: 'It would hurt in the middle, change with posture, and show on the ECG.' },
      { id: 'ptx', yes: ['ask:onset', 'ask:worse'], no: ['exam:lungs', 'exam:tap', 'test:cxr'], why: 'As sudden as this, but one side would be quiet.' },
      { id: 'myocard', yes: ['ask:beat', 'ask:tired'], no: ['test:trop', 'test:echo'], why: 'The troponin is normal, and the heart moves well.' },
      { id: 'asthma', yes: ['ask:breath', 'ask:cough'], no: ['exam:lungs', 'ask:past'], why: 'No whistling, and never any before.' },
    ], miss: ['pneumonia', 'ptx'],
    sev: { q: 'How hard does it press on the heart?', of: [{ t: 'The pressure holds, and the right heart is not strained', ok: 1, why: 'Normal troponin, normal BNP, a right ventricle of normal size.' }, { t: 'The pressure holds, but the right heart is strained', why: 'Then the right ventricle would be wide, or troponin and BNP raised.' }, { t: 'The pressure has collapsed', why: 'That would be a systolic pressure that stays below 90, the most dangerous group.' }] },
    next: { q: 'What does {name} need?', of: [{ t: 'A blood thinner now, for at least three months', ok: 1, why: 'It stops the clot from growing and new ones from coming. A direct oral one suits most patients.' }, { t: 'A clot-dissolving drug at once', ok: 0, why: 'It can cause serious bleeding. It is mainly for patients whose pressure falls.' }, { t: 'Breathing exercises and good luck with the exam', ok: 0, why: 'Kind, and dangerous. The oxygen and the calf do not come from nerves.' }, { t: 'An antibiotic, and a new X-ray in a week', ok: 0, why: 'A week without treatment is the time in which the next clot comes.' }] },
    back: '{name} is back, and the paper bag did not help. Nerves do not lower the oxygen. Look at both legs, side by side, and ask what the last month was like.',
    best: ['Take the oxygen and the pulse seriously', 'Ask what came before: the boot, the couch', 'Compare the calves', 'Likely? Then no D-dimer, straight to the CT', 'Blood thinner, before the picture if it takes long'],
    learn: 'A clear chest and a normal X-ray in a breathless patient should make you think of a clot. First judge how likely it is: a swollen, sore leg, a pulse above 100, rest or surgery within four weeks, blood when coughing. If it is unlikely, a normal D-dimer ends the search. If it is likely, go to the CT. The famous S1Q3T3 is rare; a plain fast rhythm is far more common.',
    point: 'Panic is a diagnosis that comes after the oxygen and the legs.',
    checked: { y: 2026, by: 2, note: 'Confirmed D-dimer rule, early blood thinner, three months. Softened the ECG and the most dangerous group.' },
    src: [{ t: 'Pulmonary Embolism (PE)', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/professional/pulmonary-disorders/pulmonary-embolism/pulmonary-embolism-pe' }, { t: 'Acute Pulmonary Embolism', by: 'StatPearls, NCBI Bookshelf', u: 'https://www.ncbi.nlm.nih.gov/books/NBK560551/' }, { t: 'First AHA/ACC acute pulmonary embolism guideline: prompt diagnosis and treatment are key', by: 'American Heart Association', y: 2026, u: 'https://newsroom.heart.org/news/first-ahaacc-acute-pulmonary-embolism-guideline-prompt-diagnosis-and-treatment-are-key' }],
  });

  D.add({
    id: 'dvt', kind: 'body', sys: 'blood', level: 3, complaint: 'skin', dx: 'dvt', who: { age: [44, 70], sex: 'any' }, triage: 2,
    open: ['My leg is red and hot. A clinic says the skin is infected.', 'Three days of antibiotics, and the leg has not read the label.'],
    v: { t: [37.3, 37.8], hr: [82, 96], sat: [96, 98] }, num: { cm: [4, 5, 0] },
    ask: {
      onset: 'Five days ago. First the calf was tight, like a cramp. The red came a day later.', course: 'The pills did nothing. If anything, it is fatter.', where: 'The left lower leg. Mostly the calf.', feel: 'Tight and heavy, and a deep ache.', spread: 'Up to the knee, and a bit along the inside of the thigh.', worse: 'Standing. With the foot on a pillow it is kinder.', bad: 'A five.',
      fever: 'No chills. Perhaps a little warm.', skin: 'Red and warm. It does not itch.', joints: 'The ankle is stiff since I broke it. The ache is in the calf, not in a joint.', swell: 'Only the left leg. My sock leaves a ditch, and the shoe will not close.',
      past: 'I broke my left ankle six weeks ago. I wore a cast until last week.', meds: 'Cephalexin, for three days now. Nothing else.', family: 'My mother had a clot in her leg once.', travel: 'No bites, no scratches, no long trips.', life: 'Mostly the sofa, since the ankle. I have seen every cooking show there is.',
    },
    exam: {
      look: 'Comfortable while sitting with the left leg up. Not ill.', skin: { a: 'The left lower leg, warm to the hand. No wound, no blisters, and the skin between the toes is whole.', pic: 'skin-cell' }, legs: 'The left calf is {cm} cm thicker than the right. A finger leaves a dent down to the ankle. Pressing deep into the calf and behind the knee hurts. Small veins stand out on the shin.', neck: 'No swollen glands. The thyroid is not enlarged. None in the groin either.', joints: 'The left ankle is a little stiff, not hot. The knee moves freely, with no lump behind it. The others are cool.', gait: 'Limps on the left.',
    },
    test: { usl: { say: 'Left: the vein behind the knee and the lower part of the deep thigh vein do not squeeze flat, and there is something gray inside. Right: all veins squeeze flat.' }, ddimer: { ddimer: [1800, 4200] }, cbc: { wbc: [7.4, 10.2] }, crp: { crp: [14, 34], esr: [20, 34] }, xray: { say: 'The old break in the ankle is healing well. No new break.' } },
    key: ['ask:past', 'ask:life', 'ask:meds|ask:course', 'ask:breath|ask:chest', 'exam:legs', 'exam:skin', 'test:usl'], ok: ['test:cbc', 'test:bmp', 'test:coag', 'test:lft', 'test:crp'], skip: { 'test:ddimer': 'With this many points on the Wells score you go straight to the ultrasound. A high value adds nothing here.' },
    dxs: [
      { id: 'cellulitis', yes: ['exam:skin'], no: ['ask:course', 'ask:fever', 'exam:legs', 'test:cbc'], why: 'Red and warm too, but it starts at a break in the skin, brings chills, and three days of the right pills should slow it down.' },
      { id: 'baker', yes: ['ask:onset', 'exam:legs'], no: ['exam:joints', 'test:usl'], why: 'A cyst behind a worn knee bursts and the calf swells. Only the ultrasound can tell for sure.' },
      { id: 'stp', yes: ['exam:skin'], no: ['exam:legs', 'test:usl'], why: 'A hard, sore cord under the skin, without the whole calf swelling.' },
      { id: 'calfstrain', yes: ['ask:feel'], no: ['ask:life', 'ask:swell'], why: 'A sudden snap during a jump or a sprint. Nobody tears a calf on the sofa.' },
      { id: 'necfasc', yes: ['ask:course'], no: ['exam:look', 'ask:bad', 'v'], why: 'Pain far worse than the skin looks, and a very ill patient. Rare, and never to be forgotten in a red leg.' },
    ], miss: ['cellulitis', 'necfasc'],
    sev: { q: 'Which kind is it?', of: [{ t: 'In the big veins from the knee up, with a clear cause', ok: 1, why: 'Proximal clots are the ones that travel to the lungs. The cast explains why it happened.' }, { t: 'Only in the small veins of the calf', why: 'Look at the ultrasound again: behind the knee and the thigh.' }, { t: 'Already in the lungs', why: 'No breathlessness, no chest pain, good oxygen. Tell {name} which signs mean come back at once.' }] },
    next: { q: 'What is the treatment?', of: [{ t: 'A blood thinner by mouth, such as apixaban or rivaroxaban, for at least three months', ok: 1, why: 'Start today, after a look at the kidneys and the risk of bleeding. The antibiotic can stop.' }, { t: 'A stronger antibiotic', why: 'It fails for the same reason as the first one.' }, { t: 'Aspirin and a stocking', why: 'Too weak for a fresh clot in a big vein.' }, { t: 'A filter in the large vein', why: 'Only for those who cannot take a blood thinner.' }] },
    back: '{name} is back after the second antibiotic. The leg is even thicker. Take the tape measure to both calves, and ask what this leg did in the past six weeks.',
    best: ['Ask why the antibiotic fails', 'Ask about casts, beds and operations', 'Measure both calves', 'Ultrasound of the leg veins', 'Blood thinner today'],
    learn: 'Redness and a little fever belong to a clot as well as to an infected skin. Wells gives one point each for a recent cast, a calf at least 3 cm thicker, a dent from the finger, pain along the deep veins and standing-out small veins, and takes two away if something else is as likely. Two or more points: ultrasound. One or less: a D-dimer first, and if it is normal no scan is needed.',
    point: 'A red leg that does not listen to antibiotics needs a tape measure and an ultrasound.',
    src: [{ t: 'Diagnosing DVT in Nonpregnant Adults in the Primary Care Setting', by: 'American Family Physician', y: 2019, u: 'https://www.aafp.org/pubs/afp/issues/2019/1215/p778.html' }, { t: 'Venous Thromboembolism Management and the New NICE Guidance', by: 'British Journal of General Practice', y: 2021, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8312655/' }, { t: 'Deep Venous Thrombosis (DVT)', by: 'MSD Manual Professional', y: 2026, u: 'https://msdmanuals.com/professional/cardiovascular-disorders/peripheral-venous-disorders/deep-venous-thrombosis-dvt' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: Wells points and cutoff, ultrasound first, apixaban or rivaroxaban, three months. Nothing changed.' },
  });

  D.add({
    id: 'anaphylaxis', kind: 'body', sys: 'skin', level: 1, complaint: 'breath', dx: 'anaphylaxis', who: { age: [18, 46], sex: 'any' }, triage: 1,
    open: ['I had one bite. One. Now my throat is getting small.', 'Itchy. Everywhere. Please hurry.'],
    v: { t: [36.4, 37], hr: [112, 126], bp: [[82, 89], [44, 52]], rr: [24, 29], sat: [91, 94] }, num: { mins: [10, 20, 0] },
    ask: {
      onset: '{mins} minutes ago. A friend made curry. The paws itched first, then everything.', course: 'Worse. Every minute.', where: 'Throat, chest, skin, tummy. All of me.', feel: 'Tight. As if a scarf is being pulled.', spread: 'It started in my paws and went everywhere.', worse: 'Standing up. Then it all goes gray.', bad: 'Nine. I am scared.', again: 'Tingly lips from nuts, yes. Never like this.', tired: 'Suddenly weak as a noodle.',
      chest: 'Tight. Not a pain.', breath: 'Yes. I cannot get enough.', cough: 'A dry little cough, since that curry.', beat: 'Racing.', faint: 'Nearly, when I stood up.', sick: 'Cramps. I threw up once.', eyes: 'My lids are puffy, but I can see.', dizzy: 'Very.', throat: 'Tight, and my voice sounds wrong.', skin: 'Bumps, coming up as we speak. They itch like mad.', swell: 'My lips and my eyelids.',
      past: 'Asthma when I was small.', allergy: 'Nuts make my lips tingle. I never had it looked at. I forgot to ask about the curry.', travel: 'No sting, no bite. Only lunch at a friend\u2019s place.', life: 'I was having lunch. It was a nice lunch.', around: 'Everyone else at lunch is fine.',
    },
    exam: {
      look: 'Frightened and flushed, with thick lips and swollen eyelids. Speaks three words at a time, in a hoarse voice.', alert: 'Awake and restless. Knows the name, the place and the date.', skin: { a: 'Warm and flushed. On the belly, the back and inside the arms, and new ones keep coming.', pic: 'skin-hives' }, hands: 'Warm and pink. The nail beds need three seconds to pink up.', eyes: 'The lids are swollen, the whites a little red. The pupils are equal and react to light.', mouth: { a: 'The lips, the tongue and the uvula are swollen. No food stuck, no bite marks.', nopic: 1 },
      jvp: 'Flat.', heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, lungs: { a: 'The same on both sides. Breathing out takes long.', snd: 'lung-wheeze' }, belly: 'Soft. A little tender all over.', bowel: 'Loud and busy.', pulses: 'Fast and thin, equal in all four paws.', face: 'Swollen lips and lids, but both sides move evenly. The eyes follow a finger. The words are right, only the voice is hoarse.', gait: 'Too faint to walk.', stand: 'Nearly faints on sitting up. Lie down again, legs up.',
    },
    test: { ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, gas: { ph: [7.37, 7.39], pco2: [32, 34], po2: [62, 72], ghco3: [19, 20], lac: [2.4, 3.2] }, bmp: { na: [138, 140], cl: [104, 106], hco3: [20, 21] }, pef: { pef: [45, 60] }, spiro: { fev: [58, 67], say: 'The air comes out slowly.' }, cbc: { wbc: [8, 11] } },
    key: ['ask:onset', 'ask:allergy', 'ask:breath|exam:lungs', 'exam:look', 'exam:skin', 'exam:mouth|ask:throat'], ok: ['test:ecg', 'test:gas'], skip: { 'test:spiro': 'Nobody should blow into a tube while the throat is closing.' },
    now: { good: ['epi', 'fluids', 'oxygen'], bad: { bpdown: 'The pressure is already far too low.', diuretic: 'The vessels are leaking. {name} needs more fluid, not less.' } },
    late: { stop: ['epi'], at: 12, say: 'No epinephrine yet. The pressure keeps falling, and the breath gets shorter.', v: { hr: [132, 146], bp: [[62, 72], [34, 42]], rr: [30, 36], sat: [82, 87] } },
    dxs: [
      { id: 'asthma', yes: ['exam:lungs', 'ask:past'], no: ['exam:skin', 'v', 'ask:sick'], why: 'It wheezes too, but does not bring hives, swollen lips and a falling blood pressure.' },
      { id: 'vasovagal', yes: ['ask:faint'], no: ['v', 'exam:skin'], why: 'A simple faint makes you pale and the pulse slow, and lying down cures it.' },
      { id: 'urticaria', yes: ['exam:skin'], no: ['v', 'exam:lungs', 'exam:mouth'], why: 'Hives alone stay in the skin. Here the lungs, the tummy and the circulation are in it too.' },
      { id: 'panic', yes: ['ask:beat', 'ask:bad'], no: ['exam:lungs', 'exam:skin', 'v'], why: 'Fear is real here, but it does not make hives, wheezing or a low blood pressure.' },
      { id: 'angioedema', yes: ['exam:mouth'], no: ['exam:skin', 'ask:meds'], why: 'Swelling without hives or itching, for example from an ACE inhibitor.' },
    ], miss: ['asthma'],
    sev: { q: 'How bad is this reaction?', of: [{ t: 'Severe: the breathing and the circulation are both in trouble', ok: 1, why: 'A systolic pressure below 90 with wheezing after a known trigger.' }, { t: 'Mild: mostly the skin', why: 'Count the systems: skin, airways, tummy, circulation.' }, { t: 'No anaphylaxis unless the tryptase is high', why: 'Nobody waits for a blood test, and tryptase is often normal after food.' }] },
    next: { q: 'What saves {name}, and what comes after?', of: [{ t: 'Epinephrine into the outer thigh, again if it does not help enough, then hours of watching', ok: 1, why: 'It opens the airways and lifts the pressure within minutes. Go home with an auto-injector, a plan and a visit to the allergist.' }, { t: 'An antihistamine, then home', why: 'It calms the itch in an hour or two. It does nothing for the throat or the pressure.' }, { t: 'A steroid first, then see', why: 'It needs hours to work and has not been shown to prevent a second wave.' }, { t: 'An inhaler, then home', why: 'It can help the wheeze after epinephrine, never in its place.' }] },
    back: '{name} is wheeled back in, gray, wheezing and covered in bumps, more than an hour after the curry. Skin, breath, tummy and pressure, all at once.',
    best: ['See it from the door: breath, skin, lips, pressure', 'Epinephrine into the outer thigh at once', 'Lie flat, legs up, oxygen, fluids', 'Watch for hours, then an auto-injector and a plan'],
    learn: 'Two or more systems within minutes to a few hours of a likely trigger, or a low pressure after a known one, are anaphylaxis. Hives may be missing. Epinephrine comes first, before any test or any other medicine, and delay is what makes it dangerous. The trouble can come back without a new bite, so severe reactions are watched for six hours or longer.',
    point: 'Epinephrine first. Everything else can wait, and epinephrine cannot.',
    src: [{ t: 'Anaphylaxis: Recognition and Management', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/afp/2020/0915/p355' }, { t: 'Anaphylaxis: Highlights From the Practice Parameter Update', by: 'Cleveland Clinic Journal of Medicine', y: 2022, u: 'https://www.ccjm.org/content/89/2/106' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: epinephrine first, six hours of watching, tryptase. Changed: time window, time on return, face and voice agree.' },
  });
});
