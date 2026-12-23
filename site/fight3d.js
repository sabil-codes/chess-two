// site/fight3d.js: the boxing match beside the board. It decides who throws what and when, keeps the two players at
// boxing distance, makes fists land where they should at the right moment, and plans the camera. It only watches the chess
// game (through event()) and never changes it. No DOM and no drawing: site/arena3d.js draws, site/motion3d.js moves.
// UMD: window.ChessTwoFight3D / module.exports.
//
//   const F = createFight(ChessTwoMotion3D);
//   F.set('near'|'far', motor|null, {posture})   who is in the ring ('near' is you, seen from behind)
//   F.event(type, data)     'start' {}                    both run in and square up
//                           'launch' {by, eta?, power?}   that side moved a piece. With eta (seconds) a capture is expected
//                                                         then, and the blow is timed to land on it
//                           'capture' {by, power, streak} a piece was taken: by's blow lands. power 1 pawn, 2 knight or
//                                                         bishop, 3 rook, 4 queen
//                           'check' {by}                  by points at the other player
//                           'over' {winner|null}          knockout and celebration, or a glove touch for a draw
//                           'emote' {by, name, dur, fn?}  see EMOTES, or fn(motor) fills the pose itself
//   F.update(dt)            advance; F.view = camera wish {az, el, tight, ko}, F.fx = things to draw this frame
//                           [{type: 'hit'|'block'|'whiff'|'step'|'fall'|'swing', x, y, z, power, kind, by}]
//   F.on(fn)                the same things as they happen, for sounds: fn(fx), and 'start', 'check' {by} and 'over' {by: winner|null}
;(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.ChessTwoFight3D = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const HEAD_R = .078, BODY_R = .088, GLOVE = .092, GUARD = .735, TALK = .85; // sizes and distances, players being about .95 tall
  // blows by weight: [clip, weight in the draw]
  const BLOWS = {
    1: [['jab', 3], ['cross', 3], ['jab2', 2], ['leadupper', 1]],
    2: [['onetwo', 3], ['hooks', 3], ['body', 2], ['jabjab', 1]],
    3: [['uppercut', 3], ['overhand', 3], ['three', 2]],
    4: [['jabupper', 3], ['uppercut', 2], ['overhand', 2]]
  };
  const EMOTES = { cheer: ['fistpump', 'cheer'], dance: ['dance'], clap: ['clap'], groove: ['groove'], shuffle: ['shuffle'], point: ['point'], win: ['winjump'], stomp: ['tantrum'], lose: ['hurt'] };

  function createFight(MOT) {
    const F = { near: null, far: null, fx: [], time: 0, slow: 1, view: { az: 0, el: 0, tight: 0, ko: 0 }, axis: 0, axisTo: 0, cx: 0, cz: 0, phase: 'idle', lively: 1 };
    const subs = []; F.on = fn => { subs.push(fn); return F; };
    let stop = 0, slowT = 0, slowK = 1, nextAct = 1.2, seed = 7919, shakeN = 0;
    const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); }; // its own dice, never the game's
    const pick = l => { let s = 0; for (const e of l) s += e[1]; let r = rnd(0, s); for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return l[0][0]; };
    const emit = e => { F.fx.push(e); for (const f of subs) try { f(e); } catch (x) {} };
    const other = f => f.k === 'near' ? F.far : F.near;
    const tmp = {}, tmp2 = {}, tmp3 = {};

    F.set = function (k, M, meta) {
      const cur = F[k]; if (!M) { F[k] = null; return; }
      if (cur && cur.M === M) return;
      const f = F[k] = { k, M, meta: meta || {}, state: 'guard', until: 0, plan: null, def: null, vx: 0, vz: 0, kx: 0, kz: 0, loop: '', loopT: 0, wx: 0, wz: 0, dist: GUARD, dizzy: 0, down: 0, em: null, queue: [] };
      M.feet = 1; const h = home(f); M.pos.x = h.x; M.pos.z = h.z; M.yaw = faceYaw(f); M.snap(); guard(f, 0);
    };
    function home(f) { const s = f.k === 'near' ? -1 : 1, d = F.dist() / 2, a = F.axis; return { x: F.cx + Math.sin(a) * d * s, z: F.cz - Math.cos(a) * d * s }; } // near stands at +z, far at -z, before circling
    F.dist = () => F.phase === 'over' ? TALK : GUARD;
    function faceYaw(f) { const o = other(f); if (o) return Math.atan2(o.M.pos.x - f.M.pos.x, o.M.pos.z - f.M.pos.z); return f.k === 'near' ? Math.PI : 0; }
    function guard(f, blend) {
      const loops = [['guard', 3], ['bounce', 2], ['hop', 3]].filter(l => l[0] !== f.loop); f.loop = pick(loops);
      f.state = 'guard'; f.plan = null; f.M.feet = 1; f.M.play(f.loop, { at: rnd(0, 1), rate: rnd(.92, 1.12), blend: blend === undefined ? .3 : blend }); f.loopT = rnd(1.6, 3.6); f.M.lookW = 1;
    }
    const free = f => f && (f.state === 'guard' || f.state === 'taunt' || f.state === 'emote');
    const downed = f => f && (f.state === 'fall' || f.state === 'floor' || f.state === 'getup');

    // ---------- throwing ----------
    // hits: what becomes of each punch: 'hit', 'block', 'slip' (a duck or a weave) or 'short'
    function strike(f, name, res, o) {
      const c = f.M.pack.clips[name]; if (!c || !c.hits.length) return; o = o || {};
      if (downed(f)) { f.down = 0; }
      const hits = c.hits.map((h, i) => ({ t: h[0], hand: h[1], kind: h[2], at: h[3], res: Array.isArray(res) ? res[Math.min(i, res.length - 1)] : res, power: o.power || .5, done: false }));
      if (o.from) hits.splice(0, o.from); // join a long combination near its end
      const first = hits[0].t, lead = o.lead === undefined ? first : clamp(o.lead * (o.rate || 1), .06, first);
      f.state = 'strike'; f.M.feet = 1; f.M.lookW = 1; f.M.play(name, { at: first - lead, rate: o.rate || 1, blend: o.blend || (lead < .2 ? .1 : .18) });
      f.plan = { name, hits, heavy: !!o.heavy, finish: o.finish || null, end: o.cut || c.dur, power: o.power || .5, warned: false, hold: o.hold || 0 };
      f.def = null; const d = other(f); if (d && hits[0].res !== 'hit') defend(d, hits, f);
      return f.plan;
    }
    // the other player sees it coming: cover up, or get out of the way, in time with the punch
    function defend(d, hits, f) {
      if (!free(d)) return; const h = hits.find(x => x.res === 'block' || x.res === 'slip'); if (!h) return;
      const eta = (h.t - f.M.t) / f.M.rate, slip = h.res === 'slip', name = slip ? (rnd(0, 1) < .6 ? 'duck' : 'weave') : 'block', peak = slip ? (name === 'duck' ? .42 : .28) : .4;
      d.def = { name, at: F.time + Math.max(0, eta - peak), from: Math.max(0, peak - eta), last: hits[hits.length - 1].t };
    }
    function targetOf(f, h, out) { // where this fist should be when it lands: the wrist, a glove's length short of the surface
      const d = other(f), M = d.M, sh = f.M.point(h.hand === 'l' ? 'upperarm_l' : 'upperarm_r', tmp3);
      let r;
      if (h.res === 'block') { const a = M.point('hand_l', tmp), b = M.point('hand_r', tmp2); out.x = (a.x + b.x) / 2; out.y = (a.y + b.y) / 2 + .02; out.z = (a.z + b.z) / 2; r = .05; }
      else if (h.at === 'body') { M.point('spine_02', out); out.y += .02; r = BODY_R; }
      else { M.point('head', out, 0, .05, 0); r = HEAD_R; }
      let ux = out.x - sh.x, uz = out.z - sh.z; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; let uy = 0;
      if (h.kind === 'hook') { const a = (h.hand === 'l' ? -1 : 1) * .85, c = Math.cos(a), s = Math.sin(a), x = ux * c + uz * s; uz = -ux * s + uz * c; ux = x; }
      if (h.kind === 'upper') { uy = .75; out.y -= .035; }
      const n = Math.hypot(1, uy); h.dx = ux / n; h.dy = uy / n; h.dz = uz / n;
      out.cx = out.x - h.dx * r; out.cy = out.y - h.dy * r; out.cz = out.z - h.dz * r; // where glove meets face
      out.x -= h.dx * (r + GLOVE); out.y -= h.dy * (r + GLOVE); out.z -= h.dz * (r + GLOVE); return out;
    }
    function land(f, h) {
      const d = other(f); if (!d) return; const T = targetOf(f, h, h.pt || (h.pt = {})), P = h.power, last = f.plan && h === f.plan.hits[f.plan.hits.length - 1];
      if (h.res === 'hit') {
        d.M.hit({ x: h.dx, y: h.dy, z: h.dz }, clamp(.45 + P * .55, .5, 2.2), h.at === 'body'); d.kx += h.dx * (.35 + P * .45); d.kz += h.dz * (.35 + P * .45); d.def = null;
        emit({ type: 'hit', x: T.cx, y: T.cy, z: T.cz, dx: h.dx, dy: h.dy, dz: h.dz, power: P, kind: h.kind, by: f.k });
        stop = Math.max(stop, .035 + .03 * P); if (last && f.plan.heavy) { slowT = .5; slowK = .28; }
        if (last && f.plan.finish) react(d, f.plan.finish, h); else if (!downed(d) && d.state !== 'strike' && P >= .8) { d.state = 'stun'; d.until = F.time + .3 + P * .22; d.dizzy = Math.max(d.dizzy, P > 1.4 ? 1.4 : 0); d.M.play(h.at === 'body' ? 'hurt' : 'dizzy', { at: rnd(0, 1), blend: .2, rate: 1.3 }); }
      } else if (h.res === 'block') {
        d.M.hit({ x: h.dx, y: 0, z: h.dz }, .28 + P * .2, true); d.kx += h.dx * .22; d.kz += h.dz * .22; stop = Math.max(stop, .018);
        emit({ type: 'block', x: T.cx, y: T.cy, z: T.cz, power: P, kind: h.kind, by: f.k });
      } else emit({ type: 'whiff', x: T.x, y: T.y, z: T.z, power: P, kind: h.kind, by: f.k });
    }
    function react(d, how, h) { // knocked down
      d.state = 'fall'; d.def = null; d.plan = null; d.M.feet = 0; d.M.lookW = 0; d.how = how; d.fell = false;
      const K = { flung: [0, .06, 1.5], tumble: [.06, .07, 1.5], sitdown: [.62, .16, .8], ko: [.05, .12, .5] }[how]; d.M.play(how, { at: K[0], blend: K[1], rate: how === 'sitdown' ? 1.25 : how === 'ko' ? 1.15 : 1 }); d.kx += h.dx * K[2]; d.kz += h.dz * K[2];
    }

    // ---------- the match ----------
    F.event = function (type, e) {
      e = e || {}; const f = e.by && F[e.by], d = f && other(f);
      if (type === 'start') { F.phase = 'spar'; F.axis = F.axisTo = 0; F.cx = F.cz = 0; for (const k of ['near', 'far']) { const p = F[k]; if (!p) continue; p.em = null; p.def = p.plan = null; p.dizzy = p.down = 0; p.kx = p.kz = p.vx = p.vz = 0; enter(p); } nextAct = 1.9; emit({ type: 'start' }); return; }
      if (type === 'over') { over(e.winner && F[e.winner] ? e.winner : null); emit({ type: 'over', by: F.winner }); return; }
      if (type === 'emote') { if (f && (EMOTES[e.name] || e.fn)) f.em = { name: e.name, t: F.time, until: F.time + (e.dur || 2.4), fn: e.fn, from: e.from }; return; }
      if (F.phase !== 'spar' || !f || !d || f.state === 'enter' || d.state === 'enter') return;
      if (type === 'launch') {
        if (e.eta !== undefined && e.eta < 1.6) { // a capture is on its way: wind up now, land with it
          const p = clamp(e.power || 1, 1, 4), name = pick(BLOWS[p]), c = f.M.pack.clips[name], h = c.hits[c.hits.length - 1][0], first = c.hits[0][0];
          if (f.state === 'strike' && f.plan && f.plan.await) return;
          const wait = Math.max(0, e.eta - h);
          f.wind = { name, power: p, go: F.time + wait, eta: F.time + e.eta, expire: F.time + e.eta + .5 }; nextAct = Math.max(nextAct, e.eta + 1);
          if (wait < .02) beginWind(f);
        } else if (free(f) && F.time > (f.quiet || 0)) { f.quiet = F.time + .8; strike(f, rnd(0, 1) < .6 ? 'jab' : 'jab2', rnd(0, 1) < .55 ? 'block' : 'slip', { lead: .2, power: .4 }); nextAct = Math.max(nextAct, 1.1); }
        return;
      }
      if (type === 'capture') { blow(f, d, clamp(Math.round(e.power || 1), 1, 5), e.streak || 1); return; }
      if (type === 'check') { emit({ type: 'check', by: f.k }); if (free(f)) taunt(f, 'point', 1.5); return; }
    };
    function beginWind(f) { // the punches before the last are part of the wind-up; the last is held back until the capture is real
      const w = f.wind, c = f.M.pack.clips[w.name], late = Math.max(0, F.time - (w.eta - c.hits[c.hits.length - 1][0]));
      const pl = strike(f, w.name, 'block', { power: .5 + w.power * .3, lead: Math.max(.08, c.hits[0][0] - late) }); f.wind = null; if (pl) { pl.await = w; }
    }
    const FINISH = { 3: ['sitdown', 'tumble'], 4: ['tumble', 'sitdown'], 5: ['flung', 'tumble'] }; // only the heaviest blow lifts anyone off the floor
    function blow(f, d, p, streak) {
      const heavy = p >= 3 || streak >= 3, w = 1 + (p - 1) * .38, finish = p >= 3 ? FINISH[Math.min(5, p)][rnd(0, 1) < .6 ? 0 : 1] : streak >= 3 ? 'sitdown' : null;
      nextAct = Math.max(nextAct, finish ? 3.2 : 1.5); f.wind = null; d.wind = null; f.em = f.em && F.time - f.em.t > .3 ? null : f.em;
      if (downed(d) && d.state !== 'getup') { taunt(f, rnd(0, 1) < .5 ? 'point' : 'beckon', 1.3); return; } // already on the floor
      // a punch already on its way becomes this blow
      if (f.state === 'strike' && f.plan) {
        const left = f.plan.hits.filter(h => !h.done), soon = left.find(h => (h.t - f.M.t) / f.M.rate < .3) || left[0];
        if (soon && (soon.t - f.M.t) / f.M.rate < .34) { for (const h of f.plan.hits) if (h.t >= soon.t) h.res = 'hit'; for (const h of left) h.power = w * (h === left[left.length - 1] ? 1 : .6); soon.power = Math.max(soon.power, w * .8); f.plan.heavy = heavy; f.plan.finish = finish; f.plan.await = null; f.M.rate = Math.max(f.M.rate, 1.15); d.def = null; return; }
      }
      const name = pick(BLOWS[Math.min(4, p)]), c = f.M.pack.clips[name], one = c.hits.length === 1;
      strike(f, name, 'hit', { from: one ? 0 : c.hits.length - 2, lead: one ? .16 : .14, power: w, heavy, finish, rate: 1.08, blend: .09 }); if (f.plan) f.plan.hits.forEach((h, i) => { if (i < f.plan.hits.length - 1) h.power = w * .6; });
    }
    function taunt(f, name, dur) { f.state = 'taunt'; f.M.feet = .6; f.M.play(name, { blend: .32, at: name === 'point' ? .1 : .3 }); f.until = F.time + Math.min(dur, f.M.pack.clips[name].dur - .1); }
    function enter(f) {
      f.state = 'enter'; f.t0 = F.time + (f.k === 'near' ? 0 : .3); const h = home(f), s = f.k === 'near' ? -1 : 1; f.goal = h; f.sx = h.x + s * 1.5; f.sz = h.z + (f.k === 'near' ? .35 : -.25);
      f.M.pos.x = f.sx; f.M.pos.z = f.sz; f.M.yaw = Math.atan2(h.x - f.sx, h.z - f.sz); f.M.feet = 0; f.M.snap(); f.M.play('run', { at: rnd(0, .5), rate: 1.05, blend: 0 });
    }
    function over(w) {
      F.phase = 'over'; nextAct = 99; const W = w && F[w], Ls = w && other(W);
      F.winner = w; F.overT = F.time;
      if (W && Ls) { W.wind = Ls.wind = null; if (downed(Ls)) { Ls.stay = true; W.state = 'strike0'; W.until = F.time; } else { W.em = Ls.em = null; Ls.stay = true; strike(W, 'jabupper', 'hit', { lead: .12, power: 2.3, heavy: true, finish: 'ko', rate: 1.05, blend: .1 }); W.plan.hits[0].power = 1; W.plan.hits[W.plan.hits.length - 1].ko = true; } }
      else for (const k of ['near', 'far']) if (F[k]) { F[k].wind = null; F[k].em = { name: 'clap', t: F.time, until: F.time + 4 }; if (!downed(F[k])) guard(F[k]); }
    }

    // ---------- between captures they spar: jabs that are blocked or slipped, feints, circling, talk ----------
    function spar() {
      const a = F.near, b = F.far; if (!a || !b || !free(a) || !free(b) || a.em || b.em || a.wind || b.wind) { nextAct = .3; return; }
      const f = rnd(0, 1) < .5 ? a : b, d = other(f), r = rnd(0, 1); nextAct = rnd(1.3, 2.6) / F.lively;
      if (r < .30) strike(f, pick([['jab', 3], ['jab2', 2]]), rnd(0, 1) < .55 ? 'block' : 'slip', { power: .35, lead: .24 });
      else if (r < .44) { strike(f, pick([['onetwo', 2], ['hooks', 2], ['jabjab', 1]]), ['block', rnd(0, 1) < .5 ? 'block' : 'slip'], { power: .4, lead: .28 }); nextAct += .5; }
      else if (r < .52) { strike(f, 'body', 'block', { power: .35, lead: .26 }); nextAct += .4; }
      else if (r < .62) { strike(f, 'jab2', 'short', { power: .2, lead: .22, cut: .3 }); d.def = { name: 'weave', at: F.time + .05, from: 0, last: 0 }; } // a feint
      else if (r < .72) { taunt(f, 'point', rnd(1.1, 1.9)); nextAct += .9; }
      else if (r < .82) { taunt(f, 'beckon', rnd(1.4, 2.2)); nextAct += 1; }
      else { F.axisTo = clamp(F.axisTo + (rnd(0, 1) < .5 ? -1 : 1) * rnd(.25, .55), -.5, .5); nextAct *= .7; }
    }

    F.update = function (real) {
      F.fx.length = 0; real = Math.min(real, .05);
      // a blow holds the picture for a moment, and a big one plays on slowly: this is the fighters' own clock only
      let k = 1; if (stop > 0) { stop -= real; k = .06; } else if (slowT > 0) { slowT -= real; k = slowK + (1 - slowK) * smooth(1 - slowT / .5) * .6; }
      F.slow = k; const dt = real * k; F.time += dt;
      const now = F.time, both = F.near && F.far;
      F.axis += (F.axisTo - F.axis) * (1 - Math.exp(-dt * 1.6));
      if (F.phase === 'spar' && (nextAct -= dt) <= 0) spar();
      for (const key of ['near', 'far']) {
        const f = F[key]; if (!f) continue; const M = f.M, o = other(f), h = home(f);
        if (f.wind && now >= f.wind.go && (free(f) || f.state === 'stun')) beginWind(f); if (f.wind && now > f.wind.expire) f.wind = null;
        // what each state does next
        if (f.state === 'enter') {
          const T = 1.25, k1 = clamp((now - f.t0) / T, 0, 1), e = 1 - (1 - k1) * (1 - k1) * (1 - .35 * k1); M.pos.x = f.sx + (h.x - f.sx) * e; M.pos.z = f.sz + (h.z - f.sz) * e;
          const run = Math.atan2(h.x - f.sx, h.z - f.sz), want = f.k === 'near' ? Math.PI : 0, turn = smooth((k1 - .72) / .28); M.yaw = run + Math.atan2(Math.sin(want - run), Math.cos(want - run)) * turn; if (k1 < .8) M.rate = 1.05; 
          if (k1 >= 1 || (k1 > .84 && M.name === 'run')) { if (M.name === 'run') { M.play('hop', { blend: .4 }); f.loop = 'hop'; M.feet = 1; } if (k1 >= 1) { f.state = 'guard'; f.loopT = 1.2; } }
        } else if (f.state === 'strike') {
          const pl = f.plan; if (!pl) guard(f);
          else if (pl.await && !pl.await.done) { // hold the last punch until the capture comes, or let it go
            const h1 = pl.hits[pl.hits.length - 1], tr = h1.t - M.t; if (tr < .14 && now < pl.await.expire) M.rate = Math.max(.05, M.rate * Math.exp(-dt * 30)); else if (now >= pl.await.expire) { M.rate = 1; pl.await = null; if (!downed(o)) defend(o, [h1], f); }
          } else if (M.rate < 1) M.rate = 1.15;
        } else if (f.state === 'stun' && now >= f.until) guard(f, .4);
        else if (f.state === 'taunt' && now >= f.until) guard(f, .35);
        else if (f.state === 'fall') {
          if (!f.fell && M.t > ({ flung: .42, tumble: .26, sitdown: 1.12, ko: 3.5 }[f.how])) { f.fell = true; M.point('pelvis', tmp); emit({ type: 'fall', x: tmp.x, y: 0, z: tmp.z, power: f.how === 'flung' ? 1.5 : 1, by: f.k }); }
          if (M.done()) { if (f.how === 'tumble') { f.dizzy = .8; guard(f, .3); } else { f.state = 'floor'; f.until = now + (f.how === 'ko' || f.stay ? 1e9 : .25); f.dizzy = Math.max(f.dizzy, f.stay ? 1e9 : 1.6); } }
        } else if (f.state === 'floor' && now >= f.until) { f.state = 'getup'; M.play('getup', { rate: 1.3, blend: .3 }); }
        else if (f.state === 'getup' && M.t > M.clip.dur * .9) { guard(f, .4); nextAct = Math.max(nextAct, .7); }
        else if (f.state === 'guard' && (f.loopT -= dt) <= 0) guard(f, .5);
        // celebration
        if (F.phase === 'over' && f.k === F.winner && f.state !== 'strike' && f.state !== 'party') { f.state = 'party'; f.stage = 0; f.until = 0; M.feet = 0; }
        if (f.state === 'party' && now >= f.until) { const seq = ['winjump', 'fistpump', 'dance', 'cheer', 'groove'], n = seq[f.stage % seq.length]; f.stage++; M.play(n, { blend: .35 }); f.until = now + (M.clip.loop ? M.clip.dur * (n === 'cheer' ? 2 : 1.5) : M.clip.dur - .15); }
        // an emote the player asked for, when the hands are free
        if (f.em) { if (now > f.em.until || f.state === 'fall') { if (f.state === 'emote') guard(f, .35); f.em = null; } else if (f.state === 'guard' || f.state === 'taunt') { const l = EMOTES[f.em.name]; f.state = 'emote'; M.feet = f.em.name === 'point' || f.em.name === 'clap' ? 1 : 0; if (f.em.fn) { if (f.em.from) f.em.from(); f.em.until = Math.max(f.em.until, now + 1.2); M.pose(f.em.fn, .3); } else M.play(l[Math.floor(rnd(0, l.length * .999))], { blend: .3 }); } else if (f.state === 'emote' && M.done()) M.play(M.name, { blend: .3 }); }
        // cover up or slip in time
        if (f.def && now >= f.def.at) { const D = f.def; if (free(f)) { f.state = 'cover'; M.play(D.name, { at: D.from, blend: .16, rate: 1 }); f.until = now + (M.clip.dur - D.from) * .92; f.dl = D.last; } f.def = null; }
        if (f.state === 'cover') { const s = o && o.plan, busy = s && s.hits.some(x => !x.done && x.res === 'block'); if (M.name === 'block' && busy && M.t > .38) M.rate = .12; else M.rate = 1; if (M.t > M.clip.dur * .9) guard(f, .25); }

        // where to stand
        let tx = h.x, tz = h.z, stiff = 26, damp = 9.5;
        const st = f.state === 'strike' && f.plan && o, moves = f.state !== 'enter' && f.state !== 'fall' && f.state !== 'floor' && f.state !== 'getup';
        const yw = f.state === 'enter' ? M.yaw : faceYaw(f); if (f.state !== 'enter' && f.state !== 'fall' && f.state !== 'floor') { let dy = Math.atan2(Math.sin(yw - M.yaw), Math.cos(yw - M.yaw)); if (f.state === 'party') { dy = Math.atan2(Math.sin(F.camYaw - M.yaw), Math.cos(F.camYaw - M.yaw)); } M.yaw += dy * (1 - Math.exp(-dt * (st ? 14 : f.state === 'party' ? 3.5 : 7))); }
        for (const r of M.reach) r.want = 0;
        if (st) {
          const next = f.plan.hits.find(x => !x.done); f.vx *= Math.exp(-dt * 12); f.vz *= Math.exp(-dt * 12);
          if (next) {
            // glide so that this fist, as recorded, ends on its mark: the feet do the walking
            if (next.pk === undefined) next.pk = M.peek(M.name, next.t, [next.hand === 'l' ? 'hand_l' : 'hand_r'])[0];
            const tr = Math.max(.012, (next.t - M.t) / Math.max(M.rate, .2)), g = targetOf(f, next, next.pt || (next.pt = {})), c = Math.cos(M.yaw), s = Math.sin(M.yaw), rx = next.pk.x + (next.pk.px - M.path.x), rz = next.pk.z + (next.pk.pz - M.path.z);
            const short = next.res === 'short' ? .2 : 0; let ex = g.x - next.dx * short - (M.pos.x + rx * c + rz * s), ez = g.z - next.dz * short - (M.pos.z - rx * s + rz * c); const k2 = Math.min(1, dt / tr * (tr > .25 ? .75 : 1.15)); let mx = ex * k2, mz = ez * k2; const lim = 4.6 * dt, l = Math.hypot(mx, mz); if (l > lim) { mx *= lim / l; mz *= lim / l; }
            M.pos.x += mx; M.pos.z += mz;
          }
          for (const x of f.plan.hits) if (x.res !== 'short' && x.res !== 'slip') { const u = M.t - x.t, w = u < 0 ? smooth(1 + u / .11) : u < .03 ? 1 : smooth(1 - (u - .03) / .13); if (w > .01) { const r = M.reach[x.hand === 'l' ? 0 : 1]; if (w > r.want) { r.want = w; const g = x.done && x.pt ? x.pt : targetOf(f, x, x.pt || (x.pt = {})); r.x = g.x; r.y = g.y; r.z = g.z; } } }
        } else if (moves) {
          const ax = (tx - M.pos.x) * stiff - f.vx * damp, az = (tz - M.pos.z) * stiff - f.vz * damp; f.vx += ax * dt; f.vz += az * dt; const v = Math.hypot(f.vx, f.vz); if (v > 1.1) { f.vx *= 1.1 / v; f.vz *= 1.1 / v; } M.pos.x += f.vx * dt; M.pos.z += f.vz * dt;
        }
        // shoved back by a blow
        M.pos.x += f.kx * dt; M.pos.z += f.kz * dt; const kd = Math.exp(-dt * 6.5); f.kx *= kd; f.kz *= kd;
        for (const r of M.reach) r.w = r.want;
        if (o) { o.M.point('head', M.look || (M.look = {}), 0, .06, 0); } else M.look = null;
        if (f.state === 'party' || f.state === 'emote') M.lookW = .25; else if (f.state === 'guard' || f.state === 'strike' || f.state === 'cover') M.lookW = 1; else if (f.state === 'taunt') M.lookW = 1;
        M.posture = f.state === 'guard' || f.state === 'taunt' ? clamp((.45 - (f.meta.posture || .5)) * .3, 0, .16) : 0;
        const before = M.t; M.step(dt);
        if (M.stepped && M.feetW > .5) { M.point('foot_' + M.stepped, tmp); emit({ type: 'step', x: tmp.x, y: 0, z: tmp.z, power: .3, by: f.k }); }
        if (f.state === 'strike' && f.plan) {
          for (const x of f.plan.hits) { if (!x.swung && M.t > x.t - .12) { x.swung = true; M.point(x.hand === 'l' ? 'hand_l' : 'hand_r', tmp); emit({ type: 'swing', x: tmp.x, y: tmp.y, z: tmp.z, power: x.power, kind: x.kind, by: f.k, hand: x.hand }); } if (!x.done && M.t >= x.t - .004) { x.done = true; land(f, x); } }
          if (M.t >= f.plan.end) guard(f, .3);
        }
        f.dizzy = Math.max(0, f.dizzy - dt);
      }
      // the pair must never stand inside each other, whatever the plan was
      if (both) { const a = F.near.M.pos, b = F.far.M.pos, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, min = .36; if (d < min && !downed(F.near) && !downed(F.far)) { const p = (min - d) / 2 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; } }
      // the ring's middle follows the fight a little, and pulls it home
      if (both) { const mx = (F.near.M.pos.x + F.far.M.pos.x) / 2, mz = (F.near.M.pos.z + F.far.M.pos.z) / 2; F.cx += ((mx * .55) - F.cx) * (1 - Math.exp(-dt * .9)); F.cz += ((mz * .55) - F.cz) * (1 - Math.exp(-dt * .9)); }
      // camera wishes
      const hot = f => f && f.state === 'strike' && f.plan && (f.plan.power > .7) ? 1 : 0, V = F.view, clash = Math.max(hot(F.near), hot(F.far)), fallen = downed(F.near) || downed(F.far) ? 1 : 0;
      const e1 = 1 - Math.exp(-real * 4.5); V.tight += (Math.max(clash, fallen * .4) - V.tight) * e1; V.ko += ((F.phase === 'over' ? 1 : 0) - V.ko) * (1 - Math.exp(-real * 1.6));
    };
    F.camYaw = 0;
    return F;
  }
  return { createFight, EMOTES };
});
