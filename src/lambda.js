'use strict';
/**
 * Shared Netlify Function plumbing.
 *
 * Why one small function per endpoint instead of a single catch-all:
 *
 *   1. netlify-cli 27 only scans the TOP level of netlify/functions/ — a
 *      function in a subdirectory is silently never bundled.
 *   2. Netlify's deploy API rejects catch-all names: "[...path].js" fails with
 *      "Incorrect function names. Name should consist of only alphanumeric
 *      characters, hyphen & underscores".
 *
 * Both rules together make a single /api/* catch-all impossible here, so each
 * endpoint gets its own valid-named function in netlify/functions/ and
 * netlify.toml maps /api/<name>.php -> /.netlify/functions/<name>. A Netlify
 * rewrite does not preserve the original path, so each wrapper restores its own
 * mount path before handing the event to Express.
 *
 * This module lives in src/ rather than netlify/functions/ because every file in
 * the functions directory is treated as a function to deploy, and this one
 * exports no handler.
 */
const serverless = require('serverless-http');
const app = require('./server');
const db = require('./db');

const wrapped = serverless(app);

/** Endpoints that need a database. Mirrors the guard in the old catch-all. */
const NEEDS_DB = [
  'subjects', 'chapters', 'summaries', 'questions', 'settings',
  'results', 'search', 'final_summaries', 'tests', 'upload', 'pdf'
];

function jsonError(status, message) {
  return {
    statusCode: status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ success: false, data: null, error: { code: status, message } })
  };
}

/**
 * Build the handler for one endpoint.
 * @param {string} name  the .php endpoint name, e.g. 'notes' for /api/notes.php
 */
function makeHandler(name) {
  return async (event, context) => {
    const mount = '/api/' + name + '.php';

    if (NEEDS_DB.indexOf(name) !== -1 && db.DB_IS_PLACEHOLDER) {
      return jsonError(503, 'Server is not configured: set DATABASE_URL (and the SUPABASE_* values) in the Netlify environment variables to your real Supabase project.');
    }

    /* serverless-http dispatches on event.path, so restore the mount path the
       rewrite stripped off. */
    event.path = mount;
    if (event.rawUrl) event.rawUrl = mount;

    try {
      return await wrapped(event, context);
    } catch (err) {
      console.error('[api:' + name + '] failed:', err);
      return jsonError(500, err && err.message ? err.message : 'Internal server error.');
    }
  };
}

module.exports = { makeHandler };
