// Dr. Hanan's office: one name for a diagnosis that several case files think of. Loaded after them, so these win.
(function (root, make){ if (typeof module === 'object' && module.exports) make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  D.dx({ hf: 'Heart failure', panic: 'Panic attack', stroke: 'Ischemic stroke', hypogly: 'Low blood sugar', backstrain: 'Strained back', addison: 'Adrenal insufficiency (Addison disease)', hypothy: 'Hypothyroidism (Hashimoto)', migraine: 'Migraine', pneumonia: 'Pneumonia', bmening: 'Bacterial meningitis', gastroent: 'Stomach bug (gastroenteritis)', cordcomp: 'Pressure on the spinal cord', gbs: 'Guillain-Barr\u00e9 syndrome', pmr: 'Polymyalgia rheumatica', acd: 'Anemia of chronic inflammation' });
});
