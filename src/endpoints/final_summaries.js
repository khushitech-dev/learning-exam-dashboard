'use strict';
/**
 * Final subject summary endpoint (port of exam/api/final_summaries.php).
 */
const express = require('express');
const db = require('../db');
const { ok, fail, verifyCsrf, wrap } = require('./common');
const { aiOpenai } = require('../ai');
const { systemPrompt } = require('../prompts');
const { wordCount, isSentinel, aiToString } = require('../text');
const { jsonDecode } = require('../util');

const router = express.Router();

// ---------------------------------------------------------------------------
// Input budget.
//
// The old version concatenated every chapter and then cut the result at 48000
// chars, so a subject with many chapters lost every unit after the cut point
// and the "unit by unit" summary the prompt asks for was impossible. Here each
// chapter gets its own share of the budget instead, so a late unit is trimmed
// rather than deleted.
// ---------------------------------------------------------------------------
const TOTAL_BUDGET = 60000;
const PER_CHAPTER_MIN = 1500;
const PER_CHAPTER_MAX = 9000;
const SENTINEL_TEXT = 'Information not clearly available in the uploaded PDF.';

function clampChars(s, max) {
  const t = String(s || '').replace(/\r\n/g, '\n').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('\n\n'), cut.lastIndexOf('. '));
  return (lastStop > max * 0.5 ? cut.slice(0, lastStop) : cut).trim() + '\n[...trimmed]';
}

/** A titled block, skipped when the value is empty. */
function block(label, value, max) {
  const body = value ? clampChars(value, max) : '';
  return body ? label + ':\n' + body + '\n\n' : '';
}

/** Key terms / exam-important arrive as JSON arrays of strings or objects. */
function flattenJson(raw) {
  const v = jsonDecode(String(raw || 'null'), null);
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) {
    return v
      .map((item) => (typeof item === 'string' ? item : aiToString(item)))
      .filter(Boolean)
      .map((t) => '- ' + t.replace(/\s*\n\s*/g, ' '))
      .join('\n');
  }
  return aiToString(v);
}

function unitLabel(c) {
  const parts = [];
  if (c.org_label) parts.push(c.org_label);
  else if (c.unit_no) parts.push('Unit ' + c.unit_no);
  return parts.join(' — ');
}

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------
router.get('/', wrap(async (req, res) => {
  const subjectId = parseInt(req.query.subject_id || '0', 10);
  if (subjectId <= 0) return fail(res, 400, 'subject_id is required.');

  const rows = await db.query(`
    SELECT fs.content, fs.word_count, fs.generated_at,
           s.name AS subject_name,
           (SELECT COUNT(*)::int FROM chapters c WHERE c.subject_id = s.id) AS total_chapters,
           (SELECT COUNT(*)::int FROM chapters c WHERE c.subject_id = s.id AND c.status = 'completed') AS completed_chapters,
           COALESCE(sp.avg_score,0) AS avg_score
    FROM final_summaries fs
    JOIN subjects s ON s.id = fs.subject_id
    LEFT JOIN subject_progress sp ON sp.subject_id = s.id
    WHERE fs.subject_id = $1`, [subjectId]);

  if (rows[0]) return ok(res, { generated: true, summary: rows[0] });
  ok(res, { generated: false });
}));

