'use strict';
const base = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
(async () => {
  const health = await fetch(`${base}/api/health`, { headers: { 'cache-control': 'no-cache' } });
  if (!health.ok) throw new Error(`/api/health returned ${health.status}`);
  const healthJson = await health.json();
  if (!healthJson.ok || healthJson.name !== 'Checkmate Club Online') throw new Error('Unexpected health response.');
  const page = await fetch(`${base}/`, { headers: { 'cache-control': 'no-cache' } });
  if (!page.ok) throw new Error(`/ returned ${page.status}`);
  const html = await page.text();
  if (!html.includes('CHECKMATE CLUB') || !html.includes('/api/quick-match')) throw new Error('Game page or online client was not served.');
  if (page.headers.get('content-security-policy')?.includes("connect-src 'self'") !== true) throw new Error('Expected same-origin API Content-Security-Policy was not found.');
  process.stdout.write(`Deploy smoke test passed: ${base} (health + game page + same-origin API policy)\n`);
})().catch(error => { console.error(error); process.exit(1); });
