/* ============================================================
   NOTES LIBRARY - JavaScript
   ------------------------------------------------------------
   One file per course under assets/js/notes/. Every key MUST be
   the topic's exact title from data.js or build-site.js will
   report the topic as having no notes.

   Shape:
     { summary, keyPoints: [], example, gotchas: [] }
   ============================================================ */
(function () {
  'use strict';

  window.LD_NOTES = Object.assign(window.LD_NOTES || {}, {

    js: {
      'Variables': {
        summary: 'A variable is a named box for a value. let and const are block-scoped and can be redeclared only in a new block; var is function-scoped and hoisted, which is why it is avoided in modern code. const means "this binding will not be reassigned", NOT "this object is immutable" — you can still mutate the object it points at.',
        keyPoints: [
          'const by default. Use let only when you genuinely must reassign the binding. Never use var in new code.',
          'Both let and const are block-scoped: they exist only inside the { } they were declared in.',
          'You cannot redeclare let/const in the same block — that is a SyntaxError, caught before your code runs. var allows it silently.',
          'A block is any { }: an if body, a for loop body, a function body, or a bare block.',
          'const freezes the binding, not the value. const user = {}; user.name = "Ali" is legal; const user2 = user.name is not.',
          'To make a value truly immutable you need Object.freeze(user) — and that is shallow, nested objects stay mutable.',
          'You cannot use a variable before the line that declares it (temporal dead zone for let/const).',
          'typeof undeclaredVar does not throw, it returns "undefined" — but referencing the variable itself does throw.'
        ],
        example: 'let score = 10;\nscore = score + 5;          // fine, we reassigned\n\nconst MAX = 100;\n// MAX = 200;               // TypeError: Assignment to constant variable.\n\nconst list = [1, 2];\nlist.push(3);              // fine - mutated, not reassigned\n// list = [4];                // TypeError - reassignment\n\nif (true) {\n  let blockOnly = "inside";   // block-scoped\n  console.log(blockOnly);     // works\n}\n// console.log(blockOnly);     // ReferenceError - out of scope\n\n// Redeclaring in the same block is an error:\n// let a = 1; let a = 2;       // SyntaxError\n\n// For loops need let, not var, or every iteration shares one binding:\nfor (let i = 0; i < 3; i++) setTimeout(() => console.log(i));  // 0 1 2\n// for (var j = 0; j < 3; j++) setTimeout(() => console.log(j));  // 3 3 3',
        gotchas: [
          'Using const for an object and then assuming callers cannot mutate it — they can.',
          'const without initialiser (const x;) is a SyntaxError, you must give it a value.',
          'var in a loop creates one shared binding, which is the classic "it printed 3 3 3" bug.',
          'let x = 1; { let x = 2; } is fine - shadowing in a nested block is legal.',
          'A const holding an array still allows splice, push, sort and length changes.'
        ]
      },

      'Data Types': {
        summary: 'JavaScript has seven primitive types plus objects. The ones that trip people up: number is a double (so 0.1 + 0.2 !== 0.3), string is UTF-16 and immutable, boolean is only true/false, null means "deliberately nothing" and undefined means "not assigned yet". typeof returns different strings than you would guess for null, arrays and functions.',
        keyPoints: [
          'Primitives: string, number, boolean, null, undefined, symbol, bigint. Everything else is an object.',
          'typeof null === "object" — a 25-year-old bug in JS you must memorise. Test with value === null instead.',
          'typeof function === "function" and typeof [] === "object". Use Array.isArray(x) to test arrays.',
          'Numbers are IEEE 754 doubles: safe integers run to 2^53 - 1. Past that, count with bigint.',
          'Strings are immutable. Every method returns a NEW string; nothing changes the original.',
          'undefined = the engine finds no value (missing argument, missing property, no return). null = you explicitly set nothing.',
          'Falsy values are exactly: false, 0, -0, 0n, "", null, undefined, NaN. Everything else is truthy, including [] and {} and "0".',
          'NaN is the only value not equal to itself, so never compare with ===. Use Number.isNaN(x).',
          'Symbols are unique per label and cannot be serialised by JSON. BigInt is a separate type and cannot be mixed with Number in arithmetic.'
        ],
        example: 'typeof null;              // "object"  (the famous bug)\nArray.isArray([]);        // true  (typeof [] is "object")\n\n0.1 + 0.2;                 // 0.30000000000000004\nMath.abs(0.1 + 0.2 - 0.3) < 1e-9;   // true - the safe comparison\n\nNumber.MAX_SAFE_INTEGER;   // 9007199254740991\n10n + 5n;                   // 15n  (BigInt needs the n suffix)\n// 10n + 5;                  // TypeError: Cannot mix BigInt and other types\n\nlet s = "Hello";\ns.toUpperCase();            // "HELLO"\nconsole.log(s);             // "Hello" - unchanged, strings are immutable\n\n// Falsy traps:\nBoolean("0");              // true\nBoolean(" ");              // true\nBoolean([]);               // true\nif (userInput) {}          // "0" passes the check!\nif (userInput !== "") {}    // correct guard\n\nlet r;\nconsole.log(r);          // undefined (never assigned)\nconsole.log(x);            // ReferenceError (never declared)\n\nNumber.isNaN(NaN);         // true - the only reliable NaN test',
        gotchas: [
          'null == undefined is true, but null === undefined is false. Loose equality lies here.',
          'typeof someUndeclared throws nothing, but using someUndeclared throws ReferenceError.',
          'Using if (value) to test a form field lets the string "0" and "false" through.',
          'Number("") is 0, and Number(" ") is 0 — empty strings become zero, not NaN.',
          'parseInt("12abc") is 12, but Number("12abc") is NaN. They disagree on trailing junk.',
          'JSON.parse("5") and JSON.parse("\\"5\\"") behave differently on purpose — do not guess.'
        ]
      },

      'Operators': {
        summary: 'Arithmetic (+ - * / % **), comparison (== === != !== < > <= >=), logical (&& || ! ??), ternary, and assignment shorthands. The two that cause the most bugs are == vs === (loose coerces types, strict does not) and + which adds when both sides are numbers but concatenates if either is a string.',
        keyPoints: [
          '=== compares type AND value. == coerces the type first, so 0 == "0" and "" == 0 are both true.',
          'Always use === and !==. The only arguable exception is x == null, which intentionally catches both null and undefined.',
          '%` is remainder, not modulus, with negatives: -7 % 3 is -1, not 2.',
          '&& short-circuits and returns an operand, not a boolean: 0 && "x" is 0. That is why the && string trick for defaults works.',
          '|| returns the first truthy operand, ?? returns the first that is not null/undefined. Use ?? for defaults, not ||, so 0 and "" survive.',
          'The ternary cond ? a : b is an expression, so it can return a value or sit inside a template literal.',
          'Shorthand assignment: x += 1, x ??= 5, x ||= [], x &&= y. All are single expressions.',
          'Bitwise & | ^ << >> ~ work on 32-bit integers, not floats. Use them for flags and masks, not maths.',
          '** is exponentiation and binds tighter than unary minus: -2 ** 2 is a SyntaxError, write -(2 ** 2).'
        ],
        example: '0 == "0";      // true   - type coercion\n0 === "0";     // false  - this is what you want\n"" == 0;       // true   - avoid\nx == null;      // true   - the one useful loose comparison\n\n"5" + 3;        // "53"  - string wins\n"5" - 3;        // 2     - subtraction forces numbers\n5 + "px";       // "5px"\n\n-7 % 3;         // -1    - remainder keeps the sign of the left\n7 % -3;         // 1\n\nconst port = config.port || 3000;      // bug: 0 becomes 3000\nconst port2 = config.port ?? 3000;     // correct: 0 stays 0\nconst name  = user.name ?? "Guest";    // "" stays ""\n\n// Short-circuit returns an operand:\nconst label = items.length && "has items";   // 0 when empty\n\n// Bit flags:\nconst READ  = 1 << 0;   // 1\nconst WRITE = 1 << 1;   // 2\nlet perms = READ | WRITE;         // 3\nperms & READ;                     // 1  -> truthy, has read\n(perms & WRITE) === WRITE;        // true\n\nlet n = 5;\nn += 2;    n -= 1;    n **= 2;    n ??= 99;   // n is 36, not 99\n\nconst tier = score > 90 ? "A" : score > 80 ? "B" : "C";  // nested ternary\n\n-2 ** 2;     // SyntaxError: unary minus before **\n-(2 ** 2);   // -4',
        gotchas: [
          'Using == in a comparison silently makes "0" and 0 and false equal.',
          'Using || for a default overwrites a legitimate 0 or empty string.',
          'typeof x === "undefined" returns true for a property that does not exist AND for one set to undefined — it cannot tell them apart.',
          'An empty array [] is truthy, so if (arr) is never "no items".',
          'Operator precedence: && binds tighter than ||, and || tighter than ?:. Mixing without parentheses in a ternary branch is a classic source of bugs.',
          'x++ returns the old value, ++x returns the new one. In an expression like arr[i++] both matter.'
        ]
      },

      'Conditions': {
        summary: 'if / else if / else runs blocks top to bottom and stops at the first true branch. switch compares one value against case labels with strict equality. The ternary is the expression form. Truthiness is the whole game: 0, "", null, undefined, NaN and false are falsy, everything else is truthy.',
        keyPoints: [
          'Only the first matching branch runs. A stray missing { } will attach a second if to the wrong block.',
          'Order matters: check the most specific case first, because a broad condition above it will swallow the rest.',
          'else if is not a separate construct, it is just else { if ... }.',
          'switch uses === internally, so switch(1) does not match case "1". Types must match exactly.',
          'Every case needs break (or return) or execution falls through to the next case. fallthrough is a real feature, but almost always a bug by accident.',
          'The ternary is an expression: it produces a value and can be returned, concatenated or passed as an argument.',
          'Avoid nesting ternaries more than one deep; beyond that use a plain if or a lookup object.',
          'default is optional and runs when nothing matched, including when the value is undefined.'
        ],
        example: '// Braces matter:\nlet n = 2;\nif (n > 1)\n  log("big");\n  log("always runs");   // NOT part of the if!\n\n// Correct order:\nconst grade = score >= 90 ? "A"\n            : score >= 75 ? "B"\n            : score >= 50 ? "C" : "F";\n\n// switch with a string:\nswitch (status) {\n  case "done":    return "✅";\n  case "pending": return "⏳";\n  case "failed":\n  case "error":   return "❌";   // intentional fallthrough\n  default:        return "—";\n}\nswitch (1) { case "1": break; default: log("hit default"); }  // hits default\n\n// Ternary as an expression:\nconst total = cart.reduce((s, i) => s + i.price, 0);\nconst msg = `Total: $${total.toFixed(2)}`;\n\n// Guards early-return to keep nesting flat:\nfunction withdraw(balance, amount) {\n  if (amount <= 0) return "Invalid amount";\n  if (amount > balance) return "Insufficient funds";\n  return "Sent";\n}\n\n// Truthiness traps:\nif (input) {}            // "0" and "false" pass!\nif (input !== "") {}     // explicit check\nif (list && list.length) {}   // best guard for arrays',
        gotchas: [
          'Dangling else: without braces the else binds to the nearest if, which is rarely what was meant.',
          'A comma in an if condition (if (a, b)) silently evaluates only b.',
          'switch does not match across types, and -0 === 0 so switch(-0) hits case 0.',
          'Using if (x = 5) instead of if (x === 5) assigns instead of comparing, and the assignment is truthy.',
          'Deeply nested ternaries are hard to read and easy to mis-parenthesise.'
        ]
      },

      'Loops': {
        summary: 'for, for...of, for...in and while all repeat a block. for...of iterates VALUES of an iterable (arrays, strings, Maps, Sets), for...in iterates KEYS and also walks the prototype chain, which is why it is unsafe on objects. break exits a loop, continue skips to the next iteration, and labels let you break out of nested loops.',
        keyPoints: [
          'for (let i = 0; i < n; i++) — the classic counter. use let so each iteration has its own i.',
          'for...of gives values; for (const x of arr). Works on arrays, strings, Sets, Maps, and anything with Symbol.iterator.',
          'for...in gives keys as STRINGS, and includes inherited enumerable properties. Never use it on arrays — use for...of.',
          'for...of cannot be used to index; if you need the index use arr.entries() or a classic for.',
          'while runs while a condition is truthy, checking BEFORE the first pass. do...while checks after, so it always runs at least once.',
          'break leaves the loop; continue jumps to the update/condition and skips the rest of the body.',
          'A labelled break/continue can target an outer loop: outer: for (...) { for (...) { break outer; } }',
          'Be careful with for...in over arrays: keys are strings, so arr.forEach(key => arr[key]) skips holes differently than forEach.',
          'infinite loops are real: a forgotten i++ in a while condition hangs the browser tab.'
        ],
        example: '// Classic counter\nfor (let i = 0; i < 5; i++) console.log(i);   // 0..4\n\n// for...of -> values\nfor (const name of ["a", "b"]) console.log(name);\nfor (const ch of "hi") console.log(ch);        // "h", "i"\nfor (const [k, v] of map) console.log(k, v);   // entries\nfor (const [i, v] of arr.entries()) {}         // index + value\n\n// for...in -> KEYS (strings), includes prototype junk\nconst user = { name: "Ali", age: 20 };\nfor (const k in user) console.log(k);           // "name", "age"\nfor (const k in user) console.log(user[k]);    // the usual object idiom\nfor (const i in [10, 20]) console.log(typeof i); // "string"!\n\n// while vs do...while\nlet n = 0;\nwhile (n < 3) { n++; }        // runs 3 times\nlet m = 10;\ndo { m++; } while (m < 3);      // runs once even though false\n\n// break / continue\nfor (const u of users) {\n  if (u.banned) continue;\n  if (u.admin) break;\n  log(u);\n}\n\n// Labelled break out of a nested loop:\nouter:\nfor (let i = 0; i < 3; i++) {\n  for (let j = 0; j < 3; j++) {\n    if (i * j > 4) break outer;   // exits BOTH loops\n  }\n}\n\n// Skip even numbers:\nfor (let i = 0; i < 10; i++) {\n  if (i % 2 === 0) continue;\n  console.log(i);\n}',
        gotchas: [
          'Using for...in on an array yields index strings and any extra properties you or a library added to Array.prototype.',
          'continue inside a for loop still runs the update expression, but continue in a while loop jumps to the condition and can hang if nothing changes state.',
          'Modifying an array while iterating it with forEach or for...of skips elements because the length is re-read each step.',
          'await inside a classic for loop is fine, but await inside a forEach callback does not wait.',
          'break only leaves the innermost loop unless you use a label.'
        ]
      },

      'Functions': {
        summary: 'A function is a reusable block with parameters (inputs) and a return value. Function declarations are hoisted and can be called before their line; function expressions assigned to const are not. Arguments, the this keyword, and default/rest parameters are where the interesting behaviour lives.',
        keyPoints: [
          'Function declaration: function name() {} — hoisted, can be called anywhere in its scope.',
          'Function expression: const name = function () {} — not hoisted, so it must be defined before the call line.',
          'A function with no return returns undefined. A missing return on an early-exit path is a classic source of bugs.',
          'Parameters have defaults: function f(a, b = 10) {}. The default only kicks in for undefined, not for null or 0.',
          'Named arguments in JS: you can pass an object and destructure it, which is far clearer than positional booleans.',
          'this depends on HOW the function is called, not where it is defined. A plain call gives undefined (strict) or the global object (sloppy).',
          'Arrow functions never bind their own this — they inherit it from the enclosing scope. That is why they are wrong for object methods and event handlers that need this.',
          'Regular functions have an arguments object; arrow functions do not, but they have rest parameters.',
          'Immediately Invoked Function Expression (function(){})() creates a private scope to avoid polluting the global namespace.'
        ],
        example: '// Declaration - hoisted, callable before its line\nhoisted();                       // works\nfunction hoisted() { return "hi"; }\n\n// Expression - not hoisted\n// later();                     // ReferenceError\nconst later = function () { return "no"; };\n\n// Defaults and early return\nfunction total(price, qty = 1, tax = 0) {\n  if (typeof price !== "number") return 0;   // forgot return => undefined otherwise\n  return price * qty * (1 + tax);\n}\ntotal(100);            // 100\ntotal(100, 0);         // 0  - default only fills undefined, 0 is kept\n\n// Destructured params beat positional booleans:\nfunction connect({ host, port = 5432, ssl = false } = {}) {\n  return `${host}:${port} ssl=${ssl}`;\n}\nconnect({ host: "db" });          // "db:5432 ssl=false"\nconnect();                          // no crash thanks to the = {}\n\n// this: call-style matters\nconst obj = {\n  name: "obj",\n  regular() { return this && this.name; },\n  arrow: () => (typeof this === "undefined" ? "no this" : "outer this")\n};\nconst detached = obj.regular;\ndetached();          // undefined - lost the receiver\nobj.regular();        // "obj"\n\n// IIFE for a private scope\n(function () {\n  const SECRET = "hidden";\n  window.getSecret = () => SECRET;\n})();\n\n// arguments (regular functions only)\nfunction sum() {\n  let t = 0;\n  for (const a of arguments) t += a;\n  return t;\n}\nsum(1, 2, 3);   // 6',
        gotchas: [
          'Passing a method as a callback loses this: arr.forEach(obj.method) breaks unless you bind it (obj.method.bind(obj)).',
          'Rest parameters must be LAST in the parameter list, and there can be only one.',
          'Default values are evaluated at call time, so a default can reference earlier parameters: function f(a, b = a * 2) {}.',
          'return a function to get a closure, not a function call result: return function () {...} vs return (function(){})().',
          'A missing return in one branch of an if/else returns undefined silently, which then propagates.'
        ]
      },

      'Arrow Functions': {
        summary: 'Arrow functions are the short syntax function() {} has. They do not have their own this, arguments or super — they inherit all three from the enclosing scope. That makes them perfect for callbacks and terrible for object methods, event handlers that need this, and class methods.',
        keyPoints: [
          'Syntax: const double = x => x * 2; or (a, b) => { return a + b; }. Use () for no parameters.',
          'An expression body with no braces returns the expression implicitly: x => x * 2.',
          'this inside an arrow comes from the enclosing scope, fixed at definition time. It is not re-bound per call.',
          'Arrow functions are anonymous by default; assign to a const/let to get a name for stack traces and debugging.',
          'They have no arguments object. Use ...rest instead.',
          'Always use braces when the body is more than one statement, even if you remember the implicit return.',
          'You cannot use new on an arrow, and they have no prototype, so they cannot be constructors.',
          'Prefer arrow for callbacks (map, filter, setTimeout, event listeners that do not need this), and regular function or method shorthand for anything that needs this/arguments/super.'
        ],
        example: 'const double  = x => x * 2;\nconst add     = (a, b) => a + b;\nconst noArgs  = () => "hi";\n\n// this is inherited, not bound:\nclass Timer {\n  constructor() { this.seconds = 0; }\n  startBad()  { setInterval(() => { this.seconds++; }, 1000); }   // arrow: this = Timer ✅\n  startGood() { setTimeout(function () { this.seconds++; }, 1000, this); } // needs bind/timer arg\n}\n\n// Object method shorthand also has its own this - use it when you need it:\nconst player = {\n  name: "Ali",\n  greet()          { return "Hi " + this.name; },   // regular method: this = player ✅\n  greetArrow: () => "Hi " + this.name,               // this from module scope ❌\n  greetFn: function () { return "Hi " + this.name; } // this depends on call site\n};\nplayer.greet();       // "Hi Ali"\nconst g = player.greet; g();   // undefined this -> breaks, unless .bind(player)\n\n// Callbacks - the main use case:\n[1,2,3].map(n => n * 2);                 // [2,4,6]\n[1,2,3].filter(n => n % 2);              // [1,3]\nsetTimeout(() => console.log("later"), 0);\n\n// no arguments object, use rest:\nconst collect = (...args) => args.length;   // 3\n\n// Cannot be a constructor:\n// const A = () => {};  new A();   // TypeError: not a constructor\n\n// Implicit return is only for single expressions:\nconst s = n => n > 0 ? "pos" : "neg";',
        gotchas: [
          'Using an arrow as a class method or object method when you need this - it silently points at the wrong object or undefined.',
          'Writing x => { return x * 2; } is fine, but x => { x * 2; } returns undefined and is a very common bug.',
          'Arrows do not have their own this, so an arrow inside a class method refers to the instance only if the method itself is a normal function.',
          'An arrow passed straight to addEventListener cannot be removed later unless you keep a reference to the same function.',
          'Arrow functions are not hoisted like declarations; const f = () => {} must come before use.'
        ]
      },

      'Arrays': {
        summary: 'An array is an ordered list that stores values at numeric indexes starting at 0. It is an object, so it can hold any type, but it is best treated as a homogeneous collection. Arrays are reference types, so assigning one to another variable gives two names for the same array.',
        keyPoints: [
          'Indexes are 0-based. arr.length gives the count, and the last index is length - 1.',
          'Arrays are objects: typeof [] === "object". Use Array.isArray(x) to test.',
          'Assigning an array to another variable copies the REFERENCE, not the contents: const b = a shares one array.',
          'Methods that mutate (push, pop, splice, sort, reverse) change the original. Methods that do not (map, filter, slice, concat) return a new array.',
          'Common methods: push, pop, shift, unshift, slice (copies a range), splice (mutates), indexOf, includes.',
          'Sparse arrays with holes ([1, , 3]) behave badly with forEach and map. Avoid holes; use null instead of skipping a slot.',
          'concat flattens one level. [[1],[2]].flat() flattens one level, .flat(Infinity) flattens all.',
          'Array destructuring and for...of are the cleanest ways to read an array.',
          'arr.length = 0 is the idiomatic fast way to clear an array in place (needed when other code holds a reference to it).'
        ],
        example: 'const nums = [10, 20, 30];\n\nnums[0];              // 10\nnums[nums.length - 1]; // 30\nnums[99];             // undefined (no error)\n\n// Reference semantics:\nconst a = [1, 2];\nconst b = a;\nb.push(3);\nconsole.log(a);       // [1,2,3]  - same array!\nconst c = [...a];     // copy: [1,2,3]\n\n// Mutating vs non-mutating:\nnums.push(40);       // mutates nums\nconst doubled = nums.map(n => n * 2);   // new array, nums unchanged\n\n// Adding and removing:\nnums.unshift(5);      // [5,10,20,30,40] add to front\nnums.pop();           // removes last, returns it\nnums.splice(1, 1);    // removes 1 element at index 1 -> [5,20,30,40]\nnums.splice(1, 0, 99); // inserts without removing -> [5,99,20,30,40]\n\n// Slicing a copy vs splicing the original:\nconst part = nums.slice(1, 3);   // [99,20] - new array\n\n// Lookup:\nnums.includes(20);   // true (exact match)\nnums.indexOf(20);    // 2  (-1 if absent)\n\n// Clearing:\nnums.length = 0;     // clears in place, keeps the reference valid\n\n// Destructuring:\nconst [first, second, ...rest] = [1, 2, 3, 4];\n// first=1 second=2 rest=[3,4]\n\n// Flatten:\n[[1, 2], [3, [4]]].flat();        // [1,2,3,[4]]  (one level)\n[[1, 2], [3, [4]]].flat(Infinity); // [1,2,3,4]',
        gotchas: [
          'sort() sorts lexicographically by default: [10, 9, 1].sort() gives [1, 10, 9]. Use .sort((x, y) => x - y).',
          'sort mutates the array in place and also sorts the comparator output, so mutating inside the comparator corrupts the sort.',
          'splice mutates AND returns the removed elements; slice copies and returns the selected ones. Confusing them is a very common bug.',
          'const [x, y] = arr where the array is shorter than the pattern leaves the rest undefined, not an error.',
          'Passing a number to forEach/map does nothing - they only accept functions.',
          'A reference to a missing index gives undefined, not null, so a.length check is required before indexing.'
        ]
      },

      'Objects': {
        summary: 'An object is a keyed collection: property names mapped to values. Properties are accessed with dot or bracket notation (bracket is required for keys with spaces or dynamic names). Objects are reference types. Useful methods include Object.keys, values, entries, assign, and the spread for shallow copies.',
        keyPoints: [
          'Access with obj.key or obj["key"]. Use brackets for keys with spaces, numbers, or computed names.',
          'obj.key returns undefined for a missing key (no error), unless you access a property of undefined, which throws.',
          'Objects are reference types: const b = a shares the same object; mutating b.name also changes a.name.',
          'A shallow copy: const copy = { ...original }. Nested objects are still shared by reference.',
          'delete obj.key removes a property. Setting obj.key = undefined keeps the key with an undefined value.',
          'Object.keys / values / entries give arrays; Object.fromEntries is the reverse.',
          'Object.assign(target, ...sources) copies own enumerable properties into target and returns it.',
          'Computed keys let you build objects dynamically: { [key]: value }.',
          'A method shorthand { greet() {} } gives the function a name and its own this; a plain function property relies on the call site.',
          'Freeze with Object.freeze to prevent changes (shallow only).'
        ],
        example: 'const user = { name: "Ali", age: 20, "home city": "Lahore" };\n\nuser.name;              // "Ali"\nuser["home city"];      // bracket for keys with spaces\nuser.nickname;          // undefined, no error\nuser.age;               // undefined -> TypeError! (reading prop of undefined)\n\n// Reference sharing:\nconst a = { n: 1 };\nconst b = a;\nb.n = 2;\nconsole.log(a.n);        // 2 - same object\nconst c = { ...a };      // shallow copy\nc.n = 3;\nconsole.log(a.n);        // 2 - unaffected\n\n// Nested objects are shared by a shallow copy:\nconst orig = { user: { name: "Ali" } };\nconst copy = { ...orig };\ncopy.user.name = "Sara";        // orig.user.name is now "Sara" too!\n\n// Enumerate:\nObject.keys(user);      // ["name","age","home city"]\nObject.values(user);    // ["Ali",20,"Lahore"]\nObject.entries(user);   // [["name","Ali"],["age",20]]\nObject.fromEntries(Object.entries(user).map(([k, v]) => [k.toUpperCase(), v]));\n\n// Computed keys:\nconst role = "admin";\nconst perms = { [role]: true, ["can_" + role]: true };\n\n// Delete vs undefined:\ndelete user.age;            // key removed\nuser.email = undefined;      // key exists, value undefined\n\n// Freeze:\nObject.freeze(user);         // top-level immutable\nuser.name = "X";             // silently fails (sloppy) or throws (strict)\n\n// Method shorthand gives this:\nconst acct = {\n  bal: 100,\n  deposit(n) { this.bal += n; return this.bal; }\n};\nacct.deposit(50);   // 150, this = acct',
        gotchas: [
          'A shallow copy does not clone nested objects, so a "copied" config can still mutate the original nested values.',
          'typeof obj.missing === "undefined" cannot tell a missing key from a key set to undefined; use "key" in obj or Object.hasOwn.',
          'Using for...in walks the prototype chain, so inherited or library-added properties show up. Prefer Object.keys or for...of Object.entries.',
          'Mixing dots and brackets inconsistently makes dynamic key access error-prone.',
          'Adding a key to an object used as a hash map can accidentally overwrite a method like toString if you do obj[key] without a prefix like "user_" + key.'
        ]
      },

      'Array Methods': {
        summary: 'map, filter and reduce are the three that matter. map transforms each element and returns a new same-length array. filter keeps elements that pass a test. reduce folds the array into one value. Others: forEach (side effects only), find/findIndex, some/every, includes, flatMap, and the mutating push/pop/splice/sort. The callback gets (item, index, array).',
        keyPoints: [
          'map: same length, new array, used for transformation.',
          'filter: same or fewer elements, used to select. The callback must return a truthy value.',
          'reduce: folds to a single value. It always takes an initial value as the second argument - always pass one.',
          'forEach runs a callback for side effects and returns undefined. It cannot break early and cannot be chained.',
          'reduce without an initial value throws on an empty array, and the first element becomes the accumulator with the wrong type.',
          'find returns the first matching element, findIndex its position, findLast/findLastIndex scan from the end.',
          'some returns true if ANY element passes, every if ALL do. On an empty array every returns true.',
          'sort mutates in place. Pass a numeric comparator: sort((a, b) => a - b) for numbers, or sort((a, b) => a.name.localeCompare(b.name)) for objects.',
          'flatMap maps and flattens one level in one pass, ideal for turning groups into a single list.',
          'The callback signature is (item, index, array) - extra args are passed through by some methods, so avoid using them unintentionally.'
        ],
        example: 'const nums = [1, 2, 3, 4, 5];\n\nnums.map(n => n * 2);              // [2,4,6,8,10]  same length\nnums.filter(n => n % 2);           // [1,3,5]        subset\nnums.reduce((sum, n) => sum + n, 0); // 15            one value\n\n// reduce - always pass the initial value:\nnums.reduce((sum, n) => sum + n);   // 15 but no initial => throws on []\nnums.reduce((a, b) => a + b, 0);    // safe, works on []\n\n// Flatten objects into a list of strings:\nconst tags = [{t:["a","b"]}, {t:["c"]}];\ntags.flatMap(o => o.t);            // ["a","b","c"]\n\n// find vs filter:\nnums.find(n => n > 3);             // 4  (one value)\nnums.filter(n => n > 3);           // [4,5]\nnums.findIndex(n => n > 3);       // 3\n\n// some / every:\nnums.some(n => n > 4);            // true\nnums.every(n => n > 0);            // true\n[].every(n => n > 0);              // true - vacuous truth, be careful\n\n// forEach - side effects only, returns undefined:\nnums.forEach((n, i) => console.log(i, n));\nconst chained = nums.forEach(x => x);  // undefined -> breaks .map chains\n\n// sort - MUTATES, and needs a comparator:\nconst t = [10, 9, 100];\nt.sort();                          // [10,100,9]  WRONG (string sort)\nt.sort((x, y) => x - y);            // [9,10,100]  correct\n\n// Sort objects:\nusers.sort((a, b) => a.age - b.age);\nusers.sort((a, b) => a.name.localeCompare(b.name));\n\n// Chaining (each returns a new array):\nconst result = users\n  .filter(u => u.active)\n  .map(u => u.name)\n  .sort()\n  .slice(0, 5);',
        gotchas: [
          'Default sort is lexicographic, so numbers sort wrongly unless you pass (a, b) => a - b.',
          'forEach returns undefined, so trying to chain off it throws.',
          'reduce without an initial value on an empty array throws "Reduce of empty array with no initial value".',
          'Mutating the array while iterating with map/filter/forEach can skip elements.',
          'filter returns items based on truthiness of the callback; returning the item itself (users.filter(u => u) ) keeps truthy objects, which is a valid but subtle filter.',
          'Using map when you only need the side effect wastes memory building an array you throw away - use forEach.'
        ]
      },

      'String Methods': {
        summary: 'Strings are immutable, so every method returns a new string. The ones you will use constantly: includes, startsWith, endsWith, indexOf, slice, split, join, replace, replaceAll, trim, toUpperCase/LowerCase, padStart, repeat and template literals. Regex-based work goes through match, matchAll, search and replace with a /g flag.',
        keyPoints: [
          'Strings are immutable. s.trim() does not change s, it returns a trimmed copy. You must use the return value.',
          'slice(start, end) takes indices; end is excluded. Negative indices count from the end: s.slice(-3) is the last 3 chars.',
          'split(sep) turns a string into an array, join(sep) turns an array into a string. They are inverses (not exactly, but close).',
          'includes checks for a substring, indexOf returns the position or -1. includes cannot tell you where.',
          'replace replaces only the FIRST match unless you use replaceAll or a /g regex flag.',
          'padStart/padEnd are the idiomatic way to zero-pad: String(i).padStart(3, "0") gives "007".',
          'Template literals (backticks) interpolate ${} and support multi-line strings and nested expressions.',
          'Comparison is case sensitive and by UTF-16 code unit. For case-insensitive use toLowerCase() on both sides, or localeCompare for sorting.',
          'toLocaleLowerCase and Intl.Collator are the right tools for user-facing sorting of names, not sort() default.'
        ],
        example: 'const s = "  Hello World  ";\n\ns.trim();                    // "Hello World"\ns.toUpperCase();             // "HELLO WORLD"\n\n// slice vs substring (prefer slice, it handles negatives):\n"Hello".slice(1, 3);         // "el"\n"Hello".slice(-2);           // "lo"\n"Hello".substring(3, 1);     // "el" - it swaps bad args instead of erroring\n\n// split / join:\n"a,b,c".split(",");          // ["a","b","c"]\n["a","b","c"].join("-");      // "a-b-c"\n"Ali,Bilal".split(", ").map(x => x[0]).join("");  // "AB"\n\n// includes vs indexOf:\n"Hello".includes("ell");     // true\n"Hello".indexOf("zzz");      // -1\n\n// replace vs replaceAll:\n"cat bat rat".replace("at", "og");    // "cog bat rat"  (first only)\n"cat bat rat".replaceAll("at", "og"); // "cog bog rog"\n"cat bat rat".replace(/at/g, "og");   // "cog bog rog"  (regex + g)\n\n// Pad:\nString(7).padStart(3, "0");   // "007"\n"5".padEnd(3, "-");           // "5--"\n\n// Template literals:\nconst name = "Ali", n = 3;\n`Hello ${name}, you have ${n} ${n === 1 ? "item" : "items"}`;\n`Multi\nline`;                      // actual newline allowed\n\n// Case-insensitive compare:\n"a".toLowerCase() === "A".toLowerCase();   // true\n["b","A","c"].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase()));\n\n// Regex:\n"2024-01-15".match(/\\d{4}-\\d{2}-\\d{2}/)[0];\n[..."a1b2".matchAll(/\\d/g)].map(m => m[0]);   // ["1","2"]\n"test".search(/s/);         // 3 (index of first match)\n\n// Reversing words:\n"one two three".split(" ").reverse().join(" ");  // "three two one"',
        gotchas: [
          'Calling a string method without using the result - s.toUpperCase() alone changes nothing.',
          'Using replace with a string instead of replaceAll or /g, and thinking all occurrences changed.',
          'indexOf returns -1, and -1 is truthy-adjacent (it is truthy!), so if (i) fails for index 0 and passes for not found. Always check i !== -1.',
          'slice end index is exclusive, so slice(0, 1) gives one character.',
          'String(number) can produce scientific notation for very large or small numbers; use toFixed or BigInt.',
          '+= on a string in a loop is fine, but repeated concat in a tight loop is slower than pushing to an array and joining once.'
        ]
      },

      'Scope': {
        summary: 'Scope decides where a variable is visible. JavaScript has global, function and block scope. let and const are block scoped (confined to {}), var is function scoped. Closures let an inner function keep access to its outer function variables after the outer function has returned. Shadowing is legal but confusing.',
        keyPoints: [
          'Global scope: top-level var/let/const or anything not declared. Pollutes the window, avoid it.',
          'Function scope: variables declared inside a function, including var. Not visible outside.',
          'Block scope: let/const inside any {} are confined to that block. var ignores blocks and goes to the enclosing function.',
          'A closure is an inner function that remembers the variables of its outer function, even after the outer call finishes. This is how private state and counters are built.',
          'Shadowing: an inner name that matches an outer one hides it inside that block. Legal, but rename to be clear.',
          'var hoists to the top of its function, so it is undefined at the top even before its line. let/const are in a temporal dead zone (accessing them early throws).',
          'Each call of a function creates a fresh scope, so a counter in a function is per-invocation unless it is outside.',
          'let in a for loop creates a new binding per iteration, which closures capture correctly. var does not.',
          'A variable declared with var in a block is function scoped; the same var declared in a for loop body also leaks to the function.'
        ],
        example: '// Block vs function scope\nfunction demo() {\n  if (true) {\n    var v = "function scoped";   // hoisted to demo, survives after the block\n    let l = "block scoped";      // only inside this block\n  }\n  console.log(v);   // "function scoped" (var leaks)\n  // console.log(l); // ReferenceError (let is gone)\n}\n\n// Closures - private counters:\nfunction makeCounter() {\n  let count = 0;                 // private\n  return {\n    inc: () => ++count,\n    get: () => count\n  };\n}\nconst c1 = makeCounter();\nconst c2 = makeCounter();        // independent\nc1.inc(); c1.inc();               // count = 2\nc2.get();                        // 0 - separate closure\n\n// Closure in a loop:\nfor (let i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i));   // 0 1 2  (let = per-iteration)\n}\nfor (var j = 0; j < 3; j++) {\n  setTimeout(() => console.log(j));   // 3 3 3  (var = shared)\n}\n\n// Shadowing:\nconst x = "global";\nfunction scope() {\n  const x = "local";     // shadows the global inside scope only\n  return x;\n}\nconsole.log(scope(), x);   // "local" "global"\n\n// TDZ:\n// console.log(y);   // ReferenceError (cannot access before let runs)\nlet y = 5;',
        gotchas: [
          'Expecting block scope from var - it ignores {} and hoists to the function.',
          'Creating a counter with var inside a function that should be shared, when you actually need it per-object - use a closure or property.',
          'Shadowing a global name like name, length, or event with a local, which then breaks other code that expected the global.',
          'A var in a for loop captured by a closure gives the wrong (last) value on every iteration.',
          'Accessing a let/const before its declaration line throws, unlike var which is just undefined.'
        ]
      },

      'Hoisting': {
        summary: 'Hoisting means the JavaScript engine moves declarations to the top of their scope before running code. Function declarations and var are hoisted as undefined or as the function itself; let, const and class are hoisted but sit in a temporal dead zone until their declaration runs, so touching them early throws. Assignment is NOT hoisted, only the declaration.',
        keyPoints: [
          'Function declarations are fully hoisted: you can call them above their definition.',
          'var declarations are hoisted as undefined. The assignment still happens where you wrote it, so using it earlier gives undefined.',
          'let and const are hoisted into a temporal dead zone (TDZ). Accessing them before the declaration throws a ReferenceError, unlike var.',
          'Only the declaration is hoisted, not the assignment. let x = 5 means "declare x now, assign 5 later".',
          'class declarations are hoisted but live in the TDZ, so you cannot use a class before its definition line.',
          'Function expressions (const f = function(){}) are NOT hoisted as usable - the const is in TDZ until it runs.',
          'Imports are hoisted and resolved before the module body runs, which is why you can use an imported function before its textual definition.',
          'This is why "function" works anywhere but a const arrow function must be defined before it is called.'
        ],
        example: '// Function declaration: fully hoisted\nsayHi();                  // works!\nfunction sayHi() { console.log("hi"); }\n\n// var: declaration hoisted, value is undefined until assignment\nconsole.log(x);         // undefined (not an error)\nvar x = 5;\n\n// let/const: TDZ, throws if accessed early\n// console.log(y);       // ReferenceError: Cannot access "y" before initialization\nlet y = 5;\n\n// class in TDZ\n// new Dog();           // ReferenceError\nclass Dog { bark() {} }\n\n// Function expression: NOT hoisted as usable\n// later();             // ReferenceError\nconst later = function () { return 1; };\n\n// Order in one scope:\nconsole.log(a);          // undefined  (var hoisted, assignment not yet)\nvar a = 1;\nconsole.log(b);          // throws    (let in TDZ)\nlet b = 2;',
        gotchas: [
          'Depending on var being undefined is relying on sloppy legacy behaviour; use let/const.',
          'Putting a let/const in TDZ by using it in a default parameter or a function defined before the declaration but called after - subtle but legal.',
          'Thinking a const arrow function is hoisted like a declaration - it is not, calling it before its line throws.',
          'A function declared inside a block is block scoped in strict mode but can still leak in some engines - prefer top-level declarations.'
        ]
      },

      'DOM': {
        summary: 'The DOM is the browser\'s live object model of the page. document.querySelector finds elements, and you change the page by changing their text, attributes or styles. The content attribute and the property are different things: img.src sets the property, img.setAttribute("src", ...) sets the attribute. Reading layout properties (offsetHeight) forces the browser to recalculate, so batch reads and writes.',
        keyPoints: [
          'querySelector(sel) returns the first match or null; querySelectorAll returns a NodeList (array-like, use .forEach or spread).',
          'Text content: el.textContent = "x" (safe, escapes) vs el.innerHTML (parses HTML, XSS risk if from user input).',
          'Properties vs attributes: input.value, checked, selected are properties that reflect user state; getAttribute reads the HTML default.',
          'createElement, appendChild, removeChild, insertBefore, replaceWith build and change the tree.',
          'Prefer el.classList.add/remove/toggle over el.className = "..." which wipes other classes.',
          'dataset gives data-* attributes: el.dataset.userId === "7".',
          'Reading offsetHeight, getBoundingClientRect, offsetTop after a style change forces a synchronous reflow. Read all measurements first, then write styles, to avoid layout thrash.',
          'el.remove() is cleaner than parentNode.removeChild(el).',
          'Use DocumentFragment or a template to insert many nodes at once for performance.'
        ],
        example: '// Finding elements\nconst h1 = document.querySelector("h1");\nconst items = document.querySelectorAll(".item");   // NodeList\n[...items].forEach(el => el.classList.add("ready"));  // or items.forEach in modern browsers\n\n// Changing content safely\nh1.textContent = "New Title";   // safe, treated as plain text\n// el.innerHTML = userInput;     // X RISK - never with untrusted data\n\n// Attributes vs properties\nconst input = document.querySelector("#name");\ninput.value = "Ali";                    // property: what is in the field now\ninput.getAttribute("value");            // attribute: the HTML default\ninput.setAttribute("placeholder", "Type here");\n\n// Class manipulation\nel.classList.add("active");\nel.classList.remove("hidden");\nel.classList.toggle("open", condition);\n\n// dataset\nel.dataset.userId;   // data-user-id="7"\n\n// Creating and inserting\nconst li = document.createElement("li");\nli.textContent = "New item";\nlist.appendChild(li);\nli.remove();\n\n// Layout thrash - read once, then write:\nconst heights = [...rows].map(r => r.offsetHeight);  // all reads\nrows.forEach((r, i) => r.style.height = heights[i] + "px");  // then writes\n\n// Traversal\nconst parent = el.parentElement;\nconst kids = el.children;\nconst next = el.nextElementSibling;\ndocument.body.prepend(header);   // modern, moves node',
        gotchas: [
          'Using innerHTML with user input - a textbook XSS hole. Use textContent, or sanitize.',
          'Setting input.value in a loop expecting it to appear as the HTML value attribute - it does not.',
          'querySelector returns null if nothing matches; el.textContent on null throws.',
          'Mixing className assignment with classList wipes classes you meant to keep.',
          'Reading offsetWidth in a loop right after writing style causes a reflow per iteration and is very slow.',
          'NodeList from querySelectorAll is live in some browsers but forEach/filter/indexOf were missing in older ones - spread it if unsure.'
        ]
      },

      'Events': {
        summary: 'Events are how the page reacts to user input. addEventListener attaches a handler; the event object carries target, type, key, and methods like preventDefault. Events bubble up from the target to the ancestors unless you stopPropagation, so delegation lets one listener on a parent handle many children. removeEventListener needs the same function reference.',
        keyPoints: [
          'el.addEventListener(type, handler, options). type is like "click", "input", "submit", "keydown".',
          'The handler receives an event object: e.target (element that fired), e.currentTarget (element you listened on), e.key, e.preventDefault(), e.stopPropagation().',
          'target bubbles from the clicked child, currentTarget is the element you attached to - use currentTarget to act on the container.',
          'stopPropagation stops bubbling; preventDefault stops the browser default (like a link navigating). They are different.',
          'Event delegation: put one listener on a parent and check e.target.closest(".btn") - works for children added later too.',
          'removeEventListener needs the exact same function reference. An inline arrow defined inline cannot be removed; store it in a variable.',
          'Use "once: true" for a handler that should fire only one time.',
          'input fires on every keystroke, change fires on blur/commit. Choose based on whether you want live or final values.',
          'Keyboard events: e.key is the modern property ("a", "Enter", "Escape"); e.keyCode is deprecated.',
          'For forms, listen for "submit" on the form and call e.preventDefault() so the page does not reload.'
        ],
        example: 'const btn = document.querySelector("#save");\n\nbtn.addEventListener("click", (e) => {\n  console.log("clicked", e.target, e.currentTarget);\n});\n\n// Delegation - one handler for a whole list, works for new items:\nlist.addEventListener("click", (e) => {\n  const delBtn = e.target.closest("[data-del]");\n  if (!delBtn) return;\n  const li = delBtn.closest("li");\n  li.remove();\n});\n\n// Prevent form reload:\nform.addEventListener("submit", (e) => {\n  e.preventDefault();\n  save(form.value);\n});\n\n// Keyboard:\ninput.addEventListener("keydown", (e) => {\n  if (e.key === "Enter") send();\n  if (e.key === "Escape") close();\n});\n\n// Remove a listener - need the same reference:\nfunction onResize() { console.log("resized"); }\nwindow.addEventListener("resize", onResize);\nwindow.removeEventListener("resize", onResize);   // works\n// window.addEventListener("resize", () => ...); then removeEventListener(...) -> fails\n\n// Once:\ndialog.addEventListener("click", onceHandler, { once: true });\n\n// Stop propagation vs prevent default:\nmenuLink.addEventListener("click", (e) => {\n  e.stopPropagation();    // do not bubble to document (close-on-outside-click)\n  e.preventDefault();     // do not navigate\n});\n\n// input vs change:\nsearch.addEventListener("input", liveFilter);    // every keystroke\nsearch.addEventListener("change", onCommit);     // on blur/Enter',
        gotchas: [
          'Using an inline arrow in addEventListener and then trying to remove it - it is a different function each time.',
          'Confusing e.target (the child that fired) with e.currentTarget (where the listener is attached).',
          'Forgetting preventDefault on submit, so the page reloads and state is lost.',
          'Assuming keydown fires for all keys - use keypress/input for text, and check e.key not e.keyCode.',
          'Event delegation with e.target.closest(...) when e.target is the container itself, which has no closest match for the child selector - always guard for null.'
        ]
      },

      'ES6+': {
        summary: 'ES6 (2015) modernised JavaScript: let/const, arrow functions, classes, template literals, destructuring, spread/rest, default parameters, modules, and Map/Set. Later ES editions added optional chaining (?.), nullish coalescing (??), async/await, and more built-ins. Knowing these is what separates modern code from legacy for...var code.',
        keyPoints: [
          'let/const replaced var; arrow functions; template literals with ${}.',
          'Destructuring: const [a, b] = arr; const { name, age } = obj; with rename ({ name: n }) and defaults ({ age = 18 }).',
          'Spread ... in calls and arrays, rest ... in params and objects. They look the same but do opposite things.',
          'Default parameters: function f(a, b = 2). Evaluated at call time, can reference earlier params.',
          'Classes: class with constructor, methods, static, getters/setters, extends/super, and #privateFields.',
          'Map and Set for true hash-based collections. WeakMap and WeakRef for memory-sensitive keys.',
          'Optional chaining obj?.a?.b?.c and nullish ?? prevent crashes on missing data.',
          'Object.entries, Object.fromEntries, Array.flat, Array.includes, String.padStart, Object.assign.',
          'Promise.all, Promise.allSettled, Promise.any, Promise.race for concurrency.',
          'Numeric separators (1_000_000), exponentiation **, and improved error handling with cause.'
        ],
        example: '// Destructuring\nconst [first, ...others] = [1, 2, 3];\nconst { name: userName = "Guest", age = 18 } = profile;\nfunction draw({ x, y, color = "black" }) { return `${color}@${x},${y}`; }\n\n// Spread vs rest\nconst merged = { ...defaults, ...overrides };   // spread: merge objects\nconst [a, b, ...tail] = list;                   // rest: collect the rest\nfunction logAll(...args) { return args.length; }  // rest in params\nMath.max(...nums);                              // spread in a call\n\n// Classes\nclass Animal {\n  static kind = "animal";\n  #secret = "hidden";              // private field\n  constructor(name) { this.name = name; }\n  speak() { return `${this.name} makes a sound`; }\n  get label() { return this.name.toUpperCase(); }\n}\nclass Dog extends Animal {\n  constructor(name) { super(name); }             // super FIRST\n  speak() { return super.speak() + " (woof)"; }\n}\n\n// Optional chaining + nullish\nconst city = user?.address?.city ?? "Unknown";    // safe navigation + default\n\n// Map / Set\nconst m = new Map([["a", 1]]);\nm.set("b", 2).get("a").has("a").delete("a");\nconst s = new Set([1, 2, 2, 3]);                   // [1,2,3] - unique\n[...s].map(x => x * 2);\n\n// Built-ins\n[1, [2, [3]]].flat(Infinity);      // [1,2,3]\nObject.entries({ a: 1 });          // [["a",1]]\nObject.fromEntries([["a",1]]);     // {a:1}\n[1,2,3].includes(2);               // true\n(1234.5678).toFixed(2);            // "1234.57"\n1_000_000;                         // 1000000\n\n// Concurrency\nawait Promise.all([fetchA(), fetchB()]);',
        gotchas: [
          'Forgetting super() in a derived class constructor - a ReferenceError.',
          'Using || for defaults when ?? is meant, so 0 and "" get replaced.',
          'Optional chaining short-circuits the whole chain after the first nullish, so obj?.a.b skips the .b check - that is usually what you want but sometimes not.',
          'Spread only goes one level deep for nested objects and arrays.',
          'A Set and Map compare values by identity (reference) for objects, so two identical object literals are two different keys.',
          'Rest and spread share syntax but are context dependent - rest only in params/destructuring, spread only in calls/arrays/objects.'
        ]
      },

      'Destructuring': {
        summary: 'Destructuring unpacks values from arrays (by position) and objects (by key) into variables. It works in assignments, parameters, and loops. Renaming, defaults, and nesting all work. It is the single biggest readability win when you have functions taking options objects.',
        keyPoints: [
          'Array destructuring is by index: const [a, b] = [1, 2]. Order matters.',
          'Object destructuring is by key: const { name, age } = obj. Order does not matter.',
          'Rename with a colon: const { name: userName } = obj.',
          'Default with equals: const { age = 18 } = obj. Only applies when the value is undefined.',
          'Rest in destructuring collects the remainder: const [first, ...rest] = arr; const { a, ...others } = obj.',
          'Nested destructuring: const { user: { address: { city } } } = data;',
          'Swap variables in one statement: [a, b] = [b, a];',
          'Destructuring in a function parameter unpacks an options object and can pair with a default: function f({ a, b } = {}).',
          'Swapping needs parentheses in statement position: ([a, b] = [b, a]); because a leading [ is parsed as an array literal.',
          'Destructuring an object copies the values, not references to nested objects.'
        ],
        example: '// Arrays - by position\nconst [a, b, c] = [1, 2, 3];\nconst [x, , z] = [1, 2, 3];            // skip the middle: x=1 z=3\nconst [first, ...others] = [1, 2, 3, 4]; // first=1 others=[2,3,4]\n\n// Objects - by key\nconst { name, age } = { name: "Ali", age: 20 };\nconst { name: userName } = { name: "Ali" };    // rename -> userName\nconst { age = 18 } = { age: undefined };        // default\nconst { age = 18 } = { age: null };             // null is kept, NOT defaulted\n\n// Rest in objects:\nconst { id, ...rest } = { id: 1, a: 2, b: 3 };  // id=1, rest={a:2,b:3}\n\n// Nested:\nconst { user: { address: { city } } } = { user: { address: { city: "Lahore" } } };\n\n// Swap (needs parens in statement position):\nlet i = 1, j = 2;\n[i, j] = [j, i];       // i=2 j=1\n// [i, j] = [j, i];     // SyntaxError without the semicolon/paren context\n\n// In function parameters - the clean options pattern:\nfunction connect({ host, port = 5432, ssl = false } = {}) {\n  return `${host}:${port}`;\n}\nconnect({ host: "db" });     // db:5432\nconnect();                    // safe, = {} default\n\n// In loops:\nfor (const [key, value] of Object.entries({ a: 1, b: 2 })) {\n  console.log(key, value);   // a 1, b 2\n}\nfor (const [i, item] of items.entries()) {}\n\n// Swapping function results:\nlet [min, max] = [b, a];',
        gotchas: [
          'Array destructuring a non-iterable (like a plain object or null) throws - you cannot destructure an object with [ ].',
          'Destructuring null or undefined throws immediately; add a default: const { x } = obj ?? {}.',
          'A default only fires for undefined, not for null, 0 or "" - so const { n = 5 } = { n: 0 } gives 0.',
          'Missing the parentheses in [a, b] = [b, a] causes a SyntaxError or a no-op at statement start.',
          'Destructuring does a shallow read - nested objects are still shared by reference with the source.'
        ]
      },

      'Spread / Rest': {
        summary: 'Both use three dots (...) but in opposite directions. Spread expands a value into a list (in arrays, objects, or function calls). Rest collects many values into one array or object (in parameters or destructuring). The compiler decides which based on where it appears.',
        keyPoints: [
          'Spread in arrays: [...a, ...b] combines. [1, ...rest] prepends.',
          'Spread in objects: { ...defaults, ...overrides } merges, later wins. The standard config pattern.',
          'Spread in function calls: Math.max(...nums), fn(...args) unpacks an array into positional arguments.',
          'Rest in parameters: function f(...args) collects all arguments into a real array.',
          'Rest in destructuring: const [first, ...tail] = arr; const { a, ...others } = obj;',
          'Rest must be the LAST parameter. function f(a, ...rest, b) is a SyntaxError.',
          'Spread only goes one level deep for nested structures; [{...a}] just copies the reference.',
          'Spread a string to split it: [... "abc"] is ["a","b","c"].',
          'An object spread with a null or undefined value is a no-op: {...null} is {}. An array spread of null throws.'
        ],
        example: '// Spread - expand\nconst a = [1, 2], b = [3, 4];\n[...a, ...b];              // [1,2,3,4]\n[0, ...a, 99];            // [0,1,2,99]\n\nconst merged = { ...defaults, ...overrides };  // overrides win\n// { ...{ a: 1 }, b: 2 } -> { a: 1, b: 2 }\n\nMath.max(...[3, 1, 2]);   // 3 - spread into a call\nlog(...messages);\n[..."hi"];                // ["h","i"]\n\n// Rest - collect\nfunction sum(...nums) { return nums.reduce((s, n) => s + n, 0); }\nsum(1, 2, 3);             // 6\nsum(...[1, 2, 3]);        // also 6 - spread feeds rest\n\nfunction logParts(prefix, ...parts) { return [prefix, ...parts]; }  // rest is last\n\n// Rest in destructuring:\nconst [head, ...tail] = [1, 2, 3];   // head=1 tail=[2,3]\nconst { id, ...fields } = product;   // fields has everything except id\n\n// Shallow only:\nconst orig = { list: [1,2], meta: { x: 1 } };\nconst copy = { ...orig };\ncopy.list.push(3);        // orig.list changed too (shared reference)\ncopy.meta.x = 2;          // orig.meta.x changed too\n// deep copy needs structuredClone or JSON, or per-level spread\n\n// Remove a key idiom:\nconst { password, ...safeUser } = user;   // user without password',
        gotchas: [
          'Spreading a nested object copies references, so a "copy" is not independent - this is the shallow copy trap.',
          'Using spread in a function call with a huge array can blow the call stack (argument limit).',
          'Rest must be last; putting it in the middle is a SyntaxError.',
          'Spread of undefined/null into an array throws; spread into an object is safe and yields {}.',
          'Using rest to collect arguments and then mutating that array does not affect the caller arguments (they were copied).'
        ]
      },

      'Promises': {
        summary: 'A Promise represents a value that will be available later. It is in one of three states: pending, fulfilled, or rejected. You consume it with .then() for success, .catch() for failure, and .finally() for cleanup. Promise.all waits for all, Promise.allSettled never fails, Promise.race takes the first, Promise.any takes the first success.',
        keyPoints: [
          'States: pending -> fulfilled (with a value) or rejected (with an error). Once settled it never changes.',
          'new Promise((resolve, reject) => { ... }) wraps async work. Call resolve(value) or reject(err), never both.',
          '.then(onFulfilled).catch(onRejected).finally(cleanup). Each .then returns a NEW promise, so you can chain.',
          'Returning a value from .then passes it to the next .then. Throwing inside .then is caught by the next .catch.',
          'Promise.all([...]) waits for all and rejects on the FIRST rejection. Use allSettled when you want every result even if some fail.',
          'Promise.race([...]) resolves with whichever settles first. Promise.any([...]) resolves with the first success, rejects only if all fail.',
          'A promise that rejects with no .catch attached causes an "Unhandled promise rejection" warning.',
          'Callbacks run on the microtask queue after the current synchronous code, so code after a promise still runs first.',
          'Promises cannot be cancelled, and you cannot synchronously read their value - that is what async/await is for.'
        ],
        example: '// Creating\nconst p = new Promise((resolve, reject) => {\n  setTimeout(() => resolve("done"), 1000);\n});\n\n// Consuming\np.then(v => console.log(v))       // "done"\n .catch(e => console.error(e))\n .finally(() => hideSpinner());\n\n// Chaining - each then returns a new promise\nfetchUser(id)\n  .then(user => fetch(`/api/posts?u=${user.id}`))\n  .then(posts => setPosts(posts))\n  .catch(err => showError(err));\n\n// Combinators\nPromise.all([f1(), f2(), f3()])         // all succeed, else first reject\nPromise.allSettled([f1(), f2()])        // [{status,value}|{status,reason}] never rejects\nPromise.race([timeout(), fetch(url)])    // first to settle wins\nPromise.any([f1(), f2()])               // first SUCCESS wins\n\n// Errors propagate through then:\nPromise.resolve(2)\n  .then(v => { throw new Error("boom"); })   // this becomes a rejection\n  .catch(e => console.log(e.message));        // "boom"\n\n// Microtask order:\nconsole.log("1 sync");\nPromise.resolve().then(() => console.log("2 microtask"));\nconsole.log("3 sync");   // prints: 1 sync, 3 sync, 2 microtask',
        gotchas: [
          'Forgetting to return inside a .then callback so the next link gets undefined instead of the value.',
          'Calling resolve and reject both, or neither, leaving a promise pending forever.',
          'Using Promise.all when one failure should not stop the others - use allSettled.',
          'A missing .catch turning into an unhandled rejection that logs after you think the code ran.',
          'Expecting .then callbacks to run immediately - they are deferred to the microtask queue.',
          'Returning a promise from .then flattens it, so you do not need a .then for the inner promise.'
        ]
      },

      'Async / Await': {
        summary: 'async marks a function so it always returns a Promise. await pauses that function until a promise settles, then hands you the value. It replaces .then chains with straight-line code. Remember: await is only allowed inside an async function, and using it at the top level needs a module or an async IIFE.',
        keyPoints: [
          'async function always returns a Promise, even with no await inside.',
          'await unwraps a promise to its value, or throws the rejection reason.',
          'try/catch around await catches rejections - much cleaner than .catch.',
          'await can be used on any value: await 5 just resolves to 5 after a tick.',
          'Sequential awaits run one after another. For parallel work, start the promises first, then await: const [a, b] = await Promise.all([f1(), f2()]).',
          'You cannot await at the top level of a classic script; wrap in an async IIFE or use a module.',
          'An async function that throws returns a rejected promise, so callers must catch it.',
          'await in a forEach callback does not make the outer forEach wait - use for...of, which is the correct async loop.',
          'A rejected await inside a loop without try/catch exits the whole function.'
        ],
        example: '// async always returns a promise\nasync function f() { return 1; }   // returns Promise<1>\n\n// await unwraps\nasync function getUser(id) {\n  const res = await fetch(`/api/users/${id}`);\n  if (!res.ok) throw new Error("HTTP " + res.status);\n  const user = await res.json();\n  return user;                    // resolved value\n}\n\n// try/catch instead of .catch\nasync function load() {\n  try {\n    const data = await getUser(1);\n    render(data);\n  } catch (err) {\n    console.error("Failed:", err.message);\n  } finally {\n    hideSpinner();\n  }\n}\n\n// PARALLEL vs SEQUENTIAL - the important one:\n// Slow: ~2 seconds\nconst a = await fetchA();\nconst b = await fetchB();\n// Fast: ~1 second\nconst [a2, b2] = await Promise.all([fetchA(), fetchB()]);\n\n// Async loop - use for...of, NOT forEach:\nfor (const id of ids) {\n  const r = await fetchOne(id);   // sequential, awaited properly\n}\n// ids.forEach(async id => { await fetchOne(id); });  // returns early, does NOT wait\n\n// Top-level await needs a module or IIFE:\n(async () => {\n  const config = await fetch("/config.json");\n  start(config);\n})();',
        gotchas: [
          'Awaiting inside forEach - the outer code continues before the async work is done.',
          'Running awaits sequentially when they are independent, which needlessly doubles the wait time.',
          'A for...of over promises with await runs them one at a time - use Promise.all for concurrency.',
          'Forgetting that an unhandled rejection from an async call crashes the flow silently.',
          'Using await on something that is not a promise inside a non-async function is a SyntaxError.',
          'An async event handler that throws gives an unhandled rejection, not a caught error.'
        ]
      },

      'Fetch API': {
        summary: 'fetch(url, options) returns a Promise for a Response. It only rejects on network failure, not on HTTP error codes, so you must check res.ok yourself. res.json(), res.text() and res.formData() read the body (each can be called once). It is the standard way to talk to APIs from the browser.',
        keyPoints: [
          'fetch(url) returns a Promise<Response>. res.ok is true for status 200-299.',
          'A 404 or 500 does NOT reject - it resolves with res.ok === false. Check it or you will treat an error page as data.',
          'Only network errors (offline, DNS) reject, so .catch handles those; wrap the res.ok check in your own try/catch or throw.',
          'GET with query: fetch("/api/x?id=" + id) or new URL("/api/x", base) + searchParams.',
          'POST JSON: method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj).',
          'The body methods (json, text, blob, arrayBuffer) can only be read once - calling res.json() twice errors.',
          'AbortController cancels a fetch: controller.abort() and pass controller.signal in options. Use it for search-as-you-type.',
          'Options: method, headers, body, signal, credentials ("include" for cookies cross-origin), mode, cache.',
          'CORS: the server must send Access-Control-Allow-Origin or the browser blocks the response. This is why APIs need CORS headers.',
          'Res.json() on an empty or non-JSON body throws, so guard with res.text() then JSON.parse if unsure.'
        ],
        example: '// GET\nconst res = await fetch("/api/subjects.php");\nif (!res.ok) throw new Error("HTTP " + res.status);\nconst data = await res.json();       // read body ONCE\n\n// GET with query params\nconst url = new URL("/api/search", location.origin);\nurl.searchParams.set("q", "html");\nconst r = await fetch(url);\n\n// POST JSON\nconst res = await fetch("/api/save.php", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ name: "Ali", score: 90 })\n});\nif (!res.ok) throw new Error(await res.text());\n\n// The 404 trap:\nfetch("/api/missing").then(r => r.json());   // resolves, then res.json() may throw or return junk\nfetch("/api/missing").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });\n\n// AbortController for live search:\nlet ctrl;\nasync function search(q) {\n  ctrl?.abort();                     // cancel the previous request\n  ctrl = new AbortController();\n  try {\n    const r = await fetch(`/api/q?q=${q}`, { signal: ctrl.signal });\n    const d = await r.json();\n    render(d);\n  } catch (e) {\n    if (e.name !== "AbortError") showError(e);   // ignore cancels\n  }\n}\n\n// POST form data (file upload)\nconst fd = new FormData();\nfd.append("file", input.files[0]);\nfetch("/upload", { method: "POST", body: fd });   // no Content-Type header, browser sets it\n\n// Cookies cross-origin:\nfetch("/api/me", { credentials: "include" });',
        gotchas: [
          'Assuming fetch rejects on 404/500 - it does not, you must check res.ok or you will render an error page as data.',
          'Calling res.json() twice, or json() then text() - the body is a one-shot stream.',
          'Sending JSON without the Content-Type header, so the server does not parse it.',
          'forgetting AbortController on a search box, firing a request per keystroke and racing responses.',
          'CORS errors show up as a network failure in .catch with a confusing "Failed to fetch" message - the real cause is a missing server header.',
          'Not awaiting res.json() and reading .body directly - you get a stream, not parsed data.'
        ]
      },

      'Error Handling': {
        summary: 'Use try/catch/finally for anything that can throw or reject. catch gets the error object; rethrow to propagate, throw a new Error for a clearer message, and use the cause option to keep the original. Distinguish expected failures (user input, 404) from bugs. Always log with enough context to debug later.',
        keyPoints: [
          'try { riskyCode() } catch (err) { handle(err) } finally { cleanup() } - finally always runs.',
          'Only synchronous throws in the try block are caught; async rejections need await inside the try.',
          'catch (err) gives the thrown value. Always check err.message / err.stack, and log it.',
          'Rethrow to let the caller handle it: throw err; or wrap: throw new Error("Could not load user", { cause: err });',
          'finally runs whether the try succeeded or threw - the right place to hide a spinner or close a connection.',
          'Custom errors: class AppError extends Error { constructor(msg, code) { super(msg); this.code = code; } } - set name manually.',
          'Handle expected errors locally (bad input, missing item) and let unexpected ones bubble to a global handler.',
          'Promise rejections need .catch or a try/await; an unhandled rejection only warns and can hide bugs.',
          'Never swallow an error with an empty catch {} - at least log it, or the bug becomes invisible.'
        ],
        example: '// Basic\ntry {\n  const data = JSON.parse(text);\n  process(data);\n} catch (err) {\n  console.error("Parse failed:", err.message);\n} finally {\n  hideSpinner();\n}\n\n// Rethrow with a better message and keep the cause:\ntry {\n  return JSON.parse(raw);\n} catch (err) {\n  throw new Error("Config is not valid JSON", { cause: err });\n}\n\n// Async needs await inside try:\ntry {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error("HTTP " + res.status);\n  return await res.json();\n} catch (err) {\n  if (err.name === "AbortError") return null;      // expected\n  showError(err.message);\n  return [];\n}\n\n// Custom error type:\nclass ValidationError extends Error {\n  constructor(field, msg) {\n    super(msg);\n    this.name = "ValidationError";\n    this.field = field;\n  }\n}\ntry {\n  if (!email) throw new ValidationError("email", "Email is required");\n} catch (e) {\n  if (e instanceof ValidationError) highlight(e.field);\n}\n\n// Global safety net for stray async errors:\nwindow.addEventListener("unhandledrejection", e => {\n  console.error("Unhandled:", e.reason);\n  e.preventDefault();\n});\n\n// Expected vs unexpected:\nconst item = items.find(i => i.id === id);\nif (!item) return null;      // expected: just return, do not throw\nthrow new Error("Invariant broken");   // unexpected: a real bug',
        gotchas: [
          'Putting await outside the try so the rejection is not caught.',
          'An empty catch that swallows the error, making bugs invisible.',
          'Throwing inside a .then without returning it, so the next .catch never sees it.',
          'Catching too broadly and hiding real bugs - separate expected errors (user input) from unexpected ones.',
          'Rethrowing a new Error without { cause: err }, losing the original stack trace.',
          'Forgetting that fetch only rejects on network errors, so a 500 needs an explicit res.ok check inside the try.'
        ]
      },

      'Modules': {
        summary: 'ES modules (import/export) give each file its own scope and let you share code explicitly. import brings in bindings, export exposes them. Named exports use { }, default exports a single value. Modules are hoisted and deferred, and importing a file executes it once (singleton). In Node you use CommonJS (require/module.exports) unless the project is type: module.',
        keyPoints: [
          'import { a, b } from "./m.js"; named imports, import d from "./m.js"; default import.',
          'import * as ns from "./m.js"; imports everything as a namespace object (ns.a).',
          'export const a = 1; named export. export default thing; single default export.',
          'You can export at the bottom: export { helper, CONST };',
          'Imports are HOISTED and the module is executed before the importing code runs, regardless of where the import line sits.',
          'A module is evaluated only once no matter how many times it is imported - the module instance is cached (singleton).',
          'import { a as alias } renames. import "side-effect.js" runs a file for its side effects only.',
          'Live bindings: if the exported variable changes, the importer sees the new value (not a copy).',
          'Modules are strict mode by default, and top-level this is undefined.',
          'Circular imports work but produce undefined at the point of use if the values are not initialised yet - avoid them.',
          'Browsers need the .js extension in the path and the server must send a JS MIME type. Node uses CommonJS by default (require) unless "type": "module".'
        ],
        example: '// math.js\nexport const add = (a, b) => a + b;\nexport function mul(a, b) { return a * b; }\nexport default function greet() { return "hi"; }   // default export\n\n// app.js\nimport greet, { add, mul as multiply } from "./math.js";   // import\nimport * as math from "./math.js";                         // namespace\nconsole.log(add(1, 2), multiply(2, 3), greet(), math.add(4, 5));\n\n// Renaming and default:\nimport { PI as pi, default as dflt } from "./math.js";\n\n// Re-exporting (a barrel file):\n// index.js\nexport { add } from "./math.js";\nexport { UserCard } from "./UserCard.js";\n\n// Side-effect import:\nimport "./analytics.js";   // runs it, binds nothing\n\n// Live binding:\n// counter.js\nlet count = 0;\nexport function inc() { count++; }\nexport function get() { return count; }\n// app.js\nimport { get, inc } from "./counter.js";\ninc(); inc();\nconsole.log(get());   // 2 - sees the updated value\n\n// CommonJS (Node default):\n// const { add } = require("./math");\n// module.exports = { add };\n// Mixing require and import in one project needs care.',
        gotchas: [
          'Forgetting the file extension in the import path - browsers will not resolve "./math" to "./math.js".',
          'Expecting import to be affected by where it is placed - imports are hoisted and run first.',
          'Circular imports giving undefined for exports used during module evaluation.',
          'Importing a default that does not exist, or using a named import for a default export.',
          'Assuming an imported value is a copy - it is a live reference to the same binding.',
          'Mixing import and require in the same file, which is a syntax error in ES modules.'
        ]
      },

      'Local Storage': {
        summary: 'localStorage stores strings, per origin, that survive reloads and closing the browser, up to about 5MB. It is synchronous, so heavy use can slow the page. JSON.stringify to store objects and JSON.parse to read them back, always wrapped in try/catch because the value might be corrupt or the quota might be full. sessionStorage clears on tab close.',
        keyPoints: [
          'localStorage only stores strings. Numbers and objects are converted with JSON.stringify and read with JSON.parse.',
          'API: setItem(k, v), getItem(k) (returns null if absent), removeItem(k), clear(), key(i), and .length.',
          'It is synchronous - every read/write blocks the main thread. Never store large data; use IndexedDB for that.',
          'It persists per origin (scheme + host + port), so localhost:3000 and yourdomain.com do not share it.',
          'Reading a missing key returns null, not undefined. Always guard with try/catch + a default when parsing.',
          'JSON.parse throws on invalid JSON - a corrupt value breaks the whole load, so wrap it.',
          'There is a storage quota (~5MB). Writing beyond it throws a QuotaExceededError - catch it.',
          'localStorage is NOT secure - anyone with access to the browser can read it. Never store passwords or tokens you care about.',
          'The "storage" event fires in OTHER tabs when storage changes, which is useful for syncing state across tabs.',
          'Prefer IndexedDB for large/structured data, and cookies when the server needs the value.'
        ],
        example: '// Storing objects safely\nfunction save(key, value) {\n  try {\n    localStorage.setItem(key, JSON.stringify(value));\n    return true;\n  } catch (e) {\n    console.error("Storage failed (quota?):", e);\n    return false;\n  }\n}\n\nfunction load(key, fallback = null) {\n  try {\n    const raw = localStorage.getItem(key);\n    return raw === null ? fallback : JSON.parse(raw);   // null when absent\n  } catch (e) {\n    console.error("Corrupt value for", key, e);\n    return fallback;                                      // never let parse break boot\n  }\n}\n\nsave("settings", { theme: "dark", lang: "en" });\nconst settings = load("settings", { theme: "light" });   // safe default\n\n// Basic string API:\nlocalStorage.setItem("count", "5");\nlocalStorage.getItem("count");     // "5" (string!)\nlocalStorage.getItem("missing");   // null\nlocalStorage.removeItem("count");\nlocalStorage.clear();               // wipes everything for the origin\n\n// Sync across tabs:\nwindow.addEventListener("storage", (e) => {\n  if (e.key === "settings") applySettings(load("settings"));\n});\n\n// Numbers are stored as strings - parse on read:\nconst n = Number(localStorage.getItem("n"));\n\n// sessionStorage is the same API but clears when the tab closes.',
        gotchas: [
          'Storing an object directly - it becomes the string "[object Object]", so JSON.stringify is mandatory.',
          'JSON.parse on a null or corrupt value throwing and breaking the whole app - always use a fallback in try/catch.',
          'Exceeding the quota throws QuotaExceededError, which is easy to hit with base64 images or large caches.',
          'Expecting a missing key to be undefined - getItem returns null.',
          'Storing sensitive tokens, which is insecure - localStorage is readable by any script on the page.',
          'localStorage is synchronous, so writing a lot on every keystroke janks the UI.'
        ]
      },

      'JSON': {
        summary: 'JSON is the universal text format for API data. JSON.stringify turns a value into a string, JSON.parse turns a string back into a value. Only strings, numbers, booleans, null, arrays, and plain objects are representable. Functions, undefined, and symbols are dropped; Dates become strings; Maps and Sets become {}.',
        keyPoints: [
          'JSON.stringify(value) serializes. JSON.parse(string) deserializes.',
          'JSON has no comments, no trailing commas, and no undefined - string keys must be quoted.',
          'Functions, undefined, and Symbol values are silently OMITTED from the output (not an error).',
          'Date becomes an ISO string via toJSON; a custom toJSON method controls serialization.',
          'Map and Set serialize to {} because they have no own enumerable properties. Convert with Object.fromEntries or [...set] first.',
          'NaN and Infinity become null. Circular references throw a TypeError.',
          'The second argument of stringify is a replacer (function or array) to filter or transform; the third is an indent for pretty printing.',
          'JSON.parse throws SyntaxError on invalid JSON - always wrap it in try/catch, especially for user or file input.',
          'The reviver argument of JSON.parse can transform values on the way in, e.g. to convert ISO date strings back to Date objects.',
          'JSON is text, so it is safe to send over HTTP; the danger is HTML injection, not JSON itself - escape when you put JSON into a script tag.'
        ],
        example: '// Round trip\nconst obj = { name: "Ali", tags: ["a", "b"], age: 20, active: true };\nconst str = JSON.stringify(obj);      // "{\\"name\\":\\"Ali\\",...}"\nconst back = JSON.parse(str);          // back to the object\n\n// Pretty print for debugging:\nJSON.stringify(obj, null, 2);\n\n// Replacer - filter out a key:\nJSON.stringify(obj, ["name", "age"]);           // only these keys\nJSON.stringify(obj, (k, v) => k === "secret" ? undefined : v);   // drop secret\n\n// What gets lost:\nJSON.stringify({ fn: () => {}, u: undefined, s: Symbol(), d: new Date(0), m: new Map() });\n// {"d":"1970-01-01T00:00:00.000Z","m":{}}   - fn, u, s dropped; Map becomes {}\n\n// Safe parse:\nfunction safeParse(text, fallback = null) {\n  try { return JSON.parse(text); } catch (e) { return fallback; }\n}\nsafeParse("not json", {});   // {}\n\n// Reviver to restore Dates:\nconst revived = JSON.parse(str, (k, v) =>\n  typeof v === "string" && /^\\d{4}-\\d{2}-\\d{2}T/.test(v) ? new Date(v) : v\n);\n\n// Maps and Sets need manual conversion:\nconst m = new Map([["a", 1]]);\nJSON.stringify(Object.fromEntries(m));   // {"a":1}\nJSON.stringify([...new Set([1, 2, 2])]); // "[1,2]"',
        gotchas: [
          'JSON.parse throwing on trailing commas or single quotes - a very common hand-written JSON mistake.',
          'Assuming undefined keys survive - they are dropped, so { a: undefined } and {} both serialise to {}.',
          'A Map or Set silently becoming {} - a data-loss bug that is easy to miss.',
          'Using JSON for a round trip and losing Date types (they come back as strings).',
          'Pasting raw JSON into innerHTML - valid JSON can still contain "</script>" and break out of a script tag.'
        ]
      }
    }
  });
})();
