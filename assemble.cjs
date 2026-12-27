'use strict';
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'public', 'index.html');
if (!fs.existsSync(file)) throw new Error('Missing public/index.html');
const html = fs.readFileSync(file, 'utf8');
const accountFile = path.join(__dirname, 'public', 'account.js');
const socialFile = path.join(__dirname, 'public', 'social.js');
const socialServerFile = path.join(__dirname, 'social.cjs');
if (!fs.existsSync(accountFile)) throw new Error('Missing public/account.js');
const accountJs = fs.readFileSync(accountFile, 'utf8');
if (!fs.existsSync(socialFile) || !fs.existsSync(socialServerFile)) throw new Error('Missing Cute Chess Pixel social files.');
const socialJs = fs.readFileSync(socialFile, 'utf8');
const socialServerJs = fs.readFileSync(socialServerFile, 'utf8');
const vm = require('node:vm');
new vm.Script(socialJs, { filename: 'public/social.js' });
new vm.Script(socialServerJs, { filename: 'social.cjs' });
const serverJs = fs.readFileSync(path.join(__dirname, 'server.cjs'), 'utf8');
if (!serverJs.includes('premium.css?v=19') || !serverJs.includes('social.js?v=19') || !serverJs.includes('v20.css?v=20') || !serverJs.includes('ambience.js?v=20') || !serverJs.includes('v21.css?v=21') || !serverJs.includes('features-v21.js?v=21')) throw new Error('Server must inject Cute Chess Pixel V21 UI, review tools, ambience and social client.');
const premiumCssFile = path.join(__dirname, 'public/premium.css');
const v20CssFile = path.join(__dirname, 'public/v20.css');
const ambienceFile = path.join(__dirname, 'public/ambience.js');
if (!fs.existsSync(v20CssFile) || !fs.existsSync(ambienceFile)) throw new Error('Missing V20 responsive UI or ambience assets.');
const v20Css = fs.readFileSync(v20CssFile, 'utf8');
const ambienceJs = fs.readFileSync(ambienceFile, 'utf8');
for (const marker of ['.cp-visual-modal{', '@keyframes cp-nebula', '.cp-music-toggle']) {
  if (!v20Css.includes(marker)) throw new Error('V20 UI validation failed: missing ' + marker);
}
for (const marker of ['VISUAL GUIDE', 'MUSIC OFF', 'AudioContext']) {
  if (!ambienceJs.includes(marker)) throw new Error('V20 ambience validation failed: missing ' + marker);
}
new vm.Script(ambienceJs, { filename: 'public/ambience.js' });
const v21CssFile = path.join(__dirname, 'public/v21.css');
const featuresV21File = path.join(__dirname, 'public/features-v21.js');
if (!fs.existsSync(v21CssFile) || !fs.existsSync(featuresV21File)) throw new Error('Missing V21 layout or game tools.');
const v21Css = fs.readFileSync(v21CssFile, 'utf8');
const featuresV21Js = fs.readFileSync(featuresV21File, 'utf8');
for (const marker of ['.board-column{', '.board-column>#onlineMatchbar{grid-row:2}', '.board-column>.board-frame{grid-row:4}', '.cp-review-overlay{', 'body.cp-drawer-menu', '.cp-game-tools{']) {
  if (!v21Css.includes(marker)) throw new Error('V21 layout validation failed: missing ' + marker);
}
for (const marker of ['GAME REVIEW', 'DOWNLOAD PGN', 'COPY FEN', 'ResizeObserver', 'currentFen', 'gap*6']) {
  if (!featuresV21Js.includes(marker)) throw new Error('V21 game tools validation failed: missing ' + marker);
}
new vm.Script(featuresV21Js, { filename: 'public/features-v21.js' });
if (!fs.existsSync(premiumCssFile)) throw new Error('Missing premium responsive stylesheet.');
const premiumCss = fs.readFileSync(premiumCssFile, 'utf8');
for (const marker of ['.topbar{', '.layout{', '@media(max-width:760px)', '.cmc-account-card{', '.cp-match-profiles{', '.cp-scene-particles{', '@keyframes cp-pixel-snow']) {
  if (!premiumCss.includes(marker)) throw new Error('Premium UI validation failed: missing ' + marker);
}
for (const marker of ['/api/auth/me', '/api/auth/register', '/api/auth/link-player', 'auth-required', 'data-provider', 'cmcPlayerId']) {
  if (!accountJs.includes(marker)) throw new Error('Account UI validation failed: missing ' + marker);
}
for (const marker of ['/api/social/friends', '/api/social/leaderboard', '/api/social/avatar', 'cpHubButton', 'cpShopButton', '/api/ranked-match', 'cpMatchProfiles', 'cutechess:matchprofiles']) {
  if (!socialJs.includes(marker)) throw new Error('Social UI validation failed: missing ' + marker);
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
console.log('V21 Cute Chess Pixel frontend verified: ' + Buffer.byteLength(html) + ' bytes, ' + spriteCount + ' piece images, responsive viewport and review tools.');
