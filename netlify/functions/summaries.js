'use strict';
/** Netlify Function: /api/summaries.php -> Express endpoint "summaries". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('summaries');
