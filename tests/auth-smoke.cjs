'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const rawBase = process.env.BASE_URL || 'http://127.0.0.1:3000';
const BASE = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  return { response, data, cookie: response.headers.get('set-cookie')?.split(';', 1)[0] || '' };
}

(async () => {
  const username = ('v14_' + Date.now().toString(36)).slice(0, 18);
  const password = 'Checkmate-V14-Test-Only!';
  const displayName = 'V14 Test User';

  const anonymousSession = await request('/api/session', { method: 'POST', body: { token: crypto.randomUUID(), name: 'Guest' } });
  assert.equal(anonymousSession.response.status, 401, 'anonymous players must not start online sessions');

  const invalid = await request('/api/auth/register', {
    method: 'POST',
    body: { username: 'x', displayName, password }
  });
  assert.equal(invalid.response.status, 400, 'invalid username should be rejected');

  const registered = await request('/api/auth/register', {
    method: 'POST',
    body: { username, displayName, password }
  });
  assert.equal(registered.response.status, 201, 'account registration should succeed');
  assert.ok(registered.cookie.startsWith('cmc_session='), 'registration should set an HttpOnly session cookie');
  assert.equal(registered.data.profile.username, username);
  assert.equal(registered.data.profile.rating, 1200);

  const cookie = registered.cookie;
  const me = await request('/api/auth/me', { cookie });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.authenticated, true);
  assert.equal(me.data.profile.username, username);

  const duplicate = await request('/api/auth/register', {
    method: 'POST',
    body: { username, displayName, password }
  });
  assert.equal(duplicate.response.status, 409, 'duplicate usernames should be rejected');

  const updatedProfile = await request('/api/auth/profile', {
    method: 'POST',
    cookie,
    body: { displayName: 'V14 Updated' }
  });
  assert.equal(updatedProfile.response.status, 200);
  assert.equal(updatedProfile.data.profile.displayName, 'V14 Updated');

  const progress = {
    xp: 320,
    coins: 45,
    wins: 3,
    games: 7,
    streak: 2,
    bestStreak: 4,
    daily: { date: new Date().toISOString().slice(0, 10), games: 2, wins: 1, captures: 5 }
  };
  const savedProgress = await request('/api/auth/progress', {
    method: 'POST',
    cookie,
    body: { progress }
  });
  assert.equal(savedProgress.response.status, 200);
  assert.equal(savedProgress.data.profile.progress.xp, 320);

  const history = await request('/api/auth/history', { cookie });
  assert.equal(history.response.status, 200);
  assert.ok(Array.isArray(history.data.games));

  const tokenA = crypto.randomUUID();
  const tokenB = crypto.randomUUID();
  const sessionA = await request('/api/session', { method: 'POST', cookie, body: { token: tokenA, name: 'Guest A' } });
  const sessionB = await request('/api/session', { method: 'POST', cookie, body: { token: tokenB, name: 'Guest B' } });
  assert.equal(sessionA.response.status, 200);
  assert.equal(sessionB.response.status, 200);

  const room = await request('/api/create-room', { method: 'POST', body: { token: tokenA } });
  assert.equal(room.response.status, 200);
  const selfJoin = await request('/api/join-room', { method: 'POST', body: { token: tokenB, code: room.data.code } });
  assert.equal(selfJoin.response.status, 409, 'the same account must not join itself in a private room');
  await request('/api/leave-room', { method: 'POST', body: { token: tokenA } });

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { username, password }
  });
  assert.equal(login.response.status, 200, 'login should succeed');
  assert.ok(login.cookie.startsWith('cmc_session='));

  const loggedOut = await request('/api/auth/logout', {
    method: 'POST',
    cookie: login.cookie,
    body: {}
  });
  assert.equal(loggedOut.response.status, 200);
  const anonymous = await request('/api/auth/me', { cookie: loggedOut.cookie || login.cookie });
  assert.equal(anonymous.data.authenticated, false);

  console.log('V16 account registration, login, profile, progress, history, session linking, self-play prevention and logout tests passed.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