// ---------------------------------------------------------------------------
// POST
// ---------------------------------------------------------------------------
router.post('/', wrap(async (req, res) => {
  verifyCsrf(req);
  const body = req.body || {};
  const subjectId = parseInt(body.subject_id || '0', 10);
  if (subjectId <= 0) return fail(res, 400, 'subject_id is required.');

  const subj = await db.query('SELECT name FROM subjects WHERE id = $1', [subjectId]);
  if (!subj[0]) return fail(res, 404, 'Subject not found.');
  const subjectName = String(subj[0].name);

  // Any chapter that has usable content counts, not just summary_ready ones —
  // otherwise a single unflagged chapter silently vanishes from the summary.
  const chapters = await db.query(`
    SELECT c.title, c.order_index, c.org_label, c.unit_no,
           cc.easy_explanation, cc.theory_json, cc.revision_notes,
           cc.definitions_json, cc.important_points_json, cc.key_terms_json,
           cc.exam_important_json, cc.examples_json, cc.differences_json,
           cc.memory_tricks_json, cc.summary_ready, cc.content_ready
    FROM chapters c
    JOIN chapter_content cc ON cc.chapter_id = c.id
    WHERE c.subject_id = $1
      AND (cc.summary_ready = 1 OR cc.content_ready = 1
           OR (cc.easy_explanation IS NOT NULL AND cc.easy_explanation <> ''))
    ORDER BY c.order_index ASC`, [subjectId]);

  if (chapters.length === 0) {
    return ok(res, { generated: false, message: 'No chapter summaries generated yet. Generate chapter content first.' });
  }

  const totalChapters = await db.query(
    'SELECT COUNT(*)::int AS n FROM chapters WHERE subject_id = $1', [subjectId]);
  const totalCount = totalChapters[0] ? totalChapters[0].n : chapters.length;

  const statsRow = await db.query(`
    SELECT sp.completed_chapters, sp.overall_progress, sp.avg_score, s.total_chapters
    FROM subjects s LEFT JOIN subject_progress sp ON sp.subject_id = s.id WHERE s.id = $1`, [subjectId]);
  const stats = statsRow[0] || { completed_chapters: 0, overall_progress: 0, avg_score: 0, total_chapters: 0 };

  const weakRows = await db.query(`
    SELECT wt.topic_name, wt.status, c.title AS chapter_title
    FROM weak_topics wt JOIN chapters c ON c.id = wt.chapter_id
    WHERE wt.subject_id = $1 AND wt.status IN ('open','revising','retested_now')
    ORDER BY c.order_index ASC`, [subjectId]);

  const historyRows = await db.query(`
    SELECT score, total_questions, percentage, passed, test_type, timestamp
    FROM test_attempts WHERE subject_id = $1 ORDER BY timestamp DESC LIMIT 12`, [subjectId]);

  // ---- per-chapter budget so no unit is silently dropped -------------------
  const share = Math.max(PER_CHAPTER_MIN, Math.min(PER_CHAPTER_MAX, Math.floor(TOTAL_BUDGET / chapters.length)));

  let input = '';
  const unitList = [];
  chapters.forEach((c, i) => {
    const label = unitLabel(c);
    const head = '## ' + (i + 1) + '. ' + c.title + (label ? ' (' + label + ')' : '');
    unitList.push((i + 1) + '. ' + c.title + (label ? ' (' + label + ')' : ''));

    let body = '';
    body += block('Easy explanation', c.easy_explanation, Math.floor(share * 0.35));
    body += block('Key definitions', flattenJson(c.definitions_json), Math.floor(share * 0.15));
    body += block('Important points', flattenJson(c.important_points_json), Math.floor(share * 0.15));
    body += block('Key terms', flattenJson(c.key_terms_json), Math.floor(share * 0.08));
    body += block('Exam-important items', flattenJson(c.exam_important_json), Math.floor(share * 0.12));
    body += block('Detailed theory', c.theory_json, Math.floor(share * 0.20));
    body += block('Differences / comparisons', flattenJson(c.differences_json), Math.floor(share * 0.06));
    body += block('Memory tricks', flattenJson(c.memory_tricks_json), Math.floor(share * 0.05));
    body += block('Quick revision notes', c.revision_notes, Math.floor(share * 0.12));
    if (c.examples_json) body += block('Worked examples', flattenJson(c.examples_json), Math.floor(share * 0.08));

    if (body.trim() === '') body = SENTINEL_TEXT + '\n\n';
    input += head + '\n\n' + body + '\n\n';
  });

  input += '=== SUBJECT PERFORMANCE DATA ===\n';
  input += 'Units completed: ' + stats.completed_chapters + '/' + stats.total_chapters +
    ', overall progress ' + stats.overall_progress + '%, average test score ' + stats.avg_score + '%\n';
  if (weakRows.length) {
    input += 'Weak topics needing revision: ' + weakRows.map((w) => w.topic_name + ' (' + w.chapter_title + ') [' + w.status + ']').join(', ') + '\n';
  }
  if (historyRows.length) {
    const ts = historyRows.map((h) => {
      const t = String(h.test_type || '').toUpperCase();
      return h.percentage + '% ' + (h.passed ? 'PASS' : 'FAIL') + ' (' + h.score + '/' + h.total_questions + ') [' + t + '] ' + h.timestamp;
    });
    input += 'Test history (latest first): ' + ts.join(' | ') + '\n';
  }

  const FORMAT = [
    'FORMATTING RULES (follow exactly):',
    '- Use markdown. "## " for the 10 main sections, "### " for topic/tag names within sections.',
    '- Use "- " bullet lists and "1. " numbered lists; **bold** key terms.',
    '- Wrap every code example in a fenced ``` code block with the language name (e.g. ```html, ```css, ```js).',
    '- Start every section with its heading, then the content directly. No preamble or meta-commentary.',
    '- Cover EVERY unit listed above, in the given order. Never merge or skip a unit.',
    '- If a unit is marked "Information not clearly available in the uploaded PDF.",',
    '  say so under its heading and move on.',
    '- Where a unit describes a sequence, cycle, hierarchy or layered flow, add a',
    '  Mermaid diagram in a ```mermaid fenced block right after that unit heading.',
    '- Language: plain, easy English (10th-grade level). Use short sentences.',
    '  Use everyday examples and short sentences throughout.',
    '- 3000-4500 words total.'
  ].join('\n');

  const SECTIONS = [
    '1) Complete syllabus overview — what each unit covers in 3-5 plain sentences.',
    '2) Unit-wise DETAILED notes — for EACH unit write:',
    '   a) Simple Definition: short point-wise easy style — "- **Simple meaning:** ...", "- **What it is / does:** ...", "- **Example:** ...", "- **Remember:** ...". Add a small Mermaid diagram when the idea has a visible shape.',
    '   b) Why We Use It: purpose and real-world applications (3-5 bullet points).',
    '   c) Important Terms / Tags / Keywords: list each one, define it in one clear sentence.',
    '   d) Types / Components / Syntax (where applicable): list with syntax in code blocks.',
    '   e) Code Example (for technical/programming units): a working example with every line explained.',
    '   f) Output / Expected Result: what the example produces (describe or show).',
    '   g) Step-by-Step Explanation: break down the example line by line.',
    '   h) Common Mistakes: 2-4 beginner mistakes and how to avoid them.',
    '3) The 20 most important definitions — term in bold, then short point-wise easy notes: Simple meaning / What it is / Example / Remember, plus a small Mermaid diagram where the idea has a visible shape.',
    '4) Important Questions and Answers — 10 exam-style Q&A pairs:',
    '   mix short-answer (3-5 lines) and descriptive (6-10 lines). Include "difference between X and Y" questions.',
    '5) The 15 most-asked exam topics — each with why it matters and a one-line memory tip.',
    '6) Quick Revision Notes — one detailed bullet per major concept, covering the whole subject.',
    '   Student should be able to revise everything from this section alone.',
    '7) Weak topics still open — specific revision advice for each weak topic.',
    '8) Test performance summary — average score, recent history, honest readiness verdict.',
    '9) Emergency 10-minute revision list — 25-30 must-know items (definitions, formulas, tag names, concepts).',
    '10) Practice Questions — 10 exercises for the student to attempt (mix MCQ, fill-in-the-blank, short-answer, code-writing).'
  ].join('\n');

  const userMsg =
    'Subject: ' + subjectName + '\n\n' +
    'UNITS IN THE SOURCE MATERIAL (cover ALL of them, in this order):\n' + unitList.join('\n') + '\n\n' +
    'Write COMPREHENSIVE, BEGINNER-FRIENDLY exam-revision notes with these sections:\n' +
    SECTIONS + '\n\n' + FORMAT + '\n\n' +
    'IMPORTANT TEACHING RULES:\n' +
    '- Explain every concept as if the student is a complete beginner.\n' +
    '- Use simple English only. Where helpful, add a short plain-English clarification in brackets.\n' +
    '- For programming subjects: always include syntax, a working code example, and line-by-line explanation.\n' +
    '- For theory subjects: include definitions, types, real-world examples, and diagrams.\n' +
    '- Never skip a concept with a one-liner. Every term needs a proper explanation.\n' +
    '- Base everything ONLY on the provided content. Never invent facts.\n' +
    '  If something is missing write: "' + SENTINEL_TEXT + '"\n\n' +
    'Return ONLY JSON: {"final_summary":"detailed markdown text with clear section headings and sub-headings"}\n\n' +
    '<<<PDF_TEXT>>>\n' + input + '\n<<<END_PDF>>>';

  const parsed = await aiOpenai(db, [
    { role: 'system', content: systemPrompt() },
    { role: 'user', content: userMsg },
  ], '', 20000);

  let content = String((parsed && parsed.final_summary) || '');
  let canGenerate = true;

  if (content.trim() === '' || isSentinel(parsed)) {
    canGenerate = false;
    content = SENTINEL_TEXT;
  }

  const words = wordCount(content);
  // A stub answer means the model bailed early; tell the caller instead of
  // storing a "final summary" that is one paragraph of nothing.
  if (canGenerate && words < 600) {
    canGenerate = false;
  }

  if (canGenerate) {
    await db.query(`
      INSERT INTO final_summaries (subject_id, content, word_count)
      VALUES ($1, $2, $3)
      ON CONFLICT (subject_id) DO UPDATE SET content = EXCLUDED.content, word_count = EXCLUDED.word_count, generated_at = NOW()`,
      [subjectId, content, words]);
  }

  ok(res, {
    generated: canGenerate,
    content: canGenerate ? undefined : content,
    word_count: words,
    chapters_used: chapters.length,
    chapters_total: totalCount,
    chapters_missing: Math.max(0, totalCount - chapters.length),
  });
}));

router.all('/', (req, res) => fail(res, 405, 'Method not allowed.'));

module.exports = router;
