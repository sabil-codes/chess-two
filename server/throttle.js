// Counting tries, so nobody can guess passwords, make accounts or send texts without end.
'use strict';

// The address a limit counts by. One home or phone gets a whole IPv6 /64 (billions of addresses), so those count as one.
function ipKey(ip){
  const s = String(ip || '').toLowerCase().split('%')[0], v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) return v4[1];
  if (!s.includes(':')) return s;
  const [head, tail] = s.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = tail === undefined ? h : h.concat(Array(Math.max(0, 8 - h.length - t.length)).fill('0'), t);
  return full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}

// At most `max` hits per key in any `ms`. Old keys are dropped, so the memory it uses can't grow without end.
function throttle(max, ms, now = Date.now, maxKeys = 5000){
  const m = new Map(); // key -> [times], the most recently hit key last
  const recent = key => (m.get(key) || []).filter(x => now() - x < ms);
  return {
    full: key => recent(key).length >= max,
    // counts this one and says true, or says false when over the limit
    hit(key){
      const mine = recent(key);
      if (mine.length >= max) return false;
      mine.push(now()); m.delete(key); m.set(key, mine);
      for (const [k, v] of m){ if (m.size <= maxKeys && now() - v[v.length - 1] < ms) break; m.delete(k); }
      return true;
    },
    clear: key => { m.delete(key); },
    undo(key){ const v = m.get(key); if (v) v.pop(), v.length || m.delete(key); },
  };
}

module.exports = { ipKey, throttle };
