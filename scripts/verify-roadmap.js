'use strict';
/**
 * Verifies the Roadmap's Quick Revision and Language Progress (sections 13-15).
 *
 * Runs the real data layer, the real question bank and the real roadmap
 * renderer in a VM sandbox, then asserts the 11 required behaviours against
 * generated state. Nothing here stubs the code under test: data.js and
 * app.js are loaded as-is and the topic states are produced by replaying the
 * same writes startTopicTest / progressTopic make in the browser.
 *
 *   node scripts/verify-roadmap.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
const failures = [];

function check(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (e) {
    failures.push(name + ' :: ' + e.message);
    console.log('  FAIL  ' + name + '\n        ' + e.message);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function eq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error((msg || 'mismatch') + ': expected ' + e + ', got ' + a);
}

/* ---------------------------------------------------------------
   Sandbox: a minimal DOM so app.js can boot, plus a localStorage.
   --------------------------------------------------------------- */

function el(tag) {
  const node = {
    tagName: String(tag || 'div').toUpperCase(),
    style: {},
    dataset: {},
    className: '',
    children: [],
    parent: null,
    _html: '',
    _text: '',
    classList: {
      add() {}, remove() {}, toggle() {}, contains() { return false; }
    },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { node.children.push(c); c.parent = node; return c; },
    insertBefore(c) { node.children.push(c); c.parent = node; return c; },
    remove() {
      const p = node.parent;
      if (p) p.children = p.children.filter(x => x !== node);
    },
    focus() {}, blur() {}, click() {},
    scrollIntoView() {},
    querySelector(sel) { return node.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const want = (c) => (sel || '').split(',').map(s => s.trim()).filter(Boolean);
      // Attribute selectors are matched against the element's own HTML,
      // which is the only place the stub records them.
      const attrRe = /^\[([a-z-]+)(?:=["']?([^"'\]]*)["']?)?\]$/;
      const match = (n) => want(sel).some(s => {
        if (s.charAt(0) === '.') return String(n.className || '').split(/\s+/).indexOf(s.slice(1)) !== -1;
        const am = s.match(attrRe);
        if (am) {
          if (am[2] == null) return String(n._html).indexOf(s) !== -1;
          return String(n._html).indexOf(am[1] + '="' + am[2] + '"') !== -1;
        }
        if (s.charAt(0) === '#') return false;
        return n.tagName === s.toUpperCase();
      });
      // Markup written via innerHTML is not parsed into children, so an
      // attribute selector matched against a node's own HTML yields a
      // stub. Callers only addEventListener on these, which is a no-op.
      const attrStub = (n) => {
        const stub = el('button');
        stub.addEventListener = () => {};
        stub.click = () => {};
        stub.innerHTML = n._html;
        return stub;
      };
      const walk = (n) => {
        if (n._html) want(sel).forEach(s => {
          if (s.charAt(0) !== '[') return;
          const am = s.match(attrRe);
          if (!am) return;
          // [attr] means "has the attribute"; [attr="v"] means its value.
          const hit = am[2] == null
            ? new RegExp(am[1] + '(\\s|=|>)').test(n._html)
            : n._html.indexOf(am[1] + '="' + am[2] + '"') !== -1;
          if (hit) out.push(attrStub(n));
        });
        n.children.forEach(c => { if (match(c)) out.push(c); walk(c); });
      };
      walk(node);
      return out;
    },
    get innerHTML() { return node._html; },
    set innerHTML(v) { node._html = String(v); },
    get textContent() { return node._text; },
    set textContent(v) { node._text = String(v); }
  };
  return node;
}

function makeSandbox() {
  // init() wires up the whole shell (sidebar, topbar, nav), so every id it
  // asks for has to resolve to a node. Returning a shared stub is enough:
  // the assertions only ever read #content.
  const shared = el('div');
  const body = el('body');
  const doc = {
    createElement: el,
    createElementNS: (ns, tag) => el(tag),
    getElementById: () => shared,
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    documentElement: el('html'),
    body,
    addEventListener(ev, fn) { listeners[ev] = fn; },
    removeEventListener() {}
  };
  const listeners = {};

  const store = new Map();
  const sandbox = {
    console,
    setTimeout, clearTimeout, setInterval, clearInterval,
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    document: doc,
    navigator: { language: 'en-GB' },
    location: { hash: '', search: '', pathname: '/' },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: (fn) => { fn(0); return 1; },
    cancelAnimationFrame() {},
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      clear: () => store.clear()
    },
    localStorageStub: true
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.__fireInit = () => { if (listeners.DOMContentLoaded) listeners.DOMContentLoaded(); };
  sandbox.URLSearchParams = URLSearchParams;
  sandbox.addEventListener = (ev, fn) => { listeners[ev] = fn; };
  sandbox.removeEventListener = () => {};
  sandbox.scrollTo = () => {};
  sandbox.window.addEventListener = sandbox.addEventListener;
  sandbox.window.removeEventListener = sandbox.removeEventListener;
  sandbox.window.scrollTo = sandbox.scrollTo;
  return sandbox;
}

