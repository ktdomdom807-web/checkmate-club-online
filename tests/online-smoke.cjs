'use strict';
const crypto = require('node:crypto');
const base = process.env.BASE_URL || 'http://127.0.0.1:3000';
const token = () => crypto.randomBytes(24).toString('hex');
async function post(path, body) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(`${path} -> ${response.status}: ${data.error || 'request failed'}`);
  return data;
}
async function poll(t, since = 0) {
  const response = await fetch(`${base}/api/poll?token=${t}&since=${since}&wait=0`);
  if (!response.ok) throw new Error(`poll -> ${response.status}`);
  return response.json();
}
(async () => {
  const a = token(), b = token();
  await post('/api/session', { token: a, name: 'Quick White' });
  await post('/api/quick-match', { token: a });
  await post('/api/session', { token: b, name: 'Quick Black' });
  await post('/api/quick-match', { token: b });
  const pa = await poll(a), pb = await poll(b);
  const ma = pa.events.find(e => e.type === 'match_found')?.data;
  const mb = pb.events.find(e => e.type === 'match_found')?.data;
  if (!ma || !mb || ma.roomId !== mb.roomId || ma.color === mb.color) throw new Error('Quick Match did not pair two players correctly.');
  const white = ma.color === 'w' ? a : b, black = ma.color === 'b' ? a : b;
  const illegal = await fetch(`${base}/api/move`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: white, from: 52, to: 28 }) });
  if (illegal.status !== 422) throw new Error('Server did not reject an illegal move.');
  await post('/api/move', { token: white, from: 52, to: 36 });
  await post('/api/move', { token: black, from: 11, to: 27 });
  await post('/api/move', { token: white, from: 36, to: 27 });
  await post('/api/offer-draw', { token: white });
  await post('/api/respond-draw', { token: black, accept: true });
  await post('/api/leave-room', { token: white });
  await post('/api/leave-room', { token: black });
  process.stdout.write('Quick Match, legal-move validation, capture, draw agreement: ✓\n');
  const c = token(), d = token();
  await post('/api/session', { token: c, name: 'Room Host' });
  await post('/api/session', { token: d, name: 'Room Guest' });
  const room = await post('/api/create-room', { token: c });
  await post('/api/join-room', { token: d, code: room.code });
  const moves = [[c,62,45],[d,6,21],[c,45,62],[d,21,6],[c,62,45],[d,6,21],[c,45,62]];
  for (const [t, from, to] of moves) await post('/api/move', { token: t, from, to });
  const claim = await post('/api/claim-intended', { token: d, from: 21, to: 6, claim: 'claim3' });
  if (claim.claim !== 'claim3') throw new Error('Server failed to validate a declared threefold-repetition claim.');
  await post('/api/leave-room', { token: c });
  await post('/api/leave-room', { token: d });
  process.stdout.write('Private Room and intended threefold-repetition draw claim: ✓\n');
})().catch(error => { console.error(error); process.exit(1); });
