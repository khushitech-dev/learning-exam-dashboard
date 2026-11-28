/* ============================================================
   NOTES LIBRARY — hand-written revision notes, one per topic.

   Why this exists
   ---------------
   The AI generator was removed. It could not be trusted as a revision
   source: a free model returns a topic list instead of notes, one request
   for a whole course blows past the 30s function limit, and a 1-year-old
   cache is exactly the thing you cannot verify. These notes are static,
   reviewed text that ships with the site, so they work offline and never
   change under you.

   Shape (matches what getTopicNote() returns):
     { summary, keyPoints: [], example, gotchas: [] }

   Course shape (matches getCourseNote()):
     { overview, mustKnow: [], pitfalls: [], plan: [] }

   How to add notes for a topic: add one key under the course id, using the
   topic's EXACT title from data.js. A typo means the notes silently do not
   appear, so build-site.js checks the titles at build time.
   ============================================================ */
(function () {
  'use strict';

  window.LD_NOTES = Object.assign(window.LD_NOTES || {}, {

    /* ==========================================================
       HTML
       ========================================================== */
    html: {
      'Structure & Tags': {
        summary: 'An HTML document is a tree of elements. The browser reads it top to bottom and builds a DOM tree from it. Every tag you open you must close, and nesting must be correct, otherwise the browser "fixes" your markup and your CSS selectors stop matching what you wrote.',
        keyPoints: [
          'Skeleton: <!DOCTYPE html> → <html> → <head> (metadata, not shown) → <body> (everything visible).',
          'DOCTYPE tells the browser to use standards mode, not quirks mode.',
          'head holds <title>, <meta charset="UTF-8">, links to CSS and JS. body holds content.',
          'Tags are usually written <name>content</name>; void tags have no closing tag: <img>, <br>, <hr>, <input>, <meta>, <link>.',
          'Attributes go inside the opening tag: <a href="url" title="tooltip">. Values are quoted.',
          'Indentation is cosmetic in HTML but it is how humans read nesting — keep it.',
          'The browser silently repairs bad nesting, so a wrong tag shows up as a styling bug far away from the cause.'
        ],
        example: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>My Page</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello</h1>\n  <p>First paragraph.</p>\n  <img src="cat.png" alt="A cat">\n  <script src="app.js"></script>\n</body>\n</html>',
        gotchas: [
          'Do not use <br> for spacing — that is CSS margin/padding.',
          'A stray </div> breaks every rule that comes after it.',
          '<title> is required for SEO and the browser tab, and it lives in head, not body.'
        ]
      },

      'Headings & Paragraphs': {
        summary: 'Headings h1–h6 give a document its outline and are what screen readers and search engines use to understand structure. There is only one h1 per page — it is the page title. Heading levels must not skip (no h2 straight to h4). Paragraphs are <p> blocks separated by blank lines; <br> is only for a deliberate line break inside a sentence.',
        keyPoints: [
          '<h1> once per page (the main heading), <h2> for sections, <h3> for subsections, down to <h6>.',
          'Never skip a level: h1 → h2 → h3. Jumping to h4 breaks the outline for screen readers.',
          '<p> holds a block of text. The browser adds margins around it — do not add <br><br> between paragraphs.',
          'Use <br> only for a hard line break inside a line, like an address block.',
          'Font size is NOT a heading level. If a heading looks too big, change the CSS, do not jump to <h1>.',
          'Headings create anchors: <h2 id="forms"> is linkable as page.html#forms.',
          'Keep headings descriptive ("Payment Methods"), not generic ("Overview").'
        ],
        example: '<h1>Checkout</h1>\n\n<h2>Payment Methods</h2>\n<p>We accept cards and bank transfer.</p>\n\n<h3>Bank Transfer</h3>\n<p>Send the payment to:</p>\n<p>Bank: Example Bank<br>\nAccount: 12345678</p>',
        gotchas: [
          'Using <h1> for a logo or section title gives a page many h1s and breaks the outline.',
          'Skipping levels is a real accessibility failure, not a style choice.'
        ]
      },

      'Links & Images': {
        summary: '<a> makes anything clickable and <img> embeds a picture. Both need a fallback: alt text for images, and a title or visible text for links. A link whose text is "click here" tells the user nothing when it is read out of context, which is how links get followed by accident.',
        keyPoints: [
          '<a href="https://site.com" target="_blank" rel="noopener">text</a> — target="_blank needs rel="noopener" so the new page cannot read your window.',
          'Relative paths: href="about.html", "../up.html", "/root/path". Absolute: "https://...".',
          'A link with no href is not a link — it renders as plain text and cannot be focused or copied.',
          '<img src="a.png" alt="short description" width="200" height="150"> — always give width/height so the page does not jump while loading.',
          'alt is for when the image fails or a screen reader reads it. Use alt="" for purely decorative images so it is skipped.',
          'Use <picture> with srcset for responsive/retina images, or <img loading="lazy"> below the fold.',
          'Never hotlink someone else\'s image in production — it can break any time and is slow.'
        ],
        example: '<a href="https://developer.mozilla.org" target="_blank" rel="noopener">\n  MDN Web Docs\n</a>\n\n<img src="photos/dog.jpg" alt="A golden retriever running on grass"\n     width="640" height="427" loading="lazy">',
        gotchas: [
          'target="_blank" without rel="noopener" is a security hole (reverse tabnabbing).',
          'Forgetting alt="" on a decorative image makes screen readers read the file name out loud.',
          'href="#" jumps to the top of the page — it is a placeholder, not a link.'
        ]
      },

      'Lists': {
        summary: 'Three list types: <ul> unordered (bullets), <ol> ordered (numbers), and <dl> for term/definition pairs. Use a list whenever items are a sequence or a set — screen readers announce "list of 5 items", which a pile of <div>s never does. The only allowed child is <li>.',
        keyPoints: [
          '<ul><li>item</li></ul> for bullets, <ol><li>item</li></ol> for steps in order.',
          'The browser numbers <ol> for you — never type "1." inside an <li>.',
          'ol type="a" gives a, b, c. Use start="5" to continue numbering from a step.',
          'Start a new list with <ol start="N"> instead of a second list, so the numbering stays continuous.',
          'Lists nest: <li> can contain another <ul> or <ol> for sub-points.',
          'Only <li> is a valid direct child of <ul>/<ol>. Text straight inside <ul> is invalid.',
          '<dl><dt>term</dt><dd>definition</dd></dl> for glossaries and key-value info.'
        ],
        example: '<h3>How to deploy</h3>\n<ol>\n  <li>Run the tests</li>\n  <li>Build the project</li>\n  <li>\n    Push the tag\n    <ul>\n      <li>annotated tag</li>\n      <li>plain tag</li>\n    </ul>\n  </li>\n</ol>\n\n<ol start="4">\n  <li>Fourth step (numbering continues from 4)</li>\n</ol>',
        gotchas: [
          'Typing "• " or "1. " as text inside a div instead of using <ul>/<ol> kills the semantics.',
          'Putting <p> directly inside <ul> is invalid — it must be inside an <li>.'
        ]
      },

      'Tables': {
        summary: 'A <table> shows tabular data: rows and columns that belong together. It needs <thead>, <tbody> and <th> for headers. Screen readers use headers to announce "row 3, Price column", so a table without <th> is unusable without sight. Tables are not for page layout — that is what CSS Grid and Flexbox are for.',
        keyPoints: [
          '<table> → <thead> (column headers) + <tbody> (data rows). The browser adds <tbody> for you if you omit it.',
          '<th> is a header cell and is bold + centred by default. <td> is a normal data cell.',
          'scope="col" on column headers and scope="row" on row headers tell screen readers how to read the table.',
          'Use <caption> as the first child of <table> for a visible title. <th colspan="2"> and rowspan="2" merge cells.',
          'CSS for alignment: text-align on cells, vertical-align for vertical position.',
          'Only <table> elements may sit directly in a <tr>; only <tr> directly in <thead>/<tbody>.',
          'On small screens a wide table needs overflow-x: auto on a wrapper, not smaller fonts.'
        ],
        example: '<table>\n  <caption>Monthly results</caption>\n  <thead>\n    <tr><th scope="col">Month</th><th scope="col">Score</th></tr>\n  </thead>\n  <tbody>\n    <tr><th scope="row">January</th><td>82%</td></tr>\n    <tr><th scope="row">February</th><td>91%</td></tr>\n  </tbody>\n</table>',
        gotchas: [
          'Never use tables for layout — screen readers then announce the layout as data.',
          'Forgetting border-collapse: collapse in CSS makes double borders show.'
        ]
      },

      'Forms': {
        summary: 'A <form> collects user input and submits it. Inputs need a <label> bound to them with for/id, otherwise clicking the label does nothing and screen readers announce an unlabelled box. The method decides where the data goes: GET puts it in the URL, POST sends it in the body.',
        keyPoints: [
          '<form action="/signup" method="post"> — GET for search/filtering, POST for anything that changes data.',
          'Every control needs <label for="id"> plus <input id="id">. The for/id pair is what makes them connected.',
          'Placeholder text is a hint, not a label — it disappears the moment the user types.',
          'required, minlength, maxlength, min, max, pattern and type="email" give you free browser validation.',
          'The name attribute is the key sent to the server. An input with no name is not submitted at all.',
          'A disabled input is not submitted; a readonly input is submitted but not editable.',
          'type="submit" (default in a form) sends the form. type="button" does nothing on its own.',
          'For files use <input type="file"> and the form needs enctype="multipart/form-data".'
        ],
        example: '<form action="/signup" method="post">\n  <label for="email">Email address</label>\n  <input type="email" id="email" name="email" required autocomplete="email">\n\n  <label for="pw">Password</label>\n  <input type="password" id="pw" name="password" required minlength="8">\n\n  <label><input type="checkbox" name="terms" required> I accept the terms</label>\n\n  <button type="submit">Create account</button>\n</form>',
        gotchas: [
          'A <label> with no for= and an <input> with no id= are not linked — the click does nothing.',
          'Required + type="email" still needs server-side validation; the browser check is a convenience only.',
          'Putting a <button> inside a form without type="button" submits the form by accident.'
        ]
      },

      'Input Types': {
        summary: 'The type attribute decides what keyboard, what validation and what mobile keyboard the user gets. Picking the right type is most of accessibility for forms. Search, email, tel, number, date, url, color, range and file all exist — using type="text" for an email field is the most common mistake.',
        keyPoints: [
          'type="text" default, type="email" gives an @ key and validates the shape.',
          'type="number" gives a numeric keypad and min/max/step; the value still arrives as a string.',
          'type="tel" opens the phone keypad, type="url" and type="search" likewise.',
          'type="date", type="time", type="datetime-local" open a native picker on every platform.',
          'type="range" is a slider — always pair it with a visible value and a label.',
          'type="color" opens the OS colour picker; the value is a hex string.',
          'type="checkbox" is on/off or a set of independent values (same name, different value).',
          'type="radio" with the same name is a mutually exclusive group — one choice only.',
          'type="file" uploads; add accept="image/*" to limit the picker and multiple for many files.',
          'type="hidden" is submitted but invisible — never put a secret in one, anyone can edit it.'
        ],
        example: '<label for="qty">Quantity</label>\n<input type="number" id="qty" name="qty" min="1" max="99" step="1" value="1">\n\n<label for="plan">Plan</label>\n<select id="plan" name="plan">\n  <option value="free">Free</option>\n  <option value="pro" selected>Pro</option>\n</select>\n\n<label for="d">Start date</label>\n<input type="date" id="d" name="start">',
        gotchas: [
          'type="number" silently returns "" for bad input, so validate on the server.',
          'Two checkboxes with the same name and no different value overwrite each other on submit.',
          'Radio buttons only stay grouped while the name attribute is identical.'
        ]
      },

      'Semantic HTML': {
        summary: 'Semantic HTML means using the tag that describes the meaning of the content, not the one that looks right. <nav>, <header>, <main>, <article>, <section>, <aside>, <footer>, <figure> tell the browser, search engines and assistive tech what each region is. One <main> per page, and it should not be nested inside article, aside, footer, header or nav.',
        keyPoints: [
          '<header> intro content, <nav> navigation links, <main> the unique content, <footer> closing info.',
          '<article> is a standalone, reusable piece (a blog post). <section> is a thematic group with a heading.',
          '<aside> is tangential content — a sidebar or a pull quote, not the main text.',
          '<figure> + <figcaption> pairs an image with its caption.',
          'Headings in a <section> give that section a name; a <section> without a heading is just a div.',
          'Landmarks let screen reader users jump straight to main content.',
          'Reaching for <div> for everything is the usual reason a page has no usable outline.',
          'Outdated presentational tags like <center>, <font>, <marquee> are deprecated — use CSS.'
        ],
        example: '<body>\n  <header>\n    <h1>My Blog</h1>\n    <nav aria-label="Main">\n      <a href="/">Home</a> <a href="/about">About</a>\n    </nav>\n  </header>\n\n  <main>\n    <article>\n      <h2>My first post</h2>\n      <p>Post body…</p>\n      <figure>\n        <img src="a.png" alt="A diagram">\n        <figcaption>How it fits together</figcaption>\n      </figure>\n    </article>\n  </main>\n\n  <aside>\n    <h2>Related</h2>\n  <ul><li><a href="/x">Other post</a></li></ul>\n  </aside>\n\n  <footer><p>&copy; 2026</p></footer>\n</body>',
        gotchas: [
          'A <div class="header"> is invisible to a screen reader; <header> is not.',
          'A <main> nested inside <article> is invalid and breaks skip-to-content links.'
        ]
      },

      'Media (Audio/Video)': {
        summary: '<video> and <audio> are replaced elements: they render a native player. They need a source, controls, and text alternatives. Video needs width/height to reserve space, and captions as a <track> — an uncaptioned video is unusable for many people. Use preload="none" for large files.',
        keyPoints: [
          '<video controls width="640" poster="thumb.jpg"> with <source src="a.mp4" type="video/mp4"> inside.',
          'Multiple <source> children let the browser pick the format it can play (WebM first, MP4 fallback).',
          'controls is required — without it the user cannot play, pause or seek.',
          'Always add <track kind="captions" src="a.vtt" srclang="en" label="English" default>.',
          'poster is the image shown before playback; preload="none" or "metadata" saves bandwidth.',
          'autoplay is ignored unless the video is muted, and it is bad manners — do not autoplay.',
          'Use playsinline so iOS does not force fullscreen, and loop for short ambient clips.',
          'object-fit: cover / contain controls how the video fills its box.',
          'Plain <img> with alt is still better than video for a static image.'
        ],
        example: '<video controls width="640" height="360" poster="thumb.jpg" preload="metadata">\n  <source src="clip.webm" type="video/webm">\n  <source src="clip.mp4" type="video/mp4">\n  <track kind="captions" src="clip.vtt" srclang="en" label="English" default>\n  Your browser cannot play this video.\n</video>\n\n<audio controls src="song.mp3"></audio>',
        gotchas: [
          'autoplay with sound is blocked by every mobile browser — always pair it with muted.',
          'A missing <track> means deaf users get nothing at all.',
          'A video with no width/height shifts the whole page as it loads.'
        ]
      },

      'Meta & SEO': {
        summary: 'The <head> tells the browser and the search engine what the page is. The essentials are charset (or text turns to gibberish), viewport (or the page is unreadable on a phone), a unique <title>, and a meta description used as the search result snippet. Open Graph tags control how the link looks when shared.',
        keyPoints: [
          '<meta charset="UTF-8"> must be the first thing in <head> — it fixes how the file is decoded.',
          '<meta name="viewport" content="width=device-width, initial-scale=1"> is what makes a mobile layout work.',
          '<title> is the single most important on-page SEO tag. One per page, unique, with the brand at the end.',
          '<meta name="description"> ~150-160 characters, written as ad copy because it is the search snippet.',
          'Open Graph: og:title, og:description, og:image, og:url control link previews on WhatsApp, Slack, Facebook.',
          'twitter:card="summary_large_image" controls the preview on X.',
          'Canonical URL stops duplicate content being penalised: <link rel="canonical" href="https://…">.',
          'lang on <html> tells screen readers the pronunciation rules; hreflang says which language the page is in.',
          'Favicon: <link rel="icon" href="/favicon.ico">.'
        ],
        example: '<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Flexbox Layout — Complete Guide | MySite</title>\n  <meta name="description" content="Learn Flexbox in 20 minutes: containers, items, wrapping and every property explained with examples.">\n  <link rel="canonical" href="https://mysite.com/flexbox">\n\n  <meta property="og:type" content="article">\n  <meta property="og:title" content="Flexbox Layout — Complete Guide">\n  <meta property="og:image" content="https://mysite.com/og.png">\n  <link rel="icon" href="/favicon.ico">\n</head>',
        gotchas: [
          'A missing charset tag can corrupt every non-ASCII character on the page.',
          'No viewport meta = a desktop-width page shrunk to unreadable on a phone.',
          'og:image must be an absolute https URL or the preview is empty.'
        ]
      },

      'Accessibility': {
        summary: 'Accessibility (a11y) is writing HTML that works for everyone, permanently and without extra tooling. Four rules carry most of it: every image has alt text, every control has a label, the keyboard alone can reach and operate everything, and colour is never the only way information is conveyed. Semantic HTML gets you most of the way for free.',
        keyPoints: [
          'alt text: describe the meaning, not the pixels. Decorative images get alt="".',
          'Labels: <label for> for form controls, aria-label or visible text for buttons and links.',
          'Keyboard first: everything reachable by Tab, operable with Enter/Space/Escape. Never tabindex on a plain div.',
          'Focus must be visible — never outline: none without a replacement.',
          'Colour is never enough: pair red/green with an icon, a label or a pattern.',
          'Landmarks (<header>, <nav>, <main>) plus a "skip to content" link for keyboard users.',
          'aria-* only adds what HTML cannot express. aria-label on a <div> does nothing unless it has a role.',
          'aria-expanded, aria-selected, aria-current and aria-live are the ones you actually need.',
          'alt text on a decorative background image is empty, on a chart it is a short description of the trend.',
          'Test by unplugging the mouse, then by turning on a screen reader.'
        ],
        example: '<!-- visible label tied to the control -->\n<label for="search">Search courses</label>\n<input id="search" type="search" name="q">\n\n<!-- accessible icon button -->\n<button type="button" aria-label="Close dialog">✕</button>\n\n<!-- current page marked for screen readers -->\n<nav aria-label="Main">\n  <a href="/" aria-current="page">Home</a>\n</nav>\n\n<!-- status message announced politely -->\n<p role="status" aria-live="polite">Saved successfully.</p>\n\n<!-- skip link, first thing in body -->\n<a class="skip" href="#main">Skip to content</a>',
        gotchas: [
          'outline: none without a replacement style makes the page unusable with a keyboard.',
          'aria-label on a non-interactive, role-less element is ignored completely.',
          'Placeholder as the only label fails the moment someone types.'
        ]
      }
    },

    /* ==========================================================
       COURSE-LEVEL NOTES (the "read this in a year" summary)
       ========================================================== */
    htmlCourse: {
      overview: 'HTML (HyperText Markup Language) is a markup language used to build the structure of web pages. In very easy English: HTML is the skeleton of a page — it decides where the heading, paragraph, image, link, table and form go. It is not a programming language (there is no logic, no loops, no variables) and it is not for styling (that is CSS). In simple terms: HTML builds the basic structure of a website — headings, paragraphs, images, links, tables and forms. The browser reads it and builds a tree (DOM) that CSS and JavaScript can control.',
      why: [
        'To give a web page its structure: headings, paragraphs, lists and sections.',
        'To add content such as text, images, links, tables, audio and video.',
        'To collect user input with forms: login, signup, search and feedback.',
        'To tell browsers and search engines what each part of the page means (semantic tags).',
        'To let assistive technology such as screen readers understand and move around the page.'
      ],
      terms: [
        { term: 'Tag', meaning: 'A keyword in angle brackets, like <p> or <img>. It tells the browser what to do.' },
        { term: 'Element', meaning: 'An opening tag + content + closing tag, e.g. <p>Hello</p>.' },
        { term: 'Attribute', meaning: 'Extra information inside the opening tag, e.g. href="page.html".' },
        { term: 'Void element', meaning: 'A tag with no closing tag: <img>, <br>, <hr>, <input>, <meta>, <link>.' },
        { term: 'DOM', meaning: 'Document Object Model — the tree of elements the browser builds from your HTML.' },
        { term: 'Semantic tag', meaning: 'A tag that describes meaning, like <header>, <nav>, <main>, <footer>.' },
        { term: 'Nesting', meaning: 'Putting one element inside another. Tags must be closed in the correct order.' },
        { term: 'Attribute value', meaning: 'The text after the equals sign, usually in quotes, e.g. "logo.png".' }
      ],
      typesTitle: 'Important HTML Tags',
      types: [
        { name: '<html>', note: 'Root element that wraps the whole document.' },
        { name: '<head>', note: 'Holds metadata: title, charset, CSS and JS links. Not shown on the page.' },
        { name: '<title>', note: 'The text shown on the browser tab; also used by search engines.' },
        { name: '<body>', note: 'Contains everything the user can see.' },
        { name: '<h1> to <h6>', note: 'Headings from most important (h1) to least important (h6).' },
        { name: '<p>', note: 'A paragraph of text.' },
        { name: '<a>', note: 'A hyperlink to another page, file or section.' },
        { name: '<img>', note: 'An image. Void tag; needs src and alt.' },
        { name: '<ul>, <ol>, <li>', note: 'Unordered list, ordered list and list item.' },
        { name: '<table>, <tr>, <th>, <td>', note: 'Table, table row, header cell and data cell.' },
        { name: '<form>, <input>, <label>, <button>', note: 'Form, its input controls, labels and submit button.' },
        { name: '<div> and <span>', note: 'Generic containers with no meaning; used mainly for styling and layout.' }
      ],
      syntax: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My First Page</title>\n</head>\n<body>\n  <h1>Hello World</h1>\n  <p>This is my first paragraph.</p>\n</body>\n</html>',
      examples: [
        {
          title: 'A complete small page (heading, paragraph, link, image and button)',
          code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>My Page</title>\n</head>\n<body>\n  <h1>Welcome to HTML</h1>\n  <p>HTML gives a web page its structure.</p>\n\n  <a href="https://developer.mozilla.org">Learn more on MDN</a><br>\n  <img src="cat.jpg" alt="A small cat" width="200">\n\n  <button type="button">Click me</button>\n</body>\n</html>',
          output: 'A page with the big heading "Welcome to HTML", one paragraph, a clickable link, a 200px-wide image (or its alt text if the image file is missing), and a button.'
        },
        {
          title: 'Attributes in action',
          code: '<a href="https://example.com" id="home-link" class="nav-link">Home</a>\n<img src="logo.png" alt="Company logo">\n<input type="email" id="email" name="email" placeholder="you@example.com">',
          output: 'A link to example.com, a logo image with alternative text, and a text box that expects an email address.'
        }
      ],
      steps: [
        '<!DOCTYPE html> tells the browser to use modern standards mode.',
        '<html lang="en"> is the root element; lang="en" says the page is in English.',
        '<head> ... </head> holds information about the page, not visible content.',
        '<meta charset="UTF-8"> sets the character encoding so text shows correctly.',
        '<title>My First Page</title> sets the browser-tab title.',
        '<body> ... </body> holds everything the visitor sees.',
        '<h1>Hello World</h1> creates the main heading of the page.',
        '<p>This is my first paragraph.</p> creates a paragraph of text.'
      ],
      qa: [
        { q: 'What does HTML stand for and what is it used for?', a: 'HTML stands for HyperText Markup Language. It is used to create the structure and content of web pages: headings, paragraphs, images, links, tables and forms.' },
        { q: 'Is HTML a programming language?', a: 'No. It has no variables, loops or logic. It is a markup language that describes structure and meaning.' },
        { q: 'What is the difference between a tag and an element?', a: 'A tag is the keyword in angle brackets (<p>). An element is the whole thing: opening tag + content + closing tag (<p>Hello</p>).' },
        { q: 'What is a void element? Give two examples.', a: 'A void element has no closing tag. Examples: <img> and <br>.' },
        { q: 'Why is the alt attribute important on images?', a: 'It shows text when the image cannot load and is read aloud by screen readers, so the page stays usable and accessible.' },
        { q: 'What is the difference between <head> and <body>?', a: '<head> holds metadata (title, charset, CSS/JS links). <body> holds the visible content of the page.' },
        { q: 'Why should a page usually have only one <h1>?', a: 'The h1 is the main title of the page. More than one h1 breaks the document outline used by search engines and screen readers.' },
        { q: 'What are semantic HTML tags? Give examples.', a: 'They describe the meaning of the content: <header>, <nav>, <main>, <article>, <section>, <aside> and <footer>.' },
        { q: 'What is the purpose of <!DOCTYPE html>?', a: 'It tells the browser to render the page in standards mode instead of quirks mode.' },
        { q: 'How do you open a link in a new tab safely?', a: 'Use target="_blank" together with rel="noopener" so the new page cannot access the current window.' }
      ],
      practice: [
        'Write a complete HTML page with a heading, two paragraphs and a link.',
        'Create an ordered list of your daily routine.',
        'Build a table with 3 columns (Name, Roll No, Marks) and 4 data rows.',
        'Add an image with proper alt text and set its width to 300 pixels.',
        'Create a login form with an email field, a password field and a submit button.',
        'Use semantic tags to build a page with a header, nav, main section and footer.',
        'List five void elements in HTML.',
        'Explain in three lines the difference between <head> and <body>.'
      ],
      mustKnow: [
        'Document skeleton: <!DOCTYPE html> → <html> → <head> → <body>, with <meta charset> and viewport first in head.',
        'One h1 per page, heading levels never skipped, <p> for paragraphs instead of <br><br>.',
        'Void tags take no closing tag: <img>, <br>, <hr>, <input>, <meta>, <link>.',
        'Semantic landmarks — <header>, <nav>, <main>, <article>, <section>, <aside>, <footer> — replace generic <div>s.',
        'Every form control needs <label for> + matching id, and a name to be submitted.',
        'Pick the right input type: email, number, tel, date, search, file. It controls validation, keyboard and a11y.',
        'Tables are for data only, with <caption>, <thead> and <th scope>.',
        'Links: descriptive text, rel="noopener" whenever target="_blank". Images: meaningful alt, alt="" if decorative.'
      ],
      pitfalls: [
        'Styling in HTML (center, font, bgcolor) — all deprecated, and they fight CSS.',
        'Using tables or <div> soup for layout instead of Flexbox/Grid.',
        'Placeholder used as the only label — it vanishes as soon as the user types.',
        'A link labelled "click here" is meaningless out of context and gets clicked by mistake.',
        'Missing charset and viewport tags: garbled text on one device, unreadable on phones.',
        'outline: none without a visible replacement, which locks out keyboard users.',
        'Forgetting name on an input, so it is silently never sent to the server.'
      ],
      plan: [
        'Write a page by hand with no CSS: header, nav, main, article, aside, footer. Check it in the browser inspector.',
        'Build one form with six different input types and tab through the whole thing without a mouse.',
        'Run any page through an accessibility checker and fix every contrast and label warning.',
        'Re-read this summary in a month, then again before any interview — the tags are the fastest thing to forget.'
      ]
    }
  });
})();
