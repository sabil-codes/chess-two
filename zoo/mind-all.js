// The listening room for the server and the tests: the engine with every patient in it. The page loads the same files one by one (index.html).
'use strict';
const M = require('./mind.js'); for (const f of ['', '2', '3']) require('./mind-cases' + f + '.js');
module.exports = M;
