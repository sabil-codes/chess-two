const { execSync } = require('child_process');
execSync('node tools/check.mjs', { stdio: 'inherit' });
