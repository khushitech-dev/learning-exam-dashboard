'use strict';
/**
 * Shared endpoint helpers: exam_json envelope, CORS, CSRF (HMAC-signed tokens),
 * body parsing. Mirrors exam/api/config.php.
 */
const crypto = require('crypto');
const { DomainException } = require('../ai');

const SECRET = process.env.EXAM_CSRF_SECRET || 'dev-insecure-secret-change-me';

// ---------------- response envelope ----------------
function examJson(res, success, data = null, error = null, status = 200) {
  const payload = { success, data, error };
  return res.status(status).json(payload);
}
function ok(res, data) { return examJson(res, true, data, null, 200); }
function fail(res, code, message) { return examJson(res, false, null, { code, message }, code === 0 ? 500 : code); }

// ---------------- CORS ----------------
function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}

// ---------------- CSRF (stateless HMAC) ----------------
function signToken(ts) {
  const payload = 'v1.' + ts;
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return sig + '.' + payload;
}
function makeCsrfToken() {
  return signToken(String(Date.now()));
}
function verifyCsrf(req) {
  const provided = req.headers['x-csrf-token'];
  if (!provided || typeof provided !== 'string') {
    throw new DomainException('Invalid CSRF token.', 403);
  }
  const parts = provided.split('.');
  if (parts.length !== 3) throw new DomainException('Invalid CSRF token.', 403);
  const [sig, ver, ts] = parts;
  if (ver !== 'v1') throw new DomainException('Invalid CSRF token.', 403);
  const expected = crypto.createHmac('sha256', SECRET).update('v1.' + ts).digest('base64url');
  // Node crypto timingSafeEqual requires equal-length buffers
  const a = Buffer.from(String(expected));
  const b = Buffer.from(String(sig));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new DomainException('Invalid CSRF token.', 403);
  }
  const age = Date.now() - Number(ts);
  if (Number.isNaN(age) || age < 0 || age > 24 * 60 * 60 * 1000) {
    throw new DomainException('CSRF token expired. Reload the page.', 403);
  }
  return true;
}

// Normalise an arbitrary status/code value to a safe HTTP status code.
// Ensures that no upstream infrastructure code (e.g. 440 from IIS session
// timeout, or a raw pg error code) is ever forwarded to the client.
// Only the subset of standard 4xx/5xx codes that we actually use are
// allowed through; everything else collapses to 500.
const SAFE_HTTP_CODES = new Set([400, 401, 403, 404, 405, 409, 413, 422, 429, 500, 502, 503, 504]);
function safeHttpCode(raw) {
  const n = typeof raw === 'number' ? raw : parseInt(raw, 10);
  if (SAFE_HTTP_CODES.has(n)) return n;
  // Non-standard codes injected by an intermediate proxy / IIS / captive
  // portal (440 "Login Time-out", 419, 520-527 CDN/proxy variants). These
  // never originate from this app or Supabase, so map them to 502 Bad Gateway
  // (an upstream/network layer refused the request) instead of a bare 500,
  // and never forward the raw non-standard number to the browser.
  if ([440, 419, 520, 521, 522, 523, 524, 525, 526, 527].indexOf(n) !== -1) return 502;
  // Map common pg error-code strings to HTTP equivalents
  if (raw === 'ENOTFOUND' || raw === 'ECONNREFUSED' || raw === 'ECONNRESET') return 503;
  return 500;
}

// Network/host failures that pg throws when the database is unreachable. The
// raw text ("getaddrinfo ENOTFOUND host") leaks the internal hostname and means
// nothing to a user, so it is replaced with one actionable sentence.
const NETWORK_ERR_RE = /getaddrinfo|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|timeout expired|Connection terminated|connection timeout/i;
const FRIENDLY_DB_UNREACHABLE =
  'Cannot reach the study database right now. Check DATABASE_URL in the .env file and your ' +
  'internet connection, then click Retry.';

function sanitizeMessage(message) {
  const msg = String(message == null ? '' : message);
  if (NETWORK_ERR_RE.test(msg)) return FRIENDLY_DB_UNREACHABLE;
  // Never echo a connection string / password back to the client.
  return msg.replace(/(postgres(?:ql)?:\/\/)[^\s'"]+/gi, '$1***').replace(/(password=)[^\s&'"]+/gi, '$1***');
}

// ---------------- error mapper ----------------
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof DomainException) {
    const code = safeHttpCode(err.status);
    return fail(res, code, sanitizeMessage(err.message));
  }
  console.error('[ExamDashboard] Unhandled error:', err);
  // err.code from pg/node is usually a string; err.status from http-errors is a number.
  const raw = typeof err.status === 'number' ? err.status : err.code;
  const code = safeHttpCode(raw);
  return fail(res, code, sanitizeMessage(err.message) || 'Internal server error.');
}

// Async wrapper
function wrap(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { examJson, ok, fail, corsMiddleware, makeCsrfToken, verifyCsrf, errorHandler, wrap };