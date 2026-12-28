// Dr. Hanan's office: cases, germs. The shape is told in doc.js; every case is checked by D.wrong and by the tests.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({
    stroke: 'Acute ischemic stroke', hypogly: 'Low blood sugar (hypoglycemia)', bmening: 'Bacterial meningitis', flu: 'Influenza', dementia: 'Dementia', strep: 'Strep throat (group A)',
    viralthroat: 'Viral sore throat', mono: 'Infectious mononucleosis', quinsy: 'Peritonsillar abscess', hivacute: 'Acute HIV infection', cmv: 'Cytomegalovirus infection', leukemia: 'Acute leukemia',
    lyme: 'Lyme disease', tinea: 'Ringworm (tinea)', bite: 'Insect bite reaction', cellulitis: 'Cellulitis', contact: 'Contact dermatitis', zoster: 'Shingles (herpes zoster)',
    hsv: 'Herpes simplex', impetigo: 'Impetigo', pleurisy: 'Pleurisy', urosepsis: 'Sepsis from a urinary infection', sdh: 'Subdural hematoma', meddelir: 'Confusion caused by a medicine',
    malaria: 'Malaria (falciparum)', dengue: 'Dengue fever', typhoid: 'Typhoid fever',
  });
  D.add({
    id: 'strep', kind: 'body', sys: 'germs', level: 1, complaint: 'throat', dx: 'strep', who: { age: [15, 24], sex: 'any' }, triage: 2,
    open: ['I swallowed a hedgehog. That is how it feels, anyway.', 'Yesterday at lunch I was fine. By supper I was not.'],
    v: { t: [38.5, 39.2], hr: [88, 98], rr: [14, 18] },
    ask: {
      onset: 'Yesterday afternoon, all at once. Lunch was fine.', course: 'Worse than yesterday.', where: 'In my throat, on both sides.', feel: 'Raw. Like swallowing a hairbrush.', spread: 'A little toward the ears when I swallow.', worse: 'Swallowing is the worst part. Cold juice helps for a minute.', bad: 'A seven when I swallow, a three when I do not.',
      fever: 'Yes. I shivered under three blankets last night.', weight: 'I am hungry, but everything has corners.', tired: 'Only since yesterday. Before that I was full of beans.', sleep: 'Badly. My throat woke me each time I swallowed.', sick: 'A little queasy. Nothing came up.', thirst: 'Small sips, but they go down.', head: 'A dull one since last night.',
      throat: 'Very sore, and swallowing hurts. My nose is clear and my voice is the same as ever.', swell: 'Two sore lumps under my jaw.', around: 'My roommate had a bad throat last week. We share a spoon drawer.', life: 'Classes, snacks, a room for two.',
    },
    exam: {
      look: 'Flushed and tired, but sits up and talks in a clear voice. Winces at each swallow. No drooling.', skin: 'Hot and dry. No rash.', mouth: { a: 'Opens wide. The uvula hangs in the middle, and neither side bulges.', pic: 'throat-exu' }, neck: 'Swollen, tender glands at the front, under the jaw. None at the back. The thyroid is not enlarged.',
    },
    test: { strep: { say: 'Positive.' }, cbc: { wbc: [12, 16], neut: [78, 86], lymph: [9, 13] }, crp: { crp: [40, 90], esr: [22, 40] } },
    key: ['ask:cough', 'ask:throat', 'ask:onset', 'exam:mouth', 'exam:neck', 'test:strep'], ok: ['test:mono', 'test:virus'], skip: {},
    dxs: [
      { id: 'viralthroat', yes: ['ask:throat'], no: ['ask:cough', 'exam:mouth', 'test:strep'], why: 'The most common sore throat of all, but it usually brings a cough, a runny nose or a hoarse voice.' },
      { id: 'mono', yes: ['exam:mouth', 'ask:around'], no: ['ask:onset', 'exam:neck', 'exam:organs'], why: 'Comes on slowly, with deep tiredness, glands at the back of the neck and often a large spleen.' },
      { id: 'quinsy', yes: ['ask:bad'], no: ['exam:mouth', 'exam:look'], why: 'One side bulges and pushes the uvula away, the mouth hardly opens and the voice sounds muffled.' },
      { id: 'flu', yes: ['ask:fever', 'ask:onset'], no: ['ask:cough', 'exam:neck'], why: 'Sudden too, but with a cough and aches all over, and without white patches on the tonsils.' },
    ], miss: ['quinsy'],
    sev: { q: 'One point each for fever, no cough, patches on the tonsils and tender glands in front. One more from 3 to 14, one less from 45. What is the McIsaac score?', of: [{ t: '4 points', ok: 1, why: 'All four signs, and nothing added or taken away at this age.' }, { t: '2 points', why: 'Count again: fever, no cough, patches, tender front glands.' }, { t: '5 points', why: 'The fifth point is only for those from 3 to 14 years old.' }] },
    next: { q: 'The rapid test is back. What now?', of: [{ t: 'Penicillin or amoxicillin by mouth for ten days, and something for the pain', ok: 1, why: 'Still the first choice. This germ has never learned to resist penicillin.' }, { t: 'Azithromycin, because it is a shorter course', why: 'That is for a true penicillin allergy. Resistance is well known.' }, { t: 'A throat culture first, then decide', why: 'A positive rapid test is enough. Even a negative one needs no routine culture in adults.' }, { t: 'Only tea and rest', why: 'Antibiotics shorten a proven strep throat, protect others and prevent complications.' }] },
    back: '{name} is back and still cannot eat toast. No cough, no runny nose, hot, with sore lumps under the jaw. There is a test for this that takes ten minutes.',
    best: ['Ask about a cough, a runny nose and the voice', 'Look at the tonsils and feel the front of the neck', 'Add up the score, then do a rapid test', 'Penicillin or amoxicillin'],
    learn: 'The score tells you whom to test, not whom to treat. With 0 or 1 point no test is needed. With 2 or 3, test and treat only if positive. Even with 4 points only about half have strep, so a rapid test is worth it. In adults a negative rapid test ends the search. In children it is usually backed up by a culture.',
    point: 'Sore throat with fever and no cough: score it, swab it, and only then treat it.',
    src: [{ t: 'Clinical Guidance for Group A Streptococcal Pharyngitis', by: 'CDC', y: 2025, u: 'https://cdc.gov/group-a-strep/hcp/clinical-guidance/strep-throat.html' }, { t: 'Common Questions About Streptococcal Pharyngitis', by: 'American Family Physician', y: 2016, u: 'https://www.aafp.org/pubs/afp/issues/2016/0701/p24.html' }, { t: 'Diagnosis and Treatment of Streptococcal Pharyngitis', by: 'American Family Physician', y: 2009, u: 'https://www.aafp.org/pubs/afp/issues/2009/0301/p383.html' }, { t: 'Streptococcal Pharyngitis: Rapid Evidence Review', by: 'American Family Physician', y: 2024, u: 'https://www.aafp.org/afp/2024/0400/streptococcal-pharyngitis' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: score, ten days of penicillin, no culture in adults. The 2025 IDSA update also starts with the score.' },
  });

  D.add({
    id: 'lyme', kind: 'body', sys: 'germs', level: 1, complaint: 'skin', dx: 'lyme', who: { age: [24, 62], sex: 'any' }, triage: 3,
    open: ['I am growing a red circle. I did not order one.', 'On Monday it was a coin. Now it is a saucer.'],
    v: { t: [36.6, 37.2] }, num: { days: [11, 17], cm: [9, 16] },
    ask: {
      onset: 'Four days ago. First a red spot, and every morning it is wider.', course: 'It keeps growing. The middle is getting paler.', where: 'On the back of my thigh. I needed a mirror.', feel: 'Hardly anything. A little warm.', worse: 'Itch cream did nothing at all.', bad: 'A one. It is more strange than sore.', skin: 'Only this one ring. It does not itch.',
      travel: 'I camped in the woods in Connecticut {days} days ago. Tall grass, short pants. I saw no tick, but I did not look very hard.', life: 'I work at a desk, and I hike whenever they let me out.',
    },
    exam: { look: 'Well, cheerful, and proud of the drawing of the ring from yesterday.', skin: { a: 'On the back of the right thigh, {cm} cm across, flat and a little warm. Not tender. No scales, no blisters. The rest of the skin is clear.', pic: 'skin-em' } },
    test: { lyme: { say: 'Negative for IgM and IgG antibodies.' }, crp: { crp: [4, 14], esr: [10, 24] } },
    key: ['ask:onset', 'ask:travel', 'ask:skin', 'exam:skin', 'exam:face', 'ask:beat'], ok: [], skip: { 'test:lyme': 'Too early: antibodies need weeks. A negative answer now means nothing, and it can talk you out of the right treatment.' },
    dxs: [
      { id: 'tinea', yes: ['exam:skin'], no: ['ask:skin', 'ask:onset'], why: 'A ring as well, but it itches, has a scaly edge and grows over weeks, not days.' },
      { id: 'bite', yes: ['ask:travel'], no: ['ask:onset', 'ask:skin'], why: 'A bite itches within a day or two and then shrinks. This one grows.' },
      { id: 'cellulitis', yes: ['exam:skin'], no: ['ask:bad', 'v'], why: 'Hot, tender and evenly red, often with a fever. It does not clear in the middle.' },
      { id: 'contact', yes: ['ask:travel'], no: ['ask:skin', 'exam:skin'], why: 'Poison ivy and its cousins itch badly and blister, often in streaks.' },
    ], miss: [],
    sev: { q: 'How far has it gone?', of: [{ t: 'Early and in one place', ok: 1, why: 'One ring, and no sign from the nerves, the heart or the joints.' }, { t: 'Early, but already spread', why: 'Then you would expect several rings, a drooping face or a slow, skipping heart.' }, { t: 'Late', why: 'Months later, usually a big swollen knee.' }] },
    next: { q: 'What do you do today?', of: [{ t: 'Doxycycline by mouth for ten days, without waiting for any test', ok: 1, why: 'The ring and the woods make the diagnosis. Amoxicillin or cefuroxime are the alternatives.' }, { t: 'Repeat the antibodies in four weeks, then decide', why: 'By then the germ may have reached the nerves, the heart or a joint.' }, { t: 'One single dose of doxycycline', why: 'That is for preventing the disease right after a risky tick bite, not for treating it.' }, { t: 'An antifungal cream', why: 'No scales, no itch, and far too fast for a fungus.' }] },
    back: '{name} is back. The cream changed nothing, and the ring is now as wide as a dinner plate. Ask once more where {name} was two weeks ago.',
    best: ['Ask about woods, grass and how fast it grows', 'Look at the whole skin for more rings', 'Check the face, and ask about the heartbeat', 'Treat on sight'],
    learn: 'The ring usually shows 3 to 32 days after the bite, before the blood has made antibodies. So a typical ring after time in tick country is treated on sight, and tests are kept for rings that look odd. Most patients never saw the tick. Ask about palpitations, fainting and a drooping face: an ECG is worth doing when there is a hint of the heart.',
    point: 'A growing ring after the woods: treat what you see, not the blood test.',
    src: [{ t: 'Clinical Treatment of Erythema Migrans Rash', by: 'CDC', u: 'https://www.cdc.gov/lyme/hcp/clinical-care/erythema-migrans-rash.html' }, { t: '2020 Guidelines for the Prevention, Diagnosis and Treatment of Lyme Disease', by: 'IDSA/AAN/ACR', y: 2020, u: 'https://academic.oup.com/cid/article/72/1/e1/5899116' }, { t: 'Lyme Disease', by: 'Merck Manual Professional', y: 2026, u: 'https://www.merckmanuals.com/professional/infectious-diseases/spirochetes/lyme-disease' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: 3 to 32 days, treat on sight, ten days of doxycycline, ECG only with symptoms. CDC page added.' },
  });

  D.add({
    id: 'zoster', kind: 'body', sys: 'skin', level: 1, complaint: 'skin', dx: 'zoster', who: { age: [56, 74], sex: 'any' }, triage: 2,
    open: ['My side is on fire, and now it has grown bubbles.', 'I thought I had pulled something reaching for the cookie jar.'],
    v: { t: [36.7, 37.3], hr: [70, 88] },
    ask: {
      onset: 'The burning came four days ago. The bubbles only came yesterday.', course: 'More bubbles since this morning.', where: 'The left side of my chest, from the back round to the front. Half a belt.', feel: 'Burning. And now and then a stab, like a needle.', spread: 'It stops in the middle, as if somebody drew a line there.', worse: 'My shirt touching it. Even a breeze.', bad: 'A six. An eight in bed.',
      tired: 'A bit washed out these days.', sleep: 'Only on the right side, and not for long.', chest: 'Only the skin there, on the left. Not deep inside.', skin: 'Yes, look. It burns more than it itches.', past: 'Chickenpox when I was small. Nothing serious since.', shots: 'The flu one, yes. There was another one after fifty, but I never went.', life: 'Garden, crosswords. On Sundays my daughter visits. She is expecting a baby.',
    },
    exam: { look: 'Well, but holds the shirt away from the left side.', skin: { a: 'On the left side of the chest, from the spine to the breastbone. Nothing anywhere else.', pic: 'skin-zos' }, touch: 'Even a light brush over the sore strip hurts. Everywhere else a light touch and a vibrating fork feel normal.', eyes: 'Clear and white. No spots on the lids, the forehead or the tip of the nose.' },
    test: { crp: { crp: [4, 14], esr: [8, 20] } },
    key: ['ask:onset', 'ask:where', 'ask:feel', 'exam:skin', 'exam:eyes', 'ask:life|ask:around'], ok: [], skip: {},
    now: { good: ['pain'], bad: {} },
    dxs: [
      { id: 'hsv', yes: ['exam:skin'], no: ['ask:where', 'ask:again'], why: 'The same kind of blisters, but in one small patch that comes back again and again, not along a nerve.' },
      { id: 'contact', yes: ['exam:skin'], no: ['ask:onset', 'ask:feel'], why: 'It itches from the start and follows whatever touched the skin. Pain days ahead is not its way.' },
      { id: 'impetigo', yes: ['ask:course'], no: ['ask:feel', 'exam:skin'], why: 'Honey-colored crusts, mostly on the face, and hardly any pain.' },
      { id: 'pleurisy', yes: ['ask:where', 'ask:onset'], no: ['ask:chest', 'exam:lungs', 'exam:skin'], why: 'Before the blisters come, the pain fools people into looking for lungs, heart or gallstones. Now the skin tells.' },
    ], miss: [],
    sev: { q: 'Is it one of the dangerous kinds?', of: [{ t: 'No: one strip on the chest, and healthy defenses', ok: 1, why: 'Tablets at home are enough.' }, { t: 'Yes: the eye is in danger', why: 'That is the branch to the forehead and eye. Spots on the tip of the nose are the warning.' }, { t: 'Yes: it has spread over the body', why: 'Then there would be spots far away from this strip.' }] },
    next: { q: 'What helps {name} most?', of: [{ t: 'Valacyclovir or famciclovir by mouth today, and good pain relief', ok: 1, why: 'It works best within 72 hours of the first spots, and the first spots came yesterday.' }, { t: 'A swab, and wait for the result', why: 'The picture is clear, and the best days for treatment would pass.' }, { t: 'An antibiotic', why: 'This is a virus. Antibiotics are only for blisters that get infected by bacteria.' }, { t: 'Acyclovir through a vein in the hospital', why: 'That is for patients with very weak defenses or widespread disease.' }] },
    back: '{name} is back with more blisters and less sleep. The strip runs from the spine to the breastbone and stops exactly in the middle. What runs along a rib like that?',
    best: ['Ask about pain before the rash', 'Look where it stops', 'Check the forehead, the nose and the eyes', 'Antiviral tablets within 72 hours, and pain relief'],
    learn: 'Chickenpox never quite leaves. It sleeps in the nerves and wakes up in one strip, with pain first. Until every blister has a crust, the fluid can give others chickenpox: cover it, and stay away from pregnant women who never had chickenpox or the vaccine, tiny babies and people with weak defenses. Pain that lasts longer than three months is the most common complication. The vaccine is recommended from 50 on, also after shingles.',
    point: 'Pain first, then blisters in half a belt: antivirals within three days.',
    src: [{ t: 'Herpes Zoster and Postherpetic Neuralgia: Prevention and Management', by: 'American Family Physician', y: 2017, u: 'https://www.aafp.org/pubs/afp/issues/2017/1115/p656.html' }, { t: 'Clinical Features of Shingles (Herpes Zoster)', by: 'CDC', y: 2024, u: 'https://www.cdc.gov/shingles/hcp/clinical-signs/index.html' }, { t: 'Herpes Zoster', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/professional/infectious-diseases/herpesviruses/herpes-zoster' }, { t: 'Cause and Transmission of Shingles', by: 'CDC', u: 'https://www.cdc.gov/shingles/about/transmission.html' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: 72 hours, first choice tablets, contagion until crusted, pain beyond three months, vaccine from 50. Source added.' },
  });

  D.add({
    id: 'mono', kind: 'body', sys: 'germs', level: 2, complaint: 'throat', dx: 'mono', who: { age: [16, 24], sex: 'any' }, triage: 2,
    open: ['My throat hurts, and I could sleep inside a shoe.', 'A clinic said strep and gave me pills. I wanted to ask you first.'],
    v: { t: [37.9, 38.6], hr: [82, 96] },
    ask: {
      onset: 'About ten days ago. First I was tired, then the throat came, slowly.', course: 'Worse all week. Now it just sits there.', where: 'My throat, and my neck, all the way to the back.', feel: 'Swollen. Like breathing around two plums.', spread: 'Down both sides of my neck.', worse: 'Swallowing. Cold things help.', bad: 'A six.', fever: 'Every evening. I sweat through my pajamas.', weight: 'I get full after three bites.', tired: 'So tired. I fell asleep while eating soup.', sleep: 'Twelve hours, and I wake up tired.', sick: 'A little queasy. No vomiting.', head: 'A dull one, most days.',
      throat: 'Very sore for a week now. My nose is a bit blocked.', swell: 'Lumps in my neck, and puffy eyes in the morning.', meds: 'None yet. The clinic gave me amoxicillin. It is still in my bag.', around: 'My sweetheart was sleepy like this about five weeks ago.', cycle: 'A new sweetheart since this fall. We share milkshakes. And no, not pregnant.', life: 'School, and soccer. There is a match on Saturday, and I am the goalkeeper.',
    },
    exam: {
      look: 'Tired and pale, with puffy upper eyelids. Breathes quietly and swallows its own spit.', skin: 'Warm. No rash, no bruises.', eyes: 'The whites are clear. The upper lids are puffy. The pupils are equal and react to light.', mouth: { a: 'The tonsils nearly touch. The uvula is in the middle. A few tiny red dots on the roof of the mouth.', pic: 'throat-exu' }, neck: 'Many swollen glands on both sides, most of them behind, along the back of the neck. Some in the armpits too. The thyroid is not enlarged.',
      belly: 'Soft. A little full and tender under the left ribs.', organs: 'On a deep breath in, the tip of the spleen touches your finger. The liver edge is a little tender.',
    },
    test: { mono: { say: 'Heterophile antibody test positive.' }, cbc: { wbc: [12, 17], neut: [25, 32], lymph: [56, 64], plt: [155, 205] }, smear: { say: 'Under the microscope.', pic: 'smear-atyp' }, lft: { alt: [90, 220], ast: [75, 180], alp: [100, 160], bili: [0.6, 1], alb: [3.8, 4.4] }, hemo: { ldh: [260, 420] }, crp: { crp: [10, 30], esr: [24, 45] }, usb: { say: 'The spleen is enlarged and smooth. The liver is a little large. No free fluid.' }, ctb: { say: 'The spleen is enlarged and smooth, without a tear. No free fluid.' } },
    key: ['ask:onset', 'ask:tired', 'ask:meds', 'ask:life', 'exam:neck', 'exam:organs', 'test:mono', 'test:cbc|test:smear'], ok: ['test:strep', 'test:cbc', 'test:smear', 'test:lft', 'test:hiv'], skip: {},
    dxs: [
      { id: 'strep', yes: ['exam:mouth', 'ask:fever'], no: ['ask:onset', 'test:strep', 'exam:neck', 'exam:organs'], why: 'The same white patches, but it strikes overnight, and its glands are at the front.' },
      { id: 'hivacute', yes: ['ask:cycle', 'exam:neck'], no: ['test:hiv', 'test:mono'], why: 'Can look exactly like this in the first weeks after infection. A new partner is reason enough to test.' },
      { id: 'cmv', yes: ['test:smear', 'exam:organs'], no: ['test:mono', 'exam:mouth'], why: 'A close cousin with the same odd lymphocytes, but the throat is usually calm and this antibody test negative.' },
      { id: 'quinsy', yes: ['ask:throat'], no: ['exam:mouth'], why: 'One side bulges and pushes the uvula away.' },
      { id: 'leukemia', yes: ['ask:tired', 'exam:organs'], no: ['test:smear', 'exam:skin'], why: 'Worth a thought with tiredness, glands and a spleen. The smear and the healthy red cells and platelets speak against it.' },
    ], miss: ['strep', 'hivacute'],
    sev: { q: 'Which finding decides what {name} may do on Saturday?', of: [{ t: 'The large spleen', ok: 1, why: 'It is soft and swollen and can tear, mostly in the first three weeks, even without a blow.' }, { t: 'The liver values', why: 'They are up in most patients and settle by themselves.' }, { t: 'The white patches', why: 'Sore, but harmless as long as the airway is open.' }] },
    next: { q: 'What do you tell the goalkeeper?', of: [{ t: 'Rest, fluids and pain relief. No amoxicillin, and no sport for at least three weeks', ok: 1, why: 'And contact sport only after full recovery. Sudden pain under the left ribs or a faint: come at once.' }, { t: 'Take the amoxicillin, just in case', why: 'It does nothing against this virus, and it often brings a rash all over.' }, { t: 'A steroid for everyone with mono', why: 'Only when the airway is getting tight or the disease is severe.' }, { t: 'Play, if there is no fever on Saturday', why: 'The spleen stays large longer than the fever lasts.' }] },
    back: '{name} is back, sleepier than ever, and now with a rash all over from the pills. Feel the back of the neck, and under the left ribs.',
    best: ['Ask how slowly it came, and how tired', 'Feel the back of the neck and the spleen', 'Rapid strep and heterophile test', 'No amoxicillin, no sport'],
    learn: 'Glands at the back of the neck, deep tiredness and a slow start speak for mono. More than 10 percent atypical lymphocytes make it likely. The quick antibody test can be negative in the first week, so repeat it or look for antibodies against the virus itself if you still believe in it. Amoxicillin brings a rash in many of these patients.',
    point: 'White tonsils and a tired teenager: feel the spleen before you reach for amoxicillin.',
    src: [{ t: 'Infectious Mononucleosis: Rapid Evidence Review', by: 'American Family Physician', y: 2023, u: 'https://www.aafp.org/pubs/afp/issues/2023/0100/infectious-mononucleosis.html' }, { t: 'About Infectious Mononucleosis (Mono)', by: 'CDC', y: 2024, u: 'https://www.cdc.gov/epstein-barr/about/mononucleosis.html' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: spleen, three weeks, 10 percent, early false negatives, rash. Changed: platelets now normal, as the text on leukemia says.' },
  });

  D.add({
    id: 'urosepsis', kind: 'body', sys: 'germs', level: 3, complaint: 'nerves', dx: 'urosepsis', who: { age: [76, 89], sex: 'any' }, triage: 1,
    open: ['Is it Tuesday? The curtains are being rude to me.', 'My daughter says I am not myself. I asked her who else I would be.'],
    v: { t: [36, 36.5], hr: [104, 116], bp: [[90, 98], [50, 57]], rr: [23, 26], sat: [95, 97] },
    ask: {
      onset: 'The daughter answers: "Since last evening. Two days ago we did the crossword, and I lost."', course: 'The daughter: "It comes and goes. The night was the worst."', where: 'Where is what? Where are we?', feel: 'Like a radio between two stations.', worse: 'The daughter: "Nothing helps. In the evening it gets worse."', bad: 'Seven. Or Thursday.', again: 'The daughter: "Never. The mind is sharper than mine."',
      fever: 'The daughter: "I measured, no fever. But there was a lot of shivering this morning."', weight: 'The daughter: "Not one bite since yesterday."', tired: 'I could close my eyes right here.', sleep: 'The daughter: "Up all night, talking to the lamp."', faint: 'The daughter: "No fall, no bump on the head, no faint."', wee: 'The daughter: "All weekend back and forth to the bathroom, and it burned. Today hardly a drop."', thirst: 'The daughter: "Half a cup of tea since yesterday."', weak: 'The daughter: "Wobbly all over. Not one side more than the other."', dizzy: 'My legs are made of pudding.', joints: 'My back is sore, here on the right.',
      past: 'The daughter: "High blood pressure. That is all."', meds: 'The daughter: "Lisinopril, for years. Nothing new, no sleeping pills."', life: 'The daughter: "Lives alone, cooks, pays the bills, and cheats at cards."', family: 'The daughter: "Nothing I know of."',
    },
    exam: {
      look: 'Drowsy and pale, with dry lips. Picks at the blanket and mumbles.', alert: 'Opens the eyes when you speak. Knows the name, but not the place or the date. Loses the thread after half a sentence.', skin: { a: 'Pale and dry. No rash, no sores.', nopic: 1 }, hands: 'Cool. The nail beds need four seconds to pink up.', mouth: { a: 'The tongue is dry. The throat is clean.', nopic: 1 }, jvp: 'Flat, even when lying down.', heart: { a: 'Two sounds a beat.', snd: 'heart-fast' },
      belly: 'Soft. A little tender low in the middle. The bladder is not full.', flank: 'A tap on the right side makes {name} wince and pull away. The left side does not hurt.', pulses: 'Fast and thin, equal in all four paws.', face: 'The face moves evenly, the eyes follow a finger. The words are clear, only their order is not.', power: 'The same on both sides, a little weak all over.', touch: 'Pulls away from a light pinch in all four paws. Cannot keep still for the rest.', gait: 'Too weak to stand alone. Does not lean to one side.', stand: 'Falls further on sitting up. Lie down again.',
    },
    test: {
      dip: { say: 'Nitrite positive, leukocyte esterase three plus, blood one plus, protein trace. No glucose, no ketones.' }, ucult: { say: 'Under the microscope. The culture needs a day.', pic: 'urine-wbc' }, cbc: { wbc: [16, 22], neut: [86, 92], lymph: [3, 7], plt: [135, 180] }, ddimer: { ddimer: [900, 2400] }, iron: { fer: [330, 640], iron: [26, 28], tibc: [212, 218], tsat: [12, 13] }, crp: { crp: [160, 280], esr: [50, 85] }, gas: { ph: [7.37, 7.4], pco2: [29, 31], po2: [76, 86], ghco3: [17, 18], lac: [3, 3.8] },
      bmp: { na: [137, 139], k: [4.4, 4.9], cl: [103, 105], hco3: [17, 18], bun: [40, 55], cr: [1.8, 2.3], glu: [130, 165] }, sugar: { glu: [130, 165] }, cult: { say: 'Two sets are in the incubator. Nothing has grown yet.' }, coag: { inr: [1.1, 1.3] }, trop: { trop: [16, 34] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, osm: { posm: [296, 302], uosm: [500, 680], una: [8, 16] },
      usb: { say: 'Both kidneys drain freely, the right one is a little swollen. The bladder is nearly empty. No stones seen.' }, ctb: { say: 'The right kidney is swollen, with streaks in the fat around it. No stone, no blockage, no abscess.' }, a1c: { a1c: [5.2, 5.6] },
    },
    key: ['ask:onset', 'ask:wee', 'ask:meds', 'exam:alert', 'exam:flank', 'test:dip', 'test:gas', 'test:cult'], ok: ['test:sugar', 'test:cbc', 'test:bmp', 'test:ucult', 'test:lft', 'test:coag', 'test:crp', 'test:usb', 'test:ctb', 'test:cxr', 'test:ecg', 'test:cth', 'test:trop'], skip: {},
    now: { good: ['fluids', 'antibiotic'], bad: { bpdown: 'The pressure is already too low for the brain and the kidneys.', diuretic: 'Little urine here means too little fluid, not too much.' } },
    late: { at: 60, say: 'An hour without fluids and antibiotics. {name} hardly answers now.', v: { t: [35.6, 36], hr: [120, 132], bp: [[72, 82], [38, 46]], rr: [28, 32], sat: [91, 94] } },
    dxs: [
      { id: 'stroke', yes: ['ask:onset', 'exam:alert'], no: ['exam:face', 'exam:power'], why: 'Usually one side: a face, an arm, the speech. Drowsy and scattered with a low pressure points away from the brain.' },
      { id: 'sdh', yes: ['exam:alert'], no: ['ask:faint', 'test:cth'], why: 'Common at this age, even after a small bump. A head CT is fair if you are not sure.' },
      { id: 'bmening', yes: ['exam:alert', 'ask:fever'], no: ['exam:stiff', 'ask:head', 'test:dip'], why: 'Always a thought with confusion and infection. The neck bends easily, and another source is found.' },
      { id: 'hypogly', yes: ['exam:look'], no: ['test:sugar'], why: 'Two minutes and one drop of blood. Rule it out in everyone who is confused.' },
      { id: 'meddelir', yes: ['ask:course'], no: ['ask:meds', 'v'], why: 'Sleeping pills, bladder pills and strong painkillers do this. Nothing new was taken.' },
      { id: 'dementia', yes: ['exam:alert'], no: ['ask:onset', 'ask:again'], why: 'It takes months to years. A mind that did the crossword two days ago does not have it overnight.' },
    ], miss: ['stroke', 'hypogly', 'bmening'],
    sev: { q: 'How serious is this infection?', of: [{ t: 'Sepsis: the brain, the kidneys and the circulation are failing because of it', ok: 1, why: 'Confused, a creatinine twice as high, a high lactate, a low pressure.' }, { t: 'A simple bladder infection', why: 'A bladder infection alone does not lower the pressure or cloud the mind like this.' }, { t: 'Septic shock already', ok: 0.5, why: 'Very close. Shock means that even after enough fluid it takes a vasopressor to hold the pressure, with a lactate above 2.' }] },
    next: { q: 'And the next hours?', of: [{ t: 'Hospital: antibiotics through a vein, more fluids, lactate again, pause the lisinopril, and make sure nothing blocks the kidney', ok: 1, why: 'A blocked and infected kidney must be drained at once. If the pressure stays low, norepinephrine comes next.' }, { t: 'Antibiotic tablets, and home with the daughter', why: 'Failing organs do not belong at home.' }, { t: 'Wait for the urine culture', why: 'It takes a day. Take the cultures, start broadly and narrow it down tomorrow.' }, { t: 'Something to calm {name} down, and sleep', why: 'A sedative hides the best alarm you have.' }] },
    back: '{name} is back, harder to wake, with cold paws. No fever still. Tap over both kidneys, and read the lactate.',
    best: ['Fingerstick and vital signs at once', 'Ask someone who knows {name}: since when?', 'Look for one-sided signs, a stiff neck, new medicines', 'Tap the kidneys, dip the urine, measure the lactate', 'Cultures, antibiotics, fluids'],
    learn: 'In old age sepsis often comes without a fever. Confusion, weakness or fast breathing may be all there is. But beware of the opposite mistake: many healthy old people carry bacteria in the urine. Bacteria alone never explain confusion. Here the shivering, the burning, the sore flank, the low pressure and the lactate do. When sepsis is likely, as here, or with any shock, antibiotics belong within the first hour. If it is only possible and there is no shock, look quickly for other causes first, and start within three hours if the worry stays.',
    point: 'New confusion in an old patient is an emergency sign, even with a normal temperature.',
    src: [{ t: 'Sepsis: Diagnosis and Management', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/pubs/afp/issues/2020/0401/p409.html' }, { t: 'International Guidelines for Management of Sepsis and Septic Shock 2026', by: 'Surviving Sepsis Campaign', y: 2026, u: 'https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026' }, { t: 'Acute Pyelonephritis in Adults: Rapid Evidence Review', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/afp/2020/0801/p173' }, { t: 'Asymptomatic Bacteriuria', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/afp/2020/0715/p99' }],
    checked: { y: 2026, by: 2, note: 'Changed: antibiotic timing to the 2026 sepsis guideline, blood cultures no longer positive within an hour, iron numbers agree.' },
  });

  D.add({
    id: 'malaria', kind: 'body', sys: 'germs', level: 4, complaint: 'fever', dx: 'malaria', who: { age: [22, 56], sex: 'any' }, triage: 2,
    open: ['It is only the flu. Half my office has it.', 'I would have stayed in bed, but the bed is soaking wet.'],
    v: { t: [39.2, 40], hr: [104, 116], bp: [[104, 116], [62, 72]], rr: [17, 20], sat: [96, 98] }, num: { back: [10, 16], par: [1.2, 2.6, 1] },
    ask: {
      onset: 'Three days ago, at work. I started to shiver in a warm room.', course: 'In between I feel almost well. Then it comes back.', where: 'All over. Even my hair hurts.', feel: 'Like the worst flu of my life.', spread: 'It is everywhere already.', worse: 'Acetaminophen helps for a few hours.', bad: 'A seven when it comes.', fever: 'It comes in waves. First I shake, then I burn, then I am soaked.', weight: 'No appetite for three days.', tired: 'Flat as a rug.', sleep: 'In pieces, between the shivers.',
      cough: 'A small dry one.', beat: 'It pounds when the fever is up.', sick: 'Queasy. I threw up once yesterday. Today I keep water and toast down.', stool: 'A bit loose. No blood.', wee: 'Darker than usual, but plenty.', thirst: 'A lot. I carry a bottle around.', head: 'Pounding, behind the forehead.', dizzy: 'A little, when I stand up fast.', joints: 'My back and all my muscles ache. Nothing is swollen.',
      meds: 'Only acetaminophen now. I had pills for my trip, but I stopped them the day I came home. I felt fine!', travel: 'I visited my grandmother in Ghana for three weeks. I came home {back} days ago. The mosquitoes loved me.', around: 'Half my office has the flu. We share one coffee pot.', life: 'An office with bad air and good cookies.', shots: 'Yes, and before the trip yellow fever and typhoid too.',
    },
    exam: {
      look: 'Flushed and sweating, holds the head, answers every question properly.', skin: 'Hot and wet. No rash, no bruises.', heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, belly: 'Soft. A little sore under the left ribs.', organs: 'On a deep breath in, the tip of the spleen touches your finger. The liver cannot be felt.', pulses: 'Fast, equal in all four paws.',
    },
    test: {
      malaria: { say: 'Rapid antigen test: the falciparum line shows. On the thin film about {par} of 100 red cells are affected.', pic: 'smear-malaria' }, smear: { say: 'Under the microscope.', pic: 'smear-malaria' }, cbc: { wbc: [4.2, 6], neut: [60, 68], lymph: [21, 28], hb: [11.4, 12.8], plt: [62, 105] }, lft: { alt: [44, 72], ast: [48, 80], bili: [1.5, 1.6], dbili: [0.3, 0.3], alb: [3.5, 3.9] }, hemo: { ldh: [320, 480], hapto: [15, 38], ibili: [1.2, 1.3], retic: [1, 1.5] }, ddimer: { ddimer: [900, 2400] }, iron: { fer: [420, 880], iron: [33, 35], tibc: [218, 222], tsat: [15, 16] }, crp: { crp: [90, 170], esr: [28, 50] },
      bmp: { na: [131, 135], cl: [98, 100], hco3: [22, 23], bun: [16, 20], glu: [86, 112] }, sugar: { glu: [86, 112] }, gas: { ph: [7.42, 7.45], pco2: [33, 35], ghco3: [22, 23], lac: [1.3, 1.8] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, dip: { say: 'Protein trace, urobilinogen one plus. No blood, glucose, ketones, nitrite or leukocyte esterase.' }, usb: { say: 'The spleen is a little enlarged. Everything else looks normal. No free fluid.' }, ctb: { say: 'The spleen is a little enlarged. Nothing else.' },
    },
    key: ['ask:travel', 'ask:fever', 'ask:meds', 'exam:alert', 'exam:organs', 'test:malaria', 'test:cbc', 'test:bmp|test:gas|test:sugar'], ok: ['test:smear', 'test:virus', 'test:lft', 'test:cult', 'test:bmp', 'test:sugar', 'test:gas', 'test:dip', 'test:hiv', 'test:hemo', 'test:cxr'], skip: {},
    dxs: [
      { id: 'flu', yes: ['ask:around', 'ask:joints'], no: ['test:virus', 'test:cbc', 'exam:organs'], why: 'The office makes it tempting. But flu does not come in waves, and it does not enlarge the spleen.' },
      { id: 'dengue', yes: ['ask:travel', 'ask:head', 'test:cbc'], no: ['test:malaria', 'exam:organs'], why: 'Mosquitoes, aches and low platelets too, so it deserves a test of its own after such a trip. Here the smear has found the answer.' },
      { id: 'typhoid', yes: ['ask:travel', 'ask:stool'], no: ['ask:fever', 'test:cult'], why: 'A fever that climbs and stays, with a sore belly. Blood cultures look for it. The vaccine does not protect everyone.' },
      { id: 'bmening', yes: ['ask:head', 'ask:fever'], no: ['exam:stiff', 'exam:alert'], why: 'Fever and headache always deserve a look at the neck and the mind. Both are fine.' },
      { id: 'mono', yes: ['exam:organs', 'ask:tired'], no: ['exam:neck', 'exam:mouth', 'ask:onset'], why: 'A large spleen, yes, but no sore throat and no swollen glands.' },
    ], miss: ['typhoid', 'bmening'],
    sev: { q: 'Is it severe malaria?', of: [{ t: 'Not now, but it can become so within hours', ok: 1, why: 'Awake, able to drink, fewer than 5 of 100 red cells, and kidneys, sugar and lactate in order.' }, { t: 'Yes, because the fever is above 39 °C', why: 'The height of the fever is not one of the signs. The mind, the breathing, the kidneys, the blood and the count are.' }, { t: 'Yes, because the platelets are low', why: 'That is usual in malaria. It counts when there is abnormal bleeding.' }] },
    next: { q: 'What do you do with {name}?', of: [{ t: 'Into the hospital, and start tablets such as artemether with lumefantrine today', ok: 1, why: 'Falciparum is watched in the hospital, with a new count every day until it falls and the fever is gone.' }, { t: 'Artesunate through a vein', ok: 0.5, why: 'The right drug for severe malaria, or as soon as tablets do not stay down.' }, { t: 'Chloroquine, and home', why: 'The parasites of West Africa have long been resistant to it.' }, { t: 'Rest, tea and a flu medicine', why: 'Untreated falciparum malaria can kill within days.' }] },
    back: '{name} is back, shaking so hard that the chair walks. The flu test was negative. Nobody has asked yet where {name} spent the past two months.',
    best: ['Ask every fever about travel', 'Check the mind, the neck and the spleen', 'Malaria smear and rapid test today', 'Count, sugar, kidneys, lactate: severe or not?', 'Hospital and treatment the same day'],
    learn: 'Any fever within a year of a stay in a malaria area is malaria until tests say otherwise, even if pills were taken. Falciparum nearly always shows within three months. Low platelets, a normal white count and a slightly high bilirubin fit. One negative smear is not enough: repeat it every 12 to 24 hours, three in all. Pills for prevention must be continued after the trip for as long as prescribed.',
    point: 'Fever? Ask: where have you been?',
    src: [{ t: 'Post-Travel Evaluation of the Ill Traveler', by: 'CDC Yellow Book', u: 'https://cdc.gov/yellow-book/hcp/post-travel-evaluation/post-travel-evaluation-of-the-ill-traveler.html' }, { t: 'Evaluation and Diagnosis of Malaria', by: 'CDC', y: 2026, u: 'https://www.cdc.gov/malaria/hcp/clinical-guidance/evaluation-and-diagnosis.html' }, { t: 'Algorithm for Malaria Diagnosis and Treatment in the United States', by: 'CDC', y: 2026, u: 'https://www.cdc.gov/malaria/hcp/clinical-guidance/appendix-b-algorithm.html' }, { t: 'Malaria', by: 'MSD Manual Professional', y: 2026, u: 'https://msdmanuals.com/professional/infectious-diseases/extraintestinal-protozoa/malaria' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: a year, three months, three smears, 5 percent, admission, tablets. Bilirubin and iron numbers now agree. Source added.' },
  });
});
