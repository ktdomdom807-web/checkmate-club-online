'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const https = require('node:https');
const zlib = require('node:zlib');
const rawBase = process.env.BASE_URL || 'http://127.0.0.1:3000';
const BASE = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;

function rawRequest(path, headers = {}) {
  const url = new URL(BASE + path);
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = transport.request(url, { method: 'GET', headers }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks)
      }));
    });
    req.on('error', reject);
    req.end();
  });
}

(async () => {
  const health = await fetch(BASE + '/api/health');
  assert.equal(health.status, 200);
  const h = await health.json();
  assert.equal(h.ok, true);
  assert.equal(h.version, 15);

  const anonymousSession = await fetch(BASE + '/api/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: '00000000-0000-4000-8000-000000000016', name: 'Guest' }) });
  assert.equal(anonymousSession.status, 401, 'anonymous online sessions must be rejected');
  const page = await fetch(BASE + '/');
  assert.equal(page.status, 200);
  assert.ok((page.headers.get('content-type') || '').includes('text/html'));
  const html = await page.text();
  for (const marker of ['/api/quick-match', '/api/create-room', '/api/join-room', 'CHECKMATE CLUB', '/account.js', 'V16']) {
    assert.ok(html.includes(marker), 'Missing ' + marker);
  }

  const premiumUi = await fetch(BASE + '/premium.css?v=17');
  assert.equal(premiumUi.status, 200);
  const premiumCss = await premiumUi.text();
  assert.ok(premiumCss.includes('@media(max-width:760px)'));
  assert.ok(premiumCss.includes('.cmc-account-card{'));

  const accountUi = await fetch(BASE + '/account.js');
  assert.equal(accountUi.status, 200);
  assert.ok((await accountUi.text()).includes('/api/auth/register'));

  const compressed = await rawRequest('/', { 'Accept-Encoding': 'gzip' });
  assert.equal(compressed.status, 200);
  assert.equal(compressed.headers['content-encoding'], 'gzip');
  assert.ok(String(compressed.headers.vary || '').toLowerCase().includes('accept-encoding'));
  assert.ok(compressed.headers.etag, 'static page must include an ETag');
  const inflated = zlib.gunzipSync(compressed.body);
  assert.ok(inflated.length > compressed.body.length * 1.3, 'gzip should materially reduce the HTML transfer size');
  assert.ok(inflated.toString('utf8').includes('CHECKMATE CLUB'));

  const cached = await rawRequest('/', {
    'Accept-Encoding': 'gzip',
    'If-None-Match': compressed.headers.etag
  });
  assert.equal(cached.status, 304, 'matching ETag should return Not Modified');
  assert.equal(cached.body.length, 0);

  console.log('V16 deployment, static assets, gzip transfer and ETag cache tests passed.');
})().catch(error => { console.error(error); process.exit(1); });