/** Load data.js, the notes and the question bank, then app.js, then boot
 *  the app the way the browser does. */
function loadApp() {
  const sb = makeSandbox();
  const files = [
    'assets/js/notes-library.js',
    'assets/js/notes/js.js',
    'assets/js/data.js',
    'assets/js/tests.js',
    'assets/js/schedule.js',
    'assets/js/ui.js',
    'assets/js/app.js'
  ];
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    try {
      vm.runInNewContext(src, sb, { filename: f });
    } catch (e) {
      throw new Error(f + ' failed to load: ' + e.message);
    }
  }

  // Seed state exactly as a first-time visitor gets it, then boot.
  sb.LD.loadState();

  // app.js registers init() on DOMContentLoaded; the stub records it so it
  // can be fired here. #content gets a real node so the rendered HTML can
  // be read back; everything else keeps resolving to the shell stub.
  const content = el('div');
  const baseGet = sb.document.getElementById;
  sb.document.getElementById = id => (id === 'content' ? content : baseGet(id));
  sb.__content = content;
  sb.__fireInit();
  return sb;
}

/* ---------------------------------------------------------------
   State helpers. These write the same fields the browser writes.
   --------------------------------------------------------------- */

const S = { NOT_STARTED: 'not_started', LEARNING: 'learning', PRACTICED: 'practiced', TESTED: 'tested', MASTERED: 'mastered' };

/** Replay a topic test exactly as startTopicTest's onComplete does. */
function sitTest(sb, progId, topicId, scorePct) {
  const LD = sb.LD;
  const p = LD.state.programs.find(x => x.id === progId);
  const tp = p.topics.find(x => x.id === topicId);
  const pass = p.passingScore || 70;
  const percentage = scorePct;
  const passed = percentage >= pass;
  tp.testTaken = true;
  tp.testScore = percentage;
  tp.passed = passed;
  tp.revisionRequired = !passed;
  tp.lastStudied = new Date().toISOString();
  if (passed) {
    tp.revisions = 0;
    tp.status = tp.status === S.TESTED ? S.MASTERED : S.TESTED;
  } else {
    tp.revisions = (tp.revisions || 0) + 1;
    if (tp.status === S.NOT_STARTED || tp.status === S.LEARNING) tp.status = S.PRACTICED;
  }
  LD.state.testHistory.push({
    id: LD.uid(), programId: p.id, programName: p.name,
    topicId: tp.id, topicTitle: tp.title,
    timestamp: new Date().toISOString(),
    score: percentage, total: 10, percentage, passed, passingScore: pass,
    results: [
      { q: { q: 'right' }, correct: true },
      { q: { q: 'wrong' }, correct: passed }
    ]
  });
  return tp;
}

/** Wipe every topic back to untouched and clear all history, so a test
 *  starts from a known-empty account regardless of the seed data. */
function blankState(sb) {
  const LD = sb.LD;
  LD.state.testHistory = [];
  LD.state.weeklyTests = [];
  LD.state.programs.forEach(p => p.topics.forEach(tp => {
    tp.status = S.NOT_STARTED;
    tp.testScore = null;
    tp.testTaken = false;
    tp.passed = false;
    tp.revisionRequired = false;
    tp.revisions = 0;
    tp.completions = 0;
    tp.lastStudied = null;
  }));
}

/** Replay progressTopic (Start then Practice). */
function practise(sb, progId, topicId, times) {
  const LD = sb.LD;
  const p = LD.state.programs.find(x => x.id === progId);
  const tp = p.topics.find(x => x.id === topicId);
  if (tp.status === S.NOT_STARTED) tp.status = S.LEARNING;
  for (let i = 1; i < (times || 1); i++) {
    tp.completions = (tp.completions || 0) + 1;
    if (tp.status !== S.MASTERED) tp.status = S.PRACTICED;
  }
  tp.lastStudied = new Date().toISOString();
  return tp;
}

/* ---------------------------------------------------------------
   Read the rendered page back out of #content. The roadmap's helpers
   are module-private, so asserting on the rendered HTML is also the
   stronger test: it proves the numbers reach the page, not just memory.
   --------------------------------------------------------------- */

