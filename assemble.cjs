'use strict';
const fs=require('node:fs');
const p='public/index.html';
if(!fs.existsSync(p)) throw new Error('Missing public/index.html');
const html=fs.readFileSync(p,'utf8');
if(!html.includes('</html>') || !html.includes('/api/quick-match')) throw new Error('Online frontend is incomplete');
console.log('Frontend ready:',Buffer.byteLength(html),'bytes');
