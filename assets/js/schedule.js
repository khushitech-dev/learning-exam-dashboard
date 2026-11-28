/* ============================================================
   PERSONAL LEARNING DASHBOARD - SCHEDULE ENGINE
   Turns the program topic queue into a dated, time-slot plan.
   Pure logic: no DOM. Exposed as window.Schedule.
   ============================================================ */

const Schedule = (function () {

  /* ---------- Program sequencing (matches Roadmap page) ---------- */
  const PROGRAM_ORDER = ['html', 'css', 'js', 'git', 'react', 'node', 'next', 'dsa', 'sql'];

  const TASK = {
    LEARN: 'learn',
    TEST: 'test',
    REVISION: 'revision',
    WEEKLY: 'weekly'
  };

  const TASK_META = {
    learn:    { icon: '📖', label: 'Learn',          badge: 'badge-primary' },
    test:     { icon: '📝', label: 'Topic Test',     badge: 'badge-green' },
    revision: { icon: '🔁', label: 'Revision',       badge: 'badge-orange' },
    weekly:   { icon: '🧪', label: 'Weekly Test',    badge: 'badge-purple' }
  };

  /* ---------- Defaults ----------
     Sized so a 2h/day budget covers all 125 remaining topics before
     31 Dec with real slack. Breaks are counted inside the daily window,
     so they stay short (5m) — at 10m a 4-session day burns 30 of 120
     minutes and the plan slips to the last week of December. */
  const DEFAULTS = {
    startDate: '',          // '' => today
    endDate: '2026-12-31',
    hoursPerDay: 2,
    startTime: '18:00',
    breakMin: 5,
    learnMin: { must: 35, important: 30, advanced: 20 },
    testMin: { must: 20, important: 18, advanced: 12 },
    revisionMin: 30,
    weeklyMin: 50,
    sundayMode: 'test',     // 'test' | 'off' | 'study'
    includeAdvanced: true,
    maxBlock: 3
  };

  /* ============================================================
     SETTINGS
     ============================================================ */
  function getSettings() {
    const s = (window.LD && window.LD.state && window.LD.state.settings) || {};
    const stored = s.schedule || {};
    const cfg = Object.assign({}, DEFAULTS, stored);
    cfg.learnMin = Object.assign({}, DEFAULTS.learnMin, stored.learnMin || {});
    cfg.testMin = Object.assign({}, DEFAULTS.testMin, stored.testMin || {});
    if (!cfg.startDate) cfg.startDate = window.LD.todayISO();
    cfg.hoursPerDay = clamp(num(cfg.hoursPerDay, 2), 0.5, 12);
    cfg.breakMin = clamp(num(cfg.breakMin, 10), 0, 60);
    cfg.revisionMin = clamp(num(cfg.revisionMin, 45), 10, 240);
    cfg.weeklyMin = clamp(num(cfg.weeklyMin, 75), 10, 300);
    cfg.maxBlock = clamp(num(cfg.maxBlock, 3), 1, 12);
    if (cfg.endDate < cfg.startDate) cfg.endDate = cfg.startDate;
    return cfg;
  }

  function setSettings(patch) {
    const s = window.LD.state.settings;
    const current = getSettings();
    s.schedule = Object.assign({}, current, patch || {});
    s.schedule.learnMin = Object.assign({}, current.learnMin, (patch && patch.learnMin) || {});
    s.schedule.testMin = Object.assign({}, current.testMin, (patch && patch.testMin) || {});
    window.LD.saveState();
    return s.schedule;
  }

  function resetSettings() {
    window.LD.state.settings.schedule = JSON.parse(JSON.stringify(DEFAULTS));
    window.LD.state.settings.schedule.startDate = window.LD.todayISO();
    window.LD.saveState();
  }

  /* ============================================================
     SMALL HELPERS
     ============================================================ */
  function num(v, d) { const n = parseFloat(v); return isFinite(n) ? n : d; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function round5(v) { return Math.round(v / 5) * 5; }

  function addDaysISO(isoStr, n) {
    const d = new Date(isoStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return isoLocal(d);
  }
  function daysBetweenISO(a, b) {
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }
  function isoLocal(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function dowOf(isoStr) { return new Date(isoStr + 'T00:00:00').getDay(); }
  function weekStartISO(isoStr) {
    const d = new Date(isoStr + 'T00:00:00');
    return addDaysISO(isoStr, -((d.getDay() + 6) % 7));
  }
  function parseClock(hhmm) {
    const p = String(hhmm || '00:00').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function fmtClock(mins) {
    const m = ((mins % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  function fmtDur(mins) {
    const h = Math.floor(mins / 60), m = Math.round(mins % 60);
    if (!h) return m + 'm';
    if (!m) return h + 'h';
    return h + 'h ' + m + 'm';
  }
  function impKey(imp) {
    if (imp === window.LD.IMPORTANCE.MUST) return 'must';
    if (imp === impImportant()) return 'important';
    return 'advanced';
  }
  function impImportant() { return window.LD.IMPORTANCE.IMPORTANT; }

  /* ============================================================
     QUEUE
     ============================================================ */

  /* Remaining topics, core first (MUST -> IMPORTANT across every
     program, in roadmap order), then ADVANCED as one final sweep. */
  function remainingTopics(cfg) {
    const LD = window.LD;
    const state = LD.state;
    const ordered = PROGRAM_ORDER
      .map(id => state.programs.find(p => p.id === id))
      .filter(Boolean)
      .concat(state.programs.filter(p => !PROGRAM_ORDER.includes(p.id)));

    const core = [], adv = [];
    ordered.forEach(p => {
      const buckets = { must: [], important: [], advanced: [] };
      p.topics.forEach(tp => {
        if (LD.isTopicDone(tp)) return;
        buckets[impKey(tp.importance)].push(tp);
      });
      buckets.must.concat(buckets.important).forEach(tp => core.push({ p, tp }));
      buckets.advanced.forEach(tp => adv.push({ p, tp }));
    });

    const list = cfg.includeAdvanced ? core.concat(adv) : core;
    return stickyOrder(list, cfg.maxBlock);
  }

  /* Keep a program sticky for up to maxBlock topics so the learner
     does not thrash between stacks. */
  function stickyOrder(list, maxBlock) {
    const pool = list.slice();
    const out = [];
    let runProg = null, run = 0;
    while (pool.length) {
      let idx = 0;
      if (runProg && run < maxBlock) {
        const i = pool.findIndex(x => x.p.id === runProg);
        if (i > -1) idx = i;
      }
      const item = pool.splice(idx, 1)[0];
      if (item.p.id === runProg) run++; else { runProg = item.p.id; run = 1; }
      out.push(item);
    }
    return out;
  }

  function durLearn(imp, cfg) { return cfg.learnMin[imp] != null ? cfg.learnMin[imp] : DEFAULTS.learnMin[imp]; }
  function durTest(imp, cfg) { return cfg.testMin[imp] != null ? cfg.testMin[imp] : DEFAULTS.testMin[imp]; }

  function buildTasks(cfg) {
    const tasks = [];
    remainingTopics(cfg).forEach(({ p, tp }) => {
      const imp = impKey(tp.importance);
      const l = durLearn(imp, cfg), t = durTest(imp, cfg);
      tasks.push(mkTask(TASK.LEARN, p, tp, l, imp));
      tasks.push(mkTask(TASK.TEST, p, tp, t, imp));
      if (tp.revisionRequired || (tp.testTaken && tp.passed === false)) {
        tasks.push(mkTask(TASK.REVISION, p, tp, cfg.revisionMin, imp));
      }
    });
    return tasks;
  }

  function mkTask(type, p, tp, minutes, imp) {
    return {
      type, minutes,
      progId: p.id, progName: p.name, progColor: colorFor(p.id),
      topicId: tp.id, topicTitle: tp.title,
      importance: tp.importance, impKey: imp,
      done: window.LD.isTopicDone(tp)
    };
  }

  const PROG_COLORS = {
    html: 'badge-orange', css: 'badge-blue', js: 'badge-yellow', git: 'badge-purple',
    react: 'badge-green', node: 'badge-green', next: 'badge-gray', dsa: 'badge-red', sql: 'badge-blue'
  };
  function colorFor(id) {
    if (PROG_COLORS[id]) return PROG_COLORS[id];
    const keys = Object.keys(PROG_COLORS);
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return keys[h % keys.length];
  }

  /* ============================================================
     PLAN
     ============================================================ */
  function buildPlan(override, silent) {
    const cfg = override ? Object.assign(getSettings(), override) : getSettings();
    const LD = window.LD;

    const start = cfg.startDate || LD.todayISO();
    const end = cfg.endDate;
    const today = LD.todayISO();

    const tasks = buildTasks(cfg);
    const total = tasks.length;
    const ref = { ci: 0, done: 0, taken: {}, learned: {} };

    const span = Math.max(0, daysBetweenISO(start, end));
    const days = [];
    let finishISO = null;

    for (let i = 0; i <= span; i++) {
      const date = addDaysISO(start, i);
      const sunday = dowOf(date) === 0;
      const day = { date, isSunday: sunday, sessions: [], minutes: 0, topicIds: [], progIds: [] };

      if (sunday && cfg.sundayMode === 'off') {
        days.push(day);
        continue;
      }

      if (sunday && cfg.sundayMode === 'test') {
        /* Sunday = weekly test + consolidation of the week */
        const weekTopics = collectWeekTopics();
        const brief = weekTopics.length
          ? weekTopics.slice(0, 6).join(', ') + (weekTopics.length > 6 ? ' +' + (weekTopics.length - 6) + ' more' : '')
          : 'No topics logged yet — run a full syllabus test';
        addSession(day, cfg, {
          type: TASK.WEEKLY, minutes: cfg.weeklyMin,
          progId: null, progName: 'Weekly', topicId: null, topicTitle: brief,
          topics: weekTopics
        });
        addSession(day, cfg, {
          type: TASK.REVISION, minutes: cfg.revisionMin,
          progId: null, progName: 'Revision', topicId: null,
          topicTitle: weekTopics.length
            ? 'Revise the ' + weekTopics.length + ' topic(s) you covered this week'
            : 'Consolidate: flashcards, notes cleanup, spaced recall',
          topics: weekTopics
        });
        /* Spend any leftover Sunday budget on queued work */
        fillDay(day, cfg, tasks, ref);
        days.push(day);
      } else {
        /* Weekday (or Sunday-as-study-day) */
        fillDay(day, cfg, tasks, ref);
        days.push(day);
      }

      if (ref.done >= total) { finishISO = date; break; }
    }

    /* ref.done is the authoritative placed count; ref.ci is only the head
       pointer and lags behind whenever the packer used lookahead. */
    const scheduled = ref.done;
    const overflow = total - scheduled;

    /* --- aggregate --- */
    const weeks = groupWeeks(days, cfg);
    const studyDays = days.filter(d => !d.isSunday).length;
    const sundayDays = days.filter(d => d.isSunday).length;
    const totalMinutes = days.reduce((a, d) => a + d.minutes, 0);
    const topicsPlanned = new Set();
    days.forEach(d => d.sessions.forEach(s => { if (s.topicId) topicsPlanned.add(s.progId + '::' + s.topicId); }));

    const stats = {
      totalTasks: total,
      scheduledTasks: scheduled,
      overflowTasks: overflow,
      remainingTopics: remainingTopics(cfg).length,
      daysInRange: span + 1,
      daysGenerated: days.length,
      studyDays,
      sundayDays,
      totalMinutes,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      topicsPlanned: topicsPlanned.size,
      finishDate: finishISO,
      bufferDays: finishISO ? daysBetweenISO(finishISO, end) : null,
      avgMinutesPerDay: days.length ? Math.round(totalMinutes / days.length) : 0,
      rangeStart: start,
      rangeEnd: end,
      today
    };

    return { cfg, days, weeks, tasks, stats, warnings: silent ? [] : buildWarnings(stats, cfg) };
  }

  /* Extra wall-clock minutes a session adds to a day.

     A day of n sessions spans sum(durations) + (n-1)*break, so adding the
     (n+1)-th session costs duration + n*break. Getting this wrong makes
     the budget check disagree with the printed times and overruns the day. */
  function sessionCost(day, cfg, task) {
    return task.minutes + day.sessions.length * cfg.breakMin;
  }

  /* Total wall-clock span of a finished day. */
  function daySpan(day, cfg) {
    return day.minutes + Math.max(0, day.sessions.length - 1) * cfg.breakMin;
  }

  /* Fill one day from the task queue.

     Naive "take the head until it doesn't fit" wastes the day's tail: a
     45m topic will not fit in a 30m remainder, so the day closes 30m
     short and the queue crawls. So when the head does not fit we scan
     forward for the next task that does and schedule that instead; the
     head then opens the next day (it always fits on an empty day).
     Lookahead is capped to keep ordering sane, and a TEST is only pulled
     in once its own LEARN has actually been scheduled. */
  function fillDay(day, cfg, tasks, ref) {
    const budget = cfg.hoursPerDay * 60;
    const total = tasks.length;
    const LOOKAHEAD = 6;

    let guard = 0;
    while (ref.done < total && guard++ < 200) {
      /* advance the head past anything already taken */
      while (ref.ci < total && ref.taken[ref.ci]) ref.ci++;

      if (ref.ci >= total) break;

      const head = tasks[ref.ci];
      let pick = ref.ci;

      if (day.minutes + sessionCost(day, cfg, head) > budget) {
        pick = -1;
        for (let k = ref.ci + 1; k < Math.min(total, ref.ci + 1 + LOOKAHEAD); k++) {
          if (ref.taken[k]) continue;
          const cand = tasks[k];
          if (day.minutes + sessionCost(day, cfg, cand) > budget) continue;
          if (cand.type === TASK.TEST && !ref.learned[key(cand)]) continue;
          pick = k;
          break;
        }
        if (pick === -1) return;
      }

      const task = tasks[pick];
      addSession(day, cfg, task);
      ref.taken[pick] = true;
      ref.done++;
      if (task.type === TASK.LEARN) ref.learned[key(task)] = true;
    }
  }

  function key(t) { return t.progId + '::' + t.topicId; }

  /* Adds a session. day.minutes tracks occupied time only; breaks are
     implied between sessions, so times stay contiguous without drift. */
  /* Adds a session. day.minutes counts occupied session time only; the
     n-th session starts after n breaks, so a day of 3 sessions spans
     sum(durations) + 2*break with no gap and no drift. */
  function addSession(day, cfg, task) {
    const n = day.sessions.length;
    const cursor = parseClock(cfg.startTime) + day.minutes + n * cfg.breakMin;
    day.sessions.push(Object.assign({}, task, {
      startMin: cursor,
      endMin: cursor + task.minutes,
      startTime: fmtClock(cursor),
      endTime: fmtClock(cursor + task.minutes)
    }));
    day.minutes += task.minutes;
    if (task.topicId) {
      if (day.topicIds.indexOf(task.topicId) < 0) day.topicIds.push(task.topicId);
      if (day.progIds.indexOf(task.progId) < 0) day.progIds.push(task.progId);
    }
  }

  /* Topics with activity that are not yet mastered — used to build
     the Sunday weekly-test brief. */
  function collectWeekTopics() {
    const LD = window.LD;
    const out = [];
    LD.state.programs.forEach(p => {
      p.topics.forEach(tp => {
        if (LD.isTopicDone(tp)) return;
        if (tp.testTaken || tp.completions > 0 ||
            tp.status === LD.STATUS.LEARNING || tp.status === LD.STATUS.PRACTICED) {
          out.push(p.name + ' · ' + tp.title);
        }
      });
    });
    return out.slice(0, 12);
  }

  function groupWeeks(days, cfg) {
    const weeks = [];
    let cur = null;
    days.forEach(d => {
      const ws = weekStartISO(d.date);
      if (!cur || cur.startDate !== ws) {
        cur = { startDate: ws, endDate: d.date, days: [], minutes: 0, topics: [], programs: [] };
        weeks.push(cur);
      }
      cur.days.push(d);
      cur.endDate = d.date;
      cur.minutes += d.minutes;
      d.sessions.forEach(s => {
        if (s.topicId) {
          const key = s.progId + '::' + s.topicId;
          if (cur.topics.indexOf(key) < 0) cur.topics.push(key);
        }
        if (s.progName && cur.programs.indexOf(s.progName) < 0) cur.programs.push(s.progName);
      });
    });
    weeks.forEach((w, i) => { w.index = i + 1; });
    return weeks;
  }

  /* ============================================================
     WARNINGS + AUTO-FIX SUGGESTIONS
     ============================================================ */
  function buildWarnings(stats, cfg) {
    const out = [];
    if (stats.totalTasks === 0) {
      out.push({ level: 'ok', icon: '🎉', text: 'Nothing left to schedule — every topic is already tested. Keep your streak with weekly revision only.' });
      return out;
    }
    if (stats.overflowTasks > 0) {
      const s = suggestions(cfg);
      out.push({
        level: 'bad', icon: '⚠️',
        text: 'Over capacity: ' + stats.overflowTasks + ' task(s) will not fit by ' +
          fmtDateLong(cfg.endDate) + '. Fix it with one of the buttons below.'
      });
      out.push({
        level: 'info', icon: '🔧',
        text: 'Suggested fix: ' + (s.hoursFits ? s.hoursPerDay + 'h/day' : 'no hours value works') +
          (s.endFits ? ' · or move the deadline to ' + fmtDateLong(s.endDate) : '') +
          ' · or drop ADVANCED topics to shrink the queue.'
      });
    } else if (stats.bufferDays != null && stats.bufferDays >= 7) {
      out.push({
        level: 'ok', icon: '✅',
        text: 'You finish on ' + fmtDateLong(stats.finishDate) + ' — ' + stats.bufferDays +
          ' days of slack before ' + fmtDateLong(cfg.endDate) + '. Good buffer for revision or extra projects.'
      });
    } else if (stats.finishDate) {
      out.push({
        level: 'warn', icon: '🟡',
        text: 'Tight but doable: finishing ' + fmtDateLong(stats.finishDate) + ', ' +
          Math.max(0, stats.bufferDays) + ' day(s) before the deadline. Do not miss study days.'
      });
    }
    return out;
  }

  /* What settings would make the plan fit? Uses silent runs so the
     suggestion search never recurses back into warning generation. */
  function suggestions(cfg) {
    const base = Object.assign({}, cfg);
    const fits = (c) => {
      const r = buildPlan(c, true);
      return r.stats.overflowTasks === 0 && !!r.stats.finishDate;
    };

    let hoursPerDay = cfg.hoursPerDay;
    let hoursFits = fits(base);
    if (!hoursFits) {
      for (let h = cfg.hoursPerDay + 0.5; h <= 12; h += 0.5) {
        if (fits(Object.assign({}, base, { hoursPerDay: h }))) { hoursPerDay = h; hoursFits = true; break; }
      }
    }

    let endDate = cfg.endDate;
    let endFits = hoursFits;
    if (!endFits) {
      for (let extra = 7; extra <= 120; extra += 7) {
        const cand = addDaysISO(cfg.endDate, extra);
        if (fits(Object.assign({}, base, { endDate: cand }))) { endDate = cand; endFits = true; break; }
      }
    }

    return { hoursPerDay, hoursFits, endDate, endFits, includeAdvanced: cfg.includeAdvanced };
  }

  function overflowFor(cfg) { return buildPlan(cfg, true).stats.overflowTasks; }

  /* ============================================================
     FORMATTING (used by the UI)
     ============================================================ */
  function fmtDateLong(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function fmtDateNum(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  function dowName(iso) {
    return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' });
  }

  return {
    DEFAULTS, TASK, TASK_META, PROGRAM_ORDER,
    getSettings, setSettings, resetSettings,
    buildPlan, buildTasks, remainingTopics, suggestions,
    addDaysISO, daysBetweenISO, weekStartISO, fmtClock, fmtDur,
    fmtDateLong, fmtDateNum, dowName, clamp, round5
  };
})();

window.Schedule = Schedule;