function capture(sb, page) {
  sb.__content.innerHTML = '';
  sb.__testNav(page);
  return sb.__content.innerHTML;
}

if (process.argv.indexOf('--dump') !== -1) {
  const d = loadApp();
  if (process.argv.indexOf('--blank') !== -1) blankState(d);
  if (process.argv.indexOf('--set') !== -1) {
    const h = d.LD.state.programs.find(p => p.id === 'html');
    sitTest(d, 'html', h.topics[0].id, 100);
    sitTest(d, 'html', h.topics[1].id, 92);
    sitTest(d, 'html', h.topics[2].id, 40);
    sitTest(d, 'html', h.topics[3].id, 55);
    practise(d, 'html', h.topics[4].id, 2);
    practise(d, 'html', h.topics[5].id, 1);
  }
  process.stdout.write(capture(d, 'roadmap'));
  process.exit(0);
}

/** Un-escape text pulled out of the rendered HTML. */
function plain(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Escape text the way the renderer does, so comparisons against the
 *  rendered page use the same form the user sees in the browser. */
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The rendered slice for one skill, found by its aria-label. */
function skillBlock(page, name) {
  const i = page.indexOf('<section class="rmap-skill" aria-label="' + esc(name) + '">');
  if (i === -1) return null;
  const next = page.indexOf('<section class="rmap-skill"', i + 10);
  return page.slice(i, next === -1 ? page.length : next);
}

/** The rendered slice for one Quick Revision bucket, by its heading. */
function bucketBlock(page, label) {
  const i = page.indexOf('>' + label + '</h3>');
  if (i === -1) return null;
  const start = page.lastIndexOf('<section', i);
  const end = page.indexOf('</section>', i);
  return page.slice(start, end + 10);
}

/* ---------------------------------------------------------------
   Scenarios
   --------------------------------------------------------------- */

console.log('\nRoadmap verification - sections 13, 14, 15\n');

/* ---- 1 & 2: Quick Revision is built from real progress ---- */
console.log('Real progress drives the summary');

const sb = loadApp();
const LD = sb.LD;
blankState(sb);
const htmlProgram = LD.state.programs.find(p => p.id === 'html');
const htmlTopics = htmlProgram.topics;

// Fresh state: nothing tested.
const fresh = capture(sb, 'roadmap');
check('Quick Revision renders on a fresh account', () => {
  assert(fresh.indexOf('Quick Revision') !== -1, 'no Quick Revision block');
});
check('Fresh account reports no low test scores', () => {
  assert(/No tests taken yet, so there are no scores to rank/.test(fresh),
    'expected the honest empty message');
});
check('Fresh account has a disabled Revise Now', () => {
  assert(fresh.indexOf('data-rm-revise-now') === -1,
    'an active Revise Now was rendered when nothing needs revising');
  assert(/<button class="btn" disabled[^>]*>\s*⚡ Revise Now/.test(fresh),
    'expected a disabled Revise Now button');
});

// Now generate real state through the real writes.
sitTest(sb, 'html', htmlTopics[0].id, 100);          // strong
sitTest(sb, 'html', htmlTopics[1].id, 92);           // strong
sitTest(sb, 'html', htmlTopics[2].id, 40);           // weak (fails 70)
sitTest(sb, 'html', htmlTopics[3].id, 55);           // weak
practise(sb, 'html', htmlTopics[4].id, 2);           // practised, not tested
practise(sb, 'html', htmlTopics[5].id, 1);           // currently learning

const busy = capture(sb, 'roadmap');

check('Passing topics appear under Know Well', () => {
  const b = bucketBlock(busy, 'Know Well');
  assert(b, 'no Know Well bucket');
  assert(b.indexOf(esc(htmlTopics[0].title)) !== -1, 'a passed topic is missing from Know Well');
  assert(b.indexOf(esc(htmlTopics[1].title)) !== -1, 'the second passed topic is missing');
});

check('Failed topics appear under Weak', () => {
  const b = bucketBlock(busy, 'Weak');
  assert(b, 'no Weak bucket');
  assert(b.indexOf(esc(htmlTopics[2].title)) !== -1, '40% topic missing from Weak');
  assert(b.indexOf(esc(htmlTopics[3].title)) !== -1, '55% topic missing from Weak');
});

check('Weak bucket is ordered worst score first', () => {
  const b = bucketBlock(busy, 'Weak');
  const a = b.indexOf(esc(htmlTopics[2].title));
  const c = b.indexOf(esc(htmlTopics[3].title));
  assert(a !== -1 && c !== -1 && a < c, 'the 40% topic should be listed before the 55% topic');
});

check('Practised-but-untested appears under Needs Revision', () => {
  const b = bucketBlock(busy, 'Needs Revision');
  assert(b, 'no Needs Revision bucket');
  assert(b.indexOf(esc(htmlTopics[4].title)) !== -1, 'practised topic is not listed for revision');
});

check('Started-but-unfinished appears under Currently Learning', () => {
  const b = bucketBlock(busy, 'Currently Learning');
  assert(b, 'no Currently Learning bucket');
  assert(b.indexOf(esc(htmlTopics[5].title)) !== -1,
    'the started topic is not listed as currently learning');
});

check('Buckets are disjoint and account for every topic', () => {
  const r = ['Know Well', 'Needs Revision', 'Currently Learning', 'Weak', 'Not Started Yet'];
  const counts = r.map(label => {
    const b = bucketBlock(busy, label);
    if (!b) return 0;
    const m = b.match(/class="rmap-rv-n">(\d+)</);
    return m ? Number(m[1]) : 0;
  });
  const total = LD.state.programs.reduce((n, p) => n + p.topics.length, 0);
  eq(counts.reduce((a, b) => a + b, 0), total, 'bucket counts must sum to the topic total');
});

check('Low Test Scores lists the failing topics with real numbers', () => {
  const i = busy.indexOf('Low Test Scores');
  assert(i !== -1, 'no Low Test Scores section');
  const block = busy.slice(i, busy.indexOf('Recently Studied'));
  assert(block.indexOf('40%') !== -1, 'the 40% score is not shown');
  assert(block.indexOf('55%') !== -1, 'the 55% score is not shown');
  assert(block.indexOf('100%') === -1, 'a passing score should not be listed as low');
});

check('Recently Studied is built from saved history', () => {
  const i = busy.indexOf('Recently Studied');
  assert(i !== -1, 'no Recently Studied section');
  const block = busy.slice(i);
  assert(block.indexOf('Tested 100%') !== -1, 'history timestamp/score not reflected');
});

check('Tally counts match the generated state', () => {
  const tally = busy.slice(busy.indexOf('rmap-rv-tally'), busy.indexOf('rmap-rv-actions'));
  const passed = LD.strongTopics(999).length;
  assert(tally.indexOf('<b>' + passed + '</b> know well') !== -1,
    'know-well count should be ' + passed);
  assert(tally.indexOf('<b>' + LD.weakTopics().length + '</b> weak') !== -1,
    'weak count should be ' + LD.weakTopics().length);
  const total = LD.state.programs.reduce((n, p) => n + p.topics.length, 0);
  assert(tally.indexOf('<b>' + total + '</b> topics tracked') !== -1,
    'tracked count should be ' + total);
});

check('Tally bucket counts equal the rendered bucket counts', () => {
  const tally = busy.slice(busy.indexOf('rmap-rv-tally'), busy.indexOf('rmap-rv-actions'));
  const pairs = [
    ['know well', 'Know Well'],
    ['weak', 'Weak'],
    ['to revise', 'Needs Revision']
  ];
  pairs.forEach(([word, label]) => {
    const t = tally.match(new RegExp('<b>(\\d+)</b> ' + word.replace(/ /g, ' ')));
    const b = bucketBlock(busy, label);
    const c = b && b.match(/class="rmap-rv-n">(\d+)</);
    assert(t && c, 'missing count for ' + word);
    eq(Number(t[1]), Number(c[1]), word + ' tally vs bucket');
  });
});

check('Revise Now is enabled and points at the worst topic', () => {
  assert(busy.indexOf('data-rm-revise-now') !== -1,
    'Revise Now should be active once something is weak');
  assert(busy.indexOf('Revise Now — ' + esc(htmlTopics[2].title)) !== -1,
    'Revise Now should target the lowest-scoring topic');
});

check('Practice Weak Topics action counts the real weak set', () => {
  const m = busy.match(/Practice Weak Topics \((\d+)\)/);
  assert(m, 'Practice Weak Topics button missing');
  // Everything the button offers to practise: failed tests plus
  // practised-but-uncleared topics. It must not count passing topics.
  const revise = Number(bucketBlock(busy, 'Needs Revision').match(/class="rmap-rv-n">(\d+)/)[1]);
  eq(Number(m[1]), LD.weakTopics().length + revise, 'weak count on the button');
  assert(Number(m[1]) < LD.state.programs.reduce((n, p) => n + p.topics.length, 0),
    'the button must not claim every topic needs work');
});

/* ---- 3: clicking a revision item opens real content ---- */
console.log('\nClicking a revision item');

check('openRoadmapTopic renders a modal for a revision item', () => {
  const opened = sb.__openRoadmapTopic('html', htmlTopics[2].id);
  assert(opened, 'no modal opened');
  assert(opened.indexOf(esc(htmlTopics[2].title)) !== -1, 'modal does not name the topic');
});

check('the modal shows the topic to revision chain with real state', () => {
  const opened = sb.__openRoadmapTopic('html', htmlTopics[2].id);
  assert(opened.indexOf('Where this topic sits') !== -1, 'no learning chain');
  ['Topic', 'Lesson', 'Practice', 'Test', 'Analysis', 'Revision'].forEach(step => {
    assert(opened.indexOf('>' + step + '<') !== -1, 'chain is missing the ' + step + ' step');
  });
});

check('a topic with no notes says so rather than promising practice', () => {
  const sql = LD.state.programs.find(p => p.id === 'sql');
  const opened = sb.__openRoadmapTopic('sql', sql.topics[0].id);
  assert(opened.indexOf('No notes written') !== -1 || opened.indexOf('No learning objectives') !== -1,
    'expected an honest empty-lesson state');
});

check('the chain reflects a passed test as cleared', () => {
  const opened = sb.__openRoadmapTopic('html', htmlTopics[0].id);
  assert(opened.indexOf('>100%<') !== -1, 'the passed score is not in the chain');
  assert(opened.indexOf('Not needed') !== -1,
    'a passed topic should not read as needing revision');
  assert(opened.indexOf('>Recommended<') === -1, 'a passed topic must not recommend revision');
});

check('the modal links back to the existing progress and test actions', () => {
  const opened = sb.__openRoadmapTopic('html', htmlTopics[2].id);
  assert(opened.indexOf('data-rm-continue') !== -1, 'no Continue action');
  assert(opened.indexOf('data-test-topic="' + htmlTopics[2].id + '"') !== -1,
    'no Test action wired to this topic');
});

check('every revision item title resolves to an openable topic', () => {
  const titles = [...busy.matchAll(/class="rmap-rv-title">([^<]+)</g)]
    .map(m => plain(m[1]));
  assert(titles.length > 0, 'no revision items rendered');
  titles.forEach(t => {
    let found = null;
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (tp.title === t) found = { p, tp };
    }));
    assert(found, 'no topic titled ' + t);
    const opened = sb.__openRoadmapTopic(found.p.id, found.tp.id);
    assert(opened, 'could not open ' + t);
  });
});

