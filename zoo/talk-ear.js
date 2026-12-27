// Listening: what the keeper says out loud becomes words. Two ways, the first that works here:
//   'here'     the recording goes to the zoo's own server and is heard there by a small model on the owner's machine (server/zoo-ears.js)
//   'device'   the browser's own speech recognition, which its maker may do on its own servers: the page says so first (zoo/talk-ui.js)
// The microphone is asked for on her tap only, is on only while the ring shows, and is let go at once afterwards. Nothing is kept.
//   ZooEar.way(ears)   'here', 'device' or null (then there is no button)      ears: the server says it can hear
//   ZooEar.listen({way, post(wave file), alive() (is the page still open), level(0 to 1), heard(words so far), thinking()}) -> {done: promise of {text} or {none: why}, finish(), cancel()}
//   why: 'quiet' nothing was said, 'denied' no microphone allowed, 'nomic' there is none, 'busy', 'gone' the hearing part does not answer, 'cancel'
(function (root){
  'use strict';
  const RATE = 16000, MOST = 20, SPOKE = 0.22, PAUSE = 1.5, WAIT = 7; // seconds: longest, enough to be speech, a pause that ends it, waiting for a first word
  const E = { RATE }, SR = () => root.SpeechRecognition || root.webkitSpeechRecognition;
  const standalone = () => !!(root.navigator.standalone || root.matchMedia && root.matchMedia('(display-mode: standalone)').matches);
  const canRecord = () => !!(root.isSecureContext && root.navigator.mediaDevices && root.navigator.mediaDevices.getUserMedia && (root.AudioContext || root.webkitAudioContext));
  const apple = () => /iPhone|iPad|iPod/.test(root.navigator.userAgent) || /Mac/.test(root.navigator.platform || '') && root.navigator.maxTouchPoints > 1;
  // the iPhone's own recognition does not work from the home screen, though it looks as if it were there
  E.way = ears => ears && canRecord() ? 'here' : SR() && root.isSecureContext && !(apple() && standalone()) ? 'device' : null;

  // any rate a microphone may have -> 16000 a second: each new sample is the middle of the old ones around it
  E.resample = function (x, from){
    if (from === RATE) return x; const k = from / RATE, out = new Float32Array(Math.floor(x.length / k));
    for (let i = 0; i < out.length; i++){
      if (k <= 1){ const p = i * k, j = Math.floor(p); out[i] = x[j] + ((j + 1 < x.length ? x[j + 1] : x[j]) - x[j]) * (p - j); continue; }
      const a = i * k, b = Math.min(x.length, a + k); let s = 0, w = 0; for (let j = Math.floor(a); j < b; j++){ const part = Math.min(j + 1, b) - Math.max(j, a); s += x[j] * part; w += part; } out[i] = s / w;
    }
    return out;
  };
  E.wav = function (x){
    const b = new DataView(new ArrayBuffer(44 + x.length * 2)), put = (at, t) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    put(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return b.buffer;
  };
  // Is she speaking, has she stopped? Fed with the loudness of each little piece; answers 'on', 'done' or 'quiet'.
  // The room's own noise is learned as it goes: the quietest it has been lately, so a fan or a street is not a voice.
  E.ender = function (){
    let t = 0, spoke = 0, silent = 0; const last = [];
    return (rms, dt) => {
      t += dt; last.push(rms); if (last.length > 3 / dt) last.shift();
      const floor = last.slice().sort((a, b) => a - b)[Math.floor(last.length * 0.15)], voice = rms > Math.max(0.007, Math.min(floor * 2.2, 0.09)) || t < 0.3 && rms > 0.05;
      if (voice){ spoke += dt; silent = 0; } else silent += dt;
      if (t >= MOST) return spoke >= SPOKE ? 'done' : 'quiet';
      if (spoke >= SPOKE && silent >= PAUSE) return 'done';
      return spoke < SPOKE && t >= WAIT ? 'quiet' : 'on';
    };
  };

  const whyNot = e => ({ NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'nomic', OverconstrainedError: 'nomic', NotReadableError: 'nomic', AbortError: 'nomic' }[e && e.name] || 'nomic');
  function here(o, end){
    // the sound part is made inside her tap, or an iPhone keeps it asleep
    const ctx = new (root.AudioContext || root.webkitAudioContext)(), parts = []; let stream = null, src = null, node = null, over = false; ctx.resume && ctx.resume().catch(() => {});
    const letGo = () => { over = true; if (node) node.onaudioprocess = null; for (const n of [src, node]) try { n && n.disconnect(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); };
    async function send(){
      if (over) return; const rate = ctx.sampleRate; letGo(); if (!o.alive()) return end({ none: 'cancel' }); // the page was closed a moment ago: nothing is sent
      let n = 0; for (const p of parts) n += p.length; const all = new Float32Array(n); n = 0; for (const p of parts){ all.set(p, n); n += p.length; } parts.length = 0;
      o.thinking();
      try { const body = E.wav(E.resample(all, rate)); const r = await o.post(body); end(r && (r.text || r.none) ? r : { none: 'gone' }); } catch (e) { end({ none: 'gone' }); }
    }
    root.navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(s => {
      stream = s; if (over) return letGo(); // she changed her mind while the phone was asking
      const tick = E.ender(); src = ctx.createMediaStreamSource(s); node = ctx.createScriptProcessor(2048, 1, 1); // old, and the one way every phone knows
      const mute = ctx.createGain(); mute.gain.value = 0; src.connect(node); node.connect(mute); mute.connect(ctx.destination);
      node.onaudioprocess = ev => { const x = ev.inputBuffer.getChannelData(0); parts.push(new Float32Array(x)); let e = 0; for (let i = 0; i < x.length; i++) e += x[i] * x[i]; const rms = Math.sqrt(e / x.length);
        o.level(Math.min(1, rms * 9)); const st = tick(rms, x.length / ctx.sampleRate); if (st === 'done') send(); else if (st === 'quiet'){ letGo(); end({ none: 'quiet' }); } };
      s.getAudioTracks()[0].addEventListener('ended', () => { if (!over){ letGo(); end({ none: 'nomic' }); } }); // a phone call, or unplugged
      setTimeout(() => { if (!over && !parts.length){ letGo(); end({ none: 'nomic' }); } }, 4000); // allowed, but no sound ever comes
      o.on();
    }, e => { letGo(); end({ none: whyNot(e) }); });
    return { finish: () => { if (stream && parts.length) send(); }, cancel: letGo };
  }
  function device(o, end){
    const r = new (SR())(); let text = '', over = false, wait = 0; const fin = x => { if (!over){ over = true; clearTimeout(wait); end(x); } };
    r.lang = /^en/i.test(root.navigator.language || '') ? root.navigator.language : 'en-US'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = e => { text = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); o.heard(text); };
    r.onspeechstart = () => o.level(0.6); r.onspeechend = () => { o.level(0); o.thinking(); };
    r.onerror = e => fin({ none: { 'not-allowed': 'denied', 'no-speech': 'quiet', 'audio-capture': 'nomic', aborted: 'cancel' }[e.error] || 'gone' });
    r.onend = () => fin(text ? { text } : { none: 'quiet' });
    try { r.start(); o.on(); } catch (e) { setTimeout(() => fin({ none: 'gone' })); }
    wait = setTimeout(() => { try { r.stop(); } catch (e) {} setTimeout(() => fin(text ? { text } : { none: 'gone' }), 1500); }, MOST * 1000);
    return { finish: () => { try { r.stop(); } catch (e) {} }, cancel: () => { over = true; clearTimeout(wait); try { r.abort(); } catch (e) {} } };
  }
  E.listen = function (o){
    let end, over = false; const nothing = () => {}, done = new Promise(res => end = res), all = Object.assign({ level: nothing, heard: nothing, thinking: nothing, on: nothing, alive: () => true }, o), fin = x => { if (!over){ over = true; root.document.removeEventListener('visibilitychange', away); end(x); } };
    const l = (o.way === 'here' ? here : device)(all, fin), stop = () => { if (!over){ l.cancel(); fin({ none: 'cancel' }); } }, away = () => { if (root.document.hidden) stop(); };
    root.document.addEventListener('visibilitychange', away); // another app, a locked phone: the microphone goes off
    return { done, finish: l.finish, cancel: stop };
  };
  if (typeof module === 'object' && module.exports) module.exports = E;
  root.ZooEar = E;
})(typeof window !== 'undefined' ? window : globalThis);
