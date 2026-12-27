'use strict';

const { Pool } = require('pg');

const databaseUrl = process.env.DATABASE_URL || '';
const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      statement_timeout: 10000
    })
  : null;

let initialized = false;

if (pool) {
  pool.on('error', error => {
    console.error('[database] idle client error:', error.message);
  });
}

async function initializeDatabase() {
  if (!pool) return false;

  const schema = [
    `CREATE TABLE IF NOT EXISTS accounts (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(18) NOT NULL UNIQUE,
      display_name VARCHAR(18) NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 1200,
      games_played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      progress_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS account_sessions (
      session_hash CHAR(64) PRIMARY KEY,
      account_id BIGINT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS account_sessions_account_idx ON account_sessions(account_id)',
    'CREATE INDEX IF NOT EXISTS account_sessions_expiry_idx ON account_sessions(expires_at)',
    `CREATE TABLE IF NOT EXISTS online_players (
      token VARCHAR(80) PRIMARY KEY,
      name VARCHAR(18) NOT NULL,
      account_id BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
      room_id VARCHAR(32),
      queue_state VARCHAR(32) NOT NULL DEFAULT 'idle',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS active_rooms (
      room_id VARCHAR(32) PRIMARY KEY,
      code VARCHAR(12),
      mode VARCHAR(16) NOT NULL,
      white_token VARCHAR(80),
      black_token VARCHAR(80),
      state_json JSONB NOT NULL,
      history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      repetitions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      clocks_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      pending_draw_by VARCHAR(1),
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    'CREATE INDEX IF NOT EXISTS active_rooms_code_idx ON active_rooms(code)',
    `CREATE TABLE IF NOT EXISTS game_history (
      id BIGSERIAL PRIMARY KEY,
      room_id VARCHAR(32) NOT NULL UNIQUE,
      white_account_id BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
      black_account_id BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
      white_name VARCHAR(18) NOT NULL,
      black_name VARCHAR(18) NOT NULL,
      mode VARCHAR(16) NOT NULL,
      result_type VARCHAR(32) NOT NULL,
      winner_color VARCHAR(1),
      move_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      final_state JSONB NOT NULL,
      started_at TIMESTAMPTZ NOT NULL,
      finished_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    'CREATE INDEX IF NOT EXISTS game_history_white_idx ON game_history(white_account_id, finished_at DESC)',
    'CREATE INDEX IF NOT EXISTS game_history_black_idx ON game_history(black_account_id, finished_at DESC)'
  ].join(';\n') + ';';

  await pool.query(schema);
  await pool.query('DELETE FROM account_sessions WHERE expires_at <= NOW()');
  initialized = true;
  console.log('[database] PostgreSQL schema is ready.');
  return true;
}

function isReady() {
  return initialized;
}

module.exports = { pool, initializeDatabase, isReady };