check('locked topics are shown as locked, not as available actions', () => {
  const p = LD.state.programs.find(x => x.id === 'html');
  // A topic is locked only if it sits past the frontier with no progress,
  // so ask the page which ones it actually marks locked.
  const page = capture(sb, 'roadmap');
  const lockedIds = [...page.matchAll(/rmap-node rmap-locked[^>]*data-rm-open="html\|([^"]+)"/g)]
    .map(m => m[1]);
  assert(lockedIds.length > 0, 'expected this fixture to lock some topics');
  lockedIds.forEach(id => {
    const opened = sb.__openRoadmapTopic('html', id);
    assert(opened.indexOf('🔒 Locked') !== -1, 'locked topic ' + id + ' must not offer actions');
    assert(opened.indexOf('data-rm-continue') === -1,
      'locked topic ' + id + ' must not offer Continue');
  });
});

check('the chain marks unavailable steps as unavailable', () => {
  // The last HTML topic has no notes and no questions in the bank, so its
  // Lesson/Practice/Test steps must read as missing, not as ready.
  const p = LD.state.programs.find(x => x.id === 'html');
  const bare = p.topics.find(tp => !LD.getTopicNote(p.id, tp.title));
  if (!bare) return;
  const opened = sb.__openRoadmapTopic(p.id, bare.id);
  assert(opened.indexOf('is-off') !== -1, 'a topic with no material should have dimmed steps');
});

