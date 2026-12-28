// Dr. Hanan's office: cases, water. The shape is told in doc.js; every case is checked by D.wrong and by the tests.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({
    pneumonia: 'Community-acquired pneumonia', stroke: 'Acute ischemic stroke', appx: 'Acute appendicitis', chole: 'Acute cholecystitis', kstone: 'Kidney stone (renal colic)', pyelo: 'Acute pyelonephritis (kidney infection)',
    pancr: 'Acute pancreatitis', ectopic: 'Ectopic pregnancy', dka: 'Diabetic ketoacidosis', gastroent: 'Stomach bug (gastroenteritis)', aaa: 'Ruptured abdominal aortic aneurysm', divertic: 'Diverticulitis',
    backstrain: 'Strained back muscle', cystitis: 'Bladder infection (cystitis)', obstpyelo: 'Infected and blocked kidney (stone with fever)', torsion: 'Ovarian torsion', ovcyst: 'Ruptured ovarian cyst', miscarry: 'Early pregnancy loss',
    pid: 'Pelvic inflammatory disease', addison: 'Adrenal crisis', hhs: 'Hyperosmolar hyperglycemic state', hypothy: 'Hypothyroidism', siadh: 'Low sodium from SIADH', dementia: 'Dementia',
    polydip: 'Drinking far too much water',
  });
  D.add({
    id: 'kstone', kind: 'body', sys: 'kidney', level: 1, complaint: 'belly', dx: 'kstone', who: { age: [28, 55], sex: 'any' }, triage: 2,
    open: ['I cannot sit. I cannot stand. I tried upside down, and that was worse.', 'It comes in waves, and I am a very bad surfer.'],
    v: { t: [36.4, 37], hr: [90, 99], bp: [[132, 146], [82, 92]], rr: [17, 20], sat: [97, 99] }, num: { hrs: [2, 4, 0], mm: [4, 5, 0] },
    ask: {
      onset: 'About {hrs} hours ago. From nothing to terrible in a few minutes.', course: 'It goes up and down. When it goes down, I think it is over. It is never over.', where: 'In my left side, at the back, below the ribs.', feel: 'It squeezes in waves. Between them it only aches.', spread: 'Down the side and around to the groin.', worse: 'Nothing helps. I have tried every position there is.', bad: 'A ten on top of the wave. A four in between.',
      weight: 'The same weight. Food is not welcome right now.', sick: 'I threw up when it was at its worst.', wee: 'It looks a bit pink, and I keep having to go.', thirst: 'Not much. I forget when I work.', life: 'I bake bread. Ten hours a day beside a hot oven.', family: 'My father kept a stone in a jam jar. He was proud of it.', joints: 'The joints are fine. The left side of my back is not.',
    },
    exam: {
      look: 'Walks up and down, sits, stands up again. Pale, with a sweaty forehead.', skin: { a: 'Damp with sweat. No rash, no blisters.', nopic: 1 }, belly: 'Soft everywhere, even in the middle of a wave. No sore spot, and nothing that throbs.', flank: 'A tap on the left, below the ribs, makes the patient jump. The right side is fine.', gait: 'Steady on all paws, and will not stop walking.',
    },
    test: {
      dip: { say: 'Blood three plus. No nitrite, leukocyte esterase, protein, glucose or ketones.' }, ucult: { say: 'Urine under the microscope. The culture stays empty.', pic: 'urine-rbc' }, cbc: { wbc: [8.5, 10.8] }, bmp: { bun: [12, 18], cr: [0.8, 1.1] },
      usb: { say: 'The inside of the left kidney is a little widened. No stone in view, but bowel gas hides the ureter. The aorta is not wide. Gallbladder and right kidney look normal.' },
      ctb: { say: 'No contrast: a stone of {mm} mm in the left ureter, just above the bladder. Above it all is slightly widened. Aorta and appendix look normal.' },
    },
    key: ['ask:onset|ask:feel', 'ask:spread', 'ask:wee', 'ask:fever', 'exam:look', 'exam:belly', 'test:dip', 'test:ctb|test:usb'], ok: ['test:bmp', 'test:cbc', 'test:preg', 'test:ucult'],
    now: { good: ['pain'], bad: { diuretic: 'It does not flush a stone out, and this patient has already been vomiting.' } },
    dxs: [
      { id: 'aaa', yes: ['ask:onset', 'ask:where'], no: ['exam:belly', 'test:ctb', 'v'], why: 'The dangerous double, above all in older patients. A tearing aorta can even put blood in the urine. Look at the aorta when you look for the stone.' },
      { id: 'obstpyelo', yes: ['exam:flank'], no: ['ask:fever', 'v', 'test:dip'], why: 'A stone with fever is an emergency, because pus is trapped under pressure. No fever here, and no white cells in the urine.' },
      { id: 'pyelo', yes: ['exam:flank', 'ask:sick'], no: ['ask:fever', 'test:dip', 'ask:onset'], why: 'It builds over a day with fever and chills, and the pain is steady.' },
      { id: 'divertic', yes: ['ask:where'], no: ['exam:belly', 'v'], why: 'It hurts low on the left in front, with a sore belly and often a fever. These patients like to keep still.' },
      { id: 'backstrain', yes: ['ask:where'], no: ['ask:worse', 'ask:wee'], why: 'A strained muscle hurts with movement and feels better at rest. It does not turn urine pink.' },
      { id: 'ectopic', yes: ['ask:onset'], no: ['test:preg'], why: 'Test first in anyone who could be pregnant. That also decides whether a CT is wise.' },
    ], miss: ['aaa', 'obstpyelo'],
    sev: { q: 'What kind of stone trouble is it?', of: [{ t: 'A small stone low down, no infection, the kidneys work', ok: 1, why: 'No fever, no white cells in the urine, a normal creatinine, and at 5 mm or less it is likely to pass by itself.' }, { t: 'A blocked and infected kidney', why: 'That would come with a fever and white cells in the urine, and would need drainage at once.' }, { t: 'A stone too large to pass', why: 'Much larger stones rarely make it. This one is small, and already near the bladder.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'An anti-inflammatory pain medicine, home once pain and vomiting settle, and back at once with a fever', ok: 1, why: 'First choice for pain when kidneys and stomach allow it. An alpha blocker can be considered for a stone low in the ureter.' },
      { t: 'A drain into the kidney tonight', ok: 0, why: 'For infection above a stone, a single or failing kidney, or pain that nothing controls.' },
      { t: 'An antispasmodic and as much water as possible, to flush it out', ok: 0, why: 'Neither moves the stone. Good drinking habits help later, to prevent the next one.' },
      { t: 'Two weeks of antibiotics', ok: 0, why: 'There is no infection to treat.' }] },
    back: '{name} is back, still walking in circles around the waiting room. Watch the patient, then feel the belly. Strange, how soft it is. And what color was the urine?',
    best: ['Look: a patient who cannot keep still', 'A soft belly, a sore flank, blood in the urine', 'No fever: ask, and measure', 'Pain relief first, then a low-dose CT without contrast', 'Home with a clear warning about fever'],
    learn: 'A patient with an inflamed belly lies still. A patient with a stone cannot. Blood in the urine is common, but its absence does not rule a stone out. Low-dose CT without contrast is the usual test, ultrasound in pregnancy. The question that matters most is fever: infection above a blocked ureter must be drained without delay.',
    point: 'Stone patients pace. A stone with fever is an emergency.',
    src: [{ t: 'Renal and ureteric stones: assessment and management (NG118), recommendations', by: 'NICE', u: 'https://www.nice.org.uk/guidance/ng118/chapter/Recommendations' }, { t: 'Urinary Calculi', by: 'MSD Manual Professional', y: 2025, u: 'https://www.msdmanuals.com/professional/genitourinary-disorders/urinary-calculi/urinary-calculi' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: medicine for pain, low-dose CT, small stones pass, water does not flush them, blood in urine with a torn aorta.' },
  });

  // ---------- level 2 ----------

  D.add({
    id: 'pyelo', kind: 'body', sys: 'kidney', level: 2, complaint: 'belly', dx: 'pyelo', who: { age: [20, 44], sex: 'any' }, triage: 2,
    open: ['My side hurts, and I shivered so hard last night that the bed walked.', 'Nothing stays down. Even the tea came back to say hello.'],
    v: { t: [38.8, 39.5], hr: [104, 114], bp: [[108, 120], [64, 74]], rr: [17, 20], sat: [97, 99] }, num: { hrs: [16, 24, 0] },
    ask: {
      onset: 'About {hrs} hours ago, over one evening. First the shivers, then the ache.', course: 'Worse since this morning.', where: 'On the right, more at the back, under the ribs.', feel: 'A steady, deep ache. No waves.', spread: 'A little around to the front.', worse: 'Bumps and taps. Keeping still does not make it go away.', bad: 'A six.',
      fever: 'Oh yes. Hot, then freezing, with my teeth clattering.', weight: 'Same weight, but no appetite at all.', tired: 'Completely flat since yesterday.', sleep: 'In bits, between the shivers.', sick: 'I threw up three times. Nothing stays down.', wee: 'It burned a few days ago, and I had to go all the time. I drank tea and hoped.', thirst: 'I try. It comes back up.', head: 'A dull one, since the fever.', again: 'Not like this. Never with a fever.', past: 'A bladder infection, twice I think. No stones.', joints: 'Everything aches a bit. The right side of my back most.', dizzy: 'A little, when I get up fast.',
    },
    exam: {
      look: 'Flushed, shivering under a blanket, but talks in whole sentences.', skin: { a: 'Hot and a bit damp. No rash.', nopic: 1 }, mouth: { a: 'Dry lips and a dry tongue. The tonsils are small.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, belly: 'Soft. A little sore above the bladder and deep on the right side. The muscles do not tighten.', flank: 'A light tap on the right makes the patient pull away. The left side is fine.', stand: 'The top number falls by 8 on standing, and the pulse goes up by 14.',
    },
    test: {
      ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, dip: { say: 'Leukocyte esterase three plus, nitrite positive, blood one plus, a trace of protein, some ketones. No glucose.' }, ucult: { say: 'Urine under the microscope. The culture is in the incubator.', pic: 'urine-wbc' }, cbc: { wbc: [14, 18.5], neut: [82, 90] }, crp: { crp: [90, 180], esr: [35, 60] }, bmp: { na: [136, 139], k: [3.7, 4.2], cl: [101, 103], hco3: [23, 24], bun: [15, 19], cr: [0.9, 1.1], glu: [100, 125] }, gas: { lac: [1.2, 1.8] }, cult: { say: 'No growth so far. The bottles stay in the incubator.' }, ketone: { ket: [0.5, 1.2] }, ddimer: { ddimer: [700, 1400] },
      usb: { say: 'The right kidney is a little larger than the left. Its inside is not widened. No stone and no pocket of pus. The gallbladder looks normal.' },
      ctb: { say: 'The right kidney is swollen, with wedge-shaped patches that take up less contrast. No stone, no widening, no pocket of pus. The appendix looks normal.' },
    },
    key: ['ask:fever', 'ask:wee', 'ask:sick', 'exam:flank', 'exam:belly', 'test:dip', 'test:ucult', 'test:bmp'], ok: ['test:cbc', 'test:preg', 'test:cult', 'test:gas', 'test:usb', 'test:crp', 'test:lft'], skip: { 'test:ctb': 'Not needed at the start of a plain kidney infection. It is for suspected blockage, sepsis, or no improvement after two to three days.' },
    now: { good: ['antibiotic', 'fluids', 'pain'], bad: {} },
    late: { stop: ['antibiotic'], at: 150, say: 'Without antibiotics the infection reached the blood, and the pressure began to fall.', v: { t: [39.2, 39.8], hr: [120, 130], bp: [[86, 95], [48, 56]], rr: [23, 26] } },
    dxs: [
      { id: 'obstpyelo', yes: ['ask:fever', 'exam:flank'], no: ['ask:feel', 'test:usb'], why: 'The one never to miss: the same fever, but the urine cannot drain. Waves of pain or a widened kidney would say so.' },
      { id: 'appx', yes: ['ask:sick', 'v'], no: ['exam:rebound', 'exam:flank', 'test:dip'], why: 'Also on the right with fever and vomiting, but it hurts low in front, and the belly muscles guard it.' },
      { id: 'chole', yes: ['ask:where', 'ask:fever'], no: ['exam:murphy', 'test:usb'], why: 'Close neighbors. A full breath without a catch and a normal gallbladder speak against it.' },
      { id: 'cystitis', yes: ['ask:wee', 'test:dip'], no: ['v', 'exam:flank'], why: 'It began there. Fever, vomiting and a sore flank say that the infection has climbed.' },
      { id: 'pneumonia', yes: ['ask:fever', 'ask:where'], no: ['ask:cough', 'exam:lungs', 'test:dip'], why: 'A low right lung can feel like the flank. No cough, clear lungs, and the urine tells the story.' },
    ], miss: ['obstpyelo'],
    sev: { q: 'How far has the infection gone?', of: [{ t: 'Into the kidney, with no organ failing', ok: 1, why: 'Beyond the bladder, so by the 2025 IDSA wording a complicated infection. But pressure, mind, lactate and creatinine are fine.' }, { t: 'Only the bladder', why: 'A bladder infection alone gives no high fever and no sore flank.' }, { t: 'Septic shock', why: 'The pressure holds and the lactate is normal. Keep watching, because that can change.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Hospital: antibiotics and fluids into the vein, then tablets chosen by the culture', ok: 1, why: 'Nothing stays down, so tablets would not either. About a week of treatment is enough when it goes well.' },
      { t: 'One dose by injection, some hours of fluids, and home if tablets stay down', ok: 0.5, why: 'Good for many patients. This one has not kept anything down yet, so it depends on those hours.' },
      { t: 'Nitrofurantoin tablets, and home', ok: 0, why: 'It works in the bladder, but hardly any of it reaches the kidney tissue.' },
      { t: 'Wait for the culture before any antibiotic', ok: 0, why: 'Take the culture first, but do not wait days for the answer.' }] },
    back: '{name} is back and hotter than before. Tap gently over both kidneys. And ask again about last week in the bathroom, before the fever.',
    best: ['Fever with shivers, and burning urine some days before', 'A sore flank with a soft belly', 'Dipstick, and a culture before the first dose', 'Kidney numbers, and a pregnancy test where it applies', 'Antibiotics and fluids into the vein, because nothing stays down'],
    learn: 'Flank pain and fever with white cells in the urine make the diagnosis. Up to one patient in five has no burning at all, so its absence proves nothing. Send a culture from everyone. Most are better within two or three days. If not, look for a stone, a blockage or an abscess. A blocked infected kidney needs a drain, and pregnancy means admission.',
    point: 'Fever, flank, white cells in the urine: culture, treat, and ask whether the urine can drain.',
    src: [{ t: 'Acute Pyelonephritis in Adults: Rapid Evidence Review', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/afp/2020/0801/p173' }, { t: 'Management of Complicated UTI: Guidelines From the IDSA', by: 'American Family Physician', y: 2026, u: 'https://www.aafp.org/afp/2026/1200/practice-guidelines-complicated-uti' }, { t: 'Acute Pyelonephritis', by: 'StatPearls', y: 2026, u: 'https://www.ncbi.nlm.nih.gov/books/NBK519537/' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: 2025 IDSA wording, about a week of treatment, one in five without burning, when to scan. No change.' },
  });

  D.add({
    id: 'dka', kind: 'body', sys: 'hormone', level: 3, complaint: 'belly', dx: 'dka', who: { age: [18, 30], sex: 'any' }, triage: 1,
    open: ['My tummy hurts and I keep throwing up. I think it was the pizza.', 'I am so tired that even my whiskers droop.'],
    v: { t: [36.2, 36.9], hr: [112, 124], bp: [[100, 110], [60, 68]], rr: [26, 30], sat: [98, 99] }, num: { wks: [2, 3, 0], lb: [9, 14, 0] },
    ask: {
      onset: 'The tummy, since last night. But I have not been right for {wks} weeks.', course: 'Worse. I feel like a wrung-out towel.', where: 'All over. In the middle, mostly.', feel: 'An ache, with cramps in between.', bad: 'A six.', worse: 'Nothing I eat or do makes a difference.',
      weight: 'My belt needs new holes. {lb} pounds gone, and I was eating for two until yesterday.', tired: 'Very. I fall asleep over my book.', sleep: 'I keep getting up for the bathroom. Three or four times a night.', breath: 'I am puffing, and I am only sitting here.', beat: 'It is thumping, yes.', sick: 'Five times since midnight.', stool: 'No diarrhea. Nothing at all today.', wee: 'All the time, and lots of it. I thought that was the lemonade.', thirst: 'I drink the tap dry, and I am still thirsty.', head: 'A bit of a dull one.', eyes: 'Things have been blurry since last week.', dizzy: 'When I stand up.', family: 'My aunt takes tablets for her thyroid.', throat: 'Not sore. Just dry, always dry.',
    },
    exam: {
      look: 'Thin and tired, with slightly sunken eyes. Breathes deep and fast, while only sitting there.', alert: 'Awake but slow. Every answer is right, after a pause.', skin: { a: 'Dry and cool. A pinched fold stays up for a moment. No rash.', nopic: 1 }, hands: 'Cool. The nail beds take three seconds to pink up.', mouth: { a: 'Very dry. The breath smells sweet, like fruit and nail polish remover.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, lungs: 'Deep, quick breaths. Air moves in and out on both sides.', belly: 'Soft. A little sore everywhere, with no one spot that is worse. The muscles do not tighten.', bowel: 'Quiet, with a gurgle now and then.', pulses: 'Present and equal, quick and a little thin.', stand: 'On standing the top number falls by 20 and the pulse climbs by 24. Dizzy.', gait: 'Steady, but slow, and wants to sit down again.',
    },
    test: {
      sugar: { glu: [420, 450] }, ketone: { ket: [4.8, 5.8] }, dip: { say: 'Glucose four plus, ketones three plus. No blood, nitrite or leukocyte esterase.' }, bmp: { na: [130, 132], k: [5.1, 5.6], cl: [94, 96], hco3: [10, 11], bun: [23, 29], cr: [1.4, 1.6], glu: [425, 455] }, gas: { ph: [7.22, 7.24], pco2: [24, 25], po2: [94, 100], ghco3: 10, lac: [1.8, 2.5] }, cbc: { wbc: [13, 17], neut: [75, 83], hb: [15, 16] }, lipase: { lipase: [160, 260] }, a1c: { a1c: [10.2, 12.4] }, osm: { posm: [294, 302], uosm: [500, 700] }, urate: { urate: [7.2, 8.6] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' },
      ctb: { say: 'Nothing abnormal in the belly or pelvis. The appendix and the pancreas look normal.' }, usb: { say: 'Liver, gallbladder, bile ducts, kidneys and pelvis look normal. No free fluid. The appendix is thin and flattens easily.' },
    },
    key: ['ask:thirst|ask:wee', 'ask:weight', 'exam:mouth', 'exam:look|exam:lungs|ask:breath', 'exam:belly', 'test:sugar', 'test:ketone|test:dip', 'test:bmp'], ok: ['test:gas', 'test:cbc', 'test:ecg', 'test:lipase', 'test:lft', 'test:preg', 'test:a1c', 'test:ucult'], skip: { 'test:ctb': 'A soft belly with this much acid gets treated first. Scan it only if the pain stays once the acid is gone.' },
    now: { good: ['fluids', 'monitor'], bad: { sugar: 'There is far too much of it in the blood already.', steroid: 'It pushes the sugar up further.' } },
    late: { stop: ['fluids'], at: 90, say: 'Without fluids the drying out and the acid got worse, and the answers came slower.', v: { hr: [128, 138], bp: [[86, 95], [50, 58]], rr: [30, 34] } },
    dxs: [
      { id: 'gastroent', yes: ['ask:sick'], no: ['ask:stool', 'ask:wee', 'exam:look'], why: 'Vomiting without diarrhea is a warning. A dried-out patient with a stomach bug hardly passes water. This one cannot stop.' },
      { id: 'appx', yes: ['ask:sick', 'test:cbc'], no: ['exam:belly', 'v', 'test:usb'], why: 'High white cells are common in this state even without infection. A soft belly with no sore spot speaks against it. Feel it again later.' },
      { id: 'pancr', yes: ['test:lipase', 'ask:sick'], no: ['test:ctb', 'exam:belly'], why: 'A lipase below three times the limit is often seen here without any trouble in the pancreas.' },
      { id: 'addison', yes: ['ask:weight', 'ask:tired', 'v'], no: ['test:sugar', 'exam:mouth'], why: 'Weight loss, vomiting and a low pressure fit well. But there the sugar tends to be low.' },
      { id: 'hhs', yes: ['ask:thirst', 'test:sugar'], no: ['test:ketone', 'test:gas'], why: 'Higher sugar, from about 600 up, much thicker blood, and hardly any ketones or acid.' },
    ], miss: ['appx'],
    sev: { q: 'How severe is it?', of: [{ t: 'Moderate', ok: 1, why: 'pH between 7.0 and 7.25, bicarbonate from 10 to below 15, and a patient who is awake, if slow.' }, { t: 'Mild', why: 'That means a pH above 7.25, a bicarbonate of 15 or more, and a clear head.' }, { t: 'Severe', why: 'That means a pH below 7.0, a bicarbonate below 10, or a patient who can hardly be woken.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Fluids into the vein, look at the potassium, then insulin into the vein. Add potassium as it falls, and sugar once the glucose nears 250', ok: 1, why: 'That order keeps the heart safe. Insulin runs until the ketones are gone, not only until the sugar looks nice.' },
      { t: 'Insulin at once, before the potassium is back', ok: 0, why: 'Insulin drives potassium into the cells. If it is below 3.5 to begin with, insulin has to wait, because the heart needs that potassium.' },
      { t: 'Bicarbonate, to fix the acid', ok: 0, why: 'Not routinely. It is considered only when the pH is below 7.0. Fluids and insulin remove the cause.' },
      { t: 'Metformin tablets, and a visit next week', ok: 0, why: 'This patient lacks insulin today. Without it this gets worse by the hour.' }] },
    back: '{name} is back, breathing even deeper and answering slowly. The belly is still soft. Lean in and smell the breath. Then ask how often the bathroom light was on last night.',
    best: ['Vomiting without diarrhea, and still so much urine', 'Deep, fast breathing with clear lungs, sweet breath', 'Fingerstick and ketones within minutes', 'Fluids first, potassium next, then insulin', 'Feel the belly again when the acid is gone'],
    learn: 'Three things make it: diabetes or a glucose of 200 or more, ketones of 3 or more, and acid (pH below 7.3 or bicarbonate below 18). The belly pain comes from the state itself in many patients, and fades with treatment. If it stays, look for another cause. Potassium in the blood looks normal or high while the body is short of it. Fever is not part of it and means: look for an infection.',
    point: 'Belly pain and vomiting in a young patient who breathes too deep: check a sugar and ketones.',
    src: [{ t: 'Hyperglycaemic crises in adults with diabetes: a consensus report', by: 'ADA, EASD and others, in Diabetologia', y: 2024, u: 'https://link.springer.com/10.1007/s00125-024-06183-8' }, { t: 'Hyperglycemic crises in adults: A look at the 2024 consensus report', by: 'Cleveland Clinic Journal of Medicine', y: 2025, u: 'https://www.ccjm.org/content/92/3/152' }, { t: 'Diabetic Ketoacidosis', by: 'MSD Manual Professional', y: 2025, u: 'https://www.msdmanuals.com/professional/endocrine-and-metabolic-disorders/diabetes-mellitus-and-hypoglycemia/diabetic-ketoacidosis-dka' }, { t: 'Adult Diabetic Ketoacidosis', by: 'StatPearls', u: 'https://www.ncbi.nlm.nih.gov/books/NBK560723/' }],
    checked: { y: 2026, by: 2, note: 'Changed: age now from 18, because children have other severity limits. Confirmed: 2024 criteria, potassium 3.5, bicarbonate.' },
  });

  D.add({
    id: 'lowsodium', kind: 'body', sys: 'hormone', level: 4, complaint: 'nerves', dx: 'siadh', who: { age: [62, 74], sex: 'any' }, triage: 1,
    open: ['My head is full of porridge. I put my glasses in the fridge.', 'And my tummy is off. It is that bug, half the street has it.'],
    v: { hr: [72, 84], bp: [[122, 134], [72, 80]], rr: [14, 18], sat: [95, 96] }, num: { wk: [2, 3], lb: [10, 15] },
    ask: {
      onset: 'I have been queasy for {wk} weeks. The porridge came... on Tuesday? Or was that last week?', course: 'It gets a bit foggier every day.', where: 'Everywhere above the collar.', feel: 'As if somebody turned the lights down.', bad: 'I forgot the question.', weight: 'Down {lb} pounds since the summer. I am not hungry.', tired: 'Yes. I fall asleep over the soup.', sleep: 'A lot, and at odd times.',
      sick: 'Queasy all day. I threw up once yesterday.', stool: 'Quite normal, now that you ask. The neighbors have it running.', wee: 'As usual. A bit darker, maybe.', thirst: 'I am not very thirsty. About six cups of tea and soup a day, like always.', head: 'A dull ache all over, not sudden.', weak: 'No numbness. My calves cramp.', dizzy: 'Unsteady. I tripped over the rug, but I did not hit my head.', faint: 'No, and no fits either.',
      cough: 'My old smoker\u2019s cough. It has changed since the summer, and once there was a pink streak.', breath: 'On the stairs, for years.', past: 'Bronchitis every winter. Otherwise nothing.', habits: 'A pack a day for forty-five years. No alcohol.', meds: 'None. I do not trust pills. No water pills either.', around: 'The whole street has a stomach bug.', life: 'I live alone. I left the stove on this morning. That is not like me.',
    },
    exam: {
      look: 'Thin and tired, with a cardigan buttoned one hole off. Slow to answer.', alert: 'Awake but slow. Knows the name and the place, but not the day. Loses the thread when counting backward.', skin: 'Warm. It springs back at once when pinched. No rash, no bruises.', hands: 'Warm, with yellow stains on two claws. The nail beds pink up within two seconds.', neck: 'One hard, painless gland above the right collarbone, the size of a hazelnut. The thyroid is not enlarged.',
      gait: 'Slow and a little unsteady, but not to one side.', face: 'The face moves evenly, the eyes follow a finger. The speech is slow but clear.',
    },
    test: {
      bmp: { na: [115, 118], cl: [81, 83], hco3: [23, 25], k: [3.8, 4.3], bun: [6, 8], cr: [0.7, 0.8], glu: [92, 108] }, osm: { posm: [239, 244], uosm: [430, 560], una: [56, 84] }, gas: { po2: [80, 85] }, urate: { urate: [1.8, 2.3] }, cort: { cort: [18, 23], acth: [20, 45] }, cxr: { say: 'Chest, from the front.', pic: 'cxr-wide' }, cta: { say: 'No clot. A lump beside the right main airway, and large lymph nodes in the middle of the chest.' },
    },
    key: ['ask:cough', 'ask:habits', 'ask:meds', 'ask:stool', 'exam:alert', 'exam:mouth|exam:skin|exam:jvp|exam:legs|exam:stand', 'test:bmp', 'test:osm'], ok: ['test:cxr', 'test:sugar', 'test:cth', 'test:cort', 'test:thy', 'test:cbc', 'test:lft', 'test:urate', 'test:cta', 'test:ecg', 'test:mrh', 'test:dip'], skip: { 'test:lp': 'No fever, a neck that bends, and the sodium explains the fog.' },
    now: { good: ['monitor'], bad: { fluids: 'Ordinary saline does not mend this kind of low sodium, because these kidneys hold on to the water. {name} is not dry.' } },
    dxs: [
      { id: 'gastroent', yes: ['ask:sick', 'ask:around'], no: ['ask:stool', 'exam:skin', 'test:osm'], why: 'The street has it, {name} does not: normal stools, moist mouth. Losing fluid would also make the urine sodium low.' },
      { id: 'dementia', yes: ['ask:life', 'exam:alert'], no: ['ask:onset', 'test:bmp'], why: 'Dementia takes years. A mind that fogs within days or weeks has a cause that you must find.' },
      { id: 'stroke', yes: ['exam:alert'], no: ['exam:face', 'exam:power', 'test:cth'], why: 'It strikes suddenly and usually on one side. Here face, strength and head CT are fine.' },
      { id: 'addison', yes: ['ask:sick', 'ask:weight', 'test:bmp'], no: ['test:cort', 'exam:stand', 'exam:skin'], why: 'It lowers sodium too, and must be excluded before you may say SIADH. Cortisol, potassium and pressure are normal.' },
      { id: 'hypothy', yes: ['ask:tired'], no: ['test:thy'], why: 'The second thing to exclude in every low sodium without a clear reason. The TSH is normal.' },
      { id: 'polydip', yes: ['test:bmp'], no: ['ask:thirst', 'test:osm'], why: 'Then the kidneys would pour out very thin urine. This urine is concentrated.' },
    ], miss: ['addison', 'stroke'],
    sev: { q: 'What is most likely behind it in {name}?', of: [{ t: 'A tumor in the lung that makes the water-saving hormone', ok: 1, why: 'Forty-five years of smoking, a changed cough with blood, a hard gland, lost pounds and a broad middle shadow: small cell cancer is the classic one.' }, { t: 'A medicine', why: 'A common cause: antidepressants, carbamazepine, opioids. Good that you asked. {name} takes none.' }, { t: 'Too much tea', why: 'Healthy kidneys can get rid of that, with thin urine.' }] },
    next: { q: 'The sodium is about 116 and {name} is confused. What now?', of: [{ t: 'Hospital: a small, measured amount of strong salt water, sodium checked every few hours, no more than 8 up in 24 hours. Then less water, and look at that chest', ok: 1, why: 'A rise of 4 to 6 is enough to protect the brain. Then go slowly and treat the cause.' }, { t: 'Bring the sodium to normal by tonight', ok: 0, why: 'Dangerous. After weeks of low sodium, a fast rise can destroy the brain\u2019s wiring for good.' }, { t: 'Rest at home, and plenty of water for the stomach bug', ok: 0, why: 'More water makes the sodium fall further. Seizures may come next.' }, { t: 'Several bags of ordinary saline', ok: 0, why: 'It works when somebody is dry. In SIADH it does not correct the sodium.' }] },
    back: '{name} is back, and the neighbor says there were shoes in the oven. The stomach was never the problem. The blood is thin and the urine is not. Who is telling these kidneys to keep water?',
    best: ['A foggy mind that is new: salts and sugar first', 'Look for dryness and swelling, and find neither', 'Osmolality of blood and urine, then cortisol and TSH', 'Correct slowly, and image the chest'],
    learn: 'Low sodium with thin blood, urine over 100 mOsm/kg, urine sodium over 30, no dryness and no swelling is SIADH, once adrenal glands, thyroid and kidneys are cleared. Then find the reason: medicines, lungs, brain, cancer. Confusion or seizures need strong saline, a rise of 4 to 6 at first. Experts still argue about the speed after that, but 8 in 24 hours is the careful limit, above all in someone thin and poorly fed. Too fast can bring osmotic demyelination: days later the patient cannot speak, swallow or move.',
    point: 'New confusion: check the sodium. Low sodium: raise it slowly, and find out why.',
    src: [{ t: 'Diagnosis and Management of Sodium Disorders: Hyponatremia and Hypernatremia', by: 'American Family Physician', y: 2023, u: 'https://www.aafp.org/pubs/afp/issues/2023/1100/sodium-disorders-hyponatremia-hypernatremia.html' }, { t: 'Syndrome of Inappropriate ADH Secretion (SIADH)', by: 'MSD Manual Professional', u: 'https://www.msdmanuals.com/professional/nephrology/electrolyte-disorders/syndrome-of-inappropriate-adh-secretion-siadh' }, { t: 'Hyponatremia', by: 'MSD Manual Professional', u: 'https://www.msdmanuals.com/professional/nephrology/electrolyte-disorders/hyponatremia' }, { t: 'Approach to the Patient: Hyponatremia and the Syndrome of Inappropriate Antidiuresis (SIAD)', by: 'Journal of Clinical Endocrinology and Metabolism', y: 2022, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9282351' }],
    checked: { y: 2026, by: 2, note: 'Confirmed criteria and first rise. The 24 hour limit is now called careful, since recent studies question it. Cortisol now clearly rules out Addison.' },
  });

  D.add({
    id: 'ectopic', kind: 'body', sys: 'belly', level: 3, complaint: 'belly', dx: 'ectopic', who: { age: [21, 38], sex: 'f' }, triage: 1,
    open: ['I think I caught my roommate\u2019s tummy bug. Everything is loose and wobbly, me included.', 'I nearly fell over in the bathroom this morning. And I must have slept on my shoulder.'],
    v: { t: [36.3, 36.9], hr: [104, 114], bp: [[96, 105], [58, 66]], rr: [18, 21], sat: [98, 99] }, num: { hrs: [2, 4, 0], wks: [6, 7, 0], mm: [28, 38, 0] },
    ask: {
      onset: 'Cramps since yesterday. Then, {hrs} hours ago, one sharp stab low down. Since then it aches everywhere.', course: 'Worse since that stab.', where: 'It was low on the left. Now it is the whole lower half.', feel: 'Crampy first. Now a sore, full feeling.', spread: 'Not really. But the tip of my right shoulder hurts. I must have slept on it.', worse: 'Moving hurts. When I lie flat, the shoulder gets worse. Odd, no?', bad: 'A six. An eight at the stab.',
      weight: 'Same weight. No breakfast today.', tired: 'I could sleep on this table.', sleep: 'Badly, with the cramps.', faint: 'Nearly, this morning. The bathroom went dark at the edges.', dizzy: 'Every time I stand up.', sick: 'Queasy. I threw up once.', stool: 'Loose, twice, and I keep feeling that I must go. No blood.', thirst: 'Thirsty today.', past: 'A pelvic infection some years ago. Antibiotics fixed it.', habits: 'A few cigarettes a day. I know, I know.', around: 'My roommate had a tummy bug last week.',
      cycle: 'One partner. My last real period was {wks} weeks ago. This week there were some brown spots, so I counted those.',
    },
    exam: {
      look: 'Pale and quiet. Lies still, and does not feel like joking for long.', skin: { a: 'Pale, cool and a bit damp. No rash.', nopic: 1 }, hands: 'Cool. The nail beds take three seconds to pink up.', eyes: 'Clear and white, a little pale inside the lids. The pupils are equal.', mouth: { a: 'Pale, a little dry.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, belly: 'A little full. Sore across the lower half, most on the left, and the muscles tighten slightly.', rebound: 'Letting go hurts, all along the lower belly.', bowel: 'Quiet.', pulses: 'Present and equal, but quick and thin.', gait: 'Two steps, then a paw on the wall. The room is turning, she says.', stand: 'On standing the top number falls by 24 and the pulse climbs by 30. She has to lie down again.',
    },
    test: {
      preg: { say: 'Positive. The laboratory measured the level in the blood as well.', rows: [['hCG in blood', [3800, 5600], 'mIU/mL', 0, 5, 0]] }, cbc: { wbc: [11.3, 13.5], neut: [72, 80], hb: [10.6, 11.6], mcv: [84, 92] }, bmp: { na: [137, 139], k: [3.7, 4.2], cl: [103, 105], hco3: [20, 22], bun: [13, 18], cr: [0.7, 0.9], glu: [115, 135] }, gas: { ph: [7.42, 7.43], pco2: [32, 34], ghco3: 21, lac: [2.4, 3.4] }, dip: { say: 'A trace of blood. No protein, glucose, ketones, nitrite or leukocyte esterase.' }, ucult: { say: 'A few red cells. No white cells, no casts. No growth.' }, ddimer: { ddimer: [900, 2200] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' },
      usb: { say: 'The womb is empty. Beside the left ovary lies a lump of {mm} mm. A lot of cloudy fluid in the pelvis, and some beside the liver. No gallstones.' },
      ctb: { say: 'A lot of fluid in the belly, as dense as blood. A lump of {mm} mm to the left of the womb, with contrast leaking beside it. The appendix looks normal.' },
    },
    key: ['ask:cycle', 'ask:faint|ask:dizzy', 'ask:spread|ask:worse', 'exam:look|exam:hands', 'exam:belly|exam:rebound', 'exam:stand|exam:pulses', 'test:preg', 'test:usb'], ok: ['test:cbc', 'test:bmp', 'test:coag', 'test:gas', 'test:lft'], skip: { 'test:ctb': 'With a positive test and a falling pressure, the ultrasound at the bedside answers it. She should not leave for a scanner.' },
    now: { good: ['fluids', 'blood', 'surgeon'], bad: { thinner: 'She is bleeding inside.', aspirin: 'She is bleeding inside, and aspirin makes that harder to stop.' } },
    late: { stop: ['surgeon', 'fluids|blood'], at: 60, say: 'She kept bleeding into the belly, and the pressure dropped away.', v: { hr: [126, 138], bp: [[74, 84], [40, 50]], rr: [24, 28] } },
    dxs: [
      { id: 'gastroent', yes: ['ask:stool', 'ask:around', 'ask:sick'], no: ['ask:spread', 'exam:rebound', 'exam:stand'], why: 'The story she tells herself. Two loose stools do not explain a near faint, a sore shoulder tip and a guarded belly.' },
      { id: 'appx', yes: ['ask:sick', 'exam:rebound'], no: ['ask:where', 'v', 'test:usb'], why: 'It can be pregnant and appendicitis at once. But the pain sits on the left, there is no fever, and the belly holds fluid.' },
      { id: 'torsion', yes: ['ask:onset', 'ask:where'], no: ['test:cbc', 'test:usb'], why: 'Sudden one-sided pain, and an ovary to save. It does not fill the belly with blood.' },
      { id: 'ovcyst', yes: ['ask:onset', 'exam:rebound'], no: ['test:preg'], why: 'A burst cyst can look the same, bleeding included. The pregnancy test separates them.' },
      { id: 'miscarry', yes: ['test:preg', 'ask:cycle'], no: ['test:usb', 'exam:stand'], why: 'Spotting and an empty womb fit. A lump beside the ovary and blood in the belly do not.' },
      { id: 'pid', yes: ['ask:past', 'exam:belly'], no: ['v', 'test:usb'], why: 'An old infection can scar the tube, and that is how this trouble starts. A fresh one tends to build over days.' },
    ], miss: ['torsion', 'appx'],
    sev: { q: 'Where does she stand right now?', of: [{ t: 'It has ruptured, and shock is beginning', ok: 1, why: 'A fast pulse, a low pressure that falls on standing, cool paws, and fluid up to the liver.' }, { t: 'Not ruptured, and stable', why: 'Not with that much fluid and a near faint. A hemoglobin that is only a little low must not calm you: the pulse and the pressure say more right now.' }, { t: 'A pregnancy of unknown place that can be watched', why: 'That is for a stable patient with an empty scan. Here there is a lump, and blood in the belly.' }] },
    next: { q: 'What does {name} need?', of: [
      { t: 'The operating room now, with blood ready, and her Rh type checked', ok: 1, why: 'A bleeding tube has to be stopped by a surgeon. Rh negative patients are usually given Rh immune globulin, too.' },
      { t: 'Methotrexate, and blood tests over the week', ok: 0, why: 'Good for small ones that have not ruptured, in a stable patient. It does not stop bleeding.' },
      { t: 'Repeat the hCG in 48 hours', ok: 0, why: 'Right for a stable patient with nothing on the scan. She does not have 48 hours.' },
      { t: 'Rehydration drinks and rest', ok: 0, why: 'This is not a stomach bug.' }] },
    back: '{name} is back on a stretcher, white as paper. The roommate is long well again. Ask when the last real period was, and why a shoulder should hurt when the trouble is in the belly.',
    best: ['A near faint and a fast pulse: this is more than a tummy bug', 'Ask about the last real period', 'Pregnancy test within minutes', 'Ultrasound: an empty womb and free fluid', 'Drip, blood, surgeon, all at once'],
    learn: 'An ectopic pregnancy often dresses up as something else: diarrhea, a urinary complaint, a faint. Spotting gets counted as a period. Blood under the diaphragm is felt at the tip of the shoulder. Between a third and a half of these patients have no known risk factor, so test everyone who could be pregnant. Above an hCG of about 3,500 an empty womb is a strong warning. Below that, a stable patient needs repeated tests, not reassurance.',
    point: 'Belly pain or a faint in anyone who could be pregnant: a pregnancy test before anything else.',
    src: [{ t: 'Ectopic Pregnancy: Diagnosis and Management', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/pubs/afp/issues/2020/0515/p599.html' }, { t: 'Ectopic Pregnancy', by: 'MSD Manual Professional', y: 2025, u: 'https://www.msdmanuals.com/professional/gynecology-and-obstetrics/early-pregnancy-disorders/ectopic-pregnancy' }, { t: 'Symptoms and signs of ectopic pregnancy and initial assessment (NG126)', by: 'NICE', u: 'https://www.nice.org.uk/guidance/NG126/chapter/symptoms-and-signs-of-ectopic-pregnancy-and-initial-assessment' }],
    checked: { y: 2026, by: 2, note: 'Changed: no risk factor in a third to a half, not simply half. Softened Rh advice. hCG limit and surgery confirmed.' },
  });
});
