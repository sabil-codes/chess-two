// Dr. Hanan's office: cases of the belly and what hides behind a sore one. The shape of a case is told in zoo/doc.js.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({
    appx: 'Acute appendicitis', chole: 'Acute cholecystitis', kstone: 'Kidney stone (renal colic)', pyelo: 'Acute pyelonephritis (kidney infection)', pancr: 'Acute pancreatitis', ectopic: 'Ectopic pregnancy', dka: 'Diabetic ketoacidosis', ulcerbleed: 'Bleeding peptic ulcer', mesisch: 'Acute mesenteric ischemia',
    gastroent: 'Stomach bug (gastroenteritis)', crohn: 'Crohn disease', mesaden: 'Mesenteric adenitis', cholangitis: 'Acute cholangitis', bilcolic: 'Biliary colic', ulcerperf: 'Perforated ulcer', stemi: 'Heart attack (STEMI)', pud: 'Peptic ulcer, not bleeding', aaa: 'Ruptured abdominal aortic aneurysm', divertic: 'Diverticulitis', backstrain: 'Strained back muscle',
    cystitis: 'Bladder infection (cystitis)', obstpyelo: 'Infected and blocked kidney (stone with fever)', pneumonia: 'Pneumonia', torsion: 'Ovarian torsion', ovcyst: 'Ruptured ovarian cyst', miscarry: 'Early pregnancy loss', pid: 'Pelvic inflammatory disease', addison: 'Adrenal crisis', hhs: 'Hyperosmolar hyperglycemic state',
    varices: 'Bleeding esophageal varices', stomcancer: 'Stomach cancer', coloncancer: 'Colon cancer', hypothy: 'Hypothyroidism', hf: 'Heart failure', sbo: 'Small bowel obstruction',
  });

  // ---------- level 1 ----------
  D.add({
    id: 'appx', kind: 'body', sys: 'belly', level: 1, complaint: 'belly', dx: 'appx', who: { age: [16, 38], sex: 'any' }, triage: 2,
    open: ['My tummy hurts, and the bus ride here was awful. That bus found every single bump.', 'I did not even want breakfast. I always want breakfast.'],
    v: { t: [37.7, 38.2], hr: [86, 97], bp: [[112, 126], [68, 80]], rr: [15, 18], sat: [97, 99] }, num: { hrs: [14, 22, 0], mm: [9, 11, 0] },
    ask: {
      onset: 'About {hrs} hours ago. A dull ache around my belly button. I blamed the dumplings.', course: 'Worse, bit by bit. It never went away.', where: 'Now it is here, low down on the right. I can point with one claw.', feel: 'First a dull ache. Now it is sharp.', spread: 'It moved house. First the belly button, then low on the right.', worse: 'Bumps, coughing and laughing hurt. Lying still with my knees up is best.', bad: 'A seven. An eight on the bus.',
      fever: 'A little warm since this morning. No shaking.', weight: 'I have not lost weight, but I left my breakfast. That never happens.', tired: 'Worn out, but I hardly slept.', sleep: 'Badly. Every time I rolled over, it woke me.', sick: 'Queasy, and I threw up once. The pain was there first.', stool: 'Nothing since yesterday morning. No blood before that.', thirst: 'Only sips today.', past: 'Nothing serious. All my original parts are still inside.',
    },
    exam: {
      look: 'Lies very still with the knees pulled up. The cheeks are a bit flushed.', skin: { a: 'Warm and dry. No rash.', nopic: 1 }, mouth: { a: 'A little dry, with a coated tongue. The tonsils are small.', nopic: 1 },
      belly: 'Soft on the left. Low on the right one spot hurts, a third of the way from the hip bone to the belly button. The muscles tighten there.', rebound: 'Letting go hurts more than pressing. Pressing on the left is felt on the right.', bowel: 'Quiet, with a gurgle now and then.', gait: 'Steady, but slow and bent forward, with one paw on the belly.',
    },
    test: {
      cbc: { wbc: [12.4, 15.6], neut: [79, 87] }, crp: { crp: [25, 70], esr: [22, 34] }, dip: { say: 'A trace of ketones. No blood, protein, glucose, nitrite or leukocyte esterase.' }, ketone: { ket: [0.5, 1.1] }, ddimer: { ddimer: [520, 900] },
      usb: { say: 'Low on the right lies a tube with a blind end, {mm} mm wide. It does not flatten under the probe. Gallbladder and kidneys look normal.' },
      ctb: { say: 'The appendix is {mm} mm wide with a thick wall, and the fat around it is streaky. No stone in it, no pocket of fluid, no free air.' },
    },
    key: ['ask:onset|ask:spread', 'ask:where', 'ask:weight|ask:sick', 'exam:belly', 'exam:rebound', 'test:cbc', 'test:usb|test:ctb'], ok: ['test:crp', 'test:bmp', 'test:dip', 'test:preg'], skip: { 'test:colon': 'A colonoscopy has no place in a belly this sore. It only delays the surgeon.' },
    now: { good: ['pain', 'surgeon'], bad: { thinner: 'Thinning the blood right before a likely operation invites bleeding.' } },
    dxs: [
      { id: 'gastroent', yes: ['ask:sick', 'ask:weight'], no: ['ask:stool', 'exam:rebound'], why: 'Vomiting usually leads and diarrhea follows. Here the pain came first, there is no diarrhea, and one spot is sore.' },
      { id: 'mesaden', yes: ['ask:where', 'v'], no: ['test:usb', 'test:ctb'], why: 'Swollen glands beside the bowel can copy this well. The picture shows the difference.' },
      { id: 'crohn', yes: ['ask:where', 'test:crp'], no: ['ask:again', 'ask:stool'], why: 'It likes the same corner, but tends to bring weeks of cramps, diarrhea and weight loss, not one bad day.' },
      { id: 'kstone', yes: ['ask:bad'], no: ['exam:look', 'test:dip'], why: 'A stone makes patients pace. This one lies still, and there is no blood in the urine.' },
      { id: 'ectopic', yes: ['ask:where'], no: ['test:preg'], why: 'Low belly pain in anyone who could be pregnant needs a pregnancy test first. Here it is negative.' },
    ],
    sev: { q: 'How far has it gone?', of: [{ t: 'Inflamed, but not burst', ok: 1, why: 'One sore spot, the rest of the belly soft, and no pocket of fluid or free air.' }, { t: 'Burst, with an abscess', why: 'That would show a pocket of fluid, and often a higher fever.' }, { t: 'Burst, with the whole belly inflamed', why: 'Then the whole belly would be hard and sore, not one corner.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Antibiotics into the vein, then keyhole surgery to take the appendix out within a day', ok: 1, why: 'The standard. A short wait for the operating room is safe, but not longer than a day.' },
      { t: 'Antibiotics alone, after an honest talk about it coming back', ok: 0.5, why: 'A fair choice for some when no stone sits in the appendix. A good part of these patients need the operation later.' },
      { t: 'A laxative, and home', ok: 0, why: 'The bowel is slow because of the inflammation. A laxative does not treat it.' },
      { t: 'No pain relief until the surgeon has seen the belly', ok: 0, why: 'An old habit. In trials, early pain relief did not lead to more wrong diagnoses, and the patients felt better.' }] },
    back: '{name} is back, still bent over, and still will not eat. Ask where the pain was on the first evening, and where it is now. Then press there, and let go.',
    best: ['Hear the story in order: belly button, no appetite, low on the right', 'Press gently, then let go', 'Blood count, and a pregnancy test where it applies', 'Ultrasound or CT when the picture is not certain', 'Pain relief, antibiotics, surgeon'],
    learn: 'The order of events is the clue: dull pain in the middle, then no appetite and nausea, then sharp pain low on the right. White cells are often up, but a normal count does not rule it out. Scores help to sort out who needs a picture and who does not, but no score proves the diagnosis.',
    point: 'Pain that starts in the middle and moves low to the right is the appendix until shown otherwise.',
    src: [{ t: 'Appendicitis', by: 'MSD Manual Professional', y: 2024, u: 'https://www.msdmanuals.com/professional/gastrointestinal-disorders/acute-abdomen-and-surgical-gastroenterology/appendicitis' }, { t: 'Diagnosis and treatment of acute appendicitis: 2020 update of the WSES Jerusalem guidelines', by: 'World Society of Emergency Surgery', y: 2020, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7386163' }, { t: 'Appendicitis', by: 'StatPearls', y: 2026, u: 'https://www.ncbi.nlm.nih.gov/books/NBK493193/' }, { t: 'Cochrane Briefs: analgesia in patients with acute abdominal pain', by: 'American Family Physician', y: 2007, u: 'https://www.aafp.org/afp/2007/1001/p971' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: order of pain, surgery within a day, relapse after antibiotics alone, early pain relief. No medical change.' },
  });

  D.add({
    id: 'chole', kind: 'body', sys: 'belly', level: 1, complaint: 'belly', dx: 'chole', who: { age: [42, 64], sex: 'any' }, triage: 2,
    open: ['It is my own fault. I had the fried cheese. All of the fried cheese.', 'It usually stops after an hour. This time it brought a suitcase.'],
    v: { t: [37.9, 38.5], hr: [88, 98], bp: [[122, 138], [74, 86]], rr: [17, 20], sat: [96, 98] }, num: { hrs: [10, 16, 0], mm: [5, 7, 0] },
    ask: {
      onset: 'About {hrs} hours ago, an hour or so after a very greasy supper.', course: 'It climbed quickly, and it has stayed up there ever since.', where: 'Here, under the ribs on the right.', feel: 'A steady, tight pain. It does not come and go.', spread: 'Round to the back, under my right shoulder blade.', worse: 'A deep breath hurts. So does the thought of cheese.', bad: 'An eight.', again: 'Little ones, after rich dinners. They always went away within an hour or two.',
      fever: 'Warm since this morning. No shaking.', weight: 'Same weight. No appetite today, thank you.', tired: 'Tired from a night without sleep.', sleep: 'Not at all last night.', sick: 'I threw up twice.', stool: 'Normal, and the usual color.', wee: 'No. The usual pale yellow.', breath: 'No, but I take small breaths, because big ones hurt.', past: 'High cholesterol. No operations.', meds: 'A cholesterol tablet at bedtime.', family: 'My mother had her gallbladder out.', thirst: 'Little sips today.',
    },
    exam: {
      look: 'Uncomfortable. Keeps still and breathes in small sips.', skin: { a: 'Warm. No rash, and a normal color.', nopic: 1 }, mouth: { a: 'A little dry. The tonsils are small and clean.', nopic: 1 }, belly: 'Sore under the right ribs, and the muscles tighten there. No lump. The rest is soft.', rebound: 'Sore under the right ribs only. Letting go hurts nowhere else.', murphy: 'Halfway through the breath it stops short, with a wince. The same on the left: nothing.', organs: 'Neither can be felt. The edge of the right ribs is too sore for a deep try.', bowel: 'Gurgles, a little slower than usual.',
    },
    test: {
      cbc: { wbc: [12.5, 16.5], neut: [80, 87] }, crp: { crp: [45, 110], esr: [30, 50] }, lft: { alt: [36, 55], ast: [32, 48], alp: [95, 125], bili: [0.8, 1.3], dbili: [0.2, 0.4] }, dip: { say: 'A trace of ketones. No blood, protein, glucose, nitrite or leukocyte esterase.' }, ddimer: { ddimer: [560, 950] }, ketone: { ket: [0.4, 0.9] },
      usb: { say: 'Stones in the gallbladder, one stuck in its neck. Its wall is {mm} mm thick, with a rim of fluid, and sore under the probe. The bile duct is not wide.' },
      ctb: { say: 'The gallbladder is swollen, its wall is thick, and the fat beside it is streaky. The bile ducts are not wide. The pancreas looks normal. No free air.' },
    },
    key: ['ask:where', 'ask:onset|ask:again', 'ask:fever', 'exam:murphy', 'exam:eyes|exam:skin', 'test:cbc', 'test:lft', 'test:usb'], ok: ['test:crp', 'test:bmp', 'test:lipase', 'test:ecg', 'test:trop', 'test:cult', 'test:coag', 'test:cxr'], skip: { 'test:ctb': 'Ultrasound comes first here. It sees gallstones better, and it can press on the sore spot.' },
    now: { good: ['pain', 'fluids', 'antibiotic'], bad: {} },
    dxs: [
      { id: 'cholangitis', yes: ['ask:fever', 'ask:where'], no: ['exam:eyes', 'test:lft', 'test:usb'], why: 'Fever and pain in the same place, but there the bile duct is blocked: yellow eyes, high bilirubin, a wide duct. That one needs drainage fast.' },
      { id: 'bilcolic', yes: ['ask:again', 'ask:onset'], no: ['ask:fever', 'test:cbc', 'exam:murphy'], why: 'The same stone, but it lets go within a few hours and leaves no fever and no inflammation.' },
      { id: 'pancr', yes: ['ask:sick', 'test:usb'], no: ['test:lipase', 'exam:murphy'], why: 'Gallstones cause it too. The lipase is normal here, and the pain sits to the right.' },
      { id: 'pud', yes: ['ask:where'], no: ['exam:murphy', 'test:usb'], why: 'Burning, more in the middle, often changed by food. It does not thicken the gallbladder.' },
      { id: 'pneumonia', yes: ['ask:worse', 'ask:fever'], no: ['ask:cough', 'exam:lungs', 'test:cxr'], why: 'A low right lung can hurt under the ribs on breathing in. Here the lungs are clear.' },
      { id: 'stemi', yes: ['ask:sick'], no: ['test:ecg', 'test:trop'], why: 'A heart attack of the lower wall can pose as an upset stomach. At this age an ECG is cheap insurance.' },
    ], miss: ['cholangitis', 'stemi'],
    sev: { q: 'How serious is it, by the Tokyo grades?', of: [{ t: 'Mild: a healthy patient, no failing organ, less than three days', ok: 1, why: 'White cells below 18, no lump, no abscess, and heart, head, lungs, kidneys, liver and platelets all do their work.' }, { t: 'Moderate: marked local trouble', why: 'That needs white cells above 18, a sore lump, more than three days of pain, or gangrene or an abscess.' }, { t: 'Severe: an organ is failing', why: 'Pressure, mind, breathing, kidneys, clotting and platelets are all fine.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Admit, antibiotics and pain relief, and keyhole removal of the gallbladder in the next few days', ok: 1, why: 'Early surgery is the standard for a patient who is fit for it.' },
      { t: 'Calm it with antibiotics and operate after six weeks or more', ok: 0.5, why: 'Reasonable only when surgery now is too risky. Otherwise waiting invites the next attack.' },
      { t: 'An endoscopy of the bile duct (ERCP) tonight', ok: 0, why: 'The duct is not wide and the bilirubin is hardly raised. There is nothing to clear there.' },
      { t: 'Home, with a list of low-fat recipes', ok: 0, why: 'An inflamed gallbladder can die off or burst.' }] },
    back: '{name} is back with the same pain and more fever. Put a paw under the right ribs, ask for a deep breath, and watch what happens to it.',
    best: ['Pain under the right ribs for more than six hours, with fever', 'A breath that stops short', 'Eyes white, bilirubin nearly normal: the duct is open', 'Ultrasound: stones, a thick wall, sore under the probe', 'Antibiotics, and early surgery'],
    learn: 'A stone stuck in the neck of the gallbladder hurts for an hour or two (colic). If it stays, the wall inflames: pain beyond six hours, fever, and a breath that stops short. Always look at the eyes and the bilirubin, because fever with jaundice points to an infected bile duct, which must be drained. Older patients may have no fever at all.',
    point: 'Colic lets go within hours. Pain that stays, with fever and a caught breath, is cholecystitis.',
    src: [{ t: 'Acute Cholecystitis', by: 'MSD Manual Professional', y: 2025, u: 'https://www.msdmanuals.com/professional/hepatic-and-biliary-disorders/gallbladder-and-bile-duct-disorders/acute-cholecystitis' }, { t: 'Early Management of Severe Biliary Infection in the Era of the Tokyo Guidelines', by: 'Review on PubMed Central', y: 2023, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10380792/' }, { t: 'Guidelines for the diagnosis and treatment of acute calculus cholecystitis', by: 'World Society of Emergency Surgery', y: 2020, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7643471' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: Tokyo grades, ultrasound first, early surgery, six week rule for late surgery. Added the 2020 emergency surgery guideline.' },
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
    id: 'pancr', kind: 'body', sys: 'belly', level: 2, complaint: 'belly', dx: 'pancr', who: { age: [38, 56], sex: 'any' }, triage: 1,
    open: ['Something is drilling through me, front to back. Is there a hole? Please look.', 'I am fine as long as I sit like a shrimp.'],
    v: { t: [37.6, 38.1], hr: [106, 116], bp: [[104, 114], [62, 72]], rr: [21, 24], sat: [94, 95] }, num: { hrs: [9, 14, 0] },
    ask: {
      onset: 'About {hrs} hours ago, quite suddenly, after a big dinner.', course: 'It got bad fast, and it has stayed bad.', where: 'At the top of my belly, in the middle.', feel: 'Steady and boring, like a drill.', spread: 'Straight through to my back.', worse: 'Lying flat is the worst. Sitting and leaning forward helps a little.', bad: 'A nine.', again: 'Not like this. Only short cramps under the right ribs after rich dinners. Gone in an hour.',
      fever: 'A little warm. No shaking.', weight: 'Same weight. Please do not mention food.', tired: 'Worn out.', sleep: 'I sat up all night.', breath: 'Deep breaths hurt, so I take small, quick ones.', sick: 'I keep throwing up, and it does not make it any better.', stool: 'Nothing today. Normal before.', wee: 'Very little since last night, and dark yellow.', thirst: 'My mouth is like sandpaper, but nothing stays down.', dizzy: 'When I stand up, yes.', habits: 'A glass of cider at birthdays. I do not smoke.', joints: 'The joints are fine. The pain goes into the middle of my back.', life: 'I run a small library. Very quiet, usually.',
    },
    exam: {
      look: 'Sits bent forward and hugs the knees. Pale and sweaty.', skin: { a: 'Damp. No bruises around the belly button or on the sides, no yellow color.', nopic: 1 }, hands: 'Cool. The nail beds take about three seconds to pink up.', mouth: { a: 'Dry. The tonsils are small.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, lungs: { a: 'Air moves on both sides, but it is softer at the bottom on the left.', snd: null }, tap: 'Hollow, except for a dull patch at the very bottom on the left.',
      belly: 'Full, and very sore across the top. The muscles there resist a little. The lower half is soft.', rebound: 'Letting go hurts no more than pressing did.', murphy: 'A deep breath hurts in the middle. No sudden stop on the right.', bowel: 'Long silences, then one small gurgle.', pulses: 'Present and equal in all four paws, but quick and small.', stand: 'On standing the top number falls by 20 and the pulse climbs by 22. The patient feels dizzy.', gait: 'Steady, but slow and bent forward.',
    },
    test: {
      lipase: { lipase: [1400, 3200], rows: [['Triglycerides', [105, 145], 'mg/dL', 0, 149, 0]] }, cbc: { wbc: [13.5, 17.5], neut: [80, 87], hb: [16.3, 17.4] }, crp: { crp: [60, 140], esr: [26, 40] }, bmp: { na: [136, 138], k: [3.6, 4], cl: [100, 102], hco3: [20, 22], bun: [27, 32], cr: [0.9, 1.1], glu: [150, 185], ca: [8.1, 8.5] }, lft: { alt: [190, 320], ast: [150, 260], alp: [130, 180], bili: [1.2, 1.8], dbili: [0.5, 0.8], alb: [3.6, 4.2] },
      gas: { ph: 7.41, pco2: [33, 35], po2: [72, 77], ghco3: 21, lac: [2, 2.6] }, sugar: { glu: [150, 185] }, dip: { say: 'Some ketones, dark and concentrated. No blood, protein, glucose, nitrite or leukocyte esterase.' }, ketone: { ket: [0.5, 1.1] }, ddimer: { ddimer: [900, 1800] }, osm: { posm: [291, 295], uosm: [650, 850], una: [10, 18] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, cxr: { say: 'Chest, from the front.', pic: 'cxr-eff' }, cta: { say: 'No clot in the lung arteries. The aorta is normal. A little fluid beside the left lung.' },
      usb: { say: 'Several small stones in the gallbladder. Its wall is thin and not sore. No stone seen in the bile duct, which is not widened. Bowel gas hides the pancreas.' },
      ctb: { say: 'The pancreas is swollen, with some fluid around it, and takes up contrast everywhere. Gallstones. No free air. A little fluid beside the left lung.' },
    },
    key: ['ask:where|ask:spread', 'ask:habits', 'exam:belly', 'test:lipase', 'test:lft', 'test:usb', 'test:bmp', 'test:cxr'], ok: ['test:cbc', 'test:crp', 'test:ecg', 'test:trop', 'test:gas', 'test:preg', 'test:coag'], skip: { 'test:ctb': 'Pain and lipase have settled it already. An early CT is for real doubt. Later it looks for complications.' },
    now: { good: ['fluids', 'pain'], bad: { antibiotic: 'This is inflammation, not infection. Antibiotics given just in case are advised against, even in severe cases.' } },
    late: { stop: ['fluids'], at: 120, say: 'Fluid kept leaking into the belly, and without a drip the pressure fell.', v: { hr: [122, 132], bp: [[86, 95], [50, 58]], rr: [25, 28] } },
    dxs: [
      { id: 'chole', yes: ['ask:again', 'test:usb'], no: ['exam:murphy', 'test:lipase'], why: 'The same stones, another victim. The gallbladder wall is thin, and the breath does not catch.' },
      { id: 'cholangitis', yes: ['test:lft', 'v'], no: ['exam:eyes', 'test:usb'], why: 'Think of it whenever stones meet a fever. White eyes, a narrow duct and only a slight fever speak against it. Check again tomorrow.' },
      { id: 'ulcerperf', yes: ['ask:onset', 'exam:belly'], no: ['exam:rebound', 'test:cxr'], why: 'Sudden pain on top, too, but the belly turns hard as a board, and free air often shows under the diaphragm.' },
      { id: 'stemi', yes: ['ask:where', 'exam:look'], no: ['test:ecg', 'test:trop'], why: 'Pain high in the belly with sweat can be the heart. The ECG takes minutes.' },
      { id: 'mesisch', yes: ['ask:bad', 'test:gas'], no: ['exam:belly', 'ask:beat'], why: 'There the belly is strangely soft for so much pain, often in someone with an irregular heart. Lipase can be a little raised, not ten times.' },
    ], miss: ['stemi', 'ulcerperf'],
    sev: { q: 'What does the first day say about how this may go?', of: [{ t: 'High risk: high urea, signs of inflammation and fluid beside the lung', ok: 1, why: 'Three points of the BISAP score. No organ has failed yet, and the final grade comes only after 48 hours.' }, { t: 'Mild for certain, because the patient is awake and talking', why: 'Three warning signs are there. Mild means no organ failure and no complications, and that shows over days.' }, { t: 'Severe for certain, because the lipase is so high', why: 'Lipase makes the diagnosis. The grade comes from the organs: severe means one of them fails for more than 48 hours.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Lactated Ringer\u2019s with frequent checks, good pain relief, food as soon as it is tolerated, and the gallbladder out before going home if it settles', ok: 1, why: 'Moderate fluids, early food, and removal of the source during the same stay.' },
      { t: 'The same, but take the gallbladder out some months later', ok: 0.5, why: 'Fine care for today, but the stones may strike again while waiting.' },
      { t: 'ERCP this evening', ok: 0, why: 'That is for an infected or still blocked bile duct. There is no sign of either.' },
      { t: 'Nothing by mouth for a week, with antibiotics', ok: 0, why: 'Early feeding is better, and antibiotics are for proven or strongly suspected infection.' }] },
    back: '{name} is back, still folded forward, and thirstier. Pain that goes straight through to the back has a neighbor of the stomach behind it. Which enzyme does that neighbor make?',
    best: ['Sudden steady pain on top, through to the back', 'Lipase more than three times the upper limit', 'Look for the cause: liver panel, ultrasound, triglycerides, alcohol', 'Fluids and pain relief early', 'Judge the risk: urea, mind, inflammation, age, fluid beside the lung'],
    learn: 'Two of three make the diagnosis: typical pain, lipase above three times the limit, a typical picture. Then ask why. Gallstones are a leading cause, and raised liver enzymes point to them. BISAP counts urea above 25, a clouded mind, signs of inflammation, age above 60 and fluid beside the lung. The true grade depends on organ failure beyond 48 hours.',
    point: 'Lipase makes the diagnosis. Organs, not lipase, tell how bad it is.',
    src: [{ t: 'Acute Pancreatitis', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/en-au/professional/gastrointestinal-disorders/pancreatitis/acute-pancreatitis' }, { t: 'Management of Acute Pancreatitis (summary of the ACG guideline)', by: 'American College of Gastroenterology, on MDCalc', y: 2024, u: 'https://www.mdcalc.com/guidelines/10120/acg/management-acute-pancreatitis' }, { t: 'Acute Pancreatitis: Rapid Evidence Review', by: 'American Family Physician', y: 2022, u: 'https://www.aafp.org/pubs/afp/issues/2022/0700/acute-pancreatitis.html' }, { t: 'Contemporary Approach to Acute Pancreatitis in Emergency Medicine', by: 'JACEP Open', y: 2025, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11883301' }, { t: 'Bedside index of severity in acute pancreatitis (BISAP) score', by: 'Merck Manual calculator', u: 'https://merckmanuals.com/medical-calculators/bisapscore.htm' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: two of three rule, BISAP items, moderate fluids, no routine antibiotics or ERCP. Added a source for BISAP.' },
  });

  // ---------- level 3 ----------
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
    id: 'ulcerbleed', kind: 'body', sys: 'belly', level: 3, complaint: 'tired', dx: 'ulcerbleed', who: { age: [58, 76], sex: 'any' }, triage: 1,
    open: ['I am getting old, that is all. The stairs have grown.', 'This morning I stood up and saw stars. Very pretty. I sat down again.'],
    v: { t: [36.2, 36.8], hr: [104, 114], bp: [[100, 108], [58, 66]], rr: [17, 20], sat: [96, 98] }, num: { days: [5, 7, 0], mm: [10, 14, 0] },
    ask: {
      onset: 'About {days} days ago I began to run out of puff. Since yesterday I am dizzy, too.', course: 'Worse every day.', where: 'Nothing really hurts. I am just empty.', feel: 'Like somebody pulled my plug.', worse: 'Stairs, and standing up. Sitting down helps.', weight: 'Same weight. I get full a bit sooner than I used to.', tired: 'Yes! I had to rest halfway through brushing my fur.', breath: 'On the stairs, yes. Not in my chair.', beat: 'It thumps when I climb.', faint: 'Nearly, this morning.', dizzy: 'When I stand up. Lying down it is fine.', sick: 'A little queasy. No vomiting.', stool: 'Well, since you ask. Black and sticky as tar, for three days. I blamed the licorice.', thirst: 'More than usual, I think.', joints: 'My knees. They are gardener\u2019s knees.',
      past: 'Only the worn-out knees. My stomach was always a good sport.', meds: 'No real ones. Just ibuprofen from the drugstore for my knees, every day for a month, often more than the box says. No iron.', habits: 'I never smoked. A small sherry on Sundays.', life: 'I grow leeks. This week the leeks grew without me.',
    },
    exam: {
      look: 'Very pale. Smiles, and sits down at the first chance.', skin: { a: 'Pale and cool. No bruises, no yellow color, no little red spiders.', nopic: 1 }, hands: 'Cool, with pale creases. The nail beds take three seconds to pink up.', eyes: 'White, and very pale inside the lids. The pupils are equal.', mouth: { a: 'Pale. The tongue has its usual little bumps.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-fast' }, belly: 'Soft. A little sore high in the middle when pressed deep.', bowel: 'Busy gurgles.', pulses: 'Present and equal, but quick and small.', joints: 'Both knees are knobbly and they creak. Cool, not swollen.', gait: 'Steady but slow, with stiff knees and a rest after a few steps.', stand: 'On standing the top number falls by 24 and the pulse climbs by 28. The stars are back.',
    },
    test: {
      cbc: { wbc: [8, 10.5], hb: [8.3, 9.2], mcv: [83, 89], plt: [300, 390] }, bmp: { na: [137, 140], k: [4, 4.5], cl: [102, 104], hco3: [23, 25], bun: [44, 56], cr: [0.8, 1.1], glu: [100, 125] }, fob: { say: 'Positive. The stool on the glove is black and shiny.' }, iron: { fer: [16, 23], iron: [30, 44], tibc: [335, 380], tsat: [9, 13] }, hemo: { retic: [2.2, 3.6] }, ecg: { say: '12-lead ECG.', pic: 'ecg-tachy' }, gas: { lac: [1.4, 1.9] },
      scope: { say: 'An ulcer of {mm} mm in the lower stomach. A small dark vessel stands up in its base, not bleeding this minute. No swollen veins in the gullet. Samples taken.' }, colon: { say: 'Old black blood comes down from above. No growth, no source in the colon itself.' }, ctb: { say: 'The wall of the lower stomach is a little thick in one place. No mass, no free air. The liver looks normal.' }, xray: { say: 'Both knees: narrow joint spaces and small bony spurs.' },
    },
    key: ['ask:stool', 'ask:meds', 'ask:dizzy|ask:faint', 'exam:eyes|exam:look', 'exam:stand|exam:pulses', 'test:cbc', 'test:bmp', 'test:scope'], ok: ['test:fob', 'test:coag', 'test:lft', 'test:ecg', 'test:trop', 'test:iron', 'test:gas'], skip: { 'test:colon': 'Black stool with a high urea points above the bowel. Look from the top first.' },
    now: { good: ['fluids', 'stop'], bad: { aspirin: 'It keeps the platelets from sealing the hole.', thinner: 'The patient is bleeding already.' } },
    late: { stop: ['fluids'], at: 130, say: 'The vessel in the ulcer opened again, and the pressure fell.', v: { hr: [120, 130], bp: [[82, 92], [46, 54]], rr: [21, 24] } },
    dxs: [
      { id: 'varices', yes: ['ask:stool', 'v'], no: ['ask:habits', 'exam:skin', 'test:lft'], why: 'Always ask about the liver, because the treatment differs. No signs of liver disease here.' },
      { id: 'stomcancer', yes: ['ask:weight', 'test:cbc'], no: ['ask:onset', 'test:ctb'], why: 'It bleeds slowly and can hide in an ulcer. That is why ulcers in the stomach get samples taken.' },
      { id: 'coloncancer', yes: ['ask:tired', 'test:iron'], no: ['ask:stool', 'test:bmp'], why: 'A slow leak lower down makes tired, too, but the stool is rarely tar, and the urea stays normal.' },
      { id: 'hf', yes: ['ask:breath', 'ask:tired'], no: ['exam:jvp', 'exam:legs', 'test:bnp'], why: 'Short of breath on the stairs, but with flat neck veins, dry legs and a quiet BNP.' },
      { id: 'hypothy', yes: ['ask:tired'], no: ['v', 'test:thy'], why: 'It makes slow and cold, and the pulse slow as well. This pulse is running.' },
    ], miss: ['varices'],
    sev: { q: 'How risky is it?', of: [{ t: 'High: hospital today, with close watching', ok: 1, why: 'High urea, hemoglobin below 10, a pressure below 110, a fast pulse and black stool: far above 1 on the Glasgow-Blatchford score.' }, { t: 'Very low: this can be sorted out at home', why: 'Only a score of 0 or 1 is that safe.' }, { t: 'Low, because nothing hurts', why: 'Many ulcers never hurt, above all in older patients. Pain does not measure bleeding.' }] },
    next: { q: 'What is the best plan for {name}?', of: [
      { t: 'Admit, stop the ibuprofen, fluids, an acid blocker, blood typed and ready, and an endoscopy within 24 hours. Test for Helicobacter', ok: 1, why: 'The endoscope finds the vessel and can seal it. Blood is given when the hemoglobin drops to about 7, or a little earlier with heart disease.' },
      { t: 'Iron tablets, and a check in six weeks', ok: 0, why: 'That treats a number while the bleeding goes on.' },
      { t: 'Keep the ibuprofen, but take it with food', ok: 0, why: 'The medicine that made the hole has to stop.' },
      { t: 'Transfuse to a normal hemoglobin, and plan the endoscopy for next week', ok: 0, why: 'More blood than needed does not help, and the bleeding vessel cannot wait a week.' }] },
    back: '{name} is back, paler, and was found sitting on the stairs. Nobody likes to talk about what is in the toilet. Ask anyway. And ask about the pills that do not count.',
    best: ['Tired and dizzy, with a fast pulse: think of lost blood', 'Ask about the stool, and about pills from the drugstore', 'Blood pressure lying and standing', 'Hemoglobin, and the urea next to the creatinine', 'Fluids, stop the pill, endoscopy within a day'],
    learn: 'Black, sticky stool is blood that came through the stomach. Digested blood raises the urea while the creatinine stays put. Anti-inflammatory pills and Helicobacter cause most ulcers, and many patients never feel pain. People rarely call a drugstore pill a medicine, so ask by name. If a patient is faint already while lying down, do not make them stand up for a measurement.',
    point: 'Tired, pale and dizzy: ask about black stool and about painkillers, by name.',
    src: [{ t: 'Upper Gastrointestinal Bleeding in Adults: Evaluation and Management', by: 'American Family Physician', y: 2020, u: 'https://www.aafp.org/pubs/afp/issues/2020/0301/p294.html' }, { t: 'Upper Gastrointestinal and Ulcer Bleeding (summary of the ACG guideline)', by: 'American College of Gastroenterology, on MDCalc', y: 2021, u: 'https://www.mdcalc.com/guidelines/10362/acg/upper-gastrointestinal-ulcer-bleeding' }, { t: 'Peptic Ulcer Disease', by: 'MSD Manual Professional', y: 2025, u: 'https://www.msdmanuals.com/professional/gastrointestinal-disorders/gastritis-and-peptic-ulcer-disease/peptic-ulcer-disease' }],
    checked: { y: 2026, by: 2, note: 'Confirmed: Glasgow-Blatchford points, transfusion near 7, endoscopy within 24 hours, black stool and urea. No change.' },
  });

  // ---------- level 5 ----------
  D.add({
    id: 'mesisch', kind: 'body', sys: 'belly', level: 5, complaint: 'belly', dx: 'mesisch', who: { age: [68, 84], sex: 'any' }, triage: 1,
    open: ['Something is terribly wrong in my belly. I am not one to complain. I am complaining.', 'The others say it was the soup. It was not the soup. It was a good soup.'],
    v: { t: [36.4, 37], hr: [106, 118], bp: [[136, 150], [78, 88]], rr: [20, 24], sat: [95, 97] }, num: { hrs: [2, 3, 0], cm: [5, 7, 0] },
    ask: {
      onset: 'About {hrs} hours ago, between the soup and the pudding. From nothing to terrible in one minute.', course: 'It has not let go for one second.', where: 'Around the belly button. All over. I cannot point to it.', feel: 'Gripping, and very deep.', worse: 'Nothing. You may press where you like, it makes no difference.', bad: 'A ten. I once broke my hip, and that was a five.', weight: 'Same weight. I eat well, and meals never hurt me before.',
      sick: 'I threw up twice.', stool: 'I had to run, twice, right after it began. Loose. I saw no blood.', beat: 'It always flutters. Like a bird in a shoebox.', around: 'Everyone had the same soup. They are all fine, and finishing the pudding.', bleed: 'I had a long nosebleed three weeks ago.', past: 'Atrial fibrillation, for years. High blood pressure. A new hip.', meds: 'A blood pressure pill. I stopped the blood thinner three weeks ago, because of my nose. I meant to tell somebody.', habits: 'I stopped smoking twenty years ago.', tired: 'I was fine until lunch.', dizzy: 'A little, from the pain.',
    },
    exam: {
      look: 'Grey and sweaty. Rolls from side to side and moans.', skin: { a: 'Cool and damp. No rash, no bruises.', nopic: 1 }, heart: { a: 'Two sounds a beat.', snd: 'heart-irreg' }, belly: 'Soft and flat. Pressing hardly hurts, not even deep down. The groaning is the same with and without the paw. Nothing throbs.', bowel: 'Lively gurgles.', pulses: 'Present and equal in all four paws. The beat is uneven.', gait: 'Steady, but bent over, and only a few steps.',
    },
    test: {
      ecg: { say: '12-lead ECG.', pic: 'ecg-af' }, cbc: { wbc: [14.5, 19], neut: [82, 89] }, bmp: { na: [137, 139], k: [4, 4.6], cl: [101, 103], hco3: [20, 21], bun: [17, 20], cr: [0.9, 1.1], glu: [145, 175] }, sugar: { glu: [145, 175] }, gas: { ph: 7.39, pco2: [33, 35], ghco3: 20, lac: [2.2, 3.2] }, lipase: { lipase: [170, 270] }, ddimer: { ddimer: [2200, 5200] }, fob: { say: 'Faintly positive.' }, echo: { say: 'The left atrium is large. The left ventricle pumps well. No clot in view, but this way of looking misses many. No fluid around the heart.' },
      usb: { say: 'Bowel gas is in the way. No gallstones, kidneys not widened, the aorta is not wide. No free fluid.' }, cta: { say: 'No clot in the lung arteries. The aorta in the chest is normal.' },
      ctb: { say: 'As an angiogram: the artery to the small bowel ends {cm} cm from its start at a rounded plug. Loops take up less contrast. No gas in the wall. Aorta not wide.' },
    },
    key: ['ask:onset', 'ask:bad|ask:worse', 'ask:past|ask:beat', 'ask:meds', 'exam:belly', 'exam:heart|test:ecg', 'test:gas', 'test:ctb'], ok: ['test:cbc', 'test:bmp', 'test:lipase', 'test:trop', 'test:coag', 'test:lft', 'test:cxr', 'test:ddimer'], skip: { 'test:usb': 'It sees little behind bowel gas, and every half hour costs bowel.', 'test:scope': 'It cannot see the bowel that is dying.', 'test:colon': 'It cannot see the bowel that is dying.' },
    now: { good: ['fluids', 'pain', 'surgeon'], bad: { epi: 'It tightens the very arteries that are starving the bowel.', diuretic: 'Less fluid means even less blood for the bowel.' } },
    late: { stop: ['surgeon'], at: 100, say: 'The bowel went without blood for too long. The belly grew hard, and the pressure fell.', v: { t: [37.8, 38.4], hr: [124, 138], bp: [[84, 94], [48, 56]], rr: [26, 30] } },
    dxs: [
      { id: 'gastroent', yes: ['ask:sick', 'ask:stool'], no: ['ask:onset', 'ask:bad', 'ask:around'], why: 'The comfortable mistake. It does not start within one minute, it does not hurt like a ten, and nobody else is ill.' },
      { id: 'pancr', yes: ['test:lipase', 'ask:sick'], no: ['exam:belly', 'test:ctb'], why: 'Starved bowel can raise the lipase a little, too. This is below three times the limit, and the upper belly is not sore.' },
      { id: 'aaa', yes: ['ask:onset', 'ask:habits'], no: ['exam:belly', 'v', 'test:ctb'], why: 'Sudden pain at this age always asks for it. No throbbing lump, a good pressure, and a slim aorta on the scan.' },
      { id: 'sbo', yes: ['ask:sick', 'ask:feel'], no: ['ask:stool', 'exam:belly'], why: 'It swells the belly, comes in cramps and stops the stool. This belly is flat, and the bowels ran.' },
      { id: 'ulcerperf', yes: ['ask:onset', 'ask:bad'], no: ['exam:rebound', 'test:cxr'], why: 'Just as sudden, but the belly turns stiff as a board, and the patient lies still.' },
      { id: 'stemi', yes: ['exam:look', 'ask:sick'], no: ['test:ecg', 'test:trop'], why: 'Grey and sweaty with vomiting needs an ECG. It shows the rhythm, but no lifted ST segments.' },
    ], miss: ['aaa', 'ulcerperf'],
    sev: { q: 'How did the artery most likely close?', of: [{ t: 'A clot from the heart shot into it', ok: 1, why: 'Within one minute, with a fluttering heart, no blood thinner, and a rounded plug some way down the artery.' }, { t: 'Old plaque in the artery finally closed it', why: 'That often comes after months of pain after meals, fear of food and lost weight.' }, { t: 'A clot in the veins of the bowel', why: 'That tends to creep up over days, and the scan would show it in the veins.' }, { t: 'No clot, only too little flow', why: 'That strikes patients who are gravely ill already, often on medicines that tighten the vessels.' }] },
    next: { q: 'What does {name} need?', of: [
      { t: 'Heparin, antibiotics and fluids, and the artery opened now, by catheter or by surgery', ok: 1, why: 'Bowel can begin to die about six hours after the start. If the belly turns hard, it goes straight to the operating room.' },
      { t: 'Repeat the lactate in six hours, and decide then', ok: 0, why: 'Lactate rises late. Waiting for it means waiting for dead bowel.' },
      { t: 'Restart the blood thinner tablets, and rest', ok: 0, why: 'That prevents the next clot. It does not open this artery in time.' },
      { t: 'Fluids at home, for a stomach bug', ok: 0, why: 'Severe pain with a soft belly is not reassuring. It is the warning.' }] },
    back: '{name} is back and in even more pain. Before you press again, look at the face, then at the belly. Those two do not fit together. Then feel the pulse for a whole minute, and ask which pill was stopped.',
    best: ['A ten for pain, and a soft belly', 'An uneven pulse, and a blood thinner that was stopped', 'Lactate, but do not wait for it to rise', 'CT angiogram of the belly at once', 'Heparin, antibiotics, and open the artery'],
    learn: 'When the pain is far greater than anything your paws can find, think of the arteries of the bowel. Nearly half of the patients with a clot from the heart have atrial fibrillation. A normal lactate never rules it out, because it rises late. Lipase and white cells mislead. Do not hold back the contrast because of the kidneys: a missed diagnosis is worse. A hard belly means the bowel is already dying.',
    point: 'Terrible pain, soft belly, fluttering heart: CT angiogram now.',
    src: [{ t: 'Acute mesenteric ischemia: updated guidelines of the World Society of Emergency Surgery', by: 'World Society of Emergency Surgery', y: 2022, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9580452/' }, { t: 'Acute Mesenteric Ischemia', by: 'MSD Manual Professional', y: 2024, u: 'https://www.msdmanuals.com/professional/gastrointestinal-disorders/acute-abdomen-and-surgical-gastroenterology/acute-mesenteric-ischemia' }, { t: 'Acute Mesenteric Ischemia', by: 'StatPearls', u: 'https://www.ncbi.nlm.nih.gov/books/NBK431068/' }],
    checked: { y: 2026, by: 2, note: 'Changed: a normal lactate never rules it out (was: no blood test). Perforated ulcer now on the list not to miss. Six hours confirmed.' },
  });
});
