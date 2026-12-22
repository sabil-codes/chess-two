// Low graphics, the server's part: whether this device asked for it, and what is taken out of a page before it is sent, so
// a slow computer never downloads the 3D scripts and the big pictures. The choice is a cookie on the device and not a
// setting of the account: the same player may have a fast computer at home and a slow one at school. It works for guests.
//   POST /api/lite {on}     sets it (site/lite.js)
//   any page with ?lite=1   sets it from a link, ?lite=0 takes it off
'use strict';
const COOKIE = 'c2_lite', YEAR = 365 * 24 * 3600 * 1000;
// set by the server, since Safari forgets a cookie made by a script after a week; scripts may read it
const keep = (req, res, on) => res.cookie(COOKIE, on ? '1' : '0', { maxAge: YEAR, path: '/', sameSite: 'lax', secure: req.secure });

function wanted(req, res){
  const q = req.query && req.query.lite;
  if (q === '1' || q === '0'){ keep(req, res, q === '1'); return q === '1'; }
  return !!(req.cookies && req.cookies[COOKIE] === '1');
}
function set(req, res){ const on = !!(req.body && req.body.on); keep(req, res, on); res.json({ on }); }

// scripts that only draw 3D scenes or moving scenery. Every page runs without them: it is what browsers without WebGL get.
const HEAVY = ['vendor/three.min', 'landing3d', 'board3d', 'pieces3d', 'arena3d', 'fight3d', 'motion3d', 'boss3d', 'avatar-looks',
  'story/kit', 'story/stage', 'story/pieces', 'story/figures', 'story/sets', 'story/map', 'story/film'];
const NAMES = HEAVY.map(n => n.replace('.', '\\.')).join('|');
const SCRIPT = new RegExp(`<script\\b[^>]*\\bsrc="(?:\\.\\.)?/(?:${NAMES})\\.js[^"]*"[^>]*></script>\\n?`, 'g');
const PRELOAD = new RegExp(`<link\\b[^>]*\\bhref="(?:\\.\\.)?/(?:(?:${NAMES})\\.js|avatars3d/[^"]*\\.(?:glb|bin)|art/)[^"]*"[^>]*>\\n?`, 'g');
const PICTURE = /<img\b[^>]*\bsrc="\/art\/[^>]*>/g;
const lighten = html => html.replace(SCRIPT, '').replace(PRELOAD, '').replace(PICTURE, '').replace(/(src=")\/avatar3d\.js"/g, '$1/lite-avatars.js"');

module.exports = { COOKIE, wanted, set, lighten, HEAVY };
