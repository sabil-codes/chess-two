// Dr. Hanan's office: the engine. Pure, shared by the server and the page (window.ZooDoc, Z.Doc): no clock, no chance of its own.
// A case is data (zoo/doc-cases-*.js, zoo/mind-*.js; its shape is told in CASES at the end of this comment). A visit is a case, a seed
// (the numbers, the patient) and a list of moves; `replay` gives the same visit from the same list, so the page plays it by itself and the
// server plays it again at the end, grades it and decides the hearts.
//   D.add(case)  D.dx({id: name})  D.bank(kind, {ask, exam, test})  D.kind(id, {...})      what the case files call
//   D.start(id, seed, who?, e?)  D.move(run, [what, ...])  D.replay(id, seed, who, log, e)      a visit (e: 2 since the patients differ; an older visit has none and gets the plain case)
//   D.see(run, 'ask:onset', n?)   what that finding is, with this visit's numbers, as it was the n-th time she looked (left out: the last time)
//   D.vitals(run)  D.state(run)   how the patient is now   D.odds(run)   what each finding did to each candidate   D.grade(run)   the marks, once it is done
//   (all cases at once: doc-all.js)
//   D.act(s, a, at, k)        the zoo's actions, type 'doc'     D.upgrade(s)     s.doc in an old save
// MOVES  ['tri', 1..3]  ['ask', id]  ['exam', id]  ['asks', [ids]]  ['test', [ids]]  ['wait', minutes, or 0 for the next result]  ['read', finding, choice]
//        ['now', id]  ['ddx', [ids]]  ['dx', id]  ['sev', i]  ['next', i]  ['follow', i]  ['x', id, value] (a step another kind of case brings along)
//        ask, exam and test may come again: after some minutes the answer can have changed.
// PHASES door (how urgent?) -> room (ask, examine, test, treat, think) -> sev -> next (what to do; the answer shows) -> follow -> done. After a wrong
//        diagnosis the patient comes back once. Nobody is ever lost here: a wrong or a late answer costs time and marks, and the medicine on an animal's card always works as well.
// TIME   Everything takes minutes. Tests are sent off and come back when they are due; she can go on meanwhile. run.w (0..1) is how far the illness has got
//        ahead of her: it grows to 1 at late.at while late.stop is not done, and shrinks once it is. run.b (0..1) is how far the patient has recovered.
//        Vital signs, answers, looks and tests follow both, and what she gave (tx). All of it is worked out from the moves alone.
// CASES  the shape of a case is told in CASES.md of the job and checked by D.wrong: id, kind ('body'), sys, level 1..5, complaint, dx, who, triage, open, v, num,
//        ask / exam / test, key, ok, skip, now {good, bad}, late {at, say, v, stop, mend, ask, exam, test}, tx {act: {min, say, v, raw, ask, exam, test}},
//        turn [{at, ask, exam, test}], dxs, miss, prior, lean, sev, next, follow, back, best, learn, point, src, vary [whole patients], mix [histories]
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZooDoc = make(); })(typeof self === 'undefined' ? this : self, function (){
  'use strict';
  const MIN = 6e4, DAY = 864e5;
  const hash = x => { let h = 2166136261 >>> 0; for (let i = 0; i < x.length; i++){ h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };
  const rng = seed => { let a = hash(String(seed)); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------- what a healthy adult's numbers are: [name, unit, low, high, decimals], or one line each for f and m ----------
  // The usual adult reference ranges in US units. A laboratory's own ranges differ a little.
  const REF = {
    wbc: ['White cells', '×10⁹/L', 4, 11, 1], hb: ['Hemoglobin', 'g/dL', { f: [12, 16], m: [13.5, 17.5] }, null, 1], mcv: ['MCV (red cell size)', 'fL', 80, 100, 0], plt: ['Platelets', '×10⁹/L', 150, 400, 0], neut: ['Neutrophils', '%', 45, 70, 0], lymph: ['Lymphocytes', '%', 20, 45, 0], eos: ['Eosinophils', '%', 0, 5, 0],
    na: ['Sodium', 'mEq/L', 136, 145, 0], k: ['Potassium', 'mEq/L', 3.5, 5, 1], cl: ['Chloride', 'mEq/L', 98, 106, 0], hco3: ['Bicarbonate', 'mEq/L', 23, 28, 0], bun: ['Urea nitrogen', 'mg/dL', 8, 20, 0], cr: ['Creatinine', 'mg/dL', { f: [0.5, 1.1], m: [0.7, 1.3] }, null, 1], glu: ['Glucose', 'mg/dL', 70, 139, 0], ca: ['Calcium', 'mg/dL', 8.6, 10.2, 1],
    alt: ['ALT', 'U/L', 10, 40, 0], ast: ['AST', 'U/L', 10, 40, 0], alp: ['Alkaline phosphatase', 'U/L', 30, 120, 0], bili: ['Bilirubin, total', 'mg/dL', 0.3, 1, 1], dbili: ['Bilirubin, direct', 'mg/dL', 0.1, 0.3, 1], alb: ['Albumin', 'g/dL', 3.5, 5.5, 1],
    lipase: ['Lipase', 'U/L', 10, 140, 0], trop: ['Troponin T, high-sensitivity', 'ng/L', 0, 14, 0], bnp: ['BNP', 'pg/mL', 0, 99, 0], ddimer: ['D-dimer', 'ng/mL FEU', 0, 499, 0], inr: ['INR', '', 0.8, 1.1, 1], ptt: ['aPTT', 's', 25, 35, 0], crp: ['CRP', 'mg/L', 0, 8, 0], esr: ['ESR', 'mm/h', { f: [0, 20], m: [0, 15] }, null, 0],
    ph: ['pH', '', 7.35, 7.45, 2], pco2: ['pCO₂', 'mm Hg', 35, 45, 0], po2: ['pO₂', 'mm Hg', 80, 100, 0], ghco3: ['Bicarbonate', 'mEq/L', 22, 26, 0], lac: ['Lactate', 'mmol/L', 0.5, 1.9, 1], ket: ['Ketones (beta-hydroxybutyrate)', 'mmol/L', 0, 0.5, 1],
    tsh: ['TSH', 'mIU/L', 0.5, 4, 1], ft4: ['Free T4', 'ng/dL', 0.8, 1.8, 1], fer: ['Ferritin', 'ng/mL', { f: [24, 150], m: [24, 300] }, null, 0], iron: ['Iron', 'µg/dL', 50, 150, 0], tibc: ['TIBC', 'µg/dL', 250, 400, 0], tsat: ['Transferrin saturation', '%', 20, 50, 0], b12: ['Vitamin B12', 'pg/mL', 200, 800, 0], fol: ['Folate', 'ng/mL', 4, 20, 0],
    retic: ['Reticulocytes', '%', 0.5, 1.5, 1], ldh: ['LDH', 'U/L', 80, 225, 0], hapto: ['Haptoglobin', 'mg/dL', 50, 200, 0], ibili: ['Bilirubin, indirect', 'mg/dL', 0.2, 0.7, 1], ck: ['Creatine kinase', 'U/L', { f: [30, 135], m: [55, 170] }, null, 0], urate: ['Uric acid', 'mg/dL', 2.5, 7, 1], a1c: ['Hemoglobin A1c', '%', 4, 5.6, 1],
    cort: ['Cortisol', 'µg/dL', 5, 25, 0], acth: ['ACTH', 'pg/mL', 10, 60, 0], posm: ['Osmolality, blood', 'mOsm/kg', 275, 295, 0], uosm: ['Osmolality, urine', 'mOsm/kg', 50, 1200, 0], una: ['Sodium, urine', 'mEq/L', 20, null, 0], pth: ['PTH', 'pg/mL', 10, 65, 0], mn: ['Metanephrine, free', 'nmol/L', 0, 0.49, 2], nmn: ['Normetanephrine, free', 'nmol/L', 0, 0.89, 2],
    csfw: ['CSF white cells', '/µL', 0, 5, 0], csfn: ['CSF neutrophils', '%', 0, 2, 0], csfg: ['CSF glucose', 'mg/dL', 40, 70, 0], csfp: ['CSF protein', 'mg/dL', 15, 45, 0], csfr: ['CSF red cells', '/µL', 0, 5, 0], csfo: ['Opening pressure', 'cm H₂O', 6, 20, 0],
    jw: ['Joint fluid white cells', '/µL', 0, 200, 0], jn: ['Joint fluid neutrophils', '%', 0, 25, 0], pef: ['Peak flow', '% of best', 80, 100, 0], fev: ['FEV₁/FVC', '%', 70, null, 0],
  };
  // what a healthy one usually shows, where the range of the laboratory is wider than that
  const TYP = { na: [137, 140], hco3: [24, 27], iron: [75, 130], tibc: [270, 350], a1c: [4.9, 5.5], cort: [15, 22], b12: [400, 700], fer: [60, 130], hapto: [80, 160], csfo: [10, 17], uosm: [300, 800], una: [40, 110], fev: [76, 84] };
  const VITAL = { t: ['Temperature', '°C', 36.1, 37.2, 1], hr: ['Heart rate', '/min', 60, 100, 0], sys: ['Blood pressure', 'mm Hg', 90, 129, 0], dia: ['', '', 60, 84, 0], rr: ['Breaths', '/min', 12, 20, 0], sat: ['Oxygen', '%', 95, 100, 0] };

  // children's hearts and breaths are faster: [age below, {vital: [low, high]}] (awake; the PALS tables)
  const YOUNG = [[3, { hr: [98, 140], rr: [22, 37], sys: [86, 106], dia: [42, 63] }], [6, { hr: [80, 120], rr: [20, 28], sys: [89, 112], dia: [46, 72] }], [12, { hr: [75, 118], rr: [18, 25], sys: [97, 120], dia: [57, 80] }]];
  const vitalOf = (k, age) => { const y = YOUNG.find(q => age < q[0]); return y && y[1][k] || [VITAL[k][2], VITAL[k][3]]; };

  // ---------- the banks: the same questions, looks and tests stand open in every case, so the list never gives anything away ----------
  // ask: [group, question, what somebody without that trouble says, minutes]. exam: [group, name, normal finding, minutes, {pic}].
  // test: [group, name, minutes, {rows: the numbers on the slip, say: the normal words, pic: the normal picture, heavy: costs more to waste}]
  const BANK = {};
  const bank = (kind, b) => { const o = BANK[kind] = BANK[kind] || { ask: {}, exam: {}, test: {} }; for (const k of ['ask', 'exam', 'test']) Object.assign(o[k], b[k] || {}); return o; };
  bank('body', {
    ask: {
      onset: ['The trouble', 'When did it start, and how?', 'A little while ago. I did not write it down.', 1], course: ['The trouble', 'Is it getting better or worse?', 'About the same, I think.', 1], where: ['The trouble', 'Show me where it is.', 'Nowhere in particular.', 1], feel: ['The trouble', 'What does it feel like?', 'Hard to say. Just not right.', 1], spread: ['The trouble', 'Does it go anywhere else?', 'No, it stays put.', 1], worse: ['The trouble', 'What makes it better or worse?', 'Nothing I have noticed.', 1], bad: ['The trouble', 'How bad is it, from 0 to 10?', 'It bothers me, but I manage.', 1], again: ['The trouble', 'Have you had this before?', 'No, this is new.', 1],
      fever: ['All over', 'Any fever, chills or night sweats?', 'No. Not hot, not cold.', 1], weight: ['All over', 'Has your weight or appetite changed?', 'No. Lunch is still my favorite.', 1], tired: ['All over', 'Are you more tired than usual?', 'No more than anybody.', 1], sleep: ['All over', 'How do you sleep?', 'Like a log. A small, furry log.', 1],
      chest: ['Chest', 'Any chest pain?', 'No.', 1], breath: ['Chest', 'Short of breath?', 'No, I breathe just fine.', 1], cough: ['Chest', 'Any cough? Anything coming up?', 'No cough.', 1], beat: ['Chest', 'Does your heart race or skip?', 'Not that I noticed.', 1], faint: ['Chest', 'Have you fainted or nearly fainted?', 'No, never.', 1],
      sick: ['Tummy', 'Any nausea or vomiting?', 'No. Everything stays where I put it.', 1], stool: ['Tummy', 'Any change in your stools? Any blood?', 'No, all normal. Thank you for asking.', 1], wee: ['Tummy', 'Any change when you pass water?', 'No, nothing new there.', 1], thirst: ['Tummy', 'How much do you drink?', 'The usual.', 1],
      head: ['Head and nerves', 'Any headache?', 'No headache.', 1], eyes: ['Head and nerves', 'Any trouble with your eyes?', 'No, I see you perfectly well.', 1], weak: ['Head and nerves', 'Any weakness, numbness or tingling?', 'No. All paws are working.', 1], dizzy: ['Head and nerves', 'Dizzy or unsteady?', 'No, steady as a table.', 1], throat: ['Head and nerves', 'A sore throat, trouble swallowing or a stuffy nose?', 'No, my throat is fine.', 1],
      skin: ['Outside', 'Any rash or itching?', 'No rash.', 1], joints: ['Outside', 'Any painful or swollen joints? Back pain?', 'No, nothing creaks.', 1], bleed: ['Outside', 'Do you bruise or bleed easily?', 'No.', 1], swell: ['Outside', 'Any swelling?', 'No, my feet are their usual size.', 1],
      past: ['Background', 'Any illnesses or operations before?', 'No, never anything serious.', 1], meds: ['Background', 'Which medicines do you take?', 'None.', 1], allergy: ['Background', 'Any allergies?', 'None that I know of.', 1], family: ['Background', 'Does anything run in the family?', 'Only big ears.', 1], habits: ['Background', 'Do you smoke, drink or use anything else?', 'No, none of that.', 1], travel: ['Background', 'Any travel, bites or time outdoors?', 'No, I have been at home.', 1], around: ['Background', 'Is anybody around you ill?', 'No, everyone is well.', 1], life: ['Background', 'Tell me about your days: work, home, sport.', 'Quiet days. Naps, snacks, a walk.', 1], cycle: ['Background', 'Partners, periods, could you be pregnant?', 'Nothing to tell there.', 1], shots: ['Background', 'Are your vaccines up to date?', 'Yes, all of them. I got stickers.', 1],
    },
    exam: {
      look: ['First look', 'General look', 'Comfortable, a good color, sits up and chats.', 1], alert: ['First look', 'Alertness and orientation', 'Wide awake. Knows the name, the place and the date.', 1], skin: ['First look', 'Skin, under the fur', 'Warm and dry. No rash, no bruises.', 1, { pic: 'skin-ok' }], hands: ['First look', 'Paws and nails', 'Warm. The nail beds pink up within two seconds.', 1],
      eyes: ['Head and neck', 'Eyes', 'Clear and white, pink inside the lids. The pupils are equal and react to light.', 1], mouth: ['Head and neck', 'Mouth and throat', 'Pink and moist. The tonsils are small and clean.', 1, { pic: 'throat-ok' }], ears: ['Head and neck', 'Ears', 'Both eardrums are grey and shiny.', 1], neck: ['Head and neck', 'Neck: glands and thyroid', 'No swollen glands. The thyroid is not enlarged.', 1], stiff: ['Head and neck', 'Does the neck bend?', 'It bends easily, chin to chest.', 1],
      jvp: ['Chest', 'Neck veins', 'Not raised.', 1], heart: ['Chest', 'Listen to the heart', 'Two sounds a beat.', 2, { snd: 'heart-ok' }], lungs: ['Chest', 'Listen to the lungs', 'Air moves in and out on both sides.', 2, { snd: 'lung-ok' }], tap: ['Chest', 'Tap the chest', 'The same hollow note on both sides.', 1],
      belly: ['Belly', 'Feel the belly', 'Soft. It does not hurt anywhere.', 2], rebound: ['Belly', 'Press slowly, let go quickly', 'No pain on letting go. The muscles stay soft.', 1], murphy: ['Belly', 'Press under the right ribs, breathe in', 'A full breath in, no catch.', 1], bowel: ['Belly', 'Listen to the belly', 'Gurgles every few seconds.', 1], organs: ['Belly', 'Liver and spleen', 'Neither can be felt.', 1], flank: ['Belly', 'Tap over the kidneys', 'It does not hurt on either side.', 1],
      pulses: ['Arms and legs', 'Pulses', 'Present and equal in all four paws.', 1], legs: ['Arms and legs', 'Legs: swelling, calves', 'No swelling. The calves are soft and the same size.', 1], joints: ['Arms and legs', 'Joints', 'Cool, not swollen, and they move freely.', 2],
      face: ['Nerves', 'Face, eye movements, speech', 'The face moves evenly, the eyes follow a finger, the speech is clear.', 2], power: ['Nerves', 'Strength', 'Full strength in all four limbs.', 2], touch: ['Nerves', 'Feeling', 'A light touch and a vibrating fork are felt everywhere.', 2], reflex: ['Nerves', 'Reflexes', 'Present and equal. The toes go down.', 1], gait: ['Nerves', 'Walking and balance', 'Walks a straight line, and stands steady with closed eyes.', 1],
      stand: ['At the bedside', 'Blood pressure lying and standing', 'It hardly changes on standing up.', 3],
    },
    test: {
      sugar: ['At the bedside', 'Fingerstick glucose', 2, { rows: ['glu'] }], ecg: ['At the bedside', 'ECG', 8, { say: '12-lead ECG.', pic: 'ecg-ok' }], dip: ['At the bedside', 'Urine dipstick', 5, { say: 'No blood, protein, glucose, ketones, nitrite or leukocyte esterase.' }], preg: ['At the bedside', 'Pregnancy test', 5, { say: 'Negative.' }], pef: ['At the bedside', 'Peak flow', 4, { rows: ['pef'] }], strep: ['At the bedside', 'Rapid strep test', 10, { say: 'Negative.' }], virus: ['At the bedside', 'Flu and COVID swab', 15, { say: 'Negative for influenza A, influenza B and SARS-CoV-2.' }], fob: ['At the bedside', 'Stool test for blood', 5, { say: 'Negative.' }],
      cbc: ['Blood', 'Blood count', 30, { rows: ['wbc', 'neut', 'hb', 'mcv', 'plt'] }], bmp: ['Blood', 'Salts, kidneys, glucose', 30, { rows: ['na', 'k', 'cl', 'hco3', 'bun', 'cr', 'glu', 'ca'] }], lft: ['Blood', 'Liver panel', 30, { rows: ['alt', 'ast', 'alp', 'bili', 'dbili', 'alb'] }], lipase: ['Blood', 'Lipase', 30, { rows: ['lipase'] }], trop: ['Blood', 'Troponin', 35, { rows: ['trop'] }], bnp: ['Blood', 'BNP', 35, { rows: ['bnp'] }], ddimer: ['Blood', 'D-dimer', 35, { rows: ['ddimer'] }], coag: ['Blood', 'Clotting', 30, { rows: ['inr', 'ptt'] }], crp: ['Blood', 'CRP and ESR', 35, { rows: ['crp', 'esr'] }], gas: ['Blood', 'Blood gas and lactate', 6, { rows: ['ph', 'pco2', 'po2', 'ghco3', 'lac'] }], ketone: ['Blood', 'Ketones', 6, { rows: ['ket'] }], cult: ['Blood', 'Blood cultures', 60, { say: 'No growth so far. The bottles stay in the incubator for days.' }],
      smear: ['Blood, special', 'Blood smear', 40, { say: 'Under the microscope.', pic: 'smear-ok' }], hemo: ['Blood, special', 'Hemolysis tests', 45, { rows: ['retic', 'ldh', 'hapto', 'ibili'], say: 'Direct antiglobulin (Coombs) test negative.' }], iron: ['Blood, special', 'Iron studies', 45, { rows: ['fer', 'iron', 'tibc', 'tsat'] }], vits: ['Blood, special', 'Vitamin B12 and folate', 45, { rows: ['b12', 'fol'] }], thy: ['Blood, special', 'Thyroid tests', 45, { rows: ['tsh', 'ft4'] }], ck: ['Blood, special', 'Creatine kinase', 35, { rows: ['ck'] }], a1c: ['Blood, special', 'Hemoglobin A1c', 40, { rows: ['a1c'] }], urate: ['Blood, special', 'Uric acid', 35, { rows: ['urate'] }], cort: ['Blood, special', 'Morning cortisol and ACTH', 60, { rows: ['cort', 'acth'] }], pth: ['Blood, special', 'Parathyroid hormone', 60, { rows: ['pth'] }], metan: ['Blood, special', 'Free metanephrines, plasma', 60, { rows: ['mn', 'nmn'] }], osm: ['Blood, special', 'Osmolality and urine sodium', 45, { rows: ['posm', 'uosm', 'una'] }],
      ana: ['Germs and antibodies', 'Autoantibodies', 90, { say: 'Antinuclear antibody (ANA) negative. Rheumatoid factor and anti-CCP negative.' }], mono: ['Germs and antibodies', 'Mononucleosis test', 15, { say: 'Heterophile antibody test negative.' }], lyme: ['Germs and antibodies', 'Lyme antibodies', 90, { say: 'Negative.' }], malaria: ['Germs and antibodies', 'Malaria smear and rapid test', 40, { say: 'No parasites seen. Rapid antigen test negative.', pic: 'smear-ok' }], hiv: ['Germs and antibodies', 'HIV antigen and antibody', 45, { say: 'Negative.' }], hep: ['Germs and antibodies', 'Hepatitis tests', 60, { say: 'No sign of hepatitis A, B or C infection.' }], ucult: ['Germs and antibodies', 'Urine microscopy and culture', 45, { say: 'No white cells, red cells or casts. The culture takes a day or two.' }], tox: ['Germs and antibodies', 'Drug and poison screen', 40, { say: 'Nothing found. Acetaminophen, salicylate and alcohol not detected.' }],
      cxr: ['Pictures', 'Chest X-ray', 15, { say: 'Chest, from the front.', pic: 'cxr-ok' }], xray: ['Pictures', 'X-ray of the sore part', 15, { say: 'No break. The joint spaces are kept.' }], usb: ['Pictures', 'Ultrasound, belly', 30, { say: 'Liver, gallbladder, bile ducts, kidneys and pelvis look normal. No free fluid.' }], usl: ['Pictures', 'Ultrasound, leg veins', 30, { say: 'The veins squeeze flat everywhere: no clot.' }], echo: ['Pictures', 'Echocardiogram', 35, { say: 'Normal chambers and valves. The left ventricle pumps well. No fluid around the heart.' }], cth: ['Pictures', 'CT, head, no contrast', 25, { say: 'Head CT without contrast.', pic: 'cth-ok', heavy: 1 }], cta: ['Pictures', 'CT angiogram, chest', 40, { say: 'No clot in the lung arteries. The aorta is normal.', heavy: 1 }], ctb: ['Pictures', 'CT, belly', 45, { say: 'Nothing abnormal in the belly or pelvis.', heavy: 1 }], cthn: ['Pictures', 'CT angiogram, head and neck', 35, { say: 'All arteries open. No aneurysm.', heavy: 1 }], mrh: ['Pictures', 'MRI, brain', 60, { say: 'Normal.', heavy: 1 }], mrs: ['Pictures', 'MRI, spine', 60, { say: 'No pressure on the cord or the nerve roots.', heavy: 1 }],
      lp: ['Procedures', 'Lumbar puncture', 40, { rows: ['csfo', 'csfw', 'csfn', 'csfg', 'csfp', 'csfr'], say: 'Clear fluid. Gram stain: no bacteria.', heavy: 1 }], jtap: ['Procedures', 'Joint fluid', 30, { rows: ['jw', 'jn'], say: 'Clear, straw-colored. No crystals. Gram stain: no bacteria.', heavy: 1 }], spiro: ['Procedures', 'Spirometry', 20, { rows: ['fev'], say: 'Normal volumes.' }], scope: ['Procedures', 'Upper endoscopy', 60, { say: 'Normal gullet, stomach and duodenum.', heavy: 1 }], colon: ['Procedures', 'Colonoscopy', 90, { say: 'Normal.', heavy: 1 }], nerve: ['Procedures', 'Nerve and muscle tests', 60, { say: 'Nerve conduction and muscle tests normal.', heavy: 1 }], marrow: ['Procedures', 'Bone marrow', 120, { say: 'Normal marrow.', heavy: 1 }],
    },
  });
  // what can be done before anything is certain. In every case the whole list is there
  const NOW = {
    oxygen: 'Give oxygen', fluids: 'Start IV fluids', sugar: 'Give sugar', epi: 'Give epinephrine', nebs: 'Give an inhaled bronchodilator', steroid: 'Give a steroid', aspirin: 'Give aspirin', antibiotic: 'Start antibiotics, cultures first if quick', thinner: 'Start a blood thinner', needle: 'Decompress the chest with a needle', blood: 'Order blood for transfusion', insulin: 'Start insulin', bpdown: 'Lower the blood pressure', pain: 'Treat the pain', isolate: 'Put on masks and isolate', surgeon: 'Call the surgeon', heartteam: 'Call the heart team', stroke: 'Call the stroke team', monitor: 'Put on a heart monitor', breathing: 'Call for help with the breathing', stop: 'Stop a medicine', diuretic: 'Give a diuretic',
    upright: 'Sit the patient up', rate: 'Slow the heart with a medicine', shock: 'Shock the heart back into rhythm', pressor: 'Support the blood pressure with a drip', calcium: 'Give calcium into the vein', potassium: 'Give potassium', thiamine: 'Give thiamine (vitamin B1)', antiviral: 'Start an antiviral', reverse: 'Reverse the blood thinner', antidote: 'Give an antidote', npo: 'Nothing by mouth', eyedoc: 'Call the eye doctor', strongsalt: 'Give strong salt water into the vein', catheter: 'Put in a bladder catheter', dialysis: 'Arrange dialysis', antimal: 'Start malaria treatment', plasma: 'Arrange plasma exchange',
  };
  // what an act does to the vital signs when it works: minutes until it shows, changes (never past healthy, unless raw)
  const EFF = {
    oxygen: { min: 3, v: { sat: 5 } }, fluids: { min: 30, v: { sys: 12, dia: 5, hr: -10 } }, sugar: { min: 10 }, epi: { min: 5, v: { sys: 18, sat: 3 }, raw: { hr: 6 } }, nebs: { min: 15, v: { sat: 2, rr: -4 }, raw: { hr: 6 } }, steroid: { min: 240 }, aspirin: { min: 30 }, antibiotic: { min: 180, v: { t: -0.6, hr: -8 } }, thinner: { min: 60 }, needle: { min: 2 }, blood: { min: 60, v: { sys: 10, hr: -10 } }, insulin: { min: 60 },
    bpdown: { min: 15, raw: { sys: -28, dia: -14 } }, pain: { min: 20, v: { hr: -8, rr: -2, sys: -4 } }, isolate: { min: 1 }, surgeon: { min: 15 }, heartteam: { min: 15 }, stroke: { min: 10 }, monitor: { min: 1 }, breathing: { min: 10, v: { sat: 5, rr: -4 } }, stop: { min: 60 }, diuretic: { min: 30, v: { rr: -4, sat: 2 } }, upright: { min: 2, v: { rr: -2, sat: 1 } }, rate: { min: 15 }, shock: { min: 1 }, pressor: { min: 5, v: { sys: 20, dia: 10 } }, calcium: { min: 3 }, potassium: { min: 60 }, thiamine: { min: 60 }, antiviral: { min: 240 }, reverse: { min: 30 }, antidote: { min: 10 }, npo: { min: 1 }, eyedoc: { min: 15 }, strongsalt: { min: 20 }, catheter: { min: 5 }, dialysis: { min: 120 }, antimal: { min: 240 }, plasma: { min: 240 },
  };
  // what she sees when an act works and the case has no words of its own
  const EFFECT = {
    oxygen: 'The oxygen is flowing.', fluids: 'The first bag is in.', sugar: 'The sugar is in.', epi: 'The epinephrine is in, and the heart beats faster.', nebs: 'The mist is breathed in to the last drop.', steroid: 'The steroid is in. It needs hours.', aspirin: 'The aspirin is chewed and swallowed.', antibiotic: 'The antibiotics are in. They need hours to days, not minutes.', thinner: 'The blood thinner is in.', needle: 'The needle is out again. Nothing much came through it.', blood: 'The blood is on its way from the bank.', insulin: 'The insulin is running. Check glucose and potassium again soon.', bpdown: 'The pressure is coming down.', pain: 'The pain lets go a little.', isolate: 'Masks on, door closed.', surgeon: 'The surgeon has been told and wants to hear what you find.', heartteam: 'The heart team has been told and wants to hear what you find.', stroke: 'The stroke team has been told and wants to hear what you find.', monitor: 'The monitor beeps along. You see every beat now.', breathing: 'Somebody who is good with airways stands beside the bed.', stop: 'The medicine is stopped. What was taken still has to wear off.', diuretic: 'The bladder fills.',
    upright: 'Sitting up. The pillow approves.', rate: 'The medicine to slow the heart is in.', shock: 'The shock was given.', pressor: 'The drip is running, and the pressure is watched every minute.', calcium: 'The calcium is in.', potassium: 'The potassium is running, slowly.', thiamine: 'The thiamine is in.', antiviral: 'The first dose of the antiviral is in.', reverse: 'The reversal is in.', antidote: 'The antidote is in.', npo: 'No food, no drink. The stomach grumbles about it.', eyedoc: 'The eye doctor is on the way.', strongsalt: 'The first portion of strong salt water is in. Check the sodium again.', catheter: 'The catheter is in, and a little clear urine runs.', dialysis: 'The dialysis team gets a machine ready.', antimal: 'The first dose is in. The parasites need a day or two to go.', plasma: 'The plasma team gets the machine ready.',
  };
  const COMPLAINTS = { chest: 'Chest pain', breath: 'Short of breath', belly: 'Belly pain', head: 'Headache', nerves: 'Weak, numb or confused', tired: 'Tired all the time', fever: 'Fever', skin: 'Something on the skin', joint: 'A sore joint or limb', heart: 'A racing heart or a faint', water: 'Trouble passing water', throat: 'Sore throat', weight: 'Losing or gaining weight' };
  const SYS = { heart: 'Heart', lungs: 'Lungs', belly: 'Belly', kidney: 'Kidneys and water', nerves: 'Brain and nerves', blood: 'Blood', hormone: 'Hormones', germs: 'Infections', skin: 'Skin and allergy', joints: 'Joints and immune system' };
  const TRIAGE = [null, 'Now. This cannot wait', 'Today, and soon', 'Can wait its turn'];
  const LEVELS = [null, 'By the book', 'A bit more to it', 'Look-alikes', 'Misleading', 'Rare and tricky'];

  // what each test, look, question and act is good for and where it misleads (doc-facts.js)
  const FACTS = {}, facts = o => { for (const k of Object.keys(o)) FACTS[k] = Object.assign(FACTS[k] || {}, o[k]); };

  // ---------- the lists that the case files fill ----------
  const CASES = [], BY = Object.create(null), DX = Object.create(null), KIND = { body: { name: 'Body', bank: 'body' } };
  function add(c){ c.kind = c.kind || 'body'; if (BY[c.id]) throw new Error('two cases are called ' + c.id); BY[c.id] = c; CASES.push(c); return c; }
  const dx = o => Object.assign(DX, o);
  // the page starts with a short list (doc-index.js) and fetches a case when somebody comes in: `index` takes the list, `whole` lays the full case over its line
  const LINE = ['id', 'kind', 'sys', 'level', 'complaint', 'dx', 'who', 'point'];
  const index = l => { dx(l.dx); for (const c of l.cases) if (!BY[c.id]) add(Object.assign({}, c, { dxs: c.dxs.map(id => ({ id })), stub: true })); };
  const lines = () => ({ dx: Object.assign({}, DX), cases: CASES.filter(c => c.kind === 'body').map(c => { const o = {}; for (const k of LINE) o[k] = c[k]; o.dxs = c.dxs.map(d => d.id); return o; }) });
  const whole = c => { const o = BY[c && c.id]; if (!o) return add(Object.assign({}, c)); if (o.stub){ delete o.stub; Object.assign(o, c); } return o; };
  const kind = (id, o) => { KIND[id] = Object.assign({ name: id, bank: id }, KIND[id], o); if (o.banks) bank(KIND[id].bank, o.banks); };
  const bankOf = c => BANK[KIND[c.kind].bank] || BANK.body;
  // every diagnosis that is ever thought of with this complaint: the shelf she picks from
  function shelf(c){ const l = new Set(c.dxs.map(d => d.id)); l.add(c.dx); for (const o of CASES) if (o.kind === c.kind && o.complaint === c.complaint) for (const d of [o.dx, ...o.dxs.map(d => d.id)]) l.add(d); for (const o of CASES) if (l.size < 12 && o.kind === c.kind && o.sys === c.sys) l.add(o.dx); return [...l].sort((a, b) => (DX[a] || a).localeCompare(DX[b] || b)); }
  const allDx = k => { const l = new Set(); for (const o of CASES) if (o.kind === k){ l.add(o.dx); for (const d of o.dxs) l.add(d.id); } return [...l].sort((a, b) => (DX[a] || a).localeCompare(DX[b] || b)); };

  // ---------- one visit ----------
  const roundTo = (v, d) => { if (Math.abs(v) >= 2000) return Math.round(v / 100) * 100; const p = Math.pow(10, d || 0); return Math.round(v * p) / p; };
  const inside = (r, k, d) => { const q = rng(r + ':' + k)(); return z => roundTo(z[0] + (z[1] - z[0]) * q, d); };
  const refOf = (id, sex) => { const r = REF[id], b = r[2] && typeof r[2] === 'object' ? r[2][sex === 'f' ? 'f' : 'm'] : [r[2], r[3]]; return { n: r[0], u: r[1], lo: b[0], hi: b[1], d: r[4] }; };
  function patient(c, seed, who){
    const r = rng(seed + ':who'), w = Object.assign({}, who), a = c.who && c.who.age || [20, 50], sx = c.who && c.who.sex;
    w.age = Math.round(a[0] + (a[1] - a[0]) * r()); { const q = r(); w.sex = sx === 'f' || sx === 'm' ? sx : (who && who.sp == null && who.name && who.kind && !who.guest ? rng('sex:' + who.kind + who.name)() : q) < 0.5 ? 'f' : 'm'; } // somebody who lives in the zoo stays the same at every visit
     w.any = sx !== 'f' && sx !== 'm';
    w.stage = w.age < 13 ? 0 : w.age < 20 ? 1 : 2; w.line = Math.floor(r() * 1e6); return w;
  }
  // ---------- patients differ ----------
  // `vary` are whole patients of the same illness (another age, another way it shows, milder or worse), `mix` are histories that go with any of them unless they
  // say `not`. Both lay their own words and numbers over the case; every pair is checked by D.wrong and the tests. null in ask, exam or test: healthy after all.
  const made = new Map(), LAY = ['ask', 'exam', 'test', 'num', 'v', 'skip', 'lean', 'leanWhy', 'prior', 'tx', 'who', 'near', 'quick'];
  function lay(c, o){
    if (!o) return c; const n = Object.assign({}, c); for (const k of Object.keys(o)){
      if (['id', 'w', 'not', 'only', 'tell', 'keyAdd', 'keyCut', 'okAdd', 'missAdd', 'dxs', 'now', 'late', 'dxsAdd'].includes(k)) continue;
      if (LAY.includes(k)){ n[k] = Object.assign({}, c[k], o[k]); for (const q of Object.keys(n[k])) if (n[k][q] === null) delete n[k][q]; } else n[k] = o[k];
    }
    if (o.now) n.now = { good: o.now.good || (c.now || {}).good || [], bad: Object.assign({}, (c.now || {}).bad, o.now.bad) }; if (n.now) for (const q of Object.keys(n.now.bad || {})) if (n.now.bad[q] === null){ n.now = Object.assign({}, n.now, { bad: Object.assign({}, n.now.bad) }); delete n.now.bad[q]; }
    if (o.late === null) delete n.late; else if (o.late){ n.late = Object.assign({}, c.late, o.late); for (const q of ['ask', 'exam', 'test']) if (c.late && c.late[q] && o.late[q]) n.late[q] = Object.assign({}, c.late[q], o.late[q]); }
    if (o.dxs || o.dxsAdd) n.dxs = [...c.dxs.map(d => o.dxs && o.dxs[d.id] ? Object.assign({}, d, o.dxs[d.id]) : d), ...(o.dxsAdd || [])];
    const cut = new Set(o.keyCut || []); if (o.keyAdd || o.keyCut) n.key = [...n.key.filter(k => !cut.has(k)), ...(o.keyAdd || [])]; if (o.okAdd) n.ok = [...(n.ok || []), ...o.okAdd]; if (o.missAdd) n.miss = [...(n.miss || []), ...o.missAdd]; return n;
  }
  const fits = (c, v, m) => { const id = v < 0 ? 'base' : c.vary[v].id, q = c.mix && c.mix[m]; return m < 0 || !(q.not || []).includes(id) && (!q.only || q.only.includes(id)); };
  function resolve(c, v = -1, m = -1){ if (v < 0 && m < 0) return c; const key = c.id + '/' + v + '/' + m; if (!made.has(key)){ const n = lay(lay(c, v < 0 ? null : c.vary[v]), m < 0 ? null : c.mix[m]); n.base = c; n.way = [v, m]; made.set(key, n); } return made.get(key); }
  // every patient a case can be: [[vary, mix], ...]
  const ways = c => { const l = []; for (let v = -1; v < (c.vary || []).length; v++) for (let m = -1; m < (c.mix || []).length; m++) if (fits(c, v, m)) l.push([v, m]); return l; };
  const anySex = c => !(c.who && ['f', 'm'].includes(c.who.sex));
  function pickWay(c, seed, who){
    const r = rng(seed + ':way'), own = !!who && !who.sp, V = [-1, ...(c.vary || []).map((_, i) => i)].filter(i => !own || !anySex(c) || anySex(resolve(c, i))), w = V.map(i => i < 0 ? 1 : c.vary[i].w || 1); let q = r() * w.reduce((a, b) => a + b, 0), v = V[0]; for (let i = 0; i < V.length; i++){ q -= w[i]; if (q < 0){ v = V[i]; break; } }
    const Q = (c.mix || []).map((_, i) => i).filter(i => fits(c, v, i) && (!own || !anySex(c) || anySex(resolve(c, v, i)))), m = r() < 0.55 && Q.length ? Q[Math.floor(r() * Q.length)] : -1; return [v, m];
  }

  function start(id, seed, who, e, way){
    const c0 = BY[id]; if (!c0 || c0.stub) return null; const c = way || e ? resolve(c0, ...(way || pickWay(c0, seed, who))) : c0, w = patient(c, seed, who);
    const run = { c, seed: String(seed), who: w, e: e || 0, t: 0, phase: 'door', tri: 0, got: [], seen: {}, out: [], ev: [], reads: {}, now: [], at: {}, ddx: [], ever: [], dx: [], sev: -1, next: -1, nexts: [], fol: -1, w: 0, b: 0, warn: false, late: false, x: {} };
    run.v = vitals(run); run.v0 = run.v; return run;
  }
  const HEALTHY = { t: 36.8, hr: 78, sys: 116, dia: 73, rr: 15, sat: 98 }, wellOf = (k, age) => { const y = age < 12 && k !== 't' && k !== 'sat'; if (!y) return HEALTHY[k]; const z = vitalOf(k, age); return Math.round((z[0] + z[1]) / 2 - (k === 'hr' ? 4 : 0)); };
  // how far an act has worked by now, 0..1
  const actOf = (run, a) => Object.assign({}, EFF[a], (run.c.tx || {})[a]), worked = (run, a, t = run.t) => run.at[a] == null || run.at[a] > t ? 0 : Math.min(1, (t - run.at[a]) / Math.max(1, actOf(run, a).min || 1));
  function vitals(run){
    const c = run.c, age = run.who.age, V = c.v || {}, W = Object.assign({}, V, (c.late || {}).v), k0 = Math.pow(run.w, 1.4), out = {}, B = (v, q) => v.bp ? v.bp[q === 'sys' ? 0 : 1] : null, young = age < 12;
    for (const k of ['t', 'hr', 'sys', 'dia', 'rr', 'sat']){
      const d = VITAL[k][4], pt = k === 'sys' || k === 'dia', own = pt ? B(V, k) : V[k], bad = pt ? B(W, k) : W[k], well = c.well && c.well[k] != null ? c.well[k] : wellOf(k, age), usual = young && k !== 't' && k !== 'sat' ? [well - (k === 'hr' ? 6 : 3), well + (k === 'hr' ? 6 : 3)] : { t: [36.4, 37.1], hr: [64, 88], sys: [108, 124], dia: [66, 78], rr: [12, 17], sat: [97, 99] }[k];
      const a = inside(run.seed, k, d)(own || usual); let v = a; if (k0 > 0) v += (inside(run.seed + ':late', k, d)(bad || own || usual) - a) * k0;
      if (run.b) v += (well - v) * 0.85 * run.b * (k === 't' && run.phase === 'room' ? 0.3 : 1); // a fever takes days
      const over = run.phase === 'follow' || run.phase === 'done' && run.ok; if (!over) for (const n of run.now){ const q = actOf(run, n), f = worked(run, n), u = q.v && q.v[k], z = q.raw && q.raw[k]; if (u && f) v = u > 0 ? Math.max(v, Math.min(v + u * f, well)) : Math.min(v, Math.max(v + u * f, well)); if (z) v += z * f; }
      if (run.t > 0 && k !== 't' && k !== 'sat'){ const j = rng(run.seed + ':j' + k + Math.floor(run.t / 4))() - 0.5; v += j * { hr: 5, sys: 6, dia: 4, rr: 2 }[k]; }
      out[k] = roundTo(k === 'sat' ? Math.min(100, v) : v, d);
    }
    if (out.sys - out.dia < 18) out.dia = out.sys - 18; return out;
  }
  // how the patient is, in one word for the face and the body: 'well' 'better' 'ill' 'worse' 'grave'
  const state = run => run.phase === 'done' ? (run.ok ? 'well' : 'ill') : run.w >= 1 ? 'grave' : run.w >= 0.55 ? 'worse' : run.b >= 0.3 ? 'better' : 'ill';
  const num = (run, k) => { const n = run.c.num && run.c.num[k]; return n ? inside(run.seed, 'n:' + k, n[2] || 0)(n) : null; };
  // {name}, {kind}, {age} and the case's own numbers in a text
  const fill = (run, s) => String(s).replace(/\{(\w+)\}/g, (m, k) => { if (k === 'name') return run.who.name || 'the patient'; if (k === 'kind') return run.who.kind || 'animal'; if (k === 'age') return run.who.age; const n = num(run, k); return n == null ? m : n; });
  // one finding, with this visit's numbers: {id, what, name, text, rows, pic, snd, key, normal}
  const snap = run => ({ t: run.t, w: run.w, b: run.b, sat: run.v && run.v.sat, on: run.now.filter(n => worked(run, n) >= 0.8) }), FIRST = { t: 0, w: 0, b: 0, on: [] };
  // what the case says about a finding, for a patient in this state: the plain words, then what time, getting worse and treatment change
  function wordsOf(run, what, k, st){
    const c = run.c; let o = (c[what] || {})[k]; const put = q => { if (q && q[what] && has(q[what], k)) o = q[what][k]; }; for (const q of c.turn || []) if (st.t >= q.at) put(q); if (st.w >= 0.6) put(c.late); for (const n of st.on) put((c.tx || {})[n]);
    if (Array.isArray(o)) o = o[Math.floor(rng(run.seed + ':say:' + what + k)() * o.length)]; return o;
  }
  const times = (run, id) => run.seen[id] || [];
  function see(run, id, n){
    const at = id.indexOf(':'), what = id.slice(0, at), k = id.slice(at + 1), b = bankOf(run.c)[what], q = b && b[k]; if (!q) return null;
    const L = times(run, id), st = L[n == null ? L.length - 1 : n] || FIRST; let own = wordsOf(run, what, k, st); if (typeof own === 'string') own = what === 'test' ? { say: own } : { a: own }; const o = own || {}, x = what === 'test' ? q[3] || {} : q[4] || {}, out = { id, what, k, at: st.t, name: q[1], normal: !own, rows: [], pic: has(o, 'pic') ? o.pic : own && (o.a || o.say) && !o.keep ? (x.pic && !o.nopic ? x.pic : null) : x.pic || null, snd: has(o, 'snd') ? o.snd : x.snd || null };
    if (what !== 'test'){ out.text = fill(run, o.a || q[2]); if (what === 'ask' && !own){ if (run.who.stage === 0 && KID[k]) out.text = KID[k]; else if (k === 'cycle') out.text = run.who.sex !== 'f' ? run.who.stage < 2 ? 'I am a boy.' : 'Not for me. I am a gentleman.' : run.who.age > 52 ? 'My periods stopped years ago.' : 'Right on time, the last one ended a week ago. I am surely not pregnant.'; } return out; }
    out.text = fill(run, o.say || (own && !x.pic && o.say == null && x.rows && !x.say ? '' : x.say || ''));
    for (const n of [...new Set([...(x.rows || []), ...Object.keys(o).filter(n => REF[n])])]){ const r = refOf(n, run.who.sex), z = o[n], v = z == null && n === 'posm' ? osmOf(run) : z == null ? inside(run.seed, id + n, r.d)(TYP[n] || [r.lo + (r.hi - r.lo) * 0.18, r.lo + (r.hi - r.lo) * 0.8]) : inside(run.seed, id + n, r.d)(Array.isArray(z) ? z : [z, z]); out.rows.push({ k: n, n: r.n, u: r.u, v, d: r.d, lo: r.lo, hi: r.hi, f: '' }); }
    fit(run, k, o, out.rows, st); for (const q of out.rows) q.f = q.lo != null && q.v < q.lo ? 'L' : q.hi != null && q.v > q.hi ? 'H' : '';
    if (k === 'malaria' && !own && run.c.test && run.c.test.smear && run.c.test.smear.pic) out.pic = run.c.test.smear.pic; // the same blood on another slide
    for (const [n, z, u, lo, hi, d] of o.rows || []){ const v = inside(run.seed, id + n, d)(Array.isArray(z) ? z : [z, z]); out.rows.push({ k: n, n, u: u || '', v, d: d || 0, lo, hi, f: lo != null && v < lo ? 'L' : hi != null && v > hi ? 'H' : '' }); }
    return out;
  }
  // numbers that hang together: what the case itself does not give follows from the others, as it does in a body
  function fit(run, k, o, rows, st){
    const q = {}, free = (...l) => l.every(n => o[n] == null), t = { bmp: wordsOf(run, 'test', 'bmp', st) }; for (const r of rows) q[r.k] = r;
    if (k === 'bmp'){ const g = acid(run, st); if (g.from === 'gas'){ q.hco3.v = Math.round(g.hco3); q.cl.v = Math.max(86, Math.min(112, Math.round(q.na.v - q.hco3.v - inside(run.seed, 'gap', 0)([8, 12]) - Math.max(0, g.lac - 1.5)))); } else if (free('na', 'cl', 'hco3')) q.cl.v = Math.min(106, q.na.v - q.hco3.v - inside(run.seed, 'gap', 0)([8, 12])); }
    if (k === 'gas'){ const g = acid(run, st); if (g.from === 'bmp'){ q.ghco3.v = Math.round(g.hco3); if (free('pco2')) q.pco2.v = Math.max(16, Math.min(50, Math.round(40 - (24 - q.ghco3.v) * 1.1))); }
      const fits = h => 6.1 + Math.log10(h / (0.0307 * q.pco2.v)); if (free('ph')) q.ph.v = roundTo(fits(q.ghco3.v), 2); else if (Math.abs(fits(q.ghco3.v) - q.ph.v) > 0.02) q.ghco3.v = Math.round(0.0307 * q.pco2.v * Math.pow(10, q.ph.v - 6.1)); }
    if (k === 'gas' && st.on.includes('oxygen') && st.sat && !((run.c.tx || {}).oxygen || {}).test){ const s = Math.min(0.985, st.sat / 100), p = Math.round(26.8 * Math.pow(s / (1 - s), 1 / 2.7)); q.po2.v = Math.max(q.po2.v, p); } // drawn while the oxygen runs
    if (k === 'iron' && free('tsat')) q.tsat.v = Math.round(100 * q.iron.v / q.tibc.v);
    if (k === 'sugar' && free('glu')) q.glu.v = see(run, 'test:bmp').rows.find(r => r.k === 'glu').v;
    if (k === 'osm' && free('posm') && q.posm.v < 300 && !(t.bmp && (t.bmp.na || t.bmp.bun))) q.posm.v = Math.min(295, q.posm.v);
  }
  // the bicarbonate stands on two slips, the blood gas and the salts: the one the case wrote last leads, the other follows
  function acid(run, st){
    const at = (k, fs) => { let n = 0; const o = q => q && q.test && has(q.test, k) ? (Array.isArray(q.test[k]) ? q.test[k][0] : q.test[k]) || {} : null, look = (q, i) => { const x = o(q); if (x) n = fs.some(f => x[f] != null) ? i : 0; }; look(run.c, 1); for (const t of run.c.turn || []) if (st.t >= t.at) look(t, 2); if (st.w >= 0.6) look(run.c.late, 3); for (const a of st.on) look((run.c.tx || {})[a], 4); return n; };
    const g = at('gas', ['ghco3', 'ph']), b = at('bmp', ['hco3']), val = (k, f, d) => { const x = wordsOf(run, 'test', k, st) || {}; return x[f] == null ? d : inside(run.seed, 'test:' + k + f, refOf(f, run.who.sex).d)(Array.isArray(x[f]) ? x[f] : [x[f], x[f]]); };
    if (g > b){ const p = val('gas', 'ph', null), c = val('gas', 'pco2', 40); return { from: 'gas', hco3: p == null ? val('gas', 'ghco3', 24) : 0.0307 * c * Math.pow(10, p - 6.1), lac: val('gas', 'lac', 1) }; } if (b > g) return { from: 'bmp', hco3: val('bmp', 'hco3', 24) }; return {};
  }
  // blood osmolality goes with the salts, sugar and urea nitrogen of the same visit
  const osmOf = run => { const q = {}; for (const r of see(run, 'test:bmp').rows) q[r.k] = r.v; return Math.round(2 * q.na + q.glu / 18 + q.bun / 2.8); };
  const KID = { habits: 'I had apple juice once.', cycle: 'I am little.', meds: 'Only the strawberry vitamins.', life: 'Kindergarten, sandbox, nap. Then the sandbox again.', past: 'I had a splinter.' };
  // `quick`: {test: minutes} or {test: [minutes, act]}: at the bedside in an emergency, or once the right people have been called
  const minutes = (c, what, k, now) => { const z = what === 'test' && c.quick && c.quick[k]; if (z && (!Array.isArray(z) || (now || []).includes(z[1]))) return Array.isArray(z) ? z[0] : z; const q = bankOf(c)[what][k]; return what === 'test' ? q[2] : q[3] || 1; };
  const SPAN = 720, tell = (run, k, id) => run.ev.push({ t: run.t, k, id }); // what happened by itself: 'warn' and 'worse' (the illness), 'act' (something given now works), 'back' (a result), 'held' (it stops getting worse)
  const holding = run => { const l = run.c.late, stop = l && (l.stop || (run.c.now || {}).good || []); return !!stop && stop.length > 0 && stop.every(g => run.now.some(n => g.split('|').includes(n))); };
  const noted = (run, id, st) => { (run.seen[id] = run.seen[id] || []).push(st || snap(run)); if (!run.got.includes(id)) run.got.push(id); };
  // minutes go by, one after another
  function pass(run, m){
    const l = run.c.late, held = holding(run); for (let i = 0; i < m && run.t < SPAN; i++){
      run.t++; if (l){ if (!held){ run.w = Math.min(1, run.w + 1 / l.at); if (!run.warn && run.w >= 0.55){ run.warn = true; tell(run, 'warn'); } if (!run.late && run.w >= 1 - 1e-9){ run.late = true; run.w = 1; tell(run, 'worse'); } } else { const q = l.mend || 90, was = run.w; run.w = Math.max(0, run.w - 1 / q); run.b = Math.max(run.b, Math.min(l.heal || 0.4, run.b + (l.heal || 0.4) / q)); if (was > 0.3 && run.w <= 0.3) tell(run, 'held'); } }
      for (const a of run.now) if (run.at[a] + (actOf(run, a).min || 1) === run.t) tell(run, 'act', a);
      if (run.out.some(o => o.due <= run.t)){ for (const o of run.out) if (o.due <= run.t){ noted(run, 'test:' + o.k, o.st); tell(run, 'back', o.k); } run.out = run.out.filter(o => o.due > run.t); }
    }
    run.v = vitals(run);
  }
  const LIMIT = 300, AGAIN = 5;
  const canAgain = (run, id) => { const l = times(run, id); return !l.length || run.t - l[l.length - 1].t >= AGAIN && l.length < 6; };
  // one move; false if it makes no sense now (nothing changes then)
  function move(run, m){
    if (!Array.isArray(m) || run.phase === 'done') return false; const c = run.c, [w, a, b] = m, B = bankOf(c), room = run.phase === 'room', list = (x, n, ok) => Array.isArray(x) && x.length <= n && new Set(x).size === x.length && x.every(ok), pickOf = q => q && Number.isInteger(a) && !!q.of[a];
    switch (w){
      case 'tri': if (run.phase !== 'door' || ![1, 2, 3].includes(a)) return false; run.tri = a; run.phase = 'room'; return true;
      case 'ask': case 'exam': { if (!room || typeof a !== 'string' || !has(B[w], a) || !canAgain(run, w + ':' + a)) return false; noted(run, w + ':' + a); pass(run, minutes(c, w, a)); return true; }
      case 'asks': { if (!room || !list(a, 12, k => typeof k === 'string' && has(B.ask, k) && canAgain(run, 'ask:' + k)) || !a.length) return false; for (const k of a) noted(run, 'ask:' + k); pass(run, Math.ceil(a.length * 0.6)); return true; } // one breath: "tell me the whole story"
      case 'test': { if (!room || !list(a, 60, k => typeof k === 'string' && has(B.test, k) && !run.out.some(o => o.k === k) && canAgain(run, 'test:' + k)) || !a.length) return false; if (!run.e){ for (const k of a) noted(run, 'test:' + k); pass(run, Math.max(...a.map(k => minutes(c, 'test', k)))); return true; } const st = snap(run); for (const k of a) run.out.push({ k, at: run.t, due: run.t + minutes(c, 'test', k, run.now), st }); pass(run, 1); return true; }
      case 'wait': { if (!room || !Number.isInteger(a) || a < 0 || a > 120 || run.t >= SPAN || a === 0 && !run.out.length) return false; pass(run, a || Math.max(1, Math.min(...run.out.map(o => o.due)) - run.t)); return true; }
      case 'read': { if (typeof a !== 'string' || !run.got.includes(a) || has(run.reads, a) || typeof b !== 'string' || b.length > 40) return false; const f = see(run, a); if (!f || !(f.pic || f.snd)) return false; run.reads[a] = b; (run.readOf = run.readOf || {})[a] = f.snd || f.pic; return true; }
      case 'now': { if (!room || typeof a !== 'string' || !has(NOW, a) || run.now.includes(a)) return false; run.now.push(a); run.at[a] = run.t; pass(run, 2); return true; }
      case 'ddx': { if (!room || !list(a, 6, k => typeof k === 'string' && has(DX, k))) return false; run.ddx = a.slice(); for (const k of a) if (!run.ever.includes(k)) run.ever.push(k); return true; }
      case 'x': { const s = KIND[c.kind].step; if (!room || !s || !s(run, a, b)) return false; return true; }
      case 'dx': { if (!room || typeof a !== 'string' || !has(DX, a) || run.dx.includes(a)) return false; run.dx.push(a); if (!run.ever.includes(a)) run.ever.push(a); run.ok = a === c.dx || (c.also || []).includes(a);
        if (run.out.length && (run.ok || run.dx.length >= 2)){ for (const o of run.out){ noted(run, 'test:' + o.k, o.st); tell(run, 'back', o.k); } run.t = Math.min(SPAN, Math.max(run.t, ...run.out.map(o => o.due))); run.out = []; run.v = vitals(run); } // what is still at the laboratory comes back before the questions
        if (!run.ok && run.e && c.near && has(c.near, a) && !run.near){ run.near = a; run.dx.pop(); return true; } // half of it: said so, and no harm done
        if (run.ok) run.phase = c.sev ? 'sev' : 'next'; else if (run.dx.length < 2) pass(run, 60); else run.phase = 'done'; return true; }
      case 'sev': if (run.phase !== 'sev' || !pickOf(c.sev)) return false; run.sev = a; run.phase = 'next'; return true;
      case 'next': { // a poor plan shows, and she may think again once
        if (run.phase !== 'next' || !pickOf(c.next) || run.nexts.includes(a)) return false; run.nexts.push(a); run.next = a; const ok = c.next.of[a].ok || 0; if (run.e && ok < 0.5 && run.nexts.length < 2){ run.w = Math.min(0.95, run.w + 0.4); run.v = vitals(run); return true; }
        run.phase = c.follow && run.e ? 'follow' : 'done'; run.b = Math.max(run.b, 0.8); run.w = 0; run.v = vitals(run); return true; }
      case 'follow': if (run.phase !== 'follow' || !pickOf(c.follow)) return false; run.fol = a; run.b = 1; run.phase = 'done'; run.v = vitals(run); return true;
    }
    return false;
  }
  function replay(id, seed, who, log, e){ const run = start(id, seed, who, e); if (!run || !Array.isArray(log) || log.length > LIMIT) return null; for (const m of log) if (!move(run, m)) return null; return run; }

  // ---------- what each finding did to each candidate ----------
  // lean: {finding: {diagnosis: -3..3}}: how much it speaks for (or against) each one, in the steps used at the bedside: 1 slight (about 2 times), 2 moderate (5), 3 strong
  // (10 times as likely, or a tenth). Where a case says nothing, the lists yes and no of a candidate speak softly. Shares are rough on purpose: a way to think, not a number to quote.
  const STEP = [1, 2, 5, 10], times10 = x => x < 0 ? 1 / STEP[Math.min(3, -x)] : STEP[Math.min(3, x)];
  function leanOf(c, id, d){ const l = c.lean && c.lean[id]; if (l) return l[d] || 0; const q = c.dxs.find(x => x.id === d); if (!q) return 0; return (q.yes || []).includes(id) ? 1 : (q.no || []).includes(id) ? -2 : 0; }
  function odds(run){
    const c = run.c, D0 = [c.dx, ...c.dxs.map(d => d.id)], P = c.prior || {}; let o = D0.map(d => P[d] || 2); const share = () => { const n = o.reduce((a, b) => a + b, 0); return o.map(x => x / n); }, steps = [{ id: '', share: share(), by: D0.map(() => 0) }];
    for (const id of ['v', ...run.got]){ const by = D0.map(d => leanOf(c, id, d)); if (!by.some(Boolean)) continue; o = o.map((x, i) => x * times10(by[i])); steps.push({ id, share: share(), by }); }
    return { dx: D0, steps, share: share() };
  }

  // ---------- the marks: 100 in all ----------
  // the options are shown in another order at every visit; a choice is saved as its place in the case's own list
  const order = (run, what) => { const l = run.c[what].of.map((_, i) => i), r = rng(run.seed + ':' + what); for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const met = (run, k) => k.split('|').some(x => x === 'v' || run.got.includes(x));
  const COST = { sugar: 1, dip: 1, preg: 1, pef: 1, strep: 1, fob: 1, virus: 1, ecg: 1, cxr: 1, xray: 1, echo: 3, usb: 2, usl: 2, cth: 3, cta: 4, ctb: 4, cthn: 4, mrh: 4, mrs: 4, lp: 3, jtap: 2, spiro: 2, scope: 4, colon: 4, nerve: 3, marrow: 4, ana: 2, lyme: 2, hep: 2, hiv: 2, tox: 2, cort: 2, pth: 2, metan: 3, hemo: 2, iron: 2, vits: 2, thy: 2, smear: 2, osm: 2, malaria: 2, cult: 2, ucult: 2 }; // 1 small .. 4 large
  const costOf = k => COST[k] || 1;
  function grade(run){
    const c = run.c, first = run.dx[0] === c.dx || (c.also || []).includes(run.dx[0]), parts = [], say = [], put = (id, name, got, of, note) => parts.push({ id, name, got: Math.max(0, Math.round(got)), of, note });
    const off = Math.abs(run.tri - c.triage); put('tri', 'How urgent', off === 0 ? 8 : run.tri < c.triage ? (off === 1 ? 6 : 3) : off === 1 ? 2 : 0, 8, off === 0 ? '' : run.tri < c.triage ? 'A little too careful, the safer mistake.' : 'This one needed you sooner.');
    const miss = c.key.filter(k => !met(run, k)), f = c.key.length ? 1 - miss.length / c.key.length : 1; put('key', 'Finding the clues', 18 * f, 18, miss.length ? miss.length + ' of ' + c.key.length + ' key clues not looked for.' : 'Every key clue.');
    const goods = (c.now || {}).good || [], done = goods.filter(g => g.split('|').some(n => run.now.includes(n))); if (goods.length) put('act', 'Acting in time', 14 * done.length / goods.length * (run.late ? 0.5 : 1), 14, done.length < goods.length ? 'Not done before being sure: ' + goods.filter(g => !done.includes(g)).map(g => NOW[g.split('|')[0]].toLowerCase()).join(', ') + '.' : run.late ? 'The right things, but late.' : 'The right things, in time.');
    const good = new Set([...c.key.flatMap(k => k.split('|')), ...(c.ok || [])]), waste = run.got.filter(k => k.startsWith('test:') && !good.has(k)), cost = waste.reduce((n, k) => n + 1 + costOf(k.slice(5)) * 0.75, 0) + Object.keys(c.skip || {}).filter(k => run.got.includes(k)).length * 2; put('thrift', 'Ordering what helps', 10 - cost, 10, waste.length ? waste.length + (waste.length === 1 ? ' test' : ' tests') + ' that could not change the plan.' : '');
    const shown = Object.keys(run.reads), right = shown.filter(k => rightRead(run, k)); if (shown.length) put('read', 'Reading and listening', 6 * right.length / shown.length, 6, right.length < shown.length ? (shown.length - right.length) + ' read wrongly.' : '');
    const must = (c.miss || []).filter(d => !run.ever.includes(d)), broad = Math.min(1, run.ever.length / 3); put('ddx', 'Thinking of enough', (must.length ? 0.4 : 1) * 6 * broad, 6, must.length ? 'Never on your list: ' + must.map(d => DX[d]).join(', ') + '.' : broad < 1 ? 'Try to keep at least three on the list.' : '');
    put('dx', 'The diagnosis', first ? (run.near ? 20 : 24) : run.ok ? 12 : 0, 24, first ? (run.near ? 'After half of it.' : '') : run.ok ? 'At the second try.' : '');
    if (c.sev){ const o = c.sev.of[run.sev]; put('sev', 'How serious', o ? 4 * (o.ok || 0) : 0, 4, ''); }
    { const l = run.nexts.map(i => c.next.of[i].ok || 0), v = !l.length ? 0 : l[0] >= 0.5 ? l[0] : 0.5 * (l[1] || 0); put('next', 'What to do', 8 * v, 8, l.length > 1 ? 'Changed after the first plan did not work.' : ''); }
    if (c.follow && run.e){ const o = c.follow.of[run.fol]; put('follow', 'Following up', o ? 4 * (o.ok || 0) : 0, 4, ''); }
    const X = KIND[c.kind].grade; if (X) X(run, put);
    let got = 0, of = 0; for (const p of parts){ got += p.got; of += p.of; } let score = 100 * got / of;
    const bad = run.now.filter(n => ((c.now || {}).bad || {})[n]); for (const n of bad){ score -= 8; say.push(['bad', NOW[n] + ': ' + fill(run, c.now.bad[n])]); } if (run.late){ score -= 6; say.push(['late', fill(run, c.late.say)]); }
    score = Math.max(0, Math.min(100, Math.round(score))); return { score, stars: !run.ok ? 0 : score >= 85 && first ? 3 : score >= 65 && first ? 2 : 1, first, ok: !!run.ok, parts, miss, waste, say, bad, need: goods.filter(g => !done.includes(g)) };
  }
  let PICS = null; const pictures = p => { PICS = p; }; // zoo/doc-pics.js: {id: {g: group, n: what it shows}}
  const picOf = id => PICS && PICS[id] || null;
  function rightRead(run, k){ const f = see(run, k), p = (run.readOf || {})[k] || f && (f.snd || f.pic); return run.reads[k] === p || !!(picOf(p) && picOf(run.reads[k]) && picOf(p).n === picOf(run.reads[k]).n); }
  // four names to choose from: the right one, normal, and others of the same group
  function choices(run, k){ const f = see(run, k), id = f && (f.snd || f.pic), p = picOf(id); if (!p) return []; const r = rng(run.seed + ':read:' + k), names = new Set([p.n]), out = [id], add = i => { if (PICS[i] && !names.has(PICS[i].n)){ names.add(PICS[i].n); out.push(i); } }, same = Object.keys(PICS).filter(i => PICS[i].g === p.g); for (const i of p.like || []) if (out.length < 3) add(i); const ok = same.find(i => PICS[i].ok); if (ok) add(ok); while (out.length < 4 && same.some(i => !names.has(PICS[i].n))) add(same[Math.floor(r() * same.length)]); for (let i = out.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }

  // ---------- the office in the saved zoo: s.doc ----------
  // cards: {case: {n: visits, r: solved at the first try, b: how well it sits (0..5), due, best, at}}: a missed case comes back tomorrow, a known one later
  const BOX = [1, 1, 3, 7, 16, 35], PAID = 4, OPEN_AT = 3;
  function upgrade(s){ const d = s.doc = s.doc && typeof s.doc === 'object' && !Array.isArray(s.doc) ? s.doc : {}; for (const k of ['cards', 'drill']) if (!d[k] || typeof d[k] !== 'object') d[k] = {}; if (!d.day) d.day = { d: 0, paid: 0 }; if (d.open === undefined) d.open = null; if (d.open && !BY[d.open.c]) d.open = null; if (!Array.isArray(d.book)) d.book = []; if (typeof d.all !== 'boolean') d.all = false; if (!d.n) d.n = 0; }
  const levelOf = (d, k) => { if (d.all) return 5; let l = 1; while (l < 5 && CASES.filter(c => c.kind === k && c.level === l && (d.cards[c.id] || {}).ok).length >= Math.min(OPEN_AT, CASES.filter(c => c.kind === k && c.level === l).length)) l++; return l; };
  const dueList = (d, at, k) => CASES.filter(c => c.kind === k && d.cards[c.id] && d.cards[c.id].due <= at);
  // who comes in next: what is due again first, then what is new, easiest first, then what was longest ago
  function pick(s, at, o){
    const d = s.doc, k = o.kind || 'body', top = levelOf(d, k), last = d.book.slice(-3).map(b => b.c), r = rng('pick:' + d.n + ':' + s.created + ':' + k); let l = CASES.filter(c => c.kind === k && c.level <= top && (!o.level || c.level === o.level) && (!o.sys || c.sys === o.sys) && (!o.pet || !(c.who && c.who.sex && c.who.sex !== 'any'))); if (!l.length) return null;
    const fresh = l.filter(c => !last.includes(c.id)); if (fresh.length) l = fresh; const due = l.filter(c => d.cards[c.id] && d.cards[c.id].due <= at && d.cards[c.id].b < 2); if (due.length) return due[Math.floor(r() * due.length)];
    const old = l.filter(c => d.cards[c.id] && d.cards[c.id].due <= at), now = l.filter(c => !d.cards[c.id]); if (old.length && (!now.length || r() < 0.4)) return old[Math.floor(r() * old.length)];
    if (now.length){ const m = Math.min(...now.map(c => c.level)), n = now.filter(c => c.level <= m + (r() < 0.3 ? 1 : 0)); return n[Math.floor(r() * n.length)]; }
    return l.sort((a, b) => d.cards[a.id].at - d.cards[b.id].at)[Math.floor(r() * Math.min(4, l.length))];
  }
  const NAMES = ['Biscuit', 'Pickle', 'Mabel', 'Otto', 'Waffles', 'Juniper', 'Pip', 'Clementine', 'Fern', 'Noodle', 'Hazel', 'Bruno', 'Olive', 'Toast', 'Maple', 'Figaro', 'Dot', 'Barnaby', 'Plum', 'Sprout', 'Mochi', 'Truffle', 'Percy', 'Nutmeg'];
  // k: what sim.js lends: {fail, okay, count, care, SPECIES, animal, cure}
  function act(s, a, at, k){
    const d = s.doc, day = k.dayOf(at);
    switch (a.do){
      case 'start': {
        const x = a.pet == null ? null : k.animal(s, a.pet); if (a.pet != null && !x) return k.fail('That animal is not here.'); if (x && !x.sick) return k.fail((x.name || 'They') + ' is well. Let it play.');
        if (a.kind != null && !has(KIND, a.kind)) return k.fail('There is no such door.'); const kd = a.kind || (typeof a.c === 'string' && BY[a.c] ? BY[a.c].kind : 'body'), top = levelOf(d, kd); if (a.level != null && !(Number.isInteger(a.level) && a.level >= 1 && a.level <= top)) return k.fail('Solve a few more first.');
        const c = a.c != null ? (typeof a.c === 'string' && has(BY, a.c) && (BY[a.c].level <= top || d.cards[a.c]) ? BY[a.c] : null) : pick(s, at, { kind: kd, level: a.level, sys: typeof a.sys === 'string' ? a.sys : null, pet: !!x }); if (!c) return k.fail('Nobody is in the waiting room for that.');
        d.n++; const who0 = x ? { name: '' } : { sp: 1 }, was = (d.cards[c.id] || {}).way; let seed = hash('doc:' + s.created + ':' + d.n + ':' + c.id); for (let i = 1; i < 9 && was && String(pickWay(c, seed, who0)) === String(was); i++) seed = hash('doc:' + s.created + ':' + d.n + ':' + c.id + ':' + i); const r = rng(seed + ':sp'), sp = k.SPECIES[Math.floor(r() * k.SPECIES.length)];
        d.open = { n: d.n, c: c.id, seed, pet: x ? x.id : 0, who: x ? { name: x.name || 'Your patient', kind: k.kindOf(x) } : { name: NAMES[Math.floor(r() * NAMES.length)], sp: sp.id, kind: sp.name.toLowerCase() }, log: [], at, e: 2 }; return k.okay({ visit: d.open });
      }
      case 'keep': { const o = d.open; if (!o || o.n !== a.n) return k.fail('That visit is over.'); if (!replay(o.c, o.seed, o.who, a.log, o.e)) return k.fail('The notes of that visit could not be read.'); o.log = a.log.map(m => m.slice(0, 3)); return k.okay(); }
      case 'leave': d.open = null; return k.okay();
      case 'end': {
        const o = d.open; if (!o || o.n !== a.n) return k.fail('That visit is over.'); const run = replay(o.c, o.seed, o.who, a.log, o.e); if (!run || run.phase !== 'done') return k.fail('That visit is not finished yet.');
        const g = grade(run), q = d.cards[o.c] = d.cards[o.c] || { n: 0, r: 0, b: 0, due: 0, best: 0, at: 0, ok: 0 }; q.n++; q.at = at; if (o.e) q.way = run.c.way || [-1, -1]; q.best = Math.max(q.best, g.score); if (g.ok) q.ok = 1; if (g.first) q.r++; q.b = g.first ? Math.min(5, q.b + (g.score >= 65 ? 1 : 0)) : 0; q.due = at + BOX[q.b] * DAY - DAY / 4;
        if (d.day.d !== day) d.day = { d: day, paid: 0 }; let hearts = 0; if (d.day.paid < PAID){ d.day.paid++; hearts = g.ok ? 8 + 4 * g.stars : 5; s.hearts += hearts; }
        d.book.push({ c: o.c, s: g.score, st: g.stars, at, nm: String(o.who.name).slice(0, 16) }); d.book = d.book.slice(-30); d.open = null; k.count(s, 'doctor');
        let cured = false; const x = o.pet ? k.animal(s, o.pet) : null; if (x && x.sick && g.ok){ k.cure(s, x, g.stars); cured = true; } return k.okay({ said: g.ok ? 'better' : 'meh', grade: { score: g.score, stars: g.stars, ok: g.ok, hearts }, cured });
      }
      case 'all': d.all = a.on === true; return k.okay();
      case 'drill': { if (typeof a.g !== 'string' || !['ecg', 'heart', 'lung', 'cxr', 'smear', 'skin', 'cth', 'eye', 'mix'].includes(a.g) || !Number.isInteger(a.run) || a.run < 0 || a.run > 9999) return k.fail('That did not make sense.'); d.drill[a.g] = Math.max(d.drill[a.g] || 0, a.run); return k.okay(); }
    }
    return k.fail('That did not make sense.');
  }
  function skip(s, dt){ if (s.doc) for (const c of Object.values(s.doc.cards)){ c.due -= dt; c.at -= dt; } }

  // ---------- is a case whole? Used by the tests; an empty list means yes ----------
  // `wrong(case)`: the case and every patient it can be
  function wrong(c){ const l = new Set(wrong1(c)); if (c.base) return [...l]; for (const w of ways(c)) if (w[0] >= 0 || w[1] >= 0) for (const t of wrong1(resolve(c, ...w))) l.add(t + ' [' + [w[0] < 0 ? 'base' : c.vary[w[0]].id, w[1] < 0 ? '' : c.mix[w[1]].id].join('/') + ']'); const ids = [...(c.vary || []), ...(c.mix || [])].map(o => o.id); if (ids.some(i => !i || i === 'base') || new Set(ids).size !== ids.length) l.add(c.id + ': vary and mix need ids of their own'); for (const o of [...(c.vary || []), ...(c.mix || [])]) if (typeof o.tell !== 'string') l.add(c.id + '/' + o.id + ': tell (one sentence for the debrief: what was special about this patient)'); return [...l]; }
  function wrong1(c){
    const bad = [], B = bankOf(c), say = t => bad.push(c.id + ': ' + t), okId = id => { const [w, k] = id.split(':'); return id === 'v' || (B[w] && has(B[w], k)); }, texts = [], T = t => { if (typeof t !== 'string' || !t.trim()) say('an empty text'); else texts.push(t); };
    if (!/^[a-z][a-z0-9]{1,23}$/.test(c.id)) say('odd id'); if (!(c.level >= 1 && c.level <= 5)) say('level'); if (!(c.triage >= 1 && c.triage <= 3)) say('triage'); if (c.kind === 'body' && !SYS[c.sys]) say('sys ' + c.sys); if (c.kind === 'body' && !COMPLAINTS[c.complaint]) say('complaint ' + c.complaint);
    if (!DX[c.dx]) say('dx not named: ' + c.dx); if (!Array.isArray(c.open) || c.open.length < 2) say('two opening lines at least'); else c.open.forEach(T);
    for (const [w, k, o] of [c, ...(c.turn || []), c.late || {}, ...Object.values(c.tx || {})].flatMap(q => ['ask', 'exam', 'test'].flatMap(w => Object.entries(q[w] || {}).flatMap(([k, o]) => (Array.isArray(o) ? o : [o]).map(o => [w, k, o]))))){ if (!has(B[w], k)) say('no ' + w + ' ' + k); if (typeof o === 'string'){ T(o); if (w === 'test') say('test ' + k + ' must be { say: ... }'); } else { if (o.a) T(o.a); if (o.say) T(o.say); if (w !== 'test' && !o.a) say(w + ' ' + k + ' has no words'); for (const p of [o.pic, o.snd]) if (p && PICS && !PICS[p]) say('no picture or sound ' + p); for (const [n, z] of Object.entries(o)){ if (['a', 'say', 'pic', 'snd', 'rows', 'keep', 'nopic'].includes(n)) continue; if (!REF[n]) say('no number ' + n); else if (Array.isArray(z) && !(z[0] <= z[1])) say(n + ' upside down'); } } }
    for (const [k, z] of Object.entries(c.num || {})) if (!(z[0] <= z[1])) say('num ' + k); if (!c.key || c.key.length < 4) say('four key findings at least'); for (const k of c.key || []) for (const x of k.split('|')) if (!okId(x)) say('key ' + x); for (const k of [...(c.ok || []), ...Object.keys(c.skip || {})]) if (!okId(k) || !k.startsWith('test:')) say('ok/skip ' + k);
    if (!Array.isArray(c.dxs) || c.dxs.length < 4) say('four others at least'); else for (const d of c.dxs){ if (!DX[d.id]) say('dx not named: ' + d.id); if (d.id === c.dx) say('the answer is among the others'); T(d.why); for (const l of [d.yes || [], d.no || []]) for (const x of l) if (!okId(x)) say('dxs ' + d.id + ': ' + x); } for (const m of c.miss || []) if (!c.dxs.some(d => d.id === m)) say('miss ' + m);
    if (c.now){ for (const g of c.now.good || []) for (const n of g.split('|')) if (!NOW[n]) say('now ' + n); for (const [n, w] of Object.entries(c.now.bad || {})){ if (!NOW[n]) say('now ' + n); T(w); } } if (c.late){ T(c.late.say); if (!(c.late.at >= 10)) say('late.at'); for (const g of c.late.stop || []) for (const n of g.split('|')) if (!NOW[n]) say('late.stop ' + n); }
    for (const w of ['sev', 'next']){ if (w === 'sev' && !c.sev) continue; const q = c[w]; if (!q || !Array.isArray(q.of) || q.of.length < 3){ say(w + ' needs three options'); continue; } T(q.q); if (q.of.filter(o => o.ok === 1).length !== 1) say(w + ' needs one best option'); for (const o of q.of){ T(o.t); T(o.why); } }
    for (const [n, x] of Object.entries(c.tx || {})){ if (!NOW[n]) say('tx ' + n); if (x.say) T(x.say); if (x.min != null && !(x.min >= 1)) say('tx ' + n + ' min'); for (const q of [x.v, x.raw]) for (const z of Object.keys(q || {})) if (!VITAL[z]) say('tx ' + n + ': no vital sign ' + z); }
    for (const [d, x] of Object.entries(c.near || {})){ if (!DX[d] || d === c.dx) say('near ' + d); T(x); }
    const cand = new Set([c.dx, ...(c.dxs || []).map(d => d.id)]); for (const [id, l] of Object.entries(c.lean || {})){ if (!okId(id)) say('lean ' + id); for (const [d, x] of Object.entries(l)){ if (!cand.has(d)) say('lean ' + id + ' speaks of ' + d); if (!Number.isInteger(x) || Math.abs(x) > 3) say('lean ' + id + ' ' + d); } } for (const [d, x] of Object.entries(c.prior || {})) if (!cand.has(d) || !(x > 0 && x <= 10)) say('prior ' + d);
    if (c.follow){ const q = c.follow; T(q.when); T(q.say); T(q.q); if (!Array.isArray(q.of) || q.of.length < 3 || q.of.filter(o => o.ok === 1).length !== 1) say('follow needs three options, one of them best'); for (const o of q.of || []){ T(o.t); T(o.why); } for (const o of c.next.of || []) T(o.then); if (!c.lean || Object.keys(c.lean).length < 6) say('lean for six findings at least'); }
    T(c.back); T(c.learn); T(c.point); if (!Array.isArray(c.best) || c.best.length < 3) say('best path'); else c.best.forEach(T); if (!Array.isArray(c.src) || c.src.length < 2) say('two sources at least'); else for (const x of c.src) if (!x.t || !x.by || !/^https:\/\//.test(x.u || '')) say('a source needs t, by and u');
    for (const t of texts){ for (const [, k] of t.matchAll(/\{(\w+)\}/g)) if (!['name', 'kind', 'age'].includes(k) && !(c.num && c.num[k])) say('no number {' + k + '}'); if (/[\u2013\u2014]/.test(t)) say('a dash in: ' + t.slice(0, 60)); if (/\b\d+(\.\d+)?\s?(mg|mcg|µg|units?|mL)\b(?!\s?\/)/.test(t) && !/mg\/d|\/dL/.test(t)) say('looks like a dose: ' + t.slice(0, 80)); }
    return bad;
  }
  return { index, lines, whole, EFFECT, FACTS, facts, ways, resolve, pickWay, vitalOf, state, odds, canAgain, times, holding, worked, costOf, wordsOf, EFF, SPAN, AGAIN, add, dx, bank, kind, start, move, replay, see, grade, order, choices, rightRead, pictures, picOf, shelf, allDx, vitals, fill, refOf, minutes, wrong, upgrade, act, skip, pick, levelOf, dueList, rng, hash, CASES, BY, DX, KIND, BANK, REF, VITAL, NOW, COMPLAINTS, SYS, TRIAGE, LEVELS, PAID, BOX, OPEN_AT, met, get PICS(){ return PICS; } };
});
