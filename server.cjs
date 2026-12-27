'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const Engine = require('./chess-engine.cjs');
const db = require('./database.cjs');
const Auth = require('./auth.cjs');
const Social = require('./social.cjs');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const START_CLOCK_MS = 10 * 60 * 1000;
const MAX_BODY = 16 * 1024;
const POLL_WAIT_MAX = 20_000;
const PLAYER_STALE_MS = 45_000;
const ROOM_RECONNECT_GRACE_MS = 45_000;
const SWEEP_INTERVAL_MS = 5_000;
const rooms = new Map();
const players = new Map();
const quickQueue = [];
const rankedQueue = [];
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 5000;
const MAX_ROOMS = 2000;
const actionWindows = new Map();
async function persistOnlinePlayer(player) {
  if (!db.pool || !db.isReady() || !player) return;
  await db.pool.query(
    `INSERT INTO online_players(token, name, account_id, room_id, queue_state, updated_at)
     VALUES($1, $2, $3, $4, $5, NOW())
     ON CONFLICT(token) DO UPDATE SET
       name = EXCLUDED.name,
       account_id = EXCLUDED.account_id,
       room_id = EXCLUDED.room_id,
       queue_state = EXCLUDED.queue_state,
       updated_at = NOW()`,
    [player.token, player.name, player.accountId || null, player.roomId || null, player.queueState || 'idle']
  );
}

function deletePersistedPlayer(token) {
  if (!db.pool || !db.isReady()) return Promise.resolve();
  return db.pool.query('DELETE FROM online_players WHERE token = $1', [token]).catch(error => {
    console.error('[database] player cleanup failed:', error.message);
  });
}

function deletePersistedRoom(roomId, room) {
  if (!db.pool || !db.isReady()) return Promise.resolve();
  const previous = room?.persistPromise || Promise.resolve();
  return previous.catch(() => {}).then(() => db.pool.query('DELETE FROM active_rooms WHERE room_id = $1', [roomId])).catch(error => {
    console.error('[database] room cleanup failed:', error.message);
  });
}

