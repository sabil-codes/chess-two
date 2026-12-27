// Dr. Hanan's office: cases of the heart and the lungs. The shape of a case is told in zoo/doc.js.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({ stemi: 'Heart attack (STEMI)', dissect: 'Aortic dissection', pe: 'Pulmonary embolism', pericard: 'Acute pericarditis', gerd: 'Acid reflux', msk: 'Chest wall pain' });
  D.add({
    id: 'stemi', kind: 'body', sys: 'heart', level: 1, complaint: 'chest', dx: 'stemi', who: { age: [52, 68], sex: 'any' }, triage: 1,
    open: ['Something heavy is sitting on my chest. It is not an elephant. I checked.', 'It is like a tight belt, and I feel awful.'],
    v: { t: [36.4, 36.9], hr: [58, 72], bp: [[104, 118], [62, 72]], rr: [18, 22], sat: [95, 97] }, num: { mins: [40, 80, -1] },
    ask: {
      onset: 'About {mins} minutes ago. I was only watching television.', where: 'Right here in the middle, behind the breastbone.', feel: 'A weight. Pressing, squeezing.', spread: 'Into my left arm, and up to the jaw.', worse: 'Nothing helps. Lying still does not help, breathing does not change it.', bad: 'An eight.',
      sick: 'I feel sick, and I threw up once.', breath: 'A bit short of breath, yes.', past: 'High blood pressure and high cholesterol.', habits: 'A pack a day since I was twenty.', family: 'My father had a heart attack at 54.', meds: 'Something for blood pressure. I forget it on weekends.',
    },
    exam: { look: 'Pale and sweaty, one paw pressed flat on the chest.', skin: { a: 'Cold and damp.', nopic: 1 }, lungs: { a: 'Air moves in and out on both sides.' } },
    test: { ecg: { say: '12-lead ECG.', pic: 'ecg-inf' }, trop: { trop: [60, 240] } },
    key: ['ask:feel', 'ask:spread', 'ask:onset', 'exam:look', 'test:ecg'], ok: ['test:trop', 'test:cbc', 'test:bmp', 'test:coag', 'test:cxr'], skip: { 'test:ddimer': 'With this ECG a D-dimer only costs time.' },
    now: { good: ['aspirin', 'monitor', 'heartteam'], bad: {} },
    late: { at: 40, say: 'The heart muscle waited too long for its blood, and the pressure fell.', v: { hr: [104, 118], bp: [[84, 94], [50, 58]] } },
    dxs: [
      { id: 'dissect', yes: ['ask:feel'], no: ['exam:pulses'], why: 'Usually sudden, tearing and into the back, with unequal pulses. Always worth a thought before thinning the blood.' },
      { id: 'pe', yes: ['ask:breath'], no: ['test:ecg'], why: 'More breathlessness than pressure, often a sore leg or a reason to clot.' },
      { id: 'pericard', yes: ['test:ecg'], no: ['ask:worse'], why: 'Sharp, worse lying down, better leaning forward, and the ST segment is lifted everywhere.' },
      { id: 'gerd', yes: ['ask:where'], no: ['exam:look', 'test:ecg'], why: 'Burning after meals. It does not lift the ST segment.' },
    ], miss: ['dissect', 'pe'],
    sev: { q: 'Which wall of the heart is it?', of: [{ t: 'The lower wall', ok: 1, why: 'II, III and aVF look at the heart from below.' }, { t: 'The front wall', why: 'That would show in V1 to V4.' }, { t: 'No wall. The ECG is normal', why: 'Look at II, III and aVF again.' }] },
    next: { q: 'What does {name} need most?', of: [{ t: 'Open the artery now, in the catheter laboratory', ok: 1, why: 'The sooner the artery is open, the more muscle lives.' }, { t: 'Wait for the second troponin', ok: 0, why: 'The ECG has decided already. Waiting costs muscle.' }, { t: 'An exercise test tomorrow', ok: 0, why: 'Never during a heart attack.' }, { t: 'An antacid, and home', ok: 0, why: 'This is not the stomach.' }] },
    back: '{name} is back, greyer than before, and the pain never stopped. The pain sits in the chest and the arm. Look at the ECG lead by lead.',
    best: ['Look: pale, sweaty, a paw on the chest', 'ECG within ten minutes', 'Aspirin, monitor, heart team', 'Artery opened'],
    learn: 'ST elevation in neighboring leads, with pressure in the chest, means a closed artery. The treatment is to open it, and it does not wait for blood tests. With an inferior infarct also record the right-sided leads: if the right ventricle is involved, nitrates can drop the pressure dangerously.',
    point: 'Chest pressure: an ECG within ten minutes, before the troponin.',
    src: [{ t: '2025 ACC/AHA Guideline for the Management of Patients With Acute Coronary Syndromes', by: 'ACC/AHA', y: 2025, u: 'https://www.ahajournals.org/' }, { t: 'Acute Myocardial Infarction', by: 'MSD Manual Professional', u: 'https://www.msdmanuals.com/' }],
  });
});
