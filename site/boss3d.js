// site/boss3d.js: the weekly bosses in the ring. Each one is a fighter from site/avatar3d.js in dyed clothes with a big
// made-up head of its own over the real one, like somebody in a mascot costume. Same designs as site/boss-art.js.
// avatar3d.js calls add() while it puts gear on a model whose spec has `boss`; without this file the boss still boxes,
// just bare-headed. Units: the head is a ball of .175 round (0, .1, 0), facing +z.
;(function(root){
  'use strict';
  var TAU = Math.PI * 2, hh = function(a, b){ var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  var HEAD = {
    thicket: function(T, h, m){
      m(h, new T.SphereGeometry(.27, 14, 11), '#356530', 0, .12, 0); m(h, new T.SphereGeometry(.12, 10, 8), '#4c8a42', 0, .42, -.03);
      for (var i = 0; i < 64; i++){ // tufts all over, except where the face is
        var y = 1 - (i + .5) / 32, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > .62 && y > -.55 && y < .5) continue;
        m(h, new T.SphereGeometry(.052 + .03 * hh(i, 1), 6, 5), ['#3c6f35', '#5c9a4a', '#4a8440', '#79b45c'][i % 4], x * .26, .12 + y * .26, z * .26); }
      for (var b = 0; b < 12; b++) m(h, new T.SphereGeometry(.045, 6, 5), b % 2 ? '#6fae56' : '#4c8a42', Math.cos(b / 12 * TAU) * .1, .42 + hh(b, 4) * .08, -.03 + Math.sin(b / 12 * TAU) * .1);
      m(h, new T.SphereGeometry(.17, 12, 9).scale(1, .82, .5), '#1b3a20', 0, .1, .205);
      [-1, 1].forEach(function(s){ m(h, new T.SphereGeometry(.043, 10, 8), '#ffd76a', s * .07, .13, .28); m(h, new T.SphereGeometry(.018, 8, 6), '#1b2415', s * .066, .125, .318);
        m(h, new T.TorusGeometry(.06, .009, 6, 16), '#a57c4b', s * .07, .13, .3); m(h, new T.CapsuleGeometry(.014, .07, 3, 6).rotateZ(Math.PI / 2 - s * .3), '#83bd62', s * .075, .215, .29); });
      m(h, new T.CapsuleGeometry(.007, .07, 3, 6).rotateZ(Math.PI / 2), '#ffd76a', 0, .03, .292);
    },
    gatehouse: function(T, h, m){
      var st = '#8d929c', dk = '#646a75';
      m(h, new T.BoxGeometry(.42, .46, .36), st, 0, .12, 0); m(h, new T.BoxGeometry(.46, .05, .4), dk, 0, .36, 0);
      [-1, 1].forEach(function(s){ m(h, new T.CylinderGeometry(.1, .11, .6, 12), st, s * .24, .14, .02); m(h, new T.CylinderGeometry(.125, .125, .05, 12), dk, s * .24, .45, .02);
        for (var i = 0; i < 6; i++) m(h, new T.BoxGeometry(.05, .07, .05), st, s * .24 + Math.cos(i / 6 * TAU) * .1, .5, .02 + Math.sin(i / 6 * TAU) * .1);
        m(h, new T.BoxGeometry(.075, .09, .02), '#ffcf6b', s * .085, .24, .182); m(h, new T.BoxGeometry(.016, .07, .02), '#3a2a18', s * .08, .235, .19); m(h, new T.BoxGeometry(.12, .03, .03).rotateZ(-s * -.22), dk, s * .085, .31, .19); });
      for (var k = 0; k < 3; k++) m(h, new T.BoxGeometry(.06, .06, .06), st, (k - 1) * .11, .41, .15);
      m(h, new T.CylinderGeometry(.13, .13, .02, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), '#15120f', 0, .06, .182); m(h, new T.BoxGeometry(.26, .16, .02), '#15120f', 0, -.02, .182);
      for (var c = 0; c < 5; c++){ m(h, new T.CylinderGeometry(.009, .009, .2, 6), '#aeb4be', (c - 2) * .05, .05, .2); m(h, new T.ConeGeometry(.016, .04, 6).rotateX(Math.PI), '#c7ccd6', (c - 2) * .05, -.065, .2); }
      [.1, .03].forEach(function(y){ m(h, new T.BoxGeometry(.24, .014, .014), '#aeb4be', 0, y, .2); });
      m(h, new T.CylinderGeometry(.008, .008, .2, 6), '#6b4a2a', -.24, .58, .02); m(h, new T.BoxGeometry(.12, .08, .008), '#c0563f', -.18, .64, .02);
    },
    carousel: function(T, h, m){
      var w = '#fbf4e6';
      m(h, new T.SphereGeometry(.21, 14, 11).scale(.95, 1.08, 1.02), w, 0, .14, 0); m(h, new T.CapsuleGeometry(.115, .16, 6, 12).rotateX(Math.PI / 2 + .42), w, 0, .04, .22); m(h, new T.SphereGeometry(.12, 12, 9).scale(1, .85, .7), '#f2b7b0', 0, -.03, .37);
      [-1, 1].forEach(function(s){ m(h, new T.ConeGeometry(.05, .17, 8).rotateZ(-s * .22), w, s * .11, .41, -.02); m(h, new T.ConeGeometry(.026, .11, 6).rotateZ(-s * .22), '#f2b7b0', s * .11, .4, .022);
        m(h, new T.SphereGeometry(.05, 10, 8), '#ffffff', s * .15, .19, .13); m(h, new T.SphereGeometry(.027, 8, 6), '#2f6f8f', s * .18, .19, .165); m(h, new T.SphereGeometry(.013, 6, 5), '#101820', s * .19, .19, .185);
        m(h, new T.CapsuleGeometry(.012, .06, 3, 6).rotateX(1.1), '#9c4a1c', s * .17, .27, .14); m(h, new T.SphereGeometry(.014, 6, 5), '#7a3a3a', s * .05, -.01, .455); m(h, new T.CylinderGeometry(.011, .011, .3, 6).rotateX(Math.PI / 2 + .42), '#b0344c', s * .125, .06, .2); });
      m(h, new T.TorusGeometry(.125, .013, 6, 20), '#b0344c', 0, .0, .29).rotation.x = -.42; m(h, new T.TorusGeometry(.215, .014, 6, 22).rotateX(Math.PI / 2 - .5), '#b0344c', 0, .24, .0);
      for (var i = 0; i < 7; i++){ var a = -.25 + i * .37, y = .14 + Math.cos(a) * .27, z = -Math.sin(a) * .25; for (var p = 0; p < 6; p++) m(h, new T.SphereGeometry(.036, 6, 5), p % 2 ? '#f08a24' : '#ffc14d', Math.cos(p / 6 * TAU) * .055, y + Math.sin(p / 6 * TAU) * .05, z); m(h, new T.SphereGeometry(.03, 6, 5), '#9c4a1c', 0, y + .02, z - .025); }
      m(h, new T.CylinderGeometry(.018, .018, .5, 8), '#e9c25a', 0, .6, -.06); m(h, new T.SphereGeometry(.035, 8, 6), '#e9c25a', 0, .86, -.06);
      for (var k = 0; k < 5; k++) m(h, new T.TorusGeometry(.02, .007, 5, 10).rotateX(Math.PI / 2 + .5), '#b0344c', 0, .46 + k * .08, -.06);
    },
    rosewing: function(T, h, m){
      var lead = '#39415a';
      m(h, new T.SphereGeometry(.23, 14, 11), '#4a5474', 0, .13, 0); m(h, new T.SphereGeometry(.17, 12, 9), '#4a5474', 0, .0, .05); m(h, new T.SphereGeometry(.236, 14, 7, 0, TAU, 0, 1.0), '#8e5bc4', 0, .13, 0); m(h, new T.TorusGeometry(.2, .014, 6, 24).rotateX(Math.PI / 2), lead, 0, .26, 0);
      [-1, 1].forEach(function(s){ m(h, new T.SphereGeometry(.078, 12, 9).scale(1, 1, .6), '#fff3c4', s * .095, .13, .18); m(h, new T.TorusGeometry(.08, .013, 6, 18), lead, s * .095, .13, .2); m(h, new T.SphereGeometry(.03, 8, 6), '#1d2230', s * .085, .12, .225);
        m(h, new T.CylinderGeometry(.01, .013, .3, 6).rotateZ(-s * .5), lead, s * .15, .45, .06); m(h, new T.SphereGeometry(.032, 8, 6), '#f6d55c', s * .225, .58, .06);
        // the wings: panes of colour behind the head, held in lead
        var cols = ['#e4574f', '#5cc6c0', '#f0a23c', '#8e5bc4', '#8fd694', '#d46fb3'], tri = [[.12, .1, .3, .42, .52, .16], [.3, .42, .52, .16, .62, .44], [.12, .1, .52, .16, .4, -.08], [.12, .02, .4, -.08, .3, -.34], [.12, .02, .3, -.34, .13, -.22]];
        tri.forEach(function(q, i){ var sh = new T.Shape(); sh.moveTo(s * q[0], q[1]); sh.lineTo(s * q[2], q[3]); sh.lineTo(s * q[4], q[5]); sh.closePath();
          m(h, new T.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }), cols[(i + (s > 0 ? 0 : 0)) % 6], 0, .08, -.2);
          for (var e = 0; e < 3; e++){ var A = [s * q[e * 2], q[e * 2 + 1]], B = [s * q[(e * 2 + 2) % 6], q[(e * 2 + 3) % 6]], d = Math.hypot(B[0] - A[0], B[1] - A[1]); m(h, new T.CylinderGeometry(.011, .011, d, 5).rotateZ(Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.PI / 2), lead, (A[0] + B[0]) / 2, .08 + (A[1] + B[1]) / 2, -.194); } }); });
      m(h, new T.CapsuleGeometry(.006, .06, 3, 6).rotateZ(Math.PI / 2), '#fff3c4', 0, .01, .222);
    },
    encore: function(T, h, m){
      var gold = '#e6bd5a', mask = function(x, ry, col, glad){ var g = new T.Group(); g.position.set(x, .13, 0); g.rotation.y = ry; h.add(g);
        m(g, new T.SphereGeometry(.24, 14, 11, 0, Math.PI, 0, Math.PI).scale(.82, 1.12, .7), col, 0, 0, .03);
        [-1, 1].forEach(function(s){ m(g, new T.CapsuleGeometry(.018, .05, 3, 8).rotateZ(Math.PI / 2 + s * (glad ? .45 : -.45)), '#1a0a10', s * .075, .05, .185); m(g, new T.SphereGeometry(.03, 8, 6).scale(1, 1, .4), '#e8909a', s * .115, -.03, .165); });
        m(g, new T.TorusGeometry(.07, .02, 6, 14, Math.PI).rotateZ(glad ? Math.PI : 0), '#1a0a10', 0, glad ? -.06 : -.15, .172);
        for (var i = 0; i < 5; i++) m(g, new T.ConeGeometry(.034, i % 2 ? .1 : .15, 5), gold, (i - 2) * .07, .28 - Math.abs(i - 2) * .025, .06); m(g, new T.TorusGeometry(.17, .02, 6, 16, Math.PI).rotateX(-.3), gold, 0, .1, .06); m(g, new T.SphereGeometry(.022, 6, 5), '#e4574f', 0, .235, .1); };
      m(h, new T.SphereGeometry(.21, 12, 9), '#701529', 0, .12, -.02); m(h, new T.CylinderGeometry(.13, .2, .2, 12), '#a3243b', 0, -.07, .02);
      mask(-.09, -.42, '#fbf1dc', true); mask(.11, .55, '#cfd6e6', false);
      for (var i = 0; i < 9; i++) m(h, new T.CapsuleGeometry(.045, .3, 4, 8), i % 2 ? '#a3243b' : '#c94158', -.2 + i * .05, -.02, -.17 + Math.abs(i - 4) * .012);
    },
    ding: function(T, h, m){
      var red = '#d95a4c';
      m(h, new T.SphereGeometry(.24, 14, 11), red, 0, .12, 0); m(h, new T.CylinderGeometry(.24, .17, .12, 18), '#b9443a', 0, -.09, .01); m(h, new T.CylinderGeometry(.25, .25, .05, 20), '#e6bd5a', 0, -.02, 0);
      for (var i = 0; i < 12; i++) m(h, new T.BoxGeometry(.012, i % 3 ? .025 : .04, .012).rotateY(-i / 12 * TAU), '#3a2a24', Math.sin(i / 12 * TAU) * .252, -.02, Math.cos(i / 12 * TAU) * .252);
      [-1, 0, 1].forEach(function(k){ m(h, new T.SphereGeometry(.062, 8, 7).scale(.6, 1.15, 1), '#e6bd5a', 0, .37 - Math.abs(k) * .02, k * .08); });
      [-1, 1].forEach(function(s){ m(h, new T.SphereGeometry(.058, 10, 8), '#ffffff', s * .085, .17, .19); m(h, new T.SphereGeometry(.024, 8, 6), '#1b1210', s * .08, .165, .24); m(h, new T.CapsuleGeometry(.013, .07, 3, 6).rotateZ(Math.PI / 2 + s * .35), '#7d2a24', s * .085, .245, .21); });
      m(h, new T.ConeGeometry(.055, .14, 4).rotateX(Math.PI / 2), '#f0a23c', 0, .09, .29); m(h, new T.SphereGeometry(.03, 8, 6).scale(.8, 1.4, .8), '#e6bd5a', 0, .0, .26);
      m(h, new T.CylinderGeometry(.015, .015, .12, 6).rotateX(Math.PI / 2), '#b98a3a', 0, .14, -.29); [-1, 1].forEach(function(s){ m(h, new T.TorusGeometry(.05, .016, 6, 12), '#e6bd5a', s * .055, .14, -.36); });
    }
  };
  // groups: the head, torso and hand groups; mat(hex): the avatars' own drawing style; keep(geometry): freed with the avatar
  function add(T, id, groups, mat, keep){
    if (!HEAD[id]) return false;
    var h = new T.Group(); h.scale.setScalar(1.3); h.position.set(0, -.075, 0); groups.head.add(h); // big enough to hide the head inside
    HEAD[id](T, h, function(g, geo, hex, x, y, z){ var o = new T.Mesh(keep(geo), mat(hex)); o.position.set(x, y, z); g.add(o); return o; });
    return true;
  }
  var api = { add: add, ids: Object.keys(HEAD) };
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = api; else root.ChessTwoBoss3D = api;
})(typeof window !== 'undefined' ? window : globalThis);
