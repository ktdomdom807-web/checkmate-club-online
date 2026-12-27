'use strict';
const assert = require('node:assert/strict');
const rawBase = process.env.BASE_URL || 'http://127.0.0.1:3000';
const BASE = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;
(async () => {
  const health = await fetch(BASE + '/api/health');
  assert.equal(health.status, 200);
  const h = await health.json();
  assert.equal(h.ok, true);
  assert.equal(h.version, 13);
  const page = await fetch(BASE + '/');
  assert.equal(page.status, 200);
  assert.ok((page.headers.get('content-type') || '').includes('text/html'));
  const html = await page.text();
  for (const marker of ['/api/quick-match', '/api/create-room', '/api/join-room', 'CHECKMATE CLUB']) {
    assert.ok(html.includes(marker), 'Missing ' + marker);
  }
  console.log('Deployment smoke tests passed.');
})().catch(error => { console.error(error); process.exit(1); });
