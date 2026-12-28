// The listening room for the server and the tests: the engine with every patient in it. The page loads the same files one by one (index.html).
'use strict';
const M = require('./mind.js'); for (const f of ['cases', 'cases2', 'cases3', 'deep', 'back', 'people', 'people2', 'people3', 'make']) require('./mind-' + f + '.js');
module.exports = M;
