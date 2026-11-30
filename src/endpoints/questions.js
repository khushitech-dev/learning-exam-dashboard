'use strict';
/**
 * Questions endpoint (port of exam/api/questions.php).
 */
const express = require('express');
const multer = require('multer');
const db = require('../db');
const { ok, fail, verifyCsrf, wrap } = require('./common');
const { jsonDecode } = require('../util');
const { aiOpenai } = require('../ai');
const { generateQuestionBatch } = require('../ai-generate');
const { extractPdf } = require('../extract');
const {
  systemPrompt, topicSystemPrompt, importantQuestionsSystemPrompt, importantQuestionsUserPrompt,
} = require('../prompts');
const { collectChapterText } = require('../text');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const IMPORTANT_CHAPTER_LABEL = 'uploaded_important_questions';

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------
router.get('/', wrap(async (req, res) => {
  let chapterId = parseInt(req.query.chapter_id || '0', 10);
  const mode = req.query.mode || 'study';
  if (chapterId <= 0 && mode !== 'important') return fail(res, 400, 'chapter_id is required.');

  if (mode === 'important') {
    const subjectId = parseInt(req.query.subject_id || '0', 10);
    if (chapterId <= 0 && subjectId > 0) {
      const chapters = await db.query(
        'SELECT id FROM chapters WHERE subject_id = $1 AND org_label = $2 ORDER BY id LIMIT 1',
        [subjectId, IMPORTANT_CHAPTER_LABEL]
      );
      chapterId = chapters[0] ? Number(chapters[0].id) : 0;
    }
    if (chapterId <= 0) return fail(res, 404, 'No important-question chapter found for this subject.');
    const rows = await db.query(
      'SELECT q.id, q.question_text, q.question_type, q.correct_answer, q.explanation, q.topic, q.source_text FROM questions q WHERE q.chapter_id = $1 ORDER BY q.id ASC',
      [chapterId]
    );
    return ok(res, rows);
  }

  if (mode === 'study') {
    const types = String(req.query.types || '');
    let sql = 'SELECT q.id, q.question_text, q.question_type, q.options_json, q.correct_answer, q.explanation, q.topic FROM questions q WHERE q.chapter_id = $1';
    const params = [chapterId];
    if (types !== '' && types !== 'all') {
      const typeArr = types.split(',').map((t) => String(t).trim()).filter((t) => t !== '');
      if (typeArr.length) {
        sql += ' AND q.question_type = ANY($' + (params.length + 1) + ')';
        params.push(typeArr);
      }
    }
    sql += ' ORDER BY q.id ASC';
    const rows = await db.query(sql, params);
    const questions = rows.map((q) => {
      const options = jsonDecode(q.options_json || '[]', []) || [];
      const c = { ...q, options };
      delete c.options_json;
      return c;
    });
    return ok(res, questions);
  }

  if (mode === 'test') {
    const type = String(req.query.type || 'mcq');
    const count = Math.min(50, Math.max(1, parseInt(req.query.count || '10', 10)));
    let sql = 'SELECT q.id, q.question_text, q.question_type, q.options_json, q.correct_answer, q.topic FROM questions q WHERE q.chapter_id = $1';
    const params = [chapterId];
    if (type !== 'all') {
      sql += ' AND q.question_type = $2';
      params.push(type);
    }
    sql += ' ORDER BY RANDOM() LIMIT ' + count;
    const rows = await db.query(sql, params);

    const clean = rows.map((q) => {
      let options = jsonDecode(q.options_json || '[]', []) || [];
      if (q.question_type === 'mcq' && options.length > 0) options = shuffle(options);
      return {
        id: Number(q.id),
        question_text: q.question_text,
        question_type: q.question_type,
        options,
        topic: q.topic,
        // correct_answer intentionally NOT included
      };
    });
    return ok(res, clean);
  }

  return fail(res, 400, 'Invalid mode.');
}));

