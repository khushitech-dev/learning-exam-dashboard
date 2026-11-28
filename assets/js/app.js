/* ============================================================
   PERSONAL LEARNING DASHBOARD - MAIN APP
   Routing, page rendering, interaction logic
   ============================================================ */

(function () {
  const LD = window.LD;
  const S = LD.STATUS;
  const I = LD.IMPORTANCE;

  /* ---------- Notes ----------
     Notes are static text that ships with the site (assets/js/notes-library.js).
     No API call, no key, no waiting spinner: a topic either has notes or it does
     not, and what it has is readable offline a year later, unchanged. */
  function programById(progId) {
    return LD.state.programs.find(x => x.id === progId) || null;
  }

  /** Topics of a programme that have no notes written yet. */
  function topicsWithoutNotes(p) {
    return p.topics.filter(tp => !LD.getTopicNote(p.id, tp.title));
  }

  function indentBlock(text, pad) {
    return String(text || '').split('\n').map(l => pad + l).join('\n');
  }

  /* ---------- Structured study notes ----------
     A note can use the original compact shape ({ summary, keyPoints, example,
     gotchas }) or the richer shape used for full beginner-friendly study notes.
     This reads either one and produces the same ordered sections, so old notes
     keep working while new notes can carry definitions, tags, syntax, worked
     examples with output, step-by-step explanations, Q&A and practice sets.

     Recognised rich keys (all optional):
       definition        simple definition
       why[]             why the topic is used
       terms[]           'text' or { term, meaning }        -> Important Terms
       types[]           'text' or { name, note }            -> Types/Tags
       syntax            code string                         -> Syntax
       examples[]        { title, code, output } or string   -> Code Example(s)
       steps[]           line-by-line explanation
       mistakes[]        common mistakes (falls back to gotchas)
       qa[]              { q, a } or [q, a]                  -> Q & A
       quickRevision[]   quick revision (falls back to keyPoints)
       practice[]        practice questions
     Legacy aliases: summary->definition, example->examples[0],
     gotchas->mistakes, keyPoints->quickRevision. Course notes also map
     overview/mustKnow/pitfalls/plan onto the same fields. */
  function normalizeNote(n) {
    if (!n) return null;
    const x = Object.assign({}, n);
    if (!x.definition && x.overview) x.definition = x.overview;
    if (!x.quickRevision && x.mustKnow) x.quickRevision = x.mustKnow;
    if (!x.mistakes && x.pitfalls) x.mistakes = x.pitfalls;
    if (!x.practice && x.plan) x.practice = x.plan;
    return x;
  }

  function noteBlocks(n) {
    const note = normalizeNote(n);
    if (!note) return [];
    const blocks = [];
    const add = (title, inner, text) => { if (inner) blocks.push({ title: title, inner: inner, text: text || '' }); };

    const bulletsH = arr => '<ul class="text-small">' + arr.map(x => '<li>' + LD.esc(x) + '</li>').join('') + '</ul>';
    const bulletsT = arr => arr.map(x => '  - ' + x).join('\n');
    const numbersH = arr => '<ol class="text-small">' + arr.map(x => '<li>' + LD.esc(x) + '</li>').join('') + '</ol>';
    const numbersT = arr => arr.map((x, i) => '  ' + (i + 1) + '. ' + x).join('\n');
    const codeH = txt => '<pre class="notes-code">' + LD.esc(txt) + '</pre>';
    const codeT = txt => indentBlock(txt, '    ');
    const pairListH = (arr, aKey, bKey) => '<ul class="text-small">' + arr.map(item => {
      if (typeof item === 'string') return '<li>' + LD.esc(item) + '</li>';
      const a = item[aKey] || item.term || item.name || item.tag || '';
      const b = item[bKey] || item.meaning || item.definition || item.note || item.desc || '';
      return '<li><b>' + LD.esc(a) + '</b> — ' + LD.esc(b) + '</li>';
    }).join('') + '</ul>';
    const pairListT = (arr, aKey, bKey) => arr.map(item => {
      if (typeof item === 'string') return '  - ' + item;
      const a = item[aKey] || item.term || item.name || item.tag || '';
      const b = item[bKey] || item.meaning || item.definition || item.note || item.desc || '';
      return '  - ' + a + ' — ' + b;
    }).join('\n');

    // 1. Simple definition
    const def = note.definition || note.summary;
    add('Simple Definition', def ? '<p>' + LD.esc(def) + '</p>' : '', def || '');

    // 2. Why we use it
    add('Why We Use It',
      note.why && note.why.length ? bulletsH(note.why) : '',
      note.why && note.why.length ? bulletsT(note.why) : '');

    // 3. Important terms
    add('Important Terms',
      note.terms && note.terms.length ? pairListH(note.terms, 'term', 'meaning') : '',
      note.terms && note.terms.length ? pairListT(note.terms, 'term', 'meaning') : '');

    // 4. Types / components / tags
    add(note.typesTitle || 'Types / Components / Tags',
      note.types && note.types.length ? pairListH(note.types, 'name', 'note') : '',
      note.types && note.types.length ? pairListT(note.types, 'name', 'note') : '');

    // 5. Syntax
    add('Syntax', note.syntax ? codeH(note.syntax) : '', note.syntax ? codeT(note.syntax) : '');

    // 6. Code examples (with output)
    const examples = note.examples && note.examples.length
      ? note.examples
      : (note.example ? [{ code: note.example, output: note.exampleOutput }] : []);
    if (examples.length) {
      add('Code Example' + (examples.length > 1 ? 's' : ''),
        examples.map(ex => {
          if (typeof ex === 'string') return codeH(ex);
          let h = ex.title ? '<p class="text-small"><b>' + LD.esc(ex.title) + '</b></p>' : '';
          h += codeH(ex.code || '');
          if (ex.output) h += '<p class="text-small"><b>Output / Result:</b> ' + LD.esc(ex.output) + '</p>';
          return h;
        }).join(''),
        examples.map(ex => {
          if (typeof ex === 'string') return codeT(ex);
          let t = ex.title ? '  ' + ex.title : '';
          t += '\n' + codeT(ex.code || '');
          if (ex.output) t += '\n  Output / Result: ' + ex.output;
          return t;
        }).join('\n'));
    }

    // 7. Step-by-step explanation
    add('Step-by-Step Explanation',
      note.steps && note.steps.length ? numbersH(note.steps) : '',
      note.steps && note.steps.length ? numbersT(note.steps) : '');

    // 8. Common mistakes
    const mistakes = note.mistakes || note.gotchas;
    add('Common Mistakes',
      mistakes && mistakes.length ? bulletsH(mistakes) : '',
      mistakes && mistakes.length ? bulletsT(mistakes) : '');

    // 9. Important questions and answers
    add('Important Questions and Answers',
      note.qa && note.qa.length ? '<ul class="text-small qa-list">' + note.qa.map(item => {
        const q = Array.isArray(item) ? item[0] : (item.q || item.question || '');
        const a = Array.isArray(item) ? item[1] : (item.a || item.answer || '');
        return '<li><b>Q: ' + LD.esc(q) + '</b><br>A: ' + LD.esc(a) + '</li>';
      }).join('') + '</ul>' : '',
      note.qa && note.qa.length ? note.qa.map(item => {
        const q = Array.isArray(item) ? item[0] : (item.q || item.question || '');
        const a = Array.isArray(item) ? item[1] : (item.a || item.answer || '');
        return '  Q: ' + q + '\n  A: ' + a;
      }).join('\n') : '');

    // 10. Quick revision
    const quick = note.quickRevision || note.keyPoints;
    add('Quick Revision',
      quick && quick.length ? bulletsH(quick) : '',
      quick && quick.length ? bulletsT(quick) : '');

    // 11. Practice questions
    add('Practice Questions',
      note.practice && note.practice.length ? numbersH(note.practice) : '',
      note.practice && note.practice.length ? numbersT(note.practice) : '');

    return blocks;
  }

  /** Section HTML for one note (headings + content). */
  function noteBodyHTML(n) {
    return noteBlocks(n).map(b => '<h3>' + LD.esc(b.title) + '</h3>' + b.inner).join('');
  }

  /** Plain-text notes for a whole programme — used by Copy and by export. */
  function notesAsText(p) {
    const out = [];
    out.push('NOTES - ' + p.name);
    out.push('='.repeat(46));
    const course = LD.getCourseNote(p.id);
    if (course) {
      out.push('', 'SUBJECT SUMMARY');
      noteBlocks(course).forEach(b => {
        out.push('', b.title.toUpperCase());
        if (b.text) out.push(b.text);
      });
      out.push('');
    }
    p.topics.forEach((tp, i) => {
      const n = LD.getTopicNote(p.id, tp.title);
      out.push('', (i + 1) + '. ' + String(tp.title).toUpperCase());
      out.push('-'.repeat(46));
      if (!n) { out.push('   (no notes for this topic yet)'); return; }
      noteBlocks(n).forEach(b => {
        out.push('', b.title.toUpperCase());
        if (b.text) out.push(b.text);
      });
      out.push('');
    });
    return out.join('\n');
  }
  /* ---------- Router ---------- */
  let currentPage = 'dashboard';
  let currentProgId = null;

  function navigate(page, progId) {
    currentPage = page;
    currentProgId = progId || null;
    document.querySelectorAll('.nav-item').forEach(n => {
      const on = n.dataset.page === page;
      n.classList.toggle('active', on);
      if (on) n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
    });
    document.querySelectorAll('.bb-item').forEach(n => {
      n.classList.toggle('active', n.dataset.page === page);
    });
    syncURL();
    render();
    hideMobileSidebar();
    closeFloatingPanels();
    // a new page should start at the top, not halfway down the old one
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Keeps ?page= in step with the router so back/forward and refresh work.
  // Program id is appended only when it is part of the URL already, to avoid
  // churning history for routes that ignore it.
  function syncURL() {
    if (!window.history || !window.history.replaceState) return;
    let url = window.location.pathname + '?page=' + encodeURIComponent(currentPage);
    if (currentProgId) url += '&prog=' + encodeURIComponent(currentProgId);
    window.history.replaceState({ page: currentPage, prog: currentProgId }, '', url);
  }

  /* ---------- Sidebar ---------- */
  function setupSidebar() {
    document.querySelectorAll('.nav-item, .bb-item').forEach(btn => {
      // Links that leave the dashboard (e.g. Exam Study -> exam/) must keep
      // their own href. Calling navigate() on them would render a page
      // instead of following the link, which is how Exam Study became a 404.
      if (btn.hasAttribute('data-external-link') || !btn.dataset.page) return;
      btn.addEventListener('click', () => navigate(btn.dataset.page));
    });
    document.getElementById('hamburger').addEventListener('click', () => {
      const sb = document.getElementById('sidebar');
      const opening = !sb.classList.contains('open');
      sb.classList.toggle('open', opening);
      const burger = document.getElementById('hamburger');
      if (burger) burger.setAttribute('aria-expanded', String(opening));
      let backdrop = document.querySelector('.sidebar-backdrop');
      if (opening) {
        if (!backdrop) {
          backdrop = document.createElement('div');
          backdrop.className = 'sidebar-backdrop';
          backdrop.addEventListener('click', hideMobileSidebar);
          document.body.appendChild(backdrop);
        }
        // move focus into the drawer so keyboard users are not left behind it
        const first = sb.querySelector('.nav-item');
        if (first) first.focus();
      } else if (backdrop) backdrop.remove();
    });

    // Escape closes the drawer, and Tab inside it should not escape past the
    // backdrop into the page underneath.
    document.addEventListener('keydown', (e) => {
      const sb = document.getElementById('sidebar');
      if (!sb.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); hideMobileSidebar(); return; }
      if (e.key !== 'Tab') return;
      const items = [...sb.querySelectorAll('a[href], button:not([disabled])')]
        .filter(el => el.offsetParent !== null || true);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  function hideMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    const burger = document.getElementById('hamburger');
    if (burger) burger.setAttribute('aria-expanded', 'false');
    const b = document.querySelector('.sidebar-backdrop');
    if (b) b.remove();
  }

  function setupTheme() {
    const root = document.documentElement;
    const updateLabel = () => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      const el = document.getElementById('theme-label');
      const m = document.getElementById('theme-toggle-mobile');
      if (el) el.textContent = isDark ? 'Light Mode' : 'Dark Mode';
      if (m) m.textContent = isDark ? '☀️' : '🌙';
    };
    const toggle = () => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      root.setAttribute('data-theme', isDark ? 'light' : 'dark');
      localStorage.setItem('learningDashboard_theme', root.getAttribute('data-theme'));
      updateLabel();
      // re-render to catch chart colors
      render();
    };
    document.getElementById('theme-toggle').addEventListener('click', toggle);
    document.getElementById('theme-toggle-mobile').addEventListener('click', toggle);
    updateLabel();
  }

  /* ---------- BIND EVENTS (delegated, attached once) ---------- */
  let actionsBound = false;
  function bindEvents() {
    if (actionsBound) return;
    actionsBound = true;
    const content = document.getElementById('content');

    content.addEventListener('click', (e) => {
      // navigation from program links / roadmap nodes
      const navEl = e.target.closest('[data-nav-to]');
      if (navEl) {
        e.preventDefault();
        currentPage = navEl.dataset.navTo;
        currentProgId = navEl.dataset.prog || null;
        navigate(currentPage, currentProgId);
        return;
      }
      bindActions(e);
    });

    // Cards act as buttons (data-nav-to), so Enter/Space must work on them,
    // otherwise they are mouse-only and keyboard users get stuck.
    content.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const navEl = e.target.closest('[data-nav-to]');
      if (!navEl || navEl === e.target.closest('button, a, input, select, textarea')) return;
      e.preventDefault();
      navigate(navEl.dataset.navTo, navEl.dataset.prog || null);
    });
  }

  /* ============================================================
     DASHBOARD PAGE
     ============================================================ */

  /* Cheap summary of when the generated plan completes. */
  function schedFinishLabel() {
    try {
      const r = window.Schedule.buildPlan(null, true);
      if (!r.stats.finishDate) return '—';
      return window.Schedule.fmtDateNum(r.stats.finishDate);
    } catch (e) {
      return '—';
    }
  }

  /* Per-skill icon so rows stay scannable without a colour-only signal. */
  const PROG_ICON = {
    html: '🌐', css: '🎨', js: '⚡', git: '🔀', react: '⚛️',
    node: '🟩', next: '▲', dsa: '🧠', sql: '🗄️'
  };
  function progIcon(p) { return PROG_ICON[p.id] || '📘'; }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function esc(s) { return LD.esc(s); }

  /* Topics whose test landed today, from the same history the streak uses, so
     the "x/3 today" chip and the streak can never disagree. */
  function topicsTestedToday() {
    const today = LD.todayISO();
    return LD.state.testHistory.filter(r => (r.timestamp || '').slice(0, 10) === today).length;
  }

  /* Empty state: every branch explains what to do next, never just "no data". */
  function emptyState(icon, title, text, action) {
    return `
      <div class="empty-state">
        <div class="big-emoji" aria-hidden="true">${icon}</div>
        <h3>${title}</h3>
        <p>${text}</p>
        ${action || ''}
      </div>`;
  }

  /* Classify a topic's latest score into the three buckets the whole product
     is built around. Bands are relative to each program's pass mark so a
     course with a 90% bar is judged fairly. */
  function scoreBand(score, pass) {
    if (score == null) return 'untested';
    if (score >= Math.min(100, pass + 15)) return 'strong';
    if (score >= pass) return 'improve';
    return 'weak';
  }
  const BAND_LABEL = { strong: 'Strong', improve: 'Improving', weak: 'Weak', untested: 'Not tested' };

  function statusPill(band) {
    return `<span class="status-pill ${band}"><span class="sp-dot"></span>${BAND_LABEL[band]}</span>`;
  }

  /* THE LOOP: given the current state, what is the single best next action?
     This is the whole product in one decision, so it is derived rather than
     hard-coded: the least-tested area that still has work left wins. */
  function recommendedNextStep() {
    const weak = LD.weakTopics();
    if (weak.length) {
      const worst = weak.slice().sort((a, b) => (a.score ?? -1) - (b.score ?? -1))[0];
      return {
        band: 'weak',
        label: 'Recommended next step',
        title: 'Revive “' + worst.topic.title + '”',
        desc: 'Scored ' + (worst.score == null ? 'below the bar' : worst.score + '%') +
              ' in ' + worst.program.name + '. Clear it first - it is the cheapest score to recover.',
        steps: ['Read notes', 'Practise', 'Re-test', 'Mastered'],
        action: { label: 'Test this topic', test: worst.topic.id, prog: worst.program.id }
      };
    }
    const stats = LD.overallStats();
    const anyUntested = [];
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (!tp.testTaken && !LD.isTopicDone(tp)) anyUntested.push({ tp, p });
    }));
    if (anyUntested.length) {
      const next = anyUntested[0];
      return {
        band: 'improve',
        label: 'Recommended next step',
        title: 'Test “' + next.tp.title + '”',
        desc: 'No score yet in ' + next.p.name + '. Testing is the only way to find out what you actually know.',
        steps: ['Read notes', 'Test', 'Analyse', 'Mastered'],
        action: { label: 'Start test', test: next.tp.id, prog: next.p.id }
      };
    }
    return {
      band: 'strong',
      label: 'Recommended next step',
      title: 'Keep the streak alive',
      desc: 'Every topic is tested and passing. Take the weekly test to lock in a full-syllabus score.',
      steps: ['Weekly test', 'Analyse', 'Re-test', 'Mastered'],
      action: { label: 'Take weekly test', weekly: '1' }
    };
  }

  function renderDashboard() {
    const stats = LD.overallStats();
    const st = LD.studyStreak();
    const weak = LD.weakTopics();
    const strong = LD.strongTopics(3);
    const focus = stats.currentFocus;
    const overallPct = stats.overallPercent || 0;
    const next = recommendedNextStep();

    /* --- HERO --- */
    const doneToday = topicsTestedToday();
    const goal = LD.state.settings.dailyGoalTopics || 3;
    const circ = 2 * Math.PI * 38;
    const ringOffset = circ - (Math.min(100, overallPct) / 100) * circ;

    const hero = `
      <section class="hero">
        <div>
          <div class="hero-greet">${greeting()}</div>
          <div class="hero-sub">
            ${focus
              ? 'Pick up where you left off in <b>' + esc(focus.name) + '</b>.'
              : 'Pick a skill to start tracking your progress.'}
          </div>
          <div class="hero-meta">
            <span class="status-pill ${st > 0 ? 'strong' : 'neutral'}">
              <span aria-hidden="true">🔥</span>${st} day streak
            </span>
            <span class="status-pill neutral">
              <span aria-hidden="true">✅</span>${doneToday}/${goal} today
            </span>
            ${focus ? `<span class="status-pill ${weak.length ? 'improve' : 'strong'}">
              <span aria-hidden="true">${weak.length ? '⚠️' : '✨'}</span>${weak.length} weak topic${weak.length === 1 ? '' : 's'}
            </span>` : ''}
          </div>
        </div>
        <div class="hero-ring">
          <div class="ring-wrap">
            <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="Overall progress ${overallPct} percent">
              <circle class="ring-bg" cx="44" cy="44" r="38" fill="none" stroke-width="7"></circle>
              <circle class="ring-fg" cx="44" cy="44" r="38" fill="none" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"></circle>
            </svg>
            <div class="ring-label">${overallPct}%</div>
          </div>
          <div class="hero-ring-info">
            <div class="hri-value">${stats.doneTopics} of ${stats.totalTopics}</div>
            <div class="hri-label">topics mastered across<br>${stats.totalPrograms} skill${stats.totalPrograms === 1 ? '' : 's'}</div>
          </div>
        </div>
      </section>`;

    /* --- FOUR STAT CARDS --- */
    const statCards = `
      <div class="stat-grid">
        <div class="stat-card" data-nav-to="programs" role="button" tabindex="0">
          <div class="stat-icon tone-blue" aria-hidden="true">🧩</div>
          <div>
            <div class="stat-value">${stats.inProgress}<span class="sv-suffix">/${stats.totalPrograms}</span></div>
            <div class="stat-label">Skills in progress</div>
            <div class="stat-sub">${stats.completedPrograms} completed</div>
          </div>
        </div>
        <div class="stat-card" data-nav-to="tests" role="button" tabindex="0">
          <div class="stat-icon tone-slate" aria-hidden="true">📝</div>
          <div>
            <div class="stat-value">${stats.doneTopics}<span class="sv-suffix">/${stats.totalTopics}</span></div>
            <div class="stat-label">Topics tested</div>
            <div class="stat-sub">${LD.state.testHistory.length + LD.state.weeklyTests.length} tests taken</div>
          </div>
        </div>
        <div class="stat-card" data-nav-to="weak" role="button" tabindex="0">
          <div class="stat-icon ${weak.length ? 'tone-red' : 'tone-green'}" aria-hidden="true">${weak.length ? '⚠️' : '✨'}</div>
          <div>
            <div class="stat-value">${weak.length}</div>
            <div class="stat-label">Weak areas</div>
            <div class="stat-sub">${weak.length ? 'Needs a re-test' : 'All topics passing'}</div>
          </div>
        </div>
        <div class="stat-card" data-nav-to="schedule" role="button" tabindex="0">
          <div class="stat-icon tone-amber" aria-hidden="true">📅</div>
          <div>
            <div class="stat-value" style="font-size:20px">${schedFinishLabel()}</div>
            <div class="stat-label">Plan finishes</div>
            <div class="stat-sub">${stats.upcomingDeadlines} deadline${stats.upcomingDeadlines === 1 ? '' : 's'} this week</div>
          </div>
        </div>
      </div>`;

    /* --- RECOMMENDED NEXT STEP: the loop, spelled out --- */
    const nsSteps = next.steps.map((s, i) =>
      `<span class="ns-step${i === 0 ? ' current' : ''}">${esc(s)}</span>` +
      (i < next.steps.length - 1 ? '<span class="ns-arrow" aria-hidden="true">→</span>' : '')
    ).join('');
    const nsBtn = next.action.test
      ? `<button class="btn btn-primary" data-test-topic="${esc(next.action.test)}" data-prog="${esc(next.action.prog)}">${esc(next.action.label)}</button>`
      : `<button class="btn btn-primary" data-start-weekly="1">${esc(next.action.label)}</button>`;

    const nextStep = `
      <div class="nextstep">
        <div class="ns-body">
          <div class="ns-label">${esc(next.label)}</div>
          <div class="ns-title">${esc(next.title)}</div>
          <div class="ns-desc">${esc(next.desc)}</div>
          <div class="ns-flow" aria-label="Learning loop">${nsSteps}</div>
        </div>
        <div style="display:flex;align-items:center">${nsBtn}</div>
      </div>`;

    /* --- LEARNING JOURNEY: every skill, one row --- */
    const journeyRows = LD.state.programs
      .map(p => {
        const pct = LD.completionPercent(p);
        const done = LD.countCompleted(p);
        const total = LD.countTopics(p);
        const barCls = pct >= 100 ? 'green' : pct === 0 ? '' : '';
        return `
          <div class="jrow" data-nav-to="programs" data-prog="${esc(p.id)}" role="button" tabindex="0">
            <div class="jrow-icon" aria-hidden="true">${progIcon(p)}</div>
            <div class="jrow-main">
              <div class="jrow-top">
                <span class="jrow-name">${esc(p.name)}</span>
                <span class="jrow-meta">${total} topics · ${esc(p.difficulty || '—')}</span>
                <span class="jrow-pct">${pct}%</span>
              </div>
              <div class="progress">
                <div class="progress-fill ${barCls}" style="width:${pct}%"></div>
              </div>
              <div class="jrow-foot">
                <span class="jrow-counts">${done} done · ${total - done} left</span>
              </div>
            </div>
            <div class="jrow-cta">
              <span class="jrow-chevron" aria-hidden="true">›</span>
            </div>
          </div>`;
      }).join('');

    const journey = LD.state.programs.length
      ? `<section class="section">
          <div class="section-head">
            <h2 class="section-title">Learning Journey</h2>
            <span class="section-sub">Your skills and how far each one has come</span>
            <div class="sh-action"><button class="btn btn-sm" data-nav-to="programs">View all</button></div>
          </div>
          <div class="journey">${journeyRows}</div>
        </section>`
      : '';

    /* --- CONTINUE LEARNING: next topics in the current focus --- */
    let continueHTML = '';
    if (focus) {
      const nextTopics = focus.topics
        .filter(tp => !LD.isTopicDone(tp))
        .sort((a, b) => (LD.IMPORTANCE_META[a.importance] || {}).order - (LD.IMPORTANCE_META[b.importance] || {}).order)
        .slice(0, 4);
      if (nextTopics.length) {
        continueHTML = `
          <section class="section">
            <div class="section-head">
              <h2 class="section-title">Continue Learning</h2>
              <span class="section-sub">Next up in ${esc(focus.name)}</span>
            </div>
            <div class="cl-grid">
              ${nextTopics.map(tp => {
                const idx = focus.topics.indexOf(tp);
                const totalSteps = 3;
                const done = tp.testTaken ? (tp.passed ? totalSteps : 2) : (tp.status !== S.NOT_STARTED ? 1 : 0);
                const pct = Math.round((done / totalSteps) * 100);
                return `
                  <div class="cl-card">
                    <div class="cl-head">
                      <span class="cl-skill">${esc(focus.name)}</span>
                      ${(tp.importance === I.MUST) ? '<span class="status-pill improve"><span class="sp-dot"></span>Must learn</span>' : ''}
                    </div>
                    <div class="cl-topic">${esc(tp.title)}</div>
                    <div class="cl-progress">
                      <div class="progress"><div class="progress-fill ${pct >= 100 ? 'green' : ''}" style="width:${pct}%"></div></div>
                      <span>${pct}%</span>
                    </div>
                    <div class="cl-actions">
                      <button class="btn btn-sm" data-progress-topic="${esc(tp.id)}" data-prog="${esc(focus.id)}">Practise</button>
                      <button class="btn btn-sm btn-primary" data-test-topic="${esc(tp.id)}" data-prog="${esc(focus.id)}">Test</button>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </section>`;
      }
    }

    /* --- FOCUS AREAS (weak) --- */
    const weakTop = weak.slice().sort((a, b) => (a.score ?? -1) - (b.score ?? -1)).slice(0, 5);
    const focusAreas = weakTop.length
      ? `<section class="section">
          <div class="section-head">
            <h2 class="section-title">Focus Areas</h2>
            <span class="section-sub">Lowest scores first - the fastest way to move the average</span>
            <div class="sh-action"><button class="btn btn-sm" data-nav-to="weak">See all ${weak.length}</button></div>
          </div>
          <div class="fa-list">
            ${weakTop.map(w => {
              const pass = w.program.passingScore || 70;
              const band = scoreBand(w.score, pass);
              const sev = band === 'weak' ? 'sev-low' : 'sev-mid';
              return `
                <div class="fa-item ${sev}">
                  <div class="fa-rail" aria-hidden="true"></div>
                  <div class="fa-main">
                    <div class="fa-title">${esc(w.topic.title)}</div>
                    <div class="fa-meta">${esc(w.program.name)} · pass mark ${pass}%</div>
                  </div>
                  ${statusPill(band)}
                  <div class="fa-score">${w.score == null ? '—' : w.score}<span class="fs-suffix">%</span></div>
                  <div class="fa-action">
                    <button class="btn btn-sm" data-test-topic="${esc(w.topic.id)}" data-prog="${esc(w.program.id)}">Re-test</button>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </section>`
      : `<section class="section">
          <div class="section-head"><h2 class="section-title">Focus Areas</h2></div>
          ${emptyState('🎉', 'No weak areas right now',
            'Every topic you have tested is above its pass mark. Take a test on an untested topic to keep the picture honest.',
            '<button class="btn btn-primary" data-nav-to="practice">Find a topic to test</button>')}
        </section>`;

    /* --- STRONG AREAS --- */
    const strongHTML = strong.length
      ? `<section class="section">
          <div class="section-head">
            <h2 class="section-title">Strong Areas</h2>
            <span class="section-sub">Your best scores - worth keeping sharp</span>
            <div class="sh-action"><button class="btn btn-sm" data-nav-to="strong">See all</button></div>
          </div>
          <div class="mot-row">
            ${strong.map(s => {
              const pass = s.program.passingScore || 70;
              return `
                <div class="mot-cell">
                  <span class="mot-icon" aria-hidden="true">${progIcon(s.program)}</span>
                  <div style="min-width:0">
                    <div class="mot-v">${s.score}%</div>
                    <div class="mot-l">${esc(s.topic.title)}</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </section>`
      : '';

    /* --- TEST SYSTEM + MOTIVATION --- */
    const allTests = LD.state.testHistory.concat(LD.state.weeklyTests);
    const avgPct = allTests.length ? Math.round(allTests.reduce((a, t) => a + (t.percentage || 0), 0) / allTests.length) : null;
    const passedCount = LD.state.testHistory.filter(t => t.passed).length;
    const weeklyCount = LD.state.weeklyTests.length;
    const isSunday = LD.isTodaySunday();

    const testSystem = `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">Test System</h2>
          <span class="section-sub">Testing is how you find out what you actually know</span>
        </div>
        <div class="test-grid">
          <div class="test-card">
            <div class="tc-head">
              <div class="tc-icon" aria-hidden="true">📝</div>
              <div>
                <div class="tc-title">Topic Test</div>
                <div class="tc-meta">${LD.state.settings.questionsPerTest || 5} questions · ${LD.state.testHistory.length} taken</div>
              </div>
            </div>
            <div class="tc-stats">
              <div><div class="tc-stat-v">${passedCount}</div><div class="tc-stat-l">Passed</div></div>
              <div><div class="tc-stat-v">${avgPct == null ? '—' : avgPct + '%'}</div><div class="tc-stat-l">Average</div></div>
            </div>
            <div class="tc-foot">
              <button class="btn btn-primary btn-sm" data-nav-to="practice">Start a test</button>
            </div>
          </div>
          <div class="test-card">
            <div class="tc-head">
              <div class="tc-icon" aria-hidden="true">🗓️</div>
              <div>
                <div class="tc-title">Weekly Test</div>
                <div class="tc-meta">${LD.state.settings.weeklyQuestions || 10} questions · ${weeklyCount} taken</div>
              </div>
            </div>
            <div class="tc-stats">
              <div><div class="tc-stat-v">${weeklyCount}</div><div class="tc-stat-l">Weeks</div></div>
              <div><div class="tc-stat-v">${isSunday ? 'Open' : 'Closed'}</div><div class="tc-stat-l">Status</div></div>
            </div>
            <div class="tc-foot">
              <button class="btn btn-sm ${isSunday ? 'btn-green' : ''}" data-start-weekly="1" ${isSunday ? '' : 'disabled title="Available on Sunday"'}>${isSunday ? 'Take it' : 'Sunday only'}</button>
            </div>
          </div>
          <div class="test-card">
            <div class="tc-head">
              <div class="tc-icon" aria-hidden="true">📈</div>
              <div>
                <div class="tc-title">Analytics</div>
                <div class="tc-meta">Scores, trends and per-skill breakdown</div>
              </div>
            </div>
            <div class="tc-stats">
              <div><div class="tc-stat-v">${allTests.length}</div><div class="tc-stat-l">Total tests</div></div>
              <div><div class="tc-stat-v">${weak.length}</div><div class="tc-stat-l">To fix</div></div>
            </div>
            <div class="tc-foot">
              <button class="btn btn-sm" data-nav-to="analytics">Open analytics</button>
            </div>
          </div>
        </div>
      </section>`;

    /* --- MOTIVATION --- */
    const nextMilestone = [10, 25, 50, 100, 153].find(m => stats.doneTopics < m) || 153;
    const msPct = Math.round((stats.doneTopics / nextMilestone) * 100);
    const motivation = `
      <section class="section">
        <div class="section-head"><h2 class="section-title">Your Progress</h2></div>
        <div class="card">
          <div class="mot-row">
            <div class="mot-cell"><span class="mot-icon" aria-hidden="true">🔥</span><div><div class="mot-v">${st}</div><div class="mot-l">Day streak</div></div></div>
            <div class="mot-cell"><span class="mot-icon" aria-hidden="true">🎯</span><div><div class="mot-v">${overallPct}%</div><div class="mot-l">Mastered</div></div></div>
            <div class="mot-cell"><span class="mot-icon" aria-hidden="true">✅</span><div><div class="mot-v">${passedCount}</div><div class="mot-l">Tests passed</div></div></div>
            <div class="mot-cell"><span class="mot-icon" aria-hidden="true">💪</span><div><div class="mot-v">${strong.length ? strong[0].score + '%' : '—'}</div><div class="mot-l">Best score</div></div></div>
          </div>
          <div class="milestone">
            <div class="ms-top">
              <span>Next milestone: <b>${nextMilestone} topics</b></span>
              <span>${stats.doneTopics} / ${nextMilestone}</span>
            </div>
            <div class="progress"><div class="progress-fill" style="width:${Math.min(100, msPct)}%"></div></div>
          </div>
        </div>
      </section>`;

    /* Expired programs can never recover on their own: the target date has
       passed, so they stay red forever. Offer a one-click fresh window. */
    const expired = LD.expiredPrograms();
    const expiredBanner = expired.length ? `
      <section class="card mb-16" style="border-left:4px solid var(--red)">
        <div class="flex-between">
          <div>
            <div class="card-title">⏰ ${expired.length} program${expired.length > 1 ? 's' : ''} past the deadline</div>
            <div class="text-muted text-small mt-4">
              ${expired.map(p => `${esc(p.name)} (${LD.countRemaining(p)} left, due ${esc(p.targetDate)})`).join(' · ')}
            </div>
            <div class="text-muted text-small mt-4">Reopening gives ${expired.length > 1 ? 'them' : 'it'} a fresh window from today. Finished topics are kept.</div>
          </div>
          <button class="btn btn-primary" data-reopen-expired="1">Reopen Expired</button>
        </div>
      </section>` : '';

    return `
      ${expiredBanner}
      ${hero}
      ${statCards}
      ${nextStep}
      ${journey}
      ${continueHTML}
      ${focusAreas}
      ${strongHTML}
      ${testSystem}
      ${motivation}`;
  }

  /* ============================================================
     PRACTICE - pick something to work on right now
     ============================================================ */
  function renderPractice() {
    const weak = LD.weakTopics();
    const stats = LD.overallStats();
    const focus = stats.currentFocus;

    // Untested topics are the biggest blind spot: a topic you have never been
    // asked about is a topic you do not actually know.
    const untested = [];
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (!tp.testTaken) untested.push({ tp, p });
    }));

    const weakFirst = weak
      .slice()
      .sort((a, b) => (a.score ?? -1) - (b.score ?? -1))
      .slice(0, 6);
    const learnNext = (focus ? focus.topics.filter(tp => !LD.isTopicDone(tp)) : [])
      .sort((a, b) => (LD.IMPORTANCE_META[a.importance] || {}).order - (LD.IMPORTANCE_META[b.importance] || {}).order)
      .slice(0, 6)
      .map(tp => ({ tp, p: focus }));

    if (!LD.state.programs.length) {
      return `<section class="section">${emptyState(
        '🧩', 'No skills to practise yet',
        'Add a learning program first - then this page will hand you the next best thing to work on.',
        '<button class="btn btn-primary" data-btn-add-program>Add your first skill</button>'
      )}</section>`;
    }

    const card = (o, showProg) => {
      const pass = o.p.passingScore || 70;
      const band = scoreBand(o.tp.testScore, pass);
      const note = LD.getTopicNote(o.p.id, o.tp.title);
      // Prefer the written note; fall back to a status line so the card is
      // never an empty box just because notes are not written yet.
      const blurb = note && note.summary
        ? note.summary
        : (o.tp.testTaken
            ? 'Scored ' + o.tp.testScore + '% - last status: ' + ((LD.STATUS_META[o.tp.status] || {}).label || o.tp.status) + '.'
            : 'No notes written for this topic yet. Practise it, then test yourself to get a score.');
      return `
        <div class="cl-card">
          <div class="cl-head">
            <span class="cl-skill">${showProg ? esc(o.p.name) : ''}</span>
            ${(o.tp.importance === I.MUST) ? '<span class="status-pill improve"><span class="sp-dot"></span>Must learn</span>' : ''}
            ${o.tp.testTaken ? statusPill(band) : '<span class="status-pill neutral"><span class="sp-dot"></span>Not tested</span>'}
          </div>
          <div class="cl-topic">${esc(o.tp.title)}</div>
          <div class="cl-desc">${esc(blurb)}</div>
          <div class="cl-actions">
            <button class="btn btn-sm" data-progress-topic="${esc(o.tp.id)}" data-prog="${esc(o.p.id)}">Practise</button>
            <button class="btn btn-sm btn-primary" data-test-topic="${esc(o.tp.id)}" data-prog="${esc(o.p.id)}">${o.tp.testTaken ? 'Re-test' : 'Test'}</button>
          </div>
        </div>`;
    };

    const weakSection = `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">Fix These First</h2>
          <span class="section-sub">${weak.length} weak topic${weak.length === 1 ? '' : 's'} - the cheapest points to recover</span>
        </div>
        ${weakFirst.length
          ? `<div class="cl-grid">${weakFirst.map(w => card({ tp: w.topic, p: w.program }, true)).join('')}</div>`
          : emptyState('💪', 'Nothing weak right now',
              'No topic is below its pass mark. Untested topics are listed below instead.',
              '<button class="btn btn-primary" data-nav-to="strong">See your strong areas</button>')}
      </section>`;

    const learnSection = learnNext.length ? `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">Learn Next</h2>
          <span class="section-sub">Most important unfinished topics in ${esc(focus.name)}</span>
        </div>
        <div class="cl-grid">${learnNext.map(o => card(o, false)).join('')}</div>
      </section>` : '';

    const untestedSection = untested.length ? `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">Never Tested</h2>
          <span class="section-sub">${untested.length} topic${untested.length === 1 ? '' : 's'} with no score at all</span>
        </div>
        <div class="cl-grid">${untested.slice(0, 8).map(o => card(o, true)).join('')}</div>
        ${untested.length > 8 ? `<div class="section-head" style="margin-top:var(--sp-4);justify-content:center">
          <button class="btn btn-sm" data-nav-to="search">Search all topics</button>
        </div>` : ''}
      </section>` : '';

    return weakSection + learnSection + untestedSection;
  }

  /* ============================================================
     STRONG AREAS
     ============================================================ */
  function renderStrong() {
    const all = [];
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (tp.testTaken && tp.testScore != null && tp.passed) {
        all.push({ topic: tp, program: p, score: tp.testScore });
      }
    }));
    all.sort((a, b) => b.score - a.score);

    if (!all.length) {
      return `<section class="section">${emptyState(
        '💪', 'No strong areas yet',
        'A topic becomes strong once you pass its test. Take your first topic test and the list will build itself.',
        '<button class="btn btn-primary" data-nav-to="practice">Go to practice</button>'
      )}</section>`;
    }

    const avg = Math.round(all.reduce((a, x) => a + x.score, 0) / all.length);
    const best = all[0];

    // Grouped by skill so a strong area reads as a strength of that subject,
    // not a flat leaderboard of unrelated topic names.
    const byProg = {};
    all.forEach(x => {
      if (!byProg[x.program.id]) byProg[x.program.id] = { p: x.program, rows: [] };
      byProg[x.program.id].rows.push(x);
    });

    const summary = `
      <section class="section">
        <div class="mot-row">
          <div class="mot-cell"><span class="mot-icon" aria-hidden="true">🏆</span><div><div class="mot-v">${best.score}%</div><div class="mot-l">Best score</div></div></div>
          <div class="mot-cell"><span class="mot-icon" aria-hidden="true">📊</div><div><div class="mot-v">${avg}%</div><div class="mot-l">Average of strong</div></div></div>
          <div class="mot-cell"><span class="mot-icon" aria-hidden="true">✅</div><div><div class="mot-v">${all.length}</div><div class="mot-l">Topics passed</div></div></div>
          <div class="mot-cell"><span class="mot-icon" aria-hidden="true">🧩</span><div><div class="mot-v">${Object.keys(byProg).length}</div><div class="mot-l">Skills covered</div></div></div>
        </div>
      </section>`;

    const groups = Object.values(byProg).map(g => `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">${progIcon(g.p)} ${esc(g.p.name)}</h2>
          <span class="section-sub">${g.rows.length} topic${g.rows.length === 1 ? '' : 's'} passing · pass mark ${g.p.passingScore || 70}%</span>
        </div>
        <div class="fa-list">
          ${g.rows.map(x => {
            const band = scoreBand(x.score, x.program.passingScore || 70);
            return `
              <div class="fa-item sev-high">
                <div class="fa-rail" aria-hidden="true"></div>
                <div class="fa-main">
                  <div class="fa-title">${esc(x.topic.title)}</div>
                  <div class="fa-meta">${esc(LD.STATUS_META[x.topic.status] ? LD.STATUS_META[x.topic.status].label : x.topic.status)}</div>
                </div>
                ${statusPill(band)}
                <div class="fa-score">${x.score}<span class="fs-suffix">%</span></div>
                <div class="fa-action">
                  <button class="btn btn-sm" data-test-topic="${esc(x.topic.id)}" data-prog="${esc(x.program.id)}">Re-test</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      </section>`).join('');

    return summary + groups;
  }

  /* ============================================================
     PROFILE - who you are in this app, and what you have done
     ============================================================ */
  function renderProfile() {
    const stats = LD.overallStats();
    const st = LD.studyStreak();
    const allTests = LD.state.testHistory.concat(LD.state.weeklyTests);
    const avgPct = allTests.length ? Math.round(allTests.reduce((a, t) => a + (t.percentage || 0), 0) / allTests.length) : null;
    const weak = LD.weakTopics();
    const strong = LD.strongTopics(5);

    const firstTest = allTests.length
      ? allTests.map(t => t.timestamp).sort()[0]
      : null;

    const facts = [
      ['Study streak', st + (st === 1 ? ' day' : ' days')],
      ['Skills tracked', stats.totalPrograms],
      ['Topics mastered', stats.doneTopics + ' of ' + stats.totalTopics],
      ['Tests taken', allTests.length],
      ['Average score', avgPct == null ? 'No tests yet' : avgPct + '%'],
      ['Strong areas', strong.length ? 'Top score ' + strong[0].score + '%' : 'None yet'],
      ['Weak areas', weak.length ? weak.length + ' to re-test' : 'All clear'],
      ['First activity', firstTest ? firstTest.slice(0, 10) : 'Not started']
    ];

    return `
      <section class="section">
        <div class="card">
          <div class="flex-between">
            <div style="display:flex;align-items:center;gap:var(--sp-4)">
              <div class="avatar" style="width:52px;height:52px;flex:0 0 52px;font-size:19px">LD</div>
              <div>
                <div style="font-size:var(--fs-h2);font-weight:700">Local Learner</div>
                <div class="text-muted text-small">All data is stored locally in this browser</div>
              </div>
            </div>
            <button class="btn" data-nav-to="settings">Settings</button>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">At a Glance</h2></div>
        <div class="mot-row">
          ${facts.map(([l, v]) => `
            <div class="mot-cell">
              <div><div class="mot-v" style="font-size:var(--fs-h3);font-weight:700">${esc(String(v))}</div>
              <div class="mot-l">${esc(l)}</div></div>
            </div>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Your Data</h2></div>
        <div class="card">
          <p class="text-muted text-small" style="line-height:1.6;margin-bottom:var(--sp-4)">
            Nothing is uploaded anywhere. Export a backup before clearing your browser data, and import it on another device to move your progress across.
          </p>
          <div class="cl-actions" style="max-width:420px">
            <button class="btn" data-export>Export backup</button>
            <button class="btn" data-import>Import backup</button>
          </div>
        </div>
      </section>`;
  }

  /* ============================================================
     PROGRAMS PAGE (list + detail)
     ============================================================ */
  function renderPrograms() {
    if (currentProgId) {
      const p = LD.state.programs.find(x => x.id === currentProgId);
      if (p) return renderProgramDetail(p);
      currentProgId = null;
    }
    return renderProgramList();
  }

  function renderProgramList() {
    const cards = LD.state.programs.map(p => {
      const pct = LD.completionPercent(p);
      const d = LD.deadlineStatus(p);
      const st = LD.programStatus(p);
      const avg = LD.programTestAverage(p);
      return `
        <div class="program-card">
          <div class="prog-head">
            <div>
              <div class="prog-name">${LD.esc(p.name)}</div>
              <div class="prog-meta">${LD.esc(p.difficulty)} • Start: ${formatDate(p.startDate)}</div>
            </div>
            ${LD.programStatBadge(st)}
          </div>
          <div class="flex-between">
            <span class="text-small text-muted">${LD.countCompleted(p)}/${LD.countTopics(p)} topics</span>
            <b>${pct}%</b>
          </div>
          <div class="progress"><div class="progress-fill ${pct >= 100 ? 'green' : ''}" style="width:${pct}%"></div></div>
          <div class="prog-stats-row mt-8">
            <span>Target: <b>${formatDate(p.targetDate)}</b></span>
            <span>⏳ ${d.days >= 0 ? d.days + (d.days===1?' day':' days') + ' left' : 'overdue'}</span>
          </div>
          <div class="prog-stats-row">
            <span>📝 Test avg: <b>${avg != null ? avg + '%' : '—'}</b></span>
            <span>${UI.deadlineBadge(d)}</span>
          </div>
          <div class="flex-between mt-8">
            <button class="btn btn-primary btn-sm" data-open-prog="${LD.esc(p.id)}">Open</button>
            <button class="btn btn-sm btn-ghost" data-edit-prog="${LD.esc(p.id)}">✏️ Edit</button>
            <button class="btn btn-sm btn-red" data-del-prog="${LD.esc(p.id)}">🗑</button>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="page-header">
        <h1>My Programs</h1>
        <div class="sub">Manage your learning programs and their topics.</div>
      </div>
      <div class="mb-16 flex-between">
        <div></div>
        <button class="btn btn-primary" data-btn-add-program>+ New Program</button>
      </div>
      <div class="grid grid-3">${cards || '<div class="empty-state">No programs yet.</div>'}</div>`;
  }

  function renderProgramDetail(p) {
    const pct = LD.completionPercent(p);
    const done = LD.countCompleted(p);
    const remain = LD.countRemaining(p);
    const d = LD.deadlineStatus(p);
    const avg = LD.programTestAverage(p);
    const clsCard = d.key === 'behind' || d.key === 'critical' || d.key === 'overdue' ? 'behind' : d.key === 'ahead_ish' ? 'ahead_ish' : '';

    // filter bar
    const sortTopics = (topics) => topics.slice().sort((a, b) => {
      const oa = LD.IMPORTANCE_META[a.importance].order;
      const ob = LD.IMPORTANCE_META[b.importance].order;
      return oa - ob;
    });

    const topicRows = sortTopics(p.topics).map(tp => {
      const m = LD.STATUS_META[tp.status];
      const pass = p.passingScore || 70;
      const testInfo = !tp.testTaken ? '<span class="badge badge-gray">Test: Not Taken</span>'
        : tp.passed ? `<span class="badge badge-green">Test: ${tp.testScore}% ✅</span>`
        : `<span class="badge badge-red">Test: ${tp.testScore}% 🔁 Revise</span>`;
      const revInfo = tp.revisionRequired ? '<span class="badge badge-red">Revision Required</span>' : (tp.testTake && tp.passed) || tp.testTaken ? '<span class="badge badge-green">No Revision Needed</span>' : '';

      const isMust = tp.importance === I.MUST;
      return `
        <div class="topic-row ${isMust ? 'highlight' : ''} ${LD.isTopicDone(tp) ? 'done' : ''}">
          <div class="topic-title">
            ${LD.esc(tp.title)}
            ${isMust ? '<span class="badge badge-yellow" style="margin-left:6px">⭐</span>' : ''}
          </div>
          <div class="flex-center" style="gap:6px;flex-wrap:wrap">
            ${UI.impBadge(tp.importance)}
            ${UI.statusBadge(tp.status)}
            ${testInfo}
            ${revInfo}
          </div>
          <div class="actions">
            ${tp.status !== S.MASTERED ? `<button class="btn btn-sm" data-progress-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">${tp.status === S.NOT_STARTED ? 'Start' : tp.status === S.LEARNING ? 'Practice' : 'Practice'}</button>` : ''}
            <button class="btn btn-sm btn-primary" data-test-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">📝 Test</button>
            ${tp.testTaken ? `<button class="btn btn-sm btn-green" data-retest-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">↻ Retake</button>` : ''}
          </div>
        </div>`;
    }).join('');

    return `
      <div class="page-header flex-between">
        <div>
          <button class="btn btn-sm btn-ghost" data-back-programs>← All Programs</button>
          <h1 style="margin-top:8px">${LD.esc(p.name)}</h1>
          <div class="sub">${LD.esc(p.difficulty)} • ${formatDate(p.startDate)} → ${formatDate(p.targetDate)} • ${p.days} days</div>
        </div>
        <div class="flex-center" style="gap:8px">
          <button class="btn btn-sm" data-edit-prog="${LD.esc(p.id)}">✏️ Edit Program</button>
          <button class="btn btn-sm" data-notes-view="${LD.esc(p.id)}">📚 Read Notes</button>
          <button class="btn btn-sm btn-primary" data-open-summary="${LD.esc(p.id)}">📖 Final Summary</button>
        </div>
      </div>

      <div class="grid grid-4 mb-16" style="gap:16px">
        <div class="card">
          <div class="card-title">Progress</div>
          <div class="flex-between mb-8"><span class="text-muted text-small">${done}/${p.topics.length} topics</span><b>${pct}%</b></div>
          <div class="progress"><div class="progress-fill ${pct>=100?'green':''}" style="width:${pct}%"></div></div>
        </div>
        <div class="card">
          <div class="card-title">Remaining</div>
          <div class="stat-value">${remain}</div>
          <div class="text-muted text-small">topics left</div>
        </div>
        <div class="card">
          <div class="card-title">Test Average</div>
          <div class="stat-value">${avg != null ? avg + '%' : '—'}</div>
          <div class="text-muted text-small">across topic tests</div>
        </div>
        <div class="card">
          <div class="card-title">Deadline</div>
          <div class="text-muted text-small">${d.days >= 0 ? d.days + ' days remaining' : Math.abs(d.days) + ' days overdue'}</div>
          <div class="text-muted text-small mb-8">${d.remaining} topics • ≈ ${d.required.toFixed(1)}/day</div>
          ${UI.deadlineBadge(d)}
        </div>
      </div>

      <section class="card deadline-card ${clsCard} mb-16">
        <div class="card-title">🗓️ Schedule Tracking</div>
        <div class="grid grid-2" style="gap:14px">
          <div>
            <div class="text-muted text-small">Days remaining</div>
            <div class="stat-value">${d.days >= 0 ? d.days : '0'}</div>
            <div class="text-muted text-small">on ${formatDate(p.targetDate)}</div>
          </div>
          <div>
            <div class="text-muted text-small">Required pace</div>
            <div class="stat-value">≈ ${d.required.toFixed(1)}</div>
            <div class="text-muted text-small">topics per day (${d.remaining} topics / ${Math.max(1,d.days)} days)</div>
          </div>
        </div>
        <div class="mt-8">${UI.deadlineBadge(d)}</div>
      </section>

      <div class="flex-between mb-12">
        <h2 style="font-size:18px">Topics (${p.topics.length})</h2>
        <button class="btn btn-sm" data-manage-topics="${LD.esc(p.id)}">⚙️ Manage Topics</button>
      </div>
      <div class="topic-list">${topicRows}</div>`;
  }

  /* ============================================================
     ROADMAP PAGE
     A real path built from saved progress, not a static poster.
     Every number below comes from LD.state, the authored notes or
     the question bank - nothing here is invented.
     ============================================================ */

  /* Roadmap status vocabulary. Deliberately separate from LD.STATUS,
     which describes what you did to a topic. This describes where the
     topic sits on the path, which is what the user is reading. */
  const RM_STATUS = {
    completed:      { key: 'completed',      label: 'Completed',        dot: 'var(--green)',  text: 'var(--green-text)' },
    current:        { key: 'current',        label: 'Currently Learning', dot: 'var(--blue)', text: 'var(--blue-text)' },
    needs_practice: { key: 'needs_practice', label: 'Needs Practice',   dot: 'var(--yellow)', text: 'var(--yellow-text)' },
    weak:           { key: 'weak',           label: 'Needs Work',       dot: 'var(--red)',    text: 'var(--red-text)' },
    not_started:    { key: 'not_started',    label: 'Not Started',      dot: 'var(--slate)',   text: 'var(--muted)' },
    locked:         { key: 'locked',         label: 'Locked',           dot: 'var(--slate)',   text: 'var(--muted)' }
  };

  /* The learning loop this page is teaching. Rendered as a strip so the
     roadmap reads as a method, not a checklist. */
  const RM_PHASES = [
    { key: 'start',    label: 'Start',    icon: '●' },
    { key: 'learn',    label: 'Learn',    icon: '◉' },
    { key: 'practice', label: 'Practice', icon: '◆' },
    { key: 'test',     label: 'Test',     icon: '◈' },
    { key: 'analyze',  label: 'Analyse',  icon: '◐' },
    { key: 'improve',  label: 'Improve',  icon: '◑' },
    { key: 'master',   label: 'Master',   icon: '★' }
  ];

  /* Real question-pool size for a topic, straight from the bank that
     actually builds the test. Returns 0 when the topic has no authored
     questions, so the UI can say so rather than inventing a number. */
  function rmQuestionCount(topicId) {
    const bank = window.QUESTION_BANK;
    if (!bank) return 0;
    const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const want = norm(topicId);
    let n = 0;
    Object.keys(bank).forEach(k => { if (norm(k) === want) n += bank[k].length; });
    return n;
  }

  /* How far along one topic actually is, 0-100. Built from real state:
     a passed test is the only thing that can complete a topic, and the
     journey through learning/practiced gives partial credit before that. */
  function rmTopicPercent(tp) {
    if (LD.isTopicDone(tp)) return 100;
    const s = tp.status;
    if (s === LD.STATUS.PRACTICED) return 65;
    if (s === LD.STATUS.LEARNING) return 35;
    return 0;
  }

  /* Flatten every programme into one ordered path. Order is the same
     beginner -> advanced sequence the old roadmap used, so skills do
     not move around between visits. */
  function rmOrderedPrograms() {
    const order = ['html', 'css', 'js', 'git', 'react', 'node', 'next', 'dsa', 'sql'];
    const found = order.map(id => LD.state.programs.find(p => p.id === id)).filter(Boolean);
    const rest = LD.state.programs.filter(p => order.indexOf(p.id) === -1);
    return found.concat(rest);
  }

  /* Build the whole path. Locking rule: inside a skill the first topic
     that is not finished is the frontier and stays open; anything after
     it is locked, UNLESS the learner already has real progress on it -
     locking work someone has actually done would be a lie. */
  function rmBuildPath() {
    const groups = [];

    rmOrderedPrograms().forEach(p => {
      const topics = p.topics.slice().sort((a, b) => {
        const oa = (LD.IMPORTANCE_META[a.importance] || { order: 9 }).order;
        const ob = (LD.IMPORTANCE_META[b.importance] || { order: 9 }).order;
        if (oa !== ob) return oa - ob;
        return (a.order || 0) - (b.order || 0);
      });

      const pass = p.passingScore || 70;
      const firstOpen = topics.findIndex(tp => !LD.isTopicDone(tp));
      const nodes = topics.map((tp, i) => {
        const note = LD.getTopicNote(p.id, tp.title);
        const qCount = rmQuestionCount(tp.id);
        const hasProgress = rmTopicPercent(tp) > 0;
        const beyondFrontier = firstOpen !== -1 && i > firstOpen;
        const locked = beyondFrontier && !hasProgress;

        let st;
        if (LD.isTopicDone(tp)) st = RM_STATUS.completed;
        else if (tp.revisionRequired) st = RM_STATUS.weak;
        else if (tp.testTaken && tp.testScore != null && !tp.passed) st = RM_STATUS.needs_practice;
        else if (locked) st = RM_STATUS.locked;
        else if (hasProgress) st = RM_STATUS.current;
        else st = RM_STATUS.not_started;

        // A failed test on the frontier topic is what needs practice now,
        // so it stays "current" rather than being demoted out of view.
        if (st === RM_STATUS.needs_practice && !beyondFrontier) st = RM_STATUS.needs_practice;

        return {
          tp, prog: p, note, qCount, status: st,
          pct: rmTopicPercent(tp),
          pass, index: i,
          keyPoints: (note && note.keyPoints) || [],
          seq: groups.length && groups[groups.length - 1].skillId === p.id
            ? groups[groups.length - 1].nodes.length + 1
            : 1
        };
      });

      groups.push({
        skillId: p.id,
        skill: p.name,
        prog: p,
        icon: p.icon || '',
        difficulty: p.difficulty,
        nodes,
        pct: LD.completionPercent(p)
      });
    });

    groups.forEach(g => { g.stats = rmSkillStats(g.prog, g.nodes); });

    return groups;
  }

  /* Core topics come from the importance metadata that already orders
     every topic. IMPORTANCE.MUST is authored as the essentials of the
     course, so it is what "core" means here - nothing extra is invented.
     A course that marks nothing as MUST has no core list rather than a
     guessed one. */
  function rmIsCore(tp) {
    return tp.importance === I.MUST;
  }

  /* Language-level numbers. The completion figures come from the data
     layer (countCompleted / completionPercent) so the roadmap can never
     disagree with the dashboard, and the extra buckets are counted off
     the same nodes the path is built from. */
  function rmSkillStats(p, nodes) {
    const total = nodes.length;
    const completed = nodes.filter(n => LD.isTopicDone(n.tp)).length;
    const byKey = k => nodes.filter(n => n.status.key === k).length;
    const coreNodes = nodes.filter(n => rmIsCore(n.tp));
    const coreDone = coreNodes.filter(n => LD.isTopicDone(n.tp)).length;
    const coreWeak = coreNodes.filter(n => n.status.key === 'weak' || n.status.key === 'needs_practice').length;
    const testAvg = LD.programTestAverage(p);
    const summary = LD.finalSummary(p);

    /* "Mastered" is a claim about the whole language, so it needs every
       topic done AND every outstanding test cleared, which is what
       finalSummary().isComplete already means. Completing some topics
       earns "Nearly Complete", never "Mastered".
       Ordered from most to least earned so the first match wins. */
    const touched = completed > 0
      || byKey('current') > 0 || byKey('needs_practice') > 0 || byKey('weak') > 0;
    let level;
    if (summary.isComplete) {
      level = { key: 'mastered', label: 'Mastered' };
    } else if (completed >= total && total > 0) {
      level = { key: 'finishing', label: 'Topics Done · Tests Outstanding' };
    } else if (completed / total >= 0.8) {
      level = { key: 'nearly', label: 'Nearly Complete' };
    } else if (touched) {
      level = { key: 'learning', label: 'Currently Learning' };
    } else {
      level = { key: 'not_started', label: 'Not Started' };
    }

    return {
      total,
      completed,
      remaining: total - completed,
      current: byKey('current') + byKey('not_started'),
      needsPractice: byKey('needs_practice') + byKey('weak'),
      locked: byKey('locked'),
      notStarted: byKey('not_started'),
      pct: total ? Math.round((completed / total) * 100) : 0,
      coreTotal: coreNodes.length,
      coreDone,
      coreWeak,
      testAvg,
      testedCount: p.topics.filter(tp => tp.testTaken && tp.testScore != null).length,
      missingTests: summary.missingTests,
      level,
      isComplete: summary.isComplete
    };
  }

  /* Flat header counts, all derived. */
  function rmTotals(groups) {
    const all = groups.reduce((acc, g) => acc.concat(g.nodes), []);
    const by = (k) => all.filter(n => n.status.key === k).length;
    const completed = by('completed');
    const pct = all.length ? Math.round((completed / all.length) * 100) : 0;
    const currentNode = all.find(n => n.status.key === 'current') || all.find(n => n.status.key === 'not_started') || null;
    return {
      total: all.length,
      completed,
      current: currentNode,
      remaining: all.length - completed,
      inProgress: by('current'),
      needsPractice: by('needs_practice') + by('weak'),
      locked: by('locked'),
      notStarted: by('not_started'),
      pct
    };
  }

  /* ============================================================
     QUICK REVISION SUMMARY
     Everything below is a read of state the user already has: the topic
     flags written by progressTopic/startTopicTest, the saved test
     attempts, and the importance metadata. Nothing here is hardcoded and
     no bucket is invented - a topic lands in exactly one bucket because
     the tests decide first and the fallbacks only apply to untested work.
     ============================================================ */

  /* The buckets, worst-needed first, so the eye lands on the thing to do.
     rmRevision() assigns each topic to exactly one of these, walking the
     list in order and stopping at the first match, so the counts always
     add up to the topic total and no topic is double-counted.
       weak    - revisionRequired, which only a real failed test sets
       revise  - practice done or a test failed, but not yet cleared
       learning- work started, nothing tested
       strong  - LD.isTopicDone, i.e. a passing test
       locked  - untouched, behind the frontier */
  const RM_REVISION = [
    { key: 'weak',     label: 'Weak',               icon: '🔴', color: 'var(--red)',    note: 'Tested below the pass mark',
      match: n => n.status.key === 'weak',
      sort:  (a, b) => (a.tp.testScore ?? -1) - (b.tp.testScore ?? -1) },
    { key: 'revise',   label: 'Needs Revision',     icon: '🟡', color: 'var(--yellow)', note: 'Practised, not yet passed',
      match: n => n.status.key === 'needs_practice'
        || (n.status.key === 'current' && (n.tp.completions || 0) > 0),
      sort:  (a, b) => (a.tp.testScore ?? 101) - (b.tp.testScore ?? 101) },
    { key: 'learning', label: 'Currently Learning', icon: '🔵', color: 'var(--blue)',   note: 'Started, not finished',
      match: n => n.status.key === 'current',
      sort:  () => 0 },
    { key: 'strong',   label: 'Know Well',          icon: '🟢', color: 'var(--green)',  note: 'Passed its test',
      match: n => n.status.key === 'completed',
      sort:  (a, b) => (b.tp.testScore ?? 0) - (a.tp.testScore ?? 0) },
    { key: 'locked',   label: 'Not Started Yet',    icon: '⚪', color: 'var(--muted)',  note: 'Locked behind earlier topics',
      match: n => n.status.key === 'locked' || n.status.key === 'not_started',
      sort:  () => 0 }
  ];

  /* Most important topics are per-language (section 14.1), so the quick
     summary reports them as "outstanding core topics" rather than another
     flat list - the same fact is already shown on each skill header. */
  function rmCoreOutstanding(groups) {
    const out = [];
    groups.forEach(g => {
      g.nodes.forEach(n => {
        if (!rmIsCore(n.tp)) return;
        if (LD.isTopicDone(n.tp)) return;
        out.push(n);
      });
    });
    /* Weak core topics first, then by curriculum position so the list
       reads as a sensible order to work through. */
    out.sort((a, b) => {
      const aw = a.status.key === 'weak' ? 0 : a.status.key === 'needs_practice' ? 1 : 2;
      const bw = b.status.key === 'weak' ? 0 : b.status.key === 'needs_practice' ? 1 : 2;
      if (aw !== bw) return aw - bw;
      return a.tp.order - b.tp.order;
    });
    return out;
  }

  /* Recent activity is read from real timestamps: saved test attempts
     first, and lastStudied for topics that were practised but never
     tested. Sorted by date, not by array order. */
  function rmRecentlyStudied(groups, limit) {
    const byId = new Map();
    groups.forEach(g => g.nodes.forEach(n => byId.set(n.tp.id, n)));

    const seen = new Set();
    const rows = [];
    LD.state.testHistory.forEach(r => {
      if (seen.has(r.topicId)) return;           // testHistory is append-ordered
      const n = byId.get(r.topicId);
      if (!n) return;
      seen.add(r.topicId);
      rows.push({ node: n, when: r.timestamp || '', how: 'Tested ' + r.percentage + '%' });
    });
    groups.forEach(g => g.nodes.forEach(n => {
      if (seen.has(n.tp.id) || !n.tp.lastStudied) return;
      seen.add(n.tp.id);
      rows.push({ node: n, when: n.tp.lastStudied, how: 'Practised' });
    }));

    rows.sort((a, b) => (b.when || '').localeCompare(a.when || ''));
    return rows.slice(0, limit || 5);
  }

  /* The whole picture in one object so both the summary and its actions
     read the same numbers. `weak` is pulled straight from LD.weakTopics()
     because that is the existing weak-area calculation. */
  function rmRevision(groups) {
    const all = groups.reduce((acc, g) => acc.concat(g.nodes), []);

    const buckets = RM_REVISION.map(def => {
      const items = all.filter(def.match).sort(def.sort);
      return { key: def.key, label: def.label, icon: def.icon, color: def.color, note: def.note, items, count: items.length };
    });

    /* Partitions must be disjoint. Duplicates would inflate the counts the
       tally prints, so drop any topic a later rule also matched. */
    const seenTopic = new Set();
    buckets.forEach(b => {
      b.items = b.items.filter(n => {
        const id = n.prog.id + '|' + n.tp.id;
        if (seenTopic.has(id)) return false;
        seenTopic.add(id);
        return true;
      });
      b.count = b.items.length;
    });

    /* Topics with low test scores is its own line because it is the one
       signal that is explicitly a score rather than a status: a test was
       taken and it landed under the program's pass mark. */
    const lowScores = LD.weakTopics()
      .slice()
      .sort((a, b) => (a.score ?? 101) - (b.score ?? 101));

    const weak = buckets.find(b => b.key === 'weak');
    const revise = buckets.find(b => b.key === 'revise');
    const core = rmCoreOutstanding(groups);

    /* What to do first: a failed test is the cheapest thing to recover,
       so it outranks work that has not been attempted yet. */
    const next = lowScores[0] || (revise && revise.items[0]) || null;
    const weakNodes = weak.items.concat(revise.items);

    return {
      buckets,
      byKey: k => buckets.find(b => b.key === k),
      total: all.length,
      lowScores,
      coreOutstanding: core,
      coreTotal: groups.reduce((n, g) => n + g.stats.coreTotal, 0),
      coreDone: groups.reduce((n, g) => n + g.stats.coreDone, 0),
      weakCount: weakNodes.length,
      weakNodes,
      recent: rmRecentlyStudied(groups, 5),
      next,
      /* Counted from real attempts, not assumed to be zero. */
      tested: all.filter(n => n.tp.testTaken && n.tp.testScore != null).length,
      avgScore: (function () {
        const s = all.filter(n => n.tp.testTaken && n.tp.testScore != null).map(n => n.tp.testScore);
        return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null;
      })()
    };
  }

  /* One line in a bucket: the topic title, why it is here, and a button
     that opens the existing topic view. The button is a real navigation
     target (progId|topicId), the same attribute the path nodes use. */
  function rmRevisionItem(n, why) {
    return `<li class="rmap-rv-item">
      <button class="rmap-rv-open" type="button" data-rm-open="${esc(n.prog.id)}|${esc(n.tp.id)}"
        aria-label="Open ${esc(n.tp.title)} in ${esc(n.prog.name)}">
        <span class="rmap-rv-title">${esc(n.tp.title)}</span>
        <span class="rmap-rv-why">${esc(why || '')}</span>
      </button>
      <span class="rmap-rv-score">${n.tp.testTaken && n.tp.testScore != null ? n.tp.testScore + '%' : rmTopicPercent(n.tp) + '%'}</span>
    </li>`;
  }

  function rmRevisionWhy(n, bucketKey) {
    if (bucketKey === 'weak') {
      return n.tp.testScore != null
        ? n.prog.name + ' · ' + n.tp.testScore + '% vs ' + n.pass + '% needed'
        : n.prog.name + ' · marked for revision';
    }
    if (bucketKey === 'revise') return n.prog.name + ' · retake to pass';
    if (bucketKey === 'learning') return n.prog.name + ' · ' + rmTopicPercent(n.tp) + '% done';
    if (bucketKey === 'strong') return n.prog.name + ' · passed at ' + n.tp.testScore + '%';
    return n.prog.name + ' · not started';
  }

  function renderQuickRevision(groups) {
    const r = rmRevision(groups);
    const MAX = 4;

    /* Only buckets with something in them are rendered, worst first. A
       bucket with no topics is left out rather than shown as an empty
       heading, which keeps the block short enough to scan. */
    const shown = r.buckets.filter(b => b.count > 0);

    const bucketHTML = shown.map(b => {
      const items = b.items.slice(0, MAX).map(n =>
        rmRevisionItem(n, rmRevisionWhy(n, b.key))
      ).join('');
      /* "+N more" has to land the student on the rest of the list, so each
         bucket maps to the existing status filter that shows it. */
      const filterFor = {
        weak: 'needs_practice',
        revise: 'needs_practice',
        learning: 'in_progress',
        strong: 'completed',
        locked: 'locked'
      };
      const more = b.count > MAX && filterFor[b.key]
        ? `<li class="rmap-rv-more"><button class="rmap-rv-more-btn" data-rm-filter="${filterFor[b.key]}">+${b.count - MAX} more</button></li>`
        : '';
      return `
        <section class="rmap-rv-bucket" style="--rv:${b.color}">
          <header class="rmap-rv-head">
            <span class="rmap-rv-dot" aria-hidden="true">${b.icon}</span>
            <h3 class="rmap-rv-label">${esc(b.label)}</h3>
            <span class="rmap-rv-n">${b.count}</span>
          </header>
          <p class="rmap-rv-note">${esc(b.note)}</p>
          <ul class="rmap-rv-list">${items}${more}</ul>
        </section>`;
    }).join('');

    /* Low test scores are ranked separately because they cross languages:
       the score is the fact, and the topic it belongs to is the way in.
       Node lookups are resolved from a map, not a scan per row. */
    const nodeById = new Map();
    groups.forEach(g => g.nodes.forEach(n => nodeById.set(n.tp.id, n)));

    const lowHTML = r.lowScores.length
      ? `<section class="rmap-rv-side">
           <header class="rmap-rv-head">
             <span class="rmap-rv-dot" aria-hidden="true">📉</span>
             <h3 class="rmap-rv-label">Low Test Scores</h3>
             <span class="rmap-rv-n">${r.lowScores.length}</span>
           </header>
           <p class="rmap-rv-note">${r.tested} topic${r.tested === 1 ? '' : 's'} tested${r.avgScore != null ? ' · average ' + r.avgScore + '%' : ''}</p>
           <ul class="rmap-rv-list">
             ${r.lowScores.slice(0, MAX).map(w => {
               const n = nodeById.get(w.topic.id);
               if (!n) return '';
               return rmRevisionItem(n, w.program.name + ' · needs ' + (w.program.passingScore || 70) + '%');
             }).join('')}
             ${r.lowScores.length > MAX ? `<li class="rmap-rv-more"><button class="rmap-rv-more-btn" data-rm-filter="needs_practice">+${r.lowScores.length - MAX} more</button></li>` : ''}
           </ul>
         </section>`
      : `<section class="rmap-rv-side rmap-rv-side-clear">
           <header class="rmap-rv-head">
             <span class="rmap-rv-dot" aria-hidden="true">📉</span>
             <h3 class="rmap-rv-label">Low Test Scores</h3>
           </header>
           <p class="rmap-rv-note">${r.tested
             ? 'No test has come in below its pass mark. Average so far: ' + r.avgScore + '%.'
             : 'No tests taken yet, so there are no scores to rank.'}</p>
         </section>`;

    const recentHTML = r.recent.length
      ? `<section class="rmap-rv-side">
           <header class="rmap-rv-head">
             <span class="rmap-rv-dot" aria-hidden="true">🕘</span>
             <h3 class="rmap-rv-label">Recently Studied</h3>
             <span class="rmap-rv-n">${r.recent.length}</span>
           </header>
           <p class="rmap-rv-note">From your saved test history</p>
           <ul class="rmap-rv-list">
             ${r.recent.map(row => `
               <li class="rmap-rv-item">
                 <button class="rmap-rv-open" type="button" data-rm-open="${esc(row.node.prog.id)}|${esc(row.node.tp.id)}"
                   aria-label="Open ${esc(row.node.tp.title)}">
                   <span class="rmap-rv-title">${esc(row.node.tp.title)}</span>
                   <span class="rmap-rv-why">${esc(row.how)}${row.when ? ' · ' + esc(row.when.slice(0, 10)) : ''}</span>
                 </button>
               </li>`).join('')}
           </ul>
         </section>`
      : '';

    /* Core topics are per-language, so this strip is grouped by the
       language they belong to and reuses the same numbers as each skill
       header. Nothing is marked core here that data.js did not. */
    const coreHTML = r.coreOutstanding.length
      ? `<section class="rmap-rv-core">
           <header class="rmap-rv-head">
             <span class="rmap-rv-dot" aria-hidden="true">⭐</span>
             <h3 class="rmap-rv-label">Core Topics Outstanding</h3>
             <span class="rmap-rv-n">${r.coreDone} / ${r.coreTotal} done</span>
           </header>
           <p class="rmap-rv-note">Topics marked <em>Must Learn</em> in the curriculum, still to complete</p>
           <ul class="rmap-rv-core-list">
             ${groups.map(g => {
               const core = g.nodes.filter(n => rmIsCore(n.tp));
               if (!core.length) return '';
               const done = core.filter(n => LD.isTopicDone(n.tp)).length;
               const open = core.filter(n => !LD.isTopicDone(n.tp)).slice(0, 3);
               return `<li class="rmap-rv-core-row">
                 <span class="rmap-rv-core-lang">${esc(g.skill)}</span>
                 <span class="rmap-rv-core-count">${done}/${core.length}</span>
                 ${open.map(n => `<button class="rmap-rv-core-chip" data-rm-open="${esc(g.prog.id)}|${esc(n.tp.id)}">${esc(n.tp.title)}</button>`).join('')}
               </li>`;
             }).join('')}
           </ul>
         </section>`
      : '';

    /* Actions are wired to real handlers: Revise Now opens the topic the
       scores point at, Practice Weak Topics filters the path below to
       exactly the work that needs doing. */
    const nextTitle = r.next ? r.next.topic.title : null;
    const actions = `
      <div class="rmap-rv-actions">
        ${r.next ? `
          <button class="btn btn-primary" data-rm-revise-now>⚡ Revise Now — ${esc(r.next.topic.title)}</button>
          <button class="btn" data-prog="${esc(r.next.program.id)}" data-test-topic="${esc(r.next.topic.id)}">Retake test</button>`
          : `<button class="btn" disabled title="Nothing needs revising right now">⚡ Revise Now</button>`}
        ${r.weakCount
          ? `<button class="btn" data-rm-practice-weak="1">✏️ Practice Weak Topics (${r.weakCount})</button>`
          : ''}
      </div>`;

    /* Two separate numbers because they are different facts: how many
       topics a test has actively marked weak, and how many more are
       worked on but not yet cleared. Collapsing them would hide which
       is which. */
    const tally = `
      <div class="rmap-rv-tally">
        <span><b>${r.byKey('strong').count}</b> know well</span>
        <span><b>${r.byKey('learning').count}</b> learning</span>
        <span><b>${r.byKey('weak').count}</b> weak</span>
        <span><b>${r.byKey('revise').count}</b> to revise</span>
        <span><b>${r.total}</b> topics tracked</span>
      </div>`;

    return `
      <section class="rmap-rv" aria-labelledby="rmap-rv-title">
        <header class="rmap-rv-top">
          <div>
            <h2 class="rmap-rv-h" id="rmap-rv-title">Quick Revision</h2>
            <p class="rmap-rv-sub">Calculated from your progress, tests and practice. Pick any topic to open it.</p>
          </div>
          ${tally}
        </header>
        ${actions}
        <div class="rmap-rv-grid">
          <div class="rmap-rv-buckets">${bucketHTML}</div>
          <div class="rmap-rv-sides">${lowHTML}${recentHTML}</div>
        </div>
        ${coreHTML}
      </section>`;
  }

  /* The single most useful thing to do next, from real test scores. */
  function rmRecommendedFocus() {
    const weak = LD.weakTopics();
    if (!weak.length) return null;
    const w = weak[0];
    return {
      topic: w.topic,
      program: w.program,
      score: w.score,
      reason: w.topic.testScore == null
        ? 'This topic is marked as needing revision.'
        : 'Based on your recent test performance, this topic needs more practice.'
    };
  }

  /* Roadmap view state - filters survive a re-render but not a reload. */
  let rmFilter = 'all';
  let rmSkill = 'all';

  function rmStatusFilterCount(groups, key) {
    const all = groups.reduce((acc, g) => acc.concat(g.nodes), []);
    if (key === 'all') return all.length;
    if (key === 'completed') return all.filter(n => n.status.key === 'completed').length;
    if (key === 'in_progress') {
      return all.filter(n => n.status.key === 'current' || n.status.key === 'not_started').length;
    }
    if (key === 'needs_practice') {
      return all.filter(n => n.status.key === 'needs_practice' || n.status.key === 'weak').length;
    }
    if (key === 'locked') return all.filter(n => n.status.key === 'locked').length;
    return 0;
  }

  /* One node on the path. Colour is carried by the rail, the badge and the
     progress bar only - the card itself stays white so the page reads calm. */
  /* LANGUAGE -> SKILL header (section 14). Shows the language as a parent
     node with its real topic roll-up underneath: total, completed, current,
     needing practice and locked, plus the core-topic count and the test
     average that the level label is derived from. */
  function rmSkillHeader(g) {
    const s = g.stats;
    const coreNodes = g.nodes.filter(n => rmIsCore(n.tp));
    const otherCount = s.total - s.coreTotal;

    const stats = [
      { v: s.completed + ' / ' + s.total, l: 'Topics Completed' },
      { v: s.current, l: 'Current' },
      { v: s.needsPractice, l: 'Needing Practice' },
      { v: s.locked, l: 'Locked' }
    ];

    /* Core topics are listed as chips so the difference between a core and
       an ordinary topic is visible on the page, not just in the counts. */
    const coreChips = coreNodes.length
      ? `<div class="rmap-core">
           <div class="rmap-core-l">
             <span class="rmap-core-tag">⭐ Core Topics</span>
             <span class="rmap-core-n">${s.coreDone} / ${s.coreTotal} completed</span>
             ${otherCount ? `<span class="rmap-core-n rmap-core-n-dim">+ ${otherCount} other topics</span>` : ''}
           </div>
           <ul class="rmap-core-list">
             ${coreNodes.map(n => {
               const done = LD.isTopicDone(n.tp);
               const weak = n.status.key === 'weak' || n.status.key === 'needs_practice';
               return `<li class="rmap-core-item${done ? ' is-done' : ''}${weak ? ' is-weak' : ''}">
                 <button type="button" class="rmap-core-btn" data-rm-open="${esc(g.prog.id)}|${esc(n.tp.id)}"
                   aria-label="${esc(n.tp.title)}, core topic, ${done ? 'completed' : n.status.label}">
                   <span class="rmap-core-mark" aria-hidden="true">${done ? '✓' : (weak ? '!' : '○')}</span>
                   <span class="rmap-core-name">${esc(n.tp.title)}</span>
                   ${n.tp.testScore != null ? `<span class="rmap-core-score">${n.tp.testScore}%</span>` : ''}
                 </button>
               </li>`;
             }).join('')}
           </ul>
         </div>`
      : '';

    const testLine = s.testAvg != null
      ? `Test performance ${s.testAvg}% across ${s.testedCount} test${s.testedCount === 1 ? '' : 's'}`
      : 'No tests taken yet';

    return `
      <header class="rmap-skill-head">
        <div class="rmap-skill-head-top">
          <div>
            <h2 class="rmap-skill-name">${esc(g.skill)}</h2>
            <p class="rmap-skill-meta">${esc(g.difficulty || '')} · ${esc(s.level.label)}</p>
          </div>
          <div class="rmap-skill-pct">
            <span class="rmap-skill-pct-v">${s.pct}<span class="rmap-pctsign">%</span></span>
            <span class="rmap-skill-pct-l">Complete</span>
          </div>
        </div>
        <div class="rmap-skill-bar" role="img" aria-label="${s.pct} percent of ${esc(g.skill)} complete, ${s.completed} of ${s.total} topics">
          <span style="width:${s.pct}%"></span>
        </div>
        <div class="rmap-skill-count">${s.completed} / ${s.total} Topics</div>
        <ul class="rmap-skill-stats">
          ${stats.map(x => `<li class="rmap-skill-stat"><span class="rmap-skill-stat-v">${esc(String(x.v))}</span><span class="rmap-skill-stat-l">${esc(x.l)}</span></li>`).join('')}
        </ul>
        <p class="rmap-skill-tests">${esc(testLine)}${s.missingTests ? ` · ${s.missingTests} topic${s.missingTests === 1 ? '' : 's'} still need a passing test` : ''}</p>
        ${coreChips}
      </header>`;
  }

  function rmNodeHTML(n) {
    const st = n.status;
    const note = n.note;
    const desc = note
      ? note.summary
      : (n.tp.revisionRequired
          ? 'Marked for revision from your last test result.'
          : 'No notes written for this topic yet. Take the test to find out what you know.');

    // Honest counts only: the question pool is real, "lessons" do not exist
    // in this data model so we show the authored key points instead.
    const facts = [];
    if (n.qCount) facts.push('<span class="rmap-fact">' + n.qCount + ' questions</span>');
    if (n.keyPoints.length) facts.push('<span class="rmap-fact">' + n.keyPoints.length + ' key points</span>');
    if (!n.qCount && !n.keyPoints.length) facts.push('<span class="rmap-fact rm-muted">No study material yet</span>');

    let testPill;
    if (!n.tp.testTaken) testPill = '<span class="rmap-pill rmap-pill-muted">Test: not taken</span>';
    else if (n.tp.passed) testPill = '<span class="rmap-pill rmap-pill-ok">Test: ' + n.tp.testScore + '% · passed</span>';
    else testPill = '<span class="rmap-pill rmap-pill-bad">Test: ' + n.tp.testScore + '% · below ' + n.pass + '%</span>';

    const locked = st.key === 'locked';
    const action = locked
      ? '<button class="btn btn-sm" disabled aria-disabled="true">🔒 Locked</button>'
      : n.status.key === 'completed'
        ? '<button class="btn btn-sm" data-rm-open="' + esc(n.prog.id) + '|' + esc(n.tp.id) + '">Review</button>'
        : '<button class="btn btn-sm btn-primary" data-rm-open="' + esc(n.prog.id) + '|' + esc(n.tp.id) + '">'
          + (n.status.key === 'current' ? 'Continue' : n.status.key === 'needs_practice' || n.status.key === 'weak' ? 'Practise' : 'Start')
          + '</button>';

    return `
      <li class="rmap-node rmap-${st.key}" data-rm-open="${esc(n.prog.id)}|${esc(n.tp.id)}" tabindex="0" role="button"
          aria-label="${esc(n.tp.title)}, ${esc(st.label)}, ${n.pct} percent complete">
        <div class="rmap-rail" aria-hidden="true">
          <span class="rmap-dot" style="--dot:${st.dot}">${n.pct >= 100 ? '✓' : (locked ? '🔒' : n.seq)}</span>
        </div>
        <div class="rmap-card">
          <div class="rmap-card-top">
            <div class="rmap-card-head">
              <h3 class="rmap-title">${esc(n.tp.title)}</h3>
              <div class="rmap-badges">
                <span class="rmap-badge" style="--b-dot:${st.dot};--b-text:${st.text}">${st.label}</span>
                ${n.tp.revisionRequired ? '<span class="rmap-badge rmap-badge-rev">Revision required</span>' : ''}
              </div>
            </div>
            <div class="rmap-score">${n.pct}<span class="rmap-pctsign">%</span></div>
          </div>
          <p class="rmap-desc">${esc(desc.length > 190 ? desc.slice(0, 190) + '…' : desc)}</p>
          <div class="rmap-bar" role="img" aria-label="${n.pct} percent complete">
            <span class="rmap-bar-fill" style="width:${n.pct}%;--fill:${st.dot}"></span>
          </div>
          <div class="rmap-meta">
            <span class="rmap-skill">${esc(n.prog.name)}</span>
            ${facts.join('')}
            ${testPill}
          </div>
          <div class="rmap-actions">
            ${action}
          </div>
        </div>
      </li>`;
  }

  function renderRoadmap() {
    const groups = rmBuildPath();
    const t = rmTotals(groups);
    const focus = rmRecommendedFocus();

    /* --- filters --- */
    const statusFilters = [
      { k: 'all', label: 'All' },
      { k: 'in_progress', label: 'In Progress' },
      { k: 'completed', label: 'Completed' },
      { k: 'needs_practice', label: 'Needs Practice' },
      { k: 'locked', label: 'Locked' }
    ];

    const filterChips = statusFilters.map(f => {
      const n = rmStatusFilterCount(groups, f.k);
      const on = rmFilter === f.k;
      return '<button class="rmap-chip' + (on ? ' on' : '') + '" data-rm-filter="' + f.k + '" aria-pressed="' + on + '">'
        + esc(f.label) + ' <span class="rmap-chip-n">' + n + '</span></button>';
    }).join('');

    /* Real skills only - built from state, never hardcoded. */
    const skillOpts = ['<option value="all"' + (rmSkill === 'all' ? ' selected' : '') + '>All skills</option>']
      .concat(LD.state.programs.map(p =>
        '<option value="' + esc(p.id) + '"' + (rmSkill === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'))
      .join('');

    /* --- the path --- */
    const visible = groups.filter(g => rmSkill === 'all' || g.skillId === rmSkill);
    const pathHTML = visible.map(g => {
      const nodes = g.nodes.filter(n => {
        if (rmFilter === 'all') return true;
        if (rmFilter === 'completed') return n.status.key === 'completed';
        if (rmFilter === 'in_progress') return n.status.key === 'current' || n.status.key === 'not_started';
        if (rmFilter === 'needs_practice') return n.status.key === 'needs_practice' || n.status.key === 'weak';
        if (rmFilter === 'locked') return n.status.key === 'locked';
        return true;
      });
      if (!nodes.length) return '';
      return `
        <section class="rmap-skill" aria-label="${esc(g.skill)}">
          ${rmSkillHeader(g)}
          <ol class="rmap-track">${nodes.map(rmNodeHTML).join('')}</ol>
        </section>`;
    }).join('');

    const emptyFilter = visible.some(g => g.nodes.some(n => {
      if (rmFilter === 'all') return true;
      if (rmFilter === 'completed') return n.status.key === 'completed';
      if (rmFilter === 'in_progress') return n.status.key === 'current' || n.status.key === 'not_started';
      if (rmFilter === 'needs_practice') return n.status.key === 'needs_practice' || n.status.key === 'weak';
      if (rmFilter === 'locked') return n.status.key === 'locked';
    })) ? '' : `
      <section class="section">${emptyState(
        '🔍', 'Nothing matches this filter',
        'No topic currently has this status. Clear the filter to see the whole path.',
        '<button class="btn btn-primary" data-rm-filter="all">Show all topics</button>'
      )}</section>`;

    const phases = RM_PHASES.map((p, i) =>
      '<li class="rmap-phase"><span class="rmap-phase-icon" aria-hidden="true">' + p.icon + '</span>'
      + '<span class="rmap-phase-label">' + p.label + '</span></li>'
      + (i < RM_PHASES.length - 1 ? '<li class="rmap-phase-arrow" aria-hidden="true">→</li>' : '')
    ).join('');

      /* Quick Revision sits directly under the header because its whole job
       is to be the first thing read on the page. */
    const quickRevision = renderQuickRevision(groups);

    const focusBanner = focus ? `
      <section class="rmap-focus" role="status">
        <div class="rmap-focus-icon" aria-hidden="true">⚠</div>
        <div class="rmap-focus-body">
          <div class="rmap-focus-title">Recommended Focus — ${esc(focus.topic.title)}</div>
          <p class="rmap-focus-text">${esc(focus.reason)}</p>
          <div class="rmap-focus-meta">${esc(focus.program.name)}${focus.score != null ? ' · last score ' + focus.score + '%' : ''}</div>
        </div>
        <div class="rmap-focus-actions">
          <button class="btn btn-sm btn-primary" data-prog="${esc(focus.program.id)}" data-test-topic="${esc(focus.topic.id)}">Practice now</button>
          <button class="btn btn-sm" data-rm-open="${esc(focus.program.id)}|${esc(focus.topic.id)}">Details</button>
        </div>
      </section>` : `
      <section class="rmap-focus rmap-focus-clear" role="status">
        <div class="rmap-focus-icon" aria-hidden="true">🏆</div>
        <div class="rmap-focus-body">
          <div class="rmap-focus-title">No weak topics right now</div>
          <p class="rmap-focus-text">Every topic you have tested is above its pass mark. Keep the weekly test coming.</p>
        </div>
      </section>`;

    return `
      <section class="rmap-header">
        <div class="rmap-header-top">
          <div>
            <h1 class="rmap-h1">Your Learning Roadmap</h1>
            <p class="rmap-sub">Follow your personalised path from beginner to mastery.</p>
          </div>
          <div class="rmap-ring" role="img" aria-label="${t.pct} percent overall progress">
            <svg viewBox="0 0 88 88" width="88" height="88" aria-hidden="true">
              <circle cx="44" cy="44" r="38" class="rmap-ring-bg"></circle>
              <circle cx="44" cy="44" r="38" class="rmap-ring-fg" style="stroke-dasharray:${(2 * Math.PI * 38).toFixed(1)};stroke-dashoffset:${((2 * Math.PI * 38) * (1 - t.pct / 100)).toFixed(1)}"></circle>
            </svg>
            <span class="rmap-ring-val">${t.pct}<span class="rmap-pctsign">%</span></span>
          </div>
        </div>
        <div class="rmap-stats">
          <div class="rmap-stat"><span class="rmap-stat-v">${t.pct}%</span><span class="rmap-stat-l">Overall progress</span></div>
          <div class="rmap-stat"><span class="rmap-stat-v rmap-v-ok">${t.completed}</span><span class="rmap-stat-l">Completed</span></div>
          <div class="rmap-stat"><span class="rmap-stat-v rmap-v-now">${t.inProgress}</span><span class="rmap-stat-l">In progress</span></div>
          <div class="rmap-stat"><span class="rmap-stat-v rmap-v-warn">${t.needsPractice}</span><span class="rmap-stat-l">Needs practice</span></div>
          <div class="rmap-stat"><span class="rmap-stat-v">${t.remaining}</span><span class="rmap-stat-l">Topics remaining</span></div>
        </div>
        ${t.current ? `
          <div class="rmap-current">
            <span class="rmap-current-l">Current topic</span>
            <button class="rmap-current-v" data-rm-open="${esc(t.current.prog.id)}|${esc(t.current.tp.id)}">${esc(t.current.tp.title)}</button>
            <span class="rmap-current-s">${esc(t.current.prog.name)} · ${t.current.pct}%</span>
          </div>` : ''}
      </section>

      ${quickRevision}

      <ol class="rmap-phases" aria-label="The learning loop">${phases}</ol>

      ${focusBanner}

      <div class="rmap-toolbar">
        <div class="rmap-chips" role="group" aria-label="Filter by status">${filterChips}</div>
        <label class="rmap-skill-filter">
          <span class="sr-only">Filter by skill</span>
          <select id="rm-skill" class="rmap-select">${skillOpts}</select>
        </label>
      </div>

      ${pathHTML || emptyFilter}
    `;
  }

  /* LANGUAGE -> TOPIC -> LESSON -> PRACTICE -> TEST -> ANALYSIS -> REVISION
     (section 14.3). Every step is a real, already-existing action on this
     topic, so the chain reports the state each step is actually in rather
     than acting as decoration. A step that cannot run - no notes written,
     no questions in the bank - is dimmed and says so, instead of being a
     click that goes nowhere. */
  function rmChainSteps(p, tp) {
    const node = rmBuildPath()
      .reduce((acc, g) => acc.concat(g.nodes), [])
      .find(n => n.prog.id === p.id && n.tp.id === tp.id);
    const st = node ? node.status : RM_STATUS.not_started;
    const note = LD.getTopicNote(p.id, tp.title);
    const qCount = rmQuestionCount(tp.id);
    const result = LD.latestTestFor(tp.id, tp.title);
    const wrong = result && result.results
      ? result.results.filter(x => !x.correct).length
      : 0;
    const sessions = tp.completions || 0;

    const steps = [
      { label: 'Topic',      state: st.label, ok: true },
      { label: 'Lesson',     state: note ? 'Written' : 'No notes written', ok: !!note },
      { label: 'Practice',   state: sessions ? sessions + ' session' + (sessions === 1 ? '' : 's') : (note ? 'Ready' : 'No notes yet'), ok: !!note },
      { label: 'Test',       state: qCount ? (tp.testTaken ? tp.testScore + '%' : qCount + ' questions ready') : 'No questions in bank', ok: qCount > 0 },
      { label: 'Analysis',   state: result ? (wrong ? wrong + ' missed' : 'All correct') : 'No result yet', ok: !!result },
      { label: 'Revision',   state: tp.revisionRequired ? 'Recommended' : (LD.isTopicDone(tp) ? 'Not needed' : 'Pending'), ok: !tp.revisionRequired }
    ];

    return steps.map((s, i) => `
      <li class="rmap-chain-step${s.ok ? '' : ' is-off'}${i === steps.length - 1 ? ' is-last' : ''}">
        <span class="rmap-chain-dot" aria-hidden="true">${s.ok ? '✓' : '·'}</span>
        <span class="rmap-chain-label">${esc(s.label)}</span>
        <span class="rmap-chain-state">${esc(s.state)}</span>
      </li>`).join('');
  }

  /* Topic detail. Opens from any node and reuses the existing progress and
     test actions, so nothing new has to be learned to use it. */
  function openRoadmapTopic(progId, topicId) {
    const p = LD.state.programs.find(x => x.id === progId);
    if (!p) return;
    const tp = p.topics.find(x => x.id === topicId);
    if (!tp) return;

    const note = LD.getTopicNote(p.id, tp.title);
    const pass = p.passingScore || 70;
    const st = rmBuildPath()
      .reduce((acc, g) => acc.concat(g.nodes), [])
      .find(n => n.prog.id === p.id && n.tp.id === tp.id);
    const status = st ? st.status : RM_STATUS.not_started;
    const pct = rmTopicPercent(tp);
    const qCount = rmQuestionCount(tp.id);
    const locked = status.key === 'locked';

    const objectives = (note && note.keyPoints && note.keyPoints.length)
      ? note.keyPoints.map(k => '<li>' + esc(k) + '</li>').join('')
      : '<li class="rm-muted">No learning objectives written for this topic yet.</li>';

    /* Strong / weak points are read from the saved test result, not guessed. */
    let result = null;
    for (let i = LD.state.testHistory.length - 1; i >= 0; i--) {
      const r = LD.state.testHistory[i];
      if (r.topicId === tp.id || (r.topicTitle && r.topicTitle === tp.title)) { result = r; break; }
    }
    let strongHTML = '<p class="rm-muted">No test result yet. Take the test to see which points are solid.</p>';
    let weakHTML = '<p class="rm-muted">No test result yet, so there is nothing to fix yet.</p>';
    if (result && result.results && result.results.length) {
      const rows = result.results.map((x, i) => ({
        i, correct: !!x.correct,
        text: (x.q && x.q.q) || ('Question ' + (i + 1))
      }));
      const good = rows.filter(x => x.correct);
      const bad = rows.filter(x => !x.correct);
      strongHTML = good.length
        ? '<ul class="rmap-list">' + good.map(x => '<li>' + esc(x.text) + '</li>').join('') + '</ul>'
        : '<p class="rm-muted">Nothing was correct on this attempt.</p>';
      weakHTML = bad.length
        ? '<ul class="rmap-list">' + bad.map(x => '<li>' + esc(x.text) + '</li>').join('') + '</ul>'
        : '<p class="rm-muted">You answered everything correctly on this attempt.</p>';
    }

    const facts = [
      ['Progress', pct + '%'],
      ['Test', tp.testTaken ? tp.testScore + '%' : 'Not taken'],
      ['Pass mark', pass + '%'],
      ['Questions available', qCount || 'None in bank'],
      ['Status', status.label],
      ['Last studied', tp.lastStudied ? tp.lastStudied.slice(0, 10) : 'Never']
    ];

    /* The path from topic to revision recommendation, each step showing
       the real state it is in. See rmChainSteps for why a step is off. */
    const chainHTML = `
      <div class="rmap-chain">
        <h4 class="rmap-detail-h4">Where this topic sits</h4>
        <ol class="rmap-chain-list">${rmChainSteps(p, tp)}</ol>
      </div>`;

    const body = `
      <div class="rmap-detail">
        <div class="rmap-detail-top">
          <div>
            <span class="rmap-badge" style="--b-dot:${status.dot};--b-text:${status.text}">${status.label}</span>
            <h3 class="rmap-detail-h">${esc(tp.title)}</h3>
            <p class="rmap-detail-sub">${esc(p.name)} · ${esc(tp.importance ? (LD.IMPORTANCE_META[tp.importance] || {}).label || '' : '')}</p>
          </div>
          <div class="rmap-detail-pct">${pct}<span class="rmap-pctsign">%</span></div>
        </div>

        <div class="rmap-bar rmap-bar-lg"><span class="rmap-bar-fill" style="width:${pct}%;--fill:${status.dot}"></span></div>

        <dl class="rmap-facts">
          ${facts.map(f => '<div class="rmap-fact-row"><dt>${esc(f[0])}</dt><dd>${esc(String(f[1]))}</dd></div>').join('')}
        </dl>

        <h4 class="rmap-detail-h4">Description</h4>
        <p class="rmap-detail-p">${esc(note ? note.summary : 'No notes have been written for this topic yet.')}</p>

        <h4 class="rmap-detail-h4">Learning objectives</h4>
        <ul class="rmap-list">${objectives}</ul>

        ${chainHTML}

        ${note && note.example ? '<h4 class="rmap-detail-h4">Example</h4><pre class="rmap-code">' + esc(note.example) + '</pre>' : ''}

        ${note && note.gotchas && note.gotchas.length ? '<h4 class="rmap-detail-h4">Gotchas</h4><ul class="rmap-list rmap-list-warn">' + note.gotchas.map(g => '<li>' + esc(g) + '</li>').join('') + '</ul>' : ''}

        <div class="rmap-two">
          <div>
            <h4 class="rmap-detail-h4">Strong points</h4>
            ${strongHTML}
          </div>
          <div>
            <h4 class="rmap-detail-h4">Weak points</h4>
            ${weakHTML}
          </div>
        </div>
      </div>`;

    /* Every footer button maps to a real existing action. "Practice" opens
       the authored notes, because that is the practice material this data
       model actually has - when a topic has no notes we say so instead of
       pretending there is something to practise. */
    const footer = locked
      ? '<button class="btn" disabled aria-disabled="true">🔒 Locked</button>'
      : '<button class="btn btn-ghost" data-close>Close</button>'
        + '<button class="btn" data-rm-continue="1">▶ Continue Learning</button>'
        + (note
            ? '<button class="btn" data-rm-practice="1">📖 Practice</button>'
            : '<button class="btn" disabled title="No notes written for this topic yet">📖 Practice</button>')
        + '<button class="btn btn-primary" data-prog="' + esc(p.id) + '" data-test-topic="' + esc(tp.id) + '">'
        + (tp.testTaken ? 'Retake test' : 'Take test') + '</button>';

    const overlay = openModal(tp.title, body, footer);

    if (!locked) {
      // Continue Learning reuses the dashboard's own progress action so the
      // roadmap cannot drift from the real learning logic.
      const cont = overlay.querySelector('[data-rm-continue]');
      if (cont) cont.addEventListener('click', () => { progressTopic(p.id, tp.id); closeModal(overlay); });

      const prac = overlay.querySelector('[data-rm-practice]');
      if (prac) prac.addEventListener('click', () => {
        closeModal(overlay);
        // Reuse the dashboard's notes flow: it resolves the programme from
        // the current page, so navigate there first and then open notes.
        navigate('programs', p.id);
        openNotesView(p);
      });
    }
  }


  /* ============================================================
     SCHEDULE PAGE
     Day-by-day + weekly timetable generated from the topic queue
     ============================================================ */
  let schedView = 'weeks';   // 'weeks' | 'days'
  let schedShowPast = false;

  function renderSchedule() {
    const S1 = window.Schedule;
    const plan = S1.buildPlan();
    const { cfg, stats, warnings } = plan;
    const today = LD.todayISO();

    /* ---------- control bar ---------- */
    const controls = `
      <section class="card mb-16 sched-controls">
        <div class="flex-between mb-12">
          <div class="card-title" style="margin:0">⚙️ Plan Settings</div>
          <div class="flex-center" style="gap:8px">
            <button class="btn btn-sm" data-sched-reset>↺ Defaults</button>
            <button class="btn btn-sm" data-sched-print>🖨 Print</button>
          </div>
        </div>
        <div class="sched-ctrl-grid">
          <div class="form-row"><label>Start date</label><input type="date" id="sch-start" value="${LD.esc(cfg.startDate)}"></div>
          <div class="form-row"><label>Cover everything by</label><input type="date" id="sch-end" value="${LD.esc(cfg.endDate)}"></div>
          <div class="form-row"><label>Hours per day</label>
            <input type="number" id="sch-hours" value="${cfg.hoursPerDay}" min="0.5" max="12" step="0.5">
          </div>
          <div class="form-row"><label>Daily start time</label><input type="time" id="sch-time" value="${LD.esc(cfg.startTime)}"></div>
          <div class="form-row"><label>Sunday</label>
            <select id="sch-sunday">
              <option value="test" ${cfg.sundayMode === 'test' ? 'selected' : ''}>🧪 Weekly test + revision</option>
              <option value="study" ${cfg.sundayMode === 'study' ? 'selected' : ''}>📖 Normal study day</option>
              <option value="off" ${cfg.sundayMode === 'off' ? 'selected' : ''}>😴 Day off</option>
            </select>
          </div>
          <div class="form-row"><label>Break between sessions</label>
            <input type="number" id="sch-break" value="${cfg.breakMin}" min="0" max="60" step="5">
          </div>
          <div class="form-row"><label>Queue scope</label>
            <select id="sch-scope">
              <option value="all" ${cfg.includeAdvanced ? 'selected' : ''}>Everything (incl. Advanced)</option>
              <option value="core" ${cfg.includeAdvanced ? '' : 'selected'}>Must + Important only</option>
            </select>
          </div>
          <div class="form-row"><label>Stick to one program</label>
            <input type="number" id="sch-block" value="${cfg.maxBlock}" min="1" max="12">
          </div>
        </div>
      </section>`;

    /* ---------- stat cards ---------- */
    const cards = `
      <div class="stat-grid mb-16">
        <div class="stat-card">
          <div class="stat-icon icon-bg-purple">📚</div>
          <div>
            <div class="stat-value">${stats.remainingTopics}</div>
            <div class="stat-label">Topics Left</div>
            <div class="stat-sub">${stats.totalTasks} scheduled tasks</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon icon-bg-blue">📅</div>
          <div>
            <div class="stat-value">${stats.finishDate ? S1.fmtDateNum(stats.finishDate) : '—'}</div>
            <div class="stat-label">Finishes On</div>
            <div class="stat-sub">${stats.bufferDays != null && stats.bufferDays >= 0
              ? stats.bufferDays + ' days before deadline'
              : 'past ' + LD.esc(cfg.endDate)}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon icon-bg-green">⏱️</div>
          <div>
            <div class="stat-value">${stats.totalHours}h</div>
            <div class="stat-label">Total Study Time</div>
            <div class="stat-sub">${stats.studyDays} study + ${stats.sundayDays} test days</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon icon-bg-yellow">⚡</div>
          <div>
            <div class="stat-value">${S1.fmtDur(stats.avgMinutesPerDay)}</div>
            <div class="stat-label">Avg / Day</div>
            <div class="stat-sub">${cfg.hoursPerDay}h budget · ${cfg.startTime} start</div>
          </div>
        </div>
      </div>`;

    /* ---------- warnings ---------- */
    const warnHTML = warnings.length ? `
      <div class="sched-warn mb-16">
        ${warnings.map(w => `<div class="sched-warn-row ${w.level}"><span>${w.icon}</span><span>${LD.esc(w.text)}</span></div>`).join('')}
        ${stats.overflowTasks > 0 ? fixButtons() : ''}
      </div>` : '';

    /* ---------- per-program progress inside the plan ---------- */
    const byProg = {};
    plan.days.forEach(d => d.sessions.forEach(s => {
      if (!s.progId) return;
      byProg[s.progId] = byProg[s.progId] || { name: s.progName, topics: {}, minutes: 0 };
      byProg[s.progId].topics[s.topicId] = true;
      byProg[s.progId].minutes += s.minutes;
    }));
    const progStrip = Object.keys(byProg).length ? `
      <section class="card mb-16">
        <div class="card-title">🎯 What This Plan Covers</div>
        <div class="sched-prog-grid">
          ${Object.keys(byProg).map(pid => {
            const b = byProg[pid];
            const done = Object.keys(b.topics).length;
            return `<div class="sched-prog">
              <div class="flex-between"><b>${LD.esc(b.name)}</b><span class="text-muted text-small">${done} topic${done !== 1 ? 's' : ''} · ${S1.fmtDur(b.minutes)}</span></div>
            </div>`;
          }).join('')}
        </div>
      </section>` : '';

    /* ---------- today ---------- */
    const todayDay = plan.days.find(d => d.date === today);
    const todayHTML = todayDay ? `<section class="card mb-16 sched-today">${dayCard(todayDay, cfg, true, true)}</section>` : '';

    /* ---------- view toggle ---------- */
    const toggle = `
      <div class="flex-between mb-12">
        <div class="flex-center" style="gap:8px">
          <button class="btn btn-sm ${schedView === 'weeks' ? 'btn-primary' : ''}" data-sched-view="weeks">🗓️ Weekly</button>
          <button class="btn btn-sm ${schedView === 'days' ? 'btn-primary' : ''}" data-sched-view="days">📋 Day by day</button>
        </div>
        <div class="flex-center" style="gap:8px">
          <label class="sf-check sched-past-toggle"><input type="checkbox" id="sch-past" ${schedShowPast ? 'checked' : ''}> Show past days</label>
          <button class="btn btn-sm" data-sched-today>⬆️ Jump to today</button>
        </div>
      </div>`;

    /* ---------- body ---------- */
    let body = '';
    if (!plan.days.length) {
      body = `<div class="empty-state"><div class="big-emoji">🗓️</div>No days in this range. Pick a start date on or before the end date.</div>`;
    } else if (schedView === 'weeks') {
      body = plan.weeks.map(w => weekCard(w, cfg, today, false)).join('');
    } else {
      const list = plan.days.filter(d => schedShowPast || d.date >= today || d === todayDay);
      body = list.map(d => `<div class="mb-12">${dayCard(d, cfg, d.date === today, d.date < today)}</div>`).join('');
    }

    return `
      <div class="page-header">
        <h1>Study Schedule</h1>
        <div class="sub">${LD.esc(S1.fmtDateLong(cfg.startDate))} → ${LD.esc(S1.fmtDateLong(cfg.endDate))} · ${cfg.hoursPerDay}h/day at ${LD.esc(cfg.startTime)} · ${cfg.sundayMode === 'test' ? 'Sunday = weekly test' : cfg.sundayMode === 'off' ? 'Sunday off' : '7-day week'}</div>
      </div>
      ${controls}
      ${cards}
      ${warnHTML}
      ${progStrip}
      ${todayHTML}
      ${toggle}
      <div class="sched-list">${body}</div>`;
  }

  function fixButtons() {
    const S1 = window.Schedule;
    const cfg = S1.getSettings();
    const s = S1.suggestions(cfg);
    let btns = '';
    if (s.hoursFits) btns += `<button class="btn btn-sm btn-primary" data-sched-fix="hours" data-value="${s.hoursPerDay}">⬆️ Go to ${s.hoursPerDay}h/day</button>`;
    if (s.endFits) btns += `<button class="btn btn-sm" data-sched-fix="end" data-value="${s.endDate}">📆 Move deadline to ${LD.esc(S1.fmtDateNum(s.endDate))}</button>`;
    if (cfg.includeAdvanced) btns += `<button class="btn btn-sm" data-sched-fix="scope">✂️ Drop Advanced topics</button>`;
    return `<div class="sched-fix">${btns}</div>`;
  }

  /* ---------- day card ---------- */
  function dayCard(d, cfg, isToday, isPast) {
    const S1 = window.Schedule;
    const title = isToday ? 'Today' : S1.dowName(d.date);
    if (!d.sessions.length) {
      return `
        <div class="sched-day ${isToday ? 'is-today' : ''} ${isPast ? 'is-past' : ''} is-off">
          <div class="sched-day-head">
            <div class="sched-day-date"><b>${LD.esc(title)}</b><span>${LD.esc(S1.fmtDateNum(d.date))}</span></div>
            <span class="badge badge-gray">Rest day</span>
          </div>`;
    }

    const rows = d.sessions.map(s => sessionRow(s, cfg)).join('');
    return `
      <div class="sched-day ${isToday ? 'is-today' : ''} ${isPast ? 'is-past' : ''}">
        <div class="sched-day-head">
          <div class="sched-day-date">
            <b>${LD.esc(title)}</b>
            <span>${LD.esc(S1.fmtDateNum(d.date))}</span>
          </div>
          <div class="sched-day-meta">
            <span>🕒 ${S1.fmtDur(d.minutes)}</span>
            <span>${d.sessions.length} session${d.sessions.length !== 1 ? 's' : ''}</span>
            ${d.isSunday ? '<span class="badge badge-purple">Weekly</span>' : ''}
          </div>
        </div>
        <div class="sched-sessions">${rows}</div>
      </div>`;
  }

  function sessionRow(s, cfg) {
    const S1 = window.Schedule;
    const meta = S1.TASK_META[s.type] || S1.TASK_META.learn;
    const progBadge = s.progId
      ? `<span class="badge ${s.progColor || 'badge-gray'}">${LD.esc(s.progName)}</span>`
      : '<span class="badge badge-purple">' + LD.esc(s.progName || 'Weekly') + '</span>';

    let actions = '';
    if (s.type === 'weekly') {
      actions = `<button class="btn btn-sm btn-primary" data-start-weekly>🧪 Start weekly test</button>`;
    } else if (s.type === 'revision' && !s.topicId) {
      actions = `<button class="btn btn-sm" data-nav-to="weak">⚠️ Open weak topics</button>`;
    } else if (s.topicId) {
      actions = `
        <button class="btn btn-sm" data-progress-topic="${LD.esc(s.topicId)}" data-prog="${LD.esc(s.progId)}" title="Mark studied">▶ Study</button>
        <button class="btn btn-sm btn-primary" data-test-topic="${LD.esc(s.topicId)}" data-prog="${LD.esc(s.progId)}" title="Take the topic test">📝 Test</button>`;
    }

    return `
      <div class="sched-session ${s.done ? 'is-done' : ''}">
        <div class="ss-time">${LD.esc(s.startTime)}<span>–</span>${LD.esc(s.endTime)}</div>
        <div class="ss-main">
          <div class="ss-task">${meta.icon} ${LD.esc(meta.label)} <span class="ss-dur">${s.minutes}m</span></div>
          <div class="ss-topic">${progBadge} <span>${LD.esc(s.topicTitle)}</span> ${s.done ? '<span class="badge badge-green">done</span>' : ''}</div>
        </div>
        <div class="ss-actions">${actions}</div>
      </div>`;
  }

  /* ---------- week card ---------- */
  function weekCard(w, cfg, today, isPast) {
    const S1 = window.Schedule;
    const isCurrent = w.days.some(d => d.date === today);
    const open = isCurrent || w.index === 1;
    const past = w.endDate < today;
    const topics = w.topics.length;
    const pct = Math.min(100, Math.round((w.minutes / Math.max(1, cfg.hoursPerDay * 60 * 7)) * 100));

    return `
      <details class="sched-week ${isCurrent ? 'is-current' : ''} ${past ? 'is-past' : ''}" ${open ? 'open' : ''}>
        <summary class="sched-week-head">
          <div class="sw-title">
            <b>Week ${w.index}</b>
            <span class="text-muted">${LD.esc(S1.fmtDateNum(w.startDate))} → ${LD.esc(S1.fmtDateNum(w.endDate))}</span>
            ${isCurrent ? '<span class="badge badge-primary">This week</span>' : ''}
            ${past ? '<span class="badge badge-gray">done</span>' : ''}
          </div>
          <div class="sw-meta">
            ${w.programs.slice(0, 4).map(n => `<span class="badge badge-gray">${LD.esc(n)}</span>`).join('')}
            ${w.programs.length > 4 ? `<span class="badge badge-gray">+${w.programs.length - 4}</span>` : ''}
            <span class="text-muted text-small">${topics} topic${topics !== 1 ? 's' : ''} · ${S1.fmtDur(w.minutes)}</span>
          </div>
          <div class="progress sw-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
        </summary>
        <div class="sched-week-body">
          ${w.days.map(d => dayCard(d, cfg, d.date === today, d.date < today)).join('')}
        </div>
      </details>`;
  }

  /* ---------- schedule actions ---------- */
  function bindSchedule() {
    const content = document.getElementById('content');
    const S1 = window.Schedule;
    if (!content || !S1) return;

    const save = (patch) => { S1.setSettings(patch); render(); };

    const bind = (sel, ev, fn) => {
      const el = content.querySelector(sel);
      if (el) el.addEventListener(ev, fn);
    };

    bind('#sch-start', 'change', e => save({ startDate: e.target.value }));
    bind('#sch-end', 'change', e => save({ endDate: e.target.value }));
    bind('#sch-hours', 'change', e => save({ hoursPerDay: S1.clamp(parseFloat(e.target.value) || 2, 0.5, 12) }));
    bind('#sch-time', 'change', e => save({ startTime: e.target.value || '18:00' }));
    bind('#sch-sunday', 'change', e => save({ sundayMode: e.target.value }));
    bind('#sch-break', 'change', e => save({ breakMin: S1.clamp(parseInt(e.target.value, 10) || 10, 0, 60) }));
    bind('#sch-block', 'change', e => save({ maxBlock: S1.clamp(parseInt(e.target.value, 10) || 3, 1, 12) }));
    bind('#sch-scope', 'change', e => save({ includeAdvanced: e.target.value === 'all' }));
    bind('#sch-past', 'change', e => { schedShowPast = e.target.checked; render(); });

    const reset = content.querySelector('[data-sched-reset]');
    if (reset) reset.addEventListener('click', () => { S1.resetSettings(); showToast('Schedule settings reset.', 'success'); render(); });

    const printBtn = content.querySelector('[data-sched-print]');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    const jump = content.querySelector('[data-sched-today]');
    if (jump) jump.addEventListener('click', () => {
      schedShowPast = true;
      schedView = 'days';
      render();
      const el = content.querySelector('.sched-day.is-today');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    content.querySelectorAll('[data-sched-view]').forEach(b => {
      b.addEventListener('click', () => { schedView = b.dataset.schedView; render(); });
    });

    content.querySelectorAll('[data-sched-fix]').forEach(b => {
      b.addEventListener('click', () => {
        const kind = b.dataset.schedFix;
        if (kind === 'hours') save({ hoursPerDay: parseFloat(b.dataset.value) });
        else if (kind === 'end') save({ endDate: b.dataset.value });
        else if (kind === 'scope') save({ includeAdvanced: false });
      });
    });
  }

  /* ============================================================
     TESTS PAGE
     ============================================================ */
  function renderTests() {
    const weekly = LD.state.weeklyTests.slice().reverse();
    const history = LD.state.testHistory.slice().reverse().slice(0, 12);

    const weeklyCount = LD.state.settings.weeklyQuestions || 10;
    const pass = LD.state.settings.weeklyPassingScore || 70;
    const isSunday = LD.isTodaySunday();

    const weeklyHTML = `
      <section class="card mb-16">
        <div class="card-title">📅 Sunday Weekly Test</div>
        ${isSunday ? `
          <div class="sunday-banner">
            <div>
              <b>Today is Sunday!</b> Take your weekly test covering this week's topics.
            </div>
            <button class="btn btn-sm" data-start-weekly>Start Weekly Test</button>
          </div>` : `
          <div class="text-muted mb-8">Weekly tests are available every Sunday.</div>
        `}
        <div class="text-muted text-small mb-12">${weeklyCount} questions • Topics from the current week • Passing score: ${pass}%</div>
        <h3 class="mb-8" style="font-size:15px">Previous Weekly Tests</h3>
        <div class="topic-list">
          ${weekly.length ? weekly.map(w => `
            <div class="topic-row">
              <div class="topic-title">
                ${LD.esc(w.weekLabel)}
                <div class="topic-sub">${LD.esc(formatDate(w.timestamp.slice(0,10)))} • ${w.topics.length} topic(s)</div>
              </div>
              <span class="badge ${w.passed ? 'badge-green' : 'badge-red'}">${w.score}/${w.total} • ${w.percentage}%</span>
              ${w.passed ? '<span class="badge badge-green">✅ Passed</span>' : '<span class="badge badge-red">🔁 Needs Revision</span>'}
              <button class="btn btn-sm btn-ghost" data-view-weekly="${w.id}">View</button>
            </div>`).join('') : '<div class="empty-state">No weekly tests taken yet.</div>'}
        </div>
      </section>`;

    const histHTML = `
      <section class="card">
        <div class="card-title">📝 Topic Test History</div>
        ${history.length ? `
          <div class="topic-list">
          ${history.map(h => `
            <div class="topic-row">
              <div class="topic-title">
                ${LD.esc(h.topicTitle)}
                <div class="topic-sub">${LD.esc(h.programName)} • ${LD.esc(formatDate(h.timestamp.slice(0,10)))}</div>
              </div>
              <span class="badge ${h.passed ? 'badge-green' : 'badge-red'}">${h.score}/${h.total} • ${h.percentage}%</span>
              ${h.passed ? '<span class="badge badge-green">✅</span>' : '<span class="badge badge-red">🔁</span>'}
              <button class="btn btn-sm btn-ghost" data-view-test="${h.id}">View</button>
            </div>`).join('')}
          </div>` : '<div class="empty-state">No topic tests taken yet.</div>'}
      </section>`;

    return `
      <div class="page-header">
        <h1>Tests</h1>
        <div class="sub">Weekly Sunday tests and your topic test history.</div>
      </div>
      ${weeklyHTML}
      ${histHTML}`;
  }

  /* ============================================================
     WEAK TOPICS PAGE
     ============================================================ */
  function renderWeak() {
    const weak = LD.weakTopics();

    if (!weak.length) {
      const untested = [];
      LD.state.programs.forEach(p => p.topics.forEach(tp => {
        if (!tp.testTaken) untested.push({ tp, p });
      }));
      return `<section class="section">${emptyState(
        '✨', 'No weak areas',
        untested.length
          ? 'Every topic you have tested is above its pass mark. ' + untested.length + ' topic' + (untested.length === 1 ? ' has' : 's have') + ' no score yet - testing one is the only way to know.'
          : 'Every topic is tested and above its pass mark. Keep the interval long and take the weekly test to hold the line.',
        '<button class="btn btn-primary" data-nav-to="practice">Find a topic to test</button>'
      )}</section>`;
    }

    // Worst first. Sorting here is the whole point of the page: the user
    // should never have to hunt for which one is costing them the most.
    const sorted = weak.slice().sort((a, b) => (a.score ?? -1) - (b.score ?? -1));
    const worst = sorted[0];
    const unscored = weak.filter(w => w.score == null).length;
    const belowBar = weak.filter(w => w.score != null).length;

    const summary = `
      <div class="nextstep">
        <div class="ns-body">
          <div class="ns-label">Fix these first</div>
          <div class="ns-title">${LD.esc(worst.topic.title)}</div>
          <div class="ns-desc">
            ${weak.length} topic${weak.length === 1 ? '' : 's'} need attention${belowBar ? ', ' + belowBar + ' scored under the pass mark' : ''}${unscored ? ', ' + unscored + ' never tested' : ''}.
            Working top-down is the fastest way to raise your average.
          </div>
          <div class="ns-flow" aria-label="Learning loop">
            <span class="ns-step current">Revise</span><span class="ns-arrow" aria-hidden="true">→</span>
            <span class="ns-step">Re-test</span><span class="ns-arrow" aria-hidden="true">→</span>
            <span class="ns-step">Analyse</span><span class="ns-arrow" aria-hidden="true">→</span>
            <span class="ns-step">Mastered</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:var(--sp-2)">
          <button class="btn" data-open-prog="${LD.esc(worst.program.id)}">Open notes</button>
          <button class="btn btn-primary" data-test-topic="${LD.esc(worst.topic.id)}" data-prog="${LD.esc(worst.program.id)}">Re-test</button>
        </div>
      </div>`;

    const rows = sorted.map(w => {
      const p = w.program;
      const tp = w.topic;
      const pass = p.passingScore || 70;
      const band = scoreBand(tp.testScore, pass);
      const imp = LD.IMPORTANCE_META[tp.importance] || { label: '—' };
      return `
        <div class="fa-item ${band === 'weak' ? 'sev-low' : 'sev-mid'}">
          <div class="fa-rail" aria-hidden="true"></div>
          <div class="fa-main">
            <div class="fa-title">${LD.esc(tp.title)}</div>
            <div class="fa-meta">${LD.esc(p.name)} · pass mark ${pass}% · ${LD.esc(imp.label)} · ${tp.revisions || 0} revision${(tp.revisions || 0) === 1 ? '' : 's'}</div>
          </div>
          ${statusPill(band)}
          <div class="fa-score">${tp.testScore == null ? '—' : tp.testScore}<span class="fs-suffix">%</span></div>
          <div class="fa-action">
            <button class="btn btn-sm" data-open-prog="${LD.esc(p.id)}">Revise</button>
            <button class="btn btn-sm btn-primary" data-test-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">Re-test</button>
          </div>
        </div>`;
    }).join('');

    return `
      <section class="section">${summary}</section>
      <section class="section">
        <div class="section-head">
          <h2 class="section-title">All Weak Areas</h2>
          <span class="section-sub">Lowest score first</span>
        </div>
        <div class="fa-list">${rows}</div>
      </section>`;
  }

  /* ============================================================
     FINAL SUMMARIES PAGE (list + per-program summary)
     ============================================================ */
  function renderSummaries() {
    if (currentProgId) {
      const p = LD.state.programs.find(x => x.id === currentProgId);
      if (p) return renderFinalSummary(p);
      currentProgId = null;
    }

    const programs = LD.state.programs
      .slice()
      .sort((a, b) => {
        const ca = LD.finalSummary(a).isComplete ? 1 : 0;
        const cb = LD.finalSummary(b).isComplete ? 1 : 0;
        return cb - ca;
      });

    const cards = programs.map(p => {
      const s = LD.finalSummary(p);
      const cls = s.isComplete ? 'done' : p.id === LD.state.settings.currentFocus ? 'current' : '';
      return `
        <div class="summary-card ${cls}">
          <div class="prog-head">
            <div>
              <div class="prog-name">${LD.esc(p.name)}</div>
              <div class="prog-meta">${LD.esc(LD.IMPORTANCE_META[p.topics[0]?.importance]?.label || '')}</div>
            </div>
            ${s.isComplete ? '<span class="badge badge-green">✅ Completed</span>' : `<span class="badge badge-blue">${s.completion}% complete</span>`}
          </div>
          <div class="progress mb-8"><div class="progress-fill ${s.isComplete ? 'green' : ''}" style="width:${s.completion}%"></div></div>
          <div class="prog-stats-row">
            <span>Topics: <b>${s.done}/${s.total}</b></span>
            <span>Test avg: <b>${s.avg != null ? s.avg + '%' : '—'}</b></span>
            <span>${s.isComplete ? 'Target: ' + s.targetDays + 'd • Actual: ' + s.actualDays + 'd' : LD.esc(p.difficulty)}</span>
          </div>
          <div class="mt-8">
            <button class="btn btn-sm btn-primary" data-open-summary="${LD.esc(p.id)}">📖 Open Summary</button>
          </div>
        </div>`;
    }).join('') || '<div class="empty-state">No programs yet.</div>';

    return `
      <div class="page-header">
        <h1>Final Summaries</h1>
        <div class="sub">A permanent revision document for every program — open it anytime, even after you finish.</div>
      </div>
      <div class="grid grid-3">${cards}</div>`;
  }

  /* ---------- Notes section on the summary page ----------
     The notes are part of the site, so this section has nothing to load and
     nothing to fail: it either has the text or it says which topic is missing. */
  function renderNotesSection(p) {
    const withNotes = p.topics.filter(tp => LD.getTopicNote(p.id, tp.title));
    const missing = topicsWithoutNotes(p);
    const course = LD.getCourseNote(p.id);

    const bar = `
      <div class="sum-actions no-print">
        <button class="btn btn-sm btn-primary" data-notes-view="${LD.esc(p.id)}">📖 Read all notes</button>
        <button class="btn btn-sm btn-ghost" data-notes-copy="${LD.esc(p.id)}">📋 Copy</button>
        <button class="btn btn-sm btn-ghost" data-notes-print="${LD.esc(p.id)}">🖨 Print / Save PDF</button>
      </div>`;

    const missingNotice = missing.length ? `
      <p class="text-muted text-small mt-8 mb-0">
        No notes yet for ${missing.length} topic(s): ${missing.map(t => LD.esc(t.title)).join(', ')}
      </p>` : '';

    const courseBlock = course ? `
      <h3 class="mb-8" style="font-size:15px">Subject summary</h3>
      ${noteBodyHTML(course)}
    ` : '';

    return `
      <section class="card mb-16 sum-ai" id="notes-${LD.esc(p.id)}">
        <div class="card-title">📘 Notes${withNotes.length ? ' (' + withNotes.length + '/' + p.topics.length + ')' : ''}</div>
        ${bar}
        ${courseBlock}
        ${missingNotice}
        ${renderNoteList(p)}
      </section>`;
  }

  /** Every topic of a programme, notes or not, in one long readable document. */
  function notesDocumentHTML(p) {
    const course = LD.getCourseNote(p.id);
    const parts = [];

    if (course) {
      parts.push('<h2>' + LD.esc(p.name) + ' — complete notes</h2>');
      parts.push(noteBodyHTML(course));
    }

    p.topics.forEach((tp, i) => {
      const n = LD.getTopicNote(p.id, tp.title);
      const head = `<h2>${i + 1}. ${LD.esc(tp.title)}</h2>`;
      if (!n) {
        parts.push(head + '<p class="text-muted">No notes for this topic yet.</p>');
        return;
      }
      parts.push(head + noteBodyHTML(n));
    });

    return parts.join('\n');
  }

  /** Opens the whole programme's notes in a scrollable modal. */
  function openNotesView(p) {
    const overlay = openModal(p.name + ' — Notes', '<div class="notes-doc">' + notesDocumentHTML(p) + '</div>',
      '<button class="btn btn-sm btn-ghost" data-close>Close</button>' +
      '<button class="btn btn-sm" id="notes-copy-from-modal">📋 Copy</button>' +
      '<button class="btn btn-sm btn-primary" id="notes-print-from-modal">🖨 Print / Save PDF</button>');
    const btn = overlay.querySelector('#notes-print-from-modal');
    if (btn) btn.addEventListener('click', () => openPrintView(p));
    // Copy lives here too, so the modal is not a dead end for anyone who
    // opened it instead of the notes section behind it.
    const copyBtn = overlay.querySelector('#notes-copy-from-modal');
    if (copyBtn) copyBtn.addEventListener('click', () => copyProgramNotes(p));
  }

  /** Copies every authored note for a programme as plain text. */
  function copyProgramNotes(p) {
    const text = notesAsText(p);
    if (!(navigator.clipboard && navigator.clipboard.writeText)) {
      showToast('Copy is not available in this browser.', 'error');
      return;
    }
    navigator.clipboard.writeText(text)
      .then(() => showToast(p.name + ' notes copied.', 'success'))
      .catch(() => showToast('Copy failed — select the text and copy manually.', 'error'));
  }

  /** Opens a print-ready window: everything visible, no app chrome. */
  function openPrintView(p) {
    const w = window.open('', '_blank');
    if (!w) { showToast('Allow pop-ups to print.', 'error'); return; }
    w.document.write('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
      + '<title>' + LD.esc(p.name) + ' — Notes</title><style>'
      + 'body{font:15px/1.65 system-ui,-apple-system,Segoe UI,sans-serif;color:#1f2937;max-width:820px;margin:28px auto;padding:0 22px}'
      + 'h1{font-size:24px;margin-bottom:4px}h2{font-size:18px;margin-top:28px;padding-bottom:5px;border-bottom:2px solid #c7d2fe}'
      + 'h3{font-size:15px;margin-top:16px}li{margin-bottom:4px}ul,ol{padding-left:22px}'
      + 'pre{background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:12px;overflow-x:auto;font-size:13px;white-space:pre-wrap}'
      + 'ul.text-small{font-size:14px}@page{margin:16mm}</style></head><body>'
      + '<h1>' + LD.esc(p.name) + ' — Notes</h1>'
      + '<p style="color:#64748b;font-size:13px">Printed ' + new Date().toLocaleDateString() + '</p>'
      + notesDocumentHTML(p)
      + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 500);
  }

  /** One collapsible card per topic that has notes. */
  function renderNoteList(p) {
    const withNotes = p.topics.filter(tp => LD.getTopicNote(p.id, tp.title));
    if (!withNotes.length) {
      return `<p class="text-muted text-small mt-12 mb-0">No topic notes yet.</p>`;
    }
    return withNotes.map(tp => {
      const n = LD.getTopicNote(p.id, tp.title);
      const open = withNotes.length <= 3;
      return `
        <details class="sum-note" ${open ? 'open' : ''}>
          <summary>
            <span class="sum-note-title">${LD.esc(tp.title)}</span>
            ${tp.testScore != null ? `<span class="badge ${tp.passed ? 'badge-green' : 'badge-red'}">${tp.testScore}%</span>` : ''}
          </summary>
          <div class="sum-note-body">${noteBodyHTML(n)}</div>
        </details>`;
    }).join('');
  }

  function renderFinalSummary(p) {
    const s = LD.finalSummary(p);
    const pass = p.passingScore || 70;

    if (!s.isComplete) {
      const remainTopics = s.total - s.done;
      return `
      <div class="page-header">
        <button class="btn btn-sm btn-ghost mb-8" data-back-summaries>← All Summaries</button>
        <h1>🔒 ${LD.esc(p.name)} — Final Summary</h1>
      </div>
      <div class="card final-locked" style="max-width:600px;margin:0 auto;text-align:center;padding:32px">
        <div style="font-size:46px" class="mb-8">🔒</div>
        <h2 class="mb-8">Final Summary Locked</h2>
        <p class="text-muted mb-16">Complete all required topics and tests to generate your final summary.</p>

        <div class="grid grid-3 mb-16" style="gap:12px">
          <div class="card">
            <div class="card-title">Completion</div>
            <div class="stat-value" style="font-size:26px">${s.completion}%</div>
          </div>
          <div class="card">
            <div class="card-title">Topics Done</div>
            <div class="stat-value" style="font-size:26px">${s.done} <span class="text-muted" style="font-size:14px">/ ${s.total}</span></div>
            <div class="text-muted text-small mt-8">${remainTopics} remaining</div>
          </div>
          <div class="card">
            <div class="card-title">Tests To Pass</div>
            <div class="stat-value" style="font-size:26px">${s.missingTests}</div>
            <div class="text-muted text-small mt-8">passing score ${pass}%</div>
          </div>
        </div>

        <div class="progress mb-16" style="max-width:360px;margin:0 auto"><div class="progress-fill" style="width:${s.completion}%"></div></div>

        <button class="btn btn-primary" data-open-prog="${LD.esc(p.id)}">Continue Learning →</button>
      </div>
      ${renderNotesSection(p)}`;
    }

    const strongRows = s.strong.length ? s.strong.map(x => `
      <li><span>${LD.esc(x.topic.title)} <span class="text-muted text-small">(${LD.esc(x.score)}%)</span></span><span class="list-score" style="color:var(--green)">✅</span></li>`).join('')
      : '<li class="text-muted">No strong topics yet.</li>';

    const weakRows = s.weak.length ? s.weak.map(x => `
      <li class="flex-between" style="padding:6px 0">
        <span>${LD.esc(x.topic.title)} <span class="text-muted text-small">(${x.score != null ? x.score + '%' : 'no test'})</span></span>
        <button class="btn btn-sm btn-red" data-test-topic="${LD.esc(x.topic.id)}" data-prog="${LD.esc(p.id)}">↻ Retest</button>
      </li>`).join('')
      : '<li class="text-muted">Nothing to revise. 🎉</li>';

    const chainHTML = s.chainTopics.length ? s.chainTopics.map(tp => LD.esc(tp.title)).join(' <span class="chain-arrow">→</span> ')
      : '<span class="text-muted">Learn and test topics to build your revision chain.</span>';

    const histRows = s.history.length ? s.history.slice(0, 12).map(h => `
      <div class="topic-row">
        <div class="topic-title">
          ${LD.esc(h.topicTitle)}
          <div class="topic-sub">${formatDate(h.timestamp.slice(0,10))} • Attempts saved</div>
        </div>
        <span class="badge ${h.passed ? 'badge-green' : 'badge-red'}">${h.score}/${h.total} • ${h.percentage}%</span>
        ${h.passed ? '<span class="badge badge-green">✅</span>' : '<span class="badge badge-red">🔁</span>'}
        <button class="btn btn-sm btn-ghost" data-view-test="${h.id}">View</button>
      </div>`).join('')
      : '<div class="empty-state">No tests taken for this program yet.</div>';

    const pctCls = s.isComplete ? 'green' : '';
    return `
      <div class="page-header">
        <button class="btn btn-sm btn-ghost mb-8" data-back-summaries>← All Summaries</button>
        <h1>📖 ${LD.esc(p.name)} — Final Summary</h1>
        <div class="sub">${s.isComplete ? 'Program completed — use this to revise anytime.' : 'In progress — your summary updates in real time.'}</div>
        <div class="sum-actions mt-12 no-print">
          <button class="btn btn-sm" data-summary-print>🖨 Print / Save as PDF</button>
          <button class="btn btn-sm" data-summary-pdf>⬇ Download PDF</button>
        </div>
      </div>

      <div id="summary-print">
      <div class="grid grid-4 mb-16" style="gap:16px">
        <div class="card">
          <div class="card-title">Completion</div>
          <div class="stat-value" style="font-size:32px">${s.completion}%</div>
          <div class="progress mt-8"><div class="progress-fill ${pctCls}" style="width:${s.completion}%"></div></div>
        </div>
        <div class="card">
          <div class="card-title">Topics Completed</div>
          <div class="stat-value" style="font-size:32px">${s.done} <span class="text-muted" style="font-size:16px">/ ${s.total}</span></div>
          <div class="text-muted text-small mt-8">${s.total - s.done} remaining</div>
        </div>
        <div class="card">
          <div class="card-title">Duration</div>
          <div class="stat-value" style="font-size:20px">${s.targetDays} days <span class="text-muted" style="font-size:14px">target</span></div>
          <div class="text-muted text-small mt-8">Actual: <b>${s.actualDays} day${s.actualDays !== 1 ? 's' : ''}</b></div>
        </div>
        <div class="card">
          <div class="card-title">Test Average</div>
          <div class="stat-value" style="font-size:32px">${s.avg != null ? s.avg + '%' : '—'}</div>
          <div class="text-muted text-small mt-8">passing score ${pass}%</div>
        </div>
      </div>

      <div class="grid grid-2 mb-16">
        <div class="card">
          <div class="card-title">💪 Strong Topics</div>
          <ul class="strong-list">${strongRows}</ul>
        </div>
        <div class="card">
          <div class="card-title">🔁 Needs Revision</div>
          <ul class="strong-list">${weakRows}</ul>
        </div>
      </div>

      <section class="card mb-16">
        <div class="card-title">📝 Test History</div>
        <div class="topic-list">${histRows}</div>
      </section>

      <section class="card final-summary-card">
        <div class="card-title">⚡ Quick Revision Chain</div>
        <div class="chain">${chainHTML}</div>
        <div class="text-muted text-small mt-8">Variables → … → Fetch API — skim this to refresh ${LD.esc(p.name)} fast.</div>
      </section>

      ${renderNotesSection(p)}
      </div>`;
  }

  /* ============================================================
     SEARCH & FILTERS PAGE
     ============================================================ */
  /* Carries a query from the topbar into the full search page. The page is
     re-rendered from scratch on navigate(), so the value has to be applied
     after the new DOM exists - setting it beforehand would target the old
     input and be thrown away. */
  let pendingSearchQuery = '';

  function renderSearch() {
    const statusOpts = ['', ...Object.keys(LD.STATUS_META)].map(k => `<option value="${k}">${k ? LD.STATUS_META[k].icon + ' ' + LD.STATUS_META[k].label : 'Any Status'}</option>`).join('');
    const impOpts = ['', ...Object.keys(LD.IMPORTANCE_META)].map(k => `<option value="${k}">${k ? LD.IMPORTANCE_META[k].icon + ' ' + LD.IMPORTANCE_META[k].label : 'Any Importance'}</option>`).join('');
    const progOpts = `<option value="">All Programs</option>` + LD.state.programs.map(p => `<option value="${p.id}">${LD.esc(p.name)}</option>`).join('');

    return `
      <div class="page-header">
        <h1>Search & Filters</h1>
        <div class="sub">Find programs, topics and tests with a query or filter.</div>
      </div>

      <div class="card mb-16">
        <div class="filter-bar">
          <input type="text" id="sf-query" class="search-input" placeholder="Search programs, topics, tests…"
                 value="${LD.esc(pendingSearchQuery)}" autocomplete="off">
          <select id="sf-program">${progOpts}</select>
          <select id="sf-status">${statusOpts}</select>
          <select id="sf-importance">${impOpts}</select>
          <select id="sf-type">
            <option value="">All Results</option>
            <option value="topics">Topics only</option>
            <option value="programs">Programs only</option>
            <option value="tests">Tests only</option>
          </select>
        </div>
        <div class="flex-center" style="gap:14px;flex-wrap:wrap">
          <label class="sf-check"><input type="checkbox" id="sf-weak"> ⚠️ Weak only</label>
          <label class="sf-check"><input type="checkbox" id="sf-rev"> 🔁 Needs revision</label>
          <label class="sf-check"><input type="checkbox" id="sf-done"> ✅ Completed only</label>
          <label class="sf-check"><input type="checkbox" id="sf-remain"> 🚧 Remaining only</label>
        </div>
      </div>

      <div id="search-results"></div>`;
  }

  // Runs the search once the search page's DOM is actually in the document.
  function hydratePendingSearch() {
    if (currentPage !== 'search') return;
    const q = document.getElementById('sf-query');
    if (q && pendingSearchQuery) {
      q.value = pendingSearchQuery;
      pendingSearchQuery = '';
    }
    applySearch();
  }

  function applySearch() {
    const resultsEl = document.getElementById('search-results');
    if (!resultsEl) return;
    const q = (document.getElementById('sf-query').value || '').toLowerCase().trim();
    const progId = document.getElementById('sf-program').value;
    const status = document.getElementById('sf-status').value;
    const importance = document.getElementById('sf-importance').value;
    const type = document.getElementById('sf-type').value;
    const onlyWeak = document.getElementById('sf-weak').checked;
    const onlyRev = document.getElementById('sf-rev').checked;
    const onlyDone = document.getElementById('sf-done').checked;
    const onlyRemain = document.getElementById('sf-remain').checked;

    const match = (text) => !q || String(text).toLowerCase().includes(q);

    /* --- Programs --- */
    let progHTML = '';
    if (type !== 'topics' && type !== 'tests') {
      const progRows = LD.state.programs
        .filter(p => (progId ? p.id === progId : true) && (match(p.name) || p.topics.some(t => match(t.title))))
        .map(p => {
          const pct = LD.completionPercent(p);
          const st = LD.programStatus(p);
          return `
            <div class="topic-row">
              <div class="topic-title">
                ${LD.esc(p.name)}
                <div class="topic-sub">${LD.countCompleted(p)}/${LD.countTopics(p)} topics • ${pct}%</div>
              </div>
              ${LD.programStatBadge(st)}
              <div class="flex-center" style="gap:6px">
                <button class="btn btn-sm btn-ghost" data-open-prog="${LD.esc(p.id)}">Open</button>
                <button class="btn btn-sm btn-primary" data-open-summary="${LD.esc(p.id)}">Summary</button>
              </div>
            </div>`;
        }).join('');
      progHTML = `
        <section class="card mb-16">
          <div class="card-title">🗂️ Programs (${progRows ? countRows(progRows) : 0})</div>
          <div class="topic-list">${progRows || '<div class="empty-state">No matching programs.</div>'}</div>
        </section>`;
    }

    /* --- Topics --- */
    let topicHTML = '';
    if (type !== 'programs' && type !== 'tests') {
      const rows = [];
      LD.state.programs.forEach(p => {
        if (progId && p.id !== progId) return;
        p.topics.forEach(tp => {
          if (q && !match(tp.title) && !match(p.name)) return;
          if (status && tp.status !== status) return;
          if (importance && tp.importance !== importance) return;
          if (onlyWeak && !(tp.revisionRequired || (tp.testTaken && !tp.passed))) return;
          if (onlyRev && !tp.revisionRequired) return;
          if (onlyDone && !LD.isTopicDone(tp)) return;
          if (onlyRemain && LD.isTopicDone(tp)) return;
          rows.push(`<div class="topic-row">
            <div class="topic-title">
              ${LD.esc(tp.title)}
              <div class="topic-sub">${LD.esc(p.name)} • ${p.topics.length ? '⭐' : ''}</div>
            </div>
            ${UI.impBadge(tp.importance)}
            ${UI.statusBadge(tp.status)}
            ${tp.testTaken ? (tp.passed ? '<span class="badge badge-green">' + tp.testScore + '% ✅</span>' : '<span class="badge badge-red">' + tp.testScore + '% 🔁</span>') : '<span class="badge badge-gray">Test: Not Taken</span>'}
            <div class="flex-center" style="gap:6px">
              <button class="btn btn-sm" data-progress-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">${tp.status === S.NOT_STARTED ? 'Start' : 'Practice'}</button>
              <button class="btn btn-sm btn-primary" data-test-topic="${LD.esc(tp.id)}" data-prog="${LD.esc(p.id)}">📝 Test</button>
            </div>
          </div>`);
        });
      });
      topicHTML = `
        <section class="card mb-16">
          <div class="card-title">📚 Topics (${rows.length})</div>
          <div class="topic-list">${rows.join('') || '<div class="empty-state">No matching topics.</div>'}</div>
        </section>`;
    }

    /* --- Tests --- */
    let testHTML = '';
    if (type !== 'topics' && type !== 'programs') {
      const testRows = LD.state.testHistory
        .filter(h => (progId ? h.programId === progId : true) && (!q || match(h.topicTitle) || match(h.programName)))
        .slice()
        .reverse()
        .slice(0, 20)
        .map(h => `
          <div class="topic-row">
            <div class="topic-title">
              ${LD.esc(h.topicTitle)}
              <div class="topic-sub">${LD.esc(h.programName)} • ${formatDate(h.timestamp.slice(0,10))}</div>
            </div>
            <span class="badge ${h.passed ? 'badge-green' : 'badge-red'}">${h.score}/${h.total} • ${h.percentage}%</span>
            <button class="btn btn-sm btn-ghost" data-view-test="${h.id}">View</button>
          </div>`).join('');
      testHTML = `
        <section class="card">
          <div class="card-title">📝 Tests (${testRows ? countRows(testRows) : 0})</div>
          <div class="topic-list">${testRows || '<div class="empty-state">No matching tests.</div>'}</div>
        </section>`;
    }

    resultsEl.innerHTML = (progHTML + topicHTML + testHTML) || '<div class="empty-state">No results.</div>';
  }

  function countRows(html) {
    return (html.match(/topic-row/g) || []).length;
  }

  /* ============================================================
     ANALYTICS PAGE
     ============================================================ */
  function renderAnalytics() {
    const stats = LD.overallStats();
    const st = LD.studyStreak();
    const strong = LD.strongTopics(5);
    const weak = LD.weakTopics();

    const allTests = LD.state.testHistory.concat(LD.state.weeklyTests);
    const avgPct = allTests.length
      ? Math.round(allTests.reduce((a, t) => a + t.percentage, 0) / allTests.length) : null;

    const progData = LD.state.programs.map(p => ({ label: p.name, value: LD.completionPercent(p) }));
    const weakData = weak.slice(0, 6).map(w => ({ label: w.topic.title, value: w.topic.testScore || 0 }));

    // weekly progress (per week)
    const weeklyScores = LD.state.weeklyTests.slice().map(w => w.percentage);
    const weeklyLabels = LD.state.weeklyTests.slice().map(w => w.weekLabel);
    const weeklyCount = LD.state.settings.weeklyQuestions || 10;
    const weeklyPass = LD.state.settings.weeklyPassingScore || 70;

    // deadline performance per program
    const deadlinePerf = LD.state.programs.map(p => {
      const d = LD.deadlineStatus(p);
      return { name: p.name, status: d.label, onTrack: d.key === 'ontrack' || d.key === 'done' };
    });

    return `
      <div class="page-header">
        <h1>Analytics</h1>
        <div class="sub">Track your progress, test performance and study consistency.</div>
      </div>

      <div class="analytic-nums">
        <div class="card">
          <div class="stat-label text-muted">Overall Learning</div>
          <div class="stat-value" style="font-size:32px">${stats.overallPercent}%</div>
          <div class="progress mt-8"><div class="progress-fill" style="width:${stats.overallPercent}%"></div></div>
        </div>
        <div class="card">
          <div class="stat-label text-muted">Average Test Score</div>
          <div class="stat-value" style="font-size:32px">${avgPct != null ? avgPct + '%' : '—'}</div>
          <div class="text-muted text-small mt-8">${allTests.length} test(s) taken</div>
        </div>
        <div class="card">
          <div class="stat-label text-muted">Study Streak</div>
          <div class="stat-value" style="font-size:32px">🔥 ${st}</div>
          <div class="text-muted text-small mt-8">consecutive active day${st !== 1 ? 's' : ''}</div>
        </div>
        <div class="card">
          <div class="stat-label text-muted">Topic Tests Passed</div>
          <div class="stat-value" style="font-size:32px">${LD.state.testHistory.filter(t => t.passed).length}/${LD.state.testHistory.length}</div>
          <div class="text-muted text-small mt-8">Total topic tests</div>
        </div>
      </div>

      <div class="grid grid-2 mb-16">
        <div class="analytics-chart">
          <div class="card-title">Program-wise Progress (%)</div>
          <canvas id="chart-programs"></canvas>
        </div>
        <div class="analytics-chart">
          <div class="card-title">Weekly Test Performance (%)</div>
          ${weeklyScores.length
            ? `<canvas id="chart-weekly"></canvas><div class="text-muted text-small mt-8">Passing score: ${weeklyPass}%</div>`
            : '<div class="empty-state">No weekly tests yet.</div>'}
        </div>
      </div>

      <div class="grid grid-2 mb-16">
        <div class="card">
          <div class="card-title">💪 Strong Topics</div>
          <ul class="strong-list">
            ${strong.length ? strong.map(s => `
              <li><span>${LD.esc(s.topic.title)} <span class="text-muted text-small">(${LD.esc(s.program.name)})</span></span><span class="list-score" style="color:var(--green)">${s.score}%</span></li>`).join('')
            : '<li class="text-muted">No mastered topics yet.</li>'}
          </ul>
        </div>
        <div class="card">
          <div class="card-title">⚠️ Weak Topics</div>
          ${weak.length ? `
            <div class="mt-8">
              <canvas id="chart-weak" style="height:${Math.max(120, weak.length * 28)}px"></canvas>
            </div>`
            : '<div class="empty-state">No weak topics. 🎉</div>'}
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-title">🎯 Deadline Performance</div>
          <div class="topic-list">
            ${deadlinePerf.map(pd => `
              <div class="topic-row">
                <div class="topic-title">${LD.esc(pd.name)}</div>
                <span class="badge ${pd.onTrack ? 'badge-green' : 'badge-red'}">${LD.esc(pd.status)}</span>
              </div>`).join('')}
          </div>
        </div>
        <div class="analytics-chart">
          <div class="card-title">Overall Mastery Distribution</div>
          <canvas id="chart-donut"></canvas>
          <div id="donut-legend" class="mt-8"></div>
        </div>
      </div>
    `;
  }

  function drawAnalyticsCharts() {
    const weakColors = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e'];
    // program bar chart
    const pc = document.getElementById('chart-programs');
    if (pc) {
      const data = LD.state.programs.map(p => ({ label: p.name, value: LD.completionPercent(p) }));
      ChartLib.drawBarChart(pc, data.map(d => d.label), data.map(d => d.value), { valueLabels: true, round: true });
    }
    // weekly line chart
    const wc = document.getElementById('chart-weekly');
    if (wc) {
      const ws = LD.state.weeklyTests.slice();
      ChartLib.drawLineChart(wc, ws.map(w => w.weekLabel.replace('Week of ', '')), ws.map(w => w.percentage));
    }
    // weak hbar
    const wb = document.getElementById('chart-weak');
    if (wb) {
      const weak = LD.weakTopics().slice(0, 8);
      ChartLib.drawHBar(wb, weak.map(w => w.topic.title), weak.map(w => w.topic.testScore || 0), weakColors);
    }
    // donut
    const dc = document.getElementById('chart-donut');
    if (dc) {
      let nt = 0, le = 0, pr = 0, te = 0, ma = 0;
      LD.state.programs.forEach(p => p.topics.forEach(tp => {
        if (tp.status === S.NOT_STARTED) nt++;
        else if (tp.status === S.LEARNING) le++;
        else if (tp.status === S.PRACTICED) pr++;
        else if (tp.status === S.TESTED) te++;
        else ma++;
      }));
      const c1 = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#6366f1';
      const colors = {
        not_started: '#9ca3af',
        learning: '#f59e0b',
        practiced: '#3b82f6',
        tested: '#10b981',
        mastered: '#8b5cf6'
      };
      const segs = [
        { value: nt, color: colors.not_started },
        { value: le, color: colors.learning },
        { value: pr, color: colors.practiced },
        { value: te, color: colors.tested },
        { value: ma, color: colors.mastered }
      ].filter(s => s.value > 0);
      const totalTopics = LD.state.programs.reduce((a,p)=>a+p.topics.length,0);
      const labels = [
        [`${S.NOT_STARTED === 'not_started' ? 'Not Started' : 'Not Started'}: ${nt}`, ''],
        [`Learning: ${le}`, ''],
        [`Practiced: ${pr}`, ''],
        [`Tested: ${te}`, ''],
        [`Mastered: ${ma}`, '']
      ];
      ChartLib.drawDonut(dc, segs, { centerText: totalTopics.toString(), centerSub: 'topics' });
      const legend = document.getElementById('donut-legend');
      if (legend) {
        legend.innerHTML = ['🔴 Not Started','🟡 Learning','🔵 Practiced','🟢 Tested','🏆 Mastered']
          .map((l, i) => `<span class="badge ${['badge-gray','badge-yellow','badge-blue','badge-green','badge-purple'][i]}" style="margin:2px">${l}: ${[nt,le,pr,te,ma][i]}</span>`).join(' ');
      }
    }
  }

  /* ============================================================
     SETTINGS PAGE
     ============================================================ */
  function renderSettings() {
    const s = LD.state.settings;
    return `
      <div class="page-header">
        <h1>Settings</h1>
        <div class="sub">Adjust your dashboard defaults.</div>
      </div>

      <div class="grid grid-2">
        <section class="card">
          <div class="card-title">🧪 Test Settings</div>
          <div class="form-row">
            <label>Default Passing Score (%)</label>
            <input type="number" id="set-pass" value="${s.defaultPassingScore || 70}" min="0" max="100">
          </div>
          <div class="form-row">
            <label>Questions per Topic Test</label>
            <input type="number" id="set-q" value="${s.questionsPerTest || 5}" min="1" max="20">
          </div>
          <div class="form-row">
            <label>Weekly Test Passing Score (%)</label>
            <input type="number" id="set-wpass" value="${s.weeklyPassingScore || 70}" min="0" max="100">
          </div>
          <div class="form-row">
            <label>Weekly Test Questions</label>
            <input type="number" id="set-wq" value="${s.weeklyQuestions || 10}" min="1" max="30">
          </div>
        </section>

        <section class="card">
          <div class="card-title">🎯 Focus Settings</div>
          <div class="form-row">
            <label>Current Focus Program</label>
            <select id="set-focus">
              <option value="">— None —</option>
              ${LD.state.programs.map(p => `<option value="${LD.esc(p.id)}" ${s.currentFocus === p.id ? 'selected' : ''}>${LD.esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <label>Daily Goal (topics + tests per day)</label>
            <input type="number" id="set-goal" value="${s.dailyGoalTopics || 3}" min="1" max="20">
          </div>
        </section>
      </div>

      <div class="grid grid-2 mt-16">
        <section class="card">
          <div class="card-title">💾 Data</div>
          <p class="text-muted text-small mb-12">All data is stored in your browser (localStorage). You can export/import or reset.</p>
          <div class="flex-center" style="gap:8px;flex-wrap:wrap">
            <button class="btn" data-export>⬇️ Export Data</button>
            <button class="btn" data-import>⬆️ Import Data</button>
            <button class="btn btn-red" data-reset>🗑 Reset All Data</button>
          </div>
        </section>
        <section class="card">
          <div class="card-title">ℹ️ About</div>
          <p class="text-muted text-small mb-8">Personal Learning Dashboard</p>
          <p class="text-muted text-small">Track what you need to learn, test yourself, identify weak spots, and reach mastery — all while completing each program by its deadline.</p>
          <div class="mt-12" style="font-size:13px;line-height:1.8">
            <div>⭐ Must Learn</div>
            <div>🔹 Important</div>
            <div>⚪ Advanced / Optional</div>
            <div class="mt-8">🔴 Not Started → 🟡 Learning → 🔵 Practiced → 🟢 Tested → 🏆 Mastered</div>
          </div>
        </section>
      </div>`;
  }

  /* ============================================================
     INTERACTION HANDLERS (delegated, called after each render)
     ============================================================ */
  function bindActions(e) {
    const target = e.target.closest('button, [data-role]');
    if (!target) return;

    // Add program
      if (target.matches('[data-btn-add-program]')) {
        openAddProgram();
        return;
      }
      // Open program
      if (target.matches('[data-open-prog]')) {
        const id = target.dataset.openProg;
        navigate('programs', id);
        return;
      }
      // Back
      if (target.matches('[data-back-programs]')) {
        navigate('programs', null);
        return;
      }
      // Open final summary
      if (target.matches('[data-open-summary]')) {
        navigate('summaries', target.dataset.openSummary);
        return;
      }
      // Back to summaries
      if (target.matches('[data-back-summaries]')) {
        navigate('summaries', null);
        return;
      }
      // Edit program
      if (target.matches('[data-edit-prog]')) {
        openEditProgram(target.dataset.editProg);
        return;
      }
      // Delete program
      if (target.matches('[data-del-prog]')) {
        deleteProgram(target.dataset.delProg);
        return;
      }
      // Reopen expired programs
      if (target.matches('[data-reopen-expired]')) {
        openReopenExpired();
        return;
      }
      // Notes: open the full-notebook view, copy as text, or print to PDF.
      if (target.matches('[data-notes-view],[data-notes-copy],[data-notes-print]')) {
        const pid = currentProgId
          || (target.closest('[data-prog]') || {}).dataset?.prog
          || (target.dataset.notesView || target.dataset.notesCopy || target.dataset.notesPrint);
        const prog = programById(pid);
        if (!prog) { showToast('Programme not found.', 'error'); return; }
        if (target.matches('[data-notes-view]')) { openNotesView(prog); return; }
        if (target.matches('[data-notes-copy]')) { copyProgramNotes(prog); return; }
        openPrintView(prog);
        return;
      }
      // Export the summary as a PDF (direct download)
      if (target.matches('[data-summary-pdf]')) {
        const p = LD.state.programs.find(x => x.id === currentProgId);
        if (!p) return;
        try {
          SummaryExport.pdf(p);
          showToast('PDF downloaded.', 'success');
        } catch (err) {
          showToast('Could not build the PDF: ' + err.message, 'error');
        }
        return;
      }
      // Export the summary through the browser's print dialog
      if (target.matches('[data-summary-print]')) {
        const p = LD.state.programs.find(x => x.id === currentProgId);
        if (p) SummaryExport.print();
        return;
      }
      // Manage topics
      if (target.matches('[data-manage-topics]')) {
        openManageTopics(target.dataset.manageTopics);
        return;
      }
      // Progress topic
      if (target.matches('[data-progress-topic]')) {
        progressTopic(target.dataset.prog, target.dataset.progressTopic);
        return;
      }
      // Test topic
      if (target.matches('[data-test-topic]')) {
        startTopicTest(target.dataset.prog, target.dataset.testTopic);
        return;
      }
      // Retest
      if (target.matches('[data-retest-topic]')) {
        startTopicTest(target.dataset.prog, target.dataset.retestTopic || target.dataset.testTopic);
        return;
      }
      // Start weekly
      if (target.matches('[data-start-weekly]')) {
        startWeeklyTest();
        return;
      }
      // View weekly result
      if (target.matches('[data-view-weekly]')) {
        viewWeeklyResult(target.dataset.viewWeekly);
        return;
      }
      // View test result
      if (target.matches('[data-view-test]')) {
        viewTestResult(target.dataset.viewTest);
        return;
      }
    // Settings actions
    if (target.matches('[data-export]')) { exportData(); return; }
    if (target.matches('[data-import]')) { importData(); return; }
    if (target.matches('[data-reset]')) { resetData(); return; }
  }

  /* ---------- Add program ---------- */
  function openAddProgram() {
    const today = LD.todayISO();
    const target = LD.addDaysISO(today, 14);
    const html = `
      <div class="form-row">
        <label>Program Name</label>
        <input type="text" id="ap-name" placeholder="e.g. TypeScript">
      </div>
      <div class="grid grid-2" style="gap:12px">
        <div class="form-row">
          <label>Start Date</label>
          <input type="date" id="ap-start" value="${today}">
        </div>
        <div class="form-row">
          <label>Target Date</label>
          <input type="date" id="ap-target" value="${target}">
        </div>
      </div>
      <div class="form-row">
        <label>Difficulty</label>
        <select id="ap-diff">
          <option value="Beginner">Beginner</option>
          <option value="Intermediate" selected>Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
      </div>
      <div class="form-row">
        <label>Passing Score (%)</label>
        <input type="number" id="ap-pass" value="${LD.state.settings.defaultPassingScore || 70}" min="0" max="100">
      </div>
      <div class="form-row">
        <label>Topics (one per line)</label>
        <textarea id="ap-topics" rows="6" placeholder="Variables&#10;Functions&#10;Objects"></textarea>
      </div>`;

    const modal = openModal('New Learning Program', html, `
      <button class="btn" data-cancel>Cancel</button>
      <button class="btn btn-primary" id="ap-save">Create Program</button>`);

    modal.querySelector('#ap-save').addEventListener('click', () => {
      const name = modal.querySelector('#ap-name').value.trim();
      if (!name) { showToast('Please enter a program name.', 'error'); return; }
      const start = modal.querySelector('#ap-start').value;
      const targetDate = modal.querySelector('#ap-target').value;
      const diff = modal.querySelector('#ap-diff').value;
      const pass = parseInt(modal.querySelector('#ap-pass').value) || 70;
      const topicsRaw = modal.querySelector('#ap-topics').value.split('\n').map(s => s.trim()).filter(Boolean);

      if (!start || !targetDate) { showToast('Set start and target dates.', 'error'); return; }
      const startD = parseISO(start), targetD = parseISO(targetDate);
      if (targetD < startD) { showToast('Target date must be after start date.', 'error'); return; }

      let id = makeProgId(name);
      if (LD.state.programs.some(p => p.id === id)) {
        // make unique
        id = id + '_' + Date.now().toString(36);
      }

      const days = Math.max(1, Math.round((targetD - startD) / (1000*60*60*24)) + 1);
      const program = {
        id: id, name, difficulty: diff, startDate: start, targetDate: targetDate,
        days, passingScore: pass, createdAt: Date.now(),
        topics: topicsRaw.map((title, i) => ({
          id: makeTopicId(id, title), programId: id, title,
          importance: I.IMPORTANT, status: S.NOT_STARTED,
          testScore: null, testTaken: false, passed: false,
          revisionRequired: false, revisions: 0, completions: 0, order: i
        }))
      };
      LD.state.programs.push(program);
      LD.saveState();
      closeModal(modal);
      showToast('Program created!', 'success');
      navigate('programs', program.id);
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => closeModal(modal));
  }

  function makeProgId(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'program';
  }
  function makeTopicId(progId, title) {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return progId + '_' + (base || 'topic');
  }

  /* ---------- Edit program ---------- */
  function openEditProgram(id) {
    const p = LD.state.programs.find(x => x.id === id);
    if (!p) return;
    const html = `
      <div class="form-row">
        <label>Program Name</label>
        <input type="text" id="ep-name" value="${LD.esc(p.name)}">
      </div>
      <div class="grid grid-2" style="gap:12px">
        <div class="form-row">
          <label>Start Date</label>
          <input type="date" id="ep-start" value="${p.startDate}">
        </div>
        <div class="form-row">
          <label>Target Date</label>
          <input type="date" id="ep-target" value="${p.targetDate}">
        </div>
      </div>
      <div class="form-row">
        <label>Difficulty</label>
        <select id="ep-diff">
          ${Object.values(LD.DIFFICULTY).map(d => `<option value="${d}" ${p.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </div>
      <div class="form-row">
        <label>Passing Score (%)</label>
        <input type="number" id="ep-pass" value="${p.passingScore || 70}" min="0" max="100">
      </div>`;
    const modal = openModal('Edit Program', html, `
      <button class="btn" data-cancel>Cancel</button>
      <button class="btn btn-primary" id="ep-save">Save</button>`);
    modal.querySelector('#ep-save').addEventListener('click', () => {
      p.name = modal.querySelector('#ep-name').value.trim() || p.name;
      p.startDate = modal.querySelector('#ep-start').value || p.startDate;
      p.targetDate = modal.querySelector('#ep-target').value || p.targetDate;
      p.difficulty = modal.querySelector('#ep-diff').value;
      p.passingScore = parseInt(modal.querySelector('#ep-pass').value) || 70;
      LD.saveState();
      closeModal(modal); showToast('Program updated.', 'success'); render();
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => closeModal(modal));
  }

  /* ---------- Reopen expired programs ----------
     Lets each overdue program get its own window, because the right length
     depends on how much is left: 4 topics and 12 topics cannot both take a
     fortnight. Defaults to roughly the current pace so the suggested value is
     achievable, and the floor keeps at least a day. */
  function openReopenExpired() {
    const expired = LD.expiredPrograms();
    if (!expired.length) { showToast('No programs are past their deadline.', 'info'); return; }

    const today = LD.todayISO();
    const rows = expired.map(p => {
      const left = LD.countRemaining(p);
      const suggest = Math.max(1, Math.ceil(left / 2));
      return `
        <div class="form-row">
          <label>${LD.esc(p.name)} — ${left} topic${left === 1 ? '' : 's'} left</label>
          <div class="flex" style="gap:8px;align-items:center">
            <input type="number" class="ro-days" data-id="${LD.esc(p.id)}" value="${suggest}" min="1" max="365" style="max-width:110px">
            <span class="text-muted text-small">days from today (${LD.esc(today)})</span>
          </div>
        </div>`;
    }).join('');

    const modal = openModal('Reopen Expired Programs', `
      <p class="text-muted text-small mb-12">
        Each program gets a new window starting today. Nothing already finished is lost —
        only the unfinished topics remain, and your schedule picks them up from there.
      </p>
      ${rows}`, `
      <button class="btn" data-cancel>Cancel</button>
      <button class="btn btn-primary" id="ro-apply">Reopen</button>`);

    modal.querySelector('#ro-apply').addEventListener('click', () => {
      const map = {};
      modal.querySelectorAll('.ro-days').forEach(inp => {
        const n = parseInt(inp.value, 10);
        map[inp.dataset.id] = Number.isFinite(n) ? Math.min(365, Math.max(1, n)) : 14;
      });
      const changed = LD.reopenExpired(map, 14);
      closeModal(modal);
      showToast(`Reopened ${changed.length} program${changed.length > 1 ? 's' : ''}.`, 'success');
      render();
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => closeModal(modal));
  }

  /* ---------- Delete program ---------- */
  function deleteProgram(id) {
    const p = LD.state.programs.find(x => x.id === id);
    if (!p) return;
    const modal = openModal('Delete Program', `
      <p>Are you sure you want to delete <b>${LD.esc(p.name)}</b>? This removes all its topics and progress.</p>`,
      `<button class="btn" data-cancel>Cancel</button>
       <button class="btn btn-red" id="del-yes">Delete</button>`);
    modal.querySelector('#del-yes').addEventListener('click', () => {
      LD.state.programs = LD.state.programs.filter(x => x.id !== id);
      LD.saveState(); closeModal(modal); showToast('Program deleted.', 'info'); render();
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => closeModal(modal));
  }

  /* ---------- Manage topics ---------- */
  function openManageTopics(progId) {
    const p = LD.state.programs.find(x => x.id === progId);
    if (!p) return;
    let topics = [...p.topics].sort((a, b) => a.order - b.order);

    function buildList() {
      return topics.map((tp, i) => `
        <div class="manage-topic" data-idx="${i}">
          <span class="drag">⠿</span>
          <input type="text" value="${LD.esc(tp.title)}" data-f-title>
          <select data-f-imp>
            ${Object.keys(LD.IMPORTANCE_META).map(k => `<option value="${k}" ${tp.importance === k ? 'selected' : ''}>${LD.IMPORTANCE_META[k].icon} ${LD.IMPORTANCE_META[k].label}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-ghost" data-move-up="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn btn-sm btn-ghost" data-move-down="${i}" ${i === topics.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn btn-sm btn-red" data-remove-topic="${i}">✕</button>
        </div>`).join('');
    }

    function renderList(container) { container.querySelector('.manage-topics').innerHTML = buildList(); }

    const html = `
      <div class="form-row">
        <label>Add Topic</label>
        <div class="flex-center" style="gap:8px">
          <input type="text" id="mt-new" placeholder="New topic name" style="flex:1;padding:9px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);color:var(--text)">
          <select id="mt-new-imp" style="padding:9px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);color:var(--text)">
            ${Object.keys(LD.IMPORTANCE_META).map(k => `<option value="${k}">${LD.IMPORTANCE_META[k].icon} ${LD.IMPORTANCE_META[k].label}</option>`).join('')}
          </select>
          <button class="btn btn-primary btn-sm" id="mt-add">Add</button>
        </div>
      </div>
      <div class="manage-topics">${buildList()}</div>`;

    const modal = openModal('Manage Topics — ' + p.name, html, `
      <button class="btn btn-primary" data-save>Save Changes</button>`);

    modal.querySelector('#mt-add').addEventListener('click', () => {
      const name = modal.querySelector('#mt-new').value.trim();
      if (!name) return;
      const imp = modal.querySelector('#mt-new-imp').value;
      topics.push({
        id: makeTopicId(p.id, name) + '_' + Math.random().toString(36).slice(2,5),
        programId: p.id, title: name, importance: imp, status: S.NOT_STARTED,
        testScore: null, testTaken: false, passed: false, revisionRequired: false,
        revisions: 0, completions: 0, order: topics.length
      });
      modal.querySelector('#mt-new').value = '';
      renderList(modal);
    });

    modal.addEventListener('click', (e) => {
      const up = e.target.closest('[data-move-up]');
      const down = e.target.closest('[data-move-down]');
      const rm = e.target.closest('[data-remove-topic]');
      if (up) {
        const i = parseInt(up.dataset.moveUp);
        if (i > 0) { [topics[i], topics[i-1]] = [topics[i-1], topics[i]]; renderList(modal); }
      } else if (down) {
        const i = parseInt(down.dataset.moveDown);
        if (i < topics.length - 1) { [topics[i], topics[i+1]] = [topics[i+1], topics[i]]; renderList(modal); }
      } else if (rm) {
        const i = parseInt(rm.dataset.removeTopic);
        topics.splice(i, 1);
        renderList(modal);
      }
    });

    modal.querySelector('[data-save]').addEventListener('click', () => {
      modal.querySelectorAll('.manage-topic').forEach((row, i) => {
        const title = row.querySelector('[data-f-title]').value.trim();
        const imp = row.querySelector('[data-f-imp]').value;
        if (topics[i]) {
          topics[i].title = title || topics[i].title;
          topics[i].importance = imp;
          topics[i].order = i;
        }
      });
      p.topics = topics;
      LD.saveState();
      closeModal(modal); showToast('Topics updated.', 'success'); render();
    });
  }

  /* ---------- Progress topic (Start / Practice) ---------- */
  function progressTopic(progId, topicId) {
    const p = LD.state.programs.find(x => x.id === progId);
    if (!p) return;
    const tp = p.topics.find(x => x.id === topicId);
    if (!tp) return;

    // Start: NOT_STARTED -> LEARNING
    if (tp.status === S.NOT_STARTED) {
      tp.status = S.LEARNING;
    }
    // Practice: LEARNING -> PRACTICED (and further)
    else {
      tp.completions = (tp.completions || 0) + 1;
      if (tp.status !== S.MASTERED) tp.status = S.PRACTICED;
    }
    // Practising is the only signal that a topic was opened but never
    // tested, so it has to stamp lastStudied or "Recently Studied" can
    // only ever list topics that already have a score.
    tp.lastStudied = new Date().toISOString();
    LD.saveState();
    render();
    showToast(`Topic "${tp.title}" updated.`, 'success');
  }

  /* ---------- Topic test ---------- */
  function startTopicTest(progId, topicId) {
    const p = LD.state.programs.find(x => x.id === progId);
    if (!p) return;
    const tp = p.topics.find(x => x.id === topicId);
    if (!tp) return;

    const count = LD.state.settings.questionsPerTest || 5;
    const pass = p.passingScore || 70;
    const questions = window.buildTopicTest(p, tp, count);
    if (!questions.length) { showToast('No questions available for this topic.', 'error'); return; }

    renderTestModal({
      title: `${p.name} — ${tp.title} Test`,
      questions,
      passingScore: pass,
      onComplete: (results, score, total) => {
        const percentage = Math.round((score / total) * 100);
        const passed = percentage >= pass;
        // update topic
        tp.testTaken = true;
        tp.testScore = percentage;
        tp.passed = passed;
        tp.revisionRequired = !passed;
        tp.lastStudied = new Date().toISOString();
        if (passed) {
          tp.revisions = 0;
          // upgrade status
          if (tp.status === S.TESTED) tp.status = S.MASTERED;
          else tp.status = S.TESTED;
        } else {
          tp.revisions = (tp.revisions || 0) + 1;
          // set to practiced if not further
          if (tp.status === S.NOT_STARTED || tp.status === S.LEARNING) tp.status = S.PRACTICED;
        }
        // record history
        const testResult = {
          id: LD.uid(), programId: p.id, programName: p.name,
          topicId: tp.id, topicTitle: tp.title,
          timestamp: new Date().toISOString(),
          score, total, percentage, passed, passingScore: pass,
          results
        };
        LD.state.testHistory.push(testResult);
        // mark program completion date the first time all topics are done
        if (LD.countRemaining(p) === 0 && !p.completedOn) {
          p.completedOn = LD.todayISO();
          LD.saveState();
        }
        LD.saveState();
        // show result
        showTopicResult(testResult, tp);
      }
    });
  }

  /* ---------- Weekly test ---------- */
  function startWeeklyTest() {
    // collect topics studied this week: those with completions or testTaken in the last 7 days
    const weekStart = LD.currentWeekStartISO();
    const nowISO = LD.todayISO();
    const studiedIds = new Set();
    LD.state.testHistory.filter(h => h.timestamp.slice(0,10) >= weekStart && h.timestamp.slice(0,10) <= nowISO).forEach(h => studiedIds.add(h.topicId));
    // also topics recently practiced
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (tp.status === S.TESTED || tp.status === S.MASTERED) studiedIds.add(tp.id);
    }));

    let topicIds = [...studiedIds];
    // fallback: if empty use all incomplete? use must topics from first few programs
    if (topicIds.length < 3) {
      const extra = [];
      LD.state.programs.forEach(p => p.topics.forEach(tp => {
        if (tp.importance === I.MUST && extra.length < 8 && !topicIds.includes(tp.id)) extra.push(tp.id);
      }));
      topicIds = topicIds.concat(extra);
    }

    if (topicIds.length < 3) {
      showToast('Not enough topics studied this week. Practice some topics first.', 'error');
      return;
    }

    const count = Math.min(LD.state.settings.weeklyQuestions || 10, Math.max(5, topicIds.length * 2));
    const pass = LD.state.settings.weeklyPassingScore || 70;
    const questions = window.buildWeeklyTest(LD.state.programs, topicIds, count);

    renderTestModal({
      title: 'Sunday Weekly Test',
      subtype: 'weekly',
      questions,
      passingScore: pass,
      onComplete: (results, score, total) => {
        const percentage = Math.round((score / total) * 100);
        const passed = percentage >= pass;
        const weekStart2 = LD.currentWeekStartISO();
        const result = {
          id: LD.uid(), weekStart: weekStart2,
          weekLabel: LD.weekLabelFor(weekStart2),
          timestamp: new Date().toISOString(),
          score, total, percentage, passed, passingScore: pass,
          topics: topicIds, results
        };
        LD.state.weeklyTests.push(result);
        LD.saveState();
        viewWeeklyResult(result.id, true);
      }
    });
  }

  /* ---------- Generic test modal ---------- */
  function renderTestModal({ title, questions, passingScore, onComplete, subtype }) {
    const modal = openModal(title, '', '');
    // build body
    const body = document.createElement('div');
    body.innerHTML = `
      <div class="text-muted text-small mb-12">Passing score: ${passingScore}% • ${questions.length} questions</div>
      ${questions.map((q, qi) => `
        <div class="question-block" data-q="${qi}">
          <div class="q-text">${qi + 1}. ${LD.esc(q.q)}</div>
          <div class="options">
            ${q.options.map((opt, oi) => `
              <label class="option" data-opt="${oi}">
                <input type="radio" name="q${qi}" value="${oi}">
                <span>${LD.esc(opt)}</span>
              </label>`).join('')}
          </div>
        </div>`).join('')}
      <button class="btn btn-primary btn-block" id="test-submit">Submit Test</button>`;

    modal.querySelector('.modal-body').innerHTML = body.innerHTML;
    const modalBody = modal.querySelector('.modal');
    window.__activeTestQuestions = questions;

    modalBody.addEventListener('click', (e) => {
      const label = e.target.closest('label.option');
      if (label) {
        const block = label.closest('.question-block');
        const qi = parseInt(block.dataset.q);
        const oi = parseInt(label.dataset.opt);
        block.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
        label.classList.add('selected');
        const radio = block.querySelector(`input[name="q${qi}"]`);
        if (radio) radio.checked = true;
        questions[qi].selected = oi;
      }
      if (e.target.closest('#test-submit')) {
        e.preventDefault();
        // validate
        const answered = questions.filter(q => q.selected != null).length;
        if (answered < questions.length) {
          showToast(`Answer all questions before submitting (${answered}/${questions.length} answered).`, 'error');
          return;
        }
        // grade
        let score = 0;
        const results = questions.map(q => {
          const correct = q.selected === q.answer;
          if (correct) score++;
          return { q, selected: q.selected, correct,
            userAnswer: q.options[q.selected], correctAnswer: q.options[q.answer] };
        });
        closeModal(modal);
        onComplete(results, score, questions.length);
      }
    });
  }

  /* ---------- Show topic test result ---------- */
  function showTopicResult(testResult, tp) {
    const passed = testResult.passed;
    const cls = passed ? 'green' : 'red';
    const modal = openModal(`${testResult.topicTitle} — Test Result`, '');
    modal.querySelector('.modal-body').innerHTML = buildResultHTML(testResult, cls, passed);
    modal.querySelector('.modal-body').addEventListener('click', (e) => {
      if (e.target.closest('[data-retake-now]')) {
        closeModal(modal);
        startTopicTest(testResult.programId, testResult.topicId);
      }
    });
  }

  function viewTestResult(id) {
    const r = LD.state.testHistory.find(h => h.id === id);
    if (!r) return;
    const modal = openModal(`${r.topicTitle} — Result`);
    modal.querySelector('.modal-body').innerHTML = buildResultHTML(r, r.passed ? 'green' : 'red', r.passed);
  }

  function viewWeeklyResult(id, openedResult) {
    const r = LD.state.weeklyTests.find(w => w.id === id);
    if (!r) return;
    const modal = openModal(`Weekly Test — ${r.weekLabel}`);
    modal.querySelector('.modal-body').innerHTML = buildResultHTML(r, r.passed ? 'green' : 'red', r.passed);
  }

  function buildResultHTML(r, cls, passed) {
    const wrong = r.results.filter(x => !x.correct);
    const right = r.results.filter(x => x.correct);
    const a = analyseResult(r);

    // The analyse breakdown sits above the raw question list on purpose:
    // the user wants "what do I do now" first, "which question was wrong" second.
    const strongGroup = a.strong.length ? `
      <div class="analysis-group">
        <div class="ag-head">
          <span class="status-pill strong"><span class="sp-dot"></span>Mastered</span>
          <span class="ag-n">${a.strong.length} correct</span>
        </div>
        <div class="ag-list">
          ${a.strong.map(x => `<div class="ag-row strong">
            <span class="ag-name">${LD.esc(x.text)}</span>
            <span class="ag-score">✓</span>
          </div>`).join('')}
        </div>
      </div>` : '';

    const weakGroup = a.weak.length ? `
      <div class="analysis-group">
        <div class="ag-head">
          <span class="status-pill weak"><span class="sp-dot"></span>Needs work</span>
          <span class="ag-n">${a.weak.length} to revise</span>
        </div>
        <div class="ag-list">
          ${a.weak.map(x => `<div class="ag-row weak">
            <span class="ag-name">${LD.esc(x.text)}</span>
            <span class="ag-score">✗</span>
          </div>`).join('')}
        </div>
      </div>` : '';

    return `
      <div class="celebrate">
        <div class="c-icon" aria-hidden="true">${passed ? (right.length === r.total ? '🏆' : '✅') : '📖'}</div>
        <div class="c-title">${passed ? (right.length === r.total ? 'Perfect score' : 'Passed') : 'Not passed yet'}</div>
        <div class="c-sub">${LD.esc(a.verdict)}</div>
      </div>

      <div class="result-score ${cls}">
        <div>
          <div class="rs-big">${r.score}<span style="font-size:16px;color:var(--muted)"> / ${r.total}</span></div>
          <div class="rs-label">correct answers</div>
        </div>
        <div>
          <div class="rs-pct" style="color:${passed ? 'var(--green)' : 'var(--red)'}">${r.percentage}%</div>
          <div class="rs-label">pass mark ${a.pass}%</div>
        </div>
      </div>

      <div class="result-metrics">
        <div class="rm-cell ok"><div class="rm-value">${right.length}</div><div class="rm-label">Correct</div></div>
        <div class="rm-cell ${wrong.length ? 'no' : 'ok'}"><div class="rm-value">${wrong.length}</div><div class="rm-label">Incorrect</div></div>
        <div class="rm-cell"><div class="rm-value">${a.pass}%</div><div class="rm-label">Pass mark</div></div>
        <div class="rm-cell ${passed ? 'ok' : 'no'}"><div class="rm-value">${passed ? 'Pass' : 'Fail'}</div><div class="rm-label">Result</div></div>
      </div>

      <div class="ns-flow" style="justify-content:center;margin-bottom:var(--sp-5)" aria-label="Learning loop">
        <span class="ns-step">Learn</span><span class="ns-arrow" aria-hidden="true">→</span>
        <span class="ns-step">Test</span><span class="ns-arrow" aria-hidden="true">→</span>
        <span class="ns-step current">Analyse</span><span class="ns-arrow" aria-hidden="true">→</span>
        <span class="ns-step">Improve</span><span class="ns-arrow" aria-hidden="true">→</span>
        <span class="ns-step">Master</span>
      </div>

      <h3 class="mb-8" style="font-size:15px">What this means</h3>
      ${strongGroup}
      ${weakGroup}

      ${wrong.length ? `<h3 class="mb-8 mt-16" style="font-size:15px">📖 Answers to review</h3>` : ''}
      ${wrong.map(x => `
        <div class="result-row">
          <div class="mark">❌</div>
          <div class="info">
            <div class="rq">${LD.esc(x.q.q)}</div>
            <div class="ra">Your answer: <b>${LD.esc(x.userAnswer)}</b></div>
            <div class="ra">Correct answer: <b style="color:var(--green)">${LD.esc(x.correctAnswer)}</b></div>
            ${x.q.explanation ? `<div class="ex">💡 ${LD.esc(x.q.explanation)}</div>` : ''}
          </div>
        </div>`).join('')}
      ${!wrong.length ? `<div class="text-muted text-small">Perfect! No revision needed.</div>` : ''}
      ${(!passed && r.programId) ? `<div class="mt-12"><button class="btn btn-primary btn-block" data-retake-now>↻ Revise, then retest</button></div>` : ''}`;
  }

  /* ---------- Export / Import / Reset ---------- */
  function exportData() {
    const data = JSON.stringify(LD.state, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'learning-dashboard-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Data exported.', 'success');
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data.programs) throw new Error('bad format');
          LD.state = Object.assign({
            programs: [], testHistory: [], weeklyTests: [],
            settings: { weeklyPassingScore:70, defaultPassingScore:70, questionsPerTest:5, weeklyQuestions:10, currentFocus:null, dailyGoalTopics:3 }
          }, data);
          LD.saveState();
          showToast('Data imported.', 'success');
          render();
        } catch (e) {
          showToast('Invalid backup file.', 'error');
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  function resetData() {
    const modal = openModal('Reset All Data', `
      <p class="mb-8">This will erase all programs, progress and test history, and restore the sample data.</p>
      <p class="text-muted text-small">Export a backup first if you want to keep your data.</p>`,
      `<button class="btn" data-cancel>Cancel</button>
       <button class="btn btn-red" id="reset-yes">Reset Everything</button>`);
    modal.querySelector('#reset-yes').addEventListener('click', () => {
      LD.resetToSeed();
      closeModal(modal);
      currentProgId = null;
      showToast('All data reset to sample.', 'info');
      navigate('dashboard', null);
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => closeModal(modal));
  }

  /* ---------- Settings actions ---------- */
  function bindSettings() {
    const content = document.getElementById('content');
    // use change events on inputs within settings page - handled via delegation differently
    // skip; rely on a save button
  }

  /* ============================================================
     FORMAT
     ============================================================ */
  function formatDate(isoStr) {
    if (!isoStr) return '';
    const d = parseISO(isoStr);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function parseISO(v) {
    const d = new Date((v || LD.todayISO()) + 'T00:00:00');
    return d;
  }

  /* ============================================================
     SHELL TO RUN SETTINGS INPUT HANDLERS
     ============================================================ */
  function bindDynamic(page) {
    const content = document.getElementById('content');
    if (!content) return;

    /* ---------- Roadmap page ---------- */
    if (page === 'roadmap') {
      content.querySelectorAll('[data-rm-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          rmFilter = btn.dataset.rmFilter;
          render();
        });
      });

      const sel = document.getElementById('rm-skill');
      if (sel) {
        sel.addEventListener('change', () => { rmSkill = sel.value; render(); });
      }

      /* "Revise Now" opens the topic the scores actually point at, which is
         the same one the Recommended Focus banner uses (rmRecommendedFocus
         reads LD.weakTopics). If nothing needs work the button is disabled
         and never reaches here. */
      const reviseNow = content.querySelector('[data-rm-revise-now]');
      if (reviseNow) {
        reviseNow.addEventListener('click', () => {
          const groups = rmBuildPath();
          const next = rmRevision(groups).next;
          if (next) openRoadmapTopic(next.program.id, next.topic.id);
        });
      }

      /* "Practice Weak Topics" narrows the path to the work that needs
         doing, rather than opening a modal, so the student can see and
         work through the whole list. */
      const practiseWeak = content.querySelector('[data-rm-practice-weak]');
      if (practiseWeak) {
        practiseWeak.addEventListener('click', () => {
          rmFilter = 'needs_practice';
          render();
          const first = content.querySelector('.rmap-skill');
          if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }

      // Nodes are <li role="button">, so they need real keyboard support,
      // not just a click handler. Real <button>s are skipped: they are
      // already Enter/Space activated, so binding them here would open the
      // topic twice on every keypress.
      content.querySelectorAll('[data-rm-open]').forEach(el => {
        if (el.tagName === 'BUTTON') return;
        const open = (e) => {
          if (e.target.closest('button[data-rm-open]')) return; // the inner button handles itself
          const parts = el.dataset.rmOpen.split('|');
          openRoadmapTopic(parts[0], parts[1]);
        };
        el.addEventListener('click', open);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); }
        });
      });

      /* Every topic button in the Quick Revision block and the core-topic
         chips is a real <button> pointing at an existing topic, so they
         all open the same topic view the path nodes do. */
      content.querySelectorAll('button[data-rm-open]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const parts = btn.dataset.rmOpen.split('|');
          openRoadmapTopic(parts[0], parts[1]);
        });
      });
    }

    // Generic save for settings handled through change listeners in renderSettings flow
    if (page === 'settings') {
      content.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('change', (e) => {
          const id = e.target.id;
          const s = LD.state.settings;
          if (id === 'set-pass') s.defaultPassingScore = parseInt(e.target.value) || 70;
          if (id === 'set-q') s.questionsPerTest = Math.min(20, Math.max(1, parseInt(e.target.value) || 5));
          if (id === 'set-wpass') s.weeklyPassingScore = parseInt(e.target.value) || 70;
          if (id === 'set-wq') s.weeklyQuestions = Math.min(30, Math.max(1, parseInt(e.target.value) || 10));
          if (id === 'set-focus') s.currentFocus = e.target.value || null;
          if (id === 'set-goal') s.dailyGoalTopics = Math.min(20, Math.max(1, parseInt(e.target.value) || 3));
          LD.saveState();
        });
      });
    }
    if (page === 'search') {
      content.querySelectorAll('#sf-query, #sf-program, #sf-status, #sf-importance, #sf-type, #sf-weak, #sf-rev, #sf-done, #sf-remain').forEach(el => {
        el.addEventListener('input', applySearch);
        el.addEventListener('change', applySearch);
      });
      hydratePendingSearch();
    }
    if (page === 'schedule') {
      bindSchedule();
    }
  }

  /* ---------- Main render pipeline with action binding ---------- */
  let render = function () {
    const content = document.getElementById('content');
    let html = '';
    switch (currentPage) {
      case 'dashboard': html = renderDashboard(); break;
      case 'programs': html = renderPrograms(); break;
      case 'practice': html = renderPractice(); break;
      case 'strong': html = renderStrong(); break;
      case 'profile': html = renderProfile(); break;
      case 'roadmap': html = renderRoadmap(); break;
      case 'schedule': html = renderSchedule(); break;
      case 'tests': html = renderTests(); break;
      case 'weak': html = renderWeak(); break;
      case 'summaries': html = renderSummaries(); break;
      case 'search': html = renderSearch(); break;
      case 'analytics': html = renderAnalytics(); break;
      case 'settings': html = renderSettings(); break;
      default: html = renderDashboard();
    }
    content.innerHTML = html;

    // keep the topbar in sync with the page that just rendered
    updateTopbar();

    // bind delegated global actions (once)
    bindEvents();
    bindDynamic(currentPage);

    // Analytics charts. Drawing is allowed to fail (a canvas context can be
    // unavailable, or a zero-size container) but it must never take the whole
    // page down with it - the numbers around the charts are the real content.
    if (currentPage === 'analytics') {
      try {
        drawAnalyticsCharts();
      } catch (e) {
        showToast('Charts could not be drawn on this device. The numbers below are still accurate.', 'info');
      }
    }
  };

  /* ---------- Topbar ---------- */
  const PAGE_TITLES = {
    dashboard: 'Dashboard',
    programs: 'My Skills',
    practice: 'Practice',
    strong: 'Strong Areas',
    roadmap: 'Roadmap',
    schedule: 'Schedule',
    tests: 'Tests',
    weak: 'Weak Areas',
    'exam-study': 'Exam Study',
    analytics: 'Analytics',
    summaries: 'Final Summaries',
    search: 'Search',
    settings: 'Settings',
    profile: 'Profile'
  };

  /* ---------- Result analysis: turn a score into a next action ----------
     results[] entries look like { q: {q, options, answer, explanation},
     selected, correct, userAnswer, correctAnswer }. This reads that shape
     and returns the three buckets the dashboard also uses, so a result and a
     dashboard row can never disagree about what "weak" means. */
  function analyseResult(r) {
    const prog = LD.state.programs.find(p => p.id === r.progId);
    const pass = (prog && prog.passingScore) || 70;
    const rows = (r.results || []).map((x, i) => ({
      i,
      text: (x.q && x.q.q) || ('Question ' + (i + 1)),
      explanation: x.q && x.q.explanation,
      correct: !!x.correct
    }));
    const strong = rows.filter(x => x.correct);
    const weak = rows.filter(x => !x.correct);
    return {
      prog,
      pass,
      strong,
      weak,
      verdict: r.passed
        ? (weak.length === 0
            ? 'Flawless. Nothing to fix here - move on and let the interval stretch.'
            : 'Passed, but ' + weak.length + ' question' + (weak.length === 1 ? '' : 's') + ' slipped. Re-read those before moving on.')
        : (weak.length === 0
            ? 'Scored under the ' + pass + '% pass mark with nothing missed - trust the knowledge, retake it to confirm.'
            : 'Under the ' + pass + '% pass mark. ' + weak.length + ' question' + (weak.length === 1 ? '' : 's') + ' need another look.')
    };
  }

  function updateTopbar() {
    const titleEl = document.getElementById('topbar-title');
    const dateEl = document.getElementById('topbar-date');
    const streakEl = document.getElementById('streak-chip');
    const streakNum = document.getElementById('streak-count');
    if (!titleEl) return;

    titleEl.textContent = PAGE_TITLES[currentPage] || 'Dashboard';

    if (dateEl) {
      const d = new Date();
      dateEl.textContent = d.toLocaleDateString(undefined, {
        weekday: 'long', day: 'numeric', month: 'long'
      });
    }

    if (streakNum) {
      const n = LD.studyStreak();
      streakNum.textContent = n;
      if (streakEl) streakEl.classList.toggle('zero', n === 0);
      if (streakEl) streakEl.title = n === 0
        ? 'No activity yet today - finish one topic to start a streak'
        : n + ' consecutive day' + (n === 1 ? '' : 's') + ' with activity';
    }

    // Weak-area counts live in two places (sidebar rail + mobile bottom bar);
    // both are driven from here so they can never drift apart.
    const weakN = LD.weakTopics().length;
    ['nav-weak-count', 'bb-weak-count'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = weakN;
      el.classList.toggle('zero', weakN === 0);
    });

    const meta = document.getElementById('sidebar-user-meta');
    if (meta) {
      const s = LD.overallStats();
      meta.textContent = s.doneTopics + ' topic' + (s.doneTopics === 1 ? '' : 's') + ' done';
    }
  }

  /* ---------- Unified search: skills, topics, tests ---------- */
  function highlight(text, q) {
    if (!q) return LD.esc(text);
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return LD.esc(text);
    return LD.esc(text.slice(0, i)) + '<mark>' + LD.esc(text.slice(i, i + q.length)) + '</mark>' + LD.esc(text.slice(i + q.length));
  }

  function searchAll(q) {
    const query = q.trim().toLowerCase();
    if (!query) return { groups: [], total: 0 };
    const groups = [];

    const skills = LD.state.programs
      .filter(p => p.name.toLowerCase().includes(query))
      .slice(0, 4)
      .map(p => ({
        icon: progIcon(p),
        title: p.name,
        meta: LD.completionPercent(p) + '% complete · ' + LD.countTopics(p) + ' topics',
        go: () => { navigate('programs', p.id); }
      }));
    if (skills.length) groups.push({ label: 'Skills', rows: skills });

    const topics = [];
    LD.state.programs.forEach(p => p.topics.forEach(tp => {
      if (tp.title.toLowerCase().includes(query) && topics.length < 8) {
        topics.push({
          icon: '📌',
          title: tp.title,
          meta: p.name + ' · ' + (tp.testTaken ? (tp.testScore ?? 0) + '%' : 'not tested'),
          go: () => { navigate('programs', p.id); }
        });
      }
    }));
    if (topics.length) groups.push({ label: 'Topics', rows: topics });

    const tests = LD.state.testHistory
      .filter(r => (r.topicTitle || '').toLowerCase().includes(query))
      .slice(0, 4)
      .map(r => ({
        icon: '📝',
        title: r.topicTitle,
        meta: (r.percentage ?? 0) + '% · ' + (r.passed ? 'passed' : 'failed'),
        go: () => { viewTestResult(r.id); }
      }));
    if (tests.length) groups.push({ label: 'Tests', rows: tests });

    return { groups, total: groups.reduce((a, g) => a + g.rows.length, 0) };
  }

  let searchIndex = -1;
  function renderSearchPop(q) {
    const pop = document.getElementById('search-results-pop');
    const input = document.getElementById('topbar-search-input');
    if (!pop) return;

    if (!q.trim()) { closeSearchPop(); return; }

    const res = searchAll(q);
    if (!res.total) {
      pop.innerHTML = '<div class="sr-empty">No matches for “' + LD.esc(q) + '”.<br>Try a skill name or a topic keyword.</div>';
    } else {
      let flat = 0;
      pop.innerHTML = res.groups.map(g => `
        <div class="sr-group-label">${g.label}</div>
        ${g.rows.map(r => `
          <button class="sr-row" role="option" data-sr-idx="${flat++}">
            <span class="sr-icon" aria-hidden="true">${r.icon}</span>
            <span class="sr-main">
              <span class="sr-title">${highlight(r.title, q.trim())}</span>
              <span class="sr-meta">${LD.esc(r.meta)}</span>
            </span>
          </button>`).join('')}
      `).join('');
      searchIndex = -1;
    }
    pop.hidden = false;
    if (input) input.setAttribute('aria-expanded', 'true');
  }

  function closeSearchPop() {
    const pop = document.getElementById('search-results-pop');
    const input = document.getElementById('topbar-search-input');
    if (pop) pop.hidden = true;
    if (input) input.setAttribute('aria-expanded', 'false');
    searchIndex = -1;
  }

  /* Run the search row the keyboard is currently on. */
  function activateSearchRow(rowEl) {
    if (!rowEl) return;
    const idx = parseInt(rowEl.dataset.srIdx, 10);
    const q = (document.getElementById('topbar-search-input') || {}).value || '';
    const res = searchAll(q);
    const rows = [];
    res.groups.forEach(g => g.rows.forEach(r => rows.push(r)));
    const r = rows[idx];
    if (!r) return;
    const input = document.getElementById('topbar-search-input');
    if (input) input.value = '';
    closeSearchPop();
    r.go();
  }

  /* ---------- Notifications: derived from state, nothing stored ---------- */
  function buildNotifications() {
    const items = [];
    const weak = LD.weakTopics();
    if (weak.length) {
      items.push({
        icon: '⚠️',
        title: weak.length + ' weak topic' + (weak.length === 1 ? '' : 's') + ' need a re-test',
        time: 'Lowest: ' + weak[0].topic.title
      });
    }
    const stats = LD.overallStats();
    if (stats.upcomingDeadlines > 0) {
      items.push({
        icon: '⏰',
        title: stats.upcomingDeadlines + ' deadline' + (stats.upcomingDeadlines === 1 ? '' : 's') + ' in the next 7 days',
        time: 'Open the schedule to re-plan'
      });
    }
    const goal = LD.state.settings.dailyGoalTopics || 3;
    const doneToday = topicsTestedToday();
    if (doneToday < goal) {
      items.push({
        icon: '🎯',
        title: doneToday + ' of ' + goal + ' daily topics done',
        time: doneToday === 0 ? 'Start one now to build your streak' : (goal - doneToday) + ' still to go today'
      });
    }
    if (LD.isTodaySunday() && LD.state.weeklyTests.length === 0) {
      items.push({ icon: '🗓️', title: 'Weekly test is open today', time: 'It is Sunday - good day for a full-syllabus run' });
    }
    if (!items.length) {
      items.push({ icon: '✅', title: 'Nothing needs your attention', time: 'Every topic is tested and above its pass mark' });
    }
    return items;
  }

  function toggleNotifications(force) {
    const panel = document.getElementById('notif-panel');
    const btn = document.getElementById('notif-btn');
    if (!panel) return;
    const open = force != null ? force : panel.hidden;
    if (open) {
      const items = buildNotifications();
      panel.innerHTML = '<div class="notif-head">Notifications</div>' + items.map(n => `
        <div class="notif-item">
          <span class="notif-icon" aria-hidden="true">${n.icon}</span>
          <div>
            <div class="notif-title">${LD.esc(n.title)}</div>
            <div class="notif-time">${LD.esc(n.time)}</div>
          </div>
        </div>`).join('');
      panel.hidden = false;
      if (btn) btn.setAttribute('aria-expanded', 'true');
    } else {
      panel.hidden = true;
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  function closeFloatingPanels() {
    closeSearchPop();
    toggleNotifications(false);
  }

  function setupTopbar() {
    const box = document.getElementById('topbar-search');
    const input = document.getElementById('topbar-search-input');
    const pop = document.getElementById('search-results-pop');

    const openSearchPage = () => {
      const q = input ? input.value.trim() : '';
      if (input) { input.value = ''; input.blur(); }
      closeSearchPop();
      // handed over via state because navigate() rebuilds the page's DOM
      pendingSearchQuery = q;
      navigate('search');
    };

    if (input) {
      input.addEventListener('input', () => renderSearchPop(input.value));
      input.addEventListener('focus', () => { if (input.value) renderSearchPop(input.value); });
      input.addEventListener('keydown', (e) => {
        const rows = pop ? [...pop.querySelectorAll('.sr-row')] : [];
        if (e.key === 'Enter') {
          e.preventDefault();
          if (searchIndex >= 0 && rows[searchIndex]) activateSearchRow(rows[searchIndex]);
          else openSearchPage();
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!rows.length) return;
          rows.forEach(r => r.classList.remove('on'));
          searchIndex += e.key === 'ArrowDown' ? 1 : -1;
          if (searchIndex < 0) searchIndex = rows.length - 1;
          if (searchIndex >= rows.length) searchIndex = 0;
          rows[searchIndex].classList.add('on');
          rows[searchIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Escape') {
          closeSearchPop();
          input.blur();
        }
      });
    }

    if (pop) {
      pop.addEventListener('click', (e) => {
        const row = e.target.closest('.sr-row');
        if (row) activateSearchRow(row);
      });
    }

    if (box) {
      box.addEventListener('click', (e) => {
        // the box wraps the input, so ignore clicks that already hit the input
        if (e.target === input) return;
        if (input) input.focus();
      });
    }

    const notifBtn = document.getElementById('notif-btn');
    if (notifBtn) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const panel = document.getElementById('notif-panel');
        toggleNotifications(panel ? panel.hidden : true);
      });
    }

    // close both panels on any outside click
    document.addEventListener('click', (e) => {
      const inSearch = box && box.contains(e.target);
      const notifWrap = notifBtn && notifBtn.parentElement;
      const inNotif = notifWrap && notifWrap.contains(e.target);
      if (!inSearch) closeSearchPop();
      if (!inNotif) toggleNotifications(false);
    });

    // notification dot: only when there is something actionable
    const dot = document.getElementById('notif-dot');
    if (dot) dot.hidden = buildNotifications().every(n => n.icon === '✅');

    // Alt+N jumps to notifications - a shortcut nothing else competes for
    document.addEventListener('keydown', (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key.toLowerCase() !== 'n') return;
      const t = e.target;
      const tag = (t && t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || t.isContentEditable) return;
      e.preventDefault();
      const panel = document.getElementById('notif-panel');
      toggleNotifications(panel ? panel.hidden : true);
    });

    // "/" jumps to search, like a proper app - but not while typing
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      const tag = (t && t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable) return;
      e.preventDefault();
      if (input) { input.focus(); input.select(); }
    });
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    LD.loadState();
    setupSidebar();
    setupTopbar();
    setupTheme();

    // Routes that only exist in the old IA still have to land somewhere
    // sensible, or an old bookmark would dead-end on the default page.
    // 'exam-study' is deliberately absent: it is a separate app at /exam/,
    // not an in-page route, so it is handled by a Netlify redirect instead.
    const ALIASES = {
      'my-programs': 'programs',
      programs: 'programs',
      'weak-topics': 'weak',
      final_summaries: 'summaries',
      'final-summaries': 'summaries'
    };

    // Every page the router can actually render. Anything else (including a
    // stale or hand-edited ?page=) falls back to the dashboard, so the
    // topbar title and the rendered content can never disagree.
    const PAGES = ['dashboard', 'programs', 'practice', 'strong', 'profile',
      'roadmap', 'schedule', 'tests', 'weak', 'summaries', 'search',
      'analytics', 'settings'];
    const resolvePage = (raw) => {
      const mapped = ALIASES[raw] || raw;
      return PAGES.indexOf(mapped) !== -1 ? mapped : 'dashboard';
    };

    const params = new URLSearchParams(window.location.search);
    const raw = params.get('page');
    if (raw) {
      currentPage = resolvePage(raw);
      currentProgId = params.get('prog') || null;
    }

    // Back/forward now work because navigate() writes ?page= to the URL.
    window.addEventListener('popstate', () => {
      const p2 = new URLSearchParams(window.location.search);
      const raw2 = p2.get('page');
      currentPage = raw2 ? resolvePage(raw2) : 'dashboard';
      currentProgId = p2.get('prog') || null;
      document.querySelectorAll('.nav-item, .bb-item').forEach(n => {
        n.classList.toggle('active', n.dataset.page === currentPage);
      });
      render();
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);

  // debug hook used by automated testing
  window.__testNav = function (page, progId) { navigate(page, progId || null); };

  /* Open a roadmap topic and return the modal's HTML. Same code path the
     revision buttons and the path nodes use, so a test exercises the real
     handler rather than a reimplementation of it. */
  window.__openRoadmapTopic = function (progId, topicId) {
    document.querySelectorAll('.modal-overlay').forEach(o => o.remove());
    openRoadmapTopic(progId, topicId);
    const all = document.querySelectorAll('.modal-overlay');
    return all.length ? all[all.length - 1].innerHTML : null;
  };

  /* Auto-drive a real topic test through the UI for testing.
     progId: program id, topicIndex: index into topics. optScore: 1=showPass 0=showFail */
  window.__autoTest = function (progId, topicIndex, optScore = 1) {
    const p = LD.state.programs.find(x => x.id === progId);
    if (!p || !p.topics[topicIndex]) return { ok: false, msg: 'not found' };
    const tp = p.topics[topicIndex];

    // A modal left open by a previous run would be picked up by the selectors
    // below instead of the new one, so clear the slate first.
    document.querySelectorAll('.modal-overlay').forEach(o => {
      const c = o.querySelector('[data-cancel]');
      if (c) c.click(); else o.remove();
    });

    navigate('programs', progId);
    startTopicTest(progId, tp.id);
    const topModal = () => {
      const all = document.querySelectorAll('.modal-overlay .modal');
      return all.length ? all[all.length - 1] : null;
    };
    const modal = topModal();
    if (!modal) return { ok: false, msg: 'no modal' };
    const submit = modal.querySelector('#test-submit');
    if (!submit) return { ok: false, msg: 'no submit button' };
    const blocks = [...modal.querySelectorAll('.question-block')];
    const qs = window.__activeTestQuestions || [];
    blocks.forEach((b, bi) => {
      const opts = b.querySelectorAll('label.option');
      if (!opts.length) return;
      const correct = qs[bi] ? qs[bi].answer : 0;
      const desired = optScore === 1 ? correct : (correct + 1) % opts.length;
      opts[desired].click();
    });
    submit.click();

    // after grading, the result modal replaces the question modal
    const resModal = topModal();
    const html = resModal ? resModal.innerHTML : '';
    return {
      ok: true,
      hasResult: html.indexOf('result-score') !== -1,
      hasAnalysis: html.indexOf('What this means') !== -1,
      passed: html.indexOf('>Passed<') !== -1 || html.indexOf('Perfect score') !== -1,
      failed: html.indexOf('Not passed yet') !== -1,
      score: (html.match(/class="rs-pct"[^>]*>(\d+)%/) || [])[1] || null,
      modalCount: document.querySelectorAll('.modal-overlay').length
    };
  };
})();
