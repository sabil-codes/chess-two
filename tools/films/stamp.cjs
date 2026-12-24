// tools/films/stamp.cjs: what a film's videos were made from. tools/films/video.mjs writes site/<film>/film-video.json after making
// the videos, and test/films-video.test.js checks that film.js, places.js or men.js and the art are still what the videos show.
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const SITE = path.join(__dirname, '..', '..', 'site');
function source(name){
  const dir = path.join(SITE, name), F = require(path.join(dir, 'film.js')), h = crypto.createHash('sha256');
  for (const f of ['film.js', name === 'origins' ? 'places.js' : 'men.js']) h.update(fs.readFileSync(path.join(dir, f)));
  for (const n of F.ART){ const f = path.join(dir, 'art', n + '.webp'); h.update(n); if (fs.existsSync(f)) h.update(fs.readFileSync(f)); }
  return h.digest('hex').slice(0, 16);
}
// the length of an mp4 in seconds, from its mvhd box (no ffprobe needed)
function mp4Seconds(file){
  const b = fs.readFileSync(file); let i = 0;
  const box = (from, to, want) => { for (let p = from; p + 8 <= to;){ let n = b.readUInt32BE(p); const t = b.toString('latin1', p + 4, p + 8); if (n === 1) n = Number(b.readBigUInt64BE(p + 8)); if (n < 8) return null; if (t === want) return [p, p + n]; p += n; } return null; };
  const moov = box(0, b.length, 'moov'); if (!moov) return null; const mv = box(moov[0] + 8, moov[1], 'mvhd'); if (!mv) return null; i = mv[0] + 8;
  const v = b[i]; return v === 1 ? Number(b.readBigUInt64BE(i + 24)) / b.readUInt32BE(i + 20) : b.readUInt32BE(i + 16) / b.readUInt32BE(i + 12);
}
module.exports = { source, mp4Seconds, SITE };
