// Voices and board sounds (duet-b/scene-audio, Dec 23): every speaker has a Studio voice described, every line has a
// recording, the dialogue fixes are in, the wood and felt sounds have their takes and a repeat never plays the same take
// twice in a row, and the one Mac batch (tools/scene-audio/mac-batch.py) has a stage list it can read.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

let lines = null;
function collected(){
  if (lines) return lines;
  const out = path.join(require('node:os').tmpdir(), 'scene-audio-lines-' + process.pid + '.json');
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'voices', 'collect.mjs'), out], { stdio: 'ignore' });
  lines = JSON.parse(fs.readFileSync(out, 'utf8')); fs.rmSync(out, { force: true }); return lines;
}
function voiceIndex(){
  const c = { window: {} }; c.window = c; vm.createContext(c); vm.runInContext(read('site/voices/index.js'), c); return c.SquarelessVoiceClips;
}

test('every speaker has its own Studio voice, described as a voice, with no real name in it', () => {
  const V = JSON.parse(read('tools/voices/studio-voices.json')).voices;
  const who = new Set(collected().map(l => l.who));
  const missing = [...who].filter(w => !V[w]); assert.deepEqual(missing, [], 'speakers with no voice: ' + missing);
  const real = fs.readdirSync(path.join(ROOT, 'content', 'story', 'opponents')).map(f => JSON.parse(read('content/story/opponents/' + f)).based_on || '')
    .flatMap(b => b.replace(/\(.*?\)/g, '').split(/[\s,]+/)).filter(w => /^[A-Z][a-z]{3,}$/.test(w) && !/^(King|Queen|Sultan|Caliph|Emperor|Pope|Lord|Saint|Grand|Master|Book|Machine|Persian|Indian|Arab|Arabic|Spanish|French|English|German|Russian|Soviet|Italian|Chinese|Japanese|Korean|Ethiopian|Byzantine|Norse|Viking|American|British|Polish|Austrian|Dutch|Hungarian|Latvian|Estonian|Czech|Cuban|Armenian|Danish|Swedish|Norwegian|Unknown|Anonymous|Court|Player|Players|Monks|Monk)$/.test(w));
  const seeds = new Map();
  for (const [k, v] of Object.entries(V)){
    assert.match(v.tags, /(man|woman|boy|girl|person|voice)\b/i, k + ': describes the voice itself');
    assert.ok(v.tags.length <= 200, k + ': short enough that the voice does not read it out');
    for (const w of real) assert.doesNotMatch(v.tags, new RegExp('\\b' + w + '\\b'), k + ': no real person named in a voice: ' + w);
    if (k !== '_default'){ assert.ok(!seeds.has(v.seed), `${k} and ${seeds.get(v.seed)} share a seed`); seeds.set(v.seed, k); }
  }
});

test('every line a character says has a recording, so none falls back to the browser voice', () => {
  const C = voiceIndex(), L = collected();
  const missing = L.filter(l => !C[l.key]);
  assert.deepEqual(missing.map(l => l.who + ': ' + l.text).slice(0, 5), [], missing.length + ' lines without a recording');
  for (const l of L){
    const f = path.join(ROOT, 'site', 'voices', l.key + '.' + (C[l.key] === 1 ? 'mp3' : C[l.key]));
    assert.ok(fs.existsSync(f), 'file for ' + l.key);
  }
});

