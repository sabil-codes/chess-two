// Dr. Hanan's office for the server and the tests: the engine with every case in it. The page loads the same files one by one (index.html).
'use strict';
const D = require('./doc.js'); require('./doc-pics.js');
for (const f of ['heart', 'lungs', 'belly', 'water', 'head', 'nerves', 'blood', 'glands', 'germs']) require('./doc-cases-' + f + '.js');
require('./doc-facts.js'); require('./doc-names.js'); // other kinds of cases (zoo/mind-*.js) go before this line
module.exports = D;
