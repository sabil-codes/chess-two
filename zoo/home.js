// For the server only (server/zoo.js; not in its FILES): the game's own icon, the manifest for a phone's home screen, and
// the lines of the page's <head> that name them. A phone may ask for an icon without saying who is signed in, and would then
// get the site's 404 like any stranger. So no icon has an address: each one is written into the page or the manifest itself,
// and those two are sent only to accounts that were let in.
'use strict';
const zlib = require('node:zlib');

// ---------- the icon: a baby bear at sunrise, on a grid of 32 x 32 ----------
const COL = { sky1: '#ffc3d3', sky2: '#ffd6df', sky3: '#ffe9d6', sun: '#fff6d8', hill: '#7cc96b', hill2: '#a4e08c', line: '#4a2f35', fur: '#b67a4d', fur1: '#d19a69', fur2: '#93603b', ear: '#f0a9a0', face: '#f8e3c4', face2: '#e8c99f', eye: '#2b1c24', white: '#ffffff', cheek: '#f58fa0', heart: '#ff5d8f' };
const NAMES = Object.keys(COL);
// n: how many dots across; the drawing stays 32 and the sky and the hill go on round it (icons that a phone cuts to a circle)
function dots(n){
  const px = new Uint8Array(n * n), off = (n - 32) / 2;
  const set = (x, y, c) => { x += off; y += off; if (x >= 0 && y >= 0 && x < n && y < n) px[y * n + x] = NAMES.indexOf(c); };
  const oval = (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry) - 1; y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx) - 1; x <= cx + rx + 1; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) set(x, y, c); };
  for (let y = -off; y < 32 + off; y++) for (let x = -off; x < 32 + off; x++){ const hill = 26 + Math.round(Math.sin((x + 3) / 9) * 1.5); set(x, y, y >= hill ? y < hill + 2 ? 'hill2' : 'hill' : y < 8 ? 'sky1' : y < 17 ? 'sky2' : 'sky3'); }
  oval(16, 17, 14.5, 14, 'sun'); for (let x = -off; x < 32 + off; x++) for (let y = 24; y < 32 + off; y++){ const hill = 26 + Math.round(Math.sin((x + 3) / 9) * 1.5); if (y >= hill) set(x, y, y < hill + 2 ? 'hill2' : 'hill'); }
  for (const s of [-1, 1]){ oval(16 + s * 8, 9, 4.6, 4.6, 'line'); oval(16 + s * 8, 9, 3.6, 3.6, 'fur'); oval(16 + s * 8, 9.6, 2, 2, 'ear'); }
  oval(16, 18, 12, 10.6, 'line'); oval(16, 18, 11, 9.6, 'fur2'); oval(16, 17.3, 11, 9, 'fur'); oval(14.6, 13.6, 6.5, 3.6, 'fur1');
  oval(16, 21.6, 6, 4.6, 'face2'); oval(16, 21.2, 6, 4.4, 'face');
  for (const s of [-1, 1]){ const x = s < 0 ? 9 : 20; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) set(x + i, 14 + j, j === 0 || j === 4 ? (i === 1 ? 'eye' : 'fur') : 'eye'); set(x, 15, 'white'); set(x + 2, 17, 'fur2'); for (let i = 0; i < 3; i++) set((s < 0 ? 6 : 23) + i, 20, 'cheek'); }
  oval(16, 19.5, 2, 1.4, 'eye'); set(15, 18, 'white'); for (const [x, y] of [[13, 21], [14, 22], [15, 22], [16, 22], [17, 22], [18, 21]]) set(x, y, 'eye');
  ['.hh.hh.', 'hwhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'].forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') set(12 + i, 26 + j - 1, c === 'w' ? 'white' : 'heart'); }));
  return px;
}

// a PNG with a palette, written by hand: the dots n x n, cut to `cut` dots across, each `k` pixels wide
const crc = buf => { let c = ~0; for (const b of buf){ c ^= b; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
function png(n, k, cut = n){
  const px = dots(n), w = cut * k, a = (n - cut) / 2, rows = [];
  for (let y = 0; y < cut; y++){ const row = Buffer.alloc(w + 1); for (let x = 0; x < w; x++) row[x + 1] = px[(y + a) * n + a + Math.floor(x / k)]; for (let i = 0; i < k; i++) rows.push(row); }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(w, 4); head[8] = 8; head[9] = 3;
  const pal = Buffer.from(NAMES.flatMap(c => [1, 3, 5].map(i => parseInt(COL[c].slice(i, i + 2), 16))));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', pal), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const SIZES = { 32: () => png(32, 1), 180: () => png(32, 6, 30), 192: () => png(32, 6), 512: () => png(32, 16), round: () => png(40, 13) }; // round: 520, for icons a phone cuts out itself
const kept = {}, icon = s => kept[s] || (kept[s] = 'data:image/png;base64,' + SIZES[s]().toString('base64'));

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const title = name => name + '\u2019s Zoo';
const manifest = name => ({ id: '/zoo', name: title(name), short_name: title(name), start_url: '/zoo', scope: '/zoo', display: 'standalone', orientation: 'any', background_color: '#ffd6e0', theme_color: '#ffd6e0',
  icons: [{ src: icon(192), sizes: '192x192', type: 'image/png' }, { src: icon(512), sizes: '512x512', type: 'image/png' }, { src: icon('round'), sizes: '520x520', type: 'image/png', purpose: 'maskable' }] });
// use-credentials: without it a browser asks for the manifest as a stranger, and gets the 404
const head = name => `<title>${esc(title(name))}</title>
<link rel="icon" type="image/png" href="${icon(32)}">
<link rel="apple-touch-icon" sizes="180x180" href="${icon(180)}">
<link rel="manifest" href="/zoo/home.webmanifest" crossorigin="use-credentials">
<meta name="apple-mobile-web-app-title" content="${esc(title(name))}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">`;
// the page as it is sent: its plain title gives way to the lines above
const page = (html, name) => html.replace('<title>The Zoo</title>', () => head(name));

module.exports = { page, manifest, head, png, SIZES };
