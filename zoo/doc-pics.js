// Dr. Hanan's office: the names of all pictures and sounds a finding can have, and what each shows. Pure (the tests and the engine read
// it); doc-art.js draws the pictures, doc-sound.js makes the sounds. g: the group, from which wrong answers are taken; ok: the normal one;
// n: what it shows, as it stands on a choice; tip: how to know it; like: the two it is most easily mixed up with.
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(require('./doc.js')); else make(root.ZooDoc); })(typeof self === 'undefined' ? this : self, function (D){
  'use strict';
  const P = {}, group = (g, l) => { for (const [id, n, tip, like, ok] of l) P[id] = { g, n, tip, like: like || [], ok: !!ok }; };
  group('ecg', [
    ['ecg-ok', 'Normal rhythm, normal tracing', 'A P wave before every narrow QRS, even spacing, flat ST segments.', ['ecg-tachy', 'ecg-peri'], 1],
    ['ecg-tachy', 'Sinus tachycardia', 'Fast, but every QRS has its P wave.', ['ecg-svt', 'ecg-ok']],
    ['ecg-brady', 'Sinus bradycardia', 'Slow, but every QRS has its P wave.', ['ecg-chb', 'ecg-ok']],
    ['ecg-inf', 'ST elevation in II, III and aVF', 'The ST segment is lifted in the leads that look at the lower wall, and pressed down in I and aVL.', ['ecg-ant', 'ecg-peri']],
    ['ecg-ant', 'ST elevation in V1 to V4', 'The ST segment is lifted in the leads at the front of the chest.', ['ecg-inf', 'ecg-peri']],
    ['ecg-std', 'ST depression in several leads', 'The ST segment lies below the line in V3 to V6 and in the limb leads.', ['ecg-peri', 'ecg-inf']],
    ['ecg-peri', 'Widespread ST elevation with PR depression', 'Lifted like a saddle in nearly every lead, not in one territory. The PR segment sinks. In aVR all of it is upside down.', ['ecg-inf', 'ecg-ant']],
    ['ecg-af', 'Atrial fibrillation', 'No P waves, and no two gaps are the same.', ['ecg-svt', 'ecg-tachy']],
    ['ecg-svt', 'Regular narrow fast rhythm without P waves', 'Very fast, narrow and perfectly regular. No normal P wave in front: it may hide in the QRS or just behind it.', ['ecg-af', 'ecg-tachy']],
    ['ecg-vt', 'Ventricular tachycardia', 'Fast, regular and wide. Such a rhythm counts as ventricular until proven otherwise.', ['ecg-svt', 'ecg-hyperk']],
    ['ecg-chb', 'Complete heart block', 'P waves and QRS complexes each keep their own beat.', ['ecg-brady', 'ecg-af']],
    ['ecg-hyperk', 'Tall, pointed T waves', 'T waves like tents, narrow and tall, flat P waves, a widening QRS.', ['ecg-ant', 'ecg-vt']],
    ['ecg-longqt', 'Long QT interval', 'At a normal rate the T wave ends past the middle between two beats.', ['ecg-ok', 'ecg-hyperk']],
    ['ecg-pe', 'Fast rhythm with S1Q3T3', 'A deep S in I, a Q and an upside-down T in III: strain on the right side. Suggestive, never proof.', ['ecg-tachy', 'ecg-inf']],
  ]);
  group('heart', [
    ['heart-ok', 'Normal heart sounds', 'Lub, dub, and silence between.', ['heart-s3', 'heart-fast'], 1], ['heart-fast', 'Fast, regular, no extra sounds', 'The same two sounds, close together.', ['heart-ok', 'heart-irreg']], ['heart-irreg', 'Irregularly irregular', 'No pattern in the gaps at all.', ['heart-fast', 'heart-s3']],
    ['heart-as', 'Systolic murmur that swells and fades', 'Between lub and dub, loudest in the middle.', ['heart-mr', 'heart-ar']], ['heart-mr', 'Systolic murmur, even all the way', 'One long whoosh from lub to dub.', ['heart-as', 'heart-ar']], ['heart-ar', 'Early diastolic murmur that fades', 'A soft sigh right after dub.', ['heart-mr', 'heart-s3']],
    ['heart-s3', 'A third heart sound', 'A low extra thud soon after dub. It can be normal in the young.', ['heart-ok', 'heart-ar']], ['heart-rub', 'A friction rub', 'Scratchy, like steps in snow, up to three times a beat.', ['heart-mr', 'heart-s3']], ['heart-far', 'Faint, distant heart sounds', 'As if through a pillow.', ['heart-ok', 'heart-rub']],
  ]);
  group('lung', [
    ['lung-ok', 'Normal breath sounds', 'A soft rustle, longer breathing in than out.', ['lung-quiet', 'lung-bron'], 1], ['lung-wheeze', 'Wheezing on breathing out', 'Musical, on the way out.', ['lung-stridor', 'lung-crack']], ['lung-crack', 'Crackles', 'Small pops while breathing in. Fine ones come late in the breath, coarse ones earlier.', ['lung-wheeze', 'lung-rub']],
    ['lung-bron', 'Bronchial breathing with crackles', 'Loud and hollow, out at least as long as in, with a gap between, and pops.', ['lung-crack', 'lung-ok']], ['lung-stridor', 'Stridor', 'One high note on breathing in, loudest at the neck.', ['lung-wheeze', 'lung-crack']], ['lung-quiet', 'No breath sounds on one side', 'One side rustles, the other is silent.', ['lung-ok', 'lung-bron']], ['lung-rub', 'Pleural rub', 'A creak, like new leather, in and out.', ['lung-crack', 'lung-wheeze']],
  ]);
  group('cxr', [
    ['cxr-ok', 'Normal chest X-ray', 'Dark lungs to the edge, sharp corners at the diaphragm, a heart less than half as wide as the chest.', ['cxr-copd', 'cxr-pna'], 1], ['cxr-pna', 'Consolidation in one lobe', 'A white patch in one part of a lung, with dark air tubes in it.', ['cxr-eff', 'cxr-edema']], ['cxr-ptx', 'Pneumothorax', 'A thin line, and beyond it no lung markings at all.', ['cxr-tens', 'cxr-ok']], ['cxr-tens', 'Tension pneumothorax', 'One side black and empty, the heart and windpipe pushed to the other side.', ['cxr-ptx', 'cxr-eff']],
    ['cxr-edema', 'Fluid in both lungs, large heart', 'White around both hila like wings, a wide heart, blunt corners.', ['cxr-pna', 'cxr-eff']], ['cxr-eff', 'Pleural effusion', 'White at the bottom with a curved upper edge. The corner is gone.', ['cxr-pna', 'cxr-edema']], ['cxr-copd', 'Overinflated lungs', 'Long dark lungs, flat diaphragms, a narrow heart.', ['cxr-ok', 'cxr-ptx']], ['cxr-air', 'Free air under the diaphragm', 'A dark crescent between the diaphragm and the liver. Only seen sitting or standing up.', ['cxr-ok', 'cxr-eff']],
    ['cxr-wide', 'Widened mediastinum', 'The middle shadow above the heart is too broad.', ['cxr-hila', 'cxr-edema']], ['cxr-cav', 'A cavity in an upper lobe', 'A ring with a dark middle, near the top.', ['cxr-pna', 'cxr-ptx']], ['cxr-hila', 'Large lymph nodes at both hila', 'Two round lumps beside the heart, on both sides.', ['cxr-wide', 'cxr-edema']],
  ]);
  group('smear', [
    ['smear-ok', 'Normal blood cells', 'Round red cells of one size, pale in the middle third.', ['smear-micro', 'smear-sphero'], 1], ['smear-micro', 'Small, pale red cells', 'Smaller than a lymphocyte\u2019s nucleus, more pale than red.', ['smear-ok', 'smear-sphero']], ['smear-macro', 'Large oval red cells, neutrophils with too many lobes', 'Big ovals, and a neutrophil with six lobes.', ['smear-ok', 'smear-blast']], ['smear-sickle', 'Sickle cells', 'Crescents with pointed ends.', ['smear-schisto', 'smear-ok']],
    ['smear-schisto', 'Red cell fragments', 'Helmets, triangles, torn bits. Then look at the platelets: few of them is an alarm.', ['smear-sickle', 'smear-sphero']], ['smear-sphero', 'Spherocytes', 'Small, dark and round, with no pale middle.', ['smear-micro', 'smear-schisto']], ['smear-blast', 'Blast cells', 'Large cells that are nearly all nucleus, fine-grained, often with a paler spot inside.', ['smear-atyp', 'smear-macro']], ['smear-malaria', 'Parasites in the red cells', 'Fine rings with a dot, inside the red cells.', ['smear-schisto', 'smear-ok']],
    ['smear-atyp', 'Atypical lymphocytes', 'Large lymphocytes with a lot of pale blue around them, hugging the red cells.', ['smear-blast', 'smear-macro']], ['smear-roul', 'Red cells stacked like coins', 'Rouleaux: rows of red cells like rolls of coins.', ['smear-ok', 'smear-micro']],
  ]);
  group('skin', [
    ['skin-ok', 'Normal skin', 'Even color, no spots.', ['skin-tan', 'skin-pete'], 1], ['skin-em', 'A large red patch or ring that spreads', 'Red, usually wider than 5 cm, growing for days. The middle may be clear or evenly red.', ['skin-cell', 'skin-psor']], ['skin-zos', 'Blisters in a band on one side', 'Groups of small blisters on red skin that stop at the midline.', ['skin-cell', 'skin-hives']], ['skin-hives', 'Hives', 'Raised, pale-centered, itchy patches. Each one is usually gone within a day, while others come.', ['skin-em', 'skin-pete']], ['skin-pete', 'Pinpoint spots that do not fade when pressed', 'Petechiae: tiny, flat, dark red.', ['skin-purp', 'skin-hives']], ['skin-purp', 'Larger purple patches that do not fade when pressed', 'Purpura: blood that has left the vessels.', ['skin-pete', 'skin-cell']],
    ['skin-malar', 'A butterfly rash over cheeks and nose', 'Red over both cheeks, and it spares the folds beside the nose.', ['skin-hives', 'skin-cell']], ['skin-cell', 'A hot, red, spreading area with blurred edges', 'One patch, warm, swollen, without a sharp border. A sharp raised border would suggest erysipelas.', ['skin-em', 'skin-zos']], ['skin-psor', 'Thick red patches with silvery scales', 'Sharp edges, on elbows and knees.', ['skin-em', 'skin-malar']], ['skin-splint', 'Thin dark lines under the nails', 'Splinter hemorrhages: like splinters of wood.', ['skin-pete', 'skin-ok']], ['skin-jaun', 'Yellow skin and eyes', 'Best seen in the white of the eye.', ['skin-tan', 'skin-ok']], ['skin-tan', 'Darker skin, most in the creases', 'Darker in the paw creases, on scars and gums, also where no sun goes.', ['skin-jaun', 'skin-ok']],
  ]);
  group('throat', [
    ['throat-ok', 'Normal throat', 'Pink, moist, small tonsils.', ['throat-red', 'throat-tongue'], 1], ['throat-exu', 'Large tonsils with white patches', 'Red, swollen, with white spots on them.', ['throat-red', 'throat-ok']], ['throat-red', 'Red throat without patches', 'Red, but no white on the tonsils.', ['throat-exu', 'throat-ok']], ['throat-tongue', 'A smooth, red tongue', 'The little bumps are gone.', ['throat-red', 'throat-dark']], ['throat-dark', 'Dark patches on the gums', 'Brown patches inside the cheeks and on the gums.', ['throat-tongue', 'throat-ok']],
  ]);
  group('cth', [
    ['cth-ok', 'Normal head CT', 'Both sides alike, dark fluid spaces in the middle, no white where none belongs.', ['cth-sdh', 'cth-isch'], 1], ['cth-sah', 'Blood around the base of the brain', 'White in the star-shaped spaces at the base.', ['cth-ich', 'cth-sdh']], ['cth-edh', 'A lens-shaped bleed under the skull', 'White and bulging like a lens. It stops at the sutures.', ['cth-sdh', 'cth-ich']], ['cth-sdh', 'A crescent-shaped bleed under the skull', 'A white or grey crescent along one side. It crosses the sutures, not the midline.', ['cth-edh', 'cth-sah']], ['cth-ich', 'A bleed inside the brain', 'A white lump within the brain itself.', ['cth-sah', 'cth-isch']], ['cth-isch', 'A dark wedge: an infarct', 'A darker area that follows one artery.', ['cth-ich', 'cth-ok']],
  ]);
  group('crys', [
    ['crys-none', 'No crystals', 'Cells perhaps, but nothing that shines.', ['crys-gout', 'crys-cppd'], 1], ['crys-gout', 'Needles, negative under polarized light', 'Thin needles, yellow when they lie along the axis.', ['crys-cppd', 'crys-none']], ['crys-cppd', 'Short blocks, weakly positive under polarized light', 'Stubby rhomboids, blue when they lie along the axis. They shine only faintly and are easy to miss.', ['crys-gout', 'crys-none']],
  ]);
  group('urine', [
    ['urine-ok', 'Clear urine sediment', 'Next to nothing.', ['urine-wbc', 'urine-rbc'], 1], ['urine-wbc', 'White cells and bacteria', 'Grainy round cells and small rods.', ['urine-rbc', 'urine-cast']], ['urine-rbc', 'Red cells, all alike', 'Even red discs. Misshapen ones would point to the filters.', ['urine-cast', 'urine-wbc']], ['urine-cast', 'Red cell casts', 'Red cells packed in a tube: they come from the kidney\u2019s filters.', ['urine-rbc', 'urine-wbc']],
  ]);
  D.pictures(P); D.GROUPS = { ecg: 'ECGs', heart: 'Heart sounds', lung: 'Lung sounds', cxr: 'Chest X-rays', smear: 'Blood smears', skin: 'Skin', throat: 'Throats', cth: 'Head CTs', crys: 'Crystals', urine: 'Urine' };
  return P;
});