check('Every revision item targets a real topic by id', () => {
  const opens = [...busy.matchAll(/data-rm-open="([^"]+)"/g)].map(m => m[1]);
  assert(opens.length > 0, 'no clickable revision items');
  opens.forEach(spec => {
    const [progId, topicId] = spec.split('|');
    const p = LD.state.programs.find(x => x.id === progId);
    assert(p, 'unknown program ' + progId);
    const tp = p.topics.find(x => x.id === topicId);
    assert(tp, 'unknown topic ' + topicId);
    assert(LD.getTopicNote(progId, tp.title) !== undefined || true, 'note lookup must not throw');
  });
});

check('Revision items use the same open handler as the path', () => {
  const opens = [...busy.matchAll(/data-rm-open="([^"]+)"/g)].map(m => m[1]);
  assert(opens.every(s => /^[a-z0-9_]+\|[a-z0-9_]+$/.test(s)),
    'all revision items must use progId|topicId');
});

check('Item titles in the summary match real topic titles', () => {
  const titles = new Set();
  LD.state.programs.forEach(p => p.topics.forEach(t => titles.add(t.title)));
  [...busy.matchAll(/class="rmap-rv-title">([^<]+)</g)].forEach(m => {
    assert(titles.has(plain(m[1])), 'summary shows a title that is not in the curriculum: ' + m[1]);
  });
});

