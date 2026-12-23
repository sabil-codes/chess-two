// The game sent small. A whole position is about 1.2 KB and goes out 20 times a second to both players, though most of the
// time only a clock has moved. A page that connects to /ws?d=1 gets the whole position once ({t:'snap', s}) and then only
// what changed since the message before it:
//   {t:'d', s:{...the parts of the snapshot that changed, whole}, p:[index, piece, index, piece, ...]}
// Everyone else (an old page still open, tools/bot.js) keeps getting whole positions. Both are written out once per game.
'use strict';

// next(snapshot) -> {full, delta}: the two texts. delta builds on the snapshot given just before, and is null for the first.
function createDiff(){
  let was = null; // {key: text}, and the pieces' texts as an array
  return function next(s){
    const now = {}, pc = s.pc.map(p => JSON.stringify(p)), full = [], part = [];
    for (const k in s){
      if (k === 'pc'){ full.push('"pc":[' + pc.join(',') + ']'); continue; }
      const v = now[k] = JSON.stringify(s[k]), kv = JSON.stringify(k) + ':' + v;
      if (v !== undefined) full.push(kv); // left out, as JSON does
      if (was && was.now[k] !== v) part.push(v === undefined ? JSON.stringify(k) + ':null' : kv);
    }
    let delta = null;
    if (was && was.pc.length === pc.length){ // a different number of pieces is a different game: send it whole
      const p = []; pc.forEach((x, i) => { if (was.pc[i] !== x) p.push(i + ',' + x); });
      delta = `{"t":"d","s":{${part.join(',')}}${p.length ? `,"p":[${p.join(',')}]` : ''}}`;
    }
    was = { now, pc };
    return { full: `{"t":"snap","s":{${full.join(',')}}}`, delta };
  };
}

// what the page does with {t:'d'} (chess-two/index.html has the same three lines): puts the changes into the snapshot it holds
function patch(snap, m){
  Object.assign(snap, m.s);
  if (m.p) for (let i = 0; i < m.p.length; i += 2) snap.pc[m.p[i]] = m.p[i + 1];
  return snap;
}

module.exports = { createDiff, patch };
