'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { pool, isReady } = require('./database.cjs');

const scrypt = promisify(crypto.scrypt);
const SESSION_COOKIE = 'cmc_session';
const SESSION_TTL_DAYS = 30;
const PASSWORD_BYTES = 64;

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(body);
}

function cleanDisplayName(value, fallback) {
  const name = String(value || fallback || '')
    .replace(/[<>\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 18);
  return name.length >= 2 ? name : String(fallback || 'Player').slice(0, 18);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function cookieValue(req) {
  const cookieHeader = String(req.headers.cookie || '');
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key === SESSION_COOKIE) return part.slice(separator + 1).trim();
  }
  return '';
}

function setSessionCookie(res, rawToken, maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    SESSION_COOKIE + '=' + (rawToken || '') +
    '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAgeSeconds + secure
  );
}

function publicProfile(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    username: row.username,
    displayName: row.display_name,
    avatarId: row.avatar_id || 'cat',
    rating: Number(row.rating || 1200),
    gamesPlayed: Number(row.games_played || 0),
    wins: Number(row.wins || 0),
    losses: Number(row.losses || 0),
    draws: Number(row.draws || 0),
    createdAt: row.created_at,
    progress: row.progress_json || {}
  };
}

function databaseUnavailable(res) {
  sendJson(res, 503, { ok: false, error: 'Account services are temporarily unavailable. Please try again later.' });
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === String(req.headers.host || '');
  } catch {
    return false;
  }
}

async function getAuthenticatedAccount(req) {
  if (!pool || !isReady()) return null;
  const rawToken = cookieValue(req);
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(rawToken)) return null;
  const result = await pool.query(
    `SELECT a.*
       FROM account_sessions s
       JOIN accounts a ON a.id = s.account_id
      WHERE s.session_hash = $1 AND s.expires_at > NOW()
      LIMIT 1`,
    [sha256(rawToken)]
  );
  return result.rows[0] || null;
}

async function issueSession(accountId, res) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const expiresSeconds = SESSION_TTL_DAYS * 24 * 60 * 60;
  await pool.query(
    'INSERT INTO account_sessions(session_hash, account_id, expires_at) VALUES($1, $2, NOW() + INTERVAL \'30 days\')',
    [sha256(rawToken), accountId]
  );
  setSessionCookie(res, rawToken, expiresSeconds);
}

function sanitizeProgress(input) {
  const source = input && typeof input === 'object' ? input : {};
  const int = (value, max = 10000000) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0;
  };
  const daily = source.daily && typeof source.daily === 'object' ? source.daily : {};
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(daily.date || '')) ? String(daily.date) : '';
  return {
    xp: int(source.xp),
    coins: int(source.coins),
    wins: int(source.wins),
    games: int(source.games),
    streak: int(source.streak, 100000),
    bestStreak: int(source.bestStreak, 100000),
    daily: {
      date,
      games: int(daily.games, 100000),
      wins: int(daily.wins, 100000),
      captures: int(daily.captures, 100000)
    }
  };
}

