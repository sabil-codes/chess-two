// test/characters.test.js: Validates site/characters.js exports using a fake Canvas 2D context.
const test = require('node:test');
const assert = require('node:assert/strict');
const CH = require('../site/characters.js');

class FakeContext {
  constructor() {
    this.calls = [];
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.lineWidth = 1;
    this.lineCap = 'butt';
    this.lineJoin = 'miter';
    this.font = '12px sans-serif';
    this.textAlign = 'start';
    this.textBaseline = 'alphabetic';
    this.globalAlpha = 1;
    this.numericArgs = [];
  }
  _record(fn, args) {
    this.calls.push({ fn, args });
    for (const a of args) {
      if (typeof a === 'number') this.numericArgs.push(a);
    }
  }
  save() { this._record('save', []); }
  restore() { this._record('restore', []); }
  translate(x, y) { this._record('translate', [x, y]); }
  rotate(r) { this._record('rotate', [r]); }
  scale(x, y) { this._record('scale', [x, y]); }
  beginPath() { this._record('beginPath', []); }
  closePath() { this._record('closePath', []); }
  moveTo(x, y) { this._record('moveTo', [x, y]); }
  lineTo(x, y) { this._record('lineTo', [x, y]); }
  arc(x, y, r, s, e, ccw) { this._record('arc', [x, y, r, s, e, ccw]); }
  arcTo(x1, y1, x2, y2, r) { this._record('arcTo', [x1, y1, x2, y2, r]); }
  ellipse(x, y, rx, ry, rot, s, e, ccw) { this._record('ellipse', [x, y, rx, ry, rot, s, e, ccw]); }
  quadraticCurveTo(cpx, cpy, x, y) { this._record('quadraticCurveTo', [cpx, cpy, x, y]); }
  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) { this._record('bezierCurveTo', [cp1x, cp1y, cp2x, cp2y, x, y]); }
  fill() { this._record('fill', []); }
  stroke() { this._record('stroke', []); }
  fillRect(x, y, w, h) { this._record('fillRect', [x, y, w, h]); }
  fillText(text, x, y, maxWidth) { this._record('fillText', [text, x, y, maxWidth]); }
  createLinearGradient(x0, y0, x1, y1) {
    const ctx = this;
    return { addColorStop(offset, color) { ctx._record('addColorStop', [offset, color]); } };
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    const ctx = this;
    return { addColorStop(offset, color) { ctx._record('addColorStop', [offset, color]); } };
  }
}

test('draw() safety for all PARTS values and EMOTE poses', () => {
  const emotesArr = Array.isArray(CH.EMOTES) ? CH.EMOTES : Object.values(CH.EMOTES);
  const poses = [...new Set(emotesArr.map(e => e.pose)), 'idle'];
  const defaults = Object.assign({}, CH.DEFAULT);
  for (const field of Object.keys(CH.PARTS)) {
    for (const val of CH.PARTS[field]) {
      const spec = Object.assign({}, defaults, { [field]: val });
      for (const pose of poses) {
        for (const t of [0, 0.5, 2.0]) {
          const ctx = new FakeContext();
          const anim = { pose, t, face: 1, time: 0 };
          assert.doesNotThrow(() => CH.draw(ctx, spec, 0, 0, 100, anim), `draw threw for ${field}=${val} pose=${pose} t=${t}`);
          const fillCount = ctx.calls.filter(c => c.fn === 'fill').length;
          assert.ok(fillCount >= 10, `fill called ${fillCount} times for ${field}=${val} pose=${pose} t=${t}, expected >= 10`);
          for (const n of ctx.numericArgs) {
            assert.ok(Number.isFinite(n), `non-finite number ${n} for ${field}=${val} pose=${pose} t=${t}`);
          }
          const saves = ctx.calls.filter(c => c.fn === 'save').length;
          const restores = ctx.calls.filter(c => c.fn === 'restore').length;
          assert.equal(saves, restores, `save/restore unbalanced for ${field}=${val} pose=${pose} t=${t}`);
        }
      }
    }
  }
});

test('costumes draw safely and resolve returns look + set', () => {
  for (const name of Object.keys(CH.COSTUMES)) {
    const ctx = new FakeContext();
    const spec = { costume: name };
    assert.doesNotThrow(() => CH.draw(ctx, spec, 0, 0, 100, { pose: 'idle', t: 0, face: 1, time: 0 }), `draw threw for costume ${name}`);
    for (const n of ctx.numericArgs) assert.ok(Number.isFinite(n), `non-finite number ${n} for costume ${name}`);

    const res = CH.resolve({ costume: name });
    assert.ok(res.set === name, `resolve for ${name} missing set`);
    const cost = CH.COSTUMES[name];
    for (const k in cost) {
      if (k === 'set') continue;
      assert.equal(res[k], cost[k], `resolve for ${name} mismatch on ${k}`);
    }
  }
});

test('sanitize drops unknown fields, defaults unknown values, handles non-object and unknown costume', () => {
  const s1 = CH.sanitize({ hair: 'short', unknown: 1 });
  assert.equal(s1.unknown, undefined, 'unknown field dropped');

  const s2 = CH.sanitize({ hair: 'invalid' });
  assert.equal(s2.hair, CH.DEFAULT.hair, 'unknown value defaulted');

  const s3 = CH.sanitize(null);
  assert.deepEqual(s3, CH.DEFAULT, 'non-object returns DEFAULT');

  const s4 = CH.sanitize({ costume: 'nope' });
  assert.equal(s4.costume, '', 'unknown costume defaults to empty');
});

test('specFor is deterministic, varied, and sanitize-invariant', () => {
  const s1 = CH.specFor(42);
  const s2 = CH.specFor(42);
  assert.deepEqual(s1, s2, 'same seed gives same spec');

  const combos = new Set();
  for (let i = 0; i < 200; i++) {
    const s = CH.specFor(i);
    combos.add(`${s.hair}-${s.outfit}`);
  }
  assert.ok(combos.size >= 20, `expected >= 20 hair+outfit combos from 200 seeds, got ${combos.size}`);

  for (let i = 0; i < 20; i++) {
    const s = CH.specFor(i);
    const sanitized = CH.sanitize(s);
    assert.deepEqual(s, sanitized, `specFor(${i}) not sanitize-invariant`);
  }
});

test('allowedEmotes respects buddy, emote packs, and catchphrase costume', () => {
  const emotesArr = Array.isArray(CH.EMOTES) ? CH.EMOTES : Object.values(CH.EMOTES);
  assert.deepEqual(CH.allowedEmotes([]), [], 'no buddy returns []');

  const baseEmotes = emotesArr.filter(e => e.perk === '').map(e => e.id);
  assert.deepEqual(CH.allowedEmotes(['buddy']), baseEmotes, 'buddy returns base emotes');

  const hypeEmotes = emotesArr.filter(e => e.perk === 'emotes-hype').map(e => e.id);
  const withHype = CH.allowedEmotes(['buddy', 'emotes-hype']);
  assert.deepEqual(withHype.sort(), [...baseEmotes, ...hypeEmotes].sort(), 'emotes-hype adds hype emotes');

  const noCatch = CH.allowedEmotes(['buddy'], '');
  const hasCatch = CH.allowedEmotes(['buddy'], 'magnum');
  assert.ok(!noCatch.includes('catchphrase'), 'catchphrase not allowed without costume');
  assert.ok(hasCatch.includes('catchphrase'), 'catchphrase allowed with known costume');
});