// ---------------------------------------------------------------------------
// POST — upload important questions (multipart) or generate questions via AI
// ---------------------------------------------------------------------------
router.post('/', (req, res, next) => {
  const contentType = String(req.headers['content-type'] || '');
  if (/multipart\/form-data/i.test(contentType)) return upload.single('pdf')(req, res, next);
  next();
}, wrap(async (req, res) => {
  verifyCsrf(req);
  const body = req.body || {};
  if (String(body.action || '') === 'upload_important') {
    return handleImportantUpload(req, res);
  }

  const chapterId = parseInt(body.chapter_id || '0', 10);
  const force = !!body.force;
  let types = Array.isArray(body.types) ? body.types : ['mcq'];
  let countPerType = parseInt(body.count_per_type || '5', 10);

  if (chapterId <= 0) return fail(res, 400, 'chapter_id is required.');
  if (!Array.isArray(types)) types = ['mcq'];
  countPerType = Math.min(15, Math.max(2, countPerType));

  if (!force) {
    const cnt = await db.query('SELECT COUNT(*)::int AS c FROM questions WHERE chapter_id = $1', [chapterId]);
    const existing = cnt[0].c;
    if (existing >= 10) {
      return ok(res, { generated: 0, existing, message: 'Questions already generated.' });
    }
  } else {
    await db.query('DELETE FROM questions WHERE chapter_id = $1', [chapterId]);
  }

  const chRows = await db.query('SELECT c.title, c.subject_id, c.unit_type, c.unit_no, c.content_level, c.start_page, c.end_page, c.topics_json FROM chapters c WHERE c.id = $1', [chapterId]);
  const chapterData = chRows[0];
  if (!chapterData) return fail(res, 404, 'Chapter not found.');

  const subj = await db.query('SELECT name FROM subjects WHERE id = $1', [chapterData.subject_id]);
  const subjectName = subj[0] ? String(subj[0].name) : '';

  const syllabusOnly = chapterData.content_level === 'syllabus';
  let system, instruction;

  if (syllabusOnly) {
    const topics = jsonDecode(chapterData.topics_json || '[]', []) || [];
    if (!topics.length) return fail(res, 400, 'No topics detected for this chapter.');
    system = topicSystemPrompt();
    const topicListStr = '- ' + topics.slice(0, 40).join('\n- ');
    instruction = 'Subject: ' + subjectName + '\nChapter/Unit: ' + chapterData.title +
      '\n\nGenerate study challenges for the syllabus topics below. Create exactly ' + countPerType +
      ' questions per requested type. Every question must test one of the topics, and be answerable from a correct explanation of that topic (this is AI-generated, syllabus-topic-based study material).\n\nSyllabus topics:\n' + topicListStr;
  } else {
    const rawText = await collectChapterText(db, chapterData);
    if (String(rawText || '').length < 30) {
      return fail(res, 400, 'No readable PDF text available. Information not clearly available in the uploaded PDF.');
    }
    system = systemPrompt();
    instruction = 'Chapter: ' + chapterData.title + '\nSubject: ' + subjectName;
  }

  let inserted = 0;
  for (const type of types) {
    if (typeof type !== 'string') continue;
    inserted += await generateQuestionBatch(db, chapterId, type, countPerType, instruction, system);
  }

  ok(res, { generated: inserted });
}));

router.all('/', (req, res) => fail(res, 405, 'Method not allowed.'));

// ---------------------------------------------------------------------------
// Important-questions PDF → extracted questions → AI-generated model answers
// ---------------------------------------------------------------------------
function parseImportantQuestions(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s !== '');
  const skipRe = /^(?:--- Page \d+ ---|Page \d+(?:\s+of\s+\d+)?|Important Questions?|Section [A-D]|Answers?|Solutions?|Marks?:|Time:?)/i;
  const startRe = /^(?:q(?:uestion)?\.?\s*(?:no\.?\s*)?\d{1,3}\s*[\).:.-]?|\d{1,3}\s*[\).:]|\(\d{1,3}\)|(?:[ivxlcdm]{1,5})\s*[\).:])\s*\S/i;
  const items = [];
  let current = '';

  function flush() {
    const text = current.trim();
    if (text.length >= 8 && !skipRe.test(text)) items.push(text);
    current = '';
  }

  for (const line of lines) {
    if (skipRe.test(line) && !/\?$/.test(line)) { flush(); continue; }
    const startsQuestion = startRe.test(line) || (/\?$/.test(line) && line.length >= 12);
    if (startsQuestion) {
      flush();
      current = line;
    } else if (current !== '' && current.length < 1200) {
      current += ' ' + line;
    }
  }
  flush();

  const seen = new Set();
  const unique = [];
  for (const text of items) {
    const key = text.replace(/[^a-z0-9]+/gi, '').toLowerCase();
    if (key === '' || seen.has(key)) continue;
    seen.add(key);
    unique.push(text);
    if (unique.length >= 40) break;
  }
  return unique;
}

function classifyQuestion(text) {
  if (/^(?:define|what is|what do you mean by)\b/i.test(text)) return 'definition';
  if (/\b(?:differentiate|compare|distinguish)\b/i.test(text)) return 'long_answer';
  if (text.length > 140 || /\b(?:explain|describe|discuss|how|why)\b/i.test(text)) return 'short_answer';
  return 'short_answer';
}

function extractImportantAnswers(parsed) {
  const out = {};
  if (!parsed || typeof parsed !== 'object') return out;
  let list = null;
  if (Array.isArray(parsed)) list = parsed;
  else {
    for (const key of ['answers', 'items', 'qa', 'qa_pairs', 'questions', 'results']) {
      if (Array.isArray(parsed[key])) { list = parsed[key]; break; }
    }
  }
  if (!list) return out;
  const indices = list.map((e) => parseInt(e && e.index, 10)).filter((n) => Number.isFinite(n));
  const base = indices.length ? Math.min(...indices) : 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || typeof e !== 'object') continue;
    const answer = String(
      e.answer || e.correct_answer || e.model_answer || e.answer_text || e.solution || e.text || ''
    ).trim();
    if (answer === '') continue;
    const idx = parseInt(e.index, 10);
    const key = Number.isFinite(idx) ? Math.max(0, idx - base) : i;
    out[key] = {
      answer,
      explanation: String(e.explanation || e.why || e.mark_scheme || e.reason || '').trim(),
      type: String(e.type || e.question_type || '').trim(),
    };
  }
  return out;
}

