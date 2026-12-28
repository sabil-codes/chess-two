// Writes zoo/doc-index.js, the short list of Dr. Hanan's cases that the page starts with (the whole case comes when somebody walks in):  node tools/zoo/doc-index.js
'use strict';
const fs = require('node:fs'), path = require('node:path'), D = require('../../zoo/doc-all.js');
const text = () => "// Dr. Hanan's office: the short list of cases. Made by `node tools/zoo/doc-index.js` from the doc-cases files: never change it by hand.\n(function (D){ D.index(" + JSON.stringify(D.lines()) + "); })((typeof self === 'undefined' ? this : self).ZooDoc);\n";
module.exports = { text };
if (require.main === module) fs.writeFileSync(path.join(__dirname, '../../zoo/doc-index.js'), text());