async function handleAuthRequest(req, res, url, body = {}, rateLimit = () => true) {
  const route = url.pathname;
  if (!route.startsWith('/api/auth/')) return false;
  if (!pool || !isReady()) {
    databaseUnavailable(res);
    return true;
  }

  if (route === '/api/auth/me' && req.method === 'GET') {
    try {
      const account = await getAuthenticatedAccount(req);
      sendJson(res, 200, { ok: true, authenticated: !!account, profile: publicProfile(account) });
    } catch (error) {
      console.error('[auth] profile lookup failed:', error.message);
      sendJson(res, 503, { ok: false, error: 'Could not load your account right now.' });
    }
    return true;
  }

  if (route === '/api/auth/history' && req.method === 'GET') {
    try {
      const account = await getAuthenticatedAccount(req);
      if (!account) {
        sendJson(res, 401, { ok: false, error: 'Please sign in first.' });
        return true;
      }
      const history = await pool.query(
        `SELECT room_id, white_name, black_name, white_account_id, black_account_id,
                mode, result_type, winner_color, move_history, started_at, finished_at
           FROM game_history
          WHERE white_account_id = $1 OR black_account_id = $1
          ORDER BY finished_at DESC
          LIMIT 25`,
        [account.id]
      );
      const games = history.rows.map(row => {
        const isWhite = Number(row.white_account_id) === Number(account.id);
        const color = isWhite ? 'w' : 'b';
        const won = row.winner_color == null ? null : row.winner_color === color;
        return {
          roomId: row.room_id,
          opponent: isWhite ? row.black_name : row.white_name,
          color,
          mode: row.mode,
          result: row.result_type,
          outcome: won === null ? 'draw' : won ? 'win' : 'loss',
          moves: row.move_history || [],
          startedAt: row.started_at,
          finishedAt: row.finished_at
        };
      });
      sendJson(res, 200, { ok: true, games });
    } catch (error) {
      console.error('[auth] match history lookup failed:', error.message);
      sendJson(res, 503, { ok: false, error: 'Could not load match history right now.' });
    }
    return true;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return true;
  }
  if (!originAllowed(req)) {
    sendJson(res, 403, { ok: false, error: 'Request origin was not allowed.' });
    return true;
  }

  try {
    if (route === '/api/auth/register') {
      if (!rateLimit(req, 'auth-register', 5, 15 * 60 * 1000)) {
        sendJson(res, 429, { ok: false, error: 'Too many registration attempts. Try again later.' });
        return true;
      }
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const displayName = cleanDisplayName(body.displayName, username);
      if (!/^[a-z0-9_]{3,18}$/.test(username)) {
        sendJson(res, 400, { ok: false, error: 'Username must be 3–18 characters using letters, numbers or underscore.' });
        return true;
      }
      if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 128) {
        sendJson(res, 400, { ok: false, error: 'Password must be at least 8 characters and no more than 128 bytes.' });
        return true;
      }
      const salt = crypto.randomBytes(16).toString('base64url');
      const derived = await scrypt(password, salt, PASSWORD_BYTES, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
      const created = await pool.query(
        `INSERT INTO accounts(username, display_name, password_salt, password_hash)
         VALUES($1, $2, $3, $4)
         RETURNING *`,
        [username, displayName, salt, derived.toString('base64url')]
      );
      await issueSession(created.rows[0].id, res);
      sendJson(res, 201, { ok: true, profile: publicProfile(created.rows[0]) });
      return true;
    }

    if (route === '/api/auth/login') {
      if (!rateLimit(req, 'auth-login', 10, 10 * 60 * 1000)) {
        sendJson(res, 429, { ok: false, error: 'Too many login attempts. Try again later.' });
        return true;
      }
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!/^[a-z0-9_]{3,18}$/.test(username) || !password || Buffer.byteLength(password, 'utf8') > 128) {
        sendJson(res, 401, { ok: false, error: 'Username or password is incorrect.' });
        return true;
      }
      const found = await pool.query('SELECT * FROM accounts WHERE username = $1 LIMIT 1', [username]);
      const account = found.rows[0];
      if (!account) {
        sendJson(res, 401, { ok: false, error: 'Username or password is incorrect.' });
        return true;
      }
      const candidate = await scrypt(password, account.password_salt, PASSWORD_BYTES, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
      const expected = Buffer.from(account.password_hash, 'base64url');
      if (expected.length !== candidate.length || !crypto.timingSafeEqual(expected, candidate)) {
        sendJson(res, 401, { ok: false, error: 'Username or password is incorrect.' });
        return true;
      }
      await issueSession(account.id, res);
      sendJson(res, 200, { ok: true, profile: publicProfile(account) });
      return true;
    }

    if (route === '/api/auth/logout') {
      const rawToken = cookieValue(req);
      if (rawToken) await pool.query('DELETE FROM account_sessions WHERE session_hash = $1', [sha256(rawToken)]);
      setSessionCookie(res, '', 0);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (route === '/api/auth/profile') {
      const account = await getAuthenticatedAccount(req);
      if (!account) {
        sendJson(res, 401, { ok: false, error: 'Please sign in first.' });
        return true;
      }
      const displayName = String(body.displayName || '').replace(/[<>\u0000-\u001f]/g, '').trim();
      if (displayName.length < 2 || displayName.length > 18) {
        sendJson(res, 400, { ok: false, error: 'Display name must be 2–18 characters.' });
        return true;
      }
      const updated = await pool.query(
        'UPDATE accounts SET display_name = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [displayName, account.id]
      );
      sendJson(res, 200, { ok: true, profile: publicProfile(updated.rows[0]) });
      return true;
    }

    if (route === '/api/auth/progress') {
      const account = await getAuthenticatedAccount(req);
      if (!account) {
        sendJson(res, 401, { ok: false, error: 'Please sign in first.' });
        return true;
      }
      const progress = sanitizeProgress(body.progress);
      const updated = await pool.query(
        'UPDATE accounts SET progress_json = $1::jsonb, updated_at = NOW() WHERE id = $2 RETURNING *',
        [JSON.stringify(progress), account.id]
      );
      sendJson(res, 200, { ok: true, profile: publicProfile(updated.rows[0]) });
      return true;
    }

    sendJson(res, 404, { ok: false, error: 'Unknown account endpoint.' });
    return true;
  } catch (error) {
    if (error && error.code === '23505') {
      sendJson(res, 409, { ok: false, error: 'That username is already taken.' });
      return true;
    }
    console.error('[auth] request failed:', error.message);
    sendJson(res, 500, { ok: false, error: 'Account request failed. Please try again.' });
    return true;
  }
}

module.exports = { handleAuthRequest, getAuthenticatedAccount, publicProfile };
