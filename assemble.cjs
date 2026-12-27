'use strict';
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'public', 'index.html');
if (!fs.existsSync(file)) throw new Error('Missing public/index.html');
const html = fs.readFileSync(file, 'utf8');
if (Buffer.byteLength(html) < 3_000_000) throw new Error('The complete V13 game frontend is missing or incomplete.');
for (const marker of ['</html>', '/api/quick-match', '/api/create-room', '/api/join-room', '/api/poll']) {
  if (!html.includes(marker)) throw new Error('Frontend validation failed: missing ' + marker);
}
const spriteCount = html.split('data:image/png;base64,').length - 1;
if (spriteCount < 36) throw new Error('Expected all 36 embedded chess-piece images, found ' + spriteCount);
console.log('V13 frontend verified: ' + Buffer.byteLength(html) + ' bytes, ' + spriteCount + ' piece images.');