async function archiveFinishedRoom(room) {
  if (!db.pool || !db.isReady() || room.archived) return;
  const white = players.get(room.players.w), black = players.get(room.players.b);
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query(
      `INSERT INTO game_history(
         room_id, white_account_id, black_account_id, white_name, black_name,
         mode, result_type, winner_color, move_history, final_state, started_at, finished_at
       ) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, NOW())
       ON CONFLICT(room_id) DO NOTHING
       RETURNING id`,
      [
        room.id,
        white?.accountId || null,
        black?.accountId || null,
        white?.name || 'White',
        black?.name || 'Black',
        room.mode,
        room.result?.type || 'unknown',
        room.result?.winner ?? null,
        JSON.stringify(room.history || []),
        JSON.stringify(room.state),
        new Date(room.createdAt || Date.now()).toISOString()
      ]
    );
    if (inserted.rowCount) {
      const updateAccount = async (accountId, color) => {
        if (!accountId) return;
        const winner = room.result?.winner ?? null;
        await client.query(
          `UPDATE accounts SET
             games_played = games_played + 1,
             wins = wins + $2,
             losses = losses + $3,
             draws = draws + $4,
             updated_at = NOW()
           WHERE id = $1`,
          [
            accountId,
            winner === color ? 1 : 0,
            winner !== null && winner !== color ? 1 : 0,
            winner === null ? 1 : 0
          ]
        );
      };
      await updateAccount(white?.accountId, 'w');
      if (!white?.accountId || Number(white.accountId) !== Number(black?.accountId)) {
        await updateAccount(black?.accountId, 'b');
      }
      if (room.mode === 'ranked' && white?.accountId && black?.accountId &&
          Number(white.accountId) !== Number(black.accountId)) {
        const rated = await client.query(
          'SELECT id, rating FROM accounts WHERE id = ANY($1::bigint[]) FOR UPDATE',
          [[white.accountId, black.accountId]]
        );
        const ratings = new Map(rated.rows.map(row => [Number(row.id), Number(row.rating || 1200)]));
        const whiteRating = ratings.get(Number(white.accountId)) || 1200;
        const blackRating = ratings.get(Number(black.accountId)) || 1200;
        const expectedWhite = 1 / (1 + Math.pow(10, (blackRating - whiteRating) / 400));
        const actualWhite = room.result?.winner === 'w' ? 1 : room.result?.winner === 'b' ? 0 : 0.5;
        const delta = Math.round(32 * (actualWhite - expectedWhite));
        await client.query('UPDATE accounts SET rating = GREATEST(100, rating + $2), updated_at = NOW() WHERE id = $1', [white.accountId, delta]);
        await client.query('UPDATE accounts SET rating = GREATEST(100, rating - $2), updated_at = NOW() WHERE id = $1', [black.accountId, delta]);
        const whitePlayer = players.get(room.players.w), blackPlayer = players.get(room.players.b);
        if (whitePlayer) whitePlayer.rating = Math.max(100, whiteRating + delta);
        if (blackPlayer) blackPlayer.rating = Math.max(100, blackRating - delta);
      }
    }
    await client.query('DELETE FROM active_rooms WHERE room_id = $1', [room.id]);
    await client.query('COMMIT');
    room.archived = true;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function persistRoom(room) {
  if (!db.pool || !db.isReady() || !room) return Promise.resolve();
  if (room.result && room.archived) return Promise.resolve();
  if (room.result) room.archiveQueued = true;
  const previous = room.persistPromise || Promise.resolve();
  room.persistPromise = previous.catch(() => {}).then(async () => {
    if (room.result) {
      await archiveFinishedRoom(room);
      return;
    }
    const now = Date.now();
    const clocks = { ...room.clocks };
    if (room.players.w && room.players.b) {
      const side = room.state.turn;
      clocks[side] = Math.max(0, clocks[side] - Math.max(0, now - room.turnStartedAt));
    }
    await db.pool.query(
      `INSERT INTO active_rooms(
         room_id, code, mode, white_token, black_token, state_json, history_json,
         repetitions_json, clocks_json, pending_draw_by, created_at, updated_at
       ) VALUES($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, NOW())
       ON CONFLICT(room_id) DO UPDATE SET
         code = EXCLUDED.code,
         mode = EXCLUDED.mode,
         white_token = EXCLUDED.white_token,
         black_token = EXCLUDED.black_token,
         state_json = EXCLUDED.state_json,
         history_json = EXCLUDED.history_json,
         repetitions_json = EXCLUDED.repetitions_json,
         clocks_json = EXCLUDED.clocks_json,
         pending_draw_by = EXCLUDED.pending_draw_by,
         updated_at = NOW()`,
      [
        room.id, room.code, room.mode, room.players.w, room.players.b,
        JSON.stringify(room.state), JSON.stringify(room.history || []),
        JSON.stringify(room.repetitions || {}), JSON.stringify(clocks),
        room.pendingDrawBy || null, new Date(room.createdAt || now).toISOString()
      ]
    );
    const tokens = [room.players.w, room.players.b].filter(Boolean);
    if (tokens.length) {
      await db.pool.query(
        'UPDATE online_players SET room_id = $1, updated_at = NOW() WHERE token = ANY($2::varchar[])',
        [room.id, tokens]
      );
    }
  }).catch(error => {
    if (room.result) room.archiveQueued = false;
    console.error('[database] room persistence failed:', error.message);
  });
  return room.persistPromise;
}

async function restorePersistentRooms() {
  if (!db.pool || !db.isReady()) return;
  const result = await db.pool.query('SELECT * FROM active_rooms ORDER BY created_at ASC');
  if (!result.rows.length) return;
  const tokens = [...new Set(result.rows.flatMap(row => [row.white_token, row.black_token].filter(Boolean)))];
  const playersResult = tokens.length
    ? await db.pool.query('SELECT * FROM online_players WHERE token = ANY($1::varchar[])', [tokens])
    : { rows: [] };
  const playerRows = new Map(playersResult.rows.map(row => [row.token, row]));
  for (const row of result.rows) {
    const restorePlayer = (token, fallbackName) => {
      if (!token) return null;
      let player = players.get(token);
      const saved = playerRows.get(token);
      if (!player) {
        player = {
          token,
          name: saved?.name || fallbackName,
          accountId: saved?.account_id ? Number(saved.account_id) : null,
          lastSeen: 0,
          roomId: row.room_id,
          events: [],
          seq: 0,
          waiter: null,
          queueState: 'matched'
        };
        players.set(token, player);
      } else {
        player.roomId = row.room_id;
        player.lastSeen = 0;
      }
      return player;
    };
    restorePlayer(row.white_token, 'White');
    restorePlayer(row.black_token, 'Black');
    const room = {
      id: row.room_id,
      code: row.code,
      mode: row.mode,
      players: { w: row.white_token, b: row.black_token },
      state: row.state_json,
      history: row.history_json || [],
      repetitions: row.repetitions_json || {},
      clocks: row.clocks_json || { w: START_CLOCK_MS, b: START_CLOCK_MS },
      turnStartedAt: Date.now(),
      result: null,
      endedAt: null,
      createdAt: new Date(row.created_at).getTime(),
      pendingDrawBy: row.pending_draw_by,
      clockTimer: null,
      disconnectTimers: {},
      offline: { w: false, b: false }
    };
    rooms.set(room.id, room);
    if (room.players.w && room.players.b) setRoomClockTimer(room);
  }
  for (const room of rooms.values()) ensureRoomOnlineStatus(room);
  console.log('[database] Restored ' + result.rows.length + ' active room(s).');
}

function rateAllowed(req, action, limit, windowMs = 60_000, actorToken = '') {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedList = typeof forwarded === 'string' ? forwarded.split(',').map(v => v.trim()).filter(Boolean) : [];
  const ip = forwardedList.length ? forwardedList[forwardedList.length - 1] : (req.socket.remoteAddress || 'unknown');
  const now = Date.now();
  const consume = (key, max) => {
    let bucket = actionWindows.get(key);
    if (!bucket || now >= bucket.until) { bucket = { count: 0, until: now + windowMs }; actionWindows.set(key, bucket); }
    bucket.count += 1;
    return bucket.count <= max;
  };
  const playerAllowed = actorToken ? consume(`player:${actorToken}:${action}`, limit) : true;
  const ipAllowed = consume(`ip:${ip}:${action}`, Math.max(limit * 40, 600));
  return playerAllowed && ipAllowed;
}
function prunePlayers() {
  const cutoff = Date.now() - 30 * 60_000;
  for (const [token, player] of players) {
    if (player.lastSeen >= cutoff || roomForPlayer(player)) continue;
    removeFromQueue(token);
    if (player.waiter) { clearTimeout(player.waiter.timer); if (!player.waiter.res.destroyed) noContent(player.waiter.res); }
    players.delete(token);
    deletePersistedPlayer(token);
  }
}
function randomCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  return [...bytes].map(b => alphabet[b % alphabet.length]).join('');
}
function safeName(value) {
  const s = String(value || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18);
  return s || `Player-${randomCode(4)}`;
}
function json(res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  });
  res.end(body);
}
function noContent(res) { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function tokenFrom(req, body = {}) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  return String(body.token || url.searchParams.get('token') || req.headers['x-player-token'] || '');
}
function getPlayer(token) { return players.get(token); }
function emit(player, type, data = {}) {
  if (!player) return;
  player.seq += 1;
  player.events.push({ seq: player.seq, type, data });
  if (player.events.length > 180) player.events.splice(0, player.events.length - 180);
  if (player.waiter) flushPoll(player);
}
function flushPoll(player) {
  const waiter = player.waiter;
  if (!waiter) return;
  const events = player.events.filter(e => e.seq > waiter.since);
  if (!events.length && !waiter.timedOut) return;
  player.waiter = null;
  clearTimeout(waiter.timer);
  if (!waiter.res.destroyed) json(waiter.res, 200, { events, seq: player.seq, serverNow: Date.now() });
}
function pollPlayer(player, since, waitMs, res) {
  markPlayerOnline(player);
  const events = player.events.filter(e => e.seq > since);
  if (events.length || waitMs <= 0) return json(res, 200, { events, seq: player.seq, serverNow: Date.now() });
  if (player.waiter) {
    const old = player.waiter; player.waiter = null; clearTimeout(old.timer);
    if (!old.res.destroyed) json(old.res, 409, { error: 'A poll is already active for this player.' });
  }
  const waiter = { since, res, timer: null, timedOut: false };
  waiter.timer = setTimeout(() => { waiter.timedOut = true; flushPoll(player); }, waitMs);
  player.waiter = waiter;
  res.on('close', () => { if (player.waiter === waiter) { clearTimeout(waiter.timer); player.waiter = null; } });
}
function removeFromQueue(token) {
  for (let i = quickQueue.length - 1; i >= 0; i--) if (quickQueue[i] === token) quickQueue.splice(i, 1);
  for (let i = rankedQueue.length - 1; i >= 0; i--) if (rankedQueue[i] === token) rankedQueue.splice(i, 1);
}
function livePlayer(token) {
  const p = players.get(token);
  return p && Date.now() - p.lastSeen < PLAYER_STALE_MS ? p : null;
}
function roomForPlayer(player) { return player?.roomId ? rooms.get(player.roomId) : null; }
function sideOf(room, token) { return room?.players.w === token ? 'w' : room?.players.b === token ? 'b' : null; }
function cancelRoomTimer(room) { if (room.clockTimer) clearTimeout(room.clockTimer); room.clockTimer = null; }
function awardOnFlagFall(room, flaggedSide) {
  const cannotMate = Engine.insufficientMaterial(room.state.board);
  room.result = cannotMate ? { type: 'time', winner: null, reason: 'opponent-cannot-mate' } : { type: 'time', winner: Engine.opposite(flaggedSide) };
  cancelRoomTimer(room);
}
function setRoomClockTimer(room) {
  cancelRoomTimer(room);
  if (room.result || room.players.w === null || room.players.b === null) return;
  const side = room.state.turn;
  const delay = Math.max(0, room.clocks[side]);
  room.clockTimer = setTimeout(() => { settleClock(room); }, delay + 10);
  room.clockTimer.unref?.();
}
function settleClock(room) {
  if (!room || room.result || room.players.w === null || room.players.b === null) return;
  const now = Date.now(), side = room.state.turn;
  const elapsed = Math.max(0, now - room.turnStartedAt);
  room.clocks[side] = Math.max(0, room.clocks[side] - elapsed);
  room.turnStartedAt = now;
  if (room.clocks[side] <= 0) { awardOnFlagFall(room, side); broadcastState(room); } else setRoomClockTimer(room);
}
function playerCardData(player) {
  if (!player) return null;
  return {
    displayName: player.name || 'Player',
    username: player.username || '',
    avatarId: player.avatarId || 'cat',
    rating: Number(player.rating || 1200)
  };
}
function stateFor(room, token) {
  const color = sideOf(room, token), opponentColor = Engine.opposite(color);
  const own = players.get(token);
  const opp = room.players[opponentColor] ? players.get(room.players[opponentColor]) : null;
  const white = players.get(room.players.w);
  const black = players.get(room.players.b);
  return {
    roomId: room.id, code: room.code, mode: room.mode, color,
    opponent: opp?.name || 'Waiting for opponent',
    players: { w: white?.name || 'White', b: black?.name || 'Black' },
    playerProfiles: { w: playerCardData(white), b: playerCardData(black) },
    position: room.state, legalMoves: Engine.legalMoves(room.state), inCheck: Engine.inCheck(room.state.board, room.state.turn), history: room.history, repetitions: room.repetitions,
    clocks: room.clocks, turnStartedAt: room.turnStartedAt, serverNow: Date.now(),
    canClaimDraw: color === room.state.turn ? Engine.claimableDraw(room.state, room.repetitions) : null,
    result: room.result, pendingDrawBy: room.pendingDrawBy,
    connected: {
      w: !!(white && Date.now() - white.lastSeen < PLAYER_STALE_MS),
      b: !!(black && Date.now() - black.lastSeen < PLAYER_STALE_MS)
    }
  };
}
function broadcastState(room) {
  settleClockForBroadcastGuard(room);
  for (const color of ['w', 'b']) { const token = room.players[color]; if (token) emit(players.get(token), 'game_state', stateFor(room, token)); }
  persistRoom(room);
}
function settleClockForBroadcastGuard(room) {
  if (!room.result && room.players.w && room.players.b) {
    const side = room.state.turn, elapsed = Date.now() - room.turnStartedAt;
    if (elapsed >= room.clocks[side]) { room.clocks[side] = 0; awardOnFlagFall(room, side); }
  }
}
function makeRoom(host, guest, mode, code = null) {
  const id = randomCode(12), white = (mode === 'quick' || mode === 'ranked') && Math.random() < 0.5 ? guest : host, black = white === host ? guest : host;
  const state = Engine.START();
  const room = {
    id, code, mode, players: { w: white, b: black }, state,
    history: [], repetitions: { [Engine.positionKey(state)]: 1 },
    clocks: { w: START_CLOCK_MS, b: START_CLOCK_MS },
    turnStartedAt: Date.now(), result: null, endedAt: null, createdAt: Date.now(), pendingDrawBy: null,
    clockTimer: null, disconnectTimers: {}, offline: { w: false, b: false }
  };
  rooms.set(id, room);
  const playerProfiles = { w: playerCardData(players.get(white)), b: playerCardData(players.get(black)) };
  for (const [color, token] of [['w', white], ['b', black]]) {
    const p = players.get(token); p.roomId = id; p.queueState = 'matched';
    emit(p, 'match_found', { roomId: id, code, mode, color, opponent: players.get(room.players[Engine.opposite(color)])?.name || 'Opponent', playerProfiles });
  }
  setRoomClockTimer(room); broadcastState(room); return room;
}
function clearDisconnectTimer(room, color) {
  if (room.disconnectTimers[color]) clearTimeout(room.disconnectTimers[color]);
  delete room.disconnectTimers[color];
}
function markPlayerOnline(player) {
  const now = Date.now();
  player.lastSeen = now;
  if (db.pool && db.isReady() && now - Number(player.lastPersistedAt || 0) > 15000) {
    player.lastPersistedAt = now;
    persistOnlinePlayer(player).catch(error => console.error('[database] online presence refresh failed:', error.message));
  }
  const room = roomForPlayer(player);
  if (room) {
    const color = sideOf(room, player.token);
    if (color) {
      const wasOffline = !!room.offline?.[color];
      clearDisconnectTimer(room, color); room.offline[color] = false;
      if (wasOffline) { const other = players.get(room.players[Engine.opposite(color)]); emit(other, 'opponent_reconnected', { name: player.name }); broadcastState(room); }
    }
  }
}
function scheduleAbandon(room, color) {
  clearDisconnectTimer(room, color);
  room.disconnectTimers[color] = setTimeout(() => {
    if (room.result) return;
    const p = players.get(room.players[color]);
    if (p && Date.now() - p.lastSeen < PLAYER_STALE_MS) return;
    room.result = { type: 'abandon', winner: Engine.opposite(color) }; cancelRoomTimer(room); broadcastState(room);
  }, ROOM_RECONNECT_GRACE_MS);
  room.disconnectTimers[color].unref?.();
}
function ensureRoomOnlineStatus(room) {
  if (room.result || !room.players.w || !room.players.b) return;
  for (const color of ['w', 'b']) {
    const p = players.get(room.players[color]), stale = !p || Date.now() - p.lastSeen > PLAYER_STALE_MS;
    if (stale && !room.offline[color]) {
      room.offline[color] = true;
      const other = players.get(room.players[Engine.opposite(color)]);
      emit(other, 'opponent_disconnected', { name: p?.name || 'Opponent', reconnectSeconds: Math.round(ROOM_RECONNECT_GRACE_MS / 1000) });
      scheduleAbandon(room, color);
    }
  }
}
function fail(res, message, status = 400) { json(res, status, { ok: false, error: message }); }
function requirePlayer(token, res) {
  const p = getPlayer(token);
  if (!p) { fail(res, 'Session not found. Reconnect and try again.', 401); return null; }
  if (!p.accountId) { fail(res, 'Sign in to a player account before playing.', 401); return null; }
  markPlayerOnline(p); return p;
}
function requireRoom(p, res) {
  const room = roomForPlayer(p);
  if (!room) { fail(res, 'You are not in an active room.', 409); return null; }
  return room;
}
async function applyPlayerMove(player, body, res) {
  const room = requireRoom(player, res); if (!room) return;
  settleClock(room);
  if (room.result) return fail(res, 'The game has ended.', 409);
  if (room.players.w === null || room.players.b === null) return fail(res, 'Waiting for the opponent.', 409);
  const color = sideOf(room, player.token);
  if (color !== room.state.turn) return fail(res, 'It is not your turn.', 409);
  const from = Number(body.from), to = Number(body.to);
  if (!Number.isInteger(from) || from < 0 || from > 63 || !Number.isInteger(to) || to < 0 || to > 63) return fail(res, 'Invalid square.', 400);
  const candidates = Engine.legalMoves(room.state);
  const move = candidates.find(m => m.from === from && m.to === to && (m.promotion ? m.promotion === String(body.promotion || '').toUpperCase() : !body.promotion));
  if (!move) return fail(res, 'Illegal move.', 422);
  const san = Engine.moveToSAN(room.state, move, candidates), mover = room.state.turn;
  const victim = room.state.board[Math.floor(to / 8)][to % 8] || (move.enPassant ? (mover === 'w' ? 'p' : 'P') : null);
  const capturedSquare = move.enPassant ? to + (mover === 'w' ? 8 : -8) : to;
  const startFenState = room.state, now = Date.now();
  room.clocks[mover] = Math.max(0, room.clocks[mover] - Math.max(0, now - room.turnStartedAt));
  if (room.clocks[mover] <= 0) { awardOnFlagFall(room, mover); broadcastState(room); return fail(res, 'Your clock expired.', 409); }
  room.state = Engine.applyMove(room.state, move);
  room.history.push({
    san, from: Engine.squareName(from), to: Engine.squareName(to), color: mover,
    piece: startFenState.board[Math.floor(from / 8)][from % 8].toLowerCase(),
    captured: victim ? victim.toLowerCase() : null, capturedSquare,
    promotion: move.promotion || null, flags: [move.castle ? 'c' : '', move.enPassant ? 'e' : '', move.doublePawn ? 'b' : ''].join('')
  });
  const key = Engine.positionKey(room.state); room.repetitions[key] = (room.repetitions[key] || 0) + 1;
  room.pendingDrawBy = null; room.turnStartedAt = now;
  room.result = Engine.getGameResult(room.state, room.repetitions);
  if (room.result) cancelRoomTimer(room); else setRoomClockTimer(room);
  broadcastState(room); await persistRoom(room); json(res, 200, { ok: true });
}
function handleApi(req, res, url) {
  if ((url.pathname === '/api/auth/me' || url.pathname === '/api/auth/history') && req.method === 'GET') {
    Auth.handleAuthRequest(req, res, url, {}, rateAllowed).catch(error => {
      console.error('[auth] request failed:', error.message);
      fail(res, 'Account request failed.', 500);
    });
    return;
  }
  if (url.pathname.startsWith('/api/auth/')) {
    if (req.method !== 'POST') return fail(res, 'Method not allowed.', 405);
    return readBody(req).then(async body => {
      if (url.pathname === '/api/auth/link-player') {
        const account = await Auth.getAuthenticatedAccount(req);
        if (!account) return fail(res, 'Please sign in first.', 401);
        const token = String(body.token || '');
        if (!/^[a-f0-9-]{24,80}$/i.test(token)) return fail(res, 'Invalid player session token.', 400);
        prunePlayers();
        let player = players.get(token);
        if (!player) {
          if (players.size >= MAX_PLAYERS) return fail(res, 'The server is full right now. Please try again later.', 503);
          player = { token, name: safeName(account.display_name), username: String(account.username || ''), avatarId: account.avatar_id || 'cat', accountId: Number(account.id), rating: Number(account.rating || 1200), lastSeen: Date.now(), roomId: null, events: [], seq: 0, waiter: null, queueState: 'idle' };
          players.set(token, player);
        } else {
          player.accountId = Number(account.id);
          player.name = safeName(account.display_name);
          player.username = String(account.username || '');
          player.avatarId = account.avatar_id || 'cat';
          player.rating = Number(account.rating || 1200);
          player.lastSeen = Date.now();
        }
        await persistOnlinePlayer(player);
        player.lastPersistedAt = Date.now();
        const room = roomForPlayer(player);
        if (room) broadcastState(room);
        return json(res, 200, { ok: true, linked: true, name: player.name });
      }
      if (url.pathname === '/api/auth/logout' && body.playerToken) {
        const oldPlayer = players.get(String(body.playerToken));
        const result = await Auth.handleAuthRequest(req, res, url, body, rateAllowed);
        if (oldPlayer) {
          oldPlayer.accountId = null;
          await persistOnlinePlayer(oldPlayer);
        }
        return result;
      }
      return Auth.handleAuthRequest(req, res, url, body, rateAllowed);
    }).catch(error => {
      console.error('[auth] request failed:', error.message);
      fail(res, 'Account request failed.', 500);
    });
  }
  if (url.pathname.startsWith('/api/social/')) {
    if (req.method !== 'GET' && req.method !== 'POST') return fail(res, 'Method not allowed.', 405);
    const task = req.method === 'GET' ? Promise.resolve({}) : readBody(req);
    return task.then(body => Social.handleSocialRequest(req, res, url, body, rateAllowed)).catch(error => {
      console.error('[social] request failed:', error.message);
      fail(res, 'Social request failed. Please try again.', 500);
    });
  }
  if (url.pathname === '/api/health' && req.method === 'GET') {
    return json(res, 200, { ok: true, name: 'Cute Chess Pixel', version: 19, database: db.isReady() ? 'connected' : (db.pool ? 'unavailable' : 'not-configured') });
  }
  if (url.pathname === '/api/poll' && req.method === 'GET') {
    const token = tokenFrom(req), p = getPlayer(token);
    if (!p || !p.accountId) return fail(res, 'Sign in to a player account before playing.', 401);
    return Auth.getAuthenticatedAccount(req).then(account => {
      if (!account || Number(account.id) !== Number(p.accountId)) return fail(res, 'Your account session has expired. Please sign in again.', 401);
      const nextName = safeName(account.display_name);
      const nextUsername = String(account.username || '');
      const nextAvatar = account.avatar_id || 'cat';
      const nextRating = Number(account.rating || 1200);
      const profileChanged = p.name !== nextName || p.username !== nextUsername || p.avatarId !== nextAvatar || Number(p.rating || 1200) !== nextRating;
      p.name = nextName; p.username = nextUsername; p.avatarId = nextAvatar; p.rating = nextRating;
      markPlayerOnline(p);
      if (profileChanged) { const currentRoom = roomForPlayer(p); if (currentRoom) broadcastState(currentRoom); }
      const since = Math.max(0, Number(url.searchParams.get('since') || 0));
      const wait = Math.min(POLL_WAIT_MAX, Math.max(0, Number(url.searchParams.get('wait') || POLL_WAIT_MAX)));
      pollPlayer(p, since, wait, res);
    }).catch(error => {
      console.error('[auth] online poll validation failed:', error.message);
      fail(res, 'Could not verify your account session.', 503);
    });
  }
  if (req.method !== 'POST') return fail(res, 'Method not allowed.', 405);
  readBody(req).then(async body => {
    const token = tokenFrom(req, body);
    if (url.pathname === '/api/session') {
      if (!/^[a-f0-9-]{24,80}$/i.test(token)) return fail(res, 'Invalid session token.', 400);
      if (!rateAllowed(req, 'session', 40, 60_000, token)) return fail(res, 'Too many session requests. Try again shortly.', 429);
      const account = await Auth.getAuthenticatedAccount(req);
      if (!account) return fail(res, 'Create an account or sign in before playing.', 401);
      prunePlayers();
      if (!players.has(token) && players.size >= MAX_PLAYERS) return fail(res, 'The server is full right now. Please try again later.', 503);
      let p = players.get(token);
      if (p && p.accountId && Number(p.accountId) !== Number(account.id)) return fail(res, 'This game session belongs to another account. Sign out and create a new session.', 409);
      if (!p) { p = { token, name: safeName(account.display_name), username: String(account.username || ''), avatarId: account.avatar_id || 'cat', accountId: Number(account.id), rating: Number(account.rating || 1200), lastSeen: Date.now(), roomId: null, events: [], seq: 0, waiter: null, queueState: 'idle' }; players.set(token, p); }
      else { p.name = safeName(account.display_name); p.username = String(account.username || ''); p.avatarId = account.avatar_id || 'cat'; p.accountId = Number(account.id); p.rating = Number(account.rating || 1200); markPlayerOnline(p); }
      await persistOnlinePlayer(p);
      p.lastPersistedAt = Date.now();
      const room = roomForPlayer(p);
      if (room) {
        const color = sideOf(room, token);
        emit(p, 'match_found', { roomId: room.id, code: room.code, mode: room.mode, color, opponent: players.get(room.players[Engine.opposite(color)])?.name || 'Opponent', resumed: true });
        emit(p, 'game_state', stateFor(room, token));
      }
      return json(res, 200, { ok: true, token, name: p.name, resumed: !!room });
    }
    const player = requirePlayer(token, res); if (!player) return;
    if (url.pathname === '/api/quick-match') {
      if (rooms.size >= MAX_ROOMS) return fail(res, 'The server is busy right now. Please try again later.', 503);
      if (!rateAllowed(req, 'quick-match', 20, 60_000, player.token)) return fail(res, 'Please wait before searching again.', 429);
      if (roomForPlayer(player)) return fail(res, 'You are already in a match.', 409);
      removeFromQueue(token);
      let opponentToken = null;
      const queuedCount = quickQueue.length;
      for (let index = 0; index < queuedCount; index++) {
        const candidate = quickQueue.shift(), candidatePlayer = livePlayer(candidate);
        if (candidate === token || !candidatePlayer || roomForPlayer(candidatePlayer)) continue;
        const sameAccount = player.accountId && candidatePlayer.accountId &&
          Number(player.accountId) === Number(candidatePlayer.accountId);
        if (sameAccount) {
          quickQueue.push(candidate);
          continue;
        }
        opponentToken = candidate;
        break;
      }
      if (!opponentToken) {
        quickQueue.push(token); player.queueState = 'searching';
        emit(player, 'queue_status', { status: 'searching' });
        await persistOnlinePlayer(player);
        return json(res, 200, { ok: true, status: 'searching' });
      }
      const room = makeRoom(token, opponentToken, 'quick');
      await persistRoom(room);
      return json(res, 200, { ok: true, status: 'matched', roomId: room.id });
    }
    if (url.pathname === '/api/ranked-match') {
      if (!rateAllowed(req, 'ranked-match', 20, 60_000, player.token)) return fail(res, 'Please wait before searching again.', 429);
      if (rooms.size >= MAX_ROOMS) return fail(res, 'The server is busy right now. Please try again later.', 503);
      if (roomForPlayer(player)) return fail(res, 'Leave your current match first.', 409);
      removeFromQueue(token);
      const ownRating = Number(player.rating || 1200);
      let bestIndex = -1, bestDifference = Infinity;
      for (let index = 0; index < rankedQueue.length; index++) {
        const candidateToken = rankedQueue[index];
        const candidate = livePlayer(candidateToken);
        if (!candidate || roomForPlayer(candidate)) { rankedQueue.splice(index, 1); index--; continue; }
        if (candidateToken === token || Number(candidate.accountId) === Number(player.accountId)) continue;
        const difference = Math.abs(Number(candidate.rating || 1200) - ownRating);
        const waited = Math.max(Date.now() - Number(candidate.rankedQueueAt || Date.now()), Date.now() - Number(player.rankedQueueAt || Date.now()));
        const allowedDifference = 200 + Math.min(600, Math.floor(waited / 10000) * 75);
        if (difference <= allowedDifference && difference < bestDifference) { bestDifference = difference; bestIndex = index; }
      }
      if (bestIndex < 0) {
        rankedQueue.push(token);
        player.queueState = 'ranked-searching';
        player.rankedQueueAt = Date.now();
        await persistOnlinePlayer(player);
        emit(player, 'queue_status', { status: 'ranked-searching' });
        return json(res, 200, { ok: true, status: 'searching', rating: ownRating });
      }
      const opponentToken = rankedQueue.splice(bestIndex, 1)[0];
      const opponent = players.get(opponentToken);
      if (!opponent || roomForPlayer(opponent)) return fail(res, 'The opponent is no longer available. Search again.', 409);
      const room = makeRoom(token, opponentToken, 'ranked');
      await persistRoom(room);
      return json(res, 200, { ok: true, status: 'matched', roomId: room.id, rating: ownRating });
    }
    if (url.pathname === '/api/cancel-queue') {
      removeFromQueue(token); player.queueState = 'idle'; await persistOnlinePlayer(player); emit(player, 'queue_status', { status: 'cancelled' }); return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/create-room') {
      if (!rateAllowed(req, 'create-room', 12, 60_000, player.token)) return fail(res, 'Please wait before creating another room.', 429);
      if (rooms.size >= MAX_ROOMS) return fail(res, 'The server has reached its room limit. Try again later.', 503);
      if (roomForPlayer(player)) return fail(res, 'Leave your current match first.', 409);
      removeFromQueue(token);
      const code = randomCode(6), id = randomCode(12);
      const room = { id, code, mode: 'private', players: { w: token, b: null }, state: Engine.START(), history: [], repetitions: {}, clocks: { w: START_CLOCK_MS, b: START_CLOCK_MS }, turnStartedAt: Date.now(), result: null, endedAt: null, createdAt: Date.now(), pendingDrawBy: null, clockTimer: null, disconnectTimers: {}, offline: { w: false, b: false } };
      room.repetitions[Engine.positionKey(room.state)] = 1;
      rooms.set(id, room); player.roomId = id; player.queueState = 'private-waiting';
      await persistOnlinePlayer(player);
      await persistRoom(room);
      emit(player, 'room_created', { code, roomId: id }); return json(res, 200, { ok: true, code, roomId: id });
    }
    if (url.pathname === '/api/join-room') {
      if (!rateAllowed(req, 'join-room', 24, 60_000, player.token)) return fail(res, 'Too many room-code attempts. Please wait a minute.', 429);
      if (roomForPlayer(player)) return fail(res, 'Leave your current match first.', 409);
      removeFromQueue(token);
      const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const room = [...rooms.values()].find(r => r.mode === 'private' && r.code === code && !r.players.b && !r.result);
      if (!room) return fail(res, 'Room not found or already full.', 404);
      if (room.players.w === token) return fail(res, 'You cannot join your own room.', 409);
      const hostPlayer = players.get(room.players.w);
      if (player.accountId && hostPlayer?.accountId && Number(player.accountId) === Number(hostPlayer.accountId)) {
        return fail(res, 'You cannot join a room using the same account.', 409);
      }
      room.players.b = token; player.roomId = room.id; player.queueState = 'matched';
      const host = players.get(room.players.w); if (host) host.queueState = 'matched';
      for (const color of ['w', 'b']) {
        const t = room.players[color], p = players.get(t);
        emit(p, 'match_found', { roomId: room.id, code, mode: 'private', color, opponent: players.get(room.players[Engine.opposite(color)])?.name || 'Opponent' });
      }
      setRoomClockTimer(room); broadcastState(room); await persistRoom(room); return json(res, 200, { ok: true, roomId: room.id, code });
    }
    if (url.pathname === '/api/move') return applyPlayerMove(player, body, res);
    if (url.pathname === '/api/resign') {
      const room = requireRoom(player, res); if (!room) return;
      settleClock(room); if (room.result) return fail(res, 'The game has ended.', 409);
      const color = sideOf(room, token); room.result = { type: 'resign', winner: Engine.opposite(color) }; cancelRoomTimer(room); broadcastState(room); await persistRoom(room); return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/offer-draw') {
      const room = requireRoom(player, res); if (!room) return;
      settleClock(room); if (room.result) return fail(res, 'The game has ended.', 409);
      const color = sideOf(room, token), last = room.history[room.history.length - 1];
      if (!last || last.color !== color) return fail(res, 'Offer a draw after making a move.', 409);
      if (room.pendingDrawBy) return fail(res, 'A draw offer is already pending.', 409);
      room.pendingDrawBy = color; await persistRoom(room); emit(players.get(room.players[Engine.opposite(color)]), 'draw_offer', { from: player.name }); return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/respond-draw') {
      const room = requireRoom(player, res); if (!room) return;
      settleClock(room); if (room.result) return fail(res, 'The game has ended.', 409);
      if (!room.pendingDrawBy || room.pendingDrawBy === sideOf(room, token)) return fail(res, 'No draw offer to respond to.', 409);
      const accept = !!body.accept, offeredBy = room.pendingDrawBy; room.pendingDrawBy = null;
      if (accept) { room.result = { type: 'agree', winner: null }; cancelRoomTimer(room); }
      else { persistRoom(room); emit(players.get(room.players[offeredBy]), 'draw_declined', { by: player.name }); }
      broadcastState(room); await persistRoom(room); return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/claim-draw') {
      const room = requireRoom(player, res); if (!room) return;
      settleClock(room); if (room.result) return fail(res, 'The game has ended.', 409);
      const color = sideOf(room, token);
      if (color !== room.state.turn) return fail(res, 'Only the player to move may claim a draw.', 409);
      const claim = Engine.claimableDraw(room.state, room.repetitions);
      if (!claim) return fail(res, 'There is no valid draw claim.', 409);
      room.result = { type: claim, winner: null }; cancelRoomTimer(room); broadcastState(room); await persistRoom(room); return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/claim-intended') {
      const room = requireRoom(player, res); if (!room) return;
      settleClock(room); if (room.result) return fail(res, 'The game has ended.', 409);
      const color = sideOf(room, token);
      if (color !== room.state.turn) return fail(res, 'Only the player to move may claim a draw.', 409);
      const from = Number(body.from), to = Number(body.to);
      if (!Number.isInteger(from) || from < 0 || from > 63 || !Number.isInteger(to) || to < 0 || to > 63) return fail(res, 'Invalid declared move.', 400);
      const move = Engine.legalMoves(room.state).find(m => m.from === from && m.to === to && (m.promotion ? m.promotion === String(body.promotion || '').toUpperCase() : !body.promotion));
      if (!move) return fail(res, 'The declared move is illegal.', 422);
      const next = Engine.applyMove(room.state, move), key = Engine.positionKey(next);
      const trial = { ...room.repetitions, [key]: (room.repetitions[key] || 0) + 1 };
      const automatic = Engine.getGameResult(next, trial);
      if (automatic) return fail(res, 'That move triggers an automatic result or ends the game. Play the move instead.', 409);
      const claim = Engine.claimableDraw(next, trial);
      if (!claim || claim !== body.claim) return fail(res, 'The declared move does not create a valid draw claim.', 409);
      room.result = { type: claim, winner: null, declaredMove: `${Engine.squareName(from)}-${Engine.squareName(to)}` };
      room.pendingDrawBy = null; cancelRoomTimer(room); broadcastState(room); await persistRoom(room); return json(res, 200, { ok: true, claim });
    }
    if (url.pathname === '/api/leave-room') {
      removeFromQueue(token);
      const room = roomForPlayer(player);
      if (room) {
        settleClock(room);
        const color = sideOf(room, token); clearDisconnectTimer(room, color); cancelRoomTimer(room);
        if (!room.players.b) { rooms.delete(room.id); player.roomId = null; player.queueState = 'idle'; await deletePersistedRoom(room.id, room); await persistOnlinePlayer(player); return json(res, 200, { ok: true }); }
        if (!room.result) room.result = { type: 'resign', winner: Engine.opposite(color) };
        broadcastState(room); await persistRoom(room); player.roomId = null; player.queueState = 'idle'; await persistOnlinePlayer(player);
        setTimeout(() => { if (rooms.get(room.id) === room) { cancelRoomTimer(room); rooms.delete(room.id); deletePersistedRoom(room.id, room); for (const t of Object.values(room.players)) { const p = players.get(t); if (p) { p.roomId = null; persistOnlinePlayer(p).catch(() => {}); } } } }, 60_000).unref?.();
      }
      return json(res, 200, { ok: true });
    }
    return fail(res, 'Unknown API endpoint.', 404);
  }).catch(err => fail(res, err.message || 'Bad request.', err.status || 400));
}
const staticAssetCache = new Map();
const STATIC_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:"
};
function staticMime(ext) {
  return ext === '.html' ? 'text/html; charset=utf-8'
    : ext === '.css' ? 'text/css; charset=utf-8'
    : ext === '.js' ? 'text/javascript; charset=utf-8'
    : ext === '.png' ? 'image/png'
    : ext === '.webp' ? 'image/webp'
    : ext === '.svg' ? 'image/svg+xml'
    : 'application/octet-stream';
}
function loadStaticAsset(file, callback) {
  const cached = staticAssetCache.get(file);
  if (cached) return callback(null, cached);
  fs.readFile(file, (err, raw) => {
    if (err) return callback(err);
    const ext = path.extname(file).toLowerCase();
    let identity = raw;
    if (ext === '.html') {
      identity = Buffer.from(raw.toString('utf8').replace('</head>', '<link rel="stylesheet" href="/premium.css?v=19"><link rel="stylesheet" href="/v20.css?v=20"><link rel="stylesheet" href="/v21.css?v=21"></head>').replace('</body>', '<script defer src="/account.js?v=18"></script><script defer src="/social.js?v=19"></script><script defer src="/ambience.js?v=20"></script><script defer src="/features-v21.js?v=21"></script></body>'));
    }
    const mime = staticMime(ext);
    const compressible = /^(text\/|application\/(javascript|json|xml))/.test(mime);
    const gzip = compressible && identity.length >= 1024
      ? zlib.gzipSync(identity, { level: zlib.constants.Z_BEST_SPEED })
      : null;
    const etag = 'W/"' + crypto.createHash('sha256').update(identity).digest('hex') + '"';
    const value = { identity, gzip, etag, mime, ext };
    staticAssetCache.set(file, value);
    callback(null, value);
  });
}
function acceptsGzip(header) {
  return String(header || '').split(',').some(part => {
    const fields = part.trim().split(';').map(value => value.trim());
    const coding = fields.shift().toLowerCase();
    const quality = fields.find(value => /^q=/i.test(value));
    return (coding === 'gzip' || coding === '*') && (!quality || Number(quality.slice(2)) > 0);
  });
}
function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); }
  catch { return fail(res, 'Not found.', 404); }
  const root = path.resolve(PUBLIC_DIR), file = path.resolve(root, `.${pathname}`);
  if (file !== root && !file.startsWith(root + path.sep)) return fail(res, 'Not found.', 404);
  loadStaticAsset(file, (err, asset) => {
    if (err) return fail(res, 'Not found.', 404);
    const useGzip = !!asset.gzip && acceptsGzip(req.headers['accept-encoding']);
    const body = useGzip ? asset.gzip : asset.identity;
    const cacheControl = asset.ext === '.html' || asset.ext === '.js' || asset.ext === '.css'
      ? 'no-cache'
      : 'public, max-age=3600';
    const headers = {
      ...STATIC_SECURITY_HEADERS,
      'Content-Type': asset.mime,
      'Cache-Control': cacheControl,
      'ETag': asset.etag,
      'Vary': 'Accept-Encoding',
      'Content-Length': body.length
    };
    if (useGzip) headers['Content-Encoding'] = 'gzip';
    const validators = String(req.headers['if-none-match'] || '').split(',').map(value => value.trim());
    if (validators.includes('*') || validators.includes(asset.etag)) {
      delete headers['Content-Length'];
      return res.writeHead(304, headers).end();
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  });
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 'Method not allowed.', 405);
  return serveStatic(req, res, url);
});
server.headersTimeout = 15_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 5_000;
async function startServer() {
  if (db.pool) {
    try {
      await db.initializeDatabase();
      await restorePersistentRooms();
    } catch (error) {
      console.error('[startup] PostgreSQL is unavailable; guest play will remain online while account services are paused:', error.message);
      const retry = setInterval(async () => {
        if (db.isReady()) return clearInterval(retry);
        try {
          await db.initializeDatabase();
          await restorePersistentRooms();
          console.log('[database] PostgreSQL recovered.');
          clearInterval(retry);
        } catch (retryError) {
          console.error('[database] retry failed:', retryError.message);
        }
      }, 30000);
      retry.unref?.();
    }
  }
  server.listen(PORT, HOST, () => console.log('Cute Chess Pixel V21 listening on http://' + HOST + ':' + PORT));
}
startServer().catch(error => {
  console.error('[startup] database initialization failed:', error.message);
  process.exit(1);
});
const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms) {
    if (room.result) {
      if (!room.endedAt) room.endedAt = now;
      else if (now - room.endedAt > 10 * 60_000) {
        cancelRoomTimer(room);
        for (const t of Object.values(room.players)) { const p = players.get(t); if (p && p.roomId === room.id) p.roomId = null; }
        rooms.delete(id); deletePersistedRoom(id, room); continue;
      }
    }
    if (room.mode === 'private' && !room.players.b && now - (room.createdAt || now) > 15 * 60_000) {
      const host = players.get(room.players.w);
      if (host) { host.roomId = null; emit(host, 'room_expired', {}); }
      rooms.delete(id); deletePersistedRoom(id, room); continue;
    }
    ensureRoomOnlineStatus(room);
  }
  for (let i = quickQueue.length - 1; i >= 0; i--) if (!livePlayer(quickQueue[i])) quickQueue.splice(i, 1);
  for (const [key, bucket] of actionWindows) if (now >= bucket.until + 60_000) actionWindows.delete(key);
}, SWEEP_INTERVAL_MS);
sweepTimer.unref?.();
function shutdown() {
  clearInterval(sweepTimer);
  for (const room of rooms.values()) cancelRoomTimer(room);
  for (const p of players.values()) if (p.waiter) { clearTimeout(p.waiter.timer); if (!p.waiter.res.destroyed) json(p.waiter.res, 503, { error: 'Server shutting down.' }); }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref?.();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
