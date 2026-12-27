'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const root = __dirname;
const sourceDir = path.join(root, 'source');
const publicDir = path.join(root, 'public');
const assetsDir = path.join(publicDir, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

const htmlPackedPath = path.join(sourceDir, 'index.html.gz.b64');
if (!fs.existsSync(htmlPackedPath)) throw new Error('Missing compressed game HTML source');
const htmlPacked = Buffer.from(fs.readFileSync(htmlPackedPath, 'utf8').trim(), 'base64');
const html = zlib.gunzipSync(htmlPacked).toString('utf8');
if (!html.includes('</html>') || !html.includes('/api/quick-match')) throw new Error('Online frontend is incomplete');
if (html.includes('data:image/png;base64,')) throw new Error('Piece images should be served as optimized assets');
fs.writeFileSync(path.join(publicDir, 'index.html'), html);

const chunks = fs.readdirSync(sourceDir).filter(name => /^assets-\d+\.b64part$/.test(name)).sort();
if (!chunks.length) throw new Error('Missing piece asset bundle chunks');
const bundleBase64 = chunks.map(name => fs.readFileSync(path.join(sourceDir, name), 'utf8').trim()).join('');
const bundlePath = path.join(os.tmpdir(), 'checkmate-club-assets.tar.gz');
fs.writeFileSync(bundlePath, Buffer.from(bundleBase64, 'base64'));
execFileSync('tar', ['-xzf', bundlePath, '-C', assetsDir]);
const assets = fs.readdirSync(assetsDir).filter(name => /^piece-\d{2}\.png$/.test(name));
if (assets.length !== 36) throw new Error(`Expected 36 piece images, found ${assets.length}`);
for (const name of assets) if (fs.statSync(path.join(assetsDir, name)).size < 100) throw new Error(`Invalid asset: ${name}`);
console.log(`Built game HTML (${Buffer.byteLength(html)} bytes) and ${assets.length} optimized piece images.`);
