'use strict';
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'public', 'index.html');
if (!fs.existsSync(file)) throw new Error('Missing public/index.html');
const html = fs.readFileSync(file, 'utf8');
const accountFile = path.join(__dirname, 'public', 'account.js');
if (!fs.existsSync(accountFile)) throw new Error('Missing public/account.js');
const accountJs = fs.readFileSync(accountFile, 'utf8');
const serverJs = fs.readFileSync(path.join(__dirname, 'server.cjs'), 'utf8');
if (!serverJs.includes('premium.css?v=17')) throw new Error('Server must inject the premium responsive stylesheet.');
const premiumCssFile = path.join(__dirname, 'public/premium.css');
if (!fs.existsSync(premiumCssFile)) throw new Error('Missing premium responsive stylesheet.');
const premiumCss = fs.readFileSync(premiumCssFile, 'utf8');
for (const marker of ['.topbar{', '.layout{', '@media(max-width:760px)', '.cmc-account-card{']) {
  if (!premiumCss.includes(marker)) throw new Error('Premium UI validation failed: missing ' + marker);
}
for (const marker of ['/api/auth/me', '/api/auth/register', '/api/auth/link-player', 'auth-required', 'data-provider', 'cmcPlayerId']) {
  if (!accountJs.includes(marker)) throw new Error('Account UI validation failed: missing ' + marker);
}
if (Buffer.byteLength(html) < 3_000_000) throw new Error('The complete chess frontend is missing or incomplete.');
for (const marker of ['</html>', '/api/quick-match', '/api/create-room', '/api/join-room', '/api/poll']) {
  if (!html.includes(marker)) throw new Error('Frontend validation failed: missing ' + marker);
}
const spriteCount = html.split('data:image/png;base64,').length - 1;
if (spriteCount < 36) throw new Error('Expected all 36 embedded chess-piece images, found ' + spriteCount);
for (const marker of ['navigator.getGamepads', 'function controllerStartView()', 'touch-action:none']) {
  if (!html.includes(marker)) throw new Error('Cross-device control validation failed: missing ' + marker);
}
console.log('V17 frontend verified: ' + Buffer.byteLength(html) + ' bytes, ' + spriteCount + ' piece images.');
