// The parody characters' lines stay comic parody: short, plain, no real names, no claims of real misconduct,
// and never a claim to be a human being. Add new lines to site/parody-lines.js; this test checks every one.
const test = require('node:test');
const assert = require('node:assert/strict');
const PL = require('../site/parody-lines.js');
const CH = require('../site/characters.js');

const REAL_NAMES = /magnus|carlsen|hikaru|nakamura|niemann|kramnik|chess\.com|lichess|fide/i;
const CLAIMS_HUMAN = /\b(i am|i'm|im) (a )?(real )?(human|person|man|woman)\b|\bnot a (bot|robot|computer|ai)\b/i;
const MISCONDUCT_AS_FACT = /\b(he|she|they) (cheated|cheats|is cheating)\b|\bconvicted\b|\barrested\b|\bfraud\b|\bdrugs?\b/i;

test('every parody line is short, plain and within the parody rules', () => {
  let n = 0;
  for (const id of Object.keys(PL.LINES)){
    assert.ok(CH.costumeMap[id], id + ' is a known costume');
    for (const m of Object.keys(PL.LINES[id])){
      assert.ok(PL.MOMENTS.includes(m), `${id}.${m} is a known moment`);
      for (const line of PL.LINES[id][m]){
        n++;
        assert.equal(typeof line, 'string');
        assert.ok(line.length > 0 && line.length <= 90, `${id}.${m}: 90 characters at most: ${line}`);
        assert.doesNotMatch(line, /https?:|www\.|<|>/, `${id}.${m}: plain text: ${line}`);
        assert.doesNotMatch(line, REAL_NAMES, `${id}.${m}: no real names: ${line}`);
        assert.doesNotMatch(line, CLAIMS_HUMAN, `${id}.${m}: never claims to be human: ${line}`);
        assert.doesNotMatch(line, MISCONDUCT_AS_FACT, `${id}.${m}: no misconduct stated as fact: ${line}`);
      }
      const set = new Set(PL.LINES[id][m]);
      assert.equal(set.size, PL.LINES[id][m].length, `${id}.${m}: no repeated lines`);
    }
  }
  assert.ok(n >= 120, 'enough lines to stay fresh');
});

test('line() picks deterministically with a number and answers empty for unknowns', () => {
  assert.equal(PL.line('magnum', 'start', 0), PL.LINES.magnum.start[0]);
  assert.equal(PL.line('magnum', 'start', 4), PL.LINES.magnum.start[4 % PL.LINES.magnum.start.length]);
  assert.equal(PL.line('nobody', 'start', 0), '');
  assert.equal(PL.line('danny', 'nope', 0), '');
  assert.ok(PL.LINES.danny.catchphrase.includes(PL.line('danny', 'catchphrase')));
});

test('the parody note says they are not real people', () => {
  assert.match(CH.PARODY_NOTE, /parody/i);
  assert.match(CH.PARODY_NOTE, /not affiliated/i);
});