async function ensureImportantChapter(db, subjectId) {
  const existing = await db.query(
    'SELECT id FROM chapters WHERE subject_id = $1 AND org_label = $2 ORDER BY id LIMIT 1',
    [subjectId, IMPORTANT_CHAPTER_LABEL]
  );
  if (existing[0]) return Number(existing[0].id);

  const maxRows = await db.query(
    'SELECT COALESCE(MAX(order_index),0)::int AS m FROM chapters WHERE subject_id = $1',
    [subjectId]
  );
  const inserted = await db.query(`
    INSERT INTO chapters (subject_id, title, order_index, start_page, org_label, unit_type, unit_no, topics_json, content_level)
    VALUES ($1, 'Important Questions', $2, 1, $3, 'topic', NULL, '[]', 'detailed')
    RETURNING id`, [subjectId, Number(maxRows[0].m) + 1, IMPORTANT_CHAPTER_LABEL]);
  return Number(inserted[0].id);
}

async function handleImportantUpload(req, res) {
  const file = req.file;
  if (!file) return fail(res, 400, 'No PDF uploaded.');

  const subjectId = parseInt(String(req.body.subject_id || '0'), 10);
  if (subjectId <= 0) return fail(res, 400, 'subject_id is required. Upload the subject PDF first.');

  const subjectRows = await db.query('SELECT id, name FROM subjects WHERE id = $1', [subjectId]);
  if (!subjectRows[0]) return fail(res, 404, 'Subject not found.');

  const extracted = await extractPdf(file.buffer);
  const fullText = String(extracted.full || '').trim();
  if (fullText.length < 50) {
    return fail(res, 400, 'Could not extract readable text from this PDF. Use a text-based PDF, not a scan/image.');
  }

  const questions = parseImportantQuestions(fullText);
  if (questions.length === 0) {
    return fail(res, 400, 'No questions detected. Number the questions (1., Q1., etc.) or end each one with a question mark.');
  }

  const chapterId = await ensureImportantChapter(db, subjectId);
  const saved = [];
  const errors = [];
  const batchSize = 4;
  const batches = [];
  for (let i = 0; i < questions.length; i += batchSize) batches.push(questions.slice(i, i + batchSize));

  for (let k = 0; k < batches.length; k++) {
    const batch = batches[k];
    let parsed;
    try {
      parsed = await aiOpenai(db, [
        { role: 'system', content: importantQuestionsSystemPrompt() },
        { role: 'user', content: importantQuestionsUserPrompt(String(subjectRows[0].name), 'Important Questions', batch) },
      ], '', 4096);
    } catch (e) {
      errors.push(String((e && e.message) || 'AI request failed').slice(0, 300));
      continue;
    }

    const answers = extractImportantAnswers(parsed);
    for (let j = 0; j < batch.length; j++) {
      const entry = answers[j];
      const answer = String((entry && entry.answer) || '').trim();
      if (answer === '') continue;

      let type = String((entry && entry.type) || '').trim();
      if (!['mcq', 'definition', 'concept', 'short_answer', 'long_answer'].includes(type)) {
        type = classifyQuestion(batch[j]);
      }
      const explanation = String((entry && entry.explanation) || '').trim();
      const questionText = batch[j].slice(0, 700);

      await db.query(`
        INSERT INTO questions (chapter_id, question_text, question_type, options_json, correct_answer, explanation, topic, source_text)
        VALUES ($1, $2, $3, '[]', $4, $5, 'important_upload', $6)
        ON CONFLICT (chapter_id, question_text) DO UPDATE SET
          question_type = EXCLUDED.question_type,
          correct_answer = EXCLUDED.correct_answer,
          explanation = EXCLUDED.explanation,
          source_text = EXCLUDED.source_text`,
        [chapterId, questionText, type, answer, explanation, file.originalname]);

      saved.push({ question_text: questionText, type, answer, explanation });
    }
  }

  if (saved.length === 0 && errors.length) {
    return fail(res, 502, errors[0]);
  }

  return ok(res, {
    subject_id: subjectId,
    chapter_id: chapterId,
    questions_found: questions.length,
    answers_generated: saved.length,
    incomplete: saved.length < questions.length,
    note: errors[0] || (saved.length < questions.length
      ? 'Some answers could not be generated. Re-upload to fill the missing ones.' : ''),
    items: saved,
  });
}

module.exports = router;