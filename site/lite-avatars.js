// The avatars for low graphics: the same calls the pages use on avatar3d.js, answered with the still pictures in
// site/avatars3d/pics (5 to 20 KB each). No Three.js, no models. server/assets.js and lite-head.js serve it in place of
// avatar3d.js while low graphics is on; test/lite.test.js checks that both pick the same picture for a look.
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory(root);
  else root.ChessTwoAvatar3D = factory(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root){
  'use strict';
  var PARODY = { magnum: 1, checkcaru: 1, danny: 1, ray: 1 }, BACK_YAW = Math.PI - .55, pics = {};
  function modelFor(s){
    s = s || {};
    if (PARODY[s.skin]) return s.skin;
    if (s.skin) return 'normie_' + (s.body === 'f' || s.body === 'nb' ? s.body : 'm');
    var x = s.mix || {}, rags = !s.tier && s.color === 1 && ['top', 'legs', 'feet'].every(function(k){ return !x[k]; });
    return (rags ? 'chud_' : 'normie_') + (s.body === 'f' || s.body === 'nb' ? s.body : 'm');
  }
  function pictureFor(av){ var s = av.spec || {}, n = modelFor(s); if (s.skin) return PARODY[s.skin] ? s.skin : 'skin_' + s.skin; if (/^chud_/.test(n)) return 'rags' + n.slice(4); return !s.dye && s.tier !== 1 && /^normie_/.test(n) ? (s.tier ? 't' + s.tier : 'chud') + n.slice(6) : n; }
  // the picture, or null while it is on its way: `again` runs once it is here
  function pic(name, again){
    var im = pics[name];
    if (!im){
      im = pics[name] = new root.Image(); im._wait = [];
      im.onload = function(){ var w = im._wait; im._wait = []; w.forEach(function(f){ f(); }); };
      im.src = '/avatars3d/pics/' + name + '.webp';
    }
    if (im.complete && im.naturalWidth) return im;
    if (im._wait.length < 8) im._wait.push(again);
    return null;
  }
  function build(T, spec){ return { spec: spec, name: modelFor(spec), ready: true, failed: '', whenReady: Promise.resolve(), pose: function(){}, dispose: function(){} }; }
  function pictureStage(){
    var stage = {
      picture: true,
      draw: function(ctx, w, h, av, o){
        o = o || {}; av._n = (av._n || 0) + 1; var n = av._n, m = ctx.getTransform ? ctx.getTransform() : null; // a picture that arrives late lands where it was asked for
        var back = o.yaw === undefined || o.yaw === null ? o.view === 'back' : Math.cos(o.yaw) < 0; // turned by hand: the side that faces you
        var im = pic(pictureFor(av) + (back ? '-back' : '-front'), function(){ if (av._n !== n) return; ctx.save(); if (m) ctx.setTransform(m); stage.draw(ctx, w, h, av, o); ctx.restore(); });
        ctx.clearRect(0, 0, w, h); if (!im) return;
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(w / 2, h * .93, w * .2, h * .025, 0, 0, 7); ctx.fill(); ctx.restore();
        var H = h * .98, W = H * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, w / 2 - W / 2, h * .95 - H * .97, W, H);
      },
      dispose: function(){}
    };
    return stage;
  }
  return { lite: true, modelFor: modelFor, pictureFor: pictureFor, build: build, createStage: function(){ return null; }, pictureStage: pictureStage, BACK_YAW: BACK_YAW, POSES: ['idle'] };
});
