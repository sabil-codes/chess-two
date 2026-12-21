// Limits that keep one visitor from using up the whole site: how often an address or player may call the API, which
// pages may call it, and how fast one player may send messages over the live game socket.
'use strict';

// The address a limit counts by. One home or phone gets a whole IPv6 /64 (billions of addresses), so those count as one.
function ipKey(ip){
  const s = String(ip || '').toLowerCase().split('%')[0];
  const v4 = s.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[1];
  if (!s.includes(':')) return s;
  const [head, tail] = s.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = tail === undefined ? h : h.concat(Array(Math.max(0, 8 - h.length - t.length)).fill('0'), t);
  return full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}

// At most `max` hits per key in each window. Old keys are dropped, so the map can't grow without end.
function createLimiter({ max, windowMs = 60000, now = Date.now, maxKeys = 20000 }){
  const seen = new Map(); // key -> {n, until}
  function entry(key){
    const t = now();
    let e = seen.get(key);
    if (e && e.until > t) return e;
    if (seen.size >= maxKeys){
      for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
      for (const k of seen.keys()){ if (seen.size < maxKeys) break; seen.delete(k); }
    }
    seen.delete(key);
    seen.set(key, e = { n: 0, until: t + windowMs });
    return e;
  }
  return {
    hit(key){ return ++entry(key).n <= max; },     // counts this one; false when over the limit
    full(key){ return entry(key).n >= max; },      // looks without counting
    get size(){ return seen.size; },
  };
}

// A page on another site can't act as a signed-in player: browsers name the calling page in Origin, and it has to be
// this site. Programs that aren't browsers (tests, tools/bot.js) send no Origin. ALLOWED_ORIGINS lists extra ones.
const EXTRA = String(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
function sameOrigin(req){
  const origin = req.headers.origin;
  if (!origin || EXTRA.includes(origin)) return true;
  try { return new URL(origin).host === String(req.headers.host || '').toLowerCase(); } catch (e) { return false; }
}
module.exports = { ipKey, createLimiter, sameOrigin };
