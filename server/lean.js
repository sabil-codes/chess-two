// A script without its comments and indents, for sending: about a sixth fewer bytes, compressed. The files on disk stay as
// they are. Every line break stays where it was, so a line number in an error is the line number in the file.
// It reads just enough JavaScript to know a comment from a string, a template or a regular expression. test/lean.test.js
// compares every script of the site before and after, word by word, with a real parser; that test failing means this file
// misread something, and the script should not go out.
'use strict';
const vm = require('node:vm');
const WORD = /[\p{ID_Continue}$\u200c\u200d#@]/u;
// after these words a / starts a regular expression; after any other word or number it divides
const BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'instanceof', 'yield', 'await']);
const LEGAL = /^\/[*/]!|licen[sc]e|copyright|\u00a9|sourceMappingURL/i;

function strip(src){
  const out = []; let gap = ''; // gap: spaces read but not written yet: those before a line break are left out
  let i = 0, last = '', word = ''; // last: the last character that means something; word: the word it ended, if any
  const n = src.length, stack = []; // for each open {: true when it is the ${ of a template
  const add = text => { if (gap){ out.push(gap); gap = ''; } out.push(text); }, put = (from, to) => add(src.slice(from, to));
  function template(){ // from after a ` or the } of a ${}: up to the closing ` or the next ${
    const from = i;
    for (; i < n; i++){
      if (src[i] === '\\') i++;
      else if (src[i] === '`'){ i++; put(from, i); last = '`'; word = ''; return; }
      else if (src[i] === '$' && src[i + 1] === '{'){ i += 2; put(from, i); stack.push(true); last = '{'; word = ''; return; }
    }
    put(from, n);
  }
  while (i < n){
    const c = src[i];
    if (c === '\n'){ gap = ''; out.push(c); i++; while (src[i] === ' ' || src[i] === '\t') i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r'){ gap += c; i++; continue; }
    if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')){
      const line = src[i + 1] === '/'; let e = line ? src.indexOf('\n', i) : src.indexOf('*/', i + 2); e = e < 0 ? n : line ? e : e + 2;
      const text = src.slice(i, e); i = e;
      if (LEGAL.test(text)) add(text); else if (!line){ const lines = text.split('\n').length - 1; if (lines){ gap = ''; out.push('\n'.repeat(lines)); } else gap += ' '; }
      continue;
    }
    if (c === '"' || c === "'"){ const from = i++; while (i < n && src[i] !== c) i += src[i] === '\\' ? 2 : 1; i++; put(from, i); last = c; word = ''; continue; }
    if (c === '`'){ add(c); i++; template(); continue; }
    if (c === '/' && (word ? BEFORE_REGEX.has(word) : !/[)\]}"'`]/.test(last))){
      const from = i++; let set = false;
      for (; i < n && src[i] !== '\n'; i++){ if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; else if (src[i] === '/' && !set) break; }
      i++; put(from, i); last = ')'; word = ''; continue; // its flags are read as a word, which a / after it divides
    }
    if (WORD.test(c)){ const from = i; while (i < n && WORD.test(src[i])) i++; const dot = last === '.'; put(from, i); word = dot ? 'x' : src.slice(from, i); last = 'x'; continue; }
    if (c === '{') stack.push(false);
    if (c === '}' && stack.pop()){ add(c); i++; template(); continue; }
    add(c); i++; last = c; word = '';
  }
  return out.join('');
}

// the lean script, or the script as it is if anything about it looks wrong
function lean(src, name = 'script'){
  try { const out = strip(src); new vm.Script(out, { filename: name }); return out; } catch (e) { return src; }
}
// the scripts written inside a page
const leanPage = html => html.replace(/(<script(?![^>]*\b(?:src|type)=)[^>]*>)([\s\S]*?)(<\/script>)/g, (m, a, code, b) => a + lean(code) + b);

module.exports = { lean, leanPage, strip };
