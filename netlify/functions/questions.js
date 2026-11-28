'use strict';
/** Netlify Function: /api/questions.php -> Express endpoint "questions". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('questions');