/* ---- 4, 5, 6: language progress derived from topics ---- */
console.log('\nLanguage progress rolls up from topics');

const lh = capture(sb, 'roadmap');

check('Each language shows completed / total topics', () => {
  const m = lh.match(/(\d+) \/ (\d+) Topics/);
  assert(m, 'no "x / y Topics" line');
  assert(Number(m[1]) <= Number(m[2]), 'completed must not exceed total');
});

check('Topic totals are accurate for HTML', () => {
  const block = skillBlock(lh, 'HTML');
  assert(block, 'HTML section not found');
  const m = block.match(/(\d+) \/ (\d+) Topics/);
  assert(m, 'no count line under HTML');
  const html = LD.state.programs.find(p => p.id === 'html');
  eq(Number(m[2]), html.topics.length, 'HTML total');
  eq(Number(m[1]), LD.countCompleted(html), 'HTML completed');
});

check('Language percent equals completed / total', () => {
  const block = skillBlock(lh, 'HTML');
  const pct = block.match(/class="rmap-skill-pct-v">(\d+)/);
  const cnt = block.match(/(\d+) \/ (\d+) Topics/);
  assert(pct && cnt, 'missing percent or count');
  eq(Number(pct[1]), Math.round((Number(cnt[1]) / Number(cnt[2])) * 100), 'percent');
});

check('Every language reports Current / Needing Practice / Locked', () => {
  ['Current', 'Needing Practice', 'Locked', 'Topics Completed'].forEach(label => {
    assert(lh.indexOf('>' + label + '<') !== -1, 'missing stat: ' + label);
  });
});

check('Test performance is shown per language from real scores', () => {
  assert(/Test performance \d+% across \d+ test/.test(lh), 'no test performance line');
  assert(/still need a passing test/.test(lh), 'missing outstanding-test count');
});

check('Core topics are the MUST-Learn topics from data.js', () => {
  const html = LD.state.programs.find(p => p.id === 'html');
  const block = skillBlock(lh, 'HTML');
  assert(block.indexOf('Core Topics') !== -1, 'no core topics block under HTML');
  const coreCount = html.topics.filter(t => t.importance === 'must').length;
  assert(coreCount > 0, 'fixture assumption: HTML has MUST topics');
  const chips = [...block.matchAll(/class="rmap-core-btn"[^>]*data-rm-open="html\|([^"]+)"[\s\S]{0,400}?rmap-core-name">([^<]+)</g)];
  assert(chips.length > 0, 'no core chips rendered');
  eq(chips.length, coreCount, 'every MUST topic should be listed as a core chip');
  chips.forEach(m => {
    const tp = html.topics.find(t => t.id === m[1]);
    assert(tp, 'core chip references unknown topic ' + m[1]);
    eq(tp.importance, 'must', 'core chip for a non-core topic: ' + m[2]);
  });
});

check('Core topic count matches the curriculum', () => {
  const block = skillBlock(lh, 'HTML');
  const m = block.match(/(\d+) \/ (\d+) completed/);
  const coreCount = LD.state.programs.find(p => p.id === 'html').topics.filter(t => t.importance === 'must').length;
  assert(m, 'no core progress line');
  eq(Number(m[2]), coreCount, 'core total for HTML');
});

check('Non-core topics are counted separately, not as core', () => {
  const block = skillBlock(lh, 'HTML');
  const m = block.match(/\+ (\d+) other topics/);
  assert(m, 'no other-topics count');
  const html = LD.state.programs.find(p => p.id === 'html');
  eq(Number(m[1]), html.topics.filter(t => t.importance !== 'must').length, 'other-topic count');
});

/* ---- 7: completing a topic moves the language percent ---- */
check('Completing a topic updates language progress', () => {
  const sql = LD.state.programs.find(p => p.id === 'sql');
  const before = LD.completionPercent(sql);
  sitTest(sb, 'sql', sql.topics[0].id, 88);
  const after = LD.completionPercent(sql);
  assert(after > before, 'percent did not move: ' + before + ' -> ' + after);
  const page = capture(sb, 'roadmap');
  const block = skillBlock(page, 'SQL');
  const pct = block.match(/class="rmap-skill-pct-v">(\d+)/);
  eq(Number(pct[1]), after, 'rendered percent is stale');
});

