// Starts the website: PORT (default 3000), DB_PATH (default data/chess-two.db), ADMIN_USERNAME (no default: see tools/admin.js).
'use strict';
const http = require('node:http');
const path = require('node:path');
const { createApp } = require('./app.js');

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'chess-two.db');
const { app, attach } = createApp({ dbPath, secureCookies: process.env.SECURE_COOKIES === '1' });
const server = http.createServer(app);
attach(server);
server.listen(port, () => console.log(`Squareless Chess is running on http://localhost:${port}`));