test('the dialogue fixes are in, and the parody and story rules still hold for them', () => {
  const E = JSON.parse(read('tools/scene-audio/dialogue-edits.json'));
  assert.ok(E.edits.length >= 100);
  const pack = read('site/content-pack.js') + read('site/parody-lines.js');
  const human = /\b(i am|i'm|im)\s+(a\s+|an\s+)?(real\s+|actual\s+)?(human|person|man|woman)\b|\bnot\s+a\s+bot\b/i;
  const live = E.edits.filter(e => !e.superseded); assert.ok(live.length >= 80, 'most of them are live');
  for (const e of live){
    assert.ok(pack.includes(JSON.stringify(e.new).slice(1, -1)) || pack.includes(e.new.replace(/'/g, "\\'")), 'new line in place: ' + e.new);
    assert.doesNotMatch(e.new, human, 'never claims to be human: ' + e.new);
    assert.doesNotMatch(e.new, /magnus|carlsen|hikaru|nakamura|niemann|kramnik/i, 'no living player named: ' + e.new);
  }
});

test('the wood and felt sounds have four takes each, all on disk', () => {
  const c = {}; c.window = c; vm.createContext(c); vm.runInContext(read('site/sounds/index.js'), c);
  for (const n of ['move', 'land', 'select', 'click', 'capture', 'hit', 'dash', 'emote']){
    for (const k of [n, n + '-2', n + '-3', n + '-4']){
      assert.ok(c.SquarelessSounds[k], k + ' is listed');
      assert.ok(fs.existsSync(path.join(ROOT, 'site', 'sounds', k + '.mp3')), k + '.mp3 exists');
    }
  }
  for (const n of ['check', 'checkmate', 'win', 'lose', 'draw', 'notify', 'turn']) assert.ok(c.SquarelessSounds[n], n + ' (piano) is still there');
});

test('a sound played again picks another take, never the same one twice in a row', async () => {
  const used = [];
  const param = () => ({ value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  let clock = 0;   // two seconds between plays, so none is quieted as a quick repeat
  class AudioContext { constructor(){ this.state = 'running'; this.destination = {}; } get currentTime(){ return clock += 2; }
    createGain(){ return { connect(){}, gain: param() }; } createOscillator(){ return { connect(){}, start(){}, stop(){}, frequency: param(), type: '' }; }
    createBufferSource(){ const s = { connect(){}, start(){ used.push(s.buffer.n); } }; return s; }
    decodeAudioData(ab, ok){ ok({ n: ab.n }); } resume(){} }
  const listeners = {};
  const c = { AudioContext, Promise, Math, Object, Date, localStorage: { getItem: () => null, setItem(){} }, addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
    fetch: u => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ n: u.split('/').pop().split('.')[0] }) }),
    SquarelessSounds: { move: 'mp3', 'move-2': 'mp3', 'move-3': 'mp3', 'move-4': 'mp3' } };
  c.window = c; vm.createContext(c); vm.runInContext(read('site/sfx.js'), c);
  listeners.click[0](); await new Promise(r => setTimeout(r, 10));
  for (let i = 0; i < 60; i++) c.SquarelessSfx.play('move');
  assert.equal(used.length, 60, 'every one played');
  for (let i = 1; i < used.length; i++) assert.notEqual(used[i], used[i - 1], 'two in a row: ' + used[i]);
  assert.ok(new Set(used).size >= 3, 'uses the takes: ' + [...new Set(used)]);
  const before = used.length; for (const n of c.SquarelessSfx.OFF) c.SquarelessSfx.play(n);
  assert.equal(used.length, before, 'the sounds taken off play nothing');
  assert.deepEqual([...c.SquarelessSfx.OFF].sort(), ['boing', 'coin', 'drum', 'intro', 'powerup', 'sus', 'whoosh']);
});

test('the Mac batch can read its stage list, and every stage script is there', () => {
  const S = JSON.parse(read('tools/studio-batch/stages.json')).stages;
  assert.ok(S.length >= 3);
  for (const s of S){
    assert.ok(fs.existsSync(path.join(ROOT, s.script)), s.script);
    for (const b of [].concat(s.branch || [])) assert.match(b, /^duet-b\//, 'pushes only duet-b/ branches');
  }
  const src = read('tools/scene-audio/mac-batch.py');
  assert.doesNotMatch(src, /deploy\.sh|foreman', 'deploy|refs\/heads\/main/, 'the batch never deploys and never touches main');
  const py = spawnSync('python3', ['-m', 'py_compile', 'tools/scene-audio/mac-batch.py', 'tools/scene-audio/voices_stage.py', 'tools/scene-audio/foley.py'], { cwd: ROOT });
  if (py.error) return; // no python here: nothing more to check
  assert.equal(py.status, 0, String(py.stderr));
});
