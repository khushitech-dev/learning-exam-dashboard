'use strict';
/**
 * Exam Study Dashboard — Node.js server.
 * Serves the Express API at /api/<name>.php (same URLs as the original PHP app)
 * and the static frontend (../exam by default, index.html).
 */
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const { corsMiddleware, errorHandler } = require('./endpoints/common');

const db = require('./db');

const app = express();

const PORT = parseInt(process.env.PORT || '4000', 10);

// ---------------------------------------------------------------------------
// DATABASE_URL health-check — give a clear error early rather than letting
// every endpoint fail with a cryptic "ENOTFOUND host" message. The detection
// lives in db.js so the server and the Netlify functions agree on what counts
// as "still the placeholder".
// ---------------------------------------------------------------------------
const DB_IS_PLACEHOLDER = db.DB_IS_PLACEHOLDER;

function dbNotConfiguredError(req, res) {
  res.status(503).json({
    success: false,
    data: null,
    error: {
      code: 503,
      message:
        'Database not configured. Open the .env file and replace DATABASE_URL with your ' +
        'Supabase connection string (Project Settings → Database → Connection string). ' +
        'Then restart the server with: npm run dev'
    }
  });
}

// ---------------------------------------------------------------------------
// API — same routes as the PHP endpoints (frontend calls api/<name>.php)
// ---------------------------------------------------------------------------
app.use('/api', corsMiddleware);
app.use('/api', express.json({ limit: '2mb' }));

// Block all DB-dependent endpoints immediately with a clear message when the
// connection string is still the placeholder value from .env.example.
// csrf.php does NOT need the DB, so it is intentionally excluded.
if (DB_IS_PLACEHOLDER) {
  const DB_ENDPOINTS = [
    'upload', 'tests', 'subjects', 'chapters', 'summaries', 'questions',
    'settings', 'results', 'search', 'final_summaries', 'pdf'
  ];
  DB_ENDPOINTS.forEach(name => {
    app.use('/api/' + name + '.php', (req, res) => dbNotConfiguredError(req, res));
  });
}

app.use('/api/csrf.php', require('./endpoints/csrf'));
app.use('/api/upload.php', require('./endpoints/upload'));
app.use('/api/tests.php', require('./endpoints/tests'));
app.use('/api/subjects.php', require('./endpoints/subjects'));
app.use('/api/chapters.php', require('./endpoints/chapters'));
app.use('/api/summaries.php', require('./endpoints/summaries'));
app.use('/api/questions.php', require('./endpoints/questions'));
app.use('/api/settings.php', require('./endpoints/settings'));
app.use('/api/results.php', require('./endpoints/results'));
app.use('/api/search.php', require('./endpoints/search'));
app.use('/api/final_summaries.php', require('./endpoints/final_summaries'));
app.use('/api/pdf.php', require('./endpoints/pdf'));

// Never serve PHP sources as static files.
app.use((req, res, next) => {
  if (/\.php(?:\?|$)/i.test(req.path)) return res.status(404).end('Not found.');
  next();
});

// ---------------------------------------------------------------------------
// Static frontend (index.html preferred over index.php)
// ---------------------------------------------------------------------------
// Default to <project>/exam (src/../exam). The previous fallback pointed one
// directory too high (../../exam = the parent of the project), so a missing
// STATIC_DIR served an empty folder and the page looked blank.
const staticDir = path.resolve(process.cwd(), process.env.STATIC_DIR || '');
const defaultStaticDir = path.resolve(__dirname, '..', 'exam');
const resolvedStaticDir = process.env.STATIC_DIR ? staticDir : defaultStaticDir;

// The exam app is a separate frontend, mounted at /exam/ just like the
// Netlify build (public/exam). STATIC_DIR=exam keeps the old "exam at root"
// local-dev behaviour, while /exam/ stays available for the shared URL.
const nestedExamDir = path.join(resolvedStaticDir, 'exam');
const examDir = fs.existsSync(nestedExamDir) ? nestedExamDir : defaultStaticDir;
app.use((req, res, next) => {
  if (req.path === '/exam-study' || req.path === '/exam-study/' || req.path === '/exam') {
    return res.redirect(301, '/exam/');
  }
  next();
});
app.use('/exam', express.static(examDir, { index: 'index.html' }));

app.use('/', express.static(resolvedStaticDir, { index: 'index.html' }));

// Explicitly serve index.html at the root when no index.html file listing is requested.
app.get('/', (req, res) => {
  const idx = path.join(resolvedStaticDir, 'index.html');
  if (fs.existsSync(idx)) return res.sendFile(idx);
  res.status(404).send('Frontend not found. Set STATIC_DIR to the exam frontend folder.');
});

// Health check (Render requires a listening HTTP port).
app.get('/healthz', (req, res) => res.json({ ok: true }));

app.use((req, res) => res.status(404).json({ success: false, data: null, error: { code: 404, message: 'Not found.' } }));

app.use(errorHandler);

// Export the Express app so it can be embedded in a serverless function
// (Netlify). Only bind a port when this file is run directly.
module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('[ExamDashboard] listening on http://localhost:' + PORT);
    console.log('[ExamDashboard] static frontend: ' + resolvedStaticDir);
  });
}