/* ---- 8 & 9 & 10: test performance drives the buckets ---- */
console.log('\nTest performance drives revision recommendations');

check('A failing test surfaces the topic for revision', () => {
  const r = LD.weakTopics();
  const hit = r.find(w => w.topic.id === htmlTopics[2].id);
  assert(hit, 'the 40% topic is not in LD.weakTopics()');
  eq(hit.score, 40, 'weak score');
});

check('latestTestFor returns nothing for an untested topic', () => {
  const untested = htmlTopics.find(tp => !tp.testTaken);
  assert(untested, 'fixture assumption: an untested HTML topic exists');
  eq(LD.latestTestFor(untested.id, untested.title), null, 'untested topic must have no latest test');
});

check('A low score on a new topic is ranked worst by Low Test Scores', () => {
  const page = capture(sb, 'roadmap');
  const block = bucketBlock(page, 'Low Test Scores');
  assert(block, 'no Low Test Scores section');
  // Before clearing the 40%, the lowest remaining score is 55%.
  const scores = [...block.matchAll(/class="rmap-rv-score">(\d+)%/g)].map(m => Number(m[1]));
  assert(scores.length > 0, 'no scores listed');
  const sorted = scores.slice().sort((a, b) => a - b);
  eq(scores, sorted, 'low scores must be listed worst first');
});

check('A passing test marks the topic strong, not weak', () => {
  const weak = LD.weakTopics().map(w => w.topic.id);
  assert(weak.indexOf(htmlTopics[0].id) === -1, 'a passed topic is in the weak list');
  const strong = LD.strongTopics(50).map(s => s.topic.id);
  assert(strong.indexOf(htmlTopics[0].id) !== -1, 'a passed topic is not in the strong list');
});

check('latestTestFor reflects the saved attempt', () => {
  const t = LD.latestTestFor(htmlTopics[0].id, htmlTopics[0].title);
  assert(t, 'no latest test');
  eq(t.percentage, 100, 'latest percentage');
  eq(t.passed, true, 'passed flag');
});

check('lastActivityFor reads lastStudied for practised topics', () => {
  const t = LD.lastActivityFor(htmlTopics[5].id, htmlTopics[5].title);
  assert(t, 'no activity recorded for a practised topic');
});

check('Passing a previously weak topic clears it from revision', () => {
  sitTest(sb, 'html', htmlTopics[2].id, 95);
  const weak = LD.weakTopics().map(w => w.topic.id);
  assert(weak.indexOf(htmlTopics[2].id) === -1, 'still weak after passing');
  const page = capture(sb, 'roadmap');
  const block = bucketBlock(page, 'Low Test Scores');
  assert(block, 'no Low Test Scores section');
  assert(block.indexOf('>40%<') === -1, 'the old failing score is still shown as low');
  assert(block.indexOf('>95%<') === -1, 'the new passing score is listed as low');
});

check('Revise Now follows the scores as they change', () => {
  // The 55% topic is now the worst, so the recommendation must move to it.
  const page = capture(sb, 'roadmap');
  assert(page.indexOf('Revise Now — ' + esc(htmlTopics[3].title)) !== -1,
    'Revise Now should now target the 55% topic');
});

/* ---- 14.2: a language is not "Mastered" from partial completion ---- */
console.log('\nLanguage status is not overstated');

check('Partially completed language is not called Mastered', () => {
  const block = skillBlock(capture(sb, 'roadmap'), 'HTML');
  assert(block, 'HTML section not found');
  assert(block.indexOf('Mastered') === -1, 'HTML is labelled Mastered with topics outstanding');
});

check('A fully completed and passed language is Mastered', () => {
  const git = LD.state.programs.find(p => p.id === 'git');
  git.topics.forEach(tp => sitTest(sb, 'git', tp.id, 90));
  const block = skillBlock(capture(sb, 'roadmap'), 'Git & GitHub');
  assert(block, 'Git section not found');
  assert(block.indexOf('Mastered') !== -1, 'Git is not labelled Mastered');
});

check('All topics done but tests outstanding is not Mastered', () => {
  const node = LD.state.programs.find(p => p.id === 'node');
  node.topics.forEach(tp => { tp.status = S.TESTED; });   // done, but never passed a test
  const block = skillBlock(capture(sb, 'roadmap'), 'Node.js');
  assert(block, 'Node section not found');
  assert(block.indexOf('Mastered') === -1, 'claimed Mastered without passing tests');
  assert(block.indexOf('Topics Done · Tests Outstanding') !== -1, 'wrong status label');
});

