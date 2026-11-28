'use strict';
/** Netlify Function: /api/tests.php -> Express endpoint "tests". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('tests');
