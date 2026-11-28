/* ============================================================
   NOTES LIBRARY - CSS
   ------------------------------------------------------------
   One file per course under assets/js/notes/. Every key MUST be
   the topic's exact title from data.js or build-site.js will
   report the topic as having no notes.

   Rich shape (rendered by app.js noteBlocks into the SAME layout
   HTML already uses):
     { definition, why[], terms[], types[], syntax,
       examples[{title,code,output}], steps[], mistakes[], qa[],
       quickRevision[] }
   ============================================================ */
(function () {
  'use strict';

  window.LD_NOTES = Object.assign(window.LD_NOTES || {}, {

    cssCourse: {
      overview: 'CSS (Cascading Style Sheets) styles and lays out web pages. In easy English: HTML builds the skeleton of a page and CSS is the paint and arrangement - colours, fonts, spacing, positions, and how it looks on a phone vs a desktop. In simple terms: HTML builds the structure, and CSS makes it look good. "Cascading" means when several rules match one element, CSS picks the winner by specificity, then source order.',
      why: [
        'To separate content (HTML) from presentation (CSS).',
        'To control colours, fonts, spacing, borders and backgrounds.',
        'To lay out pages with the box model, Flexbox and Grid.',
        'To make sites responsive on phones, tablets and desktops.',
        'To add motion with transitions and animations.'
      ],
      terms: [
        { term: 'Selector', meaning: 'The pattern that picks which elements a rule applies to.' },
        { term: 'Declaration', meaning: 'A property: value pair, e.g. color: red;.' },
        { term: 'Specificity', meaning: 'A score deciding which rule wins when several match.' },
        { term: 'Cascade', meaning: 'The algorithm that combines all rules into final values.' },
        { term: 'Box model', meaning: 'Every element is content + padding + border + margin.' }
      ],
      typesTitle: 'Ways to add CSS',
      types: [
        { name: 'Inline', note: 'style="color:red" on the element. Highest priority, hard to maintain.' },
        { name: 'Internal', note: 'A <style> block in <head>. Good for a single page.' },
        { name: 'External', note: 'A .css file linked with <link>. Best practice.' }
      ],
      syntax: 'selector {\n  property: value;\n}\n.button {\n  background: #2563eb;\n  color: white;\n  padding: 10px 16px;\n  border-radius: 6px;\n}',
      examples: [
        { title: 'Style a card with the box model', code: '.card {\n  width: 300px;\n  padding: 16px;\n  border: 1px solid #e2e8f0;\n  margin: 20px;\n  border-radius: 8px;\n}', output: 'A 300px-wide card with 16px inner padding, a light border, 20px outer margin and rounded corners.' }
      ],
      steps: [
        '.card selects every element with class="card".',
        'padding adds space inside the border; margin adds space outside.',
        'border-radius rounds the corners.'
      ],
      mistakes: [
        'Forgetting box-sizing: border-box, so width excludes padding/border.',
        'Using one id on many elements - ids must be unique; use classes.'
      ],
      qa: [
        { q: 'What is CSS and why is it "cascading"?', a: 'CSS styles web pages. It is cascading because when several rules match one element, conflicts are resolved by importance, then specificity, then source order.' },
        { q: 'What is the box model?', a: 'Every element is a box of content, padding (inside the border), border and margin (outside the border).' },
        { q: 'Padding vs margin?', a: 'Padding is inside the border (content to border); margin is outside the border (between elements).' },
        { q: 'Explain specificity with an example. (5 marks)', a: 'Inline styles beat ids, ids beat classes, classes beat element selectors. #x overrides .x overrides h1; when equal, the later rule wins.' },
        { q: 'Three ways to add CSS? (2 marks)', a: 'Inline (style attribute), internal (<style>), and external (linked .css - best practice).' }
      ],
      quickRevision: [
        'CSS = presentation; HTML = structure.',
        'Box model: content -> padding -> border -> margin.',
        'Cascade: importance > specificity > source order.',
        'box-sizing: border-box = predictable widths.'
      ]
    },

    css: {
      'Selectors': {
        definition: 'A CSS selector is the pattern that chooses which HTML elements a rule applies to. In easy English: a selector is "who" you want to style.',
        why: ['To target exactly the elements you want without touching the rest.', 'To reuse one style across many elements at once.'],
        terms: [
          { term: 'Type selector', meaning: 'Selects by tag name, e.g. p { }.' },
          { term: 'Class selector', meaning: 'Selects by class, e.g. .btn { }. Reusable.' },
          { term: 'ID selector', meaning: 'Selects by unique id, e.g. #header { }.' },
          { term: 'Attribute selector', meaning: 'input[type="text"] { } selects by attribute.' }
        ],
        syntax: '/* type */ p { color: #333; }\n/* class */ .card { padding: 16px; }\n/* id */ #nav { position: sticky; }\n/* descendant */ .card h2 { margin: 0; }\n/* grouping */ h1, h2, h3 { font-weight: 700; }\n/* attribute */ a[target="_blank"] { color: purple; }',
        examples: [{ title: 'Combining selectors', code: '.menu a:hover { color: #2563eb; }\n.card > p:first-child { margin-top: 0; }', output: 'Links inside .menu turn blue on hover; the first paragraph directly inside a card loses its top margin.' }],
        steps: ['Read a selector from right to left.', '.menu a:hover = any hovered <a> inside .menu.'],
        mistakes: ['Overusing id selectors - they cannot be reused and raise specificity.', 'Forgetting that classes are the main reusable tool.'],
        qa: [
          { q: 'What is a CSS selector? Name four types.', a: 'A selector picks which elements to style. Types: type (p), class (.x), id (#x), attribute (a[href]), universal (*), pseudo-class (:hover).' },
          { q: 'Class vs id selector? (2 marks)', a: 'A class (.name) can be used on many elements for reusable styles; an id (#name) is unique to one element and has higher specificity.' }
        ],
        quickRevision: ['Selector = who to style.', 'Classes for reuse, id for unique.', '.a .b = descendant, .a > .b = direct child.']
      },

      'Colors & Backgrounds': {
        definition: 'CSS colors set the colour of text, borders and backgrounds, using names, hex, rgb()/rgba() or hsl().',
        terms: [
          { term: 'Named color', meaning: 'e.g. red, teal.' },
          { term: 'HEX', meaning: '#rrggbb, e.g. #2563eb.' },
          { term: 'rgb()/rgba()', meaning: 'rgb(37,99,235); rgba adds alpha (transparency) 0-1.' },
          { term: 'hsl()', meaning: 'Hue, Saturation, Lightness - easy to make shades.' }
        ],
        syntax: '.box {\n  color: #111827;\n  background-color: #f9fafb;\n  background-image: url("bg.png");\n  background-size: cover;\n  background-repeat: no-repeat;\n}',
        examples: [{ title: 'Semi-transparent overlay', code: '.overlay { background: rgba(0,0,0,.5); color: white; }', output: 'A 50% transparent black overlay with white text on top.' }],
        steps: ['color sets text colour.', 'background-color sets a solid fill.', 'background shorthand sets image, size, repeat, position.'],
        mistakes: ['Low contrast between text and background (accessibility).', 'Using background when you only want a colour (use background-color).'],
        qa: [
          { q: 'Give three ways to write a colour in CSS.', a: 'Named (red), HEX (#ff0000), rgb()/rgba(), and hsl().' },
          { q: 'What does the alpha channel in rgba() control?', a: 'Transparency, from 0 (fully transparent) to 1 (fully opaque).' }
        ],
        quickRevision: ['color = text; background-color = fill.', 'rgba adds transparency.', 'Ensure good contrast.']
      },
      'Typography': {
        definition: 'Typography in CSS controls text: font family, size, weight, line height, spacing and alignment.',
        terms: [
          { term: 'font-family', meaning: 'The typeface, with fallbacks.' },
          { term: 'font-size', meaning: 'Text size; use rem for scalability.' },
          { term: 'line-height', meaning: 'Space between lines (1.5-1.7 reads well).' },
          { term: 'font-weight', meaning: 'Boldness (400 normal, 700 bold).' }
        ],
        syntax: 'body {\n  font-family: "Inter", system-ui, sans-serif;\n  font-size: 16px;\n  line-height: 1.6;\n}\nh1 { font-size: 2rem; letter-spacing: -0.5px; }',
        examples: [{ title: 'Readable paragraph', code: 'p { max-width: 65ch; line-height: 1.7; }', output: 'Comfortable reading with a limited line length and generous spacing.' }],
        steps: ['Set a base font on body.', 'Use rem/em for size.', 'Keep line-height ~1.5-1.7 for body text.'],
        mistakes: ['Line length too long - limit with max-width in ch.', 'Using px everywhere, ignoring user font-size settings.'],
        qa: [{ q: 'Why prefer rem over px for font-size?', a: 'rem scales with the root font size, so it respects user browser settings and improves accessibility.' }],
        quickRevision: ['Body line-height ~1.6.', 'Use rem for scalable text.', 'Limit line length (~65ch).']
      },

      'Box Model': {
        definition: 'Every element is a rectangular box: content, then padding, then border, then margin. Total width = content + padding + border + margin unless box-sizing: border-box.',
        terms: [
          { term: 'content', meaning: 'The actual text/image area.' },
          { term: 'padding', meaning: 'Space between content and border.' },
          { term: 'border', meaning: 'The outline around the padding.' },
          { term: 'margin', meaning: 'Space outside the border, between elements.' }
        ],
        syntax: '.box {\n  width: 200px;\n  padding: 20px;\n  border: 5px solid #000;\n  margin: 10px;\n  box-sizing: border-box; /* width now includes padding + border */\n}',
        examples: [{ title: 'border-box vs content-box', code: '.a { width:200px; padding:20px; border:5px solid; }            /* total 250px */\n.b { width:200px; padding:20px; border:5px solid; box-sizing:border-box; } /* total 200px */', output: 'With border-box the element stays exactly 200px wide; with content-box it becomes 250px.' }],
        steps: ['width sets content width.', 'padding and border grow the box inward.', 'margin creates gaps between siblings.', 'box-sizing: border-box keeps width fixed.'],
        mistakes: ['Expecting width to include padding without border-box.', 'Using margin for space between text and its own border (that is padding).'],
        qa: [
          { q: 'What is the CSS box model? (5 marks)', a: 'Each element is a box of content, padding, border and margin. By default width/height apply to content only; box-sizing: border-box makes them include padding and border.' },
          { q: 'Margin vs padding?', a: 'Margin is outside the border (between elements); padding is inside the border (between content and border).' }
        ],
        quickRevision: ['content + padding + border + margin.', 'box-sizing: border-box = predictable widths.', 'Vertical margins collapse.']
      },

      'Flexbox': {
        definition: 'Flexbox is a one-dimensional layout model for arranging items in a row or column and controlling spacing/alignment along that line.',
        terms: [
          { term: 'flex container', meaning: 'The parent with display:flex.' },
          { term: 'flex items', meaning: 'The direct children that get laid out.' },
          { term: 'main axis', meaning: 'Set by flex-direction; justify-content works on it.' },
          { term: 'cross axis', meaning: 'Perpendicular to main; align-items works on it.' }
        ],
        syntax: '.container {\n  display: flex;\n  justify-content: space-between; /* main axis */\n  align-items: center;           /* cross axis */\n  gap: 12px;\n}',
        examples: [{ title: 'Navbar with flex', code: '.nav { display:flex; align-items:center; justify-content:space-between; }', output: 'A horizontal bar with the logo left and links right, vertically centred.' }],
        steps: ['Set display:flex on the container.', 'flex-direction chooses row/column.', 'justify-content for main-axis spacing.', 'align-items for cross-axis alignment.', 'gap for spacing between items.'],
        mistakes: ['Confusing justify-content (main) with align-items (cross).', 'Forgetting flex-wrap so items squish on small screens.'],
        qa: [
          { q: 'What is Flexbox used for? (2 marks)', a: 'One-dimensional layouts - aligning items in a row/column, distributing space and centring content easily.' },
          { q: 'justify-content vs align-items? (5 marks)', a: 'justify-content aligns items along the main axis (row by default); align-items aligns along the cross axis. For a row, justify moves items left/right, align moves them up/down.' }
        ],
        quickRevision: ['display:flex enables it.', 'justify = main axis, align = cross axis.', 'gap for spacing, flex-wrap for wrapping.']
      },
      'Grid': {
        definition: 'CSS Grid is a two-dimensional layout system with rows and columns at the same time - ideal for whole page layouts.',
        terms: [
          { term: 'grid container', meaning: 'Element with display:grid.' },
          { term: 'grid-template-columns', meaning: 'Defines column tracks, e.g. 1fr 1fr 1fr.' },
          { term: 'fr unit', meaning: 'A fraction of the available space.' },
          { term: 'gap', meaning: 'Space between rows and columns.' }
        ],
        syntax: '.grid {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}',
        examples: [{ title: 'Responsive card grid', code: '.grid {\n  display:grid;\n  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));\n  gap:16px;\n}', output: 'A grid that fits as many 220px-wide columns as possible and wraps the rest.' }],
        steps: ['Set display:grid.', 'Define columns with grid-template-columns.', 'Add gap for spacing.', 'Use auto-fill/minmax for responsiveness.'],
        mistakes: ['Using Grid for a simple single row when Flexbox is simpler.', 'Forgetting Grid is best for 2D layouts.'],
        qa: [
          { q: 'Grid over Flexbox? (5 marks)', a: 'Use Grid for two-dimensional layouts (rows and columns together) like a page or gallery; use Flexbox for one-dimensional arrangements (a single row or column).' },
          { q: 'What does the fr unit mean?', a: 'A fraction of the available space in the container. 1fr 1fr = two equal columns.' }
        ],
        quickRevision: ['Grid = 2D (rows + columns).', 'repeat() and fr for tracks.', 'minmax + auto-fill for responsive grids.']
      },

      'Positioning': {
        definition: 'The position property controls how an element is placed and how it moves relative to its normal spot or the viewport.',
        terms: [
          { term: 'static', meaning: 'Default; top/left have no effect.' },
          { term: 'relative', meaning: 'Offset from its normal position; keeps its space.' },
          { term: 'absolute', meaning: 'Out of flow; relative to nearest positioned ancestor.' },
          { term: 'fixed', meaning: 'Relative to the viewport; stays on scroll.' },
          { term: 'sticky', meaning: 'Relative until a threshold, then sticks.' }
        ],
        syntax: '.parent { position: relative; }\n.child  { position: absolute; top: 0; right: 0; }\n.header { position: sticky; top: 0; }\n.badge  { position: fixed; bottom: 20px; right: 20px; }',
        examples: [{ title: 'Corner badge inside a card', code: '.card { position: relative; }\n.card .badge { position: absolute; top: 8px; right: 8px; }', output: 'A badge pinned to the top-right corner inside the card.' }],
        steps: ['An absolute child needs a positioned ancestor.', 'Use top/right/bottom/left to offset.', 'sticky needs a threshold like top:0.'],
        mistakes: ['Absolute positioning without a positioned ancestor (drifts to the page).', 'Using fixed for layout that should scroll normally.'],
        qa: [
          { q: 'Explain the position values. (5 marks)', a: 'static (default), relative (offset from normal spot, keeps space), absolute (out of flow, relative to nearest positioned ancestor), fixed (relative to viewport), sticky (relative then fixed at a scroll threshold).' },
          { q: 'What is a positioned ancestor and why does it matter?', a: 'An ancestor with position other than static. An absolute child is placed relative to it, otherwise relative to the page.' }
        ],
        quickRevision: ['absolute needs a positioned parent.', 'fixed sticks to the viewport.', 'sticky = relative then fixed at a threshold.']
      },

      'Display & Visibility': {
        definition: 'display sets whether/how an element generates boxes; visibility hides an element while keeping its space.',
        terms: [
          { term: 'block', meaning: 'Full-width, starts on a new line (div, p).' },
          { term: 'inline', meaning: 'Flows with text, no width/height (span, a).' },
          { term: 'inline-block', meaning: 'Inline but accepts width/height.' },
          { term: 'none', meaning: 'Element removed from layout entirely.' }
        ],
        syntax: '.none { display: none; }        /* removed from layout */\n.hide { visibility: hidden; }   /* hidden but space kept */\n.box  { display: block; }\n.ib   { display: inline-block; }',
        examples: [{ title: 'Toggle a menu', code: '.menu { display: none; }\n.menu.open { display: block; }', output: 'The menu is hidden until the .open class is added, then it appears.' }],
        steps: ['display:none removes the element and its space.', 'visibility:hidden hides it but keeps its space.', 'inline-block combines inline flow with box sizing.'],
        mistakes: ['Using visibility:hidden expecting the space to collapse (it does not).', 'Applying width/height to an inline element (ignored).'],
        qa: [
          { q: 'display:none vs visibility:hidden? (2 marks)', a: 'display:none removes the element from layout (no space); visibility:hidden hides it but keeps its space.' },
          { q: 'block vs inline-block?', a: 'block is full-width on its own line; inline-block flows inline but accepts width and height.' }
        ],
        quickRevision: ['display:none = no space; visibility:hidden = keeps space.', 'inline-block gets width/height.', 'block starts a new line.']
      },
      'Responsive Design': {
        definition: 'Responsive design makes a layout adapt to different screen sizes so it looks good on phones, tablets and desktops.',
        terms: [
          { term: 'Fluid', meaning: 'Sizes in % / fr so they adapt.' },
          { term: 'Breakpoint', meaning: 'A screen width where the layout changes.' },
          { term: 'Mobile-first', meaning: 'Style small screens first, then add for larger.' },
          { term: 'Viewport meta', meaning: '<meta name="viewport" ...> required on mobile.' }
        ],
        syntax: 'img { max-width: 100%; height: auto; }\n.grid { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }',
        examples: [{ title: 'Fluid images + flexible layout', code: 'img { max-width: 100%; height: auto; }\n.layout { display:flex; flex-wrap:wrap; gap:16px; }', output: 'Images never overflow and layout items wrap on narrow screens.' }],
        steps: ['Use relative units (%, fr, rem).', 'Make images max-width:100%.', 'Add breakpoints with media queries.', 'Design mobile-first.'],
        mistakes: ['Fixed pixel widths that overflow phones.', 'Missing the viewport meta tag on mobile.'],
        qa: [
          { q: 'What is responsive web design? (5 marks)', a: 'Building layouts that adapt to any screen size using fluid grids, flexible images and media queries, usually mobile-first, with the viewport meta tag.' },
          { q: 'Why is the viewport meta tag important?', a: 'It tells mobile browsers to size the page to the device width instead of scaling a desktop page down.' }
        ],
        quickRevision: ['Fluid units + flexible images.', 'Media queries for breakpoints.', 'Mobile-first + viewport meta.']
      },

      'Media Queries': {
        definition: 'Media queries apply CSS only when the device matches conditions like screen width, letting you change the layout at breakpoints.',
        terms: [
          { term: 'Breakpoint', meaning: 'The width at which styles change, e.g. 768px.' },
          { term: 'min-width', meaning: 'Styles apply at that width and above.' },
          { term: 'max-width', meaning: 'Styles apply at that width and below.' },
          { term: 'Feature', meaning: 'e.g. (orientation: landscape).' }
        ],
        syntax: '@media (min-width: 768px) {\n  .sidebar { display: block; }\n}',
        examples: [{ title: 'Stack on mobile, side-by-side on desktop', code: '.row { display: block; }\n@media (min-width: 768px) {\n  .row { display: flex; gap: 16px; }\n}', output: 'On phones the blocks stack; on tablets and wider they sit side by side.' }],
        steps: ['Write base (mobile) styles.', 'Add @media (min-width: ...) for larger screens.', 'Choose breakpoints where the design breaks.'],
        mistakes: ['Designing desktop-first then squeezing mobile.', 'Too many arbitrary breakpoints.'],
        qa: [
          { q: 'What is a media query? Give an example. (5 marks)', a: 'A media query applies CSS only under conditions like screen width. Example: @media (min-width: 768px) { ... } changes layout on tablets and up.' },
          { q: 'min-width vs max-width?', a: 'min-width applies at that width and above (mobile-first); max-width applies at that width and below.' }
        ],
        quickRevision: ['@media (min-width: X) for larger screens.', 'Mobile-first is common.', 'Breakpoints follow the design.']
      },

      'Pseudo Classes': {
        definition: 'A pseudo-class styles an element based on its state or position, written with a single colon like :hover.',
        terms: [
          { term: ':hover', meaning: 'While the pointer is over the element.' },
          { term: ':focus', meaning: 'While the element has keyboard/input focus.' },
          { term: ':first-child', meaning: 'The first child of its parent.' },
          { term: ':nth-child(n)', meaning: 'Elements by position (odd, even).' }
        ],
        syntax: 'a:hover { color: blue; }\ninput:focus { outline: 2px solid #2563eb; }\nli:first-child { font-weight: bold; }\nli:nth-child(odd) { background: #f3f4f6; }',
        examples: [{ title: 'Interactive button', code: '.btn:hover { background: #1d4ed8; }\n.btn:active { transform: translateY(1px); }', output: 'The button darkens on hover and shifts down 1px while clicked.' }],
        steps: ['Add :hover for pointer feedback.', 'Always keep :focus visible.', 'Use :nth-child for zebra striping.'],
        mistakes: ['Removing the focus outline without a replacement.', 'Using :hover-only affordances on touch devices.'],
        qa: [
          { q: 'What is a pseudo-class? Give examples.', a: 'A keyword added to a selector to style a state/position: :hover, :focus, :active, :first-child, :nth-child().' },
          { q: 'Why must :focus remain visible?', a: 'Keyboard users rely on the focus indicator; removing it breaks accessibility.' }
        ],
        quickRevision: ['One colon: :hover, :focus.', 'Use for state and position.', 'Keep focus visible.']
      },
      'Pseudo Elements': {
        definition: 'A pseudo-element styles a specific part of an element or generates content, written with a double colon like ::before.',
        terms: [
          { term: '::before', meaning: 'Inserts generated content before the element content.' },
          { term: '::after', meaning: 'Inserts generated content after the element content.' },
          { term: '::first-line', meaning: 'Styles the first line of text.' },
          { term: '::selection', meaning: 'Styles highlighted text.' }
        ],
        syntax: 'p::first-line { font-weight: bold; }\n.icon::before { content: "\\1F517"; }\n.box::after { content: ""; display:block; clear:both; }',
        examples: [{ title: 'Clearfix with ::after', code: '.clearfix::after { content: ""; display: block; clear: both; }', output: 'Fixes container collapse when it only holds floated children.' }],
        steps: ['::before/::after usually need content and a display.', 'Use them for decorative content or clearfix.'],
        mistakes: ['Using ::before for meaningful content that should be real HTML.', 'Forgetting the content property (nothing shows).'],
        qa: [
          { q: 'pseudo-class vs pseudo-element?', a: 'Pseudo-class (:hover) styles a state; pseudo-element (::before) styles a part of the element or generates content.' },
          { q: 'What is the content property used for?', a: 'Required with ::before/::after to specify the generated content (text, quotes, or empty string).' }
        ],
        quickRevision: ['Double colon: ::before, ::after.', 'Need content to show.', 'Use for decoration, not real content.']
      },

      'Transitions': {
        definition: 'A transition smoothly animates a property change over a duration instead of jumping instantly.',
        terms: [
          { term: 'property', meaning: 'What to animate, e.g. transform.' },
          { term: 'duration', meaning: 'How long, e.g. .25s.' },
          { term: 'timing-function', meaning: 'ease, linear, ease-in-out.' },
          { term: 'delay', meaning: 'Wait before starting.' }
        ],
        syntax: '.btn {\n  transition: background-color .2s ease, transform .2s ease;\n}\n.btn:hover { background: #1d4ed8; transform: translateY(-2px); }',
        examples: [{ title: 'Smooth hover lift', code: '.card { transition: transform .25s ease, box-shadow .25s ease; }\n.card:hover { transform: translateY(-4px); box-shadow: 0 8px 20px rgba(0,0,0,.12); }', output: 'The card lifts and its shadow grows smoothly over 0.25s on hover.' }],
        steps: ['Put transition on the base element (not :hover).', 'Change the property in the hover/active state.', 'Keep durations short (150-300ms).'],
        mistakes: ['Putting transition only on :hover (it will not animate back).', 'Animating layout properties like width/top (use transform/opacity).'],
        qa: [
          { q: 'Where should the transition property be placed and why?', a: 'On the base element so it animates both entering and leaving the state. On :hover it only animates one way.' },
          { q: 'Which properties are best to animate?', a: 'transform and opacity - they use the GPU and do not trigger layout recalculation.' }
        ],
        quickRevision: ['transition on the base element.', 'Short durations (150-300ms).', 'Animate transform/opacity, not width/top.']
      },

      'Animations': {
        definition: 'CSS animations change properties over time using @keyframes, and can run, repeat and alternate automatically.',
        terms: [
          { term: '@keyframes', meaning: 'Defines the animation steps (from/to or %).' },
          { term: 'animation-name', meaning: 'Which keyframes to run.' },
          { term: 'iteration-count', meaning: 'How many times (or infinite).' },
          { term: 'timing', meaning: 'Easing of the animation.' }
        ],
        syntax: '@keyframes pop {\n  from { transform: scale(1); }\n  to   { transform: scale(1.1); }\n}\n.badge { animation: pop .3s ease; }',
        examples: [{ title: 'Pulsing dot', code: '@keyframes pulse {\n  0%,100% { opacity: 1; }\n  50%     { opacity: .4; }\n}\n.dot { animation: pulse 1.2s infinite; }', output: 'A dot that gently fades in and out forever.' }],
        steps: ['Define @keyframes with the frames.', 'Attach with the animation shorthand.', 'Control looping with iteration-count.'],
        mistakes: ['Animating too many properties (janky).', 'Ignoring prefers-reduced-motion for accessibility.'],
        qa: [
          { q: 'transition vs animation? (5 marks)', a: 'A transition animates between two states triggered by an event; an animation runs keyframes automatically, can loop, and only needs a trigger to start.' },
          { q: 'What are @keyframes?', a: 'A block defining the styles at each step of an animation using percentages (0% to 100%) or from/to.' }
        ],
        quickRevision: ['@keyframes define frames.', 'animation shorthand applies them.', 'Respect prefers-reduced-motion.']
      },
      'Variables (Custom Props)': {
        definition: 'CSS custom properties (variables) store reusable values, declared with --name and used with var(--name).',
        terms: [
          { term: '--name', meaning: 'Declares a custom property.' },
          { term: 'var(--name)', meaning: 'Reads the custom property.' },
          { term: ':root', meaning: 'Common place to declare global variables.' },
          { term: 'Inheritance', meaning: 'Custom properties inherit down the tree.' }
        ],
        syntax: ':root {\n  --brand: #2563eb;\n  --space: 16px;\n}\n.btn { background: var(--brand); padding: var(--space); }',
        examples: [{ title: 'Theming', code: ':root { --bg: white; --text: #111; }\n[data-theme="dark"] { --bg: #0b1220; --text: #e5e7eb; }\nbody { background: var(--bg); color: var(--text); }', output: 'Switching data-theme on <html> instantly re-colours the whole page.' }],
        steps: ['Declare on :root for global scope.', 'Use var() to reference.', 'Override on a scope/theme to change many values at once.'],
        mistakes: ['Forgetting var() and writing the property name directly.', 'Not providing a fallback: var(--x, default).'],
        qa: [
          { q: 'What are CSS custom properties?', a: 'Reusable values declared with --name and read with var(--name); they cascade and inherit, enabling theming.' },
          { q: 'How do custom properties differ from Sass variables?', a: 'Custom properties are live in the browser and can change at runtime (e.g. on a theme switch); Sass variables are compiled away at build time.' }
        ],
        quickRevision: ['Declare with --x, use with var(--x).', 'Put globals on :root.', 'Great for theming.']
      },

      'Units': {
        definition: 'CSS units express sizes as absolute (px, pt) or relative (%, em, rem, vw, vh) values.',
        terms: [
          { term: 'px', meaning: 'Absolute pixel (fixed).' },
          { term: '%', meaning: 'Relative to the parent.' },
          { term: 'em', meaning: 'Relative to the element font-size.' },
          { term: 'rem', meaning: 'Relative to the root (html) font-size.' },
          { term: 'vw/vh', meaning: '1% of viewport width/height.' }
        ],
        syntax: 'html { font-size: 16px; }\nh1 { font-size: 2rem; }   /* 32px */\n.box { width: 50vw; }      /* half the viewport */',
        examples: [{ title: 'Scalable spacing with rem', code: '.card { padding: 1.5rem; } /* 24px when root is 16px */', output: 'Padding scales automatically if the user changes the browser font size.' }],
        steps: ['Use rem for typography and spacing.', 'Use % for fluid widths.', 'Use vw/vh for viewport-based sizing.'],
        mistakes: ['Using px for everything (ignores user settings).', 'Confusing em (element font) with rem (root font).'],
        qa: [
          { q: 'Difference between em, rem and px? (5 marks)', a: 'px is fixed; em is relative to the current element font-size; rem is relative to the root element font-size. rem is preferred for consistent, accessible scaling.' },
          { q: 'When would you use vh/vw?', a: 'For sizes relative to the viewport, e.g. a full-height hero section (height: 100vh).' }
        ],
        quickRevision: ['px fixed; rem/em relative.', 'rem = root, em = element.', '% fluid, vw/vh viewport.']
      },

      'SASS/SCSS': {
        definition: 'Sass/SCSS is a CSS preprocessor that adds features like variables, nesting and mixins, then compiles down to plain CSS.',
        terms: [
          { term: 'Variables', meaning: '$name: value.' },
          { term: 'Nesting', meaning: 'Writing child selectors inside parents.' },
          { term: 'Mixin', meaning: 'A reusable block of styles (@mixin / @include).' },
          { term: 'Compile', meaning: 'SCSS must be compiled to CSS for the browser.' }
        ],
        syntax: '// SCSS\n$brand: #2563eb;\n.card {\n  color: $brand;\n  &:hover { color: darken($brand, 10%); }\n}',
        examples: [{ title: 'Nesting + variables', code: '$space: 16px;\n.btn { padding: $space; &:hover { opacity: .9; } }', output: 'Compiles to normal CSS: .btn{padding:16px} .btn:hover{opacity:.9}.' }],
        steps: ['Write .scss with variables/nesting.', 'Compile to .css.', 'Ship only the compiled CSS to the browser.'],
        mistakes: ['Deeply nested selectors (high specificity, hard to maintain).', 'Thinking the browser reads SCSS directly (it does not).'],
        qa: [
          { q: 'What is Sass and name two features?', a: 'A CSS preprocessor adding variables, nesting, mixins, functions and inheritance; it compiles to plain CSS.' },
          { q: 'What is a mixin?', a: 'A reusable group of CSS declarations defined with @mixin and included with @include.' }
        ],
        quickRevision: ['Preprocessor -> compiles to CSS.', 'Variables, nesting, mixins.', 'Avoid deep nesting.']
      }
    }
  });
})();