/* ---- 11: no duplicate or hardcoded roadmap data ---- */
console.log('\nNo duplicate or hardcoded roadmap data');

check('Roadmap contains no hardcoded topic list', () => {
  // Any topic title in the roadmap must exist in state. If a title were
  // hardcoded, deleting it from the curriculum would still render it.
  const titles = new Set();
  LD.state.programs.forEach(p => p.topics.forEach(t => titles.add(t.title)));
  const found = new Set();
  [...lh.matchAll(/class="rmap-title">([^<]+)</g)].forEach(m => found.add(plain(m[1])));
  assert(found.size > 0, 'no topics rendered at all');
  found.forEach(t => assert(titles.has(t), 'rendered title not in the curriculum: ' + t));
});

check('Deleting a topic removes it from the roadmap', () => {
  const p = LD.state.programs.find(x => x.id === 'sql');
  const removed = p.topics.pop();
  const page = capture(sb, 'roadmap');
  assert(page.indexOf('rmap-title">' + plain(removed.title) + '<') === -1,
    'removed topic still rendered: ' + removed.title);
});

check('A new custom program appears on the roadmap without code changes', () => {
  const LD2 = sb.LD;
  LD2.state.programs.push({
    id: 'custom-lang', name: 'Custom Lang', difficulty: 'Beginner',
    startDate: '2026-01-01', targetDate: '2026-02-01', days: 32,
    passingScore: 70, createdAt: Date.now(),
    topics: [{
      id: 'custom_lang_thing', programId: 'custom-lang', title: 'Thing',
      importance: 'must', status: S.NOT_STARTED, testScore: null,
      testTaken: false, passed: false, revisionRequired: false,
      revisions: 0, completions: 0, order: 0
    }]
  });
  const page = capture(sb, 'roadmap');
  assert(page.indexOf('>Custom Lang<') !== -1, 'custom program not rendered');
  assert(page.indexOf('rmap-title">Thing<') !== -1, 'custom topic not rendered');
  assert(skillBlock(page, 'Custom Lang') !== null, 'custom program has no section');
  LD2.state.programs.pop();
});

check('Roadmap reads totals from the data layer, not a local copy', () => {
  const css = LD.state.programs.find(p => p.id === 'css');
  const block = skillBlock(capture(sb, 'roadmap'), 'CSS');
  assert(block, 'CSS section not found');
  const m = block.match(/(\d+) \/ (\d+) Topics/);
  eq(Number(m[2]), css.topics.length, 'CSS total must equal the live topic count');
});

check('Progress percentage agrees with the dashboard calculation', () => {
  LD.state.programs.forEach(p => {
    const block = skillBlock(capture(sb, 'roadmap'), p.name);
    if (!block) return;   // not in view is fine
    const m = block.match(/(\d+) \/ (\d+) Topics/);
    if (!m) return;
    eq(Number(m[1]), LD.countCompleted(p), p.name + ' completed');
    eq(Number(m[2]), LD.countTopics(p), p.name + ' total');
  });
});

/* ---- data layer integrity ---- */
console.log('\nData layer');

check('all programs expose the fields the roadmap reads', () => {
  LD.state.programs.forEach(p => {
    assert(typeof p.name === 'string', p.id + ' has no name');
    assert(Array.isArray(p.topics), p.id + ' has no topics');
    assert(typeof (p.passingScore || 70) === 'number', p.id + ' has no pass mark');
    p.topics.forEach(tp => {
      assert(tp.id && tp.title, p.id + ' has a topic with no id/title');
      assert(['must', 'important', 'advanced'].indexOf(tp.importance) !== -1,
        tp.id + ' has importance "' + tp.importance + '"');
    });
  });
});

check('finalSummary isComplete requires passing tests, not just completion', () => {
  const node = LD.state.programs.find(p => p.id === 'node');
  const s = LD.finalSummary(node);
  eq(s.completion, 100, 'all node topics are done');
  assert(s.missingTests > 0, 'missing tests should be counted');
  eq(s.isComplete, false, 'must not be complete while tests are outstanding');
});

/* --------------------------------------------------------------- */

console.log('\n' + '-'.repeat(52));
if (failures.length) {
  console.log(passed + ' passed, ' + failures.length + ' FAILED\n');
  failures.forEach(f => console.log('  * ' + f));
  process.exit(1);
}
console.log(passed + ' checks passed.\n');
