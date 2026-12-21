// site/mp4.js: writes an MP4 file from encoded H.264 video and AAC or Opus audio (what the browser's own encoders hand
// out), in memory, with the index at the front so it plays while it loads. Used by site/clip-video.js. No DOM.
// UMD: window.SquarelessMP4 / module.exports.
//   mux({video: {width, height, avcC, chunks}, audio: {codec: 'aac'|'opus', rate, channels, config, chunks} | null}) -> Uint8Array
//   chunks: [{data: Uint8Array, ts, dur, key}] in decoding order; ts and dur in microseconds
;(function(root, factory){
  if (typeof module === 'object' && typeof module.exports === 'object') module.exports = factory();
  else root.SquarelessMP4 = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  const VT = 90000, MT = 1000; // ticks per second: the picture's clock and the movie's clock
  const cat = list => { let n = 0; for (const a of list) n += a.length; const out = new Uint8Array(n); let o = 0; for (const a of list){ out.set(a, o); o += a.length; } return out; };
  const flat = (...parts) => { // numbers are bytes; strings are their letters; arrays are bytes
    const out = []; for (const p of parts){ if (typeof p === 'number') out.push(p & 255); else if (typeof p === 'string') for (const c of p) out.push(c.charCodeAt(0)); else for (const b of p) out.push(b & 255); } return new Uint8Array(out); };
  const u16 = v => [v >> 8 & 255, v & 255], u32 = v => { v = Math.round(v) >>> 0; return [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255]; };
  const box = (type, ...kids) => { const body = cat(kids.map(k => k instanceof Uint8Array ? k : flat(k))); return cat([flat(u32(body.length + 8), type), body]); };
  const full = (type, ver, flags, ...kids) => box(type, [ver, flags >> 16 & 255, flags >> 8 & 255, flags & 255], ...kids);
  const table = rows => { const out = new Uint8Array(rows.length * 4), dv = new DataView(out.buffer); rows.forEach((v, i) => dv.setUint32(i * 4, v >>> 0)); return out; };
  const runs = list => { const out = []; for (const v of list){ const l = out[out.length - 1]; if (l && l[1] === v) l[0]++; else out.push([1, v]); } return out; };
  const MATRIX = [].concat(u32(65536), u32(0), u32(0), u32(0), u32(65536), u32(0), u32(0), u32(0), u32(0x40000000));

  // sample times on a clock of `scale` ticks: decoding times are the presentation times in order (they differ only when an encoder reorders)
  function times(chunks, scale){
    const pts = chunks.map(c => Math.round(c.ts * scale / 1e6)), first = Math.min(...pts), sorted = pts.map(t => t - first).sort((a, b) => a - b);
    const lastDur = Math.max(1, Math.round((chunks[chunks.length - 1].dur || 0) * scale / 1e6) || (sorted.length > 1 ? sorted[sorted.length - 1] - sorted[sorted.length - 2] : 1));
    const durs = sorted.map((t, i) => i + 1 < sorted.length ? sorted[i + 1] - t : lastDur);
    return { durs, shift: pts.map((t, i) => t - first - sorted[i]), total: sorted[sorted.length - 1] + lastDur };
  }
  function descr(tag, body){ return flat(tag, 0x80, 0x80, 0x80, body.length, body); }
  function esds(config, avg){
    return full('esds', 0, 0, descr(3, flat(0, 1, 0, descr(4, flat(0x40, 0x15, 0, 0, 0, u32(avg), u32(avg), descr(5, config))), descr(6, flat(2)))));
  }
  // an AAC-LC config, for encoders that hand out none
  function aacConfig(rate, channels){ const i = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000].indexOf(rate); return flat(2 << 3 | i >> 1, (i & 1) << 7 | channels << 3); }
  function dOps(a){ // from the Ogg header (OpusHead, little endian) when there is one, else plain stereo
    const h = a.config, ok = h && h.length >= 19 && String.fromCharCode(...h.slice(0, 8)) === 'OpusHead', skip = ok ? h[10] | h[11] << 8 : 312, gain = ok ? h[16] | h[17] << 8 : 0;
    return box('dOps', [0, a.channels], u16(skip), u32(a.rate), u16(gain), [0]);
  }

  function track(id, kind, tr, T, entry, offsets, scale){
    const v = kind === 'video', sizes = tr.chunks.map(c => c.data.length), moved = T.shift.some(s => s !== 0);
    const keys = tr.chunks.map((c, i) => c.key ? i + 1 : 0).filter(Boolean), dur = Math.round(T.total * MT / scale);
    const stts = runs(T.durs), stbl = [full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(stts.length), table([].concat(...stts)))];
    if (v && keys.length < tr.chunks.length) stbl.push(full('stss', 0, 0, u32(keys.length), table(keys)));
    if (moved){ const c = runs(T.shift); stbl.push(full('ctts', 1, 0, u32(c.length), table([].concat(...c)))); }
    stbl.push(full('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)), full('stsz', 0, 0, u32(0), u32(sizes.length), table(sizes)), full('stco', 0, 0, u32(offsets.length), table(offsets)));
    return box('trak',
      full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(dur), u32(0), u32(0), u16(0), u16(v ? 0 : 1), u16(v ? 0 : 256), u16(0), MATRIX, u32(v ? tr.width * 65536 : 0), u32(v ? tr.height * 65536 : 0)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(T.total), u16(0x55c4), u16(0)),
        full('hdlr', 0, 0, u32(0), v ? 'vide' : 'soun', u32(0), u32(0), u32(0), v ? 'Video\0' : 'Sound\0'),
        box('minf', v ? full('vmhd', 0, 1, u32(0), u32(0)) : full('smhd', 0, 0, u32(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), box('stbl', ...stbl))));
  }

  function mux(o){
    const V = o.video, A = o.audio && o.audio.chunks.length ? o.audio : null, tv = times(V.chunks, VT), at = A ? (A.codec === 'opus' ? 48000 : A.rate) : 0, ta = A ? times(A.chunks, at) : null;
    if (!V.avcC || !V.avcC.length) throw new Error('no H.264 configuration');
    const avc1 = box('avc1', [0, 0, 0, 0, 0, 0, 0, 1], new Uint8Array(16), u16(V.width), u16(V.height), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255], box('avcC', V.avcC));
    let snd = null;
    if (A){ const head = [[0, 0, 0, 0, 0, 0, 0, 1], u32(0), u32(0), u16(A.channels), u16(16), u32(0), u32(at * 65536)], bytes = A.chunks.reduce((s, c) => s + c.data.length, 0);
      snd = A.codec === 'opus' ? box('Opus', ...head, dOps(A)) : box('mp4a', ...head, esds(A.config && A.config.length ? A.config : aacConfig(A.rate, A.channels), Math.round(bytes * 8 * at / ta.total))); }
    // picture and sound laid down in time order, so players never have to jump about
    const order = V.chunks.map((c, i) => ({ c, v: 1, i, t: c.ts })).concat(A ? A.chunks.map((c, i) => ({ c, v: 0, i, t: c.ts })) : []);
    { const pos = [0, 0]; let vt = V.chunks.map(c => c.ts).sort((a, b) => a - b); for (const e of order) if (e.v) e.t = vt[pos[1]++]; order.sort((a, b) => a.t - b.t || b.v - a.v); }
    const build = base => { let at0 = base; const ov = [], oa = []; for (const e of order){ (e.v ? ov : oa)[e.i] = at0; at0 += e.c.data.length; }
      const dur = Math.round(Math.max(tv.total / VT, A ? ta.total / at : 0) * MT);
      return box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(MT), u32(dur), u32(65536), u16(256), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(A ? 3 : 2)),
        track(1, 'video', V, tv, avc1, ov, VT), ...(A ? [track(2, 'audio', A, ta, snd, oa, at)] : [])); };
    const ftyp = box('ftyp', 'isom', u32(512), 'isom', 'iso2', 'avc1', 'mp41'), size = build(0).length, data = order.map(e => e.c.data), n = data.reduce((s, d) => s + d.length, 0);
    return cat([ftyp, build(ftyp.length + size + 8), flat(u32(n + 8), 'mdat'), ...data]);
  }
  return { mux, aacConfig };
});
