// Dr. Hanan's office: cases, head. The shape is told in doc.js; every case is checked by D.wrong and by the tests.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({
    stroke: 'Acute ischemic stroke', ich: 'Bleeding inside the brain', hypogly: 'Low blood sugar (hypoglycemia)', migraine: 'Migraine without aura', auramig: 'Migraine with aura', tension: 'Tension-type headache',
    cluster: 'Cluster headache', braintumor: 'Brain tumor', tia: 'Transient ischemic attack', sah: 'Subarachnoid hemorrhage', rcvs: 'Reversible cerebral vasoconstriction (RCVS)', neckdis: 'Tear in a neck artery (dissection)',
    todd: 'Weakness after a seizure', bell: 'Bell palsy', bmening: 'Bacterial meningitis', vmening: 'Viral meningitis', hsvenc: 'Herpes encephalitis', flu: 'Influenza',
    gca: 'Giant cell arteritis', tmj: 'Jaw joint trouble (TMJ)', trigem: 'Trigeminal neuralgia', angleclos: 'Acute angle-closure glaucoma', pmr: 'Polymyalgia rheumatica alone',
  });
  D.add({
    id: 'migraine', kind: 'body', sys: 'nerves', level: 1, complaint: 'head', dx: 'migraine', who: { age: [22, 38], sex: 'any' }, triage: 2,
    open: ['Could we do this in the dark? Your lamp is shouting at me.', 'It is my head again. Half of it, to be exact.'],
    v: { hr: [70, 88], bp: [[116, 128], [72, 82]] }, num: { hrs: [5, 9], days: [2, 3] },
    ask: {
      onset: 'About {hrs} hours ago. It crept in and built up over an hour or two.', course: 'It grew at first. Now it just stays and pounds.', where: 'The left side, behind the eye. Last time it chose the right side.', feel: 'It thumps, in time with my heart.', spread: 'It stays on that half.', worse: 'Stairs, light and noise make it worse. A dark, quiet room helps, and so does sleep.', bad: 'An eight. I had to leave work.', again: 'Yes, every month or two, for years. Always the same story, and it is gone in a day.',
      sick: 'Very sick. I threw up once.', head: 'Yes. That is why I am hiding under this hat.', eyes: 'Light hurts. No zigzags, no blind spots, nothing double.', weight: 'My weight is the same. Today I cannot even look at lunch.', tired: 'The day after one of these I am wrung out like a sponge.', sleep: 'Badly this week. Too many late nights.',
      meds: 'Ibuprofen when it comes, {days} days a month at most. Today I took it late.', family: 'My mother has the same. She owns a special hat for it.', habits: 'Two coffees a day. I do not smoke.', life: 'Deadlines, short nights, and I skipped breakfast.',
    },
    exam: { look: 'Curled up, one paw over the left eye, asks for the light to be turned down.', eyes: 'Narrowed against the light. The pupils are equal and react. At the back of the eye, the edges of both optic discs are sharp.' },
    test: {},
    key: ['ask:onset', 'ask:again', 'ask:worse|ask:feel', 'ask:sick', 'exam:eyes', 'exam:stiff', 'exam:face|exam:power'], ok: ['test:preg'], skip: { 'test:cth': 'A familiar attack with a normal examination does not need a CT.', 'test:mrh': 'A familiar attack with a normal examination does not need an MRI.', 'test:lp': 'No fever, no stiff neck, no sudden start: there is nothing to look for in the spinal fluid.' },
    now: { good: ['pain'], bad: { thinner: 'There is no clot here, only a risk of bleeding.', antibiotic: 'There is no infection to treat.' } },
    dxs: [
      { id: 'tension', yes: ['ask:life'], no: ['ask:sick', 'ask:worse', 'ask:feel'], why: 'Pressing, on both sides, mild to moderate. It does not make you vomit, and stairs do not matter.' },
      { id: 'cluster', yes: ['ask:where'], no: ['ask:onset', 'exam:look', 'exam:eyes'], why: 'Also one-sided, around the eye, but it lasts 15 minutes to 3 hours, and the eye on that side waters and the nose runs.' },
      { id: 'sah', yes: ['ask:bad'], no: ['ask:onset', 'ask:again', 'exam:stiff'], why: 'That one strikes within seconds to minutes. This one took more than an hour to build and is an old acquaintance.' },
      { id: 'bmening', yes: ['ask:eyes'], no: ['ask:fever', 'exam:stiff', 'exam:alert'], why: 'Light hurts there too, but with fever, a stiff neck or a clouded mind.' },
      { id: 'auramig', yes: ['ask:family'], no: ['ask:eyes', 'ask:weak'], why: 'An aura would bring zigzags, blind spots, tingling or word trouble that fade again. There were none.' },
      { id: 'braintumor', yes: ['ask:sick'], no: ['ask:course', 'exam:eyes', 'exam:face'], why: 'Think of it when headaches are new, steadily worse, or come with nerve signs or swollen optic discs.' },
    ], miss: ['sah', 'bmening'],
    sev: { q: 'Which kind is it?', of: [{ t: 'Now and then, without an aura', ok: 1, why: 'An attack every month or two, and no zigzags, tingling or word trouble before it.' }, { t: 'Now and then, with an aura', why: 'Hurting in bright light is not an aura.' }, { t: 'Chronic', why: 'That means headache on 15 or more days a month, for more than three months.' }] },
    next: { q: 'What helps {name} best?', of: [
      { t: 'An anti-inflammatory with a triptan, something for the nausea, and next time take it early', ok: 1, why: 'Vomiting makes tablets unreliable, so a nose spray or an injection is worth a thought. First ask about heart disease, stroke, high pressure and pregnancy.' },
      { t: 'A triptan every day from now on', why: 'A triptan treats attacks. On ten or more days a month it can cause headaches of its own.' },
      { t: 'A head CT before any treatment', why: 'Without warning signs the scan finds nothing useful, and the pain goes on.' },
      { t: 'A dark room and patience, no medicine', why: 'The dark helps, but good medicine exists, and it works best early.' }] },
    back: '{name} is back, hat even lower. Same half, same thumping, same sick stomach as all the other times. Ask how the earlier ones went.',
    best: ['Ask how fast it started and whether it is familiar', 'Check the warning signs: fever, stiff neck, nerves, optic discs', 'No scan', 'Treat pain and nausea early'],
    learn: 'Two of these four: one-sided, pulsing, moderate to severe, worse with movement. Plus nausea, or trouble with both light and sound. After at least five attacks of 4 to 72 hours with a normal examination, this is a diagnosis you make by listening. Scans are for warning signs: a sudden start, a new headache after 50, fever, cancer or weak immunity, a changed pattern, or anything abnormal on examination.',
    point: 'A familiar, throbbing headache with nausea and a normal examination needs treatment, not a scan.',
    src: [{ t: 'Migraine Headache', by: 'StatPearls, NCBI Bookshelf', u: 'https://www.ncbi.nlm.nih.gov/books/NBK560787/' }, { t: 'Approach to Acute Headache in Adults', by: 'American Family Physician', y: 2013, u: 'https://www.aafp.org/pubs/afp/issues/2013/0515/p682.html' }, { t: 'Acute Migraine Treatment: Guidelines From the International Headache Society', by: 'American Family Physician', y: 2026, u: 'https://www.aafp.org/afp/2026/0200/practice-guidelines-acute-migraine-treatment' }],
    checked: { y: 2026, by: 2, note: 'Criteria, warning signs and treatment confirmed. The reason for the episodic kind now fits the patient, one attack every month or two.' },
  });

  D.add({
    id: 'stroke', kind: 'body', sys: 'nerves', level: 1, complaint: 'nerves', dx: 'stroke', who: { age: [62, 78], sex: 'any' }, triage: 1,
    open: ['I was buttering toast, and my left paw resigned.', 'My mouth is not doing what I tell it either.'],
    v: { t: [36.4, 36.9], hr: [82, 98], bp: [[152, 172], [84, 96]], rr: [14, 18], sat: [96, 98] }, num: { mins: [40, 70, -1] },
    ask: {
      onset: '{mins} minutes ago, all at once. I was perfectly fine when the toast popped up.', course: 'No better. The same since it started.', where: 'The left paw, the left leg and the left half of my face.', feel: 'It does not hurt. The paw is simply not listening.', spread: 'It all came together, face and arm and leg.', bad: 'Pain? None. That is the odd part.', again: 'No. Never like this.',
      weak: 'My left arm is a sandbag, and the leg drags.', dizzy: 'Nothing spins. I lean, because the left leg will not help.', throat: 'My tea went down the wrong way just now.', beat: 'It flutters some days. I thought it was love.', bleed: 'No, and no operations or falls lately.',
      past: 'High blood pressure.', meds: 'One pill for the blood pressure. No blood thinners.', habits: 'I smoked until I was fifty.', life: 'I live alone and do it all myself, even the roses.',
    },
    exam: {
      look: 'Awake, slumps to the left in the chair. The left corner of the mouth hangs.', alert: 'Awake. Knows the name, the place and the date, but pays no attention to the left paw.', face: 'The left mouth droops, but the forehead wrinkles on both sides. The eyes prefer to look right. The words are correct, but slurred.', power: 'The left arm sinks within seconds and the grip is weak. The left leg is weaker too. The right side is strong.', touch: 'Less feeling on the left. When both paws are touched together, only the right touch is noticed.', reflex: 'Present. The left big toe goes up, the right one goes down.', gait: 'Not safe. Even sitting, {name} tips to the left.', stand: 'Standing up is not safe now. It is measured lying down only.',
      heart: { a: 'Two sounds a beat. Mind the gaps between the beats.', snd: 'heart-irreg' }, pulses: 'Present in all four paws. No two gaps between beats are the same.',
    },
    test: { sugar: { glu: [104, 122] }, bmp: { glu: [104, 122] }, ecg: { pic: 'ecg-af' }, bnp: { bnp: [110, 190] }, cth: { say: 'Head CT without contrast, taken soon after the start.', pic: 'cth-ok' }, cthn: { say: 'The main trunk of the right middle cerebral artery stops abruptly. The other arteries are open. No aneurysm.' }, mrh: { say: 'Restricted diffusion in the territory of the right middle cerebral artery. No blood.' }, echo: { say: 'The left atrium is large. The left ventricle pumps well. The valves work. No fluid around the heart.' } },
    key: ['ask:onset', 'ask:meds', 'exam:face', 'exam:power', 'test:sugar', 'test:cth', 'test:cthn'], ok: ['test:ecg', 'test:cbc', 'test:bmp', 'test:coag', 'test:trop'], skip: { 'test:mrh': 'The start is known and the CT shows no blood. An hour in the scanner costs brain.', 'test:lp': 'A needle in the back only delays the treatment and makes it riskier.' },
    now: { good: ['stroke', 'monitor'], bad: { aspirin: 'Not before a scan has ruled out blood, and not just before clot-dissolving treatment.', thinner: 'Not before a scan has ruled out blood, and not in the first hours of a stroke.', bpdown: 'The pressure is under the limit for clot-dissolving treatment. The brain behind the clot needs it.', sugar: 'The glucose is not low. More sugar does not help this brain.' } },
    late: { stop: ['stroke'], at: 45, say: 'Not everything was ready in time, and brain was lost with every minute.' },
    dxs: [
      { id: 'ich', yes: ['ask:onset', 'exam:power', 'v'], no: ['test:cth'], why: 'At the bedside a bleed can look exactly the same. Only the scan tells them apart, so it comes before any treatment.' },
      { id: 'hypogly', yes: ['exam:power'], no: ['test:sugar', 'ask:meds'], why: 'Low sugar can copy a stroke. A drop of blood from a finger settles it in two minutes.' },
      { id: 'todd', yes: ['exam:power'], no: ['ask:onset', 'ask:faint', 'exam:alert'], why: 'Weakness can follow a seizure, but here there was no jerking, no gap in memory and no sleepiness.' },
      { id: 'auramig', yes: ['ask:spread'], no: ['ask:onset', 'ask:head'], why: 'An aura marches slowly over minutes and usually tingles or flickers. This was sudden and took function away.' },
      { id: 'bell', yes: ['exam:face'], no: ['exam:power'], why: 'There the forehead is weak too, and the arm and leg are fine.' },
      { id: 'tia', yes: ['ask:onset'], no: ['ask:course', 'exam:power'], why: 'That is a name for symptoms that are gone again. While they are here, treat it as a stroke.' },
    ], miss: ['ich', 'hypogly'],
    sev: { q: 'The CT shows no blood. Until when can a clot-dissolving drug be given without special scans?', of: [{ t: 'Within 4.5 hours of when {name} was last well', ok: 1, why: 'And every minute earlier saves more. {name} is well inside it.' }, { t: 'Within 24 hours', why: 'So late, treatment is for chosen patients only: mostly pulling out the clot, at times the drug, and always after special scans.' }, { t: 'Only within the first hour', why: 'The first hour is the best one, but the window is longer.' }] },
    next: { q: 'What now?', of: [
      { t: 'Clot-dissolving treatment without delay, and the thrombectomy team for the blocked artery', ok: 1, why: 'Both, side by side. A large blocked artery is best pulled open, and the drug does not wait for that.' },
      { t: 'Aspirin, a bed, and another look tomorrow', why: 'Aspirin has its place later. Now it would delay the treatment that can save the paw.' },
      { t: 'Wait for the infarct to show on the CT', why: 'When it shows, that brain is already lost. A clean early CT is good news, not a reason to doubt.' },
      { t: 'Bring the blood pressure down to normal first', why: 'It only has to be below 185 over 110 for the drug, and it is.' }] },
    back: '{name} is back. The left side is still weak, and the clean CT fooled somebody. Think of a CT taken in the first hour, and of the pulse.',
    best: ['Time last seen well, and blood thinners', 'Face, arms, speech', 'Glucose, then CT and CT angiogram at once', 'Stroke team, treatment within the window'],
    learn: 'A sudden loss of function on one side is a stroke until shown otherwise. Three things must be known before the clot is dissolved: when the patient was last well, the glucose, and that the scan shows no blood. An early CT is often normal in an ischemic stroke. The CT angiogram looks for a large blocked artery. The irregular pulse of atrial fibrillation is a likely source of this clot. Test the swallowing before any food or pills.',
    point: 'In a stroke, the clean early CT is not the end of the search. It is the green light.',
    src: [{ t: 'Top Things to Know: 2026 Guideline for the Early Management of Patients With Acute Ischemic Stroke', by: 'AHA/ASA', y: 2026, u: 'https://professional.heart.org/en/science-news/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-stroke/top-things-to-know' }, { t: 'Acute Stroke: Evaluation and Management', by: 'StatPearls, NCBI Bookshelf', y: 2023, u: 'https://www.ncbi.nlm.nih.gov/books/NBK535369/' }, { t: 'Treatment of Acute Ischemic Stroke: A Review', by: 'JAMA', y: 2026, u: 'https://jamanetwork.com/journals/jama/fullarticle/2856706' }],
    checked: { y: 2026, by: 2, note: 'Windows and pressure limit confirmed. Corrected: past 4.5 hours the drug is possible for chosen patients after special scans.' },
  });

  D.add({
    id: 'sah', kind: 'body', sys: 'nerves', level: 2, complaint: 'head', dx: 'sah', who: { age: [42, 60], sex: 'any' }, triage: 1,
    open: ['Somebody hit me on the back of the head. But nobody was there.', 'I was lifting the watermelon, and bang.'],
    v: { t: [36.6, 37.1], hr: [64, 78], bp: [[164, 178], [90, 100]], rr: [15, 19], sat: [96, 98] }, num: { hrs: [2, 3], mm: [5, 8] },
    ask: {
      onset: '{hrs} hours ago. It was at its worst before I could put the watermelon down.', course: 'A tiny bit less, but still terrible.', where: 'It began at the back. Now it is everywhere.', feel: 'Like a thunderclap inside my skull.', spread: 'Into my neck, slowly.', worse: 'Light and moving. Nothing makes it better.', bad: 'Ten. Eleven, if you have one.', again: 'I get headaches. Never one like this.', faint: 'Everything went black for a few seconds.', sick: 'I threw up right away.', head: 'Yes. The worst of my life.', eyes: 'I see one of everything, but the light hurts.', dizzy: 'Only when I sit up.', joints: 'My neck is getting sore.', weight: 'No, but lunch can wait today.',
      past: 'High blood pressure. I keep forgetting about it.', meds: 'A blood pressure pill, on good days.', family: 'My aunt had a burst vessel in her head.', habits: 'I smoke. Ten a day.',
    },
    exam: { look: 'Pale, lies very still with both paws on the head.', alert: 'Awake and clear. Knows the name, the place and the date, and wishes not to be asked again.', eyes: 'Narrowed in the light. The pupils are equal and react, and both lids are level.', stiff: 'It bends, but the last bit is slow and sore.', gait: 'Not tried. Sitting up already makes {name} sick.', stand: 'Standing up is not tried now. It is measured lying down only.' },
    test: {
      ecg: { pic: 'ecg-longqt' }, cbc: { wbc: [11.2, 13.6], neut: [70, 80] }, sugar: { glu: [132, 158] }, bmp: { glu: [132, 158] }, cth: { say: 'Head CT without contrast, less than six hours after the start.', pic: 'cth-sah' }, cthn: { say: 'A small pouch, {mm} mm across, where the two front arteries of the brain are joined. The neck arteries are smooth and open.' }, mrh: { say: 'Blood in the fluid spaces at the base of the brain. No infarct.' },
      lp: { say: 'Evenly bloody in all tubes. After spinning, the fluid on top is not yet yellow. Gram stain: no bacteria.', csfo: [22, 30], csfw: [30, 80], csfn: [55, 70], csfp: [70, 110], csfr: [22000, 56000] },
    },
    key: ['ask:onset', 'ask:bad|ask:head', 'ask:faint', 'exam:stiff', 'exam:alert', 'exam:eyes', 'test:cth', 'test:cthn'], ok: ['test:ecg', 'test:cbc', 'test:bmp', 'test:coag', 'test:trop', 'test:sugar'], skip: { 'test:lp': 'The CT within six hours has answered already, and the pressure in the head may be high.' },
    now: { good: ['surgeon', 'pain', 'monitor'], bad: { aspirin: 'It makes a bleeding vessel bleed longer.', thinner: 'It makes a bleeding vessel bleed longer.' } },
    late: { stop: ['surgeon'], at: 75, say: 'The vessel bled a second time, and not everything was ready.', v: { bp: [[188, 206], [100, 112]], hr: [52, 60], rr: [10, 13] } },
    dxs: [
      { id: 'migraine', yes: ['ask:sick', 'ask:eyes'], no: ['ask:onset', 'ask:again'], why: 'It builds up over an hour or more, and it comes again and again in the same way.' },
      { id: 'bmening', yes: ['exam:stiff', 'ask:eyes'], no: ['ask:fever', 'ask:onset'], why: 'It takes hours to days and brings fever.' },
      { id: 'ich', yes: ['ask:past', 'v'], no: ['exam:power', 'test:cth'], why: 'Blood in the brain itself usually takes away strength, feeling or speech. The CT shows where it is.' },
      { id: 'rcvs', yes: ['ask:onset'], no: ['test:cth', 'test:cthn'], why: 'Thunderclaps that often return over days, with arteries narrow in places like beads. No pouch.' },
      { id: 'neckdis', yes: ['ask:joints', 'ask:onset'], no: ['exam:eyes', 'test:cthn'], why: 'Pain in the neck and head after a strain, at times with a drooping lid. The angiogram would show the torn wall.' },
      { id: 'tension', yes: ['ask:joints'], no: ['ask:onset', 'ask:faint'], why: 'It never strikes in an instant, and it never knocks anybody out.' },
    ], miss: ['bmening', 'ich'],
    sev: { q: 'What is the greatest danger in the next 24 hours?', of: [{ t: 'A second bleed', ok: 1, why: 'The risk is highest on the first day. That is why the vessel is closed early.' }, { t: 'An infection', why: 'Nothing here is infected.' }, { t: 'None. The pain is already easing', why: 'The pain may ease, and the weak spot is still there.' }] },
    next: { q: 'What does {name} need now?', of: [
      { t: 'A neurosurgical center, the aneurysm closed early, nimodipine, and a steady blood pressure', ok: 1, why: 'By coil or by clip. Nimodipine by mouth lowers the risk that parts of the brain run short of blood in the days after.' },
      { t: 'Strong pain relief, and a clinic visit next week', why: 'The next bleed will not wait for an appointment.' },
      { t: 'A lumbar puncture to be sure', why: 'The CT shows it. The needle adds nothing now.' },
      { t: 'A triptan, because it looks like migraine', why: 'It narrows arteries, and it treats the wrong disease.' }] },
    back: '{name} is back, drowsier. The watermelon was not even heavy. Ask how many seconds it took until the pain was at its worst.',
    best: ['Ask how fast it peaked', 'CT at once, within six hours', 'CT angiogram for the source', 'Neurosurgeon, nimodipine, steady pressure'],
    learn: 'Ask every headache patient how long it took to reach its peak. Seconds to five minutes is a thunderclap and needs a scan today. Early on, the neck may still bend, because stiffness takes hours to come. A good CT within six hours of the start, read as normal by an expert, makes this very unlikely when the examination is normal too. After six hours it is not enough, and a lumbar puncture follows. The yellow color of old blood is most reliable from 12 hours after the start. The ECG may change, although the heart is not the cause.',
    point: 'Not how bad, but how fast: a headache at its peak within minutes needs a CT now.',
    src: [{ t: 'Subarachnoid haemorrhage caused by a ruptured aneurysm: diagnosis and management (NG228)', by: 'NICE', u: 'https://www.nice.org.uk/guidance/NG228/chapter/recommendations' }, { t: 'Subarachnoid Hemorrhage', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/professional/neurologic-disorders/stroke/subarachnoid-hemorrhage' }, { t: 'Management of Patients With Aneurysmal Subarachnoid Hemorrhage: Guidelines From the AHA and ASA', by: 'American Family Physician', y: 2024, u: 'https://www.aafp.org/afp/2024/0800/practice-guidelines-aneurysmal-subarachnoid-hemorrhage' }],
    checked: { y: 2026, by: 2, note: 'Six hour rule and early repair confirmed. Reworded what nimodipine does, and when a normal CT is enough.' },
  });

  D.add({
    id: 'bmening', kind: 'body', sys: 'nerves', level: 2, complaint: 'fever', dx: 'bmening', who: { age: [21, 44], sex: 'any' }, triage: 1,
    open: ['I am boiling and freezing. Please choose one for me.', 'My head is splitting, and I would rather not nod.'],
    v: { t: [38.9, 39.7], hr: [108, 122], bp: [[104, 116], [60, 70]], rr: [20, 24], sat: [96, 98] }, num: { hrs: [16, 24] },
    ask: {
      onset: 'About {hrs} hours ago. First my ear hurt for two days, then came the chills and the head.', course: 'Worse by the hour.', where: 'My whole head, and down the back of my neck.', feel: 'Like a tight helmet, from the inside.', spread: 'Down into my neck and back.', worse: 'Light, noise, and looking at my own belly.', bad: 'A nine.', fever: 'Yes. My teeth played the castanets last night.', weight: 'I have not eaten since yesterday.', tired: 'So tired. Was that the question?', sleep: 'All day, if you let me.',
      sick: 'I threw up twice.', thirst: 'Hardly anything today.', head: 'Yes, all over, like never before.', eyes: 'I see fine, but the light hurts.', dizzy: 'Wobbly, like a jelly in a hurry.', throat: 'A stuffy nose last week. Swallowing is fine.', joints: 'My neck and back ache.', around: 'My roommate had a cold.', shots: 'I think I missed a few. Nobody gave me stickers.', beat: 'It is going very fast.',
    },
    exam: { look: 'Flushed, eyes closed, lies on one side and holds the head quite still.', alert: 'Awake, but slow. Knows the name and the place, and needs a long moment for the date.', skin: 'Hot and a little damp. No spots and no bruises, also not under the paws.', eyes: 'Squeezed shut in the light. The pupils are equal and react. The optic discs have sharp edges.', ears: 'The right eardrum is red and bulges. The left one is grey.', stiff: 'The chin stops halfway to the chest. When the head is lifted, the knees come up by themselves.', heart: { a: 'Two sounds a beat, close together.', snd: 'heart-fast' }, gait: 'Slow and careful, with the head held still. The line is straight enough.', mouth: { a: 'Dry lips. The tonsils are small and clean.' } },
    test: {
      ecg: { pic: 'ecg-tachy' }, sugar: { glu: [112, 136] }, cbc: { wbc: [17, 23], neut: [86, 93] }, bmp: { na: [134, 138], cl: [99, 102], hco3: [22, 24], glu: [112, 136] }, crp: { crp: [160, 260], esr: [42, 70] }, gas: { ph: [7.45, 7.48], pco2: [31, 33], ghco3: [22, 23], lac: [1.6, 2.4] }, ddimer: { ddimer: [600, 1200] }, cort: { cort: [27, 38], acth: [35, 58] }, smear: { say: 'Many neutrophils, some of them young. The red cells and platelets look normal.', nopic: 1 }, iron: { fer: [320, 480], iron: [20, 30], tibc: [225, 245], tsat: [9, 12] }, cult: { say: 'After some hours, gram-positive cocci in pairs grow in both bottles.' }, mrh: { say: 'With contrast, a bright lining over the surface of the brain. The brain itself looks normal.' },
      lp: { say: 'Cloudy fluid. Gram stain: gram-positive cocci in pairs.', csfo: [28, 38], csfw: [1500, 4200], csfn: [88, 95], csfg: [12, 26], csfp: [180, 360], csfr: [0, 10] },
    },
    key: ['ask:onset|ask:course', 'ask:head', 'exam:stiff', 'exam:alert', 'exam:skin', 'exam:face|exam:power', 'test:cult', 'test:lp'], ok: ['test:cbc', 'test:crp', 'test:bmp', 'test:sugar', 'test:coag', 'test:gas', 'test:cth', 'test:hiv'], skip: { 'test:mrh': 'An hour in the scanner is an hour without knowing the germ.' },
    now: { good: ['antibiotic', 'steroid', 'isolate'], bad: { thinner: 'There is no clot to treat, and a needle has to go into the back.' } },
    late: { stop: ['antibiotic'], at: 60, say: 'The first hour passed without everything it needed, and the infection went on into the blood.', v: { t: [39.5, 40.1], hr: [126, 138], bp: [[86, 95], [46, 54]], rr: [26, 30] } },
    dxs: [
      { id: 'vmening', yes: ['exam:stiff', 'ask:head'], no: ['test:lp', 'exam:alert'], why: 'Usually milder. The fluid is clear, has fewer cells, and its glucose is normal.' },
      { id: 'hsvenc', yes: ['ask:fever', 'exam:alert'], no: ['exam:face', 'test:lp'], why: 'Strange behavior, trouble with words, seizures. If you suspect it, start the antiviral too.' },
      { id: 'sah', yes: ['ask:bad', 'exam:stiff'], no: ['ask:onset', 'ask:fever', 'test:lp'], why: 'It makes the neck stiff too, but it begins in an instant, and the fluid is bloody.' },
      { id: 'flu', yes: ['ask:fever', 'ask:joints'], no: ['exam:stiff', 'test:virus'], why: 'Fever, aches and a sore head, but the chin still reaches the chest.' },
      { id: 'migraine', yes: ['ask:eyes', 'ask:sick'], no: ['ask:fever', 'exam:stiff'], why: 'Light hurts there too. Fever and a stiff neck do not belong to it.' },
    ], miss: ['hsvenc', 'sah'],
    sev: { q: 'What does the spinal fluid tell you?', of: [{ t: 'Bacteria', ok: 1, why: 'Thousands of cells, nearly all neutrophils, high protein and very low glucose. The stain shows them.' }, { t: 'A virus', why: 'Then the cells are fewer, mostly lymphocytes later on, and the glucose is normal.' }, { t: 'A bleed', why: 'That would bring many thousands of red cells.' }] },
    next: { q: 'How do you go on?', of: [
      { t: 'Ceftriaxone with vancomycin, dexamethasone with the first dose, and a closely watched bed', ok: 1, why: 'This covers the usual germs at this age until the laboratory names one. The steroid goes in before or with the antibiotic.' },
      { t: 'Hold the antibiotics until the culture names the germ', why: 'That takes a day or more. The antibiotics belong in the first hour.' },
      { t: 'A CT first, antibiotics afterward', why: 'If a scan is needed, take the cultures and start treatment before it.' },
      { t: 'Antibiotic tablets for the ear, and home', why: 'The ear was where it started. Now it is around the brain.' }] },
    back: '{name} is back, sleepier and still hot. Bend the neck, gently, and think of what lies behind an infected ear.',
    best: ['Fever, headache, stiff neck, slow answers', 'Cultures and lumbar puncture at once', 'Steroid and antibiotics within the first hour', 'Masks until meningococcus is ruled out, or treated for 24 hours'],
    learn: 'Fever, headache, stiff neck and a clouded mind: often not all four are there, so do not wait for them. If the lumbar puncture would cause a delay, antibiotics go first. A scan comes before the needle when there are focal signs, a seizure, unequal pupils, swollen optic discs, weak immunity, or a mind that is clearly dimming. Above age 50 or with weak immunity, ampicillin is added for Listeria. Close contacts need a preventive antibiotic if it is meningococcus or Haemophilus type b.',
    point: 'Suspected bacterial meningitis: antibiotics within the hour, whatever else is still waiting.',
    src: [{ t: 'Meningitis (bacterial) and meningococcal disease: recognition, diagnosis and management (NG240)', by: 'NICE', y: 2024, u: 'https://www.nice.org.uk/guidance/ng240/resources/meningitis-bacterial-and-meningococcal-disease-recognition-diagnosis-and-management-pdf-66143949881029' }, { t: 'Aseptic and Bacterial Meningitis: Evaluation, Treatment, and Prevention', by: 'American Family Physician', y: 2017, u: 'https://www.aafp.org/afp/2017/0901/p314' }, { t: 'Aseptic and Bacterial Meningitis: Diagnosis, Treatment, and Prevention', by: 'American Family Physician', y: 2026, u: 'https://www.aafp.org/afp/2026/0300/aseptic-bacterial-meningitis' }, { t: 'Type and Duration of Precautions Recommended for Selected Infections and Conditions', by: 'CDC', u: 'https://cdc.gov/infection-control/hcp/isolation-precautions/appendix-a-type-duration.html' }],
    checked: { y: 2026, by: 2, note: 'Hour, steroid and drugs confirmed. Masks are for meningococcus until ruled out. Blood smear and iron now fit the infection.' },
  });

  D.add({
    id: 'gca', kind: 'body', sys: 'joints', level: 4, complaint: 'head', dx: 'gca', who: { age: [68, 80], sex: 'any' }, triage: 2,
    open: ['My jaw quits halfway through a sandwich. The dentist says my teeth are lovely.', 'And my head aches where the hat sits, so I changed the hat.'],
    v: { t: [37.2, 37.6], hr: [76, 90], bp: [[130, 144], [74, 84]] }, num: { weeks: [3, 6] },
    ask: {
      onset: 'It crept in, about {weeks} weeks ago.', course: 'A little worse every week.', where: 'Both temples, the right one more.', feel: 'A dull, steady ache. The skin is sore too.', spread: 'Over the scalp.', worse: 'Combing hurts. Chewing makes the jaw ache after a few bites, and when I stop, it stops.', bad: 'A five. I have had worse from hats.', again: 'No. I was never a headache person.', fever: 'A bit warm in the evenings. Some nights my pajamas are damp.', weight: 'My trousers have become too big. I am not very hungry.', tired: 'Yes. I nap after my nap.', sleep: 'Not on the right side. The pillow hurts.',
      head: 'Yes, for some weeks now.', eyes: 'Yesterday a grey curtain came down over my right eye. It went up after a few minutes. I cleaned my glasses.', joints: 'Shoulders and hips are stiff in the morning. It takes an hour until I can reach the cups.', throat: 'Swallowing is fine. Only the chewing is tiring.', past: 'High blood pressure. New lenses in both eyes.', meds: 'A blood pressure pill, and acetaminophen for the head. It hardly helps.',
    },
    exam: { look: 'Tired and a little thin. Flinches when the hat comes off.', eyes: 'Clear. The pupils are equal and react. Both eyes read the small letters today. The optic discs are pink with sharp edges.', pulses: 'Equal in all four paws. At the right temple there is a thick, knobby, tender cord with hardly any beat in it.', face: 'The face moves evenly, the eyes follow a finger, the speech is clear. The jaw opens wide without a click. After a minute of chewing gum, its muscles ache.', joints: 'Cool and not swollen. Both arms go up slowly and stiffly.', power: 'Full strength, though pushing up hurts the shoulders.' },
    test: { cbc: { wbc: [8.8, 10.8], hb: [10.2, 11.4], mcv: [83, 90], plt: [440, 560] }, crp: { crp: [58, 120], esr: [78, 105] }, lft: { alb: [3.1, 3.4] }, iron: { fer: [220, 420], iron: [32, 35], tibc: [215, 230], tsat: [14, 16] }, ddimer: { ddimer: [560, 980] }, tox: { say: 'Acetaminophen present at an ordinary level. Salicylate and alcohol not detected.' }, xray: { say: 'Jaw: the joints and the teeth look normal.' }, mrh: { say: 'No infarct and no lump. A few small spots, usual at this age.' } },
    key: ['ask:worse', 'ask:eyes', 'ask:joints', 'ask:again|ask:onset', 'exam:pulses', 'exam:eyes', 'test:crp'], ok: ['test:cbc', 'test:lft', 'test:bmp', 'test:sugar', 'test:cth'], skip: { 'test:lp': 'No stiff neck and no sudden start. The answer is in the temple, not in the back.' },
    now: { good: ['steroid'], bad: {} },
    late: { at: 120, say: 'The curtain came down over the right eye again, and this time it did not go up.' },
    dxs: [
      { id: 'tension', yes: ['ask:feel', 'ask:where'], no: ['ask:again', 'test:crp', 'exam:pulses'], why: 'The most common headache, but a first one at this age, with weight loss and a sore scalp, needs another name.' },
      { id: 'tmj', yes: ['ask:worse'], no: ['exam:face', 'test:crp'], why: 'It clicks, catches and hurts from the first bite. This jaw starts well and tires, like a leg with too little blood.' },
      { id: 'trigem', yes: ['ask:worse'], no: ['ask:feel'], why: 'Electric shocks for seconds, set off by touch. Not a dull ache for weeks.' },
      { id: 'angleclos', yes: ['ask:eyes', 'ask:head'], no: ['exam:eyes'], why: 'A red, hard, very painful eye with a wide pupil that does not react. This eye looks calm.' },
      { id: 'tia', yes: ['ask:eyes'], no: ['test:crp', 'exam:pulses'], why: 'A curtain for minutes is often a small clot from the neck. Above 50, always ask about head and jaw, and send the CRP and ESR.' },
      { id: 'pmr', yes: ['ask:joints', 'test:crp'], no: ['ask:worse', 'ask:eyes', 'exam:pulses'], why: 'The stiff shoulders and hips fit. The jaw, scalp and eye show that the arteries of the head are inflamed too.' },
    ], miss: ['tia', 'angleclos'],
    sev: { q: 'Is the sight in danger?', of: [{ t: 'Yes. The grey curtain was a warning', ok: 1, why: 'A few minutes without sight can come before blindness that stays. The good eyes of today are what you protect.' }, { t: 'No. Both eyes read well today', why: 'They read well until the artery closes.' }, { t: 'Only if the biopsy is positive', why: 'The danger comes from the disease, not from the report.' }] },
    next: { q: 'What do you do today?', of: [
      { t: 'High-dose glucocorticoid at once, into the vein because of the eye, an eye doctor today, and a biopsy within two weeks', ok: 1, why: 'The biopsy can still show it after two weeks of treatment. A lost eye does not come back.' },
      { t: 'The biopsy first, and treatment when it is positive', why: 'The sight can be gone before the report arrives.' },
      { t: 'A low dose of steroid for the stiff shoulders', why: 'Enough for the shoulders alone, and too little for arteries that feed the eyes.' },
      { t: 'A night guard for the teeth, and soft food', why: 'The dentist was right. The teeth are lovely.' }] },
    back: '{name} is back with the third hat. The jaw still tires, and the comb hurts. Feel the temple, and ask about yesterday\u2019s glasses.',
    best: ['A new headache after 50 is never ordinary', 'Ask about chewing, combing, sight, shoulders', 'Feel the temples, send ESR and CRP', 'Steroid today, biopsy after'],
    learn: 'Large and middle-sized arteries are inflamed, nearly always after 50. A jaw that aches with chewing and stops with rest, a sore scalp, a new headache, brief loss of sight or double vision, and stiff shoulders and hips are the clues. ESR and CRP are high in most patients, often with mild anemia and many platelets. The biopsy takes a long piece, because healthy parts lie between sick ones. A negative biopsy does not end the search: look at the large arteries too.',
    point: 'A new headache after 50, with a jaw that tires: treat today, prove it later.',
    src: [{ t: '2021 American College of Rheumatology/Vasculitis Foundation Guideline for the Management of Giant Cell Arteritis and Takayasu Arteritis', by: 'ACR', y: 2021, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12344528/' }, { t: 'Giant Cell Arteritis', by: 'MSD Manual Professional', y: 2026, u: 'https://www.msdmanuals.com/professional/musculoskeletal-and-connective-tissue-disorders/vasculitis/giant-cell-arteritis' }, { t: 'Practice points for ophthalmologists from the 2020 British Society for Rheumatology Giant Cell Arteritis guidelines', by: 'Eye', y: 2021, u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8027007' }],
    checked: { y: 2026, by: 2, note: 'Steroid today, eye doctor the same day and biopsy within two weeks confirmed. Iron numbers now agree with each other.' },
  });
});
