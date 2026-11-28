'use strict';
/** Netlify Function: /api/final_summaries.php -> Express endpoint "final_summaries". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('final_summaries');
