'use strict';
/**
 * Database + Storage access.
 * - Postgres (Supabase) via `pg` for all queries (faithful port of the MySQL queries).
 * - Supabase Storage for uploaded PDFs.
 */
require('dotenv').config();
const { Pool } = require('pg');
const { createClient } = require('@supabase/supabase-js');

// ---------- Postgres connection string sanity check ----------
// The template .env ships with a placeholder connection string whose host is
// literally "host" (postgresql://postgres.xxxx:[PASSWORD]@host:6543/postgres).
// If that is left in place, `pg` tries to resolve the name "host" and every
// request fails with the cryptic "getaddrinfo ENOTFOUND host". Detect the
// placeholder up-front so callers get one clear, actionable message instead of
// a raw DNS error, and so no connection is ever attempted with it.
const DB_URL = String(process.env.DATABASE_URL || '').trim();

function looksLikePlaceholder(url) {
  if (!url) return true;
  if (url.includes('xxxx')) return true;
  if (url.includes('[PASSWORD]')) return true;
  if (url.includes('YOUR-PROJECT') || url.includes('YOUR-PASSWORD')) return true;
  if (/@host(?::\d+)?(?:\/|$)/i.test(url)) return true;   // host literally named "host"
  if (/@localhost(?::\d+)?(?:\/|$)/i.test(url)) return false; // real local db is fine
  // A host that is empty or a reserved placeholder word would make `pg` throw
  // "getaddrinfo ENOTFOUND <host>". Treat any of those as unconfigured so the
  // friendly 503 is returned before a connection is ever attempted.
  if (/@(?::|\/)/i.test(url)) return true;                 // "@:5432/postgres" - no host at all
  if (/@(?:example|test|dummy|changeme|your-?host|yourhost|your-database|db)(?::|\/|$)/i.test(url)) return true;
  return false;
}

const DB_IS_PLACEHOLDER = looksLikePlaceholder(DB_URL);

function dbNotConfiguredError() {
  const err = new Error(
    'Database not configured. Open the .env file and replace DATABASE_URL with your ' +
    'Supabase connection string (Project Settings → Database → Connection string), ' +
    'then restart the server with: npm run dev'
  );
  err.code = 'DB_NOT_CONFIGURED';
  err.status = 503;
  return err;
}

// ---------- Postgres pool ----------
// Never build a pool from a placeholder/blank URL: constructing it is harmless
// but the first query would attempt the bogus connection. Keeping it null makes
// the failure explicit and lets query() throw the friendly error above.
const pool = DB_IS_PLACEHOLDER ? null : new Pool({
  connectionString: DB_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

function assertConfigured() {
  if (!pool) throw dbNotConfiguredError();
}

// Simple query wrapper: db.query(sql, params) -> rows
async function query(sql, params = []) {
  assertConfigured();
  const res = await pool.query(sql, params);
  return res.rows;
}

// Executes a single-statement query ignoring errors that arise only from
// duplicate-key constraints (the port of MySQL INSERT IGNORE).
async function insertIgnore(sql, params = []) {
  assertConfigured();
  try {
    const res = await pool.query(sql, params);
    return { rowCount: res.rowCount };
  } catch (err) {
    if (isUniqueViolation(err)) return { rowCount: 0, ignored: true };
    throw err;
  }
}

function isUniqueViolation(err) {
  return err && err.code === '23505';
}

// ---------- Supabase Storage ----------
const storage = (() => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const urlIsPlaceholder = !url || /YOUR-PROJECT|xxxx|example\.com/i.test(url);
  const keyIsPlaceholder = !key || /YOUR-SERVICE-ROLE-KEY|xxxx|change-me/i.test(key);
  if (urlIsPlaceholder || keyIsPlaceholder) {
    return {
      available: false,
      async upload() { throw new Error('Supabase Storage is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing).'); },
      async download() { throw new Error('Supabase Storage is not configured.'); },
      async remove() {},
    };
  }
  const client = createClient(url, key);
  const BUCKET = 'pdfs';

  async function ensureBucket() {
    try {
      const { error } = await client.storage.getBucket(BUCKET);
      if (error && error.message && /not found/i.test(error.message || '')) {
        await client.storage.createBucket(BUCKET, { public: false });
      }
    } catch (e) {
      // bucket may not exist yet; try to create it
      try { await client.storage.createBucket(BUCKET, { public: false }); } catch (e2) { /* ignore */ }
    }
  }

  return {
    available: true,
    BUCKET,
    ensureBucket,
    async upload(name, buffer, contentType = 'application/pdf') {
      await ensureBucket();
      const { error } = await client.storage.from(BUCKET).upload(name, buffer, {
        contentType,
        upsert: true,
      });
      if (error) throw new Error('Storage upload failed: ' + error.message);
      return { name };
    },
    async download(name) {
      const { data, error } = await client.storage.from(BUCKET).download(name);
      if (error) {
        const e = new Error(error.message);
        // Map Supabase statusCode to a safe HTTP code: only 404 and 403 are
        // meaningful to callers; anything else (including non-standard codes
        // like 440 from an IIS/LB layer) becomes 500 so it does not leak
        // through to the browser as an unexpected HTTP status.
        const raw = error.statusCode || error.status;
        if (raw === 404 || /not found/i.test(error.message)) {
          e.code = 404;
        } else if (raw === 403 || raw === 401) {
          e.code = 403;
        } else {
          e.code = 500;
        }
        throw e;
      }
      return Buffer.from(await data.arrayBuffer());
    },
    async list(prefix) {
      await ensureBucket();
      const { data, error } = await client.storage.from(BUCKET).list(prefix);
      if (error) throw new Error('Storage list failed: ' + error.message);
      return (data || []).map((f) => ({ name: f.name, path: prefix + '/' + f.name }));
    },
    async remove(names) {
      if (!Array.isArray(names) || names.length === 0) return;
      await client.storage.from(BUCKET).remove(names);
    },
  };
})();

module.exports = {
  pool,
  query,
  insertIgnore,
  isUniqueViolation,
  storage,
  dbNotConfiguredError,
  DB_IS_PLACEHOLDER,
  dbConfigured: !DB_IS_PLACEHOLDER,
};