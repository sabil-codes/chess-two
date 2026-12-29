// What the zoo itself sounds like while she walks about in it: each place its own quiet air (beds.js), her steps on whatever is under them, and what the
// animals on the screen are up to: a splash from the tub, a page turned, somebody asleep. Everything is soft, and never two things at once from the animals.
// window.ZooPlaceSounds: bedFor(place, sky) which air it is; frame(t, look) once a frame (game.js), look: null while something else is open;
// event(e) for news without a film of its own; again() after a film. After the monkey's trip the zoo stays a little odd to the ear as well (music.js, odd).
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(root); else root.ZooPlaceSounds = make(root); })(typeof self !== 'undefined' ? self : this, function (root){
  'use strict';
  const own = (q, i) => Object.prototype.hasOwnProperty.call(q, i), P = {}, M = () => root.ZooMusic, calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  P.bedFor = function (where, w = {}){
    const dark = w.dark >= .8, inside = { nursery: 'crib', greenhouse: 'glass' }[where]; if (inside) return inside; if (where === 'house') return w.season === 'winter' || dark ? 'fire' : 'home';
    if (where === 'meadow') return 'moon'; if (where === 'beach') return 'sea'; if (w.weather === 'rain' && w.season !== 'winter') return 'rain'; if (w.season === 'winter') return w.weather === 'snow' ? 'storm' : 'snow'; if (dark) return 'dusk';
    if (where === 'forest') return 'forest'; return { petals: 'petals', leaves: 'leaves' }[w.weather] || 'day';
  };
  P.stepOn = (where, w = {}) => where === 'house' || where === 'nursery' ? 'board' : where === 'greenhouse' ? 'heel' : where === 'beach' || w.season === 'winter' && where !== 'meadow' ? 'crunch' : 'grass';
  // a game has air of its own as well: [bed, how odd]. One that moves from room to room says how it stands, with hear() (cues.js)
  const GAME = P.GAME = { scoops: ['day'], smoothies: ['fair'], ledger: ['room'], surf: ['tide'], rewire: ['dark', .1], swing: ['fair'], bubble: ['dusk'], fetch: ['day'], hide: ['forest'], lullaby: ['crib'], medicine: ['home'], dinner: ['fire'] };
  P.gameAir = function (){
    if (root.ZooTrains && root.ZooTrains.active()) return [root.ZooTrains.air()]; // trains
    if (root.ZooWild && root.ZooWild.active()) return [root.ZooWild.air()]; // wild
    const S = root.ZooMonkStage, I = root.ZooMini, r = S && S.active && S.active() ? S.run() : I && I.active && I.active() && I.run ? I.run() : null; if (!r) return [null];
    if (r.game && r.game.hear && !r.over){ const h = r.game.hear(); return [...root.ZooCues.air(h), h]; } return own(GAME, r.id) ? GAME[r.id] : [null];
  };
  // what an animal does: [effect, how many seconds apart, loudness]
  const DOES = P.DOES = { sleep: ['snore', 7, .3], hug: ['coo', 9, .4], chase: ['patter', .9, .5], follow: ['patter', 1.1, .4], paddle: ['bubble', 2.6, .5], zoom: ['patter', 1, .4], parade: ['patter', 1.4, .4], hunt: ['patter', 1.6, .3], ball: ['patter', 1.6, .3], leapfrog: ['bounce', 2.2, .25], build: ['dig', 3, .3], kite: ['whoosh', 6, .25] };
  const WITH = P.WITH = { tub: ['splash', 3.4, .4], clawtub: ['splash', 3.4, .4], ballpit: ['crumbs', 3, .5], ball: ['bounce', 1.6, .3], yarn: ['bounce', 1.8, .2], cactus: ['bonk', 6, .3], tank: ['bubble', 3.2, .5], shelf: ['paper', 4.5, .4], bookcase: ['paper', 4.5, .4], fireplace: ['sigh', 9, .25], swings: ['swing', 1.9, .5], sandbox: ['dig', 3.6, .35], slide: ['whoosh', 5, .5], telescope: ['click', 6, .3], pondlet: ['bubble', 3, .4], paddling: ['splashes', 3.6, .4], sprinkler: ['drops', 2, .5] };
  const ODD = ['trail', 'flowertalk', 'bloom', 'droop', 'plantvoice', 'lean'];
  let foot = 0, next = 0, last = new Map(), odd = 0, k = 0, seen = '', told = null;
  P.again = () => { seen = ''; };
  P.frame = function (t, look){
    const m = M(); if (!m || !m.bed) return; if (!look){ const q = P.gameAir(), key = '-' + q[0]; if (seen !== key){ seen = key; m.bed(q[0]); } m.odd((q[1] || 0) * (calm() ? .4 : 1)); if (q[2]){ const h = Object.assign({ t }, q[2]); for (const [fx, vol, o] of root.ZooCues.wander(h, told, t)) m.sfx(fx, vol, o); told = h; } else told = null; return; }
    const { where, sky, me, animals, pets, cam, busy } = look, bed = P.bedFor(where, sky); if (seen !== bed){ seen = bed; m.bed(bed); }
    const step = Math.floor(me.step / 2); if (me.moving && step !== foot) m.sfx(P.stepOn(where, sky), .45); foot = step;
    const o = look.odd || 0; m.odd(o ? Math.min(.4, .12 + o * .28) * (calm() ? .4 : 1) : 0); if (o && t > odd && !busy){ if (odd) m.sfx(ODD[k++ % ODD.length], .35 + .25 * o, { pan: [-.6, .5, .1, -.2][k % 4] }); odd = t + 8 + (k * 5) % 7; }
    if (busy || t < next) return; let best = null;
    for (const a of animals){ const p = pets.get(a.id), act = p && p.where === where && p.act; if (!act || act.t0 == null && !['chase', 'follow', 'zoom', 'parade'].includes(act.k)) continue; const d = own(WITH, act.use) ? WITH[act.use] : act.k !== 'use' && own(DOES, act.k) ? DOES[act.k] : null, x = (p.x - cam.x) / cam.w * 2 - 1, y = (p.y - cam.y) / cam.h * 2 - 1; if (!d || Math.abs(x) > 1.1 || Math.abs(y) > 1.1) continue; const was = last.get(a.id) || -99; if (t - was < d[1]) continue; if (!best || was < best.was) best = { was, id: a.id, d, x, far: Math.hypot(p.x - me.x, p.y - me.y) }; }
    if (best){ last.set(best.id, t); if (last.size > 80) last.delete(last.keys().next().value); next = t + 1.3; m.sfx(best.d[0], best.d[2] * Math.max(.35, 1 - best.far / 260), { pan: Math.max(-.8, Math.min(.8, best.x)) }); }
  };
  P.NEWS = { arrive: ['doorbell'], egg: ['wobble', 'love'], rehome: ['door', 'goodbye'], friends: ['love'] };
  P.event = function (e){ const m = M(), l = m && own(P.NEWS, e.k) ? P.NEWS[e.k] : []; l.forEach((fx, i) => i ? root.setTimeout(() => m.sfx(fx, .9), i * 700) : m.sfx(fx, .9)); };
  return P;
});
