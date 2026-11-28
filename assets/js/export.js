/* ============================================================
   PERSONAL LEARNING DASHBOARD - PDF / PRINT EXPORT
   Builds the final course summary as a real paginated document.

   Two outputs, as requested:
     .print()  -> the browser's print dialog (Save as PDF)
     .pdf()    -> a direct .pdf download via jsPDF

   jsPDF's built-in fonts are WinAnsi, so every string is sanitised: the UI is
   full of emoji and typographic dashes that would otherwise throw or render as
   black boxes on the page.
   ============================================================ */

(function () {
  const LD = window.LD;

  const PAGE = { w: 210, h: 297 };   // A4 in mm
  const M = { top: 16, bottom: 16, left: 15, right: 15 };
  const CW = PAGE.w - M.left - M.right;   // content width

  const GREY = [110, 110, 110];
  const DARK = [26, 26, 26];
  const RED = [190, 40, 40];
  const GREEN = [30, 140, 70];

  /* ---------- text safety ---------- */

  const REPLACEMENTS = {
    '\u2014': ' - ', '\u2013': '-', '\u2212': '-',
    '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"',
    '\u2026': '...', '\u2022': '-', '\u00B7': '-', '\u2192': '->',
    '\u2190': '<-', '\u2713': 'v', '\u2714': 'v', '\u2717': 'x',
    '\u26A0': '!', '\u23F1': '', '\u2B50': '', '\u26A1': '',
    '\u2705': '', '\u274C': '', '\u21A9': 'v', '\u270D': '',
    '\u2265': '>=', '\u2264': '<=', '\u00D7': 'x', '\u2260': '!=',
    '\u00A0': ' ', '\u0928': ''
  };

  /** Replace anything jsPDF cannot encode, so no glyph is silently dropped. */
  function safe(str) {
    let s = String(str == null ? '' : str);
    Object.keys(REPLACEMENTS).forEach(ch => { s = s.split(ch).join(REPLACEMENTS[ch]); });
    /* Emoji, arrows and symbols outside Latin-1 have no glyph in the built-in
       fonts: strip the surrogate pairs, then anything still out of range. */
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '');
    s = s.replace(/[^\x00-\xFF]/g, '');
    return s.replace(/[ \t]{2,}/g, ' ').trim();
  }

  /* ---------- document writer ---------- */

  function Writer(doc) {
    this.doc = doc;
    this.y = M.top;
    this.page = 1;
  }

  Writer.prototype.footer = function () {
    const d = this.doc;
    d.setFont('helvetica', 'normal');
    d.setFontSize(8);
    d.setTextColor(...GREY);
    d.text('Page ' + this.page, PAGE.w / 2, PAGE.h - 8, { align: 'center' });
  };

  Writer.prototype.newPage = function () {
    this.footer();
    this.doc.addPage();
    this.page++;
    this.y = M.top;
  };

  /** Guarantee `h` mm of vertical room, else start a new page. */
  Writer.prototype.room = function (h) {
    if (this.y + h > PAGE.h - M.bottom - 6) this.newPage();
  };

  /** Word-wrapped paragraph. Returns nothing. */
  Writer.prototype.para = function (str, opts) {
    const o = opts || {};
    const size = o.size || 10;
    const style = o.style || 'normal';
    const indent = o.indent || 0;
    const width = CW - indent;
    const d = this.doc;

    d.setFont('helvetica', style);
    d.setFontSize(size);
    d.setTextColor(...(o.color || DARK));

    const lines = d.splitTextToSize(safe(str), width);
    const lh = size * 0.42 + 1.4;

    lines.forEach(line => {
      this.room(lh);
      d.text(line, M.left + indent, this.y);
      this.y += lh;
    });
    this.y += (o.after != null ? o.after : 1.6);
  };

  Writer.prototype.rule = function () {
    this.room(4);
    const d = this.doc;
    d.setDrawColor(215, 215, 215);
    d.setLineWidth(0.2);
    d.line(M.left, this.y, PAGE.w - M.right, this.y);
    this.y += 4;
  };

  /** Section heading with a coloured underline. Keeps with its content. */
  Writer.prototype.heading = function (str) {
    this.room(16);
    const d = this.doc;
    d.setFont('helvetica', 'bold');
    d.setFontSize(13);
    d.setTextColor(...DARK);
    d.text(safe(str), M.left, this.y);
    this.y += 2.2;
    d.setDrawColor(...DARK);
    d.setLineWidth(0.4);
    d.line(M.left, this.y, M.left + 26, this.y);
    this.y += 5.5;
  };

  /** "- item" lines, kept together where they fit. */
  Writer.prototype.bullets = function (arr, opts) {
    if (!arr || !arr.length) return;
    const o = opts || {};
    const size = o.size || 10;
    const d = this.doc;
    const indent = o.indent == null ? 4 : o.indent;
    const width = CW - indent - 3;
    d.setFont('helvetica', o.style || 'normal');
    d.setFontSize(size);
    d.setTextColor(...(o.color || DARK));

    arr.forEach(item => {
      const lines = d.splitTextToSize(safe(item), width);
      const lh = size * 0.42 + 1.2;
      this.room(lh * Math.min(lines.length, 3));
      d.setFont('helvetica', o.style || 'normal');
      d.setTextColor(...(o.color || DARK));
      d.text('-', M.left + indent, this.y);
      d.setTextColor(...(o.color || DARK));
      lines.forEach((ln, i) => {
        if (i > 0) this.room(lh);
        d.text(ln, M.left + indent + 3, this.y);
        this.y += lh;
      });
    });
    this.y += (o.after != null ? o.after : 1.6);
  };

  /** Numbered label + value on one line, wrapping the value underneath. */
  Writer.prototype.field = function (label, value) {
    this.para(label + ': ' + value, { size: 10 });
  };

  /* ---------- document assembly ---------- */

  function build(p) {
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    const w = new Writer(doc);
    const s = LD.finalSummary(p);
    const course = LD.getCourseNote(p.id);

    /* --- cover block --- */
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...DARK);
    doc.text(safe(p.name), M.left, w.y);
    w.y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(...GREY);
    doc.text('Final Course Summary', M.left, w.y);
    w.y += 5;
    doc.setFontSize(8.5);
    doc.text(
      s.isComplete ? 'Completed on ' + s.completedOn : 'In progress - generated ' + LD.todayISO(),
      M.left, w.y
    );
    w.y += 6;
    w.rule();

    /* --- result grid, two columns --- */
    const cells = [
      ['Completion', s.completion + '%'],
      ['Topics done', s.done + ' / ' + s.total],
      ['Duration', s.actualDays + ' of ' + s.targetDays + ' days'],
      ['Test average', s.avg != null ? s.avg + '%' : 'no tests taken'],
      ['Pass mark', (p.passingScore || 70) + '%'],
      ['Strong topics', String(s.strong.length)],
      ['Needs revision', String(s.weak.length)],
      ['Tests taken', String(s.history.length)]
    ];
    const colW = CW / 2;
    let rowTop = w.y;
    cells.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = M.left + col * colW;
      const y = rowTop + row * 11;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...GREY);
      doc.text(safe(c[0]), x, y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...DARK);
      doc.text(safe(c[1]), x, y + 4.6);
    });
    w.y = rowTop + Math.ceil(cells.length / 2) * 11 + 3;
    w.rule();

    /* --- course overview (static notes, always present) --- */
    w.heading('Overview');
    if (course && course.overview) {
      w.para(course.overview, { size: 10.5 });
    } else {
      w.para(
        s.isComplete
          ? 'This course is finished, but no written overview has been added to the notes library yet.'
          : 'This course is still in progress, so the final summary is not available yet. Finish every required topic to unlock it.',
        { size: 10.5, color: GREY, style: 'italic' }
      );
    }

    if (course) {
      if (course.mustKnow && course.mustKnow.length) {
        w.heading('Must Know');
        w.bullets(course.mustKnow);
      }
      if (course.pitfalls && course.pitfalls.length) {
        w.heading('Common Mistakes');
        w.bullets(course.pitfalls, { color: RED });
      }
    }

    /* --- strong / weak, from real test data --- */
    if (s.strong.length) {
      w.heading('Strong Topics');
      w.bullets(s.strong.slice(0, 25).map(x => x.topic.title + ' - ' + x.score + '%'),
        { style: 'normal', color: GREEN });
    }
    if (s.weak.length) {
      w.heading('Needs Revision');
      w.bullets(s.weak.map(x => x.topic.title +
        (x.score != null ? ' - ' + x.score + '%' : ' - not tested yet')), { color: RED });
    }
    if (s.chainTopics && s.chainTopics.length) {
      w.heading('Quick Revision Chain');
      w.para(s.chainTopics.map(t => t.title).join('  ->  '), { size: 9.5, color: GREY });
    }

    /* --- per-topic notes --- */
    const noteTopics = p.topics.filter(tp => LD.getTopicNote(p.id, tp.title));
    if (noteTopics.length) {
      /* Only break the page when this section would otherwise start at the very
         bottom; a short course should not waste two near-empty pages. */
      w.room(70);
      w.heading('Topic Notes (' + noteTopics.length + ')');
      w.para('Revision notes for every topic that has notes, in course order.',
        { size: 9, color: GREY, style: 'italic' });

      noteTopics.forEach(tp => {
        const n = LD.getTopicNote(p.id, tp.title);
        /* Keep a topic's heading with at least its first lines. */
        w.room(24);
        w.para(tp.title, { size: 11.5, style: 'bold', after: 1.2 });
        w.para(n.summary, { size: 9.8, after: 1.2 });
        if (n.keyPoints && n.keyPoints.length) {
          w.bullets(n.keyPoints, { size: 9.5, indent: 2, after: 1.2 });
        }
        if (n.example) {
          w.para('Example: ' + n.example, { size: 9.3, style: 'italic', indent: 2, after: 1.2 });
        }
        if (n.gotchas && n.gotchas.length) {
          w.bullets(n.gotchas.map(g => 'Careful: ' + g), { size: 9.3, indent: 2, color: RED, after: 2 });
        }
        w.y += 1.5;
      });
    } else {
      w.heading('Topic Notes');
      w.para('No notes have been written for this course yet.', { size: 9.5, color: GREY, style: 'italic' });
    }

    /* --- test history --- */
    if (s.history.length) {
      w.room(50);
      w.heading('Test History');
      s.history.forEach((h, i) => {
        w.para(
          (i + 1) + '. ' + h.topicTitle + ' - ' + h.score + '/' + h.total +
          ' (' + h.percentage + '%) - ' + (h.passed ? 'passed' : 'failed') +
          ' - ' + String(h.timestamp).slice(0, 10),
          { size: 9.2 }
        );
      });
    }

    w.footer();

    const name = safe(p.name).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course';
    return { doc, name };
  }

  /* ---------- public API ---------- */

  const SummaryExport = {
    /** Open the browser print dialog on the on-screen summary. */
    print: function () {
      document.body.classList.add('printing-summary');
      const done = () => {
        document.body.classList.remove('printing-summary');
        window.removeEventListener('afterprint', done);
      };
      window.addEventListener('afterprint', done);
      /* Safari never fires afterprint reliably; a timeout is the safety net. */
      setTimeout(done, 60000);
      window.print();
    },

    /** Direct .pdf download. */
    pdf: function (p) {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error('PDF library did not load. Check your connection and reload.');
      }
      const out = build(p);
      const stamp = LD.todayISO();
      out.doc.save(out.name + '-summary-' + stamp + '.pdf');
    },

    /* exported for tests */
    _build: build,
    _safe: safe
  };

  window.SummaryExport = SummaryExport;
})();
