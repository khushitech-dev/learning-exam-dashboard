'use strict';
/**
 * Builds the Netlify publish directory into ./public
 *
 *   public/index.html  +  public/assets/**   -> the learning dashboard (static, localStorage)
 *   public/exam/**                           -> the exam/PDF app (frontend + uploads)
 *
 * The API is not published; Netlify Functions serve it from /api/*.
 * Keeping a generated `public/` (instead of publishing the repo root) means
 * src/, supabase/, scripts/ and .env files never get uploaded.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public');

/**
 * Never publish. exam/uploads holds a local copy of the study PDFs used only
 * as a dev fallback — production serves them from Supabase Storage through
 * api/pdf.php, so publishing them would only expose them publicly for nothing.
 */
const EXCLUDE = new Set([path.join('exam', 'uploads')]);

/** [source, destination relative to public/] */
const ENTRIES = [
  ['index.html', 'index.html'],
  ['assets', 'assets'],
  ['exam', 'exam']
];

function isExcluded(abs) {
  const rel = path.relative(ROOT, abs);
  return [...EXCLUDE].some(ex => rel === ex || rel.startsWith(ex + path.sep));
}

function copyInto(src, dest) {
  if (isExcluded(src)) return 0;
  const s = fs.statSync(src);
  if (s.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    let files = 0;
    for (const entry of fs.readdirSync(src)) {
      files += copyInto(path.join(src, entry), path.join(dest, entry));
    }
    return files;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return 1;
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(p);
    }
  })(dir);
  return out;
}

function human(bytes) {
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0, n = bytes;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return n.toFixed(n < 10 && i > 0 ? 1 : 0) + ' ' + u[i];
}

function dirSize(dir) {
  let total = 0;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) total += fs.statSync(p).size;
    }
  })(dir);
  return total;
}

function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  for (const [from, to] of ENTRIES) {
    const src = path.join(ROOT, from);
    if (!fs.existsSync(src)) {
      console.error('[build-site] missing required path: ' + from);
      process.exit(1);
    }
    const n = copyInto(src, path.join(OUT, to));
    console.log('[build-site] ' + from + ' -> public/' + to + ' (' + n + ' files)');
  }

  // Sanity checks: fail the build rather than shipping a broken site.
  const required = [
    'index.html',
    path.join('assets', 'js', 'app.js'),
    path.join('assets', 'js', 'schedule.js'),
    path.join('assets', 'css', 'style.css'),
    // platform.css is the design layer; without it the new shell ships unstyled.
    path.join('assets', 'css', 'platform.css'),
    // PDF export is a hard dependency; shipping without it gives a dead button.
    path.join('assets', 'lib', 'jspdf.umd.min.js'),
    path.join('exam', 'index.html')
  ];
  const missing = required.filter(f => !fs.existsSync(path.join(OUT, f)));
  if (missing.length) {
    console.error('[build-site] build incomplete, missing:\n  - ' + missing.join('\n  - '));
    process.exit(1);
  }

  // Notes are keyed by topic title, so a typo in notes-library.js silently hides
  // a topic's notes forever. Load the library for real instead of guessing with
  // a regex, then report what has no notes.
  const dataSrc = fs.readFileSync(path.join(OUT, 'assets', 'js', 'data.js'), 'utf8');

  // Notes are split into notes-library.js plus one file per course under
  // assets/js/notes/, so run all of them in one sandbox to get the whole library.
  const noteFiles = [path.join(OUT, 'assets', 'js', 'notes-library.js')]
    .concat(listFiles(path.join(OUT, 'assets', 'js', 'notes'))
      .filter(f => f.endsWith('.js'))
      .sort());
  const noteSrc = noteFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n');

  // A note file that is not referenced by a <script> tag silently does nothing
  // in the browser while still counting toward coverage above. Catch that here
  // rather than discovering it as empty pages on a deployed draft.
  const indexHtml = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  const perCourse = listFiles(path.join(OUT, 'assets', 'js', 'notes'))
    .filter(f => f.endsWith('.js'))
    .map(f => 'assets/js/notes/' + path.basename(f));
  const unlinked = perCourse.filter(f => indexHtml.indexOf(f) === -1);
  if (unlinked.length) {
    console.error('[build-site] note files not loaded by index.html:\n  - ' + unlinked.join('\n  - '));
    process.exit(1);
  }

  const topicTitles = [];
  const blockRe = /mkTopics\(\s*'([\w-]+)'\s*,\s*\[([\s\S]*?)\]\s*\)/g;
  let bm;
  while ((bm = blockRe.exec(dataSrc)) !== null) {
    const course = bm[1];
    const titleRe = /\[\s*'((?:[^'\\]|\\.)*)'\s*,\s*IMPORTANCE\./g;
    let tm;
    while ((tm = titleRe.exec(bm[2])) !== null) topicTitles.push({ course: course, title: tm[1] });
  }

  let library = {};
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(noteSrc, sandbox, { filename: 'notes-library.js' });
    library = sandbox.window.LD_NOTES || {};
  } catch (e) {
    console.error('[build-site] notes-library.js did not load: ' + e.message);
    process.exit(1);
  }

  if (topicTitles.length === 0) {
    console.error('[build-site] could not read any topics out of data.js - notes check skipped');
  } else {
    const byCourse = {};
    topicTitles.forEach(t => {
      const book = library[t.course];
      if (!book || !book[t.title]) {
        (byCourse[t.course] = byCourse[t.course] || []).push(t.title);
      }
    });
    const without = Object.keys(byCourse).reduce((n, c) => n + byCourse[c].length, 0);
    const covered = {};
    Object.keys(library).forEach(k => { if (!/Course$/.test(k)) covered[k] = true; });

    console.log('[build-site] topics: ' + topicTitles.length
      + ' | with notes: ' + (topicTitles.length - without)
      + ' | without notes: ' + without
      + ' | courses with notes: ' + Object.keys(covered).length);

    Object.keys(byCourse).forEach(c => {
      console.warn('[build-site]   ' + c + ' (' + byCourse[c].length + ' missing): ' + byCourse[c].join(', '));
    });
  }
  const dashboard = path.join(OUT, 'assets');
  const examDir = path.join(OUT, 'exam');
  console.log('[build-site] dashboard assets: ' + human(dirSize(dashboard)));
  console.log('[build-site] exam app:        ' + human(dirSize(examDir)));
  console.log('[build-site] total:           ' + human(dirSize(OUT)));
  console.log('[build-site] excluded (private): ' + [...EXCLUDE].join(', '));
  console.log('[build-site] done -> ' + path.relative(ROOT, OUT));
}

main();
